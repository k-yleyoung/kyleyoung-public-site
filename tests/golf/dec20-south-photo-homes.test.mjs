import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec20SouthPass, dec20SouthIds, DEC20_SOUTH_TREE_RETURNS } = await import('../../public/golf/js/dec20-south-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);

const live = new Map(w.course.buildings.map(b => [b.id, b]));
// The kinds the buildings were mapped with; the pass re-kinds shops mapped as
// houses and the garage behind the Smith Street mobile home.
const MAPPED = {
  1026501641: 'house', 177905283: 'house', 360287731: 'house', 72795455: 'house', 264941344: 'house',
  10121912: 'house', 478049675: 'house', 677286834: 'house', 554564783: 'house', 573014743: 'house',
  910007212: 'house', 299054384: 'garage', 570287853: 'commercial', 951370401: 'house',
};
// The live map already carries the photo layer; strip it to refit the measured building.
const unfitted = id => {
  const b = live.get(id);
  return { ...b, kind: MAPPED[id] ?? 'industrial', fit: undefined, style: { ...b.style, source: undefined } };
};
const raw = new Map(dec20SouthIds.map(id => [id, unfitted(id)]));
const fitted = dec20SouthIds.map(id => dec20SouthPass.fit(raw.get(id)));
const byId = id => fitted[dec20SouthIds.indexOf(id)];

test('the south pass fits only its listed ids', () => {
  assert.ok(dec20SouthIds.length >= 15, String(dec20SouthIds.length));
  assert.equal(new Set(dec20SouthIds).size, dec20SouthIds.length);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (dec20SouthIds.includes(b.id)) continue;
    const open = { ...b, fit: undefined, style: { ...b.style, source: undefined } };
    assert.equal(dec20SouthPass.fit(open), open, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  for (const id of dec20SouthIds) {
    const stranger = { ...raw.get(id), id: id + 1 };
    if (!dec20SouthIds.includes(stranger.id)) assert.equal(dec20SouthPass.fit(stranger), stranger);
  }
  assert.equal(dec20SouthPass.fit({ id: 1, kind: 'house' }).id, 1);
  assert.equal(dec20SouthPass.fit(null), null);
});

test('each fit is photo-referenced inside the camera guard, keeps the measured outline and is idempotent', () => {
  for (const [i, b] of fitted.entries()) {
    const id = dec20SouthIds[i];
    const src = raw.get(id);
    assert.notEqual(b, src, String(id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.match(street, /(Street|Avenue|Road)$/, String(id));
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.equal(b.poly, src.poly, String(id));
    assert.equal(b.roofParts, src.roofParts, String(id));
    assert.equal(b.front, src.front, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok(b.style.wallColour && b.style.roofColour, String(id));
    assert.equal('workshop' in b, false, String(id));
    assert.equal(dec20SouthPass.fit(b), b, 'idempotent ' + id);
    // A building already fitted by another pass is never replaced.
    const other = { ...src, fit: { streetReference: { street: 'Other', camera: [x, z], views: [1] } } };
    assert.equal(dec20SouthPass.fit(other), other, String(id));
  }
  // Moved far from every camera, nothing is fitted.
  for (const id of dec20SouthIds) {
    const far = { ...raw.get(id), poly: raw.get(id).poly.map(([a, c]) => [a + 300, c]) };
    assert.equal(dec20SouthPass.fit(far), far, String(id));
  }
});

test('shops mapped as houses are re-kinded, the rest keep their kind', () => {
  for (const id of [1026501641, 177905283, 910007212, 360287731, 264941344, 10121912, 478049675, 677286834, 554564783, 573014743])
    assert.equal(byId(id).kind, 'industrial', String(id));
  assert.equal(byId(72795455).kind, 'garage');
  assert.equal(byId(299054384).kind, 'garage');
  assert.equal(byId(570287853).kind, 'commercial');
  assert.equal(byId(951370401).kind, 'commercial');
  for (const id of [823003973, 154577821, 893066924, 823000741, 823001290]) assert.equal(byId(id).kind, 'industrial', String(id));
});

test('the street hook really reaches every listed building in the live world', () => {
  for (const id of dec20SouthIds) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, byId(id).fit.streetReference, String(id));
    assert.equal(b.kind, byId(id).kind, String(id));
  }
});

test('the animal hospital stands at its Washington front grade, not 2 m into the slope', () => {
  // The lot falls about 2.7 m to the east; 1792 shows the front wall and door
  // at the walk, so the floor follows the front corners, not the median corner.
  const b = live.get(951370401);
  const front = [[242.66, 3647.63], [242.88, 3633.31]].map(([x, z]) => ground(x, z));
  const built = buildBuilding(new GeoBuffer(), b, { ground, lod: 'near', yardWorld: w });
  assert.deepEqual(built.warnings, []);
  for (const g of front) assert.ok(built.floor >= g && built.floor - g < .5, built.floor + ' ' + g);
  assert.ok(Math.min(...b.poly.map(([x, z]) => ground(x, z))) < built.floor - 2.4);
  const kinds = kind => b.fit.features.filter(f => f.kind === kind && f.face === 'front');
  assert.equal(kinds('door').length, 1);
  assert.equal(kinds('window').length, 2);
  assert.equal(b.fit.noSign, true);
});

test('photo details survive into the fits', () => {
  const kinds = (id, kind) => byId(id).fit.features.filter(f => f.kind === kind);
  // Storage rows: ten roll-up doors each (1744, 1747).
  assert.equal(kinds(264941344, 'garage-door').length, 10);
  assert.equal(kinds(478049675, 'garage-door').length, 10);
  // Tow shop: one roll-up door and a blank sign board, no lettering (1950).
  assert.equal(kinds(1026501641, 'garage-door').length, 1);
  assert.ok(kinds(1026501641, 'wall-trim').length >= 4);
  for (const b of fitted) assert.equal(b.signText, undefined, String(b.id));
  // Red-brick factory chimney (1923) and the shake pent roof and false front on North Washington (1778).
  assert.equal(kinds(573014743, 'chimney').length, 1);
  assert.equal(kinds(570287853, 'awning').length, 1);
  assert.ok(byId(570287853).fit.parts.some(p => p.type === 'flat') && byId(570287853).fit.parts.some(p => p.type === 'gable'));
  // Dock door in the block lean-to (1995).
  assert.equal(kinds(360287731, 'garage-door').length, 1);
  // Steel man doors stay unglazed.
  for (const b of fitted) for (const f of b.fit.features ?? []) if (f.plain) assert.equal(f.glazedPanel, null, String(b.id));
});

test('the photographed tree returns are dropped once', () => {
  for (const row of DEC20_SOUTH_TREE_RETURNS)
    assert.equal(w.course.photoTreeExclusions.filter(r => r.every((v, i) => v === row[i])).length, 1, row.join(','));
  const t = w.trees;
  for (const [x, z, h, r] of DEC20_SOUTH_TREE_RETURNS) {
    for (let i = 0; i < t.length; i += 5)
      assert.ok(!(t[i] === x && t[i + 1] === z && Math.abs(t[i + 2] - h) < 0.05 && Math.abs(t[i + 3] - r) < 0.05), x + ',' + z);
  }
  const course = { buildings: [fitted[0]] };
  dec20SouthPass.finish(course);
  dec20SouthPass.finish(course);
  assert.equal(course.photoTreeExclusions.length, DEC20_SOUTH_TREE_RETURNS.length);
  const empty = { buildings: [raw.get(dec20SouthIds[0])] };
  dec20SouthPass.finish(empty);
  assert.equal(empty.photoTreeExclusions, undefined);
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
