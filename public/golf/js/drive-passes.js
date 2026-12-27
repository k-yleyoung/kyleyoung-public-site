// What the player's car goes past closely: other cars, poles, signs and trees. Feeds the rush of air you hear
// (vehicle-audio.js pass) and the near misses (drive-rewards.js). Pure: no DOM, no three.js, no memory between frames.
import { VEHICLES, vehicleSpec } from './vehicle.js';

export const PASS = Object.freeze({ speed: 8, reach: 3.4, look: 7 }); // m/s, m between the sides, m around the car
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const pool = Array.from({ length: 6 }, () => ({ kind: 'car', side: 0, gap: 0, closing: 0, speed: 0, object: null }));
const out = [];

/** Its speed over the ground along (fx, fz): a car's from its heading, nothing for what stands still. */
const along = (o, fx, fz) => {
  const sp = Number.isFinite(o.speed) ? o.speed : 0, lat = Number.isFinite(o.lat) ? o.lat : 0, h = o.heading || 0;
  return (Math.sin(h) * sp + Math.cos(h) * lat) * fx + (-Math.cos(h) * sp + Math.sin(h) * lat) * fz;
};

/**
 * Everything the car drew level with during this frame, nearest things only: [{kind: 'car'|'post'|'tree', side (-1 left,
 * 1 right), gap (m between the two sides), closing (m/s past each other), speed (its own, m/s), object}]. The array and
 * its records are reused by the next call.
 * @param {object} v the vehicle driven, after its step @param {number} dt seconds
 * @param {{cars?: object[], posts?: object[], world?: object}} near cars as roam.js othersNear, posts as destruct-state.js
 *   fixturesNear, and the world for its trees
 */
export function passes(v, dt, { cars = null, posts = null, world = null } = {}) {
  out.length = 0;
  if (!(dt > 0) || !v || v.wrecked || v.air > 1.2) return out;
  const own = Math.hypot(v.speed || 0, v.lat || 0);
  if (own < PASS.speed) return out;
  // Along the way the car is going, which in a slide is not the way it points.
  const sin = Math.sin(v.heading), cos = Math.cos(v.heading), lat = v.lat || 0;
  const fx = (sin * v.speed + cos * lat) / own, fz = (-cos * v.speed + sin * lat) / own;
  const s = vehicleSpec(v) ?? VEHICLES.car, turn = Math.abs(Math.sin(Math.atan2(lat, v.speed)));
  const half = s.width / 2 * Math.sqrt(1 - turn * turn) + s.length / 2 * turn;
  const add = (kind, x, z, wide, speed, object) => {
    const dx = x - v.x, dz = z - v.z, ahead = dx * fx + dz * fz, closing = own - speed;
    if (closing < PASS.speed || ahead > 0 || ahead + closing * dt <= 0 || out.length >= pool.length) return;
    const across = dx * -fz + dz * fx, gap = Math.abs(across) - half - wide;
    if (gap > PASS.reach) return;
    const p = pool[out.length];
    p.kind = kind; p.side = Math.sign(across) || 1; p.gap = Math.max(0, gap); p.closing = closing; p.speed = Math.abs(speed); p.object = object;
    out.push(p);
  };
  for (const o of cars ?? []) {
    if (Math.abs((o.y ?? v.y) - v.y) > 2.5) continue;
    const spec = VEHICLES[o.kind], w = o.width ?? spec?.width ?? 1.9, l = o.length ?? spec?.length ?? 4.6;
    const c = Math.abs(Math.sin(o.heading || 0) * fx - Math.cos(o.heading || 0) * fz); // 1 when it lies along our way
    add('car', o.x, o.z, w / 2 * c + l / 2 * Math.sqrt(Math.max(0, 1 - c * c)), along(o, fx, fz), o);
  }
  for (const f of posts ?? []) add('post', f.x, f.z, .12, 0, f);
  const t = world?.trees;
  if (t?.length && world.treesNear && own > 11) for (const n of world.treesNear(v.x, v.z, half + PASS.reach)) add('tree', t[n * 5], t[n * 5 + 1], .25, 0, null);
  return out;
}

/** How loud its rush of air is, 0..1. */
export const passLoudness = (p) => clamp((p.closing - 9) / 34, 0, 1) * clamp(1.15 - p.gap / PASS.reach, 0, 1) * (p.kind === 'car' ? 1 : .55);
