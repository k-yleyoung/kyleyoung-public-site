import assert from 'node:assert/strict';
import test from 'node:test';
import { appendReplayFrame, readCircuitReplay, replayPose } from '../../public/golf/js/circuit-replay.js';
import { CircuitTrial } from '../../public/golf/js/circuit.js';

const origin = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, steer: 0 };

test('a dropped render frame lands on the current leg using recorded times', () => {
  const replay = { frames: [
    { ...origin, ms: 0 },
    { ...origin, ms: 100, x: 3 },
    { ...origin, ms: 500, x: 3, y: 1, z: -12, pitch: 0.25, roll: -0.125, steer: 0.5 },
    { ...origin, ms: 600, x: 6, y: 1, z: -12 },
  ] };
  assert.equal(replayPose(replay, 50).x, 1.5);
  assert.deepEqual(replayPose(replay, 400), {
    x: 3, y: 0.75, z: -9, heading: 0, pitch: 0.1875, roll: -0.09375, steer: 0.375,
  });
  assert.equal(replayPose(replay, 550).x, 4.5);
  assert.equal(replayPose(replay, 100).x, 3);
});

test('a long gap preserves the recorded direction of a roll still in progress', () => {
  const replay = { frames: [{ ...origin, ms: 0 }, { ...origin, ms: 500, roll: 4 }] };
  assert.equal(replayPose(replay, 250).roll, 2);
});

test('a roll settling back on its wheels does not flip the ghost upside down', () => {
  // The vehicle drops its accumulated whole turn when it lands.
  const replay = { frames: [{ ...origin, ms: 0, roll: 6.26 }, { ...origin, ms: 100 }] };
  const halfway = replayPose(replay, 50);
  assert.ok(Math.cos(halfway.roll) > 0.99, `roll was ${halfway.roll} rad`);
});

test('a short finish interval crosses the heading wrap and stops at the exact saved pose', () => {
  const run = { version: 1, course: 'bend', kind: 'car', splits: [0, 120], frames: [] };
  appendReplayFrame(run, 0, { ...origin, x: -2 });
  appendReplayFrame(run, 100, { ...origin, heading: 3.13 });
  const finish = { ...origin, z: 0.4, heading: -3.13 };
  appendReplayFrame(run, 120, finish, true);
  const saved = JSON.stringify(run);
  const replay = readCircuitReplay(() => ({ getItem: () => saved }), 'ghost', run.course, 2);
  const halfway = replayPose(replay, 110);
  assert.equal(halfway.z, 0.2);
  assert.ok(Math.abs(halfway.heading - Math.PI) < 1e-9);
  assert.deepEqual(replayPose(replay, 120), finish);
  assert.equal(replayPose(replay, 120.001), null);
  assert.equal(replayPose(replay, 10_000), null);
});

test('a mid-run teleport cancels the trial and discards the broken trace', () => {
  const gates = [0, 20].map(x => ({ pos: [x, 0], y: 0, halfWidth: 3, forward: [1, 0], right: [0, 1] }));
  const trial = new CircuitTrial({ gates }, () => null);
  const car = { ...origin, id: 'test', kind: 'car', health: 100, speed: 20, heading: Math.PI / 2 };
  trial.start({ ...car, x: -1 });
  assert.equal(trial.step(0.1, { ...car, x: 1 }), 'go');
  assert.equal(trial.step(0.1, { ...car, x: 101 }), 'moved');
  assert.equal(trial.trace, null);
  assert.equal(trial.replay, null);
  assert.equal(trial.ghost(), null);
});
