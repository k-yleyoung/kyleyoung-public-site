import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { samuelCowgillPass, samuelCowgillIds } = await import('../../public/golf/js/samuel-cowgill-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const fit = b => samuelCowgillPass.fit(b, w.course);

// Reapply to the live map's measured walls with the photo layer removed.
const live = new Map(w.course.buildings.map(b => [b.id, b]));
const raw = new Map(w.course.buildings.map(b => [b.id, { ...b, fit: undefined, style: { ...b.style, source: undefined } }]));
const allowed = [20510553, 948621438, 629830434, 41145241, 896040215, 254914622, 99848299, 377383398,
  890002268, 691970876, 1028613668, 278285937, 331136580, 259344817, 662854980, 67550129, 186400453,
  558215682, 41980502, 26833866, 1034817065, 717805702, 1042705260, 417944731, 531868873];
const streets = ['Cowgill Street', 'Samuel Street', '2nd Street', '3rd Street', 'Curtis Street'];
const fitted = samuelCowgillIds.map(id => fit(raw.get(id)));
const home = id => fitted[samuelCowgillIds.indexOf(id)];
const kinds = (id, kind) => home(id).fit.features.filter(f => f.kind === kind);

test('the Samuel and Cowgill pass fits only listed houses, inside the camera guard, keeping measured data', () => {
  assert.ok(samuelCowgillIds.length >= 25);
  assert.equal(new Set(samuelCowgillIds).size, samuelCowgillIds.length);
  assert.deepEqual([...samuelCowgillIds].sort(), [...allowed].sort());
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(samuelCowgillIds[i]);
    assert.ok(src, String(samuelCowgillIds[i]));
    assert.equal(src.kind, 'house', String(src.id));
    assert.notEqual(b, src, String(src.id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.ok(streets.includes(street), String(b.id));
    assert.ok(views.length > 0 && views.every(Number.isInteger), String(b.id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(b.id));
    assert.equal(b.poly, src.poly);
    assert.equal(b.roofParts, src.roofParts);
    assert.equal(b.front, src.front);
    assert.equal(b.style.source, 'seen');
    assert.ok(b.style.wallColour && b.style.roofColour, String(b.id));
    assert.ok(b.fit.features.length >= 2, String(b.id));
    // Idempotent: a fitted house passes through untouched.
    assert.equal(fit(b), b);
  }
});

test('the Samuel and Cowgill pass leaves unlisted ids, outbuildings and other passes alone', () => {
  const other = { id: 1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(fit(other), other);
  assert.equal(fit(undefined), undefined);
  // Skipped candidates and the cherry-williams pass's ids on nearby streets.
  for (const id of [644443268, 752068510, 714803796, 939315002, 645028175, 957356456,
    606308432, 723161206, 180705675, 598024082]) {
    const b = raw.get(id);
    if (b) assert.equal(fit(b), b, String(id));
  }
  const shed = { ...raw.get(20510553), kind: 'garage' };
  assert.equal(fit(shed), shed);
  const done = { ...raw.get(20510553), fit: { streetReference: { street: 'Elsewhere', camera: [0, 0], views: [1] } } };
  assert.equal(fit(done), done);
  const seen = { ...raw.get(20510553), style: { ...raw.get(20510553).style, source: 'seen' } };
  assert.equal(fit(seen), seen);
});

test('the camera guard refuses a footprint that has moved away from the survey position', () => {
  for (const id of [41145241, 1028613668, 531868873]) {
    const src = raw.get(id);
    const moved = { ...src, poly: src.poly.map(([x, z]) => [x + 200, z]) };
    assert.equal(fit(moved), moved, String(id));
  }
});

test('the live city world reaches every Samuel and Cowgill fit through the street-view hook', () => {
  for (const [i, id] of samuelCowgillIds.entries()) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, fitted[i].fit.streetReference, String(id));
    assert.equal(b.poly, raw.get(id).poly);
    assert.equal(b.roofParts, raw.get(id).roofParts);
  }
});

test('Samuel and Cowgill photo details: roofs, open garages, mobiles, porches and chimneys', () => {
  for (const id of [20510553, 948621438, 331136580, 1042705260]) assert.equal(home(id).style.roofMaterial, 'metal', String(id));
  for (const id of [948621438, 99848299, 331136580]) assert.equal(home(id).style.form, 'mobile', String(id));
  for (const id of [41145241, 896040215]) {
    const [door] = kinds(id, 'garage-door');
    assert.ok(door.openDepth >= .5 && door.openDepth <= 8 && door.wallAt.every(Number.isFinite), String(id));
  }
  for (const id of [629830434, 717805702, 417944731, 531868873]) assert.equal(kinds(id, 'chimney').length, 1, String(id));
  assert.equal(kinds(99848299, 'porch')[0].ramp.side, 'left');
  assert.deepEqual(home(186400453).fit.blankFaces, ['front']);
  assert.equal(home(186400453).style.wall2.where, 'gables');
  assert.ok(kinds(531868873, 'porch').every(p => p.face === 'right'));
  assert.equal(home(890002268).style.storeys, 2);
  // Every roof override carries a compass heading so houses.js keeps its axis.
  for (const b of fitted) {
    for (const p of b.fit.parts ?? []) {
      assert.ok(p.heading === 'compass' && Number.isFinite(p.angle) && Number.isFinite(p.datum), String(b.id));
      assert.ok(p.ridge >= p.eave, String(b.id));
    }
  }
});

test('Samuel and Cowgill meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const b of fitted) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], String(b.id));
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), String(b.id));
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(mesh.mat.every(m => m !== undefined), String(b.id));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), `${b.id} ${lod} ${built.triangles}`);
    }
  }
});
