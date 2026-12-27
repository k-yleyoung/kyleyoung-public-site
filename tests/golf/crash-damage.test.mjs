// Crashes beyond dents (crash-damage.js): glass, wheels that come off and roll away (loose-wheels.js), and what is
// left of the steering and the engine.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { VEHICLES, newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { CRASH, WHEEL_GONE, crashParts, loseWheel, panesGone, rollGlass, wear, wheelsGone } from '../../public/golf/js/crash-damage.js';
import { LooseWheel } from '../../public/golf/js/loose-wheels.js';
import { VehicleViews } from '../../public/golf/js/vehicles-view.js';
import * as THREE from 'three';
import { makeWorld } from './helpers.mjs';

const MPH = 0.44704;
const open = makeWorld({ paint: () => SURFACE.ROAD });
const wall = (from) => makeWorld({ paint: () => SURFACE.ROAD, buildings: [{ id: 'w', poly: [[from, -52], [100, -52], [100, -50], [from, -50]], height: 5, style: { wall: 'brick' } }] });
/** Into a brick wall that starts `from` m right of the car's middle. */
function crash(kind, mph, from = -100) {
  const v = newVehicle(kind, [0, -44], 0, { id: 'x' });
  v.speed = mph * MPH;
  for (let i = 0; i < 40 && !v.lastHit; i++) vehicleStep(v, {}, wall(from), 1 / 60, { assist: true });
  return v;
}
function onward(v, input, seconds) {
  Object.assign(v, { x: 0, z: 0, heading: 0, speed: 15, lat: 0, crashYaw: 0, yawRate: 0, impactMotion: undefined });
  for (let i = 0; i < seconds * 60; i++) vehicleStep(v, input, open, 1 / 60, { assist: true });
  return v;
}

test('glass goes with the blow: none in a bump, the windscreen head-on, all of the front in a hard one', () => {
  assert.equal(panesGone(crash('car', 12)), 0);
  assert.deepEqual(Object.keys(crash('car', 28).glassBroken), ['front']);
  assert.deepEqual(Object.keys(crash('car', 40).glassBroken), ['front', 'left', 'right']);
  const side = newVehicle('car', [0, 0], 0);
  crashParts(side, VEHICLES.car, .4, .9, 8, .1);
  crashParts(side, VEHICLES.car, -1.6, -.9, 8, .1);
  assert.deepEqual(Object.keys(side.glassBroken), ['right', 'rearLeft']);
  const rolled = newVehicle('car', [0, 0], 0);
  rollGlass(rolled, VEHICLES.car, 1);
  assert.deepEqual(Object.keys(rolled.glassBroken), ['front', 'rear']);
});

test('only a hard blow at a corner or on a wheel takes one off, never the cart\'s or a test car\'s', () => {
  assert.equal(wheelsGone(crash('car', 60, .45)), 0);
  const v = crash('car', 80, .45);
  assert.deepEqual(v.deflation, [0, WHEEL_GONE, 0, 0]);
  assert.equal(v.wrecked, false);
  assert.equal(wheelsGone(crash('car', 40)), 0, 'square into a wall');
  const hit = (kind, along, across, absorbed, endOn, more = {}) => { const c = Object.assign(newVehicle(kind, [0, 0], 0), more); crashParts(c, VEHICLES[kind], along, across, absorbed, endOn); return wheelsGone(c); };
  assert.equal(hit('car', 1.3, .9, 17, .1), 1);
  assert.equal(hit('car', 1.3, .9, 15.5, .1), 0, 'a slide into a pole at 35 mph');
  assert.equal(hit('car', 0, .9, 17, .1), 0, 'the doors');
  assert.equal(hit('cart', 1, .5, 17, 1), 0);
  // Traffic that will drive on keeps its wheels.
  assert.equal(hit('car', 2.2, .8, 17, 1, { lane: 1, health: 80, maxHealth: 100 }), 0);
  assert.equal(hit('car', 2.2, .8, 17, 1, { lane: 1, health: 30, maxHealth: 100 }), 1);
});

test('a car without a wheel still drives: slowly, and pulling to that side', () => {
  const v = onward(crash('car', 80, .45), { throttle: 1 }, 3);
  assert.ok(v.heading > .25 && v.speed > 6, `${v.heading} ${v.speed}`);
  const held = newVehicle('car', [0, 0], 0);
  loseWheel(held, 0);
  for (let i = 0; i < 20 * 60; i++) { vehicleStep(held, { throttle: 1, steer: Math.max(-1, Math.min(1, -4 * held.heading - .1 * held.x)) }, open, 1 / 60, { assist: true }); if (held.z < -150) held.z += 150; }
  assert.ok(Math.abs(held.heading) < .3, 'and can be held straight');
  assert.ok(held.speed > 25 * MPH && held.speed < 60 * MPH, `${held.speed / MPH} mph`);
  assert.ok(held.rimScrape > 5);
  vehicleStep(held, { throttle: 1 }, makeWorld({ paint: () => SURFACE.ROUGH }), 1 / 60, { assist: true });
  assert.equal(held.rimScrape, 0, 'no sparks off grass');
});

test('a bent front end pulls to its side and gives less lock, a hurt engine pulls less, a sound car has no wear', () => {
  assert.equal(wear(newVehicle('car', [0, 0], 0), VEHICLES.car), null);
  const bent = { health: 70, damageZone: { front: .5, rear: 0, left: 0, right: .2 }, lastHit: { x: .7, z: 2.2, side: 'front' } };
  const one = { ...wear(bent, VEHICLES.car) };
  assert.ok(one.pull > .08 && one.pull <= CRASH.pull && one.lock < .9 && one.power === 1);
  const other = wear({ ...bent, damageZone: { front: .5, rear: 0, left: .2, right: 0 }, lastHit: { x: -.7, z: 2.2, side: 'front' } }, VEHICLES.car);
  assert.ok(Math.abs(other.pull + one.pull) < 1e-9);
  assert.ok(wear({ health: 15 }, VEHICLES.car).power < .8);
  const hurt = Object.assign(newVehicle('car', [0, 0], 0), { health: 70, damageZone: { ...bent.damageZone }, lastHit: { ...bent.lastHit } });
  assert.ok(onward(hurt, { throttle: .5 }, 3).heading > .06);
});

test('a repair brings the glass and the wheels back', () => {
  const v = crash('car', 80, .45);
  v.health = VEHICLES.car.health;
  vehicleStep(v, {}, open, 1 / 60, { assist: true });
  assert.deepEqual([v.damageZone, v.glassBroken, v.deflation, wheelsGone(v)], [undefined, undefined, undefined, 0]);
});

test('a loose wheel rolls on, bounces off walls, falls over and lies still on the ground', () => {
  const w = new LooseWheel(0, .34, 0, 0, 2.2, -14, .34, .2);
  let t = 0, high = 0;
  while (!w.rest && t < 30) { w.step(1 / 60, () => 0); t += 1 / 60; high = Math.max(high, w.y); }
  assert.ok(w.rest && t > 4 && t < 25, `${t}`);
  assert.ok(Math.hypot(w.x, w.z) > 25 && high > .5);
  assert.ok(Math.abs(Math.abs(w.lean) - Math.PI / 2) < 1e-9 && Math.abs(w.y - .1) < .02, `${w.lean} ${w.y}`);
  const b = new LooseWheel(0, .34, 0, 0, 0, -14, .34, .2);
  for (let i = 0; i < 300; i++) b.step(1 / 60, () => 0, (x, z) => z < -5);
  assert.ok(b.z > -5);
  const hill = new LooseWheel(0, 10.34, 0, 3, 0, -9, .34, .2);
  for (let i = 0; i < 1200; i++) { hill.step(1 / 60, (x, z) => 10 + .05 * z); assert.ok(Number.isFinite(hill.y) && hill.y > 10 + .05 * hill.z - .01); }
});

test('the view draws the lost wheel in its own place in the batch, away from the car', () => {
  const views = new VehicleViews(undefined, { max: 4 });
  const draw = (car, t) => { views.begin(new THREE.Vector3(0, 3, 30)); views.add(car); views.end(t); };
  const car = { id: 'x', kind: 'car', x: 0, y: 0, z: 0, heading: 0, speed: 20 };
  draw(car, 0); draw(car, 1 / 60);
  const before = views.wheels.count;
  const at = () => { const m = new THREE.Matrix4(), p = [], s = new THREE.Vector3(); for (let i = 0; i < views.wheels.count; i++) { views.wheels.getMatrixAt(i, m); p.push([new THREE.Vector3().setFromMatrixPosition(m), s.setFromMatrixScale(m).x]); } return p; };
  const hurt = { ...car, speed: 4, health: 60, maxHealth: 100, deflation: [0, WHEEL_GONE, 0, 0] };
  for (let i = 2; i < 62; i++) draw(hurt, i / 60);
  assert.equal(views.wheels.count, before);
  const far = at().filter(([p]) => p.length() > 6);
  assert.equal(far.length, 1);
  assert.ok(far[0][0].z < -8 && far[0][0].x > 1 && far[0][1] > .1);
  // One that was gone before the car came into view is simply not there.
  draw({ ...hurt, id: 'y' }, 2);
  assert.ok(at().some(([, s]) => s === 0) && at().every(([p]) => p.length() < 6));
  draw({ ...car, id: 'x' }, 2.1);
  assert.ok(at().every(([p, s]) => p.length() < 6 && s > .1));
});
