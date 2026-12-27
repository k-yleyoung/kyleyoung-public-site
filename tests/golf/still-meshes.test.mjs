// Landmarks of many small meshes drawn as a few (still-meshes.js), and the level crossings' masts and arms (train-crossing-view.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';

const THREE = await import('three');
const { joinStill } = await import('../../public/golf/js/still-meshes.js');
const { CrossingView } = await import('../../public/golf/js/train-crossing-view.js');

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

test('masts and arms are two meshes, and an arm that comes down is drawn where its matrix says', () => {
  const site = (x, protection) => ({ protection, crossing: {}, spots: [{ x, z: 10, facing: .7, arm: 5 }, { x: x + 9, z: -10, facing: 3.8, arm: 6.5 }] });
  const sites = [site(0, 'gates'), site(400, 'flashers'), site(900, 'gates'), site(1500, 'crossbucks')], material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const make = () => new CrossingView(new THREE.Scene(), sites, material, x => 200 + x / 100);
  const camera = new THREE.PerspectiveCamera(), states = sites.map(() => ({ flash: false, gate: 0 }));
  const apart = make(), joined = make(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const view of [apart, joined]) view.adopt(2, 1, { x: 905, z: -12, facing: 3.8, y: 209, pivot: [905, 210.3, -12], arm: 6, lamps: [] });
  joined.join();
  assert.equal(joined.group.children.length, 2);
  for (const gate of [0, .3, 1, .6, 0]) {
    states[0].gate = gate; states[2].gate = gate / 2;
    for (const view of [apart, joined]) view.update(states, 1, 0, camera, () => {});
    apart.group.updateWorldMatrix(true, true);
    const devices = apart.sites.flatMap(s => s.devices), want = [devices.filter(d => !d.adopted).map(d => d.mesh), devices.filter(d => d.arm).map(d => d.arm)];
    want.forEach((list, k) => {
      const { position, normal, color } = joined.group.children[k].geometry.attributes, turn = new THREE.Matrix3();
      let i = 0;
      for (const mesh of list) {
        const from = mesh.geometry.attributes;
        turn.getNormalMatrix(mesh.matrixWorld);
        for (let j = 0; j < from.position.count; j++, i++) {
          assert.ok(a.fromBufferAttribute(from.position, j).applyMatrix4(mesh.matrixWorld).distanceTo(b.fromBufferAttribute(position, i)) < .001, `gate ${gate}, corner ${i}`);
          assert.ok(a.fromBufferAttribute(from.normal, j).applyMatrix3(turn).normalize().distanceTo(b.fromBufferAttribute(normal, i)) < .001, `gate ${gate}, direction ${i}`);
          assert.equal(color.getX(i), from.color.getX(j));
        }
      }
      assert.equal(i, position.count);
    });
    const [, arms] = joined.group.children, { position } = arms.geometry.attributes, v = new THREE.Vector3();
    assert.ok(arms.geometry.boundingBox.min.y < 201, 'room for an arm that is down');
    for (let i = 0; i < position.count; i++) assert.ok(arms.geometry.boundingBox.containsPoint(v.fromBufferAttribute(position, i)));
  }
});
