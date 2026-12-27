import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { ownFeatures } from './photo-fence-helpers.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec21NorthPass, dec21NorthPhotoFit, dec21NorthSceneIds, dec21NorthGoneIds, dec21NorthScenes, dec21NorthPoleReturns } =
  await import('../../public/golf/js/dec21-north-photo-scenes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const live = new Map(w.course.buildings.map(b => [b.id, b]));

// The kinds the buildings were mapped with, where a scene changed them.
const MAPPED = {
  572114534: 'house', 1067332467: 'house', 734336588: 'house', 978915748: 'house', 916883634: 'house',
  665864210: 'shed', 735964977: 'garage',
};
// The one scene that moves an outline: the Chicago Avenue "shed" is the front of a house.
const REOUTLINED = [665864210];
const COVERS = [735964977];

// The live map already carries the photo layer; strip it to refit.
const unfitted = id => {
  const b = live.get(id);
  return { ...b, kind: MAPPED[id] ?? b.kind, fit: undefined, style: { ...b.style, source: undefined } };
};
const raw = new Map(dec21NorthSceneIds.map(id => [id, unfitted(id)]));
const fitted = new Map(dec21NorthSceneIds.map(id => [id, dec21NorthPhotoFit(raw.get(id))]));
// Two of its houses, on Asher and Calhoun Street, are in route 18's module now: they are read from the town itself.
const MOVED = [553206425, 247699902];
const fit = id => MOVED.includes(id) ? live.get(id) : fitted.get(id);
const kinds = (id, kind) => (fit(id).fit.features ?? []).filter(f => f.kind === kind);

test('the round-three north pass fits only its scene ids', () => {
  assert.ok(dec21NorthScenes.length >= 30, `${dec21NorthScenes.length} scenes`);
  assert.equal(new Set(dec21NorthSceneIds).size, dec21NorthSceneIds.length);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (dec21NorthSceneIds.includes(b.id)) continue;
    const open = { ...b, fit: undefined, style: { ...b.style, source: undefined } };
    assert.equal(dec21NorthPass.fit(open, w.course), open, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  const stranger = { id: -1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(dec21NorthPass.fit(stranger, w.course), stranger);
  assert.equal(dec21NorthPass.fit(null), null);
  // A re-kind applies only to the kind the building was mapped with.
  for (const [id, kind] of Object.entries(MAPPED)) {
    const other = { ...raw.get(+id), kind: kind === 'house' ? 'shed' : 'house' };
    assert.equal(dec21NorthPhotoFit(other), other, id);
  }
  // A fit made from a camera far from the outline is refused.
  const moved = { ...raw.get(459758945), poly: raw.get(459758945).poly.map(([x, z]) => [x + 500, z]) };
  assert.equal(dec21NorthPhotoFit(moved), moved);
});

test('each round-three north fit is photo-referenced inside the camera guard, keeps measured data and is idempotent', () => {
  for (const id of dec21NorthSceneIds) {
    const src = raw.get(id);
    const b = fit(id);
    assert.notEqual(b, src, String(id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.ok(typeof street === 'string' && street.length > 3, String(id));
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    if (REOUTLINED.includes(id)) assert.ok(b.poly.length >= 4, String(id));
    else assert.equal(b.poly, src.poly, String(id));
    assert.equal(b.roofParts, src.roofParts, String(id));
    assert.equal(b.front, src.front, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok(b.style.roofColour, String(id));
    if (!COVERS.includes(id)) {
      assert.ok(b.style.wallColour, String(id));
      assert.equal(b.fit.openings, 'full', String(id));
    }
    assert.equal(dec21NorthPhotoFit(b), b, String(id));
    assert.equal(dec21NorthPass.fit(b, w.course), b, String(id));
  }
  assert.equal(fit(572114534).kind, 'garage');
  assert.equal(fit(1067332467).kind, 'garage');
  assert.equal(fit(734336588).kind, 'garage');
  assert.equal(fit(916883634).kind, 'garage');
  assert.equal(fit(978915748).kind, 'commercial');
  assert.equal(fit(665864210).kind, 'house');
  assert.equal(fit(735964977).kind, 'carport');
});

test('the street-view hook applies every round-three north fit in the loaded city', () => {
  for (const id of dec21NorthSceneIds) {
    const b = live.get(id);
    assert.ok(b, `${id} is in the loaded city`);
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, fit(id).fit.streetReference, String(id));
    assert.equal(ownFeatures(b).length, fit(id).fit.features?.length ?? 0, String(id));
    assert.equal(b.kind, fit(id).kind, String(id));
  }
});

test('buildings the photos show are gone are removed, and only on their own sites', () => {
  assert.ok(dec21NorthGoneIds.length >= 4);
  const vacated = new Set((w.course.vacatedLots ?? []).map(l => l.id));
  for (const id of dec21NorthGoneIds) {
    assert.ok(!live.has(id), `${id} is removed`);
    assert.ok(vacated.has(id), `${id} leaves a vacated lot`);
    assert.ok(!dec21NorthSceneIds.includes(id), String(id));
  }
  // The same id on another site is not touched.
  const elsewhere = { id: dec21NorthGoneIds[0], kind: 'house', poly: [[0, 0], [8, 0], [8, 8], [0, 8]] };
  const course = { buildings: [elsewhere] };
  dec21NorthPass.finish(course);
  assert.deepEqual(course.buildings, [elsewhere]);
  assert.equal(course.vacatedLots, undefined);
});

test('round-three north photo details: signs, carports, re-kinds, fences and porches', () => {
  // Ferrellgas on Jackson: a flat-roofed brick office with its sign drawn in code.
  assert.equal(fit(978915748).fit.signText, 'Ferrellgas');
  assert.ok(fit(978915748).fit.parts.every(p => p.type === 'flat'));
  // The Woodward steel carport stands open on posts.
  assert.equal(fit(735964977).coverPosts.length, 6);
  assert.equal(fit(735964977).style.roofMaterial, 'metal');
  // Steel garages and barns have metal walls and their overhead doors.
  assert.equal(fit(734336588).style.wall, 'metal');
  assert.equal(kinds(734336588, 'garage-door').length, 2);
  assert.equal(fit(916883634).style.wall, 'metal');
  // Picket fences drawn with the yards they stand in.
  assert.ok(kinds(949813606, 'board-fence').some(f => f.finish === 'picket'));
  assert.ok(kinds(247699902, 'board-fence').some(f => f.finish === 'picket'));
  // The Ann Street garage has a measured gambrel roof.
  assert.ok(fit(216598264).fit.parts.every(p => p.type === 'gambrel' && p.gambrelBreak?.length === 2));
  // Porches on brick piers (Woodward, Calhoun, Vine).
  for (const id of [1063114347, 247699902, 979693070]) {
    assert.ok(kinds(id, 'porch').some(p => p.postBase?.material === 'brick'), String(id));
  }
  // The Asher Street cottage (now in route 18's module): white siding, its long roof and two lower rooms behind (5924), its street porch.
  assert.equal(fit(553206425).style.wallColour, '#eeeeea');
  assert.equal(fit(553206425).fit.parts.length, 3);
  assert.equal(kinds(553206425, 'porch').length, 1);
  // Shrubs go in planting, never in the features.
  for (const id of dec21NorthSceneIds) assert.ok(!kinds(id, 'shrub').length, String(id));
});

test('kerbside LiDAR returns the photos show are poles are dropped from the city trees', () => {
  assert.ok(dec21NorthPoleReturns.length >= 1);
  const same = ([x, z, h, r, k], i) => w.trees[i] === x && w.trees[i + 1] === z && Math.abs(w.trees[i + 2] - h) < .05
    && Math.abs(w.trees[i + 3] - r) < .05 && w.trees[i + 4] === k;
  for (const row of dec21NorthPoleReturns) {
    for (let i = 0; i < w.trees.length; i += 5) assert.ok(!same(row, i), `${row} is dropped`);
    assert.equal((w.course.photoTreeExclusions ?? []).filter(e => e.join(',') === row.join(',')).length, 1, String(row));
  }
  // A course that is not the surveyed city gets no exclusions.
  const course = { buildings: [{ id: 7, kind: 'house', poly: [[0, 0], [8, 0], [8, 8], [0, 8]] }] };
  dec21NorthPass.finish(course);
  assert.equal(course.photoTreeExclusions, undefined);
});

test('round-three north meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const id of dec21NorthSceneIds) {
    for (const b of [live.get(id), fit(id)]) {
      for (const lod of ['near', 'far']) {
        const mesh = new GeoBuffer();
        const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
        assert.deepEqual(built.warnings, [], `${id} ${lod}`);
        for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), String(id));
        assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length), String(id));
        assert.ok(mesh.mat.every(m => m !== undefined), String(id));
        assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), `${id} ${lod} ${built.triangles}`);
      }
    }
  }
});
