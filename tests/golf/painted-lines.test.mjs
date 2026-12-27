import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { GeoBuffer, MAT, buildingMaterial } from '../../public/golf/js/houses.js';
import { LINE_GROUND, paintedLine, stripeOf } from '../../public/golf/js/painted-lines.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';

const flat = (surveyedPavement = [], roads = []) => ({ heightAt: () => 2, surfaceAt: () => 0, course: { buildings: [], junctions: [], roads, features: { surveyedPavement } } });

test('a painted line carries its own middle and direction, whichever way it runs', () => {
  for (const [a, b] of [[[0, 0], [5, 0]], [[0, 0], [0, 5]], [[3, 4], [-1, 9]], [[3, 4], [-2, -3]]]) {
    const buf = new GeoBuffer();
    paintedLine(buf, () => 2, a, b, 0.067, 0.05, [1, 1, 1], MAT.PARKING_PAINT, LINE_GROUND.concrete);
    assert.ok(buf.triangles >= 2);
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let i = 0; i < buf.pos.length / 3; i++) {
      const [x, y, z] = buf.pos.slice(3 * i, 3 * i + 3), [across, mark] = buf.uv.slice(2 * i, 2 * i + 2);
      assert.equal(Math.floor(mark / 1000), LINE_GROUND.concrete);
      const turn = mark % 1000, off = (x - a[0]) * Math.cos(turn) + (z - a[1]) * Math.sin(turn);
      assert.ok(Math.abs(off - across) < 1e-3 && Math.abs(Math.abs(across) - 0.067) < 1e-9, 'uv.x is the distance from the middle line');
      assert.ok(Math.abs(Math.cos(turn) * (b[0] - a[0]) + Math.sin(turn) * (b[1] - a[1])) < 1e-3 * length, 'the way across');
      assert.ok(Math.abs(y - 2.05) < 1e-9 && buf.nrm[3 * i + 1] > 0.99);
    }
  }
});

test('a thin stripe is a line, any other shape keeps its corners', () => {
  const { a, b, half } = stripeOf([[10, 0], [10.12, 0], [10.24, 5.2], [10.12, 5.2]]);
  assert.ok(Math.abs(half - 0.06) < 0.002 && Math.abs(a[0] - 10.06) < 1e-9 && Math.abs(b[1] - 5.2) < 1e-9);
  assert.ok(Math.abs(stripeOf([[0, 0], [5.4, 0], [5.4, 0.12], [0, 0.12]]).half - 0.06) < 1e-9);
  for (const poly of [[[0, 0], [1, 0], [1, 1], [0, 1]], [[0, 0], [0.4, 0], [0.4, 5], [0, 5]], [[0, 0], [0.1, 0], [0.1, 0.3], [0, 0.3]], [[0, 0], [0.1, 0], [0.05, 5]]]) assert.equal(stripeOf(poly), null);
});

test('stall lines know the surveyed slab under them, and paint in the far south of town is not taken for a line', () => {
  const slab = { material: 'concrete', poly: [[0, 0], [20, 0], [20, 20], [0, 20]] };
  const on = { material: 'stall-paint', poly: [[4, 4], [4.12, 4], [4.12, 9], [4, 9]] }, off = { material: 'stall-paint', poly: [[40, 4], [40.12, 4], [40.12, 9], [40, 9]] };
  const box = { material: 'stall-paint', poly: [[0, 3700], [2, 3700], [2, 3702], [0, 3702]] };
  const world = flat([slab, on, off, box]), items = [...planStreets(world, () => 'tile').values()].flat().filter((item) => item.material === 'stall-paint');
  assert.deepEqual(items.map(({ ground }) => ground), [LINE_GROUND.concrete, LINE_GROUND.lot, LINE_GROUND.lot]);
  const marks = items.map((item) => { const buf = new GeoBuffer(); buildStreetItems(buf, world, [item]); assert.ok(buf.triangles); return Math.floor(buf.uv[1] / 1000); });
  assert.deepEqual(marks, [LINE_GROUND.concrete, LINE_GROUND.lot, 0]);
});

test('the building material widens a line to a pixel and paints only its share', () => {
  const { vertexShader, fragmentShader } = buildingMaterial({ bounds: { minX: 0, maxX: 1, minZ: 0, maxZ: 1 } });
  assert.match(vertexShader, /wp\.xz \+= across \* grow;[\s\S]*vWorld = wp\.xyz;/);
  assert.match(fragmentShader, /col = mix\(ground, col, paintedShare\(vUv\.x, vLine\)\)/);
  assert.doesNotMatch(fragmentShader, /\bdiscard\b/, 'every wall in town would lose its early depth test');
});
