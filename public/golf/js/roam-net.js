// The shared world: glue between free roam (roam.js) and a room session (net.js). Sends the local
// player and their vehicle, draws and collides with everyone else, runs or follows the host's
// traffic and pedestrians, keeps one driver per vehicle, and carries golf invitations. No DOM and no
// three.js here (hud-net.js draws the panel and name tags), so it runs under node:test with fakes.
import { unpackPlayer, unpackVehicle, packVehicle, Interp, authorityOf, VEHICLE_KINDS } from './roam-sync.js';
import { newVehicle, newHeli, VEHICLES } from './vehicle.js';
import { MatchSession, newKey, WORLD_PLAYER_LIMIT } from './net.js';
import { canFight } from './combat.js';
import { PUNCH_SECONDS } from './street-encounters.js';
import { roundLength } from './rules.js';

export const NET = Object.freeze({
  posHz: 10, // my player (and vehicle) per second
  entHz: 5, // host snapshots per second (the relay allows 8)
  maxRemote: WORLD_PLAYER_LIMIT - 1,
  inviteRange: 80, // metres
  inviteMs: 30000,
  releaseGraceMs: 3000, // after I leave a vehicle, the host's copy does not pull mine back for this long
  caps: Object.freeze({ tr: 60, pd: 60, mv: 40, cp: 8, ph: 60 }),
});

const MARGIN = 50;
const TAU = Math.PI * 2;
const CART_COLOUR = 0xf1f0ea;
const MATCH_ID = /^[A-Za-z0-9_-]{1,24}$/;
const VEHICLE_ID = /^(?:(?:park|cart|heli|traffic):\d{1,9}|golf:p\d{1,2}|garage:p[1-9]\d?:[0-3])$/;
const WORLD_VEHICLE_ID = /^(?:(?:park|cart|heli|traffic):\d{1,9}|garage:p[1-9]\d?:[0-3])$/;
const COP_ID = /^police-\d{1,9}$/;
const REMOTE_ID = /^p\d{1,2}$/;
const MODE_NAMES = ['foot', 'vehicle', 'swim', 'interior', 'golf', 'down'];
// Control characters, line/paragraph separators and invisible formatting (bidi overrides, zero widths).
const UNSAFE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

const num = (v) => typeof v === 'number' && Number.isFinite(v);
const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const cm = (v) => Math.round(v * 100) / 100;
const mrad = (v) => Math.round(v * 1000) / 1000;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrap = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const seatNo = (id) => (typeof id === 'string' && /^p\d+$/.test(id) ? Number(id.slice(1)) : 999);
const maxHealth = (kind) => VEHICLES[kind]?.health ?? 100;
const vector = (a) => Array.isArray(a) && a.length === 3 && a.every(num);

/** A display name: invisible and control characters removed, trimmed, at most 16 characters, 'Player' when empty. */
export function cleanName(s) {
  if (typeof s !== 'string') return 'Player';
  return [...s.replace(UNSAFE, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim() || 'Player';
}

// ---------- the host's snapshot on the wire ----------

/**
 * The host's ambient world for the wire: `{t, tr, pd, mv}`. `tr` and `pd` are the full traffic.js and
 * peds.js snapshot entries (so the next host can carry on exactly), with their long fractions rounded;
 * `mv` lists unattended vehicles players have moved, `[id, kind, x, y, z, heading, colour, health %, wrecked]`.
 * @param {{time: number, cars: Array[], peds: Array[]}} snap Systems.snapshot()
 * @param {Array[]} moved
 */
export function packEnt(snap, moved = [], pedHealth = []) {
  const tr = (snap.cars ?? []).slice(0, NET.caps.tr).map((e) => {
    const c = e.slice();
    c[3] = Math.floor(c[3] * 100) / 100; // s: never past the end of its path
    c[4] = cm(c[4]);
    c[8] = mrad(c[8]);
    return c;
  });
  const cp = (snap.police ?? []).slice(0, NET.caps.cp)
    .map(([id, x, z, h, speed, state, suspect, hp]) => [id, cm(x), cm(z), mrad(wrap(h)), cm(speed), state, suspect, cm(hp)]);
  return { t: mrad(snap.time ?? 0), tr, pd: (snap.peds ?? []).slice(0, NET.caps.pd), mv: moved.slice(0, NET.caps.mv),
    n: snap.nextCar, cp, ph: pedHealth.slice(0, NET.caps.ph) };
}

const inBox = (x, z, b) => num(x) && num(z) && x >= b.minX - MARGIN && x <= b.maxX + MARGIN && z >= b.minZ - MARGIN && z <= b.maxZ + MARGIN;

function carEntry(e) {
  if (!Array.isArray(e) || e.length < 10 || e.length > 40) return false;
  if (!int(e[0], 0, 2 ** 31 - 1) || typeof e[1] !== 'string' || e[1].length > 16) return false;
  for (let i = 2; i < e.length; i++) if (!num(e[i])) return false;
  return e[3] >= 0 && e[4] >= 0 && e[4] <= 90;
}

function pedEntry(e, b) {
  if (!Array.isArray(e) || e.length < 6 || e.length > 11) return false;
  const [id, x, z, h, state, look] = e;
  if (!int(id, 1, 2 ** 31 - 1) || !inBox(x, z, b) || !num(h) || !int(state, 0, 4)) return false;
  if (!Array.isArray(look) || look.length !== 4 || !look.every((v) => int(v, 0, 255))) return false;
  return e.slice(6).every(num);
}

function movedEntry(e, b) {
  if (!Array.isArray(e) || e.length !== 9) return false;
  const [id, kind, x, y, z, h, colour, hp, wrecked] = e;
  return typeof id === 'string' && WORLD_VEHICLE_ID.test(id) && int(kind, 0, VEHICLE_KINDS.length - 1) && inBox(x, z, b)
    && num(y) && Math.abs(y) < 10000 && num(h) && int(colour, 0, 0xffffff) && num(hp) && hp >= 0 && hp <= 100 && (wrecked === 0 || wrecked === 1);
}

function copEntry(e, b) {
  if (!Array.isArray(e) || e.length !== 8) return false;
  const [id, x, z, h, speed, state, suspect, hp] = e;
  return typeof id === 'string' && COP_ID.test(id) && inBox(x, z, b) && num(h) && Math.abs(h) <= Math.PI + 0.01
    && num(speed) && Math.abs(speed) <= 60 && int(state, 0, 2) && (suspect === null || typeof suspect === 'string' && REMOTE_ID.test(suspect))
    && num(hp) && hp >= 0 && hp <= maxHealth('police');
}

/**
 * Read a host snapshot. Null when it is not one; otherwise each list is cut to its cap and malformed,
 * out-of-world or duplicate entries are dropped on their own (traffic.js and peds.js check the rest).
 * @param {*} e
 * @param {{minX: number, maxX: number, minZ: number, maxZ: number}} bounds
 */
export function unpackEnt(e, bounds) {
  if (!plain(e) || !num(e.t) || e.t < 0 || !bounds) return null;
  const out = { t: e.t, n: int(e.n, 1, 2 ** 31 - 1) ? e.n : null };
  const checks = { tr: carEntry, pd: (x) => pedEntry(x, bounds), mv: (x) => movedEntry(x, bounds), cp: (x) => copEntry(x, bounds),
    ph: (x) => Array.isArray(x) && x.length === 2 && int(x[0], 1, 2 ** 31 - 1) && num(x[1]) && x[1] >= 0 && x[1] <= 100 };
  for (const k of Object.keys(checks)) {
    const list = e[k] ?? [];
    if (!Array.isArray(list)) return null;
    const seen = new Set();
    out[k] = [];
    for (const x of list.slice(0, NET.caps[k])) {
      if (!checks[k](x) || seen.has(x[0])) continue;
      seen.add(x[0]);
      out[k].push(x);
    }
  }
  return out;
}

// ---------- golf invitations ----------

/**
 * One player's side of a golf invitation, as a pure state machine (times in ms passed in).
 * States: idle, out (I invited), in (I was invited), accepted (waiting for the match), playing.
 * Messages are the `ev` payloads `{k: 'inv'|'inv-re'|'inv-x', to, id, ...}`.
 */
export class InviteFlow {
  constructor({ me, timeout = NET.inviteMs }) {
    this.me = me;
    this.timeout = timeout;
    this.state = { kind: 'idle' };
  }

  /** Invite `to`; returns the message to send, or null when another invitation is open. */
  invite(to, now, id, holes = 9) {
    if (this.state.kind !== 'idle' || typeof to !== 'string' || to === this.me || !MATCH_ID.test(id)) return null;
    const h = roundLength(holes);
    this.state = { kind: 'out', id, to, holes: h, until: now + this.timeout };
    return { k: 'inv', to, id, holes: h };
  }

  /**
   * A message from `from`. Returns what to do: {show: 'prompt'} for a new invitation, {reply} to send
   * at once (busy), {start: true} when my invitation was accepted, {declined}, {cancelled}, or {}.
   */
  receive(msg, from, now) {
    if (!plain(msg) || msg.to !== this.me || typeof msg.id !== 'string' || !MATCH_ID.test(msg.id) || typeof from !== 'string') return {};
    const s = this.state;
    if (msg.k === 'inv') {
      if (s.kind !== 'idle') return { reply: { k: 'inv-re', to: from, id: msg.id, ok: false } };
      this.state = { kind: 'in', id: msg.id, from, holes: roundLength(msg.holes), until: now + this.timeout };
      return { show: 'prompt' };
    }
    if (msg.k === 'inv-re' && s.kind === 'out' && s.id === msg.id && s.to === from) {
      if (msg.ok === true) { this.state = { kind: 'playing', id: s.id, with: from, holes: s.holes, host: true }; return { start: true }; }
      this.state = { kind: 'idle' };
      return { declined: true };
    }
    if (msg.k === 'inv-x' && (s.kind === 'in' || s.kind === 'accepted') && s.id === msg.id && s.from === from) {
      this.state = { kind: 'idle' };
      return { cancelled: true };
    }
    return {};
  }

  /** Accept the open invitation; returns the reply to send, or null. */
  accept(now) {
    const s = this.state;
    if (s.kind !== 'in') return null;
    this.state = { ...s, kind: 'accepted', until: now + this.timeout };
    return { k: 'inv-re', to: s.from, id: s.id, ok: true };
  }

  /** Decline the open invitation; returns the reply to send, or null. */
  decline() {
    const s = this.state;
    if (s.kind !== 'in' && s.kind !== 'accepted') return null;
    this.state = { kind: 'idle' };
    return { k: 'inv-re', to: s.from, id: s.id, ok: false };
  }

  /** Withdraw my invitation; returns the message to send, or null. */
  cancel() {
    const s = this.state;
    if (s.kind !== 'out') return null;
    this.state = { kind: 'idle' };
    return { k: 'inv-x', to: s.to, id: s.id };
  }

  /** The room announced a match: true when it is the one I accepted (then I am playing). */
  match(ev) {
    const s = this.state;
    if (s.kind !== 'accepted' || !plain(ev) || ev.id !== s.id || ev.from !== s.from || !Array.isArray(ev.members) || !ev.members.includes(this.me)) return false;
    this.state = { kind: 'playing', id: s.id, with: s.from, holes: s.holes, host: false };
    return true;
  }

  /** 'expired' when an open invitation has run out (back to idle). */
  tick(now) {
    const s = this.state;
    if ((s.kind === 'out' || s.kind === 'in' || s.kind === 'accepted') && now > s.until) {
      this.state = { kind: 'idle' };
      return 'expired';
    }
    return null;
  }

  /** The other player has gone: drop anything open with them. */
  gone(id) {
    const s = this.state;
    if ((s.kind === 'out' && s.to === id) || ((s.kind === 'in' || s.kind === 'accepted') && s.from === id)) { this.state = { kind: 'idle' }; return true; }
    return false;
  }

  end() { this.state = { kind: 'idle' }; }
}

// ---------- the shared world ----------

const newInterp = () => new Interp({ angles: [3], position: [0, 1, 2] });

/**
 * Free roam in a shared room. Construct once with the Roam; attach a session to go online and
 * detach to play alone. Seams used on the Roam: on('tick'|'draw-people'|'enter'|'exit'|'golf-end'),
 * roam.net (bodies for vehicle physics, context() for the ambient systems), wire(), vehicleWire(),
 * vehicles, systems, startGolf(holes, {session, seed}), game, target, player.
 */
export class RoamNet {
  /**
   * @param {object} roam
   * @param {{bounds: object, now?: () => number, tags?: {update: Function}|null}} opts
   */
  constructor(roam, { bounds, now = () => performance.now(), tags = null }) {
    this.roam = roam;
    this.bounds = bounds;
    this.now = now;
    this.tags = tags;
    this.session = null;
    this.reconnecting = false;
    this.offs = [];
    /** @type {Map<string, object>} other players by seat id */
    this.remote = new Map();
    this.bodies = [];
    this.authority = 'host';
    this.savedMaxCars = null;
    this.pendingEnt = null;
    this.lastEntAt = null;
    this.releasedAt = new Map();
    this.robSequence = 0;
    this.pendingRob = null;
    this.allowInvites = true;
    this.invites = new InviteFlow({ me: null });
    this.match = null;
    this.listeners = new Set();
    this.sentPosAt = -Infinity;
    this.sentEntAt = -Infinity;
    this.traffic = { in: 0, out: 0, since: now(), inBps: 0, outBps: 0 };
    roam.net = this;
    roam.on('tick', (dt) => this.tick(dt));
    roam.on('draw-people', (people) => this.drawPeople(people));
    roam.on('enter', (e) => this.onEnter(e));
    roam.on('exit', (e) => this.onExit(e));
    roam.on('golf-start', () => this.syncPosition());
    roam.on('golf-end', () => { this.onGolfEnd(); this.syncPosition(); });
    roam.on('down', () => this.syncPosition());
    roam.on('respawn', () => this.syncPosition());
    roam.on('fire', (e) => this.onFire(e));
    roam.on('hit', (e) => this.onRam(e));
  }

  /** Called with no argument whenever the player list, host, invitation or connection changes. */
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  changed() { for (const fn of this.listeners) { try { fn(); } catch (err) { console.error(err); } } }

  get online() { return !!this.session && !this.reconnecting; }
  get isHost() { return this.online && authorityOf(this.session.players, this.session.host) === this.session.me; }
  get me() { return this.session?.me ?? null; }

  // ---------- session ----------

  /** Go online with a RoomSession (or anything with its surface). Replaces any previous session. */
  attach(session) {
    if (this.session) this.detach();
    this.session = session;
    this.reconnecting = false;
    this.sentPosAt = this.sentEntAt = -Infinity;
    this.invites = new InviteFlow({ me: session.me });
    const on = (t, fn) => this.offs.push(session.on(t, (m) => { this.count('in', m); fn(m); }));
    on('players', () => this.syncPlayers());
    on('pos', (m) => this.onPos(m));
    on('ent', (m) => this.onEnt(m));
    on('ev', (m) => this.onEv(m));
    on('match', (m) => this.onMatch(m));
    on('reconnecting', () => {
      this.reconnecting = true;
      this.clearFollowedWorld();
      this.roam.setPlayerId?.('me');
      this.setAuthority('host');
      this.changed();
    });
    on('reconnected', () => {
      this.reconnecting = false;
      this.sentPosAt = this.sentEntAt = -Infinity;
      this.syncSnapshot();
      this.changed();
    });
    this.syncSnapshot();
    this.changed();
  }

  syncSnapshot() {
    const session = this.session;
    this.syncPlayers();
    const snap = session.snapshot ?? {};
    for (const [from, p] of Object.entries(snap.pos ?? {})) this.onPos({ from, p });
    if (snap.ent) {
      const snapshot = unpackEnt(snap.ent, this.bounds);
      if (snapshot && this.isHost) this.applyEnt(snapshot);
      else this.pendingEnt = snapshot;
    }
  }

  clearFollowedWorld() {
    this.pendingRob = null;
    for (const r of this.remote.values()) {
      this.release(r);
      r.state = null;
      r.drawn = null;
      r.interp = newInterp();
    }
    this.bodies = [];
    this.roam.setRemoteTargets?.([]);
    this.roam.setRemoteSuspects?.([]);
    this.tags?.update([]);
  }

  /** Back to playing alone: everyone else's vehicles become ordinary ones and this client runs the world. */
  detach() {
    for (const off of this.offs) off();
    this.offs = [];
    this.clearFollowedWorld();
    this.remote.clear();
    this.releasedAt.clear();
    this.invites.end();
    this.session = null;
    this.reconnecting = false;
    this.roam.setPlayerId?.('me');
    this.setAuthority('host');
    this.pendingEnt = null;
    this.lastEntAt = null;
    this.changed();
  }

  setAuthority(a) {
    const sys = this.roam.systems;
    if (a === this.authority) return;
    this.authority = a;
    this.pendingRob = null;
    if (a === 'host') {
      // Carry on from the newest snapshot held, spawning again from where the last host left off.
      if (this.pendingEnt) this.applyEnt(this.pendingEnt);
      this.pendingEnt = null;
      if (this.savedMaxCars !== null) sys.traffic.maxCars = this.savedMaxCars;
      this.savedMaxCars = null;
      for (const id of this.roam.vehicles.keys()) {
        if (id.startsWith('traffic:')) sys.traffic._id = Math.max(sys.traffic._id ?? 1, Number(id.slice(8)) + 1);
      }
      sys.setAuthority('host');
    } else {
      this.savedMaxCars = sys.traffic.maxCars;
      sys.traffic.maxCars = 0; // between snapshots the client moves cars on but never makes its own
      sys.setAuthority('client');
    }
    this.changed();
  }

  /** Bring remote players in line with the room's seats (seat order, at most NET.maxRemote). */
  syncPlayers() {
    const s = this.session;
    if (!this.online) return;
    this.roam.setPlayerId?.(s.me);
    this.invites.me = s.me;
    const others = (s.players ?? []).filter((p) => p && p.id !== s.me).slice(0, NET.maxRemote);
    const keep = new Set();
    for (const p of others) {
      let r = this.remote.get(p.id);
      if (!r) {
        r = { id: p.id, seat: seatNo(p.id), state: null, interp: newInterp(), vinterp: newInterp(), vehicleId: null, drawn: null, look: lookFor(p.id) };
        this.remote.set(p.id, r);
      }
      r.name = cleanName(p.name);
      r.color = typeof p.color === 'string' && /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#cccccc';
      r.connected = p.connected !== false;
      if (!r.connected) { this.release(r); r.state = null; r.drawn = null; r.interp = newInterp(); }
      keep.add(p.id);
    }
    for (const [id, r] of this.remote) {
      if (keep.has(id)) continue;
      this.release(r);
      this.remote.delete(id);
      for (const key of this.roam.vehicles.keys()) if (key.startsWith('garage:' + id + ':')) this.roam.vehicles.delete(key);
      if (this.invites.gone(id)) this.roam.hud?.toast?.(`${r.name} left`);
    }
    this.setAuthority(this.isHost ? 'host' : 'client');
    this.changed();
  }

  // ---------- receiving ----------

  protectedState(state) {
    return !state || state.protected || state.mode >= 3 || !!this.roam.world.safeZoneAt?.(state.x, state.z);
  }

  onPos(msg) {
    const r = this.remote.get(msg?.from);
    if (!r || !r.connected) return;
    const p = msg.p;
    if (!Array.isArray(p) || (p.length !== 10 && p.length !== 11)) return;
    const st = unpackPlayer(p.length === 11 ? p.slice(0, 10) : p, this.bounds);
    if (!st) return;
    const veh = p.length === 11 ? unpackVehicle(p[10], this.bounds) : null;
    const now = this.now();
    r.state = st;
    r.heat = (p[9] >> 2) & 3;
    r.lastAt = now;
    r.interp.push(now, [st.x, st.y, st.z, st.heading]);
    let want = null;
    if (st.mode === 1 && st.vehicleId !== null) want = String(st.vehicleId);
    else if (st.mode === 4 && veh && veh.id === `golf:${r.id}`) want = veh.id;
    if (r.vehicleId && r.vehicleId !== want) this.release(r);
    if (want) this.claim(r, want, veh && String(veh.id) === want ? veh : null);
  }

  /** Apply the first driver accepted by the relay, displacing any optimistic local entry. */
  claim(r, id, veh) {
    const roam = this.roam;
    if (!VEHICLE_ID.test(id)) return;
    const golf = id.startsWith('golf:');
    if (id.startsWith('garage:') && id.split(':')[1] !== r.id) return;
    if (golf && id !== `golf:${r.id}`) return; // nobody drives someone else's golf cart
    if (golf && this.match?.members.has(r.id)) { roam.vehicles.delete(id); return; } // the golf controller draws my partners
    const traffic = roam.systems.traffic;
    let v = roam.vehicles.get(id);
    let car = null;
    if (id.startsWith('traffic:')) car = traffic.takeCar(Number(id.slice(8))); // out of the ambient traffic everywhere
    if (v && v.driver && v.driver !== r.id) {
      if (v.driver === 'me') {
        this.rejectSeat(id, `${r.name} is driving that`);
      } else {
        const other = this.remote.get(v.driver);
        if (other) { other.vehicleId = null; other.vinterp = newInterp(); }
      }
    }
    if (!v) {
      const kind = veh?.kind ?? car?.kind;
      const at = veh ?? car;
      if (!kind || !at) return;
      v = this.makeVehicle(id, kind, at.x, at.z, at.heading, golf ? CART_COLOUR : car?.colour);
      if (!v) return;
      if (num(at.y)) v.y = at.y;
    }
    if (r.vehicleId !== id) r.vinterp = newInterp();
    v.driver = r.id;
    v.remote = true;
    v.protected = golf || this.protectedState(r.state);
    v.moved = true;
    r.vehicleId = id;
    this.releasedAt.delete(id);
    if (veh) {
      if (int(veh.colour, 0, 0xffffff)) v.colour = veh.colour;
      r.vinterp.push(this.now(), [veh.x, veh.y, veh.z, veh.heading, veh.pitch, veh.roll, veh.speed, veh.steer]);
      v.health = (veh.health / 100) * maxHealth(v.kind);
      v.wrecked = veh.health <= 0;
    }
  }

  /** `r` no longer drives their vehicle: it stays exactly where it is, an ordinary unattended vehicle. */
  release(r) {
    const id = r.vehicleId;
    r.vehicleId = null;
    r.vinterp = newInterp();
    if (!id) return;
    const v = this.roam.vehicles.get(id);
    if (!v || v.driver !== r.id) return;
    if (id.startsWith('golf:')) { this.roam.vehicles.delete(id); return; }
    v.driver = null;
    v.remote = false;
    v.protected = false;
  }

  makeVehicle(id, kind, x, z, heading, colour) {
    let v;
    try {
      v = kind === 'heli' ? newHeli([x, z], heading, { id }) : newVehicle(VEHICLES[kind] ? kind : 'car', [x, z], heading, { id, colour: int(colour, 0, 0xffffff) ? colour : undefined });
    } catch { return null; }
    v.y = this.roam.world.heightAt(x, z);
    this.roam.vehicles.set(id, v);
    return v;
  }

  onEnt(msg) {
    if (!this.session || msg?.from !== this.session.host || this.isHost) return;
    const e = unpackEnt(msg.e, this.bounds);
    if (e) this.pendingEnt = e;
  }

  /** Client: take the host's world (minus cars players have taken), and the vehicles players have moved. */
  applyEnt(e) {
    const roam = this.roam;
    const sys = roam.systems;
    const tr = e.tr.filter((c) => !roam.vehicles.has(`traffic:${c[0]}`));
    sys.traffic.applySnapshot(tr, e.t);
    if (e.n !== null) sys.traffic._id = Math.max(sys.traffic._id, e.n);
    sys.peds.applySnapshot(e.pd);
    sys.police?.applySnapshot(e.cp);
    if (roam.pedHealth) roam.pedHealth = new Map(e.ph);
    const now = this.now();
    for (const [id, kc, x, y, z, h, colour, hp, wrecked] of e.mv) {
      const kind = VEHICLE_KINDS[kc];
      let v = roam.vehicles.get(id);
      const fresh = !v;
      if (!v) v = this.makeVehicle(id, kind, x, z, h, colour);
      if (!v || v.driver || now - (this.releasedAt.get(id) ?? -Infinity) < NET.releaseGraceMs) continue;
      if (fresh || Math.hypot(v.x - x, v.z - z) > 1 || Math.abs(wrap(v.heading - h)) > 0.3) Object.assign(v, { x, y, z, heading: h, speed: 0 });
      v.colour = colour;
      v.health = (hp / 100) * maxHealth(v.kind);
      v.wrecked = wrecked === 1;
      v.moved = true;
    }
    this.lastEntAt = now;
  }

  onEv(msg) {
    if (!plain(msg)) return;
    if (msg.k === 'seat-denied' && msg.from === undefined) {
      this.rejectSeat(msg.v, 'That vehicle is unavailable');
      return;
    }
    const r = this.remote.get(msg.from);
    if (!r?.connected) return;
    if (msg.k === 'rob-ped') {
      if (!this.isHost || !int(msg.id, 1, 2 ** 31 - 1) || !int(msg.seq, 1, 2 ** 31 - 1)) return;
      const eligible = r.state?.mode === 0 && !this.protectedState(r.state) && this.now() - r.lastAt < 1500;
      const taken = eligible && this.roam.systems.peds.rob(msg.id, { ...r.state, id: r.id, mode: 'foot' });
      if (taken) this.publishEntities(true);
      this.sendLiveEv({ k: 'rob-result', to: r.id, id: msg.id, seq: msg.seq, taken: !!taken });
    } else if (msg.k === 'rob-result') {
      const req = this.pendingRob;
      if (!req || msg.to !== this.me || msg.from !== this.session?.host || msg.from !== req.host
          || msg.id !== req.id || msg.seq !== req.seq) return;
      this.pendingRob = null;
      if (msg.taken === true) void this.roam.collectPedestrianCash(req.id);
      else this.roam.hud?.toast?.('The pedestrian got away');
    } else if (msg.k === 'fire') {
      this.receiveFire(msg, r);
    } else if (msg.k === 'ram') {
      if (this.isHost && r.state?.mode === 1 && !this.protectedState(r.state)) this.roam.receiveRam?.(msg, r.vehicleId);
    } else if (msg.k === 'take') {
      if (!int(msg.id, 0, 2 ** 31 - 1)) return;
      const vid = `traffic:${msg.id}`;
      const v = this.roam.vehicles.get(vid);
      if (v?.driver === r.id && int(msg.c, 0, 0xffffff)) v.colour = msg.c;
    } else if (msg.k === 'exit') {
      if (typeof msg.v !== 'string' || r.vehicleId !== msg.v) return;
      const v = this.roam.vehicles.get(msg.v);
      const at = msg.at;
      if (v && Array.isArray(at) && at.length === 5 && at.every(num) && inBox(at[0], at[2], this.bounds) && Math.abs(at[4]) <= 90) {
        Object.assign(v, { x: at[0], y: at[1], z: at[2], heading: wrap(at[3]), speed: at[4] });
      }
      this.release(r);
    } else if (msg.k === 'inv' || msg.k === 'inv-re' || msg.k === 'inv-x') {
      const res = this.invites.receive(msg, msg.from, this.now());
      if (res.reply) this.sendEv(res.reply);
      if (res.show && !this.allowInvites) { this.declineInvite(); return; }
      if (res.show) this.roam.hud?.toast?.(`${r.name} invites you to golf`);
      if (res.start) this.startMatchAsHost(msg.from);
      if (res.declined) this.roam.hud?.toast?.(`${r.name} said no to golf`);
      if (res.cancelled) this.roam.hud?.toast?.(`${r.name} withdrew the invitation`);
      this.changed();
    }
  }

  receiveFire(msg, remote) {
    const roam = this.roam;
    if (!vector(msg.at) || !vector(msg.origin) || !vector(msg.dir) || !Array.isArray(msg.hits) || msg.hits.length > 8) return;
    if (remote.state && (remote.state.mode !== 0 || this.protectedState(remote.state))) return;
    const shooter = { x: msg.at[0], y: msg.at[1], z: msg.at[2] };
    if (!roam.world.inBounds(shooter.x, shooter.z)
      || !canFight(roam.world, [shooter.x, shooter.z]) || !canFight(roam.world, [msg.origin[0], msg.origin[2]])) return;
    if (!roam.receiveShot?.(msg)) return;
    remote.weapon = msg.weapon;
    if (msg.weapon === 'fist') remote.punchAt = roam.time;
    for (const row of msg.hits) {
      if (!Array.isArray(row) || row.length !== 5) continue;
      const [kind, id, damage, pellets, point] = row;
      const hit = { kind, id, damage, pellets, point, shooter, weapon: msg.weapon, from: msg.origin };
      if (kind === 'player' && id === this.me) roam.receiveHit?.(hit);
      if (kind === 'vehicle' && roam.player.mode === 'vehicle' && roam.player.vehicleId === id) roam.receiveVehicleHit?.(hit);
      else if (kind !== 'player' && this.isHost) roam.applyHit?.(hit);
    }
  }

  onMatch(ev) {
    if (!this.invites.match(ev)) return;
    const session = new MatchSession(this.session, { id: ev.id, members: ev.members, host: ev.host });
    const settings = plain(ev.settings) ? ev.settings : {};
    this.startMatch(session, { holes: roundLength(settings.holes), seed: num(settings.seed) ? settings.seed >>> 0 : 0 });
  }

  // ---------- my side ----------

  requestPedestrianCash(id) {
    if (!this.online || this.isHost || this.pendingRob?.until > this.now()) return;
    this.robSequence = this.robSequence % (2 ** 31 - 1) + 1;
    this.pendingRob = { id, seq: this.robSequence, host: this.session.host, until: this.now() + 2000 };
    this.syncPosition();
    this.sendLiveEv({ k: 'rob-ped', id, seq: this.robSequence });
  }

  publishEntities(immediate = false) {
    if (!this.isHost) return;
    const sys = this.roam.systems;
    const peds = new Set(sys.peds.peds.map((p) => p.id));
    const ph = [...(this.roam.pedHealth ?? [])].filter(([id]) => peds.has(id));
    const e = packEnt(sys.snapshot(), this.movedList(), ph);
    this.sentEntAt = this.now();
    if (immediate) this.session.sendEntNow(e);
    else this.session.sendEnt(e);
    this.count('out', { t: 'ent', e });
  }

  sendEv(payload) {
    if (!this.session) return;
    this.session.send('ev', payload);
    this.count('out', { t: 'ev', ...payload });
  }

  sendLiveEv(payload) {
    if (this.session?.sendLive('ev', payload)) this.count('out', { t: 'ev', ...payload });
  }

  syncPosition() {
    if (!this.online) return;
    const p = this.myWire();
    this.sentPosAt = this.now();
    this.session.sendPosNow(p);
    this.count('out', { t: 'pos', p });
  }

  onFire(e) {
    if (!this.online) return;
    this.syncPosition();
    const rows = e.hits.map((h) => [h.kind, h.id, Math.floor(h.damage * 1000) / 1000, h.pellets, h.point.map(mrad)]);
    this.sendLiveEv({ k: 'fire', weapon: e.weapon, origin: e.origin.map(mrad), dir: e.dir.map((v) => Math.round(v * 1e5) / 1e5), hits: rows });
  }

  onRam(e) {
    if (!this.online || this.isHost || e?.weapon !== 'vehicle' || e.kind !== 'ped' || !Number.isInteger(e.id) || !(e.damage > 0)) return;
    this.syncPosition();
    this.sendLiveEv({ k: 'ram', id: e.id, speed: cm(e.speed) });
  }

  rejectSeat(id, message) {
    if (this.roam.player.mode !== 'vehicle' || this.roam.player.vehicleId !== id) return;
    this.deniedSeat = id;
    try { this.roam.exitVehicle(); } finally { this.deniedSeat = null; }
    this.roam.hud?.toast?.(message);
  }

  onEnter(e) {
    const id = e?.vehicleId;
    if (typeof id !== 'string') return;
    this.releasedAt.delete(id);
    this.syncPosition();
    if (id.startsWith('traffic:')) {
      const v = this.roam.vehicles.get(id);
      this.sendLiveEv({ k: 'take', id: Number(id.slice(8)), c: v?.colour ?? 0 });
    }
  }

  onExit(e) {
    const id = e?.vehicleId;
    if (!this.online || typeof id !== 'string') return;
    const v = this.roam.vehicles.get(id);
    if (!v) return;
    if (this.deniedSeat !== id) {
      const now = this.now();
      for (const [released, time] of this.releasedAt) if (now - time >= NET.releaseGraceMs) this.releasedAt.delete(released);
      this.releasedAt.set(id, now);
      this.sendLiveEv({ k: 'exit', v: id, at: [cm(v.x), cm(v.y ?? 0), cm(v.z), mrad(wrap(v.heading)), cm(clamp(v.speed ?? 0, -90, 90))] });
    }
    this.syncPosition();
  }

  /** My player array, with my vehicle (or my golf cart during a round) as an 11th entry. */
  myWire() {
    const roam = this.roam;
    const p = roam.wire();
    p[9] |= (roam.heatState?.level ?? 0) << 2;
    const mode = roam.player.mode;
    let v = null;
    if (mode === 'vehicle') {
      const w = roam.vehicleWire();
      if (w) {
        const [id, kind, x, y, z, heading, pitch, roll, speed, steer, health] = w;
        const car = roam.vehicles?.get(id);
        v = packVehicle({ id, kind, colour: car?.garageFinish ? car.colour : undefined, x, y: y ?? 0, z, heading, pitch: clamp(pitch || 0, -3, 3), roll: clamp(roll || 0, -3, 3),
          speed: clamp(speed || 0, -89, 89), steer: clamp(steer || 0, -1.5, 1.5), health: clamp((health / maxHealth(kind)) * 100, 0, 100) });
      }
    } else if (mode === 'golf' && roam.game?.me?.cart && this.session) {
      const c = roam.game.me.cart;
      v = packVehicle({ id: `golf:${this.session.me}`, kind: 'cart', x: c.x, y: roam.world.heightAt(c.x, c.z), z: c.z, heading: c.heading,
        pitch: 0, roll: 0, speed: clamp(c.speed || 0, -89, 89), steer: 0, health: 100 });
    }
    return v ? [...p, v] : p;
  }

  /** Unattended vehicles players have moved, for the host's snapshot. */
  movedList() {
    const out = [];
    for (const v of this.roam.vehicles.values()) {
      if (v.driver || !WORLD_VEHICLE_ID.test(v.id) || !(v.moved || v.wrecked || v.id.startsWith('traffic:'))) continue;
      out.push([v.id, Math.max(0, VEHICLE_KINDS.indexOf(v.kind)), cm(v.x), cm(v.y ?? 0), cm(v.z), mrad(wrap(v.heading)), (v.colour ?? 0) | 0,
        Math.round(clamp((v.health / maxHealth(v.kind)) * 100, 0, 100)), v.wrecked ? 1 : 0]);
      if (out.length >= NET.caps.mv) break;
    }
    return out;
  }

  // ---------- each step ----------

  tick(dt) {
    const s = this.session;
    if (!this.online) return;
    const roam = this.roam;
    const now = this.now();
    if (this.invites.tick(now)) { roam.hud?.toast?.('The golf invitation ran out'); this.changed(); }
    // Everyone else, smoothed.
    this.bodies = [];
    const targets = [];
    const suspects = [];
    let others = 0;
    for (const r of this.remote.values()) {
      if (!r.connected || !r.state) { r.drawn = null; continue; }
      others += 1;
      const a = r.interp.sample(now);
      if (a) r.drawn = { x: a[0], y: a[1], z: a[2], heading: a[3] };
      if (r.vehicleId) {
        const v = roam.vehicles.get(r.vehicleId);
        const b = r.vinterp.sample(now);
        if (v && b && v.driver === r.id) {
          Object.assign(v, { x: b[0], y: b[1], z: b[2], heading: b[3], pitch: b[4], roll: b[5], speed: b[6], steer: b[7] });
          if (v.kind === 'heli') { v.rotor = 1; v.landed = b[1] - roam.world.heightAt(b[0], b[2]) < 0.4 && Math.abs(b[6]) < 0.5; }
          r.drawn = { x: b[0], y: r.drawn?.y ?? b[1], z: b[2], heading: b[3] };
        }
      }
      const m = r.state.mode;
      const protectedPlayer = this.protectedState(r.state);
      if (r.drawn && (m === 0 || m === 2 || m === 4)) {
        this.bodies.push({ id: `player:${r.id}`, x: r.drawn.x, z: r.drawn.z, r: 0.4, protected: protectedPlayer });
        targets.push({ id: r.id, kind: 'player', ...r.drawn, r: 0.36, h: m === 2 ? 0.8 : 1.8, protected: protectedPlayer });
      }
      const v = r.vehicleId ? roam.vehicles.get(r.vehicleId) : null;
      if (v) {
        const size = VEHICLES[v.kind];
        targets.push({ id: v.id, kind: 'vehicle', x: v.x, y: v.y, z: v.z, r: size.width / 2, h: size.height,
          speed: v.speed, protected: protectedPlayer || v.protected });
      }
      const indoors = m === 3 && !r.state.protected && !roam.world.safeZoneAt?.(r.state.x, r.state.z);
      if (r.drawn && r.heat > 0 && (!protectedPlayer || indoors)) {
        const ground = roam.world.heightAt(r.drawn.x, r.drawn.z);
        const grounded = v ? v.kind !== 'heli' || (v.landed && v.y - ground < 1.25) : m === 0 && r.drawn.y - ground < 0.5;
        suspects.push({ id: r.id, ...r.drawn, level: r.heat, inVehicle: !!v, indoors, grounded, speed: v?.speed ?? 0 });
      }
    }
    roam.setRemoteTargets?.(targets);
    roam.setRemoteSuspects?.(suspects);
    // The ambient world.
    const sys = roam.systems;
    if (!this.isHost) {
      if (this.pendingEnt) { this.applyEnt(this.pendingEnt); this.pendingEnt = null; }
      const ctx = roam.systemsContext();
      sys.traffic.setObstacles(ctx.obstacles);
      sys.traffic.step(dt);
      sys.peds.step(dt, { players: [], vehicles: ctx.movers });
    } else if (others > 0) {
      if (roam.paused) sys.update(dt, roam.systemsContext()); // the world goes on for the others
      if (now - this.sentEntAt >= 1000 / NET.entHz - 0.5) {
        this.publishEntities();
      }
    }
    if (now - this.sentPosAt >= 1000 / NET.posHz - 0.5) {
      this.sentPosAt = now;
      const p = this.myWire();
      s.sendPos(p);
      this.count('out', { t: 'pos', p });
    }
  }

  /** Roam's systemsContext seam: remote players matter to traffic and pedestrians as the local one does. */
  context(ctx) {
    const roam = this.roam;
    for (const r of this.remote.values()) {
      const d = r.drawn;
      if (!d || !r.connected || !r.state || r.state.mode === 3) continue;
      ctx.players.push({ id: r.id, onFoot: r.state?.mode === 0, x: d.x, z: d.z, heading: d.heading });
      const v = r.vehicleId ? roam.vehicles.get(r.vehicleId) : null;
      if (v) {
        const len = (VEHICLES[v.kind]?.length ?? 4.6) / 2;
        if (v.kind !== 'heli' || v.landed) ctx.obstacles.push({ x: v.x, z: v.z, r: len });
        ctx.movers.push({ x: v.x, z: v.z, heading: v.heading, speed: v.speed ?? 0, r: len });
      } else if (r.state.mode !== 5) {
        ctx.obstacles.push({ x: d.x, z: d.z, r: 0.6 });
      }
    }
  }

  /** Roam's draw seam: add everyone else to the people batch; name tags follow. */
  drawPeople(people) {
    const roam = this.roam;
    const tags = [];
    if (this.session && roam.player.mode !== 'interior') {
      const t = roam.time ?? 0;
      for (const r of this.remote.values()) {
        const d = r.drawn;
        const st = r.state;
        if (!d || !st || st.mode === 3) continue;
        if (roam.player.mode === 'golf' && this.match?.members.has(r.id)) continue;
        const v = r.vehicleId ? roam.vehicles.get(r.vehicleId) : null;
        let y = d.y;
        if (v) {
          if (v.kind !== 'cart') { tags.push({ id: r.id, name: r.name, color: r.color, x: v.x, y: v.y + 2.4, z: v.z }); continue; }
          const [sx, sy, sz] = roam.seatOffsets?.cart?.[0] ?? [0.3, 0.9, 0.2];
          const c = Math.cos(v.heading);
          const sn = Math.sin(v.heading);
          people.add({ x: v.x + sx * c - sz * sn, y: v.y + sy, z: v.z + sx * sn + sz * c, heading: v.heading, anim: 'sit', t, look: r.look });
          y = v.y + sy;
        } else {
          if (st.mode === 2) y = roam.world.waterAt?.(d.x, d.z)?.level ?? d.y;
          const anim = st.mode === 5 ? 'down' : st.anim === 'sit' && st.mode !== 1 ? 'idle' : st.anim;
          people.add({ x: d.x, y, z: d.z, heading: d.heading, anim, t: t + r.seat * 0.41,
            punch: st.mode === 0 ? (t - (r.punchAt ?? -Infinity)) / PUNCH_SECONDS : 1,
            look: r.look, speed: anim === 'run' ? 5.6 : anim === 'walk' ? 1.9 : 0 });
        }
        tags.push({ id: r.id, name: r.name, color: r.color, x: v?.x ?? d.x, y: y + 2.15, z: v?.z ?? d.z });
      }
    }
    this.tags?.update(tags, roam.player);
  }

  // ---------- golf with others ----------

  /** Whether I can invite `id` now: I am at the first tee or the pro shop, they are near and free. */
  canInvite(id) {
    const r = this.remote.get(id);
    const p = this.roam.player;
    if (!this.session || this.invites.state.kind !== 'idle' || !r || !r.connected || !r.drawn || !r.state) return false;
    if (this.roam.target?.kind !== 'golf' || !(p.mode === 'foot' || p.mode === 'interior') || !(p.health > 0)) return false;
    if (r.state.protected || r.state.mode === 4 || r.state.mode === 5) return false;
    return Math.hypot(r.drawn.x - p.x, r.drawn.z - p.z) <= NET.inviteRange;
  }

  invite(id, holes = 9) {
    if (!this.canInvite(id)) return false;
    const msg = this.invites.invite(id, this.now(), MatchSession.newId(), holes);
    if (!msg) return false;
    this.sendEv(msg);
    this.changed();
    return true;
  }

  acceptInvite() {
    const p = this.roam.player;
    if (!(p.mode === 'foot' || p.mode === 'interior')) {
      this.declineInvite();
      this.roam.hud?.toast?.('Get out of the vehicle first, then accept');
      return false;
    }
    const msg = this.invites.accept(this.now());
    if (msg) this.sendEv(msg);
    this.changed();
    return !!msg;
  }

  declineInvite() {
    const msg = this.invites.decline();
    if (msg) this.sendEv(msg);
    this.changed();
  }

  cancelInvite() {
    const msg = this.invites.cancel();
    if (msg) this.sendEv(msg);
    this.changed();
  }

  startMatchAsHost(to) {
    const st = this.invites.state;
    const settings = { holes: st.holes ?? 9, seed: (Math.random() * 2 ** 31) >>> 0 };
    const session = MatchSession.invite(this.session, { id: st.id, members: [this.session.me, to], host: this.session.me, settings });
    this.startMatch(session, settings);
  }

  startMatch(session, settings) {
    const roam = this.roam;
    this.match = { session, members: new Set(session.players.map((p) => p.id)), offs: [] };
    for (const id of this.match.members) if (id !== this.me) roam.vehicles.delete(`golf:${id}`);
    const ok = roam.startGolf(settings.holes, { session, seed: settings.seed });
    if (!ok) {
      this.match = null;
      session.leave();
      this.invites.end();
      roam.hud?.toast?.('Could not start the round here');
      this.changed();
      return false;
    }
    // The golf controller's own room wiring (game.connect) is for rooms it joins itself; a match
    // inside the world is wired here the same way.
    const g = roam.game;
    const on = (t, fn) => this.match.offs.push(session.on(t, (m) => { try { fn(m); } catch (err) { console.error(err); } }));
    on('players', () => { if (g.round && g.session === session) g.syncPlayers(); });
    on('pos', (m) => g.onRemotePos?.(m));
    on('shot', (m) => g.onRemoteShot?.(m));
    on('rest', (m) => g.onRemoteRest?.(m));
    on('hole', (m) => { if (g.session === session) g.gotoHole?.(m.index); });
    on('reconnected', () => { if (g.session === session) g.restoreSnapshot?.(true); });
    on('closed', () => queueMicrotask(() => { if (g.session === session && g.round) g.leave(); }));
    this.changed();
    return true;
  }

  onGolfEnd() {
    const m = this.match;
    if (!m) return;
    this.match = null;
    for (const off of m.offs) off();
    m.session.leave();
    this.invites.end();
    this.changed();
  }

  // ---------- for the panel and debugging ----------

  /** Remote players with drawn positions. */
  remotes() {
    const out = [];
    for (const r of this.remote.values()) {
      if (!r.connected || !r.drawn || !r.state) continue;
      out.push({ id: r.id, name: r.name, x: cm(r.drawn.x), y: cm(r.drawn.y), z: cm(r.drawn.z), heading: mrad(r.drawn.heading), mode: MODE_NAMES[r.state.mode],
        anim: r.state.anim, protected: r.state.protected, vehicleId: r.vehicleId });
    }
    return out;
  }

  /** Everyone in the room, for the panel: me first, then seat order, with distance and whether I can invite them. */
  players() {
    const s = this.session;
    if (!s) return [];
    const p = this.roam.player;
    return (s.players ?? []).map((q) => {
      const r = this.remote.get(q.id);
      const me = q.id === s.me;
      const d = r?.drawn ? Math.hypot(r.drawn.x - p.x, r.drawn.z - p.z) : null;
      return { id: q.id, name: cleanName(q.name), color: r?.color ?? q.color, me, host: q.id === s.host, connected: q.connected !== false,
        distance: me ? 0 : d, golfing: me ? p.mode === 'golf' : !!r?.state?.protected, invitable: !me && this.canInvite(q.id) };
    }).sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0));
  }

  count(dir, msg) {
    const t = this.traffic;
    try { t[dir] += JSON.stringify(msg).length; } catch { /* not serialisable: ignore */ }
    const now = this.now();
    if (now - t.since >= 2000) {
      const s = (now - t.since) / 1000;
      t.inBps = Math.round(t.in / s);
      t.outBps = Math.round(t.out / s);
      t.in = 0;
      t.out = 0;
      t.since = now;
    }
  }

  stats() {
    return { online: this.online, host: this.isHost, remotes: this.remotes().length, inBps: this.traffic.inBps, outBps: this.traffic.outBps,
      snapshotAgeMs: this.lastEntAt === null ? null : Math.round(this.now() - this.lastEntAt) };
  }
}

/** A stable look for a seat, indexed modulo the people palette sizes. */
function lookFor(id) {
  const n = seatNo(id);
  return [(n * 5 + 1) % 6, (n * 3 + 2) % 10, (n * 7 + 3) % 8, (n * 2 + 1) % 7];
}

// ---------- connecting ----------

export const WORLD_STATUS = Object.freeze({
  idle: 'Waiting to join the city…',
  connecting: 'Joining the shared city…',
  full: 'The city is full. You’ll join automatically when a place opens.',
  offline: 'The city is temporarily unavailable. Reconnecting automatically…',
  reconnecting: 'Connection lost. Rejoining the city…',
  online: 'Chillicothe · shared world',
});

/** Admit play only after the shared relay assigns a seat. All retries target the same city. */
export class NetLink {
  constructor(net, { url, RoomSession, keyStore = null,
    setTimeout: st = (fn, ms) => globalThis.setTimeout(fn, ms), clearTimeout: ct = (id) => globalThis.clearTimeout(id) }) {
    Object.assign(this, { net, url, RoomSession, keyStore, st, ct });
    this.key = keyStore?.get() || newKey();
    keyStore?.set(this.key);
    this.status = 'idle';
    this.delay = 3000;
    this.timer = null;
    this.busy = false;
    this.session = null;
  }

  set(status) { this.status = status; this.net.changed(); }

  async start() {
    if (this.session || this.busy) return;
    this.busy = true;
    this.ct(this.timer);
    this.timer = null;
    if (this.status === 'idle') this.set('connecting');
    try {
      const session = await this.RoomSession.world(this.url, { key: this.key });
      this.session = session;
      this.net.attach(session);
      session.on('reconnecting', () => this.set('reconnecting'));
      session.on('reconnected', () => this.set('online'));
      session.on('closed', event => {
        if (session !== this.session) return;
        this.session = null;
        this.net.detach();
        if (event?.reason === 'replaced') {
          // An independently opened copy of this tab now uses our old seat.
          this.key = newKey();
          this.keyStore?.set(this.key);
        }
        this.retry(event?.reason);
      });
      this.delay = 3000;
      this.set('online');
    } catch (error) {
      this.retry(error?.reason);
    } finally {
      this.busy = false;
    }
  }

  retry(reason) {
    this.set(reason === 'full' ? 'full' : 'offline');
    this.ct(this.timer);
    this.timer = this.st(() => this.start(), this.delay);
    this.delay = Math.min(this.delay * 2, 15000);
  }

  get room() { return this.session ? { code: this.session.code, public: true } : null; }
}
