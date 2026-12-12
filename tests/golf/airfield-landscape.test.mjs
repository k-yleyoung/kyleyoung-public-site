import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesher } from '../../public/golf/js/vehicles-view.js';
import { airfieldLandscape, airfieldMesh } from '../../public/golf/js/airfield-landscape.js';

test('flight scenery stays outside the city, below the runway and apron, and fills both sides of the field', () => {
  const m = new Mesher();
  airfieldLandscape(m);
  let north = 0,
    south = 0,
    highest = -Infinity,
    minX = Infinity,
    maxX = -Infinity;
  for (let i = 0; i < m.p.length; i += 3) {
    const x = m.p[i],
      y = m.p[i + 1],
      z = m.p[i + 2];
    assert.ok(Number.isFinite(x + y + z));
    if ((Math.abs(x) <= 905 && Math.abs(z) <= 21) || (Math.abs(x) <= 656 && z >= -234 && z <= -20))
      highest = Math.max(highest, y);
    if (y > 4 && z > 100 && z < 400) south++;
    if (y > 4 && z < -240 && z > -410) north++;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
  }
  assert.ok(highest < -0.19 && highest > -1, 'flat floor below all runway markings');
  assert.ok(minX >= -1665 && minX < -1600 && maxX > 2400);
  assert.ok(north > 1000 && south > 1000);
  assert.ok(m.p.length / 9 < 90000);
});

test('one textured airfield mesh keeps pre-existing ramp and subsequent hangars untinted and releases the grain map', () => {
  const m = new Mesher();
  const slab = () => m.box(3, 2, 5, 0, 1, 0, [0.12, 0.21, 0.39]);
  slab();
  airfieldLandscape(m);
  slab();
  const { geometry, material } = airfieldMesh(m);
  const { position, uv, normal } = geometry.attributes,
    map = material.map;
  assert.equal(uv.count, position.count);
  assert.equal(normal.count, position.count);
  for (const attr of [uv, normal]) assert.ok(attr.array.every(Number.isFinite));
  assert.ok(uv.array.some((v) => Math.abs(v) > 1));
  for (const k of [0, uv.count - 1]) {
    assert.equal(uv.getX(k) * map.image.width, 0.5);
    assert.equal(uv.getY(k) * map.image.height, 0.5);
  }
  assert.deepEqual([...map.image.data.slice(0, 4)], [255, 255, 255, 255]);
  let released = false;
  map.addEventListener('dispose', () => (released = true));
  geometry.dispose();
  material.dispose();
  assert.ok(released);
});
