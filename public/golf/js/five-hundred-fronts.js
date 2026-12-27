// Washington Street, west side of the 500 block, south to north (photos 4814 and 4815, June 2023, projected onto the
// shop fronts). u runs from the viewer's left (south), y up from the shop floor, in metres. The newspaper seen here in
// 2023 had moved up the street by October 2025, so its old front keeps the later tenant's name.
import { coveredBridge } from './locust-murals.js';

const cream = 0xe9e3d2, ink = 0x20252d, white = 0xeeece6, maroon = 0x6d2f35, sage = 0x9aa383, stone = 0xcfc6b2;
const SERIF = 'Georgia, "Times New Roman", serif';

const glass = (ctx, f, u, y, w, h, d, seed = 0.2) => f.face(f.rect(u, y, w, h, d), [0, 0, seed], ctx.mat.GLASS);
// A framed pane; `bars` are [across, down] counts of physical glazing bars.
function sash(ctx, f, u, y, w, h, d, tone, [across, down] = [1, 2], bar = 0.06, seed = 0.2) {
  f.panel(u - bar, y - bar, w + 2 * bar, h + 2 * bar, d, tone);
  glass(ctx, f, u, y, w, h, d + 0.02, seed);
  for (let i = 1; i < across; i++) f.panel(u + (i * w) / across - bar / 2, y, bar, h, d + 0.035, tone);
  for (let i = 1; i < down; i++) f.panel(u, y + (i * h) / down - bar / 2, w, bar, d + 0.035, tone);
}
function slope(f, u, w, y, h, out, stripes, tones, scallop = false) {
  const n = stripes;
  for (let i = 0; i < n; i++) {
    const a = u + (i * w) / n, b = u + ((i + 1) * w) / n, c = tones[i % tones.length];
    f.face([f.p(a, y, out), f.p(b, y, out), f.p(b, y + h, 0.08), f.p(a, y + h, 0.08)], c);
    if (scallop) f.face([f.p(a, y - 0.12, out), f.p((a + b) / 2, y - 0.2, out), f.p(b, y - 0.12, out), f.p(b, y, out), f.p(a, y, out)].slice(0, 5).filter((_, k) => k !== 1), c);
    else f.panel(a, y - 0.14, b - a, 0.14, out, c);
  }
  for (const [x, flip] of [[u, false], [u + w, true]]) {
    const t = [f.p(x, y, 0.08), f.p(x, y, out), f.p(x, y + h, 0.08)];
    f.face(flip ? t.reverse() : t, tones[0]);
  }
}
function fan(f, x, y, r, rise, d, tones, n = 12) {
  const at = (i) => f.p(x - r * Math.cos((Math.PI * i) / n), y + rise * Math.sin((Math.PI * i) / n), d);
  for (let i = 0; i < n; i++) f.face([f.p(x, y, d), at(i + 1), at(i)], tones[i % tones.length]);
}
function ring(f, x, y, r, rise, t, d, tone, n = 14) {
  const at = (i, k) => f.p(x - (r + k) * Math.cos((Math.PI * i) / n), y + (rise + k) * Math.sin((Math.PI * i) / n), d);
  for (let i = 0; i < n; i++) f.face([at(i, 0), at(i + 1, 0), at(i + 1, t), at(i, t)], tone);
}
function planter(ctx, f, u, d) {
  f.box(u - 0.24, -0.06, 0.48, 0.42, d, 0.4, 0xa08d72, ctx.mat.PLAIN, true);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, x = u + 0.2 * Math.cos(a), k = d - 0.2 + 0.18 * Math.sin(a);
    f.face([f.p(x - 0.17, 0.36, k), f.p(x + 0.17, 0.36, k), f.p(x, 0.82, k + 0.05)], [0x55722f, 0x8b4a78, 0x47632c][i % 3], ctx.mat.LEAF);
  }
}
const lettered = (ctx, corners, text, drawLettering) => ctx.signs.push({ corners, text, painted: true, drawLettering });
function write(g, text, x, y, size, style, family, tone, width) {
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = tone; g.font = `${style} ${size}px ${family}`; g.fillText(text, x, y, width);
}

export function fiveHundred(ctx, f, s, elevation) {
  const draw = { fiveCorner, fiveRed, fiveMall, fiveSlate, fiveStone, fiveGold, fiveBroad, fiveEnd }[s.front];
  if (ctx.near) return draw(ctx, f, s, elevation);
  // Silhouette: shopfront tone, upper openings and the parapet line only.
  const { L, panel, box } = f, H = ctx.top, bank = s.front === 'fiveBroad' || s.front === 'fiveEnd';
  const low = { fiveCorner: 0xb6ab98, fiveRed: 0xc9c5bd, fiveMall: maroon, fiveSlate: 0x3f4d5d, fiveStone: 0xaab09f, fiveGold: 0x494c51 }[s.front] ?? 0xd9d5d0;
  panel(0, -0.3, L, bank ? 4.8 : 4.7, 0.06, low, ctx.mat.PLAIN);
  if (s.front === 'fiveSlate') panel(0, 4.6, L, H - 4.6, 0.05, 0x8fa4b6);
  const n = Math.max(1, Math.round(L / 2.1));
  if (s.front === 'fiveBroad') { for (const [u, w] of [...BANK_UP.slice(0, 3), [7.05, 2.38]]) panel(u, 4.84, w, 2.08, 0.09, ink); for (const [u, w] of BANK_SHOP.slice(0, 2)) panel(u, 1.4, w, 2.1, 0.09, ink); }
  else for (let i = 0; i < n; i++) panel(((i + 0.5) * L) / n - 0.4, 5.2, 0.8, 1.8, 0.09, ink);
  box(0, H - 0.2, L, 0.3, 0.3, 0.35, s.front === 'fiveMall' ? maroon : s.front === 'fiveSlate' ? 0x8fa4b6 : stone);
  if (s.front === 'fiveStone') gable(ctx, f, 0.6, L - 0.6);
}

function fiveCorner(ctx, f, s, elevation) {
  const { L, panel, box } = f, M = ctx.mat, H = ctx.top;
  box(0, H - 0.02, L, 0.12, 0.05, 0.3, 0x9b8a78, M.STONE);
  for (const u of [0.55, 2.15, 3.75]) {
    for (const du of [0]) sash(ctx, f, u + du, 4.98, 0.78, 1.05, 0.06, 0x4c4038, [1, 1], 0.05);
    slope(f, u - 0.2, 1.3, 5.75, 0.85, 0.75, 9, [0x2d4466, 0xb9c3cf]);
  }
  panel(0, -0.3, L, 5.22, 0.05, 0xb6ab98, M.STUCCO);
  box(0, 4.86, L, 0.1, 0.1, 0.12, 0xa49a88);
  box(1.45, 3.52, 3.05, 1.16, 0.12, 0.1, 0x2c2f33); panel(1.52, 3.59, 2.91, 1.02, 0.13, white);
  lettered(ctx, f.rect(1.55, 3.6, 2.85, 1.0, 0.145), 'Martin House', (g, w, h) => {
    write(g, 'Martin House', w / 2, h * 0.42, h * 0.52, 'italic', '"Snell Roundhand", "Brush Script MT", cursive', '#23262a', w * 0.92);
    write(g, 'GIFTS ON MAIN', w / 2, h * 0.82, h * 0.17, '', 'Helvetica, sans-serif', '#4a4d50', w * 0.7);
  });
  slope(f, 0.05, L - 0.1, 2.3, 1.15, 1.25, 1, [0x43a3a8]);
  panel(0.2, 0, L - 0.4, 2.7, 0.06, 0x2b2f31);
  for (const [u, w] of [[0.3, 1.35], [3.1, 2.4]]) { panel(u, 0, w, 0.55, 0.12, 0x8f8571); sash(ctx, f, u + 0.05, 0.6, w - 0.1, 1.9, 0.1, 0x6f6a5c, [w > 2 ? 2 : 1, 1]); }
  f.door(1.9, 0.02, 1.0, 2.4, 0.1, 0x6f6a5c);
  // Painted side wall over the park (5448, 6211, May 2026) under a red coping that stands above the roof, and the red strip at the street.
  const poly = ctx.b.poly, side = elevation(ctx, poly[3], poly[2]), red = 0x9c4038;
  side.box(0, 8.4, side.L, 0.72, 0.09, 0.34, red, M.BRICK, true); side.box(-0.02, 9.1, side.L + 0.04, 0.12, 0.14, 0.42, 0x7f342f, M.STONE, true); side.panel(29.65, -0.9, 0.6, 9.3, 0.05, red);
  ctx.signs.push({ corners: side.rect(0.02, -0.05, 29.6, 7.7, 0.045), text: 'Covered bridge', painted: true, mural: true, drawLettering: coveredBridge });
}

function fiveRed(ctx, f) {
  const { L, panel, box } = f, M = ctx.mat, H = ctx.top;
  // Fluted white corbels under a thin grey coping.
  box(0, H - 0.02, L, 0.16, 0.34, 0.4, 0xb9b4aa);
  for (let i = 0; i < 15; i++) {
    const u = 0.1 + (i * (L - 0.36)) / 14;
    box(u, H - 0.95, 0.19, 0.93, 0.26, 0.25, 0xdedad2); box(u + 0.02, H - 1.12, 0.15, 0.18, 0.17, 0.16, 0xc9c4bb);
    panel(u + 0.07, H - 0.88, 0.05, 0.8, 0.27, 0xa8a39a);
  }
  box(0, H - 1.42, L, 0.1, 0.1, 0.11, 0xa87d74, M.BRICK);
  for (const u of [1.0, 2.85, 4.7]) {
    sash(ctx, f, u, 4.86, 0.8, 1.75, 0.06, 0xd9d6ce, [1, 2]);
    fan(f, u + 0.4, 6.66, 0.48, 0.16, 0.075, [0xd9d6ce]);
    box(u - 0.14, 4.68, 1.08, 0.12, 0.14, 0.16, white);
  }
  box(2.93, 4.8, 0.66, 0.46, 0.34, 0.34, 0x5d5854, M.METAL);
  // White fluted steel covers the shopfront down to one window and a side door.
  box(0, -0.3, L, 4.46, 0.08, 0.1, 0xcdc9c1, M.PLAIN);
  for (let i = 0; i < 26; i++) panel(0.1 + (i * (L - 0.2)) / 26, 2.72, 0.07, 1.4, 0.095, i % 2 ? 0xb4afa7 : 0xdedbd4);
  sash(ctx, f, 0.62, 0.86, 3.95, 1.75, 0.1, 0x9d9a93, [2, 1], 0.07);
  for (let i = 0; i < 9; i++) panel(0.75 + i * 0.42, 0.9, 0.3, 0.35 + 0.35 * ((i * 5) % 3) / 2, 0.128, [0x9c3b3a, 0xb4b8bb, 0x35404f][i % 3]);
  f.door(5.2, 0.02, 0.82, 2.55, 0.1, 0xdedad2);
}

function fiveMall(ctx, f, s) {
  const { L, panel, box } = f, M = ctx.mat, H = ctx.top, frame = 0xcfcdb9, brick = 0x84403f;
  // Pressed-metal cornice: maroon brackets and mouldings over a sage frieze with the date.
  box(0, 7.45, L, 1.05, 0.08, 0.1, sage); box(0, 7.52, L, 0.08, 0.14, 0.15, frame); box(0, 7.98, L, 0.08, 0.16, 0.17, frame);
  for (let i = 0; i < 34; i++) panel(0.15 + (i * (L - 0.3)) / 34, 7.7, 0.1, 0.1, 0.095, frame);
  box(0, 8.5, L, 0.16, 0.24, 0.26, maroon);
  for (let i = 0; i < 30; i++) box(0.1 + (i * (L - 0.2)) / 30, 8.68, 0.17, 0.18, 0.34, 0.2, frame);
  box(0, 8.66, L, 0.28, 0.2, 0.22, 0x5b2a2f); box(0, 8.9, L, 0.22, 0.52, 0.55, maroon); box(0, 9.1, L, 0.26, 0.66, 0.7, 0x7a3a3e); box(0, 9.34, L, 0.1, 0.72, 0.76, 0x8f5a55);
  for (const u of [0, 3.55, 6.45, L - 0.3]) { box(u, 7.95, 0.3, 1.45, 0.6, 0.6, maroon); box(u + 0.05, 7.72, 0.2, 0.3, 0.32, 0.3, maroon); panel(u + 0.09, 8.3, 0.12, 0.5, 0.612, sage); }
  f.label(4.75, 8.1, 1.2, 0.34, 0.13, '1893', '#efece1');
  // Upper wall: brick panels between slim columns, windows in a 3-1-3 rhythm.
  panel(0, 5.0, L, 2.45, 0.05, brick, M.BRICK);
  box(0, 7.28, L, 0.18, 0.13, 0.14, sage); box(0, 5.08, L, 0.12, 0.15, 0.16, maroon);
  const wins = [1.76, 2.62, 3.48, 5.25, 7.03, 7.89, 8.75];
  for (const u of wins) { sash(ctx, f, u, 5.36, 0.66, 1.88, 0.08, frame, [1, 2], 0.05); box(u - 0.17, 5.2, 0.12, 2.1, 0.17, 0.18, frame); box(u + 0.71, 5.2, 0.12, 2.1, 0.17, 0.18, frame); }
  for (const u of [0.05, L - 0.4]) box(u, 4.3, 0.35, 3.6, 0.2, 0.22, frame);
  // Shopfront cornice, the white sign board, two maroon awnings either side of the recessed entry.
  box(0, 4.86, L, 0.2, 0.4, 0.42, maroon); box(0, 4.42, L, 0.44, 0.2, 0.22, sage); box(0, 4.34, L, 0.09, 0.28, 0.3, maroon);
  panel(0, -0.3, L, 4.66, 0.04, 0xb9b59f);
  for (let i = 0; i < 6; i++) panel(0.45 + i * 1.6, 3.5, 1.45, 0.72, 0.06, i > 0 && i < 5 ? 0x5a2c30 : 0xe5e2d3);
  box(2.95, 3.46, 5.2, 0.78, 0.2, 0.14, 0xe9e8ea);
  lettered(ctx, f.rect(3.0, 3.49, 5.1, 0.72, 0.215), s.text, (g, w, h) => {
    g.strokeStyle = '#3d4664'; g.lineWidth = h * 0.05; g.strokeRect(h * 0.12, h * 0.12, w - h * 0.24, h * 0.76);
    write(g, s.text, w / 2, h * 0.52, h * 0.44, 'bold', SERIF, '#4d5a86', w * 0.86);
  });
  for (const [u, w] of [[0.05, 4.1], [5.75, 4.5]]) slope(f, u, w, 2.24, 1.15, 1.35, 1, [0x7d2636]);
  panel(4.15, 0, 1.6, 3.4, 0.06, 0x23262a); f.door(4.45, 0.02, 1.0, 2.5, 0.09, 0x5a4a42); sash(ctx, f, 4.45, 2.65, 1.0, 0.6, 0.09, 0x5a4a42, [1, 1]);
  for (const [u, w] of [[0.42, 3.6], [5.85, 3.95]]) {
    sash(ctx, f, u, 0.98, w, 2.0, 0.1, 0x8f957b, [2, 1], 0.07);
    panel(u, 0.22, w, 0.62, 0.11, 0xdfdccc); box(u - 0.05, -0.2, w + 0.1, 0.36, 0.15, 0.14, maroon);
    for (let i = 0; i < 8; i++) panel(u + 0.15 + i * w * 0.12, 1.0, w * 0.08, 0.3 + 0.16 * (i % 3), 0.128, [0xa98a5c, 0x7d8a72, 0x9c5a48, 0xd3c6a5][i % 4]);
  }
  for (const u of [0.1, 4.05, 5.62, L - 0.35]) box(u, -0.25, 0.2, 3.7, 0.18, 0.18, frame);
}

function fiveSlate(ctx, f) {
  const { L, panel, box } = f, M = ctx.mat, H = ctx.top, pale = 0x93a8ba, mid = 0x5f7489, deep = 0x35424f;
  panel(0, 4.6, L, H - 4.6, 0.04, pale);
  // Four round-headed windows between clustered pilasters.
  const c = [1.05, 2.92, 4.75, 6.6], w = 0.98;
  for (const [i, x] of c.entries()) {
    panel(x - w / 2 - 0.13, 5.28, w + 0.26, 2.5, 0.06, 0x6b6a5e); fan(f, x, 7.76, w / 2 + 0.13, 0.62, 0.062, [0x6b6a5e]);
    glass(ctx, f, x - w / 2, 5.38, w, 2.4, 0.08, 0.2 + i * 0.03); fan(f, x, 7.76, w / 2, 0.49, 0.082, [0xc7d2d8]);
    for (const y of [6.45, 7.74]) panel(x - w / 2, y, w, 0.07, 0.1, 0x6b6a5e);
    ring(f, x, 7.76, w / 2 + 0.13, 0.62, 0.14, 0.12, pale);
    // Rosette over each window in the frieze.
    fan(f, x, 8.72, 0.44, 0.4, 0.13, [mid, 0xb9c8d3], 14); panel(x - 0.5, 8.6, 1.0, 0.11, 0.14, mid);
  }
  for (const u of [0.12, 1.98, 3.83, 5.68, L - 0.36]) {
    for (const du of [0, 0.16]) box(u + du - 0.03, 5.0, 0.1, 3.5, 0.18, 0.18, du ? mid : pale);
    for (const y of [5.35, 5.75, 6.15]) panel(u - 0.02, y, 0.24, 0.24, 0.19, 0xa9bccb);
    panel(u + 0.03, 6.5, 0.04, 1.7, 0.19, deep); panel(u + 0.14, 6.5, 0.04, 1.7, 0.19, deep);
    box(u - 0.1, 8.2, 0.42, 0.2, 0.24, 0.24, pale); box(u - 0.02, 8.72, 0.26, 0.75, 0.42, 0.42, mid);
  }
  box(0, 8.42, L, 0.12, 0.2, 0.22, mid); box(0, 9.22, L, 0.2, 0.36, 0.38, pale);
  for (let i = 0; i < 26; i++) box(0.06 + (i * (L - 0.12)) / 26, 9.05, 0.15, 0.17, 0.3, 0.16, 0xb9c8d3);
  box(0, 9.4, L, 0.24, 0.55, 0.58, mid); box(0, 9.62, L, 0.1, 0.6, 0.64, pale);
  for (const [y, h, d, tone] of [[4.95, 0.1, 0.22, mid], [4.68, 0.3, 0.14, pale], [4.58, 0.1, 0.3, 0xa9bccb]]) box(0, y, L, h, d, d, tone);
  // Dark shopfront with a glazed overhead door on the left and an angled entry on the right.
  panel(0, -0.3, L, 4.9, 0.05, 0x44556a);
  sash(ctx, f, 0.55, 3.42, 4.2, 0.82, 0.09, ink, [2, 1], 0.09);
  panel(0.45, 1.1, 4.4, 2.1, 0.09, ink);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) glass(ctx, f, 0.55 + i * 1.42, 1.17 + j * 0.5, 1.34, 0.42, 0.11, 0.18 + 0.03 * ((i + j) % 3));
  box(0.4, -0.2, 4.5, 1.28, 0.14, 0.12, 0x3b4c62); box(0.4, 1.02, 4.5, 0.07, 0.2, 0.18, 0x53677f);
  panel(5.1, -0.1, 2.1, 4.5, 0.06, 0x171b21);
  sash(ctx, f, 5.2, 0.8, 0.8, 2.6, 0.075, 0x33435a, [1, 1]); panel(5.15, -0.1, 0.9, 0.8, 0.1, 0x3b4c62);
  panel(6.15, 3.3, 0.95, 1.0, 0.08, 0x2c3a42, M.LOUVER);
  // Amber neon outline in the transom above the door.
  for (const [x, y, ww, hh] of [[6.3, 2.98, 0.55, 0.035], [6.28, 2.68, 0.035, 0.3], [6.82, 2.68, 0.035, 0.3], [6.28, 2.66, 0.57, 0.035], [6.45, 2.8, 0.05, 0.05], [6.62, 2.8, 0.05, 0.05]]) panel(x, y, ww, hh, 0.1, 0xffa53a, M.NEON);
  f.door(6.18, 0.02, 0.95, 2.45, 0.1, 0x7f95aa);
  for (const u of [4.92, L - 0.42]) { box(u, -0.25, 0.3, 4.8, 0.24, 0.24, 0x7f94a8); for (let i = 0; i < 5; i++) panel(u + 0.07, 0.5 + i * 0.75, 0.16, 0.34, 0.25, 0xa9bccb); }
  planter(ctx, f, 0.7, 0.75); planter(ctx, f, 4.7, 0.8);
}

function gable(ctx, f, a, b) {
  const { p, face } = f, M = ctx.mat, H = ctx.top, mid = (a + b) / 2, foot = H + 0.35, peak = H + 1.57;
  const tone = 0xb5a27e, cap = 0xcabb9b;
  face([p(a, H - 0.05, 0.12), p(b, H - 0.05, 0.12), p(b, foot, 0.12), p(mid, peak, 0.12), p(a, foot, 0.12)].slice(0, 4), tone, M.STONE, b - a, 1.5);
  face([p(a, H - 0.05, 0.12), p(mid, peak, 0.12), p(a, foot, 0.12)], tone, M.STONE);
  for (const x of [a, b]) {
    const q = [p(x, foot, 0.4), p(mid, peak, 0.4), p(mid, peak + 0.15, 0.4), p(x, foot + 0.15, 0.4)];
    const t = [p(x, foot + 0.15, 0.4), p(mid, peak + 0.15, 0.4), p(mid, peak + 0.15, -0.3), p(x, foot + 0.15, -0.3)];
    face(x === a ? q : q.reverse(), cap); face(x === a ? t : t.reverse(), cap);
    const back = [p(x, H - 0.05, -0.3), p(mid, H - 0.05, -0.3), p(mid, peak + 0.15, -0.3), p(x, foot + 0.15, -0.3)];
    face(x === a ? back.reverse() : back, tone, M.STONE);
  }
}
function fiveStone(ctx, f, s) {
  const { L, panel, box, p, face } = f, M = ctx.mat, H = ctx.top, mid = L / 2 - 0.15, tone = 0xb5a27e, cap = 0xcabb9b, navy = 0x1d2a3e;
  panel(0, 4.6, L, H - 4.6, 0.05, tone, M.STONE);
  // Stepped shoulders and the pediment between two corbelled turrets.
  gable(ctx, f, 0.62, L - 0.62);
  for (const u of [0, L - 0.55]) box(u, H - 0.05, 0.55, 0.42, 0.14, 0.44, cap, M.STONE, true);
  for (const u of [0.42, L - 0.98]) {
    box(u, 8.35, 0.56, 2.5, 0.34, 0.36, tone, M.STONE, true); box(u - 0.05, 10.75, 0.66, 0.2, 0.42, 0.46, cap, M.STONE, true);
    for (let i = 0; i < 3; i++) box(u + 0.06 + i * 0.07, 8.15 - i * 0.2, 0.44 - i * 0.14, 0.22, 0.27 - i * 0.07, 0.28, cap, M.STONE);
  }
  box(0.98, 9.25, L - 1.96, 0.16, 0.2, 0.22, cap, M.STONE); box(1.4, 9.55, L - 2.8, 0.62, 0.1, 0.1, 0xa08e6c, M.STONE);
  f.label(mid - 0.65, 9.62, 1.6, 0.46, 0.12, '1888', '#8d7c5b');
  // Great arched window: navy frame, tan boards behind the lower lights, stained glass in the head.
  const r = 1.62, spring = 7.15, base = 5.38, rise = 1.62;
  ring(f, mid, spring, r + 0.12, rise + 0.12, 0.42, 0.1, 0xbfae8b, 16);
  panel(mid - r - 0.12, base - 0.08, 2 * r + 0.24, spring - base + 0.1, 0.09, navy); fan(f, mid, spring, r + 0.12, rise + 0.12, 0.09, [navy], 18);
  fan(f, mid, spring + 0.05, r - 0.03, rise - 0.05, 0.11, [0x9c8a86, 0xb49a78, 0x7d86a8], 18);
  const cols = [[-r, 0.98], [-0.52, 1.04], [r - 0.98, 0.98]];
  for (const [x, w] of cols) for (const [y, h] of [[base, 0.86], [base + 0.94, 0.86]]) panel(mid + x + 0.05, y, w - 0.1, h, 0.11, 0xbda98a);
  for (const x of [-0.58, 0.52]) box(mid + x, base, 0.1, 3.05, 0.17, 0.1, navy);
  for (const y of [base + 0.88, spring - 0.02]) box(mid - r, y, 2 * r, 0.09, 0.15, 0.08, navy);
  box(mid - r - 0.3, base - 0.2, 2 * r + 0.6, 0.14, 0.2, 0.2, cap, M.STONE);
  // Dentil course, then the sage timber fascia with the sign and the striped awning.
  box(0, 5.06, L, 0.16, 0.36, 0.38, 0x8f8268, M.STONE);
  for (let i = 0; i < 24; i++) box(0.06 + (i * (L - 0.12)) / 24, 4.86, 0.14, 0.2, 0.26, 0.24, 0xa7987a);
  panel(0, -0.3, L, 5.2, 0.055, 0xaab09f);
  for (const [u, y, w, h] of [[0.22, 4.68, L - 0.44, 0.05], [0.22, 3.4, 0.05, 1.3], [L - 0.27, 3.4, 0.05, 1.3]]) panel(u, y, w, h, 0.065, 0x44596e);
  box(0.6, 3.46, L - 1.15, 0.98, 0.12, 0.08, 0x3d5f8d);
  lettered(ctx, f.rect(0.66, 3.5, L - 1.27, 0.9, 0.135), s.text, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    for (const [t, c] of [[0, '#f0ead0'], [0.55, '#dfe4e2'], [0.68, '#6f9ac6'], [1, '#2f61a5']]) grad.addColorStop(t, c);
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    write(g, s.text, w / 2, h * 0.37, h * 0.4, '', SERIF, '#26272b', w * 0.94);
    write(g, 'Chamber  ·  Tourism  ·  Arts  ·  CDC  ·  Main Street', w / 2, h * 0.83, h * 0.19, 'bold', SERIF, '#f4f6f8', w * 0.94);
  });
  slope(f, 0.12, L - 0.24, 2.34, 1.05, 1.35, 21, [0x9d957c, 0x7f8f7b, 0xb3a37f], false);
  panel(0.1, -0.1, L - 0.2, 2.6, 0.06, 0x2a2d30);
  for (const [u, w] of [[0.32, 1.1], [3.62, 1.12]]) { sash(ctx, f, u, 0.8, w, 1.6, 0.1, white, [1, 1], 0.08); box(u - 0.1, -0.2, w + 0.2, 0.86, 0.16, 0.14, 0x7f7a6d, M.STONE); }
  for (const u of [1.72, 2.36]) f.door(u, 0.02, 0.62, 2.3, 0.1, 0xd6d4cb);
  f.door(5.05, 0.02, 0.8, 2.3, 0.1, 0xd6d4cb); panel(4.92, 0, 0.1, 2.5, 0.12, white);
  // Paper sandwich loaf in the right-hand window: the town's sliced-bread mark.
  panel(3.8, 0.95, 0.76, 0.8, 0.125, 0xe7e2cc); fan(f, 4.18, 1.75, 0.44, 0.2, 0.126, [0xdcc79a]); panel(4.0, 1.15, 0.36, 0.26, 0.13, 0xd98d4c);
  planter(ctx, f, 1.45, 0.7); planter(ctx, f, 3.4, 0.7);
}

// Beltone, October 2025 (5620): buff brick with a faded name panel, a slate awning over the whole front, white board.
function fiveGold(ctx, f, s) {
  const { L, panel, box, p, face } = f, M = ctx.mat, H = ctx.top, brick = 0x8d4a3c, slate = 0x494c51, navy = '#2b3d86';
  box(0, H - 0.04, L, 0.16, 0.1, 0.34, 0xcfc0a2, M.STONE);
  box(2.1, H, 0.27, 1.1, -0.9, 0.27, 0x8a4f3c, M.METAL, true);
  panel(2.0, 7.55, 1.7, 0.45, 0.03, 0xc79a80, M.BRICK);
  for (const x of [0.38, 1.9, 3.8, 5.2]) face([p(x - 0.13, 7.05, 0.04), p(x, 6.92, 0.04), p(x + 0.13, 7.05, 0.04), p(x, 7.18, 0.04)], 0xddd1b8);
  for (const [u, w] of [[0.66, 0.8], [2.17, 1.23], [4.1, 0.78]]) sash(ctx, f, u, 5.05, w, 1.68, 0.05, 0x33302e, [1, 1], 0.05, 0.12);
  face([p(0, 3.0, 0.42), p(L, 3.0, 0.42), p(L, 4.9, 0.12), p(0, 4.9, 0.12)], slate);
  for (const [x, flip] of [[0, false], [L, true]]) { const t = [p(x, 3.0, 0), p(x, 3.0, 0.42), p(x, 4.9, 0.12), p(x, 4.9, 0)]; face(flip ? t.reverse() : t, slate); }
  box(0, 2.84, L, 0.16, 0.42, 0.42, 0x6c6a5e); face([p(0, 2.84, 0), p(L, 2.84, 0), p(L, 2.84, 0.42), p(0, 2.84, 0.42)], 0x3a3b3d);
  // The board hangs on the awning's slope.
  const out = (y) => 0.42 - 0.3 * (y - 3.0) / 1.9 + 0.03, rect = (u, y, w, h, e = 0) => [p(u, y, out(y) + e), p(u + w, y, out(y) + e), p(u + w, y + h, out(y + h) + e), p(u, y + h, out(y + h) + e)];
  face(rect(1.65, 3.5, 2.13, 0.86), white);
  lettered(ctx, rect(1.7, 3.53, 2.03, 0.8, 0.015), s.text, (g, w, h) => {
    write(g, 'Beltone', w * 0.59, h * 0.36, h * 0.56, 'italic 700', 'Arial, Helvetica, sans-serif', navy, w * 0.76);
    for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#8fa3cf' : navy; g.beginPath(); g.ellipse(w * 0.1, h * (0.2 + i * 0.08), w * (0.045 + 0.035 * Math.sin((i + 0.5) * Math.PI / 5)), h * 0.03, 0, 0, 7); g.fill(); }
    write(g, 'HEARING AID CENTER', w / 2, h * 0.84, h * 0.25, '600', 'Arial, Helvetica, sans-serif', navy, w * 0.95);
  });
  panel(0, -0.3, L, 3.25, 0.05, brick, M.BRICK);
  box(0, -0.3, 0.42, 3.15, 0.14, 0.14, brick, M.BRICK); box(3.5, -0.3, 0.12, 3.15, 0.14, 0.14, brick, M.BRICK); box(4.2, -0.3, 0.26, 3.15, 0.14, 0.14, brick, M.BRICK);
  sash(ctx, f, 2.05, 0.95, 1.36, 1.35, 0.07, 0x33302e, [1, 1]);
  panel(2.35, 1.0, 0.75, 0.5, 0.115, white);
  f.door(3.64, 0.02, 0.54, 2.35, 0.07, 0x5d2f26);
  panel(4.5, -0.05, 0.92, 2.8, 0.06, 0x3c3a39); f.door(4.56, 0.02, 0.8, 2.35, 0.08, 0x4b4a48);
  box(4.46, 2.5, 1.0, 0.1, 0.12, 0.1, 0x77736b);
}

// The bank (5620, October 2025): red-brown brick over a pale stone ground floor, one stone band stepping up round the
// windows, a balustraded arch, and the entrance between columns across the clipped corner. The street front runs over
// two plots, so it is measured as one 16 m wall and each plot draws its own stretch, `lo` to `hi`.
const PALE = 0xdedad6, BAND = 0xe0d9c8;
function bankWall(ctx, f, windows, plates, lo = 0, hi = f.L, arch = null) {
  const { panel, box } = f, M = ctx.mat, H = ctx.top, W = hi - lo, mine = (u) => u >= lo && u < hi;
  const band = (a, b) => { const u = Math.max(a, lo), v = Math.min(b, hi); if (v - u > 0.02) panel(u, 6.3, v - u, 0.17, 0.06, BAND, M.STONE); };
  box(lo, H - 0.1, W, 0.22, 0.12, 0.34, BAND, M.STONE);
  box(lo, H - 0.42, W, 0.07, 0.05, 0.06, 0x5f3930, M.BRICK); panel(lo, H - 1.05, W, 0.2, 0.03, 0x8a5446, M.BRICK);
  const stops = [...windows.map(([u, w]) => [u - 0.24, u + w + 0.24]), ...(arch ? [[arch - 1.4, arch + 1.4]] : [])].sort((a, b) => a[0] - b[0]);
  let from = lo;
  for (const [a, b] of stops) { band(from, a); from = b; }
  band(from, hi);
  for (const [u, w] of windows) if (mine(u + w / 2)) {
    for (const a of [u - 0.24, u + w + 0.06]) panel(a, 6.3, 0.18, 0.82, 0.06, BAND, M.STONE);
    panel(u - 0.4, 7.1, w + 0.8, 0.2, 0.075, BAND, M.STONE);
    sash(ctx, f, u, 4.84, w, 2.08, 0.05, 0x35302e, [1, 1], 0.05, 0.12);
  }
  panel(lo, -0.6, W, 4.95, 0.06, PALE, M.PLAIN); box(lo, 4.3, W, 0.2, 0.16, 0.18, 0xe3dfd6, M.STONE); box(lo, 4.68, W, 0.13, 0.08, 0.09, BAND, M.STONE);
  for (const y of [1.0, 1.4, 1.85, 2.3, 2.75, 3.2, 3.55, 3.95]) panel(lo, y, W, 0.03, 0.066, 0xb5b0ab);
  for (const [u, w] of plates) if (mine(u + w / 2)) sash(ctx, f, u, 1.4, w, 2.1, 0.09, 0x1b1e22, [w > 3.22 ? 2 : Math.max(1, Math.round(w)), 1], 0.07, 0.12);
}
/** Stone rails on turned balusters, a square post at each end. */
function balustrade(ctx, f, u, w, d) {
  const M = ctx.mat, n = Math.round((w - 0.7) / 0.27);
  f.box(u, 4.5, w, 0.1, d, d - 0.05, BAND, M.STONE, true); f.box(u, 4.98, w, 0.1, d, 0.26, BAND, M.STONE, true);
  for (let i = 0; i < n; i++) f.box(u + 0.4 + (i + 0.5) * (w - 0.8) / n - 0.06, 4.6, 0.12, 0.38, d - 0.06, 0.12, BAND, M.STONE, true);
  for (const a of [u - 0.02, u + w - 0.34]) f.box(a, 4.5, 0.36, 0.64, d + 0.04, 0.34, BAND, M.STONE, true);
}
const BANK_UP = [[0.88, 0.78], [3.0, 0.78], [12.43, 0.8], [14.5, 0.76]], BANK_SHOP = [[0.57, 3.26], [6.58, 3.26], [12.38, 3.2]], BANK_ARCH = 8.24, BANK_SEAM = 12.62;
function fiveBroad(ctx, f, s, elevation) {
  const x = BANK_ARCH, M = ctx.mat, { panel, box } = f;
  bankWall(ctx, f, BANK_UP, BANK_SHOP, 0, f.L, x);
  fan(f, x, 6.3, 1.4, 0.95, 0.072, [BAND], 16);
  glass(ctx, f, x - 1.17, 4.84, 2.34, 1.46, 0.09, 0.14); fan(f, x, 6.3, 1.17, 0.74, 0.092, [0x31373e], 16);
  for (const [u, y, w, h] of [[-1.2, 4.84, 0.06, 1.46], [1.14, 4.84, 0.06, 1.46], [-0.03, 4.84, 0.06, 2.18], [-1.17, 5.75, 2.34, 0.06]]) panel(x + u, y, w, h, 0.1, 0x25282c);
  balustrade(ctx, f, 5.02, 6.12, 0.5);
  // Gold bird and name on the stone between the windows.
  lettered(ctx, f.rect(10.12, 1.92, 2.05, 1.98, 0.08), s.text, (g, w, h) => {
    const gold = '#b8934a', q = (x, y) => [x * w, y * h]; g.fillStyle = gold;
    for (const c of [[[0.43, 0.05], [0.37, 0.24, 0.5, 0.33], [0.55, 0.36, 0.6, 0.44], [0.62, 0.36, 0.58, 0.28], [0.44, 0.22, 0.43, 0.05]], [[0.8, 0.12], [0.76, 0.24, 0.62, 0.27], [0.55, 0.32, 0.62, 0.44], [0.68, 0.32, 0.76, 0.27], [0.8, 0.21, 0.8, 0.12]], [[0.42, 0.41], [0.52, 0.4, 0.56, 0.36], [0.62, 0.38, 0.65, 0.43], [0.58, 0.48, 0.42, 0.41]]]) {
      g.beginPath(); g.moveTo(...q(...c[0])); for (const [a, b, x, y] of c.slice(1)) g.quadraticCurveTo(...q(a, b), ...q(x, y)); g.fill();
    }
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `700 ${h * 0.155}px Verdana, Arial, sans-serif`;
    ['Investors', 'Community', 'Bank'].forEach((t, i) => g.fillText(t, w * 0.02, h * (0.61 + i * 0.155), w * 0.96));
  });
}
function fiveEnd(ctx, f, s, elevation) {
  const q = ctx.b.poly, M = ctx.mat, dir = [q[3][0] - q[4][0], q[3][1] - q[4][1]], len = Math.hypot(...dir), t = BANK_SEAM / len;
  // The same wall as the plot to the south, measured from that plot's far end.
  bankWall(ctx, elevation(ctx, [q[4][0] - dir[0] * t, q[4][1] - dir[1] * t], q[3]), BANK_UP, BANK_SHOP, BANK_SEAM, BANK_SEAM + len);
  const clip = elevation(ctx, q[3], q[2]), side = elevation(ctx, q[2], q[1]), mid = clip.L / 2, stone = 0xd6cebd;
  bankWall(ctx, clip, [], []);
  clip.panel(mid - 0.62, 4.84, 1.24, 2.3, 0.045, BAND, M.STONE); sash(ctx, clip, mid - 0.42, 4.84, 0.84, 2.08, 0.06, 0x35302e, [1, 1], 0.05, 0.12);
  clip.panel(0.55, -0.1, clip.L - 1.1, 3.75, 0.09, 0x1b1e22); clip.door(mid - 0.55, 0.02, 1.1, 2.4, 0.12, 0x35302e);
  clip.box(0.05, 3.78, clip.L - 0.1, 0.42, 0.72, 0.68, stone, M.STONE, true); clip.box(-0.05, 4.2, clip.L + 0.1, 0.3, 0.9, 0.86, BAND, M.STONE, true);
  balustrade(ctx, clip, 0.1, clip.L - 0.2, 0.7);
  for (const u of [0.36, clip.L - 0.36]) {
    clip.box(u - 0.26, -0.3, 0.52, 0.5, 0.68, 0.52, stone, M.STONE); clip.box(u - 0.25, 3.56, 0.5, 0.22, 0.67, 0.5, BAND, M.STONE, true);
    const ring = Array.from({ length: 9 }, (_, i) => [u - 0.19 * Math.cos(i * Math.PI / 4), 0.42 + 0.19 * Math.sin(i * Math.PI / 4)]);
    for (let i = 0; i < 8; i++) { const [a, c] = [ring[i], ring[i + 1]]; clip.face([clip.p(a[0], 0.2, a[1]), clip.p(c[0], 0.2, c[1]), clip.p(c[0], 3.56, c[1]), clip.p(a[0], 3.56, a[1])], stone, M.STONE); }
  }
  const n = 5, bay = side.L / n;
  bankWall(ctx, side, Array.from({ length: n }, (_, i) => [bay * (i + 0.5) - 0.4, 0.8]), Array.from({ length: n }, (_, i) => [bay * (i + 0.5) - 1.2, 2.4]));
}
