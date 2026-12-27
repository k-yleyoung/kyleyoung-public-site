// The rivals' cars in the town (race-rivals.js decides, street-race.js runs the race). Each is an ordinary vehicle
// in roam.vehicles with a driver, so it is drawn, lit, solid and can be shot like any other, under an id no relay
// or save knows. Near a player a rival is a full car on vehicleStep; far from everyone it only follows its line at
// the speed it would drive, which costs next to nothing. In a race with other players the starter's game drives
// the rivals and tells the others where they are (together-wire.js 'ai'), so everybody sees the same cars.
import { inSight, nearestPlayer } from './despawn-sight.js';
import { hypot } from './object-shape.js';
import { pedestrianMover } from './peds.js';
import { lineAt, linePose, Rival, RIVAL_KINDS, dice } from './race-rivals.js';
import { lookOf } from './traffic-drivers.js';
import { groundHold, newVehicle, vehicleSpec, vehicleStep, VEHICLES } from './vehicle.js';

const FAR = 240; // m from every player: only follow the line
const NEARER = 205; // m: a car on the tyre model again
const PARKED_EVERY = 0.4; // s between two looks for standing cars
const PARKED_REACH = 64; // m
const REACH = 34; // m within which others can be run into
const LEAVE_AFTER = 6; // s after the race before cars nobody sees go
const LEAVE_BY = 150; // s
const TELL_EVERY = 0.25; // s
const LOST = 4; // s without word of somebody else's rivals
const DRIVER = 'rival';
const UP = 1.1; // s a rider who came off lies there once they have stopped sliding
const BACK_ON = 3.2; // s until they ride on in a city whose crowd another player's game runs: nobody sees them walk
const GIVE_UP = 18; // s off the bike, and the race is over for them
const HORNS = 55; // m within which drivers pull over for somebody racing
const FALLEN = 100; // added to a row's kind: the bike lies on its side
const TAU = 2 * Math.PI;

const idOf = (raceId, slot) => 'race:' + raceId + ':' + slot;
const wrap = (a) => a - TAU * Math.round(a / TAU);
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** The same face under the helmet in every player's game. */
const riderLook = (raceId, slot) => lookOf(Math.floor(dice(raceId + ' rider ' + slot)() * 1e9));

/** On three wheels nobody finishes: they stop where they are (vehicle.js deflation: 1 is flat, more is gone). */
const lostWheel = ({ deflation: d }) => !!d && (d[0] > 1 || d[1] > 1 || d[2] > 1 || d[3] > 1);

export class RaceField {
  /** @param {object} roam roam.js */
  constructor(roam) {
    this.r = roam;
    this.view = { line: null, lead: 0, near: NOBODY, wetness: 0, stopping: false }; // for think(), the same one every time
    this.own = null; // the race driven here: {id, line, drivers: [{rival, v, far, parked, parkedIn}], over}
    this.shown = new Map(); // races driven in other players' games: race id → {from, at, cars: Map slot → {v, row}}
    this.tellIn = 0;
    this.near = [];
  }

  get empty() { return !this.own && !this.shown.size; }

  /** Every car of every race. */
  * cars() {
    for (const d of this.own?.drivers ?? []) yield d.v;
    for (const race of this.shown.values()) for (const c of race.cars.values()) yield c.v;
  }

  /** Everybody racing on a motorcycle and still on it: [vehicle, look]. */
  * riders() {
    for (const d of this.own?.drivers ?? []) if (!d.fall && VEHICLES[d.v.kind].bike) yield [d.v, d.look ??= riderLook(this.own.id, d.rival.slot)];
    for (const [id, race] of this.shown) for (const [slot, c] of race.cars) if (!c.fallen && VEHICLES[c.v.kind].bike) yield [c.v, c.look ??= riderLook(id, slot)];
  }

  #car(raceId, slot, kind, colour, x, z, heading) {
    const { r } = this, id = idOf(raceId, slot);
    const v = newVehicle(kind, [x, z], heading, { id, colour });
    v.y = r.world.heightAt(x, z);
    v.driver = DRIVER;
    r.vehicles.set(id, v);
    return v;
  }

  #drop(v) {
    if (this.r.dropVehicle) this.r.dropVehicle(v.id);
    else this.r.vehicles.delete(v.id);
  }

  // ---------- driven here ----------

  /** Rivals on the grid: `cast` from rivalCast, `places` [x, z, slot] behind the line. */
  open(raceId, line, cast, places, heading) {
    this.clear(); // `who.car`: somebody already sitting in a car of this city
    const roll = dice(raceId + ' drive');
    this.own = { id: raceId, line, over: null, drivers: cast.slice(0, places.length).map((who, n) => {
      const [x, z, slot] = places[n], rival = new Rival(who, slot, roll);
      rival.s = lineAt(line, x, z, line.gates[0] - 20, 90, 30);
      return { rival, v: who.car ?? this.#car(raceId, slot, who.kind, who.colour, x, z, heading), far: false, parked: [], parkedIn: 0, fall: null };
    }) };
    return this.own.drivers.map((d) => d.rival);
  }

  /** The race is over: the drivers go on along the road, and are gone once nobody looks. */
  release() { if (this.own && this.own.over === null) this.own.over = 0; }

  /** The driver has stopped for good: the car stays where it is and is no longer driven here. */
  give() {
    const v = this.own?.drivers[0]?.v ?? null;
    this.own = null;
    if (v) v.driver = null;
    return v;
  }

  clear() {
    for (const d of this.own?.drivers ?? []) this.#drop(d.v);
    this.own = null;
  }

  /** Where the humans are: for how near a rival is, and whether anybody would see it go. */
  #players() {
    const { r } = this;
    return r.sightPlayers?.length ? r.sightPlayers : [{ x: r.player.x, z: r.player.z, heading: r.player.heading, view: r.cam?.yaw }];
  }

  /** Everything `v` could run into: standing cars looked up now and then, moving ones every step. */
  #others(d, dt) {
    const { r } = this, { v } = d, out = this.near;
    out.length = 0;
    d.parkedIn -= dt;
    if (d.parkedIn <= 0) {
      d.parkedIn = PARKED_EVERY;
      d.parked.length = 0;
      for (const o of r.vehicles.values()) {
        if (Math.abs(o.x - v.x) < PARKED_REACH && Math.abs(o.z - v.z) < PARKED_REACH && !o.driver && o.kind !== 'heli') d.parked.push(o);
      }
    }
    const close = (o) => o !== v && Math.abs(o.x - v.x) < REACH && Math.abs(o.z - v.z) < REACH && !(Math.abs((o.y ?? v.y) - v.y) > 2.5);
    for (const o of d.parked) if (close(o)) out.push(o);
    for (const o of this.cars()) if (close(o)) out.push(o);
    const mine = r.seatedIn?.();
    if (mine && close(mine)) out.push(mine);
    for (const p of r.net?.remote?.values?.() ?? []) {
      const o = p.vehicleId ? r.vehicles.get(p.vehicleId) : null;
      if (o && o !== mine && close(o)) out.push(o);
    }
    for (const c of r.systems.traffic?.cars ?? []) if (close(c)) out.push(c);
    for (const u of r.systems.police?.units ?? []) if (close(u.vehicle)) out.push(u.vehicle);
    r.trains?.appendOthers(v, out);
    r.ems?.appendOthers(v, out);
    return out;
  }

  /** What a driver watches the road for: moving cars and people ahead, as race-rivals.js look() reads them. */
  #ahead(d) {
    const { r } = this, { v } = d, out = d.seen ??= [], reach = 24 + v.speed * 2.8;
    out.length = 0;
    const see = (o, size, racer) => {
      if (o !== v && Math.abs(o.x - v.x) < reach && Math.abs(o.z - v.z) < reach && !(Math.abs((o.y ?? v.y) - v.y) > 3)) {
        out.push({ x: o.x, z: o.z, heading: o.heading, speed: o.speed ?? 0, length: size.length, width: size.width, racer });
      }
    };
    for (const o of this.cars()) see(o, VEHICLES[o.kind], true);
    const mine = r.seatedIn?.();
    if (mine) see(mine, VEHICLES[mine.kind], true);
    for (const p of r.net?.remote?.values?.() ?? []) { const o = p.vehicleId && r.vehicles.get(p.vehicleId); if (o && o !== mine) see(o, VEHICLES[o.kind], true); }
    for (const c of r.systems.traffic?.cars ?? []) see(c, c, false);
    for (const u of r.systems.police?.units ?? []) see(u.vehicle, VEHICLES.police, false);
    for (const o of d.parked) if (o.moved) see(o, VEHICLES[o.kind], false); // left standing in the road; parked ones are beside it
    for (const q of r.systems.peds?.peds ?? []) {
      if (q.state !== 'gone' && Math.abs(q.x - v.x) < reach && Math.abs(q.z - v.z) < reach) out.push({ x: q.x, z: q.z, person: true });
    }
    const p = r.player;
    if (p && (p.mode === 'foot' || p.mode === 'down')) out.push({ x: p.x, z: p.z, person: true });
    return out;
  }

  /**
   * One step of the rivals driven here.
   * @param {number} dt
   * @param {{go: boolean, lead?: (s: number) => number}} race go: past the count; lead: how far the nearest player
   *   is ahead of `s` along the line, in metres
   */
  step(dt, { go, lead = () => 0 }) {
    const own = this.own;
    if (!own || !(dt > 0)) return;
    const { r } = this, { line } = own, players = this.#players();
    if (own.over !== null) own.over += dt;
    for (let n = own.drivers.length - 1; n >= 0; n--) {
      const d = own.drivers[n], { rival, v } = d;
      const away = nearestPlayer(players, v.x, v.z);
      if (own.over > LEAVE_AFTER && ((away > 90 && !inSight(players, v.x, v.z)) || own.over > LEAVE_BY && away > 60)) {
        if (d.fall?.ped) r.systems.peds?.letGo(d.fall.ped);
        this.#drop(v);
        own.drivers.splice(n, 1);
        continue;
      }
      if (d.fall) { this.#fallen(d, dt); continue; }
      if (go && !rival.gaveUp && (v.wrecked || lostWheel(v))) { rival.gaveUp = true; rival.out = rival.time === null; }
      if (!go || rival.gaveUp) {
        if (away < FAR) this.#roll(d, dt, HELD);
        continue;
      }
      const done = rival.time !== null || own.over !== null;
      d.far = d.far ? away > NEARER : away > FAR;
      if (this.#stopped(own, rival)) { this.#roll(d, dt, HELD); d.stands = true; continue; }
      if (!d.far && d.parkedIn <= dt) { // now and then: thrown well off the line, find it again
        linePose(line, rival.s, rival.side, POSE);
        if (hypot(POSE.x - v.x, POSE.z - v.z) > 16) rival.s = lineAt(line, v.x, v.z, rival.s, 50, 130);
      }
      const { view } = this;
      view.line = line;
      view.lead = done ? 0 : lead(rival.s);
      view.near = d.far ? NOBODY : rival.lookIn <= dt ? this.#ahead(d) : d.seen ?? NOBODY; // think() looks when lookIn runs out
      view.wetness = r.systems.weather?.wetness ?? 0;
      view.stopping = done;
      const control = rival.think(dt, v, view);
      if (d.far) this.#glide(d, control, dt);
      else {
        this.#roll(d, dt, control);
        if (v.spill) this.#thrown(d);
        // Stuck for good: put back on the road where nobody sees it, else out of the race.
        if (rival.tries >= 3 && !inSight(players, v.x, v.z)) { rival.s += 9; this.#set(d, 0); rival.tries = 0; } // past what held them
        else if (rival.tries >= 6) { rival.gaveUp = true; rival.out = rival.time === null; }
      }
    }
    if (own.over !== null && !own.drivers.length) this.own = null;
  }

  /** At the end of the run-off of a course that does not go round. */
  #stopped(own, rival) { return rival.s > own.line.length - 12 - 9 * rival.slot; }

  /** A car on the tyres and with the driving help every player has, except where its driver overdoes it (race-rivals.js spin). */
  #roll(d, dt, control) {
    const { r } = this;
    vehicleStep(d.v, control, r.world, dt, { others: this.#others(d, dt), snow: r.roadSnow ?? 0, wetness: r.systems.weather?.wetness ?? 0, assist: !(d.rival.yank > 0) });
  }

  /** Off the motorcycle: it slides on alone, and its rider tumbles down the road as an ordinary person of the town. */
  #thrown(d) {
    const { r } = this, { v, rival } = d, { peds, authority } = r.systems;
    d.look ??= riderLook(this.own.id, rival.slot);
    const ped = authority === 'host' ? peds?.place(v.x, v.z, { look: d.look, heading: v.heading }) ?? null : null;
    if (ped) peds.toss(ped, v.flung ?? [0, 1, 0], UP);
    d.fall = { t: 0, ped };
    rival.slip = null;
    rival.news = 'fell';
    rival.turned = true;
  }

  /** Up again, back to the bike and on; somebody badly hurt, or too long at it, is out. */
  #fallen(d, dt) {
    const { r } = this, { v, rival, fall } = d, { ped } = fall, { peds } = r.systems;
    v.driver = null; // nobody's hands on it for this step
    vehicleStep(v, NO_HANDS, r.world, dt, { others: this.#others(d, dt), snow: r.roadSnow ?? 0, wetness: r.systems.weather?.wetness ?? 0 });
    v.driver = DRIVER; // still theirs: nobody else gets on
    if (fall.over) return;
    fall.t += dt;
    const there = Math.abs(v.speed) < 0.8;
    if (v.wrecked || ped && (ped.state === 'gone' || ped._hard) || fall.t > GIVE_UP) {
      fall.over = rival.gaveUp = true;
      rival.out = rival.time === null;
      if (ped) { peds.letGo(ped); fall.ped = null; }
      return;
    }
    if (ped) {
      if (ped.state === 'down') return;
      if (!there || hypot(v.x - ped.x, v.z - ped.z) > 1.35) {
        const cue = ped._cue;
        if (cue) { cue.do = 'go'; cue.x = v.x; cue.z = v.z; cue.pace = 3.6; }
        return;
      }
      peds.mount(ped);
    } else if (!there || fall.t < BACK_ON) return;
    d.fall = null;
    rival.still = rival.reversing = 0;
    rival.s = lineAt(this.own.line, v.x, v.z, rival.s, 40, 60);
  }

  /** Far from everyone: along the line, gaining and losing speed as the car would. */
  #glide(d, control, dt) {
    const { rival, v } = d, spec = vehicleSpec(v);
    const change = control.target > v.speed ? spec.accel * Math.max(0.15, 1 - (v.speed / spec.topSpeed) ** 2) : -spec.brake * 0.8;
    v.speed = change > 0 ? Math.min(control.target, v.speed + change * dt) : Math.max(control.target, v.speed + change * dt);
    rival.s += v.speed * dt;
    this.#set(d, v.speed);
  }

  /** On the line where its driver is. */
  #set({ rival, v }, speed) {
    linePose(this.own.line, rival.s, rival.side, v);
    v.y = this.r.world.heightAt(v.x, v.z, v.y || undefined);
    v.speed = speed;
    v.lat = v.yawRate = v.pitch = v.roll = v.steer = 0;
    rival.still = 0;
  }

  // ---------- driven in another player's game ----------

  /** Rows for the others, a few times a second, or null: [car, x, z, heading, speed, gate, time]. */
  rows(dt) {
    this.tellIn -= dt;
    if (!this.own || this.tellIn > 0) return null;
    this.tellIn = TELL_EVERY;
    return this.own.drivers.map(({ rival, v }) => [rival.slot * 1000 + RIVAL_KINDS.indexOf(v.kind) + (v.fallen ? FALLEN : 0), v.colour, Math.round(v.x * 10), Math.round(v.z * 10),
      Math.round(wrap(v.heading) * 100), Math.round(v.speed * 10), rival.gate(this.own.line), rival.out ? -1 : rival.time ?? 0]);
  }

  /** Somebody else's rivals, as their game last told it. */
  show(raceId, from, rows, now) {
    const { r } = this;
    let race = this.shown.get(raceId);
    if (!race) {
      if ([...this.shown.values()].some((o) => o.from === from)) return null; // one race at a time each
      this.shown.set(raceId, race = { from, cars: new Map() });
    }
    race.at = now;
    const kept = new Set();
    for (const [car, colour, x, z, heading, speed, gate, time] of rows) {
      const slot = Math.floor(car / 1000), kind = RIVAL_KINDS[car % FALLEN];
      if (!kind || !r.world.inBounds(x / 10, z / 10)) continue;
      kept.add(slot);
      let c = race.cars.get(slot);
      if (!c) race.cars.set(slot, c = { v: this.#car(raceId, slot, kind, colour, x / 10, z / 10, heading / 100) });
      Object.assign(c, { x: x / 10, z: z / 10, heading: heading / 100, speed: speed / 10, age: 0, gate, time, fallen: car % 1000 >= FALLEN });
    }
    for (const [slot, c] of race.cars) if (!kept.has(slot)) { this.#drop(c.v); race.cars.delete(slot); }
    return race;
  }

  forget(raceId) {
    const race = this.shown.get(raceId);
    for (const c of race?.cars.values() ?? []) this.#drop(c.v);
    this.shown.delete(raceId);
  }

  /** Smooth movement between two messages; rivals nobody tells of any more go. */
  follow(dt, now) {
    for (const [id, race] of this.shown) {
      if (now - race.at > LOST) { this.forget(id); continue; }
      const k = 1 - Math.exp(-dt * 7);
      for (const c of race.cars.values()) {
        const { v } = c;
        c.age = Math.min(0.6, c.age + dt);
        const x = c.x + Math.sin(c.heading) * c.speed * c.age, z = c.z - Math.cos(c.heading) * c.speed * c.age;
        const jump = hypot(x - v.x, z - v.z) > 25;
        const step = jump ? 1 : k;
        v.x += Math.sin(c.heading) * c.speed * dt * (jump ? 0 : 1);
        v.z -= Math.cos(c.heading) * c.speed * dt * (jump ? 0 : 1);
        v.x += (x - v.x) * step;
        v.z += (z - v.z) * step;
        const turn = wrap(c.heading - v.heading) * step;
        v.heading = wrap(v.heading + turn);
        v.speed = c.speed;
        if (VEHICLES[v.kind].bike) lean(v, c.fallen, jump || !(dt > 0) ? 0 : turn / dt, dt);
        v.y = this.r.world.heightAt(v.x, v.z, v.y || undefined);
      }
    }
  }

  // ---------- the rest of the town ----------

  /** Traffic gives way to them, people get out of their way and turn their heads (roam.js systemsContext). */
  context(ctx, mine = null) {
    for (const v of this.cars()) {
      const m = pedestrianMover(v, VEHICLES[v.kind]);
      if (Math.abs(v.speed) < 0.5) m.empty = true; // standing: drivers go round it
      ctx.obstacles.push(m);
      ctx.movers.push(m);
      if (this.own?.over === null || this.shown.size) hurry(ctx, v);
    }
    if (mine) hurry(ctx, mine);
  }
}

/** Horns behind them: drivers near somebody racing pull over as they do for a siren. One who stands holds nobody up. */
function hurry(ctx, v) {
  if (v.speed > 5) (ctx.sirens ??= []).push({ x: v.x, z: v.z, heading: v.heading, speed: v.speed, reach: HORNS });
}

/** How another game's bike leans, worked out from its way: rows carry the heading only. */
function lean(v, fallen, yaw, dt) {
  const s = VEHICLES[v.kind], to = fallen ? s.restLean * (Math.sign(v.lean) || 1) : clamp(Math.atan(yaw * v.speed / 9.81), -s.leanMax, s.leanMax);
  v.lean = (v.lean ?? 0) + (to - (v.lean ?? 0)) * (1 - Math.exp(-dt * 6));
  v.roll = v.lean;
  v.stand = 0;
  v.foot = !fallen && v.speed < 0.8 ? -1 : 0;
}

const HELD = Object.freeze({ throttle: 0, brake: 1, steer: 0, handbrake: false });
const NO_HANDS = Object.freeze({});
const NOBODY = Object.freeze([]);
const POSE = { x: 0, z: 0, heading: 0 };

/** vehicle.js groundHold for one world, as raceLine() wants it. */
export const holdOf = (world) => (x, z) => groundHold(world, x, z);
