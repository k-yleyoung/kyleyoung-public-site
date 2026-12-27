// What the tyres raise from the ground they run on: the long plume behind a car on a gravel road, soil and grass torn
// out of a field, powder off a snowy street, and the smoke of rubber that spins or slides on pavement. Every car that
// is drawn leaves its own (vehicles-view.js); the player's slides come from tire-trails.js. It all goes into the
// town's one particle system, with what a helicopter's rotor blows off the ground. Wet ground holds its dust; the spray
// off a wet road is street-weather-effects.js.
import { FX } from './effect-particles.js';
import { SURFACE } from './config.js';
import { LOOSE } from './ground-grip.js';
import { looseGroundAt } from './vehicle.js';
import { foam } from './water-fx.js';
import { isPedalled } from './bike-designs.js';

/** Linear colours of the dust, how much of it a wheel lifts, and how soon rain ties it down. */
const GROUND = {
  gravel: { dust: [0.55, 0.50, 0.42], stone: [0.36, 0.33, 0.29], amount: 1, wet: 2.4 }, // crushed Missouri limestone
  chip: { dust: [0.36, 0.34, 0.31], stone: [0.10, 0.10, 0.10], amount: 0.2, wet: 3 },
  field: { dust: [0.25, 0.18, 0.115], stone: [0.055, 0.037, 0.022], grass: [0.075, 0.085, 0.026], amount: 0.34, wet: 2.8 },
  sand: { dust: [0.56, 0.46, 0.31], stone: [0.45, 0.36, 0.23], amount: 0.8, wet: 1.6 },
  snow: { dust: [0.84, 0.88, 0.94], stone: [0.80, 0.84, 0.90], amount: 0.75, wet: 0 },
};
/** What lies about on a street: only a rotor lifts it. */
const PAVED = { dust: [0.40, 0.37, 0.32], stone: [0.2, 0.19, 0.17], amount: 0.22, wet: 2.5 };
const FIELD = new Set([SURFACE.ROUGH, SURFACE.FAIRWAY, SURFACE.FRINGE, SURFACE.TEE, SURFACE.GREEN, SURFACE.OB]);
/** Metres of travel per puff close by, how far off a plume is still drawn, and where it gets coarser. */
const STEP = { low: 2.2, medium: 1.35, high: 1 };
const RANGE = 340, NEAR = 55;
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export class WheelDust {
  /** @param {() => import('./effect-particles.js').EffectParticles|null} particles */
  constructor(world, particles, random = Math.random) {
    this.world = world;
    this.particles = particles;
    this.random = random;
    this.time = 0;
    this.wetness = 0;
    this.snow = 0;
    this.credit = 0;
    this.skidAt = -Infinity;
    this.reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  }

  weather(time, wetness, snow) { this.time = time; this.wetness = wetness || 0; this.snow = snow || 0; }

  /** The ground at a point as GROUND knows it, null for pavement and water. */
  under(x, z) {
    if (this.snow > 0.12) return GROUND.snow;
    const code = this.world.streetSurfaceAt?.(x, z) ?? this.world.surfaceAt(x, z);
    if (code === SURFACE.ROAD || code === SURFACE.PATH) {
      const loose = looseGroundAt(this.world, x, z);
      return loose === LOOSE.GRAVEL ? GROUND.gravel : loose === LOOSE.CHIP ? GROUND.chip : null;
    }
    return code === SURFACE.SAND ? GROUND.sand : FIELD.has(code) ? GROUND.field : null;
  }

  /**
   * One drawn car for one frame. `spin` is the view's memory of it, `K` its build (wheel places), `eye` the camera.
   * Emission counts metres, not frames, so a plume is as thick at 30 frames a second as at 120.
   */
  drive(spin, K, x, y, z, heading, speed, dt, eye) {
    const fast = Math.abs(speed);
    if (fast < 2.5 || !(dt > 0) || !K.wheels?.length || this.reduced?.matches) return;
    const far = eye ? Math.hypot(x - eye.x, z - eye.z) : 0;
    if (far > RANGE) return;
    const P = this.particles();
    if (!P) return;
    const step = (STEP[P.tier] ?? 1) * (far > NEAR ? 1 + (far - NEAR) / 70 : 1);
    spin.dusty = (spin.dusty ?? 0) + fast * dt;
    if (spin.dusty < step) return;
    const n = Math.min(4, Math.floor(spin.dusty / step)), way = spin.dusty;
    spin.dusty = Math.min(step, spin.dusty - n * step);
    const at = K.rearAxle ??= rearAxle(K.wheels), sn = Math.sin(heading), cs = Math.cos(heading);
    const rx = x - at.z * sn, rz = z + at.z * cs, ground = this.under(rx, rz);
    if (!ground) return;
    const weight = !K.ridden ? 1 : isPedalled(K.kind) ? 0.2 : 0.55;
    const amount = ground.amount * weight * smooth(2.5, 15, fast) * Math.max(0, 1 - ground.wet * this.wetness);
    if (amount < 0.03) return;
    const floor = this.world.heightAt(rx, rz, y);
    if (!(y - floor < 0.45)) return; // off the ground
    const r = this.random, vx = sn * speed, vz = -cs * speed, coarse = Math.sqrt(step / 1), c = ground.dust;
    for (let i = 0; i < n; i++) {
      const side = (spin.side = -(spin.side ?? 1)), back = r() * way * Math.sign(speed), out = side * (0.35 + r() * 1.1), v = 0.88 + r() * 0.2;
      const px = rx + side * at.x * cs - sn * back, pz = rz + side * at.x * sn + cs * back;
      P.emit(FX.PUFF, px, floor + 0.10, pz, vx * 0.20 + cs * out, 0.35 + amount * (0.4 + r() * 1.0), vz * 0.20 + sn * out, this.time - r() * dt, 2.6 + amount * (2.5 + r() * 6),
        0.34 + 0.40 * r() * amount, (1.3 + r() * 1.7) * (0.5 + 0.85 * amount) * coarse, 0.015, 0.95, c[0] * v, c[1] * v, c[2] * v, 0.10 + 0.34 * amount, r(), floor, 1, 0, 1, 0.8);
      if (far > NEAR) continue;
      // The boil right behind the tyre, and now and then a stone.
      P.emit(FX.PUFF, px, floor + 0.05, pz, vx * 0.45, 0.4 + r() * 0.6, vz * 0.45, this.time, 0.4 + r() * 0.4, 0.22, 0.5 + 0.55 * amount, 0, 2.5, c[0] * v, c[1] * v, c[2] * v, 0.16 + 0.4 * amount, r(), floor, 0.8, 0, 1, 0.3);
      if (fast > 7 && r() < 0.35 * amount) this.#stone(P, ground, px, floor, pz, vx * 0.35, vz * 0.35, 1.5);
    }
  }

  /**
   * A rotor turning (0-1) at `y` over (x, z), `reach` metres across: from about two rotor widths down the air it throws
   * at the ground runs out along it in all directions and takes dust, snow, cut grass or spray with it.
   */
  wash(x, y, z, rotor, reach, dt, eye) {
    if (!(rotor > 0.55) || !(dt > 0) || this.reduced?.matches) return;
    if (eye && Math.hypot(x - eye.x, z - eye.z) > RANGE) return;
    const P = this.particles(), pond = this.world.waterAt?.(x, z) ?? null, floor = pond ? pond.level : this.world.heightAt(x, z, y), high = y - floor;
    if (!P || !(high < reach * 1.8)) return;
    const near = (rotor - 0.55) / 0.45 * (1 - smooth(reach * 0.5, reach * 1.8, high)), r = this.random;
    this.blown = Math.min(5, (this.blown ?? 0) + dt * 70 * near * (STEP.high / (STEP[P.tier] ?? 1)));
    while (this.blown >= 1) {
      this.blown -= 1;
      const a = r() * Math.PI * 2, from = reach * (0.35 + 0.35 * r()), cx = Math.cos(a), cz = Math.sin(a), px = x + cx * from, pz = z + cz * from, s = (6 + 8 * r()) * (0.4 + 0.6 * near);
      if (pond) {
        foam(P, r, px, floor + 0.05, pz, cx * s, 0.4 + r() * 1.3, cz * s, this.time - r() * dt, 0.7 + r() * 0.9, 0.2, 1.1 + r() * 1.2, floor - 0.05, 0.10 + 0.16 * near, 0.12, 0.4);
        continue;
      }
      const ground = this.under(px, pz) ?? PAVED, amount = ground.amount * near * Math.max(0, 1 - ground.wet * this.wetness), c = ground.dust, lie = this.world.heightAt(px, pz, y);
      if (amount < 0.02) continue;
      P.emit(FX.PUFF, px, lie + 0.12, pz, cx * s, 0.2 + r() * 1.0, cz * s, this.time - r() * dt, 1.4 + r() * 2.4, 0.3, (1.6 + r() * 2) * (0.6 + 0.6 * amount), -0.05, 0.9, c[0], c[1], c[2], 0.08 + 0.34 * amount, r(), lie, 1, 0, 1, 0.5);
      if (r() < amount) this.#stone(P, ground, px, lie, pz, cx * s * 0.8, cz * s * 0.8, 2);
    }
  }

  /** The player's tyres losing hold: `wheels` are the rear pair (a motorcycle's one) as [{x, z}] in the car's own frame, `strength` 0-1. */
  skid(v, wheels, time, strength, wetness, snow) {
    const dt = Math.min(0.1, time - this.skidAt);
    this.skidAt = time;
    if (!(dt > 0) || this.reduced?.matches || !(strength > 0.06)) return;
    const P = this.particles();
    if (!P) return;
    this.weather(time, wetness, snow);
    const r = this.random, sn = Math.sin(v.heading), cs = Math.cos(v.heading), speed = v.speed || 0, lat = v.lat || 0;
    const vx = sn * speed + cs * lat, vz = -cs * speed + sn * lat, spun = Math.max(v.wheelspin || 0, v.launchPull || 0) * 3.2;
    this.credit = Math.min(4, this.credit + dt * (14 + 34 * strength) * (STEP.high / (STEP[P.tier] ?? 1)));
    while (this.credit >= 1) {
      this.credit -= 1;
      const w = wheels[r() * wheels.length | 0], x = v.x + w.x * cs - w.z * sn - vx * dt * r(), z = v.z + w.x * sn + w.z * cs - vz * dt * r();
      const floor = this.world.heightAt(x, z, v.y);
      if (!(v.y - floor < 0.45)) return;
      const ground = this.under(x, z), out = (r() - 0.5) * 1.3;
      if (ground) {
        const amount = Math.min(1, strength * ground.amount * 1.6) * Math.max(0, 1 - ground.wet * wetness), c = ground.dust;
        if (amount > 0.04) P.emit(FX.PUFF, x, floor + 0.1, z, vx * 0.25 - sn * spun + cs * out, 0.6 + r() * 1.6 * amount, vz * 0.25 + cs * spun + sn * out, time - r() * dt, 2 + amount * (2 + r() * 4),
          0.18, (0.9 + r() * 1.2) * (0.5 + 0.8 * amount), 0.03, 1.1, c[0], c[1], c[2], 0.16 + 0.4 * amount, r(), floor, 1, 0, 1, 0.75);
        for (let i = 0; i < 2; i++) this.#stone(P, ground, x, floor, z, vx * 0.3 - sn * spun * 1.6, vz * 0.3 + cs * spun * 1.6, 2.4);
        continue;
      }
      // Rubber on pavement: it smokes from about a fifth of full slide, and hardly at all on a wet road.
      const density = Math.max(0, strength - 0.21) * Math.max(0, 1 - 1.55 * wetness);
      if (density < 0.05) continue;
      const g = 0.72 + r() * 0.12;
      P.emit(FX.PUFF, x, floor + 0.08, z, vx * 0.28 - sn * spun + cs * out, 0.25 + r() * 0.5, vz * 0.28 + cs * spun + sn * out, time - r() * dt, 1.7 + r() * 2.8 * (0.5 + density),
        0.13, (1.0 + r() * 1.1) * (0.7 + 0.6 * density), -0.16, 1.5, g, g * 1.01, g * 1.04, 0.10 + 0.46 * density, r(), floor, 1, 0, 1, 0.8);
    }
  }

  #stone(P, ground, x, floor, z, vx, vz, spread) {
    const r = this.random, c = ground.grass && r() < 0.45 ? ground.grass : ground.stone, size = 0.006 + r() * r() * 0.03;
    P.emit(FX.CHIP, x, floor + 0.05, z, vx + (r() - 0.5) * spread, 0.8 + r() * 2.6, vz + (r() - 0.5) * spread, this.time, 1 + r() * 1.4, size, size, 9.8, 0.15,
      c[0], c[1], c[2], 1, r(), floor + 0.006, 0.7 + r());
  }
}

function rearAxle(wheels) {
  let z = -Infinity, x = 0;
  for (const w of wheels) if (w.z > z) z = w.z;
  for (const w of wheels) if (z - w.z < 0.3) x = Math.max(x, Math.abs(w.x));
  return { x, z };
}
