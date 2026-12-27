// How a hand-flown aircraft moves through the air: weight, lift, drag and thrust on one airframe with its own attitude,
// so it can stall, loop, roll and glide. There is one model and two ways to steer it. Simple: the stick asks for a turn
// and a climb or descent, and the pilot in the machine finds the bank, the pull and the power, never stalls and rounds
// out above the ground. Full: the stick is the elevator and ailerons, the lever stays where it is put, and nothing is
// caught. Pure: no three.js, no DOM, no clock. airshow-pilot.js calls it, river-air.js gives it the ground.
//
// The attitude is kept as a quaternion (nose -z, right wing +x, up +y) with the speed as a vector beside it; heading,
// pitch, bank, speed and climb are written back to the flight state after every step, where the rest of the game reads
// them. Whoever changes those from outside (a new start, a line-up) simply finds the airframe rebuilt from them.
const G = 9.81;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ease = (v, to, rate, dt) => to + (v - to) * Math.exp(-rate * dt);
const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/**
 * What tells the types apart. stall: slowest it flies with the wings level (m/s); top: level at full power (m/s);
 * pull: the most g; roll: radians a second at full stick; lag: seconds it takes to answer; push: full thrust over
 * weight; glide: metres forward for each metre down with the engine out; alpha: the angle at which the wing lets go;
 * lean: bank of a simple turn held for a moment; drop: how sharply a wing falls away in a stall.
 */
export const AIR = Object.freeze({
  sky: Object.freeze({ stall: 24, top: 70, pull: 4.4, roll: 2.1, lag: 0.13, push: 0.54, glide: 10, alpha: 0.29, lean: 1.18, drop: 0.5 }),
  twin: Object.freeze({ stall: 41, top: 122, pull: 3.2, roll: 1.05, lag: 0.34, push: 0.5, glide: 15, alpha: 0.25, lean: 1.1, drop: 0.7 }),
  jumbo: Object.freeze({ stall: 38, top: 112, pull: 2.8, roll: 0.72, lag: 0.55, push: 0.46, glide: 15, alpha: 0.24, lean: 1.0, drop: 0.5 }),
  falcon: Object.freeze({ stall: 43, top: 190, pull: 8, roll: 4.4, lag: 0.09, push: 1.3, glide: 8, alpha: 0.4, lean: 1.38, drop: 0.3 }),
  cargo: Object.freeze({ stall: 32, top: 96, pull: 3.4, roll: 1.2, lag: 0.38, push: 0.54, glide: 12, alpha: 0.27, lean: 1.12, drop: 0.6 }),
  wing: Object.freeze({ stall: 40, top: 128, pull: 3.3, roll: 1.15, lag: 0.3, push: 0.5, glide: 19, alpha: 0.22, lean: 1.12, drop: 0.9 }),
  dart: Object.freeze({ stall: 57, top: 250, pull: 5.5, roll: 2.7, lag: 0.2, push: 1.5, glide: 7, alpha: 0.32, lean: 1.34, drop: 1 }),
});

/** Cruise power, where the lever rests in simple flight. */
export const CRUISE_POWER = 0.75;
const made = new Map();
/** The numbers of a type with its drag and thrust worked out so that cruise, top speed and glide come out as listed. */
export function airOf(spec) {
  let a = made.get(spec.id);
  if (a?.cruise === spec.speed) return a;
  const t = AIR[spec.id] ?? { ...AIR.sky, stall: spec.speed * 0.48, top: spec.speed * 1.4 };
  const cruise = spec.speed, share = t.push > 1 ? 0.06 : 0.2, cd0 = 0.5 / (t.glide * Math.sqrt(share)), k = cd0 * share, up = t.top / cruise;
  const fade = clamp(1 - (cd0 * up * up + k / (up * up)) / t.push, 0.05, 0.95); // thrust lost by top speed
  const need = (cd0 + k) / (t.push * (1 - fade / (up * up)));
  a = { ...t, cruise, cd0, k, fade, curve: Math.log(clamp(need, 0.02, 0.98)) / Math.log(CRUISE_POWER), climb: spec.climb };
  made.set(spec.id, a);
  return a;
}
/** Thrust over weight at lever `p` and speed `v`. */
export const thrustOf = (a, p, v) => a.push * Math.pow(clamp(p, 0, 1), a.curve) * Math.max(0, 1 - a.fade * (v / a.top) ** 2);
/** Lift of the wing against its best, by angle over the stalling angle: straight, rounded off, then falling away. */
export function wingLift(r) {
  const s = Math.abs(r);
  const c = s < 0.8 ? s : s < 1.1 ? 0.8 + 0.2 * Math.sin(((s - 0.8) / 0.3) * (Math.PI / 2)) : Math.max(0.42, 1 - 1.1 * (s - 1.1));
  return r < 0 ? -c : c;
}

// ---------- attitude ----------

function fromAngles(q, heading, pitch, bank) {
  // Ry(-heading) * Rx(pitch) * Rz(-bank), the order aircraft-motion.js draws it in
  const cy = Math.cos(heading / 2), sy = -Math.sin(heading / 2), cx = Math.cos(pitch / 2), sx = Math.sin(pitch / 2), cz = Math.cos(bank / 2), sz = -Math.sin(bank / 2);
  q[0] = cy * sx * cz + sy * cx * sz;
  q[1] = sy * cx * cz - cy * sx * sz;
  q[2] = cy * cx * sz - sy * sx * cz;
  q[3] = cy * cx * cz + sy * sx * sz;
  return q;
}
/** Turn q by small body angles: pitch up, yaw right, roll right. */
function spin(q, pitch, yaw, roll) {
  const [x, y, z, w] = q, a = pitch / 2, b = -yaw / 2, c = -roll / 2;
  q[0] = x + w * a + y * c - z * b;
  q[1] = y + w * b + z * a - x * c;
  q[2] = z + w * c + x * b - y * a;
  q[3] = w - x * a - y * b - z * c;
  const n = 1 / Math.hypot(q[0], q[1], q[2], q[3]);
  q[0] *= n; q[1] *= n; q[2] *= n; q[3] *= n;
}
const R = [1, 0, 0], U = [0, 1, 0], F = [0, 0, -1];
function axes([x, y, z, w]) {
  R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y + w * z); R[2] = 2 * (x * z - w * y);
  U[0] = 2 * (x * y - w * z); U[1] = 1 - 2 * (x * x + z * z); U[2] = 2 * (y * z + w * x);
  F[0] = -2 * (x * z + w * y); F[1] = -2 * (y * z - w * x); F[2] = -(1 - 2 * (x * x + y * y));
}

/** The aircraft's own directions in the world: [right, up, nose], good until the next call. */
export function axesOf(q) { axes(q); return [R, U, F]; }

/** The airframe behind a flight state, rebuilt when somebody else has moved it since the last step. */
export function airframe(f) {
  const a = f.air;
  if (a && a.heading === f.heading && a.pitch === f.pitch && a.bank === f.bank && a.speed === f.speed && a.climb === f.climb) return a;
  const climb = clamp(f.climb ?? 0, -0.98 * Math.max(1, f.speed), 0.98 * Math.max(1, f.speed)), flat = Math.sqrt(Math.max(0, f.speed ** 2 - climb * climb));
  return (f.air = { q: fromAngles([0, 0, 0, 1], f.heading, f.pitch ?? 0, f.bank ?? 0), v: [Math.sin(f.heading) * flat, climb, -Math.cos(f.heading) * flat],
    p: 0, r: 0, w: 0, load: 1, alpha: 0, stall: 0, slip: 0, hold: null, floor: 0, held: 0, flaps: 0, wing: 1, t: 0 });
}
function writeBack(f, a) {
  axes(a.q);
  f.speed = a.speed = Math.hypot(a.v[0], a.v[1], a.v[2]);
  f.climb = a.climb = a.v[1];
  f.heading = a.heading = Math.atan2(F[0], -F[2]);
  f.pitch = a.pitch = Math.asin(clamp(F[1], -1, 1));
  f.bank = a.bank = Math.atan2(-R[1], U[1]);
  f.load = a.load;
  f.stall = a.stall;
}

/** A knock: `slow` of the speed goes, it rolls by `roll` (radians a second), and with `up` it leaves the ground at that speed. */
export function knock(f, { slow = 0, roll = 0, up = null } = {}) {
  const a = airframe(f);
  for (let k = 0; k < 3; k++) a.v[k] *= 1 - slow;
  a.p += roll;
  a.hold = null;
  if (up !== null) { a.v[1] = up; f.altitude += 0.05; if (f.y != null) f.y += 0.05; }
  writeBack(f, a);
}

/**
 * What the pilot wants, from the game's intent. `back`: climb by pulling back (comfort setting) instead of pushing up.
 * The touch pedals say Up and Down and a pad's triggers work the lever in full flight, so those never turn over.
 */
export function flightStick(i, { full = false, back = false } = {}) {
  const pad = i.device === 'pad', trigger = (i.throttle || 0) - (i.brake || 0);
  const steer = clamp(i.strafe || i.dpadSteer || 0, -1, 1), nose = (i.forward || 0) * (back ? -1 : 1);
  return { steer, lift: clamp(nose + (full && pad ? 0 : trigger), -1, 1), rudder: clamp(i.roll || 0, -1, 1), lever: full && pad ? trigger : 0, boost: !!i.run, slow: !!(i.jumpHeld || i.handbrake) };
}

/** Nothing is broken: engine 1 (0 dead), pull: a wing that drags to one side -1..1, lift: share of the wings left. */
const SOUND_AIRFRAME = Object.freeze({ engine: 1, pull: 0, lift: 1 });

/**
 * One step through the air. s: flightStick(), in simple flight with bank, climb or power set where something else than
 * the hands decides them (the approach assist); env: {full, groundAt(x, z, y), hurt, ceiling, lean: bank of a simple turn}. The place is f.x, f.z and,
 * where the ground is known, f.y (metres above sea level under the wheels) with f.altitude measured from the ground
 * below; without a ground f.altitude alone counts. Heights never go below the ground: the caller decides what
 * arriving there means (airport-ground-roll.js classifyArrival).
 */
export function airStep(f, dt, s, env = {}) {
  const t = airOf(f.spec), a = airframe(f), full = !!env.full, hurt = env.hurt ?? SOUND_AIRFRAME;
  const n = Math.max(1, Math.ceil(dt * 90 - 1e-9)), h = dt / n;
  // the lever: it stays where a full-control pilot leaves it; in simple flight it goes with the climb and comes back
  const alt = f.altitude, slowest = t.stall * (1 - 0.12 * a.flaps), v0 = f.speed;
  if (full) f.lever = clamp((f.lever ?? CRUISE_POWER) + (s.boost ? 0.7 : 0) * dt - (s.slow ? 0.7 : 0) * dt + 0.7 * s.lever * dt, 0, 1);
  else f.lever = s.power ?? (s.boost ? 1 : s.slow ? (v0 < slowest * 1.36 && alt > 22 && s.lift > -0.3 ? 0.6 : 0.06) : clamp(CRUISE_POWER + (s.lift > 0 ? 0.25 : 0.3) * s.lift + (0.05 / t.push) * Math.max(0, a.load - 1), 0, 1));
  f.power = ease(f.power ?? CRUISE_POWER, f.lever, full ? 3.6 : 3, dt);
  const power = hurt.engine > 0 ? f.power * hurt.engine : 0;
  a.flaps = ease(a.flaps, (s.slow || (!full && alt < 60 && s.lift < 0.3)) && v0 < t.cruise * 0.9 ? 1 : 0, 1.4, dt);
  const brake = s.slow && (!full || f.lever < 0.05) ? 1 : 0;
  a.t += dt;
  a.held = Math.abs(s.steer) > 0.9 ? Math.min(1, a.held + dt / 1.1) : Math.max(0, a.held - dt * 3); // a tap leans it a little, a hold all the way
  for (let step = 0; step < n; step++) {
    axes(a.q);
    const v = a.v, speed = Math.max(3, Math.hypot(v[0], v[1], v[2])), vs = t.stall * (1 - 0.12 * a.flaps) / Math.sqrt(hurt.lift);
    const vf = v[0] * F[0] + v[1] * F[1] + v[2] * F[2], vu = v[0] * U[0] + v[1] * U[1] + v[2] * U[2], vr = v[0] * R[0] + v[1] * R[1] + v[2] * R[2];
    const alpha = Math.atan2(-vu, Math.max(0.1, vf)), slip = vr / speed, lifting = (speed / vs) ** 2, ratio = alpha / t.alpha;
    const load = clamp(lifting * wingLift(ratio), -t.pull * 0.6, t.pull * 1.05);
    const bank = Math.atan2(-R[1], U[1]), level = R[1] * R[1] < 0.9999 ? U[1] : 0, path = G / speed;
    const grip = clamp((speed / (1.15 * t.stall)) ** 2, 0.12, 1); // how much air the controls have to work with
    // ---- what the hands do about it ----
    let roll, pull;
    if (full) {
      roll = s.steer * t.roll * grip;
      if (Math.abs(s.steer) < 0.05 && Math.abs(bank) < 0.16) roll = -bank * 1.6; // nearly level: it settles there by itself
      const most = Math.min(t.pull, 1.2 * lifting); // slow enough, a full pull takes the wing past its stall
      pull = s.lift > 0 ? s.lift * most * path : s.lift * t.pull * 0.5 * path * grip;
      if (Math.abs(bank) < 0.62 && U[1] > 0) pull += path * (R[1] * R[1]) / Math.max(0.5, U[1]); // holds the nose through a shallow turn
    } else {
      const spare = 0.86 * lifting, most = spare > 1.03 ? Math.acos(1 / Math.min(12, spare)) : 0.1;
      let lean = Math.min(env.lean ?? t.lean * (0.66 + 0.34 * a.held), most);
      if (alt < 45) lean = Math.min(lean, 0.8 * Math.asin(Math.min(1, (f.spec.height * (f.spec.prop ? 1.3 : 0.7) + alt) / (f.spec.span * 0.5)))); // the wingtips stay off the ground
      const off = clamp(s.bank ?? s.steer * lean, -lean, lean) - bank, turn = Math.atan2(Math.sin(off), Math.cos(off));
      roll = clamp(turn * (3.6 / (1 + 3 * t.lag)), -t.roll * 0.85 * grip, t.roll * 0.85 * grip);
      let want = s.lift > 0 ? s.lift * t.climb * 1.2 : s.lift * Math.min(t.climb * 1.4, speed * 0.5);
      if (s.climb !== undefined) { want = s.climb; a.hold = null; } else if (Math.abs(s.lift) < 0.05) { // let go: it keeps the height it had, and clear of the ground
        if (a.hold === null && Math.abs(v[1]) < 1.5) { a.hold = f.y ?? alt; a.floor = clamp(alt, 2.5, 10); }
        if (a.hold !== null && f.y != null && alt < a.floor && hurt.engine > 0.3 && !s.slow) a.hold = Math.max(a.hold, f.y - alt + a.floor); // the ground comes up: so does it
        want = a.hold === null ? 0 : clamp((a.hold - (f.y ?? alt)) * 0.8, -4, 4);
      } else a.hold = null;
      const least = alt < 9 ? 1.06 : s.lift > 0.05 ? 1.14 : 1.3; // too slow: the nose goes down before the wing lets go
      want = Math.min(want, (speed - least * vs) * 1.3);
      if (alt < 90) want = Math.max(want, -(0.9 + (alt * 0.34) / (1 + 1.2 * t.lag))); // rounds out
      const upright = level > 0.06;
      const n0 = upright ? (Math.sqrt(Math.max(0, 1 - (v[1] / speed) ** 2)) + ((want - v[1]) * 1.7) / G / (1 + t.lag)) / Math.max(0.12, level) : 0.4;
      const ask = (t.alpha * clamp(n0, 0, Math.min(t.pull * 0.85, 0.9 * lifting))) / lifting;
      pull = clamp((ask - alpha) * (5 / (1 + 2 * t.lag)) + path * (load - U[1]), -t.pull * path, t.pull * 1.3 * path);
    }
    // past the stall the nose falls, a wing drops, and the controls go soft until it flies again
    const over = Math.max(0, Math.abs(ratio) - 1.04), gone = Math.min(1, over * 2.4);
    if (gone > 0) {
      if (!(a.dropping > 0)) a.wing = Math.abs(bank) > 0.05 ? Math.sign(bank) : s.steer ? Math.sign(s.steer) : a.wing * -1;
      a.dropping = 0.4;
      pull = pull * (1 - 0.7 * gone) - Math.sign(ratio) * gone * 0.75;
      roll = roll * (1 - 0.6 * gone) + a.wing * t.drop * gone;
    } else a.dropping = Math.max(0, (a.dropping ?? 0) - h);
    if (speed < 0.7 * vs) pull -= clamp(alpha, -1.6, 1.6) * 0.9; // hanging on nothing: the tail comes round
    roll += hurt.pull * 0.55 * grip;
    const quick = 1 / t.lag;
    a.p = ease(a.p, roll, quick, h);
    a.r = ease(a.r, pull, quick * 1.1, h);
    a.w = ease(a.w, path * -R[1] + slip * 3 + (full ? s.rudder * 0.45 * grip : 0) + hurt.pull * 0.05, quick + 3, h);
    spin(a.q, a.r * h, a.w * h, a.p * h);
    // ---- what the air does ----
    const u2 = (speed / t.cruise) ** 2;
    const drag = t.cd0 * u2 + (t.k * load * load) / Math.max(0.12, u2) + gone * 0.35 + 0.14 * brake * Math.min(1.4, u2 + 0.25) + 0.06 * a.flaps * u2 + 0.4 * Math.abs(slip) * u2 + (hurt.drag ?? 0) * u2;
    const push = G * thrustOf(t, power, speed), along = -G * drag / speed;
    const d = (U[0] * v[0] + U[1] * v[1] + U[2] * v[2]) / (speed * speed);
    let lx = U[0] - d * v[0], ly = U[1] - d * v[1], lz = U[2] - d * v[2];
    const len = Math.hypot(lx, ly, lz) || 1, lift = (G * load) / len, side = -1.3 * vr * Math.min(1.5, speed / t.cruise + 0.2);
    v[0] += (F[0] * push + v[0] * along + lx * lift + R[0] * side) * h;
    v[1] += (F[1] * push + v[1] * along + ly * lift + R[1] * side - G) * h;
    v[2] += (F[2] * push + v[2] * along + lz * lift + R[2] * side) * h;
    f.x += v[0] * h;
    f.z += v[2] * h;
    if (f.y != null) f.y += v[1] * h; else f.altitude += v[1] * h;
    a.load = ease(a.load, load, 14, h);
    a.alpha = alpha;
    a.slip = slip;
    // the wing talks before it lets go: a shake from about nine tenths of the way
    a.stall = ease(a.stall, speed < 0.6 * vs ? 1 : smooth(Math.abs(ratio), 0.86, 1.12), 12, h);
  }
  const top = env.ceiling ?? Infinity;
  if (f.y != null) {
    const ground = env.groundAt(f.x, f.z, f.y);
    if (f.y - ground > top) { f.y = ground + top; if (a.v[1] > 0) a.v[1] = 0; }
    f.altitude = Math.max(0, f.y - ground);
    if (f.y < ground) f.y = ground;
  } else {
    if (f.altitude > top) { f.altitude = top; if (a.v[1] > 0) a.v[1] = 0; }
    f.altitude = Math.max(0, f.altitude);
  }
  writeBack(f, a);
  return f;
}
