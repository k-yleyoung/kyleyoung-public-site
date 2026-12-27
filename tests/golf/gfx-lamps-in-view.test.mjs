// The lighting pass looks at every lamp of its list for every pixel, so the list leaves out lamps whose light reaches
// nothing in the picture. What the picture shows must not change: every lamp that lights any visible point stays.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GFX_MAX_LAMPS, lampsInView } from '../../public/golf/js/gfx-lights.js';
import { PASSES } from '../../public/golf/js/city-lighting.js';

let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function pack(lamps) {
  const data = new Float32Array(8 + 8 * GFX_MAX_LAMPS);
  data[4] = lamps.length;
  lamps.forEach(({ at, reach }, i) => { data.set([...at, i + 1], 8 + 4 * i); data.set([.1, .2, i, reach], 8 + 4 * GFX_MAX_LAMPS + 4 * i); });
  return data;
}

test('no lamp that lights a visible point is left out, and the others are', () => {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, .2, 800), point = new THREE.Vector3();
  let left = 0, all = 0;
  for (let round = 0; round < 40; round++) {
    camera.position.set(random() * 200, 2 + random() * 20, random() * 200);
    camera.rotation.set(random() - .5, random() * 6.28, 0, 'YXZ');
    camera.updateMatrixWorld();
    const lamps = Array.from({ length: GFX_MAX_LAMPS }, () => ({
      at: [0, 1, 2].map(i => Math.fround(camera.position.getComponent(i) + (random() - .5) * (i === 1 ? 16 : 200))), reach: [7, 10, 14, 24][Math.floor(random() * 4)],
    }));
    const data = pack(lamps), kept = lampsInView(camera, data);
    assert.equal(data[4], kept);
    const names = new Set(Array.from({ length: kept }, (_, i) => data[8 + 4 * i + 3]));
    for (let i = 0; i < kept; i++) {
      const lamp = lamps[data[8 + 4 * i + 3] - 1];
      assert.deepEqual([...data.slice(8 + 4 * i, 11 + 4 * i)], lamp.at, 'place');
      assert.equal(data[8 + 4 * GFX_MAX_LAMPS + 4 * i + 3], lamp.reach, 'colour and reach move along');
    }
    left += kept; all += lamps.length;
    for (let k = 0; k < 1500; k++) {
      const depth = random() * 90, tan = Math.tan(Math.PI / 6);
      point.set((2 * random() - 1) * tan * camera.aspect * depth, (2 * random() - 1) * tan * depth, -depth).applyMatrix4(camera.matrixWorld);
      lamps.forEach(({ at, reach }, i) => {
        if (Math.hypot(point.x - at[0], point.y - at[1], point.z - at[2]) < reach) assert.ok(names.has(i + 1), `lamp ${i} lights a visible point`);
      });
    }
  }
  assert.ok(left < .6 * all, `${left} of ${all} stay`);
});

test('the order of the lamps that stay is kept: their light is added up in the same order', () => {
  const camera = new THREE.PerspectiveCamera(60, 1, .2, 800);
  camera.updateMatrixWorld();
  const data = pack([[0, 3, -20], [0, 3, 60], [4, 3, -30], [0, 3, -200], [-5, 3, -8]].map(at => ({ at, reach: 14 })));
  assert.equal(lampsInView(camera, data), 3);
  assert.deepEqual([data[11], data[15], data[19]], [1, 3, 5]);
  data[4] = 0;
  assert.equal(lampsInView(camera, data), 0);
});

test('at full size the temporal pass does not weigh neighbours it leaves out', () => {
  const loop = PASSES.resolve.slice(PASSES.resolve.indexOf('fn taa'));
  assert.match(loop, /if \(!full\) \{[^}]*exp\(/, 'the distance weights are for a smaller scene only');
  assert.match(PASSES.lighting, /z < 90\.;/, 'lampsInView counts on the lamps ending 90 m away');
});
