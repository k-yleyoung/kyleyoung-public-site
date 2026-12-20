import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec20bSouthwestPass, dec20bSouthwestIds } = await import('../../public/golf/js/dec20b-southwest-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);

const live = new Map(w.course.buildings.map(b => [b.id, b]));
// The live map already carries the photo layer; strip it to refit the measured building.
const unfitted = id => {
  const b = live.get(id);
  return { ...b, kind: b.kind === 'carport' ? 'garage' : b.kind, fit: undefined, style: { ...b.style, source: undefined } };
};
const raw = new Map(dec20bSouthwestIds.map(id => [id, unfitted(id)]));
const fitted = dec20bSouthwestIds.map(id => dec20bSouthwestPass.fit(raw.get(id)));
const byId = id => fitted[dec20bSouthwestIds.indexOf(id)];

test('the round-two south-west pass fits only its listed ids', () => {
  assert.ok(dec20bSouthwestIds.length >= 15, String(dec20bSouthwestIds.length));
  assert.equal(new Set(dec20bSouthwestIds).size, dec20bSouthwestIds.length);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (dec20bSouthwestIds.includes(b.id)) continue;
    const open = { ...b, fit: undefined, style: { ...b.style, source: undefined } };
    assert.equal(dec20bSouthwestPass.fit(open), open, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  for (const id of dec20bSouthwestIds) {
    const stranger = { ...raw.get(id), id: id + 1 };
    if (!dec20bSouthwestIds.includes(stranger.id)) assert.equal(dec20bSouthwestPass.fit(stranger), stranger);
  }
  const lone = { id: 1, kind: 'house' };
  assert.equal(dec20bSouthwestPass.fit(lone), lone);
  assert.equal(dec20bSouthwestPass.fit(null), null);
});

test('each fit is photo-referenced inside the camera guard, keeps the measured outline and is idempotent', () => {
  for (const [i, b] of fitted.entries()) {
    const id = dec20bSouthwestIds[i];
    const src = raw.get(id);
    assert.notEqual(b, src, String(id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.match(street, /Street$/, String(id));
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.equal(b.poly, src.poly, String(id));
    assert.equal(b.roofParts, src.roofParts, String(id));
    assert.equal(b.front, src.front, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok((b.kind === 'carport' || b.style.wallColour) && b.style.roofColour, String(id));
    assert.equal(b.workshop, undefined, String(id));
    assert.equal(dec20bSouthwestPass.fit(b), b, 'idempotent ' + id);
    // A building already fitted by another pass is never replaced.
    const other = { ...src, fit: { streetReference: { street: 'Other', camera: [x, z], views: [1] } } };
    assert.equal(dec20bSouthwestPass.fit(other), other, String(id));
    const seen = { ...src, style: { ...src.style, source: 'seen' } };
    assert.equal(dec20bSouthwestPass.fit(seen), seen, String(id));
  }
  // Moved far from every camera, nothing is fitted.
  for (const id of dec20bSouthwestIds) {
    const far = { ...raw.get(id), poly: raw.get(id).poly.map(([a, c]) => [a + 300, c]) };
    assert.equal(dec20bSouthwestPass.fit(far), far, String(id));
  }
});

test('the street hook really reaches every listed building in the live world', () => {
  for (const id of dec20bSouthwestIds) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, byId(id).fit.streetReference, String(id));
  }
});

test('photo details survive into the fits', () => {
  const kinds = (id, kind) => byId(id).fit.features.filter(f => f.kind === kind);
  // 133060164: a church under one north-south gable with a cross on its blank south end.
  const church = byId(133060164);
  assert.equal(church.kind, 'church');
  assert.equal(church.fit.outlineWalls, false);
  assert.deepEqual(church.fit.parts.map(p => [p.type, p.heading]), [['gable', 'compass']]);
  assert.equal(kinds(133060164, 'wall-trim').filter(f => f.face === 'left').length, 2);
  assert.ok(church.fit.blankFaces.includes('left'));
  // Open bays are recesses behind their walls; one holds stored gear.
  for (const id of [999459192, 323712773]) {
    const bay = kinds(id, 'garage-door').find(f => Number.isFinite(f.openDepth));
    assert.ok(bay && bay.wallAt.every(Number.isFinite), String(id));
  }
  assert.ok(kinds(999459192, 'garage-door')[0].shelving);
  // 513037793: an exterior stone chimney with a footing, a portico, purple shrubs by the porch.
  assert.ok(kinds(513037793, 'chimney').some(f => f.material === 'stone' && Number.isFinite(f.base)));
  assert.equal(kinds(513037793, 'porch').length, 1);
  assert.ok(byId(513037793).fit.planting.every(p => p.kind === 'shrub' && p.face === 'front'));
  // Garages, the carport and the mobile home.
  for (const id of [74911754, 953216709, 323712773, 999459192, 189650630]) assert.equal(byId(id).kind, 'garage', String(id));
  assert.equal(byId(575521946).kind, 'carport');
  assert.ok(byId(575521946).coverPosts.length >= 6);
  assert.equal(byId(533027512).style.form, 'mobile');
  // Plain doors stay unglazed; sign boards carry no lettering.
  for (const b of fitted) {
    for (const f of b.fit.features ?? []) {
      if (f.plain) assert.equal(f.glazedPanel, null, String(b.id));
      assert.ok(!('text' in f) && !('label' in f) && !('sign' in f) && !('lines' in f), String(b.id));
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
