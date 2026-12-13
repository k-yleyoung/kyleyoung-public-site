import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { schoolRooms } from '../../public/golf/js/school-room-catalog.js';
import { schoolActivities } from '../../public/golf/js/school-activities.js';
import { People } from '../../public/golf/js/people.js';

const mesh = (group, name) => group.getObjectByName(name);
const pose = (group, name, i = 0) => {
  const matrix = new Matrix4();
  mesh(group, name).getMatrixAt(i, matrix);
  return matrix;
};
function release(group) {
  for (const mesh of group.children) {
    mesh.dispose();
    mesh.geometry.dispose();
  }
  group.children[0].material.dispose();
}

test('every gallery has an independent animated cast on a bounded shared rig', () => {
  const campuses = new Set();
  for (const room of schoolRooms) {
    campuses.add(room.campus);
    const { group, update, shadows } = schoolActivities(room.id);
    try {
      const before = pose(group, 'shirt');
      assert.ok(shadows.length > 1 && shadows.length <= 8);
      assert.equal(shadows.length, mesh(group, 'shirt').count);
      const hands = mesh(group, 'arm');
      const initial = hands.instanceMatrix.array.slice();
      for (const elapsed of [0.62, 1.77, 3.81, 7.46]) {
        update(elapsed);
        let triangles = 0;
        for (const part of group.children) {
          assert.ok(part.isInstancedMesh);
          assert.equal(part.material, hands.material);
          assert.ok(part.count <= part.instanceMatrix.count);
          assert.ok(part.instanceMatrix.array.every(Number.isFinite));
          triangles += ((part.geometry.index?.count ?? part.geometry.attributes.position.count) * part.count) / 3;
        }
        // Portrait heads sample the face twice as finely (portrait-detail.js), about 5.9k triangles each.
        assert.ok(triangles < 92000, room.id);
        assert.notDeepEqual(initial, hands.instanceMatrix.array);
        assert.notDeepEqual(before, pose(group, 'shirt'));
      }
      update(0);
      assert.deepEqual(initial, hands.instanceMatrix.array);
    } finally {
      release(group);
    }
  }
  assert.equal(campuses.size, 5);
});

test('dribbling stays over the floor, reading material follows a reader and brush tips meet paper', () => {
  for (const [id, prop] of [
    ['high-gym', 'basketball'],
    ['elementary-gym', 'basketball'],
    ['elementary-alcove', 'book'],
    ['middle-art', 'brush'],
  ]) {
    const { group, update } = schoolActivities(id);
    try {
      const heights = [];
      for (let i = 0; i <= 90; i++) {
        update(i / 60);
        const joint = pose(group, prop);
        heights.push(joint.elements[13]);
        if (prop === 'basketball')
          assert.ok(joint.elements[13] >= 0.117 * Math.hypot(...joint.elements.slice(0, 3)));
        if (prop === 'brush') assert.ok(Math.abs(new Vector3(0, -0.138, 0).applyMatrix4(joint).y - 0.777) < 0.024);
      }
      if (prop !== 'brush')
        assert.ok(Math.max(...heights) - Math.min(...heights) > (prop === 'basketball' ? 0.51 : 0.008));
    } finally {
      release(group);
    }
  }
});

test('eye motion, speech and street accessories stay attached and stop for reduced motion', () => {
  const people = new People(36);
  const frame = (t, still = false, far = false) => {
    people.begin(t, { x: 0, y: 1, z: far ? 90 : 3 }, { reducedMotion: still });
    for (let id = 0; id < 36; id++)
      people.add({
        civilian: true,
        id,
        anim: 'chat',
        look: [id % 6, 3, 2, 0],
        x: id * 0.084,
        y: 0,
        z: 0,
        heading: 0,
        t,
      });
    people.end();
  };
  const p = people.parts;
  try {
    frame(1.25);
    assert.ok(p.cap.count > 0 && p.watch.count > 0);
    assert.equal(p['portrait-speech'].count, 36);
    const read = () =>
      pose(people.group, 'person-portrait-eyes-0').invert().multiply(pose(people.group, 'person-portrait-iris-0'));
    const eye = read();
    frame(2.12);
    assert.ok(Math.abs(read().elements[12] - eye.elements[12]) > 1e-5);
    frame(1.25, true);
    const frozen = ['cap', 'watch', 'portrait-iris-0', 'upperArm'].map((key) => p[key].instanceMatrix.array.slice());
    frame(4.8, true);
    assert.equal(p['portrait-speech'].count, 0);
    assert.deepEqual(
      frozen,
      ['cap', 'watch', 'portrait-iris-0', 'upperArm'].map((key) => p[key].instanceMatrix.array),
    );
    frame(2, false, true);
    assert.equal(p.cap.count + p.watch.count + p['portrait-speech'].count, 0);
  } finally {
    people.dispose();
  }
});
