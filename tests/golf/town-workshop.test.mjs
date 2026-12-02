import test from 'node:test';
import assert from 'node:assert/strict';
import { AroundTheKey } from '../../public/golf/js/town-hoops.js';
import { ROAD_CARS, emptyTown, readTown, townAction } from '../../public/golf/js/town-progress.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';
import { proofFor, tourHomes } from '../../public/golf/js/town-home-tours.js';

test('ten shots cross the descending rim and misses keep their direction at every frame rate', () => {
  for (const dt of [1 / 30, 1 / 165]) {
    const game = new AroundTheKey(),
      spots = [];
    for (let n = 0; n < 10; n++) {
      spots.push(game.spot.name);
      game.aimAt(n % 2 ? 1.2 : 0);
      for (let i = 0; i < 400 && Math.abs(game.power - game.targetPower) > 0.012; i++) game.step(dt);
      game.action();
      assert.equal(game.phase, 'flight');
      const vx = game.vx;
      game.action();
      assert.equal(game.vx, vx);
      while (game.phase === 'flight') game.step(dt);
      assert.equal(game.shots[n], n % 2 === 0);
      if (n % 2) assert.match(game.last, /right/);
    }
    assert.equal(new Set(spots).size, 5);
    assert.equal(game.score, 5);
    const log = [...game.shots];
    game.action();
    game.step(10);
    assert.deepEqual(game.shots, log);
  }
});

test('a YMCA scorecard requires a complete qualifying round at the Y and its own active ticket', () => {
  const t = emptyTown(),
    run = (action) => townAction(t, 100, action);
  run({ type: 'job-start', id: 'hardwood' });
  run({ type: 'job-step', ...t.active });
  const ticket = { ...t.active };
  for (const [venue, score] of [
    ['lanes', 10],
    ['ymca', 2],
    ['ymca', 11],
  ]) {
    run({ type: 'score', id: 'hoops', job: ticket, venue, score });
    assert.equal(t.active.stage, 1);
  }
  assert.equal(run({ type: 'job-step', ...ticket }).status, 'unavailable');
  run({ type: 'score', id: 'hoops', job: { ...ticket, run: 'old' }, venue: 'ymca', score: 8 });
  assert.equal(t.active.stage, 1);
  const round = { type: 'score', id: 'hoops', job: ticket, venue: 'ymca', score: 5 };
  assert.equal(run(round).status, 'advanced');
  run(round);
  assert.equal(t.active.stage, 2);
  const handIn = { type: 'job-step', ...t.active };
  assert.equal(run(handIn).delta, 130);
  assert.equal(run(handIn).delta, 0);
});

test('stored cars retain installed parts, reject stale installs and charge each purchase once', () => {
  const car = { id: 'park:34', kind: 'roadster', colour: 1234, condition: 94 };
  const old = readTown({ bays: [car] });
  assert.equal(old.bays[0].brakes, undefined);
  const install = (type, id = car.id, cash = 125) => townAction(old, cash, { type, slot: 0, id });
  assert.equal(install('brakes', 'park:35').status, 'unavailable');
  assert.equal(install('tires', car.id, 59).status, 'insufficient');
  assert.equal(install('brakes').delta, -50);
  assert.equal(install('brakes').delta, 0);
  assert.equal(install('tires').delta, -60);
  townAction(old, 0, { type: 'store', slot: 0, car });
  const persisted = readTown(JSON.parse(JSON.stringify(old))).bays[0];
  assert.ok(persisted.brakes && persisted.tires);
  assert.equal(persisted.condition, 94);
  assert.equal(readTown({ bays: [{ ...car, brakes: '1', tires: 2 }] }).bays[0].tires, undefined);
});

test('all seven garage car kinds brake sooner and lose less sideways speed to sliding on road tires', () => {
  const road = makeWorld({ paint: () => SURFACE.ROAD }),
    rough = makeWorld({ paint: () => SURFACE.ROUGH });
  for (const kind of ROAD_CARS) {
    function stop(brakes, speed) {
      const car = newVehicle(kind, [0, 0], 0);
      Object.assign(car, { brakes, speed });
      for (let i = 0; i < 600 && car.speed !== 0; i++) vehicleStep(car, { brake: true }, road, 1 / 60);
      assert.equal(car.speed, 0, kind);
      return Math.abs(car.z);
    }
    for (const start of [20, -5])
      assert.ok(stop(true, start) < 0.83 * stop(false, start), kind + ' brakes ' + start);
    function drift(tires, world) {
      const car = newVehicle(kind, [0, 0], 0);
      Object.assign(car, { tires, lat: 6, speed: 12 });
      vehicleStep(car, {}, world, 0.12);
      return Math.abs(car.lat);
    }
    assert.ok(drift(true, road) < drift(false, road), kind + ' paved grip');
    assert.equal(drift(true, rough), drift(false, rough), kind + ' rough grip');
  }
});

test('the realty board offers three distinct game tours and proofs name features in their actual layouts', () => {
  const fakeDoor = (id, form, x, allowed = true) => ({
    x,
    z: 0,
    allowed,
    b: {
      id,
      style: { form },
      kind: 'house',
      poly: [
        [0, 0],
        [14, 0],
        [14, 9],
        [0, 9],
      ],
    },
  });
  const doors = [
    fakeDoor(11, 'ranch', 18),
    fakeDoor(12, 'ranch', 1, false),
    fakeDoor(13, 'ranch', 5),
    fakeDoor(14, 'bungalow', 9),
    fakeDoor(15, 'split-level', 8),
  ];
  const homes = tourHomes(doors, { x: 0, z: 0 }, { safeZoneAt: () => null });
  assert.deepEqual(
    homes.map((h) => h.door.b.id),
    [13, 14, 15]
  );
  const questions = new Set();
  for (let i = 1; i <= 90; i++) {
    const ticket = 'test-' + i,
      q = proofFor(ticket, homes),
      l = homes[q.index].layout;
    questions.add(q.label);
    assert.deepEqual(proofFor(ticket, homes), q);
    const count =
      q.label === 'interior doorways'
        ? l.doors.filter((d) => !d.exit).length
        : q.label === 'bedrooms'
          ? l.rooms.filter((r) => r.name === 'bedroom').length
          : l.rooms.length;
    assert.equal(q.answer, count);
  }
  assert.equal(questions.size, 3);
  assert.deepEqual(tourHomes(doors, { x: 0, z: 0 }, { safeZoneAt: () => true }), []);
});
