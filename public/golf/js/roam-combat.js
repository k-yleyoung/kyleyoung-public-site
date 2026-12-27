// Free-roam combat glue: the player's loadout (weapon, ammo, clip, reload, fire rate), weapon
// pickups, where fighting is allowed, assembling hit-scan targets from the world's people and
// vehicles, damage to pedestrians and vehicles, being struck by a vehicle, re-checking hit
// claims from other players, police steering for the real vehicle model, sight and arrests.
// Pure: no DOM, no three.js, no clock. Imports only other pure modules.
import { WEAPONS, CATEGORIES, BODY_PARTS, HEAD_FROM, blastDamage, canDamage, combatWorld, damageAt, noCombatZoneAt } from './combat.js';
import { acceptHit } from './roam-sync.js';
import { drivebyBlock, drivebyWeapon } from './combat-driveby.js';
import { VEHICLES } from './vehicle.js';
import { SURFACE } from './config.js';
import { pointInPolygon } from './world.js';
import { activePolice } from './wanted.js';
import { throughWallsWorld } from './combat-penetration.js';
import { HARDEST_BLOW } from './combat-melee.js';
import { RELOAD_STEPS } from './combat-gun-motion.js';
import { drawTime } from './combat-handling.js';
import { reactionTo } from './combat-reaction.js';
import { AVATAR, bodyHeight } from './avatar.js';
import { hypot, hypot3 } from './object-shape.js';

export { policeSees, newArrest, clearArrest, arrestStep } from './wanted.js';

/** Every weapon in wheel order: by CATEGORIES, then as listed in WEAPONS. */
export const ARSENAL = Object.freeze(CATEGORIES.flatMap((c) => Object.keys(WEAPONS).filter((id) => WEAPONS[id].cat === c)));
/** The original four slots (fists and the first three guns), kept for older callers. */
export const SLOTS = Object.freeze(['fist', 'pistol', 'shotgun', 'rifle']);
/** The most of each ammunition (or grenade) a person carries, rounds in the weapons excluded. */
export const AMMO_MAX = Object.freeze({ '9mm': 360, '.357': 120, '.22': 500, '12ga': 120, '5.56': 420, '.30-06': 80, '.308': 60, frag: 8, gas: 6 });
/** Rounds (or grenades) a pickup or a purchase comes with. */
export const PICKUP_AMMO = Object.freeze({ pistol: 36, revolver: 18, smg: 90, shotgun: 18, doublebarrel: 12, rimfire: 50,
  rifle: 60, compact: 60, hunting: 12, sniper: 10, frag: 3, gas: 2, bat: 1, knife: 1, crowbar: 1 });
/** Seconds before a taken pickup comes back. */
export const PICKUP_RESPAWN = 60;
/** Pedestrians' health for gunfire (each hit knocks them down; zero is a knock-out that fades away). */
export const PED_HEALTH = 60;
/** What the pickup crates hold, assigned in turn to the spots (pickupSpots). */
const PICKUP_ORDER = ['pistol', 'shotgun', 'rifle', 'smg', 'bat', 'compact', 'frag', 'sniper', 'knife', 'crowbar', 'revolver', 'gas'];
/** Feeds that load a round at a time (a reload can be cut short by firing). */
const PER_ROUND = new Set(['tube', 'internal']);
/** A press this long (s) before the weapon is ready still counts, so a quick second click is not lost; blows less. */
export const EARLY_PRESS = 0.2;
const SETTLED = 0.3; // s into a reload before a press breaks it off (the last clicks of a string do not)
const SHUT = 0.24; // s to snap an open cylinder or breech shut again and fire what is left in it
const SEATED = 0.1; // share of a reload after the fresh magazine is in until the hand is back, a round still chambered
/** Speed (m/s) at which a vehicle hitting someone on foot counts as a hit. */
const STRIKE_SPEED = 3;

const finite = (...v) => v.every((n) => typeof n === 'number' && Number.isFinite(n));
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const firearm = (id) => !!WEAPONS[id] && !WEAPONS[id].melee && !WEAPONS[id].thrown;

// ---------- loadout ----------

/**
 * Fists only. owned: weapons carried; clip: rounds in each weapon (a thrown weapon's clip is the
 * grenade in hand); ammo: rounds in reserve by calibre (AMMO_MAX keys), shared by the weapons
 * that use it (a 9 mm pistol and SMG).
 */
export function newLoadout() {
  const owned = {}, clip = {}, ammo = {};
  for (const id of ARSENAL) {
    owned[id] = id === 'fist';
    if (!WEAPONS[id].melee) clip[id] = 0;
  }
  for (const cal of Object.keys(AMMO_MAX)) ammo[cal] = 0;
  return {
    weapon: 'fist',
    owned, clip, ammo,
    reload: 0, // seconds left on a reload (0: not reloading)
    reloadTotal: 0, // the reload's whole length
    reloadPlan: 0, // rounds a round-at-a-time reload will load
    reloadEnd: 1, // the share of the whole reload at which this one is done (a magazine swap with a round chambered needs no bolt work)
    out: {}, // weapons whose magazine is out: their next reload starts with fetching a fresh one
    early: 0, // seconds a press made too early still counts
    cooldown: 0, // seconds until the next shot
    holstered: false, // set by the controller where fighting is not allowed
    last: {}, // the weapon last drawn in each category
    armor: 0, // body armour 0..100 (combat.js armorAbsorb)
  };
}

/** Rounds in reserve for a weapon (its calibre's pool); 0 for melee. */
export function reserveOf(l, weapon) {
  const cal = WEAPONS[weapon]?.cal;
  return cal ? l.ammo?.[cal] ?? 0 : 0;
}

/** Rounds in the weapon and in reserve (grenades in hand and carried). */
export function roundsOf(l, weapon) {
  return (l.clip?.[weapon] ?? 0) + reserveOf(l, weapon);
}

/** Owned and usable now: melee always, a firearm while it has rounds anywhere, a grenade while one is left. */
export function usable(l, weapon) {
  if (!l.owned?.[weapon]) return false;
  const w = WEAPONS[weapon];
  return !!w && (w.melee || !w.thrown || roundsOf(l, weapon) > 0);
}

/** Add reserve ammunition of a calibre, up to AMMO_MAX. Returns the rounds added. */
export function addAmmo(l, cal, rounds) {
  if (!Object.hasOwn(AMMO_MAX, cal) || !(rounds > 0)) return 0;
  const have = l.ammo[cal] ?? 0;
  const n = Math.max(0, Math.min(Math.floor(rounds), AMMO_MAX[cal] - have));
  l.ammo[cal] = have + n;
  return n;
}

/** Any weapon besides fists. */
export function ownsAny(l) {
  return ARSENAL.some((id) => id !== 'fist' && l.owned?.[id] && usable(l, id));
}

/**
 * Add a weapon and its rounds (filling an empty weapon first). Draws it if only fists were held.
 * Melee weapons have no rounds. Returns the rounds added (1 for a new melee weapon).
 */
export function giveWeapon(l, weapon, rounds) {
  const w = WEAPONS[weapon];
  if (!w || weapon === 'fist' || !Object.hasOwn(l.owned, weapon)) return 0;
  const first = !ownsAny(l);
  if (w.melee) {
    const had = l.owned[weapon];
    l.owned[weapon] = true;
    if (first && l.weapon === 'fist') selectWeapon(l, weapon);
    return had ? 0 : 1;
  }
  if (!(rounds > 0)) return 0;
  l.owned[weapon] = true;
  const n = addAmmo(l, w.cal, rounds);
  if (l.clip[weapon] === 0 && !(l.weapon === weapon && l.reload > 0)) {
    const take = Math.min(w.clip, l.ammo[w.cal]);
    l.clip[weapon] += take;
    l.ammo[w.cal] -= take;
    l.out[weapon] = false;
  }
  if (first && l.weapon === 'fist') selectWeapon(l, weapon);
  return n;
}

/** Restore saved rounds for a weapon (a reload of the page): the clip, and at least `reserve` in its pool. */
export function setRounds(l, weapon, clip, reserve) {
  const w = WEAPONS[weapon];
  if (!w || w.melee || !Object.hasOwn(l.clip, weapon)) return;
  l.clip[weapon] = clamp(Math.floor(clip) || 0, 0, w.clip);
  l.ammo[w.cal] = Math.max(l.ammo[w.cal] ?? 0, clamp(Math.floor(reserve) || 0, 0, AMMO_MAX[w.cal]));
}

/** Break off a reload where it is: a magazine already out stays out (see startReload). */
export function stopReload(l) {
  l.reload = l.reloadTotal = l.reloadPlan = 0;
  l.early = 0;
}

/** Draw a weapon you own and can use; cancels a reload. Long guns take a moment longer to bring up (combat-handling.js). */
export function selectWeapon(l, weapon) {
  if (!Object.hasOwn(l.owned, weapon) || !usable(l, weapon)) return false;
  if (l.weapon !== weapon) {
    const w = WEAPONS[weapon];
    l.weapon = weapon;
    stopReload(l);
    l.cooldown = Math.max(l.cooldown, drawTime(weapon));
    l.last[w.cat] = weapon;
    // A firearm drawn empty starts loading at once.
    if (firearm(weapon) && l.clip[weapon] === 0) startReload(l);
  }
  return true;
}

/** Next (+1) or previous (-1) usable weapon in wheel order. */
export function cycleWeapon(l, dir) {
  const i = ARSENAL.indexOf(l.weapon);
  const n = ARSENAL.length;
  for (let k = 1; k <= n; k++) {
    const w = ARSENAL[(i + (dir < 0 ? -k : k) + n * 4) % n];
    if (usable(l, w)) { selectWeapon(l, w); break; }
  }
  return l.weapon;
}

/** Usable weapons in a category, in wheel order. */
export function inCategory(l, cat) {
  return ARSENAL.filter((id) => WEAPONS[id].cat === cat && usable(l, id));
}

/**
 * Digit keys: 1-8 pick a category (CATEGORIES order). The weapon last used there first, and
 * pressing again steps to the next one in it. Returns the weapon drawn, or null.
 */
export function selectSlot(l, n) {
  const cat = CATEGORIES[n - 1];
  const list = cat ? inCategory(l, cat) : [];
  if (!list.length) return null;
  const here = list.indexOf(l.weapon);
  const want = here >= 0 ? list[(here + 1) % list.length] : list.includes(l.last[cat]) ? l.last[cat] : list[0];
  return selectWeapon(l, want) ? want : null;
}

/**
 * Start reloading the drawn weapon: false for melee, a full weapon or an empty reserve. A tube or a
 * bolt rifle's internal magazine takes a round at a time, then the action closes. Everything else
 * follows its steps (combat-gun-motion.js RELOAD_STEPS): the old magazine out, a fresh one in, and,
 * only when the gun had run dry, the action worked. Broken off after the magazine is out, the next
 * reload carries on from there.
 */
export function startReload(l) {
  const id = l.weapon;
  const w = WEAPONS[id];
  if (!w || w.melee || l.reload > 0 || l.holstered) return false;
  const pool = l.ammo[w.cal] ?? 0;
  if (l.clip[id] >= w.clip || pool <= 0) return false;
  const need = Math.min(w.clip - l.clip[id], pool);
  l.reloadPlan = need;
  if (PER_ROUND.has(w.feed)) {
    l.reloadEnd = 1;
    l.reload = l.reloadTotal = need * w.perRound + 0.3;
    return true;
  }
  const steps = RELOAD_STEPS[id], from = l.out[id] && steps?.gone != null ? steps.gone : 0;
  l.reloadEnd = steps?.gone != null && l.clip[id] > 0 ? steps.seat + SEATED : 1;
  l.reloadTotal = w.reload;
  l.reload = w.reload * (1 - from);
  return true;
}

/** How far through the current reload (0..1), 0 when not reloading. */
export function reloadProgress(l) {
  return l.reload > 0 && l.reloadTotal > 0 ? clamp(1 - l.reload / l.reloadTotal, 0, 1) : 0;
}

/** Where in its reload a weapon's rounds go in. */
const seatAt = (id) => { const s = RELOAD_STEPS[id]; return s?.seat ?? (s?.open ? s.load[1] : 1); };

function loadRound(l, w, id) {
  if (l.clip[id] >= w.clip || !(l.ammo[w.cal] > 0)) return false;
  l.clip[id] += 1;
  l.ammo[w.cal] -= 1;
  return true;
}

/**
 * Advance timers. `reloaded` is true on the step a reload finishes; `rounds` counts the rounds a
 * round-at-a-time reload pushed in this step.
 */
export function loadoutStep(l, dt) {
  const out = { reloaded: false, rounds: 0 };
  if (!(dt > 0)) return out;
  l.early = Math.max(0, l.early - dt);
  // A little below zero so a held trigger keeps its rate across frame boundaries.
  l.cooldown = Math.max(-0.05, l.cooldown - dt);
  if (l.reload > 0) {
    const id = l.weapon;
    const w = WEAPONS[id];
    const before = l.reload;
    l.reload = Math.max(0, l.reload - dt);
    if (w && !w.melee && PER_ROUND.has(w.feed)) {
      const done0 = Math.floor((l.reloadTotal - before) / w.perRound + 1e-9);
      const done1 = Math.floor((l.reloadTotal - l.reload) / w.perRound + 1e-9);
      for (let k = done0; k < Math.min(done1, l.reloadPlan); k++) if (loadRound(l, w, id)) out.rounds++;
    } else if (w && !w.melee && l.reloadTotal > 0) {
      const was = 1 - before / l.reloadTotal, now = 1 - l.reload / l.reloadTotal, gone = RELOAD_STEPS[id]?.gone, seat = seatAt(id);
      const opened = RELOAD_STEPS[id]?.open?.[1];
      if (opened != null && was < opened && now >= opened) l.out[id] = true; // the empties are on the ground
      if (gone != null && was < gone && now >= gone) {
        // The magazine leaves the gun; what is in it goes back to the belt.
        l.ammo[w.cal] = (l.ammo[w.cal] ?? 0) + l.clip[id];
        l.clip[id] = 0;
        l.out[id] = true;
      }
      if (was < seat && now >= seat) {
        const take = Math.min(w.clip - l.clip[id], l.ammo[w.cal] ?? 0);
        l.clip[id] += take;
        l.ammo[w.cal] -= take;
        l.out[id] = false;
      }
      if (now >= l.reloadEnd - 1e-9) l.reload = 0;
    }
    if (l.reload === 0) {
      l.reloadTotal = l.reloadPlan = 0;
      out.reloaded = true;
    }
  }
  return out;
}

/**
 * The trigger this frame. Semi-automatic weapons fire on a press, automatic ones and fists while
 * held, each no faster than its rate; a press a moment too early counts when the weapon is ready
 * (EARLY_PRESS). Uses a round; an empty weapon starts a reload. A press breaks off a reload while
 * there is a round to fire: at once with a tube, with the old magazine still in or a fresh one
 * already seated on a chambered round, and after snapping a cylinder or breech shut.
 * @returns {{fired: boolean, empty: boolean}} empty: the trigger was pulled on an empty weapon
 */
export function pullTrigger(l, { pressed = false, held = false } = {}) {
  const id = l.weapon;
  const w = WEAPONS[id];
  const no = { fired: false, empty: false };
  if (!w || l.holstered) { l.early = 0; return no; }
  if (pressed) l.early = EARLY_PRESS;
  if (!(pressed || l.early > 0 || (held && !!w.auto))) return no;
  if (l.reload > 0) {
    const at = 1 - l.reload / l.reloadTotal, steps = RELOAD_STEPS[id];
    if (!pressed || !(l.clip[id] > 0) || at * l.reloadTotal < SETTLED) return no;
    if (!PER_ROUND.has(w.feed)) {
      const open = steps?.open && at >= steps.open[0];
      if (at >= seatAt(id) && l.reloadEnd === 1) return no; // the action still has to be worked or closed
      if (open) { stopReload(l); l.cooldown = Math.max(l.cooldown, SHUT); l.early = SHUT + 0.02; return no; }
    }
    stopReload(l);
    l.early = EARLY_PRESS;
  }
  if (l.cooldown > 0) return no;
  l.early = 0;
  if (!w.melee) {
    if (l.clip[id] <= 0) {
      startReload(l);
      return { fired: false, empty: pressed && !w.thrown };
    }
    l.clip[id] -= 1;
  }
  l.cooldown = Math.min(0, l.cooldown) + 1 / w.rate;
  if (!w.melee && l.clip[id] === 0) startReload(l);
  return { fired: true, empty: false };
}

/** Busted: every weapon and round is gone. */
export function loseWeapons(l) {
  for (const id of ARSENAL) {
    l.owned[id] = id === 'fist';
    if (Object.hasOwn(l.clip, id)) l.clip[id] = 0;
  }
  for (const cal of Object.keys(l.ammo)) l.ammo[cal] = 0;
  l.armor = 0;
  l.weapon = 'fist';
  l.out = {};
  stopReload(l);
  l.cooldown = 0;
}

/** A weapon is drawn (fists and a holstered weapon do not count). */
export function isArmed(l) {
  return l.weapon !== 'fist' && !l.holstered;
}

/**
 * The held pose another player is sent for a weapon (roam-net.js keeps three: 'pistol', 'shotgun'
 * and 'rifle'), or null for melee and grenades.
 */
export function poseClass(weapon) {
  const w = WEAPONS[weapon];
  if (!w || w.melee || w.thrown) return null;
  return w.cat === 'handgun' ? 'pistol' : w.cat === 'shotgun' ? 'shotgun' : 'rifle';
}

/**
 * Things carried in the hand that other players see while no gun is out: on foot and unarmed on
 * the wire, the seat byte (spare on foot; roam-net.js) carries the index. Old clients read the
 * byte only while the armed flag is set, so they ignore it. Append only: the order is the wire.
 */
export const CARRY = Object.freeze(['bat', 'knife', 'crowbar', 'frag', 'gas']);

/** The wire byte for what the loadout has in hand (CARRY index), or -1. */
export function carrySlot(l) {
  if (!l || l.holstered) return -1;
  return CARRY.indexOf(l.weapon);
}

// Crouching travels in the same spare byte: 6 a handgun, 7 a longer gun or bare hands. Old clients draw them standing.
const LOW_HANDGUN = 6, LOW = 7;

/** The byte for a crouched player: 6 or 7, or the one given when they carry something it already names. */
export function lowSlot(l, armed, slot) {
  if (armed) return poseClass(l?.weapon) === 'pistol' ? LOW_HANDGUN : LOW;
  return carrySlot(l) >= 0 ? slot : LOW;
}

/** Whether another player crouches, from their unpacked state. */
export const crouchedBy = (st) => !!st && st.mode === 0 && (st.seat === LOW || (st.armed && st.seat === LOW_HANDGUN));

/** What another player carries, from their unpacked state (roam-sync unpackPlayer), or null. */
export function carriedBy(st) {
  if (!st || st.mode !== 0 || st.armed || !Number.isInteger(st.seat)) return null;
  return CARRY[st.seat] ?? null;
}

/** Crate colours for each pickup (roam.js). */
export const PICKUP_PAINT = Object.freeze({ handgun: 0x2e8f86, smg: 0x3c6f9a, shotgun: 0xb5642c, rifle: 0x55682c, sniper: 0x6b5a3a,
  melee: 0x8a3b3b, thrown: 0x4f5a2a });
export const pickupPaint = (weapon) => PICKUP_PAINT[WEAPONS[weapon]?.cat] ?? 0x777777;

// ---------- where fighting is allowed ----------

/**
 * Why the player cannot fight here, or null when they can. Weapons can be drawn and used
 * anywhere in free roam, indoors and from a vehicle's seat included (drive-bys, combat-driveby.js),
 * except on school grounds and in school buildings (holstered there) and during a round of golf.
 * Swimming and being down also block; so does a seat that cannot shoot (a pilot, no firearm
 * the seat allows).
 * @param {{mode: string, x: number, z: number, protected?: boolean, seat?: number}} p player
 * @param {object} world World (safeZoneAt)
 * @param {{kind?: string}|null} [interior] the layout of the interior the player is in
 * @param {{kind: string}|null} [vehicle] the vehicle the player sits in
 * @param {object} [loadout] for a vehicle seat: whether an allowed firearm is owned
 * @returns {{reason: string, text: string}|null}
 */
export function fightBlock(p, world, interior = null, vehicle = null, loadout = null) {
  if (p.mode === 'golf' || p.protected) return { reason: 'golf', text: 'No weapons during a round of golf' };
  if (p.mode === 'down') return { reason: 'down', text: '' };
  if (p.mode === 'vehicle') {
    const seat = Number.isInteger(p.seat) ? p.seat : 0;
    if (!vehicle || ['pilot', 'both hands'].includes(drivebyBlock(vehicle.kind, seat, 'pistol'))) return { reason: 'vehicle', text: '' };
    if (!drivebyWeapon(loadout, vehicle.kind, seat)) {
      const armed = ARSENAL.some((w) => firearm(w) && loadout?.owned?.[w]);
      return { reason: 'vehicle', text: armed && !(seat > 0) ? 'Drivers can only shoot a handgun' : '' };
    }
  }
  if (p.mode === 'swim') return { reason: 'swim', text: '' };
  if (!finite(p.x, p.z)) return { reason: 'zone', text: 'Firing is unavailable' };
  const zone = noCombatZoneAt(world, p.x, p.z);
  if (zone || interior?.kind === 'school') {
    return { reason: 'zone', text: `${zone?.name || 'School grounds'} · weapons holstered` };
  }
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
    // A child is never a target, whatever the weapon (pedestrians and interiors mark them `child`).
    if (!q || q.child || q.state === 'down' || q.state === 'gone' || !finite(q.x, q.z) || !near(q.x, q.z)) continue;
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

const PART_RANK = { head: 4, torso: 3, glass: 2, arm: 2, body: 1, legs: 1 };

/**
 * fire() hits per target: pellets on one target summed; world impacts dropped. The point and
 * part are the most telling pellet's (a head shot over the torso, else the nearest).
 */
export function groupHits(hits) {
  const by = new Map();
  for (const h of hits ?? []) {
    if (h.id == null || !(h.damage > 0)) continue;
    const key = `${h.kind}:${h.id}`;
    const g = by.get(key);
    if (g) {
      g.damage += h.damage;
      g.pellets += 1;
      const better = (PART_RANK[h.part] ?? 0) - (PART_RANK[g.part] ?? 0);
      if (better > 0 || (better === 0 && h.distance < g.distance)) Object.assign(g, { point: h.point, distance: h.distance, part: h.part });
    } else by.set(key, { kind: h.kind, id: h.id, damage: h.damage, point: h.point, distance: h.distance, pellets: 1, part: h.part });
  }
  return [...by.values()];
}

/**
 * A pedestrian takes damage: where and how hard decides whether they stagger or go down
 * (combat-reaction.js); reaching zero is a knock-out (force 1 or more: down, then gone). `force` and
 * `stagger` go to peds.js `hit`.
 * @param {{part?: string, weapon?: string, speed?: number, heavy?: boolean}} [how] the body part, the weapon, how fast they were moving
 * @returns {{health: number, force: number, kill: boolean, stagger: boolean}}
 */
export function pedDamage(health, damage, how = null) {
  if (!(damage > 0)) return { health, force: 0, kill: false, stagger: false };
  const h = Math.max(0, health - damage);
  if (h <= 0) return { health: 0, force: 1.2, kill: true, stagger: false };
  const act = how ? reactionTo({ part: how.part, weapon: how.weapon, speed: how.speed, heavy: how.heavy, damage, health: h, max: PED_HEALTH }, _reaction).act : 'fall';
  return { health: h, force: clamp(0.35 + damage / 60, 0.4, 0.9), kill: false, stagger: act !== 'fall' };
}
const _reaction = {};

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
 * @returns {Array<{id: number, x: number, z: number, weapon: string}>}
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
      const L = hypot(bx - ax, bz - az);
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
      if (out.some((o) => hypot(o.x - x, o.z - z) < spacing)) continue;
      if (!ok(x, z)) continue;
      out.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 });
    }
    if (out.length >= Math.min(count, 8)) break;
  }
  return out.map((o, id) => ({ id, ...o, weapon: PICKUP_ORDER[id % PICKUP_ORDER.length] }));
}

function ring(x, z, r, n) {
  const out = [];
  for (let k = 0; k < n; k++) out.push([x + Math.cos((k / n) * Math.PI * 2) * r, z + Math.sin((k / n) * Math.PI * 2) * r]);
  return out;
}

/**
 * Pickups on the ground: taken ones come back after PICKUP_RESPAWN seconds, once nobody is looking at the spot
 * (`seen(x, z)`, optional) so one never pops into view.
 */
export class Pickups {
  constructor(spots) {
    this.spots = spots.map((s) => ({ ...s, wait: 0 }));
  }

  step(dt, seen = null) {
    if (!(dt > 0)) return;
    for (const s of this.spots) {
      if (!(s.wait > 0)) continue;
      const w = Math.max(0, s.wait - dt);
      s.wait = w > 0 || !seen?.(s.x, s.z) ? w : Math.min(1, dt + 0.5);
    }
  }

  /** The pickup within `r` of (x, z), taken (or null). */
  take(x, z, r = 1.2) {
    for (const s of this.spots) {
      if (s.wait > 0 || Math.abs(s.x - x) > r || Math.abs(s.z - z) > r || hypot(s.x - x, s.z - z) > r) continue;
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
  return hypot(a, c);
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

/** The muzzle of a weapon held by someone standing at {x, y, z} facing `heading`: chest high (lower crouched), right hand. */
export function muzzleFrom(a, heading) {
  const fx = Math.sin(heading);
  const fz = -Math.cos(heading);
  return [a.x + fx * 0.45 + Math.cos(heading) * 0.22, a.y + 1.4 - (AVATAR.height - bodyHeight(a)), a.z + fz * 0.45 + Math.sin(heading) * 0.22];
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
  if (WEAPONS[claim.weapon]?.thrown) return acceptBlast(claim, me, world, targetSlack);
  const c = { weapon: claim.weapon, from: claim.from, to: claim.point, damage: claim.damage };
  // The same rules as local shots: only school grounds stop a hit (combat.js noCombatZoneAt).
  const rules = {
    weapons: WEAPONS,
    maxDamage: (w, d) => {
      const pellets = claim.pellets ?? w.pellets;
      // A head shot may do more; the point must be at head height on this client's own body.
      const head = Array.isArray(claim.point) && Number.isFinite(claim.point[1]) && Number.isFinite(me.y)
        && claim.point[1] - me.y >= (me.h > 0 ? me.h : 1.8) * HEAD_FROM - 0.15;
      const blow = claim.weapon === 'fist' ? HARDEST_BLOW : 1; // a cross or a hook does more than a jab
      return Number.isInteger(pellets) && pellets > 0 && pellets <= w.pellets ? damageAt(w, d) * pellets * blow * (head ? BODY_PARTS.head : 1) : 0;
    },
    targetSlack,
  };
  const seen = combatWorld(world);
  let ok = acceptHit(c, claim.shooter, me, seen, rules);
  // A round through thin walls (combat-penetration.js): the same walls must let this calibre through here.
  if (!ok) {
    const through = throughWallsWorld(seen, WEAPONS[claim.weapon]?.cal, claim.from, claim.point);
    if (through) ok = acceptHit(c, claim.shooter, me, through, rules);
  }
  return ok ? claim.damage : 0;
}

/**
 * A grenade's blast claimed on me: `from` is where it went off. It must have landed within a
 * throw of the thrower, outside school grounds, I must be inside its radius, and the damage no
 * more than the blast does at my distance (less the position slack).
 */
function acceptBlast(claim, me, world, slack = 3) {
  const w = WEAPONS[claim.weapon];
  const from = claim.from, by = claim.shooter;
  if (!Array.isArray(from) || from.length !== 3 || !finite(...from) || !by || !finite(by.x, by.z) || by.protected) return 0;
  if (!(claim.damage > 0) || !finite(me.x, me.z) || noCombatZoneAt(world, from[0], from[2]) || noCombatZoneAt(world, by.x, by.z)) return 0;
  if (hypot(from[0] - by.x, from[2] - by.z) > w.range + slack) return 0;
  const centre = (finite(me.y) ? me.y : from[1]) + 1;
  const d = hypot3(me.x - from[0], centre - from[1], me.z - from[2]);
  if (d > w.radius + slack) return 0;
  return claim.damage <= blastDamage(w, Math.max(0, d - slack)) + 1e-6 ? claim.damage : 0;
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
    if (Math.abs(q.x - x) <= r && Math.abs(q.z - z) <= r && hypot(q.x - x, q.z - z) <= r) return true;
  }
  for (const u of units ?? []) {
    if (activePolice(u) && hypot(u.vehicle.x - x, u.vehicle.z - z) <= r) return true;
  }
  return false;
}

/**
 * What police units drive round and brake for lies within 45 m of one of them, to the side and ahead. The answer is
 * one function for all, good until the next call: roam.js asks it about every vehicle and person in town each step.
 */
export function nearUnits(units) {
  if (unitAt.length < 2 * units.length) unitAt = new Float64Array(4 * units.length);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < units.length; i++) {
    const { x, z } = units[i].vehicle;
    unitAt[2 * i] = x; unitAt[2 * i + 1] = z;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
  }
  unitCount = units.length;
  unitBox[0] = x0 - 46; unitBox[1] = x1 + 46; unitBox[2] = z0 - 46; unitBox[3] = z1 + 46;
  return nearAUnit;
}
let unitAt = new Float64Array(16), unitCount = 0;
const unitBox = new Float64Array(4);
function nearAUnit(o) {
  const { x, z } = o;
  if (x < unitBox[0] || x > unitBox[1] || z < unitBox[2] || z > unitBox[3]) return false; // most of the town
  for (let i = 0; i < unitCount; i++) if (Math.abs(unitAt[2 * i] - x) < 45 && Math.abs(unitAt[2 * i + 1] - z) < 45) return true;
  return false;
}
