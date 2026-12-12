import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { makeLeafTexture, nearCrownParts } from '../../public/golf/js/tree-foliage.js';

test('the leaf atlas keeps gaps for the sky and provides distinct needles, twigs and broad leaves', () => {
  const first = makeLeafTexture();
  const second = makeLeafTexture();
  try {
    const { data, width, height } = first.image;
    assert.deepEqual(data, second.image.data);
    assert.ok(width * height <= 256 * 256);
    for (const channel of [0, 2]) {
      let cover = 0, twigs = 0, tips = 0;
      for (let i = channel; i < data.length; i += 4) {
        if (data[i] < 105) continue;
        cover++;
        if (data[i + 1] < 100) twigs++;
        if (data[i + 1] > 227) tips++;
      }
      assert.ok(cover > .24 * width * height && cover < .48 * width * height);
      assert.ok(twigs > 100 && tips > 100);
    }
  } finally { first.dispose(); second.dispose(); }
});

test('leaf sprays keep their height envelope and original triangle budgets', () => {
  for (const shape of ['round', 'oval', 'conifer', 'spreading', 'domed']) {
    for (const low of [true, false]) {
      const parts = nearCrownParts(shape, low);
      const triangles = parts.reduce((sum, p) => sum + p.index.count / 3, 0);
      assert.ok(triangles <= (shape === 'conifer' ? 318 : low ? 232 : 408));
      const blades = parts.at(-1);
      const { position, normal } = blades.attributes;
      for (let i = 0; i < position.count; i++) {
        assert.ok(Math.abs(position.getY(i)) <= 1);
        assert.ok(Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < .0001);
      }
      parts.forEach(part => part.dispose());
    }
  }
});
