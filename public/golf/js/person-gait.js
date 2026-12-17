// Walk cycles advance in metres. The stance foot moves back at the same speed as
// the body moves forward, and swing starts and ends with the foot at rest.
export const HIP_Y = 0.92;
export const HIP_X = 0.1;
export const THIGH = 0.42;
export const SHIN = 0.43;
export const ANKLE_Y = 0.077;

const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
const MAX_REACH = THIGH + SHIN - 0.002;

export function gaitState(x, y, z, time) {
  return { x, y, z, time, phase: 0.24, footfall: -1, weight: 0, run: 0, sprint: 0, grade: 0, side: 0, forward: 1, stride: 1.36 };
}

/** Advance the visible root's gait. Long gaps and teleports start a fresh stride. */
export function advanceGait(gait, x, y, z, heading, time, scale) {
  const dt = time - gait.time;
  gait.footfall = -1;
  if (dt === 0) return;
  const dx = x - gait.x, dz = z - gait.z, dy = y - gait.y;
  const distance = Math.hypot(dx, dz);
  if (dt < 0 || dt > 0.24 || distance > Math.max(0.48, 12 * dt) || Math.abs(dy) > 0.5) {
    Object.assign(gait, gaitState(x, y, z, time));
    return;
  }
  gait.x = x;
  gait.y = y;
  gait.z = z;
  gait.time = time;
  const speed = distance / dt;
  const response = 1 - Math.exp(-12 * dt);
  if (speed > 0.12) {
    const c = Math.cos(heading), s = Math.sin(heading);
    gait.side = (dx * c + dz * s) / distance;
    gait.forward = (dx * s - dz * c) / distance;
    gait.grade += (clamp(dy / distance, -0.65, 0.65) - gait.grade) * response;
  } else {
    gait.grade *= 1 - response;
  }
  gait.weight += (clamp((speed - 0.06) / 1.15, 0, 1) - gait.weight) * response;
  gait.run += (clamp((speed - 2.25) / 3.35, 0, 1) - gait.run) * response;
  gait.sprint = (gait.sprint ?? 0) + (clamp((speed - 5.65) / 3.35, 0, 1) - (gait.sprint ?? 0)) * response;
  // Cycle length grows naturally from a 1.36 m walk through a 3.1 m run up to a 3.95 m sprint.
  gait.stride = (1.36 + 1.74 * gait.run + 0.85 * gait.sprint) * (1 - 0.47 * Math.abs(gait.side));
  const next = gait.phase + distance / (gait.stride * scale);
  const nextStep = Math.floor(next * 2);
  if (gait.weight > 0.48 && speed > 0.65 && nextStep !== Math.floor(gait.phase * 2)) gait.footfall = nextStep % 2;
  gait.phase = next % 1;
}

/** Sample an ankle relative to its hip and the ground beneath the body. */
export function gaitFoot(out, gait, side, heading, scale, floorAt) {
  const sprint = gait.sprint ?? 0;
  const phase = (gait.phase + side * 0.5) % 1;
  const stance = 0.61 - 0.29 * gait.run - 0.08 * sprint; // a runner's foot is down for under a third of the cycle
  const swing = Math.max(0, (phase - stance) / (1 - stance));
  const eased = swing * swing * (3 - 2 * swing);
  const travel = (eased - phase + stance * 0.5) * gait.stride * gait.weight;
  const arc = Math.sin(Math.PI * swing);
  const sideTravel = travel * gait.side;
  out.x = side === 0 ? Math.min(0.061, sideTravel) : Math.max(-0.061, sideTravel);
  out.forward = travel * gait.forward;
  let ground = travel * gait.grade;
  if (floorAt) {
    const lateral = out.x + (side === 0 ? -HIP_X : HIP_X);
    const c = Math.cos(heading), s = Math.sin(heading);
    const x = gait.x + (lateral * c + out.forward * s) * scale;
    const z = gait.z + (lateral * s - out.forward * c) * scale;
    const height = floorAt(x, z, gait.y);
    if (Number.isFinite(height)) ground = clamp((height - gait.y) / scale, -0.34, 0.34);
  }
  out.y = ANKLE_Y + ground + arc * arc * (0.11 + 0.21 * gait.run + 0.14 * sprint) * gait.weight;
  const toePush = swing === 0 && stance > 0.05 ? clamp((phase - stance * 0.62) / (stance * 0.38), 0, 1) : 0;
  out.shoePitch = Math.atan(gait.grade * gait.forward) * 0.65
    - (Math.sin(2 * Math.PI * swing) * arc * (0.34 + 0.2 * gait.run + 0.14 * sprint)
      + toePush * toePush * (0.22 + 0.18 * gait.run + 0.12 * sprint)) * gait.weight * gait.forward;
  out.hipLimit = out.y + Math.sqrt(Math.max(0, MAX_REACH ** 2 - out.x ** 2 - out.forward ** 2));
}

/** Solve thigh pitch, hip roll and knee bend without changing bone lengths. */
export function solveLeg(foot, hip) {
  const down = Math.max(0.18, hip - foot.y);
  const vertical = Math.hypot(down, foot.x);
  const distance = Math.min(MAX_REACH, Math.hypot(vertical, foot.forward));
  const knee = Math.acos(clamp((distance ** 2 - THIGH ** 2 - SHIN ** 2) / (2 * THIGH * SHIN), -1, 1));
  foot.roll = Math.atan2(foot.x, down);
  foot.thigh = Math.atan2(foot.forward, vertical) + Math.atan2(SHIN * Math.sin(knee), THIGH + SHIN * Math.cos(knee));
  foot.knee = knee;
}
