import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { readFile } from 'node:fs/promises';
import { aircraft, FLEET } from '../../public/golf/js/airshow-fleet.js';
import { bigShapes, canSimplify, FAR_SHAPE, farShapes } from '../../public/golf/js/far-shape.js';
import { farIndex } from '../../public/golf/js/mesh-collapse.js';

/** Stands in for the browser's worker: the same work, answered at once, over copies as a real message makes them. */
function fakeWorker() {
  const log = { asked: 0, ended: false }, worker = {
    postMessage(message) {
      log.asked++;
      const { mesh, options } = structuredClone(message);
      worker.onmessage({ data: Uint32Array.from(farIndex(mesh, options)) });
    },
    terminate() { log.ended = true; },
  };
  return { start: () => worker, log };
}

// A long smooth tube on posts: hundreds of small triangles that a few flat ones replace.
const tube = () => new THREE.CylinderGeometry(2, 2, 30, 48, 60);
const camera = (x) => { const c = new THREE.PerspectiveCamera(); c.position.set(x, 0, 0); c.updateMatrixWorld(true); return c; };
const drawn = (mesh, x) => { mesh.onBeforeRender(null, null, camera(x), mesh.geometry, mesh.material, null); return { ...mesh.geometry.drawRange }; };

test('a big still shape draws fewer triangles from afar, over the same place, and all of them near by', () => {
  const mesh = new THREE.Mesh(tube(), new THREE.MeshLambertMaterial()), near = mesh.geometry.index.count, vertices = mesh.geometry.attributes.position.count;
  mesh.updateMatrixWorld(true);
  let called = 0; mesh.onBeforeRender = () => { called++; };
  const { start, log } = fakeWorker();
  farShapes([mesh], start);
  assert.deepEqual(log, { asked: 1, ended: true }, 'one question per shape, and the worker goes when all are done');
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
  farShapes([box], fakeWorker().start);
  assert.equal(box.geometry.index.count, count);
  const alone = new THREE.Mesh(tube(), plain), whole = alone.geometry.index.count;
  farShapes([alone], () => null)();
  assert.equal(alone.geometry.index.count, whole, 'without workers everything keeps its full list');
});

test('the worker loads without the import map of the page', async () => {
  for (const file of ['far-shape-worker.js', 'mesh-collapse.js']) {
    const source = await readFile(new URL('../../public/golf/js/' + file, import.meta.url), 'utf8');
    for (const [, from] of source.matchAll(/^import .* from '([^']+)'/gm)) assert.equal(from, './mesh-collapse.js');
  }
});

test('an aircraft that changes its shape with distance is always drawn whole', () => {
  // The family plane stands in the town's scenery. A far list made while its middle level showed cut the near level to
  // the bare hull: no wings, tail, legs or propeller, on every aircraft of the type (they share their shapes).
  const plane = aircraft(FLEET.find((s) => s.id === 'sky'), true), town = new THREE.Group().add(plane.root);
  town.updateMatrixWorld(true);
  for (const x of [60, 8]) { drawn(plane.body, x); }
  for (const level of [1, 2]) {
    plane.detail(level);
    farShapes(bigShapes(town), fakeWorker().start);
    for (const x of [60, 8, 60, 400, 400, 8, 8]) {
      drawn(plane.body, x);
      const { drawRange, index } = plane.body.geometry;
      assert.ok(drawRange.start === 0 && drawRange.count >= index.count, `level ${plane.level} seen from ${x} m: ${drawRange.count} of ${index.count} corners`);
    }
  }
});
