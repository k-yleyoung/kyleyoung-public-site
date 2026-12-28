import assert from 'node:assert/strict';
import test from 'node:test';
import { buildLanes, Traffic } from '../../public/golf/js/traffic.js';

// The westbound fork runs close to the eastbound approach. Its first metres
// push the eastbound stop line back even for traffic going straight through.
function junction({ skew = true, minor = false, ...options } = {}) {
  const roads = [
    [[-180, 0], [0, 0]], [[0, 0], [180, 0]],
    [[0, -180], [0, 0]], [[0, 0], skew ? [-180, 20] : [0, 180]],
  ].map((pts, id) => ({
    id, pts, kind: minor && id === 0 ? 'secondary' : 'primary', lanes: 1, oneway: true, width: 4, speed: 11,
    a: id % 2 ? 0 : -1, b: id % 2 ? -1 : 0,
  }));
  const lanes = buildLanes(roads, [[0, 0]], { minX: -180, maxX: 180, minZ: -180, maxZ: 180 });
  const traffic = new Traffic(lanes, { maxCars: 0, rng: () => 0.5, ...options });
  const straight = traffic._conns.find(c => c.fromLane === 0 && c.toLane === 1);
  const crossing = straight.conflicts.find(c => c.fromLane === 2 && c.toLane === 1);
  assert.equal(traffic._holdBackOf(0), skew ? 14 : 0);
  return { traffic, straight, crossing };
}

// A truck has a fixed half-length of 4.25 m. Include the metre ahead of its bumper.
const STOP = 14 + 1 + 4.25;
function approach(traffic, turn, id, remaining, speed = 0, held = false, kind = 'truck') {
  const lane = turn.fromLane, s = traffic._paths[lane].length - remaining;
  return [id, kind, lane, s, speed, 0, lane, -1, 1, Number(held), traffic._ref(turn), turn.toLane];
}

// Observe the existing lists on this instance only. Empty holder sets can be
// shared across instances, so instrument only sets with an actual reservation.
function countVisits(traffic) {
  const visits = { queue: 0, exit: 0, other: 0, conflicts: 0, holders: 0, approaches: 0 };
  function watch(list, key) {
    const iterate = list[Symbol.iterator];
    list[Symbol.iterator] = function* () {
      for (const item of iterate.call(this)) { visits[key]++; yield item; }
    };
  }
  for (const p of traffic._paths) watch(p.cars, p.lane === 0 ? 'queue' : p.lane === 1 ? 'exit' : 'other');
  for (const turn of traffic._conns) {
    watch(turn.cars, 'other');
    watch(turn.conflicts, 'conflicts');
    watch(turn.approach, 'approaches');
    if (turn.holders.size) watch(turn.holders, 'holders');
  }
  return visits;
}

const searches = (queue, other = 0, exit = 0) => ({ queue, exit, other, conflicts: 0, holders: 0, approaches: 0 });

test('the turn becomes claimable exactly where the stop window can pin a queue', () => {
  for (const room of [0.251, 0.25]) {
    const { traffic, straight } = junction();
    assert.ok(traffic.applySnapshot([
      approach(traffic, straight, 1, STOP + room),
      approach(traffic, straight, 2, STOP + 12),
    ], 0));
    const visits = countVisits(traffic);
    traffic.step(0.05);
    const [first, second] = traffic.cars;
    assert.equal(straight.holders.has(first), room === 0.25);
    assert.equal(straight.holders.has(second), false);
    assert.deepEqual(visits, searches(4));
  }
});

test('a lone truck and a routine car claim clear turns with just their leader search', () => {
  for (const skew of [true, false]) {
    const { traffic, straight } = junction({ drivers: true, skew });
    assert.ok(traffic.applySnapshot([
      approach(traffic, straight, 1, skew ? STOP + 0.25 : 10, 0, false, skew ? 'truck' : 'car'),
    ], 0));
    const visits = countVisits(traffic);
    traffic.step(0.05);
    assert.ok(straight.holders.has(traffic.cars[0]));
    assert.deepEqual(visits, searches(1));
  }
});

test('a yielding truck sees priority traffic and a red stop decided earlier in the same substep', () => {
  for (const red of [false, true]) {
    const signals = red ? [{ junction: 0, x: 0, z: 0 }] : [];
    const { traffic, straight } = junction({ drivers: true, minor: true, signals });
    const priority = straight.conflicts.find(c => !c.yielding);
    assert.ok(straight.yielding && priority);
    const truck = approach(traffic, straight, 1, STOP);
    const side = approach(traffic, priority, 2, 12, 3, red);
    // Without the light the truck must yield even before the side road claims.
    // With the light, the other driver releases a previous reservation on red.
    assert.ok(traffic.applySnapshot(red ? [side, truck] : [truck, side], 0));
    const visits = countVisits(traffic);
    traffic.step(0.05);
    assert.equal(straight.holders.size, Number(red));
    assert.equal(priority.holders.size, Number(!red));
    assert.deepEqual(visits, searches(1, red ? 2 : 1));
  }
});

test('a slow exit vehicle blocks only inside the original speed and bumper limits', () => {
  for (const [station, speed, blocked] of [[11.699, 1.99, true], [11.7, 1.99, false], [11.699, 2, false]]) {
    const { traffic, straight } = junction({ drivers: true });
    assert.ok(traffic.applySnapshot([
      approach(traffic, straight, 1, STOP),
      [2, 'truck', 1, station, speed, 0, 1, -1, 1, 0],
    ], 0));
    const visits = countVisits(traffic);
    traffic.step(0.05);
    assert.equal(straight.holders.size, Number(!blocked));
    // One leader lookup on each lane plus the first-in-lane check and the exit driver's own lookup.
    assert.deepEqual(visits, searches(2, 0, 2));
  }
});

test('a conflicting reservation blocks one or three trucks without rescanning on wait or release', () => {
  for (const n of [1, 3]) {
    const { traffic, straight, crossing } = junction({ drivers: true });
    const queue = Array.from({ length: n }, (_, i) => approach(traffic, straight, i + 1, STOP + 0.25 + 11 * i));
    assert.ok(traffic.applySnapshot([...queue, approach(traffic, crossing, 4, 12, 0, true)], 0));
    const first = traffic.cars[0];
    const visits = countVisits(traffic);
    for (let i = 1; i <= 64; i++) {
      traffic.step(0.05);
      assert.equal(straight.holders.size, 0);
      assert.equal(first.speed, 0);
      assert.deepEqual(visits, searches(n * n * i, i));
    }
    // takeCar releases a reservation and replaces the busy lists.
    assert.ok(traffic.takeCar(4));
    const released = countVisits(traffic);
    traffic.step(0.05);
    assert.ok(straight.holders.has(first) && first.speed > 0);
    assert.deepEqual(released, searches(n * n));
  }
});

// A distant player enables the 18 s jam cleanup without protecting this queue.
const distant = [{ x: 160, z: 160 }];

for (const hz of [8, 20]) {
  test(`a tight queue survives 62 s of yielding and clears in lane order at ${hz} Hz`, () => {
    const { traffic, straight, crossing } = junction({ drivers: true });
    // 8.5 m trucks at 9.6 m centres leave 1.1 m, below the 1.2 m motion limit.
    const front = approach(traffic, straight, 1, STOP + 0.25);
    const rear = approach(traffic, straight, 3, STOP + 0.25 + 9.6);
    // Reverse the array in one run. FIFO follows road position, not update order.
    const queue = hz === 8 ? [rear, front] : [front, rear];
    assert.ok(traffic.applySnapshot([...queue, approach(traffic, crossing, 2, 12, 0, true)], 0));
    const first = traffic.cars.find(c => c.id === 1), second = traffic.cars.find(c => c.id === 3);
    const blocker = traffic.cars[2];
    traffic.setObstacles([{ x: blocker.x, z: blocker.z + 6, r: 1.5 }]);
    const visits = countVisits(traffic);
    let minGap = Infinity;
    const step = () => {
      traffic.step(1 / hz, 0, distant);
      minGap = Math.min(minGap, first.x - second.x - (first.length + second.length) / 2);
      for (const car of [first, second]) {
        assert.ok(traffic.cars.includes(car));
        assert.equal(car._aside, false);
      }
    };
    for (let i = 0; i < 62 * hz; i++) {
      step();
      assert.equal(first.speed, 0);
      assert.equal(second.speed, 0);
      assert.equal(straight.holders.size, 0);
      assert.equal(second._jWait, 0, 'the follower cannot accrue a forced claim');
    }
    const substeps = 62 * hz * Math.ceil(20 / hz);
    assert.deepEqual(visits, searches(4 * substeps, substeps));
    for (const car of [first, second]) {
      assert.equal(car._stuck, 0);
      assert.equal(car._jam, 0);
    }
    assert.ok(crossing.holders.has(blocker));
    traffic.setObstacles([]);
    const order = [];
    for (let i = 0; i < 30 * hz && second._route[0].lane !== 1; i++) {
      step();
      for (const car of [first, second]) {
        if (car.via && !order.includes(car.id)) order.push(car.id);
      }
    }
    assert.deepEqual(order, [first.id, second.id]);
    assert.equal(first._route[0].lane, 1);
    assert.equal(second._route[0].lane, 1);
    assert.ok(minGap >= 1.1 - 1e-6, `minimum bumper gap ${minGap} m`);
    assert.equal(traffic.removedStuck, 0);
  });
}

test('an unrelated held truck still becomes a roadside obstacle and is cleared as a jam', () => {
  const { traffic, straight } = junction({ drivers: true });
  assert.ok(traffic.applySnapshot([
    approach(traffic, straight, 1, 75),
    approach(traffic, straight, 2, 75 + 9.6),
  ], 0));
  assert.ok(traffic.hold(1));
  for (let i = 0; i < 4; i++) traffic.step(1, 0, distant);
  assert.ok(traffic.cars[1]._jam > 3.9, 'a generic wait cannot exempt the follower');
  assert.ok(traffic.takeCar(2));
  traffic.step(1, 0, distant);
  assert.equal(traffic.cars[0]._aside, true);
  assert.equal(traffic.removedStuck, 0);
  for (let i = 0; i < 14; i++) traffic.step(1, 0, distant);
  assert.equal(traffic.removedStuck, 1);
  assert.equal(traffic.cars.length, 0);
});

test('releasing one holder at red preserves the active truck already in the shared turn', () => {
  const { traffic, straight, crossing } = junction({ drivers: true, signals: [{ junction: 0, x: 0, z: 0 }] });
  assert.ok(traffic.applySnapshot([
    [2, 'truck', crossing.toLane, 1, 0, 0, traffic._ref(crossing), crossing.fromLane, 1, 0, crossing.toLane],
    approach(traffic, crossing, 3, 12, 0, true),
    approach(traffic, straight, 1, STOP),
  ], 0));
  const [inside, atRed, waiting] = traffic.cars;
  assert.equal(crossing.holders.size, 2);
  assert.ok(traffic.hold(inside.id));
  for (let i = 0; i < 64; i++) {
    traffic.step(0.05);
    assert.equal(crossing.holders.has(atRed), false);
    assert.ok(crossing.holders.has(inside));
    assert.equal(straight.holders.size, 0);
  }
  assert.ok(waiting._jWait > 2.8);
  assert.ok(traffic.release(inside.id));
  for (let i = 0; i < 200 && !straight.holders.has(waiting); i++) traffic.step(0.05);
  assert.equal(crossing.holders.size, 0);
  assert.ok(straight.holders.has(waiting));
});

test('a set-back claim waits for a fresh exit index after a slide starts', () => {
  const physics = { world: {}, newVehicle: () => ({}), vehicleStep() {} };
  const { traffic, straight } = junction({ drivers: true, physics });
  assert.ok(traffic.applySnapshot([
    [2, 'truck', 1, 24, 3, 0, 1, -1, 1, 0],
    approach(traffic, straight, 1, STOP),
  ], 0));
  const [sliding, waiting] = traffic.cars;
  const players = [{ x: sliding.x, z: sliding.z + 10 }];
  sliding.lat = 3;
  traffic.step(0.05, 0, players);
  assert.equal(sliding.sliding, true);
  assert.equal(straight.holders.size, 0);
  traffic.step(0.05, 0, players);
  assert.ok(straight.holders.has(waiting));
});

test('a driver waits at the set-back line through a conflicting turn and resumes when it clears', () => {
  const { traffic, straight, crossing } = junction({ drivers: true });
  assert.ok(traffic.applySnapshot([
    approach(traffic, straight, 1, STOP + 0.1),
    approach(traffic, crossing, 2, 12, 0, true),
  ], 0));
  const [waiting, blocker] = traffic.cars;
  const start = waiting._s;
  const visits = countVisits(traffic);
  let occupied = false;
  for (let i = 0; i < 240 && crossing.holders.has(blocker); i++) {
    traffic.step(0.05);
    assert.deepEqual(visits, searches(i + 1, i + 1));
    if (blocker.via) occupied = true;
    assert.equal(straight.holders.has(waiting), false);
    assert.equal(waiting._s, start);
    assert.equal(waiting._jam, 0, 'a legitimate junction wait is not a stalled vehicle');
    assert.equal(waiting._aside, false);
  }
  assert.ok(occupied && traffic.time > 4.5, 'cross traffic holds the turn past the jam threshold');
  assert.equal(crossing.holders.has(blocker), false);
  for (let i = 0; i < 240 && !waiting.via; i++) traffic.step(0.05);
  assert.equal(waiting.via?.from, straight.fromLane);
  assert.ok(waiting.speed > 0);
  assert.equal(traffic.removedStuck, 0);
});

test('releasing one reservation cannot clear another, including on turns more than 31 bits apart', () => {
  const { traffic: base } = junction();
  // Distinct incoming paths sharing one exit make every pair conflict.
  const lanes = Array.from({ length: 33 }, (_, id) => ({ ...base.lanes[0], id, next: [33] }));
  lanes.push({ ...base.lanes[1], id: 33 });
  const traffic = new Traffic(lanes, { maxCars: 0, drivers: true });
  const [low, waiting] = traffic._conns, high = traffic._conns[32];
  assert.ok(traffic.applySnapshot([
    approach(traffic, low, 1, 12, 0, true),
    approach(traffic, high, 2, 12, 0, true),
    approach(traffic, waiting, 3, 12),
  ], 0));
  assert.ok(traffic.takeCar(1));
  traffic.step(0.05);
  assert.equal(waiting.holders.size, 0);
  assert.ok(traffic.takeCar(2));
  traffic.step(0.05);
  assert.ok(waiting.holders.has(traffic.cars[0]));
});

for (const hz of [8, 20]) {
  test(`a queue braking on red clears the set-back line on green at ${hz} Hz`, () => {
    const { traffic, straight } = junction({ signals: [{ junction: 0, x: 0, z: 0 }] });
    assert.ok(traffic.applySnapshot([
      approach(traffic, straight, 1, 36, 5),
      approach(traffic, straight, 2, 50, 5),
    ], 32));
    const [first, second] = traffic.cars;
    const line = traffic._paths[0].length - STOP;
    for (let i = 0; i < 13 * hz; i++) {
      traffic.step(1 / hz);
      assert.equal(traffic.signalAt(0), 'red');
      assert.ok(first._s <= line + 1e-6 && !first.via);
      assert.equal(straight.holders.size, 0);
    }
    assert.equal(first.speed, 0);
    assert.ok(line - first._s <= 0.25);
    // From 45 s to 64 s, allow both trucks to clear during the same green (46–65 s).
    for (let i = 0; i < 19 * hz; i++) {
      traffic.step(1 / hz);
      assert.ok(first.x - second.x >= (first.length + second.length) / 2);
    }
    assert.equal(traffic.signalAt(0), 'green');
    assert.deepEqual(traffic.cars.map(c => c._route[0].lane), [1, 1]);
    assert.equal(traffic.removedStuck, 0);
  });
}
