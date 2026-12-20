import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec20bSouthPass, dec20bSouthIds, DEC20B_SOUTH_TREE_RETURNS } = await import('../../public/golf/js/dec20b-south-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);

const live = new Map(w.course.buildings.map(b => [b.id, b]));
// Shops and halls mapped as houses that the pass re-kinds; every other listed
// building keeps the kind it was mapped with.
const MAPPED = { 598932499: 'house', 1060487875: 'house', 754789694: 'house', 65481096: 'house', 797308535: 'house' };
const REKIND = { 598932499: 'industrial', 1060487875: 'industrial', 754789694: 'industrial', 65481096: 'industrial', 797308535: 'commercial' };
// The live map already carries the photo layer; strip it to refit the measured building.
const unfitted = id => {
  const b = live.get(id);
  return { ...b, kind: MAPPED[id] ?? b.kind, fit: undefined, style: { ...b.style, source: undefined } };
};
const raw = new Map(dec20bSouthIds.map(id => [id, unfitted(id)]));
const fitted = dec20bSouthIds.map(id => dec20bSouthPass.fit(raw.get(id)));
const byId = id => fitted[dec20bSouthIds.indexOf(id)];

test('the south round-two pass fits only its listed ids', () => {
  assert.ok(dec20bSouthIds.length >= 20, String(dec20bSouthIds.length));
  assert.equal(new Set(dec20bSouthIds).size, dec20bSouthIds.length);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (dec20bSouthIds.includes(b.id)) continue;
    const open = { ...b, fit: undefined, style: { ...b.style, source: undefined } };
    assert.equal(dec20bSouthPass.fit(open), open, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  for (const id of dec20bSouthIds) {
    const stranger = { ...raw.get(id), id: id + 1 };
    if (!dec20bSouthIds.includes(stranger.id)) assert.equal(dec20bSouthPass.fit(stranger), stranger);
  }
  assert.equal(dec20bSouthPass.fit({ id: 1, kind: 'house' }).id, 1);
  assert.equal(dec20bSouthPass.fit(null), null);
});

test('each fit is photo-referenced inside the camera guard, keeps the measured outline and is idempotent', () => {
  for (const [i, b] of fitted.entries()) {
    const id = dec20bSouthIds[i];
    const src = raw.get(id);
    assert.notEqual(b, src, String(id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.match(street, /(Street|Lane|Road)$/, String(id));
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.equal(b.poly, src.poly, String(id));
    assert.equal(b.roofParts, src.roofParts, String(id));
    assert.equal(b.front, src.front, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok(b.style.wallColour && b.style.roofColour, String(id));
    assert.equal('workshop' in b, false, String(id));
    assert.equal(dec20bSouthPass.fit(b), b, 'idempotent ' + id);
    // A building already fitted by another pass is never replaced.
    const other = { ...src, fit: { streetReference: { street: 'Other', camera: [x, z], views: [1] } } };
    assert.equal(dec20bSouthPass.fit(other), other, String(id));
  }
  // Moved far from every camera, nothing is fitted.
  for (const id of dec20bSouthIds) {
    const far = { ...raw.get(id), poly: raw.get(id).poly.map(([a, c]) => [a + 300, c]) };
    assert.equal(dec20bSouthPass.fit(far), far, String(id));
  }
});

test('shops mapped as houses are re-kinded, the rest keep their mapped kind', () => {
  for (const [id, kind] of Object.entries(REKIND)) assert.equal(byId(+id).kind, kind, id);
  for (const id of dec20bSouthIds) if (!(id in REKIND)) assert.equal(byId(id).kind, raw.get(id).kind, String(id));
});

test('the street hook really reaches every listed building in the live world', () => {
  for (const id of dec20bSouthIds) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, byId(id).fit.streetReference, String(id));
    assert.equal(b.kind, byId(id).kind, String(id));
  }
});

test('photo details survive into the fits', () => {
  const kinds = (id, kind) => byId(id).fit.features.filter(f => f.kind === kind);
  // Slack Street garage: one roll-up door on the street gable (2113).
  assert.equal(kinds(195771887, 'garage-door').length, 1);
  // Samuel Street carport garage: its whole east end is an open bay (1554).
  const bay = kinds(96389598, 'garage-door')[0];
  assert.ok(bay.openDepth >= 7 && Array.isArray(bay.wallAt));
  // Madison Street shop: open overhead door, white man door and gable vent (840).
  assert.equal(kinds(598932499, 'garage-door').length, 1);
  assert.equal(kinds(598932499, 'gable-vent').length, 1);
  // Jackson Street garage: the measured gable is redrawn as the single-slope roof the photo shows (4147).
  const shed = byId(383260293).fit.parts[0];
  assert.equal(shed.type, 'shed');
  assert.ok(shed.continuous && shed.eaves[1] > shed.eaves[0]);
  assert.ok(kinds(383260293, 'cladding').length >= 4);
  // The 2nd Street shop row keeps the four fronts painted over its grey steel and three doors (2106).
  assert.ok(kinds(65481096, 'cladding').length >= 4);
  assert.equal(kinds(65481096, 'door').length, 3);
  // Cowgill Street outbuilding: a stovepipe and no garage door (1462).
  assert.equal(kinds(823004030, 'chimney').length, 1);
  assert.equal(kinds(823004030, 'garage-door').length, 0);
  for (const b of fitted) assert.equal(b.signText, undefined, String(b.id));
  for (const id of Object.keys(REKIND)) assert.equal(byId(+id).fit.noSign, true, id);
  // Steel man doors stay unglazed.
  for (const b of fitted) for (const f of b.fit.features ?? []) if (f.plain) assert.equal(f.glazedPanel, null, String(b.id));
});

test('the photographed tree returns are dropped once', () => {
  for (const row of DEC20B_SOUTH_TREE_RETURNS)
    assert.equal(w.course.photoTreeExclusions.filter(r => r.every((v, i) => v === row[i])).length, 1, row.join(','));
  const t = w.trees;
  for (const [x, z, h, r] of DEC20B_SOUTH_TREE_RETURNS) {
    for (let i = 0; i < t.length; i += 5)
      assert.ok(!(t[i] === x && t[i + 1] === z && Math.abs(t[i + 2] - h) < 0.05 && Math.abs(t[i + 3] - r) < 0.05), x + ',' + z);
  }
  const course = { buildings: [fitted[0]] };
  dec20bSouthPass.finish(course);
  dec20bSouthPass.finish(course);
  assert.equal(course.photoTreeExclusions.length, DEC20B_SOUTH_TREE_RETURNS.length);
  const empty = { buildings: [raw.get(dec20bSouthIds[0])] };
  dec20bSouthPass.finish(empty);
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
