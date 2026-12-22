// Drivers going round what stands in their lane (a wreck, a car left at a light, cars parked at the kerb), and merging.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLanes, Traffic } from '../../public/golf/js/traffic.js';
import { bodiesOverlap } from '../../public/golf/js/parked-streets.js';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { seeded } from './drive-helpers.mjs';

const road = (over) => ({ id: 1, name: 'Main', kind: 'residential', lanes: 2, width: 7.5, speed: 11, oneway: false, turnLane: false, a: -1, b: -1, ...over });
const box = (r) => ({ minX: -r, maxX: r, minZ: -r, maxZ: r });
const STREET = buildLanes([road({ pts: [[0, 200], [0, -200]] })], [], box(200));
const CROSS = buildLanes([
  road({ pts: [[0, 0], [0, -150]], a: 0 }), road({ pts: [[0, 150], [0, 0]], b: 0 }),
  road({ id: 2, name: 'Cross', pts: [[0, 0], [150, 0]], a: 0 }), road({ id: 2, name: 'Cross', pts: [[-150, 0], [0, 0]], b: 0 }),
], [[0, 0]], box(150));
const DT = 1 / 30;

const town = (lanes, opts) => new Traffic(lanes, { rng: seeded(5), maxCars: 0, drivers: true, ...opts });
const put = (t, lane, s, speed = 9) => t._newCar(t.lanes[lane.id], s, speed);
/** A car body on a lane, `s` metres along and `off` metres right of its centre, as roam.js hands it to drivers. */
function body(t, lane, s, off = 0, more = {}) {
  const [ax, az] = lane.pts[0], [bx, bz] = lane.pts.at(-1), l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l;
  return { x: ax + dx * s - dz * off, z: az + dz * s + dx * off, heading: Math.atan2(dx, -dz), kind: 'car', speed: 0,
    width: VEHICLES.car.width, length: VEHICLES.car.length, r: VEHICLES.car.length / 2, ...more };
}
const beyond = (o, c) => (c.x - o.x) * Math.sin(o.heading) - (c.z - o.z) * Math.cos(o.heading);
/** Steps until every car is past `o` or time is up; no car may touch `o` or another car. Returns how many got past. */
function drive(t, o, cars, seconds) {
  const past = new Set();
  for (let i = 0; i < seconds / DT && past.size < cars.length; i++) {
    t.step(DT);
    for (const c of t.cars) {
      assert.ok(!bodiesOverlap(c, o, 0), `car ${c.id} touches it after ${(i * DT).toFixed(1)} s`);
      for (const d of t.cars) if (d.id > c.id) assert.ok(!bodiesOverlap(c, d, 0), `cars ${c.id} and ${d.id} touch after ${(i * DT).toFixed(1)} s`);
    }
    for (const c of cars) if (beyond(o, c) > 6) past.add(c);
  }
  return past.size;
}

test('drivers held up by a wreck go round it one after another, giving way to oncoming cars', () => {
  const t = town(STREET), [north, south] = [1, -1].map((dir) => STREET.find((l) => l.dir === dir));
  const wreck = body(t, north, 150);
  t.setObstacles([wreck]);
  const cars = [100, 85, 70].map((s) => put(t, north, s));
  for (const s of [20, 60, 100, 140]) put(t, south, s);
  assert.equal(drive(t, wreck, cars, 90), 3);
});

test('drivers wait for a person standing in the lane', () => {
  const t = town(STREET), north = STREET.find((l) => l.dir === 1), person = { ...body(t, north, 150), width: undefined, r: 0.6 };
  t.setObstacles([{ x: person.x, z: person.z, r: 0.6 }]);
  const car = put(t, north, 100);
  for (let i = 0; i < 40 / DT; i++) t.step(DT);
  assert.ok(beyond(person, car) < -2 && car.speed < 0.2, `${beyond(person, car).toFixed(1)} m`);
});

test('near a signal drivers go round a car left empty, on green, but queue behind one with somebody in it', () => {
  const lane = CROSS.find((l) => l.to === 0 && l.pts[0][1] > 100), length = Math.abs(lane.pts.at(-1)[1] - lane.pts[0][1]);
  for (const empty of [true, false]) {
    const t = town(CROSS, { signals: [{ x: 0.5, z: -0.5 }] }), car = body(t, lane, length - 11, 0, { empty });
    t.setObstacles([car]);
    const cars = [70, 55].map((s) => put(t, lane, s));
    let was = null;
    const step = t.step.bind(t);
    t.step = (dt) => { // nobody enters the junction on red
      step(dt);
      if (cars[0].via && !was) assert.notEqual(t.signalLampAt(lane.segment, lane.dir), 'red');
      was = cars[0].via;
    };
    assert.equal(drive(t, car, cars, 150), empty ? 2 : 0, empty ? 'left empty' : 'occupied');
  }
});

test('drivers ease round cars parked at the kerb and ignore one that has been driven away', () => {
  const north = STREET.find((l) => l.dir === 1), t = town(STREET), parked = body(t, north, 150, 1.05);
  const live = { x: parked.x, z: parked.z };
  t.setKerbCars([{ ...parked, car: live }]);
  const car = put(t, north, 90);
  let left = 0;
  const step = t.step.bind(t);
  t.step = (dt) => { step(dt); left = Math.min(left, car._shift); };
  assert.equal(drive(t, parked, [car], 30), 1);
  assert.ok(left < -0.3, `moved over ${left.toFixed(2)} m`);
  live.x += 30;
  const next = put(t, north, 90);
  left = 0;
  for (let i = 0; i < 12 / DT; i++) { t.step(DT); left = Math.min(left, next._shift); }
  assert.ok(beyond(parked, next) > 6 && next._shift > -0.05);
});

test('cars from an on-ramp and on the highway take turns without touching', () => {
  const lanes = buildLanes([
    road({ kind: 'trunk', oneway: true, width: 7.4, speed: 24, pts: [[-400, 0], [0, 0]], b: 0 }),
    road({ kind: 'trunk', oneway: true, width: 7.4, speed: 24, pts: [[0, 0], [400, 0]], a: 0 }),
    road({ id: 2, kind: 'trunk_link', lanes: 1, oneway: true, width: 4, speed: 16, pts: [[-300, 90], [-120, 14], [-60, 4], [0, 0]], b: 0 }),
  ], [[0, 0]], box(400));
  const t = town(lanes), ramp = lanes.find((l) => l.kind === 'trunk_link'), near = lanes.filter((l) => l.kind === 'trunk' && l.to === 0).sort((a, b) => b.index - a.index)[0];
  assert.ok(t._paths[ramp.id].merge, 'the ramp merges');
  const cars = [];
  for (const s of [40, 90, 140, 190]) cars.push(put(t, near, s, 20));
  for (const s of [20, 60, 100, 140]) cars.push(put(t, ramp, s, 13));
  const over = new Set();
  for (let i = 0; i < 60 / DT; i++) {
    t.step(DT);
    for (const c of t.cars) {
      if (c.x > 40) over.add(c.id);
      for (const d of t.cars) if (d.id > c.id) assert.ok(!bodiesOverlap(c, d, 0), `cars ${c.id} and ${d.id} touch at ${c.x.toFixed(0)},${c.z.toFixed(0)}`);
    }
  }
  assert.equal(over.size, cars.length);
});
