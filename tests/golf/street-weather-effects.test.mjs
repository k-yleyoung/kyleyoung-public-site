import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Scene } from 'three';
import { SURFACE } from '../../public/golf/js/config.js';
import { StreetWeatherEffects } from '../../public/golf/js/street-weather-effects.js';

const sedan = { id: 1, kind: 'car', x: 0, y: 220, z: -12, heading: 0, speed: 17 };
const paved = { heightAt: (x, z) => 220 + z * 0.02, surfaceAt: () => SURFACE.ROAD };

function setup(tier, world) {
  const scene = new Scene();
  const camera = new PerspectiveCamera();
  camera.position.set(0, 223, 0);
  const effects = new StreetWeatherEffects(scene, tier, world);
  return {
    scene, effects,
    tick: (time, state = {}) => effects.update({ camera, time, rain: 0.9, wetness: 0.9, cars: [sedan], ...state }),
  };
}

test('rain and tire spray follow their outdoor, shelter and damp pavement lifecycle', () => {
  const { effects, tick, scene } = setup('medium', paved);
  tick(0, { rain: 0, wetness: 0 });
  assert.equal(effects.rain.visible, false);
  assert.equal(effects.spray.visible, false);
  tick(0.07);
  assert.equal(effects.rain.visible, true);
  assert.equal(effects.spray.visible, true);
  assert.equal(scene.children.length, 2);
  assert.ok(scene.children.every(mesh => mesh.material.depthTest && !mesh.material.depthWrite));

  tick(0.14, { rain: 0 });
  assert.equal(effects.rain.visible, false);
  assert.equal(effects.spray.visible, true, 'wet streets keep producing spray after the rain passes');
  tick(0.21, { cars: [] });
  assert.equal(effects.spray.visible, true, 'the last short wake can dissipate');
  for (let i = 4; i < 25; i++) tick(i * 0.07, { cars: [] });
  assert.equal(effects.spray.visible, false);
  assert.equal(effects.spray.geometry.instanceCount, 0);

  tick(1.8);
  assert.equal(effects.rain.visible, true);
  assert.equal(effects.spray.visible, true);
  tick(1.85, { sheltered: true });
  assert.equal(effects.rain.geometry.instanceCount, 0);
  assert.equal(effects.spray.geometry.instanceCount, 0);
  assert.ok(scene.children.every(mesh => !mesh.visible));
  tick(1.86, { wetness: 0, rain: 1 });
  assert.equal(effects.rain.visible, true);
  assert.equal(effects.spray.visible, false);
  effects.dispose();
  assert.equal(scene.children.length, 0);
});

test('display tiers and reduced-motion states keep the stable batches within allocation', () => {
  const low = setup('low', paved);
  const high = setup('high', paved);
  const cars = Array.from({ length: 80 }, (_, i) => ({ ...sedan, id: i, x: (i % 10) - 4, z: -4 - i / 2 }));
  const rainSeeds = high.effects.rain.geometry.getAttribute('aDrop');
  const origin = high.effects.spray.geometry.getAttribute('aOrigin');
  for (const { tick } of [low, high]) {
    for (let i = 0; i < 180; i++) tick(i / 30, { cars, rain: 1, wetness: 1 });
  }
  assert.ok(low.effects.rain.geometry.instanceCount < high.effects.rain.geometry.instanceCount);
  assert.equal(high.effects.rain.geometry.instanceCount, rainSeeds.count);
  assert.equal(rainSeeds.version, 0, 'weather moves rain through shader uniforms');
  assert.equal(high.effects.spray.geometry.getAttribute('aOrigin'), origin);
  assert.equal(high.effects.spray.geometry.instanceCount, origin.count);
  const fullCount = high.effects.rain.geometry.instanceCount;
  const u = high.effects.rain.material.uniforms;
  const phase = u.uFallPhase.value;
  high.tick(6, { rain: 1, windX: 7, windZ: -4, graphicsRung: 3, reducedMotion: true });
  assert.ok(high.effects.rain.geometry.instanceCount > 0 && high.effects.rain.geometry.instanceCount < fullCount * 0.12);
  assert.ok(u.uFallPhase.value > phase && u.uFallPhase.value - phase < 0.029);
  assert.ok(u.uDrift.value.x > 0 && u.uDrift.value.y < 0);
  assert.equal(high.effects.spray.visible, false);
  low.effects.dispose();
  high.effects.dispose();
});

test('spray follows the trailing axle and leaves dry shoulders without a wake', () => {
  const world = { ...paved, streetSurfaceAt: (x) => x < 0 ? SURFACE.ROAD : SURFACE.ROUGH };
  const { effects, tick } = setup('medium', world);
  tick(0);
  tick(0.055);
  const origin = effects.spray.geometry.getAttribute('aOrigin');
  const velocity = effects.spray.geometry.getAttribute('aVelocity');
  assert.equal(effects.spray.geometry.instanceCount, 1, 'only the tire on the paving emits');
  assert.ok(origin.getX(0) < -0.6 && origin.getX(0) > -0.9);
  assert.ok(origin.getZ(0) > sedan.z + 1);
  assert.ok(Math.abs(origin.getY(0) - (world.heightAt(0, origin.getZ(0)) + 0.07)) < 0.0001);
  assert.ok(velocity.getZ(0) > 0, 'the wake is thrown back from a northbound car');

  const backing = { ...sedan, speed: -7 };
  tick(0.11, { cars: [backing] });
  assert.ok(origin.getZ(1) < sedan.z - 1);
  assert.ok(velocity.getZ(1) < 0);
  effects.dispose();
});

test('only a bounded set of nearby cars emit, with priority for the driven car', () => {
  const { effects, tick } = setup('low', paved);
  const vehicle = { ...sedan, id: 2, x: 14 };
  const near = { ...sedan, id: 3, x: 5, z: -6 };
  const far = { ...sedan, id: 4, x: 40 };
  const helicopter = { ...sedan, id: 5, kind: 'heli' };
  const parked = { ...sedan, id: 6, speed: 0 };
  const cars = [far, parked, vehicle, helicopter, near, sedan];
  tick(0, { vehicle, cars });
  tick(0.06, { vehicle, cars });
  assert.equal(effects.spray.geometry.instanceCount, 4);
  const origin = effects.spray.geometry.getAttribute('aOrigin');
  assert.ok(Math.abs((origin.getX(0) + origin.getX(1)) / 2 - vehicle.x) < 0.001);
  assert.ok(Math.abs((origin.getX(2) + origin.getX(3)) / 2 - near.x) < 0.001);
  tick(5, { vehicle, cars });
  assert.equal(effects.spray.geometry.instanceCount, 2 * 2, 'a long frame may emit one fresh short batch');
  assert.ok(effects.spray.geometry.getAttribute('aPuff').getX(0) > 4.9, 'no wake from before the clock gap survives');
  effects.dispose();
});
