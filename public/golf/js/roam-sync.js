// Open-world network state: compact wire arrays for players, vehicles and the host's entity
// snapshot, strict validation of anything another player sends, smoothing of remote motion,
// re-checking of hit claims, and who simulates ambient life. Pure: no sockets, no clock, no output.

import { modelOf, wireKind } from './bike-places.js';

/** Player modes on the wire: index = code. */
export const MODES = ['foot', 'vehicle', 'swim', 'interior', 'golf', 'down'];
/** Player animations on the wire: index = code. */
export const ANIMS = ['idle', 'walk', 'run', 'jump', 'fall', 'swim', 'sit', 'down', 'swing'];
// In vehicle mode the driver always sits. The animation slot describes the
// lamps instead. The original seated code (6) means off. Existing clients
// draw seated drivers regardless of the animation, including in open cars.
const DRIVER_LEFT = 1, DRIVER_RIGHT = 2, DRIVER_HAZARDS = 3;
function animationCode(s) {
  if (s.mode === 1) {
    if (s.signal === -1) return DRIVER_LEFT;
    if (s.signal === 1) return DRIVER_RIGHT;
    if (s.signal === 2) return DRIVER_HAZARDS;
  }
  return code(ANIMS, s.anim);
}
function driverSignal(anim) {
  return anim === DRIVER_LEFT ? -1 : anim === DRIVER_RIGHT ? 1 : anim === DRIVER_HAZARDS ? 2 : 0;
}
/** Vehicle kinds on the wire: index = code. */
export const VEHICLE_KINDS = ['car', 'suv', 'pickup', 'truck', 'police', 'cart', 'heli', 'coupe', 'rally', 'roadster'];
/** Pedestrian states on the wire: index = code. */
export const PED_STATES = ['walk', 'stand', 'flee', 'down', 'gone'];
/** Police unit states on the wire: index = code. */
export const COP_STATES = ['patrol', 'respond', 'chase', 'hold'];
/** Most entities of each kind one snapshot may carry. */
export const ENTITY_CAPS = Object.freeze({ cars: 60, peds: 60, cops: 8 });

const MARGIN = 50; // metres a position may be outside the world bounds
const MAX_ALT = 10000;
const MAX_SPEED = 90; // m/s
const MAX_HEADING = 4 * Math.PI;
const MAX_STEER = 1.5;
const MAX_SEAT = 7;
const FLAG_PROTECTED = 1;
const FLAG_ARMED = 2;
const HIT_SLACK = 3; // metres between a claim's ends and the players' last known positions
const TAU = Math.PI * 2;

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const cm = (v) => Math.round(v * 100) / 100;
const mrad = (v) => Math.round(v * 1000) / 1000;
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const code = (list, v) => Math.max(0, list.indexOf(v));
const validId = (v) => int(v, 0, 2 ** 31 - 1) || (typeof v === 'string' && /^[\w:-]{1,32}$/.test(v));
const inX = (x, b) => num(x) && x >= b.minX - MARGIN && x <= b.maxX + MARGIN;
const inZ = (z, b) => num(z) && z >= b.minZ - MARGIN && z <= b.maxZ + MARGIN;
const alt = (y) => num(y) && Math.abs(y) <= MAX_ALT;
const heading = (h) => num(h) && Math.abs(h) <= MAX_HEADING;
const health = (h) => num(h) && h >= 0 && h <= 100;
const validBounds = (b) => !!b && ['minX', 'maxX', 'minZ', 'maxZ'].every((k) => num(b[k]));

/**
 * Pack a player for the wire: `[x, y, z, heading, mode, anim, vehicleId, seat, health, flags]`.
 * Positions are rounded to centimetres, the heading (wrapped to -pi..pi) to 0.001 rad, health to whole points.
 * @param {{x: number, y: number, z: number, heading: number, mode: number, anim: string, signal?: number,
 *   vehicleId: number|string|null, seat: number|null, health: number, protected: boolean, armed: boolean}} s
 * @returns {Array} wire array
 */
export function packPlayer(s) {
  const flags = (s.protected ? FLAG_PROTECTED : 0) | (s.armed ? FLAG_ARMED : 0);
  return [cm(s.x), cm(s.y), cm(s.z), mrad(wrap(s.heading)), s.mode | 0, animationCode(s),
    s.vehicleId ?? null, s.seat ?? -1, Math.round(s.health), flags];
}

/**
 * Read a player another client sent. Returns null for anything malformed or impossible: a wrong
 * shape, non-finite numbers, more than 50 m outside `bounds`, unknown mode or animation, a bad
 * vehicle id or seat, health outside 0..100, or vehicle mode without a vehicle.
 * @param {*} a received value
 * @param {{minX: number, maxX: number, minZ: number, maxZ: number}} bounds world bounds
 * @param {boolean} [withVehicle] also take a row with a vehicle after the player's ten values
 * @param {object} [into] the state to fill in, left alone when the row is refused
 * @returns {object|null} the state packPlayer takes (seat null when not seated)
 */
export function unpackPlayer(a, bounds, withVehicle = false, into = {}) {
  if (!Array.isArray(a) || (a.length !== 10 && !(withVehicle && a.length === 11)) || !validBounds(bounds)) return null;
  const x = a[0], y = a[1], z = a[2], h = a[3], mode = a[4], anim = a[5], vehicleId = a[6], seat = a[7], hp = a[8], flags = a[9];
  if (!inX(x, bounds) || !alt(y) || !inZ(z, bounds) || !heading(h)) return null;
  if (!int(mode, 0, MODES.length - 1) || !int(anim, 0, ANIMS.length - 1)) return null;
  if (!(vehicleId === null || validId(vehicleId)) || !int(seat, -1, MAX_SEAT) || !health(hp) || !int(flags, 0, 255)) return null;
  if (mode === 1 && vehicleId === null) return null;
  const signal = mode === 1 ? driverSignal(anim) : 0;
  into.x = x;
  into.y = y;
  into.z = z;
  into.heading = wrap(h);
  into.mode = mode;
  into.anim = signal ? 'sit' : ANIMS[anim];
  if (signal || into.signal) into.signal = signal;
  into.vehicleId = vehicleId;
  into.seat = seat < 0 ? null : seat;
  into.health = hp;
  into.protected = (flags & FLAG_PROTECTED) !== 0;
  into.armed = (flags & FLAG_ARMED) !== 0;
  return into;
}

/**
 * Pack a vehicle (sent by its driver): `[id, kind, x, y, z, heading, pitch, roll, speed, steer, health]`.
 * @param {{id: number|string, kind: string, x: number, y: number, z: number, heading: number,
 *   pitch: number, roll: number, speed: number, steer: number, health: number}} v
 * @returns {Array} wire array
 */
export function packVehicle(v) {
  return [v.id, code(VEHICLE_KINDS, wireKind(v.kind)), cm(v.x), cm(v.y), cm(v.z), mrad(wrap(v.heading)), mrad(v.pitch), mrad(v.roll),
    cm(v.speed), mrad(v.steer), Math.round(v.health), ...(int(v.colour, 0, 0xffffff) ? ['#' + v.colour.toString(16).padStart(6, '0')] : [])];
}

/**
 * Read a vehicle another client sent; null when malformed, out of bounds (50 m margin), faster
 * than 90 m/s, tilted past pi, steered past 1.5 or with health outside 0..100.
 * @param {*} a received value
 * @param {{minX: number, maxX: number, minZ: number, maxZ: number}} bounds world bounds
 * @returns {object|null}
 */
export function unpackVehicle(a, bounds, into = {}) {
  if (!Array.isArray(a) || (a.length !== 11 && (a.length !== 12 || typeof a[11] !== 'string' || !/^#[0-9a-f]{6}$/.test(a[11]))) || !validBounds(bounds)) return null;
  const id = a[0], kind = a[1], x = a[2], y = a[3], z = a[4], h = a[5], pitch = a[6], roll = a[7], speed = a[8], steer = a[9], hp = a[10];
  if (!validId(id) || !int(kind, 0, VEHICLE_KINDS.length - 1)) return null;
  if (!inX(x, bounds) || !alt(y) || !inZ(z, bounds) || !heading(h)) return null;
  if (!num(pitch) || Math.abs(pitch) > Math.PI || !num(roll) || Math.abs(roll) > Math.PI) return null;
  if (!num(speed) || Math.abs(speed) > MAX_SPEED || !num(steer) || Math.abs(steer) > MAX_STEER || !health(hp)) return null;
  into.id = id;
  into.kind = modelOf(id, VEHICLE_KINDS[kind]);
  into.x = x;
  into.y = y;
  into.z = z;
  into.heading = wrap(h);
  into.pitch = pitch;
  into.roll = roll;
  into.speed = speed;
  into.steer = steer;
  into.health = hp;
  if (a.length === 12) into.colour = Number.parseInt(a[11].slice(1), 16);
  else if (into.colour !== undefined) into.colour = undefined;
  return into;
}

const ENTRY = {
  cars: {
    pack: (c) => [c.id, code(VEHICLE_KINDS, wireKind(c.kind)), cm(c.x), cm(c.z), mrad(wrap(c.heading)), cm(c.speed), c.colour | 0],
    unpack(a, b) {
      if (!Array.isArray(a) || a.length !== 7) return null;
      const [id, kind, x, z, h, speed, colour] = a;
      if (!validId(id) || !int(kind, 0, VEHICLE_KINDS.length - 1) || !inX(x, b) || !inZ(z, b) || !heading(h)) return null;
      if (!num(speed) || Math.abs(speed) > MAX_SPEED || !int(colour, 0, 0xffffff)) return null;
      return { id, kind: modelOf(`traffic:${id}`, VEHICLE_KINDS[kind]), x, z, heading: wrap(h), speed, colour };
    },
  },
  peds: {
    pack: (p) => [p.id, cm(p.x), cm(p.z), mrad(wrap(p.heading)), code(PED_STATES, p.state), p.look.slice(0, 4)],
    unpack(a, b) {
      if (!Array.isArray(a) || a.length !== 6) return null;
      const [id, x, z, h, state, look] = a;
      if (!validId(id) || !inX(x, b) || !inZ(z, b) || !heading(h) || !int(state, 0, PED_STATES.length - 1)) return null;
      if (!Array.isArray(look) || look.length !== 4 || !look.every((v) => int(v, 0, 255))) return null;
      return { id, x, z, heading: wrap(h), state: PED_STATES[state], look: look.slice() };
    },
  },
  cops: {
    pack: (c) => [c.id, cm(c.x), cm(c.z), mrad(wrap(c.heading)), cm(c.speed), code(COP_STATES, c.state)],
    unpack(a, b) {
      if (!Array.isArray(a) || a.length !== 6) return null;
      const [id, x, z, h, speed, state] = a;
      if (!validId(id) || !inX(x, b) || !inZ(z, b) || !heading(h)) return null;
      if (!num(speed) || Math.abs(speed) > MAX_SPEED || !int(state, 0, COP_STATES.length - 1)) return null;
      return { id, x, z, heading: wrap(h), speed, state: COP_STATES[state] };
    },
  },
};

/**
 * Pack the host's entity snapshot: `{t, cars: [[id, kind, x, z, heading, speed, colour]...],
 * peds: [[id, x, z, heading, state, look]...], cops: [[id, x, z, heading, speed, state]...]}`,
 * each list cut to ENTITY_CAPS.
 * @param {{t: number, cars?: object[], peds?: object[], cops?: object[]}} snap
 * @returns {object} wire object (send as the 'ent' payload)
 */
export function packEntities(snap) {
  const out = { t: snap.t };
  for (const kind of Object.keys(ENTRY)) out[kind] = (snap[kind] ?? []).slice(0, ENTITY_CAPS[kind]).map(ENTRY[kind].pack);
  return out;
}

/**
 * Read an entity snapshot from the host. Null when it is not a snapshot (not an object, `t` not a
 * finite number >= 0, a list that is not an array); otherwise only the first ENTITY_CAPS entries of
 * each list are looked at, and a malformed, out-of-range or duplicate entry is dropped on its own.
 * @param {*} w received value
 * @param {{minX: number, maxX: number, minZ: number, maxZ: number}} bounds world bounds
 * @returns {{t: number, cars: object[], peds: object[], cops: object[]}|null}
 */
export function unpackEntities(w, bounds) {
  if (!w || typeof w !== 'object' || Array.isArray(w) || !num(w.t) || w.t < 0 || !validBounds(bounds)) return null;
  const out = { t: w.t };
  for (const kind of Object.keys(ENTRY)) {
    const list = w[kind] ?? [];
    if (!Array.isArray(list)) return null;
    const seen = new Set();
    out[kind] = [];
    for (const raw of list.slice(0, ENTITY_CAPS[kind])) {
      const e = ENTRY[kind].unpack(raw, bounds);
      if (!e || seen.has(e.id)) continue;
      seen.add(e.id);
      out[kind].push(e);
    }
  }
  return out;
}

/**
 * Smooth remote motion. Values are pushed as they arrive, with the time the sender measured them, and drawn a little in
 * the past: as far as the connection's lateness makes necessary, and no further. Three things make that smooth:
 *
 * - The buffer follows the connection. Each value's trip is compared with the quickest one seen, which gives the
 *   lateness without the two clocks having to agree; the delay settles just above all but the latest few percent.
 *   The drawn time speeds up or slows down by a few percent to get there. It never jumps or runs backwards.
 * - Motion between values is a curve through them with the right speed at both ends, so cars take bends round and brake
 *   evenly; when values are late it carries on along the last speed for a moment, easing to a stop.
 * - When a late value shows that guess was off, the difference is let out over a few frames instead of at once.
 *
 * A value too far from the last to have been travelled (a respawn, a cab ride) is shown at once. Times are in ms and
 * passed in. Nothing is allocated after the first value: `sample` returns the same array every time.
 * tests/golf/net-smoothness.test.mjs measures all this over a simulated connection.
 */
export class Interp {
  /**
   * @param {{cadence?: number, extrapolate?: number, angles?: number[], linear?: number[]}} [opts]
   *   cadence: ms between values as sent (followed as it changes); extrapolate: how long past the newest value to carry on at its speed;
   *   angles: indices holding radians; linear: indices without a curve (a speed, a steering angle). x, y, z are 0, 1, 2.
   */
  constructor({ cadence = 100, extrapolate = 300, angles = [], linear = [] } = {}) {
    this.cadence = cadence;
    this.extrapolate = extrapolate;
    this.angles = angles;
    this.linear = linear;
    /** How far behind the quickest delivery this is drawn, ms. */
    this.delay = 0;
    this.length = 0; // values held, at most KEEP
    this.reset();
  }

  reset() {
    this.length = 0;
    this.first = 0; // ring index of the oldest value
    this.trip = Infinity; // the quickest recent trip: arrival on this clock minus the sender's time
    this.late = 6; // lateness that all but a few percent of values stay under
    this.seenAt = 0;
    this.play = null; // the sender's time being drawn
    this.drawnAt = null;
    this.rest = false; // the last two values are the same place
  }

  _t(i) { return this.times[(this.first + i) % KEEP]; }
  _at(i) { return ((this.first + i) % KEEP) * this.size; }

  /**
   * Add a received value. Ignored when it is not newer than the last one or not an array of finite numbers.
   * @param {number} time arrival, ms @param {number[]} value @param {number} [sent] when the sender measured it, on its own clock
   */
  push(time, value, sent) {
    if (!num(time) || (sent !== undefined && !num(sent)) || !Array.isArray(value)) return;
    for (let i = 0; i < value.length; i++) if (!num(value[i])) return;
    if (this.size !== value.length) this._make(value.length);
    let n = this.length;
    const guessed = sent === undefined;
    if (n && guessed !== this.guessed) { this.reset(); n = 0; } // two clocks: the place in the room's snapshot, then the player's own
    this.guessed = guessed;
    if (guessed) sent = n ? this._guessSent(time) : time;
    const trip = time - sent;
    // A sender whose clock has changed has reloaded the page.
    if (n && Math.abs(trip - this.trip) > 5000) { this.reset(); n = 0; }
    if (n && sent <= this._t(n - 1)) return;

    this.trip = n ? Math.min(trip, this.trip + (time - this.seenAt) * 0.002) : trip; // clocks drift and routes change
    this.seenAt = time;
    const lateness = trip - this.trip;
    // Settles where some 8 values in 100 are later than this; quick to grow, slow to shrink.
    this.late = Math.max(2, Math.min(180, this.late + (lateness > this.late ? Math.min(14, lateness - this.late) : -1.2)));

    if (n) {
      const gap = sent - this._t(n - 1), o = this._at(n - 1), v = this.values;
      const d = Math.hypot(value[0] - v[o], value[1] - v[o + 1], value[2] - v[o + 2]);
      if (d > 15 + 0.15 * Math.max(100, gap)) { // more than 150 m/s over the gap
        this.length = 0;
        n = 0;
        this.play = null;
      } else {
        // The relay sends nothing while a player stands still: they set off one interval ago, not at the last value.
        if (this.rest && gap > 1.5 * this.cadence) this._add(sent - this.cadence, this.values, o);
        else if (d > 0.02) this.cadence += (Math.min(1200, Math.max(33, gap)) - this.cadence) * (gap < this.cadence ? 0.35 : 0.15);
      }
    }
    // What is drawn now must not change because of what has just arrived: keep the difference and let it fade.
    const drawing = this.play !== null && this.length > 0;
    if (drawing) this._keep(1);
    this._add(sent, value, 0);
    if (drawing) this._keep(-1);
  }

  /** Add the drawn place and speed to what is being let out, or take them off. */
  _keep(sign) {
    const { now, speed, off, slip } = this;
    this._curve(this.play, now, speed);
    for (let j = 0; j < this.size; j++) { off[j] += sign * now[j]; slip[j] += sign * speed[j]; }
    if (sign < 0) for (let j = 0; j < this.size; j++) if (this.turns[j]) off[j] = wrap(off[j]);
  }

  /**
   * An older relay does not pass the sender's time on. Its values were still measured at an even pace, whatever pace they
   * arrive at: keep that pace and follow the arrivals slowly.
   */
  _guessSent(time) {
    const last = this._t(this.length - 1), even = last + this.cadence, early = time - this.trip - even;
    if (Math.abs(early) > 1000) return Math.max(last + 1, time - this.trip);
    return even + Math.max(-0.4 * this.cadence, Math.min(0.25 * this.cadence, early * (early < 0 ? 0.5 : 0.08)));
  }

  _make(size) {
    this.size = size;
    this.times = new Float64Array(KEEP);
    this.values = new Float64Array(KEEP * size); // angles unwound, so that neighbours differ by the short way round
    this.slopes = new Float64Array(KEEP * size); // the speed at each value, per ms
    this.now = new Float64Array(size);
    this.speed = new Float64Array(size);
    this.off = new Float64Array(size); // what is still being let out
    this.slip = new Float64Array(size); // and its speed, per ms
    this.straight = new Uint8Array(size);
    this.turns = new Uint8Array(size);
    for (const j of this.linear) if (j < size) this.straight[j] = 1;
    for (const j of this.angles) if (j < size) this.turns[j] = 1;
    this.out = new Array(size).fill(0);
    this.reset();
  }

  _add(time, from, o) {
    if (this.length === KEEP) { this.first = (this.first + 1) % KEEP; this.length -= 1; }
    const i = this.length++, at = this._at(i), v = this.values;
    this.times[(this.first + i) % KEEP] = time;
    for (let j = 0; j < this.size; j++) v[at + j] = from[o + j];
    this.rest = false;
    if (i === 0) { this.slopes.fill(0, at, at + this.size); return; }
    const b = this._at(i - 1);
    for (let j = 0; j < this.size; j++) if (this.turns[j]) v[at + j] = v[b + j] + wrap(v[at + j] - v[b + j]);
    this.rest = Math.abs(v[at] - v[b]) < 0.011 && Math.abs(v[at + 1] - v[b + 1]) < 0.011 && Math.abs(v[at + 2] - v[b + 2]) < 0.011;
    this._bend(i);
  }

  /** The speed at the newest value `i`, bent on from the last two steps, and at the one before, now that both its sides are known. */
  _bend(i) {
    const { values: v, slopes: m, size } = this;
    const c = this._at(i), b = this._at(i - 1), h1 = this._t(i) - this._t(i - 1);
    if (i === 1) {
      for (let j = 0; j < size; j++) m[b + j] = m[c + j] = (v[c + j] - v[b + j]) / h1;
      return;
    }
    const a = this._at(i - 2), h0 = this._t(i - 1) - this._t(i - 2);
    for (let j = 0; j < size; j++) {
      const back = (v[b + j] - v[a + j]) / h0, on = (v[c + j] - v[b + j]) / h1;
      m[b + j] = (back * h1 + on * h0) / (h0 + h1);
      m[c + j] = on + (on - back) * 0.5;
    }
  }

  /** The curve at sender's time `t` into `out`, and its speed into `speed` when given. */
  _curve(t, out, speed = null) {
    const { values: v, slopes: m, straight, size } = this;
    let i = this.length - 1;
    while (i > 0 && this._t(i) > t) i--;
    const a = this._at(i), t0 = this._t(i);
    if (t <= t0) { // at or before the first value
      for (let j = 0; j < size; j++) out[j] = v[a + j];
      if (speed) speed.fill(0);
    } else if (i === this.length - 1) {
      // Past the newest value: on along its speed for `extrapolate`, then easing to a stop.
      const past = t - t0, easing = Math.max(0, Math.min(past, EASE_MS + this.extrapolate) - this.extrapolate);
      const run = this.rest ? 0 : Math.min(past, this.extrapolate) + easing - easing * easing / (2 * EASE_MS);
      const rate = this.rest ? 0 : 1 - easing / EASE_MS;
      for (let j = 0; j < size; j++) out[j] = v[a + j] + (straight[j] ? 0 : m[a + j] * run);
      if (speed) for (let j = 0; j < size; j++) speed[j] = straight[j] ? 0 : m[a + j] * rate;
    } else {
      const b = this._at(i + 1), h = this._t(i + 1) - t0, f = (t - t0) / h, f2 = f * f, f3 = f2 * f;
      const p1 = 3 * f2 - 2 * f3, m0 = (f3 - 2 * f2 + f) * h, m1 = (f3 - f2) * h;
      for (let j = 0; j < size; j++) {
        const p = v[a + j], step = v[b + j] - p;
        out[j] = straight[j] ? p + step * f : p + step * p1 + m0 * m[a + j] + m1 * m[b + j];
      }
      if (!speed) return;
      const q1 = 6 * (f - f2) / h, n0 = 3 * f2 - 4 * f + 1, n1 = 3 * f2 - 2 * f;
      for (let j = 0; j < size; j++) {
        const step = v[b + j] - v[a + j];
        speed[j] = straight[j] ? step / h : step * q1 + n0 * m[a + j] + n1 * m[b + j];
      }
    }
  }

  /**
   * The value to draw at `time` (ms), or null before anything has arrived. The array is reused by the next call.
   * @param {number} time
   * @returns {number[]|null}
   */
  sample(time) {
    if (!this.length) return null;
    const wanted = Math.max(this.cadence / 4, this.cadence - GUESS_MS) + this.late + 6;
    const target = time - this.trip - wanted;
    const dt = this.drawnAt === null ? 0 : Math.max(0, Math.min(250, time - this.drawnAt));
    if (this.play === null) {
      this.play = target;
      this._settle();
    } else {
      const behind = target - this.play - dt;
      // More than a second out: this page was held up or the sender was; there is no use in catching up slowly.
      if (Math.abs(behind) > 1000) { this.play = target; this._settle(); }
      else this.play += dt + Math.max(-MAX_STRETCH * dt, Math.min(MAX_STRETCH * dt, behind * 0.004 * dt));
    }
    this.drawnAt = time;
    this.delay = time - this.trip - this.play;
    const { now, off, slip, out, size, turns } = this;
    this._curve(this.play, now);
    // A critically damped spring: the place and the speed both stay continuous.
    const fade = Math.exp(-SPRING * dt);
    for (let j = 0; j < size; j++) {
      const pull = (slip[j] + SPRING * off[j]) * dt;
      off[j] = (off[j] + pull) * fade;
      slip[j] = (slip[j] - SPRING * pull) * fade;
      const v = now[j] + off[j];
      out[j] = turns[j] ? wrap(v) : v;
    }
    return out;
  }

  /**
   * The values from the one being drawn to the newest, and always the last two: where the sender has said it was, ahead of
   * what is drawn here. Copies, oldest first.
   */
  ahead() {
    let i = this.length - 1;
    while (i > 0 && (i > this.length - 2 || (this.play !== null && this._t(i) > this.play))) i--;
    const list = [];
    for (i = Math.max(0, i); i < this.length; i++) list.push(Array.from(this.values.subarray(this._at(i), this._at(i) + this.size)));
    return list;
  }

  _settle() { this.off.fill(0); this.slip.fill(0); }
}
const KEEP = 8; // values held: enough for the curve's ends and a burst after a stall
const GUESS_MS = 75; // of the interval between values, this much is guessed ahead instead of waited for
const MAX_STRETCH = 0.12; // drawn time runs at most this much faster or slower than the clock
const EASE_MS = 400; // from full speed to a stop when nothing more comes
const SPRING = 0.014; // per ms: how quickly a wrong guess is let out

/**
 * Lets out the corrections that each snapshot of the host's city makes. This client moves the cars and people on between
 * snapshots; a new one then puts each a little ahead or back, five times a second. The difference is kept and faded over
 * a moment. Things have {id, x, z, heading}; the simulation always works from the true places:
 * `lift` before it (and before a snapshot replaces the lists), `replaced` after a snapshot, `lay` when all is done.
 */
export class Glide {
  constructor() { this.rows = new Map(); this.turn = 0; }

  /** Note where everything is drawn and take the corrections off. */
  lift(list) {
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      let r = this.rows.get(o.id);
      if (!r) this.rows.set(o.id, r = { x: 0, z: 0, h: 0, atX: 0, atZ: 0, atH: 0, turn: 0 });
      r.atX = o.x; r.atZ = o.z; r.atH = o.heading;
      if (r.x || r.z || r.h) { o.x -= r.x; o.z -= r.z; o.heading = wrap(o.heading - r.h); }
    }
  }

  /** The list has come from a snapshot: whatever stands elsewhere than drawn slides there, unless that is far. */
  replaced(list) {
    for (let i = 0; i < list.length; i++) {
      const o = list[i], r = this.rows.get(o.id);
      if (!r) continue;
      const x = r.atX - o.x, z = r.atZ - o.z;
      if (Math.hypot(x, z) > GLIDE_REACH) { r.x = r.z = r.h = 0; continue; }
      r.x = x; r.z = z; r.h = wrap(r.atH - o.heading);
    }
  }

  /** Put what is left of the corrections back on. */
  lay(list, dt) {
    const fade = 1 - Math.exp(-dt * GLIDE_RATE);
    for (let i = 0; i < list.length; i++) {
      const o = list[i], r = this.rows.get(o.id);
      if (!r) continue;
      r.turn = this.turn;
      const d = Math.hypot(r.x, r.z);
      if (d < 0.003 && Math.abs(r.h) < 0.002) { r.x = r.z = r.h = 0; continue; }
      const keep = 1 - (d > 0 ? Math.min(fade, GLIDE_SPEED * dt / d) : fade); // a long way back is not run through in a flash
      r.x *= keep; r.z *= keep; r.h *= 1 - fade;
      o.x += r.x; o.z += r.z; o.heading = wrap(o.heading + r.h);
    }
  }

  /** After the last list of a frame: forget what is gone. */
  end() {
    for (const [id, r] of this.rows) if (r.turn !== this.turn) this.rows.delete(id);
    this.turn = 1 - this.turn;
  }

  clear() { this.rows.clear(); }
}
const GLIDE_REACH = 15; // metres
const GLIDE_RATE = 5; // per second
const GLIDE_SPEED = 7; // m/s

const triple = (v) => Array.isArray(v) && v.length === 3 && v.every(num);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const at = (p) => [p.x, p.y, p.z];
const placed = (p) => !!p && typeof p === 'object' && num(p.x) && num(p.y) && num(p.z);

/** True when a wall or the ground lies between two points (ends excluded by 0.75 m). */
function blocked(world, from, to) {
  const d = dist(from, to);
  const step = 0.5;
  for (let s = 0.75; s < d - 0.75; s += step) {
    const f = s / d;
    const x = from[0] + (to[0] - from[0]) * f;
    const y = from[1] + (to[1] - from[1]) * f;
    const z = from[2] + (to[2] - from[2]) * f;
    if (world.safeZoneAt(x, z)) return true;
    if (typeof world.heightAt === 'function' && y < world.heightAt(x, z) - 0.3) return true;
    if (typeof world.buildingAt === 'function' && world.buildingAt(x, z) && y < world.roofHeightAt(x, z)) return true;
  }
  return false;
}

/**
 * Re-check, on the victim's own client, a claim that another player hit them, before any damage
 * is applied. Refused unless: the weapon is in `weapons`; the shooter's last known position is
 * within 3 m of `from` and the target's within 3 m of `to`; `from`..`to` is within the weapon's
 * range and not through a building or the ground; `damage` is positive and no more than the
 * weapon's maximum at that distance; neither player is protected or in a safe zone; both are in bounds.
 * @param {{weapon: string, from: number[], to: number[], damage: number}} claim
 * @param {{x: number, y: number, z: number, protected?: boolean}} shooter last known state of the shooter
 * @param {{x: number, y: number, z: number, protected?: boolean}} target this client's own player
 * @param {{inBounds: Function, safeZoneAt: Function, heightAt?: Function, buildingAt?: Function, roofHeightAt?: Function}} world
 * @param {{weapons: Object<string, {damage: number, range: number, pellets?: number}>,
 *   maxDamage?: (weapon: object, distance: number) => number}} opts maxDamage defaults to damage x pellets
 * @returns {boolean}
 */
export function acceptHit(claim, shooter, target, world, { weapons, maxDamage = (w) => w.damage * (w.pellets ?? 1), targetSlack = HIT_SLACK } = {}) {
  if (!claim || typeof claim !== 'object' || !weapons || typeof claim.weapon !== 'string' || !Object.hasOwn(weapons, claim.weapon)) return false;
  const w = weapons[claim.weapon];
  if (!w || !num(w.damage) || !num(w.range)) return false;
  if (!triple(claim.from) || !triple(claim.to) || !num(claim.damage) || claim.damage <= 0) return false;
  if (!placed(shooter) || !placed(target)) return false;
  if (shooter.protected || target.protected) return false;
  for (const p of [shooter, target]) {
    if (!world.inBounds(p.x, p.z) || world.safeZoneAt(p.x, p.z)) return false;
  }
  if (world.safeZoneAt(claim.from[0], claim.from[2]) || world.safeZoneAt(claim.to[0], claim.to[2])) return false;
  if (dist(at(shooter), claim.from) > HIT_SLACK || dist(at(target), claim.to) > targetSlack) return false;
  const d = dist(claim.from, claim.to);
  if (d > w.range + 0.002) return false;
  const most = maxDamage(w, Math.min(d, w.range));
  if (!num(most) || claim.damage > most + 0.002) return false;
  return !blocked(world, claim.from, claim.to);
}

/**
 * Who simulates traffic, pedestrians and police: the room host while connected, else the first
 * connected player in seat order, else null. Every client computes the same answer from the same
 * room state, so a host leaving hands over without duplication.
 * @param {{id: string, connected?: boolean}[]} players in seat order
 * @param {string|null} host
 * @returns {string|null}
 */
export function authorityOf(players, host) {
  if (!Array.isArray(players)) return null;
  let first = null; // asked every frame, so without a list of its own
  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    if (!p || p.connected === false) continue;
    if (p.id === host) return host;
    first ??= p.id;
  }
  return first ?? null;
}
