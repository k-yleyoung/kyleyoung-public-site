// Road vehicles at real-world size, lofted from cross-sections: a rounded nose and tail, cut wheel arches
// with liners, shut lines and hinged doors, tagged glass panes and generic fascias with no badges or logos.
// Model space is metres with x right, y up and the nose towards -z, ground at y = 0.
// Each body is built at a level of detail: 'near' (rich), 'mid' or 'far' (a few hundred triangles).
import * as THREE from 'three';
import { ROOF_PANE, MIRROR_GLASS, LIVERY_WHITE, licensePlate } from './fleet-detail.js';
import { CAR_MODELS, carModel } from './vehicle-variants.js';

// Finish colours, matched exactly by markFinishes() in vehicles-view.js.
export const PAINT = [1, 1, 1];
const GLASS = [0.035, 0.045, 0.06],
  CHROME = [0.5, 0.51, 0.53],
  HEAD = [0.24, 0.28, 0.31],
  TAIL = [0.33, 0.025, 0.034],
  REVERSE = [0.214, 0.229, 0.236],
  STOP = [0.185, 0.018, 0.026];
/** Police black: drawn as paint (class 1) but never takes the instance colour's hue. */
export const POLICE_BLACK = [0.025, 0.028, 0.032];
// Plain finishes (plastic class).
const BLACK = [0.011, 0.014, 0.018],
  RUBBER = [0.028, 0.032, 0.037],
  SATIN = [0.24, 0.26, 0.29],
  STEEL = [0.089, 0.106, 0.123],
  AMBER = [0.81, 0.274, 0.021],
  REFLECTOR = [0.385, 0.018, 0.015],
  SEAM = [0.007, 0.008, 0.01],
  UNDER = [0.03, 0.03, 0.034],
  LINER = [0.016, 0.017, 0.02],
  CLAD = [0.042, 0.044, 0.048],
  CABIN = [0.058, 0.056, 0.055],
  SEAT = [0.05, 0.047, 0.046],
  MESH = [0.017, 0.019, 0.022],
  DRL = [0.62, 0.66, 0.7],
  SMOKE = [0.07, 0.012, 0.016],
  BEDLINER = [0.033, 0.034, 0.037],
  DECK = [0.12, 0.115, 0.11],
  DIAMOND = [0.3, 0.315, 0.33],
  POLICE_RED = [0.42, 0.02, 0.03],
  POLICE_BLUE = [0.02, 0.07, 0.42];
// Recovery-board accessories (finish 9), shown only on the trail trim.
const TRAIL_METAL = [0.063, 0.074, 0.082],
  TRAIL_BOARD = [0.62, 0.29, 0.071];

/** Doors a caller can open: index into `doorOpen`. The driver sits on the left. */
export const CAR_DOOR = Object.freeze({ FRONT_LEFT: 0, FRONT_RIGHT: 1, REAR_LEFT: 2, REAR_RIGHT: 3 });
/** Glass panes: bit index into the broken-glass mask. */
export const CAR_PANE = Object.freeze({ WINDSCREEN: 0, REAR: 1, FRONT_LEFT: 2, FRONT_RIGHT: 3, REAR_LEFT: 4, REAR_RIGHT: 5, QUARTER_LEFT: 6, QUARTER_RIGHT: 7 });

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const gauss = (x) => Math.exp(-x * x);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
};
const flipX = (p) => [-p[0], p[1], p[2]];

/** Piecewise-linear profile through sorted [z, y] points, clamped at both ends. */
export function curve(points) {
  return (z) => {
    if (z <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      if (z <= points[i][0]) {
        const [z0, y0] = points[i - 1],
          [z1, y1] = points[i];
        return lerp(y0, y1, (z - z0) / (z1 - z0 || 1));
      }
    }
    return points.at(-1)[1];
  };
}

// ---------- surface probe ----------

/** Right-half skin triangles, bucketed along z, for projecting lamps, handles and trim onto the body. */
class Probe {
  constructor() {
    this.buckets = new Map();
    this.stamp = 0;
  }
  add(a, b, c) {
    const lo = Math.floor(Math.min(a[2], b[2], c[2]) / 0.2),
      hi = Math.floor(Math.max(a[2], b[2], c[2]) / 0.2);
    // Origin and both edges, precomputed for the ray test.
    const t = { a, e1: sub(b, a), e2: sub(c, a), seen: 0 };
    for (let k = lo; k <= hi; k++) {
      let list = this.buckets.get(k);
      if (!list) this.buckets.set(k, (list = []));
      list.push(t);
    }
  }
  /** First hit of a ray, or null: {p, n} with n facing the ray's origin. */
  cast(o, d, zLo, zHi) {
    let hit = null,
      bt = Infinity;
    const stamp = ++this.stamp;
    const [ox, oy, oz] = o,
      [dx, dy, dz] = d;
    for (let k = Math.floor(zLo / 0.2); k <= Math.floor(zHi / 0.2); k++) {
      const list = this.buckets.get(k);
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (t.seen === stamp) continue;
        t.seen = stamp;
        const { a, e1, e2 } = t;
        // Moller-Trumbore, unrolled.
        const px = dy * e2[2] - dz * e2[1],
          py = dz * e2[0] - dx * e2[2],
          pz = dx * e2[1] - dy * e2[0];
        const det = e1[0] * px + e1[1] * py + e1[2] * pz;
        if (Math.abs(det) < 1e-12) continue;
        const sx = ox - a[0],
          sy = oy - a[1],
          sz = oz - a[2];
        const u = (sx * px + sy * py + sz * pz) / det;
        if (u < -1e-6 || u > 1 + 1e-6) continue;
        const qx = sy * e1[2] - sz * e1[1],
          qy = sz * e1[0] - sx * e1[2],
          qz = sx * e1[1] - sy * e1[0];
        const v = (dx * qx + dy * qy + dz * qz) / det;
        if (v < -1e-6 || u + v > 1 + 1e-6) continue;
        const tt = (e2[0] * qx + e2[1] * qy + e2[2] * qz) / det;
        if (tt > 1e-6 && tt < bt) {
          bt = tt;
          hit = t;
        }
      }
    }
    if (!hit) return null;
    let n = norm(cross(hit.e1, hit.e2));
    if (dot(n, d) > 0) n = scale(n, -1);
    return { p: add(o, scale(d, bt)), n };
  }
  /** Side skin at (z, y), seen from +x; mirrored for x < 0 by the caller. */
  side(z, y) {
    return this.cast([6, y, z], [-1, 0, 0], z - 0.01, z + 0.01);
  }
  /** Nose (dir -1) or tail (dir 1) skin at (x, y). */
  end(x, y, dir, zEnd) {
    const h = this.cast([Math.abs(x), y, dir * 20], [0, 0, -dir], dir < 0 ? -20 : zEnd - 2.5, dir < 0 ? zEnd + 2.5 : 20);
    if (h && x < 0) return { p: flipX(h.p), n: flipX(h.n) };
    return h;
  }
  /** Upper skin at (x, z) seen from above. */
  top(x, z) {
    const h = this.cast([Math.abs(x), 9, z], [0, -1, 0], z - 0.01, z + 0.01);
    if (h && x < 0) return { p: flipX(h.p), n: flipX(h.n) };
    return h;
  }
}

// ---------- loft ----------

const ROW_SETS = {
  near: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  mid: [0, 1, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13],
  far: [0, 2, 6, 9, 11, 13],
};
const CREASE_ROWS = new Set([3, 4, 7, 9, 10]);
const SMOOTH_COS = Math.cos((38 * Math.PI) / 180);

/** Rounded end rings beyond the last station: a quarter-round edge of radius r, then a face bowed forward. */
function endRings(base, idx, zEnd, dir, E, lod) {
  const hw = Math.max(...base.map((p) => p[0]), 1e-3);
  const nr = lod === 'near' ? 4 : lod === 'mid' ? 2 : 1;
  const faces = lod === 'near' ? [0.64, 0.3, 0] : lod === 'mid' ? [0.42, 0] : [0];
  const total = nr + faces.length;
  const place = (x, y, j, adv, t) => {
    const bow = E.bow * (1 - (x / hw) ** 2) * t;
    return [x, y, zEnd + dir * Math.max(0, adv + bow - (E.rake[idx[j]] ?? 0))];
  };
  const rings = [];
  let last = base;
  for (let k = 1; k <= nr; k++) {
    const phi = ((k / nr) * Math.PI) / 2,
      d = E.r * (1 - Math.cos(phi)),
      adv = E.r * Math.sin(phi);
    last = base.map(([x, y], j) => {
      const H = Math.abs(y - E.cy);
      const sy = H > 1e-6 ? Math.max(0, H - d * (E.ry ?? 1)) / H : 1;
      return place((x * Math.max(0, hw - d)) / hw, E.cy + (y - E.cy) * sy, j, adv, k / total);
    });
    rings.push(last);
  }
  faces.forEach((q, f) => rings.push(last.map(([x, y], j) => place(x * q, y, j, E.r, (nr + f + 1) / total))));
  return rings;
}

/**
 * Loft the right half of a body through `stations` and mirror it. `rows(z)` gives the section's right-hand points
 * {p: [[x, y] x 14], cl: [arch-clamped...]}. `front` / `rear` are rounded ends ({r, bow, cy, rake}), 'flat' caps or null.
 * `colour(a, b, zMid, end, clamped)` and `tag(a, b, zMid, end)` decide each strip's finish and door/pane.
 */
function loft(m, probe, L) {
  const idx = L.idx ?? ROW_SETS[L.lod];
  const rings = [],
    info = [];
  const secs = L.stations.map((z) => {
    const s = L.rows(z);
    return { z, ring: idx.map((j) => [s.p[j][0], s.p[j][1], z]), cl: idx.map((j) => !!s.cl[j]) };
  });
  const flat2 = (ring) => ring.map(([x, y]) => [x, y]);
  if (L.front && L.front !== 'flat') {
    const f = endRings(flat2(secs[0].ring), idx, secs[0].z, -1, L.front, L.lod);
    for (let k = f.length - 1; k >= 0; k--) {
      rings.push(f[k]);
      info.push({ end: 'front', cl: [] });
    }
  }
  for (const s of secs) {
    rings.push(s.ring);
    info.push({ end: null, z: s.z, cl: s.cl, crease: L.creaseZ?.some((c) => Math.abs(c - s.z) < 1e-4) });
  }
  if (L.rear && L.rear !== 'flat') {
    const r = endRings(flat2(secs.at(-1).ring), idx, secs.at(-1).z, 1, L.rear, L.lod);
    for (const ring of r) {
      rings.push(ring);
      info.push({ end: 'rear', cl: [] });
    }
  }
  const nI = rings.length,
    nS = idx.length;
  // Face normals (area weighted) per quad.
  const N = [];
  for (let i = 0; i < nI - 1; i++) {
    N.push([]);
    for (let s = 0; s < nS - 1; s++) {
      const A = rings[i][s],
        B = rings[i][s + 1],
        C = rings[i + 1][s + 1],
        D = rings[i + 1][s];
      const dj = scale(add(sub(B, A), sub(C, D)), 0.5),
        di = scale(add(sub(D, A), sub(C, B)), 0.5);
      const n = cross(dj, di);
      const l = Math.hypot(n[0], n[1], n[2]);
      N[i].push(l > 1e-10 ? { n, u: scale(n, 1 / l) } : null);
    }
  }
  const creaseRing = (i) => info[i]?.crease;
  const corner = (qi, qs, vi, vs) => {
    const own = N[qi][qs];
    let x = 0, y = 0, z = 0;
    for (let ai = vi - 1; ai <= vi; ai++) {
      for (let as = vs - 1; as <= vs; as++) {
        if (ai < 0 || ai >= nI - 1 || as < 0 || as >= nS - 1) continue;
        const q = N[ai][as];
        if (!q) continue;
        if (as !== qs && CREASE_ROWS.has(idx[vs])) continue;
        if (ai !== qi && creaseRing(vi)) continue;
        if (dot(q.u, own.u) < SMOOTH_COS) continue;
        x += q.n[0]; y += q.n[1]; z += q.n[2];
      }
    }
    return norm([x, y, z]);
  };
  const ringZ = (i) => rings[i].reduce((a, p) => a + p[2], 0) / nS;
  for (let i = 0; i < nI - 1; i++) {
    const end = info[i].end ?? info[i + 1].end;
    const zm = (ringZ(i) + ringZ(i + 1)) / 2;
    for (let s = 0; s < nS - 1; s++) {
      const q = N[i][s];
      if (!q) continue;
      const a = idx[s],
        b = idx[s + 1];
      const clamped = !!(info[i].cl[s] && info[i].cl[s + 1] && info[i + 1].cl[s] && info[i + 1].cl[s + 1]);
      const shade = L.colour(a, b, zm, end, clamped);
      if (!shade) continue;
      const tag = L.tag ? L.tag(a, b, zm, end, clamped) : null;
      const P = [rings[i][s], rings[i][s + 1], rings[i + 1][s + 1], rings[i + 1][s]];
      const nn = [corner(i, s, i, s), corner(i, s, i, s + 1), corner(i, s, i + 1, s + 1), corner(i, s, i + 1, s)];
      for (const [x, y, z] of [[0, 1, 2], [0, 2, 3]]) {
        m.tag = tag;
        m.tri(P[x], P[y], P[z], shade, q.u, nn[x], nn[y], nn[z]);
        m.tag = tag && mirrorTag(tag);
        m.tri(flipX(P[x]), flipX(P[y]), flipX(P[z]), shade, flipX(q.u), flipX(nn[x]), flipX(nn[y]), flipX(nn[z]));
        probe?.add(P[x], P[y], P[z]);
      }
    }
  }
  m.tag = null;
  // Flat caps close a U-shaped bed or a box.
  for (const [which, ring, facing] of [['front', secs[0].ring, -1], ['rear', secs.at(-1).ring, 1]]) {
    if (L[which] !== 'flat') continue;
    const outline = [...ring.map(([x, y]) => [x, y]), ...ring.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
    const z = ring[0][2];
    const tris = THREE.ShapeUtils.triangulateShape(outline.map(([x, y]) => new THREE.Vector2(x, y)), []);
    const shade = L.capColour?.(which) ?? PAINT;
    for (const [i, j, k] of tris) {
      const A = [...outline[i], z],
        B = [...outline[j], z],
        C = [...outline[k], z];
      m.tri(A, B, C, shade, [0, 0, facing]);
      if (facing > 0) probe?.add(A, B, C);
    }
  }
  return { rings, info, idx };
}

/** Left-hand copy of a right-hand door/pane tag. */
function mirrorTag(t) {
  if (t[0] >= 9) return t; // a trailer swings as one piece
  const door = t[0] > 0 ? t[0] - 1 : 0; // right doors are even ids
  const pane = t[3] - 1;
  const p = pane >= 2 ? pane - 1 : pane; // right panes are odd from 3 up
  return [door, -t[1], t[2], t[3] ? p + 1 : 0];
}

// ---------- decals and parts on the skin ----------

/**
 * A curved patch projected onto the skin. `axis` 'front' | 'rear' (coords x, y), 'side' (z, y; right side,
 * mirrored when `both`), 'top' (x, z). `shape(u, v)` maps the unit square to those coords.
 */
function decal(B, axis, shape, nu, nv, shade, lift = 0.004, both = false, tag = null) {
  const { m, probe } = B;
  const hit = (a, b) => {
    if (axis === 'front') return probe.end(a, b, -1, B.zNose);
    if (axis === 'rear') return probe.end(a, b, 1, B.zTail);
    if (axis === 'side') return probe.side(a, b);
    return probe.top(a, b);
  };
  const grid = [];
  for (let i = 0; i <= nu; i++) {
    const row = [];
    for (let k = 0; k <= nv; k++) {
      const [a, b] = shape(i / nu, k / nv);
      const h = hit(a, b);
      row.push(h && { p: add(h.p, scale(h.n, lift)), n: h.n });
    }
    grid.push(row);
  }
  const emit = (mirror) => {
    m.tag = (mirror && tag ? mirrorTag(tag) : tag) ?? B.baseTag ?? null;
    const f = mirror ? flipX : (p) => p;
    for (let i = 0; i < nu; i++) {
      for (let k = 0; k < nv; k++) {
        const A = grid[i][k],
          Bq = grid[i + 1][k],
          C = grid[i + 1][k + 1],
          D = grid[i][k + 1];
        if (!A || !Bq || !C || !D) continue;
        const want = f(norm(add(add(A.n, Bq.n), add(C.n, D.n))));
        m.tri(f(A.p), f(Bq.p), f(C.p), shade, want, f(A.n), f(Bq.n), f(C.n));
        m.tri(f(A.p), f(C.p), f(D.p), shade, want, f(A.n), f(C.n), f(D.n));
      }
    }
  };
  emit(false);
  if (both) emit(true);
  m.tag = B.baseTag ?? null;
  return grid;
}

/** Rectangle in decal coordinates, optionally slanted: corners (a0..a1) x (b0..b1), top edge shifted by `lean`. */
const rectShape = (a0, a1, b0, b1, lean = 0) => (u, v) => [lerp(a0, a1, u) + lean * v, lerp(b0, b1, v)];
/** Quad from four corners in decal coordinates (bottom-left, bottom-right, top-right, top-left). */
const quadShape = (p0, p1, p2, p3) => (u, v) => {
  const b = [lerp(p0[0], p1[0], u), lerp(p0[1], p1[1], u)],
    t = [lerp(p3[0], p2[0], u), lerp(p3[1], p2[1], u)];
  return [lerp(b[0], t[0], v), lerp(b[1], t[1], v)];
};
/** Thin outline (a frame) of a rectangle in decal coordinates. */
function frame(B, axis, a0, a1, b0, b1, w, shade, lift, both = false, tag = null) {
  decal(B, axis, rectShape(a0, a1, b0, b0 + w), 4, 1, shade, lift, both, tag);
  decal(B, axis, rectShape(a0, a1, b1 - w, b1), 4, 1, shade, lift, both, tag);
  decal(B, axis, rectShape(a0, a0 + w, b0, b1), 1, 3, shade, lift, both, tag);
  decal(B, axis, rectShape(a1 - w, a1, b0, b1), 1, 3, shade, lift, both, tag);
}

/** A rounded housing lofted along +x (mirror heads, light pods): rings [x, halfY, halfZ, cy, cz]. */
function pod(m, rings, seg, shade, side) {
  // Mesher.loft runs along +Y through [y, halfX, halfZ, centreZ, centreX]; a quarter turn about z lays it along +-x.
  const M = new THREE.Matrix4().makeRotationZ(-side * Math.PI / 2);
  m.loft(rings.map(([x, hy, hz, cy, cz]) => [x, hy, hz, cz, -side * cy]), seg, shade, M);
}

// ---------- body description ----------

/** Lifted [z, y] profile helper: adds `dy` to every height. */
const lift = (points, dy) => points.map(([z, y]) => [z, y + dy]);

function regionOf(S, z) {
  if (z < S.cowl - S.cowlPanel) return 'hood';
  if (z < S.cowl) return 'cowl';
  if (z < S.roofFront) return 'screen';
  if (S.deck === null || z < S.roofRear) return 'roof';
  if (z < S.deck) return 'back';
  return 'deck';
}

/** Half width of the body shell at z, before haunches and flares. */
function halfWidthAt(S, z) {
  const [zf, zr] = S.axles;
  let hw = (S.shellW ?? S.W) / 2 - S.haunchMax - (S.flareOut ?? 0);
  if (z < zf) hw -= S.taper[0] * ((zf - z) / (zf - S.z0)) ** 2;
  if (z > zr) hw -= S.taper[1] * ((z - zr) / (S.z1 - zr)) ** 2;
  return hw;
}

/** Section function for a car-like shell (hood, greenhouse and deck or tailgate). */
function carRows(S) {
  const top = curve(S.top),
    belt = curve(S.belt),
    under = curve(S.under),
    sill = curve(S.sill),
    tumble = typeof S.tumble === 'number' ? () => S.tumble : curve(S.tumble);
  const [zf, zr] = S.axles;
  return (z) => {
    const hw = halfWidthAt(S, z);
    const t = top(z);
    const region = regionOf(S, z);
    const crown = region === 'screen' ? S.crown.screen : region === 'roof' ? S.crown.roof : region === 'back' ? S.crown.back : S.crown.hood;
    const b0 = Math.min(belt(z), t - S.crown.hood);
    const rail = Math.max(b0, t - crown);
    const yb = under(z),
      ys = sill(z);
    let h = [ys, ys + 0.008, lerp(ys, b0, 0.3), lerp(ys, b0, 0.58), b0 - S.shoulder, b0 - 0.008];
    const wf = S.front.rows ? smooth(S.z0 + S.front.blend, S.z0, z) : 0,
      wr = S.rear.rows ? smooth(S.z1 - S.rear.blend, S.z1, z) : 0;
    if (wf > 0) h = h.map((v, k) => lerp(v, Math.min(S.front.rows[k], b0 - 0.01 * (6 - k)), wf));
    if (wr > 0) h = h.map((v, k) => lerp(v, Math.min(S.rear.rows[k], b0 - 0.01 * (6 - k)), wr));
    const hn = (S.haunch[0] * gauss((z - zf) / 0.55) + S.haunch[1] * gauss((z - zr) / 0.6));
    const xr = hw - 0.045 - (rail - b0) * tumble(z);
    const o = S.side;
    const p = [
      [0, yb + 0.025],
      [hw - o[0] - 0.12, yb],
      [hw - o[0] - 0.02, yb + 0.022],
      [hw - o[0] + hn * 0.4, h[0]],
      [hw - o[1] + hn * 0.45, h[1]],
      [hw - o[2] + hn * 0.9, h[2]],
      [hw - o[3] + hn, h[3]],
      [hw - o[4] + hn, h[4]],
      [hw - o[5] + hn * 0.6, h[5]],
      [hw - o[6] + hn * 0.4, b0],
      [xr, rail],
      [xr - S.roofEdge, rail + S.roofEdge * 0.5],
      [xr * 0.52, t - (t - rail) * 0.2],
      [0, t],
    ];
    const cl = [];
    for (const [za, R, ya] of S.arches) {
      const dz = z - za;
      if (Math.abs(dz) >= R) continue;
      const ay = ya + Math.sqrt(R * R - dz * dz);
      for (let j = 1; j <= 7; j++) {
        if (p[j][1] < ay) {
          p[j][1] = ay;
          cl[j] = true;
        }
      }
    }
    return { p, cl };
  };
}

/** Stations along a car-like shell: profile breaks, windows, doors, arches and fill. */
function carStations(S, lod) {
  const near = lod === 'near',
    far = lod === 'far';
  const z = new Set([S.z0, S.z1]);
  const key = [S.cowl, S.cowl - S.cowlPanel, S.roofFront, S.roofRear, S.deck ?? S.z1];
  for (const k of key) z.add(k);
  if (!far) for (const [k] of S.top) z.add(k);
  for (const [a, b] of S.windows) {
    z.add(a);
    z.add(b);
  }
  for (const [a, b] of S.doors) {
    z.add(a);
    z.add(b);
  }
  if (S.sunroof && !far) {
    z.add(S.sunroof[0]);
    z.add(S.sunroof[1]);
  }
  const archSteps = near ? 12 : lod === 'mid' ? 7 : 3;
  for (const [za, R, ya] of S.arches) {
    const yb = curve(S.under)(za);
    const t0 = Math.asin(clamp((yb - ya) / R, -1, 1));
    for (let k = 0; k <= archSteps; k++) {
      const t = lerp(t0, Math.PI - t0, k / archSteps);
      z.add(za + R * Math.cos(t));
    }
  }
  let list = [...z].filter((v) => v >= S.z0 - 1e-6 && v <= S.z1 + 1e-6).sort((a, b) => a - b);
  // Merge near-duplicates, then fill long gaps.
  const merged = [];
  // Mid bodies merge stations closer than 4 cm (a far-off car shows no crease that fine).
  const merge = far ? 0.06 : lod === 'mid' ? Math.max(S.merge ?? 0, 0.04) : S.merge ?? 0.018;
  for (const v of list) if (!merged.length || v - merged.at(-1) > merge) merged.push(v);
  merged[merged.length - 1] = S.z1;
  const gap = near ? 0.24 : lod === 'mid' ? 0.42 : 1.2;
  list = [];
  for (let i = 0; i < merged.length; i++) {
    if (i) {
      const n = Math.floor((merged[i] - merged[i - 1]) / gap);
      for (let k = 1; k <= n; k++) list.push(lerp(merged[i - 1], merged[i], k / (n + 1)));
    }
    list.push(merged[i]);
  }
  // Shut lines: a narrow dark strip behind each door edge (near only).
  if (near) {
    for (const s of S.seams) {
      list = list.filter((v) => v <= s - 0.012 || v >= s + SEAM_GAP + 0.012 || v === s);
      if (!list.includes(s)) list.push(s);
      list.push(s + SEAM_GAP);
    }
    list.sort((a, b) => a - b);
  }
  return list;
}
const SEAM_GAP = 0.007;

/** Normalised description of a car-like body: derived positions shared by every level of detail. */
function prepare(S) {
  if (S.ready) return S;
  S.z0 = -S.L / 2 + S.front.r + S.front.bow;
  S.z1 = S.rear === 'flat' ? S.cabEnd : S.L / 2 - S.rear.r - S.rear.bow;
  S.haunchMax = Math.max(S.haunch[0], S.haunch[1]);
  S.cowlPanel ??= 0.06;
  S.side ??= [0.05, 0.046, 0.014, 0, 0.004, 0.04, 0.058];
  S.arches = S.axles.slice(0, S.archCount ?? S.axles.length).map((za, i) => [za, S.arch.r[i] ?? S.arch.r, S.arch.y]);
  S.seams = [];
  for (const [a, b] of S.doors) S.seams.push(a - SEAM_GAP, b);
  S.seams = [...new Set(S.seams.map((v) => +v.toFixed(4)))];
  S.ready = true;
  return S;
}

function doorAt(S, z) {
  return S.doors.findIndex(([a, b]) => z > a && z < b);
}
function windowAt(S, z) {
  return S.windows.find(([a, b]) => z > a && z < b);
}

/** Paint and pane classification of one strip of a car-like shell. */
function carColour(S, a, zm, end, clamped) {
  const body = S.body ?? PAINT;
  if (clamped) return LINER;
  if (end) {
    const bands = end === 'front' ? S.front.bands : S.rear.bands;
    return bands?.[a] ?? (a <= 1 ? UNDER : body);
  }
  const region = regionOf(S, zm);
  const glassBand = S._band(zm) > 0.015;
  const seam = S.seams.some((s) => zm > s && zm < s + SEAM_GAP);
  if (a <= 1) return UNDER;
  // A blind panel van: no glass or frames above the belt behind `blind`.
  if (S.blind !== undefined && zm > S.blind && a >= 8 && a <= 10) return seam && S.lod === 'near' ? SEAM : body;
  if (a === 2) return S.rocker ?? body;
  if (seam && a >= 3 && a <= 10 && S.lod === 'near') return SEAM;
  if (a === 3) return doorAt(S, zm) >= 0 && S.lod === 'near' ? SEAM : S.lowerBody ?? body;
  if (a <= 7) return a <= 4 && S.lowerBody ? S.lowerBody : S.bodyAt?.(a, zm) ?? body;
  if (a === 8) return glassBand ? S.beltTrim ?? BLACK : body;
  if (a === 9) {
    if (!glassBand) return region === 'hood' || region === 'deck' || region === 'cowl' ? SEAM : body;
    if (windowAt(S, zm)) return GLASS;
    return S.pillar?.(zm) ?? body;
  }
  if (a === 10) {
    if (region === 'screen') return S.aPillar ?? body;
    if (region === 'cowl') return BLACK;
    return glassBand ? S.frame ?? body : body;
  }
  if (region === 'screen' || region === 'back') return GLASS;
  if (region === 'cowl') return BLACK;
  if (region === 'roof') {
    if (S.sunroof && a === 12 && zm > S.sunroof[0] && zm < S.sunroof[1]) return ROOF_PANE;
    return S.roof ?? body;
  }
  return body;
}

function carTag(S, a, zm, end) {
  if (end) return end === 'rear' && S.hatch && a === 9 ? [0, 0, 0, CAR_PANE.REAR + 1] : null;
  const region = regionOf(S, zm);
  if (a >= 11 && region === 'screen') return [0, 0, 0, CAR_PANE.WINDSCREEN + 1];
  if (a >= 11 && region === 'back') return [0, 0, 0, CAR_PANE.REAR + 1];
  const d = doorAt(S, zm);
  const win = a === 9 && S._band(zm) > 0.015 ? windowAt(S, zm) : null;
  const pane = win ? (win[2] === 'front' ? CAR_PANE.FRONT_RIGHT : win[2] === 'rear' ? CAR_PANE.REAR_RIGHT : CAR_PANE.QUARTER_RIGHT) + 1 : 0;
  if (d >= 0 && a >= 4 && a <= 10) {
    const [z0] = S.doors[d];
    const right = d === 0 ? 2 : 4;
    if (S.sliding && d === 1) return [right + 4, 0.14, S.doors[1][1] - S.doors[1][0] - 0.05, pane];
    return [right, halfWidthAt(S, z0) + 0.01, z0, pane];
  }
  return pane ? [0, 0, 0, pane] : null;
}

// ---------- shared parts ----------

/** Wheel-well liner, inner wall and an arch flare lip around one wheel (right side, mirrored). */
function archParts(B, za, R, ya, flare) {
  const { m, probe, S } = B;
  const near = S.lod === 'near';
  const yb = curve(S.under)(za);
  const t0 = Math.asin(clamp((yb - ya) / R, -1, 1)),
    t1 = Math.PI - t0;
  const n = near ? 12 : S.lod === 'mid' ? 6 : 3;
  const hw = halfWidthAt(S, za);
  const xi = hw - 0.3,
    xo = hw - S.side[0] - 0.12;
  for (const side of [1, -1]) {
    const X = (x) => side * x;
    for (let k = 0; k < n; k++) {
      const a = lerp(t0, t1, k / n),
        b = lerp(t0, t1, (k + 1) / n);
      const P = (x, t, r) => [X(x), ya + r * Math.sin(t), za + r * Math.cos(t)];
      const c = (a + b) / 2;
      // Liner roof over the tyre, facing the axle.
      m.quad(P(xi, a, R + 0.01), P(xo, a, R + 0.004), P(xo, b, R + 0.004), P(xi, b, R + 0.01), LINER, [0, -Math.sin(c), -Math.cos(c)]);
      // Inner wall behind the tyre.
      m.tri([X(xi), ya, za], P(xi, a, R + 0.01), P(xi, b, R + 0.01), LINER, [side, 0, 0]);
    }
  }
  if (!flare || S.lod === 'far') return;
  // Flare: a lip proud of the skin around the opening.
  const { out, width, shade } = flare;
  const ring = [];
  const ys = curve(S.sill)(za);
  const tl = Math.asin(clamp((ys + 0.02 - ya) / R, -1, 1));
  for (let k = 0; k <= n; k++) {
    const t = lerp(tl, Math.PI - tl, k / n);
    const zi = za + (R + 0.002) * Math.cos(t),
      yi = ya + (R + 0.002) * Math.sin(t);
    const zo = za + (R + width) * Math.cos(t),
      yo = ya + (R + width) * Math.sin(t);
    const hi = probe.side(zi, yi + 0.004) ?? probe.side(zi, yi + 0.03);
    const ho = probe.side(zo, yo);
    const xi2 = (hi?.p[0] ?? hw) + out,
      xo2 = (ho?.p[0] ?? hw) + 0.002;
    ring.push({ i: [xi2, yi, zi], o: [xo2, yo, zo], under: [xi2 - 0.05, yi, zi], t });
  }
  for (const side of [1, -1]) {
    const f = side > 0 ? (p) => p : flipX;
    for (let k = 0; k < n; k++) {
      const A = ring[k],
        Bq = ring[k + 1];
      const c = (A.t + Bq.t) / 2;
      m.quad(f(A.i), f(Bq.i), f(Bq.o), f(A.o), shade, [side * 0.8, 0.4 * Math.sin(c), 0.4 * Math.cos(c)]);
      m.quad(f(A.under), f(Bq.under), f(Bq.i), f(A.i), shade, [0, -Math.sin(c), -Math.cos(c)]);
    }
  }
}

/** Door skin thickness, inner trim and edges, so an open door is a solid panel (near only). */
function doorInners(B, shell) {
  const { m, S } = B;
  const { rings, info, idx } = shell;
  const top = idx.indexOf(9),
    bottom = idx.indexOf(4);
  S.doors.forEach(([z0, z1], d) => {
    const list = [];
    for (let i = 0; i < rings.length; i++) if (!info[i].end && info[i].z >= z0 - 1e-4 && info[i].z <= z1 + 1e-4) list.push(i);
    if (list.length < 2) return;
    const tag = S.sliding && d === 1 ? [8, 0.14, z1 - z0 - 0.05, 0] : [d === 0 ? 2 : 4, halfWidthAt(S, z0) + 0.01, z0, 0];
    const inner = (p) => [p[0] - 0.085, p[1], p[2]];
    for (const side of [1, -1]) {
      const f = side > 0 ? (p) => p : flipX;
      m.tag = side > 0 ? tag : mirrorTag(tag);
      for (let k = 0; k < list.length - 1; k++) {
        for (let s = bottom; s < top; s++) {
          const P = [rings[list[k]][s], rings[list[k]][s + 1], rings[list[k + 1]][s + 1], rings[list[k + 1]][s]].map(inner);
          m.quad(f(P[0]), f(P[1]), f(P[2]), f(P[3]), CABIN, [-side, 0, 0]);
        }
        // Top of the door at the belt and the bottom edge.
        for (const s of [top, bottom]) {
          const a = rings[list[k]][s],
            b = rings[list[k + 1]][s];
          m.quad(f(a), f(b), f(inner(b)), f(inner(a)), s === top ? BLACK : CABIN, [0, s === top ? 1 : -1, 0]);
        }
      }
      // Leading and trailing edges.
      for (const [i, dz] of [[list[0], -1], [list.at(-1), 1]]) {
        for (let s = bottom; s < top; s++) {
          const a = rings[i][s],
            b = rings[i][s + 1];
          m.quad(f(a), f(b), f(inner(b)), f(inner(a)), CABIN, [0, 0, dz]);
        }
      }
    }
  });
  m.tag = null;
}

/** A plain cabin behind the glass: floor, seats, dash and headliner, seen through an open door. */
function interior(B, I) {
  const { m } = B;
  const { floor, dash, front, rear, roof, half } = I;
  m.box(half * 2, 0.04, rear ? rear - dash + 0.55 : front - dash + 0.5, 0, floor, (dash + (rear ?? front) + 0.3) / 2, CABIN);
  m.box(half * 2, 0.36, 0.5, 0, floor + 0.42, dash - 0.05, CABIN);
  // Headliner under the roof panel, inside the rails.
  m.box(roof.half * 2, 0.02, roof.z1 - roof.z0, 0, roof.y, (roof.z0 + roof.z1) / 2, [0.17, 0.165, 0.155]);
  for (const x of [-0.4, 0.4]) {
    m.box(0.5, 0.12, 0.5, x, floor + 0.22, front + 0.12, SEAT);
    m.box(0.5, 0.62, 0.12, x, floor + 0.6, front + 0.4, SEAT, -0.18);
    m.box(0.26, 0.2, 0.1, x, floor + 1.0, front + 0.47, SEAT, -0.15);
  }
  if (rear) {
    m.box(half * 2 - 0.2, 0.12, 0.5, 0, floor + 0.24, rear + 0.12, SEAT);
    m.box(half * 2 - 0.2, 0.58, 0.12, 0, floor + 0.6, rear + 0.42, SEAT, -0.2);
  }
  m.box(0.2, 0.2, 0.6, 0, floor + 0.2, front + 0.05, CABIN);
  // Steering wheel on the left.
  const wheel = new THREE.TorusGeometry(0.18, 0.018, 4, 12);
  m.geometry(wheel, BLACK, new THREE.Matrix4().compose(new THREE.Vector3(-0.4, floor + 0.62, dash + 0.32), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.4, 0, 0)), new THREE.Vector3(1, 1, 1)));
}

/** Door mirror on a stalk, glass facing back. `at` is [x, y, z] of the mount on the right side. */
function mirrors(B, at, size, shade, tag) {
  const { m } = B;
  const [, y, z] = at;
  const x = (B.probe.side(z + 0.03, y - 0.02)?.p[0] ?? at[0]) - 0.01;
  const [w, h, d] = size;
  for (const side of [1, -1]) {
    m.tag = tag && (side > 0 ? tag : mirrorTag(tag));
    const X = (v) => side * v;
    // Sail and stalk.
    m.beam([X(x - 0.03), y - 0.01, z + 0.03], [X(x + 0.06), y + 0.015, z + 0.035], 0.018, 0.014, BLACK, 5);
    const near = B.S.lod === 'near';
    pod(m, [[x + 0.04, h * 0.32, d * 0.35, y + 0.02, z + 0.03], [x + 0.06, h * 0.5, d * 0.5, y + 0.02, z + 0.02], [x + 0.06 + w * 0.5, h * 0.52, d * 0.52, y + 0.025, z + 0.01],
      [x + 0.06 + w * 0.95, h * 0.44, d * 0.42, y + 0.03, z + 0.01], [x + 0.06 + w, h * 0.2, d * 0.2, y + 0.03, z + 0.012]], near ? 10 : 6, shade, side);
    const gz = z + 0.012 + d * 0.5;
    const g = (u, v) => [X(x + 0.075 + u * (w - 0.04)), y + 0.025 + (v - 0.5) * h * 0.82 * (1 - 0.25 * Math.abs(u - 0.5) * 2 * Math.abs(v - 0.5) * 2), gz + 0.004];
    m.quad(g(0, 0), g(1, 0), g(1, 1), g(0, 1), MIRROR_GLASS, [0, 0, 1]);
  }
  m.tag = null;
}

/** A door pull: dark recess with a raised bar, on both sides. */
function handle(B, z, y, len, shade, tag) {
  decal(B, 'side', rectShape(z - len * 0.55, z + len * 0.55, y - 0.024, y + 0.024), 2, 1, SEAM, 0.002, true, tag);
  decal(B, 'side', rectShape(z - len * 0.5, z + len * 0.5, y - 0.016, y + 0.016), 3, 1, shade, 0.014, true, tag);
}

/** Licence plate on the nose (dir -1) or tail (dir 1) skin at height y, `inset` behind the surface there. */
function plateOn(B, dir, y, inset = 0) {
  const { m } = B;
  const h = B.probe.end(0, y, dir, dir < 0 ? B.zNose : B.zTail);
  const z = Math.abs(h ? h.p[2] : dir < 0 ? B.zNose : B.zTail) - inset + 0.012;
  if (dir > 0) return licensePlate(m, z, y);
  // The plate is authored facing back; turn it half a turn about y for the nose.
  const f = (p) => [-p[0], p[1], -p[2]];
  licensePlate({
    box: (w, hh, d, x, yy, zz, c) => m.box(w, hh, d, -x, yy, -zz, c),
    quad: (a, b, c, d, col, want) => m.quad(f(a), f(b), f(c), f(d), col, want && f(want)),
  }, z, y);
}

/** Tailpipe tip under the rear bumper on the given side (-1 left). */
function tailpipe(B, x, y, r = 0.032, shade = CHROME) {
  const h = B.probe.end(x, y + r + 0.03, 1, B.zTail);
  const z = (h ? h.p[2] : B.zTail) - 0.06;
  B.m.beam([x, y, z - 0.25], [x, y, z + 0.06], r * 0.8, r, shade, 8);
  B.m.geometry(new THREE.CircleGeometry(r * 0.78, 8), BLACK, new THREE.Matrix4().makeTranslation(x, y, z + 0.061));
}

/** Wiper arms resting on the cowl, driver's side first. */
function wipers(B, zc, spread, len) {
  const { m, probe } = B;
  for (const [x0, ang] of [[-spread, 0.18], [spread * 0.25, 0.1]]) {
    const pts = [];
    for (let k = 0; k <= 4; k++) {
      const u = k / 4;
      const x = x0 + Math.cos(ang) * len * u,
        z = zc + 0.02 + Math.sin(ang) * len * u * 0.4 + 0.03 * u;
      const h = probe.top(x, z);
      pts.push(h ? add(h.p, scale(h.n, 0.012)) : [x, B.yCowl + 0.03, z]);
    }
    for (let k = 0; k < 4; k++) m.beam(pts[k], pts[k + 1], 0.009, 0.008, BLACK, 4);
  }
}

/** Lamp: black bezel, clear or red lens and a few internal details, projected onto a face. */
function lamp(B, axis, shape, lens, opts = {}) {
  const near = B.S.lod === 'near';
  const n = near ? opts.n ?? 4 : 1;
  if (near && opts.bezel !== false) {
    const grow = opts.grow ?? 0.012;
    const [ca, cb] = shape(0.5, 0.5);
    const corners = [shape(0, 0), shape(1, 0), shape(1, 1), shape(0, 1)];
    const ha = Math.max(...corners.map(([a]) => Math.abs(a - ca)), 1e-3),
      hb = Math.max(...corners.map(([, b]) => Math.abs(b - cb)), 1e-3);
    decal(B, axis, (u, v) => {
      const [a, b] = shape(u, v);
      return [ca + (a - ca) * (1 + grow / ha), cb + (b - cb) * (1 + grow / hb)];
    }, n, 2, opts.bezelShade ?? BLACK, 0.003, opts.both ?? true);
  }
  decal(B, axis, shape, n, near ? 2 : 1, lens, near ? 0.008 : 0.004, opts.both ?? true);
}

// ---------- vehicles ----------

/** Rows 3-8 at a nose or tail: valance edge, seam, lower opening, bumper, upper opening, hood/deck edge. */

/** Grille: dark mesh in a frame with horizontal bars, projected onto the nose. */
function grille(B, shape, { bars = 0, bar = CHROME, mesh = MESH, surround = null, n = 6, barLift = 0.012, barW = 0.4 } = {}) {
  const near = B.S.lod === 'near';
  decal(B, 'front', shape, near ? n : 2, near ? 3 : 1, mesh, 0.005, false);
  if (!near) return;
  if (surround) {
    const s = 0.018;
    decal(B, 'front', (u, v) => { const a = shape(u, 0); return [a[0], a[1] - s * (1 - v)]; }, n, 1, surround, 0.008, false);
    decal(B, 'front', (u, v) => { const a = shape(u, 1); return [a[0], a[1] + s * v]; }, n, 1, surround, 0.008, false);
    for (const e of [0, 1]) decal(B, 'front', (u, v) => { const a = shape(e, v); return [a[0] + (e ? 1 : -1) * s * u, a[1]]; }, 1, 3, surround, 0.008, false);
  }
  for (let k = 1; k <= bars; k++) {
    const v = k / (bars + 1);
    decal(B, 'front', (u, w) => {
      const a = shape(u, v - 0.5 * barW / (bars + 1)), b = shape(u, v + 0.5 * barW / (bars + 1));
      return [lerp(a[0], b[0], w) * 0.98, lerp(a[1], b[1], w)];
    }, n, 1, bar, barLift, false);
  }
}

/** The 1990s-2000s three-box sedan the older cars are derived from (not drawn itself). */
const LEGACY = {
  name: 'legacy', kind: 'car', L: 4.63, W: 1.78, H: 1.44,
  axles: [-1.395, 1.305], arch: { r: 0.37, y: 0.325 }, tyre: { r: 0.318, w: 0.205 }, wheelStyle: 'touring',
  under: [[-2.3, 0.22], [-1.85, 0.17], [-1.1, 0.16], [1.0, 0.165], [1.75, 0.24], [2.3, 0.32]],
  sill: [[-2.3, 0.3], [-1.1, 0.3], [1.0, 0.31], [2.3, 0.42]],
  top: [[-2.14, 0.765], [-1.85, 0.82], [-1.45, 0.88], [-1.1, 0.93], [-1.0, 0.955], [-0.62, 1.16], [-0.3, 1.335], [-0.13, 1.395], [0.05, 1.43], [0.35, 1.44], [0.62, 1.425], [0.82, 1.385], [1.05, 1.28], [1.3, 1.16], [1.58, 1.035], [1.75, 1.03], [2.0, 1.02], [2.17, 1.0]],
  belt: [[-1.05, 0.96], [0.9, 1.01], [1.6, 1.03]],
  crown: { hood: 0.045, screen: 0.1, roof: 0.06, back: 0.08 },
  cowl: -1.0, roofFront: -0.13, roofRear: 0.82, deck: 1.58,
  tumble: 0.34, taper: [0.09, 0.06], haunch: [0.004, 0.014], shoulder: 0.1, roofEdge: 0.045,
  front: { r: 0.1, ry: 0.45, bow: 0.075, cy: 0.48, blend: 0.45, rows: [0.24, 0.248, 0.34, 0.48, 0.6, 0.7],
    rake: [0.17, 0.15, 0.11, 0.085, 0.08, 0.03, 0, 0.03, 0.065, 0.095, 0.1, 0.1, 0.1, 0.1],
    bands: [UNDER, BLACK, BLACK, BLACK, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT] },
  rear: { r: 0.1, ry: 0.5, bow: 0.06, cy: 0.66, blend: 0.45, rows: [0.34, 0.348, 0.46, 0.64, 0.8, 0.92],
    rake: [0.14, 0.12, 0.08, 0.05, 0.045, 0.01, 0, 0.005, 0.02, 0.045, 0.05, 0.05, 0.05, 0.05],
    bands: [UNDER, BLACK, BLACK, BLACK, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT] },
  windows: [[-0.97, -0.05, 'front'], [0.06, 0.8, 'rear']],
  doors: [[-1.02, 0.0], [0.007, 0.93]],
  pillar: () => BLACK, frame: BLACK, beltTrim: BLACK,
  sunroof: [-0.05, 0.55],
  seats: { front: 0.02, rear: 0.85, cushion: 0.46, floor: 0.3, half: 0.7 },
  dress: dressCompact,
};

/** Door hinge tag for door d (0 front, 1 rear) on the right side. */
const doorTag = (S, d) => S.sliding && d === 1 ? [8, 0.14, S.doors[1][1] - S.doors[1][0] - 0.05, 0] : [d === 0 ? 2 : 4, halfWidthAt(S, S.doors[d][0]) + 0.01, S.doors[d][0], 0];

/** Mirrors, handles, wipers and the small side parts most cars share. */
function sideParts(B, { mirror, handles, wiper, marker = true, fuel = null, fin = null, mirrorShade = PAINT, handleShade = PAINT }) {
  const { S, m } = B;
  if (S.lod === 'far') return;
  mirrors(B, mirror.at, mirror.size, mirrorShade, doorTag(S, 0));
  if (S.lod !== 'near') return;
  handles.forEach(([z, y], d) => handle(B, z, y, 0.17, handleShade, doorTag(S, d)));
  wipers(B, S.cowl + 0.02, wiper[0], wiper[1]);
  if (fuel) frame(B, 'side', fuel[0], fuel[0] + 0.17, fuel[1], fuel[1] + 0.12, 0.005, SEAM, 0.002);
  if (marker) {
    const zf = S.z0 + 0.12, zr = (marker.zr ?? S.z1) - 0.1;
    decal(B, 'side', rectShape(zf, zf + 0.09, marker.y ?? 0.6, (marker.y ?? 0.6) + 0.03), 1, 1, AMBER, 0.005, true);
    decal(B, 'side', rectShape(zr - 0.09, zr, marker.yr ?? 0.66, (marker.yr ?? 0.66) + 0.03), 1, 1, REFLECTOR, 0.005, true);
  }
  if (fin) {
    const h = B.probe.top(0, fin);
    if (h) m.extrude([[fin - 0.08, h.p[1] - 0.005], [fin + 0.1, h.p[1] - 0.01], [fin + 0.07, h.p[1] + 0.055], [fin + 0.02, h.p[1] + 0.06]], -0.024, 0.024, BLACK);
  }
}

function dressCompact(B) {
  const { S } = B;
  const near = S.lod === 'near',
    far = S.lod === 'far';
  // Headlamps sweep back into the fenders from a point beside the upper grille.
  lamp(B, 'front', quadShape([0.37, 0.615], [0.8, 0.6], [0.79, 0.715], [0.46, 0.69]), HEAD, { n: 5 });
  if (near) {
    for (const side of [1, -1]) {
      decal(B, 'front', (u, v) => [side * lerp(0.44, 0.78, u), lerp(0.68, 0.7, u) + 0.009 * v], 5, 1, DRL, 0.012);
      for (const [cx, r] of [[0.58, 0.036], [0.69, 0.03]]) decal(B, 'front', (u, v) => [side * (cx + r * Math.cos(u * TAU) * v), 0.645 + r * Math.sin(u * TAU) * v], 10, 1, CHROME, 0.012);
      decal(B, 'front', quadShape([0.66, 0.3], [0.76, 0.3], [0.74, 0.45], [0.62, 0.45]), 2, 2, BLACK, 0.006);
      decal(B, 'front', rectShape(0.665, 0.735, 0.35, 0.39), 2, 1, HEAD === HEAD ? DRL : DRL, 0.009);
    }
  }
  if (!far) {
    grille(B, quadShape([-0.36, 0.615], [0.36, 0.615], [0.33, 0.675], [-0.33, 0.675]), { bars: 1, bar: CHROME, n: 6, barW: 0.25 });
    grille(B, quadShape([-0.56, 0.27], [0.56, 0.27], [0.47, 0.46], [-0.47, 0.46]), { bars: 3, bar: BLACK, n: 8, barW: 0.18, surround: BLACK });
    if (near) plateOn(B, -1, 0.37);
  }
  // Tail lamps on the deck corners, wrapping onto the quarters.
  lamp(B, 'rear', quadShape([0.47, 0.79], [0.77, 0.78], [0.77, 0.92], [0.42, 0.915]), TAIL, { n: 4 });
  if (!far) decal(B, 'side', quadShape([2.0, 0.79], [2.21, 0.79], [2.21, 0.915], [2.04, 0.915]), near ? 3 : 1, 1, TAIL, 0.008, true);
  decal(B, 'rear', rectShape(0.5, 0.62, 0.8, 0.835), 1, 1, REVERSE, near ? 0.013 : 0.006, true);
  if (!far) decal(B, 'rear', quadShape([-0.6, 0.27], [0.6, 0.27], [0.62, 0.36], [-0.62, 0.36]), near ? 4 : 1, 1, BLACK, 0.004);
  if (near) {
    frame(B, 'rear', -0.45, 0.45, 0.74, 0.99, 0.005, SEAM, 0.003);
    plateOn(B, 1, 0.8, 0.02);
    for (const side of [1, -1]) decal(B, 'rear', rectShape(side * 0.7 - 0.05, side * 0.7 + 0.05, 0.42, 0.44), 1, 1, REFLECTOR, 0.006);
    tailpipe(B, -0.5, 0.25);
  }
  // Centre stop lamp at the top of the backlight.
  decal(B, 'top', rectShape(-0.15, 0.15, 0.86, 0.9), 1, 1, STOP, 0.006);
  sideParts(B, { mirror: { at: [0.82, 1.0, -0.86], size: [0.17, 0.12, 0.07] }, handles: [[-0.18, 0.88], [0.78, 0.895]], wiper: [0.55, 0.55], fuel: [1.32, 0.86], fin: 0.74 });
}

// ---------- shared dressing for the road fleet ----------

/** A variant derived from another: shallow overrides, with the nose and tail merged. */
function derive(base, over) {
  const S = { ...base, ...over, ready: false };
  if (base.front !== 'flat' && over.front && over.front !== 'flat') S.front = { ...base.front, ...over.front };
  if (base.rear !== 'flat' && over.rear && over.rear !== 'flat') S.rear = { ...base.rear, ...over.rear };
  return S;
}
const zScale = (points, k) => points.map(([z, y]) => [z * k, y]);
const PAINT_BANDS = (lower) => [UNDER, lower, lower, lower, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT];

/** An axis-aligned block whose faces join the probe, so lamps and handles can be laid on it. */
function block(B, [x0, x1], [y0, y1], [z0, z1], shade, opts = {}) {
  const { m, probe } = B;
  const faces = [
    [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]],
    [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0]],
    [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]],
    [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0]],
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]],
    [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]],
  ];
  faces.forEach(([a, b, c, d, n], k) => {
    if (opts.skip?.includes(k)) return;
    m.quad(a, b, c, d, opts.faces?.[k] ?? shade, n);
    if (opts.probe !== false) {
      probe.add(a, b, c);
      probe.add(a, c, d);
    }
  });
}
/** A block on both sides: x0..x1 on the right and its mirror. */
const blocks = (B, [x0, x1], ys, zs, shade, opts) => {
  block(B, [x0, x1], ys, zs, shade, opts);
  block(B, [-x1, -x0], ys, zs, shade, opts && opts.faces ? { ...opts, faces: [opts.faces[1], opts.faces[0], ...opts.faces.slice(2)] } : opts);
};

/** Roof rails on feet, following the roof `h` above it. Returns the rail tops. */
function roofRails(B, { x, z0, z1, h }, shade = BLACK) {
  const { m, probe, S } = B;
  const n = S.lod === 'near' ? 6 : 3;
  const pts = [];
  for (let k = 0; k <= n; k++) {
    const z = lerp(z0, z1, k / n),
      t = probe.top(x, z);
    pts.push([x, (t ? t.p[1] : S.H - 0.08) + h, z]);
  }
  for (const sd of [1, -1]) {
    const f = (p) => [sd * p[0], p[1], p[2]];
    for (let k = 0; k < n; k++) m.beam(f(pts[k]), f(pts[k + 1]), 0.016, 0.016, shade, 4);
    for (const k of [0, n]) m.beam(f(pts[k]), f([x, pts[k][1] - h - 0.01, pts[k][2] + (k ? -0.04 : 0.04)]), 0.024, 0.02, shade, 4);
  }
  return pts;
}

/** Recovery boards on two crossbars (finish 9: drawn only on the trail trim). Exactly 64 triangles. */
function trailKit(B, y) {
  const { m } = B;
  for (const z of [0.05, 1.3]) m.box(1.24, 0.025, 0.07, 0, y + 0.028, z, TRAIL_METAL);
  for (const sd of [1, -1]) {
    m.box(0.36, 0.02, 1.4, sd * 0.31, y + 0.047, 0.675, TRAIL_BOARD);
    for (let k = 0; k < 4; k++) {
      const z = 0.08 + k * 0.33,
        x0 = sd * 0.31 - 0.15,
        x1 = sd * 0.31 + 0.15,
        yy = y + 0.058;
      m.quad([x0, yy, z], [x0, yy, z + 0.06], [x1, yy, z + 0.06], [x1, yy, z], TRAIL_METAL, [0, 1, 0]);
    }
  }
}

/** Light bar, push bar and spotlight for the patrol car. */
function policeKit(B) {
  const { m, S, probe } = B;
  const far = S.lod === 'far',
    near = S.lod === 'near';
  const z = 0.2,
    t = probe.top(0, z),
    y = t ? t.p[1] : 1.44;
  m.box(1.3, 0.035, 0.3, 0, y + 0.03, z, BLACK);
  for (const [x, c] of [[-0.33, POLICE_RED], [0.33, POLICE_BLUE]]) m.box(0.6, 0.06, 0.25, x, y + 0.077, z, c);
  S.glows = [[-0.33, y + 0.077, z, 0.6, 0.06, 0.25, 'red'], [0.33, y + 0.077, z, 0.6, 0.06, 0.25, 'blue']];
  if (far) return;
  for (const sd of [1, -1]) m.box(0.06, 0.03, 0.12, sd * 0.56, y + 0.005, z, BLACK);
  const h = probe.end(0, 0.55, -1, B.zNose),
    zf = (h ? h.p[2] : B.zNose) - 0.04;
  for (const sd of [1, -1]) m.box(0.05, 0.42, 0.05, sd * 0.3, 0.52, zf, BLACK);
  for (const yy of [0.4, 0.68]) m.box(0.72, 0.05, 0.05, 0, yy, zf - 0.008, BLACK);
  if (!near) return;
  // Pillar spotlight on the driver's side, and two roof antennas.
  const s = probe.side(-0.95, 1.02);
  const x = -(s ? s.p[0] : 0.85) - 0.04;
  m.beam([x + 0.04, 1.02, -0.95], [x, 1.03, -0.95], 0.012, 0.012, BLACK, 4);
  m.beam([x, 1.03, -0.98], [x, 1.03, -0.86], 0.05, 0.045, CHROME, 8);
  for (const zz of [0.55, 0.75]) {
    const r = probe.top(0.1, zz);
    if (r) m.beam(r.p, add(r.p, [0, 0.09, 0.02]), 0.006, 0.003, BLACK, 3);
  }
}

/**
 * LED graphics inside a lamp: a smoked inner panel over the lens leaves only a thin lit outline (a C or an L),
 * with optional light-guide bars across it. `led` is {u: [u0, u1], v: [v0, v1], bars, shade}.
 */
function ledLamp(B, axis, shape, led) {
  const [u0, u1] = led.u ?? [0.16, 0.86],
    [v0, v1] = led.v ?? [0.28, 0.74];
  const inner = (u, v) => shape(lerp(u0, u1, u), lerp(v0, v1, v));
  decal(B, axis, inner, 3, 1, led.shade ?? SMOKE, 0.011, true);
  for (let k = 1; k <= (led.bars ?? 0); k++) {
    const v = k / ((led.bars ?? 0) + 1);
    decal(B, axis, (u, w) => inner(u, v + (w - 0.5) * 0.12), 3, 1, led.lens ?? TAIL, 0.013, true);
  }
}

/** Generic fascias, lamps and side parts from a variant's `look`. */
function dressCar(B) {
  const { S } = B;
  const D = S.look,
    near = S.lod === 'near',
    far = S.lod === 'far';
  lamp(B, 'front', quadShape(...D.head), HEAD, { n: 5, bezelShade: D.bezel ?? BLACK });
  if (near && D.drl) decal(B, 'front', quadShape(...D.drl), 4, 1, DRL, 0.012, true);
  if (near && D.fog) decal(B, 'front', (u, v) => [D.fog[0] + D.fog[2] * Math.cos(u * TAU) * v, D.fog[1] + D.fog[2] * Math.sin(u * TAU) * v], 10, 1, DRL, 0.008, true);
  if (!far) {
    for (const g of D.grilles) grille(B, quadShape(...g.shape), g);
    if (near) plateOn(B, -1, D.plate[0]);
  }
  if (!far && D.headWrap) decal(B, 'side', quadShape(...D.headWrap), near ? 3 : 1, 1, HEAD, 0.008, true);
  lamp(B, 'rear', quadShape(...D.tail), TAIL, { n: 4 });
  if (near && D.led) ledLamp(B, 'rear', quadShape(...D.tail), D.led);
  if (near && D.ledHead) ledLamp(B, 'front', quadShape(...D.head), D.ledHead);
  if (!far && D.tailWrap) decal(B, 'side', quadShape(...D.tailWrap), near ? 3 : 1, 1, TAIL, 0.008, true);
  if (!far && D.tailBar) decal(B, 'rear', rectShape(...D.tailBar), near ? 6 : 2, 1, TAIL, 0.006);
  decal(B, 'rear', rectShape(...D.reverse), 1, 1, REVERSE, near ? 0.013 : 0.006, true);
  if (!far && D.rearLower) decal(B, 'rear', quadShape(...D.rearLower), near ? 4 : 1, 1, D.rearLowerShade ?? BLACK, 0.004);
  if (near) {
    if (D.trunk) frame(B, 'rear', ...D.trunk, 0.005, SEAM, 0.003);
    if (D.plate[1] !== null) plateOn(B, 1, D.plate[1], D.plate[2] ?? 0);
    for (const x of D.pipes ?? []) tailpipe(B, x, D.pipeY ?? 0.27, 0.036);
    if (D.moulding) decal(B, 'side', rectShape(...D.moulding), 10, 1, BLACK, 0.006, true);
    if (D.reflectors) for (const sd of [1, -1]) decal(B, 'rear', rectShape(sd * D.reflectors[0] - 0.05, sd * D.reflectors[0] + 0.05, D.reflectors[1], D.reflectors[1] + 0.02), 1, 1, REFLECTOR, 0.006);
    if (D.rearWiper) {
      const a = B.probe.end(0.02, D.rearWiper[0], 1, B.zTail),
        b = B.probe.end(0.42, D.rearWiper[1], 1, B.zTail);
      if (a && b) B.m.beam(add(a.p, [0, 0, 0.015]), add(b.p, [0, 0, 0.012]), 0.008, 0.007, BLACK, 4);
    }
  }
  const chY = D.chmsl?.[1] === 'auto' ? curve(S.top)(S.z1) - 0.05 : D.chmsl?.[1];
  if (D.chmsl?.[0] === 'top') decal(B, 'top', rectShape(-0.15, 0.15, chY, chY + 0.04), 1, 1, STOP, 0.006);
  else if (D.chmsl) decal(B, 'rear', rectShape(-0.15, 0.15, chY, chY + 0.025), 1, 1, STOP, near ? 0.01 : 0.006);
  if (D.rails && !far) roofRails(B, D.rails, D.railShade ?? BLACK);
  if (D.kit) trailKit(B, B.probe.top(0, 0.6)?.p[1] ?? S.H - 0.08);
  sideParts(B, D.side);
  D.extra?.(B);
}

// Modern (2015-2023) sedans: a low, sloping hood, a laid-back windscreen running into a fastback roof, a short
// high deck, rounded corners in plan, wheels filling tight arches, slim swept lamps and a small upper grille.
const COMPACT = {
  name: 'compact', kind: 'car', L: 4.63, W: 1.8, H: 1.435,
  axles: [-1.39, 1.31], arch: { r: 0.356, y: 0.33 }, tyre: { r: 0.318, w: 0.225 }, wheelStyle: 'split',
  under: [[-2.3, 0.2], [-1.85, 0.16], [-1.1, 0.15], [1.0, 0.155], [1.75, 0.22], [2.3, 0.3]],
  sill: [[-2.3, 0.27], [-1.1, 0.27], [1.0, 0.28], [2.3, 0.4]],
  top: [[-2.17, 0.715], [-2.0, 0.765], [-1.75, 0.815], [-1.45, 0.86], [-1.15, 0.895], [-0.97, 0.915], [-0.92, 0.925],
    [-0.62, 1.085], [-0.34, 1.245], [-0.12, 1.355], [0.08, 1.413], [0.32, 1.435], [0.58, 1.422], [0.8, 1.385],
    [1.05, 1.29], [1.3, 1.17], [1.55, 1.07], [1.68, 1.048], [1.92, 1.05], [2.17, 1.03]],
  belt: [[-0.95, 0.925], [0.9, 0.995], [1.65, 1.04]],
  crown: { hood: 0.055, screen: 0.11, roof: 0.075, back: 0.09 },
  cowl: -0.94, roofFront: -0.04, roofRear: 0.82, deck: 1.66,
  tumble: 0.44, taper: [0.17, 0.12], haunch: [0.008, 0.02], shoulder: 0.085, roofEdge: 0.065,
  side: [0.078, 0.066, 0.024, 0.006, 0, 0.03, 0.054],
  front: { r: 0.17, ry: 0.5, bow: 0.13, cy: 0.48, blend: 0.5, rows: [0.22, 0.23, 0.33, 0.46, 0.58, 0.665],
    rake: [0.2, 0.18, 0.14, 0.1, 0.05, 0.015, 0, 0, 0.035, 0.11, 0.15, 0.16, 0.16, 0.16],
    bands: [UNDER, BLACK, BLACK, BLACK, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT] },
  rear: { r: 0.15, ry: 0.5, bow: 0.09, cy: 0.66, blend: 0.45, rows: [0.3, 0.31, 0.44, 0.62, 0.8, 0.93],
    rake: [0.16, 0.14, 0.1, 0.06, 0.025, 0.005, 0, 0.005, 0.025, 0.055, 0.075, 0.075, 0.075, 0.075],
    bands: [UNDER, BLACK, BLACK, BLACK, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT] },
  windows: [[-0.9, -0.06, 'front'], [0.04, 0.76, 'rear'], [0.84, 1.08, 'quarter']],
  doors: [[-0.96, -0.01], [-0.003, 0.95]],
  pillar: () => BLACK, frame: BLACK, beltTrim: BLACK,
  sunroof: [-0.02, 0.55],
  seats: { front: 0.04, rear: 0.86, cushion: 0.44, floor: 0.28, half: 0.71 },
  dress: dressCar,
  look: {
    head: [[0.4, 0.615], [0.8, 0.645], [0.8, 0.712], [0.47, 0.676]],
    drl: [[0.47, 0.668], [0.79, 0.702], [0.79, 0.711], [0.47, 0.677]],
    headWrap: [[-2.2, 0.645], [-2.06, 0.66], [-2.04, 0.71], [-2.18, 0.712]],
    grilles: [{ shape: [[-0.34, 0.6], [0.34, 0.6], [0.3, 0.66], [-0.3, 0.66]], bars: 1, bar: CHROME, barW: 0.22, n: 6 },
      { shape: [[-0.52, 0.26], [0.52, 0.26], [0.42, 0.5], [-0.42, 0.5]], n: 8 },
      { shape: [[0.56, 0.28], [0.74, 0.3], [0.72, 0.44], [0.6, 0.44]], n: 2 },
      { shape: [[-0.74, 0.3], [-0.56, 0.28], [-0.6, 0.44], [-0.72, 0.44]], n: 2 }],
    plate: [0.32, 0.7, 0.02],
    tail: [[0.44, 0.79], [0.8, 0.78], [0.79, 0.895], [0.38, 0.91]],
    led: { u: [0.14, 0.9], v: [0.32, 0.68] },
    tailWrap: [[2.02, 0.78], [2.2, 0.785], [2.2, 0.895], [2.06, 0.9]],
    tailBar: [-0.4, 0.4, 0.878, 0.892],
    reverse: [0.5, 0.62, 0.8, 0.82],
    rearLower: [[-0.62, 0.24], [0.62, 0.24], [0.66, 0.33], [-0.66, 0.33]],
    trunk: [-0.5, 0.5, 0.64, 0.925],
    pipes: [-0.48],
    reflectors: [0.72, 0.4],
    chmsl: ['top', 0.97],
    side: { mirror: { at: [0.84, 0.98, -0.82], size: [0.17, 0.11, 0.07] }, handles: [[-0.2, 0.895], [0.72, 0.92]], wiper: [0.56, 0.56], fuel: [1.36, 0.88], fin: 0.72 },
  },
};

const MIDSIZE = derive(COMPACT, {
  name: 'midsize', L: 4.9, W: 1.85, H: 1.445,
  axles: [-1.46, 1.38], arch: { r: 0.372, y: 0.345 }, tyre: { r: 0.335, w: 0.235 }, wheelStyle: 'sport',
  under: [[-2.45, 0.2], [-1.95, 0.16], [-1.15, 0.15], [1.05, 0.155], [1.85, 0.22], [2.45, 0.31]],
  sill: [[-2.45, 0.27], [-1.15, 0.27], [1.05, 0.28], [2.45, 0.41]],
  top: [[-2.3, 0.7], [-2.1, 0.755], [-1.85, 0.805], [-1.5, 0.855], [-1.2, 0.89], [-1.0, 0.91], [-0.95, 0.92],
    [-0.62, 1.1], [-0.32, 1.27], [-0.1, 1.37], [0.12, 1.425], [0.4, 1.445], [0.68, 1.428], [0.9, 1.385],
    [1.15, 1.28], [1.42, 1.155], [1.7, 1.06], [1.82, 1.045], [2.1, 1.045], [2.3, 1.02]],
  belt: [[-0.98, 0.92], [0.95, 0.99], [1.8, 1.04]],
  cowl: -0.97, roofFront: -0.02, roofRear: 0.92, deck: 1.8,
  taper: [0.17, 0.12],
  windows: [[-0.93, -0.04, 'front'], [0.06, 0.82, 'rear'], [0.9, 1.18, 'quarter']],
  doors: [[-0.99, 0.01], [0.017, 1.0]],
  sunroof: [0.0, 0.62],
  seats: { front: 0.06, rear: 0.94, cushion: 0.44, floor: 0.28, half: 0.73 },
  look: {
    ...COMPACT.look,
    head: [[0.42, 0.62], [0.83, 0.655], [0.83, 0.715], [0.5, 0.682]],
    drl: [[0.5, 0.674], [0.82, 0.706], [0.82, 0.714], [0.5, 0.682]],
    headWrap: [[-2.34, 0.655], [-2.18, 0.668], [-2.16, 0.714], [-2.32, 0.716]],
    grilles: [{ shape: [[-0.4, 0.58], [0.4, 0.58], [0.34, 0.665], [-0.34, 0.665]], bars: 1, bar: CHROME, barW: 0.2, surround: CHROME, n: 6 },
      { shape: [[-0.56, 0.26], [0.56, 0.26], [0.46, 0.52], [-0.46, 0.52]], n: 5, bars: 1, bar: BLACK, barW: 0.2 },
      { shape: [[0.6, 0.28], [0.78, 0.3], [0.76, 0.44], [0.64, 0.44]], n: 2 },
      { shape: [[-0.78, 0.3], [-0.6, 0.28], [-0.64, 0.44], [-0.76, 0.44]], n: 2 }],
    plate: [0.32, 0.7, 0.02],
    tail: [[0.4, 0.8], [0.84, 0.79], [0.83, 0.89], [0.34, 0.905]],
    led: { u: [0.1, 0.92], v: [0.34, 0.66], bars: 1 },
    tailWrap: [[2.14, 0.79], [2.34, 0.795], [2.34, 0.89], [2.18, 0.895]],
    tailBar: [-0.36, 0.36, 0.875, 0.89],
    reverse: [0.46, 0.58, 0.81, 0.83],
    rearLower: [[-0.66, 0.24], [0.66, 0.24], [0.7, 0.34], [-0.7, 0.34]],
    trunk: [-0.52, 0.52, 0.64, 0.925],
    pipes: [-0.52, 0.52],
    chmsl: ['top', 1.06],
    side: { mirror: { at: [0.88, 0.975, -0.85], size: [0.17, 0.11, 0.07] }, handles: [[-0.18, 0.9], [0.76, 0.925]], wiper: [0.58, 0.58], fuel: [1.46, 0.88], fin: 0.82 },
  },
});

// Toyota Corolla Hatchback: the compact nose and cabin shortened into a five-door hatch.
const HATCHBACK = derive(COMPACT, {
  name: 'hatchback', kind: 'car', L: 4.37, W: 1.79, H: 1.46,
  axles: [-1.31, 1.33], arch: { r: 0.35, y: 0.325 }, tyre: { r: 0.318, w: 0.215 }, wheelStyle: 'split',
  under: [[-2.17, 0.2], [-1.75, 0.16], [-1.05, 0.15], [1.02, 0.155], [1.75, 0.22], [2.17, 0.3]],
  sill: [[-2.17, 0.27], [-1.05, 0.27], [1.02, 0.28], [2.17, 0.4]],
  top: [[-2.05, 0.72], [-1.88, 0.77], [-1.62, 0.82], [-1.32, 0.865], [-1.04, 0.9], [-0.9, 0.92], [-0.85, 0.93],
    [-0.54, 1.1], [-0.26, 1.27], [-0.04, 1.38], [0.16, 1.435], [0.4, 1.46], [0.72, 1.445], [1.14, 1.4],
    [1.52, 1.32], [1.78, 1.18], [1.93, 1.07], [2.02, 1.0], [2.1, 0.95]],
  belt: [[-0.88, 0.93], [0.9, 1.0], [1.82, 1.1]],
  cowl: -0.88, roofFront: 0.04, roofRear: 1.7, deck: null, hatch: true,
  tumble: 0.42, taper: [0.16, 0.11],
  rear: { r: 0.14, ry: 0.48, bow: 0.06, cy: 0.7, blend: 0.45, rows: [0.3, 0.31, 0.44, 0.62, 0.8, 0.93],
    rake: [0.15, 0.13, 0.09, 0.055, 0.025, 0.008, 0, 0.005, 0.02, 0.045, 0.07, 0.08, 0.085, 0.085],
    bands: [UNDER, BLACK, BLACK, BLACK, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT] },
  windows: [[-0.84, 0.02, 'front'], [0.1, 0.82, 'rear'], [0.9, 1.62, 'quarter']],
  doors: [[-0.9, 0.04], [0.047, 0.98]],
  sunroof: null,
  seats: { ...COMPACT.seats, front: 0.05, rear: 0.86 },
  look: {
    ...COMPACT.look,
    tail: [[0.46, 0.86], [0.8, 0.86], [0.79, 0.98], [0.42, 0.99]],
    tailWrap: [[1.86, 0.86], [2.05, 0.86], [2.04, 0.98], [1.88, 0.99]],
    tailBar: [-0.38, 0.38, 0.948, 0.962],
    reverse: [0.52, 0.64, 0.79, 0.82],
    rearLower: [[-0.62, 0.24], [0.62, 0.24], [0.66, 0.33], [-0.66, 0.33]],
    trunk: [-0.48, 0.48, 0.62, 0.92],
    pipes: [-0.5], reflectors: [0.72, 0.4], chmsl: ['rear', 1.1],
    rearWiper: [1.05, 1.13],
    side: { ...COMPACT.look.side, mirror: { at: [0.84, 0.98, -0.78], size: [0.17, 0.11, 0.07] }, handles: [[-0.2, 0.9], [0.72, 0.94]], fuel: [1.32, 0.9], fin: 0.76 },
  },
});

// Tesla Model 3: the midsize sedan shortened around a smooth, grille-free nose and a glass roof.
const EVSEDAN = derive(MIDSIZE, {
  name: 'evsedan', kind: 'car', L: 4.72, W: 1.85, H: 1.44,
  axles: [-1.42, 1.46], arch: { r: 0.365, y: 0.34 }, tyre: { r: 0.333, w: 0.235 }, wheelStyle: 'sport',
  under: [[-2.36, 0.2], [-1.9, 0.16], [-1.1, 0.15], [1.05, 0.155], [1.8, 0.22], [2.36, 0.3]],
  sill: [[-2.36, 0.27], [-1.1, 0.27], [1.05, 0.28], [2.36, 0.4]],
  top: [[-2.21, 0.7], [-2.02, 0.76], [-1.78, 0.81], [-1.45, 0.855], [-1.16, 0.89], [-0.95, 0.91], [-0.9, 0.92],
    [-0.58, 1.1], [-0.28, 1.27], [-0.06, 1.37], [0.16, 1.425], [0.44, 1.44], [0.72, 1.42], [0.94, 1.38],
    [1.18, 1.28], [1.44, 1.16], [1.7, 1.07], [1.82, 1.05], [2.04, 1.045], [2.21, 1.02]],
  belt: [[-0.93, 0.92], [0.95, 0.99], [1.78, 1.04]],
  cowl: -0.92, roofFront: 0.02, roofRear: 0.96, deck: 1.78,
  windows: [[-0.88, 0.0, 'front'], [0.08, 0.86, 'rear'], [0.94, 1.22, 'quarter']],
  doors: [[-0.95, 0.04], [0.047, 1.04]],
  sunroof: [0.02, 0.66],
  seats: { ...MIDSIZE.seats, front: 0.04, rear: 0.94 },
  look: {
    ...MIDSIZE.look,
    head: [[0.43, 0.63], [0.84, 0.655], [0.84, 0.71], [0.5, 0.69]],
    drl: [[0.5, 0.682], [0.83, 0.704], [0.83, 0.712], [0.5, 0.69]],
    headWrap: [[-2.2, 0.66], [-2.04, 0.672], [-2.02, 0.712], [-2.18, 0.714]],
    grilles: [{ shape: [[-0.56, 0.27], [0.56, 0.27], [0.46, 0.46], [-0.46, 0.46]], n: 8, surround: BLACK }],
    plate: [0.36, 0.72, 0.02],
    tail: [[0.42, 0.8], [0.84, 0.79], [0.83, 0.89], [0.36, 0.905]],
    tailWrap: [[2.02, 0.79], [2.22, 0.795], [2.22, 0.89], [2.06, 0.895]],
    tailBar: [-0.36, 0.36, 0.875, 0.89],
    reverse: [0.48, 0.6, 0.8, 0.825],
    rearLower: [[-0.66, 0.24], [0.66, 0.24], [0.7, 0.34], [-0.7, 0.34]],
    trunk: [-0.52, 0.52, 0.64, 0.925],
    pipes: [], reflectors: [0.72, 0.4], chmsl: ['top', 1.08],
    side: { ...MIDSIZE.look.side, mirror: { at: [0.88, 0.975, -0.82], size: [0.17, 0.11, 0.07] }, handles: [[-0.16, 0.9], [0.76, 0.925]], fuel: null, fin: 0.84 },
  },
});

const SEDAN2000 = derive(LEGACY, {
  name: 'sedan2000', L: 4.85, W: 1.83, H: 1.46,
  axles: [-1.42, 1.34], arch: { r: 0.395, y: 0.34 }, tyre: { r: 0.338, w: 0.225 }, wheelStyle: 'hubcap',
  under: [[-2.42, 0.24], [-1.9, 0.18], [-1.1, 0.16], [1.0, 0.165], [1.8, 0.25], [2.42, 0.34]],
  sill: [[-2.42, 0.3], [-1.1, 0.3], [1.0, 0.31], [2.42, 0.42]],
  top: [[-2.24, 0.74], [-1.9, 0.8], [-1.45, 0.85], [-1.0, 0.91], [-0.95, 0.93], [-0.6, 1.16], [-0.22, 1.42], [0, 1.455], [0.4, 1.46], [0.82, 1.43], [0.95, 1.36], [1.18, 1.18], [1.4, 1.03], [1.6, 1.02], [2.0, 1.005], [2.24, 0.98]],
  belt: [[-0.97, 0.92], [0.9, 0.95], [1.4, 0.97]],
  crown: { hood: 0.05, screen: 0.08, roof: 0.05, back: 0.06 },
  cowl: -0.97, roofFront: -0.2, roofRear: 0.9, deck: 1.4,
  tumble: 0.3, taper: [0.1, 0.07], haunch: [0.006, 0.008], shoulder: 0.06,
  front: { r: 0.14, bow: 0.08, cy: 0.52, rows: [0.26, 0.27, 0.36, 0.5, 0.6, 0.7] },
  rear: { r: 0.13, bow: 0.06, cy: 0.66, rows: [0.34, 0.35, 0.47, 0.62, 0.78, 0.9] },
  windows: [[-0.93, -0.17, 'front'], [-0.12, 0.6, 'rear'], [0.64, 0.86, 'quarter']],
  doors: [[-0.98, -0.12], [-0.113, 0.66]],
  sunroof: null,
  seats: { front: -0.05, rear: 0.78, cushion: 0.46, floor: 0.3, half: 0.7 },
  dress: dressCar,
  look: {
    head: [[0.44, 0.59], [0.74, 0.58], [0.73, 0.71], [0.47, 0.72]],
    bezel: CHROME,
    fog: [0.6, 0.36, 0.04],
    grilles: [{ shape: [[-0.36, 0.58], [0.36, 0.58], [0.34, 0.7], [-0.34, 0.7]], bars: 2, bar: CHROME, barW: 0.35, surround: CHROME, n: 6 },
      { shape: [[-0.45, 0.3], [0.45, 0.3], [0.42, 0.4], [-0.42, 0.4]], n: 6 }],
    plate: [0.46, 0.82, 0.02],
    tail: [[0.46, 0.74], [0.78, 0.74], [0.77, 0.92], [0.5, 0.92]],
    tailWrap: [[2.02, 0.74], [2.2, 0.74], [2.2, 0.9], [2.05, 0.92]],
    reverse: [0.52, 0.64, 0.75, 0.79],
    rearLower: [[-0.7, 0.3], [0.7, 0.3], [0.72, 0.38], [-0.72, 0.38]], rearLowerShade: CLAD,
    trunk: [-0.46, 0.46, 0.72, 0.99],
    pipes: [-0.55],
    moulding: [-1.6, 1.9, 0.54, 0.575],
    reflectors: [0.68, 0.42],
    chmsl: ['top', 0.93],
    side: { mirror: { at: [0.82, 0.98, -0.8], size: [0.15, 0.11, 0.065] }, handles: [[-0.3, 0.85], [0.47, 0.86]], wiper: [0.56, 0.56], fuel: [1.28, 0.84] },
  },
});

const POLICE = derive(MIDSIZE, {
  name: 'police', kind: 'police', H: 1.56, wheelStyle: 'steel', sunroof: null, merge: 0.028,
  body: POLICE_BLACK, roof: LIVERY_WHITE,
  bodyAt: (a, z) => (z > MIDSIZE.doors[0][0] && z < MIDSIZE.doors[1][1] && a >= 3 ? LIVERY_WHITE : POLICE_BLACK),
  // The push bar covers the corner vents; the light bar and kit pay for them in the near budget.
  look: { ...MIDSIZE.look, grilles: MIDSIZE.look.grilles.slice(0, 2), led: { ...MIDSIZE.look.led, bars: 0 }, extra: policeKit, fog: null, side: { ...MIDSIZE.look.side, fin: null } },
});

// Modern crossovers and SUVs: a high hood sloping to a short nose, a raked windscreen and D-pillar, a rising
// beltline, black cladding over the arches and sills, slim lamps and a modest upper grille over a wide lower one.
const MIDSUV = {
  name: 'midsuv', kind: 'suv', L: 4.95, W: 1.97, H: 1.76,
  axles: [-1.5, 1.37], arch: { r: 0.42, y: 0.4 }, tyre: { r: 0.378, w: 0.255 }, wheelStyle: 'trail',
  under: [[-2.47, 0.4], [-2.0, 0.28], [-1.4, 0.22], [1.25, 0.22], [1.9, 0.3], [2.47, 0.42]],
  sill: [[-2.47, 0.44], [-1.3, 0.42], [1.2, 0.42], [2.47, 0.5]],
  top: [[-2.36, 1.0], [-2.15, 1.06], [-1.8, 1.1], [-1.45, 1.13], [-1.18, 1.15], [-1.12, 1.16], [-0.8, 1.37], [-0.5, 1.55],
    [-0.3, 1.625], [0, 1.67], [0.6, 1.7], [1.4, 1.695], [1.9, 1.675], [2.2, 1.64], [2.4, 1.58]],
  belt: [[-1.15, 1.13], [0.9, 1.17], [2.0, 1.24]],
  crown: { hood: 0.045, screen: 0.1, roof: 0.06, back: 0.07 },
  cowl: -1.14, roofFront: -0.24, roofRear: 2.15, deck: null, hatch: true,
  tumble: 0.3, taper: [0.15, 0.08], haunch: [0.01, 0.016], shoulder: 0.09, roofEdge: 0.065,
  side: [0.072, 0.062, 0.022, 0.004, 0, 0.026, 0.05],
  front: { r: 0.17, ry: 0.5, bow: 0.1, cy: 0.8, blend: 0.55, rows: [0.4, 0.41, 0.52, 0.7, 0.86, 0.97],
    rake: [0.18, 0.15, 0.1, 0.06, 0.025, 0.01, 0, 0, 0.03, 0.1, 0.13, 0.14, 0.14, 0.14], bands: PAINT_BANDS(CLAD) },
  rear: { r: 0.13, ry: 0.55, bow: 0.05, cy: 0.95, blend: 0.4, rows: [0.44, 0.45, 0.58, 0.74, 0.9, 1.05],
    rake: [0.12, 0.1, 0.06, 0.035, 0.015, 0.005, 0, 0, 0.015, 0.05, 0.13, 0.17, 0.19, 0.19],
    bands: [UNDER, CLAD, CLAD, CLAD, PAINT, PAINT, PAINT, PAINT, PAINT, GLASS, PAINT, PAINT, PAINT] },
  windows: [[-1.08, -0.3, 'front'], [-0.22, 0.68, 'rear'], [0.76, 1.95, 'quarter']],
  doors: [[-1.13, -0.26], [-0.253, 0.74]],
  pillar: () => BLACK, frame: BLACK, beltTrim: BLACK, rocker: CLAD,
  flare: { out: 0.018, width: 0.045, shade: CLAD },
  sunroof: [-0.2, 0.5],
  seats: { front: -0.05, rear: 0.85, cushion: 0.68, floor: 0.5, half: 0.76 },
  dress: dressCar,
  look: {
    head: [[0.46, 0.88], [0.86, 0.9], [0.86, 0.97], [0.52, 0.955]],
    drl: [[0.52, 0.947], [0.85, 0.96], [0.85, 0.97], [0.52, 0.957]],
    headWrap: [[-2.42, 0.9], [-2.26, 0.91], [-2.24, 0.97], [-2.4, 0.972]],
    fog: [0.7, 0.52, 0.035],
    grilles: [{ shape: [[-0.46, 0.66], [0.46, 0.66], [0.44, 0.94], [-0.44, 0.94]], bars: 2, bar: CHROME, barW: 0.22, surround: CHROME, n: 8 },
      { shape: [[-0.6, 0.44], [0.6, 0.44], [0.54, 0.58], [-0.54, 0.58]], n: 6, surround: CLAD }],
    plate: [0.53, 0.84, 0],
    tail: [[0.54, 1.02], [0.86, 1.02], [0.85, 1.12], [0.5, 1.13]],
    led: { u: [0.12, 0.9], v: [0.32, 0.68] },
    tailWrap: [[2.2, 1.02], [2.38, 1.02], [2.37, 1.12], [2.22, 1.13]],
    tailBar: [-0.5, 0.5, 1.1, 1.115],
    reverse: [0.62, 0.74, 0.97, 0.995],
    rearLower: [[-0.7, 0.46], [0.7, 0.46], [0.72, 0.58], [-0.72, 0.58]], rearLowerShade: CLAD,
    trunk: [-0.6, 0.6, 0.66, 1.58],
    pipes: [-0.55, 0.55], pipeY: 0.38,
    reflectors: [0.74, 0.62],
    chmsl: ['rear', 'auto'],
    rearWiper: [1.24, 1.32],
    rails: { x: 0.62, z0: -0.1, z1: 1.95, h: 0.03 }, kit: true,
    side: { mirror: { at: [0.94, 1.19, -0.98], size: [0.19, 0.13, 0.08] }, handles: [[-0.44, 1.08], [0.56, 1.11]], wiper: [0.62, 0.62], fuel: [1.7, 1.04], marker: { y: 0.74, yr: 0.86 } },
  },
};

const CROSSOVER = derive(MIDSUV, {
  name: 'crossover', L: 4.6, W: 1.86, H: 1.69,
  axles: [-1.39, 1.3], arch: { r: 0.4, y: 0.385 }, tyre: { r: 0.362, w: 0.235 }, wheelStyle: 'blade',
  under: [[-2.3, 0.37], [-1.85, 0.26], [-1.3, 0.2], [1.15, 0.2], [1.75, 0.28], [2.3, 0.4]],
  sill: [[-2.3, 0.41], [-1.2, 0.39], [1.1, 0.39], [2.3, 0.48]],
  top: [[-2.2, 0.9], [-1.95, 0.965], [-1.6, 1.015], [-1.25, 1.05], [-1.02, 1.07], [-0.97, 1.08], [-0.62, 1.3], [-0.3, 1.5],
    [-0.08, 1.6], [0.2, 1.66], [0.6, 1.69], [1.1, 1.685], [1.55, 1.655], [1.9, 1.6], [2.12, 1.52], [2.24, 1.44]],
  belt: [[-1.0, 1.06], [0.9, 1.1], [1.85, 1.2]],
  cowl: -0.98, roofFront: -0.1, roofRear: 1.9,
  tumble: 0.34, taper: [0.15, 0.09],
  front: { cy: 0.72, rows: [0.36, 0.37, 0.48, 0.64, 0.78, 0.87] },
  rear: { cy: 0.92, rows: [0.4, 0.41, 0.54, 0.7, 0.86, 1.0], rake: [0.12, 0.1, 0.06, 0.035, 0.015, 0.005, 0, 0, 0.02, 0.07, 0.19, 0.25, 0.27, 0.27] },
  windows: [[-0.94, -0.16, 'front'], [-0.08, 0.68, 'rear'], [0.76, 1.6, 'quarter']],
  doors: [[-0.99, -0.12], [-0.113, 0.74]],
  sunroof: [-0.05, 0.5],
  seats: { front: 0.0, rear: 0.8, cushion: 0.64, floor: 0.46, half: 0.74 },
  look: {
    ...MIDSUV.look,
    head: [[0.44, 0.8], [0.83, 0.835], [0.83, 0.885], [0.5, 0.86]],
    drl: [[0.5, 0.852], [0.82, 0.874], [0.82, 0.884], [0.5, 0.862]],
    headWrap: [[-2.25, 0.835], [-2.1, 0.845], [-2.08, 0.888], [-2.23, 0.89]],
    fog: [0.66, 0.5, 0.03],
    grilles: [{ shape: [[-0.38, 0.74], [0.38, 0.74], [0.34, 0.84], [-0.34, 0.84]], bars: 1, bar: BLACK, barW: 0.3, n: 6 },
      { shape: [[-0.6, 0.44], [0.6, 0.44], [0.5, 0.68], [-0.5, 0.68]], n: 8, surround: CLAD },
      { shape: [[-0.42, 0.37], [0.42, 0.37], [0.38, 0.43], [-0.38, 0.43]], n: 4, mesh: SATIN }],
    plate: [0.56, 0.84, 0],
    tail: [[0.5, 0.98], [0.82, 0.98], [0.81, 1.07], [0.46, 1.09]],
    tailWrap: [[2.02, 0.98], [2.18, 0.98], [2.17, 1.07], [2.03, 1.09]],
    tailBar: null,
    reverse: [0.56, 0.68, 0.935, 0.965],
    trunk: [-0.56, 0.56, 0.62, 1.34],
    rearWiper: [1.16, 1.24],
    rails: { x: 0.6, z0: -0.05, z1: 1.7, h: 0.02 }, kit: false,
    side: { mirror: { at: [0.86, 1.12, -0.9], size: [0.18, 0.12, 0.075] }, handles: [[-0.3, 1.0], [0.56, 1.04]], wiper: [0.6, 0.6], fuel: [1.5, 0.98], marker: { y: 0.68, yr: 0.8 } },
  },
});

/** A subcompact crossover on the car footprint: a raised hatch with cladding and a coupe-like roof. */
const SMALLCROSS = derive(CROSSOVER, {
  name: 'smallcross', kind: 'car', L: 4.35, W: 1.8, H: 1.6,
  axles: [-1.3, 1.31], arch: { r: 0.372, y: 0.36 }, tyre: { r: 0.334, w: 0.215 }, wheelStyle: 'split',
  under: [[-2.17, 0.34], [-1.75, 0.24], [-1.2, 0.18], [1.1, 0.18], [1.65, 0.26], [2.17, 0.38]],
  sill: [[-2.17, 0.38], [-1.1, 0.36], [1.05, 0.36], [2.17, 0.45]],
  top: [[-2.07, 0.84], [-1.85, 0.9], [-1.55, 0.95], [-1.2, 0.985], [-0.98, 1.005], [-0.92, 1.015], [-0.6, 1.23], [-0.3, 1.43],
    [-0.08, 1.53], [0.2, 1.585], [0.55, 1.6], [0.95, 1.585], [1.35, 1.54], [1.7, 1.46], [1.98, 1.36], [2.1, 1.3]],
  belt: [[-0.95, 1.0], [0.85, 1.05], [1.6, 1.14]],
  cowl: -0.93, roofFront: -0.08, roofRear: 1.62,
  taper: [0.15, 0.09],
  front: { cy: 0.68, rows: [0.34, 0.35, 0.45, 0.6, 0.73, 0.82] },
  rear: { cy: 0.88, rows: [0.38, 0.39, 0.5, 0.66, 0.82, 0.96], rake: [0.12, 0.1, 0.06, 0.035, 0.015, 0.005, 0, 0, 0.03, 0.09, 0.22, 0.28, 0.3, 0.3] },
  windows: [[-0.9, -0.12, 'front'], [-0.04, 0.66, 'rear'], [0.74, 1.3, 'quarter']],
  doors: [[-0.95, -0.08], [-0.073, 0.72]],
  sunroof: null,
  seats: { front: 0.0, rear: 0.78, cushion: 0.58, floor: 0.4, half: 0.72 },
  look: {
    ...CROSSOVER.look,
    head: [[0.42, 0.75], [0.79, 0.785], [0.79, 0.825], [0.48, 0.805]],
    drl: [[0.48, 0.798], [0.78, 0.816], [0.78, 0.824], [0.48, 0.806]],
    headWrap: [[-2.13, 0.785], [-1.99, 0.792], [-1.97, 0.826], [-2.11, 0.828]],
    fog: [0.62, 0.46, 0.028],
    grilles: [{ shape: [[-0.34, 0.7], [0.34, 0.7], [0.3, 0.78], [-0.3, 0.78]], bars: 1, bar: BLACK, barW: 0.3, n: 6 },
      { shape: [[-0.56, 0.42], [0.56, 0.42], [0.46, 0.64], [-0.46, 0.64]], n: 8, surround: CLAD },
      { shape: [[-0.38, 0.35], [0.38, 0.35], [0.34, 0.41], [-0.34, 0.41]], n: 4, mesh: SATIN }],
    plate: [0.53, 0.8, 0],
    tail: [[0.46, 0.92], [0.78, 0.92], [0.77, 1.0], [0.42, 1.02]],
    tailWrap: [[1.9, 0.92], [2.06, 0.92], [2.05, 1.0], [1.91, 1.02]],
    reverse: [0.52, 0.64, 0.875, 0.905],
    rearLower: [[-0.66, 0.4], [0.66, 0.4], [0.68, 0.52], [-0.68, 0.52]], rearLowerShade: CLAD,
    pipes: [-0.5], pipeY: 0.36,
    reflectors: [0.7, 0.56],
    trunk: [-0.52, 0.52, 0.6, 1.24],
    rearWiper: [1.08, 1.16],
    rails: null, kit: false,
    side: { mirror: { at: [0.84, 1.07, -0.86], size: [0.17, 0.12, 0.07] }, handles: [[-0.26, 0.95], [0.52, 0.99]], wiper: [0.56, 0.56], fuel: [1.38, 0.94], marker: { y: 0.64, yr: 0.76 } },
  },
});

const MINIVAN = derive(MIDSUV, {
  name: 'minivan', L: 5.17, W: 1.99, H: 1.78,
  axles: [-1.6, 1.43], arch: { r: 0.42, y: 0.36 }, tyre: { r: 0.36, w: 0.235 }, wheelStyle: 'touring',
  under: [[-2.58, 0.3], [-2.1, 0.2], [-1.5, 0.15], [1.3, 0.15], [2.0, 0.24], [2.58, 0.36]],
  sill: [[-2.58, 0.36], [-1.4, 0.32], [1.3, 0.32], [2.58, 0.44]],
  top: [[-2.46, 0.92], [-2.2, 1.0], [-1.9, 1.06], [-1.62, 1.1], [-1.55, 1.12], [-1.15, 1.42], [-0.75, 1.66], [-0.5, 1.735], [0, 1.765], [1.8, 1.77], [2.25, 1.74], [2.5, 1.68]],
  belt: [[-1.55, 1.1], [0, 1.1], [2.2, 1.12]],
  cowl: -1.55, roofFront: -0.5, roofRear: 2.4,
  taper: [0.07, 0.03], haunch: [0.004, 0.006], rocker: null,
  front: { cy: 0.66, rows: [0.3, 0.31, 0.42, 0.6, 0.78, 0.92], bands: PAINT_BANDS(BLACK) },
  rear: { cy: 0.9, rows: [0.36, 0.37, 0.5, 0.66, 0.84, 0.98], rake: [0.1, 0.08, 0.05, 0.03, 0.02, 0.01, 0, 0, 0.01, 0.03, 0.06, 0.08, 0.09, 0.09],
    bands: [UNDER, BLACK, BLACK, BLACK, PAINT, PAINT, PAINT, PAINT, PAINT, GLASS, PAINT, PAINT, PAINT] },
  windows: [[-1.5, -0.55, 'front'], [-0.45, 0.56, 'rear'], [0.66, 2.05, 'quarter']],
  doors: [[-1.56, -0.5], [-0.42, 0.62]], sliding: true,
  flare: { out: 0.004, width: 0.022, shade: PAINT },
  sunroof: null,
  seats: { front: -0.3, rear: 0.62, cushion: 0.64, floor: 0.42, half: 0.76 },
  look: {
    ...MIDSUV.look,
    head: [[0.5, 0.74], [0.82, 0.7], [0.81, 0.82], [0.55, 0.84]],
    drl: [[0.55, 0.83], [0.81, 0.81], [0.81, 0.82], [0.55, 0.838]],
    fog: [0.68, 0.42, 0.035],
    grilles: [{ shape: [[-0.42, 0.6], [0.42, 0.6], [0.38, 0.78], [-0.38, 0.78]], bars: 3, bar: CHROME, barW: 0.25, surround: CHROME, n: 6 },
      { shape: [[-0.55, 0.33], [0.55, 0.33], [0.5, 0.46], [-0.5, 0.46]], n: 6 }],
    plate: [0.44, 0.86, 0],
    tail: [[0.66, 0.95], [0.82, 0.95], [0.8, 1.33], [0.71, 1.33]],
    tailWrap: null,
    reverse: [0.72, 0.84, 0.9, 0.94],
    rearLower: [[-0.75, 0.36], [0.75, 0.36], [0.77, 0.5], [-0.77, 0.5]], rearLowerShade: BLACK,
    trunk: [-0.66, 0.66, 0.6, 1.66],
    pipes: [-0.6], pipeY: 0.3,
    reflectors: [0.75, 0.52],
    rearWiper: [1.2, 1.28],
    rails: { x: 0.64, z0: -0.2, z1: 2.1, h: 0.03 }, kit: false,
    side: { mirror: { at: [0.94, 1.15, -1.4], size: [0.18, 0.14, 0.08] }, handles: [[-0.68, 1.0], [-0.3, 1.0]], wiper: [0.62, 0.66], fuel: [1.75, 1.0], marker: { y: 0.6, yr: 0.72 } },
    extra: (B) => {
      // The sliding door runs in a track along the quarter, under the glass.
      if (B.S.lod === 'near') decal(B, 'side', rectShape(0.66, 2.05, 1.065, 1.085), 8, 1, BLACK, 0.006, true);
    },
  },
});

// Jeep Wrangler Unlimited Rubicon: a tall, boxy off-roader with flat glass, a seven-slot grille and big flares.
const OFFROAD = derive(MIDSUV, {
  name: 'offroad', kind: 'suv', L: 4.88, W: 1.9, H: 1.85,
  axles: [-1.52, 1.49], arch: { r: 0.52, y: 0.47 }, tyre: { r: 0.415, w: 0.275 }, wheelStyle: 'offroad',
  under: [[-2.44, 0.52], [-2.0, 0.4], [-1.5, 0.34], [1.45, 0.34], [2.0, 0.42], [2.44, 0.54]],
  sill: [[-2.44, 0.6], [-1.4, 0.56], [1.4, 0.56], [2.44, 0.64]],
  top: [[-2.34, 1.15], [-2.2, 1.19], [-1.9, 1.22], [-1.5, 1.24], [-1.24, 1.25], [-1.19, 1.26], [-1.13, 1.4], [-1.04, 1.66],
    [-0.96, 1.78], [-0.8, 1.84], [0, 1.85], [1.5, 1.85], [2.15, 1.84], [2.33, 1.8], [2.4, 1.72]],
  belt: [[-1.2, 1.25], [0.8, 1.27], [2.05, 1.31]],
  crown: { hood: 0.035, screen: 0.05, roof: 0.05, back: 0.03 },
  cowl: -1.21, roofFront: -0.96, roofRear: 2.25,
  tumble: 0.08, taper: [0.07, 0], haunch: [0.004, 0], shoulder: 0.07, roofEdge: 0.05,
  front: { r: 0.08, ry: 0.3, bow: 0.03, cy: 0.98, blend: 0.3, rows: [0.54, 0.55, 0.66, 0.86, 1.04, 1.17],
    rake: [0.05, 0.04, 0.02, 0.01, 0.005, 0, 0, 0, 0.005, 0.015, 0.03, 0.04, 0.04, 0.04], bands: PAINT_BANDS(CLAD) },
  rear: { r: 0.07, ry: 0.4, bow: 0.02, cy: 1.1, blend: 0.25, rows: [0.56, 0.57, 0.68, 0.84, 1.04, 1.18],
    rake: [0.04, 0.035, 0.02, 0.01, 0.005, 0, 0, 0, 0.004, 0.015, 0.03, 0.045, 0.05, 0.05],
    bands: [UNDER, CLAD, CLAD, CLAD, PAINT, PAINT, PAINT, PAINT, PAINT, GLASS, PAINT, PAINT, PAINT] },
  windows: [[-1.16, -0.98, 'front'], [-0.9, 0.34, 'rear'], [0.42, 2.08, 'quarter']],
  doors: [[-1.2, -0.92], [-0.913, 0.38]],
  pillar: () => BLACK, frame: BLACK, beltTrim: BLACK, rocker: CLAD,
  flare: { out: 0.04, width: 0.08, shade: BLACK },
  sunroof: null,
  seats: { front: -0.06, rear: 0.86, cushion: 0.76, floor: 0.58, half: 0.76 },
  look: {
    ...MIDSUV.look,
    head: [[0.52, 0.95], [0.82, 0.95], [0.82, 1.08], [0.55, 1.08]],
    drl: [[0.55, 1.07], [0.81, 1.07], [0.81, 1.08], [0.55, 1.08]],
    headWrap: [[-2.35, 0.95], [-2.22, 0.95], [-2.22, 1.08], [-2.35, 1.08]],
    fog: [0.68, 0.76, 0.04],
    grilles: [{ shape: [[-0.42, 0.86], [0.42, 0.86], [0.42, 1.15], [-0.42, 1.15]], bars: 7, bar: BLACK, barW: 0.35, surround: BLACK, n: 6 },
      { shape: [[-0.58, 0.52], [0.58, 0.52], [0.54, 0.64], [-0.54, 0.64]], n: 5, surround: CLAD }],
    plate: [0.62, 1.04, 0],
    tail: [[0.74, 0.96], [0.86, 0.96], [0.86, 1.28], [0.78, 1.28]],
    tailWrap: null, tailBar: null,
    reverse: [0.76, 0.84, 0.9, 0.94],
    rearLower: [[-0.74, 0.6], [0.74, 0.6], [0.76, 0.74], [-0.76, 0.74]], rearLowerShade: CLAD,
    trunk: [-0.86, 0.86, 0.66, 1.8],
    pipes: [-0.62], pipeY: 0.42, reflectors: [0.76, 0.76], chmsl: ['rear', 1.74], rearWiper: [1.58, 1.68],
    rails: null, kit: false,
    side: { mirror: { at: [0.9, 1.38, -1.12], size: [0.22, 0.16, 0.09] }, handles: [[-0.64, 1.2], [0.12, 1.22]], wiper: [0.64, 0.64], fuel: [2.0, 1.14], marker: { y: 0.76, yr: 0.9 } },
  },
});

// Chevrolet Tahoe: the long full-size SUV with a tall glasshouse, three rows of seats and chrome trim.
const FULLSIZE = derive(MIDSUV, {
  name: 'fullsize', kind: 'suv', L: 5.35, W: 2.05, H: 1.93,
  axles: [-1.58, 1.49], arch: { r: 0.44, y: 0.42 }, tyre: { r: 0.395, w: 0.265 }, wheelStyle: 'trail',
  under: [[-2.67, 0.43], [-2.2, 0.31], [-1.5, 0.25], [1.3, 0.25], [2.05, 0.33], [2.67, 0.45]],
  sill: [[-2.67, 0.47], [-1.4, 0.45], [1.3, 0.45], [2.67, 0.53]],
  top: [[-2.56, 1.1], [-2.35, 1.16], [-2.0, 1.2], [-1.65, 1.23], [-1.38, 1.25], [-1.32, 1.26], [-0.98, 1.48], [-0.68, 1.68],
    [-0.48, 1.78], [0, 1.86], [0.8, 1.92], [1.5, 1.93], [2.1, 1.91], [2.42, 1.86], [2.62, 1.78]],
  belt: [[-1.35, 1.24], [0.9, 1.28], [2.2, 1.36]],
  cowl: -1.34, roofFront: -0.45, roofRear: 2.36,
  tumble: 0.26, taper: [0.14, 0.08],
  front: { cy: 0.86, rows: [0.43, 0.44, 0.55, 0.74, 0.91, 1.03] },
  rear: { cy: 1.02, rows: [0.46, 0.47, 0.6, 0.77, 0.94, 1.09], rake: [0.11, 0.09, 0.055, 0.03, 0.015, 0.005, 0, 0, 0.015, 0.05, 0.12, 0.16, 0.18, 0.18] },
  windows: [[-1.28, -0.48, 'front'], [-0.42, 0.68, 'rear'], [0.76, 2.18, 'quarter']],
  doors: [[-1.33, -0.42], [-0.413, 0.76]],
  sunroof: [-0.1, 0.62],
  seats: { front: -0.12, rear: 0.84, cushion: 0.76, floor: 0.55, half: 0.78 },
  look: {
    ...MIDSUV.look,
    head: [[0.48, 0.98], [0.9, 1.0], [0.9, 1.08], [0.54, 1.06]],
    drl: [[0.54, 1.052], [0.89, 1.07], [0.89, 1.08], [0.54, 1.062]],
    headWrap: [[-2.59, 1.0], [-2.44, 1.01], [-2.42, 1.08], [-2.57, 1.082]],
    fog: [0.74, 0.58, 0.04],
    grilles: [{ shape: [[-0.5, 0.7], [0.5, 0.7], [0.48, 1.06], [-0.48, 1.06]], bars: 3, bar: CHROME, barW: 0.28, surround: CHROME, n: 8 },
      { shape: [[-0.64, 0.46], [0.64, 0.46], [0.58, 0.62], [-0.58, 0.62]], n: 6, surround: CLAD }],
    plate: [0.57, 0.88, 0],
    tail: [[0.58, 1.12], [0.9, 1.12], [0.89, 1.38], [0.56, 1.38]],
    tailWrap: [[2.42, 1.12], [2.6, 1.12], [2.59, 1.38], [2.44, 1.38]],
    tailBar: [-0.54, 0.54, 1.32, 1.345],
    reverse: [0.64, 0.78, 1.07, 1.1],
    rearLower: [[-0.76, 0.48], [0.76, 0.48], [0.78, 0.62], [-0.78, 0.62]], rearLowerShade: CLAD,
    trunk: [-0.64, 0.64, 0.7, 1.78],
    pipes: [-0.6, 0.6], pipeY: 0.42, reflectors: [0.8, 0.68], chmsl: ['rear', 'auto'], rearWiper: [1.42, 1.5],
    rails: { x: 0.68, z0: -0.2, z1: 2.2, h: 0.035 }, kit: false,
    side: { mirror: { at: [1.0, 1.34, -1.16], size: [0.2, 0.14, 0.085] }, handles: [[-0.6, 1.2], [0.48, 1.22]], wiper: [0.66, 0.66], fuel: [1.95, 1.16], marker: { y: 0.8, yr: 0.92 } },
  },
});

// ---------- pickups and work trucks ----------

/** Section of a pickup bed: the body side up to the rail, the rail cap, the inner wall and the floor. */
function bedRows(S, bed) {
  const under = curve(S.under),
    sill = curve(S.sill);
  return (z) => {
    const hw = halfWidthAt(S, z),
      o = S.side;
    const yb = under(z),
      ys = sill(z),
      b0 = bed.rail - 0.035;
    const h = [ys, ys + 0.008, lerp(ys, b0, 0.3), lerp(ys, b0, 0.58), b0 - S.shoulder, b0 - 0.008];
    const p = [
      [0, yb + 0.025], [hw - o[0] - 0.12, yb], [hw - o[0] - 0.02, yb + 0.022],
      [hw - o[0], h[0]], [hw - o[1], h[1]], [hw - o[2], h[2]], [hw - o[3], h[3]], [hw - o[4], h[4]], [hw - o[5], h[5]],
      [hw - o[6], b0], [hw - o[6] - 0.025, bed.rail], [hw - bed.wall, bed.rail], [hw - bed.wall, bed.floor], [0, bed.floor],
    ];
    const cl = [];
    for (const [za, R, ya] of S.arches) {
      const dz = z - za;
      if (Math.abs(dz) >= R) continue;
      const ay = ya + Math.sqrt(R * R - dz * dz);
      for (let j = 1; j <= 7; j++) {
        if (p[j][1] < ay) {
          p[j][1] = ay;
          cl[j] = true;
        }
      }
    }
    return { p, cl };
  };
}

/** Pickup bed, service body or flatbed behind the cab, with its tail lamps and bumper. */
function buildBed(B, bed) {
  const { m, probe, S } = B;
  const lod = S.lod,
    near = lod === 'near',
    far = lod === 'far';
  const body = S.body ?? PAINT;
  if (bed.type === 'box') {
    buildBox(B, bed);
    return;
  }
  if (bed.type === 'semi') {
    buildSemi(B, bed);
    return;
  }
  const hw = halfWidthAt(S, bed.z1);
  B.zTail = bed.z1 + 0.14;
  if (bed.type === 'pickup') {
    const BS = { ...S, z0: bed.z0, z1: bed.z1, windows: [], doors: [], seams: [], sunroof: null, top: [], cowl: bed.z0, cowlPanel: 0,
      roofFront: bed.z0, roofRear: bed.z1, deck: null, arches: S.arches.filter(([za]) => za > bed.z0) };
    loft(m, probe, {
      lod, idx: far ? [0, 2, 6, 9, 11, 12, 13] : null,
      stations: carStations(BS, lod), rows: bedRows(BS, bed), front: 'flat', rear: 'flat',
      colour: (a, b, zm, end, cl) => (cl ? LINER : a <= 1 ? UNDER : a === 2 ? S.rocker ?? body : a <= 9 ? body : a === 10 ? bed.cap ?? body : BEDLINER),
      capColour: (w) => (w === 'front' ? BEDLINER : body),
    });
    const w = hw - bed.wall;
    // Bulkhead and tailgate between the inner walls.
    block(B, [-w, w], [bed.floor, bed.rail - 0.01], [bed.z0, bed.z0 + 0.04], BEDLINER, { probe: false });
    block(B, [-w, w], [bed.floor - 0.1, bed.rail], [bed.z1 - 0.05, bed.z1 + 0.005], body, { faces: [body, body, bed.cap ?? body, UNDER, body, BEDLINER] });
    if (!far) {
      decal(B, 'rear', rectShape(-0.13, 0.13, bed.rail - 0.12, bed.rail - 0.075), 2, 1, bed.cap === BLACK || !bed.cap ? BLACK : CHROME, 0.006);
      if (near) {
        frame(B, 'rear', -w, w, bed.floor - 0.1, bed.rail, 0.006, SEAM, 0.002);
        for (let k = -3; k <= 3; k++) m.box(0.04, 0.012, bed.z1 - bed.z0 - 0.1, k * 0.22, bed.floor + 0.006, (bed.z0 + bed.z1) / 2, [0.045, 0.046, 0.05]);
        for (const z of [bed.z0 + 0.12, bed.z1 - 0.12]) decal(B, 'top', rectShape(hw - 0.15, hw - 0.09, z, z + 0.06), 1, 1, BLACK, 0.004, true);
      }
    }
    const t = (x0, x1, y0, y1) => quadShape([x0, y0], [x1, y0], [x1, y1], [x0 + 0.02, y1]);
    lamp(B, 'rear', t(hw - 0.19, hw - 0.06, bed.rail - 0.42, bed.rail - 0.06), TAIL, { n: 3 });
    decal(B, 'rear', rectShape(hw - 0.17, hw - 0.08, bed.rail - 0.4, bed.rail - 0.33), 1, 1, REVERSE, near ? 0.013 : 0.006, true);
  } else {
    const box = bed.type === 'service';
    const xi = hw - (box ? 0.44 : 0),
      top = box ? bed.top : bed.floor;
    const arch = S.arches.find(([za]) => za > bed.z0);
    // Frame rails under the body.
    if (!far) for (const sd of [1, -1]) m.box(0.08, 0.2, bed.z1 - bed.z0, sd * 0.48, bed.sill - 0.08, (bed.z0 + bed.z1) / 2, UNDER);
    if (box) {
      // Side boxes, cut around the rear wheel.
      const [za, R, ya] = arch;
      const yw = ya + R + 0.03;
      blocks(B, [xi, hw], [bed.sill, top], [bed.z0, za - R], body);
      blocks(B, [xi, hw], [yw, top], [za - R, za + R], body, { skip: [] });
      blocks(B, [xi, hw], [bed.sill, top], [za + R, bed.z1], body);
      block(B, [-xi, xi], [bed.sill, bed.floor], [bed.z0, bed.z1], BEDLINER, { faces: [BEDLINER, BEDLINER, BEDLINER, UNDER, body, body] });
      block(B, [-xi, xi], [bed.floor, bed.floor + 0.3], [bed.z1 - 0.04, bed.z1 + 0.004], body, { faces: [body, body, body, body, body, BEDLINER] });
      block(B, [-xi, xi], [bed.floor, top - 0.15], [bed.z0, bed.z0 + 0.04], body, { probe: false });
      if (!far) {
        // Compartment doors with T-handles; diamond plate on the lids.
        const cuts = [[bed.z0 + 0.04, za - R - 0.03, bed.sill + 0.05], [za - R + 0.02, za + R - 0.02, yw + 0.04], [za + R + 0.03, bed.z1 - 0.04, bed.sill + 0.05]];
        for (const [z0, z1, y0] of cuts) {
          if (near) frame(B, 'side', z0, z1, y0, top - 0.05, 0.008, SEAM, 0.002, true);
          decal(B, 'side', rectShape((z0 + z1) / 2 - 0.05, (z0 + z1) / 2 + 0.05, top - 0.2, top - 0.17), 1, 1, CHROME, 0.012, true);
        }
        if (near) decal(B, 'top', rectShape(xi + 0.02, hw - 0.02, bed.z0 + 0.02, bed.z1 - 0.02), 1, 4, DIAMOND, 0.004, true);
      }
      lamp(B, 'rear', rectShape(hw - 0.16, hw - 0.05, bed.sill + 0.14, bed.sill + 0.42), TAIL, { n: 2 });
      decal(B, 'rear', rectShape(hw - 0.15, hw - 0.06, bed.sill + 0.06, bed.sill + 0.12), 1, 1, REVERSE, near ? 0.013 : 0.006, true);
    } else {
      // Steel flatbed with a rear sill, stake pockets and a headache rack.
      block(B, [-hw - 0.01, hw + 0.01], [bed.floor - 0.1, bed.floor], [bed.z0, bed.z1 - 0.12], STEEL, { faces: [STEEL, STEEL, DECK, UNDER, STEEL, STEEL] });
      block(B, [-hw - 0.01, hw + 0.01], [bed.floor - 0.3, bed.floor], [bed.z1 - 0.12, bed.z1], STEEL, { faces: [STEEL, STEEL, DECK, UNDER, STEEL, STEEL] });
      if (!far) {
        const y1 = bed.floor + 0.85;
        for (const sd of [1, -1]) {
          m.box(0.06, y1 - bed.floor, 0.06, sd * (hw - 0.06), (bed.floor + y1) / 2, bed.z0 + 0.06, BLACK);
          if (near) for (let k = 0; k < 4; k++) m.box(0.05, 0.06, 0.05, sd * (hw + 0.005), bed.floor - 0.05, lerp(bed.z0 + 0.4, bed.z1 - 0.3, k / 3), BLACK);
        }
        m.box(2 * hw - 0.06, 0.06, 0.06, 0, y1, bed.z0 + 0.06, BLACK);
        m.quad([-hw + 0.09, bed.floor, bed.z0 + 0.06], [hw - 0.09, bed.floor, bed.z0 + 0.06], [hw - 0.09, y1 - 0.03, bed.z0 + 0.06], [-hw + 0.09, y1 - 0.03, bed.z0 + 0.06], MESH, [0, 0, 1]);
        if (near) for (let k = 1; k < 9; k++) m.box(0.07, 0.005, bed.z1 - bed.z0 - 0.15, lerp(-hw, hw, k / 9), bed.floor + 0.003, (bed.z0 + bed.z1) / 2 - 0.06, STEEL);
      }
      lamp(B, 'rear', rectShape(hw - 0.3, hw - 0.08, bed.floor - 0.25, bed.floor - 0.13), TAIL, { n: 2 });
      decal(B, 'rear', rectShape(hw - 0.42, hw - 0.32, bed.floor - 0.25, bed.floor - 0.13), 1, 1, REVERSE, near ? 0.013 : 0.006, true);
    }
  }
  // Rear bumper with a step pad and hitch receiver.
  const [b0, b1] = bed.bumper;
  block(B, [-hw + 0.05, hw - 0.05], [b0, b1], [bed.z1 - 0.06, bed.z1 + 0.14], bed.bumperShade);
  if (!far) {
    m.box(0.6, 0.008, 0.1, 0, b1 + 0.004, bed.z1 + 0.08, BLACK);
    m.box(0.08, 0.08, 0.22, 0, b0 - 0.03, bed.z1 + 0.04, BLACK);
  }
}

/**
 * A box truck's body behind the cab: a van box on frame rails with rub rails, marker lamps, a roll-up door and
 * a rear underride bar. The box face is the vehicle's tail (z1).
 */
function buildBox(B, bed) {
  const { m, S } = B;
  const near = S.lod === 'near',
    far = S.lod === 'far';
  const body = S.body ?? PAINT;
  const { z0, z1, floor, top, half: h } = bed;
  B.zTail = z1;
  // The door face stands back by the lamps' lift, so the lenses end exactly at the truck's length.
  block(B, [-h, h], [floor, top], [z0, z1 - 0.006], body, { faces: [body, body, body, UNDER, body, body] });
  // Underride bar and its two hangers, inside the footprint.
  block(B, [-h + 0.12, h - 0.12], [0.44, 0.56], [z1 - 0.12, z1 - 0.02], STEEL, { probe: false });
  if (far) return;
  for (const sd of [1, -1]) {
    m.box(0.1, 0.22, z1 - z0 + 0.2, sd * 0.46, floor - 0.13, (z0 + z1) / 2 - 0.1, UNDER);
    m.box(0.08, floor - 0.56, 0.08, sd * (h - 0.3), (floor + 0.56) / 2, z1 - 0.07, STEEL);
  }
  // Floor sill and corner posts, then a rub rail along each side.
  decal(B, 'side', rectShape(z0 + 0.02, z1 - 0.02, floor + 0.01, floor + 0.09), near ? 8 : 2, 1, STEEL, 0.006, true);
  decal(B, 'side', rectShape(z0 + 0.02, z1 - 0.02, floor + 0.62, floor + 0.67), near ? 8 : 2, 1, BLACK, 0.006, true);
  decal(B, 'rear', rectShape(h - 0.1, h, floor, top), 1, 2, STEEL, 0.006, true);
  // Roll-up door: frame, panel joints and a pull handle.
  if (near) {
    frame(B, 'rear', -h + 0.12, h - 0.12, floor + 0.08, top - 0.14, 0.012, SEAM, 0.004);
    for (let k = 1; k < 8; k++) {
      const y = lerp(floor + 0.08, top - 0.14, k / 8);
      decal(B, 'rear', rectShape(-h + 0.13, h - 0.13, y, y + 0.008), 4, 1, SEAM, 0.004);
    }
    decal(B, 'rear', rectShape(-0.12, 0.12, floor + 0.2, floor + 0.25), 1, 1, CHROME, 0.01);
    // Mud flaps behind the rear wheels.
    const zr = S.axles[1] + S.tyre.r + 0.12;
    for (const sd of [1, -1]) m.quad([sd * (h - 0.05), 0.2, zr], [sd * (h - 0.45), 0.2, zr], [sd * (h - 0.45), floor - 0.02, zr], [sd * (h - 0.05), floor - 0.02, zr], BLACK, [0, 0, 1]);
  }
  // Clearance lamps: amber across the front top, red at the rear corners (plastic; they do not light).
  for (const sd of [1, -1]) {
    m.box(0.03, 0.05, 0.08, sd * (h + 0.012), top - 0.1, z0 + 0.15, AMBER);
    m.box(0.03, 0.05, 0.08, sd * (h + 0.012), top - 0.1, z1 - 0.15, REFLECTOR);
  }
  if (near) for (let k = -1; k <= 1; k++) m.box(0.08, 0.04, 0.02, k * 0.18, top - 0.08, z1 + 0.006, REFLECTOR);
}

/** Front of a pickup cab: grille, lamps, bumpers, back window and side parts. */
function dressPickup(B) {
  const { S, m } = B;
  const P = S.pick,
    near = S.lod === 'near',
    far = S.lod === 'far';
  const dy = S.dy ?? 0,
    Y = (pts) => pts.map(([x, y]) => [x, y + dy]);
  lamp(B, 'front', quadShape(...Y(P.head)), HEAD, { n: 4, bezelShade: P.trim === CHROME ? CHROME : BLACK });
  if (near) {
    const [a, b, , d] = Y(P.head);
    decal(B, 'front', (u, v) => [lerp(a[0] + 0.02, b[0] - 0.02, u), lerp(d[1], a[1], 0.5) + 0.02 * v], 4, 1, DRL, 0.012, true);
    for (const sd of [1, -1]) decal(B, 'front', (u, v) => [sd * (0.7 + 0.042 * Math.cos(u * TAU) * v), P.fog + dy + 0.042 * Math.sin(u * TAU) * v], 10, 1, DRL, 0.01);
  }
  if (!far) {
    grille(B, quadShape(...Y(P.grille)), { bars: P.bars, bar: P.barShade, barW: P.barW ?? 0.4, surround: P.trim, n: 8 });
    if (near) {
      plateOn(B, -1, P.plate + dy);
      for (const sd of [1, -1]) {
        const y = P.plate + dy - 0.13,
          h = B.probe.end(sd * 0.55, y, -1, B.zNose);
        if (h) m.box(0.05, 0.05, 0.1, sd * 0.55, y, h.p[2] - 0.03, P.hooks ?? BLACK);
      }
    }
  }
  // Cab back window with a sliding centre pane, and the stop lamp above it.
  const [w0, w1, y0, y1] = P.backWindow;
  decal(B, 'rear', quadShape([-w0, y0 + dy], [w0, y0 + dy], [w1, y1 + dy], [-w1, y1 + dy]), near ? 4 : 1, 1, GLASS, 0.004, false, far ? null : [0, 0, 0, CAR_PANE.REAR + 1]);
  if (near) {
    frame(B, 'rear', -w0, w0, y0 + dy, y1 + dy, 0.02, BLACK, 0.006);
    for (const x of [-0.22, 0.22]) decal(B, 'rear', rectShape(x - 0.012, x + 0.012, y0 + dy, y1 + dy), 1, 2, BLACK, 0.007);
  }
  decal(B, 'rear', rectShape(-0.12, 0.12, y1 + dy + 0.04, y1 + dy + 0.065), 1, 1, STOP, near ? 0.01 : 0.006);
  // Roof clearance lamps, required on wide trucks.
  if (!far && P.markers) {
    for (let k = -2; k <= 2; k++) {
      const h = B.probe.top(k * 0.16, S.roofFront + 0.1);
      if (h) m.box(0.07, 0.02, 0.035, k * 0.16, h.p[1] + 0.006, S.roofFront + 0.1, AMBER);
    }
  }
  const hw = halfWidthAt(S, 0);
  if (!far && P.steps) {
    for (const sd of [1, -1]) {
      block(B, sd > 0 ? [hw - 0.06, hw + 0.08] : [-hw - 0.08, -hw + 0.06], [0.4 + dy, 0.44 + dy], [S.doors[0][0] + 0.08, S.doors.at(-1)[1] - 0.06], P.steps, { probe: false });
    }
  }
  const belt = curve(S.belt);
  sideParts(B, {
    mirror: { at: [hw, belt(S.doors[0][0]) + 0.07, S.doors[0][0] + 0.17], size: P.mirror },
    handles: S.doors.map(([, z1]) => [z1 - 0.2, belt(z1) - 0.1]),
    wiper: [0.64, 0.64],
    marker: { y: P.fog + dy + 0.2, yr: S.bed.rail - 0.15, zr: S.bed.z1 },
    mirrorShade: P.mirrorShade,
    handleShade: P.handle,
  });
}

// 2015-2023 full-size trucks: a tall, flat hood over a big upright grille that runs between the headlamps.
const CREW_PICK = {
  head: [[0.62, 1.0], [0.9, 0.99], [0.9, 1.21], [0.64, 1.23]],
  grille: [[-0.6, 0.79], [0.6, 0.79], [0.62, 1.24], [-0.62, 1.24]],
  bars: 2, barShade: CHROME, barW: 0.5, trim: CHROME, fog: 0.64, plate: 0.62,
  backWindow: [0.6, 0.58, 1.44, 1.78], markers: true, steps: SATIN,
  mirror: [0.2, 0.2, 0.08], mirrorShade: CHROME, handle: CHROME,
};
const PICKUP_SIDE = [0.03, 0.028, 0.008, 0, 0.002, 0.016, 0.026];

const CREWCAB = {
  name: 'crewcab', kind: 'pickup', L: 5.89, W: 2.03, H: 1.96,
  axles: [-1.99, 1.69], arch: { r: 0.49, y: 0.44 }, tyre: { r: 0.419, w: 0.275 }, wheelStyle: 'trail',
  under: [[-2.83, 0.48], [-2.4, 0.42], [-1.9, 0.38], [2.8, 0.42]],
  sill: [[-2.83, 0.64], [-2.3, 0.58], [-1.4, 0.56], [2.8, 0.58]],
  top: [[-2.83, 1.27], [-2.65, 1.3], [-2.3, 1.325], [-1.7, 1.345], [-1.18, 1.365], [-1.12, 1.375], [-0.78, 1.64], [-0.48, 1.88], [-0.34, 1.935], [0, 1.96], [0.9, 1.955], [1.12, 1.94]],
  belt: [[-1.12, 1.36], [0, 1.375], [1.12, 1.385]],
  crown: { hood: 0.03, screen: 0.08, roof: 0.04, back: 0.04 },
  cowl: -1.12, cowlPanel: 0.05, roofFront: -0.34, roofRear: 1.12, deck: null, cabEnd: 1.12,
  tumble: 0.18, taper: [0.07, 0], haunch: [0.012, 0.012], shoulder: 0.11, roofEdge: 0.06, side: PICKUP_SIDE,
  front: { r: 0.12, ry: 0.4, bow: 0.05, cy: 0.95, blend: 0.45, rows: [0.46, 0.47, 0.54, 0.78, 1.0, 1.23],
    rake: [0.12, 0.09, 0.05, 0.02, 0.01, 0, 0, 0, 0.005, 0.015, 0.04, 0.05, 0.05, 0.05],
    bands: [UNDER, UNDER, BLACK, BLACK, BLACK, CHROME, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT] },
  rear: 'flat',
  windows: [[-1.07, -0.06, 'front'], [0.02, 0.98, 'rear']],
  doors: [[-1.12, -0.02], [-0.013, 1.04]],
  pillar: () => BLACK, frame: BLACK, beltTrim: BLACK,
  sunroof: null,
  flare: { out: 0.012, width: 0.045, shade: PAINT },
  seats: { front: -0.08, rear: 0.78, cushion: 0.82, floor: 0.62, half: 0.8 },
  bed: { type: 'pickup', z0: 1.15, z1: 2.8, rail: 1.4, floor: 0.99, wall: 0.2, cap: BLACK, bumper: [0.48, 0.72], bumperShade: CHROME },
  pick: CREW_PICK,
  dress: dressPickup,
};

const LIFT = 0.1;
const LIFTED = derive(CREWCAB, {
  name: 'lifted', H: CREWCAB.H + LIFT, dy: LIFT,
  under: lift(CREWCAB.under, LIFT), sill: lift(CREWCAB.sill, LIFT), top: lift(CREWCAB.top, LIFT), belt: lift(CREWCAB.belt, LIFT),
  arch: { r: 0.51, y: 0.54 }, tyre: { r: 0.445, w: 0.315 }, wheelStyle: 'offroad',
  front: { cy: CREWCAB.front.cy + LIFT, rows: CREWCAB.front.rows.map((v) => v + LIFT), bands: [UNDER, UNDER, BLACK, BLACK, BLACK, BLACK, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT] },
  flare: { out: 0.045, width: 0.085, shade: BLACK },
  seats: { ...CREWCAB.seats, cushion: CREWCAB.seats.cushion + LIFT, floor: CREWCAB.seats.floor + LIFT },
  bed: { ...CREWCAB.bed, rail: CREWCAB.bed.rail + LIFT, floor: CREWCAB.bed.floor + LIFT, bumper: [0.56, 0.8], bumperShade: BLACK },
  pick: { ...CREW_PICK, trim: BLACK, barShade: BLACK, mirrorShade: BLACK, handle: BLACK, steps: BLACK, hooks: [0.45, 0.04, 0.03] },
});

const EXTCAB = derive(CREWCAB, {
  name: 'extcab', L: 5.75, W: 2.0, H: 1.88,
  axles: [-1.97, 1.675], arch: { r: 0.47, y: 0.41 }, tyre: { r: 0.4, w: 0.255 }, wheelStyle: 'touring',
  under: [[-2.74, 0.42], [-2.3, 0.37], [-1.9, 0.34], [2.73, 0.38]],
  sill: [[-2.74, 0.56], [-2.2, 0.52], [-1.4, 0.5], [2.73, 0.52]],
  top: [[-2.74, 1.22], [-2.56, 1.26], [-2.2, 1.285], [-1.6, 1.305], [-1.14, 1.325], [-1.08, 1.335], [-0.75, 1.58], [-0.48, 1.8], [-0.36, 1.86], [0, 1.88], [0.42, 1.875], [0.56, 1.86]],
  belt: [[-1.08, 1.32], [0.56, 1.345]],
  cowl: -1.08, roofFront: -0.36, roofRear: 0.56, cabEnd: 0.56,
  tumble: 0.22, shoulder: 0.07,
  front: { r: 0.14, bow: 0.05, cy: 0.9, rows: [0.44, 0.45, 0.52, 0.75, 0.97, 1.18] },
  windows: [[-1.05, -0.12, 'front'], [-0.04, 0.42, 'rear']],
  doors: [[-1.1, -0.08], [-0.073, 0.5]],
  seats: { front: -0.15, rear: 0.35, cushion: 0.76, floor: 0.58, half: 0.78 },
  bed: { type: 'pickup', z0: 0.59, z1: 2.73, rail: 1.35, floor: 0.95, wall: 0.18, cap: null, bumper: [0.46, 0.68], bumperShade: CHROME },
  pick: { ...CREW_PICK, head: [[0.6, 0.98], [0.88, 0.97], [0.88, 1.17], [0.62, 1.19]], grille: [[-0.58, 0.77], [0.58, 0.77], [0.6, 1.19], [-0.6, 1.19]], bars: 3, barShade: PAINT, barW: 0.42, trim: BLACK,
    backWindow: [0.6, 0.58, 1.36, 1.7], markers: false, steps: null, mirror: [0.18, 0.18, 0.07], mirrorShade: BLACK, handle: BLACK, fog: 0.55, plate: 0.56 },
});

// Toyota Tacoma TRD Off-Road: the midsize crew cab, shorter and narrower than the full-size trucks.
const PICKUP_MID = derive(CREWCAB, {
  name: 'pickup_mid', kind: 'pickup', L: 5.39, W: 1.91, H: 1.88,
  axles: [-1.72, 1.52], arch: { r: 0.46, y: 0.4 }, tyre: { r: 0.39, w: 0.255 }, wheelStyle: 'trail',
  under: [[-2.6, 0.44], [-2.2, 0.38], [-1.75, 0.34], [2.55, 0.38]],
  sill: [[-2.6, 0.58], [-2.1, 0.53], [-1.3, 0.51], [2.55, 0.53]],
  top: [[-2.59, 1.23], [-2.42, 1.26], [-2.08, 1.285], [-1.55, 1.305], [-1.08, 1.325], [-1.02, 1.335], [-0.7, 1.56],
    [-0.42, 1.79], [-0.3, 1.845], [0, 1.88], [0.8, 1.875], [1.01, 1.86]],
  belt: [[-1.02, 1.32], [0, 1.335], [1.02, 1.345]],
  cowl: -1.02, cowlPanel: 0.05, roofFront: -0.3, roofRear: 1.02, cabEnd: 1.02,
  tumble: 0.2, taper: [0.07, 0], shoulder: 0.1, roofEdge: 0.055,
  front: { r: 0.13, bow: 0.05, cy: 0.92, rows: [0.45, 0.46, 0.53, 0.76, 0.97, 1.2] },
  windows: [[-0.97, -0.04, 'front'], [0.03, 0.88, 'rear']],
  doors: [[-1.02, -0.01], [-0.003, 0.94]],
  seats: { front: -0.08, rear: 0.78, cushion: 0.79, floor: 0.6, half: 0.78 },
  bed: { type: 'pickup', z0: 1.05, z1: 2.55, rail: 1.36, floor: 0.96, wall: 0.19, cap: BLACK, bumper: [0.46, 0.68], bumperShade: BLACK },
  pick: { ...CREW_PICK, head: [[0.58, 0.98], [0.85, 0.97], [0.85, 1.16], [0.6, 1.18]], grille: [[-0.56, 0.78], [0.56, 0.78], [0.58, 1.18], [-0.58, 1.18]],
    bars: 2, barShade: BLACK, barW: 0.45, trim: BLACK, fog: 0.6, plate: 0.58, backWindow: [0.56, 0.54, 1.36, 1.7],
    markers: false, steps: SATIN, mirror: [0.18, 0.18, 0.07], mirrorShade: BLACK, handle: BLACK, hooks: [0.42, 0.04, 0.03] },
});

const SERVICE = derive(CREWCAB, {
  name: 'service', L: 5.85, W: 2.0, H: 1.98,
  axles: [-1.95, 1.65], arch: { r: 0.48, y: 0.42 }, tyre: { r: 0.4, w: 0.245 }, wheelStyle: 'steel',
  under: [[-2.8, 0.46], [-2.4, 0.4], [-1.9, 0.36], [2.9, 0.4]],
  sill: [[-2.8, 0.62], [-2.3, 0.56], [-1.4, 0.54], [2.9, 0.56]],
  top: [[-2.8, 1.27], [-2.6, 1.3], [-2.2, 1.325], [-1.6, 1.345], [-1.08, 1.365], [-1.02, 1.375], [-0.68, 1.65], [-0.38, 1.9], [-0.26, 1.95], [0, 1.98], [0.3, 1.975], [0.46, 1.96]],
  belt: [[-1.02, 1.34], [0.46, 1.36]],
  cowl: -1.02, roofFront: -0.26, roofRear: 0.46, cabEnd: 0.46,
  windows: [[-0.99, 0.34, 'front']], doors: [[-1.04, 0.4]],
  seats: { front: -0.05, rear: null, cushion: 0.84, floor: 0.64, half: 0.8 },
  bed: { type: 'service', z0: 0.5, z1: 2.76, rail: 1.42, floor: 0.95, sill: 0.56, top: 1.42, bumper: [0.44, 0.64], bumperShade: BLACK },
  pick: { ...CREW_PICK, trim: SATIN, barShade: SATIN, mirrorShade: BLACK, handle: BLACK, steps: null, backWindow: [0.62, 0.6, 1.46, 1.8], mirror: [0.2, 0.2, 0.08] },
});

const FLATBED = derive(SERVICE, {
  name: 'flatbed',
  bed: { type: 'flatbed', z0: 0.5, z1: 2.76, rail: 1.0, floor: 1.0, sill: 0.56, bumper: [0.48, 0.66], bumperShade: STEEL },
});

// Full-size van: a short hood, a steep windscreen, a tall slab-sided box with a sliding side door and barn doors.
const VAN_LOOK = {
  head: [[0.52, 0.86], [0.88, 0.85], [0.88, 1.0], [0.56, 1.01]],
  drl: [[0.56, 0.99], [0.87, 0.985], [0.87, 0.995], [0.56, 1.0]],
  grilles: [{ shape: [[-0.5, 0.74], [0.5, 0.74], [0.5, 1.0], [-0.5, 1.0]], bars: 2, bar: CHROME, barW: 0.3, surround: CHROME, n: 8 },
    { shape: [[-0.62, 0.5], [0.62, 0.5], [0.62, 0.62], [-0.62, 0.62]], n: 6 }],
  plate: [0.6, 0.8, 0],
  tail: [[0.84, 0.8], [0.96, 0.8], [0.96, 1.3], [0.86, 1.3]],
  reverse: [0.86, 0.95, 0.83, 0.88],
  trunk: [-0.9, 0.9, 0.56, 2.0],
  pipes: [-0.6], pipeY: 0.36,
  reflectors: [0.8, 0.62],
  chmsl: ['rear', 2.02],
  moulding: [-1.6, 2.7, 0.9, 0.94],
  side: { mirror: { at: [1.0, 1.36, -1.55], size: [0.24, 0.3, 0.08] }, handles: [[-1.15, 1.08], [-0.5, 1.1]], wiper: [0.66, 0.66], fuel: [1.9, 1.0], marker: { y: 0.6, yr: 0.7 } },
};
const VAN = {
  name: 'van', kind: 'pickup', L: 5.72, W: 2.02, H: 2.12,
  axles: [-1.86, 1.58], arch: { r: 0.43, y: 0.41 }, tyre: { r: 0.38, w: 0.245 }, wheelStyle: 'steel',
  under: [[-2.86, 0.42], [-2.4, 0.34], [-1.9, 0.3], [2.4, 0.3], [2.86, 0.36]],
  sill: [[-2.86, 0.5], [-2.3, 0.46], [-1.4, 0.44], [2.86, 0.46]],
  top: [[-2.76, 1.06], [-2.55, 1.12], [-2.2, 1.16], [-1.85, 1.185], [-1.72, 1.2], [-1.66, 1.21], [-1.35, 1.6], [-1.08, 1.93],
    [-0.92, 2.04], [-0.6, 2.1], [0, 2.12], [2.5, 2.12], [2.8, 2.09]],
  belt: [[-1.66, 1.2], [-0.9, 1.21], [2.8, 1.22]],
  crown: { hood: 0.04, screen: 0.08, roof: 0.05, back: 0.03 },
  cowl: -1.68, roofFront: -0.95, roofRear: 2.8, deck: null,
  tumble: 0.1, taper: [0.12, 0.02], haunch: [0.004, 0.004], shoulder: 0.06, roofEdge: 0.08,
  side: [0.035, 0.03, 0.01, 0, 0, 0.012, 0.022],
  front: { r: 0.16, ry: 0.45, bow: 0.07, cy: 0.78, blend: 0.5, rows: [0.42, 0.43, 0.52, 0.74, 0.9, 1.02],
    rake: [0.12, 0.1, 0.06, 0.03, 0.01, 0, 0, 0, 0.01, 0.04, 0.08, 0.09, 0.09, 0.09],
    bands: [UNDER, UNDER, BLACK, BLACK, BLACK, BLACK, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT] },
  rear: { r: 0.07, ry: 0.6, bow: 0.015, cy: 1.2, blend: 0.3, rows: [0.46, 0.47, 0.56, 0.74, 1.0, 1.18],
    rake: [0.06, 0.05, 0.03, 0.015, 0.005, 0, 0, 0, 0, 0, 0.004, 0.008, 0.01, 0.01],
    bands: [UNDER, BLACK, BLACK, BLACK, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT] },
  windows: [[-1.62, -1.0, 'front']],
  doors: [[-1.68, -0.96], [-0.9, 0.3]], sliding: true, blind: -0.93,
  pillar: () => BLACK, frame: BLACK, beltTrim: BLACK,
  flare: { out: 0.006, width: 0.03, shade: PAINT },
  sunroof: null,
  seats: { front: -0.72, rear: null, cushion: 0.78, floor: 0.55, half: 0.8 },
  dress: dressCar,
  look: {
    ...VAN_LOOK,
    extra: (B) => {
      // Rear door windows (one pane) over a centre seam.
      const far = B.S.lod === 'far';
      for (const sd of [1, -1]) decal(B, 'rear', rectShape(sd > 0 ? 0.06 : -0.86, sd > 0 ? 0.86 : -0.06, 1.42, 1.92), far ? 1 : 3, 1, GLASS, 0.004, false, far ? null : [0, 0, 0, CAR_PANE.REAR + 1]);
      if (B.S.lod === 'near') decal(B, 'rear', rectShape(-0.006, 0.006, 0.58, 1.98), 1, 3, SEAM, 0.006);
    },
  },
};

// Box truck: a cutaway van cab on a medium-duty chassis with a 6 m box. The box is the truck's full width.
const shiftZ = (points, dz) => points.map(([z, y]) => [z + dz, y]);
const BOX_DZ = -1.39;
const BOX = {
  ...VAN, name: 'box', kind: 'truck', L: 8.5, W: 2.45, H: 3.35, shellW: 2.02,
  axles: [-3.25, 1.85], archCount: 1, tyres: [[0.4, 0.245], [0.4, 0.5]], tracks: [0.86, 0.92], wheelStyle: 'steel',
  under: [[-4.25, 0.42], [-3.79, 0.34], [-3.29, 0.3], [-1.75, 0.32]],
  sill: [[-4.25, 0.5], [-3.69, 0.46], [-2.79, 0.44], [-1.75, 0.46]],
  top: shiftZ(VAN.top.filter(([z]) => z < -0.4), BOX_DZ),
  belt: [[-3.05, 1.2], [-1.75, 1.21]],
  cowl: -1.68 + BOX_DZ, roofFront: -0.95 + BOX_DZ, roofRear: -1.75, cabEnd: -1.75, rear: 'flat',
  windows: [[-1.62 + BOX_DZ, -1.0 + BOX_DZ, 'front']],
  doors: [[-1.68 + BOX_DZ, -0.98 + BOX_DZ]], sliding: false, blind: -0.93 + BOX_DZ,
  seats: { front: -0.72 + BOX_DZ, rear: null, cushion: 0.8, floor: 0.56, half: 0.8 },
  bed: { type: 'box', z0: -1.68, z1: 4.25, floor: 1.02, top: 3.35, half: 1.225 },
  look: {
    ...VAN_LOOK,
    plate: [0.6, null],
    tail: [[0.98, 1.1], [1.16, 1.1], [1.16, 1.32], [0.98, 1.32]],
    reverse: [1.0, 1.14, 1.36, 1.42],
    trunk: null, pipes: [], reflectors: null, chmsl: null, moulding: null,
    side: { ...VAN_LOOK.side, mirror: { at: [1.0, 1.4, -2.95], size: [0.24, 0.32, 0.08] }, handles: [[-2.55, 1.1]], fuel: null, marker: { y: 0.6, yr: 1.2, zr: 4.25 } },
    extra: null,
  },
};


/** Door tag for the trailer: it swings about the kingpin (see vehicle-paint.js, door id 9). */
const trailerTag = (kingpin) => [9, 0, kingpin, 0];

/**
 * A day-cab tractor's chassis behind the cab (frame, fifth wheel, tanks, stacks and fairing) and a 48 ft dry-van
 * trailer hung on the kingpin. Trailer vertices carry the hitch tag so the paint shader can swing it.
 */
function buildSemi(B, bed) {
  const { m, S } = B;
  const near = S.lod === 'near',
    far = S.lod === 'far';
  const body = S.body ?? PAINT;
  const { kingpin, frameEnd } = bed;
  const T = bed.trailer;
  B.zTail = T.z1;
  const cab = S.cabEnd;
  // Tractor frame, fifth wheel and drive-axle fenders.
  block(B, [-0.52, 0.52], [0.78, 1.02], [cab, frameEnd], UNDER, { probe: false, skip: far ? [3] : [] });
  block(B, [-0.72, 0.72], [1.04, 1.16], [kingpin - 0.62, kingpin + 0.5], STEEL, { probe: false });
  if (!far) {
    for (const z of [S.axles[1], S.axles[2]]) for (const sd of [1, -1]) m.box(0.62, 0.04, 0.9, sd * 0.98, 1.12, z, BLACK);
    // Fuel tanks and steps under the door, exhaust stacks behind the cab.
    for (const sd of [1, -1]) {
      m.beam([sd * 1.0, 0.78, cab - 1.15], [sd * 1.0, 0.78, cab - 0.05], 0.28, 0.28, CHROME, near ? 12 : 6);
      m.box(0.32, 0.04, 0.5, sd * 1.06, 0.5, cab - 1.45, BLACK);
      m.beam([sd * 1.1, 1.25, cab + 0.12], [sd * 1.1, 3.95, cab + 0.12], 0.075, 0.075, CHROME, near ? 10 : 5);
    }
    m.box(1.7, 0.03, 0.45, 0, 1.06, cab + 0.3, DIAMOND);
  }
  // Roof fairing up to the trailer's height.
  const yr = curve(S.top)(cab - 0.1);
  for (const sd of [1, -1]) {
    const x = sd * 1.16;
    m.tri([x, yr, cab - 0.55], [x, yr, cab], [x, T.top - 0.12, cab], body, [sd, 0, 0]);
  }
  m.quad([-1.12, yr, cab - 0.55], [1.12, yr, cab - 0.55], [1.16, T.top - 0.12, cab], [-1.16, T.top - 0.12, cab], body, [0, 0.8, -0.6]);
  m.quad([1.16, yr, cab], [-1.16, yr, cab], [-1.16, T.top - 0.12, cab], [1.16, T.top - 0.12, cab], BLACK, [0, 0, 1]);

  // The trailer.
  B.baseTag = trailerTag(kingpin);
  m.tag = B.baseTag;
  const h = T.half;
  block(B, [-h, h], [T.floor, T.top], [T.z0, T.z1], LIVERY_WHITE, { faces: [LIVERY_WHITE, LIVERY_WHITE, LIVERY_WHITE, UNDER, LIVERY_WHITE, LIVERY_WHITE] });
  block(B, [-h + 0.02, h - 0.02], [0.98, T.floor], [T.z1 - 0.16, T.z1], STEEL);
  block(B, [-h + 0.15, h - 0.15], [0.46, 0.58], [T.z1 - 0.2, T.z1 - 0.08], STEEL, { probe: false });
  lamp(B, 'rear', rectShape(h - 0.34, h - 0.06, 1.03, 1.17), TAIL, { n: 2 });
  decal(B, 'rear', rectShape(h - 0.5, h - 0.38, 1.05, 1.15), 1, 1, REVERSE, near ? 0.013 : 0.006, true);
  if (!far) {
    // Bogie, landing gear, cross-member rail and conspicuity tape.
    m.box(1.8, 0.26, 2.9, 0, T.floor - 0.2, (S.axles[3] + S.axles[4]) / 2, UNDER);
    for (const sd of [1, -1]) {
      m.box(0.1, T.floor - 0.22, 0.12, sd * 0.62, (T.floor + 0.22) / 2, T.z0 + 2.4, STEEL);
      m.box(0.22, 0.04, 0.26, sd * 0.62, 0.2, T.z0 + 2.4, STEEL);
      m.box(0.06, T.floor - 0.6, 0.06, sd * (h - 0.4), (T.floor + 0.58) / 2, T.z1 - 0.14, STEEL);
    }
    decal(B, 'side', rectShape(T.z0, T.z1, T.floor, T.floor + 0.1), near ? 10 : 3, 1, STEEL, 0.006, true);
    for (const z of [lerp(T.z0, T.z1, 0.5), T.z1 - 0.25]) decal(B, 'side', rectShape(z - 0.05, z + 0.05, T.floor + 0.14, T.floor + 0.2), 1, 1, z > T.z1 - 1 ? REFLECTOR : AMBER, 0.008, true);
    if (near) {
      for (let k = 0; k < 18; k++) {
        const z = lerp(T.z0 + 0.4, T.z1 - 0.4, k / 17);
        decal(B, 'side', rectShape(z - 0.15, z + 0.15, T.floor + 0.02, T.floor + 0.07), 1, 1, k % 2 ? REFLECTOR : DRL, 0.008, true);
      }
      // Swing doors: frame, centre seam, lock rods and hinges.
      frame(B, 'rear', -h + 0.06, h - 0.06, T.floor + 0.02, T.top - 0.08, 0.04, STEEL, 0.006);
      decal(B, 'rear', rectShape(-0.008, 0.008, T.floor + 0.05, T.top - 0.1), 1, 4, SEAM, 0.008);
      for (const x of [-0.85, -0.3, 0.3, 0.85]) decal(B, 'rear', rectShape(x - 0.015, x + 0.015, T.floor + 0.1, T.top - 0.16), 1, 4, CHROME, 0.012);
      for (const sd of [1, -1]) for (const zz of [S.axles[3], S.axles[4]]) {
        const z = zz + S.tyres[3][0] + 0.12;
        m.quad([sd * (h - 0.05), 0.22, z], [sd * (h - 0.6), 0.22, z], [sd * (h - 0.6), T.floor - 0.1, z], [sd * (h - 0.05), T.floor - 0.1, z], BLACK, [0, 0, 1]);
      }
    }
    for (const sd of [1, -1]) m.box(0.03, 0.05, 0.08, sd * (h + 0.012), T.top - 0.1, T.z0 + 0.15, AMBER);
  }
  if (near) plateOn(B, 1, 1.32, 0.01);
  m.tag = null;
  B.baseTag = null;
  B.zTail = T.z1;
}

/** Tractor front: a tall chrome grille between swept lamps, a chrome bumper, visor, mirrors and the trailer plate. */
function dressSemi(B) {
  const { S, m } = B;
  const D = S.look,
    near = S.lod === 'near',
    far = S.lod === 'far';
  lamp(B, 'front', quadShape(...D.head), HEAD, { n: 4, bezelShade: CHROME });
  if (!far) {
    for (const g of D.grilles) grille(B, quadShape(...g.shape), g);
    decal(B, 'side', quadShape(...D.headWrap), near ? 3 : 1, 1, HEAD, 0.008, true);
  }
  if (near) {
    plateOn(B, -1, D.plate[0]);
    m.box(2.2, 0.06, 0.3, 0, curve(S.top)(S.roofFront) + 0.02, S.roofFront + 0.12, BLACK);
    for (let k = -2; k <= 2; k++) {
      const hh = B.probe.top(k * 0.3, S.roofFront + 0.2);
      if (hh) m.box(0.08, 0.025, 0.04, k * 0.3, hh.p[1] + 0.01, S.roofFront + 0.2, AMBER);
    }
  }
  sideParts(B, D.side);
}

const SEMI = {
  ...VAN, name: 'semi', kind: 'truck', L: 19.6, W: 2.6, H: 4.1, shellW: 2.44,
  axles: [-8.35, -4.35, -3.05, 6.55, 7.8], archCount: 1, hitch: -3.9,
  tyre: { r: 0.51, w: 0.29 }, tyres: [[0.51, 0.29], [0.51, 0.56], [0.51, 0.56], [0.51, 0.56], [0.51, 0.56]],
  tracks: [1.03, 0.96, 0.96, 1.02, 1.02], wheelStyle: 'steel',
  arch: { r: 0.6, y: 0.52 },
  under: [[-9.8, 0.55], [-9.3, 0.5], [-8.0, 0.6], [-5.9, 0.62]],
  sill: [[-9.8, 0.8], [-8.9, 0.8], [-7.6, 0.92], [-7.35, 1.05], [-5.9, 1.05]],
  top: [[-9.72, 1.58], [-9.5, 1.7], [-9.1, 1.83], [-8.5, 1.93], [-7.8, 1.99], [-7.38, 2.02], [-7.3, 2.05], [-6.95, 2.6],
    [-6.68, 2.98], [-6.52, 3.05], [-6.1, 3.08], [-5.92, 3.07]],
  belt: [[-7.3, 2.05], [-5.92, 2.08]],
  crown: { hood: 0.06, screen: 0.07, roof: 0.05, back: 0.03 },
  cowl: -7.32, cowlPanel: 0.06, roofFront: -6.55, roofRear: -5.92, deck: null, cabEnd: -5.92, rear: 'flat',
  tumble: 0.08, taper: [0.42, 0], haunch: [0.02, 0], shoulder: 0.12, roofEdge: 0.1, side: PICKUP_SIDE, blind: undefined,
  front: { r: 0.16, ry: 0.4, bow: 0.06, cy: 1.15, blend: 0.8, rows: [0.5, 0.52, 0.6, 0.98, 1.3, 1.52],
    rake: [0.12, 0.1, 0.06, 0.02, 0.01, 0, 0, 0, 0.01, 0.04, 0.09, 0.11, 0.12, 0.12],
    bands: [UNDER, UNDER, BLACK, BLACK, CHROME, CHROME, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT, PAINT] },
  windows: [[-6.9, -6.08, 'front']],
  doors: [[-6.98, -5.99]], sliding: false,
  flare: { out: 0.03, width: 0.09, shade: PAINT },
  seats: { front: -6.4, rear: null, cushion: 1.75, floor: 1.4, half: 0.9 },
  bed: { type: 'semi', kingpin: -3.9, frameEnd: -2.55, trailer: { z0: -4.8, z1: 9.8, floor: 1.22, top: 4.1, half: 1.3 } },
  dress: dressSemi,
  look: {
    head: [[0.62, 0.98], [0.84, 0.98], [0.84, 1.18], [0.64, 1.2]],
    headWrap: [[-9.66, 1.0], [-9.4, 1.0], [-9.38, 1.18], [-9.64, 1.2]],
    grilles: [{ shape: [[-0.56, 0.99], [0.56, 0.99], [0.56, 1.5], [-0.56, 1.5]], bars: 5, bar: CHROME, barW: 0.35, surround: CHROME, n: 8 }],
    plate: [0.75, 1.32],
    side: { mirror: { at: [1.22, 2.3, -6.9], size: [0.1, 0.42, 0.12] }, handles: [[-6.2, 1.75]], wiper: [0.7, 0.7], marker: false, mirrorShade: CHROME },
  },
};

// ---------- build ----------

const VARIANTS = Object.fromEntries([COMPACT, MIDSIZE, HATCHBACK, EVSEDAN, SMALLCROSS, SEDAN2000, POLICE, MIDSUV, CROSSOVER, MINIVAN, OFFROAD, FULLSIZE, CREWCAB, LIFTED, EXTCAB, PICKUP_MID, SERVICE, FLATBED, VAN, BOX, SEMI].map((v) => [v.name, v]));

/** Variants per kind with their share of parked and traffic cars; the first is the default (base) model. */
// The road models and their shares come from the physics' table (vehicle-variants.js, with each model's real size),
// so the drawn and driven fleets cannot drift apart; this module owns the shapes.
export const CAR_VARIANTS = Object.freeze(Object.fromEntries(Object.entries(CAR_MODELS).map(([kind, list]) => [kind, list.map(([name, share]) => [name, share])])));

/**
 * Every kind this module draws: the road models above (which the physics drives at their own sizes,
 * vehicle-variants.js) and the box truck, drawn at the truck's own size. `CAR_EXTRAS` are drawn only when named:
 * a semi for a truck longer than 11 m (traffic.js) or one with `variant: 'semi'`, at its real 19.6 m.
 */
export const BODY_VARIANTS = Object.freeze({ ...CAR_VARIANTS, truck: [['box', 1]] });
export const CAR_EXTRAS = Object.freeze({ truck: ['semi'] });
const VARIANT_TOTALS = Object.fromEntries(Object.entries(BODY_VARIANTS).map(([k, list]) => [k, list.reduce((a, [, w]) => a + w, 0)]));

/** True when `kind` is drawn by this module. */
export function hasCarBody(kind) {
  return Object.hasOwn(BODY_VARIANTS, kind);
}

function fnv(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Which model a vehicle is drawn as. Parked and traffic cars vary by id; trims, players and anything else use the
 * base model unless `variant` names one.
 */
export function carVariant(kind, id, variant = null, trimmed = false) {
  const list = BODY_VARIANTS[kind];
  if (!list) return null;
  if (variant && (list.some(([n]) => n === variant) || CAR_EXTRAS[kind]?.includes(variant))) return variant;
  if (CAR_MODELS[kind]) return carModel(kind, id, variant, trimmed);
  if (trimmed || typeof id !== 'string' || !/^(park|traffic):/.test(id)) return list[0][0];
  let r = ((fnv(id) % 10007) / 10007) * VARIANT_TOTALS[kind];
  for (const [n, w] of list) if ((r -= w) < 0) return n;
  return list[0][0];
}

/**
 * Build a variant into a Mesher at a level of detail. Returns the model's layout at real size:
 * {L, W, H, wheels [[x, z, r, w, front]], seats, hood, headlamp, smoke, wheelStyle, cabin}.
 */
export function buildCarBody(m, name, lod = 'near') {
  const S = { ...prepare(VARIANTS[name]), lod };
  const top = curve(S.top),
    belt = curve(S.belt);
  S._band = (z) => {
    const region = regionOf(S, z);
    const crown = region === 'screen' ? S.crown.screen : region === 'roof' ? S.crown.roof : region === 'back' ? S.crown.back : S.crown.hood;
    const t = top(z);
    const b0 = Math.min(belt(z), t - S.crown.hood);
    return Math.max(b0, t - crown) - b0;
  };
  const probe = new Probe();
  const B = { m, probe, S, zNose: S.z0, zTail: S.z1, yCowl: top(S.cowl) };
  const shell = loft(m, probe, {
    lod,
    stations: carStations(S, lod),
    rows: carRows(S),
    front: S.front,
    rear: S.rear,
    capColour: () => S.body ?? PAINT,
    creaseZ: [S.cowl, S.deck].filter((v) => v !== null),
    colour: (a, b, zm, end, cl) => carColour(S, a, zm, end, cl),
    tag: lod === 'far' ? null : (a, b, zm, end) => carTag(S, a, zm, end),
  });
  if (S.bed) {
    buildBed(B, S.bed);
    B.zTail = S.bed.z1;
  }
  for (const [za, R, ya] of S.arches) archParts(B, za, R, ya, S.flare ?? { out: 0.006, width: 0.028, shade: S.body ?? PAINT });
  if (lod === 'near') {
    doorInners(B, shell);
    const I = S.seats;
    const mid = (S.roofFront + S.roofRear) / 2, sec = carRows(S)(mid);
    interior(B, { floor: I.floor, dash: S.cowl + 0.25, front: I.front, rear: I.rear, half: I.half,
      roof: { y: sec.p[10][1] - 0.04, half: sec.p[10][0] - 0.06, z0: S.roofFront + 0.06, z1: S.roofRear - 0.06 } });
  }
  S.dress(B);
  const tyre = (i) => S.tyres?.[i] ?? [S.tyre.r, S.tyre.w];
  const track = (i) => S.tracks?.[i] ?? (S.shellW ?? S.W) / 2 - tyre(i)[1] / 2 - 0.035;
  return {
    L: S.L, W: S.W, H: S.H,
    wheels: S.axles.flatMap((z, i) => [-1, 1].map((s) => [s * track(i), z, tyre(i)[0], tyre(i)[1], i === 0 ? 1 : 0])),
    hitch: S.hitch ?? null,
    wheelStyle: S.wheelStyle,
    seats: [[-0.38, S.seats.cushion, S.seats.front], [0.38, S.seats.cushion, S.seats.front], ...(S.seats.rear ? [[-0.38, S.seats.cushion - 0.02, S.seats.rear], [0.38, S.seats.cushion - 0.02, S.seats.rear]] : [])],
    hood: [-0.16, top(S.cowl - 0.35) + 0.02, S.cowl - 0.35],
    smoke: [0, top(S.z0 + 0.5) - 0.05, S.z0 + 0.5],
    glows: S.glows ?? [],
  };
}
