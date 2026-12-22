// Geometry for the aircraft (aircraft-designs.js): smooth lofted hulls with real window openings, wings with airfoil
// sections and separate control surfaces, lathed cowls, spinners, wheels and tyres. Everything of one aircraft goes into
// one indexed mesh: each vertex carries its paint, its finish (aircraft-skin.js FINISH), the moving part it belongs to
// and surface coordinates in metres, from which the shader draws panel lines, rivets and cabin windows. Metres, nose
// toward -z, y up, the origin on the pavement. Plain numbers only (no three.js, no DOM), so aircraft-worker.js can build
// an aircraft off the main thread; airshow-fleet.js turns the arrays into geometry.

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * Smooth interpolation through table rows [z, a, b, ...] without overshoot (monotone cubic, Fritsch-Carlson).
 * Returns f(z, out) filling out with the columns after the first.
 */
export function smoothTable(rows) {
  const n = rows.length, cols = rows[0].length - 1;
  const slope = [];
  for (let c = 1; c <= cols; c++) {
    const d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) d.push((rows[i + 1][c] - rows[i][c]) / (rows[i + 1][0] - rows[i][0]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) {
      const h0 = rows[i][0] - rows[i - 1][0], h1 = rows[i + 1][0] - rows[i][0];
      m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h0 + h1)) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
    }
    slope.push(m);
  }
  return (z, out = []) => {
    let i = 1;
    while (i < n - 1 && rows[i][0] < z) i++;
    const a = rows[i - 1], b = rows[i], h = b[0] - a[0], t = clamp((z - a[0]) / h, 0, 1);
    const t2 = t * t, t3 = t2 * t;
    for (let c = 0; c < cols; c++) {
      out[c] = (2 * t3 - 3 * t2 + 1) * a[c + 1] + (t3 - 2 * t2 + t) * h * slope[c][i - 1]
        + (3 * t2 - 2 * t3) * b[c + 1] + (t3 - t2) * h * slope[c][i];
    }
    return out;
  };
}

/** Polygon with its corners rounded by r (convex, in any 2-D units; n points per corner). */
export function rounded(points, r, n = 3) {
  if (n < 1) return points;
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i], a = points[(i + points.length - 1) % points.length], b = points[(i + 1) % points.length];
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const k = Math.min(r, la * 0.45, lb * 0.45);
    const s = [lerp(p[0], a[0], k / la), lerp(p[1], a[1], k / la)], e = [lerp(p[0], b[0], k / lb), lerp(p[1], b[1], k / lb)];
    for (let j = 0; j <= n; j++) {
      const t = j / n, u = 1 - t;
      out.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1]]);
    }
  }
  return out;
}

/** Part of a convex polygon on one side of the line a-b (keep > 0: left of it). */
function clipSide(poly, a, b, keep) {
  const dx = b[0] - a[0], dy = b[1] - a[1], out = [];
  const side = (p) => (dx * (p[1] - a[1]) - dy * (p[0] - a[0])) * keep;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
    if (sp >= 0) out.push(p);
    if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) {
      const t = sp / (sp - sq);
      out.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]);
    }
  }
  return out;
}
const area2 = (poly) => {
  let a = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a;
};
/** Convex pieces of the convex polygon `cell` outside the convex polygon `hole`. */
export function subtract(cell, hole) {
  const keep = area2(hole) > 0 ? 1 : -1, pieces = [];
  let rest = cell;
  for (let i = 0; i < hole.length && rest.length >= 3; i++) {
    const a = hole[i], b = hole[(i + 1) % hole.length];
    const out = clipSide(rest, a, b, -keep);
    if (out.length >= 3 && Math.abs(area2(out)) > 1e-9) pieces.push(out);
    rest = clipSide(rest, a, b, keep);
  }
  return rest.length < 3 || Math.abs(area2(rest)) < 1e-9 ? null : pieces; // null: the hole does not touch this cell
}

/** Upper (+1) or lower (-1) surface of a cambered airfoil at chord fraction x, for unit chord. */
export function foilAt(x, side, thick, camber = 0.02) {
  const yt = 5 * thick * (0.2969 * Math.sqrt(Math.max(0, x)) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const p = 0.4;
  const yc = x < p ? (camber / (p * p)) * (2 * p * x - x * x) : (camber / ((1 - p) ** 2)) * (1 - 2 * p + 2 * p * x - x * x);
  return yc + side * yt;
}

const enc = (v) => Math.round(255 * Math.sqrt(clamp(v, 0, 1)));

export class AirMesh {
  /** level: 2 near, 1 middle, 0 far. */
  constructor(level = 2) {
    this.level = level;
    this.p = []; this.n = []; this.c = []; this.k = []; this.u = []; this.i = [];
    /** Pen: finish, part number, panel style, wear (0..1) and occlusion (1 open .. 0 closed) of what is drawn next. */
    this.finish = 0; this.part = 0; this.panel = 0; this.wear = 0; this.ao = 1;
    /** Hinges by part number: { at, axis }. */
    this.hinges = [];
  }
  /** Value for this level of detail: pick(near, middle, far). */
  pick(near, middle, far) { return this.level === 2 ? near : this.level === 1 ? middle : far; }
  /** Run draw() with some pen settings, then put the pen back. */
  with(pen, draw) {
    const { finish, part, panel, wear, ao } = this;
    Object.assign(this, pen);
    draw();
    Object.assign(this, { finish, part, panel, wear, ao });
    return this;
  }
  hinge(part, a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1;
    this.hinges[part] = { at: a.slice(), axis: d.map((v) => v / l) };
    return this;
  }
  get triangles() { return this.i.length / 3; }

  vertex(x, y, z, nx, ny, nz, colour, u = 0, v = 0, wear = this.wear, ao = this.ao) {
    const at = this.p.length / 3;
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.c.push(enc(colour[0]), enc(colour[1]), enc(colour[2]), this.panel);
    this.k.push(this.finish, this.part, Math.round(255 * clamp(wear, 0, 1)), Math.round(255 * clamp(ao, 0, 1)));
    this.u.push(u, v);
    return at;
  }

  /**
   * A smooth patch of rows x cols points; at(i, j) gives [x, y, z] (and optionally u, v). Normals are averaged over the
   * patch and turned to the side `out` points to: a direction, or 'in' / 'away' from the patch's own axis.
   */
  grid(rows, cols, at, colour, { close = false, out = 'away', from = 0, uv = null, wear = null, ao = null } = {}) {
    const P = new Float64Array(rows * cols * 3), N = new Float64Array(rows * cols * 3), T = [];
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const q = at(i, j), o = (i * cols + j) * 3;
      P[o] = q[0]; P[o + 1] = q[1]; P[o + 2] = q[2];
      if (q.length > 3) (T[i * cols + j] = [q[3], q[4]]);
    }
    const span = close ? cols : cols - 1;
    let sign = 0;
    const cx = new Float64Array(rows * 3);
    if (typeof out === 'string') for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) for (let a = 0; a < 3; a++) cx[i * 3 + a] += P[(i * cols + j) * 3 + a] / cols;
    const face = [];
    for (let i = 0; i < rows - 1; i++) for (let j = 0; j < span; j++) {
      const a = i * cols + j, b = i * cols + ((j + 1) % cols), c = a + cols, d = b + cols;
      // the quad's normal from its diagonals: exact for planar quads, and even where one edge has closed to a point
      const ux = P[d * 3] - P[a * 3], uy = P[d * 3 + 1] - P[a * 3 + 1], uz = P[d * 3 + 2] - P[a * 3 + 2];
      const vx = P[c * 3] - P[b * 3], vy = P[c * 3 + 1] - P[b * 3 + 1], vz = P[c * 3 + 2] - P[b * 3 + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      if (x * x + y * y + z * z < 1e-18) continue;
      for (const k of [a, b, c, d]) { N[k * 3] += x; N[k * 3 + 1] += y; N[k * 3 + 2] += z; }
      if (typeof out === 'string') {
        const mx = (P[a * 3] + P[d * 3]) / 2 - (cx[i * 3] + cx[i * 3 + 3]) / 2, my = (P[a * 3 + 1] + P[d * 3 + 1]) / 2 - (cx[i * 3 + 1] + cx[i * 3 + 4]) / 2, mz = (P[a * 3 + 2] + P[d * 3 + 2]) / 2 - (cx[i * 3 + 2] + cx[i * 3 + 5]) / 2;
        sign += x * mx + y * my + z * mz;
      } else if (j >= from) sign += x * out[0] + y * out[1] + z * out[2];
      face.push(a, b, d, c);
    }
    if (out === 'in') sign = -sign;
    const flip = sign < 0 ? -1 : 1, first = this.p.length / 3;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const o = (i * cols + j) * 3, l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1, t = T[i * cols + j] ?? (uv ? uv(i, j) : [0, 0]);
      const shade = typeof colour === 'function' ? colour(i, j) : colour;
      this.vertex(P[o], P[o + 1], P[o + 2], (flip * N[o]) / l, (flip * N[o + 1]) / l, (flip * N[o + 2]) / l, shade, t[0], t[1],
        wear ? wear(i, j) : this.wear, ao ? ao(i, j) : this.ao);
    }
    for (let f = 0; f < face.length; f += 4) {
      const [a, b, d, c] = [face[f] + first, face[f + 1] + first, face[f + 2] + first, face[f + 3] + first];
      // (a, b, d, c) runs round the quad; its diagonal normal points along +flip when it is counter-clockwise
      if (flip > 0) this.i.push(a, b, d, a, d, c); else this.i.push(a, d, b, a, c, d);
    }
    return this;
  }

  /** A flat polygon (convex, or star-shaped about its first point) facing `out`. */
  flat(points, colour, out, uv = null) {
    const [a, b, c] = points;
    let nx = 0, ny = 0, nz = 0;
    for (let i = 1; i < points.length - 1; i++) {
      const p = points[i], q = points[i + 1];
      nx += (p[1] - a[1]) * (q[2] - a[2]) - (p[2] - a[2]) * (q[1] - a[1]);
      ny += (p[2] - a[2]) * (q[0] - a[0]) - (p[0] - a[0]) * (q[2] - a[2]);
      nz += (p[0] - a[0]) * (q[1] - a[1]) - (p[1] - a[1]) * (q[0] - a[0]);
    }
    const l = Math.hypot(nx, ny, nz);
    if (!(l > 1e-12) || !b || !c) return this;
    const s = nx * out[0] + ny * out[1] + nz * out[2] < 0 ? -1 : 1;
    const first = this.p.length / 3;
    points.forEach((p, i) => { const t = uv ? uv[i] : [p[2], p[1]]; this.vertex(p[0], p[1], p[2], (s * nx) / l, (s * ny) / l, (s * nz) / l, colour, t[0], t[1]); });
    for (let i = 1; i < points.length - 1; i++) if (s > 0) this.i.push(first, first + i, first + i + 1); else this.i.push(first, first + i + 1, first + i);
    return this;
  }

  /** A box, turned by rx, then ry, then rz about its centre. */
  box(w, h, d, x, y, z, colour, rx = 0, ry = 0, rz = 0) {
    const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), e = Math.sin(ry), f = Math.cos(rz), g = Math.sin(rz);
    const turn = (px, py, pz) => [
      c * f * px - c * g * py + e * pz,
      (a * g + b * f * e) * px + (a * f - b * g * e) * py - b * c * pz,
      (b * g - a * f * e) * px + (b * f + a * g * e) * py + a * c * pz,
    ];
    for (const [nx, ny, nz, ux, uy, uz, vx, vy, vz] of FACES) {
      const pts = CORNERS.map(([p, q]) => {
        const r = turn(((nx + ux * p + vx * q) * w) / 2, ((ny + uy * p + vy * q) * h) / 2, ((nz + uz * p + vz * q) * d) / 2);
        return [x + r[0], y + r[1], z + r[2]];
      });
      this.flat(pts, colour, turn(nx, ny, nz));
    }
    return this;
  }

  /**
   * A surface of revolution round an axis through `at` along `dir` ('x', 'y' or 'z'): profile rows [along, radius].
   * A null row starts a new smooth run, so a hard edge stays hard. inside: seen from the axis (ducts).
   */
  lathe(at, dir, profile, seg, colour, { inside = false, squash = null, uv = true, from = 0, sweep = TAU, wear = null } = {}) {
    const runs = [[]];
    for (const row of profile) if (row) runs[runs.length - 1].push(row); else runs.push([]);
    const place = (a, r, t) => {
      const c = Math.cos(t) * r, s = Math.sin(t) * r * (squash ?? 1);
      return dir === 'z' ? [at[0] + c, at[1] + s, at[2] + a] : dir === 'x' ? [at[0] + a, at[1] + s, at[2] + c] : [at[0] + c, at[1] + a, at[2] + s];
    };
    const whole = sweep >= TAU - 1e-6;
    for (const run of runs) {
      if (run.length < 2) continue;
      const mean = run.reduce((m, r) => Math.max(m, r[1]), 0);
      // whole turns repeat their first column, so surface coordinates run on without a jump
      const cols = seg + 1;
      const first = this.p.length / 3;
      this.grid(run.length, cols, (i, j) => {
        const t = from + (sweep * j) / seg, q = place(run[i][0], run[i][1], t);
        if (uv) q.push(run[i][0], (j / seg) * sweep * mean);
        return q;
      }, colour, { out: 'away', wear: wear ? (i) => wear(run[i][0]) : null });
      if (whole) for (let i = 0; i < run.length; i++) { // weld the seam's normals
        const a = (first + i * cols) * 3, b = a + seg * 3;
        for (let k = 0; k < 3; k++) { const v = (this.n[a + k] + this.n[b + k]) / 2; this.n[a + k] = this.n[b + k] = v; }
      }
      // 'away' compares with the row's centre; a disc (all rows at one station) or a duct needs its own sign
      const flatRun = run.every((r) => Math.abs(r[0] - run[0][0]) < 1e-6);
      const wantIn = inside;
      if (flatRun || wantIn) this.#face(first, dir, flatRun ? (inside ? 1 : -1) : 0, at, wantIn && !flatRun);
    }
    return this;
  }
  /** Turn the vertices and triangles added since `first` toward +-dir (discs) or toward the axis (ducts). */
  #face(first, dir, sign, at, inward) {
    const axis = dir === 'x' ? 0 : dir === 'y' ? 1 : 2;
    let score = 0;
    for (let v = first; v < this.p.length / 3; v++) {
      if (inward) for (let k = 0; k < 3; k++) { if (k !== axis) score -= this.n[v * 3 + k] * (this.p[v * 3 + k] - at[k]); }
      else score += this.n[v * 3 + axis] * sign;
    }
    if (score >= 0) return;
    for (let v = first * 3; v < this.n.length; v++) this.n[v] = -this.n[v];
    for (let t = this.i.length - 3; t >= 0 && this.i[t] >= first; t -= 3) { const s = this.i[t + 1]; this.i[t + 1] = this.i[t + 2]; this.i[t + 2] = s; }
  }

  /** A round (or, with `flat`, streamlined) rod from a to b. */
  rod(a, b, ra, rb, colour, seg = this.pick(10, 6, 4), { caps = false, flat = 1 } = {}) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (len < 1e-6) return this;
    const D = [(b[0] - a[0]) / len, (b[1] - a[1]) / len, (b[2] - a[2]) / len];
    // frame: W runs aft as far as it can, so a flattened strut keeps its long side in the airflow
    const k = Math.abs(D[2]) > 0.99 ? 1 : 2, W = D.map((v, i) => (i === k ? 1 : 0) - v * D[k]), l = Math.hypot(...W);
    for (let i = 0; i < 3; i++) W[i] /= l;
    const V = [D[1] * W[2] - D[2] * W[1], D[2] * W[0] - D[0] * W[2], D[0] * W[1] - D[1] * W[0]];
    this.grid(2, seg + 1, (i, j) => {
      const t = (TAU * j) / seg, r = i ? rb : ra, o = i ? b : a, c = Math.cos(t) * r, s = Math.sin(t) * r * flat;
      return [o[0] + W[0] * c + V[0] * s, o[1] + W[1] * c + V[1] * s, o[2] + W[2] * c + V[2] * s, i * len, (t / TAU) * 4 * r];
    }, colour);
    if (caps) for (const [o, r, k] of [[a, ra, -1], [b, rb, 1]]) {
      if (r > 1e-4) this.flat(Array.from({ length: seg }, (_, j) => { const t = (TAU * j) / seg, c = Math.cos(t) * r, s = Math.sin(t) * r * flat; return [o[0] + W[0] * c + V[0] * s, o[1] + W[1] * c + V[1] * s, o[2] + W[2] * c + V[2] * s]; }), colour, D.map((q) => q * k));
    }
    return this;
  }

  /** An ellipsoid (fairings, domes, lenses). */
  blob(x, y, z, rx, ry, rz, colour, seg = this.pick(14, 9, 6), rings = Math.max(3, seg >> 1)) {
    return this.grid(rings + 1, seg + 1, (i, j) => {
      const a = (Math.PI * i) / rings, t = (TAU * j) / seg, s = Math.sin(a);
      return [x + rx * s * Math.cos(t), y + ry * s * Math.sin(t), z - rz * Math.cos(a)];
    }, colour, { out: 'away' });
  }

  /**
   * One wheel on an axle along x: a tyre with a rounded shoulder and flat tread, a dished rim, brake disc and hub. The
   * wheel turns as part `spin` about its axle. side: which way the outer face looks.
   */
  wheel(x, y, z, r, w, side, spin, colours) {
    const seg = this.pick(26, 14, 8), R = r, h = w / 2, rim = r * 0.56, { rubber, alloy, dark } = colours;
    if (spin) this.hinge(spin, [x, y, z], [x + 1, y, z]);
    const tyre = this.pick(
      [[-h * 0.78, rim], [-h * 0.98, r * 0.7], [-h, r * 0.82], [-h * 0.86, r * 0.945], [-h * 0.6, R * 0.995], [0, R], [h * 0.6, R * 0.995], [h * 0.86, r * 0.945], [h, r * 0.82], [h * 0.98, r * 0.7], [h * 0.78, rim]],
      [[-h * 0.8, rim], [-h, r * 0.8], [-h * 0.62, R], [h * 0.62, R], [h, r * 0.8], [h * 0.8, rim]],
      [[-h, rim * 0.4], [-h, r * 0.86], [-h * 0.5, R], [h * 0.5, R], [h, r * 0.86], [h, rim * 0.4]]);
    this.with({ part: spin ?? this.part, finish: FINISH.RUBBER, panel: PANEL.TREAD, wear: 0 }, () => {
      this.lathe([x, y, z], 'x', tyre, seg, rubber);
    });
    if (this.level === 0) return this;
    this.with({ part: spin ?? this.part, finish: FINISH.METAL, panel: 0, wear: 0.4 }, () => {
      for (const s of this.level === 2 ? [side, -side] : [side]) {
        const dish = [[s * h * 0.8, rim], [s * h * 0.86, rim * 0.93], [s * h * 0.42, rim * 0.78], [s * h * 0.36, rim * 0.42], [s * h * 0.74, rim * 0.34], [s * h * 0.8, rim * 0.02]];
        this.lathe([x, y, z], 'x', this.level === 2 ? dish : [dish[0], dish[2], dish[5]], this.pick(20, 10, 6), alloy);
      }
      if (this.level === 2) for (let i = 0; i < 6; i++) { // rim bolts
        const t = (i * TAU) / 6, c = rim * 0.6;
        this.box(h * 0.12, r * 0.05, r * 0.05, x + side * h * 0.44, y + c * Math.sin(t), z + c * Math.cos(t), dark, t);
      }
    });
    return this;
  }

  /**
   * Both sides of a fuselage. shape(z, out) -> [half width, height of the widest line, drop below it, rise above it,
   * squareness below, squareness above]. zs and ts are the grid lines along the body and round it (t from -1 at the keel
   * to 1 at the crown), always including the paint's edges. paint(z, t, side) -> colour or [colour, finish, wear].
   * holes: window openings as convex polygons in (z, t).
   */
  hull(shape, zs, ts, paint, { holes = [], inside = 0, sides = [-1, 1], scale = 1, uvScale = null } = {}) {
    const row = [], eps = 1e-3;
    const point = (z, a) => { // a: angle round the section, -pi/2 keel .. pi/2 crown
      const r = shape(z, row), t = Math.sin(a), e = t < 0 ? r[4] : r[5];
      const w = r[0] * scale - inside, h = (t < 0 ? r[2] : r[3]) - inside;
      return [Math.max(0, w) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t), e))), r[1] + t * Math.max(0, h), z];
    };
    const nz = zs.length, nt = ts.length, A = ts.map((t) => Math.asin(clamp(t, -1, 1)));
    const P = new Array(nz * nt), N = new Array(nz * nt), round = [];
    for (let i = 0; i < nz; i++) {
      const z = zs[i], r = shape(z, row);
      round[i] = ((r[0] + (r[2] + r[3]) / 2) / 2) * 1.57;
      for (let j = 0; j < nt; j++) {
        const a = A[j], p = point(z, a);
        const z0 = Math.max(zs[0], z - eps), z1 = Math.min(zs[nz - 1], z + eps), q0 = point(z0, a), q1 = point(z1, a);
        const da = 0.02, lo = Math.max(-Math.PI / 2, a - da), hi = Math.min(Math.PI / 2, a + da), s0 = point(z, lo), s1 = point(z, hi);
        // the centreline mirrors: its normal has no sideways part
        const ax = q1[0] - q0[0], ay = q1[1] - q0[1], az = z1 - z0;
        const bx = s1[0] - s0[0], by = s1[1] - s0[1];
        let x = by * az, y = -bx * az, w = bx * ay - by * ax;
        if (Math.abs(ts[j]) > 0.9999) { x = 0; y = Math.sign(ts[j]) * Math.abs(az); w = -Math.sign(ts[j]) * ay; }
        const l = Math.hypot(x, y, w) || 1;
        P[i * nt + j] = p; N[i * nt + j] = [x / l, y / l, w / l];
      }
    }
    const K = uvScale ?? Math.max(...round), face = inside > 0 ? -1 : 1;
    const boxes = holes.map((h) => [Math.min(...h.map((p) => p[0])), Math.max(...h.map((p) => p[0])), Math.min(...h.map((p) => p[1])), Math.max(...h.map((p) => p[1]))]);
    for (const s of sides) {
      const shared = new Map();
      for (let i = 0; i < nz - 1; i++) for (let j = 0; j < nt - 1; j++) {
        const z0 = zs[i], z1 = zs[i + 1], t0 = ts[j], t1 = ts[j + 1];
        const mark = paint((z0 + z1) / 2, (t0 + t1) / 2, s);
        if (!mark) continue;
        const [colour, finish = this.finish, wear = this.wear, panel = this.panel] = typeof mark[0] === 'number' ? [mark] : mark;
        const was = [this.finish, this.panel]; this.finish = finish; this.panel = panel;
        const id = colour.join() + finish + ':' + panel;
        const corner = (a, b) => {
          const key = (a * nt + b) + '/' + id;
          let v = shared.get(key);
          if (v === undefined) {
            const p = P[a * nt + b], n = N[a * nt + b];
            v = this.vertex(s * p[0], p[1], p[2], s * n[0] * face, n[1] * face, n[2] * face, colour, zs[a], A[b] * K * 0.64, wear);
            shared.set(key, v);
          }
          return v;
        };
        let pieces = null;
        for (let h = 0; h < holes.length; h++) {
          const b = boxes[h];
          if (b[0] >= z1 || b[1] <= z0 || b[2] >= t1 || b[3] <= t0) continue;
          const next = [];
          let cut = false;
          for (const piece of pieces ?? [[[z0, t0], [z1, t0], [z1, t1], [z0, t1]]]) {
            const left = subtract(piece, holes[h]);
            if (left === null) next.push(piece); else { next.push(...left); cut = true; }
          }
          if (cut || pieces) pieces = next;
        }
        if (!pieces) {
          const a = corner(i, j), b = corner(i + 1, j), c = corner(i + 1, j + 1), d = corner(i, j + 1);
          if (s * face > 0) this.i.push(a, c, b, a, d, c); else this.i.push(a, b, c, a, c, d);
        } else {
          // clipped cells stay on their own flat facet, so they meet their whole neighbours without a crack
          const c00 = i * nt + j, c10 = c00 + nt, c01 = c00 + 1, c11 = c10 + 1;
          for (const piece of pieces) {
            const first = this.p.length / 3;
            for (const [z, t] of piece) {
              const u = (z - z0) / (z1 - z0), v = (t - t0) / (t1 - t0);
              const mix = (Q, k) => lerp(lerp(Q[c00][k], Q[c10][k], u), lerp(Q[c01][k], Q[c11][k], u), v);
              const nx = mix(N, 0), ny = mix(N, 1), nw = mix(N, 2), l = Math.hypot(nx, ny, nw) || 1;
              this.vertex(s * mix(P, 0), mix(P, 1), mix(P, 2), (s * nx * face) / l, (ny * face) / l, (nw * face) / l, colour, z, Math.asin(clamp(t, -1, 1)) * K * 0.64, wear);
            }
            const ccw = area2(piece) > 0;
            for (let q = 1; q < piece.length - 1; q++) if ((s * face > 0) === ccw) this.i.push(first, first + q + 1, first + q); else this.i.push(first, first + q, first + q + 1);
          }
        }
        [this.finish, this.panel] = was;
      }
    }
    return this;
  }

  /**
   * A wing, tailplane or fin from airfoil sections, root first: { at: [x, y, z] of the leading edge, chord, thick (of the
   * chord), camber }. up is the direction the airfoil's upper side faces. moving: control surfaces
   * { part, from, to (0..1 along the sections), hinge (chord fraction, a number or one per section), colour }.
   * bands: paint along the chord as [[fraction (or one per section), colour], ...]; round: tip rounding in metres.
   */
  wing(sections, up, colour, { moving = [], bands = null, round = 0, lower = null, gap = 0.012, cove = DARK, edge = null, stripe = null } = {}) {
    const n = this.pick(9, 6, 3), axis = [0, 0, 0];
    const root = sections[0], tip = sections[sections.length - 1];
    for (let k = 0; k < 3; k++) axis[k] = tip.at[k] - root.at[k];
    // lengths along the span, ignoring sweep
    const flatLen = (a, b) => Math.hypot(b.at[0] - a.at[0], b.at[1] - a.at[1]);
    const along = [0];
    for (let i = 1; i < sections.length; i++) along.push(along[i - 1] + Math.max(1e-6, flatLen(sections[i - 1], sections[i])));
    const total = along[along.length - 1];
    const outward = (() => { const l = Math.hypot(axis[0], axis[1]) || 1; return [axis[0] / l, axis[1] / l, 0]; })();
    const pickAt = (v, i, t) => (Array.isArray(v) ? lerp(v[i - 1], v[i], t) : v);
    const cut = (f) => { // section at span fraction f
      const d = clamp(f, 0, 1) * total;
      let i = 1;
      while (i < along.length - 1 && along[i] < d) i++;
      const t = (d - along[i - 1]) / (along[i] - along[i - 1]), a = sections[i - 1], b = sections[i];
      return { at: a.at.map((v, k) => lerp(v, b.at[k], t)), chord: lerp(a.chord, b.chord, t), thick: lerp(a.thick, b.thick, t), camber: lerp(a.camber ?? 0.02, b.camber ?? 0.02, t), i, t, span: d };
    };
    const place = (q, x, y) => [q.at[0] + up[0] * y * q.chord, q.at[1] + up[1] * y * q.chord, q.at[2] + x * q.chord + (up[2] ?? 0) * y * q.chord];
    const stations = sections.map((_, i) => along[i] / total);
    const list = this.level === 0 ? [] : moving;
    for (const m of list) stations.push(m.from, m.to);
    if (stripe) stations.push(stripe.from, stripe.to); // a band painted across the chord, between two span fractions
    const cuts = [...new Set(stations.map((v) => +v.toFixed(5)))].sort((a, b) => a - b);
    // chord fractions of one surface from x0 to x1, closer together round the leading edge
    const steps = (x0, x1, count) => Array.from({ length: count + 1 }, (_, i) => { const t = i / count; return lerp(x0, x1, x0 < 0.02 ? 1 - Math.cos((t * Math.PI) / 2) : t); });
    const shell = (a, b, x0, x1, part = this.part, colourAt = colour, extra = null) => {
      // both surfaces between chord fractions x0 and x1 (each may differ at a and b), as one smooth strip round the nose
      const paintBands = bands && part === this.part ? bands : null;
      const strips = [];
      const edges = [[x0(a), x0(b), null]];
      if (paintBands) for (const [f, c] of paintBands) edges.push([Math.min(pickAt(f, a.i, a.t), x1(a)), Math.min(pickAt(f, b.i, b.t), x1(b)), c]);
      edges.push([x1(a), x1(b), colourAt]);
      let from = edges[0], tint = null;
      for (let e = 1; e < edges.length; e++) {
        tint = edges[e][2];
        if (edges[e][0] - from[0] > 1e-4 || edges[e][1] - from[1] > 1e-4) strips.push([from, edges[e], tint]);
        from = edges[e];
      }
      const nose = strips.length && strips[0][0][0] < 0.002;
      this.with({ part }, () => strips.forEach(([p, q, c], s) => {
        const count = Math.max(1, Math.round(n * (s === 0 && nose ? 1 : Math.max(0.34, q[0] - p[0]))));
        const xa = steps(p[0], q[0], count), xb = steps(p[1], q[1], count);
        const under = lower ?? c;
        const run = (side, tone) => this.grid(2, count + 1, (r, j) => {
          const sec = r ? b : a, x = (r ? xb : xa)[j], pt = place(sec, x, foilAt(x, side, sec.thick, sec.camber));
          pt.push(sec.at[2] + x * sec.chord, sec.span);
          return pt;
        }, tone, { out: up.map((v) => v * side), wear: (r, j) => (edge && (r ? xb : xa)[j] < 0.05 ? edge : this.wear) });
        if (s === 0 && nose) {
          // one patch round the leading edge keeps the highlight unbroken there
          const m = count * 2 + 1;
          this.grid(2, m, (r, j) => {
            const k = j - count, x = (r ? xb : xa)[Math.abs(k)], sec = r ? b : a, side = k < 0 ? -1 : 1;
            const pt = place(sec, x, foilAt(x, side, sec.thick, sec.camber));
            pt.push(sec.at[2] + side * x * sec.chord, sec.span);
            return pt;
          }, lower ? (r, j) => (j < count ? under : c) : c, { out: up, from: count, wear: (r, j) => (edge && (r ? xb : xa)[Math.abs(j - count)] < 0.05 ? edge : this.wear) });
        } else { run(1, c); run(-1, under); }
      }));
      if (extra) extra();
    };
    const rim = (sec, x0, x1, out, tone, part = this.part) => { // the closed end of a piece, between two chord fractions
      const xs = steps(x0, x1, Math.max(2, n - 2));
      const pts = [...xs.map((x) => place(sec, x, foilAt(x, 1, sec.thick, sec.camber))), ...xs.slice(1, -1).reverse().map((x) => place(sec, x, foilAt(x, -1, sec.thick, sec.camber)))];
      this.with({ part, panel: 0 }, () => this.flat(pts, tone, out));
    };
    for (let k = 1; k < cuts.length; k++) {
      if (cuts[k] - cuts[k - 1] < 1e-4) continue;
      const mid = (cuts[k] + cuts[k - 1]) / 2, m = list.find((v) => mid > v.from && mid < v.to);
      const a = cut(cuts[k - 1] + 1e-6), b = cut(cuts[k] - 1e-6);
      if (!m) { shell(a, b, () => 0, () => 1, this.part, stripe && mid > stripe.from && mid < stripe.to ? stripe.colour : colour); continue; }
      const h = (s) => pickAt(m.hinge, s.i, s.t);
      shell(a, b, () => 0, h);
      // the cove ahead of the hinge
      this.with({ panel: 0, finish: FINISH.MATTE }, () => this.flat([[a, 1], [b, 1], [b, -1], [a, -1]].map(([s, side]) => place(s, h(s), foilAt(h(s), side, s.thick, s.camber))), cove, [0, 0, 1]));
    }
    for (const m of list) {
      const a = cut(m.from), b = cut(m.to), h = (s) => pickAt(m.hinge, s.i, s.t);
      const inA = cut(m.from + gap / total), inB = cut(m.to - gap / total);
      const g = (s) => h(s) + gap / s.chord;
      const mid = (s) => { const x = h(s); return (foilAt(x, 1, s.thick, s.camber) + foilAt(x, -1, s.thick, s.camber)) / 2; };
      if (m.part) this.hinge(m.part, place(a, h(a), mid(a)), place(b, h(b), mid(b)));
      const tone = m.colour ?? colour;
      // a dark web across the hinge gap, so daylight does not show through it
      this.with({ panel: 0, finish: FINISH.MATTE }, () => { for (const side of [1, -1]) this.flat([[inA, 0], [inB, 0], [inB, 3 * gap], [inA, 3 * gap]].map(([q, x]) => place(q, h(q) + x / q.chord, mid(q))), cove, up.map((v) => v * side)); });
      shell(inA, inB, g, () => 1, m.part, tone);
      this.with({ part: m.part }, () => { // the control surface's round nose
        const half = (s) => (foilAt(g(s), 1, s.thick, s.camber) - foilAt(g(s), -1, s.thick, s.camber)) / 2;
        const c = (s) => (foilAt(g(s), 1, s.thick, s.camber) + foilAt(g(s), -1, s.thick, s.camber)) / 2;
        this.grid(2, 5, (r, j) => { const s = r ? inB : inA, t = -Math.PI / 2 + (Math.PI * j) / 4; return place(s, g(s) - Math.cos(t) * half(s) * 0.5, c(s) + Math.sin(t) * half(s)); }, tone, { out: [0, 0, -1] });
      });
      if (this.level === 2) {
        rim(inA, g(inA), 1, outward.map((v) => -v), tone, m.part); rim(inB, g(inB), 1, outward, tone, m.part);
        if (m.from > 1e-3) rim(a, h(a), 1, outward, cove);
        if (m.to < 1 - 1e-3) rim(b, h(b), 1, outward.map((v) => -v), cove);
      }
    }
    if (round > 0 && this.level > 0) { // the tip closes over a quarter round
      const last = cut(1), rows = this.pick(5, 3, 2), m = n * 2 + 1, xs = steps(0, 1, n);
      const tone = bands ? bands[0][1] : colour;
      this.grid(rows, m, (r, j) => {
        const a = (r / (rows - 1)) * Math.PI * 0.5, k = j - n, side = k < 0 ? -1 : 1, x = xs[Math.abs(k)], f = Math.cos(a), g = Math.sin(a) * round;
        const y = foilAt(x, side, last.thick, last.camber) * Math.max(0.02, f), pt = place(last, x, y);
        const pull = (1 - f) * round * 0.8 * (1 - 2 * x); // the plan form rounds with it
        return [pt[0] + outward[0] * g, pt[1] + outward[1] * g, pt[2] + pull, pt[2], last.span + g];
      }, tone, { out: outward });
    } else rim(cut(1), 0, 1, outward, bands ? bands[0][1] : colour);
    return this;
  }

  /**
   * A body lofted from superellipse sections round a line of its own: rows [z, half width, half height, dx, dy, squareness]
   * about `at`. inside: seen from within (an intake).
   */
  tube(at, rows, seg, colour, { inside = false, from = 0, sweep = TAU, uv = 1 } = {}) {
    const f = smoothTable(rows.map((r) => [r[0], r[1], r[2], r[3] ?? 0, r[4] ?? 0, r[5] ?? 2]));
    const n = this.pick(3, 2, 1), zs = [];
    for (let i = 1; i < rows.length; i++) for (let k = 0; k < n; k++) zs.push(lerp(rows[i - 1][0], rows[i][0], k / n));
    zs.push(rows[rows.length - 1][0]);
    const big = Math.max(...rows.map((r) => (r[1] + r[2]) / 2)), first = this.p.length / 3, cols = seg + 1, row = [];
    this.grid(zs.length, cols, (i, j) => {
      const [rx, ry, dx, dy, e] = f(zs[i], row), t = from + (sweep * j) / seg, c = Math.cos(t), s = Math.sin(t), k = 2 / e;
      return [at[0] + dx + rx * Math.sign(c) * Math.abs(c) ** k, at[1] + dy + ry * Math.sign(s) * Math.abs(s) ** k, at[2] + zs[i], at[2] + zs[i], ((j * sweep) / seg) * big * uv];
    }, colour, { out: inside ? 'in' : 'away' });
    if (sweep >= TAU - 1e-6) for (let i = 0; i < zs.length; i++) {
      const a = (first + i * cols) * 3, b = a + seg * 3;
      for (let k = 0; k < 3; k++) { const v = (this.n[a + k] + this.n[b + k]) / 2; this.n[a + k] = this.n[b + k] = v; }
    }
    return this;
  }

  /** An upholstered pad: a box with soft corners, half sizes hw, hh, hd, tipped back by rx. */
  pad(x, y, z, hw, hh, hd, colour, { e = 4.5, rx = 0, seg = this.pick(14, 8, 4), rings = this.pick(7, 5, 3) } = {}) {
    const k = 2 / e, c0 = Math.cos(rx), s0 = Math.sin(rx), pw = (v) => Math.sign(v) * Math.abs(v) ** k;
    return this.grid(rings + 1, seg + 1, (i, j) => {
      const a = (Math.PI * i) / rings, t = (TAU * (j + 0.5)) / seg, s = pw(Math.sin(a));
      const px = hw * s * pw(Math.cos(t)), pz = hd * s * pw(Math.sin(t)), py = -hh * pw(Math.cos(a));
      return [x + px, y + py * c0 - pz * s0, z + py * s0 + pz * c0, px, pz];
    }, colour, { out: 'away' });
  }

  /**
   * A painted line on a surface: at(z, t, lift) places it, path is [[z, t], ...], width in metres; tall is the height
   * that one unit of t covers there.
   */
  trace(at, path, width, colour, out, { lift = 0.002, tall = 0.8, closed = false } = {}) {
    const n = path.length, get = (i) => (closed ? path[(i + n) % n] : path[clamp(i, 0, n - 1)]);
    const dir = (a, b) => { const x = b[0] - a[0], y = (b[1] - a[1]) * tall, l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    return this.grid(closed ? n + 1 : n, 2, (i, j) => {
      const p = get(i), before = closed || i > 0 ? dir(get(i - 1), p) : dir(p, get(i + 1)), after = closed || i < n - 1 ? dir(p, get(i + 1)) : before;
      let nx = -(before[1] + after[1]), ny = before[0] + after[0];
      const l = Math.hypot(nx, ny) || 1, mitre = 1 / Math.max(0.5, Math.hypot(before[0] + after[0], before[1] + after[1]) / 2);
      nx /= l; ny /= l;
      const k = (j ? 0.5 : -0.5) * width * mitre;
      return [...at(p[0] + nx * k, p[1] + (ny * k) / tall, lift), p[0], p[1]];
    }, colour, { out });
  }

  /** A strip between two closed loops of points, facing `out`. */
  strip(a, b, colour, out) {
    const n = a.length;
    return this.grid(2, n + 1, (i, j) => (i ? b : a)[j % n], colour, { out });
  }

  /** Propeller blades turning as `part` about the z axis through `at`. */
  blades(at, part, r, count, tone, tip, { chord = 0.16, pitch = 1.35, hub = 0.13 } = {}) {
    this.hinge(part, at, [at[0], at[1], at[2] + 1]);
    const rows = this.pick([0.1, 0.2, 0.38, 0.6, 0.8, 0.915, 0.925, 0.975, 1], [0.1, 0.4, 0.75, 0.915, 0.925, 1], [0.1, 0.55, 1]);
    const around = this.pick(9, 6, 4);
    this.with({ part, finish: FINISH.PAINT, panel: 0, wear: 0.05 }, () => {
      for (let b = 0; b < count; b++) {
        const turn = (b * TAU) / count, cb = Math.cos(turn), sb = Math.sin(turn);
        this.grid(rows.length, around + 1, (i, j) => {
          const f = rows[i], c = chord * r * (0.52 + 1.55 * f - 1.35 * f * f) * (f > 0.99 ? 0.55 : 1) * 1.1;
          const thick = c * lerp(0.42, 0.075, Math.min(1, f * 1.6)), beta = Math.atan2(pitch * r * 0.7, TAU * Math.max(0.12, f) * r) + 0.03;
          const t = (TAU * j) / around, x = Math.cos(t) * c * 0.5, y = Math.sin(t) * thick * 0.5;
          const u = x * Math.cos(beta) - y * Math.sin(beta), w = x * Math.sin(beta) + y * Math.cos(beta), up = f * r;
          return [at[0] + u * cb - up * sb, at[1] + u * sb + up * cb, at[2] + w, u, up];
        }, (i) => (rows[i] > 0.92 ? tip : tone), { out: 'away' });
      }
      if (hub && this.level) this.lathe(at, 'z', [[-0.09 * r, hub * r * 0.8], [0.07 * r, hub * r]], this.pick(16, 8, 6), tone);
    });
    return this;
  }
  /** The ring a turning propeller shows as (see-through mesh). */
  disc(at, r, tone, bright = 0) {
    const seg = this.pick(48, 32, 20);
    return this.with({ finish: 1, part: 0, wear: bright }, () => this.grid(2, seg + 1, (i, j) => {
      const t = (TAU * j) / seg, k = i ? 1 : 0.1;
      return [at[0] - Math.sin(t) * r * k, at[1] + Math.cos(t) * r * k, at[2], k, j / seg];
    }, tone, { out: [0, 0, -1] }));
  }
  /** A lamp (see-through mesh): channel, size in metres, the way it looks (yaw, 0 ahead, + right) and its half angle. */
  lamp(at, colour, channel, size, yaw = 0, half = Math.PI, part = 0) {
    const first = this.p.length / 3, was = [this.finish, this.part];
    this.finish = 2; this.part = part;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.vertex(at[0], at[1], at[2], x, y, 0, colour, yaw, half >= Math.PI ? -1 : Math.cos(half), channel / 255, size / 4);
    [this.finish, this.part] = was;
    this.i.push(first, first + 1, first + 2, first, first + 2, first + 3);
    return this;
  }

  /** Build one side and its mirror image; map renumbers the parts of the copy. */
  both(draw, map = PAIR) {
    const [v, i] = this.mark;
    draw();
    return this.mirror(v, i, map);
  }

  /** Mirror everything added since vertex `v0` / index `i0` to the other side (x -> -x); map renumbers its parts. */
  mirror(v0, i0, map = null) {
    const n = this.p.length / 3, m = this.i.length, first = n;
    for (let v = v0; v < n; v++) {
      this.p.push(-this.p[v * 3], this.p[v * 3 + 1], this.p[v * 3 + 2]);
      this.n.push(-this.n[v * 3], this.n[v * 3 + 1], this.n[v * 3 + 2]);
      for (let k = 0; k < 4; k++) this.c.push(this.c[v * 4 + k]);
      const part = this.k[v * 4 + 1];
      this.k.push(this.k[v * 4], map?.[part] ?? part, this.k[v * 4 + 2], this.k[v * 4 + 3]);
      this.u.push(this.u[v * 2], this.u[v * 2 + 1]);
    }
    for (let t = i0; t < m; t += 3) this.i.push(this.i[t] - v0 + first, this.i[t + 2] - v0 + first, this.i[t + 1] - v0 + first);
    if (map) for (const [from, to] of Object.entries(map)) {
      const h = this.hinges[from];
      if (h) this.hinges[to] = { at: [-h.at[0], h.at[1], h.at[2]], axis: [h.axis[0], -h.axis[1], -h.axis[2]] };
    }
    return this;
  }
  get mark() { return [this.p.length / 3, this.i.length]; }

  /** The finished mesh as plain typed arrays, with its bounds: what airshow-fleet.js makes a geometry of. */
  pack() {
    // the legs and wheels stand last in the index, so that they can be left out while they are folded away
    const leg = (t) => this.k[this.i[t] * 4 + 1] >= PART.LEG_L && this.k[this.i[t] * 4 + 1] <= PART.AXLE_R4, order = [];
    for (const last of [false, true]) {
      if (last) order.gear = order.length;
      for (let t = 0; t < this.i.length; t += 3) if (leg(t) === last) order.push(this.i[t], this.i[t + 1], this.i[t + 2]);
    }
    const n = this.p.length / 3, normal = new Int16Array(n * 4), min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) {
      normal[v * 4 + k] = Math.round(32767 * clamp(this.n[v * 3 + k], -1, 1));
      min[k] = Math.min(min[k], this.p[v * 3 + k]); max[k] = Math.max(max[k], this.p[v * 3 + k]);
    }
    return {
      position: new Float32Array(this.p), normal, aPaint: new Uint8Array(this.c), aSkin: new Uint8Array(this.k), uv: new Float32Array(this.u),
      index: n > 65535 ? new Uint32Array(order) : new Uint16Array(order), gear: order.gear, min, max,
    };
  }
}

/** The left-hand partner of each right-hand part (aircraft-skin.js PART). */
const PAIR = Object.freeze({ 2: 1, 5: 4, 7: 6, 9: 8, 12: 11, 14: 13, 17: 16, 19: 18, 21: 20, 29: 28, 30: 3 });
/** What a surface is made of; aircraft-skin.js shades each one. */
export const FINISH = Object.freeze({
  PAINT: 0, METAL: 1, RUBBER: 2, MATTE: 3, STEALTH: 4, PORTS: 5, HATCH: 6, GLASS: 7, ART: 8, DIGITS: 9, HORIZON: 10, CARD: 11, TAPE: 12, FAN: 13,
});
/** How a skin is put together: the shader draws the matching seams and fasteners. */
export const PANEL = Object.freeze({ NONE: 0, LIGHT: 1, TRANSPORT: 2, FIGHTER: 3, STEALTH: 4, COWL: 5, HOT: 6, TREAD: 7 });
export const DARK = Object.freeze([0.012, 0.013, 0.014]);

const FACES = [
  [1, 0, 0, 0, 0, -1, 0, 1, 0], [-1, 0, 0, 0, 0, 1, 0, 1, 0], [0, 1, 0, 1, 0, 0, 0, 0, -1],
  [0, -1, 0, 1, 0, 0, 0, 0, 1], [0, 0, 1, 1, 0, 0, 0, 1, 0], [0, 0, -1, -1, 0, 0, 0, 1, 0],
];
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

/** Moving parts by number. */
export const PART = Object.freeze({
  BODY: 0, AIL_L: 1, AIL_R: 2, ELEV_L: 3, RUD_L: 4, RUD_R: 5, FLAP_L: 6, FLAP_R: 7, LEG_L: 8, LEG_R: 9, LEG_N: 10, LEG_L2: 11, LEG_R2: 12,
  AXLE_L: 13, AXLE_R: 14, AXLE_N: 15, AXLE_L2: 16, AXLE_R2: 17, AXLE_L3: 18, AXLE_R3: 19, AXLE_L4: 20, AXLE_R4: 21,
  PROP1: 22, PROP2: 23, PROP3: 24, PROP4: 25, YOKE_L: 26, YOKE_R: 27, FLAPO_L: 28, FLAPO_R: 29, ELEV_R: 30,
  /** The plain flight deck seen from outside; it makes room for the detailed one when the player sits there. */
  DECK: 31, LEVER: 32, NEEDLE: 33, // NEEDLE and the 11 after it: instrument hands and cards
});
export const PARTS = 45;
/** Kinds of see-through surface. */
export const CLEAR = Object.freeze({ PANE: 0, DISC: 1, GLOW: 2, SHADE: 3, FLAME: 4, HUD: 5 });
/** Lamp channels. */
export const LAMP = Object.freeze({ NAV: 0, TAIL: 1, BEACON: 2, STROBE: 3, LANDING: 4, FORMATION: 5, NOZZLE: 6, CABIN: 7 });
/** Soft ground shadow: at most this many shapes per aircraft (aircraft-designs.js SHADOWS). */
export const SHAPES = 14;
