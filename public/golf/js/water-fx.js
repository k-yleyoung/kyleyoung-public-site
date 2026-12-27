// Water thrown about: a car or a swimmer going in, bullets, balls and grenades on a pond, tyres through a ford, the
// bow of a boat, a broken hydrant. Recipes for the one particle system (effect-particles.js), and WaterFx, which
// watches the player, the cars and the boat for the moments that call for them.
//
// Water falls as fast as anything else, so nothing here floats: strands and drops fly on arcs and are gone where they
// land, the white of a big splash is a few torn puffs that fall with them, and only a thin mist stays for a second.
import { FX, PATH } from './effect-particles.js';

const TAU = Math.PI * 2, G = 9.8;
const SHARE = { low: 0.45, medium: 0.75, high: 1 };
const share = P => SHARE[P.tier] ?? 1;

/** A rope of water: long and pale, breaking up as it goes. */
function strand(P, rnd, x, y, z, vx, vy, vz, time, life, size, floorY, a) {
  P.emit(FX.DROP, x, y, z, vx, vy, vz, time, life, size, size * 0.45, G, 0.35, 0.78, 0.84, 0.87, a, rnd(), floorY, 0.05);
}
function drop(P, rnd, x, y, z, vx, vy, vz, time, life, floorY) {
  P.emit(FX.DROP, x, y, z, vx, vy, vz, time, life, 0.006 + rnd() * rnd() * 0.012, 0.005, G, 0.5, 0.86, 0.90, 0.93, 0.85, rnd(), floorY);
}
/** White water: a torn sheet that falls (`weight` 1) or a mist that hangs (0). */
export function foam(P, rnd, x, y, z, vx, vy, vz, time, life, s0, s1, floorY, a, weight = 1, wind = 0.2) {
  const falls = weight > 0.5, v = (falls ? 0.70 : 0.78) + rnd() * 0.12;
  P.emit(FX.PUFF, x, y, z, vx, vy, vz, time, life, s0, s1, G * weight + 0.25, falls ? 0.8 : 1.8, v, v * 1.03, v * 1.055, a, rnd(), floorY, 1, 0, 1, wind, falls ? PATH.SPURT : PATH.THROWN);
}

/**
 * Something hits the water. `r` is its half width in metres, `h` how high the crown is thrown; (vx, vz) leans it the
 * way the thing was going. The crown goes first, then the hole it left shuts and shoots a jet up the middle.
 */
export function splashDown(P, rnd, x, level, z, time, r, h, vx = 0, vz = 0) {
  const q = share(P), n = c => Math.max(1, Math.round(c * q)), up = Math.sqrt(2 * G * Math.max(0.03, h)), air = 2 * up / G, floorY = level - 0.06;
  const lx = vx * 0.35, lz = vz * 0.35, wide = Math.min(1.6, r);
  for (let i = 0, m = n(7 + 22 * wide); i < m; i++) {
    const a = i / m * TAU + rnd() * 0.4, s = 0.45 + rnd() * 0.6, out = up * (0.28 + 0.3 * rnd());
    strand(P, rnd, x + Math.cos(a) * r * 0.8, level + 0.02, z + Math.sin(a) * r * 0.8, Math.cos(a) * out + lx, up * s, Math.sin(a) * out + lz, time + rnd() * 0.04, air * 1.1, 0.012 + 0.03 * Math.min(1, h * 0.6) * (0.4 + rnd()), floorY, 0.34);
  }
  for (let i = 0, m = n(9 + 30 * wide); i < m; i++) {
    const a = rnd() * TAU, s = 0.4 + rnd() * 0.85, out = up * (0.2 + 0.65 * rnd());
    drop(P, rnd, x + Math.cos(a) * r * 0.7, level + 0.03, z + Math.sin(a) * r * 0.7, Math.cos(a) * out + lx, up * s, Math.sin(a) * out + lz, time + rnd() * 0.06, air * 1.3, floorY);
  }
  if (h > 0.25) for (let i = 0, m = n(5 + 11 * wide); i < m; i++) {
    const a = i / m * TAU + rnd() * 0.6, s = 0.35 + rnd() * 0.55, out = up * (0.18 + 0.25 * rnd());
    foam(P, rnd, x + Math.cos(a) * r * 0.6, level + 0.05, z + Math.sin(a) * r * 0.6, Math.cos(a) * out + lx, up * s, Math.sin(a) * out + lz, time + rnd() * 0.05, air * (s + 0.25), 0.10 + 0.2 * r, 0.25 + 0.6 * wide + 0.15 * h, floorY, 0.55);
  }
  if (h > 0.12) for (let i = 0, m = n(4 + 5 * wide); i < m; i++) {
    const s = 0.55 + rnd() * 0.45;
    strand(P, rnd, x + (rnd() - 0.5) * r * 0.25 + lx * 0.2, level, z + (rnd() - 0.5) * r * 0.25 + lz * 0.2, (rnd() - 0.5) * 0.5 + lx * 0.4, up * s, (rnd() - 0.5) * 0.5 + lz * 0.4, time + 0.12 + 0.12 * Math.sqrt(h) + rnd() * 0.08, air * 1.1, 0.02 + 0.05 * Math.min(1, h * 0.5), floorY, 0.4);
  }
  if (h > 0.6) for (let i = 0, m = n(3 + 5 * wide); i < m; i++) {
    foam(P, rnd, x + (rnd() - 0.5) * r * 2, level + h * 0.35 * rnd(), z + (rnd() - 0.5) * r * 2, lx * 0.5, 0.6 + rnd(), lz * 0.5, time + 0.1 + rnd() * 0.25, 1.1 + rnd() * 1.5, 0.3 + 0.3 * r, 0.8 + 1.3 * wide, NO_SINK(level), 0.12, 0.04, 0.8);
  }
}
const NO_SINK = level => level - 0.02;

/** A charge under the surface: the pond stands up in a white column, then falls back as heavy rain. */
export function waterBlast(P, rnd, x, level, z, time, h = 9) {
  const q = share(P), n = c => Math.max(1, Math.round(c * q)), up = Math.sqrt(2 * G * h), floorY = level - 0.1;
  for (let i = 0, m = n(30); i < m; i++) {
    const a = rnd() * TAU, lean = rnd() * rnd() * 0.32, s = 0.35 + 0.7 * rnd();
    foam(P, rnd, x + Math.cos(a) * 0.5 * rnd(), level, z + Math.sin(a) * 0.5 * rnd(), Math.cos(a) * up * lean, up * s, Math.sin(a) * up * lean, time + rnd() * 0.05, 2 * up * s / G + 0.3, 0.4, 1.3 + rnd() * 1.1, floorY, 0.7);
  }
  for (let i = 0, m = n(64); i < m; i++) {
    const a = rnd() * TAU, lean = rnd() * 0.42, s = 0.4 + 0.75 * rnd();
    strand(P, rnd, x, level, z, Math.cos(a) * up * lean, up * s, Math.sin(a) * up * lean, time + rnd() * 0.05, 3.2, 0.03 + rnd() * 0.05, floorY, 0.42);
  }
  // The skirt at its foot, thrown flat over the water.
  for (let i = 0, m = n(22); i < m; i++) {
    const a = i / m * TAU + rnd() * 0.2, s = 6 + rnd() * 5;
    foam(P, rnd, x + Math.cos(a) * 0.5, level + 0.1, z + Math.sin(a) * 0.5, Math.cos(a) * s, 1.6 + rnd() * 2, Math.sin(a) * s, time + 0.03, 0.8 + rnd() * 0.5, 0.3, 1 + rnd() * 0.7, floorY, 0.5);
  }
  for (let i = 0, m = n(12); i < m; i++) {
    foam(P, rnd, x + (rnd() - 0.5) * 3, level + rnd() * h * 0.6, z + (rnd() - 0.5) * 3, 0, rnd(), 0, time + 0.35 + rnd() * 0.5, 2.6 + rnd() * 2.4, 1, 3 + rnd() * 1.6, NO_SINK(level), 0.13, 0.03, 0.85);
  }
}

/** A sheared hydrant for `dt` seconds: a column as high as the mains push it, opening into a white head. */
export function hydrantJet(P, rnd, x, y, z, floorY, time, dt, strength) {
  const q = share(P), up = 11.5 * Math.sqrt(strength), some = rate => { const n = rate * dt * q * strength; return Math.floor(n) + (rnd() < n % 1 ? 1 : 0); };
  for (let i = some(110); i > 0; i--) {
    const a = rnd() * TAU, s = rnd() * 0.9, v = up * (0.82 + rnd() * 0.22);
    strand(P, rnd, x + (rnd() - 0.5) * 0.14, y, z + (rnd() - 0.5) * 0.14, Math.cos(a) * s, v, Math.sin(a) * s, time - rnd() * dt, 3, 0.02 + rnd() * 0.035, floorY, 0.36);
  }
  for (let i = some(34); i > 0; i--) {
    const a = rnd() * TAU, s = rnd() * 0.8, v = up * (0.7 + rnd() * 0.3);
    foam(P, rnd, x, y, z, Math.cos(a) * s, v, Math.sin(a) * s, time - rnd() * dt, 2 * v / G * 0.92, 0.12, 0.7 + rnd() * 0.5, floorY, 0.42, 1, 0.12);
  }
  // Where it comes down.
  for (let i = some(46); i > 0; i--) {
    const a = rnd() * TAU, r = 0.4 + rnd() * 2, u = 1 + rnd() * 1.4;
    drop(P, rnd, x + Math.cos(a) * r, floorY + 0.03, z + Math.sin(a) * r, Math.cos(a) * 0.9, u, Math.sin(a) * 0.9, time - rnd() * dt, 0.6, floorY);
  }
  for (let i = some(5); i > 0; i--) foam(P, rnd, x + (rnd() - 0.5) * 3, floorY + 0.4 + rnd() * 2.6, z + (rnd() - 0.5) * 3, 0, 0.3, 0, time, 1.6 + rnd() * 1.6, 0.5, 1.9, floorY, 0.10, 0.03, 0.85);
}

/**
 * A fire hose for `dt` seconds: the arc from (x, y, z) at (vx, vy, vz) that lands after `T` seconds comes apart into drops
 * over its far half, bursts white on what it hits and leaves a mist round it.
 */
export function hoseWater(P, rnd, x, y, z, vx, vy, vz, T, floorY, time, dt) {
  const q = share(P), some = rate => { const n = rate * dt * q; return Math.floor(n) + (rnd() < n % 1 ? 1 : 0); };
  for (let i = some(120); i > 0; i--) {
    const t = (0.4 + rnd() * 0.6) * T;
    strand(P, rnd, x + vx * t, y + vy * t - 0.5 * G * t * t, z + vz * t, vx * 0.9 + (rnd() - 0.5) * 2.2, vy - G * t + (rnd() - 0.5) * 2.2, vz * 0.9 + (rnd() - 0.5) * 2.2, time - rnd() * dt, Math.max(0.2, T - t + 0.35), 0.012 + rnd() * 0.02, floorY, 0.36);
  }
  const hx = x + vx * T, hy = y + vy * T - 0.5 * G * T * T, hz = z + vz * T;
  for (let i = some(34); i > 0; i--) foam(P, rnd, hx + (rnd() - 0.5) * 1.2, hy + (rnd() - 0.5) * 0.9, hz + (rnd() - 0.5) * 1.2, (rnd() - 0.5) * 5 - vx * 0.08, 0.8 + rnd() * 2.6, (rnd() - 0.5) * 5 - vz * 0.08, time - rnd() * dt, 0.6 + rnd() * 0.5, 0.18, 0.8 + rnd() * 0.5, floorY, 0.4);
  for (let i = some(60); i > 0; i--) drop(P, rnd, hx, hy, hz, (rnd() - 0.5) * 7 - vx * 0.1, 0.5 + rnd() * 3, (rnd() - 0.5) * 7 - vz * 0.1, time - rnd() * dt, 1.6, floorY);
  for (let i = some(7); i > 0; i--) foam(P, rnd, hx + (rnd() - 0.5) * 2, hy, hz + (rnd() - 0.5) * 2, (rnd() - 0.5) * 1.2, 0.5 + rnd() * 0.7, (rnd() - 0.5) * 1.2, time, 1.6 + rnd() * 1.4, 0.6, 2.2, floorY, 0.13, 0.03, 0.8);
}

/** Water pressed aside by something moving through it: from (x, z) outward along (ox, oz), carried along by (vx, vz). */
export function sheet(P, rnd, x, level, z, ox, oz, vx, vz, time, power, size = 1) {
  const up = 1.1 + 2.6 * power, out = 1.2 + 3.2 * power, floorY = level - 0.05, air = 2 * up / G;
  for (let i = 0; i < 2; i++) {
    const s = 0.6 + rnd() * 0.6;
    strand(P, rnd, x, level + 0.02, z, ox * out * s + vx * 0.5, up * (0.5 + rnd() * 0.6), oz * out * s + vz * 0.5, time - rnd() * 0.016, air * 1.3, (0.012 + 0.022 * power) * size, floorY, 0.34);
  }
  drop(P, rnd, x, level + 0.03, z, ox * out * (0.6 + rnd()) + vx * 0.4, up * (0.6 + rnd() * 0.8), oz * out * (0.6 + rnd()) + vz * 0.4, time, air * 1.6, floorY);
  if (rnd() < 0.35 + 0.65 * power) foam(P, rnd, x, level + 0.04, z, ox * out * 0.7 + vx * 0.55, up * 0.6, oz * out * 0.7 + vz * 0.55, time - rnd() * 0.016, air + 0.15, 0.07 * size, (0.3 + 0.55 * power) * size, floorY, 0.25 + 0.3 * power);
}

const CAR_RANGE = 130;

export class WaterFx {
  constructor(roam, random = Math.random) {
    this.roam = roam;
    this.random = random;
    this.memory = new WeakMap(); // vehicle -> whether it was in the water, and how far it has driven since the last sheet
    this.self = { wet: false, way: 0, fall: 0 };
    this.time = null;
    const scenery = roam.view?.scenery, rings = scenery?.splash;
    this.ring = rings ? rings.bind(scenery) : null;
    if (roam.combatFx) roam.combatFx.ripple = this.ring;
    // A golf ball in the pond (game.js) already asks the scenery for its rings: give it its splash as well.
    if (rings) scenery.splash = (x, z, speed) => { this.ring(x, z, speed); this.drop(x, z, speed); };
  }

  get particles() { return this.roam.combatFx?.particles ?? null; }

  /** Something small falls in: a ball, a bullet, a shell. */
  drop(x, z, speed) {
    const P = this.particles, w = P && this.roam.world.waterAt?.(x, z);
    if (w) splashDown(P, this.random, x, w.level, z, this.roam.time, 0.05, Math.min(1.1, 0.12 + speed * speed * 0.004));
  }

  /** Every frame before the particles are drawn. */
  update() {
    const r = this.roam, t = r.time, dt = this.time === null ? 0 : Math.min(0.1, t - this.time);
    this.time = t;
    if (!(dt > 0) || !this.particles) return;
    this.#walker(dt, t);
    if (r.player.mode === 'interior') return;
    const eye = r.camera.position;
    for (const v of r.vehicles.values()) if (Math.abs(v.x - eye.x) < CAR_RANGE && Math.abs(v.z - eye.z) < CAR_RANGE) this.#car(v, dt, t);
  }

  #walker(dt, t) {
    const r = this.roam, a = r.avatar, me = this.self, inside = r.player.mode === 'interior' ? r.inside : null;
    if (!a || !(r.player.mode === 'foot' || r.player.mode === 'swim' || inside)) { me.wet = false; return; }
    const w = inside ? inside.env?.waterAt?.(a.x, a.z) : r.world.waterAt?.(a.x, a.z), P = this.particles, rnd = this.random;
    const wet = !!w && w.depth > 0.05 && a.y < w.level - 0.03, speed = Math.hypot(a.vx || 0, a.vz || 0);
    if (wet && !me.wet) {
      const hit = Math.max(me.fall, speed * 0.45);
      if (hit > 1.1) {
        splashDown(P, rnd, a.x, w.level, a.z, t, 0.3, Math.min(2.6, 0.08 + hit * hit * 0.028), a.vx, a.vz);
        if (!inside) this.ring?.(a.x, a.z, 6 + hit * 1.6);
      }
      me.way = 0;
    } else if (wet && speed > 0.35) {
      me.way += speed * dt;
      const swims = !!a.swimming, stride = swims ? 1.15 : 0.62;
      if (me.way > stride) {
        me.way = 0;
        me.side = -(me.side ?? 1);
        const s = Math.sin(a.heading), c = Math.cos(a.heading), ahead = swims ? 0.55 : 0.12, across = me.side * (swims ? 0.3 : 0.13);
        const x = a.x + s * ahead + c * across, z = a.z - c * ahead + s * across;
        splashDown(P, rnd, x, w.level, z, t, 0.08, swims ? 0.09 + speed * 0.03 : Math.min(0.5, 0.03 + speed * speed * 0.014), a.vx, a.vz);
        if (!inside) this.ring?.(x, z, 3);
      }
    }
    me.wet = wet;
    me.fall = a.onGround || a.swimming ? 0 : Math.max(0, -(a.vy || 0));
  }

  #car(v, dt, t) {
    const w = this.roam.world.waterAt?.(v.x, v.z), was = this.memory.get(v);
    if (!w && !was) return;
    const me = was ?? { wet: false, way: 0, y: v.y, sunk: 0 };
    if (!was) this.memory.set(v, me);
    const wet = !!w && w.depth > 0.12 && v.y < w.level - 0.05, fall = Math.max(0, (me.y - v.y) / dt), speed = Math.hypot(v.speed || 0, v.lat || 0);
    me.y = v.y;
    if (!wet) { me.wet = false; if (!w) this.memory.delete(v); return; }
    const P = this.particles, rnd = this.random, sn = Math.sin(v.heading), cs = Math.cos(v.heading), vx = sn * (v.speed || 0), vz = -cs * (v.speed || 0);
    if (!me.wet) {
      me.wet = true;
      me.sunk = t;
      const hit = Math.max(speed * 0.6, Math.min(14, fall));
      if (hit > 1.5) {
        const x = v.x + sn * 1.6, z = v.z - cs * 1.6, h = Math.min(4.2, 0.2 + hit * hit * 0.028) * Math.min(1, 0.35 + w.depth * 0.7);
        splashDown(P, rnd, x, w.level, z, t, 1.35, h, vx, vz);
        this.ring?.(x, z, 16);
      }
      return;
    }
    // Driving through it: a sheet off both sides, front wheels first.
    if (speed > 1.6 && w.depth < 1.5) {
      me.way += speed * dt * share(P);
      const power = Math.min(1, speed / 13) * Math.min(1, 0.4 + w.depth * 2);
      for (let k = 0; me.way > 0.28 && k < 6; k++) {
        me.way -= 0.28;
        const side = rnd() < 0.5 ? 1 : -1, along = 1.5 - rnd() * 3 * (rnd() < 0.3 ? 1 : 0), x = v.x + sn * along + cs * side * 0.85, z = v.z - cs * along + sn * side * 0.85;
        sheet(P, rnd, x, w.level, z, cs * side + sn * 0.25, sn * side - cs * 0.25, vx, vz, t, power, 1.3);
      }
    } else if (w.depth > 1.2 && t - me.sunk < 9 && rnd() < dt * 9) {
      // Going under: the air comes out of it.
      splashDown(P, rnd, v.x + (rnd() - 0.5) * 1.6, w.level, v.z + (rnd() - 0.5) * 3, t, 0.12, 0.05 + rnd() * 0.12);
    }
  }

  /** The runabout (lake-trip.js) at `b`, its hull about five metres long: spray off the bow, white water at the motor. */
  boat(b, t, level) {
    const P = this.particles, rnd = this.random, dt = Math.min(0.1, t - (this.boatAt ?? t));
    this.boatAt = t;
    if (!P || !(dt > 0) || !(b.speed > 1.2)) return;
    const sn = Math.sin(b.heading), cs = Math.cos(b.heading), vx = sn * b.speed, vz = -cs * b.speed, power = Math.min(1, (b.speed - 1.2) / 9), turn = b.turn || 0;
    this.boatWay = Math.min(3, (this.boatWay ?? 0) + b.speed * dt * share(P));
    while (this.boatWay > 0.22) {
      this.boatWay -= 0.22;
      // A boat in a turn digs its inner chine in and throws the more of it there.
      const side = rnd() < 0.5 + 0.35 * turn ? 1 : -1, along = 1.5 - rnd() * 1.1, wide = 0.62 + (1.5 - along) * 0.2, x = b.x + sn * along + cs * side * wide, z = b.z - cs * along + sn * side * wide;
      sheet(P, rnd, x, level, z, cs * side, sn * side, vx, vz, t, power * (0.45 + 0.35 * Math.abs(turn)), 1);
      if (rnd() < 0.4) {
        const back = -2.35, px = b.x + sn * back, pz = b.z - cs * back;
        foam(P, rnd, px, level + 0.02, pz, vx * 0.25 + cs * (rnd() - 0.5) * 1.4, 0.7 + 1.5 * power * rnd(), vz * 0.25 + sn * (rnd() - 0.5) * 1.4, t - rnd() * dt, 0.5 + rnd() * 0.35, 0.10, 0.35 + 0.35 * power, level - 0.05, 0.42);
      }
    }
  }
}
