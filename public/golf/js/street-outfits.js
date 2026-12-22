// Garments are fitted to People's joints in metres and face -Z. Every
// garment is a shared batch, including all its trim and hardware.
import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';
import { footprint } from './person-shapes.js';

export const OUTFIT_NAMES = ['Hoodie', 'Zip jacket', 'Field vest'];
/** Civilian-only cut after the selectable ones: a canvas work jacket with no logo. */
export const CHORE_COAT = 3;
const CLOTH = [1, 1, 1],
  RIB = [0.62, 0.61, 0.6],
  EDGE = [1.25, 1.25, 1.22];
const DARK = [0.135, 0.137, 0.144],
  LIGHT = [1.9, 1.88, 1.84],
  FRONT = [0, 0, -1],
  BACK = [0, 0, 1];

// Elliptical sections at fabric creases. Use the sloping tangent of
// adjacent rows for soft normals, with a separate tint for each panel.
function fabric(m, rows, sides, warp) {
  const rings = rows.map(([y, rx, rz, , z = 0], i) =>
    Array.from({ length: sides }, (_, j) => {
      const a = (Math.PI * 2 * j) / sides;
      const point = new THREE.Vector3(rx * Math.sin(a), y, z - rz * Math.cos(a));
      if (warp) warp(point, a, i);
      return point;
    }),
  );
  const normals = rings.map((ring, i) =>
    ring.map((_, j) => {
      const up = rings[Math.min(rows.length - 1, i + 1)][j].clone().sub(rings[Math.max(0, i - 1)][j]);
      const side = ring[(j + 1) % sides].clone().sub(ring[(j + sides - 1) % sides]);
      return up.cross(side).normalize().toArray();
    }),
  );
  for (let i = 1; i < rings.length; i++) {
    const shade = rows[i][3] || CLOTH;
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides;
      const a = rings[i - 1][j].toArray(),
        b = rings[i][j].toArray();
      const c = rings[i][k].toArray(),
        d = rings[i - 1][k].toArray();
      const na = normals[i - 1][j],
        nb = normals[i][j],
        nc = normals[i][k],
        nd = normals[i - 1][k];
      m.tri(a, b, c, shade, null, na, nb, nc);
      m.tri(a, c, d, shade, null, na, nc, nd);
    }
  }
}

const SHADE = [0.81, 0.81, 0.82],
  SEAM = [0.28, 0.28, 0.29],
  GLEAM = [3.3, 3.25, 3.1];

// Lay a continuous binding or zipper tape over a curved panel.
function tape(m, path, width, color, side = FRONT) {
  let prev;
  for (const [x, y, z] of path) {
    const next = [
      [x - width * 0.5, y, z],
      [x + width * 0.5, y, z],
    ];
    if (prev) m.quad(...prev, next[1], next[0], color, side);
    prev = next;
  }
}

// Turn the exposed edges of a sewn-on panel back into the torso. The
// gussets are most visible from sidewalk-level views along the flank.
function gusset(m, path, outward, tone = RIB, depth = 0.05) {
  const back = ([x, y, z]) => [x, y, z + depth];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i];
    m.quad(a, b, back(b), back(a), tone, outward);
  }
}

function hood(m) {
  // The thrown-back hood drapes in a point between the shoulder blades.
  fabric(
    m,
    [
      [0.318, 0.018, 0.014, RIB, 0.152],
      [0.39, 0.106, 0.052, SHADE, 0.155],
      [0.509, 0.155, 0.088, CLOTH, 0.138],
      [0.584, 0.149, 0.079, EDGE, 0.119],
      [0.626, 0.108, 0.06, RIB, 0.114],
      [0.597, 0.089, 0.043, SEAM, 0.115],
      [0.519, 0.012, 0.009, DARK, 0.14],
    ],
    12,
    (p, a, i) => {
      p.y += 0.026 * Math.sin(a) ** 2 * (i <= 1 ? 1 : -0.5);
      p.x -= 0.019 * Math.max(0, 1 - i * 0.36);
    },
  );
  for (const s of [-1, 1]) {
    // Collar folds, drawstring channel, cords and aglets.
    m.quad([0, 0.495, -0.16], [s * 0.116, 0.558, -0.099], [s * 0.092, 0.622, -0.058], [0, 0.54, -0.138], SHADE, FRONT);
    m.tri([0, 0.496, -0.161], [s * 0.13, 0.55, -0.102], [s * 0.097, 0.586, -0.092], EDGE, FRONT);
    const y = 0.332 + s * 0.024,
      x = 0.04 * s;
    m.box(0.017, 0.016, 0.006, x, 0.54, -0.144, SEAM);
    m.beam([x, 0.54, -0.147], [x * 1.35, 0.423, -0.172], 0.004, 0.004, GLEAM, 4);
    m.beam([x * 1.35, 0.423, -0.172], [x * 1.22, y, -0.168], 0.004, 0.004, GLEAM, 4);
    m.box(0.008, 0.024, 0.008, x * 1.22, y, -0.168, DARK);
    gusset(
      m,
      [
        [0, 0.54, -0.138],
        [s * 0.092, 0.622, -0.058],
        [s * 0.116, 0.558, -0.099],
      ],
      [0, 1, 0],
      CLOTH,
    );
    // One continuous kangaroo pouch, bound at both side openings.
    const a = [0, 0.223, -0.159],
      b = [s * 0.092, 0.223, -0.145];
    const c = [s * 0.153, 0.088, -0.148],
      d = [0, 0.088, -0.186];
    gusset(m, [a, b], [0, 1, 0]);
    gusset(m, [b, c, [s * 0.153, 0.041, -0.148]], [s, 0, 0], SEAM);
    gusset(
      m,
      [
        [s * 0.153, 0.041, -0.148],
        [0, 0.041, -0.182],
      ],
      [0, -1, 0],
    );
    m.quad(a, b, c, d, SHADE, FRONT);
    m.quad(d, c, [s * 0.153, 0.041, -0.148], [0, 0.041, -0.182], SHADE, FRONT);
    m.quad(b, c, [s * 0.142, 0.088, -0.154], [s * 0.081, 0.223, -0.151], EDGE, FRONT);
    m.quad(a, b, [s * 0.092, 0.217, -0.149], [0, 0.217, -0.164], RIB, FRONT);
  }
}

function jacket(m, vest, rows) {
  const zipper = rows.slice(1, -1).map(([y, , r]) => [0, y, -r - 0.003]);
  tape(m, zipper, vest ? 0.054 : 0.032, vest ? RIB : SEAM);
  tape(
    m,
    zipper.map(([x, y, z]) => [x, y, z - 0.002]),
    0.008,
    vest ? DARK : LIGHT,
  );
  m.box(0.018, 0.027, 0.01, 0, 0.491, -0.157, DARK);
  m.box(0.009, 0.042, 0.011, 0, 0.469, -0.165, GLEAM, 0.25);
  for (const s of [-1, 1]) {
    const lapel = (x, y, z) => [s * x, y, z];
    m.quad(
      lapel(0.008, 0.477, -0.156),
      lapel(0.013, 0.616, -0.109),
      lapel(0.108, 0.635, -0.049),
      lapel(0.134, 0.536, -0.108),
      vest ? RIB : SHADE,
      FRONT,
    );
    m.tri(lapel(0.008, 0.477, -0.157), lapel(0.134, 0.536, -0.109), lapel(0.08, 0.571, -0.118), EDGE, FRONT);
    m.quad(
      lapel(0.014, 0.618, -0.11),
      lapel(0.108, 0.637, -0.05),
      lapel(0.108, 0.629, -0.054),
      lapel(0.014, 0.609, -0.113),
      DARK,
      FRONT,
    );
    gusset(m, [lapel(0.013, 0.616, -0.109), lapel(0.108, 0.635, -0.049)], [0, 1, 0], RIB, 0.073);
    gusset(m, [lapel(0.108, 0.635, -0.049), lapel(0.134, 0.536, -0.108)], [s, 0, 0], SHADE, 0.07);
    if (vest) {
      for (const [y, h, offset] of [
        [0.419, 0.107, -0.019],
        [0.184, 0.159, -0.037],
      ]) {
        const p = (x, dy, d = 0) => [s * x, y + dy, offset - 0.15 + 0.049 * (x / 0.16) ** 2 - d];
        for (const [a, b] of [
          [0.041, 0.095],
          [0.095, 0.159],
        ]) {
          gusset(m, [p(a, 0, 0.003), p(b, 0, 0.003)], [0, 1, 0], CLOTH);
          gusset(m, [p(a, -h), p(b, -h)], [0, -1, 0]);
          m.quad(p(a, 0), p(b, 0), p(b, -h), p(a, -h), SHADE, FRONT);
          m.quad(p(a, 0, 0.003), p(b, 0, 0.003), p(b, -0.048, 0.007), p(a, -0.048, 0.007), EDGE, FRONT);
          m.quad(p(a, -0.044, 0.008), p(b, -0.044, 0.008), p(b, -0.05, 0.008), p(a, -0.05, 0.008), SEAM, FRONT);
        }
        gusset(m, [p(0.159, 0, 0.003), p(0.159, -h)], [s, 0, 0]);
        gusset(m, [p(0.041, 0, 0.003), p(0.041, -h)], [-s, 0, 0]);
        m.box(0.012, 0.012, 0.008, ...p(0.095, -0.029, 0.008), DARK);
      }
    } else {
      const path = [
        [s * 0.153, 0.238, -0.112],
        [s * 0.113, 0.151, -0.148],
        [s * 0.074, 0.055, -0.173],
      ];
      for (const side of [-1, 1]) {
        gusset(
          m,
          path.map(([x, y, z]) => [x + 0.0175 * side, y, z]),
          [side, 0, 0],
        );
      }
      tape(m, path, 0.035, SEAM);
      tape(
        m,
        path.map(([x, y, z]) => [x + 0.007 * s, y, z - 0.002]),
        0.019,
        EDGE,
      );
      // Contrast yoke fronts and a continuous seam over the back.
      for (const sign of [-1, 1]) {
        const face = sign > 0 ? BACK : FRONT;
        const q = (x, y, r) => [x * s, y, sign * r];
        gusset(
          m,
          [q(0.034, 0.432, 0.168), q(0.112, 0.422, 0.146), q(0.196, 0.41, 0.088)],
          [0, 1, 0],
          SHADE,
          -sign * 0.045,
        );
        gusset(m, [q(0.034, 0.432, 0.168), q(0.034, 0.402, 0.167)], [-s, 0, 0], SEAM, -sign * 0.045);
        m.quad(
          q(0.034, 0.432, 0.168),
          q(0.112, 0.422, 0.146),
          q(0.112, 0.392, 0.142),
          q(0.034, 0.402, 0.167),
          RIB,
          face,
        );
        m.quad(q(0.112, 0.422, 0.146), q(0.196, 0.41, 0.088), q(0.196, 0.381, 0.08), q(0.112, 0.392, 0.142), RIB, face);
      }
    }
  }
}

function outerwear(cut) {
  const m = new Mesher(),
    vest = cut === 2;
  const base = cut === 0 ? -0.065 : vest ? -0.096 : -0.049;
  const rows = [
    [base, 0.186, 0.109],
    [base + 0.008, 0.216, 0.147, RIB],
    [base + 0.045, 0.218, 0.148, vest ? SHADE : RIB],
    [0.04, 0.223, 0.156],
    [0.094, 0.212, 0.149],
    [0.21, 0.198, 0.136],
    [0.345, 0.21, 0.151],
    [0.422, 0.222, 0.161],
    [0.492, 0.227, 0.145],
    [0.541, 0.2, 0.124],
    [0.569, 0.15, 0.113],
    [0.617, 0.098, 0.097, cut ? RIB : SHADE],
    [0.623, 0.056, 0.059, SEAM],
  ];
  fabric(m, rows, 16, (p, a, i) => {
    if (i < 5) p.z *= 1 + 0.45 * Math.sin(a) ** 2;
    if (i >= 3 && i <= 6) p.y += 0.012 * Math.sin(3 * a + i * 1.67);
    if (i >= 7 && vest) p.x *= 0.95;
    if (cut === 0 && i >= 9) p.y -= 0.012 * Math.max(0, Math.cos(a));
  });
  for (let j = 0; j < m.p.length; j += 3) {
    const x = m.p[j],
      y = m.p[j + 1],
      z = m.p[j + 2];
    const folds = y < 0.3 ? 0.12 * Math.sin(y * 53 + x * 17) + 0.05 * Math.cos(x * 47 + z * 25) : 0;
    const ao = Math.abs(x) > 0.15 && y > 0.22 && y < 0.51 ? 0.74 : 1;
    for (let k = 0; k < 3; k++) m.c[j + k] *= ao + folds;
  }
  if (!cut) hood(m);
  else jacket(m, vest, rows);
  return m.build();
}

// Front depth of a garment shell (rows as for fabric()) at (x, y).
function shellFront(rows, x, y) {
  let j = 1;
  while (j < rows.length - 1 && rows[j][0] < y) j++;
  const [y0, rx0, rz0] = rows[j - 1], [y1, rx1, rz1] = rows[j];
  const t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
  const rx = rx0 + (rx1 - rx0) * t, rz = rz0 + (rz1 - rz0) * t;
  return -rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
}

// A buttoned canvas work jacket (a chore coat): hip length, a dark corduroy collar, a
// placket with five buttons, flapped chest pockets and two patch pockets at the hips.
function choreCoat() {
  const m = new Mesher();
  const CORD = [0.3, 0.27, 0.25];
  const rows = [
    [-0.13, 0.204, 0.128],
    [-0.124, 0.214, 0.142, SEAM],
    [-0.108, 0.217, 0.146],
    [0.04, 0.223, 0.155],
    [0.12, 0.209, 0.147],
    [0.21, 0.2, 0.138],
    [0.345, 0.212, 0.152],
    [0.422, 0.224, 0.162],
    [0.492, 0.228, 0.146],
    [0.541, 0.2, 0.125],
    [0.569, 0.15, 0.114],
    [0.586, 0.118, 0.105, CORD],
    [0.618, 0.1, 0.095, CORD],
    [0.624, 0.06, 0.062, SEAM],
  ];
  fabric(m, rows, 16, (p, a, i) => {
    if (i < 4) p.z *= 1 + 0.32 * Math.sin(a) ** 2;
    if (i >= 3 && i <= 6) p.y += 0.01 * Math.sin(3 * a + i * 1.67);
  });
  for (let j = 0; j < m.p.length; j += 3) {
    const x = m.p[j], y = m.p[j + 1], z = m.p[j + 2];
    const folds = y < 0.3 ? 0.1 * Math.sin(y * 47 + x * 15) + 0.05 * Math.cos(x * 41 + z * 23) : 0;
    const ao = Math.abs(x) > 0.15 && y > 0.22 && y < 0.51 ? 0.76 : 1;
    for (let k = 0; k < 3; k++) m.c[j + k] *= ao + folds;
  }
  const at = (x, y, lift = 0) => [x, y, shellFront(rows, x, y) - lift];
  // Placket and buttons.
  const placket = [];
  for (let y = -0.118; y <= 0.56; y += 0.034) placket.push(at(0, y, 0.003));
  tape(m, placket, 0.036, SHADE);
  tape(m, placket.map(([x, y, z]) => [x + 0.012, y, z - 0.001]), 0.003, SEAM);
  for (const y of [0.03, 0.15, 0.27, 0.39, 0.5]) {
    m.box(0.015, 0.015, 0.006, 0, y, shellFront(rows, 0, y) - 0.007, DARK);
  }
  for (const s of [-1, 1]) {
    // Corduroy collar points lying on the chest.
    m.quad(at(s * 0.01, 0.53, 0.006), [s * 0.04, 0.628, -0.085], [s * 0.112, 0.618, -0.064], at(s * 0.118, 0.5, 0.006), CORD, FRONT);
    m.tri(at(s * 0.01, 0.53, 0.007), at(s * 0.118, 0.5, 0.007), at(s * 0.062, 0.488, 0.007), CORD, FRONT);
    // Chest pockets with flaps, then the hip pockets.
    for (const [x0, x1, y0, y1, flap] of [[0.045, 0.125, 0.33, 0.43, true], [0.055, 0.165, -0.06, 0.09, false]]) {
      const p = (x, y, lift = 0.004) => at(s * x, y, lift);
      m.quad(p(x0, y1), p(x1, y1), p(x1, y0), p(x0, y0), SHADE, FRONT);
      m.quad(p(x0, y1, 0.0045), p(x1, y1, 0.0045), p(x1, y1 - 0.006, 0.0045), p(x0, y1 - 0.006, 0.0045), SEAM, FRONT);
      for (const x of [x0, x1]) m.quad(p(x, y1), p(x, y0), p(x, y0, 0.0005), p(x, y1, 0.0005), SEAM, [s * (x === x0 ? -1 : 1), 0, 0]);
      if (flap) {
        m.quad(p(x0 - 0.004, y1 + 0.012, 0.008), p(x1 + 0.004, y1 + 0.012, 0.008), p(x1 + 0.004, y1 - 0.024, 0.009),
          p(x0 - 0.004, y1 - 0.024, 0.009), CLOTH, FRONT);
        m.quad(p(x0 - 0.004, y1 - 0.024, 0.009), p(x1 + 0.004, y1 - 0.024, 0.009), p(x1 + 0.004, y1 - 0.027, 0.006),
          p(x0 - 0.004, y1 - 0.027, 0.006), SEAM, [0, -1, -1]);
      }
    }
  }
  return m.build();
}

function sleeve(lower) {
  const m = new Mesher();
  // Both ends overlap under elbow flexion. Gather the fabric into a
  // smaller ribbed wrist and a gusset under each shoulder.
  fabric(
    m,
    lower
      ? [
          [-0.231, 0.027, 0.032],
          [-0.23, 0.044, 0.047, RIB],
          [-0.191, 0.046, 0.05, RIB],
          [-0.186, 0.052, 0.057, SHADE],
          [-0.165, 0.056, 0.064],
          [-0.078, 0.066, 0.08, CLOTH, -0.005],
          [-0.021, 0.061, 0.073, SHADE],
          [0.013, 0.062, 0.07],
          [0.058, 0.026, 0.03],
        ]
      : [
          [-0.354, 0.015, 0.017],
          [-0.323, 0.058, 0.064],
          [-0.291, 0.068, 0.076],
          [-0.268, 0.066, 0.073, SHADE],
          [-0.225, 0.073, 0.082],
          [-0.122, 0.076, 0.084],
          [-0.019, 0.084, 0.094],
          [0.029, 0.077, 0.081],
          [0.046, 0.05, 0.06],
          [0.053, 0.003, 0.004],
        ],
    8,
    (p, a, i) => {
      if (!lower && i > 5) p.y -= 0.012 * Math.sin(a) ** 2;
      if (i === 4 || i === 5) p.y += 0.012 * Math.sin(a * 2 + i);
    },
  );
  return m.build();
}

function daypack() {
  const m = new Mesher();
  fabric(
    m,
    [
      [0.078, 0.084, 0.04, RIB, 0.195],
      [0.098, 0.146, 0.089, SEAM, 0.197],
      [0.164, 0.164, 0.107, RIB, 0.197],
      [0.179, 0.166, 0.11, SHADE, 0.197],
      [0.39, 0.158, 0.103, CLOTH, 0.185],
      [0.454, 0.148, 0.089, CLOTH, 0.179],
      [0.507, 0.116, 0.075, CLOTH, 0.163],
      [0.529, 0.075, 0.048, SHADE, 0.142],
      [0.53, 0.01, 0.012, RIB, 0.141],
    ],
    12,
  );
  // Gusseted outer pocket with an inset zip and reflective patch.
  fabric(
    m,
    [
      [0.138, 0.081, 0.031, RIB, 0.272],
      [0.155, 0.123, 0.053, SHADE, 0.277],
      [0.266, 0.122, 0.054, CLOTH, 0.277],
      [0.29, 0.116, 0.05, RIB, 0.276],
      [0.299, 0.114, 0.05, DARK, 0.276],
      [0.323, 0.093, 0.049, CLOTH, 0.268],
      [0.342, 0.071, 0.03, CLOTH, 0.259],
    ],
    10,
  );
  m.box(0.058, 0.026, 0.008, 0, 0.222, 0.331, GLEAM);
  m.box(0.007, 0.042, 0.009, 0.061, 0.272, 0.319, SEAM, -0.14, 0, 0.19);
  m.box(0.073, 0.011, 0.018, 0, 0.556, 0.163, DARK);
  for (const s of [-1, 1]) {
    m.box(0.012, 0.065, 0.018, s * 0.034, 0.525, 0.162, DARK);
    // Shoulder straps are routed over the highest outerwear. Their
    // inboard faces fold back into the bag below the armpits.
    const path = [
      [s * 0.095, 0.47, 0.154],
      [s * 0.129, 0.55, 0.085],
      [s * 0.133, 0.58, 0.031],
      [s * 0.134, 0.578, -0.04],
      [s * 0.137, 0.563, -0.079],
      [s * 0.141, 0.516, -0.119],
      [s * 0.149, 0.423, -0.136],
      [s * 0.161, 0.326, -0.11],
      [s * 0.198, 0.244, -0.052],
      [s * 0.205, 0.212, 0.048],
      [s * 0.143, 0.185, 0.166],
    ];
    for (let i = 1; i < path.length; i++) {
      const strip = ([x, y, z], d) => [x + d * s, y + (i >= 9 ? d : 0), z];
      const a = path[i - 1],
        b = path[i];
      const front = [0, a[2] - b[2], b[1] - a[1]];
      const width = i < 8 ? 0.021 : 0.013;
      const points = [strip(a, -width), strip(a, width), strip(b, width), strip(b, -width)];
      m.quad(...points, i < 8 ? SEAM : DARK, front);
      m.quad(
        ...points,
        DARK,
        front.map((v) => -v),
      );
    }
    m.box(0.044, 0.021, 0.019, s * 0.16, 0.337, -0.119, DARK, 0.14, 0.53 * s, 0.11 * s);
  }
  return m.build();
}

function shoe(boot) {
  const m = new Mesher();
  const sole = boot ? [0.19, 0.15, 0.12] : [0.8, 0.81, 0.8];
  fabric(
    m,
    [
      [-0.076, 0.063, 0.145, CLOTH, -0.065],
      [-0.06, 0.065, 0.149, sole, -0.065],
      [-0.047, 0.065, 0.148, boot ? RIB : LIGHT, -0.065],
      [-0.036, 0.065, 0.145, SHADE, -0.065],
      [-0.014, 0.064, 0.138, CLOTH, -0.062],
      [0.017, 0.062, 0.099, CLOTH, -0.024],
      boot ? [0.036, 0.057, 0.071, SHADE, -0.004] : [0.036, 0.063, 0.08, SHADE, 0.001],
      // A boot's shaft narrows to the ankle, inside the trouser leg.
      boot ? [0.084, 0.052, 0.06, RIB] : [0.044, 0.063, 0.08, SEAM],
      boot ? [0.102, 0.053, 0.061, DARK] : [0.048, 0.064, 0.081, DARK],
      boot ? [0.104, 0.042, 0.045, SEAM] : [0.05, 0.045, 0.05, SEAM],
    ],
    10,
  );

  // Lace channel follows the convex instep, then turns up the face of
  // the padded boot tongue. Cross each lace above a darker recess.
  const tongue = [
    [0, -0.01, -0.196],
    [0, 0.017, -0.13],
    [0, 0.038, -0.083],
  ];
  if (boot) tongue.push([0, 0.099, -0.068]);
  tape(m, tongue, 0.054, boot ? SHADE : SEAM);
  const laces = [
    [-0.004, -0.184],
    [0.005, -0.163],
    [0.014, -0.142],
    [0.024, -0.121],
    [0.034, -0.098],
  ];
  if (boot) laces.push([0.05, -0.083], [0.068, -0.077], [0.086, -0.072]);
  for (let i = 1; i < laces.length; i++) {
    const [y, z] = laces[i - 1],
      [y1, z1] = laces[i];
    const p = (s, u) => [s * 0.025, y + (y1 - y) * u, z + (z1 - z) * u - 0.002];
    const shade = boot ? SEAM : LIGHT;
    m.quad(p(-1, 0), p(1, 0.62), p(1, 1), p(-1, 0.38), shade, [0, 1, -1]);
    m.quad(p(1, 0), p(-1, 0.62), p(-1, 1), p(1, 0.38), shade, [0, 1, -1]);
  }
  for (const s of [-1, 1]) {
    const q = (x, y, z) => [s * x, y, z];
    const lateral = [s, 0, 0];
    m.quad(
      q(0.061, -0.042, -0.105),
      q(0.059, -0.016, -0.115),
      q(0.065, 0.021, 0.007),
      q(0.065, -0.014, 0.006),
      boot ? SEAM : LIGHT,
      lateral,
    );
    m.quad(
      q(0.065, -0.036, -0.008),
      q(0.065, 0.023, 0.001),
      q(0.056, 0.02, 0.04),
      q(0.041, -0.04, 0.05),
      boot ? RIB : SEAM,
      lateral,
    );
    if (!boot) continue;
    for (let i = 0; i < 4; i++) {
      const z = -0.134 + i * 0.044;
      const tread = (d, y) => q(0.066 * Math.sqrt(1 - ((z + d + 0.065) / 0.149) ** 2), y, z + d);
      m.quad(tread(0, -0.076), tread(0.026, -0.076), tread(0.026, -0.063), tread(0, -0.063), DARK, lateral);
    }
    for (const y of [0.05, 0.068, 0.086]) {
      m.quad(
        q(0.022, y - 0.005, -0.081),
        q(0.022, y + 0.005, -0.079),
        q(0.034, y + 0.005, -0.06),
        q(0.034, y - 0.005, -0.062),
        EDGE,
        FRONT,
      );
    }
  }
  m.box(0.023, boot ? 0.05 : 0.039, 0.011, 0, boot ? 0.086 : 0.039, boot ? 0.066 : 0.076, RIB);
  footprint(m);
  return m.build();
}

// A gathered knee-length skirt from the waist (hip joint frame). person-material.js swings its front
// and back with the thighs beneath, so it needs no cloth simulation.
function skirt() {
  const m = new Mesher();
  const N = 24;
  const rows = [[.176, .158, .108, 0], [.15, .17, .12, .2], [.08, .194, .146, .4], [-.02, .211, .164, .7], [-.14, .218, .174, 1.3],
    [-.27, .224, .184, 1.9], [-.4, .231, .194, 2.4], [-.44, .233, .197, 2.5], [-.436, .221, .185, 2.5], [-.36, .213, .175, 2.1]];
  const at = (i, j) => {
    const [y, rx, rz, f] = rows[i], a = (j / N) * Math.PI * 2;
    const fold = 1 + .03 * f * Math.sin(9 * a + .6 * Math.sin(3 * a)) + .012 * f * Math.sin(4 * a + 1);
    return [rx * fold * Math.sin(a), y + (i > 5 ? .006 * Math.sin(9 * a) : 0), .004 - rz * fold * Math.cos(a)];
  };
  const normal = (i, j) => {
    const p = at(i, j + 1), q = at(i, j - 1), u = at(Math.min(i + 1, rows.length - 1), j), v = at(Math.max(i - 1, 0), j);
    const a = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], b = [v[0] - u[0], v[1] - u[1], v[2] - u[2]];
    const n = [b[1] * a[2] - b[2] * a[1], b[2] * a[0] - b[0] * a[2], b[0] * a[1] - b[1] * a[0]];
    const s = (n[0] * p[0] + n[2] * p[2] < 0 ? -1 : 1) * (i > 7 ? -1 : 1), l = s * (Math.hypot(...n) || 1);
    return [n[0] / l, n[1] / l, n[2] / l];
  };
  for (let i = 1; i < rows.length; i++) for (let j = 0; j < N; j++) {
    const shade = i === 1 ? [.8, .79, .78] : i > 7 ? [.5, .49, .48] : CLOTH;
    const [a, b, c, d] = [at(i - 1, j), at(i - 1, j + 1), at(i, j + 1), at(i, j)];
    const [na, nb, nc, nd] = [normal(i - 1, j), normal(i - 1, j + 1), normal(i, j + 1), normal(i, j)];
    m.tri(a, b, c, shade, nd, na, nb, nc).tri(a, c, d, shade, nd, na, nc, nd);
  }
  return m.build();
}

const SHOES = [0xd0cebf, 0x56637d, 0x894839, 0x805432, 0x4d382c].map((h) => new THREE.Color(h));
const PACKS = [0x333637, 0x9f4b34, 0x4b6049, 0x304461].map((h) => new THREE.Color(h));

function variant(id, look) {
  if (id === 'studio' || id === 'local-avatar') id = 1;
  let n = typeof id === 'number' ? id : (look?.[1] ?? 0) + 37 * (look?.[2] ?? 0);
  if (typeof id === 'string') for (let i = 0; i < id.length; i++) n = Math.imul(n, 31) + id.charCodeAt(i);
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  return (n ^ (n >>> 15)) >>> 0;
}

/**
 * Several garments nobody wears together in one mesh, so they cost one draw. `aInner.x` names the
 * garment a vertex belongs to and the instance's aCloth.w the one being worn; person-material.js
 * folds the others away.
 */
export function bundle(garments) {
  const total = garments.reduce((n, [, g]) => n + g.attributes.position.count, 0);
  const geometry = new THREE.BufferGeometry(), code = new Float32Array(total * 2);
  for (const key of ['position', 'normal', 'color']) {
    const out = new Float32Array(total * 3);
    let at = 0;
    for (const [, g] of garments) { out.set(g.attributes[key].array, at); at += g.attributes[key].array.length; }
    geometry.setAttribute(key, new THREE.BufferAttribute(out, 3));
  }
  let at = 0;
  for (const [id, g] of garments) {
    for (let i = 0; i < g.attributes.position.count; i++, at++) code[2 * at] = id;
    g.dispose();
  }
  geometry.setAttribute('aInner', new THREE.BufferAttribute(code, 2));
  return geometry;
}

/** Name the garment of a bundle that the instance just added wears. */
export function pick(batch, code, swingL, swingR) {
  const cloth = batch.geometry.attributes.aCloth?.array, at = 4 * (batch.count - 1);
  if (!cloth) return;
  cloth[at + 3] = code;
  if (swingL !== undefined) { cloth[at + 1] = swingL; cloth[at + 2] = swingR; }
}
const PACK = 8, SKIRT = 9;

// The shadow pass draws a bundle's plain geometry, unfolded. So the skirt is modelled turned over and
// 64 m down, and its wearer's instance is turned back the same way: whichever of the two is not worn
// ends up deep underground, out of the shadow map. (The turn is its own inverse.)
const STOW = 64;
function stow(geometry) { return geometry.rotateX(Math.PI).translate(0, -STOW, 0); }
function unstow(batch, frame) {
  const m = batch.instanceMatrix.array, at = 16 * (batch.count - 1);
  frame.toArray(m, at);
  for (let k = 0; k < 3; k++) {
    m[at + 12 + k] -= STOW * m[at + 4 + k];
    m[at + 4 + k] *= -1;
    m[at + 8 + k] *= -1;
  }
}

// Copy the joint's transform and body shape onto a garment instance, with its own fabric.
export function wear(batch, joint, index, tint, fabric = 0) {
  const count = batch.count++;
  const from = joint.instanceMatrix.array;
  const to = batch.instanceMatrix.array;
  for (let j = 0; j < 16; j++) to[16 * count + j] = from[16 * index + j];
  batch.setColorAt(count, tint);
  const shape = batch.geometry.attributes.aBody, cloth = batch.geometry.attributes.aCloth;
  if (!shape || !cloth) return;
  const body = joint.geometry.attributes.aBody?.array, trim = joint.geometry.attributes.aCloth?.array;
  for (let k = 0; k < 4; k++) shape.array[4 * count + k] = body ? body[4 * index + k] : 0;
  cloth.array[4 * count] = fabric;
  // The torso's hem swing (a tucked shirt, fabric code 32 and up, carries a colour ratio there).
  const swings = trim && trim[4 * index] < 31.5;
  cloth.array[4 * count + 1] = swings ? trim[4 * index + 1] : 0;
  cloth.array[4 * count + 2] = swings ? trim[4 * index + 2] : 0;
  cloth.array[4 * count + 3] = 0;
}

// A short sleeve carries the bare arm's colour as a ratio to the sleeve's own; keep the skin when the sleeve changes.
function recolour(arm, j, from, to) {
  const cloth = arm.geometry.attributes.aCloth?.array;
  if (!cloth || !(cloth[4 * j] > 31.5 && cloth[4 * j] < 63.5)) return;
  cloth[4 * j + 1] *= from.r / Math.max(to.r, .004);
  cloth[4 * j + 2] *= from.g / Math.max(to.g, .004);
  cloth[4 * j + 3] *= from.b / Math.max(to.b, .004);
}

export class StreetOutfits {
  constructor(make, parts) {
    this.parts = parts;
    this.lining = new THREE.Color();
    this.batches = [];
    const batch = (name, geo, per = 1) => {
      const mesh = make(name, geo, per);
      this.batches.push(mesh);
      return (parts[name] = mesh);
    };
    this.cuts = ['hoodie', 'jacket', 'vest'].map((name, i) => batch(name, outerwear(i)));
    this.cuts.push(batch('chore', choreCoat()));
    this.sleeve = batch('sleeve', sleeve(false), 2);
    this.cuff = batch('cuff', sleeve(true), 2);
    // Nobody wears a daypack over a dress: the two share a draw.
    this.pack = batch('daypack', bundle([[PACK, daypack()], [SKIRT, stow(skirt())]]));
    this.boot = batch('boot', shoe(true), 2);
    this.trainer = batch('trainer', shoe(false), 2);
  }

  begin() {
    for (const batch of this.batches) batch.count = 0;
  }

  add(i, id, look, top, bottom, style, backpack) {
    const p = this.parts,
      n = variant(id, look);
    const cut = Number.isInteger(style) ? style : (n % 4) - 1;
    if (this.cuts[cut]) wear(this.cuts[cut], p.torso, i, top);
    if (backpack ?? n % 7 === 3) { wear(this.pack, p.torso, i, PACKS[(n >>> 7) % 4]); pick(this.pack, PACK, this.cuts[cut] ? 0 : 1); }
    const boot = cut === 2;
    if (boot) this.lining.copy(bottom).lerp(top, 0.09).multiplyScalar(0.74);
    const shoeTint = SHOES[boot ? 3 + ((n >>> 5) % 2) : (n >>> 4) % 3];
    for (let j = i * 2; j < i * 2 + 2; j++) {
      if (cut === 0 || cut === 1) {
        wear(this.sleeve, p.upperArm, j, top);
        wear(this.cuff, p.forearm, j, top);
      }
      if (boot) {
        p.upperArm.setColorAt(j, this.lining);
        recolour(p.upperArm, j, top, this.lining);
      }
      if (cut >= 0) wear(boot ? this.boot : this.trainer, p.shoe, j, shoeTint);
    }
  }

  /**
   * A planned civilian outfit (npc-wardrobe.js): `outer` cut (-1 none, 0..2 as OUTFIT_NAMES,
   * 3 the chore coat) in `outerColor`/`outerFabric`, boots or shoes in `shoeColor`, and a pack.
   */
  dress(i, plan) {
    const p = this.parts, cut = plan.outer;
    const coat = this.cuts[cut];
    if (coat) wear(coat, p.torso, i, plan.outerColor, plan.outerFabric);
    if (plan.pack) { wear(this.pack, p.torso, i, PACKS[plan.packIndex & 3], 0); pick(this.pack, PACK, coat ? 0 : 1); }
    else if (plan.skirt) {
      wear(this.pack, p.torso, i, plan.skirtColor, plan.skirtFabric); 
      pick(this.pack, SKIRT, plan.swingL, plan.swingR);
      unstow(this.pack, plan.pelvis);
    }
    const sleeved = cut === 0 || cut === 1 || cut === CHORE_COAT;
    for (let j = i * 2; j < i * 2 + 2; j++) {
      if (sleeved) {
        wear(this.sleeve, p.upperArm, j, plan.outerColor, plan.outerFabric);
        wear(this.cuff, p.forearm, j, plan.outerColor, plan.outerFabric);
      }
      wear(plan.boots ? this.boot : this.trainer, p.shoe, j, plan.shoeColor, 0);
    }
  }
}
