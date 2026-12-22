import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { QUALITY } from '../../public/golf/js/config.js';
import { World } from '../../public/golf/js/world.js';
import { makeCourse, makeWorld } from './helpers.mjs';

const { createGround } = await import('../../public/golf/js/tiles.js');
const { normalTexture } = await import('../../public/golf/js/terrain.js');
const { buildRoads } = await import('../../public/golf/js/roads.js');
const { viewHeight } = await import('../../public/golf/js/worldview.js');

test('ground streaming holds a coarse tile when its detailed chunks cannot all be built', () => {
  const ground = createGround(makeWorld(), {}, QUALITY.high, { dataUrl: '/golf/data2/' });
  const tile = ground.tileAt(0, 0);
  const assertCoarse = () => {
    assert.equal(tile.far.visible, true);
    assert.ok(tile.chunks.every(chunk => chunk.meshes.every(mesh => !mesh?.visible)));
  };
  try {
    ground.update(0, 0);
    assert.ok(ground.build(-Infinity) > 0, 'an expired budget leaves all work queued');
    assert.ok(tile.chunks.every(chunk => chunk.meshes.every(mesh => mesh === null)));
    assertCoarse();

    ground.update(0, 0, 0, 1);
    assert.equal(ground.build(Infinity), 0);
    ground.update(0, 0, 0, 1);
    assert.ok(tile.chunks.some(chunk => chunk.meshes.some(Boolean)));
    assertCoarse();

    ground.update(0, 0);
    assert.equal(ground.build(Infinity), 0);
    ground.update(0, 0);
    assert.equal(tile.far.visible, false);
    assert.ok(tile.chunks.every(chunk => chunk.meshes.filter(mesh => mesh?.visible).length === 1));

    ground.update(10000, 10000);
    assert.equal(tile.far.visible, false);
    assert.ok(tile.chunks.every(chunk => chunk.meshes.every(mesh => !mesh?.visible)));
  } finally {
    ground.dispose();
  }
});

test('ground detail follows the true distance, so a view from the air uses coarser grids', () => {
  const triangles = up => {
    const ground = createGround(makeWorld(), {}, QUALITY.high, { dataUrl: '/golf/data2/' });
    try {
      for (let i = 0; i < 2; i++) { ground.update(0, 0, 0, Infinity, up); ground.build(Infinity); }
      ground.update(0, 0, 0, Infinity, up);
      let sum = 0;
      ground.group.traverse(o => { if (o.isMesh && o.visible) sum += (o.geometry.index?.count ?? 0) / 3; });
      return sum;
    } finally { ground.dispose(); }
  };
  assert.equal(viewHeight(104, 100), 0, 'a chase camera or a balcony keeps street detail');
  assert.equal(viewHeight(262, 100), 150);
  const street = triangles(0), air = triangles(200);
  assert.ok(air > 0 && air < street * .5, `${air} of ${street} triangles from 200 m up`);
});

test('the terrain texture samples the ground under a road deck', () => {
  const { course, heights, surface } = makeCourse({ height: x => 10 + 0.03 * x });
  const ground = new World(course, heights, surface, new Float32Array(0));
  const underBridge = new World({
    ...course,
    drivableBridges: [{ road: 51, a: [0, -10], b: [0, 10], half: 4, deck: [[0, 15], [1, 17]] }],
  }, heights, surface, new Float32Array(0));
  const normalMap = normalTexture(ground, 2, -2, 5, 5, 1);
  const bridgeNormalMap = normalTexture(underBridge, 2, -2, 5, 5, 1);
  try {
    assert.equal(underBridge.roadHeightAt(3, 0, 51), 16);
    assert.equal(underBridge.roadHeightAt(3, 0, 52), ground.heightAt(3, 0));
    assert.ok(underBridge.normalAt(4, 0)[1] < 0.4, 'the span changes travel normals at the deck edge');
    assert.deepEqual(bridgeNormalMap.image.data, normalMap.image.data);
    const expected = ground.normalAt(4, 0, 0.6).map(n => Math.round((n * 0.5 + 0.5) * 255));
    assert.deepEqual(bridgeNormalMap.image.data.slice(48, 52), Uint8Array.of(...expected, 255));
  } finally {
    normalMap.dispose();
    bridgeNormalMap.dispose();
  }
});

test('only ground tiles reaching the scenic blend band reserve a sampler for it', () => {
  const world = makeWorld();
  world.course.tiles = { size: 100, x0: -200, z0: -200, cols: 4, rows: 4, px: 0, path: null };
  const tex = { scenic: { photo: {}, bounds: world.course.bounds } };
  const ground = createGround(world, tex, QUALITY.high, { dataUrl: '/golf/data2/' });
  try {
    const interior = ground.tileAt(-25, 25).material.defines;
    const edge = ground.tileAt(-199, 25).material.defines;
    assert.equal(interior.SCENIC_PHOTO, undefined);
    assert.equal(edge.SCENIC_PHOTO, 1);
    assert.equal(ground.group.getObjectByName('distant landscape').material.defines.SCENIC_PHOTO, 1);
  } finally {
    ground.dispose();
  }
});

test('one live weather uniform reaches road cells, streamed ground and the distant landscape', () => {
  const world = makeWorld();
  const weatherUniforms = { uWetness: { value: 0 }, uCloud: { value: 0 } };
  const tex = { weatherUniforms };
  const roads = buildRoads(world, tex);
  const ground = createGround(world, tex, QUALITY.medium, { dataUrl: '/golf/data2/' });
  try {
    weatherUniforms.uWetness.value = 0.71;
    weatherUniforms.uCloud.value = 0.89;
    const materials = [roads.material, ground.group.getObjectByName('distant landscape').material,
      ...ground.tiles.map(tile => tile.material)];
    for (const { uniforms } of materials) {
      assert.equal(uniforms.uWetness, weatherUniforms.uWetness);
      assert.equal(uniforms.uCloud, weatherUniforms.uCloud);
      assert.equal(uniforms.uWetness.value, 0.71);
    }
  } finally {
    roads.dispose();
    ground.dispose();
  }
});
