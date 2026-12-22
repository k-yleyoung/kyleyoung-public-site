import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { ownFeatures } from './photo-fence-helpers.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec20EastPass: pass, dec20EastPhotoIds: ids } =
  await import('../../public/golf/js/dec20-east-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);

const live = new Map(w.course.buildings.map(b => [b.id, b]));
// The live map already carries the photo layer; strip it to refit the measured building.
const unfitted = id => {
  const b = live.get(id);
  return { ...b, fit: undefined, style: { ...b.style, source: undefined } };
};
const raw = new Map(ids.map(id => [id, unfitted(id)]));
const fitted = ids.map(id => pass.fit(raw.get(id)));
const byId = id => fitted[ids.indexOf(id)];
const kinds = (id, kind) => byId(id).fit.features.filter(f => f.kind === kind);
const streets = ['Broadway Street', 'Jackson Street', 'Webster Street', 'Reynard Street', 'Herriman Street',
  'Edgerton Street', '2nd Street', 'East Bridge Street'];

test('the east pass fits only its listed ids', () => {
  // Houses on Broadway, Jackson, Webster, Reynard, Herriman, Edgerton, 2nd and East Bridge,
  // with one detached garage and one shed.
  assert.ok(ids.length >= 28, String(ids.length));
  assert.equal(new Set(ids).size, ids.length);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (ids.includes(b.id)) continue;
    const open = { ...b, fit: undefined, style: { ...b.style, source: undefined } };
    assert.equal(pass.fit(open), open, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  for (const id of ids) {
    const stranger = { ...raw.get(id), id: id + 1 };
    if (!ids.includes(stranger.id)) assert.equal(pass.fit(stranger), stranger);
  }
  const stranger = { id: -1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(pass.fit(stranger), stranger);
  assert.equal(pass.fit(stranger, w.course), stranger);
  assert.equal(pass.fit(null), null);
});

test('each fit is photo-referenced inside the camera guard, keeps the measured data and is idempotent', () => {
  for (const [i, b] of fitted.entries()) {
    const id = ids[i];
    const src = raw.get(id);
    assert.notEqual(b, src, String(id));
    assert.equal(b.id, id);
    assert.equal(b.kind, src.kind, String(id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.ok(streets.includes(street), id + ' ' + street);
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.equal(b.poly, src.poly, String(id));
    assert.equal(b.roofParts, src.roofParts, String(id));
    assert.equal(b.front, src.front, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok(b.style.wallColour && b.style.roofColour, String(id));
    assert.equal(b.fit.openings, 'full', String(id));
    // Idempotent: a fitted building is returned as it is.
    assert.equal(pass.fit(b), b, 'idempotent ' + id);
    assert.equal(pass.fit(b, w.course), b, 'idempotent ' + id);
    // A building already fitted by another pass is never replaced.
    const other = { ...src, style: { ...src.style, source: 'seen' } };
    assert.equal(pass.fit(other), other, String(id));
  }
});

test('the street-view hook applies every east fit in the loaded city', () => {
  for (const id of ids) {
    const b = live.get(id);
    assert.ok(b, `${id} is in the loaded city`);
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, byId(id).fit.streetReference, String(id));
    assert.equal(ownFeatures(b).length, byId(id).fit.features.length, String(id));
  }
});

test('east photo details: roofs, porches, doors and chimneys', () => {
  // Standing-seam roofs seen on Broadway, Jackson, Webster and Reynard.
  for (const id of [587881334, 211937646, 928806961, 1023012249, 871788669, 533443682, 611167468]) {
    assert.equal(byId(id).style.roofMaterial, 'metal', String(id));
  }
  assert.equal(kinds(587881334, 'garage-door').length, 2);
  assert.equal(kinds(1050285738, 'garage-door').length, 1);
  assert.equal(kinds(604219732, 'garage-door').length, 1);
  for (const id of [447099922, 808980431, 1015718968, 828733634, 911670222]) assert.equal(kinds(id, 'chimney').length, 1, String(id));
  // A wide shed dormer on each side: photo 2769 shows the left one, 4264 the right one.
  assert.deepEqual(kinds(119067928, 'dormer').map(f => f.face).sort(), ['left', 'right']);
  assert.ok(kinds(119067928, 'dormer').every(f => f.style === 'shed' && f.w > 8));
  assert.deepEqual(kinds(249774141, 'porch').map(f => f.face ?? 'front').sort(), ['front', 'left', 'right']); // it runs round both corners
  assert.ok(kinds(211937646, 'porch')[0].postBase);
  assert.ok(kinds(808980431, 'porch')[0].postBase);
  assert.equal(kinds(425693561, 'porch')[0].skirt, 'lattice');
  // Red fish-scale gables on the slate-blue Broadway corner house.
  assert.equal(byId(638080395).style.wall2.where, 'gables');
  assert.equal(byId(638080395).fit.parts.length, 4);
  assert.equal(byId(1012434056).fit.parts.length, 2);
  // Every fitted window or door is on a named face.
  for (const b of fitted) {
    for (const f of b.fit.features) {
      if (['window', 'door', 'garage-door'].includes(f.kind)) assert.ok(['front', 'back', 'left', 'right'].includes(f.face ?? 'front'));
    }
  }
});

test('east meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const b of fitted) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], String(b.id));
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), String(b.id));
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(mesh.mat.every(m => m !== undefined), String(b.id));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), b.id + ' ' + lod + ' ' + built.triangles);
    }
  }
});
