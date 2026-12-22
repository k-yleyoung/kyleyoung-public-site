// Original air-show models in metres. The origin is on the pavement, nose toward -Z.
// All visitors are inert exhibition aircraft. The paint on N5807R follows the family photos.
import * as THREE from 'three';
import { Mesher, M } from './vehicles-view.js';
import { airlinerGeometry } from './municipal-flight.js';

export const FLEET = [
  {
    id: 'sky',
    name: 'N5807R',
    type: 'Family high-wing · 172G style',
    note: 'Cream over oxblood with a navy cowling, thin coach lines and an analog panel.',
    span: 11,
    height: 1.42,
    speed: 51,
    roll: 0.67,
    climb: 13,
    prop: true,
  },
  {
    id: 'twin',
    name: 'Meridian',
    type: 'Twin-engine airliner',
    note: 'Sunset orange, two underwing fans and a shorter body for tighter turns.',
    span: 38,
    height: 4.6,
    speed: 82,
    roll: 0.44,
    climb: 16,
  },
  {
    id: 'jumbo',
    name: 'Grand River Air',
    type: '747-style widebody',
    note: 'Four engines, an upper deck and the widest turning circle of the fleet.',
    span: 66,
    height: 6.5,
    speed: 74,
    roll: 0.37,
    climb: 16,
  },
  {
    id: 'falcon',
    name: 'Kestrel',
    type: 'Fighter jet',
    note: 'A gold canopy, twin fins and the fastest bank response on the flight line.',
    span: 13,
    height: 2.2,
    speed: 113,
    roll: 1.05,
    climb: 38,
  },
  {
    id: 'cargo',
    name: 'Prairie',
    type: 'AC-130 style · air show',
    note: 'A high cargo wing and four spinning propellers over a heavy transport body.',
    span: 40,
    height: 4,
    speed: 68,
    roll: 0.54,
    climb: 18,
    prop: true,
  },
  {
    id: 'wing',
    name: 'Eclipse',
    type: 'B-2 style · flying wing',
    note: 'A broad charcoal wing with a sawtooth trailing edge and no vertical tail.',
    span: 52,
    height: 2.5,
    speed: 94,
    roll: 0.63,
    climb: 22,
  },
  {
    id: 'dart',
    name: 'Nightfall',
    type: 'SR-71 style · high speed',
    note: 'Long tapered nose, black twin nacelles and the highest cruise speed.',
    span: 24,
    height: 2.3,
    speed: 145,
    roll: 0.76,
    climb: 42,
  },
];
const color = (c) => new THREE.Color(c).toArray();
const [cream, wine, red, navy, glass, glint, alloy, black, grey, slate, coal, white, gold, orange] = [
  0xf7efdd, 0x881329, 0xc42536, 0x182330, 0x1b3848, 0x668895, 0xa7afb5, 0x191d21, 0x8d999d, 0x505d68, 0x293038,
  0xe6eaed, 0xf3bb48, 0xed5926,
].map(color);
const nose = [0, 0, -1];
const lamp = (m, x, y, z, w, h, d, c) =>
  m.geometry(new THREE.SphereGeometry(1, 16, 10), c, M(x, y, z, 0, 0, 0, w, h, d));
function wheel(m, x, z, r, a, b, c, side) {
  m.beam([a, b, c], [x, r, z], r * 0.2, r * 0.14, alloy, 9);
  m.geometry(new THREE.TorusGeometry(r * 0.71, r * 0.29, 9, 22), black, M(x, r, z, 0, Math.PI / 2));
  for (const f of [-1, 1]) {
    const u = x + f * r * 0.24;
    m.beam([x, r, z], [u, r, z], r * 0.55, r * 0.41, slate, 18);
    m.beam([u, r, z], [u + f * r * 0.06, r, z], r * 0.3, r * 0.3, alloy, 14);
    if (f === side)
      for (let i = 0; i < 5; i++) {
        const t = i * Math.PI * 0.4;
        lamp(
          m,
          u + f * r * 0.06,
          r + r * 0.21 * Math.sin(t),
          z + r * 0.21 * Math.cos(t),
          r * 0.04,
          r * 0.04,
          r * 0.04,
          black
        );
      }
  }
}

// Section [span, height, leading z, trailing z, thickness]. Use an asymmetric
// airfoil and close the tip rather than relying on a double-sided sheet.
function wing(m, s, sections, paint, edge = paint) {
  const path = [
    [0, 0],
    [0.035, 0.39],
    [0.23, 0.68],
    [0.72, 0.34],
    [1, 0],
    [0.72, -0.14],
    [0.18, -0.32],
    [0.03, -0.21],
  ];
  let prev;
  for (const [x, y, l, t, h] of sections) {
    const p = path.map(([d, v]) => [s * x, y + v * h, l + (t - l) * d]);
    if (prev)
      for (let i = 0; i < p.length; i++) {
        const j = (i + 1) % p.length;
        m.quad(prev[i], prev[j], p[j], p[i], i === 0 || i === 7 ? edge : paint, [0, i < 4 ? 1 : -1, 0]);
      }
    prev = p;
  }
  for (let i = 2; i < prev.length; i++) m.tri(prev[0], prev[i - 1], prev[i], paint, [s, 0, 0]);
}
function propeller(radius, count, light) {
  const m = new Mesher();
  for (let i = 0; i < count; i++) {
    const a = (i * 2 * Math.PI) / count;
    const pt = (t, w, d) => [
      radius * (t * Math.sin(a) + w * Math.cos(a)),
      radius * (t * Math.cos(a) - w * Math.sin(a)),
      radius * d,
    ];
    const p = [
      [0.07, 0.024],
      [0.38, 0.081],
      [0.76, 0.078],
      [0.93, 0.047],
      [1, 0.027],
    ];
    for (let j = 1; j < p.length; j++) {
      const [v, w] = p[j - 1],
        [t, q] = p[j],
        c = j === 4 ? (light ? black : gold) : light ? alloy : coal;
      for (const f of [-1, 1])
        m.quad(pt(v, -w, 0.015), pt(t, -q, 0.015), pt(t, q, -0.012), pt(v, w, -0.012), c, [0, 0, f]);
    }
  }
  return m.build();
}

// Raised registration strips bend around the tapered tail boom, with squared
// aircraft lettering traced from the side-on photograph.
function registration(m, s, hull) {
  const letters = [
    [
      [
        [0, 0],
        [0, 1],
        [0.65, 0],
        [0.65, 1],
      ],
    ],
    [
      [
        [0.65, 1],
        [0, 1],
        [0, 0.56],
        [0.52, 0.56],
        [0.65, 0.43],
        [0.65, 0.14],
        [0.52, 0],
        [0, 0],
      ],
    ],
    [
      [
        [0.15, 0.52],
        [0, 0.63],
        [0, 0.87],
        [0.15, 1],
        [0.53, 1],
        [0.65, 0.87],
        [0.65, 0.63],
        [0.53, 0.52],
        [0.15, 0.52],
        [0, 0.39],
        [0, 0.13],
        [0.15, 0],
        [0.53, 0],
        [0.65, 0.13],
        [0.65, 0.39],
        [0.53, 0.52],
      ],
    ],
    [
      [
        [0.15, 0],
        [0, 0.14],
        [0, 0.86],
        [0.15, 1],
        [0.51, 1],
        [0.65, 0.86],
        [0.65, 0.14],
        [0.51, 0],
        [0.15, 0],
      ],
    ],
    [
      [
        [0, 1],
        [0.65, 1],
        [0.23, 0],
      ],
    ],
    [
      [
        [0, 0],
        [0, 1],
        [0.51, 1],
        [0.65, 0.86],
        [0.65, 0.64],
        [0.51, 0.5],
        [0, 0.5],
      ],
      [
        [0.31, 0.5],
        [0.65, 0],
      ],
    ],
  ];
  for (const [i, paths] of letters.entries())
    for (const path of paths)
      for (let k = 1; k < path.length; k++) {
        const [a, b] = path[k - 1],
          [c, d] = path[k],
          len = Math.hypot(c - a, d - b);
        const dx = (c - a) / len,
          dy = (d - b) / len;
        const point = (x, y, dir, across) => {
          const z = 1.77 - s * ((i - 2.5) * 0.842 + x - 0.325 + dir * dx * 0.042 - dy * across * 0.075) * 0.284;
          return hull(z, -0.584 + (y + dir * dy * 0.042 + dx * across * 0.075) * 0.565, 0.018);
        };
        for (let n = 0; n < 5; n++) {
          const edge = (j, v) =>
            point(a + ((c - a) * j) / 5, b + ((d - b) * j) / 5, j === 0 ? -1 : j === 5 ? 1 : 0, v);
          m.quad(edge(n, -1), edge(n, 1), edge(n + 1, 1), edge(n + 1, -1), cream, [s, 0, 0]);
        }
      }
}
function family(m, rotors) {
  // Longitudinal stations with an independent roof and belt line.
  const stations = [
    [-3.02, 0.26, 1.37, 0.33, 0.31],
    [-2.91, 0.405, 1.37, 0.415, 0.367],
    [-2.6, 0.465, 1.37, 0.495, 0.393],
    [-1.93, 0.529, 1.37, 0.536, 0.405],
    [-1.76, 0.564, 1.37, 0.527, 0.45],
    [-1.23, 0.594, 1.37, 0.54, 0.803],
    [-1.04, 0.599, 1.37, 0.539, 0.838],
    [-0.12, 0.608, 1.37, 0.54, 0.84],
    [0.25, 0.594, 1.37, 0.535, 0.792],
    [0.84, 0.541, 1.37, 0.491, 0.478],
    [1.17, 0.474, 1.375, 0.459, 0.341],
    [2.63, 0.314, 1.396, 0.327, 0.284],
    [4.32, 0.157, 1.44, 0.213, 0.193],
    [4.86, 0.091, 1.46, 0.128, 0.125],
    [5.04, 0.012, 1.47, 0.034, 0.045],
  ];
  const bands = [
    -1, -0.96, -0.84, -0.68, -0.45, -0.24, -0.1, 0.026, 0.054, 0.108, 0.128, 0.169, 0.3, 0.6, 0.81, 0.92, 0.98, 1,
  ];
  for (const s of [-1, 1]) {
    const out = [s, 0, 0];
    const surface = (z, t, lift = 0) => {
      const i = Math.max(
          1,
          stations.findIndex((r) => r[0] >= z)
        ),
        a = stations[i - 1],
        b = stations[i];
      const u = (z - a[0]) / (b[0] - a[0]);
      const [, w, base, lo, hi] = a.map((v, j) => v + (b[j] - v) * u);
      const round = 1 - Math.pow(Math.abs(t), z < 0.9 ? 3.05 : 2.2);
      return [s * (w * Math.sqrt(Math.max(0, round)) + lift), base + (t < 0 ? lo : hi) * t, z];
    };
    for (let i = 1; i < stations.length; i++) {
      const p = stations[i - 1][0],
        q = stations[i][0];
      for (let j = 1; j < bands.length; j++) {
        const a = bands[j - 1],
          b = bands[j];
        const c =
          b <= -0.68
            ? cream
            : b <= 0.026
              ? p < -1.76
                ? red
                : wine
              : b <= 0.054
                ? cream
                : b <= 0.108
                  ? navy
                  : b <= 0.128
                    ? cream
                    : b <= 0.169
                      ? wine
                      : p < -1.76
                        ? navy
                        : p < -1.23 && a >= 0.3
                          ? glass
                          : cream;
        m.quad(surface(p, a), surface(q, a), surface(q, b), surface(p, b), c, [s, a, 0]);
      }
    }
    registration(m, s, surface);
    const seam = (points, shade, r, lift = 0.006) => {
      for (let i = 1; i < points.length; i++)
        m.beam(surface(...points[i - 1], lift), surface(...points[i], lift), r, r, shade, 5);
    };
    const pane = (points) => {
      const mid = points.reduce(([u, v], [x, y]) => [u + x / points.length, v + y / points.length], [0, 0]);
      const lerp = (a, b, t) => a.map((v, j) => v + (b[j] - v) * t);
      for (let i = 0; i < points.length; i++) {
        const a = points[i],
          b = points[(i + 1) % points.length];
        const pt = (u, v) => surface(...lerp(mid, lerp(a, b, u / 7), v / 5), 0.016);
        for (let u = 0; u < 7; u++)
          for (let v = 0; v < 5; v++) m.quad(pt(u, v), pt(u + 1, v), pt(u + 1, v + 1), pt(u, v + 1), glass, out);
      }
      seam([...points, points[0]], navy, 0.014, 0.024);
      seam(points.slice(1, 4), glint, 0.012, 0.027);
    };
    pane([
      [-1.585, 0.235],
      [-1.18, 0.817],
      [-1.07, 0.861],
      [-0.453, 0.849],
      [-0.406, 0.774],
      [-0.389, 0.23],
    ]);
    pane([
      [-0.302, 0.23],
      [-0.314, 0.814],
      [0.15, 0.795],
      [0.345, 0.675],
      [0.54, 0.415],
      [0.52, 0.229],
    ]);
    pane([
      [0.635, 0.25],
      [0.71, 0.6],
      [0.805, 0.61],
      [1.092, 0.365],
      [1.086, 0.259],
    ]);
    seam(
      [
        [-1.674, 0.227],
        [-1.671, -0.54],
        [-1.555, -0.65],
        [-0.392, -0.649],
        [-0.334, -0.57],
        [-0.337, 0.2],
      ],
      slate,
      0.008
    );
    seam(
      [
        [-0.584, 0.014],
        [-0.424, 0.014],
      ],
      alloy,
      0.019,
      0.019
    );
    seam(
      [
        [-1.744, -0.61],
        [-1.748, 0.2],
        [-1.75, 0.76],
      ],
      black,
      0.009
    );
    for (let j = 0; j < 18; j++) {
      const [x, y, z] = surface(1.17 + j * 0.18, 0.199, 0.005);
      m.box(0.009, 0.012, 0.012, x, y, z, alloy);
    }
    wing(
      m,
      s,
      [
        [0, 2.145, -1.39, 0.19, 0.217],
        [3.37, 2.21, -1.39, 0.18, 0.207],
        [5.29, 2.29, -1.25, -0.18, 0.135],
        [5.48, 2.29, -1.21, -0.255, 0.091],
      ],
      cream,
      white
    );
    m.beam([s * 0.445, 0.944, -1.405], [s * 3.687, 2.19, -0.942], 0.041, 0.038, cream, 9);
    lamp(m, s * 3.69, 2.153, -0.942, 0.156, 0.06, 0.089, cream);
    for (const [a, b] of [
      [
        [s * 0.58, 2.229, -0.191],
        [s * 3.37, 2.285, -0.194],
      ],
      [
        [s * 3.37, 2.285, -0.194],
        [s * 5.42, 2.343, -0.48],
      ],
      [
        [s * 3.37, 2.277, -0.19],
        [s * 3.37, 2.22, 0.173],
      ],
    ])
      m.beam(a, b, 0.008, 0.008, slate, 5);
    wing(
      m,
      s,
      [
        [0.045, 1.49, 3.42, 4.59, 0.119],
        [1.713, 1.49, 3.75, 4.64, 0.066],
        [1.792, 1.49, 3.825, 4.62, 0.043],
      ],
      wine,
      cream
    );
    m.beam([s * 0.11, 1.534, 4.109], [s * 1.77, 1.518, 4.316], 0.012, 0.01, red);
    m.beam([s * 0.42, 0.965, -0.115], [s * 1.058, 0.248, 0.124], 0.074, 0.052, cream, 8);
    wheel(m, s * 1.064, 0.125, 0.208, s * 1.026, 0.309, 0.111, s);
    lamp(m, s * 0.215, 1.415, -3.011, 0.165, 0.072, 0.063, black);
    m.box(0.063, 0.065, 0.083, s * 0.347, 1.245, -2.932, white);
  }
  m.extrude(
    [
      [2.75, 1.64],
      [3.67, 1.872],
      [4.46, 2.772],
      [5.213, 2.772],
      [4.844, 1.48],
    ],
    -0.051,
    0.051,
    cream
  );
  m.extrude(
    [
      [4.371, 1.48],
      [4.875, 2.77],
      [5.217, 2.77],
      [4.846, 1.458],
    ],
    -0.056,
    0.056,
    wine
  );
  m.extrude(
    [
      [4.21, 1.519],
      [4.751, 2.749],
      [4.801, 2.749],
      [4.277, 1.516],
    ],
    -0.057,
    0.057,
    navy
  );
  m.beam([0, 2.192, -0.32], [0, 2.745, -0.114], 0.013, 0.004, alloy);
  lamp(m, 0, 2.813, 4.66, 0.058, 0.069, 0.058, red);
  wheel(m, 0, -2.386, 0.183, 0, 0.914, -2.212, 1);
  m.box(0.27, 0.074, 0.107, 0, 0.731, -2.241, slate);
  lamp(m, 0, 1.36, -2.994, 0.37, 0.38, 0.061, wine);
  m.beam([0, 1.373, -3.003], [0, 1.373, -3.117], 0.174, 0.174, alloy, 24);
  m.loft(
    [
      [0, 0.18, 0.18],
      [0.091, 0.17, 0.17],
      [0.254, 0.093, 0.093],
      [0.302, 0.019, 0.019],
    ],
    24,
    navy,
    M(0, 1.373, -3.133, -Math.PI / 2)
  );
  rotors.push([0, 1.373, -3.12, 0.921, 2]);
}
function visitors(m, id, parked, rotors) {
  const wingOnly = id === 'wing',
    dart = id === 'dart',
    small = id === 'falcon',
    cargo = id === 'cargo',
    civil = id === 'twin';
  const long = cargo || civil,
    body = small ? grey : dart || wingOnly ? coal : cargo ? slate : white;
  const tube = (rings, x, y, c) => m.loft(rings, 28, c, M(x, y, 0, Math.PI / 2));
  const fin = (s, x, y, z, h, w, c, lean) => {
    const p = [
      [x, y, z],
      [x + lean, y + h, z + w * 0.52],
      [x + lean, y + h, z + w * 0.87],
      [x, y, z + w],
    ];
    for (const d of [-1, 1]) {
      const q = p.map(([u, v, t]) => [s * (u + 0.059 * d), v, t]);
      m.quad(...q, c, [s * d, 0, 0]);
      m.beam(q[1], q[2], 0.072, 0.072, civil ? navy : small ? gold : grey);
    }
    m.beam([s * x, y, z], [s * (x + lean), y + h, z + w * 0.52], 0.092, 0.05, c);
  };
  if (civil)
    tube(
      [
        [-19, 0.084, 0.084],
        [-18.41, 0.983, 0.734],
        [-17.36, 1.51, 1.37],
        [-15.18, 1.89, 1.955],
        [-12, 1.98, 2.02],
        [11, 1.98, 2.02],
        [15, 1.377, 1.43, -0.49],
        [19.62, 0.117, 0.118, -1.63],
      ],
      0,
      4.13,
      white
    );
  if (cargo)
    tube(
      [
        [-14.82, 0.39, 0.46],
        [-13.4, 1.57, 1.41],
        [-11.35, 2.11, 2.103],
        [-9, 2.214, 2.296],
        [6.14, 2.21, 2.296],
        [10, 1.597, 1.345, -0.93],
        [15.42, 0.275, 0.29, -2.15],
      ],
      0,
      3.429,
      slate
    );
  if (small || dart) {
    const len = dart ? 16 : 8.9;
    tube(
      [
        [-len, 0.026, 0.028],
        [-0.67 * len, 0.497, 0.518],
        [-0.39 * len, 0.806, 0.774],
        [0, 1.142, 1.034],
        [0.42 * len, 1.25, 0.871],
        [len * 0.97, 0.545, 0.383],
      ],
      0,
      2.133,
      body
    );
    lamp(m, 0, 2.752, -0.4 * len, 0.606, 0.709, 2.143, small ? color(0x98613d) : glass);
    lamp(m, 0, 2.762, -0.309 * len, 0.628, 0.72, 0.108, body);
    lamp(m, 0, 2.54, -0.114 * len, 0.698, 0.748, 0.18 * len, body);
  }
  if (wingOnly) {
    lamp(m, 0, 2.581, -1.874, 3.371, 1.349, 7.12, coal);
    lamp(m, 0, 3.37, -4.594, 1.424, 0.83, 2.479, coal);
  }
  for (const s of [-1, 1]) {
    if (long) {
      const z = cargo ? -12.4 : -16.77,
        y = cargo ? 4.414 : 4.831;
      m.box(1.795, 0.592, 0.151, s * 0.818, y, z, glass, -0.25, -s * 0.558);
      m.box(0.131, 0.577, 1.696, s * 1.647, y, z + 1.256, glass, 0, -s * 0.249);
      m.box(
        0.054,
        0.301,
        20,
        s * (cargo ? 2.205 : 1.979),
        cargo ? 3.348 : 4.219,
        cargo ? -3 : -1.67,
        cargo ? grey : orange
      );
      for (let i = 0; i < (cargo ? 6 : 33); i++) {
        const u = (cargo ? -8.13 : -12.263) + i * (cargo ? 2.473 : 0.683);
        if (!cargo && i === 16) continue;
        lamp(m, s * (cargo ? 2.13 : 1.89), y - 0.234, u, 0.074, 0.225, 0.172, glass);
      }
      if (civil)
        for (const u of [-13.3, -1.32, 10.7]) {
          m.box(0.054, 1.94, 0.991, 1.966 * s, 4.05, u, alloy);
          m.box(0.06, 1.839, 0.885, 1.971 * s, 4.05, u, white);
          m.box(0.063, 0.442, 0.274, 1.976 * s, 4.51, u, glass);
        }
      if (s === 1) fin(s, 0, 5.26, 9, 7, 8.97, cargo ? slate : orange, 0);
      wing(
        m,
        s,
        cargo
          ? [
              [0, 5.497, -3.945, 2.25, 0.993],
              [9, 5.48, -3.832, 2.24, 0.91],
              [20.133, 5.171, -2.644, 0.473, 0.33],
            ]
          : [
              [0, 3, -4.86, 4.325, 0.949],
              [7, 3.457, -1.478, 4.128, 0.658],
              [17.65, 4.971, 4.933, 6.719, 0.229],
              [18.838, 7.141, 5.91, 6.732, 0.068],
            ],
        cargo ? slate : alloy,
        grey
      );
      wing(
        m,
        s,
        [
          [0.16, 5.53, 10, 15.91, 0.44],
          [7.711, 6.541, 13.86, 15.912, 0.164],
        ],
        body,
        alloy
      );
      for (const a of cargo ? [5.04, 10.736] : [6.543]) {
        const x = a * s,
          y = cargo ? 4.762 : 2.015,
          z = cargo ? -5.114 : -3.92,
          r = cargo ? 0.654 : 1.126;
        tube(
          [
            [z, r * 0.931, r * 0.931],
            [z + 0.586, r, r],
            [z + 3.62, 0.779 * r, 0.779 * r],
            [z + 5.02, 0.456 * r, 0.456 * r],
          ],
          x,
          y,
          cargo ? slate : orange
        );
        m.box(0.392, 1.3, 3.38, x, y + 0.965, z + 2.123, body);
        m.beam([x, y, z + 0.01], [x, y, z - 0.038], r * 0.828, r * 0.828, black, 22);
        m.beam([x, y, z - 0.039], [x, y, z - 0.605], r * 0.302, 0.079, alloy, 14);
        if (cargo) rotors.push([x, y, z - 0.148, 2.03, 4]);
        else
          for (let i = 0; i < 18; i++) {
            const a = (i * Math.PI) / 9;
            m.beam(
              [x, y, z - 0.056],
              [x + 0.88 * Math.sin(a), y + 0.88 * Math.cos(a), z - 0.056],
              0.077,
              0.041,
              slate
            );
          }
      }
      if (cargo) lamp(m, s * 1.993, 2.275, 0.233, 0.985, 1.037, 4.556, slate);
    } else if (wingOnly) {
      wing(
        m,
        s,
        [
          [0, 2.444, -9.86, 7.2, 2.345],
          [4.16, 2.628, -6.231, 3.398, 1.762],
          [8.42, 2.427, -2.592, 7.418, 1.34],
          [12.423, 2.276, 0.934, 3.666, 0.695],
          [17.13, 2.153, 5.042, 7.695, 0.457],
          [20.533, 2.146, 7.613, 8.171, 0.187],
          [26, 2.064, 11.767, 11.86, 0.054],
        ],
        coal,
        slate
      );
      m.box(1.128, 0.475, 0.342, s * 0.59, 3.638, -6.697, glass, -0.728, -s * 0.273);
      lamp(m, s * 3.51, 3.157, -1.484, 1.402, 0.788, 4.093, coal);
      m.box(2.286, 0.431, 1.194, s * 3.562, 3.579, -4.232, black, 0.204);
      m.box(2.464, 0.21, 1.496, s * 3.52, 3.412, 1.917, black, 0.213);
    } else {
      const x = (dart ? 5.012 : 1.057) * s,
        y = 2.053,
        z = dart ? -4.914 : -1.045,
        r = dart ? 1.24 : 0.671;
      wing(
        m,
        s,
        dart
          ? [
              [0.03, 2.194, -15.659, 15.676, 0.37],
              [1.517, 2.136, -5.171, 15.151, 0.51],
              [5.305, 2.07, 0.296, 14.322, 0.517],
              [11.912, 2.02, 10.64, 12.412, 0.19],
            ]
          : [
              [0.24, 2.367, -5.48, 4.689, 0.584],
              [2.023, 2.312, -2.169, 4.241, 0.386],
              [6.49, 2.19, 2.39, 3.716, 0.112],
            ],
        body,
        slate
      );
      tube(
        [
          [z, r * 0.784, r * 0.784],
          [z + 1.38, r, r],
          [dart ? 11.719 : 5.293, r, r],
          [dart ? 15.15 : 7.58, 0.795 * r, 0.795 * r],
        ],
        x,
        y,
        body
      );
      m.beam([x, y, z], [x, y, z - 0.137], 0.743 * r, 0.743 * r, black, 18);
      m.beam([x, y, z - 0.145], [x, y, z - (dart ? 3.19 : 0.221)], 0.641 * r, 0.039, slate, 16);
      const end = dart ? 15.151 : 7.581;
      m.beam([x, y, end - 0.12], [x, y, end + 0.114], 0.84 * r, 0.736 * r, slate, 18);
      m.beam([x, y, end + 0.115], [x, y, end + 0.12], 0.63 * r, 0.63 * r, black, 16);
      fin(
        s,
        Math.abs(x),
        2.61,
        dart ? 8.36 : 3.246,
        dart ? 3.261 : 2.487,
        dart ? 6.451 : 4.477,
        body,
        dart ? -1.021 : 1.29
      );
      if (small)
        wing(
          m,
          s,
          [
            [0.49, 2.063, 4.661, 8.361, 0.297],
            [3.911, 2.033, 6.326, 8.433, 0.073],
          ],
          grey
        );
    }
    if (parked) {
      const x = s * (long ? 3.114 : wingOnly ? 4 : dart ? 4.742 : 1.62),
        z = dart ? 7 : long ? 2.623 : 2.021;
      wheel(m, x, z, long ? 0.57 : 0.39, x, long ? 3.04 : 2.09, z - 0.17, s);
      if (long || wingOnly) wheel(m, x - 0.456 * s, z, 0.53, x, long ? 3 : 2, z, s);
    }
  }
  if (parked)
    wheel(
      m,
      0,
      civil ? -14 : cargo ? -9 : dart ? -7 : -4.2,
      long ? 0.427 : 0.28,
      0,
      long ? 3.176 : 2.07,
      long ? -10 : -3.87,
      1
    );
}

const JET_PLUMES = {
  dart: { nozzles: [[-5.012, 2.053, 15.16], [5.012, 2.053, 15.16]], r: 0.62, afterburner: true },
  falcon: { nozzles: [[-1.057, 2.053, 7.59], [1.057, 2.053, 7.59]], r: 0.38, afterburner: true },
  twin: { nozzles: [[-6.543, 2.015, 1.12], [6.543, 2.015, 1.12]], r: 0.46, afterburner: false },
  wing: { nozzles: [[-3.52, 3.412, 2.67], [3.52, 3.412, 2.67]], r: 0.36, afterburner: false },
  jumbo: { nozzles: [[-10.9, 3.28, -1.62], [10.9, 3.28, -1.62], [-20.79, 4.04, 5.55], [20.79, 4.04, 5.55]], r: 0.62, afterburner: false },
};

export function aircraft(spec, parked = false) {
  const root = new THREE.Group(),
    m = new Mesher(),
    pivots = [];
  if (spec.id === 'sky') family(m, pivots);
  else if (spec.id !== 'jumbo') visitors(m, spec.id, parked, pivots);
  const paint = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 72, specular: 0x626b75 });
  const body = new THREE.Mesh(spec.id === 'jumbo' ? airlinerGeometry(parked, true) : m.build(), paint);
  root.add(body);
  root.name = spec.name;
  const positions = {
    sky: [5.478, 2.303, -1.092, 2.875, 4.662],
    jumbo: [32.916, 10.71, 13.113, 19.898, 33.68],
    twin: [18.802, 7.142, 6.342, 12.285, 15.794],
    cargo: [20.126, 5.23, -2.43, 12.26, 15.83],
    falcon: [6.479, 2.207, 2.618, 3.192, 0.831],
    wing: [25.747, 2.09, 11.573, 3.612, 2.31],
    dart: [11.876, 2.012, 10.854, 3.144, 3.46],
  };
  const [wingX, wingY, wingZ, topY, topZ] = positions[spec.id];
  const bulbs = new Mesher(),
    radius = spec.span * 0.0065;
  for (const side of [-1, 1])
    lamp(bulbs, side * wingX, wingY, wingZ, radius, radius * 0.65, radius, side < 0 ? red : color(0x3ad5a4));
  const markers = new THREE.Mesh(bulbs.build(), new THREE.MeshBasicMaterial({ vertexColors: true }));
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.88, 9, 6),
    new THREE.MeshBasicMaterial({ color: 0xff5e36 })
  );
  beacon.position.set(0, topY, topZ);
  beacon.visible = false;
  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xf4f9ff });
  const strobeGeo = new THREE.SphereGeometry(radius * 0.72, 7, 5);
  const strobes = [-1, 1].map((side) => {
    const s = new THREE.Mesh(strobeGeo, strobeMat);
    s.position.set(side * wingX, wingY, wingZ);
    s.visible = false;
    return s;
  });
  const plumeSpec = JET_PLUMES[spec.id];
  let plumes = null;
  if (plumeSpec) {
    const coneGeo = new THREE.CylinderGeometry(plumeSpec.r * 0.85, plumeSpec.r * 0.06, 1, 12, 1, true);
    coneGeo.translate(0, -0.5, 0);
    coneGeo.rotateX(Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({
      color: plumeSpec.afterburner ? 0xff7b28 : 0xffa652,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: plumeSpec.afterburner ? 0xcbe8ff : 0xffe4b8,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    });
    const cones = plumeSpec.nozzles.map(([nx, ny, nz]) => {
      const outer = new THREE.Mesh(coneGeo, outerMat);
      outer.position.set(nx, ny, nz);
      outer.visible = false;
      const inner = new THREE.Mesh(coneGeo, innerMat);
      inner.position.set(nx, ny, nz);
      inner.visible = false;
      root.add(outer, inner);
      return { outer, inner };
    });
    plumes = { ...plumeSpec, outerMat, innerMat, cones };
  }
  root.add(markers, beacon, ...strobes);
  const rotors = pivots.map(([x, y, z, r, count]) => {
    const prop = new THREE.Mesh(propeller(r, count, count === 2), paint);
    prop.position.set(x, y, z);
    prop.rotation.z = 0.67;
    root.add(prop);
    const disc = new THREE.Mesh(
      new THREE.RingGeometry(r * 0.139, r, 52),
      new THREE.MeshBasicMaterial({
        color: 0x393735,
        opacity: 0.104,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    disc.position.copy(prop.position);
    disc.visible = false;
    root.add(disc);
    return { prop, disc };
  });
  return {
    root,
    body,
    rotors,
    update(time, power, night, still, elapsed = 0, boost = false) {
      const pulse = elapsed % 1.52;
      beacon.visible = power > 0.15 && (still || pulse < 0.15 || (pulse > 0.24 && pulse < 0.34));
      const strobeOn = power > 0.35 && !still && pulse > 0.44 && pulse < 0.52;
      for (const s of strobes) s.visible = strobeOn;
      paint.emissive.setRGB(0.064 * night, 0.074 * night, 0.093 * night);
      if (plumes) {
        const thrust = (!still && power > 0.22) ? Math.min(1.4, Math.max(0, power - 0.18) * (boost ? 1.45 : 1.0)) : 0;
        const flicker = 0.9 + 0.14 * Math.sin(elapsed * 47.0 + time * 3.0);
        const len = (plumes.afterburner ? 5.2 : 2.1) * thrust * flicker;
        const show = len > 0.18;
        plumes.outerMat.opacity = Math.min(0.82, 0.25 + 0.48 * thrust);
        plumes.innerMat.opacity = Math.min(0.92, 0.3 + 0.58 * thrust);
        for (const { outer, inner } of plumes.cones) {
          outer.visible = show;
          inner.visible = show && thrust > 0.35;
          if (show) {
            outer.scale.set(0.92 + 0.18 * thrust, 0.92 + 0.18 * thrust, len);
            inner.scale.set(0.55, 0.55, len * 0.62);
          }
        }
      }
      for (const { prop, disc } of rotors) {
        disc.visible = power > 0.22;
        prop.visible = !disc.visible || !still;
        prop.rotation.z = still ? 0.37 : time;
      }
    },
  };
}
export function disposeAircraft(group) {
  const resources = new Set();
  group.traverse((o) => {
    if (o.geometry) resources.add(o.geometry);
    if (o.material) resources.add(o.material);
  });
  for (const res of resources) res.dispose();
}
