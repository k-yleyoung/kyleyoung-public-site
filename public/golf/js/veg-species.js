// North Missouri street, yard and fencerow trees. Pure data and a deterministic
// chooser: no three.js, no clock. The renderer, the baked canopy shade and tests
// all call speciesFor() so a tree keeps the same species everywhere.
//
// Crown fields drive the procedural skeleton in veg-tree-models.js:
//   envelope  ellipsoid | egg | vase | spreading | pyramid | teardrop | flame | column | cone | open | round | umbrella
//   leaders   stems that leave the top of the clear trunk
//   spread    leader angle from vertical (radians)
//   limbs     scaffold limbs per leader
//   droop     how far limb tips bend down (pin oak, elm)
//   clusters  leaf clusters on the near model;  card  cluster size (crown units)
//   gaps      how much sky shows between the sub-crowns: 0 closed, 1 open
//   irregular how far the outline falls back between its fullest parts (0..1 of the radius)
//   lobe      sub-crown radius (crown units);  variants  near models (2 unless given)
//   leaf      atlas cell (see LEAF_CELLS)
// Colours are linear-ish sRGB hex. Autumn lists the colours a tree may turn.
export const LEAF_CELLS = ['lobed', 'oak', 'pinnate', 'small', 'broad', 'spruce', 'cedar', 'pine'];
export const BARK_STYLES = ['smooth', 'plates', 'furrows', 'warts', 'mottled', 'shreds', 'scales', 'ridges'];

export const SPECIES = [
  { id: 'silver-maple', name: 'Silver maple', envelope: 'vase', leaders: 4, spread: 0.52, limbs: 3, droop: 0.42,
    clusters: 130, card: 0.2, gaps: 0.6, irregular: 0.3, lobe: 0.29, leaf: 'lobed', density: 0.78,
    summer: 0x637f46, spring: 0x8fae52, autumn: [0xd8b440, 0xc9963a, 0xb8a04c], retain: 0, turn: 0.45,
    bark: 0x8a857c, barkStyle: 'plates', base: 0.28, leafScale: 1 },
  { id: 'sugar-maple', name: 'Sugar maple', envelope: 'egg', leaders: 2, spread: 0.32, limbs: 5, droop: 0.12,
    clusters: 140, card: 0.23, gaps: 0.2, irregular: 0.14, lobe: 0.33, leaf: 'lobed', density: 0.92,
    summer: 0x46692f, spring: 0x7ea347, autumn: [0xe0622a, 0xe8902c, 0xc93a24, 0xedb33a], retain: 0, turn: 0.6,
    bark: 0x6f665b, barkStyle: 'furrows', base: 0.27, leafScale: 1 },
  { id: 'pin-oak', name: 'Pin oak', envelope: 'pyramid', leaders: 1, spread: 0.06, limbs: 12, droop: 0.8,
    clusters: 140, card: 0.2, gaps: 0.3, irregular: 0.2, lobe: 0.25, leaf: 'oak', density: 0.86,
    summer: 0x3f6630, spring: 0x86a64a, autumn: [0x9c3322, 0x8a3a24, 0xb04a28], retain: 0.35, turn: 0.85,
    bark: 0x6a645d, barkStyle: 'ridges', base: 0.22, leafScale: 0.9 },
  { id: 'bur-oak', name: 'Bur oak', envelope: 'spreading', leaders: 3, spread: 0.72, limbs: 4, droop: 0.2,
    clusters: 130, card: 0.225, gaps: 0.45, irregular: 0.34, lobe: 0.31, variants: 1, leaf: 'oak', density: 0.86,
    summer: 0x3f5f2c, spring: 0x7c9c44, autumn: [0x9a7a3a, 0x8c6a34, 0xa8873e], retain: 0.25, turn: 0.8,
    bark: 0x5c554d, barkStyle: 'furrows', base: 0.27, leafScale: 1.25 },
  { id: 'american-elm', name: 'American elm', envelope: 'umbrella', leaders: 4, spread: 0.46, limbs: 3, droop: 0.65,
    clusters: 130, card: 0.21, gaps: 0.45, irregular: 0.24, lobe: 0.27, leaf: 'small', density: 0.84,
    summer: 0x4e7034, spring: 0x88a84c, autumn: [0xd2b43e, 0xc0a040], retain: 0, turn: 0.5,
    bark: 0x6c655e, barkStyle: 'furrows', base: 0.32, leafScale: 0.85 },
  { id: 'sycamore', name: 'Sycamore', envelope: 'open', leaders: 3, spread: 0.42, limbs: 4, droop: 0.28,
    clusters: 120, card: 0.24, gaps: 0.6, irregular: 0.36, lobe: 0.3, variants: 1, leaf: 'broad', density: 0.8,
    summer: 0x56783a, spring: 0x8fae56, autumn: [0xb59048, 0xa17c42, 0xc0a052], retain: 0, turn: 0.55,
    bark: 0xd8d2c2, barkStyle: 'mottled', base: 0.26, leafScale: 1.45 },
  { id: 'cottonwood', name: 'Eastern cottonwood', envelope: 'open', leaders: 3, spread: 0.36, limbs: 5, droop: 0.18,
    clusters: 120, card: 0.23, gaps: 0.55, irregular: 0.36, lobe: 0.29, variants: 1, leaf: 'broad', density: 0.78,
    summer: 0x5a7c3a, spring: 0x95b45a, autumn: [0xe8c23c, 0xdcb43a], retain: 0, turn: 0.4,
    bark: 0x7b766c, barkStyle: 'ridges', base: 0.33, leafScale: 1.2 },
  { id: 'hackberry', name: 'Hackberry', envelope: 'ellipsoid', leaders: 3, spread: 0.48, limbs: 4, droop: 0.35,
    clusters: 130, card: 0.23, gaps: 0.45, irregular: 0.32, lobe: 0.27, leaf: 'small', density: 0.84,
    summer: 0x567640, spring: 0x86a24e, autumn: [0xc8b248, 0xb4a24a], retain: 0, turn: 0.45,
    bark: 0x7c776f, barkStyle: 'warts', base: 0.28, leafScale: 1 },
  { id: 'green-ash', name: 'Green ash', envelope: 'ellipsoid', leaders: 2, spread: 0.36, limbs: 4, droop: 0.15,
    clusters: 125, card: 0.22, gaps: 0.45, irregular: 0.22, lobe: 0.28, leaf: 'pinnate', density: 0.82,
    summer: 0x4b6d33, spring: 0x86a64e, autumn: [0xd8c040, 0x9a5a6a, 0xc8a83c], retain: 0, turn: 0.35,
    bark: 0x76716a, barkStyle: 'furrows', base: 0.3, leafScale: 1.1 },
  { id: 'black-walnut', name: 'Black walnut', envelope: 'open', leaders: 2, spread: 0.5, limbs: 4, droop: 0.22,
    clusters: 105, card: 0.235, gaps: 0.65, irregular: 0.34, lobe: 0.28, variants: 1, leaf: 'pinnate', density: 0.7,
    summer: 0x587a3a, spring: 0x8aa84e, autumn: [0xd4c04a, 0xc4ae48], retain: 0, turn: 0.2,
    bark: 0x3f3a36, barkStyle: 'furrows', base: 0.32, leafScale: 1.25 },
  { id: 'honey-locust', name: 'Honey locust', envelope: 'spreading', leaders: 3, spread: 0.62, limbs: 4, droop: 0.3,
    clusters: 105, card: 0.23, gaps: 0.75, irregular: 0.3, lobe: 0.27, leaf: 'pinnate', density: 0.55,
    summer: 0x5f8240, spring: 0x9ab85a, autumn: [0xe6cc3c, 0xdcc04a], retain: 0, turn: 0.4,
    bark: 0x4d4741, barkStyle: 'plates', base: 0.3, leafScale: 0.6 },
  { id: 'redbud', name: 'Eastern redbud', envelope: 'umbrella', leaders: 4, spread: 0.7, limbs: 3, droop: 0.2,
    clusters: 95, card: 0.27, gaps: 0.4, irregular: 0.3, lobe: 0.3, variants: 1, leaf: 'small', density: 0.8, flower: 0xc2408e,
    summer: 0x4f7235, spring: 0x9b4f86, autumn: [0xd8b440, 0xc8a83a], retain: 0, turn: 0.5,
    bark: 0x4a413b, barkStyle: 'smooth', base: 0.16, leafScale: 1.2 },
  { id: 'crabapple', name: 'Crabapple', envelope: 'round', leaders: 4, spread: 0.6, limbs: 3, droop: 0.25,
    clusters: 100, card: 0.265, gaps: 0.25, irregular: 0.34, lobe: 0.31, variants: 1, leaf: 'small', density: 0.86, flower: 0xf2d2dc,
    summer: 0x46682f, spring: 0xe8c6d2, autumn: [0xb84a2a, 0xc8a040, 0x9e3a26], retain: 0, turn: 0.55,
    bark: 0x5a524b, barkStyle: 'plates', base: 0.18, leafScale: 0.85 },
  { id: 'red-cedar', name: 'Eastern red cedar', conifer: true, envelope: 'column', leaders: 1, spread: 0, limbs: 14, droop: 0.1,
    clusters: 140, card: 0.24, gaps: 0.12, leaf: 'cedar', density: 0.94,
    summer: 0x34502c, spring: 0x3c5a30, autumn: [0x4a5430], winter: 0x4f5232, retain: 1, turn: 1,
    bark: 0x6e4a36, barkStyle: 'shreds', base: 0.06, leafScale: 1 },
  { id: 'spruce', name: 'Spruce', conifer: true, envelope: 'cone', leaders: 1, spread: 0, limbs: 18, droop: 0.38,
    clusters: 190, card: 0.27, gaps: 0.1, leaf: 'spruce', density: 0.95,
    summer: 0x2f4a33, spring: 0x3f6038, autumn: [0x2f4a33], winter: 0x2d4632, retain: 1, turn: 1,
    bark: 0x5b4c41, barkStyle: 'scales', base: 0.05, leafScale: 1 },
  { id: 'pine', name: 'Pine', conifer: true, envelope: 'open', leaders: 2, spread: 0.3, limbs: 7, droop: 0.15,
    clusters: 95, card: 0.3, gaps: 0.6, irregular: 0.34, lobe: 0.27, leaf: 'pine', density: 0.86,
    summer: 0x3a5532, spring: 0x46623a, autumn: [0x3a5532], winter: 0x3d5434, retain: 1, turn: 1,
    bark: 0x7a5440, barkStyle: 'scales', base: 0.32, leafScale: 1 },
  { id: 'sweetgum', name: 'Sweetgum', envelope: 'teardrop', leaders: 1, spread: 0.05, limbs: 12, droop: 0.12,
    clusters: 135, card: 0.23, gaps: 0.3, irregular: 0.18, lobe: 0.28, leaf: 'lobed', density: 0.84,
    summer: 0x4c7a33, spring: 0x86ab4a, autumn: [0xb03a2c, 0x7c2f3f, 0xd98a34, 0xc9562c], retain: 0, turn: 0.7,
    bark: 0x716a60, barkStyle: 'furrows', base: 0.24, leafScale: 1 },
  { id: 'callery-pear', name: 'Columnar pear', envelope: 'flame', leaders: 4, spread: 0.16, limbs: 4, droop: 0, variants: 1,
    clusters: 135, card: 0.3, gaps: 0.15, irregular: 0.2, lobe: 0.27, leaf: 'small', density: 0.88, flower: 0xf4f2ea,
    summer: 0x486b38, spring: 0xf1efe4, autumn: [0x8e2f33, 0xb4552f, 0x7a2d3c], retain: 0, turn: 0.9,
    bark: 0x645c53, barkStyle: 'plates', base: 0.2, leafScale: 0.8 },
];

export const SPECIES_INDEX = new Map(SPECIES.map((s, i) => [s.id, i]));

const TOWN = {
  'silver-maple': 25, 'pin-oak': 13, 'sugar-maple': 12, hackberry: 10, 'american-elm': 9, 'green-ash': 8,
  'honey-locust': 7, 'bur-oak': 4, 'black-walnut': 4, sycamore: 3, sweetgum: 3, // cottonwoods stand by water and in the fields
};
const RURAL = {
  hackberry: 18, 'american-elm': 16, 'bur-oak': 13, 'black-walnut': 14, 'green-ash': 10, 'honey-locust': 8,
  'silver-maple': 8, cottonwood: 6, sycamore: 6, 'pin-oak': 3,
};
const WATERSIDE = { cottonwood: 30, sycamore: 26, 'silver-maple': 26, hackberry: 8, 'american-elm': 6, 'black-walnut': 4 };
// Spreading crowns favour the broad species; tall narrow crowns favour the upright ones.
const BROAD = new Set(['bur-oak', 'silver-maple', 'american-elm', 'honey-locust', 'sycamore', 'black-walnut']);
const UPRIGHT = new Set(['pin-oak', 'cottonwood', 'green-ash', 'sugar-maple', 'hackberry', 'sweetgum']);

/** Deterministic 0..1 from an integer. */
export function vegHash(n) {
  let h = Math.imul((n >>> 0) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const tableRows = new Map(), weights = []; // each table's entries, listed once
function weighted(table, u, adjust) {
  let rows = tableRows.get(table), total = 0;
  if (!rows) tableRows.set(table, rows = Object.entries(table));
  for (let i = 0; i < rows.length; i++) total += weights[i] = rows[i][1] * adjust(rows[i][0]);
  let pick = u * total;
  for (let i = 0; i < rows.length; i++) {
    pick -= weights[i];
    if (pick <= 0) return rows[i][0];
  }
  return rows[0][0];
}

/**
 * Choose a species for one tree record. `place` is { town, water } (booleans or 0..1),
 * `fit` an optional surveyed crown profile, `hint` an optional species id from a
 * street record. The answer only depends on its arguments.
 */
export function speciesFor(sourceId, height, radius, conifer, place = {}, fit = null, hint = null) {
  if (hint && SPECIES_INDEX.has(hint)) return SPECIES_INDEX.get(hint);
  const u = vegHash(sourceId * 2654435761 + 97);
  const town = place.town ? 1 : 0;
  if (conifer) {
    const slim = radius / Math.max(height, 1);
    if (slim < 0.19 || height < 7) return SPECIES_INDEX.get(u < 0.75 ? 'red-cedar' : 'spruce');
    if (town) return SPECIES_INDEX.get(u < 0.48 ? 'spruce' : u < 0.74 ? 'pine' : 'red-cedar');
    return SPECIES_INDEX.get(u < 0.62 ? 'red-cedar' : u < 0.82 ? 'pine' : 'spruce');
  }
  // Small yard trees: the ornamentals. Field-edge saplings stay native.
  if (height < 8.5 && radius < 4.6) {
    if (town && u < 0.62) return SPECIES_INDEX.get(u < 0.31 ? 'redbud' : 'crabapple');
    if (!town && u < 0.2) return SPECIES_INDEX.get('redbud');
  }
  const crownDepth = fit ? Math.max(1, height - fit.base) : height * 0.7;
  const spread = (fit ? (fit.major + fit.minor) : 2 * radius) / crownDepth;
  const adjust = (id) => {
    let w = 1;
    if (spread > 1.15 && BROAD.has(id)) w *= 1.9;
    if (spread < 0.7 && UPRIGHT.has(id)) w *= 1.9;
    if (id === 'cottonwood' && height < 16) w *= 0.15;
    if ((id === 'redbud' || id === 'crabapple') && height > 9) w = 0;
    return w;
  };
  const table = place.water ? WATERSIDE : town ? TOWN : RURAL;
  return SPECIES_INDEX.get(weighted(table, vegHash(sourceId * 40503 + 11), adjust));
}

/**
 * A coarse grid that says whether a point is in town (several buildings nearby)
 * or beside water. Built once per world from the course outlines.
 */
export function placeGrid(course, bounds, cell = 64) {
  const minX = bounds?.minX ?? -4096, minZ = bounds?.minZ ?? -4096;
  const cols = Math.max(1, Math.ceil(((bounds?.maxX ?? 4096) - minX) / cell) + 1);
  const rows = Math.max(1, Math.ceil(((bounds?.maxZ ?? 4096) - minZ) / cell) + 1);
  const houses = new Uint16Array(cols * rows);
  const water = new Uint8Array(cols * rows);
  const at = (x, z) => {
    const c = Math.floor((x - minX) / cell), r = Math.floor((z - minZ) / cell);
    return c < 0 || r < 0 || c >= cols || r >= rows ? -1 : r * cols + c;
  };
  for (const b of course?.buildings ?? []) {
    const p = b.poly?.[0];
    if (!p) continue;
    const i = at(p[0], p[1]);
    if (i >= 0 && houses[i] < 65535) houses[i]++;
  }
  const mark = (x, z) => { const i = at(x, z); if (i >= 0) water[i] = 1; };
  for (const w of course?.water ?? []) {
    const poly = w?.poly ?? w;
    if (!Array.isArray(poly)) continue;
    for (let k = 0; k < poly.length; k++) {
      const a = poly[k], b = poly[(k + 1) % poly.length];
      if (!Array.isArray(a) || !Array.isArray(b)) continue;
      const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (cell / 2)) || 1;
      for (let s = 0; s <= steps; s++) mark(a[0] + (b[0] - a[0]) * s / steps, a[1] + (b[1] - a[1]) * s / steps);
    }
  }
  return (x, z) => {
    const c = Math.floor((x - minX) / cell), r = Math.floor((z - minZ) / cell);
    let n = 0, wet = 0;
    for (let j = r - 1; j <= r + 1; j++) {
      for (let i = c - 1; i <= c + 1; i++) {
        if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
        n += houses[j * cols + i];
        wet |= water[j * cols + i];
      }
    }
    return { town: n >= 4, water: !!wet && water[Math.min(rows - 1, Math.max(0, r)) * cols + Math.min(cols - 1, Math.max(0, c))] === 1 };
  };
}

export const hintKey = (x, z) => `${(+x).toFixed(2)},${(+z).toFixed(2)}`;

/** Optional street hints: course.treeSpecies rows [x, z, speciesId] at a tree record's trunk. */
export function speciesHints(course) {
  const hints = new Map();
  for (const row of course?.treeSpecies ?? []) {
    if (Array.isArray(row) && SPECIES_INDEX.has(row[2])) hints.set(hintKey(row[0], row[1]), row[2]);
  }
  for (const [x, z] of course?.features?.sycamore ?? []) hints.set(hintKey(x, z), 'sycamore');
  return hints;
}
