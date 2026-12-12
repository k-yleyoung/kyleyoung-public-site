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
  label(0.36, 3.73, 1.64, 0.5, 0.31, '714', '#222b31');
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

// The temple's public name is on Webster. The long side on Cherry has a
// raised rock-faced plinth, entry at basement level and a row of tall reveals.
function temple(ctx, west, south) {
  const { mat: M, near } = ctx;
  const clay = 0xc88c67;
  for (const e of [west, south]) {
    e.box(0, -0.64, e.L, 2.56, 0.133, 0.165, limestone, M.STONE);
    e.box(0, 1.9, e.L, 0.107, 0.168, 0.185, 0xa78267);
    if (!near) continue;
    // Stepped joints and varied stone faces along the open basement.
    for (let i = 0; i < 6; i++) {
      const y = i * 0.342 - 0.18;
      for (let j = i % 2 ? -0.47 : 0; j < e.L; j += 0.94) {
        const left = Math.max(0.01, j + 0.017),
          w = Math.min(e.L - 0.01, j + 0.929) - left;
        if (w <= 0) continue;
        e.panel(
          left,
          y,
          w,
          0.321,
          0.14 + 0.005 * (i % 2),
          [0xc2b8a5, 0xdbcfb5, 0xbcb4a3][(Math.round(j * 2) + i + 3) % 3],
          M.STONE,
        );
      }
    }
  }
  for (const u of [0, south.L - 3.27]) {
    south.box(u, 1.97, 3.27, 6.4, 0.34, 0.36, clay, M.BRICK);
    south.box(u, 8.33, 3.27, 0.083, 0.38, 0.45, limestone);
    south.panel(u + 0.74, 2.84, 1.72, 3.37, 0.356, bronze);
    south.panel(u + 0.82, 2.92, 1.61, 3.21, 0.375, clay, M.BRICK);
  }
  for (const u of [5.23, 7.66]) {
    south.window(u, 4.02, 1.75, 1.43, 0.12, limestone, 3, 3, 0.44);
    south.box(u - 0.08, 3.9, 1.91, 0.13, 0.29, 0.3, limestone);
    south.panel(u, 2.36, 1.75, 1.53, 0.037, 0xb97350, M.BRICK);
  }
  for (const u of [2.24, 10.45, 15.21, 19.96, 24.89, 27.46]) {
    west.window(u, 0.23, 1.33, 1.36, 0.161, alabaster, 3, 3, 0.61);
    west.box(u - 0.05, 0.15, 1.43, 0.084, 0.265, 0.21, limestone);
    west.box(u - 0.07, 1.62, 1.47, 0.29, 0.19, 0.18, clay, M.BRICK);
    if (u < 26) {
      west.panel(u - 0.018, 3.71, 1.4, 1.97, 0.056, bronze);
      west.window(u + 0.069, 3.79, 1.21, 1.81, 0.067, limestone, 2, 2, 0.41);
    }
  }
  west.box(5.37, -0.18, 2.29, 2.78, 0.234, 0.25, clay, M.BRICK);
  west.panel(5.71, -0.03, 1.6, 2.33, 0.263, 0x5c463c);
  for (const u of [5.86, 6.51]) {
    west.panel(u, 0.09, 0.63, 2.14, 0.28, 0xc5c1b7);
    west.panel(u + 0.218, 1.42, 0.22, 0.26, 0.297, iron);
  }
  if (!near) return;
  south.label(3.66, 6.32, 7.35, 0.74, 0.061, 'MASONIC TEMPLE', '#563925');
  south.label(3.62, 6.36, 7.35, 0.74, 0.082, 'MASONIC TEMPLE', '#f8edcc');
  for (const u of [0.19, 4.66, 8.97, 13.67, 18.36, 23.12, 28.77]) west.box(u, 2, 0.6, 6.18, 0.125, 0.135, clay, M.BRICK);
  for (let i = 0; i < 3; i++) west.box(5.74, -0.16, 1.54, 0.26 - i * 0.06, 0.57 + i * 0.24, 0.27, limestone, M.CONCRETE);
  for (const u of [13.76, 14.03]) {
    west.box(u, -0.2, 0.072, 8.47, 0.23, 0.14, bronze);
    for (const y of [1.33, 3.6, 6.38]) west.box(u - 0.03, y, 0.13, 0.048, 0.25, 0.19, iron);
  }
  west.box(13.54, 1.48, 0.43, 0.56, 0.34, 0.23, 0x999590);
  west.box(6.39, 2.41, 0.22, 0.13, 0.44, 0.28, iron);
  west.box(6.45, 2.53, 0.1, 0.13, 0.38, 0.12, alabaster, M.PLAIN, true);
}

export function buildCherryFront(ctx, site, elevation) {
  const { poly } = ctx.b;
  const edge = site.edge;
  const front = elevation(ctx, poly[(edge + 1) % poly.length], poly[edge]);
  if (site.kind === 'temple') temple(ctx, front, elevation(ctx, poly[0], poly.at(-1)));
  else if (site.kind === 'cherry') laundry(ctx, front, elevation);
  else serviceWall(ctx, front);
}
