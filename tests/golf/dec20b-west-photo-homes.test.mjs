import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec20bWestPass, dec20bWestPhotoIds, dec20bWestPhotoFit } =
  await import('../../public/golf/js/dec20b-west-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const live = new Map(w.course.buildings.map(b => [b.id, b]));

// Reapply to the live map's measured walls with the photo layer removed.
const raw = new Map(w.course.buildings.map(b => [b.id, { ...b, fit: undefined }]));
const allowed = [288353898, 612518157, 278392225, 1042230945, 459288268, 889037666, 400008718, 217690178,
  1668263039, 78409697, 70774274, 263886450];
const garages = [1042230945, 459288268, 889037666, 400008718, 217690178];
// Round-two west targets checked against their views and left to the generic builder.
const skipped = [978, 73201669, 780498833, 387063945, 544630455, 738140443, 129590376, 335971465, 72606482,
  974774379, 97129355, 799501468, 474134463, 1544231432, 1708315507, 823002800, 166651734, 252589620,
  1065162055, 546982438, 393527020, 1626259057, 491358712, 605372570, 553603176];
const streets = ['Dickinson Street', 'Bryan Street', 'Mansur Street', 'Walnut Street', 'Polk Street',
  'Directory Street', 'Irvin Place', 'Westport Road', 'Woodrow Avenue'];
const fitted = dec20bWestPhotoIds.map(id => dec20bWestPhotoFit(raw.get(id)));
const fit = id => fitted[dec20bWestPhotoIds.indexOf(id)];
const kinds = (id, kind, face) => fit(id).fit.features.filter(f => f.kind === kind && (!face || (f.face ?? 'front') === face));

test('Dec 20b west fits only listed ids, inside the camera guard, keeping measured data', () => {
  assert.equal(dec20bWestPass.fit, dec20bWestPhotoFit);
  assert.equal(typeof dec20bWestPass.name, 'string');
  assert.deepEqual([...dec20bWestPhotoIds].sort((a, b) => a - b), [...allowed].sort((a, b) => a - b));
  assert.equal(new Set(dec20bWestPhotoIds).size, dec20bWestPhotoIds.length);
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(dec20bWestPhotoIds[i]);
    assert.ok(src, `${dec20bWestPhotoIds[i]} is in the city`);
    assert.notEqual(b, src, String(b.id));
    assert.equal(b.kind, garages.includes(b.id) ? 'garage' : 'house', String(b.id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.ok(streets.includes(street), String(b.id));
    assert.ok(views.length > 0 && views.every(Number.isInteger), String(b.id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(b.id));
    assert.equal(b.poly, src.poly);
    assert.equal(b.roofParts, src.roofParts);
    assert.equal(b.front, src.front);
    assert.equal(b.style.source, 'seen');
    assert.equal(b.fit.openings, 'full');
    assert.ok(b.fit.features.length >= 1, String(b.id));
    // Idempotent: a fitted building passes through untouched.
    assert.equal(dec20bWestPhotoFit(b), b);
    // Replaced roofs stay continuous so they bridge the outline steps.
    for (const part of b.fit.parts ?? []) assert.equal(part.continuous, true, String(b.id));
  }
});

test('Dec 20b west leaves unlisted ids, skipped targets, wrong kinds and fitted buildings alone', () => {
  const stranger = { id: 1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(dec20bWestPhotoFit(stranger), stranger);
  assert.equal(dec20bWestPhotoFit(undefined), undefined);
  for (const id of skipped) {
    const b = raw.get(id);
    if (b) assert.equal(dec20bWestPhotoFit(b), b, String(id));
  }
  const asHouse = { ...raw.get(459288268), kind: 'house' };
  assert.equal(dec20bWestPhotoFit(asHouse), asHouse);
  const asGarage = { ...raw.get(612518157), kind: 'garage' };
  assert.equal(dec20bWestPhotoFit(asGarage), asGarage);
  const row = { ...raw.get(612518157), walnutRow: true };
  assert.equal(dec20bWestPhotoFit(row), row);
  const done = { ...raw.get(612518157), fit: { streetReference: { street: 'Elsewhere', camera: [0, 0], views: [1] } } };
  assert.equal(dec20bWestPhotoFit(done), done);
});

test('the camera guard refuses a footprint that has moved away from the survey position', () => {
  for (const id of allowed) {
    const src = raw.get(id);
    const moved = { ...src, poly: src.poly.map(([x, z]) => [x + 200, z]) };
    assert.equal(dec20bWestPhotoFit(moved), moved, String(id));
  }
});

test('the live city carries every Dec 20b west fit', () => {
  for (const id of allowed) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, fit(id).fit.streetReference, String(id));
    // A railing or bench from a street photo (street-photo-rows.js) may stand there as well; nothing fitted may be missing.
    const of = (list, kind) => list.filter(f => f.kind === kind).length;
    for (const { kind } of fit(id).fit.features) assert.ok(of(b.fit.features, kind) >= of(fit(id).fit.features, kind), `${id} ${kind}`);
    assert.ok(b.fit.features.length - fit(id).fit.features.length <= 2, `${id} has ${b.fit.features.length} parts`);
  }
});

test('Dec 20b west details match the photos', () => {
  // Bryan Victorian: cross gable over the west wall, attic sashes under its gable line, chimney.
  assert.equal(fit(612518157).fit.parts.length, 2);
  assert.equal(kinds(612518157, 'window', 'right').filter(f => f.gable === true).length, 1); // one sash in photo 63
  assert.equal(kinds(612518157, 'chimney').length, 1);
  assert.equal(kinds(612518157, 'porch', 'left').length, 1);
  // Dickinson: front gable before a taller pyramid roof, board fence along the north wall.
  assert.deepEqual(fit(288353898).fit.parts.map(p => p.type), ['gable', 'hip', 'gable']);
  assert.equal(kinds(288353898, 'board-fence').length, 1);
  assert.equal(kinds(288353898, 'window', 'right').length, 4);
  // Mansur cottage: main gable, street wing and low rear strip replace the one scanned gable.
  assert.equal(fit(278392225).fit.parts.length, 3);
  assert.equal(kinds(278392225, 'gable-vent', 'left').length, 1);
  // Walnut garages: an unglazed open doorway, a blue side door and a glass slider.
  const [doorway] = kinds(1042230945, 'door');
  assert.equal(doorway.glazedPanel, null);
  assert.equal(kinds(459288268, 'door')[0].colour, '#3f58a0');
  assert.equal(kinds(459288268, 'window').length, 2);
  assert.equal(kinds(889037666, 'door', 'left')[0].glass, true);
  // Polk steel shelter and Directory carport: one open bay each, closed sides.
  for (const id of [400008718, 217690178]) {
    const [bay] = kinds(id, 'garage-door', 'front');
    assert.ok(bay.openDepth >= 4 && bay.wallAt.length === 2, String(id));
    assert.equal(fit(id).style.wall, 'metal');
    assert.deepEqual(fit(id).fit.blankFaces, ['left', 'right', 'back']);
  }
  // Irvin ranch: shuttered sashes and a bronze pergola on the north side.
  assert.equal(kinds(1668263039, 'window', 'right').filter(f => f.shutters === '#2a2a2a').length, 3);
  assert.equal(kinds(1668263039, 'porch', 'right')[0].roof, 'none');
  // Westport ranch seen from behind: back door, stoop and deck; red shutters on the neighbour's gable end.
  assert.equal(kinds(78409697, 'door', 'back').length, 1);
  assert.equal(kinds(78409697, 'porch', 'back').length, 2);
  assert.equal(kinds(70774274, 'window', 'right')[0].shutters, '#5a2a1e');
  assert.equal(kinds(70774274, 'door').length, 0);
  // Woodrow brick ranch.
  assert.equal(fit(263886450).style.wall, 'brick');
  // No lettering or house numbers on any fitted building.
  for (const b of fitted) assert.ok(!b.fit.features.some(f => f.kind === 'sign' || f.text || f.number), String(b.id));
});

test('Dec 20b west meshes build without warnings, with finite geometry and bounded near/far costs', () => {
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
