// The player's own hands in a fight: fists, bat, bar and knife. Light and heavy blows that land when the
// arm gets there, a block, a parry or a dodge that opens a counter, and a takedown from behind. The rules
// are combat-melee.js; combat-arms.js owns one of these and draws the swing; what a blow does to whoever
// it strikes is roam.js applyMyHit, as for bullets. Indoors interior-fray.js resolves the blow when
// `landed` changes. `roam.fightFace` (a heading, or null) while blocking or swinging: foot-moves.js faces
// that way, walks, and turns a jump with a direction into a roll.
import { WEAPONS, canDamage, fire } from './combat.js';
import * as cmb from './roam-combat.js';
import { staring } from './peds.js';
import { BlowInput, HARDEST_BLOW, MELEE, blowFor, canTakeDown, defendBlow, foeInReach, punchPhase } from './combat-melee.js';

const headingTo = (from, to) => Math.atan2(to.x - from.x, from.z - to.z);

export class Brawl {
  constructor(roam, arms) {
    this.roam = roam;
    this.arms = arms;
    this.input = new BlowInput();
    this.combo = { index: -1, at: -Infinity };
    this.guard = null; // {yaw} while blocking
    this.guardAt = -Infinity;
    this.last = null; // {how: 'hit'|'block'|'parry'|'dodge', at} of the last blow thrown at the player
    this.guardK = 0; // 0..1, how far the block is up
    this.openUntil = -Infinity; // a counter is on until then
    this.landed = null; // indoors: {at, weapon, power, heavy} of the last blow that arrived
  }

  /** Is a melee weapon (fists included) in hand, somewhere it can be used? */
  armed() {
    const r = this.roam, l = r.loadout, m = r.player.mode;
    return !!WEAPONS[l.weapon]?.melee && !l.holstered && (m === 'foot' || m === 'interior');
  }

  /**
   * Every step before the trigger. True when the hands are used this way, so the trigger is not.
   * @param {object} i intent @param {number} dt @param {boolean} blocked no fighting here
   */
  step(i, dt, blocked) {
    const r = this.roam, l = r.loadout, a = r.avatar, on = !blocked && this.armed() && !a.swimming && !a.climb;
    let s = this.arms.swing;
    if (s && a.dodge && !s.struck && WEAPONS[s.weapon]?.melee) { s = this.arms.swing = null; l.cooldown = 0; } // rolling away drops the blow
    const busy = !!s && WEAPONS[s.weapon]?.melee && !s.struck, foot = r.player.mode === 'foot';
    const block = on && !!(i.aim || r.holdAim) && !busy;
    if (block && !this.guard) this.guardAt = r.time;
    if (block) {
      const foe = foot ? foeInReach(a, r.cam.yaw, this.foes(), 4.5) : null;
      this.guard = this._guard ??= { yaw: 0 };
      this.guard.yaw = foe ? headingTo(a, foe) : foot ? r.cam.yaw : a.heading;
    } else this.guard = null;
    r.fightFace = !foot ? null : this.guard ? this.guard.yaw : busy ? s.heading : null;
    this.guardK += ((block ? 1 : 0) - this.guardK) * (1 - Math.exp(-dt * 26));
    if (this.guardK < 0.01) this.guardK = 0;
    if (!on) { this.input.clear(); return false; }
    const kind = this.input.step(dt, { pressed: i.firePressed, held: i.fire, ready: !busy && l.cooldown <= 0 && !a.dodge && !a.knocked });
    if (kind) this.start(kind);
    return true;
  }

  /** Everyone a blow could turn to: people, officers on foot and other players. Never a child. */
  foes() {
    const r = this.roam, out = this._foes ??= [];
    out.length = 0;
    const x = r.avatar.x, z = r.avatar.z, near = (q) => Math.abs(q.x - x) < 5 && Math.abs(q.z - z) < 5;
    for (const q of r.systems?.peds?.peds ?? []) if (!q.child && q.state !== 'gone' && q.state !== 'down' && near(q)) out.push(q);
    for (const o of r.policeCrews?.officers ?? []) if (!o.down && !(o.fell > 0) && near(o)) out.push(o);
    for (const t of r.remoteTargets ?? []) if (t.kind === 'player' && !t.protected && near(t)) out.push(t);
    return out;
  }

  /** Has this person noticed the player? Someone who has cannot be taken down from behind. */
  aware(q) {
    if (typeof q.id === 'string') return !q.id.startsWith('officer:') || !!q.drawn || q.role === 'chase' || q.role === 'arrest';
    return (!!q._react && !staring(q)) || !!q._wary || q.state === 'flee' || !!this.roam.foes?.has(q.id);
  }

  /** Would a blow thrown now be a takedown? The touch button says so. */
  canTakeDown() {
    const r = this.roam, a = r.avatar;
    if (r.player.mode !== 'foot' || r.systems?.authority !== 'host' || !this.armed()) return false;
    const q = foeInReach(a, r.cam.yaw, this.foes(), MELEE.takedownReach);
    return !!q && canTakeDown(a, q, this.aware(q)) && canDamage(r.world, q);
  }

  /** Throw a blow now. `dir` forces its direction (scripts). */
  start(kind, { dir = null } = {}) {
    const r = this.roam, p = r.player, l = r.loadout, a = r.avatar, id = l.weapon, w = WEAPONS[id], indoors = p.mode === 'interior';
    const yaw = dir ? Math.atan2(dir[0], -dir[2]) : indoors ? a.heading : r.cam.yaw;
    const foe = dir || indoors ? null : foeInReach(a, yaw, this.foes(), w.range + MELEE.reachIn);
    const heading = foe ? headingTo(a, foe) : yaw;
    const own = r.systems?.authority === 'host' && foe && !(r.remoteTargets ?? []).some((t) => t.id === foe.id);
    if (own && canTakeDown(a, foe, this.aware(foe)) && canDamage(r.world, foe)) kind = 'takedown';
    else if (kind === 'light' && r.time < this.openUntil) kind = 'counter';
    if (kind === 'counter') this.openUntil = -Infinity;
    const b = blowFor(id, kind, this.combo, r.time);
    if (!b) return null;
    a.heading = p.heading = heading;
    l.cooldown = b.gap;
    if (kind === 'heavy') r.duel?.windUp(); // other players see it coming
    this.arms.swing = { weapon: id, at: r.time, length: b.length, strike: b.strike, struck: false, dir, heading, kind, name: b.name, left: b.left, power: b.power, foe: foe?.id ?? null };
    if (id === 'fist') {
      if (r.time - r.punchAt > 1.25) r.guardAt = r.time;
      r.leftHand = b.left;
      r.punchAt = r.time;
    }
    // Step in so that the blow reaches: no slide past them, none when they are already close.
    if (p.mode === 'foot' && a.onGround && kind !== 'takedown') {
      const want = foe ? Math.min(MELEE.reachIn, Math.max(0, Math.hypot(foe.x - a.x, foe.z - a.z) - w.range * 0.72)) : 0.12;
      const v = Math.min(kind === 'heavy' ? 4.6 : 5.2, (want / Math.max(0.05, b.length * b.strike)) * 1.25);
      a.vx += Math.sin(heading) * v;
      a.vz -= Math.cos(heading) * v;
    }
    return { hits: [], origin: [a.x, a.y + 1.2, a.z], dir: [Math.sin(heading), 0, -Math.cos(heading)] };
  }

  /** While a takedown holds someone, they stand where the arms are. */
  hold(s) {
    if (s.kind !== 'takedown' || s.struck) return;
    const r = this.roam, a = r.avatar, q = this.foes().find((o) => o.id === s.foe);
    if (!q) return;
    const h = a.heading, x = a.x + Math.sin(h) * 0.42, z = a.z - Math.cos(h) * 0.42;
    a.vx *= 0.5; a.vz *= 0.5;
    if (typeof q.id === 'string') { q.x = x; q.z = z; q.heading = h; q.reel = q.reelFor = 0.3; }
    else r.systems.peds.restrain(q.id, x, z, h);
  }

  /** The moment a blow arrives (combat-arms.js step). */
  strike(s) {
    const r = this.roam, p = r.player, a = r.avatar, w = WEAPONS[s.weapon], heavy = s.kind === 'heavy' || s.kind === 'counter';
    if (p.mode === 'interior') { this.landed = { at: r.time, weapon: s.weapon, power: s.power, heavy }; r.sfx?.('swing'); return; }
    if (p.mode !== 'foot' || a.knocked) return;
    if (s.kind === 'takedown') { this.takeDown(s); return; }
    // Follow the one it was aimed at if they moved a little.
    const foe = s.foe == null ? null : this.foes().find((o) => o.id === s.foe);
    if (foe) { const to = headingTo(a, foe), off = Math.atan2(Math.sin(to - a.heading), Math.cos(to - a.heading)); a.heading = p.heading = a.heading + Math.max(-0.5, Math.min(0.5, off)); }
    const origin = [a.x, a.y + 1.25, a.z], dir = [Math.sin(a.heading), 0, -Math.cos(a.heading)];
    const shooter = { x: p.x, z: p.z, protected: p.protected || p.mode === 'golf', interior: null };
    const raw = fire(s.weapon, origin, dir, r.world, r.shotTargetsFor(origin, w.range + 1), r.rng, { shooter, power: s.power });
    // Another player's game accepts no more than this (roam-combat.js acceptRemoteHit).
    for (const h of raw) if (h.kind === 'player' && !String(h.id).startsWith('officer:')) h.damage = Math.min(h.damage, w.damage * (s.weapon === 'fist' ? HARDEST_BLOW : 1));
    const hits = cmb.groupHits(raw);
    r.emit('fire', { weapon: s.weapon, origin, dir, hits, t: r.time });
    r.combatFx?.blow(s.weapon, hits[0]?.point ?? origin, hits.length > 0, r.time, heavy);
    if (s.weapon === 'fist') r.sfx?.(hits.length ? 'punch' : 'swing');
    for (const h of hits) r.applyMyHit(h, origin, s.weapon, { heavy });
    if (!hits.length && s.weapon !== 'fist') this.arms.meleeWorld(s.weapon, origin, dir);
  }

  /** Out cold, quietly: no blood, and only those who see it raise the alarm. */
  takeDown(s) {
    const r = this.roam, a = r.avatar, q = this.foes().find((o) => o.id === s.foe);
    if (!q || Math.hypot(q.x - a.x, q.z - a.z) > MELEE.takedownReach + 0.4) return;
    r.combatFx?.blow('fist', [q.x, a.y + 1, q.z], true, r.time);
    r.hud?.hitMarker?.(true, 'torso');
    if (typeof q.id === 'string') { r.chase?._onHit({ kind: 'player', id: q.id, damage: 1000, weapon: 'fist', part: 'torso', from: [a.x, a.y + 1.2, a.z], point: [q.x, a.y + 1.2, q.z] }); return; }
    r.systems.peds.hit(q.id, { from: [a.x, a.z], force: 0.4 });
    q.downFor = MELEE.outCold;
    r.reportHeat('hitPed');
  }

  /**
   * A blow someone lands on the player: what the block, a parry or a roll leaves of it.
   * @param {number} amount @param {number[]|null} from where they stand
   */
  defend(amount, from, heavy = false) {
    const r = this.roam, a = r.avatar;
    if (!(amount > 0)) return amount;
    const p = r.player, facing = this.guard?.yaw ?? null; // `from` is in the street's frame, indoors too (roam.js receiveIndoorHit)
    const d = defendBlow({ amount, guard: facing, since: r.time - this.guardAt, from: from ? Math.atan2(from[0] - p.x, p.z - from[2]) : facing ?? 0, dodging: !!a.dodge, heavy });
    if (d.how === 'parry' || d.how === 'dodge') this.openUntil = r.time + MELEE.counterFor;
    if (d.how === 'block' || d.how === 'parry') r.combatFx?.audio?.effect(r.loadout.weapon === 'crowbar' ? 'clang' : 'thud', 0, d.how === 'parry' ? 0.7 : 0.45);
    this.last = { how: d.how, at: r.time };
    if (d.how === 'parry') r.duel?.turnedAside(from);
    // Turned aside: whoever swung is caught off balance (only the host moves the people).
    if (d.how === 'parry' && from && r.player.mode === 'foot' && r.systems?.authority === 'host') {
      const q = foeInReach(p, facing, this.foes().filter((o) => typeof o.id === 'number'), 2.6);
      if (q) r.systems.peds.hit(q.id, { from: [p.x, p.z], force: 0.2, stagger: true });
    }
    return d.amount;
  }

  /** A blow of mine was turned aside by another player at [x, z]: no blow for a moment, and a step back. */
  offBalance(seconds, from) {
    const r = this.roam, a = r.avatar, l = r.loadout;
    if (this.arms.swing && WEAPONS[this.arms.swing.weapon]?.melee) this.arms.swing = null;
    this.input.clear();
    this.openUntil = -Infinity;
    l.cooldown = Math.max(l.cooldown, seconds);
    const d = Math.hypot(a.x - from[0], a.z - from[1]) || 1, x = (a.x - from[0]) / d, z = (a.z - from[1]) / d;
    a.vx += x * 1.8; a.vz += z * 1.8;
    r.hurtMotion = { vx: x * 2, vz: z * 2 };
    r.combatFx?.audio?.effect('thud', 0, 0.7);
  }

  /** Did the block, a parry or a roll meet the blow that just came in? Then it leaves no mark. */
  warded() { return this.last?.at === this.roam.time && this.last.how !== 'hit'; }

  /** How far through the fists' blow the arm is drawn (impact-motion.js punchPose), 1 when none is under way. */
  punch() {
    const s = this.arms.swing;
    return s?.weapon === 'fist' && s.kind !== 'takedown' ? punchPhase(s.name, (this.roam.time - s.at) / s.length) : 1;
  }

  /** The name of that blow. */
  get blow() { return this.arms.swing?.name ?? null; }

  /** Is a fist fight on? A touch screen then shows its Block button. */
  fighting() {
    const r = this.roam, t = Math.max(r.punchAt, this.last?.at ?? -Infinity);
    return !!this.guard || r.time - t < 6;
  }
}
