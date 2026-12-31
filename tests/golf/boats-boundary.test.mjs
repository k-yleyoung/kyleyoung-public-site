import test from 'node:test';
import assert from 'node:assert/strict';
import { BANK, BEACH, LAKE, launch, cruise, navigable } from '../../public/golf/js/lake-route.js';

const water = { kind: 'lake', level: 7, depth: 2 };
const lake = { waterAt: (x, z) => z > 15 && z < 39 ? water : null };

test('the runabout cannot straddle the end of the dock between bow and stern', () => {
  // Broadside to the pier, both ends clear its width but the middle covers the planks.
  for (const heading of [Math.PI / 2, -Math.PI / 2]) {
    assert.equal(navigable(lake, water.level, 828, 24.9, heading), true);
    assert.equal(navigable(lake, water.level, 828, 25.8, heading), false);
  }
});

test('the runabout clears the dock, stops at the bank and can reverse into open water', () => {
  const b = launch(LAKE);
  const afloat = () => navigable(lake, water.level, b.x, b.z, b.heading);
  assert.ok(afloat());
  for (let i = 0; i < 8; i++) cruise(b, .25, { forward: 1 }, LAKE, lake, water.level);
  assert.ok(b.z < 26 && b.x > LAKE.start[0]);
  assert.equal(b.warning, 0);
  for (let i = 0; i < 16; i++) cruise(b, .25, { forward: 1 }, LAKE, lake, water.level);
  assert.ok(b.warning > 0);
  assert.ok(afloat());
  const stop = b.z;
  for (let i = 0; i < 12; i++) cruise(b, .25, { brake: 1 }, LAKE, lake, water.level);
  assert.ok(b.z > stop + 1);
  assert.equal(b.warning, 0);
  assert.ok(afloat());
});
