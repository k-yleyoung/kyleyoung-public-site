import test from 'node:test';
import assert from 'node:assert/strict';
import { CircuitTrial } from '../../public/golf/js/circuit.js';
import { replayPose } from '../../public/golf/js/circuit-replay.js';

const plan = {
  id: 'ghost-frame',
  gates: [0, 6, 12].map(z => ({ pos: [0, z], y: 0, forward: [0, 1], right: [1, 0], halfWidth: 2 })),
};
const car = (z, heading = Math.PI) => ({ id: 1, kind: 'car', health: 100, speed: 12, x: 0, y: 0, z, heading });

function record(seconds = 1) {
  const saved = new Map();
  const storage = () => ({ getItem: key => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) });
  const run = new CircuitTrial(plan, storage);
  run.start(car(0));
  assert.equal(run.step(seconds / 2, car(6)), 'go');
  // Turn across the ±π wrap between samples. The finish is halfway through the last step.
  assert.equal(run.step(0.05, car(6.6, -Math.PI)), 'gate');
  assert.equal(run.step(seconds - 0.1, car(17.4, -Math.PI)), 'record');
  assert.equal(saved.get(run.bestKey), String(seconds * 1000));
  assert.equal(run.ghost(), null);
  const trial = new CircuitTrial(plan, storage);
  assert.deepEqual(trial.replay.splits, [0, seconds * 500, seconds * 1000]);
  return { trial, saved, storage };
}

for (const [seconds, hz, rate = 1] of [
  [1, 60], [600, 144], [600, 60], [600, 144, 0.25], [600, 480, 0.3], [600, 600, 0.3],
]) {
  test(`ghost reaches its exact finish after ${seconds} s at ${hz} Hz (${rate}x)`, () => {
    const { trial, saved } = record(seconds);
    const original = new Map(saved);
    trial.start(car(0));
    const dt = rate / hz;
    const waiting = { ...car(0.2), speed: 0 };
    assert.equal(trial.step(dt, car(0.2)), 'go');
    for (let i = 1; i < seconds * hz / rate; i++) trial.step(dt, waiting);
    assert.equal(trial.next, 1);
    const ms = trial.elapsed * 1000;
    const finish = { x: 0, y: 0, z: 12, heading: -3.142, pitch: 0, roll: 0, steer: 0 };
    assert.deepEqual(replayPose(trial.replay, ms), finish, `playback at ${ms} ms`);
    assert.deepEqual(trial.ghost(), { ...finish, kind: 'car' });
    assert.equal(trial.step(0.000001, waiting), null);
    assert.equal(trial.ghost(), null);
    assert.equal(trial.step(1, car(23.8)), 'finish');
    assert.equal(trial.lastMs, seconds * 1000 + 500);
    assert.deepEqual(saved, original);
  });
}

test('restart, paused time and vehicle or course changes keep playback local to the run', () => {
  const { trial, storage } = record();
  assert.equal(replayPose(trial.replay, 0).z, 0);
  trial.start(car(0));
  trial.step(0.75, car(7));
  assert.equal(trial.ghost().z, 9);
  trial.start(car(-1), { restart: true });
  assert.equal(trial.ghost(), null);
  assert.equal(trial.step(0.25, car(1)), 'go');
  assert.equal(trial.ghost().z, 1.5);
  trial.step(0, car(9));
  assert.equal(trial.ghost().z, 1.5);
  assert.equal(trial.step(0.01, { ...car(1), id: 2 }), 'vehicle');
  assert.equal(trial.ghost(), null);
  const other = new CircuitTrial({ ...plan, id: 'another-course' }, storage);
  other.start(car(0));
  other.step(0.25, car(1));
  assert.equal(other.ghost(), null);
});

test('a microsecond before finish still interpolates and a microsecond after has no pose', () => {
  for (const seconds of [1, 600]) {
    const { trial } = record(seconds);
    const ms = seconds * 1000;
    const before = replayPose(trial.replay, ms - 0.001);
    const finish = replayPose(trial.replay, ms);
    assert.ok(Math.abs(before.z - (12 - 0.000012 / seconds)) < 1e-12);
    assert.equal(finish.heading, -3.142);
    assert.ok(Math.abs(before.heading - 2 * Math.PI - finish.heading) < 1e-8);
    assert.equal(replayPose(trial.replay, ms + 0.001), null);
  }
});
