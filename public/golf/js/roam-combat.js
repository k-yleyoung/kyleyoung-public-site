// Free-roam combat glue: the player's loadout (weapon, ammo, clip, reload, fire rate), weapon
// pickups, where fighting is allowed, assembling hit-scan targets from the world's people and
// vehicles, damage to pedestrians and vehicles, being struck by a vehicle, re-checking hit
// claims from other players, police steering for the real vehicle model, sight and arrests.
// Pure: no DOM, no three.js, no clock. Imports only other pure modules.
import { WEAPONS, canDamage, damageAt } from './combat.js';
import { acceptHit } from './roam-sync.js';
import { VEHICLES } from './vehicle.js';
import { SURFACE } from './config.js';
import { pointInPolygon } from './world.js';
import { activePolice } from './wanted.js';
export { policeSees, newArrest, clearArrest, arrestStep } from './wanted.js';

/** Weapon slots in key order (1 to 4). */
export const SLOTS = Object.freeze(['fist', 'pistol', 'shotgun', 'rifle']);
/** Rounds a pickup gives. */
export const PICKUP_AMMO = Object.freeze({ pistol: 36, shotgun: 18, rifle: 60 });
/** Seconds before a taken pickup comes back. */
export const PICKUP_RESPAWN = 60;
/** Pedestrians' health for gunfire (each hit knocks them down; zero is a knock-out that fades away). */
export const PED_HEALTH = 60;
/** Weapons that keep firing while the trigger is held. */
const AUTO = new Set(['rifle', 'fist']);
const GUNS = ['pistol', 'shotgun', 'rifle'];
/** Speed (m/s) at which a vehicle hitting someone on foot counts as a hit. */
const STRIKE_SPEED = 3;

const finite = (...v) => v.every((n) => typeof n === 'number' && Number.isFinite(n));
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// ---------- loadout ----------

/** Fists only. clip: rounds in each weapon, ammo: rounds in reserve. */
export function newLoadout() {
  return {
    weapon: 'fist',
    owned: { fist: true, pistol: false, shotgun: false, rifle: false },
    clip: { pistol: 0, shotgun: 0, rifle: 0 },
    ammo: { pistol: 0, shotgun: 0, rifle: 0 },
    reload: 0, // seconds left on a reload (0: not reloading)
    cooldown: 0, // seconds until the next shot
    holstered: false, // set by the controller where fighting is not allowed
  };
}

/** Add a weapon and rounds (filling an empty clip first). Draws it if only fists were held. Returns rounds added. */
export function giveWeapon(l, weapon, rounds) {
  if (!GUNS.includes(weapon) || !(rounds > 0)) return 0;
  const n = Math.floor(rounds);
  const first = !GUNS.some((w) => l.owned[w]);
  l.owned[weapon] = true;
  l.ammo[weapon] += n;
  if (l.clip[weapon] === 0 && !(l.weapon === weapon && l.reload > 0)) {
    const take = Math.min(WEAPONS[weapon].clip, l.ammo[weapon]);
    l.clip[weapon] += take;
    l.ammo[weapon] -= take;
  }
  if (first && l.weapon === 'fist') selectWeapon(l, weapon);
  return n;
}

/** Draw a weapon you own; cancels a reload. */
export function selectWeapon(l, weapon) {
  if (!SLOTS.includes(weapon) || !l.owned[weapon]) return false;
  if (l.weapon !== weapon) { l.weapon = weapon; l.reload = 0; l.cooldown = Math.max(l.cooldown, 0.2); }
  return true;
}

/** Next (+1) or previous (-1) owned weapon. */
export function cycleWeapon(l, dir) {
  const i = SLOTS.indexOf(l.weapon);
  for (let k = 1; k <= SLOTS.length; k++) {
    const w = SLOTS[(i + (dir < 0 ? -k : k) + SLOTS.length * 4) % SLOTS.length];
    if (l.owned[w]) { selectWeapon(l, w); break; }
  }
  return l.weapon;
}

/** Start reloading the drawn weapon: false for fists, a full clip or an empty reserve. */
export function startReload(l) {
  const w = l.weapon;
  if (w === 'fist' || l.reload > 0 || l.holstered) return false;
  if (l.clip[w] >= WEAPONS[w].clip || l.ammo[w] <= 0) return false;
  l.reload = WEAPONS[w].reload;
  return true;
}

/** Advance timers; `reloaded` is true on the step a reload finishes. */
export function loadoutStep(l, dt) {
  const out = { reloaded: false };
  if (!(dt > 0)) return out;
  // A little below zero so a held trigger keeps its rate across frame boundaries.
  l.cooldown = Math.max(-0.05, l.cooldown - dt);
  if (l.reload > 0) {
    l.reload = Math.max(0, l.reload - dt);
    if (l.reload === 0) {
      const w = l.weapon;
      if (w !== 'fist') {
        const take = Math.min(WEAPONS[w].clip - l.clip[w], l.ammo[w]);
        l.clip[w] += take;
        l.ammo[w] -= take;
      }
      out.reloaded = true;
    }
  }
  return out;
}

/**
 * The trigger this frame. Pistol and shotgun fire on a press, the rifle and fists while held,
 * each no faster than its rate. Uses a round; an empty clip starts a reload.
 * @returns {{fired: boolean, empty: boolean}} empty: the trigger was pulled on an empty weapon
 */
export function pullTrigger(l, { pressed = false, held = false } = {}) {
  const w = l.weapon;
  const want = pressed || (held && AUTO.has(w));
  if (!want || l.holstered || l.cooldown > 0 || l.reload > 0) return { fired: false, empty: false };
  if (w !== 'fist') {
    if (l.clip[w] <= 0) {
      startReload(l);
      return { fired: false, empty: pressed };
    }
    l.clip[w] -= 1;
  }
  l.cooldown = Math.min(0, l.cooldown) + 1 / WEAPONS[w].rate;
  if (w !== 'fist' && l.clip[w] === 0) startReload(l);
  return { fired: true, empty: false };
}

/** Busted: every gun and round is gone. */
export function loseWeapons(l) {
  for (const w of GUNS) { l.owned[w] = false; l.clip[w] = 0; l.ammo[w] = 0; }
  l.weapon = 'fist';
  l.reload = 0;
  l.cooldown = 0;
}

/** A gun is drawn (fists and a holstered gun do not count). */
export function isArmed(l) {
  return l.weapon !== 'fist' && !l.holstered;
}

// ---------- where fighting is allowed ----------

const ZONE_NAMES = { school: 'School grounds', hospital: 'Hospital grounds', church: 'Church grounds', playground: 'Playground', childcare: 'Child care' };

/**
 * Why the player cannot fight here, or null when they can. Outdoor protected places allow
 * the equipped weapon to stay visible. Other blocks holster it.
 * @param {{mode: string, x: number, z: number, protected?: boolean}} p player
 * @param {object} world World (safeZoneAt)
 * @param {{noWeapons?: boolean}|null} [interior] the layout of the interior the player is in
 * @returns {{reason: string, text: string, allowDisplay?: boolean}|null}
 */
export function fightBlock(p, world, interior = null) {
  if (p.mode === 'golf' || p.protected) return { reason: 'golf', text: 'No weapons during a round of golf' };
  if (p.mode === 'down') return { reason: 'down', text: '' };
  // Shots work in world coordinates and nobody else is ever inside: weapons stay away in every
  // interior, with a reason shown only where weapons are banned (the clubhouse).
  if (p.mode === 'interior') {
    return interior?.noWeapons ? { reason: 'noWeapons', text: 'No weapons in the clubhouse' } : { reason: 'interior', text: '' };
  }
  if (p.mode === 'vehicle') return { reason: 'vehicle', text: '' };
  if (p.mode === 'swim') return { reason: 'swim', text: '' };
  if (!finite(p.x, p.z)) return { reason: 'zone', text: 'Firing is unavailable' };
  const zone = world.safeZoneAt(p.x, p.z);
  if (zone) return { reason: 'zone', text: `${zone.name || ZONE_NAMES[zone.kind] || 'Protected place'} · firing disabled`, allowDisplay: true };
  return null;
}

// ---------- targets and hits ----------

/**
 * Hit-scan targets near a shot as combat.js fire() wants them: pedestrians, traffic cars, idle
 * and parked vehicles (each car as two capsules along its length) and remote targets.
 * @param {{peds?: object[], cars?: object[], vehicles?: object[], remote?: object[], exclude?: *,
 *   origin: number[], range: number, heightAt: (x: number, z: number) => number}} src
 */
export function shotTargets({ peds = [], cars = [], vehicles = [], remote = [], exclude = null, origin, range, heightAt }) {
  const out = [];
  const reach = (range ?? 0) + 6;
  const near = (x, z) => Math.abs(x - origin[0]) <= reach && Math.abs(z - origin[2]) <= reach;
  for (const q of peds) {
    if (!q || q.state === 'down' || q.state === 'gone' || !finite(q.x, q.z) || !near(q.x, q.z)) continue;
    out.push({ id: q.id, kind: 'ped', x: q.x, y: finite(q.y) ? q.y : heightAt(q.x, q.z), z: q.z, r: 0.35, h: 1.8 });
  }
  // A vehicle as a row of overlapping capsules along its length (a capsule is round in plan).
  const car = (id, x, y, z, heading, length, width, height, extra) => {
    const r = width / 2 + 0.05;
    const span = Math.max(0, length / 2 - r);
    const n = span > 0 ? Math.ceil((2 * span) / r) + 1 : 1;
    const fx = Math.sin(heading);
    const fz = -Math.cos(heading);
    for (let k = 0; k < n; k++) {
      const s = n > 1 ? -span + (2 * span * k) / (n - 1) : 0;
      out.push({ id, kind: 'vehicle', x: x + fx * s, y, z: z + fz * s, r, h: Math.max(height, 2 * r), ...extra });
    }
  };
  for (const c of cars) {
    if (!c || !finite(c.x, c.z) || !near(c.x, c.z)) continue;
    const s = VEHICLES[c.kind] ?? VEHICLES.car;
    car(`traffic:${c.id}`, c.x, heightAt(c.x, c.z), c.z, c.heading ?? 0, c.length ?? s.length, c.width ?? s.width, s.height, {});
  }
  for (const v of vehicles) {
    if (!v || v.id === exclude || !finite(v.x, v.z) || !near(v.x, v.z)) continue;
    const s = VEHICLES[v.kind] ?? VEHICLES.car;
    car(v.id, v.x, finite(v.y) ? v.y : heightAt(v.x, v.z), v.z, v.heading ?? 0, s.length, s.width, s.height,
      v.protected || v.occupantsProtected ? { occupantsProtected: true } : {});
  }
  for (const t of remote) {
    if (!t || !finite(t.x, t.z) || !near(t.x, t.z)) continue;
    out.push({ id: t.id, kind: t.kind === 'vehicle' ? 'vehicle' : 'player', x: t.x, y: finite(t.y) ? t.y : heightAt(t.x, t.z), z: t.z,
      r: t.r > 0 ? t.r : 0.35, h: t.h > 0 ? t.h : 1.8, protected: !!t.protected });
  }
  return out;
}

/** fire() hits per target: pellets on one target summed; world impacts dropped. */
export function groupHits(hits) {
  const by = new Map();
  for (const h of hits ?? []) {
    if (h.id == null || !(h.damage > 0)) continue;
    const key = `${h.kind}:${h.id}`;
    const g = by.get(key);
    if (g) {
      g.damage += h.damage;
      g.pellets += 1;
      if (h.distance < g.distance) Object.assign(g, { point: h.point, distance: h.distance });
    } else by.set(key, { kind: h.kind, id: h.id, damage: h.damage, point: h.point, distance: h.distance, pellets: 1 });
  }
  return [...by.values()];
}

/**
 * A pedestrian takes damage: every hit knocks them down (peds.js `hit` force under 1); reaching
 * zero is a knock-out (force 1 or more: down, then gone).
 * @returns {{health: number, force: number, kill: boolean}}
 */
export function pedDamage(health, damage) {
  if (!(damage > 0)) return { health, force: 0, kill: false };
  const h = Math.max(0, health - damage);
  if (h <= 0) return { health: 0, force: 1.2, kill: true };
  return { health: h, force: clamp(0.35 + damage / 60, 0.4, 0.9), kill: false };
}

/** A vehicle takes damage (mutates); wrecked at zero. Protected vehicles take nothing. */
export function vehicleDamage(v, damage) {
  if (v.protected || v.occupantsProtected || !(damage > 0)) return { health: v.health, wrecked: !!v.wrecked };
  v.health = Math.max(0, (finite(v.health) ? v.health : 100) - damage);
  if (v.health === 0) v.wrecked = true;
  return { health: v.health, wrecked: !!v.wrecked };
}

// ---------- pickups ----------

const PICKUP_GROUND = new Set([SURFACE.ROUGH, SURFACE.PATH, SURFACE.ROAD, SURFACE.OB]);

/**
 * Deterministic weapon pickup spots from the course data: car parks first, then beside parked
 * cars, outside shops and works, then road verges. Each is on open ground (rough, paving or
 * road, never golf playing surfaces), at least 25 m from every protected zone, clear of
 * buildings, water and trunks, and spread out.
 * @param {object} course course.json
 * @param {object} world World
 * @param {{count?: number}} [opts]
 * @returns {Array<{id: number, x: number, z: number, weapon: 'pistol'|'shotgun'|'rifle'}>}
 */
export function pickupSpots(course, world, { count = 10 } = {}) {
  const b = course.bounds;
  const cands = [];
  const polys = [...(course.features?.parking ?? [])].filter((p) => p?.length > 2);
  const area = (p) => Math.abs(p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
  polys.sort((a, c) => area(c) - area(a));
  for (const p of polys) {
    const cx = p.reduce((s, q) => s + q[0], 0) / p.length;
    const cz = p.reduce((s, q) => s + q[1], 0) / p.length;
    cands.push([cx, cz]);
    for (const q of p) cands.push([cx + (q[0] - cx) * 0.5, cz + (q[1] - cz) * 0.5]);
  }
  for (const pk of course.parked ?? []) {
    const [x, z, h] = pk;
    if (!finite(x, z)) continue;
    const rx = Math.cos(h ?? 0);
    const rz = Math.sin(h ?? 0);
    cands.push([x + rx * 3.5, z + rz * 3.5], [x - rx * 3.5, z - rz * 3.5]);
  }
  for (const bd of course.buildings ?? []) {
    if (!(bd.kind === 'commercial' || bd.kind === 'industrial') || !Array.isArray(bd.door)) continue;
    const [x, z, h] = bd.door;
    cands.push([x - Math.sin(h) * 9, z + Math.cos(h) * 9]);
  }
  for (const r of course.roads ?? []) {
    const pts = r.pts ?? [];
    let acc = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      if (!(L > 0)) continue;
      const off = (r.width ?? 6) / 2 + 4;
      for (; acc < L; acc += 90) {
        const f = acc / L;
        const x = ax + (bx - ax) * f;
        const z = az + (bz - az) * f;
        cands.push([x - ((bz - az) / L) * off, z + ((bx - ax) / L) * off]);
      }
      acc -= L;
    }
  }
  const zones = (course.zones ?? []).map((zn) => {
    const xs = zn.poly.map((p) => p[0]);
    const zs = zn.poly.map((p) => p[1]);
    return { zn, x0: Math.min(...xs) - 30, x1: Math.max(...xs) + 30, z0: Math.min(...zs) - 30, z1: Math.max(...zs) + 30 };
  });
  const nearZone = (x, z) => zones.some((q) => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1)
    && (world.safeZoneAt(x, z) || ring(x, z, 25, 16).some(([px, pz]) => world.safeZoneAt(px, pz)) || ring(x, z, 12, 8).some(([px, pz]) => world.safeZoneAt(px, pz)));
  const ok = (x, z) => {
    if (!finite(x, z) || x < b.minX + 30 || x > b.maxX - 30 || z < b.minZ + 30 || z > b.maxZ - 30 || !world.inBounds(x, z)) return false;
    if (!PICKUP_GROUND.has(world.surfaceAt(x, z)) || world.buildingAt(x, z) || world.waterAt(x, z)) return false;
    if (ring(x, z, 3, 8).some(([px, pz]) => world.buildingAt(px, pz) || world.waterAt(px, pz) || world.surfaceAt(px, pz) === SURFACE.BUILDING)) return false;
    if (world.treesNear && world.treesNear(x, z, 1.5).length > 0) return false;
    if ((course.water ?? []).some((w) => pointInPolygon(x, z, w.poly))) return false;
    return !nearZone(x, z);
  };
  const out = [];
  for (const spacing of [150, 110, 80, 62]) {
    for (const [x, z] of cands) {
      if (out.length >= count) break;
      if (out.some((o) => Math.hypot(o.x - x, o.z - z) < spacing)) continue;
      if (!ok(x, z)) continue;
      out.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 });
    }
    if (out.length >= Math.min(count, 8)) break;
  }
  return out.map((o, id) => ({ id, ...o, weapon: GUNS[id % 3] }));
}

function ring(x, z, r, n) {
  const out = [];
  for (let k = 0; k < n; k++) out.push([x + Math.cos((k / n) * Math.PI * 2) * r, z + Math.sin((k / n) * Math.PI * 2) * r]);
  return out;
}

/** Pickups on the ground: taken ones come back after PICKUP_RESPAWN seconds. */
export class Pickups {
  constructor(spots) {
    this.spots = spots.map((s) => ({ ...s, wait: 0 }));
  }

  step(dt) {
    if (!(dt > 0)) return;
    for (const s of this.spots) if (s.wait > 0) s.wait = Math.max(0, s.wait - dt);
  }

  /** The pickup within `r` of (x, z), taken (or null). */
  take(x, z, r = 1.2) {
    for (const s of this.spots) {
      if (s.wait > 0 || Math.abs(s.x - x) > r || Math.abs(s.z - z) > r || Math.hypot(s.x - x, s.z - z) > r) continue;
      s.wait = PICKUP_RESPAWN;
      return s;
    }
    return null;
  }

  available() { return this.spots.filter((s) => s.wait <= 0); }

  snapshot() { return this.spots.map((s) => Math.round(s.wait * 10) / 10); }

  applySnapshot(list) {
    if (!Array.isArray(list) || list.length !== this.spots.length) return;
    list.forEach((w, i) => { if (finite(w)) this.spots[i].wait = clamp(w, 0, PICKUP_RESPAWN); });
  }
}

// ---------- struck by a vehicle ----------

function distToBox(v, px, pz) {
  const fx = Math.sin(v.heading);
  const fz = -Math.cos(v.heading);
  const dx = px - v.x;
  const dz = pz - v.z;
  const a = Math.max(0, Math.abs(dx * fx + dz * fz) - v.length / 2);
  const c = Math.max(0, Math.abs(dx * -fz + dz * fx) - v.width / 2);
  return Math.hypot(a, c);
}

/**
 * Someone on foot against moving vehicles: the fastest vehicle that has just reached them at
 * over 3 m/s, or null. `touching` (a Set of ids) remembers contacts between calls so one
 * contact counts once. Protected people are never struck.
 * @param {{x: number, z: number, r?: number, protected?: boolean}} me
 * @param {Array<{id, x, z, heading, length, width, speed}>} movers
 * @param {Set} touching mutated
 * @returns {{id: *, speed: number}|null}
 */
export function struckBy(me, movers, touching) {
  if (me.protected || !finite(me.x, me.z)) return null;
  const r = me.r ?? 0.35;
  const now = new Set();
  let best = null;
  for (const m of movers ?? []) {
    if (!m || !finite(m.x, m.z, m.heading ?? 0)) continue;
    if (Math.abs(m.x - me.x) > 12 || Math.abs(m.z - me.z) > 12) continue;
    if (distToBox({ heading: 0, ...m }, me.x, me.z) >= r) continue;
    now.add(m.id);
    const sp = Math.abs(m.speed ?? 0);
    if (!touching.has(m.id) && sp > STRIKE_SPEED && (!best || sp > best.speed)) best = { id: m.id, speed: sp };
  }
  touching.clear();
  for (const id of now) touching.add(id);
  return best;
}

// ---------- aim ----------

/** Unit aim direction for a camera yaw (heading convention) and orbit pitch (+ looks down). */
export function aimDir(yaw, pitch) {
  const c = Math.cos(pitch);
  return [Math.sin(yaw) * c, -Math.sin(pitch), -Math.cos(yaw) * c];
}

/** The muzzle of a weapon held by someone standing at {x, y, z} facing `heading`: chest high, right hand. */
export function muzzleFrom(a, heading) {
  const fx = Math.sin(heading);
  const fz = -Math.cos(heading);
  return [a.x + fx * 0.45 + Math.cos(heading) * 0.22, a.y + 1.4, a.z + fz * 0.45 + Math.sin(heading) * 0.22];
}

/**
 * Distance along a ray (unit rd) to the nearest target capsule within `max`, or Infinity.
 * Targets are vertical capsules {x, y, z, r, h} with their base at y.
 */
export function nearestTargetT(ro, rd, targets, max) {
  let best = Infinity;
  for (const tg of targets ?? []) {
    const r = tg.r > 0 ? tg.r : 0.35;
    const h = Math.max(tg.h > 0 ? tg.h : 1.8, 2 * r);
    const y0 = (tg.y ?? 0) + r;
    const y1 = (tg.y ?? 0) + h - r;
    // Closest approach in plan, then the height there; good enough for choosing an aim point.
    const a = rd[0] * rd[0] + rd[2] * rd[2];
    const ox = ro[0] - tg.x;
    const oz = ro[2] - tg.z;
    let t;
    if (a < 1e-12) {
      if (ox * ox + oz * oz > r * r) continue;
      t = rd[1] > 0 ? y0 - r - ro[1] : ro[1] - (y1 + r);
    } else {
      const b = ox * rd[0] + oz * rd[2];
      const c = ox * ox + oz * oz - r * r;
      const disc = b * b - a * c;
      if (disc < 0) continue;
      t = (-b - Math.sqrt(disc)) / a;
      const y = ro[1] + rd[1] * t;
      if (y < y0 - r || y > y1 + r) continue;
    }
    if (t >= 0 && t <= max && t < best) best = t;
  }
  return best;
}

// ---------- hit claims from other players ----------

/**
 * Re-check a hit another player claims on me (the contract's `receiveHit`): the claim must pass
 * roam-sync acceptHit (range, line of sight, shooter and target positions, damage cap) and I
 * must be damageable here (combat canDamage). Returns the damage to apply, 0 when refused.
 * @param {{weapon: string, damage: number, point: number[], from: number[], shooter: {x, y, z, protected?}}} claim
 * @param {{x: number, y: number, z: number, protected?: boolean, interior?: object}} me
 * @param {object} world
 */
export function acceptRemoteHit(claim, me, world, targetSlack) {
  if (!claim || typeof claim !== 'object' || !me) return 0;
  if (!finite(claim.damage) || !canDamage(world, me)) return 0;
  const c = { weapon: claim.weapon, from: claim.from, to: claim.point, damage: claim.damage };
  const ok = acceptHit(c, claim.shooter, me, world, {
    weapons: WEAPONS,
    maxDamage: (w, d) => {
      const pellets = claim.pellets ?? w.pellets;
      return Number.isInteger(pellets) && pellets > 0 && pellets <= w.pellets ? damageAt(w, d) * pellets : 0;
    },
    targetSlack,
  });
  return ok ? claim.damage : 0;
}

// ---------- police ----------

/** vehicle.js's speed-dependent wheel limit for a kind. */
function steerLimit(s, speed) {
  const v2 = speed * speed;
  return v2 < 1e-6 ? s.maxSteer : Math.min(s.maxSteer, Math.atan((s.steerLat * s.wheelbase) / v2));
}

/**
 * The vehicle API to give wanted.js Police. Its pure-pursuit steering asks for a wheel angle of
 * `steer x 0.55` rad, but vehicle.js maps steer 1 to its own speed-dependent limit (0.5 rad at
 * rest, much less at speed), so unscaled the cars under-steer, run wide on corners and hit
 * walls. This converts the requested wheel angle into vehicle.js's steer for the current speed.
 * @param {{newVehicle: Function, vehicleStep: Function}} api vehicle.js
 * @param {{assumed?: number}} [opts] the wheel angle wanted.js assumes for steer = 1
 */
export function policeVehicleApi({ newVehicle, vehicleStep }, { assumed = 0.55 } = {}) {
  return {
    newVehicle,
    vehicleStep(v, input, world, dt, near) {
      const s = VEHICLES[v.kind];
      const steerIn = finite(input?.steer) ? input.steer : 0;
      const steer = s?.maxSteer ? clamp((steerIn * assumed) / steerLimit(s, Math.abs(v.speed ?? 0)), -1, 1) : steerIn;
      return vehicleStep(v, { ...input, steer }, world, dt, near);
    },
  };
}

/** Is anyone (a pedestrian up and about, or a police unit) within `r` of (x, z)? */
export function witnessed(peds, units, x, z, r) {
  for (const q of peds ?? []) {
    if (q.state === 'down' || q.state === 'gone') continue;
    if (Math.abs(q.x - x) <= r && Math.abs(q.z - z) <= r && Math.hypot(q.x - x, q.z - z) <= r) return true;
  }
  for (const u of units ?? []) {
    if (activePolice(u) && Math.hypot(u.vehicle.x - x, u.vehicle.z - z) <= r) return true;
  }
  return false;
}
