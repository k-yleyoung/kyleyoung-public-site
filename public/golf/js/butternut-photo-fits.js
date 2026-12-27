import { SURFACE } from './config.js';

export const BUTTERNUT_AVENUE_ID = 2900102100;
export const BUTTERNUT_GARAGE_ID = 2277943887;
const northJunction = [2814.10, 3455.14];

// Centreline and apron from the registered 2023–24 Missouri orthophoto. Free
// end is the transition to the single property driveway visible in the aerial.
const lane = [
  northJunction, [2815.49, 3458.80], [2815.29, 3463.46], [2815.00, 3474.23],
  [2815.44, 3481.74], [2816.68, 3488.90], [2818.28, 3496.53], [2819.28, 3502.82],
  [2820.55, 3509.40], [2822.26, 3517.51], [2823.76, 3525.24], [2824.88, 3531.97],
  [2826.79, 3537.28], [2829.36, 3541.16],
];
const laneWidth = 4.70;
const whiteTrim = '#d1caba';
const blankFaces = ['front', 'right', 'back', 'left'];
const siding = {
  form: 'ranch', wall: 'siding', roof: 'gable', roofMaterial: 'shingle',
  porch: 'none', garage: { type: 'none' }, shrubs: 'none', chimney: 'none', details: [],
};

// Absolute eaves and ridges were fitted to the final 3DEP returns above the
// registered footprint. The low western ridge is perpendicular to the house.
const GARAGE_ROOFS = [
  {
    c: [2844.91, 3496.82], w: 10.62, d: 14.51, angle: -0.022, ridgeDir: -0.022,
    type: 'gable', continuous: true, datum: 225.933,
    eave: 2.76, eaves: [4.35, 2.76], ridge: 5.79, ridgeAt: [2848.37, 3496.67],
  },
  {
    c: [2834.42, 3498.39], w: 6.42, d: 7.67, angle: 1.5488, ridgeDir: 1.5488,
    type: 'gable', continuous: true, datum: 225.558,
    eave: 2.98, eaves: [2.98, 3.50], ridge: 4.29, ridgeAt: [2834.38, 3499.21],
  },
];

const garageApproaches = [
  {
    material: 'gravel',
    path: [[2820.98, 3499.38], [2822.90, 3499.34], [2825.13, 3498.74], [2826.31, 3498.72]],
    widths: [6.89, 6.36, 6.64, 6.93],
  },
  {
    material: 'concrete',
    path: [[2825.88, 3498.72], [2828.49, 3498.67], [2831.20, 3498.47]],
    widths: [7.00, 7.17, 7.37], joints: 1.55,
  },
];

const GARAGE = {
  front: -1.595,
  height: 3.22,
  ridge: 5.79,
  roofParts: GARAGE_ROOFS,
  driveways: garageApproaches,
  style: { ...siding, wallColour: '#b7b9ab', trim: whiteTrim, roofColour: '#646a64', ridge: 'toward-street' },
  fit: {
    surveyedRoofOutline: true,
    mailbox: false,
    blankFaces,
    foundation: { material: 'concrete', colour: '#a69985' },
    features: [
      { kind: 'garage-door', face: 'front', u: .543, wallAt: [2831.19, 3497.20], w: 2.93, h: 2.12,
        sill: 225.48, openDepth: 4.30, colour: '#2c2c27', panel: 'flush' },
      { kind: 'garage-door', face: 'front', u: .842, wallAt: [2831.27, 3500.55], w: 2.90, h: 2.10,
        sill: 225.51, openDepth: 4.15, colour: '#2c2e27', panel: 'flush' },
      { kind: 'window', face: 'back', u: .43, w: 1.46, h: .92, y: 1.05, style: 'picture', layout: 'double-vertical' },
    ],
  },
};

const WEST_GARDEN_HOUSE_ID = 2448182420;
const WEST_GARDEN_HOUSE = {
  front: 1.385,
  height: 3.20,
  ridge: 4.44,
  roofParts: [{
    c: [2779.48, 3496.91], w: 18.49, d: 10.58, angle: 1.3903, ridgeDir: 1.3903,
    type: 'gable', continuous: true, datum: 223.552,
    eave: 3.20, eaves: [3.66, 3.20], ridge: 4.442, ridgeAt: [2779.726, 3498.152],
  }],
  style: { ...siding, wallColour: '#f0ede1', trim: '#d9d9ce', roofColour: '#b7c6cf', roofMaterial: 'metal',
    ridge: 'toward-street' },
  fit: {
    surveyedRoofOutline: true,
    blankFaces: ['front', 'left'],
    features: [
      { kind: 'window', face: 'left', u: .21, w: 1.02, h: .81, y: .96, style: 'picture', frame: '#4e4d47' },
      { kind: 'window', face: 'left', u: .37, w: 1.18, h: .85, y: .98, style: 'picture', frame: '#645e58' },
      { kind: 'window', face: 'left', u: .61, w: 1.01, h: .78, y: .99, style: 'picture', frame: '#5f5b53' },
      // 0761: the street side stands a storey lower. Brick, a double door and the garage under white siding.
      { kind: 'cladding', face: 'right', u0: .03, u1: .67, y0: -1.1, y1: 1.1, colour: '#8d5443', material: 'brick' },
      { kind: 'cladding', face: 'right', u0: .7, u1: .97, y0: -1.1, y1: 1.12, colour: '#e4e4de', material: 'siding' },
      { kind: 'window', face: 'right', u: .28, w: 1.5, h: 1.1, y: -.35, style: 'picture' },
      { kind: 'door', face: 'right', u: .53, w: 1.7, h: 2.0, colour: '#ecece6', floorOffset: -1.0 },
      ...[.2, .5, .7, .88].map((u, i) => ({ kind: 'window', face: 'right', u, w: i % 2 ? 1.5 : 1.9, h: 1.0, y: 1.75,
        panes: [2, 1], frame: '#6a5a4c', shutters: '#5d5148' })),
      ...[.27, .72].map(u => ({ kind: 'window', face: 'back', u, w: 1.3, h: .95, y: 1.75, panes: [2, 1], frame: '#6a5a4c' })),
    ],
  },
};

function fixture(kind, x, z, values = {}) {
  return { type: 'butternut-detail', kind, x, z, ...values };
}

const SHOULDER_GRAVEL = {
  material: 'gravel', traction: 'path', colour: '#afa58e', lift: .042,
  poly: [[2821.89, 3503.17], [2824.41, 3503.82], [2825.88, 3505.10], [2826.80, 3512.34],
    [2827.60, 3517.80], [2825.68, 3519.16], [2824.08, 3517.84], [2822.98, 3512.58], [2822.28, 3507.91]],
};

const DETAILS = [
  fixture('garden', 2808.13, 3508.76),
  fixture('wire-fence', 2812.92, 3504.41, { path: [
    [2811.90, 3493.85], [2812.68, 3499.28], [2813.16, 3504.41], [2813.82, 3509.66], [2814.17, 3512.54],
  ] }),
  fixture('bare-tree', 2799.94, 3497.82),
  fixture('parked-motorhome', 2824.89, 3510.45, { heading: -.154, length: 9.75, width: 2.54, height: 3.21 }),
];

// Separate canopy rises from the 3DEP returns. Ovals are measured in the
// registered leafy texture and kept centred on the visible trunks.
const CROWNS = [
  [2829.32, 3506.91, 17.64, 5.86, 7.20, 5.49, 122, 4.30],
  [2835.94, 3481.75, 19.40, 6.28, 6.96, 5.67, 152, 4.92],
  [2824.35, 3482.06, 17.49, 5.43, 7.78, 4.85, 92, 4.49],
  [2821.76, 3473.98, 16.51, 4.17, 5.37, 4.57, 119, 4.88],
  [2842.43, 3504.52, 19.00, 6.40, 7.81, 6.22, 16, 5.63],
  [2803.29, 3496.43, 17.80, 5.73, 7.97, 5.31, 56, 4.80],
  [2798.88, 3528.32, 22.19, 7.96, 10.23, 7.27, 130, 4.77],
  [2807.62, 3522.28, 4.62, 2.12, 2.82, 1.74, 79, 0.58],
  [2812.42, 3518.56, 2.85, 1.37, 1.74, 1.17, 157, 0.31],
  [2811.86, 3529.38, 6.37, 2.94, 3.36, 1.92, 135, 0.79],
  [2786.75, 3529.63, 4.83, 2.31, 3.52, 2.11, 163, 0.42],
];
const EVERGREEN = [2818.58, 3533.89, 10.58, 3.82, 1];
const SUPERSEDED_TREES = [[2823.5, 3488.5], [2800.5, 3498.5], [2804.5, 3490.5], [2805.5, 3536.5]];

export function withButternutPhotoFits(area) {
  if (!area.buildings.some(row => row.id === BUTTERNUT_GARAGE_ID)) return area;
  const anchor = area.junctions.findIndex(([x, z]) => x === northJunction[0] && z === northJunction[1]);
  if (anchor < 0 || area.maxZ <= lane.at(-1)[1]) return area;
  const road = {
    id: BUTTERNUT_AVENUE_ID, name: 'Butternut Avenue', kind: 'residential',
    pts: lane, a: anchor, b: area.junctions.length, lanes: 2, width: laneWidth, speed: 7.5,
    oneway: false, surface: 'asphalt', kerb: 'none', sidewalk: 'none', markings: 'none', lights: false,
    poles: false, turnLane: false, vergeProfile: 'worn-seal',
  };
  return {
    ...area,
    junctions: [...area.junctions, lane.at(-1)],
    roads: [...area.roads, road],
    buildings: area.buildings.map(row => {
      const correction = row.id === BUTTERNUT_GARAGE_ID ? GARAGE : row.id === WEST_GARDEN_HOUSE_ID ? WEST_GARDEN_HOUSE : null;
      if (!correction) return row;
      return { ...row, ...correction, style: { ...row.style, ...correction.style, source: 'seen' },
        fit: { ...row.fit, ...correction.fit } };
    }),
    treeCrownProfiles: [...(area.treeCrownProfiles ?? []), ...CROWNS],
    features: {
      ...area.features,
      butternutDetails: [...(area.features?.butternutDetails ?? []), ...DETAILS],
      surveyedPavement: [...(area.features?.surveyedPavement ?? []), SHOULDER_GRAVEL],
    },
  };
}

export function withButternutPhotoSurface(area, original) {
  const road = area.roads.find(row => row.id === BUTTERNUT_AVENUE_ID);
  if (!road) return original;
  const { x0, z0, w, h, cell } = area.surface;
  const surface = original.slice();
  const radius = road.width / 2;
  for (let i = 1; i < road.pts.length; i++) {
    const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i];
    const dx = bx - ax, dz = bz - az, span2 = dx * dx + dz * dz;
    const col0 = Math.max(0, Math.floor((Math.min(ax, bx) - radius - x0) / cell));
    const col1 = Math.min(w - 1, Math.floor((Math.max(ax, bx) + radius - x0) / cell));
    const row0 = Math.max(0, Math.floor((Math.min(az, bz) - radius - z0) / cell));
    const row1 = Math.min(h - 1, Math.floor((Math.max(az, bz) + radius - z0) / cell));
    for (let j = row0; j <= row1; j++) for (let k = col0; k <= col1; k++) {
      const x = x0 + (k + .5) * cell - ax, z = z0 + (j + .5) * cell - az;
      const t = Math.max(0, Math.min(1, (x * dx + z * dz) / span2));
      if (Math.hypot(x - dx * t, z - dz * t) >= radius) continue;
      const index = j * w + k;
      if (surface[index] === SURFACE.ROUGH || surface[index] === SURFACE.PATH) surface[index] = SURFACE.ROAD;
    }
  }
  return surface;
}

export function withButternutPhotoTrees(area, trees) {
  if (!area.roads.some(road => road.id === BUTTERNUT_AVENUE_ID)) return trees;
  const retained = [];
  for (let i = 0; i < trees.length; i += 5) {
    if (!SUPERSEDED_TREES.some(([x, z]) => trees[i] === x && trees[i + 1] === z)) retained.push(i);
  }
  const additions = [...CROWNS.map(row => [...row.slice(0, 4), 0]), EVERGREEN];
  const expanded = new Float32Array(5 * (retained.length + additions.length));
  retained.forEach((i, j) => expanded.set(trees.subarray(i, i + 5), j * 5));
  additions.forEach((row, i) => expanded.set(row, 5 * (retained.length + i)));
  return expanded;
}
