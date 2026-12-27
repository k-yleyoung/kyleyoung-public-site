// Round four: paved ground the street photos show and the game drew as lawn, on eight mid-north places, and one
// building the map lacks.
//
// Outlines are traced from the NAIP 2024 orthophoto tiles (3 px/m). The police station was built after those tiles,
// so its walks, apron, bollards and hatching come from pixel rays of 1125 and 1126, checked against each other.
// Everything uses the systems already in place: paving and paint are `features.surveyedPavement` rows, small solids are
// `site-wall` features (and the pole sign and tires `streetDetails`) of the building they stand beside, and false scan
// returns are `photoTreeExclusions`.
import { photoPass, sash, grid, man, overhead } from './photo-kit.js';
import { group, frame } from './north-washington-fronts.js';

const SOURCE = 'dec21b-sites';
const newConcrete = '#d3cec2', oldConcrete = '#c9c0ae', asphalt = '#7f7c79', chat = '#cdc6b6', yellow = '#e2cf8c';

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const walk = (poly, colour = oldConcrete) => ({ poly, material: 'concrete', colour, traction: 'path' });
const lot = (poly, material = 'concrete', colour = oldConcrete, extra) => ({ poly, material, colour, driveable: true, ...extra });
const kerb = (x0, z0, x1, z1) => ({ poly: rect(x0, z0, x1, z1), material: 'kerb' });
/** A painted line between two plan points. */
function line([x0, z0], [x1, z1], colour, w = .11) {
  const l = Math.hypot(x1 - x0, z1 - z0), u = (z1 - z0) * w / 2 / l, v = (x0 - x1) * w / 2 / l;
  return { poly: [[x0 + u, z0 + v], [x1 + u, z1 + v], [x1 - u, z1 - v], [x0 - u, z0 - v]].map(p => p.map(q => +q.toFixed(3))),
    material: 'stall-paint', ...(colour ? { colour } : {}) };
}
const stalls = (x0, step, count, z0, z1) => Array.from({ length: count }, (_, i) => line([x0 + i * step, z0], [x0 + i * step, z1]));
/** Diagonal bars across a plan rectangle, south-west to north-east. */
function hatch(x0, z0, x1, z1, step) {
  const rows = [];
  for (let c = x0 + z0 + step; c < x1 + z1 - .2; c += step) {
    const a = Math.max(x0, c - z1), b = Math.min(x1, c - z0);
    if (b - a > .25) rows.push(line([a, c - a], [b, c - b], yellow, .09));
  }
  return rows;
}
const solid = (poly, height, material, colour) => ({ kind: 'site-wall', poly, height, material, colour });
const post = (x, z, colour, r = .12) => ({ ...solid(rect(x - r, z - r, x + r, z + r), 1, 'metal', colour), nearOnly: true });

/** A row of tires on edge, side by side along a -> b: one eight-sided ring each, in two shades of worn rubber. */
function tireRow(g, [x0, z0], [x1, z1], y = .4, r = .4, each = .27) {
  const L = Math.hypot(x1 - x0, z1 - z0), t = [(x1 - x0) / L, (z1 - z0) / L], n = Math.max(1, Math.round(L / each));
  const at = (d, i, k = r) => { const a = i * Math.PI / 4, s = Math.cos(a) * k; return [x0 + t[0] * d - t[1] * s, y + Math.sin(a) * k, z0 + t[1] * d + t[0] * s]; };
  for (let j = 0; j < n; j++) for (let i = 0; i < 8; i++) {
    const a = (i + .5) * Math.PI / 4;
    if (Math.sin(a) > -.8) g.face([at(L * j / n, i), at(L * (j + 1) / n, i), at(L * (j + 1) / n, i + 1), at(L * j / n, i + 1)], j % 2 ? '#38393b' : '#2a2b2d', 'PLAIN', [-t[1] * Math.cos(a), Math.sin(a), t[0] * Math.cos(a)]);
  }
  for (const [d, s] of [[0, -1], [L, 1]]) for (const [k, c, o] of [[r, '#2a2b2d', 0], [r * .55, '#131415', .01]])
    g.face(Array.from({ length: 8 }, (_, i) => at(d + s * o, i, k)), c, 'PLAIN', [t[0] * s, 0, t[1] * s]);
}
/** One worn tire lying any way round: tread, the wall that shows and the dark hole. `axis`: a unit vector out of that wall. */
function looseTire(g, [x, y, z], axis, r, w, c) {
  const [ax, ay, az] = axis, h = Math.hypot(ax, az) || 1, p = h > .05 ? [-az / h, 0, ax / h] : [1, 0, 0], q = [ay * p[2] - az * p[1], az * p[0] - ax * p[2], ax * p[1] - ay * p[0]];
  const at = (i, k, d) => { const a = i * Math.PI / 4, s = Math.cos(a) * k, t = Math.sin(a) * k; return [x + p[0] * s + q[0] * t + ax * d, y + p[1] * s + q[1] * t + ay * d, z + p[2] * s + q[2] * t + az * d]; };
  for (let i = 0; i < 8; i++) { const m = at(i + .5, 1, 0); g.face([at(i, r, -w / 2), at(i + 1, r, -w / 2), at(i + 1, r, w / 2), at(i, r, w / 2)], c, 'PLAIN', [m[0] - x, m[1] - y, m[2] - z]); }
  g.face(Array.from({ length: 8 }, (_, i) => at(i, r, w / 2)), c, 'PLAIN', axis).face(Array.from({ length: 8 }, (_, i) => at(i, r * .56, w / 2 + .012)), '#141517', 'PLAIN', axis);
}
/** The heap in front of and beside the two box trailers (2185): a dark mound with tires strewn over the side the street sees, two off a tractor. */
function tireHeap(g) {
  const base = -.35, mound = (lo, hi, y) => { lo.forEach((p, i) => { const q = lo[(i + 1) % 4], a = hi[i], b = hi[(i + 1) % 4], m = [(p[0] + q[0] - a[0] - b[0]) / 2, 1.2, (p[1] + q[1] - a[1] - b[1]) / 2]; g.face([[p[0], base, p[1]], [q[0], base, q[1]], [b[0], y, b[1]], [a[0], y, a[1]]], '#303133', 'PLAIN', m); }); g.face(hi.map(([x, z]) => [x, y, z]), '#353638', 'PLAIN', [0, 1, 0]); };
  mound([[265.6, 1482], [268.8, 1492.4], [270.7, 1492.4], [272, 1482]], [[267.4, 1483], [269.6, 1491], [270.4, 1491], [271.6, 1483]], 1.05); mound([[270.4, 1482], [270.4, 1489.2], [281.5, 1488.2], [281.5, 1482.4]], [[270.8, 1483], [270.8, 1488.3], [279.5, 1487.2], [279.5, 1483.4]], 1.05);
  const part = (i, b) => { let f = 1, r = 0; for (; i; i = Math.floor(i / b)) r += (f /= b) * (i % b); return r; }, shades = ['#3b3c3e', '#2f3032', '#4b4a47', '#37383a', '#57534d'];
  for (let i = 1; i <= 31; i++) {
    const v = part(i, 2), k = part(i, 3), turn = part(i, 5) * Math.PI * 2, z = 1482.2 + v * 10, west = 265.7 + v * 3.1, deep = k * Math.min(4.2, 270.6 - west), slope = Math.min(1.05, deep * .85), low = deep < .8;
    const tilt = low ? .45 + part(i, 7) * .5 : .75 + part(i, 7) * .25, h = Math.sqrt(1 - tilt * tilt), a = low ? Math.PI + (part(i, 5) - .5) * 1.6 : turn; // the outer ones lean against the heap, their wall toward the street
    looseTire(g, [west + deep, base + .18 + slope + (low ? .2 : .1 + part(i, 11) * .3), z], [Math.cos(a) * h, tilt, Math.sin(a) * h], .38 + part(i, 13) * .12, .26, shades[i % 5]);
  }
  looseTire(g, [270.9, base + .72, 1493.4], [-.78, .6, .18], .82, .5, '#3a3a39'); looseTire(g, [272.3, base + .72, 1495.1], [-.7, .66, -.27], .8, .5, '#444340');
}
/** The blue Goodyear cabinet on its dark post, and the tires along the shed and in the yard (2185, 2187). */
function tireYard() {
  const sign = group({ at: [254.9, 1468.4] }), A = [252.4, 1468.4], B = [257.3, 1468.4], steel = '#3a3d42';
  sign.post(254.9, 1468.4, .34, -.2, 4.8, steel, 'METAL').box(frame(A, B), 0, 4.75, 4.9, 1.65, .22, .44, '#c9ccce', 'METAL', { bottom: true, back: true });
  sign.box(frame([254, 1468.4], [255.8, 1468.4]), 0, 4.58, 1.8, .17, .15, .3, steel, 'METAL', { bottom: true, back: true });
  for (const f of [frame(A, B), frame(B, A)]) sign.quad(f, .09, 4.84, 4.72, 1.47, .23, '#2f68c4').label(f, .35, 5.15, 4.2, .85, .24, 'GOODYEAR', '#f4f1e6');
  const tires = group({ near: true, at: [253.9, 1475.5] }), heap = group({ near: true, at: [268, 1487] });
  tireRow(tires, [254.05, 1473.2], [254.05, 1478.6]);
  tireHeap(heap);
  return [sign.data(), tires.data(), heap.data()];
}

// needs: the building that places the site. paving: surveyed rows. solids and details: fixtures drawn with `on`
// (default: needs).
export const SITES = [
  {
    name: 'Police station, Cherry and Webster', needs: 63100898, photos: [1125, 1126, 1119], on: 1025194482,
    paving: [
      // Parking lanes: Cherry is 12 m kerb to kerb here, the mapped carriageway 7 m.
      lot([[44.1, 1653.4], [46.15, 1653.4], [46.7, 1734], [44.1, 1734]], 'asphalt', asphalt),
      lot([[52.85, 1679], [56, 1679], [56, 1734], [53.4, 1734]], 'asphalt', asphalt),
      // Sally-port apron, flared at the street.
      lot([[32.15, 1696.95], [37, 1696.95], [41.6, 1696.5], [44, 1695.3], [44, 1709.2], [41.9, 1705.4], [39.4, 1703.8], [32.15, 1704.1]], 'concrete', newConcrete),
      walk([[41.6, 1696.5], [41.6, 1652.2], [44, 1652.2], [44, 1695.3]], newConcrete),
      walk([[37.05, 1684.9], [37.05, 1669], [41.6, 1669], [41.6, 1684.2]], newConcrete),
      walk([[38.45, 1708.9], [41.75, 1708.6], [44, 1709.2], [44, 1711.4], [40.1, 1711.5], [40.3, 1733.2], [38.75, 1733.2]]),
      { poly: [[37.05, 1687.7], [38, 1687.7], [38, 1696.6], [37.05, 1696.6]], material: 'gravel', colour: '#8f8780' },
      kerb(43.95, 1653.4, 44.13, 1695.2), kerb(43.95, 1711.4, 44.13, 1734), kerb(55.95, 1679, 56.13, 1729.8),
      // The L-shaped no-parking bay in front of the apron.
      line([47.5, 1697.9], [44.3, 1697.6], yellow), line([44.3, 1695.9], [46.05, 1695.9], yellow), line([46.05, 1695.9], [46, 1689.4], yellow),
      line([46, 1689.4], [47.5, 1689.2], yellow), line([47.5, 1689.2], [47.5, 1697.9], yellow),
      ...hatch(44.35, 1695.9, 47.45, 1697.75, .95), ...hatch(46.05, 1689.4, 47.45, 1695.9, .95),
    ],
    solids: [
      ...[[32.85, 1703.8], [32.9, 1699.1], [34.1, 1699.05], [35.3, 1699.05], [36.5, 1699.05], [37.8, 1699.05]].map(([x, z]) => post(x, z, '#e3b83a')),
      // Transformer cabinet on its pad.
      { ...solid(rect(40.35, 1694.15, 41.75, 1696.15), .25, 'concrete', '#b9b4a8'), nearOnly: true }, solid(rect(40.55, 1694.4, 41.5, 1695.95), 1, 'metal', '#4d5c4b'),
      // Limestone planters under the louvres and the sign wall, two concrete benches and two dark posts at the entry.
      solid(rect(37.02, 1679.6, 38.6, 1687.5), .75, 'stone', '#cbc4b3'), solid(rect(37.02, 1661.5, 38.6, 1668.9), .75, 'stone', '#cbc4b3'),
      ...[1677.6, 1673].map(z => solid(rect(40.2, z - .75, 40.75, z + .75), .48, 'concrete', '#c9c4b8')),
      post(41.3, 1679.2, '#2a2c30', .13), post(41.3, 1671.4, '#2a2c30', .13),
    ],
    // Returns over the west lawn (bare in the tiles, open sky in 1126) and on the Jackson corner pole (1127).
    trees: [[6.5, 1668.5, 16.188, 5, 0], [7.5, 1663.5, 15.611, 6, 0], [43.5, 1733.5, 11.765, 2, 0]],
  },
  {
    name: 'Office lot, Jackson and Cherry', needs: 474015004, photos: [1127],
    paving: [
      walk([[4.15, 1718.95], [38.4, 1718.85], [38.4, 1720], [4.15, 1720.3]]),
      lot([[4.15, 1720.3], [38.4, 1720], [38.4, 1733.2], [4.15, 1733.7]], 'asphalt', '#73716f'),
      walk([[4.15, 1733.7], [38.75, 1733.2], [40.3, 1733.2], [40.3, 1735], [4.15, 1735.4]]),
      lot([[4.15, 1735.4], [12.5, 1735.3], [13.6, 1739.1], [4.15, 1739.1]], 'asphalt', '#73716f'),
      // Wheel stops along the building.
      ...Array.from({ length: 11 }, (_, i) => kerb(+(5.4 + i * 2.95).toFixed(2), 1720.75, +(7.2 + i * 2.95).toFixed(2), 1720.92)),
    ],
  },
  {
    name: 'Public lot, Cherry and Jackson', needs: 725218698, photos: [1122],
    paving: [
      lot([[57.4, 1679], [93.1, 1679], [93.3, 1730], [57.4, 1730]], 'concrete', '#c8bcab', { holes: [[[58.1, 1684], [62, 1689.2], [58.1, 1690]]] }),
      lot([[57.4, 1730.2], [93.3, 1730.2], [93.3, 1739], [57.4, 1739]], 'asphalt', asphalt),
      kerb(57.4, 1729.95, 93.3, 1730.13),
      ...stalls(61.1, 3.18, 10, 1689, 1694.8), ...stalls(60.6, 3.25, 10, 1721.6, 1728.8),
    ],
  },
  {
    name: 'Workshop yard and corner lot, Calhoun and Washington', needs: 8104585, photos: [1117],
    paving: [
      { ...lot([[76.5, 1497], [94.8, 1497], [94.8, 1540.4], [73.4, 1541.2], [79, 1533], [80.5, 1520], [78, 1508]], 'gravel', chat) },
      lot([[73.4, 1541.2], [94.8, 1540.4], [94.8, 1545.1], [72, 1545.1]]),
      lot([[94.8, 1540.4], [111.8, 1540.4], [111.8, 1537.1], [120.1, 1537.1], [120.1, 1520.4], [130, 1520.4], [130, 1517.8], [138.3, 1517.8], [138.3, 1545], [94.8, 1545.1]]),
      walk([[56.2, 1498], [57.5, 1498], [57.5, 1541], [73.4, 1541.2], [72.7, 1542.8], [56.2, 1542.6]]),
    ],
    // Roof returns of the workshop, and of the demolished house on the corner lawn: 1117 looks straight across it.
    trees: [[98.5, 1517.5, 4.078, 2, 0], [114.5, 1538.5, 5.234, 2.5, 0], [121.5, 1529.5, 4.971, 3, 0],
      [69.5, 1528.5, 8.374, 5.768, 0], [63.5, 1519.5, 16.166, 1.5, 1], [71.5, 1520.5, 11.42, 4, 0], [73.5, 1517.5, 10.648, 3, 1], [84.5, 1497.5, 8.471, 2, 0]],
  },
  {
    name: 'Shop lot, Polk and Washington', needs: 378208713, photos: [1103, 1101],
    paving: [
      lot([[81.9, 1307.3], [129.5, 1306.8], [130, 1317.5], [137.6, 1317.8], [137.6, 1344.6], [97, 1344.6], [97, 1340.2], [84, 1338.6], [81.9, 1337.4]],
        'concrete', '#c9bfad', { holes: [[[131.5, 1323.5], [134.2, 1323.5], [134.2, 1342], [131.3, 1342]]] }),
      walk([[76.6, 1342.4], [97, 1342.2], [97, 1344.4], [76.6, 1344.6]]),
    ],
    trees: [[116.5, 1324.5, 5.547, 2.5, 0], [121.5, 1331.5, 5.153, 2.5, 0], [82.5, 1323.5, 3.516, 3.357, 0]],
  },
  {
    name: 'Tire shop yard, Locust Street', needs: 386013159, photos: [2185, 2187], on: 672263021, details: tireYard(),
    paving: [
      lot([[249.6, 1481.6], [265.5, 1481.4], [271, 1491.5], [270.6, 1498.5], [275.2, 1500], [275.2, 1502.3], [254.9, 1502.3], [254.9, 1524.6], [249.6, 1524.6]],
        'concrete', '#c7bcab'),
      walk([[252.4, 1455], [253.7, 1455], [253.7, 1481.6], [252.4, 1481.6]]),
    ],
    trees: [[265.5, 1477.5, 4.454, 3, 0]],
  },
  {
    name: 'West Calhoun Street walks and drives', needs: 421772027, photos: [219, 218, 221],
    paving: [
      walk([[-302, 1541.4], [-190, 1541], [-190, 1542.4], [-302, 1542.8]]),
      walk([[-302, 1557.2], [-190, 1557.2], [-190, 1558.6], [-302, 1558.6]]),
      ...[[-290, -287.6, 1533.2], [-284.3, -281.3, 1530.6], [-227.4, -223.2, 1529.9], [-211.4, -208.4, 1530.9]].flatMap(([a, b, z]) => [
        lot([[a, z], [b, z], [b, 1541.1], [a, 1541.1]]), lot([[a, 1542.7], [b, 1542.7], [b + .7, 1545.4], [a - .7, 1545.4]])]),
    ],
  },
  {
    name: 'Cherry and Calhoun, north-west corner', needs: 1005603237, photos: [1116],
    paving: [
      walk([[38.2, 1490], [39.6, 1490], [39.6, 1545], [38.2, 1545]]),
      walk([[9, 1540.8], [38.2, 1540.8], [38.2, 1542.2], [9, 1542.2]]),
      lot([[4.6, 1534.6], [8.6, 1534.6], [9, 1540.8], [9.2, 1545], [4.2, 1545]]),
    ],
    // Two utility poles, two roof edges and a crown return over the walk; 1116 sees the house front through all of them.
    trees: [[40.5, 1542.5, 11.459, 2, 0], [-2.5, 1543.5, 13.115, 2, 0], [24.5, 1533.5, 9.006, 3, 0], [8.5, 1530.5, 4.523, 3, 0],
      [39.5, 1522.5, 13.029, 5.5, 0]],
  },
];

// The tan ribbed-steel workshop on West Calhoun, west of Washington (1117): a low white roof, an overhead door and a glazed
// shopfront between red trims on the street side, a lower block with a dark mansard behind its east corner.
const WORKSHOP = -2112110, tan = '#b49168', red = '#b4583c';
const strip = (face, u, w, colour) => ({ kind: 'cladding', face, u0: u - w, u1: u + w, y0: 0, y1: 4.35, material: 'metal', colour });
const ADDED = {
  id: WORKSHOP, kind: 'commercial', name: '', height: 4.4, ridge: 5, roof: 'gable', storeys: 1, front: Math.PI,
  poly: [[95, 1517], [111.7, 1517], [111.7, 1521.5], [120, 1521.5], [120, 1537], [111.7, 1537], [111.7, 1540.3], [95, 1540.3]],
  style: {},
};
const workshop = photoPass({ name: 'Calhoun workshop', homes: [[WORKSHOP, {
  street: 'West Calhoun Street', camera: [48.74, 1557.41], views: [1117], maxDistance: 60,
  parts: [{ c: [103.35, 1528.65], w: 23.3, d: 16.7, angle: 0, datum: 240.2, eave: 4.4, ridge: 5, type: 'gable', ridgeDir: 0, heading: 'compass', continuous: true },
    { c: [115.85, 1529.25], w: 15.5, d: 8.3, angle: 0, datum: 240.6, eave: 4.5, ridge: 4.5, type: 'flat', ridgeDir: 0, heading: 'compass', continuous: true, stepWalls: true }],
  style: { wall: 'metal', wallColour: tan, roof: 'gable', roofMaterial: 'metal', metalPanelWidth: .6, roofColour: '#dcdcd6', trim: '#e6e2d8', form: 'commercial' },
  fit: { foundation: { height: .1, material: 'concrete', colour: '#b8b1a3' }, noSign: true, blankFaces: ['front', 'left', 'right', 'back'] },
  add: [overhead(.08, 2.5, 3.3, 'front', '#e9e7e0', { panels: [1, 8] }), strip('front', .325, .009, red), strip('front', .612, .009, red),
    man(.415, 'front', '#d8dcdc'), grid({ ...sash(.514, 3.1, null, .45, 2.1), style: 'picture', frame: '#dfe2e2' }, [3, 1]),
    grid({ ...sash(.36, .9, null, .45, 2.1), style: 'picture', frame: '#dfe2e2' }, [1, 1]),
    { kind: 'cladding', face: 'front', u0: .67, u1: 1, y0: 3.2, y1: 5.3, material: 'metal', colour: '#34383d' },
    man(.05, 'right', '#e4e2da')],
}]] });

// The alley beside the workshop: mapped as a straight line through its west wall; the yard passes 3 m further west.
const ALLEY = { id: 845356501, from: [94.5, 1489.9], to: [94.8, 1548.7], pts: [[94.5, 1489.9], [94, 1497], [92, 1502], [92, 1541], [94.8, 1548.7]] };

export const dec21bSiteIds = SITES.map(s => s.needs);
export const DEC21B_ADDED = [WORKSHOP];

export const dec21bSitesPass = {
  name: 'Mid-north paved sites and the Calhoun workshop (round four)',
  fit(b) { return b; },
  finish(course) {
    if (!Array.isArray(course?.buildings) || course.features?.surveyedPavement?.some(row => row.source === SOURCE)) return;
    const at = id => course.buildings.findIndex(b => b?.id === id);
    const sites = SITES.filter(s => at(s.needs) >= 0);
    if (!sites.length) return;
    course.features = { ...course.features, surveyedPavement: [...(course.features?.surveyedPavement ?? []),
      ...sites.flatMap(s => s.paving.map(row => ({ ...row, source: SOURCE })))] };
    for (const { needs, on = needs, solids, details } of sites) {
      const i = at(on), b = course.buildings[i];
      if (!(solids || details) || !b?.fit?.streetReference) continue;
      course.buildings[i] = { ...b, fit: { ...b.fit, ...(solids ? { features: [...(b.fit.features ?? []), ...solids] } : {}),
        ...(details ? { streetDetails: [...(b.fit.streetDetails ?? []), ...details] } : {}) } };
    }
    const have = new Set((course.photoTreeExclusions ?? []).map(String));
    const trees = sites.flatMap(s => s.trees ?? []).filter(row => !have.has(String(row)));
    if (trees.length) course.photoTreeExclusions = [...(course.photoTreeExclusions ?? []), ...trees];
    if (at(8104585) < 0 || at(WORKSHOP) >= 0) return;
    course.buildings.push(workshop.fit(ADDED));
    const same = (p, q) => p[0] === q[0] && p[1] === q[1];
    course.roads = course.roads?.map(r => r.id === ALLEY.id && r.pts.length === 2 && same(r.pts[0], ALLEY.from) && same(r.pts[1], ALLEY.to)
      ? { ...r, pts: ALLEY.pts } : r);
  },
};
