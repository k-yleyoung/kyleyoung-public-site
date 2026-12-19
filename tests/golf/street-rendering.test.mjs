import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { ShadowInstances } from '../../public/golf/js/sunlight.js';
import { launchLevels } from '../../public/golf/js/launch-lod.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { neighborhoodGround } from '../../public/golf/js/lawn-profiles.js';
import { prepareGroundPrograms } from '../../public/golf/js/tiles.js';

function volume(x, width) {
  const camera = new THREE.OrthographicCamera(-width, width, width, -width, .1, 30);
  camera.position.set(x, 0, 15);
  camera.updateMatrixWorld();
  return new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
}

test('shadow batches follow world transforms and retain objects crossing a light plane', () => {
  const batch = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), undefined, 4);
  const parent = new THREE.Group();
  parent.position.x = 50;
  parent.rotateY(Math.PI / 2);
  parent.add(batch);
  parent.updateMatrixWorld();
  const m = new THREE.Matrix4();
  batch.setMatrixAt(0, m.makeTranslation(0, 0, 100));
  batch.setMatrixAt(1, m.makeTranslation(0, 0, 2));
  batch.setMatrixAt(2, m.makeScale(4, 4, 4).setPosition(0, 0, -6));
  batch.setMatrixAt(3, m.makeTranslation(0, 0, 12));
  const original = batch.instanceMatrix.array.slice();
  const caster = new ShadowInstances();
  assert.equal(caster.select(batch, volume(50, 5)), 2);
  assert.equal(caster.data[12], 52);
  assert.equal(caster.data[28], 44);
  assert.equal(caster.select(batch, volume(50, 20)), 3);
  assert.equal(caster.data[44], 62);
  assert.equal(caster.select(batch, volume(0, 5)), 0);
  assert.deepEqual(batch.instanceMatrix.array, original, 'the main camera still owns the full batch');
});

test('a sparse crowd can grow beyond the canopy cap without leaking dead instances', () => {
  const batch = new THREE.InstancedMesh(new THREE.BoxGeometry(), undefined, 512);
  for (let i = 0; i < 512; i++) batch.setMatrixAt(i, new THREE.Matrix4().makeTranslation(i % 2 ? 0 : 30, 0, 0));
  const caster = new ShadowInstances(), view = volume(0, 5);
  assert.equal(caster.select(batch, view), 256);
  const data = caster.data;
  assert.equal(caster.select(batch, view, 160), 160);
  batch.count = 3;
  assert.equal(caster.select(batch, view), 1);
  batch.setMatrixAt(1, new THREE.Matrix4().makeTranslation(5.94, 0, 0));
  assert.equal(caster.select(batch, view), 0);
  assert.equal(caster.select(batch, view, 160, .15), 1, 'include swaying leaves');
  assert.equal(caster.data, data);
});

test('the launch pad batches its distant silhouette, retains near detail and follows the launch', () => {
  const model = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 10), new THREE.MeshStandardMaterial({ color: 0xf2f1e7 }));
  const fin = new THREE.Mesh(new THREE.BoxGeometry(.05, .28, .45).toNonIndexed());
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(.1, .15, .2));
  body.position.y = 5;
  fin.position.set(0, 4, 1.5);
  model.add(body, fin, nozzle);
  model.scale.setScalar(6);
  const rocket = launchLevels(model);
  assert.ok(rocket.isLOD);
  const [near, far] = rocket.levels.map(l => l.object);
  assert.equal(near, model);
  assert.equal(near.children.length, 3);
  assert.equal(far.geometry.index.count, body.geometry.index.count + fin.geometry.attributes.position.count);
  assert.equal(far.geometry.attributes.color.count, far.geometry.attributes.position.count);
  assert.equal(new THREE.Box3().setFromObject(far).max.y, 60);
  const camera = new THREE.PerspectiveCamera();
  function see(z, zoom = 1) {
    camera.position.z = z;
    camera.zoom = zoom;
    camera.updateMatrixWorld();
    rocket.updateMatrixWorld();
    rocket.update(camera);
    assert.notEqual(near.visible, far.visible);
    return near.visible;
  }
  assert.ok(see(10));
  assert.ok(!see(500));
  assert.ok(!see(360), 'do not oscillate around the detail threshold');
  assert.ok(see(310));
  assert.ok(see(500, 3));
  rocket.position.z = 495;
  assert.ok(see(500));
});

test('the street underlay bridges raster edges without covering paths, water or playing surfaces', () => {
  const world = {
    course: { buildings: [{ kind: 'house', poly: [[0,0], [10,0], [10,5], [0,5]] }] },
    surfaceAt(x) { return [SURFACE.ROAD, SURFACE.ROUGH, SURFACE.PATH, SURFACE.WATER, SURFACE.GREEN][x]; },
  };
  const sample = neighborhoodGround(world, { roadUnderlay: true });
  const data = new Uint8Array(10);
  for (let i = 0; i < 5; i++) sample(i, -5, data, i * 2);
  assert.deepEqual([...data], [255,0,255,0,0,0,0,0,0,0]);
  assert.equal(world.surfaceAt(0), SURFACE.ROAD);
});

test('spawn links each resident terrain program once using the actual first frame', () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  const tile = (mode, defines) => {
    const material = new THREE.ShaderMaterial({ defines });
    const far = new THREE.Mesh(new THREE.BufferGeometry(), material);
    scene.add(far);
    return { mode, material, far };
  };
  const landing = tile('chunks', { TILED: 1 });
  const same = tile('far', { TILED: 1 });
  const pool = tile('far', { TILED: 1, BASIN_CUTOUT: 1 });
  const hidden = tile('hidden', { TILED: 1, GOLF_SURVEY: 1 });
  const tiles = [landing, same, pool, hidden];
  let completed = 0, warmed = 0;
  const handler = scene.onAfterRender = function() { assert.equal(this, scene); completed++; };
  const renderer = {
    compile(batch, view, world) {
      assert.equal(view, camera);
      assert.equal(world, scene);
      assert.equal(scene.onAfterRender, handler);
      assert.deepEqual(batch.children.map(m => m.material), [landing.material, pool.material]);
      warmed++;
    },
  };
  prepareGroundPrograms(scene, tiles);
  assert.equal(warmed, 0);
  scene.onAfterRender(renderer, scene, camera);
  scene.onAfterRender(renderer, scene, camera);
  assert.equal(completed, 2);
  assert.equal(warmed, 1);
  assert.ok(tiles.every(t => t.far.parent === scene));
});
