import * as THREE from 'three';
import { CART_STEERING_RADIUS, Mesher, M } from './vehicles-view.js';

const UP = new THREE.Vector3(0, 1, 0);
const UNIT_SCALE = new THREE.Vector3(1, 1, 1);
const UPPER_ARM = 0.27;
const FOREARM = 0.304;
const GRIP_ANGLE = 0.20;
const GRIP_X = Math.cos(GRIP_ANGLE) * CART_STEERING_RADIUS;
const GRIP_Y = Math.sin(GRIP_ANGLE) * CART_STEERING_RADIUS;
const SIDES = [-1, 1];

// One mesh for the seated golfer. Six rigid arm sections share its draw and static buffers.
export function cartDriver(colour) {
  const m = new Mesher(),
    shirt = new THREE.Color(colour).toArray(),
    skin = [0.76, 0.49, 0.33],
    trousers = [0.08, 0.11, 0.14],
    cap = [0.85, 0.83, 0.74],
    sole = [0.04, 0.045, 0.045];
  m.loft(
    [
      [0.84, 0.14, 0.12, 0.09],
      [0.95, 0.16, 0.12, 0.1],
      [1.26, 0.2, 0.12, 0.08],
      [1.34, 0.15, 0.1, 0.07],
    ],
    10,
    shirt
  );
  m.geometry(new THREE.SphereGeometry(0.119, 10, 8), skin, M(0, 1.47, 0.068, 0, 0, 0, 0.88, 1.12, 1));
  m.geometry(
    new THREE.SphereGeometry(0.123, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2),
    cap,
    M(0, 1.48, 0.063)
  );
  m.box(0.17, 0.024, 0.15, 0, 1.49, -0.049, cap);
  m.box(0.06, 0.021, 0.031, 0, 1.45, -0.048, skin);
  for (const s of SIDES) {
    m.beam([s * 0.083, 0.88, 0.07], [s * 0.11, 0.85, -0.3], 0.083, 0.07, trousers);
    m.beam([s * 0.11, 0.85, -0.3], [s * 0.11, 0.54, -0.39], 0.068, 0.05, trousers);
    m.box(0.12, 0.075, 0.21, s * 0.11, 0.525, -0.43, sole);
  }

  const starts = [];
  for (let i = 0; i < SIDES.length; i++) {
    starts.push(m.p.length / 3);
    m.beam([0, -0.012, 0], [0, UPPER_ARM + 0.012, 0], 0.066, 0.052, shirt);
    starts.push(m.p.length / 3);
    m.beam([0, -0.012, 0], [0, FOREARM, 0], 0.05, 0.035, skin);
    starts.push(m.p.length / 3);
    m.geometry(new THREE.SphereGeometry(0.044, 8, 6), skin, M(0, 0, 0, 0, 0, 0, 0.92, 1, 0.81));
  }
  const geometry = m.build();
  const armParts = new Uint8Array(geometry.getAttribute('position').count);
  for (let i = 0; i < starts.length; i++) armParts.fill(i + 1, starts[i], starts[i + 1] ?? armParts.length);
  geometry.setAttribute('aCartArm', new THREE.Uint8BufferAttribute(armParts, 1));
  // Arm vertices are authored in section-local space. Bound the resulting seated pose for culling.
  geometry.boundingBox.min.set(-0.30, 0.47, -0.58);
  geometry.boundingBox.max.set(0.30, 1.66, 0.28);
  geometry.boundingBox.getBoundingSphere(geometry.boundingSphere);

  const armPose = { value: Array.from({ length: 6 }, () => new THREE.Matrix4()) };
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = shader => {
    shader.uniforms.uCartArmPose = armPose;
    shader.vertexShader = (
      'attribute float aCartArm;\nuniform mat4 uCartArmPose[6];\n' + shader.vertexShader
    ).replace('#include <beginnormal_vertex>', `
      #include <beginnormal_vertex>
      int cartArm = int(aCartArm) - 1;
      if (cartArm >= 0) objectNormal = mat3(uCartArmPose[cartArm]) * objectNormal;
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      if (cartArm >= 0) transformed = (uCartArmPose[cartArm] * vec4(transformed, 1.0)).xyz;
    `);
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Seated golfer';
  mesh.position.x = -0.26;

  const shoulder = new THREE.Vector3(), hand = new THREE.Vector3(), elbow = new THREE.Vector3();
  const axis = new THREE.Vector3(), bend = new THREE.Vector3(), rotation = new THREE.Quaternion();
  let previousAngle = null;
  function segment(pose, from, to) {
    axis.subVectors(to, from).normalize();
    rotation.setFromUnitVectors(UP, axis);
    pose.compose(from, rotation, UNIT_SCALE);
  }
  function followWheel(wheel) {
    // The wheel's hinge and tilt are fixed in the cart frame. Pitch and roll carry the seated body and wheel together.
    if (previousAngle === wheel.rotation.z) return;
    previousAngle = wheel.rotation.z;
    for (let i = 0; i < SIDES.length; i++) {
      const side = SIDES[i];
      const part = i * 3;
      shoulder.set(side * 0.157, 1.267, 0.025);
      hand.set(side * GRIP_X, GRIP_Y, 0.012)
        .applyQuaternion(wheel.quaternion).add(wheel.position).sub(mesh.position);
      // Place the elbow at the intersection of two fixed-length arms, bent downward and slightly outboard.
      axis.subVectors(hand, shoulder);
      const reach = axis.length();
      axis.multiplyScalar(1 / reach);
      const along = (UPPER_ARM ** 2 - FOREARM ** 2 + reach * reach) / (2 * reach);
      bend.set(side * 0.33, -1, 0.16).addScaledVector(axis, -bend.dot(axis)).normalize();
      elbow.copy(shoulder).addScaledVector(axis, along).addScaledVector(bend, Math.sqrt(Math.max(0, UPPER_ARM ** 2 - along * along)));
      segment(armPose.value[part], shoulder, elbow);
      segment(armPose.value[part + 1], elbow, hand);
      armPose.value[part + 2].compose(hand, wheel.quaternion, UNIT_SCALE);
    }
  }
  return { mesh, followWheel };
}
