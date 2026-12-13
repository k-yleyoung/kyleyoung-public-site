import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { eastNorthPass, eastNorthPhotoIds } = await import('../../public/golf/js/east-north-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const fit = b => eastNorthPass.fit(b, w.course);

// The live map already carries the photo layer; strip it to refit the measured walls.
const live = new Map(w.course.buildings.map(b => [b.id, b]));
const open = b => ({ ...b, fit: undefined, style: { ...b.style, source: undefined } });
const raw = new Map(eastNorthPhotoIds.map(id => [id, open(live.get(id))]));
const fitted = eastNorthPhotoIds.map(id => fit(raw.get(id)));
const byId = id => fitted[eastNorthPhotoIds.indexOf(id)];
const kinds = (id, kind) => byId(id).fit.features.filter(f => f.kind === kind);

// Seen in the photos but deliberately left alone (gone, hidden or too little seen).
const skipped = [756, 84163042, 315318048, 615, 383719642, 461779825, 38908287, 842, 58350168, 348956661, 196562087];

test('the northeast pass fits only its listed ids', () => {
  assert.ok(eastNorthPhotoIds.length >= 45);
  assert.equal(new Set(eastNorthPhotoIds).size, eastNorthPhotoIds.length);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (eastNorthPhotoIds.includes(b.id)) continue;
    const other = open(b);
    assert.equal(fit(other), other, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  for (const id of skipped) {
    assert.ok(!eastNorthPhotoIds.includes(id), String(id));
    const b = live.get(id);
    if (b && b.style?.source !== 'seen') assert.equal(fit(b), b, String(id));
  }
  for (const id of eastNorthPhotoIds) {
    const stranger = { ...raw.get(id), id: id + 1 };
    if (!eastNorthPhotoIds.includes(stranger.id)) assert.equal(fit(stranger), stranger);
  }
  assert.equal(fit({ id: 1, kind: 'house' }).id, 1);
  assert.equal(fit(null), null);
  // An earlier photo fit is never replaced.
  const done = { ...raw.get(889895964), fit: { streetReference: { street: 'Elsewhere', camera: [0, 0], views: [1] } } };
  assert.equal(fit(done), done);
  const seen = { ...raw.get(889895964), style: { ...raw.get(889895964).style, source: 'seen' } };
  assert.equal(fit(seen), seen);
});

test('each fit is photo-referenced inside the camera guard and keeps the measured outline', () => {
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(eastNorthPhotoIds[i]);
    assert.notEqual(b, src, String(src.id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.match(street, /(Street|Drive|Lane|Road|Terrace|Circle|Village|Avenue|232)$/, String(b.id));
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(b.id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(b.id));
    assert.equal(b.poly, src.poly);
    assert.equal(b.roofParts, src.roofParts);
    assert.equal(b.front, src.front);
    assert.equal(b.kind, src.kind);
    assert.equal(b.style.source, 'seen');
    assert.ok(b.style.wallColour && b.style.roofColour, String(b.id));
    assert.equal(fit(b), b, 'idempotent ' + b.id);
  }
  // Moved far from every camera, nothing is fitted.
  for (const id of [889895964, 814, 808419185]) {
    const far = { ...raw.get(id), poly: raw.get(id).poly.map(([a, c]) => [a + 200, c]) };
    assert.equal(fit(far), far, String(id));
  }
});

test('the street hook really reaches every listed building in the live world', () => {
  for (const id of eastNorthPhotoIds) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, byId(id).fit.streetReference, String(id));
    assert.equal(b.poly, raw.get(id).poly);
  }
});

test('photo details: mobile-home skirts, open bays, garage doors, chimneys and metal roofs', () => {
  // Jennifer Lane single-wides stand on coloured skirts drawn as the lower wall band.
  for (const id of [889895964, 602194617, 200907247, 356930055]) {
    const { style } = byId(id);
    assert.equal(style.form, 'mobile');
    assert.equal(style.roofMaterial, 'metal');
    assert.equal(style.wall2.where, 'lower');
  }
  assert.deepEqual(byId(602194617).fit.blankFaces, ['front']);
  // Open garage bays are recessed into the measured walls.
  for (const id of [808, 887, 521949191, 241396469]) {
    assert.ok(kinds(id, 'garage-door').some(f => f.openDepth > 0 && f.wallAt), String(id));
  }
  assert.equal(kinds(649252722, 'garage-door').length, 2);
  assert.equal(kinds(617380197, 'garage-door').length, 2);
  assert.equal(kinds(504820612, 'garage-door')[0].windows, 5);
  for (const id of [814, 241396469, 661]) assert.equal(kinds(id, 'chimney').length, 1, String(id));
  for (const id of [183209199, 504820612]) assert.equal(byId(id).style.roofMaterial, 'metal', String(id));
  // 814: brick with sided gables, the recessed entry and the leaded square light.
  assert.equal(byId(814).style.wall, 'brick');
  assert.equal(byId(814).style.wall2.where, 'gables');
  assert.ok(kinds(814, 'window').some(f => f.panes?.[0] === 3 && f.panes?.[1] === 3));
});

test('fitted meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  // Built from the live map, i.e. exactly what the street-view hook produced.
  for (const b of eastNorthPhotoIds.map(id => live.get(id))) {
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
