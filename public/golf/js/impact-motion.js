// Presentation only. Horizontal travel, obstacles and recovery time belong to the
// pedestrian simulation. Use closed-form motion so a slow device sees the same fall.
import { HIP_Y, ANKLE_Y, THIGH, SHIN } from './person-gait.js';
import { keepAbove } from './human-body.js';

const sat = x => Math.min(1, Math.max(0, x));
const TAU = Math.PI * 2;
function smooth(x) {
  const t = sat(x);
  return t * t * (3 - 2 * t);
}

export function punchPose(p, t, left, blow = null) {
  const hand = left ? p.armL : p.armR;
  const guard = left ? p.armR : p.armL;
  const sign = left ? -1 : 1;
  const hook = blow === 'hook' || blow === 'haymaker';
  const cross = blow === 'cross';
  const extend = smooth(t / (hook ? .26 : cross ? .22 : .18)) * (1 - smooth((t - .28) / .44));
  const chamber = smooth(t / .08) * (1 - smooth((t - .08) / .14));
  const weight = smooth(t / .1) * (1 - smooth((t - .68) / .32));
  const twist = (hook ? .78 : cross ? .68 : .44) * extend - (.16 + (cross ? .08 : 0)) * chamber;
  p.torsoRy += sign * twist;
  p.torsoRx -= (hook ? .18 : cross ? .27 : .18) * extend - .06 * chamber;
  p.headRy -= sign * twist * .82;
  p.headRx += .09 * extend;
  if (hook) {
    // Sweeping horizontal hook: elbow stays bent while the fist arcs across the target.
    const wind = smooth(t / .14) * (1 - smooth((t - .14) / .24));
    hand[0] += (.95 + .45 * extend - hand[0]) * weight;
    hand[1] += (-sign * .72 * wind + sign * .62 * extend) * weight;
  } else {
    hand[0] += (.48 - .14 * chamber + extend * (cross ? 1.44 : 1.28) - hand[0]) * weight;
    hand[1] += sign * ((cross ? .24 : .16) * extend - .12 * chamber);
  }
  guard[0] += (.92 - guard[0]) * weight;
  guard[1] -= sign * .22 * weight;
  const strikeElbow = hook ? 1.18 : 0;
  p.elbowR += ((left ? 1.95 : 1.82 - (1.82 - strikeElbow) * extend + .18 * chamber) - p.elbowR) * weight;
  p.elbowL += ((left ? 1.82 - (1.82 - strikeElbow) * extend + .18 * chamber : 1.95) - p.elbowL) * weight;
}

/**
 * A hit that does not drop someone: the body gives way along the blow and catches itself. With the
 * person `s` (its slide velocity vx, vz) and heading, the reaction follows the blow: hit from the front,
 * the chest snaps back and a foot steps back; from behind, a lurch forward; from a side, a twist and lean
 * away with the near arm pulled in to the hit. Without a direction it falls back to a variant by id.
 */
export function staggerPose(p, t, variant, s = null, heading = 0) {
  const pull = smooth(t / .16) * (1 - smooth((t - .21) / .79));
  const brace = Math.sin(Math.PI * sat(t));
  const vx = Number.isFinite(s?.vx) ? s.vx : 0;
  const vz = Number.isFinite(s?.vz) ? s.vz : 0;
  const v = Math.hypot(vx, vz);
  // Blow direction in the body's frame: back > 0 pushed backward (hit from the front), side > 0 pushed right.
  let back = 1, side = 0;
  if (v > .05 && Number.isFinite(heading)) {
    back = -(vx * Math.sin(heading) - vz * Math.cos(heading)) / v;
    side = (vx * Math.cos(heading) + vz * Math.sin(heading)) / v;
  } else side = variant % 2 ? .45 : -.45;
  const sign = side >= 0 ? 1 : -1;
  const whip = smooth((t - .05) / .14) * (1 - smooth((t - .3) / .6)); // the head lags the chest
  p.bodyY = -.085 * brace;
  p.torsoRx = (.36 * back) * pull - .22 * brace;
  p.torsoRy = sign * (.2 + .2 * Math.abs(side)) * pull; // the struck shoulder goes back
  p.roll = (p.roll || 0) - .16 * side * pull;
  p.headRoll = (p.headRoll || 0) + .1 * side * whip;
  p.headRx = -.28 * back * whip + .26 * back * pull - .16 * brace;
  p.headRy = sign * .36 * pull;
  // The arm nearest the blow pulls in to the hit; the other flies out for balance.
  const near = sign > 0 ? p.armL : p.armR;
  const far = sign > 0 ? p.armR : p.armL;
  near[0] += .55 * pull;
  near[1] += -sign * -.1 * pull;
  far[1] += sign * .7 * pull;
  far[0] += .25 * back * pull;
  if (sign > 0) { p.elbowL = .12 + 1.5 * pull + .6 * brace; p.elbowR = .12 + .9 * brace; }
  else { p.elbowR = .12 + 1.5 * pull + .6 * brace; p.elbowL = .12 + .9 * brace; }
  // Catch step: one foot goes back (or forward) and out along the blow, knees give.
  const step = .32 * brace;
  const lead = sign > 0 ? 1 : 0;
  p.legL[0] = .3 * brace + (lead ? 0 : -step * back) + .1 * pull;
  p.legR[0] = .3 * brace + (lead ? -step * back : 0) + .1 * pull;
  p.legL[1] = -.03 - (side < 0 ? .2 * Math.abs(side) * brace : 0);
  p.legR[1] = .03 + (side > 0 ? .2 * Math.abs(side) * brace : 0);
  p.kneeL = (.55 + (lead ? 0 : .3)) * brace;
  p.kneeR = (.55 + (lead ? .3 : 0)) * brace;
  hitFlinch(p, s, heading);
}

/**
 * Where a bullet struck, layered over any pose for 0.45 s: a head snaps back, a torso folds round
 * the hit, an arm is flung back and out, a leg buckles. `s.hit` (from the shooter's side, roam.js):
 * `{part: 'head'|'torso'|'arm'|'legs', dx, dz: the bullet's direction of travel, px, pz: where it
 * struck, age: seconds since}`; `s.x, s.z` place the body, so the struck side follows. Additive.
 */
export function hitFlinch(p, s, heading = 0) {
  const h = s?.hit;
  if (!h || !(h.age >= 0) || h.age > .45) return;
  const t = h.age / .45;
  const k = smooth(t / .12) * (1 - smooth((t - .2) / .8));
  if (!(k > 0)) return;
  const fx = Math.sin(heading), fz = -Math.cos(heading), rx = Math.cos(heading), rz = Math.sin(heading);
  // push > 0: driven backward (hit from the front); side: the struck side, +1 right.
  const push = Number.isFinite(h.dx) && Number.isFinite(h.dz) ? -(h.dx * fx + h.dz * fz) : 1;
  const across = Number.isFinite(h.px) && Number.isFinite(s.x) ? (h.px - s.x) * rx + (h.pz - s.z) * rz : 0;
  const side = across >= 0 ? 1 : -1;
  if (h.part === 'head') {
    p.headRx += .5 * push * k;
    p.headRy -= side * .3 * k;
    p.headRoll = (p.headRoll || 0) + side * .18 * k;
    p.torsoRx += .08 * push * k;
  } else if (h.part === 'arm') {
    const arm = side > 0 ? p.armR : p.armL;
    arm[0] -= .75 * push * k;
    arm[1] += side * .4 * k;
    if (side > 0) p.elbowR += .45 * k; else p.elbowL += .45 * k;
    p.torsoRy += side * .28 * k;
  } else if (h.part === 'legs') {
    const leg = side > 0 ? p.legR : p.legL;
    leg[0] += .3 * k;
    if (side > 0) p.kneeR += .75 * k; else p.kneeL += .75 * k;
    p.bodyY -= .07 * k;
    p.torsoRx -= .18 * k;
  } else {
    p.torsoRx += .22 * push * k;
    p.torsoRy += side * .18 * k;
    p.elbowL += .5 * k;
    p.elbowR += .5 * k;
    p.armL[0] += .3 * k;
    p.armR[0] += .3 * k;
  }
}

export function startFall(s, time, heading) {
  const vx = Number.isFinite(s.vx) ? s.vx : 0;
  const vz = Number.isFinite(s.vz) ? s.vz : 0;
  const speed = Math.min(5, Math.hypot(vx, vz));
  const back = -vx * Math.sin(heading) + vz * Math.cos(heading);
  const side = vx * Math.cos(heading) + vz * Math.sin(heading);
  const sign = back < 0 ? -1 : 1;
  // A fast vehicle (slide speed above 3.45 m/s, about 15 m/s at the bumper) sweeps the legs: the body is
  // tossed and tumbles before it lands; from about 18 m/s it goes right over and lands face down.
  const launch = sat((speed - 3.45) / 1.55);
  const flip = launch >= .5 ? sign : 0;
  return {
    time, seen: time, speed, sign: flip ? -sign : sign,
    turn: speed < .04 ? 0 : Math.atan2(-sign * side, Math.abs(back)),
    spin: Math.min(1, Math.max(-1, side / 3)),
    launch, flip, hang: .38 * launch,
  };
}

// Vertical centre of mass follows gravity until hip contact. The upper body
// continues rotating after that contact. Feet stay near grade while the knees
// flex. The final pitch follows the ground from the ankles to the shoulders.
export function fallPose(p, state, s, time, heading, scale) {
  state.seen = time;
  const { sign, speed, turn, spin } = state;
  const launch = state.launch || 0;
  const hang = state.hang || 0;
  const t0 = Math.max(0, time - state.time);
  const t = Math.max(0, t0 - hang); // a tossed body falls once it comes back down
  const rise = s.rise ? smooth(s.rise) : 0;
  const down = 1 - rise;
  const velocity = .24 * speed;
  const drop = HIP_Y - .138;
  const contact = (velocity + Math.sqrt(velocity * velocity + 19.62 * drop)) / 9.81;
  const after = Math.max(0, t - contact);
  const bounce = Math.max(0, .63 * after - 4.905 * after ** 2);
  const y = (t < contact ? HIP_Y + velocity * t - 4.905 * t * t : .138 + bounce);
  const hip = y + (HIP_Y - y) * smooth((rise - .16) / .84);
  const progress = smooth(t / (contact + .085));
  const angle = heading + turn * progress * down;
  const land = progress * down;
  let grade = 0;
  if (land > .3 && s.floorAt) {
    const dx = Math.sin(angle) * .71 * scale;
    const dz = -Math.cos(angle) * .71 * scale;
    const diff = s.floorAt(s.x + dx, s.z + dz, s.y) - s.floorAt(s.x - dx, s.z - dz, s.y);
    if (Number.isFinite(diff)) grade = Math.max(-.29, Math.min(.29, Math.atan2(diff, 1.42 * scale))) * land;
  }
  const impact = Math.sin(33 * after) * Math.exp(-10 * after) * down;
  const bend = Math.sin(progress * Math.PI) * down;
  const sit = Math.sin(Math.PI * rise);
  p.bodyY = hip - HIP_Y;
  p.bodyRx = sign * Math.PI / 2 * land + grade;
  p.torsoRx = sign * (.22 * bend - .18 * impact) - .52 * sit;
  p.torsoRy = spin * (.48 * bend + .075 * land);
  p.headRx = sign * (-.17 * bend + .25 * impact - .06 * land) - .18 * sit;
  p.headRy = (.18 + .17 * spin) * land + (sign < 0 ? .96 * land : 0);
  const variant = ((s.look?.[1] ?? 0) % 5) / 4;
  for (let side = 0; side < 2; side++) {
    const arm = side ? p.armR : p.armL;
    const leg = side ? p.legR : p.legL;
    const lateral = side ? 1 : -1;
    const bias = side ? variant : 1 - variant;
    arm[0] = .02 + (sign > 0 ? .09 : -.09) * land + (sign > 0 ? -.48 : 1.1) * bend + .72 * sit;
    arm[1] = lateral * (.08 + (.36 + .49 * bias) * land + .6 * bend + .24 * sit);
    // On the back elbows and knees may stay bent, off the ground; face down they would be in it, so they lie straight.
    const elbow = .12 + (sign > 0 ? .11 + bias * .5 : -.12) * land + .76 * bend + .52 * sit;
    if (side) p.elbowR = elbow;
    else p.elbowL = elbow;
    const knee = .035 + (sign > 0 ? .14 + .46 * bias : 0) * land + .8 * bend + .95 * sit;
    const length = Math.sqrt(THIGH ** 2 + SHIN ** 2 + 2 * THIGH * SHIN * Math.cos(knee));
    const tilt = sign * Math.acos(sat((hip - ANKLE_Y) / length));
    leg[0] = tilt + Math.atan2(SHIN * Math.sin(knee), THIGH + SHIN * Math.cos(knee)) - p.bodyRx + grade;
    leg[1] = lateral * (.02 + (.09 + .12 * bias) * land);
    if (side) p.kneeR = knee;
    else p.kneeL = knee;
  }
  if (launch > 0 && down > 0) {
    // Toss and tumble: an arc of the whole body, a head-over-heels turn when it flips, limbs flung out.
    const air = hang + .3;
    const lift = Math.max(0, 4.905 * air * t0 - 4.905 * t0 * t0) * down;
    const total = hang + (velocity + Math.sqrt(velocity * velocity + 19.62 * drop)) / 9.81;
    p.bodyRx += state.flip * TAU * smooth(t0 / (air + .06)) * down; // the turn is done before it comes down
    const fling = launch * (1 - smooth((t0 - total) / .25)) * down;
    if (fling > 0) {
      for (let side = 0; side < 2; side++) {
        const arm = side ? p.armR : p.armL;
        const leg = side ? p.legR : p.legL;
        const ph = 9 * t0 + side * 2.3;
        arm[0] += fling * (.9 + .7 * Math.sin(ph));
        arm[1] += (side ? 1 : -1) * fling * (.5 + .3 * Math.sin(ph * .7));
        leg[0] += fling * .45 * Math.sin(7 * t0 + side * 2.8);
        leg[1] += (side ? 1 : -1) * fling * .18;
      }
      p.torsoRx += .25 * fling * Math.sin(6 * t0);
    }
    const lowest = .14 + Math.max(0, -Math.cos(p.bodyRx)) * .6; // keep the head out of the ground
    p.bodyY = Math.max(HIP_Y + p.bodyY, lowest) + lift - HIP_Y;
  }
  keepAbove(p, grade);
  return angle;
}
