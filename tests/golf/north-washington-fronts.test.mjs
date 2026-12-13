import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { STREET_VIEW_PASSES } = await import('../../public/golf/js/street-view-blocks.js');
const { northWashingtonPass, NORTH_WASHINGTON_SITES, outlineDistance } = await import('../../public/golf/js/north-washington-fronts.js');
const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');

// Record each listed building as it reaches this pass while the live map loads,
// so the fit can be reapplied to the measured outline without the photo layer.
const raw = new Map();
const slot = STREET_VIEW_PASSES.indexOf(northWashingtonPass);
STREET_VIEW_PASSES[slot] = {
  ...northWashingtonPass,
  fit(b, course) {
    if (NORTH_WASHINGTON_SITES.includes(b.id)) raw.set(b.id, b);
    return northWashingtonPass.fit(b, course);
  },
};
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
STREET_VIEW_PASSES[slot] = northWashingtonPass;
const ground = (x, z) => w.heightAt(x, z);
const live = new Map(w.course.buildings.map(b => [b.id, b]));
const fitted = NORTH_WASHINGTON_SITES.map(id => northWashingtonPass.fit(raw.get(id)));
const names = {
  857: 'Hy-Vee Gas', 817: "Prenger's Quick Lube & Car Wash", 771: 'Dollar General', 800: 'Hicks Home Town Drive-In',
  816: "Domino's", 844: 'N.V. Nails and Wax', 746: 'American Legion Hall', 267618305: 'Advance Auto Parts',
};

test('North Washington fits only its listed businesses, inside the camera guard, keeping measured data', () => {
  assert.deepEqual([...NORTH_WASHINGTON_SITES].sort((a, b) => a - b), Object.keys(names).map(Number).sort((a, b) => a - b));
  assert.equal(raw.size, NORTH_WASHINGTON_SITES.length);
  for (const b of fitted) {
    const src = raw.get(b.id);
    assert.equal(src.name, names[b.id]);
    assert.notEqual(b, src, String(b.id));
    assert.equal(src.industrialSite, undefined);
    const { street, camera, views } = b.fit.streetReference;
    assert.equal(street, 'N Washington Street');
    assert.ok(views.length > 0 && views.every(Number.isInteger), String(b.id));
    assert.ok(outlineDistance(src.poly, camera) < 39, String(b.id));
    assert.equal(b.poly, src.poly);
    assert.equal(b.roofParts, src.roofParts);
    assert.equal(b.front, src.front);
    assert.equal(b.style.source, 'seen');
    assert.equal(b.industrialSite.district, 'street-view');
    assert.ok(b.industrialSite.groups.length > 0);
    // Idempotent: a fitted building is returned as it is.
    assert.equal(northWashingtonPass.fit(b), b);
    assert.deepEqual(northWashingtonPass.fit({ ...src }), b);
  }
  // Every other building, and a listed one moved away from its camera, is untouched.
  let others = 0;
  for (const b of w.course.buildings) {
    if (NORTH_WASHINGTON_SITES.includes(b.id)) continue;
    assert.equal(northWashingtonPass.fit(b), b);
    others++;
  }
  assert.ok(others > 1000);
  for (const src of raw.values()) {
    const moved = { ...src, poly: src.poly.map(([x, z]) => [x + 200, z]) };
    assert.equal(northWashingtonPass.fit(moved), moved, String(src.id));
  }
  assert.equal(northWashingtonPass.fit({ id: 857, kind: 'commercial' }).poly, undefined);
});

test('the fitted businesses are in the live map with their photo references', () => {
  for (const b of fitted) {
    const got = live.get(b.id);
    assert.ok(got, String(b.id));
    assert.equal(got.style.source, 'seen');
    assert.deepEqual(got.fit.streetReference, b.fit.streetReference);
    assert.equal(got.industrialSite.district, 'street-view');
    assert.equal(got.poly, raw.get(b.id).poly);
  }
  // The Dollar General entrance moves to the glazed storefront seen in 2244.
  const dg = live.get(771);
  assert.ok(Math.abs(dg.door[0] - 99.62) < 0.01 && Math.abs(dg.door[1] - 936.6) < 0.01);
});

test('finish adds pads, lot striping and tree corrections once', () => {
  const rows = w.course.features.surveyedPavement.filter(row => row.source === 'north-washington-fronts');
  assert.ok(rows.length >= 9);
  assert.ok(rows.some(row => row.material === 'stall-paint'));
  assert.ok(rows.filter(row => row.driveable).length === 2);
  for (const row of rows) assert.ok(row.poly.length >= 3 && row.poly.flat().every(Number.isFinite));
  const exclusions = w.course.photoTreeExclusions.length;
  northWashingtonPass.finish(w.course);
  assert.equal(w.course.features.surveyedPavement.filter(row => row.source === 'north-washington-fronts').length, rows.length);
  assert.equal(w.course.photoTreeExclusions.length, exclusions);
  // The false crowns along the Dollar General front and the strip lot are gone.
  const t = w.trees;
  for (const [x, z] of [[100.5, 931.5], [100.5, 940.5], [155.5, 1053.5], [196.5, 3553.5]]) {
    for (let i = 0; i < t.length; i += 5) assert.ok(!(Math.abs(t[i] - x) < 0.01 && Math.abs(t[i + 1] - z) < 0.01), `${x},${z}`);
  }
  // Nothing is added to a course where none of these sites was fitted.
  const empty = { buildings: [{ id: 1, kind: 'house' }], features: {} };
  northWashingtonPass.finish(empty);
  assert.equal(empty.features.surveyedPavement, undefined);
  assert.equal(empty.photoTreeExclusions, undefined);
});

test('North Washington meshes build without warnings, finite, inside their bounds and within budget', () => {
  const words = {
    857: ['Hy-Vee', 'HyVee', 'Fast & Fresh', 'DIESEL'], 817: ["Prenger's", 'QUICK LUBE', 'LASER WASH'],
    771: ['DOLLAR GENERAL'], 800: ['Hicks', 'HOME TOWN', 'DRIVE-IN'], 816: ["Domino's", '1301'],
    844: ['MOVIE', 'GALLERY', 'Nails & Spa', 'HOT SHOT'], 746: ['1 4 0 0'], 267618305: ['Advance Auto Parts'],
  };
  for (const b of fitted) {
    const xs = b.poly.map(p => p[0]), zs = b.poly.map(p => p[1]);
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], String(b.id));
      for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), `${b.id} ${key}`);
      assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
      assert.ok(mesh.mat.every(m => m !== undefined), String(b.id));
      assert.ok(built.triangles > 0 && built.triangles <= (lod === 'far' ? 60 : 1500), `${b.id} ${lod} ${built.triangles}`);
      const [x0, , z0, x1, , z1] = built.bounds, a = built.allowance + 0.05;
      assert.ok(x0 >= Math.min(...xs) - a && x1 <= Math.max(...xs) + a && z0 >= Math.min(...zs) - a && z1 <= Math.max(...zs) + a, `${b.id} ${lod}`);
      if (lod === 'far') assert.equal(built.signs.length, 0, String(b.id));
      else for (const word of words[b.id]) assert.ok(built.signs.some(s => s.text === word), `${b.id} ${word}`);
    }
  }
});
