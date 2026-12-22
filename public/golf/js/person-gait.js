// Walk cycles advance in metres. Each foot keeps its own place on the ground (`stepFeet`): it is
// set down where the stride will need it, stays there while the body passes over, rolls from heel
// to ball, and only then swings to its next place, so soles never slide at any speed, through starts,
// stops and turns. The feet follow the body; nothing here moves or delays the body itself.
export const HIP_Y = 0.92;
export const HIP_X = 0.1;
export const THIGH = 0.42;
export const SHIN = 0.43;
export const ANKLE_Y = 0.077;

/** Street seats: cushion height, how far in front of the seat its sitter stands up (behind it for a stool), footrail. */
export const SEATING = Object.freeze({ bench: { h: 0.48, out: 0.42, rail: 0 }, stool: { h: 0.77, out: -0.45, rail: 0.24 } });
const clamp = (value, lo, hi) => Math.min(hi, Math.max(lo, value));
const MAX_REACH = THIGH + SHIN - 0.002;

export function gaitState(x, y, z, time) {
  return { x, y, z, time, phase: 0.24, footfall: -1, weight: 0, run: 0, sprint: 0, grade: 0, side: 0, forward: 1, stride: 1.36, speed: 0 };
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
    if (gait.feet) gait.feet = null;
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
  // Cycle length grows with speed: 1 m at a dawdle, 1.36 m at a 1.4 m/s walk, 3.1 m at a run and
  // 3.9 m in a sprint. A sidestep is shorter.
  gait.stride = (0.72 + 0.46 * Math.min(speed / scale, 2.25) + 1.33 * gait.run + 0.85 * gait.sprint) * (1 - 0.47 * Math.abs(gait.side));
  gait.speed = speed;
  const next = gait.phase + distance / (gait.stride * scale);
  const nextStep = Math.floor(next * 2);
  if (gait.weight > 0.48 && speed > 0.65 && nextStep !== Math.floor(gait.phase * 2)) gait.footfall = nextStep % 2;
  gait.phase = next % 1;
}

/** The share of the cycle a foot is on the ground: about 60% walking, a quarter in a sprint. */
export function stanceShare(gait) {
  return clamp((0.83 + 0.03 * gait.run + 0.05 * (gait.sprint ?? 0)) / gait.stride, 0.2, 0.64);
}

/** Sample an ankle relative to its hip and the ground beneath the body. */
export function gaitFoot(out, gait, side, heading, scale, floorAt) {
  const sprint = gait.sprint ?? 0;
  const phase = (gait.phase + side * 0.5) % 1;
  const stance = stanceShare(gait);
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

const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const HEEL = 0.06, BALL = 0.125; // metres behind and ahead of the ankle that the shoe rolls over

const newFoot = () => ({ x: 0, z: 0, y: 0, yaw: 0, slope: 0, air: false, u: 0, lift: 0, was: 0, height: 0, clear: 0, fromYaw: 0, fromPitch: 0, pitch: 0 });
const _spot = { x: 0, z: 0, y: 0, yaw: 0, slope: 0 };

// The floor under a footprint and its tilt from heel to ball; a riser under the toes is not a slope.
function footing(out, x, z, yaw, scale, floorAt, y) {
  out.x = x; out.z = z; out.yaw = yaw; out.slope = 0; out.y = y;
  if (!floorAt) return out;
  const h = floorAt(x, z, y);
  if (!Number.isFinite(h) || Math.abs(h - y) > 0.4 * scale) return out;
  out.y = h;
  const s = Math.sin(yaw) * 0.1 * scale, c = -Math.cos(yaw) * 0.1 * scale;
  const rise = (floorAt(x + s, z + c, y) - floorAt(x - s, z - c, y)) / (0.2 * scale);
  if (Math.abs(rise) < 0.55) out.slope = Math.atan(rise);
  return out;
}

const phaseOf = (gait, i) => (gait.phase + i * 0.5) % 1;
function lift(foot, at) { foot.air = true; foot.u = 0; foot.lift = at; foot.clear = 0.035; foot.fromYaw = foot.yaw; foot.fromPitch = foot.pitch; }
function restSpot(gait, i, rest, heading, scale, floorAt) {
  const sign = i ? 1 : -1, across = sign * rest.width * scale, along = sign * rest.stagger * scale, c = Math.cos(heading), s = Math.sin(heading);
  return footing(_spot, gait.x + across * c + along * s, gait.z + across * s - along * c, heading + sign * rest.toe, scale, floorAt, gait.y);
}

/**
 * Put both feet where they belong this frame and write them into `out` (two of People's foot
 * records, relative to each hip as gaitFoot does). `rest` describes a stand: half width, stagger
 * and toe-out; `width` is half the walking step width; `balance` the pelvis's own sideways shift.
 */
export function stepFeet(out, gait, heading, scale, floorAt, { rest, balance = 0, width = 0.05 }) {
  const fresh = !gait.feet;
  const st = gait.feet ??= { L: newFoot(), R: newFoot(), time: gait.time, moving: false, floor: NaN, first: false, dx: 0, dz: 0, last: 0, still: 0, heading };
  const feet = st.pair ??= [st.L, st.R];
  const c = Math.cos(heading), s = Math.sin(heading);
  const dt = clamp(gait.time - st.time, 0, 0.24);
  st.time = gait.time;
  if (fresh) for (let i = 0; i < 2; i++) {
    const foot = feet[i], spot = restSpot(gait, i, rest, heading, scale, floorAt);
    foot.x = spot.x; foot.z = spot.z; foot.y = spot.y; foot.yaw = spot.yaw; foot.slope = spot.slope;
  }

  const speed = gait.speed ?? 0;
  const S = stanceShare(gait), L = gait.stride * scale;
  // The direction of travel, held through a stop.
  if (speed > 0.12) { st.dx = gait.side * c + gait.forward * s; st.dz = gait.side * s - gait.forward * c; }
  const moving = st.moving ? speed > 0.1 : speed > 0.2;
  if (dt > 0 && moving && !st.moving) {
    // Set off at once with the foot already in the air, else the one left behind.
    let lead = feet[0].air ? 0 : feet[1].air ? 1 : -1;
    if (lead < 0) {
      const along = (foot) => (foot.x - gait.x) * st.dx + (foot.z - gait.z) * st.dz;
      const gap = along(feet[0]) - along(feet[1]);
      lead = Math.abs(gait.side) > 0.6 ? (gait.side > 0 ? 1 : 0) : Math.abs(gap) > 0.02 ? (gap < 0 ? 0 : 1) : 1 - st.last;
    }
    const foot = feet[lead];
    if (!foot.air) lift(foot, S);
    foot.lift = S;
    gait.phase = (S + foot.u * (1 - S) + (lead ? 0.5 : 0) + 1) % 1;
    for (let i = 0; i < 2; i++) feet[i].was = phaseOf(gait, i);
    st.first = true;
  }
  st.moving = moving;
  if (dt > 0 && moving && st.first) {
    // A quick first step: the foot in the air lands before the body has left the planted one too far behind.
    const swing = feet[0].air ? 0 : 1, foot = feet[swing], stance = feet[1 - swing];
    if (foot.air && !stance.air) {
      const behind = -((stance.x - gait.x) * st.dx + (stance.z - gait.z) * st.dz) / scale;
      const due = foot.lift + (1 - foot.lift) * clamp((behind - 0.04) / 0.38, 0, 1 - 0.45 * gait.run), late = due - phaseOf(gait, swing);
      if (late > 0 && late < 0.7) gait.phase = (gait.phase + Math.min(late, 2.4 * dt)) % 1;
    } else st.first = false;
  }
  // Once settled, a last small step or two brings the feet into the resting stance.
  st.still = moving || Math.abs(wrap(heading - st.heading)) > 0.4 * dt ? 0 : st.still + dt;
  st.heading = heading;
  const loose = 0.13 - 0.085 * smooth((st.still - 0.25) / 0.5);

  const walk = Math.min(1, speed / 1.2), ahead = Math.max(0, gait.forward);
  // Toe-off angle, heel-strike angle and swing height for this speed.
  const push = (0.35 + 0.5 * walk + 0.15 * gait.run) * ahead + 0.12 * (1 - ahead);
  const strike = (0.27 * walk * (1 - 0.85 * gait.run)) * ahead;
  const clear = 0.02 + 0.03 * walk + 0.25 * gait.run + 0.14 * (gait.sprint ?? 0);
  const reachAhead = 0.3 - 0.03 * gait.run;
  if (dt > 0) for (let i = 0; i < 2; i++) {
    const foot = feet[i], other = feet[1 - i], sign = i ? 1 : -1, phase = phaseOf(gait, i);
    const wrapped = phase < foot.was - 0.4; // the cycle turned over between two frames: touchdown
    foot.was = phase;
    if (!foot.air) {
      let go = false;
      const ox = foot.x - gait.x, oz = foot.z - gait.z;
      if (moving) {
        // A foot still down late in its swing (setting off at a run) stays: it is where it would land.
        go = phase >= S && phase < Math.max(S + 0.3, 0.8);
        const behind = -(ox * st.dx + oz * st.dz) / scale;
        // A sprint from a stand leaves the ground rather than drag the second foot.
        if (!go && other.air) go = gait.run > 0.2 && behind > 0.62;
        else if (!go) {
          // Lift early rather than overstretch, twist or cross the legs.
          const across = (ox * c + oz * s) * sign / scale;
          go = behind > 0.46 + 0.16 * gait.run || Math.abs(wrap(foot.yaw - heading)) > 0.8 || (Math.abs(gait.side) > 0.5 && across < 0.02 && ox * st.dx + oz * st.dz < 0);
        }
        if (go) lift(foot, phase > S && phase < S + 0.12 ? S - 0.012 : Math.min(phase, 0.86));
      } else if (!other.air) {
        // Standing: shuffle a foot home when the body has drifted or turned away from it.
        const home = restSpot(gait, i, rest, heading, scale, floorAt);
        const off = Math.hypot(foot.x - home.x, foot.z - home.z) / scale, twist = Math.abs(wrap(foot.yaw - home.yaw));
        const need = Math.max(off / loose, twist / 0.5);
        const far = restSpot(gait, 1 - i, rest, heading, scale, floorAt);
        const rival = Math.max(Math.hypot(other.x - far.x, other.z - far.z) / scale / loose, Math.abs(wrap(other.yaw - far.yaw)) / 0.5);
        if (need > 1 && need >= rival) lift(foot, 0);
      }
    }
    if (foot.air) {
      const before = foot.u;
      let landed = false;
      if (moving) {
        const span = wrapped ? 1 : (phase - foot.lift) / Math.max(0.05, 1 - foot.lift);
        foot.u = Math.max(before, Math.min(1, span));
        landed = foot.u >= 0.999;
      } else {
        foot.u = Math.min(1, before + dt / 0.3);
        landed = foot.u >= 1;
      }
      let spot;
      if (moving) {
        // Where the hips will be at touchdown, plus the reach of the leg in front of them.
        const passed = wrapped ? phase : 0;
        const remaining = ((1 - foot.u) * (1 - foot.lift) - passed) * L + reachAhead * scale * Math.min(1, 0.35 + 0.65 * walk) * (1 - 0.45 * Math.abs(gait.side));
        let lateral = sign * width, fx = st.dx * remaining, fz = st.dz * remaining;
        const side = fx * c + fz * s;
        if (Math.abs(gait.side) > 0.3) lateral = sign * Math.max(0.09, width);
        if ((side + lateral * scale) * sign < 0.045 * scale && Math.abs(gait.side) > 0.3) {
          const fix = (sign * 0.045 - lateral) * scale - side;
          fx += fix * c * Math.abs(gait.side); fz += fix * s * Math.abs(gait.side);
        }
        spot = footing(_spot, gait.x + fx + lateral * c * scale, gait.z + fz + lateral * s * scale, heading + sign * 0.09, scale, floorAt, gait.y);
      } else spot = restSpot(gait, i, rest, heading, scale, floorAt);
      // Close the same share of the remaining gap that the eased swing would, so a change of mind
      // mid-step bends the path instead of jumping.
      const quick = moving ? 1 - 0.28 * gait.run : 1, e0 = smooth(before ** quick), e1 = smooth(foot.u ** quick), part = e1 >= 1 ? 1 : (e1 - e0) / Math.max(1e-4, 1 - e0);
      let mx = (spot.x - foot.x) * part, mz = (spot.z - foot.z) * part;
      const far = Math.hypot(mx, mz), most = (3 + 5.5 * speed) * dt * scale;
      if (far > most) { mx *= most / far; mz *= most / far; }
      foot.x += mx; foot.z += mz;
      foot.y += (spot.y - foot.y) * smooth(foot.u * 1.6);
      foot.yaw += wrap(spot.yaw - foot.yaw) * part;
      foot.slope += (spot.slope - foot.slope) * part;
      if (landed) {
        if (far > most) footing(foot, foot.x, foot.z, foot.yaw, scale, floorAt, gait.y);
        else { foot.y = spot.y; foot.slope = spot.slope; }
        foot.air = false; foot.u = 0; st.last = i; foot.struck = moving ? strike : 0;
      }
    }
    // The roll of the shoe: heel strike, flat, heel off over the ball, toe-off, toes up again.
    if (foot.air) {
      // The toes keep pointing for a moment after they leave the ground.
      const ease = 1 - smooth(foot.u / 0.62) + 0.35 * (1 - gait.run) * Math.sin(Math.PI * Math.min(1, foot.u / 0.36));
      foot.pitch = foot.fromPitch * ease + (moving ? strike : 0) * smooth((foot.u - 0.5) / 0.4);
      if (moving) foot.clear = clear; // and a foot stopped mid-swing keeps its height
      foot.height = foot.clear * Math.sin(Math.PI * foot.u ** 0.72);
    } else {
      foot.height = 0;
      const t = moving ? phase / S : 1;
      const heelOff = 0.62 - 0.2 * gait.run;
      const settle = foot.struck ? foot.struck * (1 - smooth(phase / (0.16 * S + 0.02))) : 0;
      if (moving && phase < S + 0.02) {
        // The heel comes up late in the stance, or sooner under a body already ahead of its foot.
        const behind = -((foot.x - gait.x) * st.dx + (foot.z - gait.z) * st.dz) / scale;
        const raise = clamp(Math.max((t - heelOff) / (1 - heelOff), (behind - 0.3) / 0.35), 0, 1);
        const target = raise > 0 ? -push * raise * raise : settle;
        foot.pitch = target;
      } else foot.pitch *= Math.exp(-14 * dt);
      if (foot.struck && phase > 0.2 * S) foot.struck = 0;
    }
  }

  for (let i = 0; i < 2; i++) {
    const foot = feet[i], f = out[i], sign = i ? 1 : -1;
    const dx = (foot.x - gait.x) / scale, dz = (foot.z - gait.z) / scale;
    // Roll about whichever end of the sole is on the ground.
    const a = Math.abs(foot.pitch), pivot = foot.pitch < 0 ? BALL : -HEEL;
    const along = -pivot * Math.cos(a) + (foot.pitch < 0 ? 1 : -1) * ANKLE_Y * Math.sin(a) + pivot;
    const above = Math.abs(pivot) * Math.sin(a) + ANKLE_Y * Math.cos(a);
    const cg = Math.cos(foot.slope), sg = Math.sin(foot.slope); // the roll happens on the slope, not on the level
    const back = along * cg - above * sg, up = along * sg + above * cg;
    const turn = wrap(foot.yaw - heading), cy = Math.cos(turn), sy = Math.sin(turn);
    f.x = dx * c + dz * s - sign * HIP_X - balance + back * sy;
    f.forward = dx * s - dz * c + back * cy;
    f.y = (foot.y - gait.y) / scale + up + foot.height;
    f.shoePitch = foot.pitch + foot.slope;
    f.toe = Math.min(1.05, Math.max(0, -foot.pitch)) * (foot.air ? 1 - smooth(foot.u / 0.35) : 1);
    f.shoeYaw = -turn;
    // A foot in the air holds the hips down only as it leaves the ground and as it lands.
    const slack = foot.air ? 1.1 * Math.max(gait.run, smooth((foot.u - 0.22) / 0.3)) * (1 - foot.u) : 0;
    f.hipLimit = f.y + Math.sqrt(Math.max(0, MAX_REACH ** 2 - f.x ** 2 - f.forward ** 2)) + slack;
  }
  return st;
}

/** The lower of a and b with the corner rounded over `k`; never above either. */
export function softMin(a, b, k) {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
