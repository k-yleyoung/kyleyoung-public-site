// How each gun handles in the player's hands, pure (no DOM, no three.js, no clock): how far the view
// kicks and which way it walks, how the cone opens from the hip, on the move and with each shot, how
// soon a weapon is up and on target, and where a shot through the crosshair goes. The looks of a shot
// (flash, smoke, casing, shake) are combat-fx.js GUN_FEEL; damage, rate and range are combat.js WEAPONS.

/**
 * kick: radians the view rises on the first aimed shot; hold: the share of it later shots of a string
 * add (the grip tightens), reached after `grip` shots; side: radians the view walks sideways, times the
 * entry of `path` for that shot (a pattern to learn, the same every time) plus `loose` of it at random;
 * back: the share of the climb that eases back by itself once the string ends.
 * bloom: radians each shot opens the cone, up to `most`, closing at `settle` per second.
 * hip / move: radians added when not aiming, and at a full run; true: the share of the weapon's own
 * spread left on a settled, aimed first shot (guns with pellets keep their pattern).
 * draw / up: seconds until a drawn weapon can fire, and until aiming is steady.
 */
const H = (o) => Object.freeze({ hold: 1, grip: 1, loose: 0.35, back: 0.7, ...o, path: Object.freeze(o.path) });
export const HANDLING = Object.freeze({
  pistol: H({ kick: 0.022, side: 0.006, path: [0.3, -0.4, 0.5, -0.2, 0.6, -0.5], loose: 0.6, bloom: 0.011, most: 0.036, settle: 5, hip: 0.024, move: 0.02, true: 0.35, draw: 0.1, up: 0.13 }),
  revolver: H({ kick: 0.05, side: 0.011, path: [0.6, 0.3, 0.8], loose: 0.4, bloom: 0.02, most: 0.045, settle: 3.4, hip: 0.03, move: 0.024, true: 0.3, draw: 0.14, up: 0.17 }),
  smg: H({ kick: 0.0095, hold: 0.62, grip: 5, side: 0.0052, path: [0.2, 0.5, 0.9, 0.6, 0.1, -0.4, -0.7, -0.3, 0.3, 0.8], bloom: 0.004, most: 0.024, settle: 6.5, hip: 0.017, move: 0.012, true: 0.5, draw: 0.12, up: 0.15 }),
  shotgun: H({ kick: 0.066, side: 0.012, path: [0.7, -0.5, 0.6], bloom: 0, most: 0, settle: 4, hip: 0.014, move: 0.016, true: 1, draw: 0.2, up: 0.2 }),
  doublebarrel: H({ kick: 0.082, side: 0.016, path: [0.8, -0.8], bloom: 0.01, most: 0.02, settle: 4, hip: 0.016, move: 0.018, true: 1, draw: 0.2, up: 0.21 }),
  rimfire: H({ kick: 0.0055, side: 0.002, path: [0.5, -0.5], loose: 0.6, bloom: 0.0035, most: 0.012, settle: 6, hip: 0.026, move: 0.022, true: 0.3, draw: 0.17, up: 0.18 }),
  rifle: H({ kick: 0.0135, hold: 0.55, grip: 6, side: 0.0056, path: [0.1, 0.2, 0.5, 0.8, 0.6, 0.1, -0.4, -0.8, -0.6, -0.1, 0.4, 0.7], bloom: 0.004, most: 0.026, settle: 5, hip: 0.042, move: 0.034, true: 0.3, draw: 0.2, up: 0.21 }),
  compact: H({ kick: 0.0125, hold: 0.62, grip: 5, side: 0.0068, path: [-0.2, -0.5, -0.8, -0.3, 0.4, 0.9, 0.7, 0, -0.6, -0.9], bloom: 0.005, most: 0.03, settle: 5.5, hip: 0.032, move: 0.026, true: 0.4, draw: 0.16, up: 0.18 }),
  hunting: H({ kick: 0.06, side: 0.01, path: [0.6, 0.4], bloom: 0, most: 0, settle: 4, hip: 0.08, move: 0.055, true: 0.4, draw: 0.24, up: 0.28 }),
  sniper: H({ kick: 0.055, side: 0.008, path: [-0.5, -0.7], bloom: 0, most: 0, settle: 4, hip: 0.1, move: 0.065, true: 0.4, draw: 0.28, up: 0.32 }),
});

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const mix = (a, b, k) => a + (b - a) * k;
const RUN = 6.6; // m/s at which `move` counts in full (avatar.js run)
const STRING = 0.22; // s after the next shot was due before a string of shots starts over
/** The view rises less for a crouched shooter, and for thumbs that cannot pull down as fast as a mouse. */
export const KICK_SCALE = Object.freeze({ crouch: 0.75, hip: 1.1, keys: 1, pad: 0.75, touch: 0.6 });

/**
 * What a shot does to the view: shot `n` (0 first) of a string.
 * @returns {[number, number]} [radians up, radians to the right]
 */
export function shotKick(weapon, n = 0, { aim = 1, crouch = 0, device = 'keys' } = {}, rnd = Math.random) {
  const h = HANDLING[weapon];
  if (!h) return [0, 0];
  const k = mix(KICK_SCALE.hip, 1, clamp(aim, 0, 1)) * mix(1, KICK_SCALE.crouch, clamp(crouch, 0, 1)) * (KICK_SCALE[device] ?? 1);
  const up = h.kick * mix(1, h.hold, Math.min(1, n / h.grip)) * (0.93 + 0.14 * rnd());
  const walk = h.path[n % h.path.length] * (1 - h.loose) + (rnd() * 2 - 1) * h.loose;
  return [up * k, h.side * walk * k];
}

/**
 * The cone a shot leaves in now. sway moves the whole shot (combat.js fire `sway`), scale multiplies
 * the weapon's own spread.
 * @param {string} weapon
 * @param {{aim?: number, speed?: number, air?: boolean, crouch?: number, blind?: boolean, bloom?: number}} s
 *   aim: 0 from the hip .. 1 on target; speed m/s; blind: round a corner without looking
 * @returns {{sway: number, scale: number}}
 */
export function shotCone(weapon, { aim = 0, speed = 0, air = false, crouch = 0, blind = false, bloom = 0 } = {}, out = {}) {
  const h = HANDLING[weapon];
  out.sway = 0; out.scale = 1;
  if (!h) return out;
  const a = clamp(aim, 0, 1), v = clamp(speed / RUN, 0, 1.5), low = 1 - 0.25 * clamp(crouch, 0, 1);
  const stance = (h.hip * (1 - a) + h.move * v * mix(1, 0.55, a)) * low + (air ? 0.05 : 0) + (blind ? 0.05 : 0);
  out.sway = Math.min(0.19, stance + bloom); // other players' games accept a hit within 0.2 rad of the shot
  // The first aimed shot from a steady stand goes where the crosshair points.
  const calm = a * clamp(1 - (stance + bloom) / 0.006, 0, 1);
  out.scale = mix(1, h.true, calm);
  return out;
}

/** The view's recoil and the cone's bloom through a string of shots. The view's pitch grows downward (roam.js cam). */
export class Recoil {
  constructor() { this.reset(); }

  reset() {
    this.up = this.right = 0; // still to be put into the view
    this.owedUp = this.owedRight = 0; // to ease back
    this.bloom = 0;
    this.n = 0;
    this.weapon = null;
    this.quiet = Infinity; // s since the last shot
    this.gap = 0; // s between shots of this weapon
  }

  shot(weapon, rate, state, rnd = Math.random) {
    const h = HANDLING[weapon];
    if (!h) return;
    this.gap = 1 / Math.max(0.1, rate || 1);
    if (weapon !== this.weapon || this.quiet > this.gap + STRING) this.n = 0;
    const [up, right] = shotKick(weapon, this.n, state, rnd);
    this.weapon = weapon;
    this.n += 1;
    this.quiet = 0;
    this.up += up;
    this.right += right;
    this.bloom = Math.min(Math.max(h.most, this.bloom), this.bloom + h.bloom);
  }

  /**
   * One frame. `pulled`/`turned`: how far the player moved the view down and to the right since the
   * last step: a pull against the climb pays it off, so the view does not sink below the target after.
   * @returns {[number, number]} [change of cam.pitch, change of cam.yaw]
   */
  step(dt, pulled = 0, turned = 0) {
    if (!(dt > 0)) return [0, 0];
    this.quiet += dt;
    const h = HANDLING[this.weapon];
    if (pulled > 0) this.owedUp = Math.max(0, this.owedUp - pulled);
    if (turned * this.owedRight < 0) this.owedRight = Math.abs(turned) >= Math.abs(this.owedRight) ? 0 : this.owedRight + turned;
    const land = 1 - Math.exp(-dt * 55);
    const up = this.up * land, right = this.right * land;
    this.up -= up;
    this.right -= right;
    const share = h?.back ?? 0.7;
    this.owedUp += up * share;
    this.owedRight += right * share;
    // Little comes back while the trigger is held; the rest once the string ends.
    const rate = this.quiet < this.gap + 0.05 ? 1.6 : 8.5;
    const ease = 1 - Math.exp(-dt * rate);
    const down = this.owedUp * ease, left = this.owedRight * ease;
    this.owedUp -= down;
    this.owedRight -= left;
    this.bloom *= Math.exp(-dt * (h?.settle ?? 4));
    if (this.bloom < 1e-5) this.bloom = 0;
    return [down - up, right - left];
  }
}

/** The aim coming up (0..1) over the weapon's `up` seconds, and going down again in a tenth of a second. */
export function aimStep(k, aiming, weapon, dt) {
  const up = HANDLING[weapon]?.up ?? 0.15;
  return clamp((k || 0) + (aiming ? dt / up : -dt / 0.1), 0, 1);
}

/** Seconds a newly drawn weapon takes before it can fire. */
export const drawTime = (weapon) => HANDLING[weapon]?.draw ?? 0.09;

/**
 * How far along the camera's line `ro + f t` the player's own body ends: anything nearer lies beside or
 * behind them and must not be aimed at. Also tells whether the line runs through the body itself (the
 * plain following camera looks at the player's head), in which case the crosshair marks no target.
 * @param {number[]} ro camera @param {number[]} f unit view direction
 * @param {{x: number, y: number, z: number}} body feet
 * @returns {{from: number, through: boolean}}
 */
export function clearOfBody(ro, f, body, height = 1.8) {
  const flat = f[0] * f[0] + f[2] * f[2];
  if (flat < 1e-6) return { from: 0, through: true };
  const dx = body.x - ro[0], dz = body.z - ro[2];
  const t = (dx * f[0] + dz * f[2]) / flat;
  const off = Math.hypot(dx - f[0] * t, dz - f[2] * t), y = ro[1] + f[1] * t - body.y;
  return { from: Math.max(0, t + 0.35), through: t > 0 && off < 0.24 && y > -0.1 && y < height + 0.25 };
}

/**
 * The point under the crosshair: the nearest of what `solid(from, max)` and `person(from, max)` report
 * as distances along the camera's line (Infinity for nothing), starting past the player's body.
 */
export function crosshairPoint(ro, f, from, range, solid, person) {
  const o = [ro[0] + f[0] * from, ro[1] + f[1] * from, ro[2] + f[2] * from];
  const t = Math.min(solid(o, range), person(o, range), range);
  return { point: [o[0] + f[0] * t, o[1] + f[1] * t, o[2] + f[2] * t], distance: from + t };
}

/** Half the crosshair's opening in pixels for a cone of `angle` radians: what it shows is where shots land. */
export function crosshairGap(angle, fovDeg, screenHeight) {
  const px = (Math.tan(Math.min(0.6, Math.max(0, angle))) / Math.tan((clamp(fovDeg, 5, 120) * Math.PI) / 360)) * (screenHeight / 2);
  return Math.round(clamp(px, 3, screenHeight * 0.2));
}
