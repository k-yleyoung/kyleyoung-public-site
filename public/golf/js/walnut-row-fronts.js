// The 400 block of Walnut. Local u runs left to right looking at a facade,
// d projects into the yard. All faces join the existing district buffers.
import { Color } from 'three';
const cream = 0xeeeae0,
  white = 0xf8f7f1,
  stone = 0xb0a492,
  gray = 0x85827c,
  iron = 0x393633;
const siding = 0xf6f3e9,
  slate = 0x7e8082,
  brick = 0x99523c;

function pitched(ctx, f, start, width, eave, peak, d, depth, paint, roof, over = 0.31) {
  const { p, face } = f,
    { mat: M } = ctx;
  const mid = start + width / 2,
    front = d + over,
    back = d - depth;
  const y = eave - ((peak - eave) * over) / (width / 2);
  const points = [
    [start - over, y],
    [mid, peak],
    [start + width + over, y],
  ];
  for (let i = 0; i < 2; i++) {
    const [a, h] = points[i],
      [b, k] = points[i + 1];
    const top = [p(a, h, front), p(b, k, front), p(b, k, back), p(a, h, back)];
    face(top, roof, M.SHINGLE, Math.hypot(a - b, h - k), depth + over);
    const under = top.map(([x, y, z]) => [x, y - 0.116, z]);
    face(under.slice().reverse(), cream);
    face([under[0], under[1], top[1], top[0]], white);
    face([under[2], under[3], top[3], top[2]], cream);
    const edge = i ? [under[1], under[2], top[2], top[1]] : [under[3], under[0], top[0], top[3]];
    face(edge, cream);
  }
  const triangle = (u, v, t) =>
    ctx.buf.face(
      [p(u, eave - 0.16, t), p(v, eave - 0.16, t), p(mid, peak - 0.09, t)],
      new Color(paint).toArray(),
      M.SIDING,
      [
        [0, 0],
        [width, 0],
        [width / 2, peak - eave],
      ],
    );
  triangle(start, start + width, d);
  triangle(start + width, start, back);
}

// Variable hip inset permits both the steep main roof and shallow returns.
function hip(ctx, f, u, w, y, peak, d, depth, inset, roof) {
  const { p, face, box } = f,
    { mat: M } = ctx;
  const ring = [
    [u, d],
    [u + w, d],
    [u + w, d - depth],
    [u, d - depth],
  ];
  const a = ring.map(([x, z]) => p(x, y, z));
  const b = ring.map(([x, z], i) => p(x + (i === 0 || i === 3 ? 1 : -1) * inset[0], peak, z + (i < 2 ? -1 : 1) * inset[1]));
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    face([a[i], a[j], b[j], b[i]], roof, M.SHINGLE, i % 2 ? depth : w, Math.hypot(peak - y, inset[i % 2 ? 0 : 1]));
  }
  face(b, roof, M.SHINGLE, w - inset[0] * 2, depth - inset[1] * 2);
  box(u, y - 0.137, w, 0.138, d, depth, cream, M.PLAIN, true);
}

function sash(ctx, f, u, y, w, h, d = 0.1, n = 1) {
  const { box, panel, rect, face } = f,
    { mat: M, near } = ctx;
  panel(u, y, w, h, d, cream);
  const stride = (w - 0.09) / n;
  for (let i = 0; i < n; i++) {
    const a = u + 0.065 + stride * i;
    face(rect(a, y + 0.077, stride - 0.045, h - 0.155, d + 0.024), [0.1, 0.2, 0.28 + (i % 3) * 0.061], M.GLASS);
    panel(a, y + h * 0.49, stride - 0.04, 0.043, d + 0.043, cream);
  }
  if (!near) return;
  box(u - 0.054, y - 0.09, w + 0.108, 0.1, d + 0.084, 0.17, cream);
  box(u - 0.033, y + h - 0.012, w + 0.066, 0.057, d + 0.046, 0.119, white);
}
function entry(ctx, f, u, y, d, colour) {
  const { panel, box } = f;
  panel(u - 0.59, y, 1.18, 2.29, d, cream);
  panel(u - 0.492, y + 0.03, 0.984, 2.17, d + 0.026, colour, ctx.mat.DOOR);
  if (!ctx.near) return;
  f.face(f.rect(u - 0.343, y + 1.12, 0.686, 0.874, d + 0.047), [0.2, 0.2, 0.22], ctx.mat.GLASS);
  box(u + 0.322, y + 0.92, 0.09, 0.09, d + 0.142, 0.12, 0xaa8855);
  box(u - 0.58, y - 0.046, 1.16, 0.076, d + 0.131, 0.2, stone);
}
function steps(ctx, f, u, w, y, d, n) {
  const [x, , z] = f.p(u, 0, d + n * 0.312);
  const bottom = (ctx.ground?.(x, z) ?? ctx.floor) - ctx.floor;
  const rise = Math.max(0.025, (y - bottom) / n);
  for (let i = 0; i < n; i++) {
    const h = y - (i + 1) * rise;
    f.box(u - w / 2, h - 0.56, w, 0.56, d + 0.312 * (i + 1), 0.324, i % 2 ? 0xb4aa99 : stone, ctx.mat.CONCRETE);
  }
  if (!ctx.near || n < 4) return;
  const x0 = u - w / 2 + 0.062;
  for (const j of [0, n - 1])
    f.box(x0, y - (j + 1) * rise - 0.062, 0.037, 0.99, d + 0.168 + 0.312 * j, 0.048, iron, ctx.mat.PLAIN, true);
  const q = (j, a) => f.p(x0, y - (j + 1) * rise + a, d + 0.168 + 0.312 * j);
  const rail = [q(0, 0.89), q(n - 1, 0.89), q(n - 1, 0.937), q(0, 0.937)];
  f.face(rail, iron);
  f.face(rail.reverse(), iron);
}
function chimney(ctx, f, u, d, y, h) {
  const { box } = f,
    M = ctx.mat;
  box(u, y, 0.68, h, d, 0.73, brick, M.VARIEGATED_BRICK, true);
  box(u - 0.064, y + h - 0.44, 0.81, 0.13, d + 0.067, 0.85, 0x78402f, M.BRICK, true);
  box(u - 0.048, y + h - 0.19, 0.77, 0.18, d + 0.051, 0.83, brick, M.BRICK, true);
  box(u - 0.097, y + h - 0.032, 0.874, 0.096, d + 0.094, 0.92, 0x66574a, M.PLAIN, true);
}
function porchPost(ctx, f, x, d, base, top) {
  const { box } = f;
  box(x - 0.083, base, 0.166, top - base, d + 0.083, 0.166, white, ctx.mat.PLAIN, true);
  if (!ctx.near) return;
  for (const [y, w, h] of [
    [base, 0.245, 0.13],
    [base + 0.155, 0.207, 0.051],
    [top - 0.18, 0.223, 0.122],
    [top - 0.096, 0.292, 0.096],
  ])
    box(x - w / 2, y, w, h, d + w / 2, w, cream, ctx.mat.PLAIN, true);
}
function lattice(ctx, f, u, v, deck, d) {
  const { panel, box } = f;
  box(u, -0.82, v - u, 0.82 + deck, d, 0.13, 0x594e45, ctx.mat.PLAIN, true);
  panel(u, 0.021, v - u, deck - 0.152, d + 0.017, cream, ctx.mat.LATTICE);
  box(u - 0.035, deck - 0.139, v - u + 0.07, 0.14, d + 0.06, 0.237, cream);
}
function basement(ctx, f, top = 0.35) {
  f.panel(0, -1.15, f.L, 1.15 + top, 0.024, 0x978e7f, ctx.mat.BLOCK);
}

function porchScreen(ctx, f, start, end, d, y, cap) {
  const { panel, box } = f,
    w = end - start;
  box(start, y, w, 0.643, d, 0.125, siding, ctx.mat.SIDING, true);
  box(start - 0.02, y + 0.625, w + 0.04, 0.071, d + 0.033, 0.19, cream, ctx.mat.PLAIN, true);
  if (!ctx.near) return;
  // Slender screens leave the siding and recessed doors visible.
  for (let i = 1; i < 14; i++) panel(start + (i * w) / 14, y + 0.7, 0.012, cap - y - 0.71, d - 0.086, 0x796f61);
  panel(start, y + 0.667, w, 0.061, d, white);
}
function lantern(ctx, f, u, y, d) {
  f.box(u - 0.093, y, 0.186, 0.241, d + 0.151, 0.156, iron);
  f.panel(u - 0.068, y + 0.034, 0.136, 0.173, d + 0.17, 0xecd6a9, ctx.mat.PORCH_LAMP);
}

// In 1148 and 1151 the gallery turns the entire south corner. Its final
// bay remains open to a second entry, steps and the walk beside the drive.
function gallery(ctx, f, left, right, edge, shrub) {
  const { L: w, p, box, face } = f,
    { mat: M, near } = ctx;
  const h = 7.07,
    deck = 0.84,
    roof = 0x979591;
  hip(ctx, f, -0.34, w + 0.68, h, 10.45, 0.39, 17.86, [5.1, 5.72], roof);
  pitched(ctx, f, 6.03, 5.79, h, 9.89, 0.61, 6.48, siding, roof, 0.37);
  pitched(ctx, right, 7.59, 5.94, h, 9.76, 0.48, 6.38, siding, roof, 0.34);
  pitched(ctx, left, 2.83, 5.7, h, 9.63, 0.29, 6.2, siding, roof);
  // The big stack stands at the front end of the hip's ridge, the smaller one behind it (5930, 1151).
  chimney(ctx, f, 4.9, -5.3, 9.4, 1.82);
  chimney(ctx, f, 7.53, -11.05, 8.9, 2.1);
  for (const side of [f, left, right]) {
    basement(ctx, side, 0.72);
    side.box(-0.18, h - 0.15, side.L + 0.36, 0.174, 0.38, 0.48, cream);
    side.box(0, h - 0.238, side.L, 0.09, 0.23, 0.27, white);
  }
  for (const [e, u, d] of [
    [f, 8.925, 0.61],
    [right, 10.56, 0.48],
  ]) {
    if (near) {
      e.arch(u - 0.372, 7.4, 0.744, 1.457, d + 0.08, 0x45464b, cream);
      e.panel(u - 0.337, 7.99, 0.674, 0.054, d + 0.119, white);
      e.box(u - 0.543, 7.283, 1.086, 0.13, d + 0.189, 0.22, cream);
    } else e.panel(u - 0.36, 7.35, 0.72, 1.3, d + 0.055, iron);
    e.box(u - 2.96, 6.94, 5.92, 0.139, d + 0.24, 0.63, white);
  }
  // Project the paired bays over both the side and street elevations.
  for (const [e, a, d] of [
    [f, 6.16, 0.54],
    [right, 7.8, 0.435],
  ]) {
    e.box(a, 3.97, 5.54, 3.052, d, d + 0.13, siding, M.SIDING, true);
    for (const offset of [1.01, 3.41]) sash(ctx, e, a + offset, 4.49, 1.032, 2.08, d + 0.072);
  }
  for (const a of [1.03, 4.09]) sash(ctx, f, a, 4.49, 1.09, 2.08, 0.087);
  for (const a of [1.32, 4.86]) sash(ctx, right, a, 4.47, 1.11, 2.06, 0.117);
  for (const a of [8.25, 10.86]) sash(ctx, right, a, 1.07, 1.39, 2.29, 0.119);
  for (const a of [3.14, 6.82, 11.61, 15.04]) for (const y of [1.12, 4.5]) sash(ctx, left, a, y, 1.06, 1.95);
  entry(ctx, f, 4.28, deck, 0.113, 0x56402f);
  entry(ctx, right, 5.57, deck, 0.129, 0x674a37);
  sash(ctx, f, 1.22, 1.45, 1.86, 1.72);
  sash(ctx, f, 7.37, 1.47, 1.96, 1.73);
  // Low hipped canopy with one bevelled corner.
  const outer = [
    [-0.22, 2.81],
    [w + 0.86, 2.81],
    [w + 2.58, 1.09],
    [w + 2.58, -7.28],
    [w, -7.28],
    [w, 0.01],
    [-0.22, 0.01],
  ];
  const inner = [
    [0.12, 0.01],
    [w - 0.14, 0.01],
    [w, -0.16],
    [w, -6.87],
  ];
  const cap = (q, y) => p(q[0], y, q[1]);
  for (let i = 0; i < 3; i++) {
    const a = outer[i],
      b = outer[i + 1];
    face(
      [cap(a, 3.72), cap(b, 3.72), cap(inner[i + 1], 4.25), cap(inner[i], 4.25)],
      roof,
      M.SHINGLE,
      Math.hypot(b[0] - a[0], b[1] - a[1]),
      2.84,
    );
  }
  face([cap(outer[0], 3.72), cap(inner[0], 4.25), cap(outer[6], 3.72)], roof);
  face([cap(outer[3], 3.72), cap(outer[4], 3.72), cap(inner[3], 4.25)], roof);
  const corner = edge(outer[1], outer[2]);
  const front = edge(outer[0], outer[1]),
    side = edge(outer[2], outer[3]);
  const end = edge(outer[6], outer[0]);
  lattice(ctx, end, 0, end.L, deck, -0.159);
  porchScreen(ctx, end, 0, end.L, -0.18, deck, 3.46);
  end.box(0, 3.48, end.L, 0.229, 0.015, 0.22, cream);
  for (const e of [front, corner, side]) {
    lattice(ctx, e, 0, e.L, deck, -0.166);
    e.box(0, 3.54, e.L, 0.166, 0.015, 0.27, white);
    e.box(0, 3.465, e.L, 0.086, -0.04, 0.21, cream);
  }
  box(-0.12, deck - 0.097, w + 0.9, 0.098, 2.69, 2.8, stone);
  box(w - 0.066, deck - 0.097, 2.59, 0.098, 1.09, 8.28, stone);
  face([p(w + 0.81, deck, 2.7), p(w + 2.51, deck, 1.01), p(w, deck, 1.01)], stone);
  box(-0.18, 3.46, w + 1, 0.11, 2.75, 2.81, cream);
  box(w - 0.06, 3.46, 2.56, 0.11, 1.11, 8.45, cream);
  face([p(w, 3.46, 1), p(w + 2.5, 3.46, 1), p(w + 0.82, 3.46, 2.73)], cream);
  const col = [0.37, 3.15, 5.83, 8.61, 11.18, front.L - 0.114];
  for (let i = 0; i < col.length; i++) {
    porchPost(ctx, front, col[i], -0.24, deck, 3.5);
    if (i && i !== 2) porchScreen(ctx, front, col[i - 1], col[i], -0.186, deck, 3.46);
  }
  porchScreen(ctx, corner, 0, corner.L, -0.18, deck, 3.46);
  for (const a of [0.16, 2.65, 5.24, side.L - 0.11]) porchPost(ctx, side, a, -0.235, deck, 3.5);
  porchScreen(ctx, side, 0.16, 2.65, -0.194, deck, 3.46);
  porchScreen(ctx, side, 2.65, 5.24, -0.194, deck, 3.46);
  steps(ctx, front, 4.55, 2.33, deck, 0.01, 5);
  steps(ctx, side, 6.78, 2.38, deck, 0.02, 5);
  if (!near) return;
  lantern(ctx, f, 5.22, 2.82, 0.14);
  lantern(ctx, right, 6.49, 2.86, 0.14);
  for (const a of [0.45, 0.98, 1.58]) shrub(ctx, side, a, 0.68, 0.57);
  shrub(ctx, front, -0.11, 0.14, 0.53);
  for (const a of [0.068, w - 0.18]) box(a, 0.23, 0.115, 6.78, 0.171, 0.158, white);
  for (let i = 0; i < 3; i++) box(4.83 + i * 0.61, 9.31, 0.29, 0.112, -4.59, 0.28, 0x625f59, M.PLAIN, true);
}

// Twin entrances, matching walks and squared hedges in 1152–56.
function twins(ctx, f, left, right, ramps, shrub) {
  const w = f.L,
    y = ctx.top,
    deck = ramps ? 0.44 : 0.34,
    paint = ramps ? 0xa1957e : 0xe2dccb,
    rail = 0x8f8272,
    roof = 0x9b948a;
  pitched(ctx, right, 0, 15.9, y, ramps ? 5.71 : 5.54, 0.08, w + 0.25, paint, roof, 0.43);
  basement(ctx, f, deck);
  for (const a of [4.17, w - 6.33]) {
    if (ramps) for (const x of [a - 0.1, a + 1.24]) sash(ctx, f, x, 0.86, 1.02, 1.62, 0.116);
    else sash(ctx, f, a, 0.93, 2.16, 1.51, 0.116, 2);
    if (!ramps) for (const x of [a - 0.43, a + 2.17]) f.panel(x, 0.94, 0.43, 1.48, 0.158, 0x3c4e43, ctx.mat.LOUVER);
  }
  for (const side of [left, right]) {
    for (const a of [3.12, 10.53]) sash(ctx, side, a, 0.94, 0.93, 1.57);
    side.box(0.11, -0.036, 0.122, y, 0.16, 0.16, cream);
  }
  for (const sign of [-1, 1]) {
    const center = sign < 0 ? 1.97 : w - 1.97;
    // The door stands toward the middle of the house in each porch.
    entry(ctx, f, center - sign * 0.62, deck, 0.13, cream);
    const depth = ramps ? 2.27 : 1.32;
    if (ramps) pitched(ctx, f, center - 1.91, 3.82, 2.78, 3.66, depth, 3.54, paint, roof, 0.18);
    else f.box(center - 1.72, 2.83, 3.44, 0.116, depth + 0.19, depth + 0.22, cream);
    f.box(center - 1.73, -1, 3.46, deck + 1, depth, depth, ramps ? 0x8b7263 : stone, ramps ? ctx.mat.BLOCK : ctx.mat.CONCRETE, true);
    for (const u of [center - 1.63, center + 1.63])
      f.box(u, deck, 0.088, 2.79 - deck, depth - 0.043, 0.096, iron, ctx.mat.PLAIN, true);
    if (!ctx.near) continue;
    const outside = center + sign * 1.54;
    lantern(ctx, f, center + sign * 0.52, 2.19, 0.116);
    f.box(center + sign * 0.98 - 0.23, 1.26, 0.45, 0.186, 0.24, 0.21, white);
    const length = ramps ? 5.1 : 0.93;
    for (let i = 0; i <= Math.round(length / 0.174); i++) {
      const t = i / Math.round(length / 0.174),
        u = outside - sign * length * t,
        top = deck + 0.87 - (ramps ? 0.26 * t : 0);
      f.box(u, deck - 0.35, 0.05, top + 0.35 - deck, depth, 0.048, rail, ctx.mat.PLAIN, true);
    }
    const end = outside - sign * length;
    const v = [
      f.p(outside, deck + 0.87, depth),
      f.p(end, deck + (ramps ? 0.61 : 0.87), depth),
      f.p(end, deck + (ramps ? 0.69 : 0.95), depth),
      f.p(outside, deck + 0.95, depth),
    ];
    f.face(v, rail);
    f.face(v.reverse(), rail);
    if (ramps) {
      const a = center - sign * 1.73;
      const ramp = [f.p(a, deck, depth), f.p(end, 0.14, depth), f.p(end, 0.14, 0.31), f.p(a, deck, 0.31)];
      f.face(sign > 0 ? ramp.reverse() : ramp, stone);
      f.box(Math.min(a, end), -0.52, Math.abs(a - end), 0.66, depth, depth, stone);
    } else steps(ctx, f, center, 1.41, deck, depth, 2);
    shrub(ctx, f, center - sign * 2.83, depth + 0.34, 0.54);
  }
}

function garage(ctx, f, u, w, y = 0) {
  f.panel(u, y - 0.47, w, 2.98, 0.11, cream);
  f.panel(u + 0.1, y - 0.43, w - 0.2, 2.85, 0.136, 0xdcd6c6, ctx.mat.SECTIONAL_GARAGE);
  if (ctx.near) f.box(u - 0.045, y + 2.46, w + 0.09, 0.11, 0.25, 0.26, white);
}

function brickPair(ctx, f, left, right, west) {
  const w = f.L,
    y = ctx.top,
    center = w / 2;
  const roof = west ? 0x726c64 : 0x996e5b;
  pitched(ctx, right, 0, west ? 12 : 15.61, y, west ? 5.47 : 5.74, 0.08, w + 0.16, 0xcdbda6, roof, 0.43);
  if (west) pitched(ctx, right, -0.13, 12.1, y + 0.16, 5.86, -center + 3.79, 7.56, cream, roof, 0.32);
  const base = west ? 0.09 : 0.11;
  f.panel(center - 3.74, -0.82, 7.48, y + 0.82, 0.05, 0xcebeaa, ctx.mat.SIDING);
  for (const a of [center - 3.54, center + 0.115]) garage(ctx, f, a, 3.41, base);
  for (const side of [left, right]) {
    if (west || side === right) for (const a of [3.1, 7.7]) sash(ctx, side, a, 1.01, 1.21, 1.44);
    else {
      // The south wall has a white door over a low wooden deck, and one window.
      entry(ctx, side, 6.3, 0.3, 0.05, white);
      sash(ctx, side, 7.55, 0.85, 1.0, 1.55);
      side.box(4.7, -0.7, 3.4, 0.98, 2.3, 2.3, 0x8a5a40, ctx.mat.WOOD, true);
    }
  }
  for (const sign of [-1, 1]) {
    const start = sign < 0 ? 0 : center + 3.74;
    const span = center - 3.74;
    f.box(start, -0.84, span, y + 0.84, 0.55, 0.603, west ? 0xad6d51 : 0xb98a72, ctx.mat.VARIEGATED_BRICK);
    // The east house has one street door, right of its garages; the left half is brick around its window.
    const door = center + sign * 4.48, blank = !west && sign < 0;
    if (!blank) {
      entry(ctx, f, door, 0.29, 0.65, cream);
      steps(ctx, f, door, 1.32, 0.29, 0.58, 2);
    }
    if (west) sash(ctx, f, sign < 0 ? 0.48 : w - 3.03, 0.92, 2.52, 1.67, 0.64, 3);
    else sash(ctx, f, blank ? 2.05 : w - 2.75, blank ? 0.62 : 0.95, 1.85, blank ? 1.85 : 1.6, 0.64, 3);
    if (!ctx.near) continue;
    lantern(ctx, f, door + sign * 0.78, 2.12, 0.63);
    f.box(door + sign * 0.82 - 0.16, 1.06, 0.32, 0.186, 0.77, 0.22, cream);
  }
}
function cottage(ctx, f, left, right, shrub, edge) {
  const w = f.L,
    deck = 0.73,
    navy = 0x6b7379,
    slate = 0x82867b,
    black = 0x2c2c2f;
  pitched(ctx, f, 2.85, w - 2.85, 4.03, 7.01, 0.14, 14.83, navy, slate, 0.28);
  pitched(ctx, left, -4.4, 10.71, 4.03, 6.93, -2.25, 8.25, navy, slate, 0.32);
  chimney(ctx, f, 6.54, -5.46, 5.68, 1.84);
  right.box(3.95, 3.15, 10.75, 0.136, 2.48, 0.27, cream);
  for (const u of [4.04, 14.45]) right.box(u, 0.12, 0.14, 3.96, 2.47, 0.27, cream);
  // The south strip of the outline is an open porch, not a room (5870): the east wing's front and south wall, and the wall under the south gable.
  const wing = edge([2.85, 0], [w, 0]), recess = edge([2.85, -7.95], [2.85, 0]), south = edge([2.2, -14.75], [2.2, -7.95]), porch = edge([0, -7.95], [0, 0]);
  for (const wall of [wing, recess, south, right]) {
    wall.box(0, 3.18, wall.L, 0.123, 0.151, 0.158, cream);
    wall.box(0.017, 0.023, 0.115, 3.99, 0.155, 0.18, cream);
    wall.box(wall.L - 0.14, 0.023, 0.116, 3.99, 0.155, 0.18, cream);
  }
  sash(ctx, f, 4.33, 0.923, 2.21, 2.16, 0.125, 3);
  for (const u of [3.9, 6.6]) f.panel(u, 0.95, 0.38, 2.1, 0.15, black, ctx.mat.LOUVER);
  // Black band between the white mouldings at the foot of the gable.
  f.box(2.95, 3.36, w - 2.98, 0.62, 0.13, 0.12, black);
  sash(ctx, f, 4.93, 4.36, 1.07, 1.54, 0.19);
  sash(ctx, right, 8.66, 4.36, 1.22, 1.56, 2.46);
  for (const u of [1.51, 5.06, 8.08, 11.61]) sash(ctx, right, u, 1.05, 1.01, 1.95, u > 4 ? 2.46 : 0.126);
  // Porch along the wing: deck, hipped roof on white posts, two brown rails, two doors and the steps at its east end.
  porch.box(0, -0.53, 7.95, deck + 0.53, 0, 2.85, navy, ctx.mat.WOOD);
  const eave = [porch.p(-0.45, 3.1, 0.38), porch.p(8.2, 3.1, 0.38), porch.p(8.2, 3.1, -2.85), porch.p(-0.45, 3.1, -2.85)], ridge = [porch.p(1.9, 4.02, -2.8), porch.p(6, 4.02, -2.8)];
  porch.face([eave[0], eave[1], ridge[1], ridge[0]], slate, ctx.mat.SHINGLE, 8.6, 3.3);
  porch.face([eave[1], eave[2], ridge[1]], slate, ctx.mat.SHINGLE, 3.2, 2.3);
  porch.face([eave[3], eave[0], ridge[0]], slate, ctx.mat.SHINGLE, 3.2, 2.3);
  porch.box(-0.42, 2.92, 8.6, 0.18, 0.35, 3.15, white, ctx.mat.PLAIN, true);
  for (const x of [0.14, 5.65]) porchPost(ctx, porch, x, -0.14, deck, 2.93);
  for (const y of [1.08, 1.5]) porch.box(0.2, y, 5.4, 0.075, -0.1, 0.06, 0x5a463d, ctx.mat.WOOD, true);
  entry(ctx, recess, 2.1, deck, 0.09, 0x3b3a3d);
  entry(ctx, recess, 5.9, deck, 0.09, 0xb99a63);
  steps(ctx, porch, 6.85, 1.7, deck, 0, 5);
  // Three-sided bay under the south gable: a wide front and two canted sides, tall sashes between white boards.
  const plan = [[2.9, 0], [3.75, 1.05], [5.25, 1.05], [6.1, 0]], at = ([u, d]) => [2.2 - d, -14.75 + u];
  for (let i = 0; i < 3; i++) {
    const side = edge(at(plan[i]), at(plan[i + 1])), n = i === 1 ? 1 : 0;
    side.panel(0, -0.8, side.L, 4.2, 0, navy, ctx.mat.SIDING);
    side.panel(0, -0.8, side.L, 1.0, 0.03, 0x8a857b, ctx.mat.BLOCK);
    side.box(0, 0.62, side.L, 0.12, 0.05, 0.05, white);
    sash(ctx, side, 0.16 + n * 0.08, 0.86, side.L - 0.32 - n * 0.16, 2.1, 0.03);
    for (const x of [0, side.L - 0.12]) side.box(x, 0.2, 0.12, 3.15, 0.05, 0.05, white);
    side.box(-0.1, 3.3, side.L + 0.2, 0.14, 0.2, 0.2, cream);
    side.face([side.p(-0.14, 3.44, 0.22), side.p(side.L + 0.14, 3.44, 0.22), south.p(4.5, 4.3, 0.05)], slate, ctx.mat.SHINGLE, side.L, 1.6);
  }
  sash(ctx, left, 0.42, 4.5, 1.06, 1.35, -2.2);
  if (!ctx.near) return;
  for (let i = 0; i < 6; i++) shrub(ctx, f, 3.98 + i * 0.57, 0.7, 0.69);
  for (const x of [1.5, 3.6]) shrub(ctx, porch, x, 1.0, 0.52);
  left.box(7.42, 4.37, 1.66, 1.54, -3.32, 2.05, navy, ctx.mat.SIDING, true);
  left.box(7.33, 5.89, 1.84, 0.11, -3.23, 2.28, cream);
  sash(ctx, left, 7.62, 4.63, 1.25, 1.11, -3.21);
}
function ranch(ctx, f, left, right, shrub) {
  pitched(ctx, right, 0, 10.78, 3.08, 5.17, 0.16, f.L + 0.29, 0xf0efe9, 0x8a6a5a, 0.38);
  sash(ctx, f, 1.27, 0.85, 1.11, 1.77);
  for (const u of [0.83, 2.45]) f.panel(u, 0.87, 0.398, 1.73, 0.17, 0x41323a, ctx.mat.LOUVER);
  entry(ctx, f, 3.78, 0.43, 0.114, cream);
  steps(ctx, f, 3.78, 1.52, 0.43, 0.28, 3);
  f.box(5.35, -0.55, 3.93, 1.87, 0.29, 0.31, brick, ctx.mat.VARIEGATED_BRICK);
  sash(ctx, f, 5.55, 1.32, 3.52, 1.24, 0.129, 3);
  garage(ctx, f, 9.65, 2.98);
  for (let i = 0; i < 4; i++) f.panel(9.98 + i * 0.62, 1.42, 0.46, 0.3, 0.165, 0x2c3036);
  for (const e of [left, right]) for (const u of [3.7, 7.5]) sash(ctx, e, u, 1.13, 1.04, 1.32);
  if (!ctx.near) return;
  f.box(4.39, 1.38, 0.38, 0.27, 0.27, 0.29, iron);
  lantern(ctx, f, 4.58, 2.21, 0.121);
  shrub(ctx, f, 2.26, 1.14, 0.687);
}

export function buildWalnutRow(ctx, site, elevation, shrub) {
  const p = ctx.b.poly,
    model = site.model;
  // The LiDAR replacement has a different vertex order than the old tile.
  const [a, b, depth] = {
    gallery: [1, 2, 17.38],
    yellow: [1, 2, 15.16],
    ramps: p.length === 6 ? [4, 3, 15.89] : [0, 1, 16.13],
    brick: [1, 2, 15.61],
    ranch: [0, 1, 10.78],
    indigo: [5, 6, 10.42],
    hip: [0, 1, 25.57],
    double: p.length === 10 ? [8, 7, 12] : [6, 7, 10.7],
  }[model];
  const f = elevation(ctx, p[a], p[b]);
  function edge([u, d], [v, t]) {
    const [x, , z] = f.p(u, 0, d),
      [j, , k] = f.p(v, 0, t);
    return elevation(ctx, [x, z], [j, k]);
  }
  const l = edge([0, -depth], [0, 0]),
    r = edge([f.L, 0], [f.L, -depth]);
  switch (model) {
    case 'gallery':
      return gallery(ctx, f, l, r, edge, shrub);
    case 'yellow':
    case 'ramps':
      return twins(ctx, f, l, r, model === 'ramps', shrub);
    case 'brick':
    case 'double':
      return brickPair(ctx, f, l, r, model === 'double');
    case 'indigo':
      return cottage(ctx, f, l, r, shrub, edge);
    case 'ranch':
      return ranch(ctx, f, l, r, shrub);
    case 'hip':
      // Photo 5869: two single windows in the street end, the porch round the south corner on a white post.
      hip(ctx, f, -0.34, f.L + 0.68, 2.96, 4.64, 0.37, 26.25, [5.07, 5.06], slate);
      for (const x of [2.3, 5.75]) sash(ctx, f, x, 1.02, 1.02, 1.42);
      for (const e of [l, r]) for (const x of [3.79, 8.84, 14.13, 20.06]) sash(ctx, e, x, 1.14, 1.17, 1.31);
      entry(ctx, l, l.L - 3.1, 0.32, 0.12, cream);
      hip(ctx, l, l.L - 5.2, 5.2, 2.74, 3.14, 1.55, 1.7, [1.6, 1.2], slate);
      for (const x of [l.L - 5, l.L - 0.14]) porchPost(ctx, l, x, 1.32, -0.24, 2.69);
  }
}
