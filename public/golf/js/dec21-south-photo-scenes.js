// South side, round three (south residential, south industrial, south-west,
// Business 36 and the south edge): whole scenes fitted to Chillicothe Street
// References (December 21). Each scene was rendered from its photo's camera
// and everything per-place in the frame that did not match was corrected:
// unfitted or wrong buildings, outbuildings, kinds (steel shops and grain
// bins drawn as houses), roof forms and colours, demolished buildings and
// buildings missing from the map. Every correction lists the photos that
// show it (the first is the principal view, compared in a render from the
// same pano).
//
// Three kinds of correction:
// - SITES: buildings redrawn as data for the Industrial Road site renderer
//   (industrialSite with district 'street-view', faces in world metres with
//   y above the site floor, near/far groups), for structures the house
//   builder cannot draw well: grain elevators and bins, a quonset, steel
//   shops, storage rows, stores with canopies and their signs. The measured
//   outline, roof parts and front are kept; the kind, eave and ridge follow
//   the photos. Business signs are lettered in code (labels and simple vector
//   marks), never taken from the photos; no house numbers.
// - FITS: buildings the house builder draws well once given the photographed
//   style and openings (applyStreetFit, as in rounds one and two). None this
//   round; the hook is kept for the next.
// - finish(): buildings the photos show are gone are removed (their lots go
//   back to grass through course.vacatedLots), buildings the map lacks are
//   added with outlines measured on the NAIP 2024 tiles and in the photos,
//   and LiDAR tree returns that the photos show as roofs, bins, poles or open
//   sky are dropped by exact record while their building is fitted.
// A correction applies only to the building it was made for: a site needs
// its outline centre where it was measured and the principal pano within
// reach, a removal needs the outline centre where it was measured, and an
// addition is skipped if its id is present.
import { applyStreetFit } from './neighborhood-photo-fits.js';
import { group, frame } from './north-washington-fronts.js';

const UP = [0, 1, 0];
const TAU = Math.PI * 2;

// ---------------------------------------------------------------------------
// Plan helpers. Plan points are [x, z] in world metres (x east, z south).
const shoelace = poly => poly.reduce((s, [x, z], i) => { const [u, v] = poly[(i + 1) % poly.length]; return s + x * v - u * z; }, 0);
/** Ring ordered so that each edge's right-hand side (frame d) is outside. */
const outward = poly => (shoelace(poly) > 0 ? [...poly].reverse() : poly);
const centre = poly => poly.reduce(([x, z], [a, c]) => [x + a / poly.length, z + c / poly.length], [0, 0]);
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** n points round a circle, counter-clockwise in plan. */
export const ring = ([cx, cz], r, n, a0 = 0) => Array.from({ length: n }, (_, i) => {
  const a = a0 + i * TAU / n;
  return [cx + r * Math.cos(a), cz + r * Math.sin(a)];
});
/** A plan rectangle from an origin corner, a heading (radians, 0 = east, pi/2 = south) and two lengths. */
function plot([x, z], heading, along, across) {
  const c = Math.cos(heading), s = Math.sin(heading);
  const at = (a, b) => [x + c * a - s * b, z + s * a + c * b];
  return { at, poly: [at(0, 0), at(along, 0), at(along, across), at(0, across)] };
}

// ---------------------------------------------------------------------------
// Solid helpers on site groups (see north-washington-fronts.js Group).

/** Corrugated cylinder wall and cone cap: a grain bin. */
export function bin(g, c, r, eave, peak, { wall = '#b9bfc0', roof = '#c9cfcf', n = 16, mat = 'ROLL_UP', from = 0 } = {}) {
  const base = ring(c, r, n), lid = ring(c, r + 0.12, n);
  g.walls(base, from, eave, wall, mat);
  lid.forEach((p, i) => {
    const q = lid[(i + 1) % n], m = lerp2(p, q, 0.5);
    g.face([[p[0], eave, p[1]], [q[0], eave, q[1]], [c[0], peak, c[1]]], roof, 'METALROOF', [m[0] - c[0], r, m[1] - c[1]]);
  });
  return g;
}

/** Horizontal stiffener rings on a bin (near detail). */
export function binRings(g, c, r, heights, colour = '#8d979a', n = 16) {
  const pts = outward(ring(c, r + 0.04, n));
  for (const y of heights) pts.forEach((p, i) => {
    const f = frame(p, pts[(i + 1) % n]);
    g.quad(f, 0, y, f.L, 0.07, 0, colour, 'METAL');
  });
  return g;
}

/**
 * A rectangular building on a plan rectangle a-b-c-d (any winding) with a
 * gable, hip, shed or flat roof. ridge: 'ab' runs the ridge parallel to a-b,
 * 'bc' parallel to b-c. Walls go in `far` and `near` (near gets openings cut
 * by the `holes` per wall, [u0, u1, y0, y1] from the viewer's left), the roof
 * in `both`. Returns the outward wall frames (in outward ring order), the
 * same frames by compass name in `walls` (n, s, e, w: the wall whose outward
 * normal is closest) and the roof height at a plan point, `yAt`. `holes` may
 * be keyed by ring index or compass name.
 */
function shed(both, far, near, corners, o) {
  const { eave, wall, roof, wallMat = 'METAL', roofMat = 'METALROOF', ov = 0.3, below = -0.6, holes = {}, trim } = o;
  const type = o.type ?? 'gable', top = o.ridge ?? eave;
  const ringPts = outward(corners);
  const frames = ringPts.map((p, i) => frame(p, ringPts[(i + 1) % 4]));
  // Ridge direction: parallel to the requested side of the input rectangle.
  const [a, b, c] = corners;
  const ridgeVec = o.ridgeAlong === 'bc' ? [c[0] - b[0], c[1] - b[1]] : [b[0] - a[0], b[1] - a[1]];
  const rl = Math.hypot(...ridgeVec), rv = [ridgeVec[0] / rl, ridgeVec[1] / rl];
  const ctr = centre(corners);
  // Across-ridge half span and along-ridge half length.
  const across = q => (q[0] - ctr[0]) * -rv[1] + (q[1] - ctr[1]) * rv[0];
  const alongR = q => (q[0] - ctr[0]) * rv[0] + (q[1] - ctr[1]) * rv[1];
  const halfW = Math.max(...corners.map(q => Math.abs(across(q))));
  const halfL = Math.max(...corners.map(q => Math.abs(alongR(q))));
  // Shed roofs rise toward o.high: +1 (left of the ridge vector) or -1.
  const yAt = q => {
    const t = across(q), l = alongR(q);
    if (type === 'gable') return top - (top - eave) * Math.min(1, Math.abs(t) / halfW);
    if (type === 'hip') {
      const hipRun = halfW;
      return top - (top - eave) * Math.min(1, Math.max(Math.abs(t) / halfW, (Math.abs(l) - (halfL - hipRun)) / hipRun));
    }
    if (type === 'shed') return eave + (top - eave) * (0.5 + 0.5 * (o.high ?? 1) * t / halfW);
    return eave;
  };
  const named = {};
  frames.forEach((f, i) => {
    const p = ringPts[i], q = ringPts[(i + 1) % 4];
    const lo = Math.min(yAt(p), yAt(q));
    far.quad(f, 0, below, f.L, lo - below, 0, wall, wallMat);
    cutWall(near, f, below, lo, holes[i] ?? holes[compass(f)] ?? [], wall, wallMat);
    // Gable or shed end: the part above the lower eave.
    const mid = lerp2(p, q, 0.5);
    const cap = type === 'gable' && Math.abs(yAt(mid) - lo) > 0.05 && Math.abs(across(p) + across(q)) < 0.2 * halfW
      ? [f.p(0, lo), f.p(f.L, lo), f.p(f.L / 2, top)]
      : Math.abs(yAt(p) - yAt(q)) > 0.05 ? [f.p(0, lo), f.p(f.L, lo), f.p(f.L, yAt(q)), f.p(0, yAt(p))] : null;
    if (cap) { far.face(cap, o.gableColour ?? wall, wallMat); near.face(cap, o.gableColour ?? wall, wallMat); }
    if (trim) {
      near.box(f, -0.05, below, 0.12, yAt(p) - below, 0.035, 0.08, trim, 'PLAIN', { top: false });
      near.box(f, f.L - 0.07, below, 0.12, yAt(q) - below, 0.035, 0.08, trim, 'PLAIN', { top: false });
    }
    named[compass(f)] = f;
  });
  // Roof with overhang: offset each corner outward by ov along both axes.
  const grow = q => {
    const t = across(q), l = alongR(q);
    const tt = t + Math.sign(t) * ov, ll = l + Math.sign(l) * ov;
    return [ctr[0] + rv[0] * ll - rv[1] * tt, ctr[1] + rv[1] * ll + rv[0] * tt];
  };
  const R = corners.map(grow);
  const Y = q => {
    const t = across(q), l = alongR(q);
    // Extend the slope past the wall line for the overhang.
    if (type === 'gable') return top - (top - eave) * Math.abs(t) / halfW;
    if (type === 'shed') return eave + (top - eave) * (0.5 + 0.5 * (o.high ?? 1) * t / halfW);
    if (type === 'hip') {
      const hipRun = halfW;
      return top - (top - eave) * Math.max(Math.abs(t) / halfW, (Math.abs(l) - (halfL - hipRun)) / hipRun);
    }
    return eave;
  };
  const P3 = q => [q[0], Y(q), q[1]];
  const roofColour = roof, rm = roofMat;
  if (type === 'gable') {
    // Split along the ridge line: points on the ridge at each end.
    const e0 = [ctr[0] - rv[0] * (halfL + ov), ctr[1] - rv[1] * (halfL + ov)];
    const e1 = [ctr[0] + rv[0] * (halfL + ov), ctr[1] + rv[1] * (halfL + ov)];
    const side = s => R.filter(q => Math.sign(across(q)) === s).sort((m, n) => alongR(m) - alongR(n));
    for (const s of [-1, 1]) {
      const [m, n] = side(s);
      both.face([P3(m), P3(n), [e1[0], top, e1[1]], [e0[0], top, e0[1]]], roofColour, rm, UP);
    }
  } else if (type === 'hip' && halfL > halfW) {
    const k = halfL - halfW;
    const r0 = [ctr[0] - rv[0] * k, ctr[1] - rv[1] * k], r1 = [ctr[0] + rv[0] * k, ctr[1] + rv[1] * k];
    const sorted = [...R].sort((m, n) => Math.atan2(m[1] - ctr[1], m[0] - ctr[0]) - Math.atan2(n[1] - ctr[1], n[0] - ctr[0]));
    sorted.forEach((m, i) => {
      const n = sorted[(i + 1) % 4], mid = lerp2(m, n, 0.5);
      const near0 = alongR(mid) < 0 ? r0 : r1;
      const endFace = Math.abs(alongR(m) - alongR(n)) < 0.1;
      const pts = endFace ? [P3(m), P3(n), [near0[0], top, near0[1]]]
        : [P3(m), P3(n), ...(alongR(n) > alongR(m) ? [[r1[0], top, r1[1]], [r0[0], top, r0[1]]] : [[r0[0], top, r0[1]], [r1[0], top, r1[1]]])];
      both.face(pts, roofColour, rm, UP);
    });
  } else if (type === 'hip') {
    R.forEach((m, i) => { const n = R[(i + 1) % 4]; both.face([P3(m), P3(n), [ctr[0], top, ctr[1]]], roofColour, rm, UP); });
  } else {
    both.face(R.map(P3), roofColour, rm, UP);
  }
  // Fascia band round the roof edge (near only).
  if (o.fascia !== false) {
    const Rr = outward(R);
    Rr.forEach((m, i) => {
      const n = Rr[(i + 1) % 4];
      if (type === 'gable' && Math.abs(across(m) + across(n)) < 0.2 * halfW) {
        const mid = lerp2(m, n, 0.5);
        near.face([[m[0], Y(m) - 0.2, m[1]], [mid[0], top - 0.2, mid[1]], [mid[0], top + 0.02, mid[1]], [m[0], Y(m) + 0.02, m[1]]], o.fascia ?? trim ?? wall);
        near.face([[mid[0], top - 0.2, mid[1]], [n[0], Y(n) - 0.2, n[1]], [n[0], Y(n) + 0.02, n[1]], [mid[0], top + 0.02, mid[1]]], o.fascia ?? trim ?? wall);
      } else {
        near.face([[m[0], Y(m) - 0.2, m[1]], [n[0], Y(n) - 0.2, n[1]], [n[0], Y(n) + 0.02, n[1]], [m[0], Y(m) + 0.02, m[1]]], o.fascia ?? trim ?? wall);
      }
    });
  }
  return { frames, walls: named, yAt };
}

/** Compass name of a wall frame's outward normal. */
function compass(f) {
  const [nx, , nz] = f.n;
  return Math.abs(nx) > Math.abs(nz) ? (nx > 0 ? 'e' : 'w') : (nz > 0 ? 's' : 'n');
}

/** One wall from y0 to y1 with rectangular holes [u0, u1, hy0, hy1]. */
function cutWall(g, f, y0, y1, holes, c, m) {
  let u = 0;
  for (const [h0, h1, hy0, hy1] of [...holes].sort((x, y) => x[0] - y[0])) {
    if (h0 > u) g.quad(f, u, y0, h0 - u, y1 - y0, 0, c, m);
    if (hy0 > y0) g.quad(f, h0, y0, h1 - h0, hy0 - y0, 0, c, m);
    if (hy1 < y1) g.quad(f, h0, hy1, h1 - h0, y1 - hy1, 0, c, m);
    u = h1;
  }
  if (u < f.L) g.quad(f, u, y0, f.L - u, y1 - y0, 0, c, m);
}

/** A door, roll-up or overhead door set slightly into its hole, with a jamb frame. */
function opening(g, f, u, w, h, colour, mat = 'ROLL_UP', jamb = null, y = 0) {
  g.quad(f, u, y, w, h, -0.06, colour, mat);
  if (jamb) {
    g.box(f, u - 0.1, y, 0.1, h + 0.1, 0.03, 0.09, jamb, 'PLAIN', { top: false });
    g.box(f, u + w, y, 0.1, h + 0.1, 0.03, 0.09, jamb, 'PLAIN', { top: false });
    g.box(f, u - 0.1, y + h, w + 0.2, 0.1, 0.03, 0.09, jamb, 'PLAIN');
  }
  return [u, u + w, y, y + h];
}

/** A painted band (wainscot, stripe) along a wall from u0 to u1. */
const band = (g, f, u0, u1, y0, y1, colour, mat = 'METAL') => g.quad(f, u0, y0, u1 - u0, y1 - y0, 0.015, colour, mat);

/** A slim beam between two 3D points (conveyors, legs, braces). */
function beam(g, a, b, w, colour, mat = 'METAL') {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const l = Math.hypot(dx, dy, dz), d = Math.hypot(dx, dz) || 1;
  const u = [dz / d, 0, -dx / d];
  const v = [-dx * dy / d / l, d / l, -dz * dy / d / l];
  const corner = (p, i, j) => p.map((n, k) => n + w * (u[k] * i + v[k] * j) / 2);
  const A = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => corner(a, i, j));
  const B = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => corner(b, i, j));
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, mid = A[i].map((n, k) => (n + A[j][k]) / 2 - a[k]);
    g.face([A[i], A[j], B[j], B[i]], colour, mat, mid);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Scenes drawn as site data. Each entry: street, camera (the principal pano,
// within 39 m of the outline unless maxDistance says otherwise), views,
// kind (the kind the building should have), at (outline centre it was
// measured against) and build() returning { floorAt, groups }.
const SITES = new Map();
const site = (id, spec) => {
  if (SITES.has(id)) throw new Error('dec21 south: site ' + id + ' listed twice');
  SITES.set(id, spec);
};

// ---- Scene: Henry Street grain elevator (1920 principal; 1921, 1922, 1915,
// 1916, 1912, 0403). A wooden crib elevator clad in weathered galvanised
// sheet, its head house standing high over a hipped crib roof, a big
// corrugated bin with a white cone to its south and two smaller bins to the
// east, a rust-orange conveyor from the head house to the big bin. The map
// had the crib and the big bin as two brick-walled houses (red box in the
// before render of 1920 and 1912).
const GALV = '#a9aeac', GALV_DARK = '#8f9593', BIN = '#b6bcbc', BIN_ROOF = '#d9dddb';
function cribElevator() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  // Crib on the west block of the outline (its walls run about 6 degrees off east).
  const crib = plot([684.6, 2379.5], -0.106, 11.8, 13.2).poly;
  const { walls } = shed(both, far, near, crib, {
    type: 'hip', eave: 15.6, ridge: 18.4, ridgeAlong: 'bc', wall: GALV, roof: '#b4b8b5', wallMat: 'METAL', ov: 0.25,
    fascia: '#9da2a0',
  });
  // Head house: a tall narrow box on the crib, its long side north-south.
  const head = plot([688.4, 2381.6], -0.106, 4.6, 9.0).poly;
  shed(both, far, near, head, { type: 'gable', eave: 27.4, ridge: 28.4, ridgeAlong: 'bc', wall: GALV, roof: '#b9bdba', below: 17.4, ov: 0.15, fascia: '#9da2a0' });
  // Dark louvres high on the head house and the weathered lower crib panels.
  const hh = outward(head).map((p, i, r) => frame(p, r[(i + 1) % 4]));
  for (const f of hh) near.quad(f, f.L * 0.3, 25.6, f.L * 0.4, 1.3, 0.03, '#3a3c3b', 'LOUVER');
  for (const f of Object.values(walls)) {
    band(near, f, 0, f.L, 0, 2.4, GALV_DARK);
    near.quad(f, f.L * 0.42, 0, 2.2, 2.6, 0.02, '#4a4038', 'WOOD');
  }
  // East block: the first small bin, joined to the crib by a short gallery.
  bin(far, [701.6, 2381.5], 4.5, 11.0, 12.9, { wall: BIN, roof: '#c3c8c6', n: 8 });
  bin(near, [701.6, 2381.5], 4.5, 11.0, 12.9, { wall: BIN, roof: '#c3c8c6', n: 14 });
  binRings(near, [701.6, 2381.5], 4.5, [2.2, 4.4, 6.6, 8.8], '#97a0a2', 14);
  // Conveyor from the head house to the big bin's peak.
  beam(near, [691.5, 25.2, 2391.0], [701.0, 21.6, 2405.3], 0.55, '#a8612f');
  beam(near, [690.2, 23.0, 2391.5], [690.2, 12.0, 2394.6], 0.3, '#8a5a3c');
  return { floorAt: [690, 2386], step: 0, groups: [both.data(), far.data(), near.data()] };
}
site(1027039046, { height: [15.6, 18.4], street: 'Henry Street', camera: [621.86, 2432.11], pinned: true, views: [1920, 1921, 1922, 1915, 1916, 1912, 403],
  kind: 'industrial', at: [698.58, 2382.93], build: cribElevator });

function bigBin() {
  const both = group(), near = group({ near: true });
  bin(both, [701.0, 2405.3], 7.2, 18.4, 21.4, { wall: BIN, roof: BIN_ROOF, n: 18 });
  binRings(near, [701.0, 2405.3], 7.2, [1.1, 3.4, 5.7, 8.0, 10.3, 12.6, 14.9, 17.2], '#9aa3a5', 18);
  // Roof vent cap and the eave walkway rail.
  bin(near, [701.0, 2405.3], 0.7, 21.4, 22.0, { wall: '#c7cbca', roof: '#e3e5e3', n: 6, mat: 'METAL', from: 21.0 });
  return { floorAt: [701, 2405.3], step: 0, groups: [both.data(), near.data()] };
}
site(606867081, { height: [18.4, 21.4], street: 'Henry Street', camera: [621.86, 2432.11], pinned: true, views: [1920, 1921, 1922, 1916, 1912],
  kind: 'industrial', at: [700.98, 2405.32], build: bigBin });

// The second small bin east of the outline (rust-streaked cone in 1912) and
// the long shed west of the crib (1920; both absent from the map, outlines
// from the NAIP 2024 tiles): white ribbed steel on a black base under a white
// gable roof, its west end open timber framing with a plank door, and a lower
// grey annex with a dark doorway against the crib.
function eastBin() {
  const both = group(), near = group({ near: true });
  bin(both, [714.3, 2381.5], 4.3, 10.2, 11.8, { wall: '#b1b6b5', roof: '#a7948a', n: 14 });
  binRings(near, [714.3, 2381.5], 4.3, [2.2, 4.4, 6.6, 8.8], '#959d9f', 14);
  return { floorAt: [714.3, 2381.5], step: 0, groups: [both.data(), near.data()] };
}
function longShed() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  const main = [[634.0, 2380.8], [658.7, 2380.8], [658.7, 2393.3], [634.0, 2393.3]];
  const { walls } = shed(both, far, near, main, {
    type: 'gable', eave: 4.3, ridge: 6.1, ridgeAlong: 'ab', wall: '#e6e8e6', roof: '#eceeec', fascia: '#d9dbd9',
    holes: { w: [[3.7, 6.6, 0, 3.0]] },
  });
  band(near, walls.s, 0, walls.s.L, -0.3, 0.9, '#2b2c2d');
  band(near, walls.n, 0, walls.n.L, -0.3, 0.9, '#2b2c2d');
  // Open timber end: brown framing over the white gable and a plank door.
  band(near, walls.w, 0, walls.w.L, -0.3, 4.3, '#6f5136', 'WOOD');
  for (const u of [0.6, 2.4, 3.6, 6.7, 8.4, 10.6, 12.0]) near.box(walls.w, u, -0.2, 0.16, 4.4, 0.12, 0.1, '#5b402b', 'WOOD');
  opening(near, walls.w, 3.7, 2.9, 3.0, '#7a5434', 'WOOD', '#4d3624');
  const annex = [[658.7, 2381.2], [684.4, 2381.2], [684.4, 2393.0], [658.7, 2393.0]];
  const a = shed(both, far, near, annex, {
    type: 'gable', eave: 3.5, ridge: 4.5, ridgeAlong: 'ab', wall: '#b8bcbb', roof: '#dfe1df', fascia: '#c9ccca',
    holes: { s: [[13.0, 15.4, 0, 2.6]] },
  });
  opening(near, a.walls.s, 13.0, 2.4, 2.6, '#2a2a29', 'PLAIN');
  for (const u of [8.2, 9.3]) near.box(a.walls.s, u, -0.1, 0.8, 1.5, 0.9, 0.8, '#9da3a5', 'METAL');
  return { floorAt: [660, 2392], step: 0, groups: [both.data(), far.data(), near.data()] };
}

// ---- Scene: McCormick Street (1835 principal; 1833, 1834). A tan ribbed
// steel shop, its north gable end to the gravel lot with two brown overhead
// doors and a man door, brown corner and base trim, and the long low storage
// row to its west (six white roll-up doors on its east face, brown trim and
// jambs) under tan steel roofs. The map's single hipped yellow house and
// green roof are replaced.
function mccormickShop() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  const tan = '#c9b28b', brown = '#6c4c35';
  const shop = [[522.86, 3498.78], [532.74, 3498.6], [533.04, 3514.98], [522.66, 3515.17]];
  const s = shed(both, far, near, shop, {
    type: 'gable', eave: 5.0, ridge: 6.9, ridgeAlong: 'bc', wall: tan, roof: '#c4ae86', trim: brown, fascia: brown,
    holes: { n: [[1.0, 4.0, 0, 3.6], [5.4, 8.4, 0, 3.6], [8.75, 9.65, 0, 2.05]] },
  });
  const n = s.walls.n;
  opening(near, n, 1.0, 3.0, 3.6, '#7a5238', 'ROLL_UP', brown);
  opening(near, n, 5.4, 3.0, 3.6, '#7a5238', 'ROLL_UP', brown);
  opening(near, n, 8.75, 0.9, 2.05, '#7a5238', 'DOOR', brown);
  for (const f of Object.values(s.walls)) band(near, f, 0, f.L, -0.6, 0.35, brown);
  // Storage row, 6 roll-up doors on the east face.
  const row = [[514.56, 3472.86], [522.37, 3472.72], [522.86, 3498.78], [515.06, 3498.92]];
  const doors = [1.2, 5.2, 9.2, 13.2, 17.2, 21.2];
  const r = shed(both, far, near, row, {
    type: 'gable', eave: 2.9, ridge: 3.7, ridgeAlong: 'bc', wall: tan, roof: '#c4ae86', trim: brown, fascia: brown,
    holes: { e: doors.map(u => [u, u + 3.0, 0, 2.45]) },
  });
  for (const u of doors) opening(near, r.walls.e, u, 3.0, 2.45, '#efefeb', 'ROLL_UP', brown);
  for (const f of Object.values(r.walls)) band(near, f, 0, f.L, -0.6, 0.3, brown);
  return { floorAt: [527, 3500], step: 0, groups: [both.data(), far.data(), near.data()] };
}
site(1063050483, { height: [5.0, 6.9], street: 'McCormick Street', camera: [572.89, 3459.95], maxDistance: 75, views: [1835, 1833, 1834],
  kind: 'industrial', at: [523.49, 3495.54], build: mccormickShop });

// ---- Scene: Chillicothe Animal Hospital, Business 36 (1803 principal;
// 1801, 0293). White board-and-batten steel building under a dark grey steel
// gable roof, its gable end to the highway: a small front gable with three
// dark windows over a dark-roofed porch on stone-based timber posts that runs
// along the front and round the south-east corner, double glass doors under
// the small gable, a dark lower band, dark rake trim, and the timber monument
// sign with its barn mark by the drive. The map had a red brick house with a
// brown hip roof and a chimney.
function animalHospital() {
  const both = group(), far = group({ far: true }), near = group({ near: true }), sign = group({ near: true });
  const white = '#eef0ee', roof = '#4b5157', trim = '#3d4146', band0 = '#3f4246';
  const h = 0.022, main = plot([531.3, 3688.4], h, 22.0, 29.9);
  const m = shed(both, far, near, main.poly, {
    type: 'gable', eave: 4.2, ridge: 7.9, ridgeAlong: 'bc', wall: white, roof, trim: white, fascia: trim, ov: 0.35,
    holes: {
      s: [[2.6, 3.7, 1.0, 2.3], [6.6, 8.2, 0.9, 2.3], [10.1, 12.3, 0, 2.3], [15.2, 16.1, 0.9, 2.3], [17.6, 18.5, 0, 2.2]],
      w: [[18.6, 19.3, 1.1, 2.2], [20.2, 20.9, 1.1, 2.2], [26.2, 27.1, 0, 2.1]],
    },
  });
  const S = m.walls.s, W = m.walls.w;
  for (const [u, w, y0, y1] of [[2.6, 1.1, 1.0, 2.3], [6.6, 1.6, 0.9, 2.3], [15.2, 0.9, 0.9, 2.3], [17.6, 0.9, 0, 2.2]])
    near.quad(S, u, y0, w, y1 - y0, -0.08, [0, 0, 0.32], 'GLASS');
  near.quad(S, 10.1, 0, 2.2, 2.3, -0.1, [0, 0, 0.35], 'GLASS');
  for (const u of [10.1, 11.15, 12.2]) near.box(S, u, 0, 0.1, 2.3, -0.02, 0.1, '#2f2b28', 'PLAIN', { top: false });
  for (const [u, w, y0, y1] of [[18.6, 0.7, 1.1, 2.2], [20.2, 0.7, 1.1, 2.2], [26.2, 0.9, 0, 2.1]])
    near.quad(W, u, y0, w, y1 - y0, -0.08, [0, 0, 0.32], 'GLASS');
  for (const f of Object.values(m.walls)) band(near, f, 0, f.L, -0.6, 0.9, band0);
  // Small front gable over the doors.
  const g0 = main.at(7.1, 29.9 - 0.2), gable = [g0, main.at(15.3, 29.7), main.at(15.3, 31.4), main.at(7.1, 31.4)];
  const sg = shed(both, far, near, gable, { type: 'gable', eave: 4.6, ridge: 6.5, ridgeAlong: 'bc', wall: white, roof, fascia: trim, ov: 0.3, below: 2.9 });
  for (const u of [2.3, 3.75, 5.2]) near.quad(sg.walls.s, u, 3.5, 0.7, 0.9, 0.02, [0, 0, 0.3], 'GLASS');
  // Porch: a low dark roof on timber posts with stone bases.
  const porch = [main.at(5.4, 29.9), main.at(23.9, 29.9), main.at(23.9, 33.0), main.at(5.4, 33.0)];
  const wrap = [main.at(22.0, 20.6), main.at(23.9, 20.6), main.at(23.9, 29.9), main.at(22.0, 29.9)];
  for (const [pl, hi] of [[porch, [0, 1]], [wrap, [3, 0]]]) {
    const top = pl.map((q, i) => [q[0], hi.includes(i) ? 3.05 : 2.75, q[1]]);
    both.face(top, '#50565b', 'METALROOF', UP);
    near.face([...top].reverse().map(([x, y, z]) => [x, y - 0.02, z]), '#d8d6d0', 'PLAIN');
  }
  const front = frame(main.at(5.4, 33.0), main.at(23.9, 33.0));
  near.box(front, 0, 2.5, front.L, 0.28, 0.05, 0.2, '#4a3c33', 'WOOD');
  for (const u of [0.2, 3.6, 6.5, 9.6, 12.8, 15.6, 18.1]) {
    near.box(front, u, -0.2, 0.55, 1.15, 0.1, 0.55, '#7b6552', 'STONE');
    near.box(front, u + 0.13, 0.95, 0.28, 1.6, -0.03, 0.28, '#3e3430', 'WOOD', { top: false });
  }
  // Monument sign by the drive: timber posts, a gabled cap and a white board.
  const sf = frame([542.4, 3755.2], [545.0, 3754.6]);
  sign.box(sf, -0.15, 0, 0.18, 2.7, 0.09, 0.18, '#4b3a2e', 'WOOD').box(sf, sf.L - 0.03, 0, 0.18, 2.7, 0.09, 0.18, '#4b3a2e', 'WOOD');
  sign.box(sf, 0, 0.5, sf.L, 1.9, 0.04, 0.08, '#4b3a2e', 'WOOD');
  sign.quad(sf, 0.1, 0.62, sf.L - 0.2, 1.66, 0.045, '#eceeea').quad(sf, 0.1, 0.62, sf.L - 0.2, 1.66, -0.045, '#eceeea');
  sign.face([sf.p(-0.35, 2.7, 0.05), sf.p(sf.L + 0.35, 2.7, 0.05), sf.p(sf.L / 2, 3.1, 0.05)], '#4b3a2e', 'WOOD');
  sign.face([sf.p(sf.L + 0.35, 2.7, -0.05), sf.p(-0.35, 2.7, -0.05), sf.p(sf.L / 2, 3.1, -0.05)], '#4b3a2e', 'WOOD');
  // Barn mark: a small dark gabled shape with a white window band, then the name.
  const barn = (d, u0) => {
    sign.face([sf.p(u0, 1.75, d), sf.p(u0 + 0.42, 1.75, d), sf.p(u0 + 0.42, 2.0, d), sf.p(u0 + 0.21, 2.17, d), sf.p(u0, 2.0, d)], '#243a54');
    sign.quad(sf, u0 + 0.1, 1.86, 0.22, 0.06, d + Math.sign(d) * 0.005, '#eceeea');
  };
  barn(0.055, sf.L / 2 - 0.21);
  sign.label(sf, 0.22, 1.28, sf.L - 0.44, 0.38, 0.06, 'CHILLICOTHE', '#243a54');
  sign.label(sf, 0.4, 1.02, sf.L - 0.8, 0.2, 0.06, 'ANIMAL HOSPITAL', '#243a54');
  return { floorAt: [542, 3705], step: 0, groups: [both.data(), far.data(), near.data(), sign.data()] };
}
site(591237501, { height: [4.2, 7.9], street: 'E Business Highway 36', camera: [549.0, 3775.48], maxDistance: 75, views: [1803, 1801, 293],
  kind: 'commercial', at: [544.74, 3708.19], build: animalHospital });

// ---- Scene: Eagle Stop and its Cenex canopy, North Washington Street at
// Business 36 (1791 principal; 1793; the canopy also 1782,
// 1786). A long store of grey block under
// a dark fascia band and a pale standing-seam mansard, a stone tower with a
// hipped cap at the north-east corner carrying the Eagle Stop lettering, a
// stone pier at the south end with the On The Fly wine and spirits mark, the
// Godfather's Pizza sign on the north fascia, and the price pylon by the
// street. The fuel canopy north of the store (red fascia with the Cenex
// mark) was missing from the map; its outline is from the NAIP 2024 tiles
// and the bearings of its ends in 1791. The map had a plain brick box.
const GLASS = [0, 0, 0.3];
function wordPanel(g, f, u, y, w, h, d, board, text, ink, extra) {
  if (board) g.quad(f, u, y, w, h, d, board);
  return g.label(f, u + w * 0.06, y + h * 0.12, w * 0.88, h * 0.76, d + 0.01, text, ink, extra);
}
function eagleStop() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  const block = '#8e8d8a', stone = '#a29d95', fascia = '#2c2e31', seam = '#aeb2b3';
  const shell = [[148.14, 3661.61], [148.47, 3624.55], [168.13, 3624.71], [171.49, 3628.66], [171.42, 3637.72], [167.05, 3637.68],
    [166.93, 3651.59], [171.87, 3651.63], [171.78, 3661.82]];
  far.walls(shell, -0.6, 4.4, block, 'BLOCK');
  near.walls(shell, -0.6, 4.4, block, 'BLOCK');
  both.slab(shell, 4.4, '#d4d4cf', 'MEMBRANE');
  const ring = outward(shell);
  const fronts = ring.map((a, i) => frame(a, ring[(i + 1) % ring.length])).filter(f => f.n[0] > 0.7);
  for (const f of fronts) {
    near.quad(f, 0.6, 0.3, f.L - 1.2, 2.4, 0.02, GLASS, 'GLASS');
    for (let u = 0.6; u <= f.L - 0.6; u += (f.L - 1.2) / Math.max(1, Math.round((f.L - 1.2) / 1.6))) near.quad(f, u - 0.05, 0.3, 0.1, 2.4, 0.03, '#2a2a2a', 'METAL');
    near.box(f, -0.05, 2.95, f.L + 0.1, 1.45, 0.06, 0.12, fascia, 'METAL', { top: false });
    near.face([f.p(-0.05, 4.4, 0.06), f.p(f.L + 0.05, 4.4, 0.06), f.p(f.L + 0.05, 5.5, -1.5), f.p(-0.05, 5.5, -1.5)], seam, 'METALROOF');
  }
  // Covered walk in front of the recessed middle shops.
  const walk = [[167.05, 3637.68], [171.42, 3637.72], [171.87, 3651.63], [166.93, 3651.59]];
  const wf = frame([171.87, 3651.63], [171.42, 3637.72]);
  near.box(wf, 0, 2.95, wf.L, 1.45, 0.06, 0.12, fascia, 'METAL', { top: false });
  near.face([wf.p(0, 4.4, 0.06), wf.p(wf.L, 4.4, 0.06), wf.p(wf.L, 5.5, -1.5), wf.p(0, 5.5, -1.5)], seam, 'METALROOF');
  near.slab(walk, 2.95, '#cfcfca', 'PLAIN', [0, -1, 0]);
  both.slab(walk, 4.4, '#d4d4cf', 'MEMBRANE');
  for (const u of [0.3, 4.9, 9.4, 13.6]) near.post(...wf.p(u, 0, 0.3).filter((_, i) => i !== 1), 0.22, 0, 2.95, '#2c2e31', 'METAL');
  // South pier: stone, taller than the fascia, with the On The Fly mark.
  const south = fronts.find(f => f.a[1] > 3660) ?? fronts[0];
  near.box(south, 0.9, -0.6, 3.0, 6.4, 0.45, 0.9, stone, 'STONE');
  near.face([south.p(1.6, 4.1, 0.46), south.p(3.3, 4.6, 0.46), south.p(2.7, 4.85, 0.46), south.p(2.0, 4.45, 0.46)], '#f1f1ee');
  near.label(south, 1.0, 3.25, 2.8, 0.42, 0.47, 'ON THE FLY', '#f4f4f1');
  near.label(south, 1.0, 2.8, 2.8, 0.32, 0.47, 'WINE & SPIRITS', '#f4f4f1');
  // Godfather's Pizza on the north shop's fascia.
  const north = fronts.find(f => f.a[1] < 3640 && f.L > 8) ?? fronts[0];
  wordPanel(near, north, 2.6, 3.2, 3.6, 0.95, 0.075, '#f4f2ee', "Godfather's Pizza", '#c52230');
  // Rooftop units.
  for (const [x, z] of [[156, 3632], [160, 3645], [153, 3655]]) near.prism([[x, z], [x + 2.4, z], [x + 2.4, z + 1.6], [x, z + 1.6]], 4.4, 5.5, '#a3a5a3', 'METAL');
  // Corner tower with the Eagle Stop lettering.
  const tower = [[168.13, 3624.71], [170.92, 3622.02], [174.27, 3625.45], [171.49, 3628.66]];
  const tc = centre(tower);
  far.walls(tower, -0.6, 7.6, stone, 'STONE');
  near.walls(tower, -0.6, 4.4, stone, 'STONE');
  near.walls(tower, 4.4, 7.6, '#9ea2a4', 'METAL');
  const cap = outward(tower).map(([x, z]) => [x + (x - tc[0]) * 0.18, z + (z - tc[1]) * 0.18]);
  cap.forEach((q, i) => { const r = cap[(i + 1) % 4]; both.face([[q[0], 7.6, q[1]], [r[0], 7.6, r[1]], [tc[0], 9.1, tc[1]]], '#55595c', 'METALROOF', UP); });
  outward(tower).forEach((q, i, R) => {
    const f = frame(q, R[(i + 1) % 4]);
    if (f.n[0] + f.n[2] * 0 <= 0.3) return;
    near.label(f, 0.35, 6.25, f.L - 0.7, 0.6, 0.03, 'EAGLE', '#2e7f3e');
    near.label(f, 0.8, 5.55, f.L - 1.6, 0.55, 0.03, 'Stop', '#c62b2f');
  });
  // Price pylon by the street.
  const pf = frame([195.6, 3646.6], [197.3, 3646.6]);
  near.box(pf, -0.25, 0, 0.25, 9.4, 0.3, 0.6, '#8f9496', 'METAL', { back: true });
  for (const d of [0.32, -0.32]) {
    const side = (u, y, w, h, c, text, ink) => {
      near.quad(d > 0 ? pf : frame(pf.b, pf.a), d > 0 ? u : pf.L - u - w, y, w, h, Math.abs(d), c);
      if (text) near.label(d > 0 ? pf : frame(pf.b, pf.a), (d > 0 ? u : pf.L - u - w) + 0.08, y + 0.1, w - 0.16, h - 0.2, Math.abs(d) + 0.01, text, ink);
    };
    side(0, 6.7, pf.L, 2.5, '#f2f0ec', 'CENEX', '#8b1e3f');
    side(0, 4.6, pf.L, 2.0, '#1d2224');
    side(0, 3.6, pf.L, 0.95, '#8b1e3f', 'CAR WASH', '#f4f4f1');
    side(0, 1.2, pf.L, 2.3, '#f2f0ec', 'ON THE FLY', '#2a2a2a');
  }
  return { floorAt: [160, 3643], step: 0, groups: [both.data(), far.data(), near.data()] };
}
site(618715458, { height: [4.4, 5.5], street: 'North Washington Street', camera: [212.22, 3641.84], maxDistance: 75, views: [1791, 1793],
  kind: 'commercial', at: [167.06, 3637.74], build: eagleStop });

function cenexCanopy() {
  const both = group(), near = group({ near: true });
  const red = '#c7252d';
  const f0 = [166.5, 3620.5], f1 = [190.5, 3600.5];
  const front = frame(f0, f1), n = [front.t[2], -front.t[0]]; // toward the back (north-west)
  const back = q => [q[0] + n[0] * 13, q[1] + n[1] * 13];
  const ring = outward([f0, f1, back(f1), back(f0)]);
  both.slab(ring, 6.0, '#e9e9e6', 'METALROOF');
  near.slab(ring, 4.95, '#f2f2ef', 'PLAIN', [0, -1, 0]);
  ring.forEach((a, i) => {
    const f = frame(a, ring[(i + 1) % 4]);
    both.quad(f, 0, 4.95, f.L, 1.05, 0, red, 'METAL');
    near.quad(f, 0, 5.38, f.L, 0.12, 0.012, '#f4f4f1');
  });
  // Mark on the street face: a white field with a blue sweep and the name.
  const sf = frame(f0, f1);
  const markAt = (f, u) => {
    near.quad(f, u, 4.97, 5.0, 1.0, 0.02, '#f6f6f3');
    near.face([f.p(u, 4.97, 0.03), f.p(u + 1.1, 4.97, 0.03), f.p(u + 0.2, 5.97, 0.03), f.p(u, 5.97, 0.03)], '#1f4f9c');
    near.label(f, u + 2.1, 5.15, 1.9, 0.62, 0.035, 'CENEX', '#c7252d');
  };
  const street = ring.map((a, i) => frame(a, ring[(i + 1) % 4])).find(f => f.L > 20 && Math.abs(f.n[0] * -0.64 + f.n[2] * -0.77) > 0.9 && f.n[2] > 0) ?? sf;
  markAt(street, 7.5);
  // Columns and fuel islands.
  for (const u of [5, 12.5, 20, 27]) for (const v of [3.6, 9.4]) {
    const [x, , z] = frame(f0, f1).p(u, 0, -v);
    near.post(x, z, 0.45, 0, 4.95, '#c9cbcb', 'METAL');
    near.prism([[x - 0.9, z - 0.35], [x - 0.3, z - 0.35], [x - 0.3, z + 0.35], [x - 0.9, z + 0.35]], 0, 1.8, '#e7e7e3', 'METAL', { top: true });
  }
  return { floorAt: [178, 3606], step: 0, groups: [both.data(), near.data()] };
}

// ---- Scene: the quonset on North Washington Street (1770 principal; 1771, 1772,
// 1764). A grey corrugated quonset, its arched west end to the street: white
// siding across the foot of the end wall with three brown shingle awnings
// over dark doorways, a brick chimney showing over the north shoulder, low
// white side walls; behind it a white steel wing under a dark grey roof.
// Arch height (8 m) and span from the bearings of its crown and springing
// points in 1770; the map had a red-brown gable house on the outline.
function arch(g, x0, x1, z0, z1, spring, crown, n, wall, roof, endWall) {
  const zc = (z0 + z1) / 2, half = (z1 - z0) / 2;
  const prof = Array.from({ length: n + 1 }, (_, i) => {
    const a = Math.PI * i / n, t = -Math.cos(a);
    return [zc + half * t, spring + (crown - spring) * Math.sin(a)];
  });
  for (let i = 0; i < n; i++) {
    const [za, ya] = prof[i], [zb, yb] = prof[i + 1];
    g.face([[x0, ya, za], [x1, ya, za], [x1, yb, zb], [x0, yb, zb]], roof, 'ROLL_UP', [0, 1, zb + za - 2 * zc]);
  }
  for (const [x, s] of [[x0, -1], [x1, 1]]) {
    for (let i = 0; i < n; i++) {
      const [za, ya] = prof[i], [zb, yb] = prof[i + 1];
      g.face([[x, spring, zc], [x, ya, za], [x, yb, zb]], endWall ?? roof, 'ROLL_UP', [s, 0, 0]);
    }
    g.face([[x, -0.6, z0], [x, -0.6, z1], [x, spring, z1], [x, spring, z0]], wall, 'SIDING', [s, 0, 0]);
  }
  g.face([[x0, -0.6, z0], [x1, -0.6, z0], [x1, spring, z0], [x0, spring, z0]], wall, 'SIDING', [0, 0, -1]);
  g.face([[x0, -0.6, z1], [x1, -0.6, z1], [x1, spring, z1], [x0, spring, z1]], wall, 'SIDING', [0, 0, 1]);
  return g;
}
function quonset() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  const grey = '#9a9d9c', white = '#e9e9e4', brown = '#7a4b33';
  arch(far, 233.03, 279.36, 3484.5, 3505.8, 2.2, 8.0, 4, white, grey);
  arch(near, 233.03, 279.36, 3484.5, 3505.8, 2.2, 8.0, 10, white, grey, '#a5a8a7');
  const end = frame([233.0, 3484.5], [233.0, 3505.8]);
  band(near, end, 0, end.L, -0.6, 3.0, white, 'SIDING');
  for (const [u, w] of [[5.4, 3.9], [12.6, 3.5], [16.9, 3.5]]) {
    near.quad(end, u + 0.4, 0, w - 0.8, 2.4, 0.03, '#2b2f30', 'GLASS');
    near.face([end.p(u, 2.55, 0.03), end.p(u + w, 2.55, 0.03), end.p(u + w, 3.2, -0.0), end.p(u, 3.2, 0.0)].map(([x, y, z], i) => [x - (i < 2 ? 0.9 : 0.03), y, z]), brown, 'SHINGLE');
  }
  near.post(244.1, 3490.1, 0.65, 2.0, 8.6, '#8b4a36', 'BRICK');
  // East wing: white steel under a dark grey gable roof (outline remainder).
  shed(both, far, near, [[279.36, 3485.3], [297.96, 3485.3], [297.96, 3500.2], [279.36, 3500.2]], {
    type: 'gable', eave: 3.9, ridge: 5.3, ridgeAlong: 'ab', wall: white, roof: '#55595c', fascia: '#4a4d50', ov: 0.25 });
  shed(both, far, near, [[279.36, 3500.2], [288.06, 3500.2], [288.06, 3522.1], [279.36, 3522.1]], {
    type: 'gable', eave: 3.6, ridge: 4.9, ridgeAlong: 'bc', wall: white, roof: '#55595c', fascia: '#4a4d50', ov: 0.25 });
  return { floorAt: [240, 3495], step: 0, groups: [both.data(), far.data(), near.data()] };
}
site(385668987, { height: [2.2, 8.0], street: 'North Washington Street', camera: [208.15, 3483.65], views: [1770, 1772, 1771, 1764],
  kind: 'industrial', at: [277.28, 3499.75], build: quonset });

// ---- Scene: the State Bank branch on North Washington Street (1764
// principal; 1765, 1768, 1769). A dark red-brown brick bank under one flat roof
// with a deep beige fascia that runs on over the drive-through lanes to the
// north on brick piers, and the black pole sign by the street with the
// State Bank board and the ATM panel. The map had a brick house with a
// white portico.
function stateBank() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  const brick = '#7b4636', beige = '#d9cfb8';
  const box = [[243.4, 3441.8], [257.55, 3441.8], [257.55, 3456.5], [243.4, 3456.5]];
  const s = shed(both, far, near, box, { type: 'flat', eave: 4.0, wall: brick, roof: beige, wallMat: 'BRICK', fascia: false,
    holes: { w: [[1.6, 4.6, 0.6, 2.6], [6.0, 7.1, 0, 2.3], [9.0, 12.4, 0.6, 2.6]] } });
  const W = s.walls.w;
  for (const [u, w, y0, y1] of [[1.6, 3.0, 0.6, 2.6], [6.0, 1.1, 0, 2.3], [9.0, 3.4, 0.6, 2.6]]) near.quad(W, u, y0, w, y1 - y0, -0.08, GLASS, 'GLASS');
  // One roof over the bank and the lanes, overhanging 0.5 m.
  const roof = [[242.9, 3427.4], [255.9, 3427.4], [255.9, 3441.3], [258.05, 3441.3], [258.05, 3457.0], [242.9, 3457.0]];
  far.walls(roof, 4.0, 4.9, beige, 'STUCCO');
  near.walls(roof, 4.0, 4.9, beige, 'STUCCO');
  both.slab(roof, 4.9, '#c9c4b8', 'MEMBRANE');
  near.slab(roof, 4.0, '#ece8df', 'PLAIN', [0, -1, 0]);
  for (const [x, z] of [[246.9, 3428.6], [254.9, 3428.6], [246.9, 3434.9], [254.9, 3434.9]]) near.post(x, z, 0.8, -0.3, 4.0, brick, 'BRICK', false);
  near.prism([[250.3, 3436.0], [251.5, 3436.0], [251.5, 3437.4], [250.3, 3437.4]], 0, 1.9, '#9a9c9c', 'METAL');
  // Pole sign: State Bank board over the ATM panel.
  const pf = frame([230.0, 3452.1], [231.9, 3452.1]);
  near.box(pf, 0.7, -0.2, 0.5, 4.5, 0.25, 0.5, '#1e1f21', 'METAL', { back: true });
  for (const [f, d] of [[pf, 0.27], [frame(pf.b, pf.a), 0.27]]) {
    near.box(f, 0, 3.0, f.L, 1.55, d, 0.05, '#1e1f21', 'METAL', { top: true });
    near.quad(f, 0.06, 3.06, f.L - 0.12, 1.43, d + 0.005, '#f3f2ee');
    near.label(f, 0.18, 3.95, f.L - 0.36, 0.34, d + 0.01, 'STATE', '#c0262d');
    near.label(f, 0.18, 3.45, f.L - 0.36, 0.38, d + 0.01, 'BANK', '#c0262d');
    near.label(f, 0.35, 2.35, f.L - 0.7, 0.42, d - 0.1, 'ATM', '#f4f4f1');
  }
  return { floorAt: [250, 3446], step: 0, groups: [both.data(), far.data(), near.data()] };
}
site(525247376, { height: [4.9, 4.9], street: 'North Washington Street', camera: [207.06, 3432.24], views: [1764, 1765, 1768, 1769],
  kind: 'commercial', at: [250.7, 3441.76], build: stateBank });

// ---- Scene: Foster Heating & Air Conditioning, North Washington Street
// (1776 principal; 1778, 1779, 1785). Cream vinyl-sided shop under a grey shingle gable,
// its gable end to the street with a grey shingle pent roof across it, three
// broad windows and a glass door over a grey stone base, and the white
// Foster board with the York marks on the gable. The map had a tan house with
// a cupola.
function fosterShop() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  const cream = '#ddd6c4', shingle = '#6e7072';
  const box = [[241.61, 3546.67], [265.94, 3546.19], [266.18, 3558.05], [241.85, 3558.53]];
  const s = shed(both, far, near, box, { type: 'gable', eave: 3.2, ridge: 5.9, ridgeAlong: 'ab', wall: cream, roof: shingle,
    wallMat: 'SIDING', roofMat: 'SHINGLE', fascia: '#ecebe6', ov: 0.4,
    holes: { w: [[1.6, 3.9, 0.9, 2.5], [5.2, 7.6, 0.9, 2.5], [8.1, 9.2, 0, 2.3], [9.7, 11.2, 0.9, 2.5]] } });
  const W = s.walls.w;
  for (const [u0, u1, y0, y1] of [[1.6, 3.9, 0.9, 2.5], [5.2, 7.6, 0.9, 2.5], [8.1, 9.2, 0, 2.3], [9.7, 11.2, 0.9, 2.5]]) {
    near.quad(W, u0, y0, u1 - u0, y1 - y0, -0.06, GLASS, 'GLASS');
    near.box(W, u0 - 0.08, y1, u1 - u0 + 0.16, 0.1, 0.04, 0.08, '#f1f0ec', 'PLAIN');
  }
  for (const f of Object.values(s.walls)) band(near, f, 0, f.L, -0.4, 0.9, '#9d9b96', 'STONE');
  near.face([W.p(-0.3, 3.15, 1.0), W.p(W.L + 0.3, 3.15, 1.0), W.p(W.L + 0.3, 3.8, 0.02), W.p(-0.3, 3.8, 0.02)], shingle, 'SHINGLE');
  near.quad(W, -0.3, 3.0, W.L + 0.6, 0.15, 1.0, '#ecebe6');
  // Gable board.
  near.box(W, 2.1, 3.95, 7.7, 0.9, 0.1, 0.1, '#f4f4f2', 'PLAIN');
  near.label(W, 2.25, 4.2, 1.3, 0.36, 0.11, 'YORK', '#1d4f9c');
  near.label(W, 4.2, 4.12, 3.4, 0.6, 0.11, 'FOSTER', '#1d4f9c');
  near.label(W, 8.35, 4.2, 1.3, 0.36, 0.11, 'YORK', '#1d4f9c');
  near.face([W.p(3.7, 4.2, 0.11), W.p(4.1, 4.2, 0.11), W.p(4.1, 4.6, 0.11), W.p(3.7, 4.6, 0.11)], '#e0582c');
  return { floorAt: [242, 3552], step: 0, groups: [both.data(), far.data(), near.data()] };
}
site(144788504, { height: [3.2, 5.9], street: 'North Washington Street', camera: [208.92, 3543.6], views: [1776, 1778, 1779, 1785],
  kind: 'commercial', at: [253.9, 3552.36], build: fosterShop });

// ---- Scene: Stow-Away Storage, 2nd Street (0241). Cream ribbed-steel
// storage units under a pale steel roof: the south leg's gable end to 2nd
// Street carries the blue Stow-Away Storage board, and a row of blue roll-up
// doors runs along the west side of both legs. The map had a grey house with
// a front porch on the outline.
function stowAway() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  const cream = '#e2ded2', roof = '#e4e4df', blue = '#3c6fa8';
  const leg = [[397.55, 2210.73], [408.5, 2210.73], [408.57, 2227.6], [397.65, 2227.71]];
  const a = shed(both, far, near, leg, { type: 'gable', eave: 3.0, ridge: 4.3, ridgeAlong: 'bc', wall: cream, roof, fascia: '#d3d3cd', ov: 0.25,
    holes: { w: [0.4, 3.3, 6.2, 9.1, 12.0, 14.0].slice(0, 5).map(u => [u, u + 2.5, 0, 2.3]) } });
  const top = [[397.41, 2204.47], [418.21, 2204.27], [418.27, 2210.67], [397.55, 2210.73]];
  const b = shed(both, far, near, top, { type: 'gable', eave: 3.0, ridge: 3.9, ridgeAlong: 'ab', wall: cream, roof, fascia: '#d3d3cd', ov: 0.25,
    holes: { w: [[0.6, 3.1, 0, 2.3], [3.5, 6.0, 0, 2.3]], s: [[11.6, 14.1, 0, 2.3], [14.6, 17.1, 0, 2.3]] } });
  for (const u of [0.4, 3.3, 6.2, 9.1, 12.0]) opening(near, a.walls.w, u, 2.5, 2.3, blue, 'ROLL_UP', '#2d4f7a');
  for (const u of [0.6, 3.5]) opening(near, b.walls.w, u, 2.5, 2.3, blue, 'ROLL_UP', '#2d4f7a');
  const sw = b.walls.s;
  for (const u of [11.6, 14.6]) opening(near, sw, u, 2.5, 2.3, blue, 'ROLL_UP', '#2d4f7a');
  const end = a.walls.s;
  near.box(end, 1.6, 1.4, end.L - 3.2, 1.5, 0.06, 0.06, '#5b86c0', 'PLAIN');
  near.label(end, 1.9, 2.15, end.L - 3.8, 0.6, 0.07, 'STOW-AWAY', '#f4f6f8');
  near.label(end, 2.9, 1.6, end.L - 5.8, 0.45, 0.07, 'STORAGE', '#f4f6f8');
  return { floorAt: [403, 2216], step: 0, groups: [both.data(), far.data(), near.data()] };
}
site(748493050, { height: [3.0, 4.3], street: '2nd Street', camera: [386.48, 2240.05], views: [241], kind: 'industrial', at: [408.08, 2214.25], build: stowAway });

// ---- Scene: Green Street works (1757 principal; 1760). A one-storey red
// brick block under a low white membrane hip, steel-sash windows in its
// north wall, a brick chimney and a steel flue, with a white corrugated
// fence of loose panels in front of it. The map had a brick house with a
// white-columned porch.
function greenStreetWorks() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  const brick = '#8a4433';
  const box = [[128.23, 3407.52], [144.67, 3407.22], [144.9, 3419.42], [128.44, 3419.6]];
  const w = shed(both, far, near, box, { type: 'hip', eave: 4.0, ridge: 5.3, ridgeAlong: 'ab', wall: brick, roof: '#ecebe6', wallMat: 'BRICK', fascia: '#d9d8d2', ov: 0.3,
    holes: { n: [[4.2, 5.6, 1.4, 3.0], [9.4, 10.8, 1.4, 3.0]] } });
  for (const u of [4.2, 9.4]) near.quad(w.walls.n, u, 1.4, 1.4, 1.6, -0.05, '#55585a', 'GARAGEWIN');
  near.post(143.6, 3409.0, 0.75, 3.0, 6.7, brick, 'BRICK');
  near.post(137.0, 3412.0, 0.25, 4.5, 6.6, '#a8aaa8', 'METAL');
  const fence = [[[124.4, 3404.4], [131.0, 3404.2]], [[131.6, 3404.2], [134.4, 3404.1]], [[135.0, 3404.1], [141.0, 3404.0]], [[141.7, 3404.0], [145.6, 3403.9]]];
  for (const [p, q] of fence) {
    const f = frame(p, q);
    near.box(f, 0, -0.2, f.L, 2.5, 0.03, 0.06, '#e3e4e2', 'ROLL_UP', { top: true, back: true });
  }
  return { floorAt: [136, 3412], step: 0, groups: [both.data(), far.data(), near.data()] };
}
site(249172246, { height: [4.0, 5.3], street: 'Green Street', camera: [121.04, 3390.82], views: [1757, 1760], kind: 'industrial', at: [130.75, 3414.51], build: greenStreetWorks });

// ---- Scene: 7th Heaven, 2nd Street at Washington (1305 principal; 1308).
// A new store, built after the NAIP 2024 tiles (they show its footing
// trenches on a bare lot): tan EIFS over a red brick base with a brown
// coping, brick corner piers, five blue-and-white awnings along the east
// front and the 7th Heaven board between them and the coping. Corners from
// the bearings of the south-east corner in 1305 and 1308 and of the other
// corners in 1305, checked against the trenches. The two houses the map had
// on the lot are gone.
function seventhHeaven() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  const tan = '#e2d8c0', brick = '#8a4f3c', navy = '#1f2c6e';
  const box = [[70.4, 2204.6], [87.4, 2204.6], [87.4, 2232.5], [70.4, 2232.5]];
  far.walls(box, -0.6, 6.3, tan, 'STUCCO');
  both.slab(box, 6.3, '#cdcac2', 'MEMBRANE');
  const ring = outward(box);
  const faces = ring.map((p, i) => frame(p, ring[(i + 1) % 4]));
  const east = faces.find(f => f.n[0] > 0.9), south = faces.find(f => f.n[2] > 0.9);
  const doors = [2.0, 7.4, 12.8, 18.2, 23.6];
  for (const f of faces) {
    const holes = f === east ? doors.map((u, i) => [u, u + 3.4, i === 1 ? 0 : 0.5, 2.7]) : [];
    cutWall(near, f, -0.6, 1.5, holes.map(([a, b, y0]) => [a, b, y0, 2.7]), brick, 'BRICK');
    near.quad(f, 0, 1.5, f.L, 4.8, 0, tan, 'STUCCO');
    near.quad(f, 0, 3.85, f.L, 0.12, 0.015, '#d0c3a5');
    near.quad(f, -0.04, 6.05, f.L + 0.08, 0.27, 0.05, '#7a5a3c', 'METAL');
    for (let u = 5.5; u < f.L - 1; u += 5.5) near.quad(f, u, 1.5, 0.05, 4.55, 0.012, '#d0c3a5');
  }
  // Brick piers: full height at the south-east corner, to the awnings between bays.
  near.box(east, -0.1, -0.6, 1.2, 6.9, 0.25, 1.2, brick, 'BRICK');
  near.box(south, south.L - 1.1, -0.6, 1.2, 6.9, 0.25, 0.25, brick, 'BRICK', { top: false });
  for (const u of [6.15, 11.55, 16.95, 22.35]) near.box(east, u, -0.6, 0.8, 4.0, 0.15, 0.2, brick, 'BRICK');
  doors.forEach((u, i) => {
    near.quad(east, u, i === 1 ? 0 : 0.5, 3.4, i === 1 ? 2.7 : 2.2, -0.08, GLASS, 'GLASS');
    if (i === 1) near.box(east, u + 1.2, 0, 0.08, 2.4, -0.04, 0.08, '#2a2a2a', 'METAL');
    near.face([east.p(u - 0.1, 2.75, 1.1), east.p(u + 3.5, 2.75, 1.1), east.p(u + 3.5, 3.4, 0.02), east.p(u - 0.1, 3.4, 0.02)], '#3a5fae', 'PLAIN');
    near.quad(frame(east.p(u - 0.1, 0, 1.1).filter((_, k) => k !== 1), east.p(u + 3.5, 0, 1.1).filter((_, k) => k !== 1)), 0, 2.5, 3.6, 0.25, 0, '#f2f2ee');
  });
  // Sign: logo square and name over the strapline band.
  near.quad(east, 8.2, 4.25, 8.6, 1.55, 0.04, navy);
  near.quad(east, 8.35, 4.45, 1.15, 1.15, 0.05, '#2f5fb3');
  near.label(east, 8.45, 4.55, 0.95, 0.95, 0.06, 'S', '#ffffff');
  near.label(east, 9.7, 4.85, 6.9, 0.85, 0.06, '7th Heaven', '#ffffff');
  near.label(east, 9.7, 4.35, 6.9, 0.38, 0.06, 'DISCOUNT TOBACCO, LIQUOR & VAPE SHOP', '#ffffff');
  for (const u of [3.0, 10.0, 17.0, 24.0]) near.box(east, u, 5.8, 0.25, 0.15, 0.4, 0.4, '#3a3a3a', 'METAL');
  return { floorAt: [79, 2232], step: 0, groups: [both.data(), far.data(), near.data()] };
}

// ---------------------------------------------------------------------------
// Buildings the map lacks. Each is a complete building record; the site is
// built on first use.
const ADDED = [
  { id: -2112004, kind: 'commercial', name: '7th Heaven', poly: [[70.4, 2204.6], [87.4, 2204.6], [87.4, 2232.5], [70.4, 2232.5]],
    height: 6.3, ridge: 6.3, roof: 'flat', front: 0,
    scene: { street: '2nd Street', camera: [107.66, 2243.82], views: [1305, 1308], build: seventhHeaven, model: 'seventh-heaven' } },
  { id: -2112003, kind: 'carport', name: 'Cenex canopy', poly: [[166.5, 3620.5], [190.5, 3600.5], [182.18, 3590.51], [158.18, 3610.51]],
    height: 6.0, ridge: 6.0, roof: 'flat', front: 0.88,
    scene: { street: 'North Washington Street', camera: [212.22, 3641.84], views: [1791, 1793, 1782, 1786], build: cenexCanopy, model: 'cenex-canopy' } },
  { id: -2112001, kind: 'industrial', name: '', poly: [[634.0, 2380.8], [684.4, 2381.2], [684.4, 2393.0], [634.0, 2393.3]],
    height: 4.3, ridge: 6.1, roof: 'gable', front: Math.PI / 2,
    scene: { street: 'Henry Street', camera: [621.86, 2432.11], views: [1920, 1921, 1922, 1915], build: longShed, model: 'henry-long-shed' } },
  { id: -2112002, kind: 'industrial', name: '', poly: ring([714.3, 2381.5], 4.3, 10).map(p => p.map(v => +v.toFixed(2))),
    height: 10.2, ridge: 11.8, roof: 'flat', front: Math.PI,
    scene: { street: 'Henry Street', camera: [621.86, 2432.11], views: [1920, 1921, 1922, 1912, 403], build: eastBin, model: 'henry-east-bin' } },
];

// Buildings the photos show are gone: id -> { views, seen, at: outline centre }.
const GONE = new Map([
  // The two houses on the corner lot at 2nd and Washington: bare footings in
  // the NAIP 2024 tiles and the 7th Heaven store over both in 2026 (1305, 1308).
  [645458828, { views: [1308, 1305], seen: '7th Heaven store over the lot (2026); bare footings in NAIP 2024', at: [74.9, 2225.38] }],
  [534804400, { views: [1305, 1308], seen: '7th Heaven store over the lot (2026); bare footings in NAIP 2024', at: [89.3, 2214.17] }],
  // A small house mapped in front of the elevator annex; the 2026 photo shows a
  // pile of broken concrete there (1920, 1921).
  [1050712267, { views: [1920, 1921], seen: 'rubble pile in front of the elevator annex (May 2026)', at: [673.55, 2395.13] }],
]);

// LiDAR returns the photos show as roofs, bins or open sky, by the building
// whose scene shows them (dropped only while that building is fitted):
// [x, z, height, radius, kind].
const TREE_RETURNS = new Map([
  // Henry Street elevator: the head house (28.7 m), bin caps and edges, the
  // spout over the east bin and the long shed's roof; the NAIP tiles and
  // 1920 show no trees inside the complex. The return against the crib's west
  // wall (682.5, 2386.5) is a surveyed crown (core-crown-survey.js) and stays.
  [1027039046, [
    [696.5, 2387.5, 28.7399, 2, 0], [705.5, 2399.5, 22.0059, 1.5, 1], [710.5, 2406.5, 19.8304, 2.5, 0],
    [712.5, 2381.5, 19.9486, 6, 0], [704.5, 2413.5, 19.6469, 3.5, 0], [707.5, 2386.5, 16.4586, 3, 0],
    [707.5, 2378.5, 16.2159, 3, 1], [659.5, 2387.5, 10.7188, 5.903, 0],
    [664.5, 2385.5, 8.1547, 5.606, 0], [650.5, 2387.5, 8.1519, 5.581, 0], [637.5, 2388.5, 8.1197, 5.58, 0],
    [674.5, 2385.5, 8.0833, 5.552, 0]]],
  // Quonset on North Washington: the arch crown at the west end and three
  // hits on the east wing's roof (1770, 1764).
  [385668987, [[232.5, 3493.5, 8.8071, 1.5, 0], [293.5, 3485.5, 4.3877, 1.5, 0], [298.5, 3493.5, 3.8217, 1.5, 0], [288.5, 3485.5, 4.2077, 1.5, 0]]],
  // Cenex canopy roof: eight returns at 6.1-6.8 m over the 6 m canopy (1791, 1793).
  [-2112003, [
    [186.5, 3599.5, 6.8336, 4.811, 0], [186.5, 3603.5, 6.7471, 4.751, 0], [181.5, 3613.5, 6.3467, 4.699, 0], [179.5, 3591.5, 6.5238, 4.687, 0],
    [171.5, 3589.5, 6.5188, 4.658, 0], [177.5, 3606.5, 6.3021, 4.62, 0], [174.5, 3597.5, 6.3355, 4.514, 0], [175.5, 3615.5, 6.1471, 4.363, 0]]],
  // Eagle Stop: the tower cap and three roof units (1791).
  [618715458, [[168.5, 3622.5, 8.7914, 2.5, 1], [147.5, 3628.5, 4.6448, 1.5, 0], [172.5, 3655.5, 4.2476, 1.5, 0], [147.5, 3641.5, 4.5171, 1.5, 0]]],
  // State Bank roof and drive-through canopy edges (1764, 1765).
  [525247376, [[253.5, 3426.5, 4.3612, 1.5, 0], [258.5, 3443.5, 4.811, 1.5, 0], [256.5, 3438.5, 3.5439, 1.5, 0], [247.5, 3457.5, 4.1372, 1.5, 0],
    [242.5, 3455.5, 4.061, 2, 0]]],
  // Animal hospital: a return 17 m in front of the 1801 pano where 1801 and
  // 1803 show the utility poles by the highway, not a tree.
  [591237501, [[515.5, 3759.5, 11.7763, 2, 0]]],
  // McCormick shop: crowns above the shop and storage row where 1835 shows
  // sky, and the shop's own roof and ridge.
  [1063050483, [[513.5, 3499.5, 21.1756, 7, 0], [507.5, 3505.5, 21.5936, 6.5, 0], [533.5, 3502.5, 5.7576, 3, 0], [528.5, 3515.5, 7.0721, 2.5, 0]]],
]);

// ---------------------------------------------------------------------------
// House-builder fits (applyStreetFit): id -> spec with streetReference.
const FITS = new Map();

// ---------------------------------------------------------------------------
const built = new Map();
function siteData(key, build) {
  if (!built.has(key)) built.set(key, build());
  return built.get(key);
}
const outlineDistance = (poly, [x, z]) => Math.min(...poly.map(([a, c], i) => {
  const [b, d] = poly[(i + 1) % poly.length], dx = b - a, dz = d - c, l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((x - a) * dx + (z - c) * dz) / l2)) : 0;
  return Math.hypot(a + t * dx - x, c + t * dz - z);
}));
const atSite = (b, at) => b?.poly?.length > 2 && Math.hypot(...centre(b.poly).map((v, i) => v - at[i])) < 1.5;

// A site applies only to the outline it was measured on (centre within 1.5 m)
// seen from its principal pano: within 39 m, or the opt-in 75 m for big
// commercial and industrial lots. The grain bins stand 75-77 m from the
// nearest pano that faces them, so they are pinned by their outline alone.
function siteFit(b, s) {
  if (!atSite(b, s.at)) return b;
  const reach = s.pinned ? Infinity : Number.isFinite(s.maxDistance) && s.maxDistance <= 75 ? s.maxDistance : 39;
  if (outlineDistance(b.poly, s.camera) >= reach) return b;
  const streetReference = { street: s.street, camera: s.camera, views: s.views, ...(reach > 39 && reach <= 75 ? { maxDistance: reach } : {}) };
  const { workshop, ...rest } = b;
  return {
    ...rest,
    kind: s.kind ?? b.kind,
    ...(s.height ? { height: s.height[0], ridge: s.height[1] } : {}),
    industrialSite: { district: 'street-view', model: 'dec21-south-' + b.id, ...siteData(b.id, s.build) },
    style: { ...b.style, source: 'seen' },
    fit: { ...b.fit, streetReference },
  };
}

function addedBuilding(row) {
  const { scene, ...b } = row;
  return {
    ...b,
    industrialSite: { district: 'street-view', model: 'dec21-south-' + scene.model, ...siteData(scene.model, scene.build) },
    style: { source: 'seen' },
    fit: { streetReference: { street: scene.street, camera: scene.camera, views: scene.views } },
  };
}

export const DEC21_SOUTH_SITES = [...SITES.keys()];
export const DEC21_SOUTH_FITS = [...FITS.keys()];
export const dec21SouthIds = [...SITES.keys(), ...FITS.keys()];
export const DEC21_SOUTH_GONE = [...GONE.keys()];
export const DEC21_SOUTH_ADDED = ADDED.map(b => b.id);
export const DEC21_SOUTH_TREE_RETURNS = [...TREE_RETURNS.values()].flat();

export const dec21SouthPass = {
  name: 'South side (south residential, south industrial, south-west, Business 36 and the south edge) (round three)',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference || b.industrialSite || !Array.isArray(b.poly)) return b;
    const s = SITES.get(b.id);
    if (s) return siteFit(b, s);
    const spec = FITS.get(b.id);
    if (!spec) return b;
    if (spec.at && !atSite(b, spec.at)) return b;
    const { kind, at, ...survey } = spec;
    const fitted = applyStreetFit(b, survey);
    if (fitted === b) return b;
    const { workshop, ...rest } = fitted;
    return { ...rest, ...(kind ? { kind } : {}) };
  },
  finish(course) {
    if (!Array.isArray(course?.buildings)) return;
    const removed = [];
    const kept = course.buildings.filter(b => {
      const gone = GONE.get(b?.id);
      if (gone && atSite(b, gone.at)) { removed.push(b); return false; }
      return true;
    });
    const ids = new Set(kept.map(b => b?.id));
    for (const row of ADDED) if (!ids.has(row.id)) kept.push(addedBuilding(row));
    if (removed.length || kept.length !== course.buildings.length) course.buildings.splice(0, Infinity, ...kept);
    if (removed.length) course.vacatedLots = [...(course.vacatedLots ?? []), ...removed.map(({ id, poly }) => ({ id, poly }))];
    const fitted = new Set(course.buildings.filter(b => b?.fit?.streetReference && b.industrialSite?.model?.startsWith('dec21-south-')).map(b => b.id));
    const have = course.photoTreeExclusions ?? [];
    const key = r => r.join(',');
    const seen = new Set(have.map(key));
    const add = [...TREE_RETURNS].filter(([id]) => fitted.has(id)).flatMap(([, rows]) => rows).filter(r => !seen.has(key(r)));
    if (add.length) course.photoTreeExclusions = [...have, ...add];
  },
};
