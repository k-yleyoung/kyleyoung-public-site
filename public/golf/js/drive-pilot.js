// Drive pilot: throttle, brake and steering that make a vehicle.js vehicle follow a path as a good driver would, at
// the speed its tyres and brakes allow. For AI drivers on the real vehicle model (police chases, getaway cars): call
// `pilot` every frame and pass the result to vehicleStep. Pure: no DOM, no three.js, no clock.
import { VEHICLES, steerLimit } from './vehicle.js';
import { chassisOf, TYRE_MU } from './drive-tyres.js';

/**
 * margin: share of the tyres' cornering grip used in bends; brakeUse: share of full braking used to slow for bends
 * and stops; wet: share of grip and braking lost on a soaked road; look: pure-pursuit look-ahead, metres at rest and
 * seconds of travel, capped.
 */
export const PILOT = Object.freeze({ margin: 0.8, brakeUse: 0.8, wet: 0.27, lookMin: 5, lookTime: 0.55, lookMax: 22 });

/**
 * On two wheels. look: the same, not capped; upright: lean (rad) at which the brake is nearly let go; fast: m/s above which a
 * bend is taken with only `dare` of the speed the tyres would still allow; early: share of the brakes counted on beforehand.
 */
const RIDER = Object.freeze({ lookMin: 4, lookTime: 0.55, upright: 1.2, fast: 24, dare: 0.25, early: 0.7 });

const specOf = (kind) => VEHICLES[kind] ?? VEHICLES.car;

/** Sideways grip (m/s²) a vehicle class has on pavement, less on a wet road. */
export function gripOf(kind, wetness = 0) {
  return specOf(kind).grip * (1 - PILOT.wet * clamp01(wetness));
}

/** Fastest steady speed (m/s) round a bend of `radius` metres using `margin` of the grip. */
export function cornerSpeed(kind, radius, { wetness = 0, margin = PILOT.margin } = {}) {
  return Math.sqrt(margin * gripOf(kind, wetness) * Math.max(0, radius));
}

/** Distance (m) to stop from `speed`, after `reaction` seconds, braking with `use` of the vehicle's brakes. */
export function stoppingDistance(kind, speed, { wetness = 0, reaction = 0, use = 1 } = {}) {
  const v = Math.abs(speed);
  return v * reaction + (v * v) / (2 * specOf(kind).brake * use * (1 - PILOT.wet * clamp01(wetness)));
}

const cums = new WeakMap();
function cumOf(path) {
  if (Array.isArray(path.cum) && path.cum.length === path.pts.length) return path.cum;
  let cum = cums.get(path.pts);
  if (cum) return cum;
  cum = [0];
  for (let i = 1; i < path.pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(path.pts[i][0] - path.pts[i - 1][0], path.pts[i][1] - path.pts[i - 1][1]));
  }
  cums.set(path.pts, cum);
  return cum;
}

/** Point and heading at distance `s` along a polyline, written to out = [x, z, heading]. */
function along(pts, cum, s, out) {
  const n = pts.length;
  if (n === 1) { out[0] = pts[0][0]; out[1] = pts[0][1]; return out; }
  let i = 1;
  let lo = 1, hi = n - 1;
  const t0 = Math.max(0, Math.min(cum[n - 1], s));
  while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < t0) lo = mid + 1; else hi = mid; }
  i = lo;
  const a = pts[i - 1], b = pts[i];
  const seg = cum[i] - cum[i - 1];
  const u = seg > 1e-9 ? (t0 - cum[i - 1]) / seg : 0;
  out[0] = a[0] + (b[0] - a[0]) * u;
  out[1] = a[1] + (b[1] - a[1]) * u;
  out[2] = Math.atan2(b[0] - a[0], -(b[1] - a[1]));
  if (s > cum[n - 1]) { out[0] += Math.sin(out[2]) * (s - cum[n - 1]); out[1] -= Math.cos(out[2]) * (s - cum[n - 1]); }
  return out;
}

/** Nearest distance along the polyline to (x, z), searched between s0 and s1. */
function project(pts, cum, x, z, s0, s1) {
  let best = Infinity, at = Math.max(0, s0);
  for (let i = 1; i < pts.length; i++) {
    if (cum[i] < s0) continue;
    if (cum[i - 1] > s1) break;
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const u = l2 > 1e-12 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    const d = (ax + dx * u - x) ** 2 + (az + dz * u - z) ** 2;
    if (d < best) { best = d; at = cum[i - 1] + u * Math.sqrt(l2); }
  }
  return at;
}

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function clamp01(x) { return Number.isFinite(x) ? Math.max(0, Math.min(1, x)) : 0; }
const P = [0, 0, 0], Q = [0, 0, 0], R = [0, 0, 0];

/**
 * Controls to follow a path at a safe speed.
 * @param {object} v a vehicle.js vehicle ({kind, x, z, heading, speed})
 * @param {{pts:Array<[number, number]>, cum?:number[], step?:number, bends?:ArrayLike<number>, hold?:ArrayLike<number>}} path
 *   the line to drive, in order. A line driven by many cars can bring its bends worked out beforehand (race-rivals.js):
 *   every `step` metres how sharply it turns (1/m) and what share of the pavement's grip the ground there has
 * @param {{s?:number, speed?:number, wetness?:number, margin?:number, brakeUse?:number, side?:number, stop?:boolean, out?:object}} [opts]
 *   s: progress along the path from the last call (the search starts there, so loops and crossings are followed in
 *   order); speed: a cap (m/s); margin: share of grip used in bends; brakeUse: share of the brakes used; side: metres to
 *   the right of the line to drive; stop: come to rest at the end (default true); out: an object to reuse
 * @returns {{throttle:number, brake:number, steer:number, handbrake:boolean, s:number, target:number, left:number}}
 *   inputs for vehicleStep, with the progress `s` to pass back next time, the target speed and the distance left
 */
export function pilot(v, path, { s = 0, speed = Infinity, wetness = 0, margin = PILOT.margin,
  brakeUse = PILOT.brakeUse, side = 0, stop = true, out = {} } = {}) {
  const pts = path.pts;
  const cum = cumOf(path);
  const total = cum[cum.length - 1];
  const spec = specOf(v.kind);
  const ch = chassisOf(spec, v.kind);
  const vel = Math.max(0, v.speed);
  const here = project(pts, cum, v.x, v.z, s - 5, s + 25 + vel);
  const progress = Math.max(here, Math.min(s, here + 2));

  // Steering: pure pursuit to a point ahead, with the wheel angle the tyres need at this speed (understeer).
  // A motorcycle has to lean before it turns: its rider looks further ahead, and asks for the turn itself.
  const bike = !!spec.bike, ld = bike ? RIDER.lookMin + RIDER.lookTime * vel : Math.min(PILOT.lookMax, PILOT.lookMin + PILOT.lookTime * vel);
  along(pts, cum, progress + ld, P);
  if (side) { P[0] += Math.cos(P[2]) * side; P[1] += Math.sin(P[2]) * side; }
  const dx = P[0] - v.x, dz = P[1] - v.z;
  const dist = Math.max(1, Math.hypot(dx, dz));
  const alpha = wrap(Math.atan2(dx, -dz) - v.heading);
  const kappa = (2 * Math.sin(alpha)) / dist;
  const wheel = Math.atan(kappa * (bike ? ch.L : ch.L + (ch.understeer / (spec.grip * TYRE_MU)) * vel * vel));
  const steer = Math.max(-1, Math.min(1, wheel / steerLimit(spec, vel, 1, ch)));

  // Speed: what the bends ahead allow, braked for in good time, and a stop at the end.
  const { step, bends, hold } = path;
  const grip = margin * gripOf(v.kind, wetness);
  const brake = brakeUse * spec.brake * (1 - PILOT.wet * clamp01(wetness)) * (hold ? hold[Math.min(hold.length - 1, Math.round(progress / step))] : 1);
  const ease = bike ? brake * RIDER.early : brake;
  let target = Math.min(speed, spec.topSpeed ?? Infinity);
  const horizon = (vel * vel) / (2 * ease) + 25;
  if (bends) {
    let most = target * target;
    for (let i = Math.ceil(progress / step), d = i * step - progress; d <= horizon && i < bends.length; i++, d += step) {
      if (bends[i] < (bike ? 2e-4 : 1e-3)) continue;
      let v2 = grip * (hold ? hold[i] : 1) / bends[i];
      if (bike && v2 > RIDER.fast ** 2) v2 = (RIDER.fast + (Math.sqrt(v2) - RIDER.fast) * RIDER.dare) ** 2; // it answers too slowly there for the last of its grip
      most = Math.min(most, v2 + 2 * ease * d);
    }
    target = Math.sqrt(most);
  } else for (let d = 0; d <= horizon && progress + d < total; d += 4) {
    along(pts, cum, progress + d - 5, Q);
    along(pts, cum, progress + d + 5, R);
    const k = Math.abs(wrap(R[2] - Q[2])) / 10;
    if (k < 1e-3) continue;
    const vc = Math.sqrt(grip / k);
    target = Math.min(target, Math.sqrt(vc * vc + 2 * brake * d));
  }
  const left = total - progress;
  if (stop) target = Math.min(target, Math.sqrt(2 * brake * Math.max(0, left - 0.5)));
  const err = target - vel;
  out.throttle = err > 0.2 ? Math.min(1, err / 3 + 0.15) : 0;
  out.brake = err < -0.4 ? Math.min(1, -err / 4) : target < 0.3 && vel < 1 ? 1 : 0;
  // `brake` is a switch (vehicle.js), the pedal pushed the other way is not: a rider squeezes, and less while leant over.
  if (bike && out.brake > 0 && vel > 1) { out.throttle = -out.brake * clamp01(1.4 - Math.abs(v.lean || 0) / RIDER.upright); out.brake = 0; }
  out.steer = steer;
  out.handbrake = false;
  out.s = progress;
  out.target = target;
  out.left = left;
  return out;
}
