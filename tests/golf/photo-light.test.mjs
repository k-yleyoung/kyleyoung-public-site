// Clear-day light against 40 street photos (public/golf/js/photo-light.js): how deep shade is,
// how far a sunny wall stands out from a shaded one, and that all of it leaves with the sun.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as THREE from 'three';
import { CAST_SHADE, CLEAR_SKY_SHARE, WALL_SHADE, WALL_SUN, clearDayLight } from '../../public/golf/js/photo-light.js';
import { SHADOW_STRENGTH, SHADOW_TINT, sunPower } from '../../public/golf/js/sunlight.js';
import { lighting } from '../../public/golf/js/city-lighting.js';
import { weatherSurfaceLight } from '../../public/golf/js/weather-light.js';
import { buildingMaterial } from '../../public/golf/js/houses.js';
import { GROUND_AMBIENT, GROUND_SUN, sunDirection } from '../../public/golf/js/terrain.js';
import { SKY_FRAGMENT } from '../../public/golf/js/gfx-sky.js';

const luma = ([r, g, b]) => .2126 * r + .7152 * g + .0722 * b;
const ground = () => ({ uSunColor: { value: new THREE.Color(...GROUND_SUN) }, uAmbient: { value: new THREE.Color(...GROUND_AMBIENT) } });
const up = sunDirection().y;
const level = u => u.uSunColor.value.toArray().map((v, i) => v * up + u.uAmbient.value.toArray()[i]);

test('a cast shadow leaves a lawn the light the photos show, and it is bluer than the sun', () => {
  const left = [0, 1, 2].map(i => 1 - SHADOW_STRENGTH * SHADOW_TINT[i]);
  left.forEach((v, i) => assert.ok(Math.abs(v - CAST_SHADE[i]) < .002, `${left}`));
  assert.ok(luma(left) > .06 && luma(left) < .14, 'measured: .080 to .100 of the sunlit lawn');
  assert.ok(left[2] > left[1] && left[1] > left[0], 'lit by the sky');
  assert.ok(left[2] < 2.2 * left[0], 'a cool shade, not a blue one');
  assert.ok(sunPower({ snow: 1 }) < sunPower({}), 'snow lights its own shadows');
});

test('walls: a third of the light in shade, only on a clear day', () => {
  const facade = [.45, .82]; // houses.js: a wall in shade and one facing the sun, per unit of paint
  const contrast = facade[0] * luma(WALL_SHADE) / (facade[1] * luma(WALL_SUN));
  assert.ok(contrast > .28 && contrast < .4, `shade to sun ${contrast.toFixed(2)}, photos .30 to .33`);
  assert.ok(WALL_SHADE[2] > WALL_SHADE[0], 'shaded paint turns cool');
  const { fragmentShader } = buildingMaterial();
  assert.equal((fragmentShader.match(/light \*= photoWall\(N, ndl, canopySun\(vWorld\), clearLight\);/g) ?? []).length, 1);
  assert.match(fragmentShader, /float clearLight = \(1\.-uNight\)\*\(1\.-diffuse\)\*\(1\.-amber\);/, 'gone under cloud, at golden hour and at night');
  // Eaves cast the high sun's shadow down a wall by overhang * tan(elevation) / cos(turn from the sun).
  const [, from, to] = fragmentShader.match(/float lit = smoothstep\(([\d.]+), ([\d.]+), ndl\) \* open;/).map(Number);
  const flat = Math.sqrt(1 - up * up), shaded = ndl => .4 * (up / flat) / (ndl / flat);
  assert.ok(shaded(from) > 2.7, 'a wall the sun only grazes is shaded for a whole storey');
  assert.ok(to < flat * Math.cos(Math.PI / 4) + .02 && shaded(to) < 1.3, 'one within 45 degrees of the sun is sunlit');
  assert.doesNotMatch(fragmentShader, /\$\{|NaN|undefined/);
});

test('only buildings have the wall light: the pass does not guess what a pixel is', () => {
  // A guess from colour, slope and distance changed cars, aircraft and people as they turned or came closer.
  assert.doesNotMatch(lighting, /photoWall|balance|green/);
  assert.doesNotMatch(lighting, /\$\{|NaN|undefined/);
  assert.match(lighting, /let clear = min\(sun\.power \* [\d.]+, 1\.\) \* \(1\. - air\.eye\.x\);/, 'deeper contact shade: not at golden hour');
  const js = new URL('../../public/golf/js/', import.meta.url);
  const users = pattern => readdirSync(js).filter(name => name.endsWith('.js') && pattern.test(readFileSync(new URL(name, js), 'utf8'))).sort();
  assert.deepEqual(users(/WALL_LIGHT_GLSL|photoWall/), ['airport-buildings-view.js', 'houses.js', 'photo-light.js'], 'the hangars are buildings too');
  assert.deepEqual(users(/\bbuildingMaterial\(/), ['civic-surfaces.js', 'houses.js', 'worldview.js'], 'buildings, paving and planting only');
});

test('ground, roads and leaves: deeper contrast at the same brightness on a clear day', () => {
  const u = ground(), before = luma(level(u));
  const set = weatherSurfaceLight(u);
  // Bare uniforms lose a little; under relief and crowns (terrain.js skyOpen) the frame does not:
  // lawns 151,161,97 before and after within two levels (local/next/light/measure.py).
  const kept = luma(level(u)) / before;
  assert.ok(kept > .9 && kept < 1, `sunlit ground ${kept.toFixed(3)}`);
  CLEAR_SKY_SHARE.forEach((v, i) => assert.ok(Math.abs(u.uAmbient.value.toArray()[i] / GROUND_AMBIENT[i] - v) < 1e-9, 'before any weather is set'));
  assert.ok(CLEAR_SKY_SHARE[2] > CLEAR_SKY_SHARE[0], 'the skylight that is left is bluer');
  const first = [...u.uSunColor.value.toArray(), ...u.uAmbient.value.toArray()];
  set(0, 0, 0);
  [...u.uSunColor.value.toArray(), ...u.uAmbient.value.toArray()].forEach((v, i) => assert.ok(Math.abs(v - first[i]) < 1e-9, 'and the same in clear weather'));
});

test('daytime cloud keeps the original sun, skylight and contrast through the whole transition', () => {
  const u = ground(), set = weatherSurfaceLight(u);
  set(1, 0, 0);
  u.uSunColor.value.toArray().forEach((v, i) => assert.ok(Math.abs(v - GROUND_SUN[i] * .22) < 1e-9, `cloud: ${v}`));
  // Compare against the pre-hour lighting path, including the order of cloud attenuation
  // and transfer to direct sun. A clear/overcast endpoint check misses errors between them.
  for (const cloud of [0, .05, .25, .5, .9, 1, 0]) {
    const before = ground();
    before.uSunColor.value.multiplyScalar(1 - cloud * .78);
    before.uAmbient.value.lerp(new THREE.Color(.65, .70, .76), cloud * .92);
    clearDayLight(before.uSunColor.value, before.uAmbient.value, up, 1 - cloud);
    set(cloud, 0, 0);
    for (const key of ['uSunColor', 'uAmbient']) {
      const expected = before[key].value.toArray();
      u[key].value.toArray().forEach((v, i) => assert.ok(Math.abs(v - expected[i]) < 1e-9, `${key} at ${cloud}`));
    }
  }
  // It fades with the last of the clear daylight, without a step.
  const at = clear => { const u = ground(); clearDayLight(u.uSunColor.value, u.uAmbient.value, up, clear); return u.uAmbient.value.g; };
  assert.equal(at(0), ground().uAmbient.value.g);
  assert.ok(at(0) > at(.5) && at(.5) > at(1) && Math.abs(at(0) - 2 * at(.5) + at(1)) < 1e-9);
});

test('moonlight redistributes the old night level without bringing back solar shadows', () => {
  const u = ground(), set = weatherSurfaceLight(u);
  set(0, 1, 0);
  const moon = u.uSunColor.value.toArray(), sky = u.uAmbient.value.toArray();
  assert.ok(moon[2] > moon[1] && moon[1] > moon[0] && moon[2] < .1, 'faint blue moonlight');
  const oldSky = [.17, .22, .32];
  for (let i = 0; i < 3; i++) {
    const oldTotal = oldSky[i] + GROUND_SUN[i] * .003;
    assert.ok(Math.abs(moon[i] + sky[i] - oldTotal) < .01, 'preserve the night level on open land');
    assert.ok(moon[i] > 0 && moon[i] < sky[i], 'most night light is diffuse');
  }
  assert.equal(sunPower({ night: 1 }), 0);
  set(1, 1, 0);
  u.uSunColor.value.toArray().forEach((v, i) => assert.ok(v >= 0 && v < .2 * moon[i], 'cloud cuts moonlight'));
  assert.ok(u.uAmbient.value.g > 0, 'overcast night remains readable');
});

test('clouds: ragged outlines from one lookup per ray, bases and tops the camera can hold', () => {
  const march = SKY_FRAGMENT.slice(SKY_FRAGMENT.indexOf('vec2 gfxCumulus'), SKY_FRAGMENT.indexOf('vec4 gfxClouds'));
  const loop = march.slice(march.indexOf('for (int i'));
  assert.equal((march.match(/gfxFrayAt\(/g) ?? []).length, 1);
  assert.doesNotMatch(loop, /gfxFrayAt\(/, 'not per step');
  assert.match(SKY_FRAGMENT, /smoothstep\(20\.0, 60\.0, range\)/, 'fine lumps fade before they are smaller than a pixel');
  assert.match(SKY_FRAGMENT, /float noon = smoothstep\(0\.12, 0\.5, uGfxSun\.y\);/, 'a low sun keeps its strong light');
});
