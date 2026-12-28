// What stood there first wins. As the paving survey is applied, every traced piece is cut back from walls, hand-laid
// paving, tree trunks and surveyed posts, and every drive is carried on to its road. It works from the finished town,
// so it also holds for the buildings, fixtures and lots that were added after the tracing.
import { SURFACE } from './config.js';
import { NOT_STREETS, streetEdge } from './drive-direction.js';
import { inside } from './kerb-parking.js';
import { buildingPavements } from './pavement.js';
import { isStreetYard, streetYardSolid } from './street-photo-yard.js';

const CELL = 24;
const POSTS = new Set(['pole', 'steel-pole', 'light', 'hydrant', 'stop-fixture', 'mailbox', 'road-sign']);
const PAVED = new Set(['asphalt', 'concrete', 'gravel', 'park-chips', 'park-rubber']);
const TRUNK_ROOM = .6, POST_ROOM = .17; // half the side of the square left open round each: concrete runs up to a post (photo 5601)
const STRIP_ROOM = .45; // from a trunk or post to the edge of a drive or front walk
const LEAST = { drive: 2.3, walk: .8 }; // narrower than this is no drive, or no walk
const ASIDE = [.2, -.2, .4, -.4, .6, -.6, .8, -.8, 1, -1, 1.2, -1.2, 1.4, -1.4, 1.6, -1.6]; // a drive with a trunk, post or wall in its way moves this far
const WALK_ASIDE = .8; // a front walk that was seen, only this far
const VERGE = 4; // a drive's mouth is carried this far to its road
const UNDER = .12; // a lot may reach this far under a road's edge before it is cut along it
const JOINED = 1.2; // and is joined to it when no further than this from its edge

/** The edges of a long outline, sorted into bands across it: a point then meets a handful of them, not hundreds. */
const BAND = 3, banded = new WeakMap();
function bandsOf(ring) {
  let low = Infinity, high = -Infinity;
  for (const [, z] of ring) { if (z < low) low = z; if (z > high) high = z; }
  const bands = Array.from({ length: Math.floor((high - low) / BAND) + 1 }, () => []);
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i], [c, d] = ring[j];
    if (b === d) continue;
    for (let k = Math.floor((Math.min(b, d) - low) / BAND); k <= Math.floor((Math.max(b, d) - low) / BAND); k++) bands[k].push(a, b, c, d);
  }
  return { low, bands };
}
/** `inside`, for outlines that are asked many times. */
export function within(x, z, ring) {
  if (ring.length < 14) return inside(x, z, ring);
  let own = banded.get(ring);
  if (!own) banded.set(ring, own = bandsOf(ring));
  const edges = own.bands[Math.floor((z - own.low) / BAND)];
  let odd = false;
  if (edges) for (let i = 0; i < edges.length; i += 4) {
    const b = edges[i + 1], d = edges[i + 3];
    if ((b > z) !== (d > z) && x < (edges[i + 2] - edges[i]) * (z - b) / (d - b) + edges[i]) odd = !odd;
  }
  return odd;
}
const holds = (box, x, z) => x >= box[0] && x <= box[2] && z >= box[1] && z <= box[3];
const onPiece = (x, z, piece) => (!piece.box || holds(piece.box, x, z)) && within(x, z, piece.poly) && !piece.holes?.some(ring => within(x, z, ring));
const area = ring => ring.reduce((sum, [x, z], i) => { const [u, v] = ring[(i + 1) % ring.length]; return sum + x * v - u * z; }, 0) / 2;
const square = (x, z, r) => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]];
function boxOf(points, pad = 0) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (let i = 0; i < points.length; i++) { const x = points[i][0], z = points[i][1]; if (x < a) a = x; if (z < b) b = z; if (x > c) c = x; if (z > d) d = z; }
  return [a - pad, b - pad, c + pad, d + pad];
}

/** Both edges of a strip of given widths along a path, as one ring. */
export function stripPolygon(path, widths) {
  const left = [], right = [];
  path.forEach(([x, z], i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, h = widths[i] / 2;
    const nx = (a[1] - b[1]) / l * h, nz = (b[0] - a[0]) / l * h;
    left.push([x + nx, z + nz]);
    right.push([x - nx, z - nz]);
  });
  return [...left, ...right.reverse()];
}

/** Points along a ring, each edge walked in steps, moved `inset` metres to the inside. */
export function rim(ring, step, inset = 0) {
  const out = [], turn = Math.sign(area(ring)) || 1;
  ring.forEach(([x, z], i) => {
    const [u, v] = ring[(i + 1) % ring.length], l = Math.hypot(u - x, v - z);
    if (l < 1e-6) return;
    const dx = (u - x) / l, dz = (v - z) / l, n = Math.max(1, Math.ceil(l / step));
    for (let k = 0; k < n; k++) { const s = (k + .5) * l / n; out.push([x + dx * s - dz * turn * inset, z + dz * s + dx * turn * inset]); }
  });
  return out;
}

/** The ring moved out by `d`, corner by corner: enough for the few centimetres that keep two finishes from touching. */
function grow(ring, d) {
  const turn = Math.sign(area(ring)) || 1;
  return ring.map(([x, z], i) => {
    const [a, b] = ring[(i + ring.length - 1) % ring.length], [u, v] = ring[(i + 1) % ring.length];
    const l = Math.hypot(u - a, v - b) || 1;
    return [x + (v - b) / l * turn * d, z - (u - a) / l * turn * d];
  });
}

/** The pieces and strips whose box holds a point or meets a box. */
function index(items) {
  const cells = new Map(), met = new Int32Array(items.length); // the last question each came up in
  let asked = 0;
  items.forEach((item, n) => {
    const [a, b, c, d] = item.box;
    for (let i = Math.floor(a / CELL); i <= Math.floor(c / CELL); i++) for (let j = Math.floor(b / CELL); j <= Math.floor(d / CELL); j++) {
      const key = i * 100003 + j, cell = cells.get(key);
      if (cell) cell.push(n); else cells.set(key, [n]);
    }
  });
  return {
    at(x, z, use) {
      const cell = cells.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL));
      if (cell) for (let k = 0; k < cell.length; k++) { const item = items[cell[k]]; if (holds(item.box, x, z)) use(item); }
    },
    meeting([a, b, c, d]) {
      const found = [];
      asked++;
      for (let i = Math.floor(a / CELL); i <= Math.floor(c / CELL); i++) for (let j = Math.floor(b / CELL); j <= Math.floor(d / CELL); j++) {
        const cell = cells.get(i * 100003 + j);
        if (cell) for (let k = 0; k < cell.length; k++) {
          const n = cell[k];
          if (met[n] === asked) continue;
          met[n] = asked;
          const { box } = items[n];
          if (box[0] <= c && box[2] >= a && box[1] <= d && box[3] >= b) found.push(items[n]);
        }
      }
      return found;
    },
  };
}

/** Where a traced corner lies on hand-laid paving, it moves to that paving's edge. */
function slideOff(ring, laid) {
  return ring.map(([x, z]) => {
    if (!inside(x, z, laid)) return [x, z];
    let best = null, near = Infinity;
    laid.forEach(([a, b], i) => {
      const [c, d] = laid[(i + 1) % laid.length], u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)));
      const p = [a + u * t, b + v * t], far = Math.hypot(x - p[0], z - p[1]);
      if (far < near) { near = far; best = p; }
    });
    const l = near || 1; // a little beyond the edge
    return near > 1e-6 ? [best[0] + (best[0] - x) / l * .05, best[1] + (best[1] - z) / l * .05] : [x, z];
  });
}

/** Whether a ring reaches more than UNDER into the ribbon of one straight stretch of road. */
function reachesInto(ring, [ax, az], [bx, bz], half) {
  const l = Math.hypot(bx - ax, bz - az), deep = half - UNDER;
  if (l < 1e-6) return false;
  const dx = (bx - ax) / l, dz = (bz - az) / l;
  let [px, pz] = ring.at(-1), t = (px - ax) * dx + (pz - az) * dz, d = (pz - az) * dx - (px - ax) * dz;
  for ([px, pz] of ring) {
    const u = t, e = d;
    t = (px - ax) * dx + (pz - az) * dz; d = (pz - az) * dx - (px - ax) * dz;
    if (t < 0 && u < 0 || t > l && u > l || d > deep && e > deep || d < -deep && e < -deep) continue;
    // The part of this side of the ring that lies beside the stretch.
    const at = s => e + (d - e) * (t === u ? 0 : Math.min(1, Math.max(0, (s - u) / (t - u)))), a = t === u ? e : at(Math.max(0, Math.min(l, u))), b = t === u ? d : at(Math.max(0, Math.min(l, t)));
    if (a * b <= 0 || Math.min(Math.abs(a), Math.abs(b)) < deep) return true;
  }
  return false;
}
/** The roads' ribbons, as wide as they are drawn, wherever a piece reaches under them: the tracing went by a coarser map. */
function* ribbons(piece) {
  for (const [road, reach] of piece.roads) {
    const pts = road.pts.slice(Math.max(0, reach[0] - 1), reach[1] + 3).filter(([x, z], i, all) => !i || Math.hypot(x - all[i - 1][0], z - all[i - 1][1]) > .01);
    if (pts.length < 2) continue;
    const ways = pts.slice(1).map(([x, z], i) => { const u = x - pts[i][0], v = z - pts[i][1], l = Math.hypot(u, v); return [u / l, v / l]; }), left = [], right = [];
    pts.forEach(([x, z], i) => {
      // Both sides keep their full distance from the stretch before a bend and the one after it.
      const [a, b] = ways[Math.max(0, i - 1)], [c, d] = ways[Math.min(ways.length - 1, i)], h = road.width / 2 / Math.max(.5, 1 + a * c + b * d), nx = -(b + d) * h, nz = (a + c) * h;
      left.push([x + nx, z + nz]); right.push([x - nx, z - nz]);
    });
    yield [...left, ...right.reverse()];
  }
}

/** Where the line at `z` crosses a ring: a point of that line is inside when an odd number of these lie beyond it (`within`). */
function crossings(ring, z, out) {
  out.length = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j], az = a[1], bz = b[1];
    if ((az > z) !== (bz > z)) out.push((b[0] - a[0]) * (z - az) / (bz - az) + a[0]);
  }
  return out;
}
const odd = (cross, x) => { let hit = false; for (let i = 0; i < cross.length; i++) if (x < cross[i]) hit = !hit; return hit; };

/** Whether less than a quarter of a piece is left: looked at in a grid of at least 12 x 12 points across its box. */
function hardlyAny(piece, poly, cuts) {
  const [a, b, c, d] = piece.box, step = Math.max(.4, Math.sqrt((c - a) * (d - b)) / 12), xs = [], zs = [];
  for (let x = a + step / 2; x < c; x += step) xs.push(x);
  for (let z = b + step / 2; z < d; z += step) zs.push(z);
  const rings = [piece.row.poly, poly, ...(piece.row.holes ?? []), ...cuts], solid = rings.length - cuts.length, boxes = cuts.map(ring => boxOf(ring));
  const lines = rings.map(() => []), state = new Uint8Array(xs.length); // 1 on the piece, 2 and still there
  let all = 0, left = 0;
  for (let row = 0; row < zs.length; row++) {
    // Enough is left already, even if all that is still to come were piece and taken.
    if (left >= (all + (zs.length - row) * xs.length) * .25) return false;
    const z = zs[row], outer = crossings(rings[0], z, lines[0]), now = crossings(poly, z, lines[1]);
    if (!outer.length) continue;
    for (let i = 0; i < xs.length; i++) state[i] = odd(outer, xs[i]) ? 1 + odd(now, xs[i]) : 0;
    for (let r = 2; r < solid; r++) { const cross = crossings(rings[r], z, lines[r]); if (cross.length) for (let i = 0; i < xs.length; i++) if (state[i] && odd(cross, xs[i])) state[i] = 0; }
    for (let r = solid; r < rings.length; r++) {
      const box = boxes[r - solid];
      if (z < box[1] || z > box[3]) continue;
      const cross = crossings(rings[r], z, lines[r]);
      if (cross.length) for (let i = 0; i < xs.length; i++) if (state[i] === 2 && xs[i] >= box[0] && xs[i] <= box[2] && odd(cross, xs[i])) state[i] = 1;
    }
    for (let i = 0; i < xs.length; i++) { if (state[i]) all++; if (state[i] === 2) left++; }
  }
  return left < all * .25;
}

/** A lot, lane or sidewalk without the ground that is taken; null when hardly any of it is left. */
function cutBack(piece) {
  const { trunks, posts, walls, laid, roads } = piece;
  if (!trunks.length && !posts.length && !walls.length && !laid.length && !roads.size) return piece.row;
  const row = { ...piece.row };
  for (const ring of laid) row.poly = slideOff(row.poly, ring);
  const cuts = [...walls.map(wall => wall.ring), ...laid, ...ribbons(piece), ...trunks.map(p => square(...p, TRUNK_ROOM)), ...posts.map(p => square(...p, POST_ROOM))];
  row.holes = (row.holes ?? []).concat(cuts); // these may cross the rim and each other
  return (walls.length || laid.length || roads.size) && hardlyAny(piece, row.poly, cuts) ? null : row;
}

function* along(path, widths, step) {
  for (let i = 0; i + 1 < path.length; i++) {
    const [x, z] = path[i], [u, v] = path[i + 1], l = Math.hypot(u - x, v - z) || 1e-6, n = Math.max(1, Math.ceil(l / step));
    for (let k = 0; k <= n; k++) { const t = k / n; yield { x: x + (u - x) * t, z: z + (v - z) * t, nx: (z - v) / l, nz: (u - x) / l, w: widths[i] + (widths[i + 1] - widths[i]) * t }; }
  }
}

/** A line moved sideways, each point square to the line there. */
function beside(path, by) {
  return path.map(([x, z], i) => {
    const [a, b] = path[Math.max(0, i - 1)], [u, v] = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(u - a, v - b) || 1;
    return [x + (b - v) / l * by, z + (u - a) / l * by];
  });
}

const long = path => path.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - path[i][0], z - path[i][1]), 0);

/** A traced drive or front walk where it was seen or, for a seen drive that something blocks there, just beside; or null. */
function clearStrip(strip, world, joined) {
  const found = clearAt(strip, strip.spec.path, world, joined);
  // A drive ends at its house, but not at a garden wall that reaches into it: it passes beside that.
  const least = long(strip.spec.path) - 1.5, short = found && strip.walls.some(wall => wall.yard) && long(found.path) < least;
  if ((found && !short) || strip.spec.likely) return found;
  for (const by of ASIDE) if (strip.use === 'drive' || Math.abs(by) <= WALK_ASIDE) { const moved = clearAt(strip, beside(strip.spec.path, by), world, joined); if (moved && (!short || long(moved.path) >= least)) return moved; }
  return found;
}

/** The strip along `path`, short of walls, clear of trunks and posts and joined to its road; or null. */
function clearAt(strip, path, world, joined) {
  const { trunks, posts, walls, laid } = strip, least = LEAST[strip.use];
  let { widths } = strip.spec;
  if (laid.length) {
    let on = 0, all = 0;
    for (const p of along(path, widths, 1)) { all++; if (laid.some(ring => inside(p.x, p.z, ring))) on++; }
    if (on > all / 2) return null; // somebody laid it by hand already
  }
  // The approach across the verge needs the same clearance as the rest of the drive.
  if (strip.use === 'drive') path = reachRoad(path, world);
  const walled = () => {
    if (walls.some(w => w.fence)) {
      const outline = stripPolygon(path, widths);
      if (walls.some(w => w.fence?.some(([x, z]) => inside(x, z, outline)))) return true;
    }
    for (const p of along(path, widths, .5)) for (const f of [-.5, -.25, 0, .25, .5]) { const x = p.x + p.nx * p.w * f, z = p.z + p.nz * p.w * f; if (walls.some(wall => holds(wall.box, x, z) && inside(x, z, wall.ring))) return true; }
    return false;
  };
  for (let i = 0; walls.length && walled(); i++) {
    if (i > 40) return null;
    if (i % 4 === 3 && Math.min(...widths) > least) { widths = widths.map(w => Math.max(least, w * .92)); continue; }
    const [a, b] = path.slice(-2), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > .8) path = [...path.slice(0, -1), [b[0] - (b[0] - a[0]) * .3 / l, b[1] - (b[1] - a[1]) * .3 / l]];
    else if (path.length > 2) { path = path.slice(0, -1); widths = widths.slice(0, -1); } else return null;
  }
  const past = ([x, z], [a, b], [u, v]) => ((x - a) * (a - u) + (z - b) * (b - v)) / (Math.hypot(a - u, b - v) || 1); // how far beyond an end
  const near = [...trunks, ...posts].filter(p => past(p, path[0], path[1]) < STRIP_ROOM + .2 && past(p, path.at(-1), path.at(-2)) < STRIP_ROOM + .2);
  if (near.length) {
    let most = Infinity;
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1], dx = path[i][0] - a, dz = path[i][1] - b;
      for (const [x, z] of near) {
        const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1)));
        most = Math.min(most, 2 * (Math.hypot(x - a - t * dx, z - b - t * dz) - STRIP_ROOM));
      }
    }
    if (most < least) return null;
    widths = widths.map(w => Math.min(w, most));
  }
  if (strip.use === 'drive') {
    if (!joined(path)) return null; // a drive from nowhere: the real way in is a lane the road map does not have
  }
  return { ...strip.spec, path, widths };
}

/** Metres from the mouth of a drive to the road, straight on or `bend` radians to the side; null when a building or nothing but verge is there. */
export function roadAhead([[x, z], [a, b]], world, verge = VERGE, bend = 0) {
  const at = Math.atan2(z - b, x - a) + bend, u = Math.cos(at), v = Math.sin(at);
  for (let r = .5; r <= verge + .5; r += .1) {
    if (world.buildingAt(x + u * r, z + v * r)) return null;
    if (world.surfaceAt(x + u * r, z + v * r) === SURFACE.ROAD) return { r, point: [x + u * (r - .45), z + v * (r - .45)] };
  }
  return null;
}

/** The drive with its first point on the road's edge, when there is a road within VERGE metres of its mouth. */
function reachRoad(path, world) {
  const road = roadAhead(path, world);
  return road?.r > .5 ? [road.point, ...path.slice(1)] : path;
}

/**
 * Clears `rows` (paving with an outline) and `strips` ({ use: 'drive' | 'walk', spec, poly }) of everything that was
 * there first. Returns the rows that are left and one spec, or null, for each strip.
 */
export function clearPaving(world, rows, strips, mine) {
  const course = world.course;
  const taken = () => ({ trunks: [], posts: [], walls: [], laid: [] });
  const pieces = rows.map(row => ({ row, poly: row.poly, holes: row.holes, box: boxOf(row.poly, .5), roads: new Map(), ...taken() }));
  const specs = strips.map(s => {
    // Include every permitted lateral move and the full possible extension to the road.
    const room = STRIP_ROOM + .2 + (s.use === 'drive' ? 1.6 + VERGE + .05 : WALK_ASIDE);
    return { ...s, box: boxOf(s.poly, room), ...taken() };
  });
  const all = index([...pieces, ...specs]);
  const covers = (item, x, z, room) => item.spec || onPiece(x, z, item)
    || onPiece(x + room, z, item) || onPiece(x - room, z, item) || onPiece(x, z + room, item) || onPiece(x, z - room, item);
  const { trees } = world;
  for (let i = 0; i < trees.length; i += 5) {
    const x = trees[i], z = trees[i + 1];
    all.at(x, z, item => { if (item.spec || onPiece(x, z, item)) item.trunks.push([x, z]); });
  }
  const post = (x, z) => all.at(x, z, item => { if (covers(item, x, z, .4)) item.posts.push([x, z]); });
  for (const p of course.surveyedStreetProps ?? []) if (POSTS.has(p.type) && Number.isFinite(p.x) && Number.isFinite(p.z)) post(p.x, p.z);
  for (const road of course.roads ?? []) for (const [x, z] of road.utilityPoles ?? []) post(x, z);

  const laid = (ring, use) => {
    const found = all.meeting(boxOf(ring)).filter(use);
    if (!found.length) return;
    let edge; // walked only for a lot
    const grown = grow(ring, .06);
    for (const item of found) if (item.spec || (edge ??= rim(ring, 1)).some(([x, z]) => onPiece(x, z, item)) || ring.some(([x, z]) => onPiece(x, z, item)) || item.poly.some(([x, z]) => within(x, z, ring))) item.laid.push(grown);
  };
  for (const row of course.features?.surveyedPavement ?? []) if (PAVED.has(row.material) && row.poly?.length >= 3) laid(row.poly, () => true);
  // Kerb-side bays and the shoulders of a street are drawn with it (kerb-parking.js, road-survey.js). A drive may cross them.
  for (const { pts, width, halves } of [...course.parkingBays ?? [], ...course.sidePaving ?? []]) if (pts?.length > 1) laid(stripPolygon(pts, pts.map((_, i) => halves ? 2 * halves[i] : width)), item => item.row);
  for (const b of course.buildings) {
    if (!(b.poly?.length >= 3)) continue;
    for (const [, spec] of buildingPavements(b)) if (spec.source !== mine && spec.path?.length > 1) laid(stripPolygon(spec.path, spec.path.map((_, i) => spec.widths?.[i] ?? spec.width ?? 1.2)), item => item.row?.driveable);
    if (b.kind === 'carport' || b.kind === 'pavilion') continue; // open: paving runs under the roof
    const wall = { ring: b.poly, box: boxOf(b.poly) }, found = all.meeting(wall.box);
    // Along the wall, and at the piece's own corners: a small piece may lie wholly within, where no wall meets it.
    let walls, deep;
    for (const item of found) if (item.spec || (walls ??= rim(b.poly, 1.2, .35)).some(([x, z]) => onPiece(x, z, item))
      || item.poly.some(([x, z]) => holds(wall.box, x, z) && inside(x, z, deep ??= grow(b.poly, -.35)))) item.walls.push(wall);
  }
  // Garden and retaining walls, and the fences a photo shows, stand where they are: paving ends at them. A fence round a paved
  // yard (`lot`) stands on its paving. The ground also stays open under the small things of front yards: shrubs, transformers, tanks, bins,
  // and under the garden beds of the photos.
  const beds = b => (b.fit?.gardenBeds ?? []).filter(bed => bed.photo).map(bed => ({ kind: 'site-wall', poly: bed.poly }));
  for (const b of course.buildings) for (const f of [...b.fit?.features ?? [], ...beds(b)]) {
    const ring = f.lot ? null : f.kind === 'site-wall' ? f.poly : /^yard-(shrub|ac)$/.test(f.kind) && f.c?.length === 2 ? square(...f.c, Math.max(.4, (f.width ?? .8) / 2)) : !f.photo ? null : f.path?.length === 2 && /fence/.test(f.kind) ? stripPolygon(f.path, [.2, .2])
      : isStreetYard(f) ? streetYardSolid(f) : /^yard-(bin|playset)$/.test(f.kind) && f.c?.length === 2 ? square(...f.c, .4) : null;
    if (!(ring?.length >= 3)) continue;
    let line;
    for (const item of all.meeting(boxOf(ring, .3))) {
      const own = grow(ring, item.spec ? .3 : .06); // a strip is felt for every half metre
      const fence = f.path?.length === 2 && /fence/.test(f.kind) ? f.path : null;
      if (item.spec || (line ??= [...ring, ...rim(ring, .5), ...(fence ?? [])]).some(([x, z]) => onPiece(x, z, item))) item.walls.push({ ring: own, box: boxOf(own), yard: true, fence });
    }
  }
  for (const road of course.roads ?? []) {
    if (NOT_STREETS.has(road.kind) || !(road.pts?.length > 1)) continue;
    for (let i = 0; i + 1 < road.pts.length; i++) for (const { poly, roads } of all.meeting(boxOf([road.pts[i], road.pts[i + 1]], road.width / 2))) {
      if (!roads || !reachesInto(poly, road.pts[i], road.pts[i + 1], road.width / 2)) continue;
      const reach = roads.get(road);
      if (reach) reach[1] = i; else roads.set(road, [i, i]);
    }
  }
  const edge = streetEdge(course.roads ?? []);
  const joined = ([[x, z], [a, b]]) => {
    if (edge([x, z]) <= JOINED) return true;
    const l = Math.hypot(x - a, z - b) || 1, u = x + (x - a) / l * .5, v = z + (z - b) / l * .5;
    let met = false;
    all.at(u, v, item => { if (item.row && onPiece(u, v, item)) met = true; });
    return met;
  };
  // A drive or walk traced on a street the ground map had elsewhere: left out when most of it lies there, else it starts at the edge.
  const offStreet = strip => {
    let { path } = strip.spec;
    if (!path.some(p => edge(p) < -.6)) return strip;
    let under = 0, all = 0;
    for (const { x, z } of along(path, strip.spec.widths, 1)) { all++; if (edge([x, z]) < -.6) under++; }
    if (under > all / 2) return null;
    const [[a, b], [c, d]] = path, l = Math.hypot(c - a, d - b);
    let t = 0;
    while (t < l && edge([a + (c - a) * t / l, b + (d - b) * t / l]) < -.2) t += .2;
    return t && t < l - .5 ? { ...strip, spec: { ...strip.spec, path: [[a + (c - a) * t / l, b + (d - b) * t / l], ...path.slice(1)] } } : strip;
  };
  return { rows: pieces.map(cutBack).filter(Boolean), specs: specs.map(offStreet).map(s => s && clearStrip(s, world, joined)) };
}
