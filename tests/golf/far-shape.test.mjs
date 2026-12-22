import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { canSimplify, FAR_SHAPE, farShapes } from '../../public/golf/js/far-shape.js';

// A long smooth tube on posts: hundreds of small triangles that a few flat ones replace.
const tube = () => new THREE.CylinderGeometry(2, 2, 30, 48, 60);
const camera = (x) => { const c = new THREE.PerspectiveCamera(); c.position.set(x, 0, 0); c.updateMatrixWorld(true); return c; };
const drawn = (mesh, x) => { mesh.onBeforeRender(null, null, camera(x), mesh.geometry, mesh.material, null); return { ...mesh.geometry.drawRange }; };

test('a big still shape draws fewer triangles from afar, over the same place, and all of them near by', () => {
  const mesh = new THREE.Mesh(tube(), new THREE.MeshLambertMaterial()), near = mesh.geometry.index.count, vertices = mesh.geometry.attributes.position.count;
  mesh.updateMatrixWorld(true);
  let called = 0; mesh.onBeforeRender = () => { called++; };
  const step = farShapes([mesh]);
  let steps = 1; while (!step(-1)) steps++;
  assert.ok(steps > 10, 'the work is cut into short steps');
  assert.equal(mesh.geometry.attributes.position.count, vertices, 'no new vertices');
  assert.deepEqual(drawn(mesh, 40), { start: 0, count: near });
  const far = drawn(mesh, FAR_SHAPE + 40);
  assert.equal(far.start, near);
  assert.ok(far.count < near / 4, `${far.count / 3} of ${near / 3} triangles`);
  assert.equal(called, 2, 'what the mesh did before each draw still happens');
  const ray = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(-1, 0, 0));
  for (let y = -14; y <= 14; y += 1.3) for (const z of [-1.5, 0, 1.5]) {
    ray.ray.origin.set(10, y, z);
    const hit = ray.intersectObject(mesh)[0];
    assert.ok(hit, `still solid at ${y}, ${z}`);
    assert.ok(Math.abs(hit.point.x - Math.sqrt(4 - z * z)) < 0.25);
  }
  assert.deepEqual(drawn(mesh, 40), { start: 0, count: near }, 'near again');
});

test('moving, see-through, shadow-casting and already sparse shapes are left alone', () => {
  const plain = new THREE.MeshLambertMaterial(), glass = new THREE.MeshLambertMaterial({ transparent: true });
  const caster = new THREE.Mesh(tube(), plain); caster.castShadow = true;
  assert.ok(canSimplify(new THREE.Mesh(tube(), plain)));
  assert.ok(!canSimplify(caster));
  assert.ok(!canSimplify(new THREE.Mesh(tube(), glass)));
  assert.ok(!canSimplify(new THREE.InstancedMesh(tube(), plain, 2)));
  const box = new THREE.Mesh(new THREE.BoxGeometry(9, 9, 9), plain), count = box.geometry.index.count;
  assert.equal(farShapes([box])(Infinity), true);
  assert.equal(box.geometry.index.count, count);
});
