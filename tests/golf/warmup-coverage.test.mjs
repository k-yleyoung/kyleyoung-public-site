import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import * as THREE from 'three';
import { People } from '../../public/golf/js/people.js';
import { RoomPrograms } from '../../public/golf/js/interior-warmup.js';
import { nearby, warmPrograms } from '../../public/golf/js/program-warmup.js';

const place = { x: 0, z: 0, radius: 100 };

// Count submissions, independent of driver timing. Only these shader inputs vary in the fixtures.
function variant(mesh) {
  const { normal, color, tangent } = mesh.geometry.attributes;
  return [mesh.material.id, !!mesh.instanceColor, !!normal, color?.itemSize === 4, !!tangent].join();
}

function recorder() {
  const visits = [];
  let target = null;
  return {
    visits, info: { programs: [] }, properties: { get: () => ({}) },
    getRenderTarget: () => target, setRenderTarget(t) { target = t; },
    compile(root, camera, stage) {
      const materials = new Set();
      let lamps = 0;
      stage.traverseVisible(o => { if (o.isPointLight && o.layers.test(camera.layers)) lamps++; });
      root.traverse(o => {
        if (!o.material) return;
        materials.add(o.material);
        visits.push({ mesh: o, lamps, target });
      });
      return materials;
    },
  };
}

test('the first view covers the still-hidden body and hair materials requested by city.js', t => {
  const people = new People(1), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
  t.after(() => people.dispose());
  people.enableDetail();
  scene.add(people.group);
  const needed = [people.parts.torso, people.group.children.find(o => o.material === people.cardMaterial)];
  assert.ok(needed[1] && needed[0].material !== needed[1].material);
  const missing = objects => {
    const covered = new Set(objects.map(variant));
    return needed.filter(o => !covered.has(variant(o))).length;
  };
  // The previous selection visited only visible objects, even inside the requested group.
  const before = [];
  scene.traverseVisible(o => { if (o.material) before.push(o); });
  const renderer = recorder(), objects = nearby(scene, place, [people.group]);
  assert.equal(warmPrograms(renderer, scene, camera, { objects, offscreen: true }).done, true);
  const after = renderer.visits.map(v => v.mesh);
  assert.deepEqual([missing(before), missing(after)], [2, 0]);
  assert.deepEqual(new Set(after.map(variant)), new Set(people.group.children.map(variant)));
  assert.equal(new Set(after.map(variant)).size, after.length, 'one representative per variant');
  assert.ok(renderer.visits.every(v => v.target?.isWebGLRenderTarget));
  assert.ok(needed.every(o => !o.visible && o.count === 0 && o.parent === people.group));
  assert.equal(renderer.getRenderTarget(), null);
});

function empty(material = new THREE.MeshLambertMaterial({ vertexColors: true })) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, 1);
  mesh.visible = false;
  mesh.count = 0;
  return mesh;
}

test('only requested empty batches can bypass their own visibility, with normal range and parent checks', () => {
  const scene = new THREE.Scene(), group = new THREE.Group(), hidden = new THREE.Group();
  const ready = empty(), far = empty(ready.material), occupied = empty(), outside = empty(), detached = empty(), plain = new THREE.Mesh();
  occupied.count = 1;
  far.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -800), 1);
  plain.visible = hidden.visible = false;
  hidden.add(empty());
  group.add(far, ready, occupied, hidden, plain);
  scene.add(group, outside);
  assert.deepEqual(nearby(scene, place), []);
  assert.deepEqual(nearby(scene, place, [null, group, ready, detached]), [ready]);
  assert.deepEqual(nearby(scene, { ...place, yaw: 0 }, [far]), [far]);
  assert.equal(ready.visible, false);
});

test('morph targets, material arrays and meshes with children retain their own submissions', () => {
  const scene = new THREE.Scene(), group = new THREE.Group(), plain = empty(), material = plain.material;
  const morph = empty(material), parent = empty(material), materials = [material, material.clone()];
  morph.geometry.morphAttributes.position = [morph.geometry.attributes.position.clone()];
  parent.add(new THREE.Mesh());
  group.add(plain, empty(material), morph, parent, empty(materials), empty(materials));
  scene.add(group);
  assert.deepEqual(nearby(scene, place, [group]), [plain, morph, parent, ...group.children.slice(4)]);
});

test('room warmup removes duplicate part compiles but keeps every variant under both lamp counts', () => {
  const group = new THREE.Group(), body = new THREE.MeshLambertMaterial({ vertexColors: true, normalMap: new THREE.Texture() });
  for (let i = 0; i < 2; i++) {
    const coloured = empty(body), bare = empty(body), fade = empty(body), tangent = empty(body);
    coloured.setColorAt(0, new THREE.Color());
    bare.geometry.deleteAttribute('normal');
    fade.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(24 * 4), 4));
    tangent.geometry.setAttribute('tangent', new THREE.BufferAttribute(new Float32Array(24 * 4), 4));
    group.add(empty(body), coloured, bare, fade, tangent);
  }
  const renderer = recorder(), rooms = new RoomPrograms(renderer, new THREE.Scene(), new THREE.PerspectiveCamera(), { group });
  const previous = new THREE.WebGLRenderTarget(1, 1);
  renderer.setRenderTarget(previous);
  // Before, shared(4) queued every part. Compare actual compile visits on the same two stages.
  const count = parts => {
    renderer.visits.length = 0;
    for (const name of ['common', 'few']) {
      const stage = rooms.stage(name), waiting = new Set();
      for (const mesh of parts) rooms.compile(mesh, stage, waiting);
    }
    assert.equal(renderer.getRenderTarget(), previous);
    assert.ok(renderer.visits.every(v => v.target === null));
    return renderer.visits.map(({ mesh, lamps }) => lamps + '/' + variant(mesh));
  };
  const before = count(group.children);
  const after = count(rooms.shared(4).filter(o => o.material === body));
  assert.deepEqual([before.length, after.length], [20, 10]);
  assert.deepEqual(new Set(after), new Set(before));
  assert.equal(group.children.length, 10, 'the drawing batches stay in place');
  previous.dispose();
});
