// Work done with pauses for the loading screen (breathe.js) gives what it gives in one go.
import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';
import { breather, inPauses } from '../../public/golf/js/breathe.js';
import { World } from '../../public/golf/js/world.js';
import { makeCourse } from './helpers.mjs';

test('a pause comes only once enough work has gone by, and other tasks get their turn in it', async () => {
  let turns = 0;
  const work = (ms) => { const t = performance.now(); while (performance.now() - t < ms); };
  const pause = breather(20);
  setTimeout(() => turns++, 0);
  await pause();
  assert.equal(turns, 0);
  work(25);
  await pause();
  assert.equal(turns, 1);
  assert.equal(await inPauses((function* () { yield; work(1); yield; return 'done'; })()), 'done');
  await assert.rejects(inPauses((function* () { yield; throw new Error('bad area'); })()), /bad area/);
});

test('a world made in steps is the world made at once', async () => {
  const parts = () => { const { course, heights, surface } = makeCourse({ height: (x, z) => 230 + x / 50 + Math.sin(z / 20) }); return [course, heights, surface, new Float32Array(10)]; };
  const once = new World(...parts()), steps = World.inSteps(...parts());
  let count = 0;
  const slowly = await inPauses((function* () { for (;;) { const { done, value } = steps.next(); if (done) return value; count++; yield; } })());
  assert.ok(slowly instanceof World && count > 8);
  assert.deepEqual(Object.keys(slowly), Object.keys(once));
  assert.deepEqual(slowly, once);
});
