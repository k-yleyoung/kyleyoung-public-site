import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLanes, Traffic } from '../../public/golf/js/traffic.js';
import { temperOf } from '../../public/golf/js/traffic-drivers.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';
import { seeded } from './drive-helpers.mjs';

// Hard-hit traffic cars leave their lane and slide on vehicle.js, through breakable obstacles from the destruction
// view (setBreakables), then pull back in or wait for a tow. Police get the same obstacles through `breakables`.

const road = (over) => ({
  id: 1, name: 'Main', kind: 'tertiary', lanes: 2, width: 7.5, speed: 13.4, oneway: false, turnLane: false, ...over,
});
// A straight two-way street; lane 0 runs north (toward -z) with its centre at x = +1.75. Right of it is +x.
const STREET = buildLanes([road({ pts: [[0, 400], [0, -400]], a: -1, b: -1 })], [], { minX: -100, maxX: 100, minZ: -400, maxZ: 400 });
const NORTH = STREET.find((l) => l.dir === 1);
const WORLD = makeWorld({ paint: () => SURFACE.ROAD });
const PHYSICS = { world: WORLD, newVehicle, vehicleStep };
const DT = 1 / 30;
const ME = [{ id: 'me', x: -8, z: 0 }];
const idOf = (name, from = 1) => { let id = from; while (temperOf(id).name !== name) id++; return id; };

/** One car northbound at z = 0 doing 12 m/s, knocked sideways (lat m/s, + right) and spun (rad/s). */
function knocked({ lat, spin = 0, physics = PHYSICS, drivers = true, temper = 'normal', players = ME } = {}) {
  const id = idOf(temper);
  const t = new Traffic(STREET, { rng: seeded(3), maxCars: 0, drivers, physics });
  assert.ok(t.applySnapshot([[id, 'car', NORTH.id, 400, 12, 0x335577, NORTH.id, -1, 1, 0]], 0));
  t.step(DT, 0, players);
  const car = t.cars[0];
  car.lat = lat;
  car.crashYaw = spin;
  return { t, car };
}

/** A fence along x = `x` beside the lane; it gives way (`breaks`) or holds. Records every onImpact call. */
function fence(x, breaks) {
  const fixtures = [{ id: 'fence', x1: x, z1: 10, x2: x, z2: -80, r: 0.1, material: 'timber' }];
  const calls = [];
  const near = { fixtures, openings: [], onImpact: (e) => {
    calls.push(e);
    if (!breaks) return null;
    fixtures.length = 0; // down: off the list, as the destruction view does
    return { broke: true, mass: 20, energy: e.energy * 0.2, radius: 2 };
  } };
  return { near, calls, provider: () => near };
}

test('slides: a T-boned car leaves its lane on the tyre model, brakes after reacting, and stops off the road', () => {
  const { t, car } = knocked({ lat: 5, spin: 1.3 });
  t.step(DT, 0, ME);
  assert.equal(car.sliding, true, 'sent sliding');
  assert.equal(car.braking, false, 'no brakes before the driver reacts');
  const events = [];
  let brakeAt = null, maxX = -Infinity, lastZ = car.z;
  for (let i = 0; i < 30 * 20; i++) {
    t.step(DT, 0, ME);
    for (const e of t.drainEvents()) events.push(e.type);
    if (car.sliding && car.braking && brakeAt === null) brakeAt = t.time;
    maxX = Math.max(maxX, car.x);
    assert.ok(Number.isFinite(car.x) && Number.isFinite(car.z) && Number.isFinite(car.heading));
    lastZ = car.z;
  }
  assert.ok(brakeAt > 0.9 && brakeAt < 1.8, `brakes after a perception-reaction time: ${brakeAt}`);
  assert.ok(maxX > 6, `slid well off the lane: x ${maxX.toFixed(2)}`);
  assert.ok(lastZ < -5 && lastZ > -40, `carried on up the road while sliding: z ${lastZ.toFixed(1)}`);
  assert.equal(car.sliding, false);
  assert.equal(car.stranded, true, 'too far off and turned to pull back in');
  assert.ok(events.includes('skid') && events.includes('crash') && events.includes('driver-out'), events.join());
  assert.equal(car.incident?.plan, 'disabled');
  assert.ok(t.walkers.length === 1, 'the driver is out beside it');
});

test('slides: fences and poles from setBreakables give way, or hold the car when they are strong', () => {
  const weak = fence(4, true);
  const a = knocked({ lat: 5, spin: 1.3 });
  a.t.setBreakables(weak.provider);
  for (let i = 0; i < 30 * 15; i++) a.t.step(DT, 0, ME);
  assert.ok(weak.calls.length >= 1, 'the fence was struck');
  const e = weak.calls[0];
  assert.equal(e.kind, 'fixture');
  assert.equal(e.id, 'fence');
  assert.equal(e.vehicleKind, 'car');
  assert.ok(e.speed > 2 && e.energy > 1000, `closing ${e.speed} m/s, ${e.energy} J`);
  assert.ok(a.car.x > 5, `went through the fence: x ${a.car.x.toFixed(2)}`);
  assert.equal(a.car.stranded, true);

  const strong = fence(4, false);
  const b = knocked({ lat: 5, spin: 1.3 });
  b.t.setBreakables(strong.provider);
  let maxX = -Infinity;
  for (let i = 0; i < 30 * 15; i++) { b.t.step(DT, 0, ME); maxX = Math.max(maxX, b.car.x); }
  assert.ok(strong.calls.length >= 1);
  assert.ok(maxX < 4 - 0.8, `stopped by the fence: centre at most ${maxX.toFixed(2)}`);
});

test('slides: a car that ends beside its lane pulls back in after the incident and drives on smoothly', () => {
  const { t, car } = knocked({ lat: 3.5, spin: 0.8 });
  let slid = false, jump = 0, turn = 0, prev = [car.x, car.z, car.heading];
  for (let i = 0; i < 30 * 30; i++) {
    t.step(DT, 0, ME);
    slid ||= car.sliding;
    const d = Math.hypot(car.x - prev[0], car.z - prev[1]) - Math.abs(car.speed) * DT;
    jump = Math.max(jump, d);
    turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(car.heading - prev[2]), Math.cos(car.heading - prev[2]))));
    prev = [car.x, car.z, car.heading];
  }
  assert.ok(slid);
  assert.equal(car.stranded, false);
  assert.equal(car.sliding, false);
  assert.ok(car.speed > 10, `driving again: ${car.speed.toFixed(1)} m/s`);
  assert.ok(Math.abs(car.x - 1.75) < 0.2, `back on the lane centre: x ${car.x.toFixed(2)}`);
  assert.ok(Math.abs(Math.atan2(Math.sin(car.heading), Math.cos(car.heading))) < 0.03, 'facing up the lane');
  assert.ok(jump < 0.05 && turn < 0.08, `no jump handing back to the lane: ${jump.toFixed(3)} m, ${turn.toFixed(3)} rad`);
});

test('slides: light knocks, far-off crashes, drivers off and missing physics keep the car a lane follower', () => {
  const light = knocked({ lat: 1.5 });
  for (let i = 0; i < 30 * 3; i++) light.t.step(DT, 0, ME);
  assert.equal(light.car.sliding, false);
  assert.ok(Math.abs(light.car.x - 1.75) < 0.05, 'recoiled back into its lane');

  const far = knocked({ lat: 5, spin: 1.3, players: [{ id: 'me', x: -500, z: 0 }] });
  far.t.step(DT, 0, [{ id: 'me', x: -500, z: 0 }]);
  assert.equal(far.car.sliding, false, 'nobody near to see it: the cheap lane recoil');

  const off = knocked({ lat: 5, spin: 1.3, drivers: false });
  off.t.step(DT, 0, ME);
  assert.ok(!off.car.sliding);

  const none = knocked({ lat: 5, spin: 1.3, physics: null });
  none.t.step(DT, 0, ME);
  assert.ok(!none.car.sliding);
});

test('slides: at most four at once, and a stranded car is towed once nobody is near', () => {
  const t = new Traffic(STREET, { rng: seeded(4), maxCars: 0, drivers: true, physics: PHYSICS });
  const rows = [];
  for (let k = 0; k < 6; k++) rows.push([idOf('normal', 1 + k * 40), 'car', NORTH.id, 300 + k * 30, 12, 0x335577, NORTH.id, -1, 1, 0]);
  assert.ok(t.applySnapshot(rows, 0));
  const me = [{ id: 'me', x: -8, z: 50 }];
  t.step(DT, 0, me);
  for (const c of t.cars) { c.lat = 5; c.crashYaw = 1.3; }
  t.step(DT, 0, me);
  const sliding = t.cars.filter((c) => c.sliding).length;
  assert.equal(sliding, 4, `${sliding} sliding`);

  const { t: one, car } = knocked({ lat: 5, spin: 1.3 });
  for (let i = 0; i < 30 * 20; i++) one.step(DT, 0, ME);
  assert.equal(car.stranded, true);
  const away = [{ id: 'me', x: -300, z: 300 }];
  let towed = false;
  for (let i = 0; i < 30 * 170 && !towed; i++) {
    one.step(DT, 0, away);
    towed = one.drainEvents().some((e) => e.type === 'towed');
  }
  assert.ok(towed, 'cleared away after the wait');
  assert.equal(one.cars.length, 0);
  assert.equal(one.towed, 1);
});

test('breakables: police and other vehicleStep cars get the obstacles near the local player when moving', () => {
  const t = new Traffic(STREET, { rng: seeded(5), maxCars: 0, drivers: true, physics: PHYSICS });
  const moving = { x: 10, z: 0, speed: 8, lat: 0 };
  const opts = { others: [] };
  assert.equal(t.breakables(moving, opts), opts, 'no provider: untouched');
  assert.equal(opts.fixtures, undefined);
  const wall = fence(4, true);
  t.setBreakables(wall.provider);
  assert.equal(t.breakables(moving, opts), opts, 'no local player yet');
  assert.equal(opts.fixtures, undefined);
  t.step(DT, 0, [{ id: 'me', x: 0, z: 0 }]);
  assert.equal(t.breakables(moving, opts), opts);
  assert.equal(opts.fixtures, wall.near.fixtures);
  assert.equal(opts.onImpact, wall.near.onImpact);
  assert.equal(opts.openings, wall.near.openings);
  assert.deepEqual(t.breakables({ x: 400, z: 0, speed: 8 }, { others: [] }).fixtures, undefined, 'too far from the player');
  assert.equal(t.breakables({ x: 10, z: 0, speed: 0 }, { others: [] }).fixtures, undefined, 'parked: not checked');
  assert.equal(t.breakables(moving, undefined).onImpact, wall.near.onImpact, 'a missing option object is made');

  // A police car driven straight at the fence with vehicleStep goes through it.
  const police = newVehicle('police', [0, 0], Math.PI / 2, { id: 'unit-1' });
  police.speed = 14;
  for (let i = 0; i < 60; i++) vehicleStep(police, { throttle: 0.3 }, WORLD, DT, t.breakables(police, { others: [] }));
  assert.ok(wall.calls.some((e) => e.vehicleId === 'unit-1' && e.vehicleKind === 'police'), 'the police car struck it');
  assert.ok(police.x > 8, `drove through: x ${police.x.toFixed(1)}`);
});
