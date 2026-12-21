import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLanes, Traffic } from '../../public/golf/js/traffic.js';
import { temperOf } from '../../public/golf/js/traffic-drivers.js';
import { seeded } from './drive-helpers.mjs';

const road = (over) => ({
  id: 1, name: 'Main', kind: 'tertiary', lanes: 2, width: 7.5, speed: 13.4, oneway: false, turnLane: false, ...over,
});
// A straight two-way street; the northbound lane (toward -z) has its centre at x = +1.75.
const STREET = buildLanes([road({ pts: [[0, 400], [0, -400]], a: -1, b: -1 })], [], { minX: -100, maxX: 100, minZ: -400, maxZ: 400 });
const NORTH = STREET.find((l) => l.dir === 1);
const DT = 1 / 30;
const idOf = (name, from = 1) => { let id = from; while (temperOf(id).name !== name) id++; return id; };

/**
 * A normal driver going north at 12 m/s meets a player's car coming south at 15 m/s, `x` across the road.
 * Returns what the driver did before the player passed (or would have hit).
 */
function meet(x, { south = true } = {}) {
  const id = idOf('normal', 300);
  const t = new Traffic(STREET, { rng: seeded(3), maxCars: 0, drivers: true });
  assert.ok(t.applySnapshot([[id, 'car', NORTH.id, 200, 12, 0x335577, NORTH.id, -1, 1, 0]], 0));
  const car = t.cars[0];
  const player = { x, z: car.z - 90, heading: south ? Math.PI : 0, speed: south ? 15 : 14, width: 1.9, r: 2.4 };
  let horns = 0, longHorn = false, maxShift = 0, minSpeed = car.speed;
  for (let i = 0; i < 5 * 30; i++) {
    if (player.z > car.z + 3 && south) break; // passed by
    player.z += (south ? 1 : -1) * player.speed * DT;
    t.setObstacles([player]);
    t.step(DT, 0, [{ x: player.x, z: player.z, heading: player.heading }]);
    for (const e of t.drainEvents()) if (e.type === 'horn') { horns++; longHorn ||= !e.brief; }
    maxShift = Math.max(maxShift, car._shift);
    minSpeed = Math.min(minSpeed, car.speed);
  }
  return { horns, longHorn, maxShift, minSpeed, car, t };
}

test('a driver with a car coming head on in its lane blows the horn, brakes hard and swerves for the kerb', () => {
  const r = meet(1.75);
  assert.ok(r.horns >= 1 && r.longHorn, 'a long blast of the horn');
  assert.ok(r.horns <= 3, `${r.horns} blasts in under three seconds, not one a frame`);
  assert.ok(r.minSpeed < 6, `braked to ${r.minSpeed.toFixed(1)} m/s`);
  assert.ok(r.maxShift > 0.6, `moved ${r.maxShift.toFixed(2)} m toward the kerb`);
  assert.ok(r.maxShift <= 1.6 + 1e-9, 'stays by the road edge');
  // Back in its lane and on its way once the danger has passed.
  for (let i = 0; i < 8 * 30; i++) { r.t.setObstacles([]); r.t.step(DT); }
  assert.equal(r.car._shift, 0);
  assert.ok(r.car.speed > 8);
});

test('oncoming traffic in its own lane, or a car going the same way, draws no reaction', () => {
  const r = meet(-1.75);
  assert.equal(r.horns, 0);
  assert.equal(r.maxShift, 0);
  assert.ok(r.minSpeed > 11, `kept up ${r.minSpeed.toFixed(1)} m/s`);
  // A car ahead going the same way at a similar speed is not a threat.
  const same = meet(1.75, { south: false });
  assert.equal(same.horns, 0);
  assert.equal(same.maxShift, 0);
});
