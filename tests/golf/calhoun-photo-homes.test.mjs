import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { calhounPhotoFit, calhounPhotoIds } = await import('../../public/golf/js/calhoun-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const rawById = new Map(w.course.buildings.map(b => [b.id, { ...b, fit: undefined }]));
const fitted = new Map(calhounPhotoIds.map(id => [id, calhounPhotoFit(rawById.get(id))]));

test('Calhoun fits cover the identified homes and stay within the camera guard', () => {
  assert.equal(calhounPhotoIds.length, 8);
  assert.ok(!calhounPhotoIds.includes(987175151));
  for (const [id, b] of fitted) {
    const source = rawById.get(id);
    assert.notEqual(b, source, String(id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.equal(street, 'Calhoun Street');
    assert.ok(b.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n >= 2525 && n <= 2544));
    assert.equal(b.style.source, 'seen');
    for (const key of ['poly', 'roofParts', 'front']) assert.equal(b[key], source[key]);
    assert.equal(calhounPhotoFit(b), b);
    for (const f of b.fit.features) {
      assert.ok(f.kind, String(id));
      if (['window', 'door', 'downspout', 'lantern'].includes(f.kind)) assert.ok(f.face, `${id} ${f.kind}`);
    }
  }
});

test('ignores foreign, non-house and distant buildings', () => {
  const other = { id: 1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(calhounPhotoFit(other), other);
  const shed = { ...rawById.get(15582259), kind: 'garage' };
  assert.equal(calhounPhotoFit(shed), shed);
  const far = { ...rawById.get(15582259), poly: [[0, 0], [4, 0], [4, 4], [0, 4]] };
  assert.equal(calhounPhotoFit(far), far);
});

test('corner entrances, chimneys, roof correction and approaches match the photos', () => {
  const feats = id => fitted.get(id).fit.features;
  assert.ok(feats(747167956).some(f => f.kind === 'porch' && f.face === 'right' && f.roof === 'gable'));
  assert.ok(feats(747167956).some(f => f.kind === 'door' && f.face === 'right'));
  assert.ok(feats(747167956).some(f => f.kind === 'chimney'));
  assert.ok(feats(293335930).some(f => f.kind === 'porch' && f.face === 'left' && f.roof === 'shed'));
  assert.ok(feats(256632049).some(f => f.kind === 'porch' && f.railing));
  assert.equal(fitted.get(947556994).fit.parts[0].ridgeDir, 3.13);
  assert.equal(fitted.get(1008324865).style.roofMaterial, 'metal');
  assert.equal(fitted.get(718940138).style.roofMaterial, 'metal');
  assert.equal(fitted.get(256632049).driveway.material, 'gravel');
  assert.ok(fitted.get(15582259).driveway.path.length === 3);
  assert.ok(fitted.get(558740915).entryWalk.path.length === 3);
});

test('Calhoun meshes are finite, warning-free and within near/far budgets', () => {
  for (const [id, b] of fitted) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], `${id} ${lod}`);
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), String(id));
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(mesh.mat.every(m => m !== undefined), String(id));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), `${id} ${lod} ${built.triangles}`);
    }
  }
});
