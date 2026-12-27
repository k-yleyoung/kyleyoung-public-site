import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WATER_BLOCK, WATER_REFLECTION_GLSL, easeWater } from '../../public/golf/js/water-reflection.js';
import { PUDDLE_BLOCK, PUDDLE_REFLECTION_GLSL } from '../../public/golf/js/street-reflections.js';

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
  const [, a, b] = WATER_REFLECTION_GLSL.match(/t = 1\. \+ n \* \(([\d.]+) \+ ([\d.]+) \* n\)/).map(Number);
  const reach = 1 + (steps - 1) * (a + b * (steps - 1));
  assert.ok(reach > 60 && reach < 80, `reaches ${reach} m of the field's 80`);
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
