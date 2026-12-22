// Footprint geometry for building damage: wall frames, breach notches cut into a building's collision
// outline, and the painted BUILDING cells under a breach. Pure: no DOM, no three.js, no clock.
// The destruction state (destruct-state.js) is the only caller that mutates a world with these.
import { SURFACE } from './config.js';
import { setSurfaceCode, surfaceCode } from './surface-tiles.js';

export function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function signedArea(poly) {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  return a / 2;
}

/**
 * One frame per outline edge: a = start, b = end, dir = unit along, inward = unit normal into the footprint,
 * length in metres. Works for either winding.
 */
export function edgeFrames(poly) {
  const turn = signedArea(poly) >= 0 ? 1 : -1;
  return poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const length = Math.hypot(dx, dz);
    const ux = length > 1e-9 ? dx / length : 1, uz = length > 1e-9 ? dz / length : 0;
    // For a positive (x-right, z-down) area, the interior lies to the left of travel: (-uz, ux) mirrored by winding.
    return { index: i, a: [a[0], a[1]], b: [b[0], b[1]], dir: [ux, uz], inward: [-uz * turn, ux * turn], length };
  });
}

/** Where a point sits against an edge frame: metres along it and metres inside the wall line. */
export function onEdge(frame, x, z) {
  const dx = x - frame.a[0], dz = z - frame.a[1];
  return { along: dx * frame.dir[0] + dz * frame.dir[1], depth: dx * frame.inward[0] + dz * frame.inward[1] };
}

export function edgePoint(frame, along, depth = 0) {
  return [frame.a[0] + frame.dir[0] * along + frame.inward[0] * depth, frame.a[1] + frame.dir[1] * along + frame.inward[1] * depth];
}

/** The outline edge nearest a point, with the point's place on it. */
export function nearestEdge(frames, x, z) {
  let best = null;
  for (const f of frames) {
    if (f.length < 1e-6) continue;
    const { along, depth } = onEdge(f, x, z);
    const t = Math.max(0, Math.min(f.length, along));
    const px = f.a[0] + f.dir[0] * t, pz = f.a[1] + f.dir[1] * t;
    const d = Math.hypot(x - px, z - pz);
    if (!best || d < best.distance) best = { frame: f, along: t, depth, distance: d };
  }
  return best;
}

/** Distance from (x, z) along a unit ray to the first outline edge other than `skip`, or Infinity. */
export function rayToOutline(poly, x, z, rx, rz, skip = -1) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    if (i === skip) continue;
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const sx = b[0] - a[0], sz = b[1] - a[1];
    const den = rx * sz - rz * sx;
    if (Math.abs(den) < 1e-12) continue;
    const t = ((a[0] - x) * sz - (a[1] - z) * sx) / den;
    const u = ((a[0] - x) * rz - (a[1] - z) * rx) / den;
    if (t > 1e-6 && u >= -1e-9 && u <= 1 + 1e-9 && t < best) best = t;
  }
  return best;
}

/** How deep a breach between `t0` and `t1` on an edge can reach before meeting another wall (less a margin). */
export function availableDepth(poly, frame, t0, t1, margin = 0.35) {
  let best = Infinity;
  for (const t of [t0 + 0.02, (t0 + t1) / 2, t1 - 0.02]) {
    const [x, z] = edgePoint(frame, t, 0.01);
    best = Math.min(best, rayToOutline(poly, x, z, frame.inward[0], frame.inward[1], frame.index));
  }
  return Number.isFinite(best) ? Math.max(0, best - margin) : 0;
}

function segmentsCross(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d);
  return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
}

/** True when no two non-adjacent edges of the ring cross. */
export function isSimple(poly) {
  const n = poly.length;
  if (n < 3) return false;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsCross(a, b, poly[j], poly[(j + 1) % n])) return false;
    }
  }
  return true;
}

/**
 * Merge cuts on the same edge that touch or overlap: [{edge, t0, t1, depth}] -> same, sorted by edge then t0.
 * Each cut stays inside its edge with a 0.12 m corner post at either end.
 */
export function mergeCuts(frames, cuts) {
  const byEdge = new Map();
  for (const c of cuts) {
    const f = frames[c.edge];
    if (!f || !(c.depth > 0.05)) continue;
    const t0 = Math.max(0.12, Math.min(c.t0, c.t1)), t1 = Math.min(f.length - 0.12, Math.max(c.t0, c.t1));
    if (t1 - t0 < 0.2) continue;
    if (!byEdge.has(c.edge)) byEdge.set(c.edge, []);
    byEdge.get(c.edge).push({ edge: c.edge, t0, t1, depth: c.depth });
  }
  const out = [];
  for (const edge of [...byEdge.keys()].sort((a, b) => a - b)) {
    const list = byEdge.get(edge).sort((a, b) => a.t0 - b.t0);
    let cur = null;
    for (const c of list) {
      if (cur && c.t0 <= cur.t1 + 0.05) { cur.t1 = Math.max(cur.t1, c.t1); cur.depth = Math.max(cur.depth, c.depth); }
      else { if (cur) out.push(cur); cur = { ...c }; }
    }
    if (cur) out.push(cur);
  }
  return out;
}

/**
 * The collision outline with each cut taken out as a rectangular notch running in from the wall line.
 * A notch that would cross another wall is made shallower (halving up to four times), then dropped.
 * @returns {{poly: Array<[number, number]>, cuts: Array<{edge:number, t0:number, t1:number, depth:number}>}}
 */
export function notchedOutline(poly, cuts, frames = edgeFrames(poly)) {
  let merged = mergeCuts(frames, cuts).map(c => ({ ...c, depth: Math.min(c.depth, availableDepth(poly, frames[c.edge], c.t0, c.t1)) }))
    .filter(c => c.depth > 0.05);
  const build = (list) => {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      out.push([poly[i][0], poly[i][1]]);
      for (const c of list) {
        if (c.edge !== i) continue;
        const f = frames[i];
        out.push(edgePoint(f, c.t0), edgePoint(f, c.t0, c.depth), edgePoint(f, c.t1, c.depth), edgePoint(f, c.t1));
      }
    }
    return out;
  };
  for (let attempt = 0; attempt < 5; attempt++) {
    const out = build(merged);
    if (isSimple(out)) return { poly: out, cuts: merged };
    merged = merged.map(c => ({ ...c, depth: c.depth * 0.5 })).filter(c => c.depth > 0.3);
  }
  return { poly: poly.map(p => [p[0], p[1]]), cuts: [] };
}

/** The four corners of a cut as a quad on the ground, extended `out` metres outside the wall line. */
export function cutQuad(frame, cut, out = 0, side = 0) {
  return [edgePoint(frame, cut.t0 - side, -out), edgePoint(frame, cut.t1 + side, -out), edgePoint(frame, cut.t1 + side, cut.depth + side),
    edgePoint(frame, cut.t0 - side, cut.depth + side)];
}

/** Surface grids of a world that can be repainted: [{grid (course descriptor), data (Uint8Array or SurfaceTiles)}]. */
export function surfaceGrids(world) {
  const out = [];
  if (world?.surface && world.course?.surface) out.push({ grid: world.course.surface, data: world.surface });
  if (world?.surfaceInner && world.course?.surfaceInner) out.push({ grid: world.course.surfaceInner, data: world.surfaceInner });
  return out;
}

/**
 * Repaint BUILDING cells whose centres fall inside `ring` as `value` when `free(x, z)` agrees (by default, when no
 * building outline claims the centre). Returns the changes [{data, index, was}] so they can be put back.
 */
export function clearCells(world, ring, value = SURFACE.PATH, free = (x, z) => !world.buildingAt?.(x, z)) {
  const changes = [];
  if (!ring?.length) return changes;
  const xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  for (const { grid, data } of surfaceGrids(world)) {
    const i0 = Math.max(0, Math.floor((x0 - grid.x0) / grid.cell)), i1 = Math.min(grid.w - 1, Math.floor((x1 - grid.x0) / grid.cell));
    const j0 = Math.max(0, Math.floor((z0 - grid.z0) / grid.cell)), j1 = Math.min(grid.h - 1, Math.floor((z1 - grid.z0) / grid.cell));
    for (let j = j0; j <= j1; j++) {
      const cz = grid.z0 + (j + 0.5) * grid.cell;
      for (let i = i0; i <= i1; i++) {
        const k = j * grid.w + i;
        const was = surfaceCode(data, k);
        if (was !== SURFACE.BUILDING) continue;
        const cx = grid.x0 + (i + 0.5) * grid.cell;
        if (!pointInPolygon(cx, cz, ring) || !free(cx, cz)) continue;
        changes.push({ data, index: k, was });
        setSurfaceCode(data, k, value);
      }
    }
  }
  return changes;
}

export function restoreCells(changes) {
  for (let i = changes.length - 1; i >= 0; i--) setSurfaceCode(changes[i].data, changes[i].index, changes[i].was);
}

/** The outline pushed out by `pad` metres (a ring around each vertex's offset corner), for cell clearing. */
export function grownOutline(poly, pad) {
  const frames = edgeFrames(poly);
  const n = poly.length;
  return poly.map((p, i) => {
    const prev = frames[(i - 1 + n) % n], next = frames[i];
    const nx = -(prev.inward[0] + next.inward[0]), nz = -(prev.inward[1] + next.inward[1]);
    const l = Math.hypot(nx, nz) || 1;
    const scale = pad / Math.max(0.35, (nx / l) * -next.inward[0] + (nz / l) * -next.inward[1]);
    return [p[0] + (nx / l) * Math.min(scale, pad * 3), p[1] + (nz / l) * Math.min(scale, pad * 3)];
  });
}
