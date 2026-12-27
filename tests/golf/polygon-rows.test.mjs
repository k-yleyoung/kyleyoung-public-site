// Filling an outline by rows (polygon-rows.js) finds the cells the point test finds.
import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';
import { eachInside, rowCrossings } from '../../public/golf/js/polygon-rows.js';
import { pointInPolygon } from '../../public/golf/js/world.js';

test('row by row the same cells are inside as point by point', () => {
  let seed = 3;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647, crossings = [];
  let inside = 0;
  for (let n = 0; n < 80; n++) {
    // Corners on half metres, so that rows run through corners and along edges; outlines that cross themselves too.
    const poly = Array.from({ length: 3 + n % 14 }, () => [Math.round(60 * random()) / 2, Math.round(60 * random()) / 2]);
    for (const [x0, cell] of [[-2, 1], [-1.3, .77]]) for (let j = 0; j < 44; j++) {
      const z = -1 + (j + .5) * cell, row = [], plain = [];
      eachInside(rowCrossings(poly, z, crossings), x0, cell, 1, 45, (i) => row.push(i));
      for (let i = 1; i < 45; i++) if (pointInPolygon(x0 + (i + .5) * cell, z, poly)) plain.push(i);
      assert.deepEqual(row, plain);
      inside += row.length;
    }
  }
  assert.ok(inside > 5000);
});
