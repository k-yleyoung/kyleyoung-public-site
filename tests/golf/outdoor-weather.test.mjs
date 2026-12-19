import assert from 'node:assert/strict';
import test from 'node:test';
import { cloudCoverAt, createOutdoorWeather } from '../../public/golf/js/outdoor-weather.js';
import { buildCanopyShadows } from '../../public/golf/js/canopy-shadows.js';
import { Vector3 } from 'three';

const course = { version: 2, origin: { e: 452450, n: 4406715, zone: 15 } };

test('the reference cloud banks stay local and their edges transition continuously', () => {
  assert.ok(cloudCoverAt(course, -143.5, -535.1) > 0.9); // Fairview
  assert.ok(cloudCoverAt(course, 174.0, -1252.0) > 0.9); // Grand Drive
  assert.ok(cloudCoverAt(course, 2818.7, 3502.8) >= 0.9); // Butternut
  assert.ok(cloudCoverAt(course, 2995.95, 3796.93) < 0.1); // Route CC
  assert.equal(cloudCoverAt(null, -143.5, -535.1), cloudCoverAt(course, 100, 2300));
  const path = Array.from({ length: 301 }, (_, index) => cloudCoverAt(course, 2818.7 + index, 3502.8));
  assert.ok(path.every((cover, index) => !index || Math.abs(cover - path[index - 1]) < 0.01));
});

test('a streamed move updates the same cloud uniform used by outdoor shadows', () => {
  const weather = createOutdoorWeather(course);
  const world = { course, bounds: { minX: -2, minZ: -2, maxX: 4, maxZ: 4 },
    trees: new Float32Array([1, 1, 3, .8, 0]), heightAt: () => 232 };
  const shadows = buildCanopyShadows(world, new Vector3(0.4, 1, 0.4).normalize(), 1, 128, weather.cover);
  assert.equal(shadows.uniforms.uOutdoorCloud, weather.cover);
  weather.update(-143.5, -535.1);
  assert.equal(shadows.uniforms.uOutdoorCloud.value, cloudCoverAt(course, -143.5, -535.1));
  weather.update(2995.95, 3796.93);
  weather.update(NaN, 0);
  assert.equal(shadows.uniforms.uOutdoorCloud.value, cloudCoverAt(course, 2995.95, 3796.93));
  shadows.texture.dispose();
});

test('manual skies override the northern cloud bank until the automatic forecast resumes', () => {
  const weather = createOutdoorWeather(course);
  const x = -143.5, z = -535.1;
  weather.update(x, z, .05);
  assert.equal(weather.cover.value, .05);
  weather.update(174, -1252, .05);
  assert.equal(weather.cover.value, .05);
  weather.update(x, z, .91);
  assert.equal(weather.cover.value, .91);
  weather.update(x, z);
  assert.equal(weather.cover.value, cloudCoverAt(course, x, z));
});
