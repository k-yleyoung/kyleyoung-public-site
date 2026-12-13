import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { locustElmPass, locustElmPhotoIds } = await import('../../public/golf/js/locust-elm-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);

const live = new Map(w.course.buildings.map(b => [b.id, b]));
const carports = [499613174, 929860602];
// The live map already carries the photo layer; strip it to refit the measured walls.
const unfitted = id => {
  const b = live.get(id);
  return { ...b, kind: carports.includes(id) ? 'garage' : b.kind, fit: undefined,
    style: { ...b.style, source: undefined } };
};
const raw = new Map(locustElmPhotoIds.map(id => [id, unfitted(id)]));
const fitted = locustElmPhotoIds.map(id => locustElmPass.fit(raw.get(id)));
const byId = id => fitted[locustElmPhotoIds.indexOf(id)];

test('the Locust/Asher/Henry/Herriford pass fits only its listed ids', () => {
  assert.ok(locustElmPhotoIds.length >= 25);
  assert.equal(new Set(locustElmPhotoIds).size, locustElmPhotoIds.length);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (locustElmPhotoIds.includes(b.id)) continue;
    const open = { ...b, fit: undefined, style: { ...b.style, source: undefined } };
    assert.equal(locustElmPass.fit(open), open, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  for (const id of locustElmPhotoIds) {
    const stranger = { ...raw.get(id), id: id + 1 };
    if (!locustElmPhotoIds.includes(stranger.id)) assert.equal(locustElmPass.fit(stranger), stranger);
  }
  assert.equal(locustElmPass.fit({ id: 1, kind: 'house' }).id, 1);
  // Held back for the generated-frontage sample in city-detail.test.mjs.
  const held = { ...live.get(187468384), fit: undefined, style: { ...live.get(187468384).style, source: undefined } };
  assert.equal(locustElmPass.fit(held), held);
});

test('each fit is photo-referenced inside the camera guard and keeps the measured outline', () => {
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(locustElmPhotoIds[i]);
    assert.notEqual(b, src, String(b.id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.match(street, /Street$/);
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(b.id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(b.id));
    assert.equal(b.poly, src.poly);
    assert.equal(b.roofParts, src.roofParts);
    assert.equal(b.front, src.front);
    assert.equal(b.style.source, 'seen');
    assert.ok((carports.includes(b.id) || b.style.wallColour) && b.style.roofColour, String(b.id));
    assert.equal(locustElmPass.fit(b), b, 'idempotent ' + b.id);
  }
  // Moved far from every camera, nothing is fitted.
  const far = { ...raw.get(955991519), poly: raw.get(955991519).poly.map(([a, c]) => [a + 200, c]) };
  assert.equal(locustElmPass.fit(far), far);
  const farCover = { ...raw.get(499613174), poly: raw.get(499613174).poly.map(([a, c]) => [a, c + 200]) };
  assert.equal(locustElmPass.fit(farCover), farCover);
});

test('the street hook really reaches every listed building in the live world', () => {
  for (const id of locustElmPhotoIds) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, byId(id).fit.streetReference, String(id));
  }
  for (const id of carports) assert.equal(live.get(id).kind, 'carport');
});

test('photo details: porches, open bays, carports, chimneys and metal roofs', () => {
  const kinds = (id, kind) => byId(id).fit.features.filter(f => f.kind === kind);
  assert.equal(kinds(955991519, 'porch')[0].face, 'right');
  assert.ok(kinds(301833075, 'garage-door')[0].openDepth > 0);
  assert.equal(kinds(386013159, 'garage-door').filter(f => f.openDepth > 0).length, 3);
  for (const id of [857634900, 312892395, 526521659]) assert.equal(kinds(id, 'chimney').length, 1);
  for (const id of [955991519, 764388079, 1069030099, 1057040223, 734098115]) assert.equal(byId(id).style.roofMaterial, 'metal');
  // The front gable is a continuous roof part over the bay, not a dormer, with its round-topped attic light.
  assert.equal(kinds(218049761, 'dormer').length, 0);
  assert.ok(byId(218049761).fit.parts.some(p => p.type === 'gable' && p.continuous === true));
  assert.equal(kinds(218049761, 'window').filter(f => f.gable && f.style === 'arched').length, 1);
  // The attached garage the outline misses is an annex wing with its overhead door.
  assert.equal(byId(312892395).fit.parts.filter(p => p.annex === true).length, 1);
  assert.equal(kinds(312892395, 'garage-door').length, 1);
  for (const id of carports) {
    const cover = byId(id);
    assert.equal(cover.kind, 'carport');
    assert.ok(cover.coverPosts.length >= 4 && cover.coverPosts.every(p => p.every(Number.isFinite)));
  }
  // Steel man doors stay unglazed.
  assert.ok(byId(734098115).fit.features.filter(f => f.kind === 'door').every(f => f.glazedPanel === null));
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
