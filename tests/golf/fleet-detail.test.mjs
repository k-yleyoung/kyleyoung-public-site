import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { VehicleViews, vehicleGeometry, closeWheel } from '../../public/golf/js/vehicles-view.js';
import { VEHICLE_LAMP, VEHICLE_TRIM, VEHICLE_ROOF } from '../../public/golf/js/vehicle-paint.js';
import { showroomCar } from '../../public/golf/js/garage-model.js';

test('detailed bodies fit the driving envelope and keep glass, paint, running, brake and reverse lamp groups', () => {
  for (const kind of ['car', 'suv', 'pickup', 'police', 'truck', 'rally']) {
    const body = vehicleGeometry(kind, VEHICLES, true);
    const { position, normal, aFinish } = body.attributes;
    const spec = VEHICLES[kind];
    assert.ok(position.count / 3 > 2000 && position.count / 3 < 6100, kind);
    assert.ok(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite));
    assert.equal(position.count, aFinish.count);
    for (const finish of [1, 2, 3, 4, 5, 6]) assert.ok(aFinish.array.includes(finish), kind + ' finish ' + finish);
    if (kind !== 'truck') assert.ok(aFinish.array.includes(7), kind + ' upper stop lamp');
    assert.ok(body.boundingBox.min.y >= 0 && body.boundingBox.max.y <= spec.height + 0.032, kind);
    // Door mirrors stand out on stalks beyond the body, as on the real cars (car-body.js).
    assert.ok(body.boundingBox.max.x < spec.width / 2 + 0.21, kind + ' mirror reach');
    assert.ok(body.boundingBox.max.z < spec.length / 2 + 0.088, kind + ' exhaust');
    assert.ok(-body.boundingBox.min.z < spec.length / 2 + 0.106, kind + ' bumper');
    body.dispose();
    const wheel = closeWheel(kind);
    assert.ok(wheel.attributes.position.count / 3 <= 1050);
    assert.ok(wheel.boundingBox.max.y < 1.01 && wheel.boundingBox.min.y < -0.99);
    wheel.dispose();
  }
});

test('camera distance switches body and spinning wheels once, preserves braking and reuses the same close batch', () => {
  const views = new VehicleViews(VEHICLES, { max: 2 });
  const car = { id: 'park:8', kind: 'suv', x: 0, y: 0, z: 0, speed: 4, braking: true };
  const frame = (x) => {
    views.begin({ x, y: 1, z: 0 });
    views.add(car);
    views.add({ ...car, id: 'far', x: 132 });
    views.add({ ...car, id: 'overflow' });
    views.end(x * 0.001);
  };
  const suv = views.kinds.suv;
  frame(70);
  assert.equal(suv.mesh.count, 2);
  assert.equal(suv.close, undefined);
  assert.equal(views.detailWheels.size, 0);
  frame(4);
  const close = suv.close;
  assert.equal(suv.mesh.count, 1);
  assert.equal(close.count, 1);
  assert.equal(close.geometry.attributes.aVehicleState.array[1], VEHICLE_TRIM | VEHICLE_LAMP.BRAKE);
  assert.equal(views.wheels.count, 4);
  const trail = views.detailWheels.get('trail');
  assert.equal(trail.count, 4);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < 4; i++) {
    trail.getMatrixAt(i, matrix);
    assert.ok(matrix.elements[12] * matrix.elements[0] > 0, 'each rim faces outboard');
  }
  frame(35);
  assert.equal(close.count, 1);
  frame(50);
  assert.equal(close.count, 0);
  assert.equal(trail.count, 0);
  frame(35);
  assert.equal(close.count, 0);
  frame(8);
  assert.equal(suv.close, close);
  assert.equal(close.count, 1);
  const sample = showroomCar({ ...car, colour: 0x383730 });
  assert.equal(sample.geometry.attributes.position.count, close.geometry.attributes.position.count);
  assert.equal(sample.children[0].geometry.attributes.position.count, trail.geometry.attributes.position.count);
  sample.geometry.dispose();
  sample.material.dispose();
  sample.children[0].geometry.dispose();
  sample.children[0].material.dispose();
  views.dispose();
});

test('impact sides use local space, clear after repair, and never leak to the next car occupying the slot', () => {
  const views = new VehicleViews(VEHICLES, { max: 3 });
  const pose = { kind: 'car', id: 'local', x: 3, y: 0, z: -2, heading: Math.PI / 2, health: 58, maxHealth: 100 };
  const damageZone = { front: 0.8, rear: 0, left: 0.4, right: 0 };
  views.begin({ x: 0, y: 1, z: 0 });
  views.add({ ...pose, damageZone });
  views.add({ ...pose, id: 'rear', damageZone: { rear: 1, right: 1 } });
  views.add({ ...pose, id: 'snapshot' });
  views.end(1);
  const attrs = views.kinds.car.close.geometry.attributes;
  assert.deepEqual(Array.from(attrs.aDentZone.array.slice(0, 8)), [204, 0, 102, 0, 0, 255, 0, 255]);
  assert.ok(attrs.aDentZone.array[8] > 0 && attrs.aDentZone.array[9] === 0);
  for (let i = 0; i < attrs.position.count; i++) {
    assert.ok(attrs.aBuckle.getX(i) * attrs.position.getX(i) >= 0);
    assert.ok(attrs.aBuckle.getZ(i) * attrs.position.getZ(i) >= 0);
    if (attrs.position.getY(i) > 1.34) {
      assert.equal(attrs.aBuckle.getX(i), 0);
      assert.equal(attrs.aBuckle.getZ(i), 0);
    }
  }
  views.begin({ x: 0, y: 1, z: 0 });
  views.add({ ...pose, health: 100, damageZone });
  views.add({ ...pose, health: 100, id: 'new' });
  views.end(2);
  assert.deepEqual([...attrs.aDentZone.array.slice(0, 8)], Array(8).fill(0));
  views.dispose();
});

test('the roof option and running lights coexist without enabling the recovery boards', () => {
  const views = new VehicleViews(VEHICLES, { max: 4, indoor: true });
  const car = { kind: 'suv', id: 'display:0', trimId: 'park:3', variant: 'midsuv', lights: true };
  views.begin();
  views.add(car);
  views.add({ ...car, id: 'display:1', trimId: 'park:2' });
  views.end();
  const mesh = views.kinds.suv.close;
  const attrs = mesh.geometry.attributes;
  const flags = attrs.aVehicleState.array;
  assert.equal(flags[1], VEHICLE_LAMP.RUNNING | VEHICLE_ROOF);
  assert.equal(flags[1] & VEHICLE_TRIM, 0);
  assert.equal(flags[3], VEHICLE_LAMP.RUNNING);
  assert.ok(attrs.aFinish.array.includes(10));
  views.dispose();
});

test('smaller viewports drop close wheels before bodies and preserve the number of wheels', () => {
  const views = new VehicleViews(VEHICLES, { max: 5 });
  views.setPixelScale(290);
  views.begin({ x: 0, y: 0, z: 0 });
  for (const x of [4, 14, 29]) views.add({ kind: 'pickup', variant: 'crewcab', x, y: 0, z: 0, id: 'park:' + x });
  views.end();
  assert.equal(views.kinds.pickup.close.count, 2);
  assert.equal(views.kinds.pickup.mesh.count, 1);
  assert.equal(views.detailWheels.get('trail').count, 4);
  assert.equal(views.wheels.count, 8);
  views.dispose();
});

test('the axle follows the same finished pavement as the body while the suspension leans', async () => {
  const { supercenterLift } = await import('../../public/golf/js/retail-frontage.js');
  const views = new VehicleViews(VEHICLES, { max: 3 });
  const car = { id: 'park:29', kind: 'pickup', variant: 'crewcab', x: -29, y: 0, z: 3605, pitch: .08, roll: -.09, wheelPitch: 0, wheelRoll: 0 };
  const m = new THREE.Matrix4();
  const sample = () => {
    views.begin({ x: -29, y: 1, z: 3607 });
    views.add(car);
    views.end();
    const wheels = views.detailWheels.get('trail');
    return [views.kinds.pickup.close, ...Array(4).fill(wheels)].map((mesh, i) => {
      mesh.getMatrixAt(i ? i - 1 : 0, m);
      return m.elements[13];
    });
  };
  const start = sample();
  views.streetLift = supercenterLift;
  const end = sample();
  for (let i = 0; i < end.length; i++) assert.ok(Math.abs(end[i] - start[i] - .064) < 1e-6);
  assert.equal(supercenterLift(100, 3605), 0);
  views.dispose();
});
