import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { buildVehicleCockpit, vehicleCockpitMount } from '../../public/golf/js/vehicle-cockpit.js';

const roadKinds = ['car', 'suv', 'pickup', 'police', 'truck', 'roadster', 'coupe', 'rally'];

test('cockpit mounts stay in their driver seating envelope with an open forward aperture', () => {
  for (const kind of roadKinds) {
    const [x, y, z] = vehicleCockpitMount(kind), size = VEHICLES[kind];
    assert.ok(x < -.30 && x > -size.width / 2, kind);
    assert.ok(y > size.seatHeight + .59 && y < size.height, kind);
    assert.ok(Math.abs(z) < size.length / 2, kind);
    const cockpit = buildVehicleCockpit(kind);
    const meshes = [];
    cockpit.group.updateMatrixWorld(true);
    cockpit.group.traverseVisible(child => { if (child.isMesh) meshes.push(child); });
    assert.ok(meshes.length >= 5 && meshes.length <= 6, kind);
    const triangles = meshes.reduce((sum, mesh) => sum + (mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count) * mesh.count / 3, 0);
    assert.ok(triangles < 1_500, `${kind} foreground triangle budget`);
    // The forward view stays open through the window at eye height and a normal slight downward view.
    for (const drop of [0, -.085]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, y, z), new THREE.Vector3(0, drop, -1).normalize(), 0.065, 3);
      assert.deepEqual(ray.intersectObjects(meshes).map(hit => hit.object.name), [], `${kind} driver's forward aperture`);
    }
    const glass = cockpit.group.getObjectByName('Windshield rain and wipers');
    assert.ok(glass.material.transparent && !glass.visible);
    cockpit.update({}, { time: 90, rain: 0.8 });
    const rainy = [];
    cockpit.group.traverseVisible(child => { if (child.isMesh) rainy.push(child); });
    assert.deepEqual(rainy.filter(mesh => !meshes.includes(mesh)), [glass], `${kind} adds only one wet windshield draw`);
    cockpit.dispose();
  }
  for (const other of ['cart', 'heli', 'constructor', 'train']) {
    assert.equal(vehicleCockpitMount(other), null);
    assert.equal(buildVehicleCockpit(other), null);
  }
  const scaled = { ...VEHICLES, car: { ...VEHICLES.car, width: VEHICLES.car.width * .8,
    height: VEHICLES.car.height * 1.13, length: VEHICLES.car.length * 1.9 } };
  const mount = vehicleCockpitMount('car');
  const larger = vehicleCockpitMount('car', scaled);
  assert.ok(larger.every((value, axis) => Math.abs(value - mount[axis] * [.8, 1.13, 1.9][axis]) < 1e-9));
});

test('wheel, needle and digital gear use signed game telemetry with no dynamic allocation of textures', () => {
  const front = buildVehicleCockpit('car');
  const wheel = front.group.getObjectByName('cockpit steering wheel');
  const needles = front.group.getObjectByName('cockpit needles');
  const face = front.group.getObjectByName('cockpit instrument atlas');
  const hood = front.group.getObjectByName('cockpit hood');
  const matrix = new THREE.Matrix4();
  needles.getMatrixAt(0, matrix);
  const parked = matrix.clone(), stamp = face.geometry.attributes.uv.version, originalMap = face.material.map;
  front.update({ speed: 15, steer: .31, colour: 0x385463 }, { throttle: .48, gear: 'D' });
  assert.ok(wheel.rotation.z < -2.5, 'wheel turns clockwise into a right turn');
  needles.getMatrixAt(0, matrix);
  assert.ok(!parked.equals(matrix), 'speed needle advances');
  const going = matrix.clone(), gear = face.geometry.attributes.uv.array.slice(-8);
  assert.equal(hood.material.color.getHex(), 0x385463);
  assert.ok(face.geometry.attributes.uv.version > stamp);
  front.update({ speed: -15, steer: -.31, colour: 0x385463 }, { throttle: -.48 });
  needles.getMatrixAt(0, matrix);
  assert.ok(wheel.rotation.z > 2.5, 'opposite steering turns the wheel counterclockwise');
  assert.ok(going.equals(matrix), 'speed needle shows magnitude in reverse');
  assert.notDeepEqual(face.geometry.attributes.uv.array.slice(-8), gear, 'gear changes to reverse');
  assert.equal(face.material.map, originalMap);
  const sameGear = face.geometry.attributes.uv.version;
  front.update({ speed: -15, steer: -.25, colour: 0x385463 }, { throttle: -.72 });
  assert.equal(face.geometry.attributes.uv.version, sameGear, 'unchanged readout requires no glyph upload');
  front.dispose();
});

test('the high-beam telltale and gear stay above the steering wheel in the supported cabins', () => {
  const longTruck = { ...VEHICLES, truck: { ...VEHICLES.truck, length: 15.2, height: 4 } };
  const cabins = roadKinds.map(kind => [kind, VEHICLES]);
  cabins.push(['truck', longTruck]);
  for (const [kind, dims] of cabins) {
    const cockpit = buildVehicleCockpit(kind, dims);
    cockpit.group.updateMatrixWorld(true);
    const face = cockpit.group.getObjectByName('cockpit instrument atlas');
    const p = face.geometry.attributes.position;
    const eye = new THREE.Vector3(...vehicleCockpitMount(kind, dims));
    const foreground = [];
    cockpit.group.traverseVisible(child => { if (child.isMesh && child !== face) foreground.push(child); });
    for (const vertex of [p.count - 8, p.count - 4]) {
      const center = new THREE.Vector3().fromBufferAttribute(p, vertex)
        .add(new THREE.Vector3().fromBufferAttribute(p, vertex + 2)).multiplyScalar(.5);
      const delta = face.localToWorld(center).sub(eye);
      const ray = new THREE.Raycaster(eye, delta.clone().normalize(), .065, delta.length() - .001);
      assert.deepEqual(ray.intersectObjects(foreground).map(hit => hit.object.name), [], kind);
    }
    cockpit.dispose();
  }
});

test('instrument lighting responds to darkness and keeps the high-beam telltale in the existing atlas', () => {
  const cockpit = buildVehicleCockpit('pickup');
  const face = cockpit.group.getObjectByName('cockpit instrument atlas');
  const needles = cockpit.group.getObjectByName('cockpit needles');
  const uv = face.geometry.attributes.uv;
  const shader = { uniforms: {}, fragmentShader: '#include <map_fragment>' };
  face.material.onBeforeCompile(shader);
  const backlight = shader.uniforms.uCabinBacklight;
  const dayNeedle = needles.material.color.clone();
  const noBeams = uv.array.slice(-16, -8);
  const map = face.material.map;
  const v = { colour: 0x382b19, speed: 12 };
  assert.equal(backlight.value, 0);
  cockpit.update(v, { gear: 2, headlights: true });
  assert.ok(backlight.value > 0 && backlight.value < .3, 'rain headlights softly light the face');
  cockpit.update(v, { gear: 2, night: 1, headlights: true, highBeams: true });
  assert.equal(backlight.value, 1);
  assert.ok(!needles.material.color.equals(dayNeedle));
  assert.notDeepEqual(uv.array.slice(-16, -8), noBeams);
  const stamp = uv.version;
  cockpit.update(v, { gear: 2, night: .7, headlights: true, highBeams: true });
  assert.equal(uv.version, stamp, 'brightness changes require no new atlas or glyph upload');
  cockpit.update(v, { gear: 2, night: 0 });
  assert.deepEqual(uv.array.slice(-16, -8), noBeams);
  assert.equal(backlight.value, 0);
  assert.equal(face.material.map, map);
  cockpit.dispose();
});

test('mirror reads the full target reversed in U and the cockpit does not dispose a host texture', () => {
  const cockpit = buildVehicleCockpit('pickup');
  const face = cockpit.group.getObjectByName('cockpit rear mirror');
  const positions = face.geometry.getAttribute('position'), uv = face.geometry.getAttribute('uv');
  assert.ok(Array.from({ length: uv.count }, (_, i) => positions.getX(i) < 0 ? uv.getX(i) === 1 : uv.getX(i) === 0).every(Boolean));
  const target = new THREE.WebGLRenderTarget(192, 64);
  let textureDisposed = false;
  target.texture.addEventListener('dispose', () => { textureDisposed = true; });
  assert.equal(cockpit.setMirror(target.texture), true);
  assert.equal(face.material.map, target.texture);
  assert.equal(cockpit.setMirror(null), true);
  assert.equal(face.material.map, null);
  cockpit.setMirror(target.texture);
  cockpit.dispose();
  assert.equal(textureDisposed, false);
  target.dispose();
  const truck = buildVehicleCockpit('truck');
  assert.equal(truck.setMirror(null), false, 'cargo body has no usable center mirror');
  truck.dispose();
});

test('driver-side glass has a clear sightline and owns no render target', () => {
  const longTruck = { ...VEHICLES, truck: { ...VEHICLES.truck, length: 15.2, height: 4 } };
  const cabins = [...roadKinds.map(kind => [kind, VEHICLES]), ['truck', longTruck]];
  for (const [kind, dims] of cabins) {
    const cockpit = buildVehicleCockpit(kind, dims);
    cockpit.group.updateMatrixWorld(true);
    const face = cockpit.group.getObjectByName('cockpit driver-side mirror');
    const mount = new THREE.Vector3(...cockpit.driverMirrorMount);
    assert.ok(face.getWorldPosition(new THREE.Vector3()).distanceTo(mount) < 1e-6);
    const eye = new THREE.Vector3(...vehicleCockpitMount(kind, dims));
    const delta = mount.clone().sub(eye);
    const foreground = [];
    cockpit.group.traverseVisible(child => { if (child.isMesh) foreground.push(child); });
    const ray = new THREE.Raycaster(eye, delta.clone().normalize(), .065, delta.length() - .001);
    assert.deepEqual(ray.intersectObjects(foreground).map(hit => hit.object.name), [], kind);
    assert.equal(face.visible, false);
    const positions = face.geometry.getAttribute('position'), uv = face.geometry.getAttribute('uv');
    assert.ok(Array.from({ length: uv.count }, (_, i) => uv.getX(i) === (positions.getX(i) < 0 ? 1 : 0)).every(Boolean));

    const target = new THREE.WebGLRenderTarget(132, 62);
    let disposed = false;
    target.texture.addEventListener('dispose', () => { disposed = true; });
    assert.equal(cockpit.setDriverMirror(target.texture), true);
    assert.equal(face.visible, true);
    assert.equal(face.material.map, target.texture);
    cockpit.setDriverMirror(null);
    assert.equal(face.visible, false);
    cockpit.setDriverMirror(target.texture);
    cockpit.dispose();
    assert.equal(disposed, false);
    target.dispose();
  }
});
