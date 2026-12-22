// The shortcuts of the per-frame simulation change nothing: ground looked over once gives the contacts the full
// sampling gives, walls that come back are met again, and cars and people keep one property list all their life.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { newVehicle, overlaps, repairTyres, vehicleStep } from '../../public/golf/js/vehicle.js';
import { DestructionState } from '../../public/golf/js/destruct-state.js';
import { Traffic, buildLanes } from '../../public/golf/js/traffic.js';
import { Peds, buildWalkways } from '../../public/golf/js/peds.js';
import { building, paintedWorld, rect, townWorld } from './vehicle-helpers.mjs';
import { townWorld as pavements } from './peds-helpers.mjs';
import { realWorld, seeded } from './drive-helpers.mjs';
import { hypot, hypot3 } from '../../public/golf/js/object-shape.js';

const dt = 1 / 60;

/** The same world, but with a ground nobody has marked as looked over: every outline is sampled in full. */
function sampled(world) {
  const full = Object.create(world);
  full.surfaceAt = (x, z) => world.surfaceAt(x, z);
  return full;
}

/** Cars let loose at random from `starts`, with company and posts about; every pose and hit as text. */
function rampage(world, starts, seed, steps = 45) {
  const rng = seeded(seed), out = [];
  let walls = 0;
  for (const [x, z] of starts) {
    const v = newVehicle('car', [x, z], rng() * Math.PI * 2, { id: 'me' });
    v.y = world.heightAt(x, z);
    v.speed = 6 + 24 * rng();
    const others = Array.from({ length: 6 }, (_, i) => newVehicle(i % 2 ? 'pickup' : 'car', [x + 50 * (rng() - .5), z + 50 * (rng() - .5)], rng() * 6, { id: 'o' + i }));
    for (const o of others) o.y = v.y;
    const fixtures = Array.from({ length: 5 }, (_, i) => ({ id: 'f' + i, x: x + 40 * (rng() - .5), z: z + 40 * (rng() - .5), r: .15 }));
    fixtures.push({ id: 'fence', x1: x + 12, z1: z - 20, x2: x + 12, z2: z + 20, r: .1 });
    const steer = 2 * rng() - 1;
    for (let i = 0; i < steps; i++) {
      const { hits } = vehicleStep(v, { throttle: 1, steer }, world, dt, { others, fixtures });
      for (const h of hits) { if (h.kind === 'wall') walls++; out.push(`${h.kind} ${h.id} ${h.speed}`); }
      out.push(`${v.x} ${v.z} ${v.heading} ${v.speed} ${v.lat} ${v.health}`);
    }
    for (const o of others) out.push(`${o.x} ${o.z} ${o.heading}`);
  }
  return { out, walls };
}

test('cars meet the same walls, trunks, posts and cars with and without the notes on open ground', () => {
  const rng = seeded(3), starts = Array.from({ length: 160 }, () => [-190 + 380 * rng(), -190 + 380 * rng()]);
  const quick = rampage(townWorld().world, starts, 9, 110), full = rampage(sampled(townWorld().world), starts, 9, 110);
  assert.ok(quick.walls > 20, `${quick.walls} walls hit`);
  assert.deepEqual(quick.out, full.out);
});

test('the same holds on the streets of the real town, rails and bridges included', async () => {
  const world = await realWorld();
  const rng = seeded(4), roads = world.course.roads.filter((r) => r.pts.length > 1);
  const starts = Array.from({ length: 140 }, () => { const p = roads[Math.floor(rng() * roads.length)].pts; return p[Math.floor(rng() * p.length)]; });
  for (const b of world.course.drivableBridges ?? []) if (b.pts?.length) starts.push(b.pts[0], b.pts.at(-1));
  const quick = rampage(world, starts, 11, 100), full = rampage(sampled(world), starts, 11, 100);
  assert.ok(quick.walls > 5, `${quick.walls} walls hit`);
  assert.deepEqual(quick.out, full.out);
});

test('a building put back after a collapse is solid again, though cars crossed its ground meanwhile', () => {
  const b = { ...building(rect(-8, -18, 8, -8), 6, 'r'), kind: 'house', style: { wall: 'siding' } };
  const world = paintedWorld({ buildings: [b] });
  const st = new DestructionState(world, { rng: seeded(5) });
  const drive = () => {
    const v = newVehicle('car', [0, 0], 0, { id: 'ram' });
    v.y = world.heightAt(0, 0);
    v.speed = 12;
    for (let i = 0; i < 120; i++) vehicleStep(v, { throttle: .4 }, world, dt);
    return v.z;
  };
  st.damageBuilding('r', [0, 1, -8], 2e5, 'vehicle', { normal: [0, 1] });
  const r = st.buildings.get('r');
  st.beginCollapse(r, { style: 'rubble' });
  if (!r.collapsed) st.finishCollapse(r);
  assert.ok(drive() < -20, 'drives over the rubble');
  st.reset('r');
  assert.ok(drive() > -8, 'stops at the wall');
});

test('overlaps agrees with corners and edges at any angle', () => {
  const at = (x, z, heading) => ({ x, z, heading, length: 4, width: 2 });
  assert.equal(overlaps(at(0, 0, 0), at(1.9, 0, 0)), true);
  assert.equal(overlaps(at(0, 0, 0), at(2.1, 0, 0)), false);
  assert.equal(overlaps(at(0, 0, 0), at(2.9, 0, Math.PI / 2)), true);
  assert.equal(overlaps(at(0, 0, 0), at(3.1, 0, Math.PI / 2)), false);
  assert.equal(overlaps(at(0, 0, 0), at(3, 3.1, Math.PI / 4)), false);
  assert.equal(overlaps({ ...at(0, 0, 0), y: 0 }, { ...at(0, 0, 0), y: 6 }), false);
});

test('a vehicle has all its properties from birth: driving, crashing and repair add and remove none', () => {
  const { world } = townWorld();
  const v = newVehicle('car', [0, 20], Math.PI / 2, { id: 'v' });
  const born = Object.keys(v).join();
  v.y = world.heightAt(v.x, v.z);
  v.speed = 25;
  for (let i = 0; i < 240; i++) vehicleStep(v, { throttle: 1, steer: Math.sin(i / 30) }, world, dt, { assist: i > 120 });
  repairTyres(v);
  assert.equal(Object.keys(v).join(), born);
});

test('traffic cars and pedestrians share one property list each', () => {
  const streets = [[[0, 145], [0, 0]], [[0, 0], [0, -140]], [[-140, 0], [0, 0]], [[0, 0], [125, 0]]].map((pts, id) => ({
    id, pts, kind: 'tertiary', name: id < 2 ? 'Main' : 'Cross', lanes: 2, width: 7.5, speed: 13.4, a: id % 2 ? 0 : -1, b: id % 2 ? -1 : 0 }));
  const traffic = new Traffic(buildLanes(streets, [[0, 0]], { minX: -140, maxX: 125, minZ: -140, maxZ: 145 }), { rng: seeded(6), maxCars: 12, drivers: true });
  const world = pavements();
  const town = world.world ?? world;
  const peds = new Peds(buildWalkways(town.course, town), town, { rng: seeded(7), max: 12 });
  const cars = new Set(), people = new Set();
  for (let i = 0; i < 1200; i++) {
    traffic.step(dt, 0, [{ x: 0, z: 0 }]);
    peds.step(dt, { players: [{ x: 0, z: 0, onFoot: true }], threats: i === 600 ? [{ x: 0, z: 0 }] : [], vehicles: [] });
    for (const c of traffic.cars) cars.add(Object.keys(c).join());
    for (const p of peds.peds) people.add(Object.keys(p).join());
  }
  assert.ok(traffic.cars.length && peds.peds.length);
  assert.equal(cars.size, 1);
  assert.equal(people.size, 1);
});

test('the quick hypot is Math.hypot to the last bit, at any size and for what is not a number', () => {
  const rng = seeded(8), odd = [0, -0, 1, -3, 1e-320, 1e-160, 1e160, 1.7e308, Infinity, -Infinity, NaN, undefined];
  const some = [() => 400 * (rng() - .5), () => Math.sin(9 * rng()), () => 10 ** (300 * (rng() - .5)), () => odd[Math.floor(odd.length * rng())]];
  const pick = () => some[Math.floor(4 * rng())]();
  for (let i = 0; i < 200000; i++) {
    const x = pick(), y = pick(), z = pick();
    if (!Object.is(hypot(x, y), Math.hypot(x, y))) assert.fail(`hypot(${x}, ${y})`);
    if (!Object.is(hypot3(x, y, z), Math.hypot(x, y, z))) assert.fail(`hypot3(${x}, ${y}, ${z})`);
  }
});

test('the engine still knows the shape of a car made long after loading', () => {
  // A child process, because asking the engine what it remembers needs two of its switches.
  const code = `const { newVehicle } = await import(${JSON.stringify(new URL('../../public/golf/js/vehicle.js', import.meta.url).href)});
    gc(); gc();
    const [a, b] = [1, 2].map((id) => newVehicle('car', [id, 0], 0, { id }));
    b.lat = .3; b.health = 99.5; b.y = 200.5;
    console.log(%HaveSameMap(a, b));`;
  const out = execFileSync(process.execPath, ['--expose-gc', '--allow-natives-syntax', '--import', new URL('./three-register.mjs', import.meta.url).href,
    '--input-type=module', '-e', code], { encoding: 'utf8' });
  assert.equal(out.trim(), 'true');
});
