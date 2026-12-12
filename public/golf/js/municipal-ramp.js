// The street atlas ends west of the airport. A flight-only air-show apron
// extends the scenic terrain. Its hangars and runway are original scenery.
import * as THREE from 'three';
import { rampService } from './municipal-flight.js';
import { Mesher } from './vehicles-view.js';
import { aircraft, disposeAircraft, FLEET } from './airshow-fleet.js';
import { renderModel } from './garage-renderer.js';
import { airfieldLandscape, airfieldMesh } from './airfield-landscape.js';

export const FIELD = { x: 5057, y: 258, z: 3034 };
const grey = [0.32, 0.342, 0.33],
  dark = [0.084, 0.09, 0.099],
  grass = [0.166, 0.24, 0.076],
  white = [0.87, 0.83, 0.724],
  navy = [0.043, 0.093, 0.147],
  safety = [0.96, 0.483, 0.042];
function hangar(m, x, z, w, h, d, open = false) {
  const l = x - w / 2,
    r = x + w / 2,
    front = z + d / 2;
  for (const s of [-1, 1]) {
    m.box(0.26, h, d, x + (s * w) / 2, h / 2, z, grey);
    m.box(w * 0.524, 0.252, d + 1.4, x + s * w * 0.25, h + w * 0.044, z, navy, 0, 0, -s * 0.166);
    m.box(0.35, 1.06, d, x + (s * w) / 2, 0.53, z, navy);
    for (let j = 0; j < d - 2; j += 2) m.box(0.36, h, 0.108, x + (s * w) / 2, h / 2, z - d / 2 + j, white);
  }
  m.box(w, h, 0.32, x, h / 2, z - d / 2, grey);
  m.tri([l, h, front], [r, h, front], [x, h + w * 0.084, front], white, [0, 0, 1]);
  m.tri([l, h, z - d / 2], [r, h, z - d / 2], [x, h + w * 0.084, z - d / 2], grey, [0, 0, 1]);
  m.box(w, 0.39, 0.35, x, h - 0.19, front, navy);
  const doorH = open ? 0.14 * h : h - 0.4;
  m.box(w, doorH, 0.2, x, h - doorH * 0.5 - 0.38, front, white);
  for (let i = l + 0.5; i < r; i += 0.64)
    m.box(0.052, doorH, 0.024, i, h - doorH * 0.5 - 0.38, front + 0.104, grey);
  m.box(w, 0.42, 0.23, x, h - doorH + 0.017, front, navy);
  for (const i of [l, r]) {
    m.box(0.837, h, 0.547, i, h * 0.5, front, white);
    m.beam([i, 0.01, front + 0.604], [i, 1.214, front + 0.604], 0.118, 0.118, safety, 10);
    m.box(0.479, 0.196, 0.441, i, h - 0.743, front + 0.338, navy);
  }
}
// Seven-segment paint built into the concrete mesh, legible from either approach.
function designation(m, side, letters) {
  for (const [i, ch] of [...letters].entries()) {
    const z = (0.5 - i) * 9 * side;
    for (const part of { 2: 'abged', 7: 'abc', 0: 'abcdef', 9: 'abcdfg' }[ch]) {
      const k = 'agd'.indexOf(part);
      if (k >= 0) m.box(1.225, 0.02, 6.86, side * (816 + (k - 1) * 10), 0.02, z, white);
      else
        m.box(
          9.54,
          0.02,
          1.22,
          side * (816 + ('bf'.includes(part) ? -5 : 5)),
          0.02,
          z + side * ('bc'.includes(part) ? -2.826 : 2.826),
          white
        );
    }
  }
}

// An open bay for the family airplane. All positions are local to the air-show set.
export const HOME_BAY = [513, -188];
function familyHangar(m, x, z) {
  const red = [0.43, 0.047, 0.04],
    sand = [0.62, 0.541, 0.4],
    alum = [0.545, 0.579, 0.568];
  hangar(m, x, z, 17, 5.36, 18, true);
  m.box(16.77, 0.254, 0.2, x, 1.34, z - 8.802, navy);
  for (const s of [-1, 1]) {
    for (let j = -7; j < 9; j += 2) {
      m.box(0.142, 5.19, 0.127, x + s * 8.25, 2.6, z + j, alum);
      m.beam([x + s * 8.16, 0.4, z + j], [x + s * 8.16, 4.75, z + j + 1.89], 0.025, 0.025, grey, 5);
    }
    for (let j = 0; j < 4; j++) {
      m.box(2.27, 0.046, 0.261, x + s * 3.83, 4.24, z - 6 + j * 3.81, white);
      m.box(0.953, 1.046, 0.135, x + s * (1.62 + j * 1.24), 2.846, z - 8.744, navy);
      m.box(0.871, 0.977, 0.041, x + s * (1.62 + j * 1.24), 2.846, z - 8.625, [0.462, 0.692, 0.786]);
    }
    m.box(0.074, 0.01, 13, x + s * 6.14, 0.017, z + 3, safety);
    for (const u of [1, 5]) {
      m.box(1.79, 0.127, 0.693, x + s * (2.916 + u), 0.891, z - 7.611, sand);
      for (const v of [-0.711, 0.711]) m.box(0.077, 0.898, 0.42, x + s * (2.916 + u) + v, 0.45, z - 7.61, navy);
    }
    for (let i = 0; i < 3; i++) {
      m.box(0.884, 0.825, 0.513, x + s * 7.287, 0.49, z + 2.371 + i * 0.871, i === 2 ? navy : red);
      for (let n = 0; n < 5; n++)
        m.box(0.021, 0.031, 0.254, x + s * 6.835, 0.22 + n * 0.139, z + 2.371 + i * 0.871, alum);
    }
  }
  for (let i = -7; i <= 7; i += 2) m.box(0.12, 4.91, 0.17, x + i, 2.47, z - 8.726, alum);
  for (let i = 0; i < 4; i++) {
    m.box(16.63, 0.127, 0.122, x, 4.633, z - 6 + i * 3.81, grey);
    const v = z - 6 + i * 3.81;
    m.box(16.66, 0.087, 0.098, x, 5.21, v, alum);
    for (let j = 0; j < 14; j++) {
      const u = x - 8 + j * 1.13;
      m.beam([u, 4.671, v], [u + 0.565, 5.21, v], 0.033, 0.033, alum);
      m.beam([u + 1.13, 4.671, v], [u + 0.565, 5.21, v], 0.033, 0.033, alum);
    }
  }
  for (const s of [-1, 1]) {
    const a = x + s * 7.078,
      b = z + 7.7;
    m.box(0.48, 0.051, 0.48, a, 0.036, b, navy);
    m.beam([a, 0.046, b], [a, 0.731, b], 0.224, 0.034, safety, 10);
    m.beam([a, 0.346, b], [a, 0.477, b], 0.149, 0.11, white, 10);
  }
  m.box(16.62, 0.022, 17.65, x, 0.002, z, [0.192, 0.195, 0.188]);
}

function runwayLights() {
  const m = new Mesher();
  for (const s of [-1, 1]) {
    for (let j = -880; j < 890; j += 28) m.box(0.474, 0.231, 0.342, j, 0.321, s * 21.5, white);
    for (let j = -18; j <= 18; j += 3) m.box(0.326, 0.196, 0.422, s * 902, 0.122, j, [0.19, 0.956, 0.627]);
    for (let j = -641; j < 655; j += 22) m.box(0.213, 0.161, 0.304, j, 0.123, -32, [0.09, 0.438, 0.991]);
  }
  const points = new THREE.Mesh(m.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
  points.name = 'Apron edge lights';
  return points;
}

function ground(m, compact) {
  const w = compact ? 113 : 656;
  m.box(2 * w, 0.24, compact ? 220 : 214, 0, -0.121, -127, grey);
  for (let i = -w; i < w; i += 9) m.box(0.034, 0.009, 211, i, 0.004, -127, dark);
  for (let i = -226; i < -19; i += 9) m.box(w * 2, 0.01, 0.032, 0, 0.004, i, dark);
  m.box(w * 1.98, 0.017, 0.252, 0, 0.014, -49, safety);
  for (let x = -w + 10; x < w; x += 39) {
    m.box(0.19, 0.015, 53, x, 0.013, -76, safety);
    m.box(12, 0.015, 0.181, x, 0.013, -102, safety);
  }
  if (compact) return;
  airfieldLandscape(m);
  m.box(1810, 0.205, 42, 0, -0.103, 0, dark);
  for (let x = -778; x <= 781; x += 40) m.box(19, 0.018, 0.642, x, 0.015, 0, white);
  for (const s of [-1, 1]) {
    m.box(1807, 0.021, 0.448, 0, 0.016, s * 19.5, white);
    for (let j = 0; j < 6; j++) m.box(36, 0.018, 1.52, s * 866, 0.018, 3 + j * 2.716, white);
    for (let j = 0; j < 6; j++) m.box(36, 0.018, 1.52, s * 866, 0.018, -3 - j * 2.716, white);
    for (let i = -880; i < 890; i += 28) m.box(0.47, 0.268, 0.359, i, 0.119, s * 21.5, white);
    for (const x of [477, 670]) m.box(34, 0.02, 4, x, 0.014, s * 10, white);
  }
  designation(m, 1, '27');
  designation(m, -1, '09');
  familyHangar(m, ...HOME_BAY);
  for (let x = -551; x <= 570; x += 76) {
    if (x === 513) continue;
    const height = x % 3 ? 10.3 : 14;
    hangar(m, x, -194, 62, height, 57, x === -19);
    for (const side of [-1, 1]) {
      m.box(29.93, 1.12, 0.11, x + side * 15, height * 0.68, -165.261, navy);
      for (let i = 0; i < 16; i++)
        m.box(1.26, 0.884, 0.163, x + side * (1.22 + i * 1.851), height * 0.68, -165.17, grey);
    }
  }
  for (const x of [-608, 608]) {
    m.box(41, 0.116, 56, x, -0.06, -38, dark);
    m.box(0.31, 0.018, 53, x, 0.019, -33, safety);
  }
  for (let i = 0; i < 28; i++) {
    const sign = i % 2 ? 1 : -1,
      a = sign * (2.642 + Math.sin(i * 7) * 0.236 + (i % 5) * 0.29);
    const x = 558 + Math.sin(i * 9.149) * 146;
    m.box(46 + i * 2, 0.009, 0.136 + (i % 3) * 0.082, x, 0.015, a, [0.061, 0.067, 0.068]);
  }
  // Low office, segmented windsock and rotating-beacon tower beside the apron.
  m.box(27, 4.8, 13, 626, 2.41, -166, white);
  m.box(28, 0.48, 14, 626, 5, -166, navy);
  for (let j = 0; j < 9; j++) m.box(1.85, 1.71, 0.18, 615 + 2.72 * j, 2.49, -159.5, navy);
  m.beam([585, 0, -78], [585, 12.2, -78], 0.084, 0.048, white);
  for (let j = 0; j < 5; j++)
    m.beam(
      [585 + j, 12 - 0.18 * j, -78],
      [586 + j, 11.82 - 0.18 * j, -78],
      0.697 - j * 0.088,
      0.609 - j * 0.088,
      j % 2 ? white : safety,
      12
    );
  for (const s of [-1, 1])
    for (const f of [-1, 1]) m.beam([603 + s * 3, 0.04, -178 + f * 3], [603 + s, 20, -178 + f], 0.16, 0.085, grey);
  m.box(4, 0.56, 4, 603, 20, -178, navy);
  m.box(1.25, 0.94, 1.25, 603, 20.78, -178, white);
}
export function shadow(model) {
  const mesh = new THREE.Mesh(
    model.body.geometry,
    new THREE.MeshBasicMaterial({
      color: 0x505861,
      side: THREE.DoubleSide,
    })
  );
  mesh.matrixAutoUpdate = false;
  return mesh;
}
export function project(shade, model, level) {
  model.root.updateMatrix();
  shade.matrix.set(1, 0.61, 0, 0, 0, 0, 0, level + 0.031, 0, 0.77, 1, 0, 0, 0, 0, 1).multiply(model.root.matrix);
  shade.matrixWorldNeedsUpdate = true;
}
export function municipalField(chosen) {
  const group = new THREE.Group(),
    m = new Mesher();
  ground(m, false);
  group.add(airfieldMesh(m), runwayLights());
  group.position.set(FIELD.x, FIELD.y, FIELD.z);
  for (const [i, spec] of FLEET.entries()) {
    if (spec === chosen) continue;
    const plane = aircraft(spec, true),
      shade = shadow(plane);
    plane.root.rotation.y = -Math.PI * 0.88;
    plane.root.position.set(555 - 85 * i, 0, -103);
    if (spec.id === 'sky') {
      plane.root.position.set(HOME_BAY[0], 0.015, HOME_BAY[1] + 3);
      plane.root.rotation.y = Math.PI;
    }
    if (spec.id === 'jumbo') {
      const services = new Mesher();
      rampService(services);
      plane.root.add(new THREE.Mesh(services.build(), plane.body.material));
    }
    project(shade, plane, 0);
    group.add(plane.root, shade);
  }
  return group;
}

export function previewAircraft(canvas, index, spec) {
  const scene = new THREE.Scene(),
    plane = aircraft(spec, true);
  scene.background = new THREE.Color(0xacd3ee);
  scene.fog = new THREE.FogExp2(0xd8e6f1, 0.0028);
  const sun = new THREE.DirectionalLight(0xfff0d9, 2.26);
  sun.position.set(-3, 5, -4);
  const m = new Mesher(),
    size = spec.span;
  ground(m, true);
  const side = index === 0 || index === 1 ? -1 : 1;
  if (index === 4) familyHangar(m, 0, -100);
  else if (spec.id === 'jumbo' && index === 0) {
    const services = new Mesher();
    rampService(services);
    plane.root.add(new THREE.Mesh(services.build(), plane.body.material));
  }
  if (index !== 4)
    for (const i of [-1, 0, 1])
      hangar(
        m,
        i * (size * 1.22 + 8),
        -100 - side * size * 1.683,
        size * 1.204,
        size * 0.32 + 1.86,
        size * 0.95,
        i === 0
      );
  m.box(2200, 0.1, 2200, 0, -0.277, -100, grass);
  const shade = shadow(plane);
  plane.root.position.z = -100;
  if (index === 4) {
    plane.root.rotation.y = -Math.PI + 0.282;
    plane.root.position.set(0, 0.015, -97.65);
    sun.position.set(-1.4, 3.6, 6.21);
  }
  project(shade, plane, 0);
  scene.add(
    plane.root,
    shade,
    new THREE.Mesh(m.build(), new THREE.MeshLambertMaterial({ vertexColors: true })),
    sun,
    new THREE.HemisphereLight(0xe4f1ff, 0xddc59d, 1.75)
  );
  const camera = new THREE.PerspectiveCamera(23, canvas.width / canvas.height, 0.1, 1800);
  const b = plane.body.geometry.boundingBox;
  const centre = new THREE.Vector3(0, b.max.y * 0.478, (b.max.z + b.min.z) / 2 - 100);
  const dir = [
    [-0.81, 0.235, -0.86],
    [-1, 0.09, 0],
    [-0.373, 1.39, 0.62],
    [0.788, 0.133, 0.74],
    [0, 0, 1],
  ][index];
  // Fit all vertices to the preview at the requested angle, including the wing tips.
  camera.position.copy(centre);
  camera.lookAt(centre.clone().sub(new THREE.Vector3(...dir)));
  const inv = camera.quaternion.clone().invert(),
    p = new THREE.Vector3(),
    pos = plane.body.geometry.attributes.position;
  const slope = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  let range = 0;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).add(plane.root.position).sub(centre).applyQuaternion(inv);
    range = Math.max(range, p.z + (Math.max(Math.abs(p.y), Math.abs(p.x) / camera.aspect) * 1.125) / slope);
  }
  camera.position.addScaledVector(new THREE.Vector3(...dir).normalize(), range);
  if (index === 4) {
    camera.position.set(2.18, 1.672, -82.359);
    camera.lookAt(0, 1.899, -98);
  }
  const cancel = renderModel(canvas, scene, camera);
  return () => {
    cancel();
    disposeAircraft(scene);
  };
}
