import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec20WestPass, dec20WestPhotoFit, dec20WestPhotoIds } =
  await import('../../public/golf/js/dec20-west-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const live = new Map(w.course.buildings.map(b => [b.id, b]));

// Reapply to the live map's measured walls with the photo layer removed.
const raw = new Map(w.course.buildings.map(b => [b.id, { ...b, fit: undefined }]));
const allowed = [35206335, 478166884, 732137510, 65890730, 374028277, 2066492777, 1958425414,
  1578665875, 82856151, 635868934, 563395331, 700484364, 823946100, 741303807, 931, 1663922458];
// Fronts built by walnut-row.js; this pass must leave them alone.
const walnutRowIds = [772384786, 620407968, 137629916, 909470855, 329521647, 174180727, 826946724, 132074920];
const streets = ['Cooper Street', 'Monroe Street', 'Edgewood Drive', 'Jansen Street', 'Hoyt Drive',
  'State Street', 'Highland Avenue', 'Woodrow Avenue', 'Walnut Street', 'Clay Street'];
const fitted = dec20WestPhotoIds.map(id => dec20WestPhotoFit(raw.get(id)));
const fit = id => fitted[dec20WestPhotoIds.indexOf(id)];
const kinds = (id, kind, face) => fit(id).fit.features.filter(f => f.kind === kind && (!face || (f.face ?? 'front') === face));

test('Dec 20 west fits only listed ids, inside the camera guard, keeping measured data', () => {
  assert.deepEqual([...dec20WestPhotoIds].sort((a, b) => a - b), [...allowed].sort((a, b) => a - b));
  assert.equal(new Set(dec20WestPhotoIds).size, dec20WestPhotoIds.length);
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(dec20WestPhotoIds[i]);
    assert.ok(src, `${dec20WestPhotoIds[i]} is in the city`);
    assert.ok(!walnutRowIds.includes(b.id));
    assert.notEqual(b, src, String(b.id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.ok(streets.includes(street), String(b.id));
    assert.ok(views.length > 0 && views.every(Number.isInteger), String(b.id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(b.id));
    assert.equal(b.poly, src.poly);
    assert.equal(b.roofParts, src.roofParts);
    assert.equal(b.front, src.front);
    assert.equal(b.kind, src.kind);
    assert.equal(b.style.source, 'seen');
    assert.ok(b.style.wallColour && b.style.roofColour, String(b.id));
    assert.equal(b.fit.openings, 'full');
    // Idempotent: a fitted building is returned as it is.
    assert.equal(dec20WestPhotoFit(b), b);
    assert.equal(dec20WestPass.fit(b, w.course), b);
  }
});

test('Dec 20 west returns strangers, other kinds, fitted and walnut-row buildings unchanged', () => {
  const stranger = { id: -1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(dec20WestPass.fit(stranger), stranger);
  assert.equal(dec20WestPass.fit(stranger, w.course), stranger);
  const notHouse = { ...raw.get(478166884), kind: 'garage' };
  assert.equal(dec20WestPhotoFit(notHouse), notHouse);
  const row = { ...raw.get(478166884), walnutRow: {} };
  assert.equal(dec20WestPhotoFit(row), row);
  const already = { ...raw.get(478166884), fit: { streetReference: { street: 'x', camera: [0, 0], views: [1] } } };
  assert.equal(dec20WestPhotoFit(already), already);
  assert.equal(dec20WestPhotoFit(undefined), undefined);
  for (const id of walnutRowIds) {
    const b = raw.get(id);
    if (b) assert.equal(dec20WestPhotoFit(b), b, String(id));
  }
  for (const b of raw.values()) {
    if (!dec20WestPhotoIds.includes(b.id)) assert.equal(dec20WestPhotoFit(b), b);
  }
});

test('the street-view hook applies every Dec 20 west fit in the loaded city', () => {
  for (const id of dec20WestPhotoIds) {
    const b = live.get(id);
    assert.ok(b, `${id} is in the loaded city`);
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, fit(id).fit.streetReference, String(id));
    // A railing or bench from a street photo (street-photo-rows.js) may stand there as well; nothing fitted may be missing.
    const of = (list, kind) => list.filter(f => f.kind === kind).length;
    for (const { kind } of fit(id).fit.features) assert.ok(of(b.fit.features, kind) >= of(fit(id).fit.features, kind), `${id} ${kind}`);
    assert.ok(b.fit.features.length - fit(id).fit.features.length <= 2, `${id} has ${b.fit.features.length} parts`);
  }
});

test('Dec 20 west photo details: roofs, porches, garages and chimneys', () => {
  // Cooper bungalow: glazed sun porch across the gable front, gabled side entry, chimney.
  assert.deepEqual(kinds(35206335, 'porch', 'front')[0].screen, [0, 1]);
  assert.equal(kinds(35206335, 'porch', 'right').length, 1);
  assert.equal(kinds(35206335, 'chimney').length, 1);
  assert.equal(fit(35206335).style.roofColour, '#a85a43');
  // Monroe limewashed cottage: five arched windows to the street, three skylights, a hipped end.
  assert.equal(kinds(65890730, 'window', 'back').filter(f => f.style === 'arched').length, 5);
  assert.equal(kinds(65890730, 'skylight').length, 3);
  assert.equal(fit(65890730).fit.parts[0].type, 'hip');
  // The white Cooper house shows one street gable; the brick ranch a south cross gable.
  assert.equal(fit(478166884).fit.parts[1].type, 'gable');
  assert.ok(Math.abs(fit(478166884).fit.parts[1].angle - Math.PI / 2) < .01);
  assert.equal(fit(732137510).style.wall, 'brick');
  // Garages where the photos show them, including the north-wall garage on State.
  for (const id of [2066492777, 1958425414, 1578665875, 700484364]) assert.equal(kinds(id, 'garage-door').length, 1, String(id));
  assert.equal(kinds(82856151, 'garage-door', 'right').length, 1);
  assert.equal(kinds(635868934, 'garage-door', 'left').length, 1);
  assert.equal(fit(635868934).fit.foundation.material, 'block');
  assert.ok(fit(635868934).fit.foundation.height >= 1);
  // Hoyt ranch faces the street with its back wall: garage, deck and door are there.
  assert.equal(kinds(1578665875, 'garage-door', 'back').length, 1);
  assert.equal(kinds(1578665875, 'door', 'back').length, 1);
  // State cottage: lattice-skirted deck with a two-rail railing and a gabled hood.
  const [deck] = kinds(563395331, 'porch', 'front');
  assert.equal(deck.skirt, 'lattice');
  assert.equal(deck.railPattern, 'open');
  assert.equal(kinds(563395331, 'porch', 'right')[0].roof, 'gable');
  // Highland mid-century ranch: a lopsided street gable built from two measured sheds.
  const sheds = fit(700484364).fit.parts;
  assert.equal(sheds.length, 2);
  assert.ok(sheds.every(p => p.type === 'shed' && p.eaves.length === 2));
  assert.equal(sheds[0].eaves[1], sheds[1].eaves[0]);
  // Walnut 931: silver standing-seam roof with a gabled dormer.
  assert.equal(fit(931).style.roofMaterial, 'metal');
  assert.equal(kinds(931, 'dormer').length, 1);
  // Clay ranch: street cross gable and a gabled carport on the east end.
  assert.equal(fit(1663922458).fit.parts.length, 2);
  assert.equal(kinds(1663922458, 'porch', 'left')[0].roof, 'gable');
  // Chimneys seen on the roofs.
  for (const id of [732137510, 65890730, 374028277, 82856151, 635868934, 563395331]) {
    assert.equal(kinds(id, 'chimney').length, 1, String(id));
  }
  // No lettering or house numbers on any fitted house.
  for (const b of fitted) assert.ok(!b.fit.features.some(f => f.kind === 'sign' || f.text || f.number), String(b.id));
});

test('Dec 20 west meshes build without warnings, with finite geometry and bounded near/far costs', () => {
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
