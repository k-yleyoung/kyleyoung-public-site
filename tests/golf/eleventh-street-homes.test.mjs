import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './three-register.mjs';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { eleventhStreetFit } from '../../public/golf/js/eleventh-street-homes.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { assertSameDrive } from './carried-drive.mjs';
const root = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(root.href, null, async (url) => new Response(readFileSync(new URL(url))));
const old = JSON.parse(readFileSync(new URL('course.json', root)));
const house = (id) => world.course.buildings.find((b) => b.id === id);
const homes = [838, 839, 837, 829, 806].map(house);

test('new 11th Street elevations preserve mapped doors, roof measurements and existing drives', () => {
  const photos = new Set();
  for (const b of homes) {
    const source = old.buildings.find((s) => s.id === b.id);
    for (const key of ['door', 'roofParts', 'poly', 'entryWalks', 'front']) assert.deepEqual(b[key], source[key]);
    if (source.driveway) assertSameDrive(b.driveway, source.driveway, b.id);
    for (const ref of b.fit.streetReference.views) photos.add(ref);
    assert.equal(b.style.source, 'seen');
    assert.equal(eleventhStreetFit(b), b);
    const moved = {
      ...source,
      poly: [
        [1, 2],
        [0, 0],
        [2, 0],
      ],
    };
    assert.equal(eleventhStreetFit(moved), moved);
  }
  assert.deepEqual([...photos].sort(), [2329, 2330, 2331, 2332, 2333, 2334, 2335, 2336]);
  assert.deepEqual(house(833).fit.streetReference.views, [2306, 2298]);
  assert.equal(house(839).fit.features.filter((f) => f.kind === 'dormer').length, 3);
  assert.ok(house(838).fit.features.some((f) => f.kind === 'porch' && f.stepRails));
  assert.ok(house(837).fit.features.some((f) => f.kind === 'garage-door' && f.openDepth > 4));
});

test('the new side drive clears the mature tree line and both levels of detail emit clean buffers', () => {
  const d = house(839).driveway;
  for (let i = 1; i < d.path.length; i++) {
    for (let j = 0; j <= 10; j++) {
      const t = j / 10;
      const [x, z] = d.path[i].map((a, k) => t * a + (1 - t) * d.path[i - 1][k]);
      const radius = (d.widths[i] * t + d.widths[i - 1] * (1 - t)) * 0.5;
      assert.equal(world.treesNear(x, z, radius + 0.3).length, 0);
    }
  }
  for (const b of homes)
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const result = buildBuilding(mesh, b, { ground: world.heightAt.bind(world), yardWorld: world, lod });
      assert.deepEqual(result.warnings, [], String(b.id));
      assert.ok(result.triangles > 0 && result.triangles <= (lod === 'far' ? 60 : 1500), b.id);
      for (const attr of [mesh.pos, mesh.nrm, mesh.col, mesh.uv]) assert.ok(attr.every(Number.isFinite));
    }
});
