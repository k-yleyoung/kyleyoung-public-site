import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { Frustum, Matrix4, PerspectiveCamera, Vector3, RepeatWrapping, LinearMipmapLinearFilter } from 'three';
import { QUALITY } from '../../public/golf/js/config.js';
import { makeBarkTexture, trunkGeometry } from '../../public/golf/js/veg-tree-models.js';
import { buildSpeciesTrees } from '../../public/golf/js/veg-trees.js';

test('bark furrows run along the stem, wrap at both seams and filter with distance', () => {
  const texture = makeBarkTexture();
  assert.equal(texture, makeBarkTexture());
  assert.equal(texture.wrapS, RepeatWrapping);
  assert.equal(texture.wrapT, RepeatWrapping);
  assert.equal(texture.minFilter, LinearMipmapLinearFilter);
  assert.ok(texture.generateMipmaps);
  const { width, height, data } = texture.image;
  assert.equal(data.byteLength, width * height * 4);
  assert.ok(data.byteLength <= 256 * 1024);
  let across = 0, along = 0, rise = 0, fall = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    across += Math.abs(data[i] - data[(y * width + (x+1) % width) * 4]);
    along += Math.abs(data[i] - data[(((y+1) % height) * width + x) * 4]);
    if (data[i+3] > 145) rise++;
    if (data[i+3] < 111) fall++;
  }
  assert.ok(across > 2 * along && along > 0);
  assert.ok(Math.min(rise, fall) > width * height * .1);
});

test('the trunk root flare has outward normals and continuous shading without extra triangles', () => {
  const g = trunkGeometry();
  const { position, normal, uv } = g.attributes;
  assert.equal(g.index.count / 3, 100);
  const n = new Vector3(), p = new Vector3();
  for (let i = 0; i < position.count; i++) {
    n.fromBufferAttribute(normal, i);
    p.fromBufferAttribute(position, i);
    assert.ok(Math.abs(n.length() - 1) < 1e-5);
    assert.ok(p.x * n.x + p.z * n.z > 0);
    if (uv.getX(i) === 1) {
      assert.deepEqual(n, new Vector3().fromBufferAttribute(normal, i - 10));
      assert.deepEqual(p, new Vector3().fromBufferAttribute(position, i - 10));
    }
  }
  g.dispose();
});

function treeRings() {
  const trees = [];
  // The second and fourth rings sit within the two LOD crossfades.
  for (const radius of [53,76,126,218,420]) for (let deg = 0; deg < 360; deg += 4) {
    const theta = deg * Math.PI / 180;
    trees.push(radius * Math.sin(theta), -radius * Math.cos(theta), 12, 3, 0);
  }
  return { course: {}, bounds: { minX:-512, minZ:-512, maxX:512, maxZ:512 },
    trees: Float32Array.from(trees), heightAt: () => 0 };
}

const key = (x, z) => x + ',' + z;
function submitted(model) {
  const lods = { near: new Set(), mid: new Set(), trunk: new Set(), far: new Set() };
  for (const mesh of model.group.children) {
    const set = lods[mesh.userData.treeLod];
    if (!set || !mesh.visible) continue;
    const m = mesh.instanceMatrix.array;
    for (let k = 0; k < mesh.count; k++) set.add(key(m[16*k+12],m[16*k+14]));
  }
  return lods;
}

test('continuous pans cull behind the camera while retaining every visible LOD through turns, zooms and movement', t => {
  const world = treeRings();
  const model = buildSpeciesTrees(world, QUALITY.high, null);
  t.after(() => model.dispose());
  const far = model.group.children.find(m => m.userData.treeLod === 'far');
  const camera = new PerspectiveCamera(57, 16/9, .1, 2000);
  const frustum = new Frustum(), matrix = new Matrix4(), point = new Vector3();
  const verify = () => {
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const sets = submitted(model);
    for (let i = 0; i < world.trees.length; i += 5) {
      const x = world.trees[i], z = world.trees[i+1];
      if (!frustum.containsPoint(point.set(x, 6, z)) && !frustum.containsPoint(point.set(x, 12, z))) continue;
      const dist = Math.hypot(x - camera.position.x, z - camera.position.z);
      for (const [lod, set] of Object.entries(sets)) {
        const { x: start, y: end, z: out, w: cutoff } = model.materials[lod].uniforms.uLodBand.value;
        if ((end > start && dist <= start) || (cutoff > out && dist >= cutoff)) continue;
        assert.ok(set.has(key(x,z)), 'missing ' + [lod,x,z].join(' '));
      }
    }
  };
  for (let k = 0; k <= 180; k++) {
    camera.position.set(10 * Math.sin(k/17), 3, 9 * Math.cos(k/19));
    camera.rotation.y = k * Math.PI / 90;
    model.update(camera, k / 60);
    verify();
    assert.ok(far.count < 108, 'the far rings stay below 60% residency throughout a full turn');
  }
  assert.ok(far.instanceMatrix.version < 35, 'resident margins cover several frames between uploads');
  const wide = far.count;
  for (let k = 1; k <= 6; k++) model.update(camera, 3 + k / 60);
  assert.ok(far.count < wide, 'settled camera reclaims the larger turning margin');
  camera.fov = 96;
  camera.updateProjectionMatrix();
  model.update(camera, 4);
  verify();
  camera.position.set(0, 300, 0);
  camera.lookAt(0, 0, 0);
  model.update(camera, 5);
  verify();
  // A hide and a turn together require one upload at the new orientation.
  const version = far.instanceMatrix.version;
  model.hideTree(0);
  camera.position.set(0, 2, 0);
  camera.lookAt(0, 2, -50);
  model.update(camera, 6);
  assert.equal(far.instanceMatrix.version, version + 1);
  assert.ok(!submitted(model).near.has(key(0,-53)));
  model.showTree(0);
  model.update(camera, 6.1);
  verify();
});

test('the forest keeps room for the trees in view, not for the whole town, and loses none when it grows', t => {
  const trees = [];
  for (let x = -4000; x < 4000; x += 32) for (let z = -4000; z < 4000; z += 40) trees.push(x + 3, z + 5, 11, 3, 0);
  const world = { course: {}, bounds: { minX: -4096, minZ: -4096, maxX: 4096, maxZ: 4096 }, trees: Float32Array.from(trees), heightAt: () => 0 };
  const model = buildSpeciesTrees(world, QUALITY.high, null);
  t.after(() => model.dispose());
  const camera = new PerspectiveCamera(60, 16 / 9, .1, 4000);
  const seen = new Set();
  for (let k = 0; k < 24; k++) {
    camera.position.set(k * 40 - 400, 2, k * 25);
    camera.rotation.y = k;
    camera.updateMatrixWorld(true);
    model.update(camera, k);
    const { x, z } = camera.position, lods = submitted(model);
    const frustum = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (let i = 0; i < trees.length; i += 5) {
      const d = Math.hypot(trees[i] - x, trees[i + 1] - z);
      if (d > QUALITY.high.treeDistance || !frustum.containsPoint(new Vector3(trees[i], 6, trees[i + 1]))) continue;
      const at = key(trees[i], trees[i + 1]);
      assert.ok(lods.near.has(at) || lods.mid.has(at) || lods.far.has(at), `${at} missing in view ${k}`);
      seen.add(at);
    }
    for (const mesh of model.group.children) if (mesh.userData.treeLod) {
      const { aTree, aBark } = mesh.geometry.attributes;
      assert.equal(aTree.count, mesh.instanceMatrix.count);
      for (let i = 0; i < mesh.count; i++) assert.ok(aTree.getY(i) > 1 && aBark.getX(i) > 0 && mesh.instanceColor.getY(i) > 0, 'every tree has its height, bark and colour');
    }
  }
  assert.ok(seen.size > 1000, `${seen.size} trees seen`);
  const far = model.group.children.find(m => m.userData.treeLod === 'far');
  assert.ok(far.instanceMatrix.count >= 512, 'it did grow');
  assert.ok(far.instanceMatrix.count < trees.length / 5 / 4, `room for ${far.instanceMatrix.count} of ${trees.length / 5}`);
});
