// Whether a body fits somewhere (avatar.js worldEnv): most of town is read off the map's own grid.
import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';
import { makeCourse } from './helpers.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { World } from '../../public/golf/js/world.js';


test('the body check on the map\'s own square metres agrees with the check cell by cell', () => {
  const { course, heights, surface } = makeCourse();
  const grid = course.surface;
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < surface.length; k++) if (random() < 0.08) surface[k] = SURFACE.BUILDING;
  const world = new World(course, heights, surface, new Float32Array());
  world.reshaped = [[grid.x0 + 4, grid.z0 + 4, grid.x0 + 9, grid.z0 + 9]];
  const cells = Object.create(world);
  cells.surfaceAt = (x, z) => world.surfaceAt(x, z); // a stand-in: asked cell by cell
  const quick = worldEnv(world), slow = worldEnv(cells);
  let solid = 0;
  for (let k = 0; k < 4000; k++) {
    const x = grid.x0 + random() * grid.w * grid.cell, z = grid.z0 + random() * grid.h * grid.cell, r = 0.2 + random() * 2;
    const at = k % 5 ? [x, z] : [Math.round(x), Math.round(z)];
    assert.equal(quick.blocked(...at, r), slow.blocked(...at, r), `${at} ${r}`);
    solid += quick.blocked(...at, r);
  }
  assert.ok(solid > 100 && solid < 3900, String(solid));
});
