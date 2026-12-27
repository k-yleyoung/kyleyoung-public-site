// The city's height grid, packed once the city is shown (height-tiles.js): every height must stay what it was.
import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';
import { HeightTiles } from '../../public/golf/js/height-tiles.js';
import { sampleGrid } from '../../public/golf/js/map-files.js';
import { World } from '../../public/golf/js/world.js';
import { makeCourse } from './helpers.mjs';

test('level, gentle and steep squares keep every sample, also at the edges of a grid that is no multiple of 16', () => {
  const grid = { x0: -7, z0: 11, cell: 2, w: 61, h: 45, offset: 5 }, raw = new Uint16Array(5 + 61 * 45);
  for (let j = 0; j < 45; j++) for (let i = 0; i < 61; i++) raw[5 + j * 61 + i] = i < 16 ? 900 : i < 40 ? 5000 + 5 * ((i * 7 + j * 3) % 200) : (i * 1931 + j * 733) % 65536;
  const tiles = new HeightTiles(raw, grid);
  let slices = 1;
  while (!tiles.pack(0)) slices++;
  assert.equal(slices, 4, 'one row of squares at a time');
  assert.ok(tiles.usedBytes > 256 && tiles.usedWords > 0);
  for (let j = 0; j < 45; j++) for (let i = 0; i < 61; i++) assert.equal(tiles.at(i, j), raw[5 + j * 61 + i]);
  for (let z = 5; z < 110; z += .73) for (let x = -12; x < 125; x += .61) assert.equal(tiles.sample(x, z), sampleGrid(raw, grid, x, z));
  assert.ok(Number.isNaN(tiles.sample(NaN, 20)) && Number.isNaN(sampleGrid(raw, grid, NaN, 20)));
});

test('a world answers the same after packing, on the course, at its border and beyond', () => {
  const { course, heights, surface } = makeCourse({ minHeight: 200.07, height: (x, z) => 225 + 9 * Math.sin(x / 7.1) + 6 * Math.cos(z / 13) });
  const world = new World(course, heights, surface, new Float32Array()), { outer } = course.height, points = [];
  for (let z = outer.z0 - 3; z < outer.z0 + outer.h * outer.cell + 3; z += 1.37) for (let x = outer.x0 - 3; x < outer.x0 + outer.w * outer.cell + 3; x += 1.21) points.push([x, z]);
  const before = points.map(([x, z]) => world.heightAt(x, z));
  assert.ok(world.terrainGrid());
  while (!world.packHeights(0));
  assert.equal(world.heights.length, outer.offset);
  assert.equal(world.terrainGrid(), null, 'nobody reads the plain grid any more');
  assert.deepEqual(points.map(([x, z]) => world.heightAt(x, z)), before);
});
