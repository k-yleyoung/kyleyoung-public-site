// Multiplayer sessions: RoomSession talks to the golf-rooms relay (private rooms and the shared open
// world); MatchSession is one golf match inside a bigger room; LocalSession is pass-and-play on one device.
// All three expose { code, me, host, isHost, players, started, settings, snapshot, send, on, sendPos, leave }.

const POS_INTERVAL_MS = 1000 / 12;
const ENT_INTERVAL_MS = 1000 / 8;
const RETRY_FIRST_MS = 500;
const RETRY_MAX_MS = 8000;
const GIVE_UP_MS = 60000;
const MAX_QUEUE = 200;
const KEY_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const MATCH_ID = /^[A-Za-z0-9_-]{1,24}$/;
const MATCH_TYPES = new Set(['shot', 'rest', 'hole', 'start', 'chat']);
const MAX_MATCH_MEMBERS = 10;

/** Seat capacity of one public free-roam world, including the local player. */
export const WORLD_PLAYER_LIMIT = 50;

/** Real time for the send throttles; tests pass a hand-driven clock with the same shape. */
const REAL_CLOCK = {
  now: () => performance.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id),
};

const plainObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

function randomId(length) {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let id = '';
  for (const b of bytes) id += KEY_CHARS[b & 63];
  return id;
}

const emptySnapshot = () => ({ pos: {}, rest: {}, hole: null, state: {} });

/** Minimal event emitter shared by both session types. */
class Emitter {
  constructor() { this._handlers = new Map(); }
  on(type, fn) {
    if (!this._handlers.has(type)) this._handlers.set(type, new Set());
    this._handlers.get(type).add(fn);
    return () => this._handlers.get(type)?.delete(fn);
  }
  _emit(type, msg) {
    for (const fn of [...(this._handlers.get(type) ?? [])]) {
      try { fn(msg); } catch (err) { console.error(`golf net: '${type}' handler failed`, err); }
    }
  }
}

function sessionError(reason) {
  const err = new Error(`room ${reason}`);
  err.reason = reason;
  return err;
}

/**
 * Validate a match invitation relayed by the room: a good id, 2..10 distinct members who are all in
 * the room, the sender among them and the host one of them. Returns the 'match' event or null.
 */
function parseInvite(msg, players) {
  if (typeof msg.m !== 'string' || !MATCH_ID.test(msg.m) || msg.k !== `${msg.m}:invite` || !plainObject(msg.v)) return null;
  const { members, host, settings } = msg.v;
  if (!Array.isArray(members) || members.length < 1 || members.length > MAX_MATCH_MEMBERS) return null;
  const inRoom = new Set(players.map((p) => p.id));
  if (!members.every((id) => typeof id === 'string' && inRoom.has(id)) || new Set(members).size !== members.length) return null;
  if (!members.includes(msg.from) || !members.includes(host)) return null;
  return { t: 'match', id: msg.m, members: members.slice(), host, settings: settings ?? null, from: msg.from };
}

/**
 * An online room on the golf-rooms relay, with automatic reconnect into the same seat.
 *
 * Events: 'players', 'start', 'pos', 'shot', 'rest', 'hole', 'chat', 'state', 'ent', 'ev', 'm',
 * 'match' (a validated invitation to a golf match in this room), 'error', 'reconnecting',
 * 'reconnected' and 'closed'.
 */
export class RoomSession extends Emitter {
  /**
   * Create a new private room; resolves once the server replies with the room.
   * @param {string} url
   * @param {{name: string, key: string, WebSocketImpl?: typeof WebSocket, clock?: object}} opts
   */
  static create(url, { name, key, WebSocketImpl = globalThis.WebSocket, clock } = {}) {
    return new RoomSession(url, { name, key, WebSocketImpl, clock })._open({ t: 'create', name, key });
  }

  /**
   * Join (or rejoin, with the same key) the room `code`.
   * @param {string} url
   * @param {string} code
   * @param {{name: string, key: string, WebSocketImpl?: typeof WebSocket, clock?: object}} opts
   */
  static join(url, code, { name, key, WebSocketImpl = globalThis.WebSocket, clock } = {}) {
    return new RoomSession(url, { name, key, WebSocketImpl, clock })._open({ t: 'join', code, name, key });
  }

  /**
   * Join the shared open world: the server picks a public room (or returns this key to its seat).
   * Resolves with a session whose `public` is true.
   * @param {string} url
   * @param {{name: string, key: string, WebSocketImpl?: typeof WebSocket, clock?: object}} opts
   */
  static world(url, { name, key, WebSocketImpl = globalThis.WebSocket, clock, onQueue } = {}) {
    const session = new RoomSession(url, { name, key, WebSocketImpl, clock });
    session.onQueue = onQueue;
    return session._open({ t: 'world', name, key, ...(onQueue && { wait: true }) });
  }

  /**
   * @param {string} url
   * @param {{name: string, key: string, WebSocketImpl: typeof WebSocket,
   *   clock?: {now: () => number, setTimeout: Function, clearTimeout: Function}}} opts
   *   clock drives the pos/ent send throttles (defaults to real time).
   */
  constructor(url, { name, key, WebSocketImpl, clock = REAL_CLOCK }) {
    super();
    this.url = url;
    this.name = name;
    this.key = key;
    this._WS = WebSocketImpl;
    this._clock = clock;
    this.code = null;
    this.public = false;
    this.me = null;
    this.host = null;
    this.players = [];
    this.started = false;
    this.settings = null;
    this.snapshot = emptySnapshot();
    this._ws = null;
    this._live = false; // socket open and seated
    this._closed = false;
    this._queue = [];
    // Newest-only outgoing streams: my position and (as host) the entity snapshot.
    this._out = {
      pos: { interval: POS_INTERVAL_MS, wrap: (p) => ({ t: 'pos', p }), value: undefined, timer: null, sentAt: -Infinity },
      ent: { interval: ENT_INTERVAL_MS, wrap: (e) => ({ t: 'ent', e }), value: undefined, timer: null, sentAt: -Infinity },
    };
    this._retryTimer = null;
  }

  get isHost() { return this.me !== null && this.me === this.host; }

  /**
   * Send `{t: type, ...payload}`; queued while reconnecting, dropped after the session has closed.
   * A stored match message (`'m'` with `store: true`) also updates this client's own snapshot.match.
   */
  send(type, payload = {}) {
    if (this._closed) return;
    const msg = { ...payload, t: type };
    if (type === 'm' && msg.store === true && typeof msg.k === 'string' && this.me !== null) {
      (this.snapshot.match ??= {})[msg.k] = { m: msg.m, k: msg.k, v: msg.v ?? null, from: this.me };
    }
    if (this._live) this._ws.send(JSON.stringify(msg));
    else if (this._queue.length < MAX_QUEUE) this._queue.push(msg);
  }

  /** An action for the current world only. Never replay it after reconnecting. */
  sendLive(type, payload = {}) {
    if (!this._live || this._closed) return false;
    this._ws.send(JSON.stringify({ ...payload, t: type }));
    return true;
  }

  /** Share my position; only the newest value is kept and at most 12 frames a second go out. */
  sendPos(p) { this._throttle('pos', p); }

  /** Deliver a mode change before the action that relies on it. */
  sendPosNow(p) { return this._sendNow('pos', p); }

  sendEntNow(snapshot) { return this._sendNow('ent', snapshot); }

  _sendNow(kind, value) {
    if (this._closed) return false;
    const o = this._out[kind];
    if (o.timer !== null) this._clock.clearTimeout(o.timer);
    o.timer = null;
    o.value = value;
    this._flush(kind);
    return this._live;
  }

  /** As the room host, share the traffic/pedestrian/police snapshot; newest only, at most 8 a second. */
  sendEnt(snapshot) { this._throttle('ent', snapshot); }

  _throttle(kind, value) {
    if (this._closed) return;
    const o = this._out[kind];
    o.value = value;
    if (o.timer !== null) return;
    const wait = o.sentAt + o.interval - this._clock.now();
    if (wait <= 0) this._flush(kind);
    else o.timer = this._clock.setTimeout(() => { o.timer = null; this._flush(kind); }, wait);
  }

  _flush(kind) {
    const o = this._out[kind];
    if (o.value === undefined || !this._live) return;
    this._ws.send(JSON.stringify(o.wrap(o.value)));
    o.value = undefined;
    o.sentAt = this._clock.now();
  }

  /** Leave the room on purpose (the seat is freed) and close for good. */
  leave() {
    if (this._closed) return;
    if (this._live) this._ws.send(JSON.stringify({ t: 'leave' }));
    this._shutdown();
  }

  _shutdown(reason = 'closed') {
    if (this._closed) return;
    this._closed = true;
    this._live = false;
    clearTimeout(this._retryTimer);
    for (const o of Object.values(this._out)) if (o.timer !== null) { this._clock.clearTimeout(o.timer); o.timer = null; }
    this._queue = [];
    if (this._ws) {
      this._ws.onclose = null;
      try { this._ws.close(1000); } catch { /* already closed */ }
    }
    this._emit('closed', { t: 'closed', reason });
  }

  /** First connection: resolve with this session on 'room', reject on 'error' or a failed socket. */
  _open(hello) {
    return new Promise((resolve, reject) => {
      this._connect(hello, {
        seated: () => resolve(this),
        refused: (reason) => { this._closed = true; reject(sessionError(reason)); },
        lost: () => { this._closed = true; reject(sessionError('connect')); },
      });
    });
  }

  /** Open a socket, send `hello`, and report the outcome through `cb`. */
  _connect(hello, cb) {
    let ws;
    try { ws = new this._WS(this.url); } catch { cb.lost(); return; }
    this._ws = ws;
    let seated = false;
    let done = false;
    // A proxy can accept the connection without ever returning a seat.
    const deadline = setTimeout(() => {
      if (done || seated) return;
      done = true;
      ws.onclose = null;
      try { ws.close(); } catch { /* already closed */ }
      cb.lost();
    }, 12000);
    ws.onopen = () => ws.send(JSON.stringify(hello));
    ws.onmessage = (ev) => {
      if (done || typeof ev.data !== 'string') return;
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (!msg || typeof msg.t !== 'string') return;
      if (!seated) {
        if (msg.t === 'room') {
          clearTimeout(deadline);
          seated = true;
          if (this.code && (this.code !== msg.code || this.me !== msg.you || (this.epoch != null && msg.epoch !== this.epoch))) {
            // The relay restarted or the reservation expired. Do not replay actions from a past seat.
            this._queue = [];
            for (const out of Object.values(this._out)) out.value = undefined;
            this._emit('new-seat', msg);
          }
          this._applyRoom(msg);
          this._live = true;
          const queued = this._queue.splice(0);
          for (const m of queued) ws.send(JSON.stringify(m));
          this._flush('pos');
          this._flush('ent');
          cb.seated(msg);
        } else if (msg.t === 'queued' && hello.wait && Number.isInteger(msg.position) && msg.position > 0) {
          clearTimeout(deadline); // The open socket now holds our place until the relay admits us.
          this.onQueue?.(msg.position);
        } else if (msg.t === 'error' && msg.reason !== 'rate') {
          clearTimeout(deadline);
          done = true;
          ws.onclose = null;
          ws.close();
          cb.refused(msg.reason);
        }
        return;
      }
      this._receive(msg);
    };
    const ended = (ev) => {
      clearTimeout(deadline);
      if (done) return;
      done = true;
      if (!seated) { cb.lost(); return; }
      this._live = false;
      if (this._closed) return;
      if (ev && ev.code === 4000) { this._shutdown('replaced'); return; } // seat taken over by another tab
      this._reconnect();
    };
    // Some implementations (Node's undici) fire only 'error' when the connection is refused.
    ws.onerror = () => { ended(null); try { ws.close(); } catch { /* not open */ } };
    ws.onclose = ended;
  }

  _reconnect() {
    const startedAt = Date.now();
    let delay = RETRY_FIRST_MS;
    this._emit('reconnecting', { t: 'reconnecting' });
    const attempt = () => {
      if (this._closed) return;
      // A world seat is found again by its key (the server returns it to its seat, or to another public
      // room if the seat has lapsed); a private room is rejoined by code.
      const hello = this.public ? { t: 'world', name: this.name, key: this.key, ...(this.onQueue && { wait: true }) } : { t: 'join', code: this.code, name: this.name, key: this.key };
      this._connect(hello, {
        seated: (msg) => this._emit('reconnected', msg),
        refused: (reason) => this._shutdown(reason),
        lost: () => {
          if (this._closed) return;
          if (Date.now() - startedAt + delay > GIVE_UP_MS) { this._shutdown(); return; }
          this._retryTimer = setTimeout(attempt, delay);
          delay = Math.min(delay * 2, RETRY_MAX_MS);
        },
      });
    };
    this._retryTimer = setTimeout(attempt, delay);
    delay = Math.min(delay * 2, RETRY_MAX_MS);
  }

  _applyRoom(msg) {
    this.code = msg.code;
    this.public = msg.public === true;
    this.me = msg.you;
    this.epoch = msg.epoch;
    this.host = msg.host;
    this.players = msg.players ?? [];
    this.started = !!msg.started;
    this.settings = msg.settings ?? null;
    this.snapshot = { ...emptySnapshot(), ...(msg.snapshot ?? {}) };
  }

  _receive(msg) {
    switch (msg.t) {
      case 'players':
        this.players = msg.players ?? [];
        this.host = msg.host ?? null;
        break;
      case 'start':
        this.started = true;
        this.settings = msg.settings ?? null;
        break;
      case 'pos': this.snapshot.pos[msg.from] = msg.p; break;
      case 'rest': this.snapshot.rest[msg.from] = msg; break;
      case 'hole': this.snapshot.hole = msg; break;
      case 'state': this.snapshot.state[msg.k] = msg.v; break;
      case 'ent': this.snapshot.ent = msg.e; break;
      case 'm':
        if (msg.store === true && typeof msg.k === 'string') (this.snapshot.match ??= {})[msg.k] = { m: msg.m, k: msg.k, v: msg.v ?? null, from: msg.from };
        break;
      default: break;
    }
    this._emit(msg.t, msg);
    if (msg.t === 'm' && typeof msg.k === 'string' && msg.k.endsWith(':invite')) {
      const invite = parseInvite(msg, this.players);
      if (invite) this._emit('match', invite);
    }
  }
}

const ANIM_SWING = 8; // roam-sync ANIMS index of 'swing' (at address)

/**
 * Free-roam player arrays ([x, y, z, heading, ...], 10 long) become the golf controller's
 * [x, z, heading, speed, mode, aim]. With the golfer's cart as an 11th entry (a roam-sync vehicle
 * array) the cart pose is used and the address pose comes through: mode 1 with the aim when swinging.
 */
function golfPos(p) {
  if (!Array.isArray(p)) return p;
  if (p.length === 11 && Array.isArray(p[10]) && p[10].length === 11) {
    const v = p[10];
    return [v[2], v[4], v[5], v[8], p[5] === ANIM_SWING ? 1 : 0, p[3], v[9]];
  }
  if (p.length === 10 || p.length === 11) return [p[0], p[2], p[3], 0, 0, 0];
  return p;
}

/**
 * One golf match inside a bigger room (the shared world), with the surface the golf controller uses:
 * code, me, host, isHost, players, started, settings, snapshot, send, sendPos, on, leave.
 * Only members' messages for this match id reach its handlers, unwrapped to the shapes a
 * RoomSession delivers; 'hole' and 'start' count only from the match host.
 */
export class MatchSession extends Emitter {
  /** A random match id. */
  static newId() { return randomId(10); }

  /**
   * Offer a match to the room (others get a room-level 'match' event) and return the inviter's session.
   * @param {RoomSession} room
   * @param {{id?: string, members: string[], host?: string, settings?: any}} opts
   * @returns {MatchSession}
   */
  static invite(room, { id = MatchSession.newId(), members, host = room.me, settings = null }) {
    room.send('m', { m: id, k: `${id}:invite`, v: { members, host, settings } });
    return new MatchSession(room, { id, members, host });
  }

  /**
   * @param {RoomSession} room the room the match lives in
   * @param {{id: string, members: string[], host: string, toGolfPos?: (p: any) => any}} opts
   *   members: seat ids in the match; host: who moves it on (if they go, the first remaining member
   *   in seat order); toGolfPos maps a room 'pos' value to the golf controller's (null drops it).
   */
  constructor(room, { id, members, host, toGolfPos = golfPos }) {
    super();
    if (typeof id !== 'string' || !MATCH_ID.test(id)) throw new TypeError('MatchSession: bad match id');
    this.room = room;
    this.id = id;
    this._prefix = `${id}:`;
    this._invited = new Set(members);
    this._members = new Set(members);
    this._host = host;
    this._toGolfPos = toGolfPos;
    this._left = false;
    this._offs = [
      room.on('m', (m) => this._receive(m)),
      room.on('pos', (m) => this._pos(m)),
      room.on('players', () => { this._prune(); this._emitPlayers(); }),
      room.on('reconnecting', (m) => this._emit('reconnecting', m)),
      room.on('reconnected', (m) => { this._prune(); this._emit('reconnected', m); }),
      room.on('new-seat', () => this._close()),
      room.on('closed', () => this._close()),
    ];
    this._prune();
  }

  get code() { return this.room.code; }
  get me() { return this.room.me; }
  get isHost() { return this.me !== null && this.me === this.host; }

  /** The room's players who are in this match, in seat order. */
  get players() { return this.room.players.filter((p) => this._members.has(p.id)); }

  /** The match host while present and connected, else the first connected (then any) remaining member. */
  get host() {
    const list = this.players;
    const chosen = list.find((p) => p.id === this._host && p.connected !== false)
      ?? list.find((p) => p.connected !== false) ?? list[0];
    return chosen?.id ?? null;
  }

  get started() { return this._stored('start', true) !== null; }
  get settings() { return this._stored('start', true)?.v?.settings ?? null; }

  /** {pos, rest, hole, state} rebuilt from the room's match store, as the golf controller restores it. */
  get snapshot() {
    const state = {};
    const store = this.room.snapshot?.match ?? {};
    const statePrefix = `${this._prefix}state:`;
    for (const [k, e] of Object.entries(store)) {
      if (!k.startsWith(statePrefix) || !e || e.m !== this.id || !this._invited.has(e.from)) continue;
      const sub = k.slice(statePrefix.length);
      if (sub.startsWith('golfer:') && sub !== 'golfer:' + e.from) continue;
      if (plainObject(e.v) && e.v.k === sub) state[sub] = e.v.v;
    }
    const hole = this._stored('hole', true);
    return { pos: {}, rest: {}, hole: hole ? { ...hole.v, t: 'hole', from: hole.from } : null, state };
  }

  /**
   * Send a golf message to the other members. 'state', 'start' and 'hole' are stored in the room for
   * rejoin; 'start' and 'hole' are dropped unless this player is the match host.
   */
  send(type, payload = {}) {
    if (this._left) return;
    if ((type === 'start' || type === 'hole') && !this.isHost) return;
    if (type === 'state') {
      if (typeof payload.k !== 'string') return;
      this.room.send('m', { m: this.id, k: `${this._prefix}state:${payload.k}`, v: payload, store: true });
      return;
    }
    this.room.send('m', { m: this.id, k: this._prefix + type, v: payload, store: type === 'start' || type === 'hole' });
  }

  /** Free-roam position sync already shares where everyone is. */
  sendPos() {}

  /** Leave the match (not the room): tells the other members and fires 'closed' here. */
  leave() {
    if (this._left) return;
    this.room.send('m', { m: this.id, k: `${this._prefix}leave`, v: {} });
    this._close();
  }

  /** A stored message of this match (`type` 'start' or 'hole'), if it came from its host. */
  _stored(type, hostOnly) {
    const e = this.room.snapshot?.match?.[this._prefix + type];
    if (!e || e.m !== this.id || !this._invited.has(e.from) || !plainObject(e.v)) return null;
    if (hostOnly && e.from !== this._host && e.from !== this.host) return null;
    return e;
  }

  _receive(msg) {
    if (this._left || msg.m !== this.id || typeof msg.k !== 'string' || !msg.k.startsWith(this._prefix)) return;
    const from = msg.from;
    if (!this._members.has(from) || from === this.me || !plainObject(msg.v)) return;
    const kind = msg.k.slice(this._prefix.length);
    if (kind.startsWith('state:')) {
      const k = kind.slice(6);
      if (msg.v.k === k) this._emit('state', { t: 'state', k, v: msg.v.v, from });
      return;
    }
    if (kind === 'leave') {
      this._members.delete(from);
      this._emitPlayers();
      return;
    }
    if (!MATCH_TYPES.has(kind)) return;
    if ((kind === 'hole' || kind === 'start') && from !== this.host) return;
    this._emit(kind, { ...msg.v, t: kind, from });
  }

  _pos(msg) {
    if (this._left || !this._members.has(msg.from) || msg.from === this.me) return;
    const p = this._toGolfPos(msg.p);
    if (p != null) this._emit('pos', { t: 'pos', p, from: msg.from });
  }

  /** Members who have left the room are out of the match. */
  _prune() {
    const inRoom = new Set(this.room.players.map((p) => p.id));
    for (const id of this._members) if (!inRoom.has(id)) this._members.delete(id);
  }

  _emitPlayers() {
    if (!this._left) this._emit('players', { t: 'players', players: this.players, host: this.host });
  }

  _close() {
    if (this._left) return;
    this._left = true;
    for (const off of this._offs) off();
    this._emit('closed', { t: 'closed' });
  }
}

/** Pass-and-play on one device: same surface as RoomSession, nothing goes over the network. */
export class LocalSession extends Emitter {
  constructor(players) {
    super();
    this.code = null;
    this.players = players.map((p) => ({ ...p, connected: true }));
    this.me = this.players[0]?.id ?? null;
    this.host = this.me;
    this.isHost = true;
    this.started = false;
    this.settings = null;
    this.snapshot = emptySnapshot();
  }

  /** Make `id` the player whose turn it is; fires 'players' when it changes. */
  setActive(id) {
    if (id === this.me) return;
    this.me = id;
    this._emit('players', { t: 'players', players: this.players, host: this.host });
  }

  send(type, payload = {}) {
    if (type === 'start') {
      this.started = true;
      this.settings = payload.settings ?? null;
    }
  }

  sendPos() {}
  leave() {}
}

/** WebSocket URL of the room server for this page; `?ws=<url>` overrides it for local testing. */
export function roomUrl(location = globalThis.location) {
  const override = new URLSearchParams(location.search ?? '').get('ws');
  const local = host => ['localhost', '127.0.0.1', '[::1]'].includes(host);
  if (override && local(new URL(location.protocol + '//' + location.host).hostname)) {
    try {
      const url = new URL(override);
      if (['ws:', 'wss:'].includes(url.protocol) && local(url.hostname)) return url.href;
    } catch { /* use the same-origin relay */ }
  }
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/golf/ws`;
}

/** 24 random URL-safe characters identifying this player's seat for rejoin. */
export function newKey() {
  return randomId(24);
}

/** Shareable link that opens the game and joins room `code`. */
export function inviteLink(code, location = globalThis.location) {
  // No trailing slash: Next redirects /golf/ to /golf, and the link should load without a hop.
  return `${location.origin}/golf?room=${encodeURIComponent(code)}`;
}
