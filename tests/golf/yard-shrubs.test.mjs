import assert from 'node:assert/strict';
import { test } from 'node:test';
import './three-register.mjs';

const { GeoBuffer, MAT } = await import('../../public/golf/js/houses.js');
const { buildSurveyedYardItem } = await import('../../public/golf/js/dale-yard.js');
const lin = () => [0.2, 0.3, 0.1];
function shrub(feature) {
  const buf = new GeoBuffer();
  buildSurveyedYardItem(buf, { kind: 'yard-shrub', c: [40, 60], colour: '#5f8038', ...feature }, () => 200, MAT, lin, () => {});
  const at = i => [buf.pos[i * 3], buf.pos[i * 3 + 1], buf.pos[i * 3 + 2]];
  return { buf, at, count: buf.pos.length / 3 };
}

test('a bush the size of a car is round and lumpy, not a ball of a few flat faces', () => {
  for (const [width, height] of [[5.4, 4.4], [3.3, 2.1], [2.2, 1.6]]) {
    const { buf, at, count } = shrub({ width, height }), name = `${width} x ${height}`;
    let longest = 0;
    for (let i = 0; i < buf.idx.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
      longest = Math.max(longest, Math.hypot(...at(buf.idx[i + a]).map((v, k) => v - at(buf.idx[i + b])[k])));
    }
    const outward = [];
    for (let i = 0; i < buf.idx.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => at(buf.idx[i + k])), u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      outward.push(n[0] * (a[0] - 40) + n[1] * (a[1] - 200 - height * .45) + n[2] * (a[2] - 60) > 0);
    }
    assert.ok(outward.every(Boolean), `${name}: every face looks outward`);
    assert.ok(longest < 1.45, `${name}: an edge of ${longest.toFixed(2)} m`);
    assert.ok(buf.idx.length / 3 < 420, `${name}: ${buf.idx.length / 3} triangles`);
    let low = 9, high = 0, reach = 0, top = 0;
    for (let i = 0; i < count; i++) {
      const [x, y, z] = at(i), light = buf.col[i * 3 + 1]; low = Math.min(low, light); high = Math.max(high, light);
      reach = Math.max(reach, Math.hypot(x - 40, z - 60)); top = Math.max(top, y - 200);
      assert.ok(Math.abs(Math.hypot(buf.nrm[i * 3], buf.nrm[i * 3 + 1], buf.nrm[i * 3 + 2]) - 1) < 1e-6, 'unit normals');
    }
    assert.ok(low < high * 0.6, `${name}: dark below, light above`);
    assert.ok(reach <= width / 2 * 1.04 + 1e-9 && reach > width / 2 * 0.93 && Math.abs(top - height) < 1e-9, `${name}: the surveyed size (${reach}, ${top})`);
  }
});

test('small and clipped bushes keep their few triangles', () => {
  for (const f of [{ width: 1.2, height: 0.9 }, { width: 2.6, height: 1.2, shape: 'clipped' }, { width: 3, height: 3.8, shape: 'cone' }]) {
    assert.ok(shrub(f).buf.idx.length / 3 <= 90, JSON.stringify(f));
  }
});
