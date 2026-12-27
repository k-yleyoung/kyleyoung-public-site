// Shapes a motorcycle or a bicycle is made of: bent pipes, turned parts, lofted tanks and seats, moulded panels.
// Everything goes into a vehicles-view.js Mesher with its own smooth normals and a finish of vehicle-paint.js, so a
// whole bike is one draw call with the cars' own material. Runs once per model; nothing here is per frame.
import * as THREE from 'three';

const TAU = Math.PI * 2;
/** Materials: `f` a finish of vehicle-paint.js (0 plastic, 1 the owner's paint, 3 metal, 11 fixed gloss paint), `c` linear colour. */
export const MAT = Object.freeze({
  PAINT: { f: 1, c: [1, 1, 1] }, CHROME: { f: 3, c: [.6, .61, .63] }, ALLOY: { f: 3, c: [.36, .37, .385] }, STEEL: { f: 3, c: [.2, .205, .215] },
  GOLD: { f: 3, c: [.5, .34, .12] }, HEAT: { f: 3, c: [.36, .29, .22] }, GLOSS: { f: 11, c: [.012, .012, .013] }, ENAMEL: { f: 11, c: [.05, .052, .056] },
  WHITE: { f: 11, c: [.72, .73, .74] }, BLACK: { f: 0, c: [.022, .022, .024] }, GREY: { f: 0, c: [.075, .077, .08] }, RUBBER: { f: 0, c: [.013, .013, .014] },
  SEAT: { f: 0, c: [.02, .019, .0185] }, SPRING: { f: 11, c: [.42, .02, .02] }, AMBER: { f: 11, c: [.5, .15, .012] }, MIRROR: { f: 12, c: [.1, .11, .12] },
  HOLE: { f: 0, c: [.004, .004, .004] },
});
/** A lamp's code for car-lens.js: its style and half size in centimetres. */
export const lens = (style, w, h) => 2 + style + 8 * Math.round(w * 100) + 512 * Math.round(h * 100);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 0]; };
/** Catmull-Rom through rows of numbers at t in 0..rows-1. */
function through(rows, t) {
  const i = Math.min(rows.length - 2, Math.max(0, Math.floor(t))), u = t - i;
  const a = rows[Math.max(0, i - 1)], b = rows[i], c = rows[i + 1], d = rows[Math.min(rows.length - 1, i + 2)];
  return b.map((_, n) => .5 * (2 * b[n] + (c[n] - a[n]) * u + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * u * u + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * u * u * u));
}
/** Rows resampled to `n` steps along a smooth curve through them. */
export const spline = (rows, n) => Array.from({ length: n + 1 }, (_, i) => through(rows, i / n * (rows.length - 1)));

export class Kit {
  /** @param m a Mesher; `level` 2 the close body, 1 the middle one, 0 the plain far one, all from the same calls. */
  constructor(m, level) { this.m = m; this.level = level; this.near = level === 2; this.flip = 1; }

  /** Vertices from here on turn with a moving part ([id, y, z, extra] of vehicle-paint.js aDoor), or none. */
  part(tag = null) { this.m.tag = tag; return this; }
  /** Draw on the right and mirrored on the left; `fn` hears the side (1 right, -1 left). */
  both(fn) { for (const s of [1, -1]) { this.flip = s; fn(s); } this.flip = 1; return this; }
  /** Fewer sides in the distance. */
  seg(n) { return this.near ? n : Math.max(this.level ? 4 : 3, Math.round(n * (this.level ? .6 : .3))); }
  /** And fewer steps along a curve. */
  steps(n) { return this.near ? n : Math.max(1, Math.round(n * (this.level ? .55 : .25))); }

  face(mat, a, b, c, na = null, nb = na, nc = na, detail = null) {
    const { m, flip } = this, x = flip < 0 ? (p) => p && [-p[0], p[1], p[2]] : (p) => p;
    const from = m.p.length, want = na && [na[0] + nb[0] + nc[0], na[1] + nb[1] + nc[1], na[2] + nb[2] + nc[2]];
    if (flip < 0) { want && (want[0] *= -1); }
    m.tri(x(a), x(b), x(c), mat.c, want, x(na), x(nb), x(nc));
    if (m.p.length === from) return this;
    if (detail) {
      // The corners may have been swapped to face outward: match them by place.
      const at = (k) => { const q = m.p.length - 9 + 3 * k; for (const [p, d] of [[x(a), detail[0]], [x(b), detail[1]], [x(c), detail[2]]]) if (Math.abs(p[0] - m.p[q]) + Math.abs(p[1] - m.p[q + 1]) + Math.abs(p[2] - m.p[q + 2]) < 1e-9) return d; return detail[0]; };
      m.detail(mat.f, at(0), at(1), at(2));
    } else if (mat.f > 1) m.detail(mat.f, mat.c, mat.c, mat.c);
    return this;
  }

  quad(mat, a, b, c, d, na, nb = na, nc = na, nd = na) { return this.face(mat, a, b, c, na, nb, nc).face(mat, a, c, d, na, nc, nd); }

  /** A smooth surface through a grid of points; `closed` joins each row's ends. `out` (point) gives outward for open sheets. */
  grid(mat, rows, closed = true, out = null) {
    const R = rows.length, C = rows[0].length, normals = rows.map((row, i) => {
      const mid = row.reduce((s, p) => add(s, p, 1 / C), [0, 0, 0]);
      return row.map((p, j) => {
        const du = sub(rows[Math.min(R - 1, i + 1)][j], rows[Math.max(0, i - 1)][j]);
        const dv = closed ? sub(row[(j + 1) % C], row[(j + C - 1) % C]) : sub(row[Math.min(C - 1, j + 1)], row[Math.max(0, j - 1)]);
        let n = unit(cross(du, dv));
        const away = out ? out(p) : sub(p, mid);
        if (!n[0] && !n[1] && !n[2]) n = unit(Math.hypot(...away) > 1e-9 ? away : i ? sub(p, rows[i - 1][0]) : sub(p, rows[1][0]));
        return dot(n, away) < 0 ? [-n[0], -n[1], -n[2]] : n;
      });
    });
    for (let i = 0; i + 1 < R; i++) for (let j = 0; j < (closed ? C : C - 1); j++) {
      const k = (j + 1) % C;
      this.quad(mat, rows[i][j], rows[i + 1][j], rows[i + 1][k], rows[i][k], normals[i][j], normals[i + 1][j], normals[i + 1][k], normals[i][k]);
    }
    return this;
  }

  /** Close a ring of points flat. */
  cap(mat, ring, n) {
    const mid = ring.reduce((s, p) => add(s, p, 1 / ring.length), [0, 0, 0]);
    for (let j = 0; j < ring.length; j++) this.face(mat, mid, ring[j], ring[(j + 1) % ring.length], n);
    return this;
  }

  /**
   * A pipe through `pts` with radius `r` (a number, or one per point); `sides` round, `steps` along a smooth curve
   * (0 keeps the corners). `flat` squashes it sideways to that share; `ends` closes them, 'open' shows a dark bore behind.
   */
  pipe(mat, pts, r, { sides = 8, steps = 0, flat = 1, ends = true } = {}) {
    const rows = pts.map((p, i) => [...p, Array.isArray(r) ? r[i] : r]);
    const path = steps ? spline(rows, this.steps(steps)) : rows, n = this.seg(sides), rings = [];
    let side = null;
    path.forEach((p, i) => {
      const along = unit(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]));
      // The first frame lies level; the next ones follow without twisting.
      side = side ? unit(add(side, along, -dot(side, along))) : unit(Math.abs(along[0]) > .9 ? cross(along, [0, 0, 1]) : add([1, 0, 0], along, -along[0]));
      const up = cross(along, side);
      rings.push(Array.from({ length: n }, (_, k) => { const a = (k + .5) / n * TAU, c = Math.cos(a) * p[3] * flat, s = Math.sin(a) * p[3]; return add(add(p, side, c), up, s); }));
    });
    this.grid(mat, rings);
    if (ends) {
      const last = path.length - 1;
      this.cap(mat, rings[0], unit(sub(path[0], path[1])));
      this.cap(ends === 'open' ? MAT.HOLE : mat, rings[last], unit(sub(path[last], path[last - 1])));
    }
    return this;
  }

  /** A turned part: `line` of [distance along the axis, radius]; an edge sharper than 40 degrees stays an edge. */
  turn(mat, at, axis, line, sides = 14) {
    const a = unit(axis), u = unit(Math.abs(a[1]) > .9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0])), v = cross(a, u), n = this.seg(sides);
    const slope = line.slice(1).map(([t, r], i) => { const dt = t - line[i][0], dr = r - line[i][1], l = Math.hypot(dt, dr) || 1; return [-dr / l, dt / l]; });
    const put = ([t, r], k) => { const q = k / n * TAU, c = Math.cos(q) * r, s = Math.sin(q) * r; return add(add(add(at, a, t), u, c), v, s); };
    const lie = ([x, y], k) => { const q = k / n * TAU; return unit(add(add([a[0] * x, a[1] * x, a[2] * x], u, Math.cos(q) * y), v, Math.sin(q) * y)); };
    const blend = (i, j) => !slope[j] || slope[i][0] * slope[j][0] + slope[i][1] * slope[j][1] < .76 ? slope[i] : [slope[i][0] + slope[j][0], slope[i][1] + slope[j][1]];
    for (let i = 0; i < slope.length; i++) {
      const n0 = blend(i, i - 1), n1 = blend(i, i + 1);
      for (let k = 0; k < n; k++) this.quad(mat, put(line[i], k), put(line[i + 1], k), put(line[i + 1], k + 1), put(line[i], k + 1), lie(n0, k), lie(n1, k), lie(n1, k + 1), lie(n0, k + 1));
    }
    return this;
  }

  /**
   * A body lofted along z through stations [z, y, half width, up, down, squareness = 2, x = 0]; `steps` along, `sides`
   * round. The ends close themselves to a point when their width is tiny, else flat.
   */
  hull(mat, stations, { sides = 14, steps = 8 } = {}) {
    const rows = spline(stations.map(([z, y, w, up, down, e = 2, x = 0]) => [z, y, w, up, down, e, x]), Math.max(2, this.steps(steps)));
    const n = Math.max(this.level ? 6 : 4, this.seg(sides));
    const rings = rows.map(([z, y, w, up, down, e, x]) => Array.from({ length: n }, (_, k) => {
      const a = (k + .5) / n * TAU, c = Math.cos(a), s = Math.sin(a), q = 2 / Math.max(1, e);
      return [x + Math.sign(c) * Math.abs(c) ** q * Math.max(w, 1e-4), y + Math.sign(s) * Math.abs(s) ** q * Math.max(s > 0 ? up : down, 1e-4), z];
    }));
    this.grid(mat, rings);
    this.cap(mat, rings[0], [0, 0, Math.sign(rows[0][0] - rows[1][0])]);
    this.cap(mat, rings.at(-1), [0, 0, Math.sign(rows.at(-1)[0] - rows[0][0])]);
    return this;
  }

  /** A box with rounded-off edges, [width, height, depth] at a place, turned by [rx, ry, rz]. */
  block(mat, [w, h, d], at, [rx = 0, ry = 0, rz = 0] = [], round = .12) {
    const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), v = new THREE.Vector3(), b = this.near ? Math.min(w, h, d) * round : 0;
    const P = (x, y, z) => { v.set(x, y, z).applyMatrix4(M); return [v.x + at[0], v.y + at[1], v.z + at[2]]; }, N = (x, y, z) => { v.set(x, y, z).applyMatrix4(M).normalize(); return [v.x, v.y, v.z]; };
    const half = [w / 2, h / 2, d / 2];
    for (let i = 0; i < 3; i++) for (const s of [1, -1]) {
      const j = (i + 1) % 3, k = (i + 2) % 3, q = (x, y, z) => { const p = []; p[i] = x; p[j] = y; p[k] = z; return p; }, e1 = half[j] - b, e2 = half[k] - b, top = half[i] * s, n = N(...q(s, 0, 0));
      this.quad(mat, P(...q(top, -e1, -e2)), P(...q(top, e1, -e2)), P(...q(top, e1, e2)), P(...q(top, -e1, e2)), n);
      if (b) for (const t of [1, -1]) { // the chamfer to the next face round
        const m0 = N(...q(s, t, 0));
        this.quad(mat, P(...q(top, e1 * t, -e2)), P(...q(top, e1 * t, e2)), P(...q((half[i] - b) * s, half[j] * t, e2)), P(...q((half[i] - b) * s, half[j] * t, -e2)), m0);
      }
    }
    return this;
  }

  /**
   * A moulded panel: an outline of [z, y] and the x of its outer face at a place, `thick` deep, split `fine` times so it
   * bends. A flat plate is a panel with a constant x.
   */
  panel(mat, outline, x, thick = .004, fine = 1, back = mat) {
    const at = typeof x === 'function' ? x : () => x, flat = outline.map(([z, y]) => new THREE.Vector2(z, y));
    let tris = THREE.ShapeUtils.triangulateShape(flat, []).map((t) => t.map((i) => outline[i]));
    const behind = this.near && back ? tris : [];
    for (let k = 0; k < (this.near ? fine : this.level ? Math.min(1, fine) : 0); k++) tris = tris.flatMap(([a, b, c]) => {
      const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ab = m(a, b), bc = m(b, c), ca = m(c, a);
      return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]];
    });
    const lie = ([z, y]) => { const h = .004; return unit([1, -(at(z, y + h) - at(z, y - h)) / (2 * h), -(at(z + h, y) - at(z - h, y)) / (2 * h)]); };
    const P = ([z, y], d = 0) => [at(z, y) - d, y, z];
    for (const [a, b, c] of tris) this.face(mat, P(a), P(b), P(c), lie(a), lie(b), lie(c));
    for (const [a, b, c] of behind) this.face(back, P(a, thick), P(b, thick), P(c, thick), lie(a).map((v) => -v));
    if (!this.near) return this;
    let area = 0;
    outline.forEach(([z, y], i) => { const [z1, y1] = outline[(i + 1) % outline.length]; area += z * y1 - z1 * y; });
    outline.forEach((a, i) => { const b = outline[(i + 1) % outline.length], s = Math.sign(area); this.quad(mat, P(a), P(b), P(b, thick), P(a, thick), unit([0, -(b[0] - a[0]) * s, (b[1] - a[1]) * s])); });
    return this;
  }

  /** A mudguard round an axle at [y, z]: from angle a0 to a1 (0 straight up, + back), radius r, half width w, `skirt` down the sides. */
  guard(mat, [y0, z0], r, w, skirt, a0, a1, { steps = 14, across = 7, taper = 0, inner = MAT.BLACK, lip = 0 } = {}) {
    const n = Math.max(4, this.steps(steps)), c = this.near ? across : 5, rows = [], under = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = a0 + (a1 - a0) * t, ends = Math.sin(Math.min(1, Math.min(t, 1 - t) * 6) * Math.PI / 2), half = w * (1 - taper * (1 - ends)), row = [], low = [];
      for (let j = 0; j < c; j++) {
        const u = j / (c - 1) * 2 - 1, q = Math.abs(u), roll = q < .7 ? 0 : (q - .7) / .3, x = Math.sign(u) * half * Math.min(1, Math.sin(Math.min(1, q / .7) * Math.PI / 2) + lip * roll);
        const R = r - half * .55 * (1 - Math.cos(Math.min(1, q / .7) * Math.PI / 2)) - skirt * roll * (.35 + .65 * ends);
        row.push([x, y0 + R * Math.cos(a), z0 + R * Math.sin(a)]);
        if (j % 2 === 0) low.push([x * .96, y0 + (R - .005) * Math.cos(a), z0 + (R - .005) * Math.sin(a)]);
      }
      rows.push(row); if (i % 2 === 0 || i === n) under.push(low);
    }
    this.grid(mat, rows, false, (p) => [p[0] * .4, p[1] - y0, p[2] - z0]);
    if (this.level && inner) this.grid(inner, under, false, (p) => [-p[0] * .4, y0 - p[1], z0 - p[2]]);
    return this;
  }

  /** A lamp: a slightly domed lens facing `dir`, half size [w, h], round or square, its look drawn by car-lens.js. */
  lamp(f, at, dir, w, h, style, { round = true, bulge = .25 } = {}) {
    const n = unit(dir), u = unit(cross([0, 1, 0], n)), v = cross(n, u), sides = round ? this.seg(18) : 4, code = lens(style, w, h), rings = [];
    for (const q of this.near && round && w > .06 ? [0, .55, 1] : [0, 1]) rings.push(Array.from({ length: sides }, (_, k) => {
      const a = round ? k / sides * TAU : (k + .5) / 4 * TAU, x = (round ? Math.cos(a) : Math.SQRT2 * Math.cos(a)) * w * q, y = (round ? Math.sin(a) : Math.SQRT2 * Math.sin(a)) * h * q, z = bulge * Math.min(w, h) * (1 - q * q);
      return { p: add(add(add(at, u, x), v, y), n, z), n: unit(add(add(n, u, x * bulge * 2 / w), v, y * bulge * 2 / h)), d: [x, y, code] };
    }));
    const mat = { f, c: [.24, .28, .31] };
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) {
      const a = rings[i][k], b = rings[i + 1][k], c = rings[i + 1][(k + 1) % sides], d = rings[i][(k + 1) % sides];
      this.face(mat, a.p, b.p, c.p, a.n, b.n, c.n, [a.d, b.d, c.d]);
      if (i) this.face(mat, a.p, c.p, d.p, a.n, c.n, d.n, [a.d, c.d, d.d]);
    }
    return this;
  }
}
