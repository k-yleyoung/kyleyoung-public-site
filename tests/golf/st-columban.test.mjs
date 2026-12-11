import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { isBlocked } from '../../public/golf/js/cartmodel.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { WEST_CHILLICOTHE } from '../../public/golf/js/west-area.js';
import { loadWorld } from '../../public/golf/js/world.js';
import './three-register.mjs';

const { buildBuilding, GeoBuffer, MAT } = await import('../../public/golf/js/houses.js');
const { buildStreetItems, planStreets } = await import('../../public/golf/js/streetkit.js');

const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async url => new Response(await readFile(new URL(url)));
const world = await loadWorld(root.href, null, disk, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE);
const nave = world.course.buildings.find(b => b.name === 'Saint Columban Catholic Church');
const towerPoint = [514.5, 1145.5];
const tower = world.buildingAt(...towerPoint);
const ground = world.terrainHeightAt.bind(world);

test('St. Columban keeps the surveyed nave and western belfry at close and skyline distance', () => {
  assert.equal(nave?.id, 913);
  assert.equal(tower?.id, 90010002);
  for (const lod of ['near', 'far']) {
    const bodyGeometry = new GeoBuffer();
    const steepleGeometry = new GeoBuffer();
    const body = buildBuilding(bodyGeometry, nave, { ground, lod });
    const steeple = buildBuilding(steepleGeometry, tower, { ground, lod });
    assert.deepEqual(body.warnings, []);
    assert.deepEqual(steeple.warnings, []);
    assert.equal(body.signs.length, 0, 'the actual brick front has no commercial-size sign');
    assert.ok(Math.abs(body.bounds[4] - 258.8) < 0.2, lod);
    assert.ok(Math.abs(steeple.bounds[4] - 274.3) < 0.2, lod);
    assert.ok(steepleGeometry.mat.includes(MAT.METALROOF));
    assert.ok(steepleGeometry.mat.includes(MAT.METAL), 'keep the cross in both silhouettes');
    if (lod === 'near') {
      assert.ok(bodyGeometry.mat.includes(MAT.GLASS));
      assert.ok(steepleGeometry.mat.includes(MAT.GLASS));
    } else assert.ok(body.triangles + steeple.triangles <= 120);
  }
});

test('the projecting tower blocks travel while its misclassified tree and the false back wall are gone', () => {
  assert.equal(world.surfaceAt(...towerPoint), SURFACE.BUILDING);
  assert.ok(isBlocked(world, ...towerPoint));
  assert.ok(Math.abs(world.roofHeightAt(...towerPoint) - 274.3) < 0.25);
  for (let i = 0; i < world.trees.length; i += 5) {
    assert.ok(world.trees[i] !== towerPoint[0] || world.trees[i + 1] !== towerPoint[1]);
  }
  assert.equal(world.buildingAt(559, 1159), null, 'the service court is outdoors');
  assert.notEqual(world.surfaceAt(559, 1159), SURFACE.BUILDING);
  assert.equal(world.buildingAt(547, 1159)?.id, nave.id, 'the west connector is enclosed');
});

test('the surveyed church walks have streamed concrete and keep the center garden open', () => {
  for (const p of [[522.5, 1156.3], [522.6, 1163.5], [510.6, 1145.5], [509.3, 1168.5]]) {
    assert.equal(world.streetSurfaceAt(...p), SURFACE.PATH, p.join(','));
  }
  assert.equal(world.streetSurfaceAt(522.5, 1159.5), SURFACE.ROUGH);
  const local = planStreets(world, (x, z) => x >= 505 && x <= 535 && z >= 1155 && z <= 1165 ? 'court' : null);
  const paving = local.get('court').filter(item => item.type === 'pavement');
  const buf = new GeoBuffer();
  buildStreetItems(buf, world, paving);
  assert.ok(paving.length >= 16);
  assert.ok(buf.triangles > 64);
  assert.ok(buf.mat.every(mat => mat === MAT.WALK_SLAB));
});
