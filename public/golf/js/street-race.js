// A street race between players on one of the city's time-trial circuits (circuit-route.js). The one who starts it
// invites everybody whose game knows races; whoever joins is put on the grid with the car they were driving, or a
// parked one lent for the race. Each game times its own car with the same CircuitTrial as a trial driven alone
// and tells the others each gate and the finish; places come from that. Nothing is staked, so nothing is refereed.
import { SURFACE } from './config.js';
import { circuitVehicle } from './circuit.js';
import { roadVehicleKind } from './circuit-replay.js';
import { RACE_MAX } from './together-wire.js';

const OFFER = 45; // s an invitation stands
const LOBBY = 90; // s the starter may wait for others
const COUNT = 8; // s from 'go' to GO
const SEAT_WAIT = 450; // ms
const TRIES = 3; // cars
const LENT_REACH = 420; // m
const CLOSE = 90; // s after the first finish before the rest count as out
const RANK_EVERY = 0.25;
const RESULTS = 30; // s the final result stays up

/** Places on the road behind the start line, nearest first, for up to `n` cars: [x, z] each. */
export function gridSlots(world, env, gate, n) {
  const out = [], sides = gate.halfWidth > 3 ? [-1.5, 1.5] : [0];
  for (let d = 7; d <= 80 && out.length < n; d += 1) {
    for (const side of sides) {
      const x = gate.pos[0] - gate.forward[0] * d + gate.right[0] * side, z = gate.pos[1] - gate.forward[1] * d + gate.right[1] * side;
      if (world.streetSurfaceAt(x, z) !== SURFACE.ROAD || env.blocked(x, z, 1)) continue;
      if (out.some(([a, b]) => Math.hypot(a - x, b - z) < (sides.length > 1 ? 2.9 : 7) || (Math.abs((a - x) * gate.right[0] + (b - z) * gate.right[1]) < 2 && Math.hypot(a - x, b - z) < 7))) continue;
      out.push([x, z]);
      if (out.length === n) break;
    }
  }
  return out;
}

/** Racers in order: finished by time, then by gates passed and how near the next one is; those out come last. */
export function standings(racers) {
  return [...racers].sort((a, b) => Number(a.out) - Number(b.out)
    || (a.time ?? Infinity) - (b.time ?? Infinity) || b.gate - a.gate || a.left - b.left || a.slot - b.slot);
}

export class StreetRace {
  constructor(together) {
    this.t = together;
    this.r = together.roam;
    this.allow = true;
    this.state = null;
    this.serial = 0;
    this.order = [];
    this.rankAt = 0;
  }

  get plans() { return [...(this.r.circuits?.values() ?? [])].map((run) => run.plan); }
  get phase() { return this.state?.phase ?? null; }
  get host() { return !!this.state && this.state.host === this.r.net.me; }
  get racing() { return this.phase === 'count' || this.phase === 'run'; }
  /** How many others could be asked. */
  get others() {
    let n = 0;
    for (const r of this.r.net.remote.values()) if (r.connected && this.t.peer(r.id) && !this.t.blocked(r)) n++;
    return n;
  }

  changed() { this.r.net.changed(); }

  /** Why the player cannot race right now, or ''. */
  block() {
    const r = this.r, p = r.player;
    if (p.mode !== 'foot' && p.mode !== 'vehicle') return 'Head outside to race.';
    if (r.teeFavor?.active || r.town?.state.active || r.town?.heist?.run || r.streetJobs?.active) return 'Finish or end your current job first.';
    if (r.circuit?.active) return 'Finish your time trial first.';
    if (r.heatState?.level) return 'Lose the police before you race.';
    if (r.flight?.active || r.boat?.active || r.phone?.cab?.active || r.trains?.active) return 'Get back on the road to race.';
    return '';
  }

  #open(phase, id, plan, host, until, again = false) {
    this.state = { phase, id, plan, host, until, again, racers: new Map(), goAt: 0, count: null, gate: 0, firstAt: null, mine: null };
    this.order = [];
    this.changed();
  }

  #racer(id, slot = 99) {
    const r = this.r.net.remote.get(id), me = id === this.r.net.me;
    return { id, me, name: me ? 'You' : r?.name ?? 'Player', slot, gate: 0, left: Infinity, time: null, out: false };
  }

  // ---------- before the start ----------

  propose(planId, again = false) {
    const why = this.block();
    if (why) return why;
    const plan = this.plans.find((p) => p.id === planId);
    if (!plan || this.racing) return 'That race can’t start now.';
    if (!this.others) return 'Nobody else here can race yet.';
    const me = this.r.net.me, id = me + '-' + (++this.serial).toString(36) + Math.floor(Math.random() * 1296).toString(36);
    this.#open('lobby', id, plan, me, this.t.now + LOBBY, again);
    this.state.racers.set(me, this.#racer(me, 0));
    this.t.send({ a: 'race', r: 'offer', id, c: plan.id, ...(again ? { again: 1 } : null) });
    return '';
  }

  join() {
    const s = this.state;
    if (s?.phase !== 'offered') return '';
    const why = this.block();
    if (why) return why;
    s.phase = 'joined';
    s.until = this.t.now + LOBBY;
    this.t.send({ a: 'race', r: 'in', id: s.id });
    this.changed();
    return '';
  }

  /** Say no, take it back, leave the race, or put the result away. */
  leave() {
    const s = this.state;
    if (!s) return;
    this.state = null;
    if (s.phase === 'lobby') this.t.send({ a: 'race', r: 'end', id: s.id });
    else if (s.phase === 'joined' || s.phase === 'count' || s.phase === 'run') this.t.send({ a: 'race', r: 'out', id: s.id });
    if ((s.phase === 'count' || s.phase === 'run') && this.r.circuit?.active) this.r.stopCircuit('You left the race.');
    this.changed();
  }

  start() {
    const s = this.state;
    if (s?.phase !== 'lobby' || s.racers.size < 2) return false;
    const why = this.block();
    if (why) { this.r.hud.showNotice(why); return false; }
    const g = [...s.racers.keys()].slice(0, RACE_MAX);
    if (!this.t.send({ a: 'race', r: 'go', id: s.id, c: s.plan.id, g })) return false;
    void this.#line(g);
    return true;
  }

  receive(msg, remote) {
    const s = this.state, mine = s?.id === msg.id, now = this.t.now;
    if (msg.r === 'offer') {
      const plan = this.plans.find((p) => p.id === msg.c);
      if (!plan || !msg.id.startsWith(remote.id + '-')) return;
      if (s?.phase === 'lobby' && s.again && msg.again && s.plan === plan && remote.id < this.r.net.me) {
        // Both asked for a rematch at once: one of them is enough.
        this.t.send({ a: 'race', r: 'end', id: s.id });
        this.#open('offered', msg.id, plan, remote.id, now + OFFER, true);
        this.join();
        return;
      }
      if (!this.allow || (s && s.phase !== 'done' && s.phase !== 'offered') || this.r.player.mode === 'golf') return;
      this.#open('offered', msg.id, plan, remote.id, now + OFFER, msg.again);
      if (this.r.hud?.overlayOpen) this.t.toast(remote.name + ' wants to race');
      return;
    }
    if (!mine) return;
    if (msg.r === 'in') {
      if (s.phase !== 'lobby' || s.racers.size >= RACE_MAX) return;
      s.racers.set(remote.id, this.#racer(remote.id, s.racers.size));
      this.changed();
    } else if (msg.r === 'go') {
      if (remote.id !== s.host || s.phase !== 'joined') return;
      if (msg.g.includes(this.r.net.me)) void this.#line(msg.g);
      else { this.state = null; this.changed(); }
    } else if (msg.r === 'end') {
      if (remote.id !== s.host || (s.phase !== 'offered' && s.phase !== 'joined')) return;
      this.state = null;
      this.t.toast(remote.name + ' called off the race');
      this.changed();
    } else if (msg.r === 'out') this.gone(remote.id);
    else {
      const q = s.racers.get(remote.id);
      if (!q || q.out || q.time !== null) return;
      if (msg.r === 'at') q.gate = Math.max(q.gate, Math.min(msg.n, s.plan.gates.length - 1));
      else if (msg.r === 'fin') this.#finished(q, msg.t);
      this.rankAt = 0;
    }
  }

  /** `id` left the race, or the city. */
  gone(id) {
    const s = this.state;
    if (!s) return;
    if (id === s.host && (s.phase === 'offered' || s.phase === 'joined')) { this.state = null; this.changed(); return; }
    const q = s.racers.get(id);
    if (!q) return;
    if (s.phase === 'lobby') s.racers.delete(id);
    else if (q.time === null) q.out = true;
    this.rankAt = 0;
    this.changed();
  }

  // ---------- on the grid ----------

  async #line(grid) {
    const s = this.state, r = this.r, me = r.net.me;
    s.phase = 'count';
    s.goAt = this.t.now + COUNT;
    s.racers = new Map(grid.map((id, slot) => [id, this.#racer(id, slot)]));
    s.mine = s.racers.get(me);
    this.t.view?.onclose?.();
    if (r.town?.atlas?.active) r.town.close();
    this.changed();
    const slot = grid.indexOf(me), gate = s.plan.gates[0];
    const at = gridSlots(r.world, r.env, gate, grid.length)[slot] ?? gate.approach, heading = Math.atan2(gate.forward[0], -gate.forward[1]);
    const cars = this.block() ? [] : this.#cars(gate, slot);
    if (!cars.length) { this.#fail(); return; }
    // The relay lets nobody move a car this far, but a player on foot may go anywhere and get into a car beside
    // them: so to the line on foot, and into the car there.
    const mine = r.myVehicle();
    if (mine) mine.speed = 0;
    if (r.player.mode === 'vehicle') r.exitVehicle();
    await r.teleport(at[0], at[1], heading);
    for (const v of cars) {
      if (this.state !== s) return;
      if (r.player.mode !== 'foot' || v.driver || v.wrecked) continue;
      r.net.syncPosition();
      if (v !== mine) r.streetJobs?.lentCars.add(v.id); // lent, not stolen
      Object.assign(v, { x: at[0], z: at[1], y: r.world.heightAt(at[0], at[1]), heading, speed: 0, lat: 0 });
      if (!r.enterVehicle({ id: v.id })) continue;
      r.seatMotion = null;
      await r.teleport(at[0], at[1], heading);
      await new Promise((done) => setTimeout(done, SEAT_WAIT)); // for the relay to say that somebody else has it
      if (this.state !== s) return;
      if (r.myVehicle() !== v) continue;
      if (!r.startCircuit(s.plan.id)) break;
      r.circuit.chase = null; // no ghost among real cars
      return;
    }
    if (this.state === s) this.#fail();
  }

  /** Cars to race in, best first: the one being driven, else parked ones, starting with a different one for each slot. */
  #cars(gate, slot) {
    const r = this.r, mine = r.myVehicle();
    if (circuitVehicle(mine)) return [mine];
    const near = [];
    for (const v of r.vehicles.values()) {
      if (typeof v.id !== 'string' || !v.id.startsWith('park:') || v.driver || v.wrecked || v.licence || v.foreignOwner || !roadVehicleKind(v.kind) || v.kind === 'truck') continue;
      const far = Math.hypot(v.x - gate.pos[0], v.z - gate.pos[1]);
      if (far < LENT_REACH) near.push([far, v]);
    }
    near.sort((a, b) => a[0] - b[0]);
    const first = near.length ? slot % near.length : 0;
    return [...near.slice(first), ...near.slice(0, first)].slice(0, TRIES).map(([, v]) => v);
  }

  #fail() {
    this.t.send({ a: 'race', r: 'out', id: this.state.id });
    this.state = null;
    this.r.hud.showNotice(this.block() || 'There is no car for you near the start.');
    this.changed();
  }

  /** Nobody leaves before GO (roam.js stepVehicle). */
  hold(i) {
    if (this.phase !== 'count') return;
    i.throttle = i.brake = i.driveForward = i.driveReverse = i.forward = i.strafe = 0;
    i.dpadSteer = 0;
    i.jumpHeld = false;
    i.handbrake = true;
    i.run = false;
  }

  // ---------- each step ----------

  tick() {
    const s = this.state;
    if (!s) return;
    const now = this.t.now;
    if (s.phase === 'offered' || s.phase === 'joined' || s.phase === 'lobby') {
      if (now < s.until) return;
      this.leave();
      return;
    }
    if (s.phase === 'count') {
      const left = Math.ceil(s.goAt - now);
      if (left !== s.count) {
        s.count = left;
        if (left <= 3) this.r.sfx?.('pickup', left > 0 ? 0.45 : 1);
        this.changed();
      }
      if (now >= s.goAt) s.phase = 'run';
      return;
    }
    if (s.phase === 'run') this.#drive(s, now);
    if (now >= this.rankAt) this.#rank(s, now);
    // The result goes away by itself once everybody is in.
    if (s.phase === 'done' && !this.order.some((q) => q.time === null && !q.out)) {
      s.closeAt ??= now + RESULTS;
      if (now >= s.closeAt) this.leave();
    }
  }

  #drive(s, now) {
    const run = this.r.circuit, ms = Math.round((now - s.goAt) * 1000);
    if (run?.plan !== s.plan || (!run.active && run.phase !== 'complete')) {
      s.mine.out = true;
      s.phase = 'done';
      this.t.send({ a: 'race', r: 'out', id: s.id });
      this.changed();
    } else if (run.phase === 'complete') {
      this.t.send({ a: 'race', r: 'fin', id: s.id, t: ms });
      s.mine.gate = s.plan.gates.length;
      this.#finished(s.mine, ms);
      s.phase = 'done';
      this.changed();
    } else if (run.phase === 'running' && run.next !== s.gate) {
      s.gate = run.next;
      s.mine.gate = run.next;
      this.t.send({ a: 'race', r: 'at', id: s.id, n: run.next, t: Math.max(0, ms) });
      this.rankAt = 0;
    }
  }

  #finished(q, ms) {
    const s = this.state;
    q.time = ms;
    q.gate = s.plan.gates.length;
    s.firstAt ??= this.t.now;
    if (!q.me) this.t.toast(q.name + ' finished');
    this.changed();
  }

  /** The order, a few times a second. */
  #rank(s, now) {
    this.rankAt = now + RANK_EVERY;
    const { net, player } = this.r;
    for (const q of s.racers.values()) {
      const at = q.me ? player : net.remote.get(q.id)?.drawn, gate = s.plan.gates[Math.min(q.gate, s.plan.gates.length - 1)];
      q.left = at ? Math.hypot(at.x - gate.pos[0], at.z - gate.pos[1]) : Infinity;
      if (s.firstAt !== null && q.time === null && !q.out && now - s.firstAt > CLOSE && !q.me) q.out = true;
    }
    const order = standings(s.racers.values());
    if (order.length === this.order.length && order.every((q, n) => q === this.order[n])) return;
    this.order = order;
    this.changed();
  }

  /** My place, from 1. */
  get place() { return this.state ? this.order.indexOf(this.state.mine) + 1 : 0; }
}
