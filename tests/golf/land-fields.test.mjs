// The fields round town (land-fields.js), the colour of open land (land-grade.js) and the crop
// rows that follow the outlines (field-crops.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';
import { FIELD_GLSL, hasLandFields, landFields, paintFields } from '../../public/golf/js/land-fields.js';
import { LAND_GRADE_GLSL } from '../../public/golf/js/land-grade.js';
import { rowSpans } from '../../public/golf/js/field-crops.js';
import { SCENIC_GLSL } from '../../public/golf/js/terrain.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async url => new Response(await readFile(new URL(url))));
const at = (x, z) => landFields().find(f => pointInPolygon(x, z, f.poly))?.kind ?? null;
const middle = f => {
  // A point well inside the outline: the middle of the longest row through it.
  let best = null;
  for (let v = f.minZ + 4; v < f.maxZ; v += 8) {
    const e = rowSpans(f.poly, true, v);
    for (let i = 0; i + 1 < e.length; i += 2) if (!best || e[i + 1] - e[i] > best[2]) best = [(e[i] + e[i + 1]) / 2, v, e[i + 1] - e[i]];
  }
  return best;
};

test('fields stand where the photos have them, and only on open ground', () => {
  assert.ok(hasLandFields(world.course));
  const fields = landFields();
  assert.ok(fields.length > 180);
  const kinds = new Set(fields.map(f => f.kind));
  for (const kind of ['corn', 'soybeans', 'tilled', 'stubble', 'pasture', 'hay']) assert.ok(kinds.has(kind), kind);
  for (const f of fields.filter(f => ['corn', 'soybeans', 'tilled', 'stubble'].includes(f.kind))) {
    for (const b of world.course.buildings) {
      if (b.poly.some(([x, z]) => pointInPolygon(x, z, f.poly))) assert.fail(`${b.name || b.kind} at ${b.poly[0]} stands in ${f.kind}`);
    }
    const [x, z] = middle(f);
    assert.equal(world.waterAt?.(x, z) ?? null, null, `${f.kind} in water at ${x}, ${z}`);
  }
});

test('no yard at the edge of town is cropland (photo 4861)', () => {
  const crops = landFields().filter(f => ['corn', 'soybeans', 'tilled', 'stubble'].includes(f.kind));
  assert.equal(at(-806, 2160), null);
  const homes = world.course.buildings.filter(b => b.kind === 'house');
  let yards = 0;
  for (const h of homes) {
    const x = h.poly.reduce((a, p) => a + p[0], 0) / h.poly.length, z = h.poly.reduce((a, p) => a + p[1], 0) / h.poly.length;
    for (const [dx, dz] of [[14, 0], [-14, 0], [0, 14], [0, -14]]) {
      yards++;
      const f = crops.find(f => x + dx > f.minX && x + dx < f.maxX && z + dz > f.minZ && z + dz < f.maxZ && pointInPolygon(x + dx, z + dz, f.poly));
      assert.ok(!f, `the yard of the house at ${x | 0}, ${z | 0} is ${f?.kind}`);
    }
  }
  assert.ok(yards > 8000);
});

test('painting replaces the atlas crop marks and codes kind and rows', () => {
  const calls = [];
  const ctx = new Proxy({ canvas: { width: 2112, height: 1920 } }, {
    get: (t, k) => k in t ? t[k] : (...a) => calls.push([k, ...a]),
    set: (t, k, v) => { t[k] = v; calls.push(['=' + k, v]); return true; },
  });
  paintFields(ctx, world, [10, 20, 30, 40]);
  const names = calls.map(c => c[0]);
  assert.deepEqual(calls.find(c => c[0] === 'rect'), ['rect', 10, 20, 30, 40]);
  assert.ok(names.indexOf('clip') < names.indexOf('fillRect'));
  assert.deepEqual(calls.find(c => c[0] === 'fillRect'), ['fillRect', 10, 20, 30, 40]);
  assert.equal(calls.find(c => c[0] === '=globalCompositeOperation')[1], 'multiply');
  assert.equal(names.filter(n => n === 'fill').length, landFields().length);
  const colours = new Set(calls.filter(c => c[0] === '=fillStyle').map(c => c[1]));
  assert.ok(colours.has('rgb(255, 0, 255)') && colours.has('rgb(0, 0, 255)') && colours.has('rgb(255, 0, 204)'));
  // Any other map keeps its own atlas.
  calls.length = 0;
  paintFields(ctx, { bounds: world.bounds, course: { origin: { e: 1, n: 2 } } });
  assert.equal(calls.length, 0);
});

test('a row is cut to the stretches inside its field', () => {
  const u = [[0, 0], [100, 0], [100, 60], [70, 60], [70, 20], [30, 20], [30, 60], [0, 60]];
  assert.deepEqual(rowSpans(u, true, 10), [0, 100]);
  assert.deepEqual(rowSpans(u, true, 40), [0, 30, 70, 100]);
  assert.deepEqual(rowSpans(u, false, 50), [0, 20]);
  assert.deepEqual(rowSpans(u, true, 80), []);
});

test('one grade colours the tiles, the scenic land and the ends of the roads, without a texture', () => {
  assert.ok(SCENIC_GLSL.includes(LAND_GRADE_GLSL));
  assert.match(SCENIC_GLSL, /return landColour\(texture2D\(tScenic/);
  for (const glsl of [LAND_GRADE_GLSL, FIELD_GLSL]) assert.doesNotMatch(glsl, /sampler2D|texture/);
});
