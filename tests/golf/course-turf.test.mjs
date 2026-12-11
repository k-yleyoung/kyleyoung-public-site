import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { GREEN_HILLS_COURSE } from '../../public/golf/js/golf-courses.js';
import { golfSurfaceData } from '../../public/golf/js/surface-material.js';
import { loadWorld, pointInPolygon } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const fetchFile = async url => new Response(await readFile(new URL(url)));
const world = await loadWorld(root.href, null, fetchFile, GREEN_HILLS);
const bounds = world.course.golfMaterials;
const { data, width, height } = golfSurfaceData(world, bounds);

function channels(x, z) {
  const column = Math.floor((x - bounds.minX) / (bounds.maxX - bounds.minX) * width);
  const row = Math.floor((z - bounds.minZ) / (bounds.maxZ - bounds.minZ) * height);
  const index = (row * width + column) * 4;
  return Array.from(data.subarray(index, index + 4));
}

test('Green Hills textures align the playable bunker, putting green, tee, and fairway to the terrain', () => {
  for (const [x, z, surface, finish] of [
    [831.23, -609.5, SURFACE.SAND, [0, 0, 255, 0]],
    [817.4, -594.1, SURFACE.GREEN, [0, 255, 0, 0]],
    [808.5, -681, SURFACE.FAIRWAY, [255, 0, 0, 0]],
    [782, -875, SURFACE.TEE, [0, 148, 0, 0]],
  ]) {
    assert.equal(world.surfaceAt(x, z), surface);
    assert.deepEqual(channels(x, z), finish);
  }
  assert.equal(data.byteLength, width * height * 4);
  assert.ok(data.byteLength < 4_000_000);
});

test('native coverage is restricted to surveyed rough and leaves other course and town surfaces clear', () => {
  const { boundary } = world.course.golfCourses.find(c => c.id === GREEN_HILLS_COURSE);
  let inside = 0, outside = 0;
  for (let z = bounds.minZ + 0.5; z < bounds.maxZ; z += 11) {
    for (let x = bounds.minX + 0.5; x < bounds.maxX; x += 11) {
      const s = world.surfaceAt(x, z);
      const wild = s === SURFACE.ROUGH && pointInPolygon(x, z, boundary);
      const [, , , native] = channels(x, z);
      assert.equal(native, wild ? 255 : 0, `${x}, ${z}`);
      if (wild) inside++;
      if (!wild && s === SURFACE.ROUGH) outside++;
    }
  }
  assert.ok(inside > 150 && outside > 150);
  assert.equal(golfSurfaceData({ course: {} }, null), null, 'older maps can use their existing material asset');
});

test('Green Hills packs distinct mowing directions into the existing mask without changing surface lies', () => {
  const next = golfSurfaceData(world, bounds, { holeCuts: true });
  assert.equal(next.data.byteLength, data.byteLength);
  assert.equal(next.mowing.length, 18);
  assert(next.mowing.every(([x, z]) => Math.abs(Math.hypot(x, z) - 1) < 1e-6));
  const course = world.course.golfCourses.find(c => c.id === GREEN_HILLS_COURSE);
  const nearbyCuts = new Set();
  for (const hole of course.holes) {
    const [x, z] = hole.pins[0];
    const column = Math.floor((x - bounds.minX) * width / (bounds.maxX - bounds.minX));
    const row = Math.floor((z - bounds.minZ) * height / (bounds.maxZ - bounds.minZ));
    const i = (row * width + column) * 4;
    assert.equal(next.data[i + 1], 255);
    assert(next.data[i] >= 1 && next.data[i] <= next.mowing.length);
    nearbyCuts.add(next.data[i]);
  }
  assert(nearbyCuts.size >= 14);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] !== ((next.data[i] & 224) ? 255 : 0)
      || data[i + 1] !== next.data[i + 1] || data[i + 2] !== next.data[i + 2] || data[i + 3] !== next.data[i + 3]) {
      assert.fail(`Changed a playing-surface mask at byte ${i}`);
    }
  }
});
