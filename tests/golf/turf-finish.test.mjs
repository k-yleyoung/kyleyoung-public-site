import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { TURF_DETAIL_GLSL, TURF_FINISH } from '../../public/golf/js/turf-detail.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const maskBand = (c, lo, mid, hi) => smooth(lo, mid, c) * (1 - smooth(mid, hi, c));

// JS mirror of mowSheen in turf-detail.js.
function mowSheen([bx, bz], [ex, ey, ez], stripe) {
  const run = [-bz, bx];
  const level = (ex * ex + ez * ez) * Math.max(run[0] ** 2 + run[1] ** 2, 1e-6);
  const along = level > 1e-6 ? Math.abs(ex * run[0] + ez * run[1]) / Math.sqrt(level) : 0;
  const grazing = 1 - Math.abs(ey) / Math.sqrt(Math.max(ex * ex + ey * ey + ez * ez, 1e-6));
  return 1 + TURF_FINISH.sheen * Math.max(-1, Math.min(1, stripe)) * (0.3 + 0.7 * along) * (0.3 + 0.7 * grazing ** 2);
}

test('golf finish stays subtle and never brightens or recolours surfaces strongly', () => {
  assert.ok(TURF_FINISH.sheen > 0 && TURF_FINISH.sheen <= 0.08);
  for (const key of ['collar', 'step', 'lipTurf', 'lipSand']) {
    const tone = TURF_FINISH[key];
    assert.equal(tone.length, 3);
    for (const c of tone) assert.ok(c >= 0.8 && c <= 1.0, `${key} ${c}`);
    assert.ok(Math.max(...tone) - Math.min(...tone) < 0.08, `${key} stays near neutral`);
  }
});

test('mowing sheen is strongest along the cut at a grazing view and faint from overhead', () => {
  const bands = [0.47, 0];
  const alongLow = mowSheen(bands, [0, 1.7, 40], 1) - 1;
  const acrossLow = mowSheen(bands, [40, 1.7, 0], 1) - 1;
  const overhead = mowSheen(bands, [0, 60, 0.01], 1) - 1;
  assert.ok(alongLow > acrossLow * 2 && acrossLow > 0);
  assert.ok(overhead < alongLow * 0.4);
  assert.ok(Math.abs(mowSheen(bands, [0, 1.7, 40], -1) - 1 + alongLow) < 1e-12, 'symmetric light and dark passes');
  assert.ok(mowSheen(bands, [0, 0, 0], 1) <= 1 + TURF_FINISH.sheen, 'degenerate eye vector is finite');
});

test('collar, step cut and bunker lip only touch mask transitions, not tees or interiors', () => {
  const collar = g => maskBand(g, 0.66, 0.84, 0.99);
  assert.equal(collar(148 / 255), 0, 'tee mask value is outside the collar band');
  assert.equal(collar(1), 0, 'putting surface interior untouched');
  assert.equal(collar(0), 0);
  assert.ok(collar(0.84) > 0.99);
  const step = r => maskBand(r, 0.06, 0.42, 0.8);
  assert.ok(step(1) === 0 && step(0) === 0 && step(18 / 255) < 0.01 && step(0.42) > 0.99);
  const lip = b => maskBand(b, 0.03, 0.22, 0.5);
  assert.ok(lip(0) === 0 && lip(1) === 0 && lip(0.22) > 0.99);
});

test('shader wiring is limited to the high-quality ground path and avoids reserved words', async () => {
  for (const name of ['mowSheen', 'maskBand', 'collarTone', 'stepCutTone', 'bunkerLipTurf', 'bunkerLipSand']) {
    assert.match(TURF_DETAIL_GLSL, new RegExp(`\\b${name}\\(`));
  }
  assert.doesNotMatch(TURF_DETAIL_GLSL, /\b(flat|sample|smooth)\s*[=;,)]/);
  assert.doesNotMatch(TURF_DETAIL_GLSL, /undefined|NaN/);
  const terrain = await readFile(new URL('../../public/golf/js/terrain.js', import.meta.url), 'utf8');
  const lines = terrain.split('\n');
  const stack = [];
  lines.forEach(line => {
    const t = line.trim();
    if (/^#if/.test(t)) stack.push(t);
    else if (t.startsWith('#endif')) stack.pop();
    else if (/\b(mowSheen|collarTone|stepCutTone|bunkerLipTurf|bunkerLipSand)\(/.test(t)) {
      assert.ok(stack.includes('#ifdef GROUND_MATERIALS'), `ungated finish call: ${t}`);
    }
  });
});
