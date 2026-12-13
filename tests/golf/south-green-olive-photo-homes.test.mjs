import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { southGreenOlivePass, southGreenOliveIds } = await import('../../public/golf/js/south-green-olive-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const fit = b => southGreenOlivePass.fit(b, w.course);

// Reapply to the live map's measured walls with the photo layer removed.
const live = new Map(w.course.buildings.map(b => [b.id, b]));
const raw = new Map(w.course.buildings.map(b => [b.id, { ...b, fit: undefined, style: { ...b.style, source: undefined } }]));
const allowed = [763706948, 305391350, 611931136, 548947967, 726025680, 579879777, 623194918, 352327581, 191907366,
  254402423, 920507575, 633187103, 1006325285, 644034650, 1066875956, 361959120, 180834992, 946594517, 943184629,
  246139388, 1063131046, 829934801, 801441628, 844669489, 607988104];
const streets = ['Green Street', 'Olive Street', 'Smith Street', 'Church Street', 'Vine Street', 'Conn Street', 'Madison Street'];
const fitted = southGreenOliveIds.map(id => fit(raw.get(id)));
const home = id => fitted[southGreenOliveIds.indexOf(id)];
const kinds = (id, kind) => home(id).fit.features.filter(f => f.kind === kind);

test('the Green and Olive pass fits only listed houses, inside the camera guard, keeping measured data', () => {
  assert.ok(southGreenOliveIds.length >= 24);
  assert.equal(new Set(southGreenOliveIds).size, southGreenOliveIds.length);
  assert.deepEqual([...southGreenOliveIds].sort(), [...allowed].sort());
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(southGreenOliveIds[i]);
    assert.ok(src, String(southGreenOliveIds[i]));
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

test('the Green and Olive pass leaves unlisted ids, outbuildings and other passes alone', () => {
  const other = { id: 1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(fit(other), other);
  assert.equal(fit(undefined), undefined);
  // Skipped candidates, and Green Street houses already fitted by the greenStreet modules.
  for (const id of [94824073, 1014987965, 542409034, 106979106, 72795455, 703693265, 80176785,
    695491910, 921210293, 493870702, 1000848441, 277327625]) {
    const b = raw.get(id);
    if (b) assert.equal(fit(b), b, String(id));
  }
  const shed = { ...raw.get(763706948), kind: 'garage' };
  assert.equal(fit(shed), shed);
  const done = { ...raw.get(763706948), fit: { streetReference: { street: 'Elsewhere', camera: [0, 0], views: [1] } } };
  assert.equal(fit(done), done);
  const seen = { ...raw.get(763706948), style: { ...raw.get(763706948).style, source: 'seen' } };
  assert.equal(fit(seen), seen);
});

test('the camera guard refuses a footprint that has moved away from the survey position', () => {
  for (const id of [763706948, 180834992, 946594517, 801441628]) {
    const src = raw.get(id);
    const moved = { ...src, poly: src.poly.map(([x, z]) => [x + 200, z]) };
    assert.equal(fit(moved), moved, String(id));
  }
});

test('the live city world reaches every Green and Olive fit through the street-view hook', () => {
  for (const [i, id] of southGreenOliveIds.entries()) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, fitted[i].fit.streetReference, String(id));
    assert.equal(b.poly, raw.get(id).poly);
    assert.equal(b.roofParts, raw.get(id).roofParts);
  }
});

test('Green and Olive photo details: roofs, mobiles, open bays, porches, dormer and chimneys', () => {
  for (const id of [611931136, 548947967, 623194918, 352327581, 633187103, 946594517, 829934801, 844669489, 254402423]) {
    assert.equal(home(id).style.roofMaterial, 'metal', String(id));
  }
  for (const id of [623194918, 352327581, 1006325285, 829934801, 844669489, 254402423]) {
    assert.equal(home(id).style.form, 'mobile', String(id));
  }
  // Open breezeway and carport bays are recesses with a surveyed wall point.
  for (const id of [548947967, 1006325285, 946594517]) {
    const open = kinds(id, 'garage-door').filter(g => g.openDepth);
    assert.equal(open.length, 1, String(id));
    assert.ok(open[0].openDepth >= .5 && open[0].openDepth <= 8 && open[0].wallAt.every(Number.isFinite), String(id));
  }
  for (const id of [726025680, 633187103]) assert.equal(kinds(id, 'chimney').length, 1, String(id));
  assert.deepEqual(kinds(633187103, 'chimney')[0].pos, [-505.0, 3421.0]);
  const [dormer] = kinds(180834992, 'dormer');
  assert.equal(dormer.face, 'right');
  assert.ok(dormer.pos.every(Number.isFinite));
  assert.equal(kinds(180834992, 'porch')[0].roof, 'main');
  assert.ok(home(180834992).fit.roofOutline.length === 4);
  assert.deepEqual(kinds(801441628, 'porch')[0].screen, [0, 1]);
  assert.equal(kinds(801441628, 'porch')[0].face, 'left');
  // Two-height houses build their walls from the roof parts so lower wings keep lower eaves.
  for (const id of [763706948, 920507575, 633187103, 254402423]) assert.equal(home(id).fit.outlineWalls, false, String(id));
  assert.deepEqual(home(726025680).fit.blankFaces, ['left']);
  assert.deepEqual(home(191907366).fit.blankFaces, ['front']);
  // Every roof override carries a compass heading so houses.js keeps its axis.
  for (const b of fitted) {
    for (const p of b.fit.parts ?? []) {
      assert.ok(p.heading === 'compass' && Number.isFinite(p.angle) && Number.isFinite(p.datum), String(b.id));
      assert.ok(p.ridge >= p.eave, String(b.id));
    }
  }
});

test('Green and Olive meshes build without warnings, with finite geometry and bounded near/far costs', () => {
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
