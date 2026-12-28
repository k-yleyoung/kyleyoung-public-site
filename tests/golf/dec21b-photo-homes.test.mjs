// Rounds four and five check camera reach on the mapped outline and build the surveyed walls in the city.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile, readdir } from 'node:fs/promises';
import './three-register.mjs';

const js = new URL('../../public/golf/js/', import.meta.url), data = new URL('../../public/golf/data2/', import.meta.url);
const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { dec21cRoute1Pass } = await import('../../public/golf/js/dec21c-route1-photo-homes.js');
const files = (await readdir(js)).filter(f => /^dec21[bc]-\w+-photo-homes\.js$/.test(f)).sort();
const passes = [];
for (const f of files) passes.push(...Object.values(await import(new URL(f, js))).filter(p => p?.homeIds));
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const live = new Map(w.course.buildings.map(b => [b.id, b]));
const mapped = new Map(w.course.redrawnLots.map(({ id, from }) => [id, from]));
const calhounCottage = 70700329;
const nearestCorner = (poly, [x, z]) => Math.min(...poly.map(([u, v]) => Math.hypot(u - x, v - z)));
const ground = (x, z) => w.heightAt(x, z);

test('twenty-seven modules, one owner per building', () => {
  assert.equal(passes.length, 27);
  const all = passes.flatMap(p => [...p.homeIds, ...p.lightIds, ...p.goneIds]);
  assert.equal(new Set(all).size, all.length, String(all.filter((id, i) => all.indexOf(id) !== i)));
});

test('Route 1 checks the mapped West Calhoun cottage before replacing its walls', () => {
  const b = live.get(calhounCottage);
  assert.ok(dec21cRoute1Pass.homeIds.includes(b.id));
  assert.deepEqual(b.fit.streetReference, {
    street: 'West Calhoun Street', camera: [-520.37, 1551.47], views: [4543, 5365],
  });
  // The 27 December redraw uses u = -4.5..4.4, v = -6.6..6.7 at bearing 3.117.
  // Its nearest corner is 39.375 m from view 4543, outside the 39 m input guard.
  assert.deepEqual(b.poly, [[-483.47, 1537.73], [-474.58, 1537.51], [-474.9, 1524.21], [-483.8, 1524.43]]);
  const src = { id: b.id, kind: b.kind, poly: mapped.get(b.id) };
  assert.ok(src.poly, 'the original cottage footprint is recorded in redrawnLots');
  assert.ok(nearestCorner(src.poly, b.fit.streetReference.camera) < 39);
  const fitted = dec21cRoute1Pass.fit(src);
  assert.deepEqual(fitted.poly, b.poly);
  assert.deepEqual(fitted.fit.streetReference, b.fit.streetReference);
  const wallsOnly = { ...src, poly: b.poly };
  assert.equal(dec21cRoute1Pass.fit(wallsOnly), wallsOnly);
});

test('Route 1 keeps the opposite Calhoun house in full range and the distant Polk cottage in light range', () => {
  const opposite = live.get(547932545), ref = opposite.fit.streetReference;
  assert.ok(dec21cRoute1Pass.homeIds.includes(opposite.id));
  assert.deepEqual(ref.views, [4544]);
  assert.deepEqual(ref.camera, live.get(calhounCottage).fit.streetReference.camera);
  assert.ok(nearestCorner(opposite.poly, ref.camera) < 39);

  const polk = live.get(467877465), photo = polk.style.photoReference;
  assert.ok(dec21cRoute1Pass.lightIds.includes(polk.id));
  assert.deepEqual(photo.views, [4564]);
  const distance = nearestCorner(polk.poly, photo.camera);
  assert.ok(distance > 39 && distance < 75);
  assert.equal(polk.fit.streetReference.maxDistance, 75);
});

for (const pass of passes) {
  test(pass.name + ': rows reach the loaded city with their photos named', () => {
    const outsideAfterRedraw = [];
    for (const id of [...pass.homeIds, ...pass.lightIds]) {
      const b = live.get(id);
      assert.ok(b, id + ' is in the loaded city');
      assert.equal(b.style.source, 'seen', String(id));
      const full = pass.homeIds.includes(id);
      const ref = full ? b.fit?.streetReference : b.style.photoReference;
      assert.ok(ref, id + ' was not fitted by this pass (kind changed, too far, or fitted elsewhere first)');
      assert.ok(typeof ref.street === 'string' && ref.street.length > 3, String(id));
      assert.ok(ref.views.length > 0 && ref.views.every(n => Number.isInteger(n) && n > 0 && n < 7000), String(id)); // the capture's numbers reach 6383
      const reach = full ? (ref.maxDistance ?? 39) : 75;
      // applyStreetFit checks the incoming polygon. world.js saves it in redrawnLots.from.
      const finalDistance = nearestCorner(b.poly, ref.camera);
      const original = mapped.get(id);
      const distance = original ? nearestCorner(original, ref.camera) : finalDistance;
      assert.ok(distance < reach, id + ' mapped footprint ' + distance + ' m from camera');
      assert.ok(Number.isFinite(finalDistance), id + ' finished footprint');
      if (finalDistance >= reach) outsideAfterRedraw.push(id);
      for (const k of ['wallColour', 'roofColour', 'trim', 'door', 'shutters']) if (b.style[k] != null) assert.match(b.style[k], /^#[0-9a-f]{6}$/i, id + ' ' + k);
      assert.equal(pass.fit(b, w.course), b, id + ' is idempotent');
    }
    assert.deepEqual(outsideAfterRedraw, pass === dec21cRoute1Pass ? [calhounCottage] : []);
    const gone = new Set((w.course.vacatedLots ?? []).map(l => l.id));
    for (const id of pass.goneIds) { assert.ok(!live.has(id), id + ' is removed'); assert.ok(gone.has(id), String(id)); }
  });

  test(pass.name + ': meshes build without warnings inside the triangle budgets', () => {
    for (const id of [...pass.homeIds, ...pass.lightIds]) {
      const b = live.get(id), big = ['commercial', 'industrial', 'civic', 'church', 'school', 'hospital', 'apartments'].includes(b.kind);
      for (const [lod, limit] of [['near', big ? 2500 : 1500], ['far', big ? 120 : 60]]) {
        const mesh = new GeoBuffer();
        const built = buildBuilding(mesh, b, { ground, lod, yardWorld: w });
        assert.deepEqual(built.warnings, [], `${id} ${lod}`);
        assert.ok(mesh.pos.every(Number.isFinite), String(id));
        assert.ok(built.triangles > 0 && built.triangles <= limit, `${id} ${lod} ${built.triangles}`);
      }
    }
  });
}
