// How someone sits on a motorcycle or bicycle: seat on the saddle, hands on the grips as the bars turn, feet on the pegs
// or one on the ground, and a passenger holding on behind. Pure sums on the points of bike-designs.js, no three.js;
// people.js draws the result (its `swing` slot: a whole pose from outside).
import { BIKES, BIKE_SPECS, steered } from './bike-designs.js';
import { cadenceAt } from './bike-dynamics.js';
import { liftOf } from './bike-view.js';

// The body people.js draws, in metres at a scale of 1 (human-body.js, golfer.js).
const HIP_Y = 0.92, HIP_X = 0.1, THIGH = 0.42, SHIN = 0.43, ANKLE = 0.077;
const SHOULDER = [0.19, 0.49], UPPER = 0.3, FIST = 0.318;
/** The hip joint above the cushion, compressed. */
const SEATED = 0.105;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const num = (v) => (Number.isFinite(v) ? v : 0);
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** From the middle of the bike to someone stood next to it. */
export const BESIDE = 0.56;

/**
 * How each one is sat on. `elbow`: where the elbows go (out, up, back of the straight arm). `stands`: the rider gets up on
 * the pegs. `foot`: how far out and ahead of the seat a foot is put down, and the heel's height then. `slide`: how far
 * the hips come off the saddle for it (down, forward). `sway`: the rider's own share of the bike's lean.
 */
const FIT = {
  cruiser: { elbow: [0.55, -0.8, 0.25], foot: [0.40, 0.3, 0], slide: [0.02, 0], sway: 0.12 },
  dirtbike: { elbow: [0.95, 0.12, 0.3], stands: true, foot: [0.36, 0.16, 0.05], slide: [0.02, 0], sway: 0.4 },
  sportbike: { elbow: [0.7, -0.5, 0.45], foot: [0.31, 0.2, 0.04], slide: [0.03, 0.03], sway: -0.25 },
  standard: { elbow: [0.6, -0.75, 0.25], foot: [0.34, 0.2, 0], slide: [0.02, 0], sway: 0.12 },
  mountainbike: { elbow: [0.9, -0.25, 0.3], stands: true, foot: [0.27, 0.05, 0.03], slide: [0.15, 0.24], sway: 0.25 },
  bicycle: { elbow: [0.4, -0.9, 0.2], foot: [0.26, 0.1, 0.02], slide: [0.11, 0.22], sway: 0.15 },
};

/**
 * One rider or passenger. Call `ride` each frame, then hand `person()` to people.add. Eases between sitting, standing on
 * the pegs and a foot down, so keep one per person.
 */
export class Rider {
  constructor(seat = 0) {
    this.seat = seat;
    this.up = 0; // stood on the pegs, 0..1
    this.crouch = 0; // weight forward (+) or back (-)
    this.foot = 0;
    this.turn = 0; // eyes into the bend, rad + right
    this.last = null;
    this.on = 1; // swinging a leg over: 0 stood beside it, 1 in the saddle
    this.from = -1; // the side they get on by
    this.saddle = true;
    this.at = { x: 0, y: 0, z: 0, heading: 0, anim: 'swing', swing: this };
    this.eye = [0, 0, 0];
  }

  /**
   * @param {object} v the bike: kind, x, y, z, heading, pitch, roll, steer, lean, foot, shock, air, wheelie, speed
   * @param {number} time seconds
   * @param {number} [on] 0 stood beside the bike to 1 in the saddle, by side `from` (-1 left)
   * @returns {object} place and pose fields for people.add (reused)
   */
  ride(v, time, on = 1, from = -1) {
    this.on = on; this.from = from;
    const B = BIKES[v.kind], dt = this.last === null ? 1 : clamp(time - this.last, 0, 0.1), ease = (rate) => 1 - Math.exp(-dt * rate);
    this.last = time;
    this.v = v;
    const fit = FIT[v.kind], tall = !!fit.stands && !this.seat, busy = (B.pedals && v.boosting) || v.air > 0 || Math.abs(num(v.shock)) > 0.07 && Math.abs(num(v.speed)) > 6 || num(v.wheelie) > 0.12;
    this.up += ((tall && busy ? 1 : 0) - this.up) * ease(v.air > 0 ? 9 : 4);
    const stunt = num(v.wheelie) + (v.air > 0 ? 0.6 * num(v.airPitch) : 0);
    this.crouch += (clamp(-1.1 * stunt - 0.012 * num(v.axleLoad), -0.5, 0.35) - this.crouch) * ease(6);
    // Of another player's bike only its motion is known: a foot goes down when it stands or is pushed back.
    const down = v.foot === undefined && num(v.speed) < 0.7 ? -1 : num(v.foot);
    this.foot += (down - this.foot) * ease(12);
    this.turn += (clamp(0.55 * num(v.roll) + 0.5 * num(v.steer), -0.6, 0.6) * (Math.abs(num(v.speed)) > 0.5 ? 1 : 0) - this.turn) * ease(6);

    // Someone else's pedals go round with their speed (vehicle.js turns the player's own).
    if (B.pedals && v.foot === undefined && num(v.speed) > 0.7) v.crank = num(v.crank) + Math.min(dt, 0.1) * cadenceAt(BIKE_SPECS[v.kind], Math.abs(v.speed));

    // Hips on the seat, off it and back or forward with the rider's weight, across toward a foot on the ground.
    const S = this.seat ? B.pillion : B.seat, h = this.hip ??= [0, 0, 0];
    h[0] = S[0] + 0.06 * this.foot * (tall ? 1 : 0.4);
    h[1] = S[1] + SEATED + (B.pedals ? 0.1 : 0.13) * this.up - fit.slide[0] * Math.abs(this.foot);
    h[2] = S[2] - (B.pedals ? 0.2 : 0.1) * this.up - fit.slide[1] * Math.abs(this.foot) + (this.seat ? 0 : -0.22 * this.crouch);
    if (on < 1) {
      const e = smooth(on), over = Math.sin(Math.PI * e);
      h[0] = mix(from * BESIDE, h[0], e); h[1] = mix(HIP_Y, h[1], e) + 0.07 * over; h[2] = mix(S[2], h[2], e);
    }
    // Where that is in the world.
    const o = this.at, p = place(v, h, this.eye);
    o.x = p[0]; o.y = p[1] - HIP_Y; o.z = p[2]; o.heading = v.heading;
    return o;
  }

  /** How far people.js raises the rider onto the drawn road: as far as the bike. */
  get lift() { return this.v && liftOf(this.v); }

  /** people.js: fill pose `p` for a body of scale `k` with shoulders `breadth` wide. */
  pose(p, k, breadth) {
    const { v, hip, up, foot } = this, B = BIKES[v.kind], roll = num(v.roll), second = this.seat > 0;
    p.bodyY = HIP_Y / k - HIP_Y;
    p.bodyRx = num(v.pitch); p.bodyRz = -roll; p.bodyRy = 0;
    p.saddle = true;
    // The back: forward over a dirt bike, upright on a cruiser; the bike leans under the rider more than the rider does.
    const fit = FIT[v.kind], dirt = !!fit.stands, turned = num(v.crank), lean = second ? B.torso2 : B.torso + (B.pedals ? 0.22 : 0.42) * up * (dirt ? 1 : 0) + 0.5 * this.crouch;
    const on = smooth(this.on), over = Math.sin(Math.PI * on);
    p.torsoRx = -lean * on - 0.3 * over;
    p.torsoRy = -0.35 * num(v.steer) * (second ? 0 : 1) - 0.15 * this.turn;
    p.roll = roll * fit.sway * Math.min(1, Math.abs(num(v.speed)) / 6) + 0.1 * foot * (dirt ? 1 : 0.4) - 0.12 * over * this.from + (B.pedals ? (0.02 + 0.07 * up) * Math.sin(turned) * Math.min(1, num(v.cadence) / 4) : 0);
    // Eyes level, on the road and into the bend.
    p.headRx = lean - num(v.pitch) * 0.8 - 0.04;
    p.headRy = -this.turn;
    p.headRoll = roll * 0.55 - p.roll * 0.5;
    // Legs.
    for (const side of [-1, 1]) {
      const down = clamp(foot * side, 0, 1), t = down * down * (3 - 2 * down), rest = second ? B.rest : B.peg;
      // Ground beside the bike, seen from its leaning frame.
      const gx = side * fit.foot[0], gz = B.seat[2] - fit.slide[1] - fit.foot[1], toe = fit.foot[2];
      const gy = (ANKLE + toe + gx * Math.sin(roll)) / Math.max(0.5, Math.cos(roll));
      let py = rest[1], pz = rest[2];
      if (B.pedals) { py = B.pedals.at[0] - side * B.pedals.crank * Math.cos(turned); pz = B.pedals.at[1] + side * B.pedals.crank * Math.sin(turned); }
      let x = mix(side * rest[0], gx, t), y = mix(py + ANKLE + (second ? 0.01 : B.heel), gy, t) + 0.12 * Math.sin(Math.PI * t), z = mix(pz + (dirt ? 0.07 : 0.05), gz, t);
      if (this.on < 1) {
        // The near foot stays on the ground until the end; the other goes up behind, over the tail and down.
        const near = side === this.from, q = near ? smooth((this.on - 0.72) / 0.28) : smooth((this.on - 0.12) / 0.8), arc = Math.sin(Math.PI * q), sx = this.from * (near ? BESIDE - 0.1 : BESIDE + 0.1), high = (second ? B.pillion : B.seat)[1];
        x = mix(sx, x, q); y = mix(ANKLE + sx * Math.sin(roll), y, q) + (near ? 0.05 : high - 0.02) * arc; z = mix(B.seat[2], z, q) + (near ? 0 : 0.5) * arc;
      }
      const q = this.ankle ??= [0, 0, 0], leg = side > 0 ? p.legR : p.legL;
      q[0] = (x - hip[0]) / k - side * HIP_X; q[1] = (y - hip[1]) / k; q[2] = (z - hip[2]) / k;
      const bend = stride(q, side * mix(second ? 0.55 : B.knee, 0.15, t), 0.25, -1);
      leg[0] = bend.lift; leg[1] = bend.out; leg[2] = bend.turn;
      if (side > 0) p.kneeR = bend.fold; else p.kneeL = bend.fold;
      const shoe = p.feet[side > 0 ? 1 : 0];
      shoe.shoeYaw = -side * mix(dirt ? 0.1 : 0.16, 0.25, t);
      shoe.shoePitch = mix(second ? -0.05 : dirt ? -0.12 : 0.26, -toe * 7, t);
      shoe.x = 0; shoe.forward = 0;
    }
    // Arms, in the torso's frame.
    const grip = this.grip ??= [0, 0, 0], local = this.local ??= [0, 0, 0];
    for (const side of [-1, 1]) {
      if (second) {
        // Hands at the rider's waist.
        grip[0] = side * 0.165; grip[1] = B.seat[1] + SEATED + 0.13; grip[2] = B.seat[2] + 0.04 - 0.22 * this.crouch;
      } else {
        local[0] = side * B.grip[0]; local[1] = B.grip[1]; local[2] = B.grip[2];
        steered(B, local, num(v.steer), grip);
      }
      if (this.on < 1) {
        // Hands go to the bars first.
        const q = smooth(this.on / 0.3);
        grip[0] = mix(hip[0] + side * 0.27, grip[0], q); grip[1] = mix(hip[1] - 0.06, grip[1], q); grip[2] = mix(hip[2] - 0.05, grip[2], q);
      }
      for (let n = 0; n < 3; n++) grip[n] = (grip[n] - hip[n]) / k;
      unturn(grip, p.torsoRx, p.torsoRy, p.roll);
      grip[0] -= side * SHOULDER[0] * breadth; grip[1] -= SHOULDER[1];
      const e = second ? FIT.cruiser.elbow : fit.elbow;
      const arm = reach(grip, side * e[0], e[1], e[2]);
      const out = side > 0 ? p.armR : p.armL;
      out[0] = arm.a; out[1] = arm.b;
      if (side > 0) { p.elbowR = arm.fold; p.twistR = arm.twist; } else { p.elbowL = arm.fold; p.twistL = arm.twist; }
    }
  }

  /** The rider's eyes in the world, for a first-person view. */
  sight(v, out) {
    const B = BIKES[v.kind], e = this.seat ? [0, B.pillion[1] + 0.82, B.pillion[2] - 0.05] : B.eye;
    this._e ??= [0, 0, 0];
    this._e[0] = e[0]; this._e[1] = e[1] + 0.12 * this.up; this._e[2] = e[2] - 0.15 * this.crouch;
    return place(v, this._e, out);
  }
}

/** A point of the bike's frame in the world, with its heading, pitch and lean. */
export function place(v, [x, y, z], out = [0, 0, 0]) {
  const cr = Math.cos(num(v.roll)), sr = Math.sin(num(v.roll)), cp = Math.cos(num(v.pitch)), sp = Math.sin(num(v.pitch));
  const x1 = x * cr + y * sr, y1 = y * cr - x * sr; // leaning right takes the top to +x
  const y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp;
  const ch = Math.cos(v.heading), sh = Math.sin(v.heading);
  out[0] = v.x + x1 * ch - z2 * sh; out[1] = v.y + y2; out[2] = v.z + x1 * sh + z2 * ch;
  return out;
}

const LEG = { lift: 0, out: 0, turn: 0, fold: 0 };
/** Thigh angles (people.js: out about Z, lift about X, turn about its own length) and the knee's bend that put the ankle at t. */
function stride(t, kx, ky, kz) {
  const c = bones(t, kx, ky, kz, THIGH, SHIN), [ux, uy, uz] = c.first, [fx, fy, fz] = c.second;
  LEG.lift = Math.asin(clamp(-uz, -1, 1));
  LEG.out = Math.atan2(ux, -uy);
  const co = Math.cos(LEG.out), so = Math.sin(LEG.out), cl = Math.cos(LEG.lift), sl = Math.sin(LEG.lift);
  const x1 = fx * co + fy * so, y1 = fy * co - fx * so, y2 = y1 * cl + fz * sl, z2 = fz * cl - y1 * sl;
  LEG.fold = Math.acos(clamp(-y2, -1, 1));
  LEG.turn = Math.atan2(x1, z2);
  return LEG;
}

const BONES = { first: [0, 0, 0], second: [0, 0, 0] };
/** Unit directions of two bones of lengths a and b from a joint to `t`, bent toward (ex, ey, ez). */
function bones(t, ex, ey, ez, a, b) {
  const far = Math.hypot(t[0], t[1], t[2]) || 1e-6, D = clamp(far, Math.abs(a - b) + 0.1, a + b - 0.005);
  const nx = t[0] / far, ny = t[1] / far, nz = t[2] / far, along = ex * nx + ey * ny + ez * nz;
  let px = ex - along * nx, py = ey - along * ny, pz = ez - along * nz;
  const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl;
  const c = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1), s = Math.sqrt(1 - c * c), u = BONES.first, f = BONES.second;
  u[0] = nx * c + px * s; u[1] = ny * c + py * s; u[2] = nz * c + pz * s;
  f[0] = (nx * D - u[0] * a) / b; f[1] = (ny * D - u[1] * a) / b; f[2] = (nz * D - u[2] * a) / b;
  return BONES;
}

/** Take the torso's turn (XYZ order) off a point. */
function unturn(q, rx, ry, rz) {
  let [x, y, z] = q, c = Math.cos(rx), s = Math.sin(rx), t = y * c + z * s;
  z = z * c - y * s; y = t;
  c = Math.cos(ry); s = Math.sin(ry); t = x * c - z * s; z = z * c + x * s; x = t;
  c = Math.cos(rz); s = Math.sin(rz);
  q[0] = x * c + y * s; q[1] = y * c - x * s; q[2] = z;
}

const ARM = { a: 0, b: 0, twist: 0, fold: 0 };
/** The upper arm's two angles, its roll and the elbow's bend that put the fist on `t` with the elbow toward (ex, ey, ez). */
function reach(t, ex, ey, ez) {
  const c = bones(t, ex, ey, ez, UPPER, FIST), [ux, uy, uz] = c.first, [fx, fy, fz] = c.second;
  ARM.b = Math.asin(clamp(ux, -1, 1));
  ARM.a = Math.atan2(-uz, -uy);
  // The forearm in the upper arm's frame (rotated X then Z).
  const ca = Math.cos(ARM.a), sa = Math.sin(ARM.a), cb = Math.cos(ARM.b), sb = Math.sin(ARM.b);
  const y1 = fy * ca + fz * sa, z1 = fz * ca - fy * sa, x2 = fx * cb + y1 * sb, y2 = y1 * cb - fx * sb;
  ARM.fold = Math.acos(clamp(-y2, -1, 1));
  ARM.twist = Math.atan2(-x2, -z1);
  return ARM;
}
