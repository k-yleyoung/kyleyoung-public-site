import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { forgetGroup, releaseGeometry, releaseGroup, releaseTexture, restoreGraphics } from '../../public/golf/js/gpu-release.js';

// What three.js calls once a buffer or a texture is on the graphics card.
const upload = g => { for (const a of [...Object.values(g.attributes), g.index]) a?.onUploadCallback(); };

test('a texture gives its pixels up after the upload and gets them back after a lost context', () => {
  let made = 0;
  const pixels = () => (made++, new Uint8Array([1, 2, 3, 4])), t = new THREE.DataTexture(new Uint8Array([1, 2, 3, 4]), 1, 1);
  releaseTexture(t, pixels);
  assert.equal(t.image.data.length, 4, 'kept until it is uploaded');
  for (let round = 1; round < 3; round++) {
    t.onUpdate(t);
    assert.equal(t.image.data, null);
    assert.deepEqual([t.image.width, t.image.height], [1, 1]);
    const version = t.version;
    restoreGraphics();
    assert.ok(t.version > version, 'uploaded again, even if a frame has already uploaded it empty');
    assert.deepEqual([...t.image.data], [1, 2, 3, 4]);
    assert.equal(made, round);
  }
  t.onUpdate(t);
  t.dispose();
  restoreGraphics();
  assert.equal(made, 2, 'a disposed texture is not made again');
});

test('two textures made by one piece of work are made again by one call', () => {
  let made = 0;
  const work = () => (made++, { near: new Uint8Array(4).fill(1), far: new Uint8Array(4).fill(2) });
  const [near, far] = [1, 2].map(v => new THREE.DataTexture(new Uint8Array(4).fill(v), 1, 1));
  releaseTexture(near, work, w => w.near);
  releaseTexture(far, work, w => w.far);
  near.onUpdate(near); far.onUpdate(far);
  restoreGraphics();
  assert.equal(made, 1);
  assert.deepEqual([near.image.data[0], far.image.data[0]], [1, 2]);
  near.dispose(); far.dispose();
});

test('a mesh gives its arrays up except the named ones, and still draws all of itself', () => {
  const g = new THREE.BoxGeometry(1, 2, 3), corners = g.attributes.position.count, indices = g.index.count;
  releaseGeometry(g, ['position', 'index']);
  upload(g);
  assert.equal(g.attributes.position.array.length, corners * 3);
  assert.equal(g.index.array.length, indices);
  assert.equal(g.attributes.normal.array.length, 0);
  assert.equal(g.attributes.uv.array.length, 0);
  assert.equal(g.attributes.normal.count, corners);
});

test('what is written again every frame keeps its array', () => {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.setAttribute('aState', new THREE.InstancedBufferAttribute(new Uint8Array(40), 4).setUsage(THREE.DynamicDrawUsage));
  releaseGeometry(g);
  upload(g);
  assert.equal(g.attributes.aState.array.length, 40);
  assert.equal(g.attributes.normal.array.length, 0);
});

test('a group that was never drawn has lost nothing and is not built again', () => {
  let built = 0;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)), again = () => (built++, new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)));
  releaseGroup(mesh, again);
  restoreGraphics();
  assert.equal(built, 0);
  upload(mesh.geometry);
  restoreGraphics();
  assert.equal(built, 1);
  assert.equal(mesh.geometry.attributes.position.array.length, 72);
  forgetGroup(mesh);
});

test('a released group is built again, mesh by mesh, after a lost context', () => {
  const build = () => { const group = new THREE.Group(); for (const s of [1, 2]) group.add(new THREE.Mesh(new THREE.BoxGeometry(s, s, s))); return group; };
  const group = build(), meshes = [...group.children], reference = build();
  releaseGroup(group, build);
  meshes.forEach(m => upload(m.geometry));
  assert.ok(meshes.every(m => !m.geometry.attributes.position.array.length && !m.geometry.index.array.length));
  restoreGraphics();
  assert.deepEqual(group.children, meshes, 'the meshes themselves stay');
  meshes.forEach((m, i) => assert.deepEqual(m.geometry.attributes.position.array, reference.children[i].geometry.attributes.position.array));
  meshes.forEach(m => upload(m.geometry));
  assert.ok(meshes.every(m => !m.geometry.index.array.length), 'released again after the next upload');
  forgetGroup(group);
  const before = meshes[0].geometry;
  restoreGraphics();
  assert.equal(meshes[0].geometry, before);
});
