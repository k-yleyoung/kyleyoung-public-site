// Tyre forces and yaw dynamics for road vehicles. Pure: no DOM, no three.js, no clock, no randomness.
//
// A two-axle (bicycle) model with real inertia instead of a car that turns exactly as far as its wheels point:
//  - each axle carries its own normal load, shifted by braking and acceleration (pitch weight transfer),
//  - each axle's tyres follow a saturating slip curve that peaks near 7 degrees and falls away as they slide,
//  - braking and drive forces use up part of the same friction circle, so a hard stop or a wheelspinning launch
//    leaves less grip for cornering (ABS keeps some steering),
//  - lateral load transfer costs a little grip, more on tall vehicles, mostly at the front (limit understeer),
//  - the body has a yaw moment of inertia, so steering builds yaw over a fifth of a second,
//  - a light stability control, as on any modern car and weaker on slippery ground, trims yaw beyond what the
//    steering asks for, so a slide can be caught with opposite lock instead of turning into a spin.
// The result: front-drive cars push wide when overdriven or floored mid-corner, rear-drive cars can be steered on the
// throttle, a lift or a stab of the brakes mid-corner tucks the nose in, and a locked rear (handbrake) swings out.
//
// Frame: body axes, x forward and y to the right. `u` is the forward speed of the centre, `vy` its sideways speed, `r`
// the yaw rate (+ turns right, heading increasing), `delta` the front wheel angle (+ right).

const G = 9.81;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Peak tyre friction coefficient for each m/s² of the vehicle table's `grip`. */
export const TYRE_MU = 1 / G;
const CURVE_C = 1.45; // slip curve shape: falls to about 0.8 of peak in a full slide
const CURVE_PEAK = Math.tan(Math.PI / (2 * CURVE_C)); // B * alpha at the peak
const LOAD_SENSITIVITY = 0.15; // share of grip lost to the square of an axle's side-to-side load imbalance
const ABS_FLOOR = 0.3; // share of cornering grip anti-lock braking keeps on a fully braked axle
const SPIN_FLOOR = 0.25; // share left on a wheelspinning axle
const REAR_BRAKE_USE = 0.55; // brake proportioning: the rear never uses more than this share of its grip
const SLIDE_DRAG = 0.55; // a sliding tyre scrubs speed with this share of its lateral force times the slip
const LOCKED_MU = 0.82; // a locked wheel slides at this share of peak friction
const INNER = 4; // integration steps per 1/60 s physics step; stable down to walking pace
const HOLD_YAW = 11; // 1/s: how fast the body's turning follows a slide the player holds
const HOLD_SPIN = 2.8; // rad/s, the fastest it turns doing so
const YAW_ASSIST = 18; // 1/s: stability control trims yaw beyond what the tyres could sustain in a steady turn

/**
 * Layout per vehicle kind. `drive` is the share of drive torque at the front axle (1 front-drive, 0 rear-drive),
 * `front` the static share of weight on the front axle, `stiff` front/rear cornering stiffness scale (a softer front
 * understeers), `balance` front/rear peak grip scale, `peak` the slip angle (rad) of peak grip, `roll` the front axle's
 * share of the lateral load transfer, `tc` how much drive force traction control allows relative to the grip a driven
 * axle has left after its cornering load (below 1 holds the line, sports cars allow more, so the throttle steers them),
 * `esc` how far (in g of grip) stability control lets the yaw run past the turn the driver asks for before trimming it.
 */
export const LAYOUT = Object.freeze({
  car: Object.freeze({ drive: 1, front: 0.61, stiff: [0.82, 1.18], balance: [0.97, 1.03], peak: 0.13, roll: 0.64, tc: 0.95, esc: 0.12 }),
  suv: Object.freeze({ drive: 0.45, front: 0.56, stiff: [0.8, 1.2], balance: [0.97, 1.03], peak: 0.14, roll: 0.62, tc: 0.95, esc: 0.1 }),
  pickup: Object.freeze({ drive: 0, front: 0.58, stiff: [0.8, 1.2], balance: [0.97, 1.03], peak: 0.14, roll: 0.62, tc: 0.95, esc: 0.12 }),
  truck: Object.freeze({ drive: 0, front: 0.42, stiff: [0.78, 1.22], balance: [0.96, 1.04], peak: 0.15, roll: 0.55, tc: 0.95, esc: 0.08 }),
  police: Object.freeze({ drive: 0, front: 0.55, stiff: [0.86, 1.14], balance: [0.98, 1.02], peak: 0.12, roll: 0.6, tc: 1.02, esc: 0.2 }),
  coupe: Object.freeze({ drive: 0, front: 0.52, stiff: [0.9, 1.1], balance: [0.99, 1.01], peak: 0.11, roll: 0.58, tc: 1.12, esc: 0.35 }),
  roadster: Object.freeze({ drive: 0, front: 0.5, stiff: [0.9, 1.1], balance: [0.99, 1.01], peak: 0.11, roll: 0.58, tc: 1.12, esc: 0.35 }),
  rally: Object.freeze({ drive: 0.5, front: 0.6, stiff: [0.86, 1.14], balance: [0.98, 1.02], peak: 0.12, roll: 0.6, tc: 1.08, esc: 0.4 }),
  // Two wheels: round tyres that take lean, not body roll; the rider holds the line instead of stability control.
  cruiser: Object.freeze({ drive: 0, front: 0.47, stiff: [1, 1.06], balance: [1, 1.02], peak: 0.12, roll: 0.5, tc: 1.05, esc: 0.35 }),
  dirtbike: Object.freeze({ drive: 0, front: 0.5, stiff: [1, 1.1], balance: [1, 1.05], peak: 0.15, roll: 0.5, tc: 1, esc: 0.3 }),
  sportbike: Object.freeze({ drive: 0, front: 0.51, stiff: [1.08, 1.14], balance: [1, 1.03], peak: 0.1, roll: 0.5, tc: 1, esc: 0.25 }),
  standard: Object.freeze({ drive: 0, front: 0.47, stiff: [1, 1.07], balance: [1, 1.03], peak: 0.12, roll: 0.5, tc: 1.05, esc: 0.35 }),
  mountainbike: Object.freeze({ drive: 0, front: 0.44, stiff: [1, 1.12], balance: [1, 1.05], peak: 0.14, roll: 0.5, tc: 0.95, esc: 0.25 }),
  bicycle: Object.freeze({ drive: 0, front: 0.38, stiff: [1, 1.12], balance: [1, 1.05], peak: 0.13, roll: 0.5, tc: 0.95, esc: 0.25 }),
});

const chassisCache = new WeakMap();

/**
 * Derived chassis constants for a handling spec (cached per spec object). `kind` picks the layout; a spec may
 * override `drive`, `frontWeight` and `cgHeight`.
 */
export function chassisOf(s, kind) {
  let ch = chassisCache.get(s);
  if (ch) return ch;
  const lay = LAYOUT[kind] ?? LAYOUT.car;
  const L = s.wheelbase;
  const front = s.frontWeight ?? lay.front;
  const b = L * front; // centre to rear axle
  const a = L - b; // centre to front axle
  const m = s.mass;
  const drive = s.drive ?? lay.drive;
  const peakF = lay.peak / lay.stiff[0], peakR = lay.peak / lay.stiff[1];
  // Cornering stiffness per unit friction (N/rad) and the linear understeer gradient (rad per m/s² at mu = 1).
  const stiffF = lay.balance[0] * m * G * b / L * CURVE_C * CURVE_PEAK / peakF;
  const stiffR = lay.balance[1] * m * G * a / L * CURVE_C * CURVE_PEAK / peakR;
  ch = Object.freeze({
    L, a, b, m, drive,
    iz: 0.85 * m * a * b, // yaw inertia: dynamic index k²/(ab) of a road car
    hcg: s.cgHeight ?? 0.36 * s.height,
    track: s.bike ? 1e3 : Math.max(0.8, s.width - 0.3),
    nf: m * G * b / L, nr: m * G * a / L, // static axle loads (N)
    peakF, peakR, muF: lay.balance[0], muR: lay.balance[1], roll: lay.roll, tc: lay.tc, esc: lay.esc,
    understeer: m / L * (b / stiffF - a / stiffR),
  });
  chassisCache.set(s, ch);
  return ch;
}

/** Normalised lateral force of a tyre at slip angle `alpha` (rad), odd, 1 at `peak`, about 0.8 fully sideways. */
export function tyreCurve(alpha, peak) {
  return Math.sin(CURVE_C * Math.atan(CURVE_PEAK * alpha / peak));
}

// The friction left for cornering on an axle carrying longitudinal force fx (N) out of capacity cap (N).
function cornering(cap, fx, floor) {
  const used = Math.abs(fx);
  if (used <= 0) return cap;
  const left = cap * cap - used * used;
  const least = floor * cap;
  return left > least * least ? Math.sqrt(left) : least;
}

/**
 * Split a longitudinal force (N, + forward) between the axles.
 * Drive torque follows the layout, service brakes are proportioned by load with the rear held below lock-up,
 * and engine braking goes through the driven wheels. Traction control trims drive torque that the cornering
 * load (`side`, m/s²) leaves no grip for.
 * @returns {[number, number, number, number]} front force, rear force, floor share for the friction circle, and
 *   the drive force traction control removed (N)
 * @param {number} [tc] traction control's allowance, the layout's own unless a driver has turned it down
 * @param {number} [carry] the least share of the drive force it leaves (a slide held on the throttle)
 */
export function axleForces(ch, force, braking, nf, nr, capF, capR, side = 0, out = [0, 0, 0, 0], tc = ch.tc, carry = 0) {
  out[3] = 0;
  if (braking && force < 0) {
    const want = -force;
    const rear = Math.min(want * nr / (nf + nr) * 0.85, REAR_BRAKE_USE * capR);
    out[0] = -(want - rear); out[1] = -rear; out[2] = ABS_FLOOR;
    return out;
  }
  let front = force * ch.drive, rear = force * (1 - ch.drive);
  if (force > 0) {
    const turn = ch.m * Math.abs(side);
    const needF = turn * ch.b / ch.L, needR = turn * ch.a / ch.L;
    const leftF = tc * Math.sqrt(Math.max(0, capF * capF - needF * needF));
    const leftR = tc * Math.sqrt(Math.max(0, capR * capR - needR * needR));
    const keep = Math.max(carry, Math.min(1, front > leftF ? leftF / front : 1, rear > leftR ? leftR / rear : 1));
    out[3] = force * (1 - keep);
    front *= keep; rear *= keep;
  }
  out[0] = front; out[1] = rear; out[2] = SPIN_FLOOR;
  return out;
}

const forces = [0, 0, 0, 0];

/**
 * Integrate the lateral and yaw motion of one physics step. Mutates and returns `st`:
 * `{u, vy, r}` in, the same out, plus `turn` (heading change, rad), `ay` (lateral acceleration, m/s²), `scrub` (speed
 * lost to sliding) and `cut` (drive force removed by traction control, N; already taken off `u`).
 * @param {object} st state: u, vy (centre), r (tyre yaw rate), crash (extra spin from a collision, rad/s)
 * @param {object} ch chassisOf()
 * @param {{delta:number, mu:number, muFront?:number, muRear?:number, lock:number, ax:number, force:number,
 *   braking:boolean, peak?:number, yawLimit?:number}} c delta front wheel angle, mu peak friction (both axles) before
 *   layout balance, lock 0..1 rear lock from the handbrake, ax filtered longitudinal acceleration for load transfer
 *   (m/s²), force the longitudinal tyre force (N) and whether it is service braking, peak a scale on the slip angle of
 *   peak grip (loose ground peaks later), yawLimit the yaw rate (rad/s) beyond which stability control damps it,
 *   yawRef the yaw rate the driver's steering asks for and yawSlack how far beyond it (away from zero) the yaw may run,
 *   slideGuard the rear slip angle (rad) beyond which the body may not out-turn its path, assist 0..1 the strength of
 *   that stability control (it brakes single wheels, so it can do less on slippery ground); for the player's car
 *   (drive-character.js) also tc traction control's allowance, and a slide being held: hold 0..1 how firmly, aim the rear
 *   slip angle (rad, signed) it settles at, holdRate how fast (1/s) carry the share of the drive it
 *   keeps and scrub how much of its speed it costs (1 the usual)
 * @param {number} h seconds
 */
export function tyreStep(st, ch, c, h) {
  const { a, b, m, iz, hcg, track } = ch;
  const transfer = clamp(m * c.ax * hcg / ch.L, -0.6 * ch.nf, 0.6 * ch.nr);
  const nf = ch.nf - transfer, nr = ch.nr + transfer;
  const muF = c.mu * ch.muF * (c.muFront ?? 1), muR = c.mu * ch.muR * (c.muRear ?? 1);
  const capF = muF * nf, capR = muR * nr;
  axleForces(ch, c.force, c.braking, nf, nr, capF, capR, st.u * st.r, forces, c.tc || ch.tc, c.carry || 0);
  const latF = cornering(capF, forces[0], forces[2]);
  const latR = cornering(capR, forces[1], forces[2]);
  const lock = clamp(c.lock, 0, 1);
  const cosd = Math.cos(c.delta), sind = Math.sin(c.delta);
  const peakF = ch.peakF * (c.peak ?? 1), peakR = ch.peakR * (c.peak ?? 1);
  const yawLimit = c.yawLimit > 0 ? c.yawLimit : Infinity;
  const ref = Number.isFinite(c.yawRef) ? c.yawRef : 0, slack = c.yawSlack >= 0 ? c.yawSlack : Infinity;
  const high = Math.min(yawLimit, Math.max(ref, 0) + slack), low = Math.max(-yawLimit, Math.min(ref, 0) - slack);
  const guard = c.slideGuard > 0 ? c.slideGuard : Infinity;
  const hold = c.hold > 0 ? Math.min(1, c.hold) : 0;
  // While a slide is held, the driver's angle replaces what stability control would allow.
  const settle = Math.exp(-YAW_ASSIST * clamp(c.assist ?? 1, 0, 1) * (1 - hold) * h / INNER);
  const follow = hold ? 1 - Math.exp(-HOLD_YAW * hold * h / INNER) : 0, drag = SLIDE_DRAG * (c.scrub ?? 1);
  const dt = h / INNER;
  let { u, vy, r } = st;
  let turn = 0, ay = 0, scrub = 0;
  if (forces[3] > 0 && u > 0) u = Math.max(0, u - forces[3] / m * h);
  for (let i = 0; i < INNER; i++) {
    // The body (and the velocity's frame) rotates with the tyre yaw and any collision spin.
    const rot = (r + st.crash) * dt;
    if (rot) {
      const cr = Math.cos(rot), sr = Math.sin(rot);
      const nu = u * cr + vy * sr;
      vy = vy * cr - u * sr;
      u = nu;
    }
    turn += rot;
    const speed = Math.max(Math.abs(u), 2);
    // Sideways load transfer at the current cornering load costs grip on the more heavily loaded side's axle.
    const shift = Math.abs(u * r) * m * hcg / track;
    const df = ch.roll * shift / (0.5 * nf), dr = (1 - ch.roll) * shift / (0.5 * nr);
    const capFy = latF * (1 - LOAD_SENSITIVITY * Math.min(1, df * df));
    const capRy = latR * (1 - LOAD_SENSITIVITY * Math.min(1, dr * dr));
    // Slip angles of the contact patches. The front tyre is measured in its own steered frame.
    const vf = vy + a * r, vr = vy - b * r;
    const along = u * cosd + vf * sind;
    const across = vf * cosd - u * sind;
    const alphaF = Math.atan2(across, Math.max(Math.abs(along), 2));
    const alphaR = Math.atan2(vr, speed);
    const fy = -capFy * tyreCurve(alphaF, peakF);
    // A locked rear wheel slides: friction opposes the patch's sideways motion only in proportion to it.
    let ry = -capRy * tyreCurve(alphaR, peakR);
    if (lock > 0) ry = (1 - lock) * ry - lock * LOCKED_MU * muR * nr * Math.sin(alphaR);
    const lateral = fy * cosd + ry;
    ay = lateral / m;
    vy += ay * dt;
    r += (a * fy * cosd - b * ry) / iz * dt;
    if (r > high) r = high + (r - high) * settle;
    else if (r < low) r = low + (r - low) * settle;
    // Past the guard angle stability control stops the body turning faster than the path, so a slide that is not
    // held on the handbrake cannot keep deepening into a spin.
    if (Math.abs(alphaR) > guard && r * alphaR < 0) {
      const path = Math.abs(ay) / speed;
      if (Math.abs(r) > path) r = Math.sign(r) * (path + (Math.abs(r) - path) * settle);
    }
    if (hold) {
      // Turn with the path, and a little faster or slower until the rear is as far out as the driver asks.
      const slip = Math.atan2(vy, speed), path = (ay * Math.cos(slip) - c.ax * Math.sin(slip)) / Math.hypot(speed, vy);
      r += (clamp(path + c.holdRate * (alphaR - c.aim), -HOLD_SPIN, HOLD_SPIN) - r) * follow;
    }
    // The steered front tyre's force has a component along the body, and a sliding tyre scrubs speed.
    const slide = drag * (Math.abs(fy * Math.sin(alphaF)) + Math.abs(ry * Math.sin(alphaR))) / m * dt;
    const before = u;
    u -= fy * sind / m * dt;
    if (u > 0) u = Math.max(0, u - slide);
    else if (u < 0) u = Math.min(0, u + slide);
    if (before * u < 0) u = 0;
    scrub += Math.abs(before) - Math.abs(u);
  }
  st.u = u; st.vy = vy; st.r = r; st.turn = turn; st.ay = ay; st.scrub = scrub; st.cut = forces[3];
  return st;
}
