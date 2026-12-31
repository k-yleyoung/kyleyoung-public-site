// A street race on one of the city's time-trial circuits (circuit-route.js), against rivals the game drives
// (race-rivals.js, race-field.js), against other players, or both. Alone, the player enters at the start line or on
// the map. With others, the one who starts it invites everybody whose game knows races. Whoever races is put on the
// grid with the car they were driving, their own, or a parked one lent for the race. Each game times its own car
// with the same CircuitTrial as a trial driven alone; with others it tells them each gate and the finish, and places
// come from that. Rivals make it a race for money: everybody pays the entry, and the first three share it.
// Cars race cars and motorcycles race motorcycles: what the one who starts it is driving decides.
import { SURFACE } from './config.js';
import { circuitVehicle } from './circuit.js';
import { roadVehicleKind } from './circuit-replay.js';
import { gameClock } from './phone-core.js';
import { heatForStars } from './wanted.js';
import { CRIMES } from './police-crime.js';
import { holdOf, RaceField } from './race-field.js';
import { CLASSES, dice, lineAt, raceClass, raceLine, racePrize, rivalCast, RIVALS } from './race-rivals.js';
import { RACE_MAX } from './together-wire.js';
import { vehicleSpec } from './vehicle.js';

const OFFER = 45; // s an invitation stands
const LOBBY = 90; // s the starter may wait for others
const COUNT = 8; // s from 'go' to GO
const SEAT_WAIT = 450; // ms
const TRIES = 3; // cars
const LENT_REACH = 420; // m
const CLOSE = 90; // s from the first finish, or from all human racers dropping out
const RANK_EVERY = 0.25;
const RESULTS = 30; // s the final result stays up
const ALONE = 'solo'; // the player's own id with nobody else in the city
const COUNT_ALONE = 5; // s
const LINE_REACH = 16; // m from the start line, to enter by horn
const SETTLE = 2.5; // s after finishing, for what others' games say about the places
const LAW = [14, 40]; // s into the race when somebody may have called the police
const NIGHT = [20, 5]; // o'clock
const NEWS = { spun: ' spun out', fell: ' came off the bike', out: ' is out of the race' };
const NEWS_FOR = 3; // s
const NEWS_NEAR = 170; // m: further off nobody would have seen it

/** Whether a course's drivers are out: some only meet after dark. */
export const raceOpen = (plan, hours) => !plan.night || hours >= NIGHT[0] || hours < NIGHT[1];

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
    this.field = new RaceField(this.r);
    this.lines = new Map(); // course → racing line
    this.hailAt = 0;
    this.rivals = RIVALS.usual;
    this.fill = true; // rivals in a race with other players too
    this.news = null; // {text, until}: what just happened to somebody near (together-view.js)
    this.last = null; // the last race with others: {plan, ids}, for a rematch that starts itself
  }

  get plans() { return [...(this.r.circuits?.values() ?? [])].map((run) => run.plan); }
  get phase() { return this.state?.phase ?? null; }
  get me() { return this.state?.solo ? ALONE : this.r.net.me; }
  get host() { return !!this.state && this.state.host === this.me; }
  /** Seconds: the city's clock with others, the game's own (which stops while paused) alone. */
  get now() { return this.state?.solo ? this.r.time : this.t.now; }
  #tell(msg) { return this.state?.solo ? true : this.t.send({ a: 'race', ...msg }); }
  get racing() { return this.phase === 'count' || this.phase === 'run'; }
  /** Keep paid finishes available for late results until the prize has been reserved. */
  get settling() {
    const s = this.state;
    return s?.phase === 'done' && s.stake > 0 && s.mine?.time != null && s.prize === null;
  }
  /** How many others could be asked. */
  get others() {
    let n = 0;
    for (const r of this.r.net.remote.values()) if (r.connected && this.t.peer(r.id) && !this.t.blocked(r)) n++;
    return n;
  }

  changed() { this.r.net.changed(); }

  /** Why the player cannot race right now, or ''. */
  block() {
    if (this.settling) return 'Waiting for race results.';
    const r = this.r, p = r.player;
    if (p.mode !== 'foot' && p.mode !== 'vehicle') return 'Head outside to race.';
    if (r.teeFavor?.active || r.town?.state.active || r.town?.heist?.run || r.streetJobs?.active) return 'Finish or end your current job first.';
    if (r.circuit?.active) return 'Finish your time trial first.';
    if (r.heatState?.level) return 'Lose the police before you race.';
    if (r.flight?.active || r.boat?.active || r.phone?.cab?.active || r.trains?.active) return 'Get back on the road to race.';
    return '';
  }

  /** The class of what the player is driving, or cars on foot. */
  get ride() {
    const v = this.r.player.mode === 'vehicle' ? this.r.myVehicle() : null;
    return (circuitVehicle(v) && raceClass(v.kind)) || 'cars';
  }

  /** Why nobody races for money here now, or ''. */
  blockEntry(plan) {
    if (!raceOpen(plan, gameClock(this.r.time, this.r.sky).hours)) return 'The drivers meet here after dark, from 8 PM.';
    return (this.r.wallet?.cash ?? 0) < (plan.entry ?? 0) ? 'You need $' + plan.entry + ' to enter.' : '';
  }

  /** What each place pays with `n` cars on the grid. */
  prizes(plan, n) { return [1, 2, 3].map((place) => racePrize(plan.entry ?? 0, n, place)).filter(Boolean); }

  #open(phase, id, plan, host, until, { ride = 'cars', again = false, solo = false } = {}) {
    this.news = null;
    this.state = { phase, id, plan, host, until, ride, again, solo, racers: new Map(), goAt: 0, count: null, gate: 0, firstAt: null, mine: null,
      rivals: 0, stake: 0, prize: null, lawAt: Infinity };
    this.order = [];
    this.changed();
  }

  #racer(id, slot = 99) {
    const r = this.r.net.remote.get(id), me = id === this.me;
    return { id, me, name: me ? 'You' : r?.name ?? 'Player', slot, gate: 0, left: Infinity, time: null, out: false };
  }

  // ---------- against rivals alone ----------

  /** Enter a race against rivals, from the map, from the start line, or again from the result. */
  enter(planId, rivals = this.rivals, ride = this.ride) {
    const plan = this.plans.find((p) => p.id === planId);
    if (!plan?.entry || this.racing || (this.state && this.state.phase !== 'done')) return 'That race can’t start now.';
    const why = this.block() || this.blockEntry(plan);
    if (why) return why;
    if (this.state) this.leave();
    const id = 'p0-' + (++this.serial).toString(36) + Math.floor(Math.random() * 46656).toString(36);
    this.#open('count', id, plan, ALONE, 0, { ride, solo: true });
    void this.#line([ALONE], Math.max(RIVALS.min, Math.min(RIVALS.max, rivals)));
    return '';
  }

  /** Stopped at a start line: what is on here, and the horn to enter (like a waiting fare, street-jobs-view.js). */
  hail() {
    const { r } = this, honked = r.nextHornAt !== this.hornSeen;
    this.hornSeen = r.nextHornAt;
    const v = r.player.mode === 'vehicle' ? r.myVehicle() : null;
    if (!v || Math.abs(v.speed) > 1 || (this.state && this.state.phase !== 'done') || r.circuit?.active || !circuitVehicle(v) || !raceClass(v.kind)) { this.hailed = null; return; }
    if (r.time >= this.hailAt) {
      this.hailAt = r.time + 0.4;
      const plan = this.plans.find((p) => p.entry && Math.hypot(p.gates[0].pos[0] - v.x, p.gates[0].pos[1] - v.z) < LINE_REACH);
      if (!plan || this.block()) { this.hailed = null; return; }
      if (this.hailed !== plan) {
        this.hailed = plan;
        const why = this.blockEntry(plan);
        r.hud.showNotice(plan.name + ' · ' + (why || (r.device === 'touch' ? 'Tap the horn' : 'Honk') + ' to race ' + this.rivals + ' ' + CLASSES[this.ride] + ' for $' + plan.entry
          + '. First place pays $' + this.prizes(plan, this.rivals + 1)[0] + '.'), 5);
      }
    }
    if (!honked || !this.hailed) return;
    const why = this.enter(this.hailed.id);
    if (why) r.hud.showNotice(why, 3);
  }

  // ---------- before the start ----------

  propose(planId, again = false, ride = this.ride) {
    const why = this.block();
    if (why) return why;
    const plan = this.plans.find((p) => p.id === planId);
    if (!plan || this.racing) return 'That race can’t start now.';
    if (!this.others) return 'Nobody else here can race yet.';
    const me = this.r.net.me, id = me + '-' + (++this.serial).toString(36) + Math.floor(Math.random() * 1296).toString(36);
    this.#open('lobby', id, plan, me, this.t.now + LOBBY, { ride, again });
    this.state.racers.set(me, this.#racer(me, 0));
    this.t.send({ a: 'race', r: 'offer', id, c: plan.id, ...(again && { again: 1 }), ...(ride === 'bikes' && { b: 1 }) });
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
    if (!s || this.settling) return;
    this.state = null;
    if (s.solo) this.field.release();
    else if (s.phase === 'lobby') this.t.send({ a: 'race', r: 'end', id: s.id });
    else if (s.phase === 'joined' || s.phase === 'count' || s.phase === 'run') this.t.send({ a: 'race', r: 'out', id: s.id });
    // With others the rivals I drive stay in the race until everybody is in (#drivers).
    if ((s.phase === 'count' || s.phase === 'run') && this.r.circuit?.active) this.r.stopCircuit('You left the race.');
    this.changed();
  }

  start() {
    const s = this.state;
    if (s?.phase !== 'lobby' || s.racers.size < 2) return false;
    const why = this.block();
    if (why) { this.r.hud.showNotice(why); return false; }
    const g = [...s.racers.keys()].slice(0, RACE_MAX), f = this.fill && s.plan.entry ? Math.min(this.rivals, RACE_MAX - g.length) : 0;
    if (!this.t.send({ a: 'race', r: 'go', id: s.id, c: s.plan.id, g, ...(f && { f }), ...(s.ride === 'bikes' && { b: 1 }) })) return false;
    void this.#line(g, f);
    return true;
  }

  receive(msg, remote) {
    const s = this.state, mine = s?.id === msg.id, now = this.t.now;
    if (msg.r === 'offer') {
      if (this.settling) return;
      const plan = this.plans.find((p) => p.id === msg.c);
      if (!plan || !msg.id.startsWith(remote.id + '-')) return;
      if (s?.phase === 'lobby' && s.again && msg.again && s.plan === plan && remote.id < this.r.net.me) {
        // Both asked for a rematch at once: one of them is enough.
        this.t.send({ a: 'race', r: 'end', id: s.id });
        this.#open('offered', msg.id, plan, remote.id, now + OFFER, { ride: msg.b ? 'bikes' : 'cars', again: true });
        this.join();
        return;
      }
      if (!this.allow || (s && s.phase !== 'done' && s.phase !== 'offered') || this.r.player.mode === 'golf') return;
      this.#open('offered', msg.id, plan, remote.id, now + OFFER, { ride: msg.b ? 'bikes' : 'cars', again: msg.again });
      if (this.r.hud?.overlayOpen) this.t.toast(remote.name + ' wants to race');
      return;
    }
    if (msg.r === 'ai') { this.#told(msg, remote, mine ? s : null); return; }
    if (!mine) return;
    if (msg.r === 'in') {
      if (s.phase !== 'lobby' || s.racers.size >= RACE_MAX) return;
      s.racers.set(remote.id, this.#racer(remote.id, s.racers.size));
      this.changed();
      if (this.#allBack(s)) this.start();
    } else if (msg.r === 'go') {
      if (remote.id !== s.host || s.phase !== 'joined') return;
      if (msg.g.includes(this.r.net.me)) void this.#line(msg.g, Math.min(msg.f ?? 0, RACE_MAX - msg.g.length));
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
      else if (msg.r === 'fin') this.#finished(q, msg.ms);
      this.rankAt = 0;
    }
  }

  /** A rematch, and everybody of the last race who is still here has said yes: nothing left to wait for. */
  #allBack(s) {
    if (!s.again || this.last?.plan !== s.plan) return false;
    return this.last.ids.every((id) => s.racers.has(id) || !this.r.net.remote.get(id)?.connected);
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

  /** The grid: the humans in `grid`, and `n` rivals. Alone, the player starts last but one; with others, humans first. */
  async #line(grid, n = 0) {
    const s = this.state, r = this.r, { me } = this;
    s.phase = 'count';
    s.goAt = this.now + (s.solo ? COUNT_ALONE : COUNT);
    const first = s.solo ? Math.max(0, n - 1) : 0, slots = [];
    for (let slot = 0; slots.length < n; slot++) if (slot < first || slot >= first + grid.length) slots.push(slot);
    s.racers = new Map(grid.map((id, k) => [id, this.#racer(id, first + k)]));
    rivalCast(s.id, n).forEach((who, k) => s.racers.set('r' + slots[k], { ...this.#racer(null, slots[k]), id: 'r' + slots[k], name: who.name, ai: true }));
    s.mine = s.racers.get(me);
    s.rivals = n;
    if (!s.solo) this.last = { plan: s.plan, ids: grid.slice() };
    s.stake = n ? s.plan.entry ?? 0 : 0;
    const roll = dice(s.id + ' law');
    if (n && roll() < (s.plan.law ?? 0)) s.lawAt = s.goAt + LAW[0] + roll() * (LAW[1] - LAW[0]);
    this.t.view?.onclose?.();
    if (r.town?.atlas?.active) r.town.close();
    this.changed();
    const { slot } = s.mine, gate = s.plan.gates[0], places = gridSlots(r.world, r.env, gate, grid.length + n);
    const at = places[slot] ?? places.at(-1) ?? gate.approach, heading = Math.atan2(gate.forward[0], -gate.forward[1]);
    const cars = this.block() ? [] : this.#cars(gate, slot, s.ride);
    if (!cars.length) { this.#fail(); return; }
    if (n && s.host === me) this.#rivals(s, slots.filter((k) => places[k]).map((k) => [...places[k], k]), heading, vehicleSpec(cars[0]));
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
      Object.assign(v, { x: at[0], z: at[1], y: r.world.heightAt(at[0], at[1]), heading, speed: 0, lat: 0, yawRate: 0 });
      if (!r.enterVehicle({ id: v.id })) continue;
      r.seatMotion = null;
      await r.teleport(at[0], at[1], heading);
      await new Promise((done) => setTimeout(done, SEAT_WAIT)); // for the relay to say that somebody else has it
      if (this.state !== s) return;
      if (r.myVehicle() !== v) continue;
      if (!r.startCircuit(s.plan.id)) break;
      r.circuit.chase = null; // no ghost among real cars
      s.started = true;
      s.payment = this.#pay(s);
      return;
    }
    if (this.state === s) this.#fail();
  }

  /** The rivals, driven in this game. `places`: [x, z, slot] each. */
  #rivals(s, places, heading, spec) {
    let line = this.lines.get(s.plan);
    if (!line) this.lines.set(s.plan, line = raceLine(s.plan, holdOf(this.r.world)));
    const drivers = this.field.open(s.id, line, rivalCast(s.id, places.length, spec), places, heading);
    // Its own record: the drivers finish even if the one who started the race leaves it.
    this.driven = { id: s.id, solo: s.solo, goAt: s.goAt, line, drivers, humans: new Map() };
    for (const q of [...s.racers.values()]) if (q.ai && !drivers.some((d) => 'r' + d.slot === q.id)) s.racers.delete(q.id);
  }

  /** The entry. Alone it has been checked; with others, somebody short of money races for the place only. */
  async #pay(s) {
    if (!s.stake) return;
    const { wallet, hud } = this.r;
    // The wallet may be waiting on its lock. Leaving before GO cancels a pending entry.
    const entered = () => this.state === s || s.phase !== 'count';
    if (await wallet.spend(s.stake, entered) === 'paid') { hud.setCash(wallet.cash); hud.toast?.('Entry paid · $' + s.stake); } else s.stake = 0;
    this.changed();
  }

  /** Cars to race in, best first: the one being driven, your own, else parked ones, starting with a different one for each slot. */
  #cars(gate, slot, ride) {
    const r = this.r, mine = r.myVehicle();
    if (circuitVehicle(mine) && raceClass(mine.kind) === ride) return [mine];
    const near = [], own = [], reach = ride === 'bikes' ? Infinity : LENT_REACH; // few motorcycles stand about: one is brought
    for (const v of r.vehicles.values()) {
      if (raceClass(v.kind) !== ride) continue;
      if (v.licence && !v.driver && !v.foreignOwner && circuitVehicle(v)) own.push(v);
      if (typeof v.id !== 'string' || !v.id.startsWith('park:') || v.driver || v.wrecked || v.licence || v.foreignOwner || !roadVehicleKind(v.kind) || v.kind === 'truck') continue;
      const far = Math.hypot(v.x - gate.pos[0], v.z - gate.pos[1]);
      if (far < reach) near.push([far, v]);
    }
    near.sort((a, b) => a[0] - b[0]);
    const first = near.length ? slot % near.length : 0;
    return [...own.slice(0, 1), ...[...near.slice(first), ...near.slice(0, first)].map(([, v]) => v)].slice(0, TRIES);
  }

  #fail() {
    this.#tell({ r: 'out', id: this.state.id });
    if (this.driven?.id === this.state.id) { this.field.clear(); this.driven = null; }
    const none = this.state.ride === 'bikes' ? 'There is no motorcycle for you right now.' : 'There is no car for you near the start.';
    this.state = null;
    this.r.hud.showNotice(this.block() || none);
    this.changed();
  }

  /** What the town knows of the race (roam.js systemsContext). */
  context(ctx) { this.field.context(ctx, this.phase === 'run' ? this.r.myVehicle() : null); }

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

  /** The rivals: those driven here, and those of other players' races. */
  #drivers(dt) {
    const { field, driven } = this;
    if (field.shown.size) field.follow(dt, this.t.now);
    if (!field.own) { this.driven = null; return; }
    if (!driven) { field.step(dt, { go: true }); return; }
    const now = driven.solo ? this.r.time : this.t.now, go = now >= driven.goAt, s = this.state?.id === driven.id ? this.state : null;
    // How far along the line each human racer is, for how hard the rivals try.
    const { humans, line } = driven;
    for (const q of s?.racers.values() ?? []) {
      if (q.ai) continue;
      const at = q.me ? this.r.player : this.r.net.remote.get(q.id)?.drawn;
      if (!at || q.out || q.time !== null) humans.delete(q.id);
      else humans.set(q.id, lineAt(line, at.x, at.z, humans.get(q.id) ?? line.gates[0]));
    }
    if (!s) humans.clear();
    field.step(dt, { go, lead: (along) => {
      let lead = 0, nearest = Infinity;
      for (const h of humans.values()) if (Math.abs(h - along) < nearest) { nearest = Math.abs(h - along); lead = h - along; }
      return lead;
    } });
    for (const d of driven.drivers) {
      if (go && d.time === null && !d.out && d.s >= line.finish) d.time = Math.max(1000, Math.round((now - driven.goAt) * 1000));
      const q = s?.racers.get('r' + d.slot);
      if (d.news) { this.#tells(s, d.slot, d.name, d.news); d.news = null; }
      if (!q) continue;
      if (d.out && !q.out) this.#tells(s, d.slot, d.name, 'out');
      q.gate = d.gate(line);
      q.left = (line.gates[q.gate] ?? line.finish) - d.s;
      q.out = d.out;
      if (d.time !== null && q.time === null) this.#finished(q, d.time);
    }
    if (!driven.solo) {
      const p = field.rows(dt);
      if (p?.length) this.t.send({ a: 'race', r: 'ai', id: driven.id, p });
    }
    if ((driven.solo && !s) || driven.drivers.every((d) => d.time !== null || d.out)) {
      if (!driven.solo && field.own) this.t.send({ a: 'race', r: 'ai', id: driven.id, p: field.rows(1) ?? [] });
      field.release();
      this.driven = null;
    }
  }

  /** Somebody near had bad luck: worth a line. */
  #tells(s, slot, name, what) {
    const v = s && this.r.vehicles.get('race:' + s.id + ':' + slot), p = this.r.player;
    if (!v || s.phase !== 'run' || (what !== 'out' && Math.hypot(v.x - p.x, v.z - p.z) > NEWS_NEAR)) return;
    this.news = { text: name + NEWS[what], until: this.now + NEWS_FOR };
  }

  /** Where another player's game says its rivals are: `s` when it is my race too. */
  #told(msg, remote, s) {
    if (!msg.id.startsWith(remote.id + '-') || msg.id === this.driven?.id) return;
    const race = this.field.show(msg.id, remote.id, msg.p, this.t.now);
    if (!race || s?.host !== remote.id) return;
    for (const [slot, c] of race.cars) {
      const q = s.racers.get('r' + slot);
      if (!q || q.out || q.time !== null) continue;
      if (c.fallen && !q.fallen) this.#tells(s, slot, q.name, 'fell');
      else if (c.time < 0) this.#tells(s, slot, q.name, 'out');
      q.fallen = c.fallen;
      q.gate = Math.min(c.gate, s.plan.gates.length);
      const gate = s.plan.gates[Math.min(q.gate, s.plan.gates.length - 1)];
      q.left = Math.hypot(c.x - gate.pos[0], c.z - gate.pos[1]);
      if (c.time > 0) this.#finished(q, c.time);
      else q.out = c.time < 0;
    }
  }

  tick(dt = 0) {
    const { paused } = this.r;
    if (!paused) this.hail();
    if (!paused || (this.driven && !this.driven.solo)) this.#drivers(dt); // the shared city goes on while this player's menu is open
    else if (this.field.shown.size) this.field.follow(0, this.t.now); // expire remote rivals without advancing the paused simulation
    const s = this.state;
    if (!s) return;
    const { now } = this;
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
    if (s.phase === 'run' && now >= s.lawAt) this.#called(s);
    if (now >= this.rankAt) this.#rank(s, now);
    if (s.phase === 'done' && s.prize === null && s.mine.time !== null && now >= s.settleAt) void this.#settle(s);
    // The result goes away by itself once everybody is in.
    if (s.phase === 'done' && !this.order.some((q) => q.time === null && !q.out)) {
      s.closeAt ??= now + RESULTS;
      if (now >= s.closeAt) this.leave();
    }
  }

  #drive(s, now) {
    // GO can precede seat confirmation. Until startCircuit succeeds, the last trial may still read 'complete'.
    if (!s.started) return;
    const run = this.r.circuit, ms = Math.round((now - s.goAt) * 1000);
    if (run?.plan !== s.plan || (!run.active && run.phase !== 'complete')) {
      s.mine.out = true;
      s.phase = 'done';
      this.#tell({ r: 'out', id: s.id });
      this.changed();
    } else if (run.phase === 'complete') {
      this.#tell({ r: 'fin', id: s.id, ms });
      s.mine.gate = s.plan.gates.length;
      this.#finished(s.mine, ms);
      s.phase = 'done';
      s.settleAt = now + (s.solo ? 0 : SETTLE);
      this.changed();
    } else if (run.phase === 'running' && run.next !== s.gate) {
      s.gate = run.next;
      s.mine.gate = run.next;
      this.#tell({ r: 'at', id: s.id, n: run.next, ms: Math.max(0, ms) });
      this.rankAt = 0;
    }
  }

  /** Somebody has had enough of cars racing down their street. */
  #called(s) {
    s.lawAt = Infinity;
    const { r } = this, p = r.player;
    if (r.heatState?.level) return;
    const res = r.chase?.reportCrime?.('reckless', p.x, p.z, heatForStars(1) / CRIMES.reckless.points + 0.1, 1, { immediate: true });
    if (res && res.status !== 'ignored') r.hud.showNotice('Somebody called the police about the race.', 3.5);
  }

  /** The first three share what everybody paid in. */
  async #settle(s) {
    this.#rank(s, this.now);
    const { place } = this, { wallet, hud } = this.r;
    s.prize = { place, cash: 0 };
    // Reserve this place once, but only pay a prize after the wallet has confirmed the entry.
    await s.payment;
    const sum = s.stake ? racePrize(s.stake, s.racers.size, place) : 0;
    if (sum) {
      s.prize.cash = await wallet.awardCash(sum);
      hud.setCash(wallet.cash);
    }
    this.changed();
  }

  #finished(q, ms) {
    const s = this.state;
    q.time = ms;
    q.gate = s.plan.gates.length;
    s.firstAt ??= this.now;
    if (!q.me && !q.ai) this.t.toast(q.name + ' finished');
    this.changed();
  }

  /** The order, a few times a second. */
  #rank(s, now) {
    this.rankAt = now + RANK_EVERY;
    const { net, player } = this.r;
    // With no finish and no humans left, the host may never report the last rivals.
    if (s.firstAt === null && s.mine.out && [...s.racers.values()].every(q => q.ai || q.out)) s.abandonedAt ??= now;
    const since = s.firstAt ?? s.abandonedAt;
    const overdue = since !== undefined && now - since > CLOSE;
    for (const q of s.racers.values()) {
      if (overdue && !q.me && !q.out && q.time === null) {
        // The host can leave the race but keep driving rivals. Only time out rivals whose updates have stopped.
        const driven = q.ai && (this.driven?.id === s.id || this.field.shown.get(s.id)?.cars.has(q.slot));
        if (!driven) q.out = true;
      }
      if (q.ai) continue; // #drivers and #told keep theirs
      const at = q.me ? player : net.remote.get(q.id)?.drawn, gate = s.plan.gates[Math.min(q.gate, s.plan.gates.length - 1)];
      q.left = at ? Math.hypot(at.x - gate.pos[0], at.z - gate.pos[1]) : Infinity;
    }
    const order = standings(s.racers.values());
    if (order.length === this.order.length && order.every((q, n) => q === this.order[n])) return;
    this.order = order;
    this.changed();
  }

  /** Who is just ahead of me, or just behind when I lead: {name, metres, ahead}, or null. Straight-line distance. */
  get rival() {
    const n = this.place - 1, q = this.order[n > 0 ? n - 1 : 1], { r } = this;
    if (n < 0 || !q || q.out || q.time !== null) return null;
    const at = q.ai ? r.vehicles.get('race:' + this.state.id + ':' + q.slot) : r.net.remote.get(q.id)?.drawn;
    return at ? { name: q.name, metres: Math.hypot(at.x - r.player.x, at.z - r.player.z), ahead: n > 0 } : null;
  }

  /** My place, from 1. */
  get place() { return this.state ? this.order.indexOf(this.state.mine) + 1 : 0; }
}
