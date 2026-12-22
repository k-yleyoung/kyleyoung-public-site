// Smooth car surfaces. A body is described by a few curves (nose, tail, sill, shoulder, glass and roof lines) and every
// panel, lamp and shut line is a sample of the same surface, so parts wrap round corners, sit flush and shade as one
// curved skin at any level of detail. Model space: metres, x right, y up, nose towards -z, ground at y = 0.
//
// Shell is the lower body: a closed plan outline (superellipse corners joined by straight sides) swept up a section.
// Cab is the greenhouse on top of it: glass, pillars, cant rail. Skin writes panels into a Mesher, both sides at once.

const HALF = Math.PI / 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** A smooth curve through sorted [x, y] points that never overshoots them, flat beyond both ends. */
export function spline(points) {
  const n = points.length;
  if (n === 1) return () => points[0][1];
  const X = points.map((p) => p[0]), Y = points.map((p) => p[1]), D = [], T = new Array(n);
  for (let i = 0; i < n - 1; i++) D.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  T[0] = D[0];
  T[n - 1] = D[n - 2];
  for (let i = 1; i < n - 1; i++) {
    const a = D[i - 1], b = D[i], h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i];
    T[i] = a * b <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
  }
  return (x) => {
    if (x <= X[0]) return Y[0];
    if (x >= X[n - 1]) return Y[n - 1];
    let i = 0;
    while (x > X[i + 1]) i++;
    const h = X[i + 1] - X[i], t = (x - X[i]) / h, u = 1 - t;
    return u * u * ((1 + 2 * t) * Y[i] + t * h * T[i]) + t * t * ((3 - 2 * t) * Y[i + 1] - u * h * T[i + 1]);
  };
}
const line = (v) => (typeof v === 'number' ? () => v : typeof v === 'function' ? v : spline(v));

const pa = [0, 0, 0], pb = [0, 0, 0], pc = [0, 0, 0], pd = [0, 0, 0];
/** Unit normal of a surface `at(u, v, out)` by differences, facing the way u then v turn (right side, u nose to tail). */
function normalOf(at, u, v, du, dv, v0, v1) {
  at(u - du, v, pa);
  at(u + du, v, pb);
  at(u, Math.max(v0, v - dv), pc);
  at(u, Math.min(v1, v + dv), pd);
  const ax = pb[0] - pa[0], ay = pb[1] - pa[1], az = pb[2] - pa[2], bx = pd[0] - pc[0], by = pd[1] - pc[1], bz = pd[2] - pc[2];
  const x = by * az - bz * ay, y = bz * ax - bx * az, z = bx * ay - by * ax, l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

/**
 * The lower body. Plan coordinate q runs from the nose centre (0) round the corner to the side (1), along it to the
 * rear corner (2) and round to the tail centre (3). Section coordinate v is 0 at the lower edge, 1 at the foot of the
 * shoulder and 2 on top of it, where the hood, belt or deck begins.
 *
 * d: z0, z1 nose and tail; zA, zB where the corners start; nF, nR how square they are; half(z) half width;
 * low(z), edge(z) lower and upper edge heights; side(t) how far the flank stands in at relative height t;
 * nose(y), tail(y) how far the ends stand in at height y; round(z) [across, up] shoulder radii; lipF, lipR how much
 * more the hood and deck lips round over; turn the angle the shoulder turns through; swell [{z, y, r, out, k}] arches.
 */
export class Shell {
  constructor(d) {
    this.z0 = d.z0; this.z1 = d.z1; this.zA = d.zA; this.zB = d.zB;
    this.eF = 2 / d.nF; this.eR = 2 / d.nR;
    this.half = line(d.half); this.low = line(d.low); this.edge = line(d.edge); this.side = line(d.side);
    this.nose = line(d.nose); this.tail = line(d.tail);
    this.rx = line(d.rx); this.ry = line(d.ry);
    this.lipF = d.lipF ?? 1; this.lipR = d.lipR ?? 1;
    this.turn = d.turn ?? 1.25; this.sinTurn = Math.sin(this.turn);
    this.swell = d.swell ?? [];
    this.wide = this.half(0);
    this.atV = (q, v, out) => this.at(q, v, out);
    this.qa = [0, 0, 0];
  }

  /** z of the outline at q, ignoring the section. */
  refZ(q) {
    if (q < 0) q = -q;
    if (q > 3) q = 6 - q;
    if (q < 1) return this.zA - (this.zA - this.z0) * Math.cos(q * HALF) ** this.eF;
    if (q <= 2) return lerp(this.zA, this.zB, q - 1);
    return this.zB + (this.z1 - this.zB) * Math.cos((3 - q) * HALF) ** this.eR;
  }
  /**
   * Way round the outline to q in metres, from the nose's middle. Unlike q this runs evenly along every straight cell
   * between two columns, so parts are laid out by it.
   */
  way(q) {
    const X = this.wide;
    if (q < 1) return X * Math.max(0, Math.sin(q * HALF)) ** this.eF + this.refZ(q);
    return q <= 2 ? X + this.refZ(q) : 2 * X - X * Math.max(0, Math.sin((3 - q) * HALF)) ** this.eR + this.refZ(q);
  }
  /** Height where the shoulder starts to turn in. */
  foot(z) { return this.edge(z) - this.ry(z) * this.sinTurn; }

  at(q, v, out = [0, 0, 0]) {
    const z = this.refZ(q), low = this.low(z), foot = this.foot(z);
    if (v <= 1) return this.place(q, low + (foot - low) * v, 0, low, foot, out);
    const a = (v - 1) * this.turn;
    this.place(q, foot, this.rx(z) * (1 - Math.cos(a)), low, foot, out);
    out[1] = foot + this.ry(z) * Math.sin(a);
    return out;
  }
  /** The surface at height y. */
  v(q, y) {
    const z = this.refZ(q), low = this.low(z), foot = this.foot(z);
    if (y <= foot) return (y - low) / (foot - low);
    return 1 + Math.asin(clamp((y - foot) / this.ry(z), 0, this.sinTurn)) / this.turn;
  }
  place(q, y, inset, low, foot, out) {
    let sign = 1;
    if (q < 0) { q = -q; sign = -1; } else if (q > 3) { q = 6 - q; sign = -1; }
    const d = this.side((y - low) / (foot - low)) + inset;
    let x, z;
    if (q < 1) {
      x = (this.half(this.zA) - d) * Math.sin(q * HALF) ** this.eF;
      z = this.zA - (this.zA - this.z0 - this.nose(y) - inset * this.lipF) * Math.cos(q * HALF) ** this.eF;
    } else if (q <= 2) {
      z = lerp(this.zA, this.zB, q - 1);
      x = this.half(z) - d;
    } else {
      x = (this.half(this.zB) - d) * Math.sin((3 - q) * HALF) ** this.eR;
      z = this.zB + (this.z1 - this.zB - this.tail(y) - inset * this.lipR) * Math.cos((3 - q) * HALF) ** this.eR;
    }
    for (let i = 0; i < this.swell.length; i++) {
      const s = this.swell[i], r = (Math.hypot(z - s.z, y - s.y) - s.r) / s.k;
      if (r < 2.5) x += s.out * (r > 0 ? Math.exp(-r * r) : 1) * smooth(0, .1, foot - y + .02) * (1 - inset * 8 > 0 ? 1 : 0);
    }
    out[0] = sign * x; out[1] = y; out[2] = z;
    return out;
  }
  normal(q, v) { return normalOf(this.atV, q, v, .006, .02, 0, 2); }

  /** Plan coordinate of the skin at depth z, height y. */
  qz(z, y) {
    if (z < this.zA) return Math.acos(clamp((this.zA - z) / (this.zA - this.z0 - this.nose(y)), 0, 1) ** (1 / this.eF)) / HALF;
    if (z > this.zB) return 3 - Math.acos(clamp((z - this.zB) / (this.z1 - this.zB - this.tail(y)), 0, 1) ** (1 / this.eR)) / HALF;
    return 1 + (z - this.zA) / (this.zB - this.zA);
  }
  /** Plan coordinate at half width x on the nose (or the tail), height y. */
  qx(x, y, rear = false) {
    const end = rear ? this.zB : this.zA, z = rear ? this.z1 : this.z0, low = this.low(z), foot = this.foot(z);
    const w = this.half(end) - this.side(clamp((y - low) / (foot - low), 0, 1));
    const a = Math.asin(clamp(Math.abs(x) / w, 0, 1) ** (1 / (rear ? this.eR : this.eF))) / HALF;
    return rear ? 3 - a : a;
  }
}

/**
 * The greenhouse. Coordinate s follows the glass like Shell's q (0 windscreen centre, 1..2 side, 3 back centre);
 * t is 0 at the belt, 1 at the top of the glass, 2 where the roof skin begins.
 *
 * base, top, roof: {z0, zA, zB, z1, half, y, nF, nR} plan loops at those three heights; bow: how far the glass bellies out.
 */
export class Cab {
  constructor({ base, top, roof, bow = .02 }) {
    this.loops = [base, top, roof].map((l) => ({ ...l, half: line(l.half), y: line(l.y), eF: 2 / l.nF, eR: 2 / l.nR }));
    this.bow = bow;
    this.atT = (s, t, out) => this.at(s, t, out);
    this.a = [0, 0, 0]; this.b = [0, 0, 0]; this.c = [0, 0, 0];
  }
  ring(k, s, out) {
    const L = this.loops[k];
    let sign = 1, x, z;
    if (s < 0) { s = -s; sign = -1; } else if (s > 3) { s = 6 - s; sign = -1; }
    if (s < 1) {
      x = L.half(L.zA) * Math.sin(s * HALF) ** L.eF;
      z = L.zA - (L.zA - L.z0) * Math.cos(s * HALF) ** L.eF;
    } else if (s <= 2) {
      z = lerp(L.zA, L.zB, s - 1);
      x = L.half(z);
    } else {
      x = L.half(L.zB) * Math.sin((3 - s) * HALF) ** L.eR;
      z = L.zB + (L.z1 - L.zB) * Math.cos((3 - s) * HALF) ** L.eR;
    }
    out[0] = sign * x; out[1] = L.y(z); out[2] = z;
    return out;
  }
  at(s, t, out = [0, 0, 0]) {
    const A = this.ring(0, s, this.a), B = this.ring(1, s, this.b);
    if (t <= 1) {
      const a = s < 1 ? s * HALF : s <= 2 ? HALF : (s - 1) * HALF, k = this.bow * 4 * t * (1 - t);
      out[0] = lerp(A[0], B[0], t) + k * Math.sin(a);
      out[1] = lerp(A[1], B[1], t);
      out[2] = lerp(A[2], B[2], t) - k * Math.cos(a);
      return out;
    }
    // Cant rail and header: leave along the glass, arrive along the roof.
    const C = this.ring(2, s, this.c), u = t - 1, w = 1 - u;
    const k = clamp((C[1] - B[1]) / Math.max(B[1] - A[1], .05), 0, .3);
    for (let i = 0; i < 3; i++) out[i] = w * w * B[i] + 2 * w * u * (B[i] + (B[i] - A[i]) * k) + u * u * C[i];
    return out;
  }
  normal(s, t) { return normalOf(this.atT, s, t, .006, .03, 0, 2); }
  /** Coordinate of depth z on the side of loop k (0 belt, 1 top of the glass). */
  sz(k, z) {
    const L = this.loops[k];
    if (z < L.zA) return Math.acos(clamp((L.zA - z) / (L.zA - L.z0), 0, 1) ** (1 / L.eF)) / HALF;
    if (z > L.zB) return 3 - Math.acos(clamp((z - L.zB) / (L.z1 - L.zB), 0, 1) ** (1 / L.eR)) / HALF;
    return 1 + (z - L.zA) / (L.zB - L.zA);
  }
}

/**
 * A crowned panel (hood, roof, deck) between an edge line and the centre line. `edge(q, out)` is the edge, `centre`
 * {z(q), y(z)} the ridge it rises to, `dome(x, z)` any pressed lines. f is 0 on the edge, 1 on the centre line.
 */
export class Lid {
  constructor(edge, { z, y, curl = 2.4, dome = null }) {
    this.edge = edge; this.z = z; this.y = y; this.curl = curl; this.dome = dome;
    this.e = [0, 0, 0];
    this.atF = (q, f, out) => this.at(q, f, out);
  }
  at(q, f, out = [0, 0, 0]) {
    const E = this.edge(q, this.e), zc = this.z(q, E[2]), g = 1 - f, x = E[0] * g, z = lerp(E[2], zc, 1 - g * g);
    const yc = this.y(z);
    out[0] = x;
    out[1] = yc + (E[1] - this.y(lerp(E[2], zc, 0))) * g ** this.curl + (this.dome ? this.dome(Math.abs(x), z, f) * smooth(0, .3, f) : 0); // the dome dies out towards the edge the lid shares with the body
    out[2] = z;
    return out;
  }
  /** From the slopes along and across the panel: its own two directions run together at the nose and tail. */
  normal(q, f) {
    const E = this.edge(q, this.e), g = 1 - f, x = E[0] * g, z = lerp(E[2], this.z(q, E[2]), 1 - g * g), h = .02;
    const a = this.y(z - h), b = this.y(z), c = this.y(z + h);
    let dz = a === b ? (c - b) / h : c === b ? (b - a) / h : (c - a) / (2 * h); // the ridge is level beyond its ends
    let dx = (E[1] - this.y(E[2])) * this.curl * g ** (this.curl - 1) * (E[0] < .12 ? E[0] / .0144 : 1 / E[0]); // none on the centre line
    if (this.dome) {
      const k = smooth(0, .3, f) / (2 * h);
      dx += (this.dome(x + h, z, f) - this.dome(Math.abs(x - h), z, f)) * k;
      dz += (this.dome(x, z + h, f) - this.dome(x, z - h, f)) * k;
    }
    const l = Math.hypot(dx, 1, dz);
    return [-dx / l, 1 / l, -dz / l];
  }
}

const flip = (p) => [-p[0], p[1], p[2]];
/** Whether a quad is split along a-c: the shorter diagonal follows the curve better. */
function alongAC(a, b, c, d) {
  return (a.p[0] - c.p[0]) ** 2 + (a.p[1] - c.p[1]) ** 2 + (a.p[2] - c.p[2]) ** 2 <= (b.p[0] - d.p[0]) ** 2 + (b.p[1] - d.p[1]) ** 2 + (b.p[2] - d.p[2]) ** 2;
}
/** The part of polygon `poly` ([a, b] points) inside the convex outline `O`, wound either way. */
function clipTo(poly, O, turn) {
  for (let k = 0; k < O.length && poly.length; k++) {
    const [ax, ay] = O[k], [bx, by] = O[(k + 1) % O.length], ex = (bx - ax) * turn, ey = (by - ay) * turn, out = [];
    let P = poly[poly.length - 1], dp = ex * (P[1] - ay) - ey * (P[0] - ax);
    for (const Q of poly) {
      const dq = ex * (Q[1] - ay) - ey * (Q[0] - ax);
      if (dp >= 0 !== dq >= 0) { const t = dp / (dp - dq); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
      if (dq >= 0) out.push(Q);
      P = Q; dp = dq;
    }
    poly = out;
  }
  return poly;
}
/** Where [a, b] lies in the quad O (corners at (0,0) (1,0) (1,1) (0,1)): the inverse of a bilinear patch. */
function inQuad(O, a, b) {
  let u = .5, v = .5;
  for (let k = 0; k < 6; k++) {
    const w = 1 - u, z = 1 - v;
    const x = (O[0][0] * w + O[1][0] * u) * z + (O[3][0] * w + O[2][0] * u) * v - a, y = (O[0][1] * w + O[1][1] * u) * z + (O[3][1] * w + O[2][1] * u) * v - b;
    const xu = (O[1][0] - O[0][0]) * z + (O[2][0] - O[3][0]) * v, xv = (O[3][0] - O[0][0]) * w + (O[2][0] - O[1][0]) * u;
    const yu = (O[1][1] - O[0][1]) * z + (O[2][1] - O[3][1]) * v, yv = (O[3][1] - O[0][1]) * w + (O[2][1] - O[1][1]) * u;
    const det = xu * yv - xv * yu;
    if (Math.abs(det) < 1e-14) break;
    u -= (x * yv - xv * y) / det;
    v -= (xu * y - x * yu) / det;
  }
  return [clamp(u, 0, 1), clamp(v, 0, 1)];
}
/** Left-hand copy of a right-hand door and pane tag [door, hinge x, hinge z, pane + 1]. */
export function mirrorTag(t) {
  if (!t || t[0] >= 9) return t; // a trailer swings as one piece
  const pane = t[3] - 1;
  return [t[0] > 0 ? t[0] - 1 : 0, -t[1], t[2], t[3] ? (pane >= 2 ? pane - 1 : pane) + 1 : 0];
}

/**
 * Writes panels into a Mesher. A vertex is {p, n, e}: position, normal and optional detail for the paint shader
 * (vehicle-paint.js); `finish` names the finish those details belong to. Without detail the colour decides.
 */
export class Skin {
  constructor(m, lod) {
    this.m = m; this.lod = lod;
    this.near = lod === 'near'; this.far = lod === 'far';
    this.tag = null;
  }
  tri(a, b, c, shade, finish = 0, tag = this.tag, mirrored = false) {
    const { m } = this;
    // Wind each face to its normals here, so the details below stay with their corners.
    const ux = b.p[0] - a.p[0], uy = b.p[1] - a.p[1], uz = b.p[2] - a.p[2], wx = c.p[0] - a.p[0], wy = c.p[1] - a.p[1], wz = c.p[2] - a.p[2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    if (nx * nx + ny * ny + nz * nz < 1e-15) return;
    const out = nx * (a.n[0] + b.n[0] + c.n[0]) + ny * (a.n[1] + b.n[1] + c.n[1]) + nz * (a.n[2] + b.n[2] + c.n[2]);
    if (out < 0) { const s = b; b = c; c = s; }
    const before = m.p.length, keep = m.tag; // the mesher's own tag stays: a part written after this one isn't the door's
    m.tag = mirrored ? mirrorTag(tag) : tag;
    m.tri(a.p, b.p, c.p, shade, null, a.n, b.n, c.n);
    m.tag = keep;
    if (m.p.length === before) return;
    if (finish && !this.far && a.e) m.detail(finish, a.e, b.e, c.e);
  }
  quad(a, b, c, d, shade, finish, tag, mirrored) {
    if (alongAC(a, b, c, d)) { this.tri(a, b, c, shade, finish, tag, mirrored); this.tri(a, c, d, shade, finish, tag, mirrored); }
    else { this.tri(a, b, d, shade, finish, tag, mirrored); this.tri(b, c, d, shade, finish, tag, mirrored); }
  }
  /** Rows of vertices as a surface. `cell(i, j)` gives {shade, finish, tag} or null for a hole. `both` adds the left side. */
  grid(P, cell, both = true) {
    const L = both ? P.map((row) => row.map((v) => v && { p: flip(v.p), n: flip(v.n), e: v.e })) : null;
    for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < P[i].length - 1; j++) {
      const k = typeof cell === 'function' ? cell(i, j) : cell;
      if (!k || !P[i][j] || !P[i + 1][j] || !P[i + 1][j + 1] || !P[i][j + 1]) continue;
      this.quad(P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1], k.shade, k.finish, k.tag ?? this.tag, false);
      if (both) this.quad(L[i][j], L[i + 1][j], L[i + 1][j + 1], L[i][j + 1], k.shade, k.finish, k.tag ?? this.tag, true);
    }
  }
  /**
   * A patch laid on a surface: `where(u, v)` gives its coordinates there, `detail(u, v)` the shader's details.
   * `lift` raises it along the normal.
   */
  patch(surface, where, nu, nv, look, { lift = .003, both = true, detail = null } = {}) {
    const P = [];
    for (let i = 0; i <= nu; i++) {
      const row = [];
      for (let j = 0; j <= nv; j++) {
        const [a, b] = where(i / nu, j / nv), n = surface.normal(a, b), p = surface.at(a, b, [0, 0, 0]);
        row.push({ p: [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift], n, e: detail && !this.far ? detail(i / nu, j / nv) : null });
      }
      P.push(row);
    }
    this.grid(P, look, both);
    return P;
  }
  /**
   * Lay a quad on a panel already written: `net` is that panel's vertices P, their coordinates A, C and `way`, which
   * turns a surface coordinate into A's. The quad O is cut along the panel's own triangles, so it lies on them exactly and can never sink in. `detail(u, v)`
   * gives the shader's details from the place in the quad. `outline`, a convex ring of [u, v] places, cuts it to a shape.
   */
  lay(net, corners, look, { lift = .003, both = true, detail = null, outline = null } = {}) {
    const { P, A, C, way } = net, O = corners.map(([a, b]) => [way(a), b]);
    const rim = !outline ? O : outline.map(([u, v]) => [0, 1].map((k) => (O[0][k] * (1 - u) + O[1][k] * u) * (1 - v) + (O[3][k] * (1 - u) + O[2][k] * u) * v));
    let area = 0, a0 = Infinity, a1 = -Infinity, c0 = Infinity, c1 = -Infinity;
    for (let k = 0; k < rim.length; k++) {
      const [x0, y0] = rim[k], [x1, y1] = rim[(k + 1) % rim.length];
      area += x0 * y1 - x1 * y0;
      a0 = Math.min(a0, x0); a1 = Math.max(a1, x0); c0 = Math.min(c0, y0); c1 = Math.max(c1, y0);
    }
    const turn = area < 0 ? -1 : 1;
    for (let i = 0; i < P.length - 1; i++) {
      if (A[i + 1] < a0 || A[i] > a1) continue;
      for (let j = 0; j < P[i].length - 1; j++) {
        if (Math.max(C[i][j + 1], C[i + 1][j + 1]) < c0 || Math.min(C[i][j], C[i + 1][j]) > c1) continue;
        const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], v = q.map(([x, y]) => P[x][y]);
        const tris = alongAC(v[0], v[1], v[2], v[3]) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]];
        for (const T of tris) {
          const X = T.map((k) => A[q[k][0]]), Y = T.map((k) => C[q[k][0]][q[k][1]]), V = T.map((k) => v[k]);
          const det = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]);
          if (Math.abs(det) < 1e-12) continue;
          const cut = clipTo([[X[0], Y[0]], [X[1], Y[1]], [X[2], Y[2]]], rim, turn);
          if (cut.length < 3) continue;
          const pts = cut.map(([a, c]) => {
            const w1 = ((a - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (c - Y[0])) / det, w2 = ((X[1] - X[0]) * (c - Y[0]) - (a - X[0]) * (Y[1] - Y[0])) / det, w0 = 1 - w1 - w2;
            const n = [0, 1, 2].map((k) => V[0].n[k] * w0 + V[1].n[k] * w1 + V[2].n[k] * w2), l = Math.hypot(n[0], n[1], n[2]) || 1;
            return { p: [0, 1, 2].map((k) => V[0].p[k] * w0 + V[1].p[k] * w1 + V[2].p[k] * w2 + n[k] / l * lift), n: n.map((x) => x / l), e: detail && !this.far ? detail(...inQuad(O, a, c)) : null };
          });
          const left = both ? pts.map((x) => ({ p: flip(x.p), n: flip(x.n), e: x.e })) : null;
          for (let k = 1; k < pts.length - 1; k++) {
            this.tri(pts[0], pts[k], pts[k + 1], look.shade, look.finish, look.tag ?? this.tag);
            if (both) this.tri(left[0], left[k], left[k + 1], look.shade, look.finish, look.tag ?? this.tag, true);
          }
        }
      }
    }
  }
  /** A flat-shaded polygon fan or box face given as points. */
  face(points, shade, want, tag = this.tag) {
    const { m } = this;
    m.tag = tag;
    for (let i = 1; i < points.length - 1; i++) m.tri(points[0], points[i], points[i + 1], shade, want);
  }
}
