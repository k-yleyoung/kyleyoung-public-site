// Downtown kerb parking, from the May and June 2026 street photos: which blocks have it, on which side, whether the
// cars stand parallel or nose in at an angle, how full it is and where the stalls are painted.
//
// Downtown the kerbs stand 11 to 14 m apart (street-widths.js), and cars park parallel in the outer 2.4 m of the street.
// Stalls that cars enter nose first lie in a bay beside the street, with its own kerb, a kerb extension at each corner
// (which keeps stop signs, signals and crosswalks where they are) and the walk moved behind it. North Washington's lanes
// lie towards its west kerb between Calhoun and Clay (street-lanes.js): the parking lane there is a bay as well, and so is
// the east side by the courthouse, behind a right-turn lane. Only north of Webster does the east parking lane lie inside
// the mapped 18.6 m (photos 4540-4542, 4620-4623; the 2023 orthophoto).
//
// withKerbParking(course) is the world-build hook. It leaves course.kerbStalls for parked-streets.js to fill.
import { washingtonMarkings } from './washington-crossings.js';

/** Depth (m) of a parking lane beside the carriageway, by how the cars stand. */
export const BAY_DEPTH = Object.freeze({ parallel: 2.45, angle: 4.9 });
/** Stall length along the kerb (m): a parallel stall, and a 2.8 m wide stall at 45 degrees. */
export const STALL_PITCH = Object.freeze({ parallel: 6.4, angle: 3.96 });
/** Where the line of the parking lane inside North Washington's own width runs, metres from the mapped middle. */
export const PARKING_LINE = 6.6;
/** Depth (m) of a parking lane inside the width of any other street. */
export const PARKING_LANE = 2.4;
/** Room (m) a stall leaves to a signal's stop line, and to a junction without one beyond its cross street's edge. */
const STOP_LINE_ROOM = 6;
const CORNER_ROOM = 6;
const ALLEY_ROOM = 1.6;
const SHOP_WALK = 7; // a wall this near the kerb is a shop front with paving up to it
const TURN_LANE_ROOM = 5.6; // a turning lane beside the carriageway goes on to the stop line
const CHAMFER = 1.3; // the kerb's slant at each end of a bay
const OPEN_CORNER = 2.6; // kerb between the cross street and an open bay: the crossing's landing and the signal's mast stand on it
const POSTS = new Set(['light', 'pole', 'steel-pole', 'hydrant', 'road-sign', 'stop-fixture', 'mailbox']);

const COMPASS = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

/**
 * The surveyed kerbs. `from` and `to` are the ends of a mapped block (or of several mapped pieces in a row);
 * `share` the part of its stalls taken; `walk` the metres of concrete behind the kerb where no shop front is near;
 * `lane`, metres of the bay beside the carriageway that are a turning lane; the bay then runs from stop line to stop line.
 * `style` 'lane': parallel, inside the street's own width; `line` is where the lane begins, metres from the middle.
 * `lane` the width of a turning lane between the street and the stalls.
 * `open` a bay from corner to corner and past the alleys, without kerb extensions. `lamps` moves the block's own lamps behind the bay. `id` numbers the save ids of its cars, so append new kerbs and never renumber.
 */
export const KERBS = Object.freeze([
  // North Washington, Calhoun to Clay: 4540-4542, 4620-4623, 4814, 4815. Nobody parks on the east side south of Jackson.
  { id: 0, street: 'Washington', road: 550181764, from: [147.7, 1548.5], to: [148.7, 1643.9], side: 'w', style: 'parallel', share: .42, walk: 3.4 },
  { id: 1, street: 'Washington', road: 550181764, from: [147.7, 1548.5], to: [148.7, 1643.9], side: 'e', style: 'lane', line: PARKING_LINE, share: .42 },
  { id: 2, street: 'Washington', road: 550181764, from: [148.7, 1643.9], to: [148.6, 1741.4], side: 'w', style: 'parallel', share: .72, walk: 3.4 },
  { id: 3, street: 'Washington', road: 550181764, from: [148.7, 1643.9], to: [148.6, 1741.4], side: 'e', style: 'parallel', share: .6, walk: 1.8, lane: 2 },
  { id: 4, street: 'Washington', road: 550181764, from: [148.6, 1741.4], to: [149, 1839.4], side: 'w', style: 'parallel', share: .55, walk: 3.4 },
  // Locust, the east side of the square: marked 45 degree stalls on both sides, nearly full (2175, 2176).
  { id: 6, street: 'Locust', road: 18568646, from: [244.6, 1645.2], to: [246.6, 1741.4], side: 'e', style: 'angle', share: .85, walk: 2.2 },
  { id: 7, street: 'Locust', road: 18568646, from: [244.6, 1645.2], to: [246.6, 1741.4], side: 'w', style: 'angle', share: .8, walk: 1.6 },
  // Locust, Calhoun to Webster: parallel, a few cars (2174, 2180, 2182).
  { id: 8, street: 'Locust', road: 18568646, from: [245.4, 1548.2], to: [244.6, 1645.2], side: 'e', style: 'lane', share: .4, walk: 3 },
  { id: 9, street: 'Locust', road: 18568646, from: [245.4, 1548.2], to: [244.6, 1645.2], side: 'w', style: 'lane', share: .4, walk: 2.6 },
  // Locust, Jackson to Clay: parallel, mostly by the bank (2170-2173).
  { id: 10, street: 'Locust', road: 18568646, from: [246.6, 1741.4], to: [248, 1839.2], side: 'w', style: 'lane', share: .5, walk: 2.4 },
  { id: 11, street: 'Locust', road: 18568646, from: [246.6, 1741.4], to: [248, 1839.2], side: 'e', style: 'lane', share: .3, walk: 2 },
  // Webster along the courthouse lawn: nose in on the south side (2176).
  { id: 12, street: 'Webster', road: 18570239, from: [148.7, 1643.9], to: [244.6, 1645.2], side: 's', style: 'angle', share: .7, walk: 1.6 },
  // Webster, Locust to Elm: parallel, the north side nearly full (4555).
  { id: 13, street: 'Webster', road: 18570239, from: [244.6, 1645.2], to: [338.2, 1644.3], side: 'n', style: 'lane', share: .8, walk: 2.6 },
  { id: 14, street: 'Webster', road: 18570239, from: [244.6, 1645.2], to: [338.2, 1644.3], side: 's', style: 'lane', share: .3, walk: 2.4 },
  // Webster, Cherry to Washington: a few parallel (1122).
  { id: 15, street: 'Webster', road: 18570239, from: [49.5, 1643.4], to: [148.7, 1643.9], side: 's', style: 'lane', share: .4, walk: 2.6 },
  { id: 16, street: 'Webster', road: 18570239, from: [49.5, 1643.4], to: [148.7, 1643.9], side: 'n', style: 'lane', share: .2, walk: 2.4 },
  // Jackson, Locust to Elm: marked 45 degree stalls, full on the south side (4559; both sides in the orthophoto).
  { id: 17, street: 'Jackson', road: 845498159, from: [246.6, 1741.4], to: [339.6, 1741.4], side: 's', style: 'angle', share: .85, walk: 1.8, lamps: true, open: true },
  { id: 18, street: 'Jackson', road: 845498159, from: [246.6, 1741.4], to: [339.6, 1741.4], side: 'n', style: 'angle', share: .3, walk: 1.8, lamps: true, open: true },
  // Jackson, Washington to Locust: nose in by the bank on the south (2172, 2173).
  { id: 19, street: 'Jackson', road: 845498159, from: [148.6, 1741.4], to: [246.6, 1741.4], side: 's', style: 'angle', share: .55, walk: 1.8, lamps: true, open: true },
  // Elm: parallel with tick marks both sides south of Jackson (4557, 4558), fewer cars north of it (4553).
  { id: 20, street: 'Elm', road: 18569729, from: [339.6, 1741.4], to: [340, 1839.1], side: 'w', style: 'lane', share: .55, walk: 2 },
  { id: 21, street: 'Elm', road: 18569729, from: [339.6, 1741.4], to: [340, 1839.1], side: 'e', style: 'lane', share: .4, walk: 2 },
  { id: 22, street: 'Elm', road: 18569729, from: [338.2, 1644.3], to: [339.6, 1741.4], side: 'w', style: 'lane', share: .4, walk: 2 },
  { id: 23, street: 'Elm', road: 18569729, from: [338.2, 1644.3], to: [339.6, 1741.4], side: 'e', style: 'lane', share: .25, walk: 2 },
  // Calhoun either side of Washington: a car here and there (2180, 2183, 5004).
  { id: 24, street: 'Calhoun', road: 550186379, from: [245.4, 1548.2], to: [147.7, 1548.5], side: 's', style: 'lane', share: .3, walk: 2 },
  { id: 25, street: 'Calhoun', road: 550186380, from: [147.7, 1548.5], to: [94.8, 1548.7], side: 's', style: 'parallel', share: .3, walk: 2, lamps: true },
  // Clay, Washington to Elm: occasional cars along the brick fronts (2166, 2167, 2169).
  { id: 26, street: 'Clay', road: 199051756, from: [149, 1839.4], to: [248, 1839.2], side: 'n', style: 'lane', share: .3, walk: 2 },
  { id: 27, street: 'Clay', road: 199051756, from: [248, 1839.2], to: [340, 1839.1], side: 'n', style: 'lane', share: .3, walk: 2 },
  // Vine by the apartments: parallel on both sides (0211, 0213, 4187).
  { id: 28, street: 'Vine', road: 18570350, from: [434, 1741.4], to: [434.4, 1838.9], side: 'e', style: 'parallel', share: .4, walk: 1.5, lamps: true },
  { id: 29, street: 'Vine', road: 18570350, from: [434, 1741.4], to: [434.4, 1838.9], side: 'w', style: 'parallel', share: .3, walk: 1.5, lamps: true },
  // Jackson either side of Washington: nose in on both sides, and a second lane towards the signal on the north side east of
  // Washington (the orthophoto; 2172, 2173).
  { id: 30, street: 'Jackson', road: 845498159, from: [148.6, 1741.4], to: [246.6, 1741.4], side: 'n', style: 'angle', share: .5, walk: 1.8, lane: 3.7, lamps: true, open: true },
  { id: 31, street: 'Jackson', road: 199073874, from: [50.1, 1742.7], to: [148.6, 1741.4], side: 'n', style: 'angle', share: .75, walk: 1.8, lamps: true, open: true },
  { id: 32, street: 'Jackson', road: 199073874, from: [50.1, 1742.7], to: [148.6, 1741.4], side: 's', style: 'angle', share: .4, walk: 1.8, lamps: true, open: true },
]);

/**
 * Stalls already painted by the area surveys, between their lines: beside the county building on Cherry (1118-1120)
 * and in front of Kingdom Coffee on Webster (2174). `x`, `z` the first stall, `dx`, `dz` the step to the next; `walk`
 * how far (m) from the middle of the street people pass: on Cherry between the cars' tails and the traffic, on Webster
 * along the shop fronts, because the street's edge is at the tails there; `open`: from
 * where to where cars pull in straight off the street, over no kerb.
 */
export const PAINTED_STALLS = Object.freeze([
  { id: 40, street: 'Cherry', x: 41.9, z: 1600.28, dx: 0, dz: 3.16, count: 9, heading: -Math.PI / 2, share: .6, walk: 4.2 },
  { id: 41, street: 'Webster', x: 229.58, z: 1639.1, dx: 3.127, dz: 0, count: 1, heading: 0, share: 1, walk: 11.9, open: [217.8, 231.2] },
  { id: 42, street: 'Webster', x: 202.99, z: 1639.1, dx: 3.127, dz: 0, count: 5, heading: 0, share: .7, walk: 11.9, open: [200.9, 217.8], paint: [1636.54, 1641.52] },
]);

const near = (a, b, d = 0.3) => Math.hypot(a[0] - b[0], a[1] - b[1]) < d;
const SMALL = new Set(['service', 'track', 'footway', 'path', 'steps', 'cycleway']);

/** A mapped road as a line with stations: `at(s, l)` is s metres along and l metres right of travel. */
function frame(pts) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const normal = (i) => { // right of travel, mitred at a bend
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(pts.length - 1, i + 1)];
    const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
    const ul = Math.hypot(...u) || 1, vl = Math.hypot(...v) || 1;
    let nx = -(u[1] / ul + v[1] / vl), nz = u[0] / ul + v[0] / vl;
    const l = Math.hypot(nx, nz) || 1;
    nx /= l; nz /= l;
    const ref = i > 0 ? [-u[1] / ul, u[0] / ul] : [-v[1] / vl, v[0] / vl];
    const miter = 1 / Math.max(.7, nx * ref[0] + nz * ref[1]);
    return [nx * miter, nz * miter];
  };
  const normals = pts.map((_, i) => normal(i));
  const at = (s, l = 0) => {
    let i = 1;
    while (i < pts.length - 1 && s > cum[i]) i++;
    const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    const mix = (a, b) => a + (b - a) * t;
    return [mix(pts[i - 1][0], pts[i][0]) + mix(normals[i - 1][0], normals[i][0]) * l,
      mix(pts[i - 1][1], pts[i][1]) + mix(normals[i - 1][1], normals[i][1]) * l];
  };
  const heading = (s) => {
    let i = 1;
    while (i < pts.length - 1 && s > cum[i]) i++;
    return Math.atan2(pts[i][0] - pts[i - 1][0], pts[i - 1][1] - pts[i][1]);
  };
  /** Stations from s0 to s1, with every bend between. */
  const stations = (s0, s1) => [s0, ...cum.filter((c) => c > s0 + .5 && c < s1 - .5), s1];
  return { pts, cum, length: cum.at(-1), at, heading, stations };
}

/** The part of a polygon on the left of (or on) the line a-b, walking the ring. */
function clip(poly, a, b) {
  const side = ([x, z]) => (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]);
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
    if (sp >= 0) out.push(p);
    if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}
const area = (poly) => poly.reduce((sum, [x, z], i) => {
  const [u, v] = poly[(i + 1) % poly.length];
  return sum + x * v - u * z;
}, 0) / 2;

/** What is left of a paving polygon outside a convex one, in at most as many pieces as that one has edges. */
export function outside(poly, hole) {
  const ring = area(hole) > 0 ? hole : hole.slice().reverse();
  const pieces = [];
  let rest = poly;
  for (let i = 0; i < ring.length && rest.length >= 3; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const piece = clip(rest, b, a);
    if (piece.length >= 3 && Math.abs(area(piece)) > .05) pieces.push(piece);
    rest = clip(rest, a, b);
  }
  return rest.length >= 3 && Math.abs(area(rest)) > .05 ? pieces : [poly];
}

export const inside = (x, z, ring) => {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j], ax = a[0], az = a[1], bz = b[1]; // by index: asked a million times for one big lot
    if ((az > z) !== (bz > z) && x < (b[0] - ax) * (z - az) / (bz - az) + ax) hit = !hit;
  }
  return hit;
};

/** The mapped pieces of a kerb's block, in order from `from`, each with whether it runs that way. */
function piecesOf(roads, { road, from, to }) {
  const list = [];
  let at = from;
  for (let guard = 0; guard < 12 && !near(at, to); guard++) {
    const total = (p) => Math.hypot(p[0] - to[0], p[1] - to[1]);
    const next = roads.map((r, index) => ({ r, index })).find(({ r, index }) => r.id === road && r.pts?.length >= 2
      && !list.some((p) => p.index === index)
      && ((near(r.pts[0], at) && total(r.pts.at(-1)) < total(at)) || (near(r.pts.at(-1), at) && total(r.pts[0]) < total(at))));
    if (!next) return null;
    const forward = near(next.r.pts[0], at);
    list.push({ index: next.index, forward });
    at = forward ? next.r.pts.at(-1) : next.r.pts[0];
  }
  return near(at, to) ? list : null;
}

/** Room (m) a bay leaves at one end of a mapped piece: a street corner, an alley's mouth on its own side, or none. */
function endRoom(roads, road, line, sign, j, end) {
  if (!Number.isInteger(j) || j < 0) return CORNER_ROOM;
  const others = roads.filter((r) => (r.a === j || r.b === j) && r.pts[0] !== road.pts[0]);
  const streets = others.filter((r) => !SMALL.has(r.kind) && r.id !== road.id);
  if (streets.length) return Math.max(...streets.map((r) => r.width)) / 2 + CORNER_ROOM;
  const s = end ? line.length : 0, [x, z] = line.at(s), h = line.heading(s);
  const alleys = others.filter((r) => {
    if (r.kind !== 'service' && r.kind !== 'track') return false;
    const [u, v] = r.a === j ? r.pts[1] : r.pts.at(-2);
    return ((u - x) * Math.cos(h) + (v - z) * Math.sin(h)) * sign > 0;
  });
  return alleys.length ? Math.max(...alleys.map((r) => r.width)) / 2 + ALLEY_ROOM : 0;
}

/** Stations along a street that a driveway or an unconnected service way crosses: no stall may cover its mouth. */
function mouths(services, line, sign, reach) {
  const out = [], [x0, z0] = line.at(line.length / 2), far = line.length / 2 + reach;
  for (const r of services) {
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
      for (let k = 0; k <= n; k++) {
        const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
        if (Math.abs(x - x0) > far || Math.abs(z - z0) > far) continue;
        const hit = project(line, x, z);
        if (hit && hit.l * sign > 1 && hit.l * sign < reach) out.push([hit.s - r.width / 2 - ALLEY_ROOM, hit.s + r.width / 2 + ALLEY_ROOM]);
      }
    }
  }
  return out.sort((a, b) => a[0] - b[0]);
}
function project(line, x, z) {
  let best = null;
  for (let i = 0; i + 1 < line.pts.length; i++) {
    const [ax, az] = line.pts[i], [bx, bz] = line.pts[i + 1], len = line.cum[i + 1] - line.cum[i] || 1;
    const dx = (bx - ax) / len, dz = (bz - az) / len, t = (x - ax) * dx + (z - az) * dz;
    if (t < 0 || t > len) continue;
    const l = (x - ax) * -dz + (z - az) * dx;
    if (!best || Math.abs(l) < Math.abs(best.l)) best = { s: line.cum[i] + t, l };
  }
  return best;
}

/** From where to where, in x, a piece of street lies beside an open row of painted stalls. */
function openPart({ open }, pts) {
  const xs = pts.map(([x]) => x), from = Math.max(open?.[0], Math.min(...xs) + .01), to = Math.min(open?.[1], Math.max(...xs) - .01);
  return to - from > 1 ? [from, to] : null;
}

/** The free runs of [s0, s1] outside the closed ones, at least `least` long. */
function freeRuns(s0, s1, closed, least) {
  const runs = [];
  let at = s0;
  for (const [a, b] of closed) {
    if (b <= at) continue;
    if (a >= s1) break;
    if (a - at >= least) runs.push([at, a]);
    at = Math.max(at, b);
  }
  if (s1 - at >= least) runs.push([at, s1]);
  return runs;
}

/** Whole stalls of a run, centred in it: [start, end] stations. */
function stallsIn([s0, s1], pitch, extra = 0) {
  const n = Math.floor((s1 - s0 - extra) / pitch);
  const pad = (s1 - s0 - extra - n * pitch) / 2;
  return Array.from({ length: Math.max(0, n) }, (_, i) => [s0 + pad + i * pitch, s0 + pad + (i + 1) * pitch]);
}

/** How far (m) from a point to the first wall on the way to another, or null. */
function wallAhead(buildings, [ax, az], [bx, bz]) {
  let best = null;
  const len = Math.hypot(bx - ax, bz - az);
  for (const { poly } of buildings) {
    if (Math.abs(poly[0][0] - ax) > 90 || Math.abs(poly[0][1] - az) > 90) continue;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [px, pz] = poly[j], ex = poly[i][0] - px, ez = poly[i][1] - pz, dx = bx - ax, dz = bz - az;
      const det = dx * ez - dz * ex;
      if (Math.abs(det) < 1e-9) continue;
      const t = ((px - ax) * ez - (pz - az) * ex) / det, u = ((px - ax) * dz - (pz - az) * dx) / det;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && (best === null || t * len < best)) best = t * len;
    }
  }
  return best;
}

// `road`: roads.js draws them with the ribbon they lie on.
const paint = (a, b) => ({ type: 'parking-paint', kerb: true, road: true, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, a, b });

/** World-build hook: lay the surveyed kerb parking. Mutates and returns the course. */
export function withKerbParking(course) {
  if (!Array.isArray(course?.roads) || !course.junctions) return course;
  const roads = course.roads.slice();
  const stalls = [], bays = [], props = [], returns = [], walks = [], lampsAt = new Set();
  const cuts = new Map(); // road index -> [{ s0, s1, sign }] kerb runs replaced by a bay
  // Everything below looks only at what lies round these kerbs.
  const ends = KERBS.flatMap(({ from, to }) => [from, to]);
  const box = [Math.min(...ends.map((p) => p[0])) - 40, Math.min(...ends.map((p) => p[1])) - 40,
    Math.max(...ends.map((p) => p[0])) + 40, Math.max(...ends.map((p) => p[1])) + 40];
  const local = (pts) => Array.isArray(pts) && pts.some(([x, z]) => x > box[0] && x < box[2] && z > box[1] && z < box[3]);
  const streets = roads.filter((r) => local(r.pts));
  const services = streets.filter((r) => r.kind === 'service' || r.kind === 'track');
  const buildings = (course.buildings ?? []).filter((b) => local(b.poly));
  const allPaving = course.features?.surveyedPavement ?? [];
  let paving = allPaving.filter((row) => local(row.poly));
  const nearby = new Set(paving), elsewhere = allPaving.filter((row) => !nearby.has(row));

  for (const kerb of KERBS) {
    const pieces = piecesOf(roads, kerb);
    if (!pieces) continue;
    let n = 0;
    for (const { index, forward } of pieces) {
      const road = roads[index], line = frame(road.pts);
      const [cx, cz] = COMPASS[kerb.side];
      const mid = line.at(line.length / 2), right = line.at(line.length / 2, 1);
      const sign = (right[0] - mid[0]) * cx + (right[1] - mid[1]) * cz > 0 ? 1 : -1;
      const lane = kerb.style === 'lane', style = lane ? 'parallel' : kerb.style;
      const edge = lane ? kerb.line ?? road.width / 2 - PARKING_LANE : road.width / 2, inner = edge + (kerb.lane ?? 0); // a turning lane, then the stalls
      const outer = lane ? road.width / 2 : inner + BAY_DEPTH[style];
      const startRoom = endRoom(streets, road, line, sign, road.a, false);
      const endRoomAt = line.length - endRoom(streets, road, line, sign, road.b, true);
      let closed = mouths(services, line, sign, outer + 1.5);
      const stops = stopLines(course, line);
      closed = [...closed, ...stops].sort((a, b) => a[0] - b[0]);
      const runs = freeRuns(startRoom, endRoomAt, closed, style === 'angle' ? 11 : 9.5);
      // Traffic keeps right, so cars on the right of travel face along the street and those on the left against it.
      const along = (s) => line.heading(s) + (sign > 0 ? 0 : Math.PI);
      const back = outer + kerb.walk;
      const concrete = (poly) => paving.push({ material: 'concrete', traction: 'path', colour: '#bdb6a9', poly });
      // Shop fronts have paving up to the wall; a lawn or a lot starts behind the walk.
      const depthAt = (s) => {
        const wall = wallAhead(buildings, line.at(s, sign * outer), line.at(s, sign * (outer + SHOP_WALK)));
        return wall === null ? back : outer + Math.max(1, Math.ceil(wall * 2) / 2);
      };
      const pave = (s0, s1, bends) => {
        const cells = [...new Set([...bends, ...Array.from({ length: Math.ceil((s1 - s0) / 3) }, (_, i) => s0 + i * 3)])].sort((a, b) => a - b);
        for (let i = 1, start = 0; i < cells.length; i++) {
          const deep = depthAt((cells[i - 1] + cells[i]) / 2);
          const same = i + 1 < cells.length && !bends.includes(cells[i]) && depthAt((cells[i] + cells[i + 1]) / 2) === deep;
          if (same) continue;
          const [u, v] = [cells[start], cells[i]];
          concrete([line.at(u, sign * (outer + .16)), line.at(v, sign * (outer + .16)), line.at(v, sign * deep), line.at(u, sign * deep)]);
          start = i;
        }
      };
      if (lane && kerb.walk) { // the walk from corner to corner, open at the alleys
        paving = paving.slice();
        for (const [s0, s1] of freeRuns(startRoom - CORNER_ROOM + 1, endRoomAt + CORNER_ROOM - 1, mouths(services, line, sign, outer + 1.5), 3)) pave(s0, s1, line.stations(s0, s1));
        walks.push({ index, sign, line, outer, off: outer + Math.min(1.3, kerb.walk / 2 + .3) });
      }
      // A bay beside the street from s0 to s1, with its paving, kerb and walk. The kerb slants at an end that is not `square`,
      // and stops at each alley's mouth. A turning lane in an open bay runs on to the cross streets at c0 and c1.
      const bay = (s0, s1, square = [false, false], alleys = [], [c0, c1] = [s0, s1]) => {
        const at = line.stations(s0, s1), slant = square.map((q) => (q ? 0 : CHAMFER)), lip = c0 < s0 || c1 > s1 ? inner : edge;
        const strip = (l0, l1) => at.map((s, i) => {
          const p = s + (i === 0 ? slant[0] : i === at.length - 1 ? -slant[1] : 0);
          return [line.at(s, sign * l0), line.at(p, sign * l1)];
        });
        const ribbon = (from, to, l0, l1) => bays.push({ id: road.id, kind: 'residential', markings: 'none', surface: road.surface, tone: road.tone,
          a: -1, b: -1, width: l1 - l0 + .04, pts: line.stations(from, to).map((s) => line.at(s, sign * (l0 + l1) / 2)) });
        ribbon(s0, s1, edge, outer);
        course.surveyedRoadSurfaces = [...(course.surveyedRoadSurfaces ?? []), strip(edge - .1, outer)];
        for (const [from, to] of [[c0, s0], [s1, c1]]) {
          if (to - from < .1) continue;
          ribbon(from, to, edge, inner);
          course.surveyedRoadSurfaces.push(line.stations(from, to).map((s) => [line.at(s, sign * (edge - .1)), line.at(s, sign * inner)]));
          const ends = [line.at(from, sign * edge), line.at(from, sign * (inner + .3)), line.at(to, sign * (inner + .3)), line.at(to, sign * edge)];
          paving = paving.flatMap((row) => (overlaps(row.poly, ends) && !row.holes
            ? outside(row.poly, ends).map((poly) => (poly === row.poly ? row : { ...row, poly })) : [row]));
        }
        const kerbs = freeRuns(s0, s1, alleys, 1);
        for (const [k0, k1] of kerbs) {
          const slanted = [k0 === s0 && slant[0], k1 === s1 && slant[1]];
          returns.push({ side: sign, gutter: .2, path: [
            ...(slanted[0] ? [...(c0 < s0 ? [line.at(c0, sign * lip)] : []), line.at(s0, sign * lip), line.at(s0 + CHAMFER, sign * outer)] : [line.at(k0, sign * outer)]),
            ...at.slice(1, -1).filter((s) => s > k0 + .1 && s < k1 - .1).map((s) => line.at(s, sign * outer)),
            ...(slanted[1] ? [line.at(s1 - CHAMFER, sign * outer), line.at(s1, sign * lip), ...(c1 > s1 ? [line.at(c1, sign * lip)] : [])] : [line.at(k1, sign * outer)])] });
        }
        const ring = [line.at(s0, sign * edge), ...at.map((s) => line.at(s, sign * outer)),
          ...at.slice().reverse().slice(0, -1).map((s) => line.at(s, sign * edge))];
        paving = paving.flatMap((row) => (overlaps(row.poly, ring) && !row.holes
          ? outside(row.poly, ring).map((poly) => (poly === row.poly ? row : { ...row, poly })) : [row]));
        // Concrete behind the kerb, and at the bay's slanted corners.
        paving = paving.slice();
        if (slant[0]) concrete([line.at(s0, sign * (lip + .16)), line.at(s0 + CHAMFER, sign * (outer + .16)), line.at(s0, sign * (outer + .16))]);
        if (slant[1]) concrete([line.at(s1, sign * (lip + .16)), line.at(s1, sign * (outer + .16)), line.at(s1 - CHAMFER, sign * (outer + .16))]);
        for (const [k0, k1] of kerbs) pave(k0, k1, line.stations(k0, k1));
        // The kerb extension at a street corner is part of the shops' walk.
        for (const [s, way, corner] of [[s0, -1, s0 - startRoom < 4 && startRoom > CORNER_ROOM], [s1, 1, endRoomAt - s1 < 4 && line.length - endRoomAt > CORNER_ROOM]]) {
          const deep = depthAt(s - way * 1.5), on = kerb.open ? OPEN_CORNER : 4.4;
          if (corner && (kerb.open || deep !== back)) concrete([line.at(s, sign * (lip + .16)), line.at(s, sign * deep), line.at(s + way * on, sign * deep), line.at(s + way * on, sign * (lip + .16))]);
        }
        if (!cuts.has(index)) cuts.set(index, []);
        cuts.get(index).push({ s0: c0, s1: c1, sign, bay: [s0, s1], lip, outer, off: outer + Math.min(1.3, kerb.walk / 2 + .3) });
        if (kerb.lamps && sign < 0 && road.lights) {
          lampsAt.add(index);
          for (let s = s0 + 4; s < s1; s += 35) {
            const [x, z] = line.at(s, sign * (outer + .7));
            props.push({ type: 'light', x, z, heading: line.heading(s) + Math.PI / 2, style: road.lightStyle });
          }
        }
        walks.push({ index, sign, line, outer, off: outer + Math.min(1.3, kerb.walk / 2 + .3) });
      };
      if (kerb.open) {
        if (kerb.lane) roads[index] = { ...roads[index], verge: inner }; // stop signs at its ends stand beyond the turning lane
        const corners = [startRoom > CORNER_ROOM, line.length - endRoomAt > CORNER_ROOM];
        const ends = [corners[0] ? startRoom - CORNER_ROOM : 0, corners[1] ? endRoomAt + CORNER_ROOM : line.length];
        bay(ends[0] + (corners[0] ? OPEN_CORNER : 0), ends[1] - (corners[1] ? OPEN_CORNER : 0), corners.map((c) => !c), mouths(services, line, sign, outer + 1.5), kerb.lane ? ends : undefined);
      }
      const list = [];
      for (const run of runs) {
        const slots = stallsIn(run, STALL_PITCH[style], (lane ? 0 : 1.2) + (style === 'angle' ? outer - inner : 0));
        if (!slots.length) continue;
        const lines = [...slots.map(([s]) => s), slots.at(-1)[1]];
        const lean = style === 'angle' ? outer - inner : 0;
        for (const s of lines) {
          // A 45 degree line leans the way the traffic beside it runs; it starts further back on the left.
          const from = sign > 0 ? s : s + lean, to = sign > 0 ? s + lean : s;
          if (style === 'angle') props.push(paint(line.at(from, sign * (inner + .05)), line.at(to, sign * (outer - .1))));
          else props.push(paint(line.at(s, sign * (lane ? inner + .07 : outer - 1.5)), line.at(s, sign * (outer - .12))));
        }
        for (const [a, b] of slots) {
          const s = (a + b + lean) / 2;
          const [x, z] = line.at(s, sign * inner), [u, v] = line.at(s, sign * (inner + 1));
          // Nose in toward the kerb, which is on the car's right.
          list.push({ s, x, z, nx: u - x, nz: v - z, depth: outer - inner, length: b - a, heading: along(s) + (style === 'angle' ? Math.PI / 4 : 0) });
        }
        if (lane || kerb.open) continue;
        bay(kerb.lane ? run[0] - TURN_LANE_ROOM : Math.max(run[0], lines[0] - .6),
          kerb.lane ? run[1] + TURN_LANE_ROOM : Math.min(run[1], lines.at(-1) + lean + .6));
      }
      list.sort((a, b) => (forward ? a.s - b.s : b.s - a.s));
      for (const { s, ...stall } of list) stalls.push({ kerb: kerb.id, street: kerb.street, side: kerb.side, style, n: n++, share: kerb.share, ...stall });
      // Nobody pulls over into the parked cars, and the lanes are as narrow as they leave them.
      if (lane) roads[index] = { ...roads[index], travelWidth: 2 * edge, ...(edge < 3.5 ? { laneWidth: edge } : {}) };
    }
  }

  for (const lot of PAINTED_STALLS) {
    if (!roads.some((r) => r.pts?.some(([x, z]) => Math.hypot(x - lot.x, z - lot.z) < 90))) continue;
    for (let i = 0; i < lot.count; i++) {
      stalls.push({ kerb: lot.id, street: lot.street, side: '', style: 'square', n: i, share: lot.share,
        x: lot.x + lot.dx * i, z: lot.z + lot.dz * i, heading: lot.heading });
    }
    if (lot.paint) {
      for (let i = 0; i <= lot.count; i++) {
        const x = lot.x + lot.dx * (i - .5);
        props.push({ ...paint([x, lot.paint[0]], [x, lot.paint[1]]), road: false, lift: .111 }); // on a lot, not on a ribbon
      }
    }
  }
  if (!stalls.length) return course;

  for (const lot of PAINTED_STALLS.filter((q) => q.open)) {
    const row = paving.find(({ poly }) => poly?.length >= 3 && inside(lot.x, lot.z, poly));
    roads.forEach((road, index) => { // each block of the street takes its part of the opening
      if (SMALL.has(road.kind) || !road.pts?.some(([x, z]) => Math.hypot(x - lot.x, z - lot.z) < 90)) return;
      const part = openPart(lot, road.pts);
      if (!part) return;
      const line = frame(road.pts), hits = part.map((x) => project(line, x, lot.z));
      if (hits.some((h) => !h || Math.abs(h.l) > 13)) return;
      const [s0, s1] = hits.map((h) => h.s).sort((a, b) => a - b);
      const sign = Math.sign(hits[0].l), edge = (l) => [s0, ...line.cum.filter((s) => s > s0 && s < s1), s1].map((s) => line.at(s, sign * l));
      cuts.set(index, [...(cuts.get(index) ?? []), { sign, s0, s1 }]);
      // The stalls' paving goes on to the street over the width of the kerb.
      if (row) paving.push({ ...row, poly: [...edge(road.width / 2 - .02), ...edge(road.width / 2 + .2).reverse()] });
      lampsAt.add(index); // the surveys have the lamps of these fronts
    });
  }

  // Cut the carriageway's own kerb along each bay: extra vertices on the straight line, then a kerb change at each.
  for (const [index, runs] of cuts) roads[index] = { ...openKerb(roads[index], runs), lights: lampsAt.has(index) ? false : roads[index].lights };
  // The walk follows the bay's kerb for the whole block, for the slabs and for the people on them.
  for (const { index, sign, line, off } of walks) {
    const road = roads[index], survey = { ...road.sidewalkSurvey };
    const path = (side, l) => ({ width: 1.5, pts: line.cum.map((s) => line.at(s, side * l)) });
    survey[sign < 0 ? 'left' : 'right'] = path(sign, off);
    for (const side of [-1, 1]) survey[side < 0 ? 'left' : 'right'] ??= path(side, road.width / 2 + 1.6);
    roads[index] = { ...road, sidewalkSurvey: survey };
  }
  // Past the head-in stalls the walk swings out behind the parked cars.
  for (const lot of PAINTED_STALLS) {
    const row = [0, lot.count - 1].map((i) => [lot.x + lot.dx * i, lot.z + lot.dz * i]);
    roads.forEach((road, index) => {
      if (SMALL.has(road.kind) || !road.pts?.some(([x, z]) => Math.hypot(x - lot.x, z - lot.z) < 90)) return;
      const part = openPart(lot, road.pts);
      if (lot.open && !part) return;
      const ends = part?.map((x) => [x, lot.z]) ?? row, room = part ? 0 : 2.5, line = frame(road.pts), hits = ends.map(([x, z]) => project(line, x, z));
      if (hits.some((h) => !h || Math.abs(h.l) > 13)) return;
      const sign = Math.sign(hits[0].l), side = sign < 0 ? 'left' : 'right';
      const plain = (way) => ({ width: 1.5, pts: line.cum.map((s) => line.at(s, way * (road.width / 2 + 1.6))) });
      const survey = { left: plain(-1), right: plain(1), ...road.sidewalkSurvey }, { pts } = survey[side];
      const from = Math.max(part ? 0 : 1, Math.min(hits[0].s, hits[1].s) - room), to = Math.min(line.length - (part ? 0 : 1), Math.max(hits[0].s, hits[1].s) + room);
      // The rest of the walk stays: there can be two rows of stalls on one block.
      const along = pts.map(([x, z], i) => (i ? i < pts.length - 1 ? project(line, x, z)?.s ?? 0 : line.length : 0));
      survey[side] = { ...survey[side], pts: [...pts.filter((_, i) => along[i] < from - .5), line.at(from, sign * lot.walk), line.at(to, sign * lot.walk), ...pts.filter((_, i) => along[i] > to + .5)] };
      roads[index] = { ...road, sidewalkSurvey: survey };
    });
  }
  // Lamps, hydrants, poles and signal masts the surveys put where the street or a bay now lies step back behind the kerb.
  const wide = roads.flatMap((road, index) => (SMALL.has(road.kind) || !local(road.pts) ? [] : [{ road, index, line: frame(road.pts) }]));
  const behind = (x, z) => {
    for (const { road, index, line } of wide) {
      const hit = project(line, x, z);
      if (!hit || hit.s < .5 || hit.s > line.length - .5) continue;
      const l = Math.abs(hit.l), sign = hit.l < 0 ? -1 : 1;
      const run = (cuts.get(index) ?? []).find((r) => r.bay && r.sign === sign && hit.s > r.s0 - .5 && hit.s < r.s1 + .5);
      const inBay = run && hit.s > run.bay[0] - .5 && hit.s < run.bay[1] + .5, half = road.width / 2;
      const kerb = inBay ? run.outer : run ? run.lip : half;
      if (l > kerb + (inBay ? .4 : .15) || l < half - 2.4) continue;
      return line.at(hit.s, sign * (inBay ? run.off - .6 : kerb + .6));
    }
    return null;
  };
  const moved = (item) => {
    if (!Number.isFinite(item?.x) || !POSTS.has(item.type) || !local([[item.x, item.z]])) return item;
    const at = behind(item.x, item.z);
    return at ? { ...item, x: at[0], z: at[1] } : item;
  };
  const plans = Object.fromEntries(Object.entries(course.signalPlans ?? {}).map(([j, plan]) => [j, !plan.arms ? plan : { ...plan, arms: plan.arms.map((arm) => {
    const at = local([[arm.x, arm.z]]) && behind(arm.x, arm.z);
    if (!at) return arm;
    // The heads stay over their lane: the arm grows by the way its mast went back from the traffic it faces.
    const back = Math.abs((at[0] - arm.x) * Math.cos(arm.face) + (at[1] - arm.z) * Math.sin(arm.face));
    return { ...arm, x: at[0], z: at[1], reach: arm.reach + back };
  }) }]));
  if (course.signalPlans) course.signalPlans = plans;
  roads.forEach((road, index) => { // the poles a street carries itself
    if (!road.utilityPoles?.some(([x, z]) => local([[x, z]]) && behind(x, z))) return;
    roads[index] = { ...road, utilityPoles: road.utilityPoles.map(([x, z, ...detail]) => [...((local([[x, z]]) && behind(x, z)) || [x, z]), ...detail]) };
  });
  course.roads = roads;
  course.kerbStalls = stalls;
  course.parkingBays = bays;
  course.surveyedCurbReturns = [...(course.surveyedCurbReturns ?? []), ...returns];
  course.surveyedStreetProps = [...(course.surveyedStreetProps ?? []).map(moved), ...props];
  course.features = { ...course.features, surveyedPavement: [...elsewhere, ...paving] };
  return course;
}

/** A road without its own kerb from s0 to s1 (m along its points) on the side `sign` of each run. */
export function openKerb(road, runs) {
  const line = frame(road.pts);
  const marks = [...new Set(runs.flatMap(({ s0, s1 }) => [s0, s1]))].sort((a, b) => a - b);
  const stations = [...new Set([...line.cum, ...marks])].sort((a, b) => a - b);
  const pts = stations.map((s) => { const i = line.cum.indexOf(s); return i >= 0 ? road.pts[i] : line.at(s); });
  const sidesAfter = (s) => [-1, 1].filter((side) => !runs.some((r) => r.sign === side && s > r.s0 - .01 && s < r.s1 - .01));
  return { ...road, pts, ...(sidesAfter(0).length < 2 ? { kerbSides: sidesAfter(0) } : {}),
    surfaceChanges: marks.map((s) => ({ at: stations.indexOf(s), surface: road.surface, kerbSides: sidesAfter(s) })) };
}

/** Whether two rings share ground: a vertex of either in the other, or crossing edges. */
function overlaps(a, b) {
  if (!Array.isArray(a) || a.length < 3) return false;
  for (const i of [0, 1]) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const p of a) { a0 = Math.min(a0, p[i]); a1 = Math.max(a1, p[i]); }
    for (const p of b) { b0 = Math.min(b0, p[i]); b1 = Math.max(b1, p[i]); }
    if (a1 <= b0 || b1 <= a0) return false;
  }
  if (a.some(([x, z]) => inside(x, z, b)) || b.some(([x, z]) => inside(x, z, a))) return true;
  const turn = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
    const p = a[i], q = a[(i + 1) % a.length], r = b[j], s = b[(j + 1) % b.length];
    if (turn(p, q, r) * turn(p, q, s) < 0 && turn(r, s, p) * turn(r, s, q) < 0) return true;
  }
  return false;
}

/** Closed stations on North Washington: each marked crossing with its stop lines and the room before them. */
function stopLines(course, line) {
  return washingtonMarkings(course).flatMap(({ stops, west, east }) => {
    const hits = stops.map((z) => project(line, (west + east) / 2, z)).filter(Boolean).map((h) => h.s);
    if (!hits.length) return [];
    return [[Math.min(...hits) - STOP_LINE_ROOM, Math.max(...hits) + STOP_LINE_ROOM]];
  });
}
