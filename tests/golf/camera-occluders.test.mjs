// The follow camera and tree trunks (camera-occluders.js): it used to settle behind a trunk with the player hidden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { nearTrunks, trunkHit, settleArm } from '../../public/golf/js/camera-occluders.js';
import { cameraDistance, orbitOffset } from '../../public/golf/js/roam-core.js';

// One 12 m tree 4 m south of the player, on flat ground at 100 m.
const trees = new Float32Array([10, 24, 12, 3, 0, 300, 300, 12, 3, 0]);
const world = {
  trees,
  heightAt: () => 100,
  treesNear(x, z, r) {
    const out = [];
    for (let n = 0; n < trees.length / 5; n++) if (Math.hypot(trees[n * 5] - x, trees[n * 5 + 1] - z) <= r) out.push(n);
    return out;
  },
};

test('a trunk between the player and the camera pulls the camera in front of it', () => {
  const trunks = nearTrunks(world, 10, 20);
  assert.equal(trunks.length, 1, 'only the near tree');
  const solid = (x, y, z) => y < 100.3 || trunkHit(trunks, x, y, z);
  const focus = [10, 101.7, 20];
  const behind = orbitOffset(0, 0.25, 6); // yaw 0 looks north, so the camera sits south, past the trunk
  const d = cameraDistance(focus, behind, solid);
  assert.ok(d < 4, `the camera stops short of the trunk (${d.toFixed(2)} m)`);
  const aside = orbitOffset(Math.PI / 2, 0.25, 6); // looking east: the arm runs west, clear of it
  assert.equal(cameraDistance(focus, aside, solid), 6);
  // above the lower crown the trunk no longer counts: the canopy is the trees' own business
  assert.equal(trunkHit(trunks, 10, 108, 24), false);
  assert.equal(trunkHit(trunks, 10, 102, 24), true);
});

test('the arm comes in at once, holds a moment, then eases back out without pumping', () => {
  const c = { fresh: true };
  settleArm(c, 6, 6, 0, 1 / 60);
  c.fresh = false;
  assert.equal(c.dist, 6);
  settleArm(c, 2.5, 6, 1, 1 / 60); // a trunk in the way
  assert.equal(c.dist, 2.5);
  // the sightline clears and closes again at the edge of the trunk: the camera stays put
  for (let t = 1; t < 1.4; t += 1 / 60) settleArm(c, t % 0.1 < 0.05 ? 6 : 2.5, 6, t, 1 / 60);
  assert.ok(Math.abs(c.dist - 2.5) < 1e-9, `held (${c.dist})`);
  let t = 1.4;
  for (; t < 1.9; t += 1 / 60) settleArm(c, 6, 6, t, 1 / 60);
  assert.ok(c.dist > 2.5 && c.dist < 6, 'then eases out');
  for (; t < 4; t += 1 / 60) settleArm(c, 6, 6, t, 1 / 60);
  assert.ok(c.dist > 5.95);
  // zooming in is not an obstruction: no hold, so zooming back out follows at once
  settleArm(c, 3, 3, 5, 1 / 60);
  settleArm(c, 6, 6, 5 + 1 / 60, 1 / 60);
  assert.ok(c.dist > 3, 'eases out on the next frame');
});
