import * as THREE from 'three';
import { Mesher, M } from './vehicles-view.js';

// One mesh for a seated golfer, with both hands resting on the steering wheel.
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
  for (const s of [-1, 1]) {
    m.beam([s * 0.155, 1.27, 0.062], [s * 0.205, 1.1, -0.1], 0.066, 0.052, shirt);
    m.beam([s * 0.205, 1.1, -0.1], [s * 0.12, 1.14, -0.41], 0.05, 0.035, skin);
    m.geometry(new THREE.SphereGeometry(0.045, 8, 6), skin, M(s * 0.12, 1.14, -0.4));
    m.beam([s * 0.083, 0.88, 0.07], [s * 0.11, 0.85, -0.3], 0.083, 0.07, trousers);
    m.beam([s * 0.11, 0.85, -0.3], [s * 0.11, 0.54, -0.39], 0.068, 0.05, trousers);
    m.box(0.12, 0.075, 0.21, s * 0.11, 0.525, -0.43, sole);
  }
  const driver = new THREE.Mesh(m.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  driver.name = 'Seated golfer';
  driver.position.x = -0.26;
  return driver;
}
