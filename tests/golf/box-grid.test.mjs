// Looking boxes up by place (box-grid.js) finds what asking every box finds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { boxGrid, boxOf } from '../../public/golf/js/box-grid.js';

test('a point finds every box around it, lowest first', () => {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const boxes = Array.from({ length: 300 }, () => { const x = 2000 * random() - 1000, z = 2000 * random() - 1000; return [x, z, x + 150 * random(), z + 90 * random()]; });
  const near = boxGrid(boxes);
  for (let i = 0; i < 3000; i++) {
    const x = 2200 * random() - 1100, z = 2200 * random() - 1100;
    const found = near(x, z);
    assert.deepEqual(found.filter((n) => x >= boxes[n][0] && x <= boxes[n][2] && z >= boxes[n][1] && z <= boxes[n][3]),
      boxes.map((_, n) => n).filter((n) => x >= boxes[n][0] && x <= boxes[n][2] && z >= boxes[n][1] && z <= boxes[n][3]));
  }
  assert.deepEqual(boxOf([[3, 4], [-1, 9]]), [-1, 4, 3, 9]);
  assert.deepEqual(boxGrid([boxOf(null)])(0, 0), []);
});
