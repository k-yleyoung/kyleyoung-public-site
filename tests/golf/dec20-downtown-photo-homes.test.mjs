import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { arcadeTenant } = await import('../../public/golf/js/retail.js');
const { dec20DowntownPass, dec20DowntownIds } = await import('../../public/golf/js/dec20-downtown-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);

const live = new Map(w.course.buildings.map(b => [b.id, b]));
// The live map already carries the photo layer; strip it to refit the measured building.
const unfitted = id => {
  const b = live.get(id);
  return { ...b, fit: undefined, style: { ...b.style, source: undefined } };
};
const raw = new Map(dec20DowntownIds.map(id => [id, unfitted(id)]));
const fitted = dec20DowntownIds.map(id => dec20DowntownPass.fit(raw.get(id)));
const byId = id => fitted[dec20DowntownIds.indexOf(id)];
const LONG_REACH = ['commercial', 'industrial', 'civic', 'church', 'school'];

test('the downtown pass fits only its listed ids', () => {
  assert.deepEqual([...dec20DowntownIds].sort((a, b) => a - b), [776, 777, 866, 892]);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (dec20DowntownIds.includes(b.id)) continue;
    const open = { ...b, fit: undefined, style: { ...b.style, source: undefined } };
    assert.equal(dec20DowntownPass.fit(open), open, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  for (const id of dec20DowntownIds) {
    const stranger = { ...raw.get(id), id: id + 100000 };
    assert.equal(dec20DowntownPass.fit(stranger), stranger);
    // A reclassified lot is left alone.
    const house = { ...raw.get(id), kind: 'house' };
    assert.equal(dec20DowntownPass.fit(house), house, String(id));
  }
  assert.equal(dec20DowntownPass.fit({ id: 1, kind: 'house' }).id, 1);
  assert.equal(dec20DowntownPass.fit(null), null);
});

test('buildings held back keep the bespoke markers and tenant other tests rely on', () => {
  for (const id of [893, 426380081, 55682955]) assert.ok(!dec20DowntownIds.includes(id), String(id));
  assert.equal(arcadeTenant(live.get(893))?.key, 'orbit');
  assert.ok(live.get(426380081).washingtonSouth);
  assert.equal(live.get(55682955).cherryBlock?.key, 'shed');
});

test('each fit is photo-referenced inside the camera guard, keeps the measured outline and is idempotent', () => {
  for (const [i, b] of fitted.entries()) {
    const id = dec20DowntownIds[i];
    const src = raw.get(id);
    assert.notEqual(b, src, String(id));
    const { street, camera: [x, z], views, maxDistance } = b.fit.streetReference;
    assert.match(street, /(Street|Avenue)$/, String(id));
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(id));
    // 866 sits 40 m back across its car lot from the nearest camera; it is commercial,
    // so the long-reach guard (at most 75 m) applies.
    const reach = maxDistance === undefined ? 39 : maxDistance;
    if (maxDistance !== undefined) assert.ok(LONG_REACH.includes(b.kind) && maxDistance <= 75, String(id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < reach), String(id));
    assert.equal(b.poly, src.poly, String(id));
    assert.equal(b.roofParts, src.roofParts, String(id));
    assert.equal(b.front, src.front, String(id));
    assert.equal(b.kind, src.kind, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok(b.style.wallColour && b.style.roofColour, String(id));
    assert.equal(dec20DowntownPass.fit(b), b, 'idempotent ' + id);
    // A building already fitted by another pass is never replaced.
    const other = { ...src, fit: { streetReference: { street: 'Other', camera: [x, z], views: [1] } } };
    assert.equal(dec20DowntownPass.fit(other), other, String(id));
    // Moved far from every camera, nothing is fitted.
    const far = { ...src, poly: src.poly.map(([a, c]) => [a + 300, c]) };
    assert.equal(dec20DowntownPass.fit(far), far, String(id));
  }
});

test('the street hook really reaches every listed building in the live world', () => {
  for (const id of dec20DowntownIds) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, byId(id).fit.streetReference, String(id));
  }
});

test('the scanned return on the Hy-Vee pavilion roof is removed once, only with the fit', () => {
  const entry = [65.5, 1154.5, 7.8398590087890625, 2.5, 0];
  assert.equal(w.course.photoTreeExclusions.filter(t => t.every((v, i) => v === entry[i])).length, 1);
  assert.equal(w.treesNear(65.5, 1154.5, 1.5).length, 0);
  const course = { buildings: [live.get(892)], photoTreeExclusions: [] };
  dec20DowntownPass.finish(course);
  dec20DowntownPass.finish(course);
  assert.deepEqual(course.photoTreeExclusions, [entry]);
  const bare = { buildings: [raw.get(892)], photoTreeExclusions: [] };
  dec20DowntownPass.finish(bare);
  assert.deepEqual(bare.photoTreeExclusions, []);
});

test('photo details survive into the fits', () => {
  const kinds = (id, kind) => byId(id).fit.features.filter(f => f.kind === kind);
  // Hy-Vee (1084, 1077): a raised entry pavilion and back-room block over the
  // 6.1 m parapet, a truck dock door on the west block's return, four
  // pavilion windows, two rooftop units, and no sign or lettering.
  const hy = byId(892);
  assert.equal(hy.fit.noSign, true);
  assert.deepEqual(hy.fit.parts.filter(p => p.stepWalls).map(p => p.eave), [7.4, 7.56]);
  assert.equal(kinds(892, 'garage-door').length, 1);
  assert.equal(kinds(892, 'window').filter(f => f.style === 'picture' && f.face === 'front').length, 4);
  assert.equal(kinds(892, 'chimney').length, 2);
  // Car lot office (2232, 2230): blank orange sign board and the entry canopy.
  assert.ok(kinds(866, 'cladding').some(f => f.colour === '#e39a2c'));
  assert.equal(kinds(866, 'porch').length, 1);
  assert.equal(byId(866).style.form, 'mobile');
  // Irving outbuildings: the meter on 777's east gable, 776's glazed overhead door.
  assert.equal(kinds(777, 'service-meter').length, 1);
  assert.equal(byId(777).style.wall, 'metal');
  assert.equal(kinds(776, 'garage-door')[0].windows, 3);
  // Steel doors stay unglazed.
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
      if (b.id === 892 && lod === 'near') {
        // The long west wall stays at the parapet height: only the pavilion's
        // return rises to 7.56 m (the back-room block steps up behind it).
        for (const wall of built.faces.left.walls) assert.ok(wall.top <= 6.09 || wall.u0 > .9, JSON.stringify(wall));
      }
    }
  }
});
