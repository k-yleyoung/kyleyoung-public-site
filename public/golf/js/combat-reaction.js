// What a hit does to someone who is still up: where it lands decides whether they stagger, go down on
// a leg, lose their weapon or are thrown off their feet. Pure: no DOM, no three.js, no clock. Used for
// pedestrians (roam-combat.js pedDamage), police (npc-officers.js hit) and anyone else who fights. The
// falls themselves are impact-motion.js; blood and wounds are hit-effects.js.
import { WEAPONS } from './combat.js';

export const REACTION = Object.freeze({
  weak: 0.45, // of full health left: the next hit to the body or head drops them
  heavy: 0.6, // of full health in one hit throws anyone off their feet
  leg: 0.4, // of full health in the leg takes it from under them
  run: 2.4, // m/s: someone running who is hit in the leg goes down
  drop: 0.12, // of full health in the arm: what they hold falls
  again: 1.1, // s before a hit staggers the same person once more, so rapid fire cannot freeze them
  getUp: 0.94, // s to stand up again (people get up over the last part of the time on the ground)
});
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const BLUNT = new Set(['fist', 'bat', 'crowbar']);

/**
 * @param {{part?: string, damage: number, health: number, max: number, speed?: number, weapon?: string,
 *   heavy?: boolean, tough?: boolean, since?: number}} h health: left after the hit; max: when unhurt;
 *   speed: m/s they move at; heavy: a heavy blow (combat-melee.js); tough: heavy armour, only a big hit or a
 *   leg moves them; since: seconds since they last staggered
 * @returns {{act: 'down'|'fall'|'stagger'|'none', seconds: number, limp: number, drop: boolean, push: number}}
 *   down: out of the fight; fall: off their feet for `seconds`, then up; limp: 0..1 share of their pace lost;
 *   drop: they lose hold of their weapon; push: m/s they are carried along the blow
 */
export function reactionTo({ part = 'torso', damage, health, max, speed = 0, weapon = null, heavy = false, tough = false, since = Infinity }, out = {}) {
  const share = max > 0 && damage > 0 ? damage / max : 0, left = max > 0 ? health / max : 0, blunt = BLUNT.has(weapon);
  out.act = 'none'; out.seconds = 0; out.limp = 0; out.drop = false; out.push = 0;
  if (!(share > 0)) return out;
  out.push = clamp(0.7 + 2.2 * share, 0.7, 3.2);
  if (!(health > 0)) { out.act = 'down'; out.drop = true; return out; }
  const limb = part === 'arm' || part === 'legs';
  let fall;
  if (part === 'legs') {
    out.limp = blunt ? 0 : clamp(0.2 + share, 0.25, 0.65);
    fall = speed > REACTION.run || share >= REACTION.leg;
  } else if (part === 'arm') fall = false;
  else if (blunt) fall = heavy || left <= 0.5 || share >= REACTION.heavy;
  else fall = part === 'head' || share >= REACTION.heavy || left <= (tough ? 0.2 : REACTION.weak);
  out.drop = part === 'arm' && share >= REACTION.drop;
  if (fall) {
    out.act = 'fall';
    out.seconds = 1.9 + 2.2 * share + REACTION.getUp;
    out.drop ||= share >= REACTION.heavy;
  } else if (since >= REACTION.again && !(tough && !limb && share < 0.3)) {
    out.act = 'stagger';
    out.seconds = clamp(0.42 + 0.6 * share, 0.42, 0.85);
  }
  return out;
}

/** Is a blow with this weapon blunt (it bruises and knocks over rather than wounds)? */
export const isBlunt = (weapon) => BLUNT.has(weapon) && !!WEAPONS[weapon];

/**
 * Weapons knocked out of someone's hand or left by the fallen, lying where they landed until picked
 * up or `keep` seconds old. Only for the player whose game it is: nothing is sent to others.
 */
export class DroppedGuns {
  constructor({ most = 8, keep = 90 } = {}) { this.most = most; this.keep = keep; this.list = []; }

  /** @param {{x: number, y: number, z: number}} at feet of the one who held it @param {number[]} push m/s along the ground */
  add(weapon, at, push = [0, 0], turn = 0, rounds = 0) {
    if (!WEAPONS[weapon] || weapon === 'fist') return null;
    const g = { weapon, x: at.x, y: at.y + 1.05, z: at.z, ground: at.y, vx: push[0], vy: 1.4, vz: push[1], turn, spin: 5 + 3 * Math.abs(Math.sin(turn * 7)), roll: 0, rounds, age: 0, rest: false };
    this.list.push(g);
    if (this.list.length > this.most) this.list.shift();
    return g;
  }

  /** @param {(x: number, z: number) => number} [groundAt] */
  step(dt, groundAt = null) {
    if (!(dt > 0) || !this.list.length) return;
    let live = 0;
    for (const g of this.list) {
      g.age += dt;
      if (!g.rest) {
        g.vy -= 9.81 * dt;
        g.x += g.vx * dt; g.z += g.vz * dt; g.y += g.vy * dt;
        g.turn += g.spin * dt; g.roll = Math.min(Math.PI / 2, g.roll + 4 * dt);
        const floor = (groundAt?.(g.x, g.z) ?? g.ground) + 0.035;
        if (g.y <= floor) {
          g.y = floor;
          if (g.vy < -1.2) { g.vy *= -0.28; g.vx *= 0.5; g.vz *= 0.5; g.spin *= 0.4; }
          else { g.rest = true; g.roll = Math.PI / 2; }
        }
      }
      if (g.age < this.keep) this.list[live++] = g;
    }
    this.list.length = live;
  }

  /** The weapon lying within `r` of (x, z), taken, or null. A weapon still in the air is not. */
  take(x, z, r = 1.1) {
    const k = this.list.findIndex((g) => g.rest && Math.abs(g.x - x) < r && Math.abs(g.z - z) < r && Math.hypot(g.x - x, g.z - z) < r);
    return k < 0 ? null : this.list.splice(k, 1)[0];
  }
}
