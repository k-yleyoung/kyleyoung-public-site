import { paintPioneer } from './civic-murals.js';
// Washington's west side, starting at the Calhoun corner. All heights are
// relative to the surveyed shop floor. The shop windows sit forward of
// the entrance, keeping the recess outside the mapped building shell.
const ivory = 0xeee3cd,
  stone = 0xd5c4a8,
  red = 0x933d34,
  wine = 0x74312b;
const ink = 0x222627,
  slate = 0x414646,
  brass = 0xc7a361,
  white = 0xeeeae0;

function diamond(f, u, y, r, d, light, shade) {
  const q = (x, h) => f.p(u + x, y + h, d);
  const ring = [q(0, r), q(-r, 0), q(0, -r), q(r, 0)];
  for (let i = 0; i < 4; i++)
    f.face([ring[i], ring[(i + 1) % 4], f.p(u, y, d + 0.041)], i === 0 || i === 3 ? light : shade);
}

// Cast cornice with paired end brackets, a field of raised panels and a
// shallow dentil course in the shadow of the projecting lip.
function cornice(f, H, trim, accent) {
  const { L, box, panel } = f;
  box(0, H - 1.31, L, 0.113, 0.18, 0.174, accent);
  box(0, H - 1.21, L, 0.84, 0.131, 0.126, trim);
  box(0, H - 0.41, L, 0.088, 0.31, 0.32, accent);
  box(0, H - 0.325, L, 0.115, 0.414, 0.414, trim);
  box(0, H - 0.212, L, 0.1, 0.469, 0.479, accent);
  box(0, H - 0.113, L, 0.127, 0.556, 0.566, trim);
  const n = 4;
  const pitch = (L - 0.48) / n;
  for (let i = 0; i < n; i++) {
    const x = 0.24 + i * pitch;
    panel(x + 0.14, H - 1.057, pitch - 0.28, 0.436, 0.15, accent);
    panel(x + 0.186, H - 1.018, pitch - 0.372, 0.359, 0.162, trim);
    diamond(f, x + pitch / 2, H - 0.842, 0.132, 0.174, ivory, stone);
  }
  for (let i = 0; i <= n; i++) {
    const x = 0.24 + i * pitch;
    box(x - 0.091, H - 1.17, 0.182, 0.758, 0.243, 0.121, accent);
    box(x - 0.063, H - 1.12, 0.126, 0.664, 0.299, 0.086, trim);
    box(x - 0.111, H - 0.692, 0.222, 0.279, 0.353, 0.21, trim);
    box(x - 0.134, H - 0.55, 0.268, 0.153, 0.438, 0.314, trim);
    box(x - 0.084, H - 1.225, 0.168, 0.116, 0.302, 0.147, trim);
  }
  for (let j = 0; j < n * 7; j++) {
    const x = 0.24 + ((j + 0.5) * pitch) / 7;
    if (j % 7 !== 0 && j % 7 !== 6) box(x - 0.04, H - 0.568, 0.085, 0.16, 0.294, 0.172, trim);
  }
}

function sash(f, u, y, w, h, d, casing, trim) {
  // Dark perimeter reveals surround a pair of vertically sliding lights.
  f.box(u, y, w, h, d, 0.13, casing);
  f.window(u + 0.064, y + 0.096, w - 0.128, h - 0.176, d + 0.009, trim, 1, 1, 0.255);
  f.box(u + 0.088, y + h * 0.49, w - 0.176, 0.058, d + 0.076, 0.067, trim);
  f.box(u - 0.078, y - 0.076, w + 0.156, 0.116, d + 0.123, 0.208, ivory);
  f.box(u - 0.059, y + h - 0.025, w + 0.118, 0.093, d + 0.079, 0.15, casing);
}

function projectingBay(ctx, f, north) {
  const { L, box, panel, p, face } = f;
  const trim = north ? ivory : 0xe6d8be;
  const edge = north ? 0xbba788 : 0xa85e50;
  const w = 2.48,
    x = (L - w) / 2;
  // The projection continues behind the upper and lower cornice mouldings.
  box(x, 4.43, w, 3.548, 0.746, 0.754, trim);
  box(x - 0.089, 4.37, w + 0.178, 0.124, 0.847, 0.86, edge);
  box(x - 0.045, 4.49, w + 0.09, 0.091, 0.813, 0.826, ivory);
  box(x - 0.065, 7.86, w + 0.13, 0.132, 0.844, 0.856, edge);
  box(x - 0.132, 7.991, w + 0.264, 0.119, 0.958, 0.964, trim);
  box(x - 0.15, 8.11, w + 0.3, 0.051, 0.977, 0.98, slate);
  for (let i = 0; i < 2; i++) {
    const u = x + 0.152 + i * 1.122;
    sash(f, u, 5.208, 1.054, 2.441, 0.784, trim, north ? 0x5e5144 : wine);
    panel(u, 4.674, 1.054, 0.389, 0.761, edge);
    panel(u + 0.044, 4.718, 0.966, 0.301, 0.772, trim);
    diamond(f, u + 0.527, 4.867, 0.115, 0.775, ivory, stone);
  }
  for (const u of [x + 0.059, L / 2, x + w - 0.059]) {
    box(u - 0.048, 5.147, 0.096, 2.653, 0.899, 0.162, trim);
    box(u - 0.067, 7.624, 0.134, 0.144, 0.931, 0.178, edge);
    box(u - 0.068, 5.079, 0.136, 0.118, 0.941, 0.176, edge);
  }
  for (const sign of [-1, 1]) {
    const u = L / 2 + (sign * w) / 2;
    const flank = north ? red : edge;
    const outside = (a, b, c, d, col) => {
      const pts = [
        p(u + 0.009 * sign, a, c),
        p(u + 0.009 * sign, a, d),
        p(u + 0.009 * sign, b, d),
        p(u + 0.009 * sign, b, c),
      ];
      face(sign > 0 ? pts.reverse() : pts, col);
    };
    outside(4.637, 7.731, 0.094, 0.705, flank);
    if (north) {
      // Painted squares return around the corner onto the bay cheeks.
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 15; j++) {
          if ((i + j) % 2) continue;
          const a = 4.637 + j * 0.206,
            c = 0.094 + i * 0.202;
          const pts = [
            p(u + 0.015 * sign, a, c),
            p(u + 0.015 * sign, a, c + 0.202),
            p(u + 0.015 * sign, a + 0.206, c + 0.202),
            p(u + 0.015 * sign, a + 0.206, c),
          ];
          face(sign > 0 ? pts.reverse() : pts, ivory);
        }
    } else outside(4.736, 7.631, 0.15, 0.64, trim);
    const inner = u + sign * 0.231;
    if (north) {
      panel(inner - 0.173, 5.06, 0.346, 2.766, 0.036, ivory);
      for (let j = 0; j < 16; j++) panel(inner - 0.173 + (j % 2) * 0.173, 5.06 + j * 0.173, 0.173, 0.173, 0.042, red);
    } else {
      box(inner - 0.053, 4.945, 0.106, 2.957, 0.101, 0.098, edge);
    }
    const jambWidth = north ? 0.992 : 0.884;
    const center = L / 2 + sign * (L / 2 - jambWidth / 2 - 0.307);
    sash(f, center - jambWidth / 2, 5.096, jambWidth, 2.556, 0.167, trim, north ? slate : wine);
  }
}

function calhoun(ctx, edge) {
  const { b, mat: M, top: H } = ctx;
  const side = edge(ctx, b.poly[1], b.poly[0]);
  const { L, box, panel } = side;
  box(0, H - 0.27, L, 0.183, 0.266, 0.272, stone);
  for (const y of [4.291, 4.938, 7.604]) box(0, y, L, 0.138, 0.098, 0.104, stone, M.STONE);
  // The courses pass behind the raised arched frames. Deeper glazing sits
  // inside each archivolt with a separate keystone and projecting sill.
  const n = 10,
    pitch = (L - 1.06) / n;
  for (let i = 0; i < n; i++) {
    const x = 0.53 + (i + 0.5) * pitch;
    side.arch(x - 0.606, 5.126, 1.212, 2.767, 0.118, slate, 0xb56a4e);
    side.window(x - 0.548, 5.121, 1.096, 2.296, 0.135, ivory, 1, 1, 0.22 + i * 0.011);
    box(x - 0.69, 5.01, 1.38, 0.125, 0.238, 0.179, stone);
    box(x - 0.104, 7.813, 0.208, 0.274, 0.21, 0.144, stone);
    for (const offset of [-0.665, 0.665]) panel(x + offset - 0.062, 5.129, 0.124, 2.333, 0.134, 0x934a39, M.BRICK);
  }
  for (const u of [0.312, L * 0.504, L - 0.36]) {
    box(u, -0.32, 0.098, H - 0.065, 0.128, 0.119, slate);
    for (const y of [1.04, 3.61, 6.84]) box(u - 0.019, y, 0.136, 0.058, 0.151, 0.114, stone);
  }
}

// A sloping canvas canopy with individually rounded hems and side returns.
function scallops(f, y, c) {
  const { p, face, L } = f;
  const left = 0.19,
    w = L - 0.38;
  f.awning(left, y, w, c);
  const n = Math.round(w / 0.34),
    step = w / n;
  for (let i = 0; i < n; i++) {
    const x = left + step * (i + 0.5);
    const hem = (t) => p(x - (Math.cos(t) * step) / 2, y - 0.166 - Math.sin(t) * 0.093, 1.243);
    for (let j = 0; j < 6; j++) face([p(x, y - 0.16, 1.243), hem((j * Math.PI) / 6), hem(((j + 1) * Math.PI) / 6)], c);
  }
}

function flowers(ctx, f, u, w) {
  const { box, p, face } = f;
  box(u, 0.282, w, 0.267, 0.903, 0.448, 0x5f5448, ctx.mat.WOOD, true);
  box(u - 0.03, 0.536, w + 0.06, 0.067, 0.934, 0.485, white);
  box(u + 0.023, 0.594, w - 0.046, 0.038, 0.876, 0.35, 0x4e422c);
  for (let i = 0; i < 10; i++) {
    const x = u + 0.072 + ((w - 0.144) * i) / 9;
    const h = 0.676 + 0.077 * Math.sin(i * 4.17),
      d = 0.777 + 0.07 * Math.cos(i * 2.2);
    for (const s of [-1, 1]) {
      const points = [p(x - 0.071, 0.578, d), p(x + 0.065, 0.578, d), p(x + s * 0.14, h + 0.106, d + 0.15)];
      face(points, s < 0 ? 0x49612b : 0x7d8d37);
      face(points.reverse(), 0x657734);
    }
    diamond(f, x, h + 0.045, 0.057, d + 0.086, [0xd94e48, 0xf6d577, 0xd5576e][i % 3], 0xad3945);
  }
}

function storefront(ctx, f, s) {
  const { L, box, panel, p, face } = f;
  const { mat: M } = ctx;
  const north = s.key === 'north',
    pale = s.key === 'pale';
  const frame = north ? ink : pale ? white : 0x704b3c;
  const base = north ? wine : pale ? 0xe5e2d8 : 0xb29a76;
  const center = L / 2;
  panel(0.125, -0.245, L - 0.25, 3.764, 0.023, ink);
  // Splayed display returns keep the doorway tucked under the transom.
  const a = center - 0.625,
    b = center + 0.625;
  const d = 0.479;
  for (const side of [-1, 1]) {
    const left = side < 0 ? 0.183 : b + 0.28;
    const right = side < 0 ? a - 0.28 : L - 0.183;
    const w = right - left;
    const u = side < 0 ? right : left;
    const jamb = side < 0 ? a : b;
    box(left, -0.238, w, 0.854, d, d - 0.026, base);
    panel(left + 0.072, 0.104, w - 0.144, 0.399, d + 0.009, north ? red : base);
    box(left, 0.584, w, 0.085, d + 0.054, d, frame);
    box(left, 0.669, w, 2.44, d - 0.06, d - 0.094, frame);
    for (let j = 0; j < 2; j++) {
      const x = left + 0.052 + (j * (w - 0.026)) / 2;
      face(f.rect(x, 0.703, (w - 0.135) / 2, 1.764, d - 0.036), [0, 0, 0.23 + j * 0.06], M.GLASS);
      face(f.rect(x, 2.563, (w - 0.135) / 2, 0.451, d - 0.036), [0, 0, 0.165], M.GLASS);
    }
    for (const t of [left, left + w / 2 - 0.026, right - 0.052]) box(t, 0.64, 0.052, 2.49, d + 0.016, 0.089, frame);
    box(left, 2.465, w, 0.088, d + 0.024, 0.108, frame);
    const angled = (bottom, top, col, mat) => {
      const v = [p(u, bottom, d - 0.021), p(jamb, bottom, 0.121), p(jamb, top, 0.121), p(u, top, d - 0.021)];
      face(side < 0 ? v : v.reverse(), col, mat);
    };
    angled(0.018, 0.659, base, M.PLAIN);
    angled(0.659, 2.465, [0, 0, 0.25], M.GLASS);
    angled(2.465, 3.114, frame, M.PLAIN);
    box(jamb - 0.032, 0.022, 0.064, 3.092, 0.159, 0.132, frame);
    if (pale) flowers(ctx, f, left + 0.09, w - 0.18);
  }
  box(a - 0.28, 0.005, b - a + 0.56, 0.065, d + 0.018, d + 0.025, stone, M.CONCRETE);
  f.door(a + 0.032, 0.064, b - a - 0.064, 2.386, 0.084, frame);
  f.window(a + 0.038, 2.449, b - a - 0.076, 0.646, 0.115, frame, 1, 1, 0.184);
  box(a + 0.914, 0.984, 0.047, 0.33, 0.218, 0.09, brass);
  for (const u of [0, L - 0.17]) {
    box(u, -0.19, 0.17, 3.606, 0.517, 0.526, frame);
    box(u - 0.014, 0.025, 0.198, 0.319, 0.549, 0.552, base);
    box(u - 0.014, 3.204, 0.198, 0.213, 0.552, 0.554, base);
  }
  if (north) {
    box(0.084, 3.086, L - 0.168, 1.137, 0.526, 0.517, ink);
    box(center - 1.08, 3.177, 2.16, 0.899, 0.616, 0.103, ivory);
    panel(center - 1.02, 3.232, 2.04, 0.785, 0.63, red);
    f.label(center - 0.804, 3.263, 1.608, 0.724, 0.641, s.text);
    for (const u of [0.901, L - 0.901]) diamond(f, u, 3.62, 0.143, 0.552, brass, stone);
  } else {
    const panelColor = pale ? 0x2f3a38 : 0x6e3e33;
    box(0.073, 3.217, L - 0.146, 1.006, 0.503, 0.508, panelColor);
    box(0.076, 4.154, L - 0.152, 0.096, 0.616, 0.613, ivory);
    const inset = pale ? 0.79 : 0.281;
    f.label(inset, 3.358, L - 2 * inset, 0.645, 0.521, s.text);
    if (pale) f.awning(0.189, 2.522, L - 0.378, 0x455d54);
    else scallops(f, 2.573, 0xc6a77a);
  }
}

export function buildWest(ctx, f, s, edge) {
  const { L, box, panel } = f;
  const { near, top: H, mat: M } = ctx;
  const north = s.key === 'north',
    pale = s.key === 'pale';
  if (!near) {
    panel(0.159, 0.089, L - 0.318, 3.978, 0.096, north ? ink : slate);
    box(0, H - 0.317, L, 0.324, 0.39, 0.405, stone);
    if (!pale) box(L / 2 - 1.24, 4.37, 2.48, 3.73, 0.77, 0.79, ivory);
    for (const t of pale ? [0.19, 0.5, 0.81] : [0.143, 0.405, 0.595, 0.857])
      panel(L * t - 0.409, 5.261, 0.818, 2.318, !pale && t > 0.27 && t < 0.73 ? 0.79 : 0.102, slate);
    return;
  }
  if (pale) {
    // Smooth painted wall facing the open court south of the row.
    const side = edge(ctx, ctx.b.poly[4], ctx.b.poly[3]);
    side.panel(0, -1, side.L, H + 0.95, 0.021, 0xd8d0bd);
    ctx.signs.push({
      text: 'Chillicothe',
      painted: true,
      mural: true,
      corners: side.rect(side.L - 13.33, 0.112, 13.27, H - 0.35, 0.043),
      drawLettering: paintPioneer,
    });
    side.box(0, H - 0.145, side.L, 0.15, 0.124, 0.131, stone);
    panel(0, 4.205, L, H - 4.33, 0.052, 0xd2c6ac, M.STONE);
    for (let j = 0; j < 3; j++) {
      const u = ((j + 0.5) * L) / 3;
      sash(f, u - 0.674, 5.091, 1.348, 2.651, 0.174, stone, white);
      box(u - 0.797, 7.804, 1.594, 0.203, 0.224, 0.204, ivory);
      box(u - 0.098, 7.766, 0.196, 0.296, 0.252, 0.124, stone);
    }
    for (const [y, h, d] of [
      [4.204, 0.194, 0.61],
      [8.461, 0.134, 0.229],
      [8.78, 0.186, 0.366],
      [9.038, 0.193, 0.481],
    ])
      box(0, y, L, h, d, d + 0.008, ivory, M.STONE);
  } else {
    for (const y of [4.291, 4.938, 7.604]) box(0, y, L, 0.138, 0.098, 0.104, stone, M.STONE);
    cornice(f, H, north ? 0xccc4af : ivory, north ? 0x73534a : 0xaa6051);
    projectingBay(ctx, f, north);
    if (north) calhoun(ctx, edge);
  }
  storefront(ctx, f, s);
}
