// Desktop 1350, 1353, 1354. Octagonal north tower with a lantern above the
// sash line and a round south bay. Use the mapped foundation and street grade;
// heights above the surviving eave are estimates from the street views.
import { elevation } from './washington-fronts.js';

const cream = 0xf4f0df,
  siding = 0xe8cf79,
  cornice = 0x574f76,
  roof = 0x787671;
const wood = 0xb9a587,
  iron = 0x393637,
  brick = 0x97533e,
  glass = 0x36435b;

function tower(ctx, f, u, d, r, octagon) {
  const { mat: M, near } = ctx;
  const n = octagon ? 8 : 16;
  const angle = (2 * Math.PI) / n;
  const xy = (i, rad) => [u + rad * Math.sin((i - 0.5) * angle), d + rad * Math.cos((i - 0.5) * angle)];
  const point = (i, y, rad) => {
    const [x, z] = xy(i, rad);
    return f.p(x, y, z);
  };
  const end = octagon ? 13.14 : 11.52;
  const base = octagon ? 9.61 : 7.47;
  for (let i = 0; i < n; i++) {
    const piece = (y, h, a, b, c, m = M.PLAIN) =>
      f.face(
        [point(i, y, a), point(i + 1, y, a), point(i + 1, y + h, b), point(i, y + h, b)],
        c,
        m,
        a * angle,
        Math.hypot(h, b - a),
      );
    piece(-0.45, 1.25, r, r, cream, M.BRICK);
    piece(0.8, 6.46, r, r, siding, M.SIDING);
    piece(3.88, 0.107, r + 0.11, r + 0.11, cream);
    if (octagon) {
      piece(3.98, 0.32, r + 0.13, r, roof, M.SHINGLE);
      piece(7.26, 0.44, r + 0.22, r - 0.12, roof, M.SHINGLE);
      piece(7.7, 1.85, r - 0.12, r - 0.12, siding, M.SIDING);
      piece(7, 0.17, r + 0.055, r + 0.055, cornice);
      piece(7.17, 0.11, r + 0.21, r + 0.21, cream);
    }
    const rim = octagon ? r - 0.12 : r;
    piece(base - 0.31, 0.2, rim + 0.045, rim + 0.045, cornice);
    piece(base - 0.11, 0.12, rim + 0.18, rim + 0.18, cream);
    piece(base, end - base - 0.18, rim + 0.245, 0.09, roof, M.SHINGLE);
    piece(end - 0.18, 0.13, 0.11, 0.046, cream);
    f.face([point(i, end - 0.05, 0.046), point(i + 1, end - 0.05, 0.046), f.p(u, end, d)], iron);
    if (!near || Math.cos(angle * i) < -0.24) continue;
    const chord = (rad) => {
      const world = (j) => {
        const [x, , z] = point(j, 0, rad);
        return [x, z];
      };
      return elevation(ctx, world(i), world(i + 1));
    };
    const w = chord(r);
    for (let j = 0; j < (octagon ? 3 : 1); j++) w.box(0.071 + (j * w.L) / 3, 7.06, 0.066, 0.128, 0.14, 0.16, cream);
    if (!octagon && i !== 0 && i !== 1 && i !== n - 1) continue;
    if (octagon && (i === 2 || i === n - 2)) continue;
    for (const y of [1.18, 4.67]) {
      const pad = octagon ? 0.113 : 0.017;
      w.window(pad, y, w.L - 2 * pad, 1.96, 0.067, cream, 1, 2, 0.34);
      w.box(pad - 0.052, y - 0.07, w.L - 2 * pad + 0.104, 0.098, 0.18, 0.19, cream);
      if (octagon) w.box(0, y - 0.21, 0.084, 2.42, 0.093, 0.106, cream);
    }
    if (!octagon) continue;
    const top = chord(rim);
    top.box(0.015, 7.67, 0.11, 1.78, 0.115, 0.125, cream);
    if (i === 0 || i === n - 1) {
      const width = top.L - 0.34;
      top.window(0.19, 7.73, width, 1.48, 0.076, cream, 1, 2, 0.14);
      top.panel(0.27, 8.49, width - 0.16, 0.61, 0.107, glass);
      for (const y of [8.56, 9.01]) top.panel(0.27, y, width - 0.16, 0.024, 0.12, cream);
      for (const x of [0.34, width - 0.08]) top.panel(x, 8.49, 0.022, 0.61, 0.12, cream);
    }
    for (const x of [0.025, top.L - 0.11]) top.box(x, 9.07, 0.073, 0.39, 0.18, 0.19, cornice);
    if (i === 0 || i === n - 1) {
      const apex = top.p(top.L / 2, 10.61, 0.21);
      const a = top.p(-0.08, base, 0.21),
        b = top.p(top.L + 0.08, base, 0.21);
      top.face([a, b, apex], cream);
      top.face(
        [top.p(0.07, base + 0.059, 0.226), top.p(top.L - 0.07, base + 0.059, 0.226), top.p(top.L / 2, 10.42, 0.226)],
        cornice,
      );
      top.face(
        [top.p(0.19, base + 0.081, 0.236), top.p(top.L - 0.19, base + 0.081, 0.236), top.p(top.L / 2, 10.29, 0.236)],
        siding,
      );
      const back = top.p(top.L / 2, 10.42, -0.82);
      top.face([a, apex, back], roof);
      top.face([b, back, apex], roof);
    }
  }
}

function porch(ctx, f) {
  const { mat: M, near } = ctx;
  const { box, p, panel, face } = f;
  box(2.35, 0.64, 11.48, 0.18, 2.63, 2.73, 0xa39c90, M.CONCRETE);
  box(2.37, -0.42, 11.45, 1.09, 2.57, 2.64, cream, M.BRICK);
  box(10.6, -0.39, 3.22, 1.18, 0, 6.12, cream, M.BRICK);
  box(2.19, 3.89, 11.82, 0.21, 2.86, 3.04, cream);
  box(11.43, 3.89, 2.58, 0.21, 0, 6.31, cream);
  face([p(2.19, 4.1, 2.86), p(14.01, 4.1, 2.86), p(14.01, 4.63, 0), p(2.19, 4.63, 0)], roof, M.SHINGLE, 11.82, 2.93);
  face([p(14.01, 4.1, 0), p(14.01, 4.1, -6.31), p(11.43, 4.63, -6.31), p(11.43, 4.63, 0)], roof, M.SHINGLE, 6.31, 2.7);
  for (const [x, z] of [
    [2.63, 2.59],
    [8.42, 2.59],
    [13.34, 2.59],
    [13.34, -1.55],
    [13.34, -5.71],
  ]) {
    box(x, 0.8, 0.37, 3.17, z, 0.37, cream, M.BRICK, true);
    if (!near) continue;
    for (const y of [0.82, 3.7]) box(x - 0.042, y, 0.454, 0.16, z + 0.05, 0.467, cream, M.PLAIN, true);
  }
  if (!near) return;
  // Mesh screen porch, bottom rail and the thin uprights visible from 1st.
  for (const y of [0.87, 2.13, 3.74]) {
    box(8.74, y, 4.66, 0.052, 2.49, 0.065, cream, M.PLAIN, true);
    box(13.41, y, 0.055, 0.052, 2.37, 8.1, cream, M.PLAIN, true);
  }
  for (let i = 1; i < 6; i++) box(8.74 + i * 0.765, 0.88, 0.042, 2.87, 2.49, 0.065, cream, M.PLAIN, true);
  for (let i = 1; i < 11; i++) box(13.41, 0.88, 0.053, 2.87, 2.37 - i * 0.732, 0.057, cream, M.PLAIN, true);
  for (const x of [2.94, 7.8]) box(x, 0.79, 0.47, 0.51, 2.45, 0.49, cream, M.BRICK, true);
  // Five stone treads and the parallel timber ramp are separate in 1353.
  for (let i = 0; i < 5; i++) box(4.84, -0.12, 1.55, 0.81 - i * 0.156, 2.94 + i * 0.305, 0.321, 0xc4b394, M.CONCRETE, true);
  const [wx, , wz] = p(7, 0, 5.93);
  const end = ctx.ground(wx, wz) - ctx.floor + 0.07;
  const ramp = (t, h = 0) => [0.815 + (end - 0.815) * t + h, 2.62 + 3.31 * t];
  for (let i = 0; i < 24; i++) {
    const a = ramp(i / 24),
      b = ramp((i + 0.995) / 24);
    face([p(6.43, ...b), p(7.63, ...b), p(7.63, ...a), p(6.43, ...a)], i % 3 ? wood : 0xc8b698, M.WOOD);
  }
  for (const x of [6.42, 7.6]) {
    face(
      [p(x, ...ramp(1, 0.082)), p(x + 0.054, ...ramp(1, 0.082)), p(x + 0.054, ...ramp(0, 0.082)), p(x, ...ramp(0, 0.082))],
      wood,
    );
    const v = [p(x, ...ramp(1, -0.13)), p(x, ...ramp(1, 0.082)), p(x, ...ramp(0, 0.082)), p(x, ...ramp(0, -0.13))];
    face(v, wood);
    face(v.reverse(), wood);
  }
  // Entry transom, diamond leadwork and coloured panels on the blue door.
  box(5.36, 0.8, 2.28, 2.91, 0.17, 0.19, cream);
  panel(5.51, 3.19, 1.98, 0.37, 0.192, glass);
  for (const x of [5.48, 7.13]) for (const y of [1.64, 2.12, 2.6]) panel(x, y, 0.37, 0.44, 0.195, glass);
  panel(5.95, 0.84, 1.09, 2.26, 0.205, 0x314869);
  panel(6.04, 1.92, 0.91, 1.09, 0.211, glass);
  for (const [y, n] of [
    [1.1, 2],
    [1.37, 3],
    [1.64, 2],
  ])
    for (let i = 0; i < n; i++) {
      const x = 6.035 + (0.93 * i) / n;
      panel(x, y, 0.93 / n - 0.034, 0.21, 0.218, cream);
      panel(x + 0.039, y + 0.037, 0.93 / n - 0.112, 0.135, 0.224, n === 3 ? brick : cornice);
    }
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const x = 6.16 + i * 0.217,
        y = 2.06 + j * 0.265;
      face([p(x - 0.1, y, 0.226), p(x, y - 0.126, 0.226), p(x + 0.1, y, 0.226), p(x, y + 0.126, 0.226)], 0x8e8a78);
    }
  box(6.46, 3.43, 0.04, 0.46, 1.57, 0.048, iron);
  box(6.31, 3.39, 0.35, 0.11, 1.72, 0.33, cream, M.PLAIN, true);
}

function garden(ctx, f) {
  const { mat: M } = ctx;
  const { p, face, box } = f;
  const grade = (u, d) => {
    const [x, , z] = p(u, 0, d);
    return ctx.ground(x, z) - ctx.floor;
  };
  for (const u of [4.36, 8.21]) {
    const y = grade(u, 6.03);
    for (const [h, w, length] of [
      [-0.09, 0.29, 0.21],
      [0.11, 0.19, 0.89],
      [1, 0.33, 0.085],
      [1.09, 0.23, 0.095],
      [1.185, 0.11, 0.093],
    ])
      box(u - w / 2, y + h, w, length, 6.03, w, iron, M.PLAIN, true);
  }
  for (const [u, d, r, h, col] of [
    [2.8, 4.95, 1.27, 1.85, 0x586c2e],
    [4.12, 4.96, 0.69, 1.62, 0x52602b],
    [9.22, 4.96, 1.32, 1.87, 0x596e2f],
    [11.9, 3.46, 0.74, 0.79, 0x677533],
    [-1.8, 3.48, 0.76, 1.48, 0x3d512d],
    [15.88, 3.73, 1, 1.06, 0x773c41],
    [18.18, 3.24, 0.81, 1.56, 0x57713a],
    [19.1, 1.93, 0.73, 1.25, 0x4e6934],
    [20.36, -1.87, 0.91, 1.53, 0x48682b],
    [21.44, -3.52, 0.95, 1.34, 0x6d7932],
  ]) {
    const y = grade(u, d);
    const ring = (k, i) => {
      i %= 10;
      const a = (i * Math.PI) / 5 + 0.14 * k,
        radius = r * [0.72, 1, 0.88, 0.47, 0.015][k] * (1 + 0.078 * Math.sin(i * 7 + k * 3 + u));
      return p(u + radius * Math.sin(a), y + h * [0.01, 0.39, 0.72, 0.94, 1][k], d + radius * Math.cos(a));
    };
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < 10; i++) {
        const a = ring(k, i),
          c = ring(k, i + 1),
          b = ring(k + 1, i + 1),
          e = ring(k + 1, i);
        face([a, c, b, e], col, M.LEAF);
        const t = 0.26 + 0.21 * Math.sin(5 * i + 3 * k);
        const leaf = (j, lift) =>
          a.map(
            (v, axis) =>
              (v * (1 - t) + c[axis] * t) * (1 - j) + (e[axis] * (1 - t) + b[axis] * t) * j + (axis === 1 ? lift : 0),
          );
        const sprig = leaf(0.82, 0.13);
        sprig[0] -= 0.114 * Math.cos(0.61 * i);
        sprig[2] += 0.114 * Math.sin(0.61 * i);
        face([a, leaf(0.27, 0.038), sprig], col, M.LEAF);
        face([leaf(0.24, 0.033), b, sprig], col, M.LEAF);
      }
    }
  }
}

export function buildLocustVictorian(buf, b, { ground, lod, style, mat: M }) {
  const floor = b.roofParts?.[0]?.datum ?? ground(...b.poly[2]);
  const ctx = { buf, mat: M, ground, floor, near: lod !== 'far', signs: [] };
  const start = buf.pos.length,
    before = buf.triangles;
  const [se, ne, nw, sw] = b.poly;
  const f = elevation(ctx, nw, sw);
  const { L, p, face, box } = f;
  const D = Math.hypot(ne[0] - nw[0], ne[1] - nw[1]);
  for (const wall of [f, elevation(ctx, sw, se), elevation(ctx, se, ne), elevation(ctx, ne, nw)]) {
    wall.panel(0, -0.64, wall.L, 1.45, 0, cream, M.BRICK);
    wall.panel(0, 0.81, wall.L, 6.59, 0, siding, M.SIDING);
    wall.box(0, 6.89, wall.L, 0.32, 0.11, 0.135, cornice);
    wall.box(-0.26, 7.21, wall.L + 0.52, 0.19, 0.32, 0.36, cream);
    if (!ctx.near) continue;
    for (const x of [0.02, wall.L - 0.164]) wall.box(x, 0.8, 0.141, 6.12, 0.092, 0.11, cream);
    for (let u = 0.21; u < wall.L; u += 0.34) wall.box(u, 7.12, 0.095, 0.093, 0.189, 0.113, cream);
    if (wall !== f)
      for (let u = 1.73; u < wall.L - 1.5; u += 3.43)
        for (const y of [1.33, 4.79]) wall.window(u, y, 1.12, 1.88, 0.08, cream, 1, 2);
  }
  const a = p(-0.35, 7.4, 0.35),
    c = p(L + 0.35, 7.4, 0.35),
    d = p(L + 0.35, 7.4, -D - 0.35),
    g = p(-0.35, 7.4, -D - 0.35);
  const front = p(L / 2, 10.68, -6.21),
    back = p(L / 2, 10.68, -D + 6.21);
  for (const v of [
    [a, c, front],
    [c, d, back, front],
    [d, g, back],
    [g, a, front, back],
  ])
    face(v, roof, M.SHINGLE, L, 7.1);
  box(L / 2 - 0.32, 9.86, 0.64, 1.45, -7.39, 0.71, brick, M.BRICK, true);
  box(L / 2 - 0.38, 11.28, 0.76, 0.14, -7.34, 0.81, wood, M.PLAIN, true);
  for (const y of [1.26, 4.7])
    for (const [u, width] of [
      [3.24, 1.29],
      [8.55, 1.03],
    ]) {
      f.window(u, y, width, 1.52, 0.1, cream, 1, 1);
      f.window(u, y + 1.53, width, 0.47, 0.089, cream, 1, 1, 0.12);
    }
  for (const u of [5.68, 6.57]) f.window(u, 4.7, 0.89, 2, 0.085, cream, 1, 2);
  tower(ctx, f, 1.09, 0.15, 1.91, true);
  tower(ctx, f, 10.65, 0.14, 1.25, false);
  porch(ctx, f);
  if (ctx.near) garden(ctx, f);
  const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = start; i < buf.pos.length; i += 3)
    for (let k = 0; k < 3; k++) {
      bounds[k] = Math.min(bounds[k], buf.pos[i + k]);
      bounds[k + 3] = Math.max(bounds[k + 3], buf.pos[i + k]);
    }
  return {
    triangles: buf.triangles - before,
    signs: [],
    bounds,
    style,
    floor,
    warnings: [],
    eave: 7.4,
    ridge: 13.14,
    allowance: 4,
  };
}
