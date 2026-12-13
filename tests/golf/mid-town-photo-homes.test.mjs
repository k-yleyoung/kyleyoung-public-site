import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { midTownPass, midTownPhotoIds } = await import('../../public/golf/js/mid-town-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);

const live = new Map(w.course.buildings.map(b => [b.id, b]));
// The live map already carries the photo layer; strip it to refit the measured building.
const unfitted = id => {
  const b = live.get(id);
  return { ...b, kind: b.kind === 'carport' ? 'garage' : b.kind, fit: undefined, style: { ...b.style, source: undefined } };
};
const raw = new Map(midTownPhotoIds.map(id => [id, unfitted(id)]));
const fitted = midTownPhotoIds.map(id => midTownPass.fit(raw.get(id)));
const byId = id => fitted[midTownPhotoIds.indexOf(id)];

test('the mid-town pass fits only its listed ids', () => {
  assert.ok(midTownPhotoIds.length >= 20, String(midTownPhotoIds.length));
  assert.equal(new Set(midTownPhotoIds).size, midTownPhotoIds.length);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (midTownPhotoIds.includes(b.id)) continue;
    const open = { ...b, fit: undefined, style: { ...b.style, source: undefined } };
    assert.equal(midTownPass.fit(open), open, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  for (const id of midTownPhotoIds) {
    const stranger = { ...raw.get(id), id: id + 1 };
    if (!midTownPhotoIds.includes(stranger.id)) assert.equal(midTownPass.fit(stranger), stranger);
  }
  assert.equal(midTownPass.fit({ id: 1, kind: 'house' }).id, 1);
  assert.equal(midTownPass.fit(null), null);
});

test('each fit is photo-referenced inside the camera guard, keeps the measured outline and is idempotent', () => {
  for (const [i, b] of fitted.entries()) {
    const id = midTownPhotoIds[i];
    const src = raw.get(id);
    assert.notEqual(b, src, String(id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.match(street, /(Street|Avenue|Road)$/, String(id));
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.equal(b.poly, src.poly, String(id));
    assert.equal(b.roofParts, src.roofParts, String(id));
    assert.equal(b.front, src.front, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok((b.kind === 'carport' || b.style.wallColour) && b.style.roofColour, String(id));
    assert.equal(midTownPass.fit(b), b, 'idempotent ' + id);
    // A building already fitted by another pass is never replaced.
    const other = { ...src, fit: { streetReference: { street: 'Other', camera: [x, z], views: [1] } } };
    assert.equal(midTownPass.fit(other), other, String(id));
  }
  // Moved far from every camera, nothing is fitted.
  for (const id of midTownPhotoIds) {
    const far = { ...raw.get(id), poly: raw.get(id).poly.map(([a, c]) => [a + 300, c]) };
    assert.equal(midTownPass.fit(far), far, String(id));
  }
});

test('the street hook really reaches every listed building in the live world', () => {
  for (const id of midTownPhotoIds) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, byId(id).fit.streetReference, String(id));
  }
});

test('photo details survive into the fits', () => {
  const kinds = (id, kind) => byId(id).fit.features.filter(f => f.kind === kind);
  // 443799943: hip roof with gable dormers south and east, a set-back west wing
  // gabled to the west (1325), a chimney at the peak and a south bay.
  assert.equal(kinds(443799943, 'dormer').length, 2);
  assert.ok(byId(443799943).fit.parts.some(p => p.type === 'gable' && p.c[0] < 65), 'west wing gable');
  assert.equal(kinds(443799943, 'chimney').length, 1);
  assert.ok(kinds(443799943, 'window').some(f => f.style === 'bay'));
  // Steel man doors stay unglazed.
  for (const b of fitted) for (const f of b.fit.features ?? []) if (f.plain) assert.equal(f.glazedPanel, null, String(b.id));
});

test('fitted meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const b of fitted) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], b.id + ' ' + lod);
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), String(b.id));
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(mesh.mat.every(m => m !== undefined), String(b.id));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), b.id + ' ' + lod + ' ' + built.triangles);
    }
  }
});
