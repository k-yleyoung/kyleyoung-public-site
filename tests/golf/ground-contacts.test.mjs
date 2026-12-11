import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GroundContacts } from '../../public/golf/js/ground-contacts.js';
import { sunDirection } from '../../public/golf/js/terrain.js';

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
