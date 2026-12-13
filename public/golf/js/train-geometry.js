// Rolling stock meshes in each car's own frame: x to the right, y up from the rail top, and -z toward the car's
// front (the "A" coordinate below runs forward). Vertex colours carry a tint mask in alpha: 1 takes the per-car
// livery from the instance colour, 0 keeps the painted colour (frames, trucks, glass, safety yellow).
// Real proportions come from train-consist.js (CAR) and the sources in local/gameplay-dec12/train/NOTES.md.
import * as THREE from 'three';
import { CAR } from './train-consist.js';

const lin = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const paint = (hex, mask = 0) => [...lin(hex), mask];
const tint = (shade = 1) => [shade, shade, shade, 1];

const BLACK = paint(0x1b1b1c), FRAME = paint(0x262524), TRUCK = paint(0x2b2927), RUST = paint(0x4a3a30);
const STEEL = paint(0x6d6a66), DARK = paint(0x141416), GLASS = paint(0x22303a), SAFETY = paint(0xe3b51e);
const WHITE = paint(0xe9e7df), GRATE = paint(0x34332f), HOSE = paint(0x111111), TREAD = paint(0x8b8781);
const WHEEL = paint(0x3d332d), ORANGE = paint(0xd8611e), ORANGE_DARK = paint(0xa94812), ROOF = paint(0x232324);
const LAMP = paint(0xd9d6c2), RED = paint(0x9b1a14), YELLOW = paint(0xd7a21c);

/** Collects flat- or smooth-shaded triangles with RGBA vertex colours. */
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; }

  vertex(x, y, a, nx, ny, na, col) {
    this.p.push(x, y, -a);
    this.n.push(nx, ny, -na);
    this.c.push(col[0], col[1], col[2], col[3]);
  }

  /** Triangle [x, y, a] points; `out` [x, y, a] is a direction outward of the solid, to fix the winding. */
  tri(A, B, C, col, out = null) {
    const ux = B[0] - A[0], uy = B[1] - A[1], ua = B[2] - A[2];
    const vx = C[0] - A[0], vy = C[1] - A[1], va = C[2] - A[2];
    // Normal in (x, y, a) space; the a axis flips to z, which changes the handedness.
    let nx = -(uy * va - ua * vy), ny = -(ua * vx - ux * va), na = -(ux * vy - uy * vx);
    const l = Math.hypot(nx, ny, na);
    if (l < 1e-12) return;
    nx /= l; ny /= l; na /= l;
    if (out && nx * out[0] + ny * out[1] + na * out[2] < 0) { [B, C] = [C, B]; nx = -nx; ny = -ny; na = -na; }
    // (nx, ny, -na) is (B - A) x (C - A) in three.js space, so A, B, C runs counter-clockwise seen from outside.
    this.vertex(...A, nx, ny, na, col);
    this.vertex(...B, nx, ny, na, col);
    this.vertex(...C, nx, ny, na, col);
  }

  quad(A, B, C, D, col, out = null) { this.tri(A, B, C, col, out); this.tri(A, C, D, col, out); }

  /** Axis-aligned box; `skip` names faces to leave out ('top', 'bottom', 'left', 'right', 'front', 'back'). */
  box(x0, x1, y0, y1, a0, a1, col, skip = '') {
    const P = (x, y, a) => [x, y, a];
    if (!skip.includes('top')) this.quad(P(x0, y1, a0), P(x1, y1, a0), P(x1, y1, a1), P(x0, y1, a1), col, [0, 1, 0]);
    if (!skip.includes('bottom')) this.quad(P(x0, y0, a0), P(x1, y0, a0), P(x1, y0, a1), P(x0, y0, a1), col, [0, -1, 0]);
    if (!skip.includes('right')) this.quad(P(x1, y0, a0), P(x1, y1, a0), P(x1, y1, a1), P(x1, y0, a1), col, [1, 0, 0]);
    if (!skip.includes('left')) this.quad(P(x0, y0, a0), P(x0, y1, a0), P(x0, y1, a1), P(x0, y0, a1), col, [-1, 0, 0]);
    if (!skip.includes('front')) this.quad(P(x0, y0, a1), P(x1, y0, a1), P(x1, y1, a1), P(x0, y1, a1), col, [0, 0, 1]);
    if (!skip.includes('back')) this.quad(P(x0, y0, a0), P(x1, y0, a0), P(x1, y1, a0), P(x0, y1, a0), col, [0, 0, -1]);
  }

  /** Box from its centre and size. */
  cbox(x, y, a, sx, sy, sa, col, skip) { this.box(x - sx / 2, x + sx / 2, y - sy / 2, y + sy / 2, a - sa / 2, a + sa / 2, col, skip); }

  /** A side-view outline (points [a, y]) extruded across x0..x1. */
  prismX(shape, x0, x1, col, sideCol = col, caps = true) {
    const ring = shape.map(([a, y]) => new THREE.Vector2(a, y));
    const ccw = THREE.ShapeUtils.area(ring) > 0;
    if (caps) {
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring, [])) {
        for (const [x, dir] of [[x0, -1], [x1, 1]]) {
          this.tri([x, shape[i][1], shape[i][0]], [x, shape[j][1], shape[j][0]], [x, shape[k][1], shape[k][0]], sideCol, [dir, 0, 0]);
        }
      }
    }
    for (let i = 0; i < shape.length; i++) {
      const [a0, y0] = shape[i], [a1, y1] = shape[(i + 1) % shape.length];
      const da = a1 - a0, dy = y1 - y0;
      const out = ccw ? [0, -da, dy] : [0, da, -dy];
      this.quad([x0, y0, a0], [x1, y0, a0], [x1, y1, a1], [x0, y1, a1], col, [out[0], out[1], out[2]]);
    }
  }

  /** A cross-section (points [x, y]) extruded along a0..a1. */
  prismA(shape, a0, a1, col, capCol = col, caps = true) {
    const ring = shape.map(([x, y]) => new THREE.Vector2(x, y));
    const ccw = THREE.ShapeUtils.area(ring) > 0;
    if (caps) {
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(ring, [])) {
        for (const [a, dir] of [[a0, -1], [a1, 1]]) {
          this.tri([shape[i][0], shape[i][1], a], [shape[j][0], shape[j][1], a], [shape[k][0], shape[k][1], a], capCol, [0, 0, dir]);
        }
      }
    }
    for (let i = 0; i < shape.length; i++) {
      const [x0, y0] = shape[i], [x1, y1] = shape[(i + 1) % shape.length];
      const dx = x1 - x0, dy = y1 - y0;
      const out = ccw ? [dy, -dx, 0] : [-dy, dx, 0];
      this.quad([x0, y0, a0], [x1, y1, a0], [x1, y1, a1], [x0, y0, a1], col, out);
    }
  }

  /** Smooth cylinder along a (radius r about x=cx, y=cy), optional flat caps. */
  cylA(cx, cy, r, a0, a1, seg, col, caps = true, ry = r) {
    for (let i = 0; i < seg; i++) {
      const t0 = i / seg * Math.PI * 2, t1 = (i + 1) / seg * Math.PI * 2;
      const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
      const P = (c, s, a) => [cx + c * r, cy + s * ry, a];
      const v = (pt, c, s) => this.vertex(pt[0], pt[1], pt[2], c, s, 0, col);
      // two triangles, smooth normals; winding: outward
      const A = P(c0, s0, a0), B = P(c1, s1, a0), C = P(c1, s1, a1), D = P(c0, s0, a1);
      v(A, c0, s0); v(C, c1, s1); v(B, c1, s1);
      v(A, c0, s0); v(D, c0, s0); v(C, c1, s1);
      if (caps) {
        this.tri([cx, cy, a0], A, B, col, [0, 0, -1]);
        this.tri([cx, cy, a1], D, C, col, [0, 0, 1]);
      }
    }
  }

  /** Cylinder across the car (axles, wheels), about (cy, ca). `face` colours the caps. */
  cylX(cy, ca, r, x0, x1, seg, col, face = col, faceFn = null) {
    for (let i = 0; i < seg; i++) {
      const t0 = i / seg * Math.PI * 2, t1 = (i + 1) / seg * Math.PI * 2;
      const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
      const P = (x, c, s) => [x, cy + s * r, ca + c * r];
      const A = P(x0, c0, s0), B = P(x1, c0, s0), C = P(x1, c1, s1), D = P(x0, c1, s1);
      // smooth sides: normal (0, s, c) in (x, y, a)
      const v = (pt, c, s) => this.vertex(pt[0], pt[1], pt[2], 0, s, c, col);
      v(A, c0, s0); v(C, c1, s1); v(B, c0, s0);
      v(A, c0, s0); v(D, c1, s1); v(C, c1, s1);
      const fc = faceFn ? faceFn(i) : face;
      this.tri([x0, cy, ca], A, D, fc, [-1, 0, 0]);
      this.tri([x1, cy, ca], B, C, fc, [1, 0, 0]);
    }
  }

  /** Vertical post (smooth sides). */
  cylY(cx, ca, r, y0, y1, seg, col) {
    for (let i = 0; i < seg; i++) {
      const t0 = i / seg * Math.PI * 2, t1 = (i + 1) / seg * Math.PI * 2;
      const c0 = Math.cos(t0), s0 = Math.sin(t0), c1 = Math.cos(t1), s1 = Math.sin(t1);
      const P = (c, s, y) => [cx + c * r, y, ca + s * r];
      const A = P(c0, s0, y0), B = P(c1, s1, y0), C = P(c1, s1, y1), D = P(c0, s0, y1);
      const v = (pt, c, s) => this.vertex(pt[0], pt[1], pt[2], c, 0, s, col);
      v(A, c0, s0); v(B, c1, s1); v(C, c1, s1);
      v(A, c0, s0); v(C, c1, s1); v(D, c0, s0);
    }
  }

  /** A rod between two points (square section), for handrails and ladders. */
  rod(P, Q, t, col) {
    const dx = Q[0] - P[0], dy = Q[1] - P[1], da = Q[2] - P[2];
    if (Math.abs(dy) >= Math.abs(dx) && Math.abs(dy) >= Math.abs(da)) {
      this.box(P[0] - t, P[0] + t, Math.min(P[1], Q[1]), Math.max(P[1], Q[1]), P[2] - t, P[2] + t, col);
    } else if (Math.abs(dx) >= Math.abs(da)) {
      this.box(Math.min(P[0], Q[0]), Math.max(P[0], Q[0]), P[1] - t, P[1] + t, P[2] - t, P[2] + t, col);
    } else {
      this.box(P[0] - t, P[0] + t, P[1] - t, P[1] + t, Math.min(P[2], Q[2]), Math.max(P[2], Q[2]), col);
    }
  }

  merge(other) { this.p.push(...other.p); this.n.push(...other.n); this.c.push(...other.c); return this; }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4));
    g.computeBoundingSphere();
    return g;
  }
}

// ---------- shared details ----------

function ladder(g, x, a, y0, y1, side, col = SAFETY) {
  // A side ladder: two stiles and rungs 0.4 m apart, standing out from the body.
  const o = side * 0.05;
  g.rod([x + o, y0, a - 0.22], [x + o, y1, a - 0.22], 0.016, col);
  g.rod([x + o, y0, a + 0.22], [x + o, y1, a + 0.22], 0.016, col);
  for (let y = y0 + 0.2; y < y1; y += 0.42) g.rod([x + o, y, a - 0.22], [x + o, y, a + 0.22], 0.014, col);
}

function endSill(g, a, dir, width = 1.5) {
  // End sill and striker casting with the coupler pocket behind it (coupler centre 0.876 m above the rail).
  // Freight cars put it 0.6 m inside the coupler face (half the length over couplers).
  g.box(-width, width, 0.98, 1.24, a - 0.12, a + 0.12, FRAME);
  g.box(-0.34, 0.34, 0.7, 1.05, Math.min(a, a - dir * 0.45), Math.max(a, a - dir * 0.45), FRAME);
}

function brakeWheel(g, a, y, dir) {
  g.cylX(y, a + dir * 0.06, 0.24, -0.04, 0.04, 10, DARK);
  g.rod([0, y - 0.9, a + dir * 0.04], [0, y, a + dir * 0.04], 0.02, DARK);
}

function centreSill(g, a0, a1, y0 = 0.86, y1 = 1.22) {
  g.box(-0.32, 0.32, y0, y1, a0, a1, FRAME, 'top');
}

// ---------- locomotive: modern six-axle road unit, wide safety cab ----------

/** Generic six-axle diesel in an orange-and-black scheme, cab at +A. */
export function locomotiveGeometry(lod = 0) {
  const g = new Geo();
  const L = CAR.loco.length, half = L / 2 - 0.5, W = CAR.loco.width / 2; // half: frame end, the coupler face 0.5 m out
  const deck = 1.62, hoodW = 1.2;
  if (lod > 0) {
    g.box(-W, W, 1.1, deck, -half, half, BLACK);
    g.box(-hoodW, hoodW, deck, 4.3, -half + 0.45, 5.15, ORANGE);
    g.box(-W + .02, W - .02, deck, 4.72, 5.15, 8.55, ORANGE);
    g.box(-W + .02, W - .02, 3.55, 4.72, -half + 0.45, -6.2, BLACK);
    g.box(-1.3, 1.3, deck, 3.2, 8.55, half - 0.55, ORANGE);
    g.box(-W + .06, W - .06, 3.35, 4.25, 8.56, 8.58, GLASS);
    g.box(-1.35, 1.35, 0.5, 1.15, -4.6, 4.0, BLACK);
    g.box(-1.5, 1.5, 0.15, 1.1, half - 0.3, half + 0.15, BLACK);
    g.box(-1.5, 1.5, 0.15, 1.1, -half - 0.15, -half + 0.3, BLACK);
    return g.geometry();
  }
  // Frame, deck and side sill with the safety stripe.
  g.box(-W, W, 1.18, deck, -half, half, BLACK);
  g.box(-W - 0.005, W + 0.005, 1.27, 1.36, -half + 0.08, half - 0.08, SAFETY, 'top bottom front back');
  g.box(-W + 0.02, W - 0.02, deck, deck + 0.025, -half, half, GRATE, 'bottom');
  // Pilots with the snowplough at the front and the coupler pockets.
  for (const dir of [1, -1]) {
    const a = dir * half;
    g.prismX(dir > 0
      ? [[a - 0.25, 1.18], [a, 1.18], [a + 0.18, 0.62], [a + 0.12, 0.16], [a - 0.25, 0.16]]
      : [[a + 0.25, 1.18], [a + 0.25, 0.16], [a - 0.12, 0.16], [a - 0.18, 0.62], [a, 1.18]], -W + 0.05, W - 0.05, BLACK);
    // Plough nose and stripes on the pilot face.
    for (let k = -3; k <= 3; k++) {
      g.box(k * 0.42 - 0.08, k * 0.42 + 0.08, 0.5, 1.05, a + dir * 0.17, a + dir * 0.2, k % 2 ? SAFETY : BLACK);
    }
    endSill(g, a + dir * 0.18, dir, 0.7);
    // Corner steps (three treads) with grab irons.
    for (const side of [-1, 1]) {
      const x = side * (W - 0.18);
      g.box(x - 0.2, x + 0.2, 0.28, 1.2, a - dir * 0.6 - 0.01, a - dir * 0.6 + 0.01, BLACK);
      g.box(x - 0.2, x + 0.2, 0.28, 1.2, a - dir * 0.02 - 0.01, a - dir * 0.02 + 0.01, BLACK);
      for (const y of [0.42, 0.82, 1.2]) g.box(x - 0.2, x + 0.2, y - 0.02, y + 0.02, Math.min(a, a - dir * 0.6), Math.max(a, a - dir * 0.6), GRATE);
      g.rod([side * W, 0.5, a - dir * 0.62], [side * W, 2.6, a - dir * 0.62], 0.018, SAFETY);
    }
    // End handrail across the walkway, open over the steps.
    g.rod([-W + 0.42, 2.62, a - dir * 0.05], [W - 0.42, 2.62, a - dir * 0.05], 0.022, SAFETY);
    g.rod([-W + 0.42, 2.1, a - dir * 0.05], [W - 0.42, 2.1, a - dir * 0.05], 0.018, SAFETY);
    for (const x of [-W + 0.42, -0.4, 0.4, W - 0.42]) g.rod([x, deck, a - dir * 0.05], [x, 2.62, a - dir * 0.05], 0.022, SAFETY);
    // Air hoses and MU cables.
    g.box(-0.55, -0.45, 0.55, 0.95, a + dir * 0.05, a + dir * 0.1, HOSE);
    g.box(0.45, 0.55, 0.55, 0.95, a + dir * 0.05, a + dir * 0.1, HOSE);
  }
  // Fuel tank between the trucks, with the air reservoirs above it.
  g.prismA([[-1.38, 1.15], [-1.38, 0.72], [-1.1, 0.48], [1.1, 0.48], [1.38, 0.72], [1.38, 1.15]], -4.7, 4.1, BLACK);
  g.box(-1.39, 1.39, 0.92, 0.95, -4.68, 4.08, SAFETY, 'top bottom front back');
  for (const side of [-1, 1]) g.cylA(side * 1.36, 1.05, 0.13, -3.2, 2.8, 8, FRAME);
  // Short hood (nose) with sloped top, headlights and number boards.
  const nose0 = 8.55, nose1 = half - 0.55;
  g.prismX([[nose0, deck], [nose1, deck], [nose1, 2.7], [nose1 - 0.35, 2.95], [nose0, 3.02]], -1.3, 1.3, tint(1), ORANGE_DARK);
  g.box(-1.31, 1.31, deck, 2.05, nose0, nose1, BLACK, 'top bottom back');
  g.box(-0.42, 0.42, 2.38, 2.64, nose1 - 0.02, nose1 + 0.02, DARK);
  g.box(-0.36, -0.06, 2.43, 2.59, nose1, nose1 + 0.04, LAMP);
  g.box(0.06, 0.36, 2.43, 2.59, nose1, nose1 + 0.04, LAMP);
  g.box(-0.25, 0.25, deck + 0.05, 2.3, nose1, nose1 + 0.01, ORANGE_DARK); // nose door
  // Ditch lights on the pilot corners.
  for (const side of [-1, 1]) {
    g.box(side * 1.2 - 0.12, side * 1.2 + 0.12, 1.24, 1.5, half - 0.22, half - 0.02, DARK);
    g.box(side * 1.2 - 0.09, side * 1.2 + 0.09, 1.28, 1.46, half - 0.02, half + 0.01, LAMP);
  }
  // Cab: full width, windshield in two panes, side windows, black roof with horn and antennas.
  const cab0 = 5.15, cab1 = nose0, roof = CAR.loco.height;
  g.prismX([[cab0, deck], [cab1, deck], [cab1, 3.1], [cab1 - 0.12, 4.32], [cab1 - 0.42, roof - 0.05], [cab0, roof - 0.05]], -W + 0.03, W - 0.03, tint(1), ORANGE);
  g.prismA([[-W + 0.03, roof - 0.05], [W - 0.03, roof - 0.05], [W - 0.25, roof], [-W + 0.25, roof]], cab0, cab1 - 0.42, ROOF);
  for (const x0 of [-W + 0.2, 0.08]) {
    const lo = cab1 - 0.12 * 0.05 / 1.22 + 0.006, hi = cab1 - 0.12 * 1.13 / 1.22 + 0.006;
    g.quad([x0, 3.15, lo], [x0 + W - 0.28, 3.15, lo], [x0 + W - 0.28, 4.23, hi], [x0, 4.23, hi], GLASS, [0, 0.1, 1]);
  }
  for (const side of [-1, 1]) {
    const x = side * (W - 0.025);
    // Side windows: outer faces only, so the cab view looks out through them.
    const inner = side > 0 ? 'left' : 'right';
    g.box(x - 0.01, x + 0.01, 3.2, 4.22, 5.9, 6.95, GLASS, inner);
    g.box(x - 0.01, x + 0.01, 3.2, 4.22, 7.12, 8.3, GLASS, inner);
    g.box(x - 0.012, x + 0.012, 1.7, 3.05, 5.3, 5.8, ORANGE_DARK); // cab door
    // number board on the cab roof corner
    g.box(side * 0.95 - 0.35, side * 0.95 + 0.35, roof - 0.32, roof - 0.12, cab1 - 0.4, cab1 - 0.36, WHITE);
  }
  g.box(-0.18, 0.18, roof, roof + 0.18, 6.3, 6.9, DARK); // horn manifold
  for (const k of [-1, 0, 1]) g.cylA(k * 0.12, roof + 0.27, 0.05, 6.0 + k * 0.08, 6.6, 6, DARK);
  g.rod([0.7, roof, 7.4], [0.7, roof + 0.35, 7.4], 0.012, DARK);
  // Long hood: electrical cabinet, engine room with doors, exhaust, radiator section with the wide wings.
  const hood1 = cab0, hood0 = -half + 0.45, hoodTop = 4.28;
  g.prismA([[-hoodW, deck], [hoodW, deck], [hoodW, hoodTop - 0.12], [hoodW - 0.12, hoodTop], [-hoodW + 0.12, hoodTop], [-hoodW, hoodTop - 0.12]], hood0, hood1, tint(1), ORANGE);
  for (const side of [-1, 1]) {
    // Black top band and door seams.
    g.box(side * hoodW - 0.006, side * hoodW + 0.006, 3.6, hoodTop - 0.12, -6.2, hood1, BLACK, 'top bottom front back');
    for (let a = -5.6; a < hood1 - 0.3; a += 1.05) g.box(side * hoodW - 0.008, side * hoodW + 0.008, deck + 0.1, 3.5, a, a + 0.03, ORANGE_DARK, 'top bottom front back');
    for (let a = -5.2; a < 3.8; a += 2.1) g.box(side * hoodW - 0.009, side * hoodW + 0.009, 2.4, 2.48, a, a + 0.35, DARK, 'top bottom front back');
  }
  g.box(-hoodW + 0.12, hoodW - 0.12, hoodTop, hoodTop + 0.02, -6.2, hood1, BLACK, 'bottom');
  // Dynamic brake / inertial filter hatch behind the cab and the exhaust stack.
  g.box(-0.95, 0.95, hoodTop, hoodTop + 0.2, 2.9, 4.9, BLACK);
  g.box(-0.32, 0.32, hoodTop, hoodTop + 0.32, -1.6, -0.6, DARK);
  g.box(-0.24, 0.24, hoodTop + 0.32, hoodTop + 0.36, -1.52, -0.68, HOSE);
  // Radiator section: wings out to nearly full width, grilles in the flanks, fans on top.
  const wing0 = hood0, wing1 = -6.2;
  g.prismA([[-hoodW, 3.25], [hoodW, 3.25], [W - 0.06, 3.62], [W - 0.06, roof - 0.02], [-W + 0.06, roof - 0.02], [-W + 0.06, 3.62]], wing0, wing1, BLACK);
  for (const side of [-1, 1]) {
    for (let a = wing0 + 0.25; a < wing1 - 0.2; a += 0.95) g.box(side * (W - 0.06) - 0.01, side * (W - 0.06) + 0.01, 3.75, 4.55, a, a + 0.75, DARK, 'top bottom front back');
  }
  for (const a of [-9.55, -8.15, -6.85]) {
    const ring = Array.from({ length: 12 }, (_, i) => [Math.cos(-i / 12 * Math.PI * 2) * 0.6, a + Math.sin(-i / 12 * Math.PI * 2) * 0.6]);
    for (let i = 0; i < 12; i++) {
      const [x0, a0] = ring[i], [x1, a1] = ring[(i + 1) % 12];
      g.tri([0, roof + 0.01, a], [x0, roof + 0.01, a0], [x1, roof + 0.01, a1], DARK, [0, 1, 0]);
    }
  }
  // Rear end of the long hood: rear headlight and number boards.
  g.box(-0.4, 0.4, 3.72, 3.98, hood0 - 0.03, hood0, DARK);
  g.box(-0.32, -0.04, 3.77, 3.93, hood0 - 0.05, hood0 - 0.02, LAMP);
  g.box(0.04, 0.32, 3.77, 3.93, hood0 - 0.05, hood0 - 0.02, LAMP);
  // Side handrails along the walkways: stanchions and two rails.
  for (const side of [-1, 1]) {
    const x = side * (W - 0.05);
    for (let a = -half + 0.95; a <= cab0 - 0.1; a += 1.42) g.rod([x, deck, a], [x, 2.66, a], 0.02, SAFETY);
    g.rod([x, 2.64, -half + 0.95], [x, 2.64, cab0 - 0.05], 0.022, SAFETY);
    g.rod([x, 2.14, -half + 0.95], [x, 2.14, cab0 - 0.05], 0.016, SAFETY);
    g.rod([x, deck, cab1 + 0.15], [x, 2.66, cab1 + 0.15], 0.02, SAFETY);
    g.rod([x, 2.64, cab1 + 0.15], [x, 2.64, nose1 - 0.15], 0.022, SAFETY);
    g.rod([x, deck, nose1 - 0.15], [x, 2.66, nose1 - 0.15], 0.02, SAFETY);
    // Sand fillers and the main air reservoirs' brackets on the sill.
    g.box(x - 0.04, x + 0.04, 1.0, 1.18, -3.1, -2.9, FRAME);
    g.box(x - 0.04, x + 0.04, 1.0, 1.18, 2.6, 2.8, FRAME);
  }
  return g.geometry();
}

// ---------- freight cars ----------

function hopperGeometry(lod) {
  const g = new Geo();
  const spec = CAR.hopper, half = spec.length / 2 - 0.95, W = spec.width / 2;
  const top = 4.2;
  if (lod > 0) {
    g.prismX([[-half, top], [half, top], [half, 2.7], [half - 1.6, 1.3], [-half + 1.6, 1.3], [-half, 2.7]], -W, W, tint(1));
    g.prismA([[-W, top], [W, top], [0.4, 4.6], [-0.4, 4.6]], -half, half, tint(.9));
    for (const a of [-4.4, 0, 4.4]) g.prismX([[a - 2, 1.3], [a + 2, 1.3], [a + 0.45, 0.42], [a - 0.45, 0.42]], -1.2, 1.2, tint(.8));
    g.box(-1.5, 1.5, 0.95, 1.25, -half - 0.4, half + 0.4, FRAME);
    return g.geometry();
  }
  // Body sides and sloped end sheets.
  const side = [[-half, top], [half, top], [half, 2.72], [half - 1.65, 1.32], [-half + 1.65, 1.32], [-half, 2.72]];
  g.prismX(side, -W, W, tint(1), tint(.93));
  // Curved roof with the trough hatch and running boards.
  g.prismA([[-W, top], [W, top], [W - 0.25, 4.42], [0.9, 4.55], [-0.9, 4.55], [-W + 0.25, 4.42]], -half, half, tint(.96), tint(.9));
  g.box(-0.36, 0.36, 4.55, spec.height, -half + 0.3, half - 0.3, tint(.85));
  for (const x of [-0.62, 0.62]) g.box(x - 0.2, x + 0.2, 4.55, 4.6, -half + 0.2, half - 0.2, GRATE);
  // Side posts and top chord.
  for (const s of [-1, 1]) {
    for (let a = -half + 0.9; a <= half - 0.8; a += 1.53) g.box(s * W - 0.03, s * W + 0.03, 1.7, top - 0.05, a - 0.05, a + 0.05, tint(.82));
    g.box(s * W - 0.035, s * W + 0.035, top - 0.18, top, -half, half, tint(.8));
    g.box(s * W - 0.035, s * W + 0.035, 1.32, 1.5, -half + 1.6, half - 1.6, tint(.78));
  }
  // Three hopper bays with outlet gates.
  for (const a of [-4.4, 0, 4.4]) {
    g.prismX([[a - 2.05, 1.32], [a + 2.05, 1.32], [a + 0.5, 0.5], [a - 0.5, 0.5]], -1.25, 1.25, tint(.86), tint(.8));
    g.box(-0.9, 0.9, 0.36, 0.5, a - 0.55, a + 0.55, FRAME);
    g.box(1.05, 1.18, 0.38, 0.48, a - 0.2, a + 0.2, DARK);
  }
  // End platforms, sills, ladders, brake wheel.
  for (const dir of [1, -1]) {
    const a = dir * half;
    g.box(-1.45, 1.45, 1.15, 1.22, Math.min(a, a + dir * 0.35), Math.max(a, a + dir * 0.35), GRATE);
    endSill(g, a + dir * 0.35, dir);
    for (const s of [-1, 1]) ladder(g, s * (W - 0.12), a + dir * 0.02, 1.25, top - 0.1, s);
    g.rod([-1.45, 2.15, a + dir * 0.32], [1.45, 2.15, a + dir * 0.32], 0.018, SAFETY);
  }
  brakeWheel(g, half, 2.6, 1);
  centreSill(g, -half - 0.3, half + 0.3);
  return g.geometry();
}

function boxcarGeometry(lod) {
  const g = new Geo();
  const spec = CAR.boxcar, half = spec.length / 2 - 0.75, W = spec.width / 2, top = 4.5;
  if (lod > 0) {
    g.box(-W, W, 1.22, top, -half, half, tint(1));
    g.prismA([[-W, top], [W, top], [0, spec.height]], -half, half, tint(.85));
    g.box(-W - 0.01, W + 0.01, 1.4, 4.2, -1.55, 1.55, tint(.82), 'top bottom front back');
    g.box(-1.4, 1.4, 0.95, 1.22, -half - 0.4, half + 0.4, FRAME);
    return g.geometry();
  }
  g.box(-W, W, 1.22, top, -half, half, tint(1), 'top');
  g.prismA([[-W - 0.02, top], [W + 0.02, top], [W - 0.6, spec.height - 0.04], [0, spec.height], [-W + 0.6, spec.height - 0.04]], -half - 0.02, half + 0.02, tint(.9), tint(.88));
  for (let a = -half + 0.6; a < half; a += 1.22) g.box(-W, W, top - 0.01, spec.height + 0.01, a - 0.03, a + 0.03, tint(.8), 'bottom');
  for (const s of [-1, 1]) {
    const x = s * W;
    // Exterior posts, side sill and the plug door with its tracks and locking bars.
    for (let a = -half + 0.45; a <= half - 0.4; a += 1.0) {
      if (Math.abs(a) < 1.7) continue;
      g.box(x - 0.035, x + 0.035, 1.3, top - 0.08, a - 0.045, a + 0.045, tint(.8));
    }
    g.box(x - 0.04, x + 0.04, 1.18, 1.42, -half, half, tint(.72));
    g.box(x - 0.05, x + 0.05, 1.38, 4.25, -1.6, 1.6, tint(.88));
    g.box(x - 0.07, x + 0.07, 4.22, 4.32, -3.4, 3.4, FRAME);
    g.box(x - 0.07, x + 0.07, 1.3, 1.38, -3.4, 3.4, FRAME);
    for (const a of [-1.2, -0.5, 0.5, 1.2]) g.box(x - 0.08, x + 0.08, 1.5, 4.15, a - 0.03, a + 0.03, FRAME);
    for (const a of [-0.9, 0.9]) g.box(x - 0.09, x + 0.09, 2.6, 2.75, a - 0.18, a + 0.18, FRAME);
    // Reporting-mark panel: a plain light patch, no names.
    g.box(x - 0.006, x + 0.006, 3.6, 4.05, -half + 0.9, -half + 3.2, WHITE, 'top bottom front back');
  }
  for (const dir of [1, -1]) {
    const a = dir * half;
    // Corrugated ends.
    for (let y = 1.5; y < top - 0.1; y += 0.42) g.box(-W + 0.08, W - 0.08, y, y + 0.14, Math.min(a, a + dir * 0.05), Math.max(a, a + dir * 0.05), tint(.8));
    endSill(g, a + dir * 0.15, dir);
    g.box(-1.45, 1.45, 1.1, 1.18, Math.min(a, a + dir * 0.15), Math.max(a, a + dir * 0.15), FRAME);
    for (const s of [-1, 1]) ladder(g, s * (W - 0.15), a + dir * 0.03, 1.25, 3.9, s);
  }
  brakeWheel(g, half, 3.0, 1);
  centreSill(g, -half - 0.1, half + 0.1);
  for (let a = -4; a <= 4; a += 2) g.box(-W + 0.1, W - 0.1, 1.0, 1.22, a - 0.08, a + 0.08, FRAME, 'top');
  return g.geometry();
}

function tankGeometry(lod) {
  const g = new Geo();
  const spec = CAR.tank, half = spec.length / 2 - 1.15, r = 1.5, cy = 2.86;
  const seg = lod > 0 ? 10 : 22;
  g.cylA(0, cy, r, -half + 0.75, half - 0.75, seg, tint(1), false);
  // Elliptical 2:1 heads.
  const rings = lod > 0 ? 2 : 5;
  for (const dir of [1, -1]) {
    let prevR = r, prevA = dir * (half - 0.75);
    for (let k = 1; k <= rings; k++) {
      const t = k / rings * Math.PI / 2;
      const rr = r * Math.cos(t), aa = dir * (half - 0.75 + 0.75 * Math.sin(t));
      for (let i = 0; i < seg; i++) {
        const t0 = i / seg * Math.PI * 2, t1 = (i + 1) / seg * Math.PI * 2;
        const P = (R, A, t) => [Math.cos(t) * R, cy + Math.sin(t) * R, A];
        const A = P(prevR, prevA, t0), B = P(prevR, prevA, t1), C = P(rr, aa, t1), D = P(rr, aa, t0);
        const mid = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2 - cy, ((A[2] + C[2]) / 2 - dir * (half - 0.75)) * 3];
        if (rr > 1e-3) g.quad(A, B, C, D, tint(.97), mid); else g.tri(A, B, C, tint(.97), mid);
      }
      prevR = rr; prevA = aa;
    }
  }
  if (lod > 0) {
    for (const dir of [1, -1]) g.box(-0.35, 0.35, 0.85, 1.3, dir > 0 ? half - 1.6 : -half - 0.5, dir > 0 ? half + 0.5 : -half + 1.6, FRAME);
    g.box(-0.6, 0.6, cy + r - 0.05, cy + r + 0.3, -0.6, 0.6, GRATE);
    return g.geometry();
  }
  // Jacket bands, head shields, top platform and valves, stub sills, end platforms.
  for (const a of [-half + 1.6, -half + 4.6, 0, half - 4.6, half - 1.6]) g.cylA(0, cy, r + 0.015, a - 0.04, a + 0.04, seg, tint(.75), false);
  for (const dir of [1, -1]) {
    const a = dir * (half - 0.05);
    g.prismA([[-1.4, 1.5], [1.4, 1.5], [1.25, 2.6], [-1.25, 2.6]], Math.min(a, a + dir * 0.03), Math.max(a, a + dir * 0.03), BLACK);
    g.box(-0.36, 0.36, 0.82, 1.32, dir > 0 ? half - 2.4 : -half - 0.55, dir > 0 ? half + 0.55 : -half + 2.4, FRAME);
    g.box(-1.45, 1.45, 1.16, 1.22, dir > 0 ? half - 0.2 : -half - 0.55, dir > 0 ? half + 0.55 : -half + 0.2, GRATE);
    endSill(g, dir * (half + 0.55), dir);
    for (const s of [-1, 1]) g.rod([s * 1.42, 1.22, dir * (half + 0.48)], [s * 1.42, 2.25, dir * (half + 0.48)], 0.018, SAFETY);
    g.rod([-1.42, 2.25, dir * (half + 0.48)], [1.42, 2.25, dir * (half + 0.48)], 0.018, SAFETY);
    // Tank saddle on the bolster.
    g.prismA([[-1.1, 1.25], [1.1, 1.25], [1.25, 1.75], [-1.25, 1.75]], dir * (half - 1.95) - 0.25, dir * (half - 1.95) + 0.25, FRAME);
  }
  g.box(-0.95, 0.95, cy + r - 0.02, cy + r + 0.04, -0.95, 0.95, GRATE);
  for (const [x, a] of [[-0.95, -0.95], [0.95, -0.95], [-0.95, 0.95], [0.95, 0.95]]) g.rod([x, cy + r, a], [x, cy + r + 0.95, a], 0.018, SAFETY);
  for (const x of [-0.95, 0.95]) g.rod([x, cy + r + 0.95, -0.95], [x, cy + r + 0.95, 0.95], 0.018, SAFETY);
  g.cylA(0, cy + r + 0.18, 0.3, -0.25, 0.25, 10, DARK);
  g.box(-0.18, 0.18, cy + r, cy + r + 0.42, -0.6, -0.4, DARK);
  for (const s of [-1, 1]) ladder(g, s * 1.62, 0, 1.25, cy + r, s);
  g.box(-0.18, 0.18, cy - r - 0.3, cy - r + 0.02, -0.25, 0.25, DARK); // bottom outlet
  brakeWheel(g, half + 0.4, 2.0, 1);
  return g.geometry();
}

function wellGeometry(lod) {
  const g = new Geo();
  const spec = CAR.well, half = spec.length / 2 - 0.6, W = spec.width / 2;
  const floor = 0.34, sill = 1.56, endA = half - 2.05;
  if (lod > 0) {
    for (const s of [-1, 1]) g.box(s * W - 0.12 * (s > 0 ? 1 : 0) - (s < 0 ? 0 : 0), s * W + (s > 0 ? 0 : 0.12), floor - 0.05, sill, -endA, endA, tint(1));
    for (const dir of [1, -1]) g.box(-W, W, 0.95, 1.35, dir > 0 ? endA : -half, dir > 0 ? half : -endA, tint(.85));
    g.box(-W + 0.1, W - 0.1, floor - 0.05, floor, -endA, endA, FRAME);
    return g.geometry();
  }
  for (const s of [-1, 1]) {
    // Deep side girders with stiffeners and a top flange.
    const x0 = s > 0 ? W - 0.14 : -W, x1 = s > 0 ? W : -W + 0.14;
    g.prismX([[-endA - 0.6, sill], [endA + 0.6, sill], [endA, floor - 0.06], [-endA, floor - 0.06]], x0, x1, tint(1), tint(.85));
    g.box(x0 - 0.04, x1 + 0.04, sill - 0.08, sill + 0.02, -endA - 0.6, endA + 0.6, tint(.8));
    for (let a = -endA + 0.7; a < endA; a += 1.4) g.box(s * W - 0.03 * s - 0.02, s * W + 0.02, floor, sill - 0.08, a - 0.05, a + 0.05, tint(.82));
    // Container guides at the well ends.
    for (const dir of [1, -1]) g.box(s * (W - 0.2) - 0.06, s * (W - 0.2) + 0.06, sill, sill + 0.55, dir * (endA - 0.15) - 0.06, dir * (endA - 0.15) + 0.06, FRAME);
  }
  g.box(-W + 0.14, W - 0.14, floor - 0.08, floor, -endA, endA, FRAME);
  for (let a = -endA + 1; a < endA; a += 2) g.box(-W + 0.14, W - 0.14, floor, floor + 0.08, a - 0.1, a + 0.1, FRAME);
  for (const dir of [1, -1]) {
    // Bolster ends over the trucks.
    const a0 = dir > 0 ? endA : -half, a1 = dir > 0 ? half : -endA;
    g.box(-W, W, 0.98, 1.36, a0, a1, tint(.9));
    g.box(-W, W, 1.36, 1.4, a0, a1, GRATE, 'bottom');
    endSill(g, dir * half, dir);
    for (const s of [-1, 1]) g.rod([s * (W - 0.1), 1.4, dir * (half - 0.15)], [s * (W - 0.1), 2.3, dir * (half - 0.15)], 0.018, SAFETY);
    g.rod([-W + 0.1, 2.3, dir * (half - 0.15)], [W - 0.1, 2.3, dir * (half - 0.15)], 0.018, SAFETY);
  }
  brakeWheel(g, half - 0.25, 1.95, 1);
  return g.geometry();
}

/** A 53 ft high-cube container: 16.15 x 2.59 x 2.90 m, corrugated sides, doors at -A. */
export function containerGeometry(lod = 0) {
  const g = new Geo();
  const half = 16.15 / 2, W = 2.59 / 2, H = 2.9;
  g.box(-W, W, 0, H, -half, half, tint(1));
  if (lod > 0) return g.geometry();
  for (const s of [-1, 1]) {
    for (let a = -half + 0.35; a < half - 0.2; a += 0.28) g.box(s * W - 0.02, s * W + 0.02, 0.15, H - 0.12, a - 0.06, a + 0.06, tint(.86), 'top bottom');
    g.box(s * W - 0.03, s * W + 0.03, 0, 0.15, -half, half, tint(.7));
    g.box(s * W - 0.03, s * W + 0.03, H - 0.12, H, -half, half, tint(.75));
  }
  for (let a = -half + 0.5; a < half; a += 0.6) g.box(-W + 0.05, W - 0.05, H, H + 0.015, a - 0.04, a + 0.04, tint(.88), 'bottom');
  // Doors with locking bars at the rear end, corner castings.
  g.box(-W, W, 0, H, -half - 0.03, -half, tint(.82));
  for (const x of [-0.95, -0.55, 0.55, 0.95]) g.box(x - 0.025, x + 0.025, 0.2, H - 0.2, -half - 0.07, -half - 0.03, STEEL);
  for (const x of [-W, W]) for (const y of [0, H - 0.18]) for (const a of [-half, half]) g.box(x - 0.09, x + 0.09, y, y + 0.18, a - 0.09, a + 0.09, FRAME);
  return g.geometry();
}

function autorackGeometry(lod) {
  const g = new Geo();
  const spec = CAR.autorack, half = spec.length / 2 - 0.85, W = spec.width / 2, top = spec.height - 0.08;
  if (lod > 0) {
    g.box(-W, W, 1.15, top, -half, half, tint(1));
    g.box(-W + 0.1, W - 0.1, top, spec.height, -half, half, tint(.9), 'bottom');
    g.box(-1.4, 1.4, 0.9, 1.15, -half - 0.4, half + 0.4, FRAME);
    return g.geometry();
  }
  g.box(-W, W, 1.18, top, -half, half, tint(.62), 'top');
  g.prismA([[-W, top], [W, top], [W - 0.25, spec.height], [-W + 0.25, spec.height]], -half, half, tint(.92), tint(.85));
  for (const s of [-1, 1]) {
    const x = s * (W + 0.005);
    // Perforated side panels between posts, a deck line at mid height, flat car side sill below.
    for (let a = -half + 0.25; a < half - 0.2; a += 1.31) {
      g.box(x - 0.03, x + 0.03, 1.3, top - 0.05, a, a + 0.12, tint(1));
      for (let y = 1.45; y < top - 0.2; y += 0.33) g.box(x - 0.012, x + 0.012, y, y + 0.16, a + 0.18, a + 1.25, tint(.82), 'top bottom front back');
    }
    g.box(x - 0.04, x + 0.04, 3.32, 3.48, -half, half, tint(1));
    g.box(x - 0.04, x + 0.04, top - 0.18, top, -half, half, tint(1));
    g.box(s * W - 0.06, s * W + 0.06, 0.95, 1.3, -half - 0.3, half + 0.3, FRAME);
  }
  for (const dir of [1, -1]) {
    const a = dir * half;
    // Bi-fold end doors.
    g.box(-W + 0.05, -0.02, 1.3, top - 0.1, Math.min(a, a + dir * 0.04), Math.max(a, a + dir * 0.04), tint(.95));
    g.box(0.02, W - 0.05, 1.3, top - 0.1, Math.min(a, a + dir * 0.04), Math.max(a, a + dir * 0.04), tint(.95));
    for (let y = 1.6; y < top - 0.3; y += 0.8) g.box(-W + 0.1, W - 0.1, y, y + 0.06, Math.min(a, a + dir * 0.06), Math.max(a, a + dir * 0.06), STEEL);
    endSill(g, a + dir * 0.25, dir);
    g.box(-1.45, 1.45, 1.05, 1.15, Math.min(a, a + dir * 0.25), Math.max(a, a + dir * 0.25), GRATE);
    for (const s of [-1, 1]) ladder(g, s * (W - 0.18), a + dir * 0.06, 1.2, 2.6, s);
  }
  centreSill(g, -half - 0.2, half + 0.2, 0.82, 1.18);
  brakeWheel(g, half + 0.05, 2.3, 1);
  return g.geometry();
}

function gondolaGeometry(lod, load) {
  const g = new Geo();
  const spec = CAR.gondola, half = spec.length / 2 - 0.95, W = spec.width / 2, floor = 1.25, top = spec.height;
  const t = 0.07;
  if (lod > 0) {
    g.box(-W, W, floor - 0.25, top, -half, half, tint(1), 'top');
    g.box(-W + t, W - t, top - 0.02, top, -half + t, half - t, FRAME, 'bottom');
    g.box(-1.4, 1.4, 0.9, floor - 0.25, -half - 0.4, half + 0.4, FRAME);
    return g.geometry();
  }
  // Open box: outer and inner faces of the walls, floor, posts and top chord.
  g.box(-W, W, floor - 0.25, floor, -half, half, tint(.8));
  for (const s of [-1, 1]) {
    g.box(s > 0 ? W - t : -W, s > 0 ? W : -W + t, floor, top, -half, half, tint(1));
    for (let a = -half + 0.5; a < half - 0.3; a += 0.95) g.box(s * W - 0.04, s * W + 0.04, floor - 0.2, top - 0.08, a - 0.05, a + 0.05, tint(.8));
    g.box(s * W - 0.06, s * W + 0.06, top - 0.1, top + 0.02, -half, half, tint(.85));
  }
  for (const dir of [1, -1]) {
    const a = dir * half;
    g.box(-W, W, floor, top, dir > 0 ? a - t : a, dir > 0 ? a : a + t, tint(1));
    for (let y = floor + 0.2; y < top; y += 0.4) g.box(-W + 0.1, W - 0.1, y, y + 0.08, Math.min(a, a + dir * 0.05), Math.max(a, a + dir * 0.05), tint(.8));
    endSill(g, a + dir * 0.35, dir);
    g.box(-1.45, 1.45, 1.0, 1.08, Math.min(a, a + dir * 0.35), Math.max(a, a + dir * 0.35), GRATE);
    for (const s of [-1, 1]) ladder(g, s * (W - 0.15), a + dir * 0.05, 1.05, top - 0.1, s);
  }
  // Rust inside.
  g.box(-W + t, W - t, floor, floor + 0.01, -half + t, half - t, RUST, 'bottom');
  if (load === 'scrap') {
    // A heaped load of scrap: irregular slabs.
    const rnd = (k) => { const x = Math.sin(k * 127.1) * 43758.5453; return x - Math.floor(x); };
    for (let k = 0; k < 46; k++) {
      const sx = 0.4 + rnd(k + 7) * 0.9, sa = 0.4 + rnd(k + 13) * 1.2;
      const a = -half + 0.2 + sa / 2 + rnd(k) * (2 * half - 0.4 - sa), x = (rnd(k + 50) - 0.5) * (2 * W - 0.2 - sx);
      const h = 0.35 + 0.9 * (1 - Math.abs(a) / half) * rnd(k + 90);
      g.cbox(x, floor + h / 2, a, sx, h, sa, k % 3 ? RUST : STEEL);
    }
  } else if (load === 'coil') {
    for (const a of [-5, -1.7, 1.7, 5]) {
      g.cylX(floor + 0.85, a, 0.8, -0.75, 0.75, 16, STEEL, DARK);
      g.box(-0.85, 0.85, floor, floor + 0.12, a - 0.6, a + 0.6, paint(0x6a5238));
    }
  }
  brakeWheel(g, half + 0.3, 2.0, 1);
  centreSill(g, -half - 0.3, half + 0.3, 0.84, floor - 0.25);
  return g.geometry();
}

/** Body geometry per drawn variant and level of detail. Variants: car types plus loaded gondolas. */
export function bodyGeometry(variant, lod) {
  switch (variant) {
    case 'loco': return locomotiveGeometry(lod);
    case 'hopper': return hopperGeometry(lod);
    case 'boxcar': return boxcarGeometry(lod);
    case 'tank': return tankGeometry(lod);
    case 'well': return wellGeometry(lod);
    case 'autorack': return autorackGeometry(lod);
    case 'gondola': return gondolaGeometry(lod, null);
    case 'gondola-scrap': return gondolaGeometry(lod, 'scrap');
    case 'gondola-coil': return gondolaGeometry(lod, 'coil');
    default: throw new Error(`Unknown car ${variant}`);
  }
}

export const VARIANTS = ['loco', 'hopper', 'boxcar', 'tank', 'well', 'autorack', 'gondola', 'gondola-scrap', 'gondola-coil'];

// ---------- running gear ----------

/** A truck frame without wheels (the wheelsets turn separately). Origin at the truck centre on the rail top. */
export function truckGeometry(axles, wheel, spacing, lod = 0) {
  const g = new Geo();
  const r = wheel / 2, span = (axles - 1) * spacing / 2;
  if (lod > 0) {
    // Far: frame and wheels in one block.
    for (const s of [-1, 1]) g.box(s * 0.62, s * 0.92, 0.05, r * 2 - 0.05, -span - r, span + r, WHEEL);
    g.box(-1.0, 1.0, r - 0.1, r + 0.35, -span - 0.25, span + 0.25, TRUCK);
    return g.geometry();
  }
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 0.9 : -1.12, x1 = s > 0 ? 1.12 : -0.9;
    if (axles === 2) {
      // Cast side frame: deep at the bolster opening, tapering to the journal boxes.
      g.prismX([[-span - 0.42, r + 0.1], [-span + 0.5, r + 0.42], [span - 0.5, r + 0.42], [span + 0.42, r + 0.1],
        [span + 0.42, r - 0.12], [span - 0.4, r - 0.12], [0.35, r - 0.3], [-0.35, r - 0.3], [-span + 0.4, r - 0.12], [-span - 0.42, r - 0.12]], x0, x1, TRUCK);
      for (const a of [-span, span]) g.box(x0 - 0.04, x1 + 0.04, r - 0.15, r + 0.14, a - 0.2, a + 0.2, FRAME);
      for (const a of [-0.25, 0, 0.25]) g.cylY(s * 1.01, a, 0.08, r - 0.25, r + 0.12, 6, STEEL);
    } else {
      g.box(x0, x1, r - 0.18, r + 0.48, -span - 0.6, span + 0.6, TRUCK);
      for (let k = 0; k < axles; k++) g.box(x0 - 0.05, x1 + 0.05, r - 0.2, r + 0.2, -span + k * spacing - 0.25, -span + k * spacing + 0.25, FRAME);
      for (let k = 0; k < axles - 1; k++) g.cylX(r + 0.25, -span + (k + 0.5) * spacing, 0.12, s > 0 ? 1.12 : -1.32, s > 0 ? 1.32 : -1.12, 8, FRAME);
      g.box(x0, x1, r + 0.48, r + 0.6, -span - 0.2, span + 0.2, FRAME);
    }
  }
  // Bolster across the truck.
  g.box(-0.95, 0.95, r + 0.02, r + 0.38, -0.3, 0.3, TRUCK);
  if (axles === 3) g.box(-0.95, 0.95, r + 0.3, r + 0.62, -span, span, TRUCK, 'bottom');
  return g.geometry();
}

/** One axle with two wheels: tread, flange, plate and a lighter sector so the turning shows. */
export function wheelsetGeometry(wheel, lod = 0) {
  const g = new Geo();
  const r = wheel / 2, seg = lod > 0 ? 10 : 18;
  for (const s of [-1, 1]) {
    const x0 = s * 0.67, x1 = s * 0.81;
    g.cylX(0, 0, r, Math.min(x0, x1), Math.max(x0, x1), seg, TREAD, WHEEL, (i) => (i % 6 === 0 ? RUST : WHEEL));
    const f0 = s * 0.67, f1 = s * 0.645;
    g.cylX(0, 0, r + 0.028, Math.min(f0, f1), Math.max(f0, f1), seg, WHEEL);
  }
  g.cylX(0, 0, 0.085, -0.82, 0.82, 8, WHEEL);
  return g.geometry();
}

/** Knuckle coupler pointing along +A from its pocket, with the air hose. */
export function couplerGeometry() {
  const g = new Geo();
  g.box(-0.09, 0.09, -0.08, 0.08, 0, 0.62, FRAME);
  g.box(-0.17, 0.17, -0.15, 0.15, 0.6, 0.86, FRAME);
  g.box(0.06, 0.2, -0.13, 0.13, 0.86, 0.94, FRAME);
  g.box(-0.32, -0.26, -0.45, -0.05, 0.25, 0.32, HOSE);
  g.box(-0.32, -0.12, -0.5, -0.44, 0.3, 0.55, HOSE);
  return g.geometry();
}

/** An end-of-train device on the last coupler: box, handle and the red marker lamp. */
export function eotGeometry() {
  const g = new Geo();
  g.box(-0.13, 0.13, 0.05, 0.42, -0.1, 0.12, YELLOW);
  g.box(-0.05, 0.05, 0.42, 0.62, -0.04, 0.04, DARK);
  g.box(-0.07, 0.07, 0.62, 0.72, -0.07, 0.07, RED);
  return g.geometry();
}

export { lin };

/** The inside of the locomotive cab, faces turned inward, in the locomotive's frame (seen only from the cab). */
export function cabInteriorGeometry() {
  const g = new Geo();
  const W = CAR.loco.width / 2 - 0.09, a0 = 5.2, a1 = 8.5, floor = 1.95, ceil = CAR.loco.height - 0.17;
  const WALL = paint(0x8f8c82), FLOOR = paint(0x3a3936), CEIL = paint(0xb4b0a4), DESK = paint(0x2f3133);
  const PANEL = paint(0x1c1f22), SEAT = paint(0x2b3a4a), TRIM = paint(0x5d5b55);
  // Floor, ceiling, rear wall with its door window.
  g.quad([-W, floor, a0], [W, floor, a0], [W, floor, a1], [-W, floor, a1], FLOOR, [0, 1, 0]);
  g.quad([-W, ceil, a0], [W, ceil, a0], [W, ceil, a1 - 0.3], [-W, ceil, a1 - 0.3], CEIL, [0, -1, 0]);
  const rear = (x0, x1, y0, y1) => g.quad([x0, y0, a0], [x1, y0, a0], [x1, y1, a0], [x0, y1, a0], WALL, [0, 0, 1]);
  rear(-W, -0.35, floor, ceil); rear(0.35, W, floor, ceil); rear(-0.35, 0.35, floor, 3.2); rear(-0.35, 0.35, 4.1, ceil);
  // Side walls round the two windows and the door.
  for (const s of [-1, 1]) {
    const x = s * W, n = [-s, 0, 0];
    const wall = (b0, b1, y0, y1) => g.quad([x, y0, b0], [x, y0, b1], [x, y1, b1], [x, y1, b0], WALL, n);
    wall(a0, a1, floor, 3.2);
    wall(a0, a1, 4.22, ceil);
    wall(a0, 5.9, 3.2, 4.22); wall(6.95, 7.12, 3.2, 4.22); wall(8.3, a1, 3.2, 4.22);
    g.box(x - s * 0.06 - 0.03, x - s * 0.06 + 0.03, 3.14, 3.2, 5.9, 8.3, TRIM); // window sill
    // Armrest along the window.
    g.box(Math.min(x, x - s * 0.18), Math.max(x, x - s * 0.18), 2.85, 2.92, 6.2, 7.8, TRIM);
  }
  // Front wall under and over the windshield, with the centre and corner posts.
  const front = (x0, x1, y0, y1, b0, b1) => g.quad([x0, y0, b0], [x1, y0, b0], [x1, y1, b1], [x0, y1, b1], WALL, [0, 0, -1]);
  front(-W, W, floor, 3.15, a1, a1);
  front(-W, W, 4.23, ceil, a1 - 0.12, a1 - 0.3);
  g.quad([-0.08, 3.15, a1 - 0.01], [0.08, 3.15, a1 - 0.01], [0.08, 4.23, a1 - 0.12], [-0.08, 4.23, a1 - 0.12], TRIM, [0, 0, -1]);
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? W - 0.12 : -W, x1 = s > 0 ? W : -W + 0.12;
    g.quad([x0, 3.15, a1 - 0.01], [x1, 3.15, a1 - 0.01], [x1, 4.23, a1 - 0.12], [x0, 4.23, a1 - 0.12], TRIM, [0, 0, -1]);
  }
  // Dash shelf across the front, the engineer's control stand on the right with its screens and levers.
  g.prismX([[a1 - 0.62, 2.95], [a1, 2.95], [a1, 3.12], [a1 - 0.45, 3.06]], -W, W, DESK, DESK);
  g.box(0.25, W - 0.02, floor, 2.82, 7.55, a1 - 0.05, DESK);
  g.prismX([[7.55, 2.82], [a1 - 0.05, 2.82], [a1 - 0.05, 3.08], [7.85, 2.95]], 0.25, W - 0.02, DESK, DESK);
  for (const [x, w] of [[0.55, 0.42], [1.1, 0.42]]) {
    g.quad([x - w / 2, 2.98, 8.0], [x + w / 2, 2.98, 8.0], [x + w / 2, 3.07, 8.3], [x - w / 2, 3.07, 8.3], PANEL, [0, 1, -0.6]);
    g.quad([x - w / 2 + 0.03, 2.985, 8.03], [x + w / 2 - 0.03, 2.985, 8.03], [x + w / 2 - 0.03, 3.068, 8.27], [x - w / 2 + 0.03, 3.068, 8.27], paint(0x3f6f8a), [0, 1, -0.6]);
  }
  g.box(0.325, 0.345, 2.82, 3.0, 7.75, 7.77, DARK); // throttle lever
  g.box(0.31, 0.36, 2.99, 3.025, 7.74, 7.78, RED);
  g.box(0.5, 0.52, 2.82, 2.97, 7.72, 7.74, DARK); // automatic brake
  g.box(0.49, 0.535, 2.96, 2.99, 7.71, 7.75, YELLOW);
  // Seats.
  for (const s of [-1, 1]) {
    const x = s * 0.82;
    g.cylY(x, 6.75, 0.05, floor, 2.45, 8, TRIM);
    g.box(x - 0.28, x + 0.28, 2.45, 2.58, 6.5, 7.0, SEAT);
    g.box(x - 0.28, x + 0.28, 2.58, 3.2, 6.42, 6.52, SEAT);
  }
  // A little desk and radio on the left, the sun visors over the glass.
  g.box(-W + 0.02, -0.25, 2.55, 2.62, 7.6, a1 - 0.05, DESK);
  g.box(-0.9, -0.5, 4.05, 4.25, 6.0, 6.25, PANEL);
  for (const x of [-0.72, 0.72]) g.box(x - 0.5, x + 0.5, 4.17, 4.19, a1 - 0.45, a1 - 0.18, paint(0x232526));
  return g.geometry();
}
