import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
const THREE = await import('three');
const { createPortraits, portraitGeometry, portraitHairGeometry } = await import(
  '../../public/golf/js/portrait-detail.js'
);

const heads = Array.from({ length: 4 }, (_, i) => portraitGeometry(i));
const styles = Array.from({ length: 4 }, (_, i) => portraitHairGeometry(i));
const { HAIR_STYLES, hairCardGeometry } = await import('../../public/golf/js/npc-hair.js');
const cardSets = HAIR_STYLES.map((_, i) => hairCardGeometry(i));

test('all face and hair meshes are finite and keep a modest per-person budget', () => {
  const faces = new Set();
  for (const { skin, eyes, beard, brows } of heads) {
    const vertex = new THREE.Vector3();
    for (const geometry of [skin, eyes, beard, ...styles]) {
      const { position, normal, color } = geometry.attributes;
      assert.equal(position.count, normal.count);
      assert.equal(position.count, color.count);
      for (const a of [position, normal, color]) assert.ok(a.array.every(Number.isFinite));
      assert.ok(color.array.every((c) => c >= 0 && c < 2));
      assert.ok(geometry.index.array.every((i) => i < position.count));
      for (let i = 0; i < normal.count; i++) {
        assert.ok(vertex.fromBufferAttribute(normal, i).lengthSq() > 0.95);
      }
      assert.ok(geometry.boundingSphere.radius < 0.22);
    }
    skin.computeBoundingBox();
    faces.add(skin.boundingBox.max.x);
    assert.ok(skin.boundingBox.min.z < -0.114);
    assert.ok(skin.boundingBox.min.y < 0 && skin.boundingBox.max.y > 0.29);
    // A hero head, drawn only for the nearest four to six people: sculpted skin, eyes, brows and
    // lashes, the hair shell and its strand cards.
    for (const hair of styles) {
      for (const cards of cardSets) {
        const triangles = (hair.index.count + skin.index.count + eyes.index.count + brows.index.count + cards.index.count) / 3;
        assert.ok(triangles < 10500);
      }
    }
  }
  assert.equal(faces.size, 4);
});

test('the crown and temples stay inside the hair on all sixteen head and cut pairs', () => {
  const root = new THREE.Vector3(0, 0.195, 0.003);
  const vertex = new THREE.Vector3(),
    caster = new THREE.Raycaster();
  const material = new THREE.MeshBasicMaterial();
  for (const [cut, geometry] of styles.entries()) {
    const hair = new THREE.Mesh(geometry, material);
    for (const [variant, { skin }] of heads.entries()) {
      const a = skin.attributes.position;
      let samples = 0;
      for (let i = 0; i < a.count; i++) {
        vertex.fromBufferAttribute(a, i);
        // Avoid the intentionally bare forehead and the ears.
        if (vertex.y < 0.25 || (vertex.y < 0.265 && vertex.z < -0.035 && cut === 3)) continue;
        const distance = vertex.distanceTo(root);
        const direction = vertex.sub(root).normalize();
        caster.set(root.clone().addScaledVector(direction, 0.22), direction.negate());
        const [hit] = caster.intersectObject(hair, false);
        assert.ok(hit && 0.22 - hit.distance > distance + 0.0005, 'head ' + variant + ' cut ' + cut + ' vertex ' + i);
        samples++;
      }
      assert.ok(samples > 120);
    }
  }
  material.dispose();
});

test('portrait batches share meshes, isolate eye tint and keep all 16 appearances stable', () => {
  const parts = {},
    mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const make = (key, g, n) => new THREE.InstancedMesh(g, mat, n * 32);
  const portraits = createPortraits(make, parts);
  const colour = new THREE.Color(),
    hair = new THREE.Color(0x8c5b31),
    skin = new THREE.Color(0x956338);
  const transform = new THREE.Matrix4().makeRotationY(0.42).setPosition(1, 2, 3);
  const original = transform.clone(),
    pose = new THREE.Matrix4();
  portraits.begin();
  for (let i = 0; i < 16; i++) portraits.add(transform, skin, hair, i % 4, i);
  assert.deepEqual(transform, original);
  assert.equal(parts['portrait-glasses'].count, 8);
  for (let i = 0; i < 4; i++) {
    const mesh = (prefix) => parts['portrait-' + prefix + '-' + i];
    for (const key of ['hair', 'eyes', 'skin']) {
      assert.equal(mesh(key).count, 4);
      mesh(key).getMatrixAt(0, pose);
      assert.equal(pose.elements[5], 1);
    }
    assert.equal(mesh('beard').count, 2);
    mesh('eyes').getColorAt(1, colour);
    assert.equal(colour.getHex(), 0xffffff);
    mesh('skin').getColorAt(1, colour);
    assert.equal(colour.getHex(), skin.getHex());
    mesh('beard').getColorAt(1, colour);
    assert.equal(colour.getHex(), hair.getHex());
  }
  portraits.begin();
  assert.ok(Object.values(parts).every((m) => m.count === 0));
  portraits.add(transform, skin, hair, 0, 0, 2.684);
  parts['portrait-eyes-0'].getMatrixAt(0, pose);
  assert.ok(pose.elements[5] > 0 && pose.elements[5] < 0.08);
  parts['portrait-skin-0'].getMatrixAt(0, pose);
  assert.equal(pose.elements[5], 1);
  assert.equal(parts['portrait-glasses'].count, 0);
  assert.equal(parts['portrait-beard-0'].count, 0);
  for (const mesh of Object.values(parts)) {
    mesh.geometry.dispose();
    mesh.dispose();
  }
  mat.dispose();
});
