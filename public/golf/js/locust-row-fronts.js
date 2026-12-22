import { fashion, team } from './locust-murals.js';
import { buildEastFront } from './locust-east-fronts.js';
import { buildWebsterFront, coffeeTop } from './locust-webster-fronts.js';
const ivory = 0xf2ead8,
  iron = 0x24242d,
  slate = 0x526072,
  chalk = 0xf5f3ee,
  tan = 0xcebea1,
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
function blade(f, x, y, u, v, d, w, c) {
  f.face([f.p(x, y, d), f.p(u, v, d), f.p(u, v + w, d), f.p(x, y + w, d)], c);
}
function kingdom(ctx, f) {
  const { L, box, panel, label } = f;
  panel(0, -0.4, L, ctx.top + 0.4, 0.012, dark, ctx.mat.BRICK);
  coffeeTop(ctx, f);
  if (!ctx.near) return;
  shop(f, L, L - 1.6, iron, 0x976345);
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
}
function fashionWall(ctx, f) {
  const { L, panel, box } = f;
  panel(0, -0.34, L, 9.18, 0.017, 0xa4483e, ctx.mat.BRICK);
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
  cornice(f, 8.9, iron, true);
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
// Cut-stone front of two bays north of the bank (photo 2174, June 2026): entablature and plain parapet above fluted piers.
function stone(ctx, f) {
  const { L, box, panel, label } = f,
    { top: t, near } = ctx;
  box(0, t - 1.15, L, 0.4, 0.42, 0.46, tan);
  box(-0.03, t - 0.79, L + 0.06, 0.12, 0.55, 0.6, 0xb9a98a);
  box(0, t - 0.1, L, 0.12, 0.16, 0.24, tan);
  if (!near) return;
  panel(0, -0.46, L, t + 0.4, 0.015, 0xd9cbb0, ctx.mat.STONE);
  for (let i = 0; i < 2; i++) {
    const x = ((i + 0.5) * L) / 2;
    f.window(x - 0.95, 0.5, 1.9, 3.35, 0.084, tan, 2, 2);
    upper(f, x - 0.58, 5.55, 1.16, 2.65, ivory, tan);
  }
  for (let i = 0; i <= 2; i++) {
    const x = 0.273 + (i * (L - 0.546)) / 2;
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
  label(3.3, 9.28, 2.75, 0.38, 0.05, 'FIRST', '#9c8d70');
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

export function buildLocustRow(ctx, { i, j, key, tint }, elevation) {
  const poly = ctx.b.poly;
  const edge = (a, b) => ({ ...elevation(ctx, poly[a], poly[b]), glass: ctx.mat.GLASS });
  edge.at = (a, c) => ({ ...elevation(ctx, a, c), glass: ctx.mat.GLASS, back: elevation(ctx, c, a) });
  const f = edge(i, j);
  if (key === 'coffee') {
    kingdom(ctx, f);
    fashionWall(ctx, edge(4, 3));
  } else if (key === 'chucks') chucks(ctx, f, edge);
  else if (key === 'service') service(ctx, f, edge);
  else if (key === 'stone') stone(ctx, f);
  else if (buildEastFront(ctx, f, key, tint)) {
    if (key === 'red') redSides(ctx, edge(0, 3), edge(3, 2));
  } else if (buildWebsterFront(ctx, f, key, edge)) {
    if (key === 'portico' && ctx.near) websterSteel(ctx, edge(1, 2));
  }
}
