import assert from 'node:assert/strict';
import test from 'node:test';
import { DisplayQuality } from '../../public/golf/js/display-quality.js';

function feed(display, fps, seconds) {
  const ratios = [];
  for (let frame = 0; frame < fps * seconds; frame++) {
    const ratio = display.sample(1 / fps);
    if (ratio !== null) ratios.push(ratio);
  }
  return ratios;
}

test('drawing buffer respects both the selected preset and the maximum pixel count on large monitors', () => {
  const high = new DisplayQuality('high', 2);
  assert.equal(high.resize(1920, 1080, 2), 2);
  assert.equal(high.resize(3840, 2160, 2), 1);
  assert.equal(high.resize(1280, 750, 1.25), 1.25);
  const low = new DisplayQuality('low', 1);
  assert.equal(low.resize(1200, 700, 3), 1);
  assert.ok(low.resize(3840, 2160, 2) ** 2 * 3840 * 2160 <= 3_686_400);
});

test('resolution adjusts for sustained slow frames and recovers after smooth play', () => {
  const display = new DisplayQuality('high', 2);
  display.resize(1500, 950, 2);
  assert.deepEqual(feed(display, 60, 3), []);
  assert.deepEqual(feed(display, 30, 1), [], 'a short stall does not resize the canvas');
  display.suspend();
  assert.deepEqual(feed(display, 32, 3), [1.75]);
  assert.deepEqual(feed(display, 60, 3), []);
  assert.deepEqual(feed(display, 60, 4), [2]);
});

test('menu time and inactive tab gaps cannot trigger a sudden drop', () => {
  const display = new DisplayQuality('medium', 1.5);
  display.resize(1100, 680, 2);
  feed(display, 30, 1.8);
  display.suspend();
  assert.equal(display.sample(2.5), null);
  assert.deepEqual(feed(display, 60, 3), []);
  assert.equal(display.ratio, 1.5);
});
