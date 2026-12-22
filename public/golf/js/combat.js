// Combat: weapons, hit-scan, damage and the protection rules that every damage path obeys.
// Pure module: no DOM, no three.js, no clock; randomness only through a passed-in rng.
//
// Protection is decided in exactly two predicates, canFight (the attacker) and canDamage (the
// victim). fire() and applyDamage() call them themselves, so no caller can skip them by mistake.
// Weapons can be drawn and used anywhere in free roam except on school grounds (campuses and
// their buildings), and a player in a golf round stays protected. The result of damage is a
// number and a "down" flag: nothing more.
import { pointInPolygon } from './world.js';
import { hypot, hypot3 } from './object-shape.js';

/** Full health for players and pedestrians. */
export const MAX_HEALTH = 100;

/**
 * Weapons, all generic. damage: per pellet at close range; range: metres, zero damage beyond;
 * near: distance up to which damage is full, falling linearly to `minFactor` of it at range;
 * rate: shots per second; spread: cone half-angle in radians; pellets per shot; clip: rounds the
 * weapon holds (Infinity for melee); reload: seconds for a full reload. Melee weapons strike a
 * cone of `cone` radians half-angle. Thrown weapons (grenades) never hit-scan: `radius` is the
 * blast or cloud, `fuse` seconds, `range` how far a throw can land.
 *
 * cat: the weapon-wheel category; cal: the ammunition it shares with others; feed: how it reloads
 * ('magazine' all at once, 'tube' a round at a time every `perRound` s, 'cylinder' a revolver's
 * speedloader, 'break' a break-action's two shells, 'internal' a bolt rifle loaded a round at a
 * time); auto: keeps firing while the trigger is held; scope: optical magnification.
 */
const W = (o) => Object.freeze(o);
export const WEAPONS = Object.freeze({
  fist: W({ label: 'Fists', cat: 'melee', damage: 10, range: 1.6, near: 1.6, minFactor: 1, rate: 2.5, spread: 0, pellets: 1, clip: Infinity, reload: 0, melee: true, cone: 0.8, auto: true }),
  bat: W({ label: 'Baseball bat', cat: 'melee', damage: 27, range: 1.95, near: 1.95, minFactor: 1, rate: 1.2, spread: 0, pellets: 1, clip: Infinity, reload: 0, melee: true, cone: 0.9 }),
  knife: W({ label: 'Knife', cat: 'melee', damage: 32, range: 1.35, near: 1.35, minFactor: 1, rate: 2, spread: 0, pellets: 1, clip: Infinity, reload: 0, melee: true, cone: 0.55 }),
  crowbar: W({ label: 'Crowbar', cat: 'melee', damage: 29, range: 1.75, near: 1.75, minFactor: 1, rate: 1.35, spread: 0, pellets: 1, clip: Infinity, reload: 0, melee: true, cone: 0.75 }),
  pistol: W({ label: 'Pistol', cat: 'handgun', cal: '9mm', feed: 'magazine', damage: 26, range: 60, near: 15, minFactor: 0.4, rate: 4, spread: 0.011, pellets: 1, clip: 12, reload: 1.25 }),
  revolver: W({ label: 'Revolver', cat: 'handgun', cal: '.357', feed: 'cylinder', damage: 44, range: 70, near: 18, minFactor: 0.4, rate: 2.1, spread: 0.009, pellets: 1, clip: 6, reload: 2.3 }),
  smg: W({ label: 'SMG', cat: 'smg', cal: '9mm', feed: 'magazine', damage: 19, range: 55, near: 12, minFactor: 0.35, rate: 14, spread: 0.025, pellets: 1, clip: 30, reload: 1.85, auto: true }),
  shotgun: W({ label: 'Shotgun', cat: 'shotgun', cal: '12ga', feed: 'tube', damage: 13, range: 35, near: 8, minFactor: 0.3, rate: 1.15, spread: 0.072, pellets: 8, clip: 6, reload: 2.4, perRound: 0.36 }),
  doublebarrel: W({ label: 'Double-barrel', cat: 'shotgun', cal: '12ga', feed: 'break', damage: 14, range: 32, near: 9, minFactor: 0.3, rate: 3.5, spread: 0.068, pellets: 9, clip: 2, reload: 1.95 }),
  rimfire: W({ label: '.22 rifle', cat: 'rifle', cal: '.22', feed: 'magazine', damage: 12, range: 100, near: 30, minFactor: 0.35, rate: 4.5, spread: 0.004, pellets: 1, clip: 10, reload: 1.9 }),
  rifle: W({ label: 'Rifle', cat: 'rifle', cal: '5.56', feed: 'magazine', damage: 32, range: 150, near: 40, minFactor: 0.5, rate: 8.5, spread: 0.006, pellets: 1, clip: 30, reload: 1.95, auto: true }),
  compact: W({ label: 'Compact rifle', cat: 'rifle', cal: '5.56', feed: 'magazine', damage: 28, range: 110, near: 30, minFactor: 0.45, rate: 11, spread: 0.011, pellets: 1, clip: 30, reload: 1.75, auto: true }),
  hunting: W({ label: 'Hunting rifle', cat: 'sniper', cal: '.30-06', feed: 'internal', damage: 80, range: 320, near: 150, minFactor: 0.7, rate: 0.85, spread: 0.0015, pellets: 1, clip: 4, reload: 2.9, perRound: 0.62, scope: 4 }),
  sniper: W({ label: 'Sniper rifle', cat: 'sniper', cal: '.308', feed: 'magazine', damage: 105, range: 480, near: 250, minFactor: 0.75, rate: 0.85, spread: 0.001, pellets: 1, clip: 5, reload: 2.6, scope: 8 }),
  frag: W({ label: 'Frag grenade', cat: 'thrown', cal: 'frag', feed: 'magazine', damage: 150, range: 42, near: 3, minFactor: 0, rate: 1, spread: 0, pellets: 1, clip: 1, reload: 0.7, thrown: true, radius: 10, fuse: 3.2 }),
  gas: W({ label: 'Tear gas', cat: 'thrown', cal: 'gas', feed: 'magazine', damage: 0, range: 42, near: 0, minFactor: 0, rate: 1, spread: 0, pellets: 1, clip: 1, reload: 0.7, thrown: true, radius: 6.5, fuse: 1.6, lasts: 20 }),
});

/**
 * Weapon-wheel categories in GTA V wheel order (clockwise from the top): handguns, machine guns,
 * assault rifles, sniper rifles, melee/unarmed, shotguns, heavy/special, throwables.
 */
export const CATEGORIES = Object.freeze(['handgun', 'smg', 'rifle', 'sniper', 'melee', 'shotgun', 'special', 'thrown']);

/**
 * Damage of a blast (a thrown weapon) at `distance` m from its centre: full within `near`, then
 * falling with the square of the distance to nothing at `radius`.
 */
export function blastDamage(weapon, distance) {
  const w = typeof weapon === 'string' ? WEAPONS[weapon] : weapon;
  if (!w?.thrown || !(distance >= 0) || distance >= w.radius) return 0;
  if (distance <= w.near) return w.damage;
  const k = 1 - (distance - w.near) / (w.radius - w.near);
  return w.damage * k * k;
}

/**
 * Soft body armour (a concealable vest) on a hit to `part`. It covers the torso: it stops most of
 * a handgun round, shotgun pellets and blast fragments and wears down as it does; a rifle round
 * goes through it with a little taken off. Head, arm and leg hits are not covered.
 * @param {number} armor 0..100
 * @param {number} damage
 * @param {{part?: string, weapon?: string}} hit
 * @returns {{damage: number, armor: number}} damage that reaches the body, armour left
 */
export function armorAbsorb(armor, damage, { part = 'torso', weapon = null } = {}) {
  const a = Number.isFinite(armor) ? Math.max(0, Math.min(100, armor)) : 0;
  if (!(damage > 0) || a <= 0) return { damage: Math.max(0, damage || 0), armor: a };
  const w = WEAPONS[weapon];
  const covered = part === 'torso' || (w?.thrown && part !== 'head');
  if (!covered || w?.melee && weapon !== 'knife') return { damage, armor: a };
  const rifle = w && (w.cat === 'rifle' || w.cat === 'sniper') && w.cal !== '.22';
  const share = rifle ? 0.3 : 0.85;
  const stopped = Math.min(a, damage * share);
  return { damage: damage - stopped, armor: Math.max(0, a - stopped * (rifle ? 1.6 : 1)) };
}

/** Where a respawn falls back to without course.spawn: the clubhouse car park. */
const FALLBACK_SPAWN = [160, 215];
const MARCH = 0.2; // ray-march step in metres
const finite = (...v) => v.every(Number.isFinite);

/** Protected-place kinds where nobody may fight and nothing can be damaged: school grounds. */
export const NO_COMBAT_ZONES = Object.freeze(['school']);

/**
 * The no-combat zone (a school campus) at a point, or null. Other protected places (hospitals,
 * churches, playgrounds) no longer stop weapons.
 * @param {object} world World (needs safeZoneAt)
 * @returns {object|null}
 */
export function noCombatZoneAt(world, x, z) {
  const zone = world?.safeZoneAt?.(x, z);
  return zone && NO_COMBAT_ZONES.includes(zone.kind) ? zone : null;
}

const views = new WeakMap();

/**
 * The world as the combat rules see it: the same object and methods, except that safeZoneAt
 * reports only no-combat zones. Give it to shared checks (roam-sync acceptHit, heat reports) so
 * they follow the same rules as fire() and canDamage(). Cached per world.
 * @param {object} world
 * @returns {object}
 */
export function combatWorld(world) {
  if (!world || typeof world !== 'object') return world;
  let view = views.get(world);
  if (!view) {
    const bound = new Map([['safeZoneAt', (x, z) => noCombatZoneAt(world, x, z)]]);
    view = new Proxy(world, {
      get(target, key) {
        if (bound.has(key)) return bound.get(key);
        const value = Reflect.get(target, key, target);
        if (typeof value !== 'function') return value;
        const fn = value.bind(target);
        bound.set(key, fn);
        return fn;
      },
    });
    views.set(world, view);
  }
  return view;
}

/**
 * May someone at this position fight at all? False when the attacker is protected (in a golf
 * round), inside a school building, on school grounds, and on any malformed input.
 * @param {object} world World (needs safeZoneAt)
 * @param {[number, number]} pos [x, z]
 * @param {{protected?: boolean, interior?: {kind?: string}|null}} [state]
 * @returns {boolean}
 */
export function canFight(world, pos, state = {}) {
  if (!world || !Array.isArray(pos) || !finite(pos[0], pos[1])) return false;
  if (state?.protected) return false;
  if (state?.interior?.kind === 'school') return false;
  return noCombatZoneAt(world, pos[0], pos[1]) == null;
}

/**
 * May this target be hurt? False when the target is protected (a player in a golf round), is a
 * vehicle whose occupants are protected (`occupantsProtected`), is inside a school building,
 * stands on school grounds, or is malformed.
 * @param {object} world World (needs safeZoneAt)
 * @param {{x: number, z: number, protected?: boolean, occupantsProtected?: boolean, interior?: object}} target
 * @returns {boolean}
 */
export function canDamage(world, target) {
  if (!world || !target || !finite(target.x, target.z)) return false;
  if (target.protected || target.occupantsProtected) return false;
  if (target.interior?.kind === 'school') return false;
  return noCombatZoneAt(world, target.x, target.z) == null;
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
  if (noCombatZoneAt(world, p[0], p[2])) return 'zone';
  if (p[1] < world.heightAt(p[0], p[2])) return 'solid';
  if (world.buildingAt(p[0], p[2]) && p[1] < world.roofHeightAt(p[0], p[2])) return 'solid';
  return null;
}

/** Ground or building, for a point the march found solid. */
const solidKind = (world, p) => (p[1] < world.heightAt(p[0], p[2]) ? 'ground' : 'building');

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
      const at = along(ro, rd, hi);
      const found = probe(world, at) ?? kind;
      return { t: hi, kind: found, surface: found === 'solid' ? solidKind(world, at) : null };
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

/**
 * Damage multipliers by where a bullet strikes a person (a vertical capsule): the head and neck
 * above HEAD_FROM of the body's height, the legs below LEGS_TO, an arm when a shot at chest
 * height only grazes the outer ARM_FROM of the capsule's radius.
 */
export const BODY_PARTS = Object.freeze({ head: 3, torso: 1, arm: 0.75, legs: 0.7 });
export const HEAD_FROM = 0.84;
export const LEGS_TO = 0.47;
export const ARM_FROM = 0.62;

/**
 * Which part of a person-sized capsule a point at height `y` strikes; `graze` is how far off the
 * capsule's axis the shot passed, as a fraction of its radius (0 dead centre, 1 the edge).
 */
export function bodyPart(target, y, graze = 0) {
  const h = target.h > 0 ? target.h : 1.8;
  const base = Number.isFinite(target.y) ? target.y : 0;
  const f = (y - base) / h;
  return f >= HEAD_FROM ? 'head' : f < LEGS_TO ? 'legs' : graze >= ARM_FROM ? 'arm' : 'torso';
}

/** How far off a target's vertical axis a ray passes, as a fraction of its radius. */
function grazeOf(ro, rd, tg) {
  const hx = rd[0], hz = rd[2], hl = hypot(hx, hz);
  if (!(hl > 1e-6)) return 0;
  const ox = tg.x - ro[0], oz = tg.z - ro[2];
  return Math.abs(ox * hz - oz * hx) / hl / (tg.r > 0 ? tg.r : 0.35);
}

/** One pellet: the nearest of terrain/building/trunk/target, or null. */
function castPellet(world, w, ro, rd, eligible) {
  let bestT = Infinity;
  let best = null;
  const wall = march(world, ro, rd, w.range);
  if (wall) {
    bestT = wall.t;
    best = wall.kind === 'solid' ? { id: null, kind: 'world', surface: wall.surface } : { stop: true };
  }
  for (const n of treesAlong(world, ro, rd, w.range)) {
    const t = trunkT(world, ro, rd, n);
    if (t >= 0 && t < bestT && t <= w.range) { bestT = t; best = { id: null, kind: 'world', surface: 'trunk' }; }
  }
  for (const tg of eligible) {
    const t = targetT(ro, rd, tg);
    if (t >= 0 && t < bestT && t <= w.range) { bestT = t; best = { id: tg.id, kind: tg.kind, target: tg }; }
  }
  if (!best || best.stop) return null;
  const point = along(ro, rd, bestT);
  if (!best.target) return { id: null, kind: 'world', point, distance: bestT, damage: 0, surface: best.surface ?? 'ground' };
  // Belt and braces: the victim is re-checked at the moment of the hit.
  if (!canDamage(world, best.target)) return null;
  const person = best.kind === 'ped' || best.kind === 'player';
  const part = person ? bodyPart(best.target, point[1], grazeOf(ro, rd, best.target))
    : best.kind === 'vehicle' && point[1] - (best.target.y ?? 0) > 0.6 * (best.target.h > 0 ? best.target.h : 1.5) ? 'glass' : 'body';
  const damage = damageAt(w, bestT) * (person ? BODY_PARTS[part] : 1);
  if (damage === 0) return null;
  return { id: best.id, kind: best.kind, point, distance: bestT, damage, part };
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
  const hl = hypot(rd[0], rd[2]);
  if (hl < 1e-6) return [];
  const fx = rd[0] / hl;
  const fz = rd[2] / hl;
  let best = null;
  for (const tg of eligible) {
    const dx = tg.x - ro[0];
    const dz = tg.z - ro[2];
    const centre = hypot(dx, dz);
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
 * its point and distance; targets carry their id and kind, a damage number and the `part` struck
 * (people: 'head' | 'torso' | 'arm' | 'legs', scaled by BODY_PARTS; vehicles: 'glass' | 'body'); world
 * impacts have id null, damage 0 and a `surface` ('ground' | 'building' | 'trunk'). A pellet that reaches a school
 * campus's edge or the world's edge ends there silently. Targets that fail canDamage are not hit at all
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
 * @param {{shooter: {x: number, z: number, protected?: boolean, interior?: object|null}, sway?: number, power?: number}} opts the
 *   shooter's own state, an optional aim error in radians (recoil bloom, a moving car) that moves the whole shot,
 *   and for melee a strength multiplier (a combo's finishing blow, up to 3)
 * @returns {Array<{id: *, kind: string, point: number[], distance: number, damage: number, part?: string, surface?: string}>}
 */
export function fire(weapon, origin, dir, world, targets, rng, opts) {
  const w = typeof weapon === 'string' ? (Object.hasOwn(WEAPONS, weapon) ? WEAPONS[weapon] : null) : weapon;
  if (!w || w.thrown || !(w.range > 0) || !(w.damage >= 0)) return [];
  const shooter = opts?.shooter;
  if (!shooter || !canFight(world, [shooter.x, shooter.z], shooter)) return [];
  if (!Array.isArray(origin) || !Array.isArray(dir) || !finite(...origin, ...dir)) return [];
  if (!canFight(world, [origin[0], origin[2]], shooter)) return [];
  const l = hypot3(dir[0], dir[1], dir[2]);
  if (!(l > 1e-9)) return [];
  const rd = [dir[0] / l, dir[1] / l, dir[2] / l];
  const eligible = (targets ?? []).filter((tg) => canDamage(world, tg));
  if (w.melee) {
    const hits = melee(world, w, origin, rd, eligible);
    const power = opts.power > 0 ? Math.min(opts.power, 3) : 1;
    for (const h of hits) h.damage *= power;
    return hits;
  }
  const hits = [];
  const pellets = Math.max(1, Math.floor(w.pellets ?? 1));
  // Sway (bloom, a moving car) moves the whole shot; spread fans the pellets about it.
  const aim = opts.sway > 0 ? jitter(rd, Math.min(opts.sway, 0.2), rng) : rd;
  for (let i = 0; i < pellets; i++) {
    const hit = castPellet(world, w, origin, jitter(aim, w.spread, rng), eligible);
    if (hit) hits.push(hit);
  }
  return hits;
}

/**
 * Take damage off an entity's health (mutates entity.health), clamped to 0..MAX_HEALTH; `down`
 * at 0. Protected entities, vehicles with protected occupants and, when `world` is given,
 * anything standing on school grounds take nothing. Negative or non-finite amounts do nothing.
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
 * Damage by the height of a drop (m): a hop costs nothing, about 4 m hurts, 8-10 m is severe
 * and about 15 m is fatal. Linear between the rows.
 */
export const FALL_DAMAGE = Object.freeze([[2.5, 0], [4, 18], [6, 36], [8, 55], [10, 72], [13, 90], [15, MAX_HEALTH]]);

/**
 * Damage from landing on solid ground, from the downward speed at impact (the equivalent drop
 * height is v^2 / 2g; see FALL_DAMAGE), or lethal after 6 s in the air. Water landings never get
 * here (avatar.js reports no impact for them).
 * @param {number} airSeconds time since leaving the ground
 * @param {number} impactSpeed downward speed at impact, m/s
 * @returns {number}
 */
export function fallDamage(airSeconds, impactSpeed) {
  if (airSeconds >= 6) return MAX_HEALTH;
  const v = Math.abs(impactSpeed);
  if (!Number.isFinite(v)) return 0;
  const h = (v * v) / (2 * 9.81);
  const rows = FALL_DAMAGE;
  if (h <= rows[0][0]) return 0;
  for (let i = 1; i < rows.length; i++) {
    const [h1, d1] = rows[i];
    if (h <= h1) {
      const [h0, d0] = rows[i - 1];
      return Math.round((d0 + (d1 - d0) * (h - h0) / (h1 - h0)) * 1e6) / 1e6;
    }
  }
  return MAX_HEALTH;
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
