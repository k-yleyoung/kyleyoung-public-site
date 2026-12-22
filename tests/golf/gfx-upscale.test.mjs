import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GFX_TIERS, JITTER } from '../../public/golf/js/gfx-quality.js';
import { DisplayQuality } from '../../public/golf/js/display-quality.js';
import { PASSES } from '../../public/golf/js/city-lighting.js';

test('high draws at full size; a device that steps down draws at 80 %, and the jitter covers every pixel of the picture', () => {
  const { scale: full, easedScale: scale } = GFX_TIERS.high.webgpu;
  assert.equal(full, 1, 'standing still, a smaller scene is softer');
  const display = new DisplayQuality('high', 1.5), first = display.resize(1440, 810, 2);
  display.rung = 1;
  assert.ok(Math.abs(display.ratio / first * scale - .8) < .005);
  assert.equal(JITTER.length, 16);
  for (const axis of [0, 1]) assert.ok(Math.abs(JITTER.reduce((s, j) => s + j[axis], 0) / 16) < .05, 'centred');
  // Over one cycle each pixel of the picture must get a sample within half its width.
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
    const at = [(x + .5) * scale, (y + .5) * scale];
    const best = Math.min(...JITTER.map(([jx, jy]) => Math.hypot(...[jx, -jy].map((j, k) => {
      const d = at[k] - j - .5;
      return (d - Math.round(d)) / scale;
    }))));
    assert.ok(best < .5, `pixel ${x},${y}: closest sample ${best.toFixed(2)} pixels away`);
  }
});

test('a drawn pixel shows the scene at its centre plus the jitter the temporal pass is told', () => {
  // As city-lighting.js does it: shift the projection, and hand (jx, -jy) to the pass.
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, .2, 800), w = 1728, h = 972;
  camera.updateMatrixWorld();
  const point = new THREE.Vector3(3.1, -1.7, -14);
  const pixel = () => { const p = point.clone().project(camera); return [(p.x * .5 + .5) * w, (.5 - p.y * .5) * h]; };
  const still = pixel(), projection = camera.projectionMatrix.clone();
  for (const [jx, jy] of JITTER) {
    camera.projectionMatrix.copy(projection);
    camera.projectionMatrix.elements[8] += 2 * jx / w;
    camera.projectionMatrix.elements[9] += 2 * jy / h;
    const [x, y] = pixel();
    assert.ok(Math.abs(x + jx - still[0]) < 1e-6 && Math.abs(y - jy - still[1]) < 1e-6);
  }
  assert.match(PASSES.resolve, /pos\.xy \* ratio - frame\.info\.zw/);
});
