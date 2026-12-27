import assert from 'node:assert/strict';
import test from 'node:test';
import { PerspectiveCamera, Scene } from 'three';
import { SURFACE } from '../../public/golf/js/config.js';
import { StreetWeatherEffects } from '../../public/golf/js/street-weather-effects.js';
import { EffectParticles, FX } from '../../public/golf/js/effect-particles.js';

const STRIDE = 24;

const sedan = { id: 1, kind: 'car', x: 0, y: 220, z: -12, heading: 0, speed: 17 };
const paved = { heightAt: (x, z) => 220 + z * 0.02, surfaceAt: () => SURFACE.ROAD };

function setup(tier, world) {
  const scene = new Scene();
  const camera = new PerspectiveCamera();
  camera.position.set(0, 223, 0);
  const P = new EffectParticles(tier);
  const effects = new StreetWeatherEffects(scene, tier, world, null, () => P);
  const born = kind => { const list = []; for (let i = 0; i < P.capacity; i++) if (P.store[i * STRIDE + 3] > -100 && P.store[i * STRIDE + 16] === kind) list.push(P.store.subarray(i * STRIDE, (i + 1) * STRIDE)); return list; };
  return {
    scene, effects, P, born,
    tick: (time, state = {}) => effects.update({ camera, time, rain: 0.9, wetness: 0.9, cars: [sedan], ...state }),
    done() { effects.dispose(); P.dispose(); },
  };
}

test('rain and tire spray follow their outdoor, shelter and damp pavement lifecycle', () => {
  const { effects, tick, scene, P, done } = setup('medium', paved);
  tick(0, { rain: 0, wetness: 0 });
  assert.equal(effects.rain.visible, false);
  assert.equal(P.alive(0), 0);
  tick(0.07);
  assert.equal(effects.rain.visible, true);
  assert.ok(P.alive(0.07) > 0);
  assert.equal(scene.children.length, 1);
  assert.ok(scene.children.every(mesh => mesh.material.depthTest && !mesh.material.depthWrite));

  const before = P.next;
  tick(0.14, { rain: 0 });
  assert.equal(effects.rain.visible, false);
  assert.ok(P.next > before, 'wet streets keep producing spray after the rain passes');
  tick(0.21, { cars: [] });
  assert.ok(P.alive(0.21) > 0, 'the last short wake can dissipate');
  const last = P.next;
  for (let i = 4; i < 45; i++) tick(i * 0.07, { cars: [] });
  assert.equal(P.next, last);
  assert.equal(P.alive(3.2), 0);

  tick(3.21);
  tick(3.28);
  assert.equal(effects.rain.visible, true);
  const wet = P.next;
  assert.ok(wet > last);
  tick(3.33, { sheltered: true });
  assert.equal(effects.rain.geometry.instanceCount, 0);
  assert.ok(scene.children.every(mesh => !mesh.visible));
  tick(3.34, { wetness: 0, rain: 1 });
  assert.equal(effects.rain.visible, true);
  assert.equal(P.next, wet, 'no spray under a roof or off a dry road');
  done();
  assert.equal(scene.children.length, 0);
});

test('display tiers and reduced-motion states keep the stable batches within allocation', () => {
  const low = setup('low', paved);
  const high = setup('high', paved);
  const cars = Array.from({ length: 80 }, (_, i) => ({ ...sedan, id: i, x: (i % 10) - 4, z: -4 - i / 2 }));
  const rainSeeds = high.effects.rain.geometry.getAttribute('aDrop');
  for (const { tick } of [low, high]) {
    for (let i = 0; i < 180; i++) tick(i / 30, { cars, rain: 1, wetness: 1 });
  }
  assert.ok(low.effects.rain.geometry.instanceCount < high.effects.rain.geometry.instanceCount);
  assert.equal(high.effects.rain.geometry.instanceCount, rainSeeds.count);
  assert.equal(rainSeeds.version, 0, 'weather moves rain through shader uniforms');
  // A crowded wet street takes at most a fifth of the store, so an explosion there still has its smoke.
  for (const { P } of [low, high]) {
    assert.ok(P.alive(5.97, FX.PUFF) > 20 && P.alive(5.97, FX.PUFF) < P.softEnd * 0.2, `${P.tier}: ${P.alive(5.97, FX.PUFF)} puffs`);
    assert.ok(P.alive(5.97, FX.DROP) < (P.sharpEnd - P.sharpStart) * 0.2, `${P.tier}: ${P.alive(5.97, FX.DROP)} drops`);
  }
  const fullCount = high.effects.rain.geometry.instanceCount;
  const u = high.effects.rain.material.uniforms;
  const phase = u.uFallPhase.value, spray = high.P.next;
  high.tick(6, { rain: 1, windX: 7, windZ: -4, graphicsRung: 3, reducedMotion: true });
  assert.ok(high.effects.rain.geometry.instanceCount > 0 && high.effects.rain.geometry.instanceCount < fullCount * 0.12);
  assert.ok(u.uFallPhase.value > phase && u.uFallPhase.value - phase < 0.029);
  assert.ok(u.uDrift.value.x > 0 && u.uDrift.value.y < 0);
  assert.equal(high.P.next, spray, 'no spray for those who asked for less motion');
  low.done();
  high.done();
});

test('spray follows the trailing axle and leaves dry shoulders without a wake', () => {
  const world = { ...paved, streetSurfaceAt: (x) => x < 0 ? SURFACE.ROAD : SURFACE.ROUGH };
  const { tick, born, done } = setup('medium', world);
  tick(0);
  tick(0.055);
  let mist = born(FX.PUFF);
  assert.equal(mist.length, 1, 'only the tire on the paving emits');
  const [x, y, z, , vx, vy, vz] = mist[0];
  assert.ok(x < -0.6 && x > -0.9);
  assert.ok(z > sedan.z + 1);
  assert.ok(Math.abs(y - (world.heightAt(0, z) + 0.14)) < 0.0001);
  // The car drags its mist along, more slowly than it drives, so the cloud trails behind it and spreads outward.
  assert.ok(vz < 0 && vz > -sedan.speed * 0.5 && vy > 0 && vx < 0, `${vx}, ${vy}, ${vz}`);

  const backing = { ...sedan, speed: -7 };
  tick(0.11, { cars: [backing] });
  mist = born(FX.PUFF);
  assert.ok(mist[1][2] < sedan.z - 1);
  assert.ok(mist[1][6] > 0);
  done();
});

test('faster cars raise a bigger cloud that hangs longer', () => {
  const mean = speed => { const { tick, born, done } = setup('high', paved); for (let i = 0; i < 60; i++) tick(i / 30, { cars: [{ ...sedan, speed }] }); const list = born(FX.PUFF), n = list.length;
    const out = [9, 7, 15].map(k => list.reduce((sum, p) => sum + p[k], 0) / n); done(); return out; };
  const [townSize, townLife, townAlpha] = mean(9), [size, life, alpha] = mean(29);
  assert.ok(size > townSize * 1.7 && life > townLife * 1.7 && alpha > townAlpha * 1.7);
});

test('only a bounded set of nearby cars emit, with priority for the driven car', () => {
  const { tick, born, done } = setup('low', paved);
  const vehicle = { ...sedan, id: 2, x: 14 };
  const near = { ...sedan, id: 3, x: 5, z: -6 };
  const far = { ...sedan, id: 4, x: 48 };
  const helicopter = { ...sedan, id: 5, kind: 'heli' };
  const parked = { ...sedan, id: 6, speed: 0 };
  const cars = [far, parked, vehicle, helicopter, near, sedan];
  tick(0, { vehicle, cars });
  tick(0.08, { vehicle, cars });
  const mist = born(FX.PUFF);
  assert.equal(mist.length, 4);
  assert.ok(Math.abs((mist[0][0] + mist[1][0]) / 2 - vehicle.x) < 0.001);
  assert.ok(Math.abs((mist[2][0] + mist[3][0]) / 2 - near.x) < 0.001);
  tick(5, { vehicle, cars });
  const all = born(FX.PUFF);
  assert.equal(all.length, 4 + 2 * 2, 'a long frame may emit one fresh short batch');
  assert.ok(all.slice(4).every(p => p[3] > 4.9), 'no wake from before the clock gap');
  done();
});
