// Near people only. All sizes below are millimetres from the animation's
// neck pivot, looking down -Z. These meshes share the crowd material and
// work without a shader hook, image atlas or per-avatar geometry upload.
import * as THREE from 'three';
import { CELLS, Cards, HAIR_STYLES, SHELL_SCALE, STYLE_SHELL, hairCardGeometry } from './npc-hair.js';

const TAU = Math.PI * 2;
const { sin, cos, max, min, abs, exp, sqrt, pow } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => THREE.MathUtils.smoothstep(t, 0, 1);
const bell = (x) => exp(-x * x);
const tone = (s, r = 1, g = 1, b = 1) => [s * r, s * g, s * b];
const scale = (c, s) => c.map((v) => v * s);

// Share vertices along each patch, including the seam of a closed loop.
// The crease where separate patches meet (lip, lash, hair) stays sharp.
class Surface {
  positions = [];
  colours = [];
  indices = [];

  add(x, y, z, c) {
    this.colours.push(...c);
    return this.positions.push(0.001 * x, 0.001 * y, 0.001 * z) / 3 - 1;
  }

  grid(cols, rows, point, reverse = false, closed = false) {
    const stride = closed ? cols : cols + 1;
    const start = this.positions.length / 3;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < stride; i++) point(i / cols, j / rows, i, j);
    }
    for (let j = 0; j < rows; j++) {
      const row = start + stride * j;
      for (let i = 0; i < cols; i++) {
        const a = row + i,
          b = row + ((i + 1) % stride);
        if (reverse) this.indices.push(a, b, b + stride, a, b + stride, a + stride);
        else this.indices.push(a, a + stride, b + stride, a, b + stride, b);
      }
    }
  }

  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return geometry;
  }
}

// Horizontal cross sections: elevation, half width, facial plane,
// occiput, nose bridge relief and its transverse falloff. The closely
// spaced rows at the nostrils and orbits keep their silhouettes in profile.
const skullRows = [
  [73, 19, -85, -53],
  [77, 31, -96, -36],
  [85, 43, -102, -9],
  [95, 53, -102, 18],
  [105, 61, -100, 39],
  [115, 66, -104, 57],
  [123, 69, -105, 68],
  [134, 72, -103, 79],
  [143, 75, -100, 87, 6, 6],
  [148, 76, -99, 91, 16.2, 8.6],
  [154, 78, -99, 95, 23, 11],
  [160, 79, -98, 98, 22.7, 10],
  [172, 81, -97, 100, 14, 9],
  [181, 81, -96, 102, 11, 8],
  [190, 81, -96, 103, 9, 8],
  [199, 82, -100, 105, 5, 9],
  [206, 82, -102, 106, 2, 10],
  [221, 83, -100, 105],
  [240, 82, -96, 101],
  [257, 77, -90, 94],
  [273, 67, -76, 82],
  [287, 51, -56, 63],
  [297, 32, -35, 42],
  [302, 10, -10, 16],
];
const widthSteps = [0, 0.064, 0.129, 0.205, 0.302, 0.396, 0.496, 0.602, 0.716, 0.821, 0.912, 0.976, 1];
// The face is sampled twice as finely as the measured rows and widths (midpoints, below the
// hairline), so the orbits, nostrils, lips and jaw angle keep their shape at arm's length.
const between = (a, b) => [0, 1, 2, 3, 4, 5].slice(0, Math.max(a.length, b.length))
  .map((k) => ((a[k] ?? (k === 5 ? 1 : 0)) + (b[k] ?? (k === 5 ? 1 : 0))) / 2);
const skull = skullRows.flatMap((row, i) => (i < skullRows.length - 1 && row[0] < 222 ? [row, between(row, skullRows[i + 1])] : [row]));
const widths = widthSteps.flatMap((w, i) => (i < widthSteps.length - 1 ? [w, (w + widthSteps[i + 1]) / 2] : [w]));
const rim = widths.length - 1;
const faces = [
  // width, jaw, chin, alar width, nose length, eye spacing, eye size,
  // brow thickness, lip width, fullness and upward tilt at the corners
  [1, 1, 1, 1, 1, 32.1, 1, 1, 24.9, 1, 0.9],
  [0.97, 0.9, 0.91, 0.88, 0.88, 31.5, 1.06, 0.8, 25.3, 1.24, 1.9],
  [1.04, 1.08, 1.03, 1.13, 1.05, 33.3, 0.94, 1.25, 26.7, 0.89, 0.35],
  [1.018, 0.94, 0.96, 1.21, 0.79, 33.8, 1.04, 1.04, 27.1, 1.31, 1.4],
];

function buildSkin(m, variant) {
  const [width, jaw, chin, alar, projection, spacing, size, brow, lip, full, smile] = faces[variant];
  // The jaw lifts into the hinge. The cheek and brow ridges catch light,
  // while the tear trough is set behind the lower lid.
  const sample = (row, u) => {
    const [y, w, z, , nose = 0, spread = 1] = row;
    const f = sqrt(max(0, 1 - u * u));
    const x = u * w * width * mix(jaw, 1, smooth((y - 91) / 72)) * mix(chin, 1, smooth((y - 76) / 23));
    const a = abs(x);
    const orbit = bell((a - spacing) / 19) * bell((y - 185) / 11);
    const cheek = bell((a - 42) / 28) * bell((y - 164) / 14);
    const ala = bell((a - 12.5 * alar) / 5.32) * bell((y - 151) / 5.83);
    const upper = bell((a - 34) / 25) * bell((y - 205) / 7.3);
    const philtrum = bell((a - 4.6) / 2.4) * bell((y - 134) / 8);
    const temple = min(3, row[3] - 10);
    const edge = temple + (z - temple) * pow(f, mix(0.666, 1.1, smooth((y - 223) / 68)));
    const depth =
      edge -
      nose * projection * bell(a / (spread * alar)) -
      11.7 * ala -
      2.84 * cheek +
      3.62 * orbit -
      2.19 * upper -
      1.4 * philtrum +
      2.7 * bell((a - 23) / 4) * bell((y - 131) / 14);
    const lift = max(0, 109 - y) * (0.25 + 0.44 * smooth((y - 83) / 23)) * pow(u, 3.15);
    const fold = bell((a - 15.5 - 0.52 * (147 - y)) / 4.1) * bell((y - 135) / 12);
    const base =
      0.993 -
      0.104 * orbit -
      0.092 * bell((y - 146) / 5) * bell(a / 18) -
      0.08 * fold -
      0.076 * bell((a - 10) / 5.4) * bell((y - 171) / 17) +
      0.051 * bell(a / 6) * bell((y - 163) / 12) -
      0.076 * bell((y - 105) / 5) * bell(a / 23) -
      0.18 * smooth((93 - y) / 15) -
      0.14 * smooth((y - 220) / 30);
    return [
      x,
      y + lift,
      depth,
      tone(base, 1 + 0.084 * cheek, 0.98 - 0.074 * cheek - 0.063 * orbit, 0.962 - 0.082 * cheek - 0.072 * orbit),
    ];
  };
  const frontRows = skull.map((row) => widths.map((u) => sample(row, u)));
  m.grid(
    2 * rim + 12,
    skull.length - 1,
    (_, v, i, j) => {
      if (i <= 2 * rim) {
        const [x, y, z, c] = frontRows[j][abs(i - rim)];
        m.add(i < rim ? -x : x, y, z, c);
      } else {
        const [x, y, z] = frontRows[j][rim],
          a = ((i - 2 * rim) * Math.PI) / 12;
        m.add(
          x * cos(a),
          y + max(0, 127 - y) * sin(a) * 0.87,
          z + (skull[j][3] - z) * sin(a),
          tone(j < 8 ? 0.74 : 0.89, 1, 0.945, 0.92),
        );
      }
    },
    false,
    true,
  );
  // Close the underside of the chin for low camera angles. A separate
  // fan keeps the downward normal from flattening the jaw silhouette.
  const jawCount = 2 * rim + 12;
  const middle = m.add(0, 78, -65, tone(0.61, 1, 0.92, 0.88));
  for (let i = 0; i < jawCount; i++) {
    m.add(
      m.positions[3 * i] * 1000,
      m.positions[3 * i + 1] * 1000,
      m.positions[3 * i + 2] * 1000,
      tone(0.72, 1, 0.92, 0.88),
    );
    m.indices.push(middle, middle + 1 + i, middle + 1 + ((i + 1) % jawCount));
  }
  // Neck taper into the back of the jaw. Narrow, slightly shaded under
  // the chin with a warmer highlight along each sternomastoid.
  const neck = [
    [-27, 61, 54, 14],
    [15, 54, 48, 15],
    [53, 45, 47, 13],
    [84, 44, 47, 10],
    [121, 51, 52, 12],
    [150, 53, 51, 12],
  ];
  m.grid(
    12,
    neck.length - 1,
    (u, v, _, j) => {
      const a = TAU * u,
        [y, rx, rz, z] = neck[j];
      m.add(rx * sin(a), y, z - rz * cos(a), tone(0.8 - 0.3 * v + 0.06 * cos(6 * a), 1, 0.92, 0.84));
    },
    false,
    true,
  );

  // Match feature patches to the sampled surface, not an ideal ellipsoid.
  const faceZ = (x, y) => {
    x = abs(x);
    let j = 1;
    while (j < skull.length - 1 && skull[j][0] < y) j++;
    const depth = (row) => {
      let i = 1;
      while (i < rim && row[i][0] < x) i++;
      const [a, , b] = row[i - 1],
        [c, , d] = row[i];
      return mix(b, d, (x - a) / (c - a));
    };
    return mix(depth(frontRows[j - 1]), depth(frontRows[j]), (y - skull[j - 1][0]) / (skull[j][0] - skull[j - 1][0]));
  };
  // Upper vermilion ridge, cupid's bow, mouth line and reflected lower lip.
  const bands = [
    [1, 0.35, [0.96, 0.8, 0.71]],
    [0.73, 2.34, [0.795, 0.386, 0.376]],
    [0.16, 3.42, [0.643, 0.279, 0.284]],
    [0.035, 3.21, [0.38, 0.137, 0.124]],
    [-0.085, 3.35, [0.31, 0.092, 0.081]],
    [-0.27, 4.17, [0.874, 0.428, 0.428]],
    [-0.64, 3.59, [1.07, 0.59, 0.55]],
    [-1, 0.26, [0.86, 0.584, 0.518]],
  ];
  m.grid(
    14,
    bands.length - 1,
    (u, v, _, j) => {
      const s = 2 * u - 1,
        a = abs(s),
        shape = max(0.056, 1 - pow(a, 1.62));
      const [h, out, c] = bands[j];
      const x = s * lip;
      const y =
        119.7 +
        smile * a * a -
        0.61 * bell((a - 0.46) / 0.28) +
        h * full * shape * (h > 0 ? 6.25 + 1.99 * bell((a - 0.295) / 0.198) : 7.48);
      m.add(x, y, faceZ(x, y) - 0.45 - out * shape, scale(c, 1 - 0.36 * pow(a, 5)));
    },
    true,
  );

  for (const side of [-1, 1]) {
    // Alar crease turns down at the tip, with a dark crescent at the base.
    m.grid(
      6,
      2,
      (u, v) => {
        const x = side * (5.62 + 7.48 * u) * alar,
          y = 147.26 + 1.96 * u + 1.82 * sin(Math.PI * u) - v * (0.15 + 2.15 * sin(Math.PI * u));
        m.add(x, y, faceZ(x, y) - 1.21, [0.252, 0.137, 0.106]);
      },
      side > 0,
    );
    // Brow rises above the recessed eye socket and thins at the temple.
    m.grid(
      10,
      2,
      (u, v) => {
        const x = side * (spacing - 18.8 + u * 41.2),
          y =
            201.04 +
            4.6 * sin(2.93 * u) -
            1.95 * pow(u, 4) +
            (v - 0.37) * brow * (4.64 + 0.68 * sin(TAU * u) - 4.41 * pow(u, 3.4));
        m.add(
          x,
          y,
          faceZ(x, y) - 1.04 - 0.75 * sin(v * Math.PI),
          tone(0.148 + 0.105 * v + 0.28 * pow(u, 4) + 0.065 * bell(u / 0.14), 1, 0.75, 0.66),
        );
      },
      side < 0,
    );
    // Lids are folded into the socket. The globe and lashes are drawn
    // separately so they can close without moving the brows or cheeks.
    for (const upper of [false, true]) {
      m.grid(
        10,
        3,
        (u, v) => {
          const t = u * 2 - 1,
            taper = max(0.025, 1 - t * t);
          const edge = eyeRadius(t, upper) * size;
          const x = side * (spacing + t * (15.74 * size + v * 3.26));
          const y =
            184.45 + 1.14 * t + edge + (upper ? 1 : -1) * v * (upper ? 1.27 + 5.06 * taper : 0.94 + 3.28 * taper);
          const z = faceZ(x, y) - mix(1.42 + 2.8 * taper, 0.082, v) - (upper ? 0.91 : 0.17) * sin(v * Math.PI) * taper;
          const s = upper ? [0.7, 0.93, 0.68, 0.91] : [0.8, 1.04, 1.02, 1.07];
          m.add(x, y, z, tone(s[Math.round(v * 3)], 1, 0.89, 0.84));
        },
        side < 0 !== !upper,
      );
    }
    // Helix, projecting rim, concha and lobe. Concentric contours open
    // outward and slightly toward the viewer.
    const rings = [
      [1, -7, 0.73],
      [0.87, 3, 0.99],
      [0.68, 1.5, 0.74],
      [0.58, -1, 0.55],
      [0.42, 1, 0.85],
      [0.29, -3, 0.42],
      [0.02, -3, 0.46],
    ];
    m.grid(
      11,
      rings.length - 1,
      (u, v, i, j) => {
        const a = TAU * u,
          [r, h, s] = rings[j],
          sy = sin(a),
          cx = cos(a);
        const w = r * (12 + 2 * sy);
        const x = side * (80 * width + 5.9 + h + w * cx * 0.65 + sy * r * 3);
        m.add(x, 166 + 26 * r * sy, 2 + w * cx * 0.84 - h * 0.52 + 4 * sy * r, tone(s, 1, 0.77, 0.694));
      },
      side < 0,
      true,
    );
  }
  return { faceZ, frontRows };
}

function eyeRadius(t, upper) {
  const curve = pow(max(0.002, 1 - t * t), 0.82);
  return curve * (upper ? 5.21 - 0.84 * t : -4.06 - 0.35 * t);
}

// The original eye colour of each structure (linear), as an iris tint for people without genes.
const LEGACY_IRIS = [
  [0.294, 0.158, 0.056],
  [0.21, 0.386, 0.356],
  [0.156, 0.072, 0.028],
  [0.438, 0.248, 0.092],
].map((c) => new THREE.Color(...c));

function buildEyes(m, variant, faceZ, iris = m) {
  const [, , , , , spacing, size] = faces[variant];
  for (const side of [-1, 1]) {
    const eye = (t, y, offset, c, target = m) => {
      const x = side * (spacing + 15.78 * size * t);
      const d = (y - 184.45 - 1.14 * t) / size;
      const depth = faceZ(x, y) - 1.68 - (1 - t * t) * (6.33 - 0.075 * d * d);
      target.add(x, y, depth - offset, c);
    };
    m.grid(
      12,
      4,
      (u, v) => {
        const t = 2 * u - 1,
          y = 184.45 + 1.14 * t + size * mix(eyeRadius(t, false), eyeRadius(t, true), v);
        const s = 0.782 - 0.357 * pow(v, 3) - 0.402 * t * t;
        eye(t, y, 0, tone(s, 1, 0.964, 0.908));
      },
      side < 0,
    );
    // Limbal ring, radial iris and pupil clipped above and below to the
    // palpebral opening. The same glint direction is used in both eyes.
    iris.grid(
      12,
      3,
      (u, v, i, j) => {
        const angle = TAU * u,
          r = [0.07, 2.79, 5.08, 5.94][j],
          t = (r * cos(angle)) / (15.78 * size);
        const y = min(
          184.39 + 1.14 * t + size * eyeRadius(t, true),
          max(184.5 + 1.14 * t + size * eyeRadius(t, false), 184.96 + r * sin(angle)),
        );
        // The iris is a neutral radial pattern tinted per person (instance colour); the pupil and
        // limbal ring stay dark under any tint.
        const c =
          j === 0 || j === 1
            ? [0.006, 0.005, 0.004]
            : j === 3
              ? [0.05, 0.05, 0.05]
              : tone(0.5 * (1 - 0.54 * sin(angle) + 0.17 * cos(5 * angle) + 0.12 * sin(13 * angle)));
        eye(t, y, 0.94 + 0.52 * (1 - v), c, iris);
      },
      side > 0,
      true,
    );
    for (const upper of [true, false]) {
      m.grid(
        12,
        1,
        (u, v) => {
          const t = 2 * u - 1,
            y = 184.45 + 1.14 * t + eyeRadius(t, upper) * size;
          eye(
            t,
            y + (upper ? 1 : -1) * (v - 0.22) * (upper ? 1.13 : 0.47),
            1.35,
            upper ? [0.038, 0.021, 0.016] : [0.29, 0.143, 0.102],
          );
        },
        side < 0 !== !upper,
      );
    }
    // The wet highlight on the cornea, white whatever the eye colour.
    const glint = (x, y) => eye((side * 1.71 + x) / (15.78 * size), 186.71 + y, 2.18, [1.68, 1.71, 1.75], m);
    m.grid(2, 1, (u, v) => glint(1.89 * (u - 0.5), 1.7 * (v - 0.5)), side < 0);
  }
}

// The skull's horizontal sampling is densest at the eyes, nose and chin.
// Smooth the lighting normals on the broad cheeks and temples independently
// of the anatomical vertices. Otherwise strong overhead sun picks out each
// change of slope as a hard stripe. Preserve the edge of the nose and lips.
function softenPlanes(head) {
  const stride = 2 * rim + 12;
  const { normal, position } = head.attributes;
  const src = new Float32Array(skull.length * stride * 3);
  const v = new THREE.Vector3(),
    p = new THREE.Vector3();
  for (let pass = 0; pass < 3; pass++) {
    src.set(normal.array.subarray(0, src.length));
    for (let y = 1; y < skull.length - 1; y++) {
      for (let j = 0; j < stride; j++) {
        const i = y * stride + j;
        const strength = 0.12 + 0.88 * smooth((abs(position.getX(i)) - 0.009) / 0.017);
        v.fromArray(src, i * 3).multiplyScalar(1.09);
        for (const dy of [-1, 1]) {
          v.addScaledVector(p.fromArray(src, (i + dy * stride) * 3), strength);
          v.addScaledVector(p.fromArray(src, (y * stride + ((j + stride + dy) % stride)) * 3), 0.48 * strength);
        }
        v.normalize();
        normal.setXYZ(i, v.x, v.y, v.z);
      }
    }
  }
}

/** Shared relative skin colours, with separately lit untinted eyes. */
export function portraitGeometry(variant = 0, iris) {
  const skin = new Surface(),
    eyes = new Surface();
  const { faceZ, frontRows } = buildSkin(skin, variant);
  buildEyes(eyes, variant, faceZ, iris);
  const head = skin.build();
  softenPlanes(head);
  return { skin: head, eyes: eyes.build(), beard: buildBeard(faceZ, frontRows, variant), brows: buildBrows(faceZ, variant) };
}

// Eyebrow hairs and upper lashes as small strand cards (npc-hair.js atlas), tinted with the hair.
// Brow hairs rise from the inner end and lie outward along the arch; lashes curl forward and up.
function buildBrows(faceZ, variant) {
  const [, , , , , spacing, size, brow] = faces[variant];
  const cards = new Cards();
  const forward = [0, 0.3, -0.954];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const u = (i + 0.5) / 9;
      const x = side * (spacing - 18.8 + u * 41.2);
      const y = 201.04 + 4.6 * sin(2.93 * u) - 1.95 * pow(u, 4) - 1.6 * brow;
      const dx = side * mix(0.25, 1, smooth(u / 0.45)), dy = mix(1, 0.2, smooth(u / 0.5)) - 0.35 * u * u;
      const len = (8.5 - 3 * u) * brow, l = Math.hypot(dx, dy);
      const path = [0, 0.5, 1].map((t) => {
        const px = x + (dx / l) * len * t, py = y + (dy / l) * len * t;
        return [px, py, faceZ(px, py) - 0.9 - 0.4 * t];
      });
      cards.strip(path, [forward, forward, forward], 7 + 2 * (1 - u), CELLS.SHORT, 0.78 + 0.08 * ((i * 7) % 3));
    }
    for (let i = 0; i < 6; i++) {
      const t = -0.85 + (1.7 * (i + 0.5)) / 6;
      const taper = max(0.025, 1 - t * t);
      const x = side * (spacing + t * 15.74 * size);
      const y = 184.45 + 1.14 * t + eyeRadius(t, true) * size + 0.2;
      const z = faceZ(x, y) - 1.42 - 2.8 * taper - 0.3;
      const reach = 3.4 + 1.6 * taper;
      const path = [[x, y, z], [x + side * 0.4 * t, y + 0.9, z - reach * 0.55], [x + side * 0.9 * t, y + 2.4, z - reach]];
      cards.strip(path, [forward, forward, forward], 15.74 * size * 1.8 / 6 + 1.2, CELLS.STRAIGHT, 0.32);
    }
  }
  return cards.build();
}

export function portraitHairGeometry(cut = 0) {
  const m = new Surface();
  buildHair(m, cut);
  return m.build();
}

// A narrow oral cavity follows the existing lip line. The opening varies in
// width and height with the speaker's emphasis, exposing the edge of the
// teeth above the shadowed tongue. Closed mouths cost no instances.
function buildSpeech() {
  const mouth = new Surface();
  const bands = [
    [1, [.13,.037,.027]], [.88,[.63,.51,.435]], [.42,[.57,.51,.41]],
    [.36,[.034,.009,.008]], [-.34,[.069,.018,.015]], [-.71,[.226,.058,.049]], [-1,[.111,.028,.026]],
  ];
  mouth.grid(14, bands.length-1, (u,v,i,j) => {
    const a = 2*u-1, taper = pow(max(.001,1-a*a), .78);
    const [height, color] = bands[j];
    mouth.add(19*a, 4.96*height*taper, 3.71*a*a, scale(color,1-.81*pow(a,4)));
  }, true);
  return mouth.build();
}

const white = new THREE.Color(0xffffff);

/** Install before People takes its flat list of meshes. All buffers and
 * materials remain owned by the normal crowd update/disposal paths. With `makeCards` (a maker
 * using the alpha-tested strand material), hair, brows and lashes are drawn as strand cards. */
export function createPortraits(make, parts, makeCards = null) {
  const batches = [];
  const batch = (name, g, maker = make, prefix = 'portrait-') => {
    const key = prefix + name;
    const mesh = (parts[key] = maker(key, g, 1));
    batches.push(mesh);
    return mesh;
  };
  const heads = faces.map((_, i) => {
    const pupils = new Surface();
    const { skin, eyes, beard, brows } = portraitGeometry(i, pupils);
    return { skin: batch('skin-' + i, skin), eyes: batch('eyes-' + i, eyes),
      iris: batch('iris-' + i, pupils.build()), beard: batch('beard-' + i, beard),
      brows: makeCards ? batch('brows-' + i, brows, makeCards) : (brows.dispose(), null) };
  });
  const speech = batch('speech', buildSpeech());
  const glasses = batch('glasses', buildGlasses());
  const cuts = [0, 1, 2, 3].map((i) => batch('hair-' + i, portraitHairGeometry(i)));
  const cards = makeCards ? HAIR_STYLES.map((name, i) => batch('cards-' + name, hairCardGeometry(i), makeCards, 'hair-')) : null;
  const local = new THREE.Matrix4(),
    blink = new THREE.Matrix4(),
    shrink = new THREE.Matrix4(),
    tint = new THREE.Color();
  // Per-person face shape (npc-face.js morph), written to every head batch a person is drawn in.
  const ZERO = [0, 0, 0, 0];
  let morph = ZERO;
  const put = (mesh, matrix, c) => {
    const i = mesh.count++;
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, c);
    mesh.geometry.attributes.aBody?.array.set(morph, 4 * i);
    return i;
  };
  const trim = (mesh, i, a, b, c, d) => mesh.geometry.attributes.aCloth?.array.set([a, b, c, d], 4 * i);
  return {
    begin() {
      for (const mesh of batches) mesh.count = 0;
    },
    /** `traits` (optional, a civilian's npc-wardrobe.js physique plus `genes` from npc-face.js)
     * picks the face structure, shape, eye colour, hair style, beard and glasses, and gives the skin
     * its flush, freckles, stubble and age lines. `capped`: a cap is worn over the hair. */
    add(matrix, skin, hair, cut, seed = 0, seconds = 0, speaking = false, attention = 0, traits = null, capped = false) {
      const index = seed >>> 0,
        variant = (traits ? traits.face : index) % heads.length,
        head = heads[variant],
        genes = traits?.genes;
      morph = genes ? genes.morph : ZERO;
      const skinAt = put(head.skin, matrix, skin);
      trim(head.skin, skinAt, genes ? Math.min(.45, genes.flush) : 0, traits?.stubble ?? 0, traits?.age ?? 0, genes ? genes.freckles : 0);
      const period = 3.71 + ((index * 19) % 41) * 0.047;
      const age = (seconds + ((index * 37) % 97) * 0.071 + 1.1) % period;
      const shut = seconds <= 0 ? 0 : age < 0.074 ? smooth(age / 0.074) : 1 - smooth((age - 0.074) / 0.109);
      const aperture = 1 - .968*shut;
      local.makeScale(1, aperture, 1).setPosition(0, .182*(1-aperture), 0);
      put(head.eyes, shut ? blink.multiplyMatrices(matrix,local) : matrix, white);
      // Hold a fixation between rapid saccades, coordinated with an actual
      // glance or a conversation. Keep each iris under its blinking lids.
      const fix = seconds * (speaking ? 1.54 : .817) + (index % 193)*.527;
      const n = Math.floor(fix), f = smooth((fix-n)*10);
      const dx = seconds > 0 ? .00127*mix(sin(n*4.91),sin((n+1)*4.91),f) + .0015*attention : 0;
      const dy = seconds > 0 ? .00042*mix(cos(n*8.16),cos((n+1)*8.16),f) : 0;
      local.setPosition(dx, .182*(1-aperture)+dy*aperture, -.00028-.45*abs(dx));
      put(head.iris, blink.multiplyMatrices(matrix,local), genes ? tint.setHex(genes.iris).multiplyScalar(1.6) : LEGACY_IRIS[variant]);
      if (speaking && seconds > 0) {
        const phrase = smooth((sin(1.27*seconds)+.26)*1.52);
        const sound = phrase*(.49+.28*sin(17.2*seconds)+.21*cos(25.3*seconds));
        if (sound > .08) {
          const width = .75+.14*sin(12*seconds)+sound*.12;
          local.makeScale(width,sound,1).setPosition(0,.1195-.0009*sound,-.1097);
          put(speech,blink.multiplyMatrices(matrix,local),white);
        }
      }
      // The shell is the dense under-layer; with cards it is drawn a little closer to the skull.
      const hairStyle = traits?.style ?? cut;
      const shellCut = cards ? STYLE_SHELL[hairStyle] ?? cut : cut;
      if (shellCut >= 0) {
        const k = cards ? SHELL_SCALE[hairStyle] ?? 1 : 1;
        if (k === 1) put(cuts[shellCut] ?? cuts[0], matrix, hair);
        else {
          local.makeScale(k, k, k).setPosition(0, 0.206 * (1 - k), 0.002 * (1 - k));
          put(cuts[shellCut] ?? cuts[0], shrink.multiplyMatrices(matrix, local), hair);
        }
      }
      if (cards) {
        const card = cards[hairStyle] ?? cards[cut] ?? cards[0];
        trim(card, put(card, matrix, hair), 0, 0, 0, capped ? 1 : 0);
        put(head.brows, matrix, hair);
      }
      // The editor reserves the low four bits for four facial structures,
      // glasses and beard choices. Large crowd IDs wear them less often.
      const style = traits ? (traits.glasses ? 1 : 0) + (traits.beard ? 2 : 0)
        : index < 16 ? index >> 2 : (index % 7 === 2 ? 2 : 0) + (index % 6 === 1 ? 1 : 0);
      if (style & 1) put(glasses, matrix, white);
      if (style & 2) put(head.beard, matrix, hair);
    },
  };
}

// A continuous hairline around the temples, over the ear and down to the
// nape. The cut controls the length, part, growth direction and flyaway
// edges. Highlights follow the locks rather than the screen.
function buildHair(m, cut) {
  const swept = cut === 0,
    crop = cut === 1,
    curly = cut === 2,
    bob = cut === 3;
  const cols = curly ? 60 : swept ? 54 : 48,
    rows = curly ? 12 : swept ? 11 : 9;
  const crown = [323, 317, 333, 324][cut],
    base = [98, 99, 107, 102][cut];
  function shape(u, v, inside = false) {
    const a = u * TAU;
    const sweep = swept ? -0.93 * v + 0.088 * sin(v * TAU) : bob ? -0.23 * sin(v * 3) : 0.17 * v;
    const f = cos(a),
      temple = sin(a),
      front = smooth(f / 0.6);
    const part = bell((temple - 0.37) / 0.105) * front;
    const wrap = sin(a + sweep),
      forward = cos(a + sweep);
    const line = bob
      ? 69 + 181 * smooth((f - 0.29) / 0.48) + 6 * sin(6 * a) + 5.5 * sin(11 * a) + 4 * part
      : 122 +
        63 * smooth((f + 0.87) / 0.77) +
        12 * bell((f + 0.029) / 0.236) -
        16 * bell((f - 0.385) / 0.152) +
        56 * smooth((f - 0.372) / 0.464) +
        2 * sin(9 * a) +
        (swept ? 6 * part + (6 * temple - 4) * front : crop ? -7 + 3.6 * cos(5 * a) * front : -9 + 4 * cos(11 * a));
    const growth = sin(v * Math.PI * 0.5);
    const tuft = 12 * a + 1.17 * sin(7 * a) + 1.23 * sin(18 * v);
    const lock = curly
      ? 0.75 * cos(tuft + v * 21) + 0.53 * sin(18 * a - v * 17) + 0.78 * cos(28 * v + 1.69 * sin(tuft))
      : swept
        ? mix(cos(15 * a + 3 * v), sin(30 * v - 2 * a + 2.27 * sin(2 * a + v * 2)), smooth(f / 0.76))
        : cos(a * 19 + growth * 1.5);
    const bevel = 1 - smooth(v / 0.43);
    const y = mix(line, crown, growth) + bevel * (bob ? 1.82 : swept ? 1.75 : curly ? 3.81 : 1.17) * lock;
    const norm = max(0, y - 204) / (crown - 204),
      r = sqrt(max(0.0005, 1 - norm * norm));
    const bobEnd = bob ? smooth((189 - y) / 109) : 0;
    const curl = curly ? (6.05 * lock + 4 * sin(8 * a + v * 13)) * (1 - 0.29 * v) : 0;
    const fullness =
      (swept ? -6.4 * part + (2.75 + 2.47 * front) * lock + 6.46 * front : crop ? 0.81 * lock : 1.61 * lock) + curl;
    const backTaper = bob ? 0 : 10 * smooth((194 - y) / 57) * smooth((0.5 - f) / 0.53);
    // Leave clearance at the temples even for the widest face and
    // deepest curl valleys. A thinner radius clips the upper forehead.
    const radius = max(98, base + fullness + 8.1 * bobEnd - backTaper) * r * (inside ? (bob ? 0.66 : 0.59) : 1);
    const x = radius * wrap - (swept ? 17 : 3) * growth ** 2 + (bob ? 6 * bell((y - 168) / 56) * wrap : 0);
    const z = 5 - forward * (radius + r * (swept ? 19 : crop ? 21.4 : 19)) + 15 * bobEnd;
    const value = inside
      ? 0.42
      : (0.79 +
          0.29 * growth +
          0.286 * lock +
          0.124 * sin(a * 21 + v * 4) +
          0.18 * bell((y - 254) / 13) -
          0.26 * part) *
        (0.63 + 0.37 * smooth((y - 125) / 88));
    return [x, y + (inside ? max(5, (191 - y) * 0.34) : 0), z, tone(max(0.26, value), 1, 0.985, 0.96)];
  }
  m.grid(cols, rows, (u, v, i, j) => m.add(...shape(u, max(0, j - 1) / (rows - 1), j === 0)), false, true);
  // The inside of the longer cuts is visible behind the ears and the
  // neck. An inward facing shell also closes the backlit silhouette.
  m.grid(
    cols,
    2,
    (u, v) => {
      const [x, y, z, c] = shape(u, 0);
      const b = max(y, 208),
        t = 0.005 + 0.995 * v;
      m.add(x * (1 - 0.44 * t), mix(y, b, t), z * (1 - 0.43 * t), scale(c, 0.49));
    },
    true,
    true,
  );
  // Close the tiny swirl left by the rings at the crown.
  for (let i = 1; i < cols - 1; i++) m.indices.push(cols * rows, cols * rows + i + 1, cols * rows + i);
}

// A short beard follows the actual jaw contours, including the changing
// chin width. The moustache is parted at the philtrum and clears the lips.
function buildBeard(faceZ, rows, variant) {
  const m = new Surface();
  const faceWidth = (y) => {
    let j = 1;
    while (j < skull.length - 1 && skull[j][0] < y) j++;
    return mix(rows[j - 1][rim][0], rows[j][rim][0], (y - skull[j - 1][0]) / (skull[j][0] - skull[j - 1][0]));
  };
  m.grid(28, 7, (u, f, i, j) => {
    const v = max(0, (j - 1) / 6);
    const t = u * 2 - 1,
      a = abs(t);
    const top = 108 + 30 * a * a + 37 * pow(a, 9) - 5 * bell((a - 0.22) / 0.153) + 1.72 * cos(i * 8);
    const bottom = 74 + 41 * a * a;
    const y = mix(bottom, top, v),
      x = t * faceWidth(y) * (0.99 - 0.117 * pow(1 - v, 3));
    const lift = sin(v * Math.PI),
      grain = sin(54 * t - v * 5);
    const d = faceZ(x, y) - 1.7 - lift * (4.8 + grain);
    if (!j) m.add(x * 0.84, y + 3.4, d + 13, tone(0.38));
    else
      m.add(
        x * (1 + 0.037 * lift),
        y - 6.3 * (1 - v) ** 3 + 0.47 * grain,
        d + (0.63 + 5 * lift) * pow(a, 9),
        tone(0.53 + 0.34 * v + 0.178 * grain),
      );
  });
  for (const side of [-1, 1]) {
    m.grid(
      9,
      3,
      (u, v) => {
        const x = side * (0.61 + u * (faces[variant][8] + 5.5)),
          y = 127.2 - 14.2 * u ** 3 + v * (11.2 - 3.6 * u);
        m.add(x, y, faceZ(x, y) - 2.25 - 2.76 * sin(v * Math.PI), tone(0.84 + 0.19 * sin(u * 35) - 0.14 * v));
      },
      side < 0,
    );
  }
  return m.build();
}

// A fine acetate frame. Real holes in the rims avoid transparent sorting,
// and leave the eye colour independent of the skin and hair tints.
function buildGlasses() {
  const m = new Surface();
  const dark = [0.027, 0.019, 0.018],
    edge = [0.116, 0.079, 0.053];
  const box = (x0, y0, z0, x1, y1, z1) => {
    const n = m.positions.length / 3;
    for (const z of [z0, z1])
      for (const y of [y0, y1]) for (const x of [x0, x1]) m.add(x, y, z, y === y1 ? edge : dark);
    for (const i of [
      0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5,
    ])
      m.indices.push(n + i);
  };
  for (const side of [-1, 1]) {
    const signedPower = (x) => Math.sign(x) * pow(abs(x), 0.646);
    m.grid(
      16,
      4,
      (u, v, i, j) => {
        const k = u * TAU,
          s = signedPower(sin(k)),
          c = signedPower(cos(k));
        const [offset, depth] = [
          [0, 0],
          [0, 2.8],
          [2.6, 2.8],
          [2.6, 0],
          [0, 0],
        ][j];
        const x = 35.47 + c * (24.97 + offset);
        m.add(
          side * x,
          183.15 + s * (15.71 + offset) + c * 1.42,
          -115.31 + 0.164 * x - depth,
          j === 2 && s > 0 ? edge : dark,
        );
      },
      side < 0,
      true,
    );
    box(side > 0 ? 61 : -77, 190, -107, side > 0 ? 77 : -61, 194, -102);
    box(side > 0 ? 75 : -79, 190, -104, side > 0 ? 79 : -75, 194, 11);
  }
  box(-10.6, 188, -115.73, 10.6, 191.37, -111.06);
  return m.build();
}
