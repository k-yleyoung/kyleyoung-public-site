// Close combat and throwing, pure (no DOM, no three.js, no clock): the fists' combination (jab,
// cross, hook), how long each melee swing or throw takes and when it lands, and the body poses
// for them as people.js `ringPose` adjustments (angles in radians on its shared pose object:
// armL/armR [forward lift, roll], elbowL/elbowR, torsoRx/torsoRy, headRx/headRy).
import { WEAPONS } from './combat.js';

const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x) => { const t = sat(x); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;

/**
 * The fists: a press within `window` seconds of the last blow continues the combination, which
 * runs jab (lead hand), cross (rear hand), hook (lead hand) and starts over. Later blows hit harder.
 */
export const COMBO = Object.freeze({
  window: 0.62,
  blows: Object.freeze([
    Object.freeze({ name: 'jab', left: true, power: 0.85 }),
    Object.freeze({ name: 'cross', left: false, power: 1.2 }),
    Object.freeze({ name: 'hook', left: true, power: 1.7 }),
  ]),
});

/** Advance the combination for a blow thrown at `time` (seconds); mutates and returns the blow. */
export function nextBlow(state, time) {
  const cont = Number.isFinite(state.at) && time - state.at <= COMBO.window;
  state.index = cont ? (state.index + 1) % COMBO.blows.length : 0;
  state.at = time;
  return COMBO.blows[state.index];
}

/**
 * Swings and throws: `length` seconds for the whole motion, `strike` the fraction of it at which
 * the blow lands (or the grenade leaves the hand).
 */
export const SWINGS = Object.freeze({
  bat: Object.freeze({ length: 0.78, strike: 0.42 }),
  crowbar: Object.freeze({ length: 0.7, strike: 0.45 }),
  knife: Object.freeze({ length: 0.42, strike: 0.38 }),
  throw: Object.freeze({ length: 0.9, strike: 0.48 }),
});

/** The motion for a weapon: a melee weapon's swing, a grenade's throw, or null (fists use punches). */
export function swingFor(weapon) {
  const w = WEAPONS[weapon];
  if (!w || weapon === 'fist') return null;
  return w.thrown ? SWINGS.throw : SWINGS[weapon] ?? null;
}

/**
 * How a carried melee weapon or grenade sits when not swinging: the right forearm brought up a
 * little so the item is held out ahead of the hip (a grenade at the chest, ready).
 */
export function carryPose(p, weapon) {
  const w = WEAPONS[weapon];
  if (!w) return;
  if (w.thrown) {
    p.armR[0] = 0.55; p.armR[1] = -0.18; p.elbowR = 1.5;
  } else if (weapon === 'bat' || weapon === 'crowbar') {
    // Resting back on the right shoulder.
    p.armR[0] = 0.32; p.armR[1] = 0.12; p.elbowR = 2.15;
  } else {
    p.armR[0] = 0.4; p.armR[1] = -0.05; p.elbowR = 0.85;
  }
}

/**
 * A swing, stab or throw at `t` (0..1 through SWINGS[...].length): the wind-up, the blow at the
 * strike fraction, then the follow-through and recovery. Applied over whatever pose is there.
 */
export function swingPose(p, weapon, t) {
  const w = WEAPONS[weapon];
  if (!w || !(t >= 0) || t >= 1) return;
  const s = swingFor(weapon);
  const k = s.strike;
  const wind = smooth(t / (k * 0.75)); // into the wind-up
  const hit = smooth((t - k * 0.75) / (k * 0.25 + 0.06)); // the blow
  const back = smooth((t - k) / (1 - k)); // recovery
  const on = 1 - back;
  if (w.thrown) {
    // Overarm: arm cocked back high, the off hand pointing at the target, then the release.
    p.torsoRy += mix(-0.5 * wind, 0.4, hit) * on;
    p.torsoRx += mix(-0.08 * wind, 0.22, hit) * on;
    p.armR[0] = mix(p.armR[0], mix(2.6, 1.0, hit), on);
    p.armR[1] = mix(p.armR[1], mix(0.55, -0.1, hit), on);
    p.elbowR = mix(p.elbowR, mix(1.9, 0.25, hit), on);
    p.armL[0] = mix(p.armL[0], mix(1.35, 0.3, hit), on);
    p.elbowL = mix(p.elbowL, 0.4, on);
    return;
  }
  if (weapon === 'knife') {
    // A short, fast thrust from the hip.
    const ext = smooth(t / k) * (1 - smooth((t - k) / (1 - k)));
    p.torsoRy += 0.34 * ext;
    p.torsoRx -= 0.16 * ext;
    p.headRy -= 0.24 * ext;
    p.armR[0] = mix(p.armR[0], 0.5 + 1.05 * ext, on);
    p.armR[1] = mix(p.armR[1], -0.22 * ext, on);
    p.elbowR = mix(p.elbowR, 1.6 * (1 - ext), on);
    p.armL[0] = mix(p.armL[0], 0.82, on * 0.85);
    p.elbowL = mix(p.elbowL, 1.75, on * 0.85);
    return;
  }
  if (weapon === 'crowbar') {
    // Raised high, brought down diagonally across the body; at the blow the forearm hangs and the
    // bar (square to the fist) points forward and down.
    p.torsoRy += mix(-0.35 * wind, 0.38, hit) * on;
    p.torsoRx += mix(-0.14 * wind, 0.32, hit) * on;
    p.headRx += 0.12 * hit * on;
    p.armR[0] = mix(p.armR[0], mix(2.75, 0.45, hit), on);
    p.armR[1] = mix(p.armR[1], mix(0.35, -0.4, hit), on);
    p.elbowR = mix(p.elbowR, mix(1.5, 0.15, hit), on);
    p.armL[0] = mix(p.armL[0], 0.88, on);
    p.elbowL = mix(p.elbowL, 1.35, on);
    return;
  }
  // The bat: both hands, taken back over the right shoulder and swung level across: at the blow the
  // arms are low and the bat (square to the fists) points straight out ahead at hip height.
  p.torsoRy += mix(-0.78 * wind, 0.88, hit) * on;
  p.torsoRx += 0.12 * hit * on;
  p.headRy -= mix(-0.55 * wind, 0.65, hit) * on;
  p.armR[0] = mix(p.armR[0], mix(1.6, 0.45, hit), on);
  p.armR[1] = mix(p.armR[1], mix(0.75, -0.5, hit), on);
  p.elbowR = mix(p.elbowR, mix(1.7, 0.3, hit), on);
  p.armL[0] = mix(p.armL[0], mix(1.45, 0.55, hit), on);
  p.armL[1] = mix(p.armL[1], mix(-0.85, 0.45, hit), on);
  p.elbowL = mix(p.elbowL, mix(1.3, 0.6, hit), on);
}
