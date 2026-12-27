import { squareVenue } from './square-venues.js';
import { locustFit, locustPeaks, locustTrees } from './locust-row.js';
import { courtRow } from './washington-row.js';
import { southFronts, courtSolids } from './south-washington-fronts.js';
import { fitCherryBlock, cherryPaving, cherryPeaks } from './cherry-corridor.js';
import { SURFACE, groundCopy } from './config.js';
// Washington St. Site IDs plus a surveyed point on each front edge, in metres.
// The 1298 Main Street mural and Cherry 1140 inform the square's masonry and
// awnings. The 500 and 600 blocks follow Street View. Other shop names are illustrative.
const shops = [
  [192479683, 1568.4, 'DOWNTOWN NUTRITION'],
  [310358329, 1574.8, 'Livingston County Title Co.'],
  [991893068, 1606.3, 'CHIROPRACTOR'],
  [68913671, 1598.4, 'WARREN', 163],
  [857651857, 1607.8, 'THE CLIPPER', 163],
  [353727776, 1656.1, 'HABERDASHERY'],
  [571892918, 1662.3, 'ICE CREAM'],
  [47505043, 1668.6, 'BOOKS & PAPER'],
  [903212549, 1677.9, 'WASHINGTON HALL'],
  [627900820, 1687.3, 'JEWELERS'],
  [309186818, 1693.5, 'DELI'],
  [191275640, 1699.2, 'THE PARLOUR'],
  [1013166574, 1705.1, 'PRINT SHOP'],
  [570967437, 1711.6, 'ANTIQUES'],
  [352523547, 1720, 'CORNER GRILL'],
  [202008161, 1761, 'BANK'],
  [991000055, 1769.1, 'GENERAL STORE'],
  [315952429, 1778.2, 'SODA FOUNTAIN'],
  [634797243, 1784, 'OPTICAL'],
  [896348714, 1790.9, 'BAKERY'],
  [40772028, 1799.9, 'MUSIC & RECORDS'],
  [459755846, 1808.2, 'BARBER'],
  [751885508, 1814.3, 'STITCHES'],
  [550779756, 1857.4, null],
  [469810449, 1932.4, null, 163],
  [841279051, 1951.3, null, 163],
  [86373853, 1969.5, null, 163],
  [472827175, 1984.8, null, 163],
];
const sites = new Map(shops.map(([id, z, text, x = 132], i) => [id, { x, z, text, i, kind: 'square', ...courtRow.get(id), ...southFronts.get(id) }]));
// Desktop photo numbers. Heights added only where LiDAR dropped a parapet or an upper floor.
for (const [id, x, z, kind, height] of [
  [743911827, 37.82, 1585.3, 'cherry', 4.55], // 1118, 1120, 1140
  [842188272, 37.7, 1611, 'annex'], // 1118–1120
  [275700734, 58.1, 1614, 'temple'], // 1121, 1124, 1141
  [429843175, 113, 2114, 'wash'], // 1341, 1344
  [932496395, 127, 2189, 'block'], // 1303, 1346
  [519184126, 115, 2224, 'bpWest'], // 1303, 1305, 1345: the old store is gone, the second fuel canopy stands there
  [135526207, 131, 2221, 'bp'], // 1303–1306, 1345
  [206185926, 130, 2269, 'mfa'], // 1302, 1307
  [133910660, 133, 2299, 'toro', 6.15], // 1300, 1301, 1307
  [658491041, 92.6, 2328, 'images', 6.5], // 1298, 0233
  [104748739, 236, 2300, 'fire', 7.95], // Locust 1351, 1352, 1356, 1357
])
  sites.set(id, { x, z, kind, height, ...(kind === 'bpWest' ? { text: null } : {}) }); // sunbursts only on the west canopy

export function washingtonSite(b) {
  const s = sites.get(b.id);
  if (!s || !b.poly?.length || b.venueKey || (b.door && b.photoVenue !== 'boji')) return;
  const i = b.poly.findIndex(([x, z], i) => {
    const [u, v] = b.poly[(i + 1) % b.poly.length];
    return Math.abs((x + u) / 2 - s.x) < 2 && Math.abs((z + v) / 2 - s.z) < 3 && Math.abs(z - v) > 2 && Math.abs(x - u) < 1;
  });
  if (['cherry', 'annex', 'temple'].includes(s.kind)) {
    if (i < 0 || b.frontage || b.fit || b.style?.source) return;
    return { ...s, edge: i, cherry: true };
  }
  if (s.kind === 'square') return i < 0 ? undefined : { ...s, edge: i };
  if (b.pumpCanopy ? Math.hypot(b.poly[0][0] - COVERS[s.kind].box[2], b.poly[0][1] - COVERS[s.kind].box[1]) < 1
    : b.poly.some(([x, z]) => Math.abs(x - s.x) < 2 && Math.abs(z - s.z) < 14)) return s;
}

const paving = (x, z, u, v, colour = '#bdb6a9') => ({
  material: 'concrete',
  traction: 'path',
  colour,
  poly: [
    [x, z],
    [u, z],
    [u, v],
    [x, v],
  ],
});
const lamps = (x, ...zs) => zs.map((z) => ({ type: 'light', style: 'globe', x, z, heading: 0 }));
const segment = (from, to, paving, props, road = 550181764) => ({ road, from, to, paving, props });
export const LOCUST_SURVEY = [
  // 2174–2182. Keep the angled Webster kerb in front of the parking stalls.
  {
    ...segment([223.1,1646.8],[244.6,1645.2],[paving(235.54,1634.98,241.18,1641.82)],[],18570239),
    finish:{lights:false},poles:[],
  },
  {
   ...segment([244.6,1645.2],[245,1593.9],[
    paving(234.54,1593.9,241.32,1634.98),paving(217.81,1632.52,235.54,1636.16),
    paving(200.55,1617.5,217.81,1636.16,'#baaa98'),
    paving(200.55,1636.16,217.81,1642.92,'#716f6d'),
    paving(217.81,1636.16,235.54,1642.92,'#706e69'),paving(248.22,1593.9,256.04,1635),
   ],[...lamps(236.82,1605.43,1630.75),...lamps(253.9,1599.91,1627.2),...lamps(232.93,1635.35).concat(lamps(214,1634.52)).map(lamp => ({...lamp, banner:true})),
    ...Array.from({length:6},(_,i)=>{const x=218.63+3.127*i;return {type:'parking-paint',lift:.111,x,z:1639.04,a:[x,1636.54],b:[x,1641.52]}})
   ],18568646),
   finish:{lights:false,markings:'none',kerb:'square',gutter:.2},poles:[],
  },
  {
   ...segment([245.1,1579.4],[245.4,1548.2],[paving(234.49,1557.8,241.72,1579.4),paving(216.38,1571.26,234.55,1579.4,'#76726a'),
    paving(248.71,1556.68,255.27,1579.4),paving(255.26,1556.68,268,1571.26),paving(268,1556.68,289.5,1568.51),paving(255.26,1576.56,290,1579.4)
   ],[...lamps(237.51,1565.54),...lamps(252,1578.54)],18568646),
   finish:{lights:false,markings:'none'},poles:[],
  },
  segment([245,1593.9],[245.1,1579.4],[paving(248.57,1579.4,255.98,1593.9),paving(255.98,1579.4,289.5,1589.9),paving(234.61,1579.4,241.58,1593.9)],[],18568646),
  {
   ...segment([246.6,1741.4],[244.6,1645.2],[paving(248.18,1650.4,255.97,1727.18),
    paving(255.97,1648.59,287.23,1652.85)
   ],[...lamps(252.24,1653.71),...lamps(253.6,1676.61,1697.17,1718.52),{type:'hydrant',x:251.86,z:1651.69,heading:0}],18568646),
   finish:{lights:false,markings:'none'},poles:[],
  },
];
export const WASHINGTON_SURVEY = [
  ...cherryPaving,
  {
    ...segment([49.5, 1643.4], [48.8, 1548.8], [
      paving(37.6, 1577.6, 45.55, 1597.2),
      paving(37.55, 1597.2, 39, 1627.9),
      { ...paving(39, 1597.2, 45.72, 1629.8, '#716e69'), material: 'asphalt' },
      paving(52.98, 1600.5, 58.3, 1636.2),
      paving(58.3, 1634.65, 77.9, 1636.21),
    ], [
      { type: 'hydrant', x: 54.3, z: 1634.02, heading: 0 },
      ...Array.from({ length: 10 }, (_, i) => {
        const z = 1598.7 + i * 3.16;
        return { type: 'parking-paint', lift: 0.089, x: 41.8, z, a: [39.1,z], b: [44.5,z] };
      }),
    ], 18569507),
    finish: { surface: 'asphalt', kerb: 'square', gutter: 0.22, markings: 'none' },
    poles: [[43.5, 1614.5], [43.2, 1594.55]],
  },
  // Locust workshop from 1350, 1353. Leave turf along the south side.
  {
    ...segment([249.7, 2337.5], [248.7, 2243.1], [
      { ...paving(253, 2273.3, 266.16, 2287.24), poly: [
        [252.9,2272.7],[265.98,2273.3],[266.29,2287.22],[253,2287.5],
      ] },
      paving(254.8, 2287.45, 256.15, 2324.3),
      paving(252.85, 2292.26, 271.4, 2295.75),
      paving(255.85, 2304.69, 262.43, 2307.36),
      paving(255.2, 2323.1, 281, 2324.54),
    ], [], 18568646),
    poles: [[253.87, 2289], [253.7, 2258.2]],
  },
  segment(
    [148.7, 1643.9],
    [147.7, 1548.5],
    [paving(131, 1559, 139, 1618), paving(158, 1593, 163, 1613)],
    [...lamps(135.5, 1569), ...lamps(135.8, 1605)], // behind the parking lane's kerb
  ),
  segment([148.6, 1741.4], [148.7, 1643.9], [paving(131, 1653, 139.4, 1726)], [...lamps(138, 1657, 1722), ...lamps(136.2, 1680, 1701)]),
  segment([149, 1839.4], [148.6, 1741.4], [paving(131, 1757, 139.5, 1818)], [...lamps(138, 1763), ...lamps(136.4, 1787), ...lamps(136.5, 1811)]),
  segment([149.9, 2036.7], [149, 1839.4], [paving(130, 1849, 139.6, 1866), paving(161.1, 1923, 164, 1992), paving(159, 1963.2, 161.1, 1972.4)], lamps(138, 1857)),
  segment(
    [150.4, 2155.5],
    [150.1, 2080],
    [
      paving(111, 2100, 140, 2149, '#a29d94'),
      paving(140, 2104, 142, 2115, '#a29d94'),
      paving(140, 2132, 142, 2142, '#a29d94'),
    ],
  ),
  segment(
    [150.7, 2244.1],
    [150.4, 2155.5],
    [paving(99, 2196, 141, 2238, '#b7b2a9'), paving(126, 2182, 140, 2196), paving(105, 2238, 141, 2241)],
    Array.from({ length: 6 }, (_, i) => {
      const x = 100.94 + i * 2.86;
      return { type: 'parking-paint', lift: 0.114, x, z: 2229, a: [x, 2226.8], b: [x, 2231.45] };
    }),
    550181763,
  ),
  segment(
    [157.2, 2338.8],
    [150.7, 2244.1],
    [
      paving(108, 2250, 142, 2292, '#aba69d'),
      paving(133, 2292, 142, 2304.25),
      paving(84.38, 2327.5, 88.4, 2333),
      paving(91.21, 2324.6, 96.7, 2330.5),
      paving(108, 2292, 133, 2294.32),
      paving(236, 2262, 241, 2320),
    ],
    [],
    550181763,
  ),
];

// Narrow LiDAR peaks matching roof heights above open sidewalk and forecourt.
// Match all four source fields so a future survey can restore real vegetation.
const roofPeaks = [
  ...cherryPeaks,
  // 1353–1354. Obsolete tree returns at the paired iron gateposts and the hip.
  [255.5, 2309.5, 10.242523, 5],
  [255.5, 2313.5, 10.432449, 4.5],
  [268.5, 2299.5, 10.132614, 1.5, 1],
  // Cherry Street 1118–1124. Four parapet returns and the pole beside the lot.
  [38.5, 1588.5, 7.694351, 2, 1],
  [57.5, 1614.5, 8.500366, 2],
  [57.5, 1609.5, 8.399185, 1.5],
  [57.5, 1625.5, 8.396179, 2],
  [43.5, 1614.5, 10.796158, 2],
  [92.5, 2325.5, 6.85323, 3],
  [92.5, 2322.5, 6.59089, 2, 1],
  [132.5, 1679.5, 15.5558, 2, 1],
  [132.5, 1674.5, 15.247, 1.5, 1],
  [133.5, 1784.5, 12.419, 1.5, 1],
  [132.5, 1657.5, 11.2115, 1.5, 1],
  [133.5, 1570.5, 9.8642, 1.5],
  [132.5, 1693.5, 10.5216, 1.5, 1],
  [133.5, 1565.5, 9.5748, 1.5, 1],
  [133.5, 1806.5, 10.197, 1.5, 1],
  [133.5, 1801.5, 9.8227, 1.5, 1],
  [132.5, 1690.5, 10.5357, 2, 1],
  [133.5, 1815.5, 9.548, 1.5],
  [133.5, 1604.5, 10.1514, 1.5],
  [133.5, 1774.5, 9.8418, 1.5, 1],
  [131.5, 1859.5, 8.5458, 4.5],
  [131.5, 1852.5, 8.401, 2.5, 1],
  [161.5, 1964.5, 6.0586, 1.5],
  [161.5, 1600.5, 8.759, 3],
  [161.5, 1607.5, 8.7885, 3],
  [161.5, 1612.5, 8.8553, 2.5],
  [237.5, 2303.5, 8.1006, 3],
  [127.5, 2189.5, 7.0646, 4],
  [234.5, 2291.5, 7.6556, 2.5, 1],
  [234.5, 2284.5, 7.5845, 2.5, 1],
  [234.5, 2278.5, 7.5388, 2.5],
  [234.5, 2271.5, 7.4813, 2.5],
  [123.5, 2307.5, 6.4779, 3],
  [233.5, 2293.5, 7.4928, 2.5],
  [123.5, 2293.5, 5.9447, 1.5, 1],
  [238.5, 2310.5, 8.3869, 3],
  [131.5, 2219.5, 5.0414, 4.24],
  [103.5, 2293.5, 5.7848, 3.5],
  [131.5, 2259.5, 5.6121, 3],
  [134.5, 2298.5, 6.5726, 3],
  [131.5, 2274.5, 5.6541, 3],
  [131.5, 2265.5, 5.6801, 3],
  [116.5, 2213.5, 4.6752, 3],
  [116.5, 2220.5, 4.6788, 3],
  [116.5, 2293.5, 5.9872, 1.5, 1],
  [106.5, 2206.5, 3.9916, 3],
  [107.5, 2208.5, 3.9553, 3],
  [111.5, 2293.5, 6.037, 2, 1],
  [114.5, 2105.5, 4.5828, 3],
];
// Forecourt roofs measured from the 2026 photos (1303, 1305, 1345; MFA 1302, 1307): outline [x0, z0, x1, z1], clear
// height, fascia depth, and for each island the pump's x and z and the z of its column.
const COVERS = {
  bp: { box: [124.15, 2214.35, 131.85, 2227.85], y: 4.5, h: 1.3, pumps: [[128, 2225.2, 2225.2], [128, 2217.6, 2217.6]] },
  bpWest: { box: [105.9, 2210.3, 115, 2228.5], y: 4.5, h: 1.3, pumps: [[110.2, 2225.6, 2225.6], [110.1, 2213.5, 2213.5]] },
  mfa: { box: [116.7, 2262.8, 126.1, 2272], y: 4.7, h: 0.87, pumps: [[121.4, 2264.9, 2263.7], [121.4, 2269.7, 2270.9]] },
};
const coverRing = ([a, b, c, d]) => [[c, b], [a, b], [a, d], [c, d]];
// The same island frames place the mesh and its solid collision footprint.
export function pumpSheds(kind) {
  const { box: [x0, z0, x1, z1], y, h, pumps } = COVERS[kind];
  return [{ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, y, h, islands: pumps.map(([x, z, pole]) => [z1 - z, x - x1, z1 - pole]) }];
}
const pumpIslands = (b, kind) => COVERS[kind].pumps.map(([x, z]) => ({
  id: b.id, poly: [[x - 0.61, z - 1.42], [x + 0.61, z - 1.42], [x + 0.61, z + 1.42], [x - 0.61, z + 1.42]],
}));
export function withWashingtonSites(course) {
  if (!course.buildings?.some((b) => washingtonSite(b) || fitCherryBlock(b) || locustFit(b))) return course;
  const buildings = course.buildings.map((b) => {
    const locust = locustFit(b);
    if (locust) return locust;
    const corridor = fitCherryBlock(b);
    if (corridor) return corridor;
    if (b.id === 479031918 && !b.frontage && !b.fit && !b.door && !b.venueKey && b.kind === 'house'
      && b.poly.length === 4 && Math.hypot(b.poly[2][0] - 262.38, b.poly[2][1] - 2299.76) < .2) {
      return { ...b, frontage: 'locust-victorian', roof: 'hip', ridge: 13.14,
        roofParts: b.roofParts?.map(r => ({ ...r, type: 'hip', ridge: 10.68, ridgeDir: r.angle })),
        style: { ...b.style, wall: 'siding', wallColour: '#e7ce78', trim: '#f5f0e0', roofColour: '#797775' } };
    }
    const s = washingtonSite(b);
    if (!s) return b;
    const cover = COVERS[s.kind];
    return {
      ...b,
      kind: cover ? 'carport' : 'commercial',
      height: cover ? cover.y + cover.h : s.height ?? b.height,
      ridge: cover ? cover.y + cover.h : s.kind === 'cherry' ? 7.3 : s.kind === 'block' ? 7.2 : (s.height ?? b.height),
      ...(s.south === 'steel' ? { venueSolids: courtSolids(b.id) } : {}),
      ...(cover ? { pumpCanopy: true, surveyedPoly: b.surveyedPoly ?? b.poly, poly: coverRing(cover.box), roofParts: undefined,
        coverSolids: pumpIslands(b, s.kind), ...(s.kind === 'bpWest' ? { name: '', roof: 'flat' } : {}) } : {}),
    };
  }).map(squareVenue);
  // Young sidewalk trees on the courthouse block, between globe lamps and storefronts.
  const trees=buildings.some(b=>washingtonSite(b)?.front==='press')?
    [[136.84,1660.1,5.2,1.37,0],[137.02,1685.5,4.98,1.26,0],[137.08,1704,5.37,1.29,0]]:[];
  const addedLocust = buildings.some((b, i) => b.locustRow && !course.buildings[i].locustRow);
  if (addedLocust) trees.push(...locustTrees);
  // Concrete approach from the double doors to the sidewalk on Webster.
  const features = buildings.some(b=>b.photoVenue==='roller') && !course.features?.surveyedPavement?.some(p=>p.rinkApron)
    ? { ...course.features, surveyedPavement:[...(course.features?.surveyedPavement ?? []), {
      ...paving(76.85,1620.34,92.58,1640.9,'#858481'), lift:.04, rinkApron:true,
    }] } : course.features;
  return { ...course, buildings, features, photoTrees:[...(course.photoTrees??[]),...trees], photoTreeExclusions: [...(course.photoTreeExclusions ?? []), ...roofPeaks, ...(addedLocust ? locustPeaks : [])] };
}

// LiDAR tagged the forecourt roofs as solid buildings. Re-open only building
// cells under these isolated canopies; leave the source raster intact.
export function withWashingtonGround(grid, course, raw) {
  if (!raw || !grid) return raw;
  let out = raw;
  for (const b of course.buildings ?? []) {
    if (!b.pumpCanopy && b.cherryBlock?.key !== 'bank') continue;
    // The mapped outline too: it covers more ground than the roof (or, at the BP, the shop that stood there).
    const ring = [...(b.surveyedPoly ?? []), ...b.poly];
    const xs = ring.map((p) => Math.floor((p[0] - grid.x0) / grid.cell));
    const zs = ring.map((p) => Math.floor((p[1] - grid.z0) / grid.cell));
    for (let j = Math.max(0, Math.min(...zs)); j <= Math.min(grid.h - 1, Math.max(...zs)); j++)
      for (let i = Math.max(0, Math.min(...xs)); i <= Math.min(grid.w - 1, Math.max(...xs)); i++) {
        const index = j * grid.w + i;
        if (raw[index] !== SURFACE.BUILDING) continue;
        if (out === raw) out = groundCopy(raw);
        out[index] = SURFACE.PATH;
      }
  }
  return out;
}
