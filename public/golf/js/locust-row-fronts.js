import { fashion, team } from './locust-murals.js';
const ivory = 0xf2ead8,
  iron = 0x24242d,
  slate = 0x526072,
  chalk = 0xf5f3ee,
  tan = 0xcebea1,
  blue = 0x75849a,
  dark = 0x393941;
function cornice(f, y, c, near) {
  const { L, box, panel } = f;
  box(0, y - 0.34, L, 0.21, 0.19, 0.24, c);
  box(-0.03, y - 0.11, L + 0.06, 0.115, 0.31, 0.37, c);
  if (!near) return;
  panel(0, y - 0.145, L, 0.036, 0.215, iron);
  const count = Math.ceil(L / 0.31);
  for (let i = 0; i < count; i++) box(((i + 0.27) * L) / count, y - 0.49, 0.092, 0.355, 0.235, 0.246, c);
}
function upper(f, x, y, w, h, border, trim) {
  const { panel, box } = f;
  box(x - 0.056, y - 0.1, w + 0.112, 0.13, 0.157, 0.173, trim);
  f.window(x, y, w, h, 0.078, border, 1, 2, 0.44);
  panel(x + 0.074, y + h - 0.37, w - 0.148, 0.294, 0.124, iron);
  box(x - 0.077, y + h, w + 0.154, 0.143, 0.143, 0.161, trim);
  box(x - 0.139, y + h + 0.134, w + 0.278, 0.073, 0.196, 0.21, trim);
  for (const a of [x + 0.057, x + w - 0.165]) box(a, y + h - 0.11, 0.113, 0.12, 0.166, 0.18, trim);
}
function shop(f, L, d, c, band, base = 0) {
  const { panel, box } = f;
  panel(0, base, L, 3.8, 0.018, c);
  for (const [x, end] of [
    [0.17, d - 0.06],
    [d + 1.16, L - 0.17],
  ]) {
    if (end - x < 0.2) continue;
    const count = Math.ceil((end - x) / 1.78);
    for (let i = 0; i < count; i++) {
      const a = x + (i * (end - x)) / count,
        w = (end - x) / count;
      f.face(f.rect(a, base + 0.335, w - 0.059, 2.14, 0.061), [0.1, 0.1, 0.21 + i * 0.06], f.glass);
      f.face(f.rect(a, base + 2.53, w - 0.059, 0.655, 0.061), [0.1, 0.1, 0.13], f.glass);
    }
  }
  f.door(d, base, 1.083, 2.45, 0.085, c);
  box(0, base + 3.22, L, 0.53, 0.142, 0.159, band);
  box(-0.015, base + 3.74, L + 0.03, 0.094, 0.207, 0.227, c);
  for (const a of [0.07, L - 0.177]) box(a, base - 0.3, 0.108, 3.51, 0.151, 0.16, c);
}
function triangle(f, x, y, w, h, d, c) {
  f.face([f.p(x, y, d), f.p(x + w, y, d), f.p(x + w * 0.5, y + h, d)], c);
}
function blade(f, x, y, u, v, d, w, c) {
  f.face([f.p(x, y, d), f.p(u, v, d), f.p(u, v + w, d), f.p(x, y + w, d)], c);
}
function national(ctx, f, key) {
  const { near, top: t } = ctx,
    { box, panel, L, label } = f;
  const bank = key === 'national',
    coffee = key === 'coffee',
    color = bank ? blue : coffee ? dark : ivory;
  panel(0, -0.4, L, t + 0.4, 0.012, color, coffee ? ctx.mat.BRICK : ctx.mat.PLAIN);
  cornice(f, t, coffee ? iron : ivory, near);
  if (bank) {
    const mid = L / 2;
    box(mid - 1.18, t - 0.37, 2.36, 0.71, 0.42, 1.38, blue);
    for (const [w, y, c, d] of [
      [3.14, t + 0.14, iron, 0.48],
      [2.97, t + 0.06, ivory, 0.515],
      [2.57, t + 0.07, blue, 0.548],
      [2.24, t + 0.04, slate, 0.57],
    ])
      triangle(f, mid - w / 2, y, w, w * 0.58, d, c);
    // Pitched crown returns above the parapet.
    for (const side of [-1, 1]) {
      const x = mid + side * 1.57;
      f.face(
        [f.p(mid, t + 1.966, 0.481), f.p(x, t + 0.14, 0.481), f.p(x, t + 0.14, -1.32), f.p(mid, t + 1.966, -1.32)],
        slate,
      );
    }
    box(mid - 1.06, 8.91, 2.12, 1.38, 0.629, 0.435, ivory);
    if (!near) return;
    for (const [k, s] of ['FIRST', 'NATIONAL', 'BANK'].entries())
      label(mid - 0.91, 9.82 - k * 0.403, 1.82, 0.447, 0.651, s, '#263548');
    for (const x of [0.06, mid - 1.28, mid + 0.96, L - 0.37]) {
      box(x, 8.57, 0.31, 1.12, 0.55, 0.61, ivory);
      box(x - 0.06, 9.55, 0.43, 0.16, 0.63, 0.69, slate);
      box(x + 0.091, 8.55, 0.116, 0.95, 0.575, 0.11, blue);
    }
    shop(f, L, mid - 0.55, iron, slate, 0.19);
    box(0.055, -0.13, L - 0.11, 0.394, 0.465, 0.52, ivory);
    for (const x of [0.1, mid - 1.2, mid - 0.06, mid + 1, L - 0.27]) {
      box(x, 0.26, 0.158, 3.79, 0.315, 0.336, ivory);
      box(x - 0.036, 0.23, 0.232, 0.277, 0.37, 0.395, blue);
    }
    for (const x of [0.42, L - 1.39]) {
      f.arch(x, 4.46, 0.96, 3.26, 0.098, iron, slate);
      triangle(f, x - 0.27, 7.68, 1.5, 0.39, 0.21, ivory);
      triangle(f, x - 0.17, 7.64, 1.3, 0.35, 0.224, slate);
    }
    box(0, 4.046, L, 0.183, 0.38, 0.407, ivory);
    box(mid - 1.27, 4.19, 2.54, 3.85, 0.785, 0.828, blue);
    for (const x of [mid - 1.219, mid + 0.015]) {
      f.window(x, 4.44, 1.2, 3.37, 0.821, iron, 1, 2, 0.19);
      panel(x, 7.195, 1.2, 0.087, 0.873, iron);
    }
    for (const x of [mid - 1.335, mid - 0.047, mid + 1.211]) {
      box(x, 4.27, 0.123, 3.756, 0.906, 0.207, ivory);
      box(x - 0.038, 7.74, 0.2, 0.23, 0.953, 0.252, ivory);
    }
    for (const x of [mid - 1.145, mid + 0.914]) {
      box(x, 3.665, 0.19, 0.48, 0.784, 0.62, ivory);
      box(x, 3.27, 0.19, 0.43, 0.558, 0.47, ivory);
    }
    box(mid - 1.35, 4.137, 2.7, 0.165, 0.979, 0.98, ivory);
    triangle(f, mid - 1.52, 7.961, 3.04, 0.81, 0.981, ivory);
    triangle(f, mid - 1.3, 7.994, 2.6, 0.667, 0.992, slate);
    triangle(f, mid - 1.075, 8.025, 2.15, 0.504, 1, blue);
    box(mid - 1.41, 7.91, 2.82, 0.108, 0.998, 1, ivory);
    return;
  }
  if (!near) return;
  if (coffee) {
    shop(f, L, L - 1.6, iron, 0x976345);
    for (let i = 0; i < 3; i++) upper(f, ((i + 0.5) * L) / 3 - 0.555, 4.84, 1.11, 2.42, ivory, ivory);
    label(0.37, 3.245, 2.73, 0.481, 0.166, 'KINGDOM');
    label(3.679, 3.245, 2.799, 0.481, 0.166, 'COFFEE');
    box(3.079, 3.192, 0.65, 0.643, 0.21, 0.137, ivory);
    label(3.09, 3.219, 0.618, 0.57, 0.239, 'KC', '#513927');
    for (let i = 0; i < 3; i++) {
      const x = 1.09 + 2.27 * i;
      box(x, 3.865, 0.055, 0.26, 0.553, 0.585, iron);
      box(x - 0.083, 3.821, 0.222, 0.125, 0.564, 0.241, iron);
    }
    // The bar counters and string lights live in kingdom-corner.js (split
    // around the centred door); no façade-mounted rail across the entry.
  } else {
    shop(f, L, 0.39, iron, tan);
    box(0, -0.05, L, 0.45, 0.34, 0.37, tan);
    for (let i = 0; i < 3; i++) upper(f, ((i + 0.5) * L) / 3 - 0.438, 4.42, 0.876, 2.55, ivory, tan);
    triangle(f, 0.18, 7.23, L - 0.36, 0.527, 0.16, tan);
    for (let i = 0; i < 15; i++) box(0.13 + i * 0.263, 3.94, 0.087, 0.27, 0.172, 0.186, tan);
  }
}
function fashionWall(ctx, f) {
  const { L, panel, box } = f;
  panel(0, -0.34, L, 8.82, 0.017, 0xa4483e, ctx.mat.BRICK);
  if (!ctx.near) return;
  ctx.signs.push({
    mural: true,
    painted: true,
    corners: f.rect(0.018, 0.037, L - 0.04, 5.55, 0.043),
    text: 'PALACE OF FASHION',
    drawLettering: fashion,
  });
  for (const x of [0.87, 4.4, 7.43, 10.47, 13.48, 15.76, 17.27]) {
    if (x === 4.4) {
      f.door(x - 0.6, 4.01, 1.2, 2.8, 0.126, iron);
    } else upper(f, x - 0.48, 4.92, 0.96, 2.19, iron, iron);
  }
  // Iron escape to the raised apartment landing.
  const D = 1.34;
  for (let i = 0; i <= 21; i++) {
    const x = 0.21 + i * 0.213,
      y = (i * 4.01) / 21;
    box(x, y - 0.07, 0.227, 0.071, D, 1.199, iron, ctx.mat.PLAIN, true);
    if (i % 3 === 0) box(x, y, 0.044, 0.981, D, 0.053, iron, ctx.mat.PLAIN, true);
  }
  for (const d of [0.134, D]) {
    for (let i = 0; i < 5; i++) blade(f, 0.22, -0.04 + i * 0.24, 4.698, 3.97 + i * 0.24, d, i ? 0.038 : 0.164, iron);
    for (let i = 1; i <= 4; i++) box(4.694, 3.98 + i * 0.241, 1.393, 0.036, d, 0.052, iron, ctx.mat.PLAIN, true);
  }
  box(4.46, 3.864, 1.64, 0.149, D, 1.28, iron, ctx.mat.PLAIN, true);
  for (const x of [4.65, 6.032]) box(x, -0.193, 0.075, 5.179, D, 0.082, iron, ctx.mat.PLAIN, true);
  for (const x of [12.5, 13.51, 16.1]) {
    box(x, -0.212, 0.888, 0.963, 0.983, 0.916, slate);
    for (let i = 0; i < 8; i++) panel(x + 0.034, 0.062 + i * 0.076, 0.82, 0.045, 0.993, iron);
  }
  cornice(f, 8.54, iron, true);
}
function west(ctx, f, key) {
  const { L, box, panel } = f,
    white = key === 'white',
    trim = white ? dark : tan;
  cornice(f, ctx.top, dark, ctx.near);
  if (!ctx.near) return;
  for (let i = 0; i < 3; i++) {
    const x = ((i + 0.5) * L) / 3;
    upper(f, x - 0.527, 4.72, 1.054, 2.603, iron, trim);
    if (!white) triangle(f, x - 0.788, 7.506, 1.576, 0.425, 0.201, tan);
  }
  shop(f, L, L / 2 - 0.56, white ? 0xe4e0dc : dark, trim);
  for (const y of [3.72, 3.97, 4.19]) box(0, y, L, 0.161, y * 0.087, 0.358, dark);
  for (let i = 0; i < 4; i++) {
    const a = 0.085 + ((L - 0.348) * i) / 3;
    box(a, -0.16, 0.175, 4.14, 0.215, 0.242, iron);
    box(a - 0.031, 3.5, 0.24, 0.287, 0.259, 0.27, dark);
    if (i > 1) continue;
    const b = i === 1 ? L - 1.41 : 0.228;
    box(b, -0.21, 1.187, 0.65, 0.557, 0.54, slate);
    for (let j = 0; j < 8; j++)
      box(
        b + 0.044 + j * 0.144,
        0.413,
        0.122,
        0.132 + Math.sin(2.13 * j) * 0.077,
        0.411,
        0.217,
        j % 3 ? 0x405134 : 0x6f3138,
      );
  }
  if (white) {
    panel(0, 2.243, L, 1.461, 0.098, chalk);
    panel(L / 2 - 0.572, 0, 1.14, 2.36, 0.106, iron);
    f.door(L / 2 - 0.513, 0, 1.026, 2.299, 0.126, dark);
    for (let i = 0; i < 3; i++) box(0.863 + 1.83 * i, 3.288, 0.163, 0.183, 0.234, 0.207, dark);
  } else {
    f.awning(1.19, 3.09, L - 1.47, iron, true);
    f.door(0.109, 0, 1.039, 2.65, 0.17, dark);
    panel(0.16, 0.403, 0.944, 1.988, 0.214, slate);
    for (let i = 0; i < 2; i++) panel(0.232 + i * 0.412, 0.593, 0.309, 1.697, 0.234, iron);
  }
}
function chucks(ctx, f, edge) {
  const { L, box, panel } = f;
  if (!ctx.near) return;
  const side = edge(3, 0);
  side.panel(0, -0.43, side.L, 4.94, 0.053, 0xdad0bf, ctx.mat.BLOCK);
  ctx.signs.push({
    corners: side.rect(4, 0.377, 10.92, 3.414, 0.088),
    text: 'Draft team',
    mural: true,
    painted: true,
    drawLettering: team,
  });
  for (let x = 3; x < 17; x += 3) {
    side.box(x, 4.33, 0.043, 0.053, 0.861, 0.877, iron);
    side.box(x - 0.175, 4.249, 0.359, 0.116, 0.94, 0.201, iron);
  }
  for (const x of [0.682, L - 5.16]) {
    panel(x, 0.493, 4.422, 2.5, 0.059, ivory);
    for (let j = 0; j < 3; j++) panel(x, 0.54 + 0.78 * j, 4.422, 0.038, 0.087, tan);
  }
  f.label(L - 5.13, 1.93, 4.244, 0.978, 0.101, "CHUCK'S", '#392523');
  f.label(L - 5.13, 0.89, 4.244, 0.907, 0.103, 'PEST CONTROL', '#983d2c');
  f.door(5.26, 0, 1.141, 2.506, 0.115, tan);
  f.awning(0.405, 2.948, L - 0.781, 0xad795d);
  for (let i = 0; i < 48; i++) panel(0.414 + i * 0.217, 2.783, 0.036, 0.161, 1.248, 0x70513d);
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * i) / 4 + 0.39;
    blade(f, 2.7, 1.63, 2.7 + 1.249 * Math.cos(angle), 1.63 + 0.872 * Math.sin(angle), 0.128, 0.063, 0x523325);
  }
  f.arch(2.44, 1.164, 0.518, 0.883, 0.154, 0x43281f, 0x79341b);
  const rear = edge(1, 2);
  rear.panel(0, -0.24, rear.L, 4.729, 0.018, 0x954937, ctx.mat.BRICK);
  rear.panel(0.736, 3.099, 5.426, 0.692, 0.059, ivory);
  rear.label(0.775, 3.145, 5.35, 0.574, 0.073, "CHUCK'S   Pest Control", '#36201c');
  for (const x of [6.84, 14.63]) rear.window(x, 0.812, 2.148, 1.724, 0.082, ivory, 2, 2);
  rear.box(9.95, -0.264, 3.865, 3.631, 0.156, 0.162, ivory);
  rear.panel(10.117, -0.15, 3.529, 3.279, 0.167, iron);
  for (let i = 0; i < 6; i++) rear.panel(10.117, 0.453 * i, 3.529, 0.019, 0.178, slate);
}
function service(ctx, f, edge) {
  if (!ctx.near) return;
  const { L, box } = f;
  f.panel(0, -0.43, L, 4.66, 0.017, chalk, ctx.mat.BLOCK);
  f.window(1.748, 0.969, 2.09, 1.487, 0.069, ivory, 2, 1);
  box(4.01, 2.047, 0.731, 0.498, 0.419, 0.42, tan);
  for (let i = 0; i < 5; i++) f.panel(4.06, 2.092 + i * 0.074, 0.63, 0.045, 0.433, dark);
  const side = edge(4, 3);
  side.panel(0, -0.566, side.L, 4.77, 0.051, chalk, ctx.mat.BLOCK);
  for (let i = 0; i < 3; i++) {
    side.box(0.69 + 4.14 * i, -0.579, 3.741, 3.409, 0.098, 0.123, 0xa6aaa9);
    for (let j = 0; j < 7; j++) side.panel(0.69 + 4.14 * i, 0.41 * j, 3.741, 0.019, 0.117, slate);
  }
  side.panel(0.471, 3, 13, 0.91, 0.12, 0x2d4581);
  side.label(0.593, 3.061, 12.719, 0.758, 0.144, "JERRY'S    SERVICE CENTER");
  for (const [x, z] of [[263.9, 1559.6], [261.2, 1564.0]]) amocoIsland(ctx, edge.at([x - 1.6, z + 0.9], [x + 1.6, z - 0.9]));
  const office = edge(2, 1);
  for (const u of [1, 8.454]) office.window(u, 0.91, 3.258, 1.587, 0.083, chalk, 2, 2);
  office.door(5.379, 0, 1.071, 2.462, 0.091, slate);
}
// Webster Street side of the corner store (photo 4555, May 2026). One stone bay is still open; past it tan and
// white steel sheets hide the old upper floor above a long flat canopy, a rubble wall, the entrance and show windows.
function websterSteel(ctx, f) {
  const { L, box, panel } = f, M = ctx.mat, top = 10.95, pale = 0xe2e4e6, sand = 0xbcb38b;
  for (const x of [0.02, 2.28, 6.06]) {
    box(x, -0.1, 0.42, 9.3, 0.3, 0.32, 0xdccdb0, M.STONE);
    box(x - 0.07, 8.5, 0.56, 0.62, 0.4, 0.42, 0xe2d6bd);
  }
  for (const x of [0.62, 1.42, 2.95, 3.98, 5.0]) f.window(x, 5.55, 0.68, 2.65, 0.07, tan, 1, 2);
  box(0, 4.35, 6.6, 0.36, 0.24, 0.26, tan);
  box(0, 9.75, 6.6, 0.4, 0.42, 0.46, tan);
  box(-0.03, 10.11, 6.63, 0.12, 0.55, 0.6, 0xb9a98a);
  f.window(0.6, 0.6, 1.5, 3.0, 0.07, tan, 1, 2);
  panel(2.86, 0.02, 3.0, 3.35, 0.07, 0xd9dadb);
  // Steel sheets, standing a little proud of the wall and higher than the roof behind.
  box(6.55, 3.3, 10.65, top - 3.3, 0.18, 0.5, sand, M.METAL, true);
  box(17.2, 3.3, L - 17.0, top - 3.3, 0.22, 0.54, pale, M.METAL, true);
  // Below: rubble stone, a timber-framed recess, then plate glass to the corner post.
  panel(6.5, -0.45, 12.1, 3.8, 0.05, 0xcfbd98, M.STONE);
  panel(18.6, -0.1, 3.6, 3.4, 0.05, 0x86684a, M.WOOD);
  f.door(19.3, 0, 1.05, 2.4, 0.09, 0x6d4f36);
  panel(20.6, 0.15, 1.45, 2.95, 0.08, 0x2a3236, M.GLASS);
  panel(22.2, -0.1, L - 22.2, 3.4, 0.05, 0xd8d4c8);
  for (let i = 0; i < 5; i++) f.window(22.35 + i * 2.2, 0.28, 2.1, 2.85, 0.08, 0xdfddd4, 1, 1, 0.2);
  box(L - 0.32, -0.3, 0.3, 3.65, 0.24, 0.3, 0xe9e7e0);
  box(7.9, 3.22, L - 7.9, 0.34, 1.85, 1.95, 0xcfd0cf, M.PLAIN, true);
}
// One of the two old pump islands on the forecourt: a flat striped canopy on a single post over a twin pump.
function amocoIsland(ctx, f) {
  const { box, panel, label, L } = f, back = 0x1f2530;
  box(-0.1, -0.35, L + 0.2, 0.5, 0.45, 0.9, 0x6d6a66, ctx.mat.CONCRETE, true);
  box(L * 0.7, 0, 0.17, 3.1, 0.09, 0.18, back, ctx.mat.METAL, true);
  box(-0.35, 3.05, L + 0.7, 0.62, 0.75, 1.5, back, ctx.mat.PLAIN, true);
  const faces = [f, f.back];
  for (const g of faces) {
    for (const [y, c] of [[3.42, 0xd1543a], [3.29, chalk], [3.13, 0x3d6fa8]]) g.panel(-0.33, y, 1.2, 0.13, 0.765, c);
    g.label(0.95, 3.14, 1.5, 0.42, 0.78, 'Amoco', '#e9e7e2');
    g.panel(L * 0.24 - 0.02, 0.16, 0.86, 1.0, 0.26, 0xb5332c);
    g.panel(L * 0.24 - 0.02, 1.16, 0.86, 0.92, 0.26, 0x2c3036);
    g.panel(L * 0.24 + 0.1, 1.62, 0.62, 0.32, 0.275, 0xc7ccca);
    g.label(L * 0.24 + 0.06, 0.45, 0.7, 0.24, 0.275, 'MFA OIL', '#f4eeee');
  }
  box(L * 0.24 - 0.04, 0.12, 0.9, 1.98, 0.25, 0.5, 0x54585c, ctx.mat.METAL, true);
  for (const u of [L * 0.24 - 0.06, L * 0.24 + 0.84]) box(u, 2.08, 0.08, 0.72, 0.2, 0.4, 0x9a9c9c, ctx.mat.METAL, true);
  box(L * 0.24 - 0.1, 2.75, 1.02, 0.12, 0.25, 0.5, back, ctx.mat.PLAIN, true);
}
function east(ctx, f, key, edge) {
  const { L, box, panel, label } = f,
    { top: t, near } = ctx;
  const limestone = ['stone', 'portico'].includes(key),
    salmon = key.startsWith('salmon'),
    corner = key === 'oriels';
  if (limestone) {
    // Cut-stone bank front (photo 2174, June 2026): entablature and plain parapet above fluted piers.
    box(0, t - 1.15, L, 0.4, 0.42, 0.46, tan);
    box(-0.03, t - 0.79, L + 0.06, 0.12, 0.55, 0.6, 0xb9a98a);
    box(0, t - 0.1, L, 0.12, 0.16, 0.24, tan);
  } else if (salmon && !near) box(0, 7.0, L, 3.76, 0.2, 0.45, 0xcd8478, ctx.mat.METALROOF, true);
  else if (!salmon && key !== 'jewelry') cornice(f, t, dark, near);
  if (!near) return;
  if (limestone) {
    const first = key === 'stone', n = first ? 2 : 3;
    panel(0, -0.46, L, t + 0.4, 0.015, 0xd9cbb0, ctx.mat.STONE);
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) * L) / n;
      f.window(x - 0.95, 0.5, 1.9, 3.35, 0.084, tan, 2, 2);
      upper(f, x - 0.58, 5.55, 1.16, 2.65, ivory, tan);
    }
    for (let i = 0; i <= n; i++) {
      const x = 0.273 + (i * (L - 0.546)) / n;
      box(x - 0.2, -0.1, 0.4, 9.3, 0.394, 0.42, 0xdccdb0, ctx.mat.STONE);
      for (let j = 0; j < 4; j++) panel(x - 0.137 + j * 0.082, 0.455, 0.017, 7.95, 0.41, 0xb9a98a);
      for (const [y, w, h] of [
        [0.01, 0.503, 0.208],
        [0.29, 0.423, 0.14],
        [8.45, 0.46, 0.12],
        [9.02, 0.72, 0.16],
      ])
        box(x - w / 2, y, w, h, 0.475, 0.497, tan);
      // Carved capitals: two rows of stubby leaves.
      for (let j = -1; j <= 1; j++) {
        box(x - 0.07 + j * 0.17, 8.57, 0.13, 0.24, 0.5, 0.2, ivory);
        box(x - 0.05 + j * 0.2, 8.79, 0.11, 0.23, 0.56, 0.2, 0xe2d6bd);
      }
    }
    box(0, 4.35, L, 0.36, 0.24, 0.26, tan);
    if (first) label(3.3, 9.28, 2.75, 0.38, 0.05, 'FIRST', '#9c8d70');
    else label(0.25, 9.28, 5.4, 0.38, 0.05, 'NATIONAL  BANK', '#9c8d70');
    if (!first) {
      f.door(L * 0.5 - 0.68, 0, 1.36, 2.6, 0.206, dark);
      f.awning(L * 0.5 - 1.374, 2.7, 2.748, 0x933642);
      websterSteel(ctx, edge(1, 2));
    }
    return;
  }
  if (salmon) {
    // Photo 2174: pink ribbed steel over a grey shingled band of small shaded windows, thin canopy, plain shop glass.
    const pink = 0xcd8478;
    panel(0, -0.466, L, t + 0.452, 0.014, pink, ctx.mat.SIDING);
    shop(f, L, key === 'salmon2' ? 1.03 : L - 1.47, ivory, 0xb87057);
    box(0, 7.0, L, 3.7, 0.2, 0.45, pink, ctx.mat.METALROOF, true);
    box(0, 10.68, L, 0.08, 0.24, 0.53, 0xb9776c);
    panel(0, 5.3, L, 1.72, 0.05, 0xb9bab6, ctx.mat.SHINGLE);
    for (let i = 0; i < 2; i++) {
      const x = (L * (i + 0.5)) / 2;
      f.window(x - 0.45, 5.42, 0.9, 1.3, 0.09, ivory, 1, 2);
      for (const w of [0, 0.2]) f.face([f.p(x - 0.5, 6.42 + w, 0.52 - w), f.p(x + 0.5, 6.42 + w, 0.52 - w), f.p(x + 0.5, 6.62 + w, 0.32 - w), f.p(x - 0.5, 6.62 + w, 0.32 - w)], w ? 0x8f8f8c : 0xa9a9a5);
    }
    f.awning(0.01, 2.95, L - 0.02, 0xbc7360);
    return;
  }
  if (corner) {
    const sage = 0x919177;
    panel(0, -0.648, L, 5.565, 0.024, sage, ctx.mat.BLOCK);
    shop(f, L, 3.457, sage, 0x8f9c7b);
    panel(0.558, 3.549, 6.094, 1.049, 0.257, chalk);
    for (const x of [1.086, L - 7.123]) {
      box(x, 5.394, 6.069, 3.619, 0.658, 0.718, tan);
      for (let i = 0; i < 4; i++) {
        const w = i === 0 || i === 3 ? 1.201 : 1.661;
        f.window(x + [0.158, 1.4, 3.11, 4.808][i], 5.571, w, 3.13, 0.71, tan, 1, 2, 0.136);
        panel(x + [0.158, 1.4, 3.11, 4.808][i], 7.958, w, 0.074, 0.768, tan);
      }
      for (const y of [5.281, 8.811, 9.087]) {
        box(x - 0.147, y, 6.363, 0.159, 0.813, 0.867, ivory);
        for (let j = 0; j < 24; j++) box(x + 0.044 + j * 0.246, y - 0.112, 0.074, 0.121, 0.797, 0.155, tan);
      }
      box(x, 9.603, 6.064, 2.992, 0.21, 0.236, tan);
      panel(x + 0.216, 9.799, 5.632, 2.589, 0.226, ivory);
      box(x - 0.059, 12.599, 6.182, 0.168, 0.302, 0.329, tan);
    }
    for (const y of [5.29, 9.57]) {
      upper(f, L / 2 - 0.58, y, 1.16, 2.44, tan, tan);
      f.arch(L / 2 - 0.476, y + 2.801, 0.952, 0.944, 0.095, 0xb5664b, slate);
    }
    const side = edge(2, 1);
    for (let j = 0; j < 8; j++)
      for (const y of [1.92, 5.755, 9.885]) {
        if (y === 1.92 && j > 5) continue;
        upper(side, 1.21 + j * 3.77, y, 1.802, y < 2 ? 1.672 : 2.54, 0x705e54, 0x806759);
      }
    side.window(side.L - 4.719, 0.38, 4.674, 3.613, 0.144, sage, 3, 2);
    side.box(side.L - 4.851, 3.986, 4.85, 0.914, 0.173, 0.189, sage);
    return;
  }
  const finish = key === 'cool' ? 0xbed5cf : key === 'sealed' ? 0x9da787 : iron;
  shop(f, L, key === 'jewelry' ? 2.31 : L * 0.42, finish, finish);
  if (key === 'jewelry') {
    box(0, t - 0.1, L, 0.13, 0.08, 0.2, 0xd8cdb8);
    for (const x of [1.75, 3.6]) f.window(x, 5.55, 1.45, 1.75, 0.083, ivory, 2, 2);
    box(0, 5.2, L, 0.24, 0.09, 0.12, 0xd8cdb8);
    panel(0, 3.007, L, 0.522, 0.25, chalk);
    label(L - 3.718, 3.052, 3.612, 0.44, 0.281, 'JEWELRY', '#422e2e');
    box(1.539, 3.618, 0.107, 1.344, 1.514, 1.533, slate);
    box(1.481, 3.936, 0.22, 0.884, 1.636, 1.4, 0x854468, ctx.mat.PLAIN, true);
    for (const sign of [-1, 1]) {
      const A = f.p(1.592 + sign * 0.127, 0, sign === 1 ? 1.634 : 0.236),
        B = f.p(1.592 + sign * 0.127, 0, sign === 1 ? 0.236 : 1.634);
      ctx.signs.push({
        painted: true,
        text: 'Gifts & Jewelry',
        corners: [
          [A[0], A[1] + 4.022, A[2]],
          [B[0], B[1] + 4.022, B[2]],
          [B[0], B[1] + 4.762, B[2]],
          [A[0], A[1] + 4.762, A[2]],
        ],
        drawLettering(c, w, h) {
          c.scale(w / 240, h / 125);
          c.fillStyle = '#f3cda1';
          c.beginPath();
          c.ellipse(120, 53, 117, 51, 0, 0, 2 * Math.PI);
          c.fill();
          c.fillStyle = '#793a65';
          c.font = 'italic bold 39px Georgia';
          c.fillText('Gifts', 120, 37);
          c.font = 'bold 29px Georgia';
          c.fillText('& Jewelry', 120, 77);
        },
      });
    }
  } else if (key === 'sealed') {
    for (let i = 0; i < 3; i++) {
      const x = 0.863 + i * 2.483;
      f.arch(x, 5.022, 1.21, 6.061, 0.077, 0x954534, ivory);
      panel(x - 0.025, 4.869, 1.266, 5.724, 0.134, 0xa14e41, ctx.mat.BRICK);
    }
    f.awning(0.193, 3.051, L - 0.386, finish);
  } else {
    if (t > 7) for (let i = 0.596; i < L - 1.439; i += 2.114) upper(f, i, 4.676, 1.26, 2.19, ivory, tan);
    const w = L > 10 ? L / 2 : L;
    for (let i = 0; i < L - 0.2; i += w)
      f.awning(
        i + 0.159,
        2.892,
        w - 0.318,
        key === 'red' ? 0x4b7474 : key === 'parapet' ? 0x2c5944 : iron,
        key === 'striped',
      );
  }
}

// West Webster pair (ref 2174): red brick two-part commercial blocks with
// recessed storefronts between projecting piers, cloth awnings, segmental
// upper windows and a corbelled cornice. The east block returns its brick
// along the art court with blind upper openings and a rear service door.
function webster(ctx, f, key, edge) {
  const { L, box, panel } = f,
    { top: t, near } = ctx,
    eastBlock = key === 'websterEast',
    brick = eastBlock ? 0x9a4a38 : 0xa55b43,
    deep = 0x7c3a2c,
    cream = 0xe9dfc8;
  cornice(f, t, deep, near);
  if (!near) return;
  panel(0, -0.45, L, t + 0.45, 0.012, brick, ctx.mat.BRICK);
  // Recessed shop: glazing sits behind 0.36 m brick piers and a sign frieze.
  const bays = L > 7.5 ? 2 : 1,
    pier = 0.46,
    bay = (L - pier * (bays + 1)) / bays;
  for (let n = 0; n < bays; n++) {
    const x = pier + n * (bay + pier),
      shift = (fn) => (u, ...r) => fn(x + u, ...r),
      bf = { ...f, L: bay, panel: shift(panel), box: shift(box), rect: shift(f.rect), door: shift(f.door) };
    shop(bf, bay, n === bays - 1 ? bay - 1.5 : 0.42, eastBlock ? 0x2e3a33 : 0x3a2b2a, deep);
    panel(x + 0.04, -0.12, bay - 0.08, 0.33, 0.07, 0x8c8478, ctx.mat.STONE);
    f.awning(x + 0.05, 3.05, bay - 0.1, eastBlock ? 0x2f5a46 : 0x7a2d34, !eastBlock);
  }
  for (let n = 0; n <= bays; n++) {
    const x = n * (bay + pier);
    box(x, -0.3, pier, 4.12, 0.36, 0.38, brick, ctx.mat.BRICK);
    box(x - 0.03, -0.3, pier + 0.06, 0.32, 0.42, 0.44, 0x8c8478);
  }
  box(0, 3.82, L, 0.62, 0.3, 0.33, brick, ctx.mat.BRICK);
  panel(0.6, 3.9, L - 1.2, 0.46, 0.335, deep, ctx.mat.BRICK);
  box(0, 4.44, L, 0.12, 0.36, 0.4, cream);
  // Upper storey: evenly spaced sash windows with stone sills and brick arches.
  const count = Math.max(2, Math.round(L / 2.3));
  for (let n = 0; n < count; n++) {
    const x = ((n + 0.5) * L) / count - 0.55;
    upper(f, x, 4.85, 1.1, 1.95, cream, deep);
    box(x - 0.1, 4.68, 1.3, 0.1, 0.2, 0.22, cream, ctx.mat.STONE);
    for (let k = 0; k < 5; k++) box(x - 0.08 + k * 0.252, 7.02, 0.24, 0.3, 0.06, 0.08, deep, ctx.mat.BRICK);
  }
  box(0, t - 0.75, L, 0.09, 0.12, 0.14, deep);
  for (let x = 0.15; x < L - 0.2; x += 0.42) box(x, t - 0.66, 0.2, 0.14, 0.12, 0.17, deep);
  if (!eastBlock) return;
  // Side return toward the art court: plain brick with blind openings.
  const side = edge(0, 1),
    S = side.L;
  side.panel(0, -0.45, S, t + 0.45, 0.012, brick, ctx.mat.BRICK);
  side.box(0, -0.3, 0.5, t + 0.3, 0.06, 0.08, brick, ctx.mat.BRICK);
  side.box(0, 4.44, S, 0.12, 0.05, 0.08, cream);
  side.box(0, t - 0.75, S, 0.1, 0.06, 0.09, deep);
  for (let x = 3; x < S - 2.5; x += 3.6) {
    side.panel(x, 4.85, 1.05, 1.95, 0.03, deep, ctx.mat.BRICK);
    side.box(x - 0.08, 6.82, 1.21, 0.3, 0.05, 0.07, deep, ctx.mat.BRICK);
    side.box(x - 0.08, 4.7, 1.21, 0.13, 0.08, 0.1, cream);
  }
  side.door(S - 2.6, 0, 1.0, 2.25, 0.06, 0x4a4f4c);
  side.box(S - 2.72, 2.25, 1.24, 0.14, 0.05, 0.08, cream);
}

// Jackson Street side and yard end of the corner brick block (4559 and 5227, June 2026): eight tall white-framed windows
// on a stone course, small sashes below, the green corner awning, a white area wall, and a shopfront at the east end.
function redSides(ctx, side, yard) {
  const L = side.L, { box, panel } = side, white = 0xe9e8e4, brick = 0x7c4236, stone = 0xd9d2c4;
  for (const [f, top] of [[side, 8.85], [yard, 8.2]]) f.panel(0, -1.2, f.L, top + 1.2, 0.012, brick, ctx.mat.BRICK);
  box(-0.05, 8.72, L + 0.1, 0.2, 0.12, 0.2, stone);
  const uppers = [2.5, 6.6, 10.7, 14.6, 18.5, 22.7, 26.4, 30.3];
  if (!ctx.near) { for (const u of uppers) panel(u - 1.2, 4.85, 2.4, 2.05, 0.04, 0xa9b4c0); panel(24.8, -0.9, 7, 2.9, 0.04, 0x3c3d42); return; }
  for (const u of uppers) {
    side.window(u - 1.2, 4.85, 2.4, 2.05, 0.05, white, 3, 1, 0.24);
    box(u - 0.62, 4.85, 0.09, 2.05, 0.09, 0.05, white); box(u + 0.53, 4.85, 0.09, 2.05, 0.09, 0.05, white); box(u - 0.55, 6.2, 1.1, 0.09, 0.09, 0.05, white);
  }
  box(0, 4.6, L, 0.18, 0.1, 0.12, stone);
  for (const u of [6.6, 10.4, 14.5, 18.5, 22.6, 30.1]) { side.window(u - 0.4, 2.3, 0.8, 1.15, 0.05, 0xcfc8b4, 1, 2, 0.3); box(u - 0.55, 2.16, 1.1, 0.13, 0.12, 0.12, stone); }
  panel(6, -1.2, 18.5, 1.4, 0.05, 0xdedad0, ctx.mat.CONCRETE);
  for (const u of [8, 11, 14, 17, 20]) panel(u, -0.7, 0.8, 0.55, 0.07, 0x4a4c50);
  // East-end shop under a thin red canopy, with its painted board above.
  panel(24.7, -0.95, 7.2, 2.95, 0.05, 0x5a3b33); box(24.3, 1.98, 7.9, 0.14, 0.95, 0.95, 0x8a3e34, ctx.mat.PLAIN, true);
  for (const u of [24.7, 31.2]) box(u, -0.95, 0.75, 2.4, 0.14, 0.14, white);
  for (const u of [25.7, 28.7]) { panel(u, -0.55, 2.3, 2.3, 0.07, 0x2b2c30); side.face(side.rect(u + 0.12, -0.42, 2.06, 2.04, 0.085), [0.1, 0.1, 0.16], side.glass); }
  box(23.6, 2.5, 4.2, 0.72, 0.16, 0.1, 0xd9cfa8);
  side.awning(-0.2, 3.35, 5.6, 0x2f8f6d);
  // Yard end: two white-boarded openings above, a boarded one and barred sashes below, drainpipes.
  for (const u of [yard.L - 4.4, yard.L - 9.6]) yard.panel(u, 4.9, 1.5, 2.5, 0.04, 0xe6e8ea);
  for (const u of [yard.L - 4.4, yard.L - 8.2, yard.L - 11.6]) { yard.window(u, 1.9, 1.2, 1.5, 0.05, 0xcfcac0, 2, 2, 0.12); yard.box(u - 0.1, 1.78, 1.4, 0.12, 0.1, 0.1, stone); }
  yard.box(yard.L - 6.2, -1, 0.14, 8.9, 0.16, 0.12, 0x8fb3ad); yard.box(0, 7.98, yard.L, 0.16, 0.1, 0.14, stone);
}

export function buildLocustRow(ctx, { i, j, key }, elevation) {
  const poly = ctx.b.poly;
  const edge = (a, b) => ({ ...elevation(ctx, poly[a], poly[b]), glass: ctx.mat.GLASS });
  edge.at = (a, c) => ({ ...elevation(ctx, a, c), glass: ctx.mat.GLASS, back: elevation(ctx, c, a) });
  const f = edge(i, j);
  if (['ivory', 'coffee', 'national'].includes(key)) {
    national(ctx, f, key);
    if (key === 'coffee') fashionWall(ctx, edge(4, 3));
  } else if (key === 'chucks') chucks(ctx, f, edge);
  else if (key === 'service') service(ctx, f, edge);
  else if (['white', 'stripe'].includes(key)) west(ctx, f, key);
  else if (key.startsWith('webster')) webster(ctx, f, key, edge);
  else {
    east(ctx, f, key, edge);
    if (key === 'red') redSides(ctx, edge(0, 3), edge(3, 2));
  }
}
