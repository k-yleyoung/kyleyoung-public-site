// Camera feel that nothing else gives: the ground shaking under a passing train or a low aircraft, the
// pipelines' depth of field while aiming and in a selfie, and the switch for film grain. roam.js calls
// frame() first in every draw and turn() once the street camera is placed.
//
// Separate and unchanged: the crash kick (roam.js), the car's own pitch and roll (drive-play.js), recoil and
// blasts (combat-gun-motion.js, combat-fx.js) and aircraft (flight-camera.js). The shake here is one capped
// sum for someone on foot, is off with reduced motion and never moves the camera while a gun is up, so the
// aim point stays where it is. Everything above CameraFeel is pure: no DOM, no three.js, no clock.

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ramp = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const SHAKE = Object.freeze({
  pitch: .0075, yaw: .004, roll: .006, // radians at the cap: 0.43, 0.23 and 0.34 degrees
  rise: 9, fall: 3.5,                  // how fast the level follows the rumble, per second
  trainReach: 38, trainSpeed: 22,      // m, m/s: nothing beyond the reach; the full share from this speed
  aircraftReach: 150,                  // m, measured to the aircraft itself
  every: 4,                            // frames between looks at what is near
});

/**
 * Metres from a point to a train (train-pose.js: one centre a car, in order): to the line through its cars, so a
 * coupling passing is as near as a car. TrainRoam.distance, made for sound, reads every third car only.
 */
export function trainDistance(body, x, z) {
  const n = body.count;
  let best = Infinity;
  for (let i = 0; i < n; i++) {
    const ax = body.x[i], az = body.z[i];
    let dx = x - ax, dz = z - az;
    if (i + 1 < n) {
      const bx = body.x[i + 1] - ax, bz = body.z[i + 1] - az, len = bx * bx + bz * bz;
      const t = len > 0 ? clamp((dx * bx + dz * bz) / len, 0, 1) : 0;
      dx -= t * bx; dz -= t * bz;
    }
    const d = dx * dx + dz * dz;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/** How hard the ground shakes `distance` m from a train moving at `speed` m/s, 0 to 1. */
export function trainRumble(distance, speed) {
  const near = 1 - ramp(4, SHAKE.trainReach, distance);
  return .85 * near * near * ramp(.5, SHAKE.trainSpeed, Math.abs(speed));
}

/** A low aircraft `distance` m away at `power` 0 to 1 (throttle, less for a small one), 0 to 1. */
export function aircraftRumble(distance, power = 1) {
  const near = 1 - ramp(15, SHAKE.aircraftReach, distance);
  return .7 * near * near * clamp(power, 0, 1);
}

/** One capped shake for every steady source passed to step(). */
export class CameraShake {
  constructor() {
    this.level = 0; // 0 to 1, what the camera gets this frame
    this.t = 0;
    this.out = { pitch: 0, yaw: 0, roll: 0 };
  }

  /**
   * @param {number} dt seconds
   * @param {{rumble?: number, reduced?: boolean, aiming?: boolean}} [frame] rumble: the steady sources, summed
   * @returns {{pitch: number, yaw: number, roll: number}} radians to turn the camera by this frame (one reused object)
   */
  step(dt, { rumble = 0, reduced = false, aiming = false } = {}) {
    const o = this.out;
    this.t += dt;
    const want = reduced || aiming ? 0 : clamp(rumble, 0, 1);
    let level = reduced || aiming ? 0 : want + (this.level - want) * Math.exp(-(want > this.level ? SHAKE.rise : SHAKE.fall) * dt);
    if (want === 0 && level < 1e-4) level = 0;
    this.level = level;
    if (level === 0) {
      o.pitch = o.yaw = o.roll = 0;
      return o;
    }
    // Two sines a side that never line up: 4 to 10 Hz, the rattle of a window frame.
    const t = this.t;
    o.pitch = SHAKE.pitch * level * (.6 * Math.sin(37.1 * t) + .4 * Math.sin(53.7 * t + 1.9));
    o.yaw = SHAKE.yaw * level * (.6 * Math.sin(41.3 * t + 2.3) + .4 * Math.sin(23.9 * t + .4));
    o.roll = SHAKE.roll * level * (.6 * Math.sin(29.3 * t + .7) + .4 * Math.sin(61.9 * t + 4.1));
    return o;
  }
}

export const FOCUS = Object.freeze({
  aim: .3,                           // strength while aiming, on the near foreground only
  margin: .5,                        // m beyond the player that is certain to stay sharp
  nearest: .6,                       // m: the closest a focus is ever set
  reach: 3,                          // m: the farthest the lens is taken to be from the player
  selfie: .22, selfieDistance: 1,    // a light portrait blur focused on the head (phone-system.js holds the phone .95 m away)
  rise: 7, fall: 9,                  // per second
});

/**
 * The share (0 to 1) of the pipelines' widest blur at `z` m for a focus: the same sum as blur() in
 * city-lighting.js and gfx-webgl-post.js, which multiply it by 14 pixels. A near-only focus leaves its own
 * distance and everything beyond it sharp.
 */
export function focusBlur(z, { distance, strength, near }) {
  if (!(strength > 0) || !(distance > 0)) return 0;
  const d = 1 - distance / Math.max(z, .01);
  return clamp(strength * (near ? Math.max(-d, 0) : Math.abs(d)), 0, 1);
}

/** When play gets depth of field, eased so it never jumps. `distance`, `strength` and `near` go to setFocus. */
export class PlayFocus {
  constructor() {
    this.distance = 0;
    this.strength = 0;
    this.near = false;
  }

  /**
   * @param {number} dt seconds
   * @param {{aiming?: boolean, arm?: number, selfie?: boolean, scoped?: boolean, option?: string, pipeline?: boolean}} [state]
   *   arm: metres from the lens to the player; scoped: looking through a riflescope; option: 'off' turns
   *   it off; pipeline: false on the low setting, which has no final pass
   */
  step(dt, { aiming = false, arm = 1.8, selfie = false, scoped = false, option = 'on', pipeline = true } = {}) {
    let want = 0, distance = this.distance, near = this.near;
    if (option !== 'off' && pipeline && !scoped) {
      if (selfie) {
        want = FOCUS.selfie; distance = FOCUS.selfieDistance; near = false;
      } else if (aiming) {
        // Only what stands between the lens and the player: the target is always beyond both.
        want = FOCUS.aim; near = true;
        distance = Math.max(FOCUS.nearest, Math.min(Number.isFinite(arm) ? arm : 1.8, FOCUS.reach) + FOCUS.margin);
      }
    }
    if (want > 0 && this.strength === 0) {
      this.near = near; // the kind changes only while the blur is off
      this.distance = distance;
    } else if (want > 0 && near !== this.near) {
      want = 0; // the other kind waits until this one has faded out
    } else if (want > 0) {
      this.distance = distance + (this.distance - distance) * Math.exp(-12 * dt);
    }
    this.strength = want + (this.strength - want) * Math.exp(-(want > this.strength ? FOCUS.rise : FOCUS.fall) * dt);
    if (want === 0 && this.strength < .004) this.strength = 0;
    return this;
  }
}

/** Film grain: 1 unless the page (?grain=0, for picture comparisons) or the option turns it off. */
export function grainOption(search = '', comfort = null) {
  return comfort?.grain === 'off' || new URLSearchParams(search).get('grain') === '0' ? 0 : 1;
}

/**
 * The game's side. roam.js calls frame() first in every draw (so a plane, a boat or a cutscene never inherits a
 * focus, and the grain keeps moving) and turn() once the street camera is placed.
 */
export class CameraFeel {
  constructor(r) {
    this.r = r;
    this.shake = new CameraShake();
    this.focus = new PlayFocus();
    const search = r.search ?? globalThis.location?.search ?? '';
    this.pageGrain = grainOption(search);
    // The look panel (look-panel.js): its settings go to the pipelines with the weather; null is the picture as
    // designed. F8 or ?look=1 fetches the module; until then nothing of it is loaded.
    this.look = null;
    this.pageLook = new URLSearchParams(search).get('look') === '1';
    this.panelLoad = null;
    this.panelReady = null;
    (r.keyTarget ?? globalThis).addEventListener?.('keydown', e => {
      if (e.code !== 'F8' || e.repeat) return;
      e.preventDefault?.();
      this.openLook();
    });
    this.frames = 0;
    this.near = 0;
    this.offset = null; // this frame's turn, or null where the camera is left alone
    this.shaking = { rumble: 0, reduced: false, aiming: false };
    this.focusing = { aiming: false, arm: 1.8, selfie: false, scoped: false, option: 'on', pipeline: true };
  }

  /** First in every draw: this frame's shake, the pipeline's focus and the film grain. */
  frame(dt) {
    const r = this.r, mode = r.player?.mode;
    const street = !r.flight?.active && !r.boat?.active; // the plane and the boat draw their own views
    const phone = street ? r.phone?.cameraMode ?? null : null;
    const foot = street && mode === 'foot'; // a car has its own camera motion (drive-play.js)
    const aiming = foot && !!r.aiming && !phone;
    const s = this.shaking;
    s.reduced = !foot || !!phone || !!r.trains?.cab || !!r.reducedMotion?.matches;
    s.aiming = aiming;
    if (s.reduced || aiming) this.near = 0;
    else if (this.frames % SHAKE.every === 0) this.near = this.rumble(r.camera.position);
    s.rumble = this.near;
    const o = this.shake.step(dt, s);
    this.offset = o.pitch !== 0 || o.yaw !== 0 || o.roll !== 0 ? o : null;

    const f = this.focusing;
    f.aiming = aiming;
    // From where the lens really is (a wall may have pushed it in) to the player's chest.
    const a = r.avatar, lens = r.camera?.position;
    f.arm = a && lens ? Math.hypot(lens.x - a.x, lens.y - ((a.y ?? 0) + 1.4), lens.z - a.z) : r.cam?.dist;
    f.selfie = phone === 'selfie';
    f.scoped = !!r.arms?.scoped?.();
    f.option = r.comfort?.blur;
    f.pipeline = !!r.lighting?.setFocus;
    const focus = this.focus.step(dt, f);
    r.lighting?.setFocus?.(focus.distance, focus.strength, focus.near);

    // postParameters (gfx-post.js) reads these from the weather it is handed with every frame.
    const weather = r.visibleWeather;
    this.frames++;
    if (weather) {
      weather.grain = this.pageGrain && r.comfort?.grain !== 'off' ? 1 : 0;
      weather.grainSeed = this.frames;
      weather.look = this.look;
    }
    if (this.pageLook) { this.pageLook = false; this.openLook(); }
  }

  /** Open the look panel, or close it if it is open. */
  openLook() {
    this.panelLoad ??= this.loadPanel();
    this.panelReady = this.panelLoad.then(panel => { panel.toggleLookPanel(this.r); }, () => { this.panelLoad = null; });
    return this.panelReady;
  }

  loadPanel() { return import('./look-panel.js'); }

  /** Once the street camera is placed: turn it by this frame's shake. */
  turn() {
    const o = this.offset;
    if (!o) return;
    const camera = this.r.camera;
    camera.rotateX(o.pitch);
    camera.rotateY(o.yaw);
    camera.rotateZ(o.roll);
  }

  /** The steady shake at a point from the trains and aircraft near it, before the cap. */
  rumble(at) {
    const r = this.r;
    let sum = 0;
    const trains = r.trains;
    if (trains?.list?.length) {
      for (const e of trains.list) {
        if (Math.abs(e.v) > .5 && e.body) sum += trainRumble(trainDistance(e.body, at.x, at.z), e.v);
      }
    }
    const planes = r.flight?.life?.traffic?.planes;
    if (planes) {
      for (const p of planes) {
        if (p.onGround && !(p.speed > 20)) continue; // parked or taxiing; a take-off run counts
        const d = Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z);
        // Airframe and engines: an approach at a third of the power is still heard and felt; a small aircraft less.
        if (d < SHAKE.aircraftReach) sum += aircraftRumble(d, (.4 + .6 * clamp(p.power ?? 0, 0, 1)) * clamp((p.span ?? 12) / 35, .35, 1));
      }
    }
    return sum;
  }
}
