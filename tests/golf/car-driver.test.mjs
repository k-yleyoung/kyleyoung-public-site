import assert from 'node:assert/strict';
import test from 'node:test';
import { VehicleViews } from '../../public/golf/js/vehicles-view.js';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { VEHICLE_DRIVER } from '../../public/golf/js/vehicle-paint.js';
import { lookOf } from '../../public/golf/js/traffic-drivers.js';

const car = { kind: 'car', variant: 'compact', id: 'traffic:7', x: 0, y: 0, z: 0, heading: 0, speed: 6 };
const near = { x: -1, y: 1.3, z: -4 };

function frame(views, time, changes = {}, eye = near) {
  views.begin(eye);
  views.add(Object.freeze({ ...car, ...changes }));
  views.end(time);
  const [mesh] = views.chassisBatches.filter(m => m.count);
  const { aVehicleState, aDriver } = mesh.geometry.attributes;
  return {
    occupied: !!(aVehicleState.array[1] & VEHICLE_DRIVER),
    look: [Math.round(aDriver.getX(0) * 5), Math.round(aDriver.getY(0) * 10), Math.round(aDriver.getZ(0) * 4)],
    gaze: aDriver.array[3],
  };
}

test('traffic keeps the walking driver’s palette through damage, looks into bends and checks both ways while stopped', t => {
  const views = new VehicleViews(VEHICLES, { max: 2 });
  t.after(() => views.dispose());
  const [skin, shirt, , hair] = lookOf(7);
  const first = frame(views, 0);
  assert.deepEqual(first, { occupied: true, look: [skin, shirt, hair % 5], gaze: 128 });
  const left = frame(views, .05, { colour: 0xffeecc, health: 42, steer: -.36 });
  const right = frame(views, .1, { colour: 0x121212, steer: .36 });
  assert.deepEqual(first.look, left.look);
  assert.deepEqual(first.look, right.look);
  assert.ok(left.gaze < 80 && right.gaze > 176);
  const samples = Array.from({ length: 111 }, (_, i) => frame(views, .2 + i * .1, { speed: 0 }).gaze);
  assert.ok(Math.max(...samples) > 186 && Math.min(...samples) < 70);
  assert.ok(samples.slice(1).every((x, i) => Math.abs(x - samples[i]) < 21));
});

test('a reused cabin clears on exit and wreck, accepts the player look and drops to a silhouette at distance', t => {
  const views = new VehicleViews(VEHICLES, { max: 2 });
  t.after(() => views.dispose());
  const player = { occupied: true, driverLook: [4, 3, 2, 12] };
  assert.deepEqual(frame(views, 0, player).look, [4, 3, 2]);
  for (const state of [{ occupied: false }, { wrecked: true }, { burnt: true }]) {
    const result = frame(views, .05, state);
    assert.deepEqual(result, { occupied: false, look: [0, 0, 0], gaze: 0 });
    assert.equal(frame(views, .1, player).gaze, 128);
  }
  const distant = frame(views, .15, player, { ...near, z: -23 });
  assert.ok(distant.occupied && !distant.gaze);
  assert.deepEqual(distant.look, [4, 3, 2]);
  assert.equal(frame(views, .2, { steer: -.68 }).gaze, 1, 'full left lock is distinct from the distant sentinel');
  assert.equal(views.kinds.car.close.geometry.attributes.aDriver.itemSize, 4);
  assert.deepEqual(views.kinds.car.close.geometry.attributes.aDriver.updateRanges, [{ start: 0, count: 4 }]);
});

test('chassis finish IDs survive signed-byte packing after door cutting at every detail level', t => {
  const views = new VehicleViews(VEHICLES, { max: 2 });
  t.after(() => views.dispose());
  for (const z of [-4, -44, -95]) {
    views.begin({ ...near, z });
    for (const kind of ['car', 'coupe', 'rally', 'suv', 'pickup', 'truck', 'police']) {
      views.add({ ...car, kind, variant: undefined, id: kind, occupied: true });
    }
    views.end(.2);
  }
  for (const mesh of views.chassisBatches) {
    const { aBuckle, aFinish } = mesh.geometry.attributes;
    assert.equal(aBuckle.count, aFinish.count);
    assert.equal(aBuckle.itemSize, 4);
    for (let i = 0; i < aFinish.count; i++) assert.equal(Math.round(aBuckle.getW(i) * 127), aFinish.getX(i), mesh.name);
  }
});
