import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WATER_BLOCK, WATER_REFLECTION_GLSL } from '../../public/golf/js/water-reflection.js';
import { PUDDLE_BLOCK } from '../../public/golf/js/street-reflections.js';

test('ponds read the height field that puddles read, and mirror the sky alone without one', () => {
  assert.equal(WATER_BLOCK.tPuddleBlock, PUDDLE_BLOCK.tPuddleBlock);
  assert.equal(WATER_BLOCK.uPuddleBlock, PUDDLE_BLOCK.uPuddleBlock);
  // Before a field exists w is 0 or 1; with one it is 1 / 160 (street-reflections.js).
  const field = w => w >= 1e-6 && .5 >= w;
  assert.match(WATER_REFLECTION_GLSL, /field = step\(1e-6, uPuddleBlock\.w\) \* step\(uPuddleBlock\.w, \.5\);/);
  assert.match(WATER_REFLECTION_GLSL, /dist\)\) \* field;\s*if \(strength <= 0\./);
  assert.equal(field(WATER_BLOCK.uPuddleBlock.value.w), false, 'no field yet');
  assert.equal(field(1 / 160), true);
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
