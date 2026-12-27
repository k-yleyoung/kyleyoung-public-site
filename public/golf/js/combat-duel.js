// Fights between players over a connection with some delay. A hit is the shooter's to claim and the victim's to check
// (roam.js receiveHit); this makes that fair at 100 ms and more:
// - A claim is judged against where I was in the last moments, not only where I am now: a round that struck me on the
//   shooter's screen counts, one at a place I left longer ago, or over my head when I am crouched, does not.
// - A heavy blow is announced as the arm goes back, and so is a raised guard, so both can be seen and answered in time.
//   Someone whose blow is turned aside is told, and is off balance for a moment as anybody else would be.
// The announcements are small 'ev' messages the relay passes on as they are; older games ignore them. Shots and blows
// themselves go as 'fire', which the relay rebuilds from the fields it knows: nothing can be added to those.
import { BODY_PARTS } from './combat.js';
import { hypot } from './object-shape.js';

export const DUEL = Object.freeze({
  remember: 0.5, // s of my own track kept: the trip each way at 100 ms, how far behind others are drawn, and some to spare
  slack: 0.75, // m beside my track a claimed hit may be
  tall: 0.25, // m over my head that still counts
  blowFor: 1.1, // s an announced blow is believed
  guardFor: 12, // s a raised guard is shown without news of it
  offBalance: 0.9, // s without a blow after one of mine was turned aside
  sure: 1.5, // s after my hit that somebody going down is put down to it
});

/** Where I have been for the last moments, newest last. */
export class Track {
  constructor() { this.rows = []; }

  add(t, x, y, z, h) {
    const rows = this.rows, last = rows[rows.length - 1];
    if (last && (t < last.t || hypot(x - last.x, z - last.z) > 6)) rows.length = 0; // a new game, or moved by the game and not on foot
    const row = rows.length > 1 && t - rows[1].t >= DUEL.remember ? rows.shift() : {}; // rows that have run out are used again
    row.t = t; row.x = x; row.y = y; row.z = z; row.h = h;
    rows.push(row);
    while (rows.length > 1 && t - rows[1].t >= DUEL.remember) rows.shift();
  }

  /** The latest moment my body was as near to `point` as it ever was: {x, y, z, h, off}, `off` metres beside it; null when never at that height. */
  nearest(point) {
    let best = null, off = Infinity;
    for (let i = this.rows.length - 1; i >= 0; i--) {
      const r = this.rows[i];
      if (point[1] > r.y + r.h + DUEL.tall || point[1] < r.y - 0.3) continue;
      const d = Math.max(0, hypot(point[0] - r.x, point[2] - r.z) - 0.35);
      if (d < off - 1e-6) { off = d; best = r; }
    }
    return best && { x: best.x, y: best.y, z: best.z, h: best.h, off };
  }
}

/**
 * What to judge a claim on me against: my place at the moment it fits best, or null when it fits none. Blasts keep
 * their own rule (roam-combat.js acceptBlast), so for them it is where I am now.
 */
export function placeFor(claim, track, now, thrown = false) {
  if (thrown) return now;
  if (!Array.isArray(claim?.point) || !claim.point.every(Number.isFinite)) return null;
  const was = track.nearest(claim.point);
  return was && was.off <= DUEL.slack ? { ...now, x: was.x, y: was.y, z: was.z, h: was.h } : null;
}

/** Is a heavy blow this remote player announced still under way? */
export const heavyFrom = (remote, now) => now - (remote?.blowAt ?? -Infinity) < DUEL.blowFor;

/** How far up a remote player's announced guard is, 0..1. */
export function guardOf(remote, now) {
  const since = now - (remote.guardSince ?? -Infinity);
  return remote.guarding && since < DUEL.guardFor ? Math.min(1, Math.max(0, since / 0.12)) : 0;
}

/**
 * The damage of a hit as it goes to the relay, which allows a head shot's only at the height of a standing head: one on
 * somebody crouched is sent as a body shot, or it would be refused altogether.
 */
export const relayDamage = (h, target) => (h.kind === 'player' && h.part === 'head' && target?.low ? h.damage / BODY_PARTS.head : h.damage);

export class Duel {
  /** @param {object} roam the Roam game */
  constructor(roam) {
    this.roam = roam;
    this.track = new Track();
    this.lastHit = new Map(); // remote player id -> when I last struck them
    this.told = false; // the guard as the others know it
    this.toldAt = -Infinity;
  }

  get net() { return this.roam.net?.online ? this.roam.net : null; }

  /** Every step: remember where I am, tell of my guard, notice who went down to my hit. */
  step(height) {
    const r = this.roam, p = r.player, net = this.net;
    this.track.add(r.time, p.x, p.y, p.z, height);
    if (!net) { this.told = false; if (this.lastHit.size) this.lastHit.clear(); return; }
    const up = p.mode === 'foot' && !!r.arms?.brawl?.guard;
    // At most five of these a second, and again now and then while it stays up.
    if ((up !== this.told && r.time - this.toldAt > 0.2) || (up && r.time - this.toldAt > DUEL.guardFor * 0.6)) {
      this.told = up;
      this.toldAt = r.time;
      net.sendLiveEv({ k: 'guard', on: up ? 1 : 0 });
    }
    for (const [id, at] of this.lastHit) {
      const down = net.remote?.get(id)?.state?.mode === 5;
      if (down) r.hud?.hitMarker?.(true); // it was my hit that put them down
      if (down || r.time - at > DUEL.sure) this.lastHit.delete(id);
    }
  }

  /** My hit on another player. */
  struck(id) { if (this.net) this.lastHit.set(id, this.roam.time); }

  /** My arm goes back for a heavy blow: tell the others, who can see it coming then. */
  windUp() { if (this.roam.player.mode === 'foot') this.net?.sendLiveEv({ k: 'blow' }); }

  /** I turned a blow aside: if a player threw it, they should know. */
  turnedAside(from) {
    const r = this.roam, net = this.net;
    if (!net || !from || r.player.mode !== 'foot') return;
    let best = null, d = 1.2;
    for (const t of r.remoteTargets ?? []) { const m = hypot(t.x - from[0], t.z - from[2]); if (t.kind === 'player' && net.remote.has(t.id) && m < d) { d = m; best = t; } }
    if (best) net.sendLiveEv({ k: 'parry', to: best.id });
  }

  /** 'blow', 'guard' and 'parry' from another player (roam-net.js onEv). */
  receive(msg, remote) {
    const r = this.roam, now = r.time;
    if (msg.k === 'guard') {
      const on = msg.on === 1 && remote.state?.mode === 0;
      if (on && !remote.guarding) remote.guardSince = now;
      remote.guarding = on;
    } else if (msg.k === 'blow') {
      if (remote.state?.mode !== 0 || heavyFrom(remote, now - 0.4)) return; // not faster than anyone can throw them
      remote.blowAt = now;
      remote.guarding = false;
      if (remote.carry) { remote.swingAt = now; return; }
      if (now - (remote.punchAt ?? -Infinity) > 1.25) remote.guardAt = now;
      remote.leftHand = false;
      remote.punchAt = now;
    } else if (msg.k === 'parry' && msg.to === r.net?.me) {
      const d = remote.drawn, p = r.player;
      // Believed only just after a blow of mine reached them.
      if (p.mode !== 'foot' || !d || hypot(d.x - p.x, d.z - p.z) > 4 || !this.lastHit.has(remote.id)) return;
      this.lastHit.delete(remote.id);
      r.arms?.brawl?.offBalance(DUEL.offBalance, [d.x, d.z]);
    }
  }
}
