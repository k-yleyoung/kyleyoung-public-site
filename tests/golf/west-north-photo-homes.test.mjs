import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { westNorthPass, westNorthPhotoIds } = await import('../../public/golf/js/west-north-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);

const live = new Map(w.course.buildings.map(b => [b.id, b]));
// Open covers and their photographed post counts (111851019: Samuel Street, seven a side).
const carportPosts = new Map([[150495, 10], [111851019, 14]]);
const carports = [...carportPosts.keys()];
// The live map already carries the photo layer; strip it to refit the measured walls.
const unfitted = id => {
  const b = live.get(id);
  return { ...b, fit: undefined, style: { ...b.style, source: undefined } };
};
const raw = new Map(westNorthPhotoIds.map(id => [id, unfitted(id)]));
const fitted = westNorthPhotoIds.map(id => westNorthPass.fit(raw.get(id)));
const byId = id => fitted[westNorthPhotoIds.indexOf(id)];
const kinds = (id, kind) => byId(id).fit.features.filter(f => f.kind === kind);

test('the northwest pass fits only its listed ids', () => {
  assert.ok(westNorthPhotoIds.length >= 11);
  assert.equal(new Set(westNorthPhotoIds).size, westNorthPhotoIds.length);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (westNorthPhotoIds.includes(b.id)) continue;
    const open = { ...b, fit: undefined, style: { ...b.style, source: undefined } };
    assert.equal(westNorthPass.fit(open), open, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  for (const id of westNorthPhotoIds) {
    const stranger = { ...raw.get(id), id: id + 1 };
    if (!westNorthPhotoIds.includes(stranger.id)) assert.equal(westNorthPass.fit(stranger), stranger);
  }
  assert.equal(westNorthPass.fit({ id: 1, kind: 'house' }).id, 1);
  assert.equal(westNorthPass.fit(null), null);
  // Skipped as hidden, gone from view or already photo-fitted elsewhere.
  for (const id of [917, 72606138, 90010000, 150510, 502, 584]) {
    assert.ok(!westNorthPhotoIds.includes(id), String(id));
    const open = unfitted(id);
    assert.equal(westNorthPass.fit(open), open, String(id));
  }
});

test('each fit is photo-referenced inside the camera guard and keeps the measured outline', () => {
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(westNorthPhotoIds[i]);
    assert.notEqual(b, src, String(b.id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.match(street, /(Street|Avenue|Drive|Road|Place)$/);
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(b.id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(b.id));
    assert.equal(b.poly, src.poly);
    assert.equal(b.roofParts, src.roofParts);
    assert.equal(b.front, src.front);
    assert.equal(b.style.source, 'seen');
    assert.ok((carports.includes(b.id) || b.style.wallColour) && b.style.roofColour, String(b.id));
    assert.equal(westNorthPass.fit(b), b, 'idempotent ' + b.id);
  }
  // Moved far from every camera, nothing is fitted.
  for (const id of [791, 150495]) {
    const far = { ...raw.get(id), poly: raw.get(id).poly.map(([a, c]) => [a + 200, c]) };
    assert.equal(westNorthPass.fit(far), far, String(id));
  }
});

test('the street hook really reaches every listed building in the live world', () => {
  for (const id of westNorthPhotoIds) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, byId(id).fit.streetReference, String(id));
  }
  for (const id of carports) assert.equal(live.get(id).kind, 'carport');
});

test('photo details: steel garage, gambrel barn, hip roof, pergola, recessed porch and carport', () => {
  // 791: white steel garage with a red metal roof, brick wainscot all round, one wide door.
  assert.equal(byId(791).style.wall, 'metal');
  assert.equal(byId(791).style.roofMaterial, 'metal');
  assert.equal(kinds(791, 'cladding').length, 4);
  assert.equal(kinds(791, 'garage-door').length, 1);
  assert.ok(kinds(791, 'garage-door')[0].w > 5);
  // 875: measured gambrel with two lit overhead doors.
  const gambrel = byId(875).fit.parts[0];
  assert.equal(gambrel.type, 'gambrel');
  assert.ok(Number.isFinite(gambrel.datum) && gambrel.gambrelBreak[1] > gambrel.gambrelBreak[0]);
  assert.equal(kinds(875, 'garage-door').filter(f => f.windows === 4).length, 2);
  // 77037668: photo 800 shows the scan's low gable, its end wall reaching the ridge on the right.
  const [low] = byId(77037668).fit.parts;
  assert.equal(low.type, 'gable');
  assert.ok(low.ridge - low.eave > 1 && low.ridge - low.eave < 1.6);
  assert.equal(kinds(77037668, 'window').filter(f => f.shutters).length, 3);
  // 586: teal accent wall behind a braced cedar pergola.
  assert.ok(kinds(586, 'porch').some(f => f.braces && f.roof === 'none' && f.surveyedSupports));
  assert.equal(kinds(586, 'cladding')[0].colour, '#4b7d89');
  // 742: recessed porch on four posts over tan siding.
  assert.equal(kinds(742, 'porch')[0].columns, 4);
  // 553: the panel door between the overhead doors stays unglazed and at grade.
  const panel = kinds(553, 'door')[0];
  assert.equal(panel.glazedPanel, null);
  assert.ok(panel.floorOffset < 0);
  assert.equal(kinds(553, 'garage-door').length, 2);
  // 870: blank steel walls where the photo shows them.
  assert.deepEqual(byId(870).fit.blankFaces, ['front', 'left']);
  for (const id of carports) {
    const cover = byId(id);
    assert.equal(cover.kind, 'carport');
    assert.equal(cover.style.roofMaterial, 'metal');
    assert.ok(cover.coverPosts.length === carportPosts.get(id) && cover.coverPosts.every(p => p.every(Number.isFinite)), String(id));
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
