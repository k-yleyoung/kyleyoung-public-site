import test from 'node:test';
import assert from 'node:assert/strict';
import { SURFACE } from '../../public/golf/js/config.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { absorbTerrain, tyreLoad, suspensionCompliance, SUSPENSION } from '../../public/golf/js/suspension.js';

const fakeWorld = (heightAt) => ({
  heightAt: (x, z) => heightAt(x, z),
  waterAt: () => null,
  surfaceAt: () => SURFACE.PATH,
  streetSurfaceAt: () => SURFACE.PATH,
  buildingAt: () => null,
  inBounds: () => true,
  treesNear: () => [],
});
const flat = fakeWorld(() => 0);
// A 12 cm curb face across the road at z = 0 (cars drive toward -z at heading 0).
const curb = fakeWorld((x, z) => (z < 0 ? .12 : 0));
// A blind crest at z = 0.
const crest = fakeWorld((x, z) => 3 - .004 * z * z);
const groundPitch = (v, world) => {
  const s = 1.35, fx = Math.sin(v.heading), fz = -Math.cos(v.heading);
  return Math.atan2(world.heightAt(v.x + fx * s, v.z + fz * s) - world.heightAt(v.x - fx * s, v.z - fz * s), 2 * s);
};

function drive(world, { z = 20, speed = 6, dt = 1 / 60, seconds = 3, throttle = .3, kind = 'car' } = {}) {
  const v = newVehicle(kind, [0, z], 0);
  v.speed = speed;
  const trace = [];
  for (let t = 0; t < seconds - 1e-9; t += dt) {
    vehicleStep(v, { throttle }, world, dt);
    trace.push({ z: v.z, pitch: v.pitch, offset: v.impactMotion?.pitch ?? 0, load: tyreLoad(v) });
  }
  return { v, trace };
}

test('flat road creates no suspension motion and full grip', () => {
  const { v, trace } = drive(flat, { speed: 20, seconds: 2 });
  assert.equal(v.impactMotion, undefined);
  assert.ok(trace.every((p) => p.pitch === 0 && p.load === 1));
});

test('a curb is absorbed as a short damped bob, not a rigid snap', () => {
  const { v, trace } = drive(curb, { z: 8, speed: 5, seconds: 4, throttle: 0 });
  assert.ok(trace.every((p) => Number.isFinite(p.pitch) && Number.isFinite(p.offset)));
  const hit = trace.findIndex((p) => p.offset !== 0);
  assert.ok(hit >= 0, 'curb produced a body response');
  // Body resists the ground change while crossing, within the camera-safe cap.
  const peak = Math.max(...trace.map((p) => Math.abs(p.offset)));
  assert.ok(peak > .005 && peak <= SUSPENSION.maxPitch + 1e-9, `peak ${peak}`);
  // Settles well after the car is fully up the curb.
  assert.ok(Math.abs(v.impactMotion?.pitch ?? 0) < 2e-3);
  assert.ok(Math.abs(v.pitch - groundPitch(v, curb)) < 2e-3);
  assert.equal(v.health, newVehicle('car', [0, 0], 0).health, 'ordinary curbs never damage the car');
});

test('suspension response is frame-rate independent and deterministic', () => {
  const run = (dt) => drive(curb, { z: 8, speed: 5, seconds: 3, dt, throttle: 0 });
  const a = run(1 / 30), b = run(1 / 120), c = run(1 / 30);
  assert.ok(Math.abs(a.v.z - b.v.z) < .15);
  assert.ok(Math.abs(a.v.pitch - b.v.pitch) < .01);
  const peakA = Math.max(...a.trace.map((p) => Math.abs(p.offset)));
  const peakB = Math.max(...b.trace.map((p) => Math.abs(p.offset)));
  assert.ok(Math.abs(peakA - peakB) < .02, `${peakA} vs ${peakB}`);
  assert.deepEqual(a.trace, c.trace);
});

test('a fast crest unloads the tyres; parking speeds keep full grip', () => {
  const fast = drive(crest, { z: 45, speed: 25, seconds: 1.6, throttle: 1 });
  const atTop = fast.trace.filter((p) => Math.abs(p.z) < 10);
  assert.ok(atTop.length > 0);
  assert.ok(Math.min(...atTop.map((p) => p.load)) < .8, 'car goes light over the crest');
  assert.ok(fast.trace.every((p) => p.load >= SUSPENSION.minLoad - 1e-9 && p.load <= SUSPENSION.maxLoad + 1e-9));
  const slow = drive(crest, { z: 8, speed: 3, seconds: 4, throttle: 0 });
  assert.ok(slow.trace.every((p) => p.load === 1));
});

test('teleports reset history instead of kicking the body', () => {
  const v = { x: 0, z: 0, speed: 10 };
  const s = { mass: 1500 };
  absorbTerrain(v, s, 0, 0, 0, 1 / 60);
  v.x = 500;
  absorbTerrain(v, s, .3, -.2, 40, 1 / 60);
  assert.equal(v.impactMotion, undefined);
  assert.equal(tyreLoad(v), 1);
  absorbTerrain(v, s, NaN, 0, 0, 1 / 60);
  assert.equal(v.impactMotion, undefined);
  assert.ok(suspensionCompliance({ tracked: true }) < suspensionCompliance({ mass: 5000 }));
  assert.ok(suspensionCompliance({ mass: 5000 }) < suspensionCompliance({ mass: 1500 }));
});
