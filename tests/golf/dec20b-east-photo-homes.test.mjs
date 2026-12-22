import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { ownFeatures } from './photo-fence-helpers.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec20bEastPass: pass, dec20bEastPhotoIds: homeIds, dec20bEastFittedIds: ids } =
  await import('../../public/golf/js/dec20b-east-photo-homes.js');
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
const streets = ['Clay Street', '3rd Street', 'Commercial Street', 'Jackson Street', 'Webster Street', 'Chicago Avenue',
  'Broadway Street', 'Montgomery Street', 'Polk Street', 'Linn Street'];
// Outbuildings mapped with the wrong use: two steel shops kinded as houses, open shelters mapped closed.
const covers = [823004174, 943665681, 2221715565];
const rekinded = new Map([[248450548, 'garage'], [1027892128, 'garage'], ...covers.map(id => [id, 'carport'])]);

test('the east round-two pass fits only its listed ids', () => {
  // Eight Clay Street houses (2013 panos), houses on Commercial, Jackson and Broadway,
  // steel shops and garages, a shed and three open shelters.
  assert.ok(ids.length >= 20, String(ids.length));
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids.filter(id => !homeIds.includes(id)), covers);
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
    assert.equal(b.kind, rekinded.get(id) ?? src.kind, String(id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.ok(streets.includes(street), id + ' ' + street);
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.equal(b.poly, src.poly, String(id));
    assert.equal(b.roofParts, src.roofParts, String(id));
    assert.equal(b.front, src.front, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok(b.style.wallColour && b.style.roofColour || b.kind === 'carport', String(id));
    if (b.kind !== 'carport') assert.equal(b.fit.openings, 'full', String(id));
    // Idempotent: a fitted building is returned as it is.
    assert.equal(pass.fit(b), b, 'idempotent ' + id);
    assert.equal(pass.fit(b, w.course), b, 'idempotent ' + id);
    // A building already fitted by another pass is never replaced.
    const other = { ...src, style: { ...src.style, source: 'seen' } };
    assert.equal(pass.fit(other), other, String(id));
    // Out of the camera's reach, nothing is fitted.
    const far = { ...src, poly: src.poly.map(([a, c]) => [a + 400, c + 400]) };
    assert.equal(pass.fit(far), far, 'guard ' + id);
  }
});

test('the street-view hook applies every east round-two fit in the loaded city', () => {
  for (const id of ids) {
    const b = live.get(id);
    assert.ok(b, `${id} is in the loaded city`);
    assert.equal(b.style.source, 'seen', String(id));
    assert.equal(b.kind, byId(id).kind, String(id));
    assert.deepEqual(b.fit.streetReference, byId(id).fit.streetReference, String(id));
    if (covers.includes(id)) assert.deepEqual(b.coverPosts, byId(id).coverPosts, String(id));
    else assert.equal(ownFeatures(b).length, byId(id).fit.features.length, String(id));
  }
});

test('east round-two photo details: roofs, porches, doors, chimneys and shelters', () => {
  // The red standing-seam hip on Clay; ribbed steel shops and garages.
  for (const id of [212754932, 248450548, 823001277, 936154917, 1027892128]) {
    assert.equal(byId(id).style.roofMaterial, 'metal', String(id));
  }
  for (const id of [248450548, 823001277, 936154917, 1027892128]) assert.equal(byId(id).style.wall, 'metal', String(id));
  // Porches recessed under the main roof, and porches on the Clay faces of west-fronted outlines.
  for (const id of [212754932, 581792349]) assert.equal(kinds(id, 'porch')[0].roof, 'main', String(id));
  assert.equal(kinds(410277846, 'porch')[0].face, 'right');
  assert.equal(kinds(566806821, 'porch')[0].face, 'left');
  assert.equal(kinds(679599154, 'porch')[0].face, 'right');
  assert.equal(kinds(354353844, 'porch').length, 2);
  assert.equal(kinds(581792349, 'dormer').length, 1);
  for (const id of [581792349, 585831489, 930001976, 917028552, 566806821, 679599154]) {
    assert.equal(kinds(id, 'chimney').length, 1, String(id));
  }
  for (const id of [410277846, 212754932, 354353844]) assert.equal(byId(id).fit.parts.length, 2, String(id));
  // Open bays: the open end of the Chicago Avenue carport building and the Jackson Street garage.
  assert.ok(kinds(936154917, 'garage-door')[0].openDepth >= 5);
  assert.equal(kinds(397617689, 'garage-door').filter(f => f.openDepth).length, 2);
  assert.equal(kinds(248450548, 'garage-door').length, 2);
  // Shelters stand on posts inside their outlines.
  for (const id of covers) {
    const b = byId(id);
    assert.equal(b.style.form, 'carport');
    assert.ok(b.coverPosts.length >= 4, String(id));
    const xs = b.poly.map(p => p[0]), zs = b.poly.map(p => p[1]);
    for (const [x, z] of b.coverPosts) {
      assert.ok(x >= Math.min(...xs) && x <= Math.max(...xs) && z >= Math.min(...zs) && z <= Math.max(...zs), String(id));
    }
  }
  // Lights high in the Clay and Commercial gable ends are marked as gable lights.
  assert.equal(byId(410277846).fit.features.filter(f => f.kind === 'window' && f.gable).length, 4);
  assert.equal(byId(679599154).fit.features.filter(f => f.kind === 'window' && f.gable).length, 2);
  // Every fitted window or door is on a named face.
  for (const b of fitted) {
    for (const f of b.fit.features ?? []) {
      if (['window', 'door', 'garage-door'].includes(f.kind)) assert.ok(['front', 'back', 'left', 'right'].includes(f.face ?? 'front'));
    }
  }
});

test('east round-two meshes build without warnings, with finite geometry and bounded near/far costs', () => {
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
