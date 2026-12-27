// Thrown weapons, pure (no DOM, no three.js, no clock; rng passed in): an overarm throw's
// launch, the grenade's flight, bounces and roll on the ground and off walls, the fuse, a frag's
// blast against people and vehicles (shielded by buildings and terrain), and the tear-gas cloud
// that grows, drifts and thins.
import { WEAPONS, blastDamage, canDamage, noCombatZoneAt } from './combat.js';

/** Physics and the gas cloud. */
export const GRENADE = Object.freeze({
  speed: 17.5, // m/s, a firm overarm throw of a 0.4 kg grenade (about 30 m on the flat)
  lob: 0.2, // rad added above the aim line
  gravity: 9.81,
  drag: 0.04, // 1/s
  restitution: 0.32,
  friction: 2.6, // 1/s while rolling
  radius: 0.035,
  gasRise: 4, // s for a cloud to reach its full size
  gasDrift: 0.35, // share of the wind the cloud moves with
});

const finite = (...v) => v.every((n) => typeof n === 'number' && Number.isFinite(n));

/**
 * A grenade leaving the hand at `from` along `dir` (the aim, need not be unit): the throw adds a
 * little lift and the thrower's own velocity. `power` 0.4..1 scales the speed (a short lob).
 */
export function launch(kind, from, dir, { power = 1, carry = [0, 0, 0], owner = null, id = 0 } = {}) {
  const l = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  const hx = dir[0] / l, hz = dir[2] / l;
  const h = Math.hypot(hx, hz) || 1;
  const pitch = Math.asin(Math.max(-1, Math.min(1, dir[1] / l))) + GRENADE.lob;
  const c = Math.min(Math.PI / 2 - 0.05, pitch);
  const v = GRENADE.speed * Math.max(0.4, Math.min(1, power));
  const w = WEAPONS[kind];
  return {
    id, kind, owner, x: from[0], y: from[1], z: from[2],
    vx: (hx / h) * v * Math.cos(c) + carry[0], vy: v * Math.sin(c) + carry[1], vz: (hz / h) * v * Math.cos(c) + carry[2],
    fuse: w?.fuse ?? 3, age: 0, rest: false, bounced: 0, spin: 0,
  };
}

/** Is a point inside a building's walls (below its roof)? */
function inWall(world, x, y, z) {
  return !!world.buildingAt?.(x, z) && y < world.roofHeightAt(x, z);
}

/**
 * Advance one grenade by dt: flight, bounces off the ground and walls, rolling to rest, the fuse.
 * Returns 'bounce' on a hard bounce, 'fuse' when the fuse runs out, else null. Mutates g.
 */
export function stepGrenade(g, world, dt, rng = Math.random) {
  if (!(dt > 0)) return null;
  let out = null;
  g.age += dt;
  g.fuse -= dt;
  if (!g.rest) {
    const px = g.x, py = g.y, pz = g.z;
    const drag = Math.exp(-GRENADE.drag * dt);
    g.vx *= drag; g.vz *= drag;
    g.vy -= GRENADE.gravity * dt;
    g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
    g.spin += dt * Math.hypot(g.vx, g.vz) * 8;
    if (inWall(world, g.x, g.y, g.z)) {
      // Off a wall: back out and reflect the horizontal velocity about whichever axis cleared it.
      const xs = !inWall(world, px, g.y, g.z), zs = !inWall(world, g.x, g.y, pz);
      if (xs || !zs) g.vx = -g.vx * GRENADE.restitution;
      if (zs || !xs) g.vz = -g.vz * GRENADE.restitution;
      g.vx += (rng() - 0.5) * 0.4; g.vz += (rng() - 0.5) * 0.4;
      g.x = px; g.z = pz; g.y = py;
      g.bounced++;
      out = 'bounce';
    }
    const ground = world.heightAt(g.x, g.z) + GRENADE.radius;
    if (g.y <= ground) {
      g.y = ground;
      if (g.vy < -1.2) {
        g.vy = -g.vy * GRENADE.restitution;
        const keep = 0.62 + rng() * 0.12;
        g.vx *= keep; g.vz *= keep;
        g.bounced++;
        out = 'bounce';
      } else {
        g.vy = 0;
        const f = Math.exp(-GRENADE.friction * dt);
        g.vx *= f; g.vz *= f;
        if (Math.hypot(g.vx, g.vz) < 0.08) { g.vx = g.vz = 0; g.rest = true; }
      }
    }
  }
  if (g.fuse <= 0 && !g.done) { g.done = true; out = 'fuse'; }
  return out;
}

/** Line of sight from a blast to a point: false when terrain or a building is in the way. */
export function blastClear(world, from, to) {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
  const d = Math.hypot(dx, dy, dz);
  const n = Math.max(1, Math.ceil(d / 0.4));
  for (let i = 1; i < n; i++) {
    const k = i / n, x = from[0] + dx * k, y = from[1] + dy * k, z = from[2] + dz * k;
    if (y < world.heightAt(x, z) - 0.05 || inWall(world, x, y, z)) return false;
  }
  return true;
}

/**
 * A frag's blast: damage to every target capsule (as combat.js fire() wants them) within its
 * radius, by the distance from the blast to the nearest point of the body and only with a clear
 * line to the body's middle. School grounds stop it; protected targets take nothing.
 * @returns {Array<{id, kind, damage: number, distance: number, point: number[], part: string}>}
 */
export function blastHits(kind, at, world, targets) {
  const w = WEAPONS[kind];
  if (!w?.thrown || !(w.damage > 0) || !finite(...at) || noCombatZoneAt(world, at[0], at[2])) return [];
  const best = new Map();
  for (const tg of targets ?? []) {
    if (!tg || !canDamage(world, tg)) continue;
    const r = tg.r > 0 ? tg.r : 0.35, h = tg.h > 0 ? tg.h : 1.8, y0 = Number.isFinite(tg.y) ? tg.y : 0;
    const cy = Math.max(y0 + r, Math.min(y0 + h - r, at[1]));
    const plan = Math.hypot(tg.x - at[0], tg.z - at[2]);
    const d = Math.max(0, Math.hypot(plan, cy - at[1]) - r);
    if (d >= w.radius) continue;
    const mid = [tg.x, y0 + Math.min(h * 0.55, 1), tg.z];
    if (!blastClear(world, [at[0], at[1] + 0.15, at[2]], mid)) continue;
    const damage = blastDamage(w, d);
    if (!(damage > 0)) continue;
    const key = `${tg.kind}:${tg.id}`;
    const k = plan > 1e-6 ? Math.max(0, plan - r) / plan : 0;
    const point = [at[0] + (tg.x - at[0]) * k, cy, at[2] + (tg.z - at[2]) * k];
    const prev = best.get(key);
    if (!prev || damage > prev.damage) best.set(key, { id: tg.id, kind: tg.kind, damage, distance: d, point, part: 'torso' });
  }
  return [...best.values()];
}

/**
 * Is there a no-combat zone (school grounds) at a point or within `reach` metres of it? Nothing goes off there: a
 * grenade that lands so is a dud, and no gas is thrown or let out where it would drift in.
 */
export function zoneWithin(world, x, z, reach = 0) {
  if (noCombatZoneAt(world, x, z)) return true;
  for (let r = reach; r > 0.5; r -= 3) {
    for (let k = 0; k < 12; k++) if (noCombatZoneAt(world, x + Math.sin(k * Math.PI / 6) * r, z - Math.cos(k * Math.PI / 6) * r)) return true;
  }
  return false;
}

/** A tear-gas cloud released at a point: it grows over GRENADE.gasRise seconds, lasts `lasts`, then thins. */
export function newCloud(at, kind = 'gas', id = 0) {
  const w = WEAPONS[kind];
  return { id, kind, x: at[0], y: at[1], z: at[2], age: 0, radius: w?.radius ?? 6, lasts: w?.lasts ?? 18 };
}

/** Advance a cloud: age and drift with the wind ([x, z] m/s). Returns false once it has gone. */
export function stepCloud(c, dt, wind = [0, 0]) {
  if (!(dt > 0)) return c.age < c.lasts + 4;
  c.age += dt;
  c.x += (wind[0] ?? 0) * GRENADE.gasDrift * dt;
  c.z += (wind[1] ?? 0) * GRENADE.gasDrift * dt;
  return c.age < c.lasts + 4;
}

/** A cloud's size now (m) and density 0..1 (growing in, then thinning out over 4 s after `lasts`). */
export function cloudShape(c) {
  const grow = Math.min(1, c.age / GRENADE.gasRise);
  const size = c.radius * (0.35 + 0.65 * Math.sqrt(grow));
  const density = Math.min(1, c.age / 1.2) * (c.age > c.lasts ? Math.max(0, 1 - (c.age - c.lasts) / 4) : 1);
  return { size, density };
}

/** How much gas is at a point, 0..1, from every cloud (densest in the middle, none past the edge or high above). */
export function gasAt(clouds, x, y, z) {
  let g = 0;
  for (const c of clouds ?? []) {
    const { size, density } = cloudShape(c);
    if (!(density > 0)) continue;
    const d = Math.hypot(x - c.x, z - c.z);
    if (d >= size || y > c.y + 3.2) continue;
    g = Math.max(g, density * (1 - (d / size) ** 2));
  }
  return g;
}
