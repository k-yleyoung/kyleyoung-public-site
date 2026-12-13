import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { westSouthPass, westSouthIds } = await import('../../public/golf/js/west-south-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const fit = b => westSouthPass.fit(b, w.course);

// Reapply to the live map's measured walls with this photo layer removed.
const live = new Map(w.course.buildings.map(b => [b.id, b]));
const unseen = b => ({ ...b, fit: undefined, style: { ...b.style, source: undefined } });
const raw = new Map(w.course.buildings.map(b => [b.id, unseen(b)]));
const allowed = [71032689, 76141287, 79372385, 78434309, 71320929, 77564328, 71306868, 71427931, 1543642756,
  128463038, 247099186, 172693120, 1693312654, 40272321, 404847787, 1958048588, 1990212937, 1974724799,
  2019091977, 2024239370, 2007359961, 1853176471, 2034539489, 1863104130, 1898100061, 1867468234, 2035965140,
  1903462793, 2035658926, 1877016774, 194884246, 11262272, 307216286, 1642864968, 1735866460, 1645144825,
  1748038450, 317583731, 987394241, 611917255, 749526285, 793190242, 731756587, 1737369846, 119717446,
  617479695, 579955335, 558935241, 1599893006, 1642267509, 1729633139, 1571282989, 1704116274, 1652297188,
  1713950810, 826861578, 1694214829, 1728426390, 1650247781, 651977613, 114564484, 885137684, 937751810, 31355149];
const streets = ['Northwood Terrace', 'Westport Road', 'Hoyt Drive', 'Highland Avenue', 'Westview', 'Crescent Drive',
  'Jansen Street', 'Shy Drive', 'Summit Drive', 'Sunnyview Drive', 'Magnolia Street', 'Glenwood Drive',
  'Cooper Street', 'Calhoun Street', 'Grandview Avenue', 'Jennings Avenue', 'Rosewood Lane', 'Directory Street',
  'Hillcrest Street', 'Mansur Street', 'Rinehart Drive', 'Boehner Place', 'Irvin Place', 'Hogan Street',
  'Garr Field Avenue', 'Virginia Avenue', 'Walnut Street', 'Cherry Street', 'East Street', '5th Avenue'];
const fitted = westSouthIds.map(id => fit(raw.get(id)));

test('the southwest pass fits only listed houses, inside the camera guard, keeping measured data', () => {
  assert.ok(westSouthIds.length >= 60);
  assert.equal(new Set(westSouthIds).size, westSouthIds.length);
  assert.deepEqual([...westSouthIds].sort(), [...allowed].sort());
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(westSouthIds[i]);
    assert.ok(src, String(westSouthIds[i]));
    assert.equal(src.kind, 'house', String(src.id));
    assert.notEqual(b, src, String(src.id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.ok(streets.includes(street), `${b.id} ${street}`);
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
  // Skipped candidates (hidden, rear-only or misregistered) and houses fitted by earlier passes.
  for (const id of [73465578, 70774274, 402836991, 374028277, 1752255951, 559710256, 583071521, 627783948, 936, 962, 73497937]) {
    const b = live.get(id);
    if (b) assert.equal(fit(b), b, String(id));
  }
  const shed = { ...raw.get(71306868), kind: 'garage' };
  assert.equal(fit(shed), shed);
  const done = { ...raw.get(71306868), fit: { streetReference: { street: 'Elsewhere', camera: [0, 0], views: [1] } } };
  assert.equal(fit(done), done);
  const seen = { ...raw.get(71306868), style: { source: 'seen' } };
  assert.equal(fit(seen), seen);
});

test('the camera guard refuses a footprint that has moved away from the survey position', () => {
  for (const id of [71306868, 1958048588, 119717446]) {
    const src = raw.get(id);
    const moved = { ...src, poly: src.poly.map(([x, z]) => [x + 200, z]) };
    assert.equal(fit(moved), moved, String(id));
  }
});

test('the live city world reaches every southwest fit through the street-view hook', () => {
  for (const [i, id] of westSouthIds.entries()) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, fitted[i].fit.streetReference, String(id));
    assert.equal(b.poly, raw.get(id).poly);
  }
});

test('southwest photo details: carports, garages, metal buildings, chimneys and surveyed parts', () => {
  const home = id => fitted[westSouthIds.indexOf(id)];
  const kinds = (id, kind) => home(id).fit.features.filter(f => f.kind === kind);
  // Carport roofs on posts.
  for (const id of [71032689, 1599893006, 1990212937]) assert.equal(kinds(id, 'awning').length, 1, String(id));
  // Steel buildings: a Westview two-bay garage and East Street shop.
  for (const id of [172693120, 937751810, 114564484]) {
    assert.equal(home(id).style.roofMaterial, 'metal', String(id));
    assert.equal(home(id).style.wall, 'metal', String(id));
  }
  assert.equal(kinds(172693120, 'garage-door').length, 2);
  assert.deepEqual(home(172693120).fit.blankFaces, ['left', 'right', 'back']);
  // Split-level and wing massing from surveyed parts.
  assert.equal(home(78434309).fit.parts.length, 2);
  assert.equal(home(78434309).fit.outlineWalls, false);
  assert.equal(home(404847787).fit.parts.length, 2);
  for (const id of [71320929, 40272321]) assert.equal(home(id).fit.partsFromRoof, true, String(id));
  // Garages and chimneys seen in the photos.
  assert.equal(kinds(71306868, 'garage-door').length, 1);
  assert.equal(kinds(404847787, 'garage-door').length, 2);
  assert.equal(kinds(2024239370, 'garage-door').length, 3);
  for (const id of [1693312654, 2035965140, 1735866460, 119717446, 1642267509]) assert.equal(kinds(id, 'chimney').length, 1, String(id));
  // Street walls that are not the outline's front.
  assert.ok(kinds(71427931, 'door').every(f => f.face === 'right'));
  assert.ok(kinds(1543642756, 'garage-door').every(f => f.face === 'back'));
  // Raised deck across the Crescent ranch front and the full-width Highland deck.
  assert.ok(kinds(40272321, 'porch').some(f => f.railing));
  assert.ok(kinds(128463038, 'porch').some(f => f.railing));
});

test('southwest meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const b of fitted) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], `${b.id} ${lod}`);
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), String(b.id));
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(mesh.mat.every(m => m !== undefined), String(b.id));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), `${b.id} ${lod} ${built.triangles}`);
    }
  }
});
