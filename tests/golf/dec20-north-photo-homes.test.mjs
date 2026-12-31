import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec20NorthPass, dec20NorthPhotoFit, dec20NorthPhotoIds } =
  await import('../../public/golf/js/dec20-north-photo-homes.js');
const { photoYards } = await import('../../public/golf/js/street-photo-fixtures.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const live = new Map(w.course.buildings.map(b => [b.id, b]));

// The north targets fitted from photos (north/targets.json).
const allowed = [158632266, 263384232, 966093582, 556320157, 729234625, 981059726, 2, 328123465, 9, 251,
  793977723, 517114029, 1007709076, 565001791, 902, 1832149361, 1826975602, 578, 584, 1952273832,
  106482103, 929684237, 1861030459, 929, 172039682, 720];
// The kinds the buildings were mapped with: three garages were mapped as houses.
const REKINDED = { 263384232: 'house', 2: 'house', 720: 'house' };
// The live map already carries the photo layer; strip it to refit the measured building.
const unfitted = id => {
  const b = live.get(id);
  return { ...b, kind: REKINDED[id] ?? b.kind, fit: undefined, style: { ...b.style, source: undefined } };
};
const raw = new Map(dec20NorthPhotoIds.map(id => [id, unfitted(id)]));
const fitted = dec20NorthPhotoIds.map(id => dec20NorthPhotoFit(raw.get(id)));
const fit = id => fitted[dec20NorthPhotoIds.indexOf(id)];
const kinds = (id, kind) => fit(id).fit.features.filter(f => f.kind === kind);

test('the north pass fits only its listed ids', () => {
  assert.deepEqual([...dec20NorthPhotoIds].sort((a, b) => a - b), [...allowed].sort((a, b) => a - b));
  assert.equal(new Set(dec20NorthPhotoIds).size, dec20NorthPhotoIds.length);
  let untouched = 0;
  for (const b of w.course.buildings) {
    if (dec20NorthPhotoIds.includes(b.id)) continue;
    const open = { ...b, fit: undefined, style: { ...b.style, source: undefined } };
    assert.equal(dec20NorthPass.fit(open, w.course), open, String(b.id));
    untouched++;
  }
  assert.ok(untouched > 1000);
  const stranger = { id: -1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(dec20NorthPass.fit(stranger, w.course), stranger);
  assert.equal(dec20NorthPass.fit(null), null);
  // A re-kind applies only to the kind the building was mapped with.
  const shed = { ...raw.get(720), kind: 'shed' };
  assert.equal(dec20NorthPhotoFit(shed), shed);
});

test('each north fit is photo-referenced inside the camera guard, keeps measured data and is idempotent', () => {
  for (const [i, b] of fitted.entries()) {
    const id = dec20NorthPhotoIds[i];
    const src = raw.get(id);
    assert.notEqual(b, src, String(id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.ok(typeof street === 'string' && street.length > 3, String(id));
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(id));
    assert.equal(b.poly, src.poly, String(id));
    assert.equal(b.roofParts, src.roofParts, String(id));
    assert.equal(b.front, src.front, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok(b.style.wallColour && b.style.roofColour, String(id));
    assert.equal(b.fit.openings, 'full', String(id));
    assert.ok(b.fit.features.length > 0, String(id));
    assert.equal(dec20NorthPhotoFit(b), b, String(id));
    assert.equal(dec20NorthPass.fit(b, w.course), b, String(id));
  }
  for (const id of Object.keys(REKINDED)) assert.equal(fit(+id).kind, 'garage', id);
});

const STANDPIPE = 328123465;
// The streetscape finish appends these roadside runs after the north fit.
// Keep the gap from x=600 to 632 and both adjacent spans recorded under 3702.
const liv230Rails = [
  [3828, [576, -1070.62], [600, -1070.97]],
  [3825, [632, -1071.34], [668, -1071.71]],
  [3823, [668, -1071.71], [704, -1072.08]],
  [3700, [704, -1072.08], [740, -1072.45]],
  [3702, [740, -1072.45], [776, -1072.83]],
  [3702, [776, -1072.83], [812, -1073.2]],
  [3706, [812, -1073.2], [850, -1073.59]],
].map(([photo, start, end]) => ({
  kind: 'board-fence', finish: 'rail', colour: '#f2f2ee', height: 1.2,
  path: [start, end], photo, source: 'street-photos',
}));

test('the north pass gives the Liv 230 standpipe its arched door and three woven-wire runs', () => {
  const tank = fit(STANDPIPE);
  assert.equal(tank.style.wallColour, '#aec3cf');
  const wire = { kind: 'board-fence', finish: 'woven-wire', height: 1.9, colour: '#a5a8a6' };
  assert.deepEqual(tank.fit.features, [
    { kind: 'door', face: 'front', u: .155, w: .9, h: 2.1, colour: '#aec3cf', style: 'round-arch',
      archColour: '#aec3cf', plain: true, glazedPanel: { sill: .4, tint: .26 } },
    { ...wire, path: [[603.5, -1116.5], [603.5, -1093.6]] },
    { ...wire, path: [[603.5, -1093.6], [637.5, -1093.6]] },
    { ...wire, path: [[637.5, -1093.6], [637.5, -1116.5]] },
  ]);
});

const bridgeApproaches = [
  [6427, [-1712.5, 1385.75], [-1717, 1386.2]],
  [6425, [-1673, 1385.2], [-1681.5, 1384.95]],
  [6427, [-1723, 1396.9], [-1712.5, 1396.4]],
  [6425, [-1681.5, 1395.65], [-1677, 1395.7]],
].map(([photo, start, end]) => ({
  kind: 'board-fence', finish: 'beam', colour: '#979d9d', height: .75,
  path: [start, end], photo, source: 'street-photos',
}));

test('the north pass adds seven Liv 230 rails and four steel bridge approaches only at the standpipe', () => {
  const yards = photoYards();
  assert.deepEqual(dec20NorthPhotoIds.filter(id => yards.has(id)), [STANDPIPE]);
  assert.deepEqual(yards.get(STANDPIPE), [...liv230Rails, ...bridgeApproaches]);
});

test('the loaded city preserves every north fit and joins the steel approaches at the correct deck ends', () => {
  for (const id of dec20NorthPhotoIds) {
    const b = live.get(id);
    assert.ok(b, `${id} is in the loaded city`);
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, fit(id).fit.streetReference, String(id));
    const original = fit(id).fit.features;
    const expected = id === STANDPIPE ? [...original, ...liv230Rails, ...bridgeApproaches] : original;
    if (id === STANDPIPE) {
      const start = original.length + liv230Rails.length;
      for (const [i, end] of [0, 1, 1, 0].entries()) {
        const joint = b.fit.features[start + i].joint;
        const [x, z] = bridgeApproaches[i].path[end];
        assert.equal(joint.end, end);
        assert.ok(Math.hypot(x - joint.x, z - joint.z) < .25);
        assert.ok(Math.abs(Math.hypot(joint.nx, joint.nz) - 1) < 1e-6);
        assert.ok(i < 2 ? joint.nz < -.99 : joint.nz > .99);
        expected[start + i] = { ...bridgeApproaches[i], joint };
      }
    }
    assert.deepEqual(b.fit.features, expected, String(id));
    assert.equal(b.kind, fit(id).kind, String(id));
    assert.equal(dec20NorthPass.fit(b, w.course), b, String(id));
  }
});

test('north photo details: garages, the villa row and the office strip', () => {
  // Lakeview Village: four villas, each with its own garage gable and door.
  assert.equal(kinds(929684237, 'garage-door').length, 4);
  assert.ok(fit(929684237).fit.parts.length >= 6);
  assert.ok(fit(929684237).fit.parts.every(p => p.continuous === true));
  // The duplex villa's two garage gables face the drive.
  assert.equal(kinds(106482103, 'garage-door').length, 4);
  assert.equal(kinds(106482103, 'porch').filter(p => p.roofOnly).length >= 2, true);
  // The North Washington office strip: gabled roof, entry gables and its walkway porches.
  assert.ok(fit(251).fit.parts.every(p => p.type === 'gable'));
  assert.ok(kinds(251, 'porch').filter(p => p.roofOnly).length >= 5);
  // Garages mapped as houses now read as garages, with their overhead doors.
  for (const id of [263384232, 2, 720, 929, 172039682, 981059726]) {
    assert.ok(kinds(id, 'garage-door').length > 0, String(id));
  }
  // The Springhill two-storey's gable reaches the street wall, which splits under its eaves.
  assert.equal(fit(902).fit.wallEaves, 'split');
  // The roof scan has that eave at 5.5 m, over the upper windows of photo 2227, and the lower wings at 3 and 4 m.
  assert.ok(fit(902).fit.parts.some(p => p.eave > 5.4));
  // Brick cladding on the split-level's brick section.
  assert.ok(fit(1832149361).fit.features.some(f => f.kind === 'cladding' && f.material === 'brick'));
});

test('north meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const id of dec20NorthPhotoIds) {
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
