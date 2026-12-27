// The railway's static meshes (train-track-view.js): few of them, thin strips and the plain far shape at their distances only.
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';

const THREE = await import('three');
const { TrackView } = await import('../../public/golf/js/train-track-view.js');
const { Mesh, Scene } = THREE;

const world = {
  course: { railway: [{ id: 1, pts: [[0, 0], [0, -2400]] }], roads: [] },
  heightAt: () => 5, surfaceAt: () => 0, bridgeAt: () => null,
};
const crossings = [{ x: 0, z: -300, heading: Math.PI / 2, width: 8, skew: Math.PI / 2, y: 5, panels: true }];

function built() {
  const scene = new Scene(), street = new THREE.Group(), material = new THREE.MeshLambertMaterial();
  street.name = 'street';
  street.add(new Mesh(new THREE.BufferGeometry(), material));
  scene.add(street);
  const view = new TrackView(scene, world, { crossings });
  for (let i = 0; !view.work(4); i++) assert.ok(i < 5000);
  return view;
}
/** The stretches a camera at (0, y, z) that looks north draws of each mesh: [first corner, corners]. */
function drawn(view, y, z) {
  const camera = new THREE.PerspectiveCamera(60, 1.7, .3, 9000), out = new Map();
  camera.position.set(0, y, z);
  camera.lookAt(0, y - 1, z - 50);
  camera.updateMatrixWorld();
  for (const mesh of view.fixed.children) {
    let list = [];
    const gl = { drawElements: (mode, count, type, offset) => { if (count) list.push([offset / mesh.geometry.index.array.BYTES_PER_ELEMENT, count]); } };
    const several = { multiDrawElementsWEBGL: (mode, counts, a, type, offsets, b, n) => { for (let i = 0; i < n; i++) list.push([offsets[i] / mesh.geometry.index.array.BYTES_PER_ELEMENT, counts[i]]); } };
    const renderer = { extensions: { has: () => true, get: () => several }, getContext: () => gl };
    mesh.onBeforeRender(renderer, null, camera);
    const { start, count } = mesh.geometry.drawRange;
    gl.drawElements(4, count, 0, start * mesh.geometry.index.array.BYTES_PER_ELEMENT);
    mesh.onAfterRender();
    out.set(mesh, list);
  }
  return out;
}

test('near the camera the whole bed is drawn, in the distance only what can be seen of it', () => {
  const view = built(), meshes = view.fixed.children;
  assert.ok(meshes.length <= 4, `${meshes.length} meshes for 2.4 km of track`);
  const near = [0, 0], far = [0, 0];
  let stretched = 0;
  for (const [mesh, list] of drawn(view, 7, 0)) {
    const { position } = mesh.geometry.attributes, index = mesh.geometry.index.array;
    for (const [from, count] of list) for (let k = from; k < from + count; k += 3) {
      const zs = [0, 1, 2].map(c => position.getZ(index[k + c])), xs = [0, 1, 2].map(c => position.getX(index[k + c]));
      const thin = Math.max(...xs) - Math.min(...xs) < .06, away = -Math.max(...zs), long = Math.max(...zs) - Math.min(...zs);
      if (away < 350) { near[+thin]++; assert.ok(long < 3.2, 'the full shape'); }
      if (away > 600) { far[+thin]++; stretched = Math.max(stretched, long); if (thin) assert.equal(mesh.name, 'train-rail-shine', 'no rail base'); }
      if (thin) assert.ok(away < 1200, 'no polished band either');
    }
  }
  assert.ok(near[0] > 400 && near[1] > 1000, `${near}`);
  assert.ok(far[0] > 200 && stretched > 11, `${far}, ${stretched}`);
  assert.ok(far[0] + far[1] < (near[0] + near[1]) * 1.2, 'five times the length for about the same');
});

test('no stretch of the bed is missing or drawn in both shapes', () => {
  const view = built(), covered = new Map();
  for (const [mesh, list] of drawn(view, 7, 0)) {
    if (mesh.name !== 'train-track-bed') continue;
    const { position } = mesh.geometry.attributes, index = mesh.geometry.index.array;
    for (const [from, count] of list) for (let k = from; k < from + count; k += 3) {
      const at = [0, 1, 2].map(c => [position.getX(index[k + c]), position.getZ(index[k + c])]);
      if (at.some(([x]) => x < 1.9 || x > 2.9)) continue; // the right shoulder
      for (let m = Math.ceil(-Math.max(...at.map(p => p[1]))); m < -Math.min(...at.map(p => p[1])); m++) covered.set(m, (covered.get(m) ?? 0) + 1);
    }
  }
  for (let m = 20; m < 2390; m++) assert.ok((covered.get(m) ?? 0) >= 1 && covered.get(m) <= 4, `${m} m: ${covered.get(m)}`);
  const twice = [...covered].filter(([m, n]) => m % 3 && n > 2);
  assert.deepEqual(twice, [], 'two triangles side by side everywhere');
});
