// How armed opponents fight: who may fire and when, how true their aim is, what warning they give, when they reload,
// and where they take cover. Pure rules, no DOM, no three.js and no clock; police-chase.js asks for each officer (and
// for anyone else with a gun) every step, npc-officers.js moves them, combat-play.js shows the warning.
//
// Fair at the start and hard at the end: by stars, more of them fire at once, they start sooner and their aim settles
// faster. Nobody fires without the player having had a chance to know: an opponent in view raises the gun first, one
// out of view shouts and is marked at the edge of the screen before the first round.
import { BODY_PARTS, WEAPONS } from './combat.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * By stars 1..5. `guns`: how many fire at the same time; `wait`: s with the player in sight before the first round;
 * `wild`: how many times wider than steady aim that first round goes; `settle`: s in sight until the aim is steady;
 * `rest`: times the pause between bursts; `apart`: s between one of them opening up and the next.
 */
export const SQUAD = Object.freeze([
  null,
  Object.freeze({ guns: 1, wait: 1.9, wild: 3.4, settle: 7, rest: 1.7, apart: 1.2 }),
  Object.freeze({ guns: 1, wait: 1.6, wild: 3.1, settle: 6, rest: 1.5, apart: 1 }),
  Object.freeze({ guns: 2, wait: 1.3, wild: 2.8, settle: 5, rest: 1.25, apart: 0.8 }),
  Object.freeze({ guns: 3, wait: 1.0, wild: 2.5, settle: 4, rest: 1, apart: 0.6 }),
  Object.freeze({ guns: 4, wait: 0.8, wild: 2.3, settle: 3, rest: 0.85, apart: 0.55 }),
]);

export const FIRE = Object.freeze({
  beat: 0.7, // s after the first shout of a fight before anyone fires
  shout: 1.3, // s between the warning and the first round of someone out of view
  known: 2.5, // s someone who left the view still needs no new warning
  again: 6, // s before the same one shouts again
  rise: 0.35, // s to stand up out of cover before firing
  reload: 1.25, // times the weapon's own reload
  pinned: 1.1, // s someone keeps down after a round close by
  hold: 0.6, // s before trying again with somebody in the line
  dodge: 2.4, low: 1.25, hidden: 1.4, unseen: 1.5, hurt: 1.35, // times wider: at a rolling player, a crouched or half hidden one, from out of view, by a hurt shooter
  share: Object.freeze({ pistol: 0.75, shotgun: 0.42, rifle: 0.5 }), // of a weapon's damage when an opponent fires it at the player
  head: 1.35, // times, for a round to the head: no opponent ends it with one
  far: 60, // m: a figure further off than this is not "in view" for a warning
});

/** Is something at (dx, dz) from the camera on the screen? `half`: half the horizontal view angle. */
export function onScreen(yaw, half, dx, dz) {
  return Math.hypot(dx, dz) <= FIRE.far && Math.abs(wrap(Math.atan2(dx, -dz) - yaw)) < half;
}

/**
 * Who fires. One per fight; `begin` once a step, then `ask` for every opponent who is up and armed. The answer is
 * 'fire' (fire one round now, then call `fired` or `held`), 'warn' (shout; the round comes later), 'aim', 'reload' or
 * 'hide' (no line, or kept down).
 */
export class FireControl {
  /** @param {{rng?: Function, burst: object, gap: object, pause: object}} o rounds per burst, s between them and after, by weapon */
  constructor({ rng = Math.random, burst, gap, pause }) {
    this.rng = rng;
    this.tables = { burst, gap, pause };
    this.map = new Map();
    this.now = 0;
    this.plan = SQUAD[1];
    this.called = -Infinity; // when somebody first shouted in this fight
    this.opened = -Infinity; // when the last burst began
  }

  clear() { this.map.clear(); this.called = -Infinity; this.opened = -Infinity; }

  begin(now, stars) {
    this.now = now;
    this.plan = SQUAD[clamp(Math.round(stars) || 1, 1, 5)];
    for (const [id, s] of this.map) if (now - s.asked > 3) this.map.delete(id);
  }

  get(id) { return this.map.get(id) ?? null; }

  /** How many have a burst under way. */
  firing() {
    let n = 0;
    for (const s of this.map.values()) if (s.left > 0 && this.now - s.asked < 0.4) n++;
    return n;
  }

  /** Is somebody else ready who has waited longer for a turn? */
  behind(me) {
    for (const s of this.map.values()) if (s !== me && s.left <= 0 && this.now - s.ready < 0.1 && s.burst < me.burst) return true;
    return false;
  }

  /**
   * @param {string} id @param {string} gun a combat.js weapon id
   * @param {{line: boolean, seen: boolean, cover?: boolean, hurt?: boolean}} o line: they can hit the player; seen: the player can see them
   */
  ask(id, gun, { line, seen, cover = false, hurt = false }) {
    const now = this.now, w = WEAPONS[gun];
    let s = this.map.get(id);
    if (!s) this.map.set(id, s = { gun, sight: 0, asked: now, seen: -Infinity, warned: -Infinity, left: 0, next: 0, rounds: w?.clip ?? 6, reloadAt: 0, reloadFor: 0, pinned: 0, up: false, ready: -Infinity, burst: -Infinity });
    const dt = clamp(now - s.asked, 0, 0.25);
    s.asked = now;
    s.hurt = hurt;
    if (s.gun !== gun) { s.gun = gun; s.rounds = w?.clip ?? 6; s.left = 0; s.reloadFor = 0; }
    if (seen) s.seen = now;
    if (s.reloadFor > 0) {
      if (now - s.reloadAt < s.reloadFor) { s.up = false; return 'reload'; }
      s.reloadFor = 0;
      s.rounds = w?.clip ?? 6;
    }
    if (now < s.pinned && cover) { s.left = 0; s.up = false; return 'hide'; }
    if (!line) { s.sight = Math.max(0, s.sight - dt * 1.4); s.left = 0; s.up = false; return 'hide'; }
    s.sight += dt;
    if (s.sight < this.plan.wait) return 'aim';
    // A word first: the first of a fight always, then anyone the player cannot see.
    const known = now - s.seen < FIRE.known;
    const first = this.called === -Infinity;
    if ((first || !known) && now - s.warned > FIRE.again) { if (first) this.called = now; s.warned = now; s.left = 0; return 'warn'; }
    if (now - this.called < FIRE.beat || (!known && now - s.warned < FIRE.shout) || now < s.next) return 'aim';
    if (s.left <= 0) {
      s.ready = now;
      if (this.firing() >= this.plan.guns || now - this.opened < this.plan.apart || this.behind(s)) { s.up = false; return 'aim'; }
      this.opened = s.burst = now;
      const [lo, hi] = this.tables.burst[gun] ?? [1, 2];
      s.left = Math.min(s.rounds, lo + Math.floor(this.rng() * (hi - lo + 1)));
      s.up = true;
      if (cover) { s.next = now + FIRE.rise; return 'aim'; }
    }
    return 'fire';
  }

  /** The round 'fire' allowed has left. */
  fired(id) {
    const s = this.map.get(id);
    if (!s) return;
    s.left--;
    s.rounds--;
    if (s.rounds <= 0) {
      s.left = 0;
      s.reloadAt = this.now;
      s.reloadFor = (WEAPONS[s.gun]?.reload ?? 1.5) * FIRE.reload;
    } else if (s.left > 0) s.next = this.now + (this.tables.gap[s.gun] ?? 0.4) * (0.85 + 0.3 * this.rng());
    else {
      const [lo, hi] = this.tables.pause[s.gun] ?? [1, 2];
      s.next = this.now + (lo + (hi - lo) * this.rng()) * this.plan.rest * (s.hurt ? 1.5 : 1);
      s.up = false;
    }
  }

  /** Somebody stood in the line: wait a moment. */
  held(id) {
    const s = this.map.get(id);
    if (!s) return;
    s.left = 0;
    s.up = false;
    s.next = this.now + FIRE.hold;
  }

  /** A round went by close to them. */
  pin(id) {
    const s = this.map.get(id);
    if (!s) return;
    s.pinned = this.now + FIRE.pinned;
    s.sight = Math.min(s.sight, this.plan.wait + 0.3);
  }

  /** 0..1 through a reload, 0 when not reloading. */
  reload(id) {
    const s = this.map.get(id);
    return s && s.reloadFor > 0 ? clamp((this.now - s.reloadAt) / s.reloadFor, 0, 1) : 0;
  }

  /** How many times wider than steady aim their next round goes. */
  error(id, { dodging = false, low = false, hidden = false, seen = true } = {}) {
    const s = this.map.get(id), p = this.plan;
    const k = clamp(((s?.sight ?? 0) - p.wait) / p.settle, 0, 1);
    return (p.wild + (1 - p.wild) * k) * (dodging ? FIRE.dodge : 1) * (low ? FIRE.low : 1) * (hidden ? FIRE.hidden : 1) * (seen ? 1 : FIRE.unseen) * (s?.hurt ? FIRE.hurt : 1);
  }
}

export const HIDE = Object.freeze({
  gap: 0.6, // m from the bodywork
  near: 7, far: 34, // m from the player worth hiding at
  walk: 22, // m anyone goes for it
  apart: 2.2, // m between two of them
  spread: 0.5, // rad round the player two of them keep apart, so that they come from different sides
  keep: 6, // m the player moves before a place is judged again
});

/** The place behind a parked car ({x, z, heading, length, width}) that has it between them and the threat. */
export function behindCar(car, threat, from, out = {}) {
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading), rx = -fz, rz = fx;
  const dx = car.x - threat.x, dz = car.z - threat.z, along = dx * fx + dz * fz, side = dx * rx + dz * rz;
  // A side is wide cover, an end narrow: an end only when the threat looks nearly straight along the car.
  if (Math.abs(side) > Math.abs(along) * 0.35) {
    const s = side >= 0 ? 1 : -1, reach = car.length * 0.3, near = clamp((from.x - car.x) * fx + (from.z - car.z) * fz, -reach, reach);
    out.x = car.x + rx * s * (car.width / 2 + HIDE.gap) + fx * near;
    out.z = car.z + rz * s * (car.width / 2 + HIDE.gap) + fz * near;
  } else {
    const s = along >= 0 ? 1 : -1;
    out.x = car.x + fx * s * (car.length / 2 + HIDE.gap);
    out.z = car.z + fz * s * (car.length / 2 + HIDE.gap);
  }
  return out;
}

/**
 * The best parked car to fight from behind, as {x, z, car}, or null.
 * @param {{x: number, z: number}} me @param {{x: number, z: number}} threat
 * @param {object[]} cars parked cars @param {{x: number, z: number}[]} taken places others have
 * @param {{near?: number, blocked?: (x: number, z: number) => boolean}} [o] near: closest to the threat that will do
 */
export function pickCover(me, threat, cars, taken = [], { near = HIDE.near, blocked = null } = {}) {
  let best = null, score = Infinity;
  for (const car of cars) {
    if (Math.abs(car.x - me.x) > HIDE.walk + 4 || Math.abs(car.z - me.z) > HIDE.walk + 4) continue;
    const p = behindCar(car, threat, me), walk = Math.hypot(p.x - me.x, p.z - me.z), d = Math.hypot(p.x - threat.x, p.z - threat.z);
    if (walk > HIDE.walk || d < near || d > HIDE.far || blocked?.(p.x, p.z)) continue;
    // Never past the threat to get there.
    const mx = threat.x - me.x, mz = threat.z - me.z, ml = Math.hypot(mx, mz) || 1, t = ((p.x - me.x) * mx + (p.z - me.z) * mz) / ml;
    if (t > ml - 4 && walk > 4) continue;
    let s = walk + Math.abs(d - 15) * 0.4;
    const a = Math.atan2(p.x - threat.x, threat.z - p.z);
    let free = true;
    for (const o of taken) {
      if (Math.hypot(o.x - p.x, o.z - p.z) < HIDE.apart) { free = false; break; }
      if (Math.abs(wrap(Math.atan2(o.x - threat.x, threat.z - o.z) - a)) < HIDE.spread) s += 6;
    }
    if (free && s < score) { score = s; best = { x: p.x, z: p.z, car }; }
  }
  return best;
}

/**
 * The first parked car ({x, z, y, heading, length, width, height}) that stands in a line of fire and reaches up to it,
 * or null. The one the shooter leans over and the ones the target is beside don't count.
 */
export function carInLine(cars, from, to, { own = 1.3, beside = 1.6 } = {}) {
  const dx = to[0] - from[0], dz = to[2] - from[2];
  for (const c of cars) {
    const fx = Math.sin(c.heading), fz = -Math.cos(c.heading), hl = c.length / 2, hw = c.width / 2;
    const ax = from[0] - c.x, az = from[2] - c.z, along = ax * fx + az * fz, side = az * fx - ax * fz, da = dx * fx + dz * fz, ds = dz * fx - dx * fz;
    if (Math.hypot(Math.max(0, Math.abs(along) - hl), Math.max(0, Math.abs(side) - hw)) < own) continue;
    if (Math.hypot(Math.max(0, Math.abs(along + da) - hl), Math.max(0, Math.abs(side + ds) - hw)) < beside) continue;
    let t0 = 0, t1 = 1;
    for (const [p, d, h] of [[along, da, hl], [side, ds, hw]]) {
      if (Math.abs(d) < 1e-6) { if (Math.abs(p) > h) t1 = -1; continue; }
      const a = (-h - p) / d, b = (h - p) / d;
      t0 = Math.max(t0, Math.min(a, b));
      t1 = Math.min(t1, Math.max(a, b));
    }
    if (t1 <= t0) continue;
    const low = from[1] + (to[1] - from[1]) * (to[1] < from[1] ? t1 : t0);
    if (low < (c.y ?? 0) + c.height) return c;
  }
  return null;
}

/**
 * The upward angle that lands a throw `d` metres away with speed `v` (the flat arc), or null when it is too far.
 */
export function lobAngle(d, v, g = 9.81) {
  const k = (d * g) / (v * v);
  return k > 1 || !(d > 0) ? null : 0.5 * Math.asin(k);
}

/** What a round fired by an opponent takes off the player: a share of the weapon's damage, and no triple for the head. */
export function dulled(damage, gun, part = 'torso') {
  return damage * (FIRE.share[gun] ?? 0.75) * (part === 'head' ? FIRE.head / BODY_PARTS.head : 1);
}
