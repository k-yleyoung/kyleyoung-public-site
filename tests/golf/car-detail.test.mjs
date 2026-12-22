import test from 'node:test';
import assert from 'node:assert/strict';
import { closeWheel, vehicleGeometry } from '../../public/golf/js/vehicles-view.js';
import { BRAKE_DISC, BRAKE_HAT, DISC_X, WHEEL_PART, WHEEL_STYLES } from '../../public/golf/js/car-wheel.js';
import { weldVertices } from '../../public/golf/js/weld-vertices.js';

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

test('every wheel style is compact, faces outboard and tells the shader what each part is', () => {
  for (const [style, S] of Object.entries(WHEEL_STYLES)) {
    const g = closeWheel(style), { position: p, normal: n, aWheel } = g.attributes;
    assert.ok(p.count / 3 <= 640, `${style} ${p.count / 3} triangles`);
    assert.equal(aWheel.count, p.count, style);
    const parts = new Set(aWheel.array);
    assert.ok(parts.has(WHEEL_PART.TYRE + (S.blocks ? 7 : 0)), style + ' tyre');
    assert.equal(parts.has(WHEEL_PART.HUB + S.lugs), !S.cover, style + ' lug nuts');
    assert.equal(parts.has(WHEEL_PART.DISC), !S.steel, style + ' brake disc');
    for (let i = 0; i < p.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, style + ' unit normal');
    g.dispose();
  }
});

test('the brake disc faces outboard and its hat stands off it, so the two never z-fight', () => {
  for (const kind of ['car', 'rally']) {
    const g = closeWheel(kind), { position: p, normal: n, aWheel } = g.attributes;
    let faces = 0;
    for (let i = 0; i < p.count; i++) {
      if (aWheel.getX(i) !== WHEEL_PART.DISC) continue;
      faces++;
      assert.ok(near(p.getX(i), DISC_X) && n.getX(i) > 0.99, kind + ' disc faces outboard');
    }
    assert.ok(faces > 0, kind);
    assert.ok(vertsOf(g, BRAKE_HAT).every(([x]) => x > DISC_X + 0.001), kind + ' hat');
    g.dispose();
  }
});

test('welding shares equal vertices and leaves every triangle as it was', () => {
  const plain = vehicleGeometry('car', undefined, 'mid'), welded = weldVertices(vehicleGeometry('car', undefined, 'mid'));
  const index = welded.index.array;
  assert.equal(index.length, plain.attributes.position.count);
  assert.ok(welded.attributes.position.count < index.length * .6, `${welded.attributes.position.count} of ${index.length} vertices left`);
  for (const [name, a] of Object.entries(plain.attributes)) {
    const b = welded.attributes[name];
    assert.equal(b.normalized, a.normalized, name);
    for (let i = 0; i < index.length; i++) for (let k = 0; k < a.itemSize; k++) if (a.array[i * a.itemSize + k] !== b.array[index[i] * a.itemSize + k]) assert.fail(name + ' ' + i);
  }
  assert.equal(weldVertices(welded), welded, 'an indexed shape is left alone');
  plain.dispose();
  welded.dispose();
});
