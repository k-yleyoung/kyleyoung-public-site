// What the cars' looks rest on besides their shapes (car-body.test.mjs) and wheels (car-detail.test.mjs): bodies built a
// slice at a time, traffic on springs, the car's own number hidden in its paint, garage previews and the driver's hands.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { VehicleViews, vehicleGeometry, vehicleWheelMounts } from '../../public/golf/js/vehicles-view.js';
import { hasCarBody } from '../../public/golf/js/car-body.js';
import { showroomCar } from '../../public/golf/js/garage-model.js';
import { buildVehicleCockpit } from '../../public/golf/js/vehicle-cockpit.js';
import { CABIN_PART } from '../../public/golf/js/cabin-parts.js';

test('every road car, the sports cars too, has a near, a middle and a far body, each a fraction of the one before', () => {
  for (const kind of ['car', 'police', 'suv', 'pickup', 'truck', 'coupe', 'vesper', 'rally', 'roadster']) {
    assert.ok(hasCarBody(kind), kind);
    const [near, mid, far] = [true, 'mid', false].map((close) => { const g = vehicleGeometry(kind, undefined, close), n = g.attributes.position.count / 3; g.dispose(); return n; });
    assert.ok(mid < near * .45 && far < mid * .4 && far <= 540, `${kind} ${near} ${mid} ${far}`);
    const wheels = vehicleWheelMounts(kind);
    const base = wheels.at(-1).z - wheels[0].z, spec = VEHICLES[kind];
    if (spec?.wheelbase && spec.length < 7) assert.ok(Math.abs(base - spec.wheelbase) < .3, `${kind} wheelbase ${base}`);
  }
});

test('in the game a body is built in slices while a plainer one stands in, so no frame waits for it', (t) => {
  const page = Object.getOwnPropertyDescriptor(globalThis, 'document'), idle = globalThis.requestIdleCallback;
  Object.defineProperty(globalThis, 'document', { value: {}, configurable: true });
  delete globalThis.requestIdleCallback;
  t.after(() => { if (page) Object.defineProperty(globalThis, 'document', page); else delete globalThis.document; if (idle) globalThis.requestIdleCallback = idle; });
  const views = new VehicleViews(VEHICLES, { max: 4 });
  t.after(() => views.dispose());
  let batches = 0, frames = 0;
  const step = () => {
    views.begin({ x: 0, y: 1, z: 0 });
    views.add({ id: 'traffic:3', kind: 'car', variant: 'midsize', x: 5, z: 0 });
    views.end(++frames / 60);
    const drawn = views.chassisBatches.filter((m) => m.count);
    assert.equal(drawn.length, 1, 'the car is drawn every frame');
    return drawn[0].name;
  };
  assert.equal(step(), 'vehicle-car-midsize', 'the far body stands in at first');
  let name;
  for (batches = 1; batches < 60 && (name = step()) !== 'vehicle-car-midsize-close';) batches++;
  assert.equal(name, 'vehicle-car-midsize-close');
  assert.ok(batches > 1, 'it took more than one frame');
  assert.equal(views.warmQueue.length, 0);
});

test('traffic leans out of a bend and dips its nose when it brakes, with its wheels flat on the road', () => {
  const views = new VehicleViews(VEHICLES, { max: 2 }), m = new THREE.Matrix4(), e = new THREE.Euler();
  const pose = (car, time) => {
    views.begin({ x: car.x, y: 1, z: car.z + 6 });
    views.add(car);
    views.end(time);
    views.kinds.car.close.getMatrixAt(0, m);
    e.setFromRotationMatrix(m, 'YXZ');
    const wheel = [...views.detailWheels.values()].find((w) => w.count), at = new THREE.Vector3(), heights = [];
    for (let i = 0; i < 4; i++) { wheel.getMatrixAt(i, m); heights.push(at.setFromMatrixPosition(m).y); }
    assert.ok(Math.max(...heights) - Math.min(...heights) < 1e-4, 'wheels level');
    return { pitch: e.x, roll: -e.z };
  };
  const car = { id: 'traffic:8', kind: 'car', x: 0, z: 0, y: 0, heading: 0, speed: 11 };
  const roll = (turn, brake, n) => {
    let out;
    for (let i = 0; i < n; i++) {
      car.heading += turn / 60; car.speed = Math.max(0, car.speed - brake / 60);
      car.x += Math.sin(car.heading) * car.speed / 60; car.z -= Math.cos(car.heading) * car.speed / 60;
      out = pose(car, clock += 1 / 60);
    }
    return out;
  };
  let clock = 1;
  const straight = roll(0, 0, 40);
  assert.ok(Math.abs(straight.roll) < 1e-3 && Math.abs(straight.pitch) < 1e-3);
  const right = roll(.5, 0, 60), left = roll(-.5, 0, 90);
  assert.ok(right.roll * left.roll < 0 && Math.abs(right.roll) > .004 && Math.abs(right.roll) < .1, `${right.roll} ${left.roll}`);
  roll(0, 0, 90);
  assert.ok(roll(0, 5, 30).pitch < -.004, 'nose down');
  // The local player's body arrives with its own stance (vehicle.js) and gets nothing added.
  assert.ok(Math.abs(pose({ ...car, id: 'me', pitch: .02, roll: 0, wheelPitch: 0, wheelRoll: 0, heading: 2, speed: 9 }, clock += .1).pitch - .02) < 1e-6);
  views.dispose();
});

test('a car keeps its own number and age under the last visible bit of its paint', () => {
  const views = new VehicleViews(VEHICLES, { max: 6 }), c = new THREE.Color(), want = new THREE.Color(0xa3161d);
  views.begin({ x: 0, y: 1, z: 0 });
  for (const id of ['park:1', 'park:2', 'traffic:9']) views.add({ id, kind: 'car', variant: 'compact', x: 80, z: 0, colour: 0xa3161d });
  views.end(1);
  const mesh = views.kinds.car.mesh, seeds = new Set();
  assert.equal(mesh.count, 3);
  for (let i = 0; i < 3; i++) {
    mesh.getColorAt(i, c);
    assert.ok(Math.abs(c.r - want.r) <= 1 / 1024 && Math.abs(c.g - want.g) <= 1 / 1024 && c.b === Math.fround(want.b), 'no visible change');
    seeds.add(c.r * 1024 % 1);
  }
  assert.equal(seeds.size, 3, 'each car has its own');
  views.dispose();
});

test('a garage preview shows lamps, plates and shut lines without the driving shader', () => {
  for (const kind of ['car', 'pickup', 'coupe']) {
    const car = showroomCar({ kind, id: 'garage:p1:1', colour: 0x224466 }), { uv, color, aFinish } = car.geometry.attributes, cells = new Set();
    assert.ok(car.material.map?.isDataTexture && car.material.vertexColors, kind);
    for (let i = 0; i < uv.count; i++) {
      assert.ok(uv.getX(i) > 0 && uv.getX(i) < 1 && uv.getY(i) > 0 && uv.getY(i) < 1);
      assert.ok(Math.max(color.getX(i), color.getY(i), color.getZ(i)) <= 1 && Math.min(color.getX(i), color.getY(i), color.getZ(i)) >= 0, `${kind} finish ${aFinish.getX(i)} still carries shader details`);
      cells.add(Math.floor(uv.getY(i) * 8));
    }
    for (const cell of [0, 1, 2, 3, 4]) assert.ok(cells.has(cell), `${kind} cell ${cell}`);
    car.geometry.dispose();
    car.material.dispose();
  }
});

test('the driver has two hands on the wheel that go round with it, let go on a long turn and never cross their reach', () => {
  const cockpit = buildVehicleCockpit('car'), trim = cockpit.group.getObjectByName('cockpit trim');
  const { aCabin, position } = trim.geometry.attributes, sides = { left: 0, right: 0 };
  for (let i = 0; i < aCabin.count; i++) {
    const part = aCabin.getX(i), grip = aCabin.getY(i);
    if (part === CABIN_PART.TRIM || part === CABIN_PART.LIT) assert.equal(grip, 0, 'the cabin itself stays still');
    else { assert.ok(Math.abs(grip) <= 1); if (grip) sides[grip < 0 ? 'left' : 'right']++; }
  }
  assert.ok(sides.left > 300 && sides.left === sides.right, JSON.stringify(sides));
  assert.ok(position.array.every(Number.isFinite));
  const shader = { uniforms: {}, vertexShader: '#include <beginnormal_vertex>\n#include <begin_vertex>', fragmentShader: '#include <color_fragment>\n#include <emissivemap_fragment>' };
  trim.material.onBeforeCompile(shader);
  const grip = shader.uniforms.uGrip.value, wheel = cockpit.group.getObjectByName('cockpit steering wheel');
  let time = 10, worst = 0;
  for (let i = 0; i <= 120; i++) {
    cockpit.update({ speed: 6, steer: .31 * i / 120, colour: 1 }, { time: time += 1 / 60 });
    worst = Math.max(worst, Math.abs(grip.x), Math.abs(grip.y));
  }
  assert.ok(Math.abs(wheel.rotation.z) > 2.5);
  assert.ok(worst > .8 && worst < 1.9, `hands turned ${worst} rad at most`);
  cockpit.update({ speed: 6, steer: 0, colour: 1 }, { time: time += 5 });
  assert.ok(Math.abs(grip.x) < 1e-9 && Math.abs(grip.y) < 1e-9, 'back at rest after a pause');
  cockpit.dispose();
});
