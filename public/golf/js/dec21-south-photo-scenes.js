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

// ---- Scene: McCormick Street (1835 principal; 1833, 1834, and 5837 closer
// by). A tan ribbed steel shop, its long east side to the gravel lot with two
// brown overhead doors, orange-brown stripes and a man door at the corner; its
// north gable is blank but for one stripe and a skirt of grey planks. The long
// low storage row to its north has seven white roll-up doors, a wider one and
// a brown office door under the RENTALS board at the street end, white pipe
// bollards between them, all under tan steel roofs. The map's single hipped yellow house and
// green roof are replaced.
function mccormickShop() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  const tan = '#c9b28b', brown = '#6c4c35';
  const shop = [[522.86, 3498.78], [532.74, 3498.6], [533.04, 3514.98], [522.66, 3515.17]];
  const s = shed(both, far, near, shop, {
    type: 'gable', eave: 5.0, ridge: 6.9, ridgeAlong: 'bc', wall: tan, roof: '#c4ae86', trim: brown, fascia: brown,
    holes: { e: [[1.3, 4.7, 0, 3.9], [5.65, 9.15, 0, 3.9], [15.0, 15.95, 0, 2.05]] },
  });
  const n = s.walls.n, e = s.walls.e, stripe = '#b98350';
  opening(near, e, 1.3, 3.4, 3.9, '#7a5a4c', 'ROLL_UP', brown);
  opening(near, e, 5.65, 3.5, 3.9, '#7a5a4c', 'ROLL_UP', brown);
  opening(near, e, 15.0, 0.95, 2.05, '#7a5a4c', 'DOOR', brown);
  for (const [u, w] of [[10.9, 0.9], [13.45, 0.9]]) near.box(e, u, 0.35, w, 4.6, 0.045, 0.05, stripe, 'METAL');
  near.box(n, 0.75, 1.5, 0.95, 3.72, 0.045, 0.05, stripe, 'METAL');
  for (let i = 0; i < 6; i++) near.box(n, 0.2, -0.2 + i * 0.28, n.L - 0.5, 0.21, 0.12, 0.1, i % 2 ? '#8b8680' : '#99938c', 'WOOD');
  near.quad(e, 14.95, 2.2, 1.0, 0.5, 0.06, '#e9e9e6');
  for (const f of Object.values(s.walls)) band(near, f, 0, f.L, -0.6, 0.35, brown);
  // Storage row, its doors on the east face: seven, a wider one, the office door.
  const row = [[514.56, 3472.86], [522.37, 3472.72], [522.86, 3498.78], [515.06, 3498.92]];
  const doors = [[0.15, 1.3], [2.4, 2.1], [5.5, 2.2], [8.65, 2.25], [11.75, 2.3], [14.85, 2.3], [18.0, 2.3], [21.05, 2.95]];
  const r = shed(both, far, near, row, {
    type: 'gable', eave: 2.9, ridge: 3.7, ridgeAlong: 'bc', wall: tan, roof: '#c4ae86', trim: brown, fascia: brown,
    holes: { e: [...doors.map(([u, w], i) => [u, u + w, 0, i === 7 ? 2.45 : 2.15]), [24.4, 25.25, 0, 2.0]] },
  });
  doors.forEach(([u, w], i) => opening(near, r.walls.e, u, w, i === 7 ? 2.45 : 2.15, '#e6e8ea', 'ROLL_UP', brown));
  opening(near, r.walls.e, 24.4, 0.85, 2.0, '#8a5a45', 'DOOR', brown);
  near.box(r.walls.e, 24.15, 2.12, 1.2, 0.62, 0.09, 0.05, '#f1f1ee').label(r.walls.e, 24.25, 2.24, 1.0, 0.26, 0.11, 'RENTALS', '#2a2a2c');
  for (const u of [1.75, 4.8, 8.0, 11.2, 14.4, 17.5, 20.65, 24.1]) near.box(r.walls.e, u, -0.2, 0.12, 1.1, 0.5, 0.12, '#eceeec', 'PLAIN', { back: true });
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
  // Monument sign by the drive: two dark timber posts about 2.1 m apart under a
  // gabled cap (apex about 2.95 m), a white board with the barn mark and name,
  // and a blank white strip under it. The posts are triangulated from 1801
  // (face-on) and 1803 (about 74 degrees off, so it reads narrow there); the
  // face turns south-west to the highway.
  const sf = frame([543.08, 3753.95], [544.17, 3755.77]);
  const timber = '#3f3a35', face = '#eceeea';
  for (const u of [-0.09, sf.L - 0.09]) sign.box(sf, u, 0, 0.18, 2.42, 0.09, 0.18, timber, 'WOOD');
  // The panel's faces stand 3 cm off its thin timber core: at 5 mm the core
  // showed through them from 1801.
  sign.box(sf, 0, 0.55, sf.L, 1.82, 0.02, 0.04, timber, 'WOOD');
  for (const d of [0.05, -0.05]) {
    sign.quad(sf, 0.08, 1.05, sf.L - 0.16, 1.2, d, face).quad(sf, 0.08, 0.68, sf.L - 0.16, 0.26, d, face);
  }
  const cap = (d, inset, colour) => {
    const s0 = Math.sign(d);
    const pts = [sf.p(-0.4 + inset, 2.37 + inset * 0.5, d), sf.p(sf.L + 0.4 - inset, 2.37 + inset * 0.5, d), sf.p(sf.L / 2, 2.95 - inset, d)];
    sign.face(s0 > 0 ? pts : [pts[1], pts[0], pts[2]], colour, 'WOOD');
  };
  cap(0.05, 0, timber); cap(-0.05, 0, timber);
  cap(0.08, 0.14, '#d8d3c6'); cap(-0.08, 0.14, '#d8d3c6');
  // Barn mark: a small dark gabled shape with a white window band, then the name.
  const barn = (d, u0) => {
    sign.face([sf.p(u0, 1.68, d), sf.p(u0 + 0.56, 1.68, d), sf.p(u0 + 0.56, 1.98, d), sf.p(u0 + 0.28, 2.18, d), sf.p(u0, 1.98, d)], '#243a54');
    sign.quad(sf, u0 + 0.13, 1.8, 0.3, 0.07, d + Math.sign(d) * 0.015, face);
  };
  barn(0.07, sf.L / 2 - 0.28);
  sign.label(sf, (sf.L - 1.3) / 2, 1.36, 1.3, 0.22, 0.08, 'CHILLICOTHE', '#243a54');
  sign.label(sf, (sf.L - 1.06) / 2, 1.2, 1.06, 0.12, 0.08, 'ANIMAL HOSPITAL', '#243a54');
  return { floorAt: [542, 3705], step: 0, groups: [both.data(), far.data(), near.data(), sign.data()] };
}
site(591237501, { height: [4.2, 7.9], street: 'E Business Highway 36', camera: [549.0, 3775.48], maxDistance: 75, views: [1803, 1801, 293],
  kind: 'commercial', at: [544.74, 3708.19], build: animalHospital });

// ---- Scene: Eagle Stop and its Cenex canopy, North Washington Street at
// Business 36 (1791 principal; 1793; the canopy also 1782,
// 1786). A long store of grey block under
// a dark fascia band and a pale standing-seam mansard, a block tower with a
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
/** The Cenex mark: two red shields with the word across them. */
const SHIELDS = { drawLettering(g, w, h) {
  g.fillStyle = '#c7252d'; // two shields, notched where the word crosses them
  for (const s of [1, -1]) { const x = q => w * (0.5 + s * q); g.beginPath(); g.moveTo(x(0.5), 0); g.lineTo(x(0.2), 0); g.quadraticCurveTo(x(0.03), h * 0.2, x(0.03), h * 0.5); g.quadraticCurveTo(x(0.03), h * 0.8, x(0.2), h); g.lineTo(x(0.5), h); g.closePath(); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${h * 0.4}px Arial, sans-serif`; g.lineWidth = h * 0.05; g.strokeStyle = '#c7252d'; g.strokeText('CENEX', w / 2, h * 0.52, w * 0.94);
  g.fillStyle = '#ffffff'; g.fillText('CENEX', w / 2, h * 0.52, w * 0.94);
} };
function eagleStop() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  const block = '#8c9099', stone = '#a08d78', fascia = '#2c2e31', seam = '#aeb2b3';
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
  near.slab(walk, 4.4, '#d4d4cf', 'MEMBRANE');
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
  both.walls(tower, -0.6, 7.6, block, 'BLOCK');
  const cap = outward(tower).map(([x, z]) => [x + (x - tc[0]) * 0.18, z + (z - tc[1]) * 0.18]);
  cap.forEach((q, i) => { const r = cap[(i + 1) % 4]; near.face([[q[0], 7.6, q[1]], [r[0], 7.6, r[1]], [tc[0], 9.1, tc[1]]], '#55595c', 'METALROOF', UP); });
  far.slab(cap, 7.7, '#55595c', 'METALROOF');
  outward(tower).forEach((q, i, R) => {
    const f = frame(q, R[(i + 1) % 4]);
    if (f.n[0] + f.n[2] * 0 <= 0.3) return;
    near.label(f, 0.35, 6.25, f.L - 0.7, 0.6, 0.03, 'EAGLE', '#2e7f3e');
    near.label(f, 0.8, 5.55, f.L - 1.6, 0.55, 0.03, 'Stop', '#c62b2f');
  });
  // Price tower by the street, broadside to the traffic (crossed from 1793 and 1782): grey posts at both ends, and from the top
  // the Cenex shields, three price rows, the car wash board, the On The Fly screen and a red Godfather's board.
  const tower2 = group({ near: true, at: [193.4, 3647.5] }), grey = '#87929a', E = 194.7, W = 192.1, N = 3647.28, S = 3647.72;
  const faces = [frame([E, N], [W, N]), frame([W, S], [E, S])], T = faces[0].L;
  for (const u of [0, T - 0.3]) tower2.box(faces[0], u, -1.6, 0.3, 9.7, 0.05, 0.54, grey, 'METAL', { back: true });
  tower2.box(faces[0], 0.3, 1.2, T - 0.6, 6.9, 0, 0.44, grey, 'METAL', { back: true, bottom: true, sides: false });
  for (const f of faces) {
    const w = T - 0.7;
    tower2.quad(f, 0.35, 6.3, w, 1.7, 0.02, '#eeedea').label(f, 0.52, 6.42, w - 0.34, 1.46, 0.03, 'CENEX', '#ffffff', SHIELDS);
    tower2.quad(f, 0.35, 4.72, w, 1.5, 0.02, '#1b2023');
    for (const [k, c, price, ink] of [[2, '#a5283a', '3.55', '#ff4a35'], [1, '#a5283a', '3.35', '#ff4a35'], [0, '#1f6a5c', '4.15', '#58e06a']])
      tower2.quad(f, 0.38, 4.78 + k * 0.48, w * 0.48, 0.42, 0.03, c).label(f, 0.42 + w * 0.5, 4.8 + k * 0.48, w * 0.44, 0.38, 0.03, price, ink);
    tower2.quad(f, 0.45, 3.93, w - 0.2, 0.68, 0.02, '#a5283a').label(f, 0.55, 3.98, w - 0.4, 0.58, 0.03, 'CAR WASH', '#ffffff');
    tower2.quad(f, 0.35, 1.85, w, 1.95, 0.02, '#15181a').quad(f, 0.5, 1.95, w - 0.3, 1.75, 0.03, '#e6e0f2').label(f, 0.62, 2.12, w - 0.54, 0.3, 0.04, 'ON THE FLY', '#2b2b33');
    tower2.face([f.p(0.62, 2.75, 0.04), f.p(1.15, 2.85, 0.04), f.p(T - 0.62, 3.3, 0.04), f.p(1.3, 3.25, 0.04)], '#2b2b33', 'PLAIN', f.n);
    tower2.quad(f, 0.35, 1.25, w, 0.52, 0.02, '#b3262e').label(f, 0.5, 1.3, w - 0.3, 0.42, 0.03, "Godfather's Pizza", '#f7efe6');
  }
  // Red umbrellas over the patio tables in front of the middle shops.
  for (const z of [3647.4, 3643.9, 3640.3]) {
    near.post(172.5, z, 0.07, -0.1, 2.35, '#2c2e31', 'METAL', false);
    for (let i = 0; i < 6; i++) { const q = k => [172.5 + 1.25 * Math.cos(k * Math.PI / 3), 1.95, z + 1.25 * Math.sin(k * Math.PI / 3)]; near.face([q(i), q(i + 1), [172.5, 2.42, z]], '#c4242c', 'PLAIN', UP); }
  }
  // Tall Cenex pole sign behind the shop (crossed from 1791 and 1786: 21.8 m to the top).
  const tall = group({ at: [129.6, 3640.1] }), tf = frame([129.75, 3642.15], [129.75, 3638.05]);
  tall.box(tf, 1.83, -1, 0.44, 19.6, 0.07, 0.44, '#8d999f', 'METAL', { top: false, back: true }).box(tf, 0, 18.4, 4.1, 3.4, 0.35, 0.7, '#7f8a8f', 'PLAIN', { back: true, bottom: true });
  for (const f of [tf, frame([129.45, 3638.05], [129.45, 3642.15])]) {
    tall.quad(f, 0.1, 18.5, 3.9, 3.2, 0.36, '#e9e8e4');
    tall.label(f, 0.45, 18.85, 3.2, 2.5, 0.375, 'CENEX', '#ffffff', SHIELDS);
  }
  return { floorAt: [160, 3643], step: 0, groups: [both.data(), far.data(), near.data(), tall.data(), tower2.data()] };
}
site(618715458, { height: [4.4, 5.5], street: 'North Washington Street', camera: [212.22, 3641.84], maxDistance: 75, views: [1791, 1793],
  kind: 'commercial', at: [167.06, 3637.74], build: eagleStop });

const CENEX = [[186.7, 3613.8], [190.4, 3602], [179, 3586.6], [165.6, 3588.4], [163, 3600.2], [174.4, 3615.7]];
function cenexCanopy() {
  // A long hexagon (corners crossed from 1786 and 1791, and matching the roof's LiDAR returns), pointed toward the
  // street, with a narrow link roof back to the shop's tower.
  const both = group(), near = group({ near: true }), far = group({ far: true }), red = '#b3222b', y0 = 4.95, h = 1.05;
  const ring = outward(CENEX);
  both.slab(ring, y0 + h, '#e9e9e6', 'METALROOF'); near.slab(ring, y0, '#f2f2ef', 'PLAIN', [0, -1, 0]);
  const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05;
  ring.forEach((p, i) => {
    const f = frame(p, ring[(i + 1) % ring.length]); both.quad(f, 0, y0, f.L, h, 0, red, 'PLAIN');
    // White corner fields with a curved edge; the two street faces also carry the red mark and the blue sweep.
    const corner = (left, w, mark) => {
      const at = u => left ? u : f.L - u, arc = Array.from({ length: 7 }, (_, k) => [w + 1.5 * Math.cos((k * Math.PI) / 12), (h * k) / 6]);
      const field = [[0, 0], ...arc, [0, h]].map(([u, v]) => f.p(at(u), y0 + v, 0.015)); near.face(field, '#f4f4f1', 'PLAIN', f.n);
      if (!mark) return;
      for (let k = 0; k < 6; k++) near.face([[arc[k][0], arc[k][1]], [arc[k][0] + 0.75, arc[k][1]], [arc[k + 1][0] + 0.75, arc[k + 1][1]], [arc[k + 1][0], arc[k + 1][1]]].map(([u, v]) => f.p(at(u), y0 + v, 0.02)), '#2f6db5', 'PLAIN', f.n);
      const u = left ? 1.6 : f.L - 3.4;
      near.quad(f, u, y0 + 0.12, 1.8, h - 0.24, 0.025, '#c7252d').label(f, u + 0.08, y0 + 0.3, 1.64, 0.45, 0.035, 'CENEX', '#ffffff');
    };
    const east = same(p, CENEX[0]) || same(p, CENEX[1]), street = [p, ring[(i + 1) % ring.length]];
    const has = q => street.some(r => same(r, q));
    if (has(CENEX[1]) && has(CENEX[2])) corner(same(p, CENEX[1]), 3.6, true);
    else if (has(CENEX[0]) && has(CENEX[5])) corner(same(p, CENEX[0]), 3.6, true);
    else if (east) { corner(true, 0.9); corner(false, 0.9); }
    else if (has(CENEX[3])) corner(same(p, CENEX[3]), 0.8);
  });
  const link = outward([[170.9, 3622], [174, 3625.2], [184, 3614.9], [177, 3615.6]]);
  both.slab(link, 5.6, '#e9e9e6', 'METALROOF'); near.walls(link, 4.95, 5.6, red, 'PLAIN').slab(link, 4.95, '#f2f2ef', 'PLAIN', [0, -1, 0]);
  // Round white columns in two rows of four across the roof and a pair under each point, with the pumps between them.
  const at = (d, e) => [190.4 - 0.65 * d + 0.76 * e, 3602 - 0.76 * d - 0.65 * e], round = (g, [x, z], r, a, b, c, n) =>
    g.prism(Array.from({ length: n }, (_, k) => [x + r * Math.cos((k * 2 * Math.PI) / n), z + r * Math.sin((k * 2 * Math.PI) / n)]), a, b, c, 'METAL', { top: false });
  for (const [d, row] of [[5, [-3.5, -8, -13, -17.5]], [14.3, [-3.5, -8, -13, -17.5]], [-1.6, [-9.3, -11.9]], [21.2, [-9.3, -11.9]]]) for (const e of row) {
    round(near, at(d, e), 0.2, -0.5, y0, '#eceeec', 8);
    // From afar the two long rows of columns are flat strips, front and back.
    if (d > 0 && d < 20) for (const k of [0.18, -0.18]) { const f = frame(at(d, e + k), at(d, e - k)); far.quad(f, 0, -0.5, f.L, y0 + 0.5, 0, '#eceeec', 'METAL'); }
  }
  for (const d of [5, 14.3]) for (const e of [-5.7, -10.5, -15.3]) {
    const [x, z] = at(d, e), f = frame(at(d + 0.42, e - 0.55), at(d + 0.42, e + 0.55));
    near.post(x, z, 1.5, -0.5, 0.14, '#b9b7b0', 'CONCRETE');
    near.box(f, 0, 0.14, f.L, 1.75, 0, 0.84, '#dfe1de', 'PLAIN', { back: true }).box(f, -0.05, 1.89, f.L + 0.1, 0.3, 0.05, 0.94, red, 'PLAIN', { back: true });
    for (const q of [f, frame(at(d - 0.42, e + 0.55), at(d - 0.42, e - 0.55))]) near.quad(q, 0.16, 0.72, 0.78, 1.02, 0.02, '#24282b').quad(q, 0.28, 1.26, 0.44, 0.32, 0.035, '#aebcb6').label(q, 0.1, 1.93, 0.9, 0.2, 0.06, 'CENEX', '#ffffff');
  }
  return { floorAt: [178, 3606], step: 0, groups: [both.data(), far.data(), near.data()] };
}

// ---- Scene: the quonset on North Washington Street (1770 principal; 1771, 1772,
// 1764). A grey lap-sided false front five metres high with an arched crown over
// it, three dark windows with green shutters under brown shingle awnings. Behind
// it white steel slopes rise from low siding walls to a raised band under the
// arched roof; a grey roof section and a brick chimney stand by the front, a brown
// shingle awning runs along the south side, and a tan wing with three white
// overhead doors faces the yard. The map had a red-brown gable house here. Heights from the straightened wall in 1770, places
// along the sides from bearings in 1764 and 1772.
function quonset() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  const x0 = 233.03, x1 = 279.36, z0 = 3484.5, z1 = 3505.8, zc = 3495.16, R = 9.4, yc = 0.8, UP = [0, 1, 0];
  const lap = '#b4b0a6', cream = '#e0dcd1', steel = '#dadfe0', grey = '#a7adb1', brown = '#6d4f44', dark = '#23282a';
  const crownAt = h => yc + Math.sqrt(R * R - h * h);
  const front = frame([x0, z0], [x0, z1]), mid = zc - z0;
  // False front: a rectangle to 6.05 m and the arc over it.
  for (const [g, n] of [[near, 12], [far, 4]]) {
    const arc = Array.from({ length: n + 1 }, (_, i) => { const h = -7.8 + 15.6 * i / n; return [mid + h, crownAt(h)]; });
    g.face([front.p(0, -0.4), front.p(front.L, -0.4), front.p(front.L, 6.05), ...arc.reverse().map(([u, y]) => front.p(u, y)), front.p(0, 6.05)], lap, 'SIDING', front.n);
    if (g === near) for (let i = 0; i < n; i++) { const [p, q] = [arc[i], arc[i + 1]]; g.face([front.p(p[0], p[1], 0.05), front.p(q[0], q[1], 0.05), front.p(q[0], q[1] + 0.13, 0.05), front.p(p[0], p[1] + 0.13, 0.05)], '#e6e6e1', 'PLAIN', front.n); }
  }
  // Long roof: slopes from the walls to a raised band, the arch above it. By the front both sides
  // stand out to a lower band, 14 m long on the north (1764) and 11 m on the south (1772).
  const run = (g, side, a, b, h, foot, top, eave, colour, n) => {
    const z = v => zc + side * v, out = [0, 2, side];
    g.face([[a, eave - 0.1, z(10.95)], [b, eave - 0.1, z(10.95)], [b, foot, z(h)], [a, foot, z(h)]], colour, 'METALROOF', out);
    g.face([[a, foot, z(h)], [b, foot, z(h)], [b, top, z(h)], [a, top, z(h)]], '#cfd2d1', 'METAL', [0, 0, side]);
    for (let i = 0; i < n; i++) {
      const p = (h + 0.25) * (1 - i / n), q = (h + 0.25) * (1 - (i + 1) / n), y = v => Math.max(crownAt(v), i || v < h ? 0 : top);
      g.face([[a, y(p), z(p)], [b, y(p), z(p)], [b, crownAt(q), z(q)], [a, crownAt(q), z(q)]], grey, 'METALROOF', out);
    }
  };
  run(near, -1, x0 + 0.05, 247.5, 7.4, 5.7, 6.8, 3.6, grey, 4); run(near, -1, 247.5, 272, 4.6, 7.55, 8.95, 3.6, steel, 4);
  run(near, 1, x0 + 0.05, 244.3, 7.4, 6.0, 6.8, 4.1, grey, 4); run(near, 1, 244.3, 272, 4.6, 7.55, 8.95, 4.1, steel, 4);
  // From afar: two planes a side.
  for (const side of [-1, 1]) for (const [p, y, q, t, colour] of [[10.95, side < 0 ? 3.5 : 4, 4.9, 7.9, steel], [4.9, 7.9, 0, 10.2, grey]])
    far.face([[x0 + 0.05, y, zc + side * p], [272, y, zc + side * p], [272, t, zc + side * q], [x0 + 0.05, t, zc + side * q]], colour, 'METALROOF', [0, 2, side]);
  // Ends of the raised roof, and the plain slopes that close the last seven metres.
  for (const side of [-1, 1]) {
    const z = v => zc + side * v, eave = side < 0 ? 3.6 : 4.1;
    both.face([[272, eave - 0.1, z(10.95)], [x1, eave - 0.1, z(10.95)], [x1, 7.9, zc], [272, 7.9, zc]], steel, 'METALROOF', [0, 2, side]);
    near.face([[272, 7.55, z(4.6)], [272, 8.95, z(4.6)], [272, 10.2, zc], [272, 7.55, zc]], '#cfd2d1', 'METAL', [1, 0, 0]);
  }
  both.face([[x1, -0.6, z0], [x1, -0.6, z1], [x1, 4.1, z1], [x1, 7.9, zc], [x1, 3.6, z0]], cream, 'SIDING', [1, 0, 0]);
  for (const [x, side, foot] of [[247.5, -1, 5.7], [244.3, 1, 6]]) near.face([[x, foot, zc + side * 7.4], [x, 6.8, zc + side * 7.4], [x, 8.95, zc + side * 4.6], [x, 7.55, zc + side * 4.6]], '#cfd2d1', 'METAL', [1, 0, 0]);
  const north = frame([x1, z0], [x0, z0]), south = frame([x0, z1], [x1, z1]);
  both.quad(north, 0, -0.6, north.L, 4.2, 0, cream, 'SIDING').quad(south, 0, -0.6, south.L, 4.7, 0, cream, 'SIDING');
  near.post(243.5, 3490, 0.8, 5.5, 10.4, '#8b4a36', 'BRICK');
  // Front windows: dark glass, shutters, shingle awnings on cream returns.
  for (const [u, w] of [[6.4, 2.45], [12.8, 2.2], [16.95, 2.2]]) {
    near.quad(front, u, 1.72, w, 1.85, 0.03, '#e8e8e3').quad(front, u + 0.06, 1.8, w - 0.12, 1.72, 0.045, dark, 'GLASS');
    for (const v of [u - 0.42, u + w]) near.quad(front, v, 1.72, 0.42, 1.85, 0.05, '#3f7472', 'LOUVER');
    const a = u - 0.4, b = u + w + 0.4;
    near.face([front.p(a, 3.5, 0.95), front.p(b, 3.5, 0.95), front.p(b, 4.6, 0.04), front.p(a, 4.6, 0.04)], brown, 'SHINGLE', [-1, 1, 0]);
    for (const v of [a, b]) near.face([front.p(v, 3.5, 0), front.p(v, 3.5, 0.95), front.p(v, 4.6, 0.04)], '#5f3a28', 'WOOD', [0, 0, v === a ? -1 : 1]);
    far.quad(front, u, 1.72, w, 1.85, 0.03, dark);
  }
  near.quad(front, 0, 3.68, front.L, 0.05, 0.04, '#e4e2da');
  for (const [u, y] of [[9.75, 5.5], [11.1, 5.35], [12.3, 5.5], [10.2, 8.55], [11.1, 8.5], [12.05, 8.55]]) near.box(front, u, y, 0.18, 0.16, 0.2, 0.2, '#d8cfb8', 'PLAIN', { bottom: true });
  // South side: the long awning, a lower one beyond it, windows, doors.
  for (const [a, b, hi, lo] of [[0.1, 13.5, 4.15, 3.25], [13.5, 22.5, 3.6, 2.95]]) {
    near.face([south.p(a, lo, 1.5), south.p(b, lo, 1.5), south.p(b, hi, 0.04), south.p(a, hi, 0.04)], brown, 'SHINGLE', [0, 1, 1]).quad(south, a, lo - 0.14, b - a, 0.14, 1.5, '#e8e6df');
    near.face([south.p(b, lo, 0), south.p(b, lo, 1.5), south.p(b, hi, 0.04)], cream, 'SIDING', [1, 0, 0]);
  }
  for (const [u, w] of [[0.9, 2.2], [4, 3], [10, 2.3], [20.9, 0.8], [25.2, 1.1], [29, 1.7]]) near.quad(south, u, 1.55, w, 1.35, 0.03, '#efeee9').quad(south, u + 0.07, 1.62, w - 0.14, 1.21, 0.045, dark, 'GLASS');
  near.quad(south, 7.9, 0.5, 0.95, 2.1, 0.04, '#6a5a4c', 'DOOR').quad(south, 14.3, 0.3, 1.9, 2.2, 0.04, '#f2f2ef', 'DOOR');
  // North side: a small entrance under a flat brown awning, a double window, a white door and one more window.
  const n = x => x1 - x;
  near.face([north.p(n(248.5), 3.05, 1.2), north.p(n(239.8), 3.05, 1.2), north.p(n(239.8), 3.5, 0.04), north.p(n(248.5), 3.5, 0.04)], '#6e4a38', 'SHINGLE', [0, 1, -1]).quad(north, n(248.5), 2.92, 8.7, 0.14, 1.2, '#4c3b31');
  for (const [x, w] of [[247.65, 0.7], [246.85, 0.7], [242.1, 0.8]]) near.quad(north, n(x), 1.6, w, 1.05, 0.03, '#efeee9').quad(north, n(x) + 0.06, 1.66, w - 0.12, 0.93, 0.045, dark, 'GLASS');
  near.quad(north, n(245.7), 0.7, 0.9, 2.05, 0.04, '#f4f4f1', 'DOOR').box(north, n(239), 0.6, 0.85, 0.8, 0.75, 0.6, '#a9adab', 'LOUVER', { back: true }).box(north, north.L - 0.2, 0.6, 0.1, 3, 0.12, 0.1, '#eceae4', 'METAL');
  // Black sign cabinet edge-on to the street: bracketed to the front, a post under its outer end (blank in 1770 and 1772). The evergreen by the yard.
  near.post(230.15, 3504.68, 0.14, -0.6, 3.7, '#1f2122', 'METAL').post(232.5, 3504.68, 0.1, 5.2, 5.3, '#3a3d3f', 'METAL');
  for (const f of [frame([232.05, 3504.4], [230, 3504.4]), frame([230, 3504.95], [232.05, 3504.95])]) near.box(f, 0, 3.65, 2.05, 1.95, 0, 0.27, '#232527', 'METAL', { bottom: true, back: true }).quad(f, 0.05, 5.05, 1.95, 0.5, 0.02, '#8d9193');
  for (let i = 0; i < 7; i++) { const p = k => [237.9 + 1.25 * Math.cos(k * 0.8976), 0.3, 3507.9 + 1.25 * Math.sin(k * 0.8976)]; near.face([p(i), p(i + 1), [237.9, 3.1, 3507.9]], '#3f5b34', 'LEAF', [Math.cos((i + 0.5) * 0.8976), 0.5, Math.sin((i + 0.5) * 0.8976)]); }
  // East wing: white steel under a dark grey gable roof, and the tan wing with its three white doors to the yard.
  shed(both, far, near, [[279.36, 3485.3], [297.96, 3485.3], [297.96, 3500.2], [279.36, 3500.2]], {
    type: 'gable', eave: 3.9, ridge: 5.3, ridgeAlong: 'ab', wall: '#e9e9e4', roof: '#55595c', fascia: '#4a4d50', ov: 0.25 });
  shed(both, far, near, [[279.36, 3500.2], [288.06, 3500.2], [288.06, 3522.1], [279.36, 3522.1]], {
    type: 'gable', eave: 3.6, ridge: 4.9, ridgeAlong: 'bc', wall: '#cdbd9e', wallMat: 'SIDING', roof: '#6d7377', fascia: '#6d7377', ov: 0.25 });
  const yard = frame([279.36, 3500.2], [279.36, 3522.1]);
  for (const u of [6.9, 11.0, 15.0]) { near.quad(yard, u, -0.3, 3, 2.95, 0.04, '#eeeeea', 'SECTIONAL_GARAGE'); }
  return { floorAt: [240, 3495], step: 0, groups: [both.data(), far.data(), near.data()] };
}
site(385668987, { height: [3.6, 10.2], street: 'North Washington Street', camera: [208.15, 3483.65], views: [1770, 1772, 1771, 1764],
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
  const cream = '#e2ded2', roof = '#e4e4df', blue = '#54749c';
  const leg = [[397.55, 2210.73], [408.5, 2210.73], [408.57, 2227.6], [397.65, 2227.71]];
  const a = shed(both, far, near, leg, { type: 'gable', eave: 3.0, ridge: 4.3, ridgeAlong: 'bc', wall: cream, roof, fascia: '#d3d3cd', ov: 0.25,
    holes: { w: [0.4, 3.3, 6.2, 9.1, 12.0, 14.0].slice(0, 5).map(u => [u, u + 2.5, 0, 2.3]), e: [0.3, 3.6, 7.5, 10.7, 13.9].map(u => [u, u + 2.7, 0, 2.3]) } });
  const top = [[397.41, 2204.47], [418.21, 2204.27], [418.27, 2210.67], [397.55, 2210.73]];
  const b = shed(both, far, near, top, { type: 'gable', eave: 3.0, ridge: 3.9, ridgeAlong: 'ab', wall: cream, roof, fascia: '#d3d3cd', ov: 0.25,
    holes: { w: [[0.6, 3.1, 0, 2.3], [3.5, 6.0, 0, 2.3]], e: [0.35, 2.55, 4.6].map(u => [u, u + 1.65, 0, 2.2]), s: [[11.6, 14.1, 0, 2.3], [14.6, 17.1, 0, 2.3]] } });
  for (const u of [0.4, 3.3, 6.2, 9.1, 12.0]) opening(near, a.walls.w, u, 2.5, 2.3, blue, 'ROLL_UP', '#2d4f7a');
  for (const u of [0.6, 3.5]) opening(near, b.walls.w, u, 2.5, 2.3, blue, 'ROLL_UP', '#2d4f7a');
  const sw = b.walls.s;
  for (const u of [11.6, 14.6]) opening(near, sw, u, 2.5, 2.3, blue, 'ROLL_UP', '#2d4f7a');
  // The Vine Street side has its own row: six bays on the long leg, two on the north block (2135).
  for (const u of [0.3, 3.6, 7.5, 10.7, 13.9]) opening(near, a.walls.e, u, 2.7, 2.3, blue, 'ROLL_UP', '#2d4f7a');
  for (const u of [0.35, 2.55, 4.6]) opening(near, b.walls.e, u, 1.65, 2.2, blue, 'ROLL_UP', '#2d4f7a');
  const end = a.walls.s;
  // Pale blue board (0241), its lettering stretched across it; the third line is a phone number and is left out.
  const wide = { drawLettering(g, w, h, text = this.text) { g.font = `900 ${h}px Arial, Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = this.ink; g.save(); g.translate(w / 2, h * 0.54); g.scale(w / Math.max(1, g.measureText(text).width), 1); g.fillText(text, 0, 0); g.restore(); } };
  near.box(end, 2.4, 1.6, 6.1, 1.25, 0.06, 0.06, '#7fa3d6', 'PLAIN');
  near.label(end, 3.35, 2.28, 4.2, 0.5, 0.07, 'STOW-AWAY', '#f7f8f8', wide);
  near.label(end, 4.35, 1.92, 2.4, 0.3, 0.07, 'STORAGE', '#f7f8f8', wide);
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
  const tan = '#ddd3c1', brick = '#7d5a4b', navy = '#2a4684';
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
  // Sign: the logo square, the name in white cut-out letters with a blue edge, and the blue strapline band under it.
  near.box(east, 7.5, 4.0, 1.75, 1.75, 0.1, 0.1, '#234a94').label(east, 7.6, 4.1, 1.55, 1.55, 0.11, 'S', '#ffffff', { drawLettering(g, w, h) {
    g.strokeStyle = '#ffffff'; g.lineWidth = w * 0.07; g.beginPath(); g.arc(w * 0.5, h * 0.5, w * 0.36, 0.5, 2.9); g.stroke(); g.beginPath(); g.arc(w * 0.5, h * 0.5, w * 0.36, 3.6, 6.1); g.stroke();
    g.beginPath(); g.moveTo(w * 0.5, h * 0.22); g.lineTo(w * 0.5, h * 0.78); g.moveTo(w * 0.24, h * 0.5); g.lineTo(w * 0.76, h * 0.5); g.stroke();
  } });
  near.label(east, 9.45, 4.6, 7.3, 1.2, 0.07, '7th Heaven', '#ffffff', { drawLettering(g, w, h) {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = `900 ${h * 0.92}px Arial, sans-serif`;
    g.strokeStyle = '#234a94'; g.lineWidth = h * 0.16; g.strokeText('7th Heaven', w / 2, h * 0.53, w * 0.96); g.fillStyle = '#ffffff'; g.fillText('7th Heaven', w / 2, h * 0.53, w * 0.96);
  } });
  near.box(east, 9.45, 4.0, 7.3, 0.55, 0.08, 0.08, navy);
  near.label(east, 9.6, 4.05, 7.0, 0.45, 0.09, 'DISCOUNT TOBACCO, LIQUOR & VAPE SHOP', '#ffffff');
  far.quad(east, 7.5, 4.0, 9.2, 1.6, 0.05, navy);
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
  { id: -2112003, kind: 'carport', name: 'Cenex canopy', poly: CENEX,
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
  // wall (682.5, 2386.5) is a surveyed crown (core-crown-survey.js); it is
  // listed as retired in woodward-blocks.test.mjs with view 1920.
  [1027039046, [
    [696.5, 2387.5, 28.7399, 2, 0], [705.5, 2399.5, 22.0059, 1.5, 1], [710.5, 2406.5, 19.8304, 2.5, 0],
    [712.5, 2381.5, 19.9486, 6, 0], [704.5, 2413.5, 19.6469, 3.5, 0], [707.5, 2386.5, 16.4586, 3, 0],
    [707.5, 2378.5, 16.2159, 3, 1], [682.5, 2386.5, 13.1996, 6, 0], [659.5, 2387.5, 10.7188, 5.903, 0],
    [664.5, 2385.5, 8.1547, 5.606, 0], [650.5, 2387.5, 8.1519, 5.581, 0], [637.5, 2388.5, 8.1197, 5.58, 0],
    [674.5, 2385.5, 8.0833, 5.552, 0]]],
  // Quonset on North Washington: the arch crown at the west end and three
  // hits on the east wing's roof (1770, 1764).
  [385668987, [[232.5, 3493.5, 8.8071, 1.5, 0], [293.5, 3485.5, 4.3877, 1.5, 0], [298.5, 3493.5, 3.8217, 1.5, 0], [288.5, 3485.5, 4.2077, 1.5, 0]]],
  // Cenex canopy roof: eight returns at 6.1-6.8 m over the 6 m canopy (1791, 1793).
  [-2112003, [
    [186.5, 3599.5, 6.8336, 4.811, 0], [186.5, 3603.5, 6.7471, 4.751, 0], [181.5, 3613.5, 6.3467, 4.699, 0], [179.5, 3591.5, 6.5238, 4.687, 0],
    [171.5, 3589.5, 6.5188, 4.658, 0], [177.5, 3606.5, 6.3021, 4.62, 0], [174.5, 3597.5, 6.3355, 4.514, 0], [175.5, 3615.5, 6.1471, 4.363, 0]]],
  // Eagle Stop: the tower cap, three roof units and the tall pole sign behind (1791).
  [618715458, [[129.5, 3640.5, 19.406, 2, 0], [168.5, 3622.5, 8.7914, 2.5, 1], [147.5, 3628.5, 4.6448, 1.5, 0], [172.5, 3655.5, 4.2476, 1.5, 0], [147.5, 3641.5, 4.5171, 1.5, 0]]],
  // State Bank roof and drive-through canopy edges (1764, 1765).
  [525247376, [[253.5, 3426.5, 4.3612, 1.5, 0], [258.5, 3443.5, 4.811, 1.5, 0], [256.5, 3438.5, 3.5439, 1.5, 0], [247.5, 3457.5, 4.1372, 1.5, 0],
    [242.5, 3455.5, 4.061, 2, 0]]],
  // Animal hospital: a return 17 m in front of the 1801 pano where 1801 and
  // 1803 show the utility poles by the highway, not a tree.
  [591237501, [[515.5, 3759.5, 11.7763, 2, 0]]],
  // McCormick shop: crowns above the shop and storage row where 1835 shows
  // sky, and the shop's own roof and ridge.
  [1063050483, [[513.5, 3499.5, 21.1756, 7, 0], [507.5, 3505.5, 21.5936, 6.5, 0], [533.5, 3502.5, 5.7576, 3, 0], [528.5, 3515.5, 7.0721, 2.5, 0]]],
  // Foster: 1776 shows parked cars on white rock and only low, distant trees
  // behind the shop where these 14-22 m crowns stood (the lot is not in the
  // NAIP 2024 canopy either).
  [144788504, [[267.5, 3577.5, 22.0043, 4, 0], [257.5, 3575.5, 20.3431, 7, 0], [261.5, 3572.5, 21.3414, 5.5, 0], [296.5, 3574.5, 20.0679, 5.5, 0],
    [279.5, 3572.5, 19.6423, 4.5, 0], [281.5, 3580.5, 17.9001, 3, 0], [287.5, 3578.5, 14.5411, 3.5, 0]]],
  // Botts & Tye: 1796 shows the pole and the Taco Bell sign by the street, not
  // a tree, and nothing under the porch.
  [878826963, [[235.5, 3679.5, 11.8164, 2, 0], [247.5, 3666.5, 4.6455, 1.5, 0]]],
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

// ---- Scene: Botts & Tye heating and air conditioning, North Washington
// Street (1796 principal; 1794, 1795, 1797). A one-storey tan stucco shop, its
// long west front under a brown shingle porch roof on red-brown timber posts
// with knee braces, four broad windows and two doors in red-brown frames,
// brick-edged planters, a teal fascia with the web address, the teal Heating /
// Air Conditioning board on the roof edge, the white Botts and Tye board with
// its letters in red squares, and the red Lennox sign on a post. Positions are
// the bearings of their edges in 1796 projected onto the front wall; heights
// scale from the 35 m range. The map had a grey steel shop with two roll-up
// doors (south-workshops' inferred model). The house number over the door is
// left off.
function bottsTye() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  const tan = '#d9cdb1', trimC = '#7a3a2d', teal = '#2f8a83', shingle = '#7b6f66', white = '#f4f4ef', red = '#c8312d';
  const box = [[248.56, 3659.86], [286.65, 3660.13], [286.51, 3679.0], [248.42, 3678.73]];
  const windows = [[1.0, 3.2], [7.6, 9.75], [11.85, 14.2], [15.9, 18.1]], doors = [[4.85, 5.85, GLASS], [14.5, 15.45, '#e9e8e3']];
  const s = shed(both, far, near, box, { type: 'flat', eave: 3.95, wall: tan, roof: '#8d8c88', wallMat: 'STUCCO', fascia: false,
    holes: { w: [...windows.map(([a, b]) => [a, b, 0.85, 2.15]), ...doors.map(([a, b]) => [a, b, 0, 2.2])] } });
  const W = s.walls.w;
  for (const [u0, u1] of windows) {
    opening(near, W, u0, u1 - u0, 1.3, GLASS, 'GLASS', trimC, 0.85);
    near.box(W, u0 - 0.1, 0.75, u1 - u0 + 0.2, 0.1, 0.06, 0.1, trimC, 'PLAIN');
  }
  for (const [u0, u1, c] of doors) opening(near, W, u0, u1 - u0, 2.2, c, c === GLASS ? 'GLASS' : 'DOOR', trimC);
  // Porch: shingle roof from 3.36 m at the wall down to a 2.48 m beam 2.5 m out.
  both.face([W.p(-0.6, 2.48, 2.6), W.p(W.L + 0.6, 2.48, 2.6), W.p(W.L + 0.6, 3.36, 0.02), W.p(-0.6, 3.36, 0.02)], shingle, 'SHINGLE');
  near.face([W.p(-0.6, 3.34, 0.02), W.p(W.L + 0.6, 3.34, 0.02), W.p(W.L + 0.6, 2.46, 2.6), W.p(-0.6, 2.46, 2.6)], '#d6cfc0', 'PLAIN');
  near.box(W, -0.6, 2.3, W.L + 1.2, 0.18, 2.6, 0.2, trimC, 'WOOD');
  for (const u of [1.6, 4.44, 7.28, 10.18, 13.2, 16.09, 18.6]) {
    near.box(W, u - 0.1, 0, 0.2, 2.3, 2.5, 0.2, trimC, 'WOOD');
    for (const k of [-1, 1]) if (u + k * 0.6 > -0.5 && u + k * 0.6 < W.L + 0.5) beam(near, W.p(u, 1.75, 2.4), W.p(u + k * 0.6, 2.3, 2.4), 0.1, trimC, 'WOOD');
  }
  for (const [u0, u1] of [[0.9, 4.6], [8.2, 12.4]]) near.box(W, u0, 0, u1 - u0, 0.38, 3.5, 0.9, '#8c6c58', 'BRICK', { top: true });
  // Teal fascia over the porch with the web address. Painted letters are
  // 0.62 of their box tall, so the boxes are taller than the bands they
  // letter (transparent round the text).
  both.quad(W, -0.3, 3.38, W.L + 0.6, 0.57, 0.1, teal, 'PLAIN');
  near.label(W, 0.25, 3.29, 6.2, 0.75, 0.11, 'bottsandtye.com', white);
  // Heating / Air Conditioning board standing on the roof edge.
  far.quad(W, 1.4, 3.95, 15.1, 1.03, 0.1, teal, 'PLAIN');
  near.box(W, 1.4, 3.95, 15.1, 1.03, 0.1, 0.12, teal, 'PLAIN', { top: true });
  near.label(W, 12.6, 4.27, 3.6, 0.94, 0.11, 'HEATING', white);
  near.label(W, 4.4, 3.76, 12.0, 0.94, 0.12, 'AIR CONDITIONING', white);
  // Botts and Tye board: a white panel with a sloping top in front of it, the
  // letters white in red squares.
  const board = [W.p(1.45, 4.41, 0.3), W.p(9.86, 4.41, 0.3), W.p(9.86, 6.13, 0.3), W.p(1.45, 6.51, 0.3)];
  far.face(board, '#f2f1ed', 'PLAIN');
  near.face(board, '#f2f1ed', 'PLAIN');
  near.face([W.p(1.45, 4.41, 0.22), W.p(1.45, 6.51, 0.22), W.p(9.86, 6.13, 0.22), W.p(9.86, 4.41, 0.22)], '#d9d7d1', 'PLAIN');
  [['B', 1.85], ['O', 2.75], ['T', 3.63], ['T', 4.54], ['S', 5.42], ['T', 7.16], ['Y', 8.0], ['E', 8.9]].forEach(([ch, u]) => {
    near.quad(W, u, 4.79, 0.66, 1.05, 0.31, red);
    near.label(W, u + 0.06, 4.88, 0.54, 0.87, 0.32, ch, white);
  });
  near.quad(W, 6.28, 5.0, 0.57, 0.62, 0.31, red);
  near.label(W, 6.31, 5.06, 0.51, 0.5, 0.32, 'and', white);
  near.label(W, 5.25, 4.47, 0.9, 0.24, 0.31, 'CORP', red);
  // Lennox sign on a post set back on the roof.
  const [lx, , lz] = W.p(13.0, 0, -0.6);
  near.post(lx, lz, 0.14, 3.9, 6.0, '#4a4b4c', 'METAL');
  near.box(W, 11.6, 5.97, 2.8, 1.03, -0.45, 0.12, red, 'PLAIN', { top: true });
  near.quad(W, 11.7, 6.07, 2.6, 0.83, -0.445, white);
  near.quad(W, 11.78, 6.15, 2.44, 0.67, -0.44, red);
  near.label(W, 11.9, 6.04, 2.2, 0.9, -0.43, 'LENNOX', white);
  return { floorAt: [249, 3669], step: 0, groups: [both.data(), far.data(), near.data()] };
}
site(878826963, { height: [3.95, 3.95], street: 'North Washington Street', camera: [213.68, 3669.99], views: [1796, 1794, 1795, 1797],
  kind: 'commercial', at: [267.54, 3669.43], build: bottsTye });

// ---- Scene: the red steel shop on Birch Drive (0993 principal; 0992). A red
// ribbed-steel post-frame shop with a brown wainscot, white trim and brown
// steel roofs. Its gabled east end faces the drive with a window, a white man
// door, a brown sectional garage door and a gable window (positions from their
// bearings in 0993); the taller two-storey part to the west has a white upper
// door reached by an outside timber stair and deck on its north side (0992,
// seen only obliquely, so the stair is placed approximately). The map had a
// white steel shop with four roll-up doors (south-workshops' inferred model).
function birchShop() {
  const both = group(), far = group({ far: true }), near = group({ near: true });
  const red = '#9b3a31', brown = '#5e4136', roof = '#6c4a3d', white = '#f1f0ec', wood = '#9c7a56';
  const NE = [2951.17, 3670.65], SE = [2956.4, 3683.89], S1 = [2948.26, 3687.08], N1 = [2943.03, 3673.84], SW = [2929.21, 3694.54], NW = [2923.97, 3681.31];
  const east = shed(both, far, near, [NE, SE, S1, N1], { type: 'gable', eave: 3.6, ridge: 6.6, ridgeAlong: 'bc', wall: red, roof, trim: white, fascia: white, ov: 0.35,
    holes: { e: [[1.1, 2.1, 0.95, 2.1], [7.95, 8.9, 0, 2.0], [9.55, 13.45, 0, 2.75]] } });
  const west = shed(both, far, near, [N1, S1, SW, NW], { type: 'gable', eave: 6.6, ridge: 7.5, ridgeAlong: 'ab', wall: red, roof, trim: white, fascia: white, ov: 0.35,
    holes: { n: [[2.6, 3.4, 0.9, 2.1], [7.2, 8.2, 3.35, 5.4], [8.4, 9.3, 0, 2.05]] } });
  const E = east.walls.e, N = west.walls.n;
  // Wainscot, broken at the doors.
  for (const [f, gaps] of [[E, [[7.95, 8.9], [9.55, 13.45]]], [N, [[8.4, 9.3]]], [east.walls.n, []], [east.walls.s, []], [west.walls.s, []], [west.walls.w, []]]) {
    if (!f) continue;
    let u = 0;
    for (const [a, b] of [...gaps, [f.L, f.L]]) { if (a > u) band(near, f, u, a, -0.4, 0.9, brown, 'METAL'); u = b; }
  }
  // East end: window, man door, garage door, gable window.
  opening(near, E, 1.1, 1.0, 1.15, GLASS, 'GLASS', white, 0.95);
  near.box(E, 1.0, 0.85, 1.2, 0.1, 0.06, 0.1, white, 'PLAIN');
  for (const u of [1.43, 1.77]) near.quad(E, u, 0.95, 0.04, 1.15, -0.05, white);
  near.quad(E, 1.1, 1.5, 1.0, 0.04, -0.05, white);
  opening(near, E, 7.95, 0.95, 2.0, white, 'DOOR', white);
  near.quad(E, 8.15, 1.15, 0.55, 0.6, -0.05, GLASS, 'GLASS');
  opening(near, E, 9.55, 3.9, 2.75, '#6a4b3e', 'SECTIONAL_GARAGE', white);
  near.quad(E, 6.6, 4.3, 1.4, 1.05, 0.03, white);
  near.quad(E, 6.68, 4.38, 1.24, 0.89, 0.04, GLASS, 'GLASS');
  for (const u of [7.06, 7.48]) near.quad(E, u, 4.38, 0.05, 0.89, 0.045, white);
  near.quad(E, 6.68, 4.8, 1.24, 0.05, 0.045, white);
  // North side of the two-storey part: lower window and door, upper door,
  // timber stair rising west to a deck on posts.
  opening(near, N, 2.6, 0.8, 1.2, GLASS, 'GLASS', white, 0.9);
  opening(near, N, 7.2, 1.0, 2.05, white, 'DOOR', white, 3.35);
  opening(near, N, 8.4, 0.9, 2.05, white, 'DOOR', white);
  beam(near, N.p(1.0, 0.15, 0.65), N.p(6.4, 3.15, 0.65), 0.9, wood, 'WOOD');
  for (const d of [0.2, 1.1]) beam(near, N.p(1.0, 1.05, d), N.p(6.4, 4.1, d), 0.07, wood, 'WOOD');
  near.box(N, 6.4, 3.1, 3.3, 0.22, 2.2, 2.2, wood, 'WOOD', { top: true });
  for (const u of [6.45, 9.55]) near.box(N, u, 0, 0.15, 3.1, 2.15, 0.15, wood, 'WOOD');
  near.box(N, 6.4, 4.1, 3.3, 0.08, 2.2, 0.08, wood, 'WOOD');
  for (const u of [6.45, 7.5, 8.55, 9.6]) near.box(N, u, 3.32, 0.06, 0.8, 2.18, 0.06, wood, 'WOOD');
  return { floorAt: [2950, 3678], step: 0, groups: [both.data(), far.data(), near.data()] };
}
site(2463374475, { height: [3.6, 7.5], street: 'Birch Drive', camera: [2974.38, 3649.64], views: [993, 992],
  kind: 'industrial', at: [2940.76, 3680.85], build: birchShop });

// ---- Paved lots and yards around the scenes. The photos show concrete or
// gravel where the map had lawn. Outlines are traced from the NAIP 2024 tiles
// (3 px/m), kept at least 0.5 m off the mapped road ribbons, other surveyed
// pavement and closed building walls (footprints inside a lot are holes; the
// rings step round footprints on their edges). Each lot is added only while its
// scene is fitted. They join `features.surveyedPavement` as driveable rows.
const LOTS = [
  // Eagle Stop: concrete from North Washington Street to the store and round
  // the pumps, with the planted islands left as lawn: the long one by the
  // price sign (1791, 1793) and the oval one north of the drive (1791 right).
  { site: 618715458, name: 'Eagle Stop forecourt', photos: [1791, 1793, 1782], material: 'concrete', colour: '#cdc8bd',
    poly: [[129, 3571.5], [141.5, 3571.5], [141.5, 3566], [195.4, 3566], [195.4, 3570.3], [204.7, 3570.3], [204.7, 3632], [192, 3632],
      [192, 3673], [133, 3673], [133, 3613], [139.5, 3613], [139.5, 3594.6], [129, 3594.6]],
    holes: [
      [[148.1, 3661.6], [148.5, 3624.6], [168.1, 3624.7], [170.9, 3622.0], [174.0, 3625.2], [174.5, 3625.7], [171.5, 3628.7],
        [171.4, 3637.7], [167.1, 3637.7], [166.9, 3651.6], [171.9, 3651.6], [171.8, 3661.8]],
      [[197.6, 3611.5], [201.4, 3611.5], [202, 3612.5], [202, 3624], [201.4, 3625], [197.6, 3625], [197, 3624], [197, 3612.5]]] },
  // State Bank: the drive from the street through the lanes under its canopy,
  // and the lot round the back; the lawn in front (1764) and the grass strip
  // east of the bank stay.
  { site: 525247376, name: 'State Bank drive and lot', photos: [1764, 1765], material: 'concrete', colour: '#cbc6bb',
    poly: [[224, 3418.6], [299.5, 3418.6], [299.5, 3457.2], [224, 3457.2], [224, 3456.4], [242.6, 3456.4], [242.6, 3441.6], [224, 3441.6]],
    holes: [
      [[243.4, 3441.8], [257.6, 3441.8], [257.6, 3456.6], [243.4, 3456.6]],
      [[258.4, 3440.2], [294, 3440.2], [296.5, 3445], [294, 3450.8], [258.4, 3450.8]]] },
  { site: 525247376, name: 'Lot between the bank and the quonset', photos: [1770, 1764], material: 'concrete', colour: '#c7c2b7',
    poly: [[224, 3457.2], [303, 3457.2], [303, 3483.7], [224, 3483.7]],
    // The tree in this lot is real (NAIP 2024); it keeps a small bed.
    holes: [ring([258.5, 3465.5], 1.3, 8)] },
  // The quonset, the brick shop and Foster share one concrete lot behind the
  // grass strip along the street (1770, 1776, 1778); the small trees in the
  // quonset's inner corner and the shrub by the brick shop keep their ground.
  { site: 144788504, name: 'Foster and quonset lot', photos: [1776, 1778, 1770], material: 'concrete', colour: '#c4c0b6',
    poly: [[232.4, 3506.5], [276, 3506.5], [276, 3522.8], [288.7, 3522.8], [288.7, 3500.9], [298.6, 3500.9], [298.6, 3483.7],
      [303, 3483.7], [303, 3542.6], [286.5, 3542.6], [286.5, 3561.4], [246, 3561.4], [246, 3581.2], [232.4, 3581.2]],
    holes: [
      [[234.9, 3541.6], [234.7, 3527.7], [270.5, 3527.2], [270.6, 3533.5], [273.2, 3533.5], [273.2, 3537.5], [270.7, 3537.5], [270.7, 3541.1]],
      [[241.6, 3546.7], [241.8, 3558.5], [266.2, 3558.1], [265.9, 3546.2]],
      [[234.8, 3578.4], [234.8, 3572.8], [245, 3573], [244.9, 3578.5]]] },
  // Behind Foster the parked cars stand on crushed white rock (1776).
  { site: 144788504, name: 'Gravel lot behind Foster', photos: [1776, 1778], material: 'gravel', colour: '#cdc7b8',
    poly: [[246, 3561.4], [303, 3561.4], [303, 3581.2], [246, 3581.2]] },
  // 7th Heaven: concrete in front of the store between it and the alley (1305
  // parked cars; 1308 right). The NAIP 2024 tiles predate the store.
  { site: -2112004, name: '7th Heaven lot', photos: [1305, 1308], material: 'concrete', colour: '#d1cdc4',
    poly: [[87.9, 2201], [94.8, 2201], [94.8, 2240.5], [87.9, 2240.5]] },
  // Stow-Away Storage: a gravel yard from 2nd Street to the units (0241),
  // round the clump of trees on its east side.
  { site: 748493050, name: 'Stow-Away gravel yard', photos: [241], material: 'gravel', colour: '#c3bba9',
    poly: [[392, 2190], [431.6, 2190], [431.6, 2204], [423.5, 2204], [423.5, 2221], [431.6, 2221], [431.6, 2237.4], [392, 2237.4]],
    holes: [
      [[418.3, 2210.7], [418.2, 2204.3], [397.4, 2204.5], [397.6, 2227.7], [408.6, 2227.6], [408.4, 2210.8]],
      [[414.3, 2203.1], [423.9, 2202.9], [423.8, 2195.8], [414.1, 2196]]] },
  // McCormick shop: the gravel of the yard east of it runs on round its front
  // to the street (1835), short of the tree west of the shop.
  { site: 1063050483, name: 'McCormick shop apron', photos: [1835, 1833], material: 'gravel', colour: '#c6beae',
    poly: [[513.5, 3465.5], [534.9, 3465.1], [534.9, 3498], [523.6, 3498], [523.6, 3472.2], [513.5, 3472.2]] },
  // Green Street works: gravel round the building behind the fence (1757).
  { site: 249172246, name: 'Green Street works yard', photos: [1757, 1760], material: 'gravel', colour: '#bfb8a8',
    poly: [[113, 3394.3], [146.4, 3394.3], [146.4, 3445], [113, 3445]],
    holes: [[[128.4, 3418.7], [128.2, 3407.5], [144.7, 3407.2], [144.9, 3419.4], [124.8, 3419.8], [124.6, 3412.4], [125.1, 3412.3], [125.3, 3418.7]]] },
  // Animal hospital: the parking round the building, north of its drive loop (1803, 1801).
  { site: 591237501, name: 'Animal hospital parking', photos: [1803, 1801], material: 'concrete', colour: '#cfcbc2',
    // Meet the south wall of 823002618. Keep the three runs for edge parking IDs.
    poly: [[520.5, 3682.4], [528, 3682.4], [548.3, 3682.4], [569, 3682.4], [569, 3725.6], [520.5, 3725.6]],
    holes: [[[531.3, 3691.2], [530.7, 3718.1], [536.6, 3718.2], [536.5, 3721.9], [547.9, 3722.2], [548.0, 3719.8], [554.6, 3720.0],
      [554.9, 3709.6], [552.9, 3709.5], [553.4, 3688.2], [545.1, 3688], [545.0, 3691.5]]] },
];
const LOT_SOURCE = 'dec21-south-photo-scenes';

export const DEC21_SOUTH_SITES = [...SITES.keys()];
export const DEC21_SOUTH_FITS = [...FITS.keys()];
export const dec21SouthIds = [...SITES.keys(), ...FITS.keys()];
export const DEC21_SOUTH_GONE = [...GONE.keys()];
export const DEC21_SOUTH_ADDED = ADDED.map(b => b.id);
export const DEC21_SOUTH_TREE_RETURNS = [...TREE_RETURNS.values()].flat();
export const DEC21_SOUTH_LOTS = LOTS;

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
    const pavement = course.features?.surveyedPavement ?? [];
    if (!pavement.some(row => row?.source === LOT_SOURCE)) {
      const rows = LOTS.filter(l => fitted.has(l.site)).map(({ site, name, photos, poly, holes, ...row }) => ({
        ...row, source: LOT_SOURCE, site, poly: poly.map(p => p.slice()), ...(holes ? { holes: holes.map(h => h.map(p => p.slice())) } : {}), driveable: true,
      }));
      if (rows.length) course.features = { ...course.features, surveyedPavement: [...pavement, ...rows] };
    }
  },
};
