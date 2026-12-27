// Street-level details for the Cherry survey. Like the Washington facades,
// these draw into the existing static district buffers, with no new textures.
import { Color } from 'three';
import { buildWalnutRow } from './walnut-row-fronts.js';
import { tellerIslands } from './cherry-corridor.js';

const pale = 0xe7e5d8,
  ivory = 0xdad3c3,
  coal = 0x22262a,
  cement = 0xb2aa95,
  green = 0x537864;
const glass = (e, m, u, y, w, h, d = 0.08, t = 0.25) => e.face(e.rect(u, y, w, h, d), [0.1, 0.1, t], m.GLASS);

// The front, the roof planes and the barge boards all meet on the same line.
// Returns on small porch roofs are open for the posts below.
function gable(ctx, e, start, end, y, rise, d, depth, paint, tint, metal = false) {
  const { mat: M } = ctx,
    { face, p } = e;
  const mid = (start + end) / 2,
    w = end - start;
  const front = [p(start, y, d), p(end, y, d), p(mid, y + rise, d)];
  ctx.buf.face(front, new Color(paint).toArray(), metal ? M.METAL : M.SIDING, [
    [0, 0],
    [w, 0],
    [mid - start, rise],
  ]);
  if (depth > 5)
    face(
      [p(end, y, d - depth), p(start, y, d - depth), p(mid, y + rise, d - depth)],
      paint,
      metal ? M.METAL : M.SIDING,
      w,
      rise,
    );
  for (const [u, v, a, b] of [
    [start, mid, y, y + rise],
    [mid, end, y + rise, y],
  ]) {
    face(
      [p(u, a, d + 0.06), p(v, b, d + 0.06), p(v, b, d - depth), p(u, a, d - depth)],
      tint,
      metal ? M.METALROOF : M.SHINGLE,
      Math.hypot(v - u, b - a),
      depth,
    );
    face(
      [p(u, a - 0.13, d + 0.06), p(v, b - 0.13, d + 0.06), p(v, b, d + 0.06), p(u, a, d + 0.06)],
      metal ? 0x636e78 : pale,
    );
  }
}

// Walls of the dental office: full height under the front gable and along the south, lower toward Calhoun Street behind it (6225).
export const dentistryParts = (p) => [
  [[p[3], p[4], p[5], [19.42, p[5][1]]], 4.46],
  [[[p[0][0], 1567.5], [19.42, 1567.5], [19.42, p[5][1]], p[0]], 4.46],
  [[[10.6, p[2][1]], p[2], [19.41, 1567.5], [10.6, 1567.5]], 3.3],
  [[p[1], [10.6, p[1][1]], [10.6, 1562.2], [p[1][0], 1562.2]], 1.75],
  [[[p[1][0], 1562.2], [10.6, 1562.2], [10.6, 1567.5], [p[0][0], 1567.5]], 3.4],
];
function dentistry(ctx, e, side, edge) {
  const { mat: M, near } = ctx;
  const { L, p, face, panel, box, label } = e;
  const blue = 0x8798b2;
  gable(ctx, e, 0, L, 4.46, 2.07, 0.035, 18.4, blue, 0x9aa7b6, true);
  // Behind it the south slope runs on; the north slope is bright blue steel falling to a lower eave, with a lean-to over the back rooms.
  const sky = 0x7fb2d0, m = L / 2, north = (d) => p(L + 1.15, 3.3, d);
  face([p(0, 4.46, -18.3), p(m, 6.53, -18.3), p(m, 6.53, -34.3), p(0, 4.46, -34.3)], 0xc9cdd2, M.METALROOF, 7.4, 16);
  face([p(m, 6.53, -18.3), north(-18.3), north(-34.3), p(m, 6.53, -34.3)], sky, M.METALROOF, 8.9, 16);
  face([p(L + 1.15, 3.3, -34.3), p(0, 4.46, -34.3), p(m, 6.53, -34.3)], blue, M.METAL, L, 2);
  const back = edge([19.41, 1559.43], [3.42, 1559.56]);
  back.face([back.p(8.8, 1.62, 0.45), back.p(16.4, 1.62, 0.45), back.p(16.4, 3.3, -2.6), back.p(8.8, 3.3, -2.6)], sky, M.METALROOF, 7.6, 3.3);
  back.box(8.8, 1.5, 7.6, 0.14, 0.5, 0.5, pale);
  back.panel(8.8, 3.2, 7.2, 1.15, -2.6, 0x5f93b6, M.METAL);
  if (near) {
    back.box(0, 3.2, 8.8, 0.13, 0.12, 0.12, pale);
    for (const [u, y, w, h] of [[3.4, 0.05, 0.75, 2.15], [5.1, 1.1, 0.7, 1.1], [6.8, 0.1, 0.95, 2.2], [10.5, 0.1, 0.65, 1.35], [11.6, 0.85, 1.05, 0.55], [13.1, 0.85, 1.05, 0.55], [14.6, 0.85, 1.05, 0.55]]) back.window(u, y, w, h, 0.05, pale, 1, 1, 0.3);
    back.panel(9.7, -0.45, 0.8, 1.95, 0.05, 0x86a3c6, M.DOOR);
  }
  panel(0, 4.04, L, 0.43, 0.09, blue, M.METAL);
  // Miter the shake roof around the glass corner, including its soffit.
  const overhang = 1.24;
  const a = p(0, 2.81, overhang),
    b = p(L + overhang, 2.81, overhang),
    c = p(L + overhang, 2.81, -18.22);
  const t = p(L, 4.12, 0);
  face([a, b, t, p(0, 4.12, 0)], 0x574e48, M.SHINGLE, L, 1.8);
  face([b, c, p(L, 4.12, -18.22), t], 0x524946, M.SHINGLE, 18.22, 1.8);
  box(0, 2.67, L + overhang, 0.15, overhang, overhang, ivory);
  side.box(0, 2.67, 18.25, 0.15, overhang, overhang, ivory);
  face([p(0, 2.81, 0), a, p(0, 4.12, 0)], blue, M.METAL, 1.2, 1.31);
  box(L - 2.22, -0.25, 0.2, 2.93, 1.12, 0.2, pale, M.PLAIN, true);
  for (const [f, u, w, n] of [
    [e, 0.36, 4.12, 2],
    [e, 6.99, 5.32, 3],
    [e, 13.57, L - 13.57, 1],
    [side, 0, 2.25, 1],
  ]) {
    f.panel(u, 0.61, w, 2.05, 0.1, pale);
    for (let i = 0; i < n; i++) glass(f, M, u + 0.033 + (i * w) / n, 0.66, w / n - 0.066, 1.96, 0.12, 0.2);
    if (near) f.box(u, 0.54, w, 0.079, 0.164, 0.18, ivory);
  }
  for (const u of [4.48, 12.31]) {
    e.door(u, 0.12, 1.26, 2.11, 0.115, pale);
    panel(u, 2.23, 1.26, 0.42, 0.115, pale);
    glass(e, M, u + 0.08, 2.28, 1.1, 0.31, 0.134);
  }
  box(8.06, 3.21, 2.97, 1.21, 1.27, 0.15, coal, M.PLAIN, true);
  if (!near) return;
  panel(8.08, 3.23, 2.93, 1.17, 1.281, pale);
  panel(8.16, 3.31, 2.77, 1.01, 1.29, coal);
  label(8.18, 3.82, 2.73, 0.41, 1.31, 'SUTTON DENTISTRY');
  label(9.14, 3.46, 0.83, 0.28, 1.31, 'D.D.S.');
  for (const u of [8.31, 10.13]) {
    panel(u, 3.61, 0.68, 0.021, 1.31, pale);
    box(u + 0.26, 2.86, 0.037, 0.43, 1.16, 0.68, ivory, M.PLAIN, true);
  }
  // Pale vertical blinds drawn behind the left glazing and hand-painted
  // window graphics on the right. Leave the door sightlines clear.
  for (const [u, w] of [[0.46, 0.95], [1.55, 0.8], [2.55, 0.5], [3.45, 0.9]]) for (let i = 0; i < 3; i++) panel(u + (i * w) / 3, 0.72, w / 3, 1.84, 0.128, i % 2 ? 0xb7bab4 : 0xc6c9c3);
  for (const [u, texts, colors] of [
    [7.17, ['Sutton', 'Dentistry', 'Entrance'], ['#db5855', '#f1b4b1', '#e3cccc']],
    [9.55, ['Rock', 'Paper', 'Scissors'], ['#8974fe', '#ffa56a', '#8ed060']],
  ]) {
    texts.forEach((name, i) => label(u, 1.96 - i * 0.43, 1.55, 0.35, 0.156, name, colors[i]));
  }
  box(L / 2 - 0.41, 4.89, 0.82, 0.91, 0.105, 0.12, blue);
  panel(L / 2 - 0.35, 4.95, 0.7, 0.79, 0.122, 0x39455c);
  for (let i = 0; i < 10; i++) panel(L / 2 - 0.35, 4.97 + i * 0.078, 0.7, 0.036, 0.145, blue);
  // Small sashes high in both long brick walls (6225, 5881).
  for (const [u, w] of [[6.2, 0.5], [8.7, 0.5], [10.7, 0.5], [14.8, 0.45]]) side.window(u, 1.55, w, 0.95, 0.05, pale, 1, 2, 0.24);
  const south = edge([3.54, 1574.83], [37.82, 1574.55]);
  for (const u of [17.3, 20.1, 24, 27.1, 30.1, 32.75]) {
    south.window(u, 0.5, 0.62, 1.1, 0.04, 0x4b4540, 1, 2, 0.3);
    south.box(u - 0.05, 0.4, 0.72, 0.1, 0.07, 0.07, 0x7c463b, M.BRICK);
  }
  side.door(13.7, 0.13, 1.1, 2.11, 0.093, ivory);
}

function accounts(ctx, e, side, edge) {
  const { p, face, L, box } = e,
    { mat: M, near } = ctx;
  const w = side.L;
  const tan = 0x6f655d,
    wood = 0x693932;
  // Hipped shingle roof and dark soffit.
  box(-0.5, 2.66, L + 1, 0.19, 0.52, w + 1, 0x615a4d, M.PLAIN, true);
  const roof = [p(-0.5, 2.85, 0.52), p(L + 0.5, 2.85, 0.52), p(L + 0.5, 2.85, -w - 0.48), p(-0.5, 2.85, -w - 0.48)];
  const a = p(w / 2, 4.63, -w / 2),
    b = p(L - w / 2, 4.63, -w / 2);
  face([roof[0], roof[1], b, a], tan, M.SHINGLE, L, 5.7);
  face([roof[1], roof[2], b], tan, M.SHINGLE, w, 5.7);
  face([roof[2], roof[3], a, b], tan, M.SHINGLE, L, 5.7);
  face([roof[3], roof[0], a], tan, M.SHINGLE, w, 5.7);
  for (const [wall, u, y, width] of [
    [e, 0.65, 1.57, 1.65],
    [e, 4.44, 0.94, 1.68],
    [e, 8.41, 0.94, 1.63],
    [e, 11.41, 1.57, 1.41],
    [side, 1.35, 1, 2.2],
    [side, w - 2.32, 1.59, 1.45],
  ]) {
    wall.panel(u, y, width, 2.52 - y, 0.036, ivory);
    glass(wall, M, u + 0.06, y + 0.06, width - 0.12, 2.4 - y, 0.066, 0.33);
    wall.panel(u + width / 2, y, 0.043, 2.52 - y, 0.08, ivory);
    if (near) wall.box(u - 0.055, y - 0.09, width + 0.11, 0.105, 0.146, 0.18, cement);
  }
  e.door(L / 2 - 0.56, 0.05, 1.12, 2.47, 0.074, 0x9ebba9);
  box(L / 2 - 0.96, -1.4, 1.92, 1.45, 1.25, 1.25, cement, M.CONCRETE);
  for (let i = 0; i < 3; i++) box(L / 2 - 0.93, -1.4, 1.86, 1.28 - i * 0.16, 1.59 + i * 0.34, 0.34, cement, M.CONCRETE);
  const sign = edge([55, 1338.4], [56.8, 1340.2]);
  const base = (ctx.ground?.(55.9, 1339.3) ?? ctx.floor) - ctx.floor;
  for (const u of [0.45, 2.02]) sign.box(u, base - 0.23, 0.11, 3.33, 0.03, 0.13, wood, M.WOOD, true);
  sign.box(0.54, base + 1.89, 1.49, 1.07, 0.025, 0.118, wood, M.WOOD, true);
  for (const f of [sign, edge([56.8, 1340.2], [55, 1338.4])]) {
    const y = base + 3.13;
    const q = (x, h) => f.p(x, y + h, 0.11);
    f.face([q(0.44, 0), q(2.13, 0), q(1.28, 1.07)], wood);
    f.box(0.44, y - 0.09, 1.69, 0.1, 0.11, 0.11, wood);
    for (const [x1, h1, x2, h2] of [
      [0.03, -0.51, 1.28, 1.14],
      [1.28, 1.14, 2.52, -0.51],
    ])
      f.face([q(x1, h1 - 0.095), q(x2, h2 - 0.095), q(x2, h2), q(x1, h1)], wood);
    if (!near) continue;
    f.label(0.88, y + 0.14, 0.8, 0.24, 0.133, 'POLK');
    f.label(0.72, y - 0.67, 1.13, 0.32, 0.133, 'TRIPLE H');
    f.label(0.61, y - 1.04, 1.34, 0.241, 0.133, 'ACCOUNTANTS');
  }
  if (!near) return;
  for (const u of [0.14, w - 0.19]) side.box(u, -0.7, 0.1, 3.45, 0.17, 0.14, 0x5d4c3d);
  side.box(w - 0.2, -1, 3.88, 1.16, 0.57, 1.66, cement, M.CONCRETE, true);
  for (let i = 0; i < 5; i++) side.box(w + i * 0.89, 0.15, 0.089, 1.05, 0.56, 0.105, pale, M.PLAIN, true);
  for (const y of [0.51, 0.98]) side.box(w, y, 3.6, 0.1, 0.6, 0.083, pale, M.PLAIN, true);
  for (let i = 0; i < 5; i++) shrub(ctx, e, 1.37 + i, 1.34, 0.65 + (i % 3) * 0.08);
}

// Smooth lighting atop clipped spirea and boxwoods. World-space normals
// keep the foliage from changing appearance with the orientation of the wall.
function shrub(ctx, e, u, d, r) {
  const [x, , z] = e.p(u, 0, d);
  const y = ctx.ground?.(x, z) ?? ctx.floor;
  const points = [],
    normals = [],
    indices = [];
  const count = 10;
  for (const [j, [height, radius, up]] of [
    [-0.13, 0.53, -0.69],
    [0.42, 1, -0.21],
    [1.18, 0.94, 0.33],
    [1.58, 0.46, 0.84],
  ].entries()) {
    for (let i = 0; i < count; i++) {
      const alpha = ((i + 0.18 * j) * 2 * Math.PI) / count,
        dx = Math.cos(alpha),
        dz = Math.sin(alpha),
        k = radius * r * (1 + 0.09 * Math.sin(i * 7 + x + j));
      points.push([x + dx * k, y + r * (height + 0.097 * Math.sin(z + i * 5)), z + dz * k]);
      const length = Math.sqrt(1 - up * up);
      normals.push([dx * length, up, dz * length]);
      if (j > 0) {
        const m = i + j * count,
          n = j * count + ((i + 1) % count);
        indices.push(m - count, m, n, n, n - count, m - count);
      }
    }
  }
  for (let i = 1; i < count - 1; i++) indices.push(30, 31 + i, 30 + i);
  ctx.buf.smoothSurface(points, normals, indices, new Color(0x62763b).toArray(), ctx.mat.LEAF);
}

function bungalow(ctx, e, north, south) {
  const { L, p, face, box } = e,
    { mat: M, near } = ctx;
  const roof = 0x796e64,
    sage = 0x9ba488;
  gable(ctx, e, -0.39, L + 0.39, 3.8, 3.5, 0.15, 13.18, sage, roof);
  const mid = L / 2;
  for (const f of [south, north]) {
    f.box(-0.19, 3.71, f.L + 0.58, 0.14, 0.44, 0.49, ivory);
    f.panel(0, -1, f.L, 1.61, 0.046, 0x80796d, M.BLOCK);
  }
  // A projecting dormer is only on the south slope, over the triplet below.
  south.box(4.05, 4.33, 4.05, 1.62, -0.91, 3.05, sage, M.SIDING);
  gable(ctx, south, 3.7, 8.43, 5.91, 1.18, -0.85, 3.43, sage, roof);
  for (let i = 0; i < 3; i++) {
    south.window(4.46 + 1.08 * i, 4.49, 1.085, 1.35, -0.79, pale);
  }
  // Two shuttered sashes in the street gable and brackets under its eaves (1113, 5925).
  for (const u of [mid - 1.75, mid + 0.75]) {
    e.window(u, 4.45, 1, 1.5, 0.21, pale, 2, 2, 0.31);
    for (const x of [u - 0.37, u + 1.01]) e.panel(x, 4.5, 0.36, 1.4, 0.21, ivory, M.LOUVER);
  }
  for (const [f, u, n, y, h] of [
    [north, 1.63, 1, 1.29, 1.78],
    [north, 6.17, 1, 2, 1.07],
    [north, 10.1, 1, 1.3, 1.77],
    [south, 1.39, 1, 1.29, 1.78],
    [south, 4.93, 3, 1.29, 1.78],
    [e, 1.45, 2, 1.31, 1.84],
    [e, L - 3.57, 2, 1.31, 1.84],
  ]) {
    for (let i = 0; i < n; i++) f.window(u + i, y, 1, h, 0.095, pale, 2, 2, 0.31);
    for (const side of [u - 0.37, u + n]) f.panel(side, y + 0.06, 0.36, h - 0.12, 0.117, ivory, M.LOUVER);
  }
  e.door(mid - 0.58, 0.79, 1.16, 2.38, 0.14, 0x594837);
  // Porch with paneled knee walls, recessed steps and its own centered gable.
  box(0.19, -0.91, L - 0.38, 1.68, 2.31, 2.36, 0x868074, M.BLOCK, true);
  for (const u of [0.19, mid + 1.15]) {
    box(u, 0.77, mid - 1.34, 0.85, 2.31, 0.26, sage, M.SIDING, true);
    box(u - 0.025, 1.62, mid - 1.29, 0.088, 2.36, 0.34, pale, M.PLAIN, true);
    for (const x of [u + 0.02, u + mid - 1.6]) {
      box(x, 1.71, 0.21, 1.65, 2.24, 0.215, pale, M.PLAIN, true);
      box(x - 0.035, 3.17, 0.28, 0.17, 2.29, 0.31, ivory, M.PLAIN, true);
    }
  }
  for (const u of [0.19, L - 0.44]) box(u, 0.77, 0.25, 0.86, 2.26, 2.32, sage, M.SIDING, true);
  for (let i = 0; i < 5; i++) box(mid - 1.15, -1, 2.3, 1.61 - i * 0.16, 2.66 + i * 0.35, 0.35, 0xc2a98b, M.CONCRETE);
  box(-0.19, 3.28, L + 0.38, 0.19, 2.71, 2.76, pale, M.PLAIN, true);
  face([p(-0.19, 3.47, 2.71), p(L + 0.19, 3.47, 2.71), p(L, 3.9, 0), p(0, 3.9, 0)], roof, M.SHINGLE, L, 2.76);
  gable(ctx, e, mid - 1.69, mid + 1.69, 3.47, 1.04, 2.81, 2.84, sage, roof);
  if (!near) return;
  for (let i = 0; i < 4; i++) {
    const y = 1.17 + i * 0.16;
    box(mid - 0.59, y, 0.67, 0.12, 2.47, 0.35, coal, M.PLAIN, true);
  }
  for (const u of [2.41, 4.04, 9.78]) {
    box(u, 4.87, 0.17, 1.29, -1.95 - (u % 1), 0.17, 0x7a8080, M.METAL, true);
    box(u - 0.04, 6.14, 0.25, 0.095, -1.91 - (u % 1), 0.25, 0x4b4e50, M.METAL, true);
  }
  south.box(6.71, -0.53, 0.9, 1.62, 1.16, 0.87, 0x98958e, M.LOUVER, true);
  south.box(6.65, 1.07, 1.02, 0.08, 1.21, 0.97, ivory, M.PLAIN, true);
  // Bins by the edge of the service court.
  const [x, , z] = south.p(-2, 0, 1.57);
  const g = (ctx.ground?.(x, z) ?? ctx.floor) - ctx.floor;
  south.box(-2.89, g + 0.09, 1.8, 1.04, 1.88, 0.91, 0x625347, M.PLAIN, true);
  south.box(-2.96, g + 1.13, 1.94, 0.097, 1.96, 1.04, 0x373437, M.PLAIN, true);
  for (const u of [-2.81, -1.28]) south.box(u, g - 0.055, 0.16, 0.23, 1.8, 0.78, coal, M.PLAIN, true);
}

function metalShop(ctx, key, e, side) {
  const { near, mat: M } = ctx,
    { box, panel, L } = e;
  const isGreen = key === 'workshop';
  const tint = isGreen ? green : 0xb2a487;
  const y = ctx.top;
  box(-0.14, (isGreen ? 5.3 : y) - 0.18, L + 0.28, 0.23, 0.31, 0.45, tint);
  if (isGreen) {
    // The scan has this hall 0.9 m higher than the one behind it: eaves at 5.3, ridge at 7.7.
    const W = side.L;
    gable(ctx, side, 0, W, 5.3, 2.4, 0.05, L + 0.07, pale, green, true);
    panel(0, 4.36, L, 0.96, 0.03, pale, M.METAL);
    for (const [u, v, d, k] of [[L, 0, -W, -W], [0, 0, -W, 0]])
      e.face([e.p(u, 4.36, d), e.p(v, 4.36, k), e.p(v, 5.32, k), e.p(u, 5.32, d)], pale, M.METAL, u || W, 0.96);
    // South end (5003, May 2026): white ribs over a green foot, green corners, a dark open doorway left of the middle under a white header.
    side.panel(0, 1.04, W, 4.28, 0.04, pale, M.METAL);
    side.panel(0, -0.9, W, 1.96, 0.05, green, M.METAL);
    for (const u of [0, W - 0.2]) side.box(u, -0.9, 0.2, 6.2, 0.09, 0.09, green);
    side.box(5.6, 2.45, 2.85, 0.42, 0.12, 0.1, pale);
    side.panel(5.7, -0.9, 2.65, 3.35, 0.07, 0x1d1b1a);
    side.box(10.1, 4.2, 0.45, 0.4, 0.12, 0.1, 0x77736a, M.LOUVER);
    panel(0, -1, L, 2.08, 0.036, green, M.METAL);
    box(0, 0.99, L, 0.098, 0.09, 0.11, green);
    for (const u of [2.17, 22.84]) {
      box(u - 0.11, -0.71, 1.36, 3.23, 0.13, 0.16, pale);
      e.door(u, -0.18, 1.14, 2.54, 0.175, pale);
    }
    for (const u of [6.69, 11.74]) {
      for (let i = 0; i < 2; i++) e.window(u + 0.94 * i, 1.11, 0.94, 1.04, 0.095, pale, 3, 3, 0.25);
      for (const x of [u - 0.41, u + 1.88]) panel(x, 1.13, 0.41, 1, 0.111, green, M.LOUVER);
    }
    e.window(7.37, 3.13, 1.61, 0.91, 0.07, pale);
  } else if (key === 'shed') {
    e.door(3.8, 0.04, 1.1, 2.45, 0.14, coal);
    side.panel(0.32, -0.2, 4.12, 2.94, 0.075, pale, M.ROLL_UP);
    // The fenced yard extends south to the edge of the Polk gravel lot.
    box(22.72, -0.7, 6.21, 2.61, 0.11, 0.12, 0xa7957e, M.WOOD, true);
    if (near) {
      for (let i = 0; i < 40; i++) panel(22.74 + i * 0.153, -0.61, 0.014, 2.52, 0.126, 0x746450);
      for (const h of [0.61, 1.66]) box(22.72, h, 6.22, 0.101, 0.22, 0.121, 0x897767);
      for (let i = 0; i < 4; i++) box(22.67 + i * 2.05, -0.76, 0.15, 2.76, 0.27, 0.19, 0x7b6a55);
    }
  }
  const bays =
    key === 'garage'
      ? [
          [0.81, 6.48],
          [7.87, 4.82],
          [13.06, 2.84],
        ]
      : isGreen
        ? [[15.66, 6.2]]
        : [];
  for (const [u, w] of bays) {
    const h = isGreen ? 3.91 : 3.21;
    box(u - 0.114, -0.97, w + 0.23, h + 1.07, 0.107, 0.13, ivory);
    panel(u, -0.93, w, h + 0.93, 0.14, isGreen ? pale : 0xf3efe2, M.PLAIN);
    for (let row = 1; row < 7; row++) panel(u, -0.93 + ((h + 0.93) * row) / 7, w, 0.024, 0.152, 0xcccac1);
    if (!near) continue;
    box(u - 0.12, h, w + 0.24, 0.087, 0.38, 0.39, ivory);
    if (isGreen) {
      for (let i = 0; i < 4; i++) glass(e, M, u + 0.38 + i * 1.53, 1.07, 0.88, 0.39, 0.18, 0.09);
      // The street falls half a metre toward Calhoun.
      box(u, -0.96, w, 0.58, 0.52, 0.56, cement, M.CONCRETE, true);
    } else if (w === 4.82) {
      // The dark center bay in 1108 shows two vehicles under the lintel.
      // Keep the collision wall intact and depict the shaded interior in relief.
      panel(u, -0.11, w, h, 0.174, 0x211f23);
      for (let i = 0; i < 2; i++) {
        const x = u + 0.21 + i * 2.26,
          t = i ? 0x46464c : 0x374149;
        panel(x + 0.24, 1.08, 1.42, 0.65, 0.185, t);
        glass(e, M, x + 0.33, 1.13, 1.23, 0.46, 0.194, 0.06);
        box(x, 0.37, 1.88, 0.74, 0.34, 0.16, t);
        panel(x + 0.41, 0.58, 1.06, 0.36, 0.36, coal);
        for (const a of [x + 0.05, x + 1.48]) {
          panel(a, 0.07, 0.34, 0.31, 0.27, coal);
          panel(a, 0.69, 0.34, 0.18, 0.361, ivory);
        }
        for (let j = 0; j < 5; j++) panel(x + 0.44, 0.6 + j * 0.067, 1, 0.024, 0.375, 0x777b79);
      }
    }
  }
  if (!near) return;
  for (const u of [0.13, L - 0.23]) {
    box(u, -1, 0.1, y + 0.87, 0.21, 0.148, tint, M.PLAIN, true);
    for (const h of [0.71, 1.92, 3.08]) box(u - 0.022, h, 0.144, 0.044, 0.24, 0.21, 0x777163);
  }
  for (const u of [L * 0.24, L * 0.88]) {
    box(u, y - 0.64, 0.52, 0.31, 0.28, 0.3, coal);
    panel(u + 0.035, y - 0.59, 0.45, 0.17, 0.302, ivory, M.PORCH_LAMP);
    if (!isGreen) box(u, y, 0.174, 0.74, -1.67, 0.17, 0x908f88, M.METAL, true);
  }
  if (key === 'garage') {
    for (const u of [-3.45, 9.74]) for (let i = 0; i < 3; i++) shrub(ctx, e, u + i * 0.69, 28.09, 0.91);
    box(8.92, -2, 0.16, 10.4, 27.45, 0.16, 0x685548, M.PLAIN, true);
    box(8.98, 8.26, 0.09, 0.1, 27.46, 1.31, 0x5a5856, M.PLAIN, true);
    box(8.79, 8.17, 0.42, 0.22, 26.4, 0.64, 0x786d5b, M.PLAIN, true);
  }
}

function driveThrough(ctx, edge) {
  const { mat: M, near } = ctx;
  const e = edge([73.5, 1653], [73.5, 1672.67]);
  const brick = 0x97614a;
  // Flat roof, contrasting thin drip edge and recessed lighting.
  e.box(0, 3.48, 19.67, 0.73, 0, 13.4, 0xcbb598, M.STUCCO, true);
  e.box(-0.1, 4.19, 19.87, 0.14, 0.1, 13.6, pale, M.PLAIN, true);
  e.box(-0.04, 3.43, 19.75, 0.096, 0.04, 13.48, ivory, M.PLAIN, true);
  for (const [i, [x, z, right, end]] of tellerIslands.entries()) {
    const u = z - 1653,
      d = 73.5 - x,
      w = end - z;
    if (i === 0) {
      e.box(u, -0.73, w, 4.22, d, right - x, brick, M.VARIEGATED_BRICK, true);
      const street = edge([right, z], [x, z]);
      for (let j = 0; j < 5; j++) {
        const at = 3.18 + j * 0.83;
        street.panel(at, -0.32, 0.83, 3.75, 0.06, coal);
        glass(street, M, at + 0.048, 0.019, 0.73, 3.03, 0.082, 0.16);
        if (near) {
          street.box(at, 0.04, 0.059, 3.41, 0.174, 0.176, coal);
          street.panel(at, 2.16, 0.83, 0.088, 0.103, coal);
        }
      }
      if (!near) continue;
      for (const a of [u + 1.47, u + 4.18]) e.box(a, -0.5, 0.1, 3.97, d + 0.15, 0.121, 0xab4d3c, M.PLAIN, true);
      e.door(u + 5.1, 0.069, 1.08, 2.45, d + 0.11, coal);
      const teller = edge([x, end], [right, end]);
      teller.window(2.94, 0.9, 3.14, 1.99, 0.07, coal, 3, 2, 0.28);
      teller.box(2.86, 0.74, 3.3, 0.19, 0.42, 0.44, 0x706963);
      continue;
    }
    e.box(u, -0.67, w, 1.11, d, right - x, cement, M.CONCRETE, true);
    for (const a of [d - 0.21, d - 8.28]) e.box(u, 0.43, w, 3.06, a, 1.18, brick, M.VARIEGATED_BRICK, true);
    if (!near) continue;
    e.box(u + 0.065, 0.44, w - 0.13, 1.71, d - 3.56, 1.15, 0x605d59, M.METAL, true);
    e.box(u + 0.173, 2.15, 0.25, 1.31, d - 3.87, 0.287, 0x988c7c, M.PLAIN, true);
    for (const a of [d - 2.86, d - 5.21]) e.box(u + 0.31, 0.44, 0.18, 0.98, a, 0.18, 0xc88f40, M.PLAIN, true);
    const kiosk = edge([right, z], [x, z]);
    kiosk.panel(5.17, 1.18, 0.88, 0.68, 0.043, coal);
    kiosk.panel(5.23, 1.29, 0.77, 0.42, 0.062, 0x667b87);
    kiosk.box(5.09, 0.82, 1.04, 0.18, 0.214, 0.33, 0x8d8576);
    const lane = u - 2.59;
    for (const a of [-3, -7, -11]) e.box(lane, 3.39, 0.69, 0.11, a, 0.69, pale, M.PORCH_LAMP, true);
    e.box(lane, 3.12, 0.73, 0.39, -0.68, 0.12, coal, M.PLAIN, true);
    e.label(lane + 0.17, 3.15, 0.41, 0.31, -0.52, String(i));
  }
  const post = edge([57.2, 1655], [57.2, 1657]);
  const y = (ctx.ground?.(57.2, 1656) ?? ctx.floor) - ctx.floor;
  post.box(0.91, y - 0.23, 0.19, 4.02, 0.11, 0.22, coal, M.PLAIN, true);
  post.box(0.11, y + 2.97, 1.78, 1.18, 0.19, 0.41, 0x55504c, M.PLAIN, true);
  if (!near) return;
  post.panel(0.19, y + 3.07, 1.62, 0.99, 0.221, pale);
  post.label(0.31, y + 3.32, 1.38, 0.44, 0.244, 'ATM', '#a83730');
  post.box(0.76, y + 1.43, 0.46, 1.39, 0.171, 0.34, pale, M.PLAIN, true);
  for (let i = 0; i < 3; i++) post.label(0.85, y + 2.37 - i * 0.42, 0.28, 0.34, 0.21, 'ATM'[i], '#992322');
}

export function buildCherryBlock(ctx, site, elevation) {
  const p = ctx.b.poly;
  const edge = (a, b) => elevation(ctx, a, b);
  const wall = (a, b) => edge(p[a], p[b]);
  switch (site.key) {
    case 'walnut':
      return buildWalnutRow(ctx, site, elevation, shrub);
    case 'dentistry':
      return dentistry(ctx, wall(5, 4), wall(4, 3), edge);
    case 'accounts':
      return p[0][0] > p[1][0] ? accounts(ctx, wall(2, 1), wall(1, 0), edge) : accounts(ctx, wall(3, 0), wall(0, 1), edge);
    case 'bank':
      return driveThrough(ctx, edge);
    case 'bungalow':
      return bungalow(ctx, wall(2, 3), wall(1, 2), wall(3, 0));
    case 'shed':
      return metalShop(ctx, site.key, wall(1, 2), wall(2, 3));
    default:
      return metalShop(ctx, site.key, wall(1, 0), wall(0, p.length - 1));
  }
}
