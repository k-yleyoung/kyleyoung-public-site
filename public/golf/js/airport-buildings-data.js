// Surveyed structures at Chillicothe Municipal Airport (CHT / KCHT), in CTA world metres
// (x = easting - 452450, z = 4406715 - northing, y = NAVD88 metres = terrain height).
// Pure data and geometry helpers: no three.js, no DOM.
//
// Sources (December 2026 survey, see local/airport-dec12/NOTES.md):
//   footprints  - OpenStreetMap ways 116656442/461/597/574/435/884/930/590, FEMA USA Structures, as resolved in the
//                 airport ground agent's layout.json; MSDIS 2023-24 0.15 m leaf-off and USDA NAIP 2024 orthophotos
//   fuel system - MoDOT project 22-015A-1 (Lochner, Aug 2023) sheets 2 and 6, georeferenced on their Missouri
//                 Central state-plane station line (Sta 0+00 = 5141.2, 3367.4); built by the NAIP 2024 flight
//   terminal, F-105 gate guard, brick sign, gazebo - airport-data.com photos AP43197 and AP43198 (Aug 2017)
//   arch hangar, door sides - airport-data.com oblique AP2618 (Dec 2006) and the orthophotos
//   beacon      - MoDOT sheet 2 "Rotating Beacon" + tower shadow; wind cone + gravel circle - 0.15 m orthophoto
//   FAA 5010 (AirNav, Nov 2026): beacon white-green, segmented circle and wind indicator present, AWOS-3P
// Estimated (not resolvable from public sources): wall colours where only roofs are seen, door types and sizes,
// eave heights (from shadows), hangar unit numbering, interior fit-out, light fixture positions, AWOS mast position.

export const FIELD_ELEVATION = 238.75;

const rad = (d) => (d * Math.PI) / 180;

/** Unit vectors of a building frame whose front faces `front` degrees (0 north, 90 east). */
export function axes(front) {
  const t = rad(front);
  // local +z = front outward normal, local +x = viewer's right when facing the front from outside
  return { fx: Math.sin(t), fz: -Math.cos(t), rx: -Math.cos(t), rz: -Math.sin(t) };
}
/** Local (x, z) in a building frame to world [x, z]. */
export function toWorld(b, x, z) {
  const a = axes(b.front);
  return [b.at[0] + a.rx * x + a.fx * z, b.at[1] + a.rz * x + a.fz * z];
}
/** Footprint rectangle corners (world) of a building frame, optionally grown by `pad` metres. */
export function rectangle(b, pad = 0) {
  const w = b.width / 2 + pad, d = b.depth / 2 + pad;
  return [toWorld(b, -w, -d), toWorld(b, w, -d), toWorld(b, w, d), toWorld(b, -w, d)];
}

// Palette (sRGB hex). Galvalume reads silver-grey; painted steel and brick from the photographs.
export const PAINT = {
  galvalume: 0xa9adab,
  white: 0xe7e6df,
  cream: 0xdedbcf,
  greyWall: 0xc4c6c1,
  navy: 0x26344a,
  blueTrim: 0x2f5f86,
  archEnd: 0x3d6f8e,
  green: 0x4f7458,
  brick: 0x8a4b36,
  tanBrick: 0xc8a46a,
  shingle: 0x4f4840,
  bronze: 0x3a2f25,
  teal: 0x2f8aa3,
};

// Buildings. `front` is the bearing of the main door face; width runs along it, depth front-to-back.
// ridge: 'depth' = gable end on the front (end doors), 'width' = ridge parallel to the front (doors in the eave wall).
export const BUILDINGS = [
  {
    id: 'terminal',
    kind: 'terminal',
    name: 'Chillicothe Municipal Airport terminal',
    at: [5147.8, 3394.97],
    front: 53.6,
    width: 16.3,
    depth: 9.7,
    eave: 3.0,
    ridge: 5.25,
    wing: { x0: -8.15, x1: -2.6, out: 1.25 },
    source: 'roof outline on the 0.15 m orthophoto (17.3 x 10.7 m with eaves); brick, hip roof, SE wing and lettering from airport-data.com AP43197 (2017)',
  },
  {
    id: 'hangar-north',
    kind: 'arch',
    name: 'North arch hangar',
    at: [5090.72, 3220.65],
    front: 85,
    width: 24.3,
    depth: 37.7,
    eave: 3.0,
    ridge: 9.6,
    walls: PAINT.white,
    roof: PAINT.white,
    endWall: PAINT.archEnd,
    door: { kind: 'slide', width: 19.5, height: 6.4, open: 0 },
    source: 'OSM 116656442; arched roof in the 2006 oblique; blue east end wall on the orthophoto',
  },
  {
    id: 'hangar-fuel',
    kind: 'gable',
    name: 'Hangar north of the terminal',
    at: [5158.48, 3309.68],
    front: 180,
    width: 27.9,
    depth: 20.6,
    eave: 5.5,
    ridge: 7.1,
    ridgeAlong: 'depth',
    walls: PAINT.white,
    roof: PAINT.white,
    trim: PAINT.blueTrim,
    door: { kind: 'bifold', width: 23.5, height: 5.0, open: 0 },
    source: 'OSM 116656461; gable shadow on the north, blue corner trim on the orthophoto',
  },
  {
    id: 'hangar-south-white',
    kind: 'gable',
    name: 'Hangar south of the fuel system',
    at: [5168.39, 3473.49],
    front: 90.7,
    width: 19.6,
    depth: 19.6,
    eave: 5.0,
    ridge: 6.6,
    ridgeAlong: 'depth',
    walls: PAINT.white,
    roof: PAINT.galvalume,
    trim: PAINT.navy,
    skylights: 3,
    door: { kind: 'bifold', width: 15.8, height: 4.6, open: 0 },
    source: 'OSM 116656597; E-W ridge and three skylights per slope on the orthophoto',
  },
  {
    id: 'hangar-green',
    kind: 'gable',
    name: 'Box hangar (green roof, 2024)',
    at: [5212.8, 3476.6],
    front: 53.6,
    width: 15.6,
    depth: 16.0,
    eave: 5.0,
    ridge: 6.5,
    ridgeAlong: 'depth',
    walls: PAINT.cream,
    roof: PAINT.green,
    trim: PAINT.green,
    door: { kind: 'bifold', width: 13.4, height: 4.5, open: 0 },
    source: 'NAIP 2024 (absent on the 2023 leaf-off flight); FEMA',
  },
  {
    id: 'hangar-grey',
    kind: 'gable',
    name: 'Box hangar (grey roof)',
    at: [5223.79, 3493.2],
    front: 53.6,
    width: 18.0,
    depth: 15.4,
    eave: 5.4,
    ridge: 7.0,
    ridgeAlong: 'depth',
    walls: PAINT.greyWall,
    roof: PAINT.galvalume,
    trim: PAINT.navy,
    door: { kind: 'bifold', width: 15.2, height: 4.8, open: 0 },
    source: 'OSM 116656574',
  },
  {
    id: 'hangar-row',
    kind: 'row',
    name: 'Four-bay hangar on taxilane TL1',
    at: [5278.55, 3504.85],
    front: 143.7,
    width: 46.9,
    depth: 15.7,
    eave: 4.4,
    ridge: 5.9,
    ridgeAlong: 'width',
    walls: PAINT.white,
    roof: PAINT.galvalume,
    trim: PAINT.navy,
    bays: 4,
    familyBay: 2,
    // The owner's bay is the wide one: a 40 ft (12.2 m) T-hangar door clears a 36 ft Skyhawk wing by 0.6 m a side.
    familyBayWidth: 12.9,
    familyDoor: { width: 12.2 },
    door: { kind: 'bifold', width: 10.6, height: 3.7, open: 0 },
    source: 'OSM 116656435; four door panels on the SE apron joints; family bay 2 per layout.json',
  },
  {
    id: 'storage-1',
    kind: 'porta',
    name: 'Portable T-hangar',
    at: [5308.56, 3536.34],
    front: 141.4,
    width: 14.3,
    depth: 12.6,
    eave: 3.1,
    ridge: 3.9,
    tail: { x0: -4.0, x1: 4.2, depth: 4.75 },
    walls: PAINT.galvalume,
    roof: PAINT.galvalume,
    source: 'OSM 116656884 (T-shaped footprint)',
  },
  {
    id: 'storage-2',
    kind: 'porta',
    name: 'Portable T-hangar',
    at: [5320.46, 3526.64],
    front: 141.4,
    width: 14.3,
    depth: 12.6,
    eave: 3.1,
    ridge: 3.9,
    tail: { x0: -4.0, x1: 4.2, depth: 4.75 },
    walls: PAINT.galvalume,
    roof: PAINT.galvalume,
    source: 'OSM 116656930 (T-shaped footprint)',
  },
  {
    id: 'hangar-maint',
    kind: 'gable',
    name: 'Maintenance hangar and office',
    at: [5289.7, 3555.38],
    front: 143.7,
    width: 19.6,
    depth: 25.0,
    eave: 7.2,
    ridge: 8.4,
    ridgeAlong: 'depth',
    walls: PAINT.white,
    roof: PAINT.white,
    trim: PAINT.blueTrim,
    office: 'left',
    // The mechanic's shop stands open in working hours: walk-in, its fittings below (FITTINGS).
    door: { kind: 'bifold', width: 17.0, height: 6.0, open: 1 },
    source: 'FEMA; tall shadow and white roof on the orthophoto; car park on its SW side',
  },
  {
    id: 'shed-terminal',
    kind: 'gazebo',
    name: 'Picnic shelter',
    at: [5135.8, 3370.25],
    front: 233.6,
    width: 5.6,
    depth: 5.6,
    eave: 2.4,
    ridge: 3.6,
    source: 'hip-roofed timber shelter beside the terminal in AP43197; roof on the orthophoto',
  },
  {
    id: 'storage-west',
    kind: 'shed',
    name: 'Storage building (west service road)',
    at: [4998.52, 3509.21],
    front: 180,
    width: 8.7,
    depth: 11.8,
    eave: 3.0,
    ridge: 4.0,
    walls: PAINT.greyWall,
    roof: PAINT.white,
    source: 'FEMA; white roof on the orthophoto',
  },
  {
    id: 'beacon-shed',
    kind: 'shed',
    name: 'Beacon equipment shed',
    at: [5073.1, 3263.5],
    front: 180,
    width: 4.6,
    depth: 5.0,
    eave: 2.3,
    ridge: 2.8,
    walls: PAINT.teal,
    roof: PAINT.teal,
    source: 'teal shed on the orthophoto',
  },
];

export const byId = (id) => BUILDINGS.find((b) => b.id === id);

// Fixtures. All positions world [x, z].
export const BEACON = { at: [5080.5, 3264], height: 15.2, rpm: 12, source: 'MoDOT sheet 2; tower shadow on the 0.15 m orthophoto' };
export const WIND_CONE = { at: [5213.6, 2936.6], mast: 6.1, circle: 6.6, source: '0.15 m orthophoto; FAA 5010 segmented circle' };
export const RCAG = { at: [4852.4, 2949], size: 9.2, mast: 15, awosMast: 10, source: 'OSM node 14114134085; fenced compound on the orthophoto' };

// MoDOT 22-015A-1 sheet 6, converted from the plan through the state-plane station line.
export const FUEL = {
  tank: { at: [5146.4, 3433.5], bearing: 54, length: 7.0, diameter: 2.95, pad: [7.9, 4.4] },
  dispenser: { at: [5172.0, 3414.2], bearing: 144, pad: [3.8, 9.0], padAt: [5174.4, 3417.9] },
  reader: [5175.2, 3418.9],
  bollards: { from: [5140.2, 3433.6], to: [5168.3, 3413.0], count: 29 },
  pipe: { from: [5138.9, 3439.8], to: [5171.0, 3415.4] },
  lightPole: [5168.8, 3424.5],
  offload: [5138.9, 3439.8],
  oldTank: { at: [5131.5, 3307.5], bearing: 90, length: 5.0, diameter: 1.9 },
  source: 'MoDOT 22-015A-1 sheet 6 (12,000 gal AST, 26 x 14.5 ft pad, card reader, 28 spaces @ 4 ft bollards)',
};

// Entrance on US 36: F-105D 57-5817 ("HI") on two pylons behind a V-shaped tan brick sign.
export const ENTRANCE = {
  jet: { at: [5216.5, 3633.8], heading: 186.5, height: 4.3, pitch: 10 },
  sign: { apex: [5216.3, 3647.5], arms: [[5211.3, 3642.3], [5222.5, 3641.3]], height: 2.1 },
  source: 'airport-data.com AP43198 (2017); 0.5 m leaf-off orthophoto',
};

// Light poles: [x, z, kind]. cobra = wood pole street light, flood = apron flood, fuel = three heads at 120 deg.
export const LIGHT_POLES = [
  [5123.5, 3405.5, 'cobra'],
  [5109.5, 3244.0, 'cobra'],
  [5180.7, 3450.0, 'flood'],
  [5168.8, 3424.5, 'fuel'],
  [5186.8, 3660.0, 'cobra'],
  [5186.2, 3602.0, 'cobra'],
  [5160.6, 3352.5, 'flood'],
  [5246.0, 3523.0, 'flood'],
];

// Tie-down T marks painted on the main apron: junction [x, z] and the bearing toward the tail.
export const TIE_DOWNS = [
  ...[
    [5195.7, 3386.3],
    [5203.2, 3397.5],
    [5210.7, 3408.8],
    [5219.0, 3420.0],
    [5227.2, 3431.3],
    [5235.5, 3441.7],
    [5243.7, 3453.0],
  ].map((at) => ({ at, tail: 53.6 })),
  ...[
    [5174.8, 3405.7],
    [5183.7, 3417.0],
    [5192.0, 3428.3],
    [5200.2, 3438.7],
    [5152.1, 3372.8],
    [5160.3, 3383.8],
    [5168.7, 3395.6],
  ].map((at) => ({ at, tail: 233.6 })),
];

/**
 * The bays of a row hangar in its local frame, numbered from the NE end, which is the viewer's right (local +x) when
 * facing the doors from outside: `[{n, family, x0, x1, xc, width, door}]`. The family bay may be wider than the rest.
 */
export function rowBays(b) {
  const wide = b.familyBayWidth ?? b.width / b.bays;
  const other = b.bays > 1 ? (b.width - wide) / (b.bays - 1) : wide;
  const out = [];
  let x = b.width / 2;
  for (let n = 1; n <= b.bays; n++) {
    const family = n === b.familyBay;
    const width = family ? wide : other;
    out.push({ n, family, x0: x - width, x1: x, xc: x - width / 2, width, door: family ? { ...b.door, ...b.familyDoor } : b.door });
    x -= width;
  }
  return out;
}

/** The family bay (N5807R's home): door centre, width and outward heading, from the row hangar frame. */
export function familyBay() {
  const b = byId('hangar-row');
  const bay = rowBays(b).find((r) => r.family);
  const x = bay.xc;
  return {
    building: b.id,
    bay: b.familyBay,
    width: bay.width,
    doorWidth: bay.door.width,
    doorHeight: bay.door.height,
    localX: x,
    door: toWorld(b, x, b.depth / 2),
    // where layout.json parks N5807R: on the bay centreline, 4.6 m inside the door line, nose out
    parked: toWorld(b, x, b.depth / 2 - 4.6),
    heading: b.front,
  };
}
export const FAMILY_BAY = familyBay();

/**
 * What stands on the open hangars' floors, in the building's frame (+x viewer's right from outside, +z out of the door):
 * [what, x, z, size x, size z, height]. airport-buildings-interiors.js draws each one in its box and airportSolids blocks
 * the same box, so nothing can be walked through. Layouts are estimated; the middle of each floor stays clear.
 */
export const FITTINGS = {
  'hangar-maint': [
    ['office', -8.0, 5.1, 3.4, 8.4, 2.9],
    ['bench', 0.6, -11.85, 7.2, 0.85, 0.92],
    ['chest', 5.4, -11.9, 1.7, 0.65, 1.55],
    ['press', 7.3, -11.8, 0.7, 0.8, 1.9],
    ['rack', 9.05, -5.2, 1.1, 8.1, 3.4],
    ['cradle', 8.6, 4.6, 1.5, 5.6, 2.1],
    ['engine', 4.9, -8.6, 1.2, 1.3, 1.5],
    ['tractor', -7.4, -8.2, 2.1, 3.7, 2.5],
    ['compressor', -9.1, -3.6, 0.8, 0.8, 1.9],
    ['drums', 9.1, 0.4, 0.7, 2.0, 0.9],
    ['stand', -3.6, -9.4, 1.3, 2.3, 2.7],
  ],
  'hangar-row': [
    ['bench', FAMILY_BAY.localX + 1.5, -7.35, 3.3, 0.75, 0.9],
    ['chest', FAMILY_BAY.localX - 1.4, -7.4, 1.05, 0.6, 1.55],
    ['shelves', FAMILY_BAY.localX + 5.95, -2.5, 0.6, 2.05, 2.0],
    ['compressor', FAMILY_BAY.localX - 5.75, -4.2, 0.65, 1.3, 1.0],
  ],
};

/**
 * Gear standing about the field: [what, x, z, bearing its front faces, cluster, width, depth, height, solid]. The propane tank,
 * trailers, cistern lid, bin, tug and cabinets are on the 0.15 m orthophoto, the red tractor by the old tank on AP43197; the small gear is placed where a field like
 * this keeps it. airport-buildings-gear.js draws each in its box; the solid ones block it.
 */
export const GEAR = [
  ['propane', 5206.5, 3491.9, 90, 'south', 1.1, 4.9, 1.4, true],
  ['flatbed', 5174.8, 3458.3, 268, 'south', 2.3, 7.2, 1.0, true],
  ['well', 5223.9, 3516.8, 0, 'south', 1.8, 1.8, 0.45, true],
  ['dumpster', 5255.6, 3529.2, 324, 'row', 1.9, 1.4, 1.4, true],
  ['enclosed', 5270.6, 3549.6, 143.7, 'row', 1.9, 4.6, 2.2, true],
  ['flatbed', 5276.5, 3582, 40, 'row', 2.0, 5.4, 1.0, true],
  ['enclosed', 5283.5, 3590, 52, 'row', 2.1, 5.8, 2.3, true],
  ['cabinet', 5314, 3567.5, 143.7, 'row', 1.1, 0.7, 1.3, true],
  ['bin', 5277.7, 3548.1, 0, 'row', 0.6, 0.6, 0.95, true],
  ['cone', 5302.6, 3563.4, 0, 'row'],
  ['cone', 5290.6, 3572.6, 0, 'row'],
  ['tractor', 5138.6, 3314.2, 112, 'terminal', 3.4, 5.0, 2.5, true],
  ['tug', 5167.2, 3324.4, 104, 'terminal', 1.4, 2.2, 1.2, true],
  ['gpu', 5149.2, 3322.4, 150, 'terminal', 0.8, 1.2, 1.05, true],
  ['drums', 5174.2, 3304.5, 90, 'terminal', 2.0, 0.7, 0.9, true],
  ['extinguisher', 5170.2, 3411.0, 60, 'terminal', 0.6, 0.6, 1.2, true],
  ['extinguisher', 5174.0, 3320.6, 180, 'terminal', 0.6, 0.6, 1.2, true],
  ['ladder', 5178.0, 3420.6, 100, 'terminal', 0.55, 0.8, 1.3, true],
  ['cone', 5179.0, 3414.6, 0, 'terminal'],
  ['cone', 5181.2, 3423.4, 0, 'terminal'],
  ['cone', 5169.4, 3320.9, 0, 'terminal'],
  ['bench', 5150.1, 3389.1, 53.6, 'terminal', 1.8, 0.6, 0.85, true],
  ['bench', 5153.6, 3393.9, 53.6, 'terminal', 1.8, 0.6, 0.85, true],
  ['bin', 5154.7, 3395.3, 0, 'terminal', 0.55, 0.55, 0.95, true],
  ['planter', 5150.9, 3390.2, 0, 'terminal', 0.75, 0.75, 0.5, true],
  ['planter', 5152.6, 3392.5, 0, 'terminal', 0.75, 0.75, 0.5, true],
];

/** The hangars that stand open: floor from the door line to the back wall, between the side walls ({id, x0, x1, z0, z1}, local). */
export function openBays() {
  const row = byId('hangar-row'), bay = rowBays(row).find((r) => r.family);
  const out = [{ id: row.id, x0: bay.x0, x1: bay.x1, z0: -row.depth / 2, z1: row.depth / 2, height: row.door.height }];
  for (const b of BUILDINGS) {
    if (b.kind === 'gable' && b.door.open > 0) out.push({ id: b.id, x0: -b.width / 2, x1: b.width / 2, z0: -b.depth / 2, z1: b.depth / 2, height: b.door.height });
  }
  return out;
}

function segmentBox(a, b, half) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  const nx = (-dz / l) * half, nz = (dx / l) * half;
  return [
    [a[0] + nx, a[1] + nz],
    [b[0] + nx, b[1] + nz],
    [b[0] - nx, b[1] - nz],
    [a[0] - nx, a[1] - nz],
  ];
}
function square(x, z, r) {
  return [
    [x - r, z - r],
    [x + r, z - r],
    [x + r, z + r],
    [x - r, z + r],
  ];
}

/** Damage id of an airport building in the shared destruction API (destruct-state.js), and back. */
export const DAMAGE_PREFIX = 'airport:';
export const damageId = (id) => DAMAGE_PREFIX + id;
export const airportIdOf = (damage) => (typeof damage === 'string' && damage.startsWith(DAMAGE_PREFIX) ? damage.slice(DAMAGE_PREFIX.length) : null);

/**
 * The airport's walled buildings as records for the shared damage API (course.destructibles, see destruct-state.js):
 * footprint, eave and ridge heights, a kind and wall material for its strength table. Steel hangars and sheds are
 * 'metal' (industrial / shed), the terminal brick (commercial masonry). The open gazebo is left out. Fresh objects on
 * every call: the damage API rewrites a record's outline as walls break.
 */
export function destructibles() {
  return BUILDINGS.filter((b) => b.kind !== 'gazebo').map((b) => ({
    id: damageId(b.id),
    airport: b.id,
    name: b.name ?? b.id,
    kind: b.kind === 'terminal' ? 'commercial' : b.kind === 'shed' || b.kind === 'porta' ? 'shed' : 'industrial',
    material: b.kind === 'terminal' ? 'brick' : 'metal',
    poly: rectangle(b),
    height: b.eave,
    ridge: b.ridge ?? b.eave,
    storeys: 1,
  }));
}

/**
 * Solid outlines for movement blocking: `[{id, poly, height}]`. Closed buildings give their footprint; the open
 * family bay, gazebo, tank, sign, jet pylons and poles give only their solid parts so they stay walk-in.
 */
export function airportSolids() {
  const out = [];
  for (const b of BUILDINGS) {
    if (b.kind === 'gazebo') {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const [x, z] = toWorld(b, (sx * b.width) / 2 - sx * 0.3, (sz * b.depth) / 2 - sz * 0.3);
        out.push({ id: `${b.id}-post`, poly: square(x, z, 0.15), height: b.eave });
      }
      continue;
    }
    if (b.kind === 'row') {
      // Walls only around the open family bay: back wall, its two partitions; the other bays are closed.
      const bay = rowBays(b).find((r) => r.family);
      const w = b.width / 2, d = b.depth / 2;
      const runs = [
        [-w, bay.x0],
        [bay.x1, w],
      ];
      for (const [x0, x1] of runs) {
        if (x1 - x0 < 0.5) continue;
        const poly = [toWorld(b, x0, -d), toWorld(b, x1, -d), toWorld(b, x1, d), toWorld(b, x0, d)];
        out.push({ id: `${b.id}-closed`, poly, height: b.eave });
      }
      out.push({ id: `${b.id}-back`, poly: segmentBox(toWorld(b, bay.x0, -d + 0.15), toWorld(b, bay.x1, -d + 0.15), 0.2), height: b.eave });
      for (const x of [bay.x0, bay.x1]) {
        out.push({ id: `${b.id}-partition`, poly: segmentBox(toWorld(b, x, -d), toWorld(b, x, d), 0.15), height: b.eave });
      }
      continue;
    }
    if (b.kind === 'gable' && b.door.open > 0) {
      // Walk-in: the back and side walls and the returns either side of the door.
      const w = b.width / 2, d = b.depth / 2, j = b.door.width / 2 + 0.26;
      const wall = (x0, z0, x1, z1, part) => out.push({ id: `${b.id}-${part}`, poly: segmentBox(toWorld(b, x0, z0), toWorld(b, x1, z1), 0.2), height: b.eave });
      wall(-w, -d + 0.1, w, -d + 0.1, 'back');
      for (const s of [-1, 1]) {
        wall(s * (w - 0.1), -d, s * (w - 0.1), d, 'side');
        wall(s * j, d - 0.1, s * w, d - 0.1, 'jamb');
      }
      continue;
    }
    out.push({ id: b.id, poly: rectangle(b), height: b.eave });
    if (b.wing) {
      const { x0, x1, out: o } = b.wing, d = b.depth / 2;
      out.push({ id: `${b.id}-wing`, poly: [toWorld(b, x0, -d - o), toWorld(b, x1, -d - o), toWorld(b, x1, -d), toWorld(b, x0, -d)], height: b.eave });
    }
  }
  for (const [id, list] of Object.entries(FITTINGS)) {
    const b = byId(id);
    for (const [what, x, z, sx, sz, height] of list) {
      out.push({ id: `${id}-${what}`, poly: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => toWorld(b, x + (i * sx) / 2, z + (j * sz) / 2)), height });
    }
  }
  for (const [what, x, z, bearing, , w, d, height, solid] of GEAR) {
    if (!solid) continue;
    const b = { at: [x, z], front: bearing };
    out.push({ id: `gear-${what}`, poly: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => toWorld(b, (i * w) / 2, (j * d) / 2)), height });
  }
  const t = FUEL.tank;
  const ta = rad(t.bearing);
  const half = [Math.sin(ta) * (t.length / 2), -Math.cos(ta) * (t.length / 2)];
  out.push({ id: 'fuel-tank', poly: segmentBox([t.at[0] - half[0], t.at[1] - half[1]], [t.at[0] + half[0], t.at[1] + half[1]], t.diameter / 2 + 0.1), height: t.diameter + 0.6 });
  out.push({ id: 'fuel-dispenser', poly: square(...FUEL.dispenser.at, 0.8), height: 2.2 });
  const o = FUEL.oldTank;
  out.push({ id: 'old-fuel-tank', poly: segmentBox([o.at[0] - o.length / 2, o.at[1]], [o.at[0] + o.length / 2, o.at[1]], o.diameter / 2 + 0.1), height: o.diameter + 0.5 });
  for (const leg of beaconLegs()) out.push({ id: 'beacon-leg', poly: square(leg[0], leg[1], 0.2), height: BEACON.height });
  const s = ENTRANCE.sign;
  for (const arm of s.arms) out.push({ id: 'entrance-sign', poly: segmentBox(s.apex, arm, 0.25), height: s.height });
  for (const p of jetPylons()) out.push({ id: 'jet-pylon', poly: square(p[0], p[1], 0.3), height: 3 });
  out.push({ id: 'wind-cone-mast', poly: square(...WIND_CONE.at, 0.15), height: WIND_CONE.mast });
  const r = RCAG.size / 2;
  out.push({ id: 'rcag-compound', poly: square(RCAG.at[0], RCAG.at[1], r), height: 2.4 });
  for (const [x, z] of LIGHT_POLES) out.push({ id: 'light-pole', poly: square(x, z, 0.18), height: 8 });
  return out;
}

/** Footprint corners of the four beacon-tower legs (world [x, z]). */
export function beaconLegs() {
  const r = 1.5;
  return [
    [BEACON.at[0] - r, BEACON.at[1] - r],
    [BEACON.at[0] + r, BEACON.at[1] - r],
    [BEACON.at[0] + r, BEACON.at[1] + r],
    [BEACON.at[0] - r, BEACON.at[1] + r],
  ];
}
/** The jet's two pylons (world [x, z]): under the main gear bay and the forward fuselage. */
export function jetPylons() {
  const j = ENTRANCE.jet, t = rad(j.heading);
  const f = [Math.sin(t), -Math.cos(t)];
  return [
    [j.at[0] + f[0] * 2.2, j.at[1] + f[1] * 2.2],
    [j.at[0] - f[0] * 3.2, j.at[1] - f[1] * 3.2],
  ];
}

/** True when the playable map covers the airport tract, so floors have surveyed ground under them. */
export function airportOnMap(world) {
  if (!world || typeof world.inBounds !== 'function') return false;
  try {
    return !!(world.inBounds(5150, 3400) && world.inBounds(5290, 3555) && world.inBounds(5080, 3220));
  } catch {
    return false;
  }
}
