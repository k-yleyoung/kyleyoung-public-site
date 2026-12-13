import './three-register.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { IN_FIRE, IN_FIRE_LIMITS, packIndoorShot, readIndoorShot, muffledGain, packIndoorPresence, readIndoorPresence,
  packIndoorBlow, readIndoorBlow, IN_POS, IN_BLOW } from '../../public/golf/js/interior-wire.js';
import { WEAPONS } from '../../public/golf/js/combat.js';
import { interiorGunfire, interiorRemote } from '../../public/golf/js/interior-fray.js';
import { InteriorGuests, guestOf } from '../../public/golf/js/interior-guests.js';

const shot = {
  building: 857, weapon: 'pistol', origin: [1.234, 1.41, -2.5],
  ends: [[1.2, 1.3, -9.876]], hits: [{ id: 15956, damage: 24, kill: false }, { id: 'club-3', damage: 43.21, kill: true }],
};

test('an indoor shot packs into a small live event and reads back the same', () => {
  const msg = packIndoorShot(shot);
  assert.equal(msg.k, IN_FIRE);
  assert.deepEqual(msg, { k: 'in-fire', b: 857, w: 'pistol', o: [1.23, 1.41, -2.5], e: [[1.2, 1.3, -9.88]], h: [[15956, 24, 0], ['club-3', 43.2, 1]] });
  assert.ok(JSON.stringify(msg).length < 140);
  const back = readIndoorShot(JSON.parse(JSON.stringify(msg)), WEAPONS);
  // (Dec 2026: shots also say which floor and where the shooter stands; ground floor and no place here.
  // Later: and which players they struck, `victims`, none here.)
  assert.deepEqual(back, { building: 857, floor: 0, at: null, weapon: 'pistol', origin: [1.23, 1.41, -2.5], ends: [[1.2, 1.3, -9.88]],
    hits: [{ id: 15956, damage: 24, kill: false }, { id: 'club-3', damage: 43.2, kill: true }], victims: [] });
  // A shot out of the room keeps its direction but not its 250 m length.
  const long = packIndoorShot({ ...shot, ends: [[1.234, 1.41, -252.5]] });
  assert.ok(Math.hypot(long.e[0][0] - long.o[0], long.e[0][2] - long.o[2]) < IN_FIRE_LIMITS.length);
  assert.ok(readIndoorShot(long, WEAPONS));
  // A shotgun's eight pellets.
  const pellets = Array.from({ length: 8 }, (_, i) => [i - 4, 1.2, -6]);
  assert.equal(readIndoorShot(packIndoorShot({ ...shot, weapon: 'shotgun', ends: pellets }), WEAPONS).ends.length, 8);
});

test('malformed or impossible indoor shots are refused', () => {
  const good = packIndoorShot(shot);
  const bad = [
    null, {}, { ...good, k: 'fire' }, { ...good, w: 'fist' }, { ...good, w: 'bazooka' }, { ...good, w: '__proto__' },
    { ...good, b: { id: 1 } }, { ...good, b: 'x'.repeat(80) }, { ...good, o: [0, 0] }, { ...good, o: [0, NaN, 0] }, { ...good, o: [500, 1, 0] },
    { ...good, e: [] }, { ...good, e: [[0, 1, 0], [1, 1, 0]] }, // two pellets from a pistol
    { ...good, e: [[0, 1, 200]] }, { ...good, e: 'far' },
    { ...good, h: [[1, 24]] }, { ...good, h: [[1, -5, 0]] }, { ...good, h: [[1, 9999, 0]] }, { ...good, h: [[1, 24, 2]] },
    { ...good, h: [[1, 24, 0], [1, 24, 0]] }, { ...good, h: [['<script>', 24, 0]] }, { ...good, h: Array.from({ length: 9 }, (_, i) => [i, 1, 0]) },
  ];
  for (const msg of bad) assert.equal(readIndoorShot(msg, WEAPONS), null, JSON.stringify(msg)?.slice(0, 80));
  assert.equal(packIndoorShot({ ...shot, building: null }), null);
  assert.equal(packIndoorShot({ ...shot, ends: [] }), null);
  assert.equal(packIndoorShot({ ...shot, origin: [NaN, 0, 0] }), null);
});

test('muffled shots carry a block or so outdoors, barely into another building', () => {
  assert.ok(muffledGain(5) > muffledGain(40) && muffledGain(40) > muffledGain(120) && muffledGain(120) > 0);
  assert.equal(muffledGain(200), 0);
  assert.ok(muffledGain(10, true) < muffledGain(10));
  assert.equal(muffledGain(50, true), 0);
  assert.equal(muffledGain(NaN), 0);
});

function fakeRoam({ mode = 'foot', building = null, school = false, floor = 0 } = {}) {
  const calls = { noise: 0, fired: [], blows: [] };
  const roam = {
    time: 10,
    world: { safeZoneAt: (x) => (school && x > 100 ? { kind: 'school', name: 'High School' } : null) },
    player: { mode, x: 20, z: 0 },
    inside: building == null ? null : { b: { id: building, kind: 'commercial' }, layout: { floor },
      fray: { remoteFire: (s) => { calls.fired.push(s); return true; }, remoteBlow: (b) => { calls.blows.push(b); return true; } } },
    game: { sound: { ctx: {}, enabled: true, noise: () => { calls.noise++; } } },
  };
  return { roam, calls };
}

test('other players\' indoor shots: played out in the same building, heard nearby, never from golfers or schools', () => {
  const msg = packIndoorShot(shot);
  const remote = (state) => ({ id: 'p2', state });
  // Inside the same building: the shot plays out there.
  let { roam, calls } = fakeRoam({ mode: 'interior', building: 857 });
  assert.equal(interiorGunfire(roam, { msg, remote: remote({ mode: 3, x: 10, z: 0 }) }), true);
  assert.equal(calls.fired.length, 1);
  assert.deepEqual(calls.fired[0].hits.map((h) => h.id), [15956, 'club-3']);
  // Outside, across the street: muffled shots.
  ({ roam, calls } = fakeRoam());
  assert.equal(interiorGunfire(roam, { msg, remote: remote({ mode: 3, x: 40, z: 0 }) }), true);
  assert.ok(calls.noise > 0);
  // Far away: nothing.
  ({ roam, calls } = fakeRoam());
  assert.equal(interiorGunfire(roam, { msg, remote: remote({ mode: 3, x: 900, z: 0 }) }), false);
  assert.equal(calls.noise, 0);
  // A golfer in a round, a player not indoors, a school building and bad data are all ignored.
  for (const [state, opts] of [[{ mode: 3, x: 10, z: 0, protected: true }, {}], [{ mode: 0, x: 10, z: 0 }, {}],
    [{ mode: 3, x: 150, z: 0 }, { school: true, mode: 'interior', building: 857 }], [{ mode: 3, x: NaN, z: 0 }, {}]]) {
    ({ roam, calls } = fakeRoam(opts));
    assert.equal(interiorGunfire(roam, { msg, remote: remote(state) }), false, JSON.stringify(state));
    assert.equal(calls.fired.length + calls.noise, 0);
  }
  ({ roam, calls } = fakeRoam({ mode: 'interior', building: 857 }));
  assert.equal(interiorGunfire(roam, { msg: { ...msg, w: 'fist' }, remote: remote({ mode: 3, x: 10, z: 0 }) }), false);
  // A flood from one player is thinned out.
  ({ roam, calls } = fakeRoam({ mode: 'interior', building: 857 }));
  const r = remote({ mode: 3, x: 10, z: 0 });
  for (let i = 0; i < 5; i++) interiorGunfire(roam, { msg, remote: r });
  assert.equal(calls.fired.length, 1);
});

test('where a player stands inside packs small, reads back, and refuses junk', () => {
  const msg = packIndoorPresence({ building: 857, floor: 1, at: [1.234, 0, -2.5, 3.5], anim: 'walk', weapon: 'shotgun', aiming: true });
  assert.equal(msg.k, IN_POS);
  assert.deepEqual(msg, { k: 'in-pos', b: 857, f: 1, p: [1.23, 0, -2.5, -2.783], a: 'walk', w: 'shotgun', m: 3 });
  assert.ok(JSON.stringify(msg).length < 90);
  assert.deepEqual(readIndoorPresence(JSON.parse(JSON.stringify(msg)), WEAPONS), { building: 857, floor: 1, at: [1.23, 0, -2.5, -2.783],
    anim: 'walk', weapon: 'shotgun', aiming: true, reloading: false, guard: false });
  // Bare hands with the guard up; ground floor left out.
  const fists = packIndoorPresence({ building: 'shop:4', at: [0, 0, 0, 0], weapon: 'fist', guard: true });
  assert.deepEqual(fists, { k: 'in-pos', b: 'shop:4', p: [0, 0, 0, 0], a: 'idle', m: 8 });
  assert.equal(readIndoorPresence(fists, WEAPONS).guard, true);
  // An unknown weapon is drawn as bare hands, not refused.
  assert.equal(readIndoorPresence({ ...msg, w: 'raygun' }, WEAPONS).weapon, null);
  for (const bad of [{ ...msg, b: null }, { ...msg, f: 1.5 }, { ...msg, f: 999 }, { ...msg, p: [0, 0, 0] }, { ...msg, p: [500, 0, 0, 0] },
    { ...msg, p: [0, 0, 0, 9] }, { ...msg, a: 'moonwalk' }, { ...msg, m: 99 }, { ...msg, m: -1 }, { ...msg, w: 7 }, { ...msg, p: undefined }]) {
    assert.equal(readIndoorPresence(bad, WEAPONS), null, JSON.stringify(bad));
  }
  assert.equal(packIndoorPresence({ building: 857, at: [NaN, 0, 0, 0] }), null);
});

test('punches and swings indoors pack with their hits; damage is held to the weapon', () => {
  const msg = packIndoorBlow({ building: 857, at: [1, 0, 2, 0.5], weapon: 'fist', hits: [{ id: 9101, damage: 10, kill: false }] });
  assert.equal(msg.k, IN_BLOW);
  // (Dec 2026: blows also say which players they struck, `victims`, none here.)
  assert.deepEqual(readIndoorBlow(msg, WEAPONS), { building: 857, floor: 0, at: [1, 0, 2, 0.5], weapon: 'fist', hits: [{ id: 9101, damage: 10, kill: false }], victims: [] });
  const bat = packIndoorBlow({ building: 857, at: [1, 0, 2, 0.5], weapon: 'bat', hits: [{ id: 'club-2', damage: 27, kill: true }] });
  assert.equal(readIndoorBlow(bat, WEAPONS).hits[0].kill, true);
  for (const bad of [{ ...msg, w: 'pistol' }, { ...msg, p: undefined }, { ...msg, h: [[9101, 31, 0]] }, { ...msg, h: [[1, 5, 0], [2, 5, 0], [3, 5, 0], [4, 5, 0]] }]) {
    assert.equal(readIndoorBlow(bad, WEAPONS), null, JSON.stringify(bad));
  }
  // A shot says its floor and the shooter's place too.
  const up = readIndoorShot(packIndoorShot({ ...shot, floor: 2, at: [1, 0, -2, 0] }), WEAPONS);
  assert.equal(up.floor, 2);
  assert.deepEqual(up.at, [1, 0, -2, 0]);
});

test('other players inside: blows play on the same floor, places are kept for drawing, golfers and schools refused', () => {
  const remote = (state, id = 'p2') => ({ id, connected: true, state, name: 'Sam', color: '#ff8844' });
  const blow = packIndoorBlow({ building: 857, at: [1, 0, 2, 0], weapon: 'fist', hits: [{ id: 9101, damage: 10 }] });
  let { roam, calls } = fakeRoam({ mode: 'interior', building: 857 });
  assert.equal(interiorRemote(roam, { msg: blow, remote: remote({ mode: 3, x: 10, z: 0 }) }), true);
  assert.equal(calls.blows.length, 1);
  // Another floor of the building: not played here.
  ({ roam, calls } = fakeRoam({ mode: 'interior', building: 857, floor: 1 }));
  assert.equal(interiorRemote(roam, { msg: blow, remote: remote({ mode: 3, x: 10, z: 0 }) }), false);
  assert.equal(calls.blows.length, 0);
  // A golfer or a school: nothing.
  ({ roam, calls } = fakeRoam({ mode: 'interior', building: 857 }));
  assert.equal(interiorRemote(roam, { msg: blow, remote: remote({ mode: 3, x: 10, z: 0, protected: true }) }), false);
  ({ roam, calls } = fakeRoam({ mode: 'interior', building: 857, school: true }));
  assert.equal(interiorRemote(roam, { msg: blow, remote: remote({ mode: 3, x: 150, z: 0 }) }), false);
  assert.equal(calls.blows.length, 0);
  // Presence: kept, then drawn while on the same floor.
  ({ roam } = fakeRoam({ mode: 'interior', building: 857 }));
  const r2 = remote({ mode: 3, x: 10, z: 0 }, 'p3');
  const pos = packIndoorPresence({ building: 857, at: [2, 0, -1, 0], anim: 'idle', weapon: 'pistol', aiming: true });
  assert.equal(interiorRemote(roam, { msg: pos, remote: r2 }), true);
  assert.equal(guestOf(r2).weapon, 'pistol');
  assert.equal(interiorRemote(roam, { msg: pos, remote: remote({ mode: 0, x: 10, z: 0 }, 'p4') }), false); // not indoors
  assert.equal(interiorRemote(roam, { msg: { ...pos, k: 'in-what' }, remote: r2 }), false);
});

test('the other players inside are drawn where they stand, smoothed, with their gun, and only on this floor', () => {
  const added = [];
  const ip = { count: 0, max: 18, add(s) { added.push({ ...s }); this.count++; } };
  const a = { id: 'a', connected: true, state: { mode: 3, x: 10, z: 0 }, name: 'Ana', color: '#ffcc00', look: [1, 2, 3, 4], wardrobe: { tint: 0x335577 } };
  const b = { id: 'b', connected: true, state: { mode: 3, x: 10, z: 0 }, name: 'Ben', color: '#00ccff' };
  const c = { id: 'c', connected: true, state: { mode: 0, x: 10, z: 0 }, name: 'Cy', color: '#00ccff' };
  const roam = { time: 10, world: { safeZoneAt: () => null }, player: { mode: 'interior', x: 20, z: 0 }, avatar: { x: 0, y: 0, z: 0 },
    net: { remote: new Map([['a', a], ['b', b], ['c', c]]) }, inside: { b: { id: 857 }, layout: { floor: 0 }, fray: { remoteFire: () => true } } };
  const say = (who, msg) => interiorRemote(roam, { msg, remote: who });
  say(a, packIndoorPresence({ building: 857, at: [2, 0, -1, 0.5], anim: 'walk', weapon: 'rifle', aiming: true }));
  say(b, packIndoorPresence({ building: 857, floor: 1, at: [1, 3.2, 1, 0], anim: 'idle' })); // upstairs
  c.state.mode = 3; say(c, packIndoorPresence({ building: 857, at: [3, 0, 3, 0], anim: 'idle' })); c.state.mode = 0; // went outside since
  const guests = new InteriorGuests(roam, { add() {} });
  guests.draw(ip, roam.inside, 0.016);
  assert.deepEqual(added.map((s) => s.id), ['remote:a']);
  assert.equal(added[0].weapon, 'rifle');
  assert.equal(added[0].tint, 0x335577);
  assert.deepEqual(added[0].look, [1, 2, 3, 4]);
  assert.ok(Math.abs(added[0].x - 2) < 1e-6 && Math.abs(added[0].z + 1) < 1e-6);
  // A new place a quarter second later: the avatar slides toward it rather than jumping.
  roam.time += 0.25;
  say(a, packIndoorPresence({ building: 857, at: [2.5, 0, -1, 0.5], anim: 'walk', weapon: 'rifle' }));
  added.length = 0;
  guests.draw(ip, roam.inside, 0.016);
  assert.ok(added[0].x > 2 && added[0].x < 2.5, String(added[0].x));
  // A shot turns them toward it with a kick; a punch shows on bare hands.
  say(a, packIndoorShot({ building: 857, weapon: 'rifle', origin: [2.5, 1.4, -1], ends: [[2.5, 1.4, -8]], at: [2.5, 0, -1, 0] }));
  added.length = 0;
  roam.time += 0.02;
  guests.draw(ip, roam.inside, 0.016);
  assert.ok(added[0].pitch > 0);
  // Silent for a while: no longer drawn.
  roam.time += 5;
  added.length = 0;
  guests.draw(ip, roam.inside, 0.016);
  assert.equal(added.length, 0);
  guests.dispose();
});
