import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './three-register.mjs';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { eastpolkPhotoFit, eastpolkPhotoIds } from '../../public/golf/js/eastpolk-photo-homes.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(root.href, null, async (url) => new Response(readFileSync(new URL(url))));
const byId = new Map(world.course.buildings.map((b) => [b.id, b]));
// Runs ahead of the other street fits, so start from an unfitted copy.
const raw = (id) => {
  const b = byId.get(id);
  return b.fit?.streetReference ? { ...b, fit: undefined } : b;
};
const fitted = new Map(eastpolkPhotoIds.map((id) => [id, eastpolkPhotoFit(raw(id))]));
const allowed = [557833332, 243591894, 158002714, 397134267, 587711816, 1025193971, 841527944,
  1064554256, 281050553, 56276924, 718273144, 113592257];

test('East Polk fits only the requested homes, near their cameras, keeping measured plans', () => {
  assert.ok(eastpolkPhotoIds.length >= 9);
  assert.equal(new Set(eastpolkPhotoIds).size, eastpolkPhotoIds.length);
  assert.ok(eastpolkPhotoIds.every((id) => allowed.includes(id)));
  for (const [id, b] of fitted) {
    const src = raw(id);
    const { camera: [x, z], views, street } = b.fit.streetReference;
    assert.ok(street && views.length > 0 && views.every((n) => Number.isInteger(n) && n >= 2475 && n <= 2509), String(id));
    assert.ok(b.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.equal(b.style.source, 'seen');
    assert.deepEqual(b.poly, src.poly);
    assert.deepEqual(b.roofParts, src.roofParts);
    assert.equal(eastpolkPhotoFit(b), b, 'idempotent');
    const kinds = b.fit.features.map((f) => f.kind);
    for (const k of ['window', 'downspout']) assert.ok(kinds.includes(k), `${id} ${k}`);
    assert.ok(kinds.includes('door'), `${id} door`);
  }
  const moved = { ...raw(eastpolkPhotoIds[0]), poly: [[1, 2], [0, 0], [2, 0]] };
  assert.equal(eastpolkPhotoFit(moved), moved);
  const other = { id: 1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(eastpolkPhotoFit(other), other);
});

test('photo-specific forms: turret spire, re-pitched gables, carport drive, west entry', () => {
  const f = (id) => fitted.get(id).fit;
  assert.ok(f(587711816).parts.some((p) => p.type === 'spire'));
  assert.equal(f(158002714).parts[0].type, 'gable');
  assert.equal(f(1025193971).parts[0].type, 'gable');
  assert.equal(fitted.get(1025193971).front, 4.694);
  assert.ok(fitted.get(243591894).driveway || raw(243591894).driveway);
  assert.ok(f(1064554256).features.some((g) => g.kind === 'garage-door' && g.face === 'front'));
  assert.ok(f(281050553).features.some((g) => g.kind === 'garage-door' && g.face === 'left'));
  assert.ok(f(718273144).features.some((g) => g.kind === 'chimney' && g.height > 7.9));
  assert.ok(f(158002714).features.some((g) => g.kind === 'porch' && g.postBase));
});

test('East Polk meshes are clean and within LOD budgets', () => {
  for (const [id, b] of fitted)
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const result = buildBuilding(mesh, b, { ground: world.heightAt.bind(world), yardWorld: world, lod });
      assert.deepEqual(result.warnings, [], `${id} ${lod}`);
      assert.ok(result.triangles > 0 && result.triangles <= (lod === 'far' ? 60 : 1500), `${id} ${lod} ${result.triangles}`);
      for (const attr of [mesh.pos, mesh.nrm, mesh.col, mesh.uv]) assert.ok(attr.every(Number.isFinite), `${id} ${lod}`);
      assert.ok(mesh.idx.every((i) => i >= 0 && i < mesh.mat.length), `${id} ${lod} material`);
    }
});

test('the tallest point of the Polk Victorian stays at the corner spire in the distance', () => {
  const home = fitted.get(587711816);
  const spire = home.fit.parts.find(p => p.type==='spire');
  const mesh = new GeoBuffer();
  buildBuilding(mesh,home,{ground:world.heightAt.bind(world),yardWorld:world,lod:'far'});
  const peak = Math.max(...mesh.pos.filter((_,i)=>i%3===1));
  assert.ok(Math.abs(peak-spire.datum-spire.ridge)<.01);
});
