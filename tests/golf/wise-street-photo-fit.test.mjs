import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { loadWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async url => new Response(await readFile(new URL(url.slice(3), data)));
const world = await loadWorld('/d/', null, fromMap, GREEN_HILLS, DOWNTOWN);

test('Wise Street preserves the drivable centerline and loads the surveyed houses and paths', () => {
  const road = world.course.roads.find(road => road.name === 'Wise Street' && road.pts[0][0] === 586.5);
  // Its east end lies further north on the aerial (street-lines.js); the houses' stretch is where the photos have it.
  assert.deepEqual(road.pts[0], [586.5, 2062.6]);
  assert.ok(Math.abs(road.pts.at(-1)[0] - 671.9) < .01 && Math.abs(road.pts.at(-1)[1] - 2062.2) < 1);
  assert.equal(road.width, 5.8);
  assert.equal(road.surface, 'concrete');
  assert.equal(world.surfaceAt(630, 2062.28), SURFACE.ROAD);
  assert.equal(world.streetSurfaceAt(638, 2056.6), SURFACE.PATH);

  const bungalow = world.course.buildings.find(building => building.id === 68430691);
  const canopy = world.course.buildings.find(building => building.id === 545492974);
  assert.equal(bungalow.roof, 'hip');
  assert.equal(canopy.kind, 'carport');
  assert.equal(world.surfaceAt(651.4, 2081.7), SURFACE.PATH);
  assert.ok(!worldEnv(world).blocked(651.4, 2081.7, .35));
  for (const building of [bungalow, canopy]) {
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const fit = buildBuilding(mesh, building, { lod, ground: world.terrainHeightAt.bind(world) });
      assert.deepEqual(fit.warnings, [], `${building.id} ${lod}`);
      assert.ok(fit.triangles > 0 && mesh.pos.every(Number.isFinite));
    }
  }
});

test('the local sign, fence and utility spans render clear of the pavement', () => {
  const items = planStreets(world, () => 'wise').get('wise').filter(item => item.type === 'wise-street-fixture');
  assert.equal(items.filter(item => item.kind === 'fence').length, 2);
  const poles = items.filter(item => item.kind === 'pole');
  assert.equal(poles.length, 4);
  for (const { x, z } of poles) assert.equal(world.surfaceAt(x, z), SURFACE.ROUGH);
  const geometry = new GeoBuffer();
  const signs = buildStreetItems(geometry, world, items);
  assert.deepEqual([...new Set(signs.map(sign => sign.text))], ['W WISE ST', 'MARTIN ST', 'NO PARKING']);
  assert.ok(geometry.mat.includes(MAT.WOOD) && geometry.mat.includes(MAT.METAL));
  const wires = new GeoBuffer();
  buildStreetItems(wires, world, items.filter(item => item.kind === 'wires'));
  assert.ok(wires.triangles > 0);
  for (let i = 0; i < wires.pos.length; i += 3) {
    const [x, y, z] = wires.pos.slice(i, i + 3);
    assert.ok(Number.isFinite(y) && y > world.terrainHeightAt(x, z) + 5.3);
  }
  for (let i = 0; i < world.trees.length; i += 5) {
    assert.ok(world.trees[i] !== 634.5 || world.trees[i + 1] !== 2054.5);
  }
});
