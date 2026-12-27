// The dust behind cars (wheel-dust.js): which ground gives it, how much, and that it counts metres and not frames.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { WheelDust } from '../../public/golf/js/wheel-dust.js';
import { EffectParticles, FX } from '../../public/golf/js/effect-particles.js';
import { seeded } from './drive-helpers.mjs';

const wheels = [{ x: -0.8, z: -1.3, w: 0.2, front: true }, { x: 0.8, z: -1.3, w: 0.2, front: true }, { x: -0.8, z: 1.3, w: 0.2 }, { x: 0.8, z: 1.3, w: 0.2 }];
const gravel = [{ pts: [[0, 200], [0, -400]], width: 6, surface: 'gravel' }];
const world = (code, roads = []) => ({ surfaceAt: () => code, heightAt: () => 0, course: { roads } });

/** Drive a car north for a while; what it raised, in puffs. */
function drive(ground, { speed = 18, seconds = 3, fps = 60, wetness = 0, snow = 0, y = 0, eye = { x: 6, z: -20 } } = {}) {
  const P = new EffectParticles('high'), dust = new WheelDust(ground, () => P, seeded(8)), spin = {}, K = { wheels };
  let z = 0, chips = 0;
  for (let f = 1; f <= seconds * fps; f++) {
    z -= speed / fps;
    dust.weather(f / fps, wetness, snow);
    dust.drive(spin, K, 0, y, z, 0, speed, 1 / fps, eye);
  }
  for (let i = P.sharpStart; i < P.nextSharp; i++) chips += P.store[i * 24 + 16] === FX.CHIP;
  const out = { puffs: P.nextSoft, chips, rgb: [...P.store.slice(12, 15)], opacity: P.store[15] };
  P.dispose();
  return out;
}

test('a gravel road leaves a plume, pavement none, a field a little brown, snow a white powder', () => {
  const road = drive(world(SURFACE.ROAD, gravel)), paved = drive(world(SURFACE.ROAD)), field = drive(world(SURFACE.ROUGH)), snow = drive(world(SURFACE.ROAD), { snow: 0.6 });
  assert.equal(paved.puffs, 0);
  assert.ok(road.puffs > 50 && road.chips > 0);
  assert.ok(field.opacity < road.opacity * 0.7 && field.rgb[0] < road.rgb[0] * 0.6);
  assert.ok(snow.puffs > 20 && snow.rgb.every(c => c > 0.7));
});

test('rain ties the dust down; a crawl, a jump and a car far away raise none', () => {
  const lane = world(SURFACE.ROAD, gravel);
  assert.equal(drive(lane, { wetness: 0.6 }).puffs, 0);
  assert.ok(drive(lane, { wetness: 0.15 }).opacity < drive(lane).opacity);
  assert.equal(drive(lane, { speed: 2 }).puffs, 0);
  assert.equal(drive(lane, { y: 1.2 }).puffs, 0);
  assert.equal(drive(lane, { eye: { x: 900, z: 0 } }).puffs, 0);
  assert.ok(drive(lane, { eye: { x: 200, z: 0 } }).puffs < drive(lane).puffs / 3, 'coarser from afar');
});

test('a plume is as thick at 25 frames a second as at 120', () => {
  const lane = world(SURFACE.ROAD, gravel), slow = drive(lane, { fps: 25 }).puffs, fast = drive(lane, { fps: 120 }).puffs;
  assert.ok(Math.abs(slow - fast) <= fast * 0.08, `${slow} and ${fast}`);
});

test('a rotor near the ground blows out a ring of what lies there; up high, switched off or in the wet it does not', () => {
  const wash = ({ ground = world(SURFACE.ROUGH), y = 1.5, rotor = 1, wetness = 0, seconds = 2 } = {}) => {
    const P = new EffectParticles('high'), dust = new WheelDust(ground, () => P, seeded(3));
    for (let f = 1; f <= seconds * 60; f++) { dust.weather(f / 60, wetness, 0); dust.wash(0, y, 0, rotor, 9.4, 1 / 60, { x: 10, z: 0 }); }
    let outward = 0;
    for (let i = 0; i < P.nextSoft; i++) { const s = P.store, o = i * 24; outward += s[o] * s[o + 4] + s[o + 2] * s[o + 6] > 0; }
    const out = { puffs: P.nextSoft, outward, red: P.store[12] };
    P.dispose();
    return out;
  };
  const low = wash(), pond = wash({ ground: { ...world(SURFACE.WATER), waterAt: () => ({ level: 0, depth: 2 }) } });
  assert.ok(low.puffs > 60 && low.outward === low.puffs, 'every puff runs away from the middle');
  assert.ok(pond.puffs > 60 && pond.red > 0.7, 'white spray over water');
  assert.ok(wash({ y: 12 }).puffs < low.puffs * 0.6, 'weaker from higher up');
  assert.equal(wash({ y: 25 }).puffs, 0);
  assert.equal(wash({ rotor: 0.4 }).puffs, 0);
  assert.equal(wash({ wetness: 0.8 }).puffs, 0);
});
