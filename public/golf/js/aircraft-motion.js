// How an aircraft moves about itself: ailerons, elevators, rudders and flaps after the controls, the gear folding away,
// wheels turning with the ground, the nose wheel steering and the propellers. A Rig writes one 3x4 matrix per moving
// part into the uniforms both of an airframe's materials share (aircraft-skin.js). FlightMotion adds what the pilot feels
// and never steers by: bumps in the air, the give of the gear at touchdown and the rumble of the runway. It only places
// the picture; the flight model (airshow-pilot.js, airport-ground-roll.js) does not know about it.
import { PART } from './aircraft-geo.js';

const deg = Math.PI / 180, clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const ease = (v, to, rate, dt) => to + (v - to) * Math.exp(-rate * dt);
const smooth = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };

/** Gear: how far each leg swings to fold away (degrees about its hinge), or lift: metres it rises instead. */
const FOLD = {
  sky: null, // fixed
  twin: { leg: -88, nose: 96 }, jumbo: { leg: -88, inner: 90, nose: 96 }, falcon: { leg: -92, nose: 96 },
  cargo: { lift: 1.25, nose: 96 }, wing: { leg: -88, nose: 96 }, dart: { leg: -88, nose: 96 },
};
const LEGS = [[PART.LEG_L, 'leg', [PART.AXLE_L, PART.AXLE_L2]], [PART.LEG_R, 'leg', [PART.AXLE_R, PART.AXLE_R2]], [PART.LEG_N, 'nose', [PART.AXLE_N]],
  [PART.LEG_L2, 'inner', [PART.AXLE_L3, PART.AXLE_L4]], [PART.LEG_R2, 'inner', [PART.AXLE_R3, PART.AXLE_R4]]];

const STICKS = new Set(['falcon', 'dart', 'wing']);

/** row-major 3x4 turn by `a` about the line through `at` along `axis`, written to o at offset i. */
function turn(o, i, at, axis, a) {
  const c = Math.cos(a), s = Math.sin(a), k = 1 - c, [x, y, z] = axis, [px, py, pz] = at;
  o[i] = c + x * x * k; o[i + 1] = x * y * k - z * s; o[i + 2] = x * z * k + y * s;
  o[i + 4] = y * x * k + z * s; o[i + 5] = c + y * y * k; o[i + 6] = y * z * k - x * s;
  o[i + 8] = z * x * k - y * s; o[i + 9] = z * y * k + x * s; o[i + 10] = c + z * z * k;
  o[i + 3] = px - o[i] * px - o[i + 1] * py - o[i + 2] * pz;
  o[i + 7] = py - o[i + 4] * px - o[i + 5] * py - o[i + 6] * pz;
  o[i + 11] = pz - o[i + 8] * px - o[i + 9] * py - o[i + 10] * pz;
}
const A = new Float64Array(12), B = new Float64Array(12), C = new Float64Array(12);
/** o[i..] = a * b, both row-major 3x4. */
function join(o, i, a, b) {
  for (let r = 0; r < 12; r += 4) for (let c = 0; c < 4; c++) o[i + r + c] = a[r] * b[c] + a[r + 1] * b[c + 4] + a[r + 2] * b[c + 8] + (c === 3 ? a[r + 3] : 0);
}

export class Rig {
  constructor(spec, state, hinges) {
    this.spec = spec;
    this.m = state.uParts.value;
    this.hinges = hinges;
    /** Stick and pedals -1..1 (roll right, nose up, yaw right), flaps and gear 0..1 (1 down), nose wheel (radians). */
    this.want = { roll: 0, pitch: 0, yaw: 0, flap: 0, gear: 1, steer: 0 };
    this.roll = this.pitch = this.yaw = this.flap = this.steer = 0;
    this.gear = 1;
    this.distance = 0; // metres rolled
    this.sag = 0; // metres the legs hang below where they stand on the ground
    this.spin = 0; this.blades = true;
    this.lost = new Set(); // parts broken off (flight-damage.js lostParts)
    this.dirty = true;
  }
  /** The hinges of the level of detail now drawn. */
  use(hinges) { this.hinges = hinges; this.dirty = true; }
  /** True once the legs and wheels are inside and out of sight. */
  get folded() { return !!FOLD[this.spec.id] && 1 - smooth(this.gear) > 0.985; }
  /** Where the main wheels stand: [metres out, metres aft] of each pair. */
  get mains() {
    return [PART.AXLE_R, PART.AXLE_R3].map((p) => this.hinges[p]?.at).filter(Boolean).map(([x, , z]) => [Math.abs(x), z]);
  }
  /** Ease toward `want`, about as fast as a pilot's hands, flap motors and gear jacks are. */
  step(dt) {
    const w = this.want, was = this.roll + this.pitch * 3 + this.yaw * 7 + this.flap * 11 + this.gear * 13 + this.steer * 17;
    this.roll = ease(this.roll, w.roll, 11, dt); this.pitch = ease(this.pitch, w.pitch, 9, dt); this.yaw = ease(this.yaw, w.yaw, 8, dt);
    this.steer = ease(this.steer, w.steer, 7, dt);
    this.flap += clamp(w.flap - this.flap, -dt / 3.5, dt / 3.5);
    this.gear += clamp(w.gear - this.gear, -dt / 3.2, dt / 2.6);
    if (Math.abs(this.roll + this.pitch * 3 + this.yaw * 7 + this.flap * 11 + this.gear * 13 + this.steer * 17 - was) > 1e-5) this.dirty = true;
    return this;
  }
  /** Roll the wheels d metres forward. */
  advance(d) { if (Math.abs(d) > 1e-5) { this.distance += d; this.dirty = true; } }
  props(angle, blades) {
    this.spin = angle; this.blades = blades;
    for (let p = PART.PROP1; p <= PART.PROP4; p++) if (this.hinges[p]) if (blades) this.part(p, angle); else this.m.fill(0, p * 12, p * 12 + 12);
  }
  part(p, angle) {
    const h = this.hinges[p];
    if (h) turn(this.m, p * 12, h.at, h.axis, angle);
  }
  /** Hide or show a part (the plain flight deck while the player sits in the detailed one). */
  hide(p, on) {
    this.m.fill(0, p * 12, p * 12 + 12);
    if (!on) this.m[p * 12] = this.m[p * 12 + 5] = this.m[p * 12 + 10] = 1;
  }
  /** Turn an instrument hand or a lever (cockpit parts, `dash`) and slide it dx to the right and dz aft. */
  hand(p, angle, dx = 0, dz = 0) {
    const h = this.dash?.[p], i = p * 12;
    if (!h) return;
    turn(this.m, i, h.at, h.axis, angle);
    this.m[i + 3] += dx; this.m[i + 11] += dz;
  }
  /** Both control wheels (or sticks) as the hands hold them: turned with the ailerons, drawn back with the elevator. */
  yokes() {
    const stick = STICKS.has(this.spec.id);
    for (const p of [PART.YOKE_L, PART.YOKE_R]) {
      const h = this.dash?.[p];
      if (!h) continue;
      if (stick) { turn(A, 0, h.at, [1, 0, 0], this.pitch * 0.2); turn(B, 0, h.at, h.axis, this.roll * 0.22); join(this.m, p * 12, A, B); } else this.hand(p, this.roll * 1.15, 0, 0.07 * this.pitch);
    }
  }
  /** Bring the part matrices up to date (called as the aircraft is drawn). */
  write() {
    if (!this.dirty) return;
    this.dirty = false;
    const { spec: { id }, hinges, roll, pitch, yaw, flap } = this, P = PART;
    const down = (v) => (v > 0 ? v * 0.75 : v); // ailerons go further up than down
    if (id === 'wing') {
      this.part(P.FLAP_L, (-pitch * 13 + roll * 9) * deg); this.part(P.FLAP_R, (-pitch * 13 - roll * 9) * deg);
      this.part(P.AIL_L, (-pitch * 8 + roll * 17) * deg); this.part(P.AIL_R, (-pitch * 8 - roll * 17) * deg);
      this.part(P.RUD_L, (roll * 7 + Math.max(0, -yaw) * 24) * deg); this.part(P.RUD_R, (-roll * 7 + Math.max(0, yaw) * 24) * deg);
    } else {
      this.part(P.AIL_L, down(roll) * 19 * deg); this.part(P.AIL_R, down(-roll) * 19 * deg);
      const mix = id === 'dart' ? 9 : id === 'falcon' ? 7 : 0, up = id === 'falcon' || id === 'dart' ? 13 : 21;
      this.part(P.ELEV_L, (-pitch * up + roll * mix) * deg); this.part(P.ELEV_R, (-pitch * up - roll * mix) * deg);
      const pair = !!hinges[P.RUD_R];
      this.part(P.RUD_R, yaw * 22 * deg); this.part(P.RUD_L, (pair ? -yaw : yaw) * 22 * deg);
      for (const p of [P.FLAP_L, P.FLAP_R, P.FLAPO_L, P.FLAPO_R]) this.part(p, flap * 32 * deg);
    }
    const fold = FOLD[id], t = fold ? 1 - smooth(this.gear) : 0;
    for (const [leg, kind, axles] of LEGS) {
      const h = hinges[leg], o = leg * 12;
      A.fill(0);
      if (!h) A[0] = A[5] = A[10] = 1;
      else if (t > 0.985) { /* folded away */ }
      else {
        const nose = kind === 'nose';
        if (nose && this.steer) turn(B, 0, h.at, fold ? [0, -1, 0] : h.axis, this.steer);
        else { B.fill(0); B[0] = B[5] = B[10] = 1; }
        if (!fold) A.set(B);
        else { turn(A, 0, h.at, h.axis, fold[kind] === undefined ? 0 : fold[kind] * t * deg); join(C, 0, A, B); A.set(C); }
        if (kind === 'leg' && fold?.lift) A[7] += fold.lift * t;
        A[7] -= this.sag * (1 - t);
      }
      this.m.set(A, o);
      for (const axle of axles) {
        const w = hinges[axle];
        if (!w) continue;
        turn(B, 0, w.at, w.axis, -this.distance / Math.max(0.1, w.at[1]));
        join(this.m, axle * 12, A, B);
      }
    }
    if (this.blades) this.props(this.spin, true);
    for (const p of this.lost) this.hide(p, true);
  }
}

const FLYING = new Set(['cruise', 'final', 'rotate']);
/** How much a bump in the air moves a type, against N5807R. */
const LIGHT = { sky: 1, falcon: 0.42, dart: 0.3, cargo: 0.42, twin: 0.34, wing: 0.3, jumbo: 0.2 };
/** Two slow waves that never quite repeat, about -1..1. */
const drift = (t, k) => (Math.sin(t * 1.13 * k + k * 5.1) + 0.7 * Math.sin(t * 2.31 * k + k) + 0.45 * Math.sin(t * 4.07 * k + 2.3 * k)) / 2.15;

/** Places a flown aircraft for the eye and works its controls from the flight state; the state itself stays as it is. */
export class FlightMotion {
  constructor(model) {
    this.model = model;
    this.t = 0;
    this.h = 0; this.v = 0; // the spring of the gear: metres above where it settles, and how fast
    this.air = 0; // 0 on the wheels .. 1 flying
    this.lean = 0; // nose down under braking, up under power
    this.last = null;
  }
  /**
   * y: height of the ground datum plus the flight's altitude, under the tyres; bank: as shown; still: reduced motion
   * (no bumps); wind: metres a second. Sets the model's place and attitude, its controls, gear and wheels.
   */
  place(dt, f, { y, bank, still = false, wind = 3 }) {
    const { model } = this, { rig, root, spec } = model, last = this.last ?? { bank: f.bank, speed: f.speed, climb: 0, flying: f.altitude > 0.3 };
    dt = Math.min(Math.max(dt, 0), 0.1);
    this.t += dt;
    const flying = f.altitude > 0.3 && (!f.phase || FLYING.has(f.phase)), light = LIGHT[spec.id] ?? 0.4, heavy = 1 - light;
    this.air = ease(this.air, flying ? 1 : 0, flying ? 1.4 : 9, dt);
    // touchdown: the gear takes the sink rate, gives, and pushes back once or twice
    if (!flying && last.flying) this.v = -clamp(Math.abs(last.climb) * 0.55, 0.5, 2.2) * (0.6 + 0.4 * light);
    const stiff = 62 - 30 * heavy, damping = 5.2 + 1.5 * heavy, was = this.h;
    for (let i = 0; i < 4; i++) { this.v += (-stiff * this.h - damping * this.v) * (dt / 4); this.h += this.v * (dt / 4); }
    if (was > 0.012 && this.h <= 0.012 && this.v < -0.12) f.bounceAt = this.t; // back on the tyres after a hop
    const rolling = flying ? 0 : Math.min(1, Math.abs(f.speed) / 38), k = still ? 0 : 1;
    const gust = k * this.air * light * (0.55 + Math.min(1.2, wind / 11)) * (0.65 + 0.35 * Math.min(1, 160 / Math.max(60, f.altitude)));
    const t = this.t, rough = k * rolling * (0.4 + 0.6 * light);
    const shake = k * (f.phase === 'start' && f.startT > 0.5 && f.startT < 3.1 && spec.prop ? 1 : 0);
    const slow = flying && !f.air ? clamp((0.86 * spec.speed - f.speed) / (0.45 * spec.speed), 0, 1) * Math.min(1, f.altitude / 6) : 0;
    this.lean = ease(this.lean, flying || !(dt > 0) ? 0 : clamp((f.speed - last.speed) / dt, -9, 6), 3.5, dt);
    const pitch = f.pitch + slow * 0.05 /* a hand-flown aircraft's own pitch has it already (flight-model.js) */ + Math.abs(Math.sin(bank)) * 0.02 + gust * 0.0075 * drift(t, 1.7) + rough * 0.0012 * drift(t * 6, 1.3) + this.lean * 0.0032 + this.h * 0.12;
    const roll = bank + gust * 0.021 * drift(t, 1.21) + rough * 0.0018 * drift(t * 7, 0.9) + shake * 0.006 * Math.sin(t * 43);
    const yaw = f.heading + gust * 0.006 * drift(t, 0.83);
    root.rotation.set(pitch, -yaw, -roll, 'YXZ');
    // turn about the middle of the body, not about the ground under the tyres
    root.position.set(0, -spec.height, 0).applyQuaternion(root.quaternion);
    const give = spec.id === 'sky' ? 0.4 : 1;
    root.position.x += f.x;
    root.position.y += y + spec.height + gust * 0.16 * drift(t, 0.94) + rough * 0.006 * drift(t * 9, 1.1) + (flying ? 0 : this.h * give);
    root.position.z += f.z;
    // hands and feet
    const [steer, lift] = f.stick ?? [0, 0], w = rig.want, turned = f.bank - last.bank, rate = dt > 0 ? Math.atan2(Math.sin(turned), Math.cos(turned)) / dt : 0; // past upside down too
    const down = !flying || f.altitude < 42;
    w.roll = clamp((f.returning ? 0 : 0.6 * steer) + (flying ? 1.1 * rate : 0) + gust * 0.12 * drift(t, 1.9), -1, 1);
    w.pitch = clamp((flying ? 0.5 : 0.65) * lift * (flying || f.speed > 15 ? 1 : 0) + (f.phase === 'final' && f.altitude < 12 ? 0.35 : 0) + (flying ? 0.35 * Math.abs(Math.sin(f.bank)) : 0) + gust * 0.08 * drift(t, 2.3), -1, 1);
    w.yaw = clamp(0.35 * steer + (flying ? 0.5 * rate : 0.5 * steer), -1, 1);
    w.steer = flying ? 0 : steer * 0.55 * (1 - 0.85 * Math.min(1, Math.abs(f.speed) / 30));
    w.gear = f.spec && down ? 1 : 0;
    w.flap = !f.spec ? 0 : f.phase === 'final' || f.phase === 'brake' ? 1 : f.phase === 'roll' || f.phase === 'rotate' ? 0.35
      : f.phase === 'ground' ? (f.speed > 14 ? 0.35 : f.touchdownAt != null ? 0.6 : 0) : flying && f.altitude < 90 && f.speed < 0.72 * spec.speed ? 0.7 : 0;
    rig.sag = ease(rig.sag, flying ? 0.09 : clamp(this.h, -0.16, 0.09) * give, 16, dt);
    rig.step(dt);
    if (!flying) rig.advance(f.speed * dt);
    if (Math.abs(this.v) > 0.004 || flying !== last.flying) rig.dirty = true;
    model.state.uAir.value.w = flying ? Math.max(0.12, 1 - f.altitude / 60) : 1;
    this.last = Object.assign(last, { bank: f.bank, speed: f.speed, climb: f.climb ?? 0, flying });
  }
}
