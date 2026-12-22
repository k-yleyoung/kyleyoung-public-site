// People on the street who fight back (combat-foes.js), with the real pedestrians (peds.js) under them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { Peds, pedestrianAnimation } from '../../public/golf/js/peds.js';
import { FOE, StreetFoes, isOld, pastGuard, ringPlace, temperOf, think } from '../../public/golf/js/combat-foes.js';
import { FIST_BLOWS } from '../../public/golf/js/combat-melee.js';
import { packMessage, readMessage } from '../../public/golf/js/car-theft-net.js';
import { ownerTemper } from '../../public/golf/js/car-theft-rules.js';

const kinds = (name, n = 3) => { const out = []; for (let id = 1; out.length < n; id++) if (temperOf(id).name === name) out.push(id); return out; };
const world = { inBounds: () => true, heightAt: () => 0, surfaceAt: () => SURFACE.ROUGH, buildingAt: () => null, buildings: [], course: {} };

/** A street with these people ([id, x, z]) and the player at the origin. */
function street(people, { player = {}, players = {} } = {}) {
  const peds = new Peds([{ kind: 'sidewalk', pts: [[4, -60], [4, 60]] }], world, { rng: () => 0.4 });
  peds.applySnapshot(people.map(([id]) => [id, 4, 0, 0, 0, [0, 0, 0, 0], 0, 60, 1, 20, 0]));
  peds.max = peds.peds.length;
  for (const [id, x, z] of people) Object.assign(peds.peds.find((p) => p.id === id), { x, z });
  const hurt = [], shot = [], drops = [], warned = [];
  const roam = {
    time: 0, playerId: 'me', rng: () => 0.4, world, player: { mode: 'foot', x: 0, y: 0, z: 0, ...player }, avatar: { x: 0, y: 0, z: 0 }, cam: { yaw: 0 }, vehicles: new Map(),
    env: { blocked: () => false }, pedHealth: new Map(), systems: { authority: 'host', peds }, damage: (n, why) => hurt.push([roam.time, n, why]),
    dropped: { add: (w) => drops.push(w) }, chase: { npcFire: { get: () => null, reload: () => 0 }, shootAtPlayer: (id, at, gun, o) => { shot.push([roam.time, id, gun]); warned.push(o.words); return false; } },
  };
  const foes = roam.foes = new StreetFoes(roam), who = (id) => peds.peds.find((p) => p.id === id);
  const seen = { id: 'me', onFoot: true, armed: false, aim: null, ...players };
  const run = (seconds, each = () => {}) => { for (let k = 0; k < seconds * 30; k++) { roam.time += 1 / 30; peds.step(1 / 30, { players: [{ ...seen, x: roam.avatar.x, y: 0, z: roam.avatar.z }] }); foes.step(1 / 30); each(); } };
  /** The player's blow, as roam.js applies it on the host. */
  const strike = (id, { damage = 9, weapon = 'fist', kill = false, part = 'torso' } = {}) => {
    const p = who(id);
    roam.pedHealth.set(id, (roam.pedHealth.get(id) ?? 60) - damage);
    peds.hit(id, { from: [0, 0], force: kill ? 2 : 0.3, stagger: !kill });
    foes.struck(id, 'me', { weapon, part, kill });
    return p;
  };
  return { roam, peds, foes, who, run, strike, hurt, shot, drops, warned, seen };
}

test('courage and skill: the same for the same person, most run or phone it in, very few carry a pistol', () => {
  const n = { timid: 0, scrapper: 0, tough: 0, armed: 0 };
  for (let id = 1; id <= 4000; id++) { const t = temperOf(id); n[t.name]++; assert.deepEqual(t, temperOf(id)); assert.equal(!!t.gun, t.name === 'armed'); }
  assert.ok(n.timid > 2850 && n.timid < 3150 && n.armed > 50 && n.armed < 160, JSON.stringify(n));
  let callers = 0;
  for (let id = 1; id <= 4000; id++) if (['caller', 'timid'].includes(ownerTemper('car:' + id))) callers++;
  assert.ok(callers > 2300, `${callers} of 4000 car owners leave it to the police`);
});

test('the old and children never fight, whoever asks them to', () => {
  const [a, b, c] = kinds('tough', 3);
  const g = street([[a, 0, -1.4], [b, 1, -1.4], [c, -1, -1.4]]);
  g.who(a).look = [0, 0, 0, 4]; // silver hair
  g.who(b).child = true;
  assert.ok(isOld(g.who(a)) && !isOld(g.who(c)));
  for (const id of [a, b]) assert.equal(g.foes.start(id, 'me', { nerve: 1, skill: 1 }), false);
  g.strike(a);
  g.run(3);
  assert.ok(!g.foes.has(a) && !g.foes.has(b));
  // And nothing knocks a child down or takes hold of them.
  assert.equal(g.peds.hit(b, { from: [0, 0], force: 2 }), false);
  assert.equal(g.peds.hit(b, { from: [0, 0], force: 1.2, vehicle: { speed: 20, mass: 1500, height: 1.5 } }), false);
  assert.equal(g.peds.restrain(b, 0, 0, 0), false);
  assert.notEqual(g.who(b).state, 'down');
});

test('a timid person runs when struck, one with nerve comes back at you', () => {
  const [timid] = kinds('timid', 1), [brave] = kinds('tough', 1);
  const a = street([[timid, 0, -1.4]]);
  a.strike(timid);
  a.run(3);
  assert.equal(a.foes.map.size, 0);
  assert.equal(a.who(timid).state, 'flee');
  assert.equal(a.hurt.length, 0);
  const b = street([[brave, 0, -1.4]]);
  b.strike(brave);
  b.run(8);
  assert.ok(b.foes.has(brave));
  assert.ok(b.hurt.length >= 2, `${b.hurt.length} blows landed on someone standing still`);
  assert.ok(b.hurt.every(([, n, why]) => n >= 4 && n <= 10 && why === 'punch'));
});

test('every blow shows itself before it lands, and moving or rolling makes it miss', () => {
  const [id] = kinds('tough', 1), g = street([[id, 0, -1.4]]);
  g.strike(id);
  let began = null;
  g.run(8, () => { const f = g.foes.get(id); if (f?.swingAt != null) began = f.swingAt; if (g.hurt.length && began !== null && !g.checked) { g.checked = true; assert.ok(g.hurt[0][0] - began >= FOE.swing * FIST_BLOWS.haymaker.strike - 0.04, 'time to see it'); } });
  assert.ok(g.checked);
  const r = street([[id, 0, -1.4]]);
  r.roam.avatar.dodge = {};
  r.strike(id);
  r.run(8);
  assert.equal(r.hurt.length, 0);
});

test('several of them: one goes in at a time, from different sides', () => {
  const ids = kinds('tough', 3), g = street(ids.map((id, k) => [id, k - 1, -2]));
  for (const id of ids) g.foes.start(id, 'me');
  let most = 0;
  g.run(20, () => { most = Math.max(most, [...g.foes.map.values()].filter((f) => f.state === 'in').length); });
  assert.equal(most, 1);
  const at = ids.map((id) => Math.atan2(g.who(id).x, -g.who(id).z)).sort((a, b) => a - b);
  assert.ok(at[1] - at[0] > 0.5 && at[2] - at[1] > 0.5, at.map((v) => v.toFixed(2)).join(' '));
  assert.ok(new Set(g.hurt.map(([t]) => Math.round(t * 2))).size === g.hurt.length, 'never two at once');
  for (const id of ids) { const p = g.who(id); assert.ok(Math.hypot(p.x, p.z) < 3.2); }
});

test('no more than a handful take on one player, whoever is struck', () => {
  const ids = [...kinds('tough', 5), ...kinds('scrapper', 3)], g = street(ids.map((id, k) => [id, (k % 4) - 2, -2 - (k >> 2)]));
  for (const id of ids) g.foes.start(id, 'me');
  assert.equal(g.foes.map.size, FOE.most);
});

test('hurt past their nerve they give up with their hands up, then run; it is over when the player is down', () => {
  const [id] = kinds('scrapper', 1), g = street([[id, 0, -1.4]]);
  g.strike(id);
  g.run(1.5);
  g.roam.pedHealth.set(id, 12);
  g.run(0.5);
  assert.equal(g.foes.get(id).state, 'yield');
  assert.equal(pedestrianAnimation(g.who(id)), 'hands-up');
  g.run(FOE.yield + 0.3);
  assert.ok(!g.foes.has(id));
  assert.ok(!g.peds.leads.has(id));
  assert.equal(g.who(id).state, 'flee');
  const k = street([[id, 0, -1.4]]);
  k.strike(id);
  k.run(1);
  k.roam.player.mode = 'down';
  k.run(0.2);
  assert.equal(k.foes.map.size, 0);
});

test('a gun ends a fist fight: hands up when it is pointed at them, away when it is only drawn', () => {
  const [id] = kinds('tough', 1), g = street([[id, 0, -2]]);
  g.foes.start(id, 'me');
  g.run(1);
  Object.assign(g.seen, { armed: true, aim: Math.atan2(g.who(id).x, -g.who(id).z) });
  g.run(0.2);
  assert.equal(g.foes.get(id)?.state, 'yield');
  const d = street([[id, 0, -2]]);
  d.foes.start(id, 'me');
  d.run(1);
  Object.assign(d.seen, { armed: true, aim: null });
  d.run(0.2);
  assert.ok(!d.foes.has(id));
});

test('someone with a pistol keeps it away in a fist fight and draws it when a person is shot; hit in the arm they drop it', () => {
  const [id] = kinds('armed', 1), [victim] = kinds('timid', 1);
  const fists = street([[id, 0, -1.4]]);
  fists.strike(id);
  fists.run(2);
  assert.equal(fists.foes.get(id)?.gun, null);
  assert.equal(fists.shot.length, 0);
  let g = null;
  for (const one of kinds('armed', 12)) { // some of them stay out of it
    g = street([[one, 5, -8], [victim, 0, -5]]);
    g.strike(victim, { weapon: 'pistol', kill: true, damage: 60 });
    g.run(4);
    if (g.foes.has(one)) { g.id = one; break; }
  }
  assert.equal(g.foes.get(g.id)?.gun, 'pistol');
  assert.ok(g.shot.length > 5 && g.shot.every(([, who, gun]) => who === `ped-${g.id}` && gun === 'pistol'));
  assert.ok(g.warned[0].length > 3, 'with words to shout first');
  assert.equal(g.foes.decorate({ id: g.id, anim: 'idle' }).weapon, 'pistol');
  g.strike(g.id, { weapon: 'pistol', part: 'arm', damage: 10 });
  assert.deepEqual(g.drops, ['pistol']);
  g.run(1.5);
  assert.notEqual(g.foes.get(g.id)?.state, 'gun');
});

test('children never fight, and nobody fights where combat is off', () => {
  const [id] = kinds('tough', 1), g = street([[id, 0, -1.4]]);
  g.who(id).child = true;
  assert.equal(g.foes.start(id, 'me'), false);
  const see = { d: 2, foot: true, down: false, gun: false, aimed: false, hp: 1, safe: false, police: false };
  const f = () => ({ state: 'ring', t: 0, ran: 0, landed: 0, punches: 4, nerve: 0.8, skill: 0.5, gun: null, swingAt: null });
  assert.equal(think(f(), see, 0.1), null);
  for (const v of [{ safe: true }, { police: true }, { down: true }, { d: FOE.lost + 1 }]) assert.equal(think(f(), { ...see, ...v }, 0.1), 'leave', JSON.stringify(v));
  assert.equal(think({ ...f(), landed: 4 }, see, 0.1), 'leave', 'satisfied');
});

test('a guard stops light blows from the front, not heavy ones, and is open just after their own blow', () => {
  const f = { skill: 0.8, state: 'ring', gun: null }, o = { facing: true, since: 5, heavy: false, roll: 0.3 };
  assert.ok(pastGuard(f, o) < 0.5);
  for (const v of [{ heavy: true }, { facing: false }, { since: FOE.open - 0.1 }, { roll: 0.95 }]) assert.equal(pastGuard(f, { ...o, ...v }), 1, JSON.stringify(v));
  const [x, z] = ringPlace({ side: 1, skill: 0.5 }, { x: 0, z: -2 }, { x: 0, z: 0 }, []);
  assert.ok(Math.abs(Math.hypot(x, z) - FOE.ring) < 0.4);
});

test('a guest sees fists and pistols from the host, and is the one the pistol is judged for', () => {
  const msg = readMessage(JSON.parse(JSON.stringify(packMessage({ owners: [[7, 1, 12]], guns: [[9, 'p2', 3]] }))));
  assert.deepEqual(msg.owners, [{ id: 7, fight: true, since: 0.12 }]);
  assert.deepEqual(msg.guns, [{ id: 9, to: 'p2', kneel: true, hid: true }]);
  assert.deepEqual(readMessage({ k: 'ct', v: 1, a: [[9, 5, 0], [9, 'p2', 9], ['x', 'p2', 0]] }).guns, [], 'nonsense is dropped');
  const g = street([[7, 0, -2], [9, 0, -9]]);
  g.roam.systems.authority = 'guest';
  g.roam.playerId = 'p2';
  g.who(9).state = 'stand';
  g.roam.carTheft = { net: { fists: new Map([[7, { fight: true, at: 0, seen: 0 }]]), armed: new Map([[9, { to: 'p2', gun: 'pistol', kneel: true, hid: true, seen: 0 }]]) } };
  g.roam.time = 0.2;
  g.foes.step(1 / 30);
  assert.equal(g.shot.length, 1);
  const s = g.foes.decorate({ id: 7, anim: 'idle' });
  assert.ok(s.guard === 1 && s.punch < 1);
  assert.equal(g.foes.decorate({ id: 9, anim: 'idle' }).anim, 'kneel');
  g.roam.time = 5;
  assert.equal(g.foes.decorate({ id: 7, anim: 'idle' }).guard, undefined, 'old news is dropped');
});

test('car owners fight by the same rules', () => {
  const [id] = kinds('timid', 1), g = street([[id, 0, -9]]);
  let asked = 0;
  assert.ok(g.foes.start(id, 'me', { nerve: 0.45, skill: 0.25, punches: 1, why: 'owner', route: (p, w) => { asked++; return [w.x, w.z]; } }));
  g.run(10);
  assert.ok(asked > 10);
  assert.equal(g.hurt.length, 1, 'one landed, and they leave it at that');
  assert.ok(!g.foes.has(id));
});
