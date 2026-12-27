import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GeoBuffer, buildBuilding, MAT } from '../../public/golf/js/houses.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { fitThompsonHomes } from '../../public/golf/js/thompson-photo-homes.js';
import { assertSameDrive } from './carried-drive.mjs';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const house = id => world.course.buildings.find(b => b.id === id);
const source = JSON.parse(await readFile(new URL('course.json', data)));
const ground = (x, z) => world.heightAt(x, z);

test('the Thompson and Arcadia photo fits keep the original lots, measured roof data and paved approaches', () => {
  for (const [id, views] of [[228, [3234]], [242, [3289]], [245, [3287, 3288]]]) {
    const b = house(id);
    const before = source.buildings.find(v => v.id === id);
    assert.deepEqual(b.fit.streetReference.views, views);
    if (before.driveway) assertSameDrive(b.driveway, before.driveway, `${id} driveway`);
    else assert.equal(b.driveway, undefined);
    for (const key of ['poly', 'front', 'door', 'entryWalk', 'roofParts'])
      assert.deepEqual(b[key], before[key], id + ' ' + key);
    const stale = { ...before, poly: [[100, 200], ...before.poly.slice(1)] };
    const course = { buildings: [b, stale] };
    fitThompsonHomes(course);
    assert.equal(course.buildings[0], b);
    assert.equal(course.buildings[1], stale);
  }
});

test('the raised bay is walled to its taller eave, and the porch, hip and openings fit their walls', () => {
  for (const id of [228, 242, 245]) {
    const b = house(id);
    const buf = new GeoBuffer();
    const near = buildBuilding(buf, b, { ground, yardWorld: world });
    const far = buildBuilding(new GeoBuffer(), b, { ground, lod: 'far', yardWorld: world });
    assert.deepEqual(near.warnings, []);
    assert.deepEqual(far.warnings, []);
    assert.ok(near.triangles <= 1550 && far.triangles <= 60);
    assert.ok(buf.mat.includes(MAT.GLASS) && buf.pos.every(Number.isFinite));
    if (id === 242) {
      const fronts = near.faces.front.walls;
      assert.ok(fronts.some(w => w.u0 < .56 && w.u1 > .8 && w.top > 3.55));
      assert.ok(fronts.some(w => w.u1 > .95 && w.top < 2.9));
    }
  }
  assert.equal(house(228).fit.features.find(f => f.kind === 'porch').columns, 4);
  assert.equal(house(245).fit.parts[0].type, 'hip');
});

test('the white panel fence stays on the lawn clear of trunks, roads and paved walks', () => {
  const fence = house(242).fit.features.filter(f => f.kind === 'board-fence');
  assert.equal(fence.length, 7);
  for (const [i, piece] of fence.entries()) {
    const [[x, z], [a, b]] = piece.path;
    if (i) assert.deepEqual(piece.path[0], fence[i - 1].path[1]);
    for (const f of [.1, .5, .95]) {
      const px = x + f * (a - x), pz = z + f * (b - z);
      assert.ok(![SURFACE.ROAD, SURFACE.PATH].includes(world.streetSurfaceAt(px, pz)));
      assert.equal(world.treesNear(px, pz, .4).length, 0);
      assert.equal(world.buildingAt(px, pz), null);
    }
  }
});
