import { buildLocustRow } from './locust-row-fronts.js';
import {buildCivicFront} from './civic-fronts.js';
import {civicFloor} from './civic-block.js';
import { buildSouthElevation } from './south-elevations.js';
import { buildCourtRow } from './washington-row.js';
import { buildCherryBlock } from './cherry-corridor-fronts.js';
// Front elevations use real edges of the survey footprints. All dimensions in
// metres, u increases to the viewer's right, d projects out onto the sidewalk.
import { Color, ShapeUtils, Vector2 } from 'three';
import { buildCherryFront } from './cherry-fronts.js';
import { pumpSheds } from './washington-district.js';

const ivory = 0xeee2cb,
  white = 0xecefe8,
  shadow = 0x202932,
  steel = 0x636e77,
  stone = 0xb6a48e;
const brick = 0x98523e,
  blue = 0x1657ad,
  red = 0xb02d28,
  yellow = 0xffc125;
const masonry = [0xae5d40, 0xcfae84, 0x864439, 0xc09670, 0x99564b, 0xb27150, 0xefe3c4, 0x944834];
const paints = [0x29544a, 0x703341, 0x244563, 0x3b3933, 0x903429, 0x29606b, 0x795538];
const colours = new Map();
function rgb(c) {
  if (Array.isArray(c)) return c;
  if (!colours.has(c)) colours.set(c, new Color(c).toArray());
  return colours.get(c);
}

export function elevation(ctx, [x, z], [x1, z1]) {
  const { buf, mat: M, floor, signs } = ctx;
  const L = Math.hypot(x1 - x, z1 - z),
    tx = (x1 - x) / L,
    tz = (z1 - z) / L;
  const p = (u, y, d) => [x + tx * u - tz * d, floor + y, z + tz * u + tx * d];
  const rect = (u, y, w, h, d) => [p(u, y, d), p(u + w, y, d), p(u + w, y + h, d), p(u, y + h, d)];
  const face = (v, c, m = M.PLAIN, w = 1, h = 1) =>
    buf.face(v, rgb(c), m, [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ]);
  const panel = (u, y, w, h, d, c, m) => face(rect(u, y, w, h, d), c, m, w, h);
  const label = (u, y, w, h, d, text, ink = '#fff4dc') =>
    signs.push({ corners: rect(u, y, w, h, d), text, ink, painted: true });
  function box(u, y, w, h, d, depth, c, m, closed = false) {
    const [a, b, e, f] = rect(u, y, w, h, d),
      [i, j, k, l] = rect(u, y, w, h, d - depth);
    face([a, b, e, f], c, m, w, h);
    face([i, a, f, l], c, m, depth, h);
    face([b, j, k, e], c, m, depth, h);
    face([f, e, k, l], c, m, w, depth);
    face([i, j, b, a], c, m, w, depth);
    if (closed) face([j, i, l, k], c, m, w, h);
  }
  function window(u, y, w, h, d = 0.1, frame = ivory, n = 2, rows = 3, tint = 0.35) {
    panel(u, y, w, h, d, frame);
    face(rect(u + 0.075, y + 0.075, w - 0.15, h - 0.15, d + 0.018), [n / 10, rows / 10, tint], M.GLASS);
    panel(u + 0.05, y + h * 0.49, w - 0.1, 0.045, d + 0.032, frame);
  }
  function door(u, y, w, h, d = 0.15, c = shadow) {
    panel(u, y, w, h, d, c);
    face(rect(u + 0.09, y + 0.27, w - 0.18, h - 0.38, d + 0.025), [0.1, 0.1, 0.17], M.GLASS);
    panel(u + 0.065, y + 0.91, w - 0.13, 0.09, d + 0.04, c);
    box(u + w * 0.82, y + 0.81, 0.04, 0.41, d + 0.11, 0.09, ivory);
    panel(u + 0.05, y + 0.03, w - 0.1, 0.14, d + 0.03, steel);
  }
  function arch(u, y, w, h, d, c, trim) {
    const rad = w / 2,
      rise = Math.min(0.66, rad * 0.72);
    panel(u, y, w, h - rise, d, c);
    const pt = (i, t) =>
      p(u + rad - (rad + t) * Math.cos((i * Math.PI) / 12), y + h - rise + (rise + t) * Math.sin((i * Math.PI) / 12), d);
    for (let i = 0; i < 12; i++) {
      face([pt(i, 0), pt(i + 1, 0), pt(i + 1, 0.15), pt(i, 0.15)], trim);
      face([p(u + rad, y + h - rise, d), pt(i + 1, 0), pt(i, 0)], c);
    }
    panel(u + rad - 0.03, y, 0.06, h - 0.04, d + 0.02, trim);
    panel(u, y + h - rise - 0.045, w, 0.05, d + 0.02, trim);
  }
  function awning(u, y, w, c, striped = false) {
    const n = striped ? Math.ceil(w / 0.24) : 1;
    for (let i = 0; i < n; i++) {
      const a = u + (w * i) / n,
        b = u + (w * (i + 1)) / n,
        col = i % 2 ? ivory : c;
      const points = [p(a, y, 1.24), p(b, y, 1.24), p(b, y + 0.54, 0.1), p(a, y + 0.54, 0.1)];
      face(points, col);
      face(points.reverse(), col);
      panel(a, y - 0.17, b - a, 0.17, 1.24, col);
    }
    for (const a of [u, u + w]) {
      const side = [p(a, y, 0.09), p(a, y, 1.24), p(a, y + 0.54, 0.09)];
      face(a === u ? side : side.reverse(), c);
    }
  }
  return { L, p, face, rect, panel, label, box, door, window, arch, awning };
}

// Bracket signs read from both directions. A trestle and planters stay on
// the shop side of the walk, leaving the kerb and a clear passage outside.
function sidewalk(ctx, s, front, entry, paint) {
  const { L, p, box, face, panel } = front;
  if (L < 4) return;
  const { mat: M } = ctx;
  const u = entry === 0 ? L - 1.33 : 0.68;
  const foot = (u, d) => {
    const [x, , z] = p(u, 0, d);
    return ctx.ground ? ctx.ground(x, z) - ctx.floor : 0;
  };
  if (s.i % 3 === 0) {
    box(u, 3.98, 0.068, 0.086, 1.93, 1.96, shadow, M.PLAIN, true);
    for (const d of [0.69, 1.66]) box(u, 3.63, 0.037, 0.38, d, 0.04, shadow, M.PLAIN, true);
    box(u - 0.031, 2.94, 0.13, 0.79, 1.81, 1.36, paint, M.PLAIN, true);
    for (const side of [-1, 1]) {
      const a = p(u + 0.12 * side, 0, side > 0 ? 1.81 : 0.45),
        b = p(u + 0.12 * side, 0, side > 0 ? 0.45 : 1.81);
      elevation(ctx, [a[0], a[2]], [b[0], b[2]]).label(0.04, 3.13, 1.28, 0.43, 0, s.text);
    }
  }
  if ([0, 3, 6, 10, 14, 17, 19].includes(s.i)) {
    const y = foot(u, 1.96);
    box(u, y - 0.08, 0.71, 1.17, 2.06, 0.13, 0x915c3b, M.WOOD, true);
    panel(u + 0.055, y + 0.21, 0.6, 0.813, 2.075, 0x263734);
    front.label(u + 0.081, y + 0.71, 0.55, 0.22, 2.083, 'OPEN');
    for (let i = 0; i < 4; i++) panel(u + 0.14, y + 0.35 + 0.078 * i, 0.39 - 0.045 * (i % 3), 0.019, 2.087, ivory);
    for (const a of [u + 0.012, u + 0.656]) {
      const pts = [p(a, y, 1.43), p(a, y, 1.52), p(a, y + 1.06, 2), p(a, y + 1.06, 1.93)];
      face(pts, 0x915c3b);
      face(pts.reverse(), 0x915c3b);
    }
  }
  if (s.i % 2 === 1 && L > 5 && ![7, 9, 13, 23].includes(s.i)) {
    const a = entry === 0 ? L - 2.45 : 1.65,
      y = foot(a, 0.78);
    box(a, y - 0.26, 0.86, 0.75, 0.97, 0.48, 0x984d36, M.PLAIN, true);
    box(a - 0.035, y + 0.39, 0.93, 0.12, 1.01, 0.56, 0xb5704a, M.PLAIN, true);
    for (let j = 0; j < 7; j++) {
      const offset = a + 0.035 + j * 0.11;
      const top = y + 0.59 + 0.15 * Math.sin(j * 3.78 + s.i);
      const bloom = [0xe5b7d1, 0xb83344, 0xf2b827][j % 3];
      for (const dir of [-1, 1]) {
        const pts = [
          p(offset, y + 0.42, 0.75),
          p(offset + 0.16 * dir, top + 0.12, 0.93),
          p(offset + 0.12 * dir, top + 0.23, 0.88),
        ];
        face(pts, 0x476331);
        face(pts.reverse(), 0x476331);
      }
      box(offset, top + 0.054, 0.081, 0.071, 0.89, 0.079, bloom, M.PLAIN, true);
    }
  }
  if ([2, 7, 9, 13, 16, 20, 23].includes(s.i)) {
    const a = entry === 0 ? L - 2.96 : 0.65,
      y = foot(a + 0.91, 1.11);
    for (const x of [a + 0.14, a + 1.59]) {
      box(x, y - 0.18, 0.07, 0.61, 1.19, 0.085, shadow, M.PLAIN, true);
      box(x, y - 0.18, 0.07, 1.01, 0.79, 0.085, shadow, M.PLAIN, true);
      box(x, y + 0.39, 0.07, 0.052, 1.24, 0.55, shadow, M.PLAIN, true);
    }
    for (let j = 0; j < 4; j++) {
      box(a, y + 0.442, 1.81, 0.049, 1.24 - 0.123 * j, 0.107, 0x996342, M.WOOD, true);
      box(a, y + 0.552 + j * 0.095, 1.81, 0.078, 0.83, 0.058, 0x996342, M.WOOD, true);
    }
  }
}
function square(ctx, s) {
  const { b, mat: M, top: H, near } = ctx;
  let a = b.poly[s.edge],
    e = b.poly[(s.edge + 1) % b.poly.length];
  const facesEast = s.x < 150;
  if (facesEast ? e[1] > a[1] : e[1] < a[1]) [a, e] = [e, a];
  const front = elevation(ctx, a, e);
  if (s.front) return buildCourtRow(ctx, front, s, elevation);
  const { L, panel, box, label, window, door, awning, arch } = front;
  const paint = paints[s.i % paints.length],
    trim = s.i % 4 === 2 ? stone : ivory;
  const cap = H > 6 ? 3.71 : Math.min(H - 0.25, 3.55);
  panel(0.12, 0.04, L - 0.24, cap - 0.04, 0.025, paint, M.WOOD);
  panel(0.23, 0.42, L - 0.46, 1.96, 0.06, shadow);
  box(0.03, H - 0.19, L - 0.06, 0.19, 0.37, 0.4, trim);
  if (!near) return;
  const n = Math.max(3, Math.round((L - 0.5) / 1.5)),
    span = (L - 0.62) / n;
  const entry = s.i % 3 === 0 ? 0 : s.i % 3 === 1 ? n - 1 : Math.floor(n / 2);
  sidewalk(ctx, s, front, entry, paint);
  for (let i = 0; i < n; i++) {
    const x = 0.31 + i * span,
      w = span - 0.04;
    if (i === entry) door(x, 0.01, w, 2.35, 0.095, paint);
    else {
      window(x, 0.4, w, 1.95, 0.09, paint, 1, 1, 0.26 + (i % 3) * 0.09);
      // Low shelves with individual book spines, parcels and window cards.
      panel(x + 0.07, 0.48, w - 0.14, 0.05, 0.15, stone);
      for (let j = 0; j < 4; j++)
        panel(
          x + 0.11 + j * w * 0.2,
          0.53,
          w * 0.17,
          0.1 + ((i * 7 + j * 11 + s.i) % 7) * 0.034,
          0.155,
          paints[(j + i + s.i) % 7],
        );
      panel(x + 0.1, 0.08, w - 0.2, 0.245, 0.065, trim);
      panel(x + 0.13, 0.105, w - 0.26, 0.19, 0.075, paint);
    }
    window(x, 2.36, w, 0.46, 0.1, paint, 3, 1, 0.61);
    box(x - 0.04, -0.18, 0.08, 3.01, 0.21, 0.21, paint);
  }
  box(0.15, cap - 0.69, L - 0.3, 0.7, 0.28, 0.26, paint);
  for (const y of [cap - 0.68, cap - 0.06]) panel(0.18, y, L - 0.36, 0.035, 0.293, trim);
  const signWidth = Math.min(L - 0.57, s.text.length * 0.51 + 0.25);
  label((L - signWidth) / 2, cap - 0.599, signWidth, 0.467, 0.31, s.text);
  if (s.i % 4 !== 0) awning(0.22, cap - 1.24, L - 0.44, paint, s.i % 3 !== 1);
  for (const x of [0.02, L - 0.27]) {
    box(x, -0.55, 0.25, cap + 0.56, 0.31, 0.32, trim, M.STONE);
    box(x - 0.015, -0.57, 0.28, 1.08, 0.36, 0.37, stone, M.STONE);
    box(x - 0.018, cap - 0.18, 0.286, 0.23, 0.4, 0.4, trim);
  }
  const rows = H > 11 ? 2 : H > 6 ? 1 : 0,
    count = Math.max(1, Math.floor(L / 1.89));
  if (!rows) return;
  box(0.01, cap + 0.05, L - 0.02, 0.12, 0.38, 0.39, trim);
  box(0.015, H - 0.52, L - 0.03, 0.13, 0.22, 0.23, trim);
  for (let j = 0; j < Math.floor(L / 0.35); j++) box(0.08 + j * 0.35, H - 0.39, 0.15, 0.2, 0.275, 0.28, trim);
  for (let r = 0; r < rows; r++)
    for (let j = 0; j < count; j++) {
      const y = cap + 0.57 + (r * (H - cap - 0.96)) / rows,
        h = Math.min(2.27, (H - cap - 0.96) / rows - 0.4);
      const w = Math.min(1.25, (L / count) * 0.56),
        x = (L * (j + 0.5)) / count - w * 0.5;
      if ((s.i + r) % 3 === 2 && h > 1.5) arch(x, y, w, h, 0.09, 0x2b4051, trim);
      else {
        window(x, y, w, h, 0.065, trim, 2, 3, 0.21 + ((j + s.i) % 4) * 0.097);
        box(x - 0.08, y + h, w + 0.16, 0.16, 0.21, 0.21, trim, M.STONE);
      }
      box(x - 0.09, y - 0.13, w + 0.18, 0.13, 0.24, 0.25, trim, M.STONE);
    }
  if (s.i % 2) {
    const w = Math.min(L * 0.46, 3);
    box((L - w) / 2, H - 0.02, w, 0.39, 0.21, 0.68, masonry[s.i % 8], M.BRICK, true);
    box((L - w) / 2 - 0.08, H + 0.36, w + 0.16, 0.085, 0.27, 0.8, trim, M.PLAIN, true);
  }
}

// Green and yellow petal rings on the two high fasciae and 2nd St pylon.
function sunburst(f, u, y, d, r) {
  for (let i = 0; i < 18; i++) {
    const q = (j, t, depth) =>
      f.p(u + Math.sin((j * Math.PI) / 9) * r * t, y + Math.cos((j * Math.PI) / 9) * r * t, d + depth);
    f.face([q(i, 0, 0), q(i + 1, 1.05, 0), q(i, 1.05, 0)], white);
    for (const [size, colour, offset] of [
      [1, 0x219244, 0.006],
      [0.79, 0x96cf48, 0.012],
      [0.58, 0xffec3a, 0.018],
    ]) {
      f.face([q(i, 0, offset), q(i + 1, size * 0.77, offset), q(i + 0.5, size, offset), q(i, size * 0.77, offset)], colour);
    }
  }
}
function bpPylon(ctx) {
  const base = elevation(ctx, [135.6, 2234], [138.2, 2234]);
  base.box(1.09, -0.73, 0.42, 5.36, 0.19, 0.41, white, ctx.mat.METAL, true);
  base.box(0.8, -0.62, 1, 0.97, 0.47, 0.98, stone, ctx.mat.CONCRETE, true);
  base.box(0, 4.33, 2.6, 4.69, 0.265, 0.53, 0x246643, ctx.mat.PLAIN, true);
  for (const f of [base, elevation(ctx, [138.2, 2234], [135.6, 2234])]) {
    f.panel(0.07, 6.76, 2.46, 2.18, 0.28, white);
    sunburst(f, 1.3, 7.77, 0.29, 0.88);
    f.label(1.98, 8.51, 0.41, 0.31, 0.31, 'bp', '#138238');
    f.panel(0.12, 4.76, 2.36, 1.42, 0.28, 0x163f33);
    f.label(0.22, 4.91, 2.11, 1.12, 0.3, '3.59⁹', '#b1ed71');
    f.label(0.22, 6.28, 2.14, 0.31, 0.3, 'REGULAR');
  }
}
function canopy(ctx, bp) {
  const { near, mat: M } = ctx;
  const green = 0x258940;
  if (bp && near) bpPylon(ctx);
  for (const { x, z, w, d, islands } of pumpSheds(bp)) {
    const colour = bp ? green : blue;
    const e = elevation(ctx, [x + w / 2, z + d / 2], [x + w / 2, z - d / 2]);
    e.box(0, 3.88, d, 0.94, 0, w, white, M.PLAIN, true);
    for (const f of [
      e,
      elevation(ctx, [x - w / 2, z + d / 2], [x + w / 2, z + d / 2]),
      elevation(ctx, [x + w / 2, z - d / 2], [x - w / 2, z - d / 2]),
      elevation(ctx, [x - w / 2, z - d / 2], [x - w / 2, z + d / 2]),
    ]) {
      f.panel(0, 4, f.L, bp ? 0.52 : 0.71, 0.023, colour);
      if (bp) f.panel(0, 4.07, f.L, 0.068, 0.025, yellow);
      if (!near) continue;
      if (!bp) f.label(0.42, 4.065, 6, 0.55, 0.04, 'MFA OIL   Petro-Card 24');
      else {
        sunburst(f, f.L * 0.18, 4.37, 0.061, 0.455);
      }
    }
    for (const [u, v] of islands) {
      e.box(u - 0.23, -0.8, 0.46, 4.7, v + 0.23, 0.46, white, M.METAL, true);
      if (!near) continue;
      e.box(u - 1.42, -0.75, 2.84, 0.92, v + 0.61, 1.22, stone, M.CONCRETE, true);
      e.box(u - 0.61, 0.17, 1.22, 1.83, v + 0.42, 0.84, bp ? white : colour, M.PLAIN, true);
      e.box(u - 0.65, 1.96, 1.3, 0.2, v + 0.44, 0.88, bp ? green : white, M.PLAIN, true);
      e.box(u - 0.56, 3.83, 1.12, 0.07, v + 1.67, 0.47, white, M.PORCH_LAMP, true);
      for (const dir of [-1, 1]) {
        const front = elevation(ctx, [x + w / 2 + v, z + d / 2 - u], [x + w / 2 + v, z + d / 2 - u - dir]);
        if (bp) front.panel(-0.61, 0.17, 1.22, 0.28, 0.45, green);
        front.panel(-0.54, 0.91, 1.08, 0.91, 0.45, shadow);
        front.panel(-0.41, 1.28, 0.52, 0.35, 0.465, 0xb9c7b9);
        front.panel(0.23, 1.35, 0.17, 0.13, 0.47, white);
        for (let k = 0; k < 3; k++) front.panel(-0.39 + 0.26 * k, 1.02, 0.19, 0.12, 0.475, yellow);
        front.box(0.7, 0.46, 0.048, 1.44, 0.12, 0.08, shadow, M.PLAIN, true);
        front.box(0.55, 1.86, 0.2, 0.043, 0.12, 0.08, shadow, M.PLAIN, true);
        front.box(1.14, 0.17, 0.11, 1, 0.06, 0.12, yellow, M.PLAIN, true);
      }
    }
  }
}

function blockOffice(ctx) {
  const { mat: M, near } = ctx;
  const east = elevation(ctx, [126.68, 2195.21], [126.55, 2182.91]);
  const west = elevation(ctx, [106.95, 2183.13], [107.09, 2195.42]);
  const { p, L, face, box } = east;
  for (const f of [east, west]) {
    f.face([f.p(0, 3.6, 0), f.p(f.L, 3.6, 0), f.p(f.L / 2, 7.2, 0)], 0xd6d8d4, M.SIDING, 12, 3.6);
    for (const [a, b] of [
      [-0.23, f.L / 2],
      [f.L / 2, f.L + 0.23],
    ]) {
      const y = a < 0 ? 3.47 : 7.2,
        t = a < 0 ? 7.2 : 3.47;
      f.face([f.p(a, y - 0.17, 0.27), f.p(b, t - 0.17, 0.27), f.p(b, t, 0.27), f.p(a, y, 0.27)], white);
    }
  }
  for (const [a, b] of [
    [-0.23, L / 2],
    [L / 2, L + 0.23],
  ]) {
    const y = a < 0 ? 3.47 : 7.2,
      t = a < 0 ? 7.2 : 3.47;
    face([p(a, y, 0.26), p(b, t, 0.26), p(b, t, -19.9), p(a, y, -19.9)], 0x8d8d86, M.SHINGLE, 7, 20);
  }
  box(L / 2 - 0.75, 6.69, 1.5, 1.54, -9.1, 1.5, white, M.PLAIN, true);
  const tip = p(L / 2, 8.94, -9.85);
  const corners = [
    p(L / 2 - 0.94, 8.23, -8.91),
    p(L / 2 + 0.94, 8.23, -8.91),
    p(L / 2 + 0.94, 8.23, -10.79),
    p(L / 2 - 0.94, 8.23, -10.79),
  ];
  corners.forEach((a, i) => face([a, corners[(i + 1) % 4], tip], steel));
  if (!near) return;
  east.window(L / 2 - 0.53, 7.24, 1.06, 0.95, -9.07, white, 2, 2);
  for (let i = 0; i < 5; i++) east.window(1.11 + i * 2.21, 0.45, 1.31, 2.39, 0.09, white, 3, 5, 0.28);
  east.window(L / 2 - 0.56, 4.38, 1.12, 1.2, 0.08, white, 3, 3, 0.35);
  const south = elevation(ctx, [107.09, 2195.42], [126.68, 2195.21]);
  for (const x of [2.6, 6.8, 16.57]) south.window(x, 0.45, 1.31, 2.39, 0.09, white, 3, 5, 0.28);
  south.door(12, 0.03, 1.23, 2.47);
  south.awning(11.75, 2.67, 1.74, shadow);
  south.window(9.21, 7.24, 1.06, 0.95, -5.31, white, 2, 2);
  const sign = elevation(ctx, [132, 2195], [132, 2191]);
  sign.box(1.86, -0.9, 0.28, 4.95, 0, 0.28, shadow, M.PLAIN, true);
  sign.box(0, 3.5, 4, 1.18, 0.09, 0.42, shadow, M.PLAIN, true);
  sign.panel(0.18, 3.79, 0.62, 0.62, 0.11, 0x42bf44);
  sign.label(0.9, 3.8, 2.9, 0.61, 0.135, 'H&R BLOCK');
}

function serviceDoor(f, u, w, h, M, colour) {
  f.panel(u - 0.08, -1.39, w + 0.16, h + 1.52, 0.042, shadow);
  // Keep the shutter shader below its built-in residential glazing band.
  // These service doors have a separate three-lite strip at their own height.
  f.face(f.rect(u, -1.37, w, h + 1.37, 0.068), colour, M.SECTIONAL_GARAGE, 4, 4);
  for (let k = 0; k < 3; k++)
    f.window(u + 0.12 + (k * (w - 0.18)) / 3, h * 0.55, (w - 0.45) / 3, 0.47, 0.096, shadow, 1, 1, 0.25);
  f.box(u - 0.17, h + 0.13, w + 0.34, 0.19, 0.18, 0.21, stone);
}

function wash(ctx) {
  if (!ctx.near) return;
  const { mat: M } = ctx;
  for (const [x, z, w, n] of [
    [112.86, 2125.05, 23.42, 5],
    [113.52, 2141.4, 10.72, 2],
  ]) {
    const f = elevation(ctx, [x, z], [x, z - w]);
    f.box(0, 3.91, w, 0.49, 0.12, 0.15, steel, M.METAL);
    for (let j = 0; j < n; j++) {
      const u = (w * j) / n;
      serviceDoor(f, u + 0.5, w / n - 1, 3.36, M, 0xabaca6);
      f.box(u + 0.19, -0.54, 0.13, 1.5, 0.66, 0.14, red, M.PLAIN, true);
      f.panel(u + 0.1, 3.59, 0.36, 0.19, 0.06, white, M.PORCH_LAMP);
    }
  }
  const f = elevation(ctx, [116.12, 2130.68], [116.11, 2125.06]);
  f.door(0.62, 0, 1.18, 2.41);
  f.window(2.12, 0.68, 2.92, 1.73, 0.14, white, 3, 1);
  f.box(0.08, 3.04, 5.4, 1.18, 0.28, 0.29, red);
  f.label(0.23, 3.25, 5.1, 0.73, 0.31, 'HORNET EXPRESS');
  const post = elevation(ctx, [136, 2145.5], [136, 2140.5]);
  post.box(2.3, -1, 0.4, 7.24, 0.06, 0.42, red, M.PLAIN, true);
  post.box(0, 5.08, 5, 1.91, 0.12, 0.48, red, M.PLAIN, true);
  post.label(0.15, 6.07, 4.7, 0.74, 0.15, 'HORNET EXPRESS');
  post.label(0.51, 5.25, 3.98, 0.61, 0.15, 'TUNNEL WASH');
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const u = 2.5 + side * 0.25,
        y = 7.04 + 0.21 * i,
        v = u + side * (1.17 + i * 0.54);
      const pts = [post.p(u, y, 0.05), post.p(v, y + 0.35, 0.05), post.p(v, y + 0.52, 0.05), post.p(u, y + 0.16, 0.05)];
      post.face(side === 1 ? pts : pts.reverse(), red);
    }
}

function store(ctx) {
  if (!ctx.near) return;
  const f = elevation(ctx, [100.78, 2224.41], [115.55, 2224.26]);
  f.panel(0, -0.47, f.L, 1.23, 0.065, stone, ctx.mat.STONE);
  f.panel(6.19, 0.21, 2.31, 2.84, 0.096, brick, ctx.mat.BRICK);
  for (const u of [0, 13.77]) f.box(u, -0.7, 0.98, 5.23, 0.19, 0.22, brick, ctx.mat.BRICK);
  for (const u of [1.36, 3.83, 8.62, 11.09]) f.window(u, 0.75, 2.27, 1.86, 0.13, shadow, 2, 1, 0.27);
  f.door(6.53, 0.02, 1.58, 2.51);
  for (const u of [1.28, 3.75, 8.54, 11.01]) f.awning(u, 2.77, 2.39, blue);
  f.box(5.05, 3.19, 4.68, 1.24, 0.29, 0.3, blue);
  f.label(5.27, 3.55, 4.24, 0.71, 0.32, '7th Heaven');
  f.label(5.36, 3.27, 4.07, 0.21, 0.33, 'LIQUOR & GIFTS');
  for (let i = 0; i < 7; i++) f.box(i * 2.3 + 0.41, -0.38, 0.12, 1.34, 1.46, 0.12, yellow, ctx.mat.PLAIN, true);
  const side = elevation(ctx, [115.55, 2224.26], [115.39, 2209.62]);
  side.panel(0, -0.45, side.L, 1.21, 0.065, stone, ctx.mat.STONE);
  for (let i = 0; i < 3; i++) side.window(1.49 + i * 2.85, 0.75, 2.63, 1.86, 0.13, shadow, 2, 1, 0.31);
  side.awning(1.1, 2.77, 9, blue);
}

function toro(ctx) {
  const { mat: M } = ctx;
  const f = elevation(ctx, [133.16, 2304.25], [133.17, 2294.31]);
  f.box(0.31, 3.31, 9.3, 0.93, 2.96, 2.99, 0xd8b692, M.STUCCO, true);
  for (const u of [0.31, 4.68, 9.05]) {
    f.box(u, -0.9, 0.55, 4.25, 2.93, 0.53, shadow, M.PLAIN, true);
    f.box(u - 0.06, -0.89, 0.67, 2.22, 3, 0.67, stone, M.STONE, true);
  }
  if (!ctx.near) return;
  for (const [u, v] of [
    [0.85, 4.68],
    [5.23, 9.05],
  ]) {
    const base = (i) => 2.59 + 0.76 * Math.sin((Math.PI * i) / 12);
    const x = (i) => u + ((v - u) * i) / 12;
    for (let i = 0; i < 12; i++) {
      const a = x(i),
        b = x(i + 1),
        y = base(i),
        h = base(i + 1);
      f.face([f.p(a, y, 2.96), f.p(b, h, 2.96), f.p(b, 3.4, 2.96), f.p(a, 3.4, 2.96)], 0xd8b692, M.STUCCO, 0.31, 0.7);
      f.face([f.p(a, y, 2.97), f.p(b, h, 2.97), f.p(b, h + 0.12, 2.97), f.p(a, y + 0.12, 2.97)], ivory);
      f.face([f.p(a, y, 2.49), f.p(b, h, 2.49), f.p(b, h, 2.97), f.p(a, y, 2.97)], stone);
    }
  }
  f.panel(0, -0.66, f.L, 1.45, 0.041, stone, M.STONE);
  f.door(1.17, 0.01, 1.65, 2.51);
  for (let j = 0; j < 3; j++) f.arch(3.39 + j * 2.13, 0.79, 1.71, 2.13, 0.09, 0x253441, ivory);
  f.panel(0.31, 4.13, 9.3, 0.11, 2.98, shadow);
  f.label(2.1, 3.47, 5.72, 0.57, 3, 'EL TORO', '#aa2623');
  for (const facade of [
    elevation(ctx, [98.57, 2308.76], [122.44, 2308.76]),
    elevation(ctx, [133.17, 2294.31], [98.57, 2294.31]),
  ]) {
    facade.panel(0, -0.69, facade.L, 1.44, 0.04, stone, M.STONE);
    for (let i = 0; i < 6; i++) facade.arch(1 + i * 3.64, 0.75, 2.28, 2.37, 0.095, 0x37414b, ivory);
  }
  const sign = elevation(ctx, [125, 2300], [131, 2300]);
  sign.box(0, 5.69, 6, 1.7, 0.24, 0.48, ivory, M.PLAIN, true);
  sign.label(0.18, 5.87, 5.64, 1.3, 0.27, 'EL TORO', '#b82e21');
  elevation(ctx, [131, 2300], [125, 2300]).label(0.18, 5.87, 5.64, 1.3, 0.27, 'EL TORO', '#b82e21');
}

function fire(ctx) {
  if (!ctx.near) return;
  const { mat: M } = ctx;
  const f = elevation(ctx, [202.14, 2322.08], [236.23, 2321.78]);
  for (let j = 0; j < 7; j++) {
    const u = (f.L * j) / 7;
    serviceDoor(f, u + 0.46, f.L / 7 - 0.92, 4.66, M, 0xbba992);
    for (const x of [u + 0.25, u + f.L / 7 - 0.29]) f.box(x - 0.06, -1, 0.12, 2, 0.62, 0.12, red, M.PLAIN, true);
    f.box(u + 0.04, 4.16, 0.32, 0.25, 0.21, 0.22, white, M.PORCH_LAMP);
    f.label(u + 2.08, 5.23, 0.73, 0.65, 0.05, String(j + 1));
  }
  const east = elevation(ctx, [236.23, 2321.78], [236, 2294.78]);
  const wing = elevation(ctx, [232.68, 2294.82], [232.37, 2260.84]);
  for (const [wall, count] of [
    [east, 4],
    [wing, 8],
  ]) {
    for (let j = 0; j < count; j++) {
      const u = 1.17 + j * 4.18;
      wall.panel(u, 0.62, 1.61, 6.44, 0.063, shadow);
      for (let i = 0; i < 2; i++) wall.window(u + 0.04, 0.72 + 3.4 * i, 1.53, 2.8, 0.081, shadow, 2, 2, 0.21);
      wall.box(u - 0.06, 0.52, 1.73, 0.12, 0.22, 0.24, stone);
    }
  }
  east.window(18.44, 0.12, 7.71, 4.45, 0.11, shadow, 6, 4, 0.19);
  east.door(20.87, 0.1, 1.4, 2.59, 0.18);
  east.door(22.27, 0.1, 1.4, 2.59, 0.18);
  east.box(18, 3.06, 8.6, 0.27, 2.7, 2.72, shadow, M.METAL, true);
  east.label(17.08, 5.23, 9.45, 0.77, 0.085, 'FIRE DEPARTMENT');
  east.label(18.35, 6.16, 6.9, 0.52, 0.085, 'CHILLICOTHE');
}

function salon(ctx) {
  if (!ctx.near) return;
  const f = elevation(ctx, [81.48, 2327.55], [91.26, 2327.51]);
  for (const y of [0.56, 3.48]) for (const u of [0.72, 6.89]) f.window(u, y, 2.13, 1.65, 0.1, white, 3, 2);
  f.door(4.17, 0.02, 1.33, 2.28, 0.18, red);
  f.box(3.1, -0.54, 3.5, 0.57, 1.62, 1.64, stone, ctx.mat.CONCRETE, true);
  f.face([f.p(3.1, 2.41, 1.39), f.p(6.6, 2.41, 1.39), f.p(4.85, 3.62, 1.39)], red);
  for (const [u, y, v, h] of [
    [3.1, 2.41, 4.85, 3.62],
    [4.85, 3.62, 6.6, 2.41],
  ])
    f.face([f.p(u, y, 1.39), f.p(v, h, 1.39), f.p(v, h, -0.02), f.p(u, y, -0.02)], red);
  for (const u of [3.17, 6.41]) f.box(u, -0.71, 0.13, 3.21, 1.31, 0.13, white, ctx.mat.PLAIN, true);
  f.label(3.78, 2.5, 2.14, 0.51, 1.42, 'IMAGES');
  const e = elevation(ctx, [91.26, 2327.51], [91.24, 2321.28]);
  for (let i = 0; i < 15; i++) {
    const u = i * 0.325 + 0.08,
      y = i * 0.19;
    e.box(u, y - 0.07, 0.33, 0.15, 1.65, 1.49, red, ctx.mat.PLAIN, true);
    e.box(u, y, 0.058, 0.97, 1.64, 0.058, red, ctx.mat.PLAIN, true);
  }
  e.box(4.95, 2.56, 1.28, 0.18, 1.65, 1.49, red, ctx.mat.PLAIN, true);
  for (const u of [4.97, 6.13]) e.box(u, -0.75, 0.08, 4.43, 1.62, 0.08, red, ctx.mat.PLAIN, true);
  e.box(4.95, 3.65, 1.28, 0.075, 1.65, 0.09, red, ctx.mat.PLAIN, true);
  e.door(4.99, 2.74, 1.17, 2.24, 0.14, red);
  const side = elevation(ctx, [94.71, 2321.27], [94.67, 2309.82]);
  for (const u of [1.05, 4.76, 8.36]) side.window(u, 3.49, 1.93, 1.53, 0.1, white, 2, 2);
  side.box(0.56, 1.41, 5.82, 1.13, 0.19, 0.21, red);
  side.label(0.73, 1.63, 5.48, 0.69, 0.22, 'IMAGES SALON');
  for (const y of [-0.18, 0.98])
    e.face([e.p(0.08, y, 1.67), e.p(4.96, y + 2.85, 1.67), e.p(4.96, y + 3, 1.67), e.p(0.08, y + 0.15, 1.67)], red);
}

function shell(ctx, s) {
  const { mat: M, b, buf, top, near, floor } = ctx;
  const shape = b.poly.map((p) => new Vector2(...p));
  const poly = ShapeUtils.isClockWise(shape) ? b.poly : [...b.poly].reverse();
  const [tint, material] = {
    cherryBlock: [s.tint, M[s.material]],
    cherry: [0x904a40, M.VARIEGATED_BRICK],
    annex: [0x834d42, M.BRICK],
    temple: [0xc78b67, M.BRICK],
    locustRow: [s.tint, M.BRICK],
    civic: [s.tint, M.BRICK],
    square: [s.tint ?? masonry[s.i % 8], M.VARIEGATED_BRICK],
    wash: [brick, M.VARIEGATED_BRICK],
    fire: [0x884838, M.VARIEGATED_BRICK],
    heaven: [0xceae86, M.STUCCO],
    toro: [0xd4ae87, M.STUCCO],
    block: [0xd6d8d4, M.SIDING],
    images: [0x939398, M.BLOCK],
  }[s.kind];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      e = poly[(i + 1) % poly.length];
    const f = elevation(ctx, a, e);
    f.panel(0, -1.8, f.L, top + 1.8, 0, tint, material);
    if (near && s.kind !== 'block') f.box(0, top - 0.1, f.L, 0.13, 0.072, 0.21, steel);
  }
  if (s.kind === 'block') return;
  for (const indices of ShapeUtils.triangulateShape(shape, [])) {
    const tri = indices.reverse().map((i) => b.poly[i]);
    buf.face(
      tri.map(([x, z]) => [x, floor + top, z]),
      rgb(0x777777),
      M.MEMBRANE,
      tri,
    );
  }
}

export function buildWashingtonFront(buf, b, site, { ground, lod, style, mat }) {
  const signs = [],
    before = buf.triangles,
    start = buf.pos.length;
  const floor =
    (site.kind==='civic'||site.kind==='locustRow') ? (site.key==='hall'?civicFloor(ground):ground(...b.poly[site.i])+.033) :
    (site.kind === 'square' || site.cherry) && ground ? ground(site.x, site.z) + 0.045 : (b.roofParts?.[0]?.datum ?? ground(...b.poly[0]));
  const ctx = { buf, b, mat, signs, ground, near: lod !== 'far', top: site.height ?? b.height, floor };
  if (site.kind === 'civic') {
    shell(ctx,site);
    buildCivicFront(ctx,site,elevation);
  } else if (site.kind === 'locustRow') {
    shell(ctx,site);
    buildLocustRow(ctx,site,elevation);
  } else if (site.kind === 'washingtonSouth') buildSouthElevation(ctx,site,elevation);
  else if (site.kind === 'cherryBlock') {
    if (site.key !== 'bank') shell(ctx, site);
    buildCherryBlock(ctx, site, elevation);
  } else if (site.kind === 'bp' || site.kind === 'mfa') canopy(ctx, site.kind === 'bp');
  else {
    shell(ctx, site);
    const build = { square, block: blockOffice, wash, heaven: store, toro, images: salon, fire };
    if (site.cherry) buildCherryFront(ctx, site, elevation);
    else build[site.kind](ctx, site);
  }
  const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = start; i < buf.pos.length; i += 3)
    for (let k = 0; k < 3; k++) {
      bounds[k] = Math.min(bounds[k], buf.pos[i + k]);
      bounds[k + 3] = Math.max(bounds[k + 3], buf.pos[i + k]);
    }
  return {
    triangles: buf.triangles - before,
    signs,
    bounds,
    style,
    floor,
    warnings: [],
    eave: ctx.top,
    ridge: bounds[4] - floor,
    allowance: 3,
  };
}
