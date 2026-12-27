import { paintPioneer, paintWave } from './civic-murals.js';
import { dish } from './south-washington-fronts.js';
// Washington's west side, starting at the Calhoun corner. All heights are
// relative to the surveyed shop floor. The shop windows sit forward of
// the entrance, keeping the recess outside the mapped building shell.
const ivory = 0xeee3cd,
  red = 0xa8463d,
  slate = 0x414646,
  white = 0xeeeae0;

/** Half-hexagon bay of the upper floor under a tiled half spire (5850): 2.3 m wide at the wall, 0.94 m in front. */
function turret(ctx, f, cx, wall, trim, tile) {
  const { p, face } = f, ring = [[-1.15, 0.02], [-0.47, 0.62], [0.47, 0.62], [1.15, 0.02]], y0 = 4.6, y1 = 7.95;
  for (let k = 0; k < 3; k++) {
    const [a, b] = [ring[k], ring[k + 1]], n = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (t, y, o) => p(cx + a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / n) * o, y, a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / n) * o);
    const q = (t, v, y, h, o, c, m) => face([at(t, y, o), at(v, y, o), at(v, y + h, o), at(t, y + h, o)], c, m);
    q(0, 1, y0, y1 - y0, 0, wall); q(0, 1, y0, 0.16, 0.05, trim); q(0, 1, y1 - 0.22, 0.22, 0.05, trim);
    q(0.1, 0.9, 5.12, 2.45, 0.015, trim); q(0.18, 0.82, 5.2, 2.29, 0.03, [0.1, 0.2, 0.25], ctx.mat.GLASS); q(0.1, 0.9, 6.3, 0.07, 0.045, trim); q(0.04, 0.96, 5.04, 0.09, 0.08, trim);
    // Eaves stand a little proud; the tiled hip ends in a short ridge at the wall.
    const e = [at(-0.06, y1, 0.1), at(1.06, y1, 0.1)]; const top = [p(cx - 0.55, 8.62, 0.03), p(cx + 0.55, 8.62, 0.03)]; face(k === 0 ? [...e, top[0]] : k === 1 ? [...e, top[1], top[0]] : [...e, top[1]], tile, ctx.mat.TILE); face([at(0, y1, 0), at(1, y1, 0), e[1], e[0]], trim);
  }
  face([...ring].reverse().map(([u, d]) => p(cx + u, y0, d)), trim);
}
/** Flat sash beside the bay. */
function sash(f, u, y, w, h, trim) {
  f.panel(u - 0.07, y - 0.06, w + 0.14, h + 0.12, 0.04, trim); f.window(u, y, w, h, 0.05, white, 1, 1, 0.25);
  f.box(u - 0.12, y - 0.14, w + 0.24, 0.1, 0.14, 0.15, trim); f.box(u - 0.1, y + h + 0.04, w + 0.2, 0.12, 0.12, 0.13, trim);
}
/** Pressed cornice: a plain frieze between brackets, dentils and a deep lip. */
function cornice(f, H, field, trim, brackets) {
  f.panel(0, H - 0.95, f.L, 0.72, 0.08, field); f.box(0, H - 1.05, f.L, 0.1, 0.16, 0.17, trim); f.box(0, H - 0.24, f.L, 0.24, 0.5, 0.52, trim);
  for (const u of brackets) { f.box(u - 0.1, H - 0.95, 0.2, 0.71, 0.24, 0.17, trim); f.box(u - 0.1, H - 0.56, 0.2, 0.32, 0.4, 0.18, trim); }
  for (let u = 0.18; u < f.L - 0.15; u += 0.3) f.panel(u, H - 0.36, 0.15, 0.12, 0.12, trim);
}
const checks = (f, u, y, cols, rows, a) => { f.panel(u, y, cols * a, rows * a, 0.035, ivory); for (let j = 0; j < rows; j++) for (let i = j % 2; i < cols; i += 2) f.panel(u + i * a, y + j * a, a, a, 0.042, red); };

/** The red front on the Calhoun corner (5850, October 2025): stair door, black shop front and a red sign board. */
function company(ctx, f) {
  const { L, box, panel } = f, M = ctx.mat, H = ctx.top, blue = 0x8fa3a8, wall = 0xc9635a, black = 0x24262a, wine = 0x74312b;
  panel(0, 3.95, L, H - 4.9, 0.02, wall, M.BRICK); panel(0, -0.3, L, 4.3, 0.015, wall, M.BRICK);
  cornice(f, H, 0xcfc4ab, blue, [0.14, 1.2, 2.5, 3.74, 4.98, L - 0.14]); box(0, H - 0.05, L, 0.08, 0.53, 0.55, 0x9c4a40);
  box(0, 7.55, L, 0.25, 0.1, 0.1, blue);
  for (const [u, w] of [[1.08, 0.25], [5.9, 0.3]]) { box(u, -0.3, w, 7.85, 0.13, 0.13, blue); box(u - 0.04, -0.3, w + 0.08, 0.4, 0.17, 0.17, blue); box(u - 0.04, 3.95, w + 0.08, 0.2, 0.18, 0.18, blue); }
  for (const u of [1.4, 4.99]) sash(f, u, 5.15, 0.64, 2.3, blue);
  checks(f, 2.12, 5.2, 3, 14, 0.165); checks(f, 4.42, 5.2, 3, 14, 0.165); checks(f, 2.6, 4.06, 14, 3, 0.165);
  turret(ctx, f, 3.74, 0xe6dcc4, blue, 0xd3c7ad);
  // The stair to the upper floor.
  panel(0.12, 0, 0.86, 3.95, 0.03, wine); f.door(0.17, 0.1, 0.76, 2.06, 0.045, 0x6b2426); panel(0.2, 2.42, 0.7, 1.42, 0.045, [0.1, 0.1, 0.2], M.GLASS);
  // The middle of this board always hides behind a street tree, so only its red ends, the swash and "COMPANY" are drawn.
  box(1.38, 2.86, 4.38, 1.14, 0.3, 0.3, 0xb23a34); panel(2.46, 2.93, 2.21, 1.0, 0.312, 0xf0eee8);
  for (let i = 0; i < 6; i++) { const u = 2.62 + i * 0.32, y = 3.42 + 0.07 * Math.sin(i * 0.9), v = 3.42 + 0.07 * Math.sin(i * 0.9 + 0.9); f.face([f.p(u, y, 0.32), f.p(u + 0.32, v, 0.32), f.p(u + 0.32, v + 0.07, 0.32), f.p(u, y + 0.07, 0.32)], 0xb23a34); }
  f.label(3.2, 3.02, 1.3, 0.24, 0.325, 'COMPANY', '#33363a');
  // Black shop front: two panes left of the set-back door, one to its right, red panels below.
  panel(1.36, -0.25, 4.5, 3.11, 0.03, black);
  for (const [u, w] of [[1.44, 0.95], [2.45, 0.95], [4.47, 1.32]]) { panel(u, 0.0, w, 0.5, 0.05, 0x8d2f2b); panel(u, 0.62, w, 1.6, 0.05, [0.1, 0.1, 0.2], M.GLASS); panel(u, 2.32, w, 0.46, 0.05, [0.1, 0.1, 0.12], M.GLASS); }
  f.door(3.5, 0, 0.86, 2.2, 0.045, black); panel(3.55, 2.32, 0.76, 0.46, 0.05, [0.1, 0.1, 0.12], M.GLASS);
  f.label(1.6, 1.5, 0.62, 0.26, 0.07, 'OPEN', '#e2564a');
}
/** Downtown Nutrition (5850): white rock-faced metal, red corner posts, a red tiled bay and a plain brown awning. */
const NUTRITION = (g, w, h) => {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e4564a'; g.font = `bold ${h * 0.17}px Arial, sans-serif`; g.fillText('OPEN', w / 2, h * 0.14, w * 0.6);
  g.fillStyle = '#f1efe8'; g.font = `bold ${h * 0.17}px Georgia, serif`; g.fillText('DOWNTOWN', w / 2, h * 0.52, w * 0.94); g.fillText('NUTRITION', w / 2, h * 0.76, w * 0.94);
};
function nutrition(ctx, f, s) {
  const { L, box, panel, p, face } = f, M = ctx.mat, H = ctx.top, wall = 0xf6f3ea, cream = 0xeae2cd, rose = 0xa04a40, cloth = 0x8e7c69;
  panel(0, 4.35, L, H - 5.3, 0.02, wall, M.BRICK); panel(0, -0.3, L, 4.7, 0.015, cream);
  cornice(f, H, wall, cream, [0.16, 1.28, 2.35, 3.4, 4.5, L - 0.16]); box(0, H - 0.05, L, 0.09, 0.53, 0.55, rose); box(0, H - 1.12, L, 0.07, 0.17, 0.18, rose);
  box(0, 7.5, L, 0.17, 0.09, 0.09, rose); box(0, 4.35, L, 0.25, 0.18, 0.18, rose);
  for (const u of [0, L - 0.25]) { box(u, -0.3, 0.25, H - 0.75, 0.1, 0.1, rose); for (const y of [0.1, 2.2, 4.62, 6.3, 7.68, 8.7]) box(u - 0.01, y, 0.27, 0.24, 0.13, 0.13, cream); }
  for (const u of [0.6, 4.53]) sash(f, u, 5.2, 0.7, 2.2, cream);
  turret(ctx, f, 2.88, 0xd9d0ba, 0xefe9da, 0xa4483e);
  // Awning on a straight slope with closed ends.
  const q = [p(0.2, 2.9, 1.15), p(L - 0.2, 2.9, 1.15), p(L - 0.2, 4.0, 0.12), p(0.2, 4.0, 0.12)]; face(q, cloth); face([...q].reverse().map(([x, y, z]) => [x, y - 0.03, z]), 0x6f6152);
  box(0.2, 2.72, L - 0.4, 0.18, 1.15, 0.03, cloth, undefined, true);
  face([p(0.2, 2.9, 0.12), p(0.2, 2.9, 1.15), p(0.2, 4.0, 0.12)], cloth); face([p(L - 0.2, 4.0, 0.12), p(L - 0.2, 2.9, 1.15), p(L - 0.2, 2.9, 0.12)], cloth);
  // Two show windows over cream bulkheads, slim red columns and the dark door between them.
  for (const [u, w] of [[0.32, 1.52], [3.98, L - 4.3]]) { panel(u, -0.1, w, 0.68, 0.05, cream); panel(u + 0.1, 0.04, w - 0.2, 0.4, 0.06, 0xd6ccb2); box(u, 0.58, w, 0.08, 0.1, 0.1, rose); panel(u, 0.66, w, 2.1, 0.05, [0.1, 0.1, 0.2], M.GLASS); panel(u, 2.2, w, 0.06, 0.065, rose); }
  for (const u of [1.86, 3.81]) { box(u, -0.2, 0.13, 3.1, 0.17, 0.15, rose); box(u - 0.03, -0.2, 0.19, 0.35, 0.2, 0.18, cream); }
  panel(2.02, -0.1, 1.76, 3.0, 0.03, 0x39322f); f.door(2.42, 0, 0.95, 2.15, 0.045, 0x2f2b2b); panel(2.46, 2.25, 0.87, 0.5, 0.045, [0.1, 0.1, 0.14], M.GLASS);
  ctx.signs.push({ corners: f.rect(0.48, 1.02, 1.2, 1.5, 0.07), text: s.text, painted: true, drawLettering: NUTRITION });
}

// Where the two-storey shops end and the low white annex begins (photo 5004).
export const ANNEX = 112.3;
export const annexParts = (ctx, s) => {
  const front = ctx.b.poly.filter(([x]) => x > ANNEX - 0.1), [w, n, , , e] = [ctx.b.poly[4], ctx.b.poly[0], 0, 0, ctx.b.poly[2]];
  return [
    { poly: [[ANNEX, n[1]], ...front], top: ctx.top, tint: s.tint },
    { poly: [n, [ANNEX, n[1]], [ANNEX, e[1]], w], top: 3.55, tint: 0xe9e8e3 },
  ];
};
// Calhoun Street side (photo 5004, May 2026): a breaking wave painted across the whole two-storey wall, bricked-up
// openings, then the white-painted annex with the radio station's lettering. u runs west from Washington.
function calhoun(ctx, edge) {
  const { b, mat: M, top: H } = ctx, side = edge(ctx, b.poly[1], b.poly[0]);
  const { box, panel, L } = side, E = b.poly[1][0] - ANNEX, white = 0xe9e8e3;
  ctx.signs.push({ corners: side.rect(0, -0.35, E, H + 0.3, 0.03), text: 'the Wave', painted: true, mural: true, drawLettering: paintWave });
  for (const u of [2.9, 6.9, 10.9, 15.4]) {
    panel(u - 0.5, 5.12, 1.0, 2.5, 0.05, 0x5f6670);
    side.window(u - 0.42, 5.2, 0.84, 2.35, 0.07, ivory, 1, 1, 0.2);
    box(u - 0.52, 5.06, 1.04, 0.11, 0.12, 0.14, 0xcdc7bb);
  }
  panel(11.9, 3.05, 1.1, 0.9, 0.05, 0x8a7468, M.BRICK);
  panel(15.0, -0.3, 1.1, 3.6, 0.05, 0x8a7468, M.BRICK);
  for (const u of [2.2, 6.2, 10.6, 14.6]) box(u, H - 0.05, 0.9, 0.55, 0.02, 0.4, 0xd9d6cd, M.BRICK, true);
  // Annex: parapet stepping down with the street, painted lettering, one door and two windows.
  for (const [u, v, t] of [[E, E + 4.2, 3.9], [E + 4.2, E + 8.4, 3.62], [E + 8.4, L, 3.3]]) box(u, 3.2, v - u, t - 3.2, 0.02, 0.3, white, M.BRICK, true);
  ctx.signs.push({ corners: side.rect(E + 0.55, 0.2, 2.35, 2.75, 0.03), text: 'KULH', painted: true, drawLettering: stationMark });
  ctx.signs.push({ corners: side.rect(E + 5.0, 0.55, 2.4, 1.75, 0.03), text: 'Christian Hit Radio', painted: true, drawLettering: (g, w, h) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${h * 0.31}px Helvetica, sans-serif`;
    ['Christian', 'Hit', 'Radio'].forEach((t, i) => { g.fillStyle = i ? '#c9705c' : '#c79a5c'; g.fillText(t, w / 2, h * (0.18 + i * 0.32), w * 0.96); });
  } });
  panel(E + 3.72, -0.72, 1.06, 2.2, 0.03, 0xf4f3ee); panel(E + 3.82, -0.66, 0.86, 2.02, 0.05, 0xf4f3ee, M.DOOR);
  panel(E + 4.0, 0.42, 0.5, 0.78, 0.065, 0x2b3338, M.GLASS);
  for (const u of [E + 7.7, E + 11.3]) { panel(u - 0.06, 0.02, 0.97, 1.92, 0.03, 0x6a655c); side.window(u, 0.08, 0.85, 1.78, 0.05, white, 1, 1, 0.2); }
  box(E + 9.1, -0.4, 0.08, 4.1, 0.1, 0.08, 0xb9bbb9, M.METAL, true);
  // The annex end toward the alley: white gutter and spout, a narrow red-brown side door (5004).
  const end = edge(ctx, b.poly[0], b.poly[4]);
  end.box(-0.05, 3.05, end.L + 0.1, 0.16, 0.16, 0.16, 0xf2f2ee); end.box(0.45, -0.9, 0.12, 3.95, 0.14, 0.12, 0xf2f2ee);
  end.panel(2.75, -0.75, 1.15, 2.85, 0.03, 0x77706a); end.panel(2.87, -0.7, 0.66, 2.7, 0.045, 0x9a5540, M.DOOR);
  // Back of the two-storey part above the annex roof: buff brick, a sash and the roof door.
  const back = edge(ctx, [ANNEX, b.poly[0][1]], [ANNEX, b.poly[2][1]]);
  back.panel(0, 3.5, back.L, H - 3.5, 0.02, 0xa98f77, M.BRICK);
  back.box(0, H - 0.2, back.L, 0.16, 0.14, 0.16, 0xe6e3da);
  back.window(1.5, 5.0, 0.85, 2.3, 0.06, ivory, 1, 1, 0.25);
  back.panel(3.75, 3.7, 1.0, 3.6, 0.05, 0xe9e7df); back.panel(3.85, 3.75, 0.8, 2.3, 0.07, 0xdcdad3, M.DOOR); back.panel(3.88, 6.2, 0.74, 0.85, 0.07, 0x3b444a, M.GLASS);
  // Lattice radio mast against the back wall and the two roof dishes.
  for (const [u, d] of [[3.0, 0.25], [3.4, 0.25], [3.2, 0.6]]) back.box(u, 3.5, 0.04, 15, d, 0.04, 0xa9adb0, M.METAL, true);
  for (let i = 0; i < 24; i++) back.box(3.0, 3.8 + i * 0.6, 0.44, 0.03, 0.27, 0.03, 0xa9adb0, M.METAL, true);
  for (const y of [14.4, 16.2]) back.box(2.2, y, 2.0, 0.04, 0.3, 0.04, 0xa9adb0, M.METAL, true);
  dish(ctx, edge, 120.5, 1562.4, 1.75); dish(ctx, edge, 116.4, 1561.2, 1.85);
}
function stationMark(g, w, h) {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#3c4f7c'; g.font = `italic ${h * 0.2}px Georgia, serif`; g.fillText('the Wave', w * 0.5, h * 0.12, w * 0.9);
  const sky = g.createLinearGradient(0, h * 0.24, 0, h * 0.68);
  sky.addColorStop(0, '#6aa3cf'); sky.addColorStop(1, '#2f5f9d');
  g.fillStyle = sky; g.font = `900 ${h * 0.5}px "Arial Black", Helvetica, sans-serif`; g.fillText('KULH', w * 0.48, h * 0.46, w * 0.94);
  g.fillStyle = '#e2913f'; g.font = `bold ${h * 0.25}px Helvetica, sans-serif`; g.fillText('105.9', w * 0.62, h * 0.82, w * 0.7);
}

// Livingston County Title: grey ribbed steel with red trim over a white shopfront, and the pioneer mural filling
// the whole wall towards the parking court (photos 4623 and 5850, October 2025).
const TITLE = (g, w, h) => {
  g.fillStyle = '#23211f'; g.fillRect(0, 0, w, h); const m = h * 0.06, k = h * 0.12; g.strokeStyle = '#c9ab62'; g.lineWidth = h * 0.02; g.beginPath();
  for (const [i, [x, y]] of [[m + k, m], [w - m - k, m], [w - m - k, m + k], [w - m, m + k], [w - m, h - m - k], [w - m - k, h - m - k], [w - m - k, h - m], [m + k, h - m], [m + k, h - m - k], [m, h - m - k], [m, m + k], [m + k, m + k]].entries()) i ? g.lineTo(x, y) : g.moveTo(x, y);
  g.closePath(); g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#d8c283';
  ['Livingston', 'County', 'Title Co. LLC'].forEach((t, i) => { g.font = `bold ${h * 0.24}px Georgia, serif`; g.fillText(t, w / 2, h * (0.25 + i * 0.255), w * 0.74); });
};
function titleCompany(ctx, f, edge) {
  const { L, box, panel } = f, { top: H, mat: M } = ctx, grey = 0xb4b1ae, trim = 0xa5493f, T = 9.85;
  const side = edge(ctx, ctx.b.poly[4], ctx.b.poly[3]), S = side.L;
  side.panel(0, -1, S, 9.2, 0.021, 0xe3e1d8);
  // Parapet stepping up towards the street.
  const steps = [[0, 0.24, 7.7], [0.24, 0.41, 8.1], [0.41, 0.55, 8.45], [0.55, 0.7, 8.8], [0.7, 0.84, 9.15], [0.84, 1, 9.95]];
  for (const [a, b, t] of steps) if (t > H) side.box(a * S, H - 0.3, (b - a) * S, t - H + 0.3, 0.03, 0.3, 0xe3e1d8, M.BRICK, true);
  ctx.signs.push({ text: 'Pioneer trail', painted: true, mural: true, corners: side.rect(0.05, -0.1, S - 0.1, H - 0.2, 0.043), drawLettering: paintPioneer });
  panel(0, 2.95, L, T - 2.95, 0.05, grey, M.METALROOF);
  box(0, H - 0.3, L, T - H + 0.3, 0.05, 0.3, grey, M.METALROOF, true);
  for (const y of [7.6, 9.8]) box(-0.02, y, L + 0.04, 0.22, 0.1, 0.12, trim);
  for (const u of [1.2, 3.35, 5.45]) {
    panel(u - 0.62, 4.98, 0.2, 1.42, 0.075, 0xcbaea6); panel(u + 0.42, 4.98, 0.2, 1.42, 0.075, 0xcbaea6);
    f.window(u - 0.42, 5.0, 0.84, 1.36, 0.08, white, 1, 1, 0.25);
    box(u - 0.62, 6.38, 1.24, 0.14, 0.13, 0.14, trim);
  }
  box(1.72, 2.8, 3.22, 1.57, 0.22, 0.2, 0x23211f, M.PLAIN, true);
  ctx.signs.push({ corners: f.rect(1.72, 2.8, 3.22, 1.57, 0.235), text: 'Livingston County Title Co.', painted: true, drawLettering: TITLE });
  // White ground floor on a low brick base: three windows of twelve panes, the dark door and the stair at the right (5850).
  panel(0, -0.3, L, 3.26, 0.04, 0xeceae4);
  panel(0, -0.3, L, 0.7, 0.055, 0x9d5b47, M.BRICK);
  const grid = (u, y, w, h, n, m, d) => { panel(u, y, w, h, d, [0.1, 0.1, 0.2], M.GLASS); for (let i = 1; i < n; i++) panel(u + (w * i) / n - 0.012, y, 0.024, h, d + 0.012, white); for (let i = 1; i < m; i++) panel(u, y + (h * i) / m - 0.012, w, 0.024, d + 0.012, white); };
  for (const u of [0.9, 2.28, 3.61]) { panel(u - 0.07, 0.58, 1.02, 1.79, 0.06, white); grid(u, 0.65, 0.88, 1.65, 4, 3, 0.075); }
  panel(4.83, -0.05, 1.01, 2.4, 0.06, white); panel(4.9, 0, 0.87, 2.26, 0.075, 0x37322f, M.DOOR); grid(5.03, 1.2, 0.61, 0.82, 3, 3, 0.09);
  panel(6.02, -0.1, 0.9, 2.95, 0.06, 0xe4e0d6); panel(6.12, 0, 0.7, 2.12, 0.075, 0xb9ad97); for (let i = 0; i < 7; i++) panel(6.12, i * 0.2, 0.7, 0.17, 0.08 + (6 - i) * 0.002, i % 2 ? 0x8d8271 : 0x9c917f); panel(6.12, 2.22, 0.7, 0.55, 0.075, [0.1, 0.1, 0.24], M.GLASS);
}

export function buildWest(ctx, f, s, edge) {
  const { L, box, panel } = f, { near, top: H, mat: M } = ctx, north = s.key === 'north';
  if (s.key === 'pale' && near) return titleCompany(ctx, f, edge);
  if (near) { if (!north) return nutrition(ctx, f, s); company(ctx, f); return calhoun(ctx, edge); }
  panel(0.16, 0.09, L - 0.32, 2.6, 0.096, slate);
  if (s.key === 'pale') { panel(0, 2.95, L, 6.9, 0.05, 0xb4b1ae); for (const u of [0.78, 2.93, 5.03]) panel(u, 5, 0.84, 1.36, 0.07, slate); return panel(1.72, 2.8, 3.22, 1.57, 0.22, 0x23211f); }
  panel(0, 2.75, L, 1.2, 0.3, north ? 0xb23a34 : 0x8e7c69); panel(0, H - 0.95, L, 0.95, 0.4, north ? 0x7f959c : 0xa04a40);
  const cx = north ? 3.74 : 2.88; box(cx - 0.8, 4.6, 1.6, 3.6, 0.5, 0.5, 0xe6dcc4); panel(cx - 0.38, 5.2, 0.76, 2.3, 0.51, slate);
  for (const u of north ? [1.4, 4.99] : [0.6, 4.53]) panel(u, 5.2, 0.7, 2.25, 0.05, slate);
}
