import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Scene } from 'three';
import { SURFACE } from '../../public/golf/js/config.js';
import { StreetWeatherEffects } from '../../public/golf/js/street-weather-effects.js';

function setup(tier = 'high', overrides = {}) {
  const scene = new Scene();
  const camera = new PerspectiveCamera();
  camera.position.set(4, 224, 0);
  const world = {
    heightAt: (x, z) => 220 + 0.04 * x - 0.055 * z,
    surfaceAt: () => SURFACE.ROAD,
    ...overrides,
  };
  const effects = new StreetWeatherEffects(scene, tier, world);
  const mesh = effects.splashes.mesh;
  const tick = (time, options) => effects.update({ camera, time, wetness: 1, rain: 1, ...options });
  tick(0);
  return { scene, camera, world, effects, mesh, tick };
}

test('droplet contacts stay on sloping pavement as the viewer moves and turns', () => {
  const { mesh, effects, world, tick, camera } = setup('high', {
    streetSurfaceAt: (x) => x < 4 ? SURFACE.ROUGH : SURFACE.ROAD,
    buildingAt: (x, z, includeCover) => includeCover && z < -8 ? { kind: 'carport' } : null,
  });
  tick(0.085, { windX: 6, windZ: -2 });
  assert.equal(mesh.parent, effects.rain);
  assert.ok(mesh.visible);
  assert.equal(mesh.material.uniforms.uFallWind, effects.rain.material.uniforms.uWind);
  const { aStrike, aLanding } = mesh.geometry.attributes;
  const first = mesh.geometry.instanceCount;
  assert.ok(first > 0);
  const start = aStrike.array.slice(0, first * 4);
  for (let i = 0; i < first; i++) {
    const x = aStrike.getX(i), z = aStrike.getZ(i);
    assert.ok(x >= 4 && z >= -8 && z < 0);
    assert.ok(Math.abs(aStrike.getY(i) - world.heightAt(x, z) - 0.083) < 0.00002);
    assert.ok(Math.abs(aLanding.getX(i) - 0.04) < 1e-6);
    assert.ok(Math.abs(aLanding.getY(i) + 0.055) < 1e-6);
    assert.ok(aStrike.getW(i) > 0.06 && aLanding.getW(i) > 0.4);
  }
  camera.position.x += 1;
  camera.rotateY(Math.PI);
  tick(0.17);
  assert.deepEqual(aStrike.array.slice(0, start.length), start);
  assert.ok(mesh.geometry.instanceCount > first);
  for (let i = first; i < mesh.geometry.instanceCount; i++) assert.ok(aStrike.getZ(i) > 0);
  effects.dispose();
});

test('open water, buildings, steps, steep grades, obstructed decks and invalid heights stay clear', () => {
  const scenes = [
    { surfaceAt: () => SURFACE.WATER },
    { surfaceAt: () => SURFACE.BUILDING },
    { buildingAt: () => ({ kind: 'pavilion' }) },
    { heightAt: (x) => 218 + x * 0.3 },
    { heightAt: () => 226 },
    { heightAt: () => NaN },
    { heightAt: (x, z) => z > 0 ? 220 : NaN },
  ];
  for (const world of scenes) {
    const { mesh, tick, effects } = setup('high', world);
    for (let i = 1; i < 12; i++) tick(i * 0.05);
    assert.equal(mesh.visible, false);
    assert.equal(mesh.geometry.instanceCount, 0);
    effects.dispose();
  }
  // Reject an isolated ledge even if central differences give a flat normal.
  const { effects, mesh } = setup('high', { heightAt: (x) => x === 0 ? 220.07 : 220 });
  effects.splashes.strike(0, -1, 224, 0);
  assert.equal(mesh.geometry.instanceCount, 0);
  effects.dispose();
});

test('shelter, snow, reduced motion and dry skies stop contacts immediately and avoid street queries', () => {
  let samples = 0;
  const { effects, tick, mesh } = setup('medium', {
    streetSurfaceAt: () => { samples++; return SURFACE.PATH; },
  });
  let time = 0;
  for (const state of [{ rain: 0 }, { sheltered: true }, { wetness: 0 }, { reducedMotion: true }, { snow: 1 }]) {
    tick(time += 0.06);
    assert.ok(mesh.visible);
    samples = 0;
    tick(time += 0.06, state);
    assert.equal(mesh.visible, false);
    assert.equal(mesh.geometry.instanceCount, 0);
    assert.equal(samples, 0);
  }
  tick(time += 0.08);
  const strike = mesh.geometry.attributes.aStrike;
  tick(33);
  assert.ok(mesh.geometry.instanceCount > 0);
  for (let i = 0; i < mesh.geometry.instanceCount; i++) assert.ok(strike.getW(i) > 32.95);
  effects.dispose();
});

test('rain uses a fixed pool, bounded sample attempts, and one draw across all impact phases', () => {
  const counts = [];
  for (const tier of ['low', 'medium', 'high']) {
    let attempts = 0;
    const { mesh, tick, effects } = setup(tier, {
      streetSurfaceAt: () => { attempts++; return SURFACE.ROAD; },
    });
    const { geometry, material } = mesh;
    const { aStrike, aLanding } = geometry.attributes;
    assert.ok(geometry.isInstancedBufferGeometry && geometry.groups.length === 0);
    assert.equal(geometry.index.count, 4 * 6);
    assert.ok(material.transparent && material.depthTest && !material.depthWrite);
    for (let i = 1; i <= 90; i++) tick(i / 30);
    assert.equal(geometry.instanceCount, aStrike.count);
    assert.equal(geometry.attributes.aStrike, aStrike);
    assert.equal(geometry.attributes.aLanding, aLanding);
    assert.ok(attempts <= 5 * aStrike.count);
    const full = attempts;
    const version = aStrike.version;
    tick(3);
    assert.equal(aStrike.version, version, 'no buffer upload while time is paused');
    for (let i = 1; i <= 90; i++) tick(3 + i / 30, { graphicsRung: 3 });
    assert.ok(attempts - full < 0.5 * full);
    counts.push(full);
    let disposed = 0;
    for (const part of [geometry, material]) part.addEventListener('dispose', () => disposed++);
    effects.dispose();
    assert.equal(mesh.parent, null);
    assert.equal(disposed, 2);
  }
  assert.ok(counts[0] < counts[1] && counts[1] < counts[2]);
});
