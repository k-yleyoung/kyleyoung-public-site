import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec20bCentralSouthPass: pass, dec20bCentralSouthIds: ids } =
  await import('../../public/golf/js/dec20b-central-south-photo-homes.js');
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
const features = (id, kind) => byId(id).fit.features.filter(f => f.kind === kind);

test('the round-two central-south pass fits only its listed ids', () => {
  assert.ok(ids.length >= 20, String(ids.length));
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
  assert.equal(pass.fit({ id: 1, kind: 'house' }).id, 1);
  assert.equal(pass.fit(null), null);
  // Buildings other modules own or test stay out of this pass.
  for (const id of [779172519, 370373469, 88011048, 1005343658]) assert.ok(!ids.includes(id), String(id));
});

test('each fit is photo-referenced inside the camera guard, keeps the measured outline and is idempotent', () => {
  for (const [i, b] of fitted.entries()) {
    const id = ids[i];
    const src = raw.get(id);
    assert.notEqual(b, src, String(id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.match(street, /^(Clay|Jackson|Herriman|Ann|Vine|Wise) Street$/, String(id));
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.equal(b.id, src.id);
    assert.equal(b.kind, src.kind, String(id));
    assert.equal(b.poly, src.poly, String(id));
    assert.equal(b.roofParts, src.roofParts, String(id));
    assert.equal(b.front, src.front, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok(b.style.wallColour && b.style.roofColour, String(id));
    assert.equal(pass.fit(b), b, 'idempotent ' + id);
    assert.deepEqual(pass.fit(unfitted(id)), b, 'repeatable ' + id);
    // A building already fitted by another pass is never replaced.
    const other = { ...src, fit: { streetReference: { street: 'Other', camera: [x, z], views: [1] } } };
    assert.equal(pass.fit(other), other, String(id));
  }
  // Moved far from every camera, nothing is fitted.
  for (const id of ids) {
    const far = { ...raw.get(id), poly: raw.get(id).poly.map(([a, c]) => [a + 300, c]) };
    assert.equal(pass.fit(far), far, String(id));
  }
});

test('the street hook really reaches every listed building in the live world', () => {
  for (const id of ids) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, byId(id).fit.streetReference, String(id));
  }
});

test('photo details survive into the fits', () => {
  // Raised floors follow the foundation seen in the photos.
  for (const b of fitted) {
    const height = b.fit.foundation?.height;
    const datum = b.roofParts?.[0]?.datum;
    if (Number.isFinite(height) && Number.isFinite(datum)) assert.equal(b.fit.floor, +(datum + height).toFixed(2), String(b.id));
  }
  // Cream house on Clay (3213): a broad cross gable to the west over sashes
  // with brown awnings, and a hipped porch on brick piers across the front.
  assert.equal(byId(229255913).fit.parts.length, 3);
  assert.equal(features(229255913, 'window').filter(f => f.face === 'right' && f.awning).length, 3);
  assert.equal(features(229255913, 'porch')[0].postBase.material, 'brick');
  // Stucco bungalow (3201): porch inset under the main roof on round columns.
  const [inset] = features(634862314, 'porch');
  assert.equal(inset.roof, 'main');
  assert.equal(inset.postShape, 'round');
  assert.equal(byId(634862314).fit.outlineWalls, false);
  // Grey cottage at Clay (3214): bay window in the east wall and a railed deck.
  assert.ok(features(652379283, 'window').some(f => f.style === 'bay' && f.face === 'right'));
  assert.ok(features(652379283, 'porch').some(f => f.face === 'right' && f.railing));
  // Pink-trimmed two-storey (3216) and grey metal roof (3212) keep their second claddings.
  assert.equal(byId(391731878).style.wall2.where, 'gables');
  assert.equal(byId(58934027).style.roofMaterial, 'metal');
  // Queen Anne at Ann and Vine (4160): a porch wrapping the south-east corner
  // with a lattice skirt and an arched attic light in the street gable.
  assert.deepEqual(features(772581491, 'porch').map(f => f.face ?? 'front').sort(), ['front', 'right']);
  assert.ok(features(772581491, 'porch').every(f => f.skirt === 'lattice'));
  assert.ok(features(772581491, 'window').some(f => f.arched && f.gable));
  // Gable and attic windows sit under the gable line; every chimney rises from its own datum.
  for (const b of fitted) {
    for (const f of b.fit.features ?? []) {
      if (f.kind === 'gable-vent') assert.equal(f.gable, true, String(b.id));
      if (f.kind === 'chimney') assert.ok(Number.isFinite(f.datum) && f.height > 4, String(b.id));
    }
  }
  assert.ok(fitted.filter(b => b.fit.features.some(f => f.kind === 'dormer')).length >= 2);
  assert.ok(fitted.every(b => b.fit.features.some(f => f.kind === 'door' || f.kind === 'porch' || f.kind === 'garage-door')));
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
