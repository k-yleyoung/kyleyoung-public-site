import { cleanStyle, validLook } from './appearance.js';
// The shared world: glue between free roam (roam.js) and a room session (net.js). Sends the local
// player and their vehicle, draws and collides with everyone else, runs or follows the host's
// traffic and pedestrians, keeps one driver per vehicle, and carries golf invitations. No DOM and no
// three.js here (hud-net.js draws the panel and name tags), so it runs under node:test with fakes.
import { unpackPlayer, unpackVehicle, packVehicle, Interp, Glide, authorityOf, VEHICLE_KINDS, ANIMS } from './roam-sync.js';
import { newVehicle, newHeli, VEHICLES } from './vehicle.js';
import { leftAlone, onBike, takenOver } from './bike-ride.js';
import { modelOf, wireKind } from './bike-places.js';
import { pedestrianMover } from './peds.js';
import { MatchSession, WORLD_PLAYER_LIMIT } from './net.js';
import { canFight, noCombatZoneAt, WEAPONS } from './combat.js';
import { poseClass, carrySlot, carriedBy, crouchedBy, lowSlot } from './roam-combat.js';
import { easeCrouch } from './foot-moves.js';
import { PUNCH_SECONDS } from './street-encounters.js';
import { guardOf, heavyFrom, relayDamage } from './combat-duel.js';
import { FIST_BLOWS, punchPhase } from './combat-melee.js';
import { bodyHeight } from './avatar.js';
import { roundLength } from './rules.js';
import { cleanGolfPose } from './clubs.js';
import { courseId, golfCourse, teeSet, COUNTRY_CLUB, GREEN_HILLS_COURSE } from './golf-courses.js';
import { GOLF_MODE, GOLF_STAGE, golfStage, worldGolfStage } from './golf-presence.js';
import { golfTravelAllowed } from './roam-core.js';
import { PlayerSocial } from './player-social.js';
import { GRACE_MS } from './city-link.js';

export const NET = Object.freeze({
  posHz: 10, // my player (and vehicle) per second
  entHz: 5, // host snapshots per second (the relay allows 8)
  maxRemote: WORLD_PLAYER_LIMIT - 1,
  inviteMs: 30000,
  releaseGraceMs: 3000, // after I leave a vehicle, the host's copy does not pull mine back for this long
  caps: Object.freeze({ tr: 60, pd: 60, mv: 40, cp: 8, ph: 60 }),
  areaMetres: 350, // players further apart than this see different streets
  areaShare: 0.35, // a host that runs well adds this share of its cars and people for every further part of town in use
  drawMetres: 450, // nobody makes out a person further away than this
});

const LOW_HEIGHT = bodyHeight({ crouch: 1 });
const MARGIN = 50;
const TAU = Math.PI * 2;
const CART_COLOUR = 0xf1f0ea;
const MATCH_ID = /^[A-Za-z0-9_-]{1,24}$/;
const VEHICLE_ID = /^(?:(?:park|cart|heli|traffic):\d{1,9}|golf:p\d{1,2}|garage:p[1-9]\d?:[0-3]|exotic:[a-z0-9]{1,16}|wtc:heli)$/;
const WORLD_VEHICLE_ID = /^(?:(?:park|cart|heli|traffic):\d{1,9}|garage:p[1-9]\d?:[0-3])$/;
// In every copy of the game but not in the shared world list: the car park's exotics and the Twin Towers helicopter.
// A relay that knows them carries them as vehicles; an older one answers bad-request (see onRefused).
const LOCAL_VEHICLE_ID = /^(?:exotic:[a-z0-9]{1,16}|wtc:heli)$/;
const COP_ID = /^police-\d{1,9}$/;
const REMOTE_ID = /^p\d{1,2}$/;
const GOLF_POSE_PERIOD = 125;
const GOLF_POSE_REFRESH = 900;
const MAX_GOLF_OBSERVERS = 6;
const GOLF_VIEW_DISTANCE = 120;
const MAX_OTHER_GOLFERS = 3;
const MODE_NAMES = ['foot', 'vehicle', 'swim', 'interior', 'golf', 'down'];
// Control characters, line/paragraph separators and invisible formatting (bidi overrides, zero widths).
const UNSAFE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

const extraTees = new Set(['red', 'blue', 'gold']);
function courseOption(id, teeId) {
  if (courseId(id) === COUNTRY_CLUB) return {};
  return id === GREEN_HILLS_COURSE && extraTees.has(teeId) ? { courseId: id, teeId } : { courseId: id };
}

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
 * States: idle, out (gathering players), in (I was invited), accepted (waiting), playing.
 * Messages are the `ev` payloads `{k: 'inv'|'inv-re'|'inv-x', to, id, ...}`.
 */
export class InviteFlow {
  constructor({ me, timeout = NET.inviteMs }) {
    this.me = me;
    this.timeout = timeout;
    this.state = { kind: 'idle' };
  }

  /** Invite `to`; returns the message to send, or null when another invitation is open. */
  invite(to, now, id, holes = 9, course, teeId, quick = false) {
    if (typeof to !== 'string' || to === this.me) return null;
    if (this.state.kind === 'idle' && MATCH_ID.test(id)) {
      this.state = { kind: 'out', id, holes: roundLength(holes), ...courseOption(course, teeId),
        quick, guests: new Map(), until: now + this.timeout };
    }
    const s = this.state;
    if (s.kind !== 'out' || now > s.until || s.guests.size >= (s.quick ? 1 : MAX_OTHER_GOLFERS) || s.guests.has(to)) return null;
    s.guests.set(to, false);
    return { k: 'inv', to, id: s.id, holes: s.holes, ...courseOption(s.courseId, s.teeId), ...(s.quick && { quick: true }) };
  }

  /**
   * A message from `from`. Returns what to do: {show: 'prompt'} for a new invitation, {reply} to send
   * at once (busy), {ready} or {declined} when a guest replies, {cancelled}, or {}.
   */
  receive(msg, from, now) {
    if (!plain(msg) || msg.to !== this.me || typeof msg.id !== 'string' || !MATCH_ID.test(msg.id) || typeof from !== 'string') return {};
    const s = this.state;
    if (msg.k === 'inv') {
      const course = courseOption(msg.courseId, msg.teeId);
      if (s.kind !== 'idle' || (msg.courseId !== undefined && courseId(msg.courseId) !== msg.courseId)
        || msg.teeId !== course.teeId) {
        return { reply: { k: 'inv-re', to: from, id: msg.id, ok: false } };
      }
      this.state = { kind: 'in', id: msg.id, from, holes: roundLength(msg.holes), ...course,
        quick: msg.quick === true, until: now + this.timeout };
      return { show: 'prompt' };
    }
    if (msg.k === 'inv-re' && s.kind === 'out' && s.id === msg.id && s.guests.has(from) && now <= s.until) {
      if (msg.ok === true && (msg.courseId ?? COUNTRY_CLUB) === (s.courseId ?? COUNTRY_CLUB) && msg.teeId === s.teeId) {
        s.guests.set(from, true);
        return { ready: true };
      }
      s.guests.delete(from);
      if (!s.guests.size) this.state = { kind: 'idle' };
      return msg.ok === true ? { incompatible: true, reply: { k: 'inv-x', to: from, id: s.id } } : { declined: true };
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
    if (s.kind !== 'in' || now > s.until) return null;
    this.state = { ...s, kind: 'accepted', until: now + this.timeout };
    return { k: 'inv-re', to: s.from, id: s.id, ok: true, ...courseOption(s.courseId, s.teeId) };
  }

  /** Decline the open invitation; returns the reply to send, or null. */
  decline() {
    const s = this.state;
    if (s.kind !== 'in' && s.kind !== 'accepted') return null;
    this.state = { kind: 'idle' };
    return { k: 'inv-re', to: s.from, id: s.id, ok: false };
  }

  /** Withdraw all open invitations. */
  cancel() {
    const s = this.state;
    if (s.kind !== 'out') return [];
    this.state = { kind: 'idle' };
    return [...s.guests.keys()].map(to => ({ k: 'inv-x', to, id: s.id }));
  }

  /** Lock in the guests who accepted and release the other invitations. */
  start(available) {
    const s = this.state;
    if (s.kind !== 'out') return null;
    const guests = [...s.guests.keys()].filter(id => s.guests.get(id) && available(id));
    if (!guests.length) return null;
    const cancel = [...s.guests.keys()].filter(id => !guests.includes(id)).map(to => ({ k: 'inv-x', to, id: s.id }));
    this.state = { kind: 'playing', id: s.id, holes: s.holes, ...courseOption(s.courseId, s.teeId), host: true };
    return { guests, cancel };
  }

  /** The room announced a match: true when it is the one I accepted (then I am playing). */
  match(ev, now) {
    const s = this.state;
    if (s.kind !== 'accepted' || (now !== undefined && now > s.until) || !plain(ev) || ev.id !== s.id || ev.from !== s.from || ev.host !== s.from
      || !Array.isArray(ev.members) || !ev.members.includes(this.me)) return false;
    if ((ev.settings?.courseId ?? COUNTRY_CLUB) !== (s.courseId ?? COUNTRY_CLUB) || ev.settings?.teeId !== s.teeId) return false;
    if (ev.settings?.holes != null && ev.settings.holes !== s.holes) return false;
    this.state = { kind: 'playing', id: s.id, with: s.from, holes: s.holes, ...courseOption(s.courseId, s.teeId), host: false };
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
    if (s.kind === 'out' && s.guests.delete(id)) {
      if (!s.guests.size) this.state = { kind: 'idle' };
      return true;
    }
    if ((s.kind === 'in' || s.kind === 'accepted') && s.from === id) { this.state = { kind: 'idle' }; return true; }
    return false;
  }

  end() { this.state = { kind: 'idle' }; }
}

// ---------- the shared world ----------

// Of a vehicle's values, the speed and the steering angle need no curve.
const newInterp = () => new Interp({ cadence: 1000 / NET.posHz, angles: [3], linear: [6, 7] });
const nowhere = [];
const HELD_WEAPONS = ['pistol', 'shotgun', 'rifle'];

// The local player's arrest meter is separate from the host's simulated suspects.
function localHold(roam) {
  if (!(roam.arrest?.t > 0) || !roam.policeSuspect) return null;
  return { arrest: roam.arrest, me: roam.policeSuspect(), terms: roam.chase?.arrestTerms?.() };
}

function queueEntities(net, next) {
  // Keep only the newest city, but honor interrupted holds in the packet it replaces.
  if (net.pendingEnt) net.roam.systems.police?.checkSkippedSnapshot?.(net.pendingEnt.cp, localHold(net.roam));
  net.pendingEnt = next;
}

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
    this.lostAt = null; // when the connection dropped, while the others are still kept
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
    this.social = new PlayerSocial(() => this.changed(), message => this.roam.hud?.toast?.(message));
    this.sentPosAt = -Infinity;
    this.sentEntAt = -Infinity;
    this.sentGolfStage = null;
    this.sentGolfPose = null;
    this.sentGolfPoseAt = -Infinity;
    this.traffic = { in: 0, out: 0, since: now(), inBps: 0, outBps: 0 };
    // A hidden tab stops running the city; tell the relay at once so that another player takes over.
    globalThis.document?.addEventListener?.('visibilitychange', () => this.session?.beatNow?.());
    roam.net = this;
    roam.on('tick', (dt) => this.tick(dt));
    roam.on('draw-people', (people) => this.drawPeople(people));
    roam.on('enter', (e) => this.onEnter(e));
    roam.on('exit', (e) => this.onExit(e));
    roam.on('golf-start', () => {
      if (!this.match) this.clearInvitation();
      this.syncPosition();
    });
    roam.on('golf-end', () => { this.onGolfEnd(); this.syncPosition(); });
    roam.on('down', () => { this.clearInvitation(); this.syncPosition(); });
    roam.on('respawn', () => this.syncPosition());
    roam.on('fire', (e) => this.onFire(e));
    roam.on('hit', (e) => this.onRam(e));
  }

  /** Called with no argument whenever the player list, host, invitation or connection changes. */
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  changed() { for (const fn of this.listeners) { try { fn(); } catch (err) { console.error(err); } } }

  get online() { return !!this.session && !this.reconnecting; }
  get activePlayers() {
    if (!this.online) return 0;
    return (this.session.players ?? []).reduce((n, p) => n + Number(!!p && p.connected !== false), 0);
  }
  get isHost() { return this.online && authorityOf(this.session.players, this.session.host) === this.session.me; }
  get me() { return this.session?.me ?? null; }

  // ---------- session ----------

  /** Go online with a RoomSession (or anything with its surface). Replaces any previous session. */
  attach(session) {
    if (this.session) this.detach();
    this.session = session;
    this.reconnecting = false;
    this.lostAt = null;
    this.sentPosAt = this.sentEntAt = -Infinity;
    this.sentGolfStage = this.sentGolfPose = null;
    this.sentGolfPoseAt = -Infinity;
    this.invites = new InviteFlow({ me: session.me });
    session.report = () => this.report();
    const on = (t, fn) => this.offs.push(session.on(t, fn));
    on('players', () => this.syncPlayers());
    on('pos', (m) => this.onPos(m));
    on('ent', (m) => this.onEnt(m));
    on('ev', (m) => this.onEv(m));
    on('error', (m) => this.onRefused(m));
    on('match', (m) => this.onMatch(m));
    on('new-seat', () => { this.invites.end(); this.changed(); });
    on('reconnecting', () => {
      this.reconnecting = true;
      this.lostAt = this.now(); // everyone stays for a moment: most connections are back at once
      this.changed();
    });
    on('reconnected', () => {
      if (this.now() - this.lostAt > GRACE_MS) this.lose();
      const kept = this.lostAt !== null;
      this.lostAt = null;
      this.reconnecting = false;
      this.sentPosAt = this.sentEntAt = -Infinity;
      this.sentGolfStage = this.sentGolfPose = null;
      this.sentGolfPoseAt = -Infinity;
      this.syncSnapshot(kept);
      this.changed();
    });
    this.social.attach(session);
    this.syncSnapshot();
    this.changed();
  }

  /** The connection has been gone too long to keep the others standing about: play alone until it is back. */
  lose() {
    if (this.lostAt === null) return;
    this.lostAt = null;
    this.clearFollowedWorld();
    this.roam.setPlayerId?.('me');
    this.setAuthority('host');
  }

  /** Take over what the room knows. `kept`: after a drop too short for this copy to have lost anything. */
  syncSnapshot(kept = false) {
    this.sentLook = null;
    const session = this.session;
    const ran = kept && this.authority === 'host'; // my own city has gone on meanwhile: the room's copy is older
    this.syncPlayers();
    const snap = session.snapshot ?? {};
    for (const [from, p] of Object.entries(snap.pos ?? {})) {
      if (!this.remote.get(from)?.state) this.onPos({ from, p }); // those kept through a short drop are at least as new
    }
    if (snap.ent) {
      const snapshot = unpackEnt(snap.ent, this.bounds);
      if (!snapshot || !this.isHost) queueEntities(this, snapshot);
      else if (!ran) this.applyEnt(kept ? this.withRest(snapshot) : snapshot);
    }
  }

  clearFollowedWorld() {
    this.pendingRob = null;
    for (const r of this.remote.values()) {
      this.release(r);
      r.state = null;
      r.drawn = null;
      r.golfPose = null;
      r.weaponPose = null;
      r.weapon = null;
      r.punchAt = null;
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
    this.social.detach();
    this.reconnecting = false;
    this.roam.setPlayerId?.('me');
    this.setAuthority('host');
    this.ownSize();
    this.pendingEnt = this.handEnt = null;
    this.lastEntAt = null;
    this.changed();
  }

  setAuthority(a) {
    const sys = this.roam.systems;
    if (a === this.authority) return;
    this.authority = a;
    this.pendingRob = null;
    if (a === 'client') this.roam.setRemoteSuspects?.([]);
    if (a === 'host') {
      // Carry on from the newest snapshot held, spawning again from where the last host left off.
      if (this.pendingEnt) this.applyEnt(this.pendingEnt);
      this.pendingEnt = null;
      if (this.handEnt) this.applyEnt(this.withRest(this.handEnt));
      this.handEnt = null;
      this.glides = null;
      if (this.savedMaxCars !== null) sys.traffic.maxCars = this.savedMaxCars;
      this.savedMaxCars = null;
      for (const id of this.roam.vehicles.keys()) {
        if (id.startsWith('traffic:')) sys.traffic._id = Math.max(sys.traffic._id ?? 1, Number(id.slice(8)) + 1);
      }
      sys.setAuthority('host');
    } else {
      this.ownSize();
      this.savedMaxCars = sys.traffic.maxCars;
      sys.traffic.maxCars = 0; // between snapshots the client moves cars on but never makes its own
      sys.setAuthority('client');
    }
    this.changed();
  }

  /**
   * The whole city as the last host had it, for a client taking over that only knew its own part of town. What it does
   * know has moved on since that snapshot, so it stays as it is here and only the rest is added.
   */
  withRest(whole) {
    const sys = this.roam.systems;
    const here = sys.snapshot();
    const add = (mine = [], theirs) => {
      const known = new Set(mine.map((e) => e[0]));
      return [...mine, ...theirs.filter((e) => !known.has(e[0]))];
    };
    return { t: here.time, n: Math.max(here.nextCar ?? 1, whole.n ?? 1), mv: whole.mv, tr: add(here.cars, whole.tr),
      pd: add(here.peds, whole.pd), cp: add(here.police, whole.cp), ph: add([...(this.roam.pedHealth ?? [])], whole.ph) };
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
      if (r && r.socialId !== p.socialId) {
        this.forgetRemote(r);
        r = null;
      }
      if (!r) {
        r = { id: p.id, socialId: p.socialId, seat: seatNo(p.id), state: null, interp: newInterp(), vinterp: newInterp(),
          vehicleId: null, drawn: null, look: lookFor(p.id) };
        this.remote.set(p.id, r);
      }
      r.name = cleanName(p.name);
      r.color = typeof p.color === 'string' && /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#cccccc';
      if (!r.connected && p.connected !== false) this.sentLook = null;
      r.connected = p.connected !== false;
      if (!r.connected && r.state) {
        this.release(r);
        r.state = r.drawn = r.golfPose = r.weaponPose = r.weapon = r.punchAt = null;
        r.interp = newInterp();
      }
      keep.add(p.id);
    }
    for (const [id, r] of this.remote) {
      if (keep.has(id)) continue;
      this.forgetRemote(r);
    }
    this.setAuthority(this.isHost ? 'host' : 'client');
    this.changed();
  }

  forgetRemote(r) {
    this.release(r);
    this.remote.delete(r.id);
    for (const key of this.roam.vehicles.keys()) if (key.startsWith('garage:' + r.id + ':')) this.roam.vehicles.delete(key);
    if (this.invites.gone(r.id)) this.roam.hud?.toast?.(`${r.name} left`);
  }

  // ---------- receiving ----------

  protectedState(state) {
    // Weapons work anywhere but school grounds (combat.js); interiors, golf and the downed are out of reach.
    return !state || state.protected || state.mode >= 3 || !!noCombatZoneAt(this.roam.world, state.x, state.z);
  }

  /** The same for a remote player's newest state, worked out once for each. */
  guarded(r) {
    if (r.guardOf !== r.state) {
      r.guardOf = r.state;
      r.guard = this.protectedState(r.state);
    }
    return r.guard;
  }

  /** `msg.p` may be reused by the session, so nothing here keeps it. `msg.ts` is when the sender measured it. */
  onPos(msg) {
    const r = this.remote.get(msg?.from);
    if (!r || !r.connected) return;
    const p = msg.p;
    const st = unpackPlayer(p, this.bounds, true, r.row ??= {});
    if (!st) return;
    r.guardOf = null;
    r.low = crouchedBy(st);
    const pose = st.mode !== 0 || !st.armed ? null : !r.low ? st.seat : st.seat === 6 ? 0 : Math.max(1, HELD_WEAPONS.indexOf(poseClass(r.weapon)));
    if (pose !== r.weaponPose) r.reloadAt = this.roam.time;
    r.weaponPose = pose;
    r.carry = carriedBy(st); // a bat, knife, bar or grenade in hand (roam-combat.js CARRY)
    const veh = p.length === 11 ? unpackVehicle(p[10], this.bounds, r.vehicleRow ??= {}) : null;
    const now = this.now();
    const stage = worldGolfStage(p);
    if (stage !== r.golfStage) {
      r.golfPose = null;
      // Stepping away from the cart starts a new stance immediately.
      if (stage !== null || r.golfStage != null) r.interp = newInterp();
    }
    r.golfStage = stage;
    r.state = st;
    r.heat = (p[9] >> 2) & 3;
    r.lastAt = now;
    const at = r.at ??= [0, 0, 0, 0];
    at[0] = st.x; at[1] = st.y; at[2] = st.z; at[3] = st.heading;
    const ts = num(msg.ts) ? msg.ts : undefined;
    r.interp.push(now, at, ts);
    let want = null;
    if (st.mode === 1 && st.vehicleId !== null) want = String(st.vehicleId);
    else if (st.mode === GOLF_MODE && veh?.kind === 'cart' && veh.id === `golf:${r.id}`) want = veh.id;
    if (r.vehicleId && r.vehicleId !== want) this.release(r);
    if (want) this.claim(r, want, veh && String(veh.id) === want ? veh : null, ts);
  }

  /**
   * The relay refused a message. Right after I sent a car park exotic or the Twin Towers helicopter, that was an older
   * relay that only knows the world's own vehicles: from then on those go out as a seated walker (myWire).
   */
  onRefused(m) {
    if (m?.reason !== 'bad-request' || this.localRefused || !(this.now() - (this.sentLocalAt ?? -Infinity) < 1500)) return;
    this.localRefused = true;
    this.sentPosAt = -Infinity; // resend at once as a walker
  }

  /** Apply the first driver accepted by the relay, displacing any optimistic local entry. */
  claim(r, id, veh, ts) {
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
    if (r.vehicleId !== id) { r.vinterp = newInterp(); takenOver(v); }
    v.driver = r.id;
    v.remote = true;
    v.remoteSignal = !golf && v.kind !== 'cart' && v.kind !== 'heli' ? r.state?.signal ?? 0 : 0;
    v.protected = golf || this.guarded(r);
    v.moved = true;
    r.vehicleId = id;
    this.releasedAt.delete(id);
    if (veh) {
      if (int(veh.colour, 0, 0xffffff)) v.colour = veh.colour;
      const at = r.vat ??= [0, 0, 0, 0, 0, 0, 0, 0];
      at[0] = veh.x; at[1] = veh.y; at[2] = veh.z; at[3] = veh.heading;
      at[4] = veh.pitch; at[5] = veh.roll; at[6] = veh.speed; at[7] = veh.steer;
      r.vinterp.push(this.now(), at, ts);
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
    leftAlone(v);
    v.remoteSignal = 0;
    v.protected = false;
  }

  makeVehicle(id, kind, x, z, heading, colour) {
    let v;
    try {
      v = kind === 'heli' ? newHeli([x, z], heading, { id }) : newVehicle(VEHICLES[kind] ? kind : 'car', [x, z], heading, { id, colour: int(colour, 0, 0xffffff) ? colour : undefined });
    } catch { return null; }
    v.y = this.roam.world.heightAt(x, z);
    leftAlone(v);
    this.roam.vehicles.set(id, v);
    return v;
  }

  onEnt(msg) {
    if (!this.session || msg?.from !== this.session.host || this.isHost) return;
    const e = unpackEnt(msg.e, this.bounds);
    if (!e) return;
    if (msg.hand) this.handEnt = e; // the relay is about to make me the host
    else queueEntities(this, e);
  }

  /** Client: take the host's world (minus cars players have taken), and the vehicles players have moved. */
  applyEnt(e) {
    const roam = this.roam;
    const sys = roam.systems;
    const tr = e.tr.filter((c) => !roam.vehicles.has(`traffic:${c[0]}`));
    sys.traffic.applySnapshot(tr, e.t);
    if (e.n !== null) sys.traffic._id = Math.max(sys.traffic._id, e.n);
    sys.peds.applySnapshot(e.pd);
    sys.police?.applySnapshot(e.cp, localHold(roam));
    if (roam.pedHealth) roam.pedHealth = new Map(e.ph);
    const now = this.now();
    for (const [id, kc, x, y, z, h, colour, hp, wrecked] of e.mv) {
      const kind = modelOf(id, VEHICLE_KINDS[kc]);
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
    if (msg.k === 'tg') { this.roam.emit?.('remote-together', { msg, remote: r }); return; } // together.js checks it
    if ((msg.k === 'inv' || msg.k === 'inv-re') && this.social?.isBlocked(r.socialId)) return;
    if (msg.k === 'appearance') {
      if (validLook(msg.look)) { r.look = msg.look.slice(); r.wardrobe = cleanStyle(msg.style); r.person = null; }
    } else if (msg.k === 'golf-pose') {
      if (r.golfStage !== msg.stage || (r.golfStage !== GOLF_STAGE.address && r.golfStage !== GOLF_STAGE.flight)) return;
      const pose = cleanGolfPose(msg.club, msg.swing);
      if (!pose) return;
      r.golfPose = pose;
      if (this.match?.members.has(r.id)) this.roam.game.onRemoteGolfPose?.(r.id, pose);
    } else if (msg.k === 'rob-ped') {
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
    } else if (msg.k === 'blow' || msg.k === 'guard' || msg.k === 'parry') {
      this.roam.duel?.receive(msg, r); // a heavy blow coming, a guard going up, a blow turned aside (combat-duel.js)
    } else if (msg.k === 'in-fire' || msg.k === 'in-blow' || msg.k === 'in-pos') {
      this.roam.emit?.('remote-interior', { msg, remote: r }); // a player inside a building: shots, blows, where they stand (interior-fray.js checks it)
    } else if (msg.k === 'pz') {
      this.roam.emit?.('remote-police', { msg, remote: r }); // roadblocks, spike strips, helicopters (police-net.js checks it)
    } else if (msg.k === 'destruct') {
      this.roam.emit?.('remote-destruct', { msg, remote: r }); // walls, roofs and fixtures another player broke (destruct-view.js checks it)
    } else if (msg.k === 'ct') {
      this.roam.emit?.('remote-theft', { msg, remote: r }); // car theft: glass, doors, alarms, the thief at the door, people (car-theft-net.js checks it)
    } else if (msg.k === 'home') {
      this.roam.emit?.('remote-home', { msg, remote: r }); // their homes and owned cars (home-life.js and home-net.js check it)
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
      if (res.reply) this.sendLiveEv(res.reply);
      if (res.show && (!this.allowInvites || !golfTravelAllowed(this.roam.player))) { this.declineInvite(); return; }
      if (res.show) {
        const course = golfCourse(this.roam.world.course, courseId(msg.courseId));
        if (!course || (msg.teeId && !teeSet(course, msg.teeId))) this.declineInvite();
        else if (this.roam.hud?.overlayOpen) this.roam.hud?.toast?.(`${r.name} invites you to golf`);
      }
      if (res.incompatible) this.roam.hud?.toast?.(`${r.name} needs the current game version for these tees`);
      if (res.declined) this.roam.hud?.toast?.(`${r.name} said no to golf`);
      if (res.cancelled) this.roam.hud?.toast?.(`${r.name} withdrew the invitation`);
      if (res.ready && this.invites.state.quick && this.startMatchAsHost()) return;
      this.changed();
    }
  }

  receiveFire(msg, remote) {
    const roam = this.roam;
    if (!vector(msg.at) || !vector(msg.origin) || !vector(msg.dir) || !Array.isArray(msg.hits) || msg.hits.length > 8) return;
    // On foot or from a vehicle seat (drive-bys).
    if (remote.state && ((remote.state.mode !== 0 && remote.state.mode !== 1) || this.protectedState(remote.state))) return;
    const shooter = { x: msg.at[0], y: msg.at[1], z: msg.at[2] };
    if (!roam.world.inBounds(shooter.x, shooter.z)
      || !canFight(roam.world, [shooter.x, shooter.z]) || !canFight(roam.world, [msg.origin[0], msg.origin[2]])) return;
    if (!roam.receiveShot?.(msg)) return;
    remote.weapon = msg.weapon;
    const heavy = !!WEAPONS[msg.weapon]?.melee && heavyFrom(remote, roam.time); // the blow announced before: its arm is already moving
    if (WEAPONS[msg.weapon]?.melee && msg.weapon !== 'fist' && !heavy) remote.swingAt = roam.time; // a bat, knife or bar swing to draw
    if (msg.weapon === 'fist' && !heavy) {
      if (roam.time - (remote.punchAt ?? -Infinity) > 1.25) remote.guardAt = roam.time;
      remote.leftHand = roam.time - (remote.punchAt ?? -Infinity) < 0.88 && !remote.leftHand;
      remote.punchAt = roam.time;
    }
    for (const row of msg.hits) {
      if (!Array.isArray(row) || row.length !== 5) continue;
      const [kind, id, damage, pellets, point] = row;
      const hit = { kind, id, damage, pellets, point, shooter, weapon: msg.weapon, from: msg.origin, heavy };
      if (kind === 'player' && id === this.me) roam.receiveHit?.(hit);
      if (kind === 'vehicle' && roam.player.mode === 'vehicle' && roam.player.vehicleId === id) roam.receiveVehicleHit?.(hit);
      else if (kind !== 'player' && this.isHost) roam.applyHit?.(hit, remote.id);
    }
  }

  onMatch(ev) {
    if (!this.invites.match(ev, this.now())) return;
    const session = new MatchSession(this.session, { id: ev.id, members: ev.members, host: ev.host });
    const settings = plain(ev.settings) ? ev.settings : {};
    this.startMatch(session, { holes: this.invites.state.holes, seed: num(settings.seed) ? settings.seed >>> 0 : 0,
      ...courseOption(this.invites.state.courseId, this.invites.state.teeId) });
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
    // Where the cars of `e.tr` are: their rows only say how far along which lane.
    const cars = sys.traffic.cars ?? nowhere, places = this.places ??= [];
    places.length = Math.min(cars.length, e.tr.length);
    for (let i = 0; i < places.length; i++) {
      const at = places[i] ??= [0, 0];
      at[0] = cars[i].x; at[1] = cars[i].z;
    }
    this.sentEntAt = this.now();
    if (immediate) this.session.sendEntNow(e, places);
    else this.session.sendEnt(e, places);
  }

  sendLiveEv(payload) {
    return !!this.session?.sendLive('ev', payload);
  }

  syncPosition() {
    if (!this.online) return;
    const p = this.myWire();
    this.sentGolfStage = worldGolfStage(p);
    this.sentPosAt = this.now();
    this.session.sendPosNow(p);
  }

  /**
   * My vehicle was put somewhere else in one step (the start of a flying challenge). The relay lets nobody move one that
   * far and would take the seat away, but a player on foot may be anywhere and get in there (street-race.js goes to its
   * line the same way): so once as a seated walker at the new place, then in the vehicle.
   */
  vehicleMoved() {
    if (!this.online || this.roam.player.mode !== 'vehicle') return;
    this.session.sendPosNow(Object.assign(this.myWire().slice(0, 10), { 4: 0, 5: ANIMS.indexOf('sit'), 6: null, 7: -1 }));
    this.syncPosition();
  }

  publishGolfPose(now) {
    const golfer = this.roam.player.mode === 'golf' ? this.roam.game?.me : null;
    const stage = golfer ? golfStage(golfer.mode) : null;
    if (stage !== this.sentGolfStage) {
      this.syncPosition();
      this.sentGolfPose = null;
    }
    if (stage === null || stage === GOLF_STAGE.cart) return;
    const swing = Math.round((golfer.golfer?.swingPose ?? 0) * 100);
    const key = `${stage}:${golfer.club}:${swing}`;
    const delay = now - this.sentGolfPoseAt;
    if (delay < GOLF_POSE_PERIOD || (key === this.sentGolfPose && delay < GOLF_POSE_REFRESH)) return;
    this.sentGolfPoseAt = now;
    this.sentGolfPose = key;
    this.sendLiveEv({ k: 'golf-pose', stage, club: golfer.club, swing });
  }

  onFire(e) {
    if (!this.online || e.interior != null) return; // shots inside an interior stay in that interior
    this.syncPosition();
    const rows = e.hits.map((h) => [h.kind, h.id, Math.floor(relayDamage(h, this.remote.get(h.id)) * 1000) / 1000, h.pellets, h.point.map(mrad)]);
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
    if (roam.together?.ride.wire(p)) return p; // in somebody else's car, or a cab
    if (mode === 'foot' && roam.player.armed) {
      // On foot the seat byte is spare. Old clients ignore it and old senders leave it at -1.
      const slot = HELD_WEAPONS.indexOf(poseClass(roam.loadout?.weapon)); // a revolver holds like a pistol, an SMG or scoped rifle like the rifle
      if (slot >= 0) p[7] = slot + (roam.loadout.reload > 0 ? HELD_WEAPONS.length : 0);
      else if (carrySlot(roam.loadout) >= 0) p[7] = carrySlot(roam.loadout); // sent unarmed: old clients ignore the byte
    }
    if (mode === 'foot' && roam.avatar?.crouch > 0.5 && p[5] < 4) p[7] = lowSlot(roam.loadout, roam.player.armed, p[7]);
    let v = null;
    if (mode === 'vehicle') {
      const w = roam.vehicleWire();
      const local = w && LOCAL_VEHICLE_ID.test(w[0]);
      if (w && !WORLD_VEHICLE_ID.test(w[0]) && (!local || this.localRefused)) {
        // A car this relay does not carry: it would refuse the position and others would see me frozen where I got
        // in, so I travel as a seated walker at the car's position instead.
        Object.assign(p, { 4: 0, 5: ANIMS.indexOf('sit'), 6: null, 7: -1 });
        return p;
      }
      if (local) this.sentLocalAt = this.now();
      if (w) {
        const [id, kind, x, y, z, heading, pitch, roll, speed, steer, health] = w;
        const car = roam.vehicles?.get(id);
        v = packVehicle({ id, kind, colour: car?.garageFinish ? car.colour : undefined, x, y: y ?? 0, z, heading, pitch: clamp(pitch || 0, -3, 3), roll: clamp(roll || 0, -3, 3),
          speed: clamp(speed || 0, -89, 89), steer: clamp(steer || 0, -1.5, 1.5), health: clamp((health / maxHealth(kind)) * 100, 0, 100) });
      }
    } else if (mode === 'golf' && roam.game?.me?.cart && this.session) {
      const c = roam.game.me.cart;
      v = packVehicle({ id: `golf:${this.session.me}`, kind: 'cart', x: c.x, y: roam.world.heightAt(c.x, c.z), z: c.z, heading: c.heading,
        pitch: clamp(c.pitch || 0, -3, 3), roll: clamp(c.roll || 0, -3, 3), speed: clamp(c.speed || 0, -89, 89), steer: clamp(c.steer || 0,-1.5,1.5), health: 100 });
    }
    return v ? [...p, v] : p;
  }

  /** Unattended vehicles players have moved, for the host's snapshot. */
  movedList() {
    const out = [];
    for (const v of this.roam.vehicles.values()) {
      if (v.driver || !WORLD_VEHICLE_ID.test(v.id) || !(v.moved || v.wrecked || v.id.startsWith('traffic:'))) continue;
      out.push([v.id, Math.max(0, VEHICLE_KINDS.indexOf(wireKind(v.kind))), cm(v.x), cm(v.y ?? 0), cm(v.z), mrad(wrap(v.heading)), (v.colour ?? 0) | 0,
        Math.round(clamp((v.health / maxHealth(v.kind)) * 100, 0, 100)), v.wrecked ? 1 : 0]);
      if (out.length >= NET.caps.mv) break;
    }
    return out;
  }

  // ---------- each step ----------

  tick(dt) {
    const s = this.session;
    const now = this.now();
    if (this.reconnecting && this.lostAt !== null && now - this.lostAt > GRACE_MS) this.lose();
    if (!s || (this.reconnecting && this.lostAt === null)) return;
    const roam = this.roam;
    const live = this.online;
    const host = live ? this.isHost : this.authority === 'host';
    if (live && this.invites.tick(now)) { roam.hud?.toast?.('The golf invitation ran out'); this.changed(); }
    // Everyone else, smoothed. Each player's rows in these lists are made once and filled in again every frame.
    const bodies = this.bodies ??= [], targets = this.targets ??= [], suspects = this.suspects ??= [];
    bodies.length = targets.length = suspects.length = 0;
    let others = 0;
    for (const r of this.remote.values()) {
      if (!r.connected || !r.state) { r.drawn = null; continue; }
      others += 1;
      const a = r.interp.sample(now);
      if (a) place(r.drawn ??= {}, a[0], a[1], a[2], a[3]);
      const v = r.vehicleId ? roam.vehicles.get(r.vehicleId) ?? null : null;
      if (v && v.driver === r.id) {
        const b = r.vinterp.sample(now);
        if (b) {
          v.x = b[0]; v.y = b[1]; v.z = b[2]; v.heading = b[3]; v.pitch = b[4]; v.roll = b[5]; v.speed = b[6]; v.steer = b[7];
          if (v.kind === 'heli') { v.rotor = 1; v.landed = b[1] - roam.world.heightAt(b[0], b[2]) < 0.4 && Math.abs(b[6]) < 0.5; }
          if (r.golfStage !== GOLF_STAGE.address && r.golfStage !== GOLF_STAGE.flight) {
            place(r.drawn ??= { y: b[1] }, b[0], r.drawn.y, b[2], b[3]);
          }
        }
      }
      const m = r.state.mode;
      const d = r.drawn;
      const protectedPlayer = this.guarded(r);
      if (d && (m === 0 || m === 2 || m === GOLF_MODE)) {
        if (m !== GOLF_MODE) {
          const body = place(r.body ??= { id: `player:${r.id}`, r: 0.4 }, d.x, d.y, d.z);
          body.protected = protectedPlayer;
          bodies.push(body);
        }
        const t = place(r.target ??= { id: r.id, kind: 'player', r: 0.36 }, d.x, d.y, d.z, d.heading);
        t.h = m === 2 ? 0.8 : r.low ? LOW_HEIGHT : 1.8;
        t.protected = protectedPlayer;
        targets.push(t);
      }
      if (v) {
        const size = VEHICLES[v.kind];
        const t = place(r.car ??= { kind: 'vehicle' }, v.x, v.y, v.z);
        t.id = v.id; t.r = size.width / 2; t.h = size.height; t.speed = v.speed;
        t.protected = protectedPlayer || v.protected;
        targets.push(t);
      }
      if (host && d && r.heat > 0) {
        const indoors = m === 3 && !r.state.protected && !noCombatZoneAt(roam.world, r.state.x, r.state.z);
        if (!protectedPlayer || indoors) {
          const ground = roam.world.heightAt(d.x, d.z);
          const grounded = v ? v.kind !== 'heli' || (v.landed && v.y - ground < 1.25) : m === 0 && d.y - ground < 0.5;
          suspects.push({ id: r.id, x: d.x, y: d.y, z: d.z, heading: d.heading, level: r.heat, inVehicle: !!v, indoors, grounded, speed: v?.speed ?? 0 });
        }
      }
    }
    // Send the four palette indices separately so old clients still understand positions.
    if (live && others && roam.cityLook && roam.cityLook !== this.sentLook && now >= (this.nextLookAt ?? 0)) {
      this.nextLookAt = now + 500;
      if (this.sendLiveEv({ k: 'appearance', look: roam.cityLook, style: roam.wardrobe })) this.sentLook = roam.cityLook;
    }
    roam.setRemoteTargets?.(targets);
    if (host) roam.setRemoteSuspects?.(suspects);
    // The ambient world.
    const sys = roam.systems;
    if (!host) {
      const glides = this.glides ??= { cars: new Glide(), peds: new Glide(), police: new Glide(), units: [] };
      glides.cars.lift(sys.traffic.cars);
      glides.peds.lift(sys.peds.peds);
      glides.police.lift(this.policeCars());
      if (this.pendingEnt) {
        this.applyEnt(this.pendingEnt);
        this.pendingEnt = null;
        glides.cars.replaced(sys.traffic.cars);
        glides.peds.replaced(sys.peds.peds);
        glides.police.replaced(this.policeCars());
      }
      const ctx = roam.systemsContext();
      sys.traffic.setObstacles(ctx.obstacles);
      sys.traffic.step(dt);
      sys.peds.step(dt, { players: [], observers: ctx.players, vehicles: ctx.movers });
      glides.cars.lay(sys.traffic.cars, dt);
      glides.peds.lay(sys.peds.peds, dt);
      glides.police.lay(glides.units, dt);
      glides.cars.end();
      glides.peds.end();
      glides.police.end();
    } else if (live) {
      this.fitCity(now);
      if (others && (roam.paused || roam.arrival?.building)) sys.update(dt, roam.systemsContext());
      // With one guest, the relay still needs world updates for the next visit.
      const interval = others ? 1000 / NET.entHz : 2000;
      if (now - this.sentEntAt >= interval - 0.5) {
        this.publishEntities();
      }
    }
    if (!live) return;
    if (now - this.sentPosAt >= 1000 / NET.posHz - 0.5) {
      this.sentPosAt = now;
      const p = this.myWire();
      const stage = worldGolfStage(p);
      if (stage !== this.sentGolfStage) this.sentGolfPose = null;
      this.sentGolfStage = stage;
      s.sendPos(p);
    }
    this.publishGolfPose(now);
    this.measure(now, dt);
  }

  /** The police cars as last drawn, in one reused list. */
  policeCars() {
    const list = this.glides.units;
    list.length = 0;
    for (const u of this.roam.systems.police?.units ?? nowhere) if (u.vehicle) list.push(u.vehicle);
    return list;
  }

  /** Back from fitCity's numbers to this device's own. */
  ownSize() {
    const { traffic, peds } = this.roam.systems;
    if (!this.ownCity) return;
    traffic.maxCars = this.ownCity.cars;
    peds.max = this.ownCity.peds;
    this.areas = 1;
  }

  /**
   * As the host: cars and people for every part of town in use, not one town's worth shared out among all. Only a
   * computer that runs its own city well takes on more; when it stops doing so, the extra ones drive home.
   */
  fitCity(now) {
    if (now < (this.nextFit ?? 0)) return;
    this.nextFit = now + 2000;
    const { traffic, peds } = this.roam.systems;
    if (!num(traffic.maxCars) || !num(peds.max)) return;
    const own = this.ownCity ??= { cars: traffic.maxCars, peds: peds.max };
    let areas = 1;
    const h = this.health, well = !!h && h.fps >= 45 && h.rough < 0.15;
    if (!well && this.areas > 1) this.fitAgain = now + 60000; // too much for this computer: not again for a while
    if (own.cars >= 20 && well && now >= (this.fitAgain ?? 0)) {
      const p = this.roam.player, seen = [[p.x, p.z]];
      for (const r of this.remote.values()) {
        if (!r.connected || !r.drawn || !r.state || r.state.mode === 3) continue;
        const { x, z } = r.drawn;
        if (!seen.some((q) => Math.hypot(q[0] - x, q[1] - z) < NET.areaMetres)) seen.push([x, z]);
      }
      areas = Math.min(seen.length, (this.areas ?? 1) + 1); // one part of town at a time
    }
    this.areas = areas;
    const more = 1 + NET.areaShare * (areas - 1);
    traffic.maxCars = Math.min(Math.max(own.cars, NET.caps.tr), Math.round(own.cars * more));
    peds.max = Math.min(Math.max(own.peds, NET.caps.pd), Math.round(own.peds * more));
  }

  /** How this device keeps up, over the last few seconds, and what the connection carries. */
  measure(now, dt) {
    const m = this.run ??= { since: now, last: now, frames: 0, long: 0, time: 0 };
    const gap = now - m.last;
    m.last = now;
    if (gap > 1000) { m.since = now; m.frames = m.long = m.time = 0; return; } // the tab was hidden or the device asleep
    m.frames += 1;
    m.time += dt * 1000;
    if (gap > 60) m.long += gap;
    const span = now - m.since;
    if (span < 2000) return;
    this.health = { fps: Math.round(m.frames * 1000 / span), rough: Math.round(m.long / span * 100) / 100, pace: Math.round(m.time / span * 100) / 100 };
    m.since = now;
    m.frames = m.long = m.time = 0;
    const bytes = this.session.bytes, t = this.traffic;
    if (!bytes || !t) return;
    t.inBps = Math.max(0, Math.round((bytes.in - t.in) * 1000 / span));
    t.outBps = Math.max(0, Math.round((bytes.out - t.out) * 1000 / span));
    t.in = bytes.in;
    t.out = bytes.out;
  }

  /** For the heartbeat (net.js): the relay lets a device that runs the city well run it for everyone. */
  report() {
    const hidden = globalThis.document?.visibilityState === 'hidden';
    if (!this.health && !hidden) return null;
    return { fps: 0, ...this.health, hidden, cars: this.ownCity?.cars ?? this.savedMaxCars ?? this.roam.systems.traffic.maxCars };
  }

  /** Roam's systemsContext seam: remote players matter to traffic and pedestrians as the local one does. */
  context(ctx) {
    const roam = this.roam;
    for (const r of this.remote.values()) {
      const d = r.drawn;
      if (!d || !r.connected || !r.state || r.state.mode === 3) continue;
      const seen = place(r.seen ??= { id: r.id }, d.x, d.y, d.z, d.heading);
      seen.onFoot = r.state.mode === 0;
      ctx.players.push(seen);
      const v = r.vehicleId ? roam.vehicles.get(r.vehicleId) : null;
      if (v) {
        const size = VEHICLES[v.kind] ?? VEHICLES.car;
        const mover = r.mover = pedestrianMover(v, size, r.mover);
        if (!mover.airborne) ctx.obstacles.push(mover);
        ctx.movers.push(mover);
      } else if (r.state.mode !== 5) {
        ctx.obstacles.push(place(r.mass ??= { r: 0.6 }, d.x, d.y, d.z));
      }
    }
  }

  /** Roam's draw seam: add everyone else to the people batch; name tags follow. */
  drawPeople(people) {
    const roam = this.roam;
    const tags = this.tagRows ??= [], golfers = this.golfers ??= [];
    tags.length = golfers.length = 0;
    const eye = roam.camera?.position ?? roam.player;
    const tag = (r, x, y, z) => {
      const row = place(r.tag ??= { id: r.id }, x, y, z);
      row.name = r.name;
      row.color = r.color;
      tags.push(row);
    };
    if (this.session && roam.player.mode !== 'interior') {
      const t = roam.time ?? 0;
      for (const r of this.remote.values()) {
        const d = r.drawn;
        const st = r.state;
        if (!r.connected || !d || !st || st.mode === 3) continue;
        if (roam.player.mode === 'golf' && this.match?.members.has(r.id)) continue;
        const distance = Math.sqrt((d.x - eye.x) ** 2 + (d.z - eye.z) ** 2);
        if (distance > NET.drawMetres) continue;
        const who = r.person ??= { ...r.wardrobe, id: 'remote:' + r.id };
        who.look = r.look;
        who.greeting = who.danceBeat = undefined; // of an emote in an earlier frame
        const v = r.vehicleId ? roam.vehicles.get(r.vehicleId) : null;
        let y = d.y;
        if (r.golfStage === GOLF_STAGE.address || r.golfStage === GOLF_STAGE.flight) {
          if (distance <= GOLF_VIEW_DISTANCE) golfers.push({ id: r.id, color: r.color, ...d, distance,
            club: r.golfPose?.club ?? 0, swing: r.golfPose?.swing ?? 0, who: { ...r.wardrobe, id: who.id, look: r.look, t } });
          tag(r, d.x, y + 2.03, d.z);
          continue;
        }
        if (v) {
          if (!VEHICLES[v.kind]?.openCabin) { tag(r, v.x, v.y + 2.4, v.z); continue; }
          who.swing = undefined;
          const [sx, sy, sz] = roam.seatOffsets?.[v.kind]?.[0] ?? [0.3, 0.9, 0.2];
          const c = Math.cos(v.heading);
          const sn = Math.sin(v.heading);
          y = v.y + sy;
          place(who, v.x + sx * c - sz * sn, y, v.z + sx * sn + sz * c, v.heading);
          who.anim = 'sit';
          who.lowSeat = VEHICLES[v.kind].seatHeight < .4;
          who.t = t;
          who.guard = who.leftHand = who.punch = who.weapon = who.reloadProgress = who.ringPose = who.crouch = undefined;
          people.add(Object.assign(who, onBike(v, 0, t)));
        } else {
          if (st.mode === 2) y = roam.world.waterAt?.(d.x, d.z)?.level ?? d.y;
          const anim = st.mode === 5 ? 'down' : st.anim === 'sit' && st.mode !== 1 ? 'idle' : st.anim;
          const pose = r.weaponPose;
          const hasPose = int(pose, 0, HELD_WEAPONS.length * 2 - 1);
          const weapon = st.mode === 0 && st.armed
            ? hasPose ? (poseClass(r.weapon) === HELD_WEAPONS[pose % HELD_WEAPONS.length] ? r.weapon : HELD_WEAPONS[pose % HELD_WEAPONS.length]) : HELD_WEAPONS.includes(r.weapon) ? r.weapon : 'pistol'
            : null;
          const reloadProgress = weapon && hasPose && pose >= HELD_WEAPONS.length
            ? clamp((t - r.reloadAt) / WEAPONS[weapon].reload, 0, 1) : 0;
          const standing = st.mode === 0;
          place(who, d.x, y, d.z, d.heading);
          who.anim = anim;
          who.crouch = easeCrouch(r, r.low && standing, t);
          who.lowSeat = who.swing = undefined;
          who.t = t + r.seat * 0.41;
          who.guard = standing && !weapon ? Math.max(r.carry ? 0 : guardOf(r, t), r.punchAt != null ? clamp((t - (r.guardAt ?? t)) / .12, 0, 1)
            * clamp((1.35 - (t - r.punchAt)) / .45, 0, 1) : 0) : 0;
          who.leftHand = r.leftHand;
          const big = r.blowAt != null && r.blowAt === r.punchAt; // the heavy blow, from its wind-up
          who.punch = !standing ? 1 : big ? punchPhase('haymaker', (t - r.punchAt) / FIST_BLOWS.haymaker.length) : (t - (r.punchAt ?? -Infinity)) / PUNCH_SECONDS;
          who.blow = big ? 'haymaker' : undefined;
          who.weapon = weapon ?? (standing ? r.carry ?? null : null);
          who.reloadProgress = reloadProgress;
          who.ringPose = !weapon && standing && r.carry ? roam.arms?.remotePose?.(r) : undefined;
          Object.assign(who, roam.together?.theirs(r, anim)); // a wave, a dance (emotes.js)
          people.add(who);
        }
        tag(r, v?.x ?? d.x, y + 2.15, v?.z ?? d.z);
      }
      roam.together?.ride.draw(people, tags);
    }
    if (golfers.length > 1) golfers.sort((a, b) => a.distance - b.distance);
    roam.game?.drawObservedGolfers?.(golfers.slice(0, MAX_GOLF_OBSERVERS), roam.time);
    for (const g of golfers) roam.game?.observers?.get(g.id)?.person(people, g.who); // golfer.js
    this.tags?.update(tags, roam.player, roam.camera?.position);
  }

  // ---------- golf with others ----------

  /** Course invitations reach available players throughout the room. */
  canInvite(id) {
    const invite = this.invites.state;
    if (!this.online || !golfTravelAllowed(this.roam.player) || !this.availableGolfer(id)) return false;
    return invite.kind === 'idle' || (invite.kind === 'out' && !invite.quick
      && this.now() <= invite.until && invite.guests.size < MAX_OTHER_GOLFERS && !invite.guests.has(id));
  }

  invite(id, holes = 9, teeId, course, { quick = false } = {}) {
    if (!this.canInvite(id)) return false;
    const selectedCourse = courseId(course ?? this.roam.target?.target?.courseId);
    const config = golfCourse(this.roam.world.course, selectedCourse);
    if (!config) return false;
    const selectedTee = teeSet(config, teeId)?.id;
    const msg = this.invites.invite(id, this.now(), MatchSession.newId(), holes, selectedCourse, selectedTee, quick);
    if (!msg) return false;
    const sent = this.sendLiveEv(msg);
    if (!sent) this.invites.gone(id);
    this.changed();
    return sent;
  }

  acceptInvite() {
    if (!this.online || !golfTravelAllowed(this.roam.player)) return false;
    const msg = this.invites.accept(this.now());
    if (!msg) return false;
    const sent = this.sendLiveEv(msg);
    if (!sent) this.invites.end();
    this.changed();
    return sent;
  }

  declineInvite() {
    const msg = this.invites.decline();
    if (msg) this.sendLiveEv(msg);
    this.changed();
  }

  cancelInvite() {
    for (const msg of this.invites.cancel()) this.sendLiveEv(msg);
    this.changed();
  }

  clearInvitation() {
    const kind = this.invites.state.kind;
    if (kind === 'out') this.cancelInvite();
    else if (kind === 'in' || kind === 'accepted') this.declineInvite();
  }

  canStartMatch() {
    const s = this.invites.state;
    return this.online && s.kind === 'out' && this.now() <= s.until && golfTravelAllowed(this.roam.player)
      && [...s.guests].some(([id, ready]) => ready && this.availableGolfer(id));
  }

  availableGolfer(id) {
    const r = this.remote.get(id);
    return !!r?.connected && !!r.state && r.state.mode < GOLF_MODE && r.state.health > 0;
  }

  startMatchAsHost() {
    if (!this.canStartMatch()) return false;
    const group = this.invites.start(id => this.availableGolfer(id));
    if (!group) return false;
    for (const msg of group.cancel) this.sendLiveEv(msg);
    const st = this.invites.state;
    const settings = { holes: st.holes ?? 9, seed: (Math.random() * 2 ** 31) >>> 0, ...courseOption(st.courseId, st.teeId) };
    const session = MatchSession.invite(this.session, { id: st.id, members: [this.session.me, ...group.guests], host: this.session.me, settings });
    return this.startMatch(session, settings);
  }

  startMatch(session, settings) {
    const roam = this.roam;
    this.match = { session, members: new Set(session.players.map((p) => p.id)), offs: [] };
    for (const id of this.match.members) {
      const r = this.remote.get(id);
      if (r?.vehicleId === `golf:${id}`) this.release(r);
    }
    const ok = roam.startGolf(settings.holes, { session, seed: settings.seed, ...courseOption(settings.courseId, settings.teeId) });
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
    on('players', () => {
      if (this.match?.session !== session || !g.round || g.session !== session) return;
      this.match.members = new Set(session.players.map(p => p.id));
      g.syncPlayers();
    });
    on('pos', (m) => g.onRemotePos?.(m));
    on('shot', (m) => g.onRemoteShot?.(m));
    on('rest', (m) => g.onRemoteRest?.(m));
    on('state', (m) => g.onRemoteRoundState?.(m));
    on('hole', (m) => { if (g.session === session) g.gotoHole?.(m.index); });
    on('reconnected', () => { if (g.session === session) g.restoreSnapshot?.(true); });
    on('closed', () => queueMicrotask(() => { if (g.session === session && g.round) g.leave(); }));
    g.restoreSnapshot?.(false);
    g.publishRound?.();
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

  mapPeers() {
    if (!this.online) return [];
    const list = this.remotes().filter(p => this.roam.world.inBounds(p.x, p.z));
    return this.roam.together?.mapPeers(list) ?? list;
  }

  /** Remote players with drawn positions. */
  remotes() {
    const out = [];
    for (const r of this.remote.values()) {
      if (!r.connected || !r.drawn || !r.state) continue;
      out.push({ id: r.id, name: r.name, color: r.color, x: cm(r.drawn.x), y: cm(r.drawn.y), z: cm(r.drawn.z), heading: mrad(r.drawn.heading), mode: this.roam.together?.ride.riders.has(r.id) ? 'vehicle' : MODE_NAMES[r.state.mode],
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
      return { id: q.id, socialId: q.socialReady === false ? undefined : q.socialId, name: cleanName(q.name), color: r?.color ?? q.color,
        me, host: q.id === s.host, connected: q.connected !== false,
        distance: me ? 0 : d, mappable: !!r?.drawn && this.roam.world.inBounds(r.drawn.x, r.drawn.z),
        golfing: me ? p.mode === 'golf' : r?.state?.mode === GOLF_MODE, invitable: !me && this.canInvite(q.id) };
    }).sort((a, b) => (b.me ? 1 : 0) - (a.me ? 1 : 0));
  }

  stats() {
    return { online: this.online, host: this.isHost, remotes: this.remotes().length, inBps: this.traffic.inBps, outBps: this.traffic.outBps,
      pingMs: num(this.session?.ping) ? Math.round(this.session.ping) : null,
      snapshotAgeMs: this.lastEntAt === null ? null : Math.round(this.now() - this.lastEntAt) };
  }
}

/** Fill in where a reused row stands. */
function place(row, x, y, z, heading) {
  row.x = x;
  row.y = y;
  row.z = z;
  if (heading !== undefined) row.heading = heading;
  return row;
}

/** A stable look for a seat, indexed modulo the people palette sizes. */
function lookFor(id) {
  const n = seatNo(id);
  return [(n * 5 + 1) % 6, (n * 3 + 2) % 10, (n * 7 + 3) % 8, (n * 2 + 1) % 7];
}

export { NetLink, WORLD_STATUS } from './city-link.js';
