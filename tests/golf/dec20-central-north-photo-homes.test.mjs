import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec20CentralNorthPass: pass, dec20CentralNorthIds: ids } =
  await import('../../public/golf/js/dec20-central-north-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);

const live = new Map(w.course.buildings.map(b => [b.id, b]));
// The live map already carries the photo layer; strip it to refit the measured building.
const unfitted = id => {
  const b = live.get(id);
  return { ...b, fit: undefined, style: { ...b.style, source: undefined } };
};
const raw = new Map(ids.map(id => [id, unfitted(id)]));
const fitted = ids.map(id => pass.fit(raw.get(id)));
const byId = id => fitted[ids.indexOf(id)];
const kinds = (id, kind) => byId(id).fit.features.filter(f => f.kind === kind);

test('the central-north pass fits only its listed ids', () => {
  // 25 houses and 4 detached garages were matched to photos.
  assert.ok(ids.length >= 29, String(ids.length));
  assert.equal(new Set(ids).size, ids.length);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (ids.includes(b.id)) continue;
    const open = { ...b, fit: undefined, style: { ...b.style, source: undefined } };
    assert.equal(pass.fit(open), open, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  for (const id of ids) {
    const stranger = { ...raw.get(id), id: id + 1 };
    if (!ids.includes(stranger.id)) assert.equal(pass.fit(stranger), stranger);
  }
  assert.equal(pass.fit({ id: 1, kind: 'house' }).id, 1);
  assert.equal(pass.fit(null), null);
});

test('each fit is photo-referenced inside the camera guard, keeps the measured outline and is idempotent', () => {
  for (const [i, b] of fitted.entries()) {
    const id = ids[i];
    const src = raw.get(id);
    assert.notEqual(b, src, String(id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.match(street, /Street$/, String(id));
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.equal(b.poly, src.poly, String(id));
    assert.equal(b.roofParts, src.roofParts, String(id));
    assert.equal(b.front, src.front, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok(b.style.wallColour && b.style.roofColour, String(id));
    assert.equal(pass.fit(b), b, 'idempotent ' + id);
    // A building already fitted by another pass is never replaced.
    const other = { ...src, fit: { streetReference: { street: 'Other', camera: [x, z], views: [1] } } };
    assert.equal(pass.fit(other), other, String(id));
  }
  // Moved far from every camera, nothing is fitted.
  for (const id of ids) {
    const far = { ...raw.get(id), poly: raw.get(id).poly.map(([a, c]) => [a + 300, c]) };
    assert.equal(pass.fit(far), far, String(id));
  }
});

test('the street hook really reaches every listed building in the live world', () => {
  for (const id of ids) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, byId(id).fit.streetReference, String(id));
  }
});

test('photo details survive into the fits', () => {
  // Detached garages mapped as houses are re-kinded (4345, 4346).
  for (const id of [740277605, 130568217]) assert.equal(byId(id).kind, 'garage', String(id));
  assert.equal(kinds(130568217, 'garage-door').length, 2); // two single overhead doors
  // 397882272: upright-and-wing with a sun porch and a rear wing, a round louvre in the upright gable (4337, 4346).
  assert.equal(byId(397882272).fit.parts.length, 4);
  assert.ok(kinds(397882272, 'window').some(f => f.style === 'round-louvre' && f.gable));
  // 557988769: rock-faced block foursquare with a front gable dormer and a wrap porch (4344, 4337).
  assert.equal(byId(557988769).style.wall, 'stone');
  assert.equal(kinds(557988769, 'dormer').length, 1);
  assert.equal(kinds(557988769, 'porch').length, 2);
  // 1061116140: green standing-seam hip, front and side porches on brick piers (4474, 4480).
  assert.equal(byId(1061116140).style.roofMaterial, 'metal');
  assert.ok(kinds(1061116140, 'porch').every(f => f.postBase?.material === 'brick'));
  // 1028968999: red metal roof, burgundy shutters on every sash, a brick stack up the west end (4480).
  assert.ok(kinds(1028968999, 'window').filter(f => !f.gable).every(f => f.shutters === '#7a2a2a'));
  assert.equal(kinds(1028968999, 'chimney').length, 1);
  // 365210258: brick foursquare duplex, two stacks, a solid brick porch rail (4464).
  assert.equal(byId(365210258).style.wall, 'brick');
  assert.equal(kinds(365210258, 'chimney').length, 2);
  assert.equal(kinds(365210258, 'door').length, 2);
  assert.ok(kinds(365210258, 'porch')[0].solidRail);
  // 1043407109: bungalow with a recessed porch and a shed dormer of three sashes (4372).
  assert.ok(kinds(1043407109, 'dormer').some(f => f.style === 'shed' && f.layout === 'triple-vertical'));
  assert.ok(kinds(1043407109, 'porch').some(f => f.roof === 'main'));
  // 900434257: silver standing-seam front gable over a dark metal main roof (4392).
  assert.ok(byId(900434257).fit.parts.some(p => p.roofColour === '#b7babd'));
  // Steel and plain man doors stay unglazed.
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
      // Brief budget: at most 1500 triangles a house near, 60 far.
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), b.id + ' ' + lod + ' ' + built.triangles);
    }
  }
});
