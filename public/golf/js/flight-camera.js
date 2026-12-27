// The eye behind a flown aircraft. It follows where the aircraft goes rather than where its nose points, a moment late,
// and leans with it; through a loop it goes over the top with the aircraft and only rights itself once that is upright
// again. Coming in to land it rises and looks at the runway over the aircraft. Low and fast the view widens and
// trembles, near the stall it shakes, a hard pull darkens the edges. With reduced motion there is no lag, lean, shake or
// widening. Everything here is for the eye: nothing in it moves the aircraft. river-air.js draws with it.
import * as THREE from 'three';
import { AIR } from './flight-model.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const V = new THREE.Vector3(), W = new THREE.Vector3(), SIDE = new THREE.Vector3(), LOOK = new THREE.Vector3(), OUT = new THREE.Vector3(), RISE = new THREE.Vector3(), Q = new THREE.Quaternion();

export class FlightEye {
  constructor() {
    this.dir = new THREE.Vector3(0, 0, -1); // where it is looking along
    this.up = new THREE.Vector3(0, 1, 0);
    this.fresh = true; // the next picture starts from where the aircraft is
    this.back = 1; // falls behind under power, closes up under braking
    this.fov = 60;
    this.land = 0; // 0 flying .. 1 the landing view
    this.thump = 0; // the touchdown, felt
    this.grey = 0; // 0..1 the pull darkening the edges
    this.t = 0;
    this.duck = 0; // how far it stoops under a bridge
    this.last = null;
  }

  /** What the body feels this frame, for every view. Returns how strongly the picture trembles (radians). */
  feel(dt, f, still) {
    this.t += dt;
    const last = this.last ?? { speed: f.speed, climb: 0, touch: f.touchdownAt };
    const air = f.phase === 'cruise' && f.altitude > 0.3, top = AIR[f.spec?.id]?.top ?? 100;
    if (f.touchdownAt !== last.touch && f.touchdownAt !== undefined) this.thump = clamp(-last.climb / 4, 0.12, 1);
    this.thump = Math.max(0, this.thump - dt * 2.6);
    this.push = dt > 0 ? clamp((f.speed - last.speed) / dt / 12, -1, 1.4) : 0;
    // about four g for a second and a half before the sides go, back in half a second
    const pull = air ? smooth(Math.abs(f.load ?? 1), 4.3, 8.5) : 0;
    this.grey += (pull - this.grey) * (1 - Math.exp(-dt * (pull > this.grey ? 0.9 : 3)));
    // the ground going by: by the speed itself, and by what is fast for this type, so the light ones get it too
    const quick = air ? smooth(f.speed, top * 0.3, top) : 0;
    this.rush = air ? smooth(f.altitude, 70, 6) * Math.max(smooth(f.speed, 34, 130), 0.8 * quick) : 0;
    this.last = { speed: f.speed, climb: f.climb ?? 0, touch: f.touchdownAt };
    if (still) return 0;
    const stall = air ? (f.stall ?? 0) : 0, burn = air && f.power > 0.92 && top > 180 ? 1 : 0;
    return 0.012 * stall * stall + 0.0054 * this.rush * this.rush * (0.4 + 0.6 * quick) + 0.0007 * quick * quick + 0.0012 * burn + 0.02 * this.thump * this.thump + 0.03 * (f.hurt?.jolt ?? 0) ** 2;
  }

  /** Tremble: three waves too quick and too uneven to follow. */
  shake(camera, amount) {
    if (!(amount > 0.0001)) return;
    const t = this.t, a = Math.sin(t * 71) + 0.6 * Math.sin(t * 113 + 1.3), b = Math.sin(t * 83 + 2.1) + 0.6 * Math.sin(t * 131 + 0.4), c = Math.sin(t * 57 + 0.7);
    Q.set(a * amount * 0.4, b * amount * 0.3, c * amount * 0.35, 1).normalize();
    camera.quaternion.multiply(Q);
  }

  /** View angle (degrees): wider with speed and close to the ground. */
  view(dt, f, still) {
    const want = still ? 64 : 58 + 20 * Math.pow(clamp(f.speed / 200, 0, 1), 0.75) + 9 * (this.rush ?? 0) + 2.5 * Math.max(0, this.push ?? 0);
    this.fov += (want - this.fov) * (this.fresh ? 1 : 1 - Math.exp(-dt * 2.2));
    return this.fov;
  }

  /**
   * Stand behind the aircraft. at: the middle of its body; q: its attitude as drawn; reach: how far back (m);
   * env: {still, full, floor(x, z): height the eye stays above, roof(x, z): height it stays below, or null}.
   */
  chase(camera, dt, f, at, q, reach, { still = false, full = false, floor = null, roof = null } = {}) {
    const tremble = this.feel(dt, f, still), air = f.altitude > 0.3, t = AIR[f.spec?.id], fresh = this.fresh;
    // along the path, partly along the nose; on the wheels along the nose
    const nose = V.set(0, 0, -1).applyQuaternion(q), body = W.set(0, 1, 0).applyQuaternion(q), rises = body.y;
    if (air && f.speed > 5) {
      const v = f.air?.v;
      if (v) OUT.set(v[0], v[1], v[2]).divideScalar(f.speed);
      else { const s = clamp(f.climb / f.speed, -0.95, 0.95), c = Math.sqrt(1 - s * s); OUT.set(Math.sin(f.heading) * c, s, -Math.cos(f.heading) * c); }
      nose.lerp(OUT, 0.65);
      if (!full) nose.y *= 0.8; // the simple view keeps more of the horizon
    } else nose.y = 0;
    nose.normalize();
    const slow = still ? 1e9 : air ? 1 / (0.13 + 0.3 * (t?.lag ?? 0.2)) : 7;
    if (fresh || this.dir.dot(nose) < -0.6) { this.dir.copy(nose); this.up.copy(WORLD_UP); } else this.dir.lerp(nose, 1 - Math.exp(-dt * slow)).normalize();
    // the head keeps its own up, carried along the path; it leans into the turn and rights itself while the aircraft is upright
    const { dir, up } = this;
    up.addScaledVector(dir, -up.dot(dir));
    if (up.lengthSq() < 1e-4) up.copy(body).addScaledVector(dir, -body.dot(dir));
    up.normalize();
    if (rises > 0.12 || !air) {
      LOOK.copy(WORLD_UP).lerp(body, still || !air ? 0 : full ? 0.42 : 0.26).addScaledVector(dir, -LOOK.dot(dir));
      const firm = LOOK.length(); // nothing to go by straight up or down
      if (firm > 0.05) {
        LOOK.divideScalar(firm);
        if (up.dot(LOOK) < -0.98) up.addScaledVector(SIDE.crossVectors(dir, up), 0.1); // exactly upside down: pick a side
        up.lerp(LOOK, fresh ? 1 : 1 - Math.exp(-dt * (still ? 9 : 3.4) * firm)).addScaledVector(dir, -up.dot(dir)).normalize();
      }
    }
    const landing = air && f.speed > 5 && f.climb < 0.6 && f.altitude < 95 && t && f.speed < t.top * 0.8 && Math.abs(f.bank) < 0.5 ? smooth(f.altitude, 95, 40) : 0;
    this.land += (landing - this.land) * (fresh ? 1 : 1 - Math.exp(-dt * (landing > this.land ? 1.1 : 2)));
    this.back += ((still ? 1 : 1 + 0.11 * (this.push ?? 0)) - this.back) * (fresh ? 1 : 1 - Math.exp(-dt * 1.6));
    SIDE.crossVectors(dir, up).normalize();
    // looking around: about the head's own up, then up or down
    const a = f.orbit ?? 0, b = clamp(f.tilt ?? 0, -0.9, 0.9), behind = Math.cos(a);
    OUT.copy(dir).multiplyScalar(Math.cos(a)).addScaledVector(SIDE, Math.sin(a));
    RISE.copy(up).multiplyScalar(Math.cos(b)).addScaledVector(OUT, -Math.sin(b));
    OUT.multiplyScalar(Math.cos(b)).addScaledVector(up, Math.sin(b));
    const land = this.land * clamp(behind, 0, 1), d = reach * this.back, above = reach * (0.3 + 0.1 * land), ahead = reach * (0.75 + 1.1 * land);
    camera.position.copy(at).addScaledVector(OUT, -d).addScaledVector(RISE, above);
    const over = roof?.(camera.position.x, camera.position.z) ?? null;
    this.duck = Math.max(over === null ? 0 : camera.position.y - over, this.duck * Math.exp(-dt * 3), 0);
    camera.position.y -= this.duck;
    if (floor) { const least = floor(camera.position.x, camera.position.z); if (camera.position.y < least) camera.position.y = least; }
    camera.up.copy(up);
    camera.lookAt(LOOK.copy(at).addScaledVector(OUT, Math.max(ahead * clamp(behind, 0.15, 1), 0.15 * reach)));
    camera.up.copy(WORLD_UP); // the rest of the game expects it so
    this.shake(camera, tremble);
    this.view(dt, f, still);
    this.fresh = false;
    return camera;
  }
}

/**
 * The helicopter's follow camera (roam.js), after it has been placed: it leans a little with the roll, widens with speed,
 * and trembles when the rotor bites near the ground. `m` keeps what it needs between frames.
 */
export function heliLean(camera, v, m, dt, still) {
  const k = 1 - Math.exp(-dt * 5);
  m.lean = (m.lean ?? 0) + ((still ? 0 : (v.roll ?? 0) * 0.42) - (m.lean ?? 0)) * k;
  if (Math.abs(m.lean) > 1e-4) camera.rotateZ(-m.lean);
}
/** How much further down the helicopter's camera looks when it is coming down to land (radians). */
export function heliLook(v, m, dt) {
  const height = v.y - (v.floor ?? v.y), want = !v.landed && height < 32 && v.vy < -0.4 && Math.abs(v.speed) < 14 ? 0.42 : 0;
  return (m.look = (m.look ?? 0) + (want - (m.look ?? 0)) * (1 - Math.exp(-dt * (want ? 1.6 : 0.9))));
}

/** Dark edges for a hard pull: one plain element over the picture, there only while it is needed. */
export class Veil {
  constructor() { this.shown = 0; this.el = null; }
  set(k) {
    k = k < 0.02 ? 0 : Math.round(k * 40) / 40;
    if (k === this.shown) return;
    this.shown = k;
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.setAttribute('aria-hidden', 'true');
      this.el.style.cssText = 'position:fixed;inset:0;z-index:5;pointer-events:none;background:radial-gradient(ellipse at center,transparent 28%,#05070ae6 88%)';
      document.body.append(this.el);
    }
    this.el.style.opacity = String(Math.min(0.92, k));
    this.el.style.display = k ? '' : 'none';
  }
  remove() { this.el?.remove(); this.el = null; this.shown = 0; }
}
