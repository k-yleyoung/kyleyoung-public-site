import assert from 'node:assert/strict';
import test from 'node:test';
import { FarLamps } from '../../public/golf/js/far-lamps.js';
import { StreetLights } from '../../public/golf/js/street-lights.js';
import { weatherUniforms } from '../../public/golf/js/weather-light.js';

const world = { heightAt: () => 20 };
const items = new Map([['a', Array.from({ length: 200 }, (_, i) => ({ type: 'light', x: i * 30, z: 0, heading: 0, style: i % 4 ? undefined : 'globe' }))]]);

test('every lamp in town shows from afar at night, in one draw call, and none by day', () => {
  const lights = new StreetLights(world, items, { terrainDetail: 0.6 }), far = new FarLamps(lights, weatherUniforms());
  try {
    lights.update(0, 0, 0); far.update();
    assert.equal(far.mesh.visible, false, 'day');
    lights.update(0, 0, 1); far.update();
    assert.equal(far.mesh.visible, true);
    assert.ok(lights.mesh.geometry.instanceCount <= 40, 'the near halos keep their budget');
    assert.equal(far.mesh.geometry.instanceCount, 200);
    assert.equal(far.mesh.material.uniforms.uNear.value, lights.range, 'the points begin where the halos end');
    assert.equal(far.mesh.material.uniforms.uStreetNight, lights.uniforms.uStreetNight, 'both dim together');
  } finally { far.dispose(); lights.dispose(); }
});

test('a lamp whose post is knocked down goes out from afar too, and comes back with it', () => {
  const lights = new StreetLights(world, items), far = new FarLamps(lights, weatherUniforms());
  try {
    lights.update(0, 0, 1); far.update();
    const uploads = far.lamps.version;
    lights.update(500, 0, 1); far.update();
    assert.equal(far.lamps.version, uploads, 'driving around uploads nothing');
    assert.equal(lights.hide(300, 0), 1);
    far.update();
    assert.equal(far.mesh.geometry.instanceCount, 199);
    lights.show(300, 0);
    far.update();
    assert.equal(far.mesh.geometry.instanceCount, 200);
  } finally { far.dispose(); lights.dispose(); }
});

test('a map without lamps draws nothing', () => {
  const lights = new StreetLights(world, new Map()), far = new FarLamps(lights, weatherUniforms());
  lights.update(0, 0, 1); far.update();
  assert.equal(far.mesh.visible, false);
  far.dispose(); lights.dispose();
});
