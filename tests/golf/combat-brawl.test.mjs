// Hand to hand (combat-melee.js rules, combat-brawl.js the player's side): light and heavy blows, when they
// land, the block, the parry, the roll, the counter and the takedown from behind. No town is loaded.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS } from '../../public/golf/js/combat.js';
import * as cmb from '../../public/golf/js/roam-combat.js';
import { BlowInput, HARDEST_BLOW, MELEE, blockPose, blowFor, canTakeDown, defendBlow, foeInReach, punchPhase, swingPose, takedownPose } from '../../public/golf/js/combat-melee.js';
import { Brawl } from '../../public/golf/js/combat-brawl.js';
import { footInput } from '../../public/golf/js/foot-moves.js';
import { combatWorld } from './combat-helpers.mjs';

const DT = 1 / 60;
const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;

/** The parts of roam.js a fight touches, with people at the given places. */
function ring({ weapon = 'fist', people = [], host = true, officers = [] } = {}) {
  const world = combatWorld(), hits = [], struck = [], heats = [], fires = [];
  const loadout = cmb.newLoadout();
  if (weapon !== 'fist') { cmb.giveWeapon(loadout, weapon, 12); cmb.selectWeapon(loadout, weapon); }
  loadout.cooldown = 0;
  const peds = people.map((q, i) => ({ id: i + 1, x: 0, y: 10, z: -1, heading: 0, state: 'walk', _react: 0, ...q }));
  const roam = {
    time: 1, world, loadout, rng: () => 0.5, punchAt: -Infinity, remoteTargets: [], fightFace: null, pedHealth: new Map(),
    player: { mode: 'foot', x: 0, y: 10, z: 0, heading: 0, health: 100 }, avatar: { x: 0, y: 10, z: 0, vx: 0, vz: 0, heading: 0, onGround: true },
    cam: { yaw: 0, pitch: 0 }, policeCrews: { officers },
    systems: { authority: host ? 'host' : 'guest', peds: { peds, hit: (id, o) => { struck.push([id, o]); return true; },
      restrain: (id, x, z, heading) => { Object.assign(peds.find((q) => q.id === id), { x, z, heading }); return true; } } },
    shotTargetsFor: () => peds.filter((q) => !q.child).map((q) => ({ id: q.id, kind: 'ped', x: q.x, y: q.y, z: q.z, r: 0.35, h: 1.8 })),
    applyMyHit: (h, from, id, how) => hits.push({ ...h, weapon: id, heavy: how.heavy, at: roam.time }),
    reportHeat: (k) => heats.push(k), emit: (k, e) => { if (k === 'fire') fires.push(e); }, sfx() {},
  };
  const arms = { swing: null, meleeWorld: (id) => fires.push({ wall: id }) };
  const brawl = new Brawl(roam, arms);
  const step = (i = {}, n = 1) => {
    for (let k = 0; k < n; k++) {
      roam.time += DT;
      loadout.cooldown = Math.max(0, loadout.cooldown - DT);
      brawl.step({ ...i, firePressed: !!i.firePressed && k === 0 }, DT, false);
      const s = arms.swing;
      if (!s) continue;
      const t = (roam.time - s.at) / s.length;
      if (s.kind === 'takedown') brawl.hold(s);
      if (!s.struck && t >= s.strike) { s.struck = true; brawl.strike(s); }
      if (t >= 1) arms.swing = null;
    }
  };
  return { roam, arms, brawl, step, peds, hits, struck, heats, fires };
}

test('a tap throws a light blow at once; held, a heavy one follows; an early press is kept', () => {
  const b = new BlowInput();
  assert.equal(b.step(DT, { pressed: true, held: true, ready: true }), 'light');
  let at = null;
  for (let t = DT; t < 1 && at === null; t += DT) if (b.step(DT, { held: true, ready: true }) === 'heavy') at = t;
  assert.ok(near(at, MELEE.hold, 0.04), `heavy after ${at}`);
  b.clear();
  assert.equal(b.step(DT, { pressed: true, held: true, ready: false }), null);
  for (let t = 0; t < 0.1; t += DT) assert.equal(b.step(DT, { ready: false }), null);
  assert.equal(b.step(DT, { ready: true }), 'light', 'pressed a tenth of a second too soon');
  b.step(DT, { pressed: true, ready: false });
  for (let t = 0; t < 0.3; t += DT) b.step(DT, { ready: false });
  assert.equal(b.step(DT, { ready: true }), null, 'an old press is forgotten');
});

test('light blows are quick, heavy ones slower and harder, for the fists and every melee weapon', () => {
  for (const id of ['fist', 'bat', 'crowbar', 'knife']) {
    const combo = { index: -1, at: -Infinity };
    const light = blowFor(id, 'light', combo, 0), heavy = blowFor(id, 'heavy', combo, 1), counter = blowFor(id, 'counter', combo, 2);
    assert.ok(heavy.length * heavy.strike > light.length * light.strike * 1.5, `${id}: a heavy blow can be seen coming`);
    assert.ok(heavy.power > light.power * 1.4 && counter.power > light.power * 1.3, id);
    assert.ok(heavy.gap > light.gap && light.strike > 0 && light.strike < 0.6, id);
    assert.ok(counter.length * counter.strike < heavy.length * heavy.strike, `${id}: a counter is quick`);
  }
  assert.ok(blowFor('fist', 'light', { index: -1, at: -Infinity }, 0).length * 0.2 < 0.1, 'a jab lands within a tenth of a second');
  assert.equal(blowFor('pistol', 'light', {}, 0), null);
  assert.equal(HARDEST_BLOW, 1.7);
});

test('the arm is out when a punch lands, and a heavy one is held back first', () => {
  for (const name of ['jab', 'cross', 'hook']) assert.equal(punchPhase(name, 0.4), 0.4);
  const k = blowFor('fist', 'heavy', {}, 0).strike;
  assert.ok(punchPhase('haymaker', k * 0.5) < 0.1 && near(punchPhase('haymaker', k), 0.26, 0.01) && punchPhase('haymaker', 0.95) > 0.8);
  let last = -1;
  for (let t = 0; t < 1; t += 0.01) { const p = punchPhase('haymaker', t); assert.ok(p >= last - 1e-9); last = p; }
  const pose = () => ({ armR: [0, 0], armL: [0, 0], elbowR: 0, elbowL: 0, torsoRy: 0, torsoRx: 0, headRy: 0, headRx: 0, bodyY: 0, legR: 0, legL: 0, kneeR: 0, kneeL: 0 });
  for (const f of [(p) => blockPose(p, 'bat', 1), (p) => blockPose(p, 'knife', 0.5), (p) => takedownPose(p, 0.4), (p) => swingPose(p, 'bat', 0.5, 0.54)]) {
    const p = pose(); f(p);
    assert.ok(p.armR[0] !== 0 && [...p.armR, ...p.armL, p.elbowR, p.elbowL, p.bodyY].every(Number.isFinite));
  }
});

test('a block takes most of a blow from the front, none from behind; a late one is a parry', () => {
  const base = { amount: 10, guard: 0, from: 0.4 };
  assert.deepEqual(defendBlow({ ...base, since: 1 }), { amount: 10 * MELEE.blocked, how: 'block' });
  assert.equal(defendBlow({ ...base, since: 1, heavy: true }).amount, 10 * MELEE.blockedHeavy);
  assert.deepEqual(defendBlow({ ...base, since: 0.1 }), { amount: 0, how: 'parry' });
  assert.deepEqual(defendBlow({ ...base, from: Math.PI, since: 0.1 }), { amount: 10, how: 'hit' });
  assert.deepEqual(defendBlow({ ...base, guard: null }), { amount: 10, how: 'hit' });
  assert.deepEqual(defendBlow({ ...base, guard: null, dodging: true }), { amount: 0, how: 'dodge' });
  assert.equal(defendBlow({ ...base, guard: Math.PI - 0.1, from: -Math.PI + 0.1, since: 1 }).how, 'block', 'across the back of the compass');
});

test('a blow turns to whoever is close and near the line, and takedowns need an unaware back', () => {
  const me = { x: 0, y: 0, z: 0 };
  const ahead = { x: 0.3, z: -1.5 }, side = { x: 1.2, z: -0.2 }, behind = { x: 0, z: 0.8 };
  assert.equal(foeInReach(me, 0, [behind, side, ahead], 2.6), ahead);
  assert.equal(foeInReach(me, 0, [behind], 2.6), null);
  assert.equal(foeInReach(me, 0, [{ x: 0, z: -3 }], 2.6), null);
  const back = { x: 0, y: 0, z: -1.2, heading: 0.2 };
  assert.ok(canTakeDown(me, back, false));
  assert.ok(!canTakeDown(me, back, true), 'they have seen the player');
  assert.ok(!canTakeDown(me, { ...back, heading: Math.PI }, false), 'face to face');
  assert.ok(!canTakeDown(me, { ...back, z: -2 }, false) && !canTakeDown(me, { ...back, y: 2 }, false));
});

test('a punch hurts when the fist arrives, not at the click, and the player steps in to reach', () => {
  const g = ring({ people: [{ z: -1.9, heading: Math.PI }] });
  g.step({ firePressed: true, fire: true });
  assert.equal(g.hits.length, 0);
  assert.ok(g.arms.swing && g.roam.avatar.vz < -0.5, 'moving in');
  g.peds[0].z = -1.4;
  g.step({}, 8);
  assert.equal(g.hits.length, 1);
  assert.ok(g.hits[0].damage < WEAPONS.fist.damage && !g.hits[0].heavy);
  assert.ok(near(g.hits[0].at - (1 + DT), 0.06, 0.03));
});

test('holding the button winds up a heavy blow, for a bat too', () => {
  for (const weapon of ['fist', 'bat']) {
    const g = ring({ weapon, people: [{ heading: Math.PI }] });
    g.step({ firePressed: true, fire: true }, 130);
    const heavy = g.hits.filter((h) => h.heavy), light = g.hits.filter((h) => !h.heavy);
    assert.equal(light.length, 1, weapon);
    assert.ok(heavy.length >= 1 && heavy[0].damage > light[0].damage * 1.5, `${weapon}: ${g.hits.map((h) => h.damage)}`);
  }
});

test('aim blocks: a late one is a parry that staggers them and opens a counter, a held one only softens', () => {
  const g = ring({ people: [{ heading: Math.PI }] });
  g.step({ aim: true }, 4);
  assert.ok(g.brawl.guard && g.roam.fightFace !== null);
  assert.equal(g.brawl.defend(6, [0, 11.5, -1]), 0);
  assert.equal(g.brawl.last.how, 'parry');
  assert.ok(g.brawl.warded());
  assert.ok(g.struck.length === 1 && g.struck[0][1].stagger);
  g.step({ firePressed: true, fire: true }, 10);
  assert.ok(g.hits[0].heavy && g.hits[0].damage > WEAPONS.fist.damage * 2, 'the counter');
  g.step({}, 60);
  g.step({ aim: true }, 40);
  assert.ok(near(g.brawl.defend(10, [0, 11.5, -1]), 10 * MELEE.blocked));
  assert.equal(g.brawl.defend(10, [0, 11.5, 1]), 10, 'from behind');
  g.step({}, 2);
  assert.equal(g.brawl.guard, null);
  assert.equal(g.roam.fightFace, null);
  assert.equal(g.brawl.defend(10, [0, 11.5, -1]), 10);
});

test('a roll drops a blow under way and lets theirs miss', () => {
  const g = ring({ people: [{ heading: Math.PI }] });
  g.step({ firePressed: true, fire: true });
  g.roam.avatar.dodge = { t: 0, T: 0.48, x: 1, z: 0 };
  g.step({}, 8);
  assert.equal(g.hits.length, 0);
  assert.equal(g.brawl.defend(10, [0, 11.5, -1]), 0);
  g.roam.avatar.dodge = null;
  g.step({ firePressed: true, fire: true }, 10);
  assert.ok(g.hits[0].heavy, 'and opens a counter');
});

test('from behind someone unaware is taken down quietly; a child never, nor by anyone but the host', () => {
  const g = ring({ people: [{ z: -1 }] });
  assert.ok(g.brawl.canTakeDown(), 'and the touch button can say so');
  g.step({ firePressed: true, fire: true });
  assert.equal(g.arms.swing.kind, 'takedown');
  g.step({}, 70);
  assert.equal(g.hits.length, 0);
  assert.equal(g.struck.length, 1);
  assert.equal(g.peds[0].downFor, MELEE.outCold);
  assert.deepEqual(g.heats, ['hitPed']);
  const seen = ring({ people: [{ z: -1, _react: 3 }] });
  assert.ok(!seen.brawl.canTakeDown());
  seen.step({ firePressed: true, fire: true });
  assert.equal(seen.arms.swing.kind, 'light');
  const guest = ring({ people: [{ z: -1 }], host: false });
  guest.step({ firePressed: true, fire: true });
  assert.equal(guest.arms.swing.kind, 'light');
  const child = ring({ people: [{ z: -1, child: true }] });
  child.step({ firePressed: true, fire: true }, 90);
  assert.equal(child.arms.swing?.foe ?? null, null);
  assert.equal(child.hits.length + child.struck.length + child.heats.length, 0);
});

test('nothing swings on school grounds or with a gun in hand, and indoors the blow waits for its moment', () => {
  const g = ring({ people: [{ heading: Math.PI }] });
  g.brawl.step({ aim: true, firePressed: true, fire: true }, DT, true);
  assert.equal(g.arms.swing, null);
  assert.equal(g.brawl.guard, null);
  const gun = ring({ weapon: 'pistol', people: [{ heading: Math.PI }] });
  assert.equal(gun.brawl.step({ aim: true, firePressed: true, fire: true }, DT, false), false);
  assert.equal(gun.brawl.guard, null, 'aiming a gun is not a block');
  const room = ring({ weapon: 'bat' });
  room.roam.player.mode = 'interior';
  room.step({ firePressed: true, fire: true });
  assert.equal(room.brawl.landed, null);
  room.step({}, 40);
  assert.equal(room.brawl.landed.weapon, 'bat');
});

test('blocking walks, faces the opponent and turns a jump into a roll, like aiming', () => {
  const roam = { aiming: false, hipAim: 0, fightBusy: 0, fightFace: 1.2, cam: { yaw: 0 }, avatar: { onGround: true, x: 0, z: 0, vx: 0, vz: 0 } };
  const blocked = footInput(roam, { run: true }, [0, 1]);
  assert.ok(!blocked.run && !blocked.sprint && blocked.face === 1.2);
  roam.fightFace = null;
  assert.equal(footInput(roam, { run: true }, [0, 1]).face, null);
});

test('someone staring at an accident has not noticed the player; someone wary of the player has', () => {
  const at = { z: -1, heading: 0, state: 'stand', _react: 3, _wary: false, _confront: false };
  assert.ok(ring({ people: [at] }).brawl.canTakeDown(), 'their back is open');
  for (const seen of [{ _wary: true }, { _confront: true }, { _react: 1 }, { state: 'flee' }]) assert.ok(!ring({ people: [{ ...at, ...seen }] }).brawl.canTakeDown(), JSON.stringify(seen));
});
