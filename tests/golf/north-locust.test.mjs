import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { withNorthLocust } from '../../public/golf/js/north-locust.js';
import { residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async (path) => new Response(await readFile(new URL(path.slice(3), data))));
const { course } = world;
const ids = [811, 826, 846, 868, 871, 882, 894];
test('Locust details fit the measured rings at both levels of detail', () => {
  for (const id of ids) {
    const b = course.buildings.find((b) => b.id === id);
    const { street, camera, views } = b.fit.streetReference;
    assert.equal(street, 'Locust Street');
    assert.ok(b.poly.some(([x, z]) => Math.hypot(x - camera[0], z - camera[1]) < 39));
    assert.ok(views.length > 1 && views.every((n) => n >= 2257 && n <= 2282));
    assert.equal(b.style.source, 'seen');
    const original = { poly: b.poly, door: b.door };
    for (const lod of ['near', 'far']) {
      const buffer = new GeoBuffer();
      const { warnings, triangles } = buildBuilding(buffer, b, {
        ground: (x, z) => world.heightAt(x, z),
        lod,
        yardWorld: world,
      });
      assert.deepEqual(warnings, [], id + ' ' + lod);
      assert.ok(buffer.pos.every(Number.isFinite) && triangles > 0 && triangles <= (lod === 'near' ? 1500 : 60));
    }
    assert.equal(b.poly, original.poly);
    assert.equal(b.door, original.door);
  }
  assert.equal(withNorthLocust(course), course);
  const wrong = { ...course, origin: { e: 10, n: 15 } };
  assert.equal(withNorthLocust(wrong), wrong);
});

test('two wire runs stay out of traffic and are continuous within each block', () => {
  const lines = course.roads.filter(
    (r) => r.utilityPoles?.some(([x, z]) => z >= 975 && z <= 1165) && [18568646, 18569729].includes(r.id)
  );
  assert.equal(lines.length, 2);
  const all = planStreets(world, (x, z) => (x > 222 && x < 360 && z > 950 && z < 1169 ? 'row' : null)).get('row');
  for (const line of lines) {
    let previous = null;
    for (const [x, z] of line.utilityPoles) {
      const pole = all.find((p) => p.type === 'pole' && p.x === x && p.z === z);
      assert.ok(pole);
      assert.equal(pole.prev, previous);
      previous = pole;
      assert.notEqual(world.surfaceAt(x, z), SURFACE.ROAD);
    }
  }
});

test('trunk and shade share each photo fit, including the two drives near 11th', () => {
  const lookup = residentialCrownLookup(course);
  const measured = new Map();
  for (let i = 0; i < world.trees.length; i += 5) {
    const tree = world.trees.subarray(i, i + 5);
    measured.set(tree[0] + ',' + tree[1], tree);
  }
  for (const z of [997.5, 1001.5, 1010.5]) assert.ok(!measured.has('239.5,' + z));
  for (const [x, z] of [
    [233.32, 996.93],
    [233.63, 1006.78],
    [232.85, 1013.45],
    [249.72, 1089.42],
    [249.42, 1105.51],
    [250.05, 1128.45],
    [330.11, 959.5],
    [324.28, 1014.88],
    [331.5, 1016.5],
  ]) {
    const tree = measured.get(Math.fround(x) + ',' + Math.fround(z));
    assert.ok(tree && lookup(...tree), x + ',' + z);
    assert.equal(world.streetSurfaceAt(x, z), SURFACE.ROUGH, x + ',' + z);
  }
});
