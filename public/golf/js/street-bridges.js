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
const DATUM = 189.97;
const deck = (...rows) => rows.map(([t, y]) => [t, +(y + DATUM).toFixed(2)]);

export const STREET_BRIDGES = Object.freeze([
  // No photo from near by: the deck and its pale rails are read off the scan and the orthophoto, the kind of rail is a guess.
  { street: 'Polk Street over the creek west of town', road: 550186383, a: [-1681.5, 1390.3], b: [-1712.5, 1391.1], half: 5.5, approach: 10, rail: 'beam', piers: [],
    deck: deck([0, 26.18], [.5, 26.27], [1, 26.18]) },
  // Photos 6226, 6227 (June 2026): concrete deck and walls, a wire fence on the south side. Where the piers stand is a guess.
  { street: 'West Polk Street over the railway', road: 550186575, whole: true, approaches: [550186573, 550186574], half: 5.2, approach: 14, rail: 'parapet', fence: 1, piers: [.3, .7],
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
