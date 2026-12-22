// The escalating police response around a pursuit: street names for radio traffic, roadblocks at
// real chokepoints (the river and creek bridges, the highway ramps), spike strips, tyres going
// flat, and the helicopter with its searchlight. Pure: no DOM, no three.js, no clock (dt passed
// in), no randomness.
//
// Coordinates follow the game: x east, z south (north is -z); heading 0 faces north and turns
// clockwise, forward (sin h, -cos h), right (cos h, sin h).

export const RESPONSE = Object.freeze({
  roadblockStars: 3,
  spikeStars: 3,
  heliStars: 3,
  shootStars: 3,
  roadblockAhead: Object.freeze([150, 560]), // m ahead of the suspect
  roadblockCone: 0.55, // rad either side of the suspect's way
  roadblockHidden: 330, // m: closer than this, a chokepoint in the suspect's clear view is the last choice
  roadblockLife: 75, // s before units give up on a roadblock
  roadblockPassed: 90, // m beyond it before it is lifted
  maxRoadblocks: 2,
  roadblockEvery: 14, // s between new roadblocks
  spikeBefore: 24, // m on the suspect's side of the block
  spikeLength: 7.5, // m: one strip covers about two lanes
  laneWidth: 3.4,
});

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const headingOf = (dx, dz) => Math.atan2(dx, -dz);

function nearestOnPolyline(pts, x, z) {
  let best = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const dx = bx - ax, dz = bz - az;
    const l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0;
    const px = ax + dx * t, pz = az + dz * t;
    const d = Math.hypot(x - px, z - pz);
    if (!best || d < best.d) best = { d, x: px, z: pz, heading: headingOf(dx, dz), i };
  }
  return best;
}

/**
 * Street names by position, for dispatch ("Washington St near Jackson St").
 */
/**
 * Light bar flash patterns by department: each side (left red, right blue) flashes in a burst,
 * the other side answering half a cycle later. Period in seconds; flashes as [start, end) of the
 * cycle. The city sedan's own bar (vehicles-view.js) double-flashes at 2.2 Hz; the rest are the
 * usual LED bar modes: quad flash, triple flash and a fast tactical strobe.
 */
export const LIGHT_PATTERNS = Object.freeze({
  patrol: Object.freeze({ period: 1 / 2.2, flashes: Object.freeze([0, 0.12, 0.2, 0.32]) }),
  sheriff: Object.freeze({ period: 1.1, flashes: Object.freeze([0, 0.07, 0.11, 0.18, 0.22, 0.29, 0.33, 0.4]) }),
  trooper: Object.freeze({ period: 0.95, flashes: Object.freeze([0, 0.08, 0.13, 0.21, 0.26, 0.34]) }),
  tactical: Object.freeze({ period: 0.32, flashes: Object.freeze([0, 0.07, 0.13, 0.2]) }),
});

/**
 * Which sides of a light bar are lit at time `t`: out[0] left (red), out[1] right (blue), 1 or 0.
 * `phase` (0..1) desynchronises units. Allocates nothing.
 */
export function lightBar(type, t, phase = 0, out = [0, 0]) {
  const p = LIGHT_PATTERNS[type] ?? LIGHT_PATTERNS.patrol;
  const f = p.flashes;
  for (let side = 0; side < 2; side++) {
    let ph = (t / p.period + phase + side * 0.5) % 1;
    if (ph < 0) ph += 1;
    let on = 0;
    for (let i = 0; i < f.length; i += 2) if (ph >= f[i] && ph < f[i + 1]) { on = 1; break; }
    out[side] = on;
  }
  return out;
}

const SUFFIX = /\s+(Street|Drive|Avenue|Road|Lane|Circle|Court|Boulevard|Place|Way|Terrace|Parkway|Trail)$/;

/**
 * A street as it is said on the radio: "Washington" for North Washington Street's "North
 * Washington", "Highway 190" for MO 190, "County Road 230" for Liv 230. The type word stays when
 * two streets would sound the same ("Park Avenue", "Park Lane").
 * @param {string} name @param {Set<string>|null} [ambiguous] short names shared by two streets
 */
export function radioName(name, ambiguous = null) {
  if (typeof name !== 'string' || !name) return '';
  let m;
  if ((m = /^MO (\d+)$/.exec(name))) return `Highway ${m[1]}`;
  if ((m = /^Liv (\d+)$/.exec(name))) return `County Road ${m[1]}`;
  if (name === 'John F Kennedy Avenue') return 'JFK';
  const base = name.replace(SUFFIX, '');
  return base === name || ambiguous?.has(base) ? name : base;
}

export class Places {
  /** @param {{roads?: Array<{name?: string, pts: number[][]}>}} course */
  constructor(course, cell = 60) {
    this.cell = cell;
    this.grid = new Map();
    const bases = new Map();
    for (const road of course?.roads ?? []) {
      if (!road?.name) continue;
      const base = road.name.replace(SUFFIX, '');
      if (!bases.has(base)) bases.set(base, new Set());
      bases.get(base).add(road.name);
    }
    this.ambiguous = new Set([...bases].filter(([, set]) => set.size > 1).map(([b]) => b));
    this._radio = new Map();
    for (const road of course?.roads ?? []) {
      if (!road?.name || !Array.isArray(road.pts) || road.pts.length < 2) continue;
      for (let i = 0; i + 1 < road.pts.length; i++) {
        const [ax, az] = road.pts[i], [bx, bz] = road.pts[i + 1];
        const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / cell));
        const seen = new Set();
        for (let k = 0; k <= steps; k++) {
          const key = this._key(ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps);
          if (seen.has(key)) continue;
          seen.add(key);
          let list = this.grid.get(key);
          if (!list) this.grid.set(key, (list = []));
          list.push([road.name, ax, az, bx, bz]);
        }
      }
    }
  }

  _key(x, z) {
    return (Math.floor(x / this.cell) + 32768) * 65536 + Math.floor(z / this.cell) + 32768;
  }

  /** The named streets nearest (x, z), closest first: [{name, d}] within `range` m. */
  near(x, z, range = 45) {
    const out = new Map();
    const r = Math.ceil(range / this.cell);
    const cx = Math.floor(x / this.cell), cz = Math.floor(z / this.cell);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      for (const [name, ax, az, bx, bz] of this.grid.get((cx + i + 32768) * 65536 + cz + j + 32768) ?? []) {
        const dx = bx - ax, dz = bz - az;
        const l2 = dx * dx + dz * dz;
        const t = l2 > 0 ? clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0;
        const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d <= range && !(out.get(name) <= d)) out.set(name, d);
      }
    }
    return [...out].map(([name, d]) => ({ name, d })).sort((a, b) => a.d - b.d);
  }

  /** The name `near` would put first within 60 m, without making the list (the chase asks on every step). */
  street(x, z) {
    const range = 60, names = this._names ??= [], dists = this._dists ??= [];
    names.length = dists.length = 0;
    const cx0 = Math.floor(x / this.cell), cz0 = Math.floor(z / this.cell), r = Math.ceil(range / this.cell);
    for (let i = cx0 - r; i <= cx0 + r; i++) for (let j = cz0 - r; j <= cz0 + r; j++) {
      const list = this.grid.get((i + 32768) * 65536 + j + 32768);
      if (!list) continue;
      for (const seg of list) {
        const ax = seg[1], az = seg[2], dx = seg[3] - ax, dz = seg[4] - az;
        const l2 = dx * dx + dz * dz;
        const t = l2 > 0 ? clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0;
        const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (!(d <= range)) continue;
        const k = names.indexOf(seg[0]);
        if (k < 0) { names.push(seg[0]); dists.push(d); } else if (d < dists[k]) dists[k] = d;
      }
    }
    let best = 0;
    for (let k = 1; k < names.length; k++) if (dists[k] < dists[best]) best = k; // a tie goes to the first met
    return names.length ? names[best] : '';
  }

  /** "Washington St near Jackson St", "Washington St", or "" off the map's streets. */
  place(x, z) {
    const list = this.near(x, z, 70);
    if (!list.length) return '';
    const cross = list.find((s, i) => i > 0 && s.d < 45);
    return cross ? `${list[0].name} near ${cross.name}` : list[0].name;
  }

  /** The radio form of a full street name (cached). */
  radio(name) {
    let r = this._radio.get(name);
    if (r === undefined) this._radio.set(name, (r = radioName(name, this.ambiguous)));
    return r;
  }

  /** The street at (x, z) as said on the radio ("Washington"), or ''. */
  radioStreet(x, z) {
    const n = this.street(x, z);
    return n ? this.radio(n) : '';
  }

  /** Where (x, z) is, as said on the radio: "Washington and Cherry" at a corner, "Washington near Cherry", "Washington". */
  radioPlace(x, z) {
    const list = this.near(x, z, 70);
    if (!list.length) return '';
    const a = this.radio(list[0].name);
    const cross = list.find((s, i) => i > 0 && s.d < 45 && this.radio(s.name) !== a);
    if (!cross) return a;
    return `${a} ${list[0].d < 20 && cross.d < 20 ? 'and' : 'near'} ${this.radio(cross.name)}`;
  }

  /** The next cross street ahead of (x, z) along `heading` (radio form), or ''. */
  crossAhead(x, z, heading, street = this.street(x, z)) {
    const fx = Math.sin(heading), fz = -Math.cos(heading);
    for (const d of [40, 80, 120]) {
      const hit = this.near(x + fx * d, z + fz * d, 22).find((s) => s.name !== street);
      if (hit) return this.radio(hit.name);
    }
    return '';
  }
}

/**
 * Chokepoints from the map: every drivable bridge (both ends) and every highway ramp.
 * @param {object} course {roads, drivableBridges: [{road, a: [x, z], b: [x, z]}]}
 * @returns {Array<{kind: 'bridge'|'ramp', x, z, heading, lanes, name, road, a, b}>}
 */
export function chokepoints(course) {
  const roads = new Map((course?.roads ?? []).map((r) => [r.id, r]));
  const out = [];
  for (const b of course?.drivableBridges ?? []) {
    if (!Array.isArray(b?.a) || !Array.isArray(b?.b)) continue;
    const road = roads.get(b.road);
    const len = Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]);
    if (!(len > 8)) continue;
    out.push({ kind: 'bridge', x: (b.a[0] + b.b[0]) / 2, z: (b.a[1] + b.b[1]) / 2, heading: headingOf(b.b[0] - b.a[0], b.b[1] - b.a[1]),
      lanes: Math.max(2, road?.lanes ?? 2), name: road?.name ? `the ${radioName(road.name)} bridge` : 'the bridge', road: b.road, a: b.a, b: b.b, length: len,
      oneway: !!road?.oneway });
  }
  for (const r of course?.roads ?? []) {
    if (!/_link$/.test(r?.kind ?? '') || !Array.isArray(r.pts) || r.pts.length < 2) continue;
    const pts = r.pts;
    const len = pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0);
    if (len < 40) continue;
    // Block a ramp a little way in from its start, where it is one road wide.
    const k = Math.min(pts.length - 1, 1);
    const x = pts[0][0] + (pts[k][0] - pts[0][0]) * Math.min(1, 25 / Math.max(1, Math.hypot(pts[k][0] - pts[0][0], pts[k][1] - pts[0][1])));
    const z = pts[0][1] + (pts[k][1] - pts[0][1]) * Math.min(1, 25 / Math.max(1, Math.hypot(pts[k][0] - pts[0][0], pts[k][1] - pts[0][1])));
    out.push({ kind: 'ramp', x, z, heading: headingOf(pts[k][0] - pts[0][0], pts[k][1] - pts[0][1]), lanes: Math.max(1, r.lanes ?? 1),
      name: r.name ? `the ${r.name.replace(/^Ramp to /, '')} ramp` : 'the highway ramp', road: r.id, a: pts[0], b: pts.at(-1), length: len, oneway: !!r.oneway });
  }
  return out;
}

/**
 * The chokepoint ahead of a suspect worth blocking, or null.
 * @param {Array<object>} chokes from chokepoints()
 * @param {{x, z, heading, speed}} s
 * @param {Set<*>} [skip] chokepoints already in use (by road id)
 */
export function chokeAhead(chokes, s, skip = null, seen = null) {
  const [lo, hi] = RESPONSE.roadblockAhead;
  const fx = Math.sin(s.heading), fz = -Math.cos(s.heading);
  let best = null, bestScore = Infinity;
  for (const c of chokes) {
    if (skip?.has(c.road)) continue;
    const dx = c.x - s.x, dz = c.z - s.z;
    const along = dx * fx + dz * fz;
    if (along < lo || along > hi) continue;
    const side = Math.abs(dx * fz * -1 + dz * fx);
    if (side > along * Math.tan(RESPONSE.roadblockCone) + 20) continue;
    // A block the suspect can already see would pop up in front of them: one out of sight is set up first.
    const inView = along < RESPONSE.roadblockHidden && !!seen?.(c.x, c.z);
    const score = along + side * 2.5 - (c.kind === 'bridge' ? 120 : 0) + (inView ? 400 : 0);
    if (score < bestScore) { best = c; bestScore = score; }
  }
  return best;
}

/**
 * Lay out a roadblock: cars angled nose to nose across the carriageway on the suspect's side of the
 * chokepoint, flares in front and a spike strip short of it.
 * @param {object} c chokepoint
 * @param {{x, z}} from where the suspect is coming from
 * @returns {{x, z, heading, width, cars: Array<{x, z, heading}>, spikes: {x, z, heading, length}, flares: number[][], name, kind, road}}
 */
export function layoutRoadblock(c, from) {
  // Which end faces the suspect: block across the near end of a bridge, a third of the way on.
  let ax = c.x, az = c.z, h = c.heading;
  const toward = headingOf(from.x - c.x, from.z - c.z);
  if (Math.abs(wrap(toward - h)) < Math.PI / 2) h = wrap(h + Math.PI); // h now points away from the suspect
  if (c.kind === 'bridge' && c.a && c.b) {
    const near = Math.hypot(c.a[0] - from.x, c.a[1] - from.z) < Math.hypot(c.b[0] - from.x, c.b[1] - from.z) ? c.a : c.b;
    const t = Math.min(0.32, 18 / Math.max(c.length, 1));
    ax = near[0] + (c.x - near[0]) * 2 * t;
    az = near[1] + (c.z - near[1]) * 2 * t;
  }
  const fx = Math.sin(h), fz = -Math.cos(h); // away from the suspect
  const rx = Math.cos(h), rz = Math.sin(h);
  const width = Math.max(6.5, c.lanes * RESPONSE.laneWidth);
  const n = width > 11 ? 3 : 2;
  const cars = [];
  for (let k = 0; k < n; k++) {
    const lat = -width / 2 + (width * (k + 0.5)) / n;
    // Alternate angles so the noses meet in a shallow V facing the suspect.
    const tilt = (k % 2 ? 1 : -1) * 0.45;
    cars.push({ x: ax + rx * lat, z: az + rz * lat, heading: wrap(h + Math.PI / 2 + tilt) });
  }
  const sx = ax - fx * RESPONSE.spikeBefore, sz = az - fz * RESPONSE.spikeBefore;
  // A strip covers the lanes toward the suspect, leaving a lane open on wide roads.
  const length = Math.min(width - 0.5, Math.max(RESPONSE.spikeLength, width * 0.8));
  const spikes = { x: sx, z: sz, heading: wrap(h + Math.PI / 2), length };
  const flares = [];
  for (let k = 0; k < 5; k++) {
    const lat = -width / 2 + (width * (k + 0.5)) / 5;
    flares.push([ax - fx * (6 + (k % 2) * 3) + rx * lat, az - fz * (6 + (k % 2) * 3) + rz * lat]);
  }
  return { x: ax, z: az, heading: h, width, cars, spikes, flares, name: c.name, kind: c.kind, road: c.road };
}

/**
 * Did a car's front axle cross a spike strip between two positions?
 * @param {{x, z, heading, length}} strip
 * @param {number} px @param {number} pz previous position of the car's front
 * @param {number} x @param {number} z current position
 */
export function crossesStrip(strip, px, pz, x, z) {
  const hx = Math.sin(strip.heading) * strip.length / 2, hz = -Math.cos(strip.heading) * strip.length / 2;
  const ax = strip.x - hx, az = strip.z - hz, bx = strip.x + hx, bz = strip.z + hz;
  const d = (ux, uz, vx, vz) => ux * vz - uz * vx;
  const r1 = d(bx - ax, bz - az, px - ax, pz - az), r2 = d(bx - ax, bz - az, x - ax, z - az);
  const r3 = d(x - px, z - pz, ax - px, az - pz), r4 = d(x - px, z - pz, bx - px, bz - pz);
  return r1 * r2 <= 0 && r3 * r4 <= 0 && (r1 !== 0 || r2 !== 0);
}

/**
 * Spike strips against a car stepped by vehicle.js: each tyre whose contact point crossed a strip
 * since the last frame is punctured (vehicle.js lets it down, then the car runs on its rims).
 * @param {object} v the vehicle
 * @param {object[]} strips {x, z, heading, length}
 * @param {number[][]|null} prev the four wheel points last frame (updated in place to this frame's)
 * @param {(v: object, wheel: number) => boolean} puncture vehicle.js puncture
 * @param {(v: object, wheel: number, out: number[]) => number[]} wheelPoint vehicle.js wheelPoint
 * @param {object[]} [hit] filled with the strips that took a tyre
 * @returns {number} tyres punctured this frame
 */
export function spikeTyres(v, strips, prev, puncture, wheelPoint, hit = null) {
  if (hit) hit.length = 0;
  let n = 0;
  for (let i = 0; i < 4; i++) {
    const p = prev[i], px = p[0], pz = p[1];
    const now = wheelPoint(v, i, p); // overwrites prev[i] with this frame's point
    if (!prev.primed || v.punctured?.[i]) continue;
    for (const s of strips) {
      if (!crossesStrip(s, px, pz, now[0], now[1])) continue;
      if (puncture(v, i)) {
        n++;
        if (hit && !hit.includes(s)) hit.push(s);
      }
      break;
    }
  }
  prev.primed = true;
  return n;
}

export const HELI = Object.freeze({
  altitude: 62, // m above the ground
  speed: 48, // m/s top speed
  accel: 9,
  orbit: 46, // m orbit radius around the target
  orbitRate: 0.16, // rad/s
  beamRange: 150, // m slant range of the searchlight
  beamSlew: 1.6, // rad/s the light can be swung
  sweep: 30, // m half-width of the search sweep when lost
  spot: 9, // m radius of the light pool on the ground
  arrive: 340, // m from the target it starts out
});

/**
 * The police helicopter: flies to and orbits over the target, holds the searchlight on them while
 * they are in the open and sweeps the last known area when they are not.
 */
export class Helicopter {
  constructor(x, z, groundY = 0) {
    this.x = x;
    this.z = z;
    this.y = groundY + HELI.altitude + 40;
    this.vx = 0;
    this.vz = 0;
    this.heading = 0;
    this.bank = 0;
    this.pitch = 0;
    this.orbit = 0;
    this.rotor = 1;
    this.sx = x;
    this.sz = z;
    this.beamYaw = 0;
    this.lock = 0; // s the light has stayed on the target
    this.leaving = false;
    this.t = 0;
  }

  /**
   * @param {number} dt
   * @param {{x, z, vx?, vz?, known: boolean}} target known: police know where the suspect is (seen or reported)
   * @param {(x, z) => number} groundAt
   * @param {(x, z) => boolean} [covered] true where the suspect is hidden from above (indoors, under a deck)
   */
  step(dt, target, groundAt, covered = () => false) {
    if (!(dt > 0)) return this;
    this.t += dt;
    let gx, gz;
    if (this.leaving || !target) {
      gx = this.x + Math.sin(this.heading) * 400;
      gz = this.z - Math.cos(this.heading) * 400;
    } else {
      this.orbit += HELI.orbitRate * dt;
      gx = target.x + Math.sin(this.orbit) * HELI.orbit + (target.vx ?? 0) * 2;
      gz = target.z - Math.cos(this.orbit) * HELI.orbit + (target.vz ?? 0) * 2;
    }
    // Fly toward the goal with limited acceleration.
    const dx = gx - this.x, dz = gz - this.z;
    const d = Math.hypot(dx, dz);
    const want = Math.min(HELI.speed, d * 0.35 + Math.hypot(target?.vx ?? 0, target?.vz ?? 0));
    const wx = d > 0.1 ? (dx / d) * want : 0, wz = d > 0.1 ? (dz / d) * want : 0;
    const ax = clamp(wx - this.vx, -HELI.accel * dt, HELI.accel * dt);
    const az = clamp(wz - this.vz, -HELI.accel * dt, HELI.accel * dt);
    this.vx += ax;
    this.vz += az;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const sp = Math.hypot(this.vx, this.vz);
    if (sp > 2) {
      const h = headingOf(this.vx, this.vz);
      this.heading = wrap(this.heading + clamp(wrap(h - this.heading), -0.9 * dt, 0.9 * dt));
    }
    // Lean into the acceleration like a real rotorcraft.
    const fx = Math.sin(this.heading), fz = -Math.cos(this.heading);
    this.pitch += (clamp(-(ax * fx + az * fz) / dt * 0.02 - sp * 0.004, -0.3, 0.3) - this.pitch) * Math.min(1, dt * 2);
    this.bank += (clamp((ax * Math.cos(this.heading) + az * Math.sin(this.heading)) / dt * 0.03, -0.35, 0.35) - this.bank) * Math.min(1, dt * 2);
    const ground = groundAt?.(this.x, this.z) ?? 0;
    const alt = ground + HELI.altitude + (this.leaving ? 30 : 0);
    this.y += clamp(alt - this.y, -6 * dt, 6 * dt);
    // The searchlight: on the target when it can be seen from here, else a sweep round the last spot.
    if (target && !this.leaving) {
      const hidden = covered(target.x, target.z);
      let tx = target.x, tz = target.z;
      if (!target.known || hidden) {
        const a = this.t * 0.9;
        tx = target.x + Math.sin(a) * HELI.sweep;
        tz = target.z + Math.cos(a * 0.7) * HELI.sweep * 0.6;
      }
      const max = HELI.beamSlew * dt * Math.max(20, Math.hypot(this.x - this.sx, this.z - this.sz));
      const ex = tx - this.sx, ez = tz - this.sz;
      const e = Math.hypot(ex, ez);
      const k = e > max ? max / e : 1;
      this.sx += ex * k * Math.min(1, dt * 6);
      this.sz += ez * k * Math.min(1, dt * 6);
      const onTarget = !hidden && Math.hypot(this.sx - target.x, this.sz - target.z) < HELI.spot && this.slant(target.x, target.z, groundAt) < HELI.beamRange;
      this.lock = onTarget ? this.lock + dt : 0;
    } else this.lock = 0;
    return this;
  }

  slant(x, z, groundAt) {
    return Math.hypot(x - this.x, (groundAt?.(x, z) ?? 0) - this.y, z - this.z);
  }

  /** The light is on the suspect. */
  get sees() {
    return this.lock > 0.35;
  }
}
