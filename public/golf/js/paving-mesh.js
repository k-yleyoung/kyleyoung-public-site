// The surface of broad paving: lots, lanes and sidewalks. It lies on squares of the lawn's own one-metre grid, 16 m wide
// where the ground is flat and halved where it bends, so it follows the lawn as drawn to a few centimetres however the
// outline runs. Only the squares on the rim are cut to the outline, and an edge that stands high is closed down into the ground.
import * as THREE from 'three';
import { inside } from './kerb-parking.js';
import { finish } from './stream-work.js';

const WIDEST = 16;
const BEND = 0.03; // the lawn may leave a square by this much before the square is halved
const FLAT = 0.06; // and its corners may be twisted by this much before the rim is cut to each half on its own (a quarter shows)
const CLIFF = 1.2; // metres of fall in one: no paving lies on it, it is the side of a bridge deck
const OPEN = 0.065; // an edge no higher than this over the lawn needs no side
const EDGE = 0.03; // the side of a higher one ends this far under the lawn
const SCRAP = 2e-3; // m²: nothing below this is worth drawing

const area = ring => { let s = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1]; return s / 2; };
const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);

/** The part of a ring where a·x + b·z <= c. A concave ring may come out with edges that run back along the line. */
function half(ring, [a, b, c]) {
  const out = [];
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const p = ring[j], q = ring[i], u = a * p[0] + b * p[1] - c, v = a * q[0] + b * q[1] - c;
    if ((u > 0) !== (v > 0)) { const t = u / (u - v); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    if (v <= 0) out.push(q);
  }
  return out;
}
/** Without doubled points, points on a straight line and spikes. */
function clean(ring) {
  for (let i = 0; i < ring.length && ring.length > 2;) {
    const a = ring[(i + ring.length - 1) % ring.length], b = ring[i], c = ring[(i + 1) % ring.length];
    if (Math.abs(b[0] - c[0]) + Math.abs(b[1] - c[1]) < 1e-5 || Math.abs(turn(a, b, c)) < 1e-7) { ring = ring.toSpliced(i, 1); i = Math.max(0, i - 2); } else i++;
  }
  return ring;
}
function clip(ring, shape) {
  for (const line of shape) if ((ring = half(ring, line)).length < 3) return null;
  ring = clean(ring);
  return ring.length > 2 && Math.abs(area(ring)) > SCRAP ? ring : null;
}
/** What is left of a convex ring outside another, in convex pieces. */
function outside(ring, part) {
  const pieces = [], way = area(part) > 0 ? 1 : -1;
  for (let i = 0; i < part.length; i++) {
    const [px, pz] = part[i], [qx, qz] = part[(i + 1) % part.length], a = (qz - pz) * way, b = (px - qx) * way, c = a * px + b * pz;
    const piece = half(ring, [-a, -b, -c]);
    if (piece.length > 2) pieces.push(piece);
    if ((ring = half(ring, [a, b, c])).length < 3) break;
  }
  return pieces;
}
const convex = ring => { let left = false, right = false; ring.forEach((b, i) => { const t = turn(ring[(i + ring.length - 1) % ring.length], b, ring[(i + 1) % ring.length]); if (t > 0) left = true; else if (t < 0) right = true; }); return !(left && right); };
function triangles(ring, holes = []) {
  const all = [ring, ...holes].flat(), vectors = r => r.map(p => new THREE.Vector2(...p));
  return THREE.ShapeUtils.triangulateShape(vectors(ring), holes.map(vectors)).map(f => f.map(i => all[i]));
}

const span = new Float64Array(2); // where the segment last asked about enters and leaves the square, from 0 to 1
function within(p, d, lo, size) {
  if (d === 0) return p >= lo && p <= lo + size;
  const u = (lo - p) / d, v = (lo + size - p) / d;
  span[0] = Math.max(span[0], Math.min(u, v)); span[1] = Math.min(span[1], Math.max(u, v));
  return span[0] < span[1];
}
/** Whether a segment runs through a square. */
function crosses(a, b, x, z, size) {
  span[0] = 0; span[1] = 1;
  return within(a[0], b[0] - a[0], x, size) && within(a[1], b[1] - a[1], z, size);
}
/** The part of a segment inside a square that it crosses. */
function segmentIn(a, b, x, z, size) {
  crosses(a, b, x, z, size);
  const [ax, az] = a, dx = b[0] - ax, dz = b[1] - az, [s, t] = span;
  return [[ax + dx * s, az + dz * s], [ax + dx * t, az + dz * t]];
}
const boxOf = ring => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, z] of ring) { a = Math.min(a, x); b = Math.min(b, z); c = Math.max(c, x); d = Math.max(d, z); } return [a, b, c, d]; };
const meet = (p, q) => p[0] < q[2] && p[2] > q[0] && p[1] < q[3] && p[3] > q[1];

/**
 * Draws `poly` without its `openings` (rings that may cross the outline and each other), `lift` metres above the lawn:
 * face(points, uvs, edge) for each convex piece of the surface and, with `edge` true, of its closed edge.
 */
export function broadPaving(face, world, poly, openings, lift) { finish(broadPavingSteps(face, world, poly, openings, lift)); }

const WORK = 800; // under a millisecond: heights read and edges looked at between two pauses

/** The same for a street that streams in, in slices: a big lot takes 50 ms. */
export function* broadPavingSteps(face, world, poly, openings, lift) {
  poly = clean(poly);
  if (poly.length < 3) return;
  const heights = new Map(), pinned = new Map(), key = (i, j) => i * 100003 + j;
  let work = 0;
  const ground = (i, j) => { const k = key(i, j); let y = heights.get(k); if (y === undefined) { work++; heights.set(k, y = world.heightAt(i, j)); } return y; };
  const corner = (i, j) => pinned.get(key(i, j)) ?? ground(i, j);
  const rims = [poly, ...openings.map(clean).filter(r => r.length > 2)], boxes = rims.map(boxOf);
  const corners = rims.reduce((sum, ring) => sum + ring.length, 0);
  const paved = (x, z) => { // in the outline and in no opening
    work += corners / 8;
    for (let r = 0; r < rims.length; r++) {
      const box = boxes[r];
      if ((x >= box[0] && x <= box[2] && z >= box[1] && z <= box[3] && inside(x, z, rims[r])) !== (r === 0)) return false;
    }
    return true;
  };
  // Each opening as convex parts, made when first needed.
  const parts = [], partsOf = r => parts[r] ??= (convex(rims[r]) ? [rims[r]] : triangles(rims[r])).map(ring => ({ ring, box: boxOf(ring) }));

  // The one-metre squares any paving touches: those the rim runs through, and those inside it.
  const edges = rims.flatMap((ring, r) => ring.map((p, i) => [p, ring[(i + 1) % ring.length], r]));
  const touched = new Map();
  for (const [[ax, az], [bx, bz]] of edges) {
    const e = 1e-6, dx = bx - ax, x1 = Math.floor(Math.max(ax, bx) + e);
    for (let i = Math.floor(Math.min(ax, bx) - e); i <= x1; i++) {
      const at = x => dx ? az + (bz - az) * Math.min(1, Math.max(0, (x - ax) / dx)) : null, u = at(i) ?? az, v = at(i + 1) ?? bz;
      for (let j = Math.floor(Math.min(u, v) - e), z1 = Math.floor(Math.max(u, v) + e); j <= z1; j++) touched.set(key(i, j), true);
    }
    if ((work += 4) > WORK) { work = 0; yield; }
  }
  const touches = (i, j) => { const k = key(i, j); let t = touched.get(k); if (t === undefined) touched.set(k, t = paved(i + .5, j + .5)); return t; };

  const squares = [];
  const bends = (x, z, size, rim) => {
    const a = ground(x, z), b = ground(x + size, z), c = ground(x, z + size), d = ground(x + size, z + size);
    for (let j = 0; j <= size; j++) for (let i = 0; i <= size; i++) {
      const u = i / size, v = j / size, y = u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
      if (Math.abs(ground(x + i, z + j) - y) <= BEND) continue;
      const X = x + i, Z = z + j; // ground no paving touches may do as it likes
      if (!rim || touches(X, Z) || touches(X - 1, Z) || touches(X, Z - 1) || touches(X - 1, Z - 1)) return true;
    }
    return false;
  };
  function* divide(x, z, size, edges) {
    if ((work += edges.length / 4) > WORK) { work = 0; yield; }
    const near = edges.filter(e => crosses(e[0], e[1], x, z, size));
    if (!near.length && !paved(x + size / 2, z + size / 2)) return;
    if (size === 1 || !bends(x, z, size, near.length > 0)) { squares.push({ x, z, size, near }); return; }
    const h = size / 2;
    yield* divide(x, z, h, near); yield* divide(x + h, z, h, near); yield* divide(x, z + h, h, near); yield* divide(x + h, z + h, h, near);
  }
  const [x0, z0, x1, z1] = boxes[0], start = v => Math.floor(v / WIDEST) * WIDEST;
  for (let x = start(x0); x < x1; x += WIDEST) for (let z = start(z0); z < z1; z += WIDEST) yield* divide(x, z, WIDEST, edges);

  // Where a small square meets the side of a wide one, its corner lies on that side.
  squares.sort((p, q) => q.size - p.size);
  for (const { x, z, size } of squares) {
    if ((work += 4) > WORK) { work = 0; yield; }
    for (const [i, j, di, dj] of [[x, z, 1, 0], [x, z + size, 1, 0], [x, z, 0, 1], [x + size, z, 0, 1]]) {
      const a = corner(i, j), b = corner(i + di * size, j + dj * size);
      for (let k = 1; k < size; k++) { const at = key(i + di * k, j + dj * k); if (!pinned.has(at)) pinned.set(at, a + (b - a) * k / size); }
    }
  }

  let whole; // the outline's own triangles, for the rare square whose piece of it does not triangulate
  for (const { x, z, size, near } of squares) {
    if ((work += near.length ? 20 + corners / 2 : 4) > WORK) { work = 0; yield; }
    const a = corner(x, z), b = corner(x + size, z), c = corner(x, z + size), d = corner(x + size, z + size);
    if (size === 1 && Math.max(a, b, c, d) - Math.min(a, b, c, d) > CLIFF) continue;
    const level = ([px, pz]) => { const u = (px - x) / size, v = (pz - z) / size; return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v); };
    const top = p => [p[0], level(p) + lift, p[1]];
    const draw = ring => { if (area(ring) > 0) ring = ring.toReversed(); face(ring.map(top), ring, false); };
    const square = [[x + size, z], [x, z], [x, z + size], [x + size, z + size]];
    if (!near.length) { draw(square); continue; }
    const busy = new Set(near.map(e => e[2])), box = [x, z, x + size, z + size];
    if (rims.some((ring, r) => !busy.has(r) && inside(x + size / 2, z + size / 2, ring) === r > 0)) continue; // all in an opening, or an opening beyond the rim
    const sides = [[1, 0, x + size], [-1, 0, -x], [0, 1, z + size], [0, -1, -z]], slope = x + z + size;
    const shapes = Math.abs(a + d - b - c) < FLAT ? [sides] : [[...sides, [1, 1, slope]], [...sides, [-1, -1, -slope]]];
    for (const shape of shapes) {
      const piece = busy.has(0) ? clip(poly, shape) : clip(square, shape);
      if (!piece) continue;
      let left = [piece];
      if (!convex(piece)) {
        left = triangles(piece);
        const full = Math.abs(area(piece));
        if (Math.abs(left.reduce((sum, t) => sum + Math.abs(area(t)), 0) - full) > .01 + full * .005)
          left = (whole ??= triangles(poly)).map(t => clip(t, shape)).filter(Boolean);
      }
      for (const r of busy) if (r) for (const part of partsOf(r)) if (meet(part.box, box)) left = left.flatMap(p => meet(boxOf(p), part.box) ? outside(p, part.ring) : [p]);
      for (const p of left) { const ring = clean(p); if (ring.length > 2 && Math.abs(area(ring)) > SCRAP) draw(ring); }
    }
    for (const [p, q] of near) {
      const [s, t] = segmentIn(p, q, x, z, size), mx = (s[0] + t[0]) / 2, mz = (s[1] + t[1]) / 2, l = Math.hypot(t[0] - s[0], t[1] - s[1]);
      if (l < .02) continue;
      const nx = (t[1] - s[1]) / l, nz = (s[0] - t[0]) / l, one = paved(mx + nx * .03, mz + nz * .03);
      if (one === paved(mx - nx * .03, mz - nz * .03)) continue; // cut away on both sides, or on neither
      const out = one ? -1 : 1, ix = mx - nx * out * 1e-4, iz = mz - nz * out * 1e-4;
      if (ix < x || iz < z || ix > x + size || iz > z + size) continue; // the square beside this one has it
      if (world.buildingAt?.(mx + nx * out * .2, mz + nz * out * .2)) continue; // against a wall
      const drop = v => level(v) + lift - world.heightAt(v[0] + nx * out * .02, v[1] + nz * out * .02);
      if (Math.max(drop(s), drop([mx, mz]), drop(t)) < OPEN) continue;
      const [from, to] = out > 0 ? [s, t] : [t, s], low = v => [v[0], level(v) + lift - Math.max(drop(v), 0) - EDGE, v[1]];
      face([top(from), top(to), low(to), low(from)], [from, to, to, from], true);
    }
  }
}
