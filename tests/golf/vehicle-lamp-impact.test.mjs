import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VEHICLES, newVehicle } from '../../public/golf/js/vehicle.js';
import { resolveImpact, brokenLampMask } from '../../public/golf/js/vehicle-impact.js';
import { VehicleViews, vehicleHeadlightMounts } from '../../public/golf/js/vehicles-view.js';
import { VehicleHeadlights } from '../../public/golf/js/vehicle-headlights.js';
import { Traffic } from '../../public/golf/js/traffic.js';
import { Roam } from '../../public/golf/js/roam.js';
import { paintedWorld } from './vehicle-helpers.mjs';

function strike(v, x, speed) {
  const end = Math.sign(speed);
  v.speed = speed;
  v.lat = v.crashYaw = 0;
  resolveImpact(v, VEHICLES.car, { x, z: -end * 2.3, nx: 0, nz: end, material: 'masonry' });
}

test('contacts break lamps on the struck corners and lighter follow-up blows spare the survivors', () => {
  for (const side of [-1, 1]) {
    const v = newVehicle('car', [0, 0]);
    const front = side < 0 ? 1 : 2;
    strike(v, .82 * side, 2);
    assert.equal(v.health, 100);
    strike(v, .82 * side, 6);
    assert.equal(brokenLampMask(v), 0);
    strike(v, .82 * side, 17);
    assert.equal(brokenLampMask(v), front);
    strike(v, -.82 * side, 6);
    assert.equal(brokenLampMask(v), front);
    strike(v, -.82 * side, -16);
    assert.equal(brokenLampMask(v), front | ((3 - front) << 2));
    strike(v, -.82 * side, 16);
    assert.equal(brokenLampMask(v) & 3, 3);
    v.health = 100;
    assert.equal(brokenLampMask(v), 0, 'a repair ignores stale contact data');
  }
  const broad = newVehicle('car', [0, 0]);
  strike(broad, 0, 15);
  assert.equal(brokenLampMask(broad), 3);
  assert.equal(brokenLampMask({ kind: 'car', health: 40, damageZone: { rear: .8 } }), 12);
});

test('the remaining high or low beam moves to the intact lens, with half the combined power', () => {
  const headlights = new VehicleHeadlights(), u = headlights.uniforms;
  const pair = vehicleHeadlightMounts('car', VEHICLES);
  for (const highBeam of [false, true]) for (const side of [-1, 1]) {
    const vehicle = newVehicle('car', [0, 0]);
    const frame = { vehicle, strength: .85, highBeam, tier: 'low' };
    headlights.update(frame);
    const full = u.uHeadlightOrigin.value[0].w;
    strike(vehicle, .82 * side, 17);
    Object.assign(vehicle, { heading: .89, roll: .13, pitch: -.04, x: 14, y: 6, z: -5 });
    headlights.update(frame);
    assert.equal(u.uHeadlightCount.value, 1);
    assert.equal(u.uHeadlightSide.value[0].w, 0);
    assert.equal(u.uHeadlightOrigin.value[0].w, full / 2);
    const expected = new THREE.Vector3(...pair[side < 0 ? 1 : 0])
      .applyEuler(new THREE.Euler(vehicle.pitch, -vehicle.heading, -vehicle.roll, 'YXZ'))
      .add(vehicle);
    assert.ok(new THREE.Vector3().copy(u.uHeadlightOrigin.value[0]).distanceTo(expected) < 1e-6);
  }
  const vehicle = newVehicle('car', [0, 0]);
  strike(vehicle, 0, 15);
  headlights.update({ vehicle, highBeam: true });
  assert.equal(u.uHeadlightCount.value, 0, 'manual high beams cannot revive a smashed pair');
  headlights.update({ vehicle, strength: 1, tier: 'low', traffic: [newVehicle('car', [6, 0])] });
  assert.equal(u.uHeadlightOrigin.value[0].x, 6, 'the single mobile slot goes to the nearby car');
});

test('hazards, braking, glass and corner lamps agree at each body detail level and reset on repair', t => {
  const views = new VehicleViews(VEHICLES, { max: 4 });
  t.after(() => views.dispose());
  const v = newVehicle('car', [0, 0]);
  strike(v, .82, 17);
  strike(v, -.82, -16);
  Object.assign(v, { signal: 2, lights: true, braking: true, speed: 0, glassBroken: { front: true, rear: true } });
  function draw(x) {
    views.begin({ x, y: 1, z: 0 });
    views.add(v);
    views.end(.1);
  }
  for (const [x, level] of [[0, 'close'], [48, 'mid'], [169, 'mesh']]) {
    draw(x);
    const packed = views.kinds.car[level].geometry.attributes.aCarHit.array[3];
    assert.equal(packed & 15, 3, 'windscreen and backlight');
    assert.equal(packed >> 4, 6, 'front right and rear left lamps');
    assert.equal(views.lampGlow.count, 3, 'one headlamp, one tail lamp and the centre brake light');
    assert.equal(views.signals.count, 2);
    assert.equal(views.signalGlow.count, 2);
    for (const mesh of [views.lampGlow.mesh, views.signals, views.signalGlow.mesh]) {
      const m = mesh.instanceMatrix.array;
      for (let i = 0; i < 2; i++) assert.ok(m[16 * i + 12] * m[16 * i + 14] > 0, 'left front or right rear');
    }
  }
  v.health = 100;
  draw(169);
  assert.equal(views.kinds.car.mesh.geometry.attributes.aCarHit.array[3], 3);
  assert.equal(views.lampGlow.count, 5);
  assert.equal(views.signals.count, 4);
});

test('taking over a damaged traffic car preserves the struck lens and its contact data', () => {
  const traffic = new Traffic([]);
  const car = Object.assign(newVehicle('car', [0, 0]), { id: 9, _holds: new Set(), maxHealth: VEHICLES.car.health });
  strike(car, -.82, 17);
  traffic.cars.push(car);
  const roam = { systems: { traffic }, world: paintedWorld(), addVehicle: v => v };
  const taken = Roam.prototype.takeTraffic.call(roam, car.id);
  assert.equal(traffic.cars.length, 0);
  assert.equal(brokenLampMask(taken), 1);
  assert.deepEqual(taken.lastHit, car.lastHit);
  assert.notEqual(taken.lastHit, car.lastHit);
  assert.deepEqual(taken.damageZone, car.damageZone);
});

test('a slide carries damage into tyre physics and a second strike back into traffic', () => {
  const car = newVehicle('car', [0, 0]);
  strike(car, -.82, 17);
  car._body = newVehicle('car', [0, 0]);
  car._slideAt = 0;
  car._restFor = 0;
  const traffic = new Traffic([], { drivers: true, physics: {
    newVehicle, world: paintedWorld(), vehicleStep(v) {
      assert.equal(brokenLampMask(v), 1);
      strike(v, .82, -17);
    },
  } });
  traffic.cars.push(car);
  traffic._slideStep(car, 1/60, .01, 0);
  assert.equal(brokenLampMask(car), 1 | 8);
  assert.equal(car.lastHit.side, 'rear');
});
