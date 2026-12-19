import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CityAtlas } from '../../public/golf/js/city-atlas.js';
import { clusterPlayerPins } from '../../public/golf/js/city-map-view.js';
import { CityNavigation, distanceText, drivingInstruction } from '../../public/golf/js/city-navigation.js';
import { layoutMapMarks } from '../../public/golf/js/roam-map.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { loadWorld } from '../../public/golf/js/world.js';
const road = (a, b, pts, oneway = false) => ({ a, b, pts, oneway });

test('overlapping city pins keep each player selectable through one marker', () => {
  const pins = [
    { id: 'p2', x: 150, y: 65 },
    { id: 'p3', x: 150, y: 65 },
    { id: 'p4', x: 163, y: 83 },
    { id: 'p5', x: 175, y: 95 },
  ];
  assert.deepEqual(clusterPlayerPins(pins), [
    { x: 150, y: 65, ids: ['p2', 'p3', 'p4'] },
    { x: 175, y: 95, ids: ['p5'] },
  ]);
  assert.deepEqual(pins[2], { id: 'p4', x: 163, y: 83 });
});

test('the city GPS joins fractional segments and reports separate street and walking legs', () => {
  const nav = new CityNavigation([
    road(0, 1, [
      [0, 0],
      [50, 0],
      [100, 0],
    ]),
  ]);
  const journey = nav.between([45, 4], [72, -3]);
  assert.deepEqual(journey.street, [
    [45, 0],
    [50, 0],
    [72, 0],
  ]);
  assert.deepEqual(journey.route, [[45, 4], ...journey.street, [72, -3]]);
  assert.equal(journey.distance, 34);
  assert.deepEqual(nav.between([72, 0], [45, 0]).street, [
    [72, 0],
    [50, 0],
    [45, 0],
  ]);
  assert.equal(distanceText(1381), '1.4 km');
});
test('a one-way street can require a full block loop between points on the same segment', () => {
  const nav = new CityNavigation([
    road(
      0,
      1,
      [
        [0, 0],
        [100, 0],
      ],
      true
    ),
    road(1, 2, [
      [100, 0],
      [100, 20],
    ]),
    road(2, 3, [
      [100, 20],
      [0, 20],
    ]),
    road(3, 0, [
      [0, 20],
      [0, 0],
    ]),
  ]);
  assert.ok(Math.abs(nav.between([20, 0], [80, 0]).distance - 60) < 1e-8);
  const back = nav.between([80, 0], [20, 0]);
  assert.equal(back.distance, 180);
  assert.deepEqual(back.street, [
    [80, 0],
    [100, 0],
    [100, 20],
    [0, 20],
    [0, 0],
    [20, 0],
  ]);
});
test('overlapping coordinates on different road levels stay separate and a disconnected graph has no route', () => {
  const nav = new CityNavigation([
    road(0, 1, [
      [0, 0],
      [25, 0],
      [50, 0],
    ]),
    road(2, 3, [
      [25, -10],
      [25, 0],
      [25, 10],
    ]),
  ]);
  assert.equal(nav.between([5, 0], [25, 8]), null);
  assert.equal(new CityNavigation().between([0, 0], [1, 1]), null);
});
test('route caching follows movement, destination changes and repeated geometry vertices', () => {
  const nav = new CityNavigation([
    road(0, 1, [
      [0, 0],
      [0, 0],
      [100, 0],
      [100, 0],
    ]),
    road(1, 2, [
      [100, 0],
      [100, 100],
    ]),
  ]);
  const original = nav.directions(2, 0, [100, 80]);
  assert.equal(original.distance, 178);
  assert.equal(nav.directions(11, 0, [100, 80]), original);
  assert.equal(nav.directions(24, 0, [100, 80]).distance, 156);
  assert.ok(Math.abs(nav.directions(24, 0, [40, 0]).distance - 16) < 1e-8);
});
test('live Chillicothe roads route from the clubhouse to activity venues in both directions', () => {
  const course = JSON.parse(
    readFileSync(new URL('../../public/golf/data2/course.json', import.meta.url))
  );
  const nav = new CityNavigation(course.roads);
  for (const name of [
    'The Fast Lane',
    'Grand River YMCA',
    'Chillicothe Job Center',
    'Chillicothe Country Club',
    'Hy-Vee',
  ]) {
    const site = course.places.find((p) => p.name === name);
    for (const [from, to] of [
      [site.pos, course.spawn.pos],
      [course.spawn.pos, site.pos],
    ]) {
      const path = nav.between(from, to);
      assert.ok(path?.street.length >= 2, name);
      assert.ok(path.distance >= Math.hypot(from[0] - to[0], from[1] - to[1]) - 0.01);
      assert.deepEqual(path.route[0], from);
      assert.deepEqual(path.route.at(-1), to);
    }
  }
});

test('the driving cue counts down to a named turn and recovers after a driver misses it', () => {
  const nav = new CityNavigation([
    { ...road(0, 1, [[0, 60], [0, 0]]), name: 'Country Club Drive' },
    { ...road(1, 2, [[0, 0], [0, -70]]), name: 'Country Club Drive' },
    { ...road(1, 3, [[0, 0], [80, 0]]), name: 'Fairway Street' },
  ]);
  const finish = [68, 0];
  const trip = nav.directions(1, 24, finish, true);
  const junction = { street: 'Fairway Street', pos: [0, 0], heading: Math.PI / 2 };
  assert.deepEqual(drivingInstruction(trip, 1, 24, 0), { ...junction, kind: 'right', distance: 24 });
  assert.equal(nav.directions(1, 15, finish, true), trip);
  assert.deepEqual(drivingInstruction(trip, 1, 15, 0), { ...junction, kind: 'right', distance: 15 });
  assert.equal(drivingInstruction(trip, 5, 1, Math.PI / 2), null, 'the driver completed the turn');
  const nearTurn = nav.directions(1, 2, finish, true);
  assert.equal(nav.directions(1, -10, finish), nearTurn, 'the ordinary map still reuses its cached route');
  const missed = nav.directions(1, -10, finish, true);
  assert.notEqual(missed, nearTurn, 'leaving the route can invalidate the driving cache early');
  assert.deepEqual(drivingInstruction(missed, 1, -10, 0), { kind: 'around' });
  assert.deepEqual(drivingInstruction(missed, 1, -7, Math.PI), { ...junction, kind: 'left', distance: 7 });
});

test('a turn stays on the intersection or yields to the driver, compass and destination', () => {
  const turn = { kind: 'turn', pos: [0, 0], heading: Math.PI / 2, priority: 1.5 };
  const marks = (distance, yaw = 0, others = []) =>
    layoutMapMarks([turn, ...others], 0, distance, yaw, 84, .5).result;
  assert.deepEqual(marks(80)[0].spot, [84, 44]);
  assert.deepEqual(marks(80, Math.PI / 2)[0].spot, [44, 84]);
  assert.deepEqual(marks(25), [], 'under the car');
  assert.deepEqual(marks(142), [], 'under the compass');
  assert.deepEqual(marks(200, Math.PI / 2), [], 'outside the map');
  const end = { kind: 'job', pos: [5, 0], priority: 2 };
  assert.deepEqual(marks(80, 0, [end]).map(m => m.kind), ['job']);
});

test('a curve that stays on the same road gives no intersection cue', () => {
  const nav = new CityNavigation([
    { ...road(0, 1, [[-40, 0], [0, 0]]), name: 'Brennan Street' },
    { ...road(1, 2, [[0, 0], [0, 100]]), name: 'Brennan Street' },
  ]);
  const trip = nav.between([-20, 0], [0, 70]);
  assert.equal(drivingInstruction(trip, -20, 0, Math.PI / 2), null);
});

test('driving between two unnamed Chillicothe streets still gives a turn cue', () => {
  const course = JSON.parse(readFileSync(new URL('../../public/golf/data2/course.json', import.meta.url)));
  const navigation = new CityNavigation(course.roads);
  const start = [69.8, 376.5], junction = [83.8, 382.2], destination = [88.1, 363.6];
  const trip = navigation.between(start, destination);
  const dx = junction[0] - start[0], dz = junction[1] - start[1];
  const instruction = drivingInstruction(trip, ...start, Math.atan2(dx, -dz));
  assert.equal(instruction?.kind, 'left');
  assert.equal(instruction.street, '');
  assert.ok(Math.abs(instruction.distance - Math.hypot(dx, dz)) < 0.001);
});

test('unnamed pieces of the same surveyed road give no turn cue when the road bends', () => {
  const nav = new CityNavigation([
    { ...road(0, 1, [[-30, 0], [0, 0]]), id: 71 },
    { ...road(1, 2, [[0, 0], [0, 60]]), id: 71 },
  ]);
  const trip = nav.between([-20, 0], [0, 50]);
  assert.equal(drivingInstruction(trip, -20, 0, Math.PI / 2), null);
});

test('the Green Hills map route reaches the parking side of the clubhouse', async () => {
  const root = new URL('../../public/golf/data2/', import.meta.url);
  const disk = async (url) => new Response(readFileSync(new URL(url)));
  const world = await loadWorld(root.href, null, disk, GREEN_HILLS, DOWNTOWN);
  const atlas = new CityAtlas({ doors: {}, r: { course: world.course } });
  const { pos } = atlas.place('greenHills');
  const route = atlas.directions(...world.course.spawn.pos, pos);
  assert.deepEqual(route?.route.at(-1), pos);
  const [x, z] = route.street.at(-1);
  const dx = pos[0] - x;
  const dz = pos[1] - z;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) * 2));
  for (let i = 0; i <= steps; i++) {
    const point = [x + dx * i / steps, z + dz * i / steps];
    assert.ok(world.inBounds(...point));
    assert.equal(world.buildingAt(...point), null);
    assert.equal(world.waterAt(...point), null);
  }
  assert.ok(Math.hypot(dx, dz) < 5, 'the destination is beside the public driveway');
});

test('Casey’s and Park Center arrivals stay on reachable forecourts', async () => {
  const root = new URL('../../public/golf/data2/', import.meta.url);
  const disk = async url => new Response(readFileSync(new URL(url)));
  const world = await loadWorld(root.href, null, disk, GREEN_HILLS, DOWNTOWN);
  const nav = new CityNavigation(world.course.roads);
  assert.equal(world.buildingAt(218.7, -851.7), null);
  assert.equal(world.buildingAt(218.7, -851.7, true)?.kind, 'carport');
  assert.equal(world.streetSurfaceAt(218.7, -851.7), SURFACE.PATH);
  assert.equal(world.streetSurfaceAt(204, -866), SURFACE.PATH);
  assert.equal(world.streetSurfaceAt(405, 314), SURFACE.PATH);
  for (const genre of ['pizza market', 'shopping center']) {
    const { door: [x, z] } = world.course.buildings.find(b => b.venue === genre);
    const trip = nav.between(world.course.spawn.pos, [x, z]);
    assert.ok(trip);
    const [sx, sz] = trip.street.at(-1);
    const steps = Math.max(1, Math.ceil(Math.hypot(x - sx, z - sz) * 2));
    for (let i = 0; i <= steps; i++) {
      const point = [sx + (x - sx) * i / steps, sz + (z - sz) * i / steps];
      assert.equal(world.buildingAt(...point), null, genre);
      assert.equal(world.waterAt(...point), null, genre);
    }
  }
});
