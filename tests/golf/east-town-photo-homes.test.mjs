import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { eastTownPass, eastTownIds, eastTownPhotoFit } = await import('../../public/golf/js/east-town-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const fit = b => eastTownPass.fit(b, w.course);

// The live map already carries this pass. Strip the photo layer (fit, the
// seen flag and the corrected kind) to refit the measured walls.
const live = new Map(w.course.buildings.map(b => [b.id, b]));
const formerKind = { 517004320: 'house' };
const mine = new Set(eastTownIds);
const raw = new Map([...live].map(([id, b]) => [id, mine.has(id)
  ? { ...b, fit: undefined, style: { ...b.style, source: undefined }, kind: formerKind[id] ?? b.kind } : b]));
const allowed = [
  // A north: McVey, 12th, Burnam, Hickory, Morningside, 15th Terrace, Villa, Central
  1002417894, 151011306, 624666691, 36463777, 144087482, 352780581, 480736577, 11015, 11016, 11017, 475425996,
  118751073, 360137416, 407549252, 220908287, 643434838,
  // B central: Jennifer, Kennedy Terrace, 10th, Kennedy Avenue, Maple, Comstock
  524371503, 691076271, 898635389, 350240775, 374417623, 362167201, 614918965, 911364552, 121263908, 1050453903,
  777885536, 414096345,
  // C east: Bridge, Chicago, Missouri, Montgomery, Orchard
  805069073, 702618982, 651273181, 167614366, 158079810, 820994131, 274137520, 763988104,
  // D south-west: Gale, Herriman, Wise, Hill, Slack, Vine, Edgerton
  37042893, 1047973980, 300504838, 689388705, 570801968, 862354473, 6081779, 517004320, 661454033, 298980887,
  // E south: Liberia, Herriford, Brunswick, Arthaud
  178632838, 851911339, 197117837, 413032568, 912537589, 624606969, 114384493, 267392905,
];
const streets = [
  '10th Street', '12th Street', '15th Terrace', 'Arthaud Street', 'Brunswick Street', 'Burnam Road',
  'Central Street', 'Chicago Avenue', 'Comstock Street', 'East Bridge Street', 'Edgerton Street', 'Gale Street',
  'Herriford Street', 'Herriman Street', 'Hickory Drive', 'Hill Street', 'Jennifer Lane', 'John F Kennedy Avenue',
  'John F Kennedy Terrace', 'Liberia Street', 'Maple Street', 'McVey Street', 'Missouri Avenue', 'Montgomery Street',
  'Morningside Drive', 'Orchard Street', 'Slack Street', 'Villa Street', 'Vine Street', 'Wise Street'];
const fitted = eastTownIds.map(id => fit(raw.get(id)));
const home = id => fitted[eastTownIds.indexOf(id)];
const kinds = (id, kind) => home(id).fit.features.filter(f => f.kind === kind);

test('the east-town pass fits only listed ids, inside the camera guard, keeping measured data', () => {
  assert.equal(new Set(eastTownIds).size, eastTownIds.length);
  assert.deepEqual([...eastTownIds].sort(), [...allowed].sort());
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(eastTownIds[i]);
    assert.ok(src, String(eastTownIds[i]));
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
    // The end-on single-wides 524371503 and 298980887 show one window only.
    assert.ok(b.fit.features.length >= ([524371503, 298980887].includes(b.id) ? 1 : 2), String(b.id));
    // Idempotent: a fitted building passes through untouched.
    assert.equal(fit(b), b, 'idempotent ' + b.id);
  }
});

test('the east-town pass leaves unlisted, skipped, already-fitted and wrong-kind buildings alone', () => {
  const other = { id: 1, kind: 'house', poly: [[1000, 850], [1010, 850], [1010, 860]] };
  assert.equal(fit(other), other);
  assert.equal(eastTownPhotoFit(null), null);
  assert.equal(eastTownPhotoFit(undefined), undefined);
  // Candidates the photos show hidden, demolished or not houses.
  for (const id of [
    787306155, 2015129, 48184675, 565001791, 941440158, 837400409, 517114029, 151055554,
    793977723, 1007709076, 893622560, 186054660, 128806942, 622702815, 249774141, 821104371, 423268321, 580910100,
    275611997, 432037148, 597015750, 494931799, 973534127, 342140856, 569731066, 822557099, 29675409, 73896519,
    1018580715, 761080279, 212952163, 2467027576, 472016888, 556236692, 313343327, 871949907, 913094012, 600437424,
    469573846, 487811925, 103418155, 482820422, 841739217, 441080311, 983715809, 573014743, 554564783, 823001290,
    665806503, 1026501641, 745927202, 964934965, 1024106295, 984558772, 177905283, 769966697, 910007212, 370762294,
    1040018100, 131754957, 676141198, 805256559, 823003973, 272394301, 151046063, 44078449, 12480509]) {
    const b = raw.get(id);
    if (b) assert.equal(fit(b), b, String(id));
  }
  const src = raw.get(1002417894);
  const seen = { ...src, style: { ...src.style, source: 'seen' } };
  assert.equal(fit(seen), seen);
  const done = { ...src, fit: { streetReference: { street: 'Elsewhere', camera: [0, 0], views: [1] } } };
  assert.equal(fit(done), done);
  const shed = { ...src, kind: 'shed' };
  assert.equal(fit(shed), shed);
  // A re-kinded garage is only taken from the kind the map gives it.
  const garage = raw.get(517004320);
  assert.equal(fit({ ...garage, kind: 'shed' }).kind, 'shed');
});

test('the camera guard refuses a footprint that has moved away from the survey position', () => {
  for (const id of eastTownIds) {
    const src = raw.get(id);
    const moved = { ...src, poly: src.poly.map(([x, z]) => [x + 200, z]) };
    assert.equal(fit(moved), moved, String(id));
  }
});

test('the live city world reaches every east-town fit through the street-view hook', () => {
  for (const [i, id] of eastTownIds.entries()) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, fitted[i].fit.streetReference, String(id));
    assert.equal(b.kind, fitted[i].kind, String(id));
    assert.equal(b.poly, raw.get(id).poly);
    assert.equal(b.roofParts, raw.get(id).roofParts);
  }
  assert.equal(live.get(517004320).kind, 'garage');
});

test('east-town photo details: roofs, garages, porches, chimneys and roof overrides', () => {
  const roofOf = id => home(id).style.roofMaterial;
  for (const id of [480736577, 11016, 350240775, 911364552, 1050453903, 763988104, 298980887, 413032568, 624606969,
    114384493, 691076271]) assert.equal(roofOf(id), 'metal', String(id));
  for (const id of [524371503, 691076271, 820994131, 763988104, 6081779, 298980887, 413032568]) {
    assert.equal(home(id).style.form, 'mobile', String(id));
  }
  for (const id of [36463777, 614918965, 805069073]) assert.equal(home(id).style.form, 'two-storey', String(id));
  assert.equal(home(151011306).style.wall, 'stucco');
  for (const id of [475425996, 118751073, 167614366]) assert.equal(home(id).style.wall, 'brick', String(id));
  // Garages: paired doors, single doors and open bays with a surveyed back wall.
  for (const id of [118751073, 360137416, 407549252, 777885536]) assert.equal(kinds(id, 'garage-door').length, 2, String(id));
  for (const id of [11016, 11017, 475425996, 898635389, 220908287, 805069073, 267392905, 121263908]) {
    assert.equal(kinds(id, 'garage-door').length, 1, String(id));
  }
  for (const id of [158079810, 114384493]) {
    const open = kinds(id, 'garage-door').filter(g => g.openDepth);
    assert.equal(open.length, 1, String(id));
    assert.ok(open[0].openDepth >= .5 && open[0].openDepth <= 8, String(id));
  }
  // The alley building on Vine is a garage with its door on the alley wall.
  assert.equal(home(517004320).kind, 'garage');
  assert.equal(kinds(517004320, 'garage-door')[0].face, 'right');
  // Chimneys: a block flue and a brick stack on 374417623, one stack on the others.
  assert.equal(kinds(374417623, 'chimney').length, 2);
  for (const id of [360137416, 220908287, 121263908, 167614366, 37042893, 862354473, 912537589, 624606969, 267392905]) {
    assert.equal(kinds(id, 'chimney').length, 1, String(id));
  }
  // Porches: brick-pier craftsman porches, ramps, a roof-carried porch and side entries.
  for (const id of [350240775, 614918965, 1050453903, 570801968, 197117837]) {
    assert.ok(kinds(id, 'porch').some(p => p.postBase), String(id));
  }
  for (const id of [362167201, 911364552]) assert.ok(kinds(id, 'porch').some(p => p.ramp), String(id));
  assert.equal(kinds(300504838, 'porch')[0].roof, 'main');
  assert.equal(kinds(1050453903, 'porch')[0].face, 'right');
  assert.equal(kinds(197117837, 'porch')[0].face, 'left');
  // Two-height and split-level houses take their walls from the roof parts.
  for (const id of [1050453903, 414096345, 805069073, 702618982, 300504838, 570801968, 6081779, 197117837, 912537589,
    624606969, 114384493]) assert.equal(home(id).fit.outlineWalls, false, String(id));
  // Every fit carries at least one opening or a fence on the photographed faces.
  for (const b of fitted) {
    assert.ok(b.fit.features.some(f => ['window', 'door', 'garage-door', 'downspout'].includes(f.kind)), String(b.id));
  }
  // Every roof override carries a compass heading (n: 1 or heading: 'compass') and a datum so
  // houses.js keeps its axis; 851911339 re-types its scanned hip as the photographed gable.
  assert.ok(home(851911339).fit.parts.every(p => p.type === 'gable' && p.heading === 'compass'));
  for (const b of fitted) {
    for (const p of b.fit.parts ?? []) {
      assert.ok((Number.isFinite(p.n) || p.heading === 'compass') && Number.isFinite(p.angle) && Number.isFinite(p.datum), String(b.id));
      assert.ok(p.ridge >= p.eave && p.eave > 1.5, String(b.id));
    }
  }
});

test('east-town meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const b of fitted) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], `${b.id} ${lod}`);
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), String(b.id));
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), `${b.id} ${lod} ${built.triangles}`);
    }
  }
});
