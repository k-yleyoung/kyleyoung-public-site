import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';

const { Vector3 } = await import('three');
const { buildCanopyShadows } = await import('../../public/golf/js/canopy-shadows.js');

const world = {
  bounds: { minX: -32, maxX: 32, minZ: -32, maxZ: 32 },
  heightAt: () => 225,
  trees: Float32Array.of(0, 0, 12, 3, 0),
};

test('tree shade follows the sunlight direction and distinguishes receivers above the canopy', () => {
  const shadows = buildCanopyShadows(world, new Vector3(-0.6, 0.8, 0), 1.5);
  const { data, width, height } = shadows.texture.image;
  const { uCanopyBounds: {value: bounds}, uCanopyHeights: {value: heights}, uLightSlope: {value: slope} } = shadows.uniforms;
  function shadowAt(x, y, z) {
    const projectedX = x - slope.x * (y - heights.x);
    const projectedZ = z - slope.y * (y - heights.x);
    const col = Math.floor((projectedX - bounds.x) * width / bounds.z);
    const row = Math.floor((projectedZ - bounds.y) * height / bounds.w);
    const i = (row * width + col) * 2;
    const density = data[i + 1] / 255;
    const blocker = density > 0 ? heights.y + heights.z * data[i] / data[i + 1] : -Infinity;
    return { density, blocker };
  }
  try {
    const west = shadowAt(-5.58, 225, 0);
    const east = shadowAt(5.58, 225, 0);
    assert.equal(west.density, 0);
    assert.ok(east.density > 0.55);
    assert.ok(east.blocker > 232.4 && east.blocker < 237);
    const roof = shadowAt(5.58 + slope.x * 15, 240, 0);
    assert.deepEqual(roof, east);
    assert.ok(roof.blocker < 240);
  } finally {
    shadows.texture.dispose();
  }
});

test('locations without trees or sunlight can use the existing ground shade', () => {
  assert.equal(buildCanopyShadows({ ...world, trees: new Float32Array(0) }, new Vector3(0, 1, 0)), null);
  assert.equal(buildCanopyShadows(world, new Vector3(1, 0, 0)), null);
});

test('the canopy texture fits the renderer limit on wide maps', () => {
  const shadows = buildCanopyShadows(world, new Vector3(0, 1, 0), 1.5, 32);
  try {
    assert.ok(shadows.texture.image.width <= 32);
    assert.ok(shadows.texture.image.height <= 32);
  } finally {
    shadows.texture.dispose();
  }
});
