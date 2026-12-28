// Sprung-body response to the ground under a road vehicle. Pure maths with no
// DOM or renderer access: identical under WebGL and WebGPU and cheap on mobile.
//
// Two effects, both bounded and frame-rate independent:
//  1. Terrain absorption. When the ground attitude under the axles changes
//     (curb, pothole, crest, ramp), the body keeps part of its previous
//     attitude and the existing impact spring (settleImpact) eases it back.
//     A sharp curb becomes a short, damped bob instead of a rigid snap.
//  2. Tyre load. The vertical acceleration of the ground along the path
//     loads or unloads the tyres. Over a fast crest the car goes light and
//     carries momentum with less cornering grip; in a compression it plants
//     slightly. Parking speeds are unaffected.
// State lives in a WeakMap, so it never enters vehicle snapshots or saves.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const G = 9.81;

export const SUSPENSION = Object.freeze({
  maxPitch: .065,      // rad of sprung offset over terrain; keeps the camera calm
  maxRoll: .075,
  maxStep: .35,        // larger ground attitude jumps are teleports, not bumps
  minLoad: .55,        // grip multiplier floor when airy over a crest
  maxLoad: 1.06,       // a compression plants the tyres a little
  loadLag: .11,        // s, tyre load filter
  heaveLag: .05,       // s, vertical speed filter
});

const state = new WeakMap();

/** Fraction of a ground attitude change the body resists before its springs catch up. */
export function suspensionCompliance(s = {}) {
  if (s.tracked) return .3;
  if (s.cart) return .4;
  if ((s.mass || 0) > 3500) return .48;
  return s.offroad > .8 ? .66 : .58;
}

/** Forget a vehicle's ground history (respawn, seat swap). */
export function resetSuspension(v) { state.delete(v); }

/**
 * Update the sprung offset for the new ground attitude and height.
 * Mutates `v.impactMotion` (the existing body-over-terrain offset).
 * @param {object} v vehicle
 * @param {object} s handling spec
 * @param {number} groundPitch terrain pitch under the axles (rad)
 * @param {number} groundRoll terrain roll under the track (rad)
 * @param {number} y ground height under the centre
 * @param {number} dt seconds since the last call
 */
export function absorbTerrain(v, s, groundPitch, groundRoll, y, dt) {
  if (!(dt > 0) || !Number.isFinite(groundPitch) || !Number.isFinite(groundRoll) || !Number.isFinite(y)) return;
  const last = state.get(v);
  const speed = Math.abs(v.speed) || 0;
  if (!last || Math.hypot(v.x - last.x, v.z - last.z) > Math.max(6, speed * dt * 3 + 2) || dt > .3) {
    state.set(v, { x: v.x, z: v.z, pitch: groundPitch, roll: groundRoll, y, vy: 0, load: 1 });
    return;
  }
  const dp = groundPitch - last.pitch;
  const dr = groundRoll - last.roll;
  last.x = v.x; last.z = v.z; last.pitch = groundPitch; last.roll = groundRoll;
  if (Math.abs(dp) < SUSPENSION.maxStep && Math.abs(dr) < SUSPENSION.maxStep && !v.wrecked) {
    const c = suspensionCompliance(s);
    const op = -dp * c, or = -dr * c;
    // Gentle grade changes follow the ground rigidly; only real bumps start a bob.
    if (Math.abs(op) + Math.abs(or) > 1.5e-3 || v.impactMotion) {
      const m = v.impactMotion ??= { pitch: 0, roll: 0, pitchRate: 0, rollRate: 0 };
      m.pitch = clamp(m.pitch + op, -SUSPENSION.maxPitch, SUSPENSION.maxPitch);
      m.roll = clamp(m.roll + or, -SUSPENSION.maxRoll, SUSPENSION.maxRoll);
    }
  }
  // Ground vertical speed along the path (capped against curb steps), then its
  // rate of change gives the load on the tyres relative to 1 g.
  const cap = speed * .6 + 1;
  const raw = clamp((y - last.y) / dt, -cap, cap);
  const vy = last.vy + (raw - last.vy) * (1 - Math.exp(-dt / SUSPENSION.heaveLag));
  const ay = clamp((vy - last.vy) / dt, -2 * G, 2 * G);
  last.y = y; last.vy = vy;
  const target = clamp(1 + ay / G, .2, 1.4);
  last.load += (target - last.load) * (1 - Math.exp(-dt / SUSPENSION.loadLag));
  if (!Number.isFinite(last.load)) last.load = 1;
}

/** A wheel thrown up by a kerb: that share of the load is off the tyres until the springs have it back. */
export function unloadTyres(v, share) {
  const last = state.get(v);
  if (last) last.load = Math.max(.2, last.load - share);
}

/** Lateral grip multiplier from tyre load; exactly 1 at low speed or with no history. */
export function tyreLoad(v) {
  const last = state.get(v);
  if (!last) return 1;
  const fade = smoothstep(6, 14, Math.abs(v.speed) || 0);
  const load = clamp(last.load, SUSPENSION.minLoad, SUSPENSION.maxLoad);
  return 1 + (load - 1) * fade;
}
