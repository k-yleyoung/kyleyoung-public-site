// Round-three ground cover: photo-matched lawn grade, rare bare soil, tall grass on rural
// verges and banks, and thickets under tree rows away from town.
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { LAWN, MAT_GROUND_GLSL } from '../../public/golf/js/mat-ground.js';
import { LAWN_FIELDS } from '../../public/golf/js/lawn-ground.js';
import { TALL, TALL_RANGE, createTallGrass, groundContext, tallGrassAtlas, tallPlant } from '../../public/golf/js/grass.js';
import { pavingAt, scalarGLSL } from './paving-tile.mjs';
import { THICKET_RANGE, createThickets, thicketChunk } from '../../public/golf/js/veg-hedges.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// JS mirror of matHash (mat-pbr.js) and mtNoise (mat-ground.js).
function matHash(x, y) {
  const qx = (Math.floor(x) + 65536) >>> 0, qy = (Math.floor(y) + 65536) >>> 0;
  let h = (Math.imul(qx, 1597334677) ^ Math.imul(qy, 3812015801 | 0)) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0; h = Math.imul(h, 0x7feb352d) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0; h = Math.imul(h, 0x846ca68b) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967295;
}
function mtNoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = matHash(ix, iy), b = matHash(ix + 1, iy), c = matHash(ix, iy + 1), d = matHash(ix + 1, iy + 1);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

// The turf atlas as a random lattice: mean .5, deviation .2, like the average of two hashes.
const atlas = (x, y, k) => (matHash(Math.floor(x) + 977 * k, Math.floor(y)) + matHash(Math.floor(x), Math.floor(y) + 1237 * k)) / 2;
function field(x, y, k) { // mtField (lawn-ground.js)
  let fx = x - Math.floor(x), fy = y - Math.floor(y);
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return (atlas(x, y, k) * (1 - fx) + atlas(x + 1, y, k) * fx) * (1 - fy) + (atlas(x, y + 1, k) * (1 - fx) + atlas(x + 1, y + 1, k) * fx) * fy;
}

const toSrgb = c => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
function hueSat(rgb) {
  const [r, g, b] = rgb.map(toSrgb), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  const hue = mx === g ? 60 * (b - r) / d + 120 : mx === r ? 60 * (g - b) / d : 240 + 60 * (r - g) / d;
  return { hue, sat: d / mx, value: mx };
}

test('lawn grade targets the photos: a light yellow-green family between lush and cured', () => {
  const base = hueSat(LAWN.base), lush = hueSat(LAWN.lush), cured = hueSat(LAWN.cured);
  assert.ok(base.hue > 60 && base.hue < 78, `base hue ${base.hue}`);
  assert.ok(lush.hue > base.hue && cured.hue < base.hue, 'variation runs from lush to cured through the base');
  for (const tone of [base, lush, cured]) {
    assert.ok(tone.sat > 0.4 && tone.sat < 0.6, `saturation ${tone.sat}`);
    assert.ok(tone.value > 130 && tone.value < 160, `value ${tone.value}`);
  }
  assert.ok(LAWN.keep > 0.5 && LAWN.keep <= 1 && LAWN.stripe > 0 && LAWN.stripe <= 0.15 && LAWN.open > 0.5 && LAWN.open <= 1);
});

test('the grass grade runs on every ground layer before wetness, sparing soil, paving, crops and golf turf', () => {
  const glsl = MAT_GROUND_GLSL;
  const wet = glsl.slice(glsl.indexOf('void matGroundWet('));
  assert.ok(wet.indexOf('matGroundTurf(col, hard);') < wet.indexOf('#ifdef MAT_OFF'), 'grade before the compiled-out path');
  const turf = glsl.slice(glsl.indexOf('void matGroundTurf('), glsl.indexOf('// Lots and hard standing'));
  assert.ok(turf.indexOf('dFdx(p)') < turf.indexOf('return;'), 'derivatives before any early return');
  for (const guard of ['(1.0 - hard)', '(1.0 - mtBare)', 'mtGolfTurf(p)']) assert.ok(turf.includes(guard), guard);
  const golf = glsl.slice(glsl.indexOf('float mtGolfTurf('), glsl.indexOf('void matGroundTurf('));
  assert.ok(golf.indexOf('#ifndef OUTER') < golf.indexOf('tM0') && golf.includes('#ifdef GOLF_MATERIALS'));
  assert.ok(/#ifdef GROUND_COVER[\s\S]*tCover[\s\S]*\.b\);/.test(turf), 'crop fields keep the field colour');
  assert.ok(!/uniform\s+\w+\s+(uWorld|uInner|tM0|tM2|tCover)/.test(glsl), 'masks and cover come from the host shader');
});

test('lot oil stains stay small and skip ground the cover map calls vegetation', () => {
  const lot = MAT_GROUND_GLSL.slice(MAT_GROUND_GLSL.indexOf('vec3 matGroundLot('), MAT_GROUND_GLSL.indexOf('void matGroundWet('));
  assert.match(lot, /#ifdef GROUND_COVER[\s\S]*tCover[\s\S]*oil \*= 1\.0 - smoothstep/);
  // The shader's own formula on its own tile, over four squares of 36 m.
  const oil = scalarGLSL(`return ${/float oil = ([^;]+);/.exec(lot)[1]};`), N = 450, step = 0.08;
  let stained = 0, largest = 0;
  for (const [x, z] of [[0, 0], [300, -700], [-900, 1400], [1200, 2100]]) {
    const map = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) stained += map[j * N + i] = oil(pavingAt(x + i * step, z + j * step)) > 0.5;
    for (let q = 0; q < N * N; q++) if (map[q]) {
      const open = [q], box = [N, 0, N, 0];
      map[q] = 0;
      while (open.length) {
        const p = open.pop(), i = p % N, j = (p - i) / N;
        box[0] = Math.min(box[0], i); box[1] = Math.max(box[1], i); box[2] = Math.min(box[2], j); box[3] = Math.max(box[3], j);
        for (const [a, b] of [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]]) if (a >= 0 && b >= 0 && a < N && b < N && map[b * N + a]) { map[b * N + a] = 0; open.push(b * N + a); }
      }
      largest = Math.max(largest, (box[1] - box[0] + 1) * step, (box[3] - box[2] + 1) * step);
    }
  }
  const share = stained / (4 * N * N);
  assert.ok(share > 0.003 && share < 0.04, `stained share ${share}`);
  assert.ok(largest < 1.5, `the largest stain is ${largest} m`);
  const [, r, g, b, strength] = /ground \*= mix\(vec3\(1\.0\), vec3\(([\d.]+), ([\d.]+), ([\d.]+)\), oil \* ([\d.]+)\);/.exec(lot).map(Number);
  for (const channel of [r, g, b]) assert.ok((1 - channel) * strength <= 0.21, 'faint');
});

test('bare soil in lawns is rare and small (was blotches over a tenth of the yard)', () => {
  let bareNew = 0, bareOld = 0, n = 0;
  for (let x = 0; x < 400; x += 0.7) {
    for (let y = 0; y < 400; y += 0.7) {
      // matGroundLawn (mat-ground.js) in the open: patch fields, tufts and blades of the turf atlas.
      const wide = field(x / LAWN_FIELDS.wide, y / LAWN_FIELDS.wide, 5), u = 0.891 * x - 0.454 * y, v = 0.454 * x + 0.891 * y;
      const tuft = atlas(x * 7, y * 7, 40) - 0.5, blade = atlas(x * 90, y * 90, 50) - 0.5;
      const close = k => field(u / LAWN_FIELDS.close, v / LAWN_FIELDS.close, k) + 0.42 * tuft;
      const shape = 0.45 * wide + 0.40 * close(20) + 0.15 * close(30) - 0.035 + 0.13 * tuft - 0.12 * blade;
      if (0.8 * smooth(0.755, 0.845, shape) > 0.4) bareNew++;
      const old = mtNoise(x * 0.21 + 3, y * 0.21 + 3) * 0.55 + mtNoise(x * 0.9 + 11, y * 0.9 + 11) * 0.3 + mtNoise(x * 3.7, y * 3.7) * 0.15;
      if (smooth(0.63, 0.77, old) > 0.5) bareOld++;
      n++;
    }
  }
  // The mirror must follow the shader.
  assert.match(MAT_GROUND_GLSL, /0\.45 \* mtWide\.b \+ 0\.40 \* mtClose\.b \+ 0\.15 \* mtClose\.r \+ 0\.12 \* crown - 0\.035/);
  assert.match(MAT_GROUND_GLSL, /shape \+= 0\.13 \* mtTufts\.r - 0\.12 \* mtBroad\.r/);
  assert.match(MAT_GROUND_GLSL, /0\.8 \* smoothstep\(0\.755, 0\.845, shape\)/);
  assert.ok(bareNew > 0);
  assert.ok(bareNew / n < 0.01, `bare share ${bareNew / n}`);
  assert.ok(bareOld / n > 5 * bareNew / n, `old ${bareOld / n} vs new ${bareNew / n}`);
});

// A highway with a house-lined street north of it, a pond, a swimming pool, a railway, a
// park, a surveyed lawn and a row of trees across open land.
function townEdge({ rowZ = -150 } = {}) {
  const buildings = [];
  for (let x = -200; x <= 200; x += 25) buildings.push({ poly: [[x, 315], [x + 10, 315], [x + 10, 325], [x, 325]] });
  const trees = [];
  for (let k = 0; k < 8; k++) trees.push(-60 + 9 * k, rowZ + (k % 2), 9, 3.5, 0);
  const t = new Float32Array(trees);
  return {
    course: {
      roads: [{ kind: 'primary', width: 8, pts: [[-600, 0], [600, 0]] }, { kind: 'residential', width: 7, pts: [[-600, 300], [600, 300]] }],
      buildings,
      water: [{ kind: 'pond', poly: [[400, -200], [440, -200], [440, -160], [400, -160]] },
        { kind: 'pool', poly: [[-400, -500], [-390, -500], [-390, -490], [-400, -490]] }],
      railway: [{ pts: [[-600, -400], [600, -400]] }],
      mownLawns: [{ bounds: [-100, 20, -60, 40], spacing: 1.4 }],
      places: [{ pos: [0, -280], kind: 'park' }],
    },
    trees: t,
    treesNear(x, z, r) {
      const out = [];
      for (let n = 0; n < t.length / 5; n++) if (Math.hypot(t[n * 5] - x, t[n * 5 + 1] - z) <= r) out.push(n);
      return out;
    },
    streetSurfaceAt: (x, z) => (Math.abs(z) < 4 || Math.abs(z - 300) < 3.5 ? SURFACE.ROAD : SURFACE.ROUGH),
    heightAt: () => 0,
  };
}

// Pasture along the north side of the highway; the south side has none.
const PASTURE = { kind: 'pasture', minX: -300, minZ: 12, maxX: 300, maxZ: 120, poly: [[-300, 12], [300, 12], [300, 120], [-300, 120]] };
const groundOf = world => groundContext(world, { fields: [PASTURE] });

test('long grass grows in rural ditches, on banks and by the railway, not in town or mown ground', () => {
  const ctx = groundOf(townEdge());
  const at = (x, z, field = 0) => tallPlant(ctx, x, z, 0.3, 0.5, field);
  assert.ok(at(0, 7), 'highway ditch past the mown shoulder');
  assert.equal(at(0, -7), null, 'mown verge where no pasture lies behind it');
  assert.equal(at(0, 4.6), null, 'mown shoulder strip');
  assert.equal(at(0, 290), null, 'town street verge in front of the houses');
  assert.equal(at(-80, 30), null, 'surveyed mown lawn');
  assert.equal(at(420, -201)?.cell, TALL.REEDS, 'reeds at the pond edge');
  assert.equal(at(-395, -501), null, 'not around a swimming pool');
  assert.ok(at(0, -405), 'rail corridor');
  assert.ok(at(300, -300, 1), 'open land well away from houses');
  assert.equal(at(0, -290, 1), null, 'park grounds stay mown');
  assert.equal(at(100, 250, 1), null, 'no meadow within 100 m of a row of houses');
});

test('tall grass atlas: tussocks with a ragged dome, flowers and cattails in their cells', () => {
  const a = tallGrassAtlas(), size = 512;
  assert.equal(a, tallGrassAtlas(), 'painted once');
  const cover = (x0, x1, y0, y1) => {
    let n = 0, c = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { c += a[(y * size + x) * 4] > 127 ? 1 : 0; n++; }
    return c / n;
  };
  const middle = cover(96, 160, 60, 200), side = cover(8, 30, 60, 200);
  assert.ok(middle > 2 * side, `middle ${middle} side ${side}`);
  const codes = new Set();
  for (let i = 3; i < a.length; i += 4) if (a[i - 3] > 127) codes.add(a[i]);
  for (const code of [0, 60, 120, 200, 250]) assert.ok(codes.has(code), `code ${code}`);
});

test('thickets fill tree rows in open country and stay out of town and off paving', () => {
  const world = townEdge();
  const ctx = groundContext(world);
  const ci = Math.floor(-30 / 32), cj = Math.floor(-150 / 32);
  let clumps = [];
  for (const i of [ci - 1, ci, ci + 1]) for (const j of [cj - 1, cj, cj + 1]) clumps.push(...thicketChunk(world, ctx, i, j));
  assert.ok(clumps.length / 5 >= 20, `${clumps.length / 5} clumps under the row`);
  for (let k = 0; k < clumps.length; k += 5) {
    assert.ok(Math.abs(clumps[k + 1] + 150) < 6, 'clumps hug the row');
    assert.ok(clumps[k + 3] >= 1 && clumps[k + 3] <= 4, 'brush and sapling heights');
  }
  const paved = [];
  for (const i of [ci - 1, ci, ci + 1]) paved.push(...thicketChunk(world, ctx, i, cj, { skip: () => true }));
  assert.equal(paved.length, 0, 'nothing on paved ground');
  // The same row in the back gardens of the street: lawn under the trees, no brush.
  const town = townEdge({ rowZ: 345 });
  const townCtx = groundContext(town);
  const inTown = [];
  for (const i of [ci - 1, ci, ci + 1]) for (const j of [10, 11]) inTown.push(...thicketChunk(town, townCtx, i, j));
  assert.equal(inTown.length, 0, 'yard trees keep mown grass beneath');
  // Pond banks get brush; the swimming pool does not.
  const bank = [...thicketChunk(world, ctx, 12, -7), ...thicketChunk(world, ctx, 13, -7)];
  assert.ok(bank.length > 0, 'pond bank brush');
  assert.equal(thicketChunk(world, ctx, -13, -16).length, 0, 'no brush at a pool');
});

test('tall grass and thicket layers: one draw each, nearest first, culled from the air', () => {
  const world = townEdge();
  const ctx = groundOf(world);
  const common = { uNight: { value: 0 }, uCloud: { value: 0 } };
  const tall = createTallGrass(world, ctx, common);
  const brush = createThickets(world, ctx, common, { capacity: 12 });
  try {
    tall.update(0, 10, 1.7);
    assert.ok(tall.mesh.count > 50 && tall.mesh.visible, `${tall.mesh.count} cards`);
    assert.ok(tall.mesh.geometry.index.count / 3 === 4, 'two crossed cards per instance');
    tall.update(0, 10, 60);
    assert.equal(tall.mesh.visible, false, 'not drawn from a helicopter');
    brush.update(-30, -140, 1.7);
    assert.equal(brush.mesh.count, 12, 'capacity bounds the layer');
    const m = brush.mesh.instanceMatrix.array;
    // With a full buffer the nearest chunks are the ones kept.
    for (let k = 0; k < 12; k++) assert.ok(Math.hypot(m[k * 16 + 12] + 30, m[k * 16 + 14] + 140) < 45);
    assert.ok(TALL_RANGE <= 60 && THICKET_RANGE <= 150);
  } finally {
    tall.dispose();
    brush.dispose();
  }
});

test('a jump lays the plants out over some frames, nearest first, and ends with the same plants', () => {
  const world = townEdge(), ctx = groundOf(world), common = { uNight: { value: 0 }, uCloud: { value: 0 } };
  const now = performance.now;
  for (const [make, from, to, built] of [[createTallGrass, [400, 700], [-30, 10], 'tallBuilt'], [createThickets, [600, 900], [-30, -150], 'thicketBuilt']]) {
    const layer = make(world, ctx, common), fresh = make(world, ctx, common);
    try {
      layer.update(...from, 1.7);
      fresh.update(...to, 1.7);
      let t = 0; // a slow computer: every look at the clock is a millisecond later
      performance.now = () => t++;
      const steps = [];
      do { const had = layer.stats()[built]; layer.update(...to, 1.7); steps.push(layer.stats()[built] - had); } while ((steps.length < 2 || steps.at(-1)) && steps.length < 200); // the frame of the jump has enough to do
      performance.now = now;
      assert.ok(Math.max(...steps) <= 6 && steps.length > 5, `${steps} chunks a frame`);
      assert.ok(fresh.mesh.count > 10);
      assert.equal(layer.mesh.count, fresh.mesh.count);
      assert.deepEqual(layer.mesh.instanceMatrix.array.slice(0, layer.mesh.count * 16), fresh.mesh.instanceMatrix.array.slice(0, fresh.mesh.count * 16));
    } finally {
      performance.now = now;
      layer.dispose(); fresh.dispose();
    }
  }
});

test('new ground under plants that stand: only those are laid out again, a little per frame, and none goes missing meanwhile', () => {
  const world = townEdge(), ctx = groundOf(world);
  const common = { uNight: { value: 0 }, uCloud: { value: 0 } };
  let paved = false; // what the map says east of this line, once the rest of it has come
  const LINE = -32, skip = x => paved && x > LINE;
  const tall = createTallGrass(world, ctx, common, { skip }), brush = createThickets(world, ctx, common, { skip });
  const now = performance.now;
  try {
    for (const [layer, z, count, chunks, built] of [[tall, 10, 'tallGrass', 'tallChunks', 'tallBuilt'], [brush, -150, 'thicketClumps', 'thicketChunks', 'thicketBuilt']]) {
      paved = false;
      layer.update(-30, z, 1.7);
      const before = layer.stats(), east = () => { let n = 0; for (let k = 0; k < layer.mesh.count; k++) n += layer.mesh.instanceMatrix.array[k * 16 + 12] > LINE; return n; };
      const standing = east();
      assert.ok(before[count] > standing && standing > 5, `${before[count]} plants, ${standing} east`);
      layer.forget(5000, 5000, 6000, 6000);
      layer.update(-30, z, 1.7);
      assert.equal(layer.stats()[built], before[built], 'ground elsewhere changes nothing here');
      paved = true;
      layer.forget(LINE, -1000, 1000, 1000);
      let t = 0; // a slow computer: every look at the clock is a millisecond later
      performance.now = () => t++;
      let last = standing, most = 0;
      for (let frame = 0; frame < 200; frame++) {
        const laid = layer.stats()[built];
        layer.update(-30, z, 1.7);
        assert.ok(east() <= last, 'old plants stand until their ground is done');
        last = east();
        most = Math.max(most, layer.stats()[built] - laid);
      }
      performance.now = now;
      const after = layer.stats();
      assert.equal(last, 0);
      assert.ok(most <= 3, `${most} chunks in one frame`);
      assert.equal(after[chunks], before[chunks]);
      assert.ok(after[built] - before[built] < before[chunks], 'the west is kept');
      assert.equal(after[count], before[count] - standing);
    }
  } finally {
    performance.now = now;
    tall.dispose();
    brush.dispose();
  }
});
