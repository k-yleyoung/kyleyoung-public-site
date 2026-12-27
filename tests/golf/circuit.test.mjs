import assert from 'node:assert/strict';
import test from 'node:test';
import { CircuitTrial, circuitGap, circuitGoalText, formatCircuitTime } from '../../public/golf/js/circuit.js';
import { circuitMedal, readCircuitAwards } from '../../public/golf/js/circuit-awards.js';
import { Roam } from '../../public/golf/js/roam.js';
import { LocalWallet } from '../../public/golf/js/roam-economy.js';

function route(id = 'park-lane-circuit') {
  return {
    id,
    gates: [0, 4, 8].map(x => ({ pos: [x, 0], y: 0, halfWidth: 3.5, forward: [1, 0], right: [0, 1] })),
  };
}

function carAt(x) {
  return { id: 'player-car', kind: 'car', health: 100, speed: 20, x, y: 0, z: 0, heading: Math.PI / 2 };
}

function complete(trial, dt = 0.2, midRun = () => {}) {
  assert.equal(trial.start(carAt(-1)), true);
  assert.equal(trial.step(dt, carAt(1)), 'go');
  assert.equal(trial.step(dt, carAt(5)), 'gate');
  midRun();
  return trial.step(dt, carAt(9));
}

test('restarting a timed run resets the current attempt and keeps the saved best and ghost', () => {
  const saved = new Map();
  const storage = () => ({ getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) });
  const plan = route();
  const first = new CircuitTrial(plan, storage);
  assert.equal(first.start(carAt(-1)), true);
  assert.equal(first.step(0.2, carAt(1)), 'go');
  assert.equal(first.step(0.2, carAt(5)), 'gate');
  assert.equal(first.step(0.2, carAt(9)), 'record');
  const record = [...saved];

  const trial = new CircuitTrial(plan, storage);
  assert.equal(trial.start(carAt(-1)), true);
  assert.equal(trial.step(0.2, carAt(1)), 'go');
  assert.equal(trial.step(0.3, carAt(5)), 'gate');
  assert.ok(trial.split.deltaMs > 0);
  assert.equal(trial.start(carAt(5)), false, 'an ordinary start leaves the active time trial in place');

  assert.equal(trial.start(carAt(5), { restart: true }), true);
  assert.deepEqual(trial.status(), {
    phase: 'approach', next: 0, gates: 3, elapsedMs: 0, lastMs: null, bestMs: first.bestMs,
  });
  assert.equal(trial.trace, null);
  assert.equal(trial.split, null);
  assert.equal(trial.ghost(), null, 'the ghost waits for the new start crossing');
  assert.deepEqual([...saved], record);

  assert.equal(trial.step(0.2, carAt(6)), null, 'crossing the old gate cannot restart the clock');
  assert.equal(trial.step(0.2, carAt(-1)), null, 'crossing START backward still does not count');
  assert.equal(trial.step(0.2, carAt(1)), 'go');
  assert.ok(trial.ghost(), 'the previous personal-best ghost is available again');
});

test('the city restart keeps the current route and vehicle and resumes a paused trial', () => {
  const trial = new CircuitTrial(route(), () => null);
  const other = new CircuitTrial(route('polk-street-loop'), () => null);
  const car = carAt(1);
  trial.start(carAt(-1));
  trial.step(0.2, car);
  const announcements = [];
  const roam = Object.assign(Object.create(Roam.prototype), {
    circuits: new Map([[trial.plan.id, trial], [other.plan.id, other]]),
    circuit: trial,
    player: { mode: 'vehicle', vehicleId: car.id, x: car.x, z: car.z },
    vehicles: new Map([[car.id, car]]),
    paused: true,
    setPaused(paused) { this.paused = paused; },
    mapClock: 8,
    hud: { showJobLine() {}, toast: message => announcements.push(message) },
  });

  assert.equal(roam.startCircuit(other.plan.id, { restart: true }), false);
  assert.equal(trial.phase, 'running');
  assert.equal(roam.startCircuit(trial.plan.id, { restart: true }), true);
  assert.equal(roam.circuit, trial);
  assert.equal(roam.myVehicle(), car);
  assert.equal(trial.phase, 'approach');
  assert.equal(trial.previous.x, car.x);
  assert.equal(roam.paused, false);
  assert.equal(roam.mapClock, 0);
  assert.equal(announcements.length, 1);
  assert.match(announcements[0], /start line/i);
});

test('a timed finish distinguishes a tied best and keeps the pre-race ghost comparison', () => {
  const data = new Map();
  const storage = () => ({ getItem: key => data.get(key), setItem: (key, val) => data.set(key, val) });
  const trial = new CircuitTrial(route(), storage);
  assert.equal(complete(trial), 'record');
  const firstMs = trial.lastMs;
  assert.equal(complete(trial), 'finish');
  assert.equal(trial.result.record, false);
  assert.equal(trial.result.tied, true);
  assert.equal(trial.result.ghostDeltaMs, 0);
  const roam = Object.assign(Object.create(Roam.prototype), { circuit: trial, time: 5, circuitResultUntil: 12 });
  assert.equal(roam.circuitObjective().text, 'Tied personal best');
  assert.equal(roam.circuitObjective().pace.text, 'Matched your ghost');

  // A different tab saved a faster clock midway through this run. Continue to
  // compare the racer with the ghost they actually saw on the course.
  assert.equal(complete(trial, 0.16, () => data.set(trial.bestKey, '200')), 'finish');
  assert.equal(trial.result.bestDeltaMs, trial.lastMs - 200);
  assert.equal(trial.result.ghostDeltaMs, trial.lastMs - firstMs);
  assert.ok(trial.result.ghostDeltaMs < 0 && trial.result.bestDeltaMs > 0);
  assert.equal(circuitGap(-1, 'your ghost').text, '<0.01 s ahead of your ghost');
});

test('each measured circuit has its own inclusive medal targets', () => {
  assert.equal(circuitMedal('park-lane-circuit', 79_000)?.name, 'Gold');
  assert.equal(circuitMedal('park-lane-circuit', 79_001)?.name, 'Silver');
  assert.equal(formatCircuitTime(79_001), '1:19.01', 'display a miss as over the gold limit');
  assert.equal(circuitMedal('park-lane-circuit', 125_000)?.name, 'Bronze');
  assert.equal(circuitMedal('park-lane-circuit', 125_001), null);
  assert.equal(circuitMedal('polk-street-loop', 59_000)?.name, 'Gold');
  assert.equal(circuitMedal('polk-street-loop', 74_001)?.name, 'Bronze');
  assert.equal(circuitMedal('toString', 5_000), null);
  assert.equal(circuitMedal('polk-street-loop', -1), null);
  assert.match(circuitGoalText('polk-street-loop', 1), /Silver target.*1:14\.00/);
  assert.equal(circuitGoalText('polk-street-loop', 3), 'All medals earned');
  assert.deepEqual(readCircuitAwards({ 'polk-street-loop': { tier: 8 }, missing: { tier: 1 } }), {});
});

test('circuit medals pay only the newly reached milestones across tabs and reloads', async () => {
  const map = new Map();
  const storage = { getItem: key => map.get(key), setItem: (key, value) => map.set(key, value) };
  let pending = Promise.resolve();
  const lock = work => {
    const result = pending.then(work);
    pending = result.catch(() => {});
    return result;
  };
  const one = new LocalWallet(storage, lock);
  const two = new LocalWallet(storage, lock);
  const finish = (wallet, elapsedMs, id = 'park-lane-circuit') => wallet.updateTown({ type: 'circuit-finish', id, elapsedMs });
  const bronze = await finish(one, 115_000);
  assert.equal(bronze.delta, 24);
  const results = await Promise.all([finish(one, 77_000), finish(two, 77_000)]);
  assert.deepEqual(results.map(r => r.delta), [76, 0]);
  const reopened = new LocalWallet(storage, lock);
  assert.equal(reopened.cash, 200);
  assert.deepEqual(reopened.town.circuits['park-lane-circuit'], { tier: 3 });
  assert.equal((await finish(reopened, 76_500)).delta, 0);
  assert.equal(reopened.town.circuits['park-lane-circuit'].tier, 3);
  assert.equal((await finish(reopened, 57_000, 'polk-street-loop')).delta, 100);
  assert.equal(reopened.cash, 300);
});

test('a rider thrown off has half a minute to get back on; who gets off or takes another vehicle is out', () => {
  const bike = (x, id = 'mine') => ({ ...carAt(x), id, kind: 'dirtbike' });
  const thrown = () => {
    const trial = new CircuitTrial(route(), () => null);
    trial.start(bike(-1));
    trial.step(0.2, bike(1));
    assert.equal(trial.thrown('mine'), true);
    assert.equal(trial.step(0.2, null), null);
    return trial;
  };
  const back = thrown();
  for (let t = 0; t < 10; t += 0.5) assert.equal(back.step(0.5, null), null);
  assert.equal(back.step(0.2, bike(3.5)), null, 'the bike has slid on, and that is no gate and no cheating');
  assert.equal(back.step(0.2, bike(5)), 'gate');
  assert.equal(back.step(0.2, bike(9)), 'record');
  assert.ok(back.lastMs > 10_000, 'the clock ran on: ' + back.lastMs);
  assert.equal(back.replay, null, 'no ghost of a run with a fall');

  const late = thrown();
  let event = null;
  for (let t = 0; t < 40 && !event; t += 0.5) event = late.step(0.5, null);
  assert.equal(event, 'vehicle');
  assert.equal(thrown().step(0.2, bike(2, 'another')), 'vehicle');
  const left = new CircuitTrial(route(), () => null);
  left.start(bike(-1));
  left.step(0.2, bike(1));
  assert.equal(left.step(0.2, null), 'vehicle', 'got off by themselves');
  assert.equal(left.thrown('mine'), false);
});
