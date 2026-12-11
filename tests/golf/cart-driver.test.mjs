import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { makeCart } from '../../public/golf/js/actors.js';
import { CART, newCart } from '../../public/golf/js/cartmodel.js';
import { CART_STEERING_RADIUS } from '../../public/golf/js/vehicles-view.js';

const close = (a, b, label) => assert.ok(Math.abs(a - b) < 1e-8, `${label}: ${a} vs ${b}`);
const pivot = matrix => new THREE.Vector3().setFromMatrixPosition(matrix);

test('the seated hands follow the tilted steering rim at both locks without moving the body', () => {
  const cart = makeCart(0x296c9d);
  const driver = cart.group.getObjectByName('Seated golfer');
  const wheel = cart.group.getObjectByName('Golf cart steering wheel');
  const shader = { uniforms: {}, vertexShader: '#include <beginnormal_vertex>\n#include <begin_vertex>' };
  driver.material.onBeforeCompile(shader);
  assert.ok(driver.isMesh && driver.children.length === 0);
  assert.equal(driver.geometry.groups.length, 0);
  const poses = shader.uniforms.uCartArmPose.value;
  const version = driver.geometry.attributes.position.version;
  const state = newCart([3, -10], Math.PI / 2);
  Object.assign(state, { y: 220, pitch: 0.1, roll: -0.14 });
  const gripPositions = [];
  for (const steer of [0, CART.maxSteer, -CART.maxSteer]) {
    cart.sync({ ...state, steer });
    cart.group.updateMatrixWorld(true);
    close(wheel.rotation.z, -1.4 * steer, 'steering direction');
    for (const i of [0, 3]) {
      const shoulder = pivot(poses[i]);
      const elbow = pivot(poses[i + 1]);
      const hand = pivot(poses[i + 2]);
      close(shoulder.distanceTo(elbow), 0.27, 'upper arm length');
      close(elbow.distanceTo(hand), 0.304, 'forearm length');
      close(shoulder.y, 1.267, 'fixed shoulders');
      const onWheel = wheel.worldToLocal(driver.localToWorld(hand));
      close(Math.hypot(onWheel.x, onWheel.y), CART_STEERING_RADIUS, 'grip radius');
      close(onWheel.z, 0.012, 'hand offset above rim');
      assert.equal(Math.sign(onWheel.x), i === 0 ? -1 : 1);
    }
    gripPositions.push(pivot(poses[2]));
  }
  assert.ok(gripPositions[0].distanceTo(gripPositions[1]) > 0.10);
  assert.ok(gripPositions[2].distanceTo(gripPositions[1]) > 0.20);
  assert.deepEqual(driver.position.toArray(), [-0.26, 0, 0]);
  assert.equal(driver.geometry.attributes.position.version, version);
  cart.sync(state, 1 / 60, false);
  assert.equal(driver.visible, false);
});
