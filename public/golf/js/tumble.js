// A body off its feet: thirteen points (hips, shoulders, head, elbows, hands, knees, feet) held together by the bones, that
// fly, hit the ground and walls, fold where a person folds, come to rest and get up again. The game's own state (avatar.js
// knockStep, peds.js _fly) says where the body as a whole goes and when it stands; this hangs on to that point and is
// for drawing only. human-body.js runs it for the player and for people thrown near them; farther off, fallPose
// (impact-motion.js) draws a fall from a formula.
import { ANKLE_Y, HIP_X, HIP_Y, SHIN, THIGH } from './person-gait.js';
import { UPPER_ARM } from './person-shapes.js';

const SHOULDER_X = 0.19, SHOULDER_Y = 0.49, NECK_Y = 0.56, HEAD = 0.16, FOREARM = 0.27; // people.js
const HL = 0, HR = 1, SL = 2, SR = 3, HD = 4, EL = 5, ER = 6, AL = 7, AR = 8, KL = 9, KR = 10, FL = 11, FR = 12, N = 13;
const RADIUS = [0.12, 0.12, 0.1, 0.1, 0.115, 0.055, 0.055, 0.045, 0.045, 0.07, 0.07, 0.065, 0.065];
const LIGHT = [0.5, 0.5, 0.5, 0.5, 1, 2, 2, 3, 3, 1.2, 1.2, 2, 2]; // inverse weight
const STEP = 1 / 120, ROUNDS = 7, G = 9.81, GRIP = 0.62, BOUNCE = 0.18, LEASH = 0.3;
/** How far the hips lie behind the spot where someone on their back will stand: the feet are drawn in to it. */
export const SIT_BACK = 0.4;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (v) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const far3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);

// Bones: exact lengths. [a, b, length]
const BONES = [[HL, HR, 2 * HIP_X], [SL, SR, 2 * SHOULDER_X], [HL, SL, far3(SHOULDER_X - HIP_X, SHOULDER_Y, 0)], [HR, SR, far3(SHOULDER_X - HIP_X, SHOULDER_Y, 0)],
  [HL, SR, far3(SHOULDER_X + HIP_X, SHOULDER_Y, 0)], [HR, SL, far3(SHOULDER_X + HIP_X, SHOULDER_Y, 0)],
  [HD, SL, far3(SHOULDER_X, NECK_Y + HEAD - SHOULDER_Y, 0)], [HD, SR, far3(SHOULDER_X, NECK_Y + HEAD - SHOULDER_Y, 0)],
  [SL, EL, UPPER_ARM], [SR, ER, UPPER_ARM], [EL, AL, FOREARM], [ER, AR, FOREARM], [HL, KL, THIGH], [HR, KR, THIGH], [KL, FL, SHIN], [KR, FR, SHIN]];
// How close together parts may come: the neck, folded arms and knees, a knee to the chest, the legs beside each other.
const LEAST = [[HD, HL, 0.655], [HD, HR, 0.655], [SL, AL, 0.2], [SR, AR, 0.2], [HL, FL, 0.3], [HR, FR, 0.3], [KL, SL, 0.27], [KR, SR, 0.27],
  [KL, KR, 0.15], [FL, FR, 0.14], [HD, AL, 0.17], [HD, AR, 0.17], [KL, FR, 0.13], [KR, FL, 0.13]];
const MOST = [[KL, KR, 0.66], [FL, FR, 0.95]];
// What a falling person does with their arms and legs, in the trunk's own frame from the hips (right, up, ahead): arms up
// before the face, knees drawn up, one side ahead of the other.
const BRACE = { [EL]: [-0.3, 0.5, 0.24], [ER]: [0.33, 0.36, 0.2], [AL]: [-0.17, 0.68, 0.36], [AR]: [0.3, 0.42, 0.46],
  [KL]: [-0.14, -0.27, 0.31], [KR]: [0.13, -0.36, 0.2], [FL]: [-0.15, -0.58, 0.02], [FR]: [0.16, -0.76, 0.05] };

// ---------- turning ----------

const rotX = (v, a) => { const c = Math.cos(a), s = Math.sin(a), y = v[1] * c - v[2] * s; v[2] = v[1] * s + v[2] * c; v[1] = y; return v; };
const rotY = (v, a) => { const c = Math.cos(a), s = Math.sin(a), x = v[0] * c + v[2] * s; v[2] = -v[0] * s + v[2] * c; v[0] = x; return v; };
const rotZ = (v, a) => { const c = Math.cos(a), s = Math.sin(a), x = v[0] * c - v[1] * s; v[1] = v[0] * s + v[1] * c; v[0] = x; return v; };

/** Where a drawn pose (people.js) has the thirteen points, metres, for someone of size k standing at x, y, z. */
export function posePoints(p, heading, x, y, z, k = 1, out = new Float64Array(3 * N)) {
  const put = (i, v) => {
    rotX(rotY(v, p.bodyRy || 0), p.bodyRx); v[1] += HIP_Y + p.bodyY; rotY(v, -heading);
    out[3 * i] = x + v[0] * k; out[3 * i + 1] = y + v[1] * k; out[3 * i + 2] = z + v[2] * k;
  };
  const trunk = (v) => rotX(rotY(rotZ(v, p.roll || 0), p.torsoRy), p.torsoRx);
  const limb = (v, r, tw = 0) => rotX(rotZ(rotY(v, tw), r[1]), r[0]);
  put(HL, [-HIP_X, 0, 0]); put(HR, [HIP_X, 0, 0]);
  put(SL, trunk([-SHOULDER_X, SHOULDER_Y, 0])); put(SR, trunk([SHOULDER_X, SHOULDER_Y, 0]));
  const head = rotX(rotY(rotZ([0, HEAD, 0], p.headRoll || 0), p.headRy), p.headRx); head[1] += NECK_Y; put(HD, trunk(head));
  for (let s = 0; s < 2; s++) {
    const arm = s ? p.armR : p.armL, leg = s ? p.legR : p.legL, tw = (s ? p.twistR : p.twistL) || 0, lt = p.legTwist ? p.legTwist[s] : 0;
    const el = limb([0, -UPPER_ARM, 0], arm), ha = limb([0, -UPPER_ARM - FOREARM * Math.cos(s ? p.elbowR : p.elbowL), -FOREARM * Math.sin(s ? p.elbowR : p.elbowL)], arm, tw);
    for (const v of [el, ha]) { v[0] += s ? SHOULDER_X : -SHOULDER_X; v[1] += SHOULDER_Y; }
    put(EL + s, trunk(el)); put(AL + s, trunk(ha));
    const bend = s ? p.kneeR : p.kneeL, kn = limb([0, -THIGH, 0], leg), ft = limb([0, -THIGH - SHIN * Math.cos(bend), SHIN * Math.sin(bend)], leg, lt);
    for (const v of [kn, ft]) v[0] += s ? HIP_X : -HIP_X;
    put(KL + s, kn); put(FL + s, ft);
  }
  return out;
}

// ---------- the body ----------

/** A body leaving its feet, in the pose it had: `start` its points, `size` its scale. */
export function newTumble(start, size = 1) {
  return { x: Float64Array.from(start), v: new Float64Array(3 * N), was: new Float64Array(3 * N), before: new Float64Array(3 * N), floor: new Float64Array(N), hit: new Uint8Array(N), size, left: 0, still: 0, asleep: false,
    right: [1, 0, 0], up: [0, 1, 0], ahead: [0, 0, -1], yaw: 0, back: true, rise: 0, lie: null, contact: 0, twist: [0, 0, 0, 0], shift: [0, 0], legTwist: [0, 0], ankle: [0, 0] };
}

/**
 * Throw it: every point gets the body's velocity, and a turn about the middle, feet first when `sweep` is positive.
 * @param {number[]} v m/s @param {number} sweep rad/s about the axis across the way it goes
 */
export function throwTumble(b, [vx, vy, vz], sweep = 0, spin = 0) {
  const flat = Math.hypot(vx, vz), dx = flat > 0.05 ? vx / flat : 0, dz = flat > 0.05 ? vz / flat : 0, m = middle(b);
  for (let i = 0; i < N; i++) {
    const k = 3 * i, ry = b.x[k + 1] - m[1], along = (b.x[k] - m[0]) * dx + (b.x[k + 2] - m[2]) * dz, side = -(b.x[k] - m[0]) * dz + (b.x[k + 2] - m[2]) * dx;
    // What is low goes ahead and up, what is high is left behind.
    b.v[k] = vx - sweep * ry * dx - spin * side * -dz; b.v[k + 1] = vy + sweep * along; b.v[k + 2] = vz - sweep * ry * dz - spin * side * dx;
  }
  b.asleep = false; b.still = 0; b.rise = 0; b.lie = null;
}

/** The weighted mean of its points, or of their speeds. */
function middle(b, q = b.x) {
  let x = 0, y = 0, z = 0, m = 0;
  for (let i = 0; i < N; i++) { const w = 1 / LIGHT[i]; x += q[3 * i] * w; y += q[3 * i + 1] * w; z += q[3 * i + 2] * w; m += w; }
  return [x / m, y / m, z / m];
}

/** The trunk's own axes from the hips and shoulders. */
function axes(b) {
  const x = b.x, u = b.up, r = b.right, f = b.ahead;
  for (let c = 0; c < 3; c++) { const hl = x[3 * HL + c], hr = x[3 * HR + c], sl = x[3 * SL + c], sr = x[3 * SR + c]; u[c] = sl + sr - hl - hr; r[c] = hr - hl + sr - sl; }
  let l = far3(u[0], u[1], u[2]) || 1; u[0] /= l; u[1] /= l; u[2] /= l;
  const d = u[0] * r[0] + u[1] * r[1] + u[2] * r[2]; r[0] -= d * u[0]; r[1] -= d * u[1]; r[2] -= d * u[2];
  l = far3(r[0], r[1], r[2]) || 1; r[0] /= l; r[1] /= l; r[2] /= l;
  f[0] = u[1] * r[2] - u[2] * r[1]; f[1] = u[2] * r[0] - u[0] * r[2]; f[2] = u[0] * r[1] - u[1] * r[0];
}

/** Hold two points at a length (mode 0), at least that far apart (1) or at most (-1). */
function sticks(b, list, mode) {
  const x = b.x;
  for (let n = 0; n < list.length; n++) {
    const s = list[n], i = s[0], j = s[1], want = s[2] * b.size, a = 3 * i, c = 3 * j, dx = x[c] - x[a], dy = x[c + 1] - x[a + 1], dz = x[c + 2] - x[a + 2], q = dx * dx + dy * dy + dz * dz;
    if (mode > 0 ? q >= want * want : mode < 0 && q <= want * want) continue;
    const l = Math.sqrt(q) || 1e-6, wa = LIGHT[i], wb = LIGHT[j], k = (l - want) / l / (wa + wb);
    x[a] += dx * k * wa; x[a + 1] += dy * k * wa; x[a + 2] += dz * k * wa;
    x[c] -= dx * k * wb; x[c + 1] -= dy * k * wb; x[c + 2] -= dz * k * wb;
  }
}

/** Move point i by d along the unit vector n, and point j back by its share: never far at once, so that nothing snaps. */
function shove(b, i, j, n, d) {
  const x = b.x, w = LIGHT[i] + LIGHT[j], e = clamp(d, -0.006, 0.006), p = e * LIGHT[i] / w, q = e * LIGHT[j] / w, a = 3 * i, c = 3 * j;
  x[a] += n[0] * p; x[a + 1] += n[1] * p; x[a + 2] += n[2] * p; x[c] -= n[0] * q; x[c + 1] -= n[1] * q; x[c + 2] -= n[2] * q;
}
const along = (b, i, j, n) => (b.x[3 * i] - b.x[3 * j]) * n[0] + (b.x[3 * i + 1] - b.x[3 * j + 1]) * n[1] + (b.x[3 * i + 2] - b.x[3 * j + 2]) * n[2];

const _w = [0, 0, 0];
function joints(b) {
  const k = b.size, x = b.x, r = b.right, f = b.ahead;
  sticks(b, BONES, 0); sticks(b, LEAST, 1); sticks(b, MOST, -1);
  axes(b);
  for (let s = 0; s < 2; s++) {
    // Thighs and upper arms go only so far behind the trunk.
    let d = along(b, KL + s, HL + s, f) + 0.16 * k; if (d < 0) shove(b, KL + s, HL + s, f, -d * 0.6);
    d = along(b, EL + s, SL + s, f) + 0.19 * k; if (d < 0) shove(b, EL + s, SL + s, f, -d * 0.6);
    // A knee folds one way: the shin never goes ahead of the thigh's line, and hardly sideways.
    const h = 3 * (HL + s), n = 3 * (KL + s), tx = x[n] - x[h], ty = x[n + 1] - x[h + 1], tz = x[n + 2] - x[h + 2];
    _w[0] = r[1] * tz - r[2] * ty; _w[1] = r[2] * tx - r[0] * tz; _w[2] = r[0] * ty - r[1] * tx;
    const l = far3(_w[0], _w[1], _w[2]);
    if (l > 0.15 * k) {
      _w[0] /= l; _w[1] /= l; _w[2] /= l;
      d = along(b, FL + s, KL + s, _w); if (d > 0) shove(b, FL + s, KL + s, _w, -d * 0.7);
      d = along(b, FL + s, KL + s, r); const m = 0.14 * k; if (d > m || d < -m) shove(b, FL + s, KL + s, r, ((d > 0 ? m : -m) - d) * 0.6);
    }
    // Elbows and hands stay out of the chest.
    for (let i = EL + s; i <= AR; i += 2) {
      const up = along(b, i, HL + s, b.up); if (up < 0 || up > 0.5 * k) continue;
      const fore = along(b, i, HL + s, f), deep = 0.15 * k - Math.abs(fore);
      if (deep > 0 && (s ? 1 : -1) * along(b, i, HL + s, r) < 0.1 * k) shove(b, i, SL + s, f, fore < 0 ? -0.5 * deep : 0.5 * deep);
    }
  }
}

/**
 * How far a foot is stretched at the ankle, radians: level under a leg that stands on it, slack in one that lies.
 * foot.toe is how steeply the toes then point up (+) or into the ground (-).
 */
const foot = { turn: 0, toe: 0 };
function ankle(b, s) {
  const f = 3 * (FL + s), n = 3 * (KL + s), r = b.right, l = SHIN * b.size, sx = (b.x[f] - b.x[n]) / l, sy = (b.x[f + 1] - b.x[n + 1]) / l, sz = (b.x[f + 2] - b.x[n + 2]) / l;
  const toe = r[2] * sx - r[0] * sz; // up or down, square to the shin
  foot.turn = mix(0.7, clamp(Math.atan2(toe, Math.max(0.05, -sy)), -0.55, 0.7), smooth((-sy - 0.3) / 0.35));
  foot.toe = toe * Math.cos(foot.turn) + sy * Math.sin(foot.turn);
  return foot;
}

function clearance(b, i) {
  return (i < FL ? RADIUS[i] : ANKLE_Y - 0.007 + 0.13 * Math.max(0, -ankle(b, i - FL).toe)) * b.size;
}

/** Keep every point above the floor under it; `was` is where it stood before this step. */
function ground(b, grip) {
  const x = b.x, w = b.was;
  for (let i = 0; i < N; i++) {
    const k = 3 * i, low = b.floor[i] + clearance(b, i) - x[k + 1];
    if (low <= 0) continue;
    x[k + 1] += low; b.hit[i] = 1;
    const dx = x[k] - w[k], dz = x[k + 2] - w[k + 2], d = Math.sqrt(dx * dx + dz * dz), keep = d > 1e-9 ? Math.max(0, 1 - (i >= FL ? 0.6 : 1) * grip * low / d) : 0;
    x[k] = w[k] + dx * keep; x[k + 2] = w[k + 2] + dz * keep;
  }
}

/**
 * One drawn frame.
 * @param {object} b newTumble @param {object} a the state it hangs on to: {x, z, vx, vz, onGround, rise, heading}
 * @param {{floorAt?: Function, blocked?: Function}} world avatar.js Env @param {number} dt
 */
export function stepTumble(b, a, world, dt) {
  const x = b.x, v = b.v, k = b.size;
  if (a.rise > 0) { getUp(b, a, world, dt); return; }
  if (b.asleep) return;
  for (let i = 0; i < N; i++) b.floor[i] = floorUnder(b, i, world, a.y);
  b.left = Math.min(0.1, b.left + dt);
  let fast = 0;
  b.before.set(x);
  while (b.left >= STEP) {
    b.left -= STEP;
    axes(b);
    const lying = b.hit[HL] || b.hit[HR] || b.hit[SL] || b.hit[SR], tone = lying ? 0 : 46, ease = lying ? 1.2 : 2.2;
    // Hang on to the point the game moves, loosely: the middle of the body may topple about LEASH metres round it. On its
    // back that point lies towards the feet, so that they can be drawn in under it.
    const flat = Math.hypot(b.up[0], b.up[2]) || 1, onBack = lying ? clamp(2 * b.ahead[1], 0, 1) * SIT_BACK * k : 0, c = middle(b, x), w = middle(b, v);
    const cvx = w[0], cvy = w[1], cvz = w[2], gx = a.x + onBack * b.up[0] / flat - c[0], gz = a.z + onBack * b.up[2] / flat - c[2], far = Math.hypot(gx, gz);
    const over = far > LEASH * k ? 40 * Math.min(0.6, far - LEASH * k) / far : 0, going = clamp(Math.hypot(a.vx, a.vz) / 2, 0, 1) * 4;
    const ax = over * gx + going * (a.vx - cvx) - (over ? 2 * cvx * (1 - going / 4) : 0), az = over * gz + going * (a.vz - cvz) - (over ? 2 * cvz * (1 - going / 4) : 0);
    let rx = 0, ry = 0, rz = 0;
    for (let i = 0; i < N; i++) {
      const c = 3 * i, t = BRACE[i];
      b.was[c] = x[c]; b.was[c + 1] = x[c + 1]; b.was[c + 2] = x[c + 2]; b.hit[i] = 0;
      let fx = ax, fy = -G, fz = az;
      if (t) {
        const q = _d;
        for (let d = 0; d < 3; d++) q[d] = tone * ((x[3 * HL + d] + x[3 * HR + d]) / 2 + k * (t[0] * b.right[d] + t[1] * b.up[d] + t[2] * b.ahead[d]) - x[c + d]);
        q[0] -= ease * (v[c] - cvx); q[1] -= ease * (v[c + 1] - cvy); q[2] -= ease * (v[c + 2] - cvz);
        fx += q[0]; fy += q[1]; fz += q[2]; rx -= q[0] / LIGHT[i]; ry -= q[1] / LIGHT[i]; rz -= q[2] / LIGHT[i];
      }
      v[c] += fx * STEP; v[c + 1] += fy * STEP; v[c + 2] += fz * STEP;
    }
    for (let i = HL; i <= SR; i++) { const c = 3 * i, w = STEP / 8; v[c] += rx * w; v[c + 1] += ry * w; v[c + 2] += rz * w; } // and what the trunk feels of it
    for (let i = 0; i < 3 * N; i++) x[i] += v[i] * STEP;
    for (let n = 0; n < ROUNDS; n++) { joints(b); ground(b, GRIP); }
    fast = 0;
    for (let i = 0; i < N; i++) {
      const c = 3 * i, down = v[c + 1];
      for (let d = 0; d < 3; d++) v[c + d] = clamp((x[c + d] - b.was[c + d]) / STEP, -30, 30) * (lying ? 1 - 1.4 * STEP : 1);
      if (b.hit[i] && down < -1.4) { v[c + 1] = Math.max(v[c + 1], -BOUNCE * down); b.contact = Math.max(b.contact, -down); }
      fast = Math.max(fast, far3(v[c], v[c + 1], v[c + 2]));
    }
  }
  if (world.blocked) walls(b, world);
  b.still = fast < 0.16 && a.onGround && Math.hypot(a.vx, a.vz) < 0.05 ? b.still + dt : 0;
  if (b.still > 0.35) { b.asleep = true; v.fill(0); }
}

function floorUnder(b, i, world, y) {
  const h = world.floorAt ? world.floorAt(b.x[3 * i], b.x[3 * i + 2], b.x[3 * i + 1]) : y;
  return Number.isFinite(h) ? h : y;
}

/** What would go into a wall this frame stays where it was; what began in one is let out. */
function walls(b, world) {
  const x = b.x, w = b.before;
  for (let i = 0; i < N; i++) {
    const c = 3 * i;
    if (x[c] === w[c] && x[c + 2] === w[c + 2] || !world.blocked(x[c], x[c + 2], 0.05, x[c + 1]) || world.blocked(w[c], w[c + 2], 0.05, w[c + 1])) continue;
    x[c] = w[c]; x[c + 2] = w[c + 2]; b.v[c] = b.v[c + 2] = 0;
  }
}

// ---------- getting up ----------

const put = (q, i, side, up, ahead) => { q[3 * i] = side; q[3 * i + 1] = up; q[3 * i + 2] = ahead; };
/** Hips at (up, ahead) with the trunk leaning `lean` rad back (negative: forward); shoulders and head follow. */
function trunkAt(q, up, ahead, lean, nod = 0) {
  const c = Math.cos(lean), s = Math.sin(lean);
  put(q, HL, -HIP_X, up, ahead); put(q, HR, HIP_X, up, ahead);
  put(q, SL, -SHOULDER_X, up + SHOULDER_Y * c, ahead - SHOULDER_Y * s); put(q, SR, SHOULDER_X, up + SHOULDER_Y * c, ahead - SHOULDER_Y * s);
  put(q, HD, 0, up + NECK_Y * c + HEAD * Math.cos(lean + nod), ahead - NECK_Y * s - HEAD * Math.sin(lean + nod));
}
/** The middle joint of a limb from i to k with bones l1, l2, bent towards (up, ahead). */
function bend(q, i, j, k, l1, l2, bu, ba, out = 0) {
  const a = 3 * i, c = 3 * k, dx = q[c] - q[a], dy = q[c + 1] - q[a + 1], dz = q[c + 2] - q[a + 2], l = Math.max(1e-6, Math.hypot(dx, dy, dz)), far = Math.min(l, 0.995 * (l1 + l2));
  const t = (l1 * l1 - l2 * l2 + far * far) / (2 * far), h = Math.sqrt(Math.max(0, l1 * l1 - t * t));
  let nx = out, ny = bu, nz = ba; const d = (nx * dx + ny * dy + nz * dz) / (l * l); nx -= d * dx; ny -= d * dy; nz -= d * dz;
  const m = Math.hypot(nx, ny, nz) || 1;
  put(q, j, q[a] + dx / l * t + nx / m * h, q[a + 1] + dy / l * t + ny / m * h, q[a + 2] + dz / l * t + nz / m * h);
}
const arc = (from, to, u, lift) => [mix(from[0], to[0], u), mix(from[1], to[1], u) + lift * Math.sin(Math.PI * u)];

/** The thirteen points of someone getting up, r 0..1, in their own frame: right, up, ahead of where they will stand. */
function risePoints(q, r, back) {
  const stand = smooth((r - 0.58) / 0.42);
  if (back) {
    // Sit up with the heels drawn in and a hand behind, roll forward over the feet, stand.
    const sit = smooth(r / 0.36), over = smooth((r - 0.3) / 0.34), hip = mix(mix(0.12, 0.44, over), HIP_Y - 0.01, stand), ahead = mix(mix(-SIT_BACK, -0.1, over), 0, stand);
    trunkAt(q, hip, ahead, mix(mix(mix(1.5, 0.3, sit), -0.85, over), 0, stand), mix(-0.5 * sit, 0, stand) + 0.35 * over * (1 - stand));
    for (let s = 0; s < 2; s++) {
      const sd = s ? 1 : -1, heel = mix(0.42, s ? 0.05 : 0, smooth((r - (s ? 0.02 : 0.08)) / 0.26));
      put(q, FL + s, sd * mix(0.13, HIP_X, stand), ANKLE_Y, mix(heel, 0, stand));
      const push = s ? smooth((r - 0.34) / 0.2) : smooth((r - 0.46) / 0.16), rest = [0.04, mix(-0.55, -SIT_BACK - 0.27, sit)], knee = arc(rest, [mix(0.5, 0.5, stand), mix(0.16, 0.05, stand)], push, 0.06);
      put(q, AL + s, sd * mix(mix(0.3, 0.17, push), 0.24, stand), mix(knee[0], HIP_Y - 0.07, stand), mix(knee[1], 0.03, stand));
    }
  } else {
    // Press up on both hands, bring the right foot under, then the left, stand.
    const press = smooth(r / 0.32), kneel = smooth((r - 0.26) / 0.34), hip = mix(mix(mix(0.12, 0.3, press), 0.5, kneel), HIP_Y - 0.01, stand);
    trunkAt(q, hip, mix(mix(0, -0.06, kneel), 0, stand), mix(mix(mix(-1.52, -1.12, press), -0.8, kneel), 0, stand), mix(0.45 * press, 0.2, kneel) * (1 - stand));
    for (let s = 0; s < 2; s++) {
      const sd = s ? 1 : -1, step = s ? smooth((r - 0.26) / 0.26) : smooth((r - 0.56) / 0.26), foot = arc([0.12, mix(-0.8, -0.6, press)], [ANKLE_Y, 0], step, 0.05);
      put(q, FL + s, sd * mix(0.14, HIP_X, stand), foot[0], foot[1]);
      const off = s ? smooth((r - 0.4) / 0.24) : smooth((r - 0.48) / 0.22), hand = arc([0.045, 0.46], [0.52, 0.17], off, 0.03);
      put(q, AL + s, sd * mix(mix(0.3, 0.17, off), 0.24, stand), mix(hand[0], HIP_Y - 0.07, stand), mix(hand[1], 0.03, stand));
    }
  }
  for (let s = 0; s < 2; s++) {
    bend(q, HL + s, KL + s, FL + s, THIGH, SHIN, back ? 0.8 : 0.1 * r, back ? 1 : r < 0.2 ? 0.02 : 1, 0);
    bend(q, SL + s, EL + s, AL + s, UPPER_ARM, FOREARM, 0, -1, s ? 0.5 : -0.5);
  }
  return q;
}

const _q = new Float64Array(3 * N);
function getUp(b, a, world, dt) {
  if (!b.lie) { axes(b); face(b); b.lie = { yaw: b.yaw, back: b.back }; b.rise = 0; b.asleep = false; }
  const r = clamp(a.rise, 0, 1), q = risePoints(_q, r, b.back), c = Math.cos(b.yaw), s = Math.sin(b.yaw), k = b.size;
  const pull = r >= 1 ? 1 : mix(1 - Math.exp(-(4 + 26 * smooth(r / 0.5)) * dt), 1, smooth((r - 0.9) / 0.1));
  const over = r < 1 ? smooth(r / 0.12) : 1;
  b.was.set(b.x);
  for (let i = 0; i < N; i++) {
    const n = 3 * i, x = a.x + k * (q[n] * c + q[n + 2] * s), z = a.z + k * (q[n] * s - q[n + 2] * c);
    b.floor[i] = floorUnder(b, i, world, a.y);
    const base = i >= FL || q[n + 1] < 0.2 ? mix(a.y, b.floor[i], clamp(1.4 - 2 * q[n + 1], 0, 1)) : a.y;
    b.x[n] += (x - b.x[n]) * pull * over; b.x[n + 1] += (base + k * q[n + 1] - b.x[n + 1]) * pull * over; b.x[n + 2] += (z - b.x[n + 2]) * pull * over;
  }
  for (let n = 0; n < 5; n++) { joints(b); ground(b, 0); }
  b.v.fill(0);
}

/** Which way they will face getting up, and whether they lie on their back. */
function face(b) {
  b.back = b.ahead[1] >= 0;
  const s = b.back ? -1 : 1, flat = Math.hypot(b.up[0], b.up[2]);
  b.yaw = flat > 0.3 ? Math.atan2(s * b.up[0], -s * b.up[2]) : Math.atan2(b.ahead[0], -b.ahead[2]);
}

// ---------- drawing it ----------

const local = (b, i, j, o) => { for (let c = 0, d = [b.x[3 * i] - b.x[3 * j], b.x[3 * i + 1] - b.x[3 * j + 1], b.x[3 * i + 2] - b.x[3 * j + 2]]; c < 3; c++) { const n = c === 0 ? b.right : c === 1 ? b.up : b.ahead; o[c] = (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]) * (c === 2 ? -1 : 1); } return o; };
const _d = [0, 0, 0], _e = [0, 0, 0];

/**
 * The pose (people.js) that draws the body, for someone standing at x, y, z.
 * @returns {number} the heading to draw it at; p.shift is how far to move it across the ground
 */
export function tumblePose(b, p, x, y, z) {
  axes(b);
  const u = b.up, f = b.ahead, k = b.size, sn = Math.sqrt(u[0] * u[0] + u[2] * u[2]), lean = Math.atan2(sn, u[1]);
  let heading, rx, ry;
  if (sn < 1e-4) { rx = u[1] > 0 ? 0 : Math.PI; ry = 0; heading = u[1] > 0 ? Math.atan2(f[0], -f[2]) : Math.atan2(-f[0], f[2]); } else {
    const s = f[1] >= 0 ? 1 : -1;
    rx = s * lean; heading = Math.atan2(-s * u[0], s * u[2]); ry = Math.atan2(s * b.right[1] / sn, s * f[1] / sn);
  }
  p.bodyRx = rx; p.bodyRy = ry;
  p.torsoRx = p.torsoRy = p.roll = 0;
  p.bodyY = ((b.x[3 * HL + 1] + b.x[3 * HR + 1]) / 2 - y) / k - HIP_Y;
  p.shift = b.shift; p.legTwist = b.legTwist; p.ankle = b.ankle;
  p.shift[0] = (b.x[3 * HL] + b.x[3 * HR]) / 2 - x; p.shift[1] = (b.x[3 * HL + 2] + b.x[3 * HR + 2]) / 2 - z;
  for (let s = 0; s < 2; s++) {
    limbAngles(b, local(b, EL + s, SL + s, _d), local(b, AL + s, EL + s, _e), s ? p.armR : p.armL, s, -1);
    if (s) { p.elbowR = _e[0]; p.twistR = _e[1]; } else { p.elbowL = _e[0]; p.twistL = _e[1]; }
    limbAngles(b, local(b, KL + s, HL + s, _d), local(b, FL + s, KL + s, _e), s ? p.legR : p.legL, 2 + s, 1);
    if (s) p.kneeR = _e[0]; else p.kneeL = _e[0];
    p.legTwist[s] = _e[1]; p.ankle[s] = -ankle(b, s).turn;
  }
  // The head from where it is over the shoulders, turned aside when the face is towards the ground.
  local(b, HD, SL, _d); local(b, HD, SR, _e);
  const hx = (_d[0] + _e[0]) / 2, hy = (_d[1] + _e[1]) / 2 + SHOULDER_Y * k - NECK_Y * k, hz = (_d[2] + _e[2]) / 2;
  p.headRx = Math.atan2(hz, Math.max(0.02, hy)); p.headRoll = Math.asin(clamp(-hx / (HEAD * k), -0.6, 0.6));
  p.headRy = 1.05 * smooth(-1.5 * f[1]) * (b.right[1] > 0 ? -1 : 1) * (1 - smooth(b.rise));
  return heading;
}

/** Upper bone `d` and lower bone `o` in the trunk's frame to people.js angles; o becomes [bend, twist]. */
function limbAngles(b, d, o, out, n, fold) {
  const l = Math.hypot(...d) || 1, roll = Math.asin(clamp(d[0] / l, -1, 1)), pitch = Math.atan2(-d[2], -d[1]);
  out[0] = pitch; out[1] = roll;
  rotZ(rotX(o, -pitch), -roll);
  const m = Math.hypot(...o) || 1, e = Math.acos(clamp(-o[1] / m, -1, 1)), tw = e > 0.12 ? Math.atan2(fold * o[0], fold * o[2]) : b.twist[n];
  b.twist[n] = tw;
  o[0] = e; o[1] = tw;
}
