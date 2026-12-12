import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { kennedyPhotoFit, kennedyPhotoIds } = await import('../../public/golf/js/kennedy-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const byId = new Map(w.course.buildings.map(b => [b.id, b]));
const ground = (x, z) => w.heightAt(x, z);
const allowed = new Set([612693807, 83417808, 690595645, 387999266, 186054660, 1018958409, 622702815, 992376628,
  407320550, 1061107593, 797449564, 516491493, 821104371, 262093971, 777885536]);
// Fits run on raw buildings, ahead of any other street fit.
const raw = id => {
  const b = byId.get(id);
  return b.fit?.streetReference ? { ...b, fit: undefined, style: { ...b.style, source: undefined } } : b;
};
const fitted = new Map(kennedyPhotoIds.map(id => [id, kennedyPhotoFit(raw(id))]));

test('Kennedy survey covers only listed ids, keeps measured geometry and stays near cameras', () => {
  assert.ok(kennedyPhotoIds.length >= 9);
  for (const id of kennedyPhotoIds) {
    assert.ok(allowed.has(id), String(id));
    const before = raw(id), b = fitted.get(id);
    assert.notEqual(b, before, String(id));
    assert.equal(b.poly, before.poly);
    assert.equal(b.roofParts, before.roofParts);
    assert.equal(b.style.source, 'seen');
    const { camera: [x, z], views, street } = b.fit.streetReference;
    assert.ok(street && views.length && views.every(n => Number.isInteger(n) && n >= 2571 && n <= 2607));
    assert.ok(b.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.equal(kennedyPhotoFit(b), b);
  }
  assert.equal(kennedyPhotoFit({ id: 1, kind: 'house' }).id, 1);
  const far = { ...raw(kennedyPhotoIds[0]), poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(kennedyPhotoFit(far), far);
});

test('south-side homes face JFK and photographed details are present', () => {
  for (const id of [690595645, 387999266, 1018958409, 407320550, 1061107593, 797449564])
    assert.equal(fitted.get(id).front, 0, String(id));
  assert.equal(fitted.get(516491493).front, byId.get(516491493).front);
  const feats = id => fitted.get(id).fit.features;
  assert.ok(feats(407320550).some(f => f.kind === 'porch' && f.railing && f.columns === 5));
  assert.ok(feats(1061107593).some(f => f.kind === 'garage-door'));
  assert.ok(feats(516491493).filter(f => f.kind === 'window' && f.shutters).length >= 3);
  assert.ok(feats(797449564).some(f => f.kind === 'chimney'));
  assert.equal(fitted.get(690595645).style.roofMaterial, 'metal');
});

test('Kennedy meshes build without warnings within near/far budgets', () => {
  for (const b of fitted.values()) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], `${b.id} ${lod}`);
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), String(b.id));
      assert.ok(mesh.mat.every(m => m !== undefined), String(b.id));
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), `${b.id} ${lod} ${built.triangles}`);
    }
  }
});
