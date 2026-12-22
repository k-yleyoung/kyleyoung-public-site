// Lawns: yards that differ at the property line (lawn-profiles.js), and the blades round the
// player (grass.js) that take the ground's own colour (lawn-ground.js), thin out without a
// ring and grow long and ragged where a mower does not reach.
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { LAWN_TONE_GLSL } from '../../public/golf/js/lawn-ground.js';
import { neighborhoodGround, yardDryness, yardIndex } from '../../public/golf/js/lawn-profiles.js';
import { MAT_GROUND_GLSL } from '../../public/golf/js/mat-ground.js';
import { atlasPixels, createLawnBlades, lawnMask } from '../../public/golf/js/grass.js';

const square = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];

// ---------------------------------------------------------------- yards

test('over half the yards are green, a third mixed, one in ten dry, and each keeps its own', () => {
  const seen = { 0: 0, 0.5: 0, 1: 0 };
  for (let id = 1; id <= 4000; id++) seen[yardDryness({ id })]++;
  assert.ok(Math.abs(seen[0] / 4000 - 0.55) < 0.04, `green ${seen[0]}`);
  assert.ok(Math.abs(seen[0.5] / 4000 - 0.36) < 0.04, `mixed ${seen[0.5]}`);
  assert.ok(Math.abs(seen[1] / 4000 - 0.09) < 0.03, `dry ${seen[1]}`);
  assert.equal(yardDryness({ id: 'way/77' }), yardDryness({ id: 'way/77' }));
  assert.equal(yardDryness({}), 0);
});

const idOf = dry => { for (let id = 1; ; id++) if (yardDryness({ id }) === dry) return id; };
// A green and a dry yard side by side, 16 m between the walls.
function twoYards() {
  return {
    course: { buildings: [
      { kind: 'house', id: idOf(0), poly: square(-28, 0, 20, 10) },
      { kind: 'house', id: idOf(1), poly: square(8, 0, 20, 10) },
    ] },
    surfaceAt: () => SURFACE.ROUGH,
  };
}

test('the lawn changes at the property line, within two metres', () => {
  const world = twoYards(), out = {};
  const index = yardIndex(world);
  assert.equal(yardIndex(world), index, 'one index per world');
  const dry = x => index.at(x, 5, out).dry;
  assert.equal(dry(-3), 0);
  assert.equal(dry(3), 1);
  assert.equal(dry(0), 0.5);
  let last = 0;
  for (let x = -3; x <= 3; x += 0.1) { const d = dry(x); assert.ok(d >= last - 1e-9 && d - last < 0.12, `step at ${x}`); last = d; }
  assert.equal(index.at(-7, 5, out).wall, 1);
  assert.equal(index.at(-7, 5, out).home, 1);
});

test('the two yard bytes give the dryness back from the wall to the edge of the grounds', () => {
  const world = twoYards(), paint = neighborhoodGround(world), out = {}, bytes = new Uint8Array(2);
  for (let x = -27; x <= 27; x += 1.5) {
    for (const z of [-1, -4, -9, 11, 14]) {
      bytes.fill(0);
      paint(x, z, bytes, 0);
      const { dry } = yardIndex(world).at(x, z, out);
      const back = Math.min(bytes[1] / 51, (255 - bytes[0]) / 76); // mat-ground.js mtLot
      assert.ok(Math.abs(back - dry) < 0.03, `${x},${z}: ${back} for ${dry}`);
    }
  }
});

// ---------------------------------------------------------------- blades

// Canvas stand-in: atlases of one colour, and drawing calls that do nothing.
function canvas() {
  let image = null;
  const known = {
    drawImage(source) { image = source; },
    getImageData(x, y, w, h) {
      const data = new Uint8ClampedArray(w * h * 4);
      if (image?.colour) for (let i = 0; i < data.length; i++) data[i] = image.colour[i % 4];
      return { data, width: w, height: h };
    },
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    measureText: () => ({ width: 1 }),
  };
  const nothing = new Proxy(() => nothing, { get: () => nothing });
  const ctx = new Proxy(known, { get: (o, k) => o[k] ?? (() => nothing), set: () => true });
  return { width: 1, height: 1, getContext: () => ctx };
}

const WALK = { x0: 14, x1: 15.2 };
/** A home at 0,0 .. 10,8 with a walk past it, a tree, and grass all round. */
function yard({ finish = [0, 0, 128, 255], cover = [0, 0, 0, 255], mownLawns = [], golf = false } = {}) {
  const world = {
    heights: 0,
    bounds: { minX: -64, minZ: -64, maxX: 64, maxZ: 64 },
    course: { buildings: [{ kind: 'house', id: 1, poly: square(0, 0, 10, 8) }], roads: [], water: [], railway: [], mownLawns },
    trees: new Float32Array([5, 14, 9, 3, 0]),
    treesNear: (x, z, r) => Math.hypot(5 - x, 14 - z) < r ? [0] : [],
    heightAt(x, z) { this.heights++; return 0.05 * x; },
    inProperty: () => golf,
    surfaceAt: (x, z) => x > 0 && x < 10 && z > 0 && z < 8 ? SURFACE.BUILDING : SURFACE.ROUGH,
    streetSurfaceAt(x, z) { return x > WALK.x0 && x < WALK.x1 ? SURFACE.PATH : this.surfaceAt(x, z); },
  };
  const texture = colour => ({ version: 1, image: { width: 128, height: 128, colour } });
  return { world, tex: { cover: texture(cover), finish: texture(finish), shade: null } };
}
function sow(options, x = 12, z = 4, blades = {}) {
  const had = globalThis.document;
  globalThis.document = { createElement: canvas };
  try {
    const { world, tex } = yard(options);
    const grass = createLawnBlades(world, tex, blades);
    grass.update(x, z, 1.7);
    return { grass, world, tufts: () => read(grass.blades) };
  } finally { if (had === undefined) delete globalThis.document; else globalThis.document = had; }
}
function read(mesh) {
  const m = mesh.instanceMatrix.array, a = mesh.geometry.attributes.aBlade.array;
  return Array.from({ length: mesh.count }, (_, k) => ({
    x: m[16 * k + 12], y: m[16 * k + 13], z: m[16 * k + 14], tall: m[16 * k + 5],
    lean: [m[16 * k + 4], m[16 * k + 6]], axis: m[16 * k], rise: m[16 * k + 1], type: a[4 * k], dry: a[4 * k + 1], reach: a[4 * k + 2],
  }));
}

test('a yard has blades under any aerial colour, none of them indoors', () => {
  for (const finish of [[0, 0, 128, 255], [0, 0, 0, 255]]) { // grass, and land without a finish atlas
    const tufts = sow({ finish }).tufts();
    assert.ok(tufts.length > 500, `${tufts.length} tufts`);
    for (const t of tufts) assert.ok(!(t.x > 0 && t.x < 10 && t.z > 0 && t.z < 8), `tuft indoors at ${t.x},${t.z}`);
  }
  const lawn = options => sow(options).tufts().filter(t => t.type !== -3).length; // weeds grow in any crack
  assert.equal(lawn({ finish: [255, 0, 128, 255] }), 0, 'paved ground');
  assert.equal(lawn({ cover: [0, 0, 255, 255], finish: [0, 0, 0, 255] }), 0, 'crop field');
});

test('blades thin out one by one: no ring, and nothing past the reach', () => {
  const tufts = sow({ mownLawns: [{ bounds: [16, -40, 60, 48] }] }, 36, 4).tufts();
  // How high each stands, as the vertex shader sinks it: gone at its reach, whole 2.4 m nearer.
  const stands = (reach, d) => { const t = Math.min(1, Math.max(0, (d - reach + 2.4) / 2.4)); return 1 - t * t * (3 - 2 * t); };
  const share = (a, b) => tufts.reduce((sum, t) => { const d = Math.hypot(t.x - 36, t.z - 4); return d >= a && d < b ? sum + stands(t.reach, d) : sum; }, 0) / (b * b - a * a);
  const rings = [0, 2, 4, 6, 8, 10, 12].map(d => share(d, d + 2));
  for (let k = 1; k < rings.length; k++) {
    assert.ok(rings[k] <= rings[0] * 1.25, `ring ${k} is thicker`);
    assert.ok(rings[k - 1] - rings[k] < 0.42 * rings[0], `the lawn ends between rings ${k - 1} and ${k}: ${rings.map(r => r.toFixed(2))}`);
  }
  assert.ok(rings.at(-1) < 0.02 * rings[0], `${rings.map(r => r.toFixed(2))}`);
  assert.ok(Math.max(...tufts.map(t => t.reach)) <= 13.001);
  const near = tufts.filter(t => t.tall < 0.075).map(t => t.reach);
  assert.ok(new Set(near.map(r => r.toFixed(1))).size > 60, 'every tuft has its own reach');
});

test('the golf course keeps its look: only a few tufts at the feet, in its own colour', () => {
  const mownLawns = [{ bounds: [16, -40, 60, 48] }];
  const lawn = sow({ mownLawns }, 40, 4).tufts(), golf = sow({ mownLawns, golf: true }, 40, 4).tufts();
  assert.ok(golf.length < 0.5 * lawn.length, `${golf.length} of ${lawn.length}`);
  assert.ok(golf.every(t => t.reach <= 6 && t.dry === -1));
  assert.ok(lawn.every(t => t.dry >= 0));
});

test('mown grass is short; the edge of a walk is ragged and only overhangs a little', () => {
  const tufts = sow().tufts();
  const lawn = tufts.filter(t => t.type !== -3 && Math.abs(t.x - (WALK.x0 + WALK.x1) / 2) > 1.2 && t.z < 11 && t.z > 9.5);
  assert.ok(lawn.length > 20);
  for (const t of lawn) assert.ok(t.tall < 0.075, `${t.tall} m`);
  const fringe = tufts.filter(t => t.type !== -3 && t.tall >= 0.075 && Math.abs(t.x - WALK.x0) < 0.2 && Math.abs(t.z - 4) < 8);
  assert.ok(fringe.length > 20, `${fringe.length} fringe tufts`);
  for (const t of fringe) {
    assert.ok(t.x <= WALK.x0 + 0.03, 'its foot stays on the lawn');
    assert.ok(t.lean[0] >= 0 && Math.abs(t.lean[1]) < 1e-6, 'it leans over the walk');
    assert.ok(t.x + t.lean[0] < WALK.x0 + 0.12, 'and not far');
  }
  assert.ok(new Set(fringe.map(t => t.tall.toFixed(3))).size > 5, 'of uneven height');
  const weeds = tufts.filter(t => t.x > WALK.x0 + 0.05 && t.x < WALK.x1 - 0.05);
  assert.ok(weeds.every(t => t.type === -3) && weeds.length < 8, `${weeds.length} weeds in the cracks`);
});

test('grass stands long along walls, round trunks and round the poles it is told of', () => {
  const longest = (tufts, test) => Math.max(0, ...tufts.filter(test).map(t => t.tall));
  const tufts = sow(undefined, 6, 11).tufts();
  assert.ok(longest(tufts, t => t.z > 8 && t.z < 8.42 && t.x > 0 && t.x < 10) > 0.09, 'wall');
  assert.ok(longest(tufts, t => Math.hypot(t.x - 5, t.z - 14) < 0.56) > 0.066, 'trunk');
  const at = t => Math.hypot(t.x - 8, t.z - 12) < 0.5, items = new Map([['0,0', [{ type: 'pole', x: 8, z: 12 }, { type: 'sidewalk', x: 9, z: 12 }]]]);
  assert.ok(longest(sow(undefined, 6, 11, { streetItems: items }).tufts(), at) > longest(tufts, at), 'pole');
});

test('tufts follow the slope of the ground', () => {
  for (const t of sow().tufts().slice(0, 50)) {
    assert.ok(Math.abs(t.y - 0.05 * t.x) < 0.01);
    assert.ok(Math.abs(t.rise - 0.05 * t.axis) < 0.002, `${t.rise} over ${t.axis}`);
  }
});

test('walking on sows only the new edge, standing still nothing, and the triangles stay few', () => {
  const { grass, world, tufts } = sow();
  const first = world.heights;
  grass.update(12.1, 4, 1.7);
  assert.equal(world.heights, first);
  const before = new Map(tufts().map(t => [`${t.x.toFixed(3)},${t.z.toFixed(3)}`, t.tall]));
  grass.update(13.1, 4, 1.7);
  assert.ok(world.heights - first < 0.2 * first, `${world.heights - first} of ${first}`);
  let same = 0;
  for (const t of tufts()) if (before.get(`${t.x.toFixed(3)},${t.z.toFixed(3)}`) === t.tall) same++;
  assert.ok(same > 0.85 * before.size, `${same} of ${before.size} stayed`);
  const triangles = grass.blades.geometry.attributes.position.count / 3;
  assert.ok(triangles <= 11, `${triangles} triangles a tuft`); // was 21
  assert.ok(grass.blades.instanceMatrix.count * triangles < 24000);
  const small = sow(undefined, 12, 4, { compactAtlas: true });
  assert.ok(small.tufts().length < 0.55 * tufts().length, 'medium has fewer');
});

test('blades and ground read their colour from the same code', () => {
  const { grass } = sow();
  assert.ok(MAT_GROUND_GLSL.includes(LAWN_TONE_GLSL));
  assert.ok(grass.blades.material.vertexShader.includes(LAWN_TONE_GLSL));
  assert.match(MAT_GROUND_GLSL, /mtLawnTone\(mtWide, mtClose, mtLot\(\)/);
  assert.match(grass.blades.material.vertexShader, /mtLawnTone\(mtWideField\(root\.xz\), mtCloseField\(root\.xz\), mtLotLevel\(aBlade\.y\)/);
});

test('land without a finish atlas is told apart from grass, the same on every tier', () => {
  const had = globalThis.document;
  globalThis.document = { createElement: canvas };
  try {
    for (const [colour, expected] of [[[0, 0, 0, 255], 2], [[0, 90, 0, 255], 2], [[0, 0, 128, 255], 1], [[40, 0, 60, 255], 0], [[200, 0, 128, 255], 0]]) {
      for (const compact of [false, true]) {
        const image = c => ({ version: 1, image: { width: 32, height: 32, colour: c } });
        const mask = lawnMask(atlasPixels(image([200, 0, 0, 255]), image(colour), { compact }), { minX: 0, minZ: 0, maxX: 32, maxZ: 32 });
        mask.prepare(4, 4, 20, 20);
        assert.equal(mask.grassAt(10, 10), expected, `${colour} compact ${compact}`);
        assert.equal(mask.densityAt(10, 10), expected === 1 ? 1 : 0);
      }
    }
  } finally { if (had === undefined) delete globalThis.document; else globalThis.document = had; }
});
