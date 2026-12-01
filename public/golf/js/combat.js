// Combat: weapons, hit-scan, damage and the protection rules that every damage path obeys.
// Pure module: no DOM, no three.js, no clock; randomness only through a passed-in rng.
//
// Protection is decided in exactly two predicates, canFight (the attacker) and canDamage (the
// victim). fire() and applyDamage() call them themselves, so no caller can skip them by mistake.
// The result of damage is a number and a "down" flag: nothing more.
import { pointInPolygon } from './world.js';

/** Full health for players and pedestrians. */
export const MAX_HEALTH = 100;

/**
 * Weapons. damage: per pellet at close range; range: metres, zero damage beyond; near: distance
 * up to which damage is full, falling linearly to `minFactor` of it at range; rate: shots per
 * second; spread: cone half-angle in radians; pellets per shot; clip: rounds per reload
 * (Infinity for fists); reload: seconds. Fists are melee: a cone of `cone` radians half-angle.
 */
export const WEAPONS = Object.freeze({
  fist: Object.freeze({ label: 'Fists', damage: 10, range: 1.6, near: 1.6, minFactor: 1, rate: 2.5, spread: 0, pellets: 1, clip: Infinity, reload: 0, melee: true, cone: 0.8 }),
  pistol: Object.freeze({ label: 'Pistol', damage: 24, range: 60, near: 15, minFactor: 0.4, rate: 3, spread: 0.015, pellets: 1, clip: 12, reload: 1.4 }),
  shotgun: Object.freeze({ label: 'Shotgun', damage: 11, range: 35, near: 6, minFactor: 0.25, rate: 1, spread: 0.09, pellets: 8, clip: 6, reload: 2.8 }),
  rifle: Object.freeze({ label: 'Rifle', damage: 30, range: 150, near: 40, minFactor: 0.5, rate: 8, spread: 0.008, pellets: 1, clip: 30, reload: 2.2 }),
});

/** Where a respawn falls back to without course.spawn: the clubhouse car park. */
const FALLBACK_SPAWN = [160, 215];
const MARCH = 0.2; // ray-march step in metres
const finite = (...v) => v.every(Number.isFinite);

/**
 * May someone at this position fight at all? False inside any safe zone, when the attacker is
 * protected (in a golf round), inside an interior flagged noWeapons, and on any malformed input.
 * @param {object} world World (needs safeZoneAt)
 * @param {[number, number]} pos [x, z]
 * @param {{protected?: boolean, interior?: {noWeapons?: boolean}|null}} [state]
 * @returns {boolean}
 */
export function canFight(world, pos, state = {}) {
  if (!world || !Array.isArray(pos) || !finite(pos[0], pos[1])) return false;
  if (state?.protected) return false;
  if (state?.interior?.noWeapons) return false;
  return world.safeZoneAt(pos[0], pos[1]) == null;
}

/**
 * May this target be hurt? False when the target is protected, is a vehicle whose occupants are
 * protected (`occupantsProtected`), is in a noWeapons interior, stands inside a safe zone, or is
 * malformed.
 * @param {object} world World (needs safeZoneAt)
 * @param {{x: number, z: number, protected?: boolean, occupantsProtected?: boolean, interior?: object}} target
 * @returns {boolean}
 */
export function canDamage(world, target) {
  if (!world || !target || !finite(target.x, target.z)) return false;
  if (target.protected || target.occupantsProtected) return false;
  if (target.interior?.noWeapons) return false;
  return world.safeZoneAt(target.x, target.z) == null;
}

/**
 * Damage of one pellet at a distance: full up to weapon.near, then linear down to
 * weapon.minFactor of it at weapon.range, and zero beyond range.
 * @param {object} weapon a WEAPONS entry
 * @param {number} distance metres
 * @returns {number}
 */
export function damageAt(weapon, distance) {
  if (!weapon || !(distance >= 0) || distance > weapon.range) return 0;
  const near = Math.min(weapon.near ?? 0, weapon.range);
  if (distance <= near) return weapon.damage;
  const t = (distance - near) / Math.max(1e-9, weapon.range - near);
  return weapon.damage * (1 - t * (1 - (weapon.minFactor ?? 0.3)));
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const along = (o, d, t) => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];

/** Ray (unit rd) against a sphere; nearest t >= 0 or -1. */
function raySphere(ro, rd, c, r) {
  const oc = sub(ro, c);
  const b = dot(rd, oc);
  const h = b * b - (dot(oc, oc) - r * r);
  if (h < 0) return -1;
  const t = -b - Math.sqrt(h);
  return t >= 0 ? t : -1;
}

/** Ray (unit rd) against a capsule from pa to pb of radius r; nearest t >= 0 or -1. */
function rayCapsule(ro, rd, pa, pb, r) {
  const ba = sub(pb, pa);
  const baba = dot(ba, ba);
  if (baba < 1e-9) return raySphere(ro, rd, pa, r);
  const oa = sub(ro, pa);
  const bard = dot(ba, rd);
  const baoa = dot(ba, oa);
  const a = baba - bard * bard;
  let best = -1;
  if (a > 1e-12) {
    const b = baba * dot(rd, oa) - baoa * bard;
    const c = baba * dot(oa, oa) - baoa * baoa - r * r * baba;
    const h = b * b - a * c;
    if (h >= 0) {
      const t = (-b - Math.sqrt(h)) / a;
      const y = baoa + t * bard;
      if (t >= 0 && y > 0 && y < baba) best = t;
    }
  }
  for (const cap of [pa, pb]) {
    const t = raySphere(ro, rd, cap, r);
    if (t >= 0 && (best < 0 || t < best)) best = t;
  }
  return best;
}

/** A target as a vertical capsule: {x, y, z} is its base, r its radius, h its height. */
function targetT(ro, rd, tg) {
  const r = tg.r > 0 ? tg.r : 0.35;
  const h = Math.max(tg.h > 0 ? tg.h : 1.8, 2 * r);
  const y = Number.isFinite(tg.y) ? tg.y : 0;
  return rayCapsule(ro, rd, [tg.x, y + r, tg.z], [tg.x, y + h - r, tg.z], r);
}

/** Ray against a tree trunk (vertical cylinder from the ground to the tree's height). */
function trunkT(world, ro, rd, n) {
  const t = world.trees;
  const tx = t[n * 5];
  const tz = t[n * 5 + 1];
  const height = t[n * 5 + 2];
  const r = 0.07 + 0.016 * height;
  const a = rd[0] * rd[0] + rd[2] * rd[2];
  if (a < 1e-12) return -1;
  const ox = ro[0] - tx;
  const oz = ro[2] - tz;
  const b = ox * rd[0] + oz * rd[2];
  const c = ox * ox + oz * oz - r * r;
  const h = b * b - a * c;
  if (h < 0) return -1;
  const hit = (-b - Math.sqrt(h)) / a;
  if (hit < 0) return -1;
  const base = world.heightAt(tx, tz);
  const y = ro[1] + rd[1] * hit;
  return y >= base && y <= base + height ? hit : -1;
}

/** What the march finds at a point: 'zone' (shot ends silently), 'solid' (impact) or null. */
function probe(world, p) {
  if (!world.inBounds(p[0], p[2])) return 'zone';
  if (world.safeZoneAt(p[0], p[2])) return 'zone';
  if (p[1] < world.heightAt(p[0], p[2])) return 'solid';
  if (world.buildingAt(p[0], p[2]) && p[1] < world.roofHeightAt(p[0], p[2])) return 'solid';
  return null;
}

/** March the ray for terrain, buildings, safe-zone edges and the world's edge. */
function march(world, ro, rd, range) {
  let prev = 0;
  for (let t = MARCH; ; t += MARCH) {
    const tt = Math.min(t, range);
    const kind = probe(world, along(ro, rd, tt));
    if (kind) {
      let lo = prev;
      let hi = tt;
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) / 2;
        if (probe(world, along(ro, rd, mid))) hi = mid; else lo = mid;
      }
      return { t: hi, kind: probe(world, along(ro, rd, hi)) ?? kind };
    }
    if (tt >= range) return null;
    prev = tt;
  }
}

/** Trees whose trunks might cross the ray within range. */
function treesAlong(world, ro, rd, range) {
  if (!world.trees || world.trees.length === 0) return [];
  const found = new Set();
  for (let t = 0; t <= range + 4; t += 8) {
    const p = along(ro, rd, Math.min(t, range));
    for (const n of world.treesNear(p[0], p[2], 6)) found.add(n);
  }
  return [...found];
}

/** One pellet: the nearest of terrain/building/trunk/target, or null. */
function castPellet(world, w, ro, rd, eligible) {
  let bestT = Infinity;
  let best = null;
  const wall = march(world, ro, rd, w.range);
  if (wall) {
    bestT = wall.t;
    best = wall.kind === 'solid' ? { id: null, kind: 'world' } : { stop: true };
  }
  for (const n of treesAlong(world, ro, rd, w.range)) {
    const t = trunkT(world, ro, rd, n);
    if (t >= 0 && t < bestT && t <= w.range) { bestT = t; best = { id: null, kind: 'world' }; }
  }
  for (const tg of eligible) {
    const t = targetT(ro, rd, tg);
    if (t >= 0 && t < bestT && t <= w.range) { bestT = t; best = { id: tg.id, kind: tg.kind, target: tg }; }
  }
  if (!best || best.stop) return null;
  const point = along(ro, rd, bestT);
  // Belt and braces: the victim is re-checked at the moment of the hit.
  const damage = best.target && canDamage(world, best.target) ? damageAt(w, bestT) : 0;
  if (best.target && damage === 0) return null;
  return { id: best.id, kind: best.kind, point, distance: bestT, damage };
}

/** Direction jittered uniformly within a cone of half-angle `spread`. */
function jitter(d, spread, rng) {
  if (!(spread > 0)) return d;
  const theta = spread * Math.sqrt(rng());
  const phi = 2 * Math.PI * rng();
  let u = Math.abs(d[1]) < 0.99 ? [d[2], 0, -d[0]] : [0, -d[2], d[1]];
  const ul = Math.hypot(...u);
  u = u.map((v) => v / ul);
  const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  return [0, 1, 2].map((i) => d[i] * c + (u[i] * Math.cos(phi) + v[i] * Math.sin(phi)) * s);
}

/** Melee: the nearest eligible target within reach in a cone in front, with nothing solid between. */
function melee(world, w, ro, rd, eligible) {
  const hl = Math.hypot(rd[0], rd[2]);
  if (hl < 1e-6) return [];
  const fx = rd[0] / hl;
  const fz = rd[2] / hl;
  let best = null;
  for (const tg of eligible) {
    const dx = tg.x - ro[0];
    const dz = tg.z - ro[2];
    const centre = Math.hypot(dx, dz);
    const r = tg.r > 0 ? tg.r : 0.35;
    const reach = Math.max(0, centre - r);
    if (reach > w.range) continue;
    const y = Number.isFinite(tg.y) ? tg.y : 0;
    const h = tg.h > 0 ? tg.h : 1.8;
    if (ro[1] < y - 0.5 || ro[1] > y + h + 0.5) continue;
    if (centre > 1e-6 && (dx * fx + dz * fz) / centre < Math.cos(w.cone ?? 0.8)) continue;
    const mid = [(ro[0] + tg.x) / 2, ro[1], (ro[2] + tg.z) / 2];
    if (probe(world, mid)) continue;
    if (!best || reach < best.reach) best = { tg, reach, centre };
  }
  if (!best || !canDamage(world, best.tg)) return [];
  const k = best.centre > 1e-6 ? best.reach / best.centre : 0;
  const point = [ro[0] + (best.tg.x - ro[0]) * k, ro[1], ro[2] + (best.tg.z - ro[2]) * k];
  return [{ id: best.tg.id, kind: best.tg.kind, point, distance: best.reach, damage: damageAt(w, Math.min(best.reach, w.range)) }];
}

/**
 * Fire one shot (or one punch). Returns the hits: for each pellet the nearest thing struck, with
 * its point and distance; targets carry their id and kind and a damage number, world impacts
 * (terrain, buildings, trunks) have id null and damage 0. A pellet that reaches a safe zone's
 * edge or the world's edge ends there silently. Targets that fail canDamage are not hit at all
 * (shots pass them by). When the shooter fails canFight, at its own position or at the muzzle,
 * or no shooter is given, nothing happens and [] is returned.
 *
 * Ammunition, fire rate and reloads are the caller's business.
 * @param {string|object} weapon a WEAPONS key or entry
 * @param {[number, number, number]} origin muzzle position
 * @param {[number, number, number]} dir aim direction (need not be unit length)
 * @param {object} world World
 * @param {Array<{id, kind: 'player'|'ped'|'vehicle', x, y, z, r, h, protected?, occupantsProtected?}>} targets
 *   vertical capsules with their base at {x, y, z}
 * @param {() => number} rng uniform 0..1
 * @param {{shooter: {x: number, z: number, protected?: boolean, interior?: object|null}}} opts the shooter's own state
 * @returns {Array<{id: *, kind: string, point: number[], distance: number, damage: number}>}
 */
export function fire(weapon, origin, dir, world, targets, rng, opts) {
  const w = typeof weapon === 'string' ? (Object.hasOwn(WEAPONS, weapon) ? WEAPONS[weapon] : null) : weapon;
  if (!w || !(w.range > 0) || !(w.damage >= 0)) return [];
  const shooter = opts?.shooter;
  if (!shooter || !canFight(world, [shooter.x, shooter.z], shooter)) return [];
  if (!Array.isArray(origin) || !Array.isArray(dir) || !finite(...origin, ...dir)) return [];
  if (!canFight(world, [origin[0], origin[2]], shooter)) return [];
  const l = Math.hypot(dir[0], dir[1], dir[2]);
  if (!(l > 1e-9)) return [];
  const rd = [dir[0] / l, dir[1] / l, dir[2] / l];
  const eligible = (targets ?? []).filter((tg) => canDamage(world, tg));
  if (w.melee) return melee(world, w, origin, rd, eligible);
  const hits = [];
  const pellets = Math.max(1, Math.floor(w.pellets ?? 1));
  for (let i = 0; i < pellets; i++) {
    const hit = castPellet(world, w, origin, jitter(rd, w.spread, rng), eligible);
    if (hit) hits.push(hit);
  }
  return hits;
}

/**
 * Take damage off an entity's health (mutates entity.health), clamped to 0..MAX_HEALTH; `down`
 * at 0. Protected entities, vehicles with protected occupants and, when `world` is given,
 * anything standing in a safe zone take nothing. Negative or non-finite amounts do nothing.
 * @param {{health?: number, protected?: boolean, occupantsProtected?: boolean, x?: number, z?: number}} entity
 * @param {number} amount
 * @param {object} [world] World, to also refuse damage inside safe zones
 * @returns {{health: number, down: boolean}}
 */
export function applyDamage(entity, amount, world) {
  let health = Number.isFinite(entity.health) ? entity.health : MAX_HEALTH;
  health = Math.min(MAX_HEALTH, Math.max(0, health));
  const shielded = entity.protected || entity.occupantsProtected || (world && finite(entity.x, entity.z) && !canDamage(world, entity));
  if (!shielded && Number.isFinite(amount) && amount > 0) health = Math.max(0, health - amount);
  entity.health = health;
  return { health, down: health <= 0 };
}

function inZone(course, x, z) {
  return (course?.zones ?? []).some((zone) => pointInPolygon(x, z, zone.poly));
}

/**
 * Where a downed or arrested player comes back: course.spawn (else the clubhouse car park near
 * (160, 215)), jittered up to 4 m, never inside a protected zone.
 * @param {object} course course.json
 * @param {() => number} rng
 * @returns {[number, number, number]} [x, z, heading]
 */
export function respawnPoint(course, rng) {
  const [sx, sz] = Array.isArray(course?.spawn?.pos) && finite(...course.spawn.pos) ? course.spawn.pos : FALLBACK_SPAWN;
  const heading = Number.isFinite(course?.spawn?.heading) ? course.spawn.heading : 0;
  for (let i = 0; i < 12; i++) {
    const r = 4 * Math.sqrt(rng());
    const a = 2 * Math.PI * rng();
    const x = sx + r * Math.cos(a);
    const z = sz + r * Math.sin(a);
    if (!inZone(course, x, z)) return [x, z, heading];
  }
  if (!inZone(course, sx, sz)) return [sx, sz, heading];
  for (let r = 5; r <= 1000; r += 5) {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * 2 * Math.PI;
      const x = sx + r * Math.cos(a);
      const z = sz + r * Math.sin(a);
      if (!inZone(course, x, z)) return [x, z, heading];
    }
  }
  return [sx, sz, heading];
}

/**
 * Damage from landing: none below 9 m/s (a drop of about 4 m), rising to lethal at 25 m/s
 * (about 32 m) or after 6 s in the air.
 * @param {number} airSeconds time since leaving the ground
 * @param {number} impactSpeed downward speed at impact, m/s
 * @returns {number}
 */
export function fallDamage(airSeconds, impactSpeed) {
  if (airSeconds >= 6) return MAX_HEALTH;
  const v = Math.abs(impactSpeed);
  if (!(v > 9)) return 0;
  return Math.min(MAX_HEALTH, MAX_HEALTH * Math.pow((v - 9) / 16, 1.5));
}

/**
 * Damage to a body struck by a vehicle at `speed` m/s: none below 3 m/s, about 18 at 8 m/s,
 * lethal from about 18.5 m/s. Protection is the caller's (vehicle.js skips protected bodies) and
 * applyDamage's business.
 * @param {number} speed
 * @returns {number}
 */
export function vehicleHitDamage(speed) {
  const s = Math.abs(speed);
  if (!(s > 3)) return 0;
  return Math.min(MAX_HEALTH, 0.3 * (s - 3) ** 2 + 2 * (s - 3));
}
