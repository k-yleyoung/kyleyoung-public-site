import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3 } from 'three';

// Minimal 2D canvas stand-in: every drawing call is a no-op.
const noop = () => gradient;
const gradient = { addColorStop() {} };
const context = new Proxy({}, { get: (target, key) => (key in target ? target[key] : noop), set: (t, k, v) => ((t[k] = v), true) });
globalThis.document ??= { createElement: () => ({ getContext: () => context }) };

const { schoolRooms } = await import('../../public/golf/js/school-room-catalog.js');
const { schoolActivities } = await import('../../public/golf/js/school-activities.js');
const { classroomSizes } = await import('../../public/golf/js/school-campus-classrooms.js');
const { roomDetails } = await import('../../public/golf/js/school-details.js');

const added = ['hogan-classroom', 'elementary-commons', 'grts-training'];

test('new classroom vignettes are catalogued with a fifth campus and unique ids', () => {
  const ids = schoolRooms.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of added) assert.ok(ids.includes(id), id);
  assert.equal(schoolRooms.find((r) => r.id === 'hogan-classroom').campus, 'Bishop Hogan Memorial School');
  assert.equal(new Set(schoolRooms.map((r) => r.campus)).size, 5);
});

test('new rooms build inside their shell with viewpoints and cast in bounds', () => {
  for (const id of added) {
    const entry = schoolRooms.find((r) => r.id === id);
    const [width, depth, height] = classroomSizes[id];
    const root = entry.build();
    assert.deepEqual([root.userData.width, root.userData.depth, root.userData.height], [width, depth, height]);
    let triangles = 0;
    root.traverse((o) => {
      if (o.geometry) triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    });
    assert.ok(triangles > 4000 && triangles < 160000, `${id} ${triangles}`);
    const box = new Box3().setFromObject(root);
    assert.ok(box.max.x <= width / 2 + 0.05 && box.min.x >= -width / 2 - 0.05, id);
    assert.ok(box.max.z <= depth / 2 + 0.05 && box.min.z >= -depth / 2 - 0.05, id);
    assert.ok(box.max.y <= height + 0.05 && box.min.y >= -0.01, id);
    assert.ok(entry.viewpoints.length >= 3);
    for (const { eye, target } of entry.viewpoints) {
      for (const p of [eye, target]) {
        assert.ok(Math.abs(p[0]) < width / 2 && Math.abs(p[2]) < depth / 2 && p[1] > 0 && p[1] < height, `${id} view`);
      }
    }
    const { group, shadows, update } = schoolActivities(id);
    update(1.3);
    assert.ok(shadows.length >= 4 && shadows.length <= 8);
    for (const s of shadows) assert.ok(Math.abs(s.x) < width / 2 - 0.3 && Math.abs(s.z) < depth / 2 - 0.3, id);
    for (const m of group.children) m.dispose();
    assert.ok(roomDetails(id, shadows, { width, depth, height }).children.length > 0);
  }
});

test('photo-inspired polish adds detail layers to art, science and the high school commons', () => {
  for (const id of ['middle-art', 'middle-science', 'high-cafeteria']) {
    const entry = schoolRooms.find((r) => r.id === id);
    const { width, depth, height } = entry.build().userData;
    const { shadows } = schoolActivities(id);
    const details = roomDetails(id, shadows, { width, depth, height });
    const box = new Box3().setFromObject(details);
    assert.ok(box.max.x <= width / 2 + 0.05 && box.min.x >= -width / 2 - 0.05, id);
    assert.ok(box.max.z <= depth / 2 + 0.05 && box.min.z >= -depth / 2 - 0.05, id);
  }
});
