import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { GeoBuffer } from '../../public/golf/js/houses.js';
import { buildWalkways, Peds, pedestrianMover } from '../../public/golf/js/peds.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { buildLanes, Traffic } from '../../public/golf/js/traffic.js';
import { loadWorld } from '../../public/golf/js/world.js';
import { NORTH_WASHINGTON } from '../../public/golf/js/washington-crossings.js';

test('all six Washington crossings connect to walkways and have two clear, paved curb ramps', async () => {
  const root = new URL('../../public/golf/data2/', import.meta.url);
  const city = await loadWorld(root.href, null, async url => new Response(await readFile(new URL(url))), GREEN_HILLS, DOWNTOWN);
  const paths = buildWalkways(city.course, city);
  const crowd = new Peds(paths, city, { rng: () => 0.25 });
  const crossings = crowd._ww.filter(w => w.marking);
  assert.equal(crossings.length, 6);
  for (const { marking, links } of crossings) {
    assert.ok(links.every(ends => ends.some(link => !crowd._ww[link >> 1].crossing)), `Sidewalks link at ${marking.z}`);
    const centerX = (marking.west + marking.east) / 2;
    for (const path of paths.filter(w => w.kind === 'footpath')) {
      for (let i = 1; i < path.pts.length; i++) {
        const [a, b] = path.pts.slice(i - 1, i + 1);
        if (centerX < Math.min(a[0], b[0]) || centerX > Math.max(a[0], b[0]) || a[0] === b[0]) continue;
        const z = a[1] + (b[1] - a[1]) * (centerX - a[0]) / (b[0] - a[0]);
        assert.ok(Math.abs(z - marking.z) >= 2.6, `No ungated path across the marked crossing at ${marking.z}`);
      }
    }
  }
  const items = planStreets(city, () => 'city').get('city');
  const ramps = crossings.flatMap(({ marking }) => {
    const pair = items.filter(item => item.type === 'crosswalk-ramp' && item.edge[1] === marking.z);
    assert.deepEqual(pair.map(ramp => ramp.edge[0]).sort((a, b) => a - b), [marking.west, marking.east]);
    return pair;
  });
  assert.equal(ramps.length, 12);
  for (const { edge, sidewalk } of ramps) {
    assert.ok([SURFACE.PATH, SURFACE.ROAD].includes(city.surfaceAt(...edge)));
    assert.equal(city.surfaceAt(...sidewalk), SURFACE.PATH);
    assert.equal(city.buildingAt(...sidewalk), null);
  }
  const geometry = new GeoBuffer();
  buildStreetItems(geometry, city, ramps);
  assert.ok(geometry.triangles > 300 && geometry.pos.every(Number.isFinite));
  const websterLights = items.filter(it => it.type === 'light' && it.x >= 123 && it.x <= 175 && it.z >= 1615 && it.z <= 1674);
  assert.ok(websterLights.length >= 3, 'keep both approaches lit');
  assert.ok(websterLights.every(({ x, z }) => city.surfaceAt(x, z) !== SURFACE.ROAD && !city.buildingAt(x, z)));
});

const marking = { west: -4, east: 4, z: 0, halfWidth: 0.95, path: [[-6, 0], [-4, 0], [4, 0], [6, 0]] };
const fixture = [
  { kind: 'footpath', pts: [[-12, 0], [-6, 0]] },
  { kind: 'crossing', pts: marking.path, marking },
  { kind: 'footpath', pts: [[6, 0], [12, 0]] },
];

test('a waiting walker gets both approach lanes to yield and keeps the gap on the entry ramp', () => {
  const crowd = new Peds(fixture, null, { rng: () => 0.25 });
  crowd.applySnapshot([[1, -6.15, 0, Math.PI / 2, 0, [0, 0, 0, 0], 0, 5.85, 1, 7, 0]]);
  const person = crowd.peds[0];
  const road = { id: NORTH_WASHINGTON, name: 'North Washington', kind: 'primary', lanes: 2, width: 8,
    speed: 13, pts: [[0, 60], [0, -60]], a: -1, b: -1 };
  const lanes = buildLanes([road], [], { minX: -20, maxX: 20, minZ: -60, maxZ: 60 });
  const traffic = new Traffic(lanes, { rng: () => 0.25, maxCars: 0 });
  assert.ok(traffic.applySnapshot(lanes.map(lane => [lane.id + 1, 'car', lane.id, 33, 11, 0x443355, lane.id, -1, 1, 0])));
  let request = false, ramp = false, stopped = false;
  for (let i = 0; i < 320 && person.x <= marking.east; i++) {
    const obstructions = [];
    crowd.appendCrossingObstacles(obstructions);
    if (person.state === 'stand' && obstructions.length) request = true;
    if (person._w === 1 && person.x < marking.west) {
      assert.ok(obstructions.length, 'the approach remains held during ramp entry');
      ramp = true;
    }
    traffic.setObstacles(obstructions);
    traffic.step(0.05);
    crowd.step(0.05, { vehicles: traffic.cars.map(car => pedestrianMover(car)) });
    if (person.x >= marking.west && person.x <= marking.east) {
      for (const car of traffic.cars) assert.ok(Math.abs(car.z) > car.length / 2 + marking.halfWidth);
      if (traffic.cars.every(car => car.speed < 0.3)) stopped = true;
    }
  }
  assert.ok(request && ramp && stopped);
  assert.ok(person.x > marking.east);
});

test('a stationary car on the paint delays a new crossing request until it moves off the crossing', () => {
  const crowd = new Peds(fixture, null, { rng: () => 0.25 });
  crowd.applySnapshot([[1, -6.15, 0, Math.PI / 2, 0, [0, 0, 0, 0], 0, 5.85, 1, 7, 0]]);
  const stoppedCar = { x: 1.75, z: 1.4, heading: Math.PI, speed: 0, r: 2.2, width: 1.8 };
  for (let i = 0; i < 60; i++) crowd.step(0.05, { vehicles: [stoppedCar] });
  const parked = [];
  crowd.appendCrossingObstacles(parked);
  assert.deepEqual(parked, []);
  assert.equal(crowd.peds[0].state, 'stand');
  const arriving = { ...stoppedCar, z: -18, speed: 8 };
  crowd.step(0.05, { vehicles: [arriving] });
  const requested = [];
  crowd.appendCrossingObstacles(requested);
  assert.ok(requested.length);
});

test('walkers wait for approaching traffic, then cross without an idle stop in the road', () => {
  const crowd = new Peds(fixture, null, { rng: () => 0.25 });
  crowd.applySnapshot([[1, -6.15, 0, Math.PI / 2, 0, [0, 0, 0, 0], 0, 5.85, 1, 1.5, 0]]);
  const person = crowd.peds[0];
  const approaching = { x: 1.75, z: -14, heading: Math.PI, speed: 10, r: 2.2 };
  for (let i = 0; i < 12; i++) crowd.step(0.1, { vehicles: [approaching] });
  assert.equal(person.state, 'stand');
  assert.ok(person.x < marking.west);
  const occupied = [];
  crowd.appendCrossingObstacles(occupied);
  assert.equal(occupied.length, 0, 'waiting at the kerb leaves the road open');

  const sideStreet = { x: 1.75, z: -8, heading: Math.PI / 2, speed: 10, r: 2.2 };
  for (let i = 0; i < 180 && person.x < marking.east + 0.4; i++) {
    crowd.step(0.1, { vehicles: [sideStreet] });
    if (person.x >= marking.west && person.x <= marking.east) assert.equal(person.state, 'walk');
  }
  assert.ok(person.x > marking.east, 'parallel traffic leaves a usable crossing');
});

test('an occupied crosswalk stops traffic in both directions and releases it when clear', () => {
  const crowd = new Peds(fixture, null, { rng: () => 0.25 });
  crowd.applySnapshot([[1, -2, 0.3, Math.PI / 2, 0, [0, 0, 0, 0], 1, 4, 1, 5, 0]]);
  const road = { id: NORTH_WASHINGTON, name: 'North Washington', kind: 'primary', lanes: 2, width: 8,
    speed: 13, pts: [[0, 60], [0, -60]], a: -1, b: -1 };
  const lanes = buildLanes([road], [], { minX: -20, maxX: 20, minZ: -60, maxZ: 60 });
  const traffic = new Traffic(lanes, { rng: () => 0.25, maxCars: 2, roadHeight: (_x, _z, roadId) => roadId === NORTH_WASHINGTON ? 220 : 228 });
  assert.equal(traffic.applySnapshot(lanes.map(lane => [lane.id + 1, 'car', lane.id, 25, 9, 0x443355, lane.id, -1, 1, 0])), true);
  const occupied = [];
  crowd.appendCrossingObstacles(occupied);
  assert.ok(traffic.cars.every(car => car.y === 220));
  traffic.setObstacles(occupied.map(obstacle => ({ ...obstacle, y: 228 })));
  assert.ok(traffic.cars.every(car => traffic._obstacleAhead(car, 45) == null), 'the other road level stays clear');
  traffic.setObstacles(occupied.map(obstacle => ({ ...obstacle, y: 220 })));
  for (let i = 0; i < 130; i++) traffic.step(0.1);
  assert.equal(traffic.cars.length, 2);
  for (const car of traffic.cars) {
    assert.ok(car.z * lanes[car.lane].dir > 3 && Math.abs(car.z) < 9);
    assert.ok(car.speed < 0.2);
  }
  crowd.peds[0].x = 6.5;
  const clear = [];
  crowd.appendCrossingObstacles(clear);
  assert.equal(clear.length, 0);
  traffic.setObstacles(clear);
  for (let i = 0; i < 50; i++) traffic.step(0.1);
  for (const car of traffic.cars) assert.ok(car.z * lanes[car.lane].dir < -4 && car.speed > 3);
});
