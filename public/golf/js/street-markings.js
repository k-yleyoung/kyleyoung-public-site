// Painted crossings, stop lines, lane arrows and centre-line stubs on the streets round the square, read off the
// public orthophoto (3 px/m) and checked against the 2025-26 street photos. North Washington's own crossings are in
// washington-crossings.js, parking stalls in kerb-parking.js. Measured coordinates only, no picture data.
import { washingtonMarkings } from './washington-crossings.js';

/** Paint width (m) of a crossing line. */
const LINE = 0.16;

// [ax, az, bx, bz], both edges of each crossing. `dash` is [painted, gap] metres where the line is broken.
export const CROSSINGS = Object.freeze([
  // Locust and Webster
  { lines: [[240.0, 1633.3, 250.6, 1633.3], [254.6, 1636.8, 254.8, 1649.0], [253.0, 1637.2, 253.1, 1649.6]] },
  { lines: [[236.0, 1654.6, 248.6, 1652.4], [237.5, 1653.0, 251.0, 1650.0]], dash: [1.9, 1.1] },
  { lines: [[236.5, 1639.5, 233.9, 1648.7], [234.9, 1639.5, 232.2, 1648.5]], dash: [0.9, 1.1] },
  // Locust and Jackson
  { lines: [[255.0, 1731.0, 255.0, 1751.5], [253.3, 1732.0, 253.4, 1752.0], [240.3, 1753.4, 251.9, 1753.4], [240.3, 1755.3, 251.9, 1755.3]] },
  { lines: [[234.1, 1731.5, 236.6, 1746.0], [232.1, 1731.5, 234.5, 1746.0], [237.5, 1725.4, 250.6, 1727.4], [239.0, 1727.3, 251.4, 1729.0]], dash: [1.5, 1.4] },
  // Locust and Clay
  { lines: [[240.3, 1830.2, 251.9, 1830.2], [240.3, 1832.3, 252.0, 1832.3], [237.7, 1834.6, 237.7, 1845.0], [254.0, 1835.0, 254.1, 1846.0], [255.4, 1835.0, 255.5, 1846.0]] },
  // Locust and Calhoun
  { lines: [[240.5, 1542.6, 252.0, 1542.6], [251.5, 1543.0, 251.6, 1554.0], [253.0, 1543.5, 253.2, 1555.0], [239.0, 1556.1, 252.0, 1556.1],
    [239.5, 1557.6, 251.8, 1557.6], [238.5, 1545.5, 238.6, 1554.5], [237.3, 1545.5, 237.4, 1554.5]] },
  // Elm and Webster
  { lines: [[331.7, 1633.2, 342.0, 1633.2], [331.7, 1634.6, 342.0, 1634.6], [348.3, 1637.8, 348.5, 1647.5]] },
  { lines: [[328.2, 1636.8, 328.9, 1647.2], [330.1, 1637.5, 331.0, 1649.5], [332.3, 1649.4, 346.0, 1650.3], [331.8, 1651.3, 344.5, 1652.5]], dash: [4.2, 1.8] },
  // Elm and Jackson
  { lines: [[331.0, 1728.5, 346.7, 1728.5], [331.0, 1730.4, 346.7, 1730.4], [349.0, 1736.5, 349.0, 1749.0], [347.1, 1736.5, 347.1, 1749.0],
    [333.6, 1754.6, 346.5, 1754.8], [333.6, 1756.3, 344.0, 1756.3]] },
  { lines: [[328.5, 1731.0, 330.4, 1747.0], [330.6, 1731.0, 332.0, 1747.0]], dash: [1.6, 1.5] },
  // Elm and Clay
  { lines: [[333.0, 1830.4, 345.0, 1830.4], [334.5, 1831.9, 345.0, 1831.9], [331.6, 1834.0, 331.8, 1846.5], [349.5, 1834.0, 349.5, 1847.0],
    [336.0, 1848.8, 346.0, 1848.8], [336.0, 1850.4, 346.0, 1850.4]] },
  // Elm and Calhoun
  { lines: [[333.5, 1540.0, 342.8, 1540.0], [333.0, 1541.8, 342.8, 1541.8], [329.8, 1543.0, 329.9, 1554.0], [328.3, 1545.0, 328.4, 1554.0],
    [334.6, 1557.3, 342.0, 1557.3], [335.0, 1559.3, 342.0, 1559.3]] },
  // Cherry and Webster
  { lines: [[44.0, 1633.2, 55.5, 1633.2], [44.5, 1634.9, 55.7, 1635.2], [39.2, 1637.0, 38.0, 1648.5], [56.0, 1637.0, 56.0, 1650.0],
    [57.4, 1637.0, 57.4, 1648.0], [43.6, 1651.3, 55.2, 1651.0], [44.0, 1653.2, 55.0, 1652.8]] },
  // Cherry and Jackson
  { lines: [[46.5, 1729.6, 56.0, 1729.6], [46.5, 1731.3, 56.5, 1731.2], [38.4, 1736.0, 38.5, 1748.5], [58.4, 1730.5, 58.5, 1752.0],
    [45.0, 1749.3, 52.5, 1753.6], [44.6, 1751.0, 51.4, 1755.4]] },
  // Cherry and Clay
  { lines: [[45.0, 1832.8, 54.0, 1832.8], [40.6, 1837.0, 40.7, 1844.5], [57.5, 1835.0, 57.5, 1845.5], [59.0, 1835.0, 59.0, 1845.5], [46.0, 1849.3, 54.0, 1849.3]] },
  // Across the side streets at Washington: Webster's and Jackson's east crossings are broken lines
  { lines: [[158.8, 1638.5, 162.9, 1650.5], [160.3, 1638.5, 164.2, 1649.5]], dash: [0.9, 1.1] },
  { lines: [[161.8, 1731.0, 161.2, 1748.5], [163.3, 1731.0, 162.4, 1748.5]], dash: [1.3, 1.3] },
  { lines: [[134.9, 1735.0, 134.9, 1751.0], [135.8, 1735.0, 135.8, 1751.0]] },
  // Clay's east crossing, laid by May 2026 (photo 6211)
  { lines: [[164.4, 1844.8, 163.1, 1834.4], [163.4, 1845.0, 161.6, 1834.2]] },
  // The guide line of the left turn out of Park Lane, through the median (photo 6055)
  { lines: [[269, 292.5, 258, 292.6], [257, 292.8, 252.5, 293.9], [251.6, 294.4, 246.6, 297.5], [246, 298, 241.4, 304.4], [240.9, 305.4, 238.4, 311.5]], dash: [0.7, 1.1] },
  // Washington and Calhoun, south side
  { lines: [[137.3, 1556.0, 154.6, 1557.3], [137.5, 1558.2, 154.6, 1559.2]] },
]);

/** Stop bars: [ax, az, bx, bz, width]. */
export const STOP_BARS = Object.freeze([[138.6, 1537.9, 146.4, 1537.9, 0.45],
  // Business 36 at South Washington, both legs
  [230.0, 3780.9, 230.0, 3784.5, 0.5], [234.0, 3784.5, 234.0, 3787.9, 0.5], [199.7, 3785.0, 199.7, 3789.0, 0.5], [203.0, 3789.3, 203.0, 3792.3, 0.5],
  // Clay at Washington (photo 6211)
  [165.1, 1840.3, 165.1, 1834.0, 0.5],
  // Park Lane at Washington
  [270.3, 289.4, 271.1, 297.4, 0.6],
  // MO 190 at Hornet Road
  [-117.0, -1117.1, -117.1, -1123.7, 0.6]]);

/** Lane lines before the signals: yellow pairs and the white line between Jackson's two westbound lanes. */
export const LANE_LINES = Object.freeze([
  { line: [163.4, 1741.2, 184.0, 1740.7], yellow: true, pair: true },
  { line: [112.1, 1741.9, 132.0, 1741.8], yellow: true, pair: true },
  { line: [163.4, 1646.3, 188.6, 1646.2], yellow: true, pair: true },
  { line: [109.4, 1841.4, 132.0, 1841.4], yellow: true, pair: true },
  { line: [165.1, 1840.5, 184.0, 1840.7], yellow: true, pair: true },
  { line: [164.0, 1735.2, 180.0, 1735.2] },
  { line: [234.3, 3788.2, 258.9, 3787.6], yellow: true, pair: true },
  { line: [234.3, 3784.3, 258.9, 3783.6] },
  { line: [199.4, 3785.0, 181.5, 3786.2], yellow: true, pair: true },
  { line: [199.4, 3789.2, 181.5, 3790.0] },
  { line: [271.5, 297.6, 293, 295.3], yellow: true, pair: true },
  { line: [272.2, 293.3, 292, 291.2] },
  // The outer line of MO 190's right-turn lane for Hornet Road, and its taper.
  ...[[-116.5, -1123.8], [-97.7, -1124.2], [-79.7, -1123.5], [-59.7, -1122.7], [-39.7, -1121.9], [-21.7, -1121.2], [-9.7, -1120.1], [5.2, -1118.3], [22.2, -1116.2]]
    .flatMap(([x, z], i, all) => (i ? [{ line: [...all[i - 1], x, z] }] : [])),
]);

/** Lane arrows: the middle of the shaft, the heading of the traffic (0 north, clockwise) and the ways it may go. */
export const ARROWS = Object.freeze([
  { x: 170.6, z: 1733.4, heading: -Math.PI / 2, ways: 'r' },
  { x: 170.6, z: 1738.0, heading: -Math.PI / 2, ways: 'sl' },
  { x: 122.7, z: 1744.4, heading: Math.PI / 2, ways: 'sr' },
  { x: 239.7, z: 3786.1, heading: -Math.PI / 2, ways: 'L' }, { x: 192.5, z: 3787.4, heading: Math.PI / 2, ways: 'L' },
  { x: 282.3, z: 289.9, heading: -Math.PI / 2, ways: 'lr' }, { x: 282.3, z: 294.1, heading: -Math.PI / 2, ways: 'l' },
  { x: -97.8, z: -1122.5, heading: -Math.PI / 2, ways: 'R' }, { x: -60.8, z: -1121.1, heading: -Math.PI / 2, ways: 'R' }, { x: -32.8, z: -1120.0, heading: -Math.PI / 2, ways: 'R' },
]);

/** Where the marks above lie, [x0, z0, x1, z1]: only the streets there are looked at. */
const AREAS = [[20, 1510, 370, 1880], [232, 284, 300, 316], [170, 3765, 270, 3805], [-130, -1135, 40, -1100]];

// Arrow outlines in metres, [right, forward], as convex pieces: about nine feet long, as on city streets.
const HEAD = [[-0.36, 0.0], [0.36, 0.0], [0, 0.95]];
const ARROW = {
  s: [[[-0.075, -1.35], [0.075, -1.35], [0.075, 0.45], [-0.075, 0.45]], HEAD.map(([r, f]) => [r, f + 0.42])],
  r: [[[-0.075, -1.35], [0.075, -1.35], [0.075, -0.15], [-0.075, -0.15]], [[-0.075, -0.30], [0.075, -0.30], [0.42, 0.10], [0.36, 0.24]],
    HEAD.map(([r, f]) => [0.34 + f, 0.17 - r])],
};
ARROW.l = ARROW.r.map((piece) => piece.map(([r, f]) => [-r, f]).reverse());
// The large arrow of a turning lane: a shaft that swings round to the left, three metres long (photos 1339, 1340).
ARROW.L = (() => {
  const wide = 0.11, turn = 0.8, at = (a, out) => [0.6 - turn + (turn + out) * Math.cos(a), -0.5 + (turn + out) * Math.sin(a)];
  const bend = [0, 1, 2, 3].map((i) => [i, i + 1].map((k) => k * Math.PI / 8))
    .map(([a, b]) => [at(a, -wide), at(a, wide), at(b, wide), at(b, -wide)]);
  return [[[0.6 - wide, -1.5], [0.6 + wide, -1.5], [0.6 + wide, -0.5], [0.6 - wide, -0.5]], ...bend, [[-0.2, -0.25], [-0.2, 0.85], [-1.15, 0.3]]];
})();
ARROW.R = ARROW.L.map((piece) => piece.map(([r, f]) => [-r, f]).reverse());

/** The convex pieces of an arrow on the map, moved `aside` metres to the right of its traffic. */
export function arrowShapes({ x, z, heading, ways }, aside = 0) {
  const sin = Math.sin(heading), cos = Math.cos(heading);
  // z runs south, so the outline turns over on the map: reversed, it faces up like all other paint.
  return [...ways].flatMap((way) => ARROW[way])
    .map((piece) => piece.map(([r, f]) => [x + (r + aside) * cos + f * sin, z + (r + aside) * sin - f * cos]).reverse());
}

/** Cut a line into its painted lengths, no piece longer than 1.25 m so that it follows the ground. */
function pieces([ax, az, bx, bz], dash) {
  const length = Math.hypot(bx - ax, bz - az), out = [];
  const period = dash ? dash[0] + dash[1] : length;
  for (let s = 0; s < length - 0.05; s += period) {
    const end = Math.min(length, s + (dash ? dash[0] : length)), n = Math.max(1, Math.ceil((end - s) / 1.25));
    for (let i = 0; i < n; i++) out.push([s + (end - s) * i / n, s + (end - s) * (i + 1) / n]);
  }
  return out;
}

/**
 * The painted shapes of the course as convex polygons `{ poly: [[x, z], ...], yellow }`. Only what lies on the drawn
 * `ribbons` (carriageways and parking bays) is kept: they are narrower than the real street where a kerb extension stands.
 */
export function streetMarkings(course, ribbons = course?.roads ?? []) {
  if (!washingtonMarkings(course).length) return [];
  const shapes = [], segments = [];
  for (const { pts, width } of ribbons) for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    if (AREAS.some(([x0, z0, x1, z1]) => Math.max(ax, bx) > x0 && Math.min(ax, bx) < x1 && Math.max(az, bz) > z0 && Math.min(az, bz) < z1)) segments.push([ax, az, bx - ax, bz - az, (width / 2 - 0.03) ** 2]);
  }
  const onRoad = ([x, z]) => segments.some(([ax, az, dx, dz, reach]) => {
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2 <= reach;
  });
  const add = (poly, yellow = false) => { if (poly.every(onRoad)) shapes.push({ poly, yellow }); };
  const line = ([ax, az, bx, bz], width, { dash, yellow, shift = 0 } = {}) => {
    const length = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / length, tz = (bz - az) / length;
    const at = (s, o) => [ax + tx * s - tz * o, az + tz * s + tx * o];
    for (const [s, e] of pieces([ax, az, bx, bz], dash)) {
      add([at(s, shift - width / 2), at(e, shift - width / 2), at(e, shift + width / 2), at(s, shift + width / 2)], yellow);
    }
  };
  for (const { lines, dash } of CROSSINGS) for (const l of lines) line(l, LINE, { dash });
  for (const [ax, az, bx, bz, width] of STOP_BARS) line([ax, az, bx, bz], width);
  for (const { line: l, yellow, pair } of LANE_LINES) for (const shift of pair ? [-0.13, 0.13] : [0]) line(l, 0.11, { yellow, shift });
  for (const arrow of ARROWS) {
    // A whole arrow or none: one whose head just crosses the edge of the drawn street moves in by a hand's width.
    const whole = [0, -0.1, 0.1].map((aside) => arrowShapes(arrow, aside)).find((pieces) => pieces.every((piece) => piece.every(onRoad)));
    for (const piece of whole ?? []) add(piece);
  }
  return shapes;
}
