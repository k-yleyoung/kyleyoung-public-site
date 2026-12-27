import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { BIKES, BIKE_KINDS } from '../../public/golf/js/bike-designs.js';
import { VehicleHeadlights } from '../../public/golf/js/vehicle-headlights.js';
import { vehicleGeometry, vehicleHeadlightMounts } from '../../public/golf/js/vehicles-view.js';

const pose = (kind = 'car', extras = {}) => ({ kind, x: 0, y: 0, z: 0, heading: 0, ...extras });
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} should equal ${b}`);
const vector = row => new THREE.Vector3(row.x, row.y, row.z);

test('both road headlights mount at the rendered nose and scale to the fleet geometry', () => {
  for (const kind of BIKE_KINDS) { // one lamp, in the middle, at the drawn lens
    const [x, y, z] = BIKES[kind].lamps.head, lens = [[Math.abs(x), y, z], [Math.abs(x), y, z]];
    assert.deepEqual(vehicleHeadlightMounts(kind, VEHICLES).map(p => [Math.abs(p[0]), p[1], p[2]]), lens);
    assert.ok(x === 0 && y > 0.7 && y < 1.1 && z < -VEHICLES[kind].wheelbase * .3, kind);
  }
  for (const kind of Object.keys(VEHICLES).filter(kind => kind !== 'heli' && !BIKE_KINDS.includes(kind))) {
    const [left, right] = vehicleHeadlightMounts(kind, VEHICLES);
    const size = VEHICLES[kind];
    assert.equal(left[0], -right[0]);
    assert.ok(right[0] > 0 && right[0] < size.width / 2);
    assert.ok(left[1] > 0 && left[1] < size.height);
    assert.ok(Math.abs(left[2] + size.length / 2) < 0.23, `${kind} headlamp height and setback`);
  }
  for (const kind of ['car', 'police', 'suv', 'pickup', 'truck']) {
    const shape = vehicleGeometry(kind, VEHICLES);
    const finish = shape.getAttribute('aFinish');
    const points = shape.getAttribute('position');
    for (const mount of vehicleHeadlightMounts(kind, VEHICLES)) {
      const lens = new THREE.Box3();
      for (let i = 0; i < finish.count; i++) {
        if (finish.getX(i) === 4 && points.getX(i) * mount[0] > 0) {
          lens.expandByPoint(new THREE.Vector3().fromBufferAttribute(points, i));
        }
      }
      assert.ok(lens.distanceToPoint(new THREE.Vector3(...mount)) < 0.012, `${kind} exact projected lens`);
    }
    shape.dispose();
  }
  // A truck longer than 11 m is the 19.6 m semi, drawn at its real size: its lamps sit at the tractor's nose.
  const longerTruck = { truck: { ...VEHICLES.truck, length: 15.2, height: 4.0 } };
  const [left] = vehicleHeadlightMounts('truck', longerTruck);
  assert.ok(Math.abs(left[2] + 9.8) < 0.23 && left[1] > 0.9 && left[1] < 1.3, String(left));
  for (const absent of ['heli', 'constructor', 'coach']) assert.equal(vehicleHeadlightMounts(absent, VEHICLES), null);
});

test('packed lamp pose matches the same yaw, slope and roll as a moving vehicle', () => {
  const lights = new VehicleHeadlights();
  const u = lights.uniforms;
  const vehicle = pose('pickup', { x: 100, y: 230, z: -90, heading: Math.PI / 2, pitch: .15, roll: .10 });
  lights.update({ vehicle, strength: 0.74 });
  assert.equal(u.uHeadlightCount.value, 1);
  const aim = vector(u.uHeadlightAim.value[0]);
  const side = vector(u.uHeadlightSide.value[0]);
  const up = vector(u.uHeadlightUp.value[0]);
  close(aim.x, Math.cos(.15));
  close(aim.y, Math.sin(.15));
  close(aim.z, 0);
  assert.ok(side.y < 0);
  close(aim.length(), 1);
  close(aim.dot(side), 0);
  assert.ok(side.clone().cross(aim).distanceTo(up) < 1e-6);
  const [left, right] = vehicleHeadlightMounts(vehicle.kind, VEHICLES);
  const lamp = new THREE.Vector3(...right)
    .applyEuler(new THREE.Euler(vehicle.pitch, -vehicle.heading, -vehicle.roll, 'YXZ'))
    .add(new THREE.Vector3(vehicle.x, vehicle.y, vehicle.z));
  const center = vector(u.uHeadlightOrigin.value[0]);
  assert.ok(center.addScaledVector(side, (right[0] - left[0]) / 2).distanceTo(lamp) < 1e-6);
});

test('quality presets retain the local pair and only admit the closest eligible nearby lights', () => {
  const lights = new VehicleHeadlights();
  const u = lights.uniforms;
  const vehicle = pose();
  const response = pose('police', { x: 7 });
  const traffic = [pose('truck', { x: 58 }), pose('car', { x: 12 }), pose('suv', { x: 13 }),
    pose('car', { x: 1, wrecked: true }), pose('car', { x: 2, lights: false }),
    pose('car', { x: 4, y: 30 }), pose('heli', { x: 3 }), response, vehicle];
  const camera = { position: { x: 0, y: 2, z: 0 } };
  const storage = u.uHeadlightOrigin.value;
  const first = storage[0];
  const frame = { camera, vehicle, traffic, responders: [{ vehicle: response }], strength: 1 };
  lights.update({ ...frame, tier: 'high' });
  assert.strictEqual(u.uHeadlightOrigin.value, storage);
  assert.strictEqual(u.uHeadlightOrigin.value[0], first);
  assert.equal(u.uHeadlightCount.value, 3);
  assert.deepEqual(storage.map(row => row.x), [0, 7, 12]);
  lights.update({ ...frame, tier: 'medium' });
  assert.equal(u.uHeadlightCount.value, 2);
  lights.update({ ...frame, tier: 'low' });
  assert.equal(u.uHeadlightCount.value, 1);
  lights.update({ ...frame, vehicle: null, tier: 'high' });
  assert.equal(u.uHeadlightCount.value, 2, 'a pedestrian can see at most two nearby pairs');
  lights.update({ camera, traffic: [traffic[0]], strength: 1, tier: 'low' });
  assert.equal(u.uHeadlightCount.value, 1);
  assert.equal(storage[0].x, 58);
  assert.ok(storage[0].w > 0 && storage[0].w < storage[1].w);
  lights.update({ camera, traffic: [pose('truck', { x: 79 })], strength: 1, tier: 'high' });
  assert.equal(u.uHeadlightCount.value, 0);
});

test('manual high beams work in daylight and the cart still uses short-range optics', () => {
  const lights = new VehicleHeadlights();
  const u = lights.uniforms;
  const car = pose('car', { lights: false });
  const npc = pose('truck', { x: 7 });
  lights.update({ vehicle: car, traffic: [npc], strength: 0, highBeam: false });
  assert.equal(u.uHeadlightCount.value, 0);
  lights.update({ vehicle: car, traffic: [npc], strength: 0, highBeam: true });
  assert.equal(u.uHeadlightCount.value, 1);
  assert.equal(u.uHeadlightUp.value[0].w, 1);
  const highRange = u.uHeadlightAim.value[0].w;
  const highPower = u.uHeadlightOrigin.value[0].w;
  lights.update({ vehicle: pose(), strength: 1 });
  const lowRange = u.uHeadlightAim.value[0].w;
  assert.ok(highRange > lowRange * 1.6);
  assert.ok(highPower > u.uHeadlightOrigin.value[0].w);
  assert.equal(u.uHeadlightUp.value[0].w, 0);
  lights.update({ vehicle: pose('cart'), strength: 1 });
  assert.ok(u.uHeadlightAim.value[0].w < lowRange * 0.6);
  lights.update({ vehicle: pose('cart'), strength: 0, highBeam: true });
  assert.ok(u.uHeadlightAim.value[0].w < lowRange && u.uHeadlightUp.value[0].w === 1);
  for (const cause of [{ sheltered: true }, { vehicle: pose('car', { wrecked: true }) }, { vehicle: pose('heli') }]) {
    lights.update({ vehicle: car, highBeam: true, ...cause });
    assert.equal(u.uHeadlightCount.value, 0);
  }
});
