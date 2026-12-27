// Fights between players over a connection with 100 ms and more between them (combat-duel.js), against the network the
// smoothness tests use (net-sim.mjs) and roam.js's own receiving side.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DUEL, Duel, Track, guardOf, heavyFrom, placeFor, relayDamage } from '../../public/golf/js/combat-duel.js';
import { FIST_BLOWS } from '../../public/golf/js/combat-melee.js';
import { Interp } from '../../public/golf/js/roam-sync.js';
import { Brawl } from '../../public/golf/js/combat-brawl.js';
import { Roam } from '../../public/golf/js/roam.js';
import { combatWorld } from './combat-helpers.mjs';
import { PATHS, simulate } from './net-sim.mjs';

/** Shots at exactly where a moving player is drawn: the share their own game accepts. `late`: extra ms before the claim arrives. */
function honest(path, latency, { late = 0, seed = 1 } = {}) {
  const run = simulate(() => { const i = new Interp({ cadence: 100, angles: [3], linear: [6, 7] }); return { push: (at, v, sent) => i.push(at, v, sent), sample: (t) => i.sample(t) }; }, path, { latency, seed });
  const track = new Track(), claims = run.frames.map(([t, x, z]) => ({ at: t + latency + 25 + late, point: [x + 0.3, 221.2, z] }));
  let ok = 0, n = 0, k = 0;
  for (let t = 0; t < path.s * 1000; t += 16.67) {
    const [x, y, z] = path.at(t);
    track.add(t / 1000, x, y, z, 1.8);
    for (; k < claims.length && claims[k].at <= t; k++) { n++; if (placeFor(claims[k], track, { x, y, z })) ok++; }
  }
  return { share: ok / n, lag: run.lagMs };
}

test('with 100 ms between two players, a round that is on target on the shooter\'s screen counts', () => {
  for (const [latency, least] of [[60, 0.98], [100, 0.98], [150, 0.95]]) {
    for (const seed of [1, 2, 3]) {
      const r = honest(PATHS['on foot'], latency, { seed });
      assert.ok(r.share >= least, `${latency} ms, seed ${seed}: ${(r.share * 100).toFixed(1)} % accepted, drawn ${r.lag} ms late`);
    }
  }
});

test('a round at a place left longer ago, or over a crouched head, does not count', () => {
  const t = new Track();
  let x = 0;
  for (let k = 0; k <= 60; k++) { t.add(k / 60, x, 0, 0, 1.8); x += 5.5 / 60; } // running for a second
  const now = { x, y: 0, z: 0 };
  assert.ok(placeFor({ point: [x - 1.5, 1.2, 0] }, t, now), '0.27 s ago');
  assert.equal(placeFor({ point: [x - 4.4, 1.2, 0] }, t, now), null, '0.8 s ago');
  assert.equal(placeFor({ point: [x, 1.2, 1.4] }, t, now), null, 'beside the way I came');
  assert.equal(placeFor({ point: [x, 1.2, NaN] }, t, now), null);
  assert.equal(placeFor({ point: [x - 9, 0, 0] }, t, now, true), now, 'a blast goes by where I am');
  // Standing, then down behind a wall: for a moment the old height still counts, then only what is above it.
  const c = new Track();
  for (let k = 0; k <= 120; k++) c.add(k / 60, 0, 0, 0, k < 60 ? 1.8 : 1.16);
  assert.equal(placeFor({ point: [0, 1.7, 0] }, c, { x: 0, y: 0, z: 0 }), null);
  assert.equal(placeFor({ point: [0, 1.0, 0] }, c, { x: 0, y: 0, z: 0 }).h, 1.16);
  assert.ok(t.rows.length < 40 && c.rows.length < 40, 'the track stays short');
  // Moved by the game: nothing at the old place counts any more.
  c.add(2.02, 300, 0, 0, 1.8);
  assert.equal(placeFor({ point: [0, 1, 0] }, c, { x: 300, y: 0, z: 0 }), null);
});

test('a head shot on somebody crouched goes out as one the relay allows', () => {
  const head = { kind: 'player', part: 'head', damage: 78 };
  assert.equal(relayDamage(head, { low: true }), 26);
  assert.equal(relayDamage(head, { low: false }), 78);
  assert.equal(relayDamage({ ...head, part: 'torso' }, { low: true }), 78);
  assert.equal(relayDamage({ ...head, kind: 'ped' }, undefined), 78);
});

/** Two games joined by a wire that takes `delay` seconds; both players stand 1.2 m apart. */
function pair(delay = 0.1) {
  const wire = [];
  const make = (me, other, z) => {
    const heard = [], hurt = [];
    const r = Object.assign(Object.create(Roam.prototype), { time: 0, world: combatWorld(), player: { mode: 'foot', x: 0, y: 10, z, health: 100 }, avatar: { x: 0, y: 10, z, vx: 0, vz: 0 }, cam: { yaw: z ? 0 : Math.PI },
      loadout: { weapon: 'fist', cooldown: 0 }, remoteTargets: [{ id: other, kind: 'player', x: 0, y: 10, z: 1.2 - z }], hud: { hitMarker: (kill) => heard.push(['marker', kill]) }, combatFx: null, hitEffects: { burst: () => heard.push('burst') }, pedHits: new Map(), systems: { authority: 'client', peds: { peds: [] } } });
    r.net = { online: true, me, remote: new Map([[other, { id: other, state: { mode: 0 }, drawn: { x: 0, z: 1.2 - z } }]]), sendLiveEv: (m) => { wire.push({ at: r.time + delay, to: other, m }); return true; } };
    r.arms = { swing: null };
    r.arms.brawl = new Brawl(r, r.arms);
    r.damage = (amount, cause, from, hit) => { hurt.push(+r.arms.brawl.defend(amount, from, !!hit.heavy).toFixed(2)); };
    r.duel = new Duel(r);
    return { r, heard, hurt, remote: r.net.remote.get(other), id: me };
  };
  const a = make('p1', 'p2', 1.2), b = make('p2', 'p1', 0);
  /** A's fist reaches B, as roam-net.js hands it over. */
  const land = (damage) => { const heavy = heavyFrom(b.remote, b.r.time); return b.r.receiveHit({ weapon: 'fist', damage, pellets: 1, point: [0, 11.2, 0.35], from: [0, 11.25, 1.2], shooter: { x: 0, y: 10, z: 1.2 }, heavy }); };
  const run = (seconds, each = () => {}) => { for (let k = 0; k < Math.round(seconds * 60); k++) {
    for (const g of [a, b]) { g.r.time += 1 / 60; g.r.duel.step(1.8); }
    each();
    for (const m of wire.splice(0)) { const to = m.to === 'p1' ? a : b; if (m.at <= to.r.time) { if (m.m.k === 'land') land(m.m.damage); else to.r.duel.receive(m.m, to.remote); } else wire.push(m); }
  } };
  return { a, b, wire, run, delay };
}

test('a heavy blow is seen coming before it lands, 100 ms away', () => {
  const g = pair();
  g.run(0.2);
  g.a.r.duel.windUp();
  const start = g.a.r.time;
  let seen = null;
  g.run(0.2, () => { seen ??= heavyFrom(g.b.remote, g.b.r.time) ? g.b.r.time - start : null; });
  const strikes = FIST_BLOWS.haymaker.length * FIST_BLOWS.haymaker.strike + g.delay; // when the blow itself reaches them
  assert.ok(seen !== null && strikes - seen >= 0.3, `${((strikes - seen) * 1000).toFixed(0)} ms to answer it`);
  assert.equal(g.b.remote.punchAt, g.b.remote.blowAt);
  // No faster than they can be thrown, and not from somebody in a car.
  const at = g.b.remote.blowAt;
  g.b.r.time += 0.3; g.b.r.duel.receive({ k: 'blow' }, g.b.remote);
  assert.equal(g.b.remote.blowAt, at);
  g.b.r.time += 2; g.b.remote.state.mode = 1; g.b.r.duel.receive({ k: 'blow' }, g.b.remote);
  assert.equal(g.b.remote.blowAt, at);
});

test('a block holds less of a heavy blow; one turned aside puts the attacker off balance on their own screen', () => {
  const g = pair();
  const guard = (since) => { g.b.r.arms.brawl.guard = { yaw: Math.PI }; g.b.r.arms.brawl.guardAt = g.b.r.time - since; };
  g.run(0.2);
  guard(1);
  g.run(0.3);
  assert.ok(guardOf(g.a.remote, g.a.r.time) > 0.9, 'the attacker sees the guard');
  g.a.r.duel.struck('p2');
  g.wire.push({ at: g.a.r.time + 0.1, to: 'p2', m: { k: 'land', damage: 10 } });
  g.run(0.2);
  g.a.r.duel.windUp();
  g.wire.push({ at: g.a.r.time + 0.43, to: 'p2', m: { k: 'land', damage: 10 } });
  g.run(0.5);
  const [light, heavy] = g.b.hurt;
  assert.ok(light < heavy && heavy < 10, `${light} through a light blow, ${heavy} through a heavy one`);
  assert.equal(g.a.r.loadout.cooldown, 0);
  g.a.r.duel.struck('p2');
  g.wire.push({ at: g.a.r.time + 0.1, to: 'p2', m: { k: 'land', damage: 10 } });
  g.run(0.08);
  guard(0);
  g.run(0.25);
  assert.equal(g.b.hurt.at(-1), 0);
  assert.equal(g.b.r.arms.brawl.last.how, 'parry');
  assert.ok(g.a.r.loadout.cooldown >= DUEL.offBalance && g.a.r.avatar.vz > 0, 'and steps back');
  // A parry nobody's blow asked for does nothing.
  g.a.r.loadout.cooldown = 0;
  g.a.r.duel.receive({ k: 'parry', to: 'p1' }, g.a.remote);
  assert.equal(g.a.r.loadout.cooldown, 0);
  g.b.r.arms.brawl.guard = null;
  g.run(0.4);
  assert.equal(guardOf(g.a.remote, g.a.r.time), 0);
});

test('the marker says when somebody went down to my hit, and only then', () => {
  const g = pair();
  g.a.r.duel.struck('p2');
  g.run(0.3);
  g.a.remote.state.mode = 5;
  g.run(0.1);
  assert.deepEqual(g.a.heard, [['marker', true]]);
  g.a.remote.state.mode = 0;
  g.run(3);
  g.a.remote.state.mode = 5; // somebody else's doing
  g.run(0.2);
  assert.equal(g.a.heard.length, 1);
});

test('few messages: a guard that flutters is told five times a second at most', () => {
  const g = pair();
  let n = 0, k = 0;
  g.a.r.net.sendLiveEv = () => { n++; return true; };
  g.run(2, () => { g.a.r.arms.brawl.guard = k++ % 2 ? { yaw: 0 } : null; });
  assert.ok(n > 3 && n <= 11, `${n} in two seconds`);
  g.a.r.net.online = false;
  n = 0;
  g.a.r.duel.windUp();
  g.run(1);
  assert.equal(n, 0);
});
