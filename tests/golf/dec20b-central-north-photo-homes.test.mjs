import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec20bCentralNorthPass: pass, dec20bCentralNorthIds: ids } =
  await import('../../public/golf/js/dec20b-central-north-photo-homes.js');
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

test('the round-two central-north pass fits only its listed ids', () => {
  // 18 houses, a block shed and 4 detached garages were matched to photos.
  assert.equal(ids.length, 23);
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
    assert.equal(b.kind, src.kind, String(id));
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
  // 71598742: cross-gabled two-storey with a rear wing, an oval light in the front gable (4303).
  assert.equal(byId(71598742).fit.parts.length, 4);
  assert.ok(kinds(71598742, 'window').some(f => f.style === 'round-louvre'));
  // 336594076: two gabled dormers of paired sashes and a brick chimney (4308).
  assert.equal(kinds(336594076, 'dormer').length, 2);
  assert.equal(kinds(336594076, 'chimney').length, 1);
  // 709784144: ranch with a two-car door at the north end (4304).
  assert.equal(kinds(709784144, 'garage-door').length, 1);
  // 1015672080: porch under the main hip on brick piers, a hipped dormer of two lights (4383).
  assert.ok(kinds(1015672080, 'porch').some(f => f.roof === 'main' && f.postBase?.material === 'brick'));
  assert.ok(kinds(1015672080, 'dormer').some(f => f.style === 'hip'));
  // 1072739883: green standing seam, a front cross gable and a lean-to wing (4387, 4389).
  assert.equal(byId(1072739883).style.roofMaterial, 'metal');
  assert.equal(byId(1072739883).fit.parts.length, 3);
  assert.ok(byId(1072739883).fit.parts.some(p => p.type === 'shed' && p.eaves?.length === 2));
  // 885229610: raised ranch, brick lower wall and a tuck-under garage (4368).
  assert.ok(kinds(885229610, 'cladding').some(f => f.material === 'brick'));
  assert.equal(kinds(885229610, 'garage-door').length, 1);
  // 641133490: block shed, white metal hip, sliding doors and a plain board door (4290).
  assert.equal(byId(641133490).style.wall, 'block');
  assert.equal(byId(641133490).style.roofMaterial, 'metal');
  // 367369419 and 831593826: two doors each; 917356727: one roll-up door (4290, 4357).
  assert.equal(kinds(367369419, 'garage-door').length, 2);
  assert.equal(kinds(831593826, 'garage-door').length, 2);
  assert.ok(kinds(831593826, 'garage-door').some(f => f.windows));
  assert.deepEqual(kinds(917356727, 'garage-door')[0].panels, [1, 9]);
  // 10566341: five-post porch along Mechanic (the mapped right wall), round vent in the front gable (4423).
  assert.ok(kinds(10566341, 'porch').some(f => f.face === 'right' && f.columns === 5));
  assert.ok(kinds(10566341, 'gable-vent').some(f => f.face === 'right' && f.shape === 'round'));
  // 990114122: cross gable and a porch on brick piers with a solid rail (4358).
  assert.equal(byId(990114122).fit.parts.length, 2);
  assert.ok(kinds(990114122, 'porch').some(f => f.solidRail && f.postBase?.material === 'brick'));
  // 775587132: gabled porch on the Vine side (mapped left wall), dark block piers (4453).
  assert.ok(kinds(775587132, 'porch').some(f => f.face === 'left' && f.roof === 'gable'));
  // 153135443: walls follow the hip block and front gable, the porch frame left open (4455).
  assert.equal(byId(153135443).fit.outlineWalls, false);
  assert.ok(kinds(153135443, 'window').some(f => f.gable));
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
