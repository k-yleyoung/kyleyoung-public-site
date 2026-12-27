import { Color } from 'three';
// Cherry and Webster, one block west of the square. All dimensions are in
// metres. Keep the mapped walls for collision. The decorative brickwork and
// sign panels project in front of those planes, as on the Washington block.
const iron = 0x28282b;
const dark = 0x332827;
const limestone = 0xc6b9a0;
const alabaster = 0xe3dcc6;
const brick = 0x924c40;
const bronze = 0x825a49;

// Painted serif lettering outlined in ochre. A single alpha mask prevents
// two coincident labels drifting apart at oblique angles.
function cherryLettering(g, width, height) {
  g.font = 'bold ' + height * 1.01 + 'px Georgia, serif';
  g.lineWidth = height * 0.055;
  g.strokeStyle = '#ddb980';
  g.fillStyle = '#222a35';
  g.lineJoin = 'round';
  const text = 'CHERRY ST';
  const stride = width / text.length;
  for (let i = 0; i < text.length; i++) {
    const x = (i + 0.5) * stride;
    g.strokeText(text[i], x, height * 0.54, stride * 0.93);
    g.fillText(text[i], x, height * 0.54, stride * 0.93);
  }
}

// The 714 lettering is on the left return, below the stepped parapet (1118,
// 1120, 1140). The temporary paper banner is kept separate from the lettering.
function laundry(ctx, e, elevation) {
  const { p, face, box, panel, label, L } = e;
  const { mat: M, near } = ctx;
  const mid = L / 2;
  const wall = [
    [0, 4.38],
    [L, 4.38],
    [L, 4.75],
    [L - 2.34, 4.75],
    [mid + 2.5, 7.03],
    [mid + 2.5, 7.3],
    [mid - 2.5, 7.3],
    [mid - 2.5, 7.03],
    [2.34, 4.75],
    [0, 4.75],
  ];
  // The survey has a long ridge behind the taller false front. Fill both
  // roof slopes and the back end above the flat-roof shell.
  const [[x, z], , , [u, v]] = ctx.b.poly;
  const depth = Math.hypot(x - u, z - v);
  const ridge = 6.93;
  for (const [a, b] of [
    [0, mid],
    [mid, L],
  ]) {
    const ya = a === 0 ? 4.55 : ridge,
      yb = b === L ? 4.55 : ridge;
    face(
      [p(a, ya, 0), p(b, yb, 0), p(b, yb, -depth), p(a, ya, -depth)],
      0x888d91,
      M.METALROOF,
      Math.hypot(b - a, yb - ya),
      depth,
    );
  }
  face([p(L, 4.55, -depth), p(0, 4.55, -depth), p(mid, ridge, -depth)], brick, M.BRICK, L, ridge - 4.55);
  const line = wall.map(([u, y]) => p(u, y, 0.082));
  // Four planar sections keep the sloping caps aligned at either detail level.
  box(0, 4.37, L, 0.38, 0.12, 0.28, brick, M.VARIEGATED_BRICK, true);
  for (const [a, b, edge] of [
    [4, 7, [3, 8]],
    [5, 6, [4, 7]],
  ]) {
    const [i, j] = edge;
    const fill = [line[j], line[i], line[a], line[b]];
    // Use real brick units on the gable, including its visible reverse.
    const tex = [j, i, a, b].map((k) => wall[k]);
    const back = [j, i, a, b].map((k) => p(...wall[k], -0.18));
    const col = [0.288, 0.073, 0.052];
    ctx.buf.face(fill, col, M.VARIEGATED_BRICK, tex);
    ctx.buf.face(back.reverse(), col, M.VARIEGATED_BRICK, tex.reverse());
  }
  for (let i = 3; i < 8; i++) {
    const a = p(...wall[i], -0.19),
      b = p(...wall[i + 1], -0.19);
    const c = line[i],
      d = line[i + 1];
    face([c, a, b, d], limestone);
    face([c, d, [d[0], d[1] + 0.068, d[2]], [c[0], c[1] + 0.068, c[2]]], bronze);
  }
  panel(2.51, 0.32, L - 5.02, 1.99, 0.1, dark);
  for (let i = 0; i < 5; i++) {
    const step = (L - 5.1) / 5,
      u = 2.57 + i * step;
    face(e.rect(u, 0.41, step - 0.06, 1.83, 0.123), [0.1, 0.1, 0.18], M.GLASS);
  }
  for (const u of [0, L - 2.38]) box(u, -0.28, 2.38, 5.05, 0.227, 0.24, brick, M.VARIEGATED_BRICK);
  e.door(0.66, 0.02, 1.1, 2.29, 0.25, iron);
  e.awning(0.29, 2.52, 1.85, 0x253149);
  e.door(L - 1.76, 0.02, 1.1, 2.29, 0.25, iron);
  e.awning(L - 2.14, 2.52, 1.85, 0x253149);
  if (!near) return;
  // Looking back from Calhoun (1115), the cleaners' sign is perpendicular
  // to the wall. Both metal supports extend back to the north brick pier.
  const signU = L - 1.19;
  for (const y of [3.23, 4.32]) box(signU - .035, y, .07, .055, 1.95, 1.76, alabaster, M.PLAIN, true);
  box(signU - .051, 3.26, .102, 1.06, 1.9, 1.46, alabaster, M.PLAIN, true);
  for (const direction of [-1, 1]) {
    const end = (d) => {
      const [x, , z] = p(signU + direction * .06, 0, d);
      return [x, z];
    };
    const board = direction > 0 ? elevation(ctx, end(1.9), end(.44)) : elevation(ctx, end(.44), end(1.9));
    board.panel(.035, 3.29, 1.39, 1, 0, 0x66913d);
    board.label(.07, 3.63, 1.32, .31, .018, 'East Hills');
    board.label(.24, 3.36, .98, .22, .018, 'Cleaners');
    const mark = board.p;
    board.face([mark(.45, 4, .014), mark(1.01, 4, .014), mark(.73, 4.22, .014)], alabaster);
  }
  for (const u of [0.45, 2, 3.2, 9.98, 11.25, 12.88]) {
    const y = u < 2.4 || u > 11.8 ? 4.12 : 3.6;
    box(u, y, 0.11, 0.085, 0.28, 0.25, bronze);
  }
  // Draw thin staggered inlays around the two sign fields.
  function inlay(u, y, w, h, depth) {
    panel(u, y, w, h, depth, 0x563937);
    panel(u + 0.055, y + 0.055, w - 0.11, h - 0.11, depth + 0.008, 0x88584a, M.BRICK);
    const n = Math.ceil(w / 0.24);
    for (let i = 0; i < n; i++) {
      const tint = [0xb58560, 0x704338, 0xae795e, 0x755047, 0x59433e][i % 5];
      for (const level of [y + 0.024, y + h - 0.091])
        panel(u + (i * w) / n + 0.01, level, w / n - 0.015, 0.061, depth + 0.02, tint);
    }
  }
  inlay(0.2, 3.62, 1.96, 0.73, 0.264);
  inlay(mid - 3.65, 4.11, 7.3, 1.19, 0.18);
  ctx.signs.push({
    text: 'CHERRY ST',
    corners: e.rect(mid - 3.45, 4.245, 6.9, 0.905, 0.236),
    painted: true,
    drawLettering: cherryLettering,
  });
  inlay(mid - 2, 6.79, 4, 0.26, 0.16);
  box(mid - 0.69, 5.28, 1.38, 1.16, 0.24, 0.18, iron);
  panel(mid - 0.62, 5.35, 1.24, 1.02, 0.25, 0xc9a991, M.WOOD);
  box(2.48, 0.245, L - 4.96, 0.105, 0.24, 0.23, bronze);
  for (const u of [2.56, 8.55]) {
    box(u, 3.66, 3.1, 0.061, 0.13, 0.13, limestone);
    for (const a of [u, u + 3.04]) panel(a, 3.26, 0.06, 0.4, 0.137, limestone);
  }
  panel(2.97, 2.57, 2.28, 1, 0.16, alabaster);
  label(3.13, 3.14, 1.96, 0.33, 0.18, "GOIN' POSTAL", '#263455');
  label(3.05, 2.86, 2.12, 0.25, 0.18, 'COMING SOON', '#ba4639');
  label(3.24, 2.655, 1.74, 0.17, 0.18, 'POSTAL SERVICES', '#252748');
  // Window lights and the enamel lamp above them.
  panel(4.4, 1.85, 0.88, 0.29, 0.16, iron);
  label(4.44, 1.89, 0.8, 0.22, 0.18, 'OPEN', '#93ff67');
  panel(8.45, 1.03, 1.43, 0.63, 0.15, iron);
  for (const u of [8.44, 9.88]) panel(u, 1.04, 0.027, 0.61, 0.175, 0x88db68);
  label(8.65, 1.34, 1.03, 0.24, 0.18, 'SHIRT', '#ff7669');
  label(8.51, 1.09, 1.31, 0.23, 0.18, 'LAUNDRY', '#ff7669');
  box(mid - 0.037, 3.98, 0.074, 0.09, 0.61, 0.58, iron);
  box(mid - 0.041, 3.76, 0.082, 0.28, 0.61, 0.085, iron);
  box(mid - 0.31, 3.67, 0.62, 0.11, 0.81, 0.46, iron, M.PLAIN, true);
  box(mid - 0.18, 3.63, 0.36, 0.043, 0.76, 0.31, alabaster);
  // Ribbed standing seams above the entrance.
  for (let i = 0; i < 6; i++) {
    const u = 0.38 + i * 0.33;
    face([p(u, 2.54, 1.25), p(u + 0.022, 2.54, 1.25), p(u + 0.022, 3.08, 0.09), p(u, 3.08, 0.09)], iron);
  }
  box(2.18, 1, 0.32, 0.23, 0.32, 0.19, iron);
  panel(2.22, 1.12, 0.24, 0.046, 0.33, limestone);
}

// Blank street wall behind the perpendicular parking, ribbed soldier courses
// and a narrow service door towards Webster. See 1118 through 1120.
function serviceWall(ctx, e) {
  const { L, box, panel } = e;
  box(0, 2.92, L, 0.78, 0.06, 0.08, bronze, ctx.mat.BRICK);
  box(0, 3.67, L, 0.08, 0.09, 0.17, limestone);
  e.door(2.08, 0.12, 1.14, 2.17, 0.12, iron);
  if (!ctx.near) return;
  for (let u = 0; u < L - 0.1; u += 0.158) panel(u, 2.96, 0.019, 0.65, 0.079, 0xa47a65);
  for (const u of [1.14, 14.68, 27.85]) {
    box(u, 3.18, 0.54, 0.24, 0.23, 0.21, iron);
    panel(u + 0.044, 3.21, 0.45, 0.093, 0.25, alabaster);
  }
  for (const u of [0.4, 10.08, 24.18, L - 0.36]) {
    box(u, -0.21, 0.103, 3.87, 0.169, 0.156, iron);
    for (const y of [0.43, 1.83, 3.28]) box(u - 0.022, y, 0.15, 0.051, 0.189, 0.18, bronze);
  }
  for (const u of [2, 2.59, 3.18]) box(u, 0.02, 0.57, 0.14, 0.59, 0.59, limestone, ctx.mat.CONCRETE);
  // Low rooftop plant sits clear of the cap.
  for (const u of [5.7, 18, 21]) {
    box(u, 3.8, 1.49, 0.7, -2.36, 1.35, 0xc5b69d, ctx.mat.PLAIN, true);
    for (let j = 0; j < 6; j++) panel(u + 0.12, 3.94 + j * 0.075, 1.25, 0.032, -2.34, iron);
  }
}

// The temple's public name is on Webster. Its newer brick front on Cherry and Webster stands in shallow projections over a rock-faced
// base (1121, 1124, 1141). Behind it the hall is older dark brick, and its north seven metres are a low lean-to under a raised
// pale metal wall (5879, June 2026; heights from the LiDAR).
const clay = 0xc88c67, oldBrick = 0x874838, roughBrick = 0x9c604b, rust = 0x8c4a38, warmBrick = 0xb0654a, lowBrick = 0x8b4b39, panelling = 0xe2e3df, reveal = 0xa06a4a, base = 1.92;
// West side, north to south: from, to, projection, top.
const WEST = [[0, 4, 0, 6.55], [4, 8.43, 0.3, 6.75], [8.43, 11.7, 0, 8.4], [11.7, 24.2, 0.3, 8.62], [24.2, 29.63, 0, 8.45]];
const SOUTH = [[0, 4.33, 0.34, 8.62], [4.33, 10.55, 0, 8.4], [10.55, 14.64, 0.34, 8.55]];
const TALL = 5.79, ROOF = 8.3;

/** A brick wall from u0 to u1 with real openings: [u, y, w, h, reveal]. */
function pierced(ctx, e, u0, u1, y0, y1, d, colour, holes = []) {
  const { mat: M } = ctx, list = ctx.near ? holes : [];
  let at = u0;
  for (const [u, y, w, h, r] of list) {
    if (u > at) e.panel(at, y0, u - at, y1 - y0, d, colour, M.BRICK);
    if (y > y0) e.panel(u, y0, w, y - y0, d, colour, M.BRICK);
    e.panel(u, y + h, w, y1 - y - h, d, colour, M.BRICK);
    const [a, b, k, l] = e.rect(u, y, w, h, d), [i, j, m, n] = e.rect(u, y, w, h, d - r);
    e.face([a, i, n, l], reveal, M.BRICK, r, h);
    e.face([j, b, k, m], reveal, M.BRICK, r, h);
    e.face([n, m, k, l], reveal, M.BRICK, w, r);
    e.face([a, b, j, i], limestone, M.STONE, w, r);
    at = u + w;
  }
  if (u1 > at) e.panel(at, y0, u1 - at, y1 - y0, d, colour, M.BRICK);
  // The ends of a projection.
  if (d > 0) for (const [u, turn] of [[u0, false], [u1, true]]) {
    const v = [e.p(u, y0, 0), e.p(u, y0, d), e.p(u, y1, d), e.p(u, y1, 0)];
    e.face(turn ? v.reverse() : v, colour, M.BRICK, d, y1 - y0);
  }
}
/** Rock-faced courses in front of a limestone base. */
function rockFace(ctx, e, u0, u1, d) {
  const { mat: M } = ctx, h = 0.4;
  e.box(u0, -0.64, u1 - u0, base + 0.64, d + 0.1, d + 0.1, limestone, M.STONE);
  if (!ctx.near) return;
  for (let i = 0; i < 5; i++)
    for (let u = u0 - (i % 2 ? 0.45 : 0), j = 0; u < u1 - 0.02; u += 0.9, j++) {
      const a = Math.max(u0 + 0.01, u + 0.02), w = Math.min(u1 - 0.01, u + 0.88) - a;
      if (w > 0) e.panel(a, base - (i + 1) * h + 0.02, w, h - 0.045, d + 0.135 + 0.012 * ((i + j) % 2), [0xc9c0ae, 0xdbd2bd, 0xbfb7a7][(j * 2 + i) % 3], M.STONE);
    }
}
function temple(ctx, west, south) {
  const { mat: M, near, b, buf } = ctx, [, nw, ne, se, notch, sw] = b.poly;
  const coping = (e, u0, u1, d, top, back = 0.35) => near && e.box(u0 - 0.03, top, u1 - u0 + 0.06, 0.09, d + 0.04, d + 0.04 + back, 0xd9d5c9, M.CONCRETE, true);
  const tall = (y = 3.82) => [y - 0.92, 5.67 - y + 0.92];
  const holes = {
    0: [[1.8, 3.1, 0.62, 1.3, 0.16]],
    1: [],
    2: [[9.66, 3.02, 0.82, 1.34, 0.16]],
    3: [13.7, 16.95, 18.62, 21.65].map((u) => [u, tall()[0], 1.02, tall()[1], 0.25]),
    4: [[26.95, tall()[0], 1.02, tall()[1], 0.22]],
  };
  WEST.forEach(([u0, u1, d, top], k) => {
    if (k === 1) {
      // The side entrance, set back in a brick surround that runs down to the walk.
      const door = [5.45, base, 1.5, 0.65, 0.3];
      pierced(ctx, west, u0, TALL, base, top, d, clay, near ? [[5.45, base, TALL - 5.45, 0.65, 0.3]] : []);
      pierced(ctx, west, TALL, u1, base, 8.75, d, clay, near ? [[TALL, base, 5.45 + 1.5 - TALL, 0.65, 0.3]] : []);
      rockFace(ctx, west, u0, 4.72, d); rockFace(ctx, west, 7.67, u1, d);
      for (const u of [4.72, 6.95]) west.box(u, -0.64, 0.73, base + 0.64, d + 0.06, 0.4, clay, M.BRICK);
      west.panel(door[0], -0.3, door[2], 2.87, 0.05, 0xe4e2dc);
      coping(west, u0, TALL, d, top); coping(west, TALL, u1, d, 8.75);
      return;
    }
    pierced(ctx, west, u0, u1, base, top, d, clay, holes[k]);
    rockFace(ctx, west, u0, u1, d);
    coping(west, u0, u1, d, top);
  });
  SOUTH.forEach(([u0, u1, d, top], k) => {
    pierced(ctx, south, u0, u1, base, top, d, clay, [[[1.42, 2.8, 1.56, 2.6, 0.09]], [[6.45, 2.7, 1.2, 2.65, 0.22], [8.25, 2.7, 1.2, 2.65, 0.22]], [[11.96, 2.8, 1.42, 2.55, 0.09]]][k]);
    rockFace(ctx, south, u0, u1, d);
    coping(south, u0, u1, d, top);
  });

  // The parapet's back over the low roof, and the older brick of the other sides.
  const north = ctx.side(ne, nw), east = ctx.side(se, ne), L = north.L, X = (x) => L - (x - nw[0]);
  west.panel(0, 5.4, TALL, 1.3, -0.33, clay, M.BRICK);
  west.box(TALL, 5.4, 2.7, 3.35, 0, 0.33, clay, M.BRICK);
  north.box(L - 0.33, base, 0.33, 4.63, 0, 0.3, clay, M.BRICK);
  north.panel(0, 2.37, L, 3.25, 0, oldBrick, M.BRICK);
  north.box(0, -1.4, L, 3.77, 0.035, 0.035, roughBrick, M.VARIEGATED_BRICK);
  const long = east.L - 6.9;
  // The alley side has a browner lower storey with bricked-up windows, and a chimney (5590, 5904).
  east.panel(0, -1.4, long, 6.1, 0, lowBrick, M.BRICK); east.panel(0, 4.7, long, 3.88, 0, warmBrick, M.BRICK);
  east.panel(long, -1.4, 6.9, 7, 0, lowBrick, M.BRICK);
  east.box(long - 5.6, 7.6, 1.05, 2.35, 0, 0.9, warmBrick, M.BRICK, true);
  if (near) {
    for (const u of [1.75, 5.2, 7.6]) { east.panel(u, 1.7, 1, 2.75, 0.04, 0x935541, M.BRICK); east.box(u - 0.05, 1.6, 1.1, 0.1, 0.09, 0.09, limestone, M.STONE); }
    east.window(1.55, 0.12, 1.1, 0.8, 0.05, alabaster, 2, 1, 0.4);
    coping(east, 0, long, 0, 8.58, 0.3);
  }
  for (const [a, e] of [[sw, notch], [notch, se]]) ctx.side(a, e).panel(0, -1.4, Math.hypot(e[0] - a[0], e[1] - a[1]), 9.9, 0, oldBrick, M.BRICK);

  // Roofs: the hall behind the raised wall, and the lean-to in front of it that falls away to the east.
  const zf = 1607.6, y = (v) => ctx.floor + v, w0 = nw[0] + 0.05, flat = (pts, c, m = M.MEMBRANE) => buf.face(pts, ctx.rgb(c), m, pts.map(([x, , z]) => [x, z]));
  const step = [[58.2, zf], [60.9, zf], [60.9, 1606.5], [63.65, 1604.2], [69.6, 1604.2], [71.9, 1606.8], [71.9, zf], [74.6, zf]];
  flat([[w0, y(ROOF), se[1]], [se[0], y(ROOF), se[1]], [ne[0], y(ROOF), zf], [w0, y(ROOF), zf]], 0x9b9c99);
  flat([[b.poly[0][0], y(ROOF), b.poly[0][1]], [sw[0], y(ROOF), sw[1]], [notch[0], y(ROOF), se[1]], [w0, y(ROOF), se[1]]], 0x9b9c99);
  flat([[60.9, y(ROOF), zf], [71.9, y(ROOF), zf], [71.9, y(ROOF), 1606.8], [60.9, y(ROOF), 1606.5]], 0x9b9c99);
  flat([[60.9, y(ROOF), 1606.5], [71.9, y(ROOF), 1606.8], [69.6, y(ROOF), 1604.2], [63.65, y(ROOF), 1604.2]], 0x9b9c99);
  flat([[w0, y(6.35), zf], [72.5, y(6.35), zf], [72.5, y(5.6), nw[1]], [w0, y(5.6), nw[1]]], 0xb9b9b4);
  flat([[72.5, y(6.35), zf], [ne[0], y(5.62), zf], [ne[0], y(5.6), ne[1]]], 0xb9b9b4);
  flat([[72.5, y(6.35), zf], [ne[0], y(5.6), ne[1]], [72.5, y(5.6), nw[1]]], 0xb9b9b4);
  step.slice(1).forEach((p, i) => {
    const e = ctx.side(p, step[i]);
    e.panel(0, 5.55, e.L, ROOF - 5.55, 0, panelling, M.METAL);
    e.box(-0.04, ROOF - 0.12, e.L + 0.08, 0.2, 0.1, 0.12, rust, M.METAL);
    if (near) for (let u = 1.2; u < e.L - 0.3; u += 1.2) e.panel(u, 5.6, 0.03, ROOF - 5.75, 0.035, 0xb4b6b3, M.METAL);
    if (near && (i === 0 || i === 6)) {
      const u = i ? 0.25 : 0.5;
      e.panel(u, 7.4, 0.85, 0.62, 0.035, 0xe6e6e2);
      for (let k = 0; k < 4; k++) e.panel(u + 0.06, 7.47 + k * 0.13, 0.73, 0.05, 0.065, 0x8f9391);
    }
  });
  north.box(0, 5.46, L - 0.33, 0.18, 0.12, 0.14, rust, M.METAL);
  if (!near) {
    for (const [k, list] of Object.entries(holes)) for (const [u, v, w, h] of list) west.window(u, k > 2 ? v + 0.92 : v, w, k > 2 ? h - 0.92 : h, WEST[k][2] + 0.035, alabaster, 1, 3, 0.4);
    for (const u of [6.45, 8.25]) south.window(u, 4.1, 1.2, 1.25, 0.035, alabaster, 1, 3, 0.44);
    for (const x of [60.76, 62.66, 65.43, 68.1]) north.window(X(x) - 0.45, 3.2, 0.9, 1.9, 0.035, alabaster, 1, 2, 0.4);
    return;
  }

  // Windows: pale metal sashes deep in the brick, the tall ones over a sunk brick panel.
  for (const [k, list] of Object.entries(holes)) for (const [u, v, w, h, r] of list) {
    const d = WEST[k][2] - r + 0.03, sunk = k > 2 ? 0.92 : 0;
    if (sunk) { west.panel(u, v, w, sunk, WEST[k][2] - 0.07, clay, M.BRICK); west.box(u, v + sunk - 0.05, w, 0.06, WEST[k][2] - 0.03, r - 0.03, limestone); }
    west.window(u, v + sunk, w, h - sunk, d, alabaster, 1, 3, 0.44);
  }
  for (const u of [6.45, 8.25]) { south.panel(u, 2.7, 1.2, 1.4, -0.06, clay, M.BRICK); south.box(u, 4.04, 1.2, 0.06, -0.02, 0.2, limestone); south.window(u, 4.1, 1.2, 1.25, -0.19, alabaster, 1, 3, 0.44); }
  for (const [u, w, v, h] of [[1.42, 1.56, 2.8, 2.6], [11.96, 1.42, 2.8, 2.55]]) south.panel(u, v, w, h, 0.25, clay, M.BRICK);
  for (const [u, w, d] of [[1.65, 0.86, 0], [9.6, 0.9, 0], [13.7, 1, 0.3], [16.98, 0.95, 0.3], [18.65, 0.95, 0.3], [21.75, 0.95, 0.3]]) west.window(u, 0.6, w, 1.3, d + 0.18, alabaster, 1, 2, 0.5);
  // North side: four tall sashes under brick arches, a cellar window, and two downpipes.
  const sash = (x, v, w, h) => {
    const u = X(x) - w / 2;
    north.window(u, v, w, h, 0.07, alabaster, 1, 2, 0.4);
    const arc = [0, 1, 2, 3, 4].map((i) => north.p(u + (w * i) / 4, v + h + 0.17 * Math.sin((i * Math.PI) / 4), 0.07));
    for (let i = 0; i < 4; i++) north.face([north.p(u + w / 2, v + h - 0.01, 0.07), arc[i + 1], arc[i]], alabaster);
    north.box(u - 0.12, v - 0.12, w + 0.24, 0.12, 0.13, 0.12, limestone, M.STONE);
  };
  for (const x of [60.76, 62.66, 65.43, 68.1]) sash(x, 3.2, 0.92, 1.78);
  sash(68.2, 0.2, 1, 1.3);
  for (const x of [58.75, 66.9]) north.box(X(x), x < 60 ? 2.4 : -0.2, 0.11, x < 60 ? 3.1 : 5.7, 0.14, 0.11, rust, M.METAL);
  rockFace(ctx, north, L - 0.62, L, 0.05);

  south.label(4.45, 6.33, 5.95, 0.62, 0.061, 'MASONIC TEMPLE', '#563925');
  south.label(4.41, 6.37, 5.95, 0.62, 0.092, 'MASONIC TEMPLE', '#f4f2ea');
  // Double door, its lamp and slab, the conduit beside the next projection, and the meter.
  for (const u of [5.5, 6.22]) {
    west.panel(u, -0.2, 0.68, 2.7, 0.085, 0xefede8);
    west.panel(u + 0.24, 1.55, 0.2, 0.26, 0.12, iron);
  }
  west.box(5.3, -0.35, 1.8, 0.2, 0.75, 0.45, limestone, M.CONCRETE);
  west.box(6.1, 2.86, 0.2, 0.13, 0.62, 0.32, iron);
  west.box(6.12, 2.74, 0.16, 0.12, 0.6, 0.14, alabaster, M.PLAIN, true);
  west.box(11.5, 1.9, 0.09, 4.3, 0.2, 0.09, 0xa9adab, M.METAL);
  west.box(11.28, 1.2, 0.4, 0.72, 0.38, 0.22, 0xb9bdba, M.METAL);
  west.panel(28.75, 2.45, 0.6, 0.5, 0.035, 0xa9a5a0, M.STONE);
  // The old corner sign: a blank blade on two brackets, pointing at the crossing.
  const [cx, cz] = b.poly[0], blade = ctx.side([cx - 0.05, cz + 0.4], [cx - 1.05, cz + 1.4]);
  blade.box(0.45, 3.3, 0.6, 2.8, 0.15, 0.3, 0xa39a70, M.METAL, true);
  for (const [d, c] of [[0.185, 0x46558a], [-0.185, 0xa9b0ae]]) blade.panel(0.51, 3.5, 0.48, 2.4, d, c, M.METAL);
  for (const v of [3.85, 5.4]) blade.box(-0.3, v, 0.8, 0.06, 0.03, 0.06, iron, M.METAL, true);
  // Low masonry planters under the two blank panels.
  for (const [u, w, top] of [[2.7, 1.5, 1.25], [10.9, 3.6, 1.12]]) south.box(u, -0.3, w, top + 0.3, 1.5, 1.03, 0xa99b84, M.STONE);
}

export function buildCherryFront(ctx, site, elevation) {
  const { poly } = ctx.b;
  const edge = site.edge;
  const front = elevation(ctx, poly[(edge + 1) % poly.length], poly[edge]);
  if (site.kind === 'temple') temple({ ...ctx, side: (a, b) => elevation(ctx, a, b), rgb: (c) => new Color(c).toArray() }, front, elevation(ctx, poly[0], poly.at(-1)));
  else if (site.kind === 'cherry') laundry(ctx, front, elevation);
  else serviceWall(ctx, front);
}
