import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildLanes, Traffic } from '../../public/golf/js/traffic.js';
import { seeded, realCourse, distToPolyline } from './drive-helpers.mjs';

const road = (over) => ({
  id: 1, name: 'Main', kind: 'tertiary', lanes: 2, width: 7.5, speed: 13.4, oneway: false, turnLane: false, ...over,
});

// A T junction at the origin: Main runs north through it, Side runs east from it to the world edge.
const T_ROADS = [
  road({ id: 1, pts: [[0, 100], [0, 0]], a: -1, b: 0 }),
  road({ id: 1, pts: [[0, 0], [0, -100]], a: 0, b: -1 }),
  road({ id: 2, name: 'Side', kind: 'residential', width: 7, speed: 11.2, pts: [[0, 0], [100, 0]], a: 0, b: -1 }),
];
const T_JUNCTIONS = [[0, 0]];
const BOX = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };

const mean = (pts, k) => pts.reduce((s, p) => s + p[k], 0) / pts.length;

test('host traffic refills both neighborhoods, stays beyond sight lines, and releases distant capacity', () => {
  const lanes = buildLanes([-1100, 1100].map((z, i) =>
    road({ id: i + 1, pts: [[-600, z], [600, z]], a: -1, b: -1 })), [], {
    minX: -600, maxX: 600, minZ: -1200, maxZ: 1200,
  });
  const traffic = new Traffic(lanes, { rng: seeded(33), maxCars: 0, roadHeight: () => 240 });
  traffic.maxCars = 8;
  const south = { x: 0, z: 1100, heading: -Math.PI / 2 }, north = { x: 0, z: -1100, heading: Math.PI / 2 };
  const obstacles = [{ x: -180, z: -1100, y: 240, r: 45 }];
  traffic.setObstacles(obstacles);
  const seen = new Set(), counts = new Map([[north, 0], [south, 0]]);
  for (let i = 0; i < 220; i++) {
    traffic.step(0.05, 0, [south, north]);
    assert.ok(traffic.cars.length <= 8);
    for (const car of traffic.cars) {
      if (seen.has(car.id)) continue;
      seen.add(car.id);
      const focus = car.z > 0 ? south : north;
      counts.set(focus, counts.get(focus) + 1);
      const radius = Math.hypot(car.x - focus.x, car.z - focus.z);
      assert.ok(radius >= 120 && radius <= 290);
      if (car.x * Math.sin(focus.heading) > 0) assert.ok(radius >= 235);
      assert.ok(Math.hypot(car.x - obstacles[0].x, car.z - obstacles[0].z) >= obstacles[0].r + 15);
      assert.ok(car.speed > 0);
    }
  }
  assert.ok(counts.get(north) >= 3 && counts.get(south) >= 3);
  const remaining = traffic.cars.filter(car => car.z < 0).map(car => car.id);
  traffic.step(0.6, 0, [north]);
  assert.ok(traffic.cars.every(car => car.z < 0));
  assert.ok(remaining.every(id => traffic.cars.some(car => car.id === id)), 'keeps cars near the remaining player');
  const handoff = new Traffic(lanes, { rng: seeded(76), maxCars: 0 });
  const snapshot = traffic.snapshot();
  assert.ok(handoff.applySnapshot(snapshot, traffic.time));
  assert.deepEqual(handoff.snapshot(), snapshot);
});

test('buildLanes: a T junction has one lane each way, offset to the right, linked without U-turns', () => {
  const lanes = buildLanes(T_ROADS, T_JUNCTIONS, BOX);
  assert.equal(lanes.length, 6);
  for (const l of lanes) {
    assert.equal(l.id, lanes.indexOf(l));
    assert.ok(l.pts.length >= 2 && l.length > 50, `lane ${l.id} length ${l.length}`);
  }
  const find = (segIdx, dir) => lanes.find((l) => l.pts && l.segment === segIdx && l.dir === dir);
  const north = find(0, 1); // northbound on the south arm
  const south = find(0, -1);
  assert.ok(Math.abs(mean(north.pts, 0) - 1.75) < 0.05, `northbound x ${mean(north.pts, 0)}`);
  assert.ok(Math.abs(mean(south.pts, 0) + 1.75) < 0.05, `southbound x ${mean(south.pts, 0)}`);
  assert.ok(north.pts.at(-1)[1] > 2, 'lanes stop short of the junction to leave room for the turn');
  assert.ok(north.pts[0][1] <= 100 && north.pts[0][1] > 99, 'starts at the edge');
  const east = find(2, 1);
  const west = find(2, -1);
  assert.ok(Math.abs(mean(east.pts, 1) - 1.75) < 0.05, 'eastbound lane is south of the centre line');
  assert.ok(Math.abs(mean(west.pts, 1) + 1.75) < 0.05, 'westbound lane is north of the centre line');
  // Links.
  const ids = (l) => [...l.next].sort((a, b) => a - b);
  assert.deepEqual(ids(north), [find(1, 1).id, east.id].sort((a, b) => a - b));
  assert.deepEqual(ids(west), [find(1, 1).id, south.id].sort((a, b) => a - b));
  assert.deepEqual(ids(find(1, -1)), [south.id, east.id].sort((a, b) => a - b));
  for (const l of lanes) for (const n of l.next) assert.notEqual(lanes[n].segment, l.segment, 'U-turn');
  // Entries and exits are the lanes touching the world edge.
  assert.deepEqual(lanes.filter((l) => l.entry).map((l) => l.id).sort(), [north.id, find(1, -1).id, west.id].sort());
  assert.deepEqual(lanes.filter((l) => l.exit).map((l) => l.id).sort(), [south.id, find(1, 1).id, east.id].sort());
  assert.equal(north.from, -1);
  assert.equal(north.to, 0);
  assert.equal(north.speed, 13.4);
  assert.equal(north.name, 'Main');
});

test('buildLanes: five lanes with a centre turn lane give two each way clear of the turn lane', () => {
  const lanes = buildLanes([road({ kind: 'primary', lanes: 5, turnLane: true, width: 18.6, pts: [[0, 100], [0, -100]], a: -1, b: -1 })], [], BOX);
  const nb = lanes.filter((l) => l.dir === 1).map((l) => mean(l.pts, 0)).sort((a, b) => a - b);
  const sb = lanes.filter((l) => l.dir === -1).map((l) => mean(l.pts, 0)).sort((a, b) => a - b);
  assert.equal(nb.length, 2);
  assert.equal(sb.length, 2);
  assert.ok(Math.abs(nb[0] - 3.5) < 0.05 && Math.abs(nb[1] - 7) < 0.05, `northbound at ${nb}`);
  assert.ok(Math.abs(sb[0] + 7) < 0.05 && Math.abs(sb[1] + 3.5) < 0.05, `southbound at ${sb}`);
  // A narrow service road is one tight lane each way.
  const svc = buildLanes([road({ kind: 'service', lanes: 1, width: 4.5, pts: [[0, 50], [0, -50]], a: -1, b: -1 })], [], BOX);
  assert.equal(svc.length, 2);
  assert.ok(Math.abs(Math.abs(mean(svc[0].pts, 0)) - 1.1) < 0.05);
  assert.ok(!svc[0].entry && !svc[0].exit, 'service roads do not leave the world');
});

test('buildLanes: a one-way pair keeps all lanes in the direction of travel', () => {
  // Northbound carriageway at x = 10, southbound at x = -10, joined at both ends by a two-way road.
  const roads = [
    road({ kind: 'primary', lanes: 2, oneway: true, width: 7.8, pts: [[10, 50], [10, -50]], a: 0, b: 1 }),
    road({ kind: 'primary', lanes: 2, oneway: true, width: 7.8, pts: [[-10, -50], [-10, 50]], a: 2, b: 3 }),
    road({ kind: 'primary', lanes: 4, pts: [[0, 150], [0, 60], [10, 50]], a: -1, b: 0 }),
    road({ kind: 'primary', lanes: 4, pts: [[-10, 50], [0, 60]], a: 3, b: 4 }),
    road({ kind: 'primary', lanes: 4, pts: [[10, -50], [0, -60], [0, -150]], a: 1, b: -1 }),
    road({ kind: 'primary', lanes: 4, pts: [[0, -60], [-10, -50]], a: 5, b: 2 }),
  ];
  const lanes = buildLanes(roads, [[10, 50], [10, -50], [-10, -50], [-10, 50], [0, 60], [0, -60]],
    { minX: -150, maxX: 150, minZ: -150, maxZ: 150 });
  const nb = lanes.filter((l) => l.segment === 0);
  assert.equal(nb.length, 2);
  assert.ok(nb.every((l) => l.dir === 1));
  const xs = nb.map((l) => mean(l.pts, 0)).sort((a, b) => a - b);
  assert.ok(Math.abs(xs[0] - 8.25) < 0.05 && Math.abs(xs[1] - 11.75) < 0.05, `northbound lanes at ${xs}`);
  for (const l of lanes) for (const n of l.next) assert.ok(lanes[n].from === l.to);
  // Every northbound carriageway lane continues somewhere.
  assert.ok(nb.every((l) => l.next.length > 0));
});

test('ambient drivers cruise more cautiously on wet pavement without changing the room clock', () => {
  const bounds = { minX: -50, maxX: 50, minZ: -300, maxZ: 300 };
  const lanes = buildLanes([road({ pts: [[0, 300], [0, -300]], a: -1, b: -1 })], [], bounds);
  const simulate = wetness => {
    const traffic = new Traffic(lanes, { rng: seeded(41), maxCars: 0 });
    const car = traffic._newCar(lanes[0], 42, 7);
    for (let i = 0; i < 250; i++) traffic.step(1 / 30, wetness);
    return { speed: car.speed, z: car.z, time: traffic.time };
  };
  const dry = simulate(0);
  const wet = simulate(1);
  assert.deepEqual(simulate(), dry);
  assert.equal(wet.time, dry.time);
  assert.ok(wet.speed < dry.speed * 0.92 && wet.speed > dry.speed * 0.77);
  assert.ok(Math.abs(wet.z - 258) < Math.abs(dry.z - 258));
});

// ---------- the real roads ----------

const course = await realCourse();
const lanes = buildLanes(course.roads, course.junctions);
const B = course.bounds;
const US65 = 'North Washington Street';

test('real roads: lanes are well formed', () => {
  assert.ok(lanes.length > 200, `${lanes.length} lanes`);
  for (const l of lanes) {
    assert.ok(l.pts.length >= 2);
    for (const [x, z] of l.pts) assert.ok(Number.isFinite(x) && Number.isFinite(z));
    for (const n of l.next) {
      assert.ok(n >= 0 && n < lanes.length);
      assert.equal(lanes[n].from, l.to);
    }
    if (l.to >= 0 && !l.exit) assert.ok(l.next.length > 0, `lane ${l.id} (${l.name}) is a trap`);
  }
  assert.ok(lanes.filter((l) => l.entry && l.name === US65).length === 4, 'US 65 enters at both ends with two lanes each');
  assert.ok(lanes.filter((l) => l.exit && l.name === US65).length === 4);
  assert.ok(!lanes.some((l) => (l.entry || l.exit) && l.kind === 'service'));
});

function checkAll(traffic, maxCars, stats) {
  const cars = traffic.cars;
  assert.ok(cars.length <= maxCars, `${cars.length} cars`);
  assert.ok(cars.length >= maxCars / 2, `only ${cars.length} cars`);
  const byLane = new Map();
  for (const c of cars) {
    assert.ok(Number.isFinite(c.x) && Number.isFinite(c.z) && Number.isFinite(c.heading) && Number.isFinite(c.speed));
    assert.ok(c.x >= B.minX && c.x <= B.maxX && c.z >= B.minZ && c.z <= B.maxZ, `car ${c.id} outside at ${c.x},${c.z}`);
    const lane = lanes[c.lane];
    const line = c.via ? c.via.pts : lane.pts;
    const d = distToPolyline(c.x, c.z, line);
    assert.ok(d <= 0.6, `car ${c.id} is ${d.toFixed(2)} m off its ${c.via ? 'turn' : 'lane'}`);
    if (c.kind === 'truck') assert.equal(lane.kind, 'primary', `truck on ${lane.kind}`);
    if (!byLane.has(c.lane)) byLane.set(c.lane, []);
    byLane.get(c.lane).push(c);
    if (stats) {
      stats.total++;
      if (lane.name === US65) stats.us65++;
      stats.kinds[lane.kind] = (stats.kinds[lane.kind] ?? 0) + 1;
      stats.speeds.push([lane.name, c.speed]);
    }
  }
  for (const group of byLane.values()) {
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const d = Math.hypot(group[i].x - group[j].x, group[i].z - group[j].z);
        assert.ok(d >= 6, `cars ${group[i].id} and ${group[j].id} in lane ${group[i].lane} are ${d.toFixed(2)} m apart`);
      }
    }
  }
}

test('real roads: five minutes of traffic keeps to lanes, spacing and population', () => {
  const maxCars = 30;
  const traffic = new Traffic(lanes, { rng: seeded(3), maxCars });
  const stats = { total: 0, us65: 0, kinds: {}, speeds: [] };
  checkAll(traffic, maxCars, null);
  assert.equal(traffic.cars.length, maxCars, 'spawned spread along the roads at the start');
  const prev = new Map();
  let maxTurn = 0;
  let maxSlip = 0;
  let moved = 0;
  let spawned = 0;
  const seen = new Set();
  for (let i = 0; i < 5 * 60 * 30; i++) {
    traffic.step(1 / 30);
    checkAll(traffic, maxCars, i % 15 === 0 ? stats : null);
    for (const c of traffic.cars) {
      if (!seen.has(c.id)) { seen.add(c.id); spawned++; }
      const p = prev.get(c.id);
      if (p) {
        const dh = Math.abs(Math.atan2(Math.sin(c.heading - p.heading), Math.cos(c.heading - p.heading)));
        maxTurn = Math.max(maxTurn, dh);
        const dist = Math.hypot(c.x - p.x, c.z - p.z);
        assert.ok(dist < 25 / 30 + 1e-6, `car ${c.id} jumped ${dist} m`);
        if (dist > 0.1) {
          moved++;
          const dir = Math.atan2(c.x - p.x, -(c.z - p.z));
          const mid = p.heading + Math.atan2(Math.sin(c.heading - p.heading), Math.cos(c.heading - p.heading)) / 2;
          maxSlip = Math.max(maxSlip, Math.abs(Math.atan2(Math.sin(dir - mid), Math.cos(dir - mid))));
        }
      }
      prev.set(c.id, { x: c.x, z: c.z, heading: c.heading });
    }
  }
  assert.ok(moved > 10000, 'cars move');
  assert.ok(maxTurn < 0.12, `a heading changed by ${maxTurn.toFixed(3)} rad in one frame`);
  // The body follows a chord across its wheelbase, so on tight turns the direction of travel differs from the
  // heading by up to about 0.15 rad, as with a real car; sliding sideways would be far more.
  assert.ok(maxSlip < 0.25, `a car slid ${maxSlip.toFixed(3)} rad sideways`);
  assert.ok(spawned > 40, `traffic flows in and out (${spawned} cars seen)`);
  assert.ok(stats.us65 / stats.total > 0.5, `${((100 * stats.us65) / stats.total).toFixed(0)}% on US 65`);
  // Traffic flows: US 65 moves near its limit and few cars are cleared away for being stuck.
  const us65 = stats.speeds.filter(([name]) => name === US65).map(([, v]) => v);
  const avg = us65.reduce((a, b) => a + b, 0) / us65.length;
  assert.ok(avg > 10, `US 65 averages ${avg.toFixed(1)} m/s`);
  assert.ok(traffic.removedStuck <= 3, `${traffic.removedStuck} cars were removed for being stuck`);
});

test('real roads: a 2 s step is stable', () => {
  const traffic = new Traffic(lanes, { rng: seeded(9), maxCars: 30 });
  for (let i = 0; i < 30; i++) {
    traffic.step(2);
    checkAll(traffic, 30, null);
  }
});

test('real roads: the same seed gives the same traffic', () => {
  const run = () => {
    const t = new Traffic(lanes, { rng: seeded(11), maxCars: 24 });
    for (let i = 0; i < 60 * 30; i++) t.step(1 / 30);
    return t.cars.map((c) => [c.id, c.kind, c.color, c.lane, c.x.toFixed(6), c.z.toFixed(6), c.heading.toFixed(6)]);
  };
  assert.deepEqual(run(), run());
});

test('Traffic: cars are well formed', () => {
  const traffic = new Traffic(lanes, { rng: seeded(5), maxCars: 20 });
  for (const c of traffic.cars) {
    assert.ok(['car', 'suv', 'pickup', 'truck'].includes(c.kind));
    assert.ok(Number.isInteger(c.color) && c.color >= 0 && c.color <= 0xffffff);
    assert.ok(c.length > 3.5 && c.length < 13);
    assert.ok(Number.isInteger(c.id));
  }
});

// ---------- hooks for free roam: taking cars, obstacles, signals, snapshots ----------

const fingerprint = (traffic) => createHash('sha256').update(traffic.cars.map((c) => [c.id, c.kind, c.color, c.lane,
  c.x.toFixed(4), c.z.toFixed(4), c.heading.toFixed(4)].join(',')).join(';')).digest('hex').slice(0, 16);

test('Traffic: empty optional controls do not change a seeded run', () => {
  // Pin the deterministic route and motion result with the current controller and no optional stops.
  const plain = new Traffic(lanes, { rng: seeded(21), maxCars: 30 });
  for (let i = 0; i < 120 * 30; i++) plain.step(1 / 30);
  // 12 Dec 2026: traffic cars take the real size of the road model they are drawn as (vehicle-variants.js), and cars
  // entering at the map edge keep their distance to whatever is ahead along their way. Kind shares and colours follow
  // the car-looks Street View survey (more pickups and SUVs, mostly white, black, silver, grey, red and dark blue).
  // 21 Dec 2026: drivers on blocks longer than their 160 m plan keep planning instead of vanishing at the block's end,
  // a car following another through the same turn keeps its distance along the turn, and waiting at a junction is
  // not a jam. Traffic also draws five more real models of car (hatchback, electric sedan, off-roader, full-size SUV and
  // mid-size pickup), each at its own size; with the earlier models alone the run is still 0fac06f3ec6abd4c.
  assert.equal(fingerprint(plain), '807cb8dede259a0a');
  const hooked = new Traffic(lanes, { rng: seeded(21), maxCars: 30, signals: [], stopSigns: [] });
  hooked.setObstacles([]);
  hooked.snapshot();
  for (let i = 0; i < 120 * 30; i++) hooked.step(1 / 30);
  assert.equal(fingerprint(hooked), fingerprint(plain));
});

test('Traffic: takeCar removes a car for good and the edge entries refill the roads', () => {
  const maxCars = 30;
  const traffic = new Traffic(lanes, { rng: seeded(5), maxCars });
  for (let i = 0; i < 20 * 30; i++) traffic.step(1 / 30);
  const starts = lanes.filter((l) => l.entry).map((l) => l.pts[0]);
  const farFromEdge = (c) => Math.min(...starts.map(([x, z]) => Math.hypot(c.x - x, c.z - z)));
  const victim = traffic.cars.filter((c) => !c.via).sort((a, b) => farFromEdge(b) - farFromEdge(a))[0];
  assert.ok(farFromEdge(victim) > 150);
  const before = { ...victim };
  const taken = traffic.takeCar(victim.id);
  assert.ok(taken);
  for (const k of ['id', 'kind', 'x', 'z', 'heading', 'speed', 'length', 'width', 'lane']) assert.equal(taken[k], before[k], k);
  assert.equal(taken.colour, before.color);
  assert.equal(traffic.cars.length, maxCars - 1);
  assert.ok(!traffic.cars.some((c) => c.id === victim.id));
  assert.equal(traffic.takeCar(victim.id), null);
  assert.equal(traffic.takeCar(-5), null);
  const seen = new Set(traffic.cars.map((c) => c.id));
  let prev = new Map(traffic.cars.map((c) => [c.id, [c.x, c.z]]));
  let refilled = false;
  for (let i = 0; i < 90 * 30; i++) {
    traffic.step(1 / 30);
    checkAll(traffic, maxCars, null);
    for (const c of traffic.cars) {
      assert.notEqual(c.id, victim.id);
      const p = prev.get(c.id);
      if (p) assert.ok(Math.hypot(c.x - p[0], c.z - p[1]) < 25 / 30 + 1e-6, `car ${c.id} jumped`);
      if (!seen.has(c.id)) {
        seen.add(c.id);
        assert.ok(farFromEdge(c) < 30, `car ${c.id} appeared ${farFromEdge(c).toFixed(0)} m from the edge`);
        assert.ok(Math.hypot(c.x - before.x, c.z - before.z) > 150, 'a car popped in where one was taken');
      }
    }
    prev = new Map(traffic.cars.map((c) => [c.id, [c.x, c.z]]));
    if (traffic.cars.length === maxCars) refilled = true;
  }
  assert.ok(refilled, 'the population refills');
});

// A straight two-way street through the box, with entries at both ends.
const STREET = buildLanes([road({ pts: [[0, 100], [0, -100]], a: -1, b: -1 })], [], BOX);

test('Traffic: cars brake for an obstacle in their lane, wait, and go on once it clears', () => {
  const traffic = new Traffic(STREET, { rng: seeded(4), maxCars: 6 });
  const obs = { x: 1.75, z: -10, r: 1 };
  const north = (c) => STREET[c.lane].dir === 1;
  const watched = new Set(traffic.cars.filter((c) => north(c) && c.z - c.length / 2 > obs.z + 20).map((c) => c.id));
  traffic.setObstacles([obs]);
  const speeds = new Map();
  let southPassed = false;
  let waiting = null;
  for (let i = 0; i < 90 * 30; i++) {
    const before = new Set(traffic.cars.map((c) => c.id));
    traffic.step(1 / 30);
    for (const c of traffic.cars) {
      if (!before.has(c.id) && north(c)) watched.add(c.id);
      if (watched.has(c.id)) {
        assert.ok(c.z - c.length / 2 >= obs.z + obs.r - 1e-6, `car ${c.id} front at ${c.z - c.length / 2}`);
        const v0 = speeds.get(c.id);
        if (v0 != null) assert.ok(v0 - c.speed <= 8 / 30 + 1e-6, `car ${c.id} braked from ${v0} to ${c.speed} in a frame`);
        if (c.speed < 0.05 && c.z - c.length / 2 - obs.z < 6) waiting = c.id;
      }
      if (!north(c) && c.z > obs.z + 5) southPassed = true;
      speeds.set(c.id, c.speed);
    }
  }
  assert.ok(waiting != null, 'a car waits at the obstacle');
  assert.ok(southPassed, 'the other lane is not blocked');
  assert.equal(traffic.removedStuck, 0, 'waiting cars are not cleared away as stuck');
  traffic.setObstacles([]);
  for (let i = 0; i < 20 * 30 && traffic.cars.find((c) => c.id === waiting)?.z > obs.z - 5; i++) traffic.step(1 / 30);
  const car = traffic.cars.find((c) => c.id === waiting);
  assert.ok(!car || car.z < obs.z - 5, 'the waiting car goes on');
});

test('Traffic: a parallel parked pickup leaves the adjacent lane open and a crosswise pickup blocks both', () => {
  const lanes = buildLanes([road({ kind: 'primary', oneway: true, width: 7.8, pts: [[0, 100], [0, -100]], a: -1, b: -1 })], [], BOX);
  const traffic = new Traffic(lanes, { rng: seeded(44), maxCars: 0, roadHeight: () => 220 });
  const row = (id, lane, station, speed) => [id, 'car', lane, station, speed, 0x333399, lane, -1, 1, 0];
  assert.ok(traffic.applySnapshot([row(1, lanes[1].id, 76, 0)], 0));
  const { x, z, heading } = traffic.cars[0];
  const parked = { x, z, y: 220, heading, r: 2.85, width: 2 };
  assert.ok(traffic.applySnapshot(lanes.map((lane, i) => row(i + 2, lane.id, 30, 10)), 0));
  const [clear, held] = traffic.cars;
  traffic.setObstacles([parked]);
  assert.equal(traffic._obstacleAhead(clear, 55), null);
  assert.ok(traffic._obstacleAhead(held, 55) > 35);
  traffic.setObstacles([{ ...parked, heading: heading + Math.PI / 2 }]);
  assert.ok(traffic._obstacleAhead(clear, 55) > 35);
  assert.ok(traffic._obstacleAhead(held, 55) > 35);
  traffic.setObstacles([parked]);
  for (let i = 0; i < 90; i++) traffic.step(0.1);
  assert.ok(clear.z < parked.z - 45 && clear.speed > 10);
  assert.ok(held.z > parked.z + 5 && held.speed < 0.3);
});

test('Traffic: highway cars keep their road elevation and pass beneath an obstacle on the deck', () => {
  const highway = buildLanes([
    road({ kind: 'trunk', pts: [[0, 100], [0, -100]], a: -1, b: -1 }),
  ], [], BOX);
  assert.ok(highway.every(lane => lane.entry && lane.exit), 'traffic can enter and leave the highway');
  const options = { rng: () => 0.25, maxCars: 1, roadHeight: () => 10 };
  const lower = new Traffic(highway, options);
  const sameLevel = new Traffic(highway, options);
  const [underDeck] = lower.cars;
  const [blocked] = sameLevel.cars;
  assert.equal(highway[underDeck.lane].dir, 1);
  const obstacle = { x: underDeck.x, z: underDeck.z - 30, r: 1 };
  lower.setObstacles([{ ...obstacle, y: 15 }]);
  sameLevel.setObstacles([{ ...obstacle, y: 10 }]);
  for (let i = 0; i < 240; i++) {
    lower.step(1 / 30);
    sameLevel.step(1 / 30);
  }
  assert.ok(underDeck.z < obstacle.z - 5, 'lower traffic passes under the deck');
  assert.ok(blocked.z > obstacle.z, 'traffic stops for an obstacle on its own level');
  assert.equal(lower.takeCar(underDeck.id)?.y, 10, 'entering a traffic car preserves its deck height');
});

// A crossroads of two streets, each running to the edge on both sides.
const CROSS = buildLanes([
  road({ id: 1, name: 'NS', pts: [[0, 0], [0, -100]], a: 0, b: -1 }),
  road({ id: 1, name: 'NS', pts: [[0, 100], [0, 0]], a: -1, b: 0 }),
  road({ id: 2, name: 'EW', pts: [[0, 0], [100, 0]], a: 0, b: -1 }),
  road({ id: 2, name: 'EW', pts: [[-100, 0], [0, 0]], a: -1, b: 0 }),
], [[0, 0]], BOX);

const SIGNED_LANE = CROSS.find(l => l.name === 'EW' && l.to === 0 && l.dir === 1);
const SIGNED_STOPS = [{ segment: SIGNED_LANE.segment, dir: SIGNED_LANE.dir, junction: 0, x: -11, z: 4.75 }];

function straightCrossing(traffic, approach) {
  const exit = traffic.lanes.find(l => l.name === approach.name && l.dir === approach.dir && l.from === approach.to);
  return traffic._links.get(approach.id * 100000 + exit.id);
}

function onApproach(traffic, id, turn, station, speed, held = false) {
  return [id, 'car', turn.fromLane, station, speed, 0x1f3a6e, turn.fromLane, -1, 1, Number(held), traffic._ref(turn), turn.toLane];
}

test('Traffic: an approach slows progressively, holds the brake at a stop sign, then pulls away', () => {
  const options = { rng: seeded(5), maxCars: 0, stopSigns: SIGNED_STOPS };
  const traffic = new Traffic(CROSS, options);
  const turn = straightCrossing(traffic, SIGNED_LANE);
  const station = traffic._stopAt[SIGNED_LANE.id];
  assert.ok(traffic.applySnapshot([onApproach(traffic, 41, turn, station - 43, 11.5)], 0));
  const car = traffic.cars[0];
  const limit = station - car.length / 2 - 0.35;
  let peakDeceleration = 0;
  let firstBrakingDistance = null;
  let resting = 0;
  let stoppedSnapshot;
  const dt = 1 / 30;
  for (let step = 0; step < 20 * 30 && !car.via; step++) {
    const previous = car.speed;
    traffic.step(dt);
    const deceleration = (previous - car.speed) / dt;
    if (deceleration > 0.55 && firstBrakingDistance === null) {
      firstBrakingDistance = limit - car._s;
      assert.equal(car.braking, true);
    }
    if (!stoppedSnapshot) assert.ok(car._s <= limit + 1e-6, 'the bumper stays short of the sign until the stop');
    if (car.speed === 0 && !car.via) {
      assert.ok(limit - car._s >= 0 && limit - car._s <= 0.25);
      assert.equal(car.braking, true);
      stoppedSnapshot ??= { time: traffic.time, cars: traffic.snapshot() };
      resting += dt;
    }
    peakDeceleration = Math.max(peakDeceleration, deceleration);
  }
  assert.ok(firstBrakingDistance > 20, `began braking ${firstBrakingDistance} m from the stop`);
  assert.ok(peakDeceleration <= 3.5, `peak deceleration was ${peakDeceleration} m/s²`);
  assert.ok(resting >= 0.75, `waited ${resting} s at the sign`);
  assert.equal(car.via?.from, SIGNED_LANE.id);
  assert.equal(car.braking, false);

  // A new host can resume that stationary car using the existing snapshot format.
  const resumed = new Traffic(CROSS, options);
  assert.ok(resumed.applySnapshot(stoppedSnapshot.cars, stoppedSnapshot.time));
  assert.deepEqual(resumed.snapshot(), stoppedSnapshot.cars);
  assert.equal(resumed.cars[0].braking, true);
  for (let i = 0; i < 8 * 30; i++) resumed.step(dt);
  assert.ok(resumed.cars[0] && resumed.cars[0].lane !== SIGNED_LANE.id && resumed.cars[0].speed > 2);
});

test('Traffic: a stopped driver yields to the crossing approach and then clears the sign once', () => {
  const traffic = new Traffic(CROSS, { rng: seeded(8), maxCars: 0, stopSigns: SIGNED_STOPS });
  const turn = straightCrossing(traffic, SIGNED_LANE);
  const priority = turn.conflicts.find(path => CROSS[path.fromLane].name === 'NS' &&
    CROSS[path.toLane].name === 'NS');
  const station = traffic._stopAt[SIGNED_LANE.id];
  const main = traffic._paths[priority.fromLane];
  assert.ok(traffic.applySnapshot([
    onApproach(traffic, 71, turn, station - 2.7, 0),
    onApproach(traffic, 72, priority, main.length - 13, 6),
  ], 0));
  const [stopped, crossing] = traffic.cars;
  let busy = 0;
  let launched = false;
  for (let i = 0; i < 12 * 30 && !stopped.via; i++) {
    traffic.step(1 / 30);
    const onCrossing = crossing._route[0] === priority;
    if (onCrossing) {
      busy++;
      assert.equal(stopped.speed, 0);
      assert.equal(stopped.braking, true);
    }
    if (stopped.speed > 0.15) launched = true;
    if (launched) assert.ok(stopped.speed > 0.1, 'did not restart the sign pause');
  }
  assert.ok(busy > 15, 'priority car occupied the conflict area');
  assert.ok(launched, 'traffic moved after the conflict cleared');
  assert.equal(stopped.via?.from, SIGNED_LANE.id);
});

test('Traffic: an active signal supersedes a stop sign on the same approach', () => {
  const signals = [{ junction: 0, x: 0, z: 0 }];
  const traffic = new Traffic(CROSS, { rng: seeded(8), maxCars: 0, signals, stopSigns: SIGNED_STOPS });
  const turn = straightCrossing(traffic, SIGNED_LANE);
  const lane = traffic._paths[SIGNED_LANE.id];
  const green = traffic.signalAt(SIGNED_LANE.id) === 'green' ? 0 : 23;
  assert.equal(traffic._stopAt[SIGNED_LANE.id], null);
  assert.ok(traffic.applySnapshot([onApproach(traffic, 85, turn, lane.length - 30, 11)], green));
  assert.equal(traffic.signalAt(SIGNED_LANE.id), 'green');
  const car = traffic.cars[0];
  for (let i = 0; i < 8 * 30 && !car.via; i++) {
    traffic.step(1 / 30);
    assert.ok(car.speed > 1, 'green traffic does not wait for the roadside stop');
  }
  assert.equal(car.via?.from, SIGNED_LANE.id);
});

function signalApproach({ at, room, speed, held }) {
  const options = { signals: [{ junction: 0, x: 0, z: 0 }], rng: seeded(31), maxCars: 0 };
  const traffic = new Traffic(CROSS, options);
  const turn = straightCrossing(traffic, SIGNED_LANE);
  const lane = traffic._paths[SIGNED_LANE.id];
  const greenStart = traffic.signalAt(SIGNED_LANE.id) === 'green' ? 0 : 23;
  const line = lane.length - 2.3 - 1;
  const entry = onApproach(traffic, 91, turn, line - room, speed, held);
  assert.ok(traffic.applySnapshot([entry], greenStart + at));
  return { traffic, car: traffic.cars[0], turn, line, options, greenStart };
}

test('Traffic: a reserved approach brakes smoothly for early amber, with more room on wet pavement', () => {
  function approach(wetness) {
    const { traffic, car, line, turn } = signalApproach({ at: 20.1, room: 41, speed: 11, held: true });
    const dt = 1 / 30;
    let firstBrake = null;
    let hardest = 0;
    assert.equal(traffic.signalLampAt(SIGNED_LANE.segment, SIGNED_LANE.dir), 'amber');
    assert.equal(traffic.signalAt(SIGNED_LANE.id), 'red');
    for (let i = 0; i < 11 * 30; i++) {
      const old = car.speed;
      traffic.step(dt, wetness);
      const deceleration = (old - car.speed) / dt;
      if (deceleration > 0.55 && firstBrake === null) firstBrake = line - car._s;
      hardest = Math.max(hardest, deceleration);
      assert.equal(car.via, null);
      assert.ok(car._s <= line + 0.00001, 'the front stays before its stopping point');
      assert.equal(turn.holders.has(car), false, 'the stopped driver releases the conflicting turn');
    }
    assert.ok(car.speed < 0.07 && line - car._s < 0.3);
    assert.equal(car.braking, true);
    assert.ok(firstBrake > 21 && hardest < 3.4, JSON.stringify({ firstBrake, hardest }));
    return firstBrake;
  }
  const dry = approach(0);
  const wet = approach(1);
  assert.ok(wet > dry + 3, 'wet pavement starts braking farther back');
});

test('Traffic: a late amber reservation clears through the all-red interval and survives a host snapshot', () => {
  const { traffic, car, turn, options, greenStart } = signalApproach({ at: 21.35, room: 10.4, speed: 11, held: true });
  const dt = 1 / 30;
  while (traffic.time < greenStart + 22.16) traffic.step(dt, 0.6);
  assert.equal(traffic.signalLampAt(SIGNED_LANE.segment, SIGNED_LANE.dir), 'red');
  assert.equal(car.via, null);
  assert.equal(turn.holders.has(car), true, 'the green reservation persists during the clearance');

  const resumed = new Traffic(CROSS, options);
  assert.ok(resumed.applySnapshot(JSON.parse(JSON.stringify(traffic.snapshot())), traffic.time));
  const restored = resumed.cars[0];
  assert.equal(resumed.snapshot()[0][9], 1);
  for (let i = 0; i < 24; i++) {
    traffic.step(dt, 0.6);
    resumed.step(dt, 0.6);
    assert.deepEqual(resumed.snapshot(), traffic.snapshot());
    if (car.via) break;
  }
  assert.equal(car.via?.from, SIGNED_LANE.id);
  assert.equal(restored.via?.from, SIGNED_LANE.id);
  assert.ok(traffic.time < greenStart + 23 && car.speed > 8);
});

test('Traffic: an uncommitted approach stops at late amber or red', () => {
  for (const at of [21.4, 23.1]) {
    const { traffic, car, turn, line } = signalApproach({ at, room: 5.8, speed: 10, held: false });
    for (let i = 0; i < 5 * 30; i++) {
      traffic.step(1 / 30);
      assert.equal(car.via, null);
      assert.equal(turn.holders.has(car), false);
      assert.ok(car._s <= line + 0.00001);
    }
    assert.ok(car.speed < 0.07 && line - car._s < 0.3);
    assert.equal(car.braking, true);
    assert.equal(traffic.snapshot()[0][9], 0);
  }
});

test('Traffic: a late amber reservation is released if its driver comes to a stop before entering', () => {
  const { traffic, car, turn, line } = signalApproach({ at: 21.35, room: 10.4, speed: 11, held: true });
  const [x, z] = traffic._along(car, 4);
  traffic.setObstacles([{ x, z, r: 1.2 }]);
  traffic.step(0.15, 0.7);
  assert.equal(car.speed, 0);
  assert.equal(turn.holders.has(car), false);
  assert.equal(traffic.snapshot()[0][9], 0);
  traffic.setObstacles([]);
  for (let i = 0; i < 7 * 30; i++) {
    traffic.step(1 / 30, 0.7);
    assert.equal(car.via, null);
    assert.ok(car._s <= line + 0.00001);
  }
});

test('Traffic: signals alternate the approaches on a fixed cycle and cars stop on red', () => {
  const traffic = new Traffic(CROSS, { rng: seeded(8), maxCars: 16, signals: [{ x: 0.5, z: -0.5 }] });
  const into = CROSS.filter((l) => l.to === 0);
  assert.equal(into.length, 4);
  const axis = (l) => (Math.abs(l.pts.at(-1)[0] - l.pts[0][0]) > Math.abs(l.pts.at(-1)[1] - l.pts[0][1]) ? 'EW' : 'NS');
  for (const l of into) assert.ok(['green', 'red'].includes(traffic.signalAt(l.id)));
  for (const l of CROSS.filter((m) => m.to !== 0)) assert.equal(traffic.signalAt(l.id), null);
  const lastLit = new Map(into.map((l) => [l.id, 0])); // green or amber
  const greenTime = { NS: 0, EW: 0 };
  const crossed = { NS: 0, EW: 0 };
  const onLane = new Map();
  const dt = 1 / 30;
  for (let i = 0; i < 6 * 60 * 30; i++) {
    traffic.step(dt);
    const t = traffic.time;
    const states = new Map(into.map((l) => [l.id, traffic.signalAt(l.id)]));
    for (const l of into) {
      if (traffic.signalLampAt(l.segment, l.dir) !== 'red') lastLit.set(l.id, t);
      if (states.get(l.id) === 'green') { greenTime[axis(l)] += dt / 2; }
    }
    // Never green both ways at once.
    const greens = into.filter((l) => states.get(l.id) === 'green').map(axis);
    assert.ok(new Set(greens).size <= 1, `green both ways at ${t.toFixed(1)}`);
    for (const c of traffic.cars) {
      const was = onLane.get(c.id);
      if (was != null && c.via && c.via.from === was) {
        // Entered the junction: on green or amber, or in the moment after it turned red when stopping was not possible.
        assert.ok(t - lastLit.get(was) < 0.75, `car ${c.id} ran a red light ${(t - lastLit.get(was)).toFixed(1)} s old`);
        crossed[axis(CROSS[was])]++;
      }
      onLane.set(c.id, !c.via && CROSS[c.lane].to === 0 ? c.lane : null);
    }
  }
  const total = traffic.time;
  for (const k of ['NS', 'EW']) {
    assert.ok(Math.abs(greenTime[k] / total - 20 / 46) < 0.03, `${k} green ${(greenTime[k] / total).toFixed(2)} of the time`);
    assert.ok(crossed[k] > 10, `${crossed[k]} cars crossed ${k}`);
  }
  assert.equal(traffic.removedStuck, 0);
});

test('Traffic: snapshot and applySnapshot reproduce the cars exactly; bad snapshots are ignored', () => {
  const a = new Traffic(lanes, { rng: seeded(7), maxCars: 30 });
  for (let i = 0; i < 30 * 30; i++) a.step(1 / 30);
  const snap = a.snapshot();
  assert.ok(Array.isArray(snap) && snap.length === a.cars.length);
  for (const e of snap) {
    assert.ok(Array.isArray(e));
    for (const v of e) assert.ok(['number', 'string'].includes(typeof v), `entry holds ${typeof v}`);
  }
  const b = new Traffic(lanes, { rng: seeded(99), maxCars: 30 });
  assert.equal(b.applySnapshot(JSON.parse(JSON.stringify(snap)), a.time), true);
  assert.equal(b.time, a.time);
  const view = (t) => [...t.cars].sort((p, q) => p.id - q.id).map((c) => [c.id, c.kind, c.color, c.lane, c.x, c.z, c.heading, c.speed, c.length, !!c.via]);
  assert.deepEqual(view(b), view(a));
  for (let i = 0; i < 3 * 30; i++) { a.step(1 / 30); b.step(1 / 30); }
  const now = new Map(a.cars.map((c) => [c.id, c]));
  let compared = 0;
  for (const c of b.cars) {
    const o = now.get(c.id);
    if (!o || c.id > Math.max(...snap.map((e) => e[0]))) continue;
    compared++;
    assert.ok(Math.hypot(c.x - o.x, c.z - o.z) < 1e-6, `car ${c.id} drifted after the snapshot`);
  }
  assert.ok(compared > 20);
  assert.ok(new Set(b.cars.map((c) => c.id)).size === b.cars.length, 'no duplicate ids');
  const keep = view(b);
  for (const bad of [[[1, 'car', 99999, 5, 3, 0, 99999, -1, 1, 0]], [[1, 'car', 0, Number.NaN, 3, 0, 0, -1, 1, 0]], [null], 'x', null,
    [[1, 'boat', 0, 5, 3, 0, 0, -1, 1, 0]], [[1, 'car', 0, 5, 3, 0, -99999, -1, 1, 0]]]) {
    assert.equal(b.applySnapshot(bad), false, JSON.stringify(bad));
    assert.deepEqual(view(b), keep);
  }
});

test('every car keeps the fields it was made with, in one order, so the step stays optimised', () => {
  const make = Traffic.prototype._newCar, born = new Map();
  Traffic.prototype._newCar = function (...a) { const car = make.apply(this, a); born.set(car.id, Object.keys(car).join()); return car; };
  try {
    const traffic = new Traffic(lanes, { rng: seeded(5), maxCars: 20 }), met = new Set();
    for (let i = 0; i < 60 * 60; i++) {
      // Somebody stands in front of one car after another, and now and then a siren comes up behind.
      const c = traffic.cars[(i / 300 | 0) % traffic.cars.length], fx = Math.sin(c.heading), fz = -Math.cos(c.heading);
      traffic.setObstacles(i % 300 < 200 ? [{ x: c.x + 9 * fx, z: c.z + 9 * fz, r: 0.45, speed: 0 }] : []);
      traffic.setSirens?.(i % 900 > 700 ? [{ x: c.x - 25 * fx, z: c.z - 25 * fz, fx, fz, heading: c.heading, speed: 14, siren: true, length: 4.8, width: 1.9, r: 2.4 }] : []);
      traffic.step(1 / 60);
      for (const car of traffic.cars) met.add(car);
    }
    assert.ok(met.size >= 20);
    assert.equal(new Set(born.values()).size, 1, 'one order of fields for all');
    for (const car of met) assert.equal(Object.keys(car).join(), born.get(car.id));
  } finally {
    Traffic.prototype._newCar = make;
  }
});
