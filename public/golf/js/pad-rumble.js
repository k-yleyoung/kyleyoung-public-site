// The controller in your hands shakes with the car: crashes, kerbs and landings as knocks, gravel, a sliding tyre and the
// anti-lock brakes as a steady tremble. A browser or controller without motors is left alone, and the comfort setting
// "Controller vibration" switches it off. No clock of its own; drive-play.js calls it while the player drives with a pad.
import { firstPad } from './gamepad.js';
import { SURFACE } from './config.js';
import { LOOSE } from './ground-grip.js';
import { looseGroundAt } from './vehicle.js';

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const ramp = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const RUMBLE = Object.freeze({
  every: .08,   // s between two orders to the motors: a new one replaces the last
  lasts: 130,   // ms each runs, a little longer so they join up; it stops by itself when the orders stop
  fade: 7,      // how fast a knock dies away, per second
  least: .03,   // weaker than this is silence
});

/** How rough each kind of ground feels in the hands: 0 is glass, 1 a gravel road. */
export const ROUGH = Object.freeze({ asphalt: .16, concrete: .26, path: .3, gravel: 1, grass: 1.15, sand: .7 });

/** ROUGH of the ground under a vehicle; `surface` is the street surface there. */
export function roughness(world, v, surface) {
  const code = looseGroundAt(world, v.x, v.z);
  if (code) return code === LOOSE.GRAVEL ? ROUGH.gravel : ROUGH.concrete;
  return surface === SURFACE.ROAD ? ROUGH.asphalt : surface === SURFACE.PATH ? ROUGH.path : surface === SURFACE.SAND ? ROUGH.sand : ROUGH.grass;
}

/** What the tyres give the hands while nothing is hit: {strong, weak}, 0 to 1. `rough` is ROUGH of the ground. */
export function steadyRumble(v, rough, out = {}) {
  const speed = Math.hypot(v.speed || 0, v.lat || 0), down = !(v.air > 0) && !v.wrecked;
  const slide = ramp(2, 9, Math.abs(v.lat || 0));
  out.strong = down ? .16 * ramp(.45, 1.1, rough) * ramp(3, 20, speed) + .1 * slide : 0;
  out.weak = down ? clamp(.3 * ramp(.45, 1.1, rough) * ramp(2, 16, speed) + .22 * slide + .3 * (v.abs || 0) + .16 * (v.wheelspin || 0) + .05 * ramp(35, 60, speed), 0, .5) : 0;
  return out;
}

export class PadRumble {
  /** @param {{getGamepads?: () => ArrayLike<object|null>|null}} [nav] usually `navigator` */
  constructor(nav = globalThis.navigator) { this.nav = nav; this.knock = 0; this.sharp = 0; this.wait = 0; this.steady = { strong: 0, weak: 0 }; }

  /** Something was hit, `hard` 0 to 1; `sharp` more of the small motor (a kerb) than the big one (a wall). */
  hit(hard, sharp = 0) {
    if (hard <= this.knock) return;
    this.knock = clamp(hard, 0, 1); this.sharp = clamp(sharp, 0, 1);
    this.wait = 0; // now, not with the next order
  }

  /** @param {number} dt seconds @param {object} v the vehicle driven @param {number} rough ROUGH of the ground under it */
  step(dt, v, rough) {
    this.wait -= dt;
    if (this.wait <= 0) {
      const { strong, weak } = steadyRumble(v, rough, this.steady);
      const s = clamp(strong + this.knock * (1 - .55 * this.sharp), 0, 1), w = clamp(weak + this.knock * (.45 + .4 * this.sharp), 0, 1);
      if (Math.max(s, w) > RUMBLE.least) this.#play(s, w);
      this.wait = RUMBLE.every;
    }
    this.knock = this.knock < .02 ? 0 : this.knock * Math.exp(-RUMBLE.fade * dt);
  }

  #play(strongMagnitude, weakMagnitude) {
    const motor = firstPad(this.nav)?.vibrationActuator;
    try { motor?.playEffect?.('dual-rumble', { startDelay: 0, duration: RUMBLE.lasts, strongMagnitude, weakMagnitude })?.catch?.(() => {}); } catch { /* this controller has no such motor */ }
  }
}
