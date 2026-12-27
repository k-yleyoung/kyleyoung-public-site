// Oriented parts for the Washington porches, workshop court and storage rows.
import { Color } from 'three';

const chalk = 0xeee9dc,
  dark = 0x343635,
  tin = 0xadafa7,
  blue = 0x566fa5;
/** One word stretched to its board, whole and clear of the edges. */
function stretched(ctx, f, u, y, width, height, d, text, ink, edge = null) {
  ctx.signs.push({
    text,
    painted: true,
    corners: f.rect(u, y, width, height, d),
    drawLettering(g, w, h) {
      g.font = '900 ' + 0.98 * h + 'px Arial, Helvetica, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.save();
      g.translate(w / 2, h * 0.53);
      g.scale((w * 0.96) / Math.max(1, g.measureText(text).width), 1);
      if (edge) {
        g.strokeStyle = edge;
        g.lineWidth = h * 0.14;
        g.lineJoin = 'round';
        g.strokeText(text, 0, 0);
      }
      g.fillStyle = ink;
      g.fillText(text, 0, 0);
      g.restore();
    },
  });
}

function gable(ctx, f, u, width, depth, end, eave, ridge, wall, roof, metal = false, over = 0.3) {
  const { face, p } = f,
    M = ctx.mat;
  const left = u - over,
    right = u + width + over,
    mid = u + width / 2;
  const y = eave - ((ridge - eave) * over) / (width * 0.5),
    front = end + over,
    back = end - depth - over;
  const surface = metal ? M.METALROOF : M.SHINGLE;
  const make = (x) => [p(x, y, front), p(x, y, back), p(mid, ridge, back), p(mid, ridge, front)];
  for (const [x, sign] of [
    [left, 1],
    [right, -1],
  ]) {
    const corners = make(x);
    // Top faces run toward the rear from the right-hand eave.
    face(
      sign === 1 ? corners.slice().reverse() : corners,
      roof,
      surface,
      depth + over * 2,
      Math.hypot(mid - x, ridge - y),
    );
    const bottom = corners.map(([a, b, c]) => [a, b - 0.139, c]);
    face(sign === 1 ? bottom : bottom.slice().reverse(), dark);
    const q = [bottom[0], bottom[1], corners[1], corners[0]];
    face(sign === 1 ? q : q.reverse(), metal ? roof : chalk);
    for (const i of [0, 1]) {
      const v = [bottom[i], bottom[3 - i], corners[3 - i], corners[i]];
      face((i === 0) === sign > 0 ? v : v.reverse(), metal ? roof : chalk);
    }
  }
  for (const d of [end, end - depth]) {
    const points = [p(u, eave - 0.16, d), p(u + width, eave - 0.16, d), p(mid, ridge - 0.11, d)];
    // Keep siding horizontal and ribs vertical on triangular wall sections.
    const uv = [
      [0, 0],
      [width, 0],
      [width * 0.5, ridge - eave + 0.05],
    ];
    ctx.buf.face(
      d === end ? points : points.reverse(),
      new Color(wall).toArray(),
      metal ? M.METAL : M.SIDING,
      d === end ? uv : uv.reverse(),
    );
  }
}

// The cedar inserts stop above the paired upper sashes. The apex and
// lower purlins project through the white rake boards in 1339 and 1340.
function insert(f, center, y, width, rise, d) {
  const { face, p, box } = f;
  face([p(center - width / 2, y, d), p(center + width / 2, y, d), p(center, y + rise, d)], 0x895938);
  box(center - width / 2, y - 0.082, width, 0.086, d + 0.038, 0.082, chalk);
  box(center - 0.058, y + rise - 0.39, 0.116, 0.42, d + 0.36, 0.41, chalk, undefined, true);
}

// Curved grass blades and compact flower pots use the same static buffer
// as the buildings. Anchor to local grade rather than the warehouse floor.
function plant(ctx, f, u, d, pot) {
  const { face, p, box } = f;
  const [x, , z] = p(u, 0, d);
  const floor = (ctx.ground?.(x, z) ?? ctx.floor) - ctx.floor;
  if (pot) {
    box(u - 0.205, floor - 0.06, 0.41, 0.39, d + 0.2, 0.4, 0xa89b82, ctx.mat.STONE, true);
    box(u - 0.235, floor + 0.28, 0.47, 0.086, d + 0.23, 0.46, 0xd0bba3, ctx.mat.STONE, true);
  }
  const y = floor + (pot ? 0.35 : 0.01),
    radius = pot ? 0.31 : 0.88;
  const n = pot ? 23 : 47;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4,
      dx = Math.sin(a),
      dz = Math.cos(a);
    const w = pot ? 0.047 : 0.066;
    const pt = (r, h, k) => p(u + dx * r * radius + dz * k * w, y + h * radius, d + dz * r * radius - dx * k * w);
    const length = 0.71 + 0.29 * Math.sin(i * 4.13);
    const h = 1.57 - 0.68 * length + 0.13 * Math.cos(i * 9.1);
    const blades = [pt(0.12, -0.13, -1), pt(0.12, -0.13, 1), pt(length * 0.64, h, 1), pt(length * 0.64, h, -1)];
    const tip = [blades[3], blades[2], pt(length, h - 0.63 * length, 0)];
    const tint = [0x587038, 0x95a850, 0x6d893f, 0x7f9349][i % 4];
    for (const v of [blades, tip]) {
      face(v, tint);
      face(v.reverse(), tint);
    }
    if (pot && i % 2 === 0) {
      const [a, b, c] = pt(length * 0.72, h, 0);
      const petals = [0xf4e7bf, 0xd65545, 0xf5bf64][i % 3];
      face(
        [
          [a - 0.064, b, c],
          [a, b, c + 0.067],
          [a + 0.064, b, c],
          [a, b, c - 0.067],
        ],
        petals,
      );
      f.panel(
        u + dx * length * 0.72 * radius - 0.041,
        b - 0.026,
        0.092,
        0.08,
        d + dz * length * 0.72 * radius + 0.012,
        petals,
      );
    }
  }
}

// Painted caps spaced over a measured sign width. A separate painted mask
// keeps the letters off the metal siding at an oblique viewing angle.
function letters(ctx, f, u, y, width, height, d, text, ink, font = 'Helvetica, Arial, sans-serif') {
  ctx.signs.push({
    text,
    painted: true,
    corners: f.rect(u, y, width, height, d),
    drawLettering(g, w, h) {
      g.font = 'bold ' + 1.15 * h + 'px ' + font;
      g.fillStyle = ink;
      const stride = w / text.length;
      for (let i = 0; i < text.length; i++) g.fillText(text[i], (i + 0.5) * stride, 0.55 * h, stride * 0.99);
    },
  });
}

function antiques(ctx, f, edge) {
  // North-facing hanging panel seen from the blue house in 1339.
  const { box } = f,
    M = ctx.mat;
  box(0.36, -0.15, 0.13, 4.65, 2.44, 0.13, dark, M.METAL, true);
  box(0.34, 4.36, 0.16, 0.16, 4.84, 2.61, dark, M.METAL, true);
  box(0.38, 2.97, 0.1, 1.21, 4.66, 1.97, 0x213e68, M.PLAIN, true);
  for (const d of [2.83, 4.56]) box(0.41, 4.18, 0.038, 0.18, d, 0.044, tin, M.METAL, true);
  const sign = edge(0.49, 4.66, 0.49, 2.69);
  sign.panel(0.014, 3, 1.94, 1.165, 0, chalk);
  sign.panel(0.054, 3.042, 1.86, 1.078, 0.015, 0x263e76);
  letters(ctx, sign, 0.36, 3.78, 1.25, 0.295, 0.035, "DELLA'S", '#eeeae3', 'Georgia,serif');
  letters(ctx, sign, 0.088, 3.27, 1.795, 0.461, 0.035, 'ANTIQUES', '#eeeae3', 'Georgia,serif');
  sign.panel(0.44, 3.17, 1.09, 0.024, 0.035, chalk);
}

function house(ctx, s, f, edge) {
  const { near, mat: M } = ctx,
    { width: w, depth: d, ridge: r, height: h } = s;
  const azure = s.key === 'blue',
    paint = azure ? blue : 0xece8dc,
    roof = azure ? 0x888786 : 0x998976;
  const deck = azure ? 0.83 : 1.07,
    recess = azure ? 2.17 : 2.57;
  const { box, panel, window, door } = f;
  const l = edge(0, -d, 0, 0),
    right = edge(w, 0, w, -d);
  box(0, deck - 0.03, w, h - deck + 0.03, -recess, d - recess, paint, M.SIDING, true);
  box(0, -1.21, w, deck + 1.18, 0, d, azure ? 0x999991 : 0x835944, azure ? M.BLOCK : M.BRICK, true);
  box(-0.08, deck - 0.17, w + 0.16, 0.17, 0.08, recess + 0.18, tin, M.CONCRETE);
  const step = azure ? w * 0.683 : w * 0.755;
  // The blue gable faces the street. Its neighbour has a full side gable,
  // with a projecting front dormer above the covered gallery.
  if (azure) {
    gable(ctx, f, 0, w, d, 0, h, r, paint, roof, false, 0.46);
    box(0, h - 0.6, w, 0.55, -0.04, recess + 0.02, paint, M.SIDING, true);
    box(-0.27, h - 0.63, w + 0.54, 0.18, 0.22, 0.49, chalk);
    for (const i of [-1, 0]) window(w * 0.5 + i * 1.02, h + 0.23, 1.02, 1.67, 0.061, chalk, 1, 2, 0.47);
    gable(ctx, l, d * 0.42, 3.5, 3.0, 0.12, 5.47, 6.95, paint, roof);
    l.box(d * 0.42, 4.03, 3.5, 1.44, 0.07, 2.8, paint, M.SIDING, true);
    for (const i of [0, 1]) l.window(d * 0.42 + 0.67 + i * 1.08, 4.16, 1.08, 1.24, 0.126, chalk, 1, 2, 0.21);
    const over = step - 1.33;
    gable(ctx, f, over, 2.66, 2.15, 0.89, 3.58, 4.48, paint, roof, false, 0.19);
    box(-0.08, 3.28, w + 0.16, 0.16, 0.62, 0.7, chalk);
    f.face(
      [f.p(-0.22, 3.45, 0.68), f.p(w + 0.22, 3.45, 0.68), f.p(w + 0.22, 4.09, -1.24), f.p(-0.22, 4.09, -1.24)],
      roof,
      M.SHINGLE,
      w,
      1.95,
    );
    insert(f, w / 2, h + 1.95, 4.68, 1.55, 0.046);
    insert(f, step, 3.57, 2.52, 0.8, 0.92);
    insert(l, d * 0.42 + 1.75, 5.48, 3.19, 1.31, 0.167);
    box(w * 0.5 - 1.1, h + 0.11, 2.2, 0.137, 0.131, 0.15, chalk);
  } else {
    const length = 10.57;
    gable(ctx, l, d - length, length, w, 0, h, r, paint, roof, false, 0.53);
    gable(ctx, f, 0, w, d - length + 0.45, -length + 0.15, h, 6.4, paint, roof);
    if (near) {
      for (const i of [0, 1])
        right.window(length * 0.5 - 0.86 + i * 0.86, h + 0.18, 0.86, 1.51, 0.095, chalk, 2, 2, 0.26);
      right.window(length * 0.5 + 2.48, h + 0.065, 0.49, 0.83, 0.092, chalk, 1, 2, 0.25);
      right.box(length * 0.5 - 0.91, h + 0.095, 1.82, 0.081, 0.131, 0.144, chalk);
    }
    box(w * 0.5 - 2.03, 4.85, 4.06, 1.73, -0.94, 3.68, paint, M.SIDING, true);
    gable(ctx, f, w * 0.5 - 2.03, 4.06, 4.15, -0.91, 6.58, 7.99, paint, roof, false, 0.35);
    for (let i = 0; i < 3; i++) window(w * 0.5 - 1.41 + i * 0.94, 5.04, 0.94, 1.43, -0.88, chalk, 3, 2, 0.28);
    box(w * 0.5 - 2.05, 4.82, 4.1, 0.106, -0.85, 0.18, chalk);
    box(-0.19, 3.53, w + 0.38, 0.18, 0.41, 0.52, chalk);
  }
  // Photo 5884: the white house has a brick pier at each end, one midway along the rail and one left of the steps.
  for (const u of [0.27, step - 1.21, azure ? step + 1.21 : 3.62, w - 0.27]) {
    const brick = azure ? 0xaeafa1 : 0x7e483c;
    box(u - 0.271, deck - 0.03, 0.542, 1.14, 0.263, 0.55, brick, azure ? M.BLOCK : M.BRICK, true);
    box(u - 0.34, deck + 1.08, 0.68, 0.122, 0.331, 0.67, chalk, M.STONE, true);
    const post = azure ? 0.464 : 0.35;
    box(
      u - post * 0.5,
      deck + 1.16,
      post,
      3.83 - deck - 1.16,
      0.22,
      post,
      azure ? 0xc4c1b6 : brick,
      azure ? M.BLOCK : M.BRICK,
      true,
    );
    box(u - 0.283, 3.42, 0.566, 0.117, 0.28, 0.56, chalk, M.WOOD, true);
  }
  if (!near) return;
  for (let j = 0; j < 6; j++) {
    const y = ((j + 1) * deck) / 6;
    box(step - 0.94, -0.33, 1.88, y + 0.33, (6 - j) * 0.285, 0.307, 0xbeb6ac, M.CONCRETE, true);
  }
  for (const side of [-1, 1]) {
    const x = step + side * 1.01;
    for (let j = 0; j < 3; j++)
      box(x - 0.044, 0.06 + j * deck * 0.365, 0.088, 0.91, 1.58 - j * 0.649, 0.096, azure ? chalk : dark, M.WOOD, true);
    const rail = [
      f.p(x, 0.96, 1.66),
      f.p(x, 0.96 + deck * 0.82, 0.16),
      f.p(x, 1.04 + deck * 0.82, 0.16),
      f.p(x, 1.04, 1.66),
    ];
    f.face(rail, dark);
    f.face(rail.reverse(), dark);
  }
  for (const [u, v] of azure ? [
    [0.32, step - 1.21],
    [step + 1.21, w - 0.25],
  ] : [
    [0.32, 3.36],
    [3.88, step - 1.21],
    [step + 1.08, w - 0.25],
  ]) {
    box(u, deck + 0.84, v - u, 0.113, 0.041, 0.11, chalk, M.WOOD, true);
    box(u, deck + 0.14, v - u, 0.093, 0.032, 0.09, chalk, M.WOOD, true);
    if (azure) {
      box(u, deck, v - u, 0.84, 0.038, 0.15, paint, M.SIDING, true);
      box(u, deck + 0.31, v - u, 0.087, 0.058, 0.19, chalk, M.WOOD, true);
      for (let i = u + 0.21; i < v - 0.31; i += 0.461) panel(i, deck + 0.493, 0.238, 0.211, 0.056, 0xa7b1ba);
      panel(u, 0.014, v - u, deck - 0.207, 0.057, 0x2e3c54, M.LATTICE);
    } else {
      panel(u, 0.043, v - u, deck - 0.24, 0.016, 0x4f433c, M.LATTICE);
      box(u, deck - 0.15, v - u, 0.24, 0.05, 0.08, chalk, M.WOOD, true);
      for (let a = u + 0.19; a < v - 0.06; a += 0.173) box(a, deck + 0.23, 0.074, 0.64, 0.01, 0.066, chalk, M.WOOD);
    }
  }
  door(step - 0.54, deck, 1.06, 2.23, 0.189 - recess, azure ? 0x4f453a : chalk);
  window(step - 1.02, deck + 0.13, 0.41, 2.07, 0.108 - recess, chalk, 1, 4, 0.29);
  window(step + 0.61, deck + 0.13, 0.41, 2.07, 0.108 - recess, chalk, 1, 4, 0.29);
  if (azure) window(1.05, deck + 0.64, 3.41, 1.55, 0.128 - recess, chalk, 3, 2, 0.32);
  else {
    window(3.35, deck + 0.52, 1.75, 1.78, 0.128 - recess, chalk, 2, 2, 0.32);
    for (const side of [-1, 1]) box(step + side * 1.24 - 0.25, -0.33, 0.5, deck + 0.2, 1.05, 1.02, 0x7e483c, M.BRICK, true);
  }
  for (const side of [l, right]) {
    const a = side === l ? d - recess - 1.65 : recess + 0.33;
    side.box(a - 0.18, deck + 0.49, 1.63, 1.82, 0.22, 0.24, chalk, M.WOOD, true);
    side.window(a, deck + 0.59, 1.27, 1.57, 0.248, chalk, 2, 2, 0.35);
    for (let i = 0; i < 3; i++) {
      const x = side === l ? 1.2 + i * 3.03 : d - 2.45 - i * 3.03;
      side.window(x, deck + 0.71, 1.12, 1.39, 0.1, chalk, 2, 2, 0.32);
      side.box(x - 0.072, deck + 0.61, 1.26, 0.115, 0.165, 0.17, chalk);
      side.panel(x, 0.18, 0.57, 0.34, 0.076, dark, M.LOUVER);
    }
    for (const u of [0.04, d - 0.124]) side.box(u, 0.31, 0.103, h - 0.23, 0.147, 0.12, chalk, M.METAL, true);
  }
  if (azure) {
    for (const x of [w * 0.245, w * 0.755]) {
      box(x - 0.077, h + 0.87, 0.154, 0.77, 0.33, 0.39, chalk, M.WOOD, true);
      box(x - 0.106, h + 1.6, 0.212, 0.14, 0.488, 0.496, chalk, M.WOOD, true);
    }
    for (const side of [-1, 1]) plant(ctx, f, step + side * 1.39, 1.68, true);
    // Pole sign at the edge of the short walk.
    for (const x of [4.37, 6.11]) box(x, -0.36, 0.105, 2.65, 3.18, 0.125, 0x805735, M.WOOD, true);
    box(4.41, 0.96, 1.73, 1.23, 3.19, 0.12, 0x8b623d, M.WOOD, true);
    panel(4.52, 1.07, 1.51, 1.01, 3.212, chalk);
    for (let j = 0; j < 4; j++) panel(4.7, 1.26 + j * 0.186, 1.1, 0.044, 3.232, 0x806951);
  } else antiques(ctx, f, edge);
}

function canopy(ctx, f) {
  const { box } = f,
    M = ctx.mat;
  box(0, 3.81, 9.58, 0.85, 0, 7.83, 0xf8f7f4, M.PLAIN, true);
  box(0.02, 3.71, 9.54, 0.14, -0.025, 7.78, 0xd4cfc1, M.PLAIN, true);
  for (const x of [1.24, 8.35]) {
    box(x - 0.17, -0.34, 0.34, 4.14, -3.69, 0.34, 0x87867c, M.PLAIN, true);
    if (!ctx.near) continue;
    box(x - 0.24, -0.13, 0.48, 0.4, -3.61, 0.49, tin, M.BLOCK, true);
    box(x - 0.19, 3.52, 0.38, 0.26, -2.2, 3.3, dark, M.METAL, true);
    for (const d of [-1.12, -5.85]) box(x - 0.36, 3.63, 0.72, 0.09, d, 0.6, chalk, M.METAL, true);
  }
  if (ctx.near) {
    // Empty sign frame on the curb side.
    for (const x of [6.57, 8.5]) box(x, -0.26, 0.097, 6.54, 2.36, 0.11, tin, M.METAL, true);
    for (const y of [4.21, 6.24]) box(6.57, y, 2.02, 0.09, 2.38, 0.11, chalk, M.METAL, true);
    for (let j = 1; j < 5; j++) box(6.57 + j * 0.39, 4.28, 0.048, 1.98, 2.35, 0.09, tin, M.METAL, true);
  }
}

function garage(ctx, f, s) {
  const { width: w, height: h, depth: d } = s,
    M = ctx.mat;
  f.box(0, -0.79, w, h + 0.79, 0, d, 0xf3f0e6, M.STUCCO, true);
  f.box(-0.07, h - 0.32, w + 0.14, 0.37, 0.15, d + 0.27, 0x636260, M.METAL, true);
  for (const u of [1.04, 5.81]) {
    f.panel(u, 0.043, 4.13, 3.24, 0.047, dark);
    if (ctx.near) {
      f.panel(u + 0.08, 0.08, 3.97, 3.12, 0.068, 0x726f69, M.ROLL_UP);
      for (let j = 1; j < 7; j++) f.panel(u + 0.08, 0.085 + j * 0.448, 3.97, 0.021, 0.083, 0x514f4c);
      f.panel(u + 0.08, 1.398, 3.97, 0.63, 0.092, tin);
      for (let j = 0; j < 3; j++)
        f.face(f.rect(u + 0.131 + j * 1.304, 1.446, 1.254, 0.538, 0.112), [0.1, 0.1, 0.18], M.GLASS);
      f.box(u - 0.057, 3.27, 4.24, 0.08, 0.132, 0.13, chalk);
    }
  }
  if (ctx.near) {
    f.door(11.5, 0.018, 1.06, 2.56, 0.12, 0x635b52);
    f.box(0.05, 0.24, 0.12, 3.81, 0.185, 0.11, tin, M.METAL, true);
  }
}
function storage(ctx, f, s, edge) {
  const { width: w, depth: d, ridge: r, height: h, key } = s,
    M = ctx.mat;
  const far = key === 'back',
    end = key === 'end' || far,
    wall = 0xeee3c4,
    navy = 0x26477f,
    foot = far ? -2.4 : -0.93;
  f.box(0, foot, w, h + 0.02 - foot, 0, d, wall, M.METAL, true);
  // The blue skirt runs down to the gravel on every wall (1358, 1359, 5950).
  f.box(-0.015, foot, w + 0.03, (far ? 0.95 : 0.88) - foot, 0.018, d + 0.036, navy, M.METAL, true);
  gable(ctx, f, 0, w, d, 0, h, r, wall, 0x5276a1, true, 0.14);
  const bay = (g, x, v, high) => {
    g.panel(x, 0.004, v, high, 0.062, 0x706f6b);
    g.panel(x + 0.073, 0.012, v - 0.146, high - 0.116, 0.081, 0xe2e1da, M.ROLL_UP);
    if (!ctx.near) return;
    g.box(x - 0.048, 0.02, 0.095, high, 0.145, 0.16, wall, M.METAL);
    g.box(x - 0.043, high, v + 0.083, 0.088, 0.155, 0.15, wall, M.METAL);
    g.panel(x + 0.11, 0.72, 0.13, 0.085, 0.11, dark);
    g.panel(x + v * 0.4, high - 0.31, 0.44, 0.169, 0.117, 0xbcbcb7);
    g.box(x + v - 0.04, 0.005, 0.092, 0.98, 0.19, 0.15, navy, M.METAL, true);
  };
  if (!far) {
    const n = key === 'center' ? 3 : key === 'long' ? 2 : 4,
      span = (w - 0.57) / n;
    for (let j = 0; j < n; j++) bay(f, 0.28 + j * span, span - 0.046, Math.min(2.63, h - 0.51));
  }
  if (!ctx.near) return;
  for (const [north, side] of [edge(0, -d, 0, 0), edge(w, 0, w, -d)].entries()) {
    // Towards the street the long row is plain (1358); the rental row starts its doors 8 m back (1359).
    if (north && key === 'center') for (let j = 0; j < 8; j++) bay(side, 7.95 + 2.72 * j, 2.05, 2.2);
    else if (!(north && key === 'long')) {
      const count = Math.floor(d / (far ? 3.02 : 3.16)),
        span = (d - 0.88) / count;
      for (let j = 0; j < count; j++) bay(side, 0.44 + span * j, span - 0.14, Math.min(2.48, h - 0.35));
    }
    for (const x of [0.065, d - 0.198]) side.box(x, 0.12, 0.13, h - 0.08, 0.172, 0.148, far ? navy : tin, M.METAL, true);
  }
  for (const u of [0.044, w - 0.156]) {
    f.box(u, 0.01, 0.108, h, 0.14, 0.11, chalk, M.METAL, true);
    f.box(u - 0.017, -0.12, 0.146, 1.1, 0.52, 0.164, 0xd5a042, M.METAL, true);
  }
  if (end) return;
  const x = w / 2;
  f.box(x - 0.192, r - 0.86, 0.384, 0.24, 0.173, 0.18, navy, M.METAL, true);
  f.box(x - 0.09, r - 0.79, 0.18, 0.112, 0.18, 0.12, chalk);
  // The two branded gables have different lettering in 1359–61. The
  // shortest building at the north entrance is a two-bay boat/RV store.
  if (key === 'center') {
    // Big red letters with a dark edge over a grey strip, the family name in a white oval on top (1359; the numbers are left off).
    f.panel(x - 3.15, 2.45, 6.3, 0.3, 0.115, 0x37414b);
    stretched(ctx, f, x - 3.2, 2.78, 6.4, 0.98, 0.144, 'RENTALS', '#a8322f', '#2a2d31');
    const oval = (a, b, c, o) =>
      f.face(
        Array.from({ length: 16 }, (_, i) => f.p(x + a * Math.cos((i * Math.PI) / 8), 3.9 + b * Math.sin((i * Math.PI) / 8), o)),
        c,
      );
    oval(2.15, 0.27, 0x333836, 0.173);
    oval(2.09, 0.23, 0xeee9d8, 0.181);
    stretched(ctx, f, x - 1.6, 3.76, 3.2, 0.28, 0.193, 'LAUHOFF', '#283035');
    plant(ctx, f, w + 0.38, 0.28, false);
  } else if (key === 'south') {
    f.box(x - 1.35, 3.19, 2.7, 0.88, 0.11, 0.124, 0x18251b);
    f.panel(x - 1.32, 3.87, 2.64, 0.033, 0.133, 0x82ad46);
    f.panel(x - 1.32, 3.21, 2.64, 0.13, 0.133, 0x7fbf3f);
    letters(ctx, f, x - 1.3, 3.36, 2.6, 0.49, 0.127, 'LAUHOFF', '#94db54');
    plant(ctx, f, -0.47, 0.38, false);
  } else {
    f.box(x - 1.58, 2.71, 3.16, 1.05, 0.11, 0.125, 0x303633);
    f.panel(x - 1.52, 2.76, 3.04, 0.95, 0.123, chalk);
    letters(ctx, f, x - 1.44, 2.86, 2.88, 0.23, 0.148, 'BOAT & RV STORAGE', '#9c4034');
    const silhouette = (points) =>
      f.face(
        points.map(([a, b]) => f.p(x + a, b, 0.138)),
        0x334451,
      );
    silhouette([
      [-1.14, 3.21],
      [-0.36, 3.21],
      [-0.07, 3.42],
      [-1.29, 3.4],
    ]);
    silhouette([
      [-0.93, 3.42],
      [-0.48, 3.42],
      [-0.64, 3.59],
      [-0.9, 3.59],
    ]);
    f.panel(x + 0.19, 3.29, 0.96, 0.34, 0.149, dark);
    f.panel(x + 0.97, 3.29, 0.36, 0.22, 0.149, dark);
    for (const a of [0.31, 0.57, 0.83]) f.panel(x + a, 3.41, 0.17, 0.081, 0.161, chalk);
    for (const a of [0.32, 1.06]) f.panel(x + a, 3.2, 0.134, 0.117, 0.158, dark);
    plant(ctx, f, -0.41, 0.27, false);
  }
}
export function buildSouthElevation(ctx, s, elevation) {
  const angle = s.key === 'garage' ? 0.059 : s.key === 'blue' ? 0.026 : s.key === 'back' ? 0.084 : 0.01;
  const f = elevation(
    ctx,
    [s.x + s.width * 0.5 * angle, s.z + s.width * 0.5],
    [s.x - s.width * 0.5 * angle, s.z - s.width * 0.5],
  );
  function edge(u, d, v, t) {
    const [x, , z] = f.p(u, 0, d),
      [a, , b] = f.p(v, 0, t);
    return elevation(ctx, [x, z], [a, b]);
  }
  if (s.key === 'canopy') canopy(ctx, f);
  else if (s.key === 'garage') garage(ctx, f, s);
  else if (s.key === 'blue' || s.key === 'dormer') house(ctx, s, f, edge);
  else storage(ctx, f, s, edge);
}
