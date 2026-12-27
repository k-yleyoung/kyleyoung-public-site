// The ponds, the old river channel and the lowland south of town (land-water.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { edgeDistance, fitLandWater, outerWaterBed, scannedGround } from '../../public/golf/js/land-water.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld(data.href, null, async url => new Response(await readFile(new URL(url))));
const still = w.course.water.filter(o => o.kind !== 'pool' && Number.isFinite(o.level));

test('every pond and lake has a bed under its water and ground at its shore', () => {
  assert.ok(still.length >= 65);
  for (const { poly, level } of still) {
    const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]);
    let deepest = -Infinity, inside = 0, high = 0;
    for (let z = Math.min(...zs); z < Math.max(...zs); z += 3) for (let x = Math.min(...xs); x < Math.max(...xs); x += 3) {
      if (!w.inBounds(x, z) || !pointInPolygon(x, z, poly)) continue;
      const depth = level - w.heightAt(x, z);
      inside++;
      deepest = Math.max(deepest, depth);
      if (depth < -0.5) high++;
    }
    if (!inside) continue;
    assert.ok(deepest > 0.6, `the pond at ${xs[0]}, ${zs[0]} is ${deepest.toFixed(2)} m deep`);
    assert.ok(high <= 0.06 * inside, `${high} of ${inside} spots of the pond at ${xs[0]}, ${zs[0]} lie above its water`);
  }
});

test('the ponds seen on the photos and the old river channel are water', () => {
  for (const [x, z, level] of [[4337, 1517, 231.8], [5265, 964, 228.33], [4342, 1972, 231.36], [-1168, -1390, 235.31], [-499, -2477, 240.37],
    [-2369, 1323, 220.42], [-804, -2579, 243.98], [-690, 4515, 207.39], [-754, 4302, 207.39], [-840, 3560, 209.3], [-590, 3706, 209.02]]) {
    const water = w.waterAt(x, z);
    assert.equal(water?.level, level, `${x}, ${z}`);
    assert.ok(water.depth > 0.9);
    assert.equal(w.surfaceAt(x, z), SURFACE.WATER);
  }
  // Dry land: the island in the channel, and the bean fields by the medical centre, dark as a lake on the photo.
  for (const [x, z] of [[-800, 4390], [-400, -1450], [-560, -1230]]) assert.equal(w.waterAt(x, z), null);
});

test('no road, building or new tree stands in the added water', () => {
  const added = still.slice(-21);
  for (const { poly } of added) {
    for (const b of w.course.buildings) assert.ok(!b.poly.some(([x, z]) => pointInPolygon(x, z, poly)), `${b.kind} in the pond at ${poly[0]}`);
    for (const r of w.course.roads) assert.ok(!r.pts.some(([x, z]) => pointInPolygon(x, z, poly)), `${r.name || r.kind} runs into the pond at ${poly[0]}`);
  }
});

test('no tree stands in water, and water past the playable land has a bed', () => {
  let trees = 0;
  for (let i = 0; i < w.trees.length; i += 5) {
    if (!w.trees[i + 3]) continue;
    trees++;
    assert.notEqual(w.surfaceAt(w.trees[i], w.trees[i + 1]), SURFACE.WATER, `tree in water at ${w.trees[i]}, ${w.trees[i + 1]}`);
  }
  assert.ok(trees > 50000);
  const bed = outerWaterBed(w);
  assert.ok(bed(-1206, 4340) < 206.2);
  assert.ok(Math.abs(bed(-1206, 3700) - 207.9) < 0.01, 'the pond west of the winding channel');
  assert.equal(bed(-1206, 3500), Infinity);
  assert.equal(bed(4337, 1517), Infinity); // a pond on playable land has its bed in the ground itself
});

test('the river bottom lies below the highway banks, with no step to the next survey', () => {
  for (const [x, z] of [[-900, 3700], [-700, 4150], [-300, 4200], [500, 4200]]) {
    const y = w.heightAt(x, z);
    assert.ok(y > 207 && y < 211.5, `${x}, ${z}: ${y}`);
  }
  assert.ok(w.heightAt(215, 3960) > 217, 'the bridge approach of US 65 keeps its height');
  // Nothing is left standing on the old flat but the expressway's own bank.
  const trunk = w.course.roads.filter(r => r.kind === 'trunk' || r.kind === 'trunk_link').flatMap(r => r.pts.slice(1).map((p, i) => [r.pts[i], p]));
  const byTrunk = (x, z) => trunk.some(([a, b]) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) < 40;
  });
  let posts = 0;
  for (let x = -1100; x < 1300; x += 14) for (let z = 3700; z < 4300; z += 14) {
    const y = w.heightAt(x, z);
    if (Math.abs(y - 213) < 0.004 && !byTrunk(x, z)) posts++;
  }
  assert.ok(posts < 25, `${posts} spots are still at the level of the cut`);
  for (let x = -900; x < 850; x += 50) for (let z = 4290; z < 4340; z += 2) {
    const step = Math.abs(w.heightAt(x, z + 2) - w.heightAt(x, z));
    const shore = [[0, 0], [0, 2], [0, 8], [0, -6], [6, 0], [-6, 0]].some(([dx, dz]) => w.waterAt(x + dx, z + dz));
    if (!shore) assert.ok(step < 1.2, `${step.toFixed(2)} m step at ${x}, ${z}`);
  }
});

test('where the laser scan has ground, the river bottom lies on it', () => {
  let nodes = 0, close = 0;
  for (let r = 0; r < 95; r++) for (let c = 0; c < 135; c++) {
    const y = scannedGround(c, r);
    if (Number.isNaN(y)) continue;
    nodes++;
    if (Math.abs(w.heightAt(-688 + c * 8, 3352 + r * 8) - y) < 0.3) close++;
  }
  assert.ok(nodes > 1500);
  assert.ok(close > 0.95 * nodes, `${close} of ${nodes} measured points`);
  // Ground beside homes on Gilbert Street, 5th Avenue and Old Highway 36, from the scan.
  for (const [x, z, y] of [[-354, 4056, 212.1], [-564, 3530, 211.1], [-529, 3448, 212.5], [-267, 3718, 212.6], [-10, 3950, 212.2]]) {
    assert.ok(Math.abs(w.heightAt(x, z) - y) < 0.5, `${x}, ${z}: ${w.heightAt(x, z).toFixed(2)}, measured ${y}`);
  }
});

test('Old Highway 36 runs level onto its creek bridge', () => {
  for (let x = -800; x < -660; x += 2) {
    const z = x < -746 ? 3836 - 3 * (x + 850) / 104 : x < -709 ? 3833 - 2 * (x + 746) / 37 : 3831;
    const rise = Math.abs(w.heightAt(x + 2, z) - w.heightAt(x, z));
    assert.ok(rise < 0.09, `${rise.toFixed(2)} m in 2 m at ${x}`);
  }
  assert.ok(w.heightAt(-727, 3832) - w.terrainHeightAt(-727, 3832) > 1, 'the creek passes below the deck');
});

test('no wall in the river bottom hangs above the ground', () => {
  let homes = 0;
  for (const b of w.course.buildings) {
    if (!b.poly.some(([x, z]) => x > -1472 && x < 1376 && z > 2512 && z < 4328)) continue;
    // Walls reach 0.6 m below a building's lowest corner (houses.js).
    const lowest = Math.min(...b.poly.map(p => w.heightAt(p[0], p[1])));
    if (lowest > 214.5) continue;
    homes++;
    b.poly.forEach(([x, z], i) => {
      const [u, v] = b.poly[(i + 1) % b.poly.length];
      for (let t = 0; t < 1; t += 0.05) assert.ok(w.heightAt(x + (u - x) * t, z + (v - z) * t) > lowest - 0.6, `building ${b.id}`);
    });
  }
  assert.ok(homes > 30);
});

test('water is fitted once, and never on incomplete data', () => {
  const copy = { ...w.course }, heights = w.heights.slice(), land = w.surface.slice();
  fitLandWater(copy, land, pointInPolygon, heights);
  assert.equal(copy.water.length, w.course.water.length);
  const bare = { ...w.course, water: [] };
  fitLandWater(bare, land, pointInPolygon, heights);
  assert.equal(bare.water.length, 0);
  // The town without its outer districts has a smaller height grid: ponds beyond it are left alone.
  const town = { ...w.course, outerEastAtlas: undefined, water: w.course.water.slice(0, 20) };
  fitLandWater(town, land, pointInPolygon, heights);
  assert.equal(town.water.length, 20);
});

test('edge distance grows from the nearest open cell', () => {
  const d = edgeDistance(Uint8Array.from([0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0]), 5, 3, 2);
  assert.deepEqual([...d.slice(5, 10)], [0, 2, 4, 2, 0]);
});

test('edge distance is the shortest way over sides and corners, to the last bit of each step', () => {
  let seed = 11;
  const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  for (const [w, h, open] of [[1, 9, .3], [9, 1, .3], [40, 31, .02], [23, 57, .2], [30, 30, 0]]) {
    const mask = Uint8Array.from({ length: w * h }, () => random() < open ? 0 : 1), want = Float32Array.from(mask, v => v ? 1e9 : 0);
    const near = (i, c, j, to, up, a) => { if (to < 0 || to >= w || up < 0 || up >= h) return; const v = want[up * w + to] + a; if (v < want[i]) want[i] = v; };
    for (let j = 0, i = 0; j < h; j++) for (let c = 0; c < w; c++, i++) if (want[i]) { near(i, c, j, c - 1, j, 2); near(i, c, j, c, j - 1, 2); near(i, c, j, c - 1, j - 1, 2.8284); near(i, c, j, c + 1, j - 1, 2.8284); }
    for (let j = h - 1, i = w * h - 1; j >= 0; j--) for (let c = w - 1; c >= 0; c--, i--) if (want[i]) { near(i, c, j, c + 1, j, 2); near(i, c, j, c, j + 1, 2); near(i, c, j, c + 1, j + 1, 2.8284); near(i, c, j, c - 1, j + 1, 2.8284); }
    assert.deepEqual(edgeDistance(mask, w, h, 2), want, `${w} x ${h}`);
  }
});
