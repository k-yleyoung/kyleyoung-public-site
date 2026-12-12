import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesher, closeWheel } from '../../public/golf/js/vehicles-view.js';
import { addWheelBrake, BRAKE_DISC, BRAKE_HAT, DISC_X } from '../../public/golf/js/car-detail.js';

const near = (a, b) => Math.abs(a - b) < 1e-4;
function vertsOf(g, shade) {
  const { position: p, color: c } = g.attributes;
  const out = [];
  for (let i = 0; i < p.count; i++)
    if (near(c.getX(i), shade[0]) && near(c.getY(i), shade[1]) && near(c.getZ(i), shade[2])) out.push([p.getX(i), p.getY(i), p.getZ(i)]);
  return out;
}

test('alloy close wheels open onto a brake disc, barrel and valve within the triangle budget', () => {
  for (const kind of ['car', 'suv', 'pickup', 'rally']) {
    const g = closeWheel(kind);
    const { position, normal } = g.attributes;
    assert.ok(position.count / 3 <= 1050, kind + ' budget ' + position.count / 3);
    assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite), kind);
    const disc = vertsOf(g, BRAKE_DISC);
    assert.ok(disc.length > 0, kind + ' has disc');
    // Behind the spokes (which reach back to x=0.441) and well inside the tyre.
    for (const [x, y, z] of disc) {
      assert.ok(x < 0.441 && x > 0.3, kind + ' disc depth');
      assert.ok(Math.hypot(y, z) < 0.8, kind + ' disc radius');
    }
    assert.ok(vertsOf(g, BRAKE_HAT).length > 0, kind + ' hat');
    assert.ok(g.boundingBox.max.y < 1.01, kind);
    g.dispose();
  }
});

test('steel wheels keep the closed pressed dish without a brake disc', () => {
  for (const kind of ['police', 'truck']) {
    const g = closeWheel(kind);
    assert.equal(vertsOf(g, BRAKE_DISC).length, 0, kind);
    assert.ok(g.attributes.position.count / 3 <= 1050, kind);
    g.dispose();
  }
});

test('brake detail is compact, faces outboard and sits on distinct depth stations', () => {
  const m = new Mesher();
  addWheelBrake(m, 0.694, 'touring', 7);
  assert.equal(m.p.length / 9, 124);
  const s = new Mesher();
  addWheelBrake(s, 0.785, 'sport', 5);
  assert.equal(s.p.length / 9, 134);
  const g = m.build();
  const { position, normal } = g.attributes;
  let faces = 0;
  for (let i = 0; i < normal.count; i++) {
    const l = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
    assert.ok(Math.abs(l - 1) < 1e-3, 'unit normal');
  }
  for (let i = 0; i < position.count; i++) {
    if (near(position.getX(i), DISC_X)) {
      faces++;
      assert.ok(normal.getX(i) > 0.99, 'disc faces outboard');
    }
  }
  assert.ok(faces > 0);
  // Hat is raised off the friction face so the two never z-fight.
  const hat = vertsOf(g, BRAKE_HAT);
  assert.ok(hat.every(([x]) => x > DISC_X + 0.001));
  g.dispose();
});
