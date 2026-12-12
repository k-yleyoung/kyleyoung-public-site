import test from 'node:test';
import assert from 'node:assert/strict';
import { TOUCH_STICK, isModifier, shapeStick } from '../../public/golf/js/control-feel.js';
import { releaseAfterMeta } from '../../public/golf/js/input.js';
import { touchStick } from '../../public/golf/js/touch.js';

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

test('radial stick shaping ignores tremor, saturates at the outer ring and keeps direction', () => {
  assert.deepEqual(shapeStick(0.05, -0.05, { deadZone: 0.1 }), { x: 0, y: 0 });
  assert.deepEqual(shapeStick(NaN, undefined), { x: 0, y: 0 });
  const full = shapeStick(0.6, 0.8, { deadZone: 0.1, outer: 0.9 });
  near(Math.hypot(full.x, full.y), 1);
  near(full.x / full.y, 0.75);
  const beyond = shapeStick(3, 4, { deadZone: 0.1, outer: 0.9 });
  near(Math.hypot(beyond.x, beyond.y), 1);
  const half = shapeStick(0.5, 0, { deadZone: 0.1, outer: 0.9 });
  near(half.x, 0.5);
  // Output is continuous just past the dead zone (no jump to a minimum speed).
  assert.ok(shapeStick(0.101, 0, { deadZone: 0.1 }).x < 0.01);
});

test('touch steering keeps its established response; walking gets a dead zone and an easy full tilt', () => {
  const R = 46;
  for (const dx of [-60, -46, -30, -6, 0, 5, 20, 46, 80]) {
    const length = Math.abs(dx / R);
    const dz = 0.13;
    const legacy = length <= dz ? 0 : Math.sign(dx) * (Math.min(length, 1) - dz) / (1 - dz);
    const now = touchStick(dx, 30, R, true);
    near(now.x, legacy);
    assert.equal(now.y, 0);
  }
  assert.deepEqual(touchStick(3, -3, R, false), { x: 0, y: 0 });
  const walk = touchStick(0, -R * 0.92, R, false);
  near(walk.y, -1);
  const stroll = touchStick(0, -R * 0.5, R, false);
  assert.ok(stroll.y < -0.4 && stroll.y > -0.6);
  assert.equal(TOUCH_STICK.steer.deadZone, 0.13);
});

test('releasing Command clears keys macOS never sent keyups for, keeping modifiers and mouse buttons', () => {
  const keys = new Set(['KeyW', 'ShiftLeft', 'ArrowLeft', 'Mouse0', 'AltRight', 'Space']);
  assert.deepEqual([...releaseAfterMeta(keys)].sort(), ['AltRight', 'Mouse0', 'ShiftLeft']);
  assert.ok(isModifier('MetaLeft') && isModifier('ControlRight') && !isModifier('KeyS') && !isModifier('Space'));
});
