import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WATER_BLOCK, WATER_REFLECTION_GLSL, easeWater } from '../../public/golf/js/water-reflection.js';
import { PUDDLE_BLOCK, PUDDLE_REFLECTION_GLSL, streetReflections } from '../../public/golf/js/street-reflections.js';

test('ponds read the height field that puddles read, and mirror the sky alone without one', () => {
  assert.equal(WATER_BLOCK.tPuddleBlock, PUDDLE_BLOCK.tPuddleBlock);
  assert.equal(WATER_BLOCK.uPuddleBlock, PUDDLE_BLOCK.uPuddleBlock);
  // Puddles and ponds go by the same rule: w is one over the field's width, 0 without one (a fresh Vector4 has 1).
  assert.deepEqual(PUDDLE_BLOCK.uPuddleBlock.value.toArray(), [0, 0, 0, 0]);
  for (const shader of [WATER_REFLECTION_GLSL, PUDDLE_REFLECTION_GLSL]) {
    assert.match(shader, /\* step\(1e-6, uPuddleBlock\.w\)( \* uWaterMirror)?;\s*if \(strength <= 0\./);
  }
});

test('the march is bounded by a constant and stays inside the field', () => {
  assert.doesNotMatch(WATER_REFLECTION_GLSL, /\$\{|undefined|NaN/);
  const [, steps] = WATER_REFLECTION_GLSL.match(/for \(int i = 0; i < (\d+); i\+\+\)/);
  assert.equal(WATER_REFLECTION_GLSL.match(/for \(/g).length, 1);
  assert.ok(steps <= 16);
  assert.match(WATER_REFLECTION_GLSL, /t > 74\./, 'the field reaches 80 m from its middle');
  assert.match(WATER_REFLECTION_GLSL, /if \(site\.a < \.5\) \{ t \+= max\(pace, site\.r \* \.5\); continue; \}/);
});

test('a pond has its bank in the field, and open cells never promise more room than there is', (t) => {
  const poly = Array.from({ length: 48 }, (_, i) => [30 * Math.cos(i * Math.PI / 24), 20 * Math.sin(i * Math.PI / 24)]);
  const heightAt = (x, z) => 100 + 8 * Math.max(0, Math.hypot(x / 30, z / 20) - 1);
  const field = (ring) => {
    const grid = streetReflections({ heightAt, trees: new Float32Array([0, 50, 9, 4, 0]), course: { water: [{ poly: ring, level: 99.8 }, { poly: [[60, 60], [66, 60], [66, 66]], level: null }] } }, () => null);
    t.after(() => grid.texture.dispose());
    grid.update(0, 0, true);
    return grid.texture.image.data;
  };
  const values = field(poly), at = (x, z) => 4 * (Math.floor((z + 80) * 2) * 320 + Math.floor((x + 80) * 2));
  for (const [x, z] of [[32, 0], [-32, 0], [0, 22], [0, -22]]) {
    assert.equal(values[at(x, z) + 3], 200, `bank at ${x}, ${z}`);
    const top = values[at(x, z)] / 4 + 68 + values[at(x, z) + 1] / 8;
    assert.ok(top > heightAt(x, z) && top < heightAt(x, z) + 2.5, `its top, ${top}`);
  }
  for (const [x, z] of [[0, 0], [28, 0], [0, 18], [63, 62]]) assert.equal(values[at(x, z) + 3], 0, `open at ${x}, ${z}`);
  assert.ok(values[at(0, 0)] >= 24, 'a ray crosses the middle in one jump');
  const taken = [];
  for (let row = 0; row < 320; row++) for (let x = 0; x < 320; x++) if (values[4 * (row * 320 + x) + 3]) taken.push([x, row]);
  for (let row = 3; row < 320; row += 23) for (let x = 5; x < 320; x += 29) {
    const k = 4 * (row * 320 + x);
    if (values[k + 3]) continue;
    const nearest = Math.min(...taken.map(([a, b]) => Math.hypot(a - x, b - row)));
    assert.ok(values[k] <= nearest, `${values[k]} promised, ${nearest} there`);
  }
  assert.deepEqual(field([...poly].reverse()).filter((_, i) => i % 4 === 3 && _ === 200).length > 0, true, 'either way round');
});

test('in play the next block is drawn over several frames, and shown only when it is whole', (t) => {
  const poly = Array.from({ length: 300 }, (_, i) => [90 * Math.cos(i * Math.PI / 150), 70 * Math.sin(i * Math.PI / 150)]);
  const trees = new Float32Array(Array.from({ length: 800 }, (_, i) => [100 * Math.cos(i), 90 * Math.sin(i), 9, 4, 0]).flat());
  const world = { heightAt: () => 100, trees, course: { water: [{ poly, level: 99.8 }] } };
  const [grid, whole] = [0, 1].map(() => streetReflections(world, () => null));
  t.after(() => { grid.texture.dispose(); whole.texture.dispose(); });
  assert.equal(grid.update(0, 0, false, true), true, 'the first block at once');
  const before = grid.texture.image.data.slice(), origin = grid.uniforms.uBlock.value.toArray(), version = grid.texture.version;
  // A clock on which every look takes a tenth of a millisecond: the same number of frames on any computer.
  let now = 0, frames = 1;
  t.mock.method(performance, 'now', () => (now += .1));
  while (!grid.update(20, 0, false, true)) {
    assert.deepEqual(grid.uniforms.uBlock.value.toArray(), origin);
    if (frames === 1) assert.deepEqual(grid.texture.image.data, before, 'the last block stands');
    assert.equal(grid.texture.version, version);
    assert.ok(++frames < 2000);
  }
  assert.ok(frames > 3);
  whole.update(20, 0);
  assert.deepEqual(grid.texture.image.data, whole.texture.image.data, 'the same block in the end');
  assert.equal(grid.update(200, 0, false, true), true, 'a jump at once');
});

test('the water shader declares what the reflection needs before it', () => {
  const source = readFileSync(new URL('../../public/golf/js/scenery.js', import.meta.url), 'utf8');
  const water = source.slice(source.indexOf('export function buildWater'));
  assert.ok(water.indexOf('${NOISE_GLSL}') < water.indexOf('${WATER_REFLECTION_GLSL}'));
  assert.ok(water.indexOf('uHorizon, uFogColor') < water.indexOf('${WATER_REFLECTION_GLSL}'));
  assert.match(water, /\.\.\.WATER_BLOCK/);
});

test('a device that steps down a rung draws the sky alone in its water, and gets the banks back', () => {
  assert.match(WATER_REFLECTION_GLSL, /uniform float uWaterMirror;/);
  try {
    easeWater(1);
    assert.equal(WATER_BLOCK.uWaterMirror.value, 0);
    easeWater(0);
    assert.equal(WATER_BLOCK.uWaterMirror.value, 1);
  } finally { easeWater(0); }
  const roam = readFileSync(new URL('../../public/golf/js/roam.js', import.meta.url), 'utf8');
  assert.match(roam, /setPixelScale\(\) \{[^}]*easeWater\(this\.weatherFrame\.graphicsRung\);/);
});
