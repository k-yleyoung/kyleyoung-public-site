import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { cherryWilliamsPass, cherryWilliamsIds } = await import('../../public/golf/js/cherry-williams-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const fit = b => cherryWilliamsPass.fit(b, w.course);

// Reapply to the live map's measured walls with the photo layer removed.
const live = new Map(w.course.buildings.map(b => [b.id, b]));
const raw = new Map(w.course.buildings.map(b => [b.id, { ...b, fit: undefined }]));
const allowed = [180705675, 39062072, 762250856, 1011776432, 923756377, 82727700, 76652495, 310341956,
  97360947, 568834001, 759853734, 219714188, 617578922, 484212104, 161684716, 284021386, 81800330,
  792908086, 935871582, 601518979, 1066753321, 568267427, 521815865, 736743634, 447790908, 249196300,
  194682955, 325364086, 31310599, 542865930, 266849956, 473307990];
const streets = ['East Street', 'Frederick Street', 'Williams Street', 'Cherry Street'];
const fitted = cherryWilliamsIds.map(id => fit(raw.get(id)));

test('the southwest pass fits only listed houses, inside the camera guard, keeping measured data', () => {
  assert.ok(cherryWilliamsIds.length >= 20);
  assert.equal(new Set(cherryWilliamsIds).size, cherryWilliamsIds.length);
  assert.deepEqual([...cherryWilliamsIds].sort(), [...allowed].sort());
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(cherryWilliamsIds[i]);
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

test('the southwest pass leaves unlisted ids, outbuildings and other passes alone', () => {
  const other = { id: 1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(fit(other), other);
  for (const id of [171422117, 515764910, 88011048, 34335090, 128063801, 10121912]) {
    const b = raw.get(id);
    if (b) assert.equal(fit(b), b, String(id));
  }
  const shed = { ...raw.get(180705675), kind: 'garage' };
  assert.equal(fit(shed), shed);
  const done = { ...raw.get(180705675), fit: { streetReference: { street: 'Elsewhere', camera: [0, 0], views: [1] } } };
  assert.equal(fit(done), done);
});

test('the camera guard refuses a footprint that has moved away from the survey position', () => {
  const src = raw.get(39062072);
  const moved = { ...src, poly: src.poly.map(([x, z]) => [x + 200, z]) };
  assert.equal(fit(moved), moved);
});

test('the live city world reaches every southwest fit through the street-view hook', () => {
  for (const [i, id] of cherryWilliamsIds.entries()) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, fitted[i].fit.streetReference, String(id));
    assert.equal(b.poly, raw.get(id).poly);
  }
});

test('southwest photo details: metal roofs, covered porches, garages and chimneys', () => {
  const home = id => fitted[cherryWilliamsIds.indexOf(id)];
  const kinds = (id, kind) => home(id).fit.features.filter(f => f.kind === kind);
  for (const id of [180705675, 39062072, 762250856, 97360947, 792908086]) assert.equal(home(id).style.roofMaterial, 'metal');
  for (const id of [180705675, 284021386]) {
    assert.equal(home(id).style.porch, 'full');
    assert.equal(kinds(id, 'porch')[0].roof, 'main');
  }
  assert.equal(kinds(76652495, 'garage-door').length, 1);
  assert.equal(kinds(219714188, 'garage-door').length, 1);
  for (const id of [97360947, 219714188, 935871582, 601518979, 82727700, 759853734]) assert.equal(kinds(id, 'chimney').length, 1);
  assert.equal(kinds(161684716, 'dormer').length, 1);
  assert.ok(kinds(161684716, 'porch')[0].postBase);
  assert.equal(kinds(762250856, 'awning').length, 1);
  assert.deepEqual(home(310341956).fit.blankFaces, ['front']);
  for (const id of [194682955, 736743634]) assert.equal(kinds(id, 'garage-door').length, 1);
  assert.equal(kinds(249196300, 'chimney').length, 1);
  assert.equal(kinds(521815865, 'awning').length, 1);
  for (const id of [325364086, 31310599, 521815865]) assert.equal(home(id).style.roofMaterial, 'metal');
  assert.equal(kinds(31310599, 'porch')[0].face, 'left');
  assert.equal(kinds(542865930, 'door').filter(f => f.face === 'right').length, 2);
  assert.ok(kinds(266849956, 'window').some(f => f.style === 'round-louvre' && f.gable));
  assert.ok(home(473307990).fit.parts.some(p => Array.isArray(p.ridgeAt)));
});

test('southwest meshes build without warnings, with finite geometry and bounded near/far costs', () => {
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
