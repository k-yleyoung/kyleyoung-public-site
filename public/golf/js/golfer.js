// Player model in ball-local coordinates. The target is down -Z and the player's chest faces +X.
import * as THREE from 'three';
import { M, Mesher } from './vehicles-view.js';

const shade = hex => new THREE.Color(hex).toArray();
const SKIN = shade(0xdba882), TROUSERS = shade(0x364455), BELT = shade(0x353635);
const WHITE = shade(0xf1eee2), SOLE = shade(0x626963), STEEL = shade(0xc4cbd0), GRAPHITE = shade(0x293138);
const UP = new THREE.Vector3(0, 1, 0);
const PLANE = new THREE.Vector3(0.90, 0.43, 0).normalize();
const PIVOT = new THREE.Vector3(-0.53, 1.40, 0);
const CLUB = {
  wood: { grip: new THREE.Vector3(-0.43, 0.93, 0.00), face: 0.068 },
  iron: { grip: new THREE.Vector3(-0.38, 0.88, -0.025), face: 0.037 },
  putter: { grip: new THREE.Vector3(-0.31, 0.82, 0.00), face: 0.046 },
};

function oval(m, center, size, color, tilt = 0) {
  m.geometry(new THREE.SphereGeometry(1, 12, 8), color, M(...center, 0, 0, tilt, ...size));
}

function lowerBody() {
  const m = new Mesher();
  for (const side of [-1, 1]) {
    const z = side * 0.19;
    oval(m, [-0.77, 0.036, z], [0.148, 0.034, 0.063], SOLE);
    oval(m, [-0.77, 0.073, z], [0.14, 0.050, 0.060], WHITE);
    m.loft([[0.09, 0.068, 0.060, z, -0.82], [0.44, 0.077, 0.073, z, -0.74],
      [0.54, 0.088, 0.078, z, -0.735], [0.90, 0.11, 0.105, 0.10 * side, -0.82]], 12, TROUSERS);
  }
  m.loft([[0.77, 0.115, 0.17, 0, -0.82], [0.91, 0.132, 0.178, 0, -0.81]], 14, TROUSERS);
  m.loft([[0.886, 0.135, 0.179, 0, -0.81], [0.921, 0.134, 0.178, 0, -0.806]], 14, BELT);
  m.box(0.012, 0.027, 0.046, -0.674, 0.904, 0, STEEL);
  return m.build();
}

// Upper body rotates about its own centre as the shoulders turn through the shot.
function upperBody(shirt) {
  const m = new Mesher();
  m.loft([[-0.37, 0.132, 0.174, 0, -0.14], [-0.20, 0.14, 0.18, 0, -0.094],
    [0.038, 0.147, 0.217, 0, -0.015], [0.133, 0.105, 0.196, 0, 0.028]], 14, shirt);
  m.beam([0.042, 0.122, 0], [0.076, 0.224, 0], 0.069, 0.066, SKIN, 12);
  m.loft([[0.121, 0.094, 0.106, 0, 0.037], [0.145, 0.081, 0.094, 0, 0.043]], 12, WHITE);
  m.box(0.010, 0.077, 0.015, 0.118, 0.081, 0, shirt);
  for (const side of [-1, 1]) {
    m.tri([0.132, 0.130, 0], [0.105, 0.138, side * 0.067], [0.127, 0.091, side * 0.041],
      WHITE, [1, 0, 0]);
  }
  oval(m, [0.100, 0.257, 0], [0.106, 0.127, 0.09], SKIN, -0.27);
  oval(m, [0.185, 0.237, 0], [0.038, 0.035, 0.027], SKIN);
  oval(m, [0.095, 0.328, 0], [0.114, 0.072, 0.099], WHITE, -0.24);
  oval(m, [0.197, 0.312, 0], [0.092, 0.013, 0.086], WHITE, -0.17);
  return m.build();
}

function clubGeometry(kind) {
  const m = new Mesher();
  const { grip, face } = CLUB[kind];
  const end = new THREE.Vector3(-0.045, 0.038, face).sub(grip);
  const stem = end.clone().normalize();
  m.beam(stem.clone().multiplyScalar(-0.075).toArray(), stem.clone().multiplyScalar(0.16).toArray(), 0.015, 0.012, GRAPHITE, 8);
  m.beam(stem.clone().multiplyScalar(0.15).toArray(), end.toArray(), 0.009, 0.005, kind === 'wood' ? GRAPHITE : STEEL, 8);
  const x = -grip.x, y = 0.03 - grip.y, z = face - grip.z;
  if (kind === 'wood') {
    oval(m, [x, y + 0.008, z + 0.015], [0.062, 0.034, 0.063], GRAPHITE);
    m.box(0.090, 0.040, 0.009, x, y, 0.024 - grip.z, STEEL, -0.13);
  } else if (kind === 'iron') {
    m.box(0.092, 0.047, 0.017, x, y, z, STEEL, -0.43);
  } else {
    m.box(0.112, 0.032, 0.046, x, y - 0.005, z, GRAPHITE);
    m.box(0.008, 0.002, 0.034, x, y + 0.012, z, WHITE);
  }
  return m.build();
}

// The two soft shoe shadows share one draw. Fit their plane to the lie when the stance changes.
function footShadows() {
  const positions = [], colors = [], index = [];
  const rings = 12;
  for (const side of [-1, 1]) {
    const start = positions.length / 3;
    positions.push(-0.77, 0, side * 0.19); colors.push(0, 0, 0, 0.36);
    for (const [radius, opacity] of [[0.48, 0.26], [1, 0]]) {
      for (let i = 0; i < rings; i++) {
        const angle = Math.PI * 2 * i / rings;
        positions.push(-0.77 + 0.26 * radius * Math.cos(angle), 0, side * 0.19 + 0.16 * radius * Math.sin(angle));
        colors.push(0, 0, 0, opacity);
      }
    }
    for (let i = 0; i < rings; i++) {
      const a = start + 1 + i, b = start + 1 + (i + 1) % rings;
      index.push(start, b, a, a, b, a + rings, b, b + rings, a + rings);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geo.setIndex(index);
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
}

export function makeGolfer(color, world) {
  const group = new THREE.Group();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = geo => new THREE.Mesh(geo, material);
  const shirt = new THREE.Color(color).toArray();
  const torso = mesh(upperBody(shirt));
  torso.position.set(-0.67, 1.28, 0);
  const equipment = new THREE.Group();
  const legs = mesh(lowerBody());
  const shadows = footShadows();
  group.add(shadows, legs, torso, equipment);
  const clubs = {};
  for (const kind of Object.keys(CLUB)) {
    clubs[kind] = mesh(clubGeometry(kind));
    clubs[kind].name = kind;
    equipment.add(clubs[kind]);
  }
  // Both hands travel with the same grip. Sleeves and forearms are posed between their joints.
  const arms = [-1, 1].map(side => {
    const upper = new Mesher(), lower = new Mesher(), hand = new Mesher();
    upper.beam([0, 0, 0], [0, 0.62, 0], 0.072, 0.062, shirt, 10);
    upper.beam([0, 0.59, 0], [0, 1, 0], 0.053, 0.045, SKIN, 10);
    lower.beam([0, 0, 0], [0, 0.28, 0], 0.046, 0.049, SKIN, 10);
    lower.beam([0, 0.28, 0], [0, 1, 0], 0.049, 0.029, SKIN, 10);
    oval(hand, [0, 0, 0], [0.040, 0.05, 0.034], side < 0 ? WHITE : SKIN);
    const sleeve = mesh(upper.build()), forearm = mesh(lower.build()), glove = mesh(hand.build());
    group.add(sleeve, forearm, glove);
    return { side, sleeve, forearm, glove };
  });
  const shoulder = new THREE.Vector3(), wrist = new THREE.Vector3(), elbow = new THREE.Vector3();
  const direction = new THREE.Vector3(), bend = new THREE.Vector3(), shaft = new THREE.Vector3();
  let kind = 'wood', pose = 0;
  function segment(part, start, end) {
    direction.subVectors(end, start);
    part.position.copy(start);
    part.scale.y = direction.length();
    part.quaternion.setFromUnitVectors(UP, direction.normalize());
  }
  function setSwing(s) {
    pose = s;
    const putting = kind === 'putter';
    const angle = s * (putting ? 0.27 : s < 0 ? 1.70 : 2.02);
    torso.rotation.y = -angle * (putting ? 0.08 : 0.42);
    equipment.position.copy(CLUB[kind].grip).sub(PIVOT).applyAxisAngle(PLANE, angle).add(PIVOT);
    equipment.quaternion.setFromAxisAngle(PLANE, angle * (putting ? 1 : 1.53));
    shaft.set(-0.045, 0.038, CLUB[kind].face).sub(CLUB[kind].grip).normalize().applyQuaternion(equipment.quaternion);
    for (const arm of arms) {
      shoulder.set(0.025, 0.113, arm.side * 0.181).applyQuaternion(torso.quaternion).add(torso.position);
      wrist.copy(equipment.position).addScaledVector(shaft, arm.side * 0.034);
      direction.subVectors(wrist, shoulder);
      const distance = direction.length();
      direction.normalize();
      bend.set(-0.63, -0.3, arm.side * 0.82);
      bend.addScaledVector(direction, -bend.dot(direction)).normalize();
      elbow.copy(shoulder).lerp(wrist, 0.51).addScaledVector(bend, Math.sqrt(Math.max(0, 0.325 ** 2 - (distance * 0.5) ** 2)));
      segment(arm.sleeve, shoulder, elbow);
      segment(arm.forearm, elbow, wrist);
      arm.glove.position.copy(wrist);
      arm.glove.quaternion.copy(equipment.quaternion);
    }
  }
  function setClub(id) {
    kind = id === 'PT' ? 'putter' : ['DR', '3W', '5W'].includes(id) ? 'wood' : 'iron';
    for (const [name, club] of Object.entries(clubs)) club.visible = name === kind;
    setSwing(pose);
  }
  function place(pos, aim) {
    const [x, y, z] = pos;
    group.position.fromArray(pos);
    group.rotation.y = -aim;
    const c = Math.cos(aim), s = Math.sin(aim);
    const grade = (u, v) => world ? world.heightAt(x + u * c - v * s, z + u * s + v * c) - y : 0;
    const back = grade(-0.77, 0.19), front = grade(-0.77, -0.19);
    const footHeight = (front + back) * 0.5;
    legs.position.y = footHeight;
    legs.rotation.x = -Math.atan2(back - front, 0.38);
    torso.position.y = 1.28 + footHeight;
    const slopeX = (grade(-0.52, 0) - grade(-1.02, 0)) / 0.50;
    const slopeZ = (back - front) / 0.38;
    const vertices = shadows.geometry.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      vertices.setY(i, footHeight + (vertices.getX(i) + 0.77) * slopeX + vertices.getZ(i) * slopeZ + 0.014);
    }
    vertices.needsUpdate = true;
    setSwing(pose);
  }
  setClub('DR');
  return {
    group, setSwing, setClub, place,
    setVisible(visible) { group.visible = visible; },
  };
}
