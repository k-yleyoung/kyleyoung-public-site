// Things players of the shared city do together, on top of roam-net.js: who joined and left, horns, emotes, riding
// in each other's cars (ride-along.js), street races (street-race.js, also alone against rivals), a crew's shared mark, and meeting up.
// Everything goes as {k: 'tg'} live events, checked by together-wire.js. A player whose game is older never says
// 'hi', so nothing here is offered to them, and they ignore what they are sent.
import { cleanTogether, EMOTES, PAY_MAX, TOGETHER } from './together-wire.js';
import { Act } from './emotes.js';
import { guestOf } from './interior-guests.js';
import { buildingKey, floorKey } from './interior-wire.js';
import { RideAlong } from './ride-along.js';
import { StreetRace } from './street-race.js';
import { canDamage } from './combat.js';
import { struckBy, VEHICLES } from './vehicle.js';

const HELLO_EVERY = 25; // s
const CRASH_EVERY = 0.6; // s between two crashes with the same player
const HORN_EVERY = 0.45;
const HORN_RANGE = 140; // m
const LEFT_AFTER = 7; // s without a connection before it counts as leaving
const EMOTE_EVERY = 0.6;
const FOLLOW_EVERY = 1.5;
const ARRIVED = 14; // m
const PAY_EVERY = 40;
const ROOM = 0.55; // m between two players on foot
const STEP_ASIDE = 0.8; // m/s
const MEET_WAIT = 25; // s to find the friend whose link was opened

/** The player id in a link made by meetLink(), or null. It stays in the part of the address no server is sent. */
export function meetFrom(hash) {
  const id = /^#meet=([!-~]{1,96})$/.exec(hash ?? '')?.[1];
  try { return id ? decodeURIComponent(id) : null; } catch { return null; }
}

export class Together {
  /** @param {object} roam @param {import('./roam-net.js').RoamNet} net @param {{hash?: string}} opts */
  constructor(roam, net, { hash = '' } = {}) {
    this.roam = roam;
    this.net = net;
    roam.together = this;
    /** What others' games said in 'hi': seat id → {socialId, v, ride}. */
    this.peers = new Map();
    /** Everyone seen in the city: social id → {name, gone: time their connection went, or null}. */
    this.present = new Map();
    this.acts = new Map();
    this.act = new Act();
    this.marks = new Map(); // crew marks: seat id → {x, z}
    this.follow = null;
    this.helloAt = Infinity;
    this.hornAt = this.emoteAt = this.followAt = this.payAt = this.checkAt = -Infinity;
    this.crashAt = new Map(); // seat id → when the next crash with that player counts
    this.struck = null; // their crash into my car, for the next step of it (roam.js stepVehicle)
    this.meet = meetFrom(hash);
    this.meetUntil = null;
    this.ride = new RideAlong(this);
    this.race = new StreetRace(this);
    roam.on('tick', (dt) => this.tick(dt));
    roam.on('horn', () => this.horn());
    roam.on('hit', (e) => this.crashed(e));
    roam.on('job-paid', (e) => this.shareJob(e));
    roam.on('remote-together', ({ msg, remote }) => this.receive(msg, remote));
    net.onChange(() => this.roster());
    if (net.social) net.social.onBlocked = (id, on) => this.tellBlock(id, on);
    this.roster();
  }

  get now() { return this.net.now() / 1000; }
  peer(id) { const p = this.peers.get(id); return p && p.socialId === this.net.remote.get(id)?.socialId ? p : null; }
  blocked(remote) { return !!this.net.social?.isBlocked(remote?.socialId); }
  send(payload) { return this.net.sendLiveEv({ k: 'tg', ...payload }); }
  toast(text, kind) { this.roam.hud?.toast?.(text, kind); }

  hello() {
    this.helloAt = this.now + HELLO_EVERY;
    this.send({ a: 'hi', v: TOGETHER, ride: this.ride.welcome ? 1 : 0 });
  }

  /** The player list changed: say hello to new games, and tell the player who came and went. */
  roster() {
    const { net } = this, online = net.online;
    if (!online) { this.known = false; return; }
    const now = this.now, first = !this.known, here = new Set();
    for (const r of net.remote.values()) {
      if (!r.socialId) continue;
      here.add(r.socialId);
      const was = this.present.get(r.socialId);
      if (!was) {
        this.present.set(r.socialId, { name: r.name, gone: r.connected ? null : now, told: !r.connected });
        this.helloAt = Math.min(this.helloAt, now + 0.4);
        this.ride.retell();
        if (!first && r.connected && !this.blocked(r)) this.toast(r.name + ' joined the city');
      } else if (r.connected && was.gone !== null) {
        if (was.told && !first && !this.blocked(r)) this.toast(r.name + ' is back');
        was.gone = null;
        was.told = false;
        this.helloAt = Math.min(this.helloAt, now + 0.4);
        this.ride.retell();
      } else if (!r.connected && was.gone === null) was.gone = now;
    }
    for (const [id, was] of this.present) {
      if (here.has(id)) continue;
      this.present.delete(id);
      if (!first && !was.told && !net.social?.isBlocked(id)) this.toast(was.name + ' left the city');
    }
    for (const id of [...this.peers.keys()]) if (!net.remote.get(id)?.connected || !this.peer(id)) this.forget(id);
    if (first) for (const id of net.social?.blocked ?? []) this.tellBlock(id, true); // a new connection
    this.known = true;
  }

  /** For the relay alone: a relay that would pass it on is not told. */
  tellBlock(who, on) {
    if (this.net.session?.togetherSupported === true) this.send({ a: 'block', who, on: on ? 1 : 0 });
  }

  forget(id) {
    this.peers.delete(id);
    this.acts.delete(id);
    this.marks.delete(id);
    this.crashAt.delete(id);
    this.ride.forget(id);
    this.race.gone(id);
    if (this.follow === id) this.stopFollowing();
  }

  tick(dt) {
    const { net } = this, now = this.now;
    if (!net.online) { this.race.tick(dt); return; } // a race against rivals needs nobody else
    if (now >= this.helloAt) this.hello();
    this.ride.tell();
    this.race.tick(dt);
    this.makeRoom(dt);
    if (now >= this.followAt) {
      this.followAt = now + FOLLOW_EVERY;
      this.stepFollow();
      if (this.meet) this.stepMeet(now);
      if (this.roam.touch) this.roam.touch.emotes = this.anyoneNear(60); // the button comes up when there is somebody to see it
      for (const was of this.present.values()) {
        if (was.gone === null || was.told || now - was.gone < LEFT_AFTER) continue;
        was.told = true;
        this.toast(was.name + ' left the city');
      }
    }
  }

  receive(raw, remote) {
    const msg = cleanTogether(raw);
    if (!msg || (msg.to && msg.to !== this.net.me)) return;
    if (msg.a === 'hi') {
      const known = this.peer(remote.id);
      this.peers.set(remote.id, { socialId: remote.socialId, v: msg.v, ride: msg.ride === 1 });
      if (!known) this.helloAt = Math.min(this.helloAt, this.now + 0.4);
      return;
    }
    if (msg.a === 'ride') { this.ride.receive(msg, remote); return; }
    if (this.blocked(remote)) return;
    if (msg.a === 'horn') this.hear(remote);
    else if (msg.a === 'bump') this.bumped(msg, remote);
    else if (msg.a === 'em') this.actOf(remote.id).start(msg.e, this.roam.time);
    else if (msg.a === 'off') this.ride.off(remote);
    else if (msg.a === 'race') this.race.receive(msg, remote);
    else if (msg.a === 'mark') this.markFrom(msg, remote);
    else if (msg.a === 'pay') void this.paid(msg, remote);
    else if (msg.a === 'met') this.toast(remote.name + ' came through your link', 'good');
  }

  /** Two players in one spot (the same car door, the same link) step apart: each game moves its own a little. */
  makeRoom(dt) {
    const { roam } = this, a = roam.avatar, inside = roam.player.mode === 'interior' ? roam.inside : null;
    if ((roam.player.mode !== 'foot' && !inside) || roam.paused || !a.onGround) return;
    const env = inside ? inside.env : roam.env;
    for (const r of this.net.remote.values()) {
      const at = inside ? this.indoors(r, inside) : r.state?.mode === 0 ? r.drawn : null;
      if (!at || Math.abs(at.y - a.y) > 1) continue;
      let dx = a.x - at.x, dz = a.z - at.z, d = Math.hypot(dx, dz);
      const gap = d;
      if (gap >= ROOM) continue;
      if (d < 0.03) { dx = r.id < this.net.me ? 1 : -1; dz = 0; d = 1; } // on the very same spot: one east, the other west
      const step = Math.min(STEP_ASIDE * dt, (ROOM - gap) / 2 + 0.005); // half each, however long the frame was
      const x = a.x + (dx / d) * step, z = a.z + (dz / d) * step;
      if (env.blocked(x, z, 0.35, a.y)) continue;
      a.x = x;
      a.z = z;
      roam.syncFromAvatar();
    }
  }

  /** Where a player in the same room as me is drawn, in the room's own coordinates, or null. */
  indoors(r, inside) {
    const g = r.state?.mode === 3 ? guestOf(r) : null;
    return g && g.building === buildingKey(inside.b?.id) && g.floor === (floorKey(inside.layout?.floor ?? 0) ?? 0) && g.anim !== 'down' ? g.drawn : null;
  }

  // ---------- horns and emotes ----------

  horn() {
    if (this.now < this.hornAt || !this.net.remote.size) return;
    this.hornAt = this.now + HORN_EVERY;
    this.send({ a: 'horn' });
  }

  hear(remote) {
    const { roam } = this, v = remote.vehicleId ? roam.vehicles.get(remote.vehicleId) : null;
    if (!v || v.driver !== remote.id || v.wrecked) return;
    if (roam.systems.authority === 'host') roam.systems.peds.warnOfHorn?.(v);
    const p = roam.player;
    if (Math.hypot(v.x - p.x, v.z - p.z) > HORN_RANGE) return;
    const sound = roam.game?.sound;
    if (sound?.listener) sound.horn?.(v, sound.listener);
  }

  // ---------- one player's car into another's ----------
  // Each game moves only its own player's car and stops it at the other's, so whoever is run into has to be told.

  /** My car hit something (roam.js 'hit'). */
  crashed(e) {
    if (e.target !== 'vehicle' || e.weapon !== 'vehicle' || e.by !== 'me' || !Number.isFinite(e.nx)) return;
    const v = this.roam.vehicles.get(e.id), id = v?.driver;
    if (!id || id === this.net.me || !this.peer(id) || this.now < (this.crashAt.get(id) ?? -Infinity)) return;
    this.crashAt.set(id, this.now + CRASH_EVERY);
    this.send({ a: 'bump', to: id, v: v.id, s: Math.round(Math.min(90, e.speed) * 10), n: Math.round(Math.atan2(-e.nx, e.nz) * 1000) });
  }

  /** Another player says they ran into my car: only when their car is at mine, and no faster than it was going. */
  bumped(msg, remote) {
    const { roam } = this, v = roam.myVehicle(), o = roam.vehicles.get(remote.vehicleId);
    if (!v || v.id !== msg.v || !o || o.driver !== remote.id || v.kind === 'heli' || o.kind === 'heli' || this.now < (this.crashAt.get(remote.id) ?? -Infinity)) return;
    if (v.protected || o.protected || !canDamage(roam.world, v) || !canDamage(roam.world, o)) return;
    let near = Math.hypot(o.x - v.x, o.z - v.z), fastest = Math.abs(o.speed || 0);
    for (const at of remote.vinterp?.ahead() ?? []) {
      near = Math.min(near, Math.hypot(at[0] - v.x, at[2] - v.z));
      fastest = Math.max(fastest, Math.abs(at[6]));
    }
    const mine = Math.abs(v.speed || 0), nx = Math.sin(msg.n / 1000), nz = -Math.cos(msg.n / 1000);
    if (near > (VEHICLES[v.kind].length + VEHICLES[o.kind].length) / 2 + 2 + mine * 0.3) return;
    const speed = Math.min(msg.s / 10, fastest + mine + 3);
    if (speed < 3) return;
    this.crashAt.set(remote.id, this.now + CRASH_EVERY);
    this.struck = { o, nx, nz, speed };
  }

  takeStruck(v) {
    const { o, nx, nz, speed } = this.struck;
    this.struck = null;
    return struckBy(v, o, nx, nz, speed);
  }

  actOf(id) {
    let act = this.acts.get(id);
    if (!act) this.acts.set(id, act = new Act());
    return act;
  }

  /** Whether the player can act something out now; the reason when they cannot. */
  emoteBlock() {
    const r = this.roam, p = r.player;
    if (p.mode !== 'foot') return 'Step out first.';
    if (!r.loadout.holstered && r.loadout.weapon !== 'fist') return 'Put your weapon away first.';
    return '';
  }

  emote(kind) {
    const why = this.emoteBlock();
    if (why) { this.roam.hud.showNotice(why, 2); return false; }
    if (this.now < this.emoteAt) return false;
    this.emoteAt = this.now + EMOTE_EVERY;
    this.act.start(kind, this.roam.time);
    if (this.net.remote.size) this.send({ a: 'em', e: kind });
    return true;
  }

  /** H to a neighbor is a wave: other players see it too (neighbor.js). */
  greeted() { if (this.net.online && this.net.remote.size && this.now >= this.emoteAt) { this.emoteAt = this.now + EMOTE_EVERY; this.send({ a: 'em', e: EMOTES.indexOf('wave') }); } }

  /** Added to my own body's description while I act something out (roam.js render). */
  mine() {
    if (this.act.kind < 0) return null;
    const r = this.roam, a = r.avatar;
    return this.act.extra(r.time, { still: r.reducedMotion?.matches, moving: a.anim !== 'idle',
      busy: r.player.mode !== 'foot' || r.aiming || r.time - r.punchAt < 0.5 || a.swimming || !a.onGround });
  }

  /** The same for another player (roam-net.js drawPeople). */
  theirs(remote, anim) {
    const act = this.acts.get(remote.id);
    if (!act || act.kind < 0) return null;
    return act.extra(this.roam.time, { still: this.roam.reducedMotion?.matches, moving: anim !== 'idle', busy: remote.state?.mode !== 0 || !!remote.state?.armed });
  }

  anyoneNear(range) {
    const p = this.roam.player;
    for (const r of this.net.remote.values()) if (r.drawn && Math.hypot(r.drawn.x - p.x, r.drawn.z - p.z) < range) return true;
    return false;
  }

  // ---------- finding each other ----------

  isCrew(remote) { return !!remote?.socialId && !!this.net.social?.crew?.members.includes(remote.socialId); }

  /** Route to a player, kept up to date as they move, until you reach them or choose another route. */
  goTo(id) {
    const r = this.net.remote.get(id);
    if (!r?.drawn || !this.roam.town) return false;
    this.follow = id;
    this.stepFollow();
    this.toast('Route to ' + r.name);
    return true;
  }

  stepFollow() {
    if (!this.follow) return;
    const town = this.roam.town, r = this.net.remote.get(this.follow), p = this.roam.player;
    if (this.followed && town.waypoint !== this.followed) { this.follow = this.followed = null; return; } // they chose another
    if (!r?.drawn) { this.stopFollowing(); return; }
    if (Math.hypot(r.drawn.x - p.x, r.drawn.z - p.z) < ARRIVED) {
      this.toast('You found ' + r.name, 'good');
      this.stopFollowing();
      return;
    }
    if (this.followed && Math.hypot(r.drawn.x - this.followed[0], r.drawn.z - this.followed[1]) < 8) return;
    town.waypoint = this.followed = [r.drawn.x, r.drawn.z];
    this.roam.mapClock = 0;
  }

  stopFollowing() {
    const town = this.roam.town;
    if (town && this.followed && town.waypoint === this.followed) town.waypoint = null;
    this.follow = this.followed = null;
  }

  /** Whether the relay can keep a mark within the crew. The live one from before would show it to everyone. */
  get canMark() { return this.net.online && this.net.session?.togetherSupported === true && !!this.net.social?.crew; }

  /** Show my waypoint to my crew, or take it back. */
  shareMark(on = true) {
    if (!this.canMark) return false;
    const w = on ? this.waypoint() : null;
    if (on && !w) return false;
    return this.send({ a: 'mark', p: w ? [Math.round(w[0]), Math.round(w[1])] : null });
  }

  waypoint() {
    const town = this.roam.town, w = town?.waypoint;
    if (w == null) return null;
    if (Array.isArray(w)) return w;
    return town.atlas?.place(w)?.pos ?? null;
  }

  markFrom(msg, remote) {
    if (!this.isCrew(remote)) return;
    if (!msg.p || !this.roam.world.inBounds(msg.p[0], msg.p[1])) { this.marks.delete(remote.id); return; }
    this.marks.set(remote.id, msg.p);
    this.toast(remote.name + ' marked a place for the crew');
    this.net.changed();
  }

  /** Marks for the round map: the crew at any distance, others only inside it (hud-roam.js drawMap). */
  mapPeers(list) {
    for (const p of list) {
      p.crew = this.isCrew(this.net.remote.get(p.id));
      p.marked = p.crew ? this.marks.get(p.id) : undefined;
    }
    return list;
  }

  /** A link that puts a friend in this city next to me. It names only my place in this session and dies with it. */
  meetLink() {
    const me = this.net.social?.me;
    return me ? location.origin + '/cta#meet=' + encodeURIComponent(me) : null;
  }

  /** Somebody opened a friend's link: stand them beside that friend once both are in. */
  stepMeet(now) {
    const { roam, net } = this, p = roam.player;
    this.meetUntil ??= now + MEET_WAIT;
    let friend = null;
    for (const r of net.remote.values()) if (r.socialId === this.meet) friend = r;
    if (!friend?.connected || !friend.drawn) {
      if (now < this.meetUntil) return;
      this.meet = null;
      this.toast('Your friend isn’t in the city right now');
      return;
    }
    this.meet = null;
    if (p.mode !== 'foot' && p.mode !== 'swim') return;
    const spot = this.spotNear(friend.drawn.x, friend.drawn.z);
    if (!spot) { this.goTo(friend.id); return; }
    void roam.teleport(spot[0], spot[1], Math.atan2(friend.drawn.x - spot[0], spot[1] - friend.drawn.z));
    net.syncPosition();
    this.send({ a: 'met', to: friend.id });
    this.toast('You’re with ' + friend.name, 'good');
  }

  /** Open ground a few steps from (x, z), or null. */
  spotNear(x, z) {
    const { env, world } = this.roam;
    for (const far of [4, 6, 9, 13, 18]) {
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6, u = x + Math.sin(a) * far, v = z - Math.cos(a) * far;
        if (world.inBounds(u, v) && !world.buildingAt(u, v) && !world.waterAt(u, v) && !env.blocked(u, v, 0.6)) return [u, v];
      }
    }
    return null;
  }

  // ---------- pay for a job done together ----------

  /** I was paid for a street job: crew members in my car get half as much again, from the customer, not from me. */
  shareJob({ delta } = {}) {
    const v = this.roam.myVehicle(), s = Math.min(PAY_MAX, Math.round((delta || 0) / 2));
    if (!v || s < 1) return;
    for (const [id, o] of this.ride.riders) {
      const r = this.net.remote.get(id);
      if (o.v !== v.id || !this.isCrew(r)) continue;
      this.send({ a: 'pay', to: id, s });
      this.toast(r.name + ' earned $' + s + ' riding along', 'good');
    }
  }

  async paid(msg, remote) {
    const r = this.roam;
    // Only from a crew member whose car I am sitting in, and not twice in a row.
    if (!this.ride.riding || r.seatedIn()?.driver !== remote.id || !this.isCrew(remote) || this.now < this.payAt) return;
    this.payAt = this.now + PAY_EVERY;
    try {
      const earned = await r.wallet?.awardCash?.(msg.s);
      if (!(earned > 0)) return;
      r.hud.setCash(r.wallet.cash);
      this.toast('Your share of the job · +$' + earned, 'good');
    } catch { /* The wallet reports its own trouble. */ }
  }
}
