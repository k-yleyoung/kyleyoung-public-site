import assert from 'node:assert/strict';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { Peds, pedestrianAnimation, pedestrianMover } from '../../public/golf/js/peds.js';
import { buildLanes, Traffic } from '../../public/golf/js/traffic.js';

const look = [0, 0, 0, 0];
const sidewalk = [{ kind: 'sidewalk', pts: [[4.2, -35], [4.2, 35]] }];
const worldFor = ({ wall = Infinity } = {}) => ({
  inBounds: () => true,
  heightAt: () => 240,
  surfaceAt: (x) => x >= wall ? SURFACE.BUILDING : x < 3.6 ? SURFACE.ROAD : SURFACE.ROUGH,
  buildingAt: (x) => x >= wall ? {} : null,
});
const car = (overrides = {}) => pedestrianMover({
  kind: 'car', x: 3.95, y: 240, z: 23, heading: 0, speed: 14, width: 1.85, length: 4.6, ...overrides,
});
const tick = (peds, vehicles, count) => {
  for (let i = 0; i < count; i++) peds.step(0.1, { vehicles });
};
function walker(world = worldFor()) {
  const crowd = new Peds(sidewalk, world, { rng: () => 0.25 });
  crowd.applySnapshot([[1, 4.2, 0, 0, 0, look, 0, 35, -1, 10, 0]]);
  return [crowd, crowd.peds[0]];
}

test('a driver approaching the sidewalk produces an early step back, a watch, and a return to the same route', () => {
  const [crowd, ped] = walker();
  const approaching = car();
  const previous = ped.z;
  tick(crowd, [approaching], 3);
  assert.equal(pedestrianAnimation(ped), 'sidestep');
  assert.ok(ped.x > 4.65 && ped.z === previous, 'the step leads away from the bumper before it reaches the old 8 m warning range');
  tick(crowd, [approaching], 10);
  assert.equal(pedestrianAnimation(ped), 'watch-traffic');
  assert.ok(ped.x >= 5.8);
  assert.ok(Math.abs(ped.heading) > Math.PI * 0.75, 'faces the car while paused');
  const before = [ped.x, ped.z];
  tick(crowd, [], 35);
  assert.equal(pedestrianAnimation(ped), 'walk');
  assert.ok(ped.z < before[1] - 1, 'walks on in the original direction');
  assert.ok(ped.x < before[0] - 0.15, 'returns smoothly to the sidewalk');
});

test('a reversing bumper counts, while another lane, a departing car, and traffic above do not', () => {
  const [reverse, retreating] = walker();
  tick(reverse, [car({ z: 8, speed: -5.5, heading: Math.PI })], 2);
  assert.equal(pedestrianAnimation(retreating), 'sidestep');
  for (const vehicle of [
    car({ x: 1.75, z: 10 }),
    car({ z: 8, speed: 6, heading: Math.PI }),
    car({ z: 9, y: 246 }),
    car({ z: 9, kind: 'heli', y: 241, landed: false }),
  ]) {
    const [crowd, person] = walker();
    tick(crowd, [vehicle], 3);
    assert.equal(pedestrianAnimation(person), 'walk');
    assert.ok(person.z < 0, 'keeps walking past ordinary traffic');
  }
});

test('a close stationary horn makes a person watch without stepping into the road or through a wall', () => {
  const [crowd, ped] = walker(worldFor({ wall: 4.95 }));
  crowd.warnOfHorn(car({ x: 4.2, z: 8, speed: 0 }));
  tick(crowd, [], 7);
  assert.equal(pedestrianAnimation(ped), 'watch-traffic');
  assert.ok(ped.x > 4.5 && ped.x < 4.95);
  assert.equal(ped.z, 0);
  assert.ok(Math.abs(ped.heading) > 2);
});

const mark = { west: -4, east: 4, z: 0, halfWidth: 0.95, path: [[-6, 0], [6, 0]] };
const crossing = [
  { kind: 'footpath', pts: [[-14, 0], [-6, 0]] },
  { kind: 'crossing', pts: mark.path, marking: mark },
  { kind: 'footpath', pts: [[6, 0], [14, 0]] },
];
const crossingWorld = {
  inBounds: () => true, heightAt: () => 240,
  surfaceAt: x => Math.abs(x) < 4 ? SURFACE.ROAD : SURFACE.PATH,
};

test('a stopped vehicle occupying an unmarked crossing holds people at the curb until it moves away', () => {
  const walkways = [crossing[0], { kind: 'crossing', pts: mark.path }, crossing[2]];
  const crowd = new Peds(walkways, crossingWorld, { rng: () => 0.25 });
  crowd.applySnapshot([[2, -6.1, 0, Math.PI / 2, 0, look, 0, 7.9, 1, 10, 0]]);
  const stopped = car({ x: -1, z: 1.8, speed: 0 });
  tick(crowd, [stopped], 15);
  assert.equal(pedestrianAnimation(crowd.peds[0]), 'watch-traffic');
  assert.ok(crowd.peds[0].x < -5.9);
  tick(crowd, [{ ...stopped, z: 7 }], 40);
  assert.ok(crowd.peds[0].x > -4);
});

test('fresh pedestrians use sidewalks and pace retries in an area without a safe spawn', () => {
  const pts = [[-5, 111], [5, 111]], players = [{ x: 0, z: 0 }];
  const world = { ...crossingWorld, surfaceAt: () => SURFACE.PATH };
  const coveredByPavement = { ...world, streetSurfaceAt: () => SURFACE.ROAD };
  const sidewalk = new Peds([{ kind: 'sidewalk', pts }], world, { rng: () => 0.5, max: 1 });
  sidewalk.step(0.2, { players });
  assert.equal(sidewalk.peds.length, 1);
  assert.ok(Math.hypot(sidewalk.peds[0].x, sidewalk.peds[0].z) > 60);
  for (const [kind, surface] of [['crossing', world], ['sidewalk', coveredByPavement]]) {
    const crowd = new Peds([{ kind, pts }], surface, { rng: () => 0.5, max: 1 });
    const spawn = crowd._trySpawn.bind(crowd);
    let attempts = 0;
    crowd._trySpawn = () => { attempts++; return spawn(); };
    for (let i = 0; i < 100; i++) crowd.step(0.1, { players });
    assert.equal(crowd.peds.length, 0, kind);
    assert.ok(attempts <= 190, `${kind}: ${attempts} attempts in 10 s`);
  }
});

test('a conflict after entering a crossing sends a walker to the nearer curb without stopping in a lane', () => {
  const crowd = new Peds(crossing, crossingWorld, { rng: () => 0.25 });
  crowd.applySnapshot([[1, -2.5, 0, Math.PI / 2, 0, look, 1, 3.5, 1, 6, 0]]);
  const ped = crowd.peds[0];
  const threat = car({ x: -2.45, z: 11, speed: 9 });
  tick(crowd, [threat], 3);
  assert.equal(pedestrianAnimation(ped), 'run');
  const held = [];
  crowd.appendCrossingObstacles(held);
  assert.ok(held.length, 'traffic yields until the pedestrian leaves the lanes');
  for (let i = 0; i < 22 && ped.x >= -4; i++) {
    tick(crowd, [threat], 1);
    assert.equal(ped.state, 'walk');
  }
  assert.ok(ped.x < -4, 'gets to the west curb rather than crossing another lane');
  const clear = [];
  crowd.appendCrossingObstacles(clear);
  assert.equal(clear.length, 0);
});

test('ambient traffic gives a lane to someone already on an unmarked crossing', () => {
  const unmarked = [crossing[0], { kind: 'crossing', pts: mark.path }, crossing[2]];
  const crowd = new Peds(unmarked, crossingWorld, { rng: () => 0.25 });
  const road = { id: 1, kind: 'residential', lanes: 2, width: 8, speed: 11, pts: [[0, -40], [0, 40]], a: -1, b: -1 };
  const lanes = buildLanes([road], [], { minX: -20, maxX: 20, minZ: -40, maxZ: 40 });
  const traffic = new Traffic(lanes, { rng: () => 0.25, maxCars: 2, roadHeight: () => 240 });
  assert.ok(traffic.applySnapshot(lanes.map(l => [l.id + 1, 'car', l.id, 28, 7, 0x443355, l.id, -1, 1, 0])));
  const [occupied, next] = traffic.cars;
  crowd.applySnapshot([[1, occupied.x, 0, Math.PI / 2, 0, look, 1, occupied.x + 6, 1, 8, 0]]);
  const obstacles = [];
  crowd.appendCrossingObstacles(obstacles);
  assert.equal(obstacles.length, 1);
  traffic.setObstacles(obstacles);
  assert.notEqual(traffic._obstacleAhead(occupied, 25), null);
  assert.equal(traffic._obstacleAhead(next, 25), null, 'the other lane is still clear');
  crowd.peds[0].x = 4.1;
  const clear = [];
  crowd.appendCrossingObstacles(clear);
  assert.deepEqual(clear, []);
});

test('the existing snapshot retains the hold position and crossing wait across a handoff', () => {
  const [host, original] = walker();
  tick(host, [car()], 14);
  const [newHost] = walker();
  const snapshot = host.snapshot();
  assert.equal(snapshot[0].length, 11, 'keeps the existing wire row');
  newHost.applySnapshot(snapshot);
  const stand = newHost.peds[0];
  assert.equal(pedestrianAnimation(stand), 'watch-traffic');
  tick(newHost, [], 3);
  assert.equal(stand.x, Math.round(original.x * 100) / 100, 'the receiver holds the measured refuge');
  assert.equal(stand.z, 0);

  const waitingCrowd = new Peds(crossing, crossingWorld, { rng: () => 0.25 });
  waitingCrowd.applySnapshot([[2, -6.1, 0, Math.PI / 2, 0, look, 0, 7.9, 1, 10, 0]]);
  const approaching = car({ x: 1, z: 13, speed: 9 });
  tick(waitingCrowd, [approaching], 8);
  const next = new Peds(crossing, crossingWorld, { rng: () => 0.25 });
  next.applySnapshot(waitingCrowd.snapshot());
  assert.equal(pedestrianAnimation(next.peds[0]), 'watch-traffic');
  tick(next, [], 40);
  assert.ok(next.peds[0].x > -4, 'takes the still-queued crossing when the road clears');
});
