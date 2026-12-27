// Street bridges that the map leaves out: there the street fell into the creek or the railway cutting. Read on 22 December
// 2026 off the public laser scan of the ground (the decks stand out from it), the orthophoto and the street photos named.
// Coordinates and heights only, no picture data. Bridges that came with the map are in `course.drivableBridges` already;
// these join them there, so height, guard rails, shadows, trains and police take them for what they are (bridge.js).
//
//   road      the way; `whole`: the deck is all of the piece between its two junctions, otherwise from `a` to `b`, [x, z]
//   half      half the deck, rails included; the street on it is narrower
//   deck      [part of the way across, height]: the scan's height above the map's own datum, 189.97 m
//   approach  metres of street either side over which the deck runs out into the ground
//   rail      'parapet' concrete wall, 'boards' three planks on a curb, 'iron' railing between concrete posts, 'beam' steel guard rail
//   fence     1 or -1: wire fence on the parapet of that side, to the right or left from `a` to `b`
//   piers     parts of the way across; none under the short ones
//   before, beyond  what the street is on the side of `a` and past `b`, where that differs from the rest of the way
import { fillRoadNotches } from './road-culverts.js';

const DATUM = 189.97;
const deck = (...rows) => rows.map(([t, y]) => [t, +(y + DATUM).toFixed(2)]);

export const STREET_BRIDGES = Object.freeze([
  // No photo from near by: the deck and its pale rails are read off the scan and the orthophoto, the kind of rail is a guess.
  { street: 'Polk Street over the creek west of town', road: 550186383, a: [-1681.5, 1390.3], b: [-1712.5, 1391.1], half: 5.5, approach: 10, rail: 'beam', piers: [],
    deck: deck([0, 26.18], [.5, 26.27], [1, 26.18]) },
  // Photos 6226, 6227 (June 2026): concrete deck and walls, a wire fence on the south side. Where the piers stand is a guess.
  { street: 'West Polk Street over the railway', road: 550186575, whole: true, approaches: [550186573, 550186574], half: 5.2, approach: 3, rail: 'parapet', fence: 1, piers: [.3, .7],
    deck: deck([0, 57.05], [.09, 57.4], [.18, 57.7], [.27, 57.97], [.36, 58.13], [.45, 58.23], [.535, 58.3], [.625, 58.22], [.715, 58.1], [.8, 57.9], [.89, 57.6], [.98, 57.25], [1, 57.17]) },
  // Photos 6000 to 6011: planks on a curb; east of the bridge the street has no centre line.
  { street: 'Old Highway 190', road: 18569633, a: [-703.4, 672.8], b: [-711.3, 659.4], half: 3.75, approach: 8, rail: 'boards', piers: [], before: { markings: 'none' },
    deck: deck([0, 28.6], [1, 28.53]) },
  // Photo 6121 (July 2023).
  { street: 'Walnut Street in Simpson Park', road: 1367412634, a: [-7.2, 494.6], b: [-0.9, 484.1], half: 3.2, approach: 5, rail: 'iron', piers: [],
    deck: deck([0, 30.9], [1, 30.88]) },
]);

/** Where the line comes nearest to a point: `at` the metres along it, `k` the points before it, `d` how far off. */
function onLine(pts, [x, z]) {
  let best = { d: Infinity }, along = 0;
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], dx = pts[k][0] - ax, dz = pts[k][1] - az, length = Math.hypot(dx, dz);
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (length * length || 1))), p = [ax + t * dx, az + t * dz], d = Math.hypot(x - p[0], z - p[1]);
    if (d < best.d) best = { d, k, p, at: along + t * length };
    along += length;
  }
  return best;
}

/** The road with a concrete deck between two places on it, and with what `row` says of either side. */
function decked(road, row, from, to) {
  const { before, beyond } = row, turned = from.at > to.at, [first, last] = turned ? [to, from] : [from, to], [ahead, after] = turned ? [beyond, before] : [before, beyond];
  const pts = road.pts.slice(), add = ({ k, p }, shift) => {
    for (const i of [k - 1 + shift, k + shift]) if (Math.hypot(pts[i][0] - p[0], pts[i][1] - p[1]) < .3) return [i, 0];
    pts.splice(k + shift, 0, p);
    return [k + shift, 1];
  };
  const [i, grown] = add(first, 0), [j] = add(last, grown);
  const own = { surface: road.surface ?? 'asphalt', kerb: road.kerb ?? 'none', gutter: road.gutter ?? 0, markings: road.markings }, slab = { surface: 'concrete', kerb: 'none', gutter: 0, markings: ahead?.markings ?? own.markings };
  const start = i === 0 ? slab : { ...own, ...ahead };
  const changes = [...(i > 0 ? [{ at: i, ...slab }] : []), ...(j < pts.length - 1 ? [{ at: j, ...own, ...after }] : [])];
  return { ...road, ...start, pts, ...(changes.length ? { surfaceChanges: changes } : {}) };
}

/** Adds the missing bridges to `course.drivableBridges` and their concrete to the streets. Changes and returns the course. */
export function withStreetBridges(course, table = STREET_BRIDGES) {
  const roads = course.roads.slice(), added = [];
  for (const row of table) {
    const middle = row.a && [(row.a[0] + row.b[0]) / 2, (row.a[1] + row.b[1]) / 2];
    const index = roads.findIndex((road) => road.id === row.road && road.pts?.length > 1 && (row.whole || onLine(road.pts, middle).d < 6));
    if (index < 0) continue; // another map
    const road = roads[index], ends = row.whole ? [road.pts[0], road.pts.at(-1)] : [onLine(road.pts, row.a), onLine(road.pts, row.b)];
    roads[index] = row.whole ? { ...road, surface: 'concrete' } : decked(road, row, ...ends);
    const [a, b] = row.whole ? ends : ends.map(({ p }) => p), { half, approach, approaches = [], rail, fence, piers } = row;
    added.push({ road: row.road, a, b, half, approach, approaches, deck: row.deck, rail, fence, piers });
  }
  if (!added.length) return course;
  course.roads = roads;
  course.drivableBridges = [...(course.drivableBridges ?? []), ...added];
  return course;
}

// Streets the terrain tiles put too low or too high: the tiles are smoothed, and lack the banks that carry a street up to
// its bridge. `line` is the middle of the street, [x, z, height as in `deck`]; the ground is level for `crown` metres to
// either side and then falls (or rises) by `slope` until it meets the land.
export const STREET_BANKS = Object.freeze([
  // West Polk Street, west ramp: scan, every 10 m, with the slopes to both sides. The last point is the foot of the abutment.
  { street: 'West Polk Street', crown: 6, slope: .38, line: [[950, 1337.6, 53.4], [960, 1337.5, 53.8], [970, 1337.4, 54], [980, 1337.3, 54.5], [990, 1337.2, 55.1], [1000, 1337.1, 55.8], [1010, 1337, 56.6], [1016, 1337, 57.05], [1036, 1337, 48.6]] },
  // East ramp: the scan is known from x 1260 on and at the bridge (57.17); in between it is an even grade, not measured.
  { street: 'East Polk Street', crown: 6, slope: .38, line: [[1076, 1337, 48.4], [1087, 1337, 57.17], [1110, 1336.6, 55.85], [1140, 1336.1, 53.9], [1170, 1335.5, 51.9], [1200, 1335, 49.9], [1225, 1334.6, 48.3], [1245, 1334.2, 47.1], [1262, 1333.9, 46.4], [1280, 1333.6, 46.15], [1300, 1333.2, 46.05], [1318, 1333, 46]] },
  // A drive behind the shops on the north highway: a mound of 2 m in the tiles, an even 56.0 to 56.6 in the scan.
  { street: 'service', crown: 3.5, slope: .3, line: [[193, -1802.3, 56.1], [201, -1814.4, 56.2], [206, -1821.4, 56.4], [210.6, -1828, 56.6]] },
]);

// Streets in town over a creek in a pipe: the scan of the bare ground runs down into the channel and up again, 1 to 1.7 m within
// 25 m, where the street goes straight on (Woodcrest Drive, photo 5992). Filled like the county roads outside town.
const CULVERTS = new Set([18569392, 18568502, 1331559238, 966422324]);

/** Load hook, before anything stands on the ground: gives the height grid the banks. Changes `heights`. */
export function bankStreets(course, heights, table = STREET_BANKS) {
  const { min, scale, inner, outer } = course.height ?? {};
  if (!heights || !outer) return;
  for (const { line, crown, slope } of table) {
    const xs = line.map(([x]) => x), zs = line.map(([, z]) => z), room = crown + 28;
    for (const g of [inner, outer]) {
      if (!g) continue;
      const span = (low, high, start, count) => [Math.max(0, Math.ceil((low - room - start) / g.cell)), Math.min(count - 1, Math.floor((high + room - start) / g.cell))];
      const [i0, i1] = span(Math.min(...xs), Math.max(...xs), g.x0, g.w), [j0, j1] = span(Math.min(...zs), Math.max(...zs), g.z0, g.h);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const at = onLine(line, [g.x0 + i * g.cell, g.z0 + j * g.cell]), n = (g.offset ?? 0) + j * g.w + i;
        if (!heights[n]) continue; // beyond the surveyed land
        const [a, , from] = line[at.k - 1], [b, , to] = line[at.k], t = Math.hypot(b - a, line[at.k][1] - line[at.k - 1][1]);
        const top = DATUM + from + (to - from) * Math.hypot(at.p[0] - a, at.p[1] - line[at.k - 1][1]) / (t || 1), off = Math.max(0, at.d - crown) * slope;
        const y = min + heights[n] * scale;
        heights[n] = Math.max(1, Math.min(65535, Math.round((Math.max(top - off, Math.min(top + off, y)) - min) / scale)));
      }
    }
  }
  fillRoadNotches(heights, outer, min, scale, (course.roads ?? []).filter(({ id }) => CULVERTS.has(id)));
}
