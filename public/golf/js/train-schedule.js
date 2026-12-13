// The timetable: which train is where at a given game time. Pure: no DOM, no three.js, no clock of its own.
// Every client derives the same trains from the shared game clock (the host's traffic clock that already drives
// the weather), so all players see the same train in the same place with no network messages.
// Trips run one at a time per line, each a planned speed profile: line speed, curve limits held until the last
// car has cleared, power-limited acceleration and service braking (local/gameplay-dec12/train/NOTES.md).
import { makeConsist, reversedConsist, hashSeed, seeded, SLACK, CAR } from './train-consist.js';
import { DAY_CYCLE } from './street-weather.js';

export const MPH = 0.44704;
const GRID = 2; // metres between profile samples
const G = 9.81;

/**
 * The two operations on the drawn track. `from` picks the route's first end; progress runs from there.
 * cpkc: through freights on the Kansas City Subdivision (40 mph), about 60% of them at night.
 * mnc: the shortline local, bookended engines, west to the end of track and back east (25 mph, 20 in town).
 */
export const LINES = Object.freeze({
  cpkc: {
    id: 'cpkc', name: 'Kansas City Subdivision', from: [957.55, 4756], vmax: 40 * MPH, aLat: 0.9,
    first: 40, headway: [45, 150], dayGap: 240,
    kinds: [['intermodal', .3], ['manifest', .4], ['grain', .2], ['ethanol', .1]],
    cruise: { intermodal: [38, 40], manifest: [33, 40], grain: [33, 40], ethanol: [30, 35] },
    // Northbound trains sometimes wait at CP Chillicothe South (the siding's south switch, north of the MNC
    // bridge) for a meet; `before` is the fallback distance from the end of the route.
    hold: { chance: .35, point: [1121, 2350], before: 250, dwell: [45, 110], dir: 1 },
  },
  mnc: {
    id: 'mnc', name: 'Missouri North Central', from: [-488.94, 2812.39], vmax: 25 * MPH, aLat: 0.7,
    first: 130, headway: [90, 200], dayGap: 0,
    kinds: [['local', 1]],
    cruise: { local: [22, 25] },
    zones: [[0, 360, 10 * MPH], [360, 2000, 20 * MPH]],
    endOfTrack: 16, dwell: [140, 220],
  },
});

const between = (rng, [lo, hi]) => lo + (hi - lo) * rng();

/** Route s where a held train's front stops: at the hold point if the route passes it, else `before` from the end. */
function holdAt(path, hold) {
  const near = hold.point && path.nearest?.(hold.point[0], hold.point[1], 40);
  return near ? near.s : path.length - hold.before;
}

function pickKind(rng, kinds) {
  let r = rng();
  for (const [kind, share] of kinds) if ((r -= share) <= 0) return kind;
  return kinds.at(-1)[0];
}

/** Tractive acceleration available at speed v (m/s2) for a consist, less train resistance. */
export function tractive(consist, v) {
  const engines = consist.cars.filter(c => c.type === 'loco').length;
  const effort = Math.min(engines * 620e3, consist.power / Math.max(v, 1.5));
  return Math.min(effort / consist.mass, .28) - resistance(v);
}

/** Rolling, bearing and air resistance per unit mass (m/s2), a Davis-style fit for loaded freight. */
export function resistance(v) {
  return .0075 + .00022 * v + .000032 * v * v;
}

/**
 * Plan a speed profile along progress p0..p1 for a train `length` long: v(p) under the limit for every point the
 * train covers, accelerating at `accel(v)` and braking at `brake`. Starts at v0 and ends at v1.
 * @returns {{p: Float64Array, v: Float32Array}}
 */
export function planSpeeds(p0, p1, { limit, length, accel, brake, v0, v1 }) {
  const n = Math.max(2, Math.ceil((p1 - p0) / GRID) + 1);
  const ds = (p1 - p0) / (n - 1);
  const p = new Float64Array(n), lim = new Float32Array(n), v = new Float32Array(n);
  for (let i = 0; i < n; i++) { p[i] = p0 + i * ds; lim[i] = limit(p[i]); }
  // The head may not speed up until the whole train has left a slower stretch: running minimum over the length.
  const span = Math.max(0, Math.round(length / ds));
  const window = new Int32Array(n);
  const held = new Float32Array(n);
  let head = 0, tail = 0;
  for (let i = 0; i < n; i++) {
    while (tail > head && lim[window[tail - 1]] >= lim[i]) tail--;
    window[tail++] = i;
    while (window[head] < i - span) head++;
    held[i] = lim[window[head]];
  }
  v[0] = Math.min(v0, held[0]);
  for (let i = 1; i < n; i++) {
    const up = Math.sqrt(Math.max(0, v[i - 1] * v[i - 1] + 2 * Math.max(.004, accel(v[i - 1])) * ds));
    v[i] = Math.min(held[i], up);
  }
  v[n - 1] = Math.min(v[n - 1], v1);
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * brake * ds));
  return { p, v };
}

/** Times along a planned profile (s), with an optional standstill of `dwell` s at the end. */
function timed(plan, start, dwell = 0) {
  const { p, v } = plan, n = p.length;
  const t = new Float64Array(n);
  t[0] = start;
  for (let i = 1; i < n; i++) {
    const mean = (v[i - 1] + v[i]) / 2;
    t[i] = t[i - 1] + (mean > 1e-4 ? (p[i] - p[i - 1]) / mean : 0);
  }
  return { p, v, t, end: t[n - 1] + dwell };
}

/** Join timed pieces into one profile. */
function joined(pieces) {
  const n = pieces.reduce((sum, q) => sum + q.p.length, 0);
  const p = new Float64Array(n), v = new Float32Array(n), t = new Float64Array(n);
  let k = 0;
  for (const q of pieces) {
    p.set(q.p, k); v.set(q.v, k); t.set(q.t, k);
    k += q.p.length;
  }
  return { p, v, t, end: pieces.at(-1).end };
}

/**
 * Where a trip's front coupler is at trip time t: {p, v, a}. Between samples the acceleration is constant, so
 * position and speed are exact for the planned profile.
 */
export function profileAt(profile, t, out = {}) {
  const { p, v, t: times } = profile, n = p.length;
  if (t <= times[0]) { out.p = p[0]; out.v = v[0]; out.a = 0; return out; }
  if (t >= times[n - 1]) { out.p = p[n - 1]; out.v = v[n - 1]; out.a = 0; return out; }
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t) lo = mid; else hi = mid;
  }
  const dt = times[hi] - times[lo];
  if (dt <= 1e-9) { out.p = p[hi]; out.v = v[hi]; out.a = 0; return out; }
  const a = (v[hi] - v[lo]) / dt, e = t - times[lo];
  out.p = p[lo] + v[lo] * e + .5 * a * e * e;
  out.v = v[lo] + a * e;
  out.a = a;
  return out;
}

/** The trip time when the front coupler reaches progress q, or null if it never does. */
export function timeAtProgress(profile, q) {
  const { p, v, t } = profile, n = p.length;
  if (q < p[0] || q > p[n - 1]) return null;
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (p[mid] < q) lo = mid; else hi = mid;
  }
  if (p[hi] - p[lo] <= 1e-9) return t[lo];
  const ds = p[hi] - p[lo], a = (v[hi] * v[hi] - v[lo] * v[lo]) / (2 * ds), d = q - p[lo];
  if (Math.abs(a) < 1e-7) return t[lo] + (v[lo] > 1e-4 ? d / v[lo] : 0);
  const vq = Math.sqrt(Math.max(0, v[lo] * v[lo] + 2 * a * d));
  return t[lo] + (vq - v[lo]) / a;
}

/** Night share of the shared day (street-weather.js uses the same clock). */
function isNight(time) {
  const clock = ((time % DAY_CYCLE) + DAY_CYCLE) % DAY_CYCLE;
  return clock > 300 && clock < 630;
}

/**
 * The trips of every line, generated in order from the game clock. Each trip:
 * {id, line, k, dir (+1 runs with increasing route s), consist, start, end, profile, hold?}.
 */
export class TrainSchedule {
  /** @param {{[line:string]: import('./train-track.js').RailPath}} paths */
  constructor(paths, lines = LINES) {
    this.paths = paths;
    this.lines = Object.values(lines).filter(line => paths[line.id]?.length > 50);
    this.trips = new Map(this.lines.map(line => [line.id, []]));
    this._out = [];
  }

  /** Trips under way at game time `time` (at most one per line). */
  active(time, out = this._out) {
    out.length = 0;
    if (!Number.isFinite(time)) return out;
    for (const line of this.lines) {
      const trip = this.tripAt(line, time);
      if (trip) out.push(trip);
    }
    return out;
  }

  tripAt(line, time) {
    const list = this.trips.get(line.id);
    while (!list.length || list.at(-1).end <= time) {
      list.push(this._trip(line, list.length, list.at(-1)));
      if (list.length > 20000) return null;
    }
    // Most frames ask for the same trip again.
    let lo = 0, hi = list.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (list[mid].start <= time) lo = mid; else hi = mid - 1;
    }
    const trip = list[lo];
    if (time < trip.start || time >= trip.end) return null;
    if (!trip.profile) {
      trip.profile = this._profile(line, trip);
      trip.departs = departureTime(trip);
    }
    // Keep only nearby profiles in memory.
    if (lo > 2 && list[lo - 3].profile) list[lo - 3].profile = null;
    return trip;
  }

  /** The next trip on a line starting after `time`, if it starts within `horizon` seconds (its profile planned). */
  upcoming(lineId, time, horizon) {
    const line = this.lines.find((l) => l.id === lineId);
    if (!line || !Number.isFinite(time)) return null;
    const list = this.trips.get(line.id);
    while (!list.length || list.at(-1).start <= time + horizon) {
      list.push(this._trip(line, list.length, list.at(-1)));
      if (list.length > 20000) return null;
    }
    let lo = 0, hi = list.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid].start > time) hi = mid; else lo = mid + 1;
    }
    const trip = list[lo];
    if (!(trip.start > time) || trip.start - time > horizon) return null;
    if (!trip.profile) {
      trip.profile = this._profile(line, trip);
      trip.departs = departureTime(trip);
    }
    return trip;
  }

  _trip(line, k, previous) {
    const rng = seeded(hashSeed(line.id, k));
    const path = this.paths[line.id];
    let start = previous ? previous.end : line.first;
    if (previous) {
      const gap = previous.chained ? 0 : between(rng, line.headway) + (isNight(previous.end) ? 0 : line.dayGap * rng());
      start += gap;
    }
    let trip;
    if (line.id === 'mnc') {
      // Even trips run west from the east end and stop at the end of track; odd trips take the same cars back east.
      const west = k % 2 === 0;
      const base = west ? makeConsist('local', hashSeed(line.id, 'local', k)) : null;
      const consist = west ? base : reversedConsist(previous.consist);
      trip = { id: `${line.id}:${k}`, line: line.id, k, dir: west ? -1 : 1, consist, start, chained: west,
        cruise: between(rng, line.cruise.local) * MPH, dwell: west ? between(rng, line.dwell) : 0 };
    } else {
      const kind = pickKind(rng, line.kinds);
      const consist = makeConsist(kind, hashSeed(line.id, kind, k));
      const dir = k % 2 === 0 ? 1 : -1;
      const hold = line.hold && dir === line.hold.dir && rng() < line.hold.chance
        ? { at: holdAt(path, line.hold), dwell: between(rng, line.hold.dwell) } : null;
      trip = { id: `${line.id}:${k}`, line: line.id, k, dir, consist, start, hold,
        cruise: Math.min(line.vmax, between(rng, line.cruise[kind]) * MPH) };
    }
    trip.profile = this._profile(line, trip);
    trip.end = trip.profile.end;
    trip.profile = null;
    return trip;
  }

  /** Progress p of the front coupler: route s = p when dir is +1, length - p when -1. */
  _profile(line, trip) {
    const path = this.paths[line.id], L = path.length, len = trip.consist.length;
    const sAt = (p) => trip.dir > 0 ? p : L - p;
    const at = {};
    const limit = (p) => {
      const s = sAt(p);
      let v = trip.cruise;
      if (s < 0 || s > L) return v;
      const k = Math.abs(path.curvLong[Math.min(path.curvLong.length - 1, Math.max(0, Math.round(s / path.step)))]);
      if (k > 1e-5) v = Math.min(v, Math.sqrt(line.aLat / k));
      for (const [a, b, cap] of line.zones ?? []) if (s >= a && s <= b) v = Math.min(v, cap);
      return Math.max(2.2, v);
    };
    const accel = (v) => tractive(trip.consist, v);
    const brake = trip.consist.cars.length > 60 ? .11 : trip.consist.cars.length > 20 ? .16 : .3;
    const base = { limit, length: len, accel, brake };
    if (line.id === 'mnc') {
      if (trip.dir < 0) {
        // In from the east edge at speed, stop clear of the end of track and stand for the dwell.
        const plan = planSpeeds(-30, L - line.endOfTrack, { ...base, v0: trip.cruise, v1: 0 });
        return timed(plan, trip.start, trip.dwell);
      }
      // Back east from a stand: the train's east end starts where the westbound train's rear stood.
      const p0 = line.endOfTrack + len;
      const plan = planSpeeds(p0, L + len + 30, { ...base, v0: 0, v1: trip.cruise });
      return timed(plan, trip.start + 4);
    }
    const p1 = L + len + 30;
    if (trip.hold) {
      const first = timed(planSpeeds(-30, trip.hold.at, { ...base, v0: trip.cruise, v1: 0 }), trip.start, trip.hold.dwell);
      const second = timed(planSpeeds(trip.hold.at, p1, { ...base, v0: 0, v1: trip.cruise }), first.end);
      return joined([first, second]);
    }
    return timed(planSpeeds(-30, p1, { ...base, v0: trip.cruise, v1: trip.cruise }), trip.start);
  }
}

/** Route s of progress p on a trip. */
export const routeS = (trip, path, p) => trip.dir > 0 ? p : path.length - p;

/**
 * Coupler slack, local and cosmetic (a few centimetres per car): each coupling stretches under power and bunches
 * under braking, the change running back along the train, and no car is ever pulled backwards by it.
 * @param {Float32Array} slack per coupling, -SLACK (bunched) .. +SLACK (stretched)
 * @param {number} v front speed m/s, a its acceleration
 */
export function stepSlack(slack, v, a, dt) {
  const want = a > .004 ? SLACK : a < -.004 || v < .05 ? -SLACK : SLACK * .55;
  if (!(dt > 0)) return slack;
  let speed = Math.max(0, v); // speed of the car ahead of coupling j
  const rate = .55 * dt;
  for (let j = 0; j < slack.length; j++) {
    const d = want - slack[j];
    // A coupling only stretches as fast as the car ahead moves away (the car behind stands until it is taken up);
    // it bunches at the run-in rate, the car behind closing up.
    const step = d > 0 ? Math.min(d, rate, speed * dt) : Math.max(d, -rate);
    slack[j] += step;
    speed = Math.max(0, speed - step / dt);
  }
  return slack;
}

/**
 * Front and rear coupler progress of each car, front car first, with the slack between them.
 * @returns {Float64Array} [front0, rear0, front1, rear1, ...]
 */
export function carProgress(consist, pFront, slack, out) {
  const n = consist.cars.length;
  if (!out || out.length < n * 2) out = new Float64Array(n * 2);
  let p = pFront;
  for (let i = 0; i < n; i++) {
    out[i * 2] = p;
    p -= consist.cars[i].length;
    out[i * 2 + 1] = p;
    p -= slack ? (slack[i] ?? 0) : 0;
  }
  return out;
}

/** Real horn rule (49 CFR 222.21): long, long, short, long, begun about 18 s out and held until the crossing. */
export const HORN = Object.freeze({ lead: 18, pattern: [[0, 2.4], [3.0, 5.4], [6.0, 6.8], [7.4, Infinity]] });

/**
 * Horn, bell and ditch-light flashing for a trip at trip time t, against crossings given as route s.
 * @returns {{horn:boolean, bell:boolean, flash:boolean, next:number|null}} next: seconds to the next crossing
 */
export function trainSignals(trip, path, crossings, t, state, out = {}) {
  out.horn = false; out.bell = false; out.flash = false; out.next = null;
  const p = state.p;
  for (const c of crossings) {
    const pc = trip.dir > 0 ? c.s : path.length - c.s;
    if (pc < p - 6 || pc > p + 500) continue;
    const arrive = timeAtProgress(trip.profile, pc);
    if (arrive == null) continue;
    const to = arrive - t;
    if (out.next == null || (to >= 0 && to < out.next)) out.next = to;
    if (pc - p < 400 && pc - p > -30) out.bell = true;
    if (!c.horn || to > HORN.lead) continue;
    const begin = Math.max(arrive - HORN.lead, trip.start);
    const e = t - begin;
    if (pc - p < -4) continue;
    out.flash = true;
    for (const [a, b] of HORN.pattern) {
      const last = b === Infinity;
      if (e >= a && (last ? true : e < b)) { out.horn = true; break; }
    }
  }
  // Moving off from a stand: bell, and two short blasts.
  const since = trip.departs != null ? t - trip.departs : Infinity;
  if (since >= -1.2 && since < 12) {
    out.bell = true;
    if ((since >= -1.2 && since < -.75) || (since >= -.45 && since < 0)) out.horn = true;
  }
  return out;
}

/** Seconds of trip time at which the train sets off from a stand (hold or start of a local), or null. */
export function departureTime(trip) {
  const pr = trip.profile;
  if (!pr) return null;
  for (let i = 1; i < pr.p.length; i++) if (pr.v[i - 1] < .01 && pr.v[i] > .01 && pr.t[i - 1] > pr.t[0] + .5) return pr.t[i - 1];
  if (pr.v[0] < .01) return pr.t[0];
  return null;
}

export { CAR };
