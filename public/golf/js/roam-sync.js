// Open-world network state: compact wire arrays for players, vehicles and the host's entity
// snapshot, strict validation of anything another player sends, smoothing of remote motion,
// re-checking of hit claims, and who simulates ambient life. Pure: no sockets, no clock, no output.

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
 * @returns {object|null} the state packPlayer takes (seat null when not seated)
 */
export function unpackPlayer(a, bounds) {
  if (!Array.isArray(a) || a.length !== 10 || !validBounds(bounds)) return null;
  const [x, y, z, h, mode, anim, vehicleId, seat, hp, flags] = a;
  if (!inX(x, bounds) || !alt(y) || !inZ(z, bounds) || !heading(h)) return null;
  if (!int(mode, 0, MODES.length - 1) || !int(anim, 0, ANIMS.length - 1)) return null;
  if (!(vehicleId === null || validId(vehicleId)) || !int(seat, -1, MAX_SEAT) || !health(hp) || !int(flags, 0, 255)) return null;
  if (mode === 1 && vehicleId === null) return null;
  const signal = mode === 1 ? driverSignal(anim) : 0;
  return {
    x, y, z, heading: wrap(h), mode, anim: signal ? 'sit' : ANIMS[anim], ...(signal ? { signal } : {}),
    vehicleId, seat: seat < 0 ? null : seat, health: hp,
    protected: (flags & FLAG_PROTECTED) !== 0, armed: (flags & FLAG_ARMED) !== 0,
  };
}

/**
 * Pack a vehicle (sent by its driver): `[id, kind, x, y, z, heading, pitch, roll, speed, steer, health]`.
 * @param {{id: number|string, kind: string, x: number, y: number, z: number, heading: number,
 *   pitch: number, roll: number, speed: number, steer: number, health: number}} v
 * @returns {Array} wire array
 */
export function packVehicle(v) {
  return [v.id, code(VEHICLE_KINDS, v.kind), cm(v.x), cm(v.y), cm(v.z), mrad(wrap(v.heading)), mrad(v.pitch), mrad(v.roll),
    cm(v.speed), mrad(v.steer), Math.round(v.health), ...(int(v.colour, 0, 0xffffff) ? ['#' + v.colour.toString(16).padStart(6, '0')] : [])];
}

/**
 * Read a vehicle another client sent; null when malformed, out of bounds (50 m margin), faster
 * than 90 m/s, tilted past pi, steered past 1.5 or with health outside 0..100.
 * @param {*} a received value
 * @param {{minX: number, maxX: number, minZ: number, maxZ: number}} bounds world bounds
 * @returns {object|null}
 */
export function unpackVehicle(a, bounds) {
  if (!Array.isArray(a) || (a.length !== 11 && (a.length !== 12 || typeof a[11] !== 'string' || !/^#[0-9a-f]{6}$/.test(a[11]))) || !validBounds(bounds)) return null;
  const [id, kind, x, y, z, h, pitch, roll, speed, steer, hp] = a;
  if (!validId(id) || !int(kind, 0, VEHICLE_KINDS.length - 1)) return null;
  if (!inX(x, bounds) || !alt(y) || !inZ(z, bounds) || !heading(h)) return null;
  if (!num(pitch) || Math.abs(pitch) > Math.PI || !num(roll) || Math.abs(roll) > Math.PI) return null;
  if (!num(speed) || Math.abs(speed) > MAX_SPEED || !num(steer) || Math.abs(steer) > MAX_STEER || !health(hp)) return null;
  return { id, kind: VEHICLE_KINDS[kind], x, y, z, heading: wrap(h), pitch, roll, speed, steer, health: hp, ...(a.length === 12 ? { colour: Number.parseInt(a[11].slice(1), 16) } : {}) };
}

const ENTRY = {
  cars: {
    pack: (c) => [c.id, code(VEHICLE_KINDS, c.kind), cm(c.x), cm(c.z), mrad(wrap(c.heading)), cm(c.speed), c.colour | 0],
    unpack(a, b) {
      if (!Array.isArray(a) || a.length !== 7) return null;
      const [id, kind, x, z, h, speed, colour] = a;
      if (!validId(id) || !int(kind, 0, VEHICLE_KINDS.length - 1) || !inX(x, b) || !inZ(z, b) || !heading(h)) return null;
      if (!num(speed) || Math.abs(speed) > MAX_SPEED || !int(colour, 0, 0xffffff)) return null;
      return { id, kind: VEHICLE_KINDS[kind], x, z, heading: wrap(h), speed, colour };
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
 * Smooth remote motion: values are pushed as they arrive and sampled each frame `delay` ms in the
 * past, interpolating between the samples around that time (angles the short way), extrapolating
 * at most `extrapolate` ms when starved, and snapping to the newest value when it is more than
 * `snap` metres from the rendered one (a respawn or teleport). Times are in milliseconds and are
 * passed in by the caller.
 */
export class Interp {
  /**
   * @param {{delay?: number, cadence?: number, extrapolate?: number, snap?: number, angles?: number[], position?: number[], max?: number}} [opts]
   *   angles: indices holding angles in radians; position: indices measured for the snap distance
   *   (default x, y, z = 0, 1, 2); max: samples kept at most. An optional expected interval
   *   in milliseconds lets the presentation delay follow packet arrival jitter.
   */
  constructor({ delay = 150, cadence = 0, extrapolate = 250, snap = 20, angles = [], position = [0, 1, 2], max = 32 } = {}) {
    this.delay = delay;
    this.cadence = cadence;
    this.arrivalJitter = 0;
    this.presentedAt = -Infinity;
    this.extrapolate = extrapolate;
    this.snap = snap;
    this.angles = new Set(angles);
    this.position = position;
    this.max = max;
    this._samples = [];
  }

  /** Samples held. */
  get length() { return this._samples.length; }

  /**
   * Add a received value. Ignored when the time is not after the newest sample, or the value is not
   * an array of finite numbers of the same length as the others.
   * @param {number} time ms
   * @param {number[]} value
   */
  push(time, value) {
    if (!num(time) || !Array.isArray(value) || !value.every(num)) return;
    const s = this._samples;
    const last = s[s.length - 1];
    if (last && (time <= last.t || value.length !== last.v.length)) return;
    if (last && this.cadence > 0) {
      const error = Math.abs(time - last.t - this.cadence);
      this.arrivalJitter = Math.max(error, this.arrivalJitter * 0.85);
      // Keep one update interval plus headroom. Recover from a burst faster than settling.
      const wanted = Math.min(this.cadence * 2.25, this.cadence + 12 + this.arrivalJitter * 2);
      this.delay += Math.max(-5, Math.min(10, wanted - this.delay));
    }
    s.push({ t: time, v: value.slice() });
    if (s.length > this.max) s.splice(0, s.length - this.max);
  }

  /**
   * The value to draw at `time` (ms), or null before anything has arrived. Returns a new array.
   * @param {number} time
   * @returns {number[]|null}
   */
  sample(time) {
    const s = this._samples;
    if (!s.length || !num(time)) return s.length ? s[s.length - 1].v.slice() : null;
    let at = time - this.delay;
    if (this.cadence > 0) {
      // A newly increased buffer can hold a frame, but never rewind the rendered motion.
      this.presentedAt = Math.max(at, this.presentedAt);
      at = this.presentedAt;
    }
    // Keep one sample at or before the render time (and always the newest two, for extrapolating).
    let i = 0;
    while (i + 2 < s.length && s[i + 1].t <= at) i++;
    if (i > 0) s.splice(0, i);
    const newest = s[s.length - 1];
    let v;
    if (s.length === 1 || at <= s[0].t) {
      v = s[0].v.slice(); // only one sample, or before the first: hold it
    } else if (at < newest.t) {
      const [a, b] = s;
      v = this._mix(a.v, b.v, (at - a.t) / (b.t - a.t));
    } else {
      const prev = s[s.length - 2];
      const k = Math.min(at - newest.t, this.extrapolate) / (newest.t - prev.t);
      v = this._mix(prev.v, newest.v, 1 + k);
    }
    let d2 = 0;
    for (const j of this.position) if (j < v.length) d2 += (newest.v[j] - v[j]) ** 2;
    if (d2 > this.snap * this.snap) {
      s.splice(0, s.length - 1);
      return newest.v.slice();
    }
    return v;
  }

  _mix(a, b, f) {
    return a.map((x, j) => (this.angles.has(j) ? wrap(x + wrap(b[j] - x) * f) : x + (b[j] - x) * f));
  }
}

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
  const live = players.filter((p) => p && p.connected !== false);
  return (live.find((p) => p.id === host) ?? live[0])?.id ?? null;
}
