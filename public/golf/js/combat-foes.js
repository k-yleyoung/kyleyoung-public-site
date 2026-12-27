// People on the street who fight back: struck passers-by with the nerve for it, their friends, car owners and drivers
// (car-theft-play.js), and the few who carry a pistol. The host runs them (peds.js calls `move` for everyone in
// `peds.leads`); what they do is decided by `temperOf`, `FOE` and `think`, which know nothing of the game around them.
//
// They come up, circle, and go in one at a time with an arm drawn back that can be seen, blocked, turned aside or
// rolled from; they keep a guard up between blows, step away when hurt, and give up with their hands raised, or run.
// Someone with a pistol draws it only on a weapon or a killing, warns first, and fires under the same rules as the
// police (combat-tactics.js). Most people run or phone it in. Children and the old never fight and are never drawn in.
import { WEAPONS, canFight } from './combat.js';
import { hairColour } from './appearance.js';
import { FIST_BLOWS, punchPhase } from './combat-melee.js';
import { PED_HEALTH } from './roam-combat.js';
import { pickCover } from './combat-tactics.js';
import { unit } from './car-theft-rules.js';
import { distToBox } from './roam-core.js';
import { VEHICLES } from './vehicle.js';
import { WHY_STAGGER } from './peds.js';

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const towards = (a, b) => Math.atan2(b.x - a.x, a.z - b.z);

export const FOE = Object.freeze({
  most: 4, // fighting one player at a time
  guns: 1, // ...of them with a pistol
  join: 11, // m from the first one struck that others may join
  ring: 2.1, // m they circle at
  close: 3.6, // m: nearer than this they square up, further off they run
  reach: 1.05, // m they step in to for a blow
  lands: 1.55, // m: a blow thrown lands on someone this near
  swing: 0.74, // s from the arm going back to the end of the blow
  every: [0.9, 1.7], // s between one of them going in and the next
  open: 0.6, // s after their blow without a guard
  away: 0.75, // s of stepping back
  damage: 6,
  yield: 2.6, // s with the hands up before they run
  bored: 16, // s of running after someone
  lost: 20, // m
  shoot: Object.freeze({ near: 7, far: 26, keep: 13, skill: 2 }), // m from the player for someone with a pistol; stars they shoot like
  officers: 22, // m: with police this near they leave it to them
});

/**
 * Courage and skill of a pedestrian, always the same for the same id. `nerve`: the share of their health they lose
 * before giving up (0: never fights); `skill`: 0..1; `gun`: what they carry, if anything.
 */
export function temperOf(id, older = false) {
  const u = unit(id, 'nerve'), v = unit(id, 'skill');
  if (older || u < 0.75) return { name: 'timid', nerve: 0, skill: 0, gun: null };
  if (u < 0.9) return { name: 'scrapper', nerve: 0.4 + 0.2 * v, skill: 0.15 + 0.25 * v, gun: null };
  if (u < 0.975) return { name: 'tough', nerve: 0.7 + 0.15 * v, skill: 0.5 + 0.35 * v, gun: null };
  return { name: 'armed', nerve: 0.55, skill: 0.3 + 0.2 * v, gun: 'pistol' };
}

/** Does this pedestrian look old (silver hair, as people.js draws them)? They do not get into fights. */
export const isOld = (p) => hairColour(p?.look?.[3] ?? 0) === 4;
const temper = (p) => temperOf(p.id, isOld(p));

/**
 * What a fighter does next. Changes `f.state` and returns 'leave' when it is over for them, else null.
 * States: near (running up), ring, in (stepping in, then the blow), away, yield, gun.
 * @param {object} f the fighter
 * @param {null|{d: number, foot: boolean, down: boolean, gun: boolean, aimed: boolean, hp: number, safe: boolean, police: boolean}} v
 *   what they see: distance; the player on foot, down, showing a gun, pointing it at them; their own health 0..1; a
 *   place where nobody fights; officers near
 */
export function think(f, v, dt) {
  f.t += dt;
  const go = (state) => { f.state = state; f.t = 0; };
  if (f.state === 'yield') return f.t > FOE.yield ? 'leave' : null;
  if (!v || v.down || v.safe || v.police || v.d > FOE.lost || f.landed >= f.punches) return 'leave';
  const lost = v.hp < 1 - f.nerve;
  if (f.gun) {
    if (f.state !== 'gun') go('gun');
    if (lost) { if (v.aimed || v.d < 6) { go('yield'); return null; } return 'leave'; }
    return v.foot || v.d < FOE.shoot.far ? null : 'leave';
  }
  if (v.aimed) { go('yield'); return null; }
  if (v.gun) return 'leave';
  if (lost) { if (v.foot && v.d < 3.2) { go('yield'); return null; } return 'leave'; }
  if (f.state === 'near') {
    f.ran += dt;
    if (f.ran > FOE.bored || (!v.foot && v.d > FOE.lost * 0.9)) return 'leave';
    if (v.foot && v.d < FOE.close) go('ring');
  } else if (v.d > FOE.close + 1.4 || !v.foot) go('near');
  else if (f.state === 'in' && f.swingAt === null && f.t > 1.6) go('ring'); // could not get there
  else if (f.state === 'away' && f.t > FOE.away) go('ring');
  return null;
}

/** Where a fighter circles: their place round the player at arm's length and a bit, kept apart from the others. */
export function ringPlace(f, me, target, others) {
  let a = towards(target, me);
  for (const o of others) {
    if (o === me) continue;
    const gap = wrap(a - towards(target, o));
    if (Math.abs(gap) < 1.1) a += (gap >= 0 ? 1 : -1) * (1.1 - Math.abs(gap)) * 0.6;
  }
  a += f.side * 0.22;
  const r = FOE.ring + 0.3 * f.skill;
  return [target.x + Math.sin(a) * r, target.z - Math.cos(a) * r];
}

/** What share of a blow gets past the guard of someone in a fight. */
export function pastGuard(f, { facing, since, heavy, roll }) {
  if (heavy || f.gun || !facing || f.state === 'yield' || f.state === 'near' || since < FOE.open) return 1;
  return roll < f.skill * 0.9 ? 0.2 : 1;
}

export class StreetFoes {
  /** @param {object} roam the Roam game */
  constructor(roam) {
    this.roam = roam;
    /** @type {Map<number, object>} by pedestrian id */
    this.map = new Map();
    this.waiting = []; // {id, at, how}: about to join
    this.turns = new Map(); // player id -> when somebody may go in next
    this.parkedAt = 0;
  }

  get rng() { return this.roam.rng ?? Math.random; }
  get host() { return this.roam.systems?.authority === 'host'; }
  has(id) { return this.map.has(id); }
  get(id) { return this.map.get(id) ?? null; }
  ped(id) { return this.roam.systems?.peds?.peds.find((q) => q.id === id) ?? null; }

  /** Where a player is: this one or a remote one (roam-net.js), on foot or at the wheel. */
  where(id) {
    const r = this.roam;
    if (id === r.playerId) {
      const p = r.player, v = p.mode === 'vehicle' ? r.myVehicle?.() : null, a = r.avatar;
      return v ? { x: v.x, z: v.z, foot: false, down: false } : { x: a.x, z: a.z, y: a.y, foot: p.mode === 'foot', down: p.mode === 'down', dodge: !!a.dodge };
    }
    const rem = r.net?.remote?.get?.(id), d = rem?.drawn;
    if (!rem?.connected || !d) return null;
    const v = rem.vehicleId ? r.vehicles.get(rem.vehicleId) : null;
    return v ? { x: v.x, z: v.z, foot: false, down: false } : { x: d.x, z: d.z, y: d.y, foot: rem.state?.mode === 0, down: rem.state?.mode === 5 };
  }

  /** How many are fighting this player. */
  count(target, gun = false) {
    let n = 0;
    for (const f of this.map.values()) if (f.target === target && f.state !== 'yield' && (!gun || f.gun)) n++;
    return n;
  }

  /**
   * Host: someone takes on a player.
   * @param {number} id @param {string} target player id
   * @param {{nerve?: number, skill?: number, gun?: string|null, punches?: number, route?: Function, why?: string}} [how] punches:
   *   they are satisfied after landing this many; route: (ped, where) => [x, z] to run by
   */
  start(id, target, { nerve, skill, gun = null, punches = Infinity, route = null, why = 'hit' } = {}) {
    const p = this.ped(id), w = this.where(target);
    if (!this.host || !p || p.child || isOld(p) || this.roam.systems.peds.leads.has(id) || p.state === 'gone' || p.state === 'down' || this.map.has(id) || !w || w.down) return false;
    if (this.count(target) >= FOE.most || (gun && this.count(target, true) >= FOE.guns)) return false;
    if (!canFight(this.roam.world, [p.x, p.z], {}) || !canFight(this.roam.world, [w.x, w.z], {})) return false;
    const t = temper(p);
    this.map.set(id, { id, target, why, name: t.name, nerve: nerve ?? t.nerve, skill: skill ?? t.skill, gun, punches, route, state: 'near', t: 0, ran: 0, landed: 0,
      side: unit(id, 'side') < 0.5 ? 1 : -1, stuck: 0, swingAt: null, struck: false, swungAt: -Infinity, spot: null, spotAt: 0, kneel: false, wait: 0.4 });
    this.roam.systems.peds.leads.set(id, this);
    return true;
  }

  /** It is over for them: back to being a passer-by who runs, and may phone it in. */
  stop(f, { run = true } = {}) {
    this.map.delete(f.id);
    const peds = this.roam.systems?.peds, p = this.ped(f.id), w = this.where(f.target);
    peds?.leads.delete(f.id);
    if (f.gun) this.drop(f, p, f.lost);
    if (!run || !p || p.state === 'down' || p.state === 'gone') return;
    p._react = 0;
    peds.victimOfCrime(p.x, p.z, { id: f.id, from: w ? [w.x, w.z] : undefined, offender: f.target, crime: 'hitPed', react: f.why === 'hit' && unit(f.id, 'call') < 0.4 ? 'call' : 'flee' });
  }

  /** The pistol goes to the ground when they are hit in the arm, go down or give up. */
  drop(f, p, lost = true) {
    if (f.gun && lost && p) this.roam.dropped?.add(f.gun, p, [Math.cos(p.heading) * 0.8, Math.sin(p.heading) * 0.8], p.heading, 6);
    f.gun = null;
  }

  /**
   * Host: a player's blow or round struck a pedestrian (roam.js), after peds.js has moved them. Those with the nerve
   * fight back, and people near may come in.
   */
  struck(id, by, { weapon = 'fist', part = 'torso', kill = false } = {}) {
    if (!this.host) return;
    const p = this.ped(id), f = this.map.get(id), w = WEAPONS[weapon], shot = !!w && !w.melee;
    if (!p) return;
    const down = kill || p.state === 'down', deadly = shot || kill || weapon !== 'fist';
    if (f) {
      if (f.gun && (part === 'arm' || down)) { this.drop(f, p); f.nerve = 0; }
      else if (!f.gun && deadly && temper(p).gun && this.count(by, true) < FOE.guns) f.gun = temper(p).gun;
      if (f.swingAt !== null && !f.struck) f.swingAt = null; // knocked out of their swing
    } else if (!down) {
      const t = temper(p);
      if (t.nerve > 0 && (!deadly || t.gun)) this.start(id, by, { gun: deadly ? t.gun : null });
    }
    // Friends first, then whoever has the nerve; people with a pistol only when it is a matter of life and death.
    let room = FOE.most - this.count(by) - this.waiting.length;
    for (const q of this.roam.systems.peds.peds) {
      if (room <= 0) break;
      if (q === p || q.child || q.state === 'down' || q.state === 'gone' || this.map.has(q.id) || Math.hypot(q.x - p.x, q.z - p.z) > FOE.join) continue;
      if (this.waiting.some((o) => o.id === q.id) || this.roam.world.buildingAt?.((q.x + p.x) / 2, (q.z + p.z) / 2)) continue;
      const t = temper(q), friend = q._friend === p.id || p._friend === q.id;
      if (!(deadly ? t.gun && unit(q.id, 'join') < 0.7 : t.nerve > 0 && (friend || (t.name === 'tough' && unit(q.id, 'join') < 0.6)))) continue;
      this.waiting.push({ id: q.id, target: by, at: this.roam.time + 0.5 + unit(q.id, 'late') * 1.1, gun: deadly ? t.gun : null });
      room--;
    }
  }

  /** Host: what share of a blow gets through to them (1 for anyone not in a fight). */
  guards(id, { weapon, heavy = false, from }) {
    const f = this.map.get(id), p = f && this.ped(id);
    if (!p || !WEAPONS[weapon]?.melee || p._why === WHY_STAGGER) return 1;
    const facing = Math.abs(wrap(towards(p, { x: from[0], z: from[2] }) - p.heading)) < 1.2;
    const share = pastGuard(f, { facing, since: this.roam.time - f.swungAt, heavy, roll: this.rng() });
    if (share < 1) { f.wait = 0.15; this.roam.combatFx?.audio?.effect?.('thud', 1, 0.4); }
    return share;
  }

  /** Every step, after the people have moved. */
  step(dt) {
    const r = this.roam, now = r.time;
    if (!this.host) { if (this.map.size) { this.map.clear(); r.systems?.peds?.leads?.clear(); } this.waiting.length = 0; this.shootMe(); return; }
    for (let i = this.waiting.length - 1; i >= 0; i--) {
      const o = this.waiting[i];
      if (now < o.at) continue;
      this.waiting.splice(i, 1);
      this.start(o.id, o.target, { gun: o.gun, why: 'join' });
    }
    if (!this.map.size) return;
    const police = (r.policeCrews?.officers ?? []).filter((o) => o.visible && !o.down);
    for (const f of [...this.map.values()]) {
      const p = this.ped(f.id);
      if (!p || p.state === 'gone' || p.state === 'down') { this.stop(f, { run: false }); continue; }
      if (p._why === WHY_STAGGER) { f.swingAt = null; continue; }
      const w = this.where(f.target), hp = (r.pedHealth.get(f.id) ?? PED_HEALTH) / PED_HEALTH;
      const seen = this.gunOf(f.target, p, w);
      const over = think(f, w && { d: Math.hypot(w.x - p.x, w.z - p.z), foot: w.foot, down: w.down, gun: seen.gun, aimed: seen.aimed, hp,
        safe: !canFight(r.world, [w.x, w.z], {}), police: police.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < FOE.officers) }, dt);
      if (over) { f.lost = false; this.stop(f); continue; }
      if (f.state === 'yield' && f.gun) this.drop(f, p);
      if (f.state === 'yield' || f.gun) { f.swingAt = null; continue; }
      if (f.swingAt !== null) this.blow(f, p, w);
      f.wait -= dt;
    }
    this.takeTurns();
    this.shootMe();
  }

  /** Is the player showing a gun, and is it pointed at this person? As peds.js judges it. */
  gunOf(target, p, w) {
    const r = this.roam, q = r.systems.peds._ctx?.players?.find((o) => o && (o.id === target || (target === r.playerId && (!o.id || o.id === 'me'))));
    if (!q?.armed || !w || Math.hypot(w.x - p.x, w.z - p.z) > 16) return NO_GUN;
    const d = Math.hypot(p.x - w.x, p.z - w.z);
    return { gun: true, aimed: Number.isFinite(q.aim) && Math.abs(wrap(towards(w, p) - q.aim)) < Math.atan2(0.8, d) + 0.06 };
  }

  /** One goes in at a time, the one who has waited longest; someone behind the player's back waits longer. */
  takeTurns() {
    const r = this.roam, now = r.time, by = new Map();
    for (const f of this.map.values()) {
      if (f.gun || f.state === 'yield') continue;
      const t = by.get(f.target) ?? { n: 0, busy: false, best: null, score: -Infinity };
      by.set(f.target, t);
      t.n++;
      if (f.state === 'in') t.busy = true;
      if (f.state !== 'ring' || f.wait > 0) continue;
      const p = this.ped(f.id), w = this.where(f.target);
      const behind = f.target === r.playerId && r.cam && w && Math.abs(wrap(towards(w, p) - r.cam.yaw)) > 1.3;
      const score = now - f.swungAt - (behind ? 5 : 0);
      if (score > t.score) { t.score = score; t.best = f; }
    }
    for (const [target, t] of by) {
      if (t.busy || !t.best || now < (this.turns.get(target) ?? 0)) continue;
      t.best.state = 'in';
      t.best.t = 0;
      const [lo, hi] = FOE.every;
      this.turns.set(target, now + FOE.swing + (lo + (hi - lo) * this.rng()) * (1.25 - 0.5 * t.best.skill) * (t.n > 2 ? 0.8 : 1));
    }
  }

  /** A swing under way: it lands, or misses someone who has moved or is rolling. */
  blow(f, p, w) {
    const t = (this.roam.time - f.swingAt) / FOE.swing;
    if (!f.struck && t >= FIST_BLOWS.haymaker.strike) {
      f.struck = true;
      f.swungAt = this.roam.time;
      if (w?.foot && !w.dodge && Math.hypot(w.x - p.x, w.z - p.z) <= FOE.lands && Math.abs(wrap(towards(p, w) - p.heading)) < 0.9) this.land(f, p);
    }
    if (t >= 1) { f.swingAt = null; f.state = 'away'; f.t = 0; f.wait = 0.4 + 0.6 * this.rng(); }
  }

  /** The blow arrives: on this player, or sent to a remote one (their block and their health are theirs). */
  land(f, p) {
    const damage = Math.round(FOE.damage * (0.8 + 0.6 * f.skill));
    f.landed++;
    if (f.target === this.roam.playerId) this.hitMe(damage, p.x, p.z);
    else this.roam.carTheft?.net.punch(f.target, damage, p.x, p.z);
  }

  /** Someone's fist reaches this player. */
  hitMe(damage, x, z) {
    const r = this.roam;
    r.damage?.(damage, 'punch', [x, (r.avatar?.y ?? 0) + 1.5, z]);
    r.sfx?.('punch', r.arms?.brawl?.warded?.() ? 0.35 : 0.85);
    r.carTheft?.interrupted();
  }

  // ---------- moving them (peds.js) ----------

  /** One step of someone in a fight, in place of their ordinary walk. */
  move(peds, p, h) {
    const f = this.map.get(p.id), w = f && this.where(f.target);
    if (!f || !w) { peds.leads.delete(p.id); return; }
    if (f.state === 'near') {
      const [x, z] = f.route?.(p, w) ?? [w.x, w.z];
      peds.runTo(p, x, z, h);
      return;
    }
    peds.stand(p, f.state === 'yield');
    p.heading = wrap(p.heading + Math.max(-9 * h, Math.min(9 * h, wrap(towards(p, w) - p.heading))));
    const d = Math.hypot(w.x - p.x, w.z - p.z);
    f.kneel = false;
    if (f.state === 'yield') return;
    if (f.state === 'gun') { this.moveArmed(f, peds, p, w, d, h); return; }
    if (f.state === 'in') {
      if (d > FOE.reach) this.walk(f, p, ...(f.route?.(p, w) ?? [w.x, w.z]), Math.min(d - FOE.reach, (f.swingAt === null ? 2.6 : 1.5) * h));
      if (f.swingAt === null && d < FOE.lands - 0.1) { f.swingAt = this.roam.time; f.struck = false; this.roam.carTheft?.net.nudge?.(); }
      return;
    }
    if (f.state === 'away') { if (d < FOE.ring + 0.6) this.walk(f, p, 2 * p.x - w.x, 2 * p.z - w.z, 1.7 * h); return; }
    const others = [];
    for (const o of this.map.values()) if (o.target === f.target && o !== f && !o.gun) { const q = this.ped(o.id); if (q) others.push(q); }
    const [x, z] = ringPlace(f, p, w, others), gap = Math.hypot(x - p.x, z - p.z);
    this.walk(f, p, x, z, Math.min(gap, 1.5 * h));
  }

  /** Someone with a pistol: behind a parked car if there is one, else keeping their distance. */
  moveArmed(f, peds, p, w, d, h) {
    const r = this.roam, now = r.time;
    if (now >= this.parkedAt) { this.parkedAt = now + 0.5; this.parked = r.chase?._parkedCars?.().slice() ?? []; }
    if (now >= f.spotAt) {
      f.spotAt = now + 4;
      f.spot = pickCover(p, w, this.parked ?? [], [], { near: FOE.shoot.near, blocked: (x, z) => r.env.blocked(x, z, 0.25, p.y) });
    }
    if (f.spot) {
      const gap = Math.hypot(f.spot.x - p.x, f.spot.z - p.z);
      if (gap > 1.5) { peds.runTo(p, f.spot.x, f.spot.z, h); return; }
      if (gap > 0.15) this.walk(f, p, f.spot.x, f.spot.z, Math.min(gap, 2.4 * h));
      else f.kneel = !(r.chase?.npcFire.get(`ped-${f.id}`)?.up);
    } else if (d < FOE.shoot.near) this.walk(f, p, 2 * p.x - w.x, 2 * p.z - w.z, 1.8 * h);
    else if (d > FOE.shoot.keep + 5) this.walk(f, p, w.x, w.z, 1.8 * h);
  }

  /** A step towards (x, z): straight, else sliding along what is in the way (a parked car's flank), else round it. */
  walk(f, p, x, z, step) {
    const r = this.roam, gd = Math.hypot(x - p.x, z - p.z);
    if (!(step > 0) || gd < 1e-3) return;
    const ux = (x - p.x) / gd, uz = (z - p.z) / gd;
    const clear = (nx, nz) => {
      if (r.env.blocked(nx, nz, 0.22, p.y)) return false;
      for (const v of r.vehicles.values()) {
        const s = VEHICLES[v.kind];
        if (s && Math.abs(v.x - nx) < 8 && Math.abs(v.z - nz) < 8 && distToBox({ x: v.x, z: v.z, heading: v.heading, length: s.length, width: s.width }, nx, nz) < 0.22) return false;
      }
      return true;
    };
    for (const [mx, mz] of [[ux, uz], [ux, 0], [0, uz], [ux * 0.4 - uz * f.side, uz * 0.4 + ux * f.side], [-uz * f.side, ux * f.side]]) {
      const l = Math.hypot(mx, mz);
      if (l < 1e-3) continue;
      const nx = p.x + (mx / l) * step, nz = p.z + (mz / l) * step;
      if (!clear(nx, nz)) continue;
      p.x = nx;
      p.z = nz;
      p.y = r.world.heightAt(nx, nz);
      p.speed = 1.2;
      f.stuck = 0;
      return;
    }
    if (++f.stuck > 24) { f.side = -f.side; f.stuck = 0; }
  }

  // ---------- pistols ----------

  /** Everyone pointing a pistol at this player, here or on the host: their turn to fire (police-chase.js shootAtPlayer). */
  shootMe() {
    const r = this.roam, chase = r.chase;
    if (!chase?.shootAtPlayer) return;
    for (const a of this.armed()) {
      if (a.to !== r.playerId) continue;
      const p = this.ped(a.id);
      if (!p || p.state !== 'stand' || p._why === WHY_STAGGER) continue;
      const y = Number.isFinite(p.y) ? p.y : r.world.heightAt(p.x, p.z), key = `ped-${a.id}`;
      chase.shootAtPlayer(key, [p.x + Math.sin(p.heading) * 0.4, y + (a.kneel ? 1.08 : 1.46), p.z - Math.cos(p.heading) * 0.4], a.gun,
        { skill: FOE.shoot.skill, words: 'Back off! I will shoot!', cover: a.hid, hurt: (r.pedHealth.get(a.id) ?? PED_HEALTH) < PED_HEALTH * 0.7 });
    }
  }

  /** {id, to, gun, kneel, hid} of everyone with a pistol out: the host's own, or what the host sent. */
  armed() {
    if (this.host) return [...this.map.values()].filter((f) => f.gun && f.state === 'gun').map((f) => ({ id: f.id, to: f.target, gun: f.gun, kneel: f.kneel, hid: !!f.spot }));
    const net = this.roam.carTheft?.net, out = [];
    if (net) for (const [id, a] of net.armed) { if (this.roam.time - a.seen > 2.4) net.armed.delete(id); else out.push({ id, ...a }); }
    return out;
  }

  // ---------- the wire and the picture ----------

  /** Host: those with their fists up, [id, 1, cs since their last blow began] (car-theft-net.js `o`). */
  fistRows() {
    const out = [];
    for (const f of this.map.values()) if (!f.gun && (f.state === 'ring' || f.state === 'in' || f.state === 'away')) out.push([f.id, 1, f.swingAt === null ? 6000 : Math.min(6000, Math.round((this.roam.time - f.swingAt) * 100))]);
    return out;
  }

  /** Host: those with a pistol out, [id, player id, 1 kneeling + 2 behind something] (car-theft-net.js `a`). */
  gunRows() { return this.armed().map((a) => [a.id, String(a.to), (a.kneel ? 1 : 0) | (a.hid ? 2 : 0)]); }

  /** Dress a pedestrian about to be drawn (People.add) in what they are doing in a fight. */
  decorate(s) {
    const r = this.roam, f = this.map.get(s.id), net = r.carTheft?.net;
    let since = null, gun = null;
    if (f) { if (f.gun && f.state === 'gun') gun = f; else if (f.state !== 'near' && f.state !== 'yield') since = f.swingAt === null ? Infinity : r.time - f.swingAt; }
    else if (!this.host && net) {
      const b = net.fists.get(s.id);
      if (b && r.time - b.seen >= 1.6) net.fists.delete(s.id);
      else if (b?.fight) since = r.time - b.at;
      gun = net.armed.get(s.id) ?? null;
      if (gun && r.time - gun.seen > 2.4) gun = null;
    }
    if ((since === null && !gun) || s.anim === 'down' || s.anim === 'stagger' || s.anim === 'flee') return s;
    if (gun) {
      const fire = r.chase?.npcFire.get(`ped-${s.id}`);
      s.weapon = gun.gun;
      s.anim = gun.kneel ? 'kneel' : 'idle';
      s.pitch = 0;
      s.reloadProgress = fire ? r.chase.npcFire.reload(`ped-${s.id}`) : 0;
      return s;
    }
    s.anim = this.ped(s.id)?.speed > 0.5 ? 'walk' : 'idle';
    s.guard = 1;
    s.blow = 'haymaker';
    s.punch = since < FOE.swing ? punchPhase('haymaker', since / FOE.swing) : 1;
    return s;
  }
}

const NO_GUN = Object.freeze({ gun: false, aimed: false });
