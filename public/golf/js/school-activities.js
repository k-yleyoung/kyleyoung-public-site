// Original vignettes for the standalone room gallery. No live city entities,
// navigation, or gameplay state. Coordinates are in each invented room's frame.
import * as THREE from 'three';
import { THIGH, SHIN, HIP_X, HIP_Y } from './person-gait.js';
import {
  UPPER_ARM,
  torsoGeometry,
  upperArmGeometry,
  forearmGeometry,
  thighGeometry,
  shinGeometry,
  shoeGeometry,
} from './person-shapes.js';
import { createPortraits } from './portrait-detail.js';
import { Mesher } from './vehicles-view.js';

const { PI, cos, sin } = Math;
const white = new THREE.Color(0xffffff);
const colours = [
  // shirt, hair, complexion, slacks, hairstyle, features
  [0x226268, 0x452919, 0xe1a783, 0x353541, 2, 5],
  [0xb3313e, 0x211917, 0x9c634c, 0x26314a, 3, 2],
  [0x3868a0, 0xb98a52, 0xf5c9ac, 0x3a464d, 1, 3],
  [0xc07c32, 0x252020, 0xb17c59, 0x333d45, 0, 0],
  [0x424560, 0x7b4836, 0xf3c7a6, 0x7d573e, 2, 1],
  [0xf4ead6, 0xb4a693, 0xd99b73, 0x242328, 0, 13],
  [0x914267, 0x211e1a, 0x855239, 0x273742, 3, 7],
  [0x344960, 0x583826, 0xd29669, 0xaa8964, 1, 12],
  [0x537f5f, 0x331d14, 0xe3aa87, 0x253336, 0, 4],
  [0x277593, 0x7e5238, 0xf0ba9b, 0x792f41, 3, 0],
].map(([top, hair, skin, trousers, cut, face]) => ({
  top: new THREE.Color(top),
  hair: new THREE.Color(hair),
  skin: new THREE.Color(skin),
  trousers: new THREE.Color(trousers),
  cut,
  face,
}));

// Activity, x, z, yaw, wardrobe, height scale, optional seat surface
// relative to the floor, optional riser. The director faces the seated group.
const cast = {
  'high-gym': [
    ['dribble', -3.15, 0.2, 2.47, 1, 1.01],
    ['dribble', -4.75, -2.52, -2.75, 2, 1.06],
    ['dribble', -6.3, -4.65, -2.89, 1, 0.94],
    ['coach', -0.1, 1.1, 1.22, 5, 1],
    ['talk', 1.2, -7.32, -1.43, 4, 0.95],
    ['talk', 2.52, -7.39, 1.45, 8, 0.98],
  ],
  'high-cafeteria': [
    ['listen', -5.79, 1.96, PI, 1, 0.97, 0.476],
    ['talk', -6.13, 3.28, 0, 4, 1, 0.476],
    ['talk', -2.96, -0.44, PI, 3, 0.98, 0.476],
    ['listen', -2.67, 0.88, 0, 6, 0.96, 0.476],
    ['listen', -1.8, 0.88, 0.26, 2, 1, 0.476],
    ['talk', 2.54, -2.84, PI, 9, 1, 0.476],
    ['talk', 5.25, -0.91, -2.2, 0, 0.94],
    ['listen', 5.07, 0.29, -0.64, 8, 1.02],
  ],
  'high-auditorium': [
    ['conduct', 0, -7.27, 0, 5, 1.04, 0, 0.88],
    ...[-3, -2, -1, 0, 1, 2, 3].map((i) => [
      'choir',
      i * 1.15,
      -9.02 + Math.abs(i) * 0.114,
      PI + i * 0.078,
      [4, 1, 8, 6, 2, 9, 0][i + 3],
      0.96,
      0.486,
      0.88,
    ]),
  ],
  'high-foyer': [
    ['talk', -4.2, 0.14, -2.16, 6, 1],
    ['listen', -4.84, 1.31, 0.44, 7, 1.05],
    ['talk', 1.38, -0.57, -0.46, 4, 0.93],
    ['listen', 1.49, -1.85, -2.85, 0, 0.99],
    ['read', -0.52, -6.09, PI, 5, 1],
  ],
  'high-foods': [
    ['cook', 0.3, -2.39, PI, 5, 1.02],
    ['listen', -0.43, 3.28, 0, 6, 0.94, 0.486],
    ['listen', 2.94, 3.28, 0, 2, 0.98, 0.486],
    ['read', -4.96, -1.07, -2.92, 0, 0.97],
  ],
  'high-media-2001': [
    ['talk', -2.65, 2.62, PI, 0, 0.97],
    ['read', -0.49, -1.84, 2.33, 8, 0.96],
    ['read', 3.91, 0.49, 1.91, 3, 0.99],
  ],
  'high-computer-2001': [
    ['type', -3.29, -0.896, 0, 1, 0.95, 0.486],
    ['type', 0.18, -0.896, 0, 2, 0.95, 0.486],
    ['type', 2.52, -0.896, 0, 4, 0.94, 0.486],
    ['coach', -1.55, -0.53, 1.21, 7, 0.96],
    ['type', 2.19, -2.936, 0, 6, 0.97, 0.486],
  ],
  'elementary-library': [
    ['read', -1.31, 1.17, -2.8, 4, 0.96, 0, 0.016],
    ['listen', -2.35, 4.42, 0.38, 2, 0.76, 0.438],
    ['listen', 0.75, 4.1, 0.55, 1, 0.72, 0.438],
    ['talk', 3.81, -2.03, PI, 0, 0.98],
  ],
  'elementary-alcove': [
    ['read', -1.06, -3.62, PI, 2, 0.8, 0.523],
    ['read', 0.77, -2.97, 2.61, 1, 0.73],
  ],
  'elementary-first-grade': [
    ['read', -0.54, -2.07, -2.68, 0, 0.94],
    ['listen', -1.79, 0.91, 0, 9, 0.76, 0.418],
    ['listen', -2.81, 0.91, 0, 3, 0.72, 0.418],
    ['listen', 0.95, 0.91, 0, 2, 0.74, 0.418],
    ['listen', 1.97, 0.91, 0, 1, 0.76, 0.418],
  ],
  'elementary-gym': [
    ['dribble', -1.95, 0.58, -2.72, 1, 0.8],
    ['dribble', 0.39, -0.32, -2.78, 3, 0.79],
    ['dribble', 2.39, -1.6, -2.94, 4, 0.81],
    ['coach', 2.07, 2.28, 0.69, 2, 1],
  ],
  'middle-cafeteria': [
    ['talk', -4.87, 4.17, PI, 6, 0.91, 0.476],
    ['listen', -4.65, 5.49, 0, 1, 0.93, 0.476],
    ['listen', -5.61, 4.17, PI, 8, 0.86, 0.476],
    ['talk', -1.17, 1.54, PI, 4, 0.86, 0.476],
    ['listen', -0.92, 2.86, 0, 9, 0.9, 0.476],
    ['talk', -3.41, -1.09, PI, 2, 0.93, 0.476],
    ['listen', -3.44, 0.23, 0, 3, 0.89, 0.476],
    ['talk', 4.88, -3.72, PI, 4, 0.91, 0.476],
  ],
  'middle-science': [
    ['coach', -0.35, -2.63, PI, 5, 0.97],
    ['listen', -2.77, 0.98, 0, 1, 0.92, 0.467],
    ['listen', 1.63, 0.98, 0, 8, 0.92, 0.467],
    ['listen', 0.69, 0.98, 0, 4, 0.94, 0.467],
  ],
  'middle-art': [
    ['coach', -0.48, -1.19, PI, 6, 0.97],
    ['paint', -2.515, 0.55, 0, 1, 0.94, 0.457],
    ['paint', -1.85, 0.55, 0, 2, 0.92, 0.457],
    ['paint', 1.14, 0.55, 0, 4, 0.93, 0.457],
    ['paint', 1.775, -2.01, 0, 9, 0.91, 0.457],
  ],
  'middle-math': [
    ['coach', -0.53, -2.34, PI, 7, 0.97],
    ['talk', -1.99, -0.4, PI * 0.75, 2, 0.92, 0.467],
    ['listen', -3.53, 1.14, -PI * 0.25, 1, 0.91, 0.467],
    ['listen', 1.2, -0.4, -PI * 0.75, 9, 0.94, 0.467],
    ['talk', 2.74, 1.14, PI * 0.25, 8, 0.93, 0.467],
  ],
  'grts-auto': [
    ['coach', 2.48, 1.65, -1.04, 7, 1.03],
    ['listen', 3.69, 2.02, 0.61, 3, 0.94],
    ['read', -2.92, 1.62, -1.72, 6, 0.97],
  ],
  'hogan-classroom': [
    ['coach', 0.2, -3.0, PI, 5, 0.98],
    ['listen', -0.9, -0.98, 0, 4, 0.8, 0.4],
    ['read', 0.9, 0.62, 0, 7, 0.78, 0.4],
    ['listen', -2.7, 0.62, 0, 4, 0.79, 0.4],
    ['listen', 2.7, -0.98, 0, 7, 0.81, 0.4],
    ['read', -0.9, 2.22, 0, 4, 0.8, 0.4],
  ],
  'elementary-commons': [
    ['paint', -6.5, 1.06, 0, 2, 0.74, 0.476],
    ['paint', -5.7, 1.06, 0, 9, 0.72, 0.476],
    ['paint', -1.6, -0.26, PI, 1, 0.75, 0.476],
    ['paint', 2.1, 4.86, 0, 3, 0.73, 0.476],
    ['talk', 0.3, -1.4, 2.4, 5, 1],
    ['listen', -0.4, -2.1, -0.7, 8, 0.99],
  ],
  'grts-training': [
    ['coach', -1.2, -2.6, PI, 7, 1.02],
    ['listen', -2.853, 0.306, 0.3, 3, 0.95, 0.5],
    ['listen', -0.45, 0.8, 0, 1, 0.93, 0.5],
    ['listen', 0.45, 0.8, 0, 8, 0.96, 0.5],
    ['listen', 2.853, 0.306, -0.3, 0, 0.94, 0.5],
    ['read', 0.45, 3.5, 0, 6, 0.95, 0.5],
  ],
  'grts-welding': [
    ['read', 2.68, 1.32, 0.15, 7, 1],
    ['coach', 4.66, 0.78, 1.78, 8, 0.96],
    ['listen', 4.46, -0.48, 2.84, 3, 1.01],
  ],
};

// Partial curl around a prop, or extended fingers for open-hand gestures.
function digits(side, curled) {
  const m = new Mesher();
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 0.018;
    const a = [0, -0.305, z];
    const b = [-side * 0.004, -0.34 + (i === 3 ? 0.009 : 0), z];
    const c = [-side * (curled ? 0.034 : 0.017), b[1] - (curled ? -0.004 : 0.033), z * 1.16];
    m.beam(a, b, 0.011, 0.0095, [1, 0.956, 0.947], 5);
    m.beam(b, c, 0.01, 0.007, [0.948, 0.862, 0.827], 5);
  }
  return m.build();
}

function folio() {
  const m = new Mesher();
  for (const s of [-1, 1]) {
    const angle = -0.28 * s;
    m.box(0.169, 0.218, 0.008, s * 0.081, 0, -0.026, [0.048, 0.147, 0.213], 0, angle);
    m.box(0.162, 0.209, 0.019, s * 0.078, 0, -0.013, [0.86, 0.789, 0.606], 0, angle);
    for (let j = 0; j < 9; j++) {
      m.box(
        j === 8 ? 0.083 : 0.136,
        0.004,
        0.002,
        s * 0.075,
        0.068 - j * 0.017,
        -0.002,
        [0.32, 0.274, 0.203],
        0,
        angle,
      );
    }
    m.box(0.096, 0.069, 0.002, s * 0.076, 0.032, -0.0315, s > 0 ? [0.78, 0.34, 0.12] : [0.26, 0.56, 0.38], 0, angle);
  }
  return m.build();
}

function basketball() {
  const m = new Mesher();
  m.geometry(new THREE.SphereGeometry(0.118, 20, 16), [0.77, 0.194, 0.041]);
  for (const [x, y] of [
    [0, 0],
    [PI / 2, 0],
    [0, PI / 2],
    [0, PI * 0.25],
  ]) {
    m.geometry(new THREE.TorusGeometry(0.117, 0.0026, 5, 32).rotateX(x).rotateY(y), [0.041, 0.027, 0.022]);
  }
  return m.build();
}

// Shared prop meshes follow the same joints as the hands or the floor.
function brush() {
  const m = new Mesher();
  m.beam([0, -0.11, 0], [0, 0.141, 0], 0.006, 0.003, [0.9, 0.6, 0.32], 6);
  m.beam([0, -0.11, 0], [0, -0.138, 0], 0.006, 0.001, [0.046, 0.32, 0.25], 6);
  return m.build();
}

export function schoolActivities(id) {
  const actors = cast[id];
  if (!actors) throw new RangeError('Unknown school room');
  const group = new THREE.Group(),
    batches = [];
  group.name = 'Room activities';
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const batch = (name, geometry, copies = 1) => {
    const mesh = new THREE.InstancedMesh(geometry, material, copies * actors.length);
    mesh.name = name;
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3 * copies * actors.length).fill(1), 3);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh);
    batches.push(mesh);
    return mesh;
  };
  const body = batch('shirt', torsoGeometry()),
    sleeve = batch('sleeve', upperArmGeometry(), 2);
  const arm = batch('arm', forearmGeometry(), 2),
    thigh = batch('thigh', thighGeometry(), 2);
  const shin = batch('shin', shinGeometry(), 2),
    shoe = batch('shoe', shoeGeometry(), 2);
  const fingers = [-1, 1].map((s) => batch('hand' + s, digits(s, false)));
  const grip = [-1, 1].map((s) => batch('grip' + s, digits(s, true)));
  const portraits = createPortraits(batch, {});
  const needs = (action) => actors.some((a) => a[0] === action);
  const ball = needs('dribble') && batch('basketball', basketball());
  const book = (needs('read') || needs('choir')) && batch('book', folio());
  const stick = (needs('paint') || needs('conduct') || needs('cook')) && batch('brush', brush());
  const root = new THREE.Matrix4(),
    trunk = new THREE.Matrix4(),
    joint = new THREE.Matrix4();
  const elbow = new THREE.Matrix4(),
    hand = new THREE.Matrix4(),
    temp = new THREE.Matrix4();
  const angles = new THREE.Euler();
  function transform(out, parent, x, y, z, rx = 0, ry = 0, rz = 0) {
    temp.makeRotationFromEuler(angles.set(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
    return out.multiplyMatrices(parent, temp);
  }
  function put(mesh, matrix, color = white) {
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.setColorAt(mesh.count++, color);
  }
  // Two equal-length arm segments. Aim the elbow below and slightly
  // outside the shoulder-to-wrist line, then keep the working end planted.
  const shoulder = new THREE.Vector3(),
    wrist = new THREE.Vector3(),
    hinge = new THREE.Vector3();
  const along = new THREE.Vector3(),
    bendAxis = new THREE.Vector3(),
    down = new THREE.Vector3(0, -1, 0);
  const rotation = new THREE.Quaternion();
  function link(matrix, a, b, k) {
    rotation.setFromUnitVectors(down, along.subVectors(b, a).normalize());
    matrix.compose(a, rotation, scale.setScalar(k));
  }
  function reach(mode, s, t, hip, k) {
    const type = mode === 'type',
      paint = mode === 'paint';
    const height = type ? 0.863 + 0.009 * sin(17 * t + s) : paint ? 0.777 : 0.947;
    const adjust = s < 0 ? 0.043 : paint ? 0.138 * k : 0.189;
    const x = type
      ? s * 0.089 + 0.018 * sin(t * 4)
      : s < 0
        ? -0.203
        : paint
          ? 0.052 * sin(4 * t)
          : 0.146 + 0.049 * cos(t * 5);
    const z = type ? -0.527 : s < 0 ? -0.424 : paint ? -0.587 - 0.046 * cos(t * 3) : -0.553 + 0.042 * sin(t * 5);
    wrist.set(x / k, (height + (type ? 0 : adjust) - hip) / k, z / k).applyMatrix4(root);
    placeArm(s, k);
  }
  function placeArm(s, k) {
    shoulder.set(s * 0.212, 0.49, 0).applyMatrix4(trunk);
    const d = Math.min(0.599 * k, along.subVectors(wrist, shoulder).length());
    along.normalize();
    wrist.copy(shoulder).addScaledVector(along, d);
    bendAxis.set(s * 0.43, -1, 0.15).transformDirection(root);
    bendAxis.addScaledVector(along, -bendAxis.dot(along)).normalize();
    hinge
      .copy(shoulder)
      .lerp(wrist, 0.5)
      .addScaledVector(bendAxis, Math.sqrt((UPPER_ARM * k) ** 2 - d * d * 0.25));
    link(joint, shoulder, hinge, k);
    link(elbow, hinge, wrist, k);
    hand.copy(root).setPosition(wrist);
  }
  function draw([mode, x, z, yaw, style, k, seat = 0, y = 0], index, seconds) {
    const { top, trousers, skin, hair, cut, face } = colours[style];
    const t = seconds + index * 2.93 + style * 0.27;
    const breath = sin(t * 1.58),
      nod = sin(t * 4.35);
    const read = mode === 'read' || mode === 'choir',
      talk = mode === 'talk' || mode === 'coach';
    const work = mode === 'paint' || mode === 'type' || mode === 'cook';
    const conduct = mode === 'conduct',
      dribble = mode === 'dribble';
    const phrase = Math.max(0, sin(t * 1.42));
    const beat = sin(seconds * 8.4);
    const hip = seat ? seat + 0.067 * k : HIP_Y * k;
    const bounce = (t / (0.675 + 0.042 * k)) % 1;
    const arc = 4 * bounce * (1 - bounce);
    const follow = Math.max(0, 1 - (1 - arc) * 3.2);
    const dip = work ? -0.25 : read ? -0.104 : dribble ? -0.245 + 0.065 * follow : -0.04;
    const twist = work || read ? 0.02 * breath : 0.092 * sin(t * 1.32);
    root
      .makeRotationY(yaw)
      .scale(scale.setScalar(k))
      .setPosition(x, y + hip, z);
    transform(trunk, root, 0, 0, 0, dip + 0.016 * breath, twist, 0.017 * sin(t));
    put(body, trunk, top);
    const look = work ? -0.37 : dribble ? -0.22 : read ? -0.42 + 0.37 * phrase ** 5 : -0.02 + 0.067 * nod;
    transform(joint, trunk, 0, 0.56, 0, look, 0.14 * sin(t * 1.41) - twist, -0.04 * cos(t));
    portraits.add(joint, skin, hair, cut, face, seconds > 0 ? t : 0, mode === 'choir' || talk);
    for (const s of [-1, 1]) {
      const bend = seat ? PI / 2 - 0.096 : 0.04;
      transform(joint, root, s * HIP_X, 0, 0, bend, 0, s * (seat ? 0.067 : 0.08));
      put(thigh, joint, trousers);
      transform(elbow, joint, 0, -THIGH, 0, -bend);
      put(shin, elbow, trousers);
      transform(hand, elbow, 0, -SHIN, 0, 0, -s * 0.107);
      put(shoe, hand);
      let swing = 0.052 * s * breath,
        flex = 0.29,
        out = 0.119;
      if (read) {
        swing = 0.41 + 0.041 * breath;
        flex = 1.72;
        out = -0.105;
      } else if (conduct) {
        swing = 1.03 + 0.27 * beat;
        flex = 1.27 + 0.43 * cos(seconds * 8.4);
        out = 0.36 + s * 0.165 * cos(seconds * 4.2);
      } else if (talk && s > 0) {
        swing = 0.24 + phrase * (0.43 + 0.19 * nod);
        flex = 1.12 + 0.38 * phrase;
        out = 0.09 + 0.31 * phrase;
      } else if (seat) {
        swing = 0.215;
        flex = 1.19;
        out = 0.049;
      }
      if (dribble && s > 0) {
        wrist.set(0.354, 0.017 + 0.204 * follow, -0.347).applyMatrix4(root);
        placeArm(s, k);
      } else if (work) reach(mode, s, t, hip, k);
      else {
        transform(joint, trunk, s * 0.212, 0.49, 0, swing, 0, s * out);
        transform(elbow, joint, 0, -UPPER_ARM, 0, flex);
        transform(hand, elbow, 0, -0.3, 0, -flex - swing - dip);
      }
      put(sleeve, joint, top);
      put(arm, elbow, skin);
      const grasp = read || (s > 0 && (conduct || mode === 'paint' || mode === 'cook'));
      put((grasp ? grip : fingers)[s > 0 ? 1 : 0], elbow, skin);
      if (s < 0) continue;
      if (read) {
        transform(hand, trunk, 0, 0.361 + 0.018 * breath, -0.386, -0.66);
        put(book, hand);
      }
      if (conduct || mode === 'paint' || mode === 'cook') put(stick, hand);
      if (dribble) {
        // Ballistic bounce with the hand following through near release.
        transform(hand, root, 0.354, 0.119 + 0.866 * arc - HIP_Y, -0.347);
        hand.multiply(temp.makeRotationZ(t * 2.66));
        put(ball, hand);
      }
    }
  }
  const scale = new THREE.Vector3();
  function update(seconds) {
    for (const mesh of batches) mesh.count = 0;
    for (let i = 0; i < actors.length; i++) draw(actors[i], i, seconds);
    for (const mesh of batches)
      if (mesh.count) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor.version === 0) mesh.instanceColor.needsUpdate = true;
      }
  }
  update(0);
  const shadows = actors.map(([, x, z, , , scale, seat, y = 0]) => ({ x, z, scale, seat, y }));
  return { group, update, shadows };
}
