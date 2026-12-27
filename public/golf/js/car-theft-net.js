// Car theft over the shared room (roam-net.js live events of kind 'ct', additive: older clients ignore the kind and
// the relay forwards it untouched; it stays under the relay's 1024 bytes and well under its 10 events a second).
//
// Each client sends what it did to cars: door glass (cracked, crazed, gone), doors swinging, an alarm going, a car
// hotwired, sold to the chop shop (gone) or resprayed with new plates. A thief also sends the theft under way (which
// car, which kind of theft, how far through it, which side), so everyone sees them kneel at the sill and hotwire it.
// People are the host's (peds.js runs there): a guest's carjack victims, startled passers-by, neighbours and the
// owner running out are asked of the host, which spawns them as peds and sends back who is in a fight with whom.
//
// Wire (v 1):
//   c: [[id, glassL 0..10, glassR 0..10, door bits, alarm age ds or -1, flags, colour?, plate?], ...]
//      flags: 1 hotwired, 2 window broken, 4 gone (sold), 8 resprayed (colour and plate follow)
//   j: [car id, plan, t cs, side, flags] the sender's theft in progress (flags 1 gun), or 0 when it ends
//   o: [[ped id, fighting 0/1, cs since their last blow began], ...] host: people in a fist fight (combat-foes.js)
//   a: [[ped id, player id, 1 kneeling + 2 behind something], ...] host: people pointing a pistol at that player
//   h: [player id, damage, x, z] host: one of their blows landed on that player
//   q: [request, ...numbers] guest to host: people to spawn (see CarTheft.serve)
import { BEATS } from './car-theft-rules.js';

export const NET = Object.freeze({ kind: 'ct', version: 1, period: 0.3, refresh: 12, jobEvery: 1, maxBytes: 1000, rows: 16 });
export const PLANS = Object.freeze(['locked', 'unlocked', 'keys', 'lockedIn', 'unlockedIn', 'jack', 'gunpoint', 'bike', 'bikeKeys', 'bikeJack', 'bikeGunpoint']);
export const REQUESTS = Object.freeze(['startle', 'alarm', 'jack', 'gun', 'bail']);
const FLAG = Object.freeze({ hotwired: 1, broken: 2, gone: 4, sprayed: 8 });

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const carId = (v) => typeof v === 'string' && v.length <= 40 && /^(park|traffic):\d{1,10}$/.test(v);
const plateOk = (v) => typeof v === 'string' && /^[A-Z0-9 ·-]{3,10}$/.test(v);
const cm = (v) => Math.round(v * 100) / 100;

/** A car's state as a wire row (`now`: the game clock, for the alarm's age). */
export function packCar(st, now = 0) {
  const doors = (st.doorTo[0] ? 1 : 0) | (st.doorTo[1] ? 2 : 0) | (st.doorTo[2] ? 4 : 0) | (st.doorTo[3] ? 8 : 0);
  const flags = (st.hotwired ? FLAG.hotwired : 0) | (st.broken ? FLAG.broken : 0) | (st.gone ? FLAG.gone : 0) | (st.sprayed ? FLAG.sprayed : 0);
  const alarm = st.alarm ? Math.max(0, Math.min(3000, Math.round((now - st.alarm.t0) * 10))) : -1;
  const row = [st.id, Math.round(st.glass.left * 10), Math.round(st.glass.right * 10), doors, alarm, flags];
  if (st.sprayed) row.push(st.colour >>> 0 & 0xffffff, st.plate);
  return row;
}

/** A wire row read back (null if it is not one). */
export function unpackCar(row) {
  if (!Array.isArray(row) || row.length < 6 || row.length > 8) return null;
  const [id, gl, gr, doors, alarm, flags, colour, plate] = row;
  if (!carId(id) || !int(gl, 0, 10) || !int(gr, 0, 10) || !int(doors, 0, 15) || !int(alarm, -1, 3000) || !int(flags, 0, 15)) return null;
  const sprayed = !!(flags & FLAG.sprayed);
  if (sprayed && (!int(colour, 0, 0xffffff) || !plateOk(plate))) return null;
  return {
    id, glass: { left: gl / 10, right: gr / 10 }, doors: [doors & 1, (doors >> 1) & 1, (doors >> 2) & 1, (doors >> 3) & 1],
    alarm: alarm >= 0 ? alarm / 10 : null, hotwired: !!(flags & FLAG.hotwired), broken: !!(flags & FLAG.broken),
    gone: !!(flags & FLAG.gone), sprayed, colour: sprayed ? colour : null, plate: sprayed ? plate : null,
  };
}

/** The theft under way as a wire row. */
export function packJob(job) {
  const plan = PLANS.indexOf(job.plan);
  if (plan < 0 || !carId(job.carId)) return 0;
  return [job.carId, plan, Math.round(job.t * 100), job.side < 0 ? -1 : 1, job.gun ? 1 : 0];
}

export function unpackJob(row) {
  if (row === 0) return 0;
  if (!Array.isArray(row) || row.length !== 5) return null;
  const [id, plan, t, side, flags] = row;
  if (!carId(id) || !int(plan, 0, PLANS.length - 1) || !int(t, 0, 6000) || (side !== -1 && side !== 1) || !int(flags, 0, 1)) return null;
  return { carId: id, plan: PLANS[plan], beats: BEATS[PLANS[plan]], t: t / 100, side, gun: !!flags };
}

/** A guest's request for people as a wire row: [request index, ...numbers rounded to cm]. */
export function packRequest(kind, values) {
  const k = REQUESTS.indexOf(kind);
  if (k < 0 || !values.every(num)) return null;
  return [k, ...values.map(cm)];
}

export function unpackRequest(row) {
  if (!Array.isArray(row) || row.length < 3 || row.length > 16 || !int(row[0], 0, REQUESTS.length - 1)) return null;
  if (!row.every(num) || row.slice(1).some((v) => Math.abs(v) > 1e6)) return null;
  return { kind: REQUESTS[row[0]], values: row.slice(1) };
}

/** A whole message, rows trimmed to stay under the relay's size. */
export function packMessage({ cars = [], job, owners = [], guns = [], hit = null, requests = [] }) {
  const msg = { k: NET.kind, v: NET.version };
  if (job !== undefined) msg.j = job;
  if (owners.length) msg.o = owners.slice(0, 8);
  if (guns.length) msg.a = guns.slice(0, 4);
  if (hit) msg.h = hit;
  if (requests.length) msg.q = requests.slice(0, 4);
  msg.c = [];
  let size = JSON.stringify(msg).length;
  for (const row of cars) {
    const n = JSON.stringify(row).length + 1;
    if (size + n > NET.maxBytes || msg.c.length >= NET.rows) break;
    msg.c.push(row);
    size += n;
  }
  if (!msg.c.length) delete msg.c;
  return msg;
}

/** Validate a received message; null if it is not a version this client reads. */
export function readMessage(msg) {
  if (!msg || typeof msg !== 'object' || msg.k !== NET.kind || msg.v !== NET.version) return null;
  const out = { cars: [], job: undefined, owners: [], guns: [], hit: null, requests: [] };
  if (Array.isArray(msg.c)) for (const row of msg.c.slice(0, NET.rows)) { const c = unpackCar(row); if (c) out.cars.push(c); }
  if (msg.j !== undefined) { const j = unpackJob(msg.j); if (j !== null) out.job = j; }
  if (Array.isArray(msg.o)) {
    for (const o of msg.o.slice(0, 8)) if (Array.isArray(o) && o.length === 3 && int(o[0], 0, 2 ** 31 - 1) && int(o[1], 0, 1) && int(o[2], 0, 6000)) out.owners.push({ id: o[0], fight: !!o[1], since: o[2] / 100 });
  }
  if (Array.isArray(msg.a)) {
    for (const a of msg.a.slice(0, 4)) if (Array.isArray(a) && a.length === 3 && int(a[0], 0, 2 ** 31 - 1) && typeof a[1] === 'string' && a[1].length <= 64 && int(a[2], 0, 3)) out.guns.push({ id: a[0], to: a[1], kneel: !!(a[2] & 1), hid: !!(a[2] & 2) });
  }
  if (Array.isArray(msg.h) && msg.h.length === 4 && typeof msg.h[0] === 'string' && msg.h[0].length <= 64 && int(msg.h[1], 1, 30) && num(msg.h[2]) && num(msg.h[3])) {
    out.hit = { to: msg.h[0], damage: msg.h[1], x: msg.h[2], z: msg.h[3] };
  }
  if (Array.isArray(msg.q)) for (const q of msg.q.slice(0, 4)) { const r = unpackRequest(q); if (r) out.requests.push(r); }
  return out;
}

/**
 * The live side: collects changes from the CarTheft controller and sends them; applies what others send.
 * Needs roam.net (sendLiveEv, online, isHost, me) and roam-net.js emitting 'remote-theft' for kind 'ct'.
 */
export class TheftNet {
  constructor(theft) {
    this.theft = theft;
    this.roam = theft.roam;
    this.dirty = new Set();
    this.requests = [];
    this.owners = [];
    this.hit = null;
    this.clock = 0;
    this.refreshIn = NET.refresh;
    this.jobIn = 0;
    this.sentJob = false;
    /** @type {Map<string, {job: object, at: number}>} theft under way by remote player id */
    this.jobs = new Map();
    /** @type {Map<number, {fight: boolean, at: number}>} people in a fist fight, from the host */
    this.fists = new Map();
    /** @type {Map<number, {to: string, gun: string, kneel: boolean, hid: boolean, seen: number}>} people with a pistol out, from the host */
    this.armed = new Map();
    this.soon = false;
    this.roam.on?.('remote-theft', (e) => this.receive(e?.msg, e?.remote));
  }

  get online() { return !!this.roam.net?.online; }
  get me() { return this.roam.net?.me ?? this.roam.playerId; }

  /** A car changed here: send it. */
  mark(st) {
    st.changed = this.roam.time;
    st.local = true;
    if (this.online) this.dirty.add(st.id);
  }

  /** People for the host to spawn. Returns false when this client is the host (it does it itself). */
  ask(kind, values) {
    if (!this.online || this.roam.systems?.authority === 'host') return false;
    const row = packRequest(kind, values);
    if (row) this.requests.push(row);
    return true;
  }

  /** Host: a blow has just begun; the player it is meant for should see it in time. */
  nudge() { this.soon = true; }

  /** Host: somebody's punch landed on a remote player. */
  punch(to, damage, x, z) {
    if (this.online) this.hit = [String(to), Math.round(damage), cm(x), cm(z)];
  }

  step(dt) {
    if (!this.online) { this.dirty.clear(); this.requests.length = 0; this.hit = null; return; }
    const t = this.theft;
    this.clock -= dt;
    this.refreshIn -= dt;
    this.jobIn -= dt;
    const job = t.netJob();
    const jobDue = job ? this.jobIn <= 0 : this.sentJob;
    const foes = this.roam.systems?.authority === 'host' ? this.roam.foes : null, hostOwners = foes?.fistRows() ?? [], guns = foes?.gunRows() ?? [];
    if (this.refreshIn <= 0) {
      this.refreshIn = NET.refresh;
      // Late joiners: whatever this client did to cars lately.
      const mine = [...t.cars.values()].filter((st) => st.local && this.roam.time - (st.changed ?? -Infinity) < 600)
        .sort((a, b) => b.changed - a.changed).slice(0, NET.rows);
      for (const st of mine) this.dirty.add(st.id);
    }
    const urgent = this.requests.length || this.hit || (this.soon && hostOwners.length);
    this.soon = false;
    if (this.clock > 0 && !urgent) return;
    if (!this.dirty.size && !jobDue && !urgent && !hostOwners.length && !guns.length) return;
    if (!this.dirty.size && !jobDue && !urgent && this.clock > -0.7) return; // people in a fight alone: a slower beat
    this.clock = NET.period;
    const cars = [];
    for (const id of this.dirty) { const st = t.cars.get(id); if (st) cars.push(packCar(st, this.roam.time)); }
    const msg = packMessage({ cars, job: jobDue ? (job ? packJob(job) : 0) : undefined, owners: hostOwners, guns, hit: this.hit, requests: this.requests });
    if (!this.roam.net.sendLiveEv(msg)) return;
    const sent = new Set((msg.c ?? []).map((row) => row[0]));
    for (const id of sent) this.dirty.delete(id);
    if (jobDue) { this.sentJob = !!job; this.jobIn = NET.jobEvery; }
    this.requests.length = 0;
    this.hit = null;
  }

  receive(raw, remote) {
    const msg = readMessage(raw);
    if (!msg || !remote?.id) return;
    const t = this.theft, now = this.roam.time;
    for (const c of msg.cars) t.applyRemote(c);
    if (msg.job === 0) this.jobs.delete(remote.id);
    else if (msg.job) this.jobs.set(remote.id, { job: msg.job, at: now - msg.job.t });
    for (const o of msg.owners) this.fists.set(o.id, { fight: o.fight, at: now - o.since, seen: now });
    for (const a of msg.guns) this.armed.set(a.id, { to: a.to, gun: 'pistol', kneel: a.kneel, hid: a.hid, seen: now });
    if (msg.hit && msg.hit.to === this.me) this.roam.foes?.hitMe(msg.hit.damage, msg.hit.x, msg.hit.z);
    if (this.roam.systems?.authority === 'host') for (const q of msg.requests) t.serve(q.kind, q.values, remote.id);
  }

  /** The remote thief's theft under way, its clock running on here (null when there is none or it is over). */
  jobOf(rid) {
    const e = this.jobs.get(rid);
    if (!e) return null;
    const t = this.roam.time - e.at;
    const end = e.job.beats.reduce((s, [, d]) => s + d, 0);
    if (t > end + 1.5) { this.jobs.delete(rid); return null; }
    e.job.t = t;
    return e.job;
  }
}
