import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CockpitView, cockpitFov } from '../../public/golf/js/cockpit-view.js';
import { buildRainWindshield } from '../../public/golf/js/cockpit-rain.js';
import { VEHICLES, newVehicle } from '../../public/golf/js/vehicle.js';
import { buildVehicleCockpit, vehicleCockpitMount } from '../../public/golf/js/vehicle-cockpit.js';

function fixture(tier = 'medium') {
  const events = [];
  const group = new THREE.Group();
  const vehicle = newVehicle('car', [24, 68], Math.PI / 2, { id: 'car:1' });
  vehicle.y = 143;
  const cockpit = new CockpitView((kind) => {
    events.push(['build', kind]);
    return {
      group,
      update: (v, { throttle }) => events.push(['instrument', v.speed, throttle]),
      setMirror: texture => events.push(['bind mirror', texture]),
      dispose: () => events.push(['dispose']),
    };
  }, VEHICLES, tier);
  return { cockpit, events, group, vehicle };
}

test('the driver camera follows the rendered seat and gives portrait players road visibility', () => {
  const { cockpit, events, vehicle } = fixture();
  const camera = new THREE.PerspectiveCamera(60, 1.7, 0.3, 7000);
  const mount = [-0.38, 1.25, 0.16];
  assert.equal(cockpit.seat(vehicle, mount, 0, 0, () => true), false, 'an obstructed viewpoint needs chase fallback');
  assert.deepEqual(events, []);
  assert.ok(cockpit.seat(vehicle, mount, 0.06, 0.09, () => false));
  cockpit.point(camera, 0, 0, true);
  const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, -vehicle.heading, -0.09, 'YXZ'));
  const expected = new THREE.Vector3(...mount).applyQuaternion(rotation).add(new THREE.Vector3(vehicle.x, vehicle.y, vehicle.z));
  assert.ok(camera.position.distanceTo(expected) < 1e-8);
  assert.deepEqual(camera.up.toArray(), [0, 1, 0]);
  assert.equal(camera.near, 0.3);
  const direction = camera.getWorldDirection(new THREE.Vector3());
  assert.ok(direction.x > .98 && direction.y < 0);
  cockpit.point(camera, 0.8, 0, false);
  assert.ok(camera.getWorldDirection(direction).z > .6, 'the driver can glance sideways past the wheel');
  assert.equal(cockpit.mirrorVisible, false);
  assert.equal(cockpitFov(1.7, 10, true), cockpitFov(1.7, 0, true));
  assert.ok(cockpitFov(.50, 0, true) > cockpitFov(1.7, 0, true));
  assert.ok(cockpitFov(.25, 10, false) <= 79);
  cockpit.dispose();
});

test('the rear view updates at a bounded rate before the road and dashboard passes', () => {
  const { cockpit, events, group, vehicle } = fixture('low');
  const camera = new THREE.PerspectiveCamera(70, 1.8, 0.3, 7000);
  const scene = new THREE.Scene();
  const passes = [];
  let target = null;
  const renderer = {
    autoClear: true, info: { autoReset: true, reset() {} },
    setRenderTarget(next) { target = next; },
    getRenderTarget: () => target,
    render(world, eye) { passes.push([world, eye, target, this.autoClear]); },
    clearDepth() { passes.push('depth'); },
  };
  cockpit.seat(vehicle, [-0.4, 1.2, 0.1], 0, 0, () => false);
  cockpit.point(camera, 0, 0, false);
  cockpit.render(renderer, scene, camera, { time: 100, throttle: 0.45, gear: 1, live: true });
  assert.equal(passes.length, 4);
  assert.deepEqual(passes[0], [scene, cockpit.mirrorCamera, cockpit.mirrorTarget, true]);
  assert.ok(cockpit.mirrorCamera.getWorldDirection(new THREE.Vector3()).x < -0.99);
  assert.equal(cockpit.mirrorTarget.width, 176);
  assert.deepEqual(passes[1], [scene, camera, null, true]);
  assert.equal(passes[2], 'depth');
  assert.deepEqual(passes[3], [cockpit.scene, cockpit.foreground, null, false]);
  assert.equal(cockpit.foreground.near, 0.065);
  assert.deepEqual(events[1], ['instrument', 0, 0.45]);
  assert.equal(renderer.autoClear, true);
  assert.equal(renderer.info.autoReset, true);

  passes.length = 0;
  cockpit.render(renderer, scene, camera, { time: 100.1, throttle: 0.45, gear: 1, live: true });
  cockpit.render(renderer, scene, camera, { time: 100.6, throttle: 0.45, gear: 1, live: false });
  assert.equal(passes.filter(pass => Array.isArray(pass) && pass[2]).length, 0, 'fast or paused frames reuse the mirror image');
  cockpit.setDisplayRung(2);
  cockpit.render(renderer, scene, camera, { time: 100.62, throttle: 0.45, gear: 1, live: true });
  assert.ok(cockpit.mirrorAt > 100.92, 'a lower display rung reduces rear-view refresh work');
  cockpit.clear();
  cockpit.render(renderer, scene, camera, { time: 101, throttle: 0, gear: null, live: true });
  assert.equal(group.parent, null);
  assert.deepEqual(passes.at(-1), [scene, camera, null, true]);
  cockpit.dispose();
});

test('a left glance refreshes the driver mirror within the shared rear-view budget', () => {
  const cockpit = new CockpitView(buildVehicleCockpit, VEHICLES, 'medium');
  const vehicle = newVehicle('car', [24, 68], Math.PI / 2);
  vehicle.y = 143;
  const camera = new THREE.PerspectiveCamera(70, 1.6, .30, 7000);
  const world = new THREE.Scene();
  const mirrorPasses = [];
  let target = null;
  const renderer = {
    autoClear: true, info: { autoReset: false }, clearDepth() {},
    getRenderTarget: () => target, setRenderTarget(next) { target = next; },
    render(scene, eye) {
      if (target) mirrorPasses.push({ scene, target, position: eye.position.clone(), direction: eye.getWorldDirection(new THREE.Vector3()) });
    },
  };
  const draw = time => cockpit.render(renderer, world, camera, { time, live: true });
  cockpit.setDisplayRung(1);
  cockpit.seat(vehicle, vehicleCockpitMount('car'), 0, 0, () => false);
  const center = cockpit.cabin.group.getObjectByName('cockpit rear mirror');
  const driver = cockpit.cabin.group.getObjectByName('cockpit driver-side mirror');
  cockpit.point(camera, 0, 0, true);
  draw(100);
  assert.equal(mirrorPasses.length, 1);
  assert.equal(mirrorPasses[0].target, cockpit.mirrorTarget);
  assert.equal(center.material.map, cockpit.mirrorTarget.texture);
  assert.equal(driver.visible, false);

  cockpit.point(camera, -.47, .14, true);
  assert.equal(cockpit.driverMirrorVisible, true);
  draw(100.1);
  assert.equal(mirrorPasses.length, 1, 'changing glance does not bypass the display-rung budget');
  draw(100.17);
  assert.equal(mirrorPasses.length, 2);
  const side = mirrorPasses[1];
  assert.equal(side.scene, world);
  assert.equal(side.target, cockpit.driverMirrorTarget);
  assert.ok(side.target.width * side.target.height < cockpit.mirrorTarget.width * cockpit.mirrorTarget.height);
  assert.ok(side.position.z < vehicle.z - .8, 'the camera starts at the outside mirror');
  assert.ok(side.direction.x < -.95 && side.direction.z < -.18, 'the camera sees rearward and toward the left lane');
  assert.equal(driver.material.map, side.target.texture);
  assert.equal(driver.visible, true);
  assert.equal(center.material.map, cockpit.mirrorTarget.texture);
  assert.equal(target, null);

  cockpit.point(camera, 0, 0, true);
  draw(100.25);
  assert.equal(mirrorPasses.length, 2);
  draw(100.35);
  assert.equal(mirrorPasses.length, 3);
  assert.equal(mirrorPasses[2].target, cockpit.mirrorTarget);
  draw(100.85);
  assert.equal(driver.material.map, null, 'the parked side image expires after the glance');
  assert.equal(driver.visible, false);
  assert.equal(center.material.map, cockpit.mirrorTarget.texture);

  cockpit.point(camera, -.47, .14, true);
  draw(101.1);
  assert.equal(driver.visible, true);
  const next = newVehicle('car', [44, 61], 0);
  cockpit.seat(next, vehicleCockpitMount('car'), 0, 0, () => false);
  assert.equal(center.material.map, null, 'a different vehicle starts with fresh reflections');
  assert.equal(driver.material.map, null);
  const targets = [cockpit.mirrorTarget, cockpit.driverMirrorTarget];
  let disposed = 0;
  for (const buffer of targets) buffer.addEventListener('dispose', () => { disposed++; });
  cockpit.dispose();
  assert.equal(disposed, 2);
});

test('the cabin receives less and cooler ambient light at night with the same foreground lights', () => {
  const { cockpit } = fixture();
  cockpit.setCloud(.65);
  const daySun = cockpit.sun.intensity;
  const dayFill = cockpit.fill.intensity;
  const dayColor = cockpit.fill.color.clone();
  cockpit.setCloud(.65, 1);
  assert.ok(cockpit.sun.intensity < daySun * 0.03);
  assert.ok(cockpit.fill.intensity > 0.4 && cockpit.fill.intensity < dayFill * 0.4);
  assert.ok(!cockpit.fill.color.equals(dayColor));
  assert.equal(cockpit.scene.children.length, 2);
  cockpit.setCloud(.65);
  assert.equal(cockpit.sun.intensity, daySun);
  assert.equal(cockpit.fill.intensity, dayFill);
  assert.ok(cockpit.fill.color.equals(dayColor));
  cockpit.dispose();
});

test('windshield rain and wipers use one overlay only during a shower', () => {
  const window = buildRainWindshield([-1, 0.82, -0.42, 1.4, 0.80, 0.65]);
  const u = window.mesh.material.uniforms;
  assert.equal(window.mesh.visible, false);
  window.update({ time: 90, rain: 0.9 });
  window.update({ time: 90.08, rain: 0.9 });
  assert.equal(window.mesh.visible, true);
  assert.ok(u.uSweep.value > 0.05 && u.uSweep.value < 0.08);
  assert.equal(u.uNight.value, 0);
  window.update({ time: 90.10, rain: 0.9, night: 1 });
  assert.equal(u.uNight.value, 1, 'raindrop reflections adapt to the dark road');
  window.update({ time: 90.12, rain: 0.9, reducedMotion: true });
  assert.equal(u.uSweep.value, 0);
  assert.equal(u.uMotion.value, 0);
  window.update({ time: 91, rain: 0 });
  assert.equal(window.mesh.visible, false);
  window.dispose();
});

test('drops run down a slow windshield and up a fast one, and never twice down the same path between two wipes', () => {
  const window = buildRainWindshield([-1, 0.82, -0.42, 1.4, 0.80, 0.65]), u = window.mesh.material.uniforms, dusk = new THREE.Color(0.3, 0.2, 0.1);
  let t = 5;
  const drive = (speed, seconds) => { const from = u.uRun.value; for (const end = t + seconds; t < end; t += 1 / 60) window.update({ time: t, rain: 0.8, horizon: dusk }, speed); return u.uRun.value - from; };
  assert.ok(drive(0, 2) > 0.1 && u.uTail.value === 1);
  assert.ok(drive(30, 2) < -0.3 && u.uTail.value === -1);
  assert.ok(u.uPass.value >= 2, 'every pass of the blades leaves other beads');
  assert.ok(u.uHorizon.value.equals(dusk));
  const still = u.uRun.value;
  window.update({ time: t + 0.05, rain: 0.8, reducedMotion: true }, 30);
  assert.equal(u.uRun.value, still);
  window.dispose();
});
