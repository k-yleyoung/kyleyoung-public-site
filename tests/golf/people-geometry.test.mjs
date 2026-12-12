import assert from 'node:assert/strict';
import test from 'node:test';
import { Color, Matrix4, Vector3 } from 'three';
import { LOOKS, People } from '../../public/golf/js/people.js';
import { ANKLE_Y } from '../../public/golf/js/person-gait.js';

test('clothing and sculpted features stay in eight batches for a full crowd', () => {
  const people = new People(64);
  try {
    people.begin();
    for (let i = 0; i < 64; i++) {
      people.add({ x: i, y: 0, z: 0, heading: i, look: [i % 6, i % 10, i % 6, i % 5],
        anim: ['walk', 'idle', 'sit', 'jump'][i % 4], noHead: i === 0 });
    }
    people.end();
    const active = people.group.children.filter(mesh => mesh.count);
    assert.equal(active.length, 8);
    assert.equal(people.parts.head.count, 63);
    assert.equal(people.parts.hair.count, 63);
    assert.equal(people.parts.shoe.count, 128);
    let triangles = 0;
    for (const part of active) {
      assert.ok(part.isInstancedMesh);
      const { position, normal, color } = part.geometry.attributes;
      assert.equal(position.count, color.count);
      assert.equal(normal.count, color.count);
      assert.ok(position.array.every(Number.isFinite));
      assert.ok(part.instanceMatrix.array.every(Number.isFinite));
      const n = new Vector3();
      for (let i = 0; i < normal.count; i++) assert.ok(Math.abs(n.fromBufferAttribute(normal, i).length() - 1) < 1e-5);
      triangles += position.count * part.count / 3;
    }
    assert.ok(triangles < 3600 * 64);
    assert.ok(Math.abs(people.parts.shoe.geometry.boundingBox.min.y + ANKLE_Y) < 1e-6);
    const color = new Color();
    people.parts.hair.getColorAt(0, color);
    assert.equal(color.getHex(), LOOKS.hair[1]);
    people.parts.torso.getColorAt(7, color);
    assert.equal(color.getHex(), LOOKS.top[7]);
  } finally { people.dispose(); }
});

test('the different crown shapes keep a common brow line at every head angle', () => {
  const people = new People(6);
  try {
    people.begin();
    for (let i = 0; i < 6; i++) people.add({ x: i, y: 1, z: 4, heading: i, anim: 'watch-traffic',
      t: i, look: [0, 0, 0, i % 3] });
    people.end();
    const head = new Matrix4(), hair = new Matrix4();
    const cuts = new Set();
    for (let i = 0; i < 6; i++) {
      people.parts.head.getMatrixAt(i, head);
      people.parts.hair.getMatrixAt(i, hair);
      const point = new Vector3(0, .218, 0);
      assert.ok(point.clone().applyMatrix4(head).distanceTo(point.applyMatrix4(hair)) < 1e-6);
      cuts.add((new Vector3().setFromMatrixScale(hair).y / new Vector3().setFromMatrixScale(head).y).toFixed(3));
    }
    assert.equal(cuts.size, 3);
  } finally { people.dispose(); }
});
