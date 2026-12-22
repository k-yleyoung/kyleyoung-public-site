import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { NOISE_CELLS, latticeHash, noiseTable, noiseUniforms } from '../../public/golf/js/noise-map.js';
import { NOISE_GLSL } from '../../public/golf/js/terrain.js';
import { SKY_FRAGMENT, installSky, scatterTable } from '../../public/golf/js/gfx-sky.js';

const table = noiseTable(), n = NOISE_CELLS;
const texel = (x, y) => [0, 1, 2, 3].map((k) => table[4 * ((((y % n) + n) % n) * n + (((x % n) + n) % n)) + k] / 255);

test('the noise table holds the shader\'s own lattice, corner by corner, across the seam', () => {
  // hash21 in the shader wraps at the same number of cells.
  assert.match(NOISE_GLSL, new RegExp(`mod\\(p, ${n}\\.0\\) \\* vec2\\(123\\.34, 456\\.21\\)`));
  for (const [x, y] of [[0, 0], [17, 203], [250, 9], [250, 250], [-1, -8], [1204, 77]]) {
    const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => latticeHash(x + i, y + j));
    texel(x, y).forEach((v, k) => assert.ok(Math.abs(v - corners[k]) <= 0.5 / 255 + 1e-6, `${x},${y} corner ${k}`));
  }
});

test('the lattice is evenly spread noise', () => {
  const tenths = new Array(10).fill(0);
  for (let i = 0; i < table.length; i += 4) tenths[Math.min(9, Math.floor(table[i] / 25.6))]++;
  for (const count of tenths) assert.ok(Math.abs(count / (n * n) - 0.1) < 0.02, `${tenths}`);
});

test('the sky reads the table', () => {
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.ShaderMaterial({ uniforms: {} }));
  dome.name = 'daylight sky';
  scene.add(dome);
  assert.ok(installSky(scene, {}));
  assert.equal(dome.material.defines.NOISE_MAP, 1);
  assert.equal(dome.material.uniforms.tNoise, noiseUniforms().tNoise);
  assert.match(SKY_FRAGMENT, /textureLod\(tNoise/);
});

test('only the smoothed sky reads the scattering table, which is drawn once per sun and haze', () => {
  let linked = false;
  const calls = [], renderer = {
    properties: { get: () => ({ currentProgram: { isReady: () => linked } }) }, target: null, getRenderTarget() { return this.target; }, setRenderTarget(t) { this.target = t; },
    compile() { calls.push(['compile', this.target]); }, render() { calls.push(['render', this.target]); },
  };
  const table = scatterTable(renderer), scene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1), new THREE.ShaderMaterial({ uniforms: {} }));
  dome.name = 'daylight sky';
  scene.add(dome);
  installSky(scene, {});
  const u = dome.material.uniforms;
  table.draw(scene);
  linked = true; // until then program-guard.js left the draw out
  table.draw(scene);
  table.draw(scene);
  assert.deepEqual(calls.map(c => c[0]), ['compile', 'render', 'render']);
  assert.ok(calls[0][1] && calls[0][1] === calls[1][1], 'compiled for the target it draws to, so drawing makes no second program');
  assert.equal(u.tGfxScatter.value, calls[0][1].texture);
  assert.equal(renderer.target, null);
  u.uGfxHaze.value += 0.1;
  table.draw(scene);
  u.uGfxSun.value.set(0, 0.6, 0.8);
  table.draw(scene);
  assert.equal(calls.length, 5);
  const [smoothed, plain] = SKY_FRAGMENT.split('#ifdef GFX_TAA\nuniform sampler2D tGfxScatter;')[1].split('#endif')[0].split('#else');
  assert.match(smoothed, /textureLod\(tGfxScatter/);
  assert.match(plain, /return atmoSky\(d, uGfxSun, uGfxHaze\)/);
});
