import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer, MAT } = await import('../../public/golf/js/houses.js');
const { woodwardPhotoFit, woodwardPhotoIds } = await import('../../public/golf/js/woodward-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);

// Reapply to the live map's measured walls with the photo layer removed.
const raw = new Map(w.course.buildings.map(b => [b.id, { ...b, fit: undefined }]));
const allowed = [567715435, 301809902, 338290344, 1063234280, 73896519, 1055776895, 960142929,
  963980942, 687490038, 846208350, 791430737, 1018580715];
const fitted = woodwardPhotoIds.map(id => woodwardPhotoFit(raw.get(id)));

test('Woodward fits only listed ids, stay inside the camera guard and keep measured data', () => {
  assert.ok(woodwardPhotoIds.length >= 9);
  assert.equal(new Set(woodwardPhotoIds).size, woodwardPhotoIds.length);
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(woodwardPhotoIds[i]);
    assert.ok(allowed.includes(b.id));
    assert.notEqual(b, src, String(b.id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.equal(street, 'Woodward Street');
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n >= 2488 && n <= 2547));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(b.id));
    assert.equal(b.poly, src.poly);
    assert.equal(b.roofParts, src.roofParts);
    assert.equal(b.front, src.front);
    assert.equal(b.style.source, 'seen');
    assert.ok(b.style.wallColour && b.style.roofColour);
    assert.ok(b.entryWalk || b.driveway, String(b.id));
    assert.equal(woodwardPhotoFit(b), b);
  }
  assert.equal(woodwardPhotoFit({ id: 1, kind: 'house' }).id, 1);
  const shed = { ...raw.get(567715435), kind: 'garage' };
  assert.equal(woodwardPhotoFit(shed), shed);
});

test('Woodward photo details: garages, dormer, chimneys, porches and metal roofs', () => {
  const fit = id => fitted[woodwardPhotoIds.indexOf(id)];
  const kinds = (id, kind) => fit(id).fit.features.filter(f => f.kind === kind);
  assert.equal(kinds(1063234280, 'garage-door').length, 1);
  assert.ok(kinds(791430737, 'garage-door')[0].openDepth > 0);
  assert.equal(kinds(960142929, 'dormer').length, 1);
  assert.ok(kinds(960142929, 'porch')[0].postBase);
  for (const id of [301809902, 338290344, 960142929, 687490038]) assert.equal(kinds(id, 'chimney').length, 1);
  for (const id of [567715435, 963980942, 846208350]) assert.equal(fit(id).style.roofMaterial, 'metal');
  assert.equal(fit(567715435).driveway.material, 'gravel');
  // West side faces east toward the street, east side faces west.
  for (const b of fitted) assert.ok(Math.abs(b.front - (b.poly[0][0] < 846 ? Math.PI / 2 : 3 * Math.PI / 2)) < .1);
});

test('Woodward meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const b of fitted) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], String(b.id));
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), b.id);
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(mesh.mat.every(m => m !== undefined), String(b.id));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), b.id + ' ' + lod + ' ' + built.triangles);
    }
  }
});

test('the Woodward entry has a lattice screen opposite the door at street level', () => {
  const home = fitted.find(b=>b.id===1055776895);
  const porch = home.fit.features.find(f=>f.kind==='porch');
  const door = home.fit.features.find(f=>f.kind==='door');
  assert.ok(porch.u0 + (porch.u1-porch.u0)*porch.railing[1] < door.u);
  for (const lod of ['near','far']) {
    const mesh = new GeoBuffer();
    buildBuilding(mesh,home,{ground,yardWorld:w,lod});
    assert.equal(mesh.mat.includes(MAT.LATTICE),lod==='near');
  }
});
