import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { walnutWestPass, walnutWestPhotoFit, walnutWestPhotoIds } =
  await import('../../public/golf/js/walnut-west-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const live = new Map(w.course.buildings.map(b => [b.id, b]));

// Reapply to the live map's measured walls with the photo layer removed.
const raw = new Map(w.course.buildings.map(b => [b.id, { ...b, fit: undefined }]));
const allowed = [305962133, 774577008, 713925186, 911526859, 135604803, 360401945,
  1006138462, 626278484, 173510048, 266755833, 316536733, 958447814, 532336667, 547265976,
  744783736, 237173593, 729228714, 46102237, 686030197, 604461235, 604568978, 468961360,
  684214860, 568669153, 64999899, 1057990085, 593997926];
// Fronts already built by walnut-row.js; this pass must leave them alone.
const walnutRowIds = [772384786, 620407968, 137629916, 909470855, 329521647, 174180727, 826946724, 132074920];
const views = [[1132, 1174], [1259, 1285], [1482, 1482]];
const fitted = walnutWestPhotoIds.map(id => walnutWestPhotoFit(raw.get(id)));
const fit = id => fitted[walnutWestPhotoIds.indexOf(id)];
const kinds = (id, kind) => fit(id).fit.features.filter(f => f.kind === kind);

test('Walnut west fits only listed ids, inside the camera guard, keeping measured data', () => {
  assert.equal(walnutWestPhotoIds.length, allowed.length);
  assert.equal(new Set(walnutWestPhotoIds).size, walnutWestPhotoIds.length);
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(walnutWestPhotoIds[i]);
    assert.ok(allowed.includes(b.id), String(b.id));
    assert.ok(!walnutRowIds.includes(b.id));
    assert.notEqual(b, src, String(b.id));
    const { street, camera: [x, z], views: seen } = b.fit.streetReference;
    assert.equal(street, 'Walnut Street');
    assert.ok(seen.length > 0 && seen.every(n => views.some(([lo, hi]) => n >= lo && n <= hi)), String(b.id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(b.id));
    assert.equal(b.poly, src.poly);
    assert.equal(b.roofParts, src.roofParts);
    assert.equal(b.front, src.front);
    assert.equal(b.style.source, 'seen');
    assert.ok(b.style.wallColour && b.style.roofColour);
    assert.ok(b.entryWalk || b.driveway, String(b.id));
    assert.equal(b.fit.openings, 'full');
    // Idempotent: a fitted building is returned as it is.
    assert.equal(walnutWestPhotoFit(b), b);
    assert.equal(walnutWestPass.fit(b, w.course), b);
  }
});

test('Walnut west returns strangers, other kinds and walnut-row fronts unchanged', () => {
  const stranger = { id: -1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(walnutWestPass.fit(stranger), stranger);
  assert.equal(walnutWestPass.fit(stranger, w.course), stranger);
  const notHouse = { ...raw.get(468961360), kind: 'garage' };
  assert.equal(walnutWestPhotoFit(notHouse), notHouse);
  const row = { ...raw.get(305962133), walnutRow: {} };
  assert.equal(walnutWestPhotoFit(row), row);
  for (const id of walnutRowIds) {
    const b = live.get(id);
    if (!b) continue;
    assert.equal(walnutWestPhotoFit(b), b, String(id));
    assert.ok(b.walnutRow, String(id));
  }
  for (const b of w.course.buildings) {
    if (!walnutWestPhotoIds.includes(b.id)) assert.equal(walnutWestPhotoFit(b), b);
  }
});

test('the street-view hook applies every Walnut west fit in the loaded city', () => {
  for (const id of walnutWestPhotoIds) {
    const b = live.get(id);
    assert.ok(b, `${id} is in the loaded city`);
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, fit(id).fit.streetReference, String(id));
    assert.equal(b.fit.features.length, fit(id).fit.features.length, String(id));
  }
});

test('Walnut west photo details: roofs, doors, porches and chimneys', () => {
  for (const id of [1006138462, 532336667, 684214860, 568669153, 64999899, 1057990085]) {
    assert.equal(fit(id).style.roofMaterial, 'metal', String(id));
  }
  assert.equal(kinds(468961360, 'garage-door').length, 3);
  assert.equal(kinds(911526859, 'garage-door').length, 2);
  assert.equal(kinds(684214860, 'garage-door').length, 9);
  assert.equal(kinds(237173593, 'dormer').length, 1);
  assert.equal(kinds(686030197, 'chimney').length, 2);
  for (const id of [713925186, 360401945, 626278484, 46102237, 729228714]) assert.equal(kinds(id, 'chimney').length, 1);
  // Street gables, cross gables and the low hip replace the scanned ridges.
  for (const id of [774577008, 713925186, 958447814, 46102237]) {
    const [part] = fit(id).fit.parts;
    assert.equal(part.type, 'gable');
    assert.equal(part.ridgeDir, part.angle, String(id));
  }
  assert.equal(fit(173510048).fit.parts.length, 2);
  assert.equal(fit(547265976).fit.parts.length, 3);
  assert.equal(fit(729228714).fit.parts[0].type, 'hip');
  assert.equal(fit(604568978).fit.parts[0].type, 'flat');
  // The set-back upper room stands on the lower roof with its own walls.
  assert.ok(fit(604568978).fit.parts.some(p => p.type === 'flat' && p.stepWalls === true && p.eave > 5));
  assert.ok(kinds(360401945, 'porch')[0].solidRail);
  assert.ok(kinds(173510048, 'porch')[0].postBase);
  assert.ok(fit(316536733).fit.features.some(f => f.kind === 'cladding' && f.material === 'brick'));
  // West side faces east toward Walnut, east side west; the corner houses face the cross streets.
  const facing = { 729228714: Math.PI, 604461235: 2 * Math.PI };
  for (const b of fitted) {
    const want = facing[b.id] ?? (b.poly[0][0] < -44 ? Math.PI / 2 : 3 * Math.PI / 2);
    assert.ok(Math.abs(b.front - want) < .1, String(b.id));
  }
});

test('Walnut west meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const b of fitted) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], String(b.id));
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), String(b.id));
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(mesh.mat.every(m => m !== undefined), String(b.id));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), b.id + ' ' + lod + ' ' + built.triangles);
    }
  }
});
