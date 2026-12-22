// Parts laid on a car body (car-shape.js): lamps, grilles, shut lines, arches, mirrors, handles, wipers and plates.
// `B` is the body being built: {S spec, skin, m, shell, cab, hood, deck, near, far}. Small things that would need many
// triangles (reflectors, light guides, grille bars, plate text) are drawn by the paint shader from the details here.
import * as THREE from 'three';
import { smooth, mirrorTag } from './car-shape.js';
import { MIRROR_GLASS } from './fleet-detail.js';

// Finish colours, matched exactly by markFinishes() in vehicles-view.js.
export const PAINT = [1, 1, 1];
export const GLASS = [0.035, 0.045, 0.06], CHROME = [0.5, 0.51, 0.53], HEAD = [0.24, 0.28, 0.31], TAIL = [0.33, 0.025, 0.034],
  REVERSE = [0.214, 0.229, 0.236], STOP = [0.185, 0.018, 0.026];
// Plain finishes (plastic class).
export const BLACK = [0.011, 0.014, 0.018], SATIN = [0.24, 0.26, 0.29], STEEL = [0.089, 0.106, 0.123], AMBER = [0.81, 0.274, 0.021],
  REFLECTOR = [0.385, 0.018, 0.015], SEAM = [0.007, 0.008, 0.01], SCOOP = [0.03, 0.031, 0.034], BARS_FAR = [0.14, 0.146, 0.155], UNDER = [0.03, 0.03, 0.034], LINER = [0.016, 0.017, 0.02],
  CLAD = [0.042, 0.044, 0.048], CABIN = [0.058, 0.056, 0.055], SEAT = [0.05, 0.047, 0.046], MESH = [0.017, 0.019, 0.022],
  BEDLINER = [0.033, 0.034, 0.037], DECK = [0.12, 0.115, 0.11], DIAMOND = [0.3, 0.315, 0.33];

/** Finishes whose details the paint shader draws (vehicle-paint.js). */
export const FINE = Object.freeze({ PAINT: 1, HEAD: 4, TAIL: 5, REVERSE: 6, STOP: 7, WHITE: 13, GRILLE: 14, PLATE: 15 });
/** Lamp insides: old bulbs in fluted reflectors, projectors, light-guide outlines, stacked truck lamps, round sealed beams. */
export const LAMP = Object.freeze({ BULB: 0, PROJECTOR: 1, GUIDE: 2, STACK: 3, ROUND: 4 });
/** Grille patterns: horizontal bars, fine mesh, slats, one bold bar. */
export const GRILLE = Object.freeze({ BARS: 0, MESH: 1, SLATS: 2, EGG: 3, HOLE: 4 });
/** Paint away from any shut line: [distance to the line, openness to the sky, -]. */
export const PLAIN = [1, 1, 1];

export const TAU = Math.PI * 2;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const flipX = (p) => [-p[0], p[1], p[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** The lower body by plan coordinate and real height. */
export const byHeight = (shell) => ({
  at: (q, y, out) => shell.at(q, shell.v(q, y), out),
  normal: (q, y) => shell.normal(q, shell.v(q, y)),
});
/**
 * Corners [a, y] of a part on the lower body, as plan coordinates. `a` is a half width on the nose or tail, or a depth
 * on the flank where it is negative (front) or past `deep` (rear).
 */
function onBody(B, corners, rear) {
  const { shell } = B, deep = B.S.deep ?? 1.3;
  const O = corners.map(([a, y]) => [(!rear && a < 0) || (rear && a > deep) ? shell.qz(a, y) : shell.qx(a, y, rear), y]);
  if (!B.far) return O;
  // Far off a part keeps to the one flat cell its inner edge is on.
  const { Q } = B.net, mid = (O[0][0] + O[3][0]) / 2, i = rear ? Q.findLastIndex((q) => q < mid - 1e-3) : Q.findIndex((q) => q > mid + 1e-3);
  return O.map(([q, y]) => [rear ? Math.max(q, Q[i]) : Math.min(q, Q[i]), y]);
}
/** Unit square to a quad with corners bottom-inner, bottom-outer, top-outer, top-inner; `sag` bows the lower and upper edges. */
export const quadOf = ([a, b, c, d], [s0, s1] = [0, 0]) => (u, v) => {
  const k = 4 * u * (1 - u), w = 1 - v;
  return [(a[0] * (1 - u) + b[0] * u) * w + (d[0] * (1 - u) + c[0] * u) * v, (a[1] * (1 - u) + b[1] * u + s0 * k) * w + (d[1] * (1 - u) + c[1] * u + s1 * k) * v];
};

/** Real size of a quad on the skin, for details drawn in metres. */
function sizeOf(surface, where) {
  const p = (u, v) => surface.at(...where(u, v), [0, 0, 0]), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  return [d(p(0, .5), p(.5, .5)) + d(p(.5, .5), p(1, .5)), d(p(.5, 0), p(.5, 1))];
}
/** Details [u, v, 2 + style + 8 half width + 512 half height (cm)], u and v in metres from the middle (car-lens.js). */
function fine([w, h], style) {
  const hw = clamp(Math.round(w * 50), 1, 63), hh = clamp(Math.round(h * 50), 1, 31), code = 2 + style + 8 * hw + 512 * hh;
  return (u, v) => [(u - .5) * 2 * hw * .01, (v - .5) * 2 * hh * .01, code];
}

/** Details for the half of a part that spans the centre line: u runs out from the middle. */
const halved = (d) => (u, v) => { const e = d(.5 + u / 2, v); return e; };

const DISC = Array.from({ length: 12 }, (_, k) => [.5 + .51 * Math.cos(k * Math.PI / 6), .5 + .51 * Math.sin(k * Math.PI / 6)]);
/** A lamp on the nose or tail: one lens wrapping round the corner. The shader draws what is inside it. */
export function lamp(B, corners, shade, finish, style, { rear = false, lift = .004 } = {}) {
  const O = onBody(B, corners, rear), where = quadOf(O), look = { shade, finish };
  // Far off, two triangles a side standing clear of the skin.
  if (B.far) B.skin.patch(B.byY, where, 1, 1, look, { lift: .02 });
  else {
    // A lamp right across the car is one lens.
    const size = sizeOf(B.byY, where), whole = corners[0][0] === 0;
    B.skin.lay(B.net, O, look, { lift, detail: whole ? halved(fine([size[0] * 2, size[1]], style)) : fine(size, style), outline: style === LAMP.ROUND ? DISC : null });
  }
}

/** An opening in the nose: bars, mesh or slats over a dark hole. Corners as for `lamp`, from the centre line out. */
export function grille(B, corners, style, { rear = false, both = false, shade = MESH } = {}) {
  const O = onBody(B, corners, rear), size = sizeOf(B.byY, quadOf(O));
  // Far off, bright bars and the dark between them make one grey.
  if (B.far) { B.skin.patch(B.byY, quadOf(O), 1, 1, { shade: style === GRILLE.BARS || style === GRILLE.EGG ? BARS_FAR : shade }, { lift: .012 }); return; }
  B.skin.lay(B.net, O, { shade, finish: FINE.GRILLE }, { lift: B.near ? .003 : .005, detail: both ? fine(size, style) : halved(fine([size[0] * 2, size[1]], style)) });
}

/** A plain patch on the lower body between corners given as for `lamp`. */
export function plate(B, corners, shade, { rear = false, lift = .004, both = true, tag = null } = {}) {
  B.skin.lay(B.net, onBody(B, corners, rear), { shade, tag }, { lift: B.near ? lift : lift + .002, both });
}

/**
 * A shut line along a path on a panel: a strip of paint 28 mm wide whose details run from -1 to 1 across it, so the
 * shader draws a gap that stays thin and smooth at any distance. `path(u)` gives surface coordinates, `across` the
 * direction to widen in, as coordinates per metre; `one` widens it to one side only.
 */
export function shutLine(B, net, path, n, across, { both = true, tag = null, finish = FINE.PAINT, shade = PAINT, one = 0 } = {}) {
  if (B.far) return;
  const w = .014, count = B.near ? n : Math.max(1, Math.ceil(n / 3)), edge = (u, v) => {
    const p = path(u), a = typeof across === 'function' ? across(u) : across, k = v * w;
    return [p[0] + a[0] * k, p[1] + a[1] * k];
  };
  for (let i = 0; i < count; i++) {
    const u0 = i / count, u1 = (i + 1) / count, lo = one ? 0 : -1;
    B.skin.lay(net, [edge(u0, lo), edge(u1, lo), edge(u1, 1), edge(u0, 1)], { shade, finish, tag }, { lift: B.near ? .0012 : .004, both, detail: (u, v) => [one ? v : 2 * v - 1, 1, 1] });
  }
}

/** Wheel housing: a dark lip and roof over the tyre and the inner wall, from the arch edge inward. */
export function arch(B, za, R, ya, low, n) {
  const { shell, skin } = B, edge = [], y0 = low + .01;
  const at = (z, y) => shell.at(shell.qz(z, y), Math.max(0, shell.v(shell.qz(z, y), y)), [0, 0, 0]);
  if (B.far) { // a dark wall just inside the skin, the wheel standing through it
    // Its upper corners lie behind the fender's crown, which leans in there.
    const top = ya + R + .01, x = Math.min(...[-R - .02, 0, R + .02].flatMap((d) => [at(za + d, ya + R * .5)[0], at(za + d, top)[0]])) - .03, v = (z, y) => ({ p: [x, y, z], n: [1, 0, 0] });
    skin.grid([[v(za - R - .02, y0), v(za - R - .02, top)], [v(za + R + .02, y0), v(za + R + .02, top)]], { shade: LINER });
    return;
  }
  const ring = [[za - R, y0], ...Array.from({ length: n + 1 }, (_, k) => {
    const t = Math.PI * k / n;
    return [za - R * Math.cos(t), ya + R * Math.sin(t)];
  }), [za + R, y0]];
  for (const [z, y] of ring) edge.push(at(z, y));
  const xi = Math.min(...edge.map((p) => p[0])) - .3;
  const inward = (p) => { const l = Math.hypot(p[2] - za, Math.max(0, p[1] - ya)) || 1; return [0, -Math.max(0, p[1] - ya) / l, (za - p[2]) / l]; };
  const P = edge.map((p) => { const n0 = inward(p); return [{ p, n: n0 }, { p: [xi, p[1], p[2]], n: n0 }]; });
  skin.grid(P, { shade: LINER });
  const hub = { p: [xi, ya * .8, za], n: [1, 0, 0] };
  for (let i = 0; i < edge.length - 1; i++) {
    const a = { p: [xi, edge[i][1], edge[i][2]], n: [1, 0, 0] }, b = { p: [xi, edge[i + 1][1], edge[i + 1][2]], n: [1, 0, 0] };
    skin.tri(hub, a, b, LINER);
    const f = (v) => ({ p: flipX(v.p), n: flipX(v.n) });
    skin.tri(f(hub), f(a), f(b), LINER, 0, null, true);
  }
}

/** A cladding or steel flare round an arch, standing `out` proud of the skin and `width` wide. */
export function flare(B, za, R, ya, low, n, { out, width, shade }) {
  if (B.far) return;
  const { shell, skin } = B, P = [];
  const at = (z, y) => { const q = shell.qz(z, y); return shell.at(q, clamp(shell.v(q, y), 0, 2), [0, 0, 0]); };
  const pts = [[Math.PI, low], ...Array.from({ length: n + 1 }, (_, k) => [Math.PI * (1 - k / n), null]), [0, low]];
  for (const [t, y] of pts) {
    const c = Math.cos(t), s = Math.sin(t);
    const p = (r) => at(za + r * c, y ?? ya + r * s);
    const a = p(R - .004), b = p(R + width * .75), d = p(R + width), fall = y === null ? s : 0;
    a[0] += out; b[0] += out * .9; d[0] += .001;
    P.push([{ p: [a[0] - .05, a[1], a[2]], n: [0, -fall, -c] }, { p: a, n: [.75, -.45 * fall, -.45 * c] }, { p: b, n: [.95, .3 * fall, .3 * c] }, { p: d, n: [.6, .7 * fall, .7 * c] }]);
  }
  skin.grid(P, shade === PAINT ? (i, j) => ({ shade: PAINT, finish: 0 }) : { shade });
}

/**
 * A mirror housing on the right, half ellipsoid and half box, flat where the glass sits: rounded towards the front and the outer end.
 * x0 to x1 across, half height hy, depth d ahead of z.
 */
function pod(skin, [x0, x1], hy, d, cy, z, nu, nv, look) {
  const P = [], pow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i <= nu; i++) {
    const a = lerp(-1.32, 1.4, i / nu), row = [];
    for (let j = 0; j <= nv; j++) {
      const b = Math.PI * (j / nv - .5), c = pow(Math.cos(a), .55), s = pow(Math.sin(a), .8);
      const y = pow(Math.sin(b), .75) * c, f = pow(Math.cos(b), .75) * c;
      const n = [s * 1.1 / (x1 - x0), y * .5 / hy, -f * .5 / d], l = Math.hypot(n[0], n[1], n[2]) || 1;
      row.push({ p: [lerp(x0, x1, .5 + .5 * s), cy + hy * y, z - d * f], n: n.map((v) => v / l), e: PLAIN });
    }
    P.push(row);
  }
  skin.grid(P, look);
  // The flat back within its rim, and the glass a little smaller on it.
  const mx = (x0 + x1) / 2, back = (k, o) => P.map((row) => [row[0], row[nv]].map(({ p }) => ({ p: [mx + (p[0] - mx) * k, cy + (p[1] - cy) * k, z + o], n: [0, 0, 1], e: PLAIN })));
  skin.grid(back(1, 0), { shade: BLACK });
  skin.grid(back(.88, .004), { shade: MIRROR_GLASS });
}

/** Door mirrors: a rounded shell on a short foot, glass facing back. at [x, y, z] of the foot, size [w, h, d]. */
export function mirrors(B, [x, y, z], [w, h, d], shade, tag, { arm = .05 } = {}) {
  if (B.far) return;
  const { m, near } = B;
  for (const side of [1, -1]) {
    m.tag = tag && (side > 0 ? tag : mirrorTag(tag));
    m.beam([side * (x - .04), y - h * .3, z + .02], [side * (x + arm + w * .3), y - h * .22, z - .01], .028, .02, BLACK, near ? 5 : 3);
  }
  m.tag = null;
  const keep = B.skin.tag;
  B.skin.tag = tag ?? null;
  pod(B.skin, [x + arm, x + arm + w], h * .5, d, y + h * .12, z + d * .45, near ? 6 : 3, near ? 6 : 3, { shade, finish: shade === PAINT ? FINE.PAINT : 0 });
  B.skin.tag = keep;
}

/** A door pull: a dark scoop with a rounded bar across it. */
export function handle(B, z, y, len, shade, finish, tag) {
  const { skin, shell } = B;
  const q = (zz) => shell.qz(zz, y), s0 = q(z - len * .4), s1 = q(z + len * .4);
  skin.lay(B.net, [[s0, y - .019], [s1, y - .019], [s1, y + .021], [s0, y + .021]], { shade: SCOOP, tag }, { lift: .002 });
  const a = z - len / 2, b = z + len / 2, P = [];
  for (const [zz, k] of [[a, 0], [a + .018, 1], [b - .018, 1], [b, 0]]) {
    const n = B.byY.normal(q(zz), y), row = [];
    for (const [dy, out, ny] of [[-.014, .3, -.8], [0, 1, 0], [.013, .3, .8]]) {
      const p = B.byY.at(q(zz), y + dy, [0, 0, 0]);
      row.push({ p: add(p, n, .003 + .024 * k * out), n: [n[0], n[1] + ny, n[2]], e: PLAIN });
    }
    P.push(row);
  }
  skin.grid(P, { shade, finish, tag });
}

/** Wiper arms and blades parked on the glass, driver's side first. */
export function wipers(B, spread, len) {
  const { cab, m } = B;
  for (const [x0, x1] of [[-spread, -spread + len], [spread * .18, spread * .18 + len * .9]]) {
    const pts = [];
    for (let k = 0; k <= 3; k++) {
      const x = lerp(x0, x1, k / 3), L = cab.loops[0], s = Math.asin(clamp(Math.abs(x) / L.half(L.zA), 0, 1) ** (1 / L.eF)) / (Math.PI / 2) * Math.sign(x);
      const t = .035 + .05 * (k / 3), p = cab.at(s, t, [0, 0, 0]), n = cab.normal(s, t);
      pts.push(add(p, n, .02));
    }
    for (let k = 0; k < 3; k++) m.beam(pts[k], pts[k + 1], .007, .006, BLACK, 3);
    m.beam(add(pts[0], [.02, -.012, -.05]), pts[1], .01, .006, BLACK, 3);
  }
}

/** A licence plate standing on the nose or tail at height y; the shader prints it. */
export function licence(B, rear, y, { x = 0, out = .012 } = {}) {
  const { skin, shell } = B, q = rear ? 3 : 0, hw = .1525, hh = .076;
  const p = shell.at(q, shell.v(q, y), [0, 0, 0]), z = p[2] + (rear ? out : -out), d = rear ? 1 : -1, nz = [0, 0, d];
  const v = (u, w) => ({ p: [x + d * u * hw, y + w * hh, z], n: nz, e: [u, w, 1] });
  skin.quad(v(-1, -1), v(1, -1), v(1, 1), v(-1, 1), [.8, .82, .8], FINE.PLATE);
  if (!B.near) return;
  for (const [a, b, n] of [[[-1, 1], [1, 1], [0, 1, 0]], [[-1, -1], [1, -1], [0, -1, 0]], [[-1, -1], [-1, 1], [-d, 0, 0]], [[1, -1], [1, 1], [d, 0, 0]]]) {
    const A = v(...a).p, C = v(...b).p;
    skin.face([A, C, [C[0], C[1], C[2] - d * .02], [A[0], A[1], A[2] - d * .02]], BLACK, n);
  }
}

/** Exhaust tip under the rear bumper. */
export function tailpipe(B, x, y, r = .034, shade = CHROME) {
  const { shell, m } = B, q = shell.qx(Math.abs(x), y + .06, true), z = shell.at(q, Math.max(0, shell.v(q, y + .06)), [0, 0, 0])[2] - .015;
  m.beam([x, y, z - .2], [x, y, z + .03], r * .85, r, shade, 7);
  m.geometry(new THREE.CircleGeometry(r * .8, 7), BLACK, new THREE.Matrix4().makeTranslation(x, y, z + .031));
}

/** An axis-aligned block. faces: optional shades for +x, -x, top, bottom, back, front (null leaves one out). */
export function block(B, [x0, x1], [y0, y1], [z0, z1], shade, faces = null, finish = null) {
  const { skin } = B;
  const list = [
    [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]], [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0]],
    [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]], [[x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [0, -1, 0]],
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]],
  ];
  list.forEach(([a, b, c, d, n], k) => {
    const s = faces ? faces[k] : shade;
    if (!s) return;
    const f = finish && (s === PAINT || s === finish.shade) ? finish.id : s === PAINT ? FINE.PAINT : 0;
    const v = (p) => ({ p, n, e: PLAIN });
    skin.quad(v(a), v(b), v(c), v(d), s, f);
  });
}
/** A block on the right side and its mirror. */
export function blocks(B, [x0, x1], ys, zs, shade, faces = null, finish = null) {
  block(B, [x0, x1], ys, zs, shade, faces, finish);
  block(B, [-x1, -x0], ys, zs, shade, faces && [faces[1], faces[0], ...faces.slice(2)], finish);
}

/** A flat rectangle on a box face: `at(u, v)` gives points, `n` its normal. */
export function panel(B, at, n, shade, { finish = 0, detail = null, both = false } = {}) {
  const v = (a, b) => ({ p: at(a, b), n, e: detail ? detail(a, b) : PLAIN });
  B.skin.grid([[v(0, 0), v(0, 1)], [v(1, 0), v(1, 1)]], { shade, finish }, both);
}
/** Lamp or grille details for a flat panel w by h metres. */
export const panelDetail = (w, h, style) => fine([w, h], style);

/** Roof rails on two feet, following the roof. */
export function roofRails(B, { s0, s1, h, inset = .03 }, shade) {
  const { m, cab, near } = B, n = near ? 4 : 2, pts = [];
  for (let k = 0; k <= n; k++) {
    const p = cab.at(lerp(s0, s1, k / n), 2, [0, 0, 0]);
    pts.push([p[0] - inset, p[1] + h, p[2]]);
  }
  for (const sd of [1, -1]) {
    const f = (p) => [sd * p[0], p[1], p[2]];
    for (let k = 0; k < n; k++) m.beam(f(pts[k]), f(pts[k + 1]), .015, .015, shade, 4);
    for (const k of [0, n]) m.beam(f(pts[k]), f([pts[k][0], pts[k][1] - h - .015, pts[k][2] + (k ? .05 : -.05)]), .02, .022, shade, 4);
  }
  return pts;
}
export { add as along, smooth };
