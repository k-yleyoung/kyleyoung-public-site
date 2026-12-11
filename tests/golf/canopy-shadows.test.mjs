import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';

const { Vector3 } = await import('three');
const { buildCanopyShadows } = await import('../../public/golf/js/canopy-shadows.js');

const world = {
  bounds: { minX: -32, maxX: 32, minZ: -32, maxZ: 32 },
  heightAt: () => 225,
  trees: Float32Array.of(0, 0, 12, 3, 0),
};

function shadowAt(shadows, x, y, z, channel = 0) {
  const { data, width, height } = shadows.texture.image;
  const { uCanopyBounds: { value: bounds }, uCanopyHeights: { value: heights }, uLightSlope: { value: slope } } = shadows.uniforms;
  const projectedX = x - slope.x * (y - heights.x);
  const projectedZ = z - slope.y * (y - heights.x);
  const col = Math.floor((projectedX - bounds.x) * width / bounds.z);
  const row = Math.floor((projectedZ - bounds.y) * height / bounds.w);
  const i = (row * width + col) * 4 + channel;
  const density = data[i + 1] / 255;
  const blocker = density > 0 ? heights.y + heights.z * data[i] / data[i + 1] : -Infinity;
  return { density, blocker };
}

test('tree shade follows the sunlight direction and distinguishes receivers above the canopy', () => {
  const shadows = buildCanopyShadows(world, new Vector3(-0.6, 0.8, 0), 1.5);
  const slope = shadows.uniforms.uLightSlope.value;
  try {
    const west = shadowAt(shadows, -5.58, 225, 0);
    const east = shadowAt(shadows, 5.58, 225, 0);
    assert.equal(west.density, 0);
    assert.ok(east.density > 0.55);
    assert.ok(east.blocker > 232.4 && east.blocker < 237);
    const roof = shadowAt(shadows, 5.58 + slope.x * 15, 240, 0);
    assert.deepEqual(roof, east);
    assert.ok(roof.blocker < 240);
  } finally {
    shadows.texture.dispose();
  }
});

test('the shadow of a surveyed crown follows both measured axes', () => {
  const course = { version: 2, origin: { e: 452450, n: 4406715, zone: 15 } };
  const trees = Float32Array.of(-1011.5, 1808.5, 21.01, 2, 0);
  const [x, z] = trees;
  const fit = residentialCrownLookup(course)(...trees);
  const bounds = { minX: x - 24, maxX: x + 24, minZ: z - 24, maxZ: z + 24 };
  const shadows = buildCanopyShadows({ ...world, trees, course, bounds }, new Vector3(0, 1, 0), 1.5);
  const toward = angle => shadowAt(shadows, x + 5 * Math.cos(angle), 225, z - 5 * Math.sin(angle));
  try {
    assert.ok(toward(fit.angle).density > 0.30);
    assert.equal(toward(fit.angle + Math.PI / 2).density, 0);
  } finally {
    shadows.texture.dispose();
  }
});

test('locations without potential casters or without sunlight can use the existing ground shade', () => {
  assert.equal(buildCanopyShadows({ ...world, trees: new Float32Array(0) }, new Vector3(0, 1, 0)), null);
  assert.equal(buildCanopyShadows(world, new Vector3(1, 0, 0)), null);
});

test('surveyed walls cast shade beside a building and leave its courtyard and roof in the sun', () => {
  const buildings = [{
    poly: [[-9, -8], [9, -8], [9, 8], [-9, 8]],
    courtyards: [[[-5, -4], [-5, 4], [5, 4], [5, -4]]],
    height: 7,
  }];
  const scene = { ...world, trees: null, course: { buildings } };
  const angled = buildCanopyShadows(scene, new Vector3(-0.6, 0.8, 0), 1.5);
  const overhead = buildCanopyShadows(scene, new Vector3(0, 1, 0), 1.5);
  try {
    assert.equal(shadowAt(angled, -10.5, 225, 5, 2).density, 0);
    const yard = shadowAt(angled, 12, 225, 5, 2);
    assert.equal(yard.density, 1);
    assert.ok(yard.blocker > 231.8 && yard.blocker < 232.2);
    assert.ok(shadowAt(angled, 6.75, 232, 5, 2).blocker - 232 < 0.2);
    assert.equal(shadowAt(overhead, 0, 225, 0, 2).density, 0);
    assert.equal(shadowAt(overhead, 7, 225, 0, 2).density, 1);
  } finally {
    angled.texture.dispose();
    overhead.texture.dispose();
  }
});

test('bridge shade uses the measured deck elevation and bare terrain at the abutments', () => {
  const drivableBridges = [{ a: [0, -12], b: [0, 12], half: 4, deck: [[0, 231], [0.5, 234], [1, 232]] }];
  const shadows = buildCanopyShadows({
    ...world,
    course: { drivableBridges },
    trees: null,
    heightAt: () => 234,
    terrainHeightAt: () => 225,
  }, new Vector3(0, 1, 0), 1.5);
  try {
    assert.ok(shadowAt(shadows, 0, 225, 0, 2).blocker > 233.5);
    assert.ok(shadowAt(shadows, 0, 234, 0, 2).blocker - 234 < 0.2);
    assert.ok(shadowAt(shadows, 0, 225, -11.6, 2).blocker < 226);
    assert.equal(shadowAt(shadows, 6, 225, 0, 2).density, 0);
  } finally {
    shadows.texture.dispose();
  }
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
