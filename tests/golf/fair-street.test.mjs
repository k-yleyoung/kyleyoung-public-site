import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { fitFairStreet } from '../../public/golf/js/fair-street.js';
import { GeoBuffer, buildBuilding, MAT } from '../../public/golf/js/houses.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { SURFACE } from '../../public/golf/js/config.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const house = id => world.course.buildings.find(b => b.id === id);
const ground = (x, z) => world.heightAt(x, z);
const lots = [[72408345, 3482], [219, 3490], [73901461, 3495], [192, 3480], [203, 3481],
  [210, 3486], [224, 3488], [236, 3494], [249, 3493], [258, 3497], [266, 3498], [270, 3499],
  [102, 3553], [93, 3558], [81, 3559], [71, 3566], [59, 3569], [48, 3572]];

test('Fair Street uses the referenced lots, preserves the underlying survey and skips stale or repeated fits', async () => {
  const source = JSON.parse(await readFile(new URL('course.json', data))).buildings;
  for (const [id, view] of lots) {
    const b = house(id);
    const { camera: [x, z], views } = b.fit.streetReference;
    assert.ok(views.includes(view));
    assert.ok(b.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39));
    const old = source.find(v => v.id === id);
    if (old) {
      for (const key of ['poly', 'front', 'roofParts']) assert.deepEqual(b[key], old[key], id + ' ' + key);
      if (old.style?.source === 'seen') assert.deepEqual(b.door, old.door);
      if (old.driveway) assert.deepEqual(b.driveway.path.at(-1), old.driveway.path.at(-1));
    }
    const moved = { ...b, fit: {}, poly: [[100, 200], ...b.poly.slice(1)] };
    const course = { buildings: [b, moved] };
    fitFairStreet(course);
    assert.equal(course.buildings[0], b);
    assert.equal(course.buildings[1], moved);
  }
});

test('the carriage door, paired undercroft bays, open garages and porch details fit their walls and budgets', () => {
  for (const [id] of lots) {
    const b = house(id), mesh = new GeoBuffer();
    const near = buildBuilding(mesh, b, { ground, yardWorld: world });
    const far = buildBuilding(new GeoBuffer(), b, { ground, yardWorld: world, lod: 'far' });
    assert.deepEqual(near.warnings, [], String(id));
    assert.deepEqual(far.warnings, [], String(id));
    assert.ok(near.triangles <= 1500 && far.triangles <= 60, String(id));
    assert.ok(mesh.mat.includes(MAT.GLASS));
    for (const key of ['pos', 'nrm', 'uv', 'col']) assert.ok(mesh[key].every(Number.isFinite));
  }
  const bays = id => house(id).fit.features.filter(f => f.kind === 'garage-door');
  assert.ok(bays(72408345)[0].w > 5);
  assert.equal(bays(73901461).filter(f => f.windows).length, 2);
  assert.equal(bays(210).filter(f => f.sill + f.h < house(210).fit.floor).length, 2);
  for (const id of [219, 266]) assert.equal(bays(id).filter(f => f.openDepth > 2 && f.wallAt).length, 1);
});

test('Fair Street drives and walks clear trunks, turn outside the garage corners and leave entrances accessible', () => {
  for (const [id] of lots) {
    const b = house(id);
    assert.equal(world.buildingAt(...b.door.slice(0, 2)), null, String(id));
    assert.equal(world.treesNear(b.door[0], b.door[1], .5).length, 0);
    const strips = buildingPavements(b);
    assert.ok(strips.some(([type]) => type === 'driveway'));
    for (const [, spec, width] of strips) {
      const stations = pavementStations(spec, width);
      assert.ok(stations.length > 2, String(id));
      for (const { x, z, width, along } of stations) {
        assert.equal(world.treesNear(x, z, width / 2 + .1).length, 0, String(id));
        if (along >= stations.at(-1).along - 1) continue;
        assert.equal(world.buildingAt(x, z), null, String(id));
        assert.ok([SURFACE.ROAD, SURFACE.PATH].includes(world.streetSurfaceAt(x, z)), String(id));
      }
    }
  }
  assert.equal(house(102).entryWalks.length, 2);
  const walls = house(210).fit.features.filter(f => f.kind === 'site-wall');
  assert.equal(walls.length, 6);
  for (const wall of walls) for (const [x, z] of wall.poly)
    assert.equal(world.streetSurfaceAt(x, z), SURFACE.ROUGH);
  for (const id of [72408345, 73901461, 219])
    assert.equal(world.streetSurfaceAt(...house(id).driveway.path[0]), SURFACE.ROAD);
});
