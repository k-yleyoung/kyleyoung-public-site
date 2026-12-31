import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { InView } from '../../public/golf/js/view-cull.js';
import { People } from '../../public/golf/js/people.js';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { VehicleViews } from '../../public/golf/js/vehicles-view.js';
import { sunDirection } from '../../public/golf/js/terrain.js';
import { applyWeatherLight, directSun, lowSunDirection, weatherUniforms } from '../../public/golf/js/weather-light.js';

const eye = (yaw = 0) => {
  const c = new THREE.PerspectiveCamera(60, 16 / 9, .3, 7000);
  c.position.set(0, 3, 0);
  c.rotation.y = yaw;
  c.updateMatrixWorld();
  return c;
};
const NOON = { night: 0, twilight: 0 }, DUSK = { night: .3, twilight: 1 };

test('nothing that is in the picture, or whose shadow is, is ever left out', () => {
  const low = new THREE.Vector3(), sun = new THREE.Vector3(), p = new THREE.Vector3(), sphere = new THREE.Sphere(), f = new THREE.Frustum();
  let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  let left = 0, all = 0;
  for (const weather of [NOON, DUSK]) for (let yaw = 0; yaw < 6.2; yaw += .7) {
    const camera = eye(yaw), view = new InView().set(camera, weather);
    f.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    lowSunDirection(low, weather.night, weather.morning);
    directSun(sun, sunDirection(), low, weather.twilight, weather.night);
    for (let i = 0; i < 1500; i++) {
      const x = (rnd() - .5) * 300, z = (rnd() - .5) * 300, r = .5 + rnd() * 3, h = 1 + rnd() * 3;
      let seen = false; // walk the shadow from the body to the ground
      for (let t = 0; t <= 1 && !seen; t += .05) seen = f.intersectsSphere(sphere.set(p.set(x, h / 2, z).addScaledVector(sun, -t * h / sun.y), r));
      const kept = view.has(x, h / 2, z, r, h);
      if (seen) assert.ok(kept, `left out a body at ${x.toFixed(1)}, ${z.toFixed(1)} facing ${yaw.toFixed(1)}`);
      all++; if (!kept) left++;
    }
  }
  assert.ok(left > all * .4, `${left} of ${all} left out`);
});

test('the conservative sweep follows the shared light through sunset, handoff, moon and dawn', () => {
  const camera = eye(), view = new InView(), shift = view.shift, u = weatherUniforms();
  const hit = new THREE.Vector3(0, 2, -12);
  for (const weather of [NOON, DUSK, { night: .60, twilight: .96 }, { night: .66, twilight: .8976 },
    { night: 1, twilight: 0 }, { night: .66, twilight: .8976, morning: true }, { ...DUSK, morning: true }, NOON]) {
    applyWeatherLight(u, {}, weather);
    view.set(camera, weather);
    assert.equal(view.shift, shift);
    const sun = u.uSunDir.value;
    assert.ok(shift.y <= -1.5, 'keep the downhill margin');
    assert.ok(shift.clone().normalize().dot(sun) < -.999999, 'sweep is opposite the actual light');
    assert.ok(view.has(hit.x, hit.y, hit.z, 1, 3), 'the body end remains visible');
    const body = hit.clone().addScaledVector(sun, 3 / sun.y);
    assert.ok(view.has(body.x, body.y, body.z, 1, 3), 'keep the body when its projected end is in view');
  }
});

test('switched off, everybody is drawn', () => {
  const view = new InView().set(eye(), NOON);
  assert.equal(view.has(0, 1, 60, 1.7, 2.4), false);
  assert.equal(view.off().has(0, 1, 60, 1.7, 2.4), true);
});

test('people behind the camera are not drawn but keep walking; the player and a fallen person always are', () => {
  const people = new People(16), view = new InView().set(eye(), NOON);
  const frame = (t, v) => {
    people.begin(t, null, { view: v });
    people.add({ id: 1, x: 0, y: 0, z: -20, heading: 0, anim: 'walk', t });
    people.add({ id: 2, x: 0, y: 0, z: 60 - t * 1.4, heading: 0, anim: 'walk', t });
    people.add({ id: 'local-avatar', x: 0, y: 0, z: 30, heading: 0, anim: 'idle', t });
    people.add({ id: 4, x: 5, y: 0, z: 50, heading: 0, anim: 'down', t });
    people.end();
    return people.parts.torso.count;
  };
  for (let t = 0; t < 1; t += 1 / 30) assert.equal(frame(t, view), 3);
  const unseen = { ...people.gaits.get(2) };
  assert.ok(unseen.weight > .5, 'the gait of someone out of sight goes on');
  assert.equal(frame(1, null), 4);
});

test('vehicles behind the camera are not drawn, and stand there again for another camera', () => {
  const views = new VehicleViews(VEHICLES, { max: 8 }), camera = eye(), view = new InView().set(camera, NOON);
  const drawn = () => views.chassisBatches.reduce((n, m) => n + m.count, 0);
  views.begin(camera.position, camera.quaternion, null, view);
  views.add({ id: 'a', kind: 'car', x: 0, y: 0, z: -80, heading: 0 });
  views.add({ id: 'b', kind: 'car', x: 0, y: 0, z: 80, heading: 0 });
  views.add({ id: 'c', kind: 'heli', x: 0, y: 40, z: 80, heading: 0 }); // its shadow may land anywhere
  views.end(1);
  assert.equal(drawn(), 2);
  assert.equal(views.wheels.count, 4);
  views.showAll();
  assert.equal(drawn(), 3);
  assert.equal(views.wheels.count, 8);
  views.dispose();
});

test('a near car left out of the picture has its close body asked for before the camera turns to it', () => {
  const views = new VehicleViews(VEHICLES, { max: 8 }), camera = eye(), view = new InView().set(camera, NOON);
  const frame = t => { views.begin(camera.position, camera.quaternion, null, view); views.add({ id: 'park:1', kind: 'car', x: 0, y: 0, z: 14, heading: 0 }); views.end(t); };
  for (let i = 0; i < 40; i++) frame(i / 30);
  assert.ok(views.chassisBatches.some(m => m.name.endsWith('-close')));
  assert.equal(views.chassisBatches.reduce((n, m) => n + m.count, 0), 0);
  views.dispose();
});
