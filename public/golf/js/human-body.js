// Whole-body reactions for a simulated avatar (avatar.js): take-off, flight and long falls, landings that
// fold the legs under the hips, forward rolls, and being thrown by a vehicle, tumbling, sliding to rest
// and getting back up. Presentation only: it reads the avatar and never changes it. Layered over a
// people.js pose by People.add when the person carries `body` (the avatar). Allocation free per frame.
import { HIP_Y, ANKLE_Y, THIGH, SHIN, solveLeg } from './person-gait.js';
import { hitFlinch } from './impact-motion.js';
import { reach } from './interior-club-people.js';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const sat = (v) => clamp(v, 0, 1);
const smooth = (v) => { const t = sat(v); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const wrap = (r) => Math.atan2(Math.sin(r), Math.cos(r));
const LIE_HIP = 0.14; // pelvis height lying on the ground, m
const TRUNK = 0.74; // hip to crown, m, for keeping a tumbling body out of the ground

/** Presentation memory per avatar (a teleport or respawn makes a new avatar and so a fresh state). */
const states = new WeakMap();

function fresh(t, heading) {
  return {
    time: t, ground: true, vy: 0, landAt: -Infinity, depth: 0, hold: 0, release: 0.2, hard: 0, run: 0, lead: 0,
    knock: false, knockAt: 0, yaw: heading, lean: 0, spin: 0, spinV: 0, settled: 0, jolt: -Infinity, seed: 0, flying: false, aimed: false,
  };
}

/** Anatomical ranges, radians: a thrown body never bends a joint the wrong way. */
function limitJoints(p) {
  p.torsoRx = clamp(p.torsoRx, -0.8, 0.45);
  p.torsoRy = clamp(p.torsoRy, -0.6, 0.6);
  p.headRx = clamp(p.headRx, -0.75, 0.65);
  p.headRy = clamp(p.headRy, -1.25, 1.25);
  p.armL[0] = clamp(p.armL[0], -1.0, 3.0); p.armR[0] = clamp(p.armR[0], -1.0, 3.0);
  p.armL[1] = clamp(p.armL[1], -1.7, 0.15); p.armR[1] = clamp(p.armR[1], -0.15, 1.7);
  p.elbowL = clamp(p.elbowL, 0, 2.4); p.elbowR = clamp(p.elbowR, 0, 2.4);
  p.legL[0] = clamp(p.legL[0], -0.55, 2.2); p.legR[0] = clamp(p.legR[0], -0.55, 2.2);
  p.legL[1] = clamp(p.legL[1], -0.7, 0.12); p.legR[1] = clamp(p.legR[1], -0.12, 0.7);
  p.kneeL = clamp(p.kneeL, 0, 2.45); p.kneeR = clamp(p.kneeR, 0, 2.45);
}

function setLegs(p, thighL, kneeL, thighR, kneeR, spread = 0.04) {
  p.legL[0] = thighL; p.kneeL = kneeL; p.legL[1] = -spread;
  p.legR[0] = thighR; p.kneeR = kneeR; p.legR[1] = spread;
}

/** Re-solve both legs under the current hip height with the feet kept on their (planted) targets. */
function resolveLegs(p) {
  const hip = HIP_Y + p.bodyY;
  for (let side = 0; side < 2; side++) {
    const foot = p.feet[side];
    if (!Number.isFinite(foot.y)) continue;
    solveLeg(foot, hip);
    const leg = side ? p.legR : p.legL;
    leg[0] = foot.thigh; leg[1] = foot.roll;
    if (side) p.kneeR = foot.knee; else p.kneeL = foot.knee;
  }
}

/** Shoes of an articulated rig are drawn level unless told otherwise: let them follow the shins. */
function shoesFollowShins(p) {
  for (let side = 0; side < 2; side++) {
    const f = p.feet[side];
    if (f) f.shoePitch = p.bodyRx + (side ? p.legR[0] - p.kneeR : p.legL[0] - p.kneeL);
  }
}

/** Take-off, flight and the reach for the ground. */
function airPose(p, a, st, s, t) {
  const run = st.run;
  const air = a.air;
  const ext = 1 - smooth(air / 0.13); // legs still straight from the push
  let tti = Infinity;
  if (a.vy < -0.5 && s.floorAt) {
    const floor = s.floorAt(a.x, a.z, a.y);
    if (Number.isFinite(floor)) tti = Math.max(0, a.y - floor) / -a.vy;
  }
  const reach = 1 - smooth((tti - 0.04) / 0.2); // legs open toward the ground just before touchdown
  const tuck = (1 - ext) * (1 - reach);
  const lead = st.lead;
  // Standing jump: both knees tuck, arms swing up then out.
  const sThigh = -0.05 * ext + 0.62 * tuck + 0.2 * reach;
  const sKnee = 0.12 * ext + 1.05 * tuck + 0.3 * reach;
  // Running leap: lead knee drives through, trailing leg folds behind, arms counter the legs.
  const leadThigh = 0.15 * ext + 1.0 * tuck + 0.5 * reach;
  const leadKnee = 0.2 * ext + 0.72 * tuck + 0.32 * reach;
  const trailThigh = -0.3 * ext - 0.42 * tuck + 0.08 * reach;
  const trailKnee = 0.35 * ext + 1.35 * tuck + 0.55 * reach;
  const tL = lead ? trailThigh : leadThigh;
  const kL = lead ? trailKnee : leadKnee;
  const tR = lead ? leadThigh : trailThigh;
  const kR = lead ? leadKnee : trailKnee;
  setLegs(p, mix(sThigh + 0.08, tL, run), mix(sKnee, kL, run), mix(sThigh, tR, run), mix(sKnee + 0.06, kR, run),
    0.05 + 0.06 * tuck);
  const swing = (lead ? 1 : -1) * run; // + : left arm forward
  p.armL[0] = mix(0.85 * ext + 0.5 * tuck + 0.35 * reach, 0.25 + 0.75 * swing * (1 - reach), run);
  p.armR[0] = mix(0.85 * ext + 0.5 * tuck + 0.35 * reach, 0.25 - 0.75 * swing * (1 - reach), run);
  p.armL[1] = -(0.15 + 0.3 * tuck + 0.4 * reach);
  p.armR[1] = 0.15 + 0.3 * tuck + 0.4 * reach;
  p.elbowL = 0.3 + 0.5 * tuck + 0.45 * run;
  p.elbowR = 0.3 + 0.5 * tuck + 0.45 * run;
  p.torsoRx = -0.1 * ext - 0.06 * tuck - 0.1 * reach - 0.12 * run;
  p.torsoRy = 0.12 * swing * tuck;
  p.headRx = 0.05 * tuck - 0.12 * reach;
  p.headRy = 0;
  p.bodyY = 0;
  p.bodyRx = 0;
  // A long drop: arms reach out and wheel for balance, legs pedal, eyes on the ground.
  const fall = smooth((-a.vy - 5.2) / 3.2) * (1 - 0.6 * reach);
  if (fall > 0) {
    for (let side = 0; side < 2; side++) {
      const sg = side ? 1 : -1;
      const ph = t * 5.3 + side * 2.2;
      const arm = side ? p.armR : p.armL;
      const leg = side ? p.legR : p.legL;
      arm[0] = mix(arm[0], 1.3 + 0.5 * Math.sin(ph), fall);
      arm[1] = mix(arm[1], sg * (1.0 + 0.28 * Math.sin(t * 3.9 + side)), fall);
      leg[0] = mix(leg[0], 0.42 + 0.42 * Math.sin(t * 4.6 + side * Math.PI), fall);
      leg[1] = mix(leg[1], sg * 0.13, fall);
      const knee = 0.8 + 0.45 * Math.sin(t * 4.6 + side * Math.PI + 1.3);
      if (side) { p.kneeR = mix(p.kneeR, knee, fall); p.elbowR = mix(p.elbowR, 0.5 + 0.3 * Math.sin(ph + 1), fall); }
      else { p.kneeL = mix(p.kneeL, knee, fall); p.elbowL = mix(p.elbowL, 0.5 + 0.3 * Math.sin(ph + 1), fall); }
    }
    p.torsoRx = mix(p.torsoRx, 0.14, fall);
    p.headRx = mix(p.headRx, -0.38, fall);
  }
}

/** Knees fold under the hips on touchdown, the chest and arms counterbalance, then the legs straighten. */
function landPose(p, a, st, t, articulated) {
  const tau = t - st.landAt;
  const compress = 0.055 + 0.05 * st.hard;
  let c;
  if (tau < compress) c = smooth(tau / compress);
  else if (tau < compress + st.hold) c = 1;
  else c = 1 - smooth((tau - compress - st.hold) / st.release);
  const crouch = st.depth * c;
  if (!(crouch > 1e-4)) return false;
  const w = crouch / Math.max(st.depth, 1e-6);
  const hard = st.hard >= 0.55 ? w : 0;
  if (articulated) {
    // Plant the feet a little apart, the right one back, as a heavy landing does.
    for (let side = 0; side < 2; side++) {
      const f = p.feet[side];
      if (!Number.isFinite(f.y)) continue;
      f.x += (side ? 0.045 : -0.045) * w * st.hard;
      f.forward += (side ? -0.1 : 0.08) * hard;
      f.y = Math.min(f.y, ANKLE_Y + 0.02 + (f.y - ANKLE_Y) * (1 - w));
    }
  }
  p.bodyY -= crouch;
  p.torsoRx -= 1.25 * crouch + 0.25 * hard;
  p.headRx += 0.55 * crouch;
  p.armL[0] += 1.4 * crouch; p.armR[0] += 1.4 * crouch;
  p.armL[1] -= 0.55 * crouch; p.armR[1] += 0.55 * crouch;
  p.elbowL += 1.1 * crouch; p.elbowR += 1.1 * crouch;
  if (hard > 0) {
    // Deep three-point landing: the right hand goes down to the ground, the left arm out for balance.
    p.armR[0] = mix(p.armR[0], 1.05, hard); p.armR[1] = mix(p.armR[1], 0.2, hard); p.elbowR = mix(p.elbowR, 0.15, hard);
    p.armL[0] = mix(p.armL[0], 0.75, hard); p.armL[1] = mix(p.armL[1], -0.75, hard); p.elbowL = mix(p.elbowL, 0.6, hard);
    p.headRx -= 0.2 * hard;
  }
  if (articulated) resolveLegs(p);
  return true;
}

/** Hold the hips high enough that no head, shoulder, hand, knee or foot of a folded body is under the ground. */
function keepAbove(p) {
  const back = p.bodyRx + p.torsoRx, neck = -0.5 * Math.cos(back);
  let need = Math.max(neck + 0.09, neck - 0.22 * Math.cos(back + p.headRx) + 0.12); // shoulders, head
  for (let side = 0; side < 2; side++) {
    const thigh = p.bodyRx + (side ? p.legR[0] : p.legL[0]), knee = THIGH * Math.cos(thigh);
    const arm = back + (side ? p.armR[0] : p.armL[0]);
    need = Math.max(need, neck + 0.3 * Math.cos(arm) + 0.27 * Math.cos(arm + (side ? p.elbowR : p.elbowL)) + 0.03);
    need = Math.max(need, knee + 0.06, knee + SHIN * Math.cos(thigh - (side ? p.kneeR : p.kneeL)) + ANKLE_Y - 0.01);
  }
  p.bodyY = Math.max(p.bodyY, need - HIP_Y);
}

/** A forward roll out of a hard landing at speed: dive, tuck over the shoulders, come up running. */
function rollPose(p, u, articulated) {
  const tuck = Math.sin(Math.PI * sat(u / 0.92)) ** 0.8;
  const theta = -TAU * smooth(u / 0.86);
  const down = u < 0.5 ? smooth(u / 0.16) : 1 - smooth((u - 0.7) / 0.28);
  const hip = HIP_Y - (HIP_Y - 0.47) * down;
  p.bodyY = hip - HIP_Y;
  p.bodyRx = theta;
  p.torsoRx = -0.55 * tuck;
  p.torsoRy = 0;
  p.headRx = -0.55 * tuck;
  p.headRy = 0;
  setLegs(p, 0.2 + 1.75 * tuck, 0.25 + 2.05 * tuck, 0.1 + 1.85 * tuck, 0.3 + 2.0 * tuck, 0.08);
  p.armL[0] = 0.4 + 0.95 * tuck; p.armR[0] = 0.4 + 0.95 * tuck;
  p.armL[1] = -0.3; p.armR[1] = 0.3;
  p.elbowL = 0.4 + 1.15 * tuck; p.elbowR = 0.4 + 1.15 * tuck;
  keepAbove(p);
  if (articulated) shoesFollowShins(p);
}

/** Low on bent knees, back rounded and eyes up. The feet stay where the stride put them. */
export function crouchPose(p, c, articulated) {
  if (!articulated) return;
  p.bodyY -= 0.34 * c;
  p.torsoRx -= 0.5 * c;
  p.headRx += 0.42 * c;
  p.armL[0] += 0.42 * c; p.armR[0] += 0.42 * c;
  p.elbowL += 0.75 * c; p.elbowR += 0.75 * c;
  resolveLegs(p);
}

/** A hand on the edge that is `ahead` metres before the body and `up` metres over its feet, however the trunk leans. */
function handTo(p, side, ahead, up, out, w) {
  const lean = p.bodyRx + p.torsoRx, c = Math.cos(lean), s = Math.sin(lean);
  const y = up - (HIP_Y + p.bodyY) - 0.49 * c, z = -ahead - 0.49 * s;
  const arm = side ? p.armR : p.armL, pitch = arm[0], roll = arm[1], elbow = side ? p.elbowR : p.elbowL;
  reach(p, side, side ? out : -out, y * c + z * s, z * c - y * s);
  arm[0] = pitch + wrap(arm[0] - pitch) * w; arm[1] = mix(roll, arm[1], w);
  if (side) p.elbowR = mix(elbow, p.elbowR, w); else p.elbowL = mix(elbow, p.elbowL, w);
}

/** Over or onto something (climb.js): hands on its edge, feet walking up its face, then a leg across. */
function climbPose(p, a, articulated) {
  const c = a.climb, top = c.top - a.y, ahead = c.edge - Math.hypot(a.x - c.x, a.z - c.z);
  const w = smooth(c.t / 0.1) * smooth((c.T - c.t) / 0.14);
  const legs = (tl, kl, tr, kr, outL, outR, by) => {
    p.legL[0] = mix(p.legL[0], tl, by); p.kneeL = mix(p.kneeL, kl, by); p.legL[1] = mix(p.legL[1], outL, by);
    p.legR[0] = mix(p.legR[0], tr, by); p.kneeR = mix(p.kneeR, kr, by); p.legR[1] = mix(p.legR[1], outR, by);
  };
  if (c.kind === 'vault') {
    // One hand down, both legs drawn up and past it to the other side.
    const over = Math.sin(Math.PI * sat(c.t / c.T)) ** 0.5 * w;
    p.torsoRx = mix(p.torsoRx, -0.62, over); p.torsoRy = mix(p.torsoRy, -0.3, over); p.headRx = mix(p.headRx, 0.42, over);
    legs(1.62, 2.3, 1.45, 2.0, 0.12, 0.62, over);
    p.armR[0] = mix(p.armR[0], 0.5, over); p.armR[1] = mix(p.armR[1], 1.05, over); p.elbowR = mix(p.elbowR, 0.5, over);
    handTo(p, 0, clamp(ahead + 0.05, -0.3, 0.5), top + 0.03, 0.08, w * smooth((0.42 + ahead) / 0.2));
  } else {
    const pull = sat((c.t - c.reach) / c.pull), over = sat((c.t - c.reach - c.pull) / c.over);
    const up = w * (1 - smooth((over - 0.55) / 0.35)), press = smooth(pull) * (1 - smooth((over - 0.6) / 0.4));
    p.torsoRx = mix(p.torsoRx, mix(0.06, -0.85, press), w); p.headRx = mix(p.headRx, mix(0.32, 0.5, press), w);
    // Three steps up the face, then the right knee comes over the top and the left leg follows.
    const step = Math.sin(pull * 3 * Math.PI), across = smooth((over - 0.12) / 0.38), after = smooth((over - 0.24) / 0.34), down = smooth((over - 0.74) / 0.26);
    legs(mix(0.7 + 0.36 * step, mix(1.95, 0.5, down), after), mix(1.35 + 0.35 * step, mix(2.4, 0.7, down), after),
      mix(0.7 - 0.36 * step, mix(1.85, 0.35, down), across), mix(1.35 - 0.35 * step, mix(2.2, 0.55, down), across),
      -0.1, mix(0.1, 0.4, across * (1 - down)), w * smooth((c.t - 0.5 * c.reach) / 0.15));
    for (let side = 0; side < 2; side++) handTo(p, side, ahead + 0.04, top + 0.02, 0.04, up);
  }
  if (articulated) shoesFollowShins(p);
}

/** The shoulders against what one hides behind, the hands low beside it, looking along it. */
function backPose(p, w, side, articulated) {
  p.bodyRx += 0.3 * w;
  p.torsoRx = mix(p.torsoRx, 0.1 * p.torsoRx, w);
  p.headRx = mix(p.headRx, -0.24, w); p.headRy = mix(p.headRy, 0.95 * side, w);
  for (let k = 0; k < 2; k++) {
    const arm = k ? p.armR : p.armL;
    arm[0] = mix(arm[0], -0.32, w); arm[1] = mix(arm[1], k ? 0.3 : -0.3, w);
  }
  p.elbowL = mix(p.elbowL, 0.35, w); p.elbowR = mix(p.elbowR, 0.35, w);
  if (!articulated) return;
  // The trunk leans, the feet stay flat a little in front.
  p.legL[0] -= 0.22 * w; p.legR[0] -= 0.2 * w; p.kneeL += 0.08 * w; p.kneeR += 0.1 * w;
}

/** Down on one hip behind a straight leading leg, the other knee up over a skidding foot, a hand trailing on the ground. */
function slidePose(p, w, t, articulated) {
  const lean = 0.95, hip = 0.21, shake = 0.02 * Math.sin(t * 31);
  p.bodyRx = mix(p.bodyRx, lean + shake, w);
  p.bodyY = mix(p.bodyY, hip - HIP_Y, w);
  p.torsoRx = mix(p.torsoRx, -0.3, w); p.torsoRy = mix(p.torsoRy, 0.16, w);
  p.headRx = mix(p.headRx, -0.42, w); p.headRy = mix(p.headRy, 0, w);
  const legs = [[1.46 - lean, 0.1, -0.05], [2.3 - lean, 2.0, 0.12]]; // thigh from the trunk, knee, out
  for (let side = 0; side < 2; side++) {
    const leg = side ? p.legR : p.legL, [thigh, knee, out] = legs[side];
    leg[0] = mix(leg[0], thigh, w); leg[1] = mix(leg[1], out, w);
    if (side) p.kneeR = mix(p.kneeR, knee, w); else p.kneeL = mix(p.kneeL, knee, w);
  }
  p.armL[0] = mix(p.armL[0], -0.62, w); p.armL[1] = mix(p.armL[1], -0.5, w); p.elbowL = mix(p.elbowL, 0.2, w);
  p.armR[0] = mix(p.armR[0], 0.95, w); p.armR[1] = mix(p.armR[1], 0.3, w); p.elbowR = mix(p.elbowR, 0.75, w);
  keepAbove(p);
  if (articulated) shoesFollowShins(p);
}

/** Lying limbs: varied per knock so two falls do not look alike. */
function lyingLimbs(p, back, seed) {
  const v = ((seed * 2654435761) >>> 0) / 4294967296;
  const v2 = ((seed * 1597334677 + 12345) >>> 0) / 4294967296;
  if (back) {
    p.armL[0] = 0.1 + 0.5 * v2; p.armL[1] = -(0.45 + 0.6 * v); p.elbowL = 0.25 + 0.6 * v2;
    p.armR[0] = 0.35 * v; p.armR[1] = 0.55 + 0.5 * v2; p.elbowR = 0.5 + 0.5 * v;
    setLegs(p, 0.05 + 0.1 * v2, 0.12 + 0.2 * v, 0.2 + 0.35 * v, 0.15 + 0.7 * v, 0.1 + 0.06 * v2);
    p.torsoRx = 0.05; p.torsoRy = 0.12 * (v - 0.5);
    p.headRx = -0.12; p.headRy = 0.9 * (v2 - 0.5);
  } else {
    // Face down: one arm up beside the head, the other along the side, head turned out of the ground.
    p.armL[0] = 2.3 + 0.4 * v; p.armL[1] = -(0.35 + 0.3 * v2); p.elbowL = 0.6 + 0.6 * v2;
    p.armR[0] = 0.1 + 0.3 * v2; p.armR[1] = 0.35 + 0.3 * v; p.elbowR = 0.35 + 0.5 * v;
    setLegs(p, 0.05 + 0.2 * v, 0.1 + 0.25 * v2, 0.35 + 0.3 * v2, 0.55 + 0.45 * v, 0.14 + 0.06 * v);
    p.torsoRx = 0.06; p.torsoRy = 0.1 * (v2 - 0.5);
    p.headRx = 0.32; p.headRy = v < 0.5 ? -1.15 : 1.15;
  }
}

/**
 * At the start of each flight (the throw, each bounce), pick a spin that turns the body flat, on its back or
 * front, as it comes down: a real body rotates at whatever rate the blow gave it, but one that lands
 * head-first or feet-first is the rare case, and reads as a glitch. The rate stays within 0.45..1.4 of the one it had.
 */
function aimSpin(st, a, lift) {
  const g = 9.81;
  const vy = Math.max(0, a.vy);
  const T = (vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, lift))) / g;
  if (!(T > 0.05)) return;
  const w = st.spinV;
  let best = w;
  let cost = Infinity;
  for (let k = -6; k <= 6; k++) {
    const target = Math.PI / 2 + k * Math.PI;
    const need = (target - st.spin) / T;
    if (need * w < 0 && Math.abs(target - st.spin) > 0.3) continue;
    const ratio = Math.abs(need) / Math.max(Math.abs(w), 1e-3);
    if (Math.abs(w) > 0.5 && (ratio < 0.45 || ratio > 1.4)) continue;
    const c = Math.abs(need - w);
    if (c < cost) { cost = c; best = need; }
  }
  st.spinV = best;
}

/** Thrown by a vehicle: tumble in the air, a jolt at each contact, slide flat, lie still, get up. */
function knockPose(p, a, st, s, t, dt) {
  const k = st.spinV;
  // Square the body up to the push (avatar.js turns the heading the way the body falls).
  st.yaw += wrap(a.heading - st.yaw) * (1 - Math.exp(-14 * dt));
  let floor = a.y;
  if (s.floorAt) { const f = s.floorAt(a.x, a.z, a.y); if (Number.isFinite(f)) floor = f; }
  const lift = Math.max(0, a.y - floor);
  const flying = !a.onGround && lift > 0.02;
  const speed = Math.hypot(a.vx, a.vz);
  if (flying) {
    if (!st.aimed) { aimSpin(st, a, lift); st.aimed = true; }
    st.spin += st.spinV * dt;
    st.settled = 0;
  } else {
    st.aimed = false;
    // On the ground: topple flat onto the back or the front, whichever is ahead of the spin.
    const n = Math.round((st.spin - Math.PI / 2) / Math.PI + clamp(st.spinV * 0.07, -0.45, 0.45));
    const target = Math.PI / 2 + n * Math.PI;
    const err = target - st.spin;
    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      // Gravity tips an upright body over; once it nears the ground a stiff, lossy contact holds it.
      const tip = Math.abs(err) > 0.9 ? 9.81 * Math.sign(err) * Math.max(0.35, Math.abs(Math.sin(st.spin))) : 0;
      const acc = tip + 70 * (target - st.spin) - 2 * 0.62 * Math.sqrt(70) * st.spinV;
      st.spinV += acc * h;
      st.spin += st.spinV * h;
    }
    if (Math.abs(target - st.spin) < 0.25 && !st.settled) { st.settled = t; st.jolt = t; }
  }
  const theta = st.spin;
  const back = Math.cos(Math.round((theta - Math.PI / 2) / Math.PI) * Math.PI) > 0;
  const flat = Math.abs(Math.sin(theta));
  // Pelvis height: standing tall when upright or upside down, on the ground when flat; never through it.
  let hip = LIE_HIP + (HIP_Y - LIE_HIP) * Math.abs(Math.cos(theta)) * (flying ? 1 : 1 - smooth((t - st.knockAt) / 0.5));
  hip = Math.max(hip, LIE_HIP + Math.max(0, -Math.cos(theta)) * (TRUNK - 0.12) - lift);
  // Flailing while airborne, dragged flat along the ground while sliding, slack once still.
  const fl = flying ? 1 : 0;
  const seed = st.seed;
  lyingLimbs(p, back, seed);
  const drag = flying ? 0 : clamp(speed / 2.5, 0, 1);
  if (drag > 0) {
    // Limbs stay in the ground plane (no flexion), swept back from the slide and splayed.
    const sway = Math.sin(t * 5 + seed);
    p.armL[0] = mix(p.armL[0], 0.05, drag); p.armR[0] = mix(p.armR[0], 0.05, drag);
    p.armL[1] = mix(p.armL[1], -(1.25 + 0.2 * sway), drag); p.armR[1] = mix(p.armR[1], 1.2 - 0.2 * sway, drag);
    p.elbowL = mix(p.elbowL, 0.25, drag); p.elbowR = mix(p.elbowR, 0.35, drag);
    p.legL[0] = mix(p.legL[0], 0, drag); p.legR[0] = mix(p.legR[0], 0, drag);
    p.legL[1] = mix(p.legL[1], -0.2, drag); p.legR[1] = mix(p.legR[1], 0.22, drag);
    p.kneeL = mix(p.kneeL, 0.1, drag); p.kneeR = mix(p.kneeR, 0.15, drag);
    p.headRy = mix(p.headRy, 0.6 * sway, drag * 0.5);
  }
  if (fl > 0) {
    for (let side = 0; side < 2; side++) {
      const sg = side ? 1 : -1;
      const ph = t * 7 + seed * 0.37 + side * 2.4;
      const arm = side ? p.armR : p.armL;
      const leg = side ? p.legR : p.legL;
      arm[0] = mix(arm[0], 1.0 + 0.9 * Math.sin(ph) - 0.5 * Math.sign(k), fl);
      arm[1] = mix(arm[1], sg * (0.8 + 0.45 * Math.sin(ph * 0.8 + 1)), fl);
      leg[0] = mix(leg[0], 0.3 + 0.45 * Math.sin(t * 6 + seed + side * 2.6) + 0.25 * Math.sign(k), fl);
      leg[1] = mix(leg[1], sg * (0.18 + 0.12 * Math.sin(ph + 2)), fl);
      if (side) { p.elbowR = mix(p.elbowR, 0.4 + 0.5 * (1 + Math.sin(ph + 1)) / 2, fl); p.kneeR = mix(p.kneeR, 0.3 + 0.6 * (1 + Math.sin(t * 6 + side)) / 2, fl); }
      else { p.elbowL = mix(p.elbowL, 0.4 + 0.5 * (1 + Math.sin(ph + 1)) / 2, fl); p.kneeL = mix(p.kneeL, 0.3 + 0.6 * (1 + Math.sin(t * 6 + 3)) / 2, fl); }
    }
    p.torsoRx = mix(p.torsoRx, -0.3 * Math.sign(k), fl);
    p.torsoRy = mix(p.torsoRy, 0.3 * Math.sin(t * 4 + seed), fl);
    p.headRx = mix(p.headRx, 0.35 * Math.sign(k), fl);
  }
  // Each contact sends a short shudder through the limbs.
  const after = t - st.jolt;
  if (after >= 0 && after < 0.6) {
    const j = Math.sin(30 * after) * Math.exp(-9 * after);
    p.armL[0] += 0.3 * j; p.armR[0] -= 0.25 * j; p.kneeL += 0.2 * Math.abs(j); p.headRx += 0.2 * j;
  }
  // The ground's slope along the body.
  let grade = 0;
  if (!flying && s.floorAt) {
    const dx = Math.sin(st.yaw) * 0.7;
    const dz = -Math.cos(st.yaw) * 0.7;
    const diff = s.floorAt(a.x + dx, a.z + dz, a.y) - s.floorAt(a.x - dx, a.z - dz, a.y);
    if (Number.isFinite(diff)) grade = clamp(Math.atan2(diff, 1.4), -0.3, 0.3) * flat;
  }
  p.bodyRx = theta + grade;
  p.bodyY = hip - HIP_Y;
  p.roll = 0;
  p.headRoll = 0;
  if (a.rise > 0) getUpPose(p, a.rise, back, grade);
  limitJoints(p);
  return st.yaw;
}

/**
 * Getting up, rise 0..1. From the back: sit up with the knees drawn in and a hand behind, rock forward
 * onto the feet, stand. From the front: press up on both hands, bring the knees under, stand.
 * Legs are set by their absolute angle so they stay on the ground as the trunk turns.
 */
function getUpPose(p, rise, back, grade) {
  const r = rise;
  let theta, hip, thigh, knee, armA, elbow, armOut, torso, head;
  if (back) {
    const sit = smooth(r / 0.32);
    const rock = smooth((r - 0.3) / 0.33);
    const stand = smooth((r - 0.62) / 0.38);
    theta = mix(mix(Math.PI / 2 + grade, 0.55, sit), -0.45, rock);
    theta = mix(theta, 0, stand);
    hip = mix(mix(LIE_HIP, 0.16, sit), 0.5, rock);
    hip = mix(hip, HIP_Y, stand);
    thigh = mix(mix(Math.PI / 2, 0.75, sit), 1.75, rock); // absolute, from straight down toward the front
    knee = mix(mix(0.15, 1.75, sit), 2.25, rock);
    armA = mix(mix(0.2, -0.65, sit), 0.6, rock); // relative to the trunk: hands behind, then forward
    elbow = mix(mix(0.3, 0.15, sit), 0.55, rock);
    armOut = mix(0.5, 0.3, sit);
    torso = mix(-0.35 * sit, -0.3, rock);
    head = -0.45 * sit + 0.25 * rock;
  } else {
    const press = smooth(r / 0.34);
    const kneel = smooth((r - 0.3) / 0.36);
    const stand = smooth((r - 0.64) / 0.36);
    theta = mix(mix(-Math.PI / 2 + grade, -1.05, press), -0.4, kneel);
    theta = mix(theta, 0, stand);
    hip = mix(mix(LIE_HIP, 0.24, press), 0.5, kneel);
    hip = mix(hip, HIP_Y, stand);
    thigh = mix(mix(-Math.PI / 2, -0.9, press), 1.6, kneel);
    knee = mix(mix(0.2, 0.9, press), 2.25, kneel);
    armA = mix(mix(2.2, -theta, press), 0.55, kneel); // straight down to the ground under the shoulders
    elbow = mix(mix(1.2, 0.15, press), 0.5, kneel);
    armOut = mix(0.45, 0.22, press);
    torso = mix(0.1, -0.25, kneel);
    head = 0.5 * press - 0.2 * kneel;
  }
  const stand = smooth((r - 0.62) / 0.38);
  p.bodyRx = theta;
  p.bodyY = hip - HIP_Y;
  p.torsoRx = mix(torso, 0, stand);
  p.torsoRy = 0;
  p.headRx = mix(head, 0, stand);
  p.headRy = mix(p.headRy, 0, smooth(r / 0.5));
  const legRel = thigh - theta;
  // Standing up: solve each leg to a foot on the ground under the hip.
  const lenSq = THIGH * THIGH + SHIN * SHIN;
  const kneeStand = Math.acos(clamp(((hip - ANKLE_Y) ** 2 - lenSq) / (2 * THIGH * SHIN), -1, 1));
  const thighStand = Math.atan2(SHIN * Math.sin(kneeStand), THIGH + SHIN * Math.cos(kneeStand)) - theta;
  setLegs(p, mix(legRel + 0.12, thighStand + 0.05, stand), mix(knee, kneeStand, stand),
    mix(legRel - 0.05, thighStand - 0.05, stand), mix(knee + 0.12, kneeStand, stand), mix(0.1, 0.03, stand));
  for (let side = 0; side < 2; side++) {
    const arm = side ? p.armR : p.armL;
    const sg = side ? 1 : -1;
    arm[0] = mix(armA, 0.05, stand);
    arm[1] = sg * mix(armOut, 0.1, stand);
  }
  p.elbowL = mix(elbow, 0.15, stand);
  p.elbowR = mix(elbow + 0.1, 0.15, stand);
}

/**
 * Layer the avatar's whole-body state over a people.js pose. Returns the heading to draw the person at.
 * `s.body` is the avatar, `s.t` the clock, `s.floorAt` the floor; `articulated` says the legs were
 * solved to planted feet (walk, run, idle) so a landing can fold them in place.
 * @param {object} p people.js pose
 * @param {{body: object, t?: number, floorAt?: Function, anim?: string}} s
 * @param {number} heading
 * @param {boolean} articulated
 * @returns {number}
 */
export function bodyPose(p, s, heading, articulated) {
  const a = s?.body;
  if (!a || typeof a !== 'object' || !Number.isFinite(a.y)) return heading;
  const t = Number.isFinite(s.t) ? s.t : 0;
  let st = states.get(a);
  if (!st || t < st.time - 1) { st = fresh(t, heading); states.set(a, st); }
  const dt = clamp(t - st.time, 0, 0.1);
  st.time = t;

  if (a.knocked || (st.knock && s.anim === 'down')) {
    if (!st.knock) {
      st.knock = true;
      st.knockAt = t;
      st.seed = (Math.floor(t * 977) ^ Math.floor(a.x * 31)) & 1023;
      st.spin = 0;
      // Feet swept from under it: it pitches over them, faster the harder the blow.
      st.spinV = (a.knockFront ? -1 : 1) * clamp(0.55 * a.knockSpeed, 2.4, 10);
      st.aimed = false;
      st.settled = 0;
      st.jolt = -Infinity;
    }
    const wasFlying = st.flying;
    st.flying = !a.onGround;
    if (wasFlying && !st.flying) st.jolt = t;
    st.ground = a.onGround;
    return knockPose(p, a, st, s, t, dt);
  }
  if (st.knock) { st.knock = false; st.yaw = heading; st.lean = 0; }
  const turnRate = dt > 1e-4 ? wrap(heading - st.yaw) / dt : 0;
  st.lean = (st.lean ?? 0) + (turnRate - (st.lean ?? 0)) * (1 - Math.exp(-12 * dt));
  st.yaw = heading;
  if (a.swimming) { st.ground = true; st.landAt = -Infinity; st.lean = 0; return heading; }

  if (a.climb) {
    st.ground = false;
    st.vy = st.slid = 0;
    climbPose(p, a, articulated);
    return heading;
  }
  if (!a.onGround) {
    if (st.ground) {
      // Take-off: the leading leg alternates, a running leap keeps its pace.
      st.lead = (st.lead + 1) & 1;
      st.run = clamp((Math.hypot(a.vx, a.vz) - 2) / 3.2, 0, 1);
    }
    st.ground = false;
    st.vy = a.vy;
    if (s.anim === 'jump' || s.anim === 'fall') airPose(p, a, st, s, t);
    return heading;
  }
  if (!st.ground) {
    // Touchdown.
    const impact = Math.max(a.impact || 0, -st.vy);
    st.landAt = t;
    st.hard = Number.isFinite(a.landing) ? a.landing : clamp((impact - 4) / 8, 0, 1);
    const moving = clamp((Math.hypot(a.vx, a.vz) - 2) / 3, 0, 1);
    st.depth = (0.04 + 0.006 * Math.max(0, impact - 3) + 0.4 * st.hard) * (1 - 0.35 * moving * (st.hard < 0.55));
    st.hold = 0.5 * (a.recoverFor || 0);
    st.release = 0.16 + 0.5 * (a.recoverFor || 0);
  }
  st.ground = true;
  if (a.rolling && a.recover > 0) {
    rollPose(p, a.recoverFor > 0 ? 1 - a.recover / a.recoverFor : 1, articulated);
    return heading;
  }
  st.slid = clamp((st.slid ?? 0) + (a.slide ? dt / 0.1 : -dt / 0.16), 0, 1);
  if (a.dodge) {
    st.slid = 0;
    rollPose(p, sat(a.dodge.t / a.dodge.T), articulated);
    return heading;
  }
  if (a.crouch > 0) crouchPose(p, smooth(a.crouch), articulated);
  st.back = clamp((st.back ?? 0) + (a.cover && !a.cover.peek && Math.abs(a.cover.along) < 0.3 ? dt / 0.18 : -dt / 0.12), 0, 1);
  if (st.back > 0) backPose(p, smooth(st.back), a.cover?.side ?? st.side ?? 1, articulated);
  if (a.cover) st.side = a.cover.side;
  landPose(p, a, st, t, articulated);
  if (st.slid > 0) { slidePose(p, smooth(st.slid), t, articulated); return heading; }
  const runFactor = sat((Math.hypot(a.vx, a.vz) - 1.6) / 3.8);
  const bank = clamp(-st.lean * runFactor * 0.026, -0.085, 0.085);
  if (Math.abs(bank) > 1e-4) { p.roll = (p.roll ?? 0) + bank; p.headRoll = (p.headRoll ?? 0) - bank * 0.65; }
  hitFlinch(p, s, heading); // a bullet's flinch by where it struck (s.hit, roam.js)
  return heading;
}

/** Forget the presentation state of an avatar (tests). */
export function resetBody(a) { states.delete(a); }
