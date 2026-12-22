const MAX_TEXT = 200;
const MAX_CREW_NAME = 24;
const MAX_MESSAGES = 60;
const MAX_CONVERSATIONS = 64;
const MAX_SEEN = 1024;
const MAX_PENDING = 16;
const MAX_BLOCKED = 256;
const REQUEST_MS = 12000;
const RETRY = 'Reconnecting. Try again when you’re back online.';
const DELIVERY_UNKNOWN = 'The connection changed before delivery was confirmed. Check the conversation before trying again.';
const NO_CREW = 'You aren’t in a crew.';

const resultErrors = {
  'player-unavailable': 'That player is no longer available.',
  'no-crew': NO_CREW,
  'already-in-crew': 'That player is already in a crew.',
  'crew-full': 'That crew is full.',
  'not-leader': 'Only the crew leader can do that.',
  'invite-expired': 'That crew invitation has expired.',
  'invite-pending': 'A crew invitation is already pending.',
  'bad-request': 'Check the message or crew details and try again.',
  rate: 'Give it a moment before trying again.',
};

const fail = error => ({ ok: false, error });
const isId = value => typeof value === 'string' && /^[!-~]{1,96}$/.test(value);
const clean = (value, limit) => {
  const text = typeof value === 'string' ? value.trim() : '';
  return text.length <= limit ? text : '';
};
const displayName = value => typeof value === 'string'
  ? value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').trim().slice(0, 48) || 'Player'
  : 'Player';

function cleanCrew(value, me) {
  const name = clean(value?.name, MAX_CREW_NAME);
  if (!isId(value?.id) || !name || !isId(value.leader) || !Array.isArray(value.members)
    || value.members.length > 50 || !value.members.every(isId) || !value.members.includes(me)
    || !value.members.includes(value.leader)) return null;
  return { id: value.id, name, leader: value.leader, members: [...new Set(value.members)] };
}

function cleanInvite(value) {
  const name = clean(value?.name, MAX_CREW_NAME);
  if (!isId(value?.id) || !isId(value.crewId) || !isId(value.from) || !name || !Number.isFinite(value.expiresInMs)) return null;
  return { id: value.id, crewId: value.crewId, name, from: value.from,
    until: Date.now() + Math.min(2147483647, Math.max(0, value.expiresInMs)) };
}

const newThread = name => ({ name, messages: [], unread: 0 });

/** Room-scoped chat and crew state. Only the server's message echo enters the transcript. */
export class PlayerSocial {
  constructor(changed, notify) {
    this.changed = changed ?? (() => {});
    this.notify = notify;
    this.session = null;
    this.offs = [];
    this.roster = new Map();
    this.reconnecting = false;
    this.me = null;
    this.crew = null;
    this.invite = null;
    this.inviteTimer = null;
    this.crewThread = null;
    this.threads = new Map();
    this.seen = new Set();
    this.pending = new Map();
    this.opened = null;
    this.serial = 0;
    /** Players I don't want to hear from. Ids last as long as a player stays in the city, so blocks do too. */
    this.blocked = new Set();
    this.refPrefix = Math.random().toString(36).slice(2, 12);
  }

  get supported() { return this.session?.socialSupported === true; }
  get online() { return this.supported && !this.reconnecting && this.me !== null; }
  get invitation() {
    if (!this.invite) return null;
    const { until, ...invite } = this.invite;
    const expiresInMs = until - Date.now();
    return expiresInMs > 0 ? { ...invite, expiresInMs } : null;
  }
  get unread() {
    let count = this.crewThread?.unread ?? 0;
    for (const row of this.threads.values()) count += row.unread;
    return count;
  }

  attach(session) {
    this.#clearSession();
    if (!session) { this.changed(); return; }
    this.session = session;
    const on = (type, handler) => this.offs.push(session.on(type, msg => {
      if (this.session === session) handler(msg);
    }));
    on('social', msg => this.#receive(msg));
    on('players', () => {
      const previous = this.me;
      this.#readRoster();
      if (previous !== this.me) this.#sync();
      this.changed();
    });
    on('reconnecting', () => {
      this.reconnecting = true;
      this.#settlePending(DELIVERY_UNKNOWN);
      this.changed();
    });
    on('new-seat', () => {
      this.reconnecting = true;
      this.#resetRoom();
      this.roster.clear();
      this.me = null;
      this.changed();
    });
    on('reconnected', () => {
      this.reconnecting = false;
      this.#readRoster();
      this.#sync();
      this.changed();
    });
    on('closed', () => this.detach());
    this.#readRoster();
    this.#sync();
    this.changed();
  }

  detach() {
    this.#clearSession();
    this.changed();
  }

  #clearSession() {
    for (const off of this.offs) off?.();
    this.offs.length = 0;
    this.session = null;
    this.reconnecting = false;
    this.me = null;
    this.roster.clear();
    this.#resetRoom();
  }

  #resetRoom() {
    this.#settlePending(DELIVERY_UNKNOWN);
    this.crew = this.crewThread = null;
    this.#setInvite(null);
    this.threads.clear();
    this.seen.clear();
    this.opened = null;
  }

  #readRoster() {
    if (!this.supported) {
      if (this.me) this.#resetRoom();
      this.me = null;
      this.roster.clear();
      return;
    }
    const members = Array.isArray(this.session.players) ? this.session.players : [];
    const mySeat = members.find(p => p?.id === this.session.me);
    const nextMe = isId(mySeat?.socialId) && mySeat.socialId !== 'crew' ? mySeat.socialId : null;
    if (this.me && nextMe !== this.me) this.#resetRoom();
    this.me = nextMe;
    this.roster.clear();
    for (const p of members) {
      if (!isId(p?.socialId) || p.socialId === 'crew' || !isId(p.id)) continue;
      this.roster.set(p.socialId, { id: p.socialId, seat: p.id, name: displayName(p.name),
        connected: p.connected !== false && p.socialReady !== false, me: p.id === this.session.me, ...(this.blocked.has(p.socialId) ? { blocked: true } : null) });
    }
  }

  players() {
    return [...this.roster.values()].sort((a, b) => Number(b.me) - Number(a.me));
  }

  isBlocked(id) { return this.blocked.has(id); }

  /** Stop (or start again) hearing from a player: messages, crew and golf invitations, races, emotes, horns and rides. */
  setBlocked(id, on = true) {
    if (!isId(id) || id === this.me) return false;
    if (on) {
      if (this.blocked.size >= MAX_BLOCKED) this.blocked.delete(this.blocked.values().next().value);
      this.blocked.add(id);
      this.threads.delete(id);
      if (this.opened === id) this.opened = null;
      if (this.invite?.from === id) this.#refuse(this.invite);
    } else this.blocked.delete(id);
    const peer = this.roster.get(id);
    if (peer) peer.blocked = on;
    this.onBlocked?.(id, on); // the relay then keeps the two from hurting each other (together.js)
    this.changed();
    return true;
  }

  /** Turn down a blocked player's crew invitation without showing it. */
  #refuse(invite) {
    this.#setInvite(null);
    if (this.refused === invite.id) return;
    this.refused = invite.id;
    void this.#request('crew-reply', { id: invite.id, accept: false });
  }

  conversations() {
    return [...this.threads].reverse().map(([id, thread]) => ({ id, unread: thread.unread,
      name: this.roster.get(id)?.name ?? thread.name, connected: this.online && this.roster.get(id)?.connected === true }));
  }

  messages(id) { return [...((id === 'crew' ? this.crewThread : this.threads.get(id))?.messages ?? [])]; }

  open(id) {
    const previous = this.opened;
    if (id == null) {
      this.opened = null;
      if (previous !== null) this.changed();
      return true;
    }
    const peer = this.roster.get(id);
    const thread = id === 'crew' ? this.crewThread
      : this.threads.get(id) ?? (peer && !peer.me ? this.#thread(id, peer.name) : null);
    if (!thread) return false;
    const unread = thread.unread;
    this.opened = id;
    thread.unread = 0;
    if (previous !== id || unread) this.changed();
    return true;
  }

  #thread(id, name) {
    const thread = this.threads.get(id) ?? newThread(name);
    this.threads.delete(id);
    if (this.threads.size >= MAX_CONVERSATIONS) {
      for (const oldest of this.threads.keys()) {
        if (oldest !== this.opened) { this.threads.delete(oldest); break; }
      }
    }
    thread.name = name;
    this.threads.set(id, thread);
    return thread;
  }

  #receive(msg) {
    if (!this.online) return;
    if (msg?.op === 'result') {
      if (typeof msg.ok !== 'boolean' || !this.pending.has(msg.ref)) return;
      const operation = this.pending.get(msg.ref).op;
      const joining = operation === 'crew-create' || operation === 'crew-reply';
      const reason = typeof msg.reason === 'string' ? msg.reason : '';
      const error = joining && reason === 'already-in-crew' ? 'Leave your current crew first.'
        : Object.hasOwn(resultErrors, reason) ? resultErrors[reason] : 'This request could not be completed. Try again.';
      this.#settle(msg.ref, msg.ok ? { ok: true } : fail(error));
    } else if (msg?.op === 'state') this.#applyState(msg);
    else if (msg?.op === 'message') this.#applyMessage(msg);
  }

  #applyState(msg) {
    const crew = msg.crew === null ? null : cleanCrew(msg.crew, this.me);
    const invite = msg.invite === null ? null : cleanInvite(msg.invite);
    if ((!crew && msg.crew !== null) || (!invite && msg.invite !== null)) return;
    if (this.crew?.id !== crew?.id) {
      this.crewThread = crew ? newThread(crew.name) : null;
      if (this.opened === 'crew') this.opened = null;
    }
    this.crew = crew;
    const unwanted = invite && this.blocked.has(invite.from) ? invite : null;
    const notice = this.#setInvite(unwanted ? null : invite);
    if (unwanted) this.#refuse(unwanted);
    this.changed();
    if (notice) this.notify?.(notice);
  }

  #setInvite(invite) {
    clearTimeout(this.inviteTimer);
    this.inviteTimer = null;
    const previous = this.invite;
    if (invite && previous?.id === invite.id) invite.until = Math.min(invite.until, previous.until);
    this.invite = invite;
    const current = this.invitation;
    if (!current) return null;
    this.inviteTimer = setTimeout(() => { this.inviteTimer = null; this.changed(); }, current.expiresInMs);
    return previous?.id === invite.id ? null : `Crew invitation from ${this.roster.get(invite.from)?.name ?? 'a player'}.`;
  }

  #applyMessage(msg) {
    const text = clean(msg.text, MAX_TEXT);
    if (!text || !isId(msg.id) || !isId(msg.from)) return;
    const mine = msg.from === this.me;
    if (this.blocked.has(msg.from)) return;
    let id, thread;
    if (msg.channel === 'crew' && this.crew && msg.crewId === this.crew.id) {
      id = 'crew';
      thread = this.crewThread;
    } else if (msg.channel === 'dm' && isId(msg.to) && (mine || msg.to === this.me)) {
      id = mine ? msg.to : msg.from;
      if (id === this.me || id === 'crew') return;
      thread = this.threads.get(id);
    } else return;
    const crewId = id === 'crew' ? this.crew.id : '';
    const key = `${id}\0${crewId}\0${msg.id}`;
    if (this.seen.has(key) || thread?.messages.some(row => row.id === msg.id)) return;
    if (id !== 'crew') thread = this.#thread(id, this.roster.get(id)?.name ?? thread?.name ?? 'Player');
    this.seen.add(key);
    if (this.seen.size > MAX_SEEN) this.seen.delete(this.seen.values().next().value);
    const name = this.roster.get(msg.from)?.name ?? (id !== 'crew' && !mine ? thread.name : 'Player');
    thread.messages.push({ id: msg.id, text, mine, name });
    if (thread.messages.length > MAX_MESSAGES) thread.messages.shift();
    const unseen = this.opened !== id && !mine;
    const notice = unseen && !thread.unread ? (id === 'crew' ? `New message in ${this.crew.name}.` : `New message from ${name}.`) : null;
    if (unseen) thread.unread = Math.min(MAX_MESSAGES, thread.unread + 1);
    this.changed();
    if (notice) this.notify?.(notice);
  }

  #sync() {
    if (this.online) this.#transmit({ op: 'sync' });
  }

  #transmit(payload) {
    try {
      const { session } = this;
      if (typeof session.sendLive === 'function') return session.sendLive('social', payload);
      return session.send('social', payload) !== false;
    } catch { return false; }
  }

  #request(op, payload = {}) {
    if (!this.online) return Promise.resolve(fail(this.supported ? RETRY : 'Player chat is unavailable in this room.'));
    if (this.pending.size >= MAX_PENDING) return Promise.resolve(fail('Wait for the pending requests to finish.'));
    const ref = `s-${this.refPrefix}-${(++this.serial).toString(36)}`;
    return new Promise(resolve => {
      const timeout = setTimeout(() => this.#settle(ref, fail('The server did not confirm this request. Check before trying again.')), REQUEST_MS);
      this.pending.set(ref, { op, resolve, timeout });
      if (!this.#transmit({ op, ref, ...payload })) this.#settle(ref, fail(RETRY));
    });
  }

  #settle(ref, result) {
    const request = this.pending.get(ref);
    if (!request) return;
    this.pending.delete(ref);
    clearTimeout(request.timeout);
    request.resolve(result);
  }

  #settlePending(error) {
    for (const ref of this.pending.keys()) this.#settle(ref, fail(error));
  }

  async dm(peer, text) {
    text = clean(text, MAX_TEXT);
    if (!text) return fail('Enter a message with 1 to 200 characters.');
    if (this.online && (!this.roster.get(peer)?.connected || peer === this.me)) return fail('Choose another player who is online.');
    if (this.blocked.has(peer)) return fail('Unblock this player to send a message.');
    return this.#request('dm', { to: peer, text });
  }

  async createCrew(name) {
    name = clean(name, MAX_CREW_NAME);
    if (!name) return fail('Use a crew name with 1 to 24 characters.');
    if (this.online && this.crew) return fail('Leave your current crew first.');
    return this.#request('crew-create', { name });
  }

  async inviteCrew(peer) {
    if (this.online && !this.crew) return fail(NO_CREW);
    if (this.online && (!this.roster.get(peer)?.connected || this.crew.members.includes(peer))) {
      return fail('Choose an online player outside your crew.');
    }
    return this.#request('crew-invite', { to: peer });
  }

  async replyCrew(accept) {
    const invite = this.invitation;
    if (this.online && (!invite || typeof accept !== 'boolean')) return fail('There is no active crew invitation.');
    return this.#request('crew-reply', { id: invite?.id, accept });
  }

  async leaveCrew() {
    if (this.online && !this.crew) return fail(NO_CREW);
    return this.#request('crew-leave');
  }

  async crewChat(text) {
    text = clean(text, MAX_TEXT);
    if (!text) return fail('Enter a message with 1 to 200 characters.');
    if (this.online && !this.crew) return fail(NO_CREW);
    return this.#request('crew-chat', { text });
  }
}
