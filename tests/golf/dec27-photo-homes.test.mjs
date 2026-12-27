// Round six: every row of the dec27-* photo-homes modules reaches the city, keeps the measured outline and builds cleanly,
// and no building of theirs is claimed by an earlier photo module.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile, readdir } from 'node:fs/promises';
import './three-register.mjs';

const js = new URL('../../public/golf/js/', import.meta.url), data = new URL('../../public/golf/data2/', import.meta.url);
const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { STREET_VIEW_PASSES } = await import('../../public/golf/js/street-view-blocks.js');
const files = (await readdir(js)).filter(f => /^dec27-\w+-photo-homes\.js$/.test(f)).sort();
const passes = [];
for (const f of files) passes.push(...Object.values(await import(new URL(f, js))).filter(p => p?.homeIds));
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const live = new Map(w.course.buildings.map(b => [b.id, b]));
const ground = (x, z) => w.heightAt(x, z);
const ids = p => [...(p.homeIds ?? []), ...(p.lightIds ?? []), ...(p.goneIds ?? []), ...(p.airIds ?? []), ...(p.farIds ?? [])];

test('five modules, all registered, one owner per building', () => {
  assert.equal(passes.length, 5);
  for (const p of passes) assert.ok(STREET_VIEW_PASSES.includes(p), p.name);
  const all = passes.flatMap(ids);
  assert.equal(new Set(all).size, all.length, String(all.filter((id, i) => all.indexOf(id) !== i)));
  const earlier = new Set(STREET_VIEW_PASSES.filter(p => !passes.includes(p)).flatMap(ids)); // a building seen from the air that gets a photo row here loses its air row
  assert.deepEqual(all.filter(id => earlier.has(id)), []);
});

for (const pass of passes) {
  test(pass.name + ': rows reach the loaded city with their photos named', () => {
    for (const id of [...pass.homeIds, ...pass.lightIds]) {
      const b = live.get(id);
      assert.ok(b, id + ' is in the loaded city');
      assert.equal(b.style.source, 'seen', String(id));
      const ref = pass.homeIds.includes(id) ? b.fit?.streetReference : b.style.photoReference;
      assert.ok(ref, id + ' was not fitted by this pass (kind changed, too far, or fitted elsewhere first)');
      assert.ok(typeof ref.street === 'string' && ref.street.length > 3, String(id));
      assert.ok(ref.views.length > 0 && ref.views.every(n => Number.isInteger(n) && n > 0 && n < 7000), String(id));
      const reach = pass.homeIds.includes(id) ? (ref.maxDistance ?? 39) : 75;
      assert.ok(b.poly.some(([x, z]) => Math.hypot(x - ref.camera[0], z - ref.camera[1]) < reach), String(id));
      for (const k of ['wallColour', 'roofColour', 'trim', 'door', 'shutters']) if (b.style[k] != null) assert.match(b.style[k], /^#[0-9a-f]{6}$/i, id + ' ' + k);
      assert.equal(pass.fit(b, w.course), b, id + ' is idempotent');
    }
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
