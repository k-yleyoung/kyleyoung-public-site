// Landmarks of many small meshes drawn as a few (still-meshes.js), and the level crossings' masts and arms (train-crossing-view.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';

const THREE = await import('three');
const { joinStill } = await import('../../public/golf/js/still-meshes.js');
const { CrossingView } = await import('../../public/golf/js/train-crossing-view.js');
const { Geo } = await import('../../public/golf/js/train-geometry.js');
const { restoreGraphics } = await import('../../public/golf/js/gpu-release.js');

/** Every triangle under `root` as drawn, with the colour of its mesh, in no particular order. */
function triangles(root) {
  const out = [], v = new THREE.Vector3();
  root.updateWorldMatrix(true, true);
  root.traverse(o => {
    if (!o.isMesh) return;
    const { index, attributes: { position } } = o.geometry, n = index?.count ?? position.count;
    for (let i = 0; i < n; i += 3) out.push([0, 1, 2].map(c => { const k = index ? index.getX(i + c) : i + c; return v.fromBufferAttribute(position, k).applyMatrix4(o.matrixWorld).toArray().map(x => Math.round(x * 500)).join(); }).sort().join(' ') + ` ${o.material.color.getHexString()} ${o.material.type} ${o.material.side}`);
  });
  return out.sort();
}

test('what stands still and looks alike becomes one mesh, with every triangle where it was', () => {
  const group = new THREE.Group(), inner = new THREE.Group(), put = (parent, geometry, material, x, turn = 0) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, x / 2, -x); m.rotation.y = turn; parent.add(m); return m; };
  group.position.set(100, 5, -40); group.rotation.y = .4; inner.position.y = 3; inner.scale.setScalar(2); group.add(inner);
  const red = () => new THREE.MeshLambertMaterial({ color: 0xcc1122 });
  for (let i = 0; i < 6; i++) put(i & 1 ? inner : group, i < 3 ? new THREE.BoxGeometry(1, 2, 3) : new THREE.CylinderGeometry(1, 1, 4, 8), red(), i, i);
  put(group, new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ color: 0xcc1122 }), 9);
  put(group, new THREE.BoxGeometry(), new THREE.MeshLambertMaterial({ color: 0xcc1122, side: THREE.DoubleSide }), 10);
  const glass = [11, 12].map(x => put(group, new THREE.BoxGeometry(), new THREE.MeshLambertMaterial({ color: 0xcc1122, transparent: true, opacity: .3 }), x));
  const lift = put(group, new THREE.BoxGeometry(), red(), 13), named = put(group, new THREE.BoxGeometry(), red(), 14);
  named.name = 'found by name';
  const before = triangles(group);
  joinStill(group, [lift]);
  assert.deepEqual(triangles(group), before);
  let meshes = 0; group.traverse(o => { if (o.isMesh) meshes++; });
  assert.equal(meshes, 7, 'six red ones are one; light, side, glass, the lift and names stay apart');
  for (const m of [...glass, lift, named]) assert.equal(m.parent, group);
});

test('masts and arms are two meshes, and an arm that comes down is drawn where its matrix says', t => {
  const site = (x, protection) => ({ protection, crossing: {}, spots: [{ x, z: 10, facing: .7, arm: 5 }, { x: x + 9, z: -10, facing: 3.8, arm: 6.5 }] });
  const sites = [site(0, 'gates'), site(400, 'flashers'), site(900, 'gates'), site(1500, 'crossbucks')], material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const make = () => new CrossingView(new THREE.Scene(), sites, material, x => 200 + x / 100);
  const camera = new THREE.PerspectiveCamera(), states = sites.map(() => ({ flash: false, gate: 0 }));
  const apart = make(), joined = make(), a = new THREE.Vector3(), b = new THREE.Vector3();
  t.after(() => { apart.dispose(); joined.dispose(); material.dispose(); });
  const [first, second] = joined.sites[0].devices;
  assert.equal(first.mesh.geometry, second.mesh.geometry, 'different arm lengths use the same mast');
  assert.equal(first.mesh.geometry, joined.sites[2].devices[1].mesh.geometry, 'shared across sites');
  assert.notEqual(first.mesh.geometry, apart.sites[0].devices[0].mesh.geometry, 'each view owns its shapes');
  assert.notEqual(first.lamps[0], second.lamps[0]);
  const local = first.mesh.geometry, corners = local.attributes.position.array.slice();
  for (const view of [apart, joined]) view.adopt(2, 1, { x: 905, z: -12, facing: 3.8, y: 209, pivot: [905, 210.3, -12], arm: 6, lamps: [] });
  joined.join();
  assert.deepEqual(local.attributes.position.array, corners, 'joining never transforms the shared shape');
  assert.equal(joined.group.children.length, 2);
  for (const gate of [0, .3, 1, .6, 0]) {
    states[0].gate = gate; states[2].gate = gate / 2;
    for (const view of [apart, joined]) view.update(states, 1, 0, camera, () => {});
    apart.group.updateWorldMatrix(true, true);
    const devices = apart.sites.flatMap(s => s.devices), want = [devices.filter(d => !d.adopted).map(d => d.mesh), devices.filter(d => d.arm).map(d => d.arm)];
    want.forEach((list, k) => {
      const { index, attributes: { position, normal, color } } = joined.group.children[k].geometry, turn = new THREE.Matrix3();
      assert.equal(index.count, position.count);
      let i = 0;
      for (const mesh of list) {
        const from = mesh.geometry.attributes;
        assert.deepEqual(color.array.subarray(i * 4, (i + from.position.count) * 4), from.color.array);
        turn.getNormalMatrix(mesh.matrixWorld);
        for (let j = 0; j < from.position.count; j++, i++) {
          assert.ok(a.fromBufferAttribute(from.position, j).applyMatrix4(mesh.matrixWorld).distanceTo(b.fromBufferAttribute(position, i)) < .001, `gate ${gate}, corner ${i}`);
          assert.ok(a.fromBufferAttribute(from.normal, j).applyMatrix3(turn).normalize().distanceTo(b.fromBufferAttribute(normal, i)) < .001, `gate ${gate}, direction ${i}`);
          assert.equal(index.getX(i), i, 'same corner order');
        }
      }
      assert.equal(i, position.count);
    });
    const [, arms] = joined.group.children, { position } = arms.geometry.attributes, v = new THREE.Vector3();
    assert.ok(arms.geometry.boundingBox.min.y < 201, 'room for an arm that is down');
    for (let i = 0; i < position.count; i++) assert.ok(arms.geometry.boundingBox.containsPoint(v.fromBufferAttribute(position, i)));
  }
});

test('all four mast types release every buffer and rebuild in place through two graphics resets', t => {
  const sites = [0, 400, 900, 1300].map((x, i) => ({ protection: ['gates', 'flashers', 'stop', 'crossbucks'][i], crossing: {}, spots: [{ x, z: 10, facing: .7, arm: 5 }, { x: x + 9, z: -10, facing: 3.8, arm: 6.5 }] }));
  const shapes = t.mock.method(Geo.prototype, 'geometry');
  const copies = t.mock.method(THREE.BufferGeometry.prototype, 'clone');
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const view = new CrossingView(new THREE.Scene(), sites, material, x => 200 + x / 100);
  t.after(() => { view.dispose(); material.dispose(); });
  assert.equal(shapes.mock.callCount(), 6, 'four mast shapes and two independent gate arms');
  assert.equal(new Set(view.sites.flatMap(s => s.devices.map(d => d.mesh.geometry))).size, 4);
  view.join();
  assert.ok(view.sites.every(s => s.devices.every(d => d.mesh === null)), 'the single masts are let go');
  assert.equal(view.adopt(0, 0, { x: 0, z: 0, facing: 0, y: 0, pivot: [0, 0, 0] }), false, 'too late to take one over');
  const [masts, arms] = view.group.children, original = masts.geometry, moving = arms.geometry;
  const buffers = g => [...Object.values(g.attributes), g.index];
  const before = buffers(original).map(a => a.array.slice());
  assert.ok(original.attributes.position.count > 1000);
  assert.equal(before.length, 4);
  restoreGraphics();
  assert.equal(masts.geometry, original, 'nothing uploaded yet');
  sites[1].spots[0].x += 100; // the batch bounds and recovery plan must still describe the original layout
  sites[1].spots[1].facing += .5;
  for (let round = 1; round <= 2; round++) {
    const old = masts.geometry;
    let disposed = 0;
    old.addEventListener('dispose', () => disposed++);
    for (const a of buffers(old)) {
      const count = a.count;
      a.onUploadCallback();
      assert.equal(a.array.buffer.byteLength, 0);
      assert.equal(a.count, count);
    }
    for (const a of buffers(moving)) a.onUploadCallback();
    assert.ok(buffers(moving).every(a => a.array.length === a.count * a.itemSize));
    restoreGraphics();
    assert.equal(disposed, 1);
    assert.equal(shapes.mock.callCount(), 6 + 4 * round, 'one temporary shape per mast type on each reset');
    assert.equal(copies.mock.callCount(), 0, 'no per-device geometry clones when joining or recovering');
    assert.notEqual(masts.geometry, old);
    assert.deepEqual(buffers(masts.geometry).map(a => a.array), before);
    assert.deepEqual(masts.geometry.boundingBox, original.boundingBox);
    assert.deepEqual(masts.geometry.boundingSphere, original.boundingSphere);
    assert.deepEqual(view.group.children, [masts, arms]);
    assert.equal(arms.geometry, moving);
  }
});
