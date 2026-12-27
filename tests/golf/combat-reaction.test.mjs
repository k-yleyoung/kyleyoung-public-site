// Where a hit lands decides what it does: a stagger, a leg giving way, a dropped weapon, a fall.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WEAPONS } from '../../public/golf/js/combat.js';
import { DroppedGuns, REACTION, reactionTo } from '../../public/golf/js/combat-reaction.js';
import { PED_HEALTH, pedDamage } from '../../public/golf/js/roam-combat.js';
import { CREW, PoliceCrews } from '../../public/golf/js/npc-officers.js';

const flat = { heightAt: () => 0, surfaceAt: () => 'road', inBounds: () => true };
const unit = (id = 'u1') => ({ id, state: 'hold', suspectId: 'me', vehicle: { x: 0, y: 0, z: 0, heading: 0, speed: 0, health: 100, kind: 'police' } });
const suspect = (x = 0, z = -14, level = 3, speed = 0) => ({ id: 'me', x, z, level, speed, inVehicle: false });
/** Officers out by their car, weapons up and allowed to fire. */
function scene(id = 'u1') {
  const crews = new PoliceCrews(flat), units = [unit(id)], now = { t: 0 };
  crews.shootAt = () => true;
  const play = (seconds, s = suspect()) => { let out = []; for (let k = 0; k < seconds * 30; k++) out = crews.update(now.t += 1 / 30, units, [s]); return out; };
  return { crews, play, out: play(4) };
}

test('a pistol round to the body staggers, the second drops; a limb never drops someone standing by itself', () => {
  const d = WEAPONS.pistol.damage;
  const first = pedDamage(PED_HEALTH, d, { part: 'torso', weapon: 'pistol' });
  assert.equal(first.stagger, true);
  const second = pedDamage(first.health, d, { part: 'torso', weapon: 'pistol' });
  assert.equal(second.stagger, false);
  assert.equal(second.kill, false);
  assert.equal(pedDamage(second.health, d, { part: 'torso', weapon: 'pistol' }).kill, true);
  assert.equal(pedDamage(PED_HEALTH, 10, { part: 'arm', weapon: 'pistol' }).stagger, true);
  assert.equal(pedDamage(PED_HEALTH, 14, { part: 'legs', weapon: 'pistol', speed: 0 }).stagger, true);
  assert.equal(pedDamage(PED_HEALTH, 14, { part: 'legs', weapon: 'pistol', speed: 4 }).stagger, false, 'a runner hit in the leg goes down');
  assert.equal(pedDamage(PED_HEALTH, 50, { part: 'torso', weapon: 'shotgun' }).stagger, false, 'buckshot throws them down');
  assert.equal(pedDamage(PED_HEALTH, 12).stagger, false, 'burns and blasts knock down as before');
});

test('fists stagger until half the strength is gone; a heavy blow knocks down', () => {
  const act = (o) => reactionTo({ part: 'torso', weapon: 'fist', damage: 9, health: 50, max: 60, ...o }).act;
  assert.equal(act({}), 'stagger');
  assert.equal(act({ health: 28 }), 'fall');
  assert.equal(act({ heavy: true }), 'fall');
  assert.equal(reactionTo({ part: 'legs', weapon: 'bat', damage: 9, health: 50, max: 60 }).limp, 0);
});

test('rapid fire cannot freeze someone, and heavy armour shrugs off light hits', () => {
  const hit = (o) => ({ ...reactionTo({ part: 'torso', weapon: 'smg', damage: 17, health: 70, max: 100, ...o }) });
  assert.equal(hit({}).act, 'stagger');
  assert.equal(hit({ since: REACTION.again - 0.2 }).act, 'none');
  assert.equal(hit({ tough: true }).act, 'none');
  assert.equal(hit({ health: 0 }).act, 'down');
});

test('an officer hit in the arm loses the weapon and goes on with a pistol after a moment', () => {
  const { crews, play, out } = scene('police-100002');
  const o = out.find((q) => q.gun === 'shotgun');
  assert.ok(o?.drawn);
  const res = crews.hit(o.id, 18, { from: [0, -14], part: 'arm', weapon: 'pistol' });
  assert.equal(res.dropped, 'shotgun');
  assert.equal(o.drawn, false);
  play(1);
  assert.equal(o.canShoot, false, 'still reaching for the sidearm');
  play(CREW.rearm);
  assert.equal(o.weapon, 'pistol');
  assert.ok(o.canShoot);
});

test('an officer hit in the leg limps', () => {
  const { crews, play, out } = scene();
  const o = out[1];
  crews.hit(o.id, 25, { from: [0, -14], part: 'legs', weapon: 'pistol' });
  assert.ok(o.limp > 0.2 && o.hurt.part === 'thigh');
  play(3);
  const far = suspect(30, -30, 1, 4), x = o.x, z = o.z;
  let top = 0;
  for (let k = 0; k < 20; k++) { play(0.1, far); top = Math.max(top, o.speed); }
  assert.ok(top > 0 && top < CREW.run * 0.8, `${top}`);
  assert.ok(Math.hypot(o.x - x, o.z - z) > 0.5);
});

test('a big hit throws an officer off their feet along the blow; they get up and fight on', () => {
  const { crews, play, out } = scene();
  const o = out[0], z = o.z;
  const res = crews.hit(o.id, 62, { from: [o.x, o.z - 10], part: 'torso', weapon: 'shotgun' });
  assert.equal(res.killed, false);
  play(0.5);
  assert.equal(o.anim, 'down');
  assert.equal(o.weapon, null);
  assert.equal(o.canShoot, false);
  assert.ok(o.z > z + 0.15, 'carried away from the shot');
  play(6);
  assert.equal(o.fell, 0);
  assert.notEqual(o.anim, 'down');
  assert.ok(o.weapon, 'armed again');
  assert.equal(crews.hit(o.id, 80, { from: [0, -14], part: 'torso', weapon: 'rifle' }).killed, true);
  play(3);
  assert.equal(o.anim, 'down');
});

test('a dropped weapon falls, comes to rest, can be taken once and is cleared away in time', () => {
  const d = new DroppedGuns({ most: 3, keep: 20 });
  d.add('shotgun', { x: 5, y: 1, z: 5 }, [1, 0], 0, 4);
  assert.equal(d.take(5, 5), null, 'not while it is falling');
  for (let t = 0; t < 3; t += 1 / 60) d.step(1 / 60, () => 1);
  const g = d.list[0];
  assert.ok(g.rest && Math.abs(g.y - 1.035) < 1e-6 && g.x > 5 && g.x < 7);
  assert.equal(d.take(g.x + 3, g.z), null);
  assert.equal(d.take(g.x, g.z).rounds, 4);
  assert.equal(d.list.length, 0);
  assert.equal(d.add('fist', { x: 0, y: 0, z: 0 }), null);
  for (let k = 0; k < 5; k++) d.add('pistol', { x: k, y: 0, z: 0 });
  assert.equal(d.list.length, 3, 'only so many lie about');
  for (let t = 0; t < 21; t += 0.1) d.step(0.1);
  assert.equal(d.list.length, 0);
});
