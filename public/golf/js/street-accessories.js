// Close-up details carried by stable crowd identities. Each style costs a
// single instanced draw across the whole crowd and follows a real joint.
import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';
import { wearsWatch } from './npc-habits.js';

const cloth = [0.91, 0.92, 0.96],
  shadow = [0.42, 0.44, 0.49],
  seam = [1.49, 1.41, 1.22];
const palette = [0xb34b36, 0x47648b, 0x3e4648, 0x365043, 0xbd9b69].map((c) => new THREE.Color(c));

function cap() {
  const m = new Mesher();
  const rings = [
    [0.208, 0.108, 0.131, 0.006],
    [0.231, 0.109, 0.132, 0.006],
    [0.283, 0.099, 0.122, 0.004],
    [0.309, 0.082, 0.094, 0.003],
    [0.328, 0.052, 0.061, 0.003],
    [0.337, 0.012, 0.015, 0.003],
  ];
  m.loft(rings, 24, cloth);
  m.loft(
    [
      [0.207, 0.109, 0.132, 0.006],
      [0.213, 0.11, 0.133, 0.006],
    ],
    24,
    shadow,
    null,
    false,
  );
  m.loft(
    [
      [0.334, 0.014, 0.014, 0.003],
      [0.341, 0.012, 0.012, 0.003],
    ],
    10,
    seam,
  );
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * Math.PI) / 3;
    const point = ([y, x, z, offset]) => [Math.sin(a) * x, y, offset - Math.cos(a) * z];
    for (let j = 1; j < rings.length; j++) m.beam(point(rings[j - 1]), point(rings[j]), 0.0011, 0.0011, shadow, 4);
  }
  // Curved bill with a contrasting underside and edge stitching.
  const edge = (i, u, y = 0) => {
    const t = i / 8 - 1;
    return [0.096 * t, 0.238 - 0.013 * t * t - 0.011 * u + y, -0.082 - 0.103 * u + (0.019 * u + 0.038) * t * t];
  };
  for (let i = 0; i < 16; i++) {
    m.quad(edge(i, 0), edge(i + 1, 0), edge(i + 1, 1), edge(i, 1), cloth, [0, 1, 0]);
    m.quad(
      edge(i, 0, -0.005),
      edge(i, 1, -0.005),
      edge(i + 1, 1, -0.005),
      edge(i + 1, 0, -0.005),
      shadow,
      [0, -1, 0],
    );
    m.quad(edge(i, 1), edge(i + 1, 1), edge(i + 1, 1, -0.005), edge(i, 1, -0.005), shadow, [0, 0, -1]);
    m.beam(edge(i, 0.935), edge(i + 1, 0.935), 0.0013, 0.0013, seam, 4);
  }
  for (const i of [0, 16]) {
    m.quad(edge(i, 0), edge(i, 1), edge(i, 1, -0.005), edge(i, 0, -0.005), shadow, [i - 8, 0, 0]);
  }
  m.box(0.059, 0.039, 0.005, 0, 0.259, -0.124, seam, -0.16);
  for (const s of [-1, 1]) m.box(0.024, 0.007, 0.004, s * 0.009, 0.259, -0.128, shadow, 0, 0, s * 0.54);
  return m.build();
}

function watch() {
  const m = new Mesher();
  const black = [0.027, 0.032, 0.037],
    silver = [0.47, 0.49, 0.54];
  m.loft(
    [
      [-0.241, 0.037, 0.042],
      [-0.218, 0.038, 0.043],
    ],
    12,
    black,
    null,
    false,
  );
  m.beam([-0.031, -0.229, 0], [-0.043, -0.229, 0], 0.023, 0.023, silver, 16);
  m.beam([-0.043, -0.229, 0], [-0.045, -0.229, 0], 0.02, 0.02, black, 16);
  for (let i = 0; i < 12; i++) {
    const x = (Math.PI * i) / 6;
    const tick = (r) => [-0.0456, -0.229 + r * Math.cos(x), r * Math.sin(x)];
    m.beam(tick(i % 3 === 0 ? 0.013 : 0.016), tick(0.018), 0.00088, 0.00088, cloth, 4);
  }
  m.beam([-0.046, -0.229, 0], [-0.046, -0.221, 0.007], 0.001, 0.001, cloth, 4);
  m.beam([-0.046, -0.229, 0], [-0.046, -0.234, -0.014], 0.001, 0.001, cloth, 4);
  return m.build();
}

export class StreetAccessories {
  constructor(make, parts) {
    this.cap = parts.cap = make('cap', cap(), 1);
    this.watch = parts.watch = make('watch', watch(), 1);
  }
  begin() {
    this.cap.count = this.watch.count = 0;
  }
  wrist(seed, matrix) {
    if (wearsWatch(seed)) this.watch.setMatrixAt(this.watch.count++, matrix);
  }
  /** A cap on the head joint: `fabric` is an npc-wardrobe.js FABRIC code (trucker, seed-company
   * style patch, camouflage or plain) and `emblem` picks the generic patch artwork (0..2). */
  wear(matrix, color, fabric = 0, emblem = 0) {
    const i = this.cap.count++;
    this.cap.setMatrixAt(i, matrix);
    this.cap.setColorAt(i, color);
    const trim = this.cap.geometry.attributes.aCloth;
    if (trim) trim.array.set([fabric, emblem, 0, 0], 4 * i);
  }
  /** A plain patrol cap in `color` (police officers on foot). */
  uniformCap(matrix, color) {
    this.wear(matrix, color);
  }
  head(seed, cut, matrix) {
    if (cut <= 1 && (seed >>> 11) % 4 === 1) this.wear(matrix, palette[(seed >>> 16) % palette.length]);
  }
}
