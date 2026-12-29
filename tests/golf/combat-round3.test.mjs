// Round 3 guns and combat feel: frag blasts (people, cars, windows, the listener), bullet
// penetration by calibre (fixtures, walls, trains), gun parts and their motion, the carried
// item on the wire, armour kept with the paid gear, the supercenter's sporting goods counter.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { CHARGE, overpressure, personPush, windowBreakChance, carBlast, listenerBlast, blastPlan, SPEED_OF_SOUND } from '../../public/golf/js/combat-blast.js';
import { PENETRATION, MUZZLE_J, GLASS_SHARE, pierce, throughFixture, wallCross, throughBuilding, throughWallsWorld, rayVolume, buildingWalls } from '../../public/golf/js/combat-penetration.js';
import { gunDrives, gunArms, RELOAD_STEPS, SHOT_CYCLE } from '../../public/golf/js/combat-gun-motion.js';
import { armoryModel, heldArmoryModel, ARMORY_PARTS, ARMORY_PART_KEYS, partMatrix, partPose } from '../../public/golf/js/armory-models.js';
import { CARRY, carrySlot, carriedBy } from '../../public/golf/js/roam-combat.js';
import { unpackPlayer } from '../../public/golf/js/roam-sync.js';
import { wireState, newPlayer } from '../../public/golf/js/roam-core.js';
import { ArmoryGear } from '../../public/golf/js/roam-economy.js';
import { COUNTER, SPORTING_GOODS, SPORTING_STOCK, sportingCounter } from '../../public/golf/js/combat-shop.js';
import { WEAPONS } from '../../public/golf/js/combat.js';
import * as THREE from 'three';

const rng = (seed = 1) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// ---------- the blast ----------

test('frag overpressure falls with distance and sorts people into thrown, knocked down and staggered', () => {
  const q = CHARGE.frag;
  let last = Infinity;
  for (let d = 0.5; d <= 60; d += 0.5) {
    const p = overpressure(d, q);
    assert.ok(p > 0 && p < last, `monotonic at ${d} m`);
    last = p;
  }
  assert.equal(personPush(1.5, q).effect, 'thrown');
  assert.equal(personPush(3.5, q).effect, 'down');
  assert.equal(personPush(7, q).effect, 'stagger');
  assert.equal(personPush(15, q).effect, null);
  const thrown = personPush(1, q);
  assert.ok(thrown.speed > 4 && thrown.speed <= 8.5 && thrown.up > 1 && thrown.up <= 4.5);
  assert.ok(windowBreakChance(6, q) > 0.9 && windowBreakChance(20, q) < 0.2 && windowBreakChance(40, q) === 0);
});

test('cars close to a frag are rocked, dented, lose glass and can burn; distant ones are untouched', () => {
  const near = carBlast(1, CHARGE.frag), far = carBlast(30, CHARGE.frag);
  assert.ok(near.push > far.push && near.rock > 0 && near.dent > 0 && near.health > 0 && near.glass > 0.5 && near.fire > 0 && near.tyre);
  assert.ok(far.fire === 0 && !far.tyre);
  const plan = blastPlan('frag', [0, 0.1, 0], {
    people: [{ id: 'a', x: 1.2, y: 0, z: 0 }, { id: 'b', x: 0, y: 0, z: 4 }, { id: 'c', x: 50, y: 0, z: 0 }],
    cars: [{ id: 'v', x: 0, z: -2.5, heading: 0, length: 4.6, width: 1.8 }, { id: 'w', x: 80, z: 0, heading: 0 }],
    windows: [{ key: 'k', x: 5, y: 1.5, z: 0 }, { key: 'far', x: 200, y: 1.5, z: 0 }],
    rng: rng(3),
  });
  assert.deepEqual(plan.people.map((p) => [p.id, p.effect]), [['a', 'thrown'], ['b', 'down']]);
  assert.ok(plan.people[0].velocity[0] > 0 && plan.people[0].velocity[1] > 0, 'thrown away from the blast and up');
  assert.equal(plan.cars.length, 1);
  assert.equal(plan.cars[0].side, 'rear'); // the car is ahead (-z) of the blast: its rear faces it
  assert.ok(plan.cars[0].tyre === 'rl' || plan.cars[0].tyre === 'rr');
  assert.deepEqual(plan.windows.map((w) => w.key), ['k']);
  assert.ok(Math.abs(plan.windows[0].delay - plan.windows[0].distance / SPEED_OF_SOUND) < 1e-9);
  assert.deepEqual(blastPlan('gas', [0, 0, 0], { people: [{ id: 'a', x: 1, z: 0 }] }).people, []);
});

test('the listener hears the bang late and feels less shake far away', () => {
  const near = listenerBlast(3, CHARGE.frag), mid = listenerBlast(30, CHARGE.frag), far = listenerBlast(120, CHARGE.frag);
  assert.ok(Math.abs(mid.delay - 30 / 343) < 1e-9);
  assert.ok(near.shake > mid.shake && mid.shake > 0 && far.shake === 0);
  assert.ok(near.ring > 0 && far.ring === 0);
});

// ---------- penetration ----------

test('rounds pass or stop at fixtures by calibre', () => {
  assert.equal(throughFixture('.22', 'pole'), 0);
  assert.ok(throughFixture('.30-06', 'pole') > 0.3);
  assert.ok(throughFixture('9mm', 'mailbox') > 0 && throughFixture('9mm', 'mailbox') < 1);
  assert.equal(throughFixture('.308', 'hydrant'), 0);
  assert.equal(throughFixture('5.56', 'tree'), 0);
  assert.ok(pierce('9mm', { steel: 1.6 }) > pierce('9mm', { steel: 3 }));
  // Heavier rifle rounds carry more through the same plate.
  assert.ok(pierce('.30-06', { steel: 5 }) > pierce('5.56', { steel: 5 }) && pierce('5.56', { steel: 5 }) > 0);
  assert.equal(pierce('12ga', { steel: 5 }), 0);
});

test('walls let rounds through by energy (the destruction bullet rule): rifles cross siding, pistols stop, masonry stops all', () => {
  assert.equal(buildingWalls({ kind: 'house' }), 'frame');
  // One wall: over 1.2 kJ through siding, with (E - 600) / 2 left; glass keeps 85 %; brick and concrete never.
  assert.equal(wallCross(MUZZLE_J['9mm'], 'frame'), 0);
  assert.equal(wallCross(MUZZLE_J['5.56'], 'frame'), (MUZZLE_J['5.56'] - 600) / 2);
  assert.equal(wallCross(MUZZLE_J['9mm'], 'glass'), MUZZLE_J['9mm'] * GLASS_SHARE);
  assert.equal(wallCross(MUZZLE_J['9mm'], 'storefront'), MUZZLE_J['9mm'] * GLASS_SHARE);
  assert.ok(wallCross(MUZZLE_J['9mm'], 'garage-door') > 0, 'a garage door is thin sheet');
  assert.equal(wallCross(MUZZLE_J['.30-06'], 'veneer'), 0);
  assert.equal(wallCross(MUZZLE_J['.30-06'], 'masonry'), 0);
  // A whole house: in at one wall (or a window) and out the far one.
  assert.equal(throughBuilding('9mm', 'frame'), 0, 'a pistol round stays inside');
  assert.equal(throughBuilding('9mm', 'frame', 'glass'), 0, 'even in through a window');
  assert.equal(throughBuilding('5.56', 'frame'), 0, 'two walls are too much for a carbine');
  assert.ok(throughBuilding('5.56', 'frame', 'glass') > 0.2, 'but in through a window it carries on');
  assert.ok(throughBuilding('.30-06', 'frame') > throughBuilding('.308', 'frame') && throughBuilding('.308', 'frame') > 0.1);
  assert.equal(throughBuilding('.308', 'masonry', 'glass'), 0);
  assert.equal(throughBuilding('.30-06', 'concrete'), 0);
  assert.equal(throughBuilding('12ga', 'frame', 'glass'), 0);
  for (const cal of Object.keys(PENETRATION)) {
    const share = throughBuilding(cal, 'frame', 'glass');
    assert.ok(share >= throughBuilding(cal, 'frame') && share < 1, cal);
  }
});

test('a hit claim through a thin house is re-checked with the house out of the way', () => {
  const house = { id: 1, kind: 'house' }, bunker = { id: 2, kind: 'commercial', material: 'concrete', wall: 'concrete' };
  const world = { buildingAt: (x) => (x > 4 && x < 12 ? house : x > 20 && x < 30 ? bunker : null), roofHeightAt: () => 6, heightAt: () => 0 };
  const view = throughWallsWorld(world, '5.56', [0, 1.5, 0], [15, 1.5, 0]);
  assert.ok(view && view.buildingAt(8, 0) === null && view.buildingAt(25, 0) === bunker);
  assert.equal(throughWallsWorld(world, '9mm', [0, 1.5, 0], [15, 1.5, 0]), null, 'a pistol round stays in the house');
  assert.equal(throughWallsWorld(world, '.30-06', [15, 1.5, 0], [35, 1.5, 0]), null, 'concrete');
  assert.equal(throughWallsWorld(world, '5.56', [0, 9, 0], [15, 9, 0]), null, 'over the roof: nothing to pass');
});

test('a round that ends in a house wall goes on through by the same rule, with or without a destruction session', async () => {
  const { CombatArms } = await import('../../public/golf/js/combat-arms.js');
  const { CombatImpacts } = await import('../../public/golf/js/combat-impacts.js');
  const { combatWorld } = await import('./combat-helpers.mjs');
  const world = combatWorld(); // a frame house at x 20..30, z 10..20
  const behind = [{ id: 'p', kind: 'ped', x: 34, y: 10, z: 15, r: 0.35, h: 1.8 }];
  const origin = [0, 11, 15], d = [1, 0, 0], shooter = { x: 0, z: 15 };
  const through = (weapon, api = {}) => {
    const self = { roam: { world, time: 0, rng: () => 0.5 }, impacts: new CombatImpacts({ world, destruct: api }) };
    const hit = { kind: 'world', id: null, surface: 'building', point: [20, 11, 15], distance: 20, damage: 1 };
    return { beyond: CombatArms.prototype.throughWall.call(self, weapon, origin, d, hit, behind, shooter), hit };
  };
  assert.equal(through('pistol').beyond, null);
  assert.equal(through('rifle').beyond, null, 'two siding walls stop a carbine round');
  const hunting = through('hunting');
  assert.equal(hunting.beyond?.id, 'p');
  assert.ok(hunting.beyond.damage > 0 && hunting.beyond.damage < WEAPONS.hunting.damage * 0.6 && hunting.beyond.walled);
  assert.equal(hunting.hit.walled, false, 'no session: combat-impacts.js may still send it');
  // With a session each wall answers through impactAt (here: both let the round on with half).
  const calls = [];
  const api = { impactAt: (p, J, o) => { calls.push([p, J, o.kind]); return { building: { bullet: true, penetrated: true, residual: J / 2 } }; } };
  const live = through('pistol', api);
  assert.equal(live.beyond?.id, 'p');
  assert.equal(calls.length, 2);
  assert.ok(calls[1][0][0] > 29 && calls[1][1] === calls[0][1] / 2 && calls.every((c) => c[2] === 'bullet'), 'the far wall takes what is left');
  assert.equal(live.hit.walled, true);
});

test('rays meet oriented train and car boxes on the right face', () => {
  const car = { x: 10, y: 2, z: 0, heading: 0, length: 20, width: 3, height: 4 };
  const side = rayVolume([0, 2, 0], [1, 0, 0], car, 100);
  assert.ok(side && Math.abs(side.t - 8.5) < 1e-9 && side.normal[0] === -1);
  assert.equal(rayVolume([0, 2, 0], [0, 0, 1], car, 100), null);
  assert.equal(rayVolume([0, 2, 0], [1, 0, 0], car, 5), null);
  // Turned a quarter: 20 m long along x, from x = 0 to 20.
  const turned = rayVolume([-5, 2, 0], [1, 0, 0], { ...car, heading: Math.PI / 2 }, 100);
  assert.ok(turned && Math.abs(turned.t - 5) < 1e-9 && Math.abs(turned.normal[0] + 1) < 1e-9);
  assert.equal(rayVolume([10, 2, 0], [1, 0, 0], car, 100).t, 0, 'a ray starting inside enters at once');
});

// ---------- gun parts and their motion ----------

test('every firearm splits into a body and moving parts that add back up to the full model', () => {
  for (const [id, parts] of Object.entries(ARMORY_PARTS)) {
    const full = armoryModel(id).attributes.position.count;
    const body = armoryModel(id, { body: true }).attributes.position.count;
    const moving = parts.reduce((n, p) => n + armoryModel(id, { part: p.name }).attributes.position.count, 0);
    assert.equal(body + moving, full, id);
    for (const p of parts) assert.ok(armoryModel(id, { part: p.name }).attributes.position.count > 0, p.key);
    assert.equal(heldArmoryModel(id).attributes.position.count, full);
  }
  assert.ok(ARMORY_PART_KEYS.includes('pistol:slide') && ARMORY_PART_KEYS.includes('rifle:mag') && ARMORY_PART_KEYS.includes('hunting:bolt'));
  // Hand items are untouched.
  assert.equal(heldArmoryModel('bat', { body: true }).attributes.position.count, armoryModel('bat').attributes.position.count);
});

test('parts move the right way in the held frame', () => {
  const v = new THREE.Vector3();
  const slide = ARMORY_PARTS.pistol.find((p) => p.name === 'slide');
  assert.ok(partMatrix(slide, 0).equals(new THREE.Matrix4()));
  // Held frame: forward is -Y, up is -Z. The slide runs back (+Y), the magazine drops (+Z).
  v.set(0, 0, 0).applyMatrix4(partMatrix(slide, 1));
  assert.ok(v.y > 0.04 && Math.abs(v.x) < 1e-9 && Math.abs(v.z) < 1e-9);
  const mag = ARMORY_PARTS.rifle.find((p) => p.name === 'mag');
  v.set(0, 0, 0).applyMatrix4(partMatrix(mag, 1));
  assert.ok(v.z > 0.15, 'the magazine falls out of the bottom');
  assert.equal(partPose(mag, { gun: { mag: 1 } }, new THREE.Matrix4()), null);
  assert.ok(partPose(mag, { gun: { mag: 0.3 } }, new THREE.Matrix4()));
  const bolt = ARMORY_PARTS.hunting[0];
  const lifted = new THREE.Vector3(0, -0.03, -0.06).applyMatrix4(partMatrix(bolt, 0.3)); // the knob, in the held frame
  assert.ok(lifted.distanceTo(new THREE.Vector3(0, -0.03, -0.06)) > 0.01, 'the bolt lifts first');
});

test('the action cycles after a shot and the reload runs the magazine out and back', () => {
  const out = {};
  assert.equal(gunDrives('pistol', {}, out).action, 0);
  assert.ok(gunDrives('pistol', { sinceShot: 0.02 }, out).action > 0.5);
  assert.equal(gunDrives('pistol', { sinceShot: 0.5 }, out).action, 0);
  assert.equal(gunDrives('pistol', { sinceShot: 0.5, empty: true }, out).action, 1, 'slide locks back on empty');
  assert.ok(gunDrives('shotgun', { sinceShot: SHOT_CYCLE.shotgun.at + 0.17 }, out).action > 0.9, 'pumped');
  assert.ok(gunDrives('hunting', { sinceShot: 0.5 }, out).action > 0.5, 'bolt worked');
  const s = RELOAD_STEPS.rifle;
  assert.equal(gunDrives('rifle', { reload: s.out - 0.05 }, out).mag, 0);
  assert.ok(gunDrives('rifle', { reload: (s.out + s.gone) / 2 }, out).mag > 0.1);
  assert.equal(gunDrives('rifle', { reload: (s.gone + s.fetch) / 2 }, out).mag, 1);
  assert.equal(gunDrives('rifle', { reload: s.seat + 0.02 }, out).mag, 0);
  assert.ok(gunDrives('rifle', { reload: (s.work[0] + s.work[1]) / 2 }, out).charge > 0.9);
  assert.ok(gunDrives('revolver', { reload: 0.5 }, out).open === 1 && gunDrives('doublebarrel', { reload: 0.5 }, out).open === 1);
});

test('the left hand goes to the magazine well and the pouch during a reload', () => {
  const base = () => ({ armL: [1, 0.45], armR: [1, -0.35], elbowL: 0.25, elbowR: 1.25 });
  const s = RELOAD_STEPS.rifle;
  const still = gunArms(base(), 'rifle', 'long', {}, 0);
  assert.deepEqual(still, base());
  const pouch = gunArms(base(), 'rifle', 'long', {}, (s.gone + s.fetch) / 2);
  assert.ok(pouch.armL[0] < 0.2 && pouch.armL[1] < 0.45);
  const well = gunArms(base(), 'rifle', 'long', {}, (s.out + s.gone) / 2);
  assert.ok(well.elbowL > 0.9);
  const bolt = gunArms(base(), 'hunting', 'long', { action: 1 }, 0);
  assert.ok(bolt.elbowR > 1.25 && bolt.armL[0] > 1);
  const breech = gunArms(base(), 'revolver', 'pistol', { open: 1 }, 0.5);
  assert.ok(breech.elbowR > 1.25 && breech.armR[1] < -0.35);
});

// ---------- the carried item on the wire ----------

test('a bat, knife, bar or grenade in hand rides the spare seat byte; old clients ignore it', () => {
  assert.ok(CARRY.length <= 8);
  for (const [i, item] of CARRY.entries()) {
    const loadout = { weapon: item, holstered: false };
    assert.equal(carrySlot(loadout), i);
    const p = newPlayer({ pos: [0, 0] });
    p.seat = carrySlot(loadout);
    const st = unpackPlayer(wireState(p), { minX: -100, maxX: 100, minZ: -100, maxZ: 100 });
    assert.ok(st, 'the packed state is valid');
    assert.equal(st.armed, false, 'old clients see an unarmed player');
    assert.equal(carriedBy(st), item);
  }
  assert.equal(carrySlot({ weapon: 'pistol' }), -1);
  assert.equal(carrySlot({ weapon: 'bat', holstered: true }), -1);
  assert.equal(carriedBy({ mode: 0, armed: true, seat: 0 }), null);
  assert.equal(carriedBy({ mode: 1, armed: false, seat: 0 }), null);
});

// ---------- armour kept ----------

test('armour is saved and restored with the paid gear', () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const gear = new ArmoryGear(storage);
  gear.save({ owned: {}, clip: {}, ammo: {}, armor: 63.4 });
  const loadout = { owned: { fist: true }, clip: {}, ammo: {}, armor: 0, weapon: 'fist' };
  new ArmoryGear(storage).restore(loadout);
  assert.equal(loadout.armor, 63);
  storage.setItem('cta.armory.v1', JSON.stringify({ armor: 9e9 }));
  const capped = { owned: {}, clip: {}, ammo: {}, armor: 0 };
  const current = new ArmoryGear(storage);
  assert.equal(current.restore(capped), true);
  assert.equal(capped.armor, 100);

  // The first instance still holds the original record. A late save from it
  // must leave the replacement untouched, even when saving zero armour.
  const replacement = store.get('cta.armory.v1');
  const empty = { owned: {}, clip: {}, ammo: {}, armor: 0 };
  assert.equal(gear.save(empty), false);
  assert.equal(store.get('cta.armory.v1'), replacement);
  assert.equal(current.save(empty), true);
  assert.equal(JSON.parse(store.get('cta.armory.v1')).armor, undefined);
});

// ---------- the sporting goods counter ----------

test('the sporting goods counter sells long guns, their ammunition, a bat and a knife', () => {
  assert.equal(SPORTING_GOODS.items.length, SPORTING_STOCK.length);
  for (const item of SPORTING_GOODS.items) assert.ok(COUNTER.includes(item), item.weapon);
  for (const item of SPORTING_GOODS.items) {
    if (item.kind === 'gun') assert.notEqual(WEAPONS[item.weapon].cat, 'handgun');
    if (item.kind === 'ammo') assert.ok(!['9mm', '.357', '5.56'].includes(item.cal));
    assert.notEqual(item.kind, 'armor');
  }
  assert.ok(!/walmart|remington|winchester|ruger|glock/i.test(JSON.stringify(SPORTING_GOODS)));
});

test('the counter stands in the real supercenter, solid, reachable from the entrance', async () => {
  const { loadWorld } = await import('../../public/golf/js/world.js');
  const { GREEN_HILLS } = await import('../../public/golf/js/east-area.js');
  const { DOWNTOWN } = await import('../../public/golf/js/south-area.js');
  const { isSupercenter } = await import('../../public/golf/js/retail-frontage.js');
  const { interiorEnv, layoutFor, INTERIOR } = await import('../../public/golf/js/interiors.js');
  const { townStations } = await import('../../public/golf/js/town-stations.js');
  const data = new URL('../../public/golf/data2/', import.meta.url);
  const world = await loadWorld(data.href, null, async (url) => new Response(await readFile(new URL(url))), GREEN_HILLS, DOWNTOWN);
  const store = world.course.buildings.find(isSupercenter);
  const layout = layoutFor(store, store.id);
  const env = interiorEnv(layout);
  const placed = sportingCounter(layout, env);
  assert.ok(placed, 'a place for the counter');
  layout.props.push(placed.prop);
  assert.ok(env.blocked(placed.prop.x, placed.prop.z, 0.05), 'the counter is solid');
  assert.ok(!env.blocked(placed.x, placed.z), 'the customer can stand at it');
  const goals = [...townStations(store, layout, env), { x: placed.x, z: placed.z }];
  const remaining = new Set(goals);
  const queue = [[0, 0]], seen = new Set(['0,0']);
  for (let i = 0; i < queue.length && remaining.size; i++) {
    const [a, b] = queue[i];
    const x = layout.entry[0] + a * 0.25, z = layout.entry[1] + b * 0.25;
    for (const s of remaining) if (Math.hypot(s.x - x, s.z - z) < 0.32) remaining.delete(s);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = [a + dx, b + dz];
      if (seen.has(k.join()) || Math.abs(x) > 16 || Math.abs(z) > 11) continue;
      seen.add(k.join());
      if (!env.blocked(x + dx * 0.25, z + dz * 0.25, INTERIOR.avatarRadius)) queue.push(k);
    }
  }
  assert.equal(remaining.size, 0, 'the departments, the pickup register and the gun counter can all be reached');
});

// ---------- shots against trains and fixtures (combat-arms.js penetrate) ----------

test('shots stop at train cars, break cab glass and reach the crew, and stop at hydrants', async () => {
  const { CombatArms } = await import('../../public/golf/js/combat-arms.js');
  const P = CombatArms.prototype;
  const holes = [];
  const fake = (trains, fixture = null) => ({
    roam: { trains, world: { heightAt: () => 0 }, combatFx: { hole: (...a) => holes.push(a) }, time: 0 },
    volumes: [], impacts: { fixtureAlong: () => fixture },
    trainVolumes: P.trainVolumes, trainAlong: P.trainAlong, throughWall: P.throughWall,
  });
  const raw = () => [{ id: 'p1', kind: 'ped', point: [40, 2, 0], distance: 40, damage: 30 }];
  // The trains side's hit volumes: the cab, its window, the engineer in his seat.
  const reports = [];
  const trains = {
    hitVolumes: (x, z, r, out) => {
      out.push({ id: 'loco', x: 20, y: 2, z: 0, heading: 0, length: 3, width: 3, height: 3, part: 'cab', material: 'glass' },
        { id: 'loco', x: 20, y: 2, z: 0, heading: 0, length: 1, width: 1, height: 1.8, part: 'crew', seat: 0 });
      return out;
    },
    hit: (report) => reports.push(report),
  };
  const crew = P.penetrate.call(fake(trains), 'rifle', [0, 2, 0], raw(), [], {});
  assert.deepEqual(crew.map((h) => h.material), ['glass', 'flesh'], 'through the glass into the engineer, not on to the ped');
  assert.deepEqual(reports.map((r) => r.part), ['cab', 'crew']);
  assert.ok(reports[1].damage > 0 && reports[1].damage < reports[0].damage, 'the glass took some of it');
  assert.deepEqual(reports[1].dir, [1, 0, 0]);
  // Without hit volumes: the car boxes the train already shares stop the round with sparks.
  const cars = { appendOthers: () => [{ id: 'train:a:0', x: 20, z: 0, y: 0, heading: 0, length: 15, width: 3, height: 4 }] };
  const steel = P.penetrate.call(fake(cars), 'pistol', [0, 2, 0], raw(), [], {});
  assert.deepEqual(steel.map((h) => [h.surface, h.material, h.damage]), [['fixture', 'metal', 0]]);
  assert.equal(holes.length, 1);
  // A hydrant stops any round; a mailbox lets a rifle round on, weaker.
  const hydrant = P.penetrate.call(fake(null, { fixture: { type: 'hydrant', material: 'metal' }, point: [5, 1, 0], t: 5 }), 'hunting', [0, 2, 0], raw(), [], {});
  assert.deepEqual(hydrant.map((h) => h.surface), ['fixture']);
  const mailbox = P.penetrate.call(fake(null, { fixture: { type: 'mailbox', material: 'metal' }, point: [5, 1, 0], t: 5 }), 'rifle', [0, 2, 0], raw(), [], {});
  assert.equal(mailbox.length, 1);
  assert.ok(mailbox[0].id === 'p1' && mailbox[0].damage < 30 && mailbox[0].damage > 5);
});
