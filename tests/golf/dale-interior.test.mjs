import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { AVATAR, avatarStep, newAvatar } from '../../public/golf/js/avatar.js';
import { stairLanding } from '../../public/golf/js/dale-interior.js';
import { atExit, interiorEnv, layoutFor } from '../../public/golf/js/interiors.js';
import { buildInterior, disposeInterior } from '../../public/golf/js/interior-view.js';

const atlas = JSON.parse(readFileSync(new URL('../../public/golf/data2/course.json', import.meta.url)));
const building = atlas.buildings.find(b => b.fit?.interiorProfile === 'dale-drive');
assert.ok(building, 'The authored house is present in the atlas');
const ground = layoutFor(building, 0);
const upper = layoutFor(building, 0, 1);

function accessibleRooms(layout) {
  const env = interiorEnv(layout);
  const [x, z] = layout.entry;
  const step = 0.16;
  const rooms = new Set();
  const seen = new Set();
  const queue = [[0, 0]];
  assert.equal(env.blocked(x, z), false);
  for (let n = 0; n < queue.length; n++) {
    const [i, j] = queue[n];
    const wx = x + i * step, wz = z + j * step;
    for (const r of layout.rooms) {
      if (Math.abs(r.x - wx) < r.w / 2 && Math.abs(r.z - wz) < r.d / 2) rooms.add(r.name);
    }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const key = `${i + di},${j + dj}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!env.blocked(wx + di * step, wz + dj * step)) queue.push([i + di, j + dj]);
    }
  }
  return rooms;
}

test('The surveyed house has connected rooms on both levels', () => {
  for (const layout of [ground, upper]) {
    assert.deepEqual(accessibleRooms(layout), new Set(layout.rooms.map(r => r.name)));
  }
  assert.equal(ground.doors.filter(d => d.kind === 'garage').length, 2);
  for (const d of ground.doors.filter(d => d.kind === 'garage')) assert.equal(interiorEnv(ground).blocked(d.x, d.z), true);
  assert.equal(atExit(ground, ...ground.entry), true);
  assert.equal(atExit(upper, ...upper.entry), false);
});

test('the avatar climbs and descends the staircase using the ordinary controller', () => {
  const { stair: s } = ground;
  let layout = ground, env = interiorEnv(layout);
  const a = newAvatar([s.x, s.bottom - 0.48], Math.PI, env);
  let crossings = 0;
  function walk(direction, seconds) {
    for (let n = 0; n < seconds * 60; n++) {
      const z = a.z;
      avatarStep(a, { move: [0, direction] }, env, 1 / 60);
      const floor = stairLanding(layout, z, a.x, a.z);
      if (floor !== layout.floor) {
        layout = layoutFor(building, 0, floor);
        env = interiorEnv(layout);
        crossings++;
      }
      assert.ok(a.y >= -0.01 && a.y < s.rise + 0.02);
      assert.equal(a.stuck, false);
    }
  }
  assert.equal(env.blocked(s.x + s.w / 2 - AVATAR.radius / 2, (s.bottom + s.top) / 2), true);
  walk(1, 3);
  assert.equal(layout.floor, 1);
  assert.equal(a.y, s.rise);
  walk(-1, 3.2);
  assert.equal(layout.floor, 0);
  assert.ok(a.z < s.bottom);
  assert.equal(a.y, 0);
  assert.equal(crossings, 2);
});

test('both floors draw finite material geometry with a shared stair elevation', () => {
  for (const layout of [ground, upper]) {
    const view = buildInterior(layout);
    assert.equal(view.position.y, layout.levelY);
    const mesh = view.getObjectByName('interior-lit');
    assert.ok(mesh.geometry.attributes.position.count > 3000);
    mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;
    assert.ok(Number.isFinite(min.y));
    assert.ok(max.y >= 2.55);
    assert.ok(view.getObjectByName('interior-exit'));
    disposeInterior(view);
  }
});
