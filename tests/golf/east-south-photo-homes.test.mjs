import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { eastSouthPass, eastSouthIds } = await import('../../public/golf/js/east-south-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const fit = b => eastSouthPass.fit(b, w.course);

// Reapply to the live map's measured walls with the photo layer removed.
const live = new Map(w.course.buildings.map(b => [b.id, b]));
const raw = new Map(w.course.buildings.map(b => [b.id, { ...b, fit: undefined, style: b.style && { ...b.style, source: undefined } }]));
const allowed = [971255622, 345232009, 390474417, 408699711, 618996035, 282559732, 465893242, 143374682,
  1067252257, 540645042, 63270349, 862721754, 790061950, 271772298, 600345186, 787626300, 642380911,
  61615313, 837687378, 309873372, 988724191, 375009508, 62962718, 1031506156, 21921965, 696707155,
  904651729, 517150455, 899363300, 451958111, 839161962, 671526052,
  // Second round: Linn/Mack, Chicago, Wise, Shagbark, Slack and single views.
  107866250, 726218712, 2239117320, 1044458657, 552344454, 2278021308, 2409863137, 1020150939, 881098611,
  991275508, 589779843, 318947462, 2249409622,
  // Third round: Jackson Street (2741-2856, May 2026 imagery).
  218990218, 808969518, 711829670, 232242204, 504111994, 884447763, 669867720, 106187736, 352866771,
  627959457, 1000886777];
const streets = ['Reynard Street', 'Herriman Street', 'St Paul Street', 'Orchard Street', 'Turner Street',
  'Milwaukee Street', 'South Brunswick Street', 'Lily Street', 'Gale Street', 'Edgerton Street', 'Hill Street', 'Jefferson Street',
  'Linn Street', 'Mack Street', 'Chicago Avenue', 'Wise Street', 'Shagbark Drive', 'Slack Street', 'Ryan Lane', '1st Street',
  'Stewart Avenue', 'McCormick Street', 'LIV 247', 'Jackson Street'];
const fitted = eastSouthIds.map(id => fit(raw.get(id)));
const home = id => fitted[eastSouthIds.indexOf(id)];
const kinds = (id, kind) => home(id).fit.features.filter(f => f.kind === kind);

test('the southeast pass fits only listed houses, inside the camera guard, keeping measured data', () => {
  assert.equal(new Set(eastSouthIds).size, eastSouthIds.length);
  assert.deepEqual([...eastSouthIds].sort(), [...allowed].sort());
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(eastSouthIds[i]);
    assert.ok(src, String(eastSouthIds[i]));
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
    // Idempotent: a fitted house passes through untouched.
    assert.equal(fit(b), b);
  }
});

test('the southeast pass leaves unlisted ids, outbuildings and other passes alone', () => {
  const other = { id: 1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(fit(other), other);
  assert.equal(fit(null), null);
  // Neighbours in the same photos that belong to other passes or were skipped.
  for (const id of [300504838, 533443682, 411212312, 1042226868, 763988104, 348810989, 892812594, 813146142, 494613366, 619297124,
    871125722, 156694076, 1053489512, 200248753, 915922233, 10714621, 783364287, 254087560, 809969236]) {
    const b = raw.get(id);
    if (b) assert.equal(fit(b), b, String(id));
  }
  const shed = { ...raw.get(408699711), kind: 'garage' };
  assert.equal(fit(shed), shed);
  const done = { ...raw.get(408699711), fit: { streetReference: { street: 'Elsewhere', camera: [0, 0], views: [1] } } };
  assert.equal(fit(done), done);
  const seen = { ...raw.get(408699711), style: { ...raw.get(408699711).style, source: 'seen' } };
  assert.equal(fit(seen), seen);
});

test('the camera guard refuses a footprint that has moved away from the survey position', () => {
  for (const id of [408699711, 61615313]) {
    const src = raw.get(id);
    const moved = { ...src, poly: src.poly.map(([x, z]) => [x + 200, z]) };
    assert.equal(fit(moved), moved, String(id));
  }
});

test('the live city world reaches every southeast fit through the street-view hook', () => {
  for (const [i, id] of eastSouthIds.entries()) {
    const b = live.get(id);
    assert.ok(b, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.deepEqual(b.fit.streetReference, fitted[i].fit.streetReference, String(id));
    assert.equal(b.poly, raw.get(id).poly);
  }
});

test('southeast photo details: steel shops, mobile homes, metal roofs, porches and garages', () => {
  for (const id of [787626300, 642380911, 309873372, 988724191, 21921965]) {
    assert.equal(home(id).style.wall, 'metal', String(id));
    assert.equal(home(id).style.roofMaterial, 'metal', String(id));
  }
  for (const id of [282559732, 143374682, 1067252257, 62962718]) {
    assert.equal(home(id).style.form, 'mobile', String(id));
    assert.equal(home(id).fit.foundation.material, 'metal', String(id));
  }
  for (const id of [390474417, 618996035, 790061950, 600345186]) assert.equal(home(id).style.roofMaterial, 'metal', String(id));
  assert.deepEqual(home(787626300).fit.blankFaces, ['front', 'right']);
  assert.equal(kinds(61615313, 'garage-door').length, 1);
  assert.equal(kinds(61615313, 'porch')[0].roof, 'gable');
  assert.equal(kinds(21921965, 'garage-door').length, 1);
  assert.equal(kinds(790061950, 'chimney').length, 1);
  // Photo 789: an awning over the window at the right; the porch room beside it has a lean-to roof of its own.
  assert.equal(kinds(345232009, 'awning').length, 1);
  assert.equal(home(345232009).fit.parts.filter(p => p.type === 'shed').length, 1);
  assert.ok(kinds(904651729, 'porch')[0].postBase);
  assert.equal(home(904651729).style.storeys, 2);
  assert.equal(home(63270349).style.wall2.where, 'gables');
  assert.equal(home(271772298).style.wall, 'wood');
  assert.equal(home(899363300).style.wall, 'wood');
  assert.equal(kinds(451958111, 'window').filter(f => f.style === 'bay').length, 1);
  assert.deepEqual(kinds(839161962, 'porch').map(f => f.face ?? 'front').sort(), ['front', 'front', 'right']); // round the corner
  assert.equal(kinds(839161962, 'chimney').length, 1);
  // Corrected walls, traced from the laser scan.
  for (const id of [345232009, 63270349]) assert.ok(home(id).poly.length > 4 && home(id).fit.parts.length >= 2, String(id));
  for (const id of [971255622, 408699711, 618996035, 790061950, 61615313, 988724191, 696707155]) {
    assert.ok(home(id).fit.parts.length >= 1, String(id));
    assert.equal(home(id).fit.outlineWalls, false, String(id));
  }
});

test('second-round details: shops, ranches, inset porches and carriage doors', () => {
  for (const id of [726218712, 991275508, 589779843, 2249409622]) {
    assert.equal(home(id).style.wall, 'metal', String(id));
    assert.equal(home(id).style.form, 'other', String(id));
  }
  assert.equal(home(2239117320).style.form, 'mobile');
  assert.equal(home(2239117320).fit.foundation.material, 'metal');
  assert.equal(kinds(726218712, 'garage-door').length, 2);
  assert.equal(kinds(991275508, 'garage-door')[0].panel, 'flush');
  assert.deepEqual(home(726218712).fit.blankFaces, ['front']);
  assert.equal(home(2278021308).fit.parts[0].type, 'hip');
  assert.equal(home(2409863137).fit.parts[0].type, 'hip');
  assert.equal(kinds(2409863137, 'chimney').length, 1);
  assert.equal(kinds(881098611, 'porch')[0].roof, 'main');
  assert.ok(kinds(881098611, 'garage-door')[0].straps);
  assert.equal(kinds(1020150939, 'porch')[0].skirt, 'lattice');
  assert.equal(kinds(1020150939, 'garage-door').length, 1);
  assert.equal(kinds(1044458657, 'porch')[0].roof, 'none');
  assert.equal(home(107866250).style.wall, 'wood');
  for (const id of [107866250, 726218712, 1044458657, 1020150939, 589779843]) {
    assert.ok(home(id).fit.parts.length >= 1, String(id));
    assert.equal(home(id).fit.outlineWalls, false, String(id));
  }
});

test('southeast meshes build without warnings, with finite geometry and bounded near/far costs', () => {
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
