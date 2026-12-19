import test from 'node:test';
import assert from 'node:assert/strict';
import { loadScenicHeight, loadWorld, WorldLoadError } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { gzipSync } from 'node:zlib';
import { makeCourse, makeWorld, dataFiles, fakeFetch } from './helpers.mjs';

const close = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) < eps, `${a} is not within ${eps} of ${b}`);

test('heightAt interpolates between grid nodes', () => {
  // Heights are stored unsigned above the grid's minimum, so keep the plane positive.
  const w = makeWorld({ height: (x, z) => 40 + 0.1 * x + 0.05 * z });
  close(w.heightAt(0, 0), 40);
  close(w.heightAt(10.25, 20.75), 40 + 1.025 + 1.0375);
  close(w.heightAt(-150.5, 60.3), 40 - 15.05 + 3.015);
});

test('heightAt uses the fine grid inside the inner region and the coarse grid outside it', () => {
  const parts = makeCourse({ height: () => 10 });
  const inner = parts.course.height.inner;
  parts.heights[inner.offset + 100 * inner.w + 100] = 12000; // a 2 m bump at the origin, fine grid only
  const files = dataFiles(parts);
  return loadWorld('/d/', null, fakeFetch(files)).then((w) => {
    close(w.heightAt(0, 0), 12);
    close(w.heightAt(0.5, 0), 11);
    close(w.heightAt(150, 150), 10);
  });
});

test('heights blend to the coarse grid at the edge of the inner region so the two meshes meet', () => {
  const parts = makeCourse({ height: () => 10 });
  const { inner, outer } = parts.course.height;
  parts.heights.fill(15000, inner.offset, inner.offset + inner.w * inner.h); // fine grid says 15, coarse says 10
  return loadWorld('/d/', null, fakeFetch(dataFiles(parts))).then((w) => {
    close(w.heightAt(100, 0), 10);
    close(w.heightAt(-100, 37.5), 10);
    close(w.heightAt(0, 0), 15);
    assert.ok(w.heightAt(96, 0) > 10 && w.heightAt(96, 0) < 15);
    assert.ok(outer.w > 0);
  });
});

test('normalAt points up on flat ground and leans downhill on a slope', () => {
  const flat = makeWorld();
  assert.deepEqual(flat.normalAt(3, 4).map((v) => Math.round(v * 1000) / 1000), [0, 1, 0]);
  const slope = makeWorld({ height: (x) => 10 + 0.1 * x });
  const n = slope.normalAt(5, 5);
  close(Math.hypot(...n), 1);
  assert.ok(n[0] < 0 && n[1] > 0.9 && Math.abs(n[2]) < 1e-6);
});

test('surfaceAt reads the cell under a point and reports OB outside the grid', () => {
  const w = makeWorld({ paint: (x, z) => (x > 10 && x < 20 && z > 0 && z < 5 ? SURFACE.GREEN : SURFACE.ROUGH) });
  assert.equal(w.surfaceAt(15, 2), SURFACE.GREEN);
  assert.equal(w.surfaceAt(9.7, 2), SURFACE.ROUGH);
  assert.equal(w.surfaceAt(500, 0), SURFACE.OB);
  assert.equal(w.surfaceAt(0, -200.1), SURFACE.OB);
});

test('inProperty follows the course boundary polygon', () => {
  const w = makeWorld();
  assert.equal(w.inProperty(0, 0), true);
  assert.equal(w.inProperty(149, -149), true);
  assert.equal(w.inProperty(151, 0), false);
});

test('loadWorld reports progress and exposes course data and trees', async () => {
  const seen = [];
  const w = await loadWorld('/d/', (f) => seen.push(f), fakeFetch(dataFiles()));
  assert.equal(w.course.version, 1);
  assert.equal(w.trees.length, 5);
  assert.equal(w.trees[2], 12);
  assert.ok(seen.length >= 2 && seen.at(-1) === 1);
});

test('a missing data file rejects with a WorldLoadError naming the file', async () => {
  const files = dataFiles();
  delete files['height.bin.gz'];
  await assert.rejects(loadWorld('/d/', null, fakeFetch(files)), (err) => {
    assert.ok(err instanceof WorldLoadError);
    assert.equal(err.file, 'height.bin.gz');
    return true;
  });
});

test('loadWorld decodes plane-predicted heights (the compact format the course ships in)', async () => {
  // The first sample is stored whole, so it has to fit the signed 16-bit residual range: keep
  // heights within about 30 m of the grid minimum, as the real course is.
  const parts = makeCourse({ height: (x, z) => 40 + 0.03 * x - 0.02 * z + Math.sin(x / 9) * 0.4, minHeight: 25 });
  const plain = Uint16Array.from(parts.heights);
  for (const g of [parts.course.height.inner, parts.course.height.outer]) {
    const at = (i, j) => (i < 0 || j < 0 ? 0 : plain[g.offset + j * g.w + i]);
    for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
      const s = (at(i, j) - (at(i - 1, j) + at(i, j - 1) - at(i - 1, j - 1))) | 0;
      parts.heights[g.offset + j * g.w + i] = ((s << 1) ^ (s >> 31)) & 0xffff;
    }
  }
  parts.course.height.encoding = 'plane16';
  const w = await loadWorld('/d/', null, fakeFetch(dataFiles(parts)));
  for (const [x, z] of [[0, 0], [-100, -100], [37, -62], [100, 100], [-180, 150], [199, -199]]) {
    close(w.heightAt(x, z), 40 + 0.03 * x - 0.02 * z + Math.sin(x / 9) * 0.4, 0.02);
  }
});

const square = (cx, cz, half) => [[cx - half, cz - half], [cx + half, cz - half], [cx + half, cz + half], [cx - half, cz + half]];

test('spatial lookups preserve polygon priority, negative cell boundaries and updated collections', () => {
  const poly = square(-24, 0, 10);
  const cover = { id: 1, kind: 'carport', poly };
  const house = { id: 2, kind: 'house', poly, courtyards: [square(-24, 0, 2)] };
  const w = makeWorld({ buildings: [cover, house], zones: [{ poly: square(-64, 0, 9), name: 'first' }] });
  assert.equal(w.buildingAt(-24, 0), null);
  assert.equal(w.buildingAt(-24, 0, true).id, 1);
  for (const x of [-28, -20]) for (const z of [-4, 4]) assert.equal(w.buildingAt(x, z, true).id, 2);
  w.course.buildings.push({ id: 3, kind: 'house', poly: square(96, -80, 5) });
  assert.equal(w.buildingAt(96, -80).id, 3);
  assert.equal(w.safeZoneAt(-64, 0).name, 'first');
  w.course.zones = [{ poly: square(120, 50, 8), name: 'new' }];
  assert.equal(w.safeZoneAt(120, 50).name, 'new');
  assert.equal(w.safeZoneAt(-64, 0), null);
});

test('buildingAt finds the building under a point and roofHeightAt adds its ridge', () => {
  const w = makeWorld({ height: () => 30, buildings: [{ id: 7, poly: square(50, 50, 6), height: 3, ridge: 5.5, kind: 'house' }, { id: 8, poly: square(-80, 20, 10), height: 6, ridge: 6, kind: 'commercial' }] });
  assert.equal(w.buildingAt(50, 50).id, 7);
  assert.equal(w.buildingAt(-75, 25).id, 8);
  assert.equal(w.buildingAt(57, 50), null);
  assert.equal(w.buildingAt(0, 0), null);
  close(w.roofHeightAt(50, 50), 35.5);
  close(w.roofHeightAt(0, 0), 30);
});

test('waterAt reports the level and depth of water under a point, on water cells only', () => {
  const pond = square(20, -40, 15);
  const w = makeWorld({
    height: (x, z) => (Math.abs(x - 20) < 15 && Math.abs(z + 40) < 15 ? 28.5 : 30),
    paint: (x, z) => (Math.abs(x - 20) < 15 && Math.abs(z + 40) < 15 ? SURFACE.WATER : SURFACE.ROUGH),
    water: [{ poly: pond, level: 29.8, kind: 'pond' }],
  });
  const here = w.waterAt(20, -40);
  close(here.level, 29.8);
  close(here.depth, 1.3);
  assert.equal(here.kind, 'pond');
  assert.equal(w.waterAt(60, 60), null);
});

test('safeZoneAt names the protected place a point is in', () => {
  const w = makeWorld({ zones: [{ kind: 'school', name: 'Test School', poly: square(100, 100, 40) }] });
  assert.equal(w.safeZoneAt(110, 90).kind, 'school');
  assert.equal(w.safeZoneAt(0, 0), null);
});

test('treesNear returns the trees within a radius', () => {
  const trees = new Float32Array([10, 10, 12, 4, 0, 14, 10, 8, 3, 1, 150, -150, 20, 6, 0]);
  const w = makeWorld({ trees });
  assert.deepEqual(w.treesNear(11, 10, 6).sort(), [0, 1]);
  assert.deepEqual(w.treesNear(150, -150, 2), [2]);
  assert.deepEqual(w.treesNear(-100, 0, 30), []);
});

test('treesNear keeps column, row and record order with exact radius boundaries and a replaced tree buffer', () => {
  const trees = Float32Array.of(3, 4, 9, 2, 0, -3, 4, 7, 2, 0, 0, -5, 4, 1, 0,
    -4, -4, 8, 1, 0, -3, -4, 8, 1, 0, -1, -2, 9, 2, 0);
  const w = makeWorld({ trees });
  assert.deepEqual(w.treesNear(0, 0, 5), [4, 5, 1, 2, 0]);
  assert.deepEqual(w.treesNear(-1, -2, 0), [5]);
  w.trees = trees.slice();
  w.trees[0] = -40;
  assert.deepEqual(w.treesNear(-40, 4, 0), [0]);
});

// ---------- data v2: world surface at 1 m, the course's own surface at 0.5 m in a second file ----------

/** A v2-shaped data directory: 2 m outer heights, a 1 m world surface grid and a 0.5 m inner one. */
function v2Parts({ outerPaint = () => SURFACE.ROUGH, innerPaint = () => SURFACE.FAIRWAY } = {}) {
  const parts = makeCourse({ height: () => 10 });
  const { course } = parts;
  course.version = 2;
  const inner = course.height.inner;
  const outer = { x0: -200, z0: -200, cell: 2, w: 201, h: 201, offset: inner.w * inner.h };
  const heights = new Uint16Array(outer.offset + outer.w * outer.h);
  heights.set(parts.heights.subarray(0, outer.offset));
  heights.fill(10000, outer.offset);
  course.height.outer = outer;
  course.surface = { x0: -200, z0: -200, cell: 1, w: 400, h: 400 };
  course.surfaceInner = { x0: -50, z0: -50, cell: 0.5, w: 200, h: 200 };
  const world = new Uint8Array(400 * 400);
  for (let j = 0; j < 400; j++) for (let i = 0; i < 400; i++) world[j * 400 + i] = outerPaint(-200 + i + 0.5, -200 + j + 0.5);
  const fine = new Uint8Array(200 * 200);
  for (let j = 0; j < 200; j++) for (let i = 0; i < 200; i++) fine[j * 200 + i] = innerPaint(-50 + (i + 0.5) * 0.5, -50 + (j + 0.5) * 0.5);
  const files = dataFiles({ course, heights, surface: world });
  files['surface_inner.bin.gz'] = gzipSync(Buffer.from(fine.buffer));
  return files;
}

test('v2: surfaceAt reads the inner 0.5 m grid where it covers the point and the 1 m world grid elsewhere', async () => {
  const files = v2Parts({
    outerPaint: (x) => (x > 100 ? SURFACE.ROAD : SURFACE.ROUGH),
    innerPaint: (x, z) => (x > 10 && x < 10.5 && z > 0 && z < 0.5 ? SURFACE.GREEN : SURFACE.FAIRWAY),
  });
  const w = await loadWorld('/d/', null, fakeFetch(files));
  assert.equal(w.course.version, 2);
  assert.ok(w.surfaceInner instanceof Uint8Array);
  assert.equal(w.surfaceAt(10.25, 0.25), SURFACE.GREEN); // one 0.5 m cell, finer than the world grid
  assert.equal(w.surfaceAt(10.75, 0.25), SURFACE.FAIRWAY);
  assert.equal(w.surfaceAt(-49.9, 49.9), SURFACE.FAIRWAY);
  assert.equal(w.surfaceAt(-50.1, 0), SURFACE.ROUGH); // just outside the inner grid
  assert.equal(w.surfaceAt(150, 0), SURFACE.ROAD);
  assert.equal(w.surfaceAt(250, 0), SURFACE.OB);
});

test('the scenic elevation layer interpolates independently of playable heights', async () => {
  const grid = { file: 'scenic-height.bin.gz', x0: 200, z0: -2, cell: 4, offset: 0, w: 2, h: 2, min: 220, scale: 0.05 };
  const encoded = gzipSync(Buffer.from(new Uint16Array([20, 40, 60, 80]).buffer));
  const fetch = fakeFetch({ [grid.file]: encoded });
  const sampled = await loadScenicHeight('/d/', grid, fetch);
  close(sampled(200, -2), 221);
  close(sampled(202, 0), 222.5);
  await assert.rejects(loadScenicHeight('/d/', { ...grid, w: 3 }, fetch), WorldLoadError);
});

test('v2: a water cell that straddles a surveyed bank has water only inside the outline', async () => {
  const files = v2Parts({ outerPaint: x => x >= 120 && x < 127 ? SURFACE.WATER : SURFACE.ROUGH });
  const course = JSON.parse(files['course.json']);
  course.water = [{ poly: [[120.25, -3], [127, -3], [127, 3], [120.25, 3]], level: 11.4, kind: 'pond' }];
  files['course.json'] = JSON.stringify(course);
  const w = await loadWorld('/d/', null, fakeFetch(files));
  assert.equal(w.surfaceAt(120.1, 0), SURFACE.WATER);
  assert.equal(w.waterAt(120.1, 0), null);
  assert.equal(w.waterAt(120.5, 0)?.kind, 'pond');
  close(w.waterAt(124, 0).depth, 1.4);
});

test('v2: heights read the 2 m outer grid outside the inner region', async () => {
  const w = await loadWorld('/d/', null, fakeFetch(v2Parts()));
  close(w.heightAt(0, 0), 10);
  close(w.heightAt(150, -170), 10);
  close(w.heightAt(-199, 199), 10);
});

test('v2: progress reaches 1 over five files and a missing inner surface file is reported', async () => {
  const seen = [];
  await loadWorld('/d/', (f) => seen.push(f), fakeFetch(v2Parts()));
  assert.equal(seen.at(-1), 1);
  assert.ok(seen.every((f, i) => i === 0 || f >= seen[i - 1]));
  const files = v2Parts();
  delete files['surface_inner.bin.gz'];
  await assert.rejects(loadWorld('/d/', null, fakeFetch(files)), (err) => err instanceof WorldLoadError && err.file === 'surface_inner.bin.gz');
});

test('map progress waits for the expansion manifest and completes if that expansion is absent', async () => {
  const seen = [];
  const fetchBase = fakeFetch(v2Parts());
  let finishManifest;
  const expansion = new Promise(resolve => { finishManifest = resolve; });
  let baseReady;
  const base = new Promise(resolve => { baseReady = resolve; });
  const world = loadWorld('/d/', fraction => {
    seen.push(fraction);
    if (seen.length === 5) baseReady();
  }, url => url.endsWith('downtown/area.json') ? expansion : fetchBase(url), undefined, 'downtown/area.json');
  await base;
  assert.equal(seen.at(-1), 5 / 9);
  finishManifest(new Response(null, { status: 404 }));
  await world;
  assert.equal(seen.at(-1), 1);
});

test('a failed downtown manifest names downtown in the load error', async () => {
  const fetchBase = fakeFetch(v2Parts());
  const fetchMap = url => url.endsWith('downtown/area.json')
    ? Promise.resolve(new Response(null, { status: 503 })) : fetchBase(url);
  await assert.rejects(loadWorld('/d/', null, fetchMap, 'green-hills/area.json', 'downtown/area.json'),
    err => err instanceof WorldLoadError && err.file === 'downtown/area.json');
});

test('v1 data never asks for the v2 inner surface file', async () => {
  const asked = [];
  const base = fakeFetch(dataFiles());
  const w = await loadWorld('/d/', null, (url) => { asked.push(String(url)); return base(url); });
  assert.equal(w.surfaceInner, null);
  assert.ok(!asked.some((u) => u.includes('surface_inner')));
});

test('the real v2 data loads and answers queries on and off the course', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  const dir = new URL('../../public/golf/data2/', import.meta.url);
  if (!existsSync(new URL('course.json', dir))) return;
  const fsFetch = async (url) => new Response(readFileSync(new URL(String(url).split('/').pop(), dir)));
  const w = await loadWorld('/d/', null, fsFetch);
  assert.equal(w.course.version, 2);
  for (const [x, z] of [[0, 0], [160, 215], [-47, 1100], [-100, -1400], [500, -1800]]) {
    const h = w.heightAt(x, z);
    assert.ok(h > 150 && h < 320, `height ${h} at ${x},${z}`);
    const s = w.surfaceAt(x, z);
    assert.ok(s >= 0 && s <= SURFACE.OB);
  }
  assert.equal(w.surfaceAt(-2000, 0), SURFACE.OB);
});
