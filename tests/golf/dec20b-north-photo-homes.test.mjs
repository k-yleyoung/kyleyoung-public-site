import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec20bNorthPass, dec20bNorthPhotoFit, dec20bNorthPhotoIds } =
  await import('../../public/golf/js/dec20b-north-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const live = new Map(w.course.buildings.map(b => [b.id, b]));

// The north targets fitted from photos in round two (north/targets.json).
const allowed = [661262011, 128806942, 151055554, 71169130, 865, 662, 824, 315318048, 594148306, 438];
// The kinds the buildings were mapped with: the Elm garage was mapped as a house,
// the Elm cottage and the open carport beside it as garages.
const REKINDED = { 824: 'house', 71169130: 'garage', 865: 'garage' };
const COVERS = [865];
// The live map already carries the photo layer; strip it to refit the measured building.
const unfitted = id => {
  const b = live.get(id);
  return { ...b, kind: REKINDED[id] ?? b.kind, fit: undefined, style: { ...b.style, source: undefined } };
};
const raw = new Map(dec20bNorthPhotoIds.map(id => [id, unfitted(id)]));
const fitted = dec20bNorthPhotoIds.map(id => dec20bNorthPhotoFit(raw.get(id)));
const fit = id => fitted[dec20bNorthPhotoIds.indexOf(id)];
const kinds = (id, kind) => fit(id).fit.features.filter(f => f.kind === kind);

test('the round-two north pass fits only its listed ids', () => {
  assert.deepEqual([...dec20bNorthPhotoIds].sort((a, b) => a - b), [...allowed].sort((a, b) => a - b));
  assert.equal(new Set(dec20bNorthPhotoIds).size, dec20bNorthPhotoIds.length);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (dec20bNorthPhotoIds.includes(b.id)) continue;
    const open = { ...b, fit: undefined, style: { ...b.style, source: undefined } };
    assert.equal(dec20bNorthPass.fit(open, w.course), open, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  const stranger = { id: -1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(dec20bNorthPass.fit(stranger, w.course), stranger);
  assert.equal(dec20bNorthPass.fit(null), null);
  // A re-kind applies only to the kind the building was mapped with.
  const shed = { ...raw.get(71169130), kind: 'shed' };
  assert.equal(dec20bNorthPhotoFit(shed), shed);
  const house = { ...raw.get(865), kind: 'house' };
  assert.equal(dec20bNorthPhotoFit(house), house);
});

test('each round-two north fit is photo-referenced inside the camera guard, keeps measured data and is idempotent', () => {
  for (const [i, b] of fitted.entries()) {
    const id = dec20bNorthPhotoIds[i];
    const src = raw.get(id);
    assert.notEqual(b, src, String(id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.ok(typeof street === 'string' && street.length > 3, String(id));
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.equal(b.poly, src.poly, String(id));
    assert.equal(b.roofParts, src.roofParts, String(id));
    assert.equal(b.front, src.front, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok(b.style.roofColour, String(id));
    if (!COVERS.includes(id)) {
      assert.ok(b.style.wallColour, String(id));
      assert.equal(b.fit.openings, 'full', String(id));
      assert.ok(b.fit.features.length > 0, String(id));
    }
    assert.equal(dec20bNorthPhotoFit(b), b, String(id));
    assert.equal(dec20bNorthPass.fit(b, w.course), b, String(id));
  }
  assert.equal(fit(824).kind, 'garage');
  assert.equal(fit(71169130).kind, 'house');
  assert.equal(fit(865).kind, 'carport');
});

test('the street-view hook applies every round-two north fit in the loaded city', () => {
  for (const id of dec20bNorthPhotoIds) {
    const b = live.get(id);
    assert.ok(b, `${id} is in the loaded city`);
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, fit(id).fit.streetReference, String(id));
    assert.equal(b.fit.features?.length, fit(id).fit.features?.length, String(id));
    assert.equal(b.kind, fit(id).kind, String(id));
  }
});

test('round-two north photo details: garages, the Elm cottage and carport, the Parkview wing', () => {
  // The Kennedy garage's door is in its gable end toward the avenue.
  assert.deepEqual(kinds(661262011, 'garage-door').map(f => f.face), ['left']);
  // The brick Elm garage (mapped as a house) has one wide overhead door.
  assert.equal(kinds(824, 'garage-door').length, 1);
  assert.ok(kinds(824, 'garage-door')[0].w > 4);
  // The 10th Street board-and-batten building: tan overhead door, hip roof, board shutters.
  assert.equal(fit(151055554).style.roof, 'hip');
  assert.equal(kinds(151055554, 'garage-door').length, 1);
  assert.ok(kinds(151055554, 'window').some(f => f.shutters));
  // The Elm cottage: its own two gables, the enclosed porch toward the street.
  assert.equal(fit(71169130).fit.parts.length, 2);
  assert.ok(fit(71169130).fit.parts.every(p => p.continuous === true && p.type === 'gable'));
  assert.ok(kinds(71169130, 'gable-vent').every(f => f.gable === true));
  // The carport stands open on six posts under a steel cover.
  assert.equal(fit(865).coverPosts.length, 6);
  assert.equal(fit(865).style.roofMaterial, 'metal');
  // Parkview: a two-storey block, a one-storey wing with two front gables, split walls, round vent.
  assert.equal(fit(315318048).fit.wallEaves, 'split');
  assert.equal(fit(315318048).fit.parts.length, 7); // the laser scan's roofs
  assert.ok(kinds(315318048, 'gable-vent').some(f => f.shape === 'round' && f.face === 'right'));
  assert.ok(kinds(315318048, 'cladding').every(f => f.material === 'stone'));
  assert.equal(fit(315318048).fit.planting.length, 1);
  // Comstock: railed porch and a roof-only awning over the picture window.
  assert.ok(kinds(128806942, 'porch').some(p => p.railing && p.railPattern === 'open'));
  assert.ok(kinds(128806942, 'porch').some(p => p.roofOnly));
  // The Deringer ranch's stoop rail is the open pattern.
  assert.ok(kinds(438, 'porch').every(p => p.railPattern === 'open'));
  // The Jennifer Lane mobile home's maroon lower band.
  assert.ok(kinds(594148306, 'cladding').some(f => f.colour === '#7c2d2c'));
});

test('round-two north meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const id of dec20bNorthPhotoIds) {
    for (const b of [live.get(id), fit(id)]) {
      for (const lod of ['near', 'far']) {
        const mesh = new GeoBuffer();
        const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
        assert.deepEqual(built.warnings, [], `${id} ${lod}`);
        for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), String(id));
        assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length), String(id));
        assert.ok(mesh.mat.every(m => m !== undefined), String(id));
        assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), `${id} ${lod} ${built.triangles}`);
      }
    }
  }
});
