// How a motorcycle or bicycle is ridden: lean, balance, wheelies and stoppies, suspension, jumps and falling over.
// Called by vehicle.js for kinds with `bike` in their table row; speed, grip, collisions and flight stay there. Pure: no
// DOM, no three.js, no clock, no randomness.
//
// Leaning is what turns it. The rider asks for a turn; the bike rolls toward the angle whose pull balances that turn
// (tan(lean) = v² / (g r)) no faster than it can be tipped in, and the front wheel follows the lean. Below walking pace
// the bars steer directly and a foot goes down as it stops. Ask for more than the tyres have, on gravel, wet or snow,
// and they slide; hold a slide too long and it goes down.
//
// State on the vehicle: `lean` (rad, + right, about the ground line), `wheelie` (rad, + front wheel up, - rear wheel up),
// `foot` (-1..1: how firmly the left (-) or right (+) foot is down), `stand` (0..1), `fork` and `shock` (m, + compressed
// past the ridden height), `fallen` (-1 or 1 once it lies on that side), `spill` (why the rider came off, for one step),
// `flung` (their velocity then), `crank` (rad a bicycle's pedals have turned, the right one down at 0), `cadence` (rad/s)
// and `unsettled` while an empty bike still moves.
import { BIKES } from './bike-designs.js';

const G = 9.81;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const num = (v) => (Number.isFinite(v) ? v : 0);

export const RIDING = Object.freeze({
  direct: 2.2, leaning: 6.5,   // m/s: below the first the bars steer it, above the second only the lean does
  foot: 1.3,                   // m/s: a foot comes off the peg
  margin: 0.92,                // share of the tyres' grip the rider dares to lean on
  slideFall: 0.8,              // rad of rear slide that cannot be held
  washFor: 0.42,               // s the tyres may be asked for too much before a wheel lets go
  hold: 5.2,                   // m/s of sudden stop a rider can hang on through; less from the side
  loop: 1.15,                  // rad of wheelie that goes over backwards
  noseIn: -0.62, tailIn: 0.95, // rad of pitch against the landing slope
  sideIn: 0.72,                // rad of lean on landing
});

/** The lean whose pull balances a sideways acceleration (m/s²). */
export const leanFor = (ay) => Math.atan(ay / G);

const springs = new WeakMap(); // vehicle -> sprung heights and rates over each axle
const paths = new WeakMap(); // vehicle -> where each wheel runs: height and vertical speed, front and rear

/**
 * Where the two wheels run this step. Over a lip or a kerb a wheel carries on and drops instead of following the edge
 * straight down, so a bike leaves a ramp the way it was climbing it.
 * @param {number} front ground height under the front wheel; @param {number} rear under the rear
 * @returns {number} the pitch (rad, nose up) of the line under the wheels
 */
export function wheelPath(v, s, front, rear, h) {
  let p = paths.get(v);
  if (!p) paths.set(v, p = { f: front, r: rear, fv: 0, rv: 0, x: v.x, z: v.z });
  const u = Math.abs(v.speed) + Math.abs(num(v.lat)), moved = Math.abs(v.x - p.x) + Math.abs(v.z - p.z);
  p.x = v.x; p.z = v.z;
  if (v.air > 0 || moved > u * h * 3 + 2) { p.f = front; p.r = rear; p.fv = p.rv = 0; } else {
    const cap = u * 0.8 + 0.6;
    for (const [at, rate, ground] of [['f', 'fv', front], ['r', 'rv', rear]]) {
      const fall = p[at] + p[rate] * h - G * h * h;
      if (fall > ground + 0.002) { p[at] = fall; p[rate] -= 2 * G * h; } else {
        p[rate] = clamp((ground - p[at]) / h, -cap, cap);
        p[at] = ground;
      }
    }
  }
  return Math.atan2(p.f - p.r, s.wheelbase);
}

/** A wheel meets a kerb `lift` m high, `hard` 0 to 1: it is thrown up and comes down again on its own (wheelPath). */
export function kerbWheel(v, front, lift, hard) {
  const p = paths.get(v);
  if (!p) return;
  const up = 0.75 * Math.sqrt(2 * G * lift) * (0.35 + 0.65 * hard);
  if (front) { p.f += 0.01; p.fv = Math.max(p.fv, up); } else { p.r += 0.01; p.rv = Math.max(p.rv, up); }
}

/** Whether someone is on it: a driver, or whoever is working the controls. */
export const ridden = (v, input) => v.driver != null || input?.throttle !== undefined || input?.brake !== undefined;

/**
 * The front wheel's angle for this step, and the lean on its way to where the turn wants it.
 * @param {object} v the vehicle; @param {object} s its table row
 * @param {number} steerIn -1..1 (+ right)
 * @param {number} limit rad, the lock this speed allows (vehicle.js steerLimit)
 * @param {number} mu the tyres' friction here
 * @param {number} h seconds
 * @returns {number} the wheel angle the rider holds, before the slide correction
 */
export function leanSteer(v, s, steerIn, limit, mu, h) {
  const u = Math.abs(v.speed), L = s.wheelbase;
  const free = smoothstep(RIDING.direct, RIDING.leaning, u);
  // The turn asked for, no tighter than the grip or the footboards allow.
  const most = Math.min(Math.tan(s.leanMax), mu * RIDING.margin) * G * (1 - 0.22 * smoothstep(24, 48, u));
  const kappa = Math.tan(steerIn * limit) / L;
  const ay = clamp(kappa * u * u, -most, most) * Math.sign(v.speed || 1);
  // With the front wheel up there is only the lean to steer by.
  const want = leanFor(ay) * (1 - 0.5 * smoothstep(0.03, 0.2, v.wheelie || 0));
  if (!v.fallen && !(v.air > 0)) {
    const lean = num(v.lean), stiff = 7.5 + 2 * s.leanRate, quick = s.leanRate * (steerIn && lean * steerIn < 0 ? 1.35 : 1);
    let rate = num(v.leanRate) + (stiff * stiff * (want - lean) - 2 * stiff * num(v.leanRate)) * h;
    rate = clamp(rate, -quick, quick);
    v.leanRate = rate;
    v.lean = lean + rate * h;
  }
  // The bars follow the lean, and give a little more while the tyres are still catching up with it.
  const pull = G * Math.tan(clamp(num(v.lean), -1.1, 1.1));
  const byLean = u > 0.5 ? Math.atan(L / (u * u) * (pull + 0.9 * clamp(pull - num(v.yawRate) * u * Math.sign(v.speed), -4, 4))) * Math.sign(v.speed) : 0;
  const direct = steerIn * limit;
  const was = num(v.barTurn), slow = was + clamp(direct - was, -s.steerRate * h, s.steerRate * h);
  v.barTurn = free < 1 ? slow : byLean;
  return clamp((1 - free) * slow + free * byLean, -s.maxSteer, s.maxSteer);
}

/** Take the lean, wheelie and stand of a bike nobody rides to rest, or over onto its side. */
function alone(v, s, h) {
  const B = BIKES[v.kind];
  if (v.lean === undefined && !v.speed) { v.lean = B.standLean; v.stand = 1; v.leanRate = 0; }
  const still = Math.abs(v.speed) < 0.6 && Math.abs(v.lat || 0) < 0.6;
  if (!v.fallen && still && Math.abs(v.lean) < 0.5) { // let down onto its stand
    v.stand = Math.min(1, num(v.stand) + h * 4);
    const d = B.standLean - v.lean;
    v.leanRate = clamp(d * 6, -0.8, 0.8);
    v.lean += v.leanRate * h;
    if (Math.abs(d) < 0.004) { v.lean = B.standLean; v.leanRate = 0; }
    return;
  }
  // Nobody to catch it: it carries on upright for a moment, then goes the way it leans.
  v.stand = Math.max(0, num(v.stand) - h * 4);
  const side = Math.sign(v.lean) || -1, lean = Math.abs(v.lean) < 0.02 ? side * 0.02 : v.lean;
  v.leanRate = num(v.leanRate) + (G / s.cgHeight * 0.8 * Math.sin(lean) - 0.4 * num(v.leanRate) * smoothstep(3, 12, Math.abs(v.speed))) * h;
  v.lean = lean + v.leanRate * h;
}

/** Over onto its side: `rest` is how it lies, `struck` how hard it came down (rad/s). */
function layDown(v, s) {
  const rest = s.restLean;
  if (Math.abs(v.lean) < rest) return 0;
  const struck = Math.abs(num(v.leanRate)), side = Math.sign(v.lean);
  v.lean = side * rest;
  v.leanRate = 0;
  if (v.fallen) return 0;
  v.fallen = side;
  v.wheelie = 0; v.wheelieRate = 0; v.stand = 0; v.foot = 0;
  return Math.max(0.6, struck * s.cgHeight);
}

/** How fast someone pedals at a speed, rad/s: slow to get going, quicker with the pace; the gears see to the rest. */
export const cadenceAt = (s, u) => (3.4 + 6 * smoothstep(0, s.topSpeed, u)) * (0.4 + 0.6 * smoothstep(0, 1.5, u));

/** Turn a bicycle's cranks: round while pedalling, then level, or the inner pedal up through a bend. */
export function pedal(v, s, push, h) {
  const want = push > 0 ? cadenceAt(s, Math.abs(v.speed)) * (v.boosting ? 1.3 : 1) * (0.7 + 0.3 * push) : 0;
  v.cadence = num(v.cadence) + (want - num(v.cadence)) * (1 - Math.exp(-h * (want ? 7 : 12)));
  v.crank = num(v.crank) + v.cadence * h;
  if (want || v.cadence > 1.2) return;
  const lean = num(v.lean), rest = Math.abs(lean) > 0.16 ? (lean > 0 ? Math.PI : 0) : Math.PI / 2, off = Math.sin(v.crank - rest), back = Math.cos(v.crank - rest) < 0;
  // Level either way round will do; in a bend it has to be the right one.
  v.crank -= (rest === Math.PI / 2 ? (back ? -off : off) : back ? Math.sign(off || 1) : off) * (1 - Math.exp(-h * 6));
}

/**
 * One substep after the tyres: balance, wheelie or stoppie, a foot, falling. Sets `v.spill` when the rider comes off.
 * @param {{throttle?: number, brake?: boolean, handbrake?: boolean, boost?: boolean, lean?: number}} input `lean` is the
 *   rider's weight, -1 back to 1 forward
 * @param {{mu: number, ay: number, accel: number, firm: number, landed: number}} at friction, sideways and forward
 *   acceleration (m/s²), 1 on pavement falling to 0 on soft ground, and the speed it touched down at (0 if it did not)
 * @returns {number} how hard it hit the ground on its side, m/s, on the step it does
 */
export function balance(v, s, input, at, h) {
  const rider = ridden(v, input) && !v.spill, u = Math.abs(v.speed), weight = clamp(num(input.lean), -1, 1);
  if (!rider) {
    if (v.fallen && !v.unsettled) return 0;
    alone(v, s, h);
    raise(v, s, 0, h);
    const hit = layDown(v, s);
    v.unsettled = v.fallen ? Math.abs(v.lean) < s.restLean : !(num(v.stand) === 1 && v.lean === BIKES[v.kind].standLean);
    return hit;
  }
  v.unsettled = true;
  if (v.fallen) {
    // Keep it active during pickup so letting go midway drops it back onto the same side.
    v.leanRate = 0;
    v.lean -= Math.sign(v.lean) * h * 1.9;
    if (Math.abs(v.lean) < 0.1) v.fallen = 0;
    return 0;
  }
  if (v.lean === undefined) v.lean = 0;
  v.stand = Math.max(0, num(v.stand) - h * 3);
  const flying = v.air > 0;
  if (s.pedals) pedal(v, s, input.brake || input.handbrake ? 0 : Math.max(0, num(input.throttle)), h);

  if (at.landed > 0) {
    // How it met the ground: too steep, too crossed up or too hard and nobody stays on.
    const pitch = num(v.airEnd), firm = 1 - 0.25 * (1 - at.firm);
    if (pitch < RIDING.noseIn || pitch > RIDING.tailIn) return off(v, pitch < 0 ? 'nose' : 'loop');
    if (Math.abs(v.lean) > RIDING.sideIn || at.landed * firm > s.landing) return off(v, 'landing');
    if (Math.abs(pitch) > 0.05) { v.wheelie = clamp(pitch, -0.5, 0.9); v.wheelieRate = -Math.sign(pitch) * at.landed * 0.12; }
  }
  if (flying) {
    if (v.wheelie) { v.airPitch = num(v.airPitch) + v.wheelie; v.airPitchRate = num(v.airPitchRate) + 0.4 * num(v.wheelieRate); }
    // Weight back or on the gas lifts the nose, the rear brake drops it; left alone the rider levels it for the landing.
    // Never quite upside down: the relay refuses a pitch past half a turn (server.mjs roamPosition).
    v.airPitch = clamp(num(v.airPitch), -2.4, 2.4);
    const pitch = v.airPitch, aim = weight ? -1.35 * weight : clamp(-1.6 * (pitch - 0.06), -0.9, 0.9);
    v.airPitchRate = num(v.airPitchRate) + (aim - num(v.airPitchRate)) * (1 - Math.exp(-h * (weight ? 5 : 2.5)));
    const tilt = 0.5 * clamp(num(input.steer), -1, 1);
    v.leanRate = clamp((tilt - v.lean) * 3.4, -2.2, 2.2);
    v.lean += v.leanRate * h;
    v.wheelie = 0; v.wheelieRate = 0;
    v.foot = num(v.foot) * Math.exp(-h * 12);
    return 0;
  }

  // Wheelies: the throttle and the rider's weight lift the front; the brakes and gravity bring it back.
  const gas = clamp(num(input.throttle), -1, 1), going = v.speed > 1 && !input.brake && !input.handbrake;
  let up = 0;
  if (s.wheelie && going && gas > 0.3 && Math.abs(v.lean) < 0.5) {
    const power = smoothstep(0.8, 3.5, u) * (1 - smoothstep(0.55, 0.85, u / s.topSpeed)) * Math.min(1, at.mu / 0.7);
    up = Math.max(0, -weight) * s.wheelie * power * (0.55 + 0.45 * gas);
    if (input.boost && !s.pedals) up += (weight < -0.5 && s.wheelie > 0.4 ? 0.62 : 0.3 * s.wheelie) * power; // too much of a good thing
  }
  const stopping = (input.brake || gas < -0.05) && v.speed > 1.2;
  if (s.stoppie && stopping && at.firm > 0.7 && Math.abs(v.lean) < 0.25) {
    const hard = (input.brake ? 1 : -gas) * smoothstep(3, 8, u) * smoothstep(0.55, 0.95, at.mu);
    up = -hard * (0.05 + Math.max(0, weight) * s.stoppie);
  }
  raise(v, s, up, h);
  if (v.wheelie > RIDING.loop) return off(v, 'loop');

  // Slides. The rear steps out on the brake or the gas and can be held for a while; past a point it goes.
  const slip = u > 5 ? Math.atan2(num(v.lat), u) : 0;
  if (Math.abs(slip) > RIDING.slideFall) return off(v, 'slide');
  // Braking and leaning share one tyre. On a loose or soaked road, without anti-lock, the front lets go.
  const used = s.abs || at.mu > 0.75 ? 0 : Math.hypot(at.ay, Math.min(0, at.accel)) / (at.mu * G), over = G * Math.tan(Math.min(1.2, Math.abs(v.lean))) / (at.mu * G);
  const asked = Math.max(over - 1.08, stopping && Math.abs(v.lean) > 0.22 ? used - 0.985 : 0);
  v.wash = clamp(num(v.wash) + (asked > 0 ? h * (1 + 4 * asked) : -2 * h), 0, 1);
  if (v.wash > RIDING.washFor && u > 4) return off(v, 'wash');

  // A foot for balance as it stops, on the side it leans to, or the left out of habit.
  const down = v.speed < -0.05 ? 1 : 1 - smoothstep(0.35, RIDING.foot, u), side = Math.sign(num(v.foot)) || (v.lean > 0.05 ? 1 : -1);
  v.foot = num(v.foot) + (side * down - num(v.foot)) * (1 - Math.exp(-h * 9));
  if (!down && Math.abs(v.foot) < 0.02) v.foot = 0;
  if (down > 0) v.lean += (side * 0.055 * down - v.lean) * (1 - Math.exp(-h * 5 * down));
  return 0;
}

/** Let go: the bike keeps moving and falls the way it leans; `why` is kept for the caller for this step. */
function off(v, why) {
  v.spill = why;
  v.wash = 0;
  const side = Math.sign(v.lean) || -Math.sign(num(v.lat)) || -1;
  v.lean = side * Math.max(Math.abs(v.lean), 0.25);
  v.leanRate = side * Math.max(Math.abs(num(v.leanRate)), 1.6);
  v.unsettled = true;
  return 0;
}

/** A crash that stops the bike under the rider: thrown when it takes more than anyone can hang on through. */
export function crashSpill(v, s, hits) {
  if (v.fallen || v.spill) return;
  for (const hit of hits) {
    if (hit.kind === 'body' || hit.kind === 'ground' || hit.broke && hit.absorbed < 3) continue;
    const jolt = Number.isFinite(hit.absorbed) ? hit.absorbed : hit.speed;
    const sideways = hit.along !== undefined && Math.abs(hit.along) < s.length * 0.32;
    if (jolt > RIDING.hold * (sideways ? 0.6 : 1)) { off(v, 'crash'); return; }
  }
}

const FLUNG = 14; // m/s along the ground
/** How the rider leaves the bike: [x, y, z] m/s, from the bike's own velocity [x, z] before the step that did it. */
export function throwOff(v, x, z) {
  const u = Math.hypot(x, z), [keep, up] = { crash: [0.92, 2.6 + 0.14 * u], nose: [0.95, 2 + 0.12 * u], landing: [0.85, 1.5 + 0.05 * u],
    loop: [0.62, 1.4], slide: [0.9, 0.8 + 0.05 * u], wash: [0.94, 0.5] }[v.spill] ?? [0.9, 1];
  const k = keep * Math.min(1, FLUNG / Math.max(u * keep, 1e-6)); // higher rather than further: soon over
  return [x * k, Math.min(6.2, up), z * k];
}

/** Move the wheelie angle toward `up` (0: let it drop). */
function raise(v, s, up, h) {
  let a = num(v.wheelie), w = num(v.wheelieRate);
  if (!a && !w && !up) return;
  if (up) w += (26 * (up - a) - 7.5 * w) * h;
  else w += (-Math.sign(a) * 7.2 * Math.cos(a) - 0.8 * w) * h;
  const next = a + w * h;
  if (a && next * a <= 0 || !a && !up) {
    // The lifted wheel comes down on its spring.
    const f = springs.get(v);
    if (f) { if (a > 0) f.fv -= Math.min(2.6, Math.abs(w) * s.wheelbase * 0.6); else f.rv -= Math.min(2.6, Math.abs(w) * s.wheelbase * 0.6); }
    v.wheelie = v.wheelieRate = 0;
    return;
  }
  v.wheelie = next;
  v.wheelieRate = w;
}

/**
 * Suspension over the ground under each wheel, then the frame's place on it: sets y, pitch, roll, fork and shock.
 * @param {number} front ground height under the front wheel; @param {number} rear under the rear; @param {number} middle between them
 * @param {number} dt seconds since the last call (0 places it at rest)
 */
export function settleBike(v, s, front, rear, middle, dt) {
  const L = s.wheelbase, air = v.air > 0 ? v.air : 0, path = paths.get(v);
  if (path && !air && dt > 0) { front = path.f; rear = path.r; }
  let f = springs.get(v);
  const jumped = !f || Math.abs(f.f - front) > 0.9 || Math.abs(f.r - rear) > 0.9;
  if (!f) springs.set(v, f = { f: front, r: rear, fv: 0, rv: 0, off: 0, fg: 0, rg: 0 });
  const [bump, squat] = s.travel, wf = Math.PI * 2 * s.forkHz, wr = Math.PI * 2 * s.shockHz;
  let fork = 0, shock = 0;
  if (jumped || !(dt > 0) || v.fallen) { f.off = f.fg = f.rg = 0; f.f = front; f.r = rear; f.fv = f.rv = 0; }
  else if (air) {
    // Wheels hang while it flies; the frame is where the flight put it.
    if (!v.hang) f.off = clamp((f.f + f.r) / 2 - middle, -0.4, 0.4);
    f.off *= Math.exp(-dt * 6);
    f.f = front; f.r = rear; f.fv = f.rv = 0;
    fork = -0.35 * bump; shock = -0.35 * squat;
    v.hang = Math.min(1, num(v.hang) + dt * 8);
    fork *= v.hang; shock *= v.hang;
  } else {
    if (v.hang) {
      const down = Math.min(6, num(v.landed));
      f.fv = -down * 0.42; f.rv = -down * 0.5;
      v.hang = f.off = 0;
    }
    // Braking leans on the fork, drive squats the rear.
    const push = clamp(num(v.axleLoad), -12, 12) * s.cgHeight / L;
    const dive = -push / (s.frontWeight * wf * wf), sit = push / ((1 - s.frontWeight) * wr * wr);
    // A leaning bike presses harder on both.
    const press = (1 / Math.max(0.6, Math.cos(num(v.lean))) - 1) * 0.35;
    // The dampers work against the ground's own rise and fall, so a steady climb leaves the springs where they were.
    const steps = Math.max(1, Math.ceil(dt * 120)), h = dt / steps, k = 1 - Math.exp(-dt / 0.05);
    f.fg += (clamp(path?.fv ?? 0, -4, 4) - f.fg) * k;
    f.rg += (clamp(path?.rv ?? 0, -4, 4) - f.rg) * k;
    for (let i = 0; i < steps; i++) {
      f.fv += (-wf * wf * (f.f - front + dive + press * G / (wf * wf)) - 2 * 0.36 * wf * (f.fv - f.fg)) * h;
      f.rv += (-wr * wr * (f.r - rear + sit + press * G / (wr * wr)) - 2 * 0.36 * wr * (f.rv - f.rg)) * h;
      f.f += f.fv * h; f.r += f.rv * h;
      if (f.f < front - 0.62 * bump) { f.f = front - 0.62 * bump; f.fv = Math.max(0, f.fv); }
      if (f.r < rear - 0.62 * squat) { f.r = rear - 0.62 * squat; f.rv = Math.max(0, f.rv); }
      if (f.f > front + 0.38 * bump) { f.f = front + 0.38 * bump; f.fv = Math.min(0, f.fv); }
      if (f.r > rear + 0.38 * squat) { f.r = rear + 0.38 * squat; f.rv = Math.min(0, f.rv); }
    }
    fork = front - f.f; shock = rear - f.r;
  }
  const lift = num(v.wheelie), roll = num(v.lean), lying = Math.abs(roll), cr = Math.cos(roll);
  v.fork = lift > 0.04 ? -0.3 * bump : fork;
  v.shock = lift < -0.04 ? -0.3 * squat : shock;
  const slope = Math.atan2((air ? front : f.f) - (air ? rear : f.r), L);
  v.pitch = slope + lift + (air ? num(v.airPitch) : 0);
  v.roll = roll;
  const B = BIKES[v.kind];
  if (lift && !air) {
    // Up on one wheel the frame turns about that wheel, whose lowest point stays on the ground.
    const back = lift > 0, [r, w] = back ? B.rear : B.front, squeeze = back ? shock : fork;
    const up = r + (back ? squeeze : squeeze * Math.cos(B.rake)), along = back ? L / 2 : squeeze * Math.sin(B.rake) - L / 2;
    v.y = (back ? rear : front) - up * cr * Math.cos(v.pitch) + along * Math.sin(v.pitch) + (r - w / 2) * cr + w / 2;
    return;
  }
  // Leaned over, a round tyre rolls onto its shoulder; lying down, the guards and pegs hold it off the ground.
  v.y = (air ? middle + air + f.off : (f.f + f.r) / 2) + (B.front[1] + B.rear[1]) / 4 * (1 - cr) + s.restLift * smoothstep(s.restLean * 0.75, s.restLean, lying);
}
