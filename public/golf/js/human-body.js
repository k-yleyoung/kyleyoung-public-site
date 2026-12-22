// Whole-body reactions for a simulated avatar (avatar.js): take-off, flight and long falls, landings that
// fold the legs under the hips, forward rolls, crouching, climbing, and going down: thrown or knocked over, the
// body is handed to tumble.js until it stands again. Presentation only, with one exception: somebody getting up faces the
// way they lay, so that heading is given back to the avatar. Layered over a people.js pose by People.add when the
// person carries `body` (the avatar).
import { HIP_Y, ANKLE_Y, THIGH, SHIN, solveLeg } from './person-gait.js';
import { hitFlinch } from './impact-motion.js';
import { reach } from './interior-club-people.js';
import { newTumble, posePoints, stepTumble, throwTumble, tumblePose } from './tumble.js';

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const sat = (v) => clamp(v, 0, 1);
const smooth = (v) => { const t = sat(v); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const wrap = (r) => Math.atan2(Math.sin(r), Math.cos(r));

/** Presentation memory per avatar (a teleport or respawn makes a new avatar and so a fresh state). */
const states = new WeakMap();

function fresh(t, heading) {
  return {
    time: t, ground: true, vy: 0, landAt: -Infinity, depth: 0, hold: 0, release: 0.2, hard: 0, run: 0, lead: 0,
    knock: false, knockV: 0, body: null, last: null, yaw: heading, lean: 0,
  };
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

/** Hold the hips high enough that no head, shoulder, hand, knee or foot of a folded body is under ground that rises by `grade` (rad) along it. */
export function keepAbove(p, grade = 0) {
  const lie = p.bodyRx - grade, back = lie + p.torsoRx, neck = -0.5 * Math.cos(back);
  let need = Math.max(neck + 0.09, neck - 0.22 * Math.cos(back + p.headRx) + 0.12); // shoulders, head
  for (let side = 0; side < 2; side++) {
    const thigh = lie + (side ? p.legR[0] : p.legL[0]), knee = THIGH * Math.cos(thigh);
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

/**
 * Off its feet (tumble.js): the body leaves in the pose it was last drawn in, thrown the way the avatar goes, and hangs on
 * to the avatar until that has stood it up again.
 */
function fallenPose(p, a, st, s, t, dt, k) {
  const v = Math.hypot(a.vx, a.vz);
  if (!st.knock) {
    st.knock = true;
    const from = st.last ?? p, lying = a.knockT > 1.2;
    from.bodyRx = lying ? (Math.floor(a.x * 7) & 1 ? -1.5 : 1.5) : st.last ? from.bodyRx : 0; // first seen on the ground, or on their feet
    from.bodyY = lying ? 0.15 - HIP_Y : st.last ? from.bodyY : 0;
    st.body = newTumble(posePoints(from, st.last ? st.last.heading : st.yaw, a.x, a.y, a.z, k), k);
    // Struck low, the feet are swept from under it, faster the harder the blow; shot or worn out, it only folds.
    if (lying) for (let i = 0; i < 40; i++) stepTumble(st.body, { ...a, vx: 0, vz: 0, rise: 0 }, s, 1 / 60);
    else if (a.knocked) throwTumble(st.body, [a.vx, a.drop ? -a.drop : Math.max(0.4, a.vy), a.vz], clamp(0.42 * a.knockSpeed, 1.6, 7.5) * (a.sweep ?? 1), (Math.floor(t * 977) & 1 ? 1 : -1) * clamp(0.12 * a.knockSpeed, 0, 1.6));
    else throwTumble(st.body, [clamp(s.vx || 0, -3, 3), 0, clamp(s.vz || 0, -3, 3)], -1.1);
  } else if (a.knocked && v > st.knockV + 1.2) throwTumble(st.body, [a.vx, a.vy, a.vz], clamp(0.3 * v, 1.2, 6)); // hit again on the ground
  st.knockV = v;
  const b = st.body;
  if (a.knocked) stepTumble(b, a, s, dt);
  else { const at = b.lies ??= { x: 0, y: 0, z: 0, vx: 0, vz: 0, onGround: true, rise: 0 }; at.x = a.x; at.y = a.y; at.z = a.z; at.rise = s.rise || 0; stepTumble(b, at, s, dt); }
  // It gets up facing the way it lies.
  if (a.rise > 0 && b.lie && st.knock !== b.lie) { st.knock = b.lie; a.heading = b.lie.yaw; if (a.knockHeading != null) a.knockHeading = b.lie.yaw; }
  st.ground = true;
  st.yaw = tumblePose(b, p, a.x, a.y, a.z);
  return st.yaw;
}

/** What a pose is, kept from one frame to the next: a fall begins in it. */
function remember(st, p, heading) {
  const l = st.last ??= { armL: [0, 0], armR: [0, 0], legL: [0, 0], legR: [0, 0] };
  for (const n of KEPT) l[n] = p[n] || 0;
  for (const n of ['armL', 'armR', 'legL', 'legR']) { l[n][0] = p[n][0]; l[n][1] = p[n][1]; }
  l.heading = heading;
}
const KEPT = ['bodyY', 'bodyRx', 'bodyRy', 'torsoRx', 'torsoRy', 'roll', 'headRx', 'headRy', 'headRoll', 'elbowL', 'elbowR', 'kneeL', 'kneeR', 'twistL', 'twistR'];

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
export function bodyPose(p, s, heading, articulated, k = 1) {
  const drawn = wholeBody(p, s, heading, articulated, k), st = states.get(s?.body);
  if (st && !st.knock) remember(st, p, drawn);
  return drawn;
}

function wholeBody(p, s, heading, articulated, k) {
  const a = s?.body;
  if (!a || typeof a !== 'object' || !Number.isFinite(a.y)) return heading;
  const t = Number.isFinite(s.t) ? s.t : 0;
  let st = states.get(a);
  if (!st || t < st.time - 1) { st = fresh(t, heading); states.set(a, st); }
  const dt = clamp(t - st.time, 0, 0.1);
  st.time = t;

  if (a.knocked || s.anim === 'down') return fallenPose(p, a, st, s, t, dt, k);
  if (st.knock) { st.knock = false; st.body = null; st.yaw = heading; st.lean = 0; }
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
