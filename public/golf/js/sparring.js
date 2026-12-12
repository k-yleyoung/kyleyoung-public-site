// Bell Street is a points-only exhibition. Its clock and both scorecards are
// isolated from street simulation, player health, inventory and multiplayer.
export const RIVALS = [
  { name: 'Ellis', look: [4,1,1,10], title: 'Opener', note: 'A steady rhythm. Learn the timing against single shots.', cue: .72, pace: 1.15, reset: .93 },
  { name: 'Lane', look: [1,1,4,17], title: 'Challenger', note: 'Steps out of reach and doubles up. Watch for the second flash.', cue: .58, pace: 1.38, reset: .66 },
  { name: 'Reed', look: [3,1,1,5], title: 'Headliner', note: 'Changes tempo and catches repeated punches on the gloves.', cue: .48, pace: 1.66, reset: .47 },
];
export const TARGET = 12;
export const PARRY_WINDOW = .28;
const HALF_GAP = .534;
const ROUND = 45;
const LIMIT = 2.43;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const moves = {
  jab: { reach: 1.16, cost: 17, contact: .104, duration: .345, points: 1 },
  cross: { reach: 1.29, cost: 34, contact: .186, duration: .556, points: 2 },
};
const boxer = side => ({
  side, x: -.91 * side, speed: 0, push: 0, points: 0, energy: 100,
  move: null, age: 0, scored: false, guard: 0, stun: 0, recover: 0, counter: 0, recoil: 0,
});

export class Sparring {
  constructor(rival = 0) {
    this.rival = RIVALS[rival];
    this.level = rival;
    this.me = boxer(1);
    this.foe = boxer(-1);
    this.phase = 'ready';
    this.remaining = ROUND;
    this.time = this.clock = this.freeze = 0;
    this.plan = this.repeats = 0;
    this.lastJab = -Infinity;
    this.wait = .6;
    this.cue = null;
    this.events = [];
    this.parries = this.hits = this.attempts = this.combos = this.counters = 0;
  }
  get distance() { return this.foe.x - this.me.x; }
  get incoming() {
    if (this.cue) return this.cue.left + moves[this.cue.action].contact;
    if (this.foe.move && !this.foe.scored) return moves[this.foe.move].contact - this.foe.age;
    return null;
  }
  get result() {
    return this.me.points === this.foe.points ? 'Draw' : this.me.points > this.foe.points ? 'Win' : 'Loss';
  }
  start() {
    if (this.phase !== 'ready') return;
    this.phase = 'live';
    this.events.push('bell');
  }
  press(action) {
    if (this.phase !== 'live') return;
    if (action === 'guard') {
      this.guardTap = PARRY_WINDOW;
      this.buffer = null;
    } else if (Object.hasOwn(moves, action)) this.buffer = { action, until: this.time + .16 };
  }
  // Fixed substeps keep collision times consistent on a busy phone. Brief
  // contact holds affect both contenders equally, including their cue windows.
  step(dt, axis = 0, guard = false) {
    this.clock += dt;
    if (this.phase !== 'live') return;
    for (let left = Math.min(.15, dt); left > 0 && this.phase === 'live'; left -= 1/120) {
      const d = Math.min(left, 1/120);
      if (this.freeze > 0) { this.freeze -= d; continue; }
      this.update(d, clamp(axis,-1,1), guard);
    }
  }
  update(dt, axis, guard) {
    this.remaining = Math.max(0, this.remaining - dt);
    this.time += dt;
    const {me, foe} = this;
    for (const p of [me,foe]) {
      for (const key of ['stun','recoil','counter','recover']) p[key] = Math.max(0, p[key] - dt);
      if (p.move && p.age >= moves[p.move].duration) p.move = null;
      if (!p.move && !p.guard) p.energy = Math.min(100, p.energy + dt * 36);
    }
    const wantsGuard = guard || this.guardTap > 0;
    if (!guard) this.held = false;
    this.guardTap = Math.max(0, (this.guardTap || 0) - dt);
    if (wantsGuard && !me.move && !me.stun && !me.recover && !this.buffer) {
      if (!me.guard) me.timed = !this.held;
      me.guard += dt;
      me.energy -= dt * 21;
      if (me.energy <= 0) this.tired(me);
    } else if (me.guard) {
      me.guard = 0;
      // A new parry needs a fresh beat, without delaying a counter.
      me.recover = .16;
    }
    this.held = guard;
    if (this.buffer && this.buffer.until < this.time) this.buffer = null;
    if (this.buffer && !me.move && !me.stun) {
      const {action} = this.buffer;
      this.buffer = null;
      if (me.energy >= moves[action].cost) {
        this.attempts++;
        this.swing(me, action);
      } else this.flash('Catch your breath', 'rest');
    }
    const rivalDir = this.decide(dt);
    this.walk(me, axis * 2.24, dt);
    this.walk(foe, rivalDir * this.rival.pace, dt);
    if (this.distance < 2 * HALF_GAP) {
      const mid = clamp((me.x + foe.x) / 2, -LIMIT + HALF_GAP, LIMIT - HALF_GAP);
      me.x = mid - HALF_GAP;
      foe.x = mid + HALF_GAP;
    }
    for (const p of [me,foe]) {
      if (!p.move) continue;
      p.age += dt;
      if (!p.scored && p.age >= moves[p.move].contact) {
        p.scored = true;
        this.contact(p, p === me ? foe : me);
      }
    }
    if (!this.remaining || Math.max(me.points,foe.points) >= TARGET) {
      this.phase = 'done';
      this.events.push('bell');
    }
  }
  tired(p) {
    p.guard = p.energy = 0;
    p.recover = .54;
    this.flash('Catch your breath', 'rest');
  }
  flash(text, kind) {
    this.feedback = {text,kind,at:this.clock};
    this.events.push(kind);
  }
  walk(p, target, dt) {
    const factor = p.stun ? 0 : p.guard ? .5 : p.move ? .36 : 1;
    p.speed += (target * factor - p.speed) * (1 - Math.exp(-dt * 18));
    p.x = clamp(p.x + (p.speed + p.push) * dt, -LIMIT, LIMIT);
    p.push *= Math.exp(-dt * 12);
  }
  decide(dt) {
    const {foe,rival,level,distance} = this;
    if (foe.stun || foe.move) return 0;
    const read = this.readUntil > this.time;
    if (this.cue) {
      foe.guard = read ? foe.guard+dt : 0;
      this.cue.left -= dt;
      if (this.cue.left <= 0) {
        const {action, follow} = this.cue;
        this.cue = null;
        this.swing(foe,action);
        this.wait = follow ? .04 : rival.reset;
        this.follow = follow;
      }
      return distance > 1.08 && this.cue?.left > .18 ? -.9 : 0;
    }
    this.wait -= dt;
    if (this.wait <= 0 && distance < 1.42) {
      foe.guard = read ? dt : 0;
      const combo = !this.follow && level && this.plan % 3 === 1;
      const action = this.follow || this.plan % 3 === 2 ? 'cross' : 'jab';
      const duration = this.follow ? .325 : rival.cue + (this.plan % 3) * level * .073;
      this.cue = {left: duration, duration, action, follow: combo};
      this.follow = false;
      this.plan++;
      return 0;
    }
    const cover = !this.follow && !this.me.counter && this.wait > .16 && distance < 1.6;
    foe.guard = read || cover ? dt + foe.guard : 0;
    if (level && this.wait > .26 && !this.me.counter && distance < 1.43) return .9;
    return distance > 1.11 ? -1 : 0;
  }
  swing(p, action) {
    p.move = action;
    p.age = p.guard = 0;
    p.scored = false;
    p.bonus = p.counter > 0;
    p.counter = 0;
    if (p === this.me) {
      p.energy -= moves[action].cost;
      this.repeats = action === this.lastAction && this.time-this.lastSwing < 2.5 ? this.repeats+1 : 1;
      this.lastAction = action;
      this.lastSwing = this.time;
      // Later rivals recognize a repeating rhythm and cover early. A clean
      // parry always gives a free reply, regardless of the previous choice.
      const read = !p.bonus && this.level && this.repeats > 3-this.level;
      if (read && !this.foe.move && !this.foe.stun) this.readUntil = this.time + moves[action].contact + .03;
    }
    if (this.distance > 1.1) p.push = p.side * (action === 'jab' ? .95 : 1.95);
    this.events.push('swing');
  }
  contact(p, other) {
    const move = moves[p.move];
    const player = p === this.me;
    if (this.distance > move.reach) {
      if (!player) other.counter = .52;
      this.flash(player ? 'Step closer' : 'Evaded', 'miss');
      return;
    }
    if (other.guard) {
      if (!player && other.timed && other.guard <= PARRY_WINDOW) {
        other.energy = Math.min(100, other.energy + 18);
        other.counter = .81;
        p.stun = .64;
        p.move = null;
        this.follow = false;
        this.wait = .42;
        this.parries++;
        this.freeze = .078;
        this.flash('Parry!', 'parry');
      } else {
        other.push = -other.side * 1.55;
        if (!player) other.energy -= 16;
        this.flash(player ? this.readUntil > this.time ? 'Mix it up' : 'Covered' : 'Blocked', 'block');
        if (other.energy <= 0) this.tired(other);
      }
      return;
    }
    const combo = player && this.lastJab > this.time - .89 && p.move === 'cross';
    const score = move.points + Number(p.bonus || combo);
    p.points += score;
    if (player) {
      this.hits++;
      if (p.bonus) this.counters++;
      if (combo) this.combos++;
      this.lastJab = p.move === 'jab' ? this.time : -Infinity;
      this.cue = null;
      this.follow = false;
      // A jab creates one opening for a quick follow-up before cover returns.
      this.wait = this.rival.reset;
    } else this.lastJab = -Infinity;
    other.move = null;
    other.stun = combo || p.move === 'cross' ? .365 : player ? .54 - this.level * .045 : .195;
    other.recoil = .31;
    other.push = -other.side * (p.move === 'cross' ? 5.1 : 1.62);
    this.freeze = score > 1 ? .065 : .041;
    const label = p.bonus ? 'Counter' : combo ? 'One-two' : p.move === 'jab' ? 'Jab' : 'Cross';
    this.flash((player ? label : this.rival.name) + ' +' + score, player ? 'hit' : 'reply');
  }
}
