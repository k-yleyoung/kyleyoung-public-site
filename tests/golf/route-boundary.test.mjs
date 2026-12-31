import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';

const { CircuitTrial } = await import('../../public/golf/js/circuit.js');

function route(...positions) {
  return {
    id: 'test-straight',
    gates: positions.map(x => ({ pos: [x, 0], y: 0, halfWidth: 1, forward: [1, 0], right: [0, 1] })),
  };
}

function car(x, z = 0) {
  return { id: 'test-car', kind: 'car', health: 100, x, y: 0, z, heading: Math.PI / 2, speed: 25 };
}

test('adjacent gates give the same splits and finish at 10 and 40 fps', () => {
  const plan = route(0, 1, 2, 3, 4, 5, 6, 7);
  const saved = new Map();
  const storage = () => ({ getItem: key => saved.get(key), setItem: (key, value) => saved.set(key, value) });
  const fine = new CircuitTrial(plan, () => null);
  fine.start(car(-0.25));
  for (let i = 1; i <= 12; i++) fine.step(1 / 40, car(-0.25 + 25 * i / 40));
  assert.deepEqual(fine.replay.splits, [0, 40, 80, 120, 160, 200, 240, 280]);

  const run = new CircuitTrial(plan, storage);
  run.start(car(-0.25));
  assert.equal(run.step(0.1, car(2.25)), 'go');
  assert.equal(run.next, 3);
  assert.equal(run.step(0.1, car(4.75)), 'gate');
  assert.equal(run.next, 5);
  assert.equal(run.step(0.1, car(7.25)), 'record');
  assert.equal(run.step(0.1, car(9.75)), null);
  assert.deepEqual(run.status(), fine.status());
  assert.deepEqual(run.replay.splits, fine.replay.splits);
  assert.deepEqual(run.replay.frames.map(f => [f.ms, f.x]), [[0, 0], [190, 4.75], [280, 7]]);

  const retry = new CircuitTrial(plan, storage);
  assert.deepEqual(retry.replay, run.replay);
  retry.start(car(-0.25));
  retry.step(0.1, car(2.25));
  assert.deepEqual(retry.split, { atMs: 80, deltaMs: 0 });
  assert.ok(Math.abs(retry.ghost().x - 2.25) < 1e-9);
  retry.step(0.1, car(4.75));
  assert.equal(retry.step(0.1, car(7.25)), 'finish');
  assert.equal(retry.result.ghostDeltaMs, 0);
});

test('a single sweep from approach through finish reports the finish once', () => {
  const run = new CircuitTrial(route(0, 1, 2), () => null);
  run.start(car(-0.25));
  assert.equal(run.step(0.1, car(2.25)), 'record');
  assert.equal(run.lastMs, 80);
  assert.deepEqual(run.replay.splits, [0, 40, 80]);
  assert.deepEqual(run.replay.frames.map(f => [f.ms, f.x]), [[0, 0], [80, 2]]);
  assert.equal(run.step(0.1, car(3)), null);
});

test('splits that round to the same millisecond cannot replace a loadable ghost', () => {
  const run = new CircuitTrial(route(0, 1, 1.01, 2), () => null);
  run.start(car(-0.25));
  for (const x of [0.75, 1.75, 2.75]) run.step(0.1, { ...car(x), speed: 10 });
  const ghost = run.replay;
  assert.deepEqual(ghost.splits, [0, 100, 101, 200]);

  run.start(car(-0.25));
  assert.equal(run.step(0.1, car(2.25)), 'record');
  assert.equal(run.bestMs, 80);
  assert.equal(run.newGhost, false);
  assert.equal(run.replay, ghost);
});

test('a missed gate blocks the finish until a forward recrossing, with the clock still running', () => {
  const plan = route(0, 2, 3);
  plan.gates[1].pos[1] = 2;
  const run = new CircuitTrial(plan, () => null);
  run.start(car(-1));
  assert.equal(run.step(0.08, car(1)), 'go');
  assert.equal(run.step(0.1, car(3.5)), null);
  assert.equal(run.step(0.1, car(1, 2)), null, 'crossed backward');
  assert.equal(run.next, 1);
  assert.deepEqual(run.trace.splits, [0]);
  assert.equal(run.bestMs, null);
  assert.equal(run.step(0.1, car(3.5)), 'record');
  assert.deepEqual(run.replay.splits, [0, 280, 320]);
});

test('a later gate passed earlier in the same frame cannot count retroactively', () => {
  const run = new CircuitTrial(route(0, 2, 1, 3), () => null);
  run.start(car(-1));
  run.step(0.06, car(0.5));
  assert.equal(run.step(0.1, car(3.5)), 'gate');
  assert.equal(run.next, 2);
  assert.deepEqual(run.trace.splits, [0, 70]);
});

test('reversing through the gates or facing away cannot finish, even from the stripe', () => {
  for (const wrongWay of [{ speed: -5 }, { heading: -Math.PI / 2 }]) {
    const run = new CircuitTrial(route(0, 1, 2), () => null);
    run.start(car(-1));
    assert.equal(run.step(0.06, car(.5)), 'go');
    // Departure crosses at fraction zero, so the wrong heading must already be on the stripe.
    assert.equal(run.step(0.02, { ...car(1), ...wrongWay }), null);
    assert.equal(run.next, 1, 'landing on the stripe is not yet a crossing');
    assert.equal(run.step(0.1, { ...car(2.5), ...wrongWay }), null);
    assert.equal(run.next, 1);
    assert.equal(run.step(0.1, car(1)), null);
    assert.equal(run.step(0.1, car(3)), 'record');
    assert.deepEqual(run.replay.splits, [0, 240, 290]);
  }
});

test('a zero-duration step cannot award a free finish or change the last timed sample', () => {
  const run = new CircuitTrial(route(0, 2), () => null);
  run.start(car(-1));
  run.step(0.08, car(1));
  const before = run.status();
  assert.equal(run.step(0, car(2.5)), null);
  assert.deepEqual(run.status(), before);
  assert.equal(run.step(0.08, car(3)), 'record');
  assert.equal(run.lastMs, 80);
});

const bike = x => ({ ...car(x), id: 'test-bike', kind: 'dirtbike' });

function fallBeforeGate(run) {
  const rider = bike(1);
  assert.equal(run.start(bike(-1)), true);
  assert.equal(run.step(0.08, rider), 'go');
  assert.equal(run.thrown(rider.id), true);
  for (let i = 0; i < 299; i++) assert.equal(run.step(0.1, null), null);
  return rider.id;
}

test('remounting at 30 seconds still requires recrossing gates the empty bike slid past', () => {
  const run = new CircuitTrial(route(0, 2, 3), () => null);
  fallBeforeGate(run);
  assert.equal(run.step(0.1, bike(3.5)), null);
  assert.equal(run.status().next, 1);
  assert.equal(run.step(0.1, bike(1)), null);
  assert.equal(run.step(0.1, bike(3.5)), 'record');
  assert.equal(run.lastMs, 30_220);
  assert.equal(run.replay, null, 'a fall cannot produce a ghost');
});

test('remounting after the deadline cancels the attempt and leaves the next run clean', () => {
  const run = new CircuitTrial(route(0, 2, 3), () => null);
  fallBeforeGate(run);
  assert.equal(run.step(0.05, null), null);
  assert.equal(run.step(0.1, bike(1)), 'vehicle', 'the same bike returned at 30.05 s');
  assert.equal(run.step(0.1, bike(3.5)), null);
  assert.equal(run.status().phase, 'idle');
  assert.equal(run.bestMs, null);

  assert.equal(run.start(bike(3.5)), true);
  assert.equal(run.step(0.1, bike(-1)), null);
  assert.equal(run.step(0.08, bike(1)), 'go');
  assert.equal(run.step(0.1, bike(3.5)), 'record');
  assert.deepEqual(run.replay.splits, [0, 80, 120]);
});

test('a duplicate fall while already on foot cannot restart the recovery clock', () => {
  const run = new CircuitTrial(route(0, 2, 3), () => null);
  const id = fallBeforeGate(run);
  assert.equal(run.thrown(id), false);
  assert.equal(run.step(0.1, null), 'vehicle');
});

// Start at 70 ms and finish at 1220 ms, 20 ms into the final turn.
// Both frame rates sample the same path, with positive speed throughout.
for (const [name, alignment, rate, finishes] of [
  ['steady', .385, 0, true],
  ['turning into alignment', .325, .6, false],
  ['turning away', .370, -.6, true],
]) {
  test(`finish uses heading at the stripe at 10 and 40 fps: ${name}`, () => {
    for (const fps of [10, 40]) {
      const run = new CircuitTrial(route(0, 15, 28.75), () => null);
      const beforeTurn = Math.asin(alignment) - rate * .02;
      run.start(car(-1.75));
      for (let i = 1; i <= 1.3 * fps; i++) {
        const t = i / fps;
        const heading = t < 1.2 ? Math.PI / 2 + (beforeTurn - Math.PI / 2) * t / 1.2
          : beforeTurn + rate * (t - 1.2);
        run.step(1 / fps, { ...car(25 * (t - .07)), heading });
      }
      assert.equal(run.phase, finishes ? 'complete' : 'running', fps + ' fps');
      if (finishes) {
        assert.deepEqual(run.replay.splits, [0, 600, 1150]);
        assert.ok(Math.abs(Math.sin(run.replay.frames.at(-1).heading) - alignment) <= .0005);
      } else {
        assert.equal(run.next, 2);
        assert.equal(run.replay, null);
        assert.equal(run.bestMs, null);
      }
    }
  });
}

test('southbound finishes take the short turn across both sides of ±π', () => {
  const plan = route(0, 2);
  for (const gate of plan.gates) {
    gate.pos = [0, gate.pos[0]];
    gate.forward = [0, 1];
    gate.right = [-1, 0];
  }
  for (const sign of [-1, 1]) {
    const run = new CircuitTrial(plan, () => null);
    const heading = sign * (Math.PI - .1);
    run.start({ ...car(0, -1), heading });
    assert.equal(run.step(.08, { ...car(0, 1), heading }), 'go');
    assert.equal(run.step(.08, { ...car(0, 3), heading: -heading }), 'record');
    assert.ok(Math.abs(run.replay.frames.at(-1).heading - sign * Math.PI) <= .0005);
  }
});
