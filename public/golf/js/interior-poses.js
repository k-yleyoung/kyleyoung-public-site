// Fright poses for the people drawn by people.js: hands up, a wary "easy now", handing over the
// till, crouching with the arms over the head, ducking behind a counter, ducking in a booth and a
// startled flinch. people.js calls a state's ringPose(pose) after its own pose; these blend toward
// a target by weight, so a pose eases in and out. Pure module: no DOM, no three.js, no clock.
import * as gait from './person-gait.js';

const HIP_Y = gait.HIP_Y ?? 0.92;

/** Crouched hips at `hip` metres with the ankles 4 cm ahead of them (two-link leg, knee forward). */
function crouch(hip) {
  const T = gait.THIGH ?? 0.42, S = gait.SHIN ?? 0.43, ankle = gait.ANKLE_Y ?? 0.077;
  const drop = Math.max(0.12, hip - ankle), ahead = 0.04;
  const L = Math.min(T + S - 1e-3, Math.hypot(drop, ahead));
  const phi = Math.atan2(ahead, drop);
  const alpha = Math.acos(Math.max(-1, Math.min(1, (T * T + L * L - S * S) / (2 * T * L))));
  const beta = Math.acos(Math.max(-1, Math.min(1, (S * S + L * L - T * T) / (2 * S * L))));
  return { bodyY: hip - HIP_Y, leg: phi + alpha, knee: alpha + beta };
}

const LOW = crouch(0.5), LOWER = crouch(0.4);

/** Target values: absent fields are left as people.js posed them. */
export const FRIGHT_POSES = Object.freeze({
  'hands-up': { torsoRx: 0.07, headRx: 0.1, armL: [2.12, -0.5], armR: [2.12, 0.5], elbowL: 1.0, elbowR: 1.0 },
  'hands-up-seated': { torsoRx: 0.1, headRx: 0.1, armL: [2.12, -0.5], armR: [2.12, 0.5], elbowL: 1.0, elbowR: 1.0 },
  wary: { torsoRx: 0.1, headRx: 0.05, armL: [0.92, -0.22], armR: [0.92, 0.22], elbowL: 1.3, elbowR: 1.3 },
  handover: { torsoRx: -0.16, headRx: -0.12, armL: [2.12, -0.5], elbowL: 1.0, armR: [1.05, 0.1], elbowR: 0.32 },
  cower: { bodyY: LOW.bodyY, legs: [LOW.leg, LOW.knee], torsoRx: -0.62, headRx: -0.42,
    armL: [2.62, -0.3], armR: [2.62, 0.3], elbowL: 2.15, elbowR: 2.15 },
  duck: { bodyY: LOWER.bodyY, legs: [LOWER.leg, LOWER.knee], torsoRx: -0.74, headRx: -0.45,
    armL: [2.7, -0.28], armR: [2.7, 0.28], elbowL: 2.25, elbowR: 2.25 },
  'duck-seated': { torsoRx: -0.8, headRx: -0.45, armL: [2.65, -0.3], armR: [2.65, 0.3], elbowL: 2.2, elbowR: 2.2 },
  flinch: { bodyY: -0.07, torsoRx: -0.2, headRx: -0.25, armL: [1.25, -0.3], armR: [1.25, 0.3], elbowL: 1.9, elbowR: 1.9 },
});

const mix = (a, b, w) => a + (b - a) * w;

function apply(p, target, w) {
  if (!target || !(w > 0)) return;
  if (target.bodyY != null) p.bodyY = mix(p.bodyY, target.bodyY, w);
  if (target.legs) {
    const [a, k] = target.legs;
    p.legL[0] = mix(p.legL[0], a, w); p.legR[0] = mix(p.legR[0], a, w);
    p.legL[1] = mix(p.legL[1], -0.14, w); p.legR[1] = mix(p.legR[1], 0.14, w);
    p.kneeL = mix(p.kneeL, k, w); p.kneeR = mix(p.kneeR, k, w);
    if (p.feet) for (const f of p.feet) if (f) f.shoePitch = mix(f.shoePitch ?? 0, 0, w);
  }
  if (target.torsoRx != null) p.torsoRx = mix(p.torsoRx, target.torsoRx, w);
  p.torsoRy = mix(p.torsoRy, 0, w);
  if (target.headRx != null) p.headRx = mix(p.headRx, target.headRx, w);
  p.headRy = mix(p.headRy, 0, w * 0.6);
  if (target.armL) { p.armL[0] = mix(p.armL[0], target.armL[0], w); p.armL[1] = mix(p.armL[1], target.armL[1], w); }
  if (target.armR) { p.armR[0] = mix(p.armR[0], target.armR[0], w); p.armR[1] = mix(p.armR[1], target.armR[1], w); }
  if (target.elbowL != null) p.elbowL = mix(p.elbowL, target.elbowL, w);
  if (target.elbowR != null) p.elbowR = mix(p.elbowR, target.elbowR, w);
}

const smooth = (w) => w * w * (3 - 2 * w);

/**
 * A ringPose function for one person record ({pose, poseW, prevPose, prevW, shake?}) from
 * interior-panic.js. Made once per person; reads the record every frame.
 */
export function frightPose(person) {
  return (p) => {
    if (person.prevPose) apply(p, FRIGHT_POSES[person.prevPose], smooth(person.prevW));
    if (person.pose) apply(p, FRIGHT_POSES[person.pose], smooth(person.poseW));
    // A little trembling while cowering or holding the hands up.
    const tremble = person.pose === 'cower' || person.pose === 'duck' || person.pose === 'hands-up' ? person.poseW * 0.025 : 0;
    if (tremble && Number.isFinite(person.clock)) {
      const s = Math.sin(person.clock * 23 + (person.seed ?? 0)) * tremble;
      p.armL[0] += s; p.armR[0] -= s; p.headRx += s * 0.6;
    }
  };
}
