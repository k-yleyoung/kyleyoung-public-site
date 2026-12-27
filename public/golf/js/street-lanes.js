// Lanes and lane paint of the main streets, measured on the public orthophoto of 2023 (3 px/m) and on the street photos
// of October 2025 and June 2026, which are newer and decide where the two differ. Coordinates only, no picture data.
//
// An ordinary stretch of Washington Street needs nothing here: the road shader paints its centre turn lane and lane
// lines. This table holds the stretches it cannot know: turning bays, hatched medians and stop bars at the signals, and
// the downtown blocks, where the lanes do not lie in the middle of the mapped street.
import { NORTH_WASHINGTON } from './washington-crossings.js';

// Two centre lines and two lane lines (m from the middle) of an ordinary stretch, as the shader paints them.
const FIVE_LANES = Object.freeze({ centre: 1.95, lane: 5.8 });
const NARROW_FIVE = Object.freeze({ centre: 1.45, lane: 4.9 }); // Polk Street to the split, z 501 to 1347

const NORTHBOUND = [550181766], SOUTHBOUND = [550181767], PAIR = [...NORTHBOUND, ...SOUTHBOUND]; // the one-way pair, z 49 to 432
const NORTH = [550181770], MIDDLE = [550181765], DOWNTOWN = [NORTH_WASHINGTON], HIGHWAY = [550179262, 550179261], SOUTH = [550181763, 550181762, 550181761, 550180640, 1529362719];

/**
 * The surveyed stretches. Places are [z, e]: e is metres east of the drawn centre line, or the world x with `world`.
 * `middle` is where the middle of the real street lies in those metres: the paint keeps its place in the street, not in
 * the world, so it follows the drawn carriageway. For e a name stands for a line of the ordinary stretch: w and e the
 * two centre lines, wl and el the lane lines, ws and es the outer edges.
 *
 *   own     true: the shader's own paint stays, these lines are added
 *   lines   [kind, ...places]: 'w' white, 'y' yellow, 'wd' white dashed, 'wo' white dotted, 'yy' double yellow, 'te' and 'tw' the
 *           two lines of a centre turn lane, the broken one on the east or the west
 *   bars    [z, e0, e1]: stop bars; `ticks` the same as thin lines, between parking stalls
 *   arrows  [z, e, traffic heading 'n' or 's', 'l' or 'r']
 *   beside  [colour, width, ...places]: paint on the paving beside the drawn street (side-paving.js)
 *   hatch   { from, to, every, west, east, lean, width }: yellow bars across a median, counted by their east ends, which
 *           lie `lean` further south than the west ends
 */
export const LANE_SURVEY = Object.freeze([
  // The one-way pair: two lanes each, edge lines inside wide shoulders, and the left and right bays of the signal at z 293.
  { ids: SOUTHBOUND, from: 48.6, to: 432.2, middle: [[48.6, 0], [432.2, 0]],
    lines: [['y', [48.7, 3.7], [197, 3.7]], ['y', [313, 3.7], [432.2, 3.7]], ['wd', [48.7, 0], [285, 0]], ['wd', [313, 0], [432.2, 0]],
      ['w', [161, -3.75], [195, -3.75]], ['w', [214, -3.75], [413, -3.75]], ['w', [253.5, 3.8], [287.8, 3.8]]],
    bars: [[288, 4.7, -3.6]], arrows: [[256, 5.7, 's', 'l']],
    beside: [['y', 0.13, [214, 4.3], [222, 4.7], [240, 6.6], [282, 9.0]], ['w', 0.5, [288, 4.7], [288, 9.4]], ['w', 0.3, [278, 3.9], [287.7, 8.7]],
      ['y', 0.3, [53, 8.0], [59.5, 3.9]], ['y', 0.3, [65, 8.2], [72, 3.9]]] },
  { ids: NORTHBOUND, from: 48.6, to: 432.2, middle: [[48.6, 0], [432.2, 0]],
    lines: [['y', [48.7, -3.5], [197, -3.5]], ['y', [214, -3.5], [283, -3.5]], ['y', [304, -3.5], [432.2, -3.5]], ['wd', [48.7, 0], [280, 0]], ['wd', [308, 0], [432.2, 0]],
      ['w', [48.7, 3.5], [197, 3.5]], ['w', [214, 3.5], [277, 3.5]], ['w', [307, 3.3], [330, 4.2], [354, 3.7]], ['w', [413, 3.5], [432.2, 3.5]]],
    bars: [[307, 3.3, -3.8]], arrows: [[311.5, 5.7, 'n', 'r'], [348.5, 5.8, 'n', 'r']],
    beside: [['w', 0.13, [309, 7.3], [330, 7.9], [360, 7.9], [385, 5.9], [400, 4.6], [413, 3.5]], ['w', 0.2, [299, 7.6], [299, 2.7]], ['w', 0.2, [299, 7.6], [307, 3.3]], ['w', 0.2, [299, 2.7], [307, 3.3]]] },
  // The shops' signal at the north end.
  { ids: NORTH, from: -2010, to: -1876, middle: [[-2010, -0.2], [-1966, 0], [-1940, 1.1], [-1876, 1.2]],
    lines: [['te', [-2010, 'w'], [-1966.5, 'w']], ['tw', [-2010, 'e'], [-1963, 'e']], ['wd', [-2010, 'wl'], [-1966.5, 'wl']], ['wd', [-2010, 'el'], [-1963, 'el']],
      ['yy', [-1940, -1.2], [-1915, -0.7], [-1892, -1.0]], ['te', [-1892, -1.0], [-1876, 'w']], ['w', [-1940, 3.0], [-1892.5, 3.4]], ['tw', [-1880, 3.1], [-1876, 'e']],
      ['wd', [-1938, 6.9], [-1876, 'el']], ['wd', [-1938, -4.7], [-1876, 'wl']]],
    bars: [[-1966, -1.8, -9.2], [-1939.6, -1.0, 10.1]], beside: [['w', 0.5, [-1966, -9], [-1966, -12.9]], ['w', 0.13, [-1996.5, -9.2], [-1966, -9.2]]],
    arrows: [[-1901, 1.4, 'n', 'l'], [-1995, -10.9, 's', 'r'], [-1974, -11.0, 's', 'r']] },
  // Highway 190.
  { ids: NORTH, from: -1215, to: -950, middle: [[-1215, -3.4], [-1160, -3.2], [-1095, -1.7], [-1065, -1.1], [-1000, -1.5], [-950, -1.2]],
    lines: [['te', [-1215, 'w'], [-1182, 'w']], ['tw', [-1215, 'e'], [-1180, -1.3]], ['yy', [-1180, -1.3], [-1120, 0], [-1095, 0.7]], ['w', [-1159.5, -5.4], [-1095, -3.6]],
      ['wd', [-1215, 'wl'], [-1160, -9.1], [-1092, -7.6]], ['wd', [-1215, 'el'], [-1160, 2.6], [-1090, 4.2]],
      ['yy', [-1065, -3.2], [-1030, -3.7], [-968, -3.2]], ['te', [-968, -3.2], [-950, 'w']], ['tw', [-968, 0.9], [-950, 'e']], ['w', [-1068, 1.0], [-997, 0.5]],
      ['wd', [-1068, 4.9], [-950, 'el']], ['wd', [-1066, -6.9], [-950, 'wl']]],
    bars: [[-1095, 0.5, -3.6], [-1092, -3.6, -11], [-1068, 8.6, 1.1], [-1065, 1, -3.1]],
    arrows: [[-1149, -3.2, 's', 'l'], [-1101, -1.7, 's', 'l'], [-1059, -1.1, 'n', 'l'], [-1002, -1.4, 'n', 'l']] },
  // Down to the split: an edge line on the east, and yellow bars across the last of the centre lane.
  { ids: NORTH, from: -277, to: -36, own: true, middle: [[-277, -2.2], [-85, -2.8], [-36, -3]], lines: [['w', [-277, 'es'], [-36, 'es']]] },
  { ids: NORTH, from: -36, to: 48.7, middle: [[-36, -3], [48.7, -3.1]],
    lines: [['yy', [-36, 'w'], [48.7, 'w']], ['yy', [-36, 'e'], [48.7, 'e']], ['wd', [-36, 'wl'], [48.7, 'wl']], ['wd', [-36, 'el'], [48.7, 'el']], ['w', [-36, 'es'], [48.7, 'es']]],
    hatch: { from: -34.5, to: 46, every: 12.4, west: 'w', east: 'e', lean: -4, width: 0.3 } },
  { ids: MIDDLE, from: 445, to: 482, own: true, middle: [[445, 0], [482, 0]], lines: [['w', [445, 'es'], [482, 'es']]] },
  { ids: MIDDLE, from: 445, to: 537, own: true, middle: [[445, 0], [537, 0]], lines: [['w', [445, 'ws'], [537, 'ws']]] },
  // Polk Street's signal, the north side.
  { ids: MIDDLE, from: 1268, to: 1346.9, middle: [[1268, -1.3], [1346.9, -1.4]],
    lines: [['te', [1268, 'w'], [1306, 'w']], ['tw', [1268, 'e'], [1280, 0.2]], ['yy', [1280, 0.2], [1338, 0.2]], ['w', [1320, -3.0], [1338, -3.0]],
      ['wd', [1268, 'wl'], [1338, 'wl']], ['wd', [1268, 'el'], [1341, 'el']]],
    bars: [[1338.3, 0, -10.4]], arrows: [[1322.5, -1.4, 's', 'l']] },
  // Polk to Calhoun, repainted by October 2025: a narrow hatched median and a parking lane on the west (5424).
  { ids: DOWNTOWN, from: 1346.9, to: 1548.5, world: true,
    lines: [['yy', [1357, 144.6], [1541, 144.6]], ['yy', [1357, 146.5], [1541, 146.5]], ['wd', [1355, 141.4], [1537, 141.4]], ['wd', [1356, 150.8], [1541, 151.0]],
      ['w', [1361, 138.25], [1396.5, 138.25]], ['w', [1417.7, 138.25], [1532, 138.25]],
      ['w', [1474.4, 155.9], [1476.7, 154.1], [1499.6, 154.1], [1501.8, 155.8]]], // four stalls on the east side (6214, 6215)
    ticks: [[1476.7, 154.1, 155.9], [1482.5, 154.1, 155.9], [1488.5, 154.1, 155.9], [1494.5, 154.1, 155.9]],
    bars: [[1355.6, 146.7, 155.4]], hatch: { from: 1362.4, to: 1536, every: 15.2, west: 144.6, east: 146.5, lean: 1.4, width: 0.6 } },
  // Calhoun to Webster (4620-4623).
  { ids: DOWNTOWN, from: 1548.5, to: 1643.9, world: true,
    lines: [['yy', [1561, 144.6], [1631, 144.6]], ['yy', [1561, 147.2], [1631, 147.2]], ['wd', [1561, 141.7], [1631, 141.7]], ['wd', [1561, 150.9], [1631, 150.9]],
      ['w', [1561, 138.75], [1631, 139.4]], ['w', [1561, 154.6], [1631, 154.9]]],
    bars: [[1632.15, 139.5, 144.8]], hatch: { from: 1563.2, to: 1627, every: 7.05, west: 144.6, east: 147.2, lean: -3, width: 0.6 } },
  // Webster to Jackson, past the courthouse: a left bay at each end and a right lane for Webster (4540-4542).
  { ids: DOWNTOWN, from: 1643.9, to: 1741.4, world: true,
    lines: [['yy', [1656, 145.6], [1681, 145.5], [1700, 149.3], [1724, 149.75]], ['w', [1654.5, 149.3], [1671, 149.3]], ['w', [1709, 146.4], [1725.4, 146.4]], ['wo', [1684.5, 146.3], [1709, 146.4]],
      ['wd', [1654.5, 142.6], [1725, 142.8]], ['wd', [1654.5, 152.9], [1726, 153.0]], ['w', [1654.5, 156.4], [1680, 156.4]], ['wd', [1680, 156.4], [1721, 156.4]],
      ['w', [1656, 139.55], [1725, 139.45]], ['w', [1657, 159.8], [1719, 159.8]]],
    bars: [[1654.05, 149.3, 159.7], [1656, 145.8, 149.2], [1722.3, 146.5, 149.5], [1725.65, 139.5, 146.4]],
    arrows: [[1667.5, 147.6, 'n', 'l'], [1712, 148.1, 's', 'l'], [1667.5, 158.0, 'n', 'r'], [1709, 158.0, 'n', 'r']] },
  // Jackson to Clay (4814, 4815, 5620).
  { ids: DOWNTOWN, from: 1741.4, to: 1839.4, world: true,
    lines: [['yy', [1760, 146.8], [1777, 146.8], [1805, 149.5], [1826, 149.8]], ['w', [1759, 149.9], [1773, 149.8]], ['w', [1811, 146.8], [1827.6, 146.8]], ['wo', [1781.5, 146.6], [1811, 146.8]],
      ['wd', [1758, 143.3], [1827, 143.4]], ['wd', [1758.5, 153.4], [1828, 153.4]], ['w', [1760, 139.75], [1827, 139.95]], ['w', [1758.5, 157.1], [1828, 157.3]]],
    bars: [[1758.1, 150, 157.6], [1759.8, 146.9, 149.9], [1825.6, 146.9, 149.7], [1827.9, 140.1, 146.8]],
    arrows: [[1770, 148.4, 'n', 'l'], [1815, 148.3, 's', 'l']] },
  // South of Clay the centre lane opens out of the left bay (5614, 5615).
  { ids: DOWNTOWN, from: 1839.4, to: 1897, world: true,
    lines: [['yy', [1855, 146.8], [1893, 'w']], ['te', [1893, 'w'], [1897, 'w']], ['w', [1854, 150], [1874, 150.2]], ['yy', [1874, 150.2], [1893, 'e']], ['tw', [1893, 'e'], [1897, 'e']],
      ['wd', [1852, 143.3], [1897, 'wl']], ['wd', [1854, 154.0], [1897, 'el']]],
    bars: [[1853.65, 150, 158], [1855.2, 146.9, 150]], arrows: [[1864, 148.3, 'n', 'l']] },
  // 3rd Street's signal.
  { ids: DOWNTOWN, from: 2078, to: 2155.5, world: true,
    lines: [['te', [2078, 'w'], [2108, 'w']], ['tw', [2078, 'e'], [2100, 151.9]], ['yy', [2100, 151.9], [2141, 151.9]], ['w', [2119, 148.0], [2141, 148.0]],
      ['wd', [2078, 'wl'], [2142, 144.3]], ['wd', [2078, 'el'], [2146, 155.6]]],
    bars: [[2140.3, 148.2, 151.6], [2142.8, 141, 147.9]], arrows: [[2119, 149.9, 's', 'l']] },
  { ids: SOUTH, from: 2155.5, to: 2212, middle: [[2155.5, -0.5], [2212, -0.8]],
    lines: [['yy', [2168, -2.6], [2192, -2.7]], ['te', [2192, -2.7], [2212, 'w']], ['w', [2165.5, 1.2], [2188, 1.1]], ['tw', [2196, 1.2], [2212, 'e']], ['wd', [2165.5, 5.2], [2212, 'el']], ['wd', [2164, -6.3], [2212, 'wl']]],
    bars: [[2165, 1.3, 8.6], [2168, -2.4, 1.1]], arrows: [[2182, -0.7, 'n', 'l']] },
  // The signal by the bridge road, z 2980.
  { ids: SOUTH, from: 2915, to: 3042, middle: [[2915, -2.3], [2960, -2.5], [2996, -2.9], [3042, -3.1]],
    lines: [['te', [2915, 'w'], [2928, 'w']], ['tw', [2915, 'e'], [2925, -0.3]], ['yy', [2925, -0.3], [2957.5, -0.3]], ['w', [2935, -4.6], [2960.5, -4.6]], ['wd', [2915, 'wl'], [2960, -8.3]], ['wd', [2915, 'el'], [2963, 3.4]],
      ['yy', [2998.5, -5.0], [3028, -5.1]], ['te', [3028, -5.1], [3042, 'w']], ['w', [2996, -1.0], [3022, -1.0]], ['tw', [3032, -1.1], [3042, 'e']], ['wd', [2996, 3.1], [3042, 'el']], ['wd', [2994, -8.7], [3042, 'wl']]],
    bars: [[2957, -0.5, -4.6], [2960.5, -4.7, -11.4], [2996, 6.3, -1], [2998.5, -1.1, -4.8]],
    arrows: [[2937.5, -2.4, 's', 'l'], [3018, -3.0, 'n', 'l']] },
  // Business 36.
  { ids: SOUTH, from: 3670, to: 3785.8, middle: [[3670, -0.7], [3737, -0.3], [3785.8, -0.2]],
    lines: [['te', [3670, 'w'], [3690, 'w']], ['tw', [3670, 'e'], [3690, 1.7]], ['yy', [3690, 1.7], [3772.5, 1.9]], ['w', [3718, -2.3], [3776, -2.2]], ['wd', [3670, 'wl'], [3775.5, -6.1]], ['wd', [3670, 'el'], [3778, 5.5]]],
    bars: [[3772, 1.7, -2.1], [3776, -2.2, -9.4]], arrows: [[3722, -0.3, 's', 'l'], [3765, -0.2, 's', 'l'], [3734, -11.2, 's', 'r']] },
  { ids: SOUTH, from: 3785.8, to: 3916, middle: [[3785.8, -0.3], [3916, -0.6]],
    lines: [['yy', [3801, -2.4], [3914, -2.4]], ['w', [3797.5, 1.4], [3840, 1.2]], ['yy', [3866, -1.0], [3876, 1.0], [3914, 1.4]], ['wd', [3797.5, 5.4], [3914, 4.9]], ['wd', [3795, -6.2], [3914, -6.0]], ['w', [3822, 'es'], [3900, 'es']]],
    bars: [[3797.5, 8.6, 1.5], [3800.8, 1.2, -2.2]], arrows: [[3843, -0.4, 'n', 'l'], [3808, -0.4, 'n', 'l']],
    hatch: { from: 3880, to: 3912, every: 12.4, west: -2.4, east: 1.2, lean: -4, width: 0.3 } },
  // US 65 south of US 36: two lanes each way beside a concrete median.
  { ids: HIGHWAY, from: 4060, to: 4305, middle: [[4060, -0.2], [4305, -0.2]],
    lines: [['y', [4070, -1.6], [4305, -1.6]], ['y', [4070, 1.2], [4305, 1.2]], ['wd', [4070, 4.3], [4305, 4.3]], ['wd', [4070, -4.7], [4305, -4.7]],
      ['w', [4074, 7.3], [4305, 7.3]], ['w', [4074, -7.7], [4305, -7.7]]] },
]);

/** Pairs of left arrows in the centre turn lane: z of the southbound one; the northbound one lies five metres on. */
const ARROW_PAIRS = Object.freeze([-2442, -2310, -2176, -2044, -1768, -1631, -1489, -1343, -849, -690, -531, -372, -213,
  627, 786, 945, 1104, 1254, 1919.5, 2075.5, 2542, 2702, 2862, 3177, 3336, 3495, 3654]);

// Where the traffic drives on the downtown blocks: the middle of each lane in world x, from the west kerb to the east.
const LANE_CENTRES = Object.freeze([
  { ids: DOWNTOWN, from: 1346.9, to: 1548.5, south: [139.9, 143.0], north: [148.5, 152.4] },
  { ids: DOWNTOWN, from: 1548.5, to: 1643.9, south: [140.6, 143.3], north: [149.0, 152.8] },
  { ids: DOWNTOWN, from: 1643.9, to: 1741.4, south: [141.1, 144.2], north: [151.2, 154.7] },
  { ids: DOWNTOWN, from: 1741.4, to: 1839.4, south: [141.7, 145.0], north: [151.7, 155.3] },
]);

const WASHINGTON = new Set([...NORTH, ...MIDDLE, ...DOWNTOWN, ...SOUTH, ...PAIR, ...HIGHWAY]);
const span = (pts) => { const z = pts.map((p) => p[1]); return [Math.min(...z), Math.max(...z)]; };
const lerp = (table, at) => {
  let i = 1;
  while (i < table.length - 1 && at > table[i][0]) i++;
  const [a, b] = [table[i - 1], table[i]], t = Math.max(0, Math.min(1, (at - a[0]) / (b[0] - a[0] || 1)));
  return a[1] + (b[1] - a[1]) * t;
};

/** World-build step of road-survey.js: lane positions for the traffic, and the narrower lanes north of Polk Street. */
export function surveyLanes(roads) {
  return roads.map((road) => {
    if (!WASHINGTON.has(road.id) || !(road.pts?.length >= 2)) return road;
    const [z0, z1] = span(road.pts), middle = (z0 + z1) / 2;
    if (road.id === 550179261 && z1 < 4305) return { ...road, lanes: 4, turnLane: true, markings: undefined }; // four lanes as far as the merge
    if (MIDDLE.includes(road.id) && z0 > 501) return { ...road, markings: 'narrow-five' };
    const block = LANE_CENTRES.find(({ ids, from, to }) => ids.includes(road.id) && middle > from && middle < to);
    if (!block) return road;
    // Offsets to the right of travel, the lane by the median first, as traffic.js wants them.
    const x = lerp(road.pts.map(([u, v]) => [v, u]).sort((a, b) => a[0] - b[0]), middle);
    const north = block.north.map((u) => u - x), south = block.south.map((u) => x - u).reverse();
    const northward = road.pts.at(-1)[1] < road.pts[0][1];
    return { ...road, lanes: 4, turnLane: false, laneCentres: northward ? { along: north, against: south } : { along: south, against: north } };
  });
}

/** Stations [a0, a1] (m along the road's points) where the survey replaces the paint of the road shader. */
export function surveyedStretches(road) {
  if (!WASHINGTON.has(road.id)) return [];
  const [z0, z1] = span(road.pts), out = [];
  for (const { ids, from, to, own } of LANE_SURVEY) {
    if (own || !ids.includes(road.id) || to <= z0 + 0.01 || from >= z1 - 0.01) continue;
    const ends = [stationOf(road.pts, Math.max(z0, from)), stationOf(road.pts, Math.min(z1, to))].sort((a, b) => a - b);
    const last = out.find(([, b]) => Math.abs(b - ends[0]) < 0.05) ?? out.find(([a]) => Math.abs(a - ends[1]) < 0.05);
    if (last) { last[0] = Math.min(last[0], ends[0]); last[1] = Math.max(last[1], ends[1]); } else out.push(ends);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/** How far along the points (m) a line that runs north or south crosses z. */
export function stationOf(pts, z) {
  let along = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], length = Math.hypot(bx - ax, bz - az);
    if ((z - az) * (z - bz) <= 0 && az !== bz) return along + length * (z - az) / (bz - az);
    along += length;
  }
  return along;
}

const KINDS = { w: 0, wd: 1, wo: 2, y: 8, yy: 11, te: 12, tw: 13 }; // the pattern, and 8 for yellow (roads.js)
const REACH = { yy: 0.13, te: 0.15, tw: 0.15 }; // how far the two lines of a pair lie from their middle

/**
 * The surveyed paint on one drawn piece of road. `sections` are its cross-sections, `{ x, z, nx, nz, along }` with the
 * normal to the right of the points' direction. `lines` are strips for the shader, `{ kind, width, reach, bar, at }`: `at`
 * is the middle of the strip, `{ x, z, across, along, ox, oz, side }`, with the unit vector that crosses it, which is
 * the ribbon's normal times `side`, or its direction for a `bar` across the street. `arrows` go to street-markings.js,
 * `shapes` are painted polygons like the ones from there.
 */
export function lanePaint(road, half, sections) {
  const lines = [], arrows = [], shapes = [];
  if (!WASHINGTON.has(road.id) || sections.length < 2) return { lines, arrows, shapes };
  const southward = sections.at(-1).z > sections[0].z, list = southward ? sections : sections.slice().reverse();
  const z0 = list[0].z, z1 = list.at(-1).z, side = southward ? -1 : 1; // east is on the right of a northward road
  const five = road.markings === 'narrow-five' ? NARROW_FIVE : FIVE_LANES;
  const names = { w: -five.centre, e: five.centre, wl: -five.lane, el: five.lane, ws: 0.35 - half, es: half - 0.35 };
  const place = (z) => {
    let i = 1;
    while (i < list.length - 1 && z > list[i].z) i++;
    const a = list[i - 1], b = list[i], t = (z - a.z) / (b.z - a.z || 1), mix = (k) => a[k] + (b[k] - a[k]) * t;
    return { x: mix('x'), z: mix('z'), nx: side * mix('nx'), nz: side * mix('nz'), along: mix('along') }; // the normal points east
  };
  const inside = (z) => z >= z0 && z < z1;
  const arrow = (z, e, heading, ways) => {
    const p = place(z), bend = Math.atan2(p.nz, p.nx);
    arrows.push({ x: p.x + p.nx * e, z: p.z + p.nz * e, heading: (heading === 's' ? Math.PI : 0) + bend, ways: ways === 'l' ? 'L' : 'R' });
  };
  for (const { ids, from, to, middle, world, lines: painted = [], bars = [], ticks = [], arrows: turns = [], hatch, beside = [] } of LANE_SURVEY) {
    if (!ids.includes(road.id) || to <= z0 || from >= z1) continue;
    const reach = half - 0.3;
    const across = (z, e) => {
      if (typeof e === 'string') return names[e];
      return world ? (e - place(z).x) / place(z).nx : Math.max(-reach, Math.min(reach, e - lerp(middle, z)));
    };
    for (const [kind, ...places] of painted) {
      const a = Math.max(z0, places[0][0]), b = Math.min(z1, places.at(-1)[0]);
      if (b - a < 0.2) continue;
      const track = places.map(([z, e]) => [z, across(z, e)]);
      const stops = [...list.map((s) => s.z), ...track.map(([z]) => z)].filter((z) => z > a + 0.05 && z < b - 0.05).sort((p, q) => p - q);
      lines.push({ kind: KINDS[kind], reach: REACH[kind] ?? 0, width: kind[0] === 'w' ? 0.13 : 0.11, bar: false,
        at: [a, ...stops.filter((z, i) => !i || z - stops[i - 1] > 0.05), b].map((z) => {
          const p = place(z), e = lerp(track, z);
          return { x: p.x + p.nx * e, z: p.z + p.nz * e, across: side * e, along: p.along, ox: p.nx, oz: p.nz, side };
        }) });
    }
    /** Paint across the street from e0 at z to e1 at `end`; `gap` keeps it off the lines at its ends. */
    const bar = (z, e0, e1, end, width, kind, gap = 0) => {
      if (!inside(z)) return;
      const p = across(z, e0) + gap, q = across(z, e1) - gap, steps = Math.max(1, Math.ceil(Math.abs(q - p) / 1.5));
      const slant = Math.hypot(1, (end - z) / (q - p)); // the strip is measured along the street
      lines.push({ kind, reach: 0, width: width * slant, bar: true, at: Array.from({ length: steps + 1 }, (_, i) => {
        const c = place(Math.max(z0, Math.min(z1, z + (end - z) * i / steps))), e = p + (q - p) * i / steps;
        return { x: c.x + c.nx * e, z: c.z + c.nz * e, across: side * e, along: c.along, ox: side * c.nz, oz: -side * c.nx, side: 1 };
      }) });
    };
    for (const [z, e0, e1] of bars) bar(z, e0, e1, z, 0.5, KINDS.w);
    for (const [z, e0, e1] of ticks) bar(z, e0, e1, z, 0.11, KINDS.w);
    if (hatch) for (let z = hatch.from; z <= hatch.to; z += hatch.every) bar(z - hatch.lean, hatch.west, hatch.east, z, hatch.width, KINDS.y, 0.18);
    for (const [z, e, heading, ways] of turns) if (inside(z)) arrow(z, world || typeof e === 'string' ? across(z, e) : e - lerp(middle, z), heading, ways);
    // Beside the drawn street the paint is laid as shapes: the strips of the shader end with the ribbon.
    for (const [colour, width, ...places] of beside) for (let i = 1; i < places.length; i++) {
      const [[za, ea], [zb, eb]] = [places[i - 1], places[i]], steps = Math.max(1, Math.ceil(Math.hypot(zb - za, eb - ea) / 2.5));
      const at = (t) => { const z = za + (zb - za) * t, p = place(z), e = ea + (eb - ea) * t - lerp(middle, z); return [p.x + p.nx * e, p.z + p.nz * e]; };
      for (let k = 0; k < steps; k++) {
        if (!inside(za + (zb - za) * (k + .5) / steps)) continue;
        const [p, q] = [at(k / steps), at((k + 1) / steps)], d = Math.hypot(q[0] - p[0], q[1] - p[1]), ox = (q[1] - p[1]) / d * width / 2, oz = -(q[0] - p[0]) / d * width / 2;
        shapes.push({ poly: [[p[0] + ox, p[1] + oz], [q[0] + ox, q[1] + oz], [q[0] - ox, q[1] - oz], [p[0] - ox, p[1] - oz]], yellow: colour === 'y' });
      }
    }
  }
  if (!PAIR.includes(road.id)) {
    for (const z of ARROW_PAIRS) {
      if (inside(z)) arrow(z, 0, 's', 'l');
      if (inside(z + 5)) arrow(z + 5, 0, 'n', 'l');
    }
  }
  return { lines, arrows, shapes };
}
