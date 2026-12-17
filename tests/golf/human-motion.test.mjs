import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceMotion, applyMotion, motionState, MOTION_LIMIT } from '../../public/golf/js/human-motion.js';

const blank = () => ({ torsoRx: 0, torsoRy: 0, headRx: 0, headRy: 0, roll: 0, headRoll: 0,
  armL: [0, 0, 0], armR: [0, 0, 0], elbowL: 0, elbowR: 0 });

function drive(steps, dt, at) {
  const m = motionState(0, 0);
  const trace = [];
  for (let i = 1; i <= steps; i++) {
    const { weight, heading, run = 0 } = at(i * dt);
    advanceMotion(m, { weight, run }, heading, i * dt);
    trace.push({ ...m });
  }
  return { m, trace };
}

test('stopping pitches the chest forward, overshoots and settles back to neutral', () => {
  const { m, trace } = drive(240, 1 / 60, (t) => ({ weight: t < 1 ? 1 : Math.max(0, 1 - (t - 1) * 4), heading: 0 }));
  const min = Math.min(...trace.map((s) => s.pitch));
  const max = Math.max(...trace.slice(60).map((s) => s.pitch));
  assert.ok(min < -0.02, `forward pitch on stop ${min}`);
  assert.ok(max > 0, 'spring recoils past neutral');
  assert.ok(Math.abs(m.pitch) < 0.005 && Math.abs(m.dip) < 0.002, 'settles at rest');
  assert.ok(m.idle > 2, 'counts idle time once stopped');
});

test('turning while walking leans into the turn and the head leads', () => {
  const { m } = drive(30, 1 / 60, (t) => ({ weight: 1, heading: 1.8 * t }));
  assert.ok(m.roll < -0.01, `roll ${m.roll}`);
  const p = blank();
  applyMotion(p, m, 0);
  assert.ok(p.headRy < p.torsoRy, 'head turns further than the chest');
});

test('offsets stay bounded under erratic input and frame rates', () => {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const m = motionState(0, 0);
  let t = 0;
  for (let i = 0; i < 4000; i++) {
    t += rnd() < 0.02 ? 0.4 : 0.004 + rnd() * 0.12;
    advanceMotion(m, { weight: rnd() < 0.5 ? 0 : 1, run: rnd() }, rnd() * 20 - 10, t);
    const p = blank();
    const dip = applyMotion(p, m, t, i);
    for (const v of [p.torsoRx, p.torsoRy, p.headRy, p.roll, p.armL[0], p.armR[0], dip]) assert.ok(Number.isFinite(v));
    assert.ok(Math.abs(m.pitch) <= MOTION_LIMIT.pitch && Math.abs(m.roll) <= MOTION_LIMIT.roll);
    assert.ok(Math.abs(m.twist) <= MOTION_LIMIT.twist && dip >= -MOTION_LIMIT.dip && dip <= 0.01);
  }
});

test('a teleport or long pause resets momentum instead of snapping', () => {
  const m = motionState(0, 0);
  advanceMotion(m, { weight: 1 }, 0, 0.016);
  advanceMotion(m, { weight: 0 }, 3, 5);
  assert.equal(m.pitch, 0);
  assert.equal(m.turn, 0);
  assert.equal(m.heading, 3);
});

test('idle breathing gently moves chest and shoulders while staying bounded', () => {
  const m = motionState(0, 0);
  for (let i = 1; i <= 120; i++) advanceMotion(m, { weight: 0, run: 0 }, 0, i / 60);
  const p0 = blank(), p1 = blank();
  applyMotion(p0, m, 0.5, 1);
  applyMotion(p1, m, 2.7, 1);
  assert.notEqual(p0.torsoRx, p1.torsoRx);
  assert.ok(Math.abs(p0.torsoRx) < 0.06 && Math.abs(p1.torsoRx) < 0.06);
});
