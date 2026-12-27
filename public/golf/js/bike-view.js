// What vehicles-view.js needs to know about a motorcycle or bicycle: its design row, how it leans in traffic, and where
// its moving parts and wheels are this frame. One body and two wheels, in the cars' batches and materials.
import * as THREE from 'three';
import { BIKES, BIKE_KINDS } from './bike-designs.js';
import { LINK, buildBike } from './bike-body.js';

const HIP = 0.1; // vehicles-view.js SIT_HIP: a seat is written as the hip's height above the cushion
const clamp = THREE.MathUtils.clamp, TAU = Math.PI * 2;

/** Rows for vehicles-view.js DESIGNS and DEFAULT_DIMS. */
export const BIKE_DESIGNS = Object.fromEntries(BIKE_KINDS.map((kind) => {
  const B = BIKES[kind], half = B.wheelbase / 2, lift = ([x, y, z]) => [x, y + HIP, z];
  return [kind, {
    ridden: true, ref: [B.length, B.width, B.height], headlamp: B.lamps.head, exhaust: B.tail,
    build: (m, close) => buildBike(m, kind, close),
    wheels: [[0, -half, B.front[0], B.front[1], 1], [0, half, B.rear[0], B.rear[1], 0]], wheelStyles: B.wheels,
    glows: [], smoke: B.smoke, seats: [B.seat, ...(B.pillion ? [B.pillion] : [])].map(lift),
  }];
}));
export const BIKE_DIMS = Object.fromEntries(BIKE_KINDS.map((kind) => [kind, { length: BIKES[kind].length, width: BIKES[kind].width, height: BIKES[kind].height }]));

/** Lit lamps and turn signals, in the layout of vehicles-view.js. */
export function bikeLamps(kind) {
  const { head, tail, front, back, size } = BIKES[kind].lamps, pair = (p) => (p ? [[-p[0], p[1], p[2]], p] : []); // a bicycle has no signals
  return { lit: { head: [head], tail: [tail], reverse: [], stop: [] }, signals: { front: pair(front), rear: pair(back), size } };
}

/**
 * Lean (rad, + right) of a bike the simulation moves flat along the road: the angle that balances its turn, eased.
 * `spin` keeps it between frames.
 */
export function roadLean(spin, heading, speed, dt) {
  const turned = spin.leanFrom === undefined ? 0 : Math.atan2(Math.sin(heading - spin.leanFrom), Math.cos(heading - spin.leanFrom));
  spin.leanFrom = heading;
  if (!(dt > 0) || Math.abs(turned) > 0.4) return spin.leaning ?? 0;
  const want = clamp(Math.atan(turned / dt * speed / 9.81), -0.75, 0.75);
  return (spin.leaning = (spin.leaning ?? 0) + (want - (spin.leaning ?? 0)) * (1 - Math.exp(-dt * 6)));
}

const lifts = new WeakMap(); // vehicle -> how far the drawn road raises each of its wheels, and where it stood then
/**
 * Roads and walks are drawn a few centimetres above the ground the simulation rides on. A car hides that; a bike's
 * wheels stand in the open, so each follows the surface it is on, eased over the edge.
 * @param {(x: number, z: number) => number} lift that height at a place
 * @returns {{y: number, pitch: number}} to add to the bike's own (reused)
 */
export function roadLift(v, lift, dt) {
  let e = lifts.get(v);
  const fresh = !e || Math.abs(e.x - v.x) + Math.abs(e.z - v.z) > 4;
  if (!e) lifts.set(v, e = { x: NaN, z: 0, heading: 0, f: 0, r: 0, toF: 0, toR: 0, y: 0, pitch: 0 });
  const half = BIKES[v.kind].wheelbase / 2;
  if (e.x !== v.x || e.z !== v.z || e.heading !== v.heading) {
    const s = Math.sin(v.heading) * half, c = Math.cos(v.heading) * half;
    e.toF = lift(v.x + s, v.z - c); e.toR = lift(v.x - s, v.z + c);
    e.x = v.x; e.z = v.z; e.heading = v.heading;
  }
  const k = fresh ? 1 : 1 - Math.exp(-(dt > 0 ? dt : 0) * 22);
  e.f += (e.toF - e.f) * k; e.r += (e.toR - e.r) * k;
  e.y = (e.f + e.r) / 2; e.pitch = Math.atan2(e.f - e.r, half * 2);
  return e;
}
/** How far that raised `v` when it was last drawn, for whoever sits on it; undefined if it was not. */
export const liftOf = (v) => lifts.get(v)?.y;

/** This frame's moving parts, reused: bars (rad, + right), fork travel (m, + compressed), swingarm (rad, + up), stand 0..1, chain 0..1, a bicycle's cranks 0..1 or -1. */
export const STANCE = { steer: 0, fork: 0, swing: 0, stand: 0, chain: 0, crank: -1 };

/** Work out STANCE for vehicle `v`; `wheel` is how far the rear wheel has turned (rad). */
export function bikeStance(v, steer, wheel) {
  const B = BIKES[v.kind], [py, pz] = B.pivot, dy = B.rear[0] - py, arm = Math.hypot(dy, B.wheelbase / 2 - pz);
  STANCE.steer = clamp(steer, -0.8, 0.8);
  STANCE.fork = clamp(Number.isFinite(v.fork) ? v.fork : 0, -0.15, 0.25);
  const shock = clamp(Number.isFinite(v.shock) ? v.shock : 0, -0.2, 0.2);
  STANCE.swing = Math.asin(clamp((dy + shock) / arm, -0.9, 0.9)) - Math.asin(dy / arm);
  STANCE.stand = Number.isFinite(v.stand) ? clamp(v.stand, 0, 1) : v.driver || v.occupied || Math.abs(v.speed || 0) > 0.3 ? 0 : 1;
  const cranks = Number.isFinite(v.crank) ? v.crank : 0; // rad, the right pedal down at 0
  STANCE.crank = -1;
  if (B.pedals) { STANCE.swing = 0; STANCE.crank = cranks / TAU - Math.floor(cranks / TAU); }
  const turned = B.pedals ? cranks * B.chain[3] / LINK : B.chain ? wheel * B.chain[4] / LINK : 0;
  STANCE.chain = turned - Math.floor(turned);
  return STANCE;
}

/** Write STANCE into a body's `aDoorOpen` bytes for vehicle-paint.js (parts 10 to 19). */
export function packStance(bytes, at) {
  const S = STANCE;
  bytes[at] = 128 + Math.round(S.steer * 127 / 0.8);
  bytes[at + 1] = 96 + Math.round(S.fork / 0.0016);
  bytes[at + 2] = S.crank < 0 ? 128 + Math.round(clamp(S.swing, -0.6, 0.6) * 127 / 0.6) : Math.floor(S.crank * 256) & 255;
  bytes[at + 3] = S.stand > 0.02 ? Math.round(S.stand * 127) : 128 + Math.floor(S.chain * 127);
}

const AXLE = new THREE.Vector3(1, 0, 0), axis = new THREE.Vector3(), place = new THREE.Vector3(), size = new THREE.Vector3();
const turn = new THREE.Quaternion(), roll = new THREE.Quaternion();
/** Matrix of a bike's front (n 0) or rear wheel in its body frame, for STANCE, turned `angle` rad on its axle. */
export function bikeWheelMatrix(kind, n, angle, out) {
  const B = BIKES[kind], [r, w] = n ? B.rear : B.front, S = STANCE;
  roll.setFromAxisAngle(AXLE, -angle);
  if (n) {
    const [py, pz] = B.pivot, y = r - py, z = B.wheelbase / 2 - pz, c = Math.cos(S.swing), s = Math.sin(S.swing);
    place.set(0, py + y * c + z * s, pz - y * s + z * c);
  } else {
    axis.set(0, Math.cos(B.rake), Math.sin(B.rake));
    turn.setFromAxisAngle(axis, -S.steer);
    // About the steering axis, which meets the ground `trail` ahead of the tyre.
    const foot = -B.wheelbase / 2 - B.trail;
    place.set(0, r, -B.wheelbase / 2 - foot).applyQuaternion(turn).addScaledVector(axis, S.fork);
    place.z += foot;
    roll.premultiply(turn);
  }
  return out.compose(place, roll, size.set(w, r, r));
}
