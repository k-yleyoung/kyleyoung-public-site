import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { landmarkFrontsPass } = await import('../../public/golf/js/landmark-photo-fronts.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
// Area manifests may name files that are not checked in yet; the loader treats 404 as absent.
const w = await loadCityWorld('/d/', null, async path => {
  try { return new Response(await readFile(new URL(path.slice(3), data))); }
  catch (e) { if (e.code === 'ENOENT') return new Response(null, { status: 404 }); throw e; }
});
const ground = (x, z) => w.heightAt(x, z);

// Churches, civic buildings, schools and businesses fitted from Street View.
const expected = new Map([
  [196821727, 'Elm Street'], [17212116, 'Waples Street'], [878723407, 'Herriford Street'],
  [947, 'John F Kennedy Avenue'], [672, 'Snow Street'], [788, 'Irving Avenue'],
  [676049670, 'Green Street'],
  [87529062, 'Jackson Street'], [1041371776, 'Waples Street'], [653911667, 'Jameson Street'],
]);
// Steeples are drawn as their own far-LOD spire and tower, splitting the
// gable walls around them; the three-storey school carries ~80 windows.
const nearBound = id => (id === 947 ? 1500 : 1200);
const farBound = id => ([196821727, 17212116].includes(id) ? 90 : 60);

// Reapply to the live map's measured buildings with every photo layer removed.
const raw = w.course.buildings.map(b => ({ ...b, fit: undefined }));
const results = raw.map(b => landmarkFrontsPass.fit(b, w.course));
const fitted = results.filter((b, i) => b !== raw[i]);

test('landmark pass fits only its listed ids, inside the camera guard, keeping measured data', () => {
  assert.deepEqual(fitted.map(b => b.id).sort((a, b) => a - b), [...expected.keys()].sort((a, b) => a - b));
  for (const b of fitted) {
    const src = raw.find(r => r.id === b.id);
    const { street, camera: [x, z], views } = b.fit.streetReference;
    assert.equal(street, expected.get(b.id));
    assert.ok(views.length > 0 && views.every(Number.isInteger), String(b.id));
    assert.ok(src.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39), String(b.id));
    assert.equal(b.poly, src.poly);
    assert.equal(b.roofParts, src.roofParts);
    assert.equal(b.front, src.front);
    assert.equal(b.kind, src.kind);
    assert.ok(['church', 'civic', 'school', 'commercial'].includes(b.kind), String(b.id));
    assert.equal(b.style.source, 'seen');
    assert.ok(b.style.wallColour && b.style.roofColour, String(b.id));
    assert.ok(b.fit.features.length > 0, String(b.id));
    // Idempotent: a fitted building is returned unchanged.
    assert.equal(landmarkFrontsPass.fit(b, w.course), b);
  }
  // Other kinds and unknown ids pass through untouched.
  const shed = { ...raw.find(b => b.id === 947), kind: 'house' };
  assert.equal(landmarkFrontsPass.fit(shed, w.course), shed);
  const stranger = { id: 1, kind: 'civic', poly: [[0, 0], [1, 0], [1, 1]], roofParts: [{}] };
  assert.equal(landmarkFrontsPass.fit(stranger, w.course), stranger);
});

test('landmark fits are in the live world and its tree returns are cleared', () => {
  for (const [id] of expected) {
    const live = w.course.buildings.find(b => b.id === id);
    const mine = fitted.find(b => b.id === id);
    assert.ok(live, String(id));
    assert.equal(live.style.source, 'seen');
    assert.deepEqual(live.fit.streetReference, mine.fit.streetReference, String(id));
  }
  const near = (x, z) => {
    for (let i = 0; i < w.trees.length; i += 5) if (Math.hypot(w.trees[i] - x, w.trees[i + 1] - z) < .2) return true;
    return false;
  };
  // Conifer in front of the Church of Christ gable; tree before the old school.
  assert.equal(near(325.5, 2097.5), false);
  assert.equal(near(471.5, 1216.5), false);
  // finish() runs once per course.
  const course = { buildings: fitted, photoTreeExclusions: [] };
  landmarkFrontsPass.finish(course);
  const rows = course.photoTreeExclusions.length;
  assert.ok(rows > 0);
  landmarkFrontsPass.finish(course);
  assert.equal(course.photoTreeExclusions.length, rows);
  const empty = { buildings: raw.slice(0, 5) };
  landmarkFrontsPass.finish(empty);
  assert.equal(empty.photoTreeExclusions, undefined);
});

test('landmark details: steeples, porches, service doors and lots', () => {
  const fit = id => fitted.find(b => b.id === id);
  const kinds = (id, kind) => fit(id).fit.features.filter(f => f.kind === kind);
  for (const id of [196821727, 17212116]) {
    assert.equal(fit(id).fit.parts.filter(p => p.type === 'spire').length, 1);
    assert.equal(kinds(id, 'chimney').length, 1);
  }
  for (const id of [196821727, 878723407, 676049670]) assert.equal(kinds(id, 'porch').length, 1);
  assert.ok(kinds(1041371776, 'garage-door')[0].openDepth > 0);
  assert.equal(kinds(653911667, 'garage-door').length, 1);
  assert.equal(kinds(676049670, 'wall-trim').length, 2);
  assert.equal(fit(17212116).driveway.material, 'asphalt');
  assert.equal(fit(653911667).driveway.material, 'gravel');
  assert.equal(fit(87529062).driveway.material, 'concrete');
  for (const b of fitted) assert.equal(b.fit.noSign, true, String(b.id));
  // Friendly Auto left this pass: photo-shops.js draws the whole shop from 1762 and 1763 (May 2026), signs included.
  const auto = w.course.buildings.find(b => b.id === 1066146741), buf = new GeoBuffer(), drawn = buildBuilding(buf, auto, { ground, lod: 'near' });
  assert.equal(auto.industrialSite?.model, 'friendly-auto');
  assert.deepEqual(auto.fit.streetReference.views, [1762, 1763]);
  assert.ok(['FRIENDLY', 'AUTO CARE'].every(t => drawn.signs.some(s => s.text === t)));
  // The LendNation block too: southtown-center.js draws the whole strip from 1761 (June 2026), both boards, the bolt shop's letters and the pole sign.
  const strip = w.course.buildings.find(b => b.id === 1071969586), shops = buildBuilding(new GeoBuffer(), strip, { ground, lod: 'near' });
  assert.equal(strip.industrialSite?.model, 'loan-strip');
  assert.deepEqual(strip.fit.streetReference.views, [1761, 1759, 1760]);
  assert.equal(shops.signs.filter(s => s.text === 'Nation').length, 4);
  assert.equal(shops.signs.filter(s => s.text === 'FASTENAL').length, 3);
  // Photographed lettering, the square louvre under the church peak, and the police mansard band.
  assert.deepEqual(fit(196821727).fit.signText, ['CHURCH', 'OF', 'CHRIST']);
  assert.equal(kinds(196821727, 'gable-vent')[0].shape, 'rect');
  assert.ok(fit(87529062).fit.mansard.height > 1);
  assert.equal(kinds(87529062, 'cladding').length, 0);
  // Mount Zion's portico stands open on two posts in front of the door.
  assert.equal(fit(17212116).fit.parts.filter(p => p.open).length, 1);
  for (const id of [196821727]) {
    const built = buildBuilding(new GeoBuffer(), fit(id), { ground, lod: 'near' });
    assert.equal(built.signs.filter(s => s.text === [fit(id).fit.signText].flat().join(' ')).length, 1, String(id));
  }
});

test('landmark meshes build without warnings, with finite geometry and bounded near/far costs', () => {
  for (const b of fitted) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], b.id + ' ' + lod);
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), String(b.id));
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length), String(b.id));
      assert.ok(mesh.mat.every(m => m !== undefined), String(b.id));
      const bound = lod === 'far' ? farBound(b.id) : nearBound(b.id);
      assert.ok(built.triangles > 0 && built.triangles <= bound, b.id + ' ' + lod + ' ' + built.triangles);
    }
  }
});
