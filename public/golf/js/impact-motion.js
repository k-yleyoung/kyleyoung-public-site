// Presentation only. Horizontal travel, obstacles and recovery time belong to the
// pedestrian simulation. Use closed-form motion so a slow device sees the same fall.
import { HIP_Y, ANKLE_Y, THIGH, SHIN } from './person-gait.js';

const sat = x => Math.min(1, Math.max(0, x));
function smooth(x) {
  const t = sat(x);
  return t * t * (3 - 2 * t);
}

export function punchPose(p, t, left) {
  const hand = left ? p.armL : p.armR;
  const guard = left ? p.armR : p.armL;
  const sign = left ? -1 : 1;
  const extend = smooth(t / .31) * (1 - smooth((t - .33) / .48));
  const weight = smooth(t / .14) * (1 - smooth((t - .67) / .33));
  const twist = .44 * extend - .12 * Math.sin(t * Math.PI);
  p.torsoRy += sign * twist;
  p.torsoRx -= .19 * extend;
  p.headRy -= sign * twist * .78;
  p.headRx += .075 * extend;
  hand[0] += (.47 + extend * 1.24 - hand[0]) * weight;
  hand[1] += sign * .22 * extend;
  guard[0] += (.65 - guard[0]) * weight;
  guard[1] -= sign * .16 * weight;
  p.elbowR += (1.7 * (left ? 1 : 1 - extend) - p.elbowR) * weight;
  p.elbowL += (1.7 * (left ? 1 - extend : 1) - p.elbowL) * weight;
}

export function staggerPose(p, t, variant) {
  const pull = smooth(t / .16) * (1 - smooth((t - .21) / .79));
  const brace = Math.sin(Math.PI * sat(t));
  const sign = variant % 2 ? 1 : -1;
  p.bodyY = -.085 * brace;
  p.torsoRx = .36 * pull - .22 * brace;
  p.torsoRy = sign * .35 * pull;
  p.headRx = .28 * pull - .18 * brace;
  p.headRy = sign * .38 * pull;
  p.armL[1] -= .65 * pull;
  p.armR[1] += .7 * pull;
  p.elbowL = .12 + 1.32 * brace;
  p.elbowR = .12 + 1.08 * brace;
  p.legL[0] = (.41 + sign * .19) * brace;
  p.legR[0] = (.41 - sign * .19) * brace;
  p.kneeL = p.kneeR = .82 * brace;
}

export function startFall(s, time, heading) {
  const vx = Number.isFinite(s.vx) ? s.vx : 0;
  const vz = Number.isFinite(s.vz) ? s.vz : 0;
  const speed = Math.min(5, Math.hypot(vx, vz));
  const back = -vx * Math.sin(heading) + vz * Math.cos(heading);
  const side = vx * Math.cos(heading) + vz * Math.sin(heading);
  const sign = back < 0 ? -1 : 1;
  return {
    time, seen: time, speed, sign,
    turn: speed < .04 ? 0 : Math.atan2(-sign * side, Math.abs(back)),
    spin: Math.min(1, Math.max(-1, side / 3)),
  };
}

// Vertical centre of mass follows gravity until hip contact. The upper body
// continues rotating after that contact. Feet stay near grade while the knees
// flex. The final pitch follows the ground from the ankles to the shoulders.
export function fallPose(p, state, s, time, heading, scale) {
  state.seen = time;
  const { sign, speed, turn, spin } = state;
  const t = Math.max(0, time - state.time);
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
    const elbow = .12 + (.11 + bias * .5) * land + .76 * bend + .52 * sit;
    if (side) p.elbowR = elbow;
    else p.elbowL = elbow;
    const knee = .035 + (.14 + .46 * bias) * land + .8 * bend + .95 * sit;
    const length = Math.sqrt(THIGH ** 2 + SHIN ** 2 + 2 * THIGH * SHIN * Math.cos(knee));
    const tilt = sign * Math.acos(sat((hip - ANKLE_Y) / length));
    leg[0] = tilt + Math.atan2(SHIN * Math.sin(knee), THIGH + SHIN * Math.cos(knee)) - p.bodyRx + grade;
    leg[1] = lateral * (.02 + (.09 + .12 * bias) * land);
    if (side) p.kneeR = knee;
    else p.kneeL = knee;
  }
  return angle;
}
