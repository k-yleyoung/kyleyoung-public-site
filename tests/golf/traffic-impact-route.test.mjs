import test from 'node:test';
import assert from 'node:assert/strict';
import { Traffic } from '../../public/golf/js/traffic.js';

function slide(car, neighbors, onStep) {
  Object.assign(car, { x: 0, z: 0, heading: 0, speed: 6, health: 90,
    _body: {}, _slideAt: 0, _slideReact: 1, _restFor: 0 });
  const traffic = new Traffic([], { maxCars: 0, drivers: true, physics: {
    world: {}, newVehicle: () => ({}),
    vehicleStep(body, input, world, h, { others }) {
      assert.equal(body.health, 90);
      onStep(others);
      body.x += 1;
      body.health -= 5;
    },
  } });
  traffic.cars.push(car, ...neighbors);
  traffic._slideStep(car, 1 / 60, .01, 0);
  assert.equal(car.x, 1);
  assert.equal(car.health, 85);
}

for (const [route, car] of [['no route', {}], ['an empty route', { _route: [] }]]) {
  test(`a sliding car with ${route} keeps nearby bodies in physics and marks routed neighbors`, () => {
    const loose = { x: 1, z: 0, speed: 3 };
    const empty = { x: 2, z: 0, speed: 4, _route: [] };
    const lane = { lane: 0, exitDirty: false };
    const turn = { lane: -1, bit: 4, moves: { dirty: 1 } };
    const routed = { x: 3, z: 0, _route: [lane, turn] };
    slide(car, [loose, empty, routed], others => {
      assert.deepEqual(others, [loose, empty, routed]);
      assert.equal(lane.exitDirty, true);
      assert.equal(turn.moves.dirty, 5);
      for (const other of others) other.speed = 0;
    });
    assert.equal(loose.speed, 0);
    assert.equal(empty.speed, 0);
  });
}

test('slides mark current and upcoming turns but skip routes of cars parked aside or out of range', () => {
  const moves = { dirty: 1n };
  const turn = bit => ({ lane: -1, bit, moves, exitDirty: false });
  const lane = { lane: 0, exitDirty: false };
  const current = turn(1n << 35n);
  const nextLane = { lane: 1, exitDirty: false };
  const near = { x: 0, z: 2, _route: [current, nextLane] };
  const aside = { x: 3, z: 0, _aside: true, _route: [{ lane: 2, exitDirty: false }, turn(4n)] };
  const far = { x: 0, z: 16, _route: [{ lane: 3, exitDirty: false }, turn(8n)] };
  slide({ _route: [lane, turn(2n)] }, [near, aside, far], others => {
    assert.deepEqual(others, [near, aside]);
    assert.equal(lane.exitDirty, true);
    assert.equal(moves.dirty, 1n | 2n | current.bit);
    assert.equal(current.exitDirty, false);
    assert.equal(nextLane.exitDirty, false);
    assert.equal(aside._route[0].exitDirty, false);
    assert.equal(far._route[0].exitDirty, false);
  });
});
