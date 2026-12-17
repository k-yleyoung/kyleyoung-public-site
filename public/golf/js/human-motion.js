// Secondary body dynamics for walkers: the torso and arms carry momentum
// through starts, stops and turns, then settle on damped springs. All
// offsets are small and bounded, so they layer over any base pose.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const MOTION_LIMIT = { pitch: 0.16, roll: 0.17, twist: 0.12, dip: 0.035, head: 0.3 };

export function motionState(time, heading) {
  return {
    time, heading, weight: 0, accel: 0, turn: 0, idle: 0, run: 0, brake: 0,
    pitch: 0, pitchV: 0, roll: 0, rollV: 0, twist: 0, twistV: 0, dip: 0, dipV: 0,
  };
}

// Semi-implicit spring step; stable for any dt we accept (<= 0.25 s, substepped).
function spring(m, key, vel, target, omega, zeta, dt) {
  const a = omega * omega * (target - m[key]) - 2 * zeta * omega * m[vel];
  m[vel] += a * dt;
  m[key] += m[vel] * dt;
}

/** Advance momentum from the gait's normalised walk weight and the facing. */
export function advanceMotion(m, gait, heading, time) {
  const dt = time - m.time;
  if (!(dt > 0) || dt > 0.25 || !Number.isFinite(heading)) {
    Object.assign(m, motionState(time, heading), { weight: gait?.weight || 0, run: gait?.run || 0 });
    return m;
  }
  m.time = time;
  const weight = gait?.weight || 0;
  const run = gait?.run || 0;
  const accel = clamp((weight - m.weight) / dt, -6, 6);
  m.weight = weight;
  const turn = clamp(wrap(heading - m.heading) / dt, -5, 5);
  m.heading = heading;
  m.accel += (accel - m.accel) * (1 - Math.exp(-10 * dt));
  m.turn += (turn - m.turn) * (1 - Math.exp(-7 * dt));
  m.idle = weight < 0.05 ? m.idle + dt : 0;
  // Braking from a run (the run share falling, in m/s2) sits the body back over the planted foot.
  const runRate = clamp((run - m.run) / dt, -6, 6);
  m.run = run;
  m.brake += (Math.max(0, -runRate) * 3.35 - m.brake) * (1 - Math.exp(-12 * dt));
  // Stopping throws the chest forward; starting leans into the push.
  const pitch = (m.accel < 0 ? 0.07 * m.accel : -0.025 * m.accel) + 0.009 * m.brake;
  // Lean into the turn in proportion to speed (centripetal), twist the chest toward it.
  const carried = weight * (1 + run);
  const roll = -0.03 * m.turn * carried * (1 + 0.6 * run);
  const twist = -0.035 * m.turn * (0.4 + weight);
  const dip = m.accel < 0 ? 0.012 * m.accel : 0;
  const steps = Math.ceil(dt / (1 / 60));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    spring(m, 'pitch', 'pitchV', pitch, 10, 0.42, h);
    spring(m, 'roll', 'rollV', roll, 8, 0.6, h);
    spring(m, 'twist', 'twistV', twist, 9, 0.5, h);
    spring(m, 'dip', 'dipV', dip, 13, 0.38, h);
  }
  const L = MOTION_LIMIT;
  m.pitch = clamp(m.pitch, -L.pitch, L.pitch);
  m.roll = clamp(m.roll, -L.roll, L.roll);
  m.twist = clamp(m.twist, -L.twist, L.twist);
  m.dip = clamp(m.dip, -L.dip, 0.01);
  for (const v of ['pitchV', 'rollV', 'twistV', 'dipV']) m[v] = clamp(m[v], -4, 4);
  return m;
}

/**
 * Layer follow-through onto a pose. Returns the hip drop (rig units, <= 0)
 * so the caller can re-solve the legs with feet kept on their targets.
 */
export function applyMotion(p, m, t, seed = 0) {
  if (!m) return 0;
  const L = MOTION_LIMIT;
  p.torsoRx += m.pitch;
  p.headRx -= m.pitch * 0.55; // eyes stay level while the chest pitches
  p.roll += m.roll;
  p.headRoll -= m.roll * 0.6;
  p.torsoRy += m.twist;
  // The head leads a turn ahead of the chest.
  p.headRy += clamp(-0.09 * m.turn, -L.head, L.head) - m.twist * 0.3;
  // Arms swing on past a stop and recoil, like pendulums from the shoulder.
  const arm = -m.pitch * 1.6;
  p.armL[0] += arm * 0.9;
  p.armR[0] += arm;
  p.elbowL += Math.max(0, arm) * 0.35;
  p.elbowR += Math.max(0, arm) * 0.4;
  // Standing still: a slow contrapposto with natural breathing and an occasional settle of the shoulders.
  if (m.idle > 0) {
    const ease = Math.min(1, m.idle / 1.2);
    const phase = (seed & 255) * 0.0245;
    const breath = Math.sin(1.38 * t + phase);
    const settle = Math.max(0, Math.sin(0.23 * t + phase)) ** 6;
    p.torsoRx += (0.018 * settle + 0.008 * breath) * ease;
    p.headRx -= (0.03 * settle + 0.004 * breath) * ease;
    p.headRy += 0.018 * Math.sin(0.19 * t + phase * 1.7) * ease;
    p.armL[0] -= 0.008 * breath * ease;
    p.armR[0] -= 0.008 * breath * ease;
    p.armL[1] -= 0.02 * settle * ease;
    p.armR[1] += 0.02 * settle * ease;
    p.roll += 0.012 * Math.sin(0.31 * t + phase) * ease;
  }
  return m.dip;
}
