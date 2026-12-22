// Ground and facade light against the street photos (round three, sky agent): the sun carries
// most of a clear noon, shade is darkened once (crown map far away, WebGPU cascades near the
// camera), and shadows take only the sun's share of a steep wall's light.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CANOPY_SHADOW_GLSL, CASCADE_REACH, CASCADE_REACH_M } from '../../public/golf/js/canopy-shadows.js';
import { CROWN_SKY, GROUND_AMBIENT, GROUND_SUN, sunDirection } from '../../public/golf/js/terrain.js';
import { CAST_SHADE } from '../../public/golf/js/photo-light.js';
import { SHADOW_STRENGTH } from '../../public/golf/js/sunlight.js';
import { SUN_SHARE, lighting } from '../../public/golf/js/city-lighting.js';
import { SKY_FRAGMENT } from '../../public/golf/js/gfx-sky.js';

const source = name => readFileSync(new URL(`../../public/golf/js/${name}`, import.meta.url), 'utf8');
const luma = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b;

test('the crown map stops darkening the sun where the WebGPU cascades shadow the trees', () => {
  for (const branch of CANOPY_SHADOW_GLSL.split('#else')) {
    assert.match(branch, /float canopySun\(vec3 point\)/, 'both branches define the sun shade');
    assert.match(branch, /float cascadeNear\(vec3 point\)/);
  }
  assert.match(CANOPY_SHADOW_GLSL, /if \(uCascadeReach <= 0\.0\) return 0\.0;/, 'no cascades: the map as before');
  assert.equal(CASCADE_REACH.value, 0, 'off unless the WebGPU pass is rendering');
  assert.ok(CASCADE_REACH_M >= 60 && CASCADE_REACH_M <= 115, 'inside the 280 m far map');
  assert.match(source('canopy-shadows.js'), /uCascadeReach: CASCADE_REACH,/, 'shared by every material with crown shade');
  const lightingJs = source('city-lighting.js');
  const on = lightingJs.indexOf('CASCADE_REACH.value = CASCADE_REACH_M;');
  const draw = lightingJs.indexOf('renderer.render(scene, camera);', on);
  const off = lightingJs.indexOf('CASCADE_REACH.value = 0;', on);
  assert.ok(on > 0 && draw > on && off > draw, 'set for the WebGL scene draw of the WebGPU frame only');
  assert.match(lightingJs.slice(draw, off), /finally \{\s*$/);
  const terrain = source('terrain.js');
  assert.match(terrain, /mix\(0\.10 \+ 0\.64 \* cloud, 1\.0, canopySun\(vWorld\)\)/, 'ground sun term: as deep as the cascades near the camera');
  assert.match(terrain, /float baked = 0\.75 \* \(1\.0 - cascadeNear\(vWorld\)\);/, 'baked building shade too');
  assert.match(source('houses.js'), /float direct = mix\(0\.14, 1\.0, canopySun\(vWorld\)\)/, 'facades');
});

test('a clear noon: the sun carries most of the ground light, crowns hide some sky', () => {
  const up = sunDirection().y;
  const share = luma(GROUND_SUN) * up / (luma(GROUND_SUN) * up + luma(GROUND_AMBIENT));
  assert.ok(share > .6 && share < .75, `sun share of sunlit ground ${share.toFixed(3)}`);
  assert.ok(GROUND_SUN[0] >= GROUND_SUN[1] && GROUND_SUN[1] >= GROUND_SUN[2], 'a warm-white sun');
  assert.ok(GROUND_AMBIENT[2] > GROUND_AMBIENT[0], 'a blue sky fill');
  assert.ok(CROWN_SKY > .4 && CROWN_SKY < .9);
  assert.match(source('terrain.js'), /col \*= uAmbient \* skyOpen \+ uSunColor \* sun \+ lamps;/);
  // Twelve photos (photo-light.js), where one photo (0070) had set .72-.88 before.
  assert.ok(Math.abs(SHADOW_STRENGTH - (1 - CAST_SHADE[0])) < 1e-3, `${SHADOW_STRENGTH}`);
});

test('cast shadows take the sun share only: steep walls keep more of their light', () => {
  assert.match(lighting, new RegExp(`ndl \\* ${SUN_SHARE.toFixed(2).replace('.', '\\.')} \\+ 1\\.`));
  assert.match(lighting, /let facing = smoothstep\(0\., \.22, ndl\) \* mix\(min\(1\.,/, 'grazing faces keep no shadow');
  const ground = sunDirection().y;
  const facing = ndl => Math.min(1, (ndl / (ndl * SUN_SHARE + 1)) / (ground / (ground * SUN_SHARE + 1)));
  assert.ok(Math.abs(facing(ground) - 1) < 1e-9, 'level ground: the full shadow strength');
  const wall = facing(Math.cos(Math.asin(ground)));
  assert.ok(wall > .45 && wall < .8, `a wall facing the sun loses ${(wall * SHADOW_STRENGTH).toFixed(2)} in shadow`);
  // On a clear day a wall loses exactly its sun's share, and never more than the ground does.
  assert.match(lighting, /\+ 1\.\)\)\), share, wall\);/);
  const ndl = Math.cos(Math.asin(ground)), share = ndl * SUN_SHARE / (ndl * SUN_SHARE + 1);
  assert.ok(share > .3 && share < facing(ground), `share ${share.toFixed(2)}`);
});

test('fair-weather cumulus overhead as well as low, with light grey bases and soft outlines', () => {
  assert.match(SKY_FRAGMENT, /uTime \* 0\.0045 \+ 20\.0, uTime \* 0\.0016 \+ 10\.0\) \+ uDrift \* 4\.0/, 'field phase over the town');
  assert.match(SKY_FRAGMENT, /0\.45 \* exp\(-inside \* 1\.4\)/, 'light scattered through the cloud');
  assert.match(SKY_FRAGMENT, /smoothstep\(0\.0, 0\.09, thick\)/, 'soft outlines');
});
