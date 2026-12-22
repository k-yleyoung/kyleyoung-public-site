import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { southJamesonWaplesPass, southJamesonWaplesFit, southJamesonWaplesIds } =
  await import('../../public/golf/js/south-jameson-waples-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => w.heightAt(x, z);

const streets = ['1st Street', 'Wilson Street', 'Hickory Street', 'Page Street', 'Jameson Street', 'Waples Street',
  'Leeper Street', 'Gilbert Street', 'Keith Avenue'];
const allowed = [559970876, 729609218, 666385042, 177168893, 329336637, 805308693, 767372713, 595517426, 942988418,
  170574167, 443716686, 781201685, 362103438, 1031940500, 792105957, 513751304];
// Reapply to the live map's measured buildings with the photo layer removed.
const raw = new Map(w.course.buildings.map(b => [b.id, { ...b, fit: undefined }]));
const fitted = southJamesonWaplesIds.map(id => southJamesonWaplesFit(raw.get(id)));
const byId = new Map(fitted.map(b => [b.id, b]));
const kinds = (id, kind) => byId.get(id).fit.features.filter(f => f.kind === kind);

test('the pass keeps its name and shape and changes only listed houses', () => {
  assert.equal(southJamesonWaplesPass.name, '1st, Wilson, Hickory, Page, Jameson, Waples, Leeper, Gilbert and Keith');
  assert.equal(typeof southJamesonWaplesPass.fit, 'function');
  assert.deepEqual([...southJamesonWaplesIds].sort(), [...allowed].sort());
  assert.equal(new Set(southJamesonWaplesIds).size, southJamesonWaplesIds.length);
  const listed = new Set(southJamesonWaplesIds);
  for (const b of w.course.buildings) {
    if (!listed.has(b.id)) assert.equal(southJamesonWaplesPass.fit(b), b, String(b.id));
  }
  const unknown = { id: 1, kind: 'house', poly: [[0, 0], [1, 0], [1, 1]] };
  assert.equal(southJamesonWaplesPass.fit(unknown), unknown);
  const garage = { ...raw.get(559970876), kind: 'garage' };
  assert.equal(southJamesonWaplesPass.fit(garage), garage);
  assert.equal(southJamesonWaplesPass.fit(null), null);
});

test('fits keep measured data, cite a nearby camera, are seen and idempotent', () => {
  for (const b of fitted) {
    const src = raw.get(b.id);
    assert.notEqual(b, src, String(b.id));
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.ok(streets.includes(street), street);
    assert.ok(views.length > 0 && views.every(n => Number.isInteger(n) && n > 0), String(b.id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(b.id));
    assert.equal(b.poly, src.poly);
    assert.equal(b.roofParts, src.roofParts);
    assert.equal(b.front, src.front);
    assert.equal(b.kind, 'house');
    assert.equal(b.style.source, 'seen');
    assert.ok(b.style.wallColour && b.style.roofColour, String(b.id));
    assert.equal(b.fit.openings, 'full');
    assert.ok(b.fit.features.length >= 4, String(b.id));
    assert.equal(southJamesonWaplesFit(b), b);
    assert.equal(southJamesonWaplesPass.fit(b), b);
  }
});

test('the camera guard leaves a house that is moved away from its camera alone', () => {
  const src = raw.get(559970876);
  const far = { ...src, poly: src.poly.map(([x, z]) => [x + 120, z]) };
  assert.equal(southJamesonWaplesFit(far), far);
});

test('photo details: porches, chimneys, dormers, metal roofs, fences and walks', () => {
  for (const id of [729609218, 666385042, 805308693, 767372713, 942988418, 170574167, 443716686, 792105957, 513751304]) {
    assert.ok(kinds(id, 'porch').length >= 1, String(id));
  }
  assert.equal(kinds(729609218, 'porch').find(p => p.roof === 'none').skirt, 'lattice');
  assert.equal(kinds(170574167, 'porch')[0].face, 'right');
  assert.ok(kinds(170574167, 'porch')[0].postBase);
  for (const id of [177168893, 805308693, 170574167, 781201685, 792105957]) assert.equal(kinds(id, 'chimney').length, 1, String(id));
  assert.equal(kinds(781201685, 'dormer').length, 1);
  // 443716686: photo 1239 shows two gable ends of about the same height, each with a window, not a dormer.
  const [front, side] = byId.get(443716686).fit.parts;
  assert.equal(kinds(443716686, 'dormer').length, 0);
  assert.ok(front.type === 'gable' && side.type === 'gable' && Math.abs(front.ridge - side.ridge) < .3);
  assert.deepEqual(kinds(443716686, 'window').filter(f => f.gable).map(f => f.face), ['front', 'right']);
  for (const id of [559970876, 177168893, 329336637, 805308693, 767372713, 170574167, 362103438, 1031940500]) {
    assert.equal(byId.get(id).style.roofMaterial, 'metal', String(id));
  }
  assert.equal(kinds(805308693, 'board-fence').length, 2);
  assert.ok(kinds(805308693, 'board-fence').every(f => f.finish === 'woven-wire'));
  assert.equal(kinds(767372713, 'garage-door').length, 1);
  assert.ok(kinds(177168893, 'door').some(d => d.double));
  // Split level: a two-storey west block beside the lower east wing.
  const [west, east] = byId.get(177168893).fit.parts;
  assert.ok(west.eave - east.eave > 1.2);
  assert.equal(byId.get(177168893).fit.outlineWalls, false);
  assert.equal(byId.get(513751304).fit.parts[0].type, 'hip');
  for (const id of [559970876, 729609218, 666385042, 177168893, 805308693, 767372713, 595517426, 942988418, 170574167, 443716686]) {
    assert.ok(byId.get(id).entryWalk, String(id));
  }
  assert.equal(byId.get(177168893).driveway.material, 'gravel');
});

test('the live city world carries the fitted houses', () => {
  for (const id of southJamesonWaplesIds) {
    const live = w.course.buildings.find(b => b.id === id);
    assert.ok(live, String(id));
    assert.equal(live.style.source, 'seen', String(id));
    assert.deepEqual(live.fit.streetReference, byId.get(id).fit.streetReference, String(id));
    assert.deepEqual(live.fit.features, byId.get(id).fit.features, String(id));
  }
});

test('meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const b of fitted) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], `${b.id} ${lod}`);
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), `${b.id} ${key}`);
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length), String(b.id));
      assert.ok(mesh.mat.every(m => m !== undefined), String(b.id));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), `${b.id} ${lod} ${built.triangles}`);
    }
  }
});
