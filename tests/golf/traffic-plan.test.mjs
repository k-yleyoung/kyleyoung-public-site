import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLanes, Traffic } from '../../public/golf/js/traffic.js';
import { seeded } from './drive-helpers.mjs';

const road = (over) => ({
  id: 1, name: 'Main', kind: 'primary', lanes: 2, width: 7.5, speed: 13.4, oneway: false, turnLane: false, ...over,
});

// A signalled crossroads whose arms are longer than a driver's plan ahead (160 m), as on Washington Street downtown.
const ARM = 420;
const LONG_CROSS = buildLanes([
  road({ id: 1, name: 'NS', pts: [[0, 0], [0, -ARM]], a: 0, b: -1 }),
  road({ id: 1, name: 'NS', pts: [[0, ARM], [0, 0]], a: -1, b: 0 }),
  road({ id: 2, name: 'EW', pts: [[0, 0], [ARM, 0]], a: 0, b: -1 }),
  road({ id: 2, name: 'EW', pts: [[-ARM, 0], [0, 0]], a: -1, b: 0 }),
], [[0, 0]], { minX: -ARM, maxX: ARM, minZ: -ARM, maxZ: ARM });
const NORTHBOUND = LONG_CROSS.find(l => l.name === 'NS' && l.to === 0 && l.dir === 1);

test('a car on a block longer than its plan keeps planning, so it reaches the junction instead of vanishing', () => {
  assert.ok(NORTHBOUND.length > 300, 'the approach is longer than the plan ahead');
  const traffic = new Traffic(LONG_CROSS, { rng: seeded(4), maxCars: 0 });
  const car = traffic._newCar(NORTHBOUND, 5, 12);
  let turned = false;
  for (let i = 0; i < 100 * 30 && traffic.cars.includes(car); i++) {
    traffic.step(1 / 30);
    if (car.via) turned = true;
    // Drivers plan 160 m ahead: within that of the junction, the turn through it is known.
    if (car._route[0].lane === NORTHBOUND.id && NORTHBOUND.length - car._s < 150) assert.ok(car._route.length >= 2, 'the turn ahead is planned');
  }
  assert.ok(turned, 'the car drove through the junction');
  assert.ok(Math.max(Math.abs(car.x), Math.abs(car.z)) > ARM - 60, `left the world at its edge, not at (${car.x.toFixed(0)}, ${car.z.toFixed(0)})`);
});

test('a car more than a plan away from a signal still stops when it turns red', () => {
  const traffic = new Traffic(LONG_CROSS, { rng: seeded(9), maxCars: 0, signals: [{ junction: 0, x: 0, z: 0 }] });
  // The moment the northbound approach turns red (amber included) on the signal clock.
  let red = 0;
  for (let t = 0; t < 46; t += 0.25) {
    traffic.applySnapshot([], t);
    const now = traffic.signalLampAt(NORTHBOUND.segment, NORTHBOUND.dir);
    traffic.applySnapshot([], t + 0.25);
    if (now === 'green' && traffic.signalLampAt(NORTHBOUND.segment, NORTHBOUND.dir) !== 'green') { red = t + 0.25; break; }
  }
  // 230 m out, beyond the 160 m plan, about ten seconds before the light changes.
  traffic.applySnapshot([], red - 10);
  const car = traffic._newCar(NORTHBOUND, NORTHBOUND.length - 230, 12);
  const line = NORTHBOUND.length - car.length / 2 - 1;
  for (let i = 0; i < 28 * 30; i++) {
    traffic.step(1 / 30);
    assert.ok(traffic.cars.includes(car), 'still on the road');
    if (traffic.time > red + 1) {
      assert.equal(car._route[0].lane, NORTHBOUND.id, 'waits on its approach');
      assert.ok(car._s <= line + 1e-3, 'the bumper stays behind the line');
    }
  }
  assert.equal(traffic.signalAt(NORTHBOUND.id), 'red');
  assert.ok(car.speed < 0.1 && line - car._s < 0.5, `stopped at the line (${(line - car._s).toFixed(2)} m short)`);
});

// A divided road whose two one-way carriageways close in on a junction (as North Washington Street does north of
// downtown): the end of the northbound lane sits a metre from where the southbound lane starts.
const CONVERGING = buildLanes([
  road({ id: 1, name: 'NB', lanes: 1, width: 4, oneway: true, pts: [[12, 160], [0, 0]], a: -1, b: 0 }),
  road({ id: 2, name: 'SB', lanes: 1, width: 4, oneway: true, pts: [[0, 0], [-12, 160]], a: 0, b: -1 }),
  road({ id: 3, name: 'N', pts: [[0, 0], [0, -160]], a: 0, b: -1 }),
  road({ id: 4, name: 'E', pts: [[0, 0], [160, 0]], a: 0, b: -1 }),
], [[0, 0]], { minX: -200, maxX: 200, minZ: -200, maxZ: 200 });

test('a car waiting where two carriageways close in on a junction stops clear of the traffic turning out past it', () => {
  const nb = CONVERGING.find(l => l.name === 'NB'), sb = CONVERGING.find(l => l.name === 'SB');
  const fromEast = CONVERGING.find(l => l.name === 'E' && l.to === 0); // on green while the carriageway waits at red
  assert.ok(Math.hypot(nb.pts.at(-1)[0] - sb.pts[0][0], nb.pts.at(-1)[1] - sb.pts[0][1]) < 1.5, 'the lanes nearly touch');
  const traffic = new Traffic(CONVERGING, { rng: seeded(2), maxCars: 0, signals: [{ junction: 0, x: 0, z: 0 }] });
  const pulled = traffic._holdBackOf(nb.id);
  assert.ok(pulled > 3, `stop line pulled back ${pulled} m`);
  assert.equal(traffic._holdBackOf(sb.id), 0);
  let t = 0;
  while (t < 46 && traffic.signalAt(nb.id) !== 'red') traffic.applySnapshot([], t += 0.5);
  const waiting = traffic._newCar(nb, nb.length - 40, 8);
  const turning = traffic._newCar(fromEast, fromEast.length - 60, 10);
  turning._route.length = 1; // steer it into the southbound carriageway
  turning._route.push(traffic._links.get(fromEast.id * 100000 + sb.id), traffic._paths[sb.id]);
  let passed = false;
  let closest = Infinity;
  for (let i = 0; i < 20 * 30; i++) {
    traffic.step(1 / 30);
    if (traffic.cars.includes(waiting) && traffic.cars.includes(turning)) {
      closest = Math.min(closest, Math.hypot(waiting.x - turning.x, waiting.z - turning.z));
    }
    passed ||= turning._route[0] === traffic._paths[sb.id];
  }
  assert.ok(passed, 'the turning car went by on its green');
  assert.ok(waiting.speed < 0.1, 'waits at the red light');
  const fx = Math.sin(waiting.heading), fz = -Math.cos(waiting.heading);
  const front = [waiting.x + fx * waiting.length / 2, waiting.z + fz * waiting.length / 2];
  assert.ok(Math.hypot(front[0] - sb.pts[0][0], front[1] - sb.pts[0][1]) > 2.2, 'its front is clear of the other carriageway');
  assert.ok(closest > waiting.width / 2 + turning.width / 2 + 0.2, `the turning car passed ${closest.toFixed(2)} m away`);
});
