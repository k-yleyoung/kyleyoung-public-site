// Close combat and throwing, pure (no DOM, no three.js, no clock): the fists' combination (jab,
// cross, hook), how long each melee swing or throw takes and when it lands, and the body poses
// for them as people.js `ringPose` adjustments (angles in radians on its shared pose object:
// armL/armR [forward lift, roll], elbowL/elbowR, torsoRx/torsoRy, headRx/headRy).
import { WEAPONS } from './combat.js';

const sat = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x) => { const t = sat(x); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;

/**
 * The fists: a press within `window` seconds of the last blow continues the combination, which
 * runs jab (lead hand), cross (rear hand), hook (lead hand) and starts over. Later blows hit harder.
 */
export const COMBO = Object.freeze({
  window: 0.62,
  blows: Object.freeze([
    Object.freeze({ name: 'jab', left: true, power: 0.85 }),
    Object.freeze({ name: 'cross', left: false, power: 1.2 }),
    Object.freeze({ name: 'hook', left: true, power: 1.7 }),
  ]),
});

/** The hardest combination blow, times a light one; what another player's game accepts at most. */
export const HARDEST_BLOW = Math.max(...COMBO.blows.map((b) => b.power));

/** Seconds and the landing fraction of each blow of the fists (impact-motion.js punchPose reaches out at the same moment). */
export const FIST_BLOWS = Object.freeze({
  jab: Object.freeze({ length: 0.3, strike: 0.2 }),
  cross: Object.freeze({ length: 0.34, strike: 0.23 }),
  hook: Object.freeze({ length: 0.42, strike: 0.27 }),
  haymaker: Object.freeze({ length: 0.66, strike: 0.5 }),
});

/**
 * Fighting hand to hand: a tap throws a light blow at once; holding the button follows it with a heavy
 * one; holding aim blocks. A block raised just before a blow lands (`parry`), or a dodge, opens the
 * attacker to a counter for a moment.
 */
export const MELEE = Object.freeze({
  hold: 0.26, // s the button is held before the heavy blow winds up
  early: 0.18, // s a press before the hands are ready still counts
  heavy: 2.3, // times a light blow's damage with the fists; other weapons hit harder to begin with
  heavyArmed: 1.6,
  counter: 2.2, counterArmed: 1.5, counterFor: 0.95, // s after a parry or a dodge
  parry: 0.22, // s after raising a block
  front: 1.2, // rad either side of the guard that it covers
  blocked: 0.18, blockedHeavy: 0.55, // share of the damage that comes through a block
  behind: 0.95, takedownReach: 1.45, takedownLength: 1.05, takedownStrike: 0.72,
  outCold: 40, // s someone taken down lies there
  reachIn: 1.15, // m beyond a weapon's reach that a step in closes
});

/**
 * One blow: how long, when it lands, how hard, and how soon another can follow.
 * @param {string} weapon @param {'light'|'heavy'|'counter'|'takedown'} kind
 * @param {{index: number, at: number}} combo the fists' combination (nextBlow) @param {number} time s
 */
export function blowFor(weapon, kind, combo, time) {
  const w = WEAPONS[weapon], fist = weapon === 'fist', gap = 1 / (w?.rate || 1);
  if (kind === 'takedown') return { kind, name: 'takedown', left: false, power: 0, length: MELEE.takedownLength, strike: MELEE.takedownStrike, gap: MELEE.takedownLength + 0.1 };
  if (fist) {
    if (kind === 'heavy') { combo.index = -1; combo.at = -Infinity; return { kind, name: 'haymaker', left: false, power: MELEE.heavy, ...FIST_BLOWS.haymaker, gap: 0.8 }; }
    if (kind === 'counter') { combo.index = 1; combo.at = time; return { kind, name: 'cross', left: false, power: MELEE.counter, ...FIST_BLOWS.cross, gap: 0.42 }; }
    const b = nextBlow(combo, time);
    return { kind, name: b.name, left: b.left, power: b.power, ...FIST_BLOWS[b.name], gap: b.name === 'hook' ? gap * 1.2 : gap * 0.85 };
  }
  const s = SWINGS[weapon];
  if (!s) return null;
  if (kind === 'heavy') return { kind, name: 'heavy', left: false, power: MELEE.heavyArmed, length: s.length * 1.4, strike: 0.54, gap: s.length * 1.4 + 0.1 };
  if (kind === 'counter') return { kind, name: 'counter', left: false, power: MELEE.counterArmed, length: s.length * 0.85, strike: s.strike * 0.85, gap };
  return { kind, name: 'light', left: false, power: 1, length: s.length, strike: s.strike, gap };
}

/** Seconds and landing fraction of a heavy blow with this weapon, as others see it thrown (blowFor's own numbers). */
export const heavyMotion = (weapon) => blowFor(weapon, 'heavy', { index: -1, at: -Infinity }, 0);

/** The attack button as blows: a tap is a light one at once, a hold winds up a heavy one after it. */
export class BlowInput {
  constructor() { this.clear(); }

  clear() { this.held = 0; this.early = 0; }

  /** @returns {'light'|'heavy'|null} ready: the last blow is far enough through for the next */
  step(dt, { pressed = false, held = false, ready = true } = {}) {
    if (pressed) { this.early = MELEE.early; this.held = 0; }
    else this.early = Math.max(0, this.early - dt);
    if (held) this.held += dt; else this.held = 0;
    if (!ready) return null;
    if (this.early > 0) { this.early = 0; return 'light'; }
    if (this.held >= MELEE.hold) { this.held = 0; return 'heavy'; }
    return null;
  }
}

const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * What a blow does to someone who may be blocking or rolling away.
 * @param {{amount: number, guard?: number|null, since?: number, from?: number, dodging?: boolean, heavy?: boolean}} h
 *   guard: heading they block toward, or null; since: seconds since they raised it; from: heading to the attacker
 * @returns {{amount: number, how: 'hit'|'block'|'parry'|'dodge'}}
 */
export function defendBlow({ amount, guard = null, since = Infinity, from = 0, dodging = false, heavy = false }) {
  if (dodging) return { amount: 0, how: 'dodge' };
  if (guard === null || Math.abs(turn(from - guard)) > MELEE.front) return { amount, how: 'hit' };
  if (since <= MELEE.parry) return { amount: 0, how: 'parry' };
  return { amount: amount * (heavy ? MELEE.blockedHeavy : MELEE.blocked), how: 'block' };
}

/** Can someone be taken down from behind: close, facing away, and not aware of the attacker? */
export function canTakeDown(me, foe, aware) {
  if (aware) return false;
  const dx = foe.x - me.x, dz = foe.z - me.z, d = Math.hypot(dx, dz);
  return d > 0.15 && d <= MELEE.takedownReach && Math.abs((foe.y ?? me.y ?? 0) - (me.y ?? 0)) < 1 && Math.abs(turn(foe.heading - Math.atan2(dx, -dz))) < MELEE.behind;
}

/** Which of `foes` ({x, z}) a blow thrown along `yaw` turns to: near and close to the line first; null for none. */
export function foeInReach(me, yaw, foes, reach) {
  const fx = Math.sin(yaw), fz = -Math.cos(yaw);
  let best = null, score = Infinity;
  for (const q of foes) {
    const dx = q.x - me.x, dz = q.z - me.z, d = Math.hypot(dx, dz);
    if (d < 0.2 || d > reach) continue;
    const c = (dx * fx + dz * fz) / d;
    if (c < 0.34) continue; // about 70 degrees either side
    const s = d + 1.6 * (1 - c);
    if (s < score) { score = s; best = q; }
  }
  return best;
}

/** Advance the combination for a blow thrown at `time` (seconds); mutates and returns the blow. */
export function nextBlow(state, time) {
  const cont = Number.isFinite(state.at) && time - state.at <= COMBO.window;
  state.index = cont ? (state.index + 1) % COMBO.blows.length : 0;
  state.at = time;
  return COMBO.blows[state.index];
}

/**
 * Swings and throws: `length` seconds for the whole motion, `strike` the fraction of it at which
 * the blow lands (or the grenade leaves the hand).
 */
export const SWINGS = Object.freeze({
  bat: Object.freeze({ length: 0.78, strike: 0.42 }),
  crowbar: Object.freeze({ length: 0.7, strike: 0.45 }),
  knife: Object.freeze({ length: 0.42, strike: 0.38 }),
  throw: Object.freeze({ length: 0.9, strike: 0.48 }),
});

/** The motion for a weapon: a melee weapon's swing, a grenade's throw, or null (fists use punches). */
export function swingFor(weapon) {
  const w = WEAPONS[weapon];
  if (!w || weapon === 'fist') return null;
  return w.thrown ? SWINGS.throw : SWINGS[weapon] ?? null;
}

/**
 * How a carried melee weapon or grenade sits when not swinging: the right forearm brought up a
 * little so the item is held out ahead of the hip (a grenade at the chest, ready).
 */
export function carryPose(p, weapon) {
  const w = WEAPONS[weapon];
  if (!w) return;
  if (w.thrown) {
    p.armR[0] = 0.55; p.armR[1] = -0.18; p.elbowR = 1.5;
  } else if (weapon === 'bat' || weapon === 'crowbar') {
    // Resting back on the right shoulder.
    p.armR[0] = 0.32; p.armR[1] = 0.12; p.elbowR = 2.15;
  } else {
    p.armR[0] = 0.4; p.armR[1] = -0.05; p.elbowR = 0.85;
  }
}

/** Both hands up with a weapon held across the body (the fists' own guard is people.js `guard`). */
export function blockPose(p, weapon, k) {
  if (!(k > 0)) return;
  const long = weapon === 'bat' || weapon === 'crowbar';
  p.armR[0] = mix(p.armR[0], long ? 1.2 : 0.95, k); p.armR[1] = mix(p.armR[1], long ? -0.35 : -0.25, k); p.elbowR = mix(p.elbowR, long ? 1.5 : 1.6, k);
  p.armL[0] = mix(p.armL[0], 1.05, k); p.armL[1] = mix(p.armL[1], 0.3, k); p.elbowL = mix(p.elbowL, 1.7, k);
}

/** Taking someone down from behind: an arm round them, held, then let down. */
export function takedownPose(p, t) {
  if (!(t >= 0) || t >= 1) return;
  const on = smooth(t / 0.14) * (1 - smooth((t - 0.84) / 0.16)), down = smooth((t - 0.6) / 0.24);
  p.armR[0] = mix(p.armR[0], mix(1.5, 0.75, down), on); p.armR[1] = mix(p.armR[1], -0.5, on); p.elbowR = mix(p.elbowR, mix(1.75, 0.7, down), on);
  p.armL[0] = mix(p.armL[0], mix(1.3, 0.7, down), on); p.armL[1] = mix(p.armL[1], 0.42, on); p.elbowL = mix(p.elbowL, mix(1.6, 0.7, down), on);
  p.bodyY -= 0.12 * down * on;
}

/**
 * How far through a punch the arm is drawn (impact-motion.js punchPose reaches full stretch at about a
 * quarter): the heavy blow holds its wind-up, the others run straight through.
 */
export function punchPhase(name, t) {
  if (name !== 'haymaker' || !(t >= 0) || t >= 1) return t;
  const k = FIST_BLOWS.haymaker.strike;
  return t < k * 0.72 ? 0.08 * smooth(t / (k * 0.3)) : t < k ? mix(0.08, 0.26, (t - k * 0.72) / (k * 0.28)) : mix(0.26, 1, (t - k) / (1 - k));
}

/**
 * A swing, stab or throw at `t` (0..1 through SWINGS[...].length): the wind-up, the blow at the
 * `strike` fraction (its own by default), then the follow-through and recovery. Applied over whatever pose is there.
 */
export function swingPose(p, weapon, t, strike = null) {
  const w = WEAPONS[weapon];
  if (!w || !(t >= 0) || t >= 1) return;
  const s = swingFor(weapon);
  if (!s) return;
  const k = strike ?? s.strike;
  const wind = smooth(t / (k * 0.75)); // into the wind-up
  const hit = smooth((t - k * 0.75) / (k * 0.25 + 0.06)); // the blow
  const back = smooth((t - k) / (1 - k)); // recovery
  const on = 1 - back;
  if (w.thrown) {
    // Overarm: arm cocked back high, the off hand pointing at the target, then the release.
    p.torsoRy += mix(-0.5 * wind, 0.4, hit) * on;
    p.torsoRx += mix(-0.08 * wind, 0.22, hit) * on;
    p.armR[0] = mix(p.armR[0], mix(2.6, 1.0, hit), on);
    p.armR[1] = mix(p.armR[1], mix(0.55, -0.1, hit), on);
    p.elbowR = mix(p.elbowR, mix(1.9, 0.25, hit), on);
    p.armL[0] = mix(p.armL[0], mix(1.35, 0.3, hit), on);
    p.elbowL = mix(p.elbowL, 0.4, on);
    return;
  }
  if (weapon === 'knife') {
    // A short, fast thrust from the hip.
    const ext = smooth(t / k) * (1 - smooth((t - k) / (1 - k)));
    p.torsoRy += 0.34 * ext;
    p.torsoRx -= 0.16 * ext;
    p.headRy -= 0.24 * ext;
    p.armR[0] = mix(p.armR[0], 0.5 + 1.05 * ext, on);
    p.armR[1] = mix(p.armR[1], -0.22 * ext, on);
    p.elbowR = mix(p.elbowR, 1.6 * (1 - ext), on);
    p.armL[0] = mix(p.armL[0], 0.82, on * 0.85);
    p.elbowL = mix(p.elbowL, 1.75, on * 0.85);
    return;
  }
  if (weapon === 'crowbar') {
    // Raised high, brought down diagonally across the body; at the blow the forearm hangs and the
    // bar (square to the fist) points forward and down.
    p.torsoRy += mix(-0.35 * wind, 0.38, hit) * on;
    p.torsoRx += mix(-0.14 * wind, 0.32, hit) * on;
    p.headRx += 0.12 * hit * on;
    p.armR[0] = mix(p.armR[0], mix(2.75, 0.45, hit), on);
    p.armR[1] = mix(p.armR[1], mix(0.35, -0.4, hit), on);
    p.elbowR = mix(p.elbowR, mix(1.5, 0.15, hit), on);
    p.armL[0] = mix(p.armL[0], 0.88, on);
    p.elbowL = mix(p.elbowL, 1.35, on);
    return;
  }
  // The bat: both hands, taken back over the right shoulder and swung level across: at the blow the
  // arms are low and the bat (square to the fists) points straight out ahead at hip height.
  p.torsoRy += mix(-0.78 * wind, 0.88, hit) * on;
  p.torsoRx += 0.12 * hit * on;
  p.headRy -= mix(-0.55 * wind, 0.65, hit) * on;
  p.armR[0] = mix(p.armR[0], mix(1.6, 0.45, hit), on);
  p.armR[1] = mix(p.armR[1], mix(0.75, -0.5, hit), on);
  p.elbowR = mix(p.elbowR, mix(1.7, 0.3, hit), on);
  p.armL[0] = mix(p.armL[0], mix(1.45, 0.55, hit), on);
  p.armL[1] = mix(p.armL[1], mix(-0.85, 0.45, hit), on);
  p.elbowL = mix(p.elbowL, mix(1.3, 0.6, hit), on);
}
