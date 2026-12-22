import { newKey } from './net.js';

export const WORLD_STATUS = Object.freeze({
  idle: 'Waiting to join the city…',
  connecting: 'Joining the shared city…',
  full: 'The city is full. You’ll join automatically when a place opens.',
  queued: 'Waiting for a place in Chillicothe…',
  offline: 'The city is temporarily unavailable. Reconnecting automatically…',
  reconnecting: 'Connection lost. Rejoining the city…',
  restarting: 'The city is being updated. You’ll be back where you were in a moment…',
  online: 'Chillicothe · shared world',
});

/** A dropped connection is usually back within a second: play goes on meanwhile, in the city as it was (roam-net.js). */
export const GRACE_MS = 1500;

/** Admit play only after the shared relay assigns a seat. All retries target the same city. */
export class NetLink {
  constructor(net, { url, RoomSession, keyStore = null, onStatus = null,
    setTimeout: st = (fn, ms) => globalThis.setTimeout(fn, ms), clearTimeout: ct = (id) => globalThis.clearTimeout(id) }) {
    Object.assign(this, { net, url, RoomSession, keyStore, onStatus, st, ct });
    this.key = keyStore?.get() || newKey();
    keyStore?.set(this.key);
    this.status = 'idle';
    this.position = 0;
    this.stopped = false;
    this.delay = 3000;
    this.timer = null;
    this.grace = null;
    this.busy = false;
    this.session = null;
  }

  set(status) {
    this.status = status;
    this.net?.changed();
    this.onStatus?.();
  }

  bind(net) {
    this.net = net;
    if (this.session) net.attach(this.session);
  }

  stop() {
    this.stopped = true;
    this.ct(this.timer);
    this.ct(this.grace);
    this.session?.leave();
  }

  replaced() {
    this.key = newKey();
    this.keyStore?.set(this.key);
  }

  async start() {
    if (this.session || this.busy || this.stopped) return;
    this.busy = true;
    this.ct(this.timer);
    this.timer = null;
    if (this.status === 'idle') this.set('connecting');
    try {
      const session = await this.RoomSession.world(this.url, { key: this.key, was: this.seat, onQueue: position => {
        if (this.stopped) return;
        this.position = position;
        this.set('queued');
      } });
      if (this.stopped) { session.leave(); return; }
      this.session = session;
      this.net?.attach(session);
      session.on('reconnecting', event => {
        this.ct(this.grace);
        this.grace = this.st(() => this.set(event?.restart ? 'restarting' : 'reconnecting'), GRACE_MS);
      });
      session.on('reconnected', () => { this.ct(this.grace); this.set('online'); });
      session.on('closed', event => {
        if (session !== this.session) return;
        this.ct(this.grace);
        this.session = null;
        this.seat = session.me; // asked for again if the relay restarts
        this.net?.detach();
        if (event?.reason === 'replaced') {
          // An independently opened copy of this tab now uses our old seat.
          this.replaced();
        }
        this.retry(event?.reason);
      });
      this.delay = 3000;
      this.set('online');
    } catch (error) {
      if (error?.reason === 'replaced') this.replaced();
      this.retry(error?.reason);
    } finally {
      this.busy = false;
    }
  }

  retry(reason) {
    if (this.stopped) return;
    this.set(reason === 'full' ? 'full' : 'offline');
    this.ct(this.timer);
    this.timer = this.st(() => this.start(), this.delay);
    this.delay = Math.min(this.delay * 2, 15000);
  }

  get room() { return this.session ? { code: this.session.code, public: true } : null; }
}
