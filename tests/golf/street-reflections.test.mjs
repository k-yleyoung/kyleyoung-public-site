import test from 'node:test';
import assert from 'node:assert/strict';
import './three-register.mjs';
import { streetReflections } from '../../public/golf/js/street-reflections.js';
import { buildingMaterial } from '../../public/golf/js/houses.js';
import { localForecast } from '../../public/golf/js/seasonal-weather.js';

function block(t) {
  const world = {
    heightAt: (x, z) => 232 + x * 0.025,
    trees: Float32Array.of(12, 8, 16, 4, 0, 23, 6, 12, 6, 0, -130, 9, 11, 4, 0),
    course: {
      buildings: [
        {
          height: 7.5,
          poly: [
            [16, 0],
            [42, 0],
            [42, 20],
            [16, 20],
          ],
          courtyards: [
            [
              [26, 11],
              [31, 11],
              [31, 16],
              [26, 16],
            ],
          ],
        },
      ],
    },
  };
  const grid = streetReflections(world, () => ({ wallColour: '#a95c3a' }));
  t.after(() => grid.texture.dispose());
  const sample = (x, z) => {
    const { data, width } = grid.texture.image;
    const origin = grid.uniforms.uBlock.value;
    const at = (Math.floor((z - origin.y) * origin.w * width) * width + Math.floor((x - origin.x) * origin.w * width)) * 4;
    const [floor, height, tone, hue] = data.slice(at, at + 4);
    return [floor * 0.25 + origin.z, height * 0.125, tone, hue];
  };
  return { ...grid, sample };
}

test('reflection field distinguishes courtyard, brick walls and elevated foliage', (t) => {
  const g = block(t);
  g.update(0, 0);
  const trunk = g.sample(12, 8),
    wall = g.sample(23, 6);
  assert.equal(trunk[3], 255);
  assert.ok(trunk[0] > 235 && trunk[1] > 10);
  assert.ok(wall[3] > 64 && wall[3] < 128);
  assert.equal(wall[1], 7.5);
  assert.equal(g.sample(28, 13)[3], 0);
  assert.equal(g.sample(45, 7)[3], 0);
  assert.equal(g.sample(17, 15)[3], wall[3]);
  assert.ok(g.texture.image.data.length <= 420000);
});
test('no rolling texture churn or texture swimming while moving down the street', (t) => {
  const g = block(t);
  assert.ok(g.update(0, 0));
  const a = g.sample(23, 6),
    b = g.sample(12, 8),
    version = g.texture.version;
  assert.equal(g.update(9, -3), false);
  assert.equal(g.texture.version, version);
  assert.equal(g.update(27, 7), true);
  assert.deepEqual(g.sample(23, 6), a);
  assert.deepEqual(g.sample(12, 8), b);
  g.update(-140, 0);
  assert.equal(g.sample(-130, 9)[3], 255);
  assert.equal(g.sample(-110, 10)[3], 0);
});
test('only the close material opts into sampled street reflections', (t) => {
  const grid = block(t);
  const near = buildingMaterial(null, null, null, grid),
    far = buildingMaterial();
  t.after(() => {
    near.dispose();
    far.dispose();
  });
  assert.equal(near.uniforms.tBlock.value, grid.texture);
  assert.ok(near.defines.STREET_REFLECTION);
  assert.equal(far.defines.STREET_REFLECTION, undefined);
  assert.equal(far.uniforms.tBlock, undefined);
});
test('sunrise is a personal preset that leaves the host clock alone', () => {
  const host = Object.freeze({ time: 65, night: 0, twilight: 0 });
  const dawn = localForecast(host, 'dawn');
  assert.equal(dawn.time, 65);
  assert.equal(dawn.twilight, 1);
  assert.equal(dawn.night, 0.42);
  assert.equal(localForecast(host, 'auto'), host);
});
