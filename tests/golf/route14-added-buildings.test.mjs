// Buildings the map lacks that the route 14 pictures show: they stand in the loaded city once, build cleanly and replace the trees the
// laser scan had made of them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { dec21cRoute14Pass } from '../../public/golf/js/dec21c-route14-photo-homes.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ADDED = [[-2114001, -313.4, 1869.2], [-2114002, -1020.9, -2626.5], [-2114003, 1281.4, 377], [-2114004, 1675.8, 1390.4], [-2114005, 1679.8, 1390.4]];

test('each added building stands in the city once, solid and within budget', () => {
  for (const [id, x, z] of ADDED) {
    const [b, twin] = w.course.buildings.filter(b => b.id === id);
    assert.ok(b && !twin, String(id));
    assert.equal(b.style.source, 'seen', String(id));
    assert.ok(w.buildingAt(x, z), `${id} can be walked through`);
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer(), built = buildBuilding(mesh, b, { ground: (x, z) => w.heightAt(x, z), lod, yardWorld: w });
      assert.deepEqual(built.warnings, [], `${id} ${lod}`);
      assert.ok(built.triangles > 12 && built.triangles <= (lod === 'near' ? 1500 : 60), `${id} ${lod} ${built.triangles}`);
      assert.ok(mesh.pos.every(Number.isFinite), String(id));
    }
  }
});

test('the scan trees on them are out, and running the pass again adds nothing', () => {
  const out = w.course.photoTreeExclusions.map(String);
  for (const at of ['-314.5,1875.5,', '-1021.5,-2629.5,', '-1021.5,-2623.5,', '-1019.5,-2626.5,']) assert.ok(out.some(c => c.startsWith(at)), at);
  const course = { buildings: [...w.course.buildings], photoTreeExclusions: w.course.photoTreeExclusions };
  dec21cRoute14Pass.finish(course);
  assert.equal(course.buildings.length, w.course.buildings.length);
});
