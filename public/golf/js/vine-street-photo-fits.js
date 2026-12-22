import { hasChillicotheCivicMap } from './civic-geometry.js';
import { SURFACE, groundCopy } from './config.js';

export const VINE_STREET_ID = 18570350;
export const VINE_FOUR_BAY_ID = 1002702879;

const EAST_FRONT = Math.PI / 2 + 0.016;
const BLANK_FACES = ['front', 'back', 'left', 'right'];

// Open statewide orthophoto control points along the block between First and Second.
// The longitudinal seam separates the brick from the concrete on the east side.
const VINE_LENGTH = [[436.40, 2329.90], [436.15, 2327.3], [436.12, 2318.6],
  [436.12, 2296.0], [435.98, 2277.0], [435.97, 2258.3], [436.06, 2247.85], [436.30, 2241.40]];
const ROAD_SECTIONS = VINE_LENGTH.map(([x, z]) => [[x - 3.92, z], [x + 3.92, z]]);
const WEST_WALKS = [
  [[426.2, 2294.0], [426.16, 2284.0], [425.98, 2271.13]],
  [[425.90, 2254.25], [425.90, 2253.1], [426.48, 2248.3]],
].map(path => ({
  kind: 'sidewalk', road: VINE_STREET_ID,
  sections: path.map(([x, z]) => [[x - .545, z], [x + .545, z]]),
}));
const CURBS = [
  { path: [[434.05, 2326.2], [432.98, 2324.0], [432.24, 2320.3], [432.20, 2318.7]], side: -1 },
  { path: [[432.20, 2310.1], [432.20, 2304.4], [432.19, 2301.1]], side: -1 },
  { path: [[432.19, 2291.4], [432.07, 2286.5], [432.01, 2279.9], [432.03, 2271.05]], side: -1 },
  { path: [[432.07, 2254.52], [432.18, 2250.53], [431.45, 2247.44]], side: -1 },
  { path: [[439.02, 2326.6], [439.78, 2324.0], [440.07, 2318.9], [440.07, 2305.5], [440.06, 2290.10]], side: 1 },
  { path: [[439.91, 2253.2], [440.01, 2250.2], [440.91, 2247.56]], side: 1 },
];

const paved = (material, colour, poly, lift) => ({ material, colour, poly, lift, traction: 'path' });
const PAVEMENT = [
  paved('gravel', '#c4bca7', [[424.88, 2324.05], [425.17, 2300.42], [426.32, 2294.24],
    [432.19, 2294.46], [432.14, 2291.2], [418.05, 2292.74], [418.32, 2295.63],
    [425.55, 2296.19], [428.3, 2301.05], [427.55, 2318.42], [426.53, 2324.06]], .045),
  paved('gravel', '#c6beab', [[410.2, 2269.93], [410.45, 2255.55], [418.28, 2253.4],
    [425.4, 2252.91], [426.20, 2270.01], [420.98, 2272.75]], .055),
  paved('concrete', '#d9d4c8', [[409.08, 2269.25], [409.32, 2255.04], [410.68, 2255.03],
    [410.47, 2270.3]], .079),
  paved('concrete', '#cfc9ba', [[426.28, 2271.24], [425.85, 2254.24], [432.36, 2254.48],
    [432.32, 2270.91]], .094),
  paved('concrete', '#c6c1b5', [[424.87, 2318.69], [424.99, 2310.36], [432.18, 2310.06],
    [432.20, 2318.78]], .080),
  paved('concrete', '#ccc5b8', [[424.91, 2309.98], [425.13, 2297.2], [425.81, 2297.21],
    [425.60, 2310.08]], .062),
  paved('concrete', '#d4cfc3', [[439.96, 2289.8], [439.93, 2254.77], [448.92, 2254.99],
    [448.62, 2263.65], [447.8, 2279.61], [446.93, 2287.92]], .075),
  paved('concrete', '#cbc5b9', [[420.9, 2280.36], [425.91, 2280.48], [425.89, 2281.53],
    [420.89, 2281.4]], .081),
];

const baseStyle = {
  source: 'seen', form: 'ranch', storeys: 1, wall2: null,
  porch: 'none', chimney: 'none', shrubs: 'none', details: [], garage: { type: 'none' },
};
const workshopStyle = {
  ...baseStyle, wall: 'metal', wallColour: '#d4d5cf', trim: '#d4d3ca',
  roof: 'gable', roofColour: '#a6aeb0', roofMaterial: 'metal', ridge: 'along-street',
};

const WEST_SHOP = {
  kind: 'industrial',
  front: EAST_FRONT,
  style: {
    ...workshopStyle, wall: 'weathered-concrete', wallColour: '#c0bcb2', trim: '#d4cfc3',
    wall2: { where: 'gables', material: 'metal', colour: '#c4c8c6' },
    roofColour: '#a6afaf', ridge: 'toward-street',
  },
  fit: {
    blankFaces: BLANK_FACES,
    foundation: { material: 'concrete', colour: '#aaa294' },
    features: [
      { kind: 'garage-door', face: 'front', u: .345, wallAt: [424.93, 2313.14], w: 3.18, h: 3.03, panel: 'flush', colour: '#d0cec4' },
      { kind: 'door', face: 'front', u: .496, wallAt: [425.0, 2308.01], w: 0.95, h: 2.03, colour: '#35465a' },
      { kind: 'window', face: 'front', u: .580, wallAt: [425.05, 2305.1], w: .94, h: 1.74, y: .68,
        panes: [2, 4], frame: '#65625a' },
      { kind: 'window', face: 'front', u: .656, wallAt: [425.08, 2302.52], w: .72, h: 1.32, y: .85,
        panes: [2, 3], frame: '#625f56' },
    ],
  },
};

const WHITE_HOUSE = {
  front: EAST_FRONT, roof: 'gable',
  roofParts: [
    { c: [410.11, 2280.11], w: 13.69, d: 9.27, angle: EAST_FRONT, ridgeDir: EAST_FRONT,
      datum: 235.90, eave: 3.38, eaves: [3.20, 3.45], ridge: 5.48, ridgeAt: [410.11, 2279.78],
      type: 'gable', continuous: true },
    { c: [415.59, 2280.09], w: 9.26, d: 8.04, angle: .016, ridgeDir: .016,
      datum: 235.90, eave: 3.39, eaves: [3.29, 3.50], ridge: 5.50, ridgeAt: [415.15, 2280.09],
      type: 'gable', continuous: true },
  ],
  style: {
    ...baseStyle, wall: 'siding', wallColour: '#e4e4db', trim: '#ede9de',
    roof: 'gable', roofColour: '#888071', roofMaterial: 'shingle', chimney: 'brick',
  },
  fit: {
    blankFaces: BLANK_FACES, mailbox: false,
    features: [
      { kind: 'door', face: 'front', u: .739, w: .93, h: 2.02, colour: '#663f39' },
      { kind: 'window', face: 'front', u: .49, w: .72, h: 1.29, y: .81, style: 'double-hung' },
      { kind: 'window', face: 'front', u: .884, w: .74, h: 1.31, y: .80, style: 'double-hung' },
      { kind: 'window', face: 'right', u: .275, wallAt: [414.85, 2275.9], w: .63, h: 1.19, y: .86, style: 'double-hung' },
      { kind: 'window', face: 'right', u: .458, wallAt: [411.94, 2275.9], w: .59, h: 1.14, y: .88, style: 'double-hung' },
      {
        kind: 'porch', face: 'front', u0: .331, u1: .958, depth: 1.82,
        roof: 'shed', roofRise: .65, columns: 4, postWidth: .22, eaveDrop: .89,
        floorOffset: .33, colour: '#7b6154', postColour: '#e9e7dc', deckColour: '#82746a', skirtColour: '#aaa499',
        balusterColour: '#534840', railing: [.07, .93],
        ramp: { side: 'left', length: 3.95, width: 1.09, deckColour: '#80665a' },
      },
    ],
  },
};

// The old residential polygon here has been replaced by a detached four-bay building.
// The visible eaves and open orthophoto locate the replacement independently of it.
const FOUR_BAY = {
  kind: 'industrial',
  poly: [[395.68, 2254.87], [409.36, 2255.07], [409.13, 2269.18], [395.46, 2268.96]],
  front: EAST_FRONT, height: 4.45, ridge: 5.65, roof: 'gable',
  roofParts: [{
    c: [402.41, 2262.06], w: 14.6, d: 14.15, angle: .016, ridgeDir: .016,
    datum: 236.40, eave: 4.45, ridge: 5.65, type: 'gable', continuous: true,
  }],
  style: { ...workshopStyle, roofColour: '#b4bec0', wallColour: '#e5e6e1', trim: '#78756a' },
  fit: {
    blankFaces: BLANK_FACES,
    foundation: { material: 'concrete', colour: '#aaa397' },
    features: [
      { kind: 'cladding', face: 'front', u0: .01, u1: .99, y: .01, h: .63, material: 'metal', colour: '#737a79' },
      ...[2267.42, 2263.89, 2260.36, 2256.83].map((z, i) => ({
        kind: 'garage-door', face: 'front', u: (i + .5) / 4, wallAt: [409.25 + (.016 * (2262.06 - z)), z],
        w: 3.08, h: 3.37, panel: 'sectional', colour: '#e8e8df',
      })),
    ],
  },
};

const EAST_SHOP = {
  kind: 'industrial', front: EAST_FRONT + Math.PI,
  style: { ...workshopStyle, roof: 'flat', wallColour: '#eef0f0', trim: '#e6e8e8', roofMaterial: 'membrane', condition: 'excellent' },
  fit: {
    blankFaces: BLANK_FACES,
    foundation: { material: 'concrete', colour: '#aaa49a' },
    features: [
      ...['front', 'right', 'back', 'left'].map(face => ({ kind: 'cladding', face, u0: .005, u1: .995, y0: -.08, y1: .7, material: 'block', colour: '#6d7072' })),
      { kind: 'garage-door', face: 'front', u: .43, w: 4.50, h: 3.74, panel: 'sectional', colour: '#e7e7dc' },
    ],
  },
};

const CONTAINER = {
  id: 822754242, kind: 'shed', closed: true,
  poly: [[441.75, 2261.8], [444.10, 2261.84], [444.02, 2267.83], [441.65, 2267.80]],
  front: Math.PI, height: 2.59, ridge: 2.59, roof: 'flat',
  style: { ...workshopStyle, wallColour: '#8b9598', trim: '#788286', roof: 'flat', roofColour: '#878f90', panelWidth: .25 },
  fit: { mailbox: false, blankFaces: BLANK_FACES, features: [
    { kind: 'door', face: 'front', u: .50, w: 2.12, h: 2.22, double: true, colour: '#899192' },
  ] },
};

// Three height bands are visible in the open scan: two decks at 239.95 m
// and 244.00 m, and a south roof sloping down to the east.
const BRICK_WORKS = {
  kind: 'industrial', front: EAST_FRONT, height: 8.38, ridge: 10.03, roof: 'flat',
  roofParts: [
    { c: [367.31, 2270.02], w: 19.05, d: 34.72, angle: .009, datum: 235.65,
      eave: 4.30, ridge: 4.30, type: 'flat', roofColour: '#bbbcb2', continuous: true },
    { c: [366.53, 2284.94], w: 11.84, d: 35.65, angle: .009, datum: 235.65,
      eave: 8.35, ridge: 8.35, type: 'flat', roofColour: '#a5a8a1', continuous: true },
    { c: [366.33, 2307.82], w: 34.25, d: 35.5, angle: .009, ridgeDir: .009, datum: 235.65,
      eave: 8.37, eaves: [10.03, 8.37], ridge: 10.03, type: 'shed', roofColour: '#687278', continuous: true },
  ],
  style: {
    ...baseStyle, wall: 'brick', wallColour: '#805548', trim: '#a5a9a5', roof: 'flat',
    roofColour: '#a5a8a1', roofMaterial: 'membrane',
  },
  fit: {
    blankFaces: BLANK_FACES,
    features: [
      { kind: 'window', face: 'front', u: .588, w: 1.96, h: 1.75, y: 5.05, panes: [5, 4], frame: '#5a6265' },
      { kind: 'window', face: 'front', u: .637, w: 1.93, h: 1.78, y: 5.03, panes: [5, 4], frame: '#5a6265' },
      { kind: 'door', face: 'front', u: .683, w: 1.14, h: 1.97, elevation: 4.54, colour: '#8b9799' },
      { kind: 'window', face: 'front', u: .682, w: 2.12, h: 1.80, y: .90, panes: [5, 4], frame: '#55595b' },
    ],
  },
};

const BUILDINGS = new Map([[107453568, WEST_SHOP], [277388135, WHITE_HOUSE],
  [VINE_FOUR_BAY_ID, FOUR_BAY], [256397749, EAST_SHOP], [833098940, BRICK_WORKS]]);

// Old point returns on bare forecourts, under the new garage roof, and
// at the utility pole are excluded by exact position, size and foliage type.
const GHOST_TREES = [
  [395.5, 2268.5, 16.42, 6, 0], [415.5, 2272.5, 5.90, 2, 0],
  [419.5, 2267.5, 5.69, 1.5, 0], [427.5, 2254.5, 16.74, 6, 0],
  [425.5, 2312.5, 6.91, 5, 0], [426.5, 2305.5, 5.78, 1.5, 1],
  [440.5, 2297.5, 10.06, 2, 0],
];

export function withVineStreetPhotoFits(course) {
  if (!hasChillicotheCivicMap(course)) return course;
  // The same OSM way continues on both sides of the brick block.
  const block = course.roads.find(road => road.id === VINE_STREET_ID
    && Math.abs(road.pts[0][1] - VINE_LENGTH[0][1]) < .25
    && Math.abs(road.pts.at(-1)[1] - VINE_LENGTH.at(-1)[1]) < .25);
  if (!block || block.concreteEdge != null) return course;
  const roads = course.roads.map(road => road !== block ? road : {
    ...road, pts: VINE_LENGTH, width: 7.84, surface: 'concrete', kerb: 'none', sidewalk: 'none',
    lights: false, concreteEdge: 2.81,
    surfaceChanges: [{ at: 1, surface: 'brick' }, { at: 6, surface: 'concrete' }],
    utilityPoles: [[441.03, 2322.03], [440.12, 2297.23], [441, 2253.31]],
  });
  const buildings = course.buildings.map(building => BUILDINGS.has(building.id)
    ? { ...building, ...BUILDINGS.get(building.id) } : building);
  const bay = buildings.findIndex(building => building.id === VINE_FOUR_BAY_ID);
  if (bay >= 0 && !buildings.some(building => building.id === CONTAINER.id)) {
    buildings.splice(bay + 1, 0, CONTAINER);
  }
  return {
    ...course, roads, buildings,
    frontagePavement: [...(course.frontagePavement ?? []), ...WEST_WALKS],
    photoTreeExclusions: [...(course.photoTreeExclusions ?? []), ...GHOST_TREES],
    surveyedCurbReturns: [...(course.surveyedCurbReturns ?? []), ...CURBS],
    surveyedRoadSurfaces: [...(course.surveyedRoadSurfaces ?? []), ROAD_SECTIONS],
    features: { ...course.features, surveyedPavement: [...(course.features?.surveyedPavement ?? []), ...PAVEMENT] },
  };
}


// Repair the small union of the old house mask and the measured replacement.
// Both surface resolutions go through the same transform before the street queries run.
export function withVineGarageGround(grid, course, raw, contains) {
  if (!grid || !raw || !course.buildings?.some(building => building.id === VINE_FOUR_BAY_ID
    && building.poly === FOUR_BAY.poly)) return raw;
  const x0 = Math.max(0, Math.floor((395.4 - grid.x0) / grid.cell));
  const x1 = Math.min(grid.w - 1, Math.floor((419.1 - grid.x0) / grid.cell));
  const z0 = Math.max(0, Math.floor((2254.9 - grid.z0) / grid.cell));
  const z1 = Math.min(grid.h - 1, Math.floor((2272.0 - grid.z0) / grid.cell));
  let corrected = raw;
  for (let j = z0; j <= z1; j++) {
    const z = grid.z0 + (j + .5) * grid.cell;
    for (let i = x0; i <= x1; i++) {
      const x = grid.x0 + (i + .5) * grid.cell;
      const index = j * grid.w + i;
      const inGarage = contains(x, z, FOUR_BAY.poly);
      // The former house was the only occupied outline within this strip.
      const inFormerHouse = x > 403.1 - grid.cell / 2 && z > 2263.5 - grid.cell / 2;
      let value = raw[index];
      if (inGarage) value = SURFACE.BUILDING;
      else if (inFormerHouse && value === SURFACE.BUILDING) value = SURFACE.ROUGH;
      if (value === raw[index]) continue;
      if (corrected === raw) corrected = groundCopy(raw);
      corrected[index] = value;
    }
  }
  return corrected;
}
