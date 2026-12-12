import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { northmaplePhotoFit, northmaplePhotoIds } = await import('../../public/golf/js/northmaple-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const byId = new Map(w.course.buildings.map(b => [b.id, b]));
const ground = (x, z) => w.heightAt(x, z);
const refViews = new Set([2382, 2383, 2386, 2387, 2388, 2389, 2393, 2394, 2395, 2396, 2397, 2399, 2401, 2402, 2403, 2404, 2410]);
const allowed = [449954380, 708289095, 56405436, 481134152, 585479337, 78180668, 417848899,
  1066043372, 845271306, 357217706, 955589448, 655153298];

// Works before and after the module is wired into residential-photo-fits.js.
const fitted = id => {
  const b = byId.get(id);
  assert.ok(b, `building ${id} is loaded`);
  return b.fit?.streetReference ? b : northmaplePhotoFit(b);
};
const homes = northmaplePhotoIds.map(fitted);

test('only the requested buildings are fitted, from nearby source cameras', () => {
  assert.ok(northmaplePhotoIds.length >= 8 && northmaplePhotoIds.length <= 12);
  assert.ok(northmaplePhotoIds.every(id => allowed.includes(id)));
  assert.ok(!northmaplePhotoIds.includes(708289095), 'cleared lot stays unfitted');
  for (const b of homes) {
    const { camera: [x, z], views, street } = b.fit.streetReference;
    assert.ok(typeof street === 'string' && street.length > 0);
    assert.ok(b.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(b.id));
    assert.ok(views.length > 0 && views.every(v => Number.isInteger(v) && refViews.has(v)), String(b.id));
    assert.equal(b.style.source, 'seen');
    assert.equal(northmaplePhotoFit(b), b, 'idempotent');
  }
});

test('fit keeps measured outlines and ignores unrelated or misplaced buildings', () => {
  const raw = byId.get(481134152);
  const base = raw.fit?.streetReference ? { ...raw, fit: null, style: { ...raw.style, source: undefined } } : raw;
  const out = northmaplePhotoFit(base);
  for (const key of ['poly', 'roofParts']) assert.equal(out[key], base[key]);
  const moved = { ...base, poly: base.poly.map(([x, z]) => [x + 400, z]) };
  assert.equal(northmaplePhotoFit(moved), moved);
  const other = { ...base, id: 1 };
  assert.equal(northmaplePhotoFit(other), other);
});

test('observed corrections: 11th St front, duplex cross gable, carport, garages', () => {
  const get = id => homes.find(b => b.id === id);
  assert.ok(Math.abs(get(417848899).front - Math.PI) < 1e-9);
  const duplex = get(585479337).fit;
  assert.equal(duplex.parts.length, 2);
  assert.ok(duplex.parts.some(p => Math.abs(p.ridgeDir) < .1));
  assert.ok(get(845271306).fit.features.some(f => f.kind === 'porch' && f.face === 'right' && f.columns === 4));
  for (const id of [56405436, 481134152, 78180668, 417848899]) {
    assert.ok(get(id).fit.features.some(f => f.kind === 'garage-door'), String(id));
  }
  assert.ok(get(481134152).fit.features.some(f => f.kind === 'chimney'));
});

test('meshes are finite, warning-free and within near/far budgets', () => {
  for (const b of homes) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], `${b.id} ${lod}`);
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), String(b.id));
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(mesh.mat.every(m => m !== undefined && m !== null), `${b.id} material`);
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), `${b.id} ${lod} ${built.triangles}`);
    }
  }
});
