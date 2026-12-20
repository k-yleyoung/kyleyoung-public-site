import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec20SouthwestPass, dec20SouthwestIds } = await import('../../public/golf/js/dec20-southwest-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);

const live = new Map(w.course.buildings.map(b => [b.id, b]));
// The live map already carries the photo layer; strip it to refit the measured building.
const unfitted = id => {
  const b = live.get(id);
  return { ...b, kind: b.kind === 'carport' ? 'garage' : b.kind, fit: undefined, style: { ...b.style, source: undefined } };
};
const raw = new Map(dec20SouthwestIds.map(id => [id, unfitted(id)]));
const fitted = dec20SouthwestIds.map(id => dec20SouthwestPass.fit(raw.get(id)));
const byId = id => fitted[dec20SouthwestIds.indexOf(id)];

test('the south-west pass fits only its listed ids', () => {
  assert.ok(dec20SouthwestIds.length >= 20, String(dec20SouthwestIds.length));
  assert.equal(new Set(dec20SouthwestIds).size, dec20SouthwestIds.length);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (dec20SouthwestIds.includes(b.id)) continue;
    const open = { ...b, fit: undefined, style: { ...b.style, source: undefined } };
    assert.equal(dec20SouthwestPass.fit(open), open, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  for (const id of dec20SouthwestIds) {
    const stranger = { ...raw.get(id), id: id + 1 };
    if (!dec20SouthwestIds.includes(stranger.id)) assert.equal(dec20SouthwestPass.fit(stranger), stranger);
  }
  assert.equal(dec20SouthwestPass.fit({ id: 1, kind: 'house' }).id, 1);
  assert.equal(dec20SouthwestPass.fit(null), null);
});

test('each fit is photo-referenced inside the camera guard, keeps the measured outline and is idempotent', () => {
  for (const [i, b] of fitted.entries()) {
    const id = dec20SouthwestIds[i];
    const src = raw.get(id);
    assert.notEqual(b, src, String(id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.match(street, /(Street|Drive)$/, String(id));
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.equal(b.poly, src.poly, String(id));
    assert.equal(b.roofParts, src.roofParts, String(id));
    assert.equal(b.front, src.front, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok((b.kind === 'carport' || b.style.wallColour) && b.style.roofColour, String(id));
    assert.equal(b.workshop, undefined, 'the inferred workshop model gives way ' + id);
    assert.equal(dec20SouthwestPass.fit(b), b, 'idempotent ' + id);
    // A building already fitted by another pass is never replaced.
    const other = { ...src, fit: { streetReference: { street: 'Other', camera: [x, z], views: [1] } } };
    assert.equal(dec20SouthwestPass.fit(other), other, String(id));
    const seen = { ...src, style: { ...src.style, source: 'seen' } };
    assert.equal(dec20SouthwestPass.fit(seen), seen, String(id));
  }
  // Moved far from every camera, nothing is fitted.
  for (const id of dec20SouthwestIds) {
    const far = { ...raw.get(id), poly: raw.get(id).poly.map(([a, c]) => [a + 300, c]) };
    assert.equal(dec20SouthwestPass.fit(far), far, String(id));
  }
});

test('the street hook really reaches every listed building in the live world', () => {
  for (const id of dec20SouthwestIds) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, byId(id).fit.streetReference, String(id));
    assert.equal(b.workshop, undefined, String(id));
  }
});

test('photo details survive into the fits', () => {
  const kinds = (id, kind) => byId(id).fit.features.filter(f => f.kind === kind);
  // 436338187: nineteen boarded openings high on the First Street wall, no door.
  assert.equal(kinds(436338187, 'cladding').length, 19);
  assert.ok(byId(436338187).fit.blankFaces.includes('front'));
  // 302052837: two parallel gables where the scan read one flat roof, seven shop windows.
  assert.deepEqual(byId(302052837).fit.parts.map(p => p.type), ['gable', 'gable']);
  assert.equal(kinds(302052837, 'window').length, 7);
  // 433114713: four roll-up doors and two flush panel doors along Williams Street.
  assert.equal(kinds(433114713, 'garage-door').length, 6);
  // 86595394: red awning on posts, large overhead door in the Madison Street gable.
  assert.equal(kinds(86595394, 'porch').length, 1);
  assert.ok(kinds(86595394, 'garage-door').some(f => f.face === 'left' && f.h >= 3.5));
  // Carports have posts and no walls.
  for (const id of [303551665, 799295952]) {
    assert.equal(byId(id).kind, 'carport');
    assert.ok(byId(id).coverPosts.length >= 6);
  }
  // Mobile homes are drawn as such.
  for (const id of [339246294, 279772007, 392055558, 778139563]) assert.equal(byId(id).style.form, 'mobile', String(id));
  // Steel man doors stay unglazed; sign boards carry no lettering.
  for (const b of fitted) {
    for (const f of b.fit.features ?? []) {
      if (f.plain) assert.equal(f.glazedPanel, null, String(b.id));
      assert.ok(!('text' in f) && !('label' in f) && !('sign' in f), String(b.id));
    }
  }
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
