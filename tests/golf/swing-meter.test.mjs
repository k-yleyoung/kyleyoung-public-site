import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceMeter, createMeter, tapMeter, CLEAN_STRIKE_MS } from '../../public/golf/js/swing-meter.js';

function strike({ power = 0.76, offset = 0, frame = Infinity, putt = false, touch = false } = {}) {
  const meter = createMeter();
  let time = 100;
  tapMeter(meter, time, putt, touch);
  const lock = time + power * meter.riseMs;
  const runTo = (end) => { while (time + frame < end) advanceMeter(meter, time += frame); time = end; };
  runTo(lock);
  assert.equal(tapMeter(meter, lock, putt, touch), null);
  const beat = meter.beatMs;
  runTo(lock + beat + offset);
  return { shot: tapMeter(meter, time, putt, touch), beat };
}

test('event timestamps give the same swing at 144, 30 and 10 fps, or between all frames', () => {
  for (const frame of [1000 / 144, 1000 / 30, 100, Infinity]) {
    const { shot } = strike({ frame, offset: 12 });
    assert.ok(Math.abs(shot.power - 0.76) < 1e-9);
    assert.equal(shot.timing, 'Clean');
    assert.ok(shot.raw === 0);
  }
});

test('tap-ins keep a full strike beat and a forgiving center on mouse and touch', () => {
  for (const touch of [true, false]) {
    assert.equal(strike({ power: 0.04, putt: true, touch }).beat, strike({ power: 1, putt: true, touch }).beat);
    assert.ok(strike({ power: 0.04, putt: true, touch }).beat > 400);
    assert.ok(strike({ offset: -CLEAN_STRIKE_MS }).shot.raw === 0);
    const early = strike({ offset: -70 }).shot, late = strike({ offset: 70 }).shot;
    assert.ok(early.raw > 0 && early.raw < 1 && early.timing === 'Early');
    assert.equal(early.raw, -late.raw);
    assert.equal(late.timing, 'Late');
  }
});

test('a missed tap locks full power, crosses center, and yields a single late shot', () => {
  const m = createMeter();
  tapMeter(m, 10, false, false);
  const lock = 10 + m.riseMs * 1.1;
  assert.equal(advanceMeter(m, lock + m.beatMs), null);
  assert.ok(Math.abs(m.cursor) < 1e-9);
  assert.equal(m.phase, 2);
  assert.deepEqual(advanceMeter(m, lock + m.beatMs * 2 + 1), { power: 1.1, raw: -1, timing: 'Late' });
  assert.equal(advanceMeter(m, lock + 5000), null);
});
