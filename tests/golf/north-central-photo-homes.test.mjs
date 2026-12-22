import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { northCentralPhotoFit, northCentralPhotoIds, northCentralPass, NC_TREE_EXCLUSIONS, NC_TREES } =
  await import('../../public/golf/js/north-central-photo-homes.js');
const { CORE_CROWN_FITS } = await import('../../public/golf/js/core-crown-survey.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);
const live = new Map(w.course.buildings.map(b => [b.id, b]));

// The live map already carries this pass. Strip the photo layer (fit, the
// photo style and the two corrected kinds) to refit the measured walls.
const formerKind = { 838184744: 'garage', 692583241: 'house' };
const raw = new Map([...live].map(([id, b]) => [id, { ...b, fit: undefined, style: undefined, kind: formerKind[id] ?? b.kind }]));
const allowed = [670675555, 514086819, 403368687, 1010849500, 548294265, 961755068, 718792430, 590636550, 838184744,
  4950715, 417241531, 176933146, 358130656, 987212592, 1046662557, 692583241, 935202380, 37078184, 705312186,
  293583978, 442501773, 849448956, 805322325, 605828470, 821066464, 33287248];
const streets = ['Comstock Street', '10th Street', 'John F Kennedy Avenue'];
const fitted = northCentralPhotoIds.map(id => northCentralPhotoFit(raw.get(id)));
const fit = id => fitted[northCentralPhotoIds.indexOf(id)];
const kinds = (id, kind) => fit(id).fit.features.filter(f => f.kind === kind);

test('north central fits only listed ids, inside the camera guard, keeping measured data', () => {
  assert.equal(northCentralPhotoIds.length, allowed.length);
  assert.deepEqual([...northCentralPhotoIds].sort(), [...allowed].sort());
  for (const [i, b] of fitted.entries()) {
    const src = raw.get(northCentralPhotoIds[i]);
    assert.notEqual(b, src, String(src.id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.ok(streets.includes(street), street);
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n >= 2608 && n <= 2723), String(b.id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(b.id));
    assert.equal(b.poly, src.poly);
    assert.equal(b.roofParts, src.roofParts);
    assert.equal(b.front, src.front);
    assert.equal(b.style.source, 'seen');
    assert.ok(b.style.wallColour && b.style.roofColour, String(b.id));
    assert.equal(northCentralPhotoFit(b), b, 'idempotent ' + b.id);
  }
  // Unlisted, already surveyed or wrong-kind buildings come back untouched.
  const other = { id: 1, kind: 'house', poly: [[1000, 1200], [1010, 1200], [1010, 1210]] };
  assert.equal(northCentralPhotoFit(other), other);
  const seen = { ...raw.get(403368687), style: { source: 'seen' } };
  assert.equal(northCentralPhotoFit(seen), seen);
  const shed = { ...raw.get(403368687), kind: 'shed' };
  assert.equal(northCentralPhotoFit(shed), shed);
  assert.equal(northCentralPhotoFit(null), null);
  // A camera more than 39 m from the walls leaves the building alone.
  const far = { ...raw.get(403368687), poly: raw.get(403368687).poly.map(([x, z]) => [x + 200, z]) };
  assert.equal(northCentralPhotoFit(far), far);
});

test('every north central fit is the one in the live world', () => {
  for (const b of fitted) {
    const now = live.get(b.id);
    assert.equal(now.style.source, 'seen', String(b.id));
    assert.deepEqual(now.fit.streetReference, b.fit.streetReference, String(b.id));
    assert.equal(now.kind, b.kind, String(b.id));
    assert.equal(now.poly, raw.get(b.id).poly);
  }
  assert.equal(live.get(838184744).kind, 'house');
  assert.equal(live.get(692583241).kind, 'garage');
});

test('2700 is the pale sage vinyl ranch with green shutters, an entry gable and a clipped hedge', () => {
  const b = fit(403368687);
  assert.equal(b.style.wall, 'siding');
  assert.equal(b.style.wallColour, '#c8cfc0');
  assert.equal(b.style.roofColour, '#7c7e78');
  const windows = kinds(403368687, 'window');
  assert.ok(windows.length >= 3 && windows.filter(f => f.shutters === '#2f4a3b').length >= 3);
  assert.ok(kinds(403368687, 'porch').some(f => f.roof === 'gable' && f.roofOnly));
  assert.equal(kinds(403368687, 'door').length, 1);
  assert.ok(b.fit.planting.filter(p => p.kind === 'hedge').length >= 2);
  // The pale garage beside it stands open.
  assert.ok(kinds(1010849500, 'garage-door')[0].openDepth >= .5);
});

test('north central photo details: roofs, chimneys, garages, porches and kind corrections', () => {
  for (const id of [1046662557, 705312186]) assert.equal(fit(id).style.roofMaterial, 'metal');
  for (const id of [961755068, 176933146, 1046662557, 705312186, 821066464, 838184744]) {
    assert.equal(kinds(id, 'chimney').length, 1, String(id));
  }
  assert.equal(kinds(692583241, 'garage-door').length, 2);
  assert.ok(kinds(935202380, 'garage-door')[0].openDepth >= .5);
  assert.equal(kinds(805322325, 'garage-door')[0].face, 'left');
  assert.ok(kinds(293583978, 'porch')[0].postBase && kinds(442501773, 'porch')[0].postBase);
  assert.ok(kinds(849448956, 'awning').length === 2 && kinds(821066464, 'awning').length === 1);
  // Scanned hips that the photos show as gables, and the reverse. 2709 looks along the side gable of 961755068 and the
  // front eave of 718792430 up to its gable end.
  for (const id of [670675555, 442501773, 849448956, 961755068, 718792430]) assert.ok(fit(id).fit.parts.every(p => p.type === 'gable'), String(id));
  for (const id of [176933146]) assert.ok(fit(id).fit.parts.every(p => p.type === 'hip'), String(id));
  // Kennedy walls of the side-facing houses carry the entries.
  for (const id of [849448956, 805322325, 705312186, 293583978, 442501773]) {
    assert.equal(kinds(id, 'door')[0].face, 'left', String(id));
  }
});

test('north central tree corrections are applied once and reach the live tree list', () => {
  const course = { buildings: fitted, photoTreeExclusions: [[1, 2, 3, 4, 0]], photoTrees: [] };
  northCentralPass.finish(course);
  northCentralPass.finish(course);
  assert.equal(course.photoTreeExclusions.length, 1 + NC_TREE_EXCLUSIONS.length);
  assert.equal(course.photoTrees.length, NC_TREES.length);
  // Laser-fitted canopy records are never excluded.
  const core = new Set(CORE_CROWN_FITS.map(r => Math.fround(r[0]) + ',' + Math.fround(r[1])));
  for (const [x, z] of NC_TREE_EXCLUSIONS) assert.ok(!core.has(Math.fround(x) + ',' + Math.fround(z)), `${x},${z}`);
  const untouched = { buildings: [{ id: 1, kind: 'house' }] };
  northCentralPass.finish(untouched);
  assert.equal(untouched.photoTreeExclusions, undefined);
  const near = (x, z) => {
    for (let i = 0; i < w.trees.length; i += 5) if (Math.hypot(w.trees[i] - x, w.trees[i + 1] - z) < .05) return true;
    return false;
  };
  for (const [x, z] of NC_TREE_EXCLUSIONS) assert.equal(near(x, z), false, `${x},${z}`);
  for (const [x, z] of NC_TREES) assert.equal(near(x, z), true, `${x},${z}`);
});

test('north central meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const b of fitted) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], `${b.id} ${lod}`);
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), String(b.id));
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), `${b.id} ${lod} ${built.triangles}`);
    }
  }
});
