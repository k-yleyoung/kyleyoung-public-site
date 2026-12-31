import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GroundContacts } from '../../public/golf/js/ground-contacts.js';
import { sunDirection } from '../../public/golf/js/terrain.js';
import { applyWeatherLight, weatherUniforms } from '../../public/golf/js/weather-light.js';
import { hourLight } from '../../public/golf/js/hour-light.js';
import { SHADOW_STRENGTH, sunPower } from '../../public/golf/js/sunlight.js';

test('dynamic shadows project away from the sun while uploads follow the visible batch', () => {
  const contacts = new GroundContacts({ heightAt: () => 10, normalAt: () => [0, 1, 0] });
  const matrix = new THREE.Matrix4();
  const centre = new THREE.Vector3();
  const sun = sunDirection();
  contacts.begin(6, 24);
  contacts.person({ x: 6, y: 10, z: 24, heading: 1.1, anim: 'walk' });
  contacts.person({ x: 6, y: 10.8, z: 24, heading: 1.1, anim: 'jump' });
  contacts.person({ x: 6, y: 10, z: 24, heading: 1.1, anim: 'swim' });
  contacts.vehicle({ x: 150, y: 10, z: 24, heading: 0, kind: 'truck' }, { width: 2.5, length: 8.5, height: 3.4 });
  contacts.end();

  assert.equal(contacts.mesh.count, 2);
  contacts.mesh.getMatrixAt(0, matrix);
  centre.setFromMatrixPosition(matrix);
  assert.ok(Math.abs(centre.x - (6 - sun.x * 1.34 / sun.y * 0.5)) < 1e-5);
  assert.ok(Math.abs(centre.z - (24 - sun.z * 1.34 / sun.y * 0.5)) < 1e-5);
  assert.equal(contacts.cast.getZ(0), 1);
  assert.ok(contacts.cast.getZ(1) < 0.3, 'the jump has less contact with the ground');
  assert.deepEqual(contacts.cast.updateRanges, [{ start: 0, count: 6 }]);
  assert.deepEqual(contacts.mesh.instanceMatrix.updateRanges, [{ start: 0, count: 32 }]);

  contacts.begin(6, 24);
  contacts.end();
  assert.equal(contacts.mesh.visible, false);
  contacts.mesh.geometry.dispose();
  contacts.mesh.material.dispose();
  contacts.mesh.dispose();
});

test('prints turn with a low sun and stop before they outgrow a soft edge', () => {
  const light = { uLowSun: { value: new THREE.Vector3(-.99, .105, -.139).normalize() }, uTwilight: { value: 0 } };
  const contacts = new GroundContacts({ heightAt: () => 0, normalAt: () => [0, 1, 0] }, 8, null, null, light);
  const place = () => {
    contacts.begin(0, 0);
    contacts.vehicle({ x: 0, y: 0, z: 0, heading: 0, kind: 'car' }, { width: 1.8, length: 4.5, height: 1.5 });
    contacts.end();
    const m = contacts.mesh.instanceMatrix.array;
    return { x: 2 * m[12], z: 2 * m[14], weight: contacts.cast.getZ(0) };
  };
  const noon = place();
  light.uTwilight.value = 1;
  const evening = place();
  assert.ok(evening.x > 3 * Math.abs(noon.x), 'an evening sun in the west throws a long print east');
  assert.ok(Math.hypot(evening.x, evening.z) <= 3.2 * 1.5 * .74 + 1e-4, 'but never past three body heights');
  assert.equal(noon.weight, 3, 'a car is marked as a closed body');
  assert.match(contacts.mesh.material.fragmentShader, /daylight=.*\*vPrint;/, 'the cascades replace the print, not the contact');
  assert.match(contacts.mesh.material.fragmentShader, /gl_FragColor=vec4\(0\.0,0\.0,0\.0,/, 'shade never lightens a dark road');
});

test('WebGL prints follow solar shade while ambient body and shoe contact stay in place', () => {
  const world = { heightAt: () => 0, normalAt: () => [0, 1, 0] };
  const shared = weatherUniforms(), ankle = new THREE.Matrix4().makeTranslation(0, .077, 0);
  const car = { x: 0, y: 0, z: 0, heading: 0, kind: 'car' };
  const spec = { width: 1.8, length: 4.5, height: 1.5 };
  for (const explicit of [false, true]) {
    const contacts = new GroundContacts(world, 4, explicit ? shared.uCloud : null, explicit ? shared.uNight : null, shared);
    const { material } = contacts.mesh, u = material.uniforms, strength = u.uPrintStrength;
    assert.equal(u.uCloud, shared.uCloud);
    assert.equal(u.uNight, shared.uNight);
    assert.match(material.fragmentShader, /uniform float uPrintStrength;/);
    assert.match(material.fragmentShader, /daylight=.*\*uPrintStrength\*vPrint;/);
    assert.match(material.fragmentShader, /vCast\.z<0\. \? -contact : max\(contact,daylight\)/);
    for (const [night, twilight, cloud, morning] of [
      [0, 0, 0], [0, 0, 1], [.42, 1, 0], [.6, .96, 0], [.66, .8976, 0],
      [.75, .75, 0], [1, 0, 0], [.66, .8976, 0, true], [.42, 1, 0, true], [0, 0, 0],
    ]) {
      const weather = { night, twilight, cloud, morning };
      applyWeatherLight(shared, {}, weather);
      contacts.begin(0, 0);
      contacts.vehicle(car, spec);
      contacts.sole(ankle, 1, 0);
      contacts.end();
      assert.equal(u.uPrintStrength, strength);
      assert.ok(contacts.sun.distanceTo(shared.uSunDir.value) < 1e-9);
      assert.ok(Math.abs(strength.value - hourLight(night, twilight).shade * (1 - .83 * cloud)) < 1e-9);
      if (!cloud) assert.ok(Math.abs(strength.value - sunPower(weather) / SHADOW_STRENGTH) < 1e-9);
      assert.equal(contacts.mesh.count, 2);
      assert.equal(contacts.cast.getZ(0), 3, 'the full sill weight stays on the ground');
      assert.ok(Math.abs(contacts.cast.getZ(1) + .88) < 1e-6, 'shoe weight is independent of sunlight');
      const m = contacts.mesh.instanceMatrix.array;
      if (night >= .66) {
        assert.equal(strength.value, 0);
        assert.equal(Math.hypot(m[12], m[14], contacts.cast.getX(0), contacts.cast.getY(0)), 0, 'ambient print stays centred');
      } else {
        assert.ok(strength.value > 0);
        assert.ok(m[12] * contacts.sun.x + m[14] * contacts.sun.z < 0, 'projected away from the sun');
      }
    }
    contacts.mesh.geometry.dispose(); material.dispose(); contacts.mesh.dispose();
  }
});

test('standalone cloud and night slots still drive the batch without a shared sky', () => {
  const cloud = { value: 1 }, night = { value: 0 };
  const contacts = new GroundContacts({}, 1, cloud, night);
  const u = contacts.mesh.material.uniforms;
  assert.equal(u.uCloud, cloud);
  assert.equal(u.uNight, night);
  for (const [n, c, expected] of [[0, 1, .17], [.66, 0, 0], [1, 0, 0], [0, 0, 1]]) {
    night.value = n; cloud.value = c;
    contacts.begin(0, 0);
    assert.ok(Math.abs(u.uPrintStrength.value - expected) < 1e-9);
    assert.ok(Math.abs(contacts.sun.length() - 1) < 1e-9);
  }
  contacts.mesh.geometry.dispose(); contacts.mesh.material.dispose(); contacts.mesh.dispose();
});
