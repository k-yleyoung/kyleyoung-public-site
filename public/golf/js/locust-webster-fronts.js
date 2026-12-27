// Webster Street between the art court and Locust, and the two tall blocks and the bank on Locust's east side, as they stood in
// May and June 2026 (photos 2174, 2175, 2177, 5074, 5606, 5820, 5822, 5823). Tops of the walls come from the laser scan.
// u runs to the viewer's right along the wall, y up from the shop floor, d out from the wall, all in metres.
import { arched, board, dome, light, paint, pane } from './locust-east-fronts.js';
import { milbank, trolleyDepot } from './locust-murals.js';
const WHITE = 0xf0efeb, CREAM = 0xdedaca, SAGE = 0x9ea28e, IRON = 0x25262b, RED = 0x8e3c2f, STONE = 0xd9cbb0;

const tri = (f, x, y, w, h, d, c) => f.face([f.p(x, y, d), f.p(x + w, y, d), f.p(x + w / 2, y + h, d)], c);
/** Filled half ellipse standing on y. */
const fan = (f, x, y, r, h, d, c, n = 10) => { for (let i = 0; i < n; i++) { const q = k => { const a = Math.PI * k / n; return f.p(x + r * Math.cos(a), y + h * Math.sin(a), d); }; f.face([f.p(x, y, d), q(i), q(i + 1)], c); } };
/** Little gable: face, paler or darker field and two roof slopes back to the wall. */
function gable(f, x, y, w, h, d, c, field) {
  tri(f, x, y, w, h, d, c);
  tri(f, x + w * 0.12, y + h * 0.1, w * 0.76, h * 0.72, d + 0.012, field);
  f.face([f.p(x, y, d), f.p(x + w / 2, y + h, d), f.p(x + w / 2, y + h, 0), f.p(x, y, 0)], c);
  f.face([f.p(x + w / 2, y + h, d), f.p(x + w, y, d), f.p(x + w, y, 0), f.p(x + w / 2, y + h, 0)], c);
}
/** Bay on slanted sides: the front from v0 to v1 stands d out, the sides run back to the wall at u0 and u1. */
function bay(f, u0, v0, v1, u1, d, y0, y1, c, frame, tint) {
  const wall = (a, b, y, t, c2, k) => f.face([f.p(a[0], y, a[1]), f.p(b[0], y, b[1]), f.p(b[0], t, b[1]), f.p(a[0], t, a[1])], c2, k);
  wall([u0, 0], [v0, d], y0, y1, c); wall([v0, d], [v1, d], y0, y1, c); wall([v1, d], [u1, 0], y0, y1, c);
  f.face([f.p(u0, y1, 0), f.p(v0, y1, d), f.p(v1, y1, d), f.p(u1, y1, 0)], c);
  f.face([f.p(u1, y0, 0), f.p(v1, y0, d), f.p(v0, y0, d), f.p(u0, y0, 0)], c);
  // One tall light in each slanted side.
  for (const [a, b] of [[[u0, 0], [v0, d]], [[v1, d], [u1, 0]]]) {
    const n = Math.hypot(b[0] - a[0], b[1] - a[1]), o = [-(b[1] - a[1]) / n * 0.02, (b[0] - a[0]) / n * 0.02], at = t => [a[0] + (b[0] - a[0]) * t + o[0], a[1] + (b[1] - a[1]) * t + o[1]];
    wall(at(0.16), at(0.84), y0 + 0.35, y1 - 0.45, frame);
    const e = t => { const q = at(t); return [q[0] + o[0], q[1] + o[1]]; };
    wall(e(0.24), e(0.76), y0 + 0.42, y1 - 0.52, [0.1, 0.1, tint], f.glass);
  }
}
/** Quarter-round awning in stripes with a scalloped valance. */
function barrel(f, u, w, y0, y1, depth, [a, b], n) {
  const K = 4, at = i => { const r = ((K - i) / K) * Math.PI / 2; return [y0 + (y1 - y0) * Math.cos(r), 0.05 + (depth - 0.05) * Math.sin(r)]; };
  for (let s = 0; s < n; s++) {
    const x = u + (w * s) / n, z = u + (w * (s + 1)) / n, c = s % 2 ? b : a;
    for (let i = 0; i < K; i++) { const [y, d] = at(i), [t, e] = at(i + 1); f.face([f.p(x, y, d), f.p(z, y, d), f.p(z, t, e), f.p(x, t, e)], c); }
    f.panel(x, y0 - 0.12, z - x, 0.12, depth, c);
    f.face([f.p(x, y0 - 0.12, depth), f.p((x + z) / 2, y0 - 0.2, depth), f.p(z, y0 - 0.12, depth)], c);
  }
  for (let i = 0; i < K; i++) {
    const [y, d] = at(i), [t, e] = at(i + 1);
    // The lining hangs 3 cm inside the cloth: both sides of a face are drawn, so sharing its plane would flicker.
    f.face([f.p(u + w, y - 0.03, d - 0.03), f.p(u, y - 0.03, d - 0.03), f.p(u, t - 0.03, Math.max(e - 0.03, 0.03)), f.p(u + w, t - 0.03, Math.max(e - 0.03, 0.03))], b);
    f.face([f.p(u, y0, 0.05), f.p(u, y, d), f.p(u, t, e)], a);
    f.face([f.p(u + w, t, e), f.p(u + w, y, d), f.p(u + w, y0, 0.05)], a);
  }
}
/** Iron balcony rail. */
function rail(f, u, w, y, h, d, gap = 0.16) {
  for (const t of [y, y + h]) f.box(u, t, w, 0.04, d, 0.04, IRON, undefined, true);
  for (let x = u; x <= u + w; x += gap) { f.panel(x, y, 0.025, h, d, IRON); f.face([...f.rect(x, y, 0.025, h, d - 0.01)].reverse(), IRON); }
  for (const x of [u, u + w - 0.03]) f.box(x, y, 0.03, h, d, d, IRON);
}
const drapes = (f, u, y, w, h, d, c) => { for (const [a, b] of [[u, u + w * 0.42], [u + w, u + w * 0.58]]) f.face(a < b ? [f.p(a, y, d), f.p(b, y + h, d), f.p(a, y + h, d)] : [f.p(a, y, d), f.p(a, y + h, d), f.p(b, y + h, d)], c); };

// ---- The painted Victorian pair west of the alley (5074, 5823). One front of 15.8 m over two plots; U counts from its west end. ----
const PIERS = [0.17, 7.78, 9.18, 11.28, 13.5, 15.64], SASHES = [[1.15, 0.9], [6.05, 0.9], [8.2, 0.62], [10.0, 0.72], [12.0, 0.8], [14.15, 0.8]];
const DOUBLE_T = board(200, 200, c => {
  c.strokeStyle = '#e9eaea'; c.lineWidth = 5; c.beginPath(); c.ellipse(100, 100, 90, 90, 0, 0, 2 * Math.PI); c.stroke();
  c.fillStyle = '#e9eaea'; c.font = 'bold 96px Georgia'; c.fillText('T', 100, 104); c.font = 'bold 22px Georgia'; c.fillText('DOUBLE', 100, 40); c.fillText('MERCANTILE', 100, 166);
});
function pair(ctx, f, key, edge) {
  const { L, box, panel } = f, M = ctx.mat, t = ctx.top, west = key === 'websterWest', o = west ? 0 : 8.86, has = (u, w = 0) => u - o >= -0.01 && u + w - o <= L + 0.01, blue = 0x2f7fcd;
  panel(0, -0.45, L, t + 0.45, 0.012, RED, M.BRICK);
  box(0, t - 0.16, L, 0.18, 0.62, 0.7, 0x4b4e44);
  panel(0, 9.62, L, t - 9.78, 0.05, SAGE);
  box(0, 5.26, L, 0.3, 0.62, 0.66, SAGE);
  panel(0.4, 3.1, west ? 6.9 : 6.1, 1.3, 0.03, 0x5a545e);
  if (!ctx.near) {
    for (const [u, w] of SASHES) if (has(u, w)) panel(u - o, 5.68, w, 2.9, 0.04, 0x8fa6bb);
    if (west) panel(2.1, 5.6, 3.4, 3.6, 0.5, 0xb9bfb8);
    for (const [u, w] of west ? [[0.65, 2.3], [4.95, 2.4]] : [[0.9, 1.75], [4.5, 1.95]]) panel(u, 0.8, w, 1.95, 0.04, 0x30343a);
    panel(west ? 2.2 : 2.05, 2.2, 2.6, 1.7, 0.8, blue);
  } else {
    // Bracketed cornice: dentils on a dark band over the sage frieze.
    panel(0, 10.35, L, 0.46, 0.07, 0x54332c);
    for (let x = 0.1; x < L - 0.1; x += 0.3) box(x, 10.4, 0.15, 0.36, 0.2, 0.15, CREAM);
    box(0, 9.55, L, 0.12, 0.2, 0.22, SAGE);
    for (const u of [...PIERS, 2.5, 5.4]) if (has(u - 0.17, 0.3)) {
      const x = u - 0.15 - o;
      box(x, 10.2, 0.3, 0.64, 0.56, 0.6, CREAM); box(x, 9.6, 0.3, 0.6, 0.3, 0.34, SAGE); box(x + 0.09, 9.7, 0.12, 1.05, 0.58, 0.3, SAGE);
    }
    for (const u of PIERS) if (has(u - 0.17, 0.3)) {
      box(u - 0.17 - o, 5.56, 0.34, 4.0, 0.14, 0.16, SAGE);
      for (const [y, h] of [[5.85, 1.3], [7.75, 1.4]]) panel(u - 0.08 - o, y, 0.16, h, 0.15, CREAM);
      box(u - 0.12 - o, 7.3, 0.24, 0.3, 0.2, 0.1, CREAM);
      box(u - 0.13 - o, 4.95, 0.26, 0.33, 0.58, 0.6, CREAM); box(u - 0.13 - o, 4.5, 0.26, 0.45, 0.32, 0.34, CREAM);
    }
    for (const [U, w] of SASHES) if (has(U, w)) {
      const u = U - o;
      panel(u - 0.12, 5.56, w + 0.24, 3.05, 0.03, SAGE);
      arched(f, u, 5.68, w, 2.9, 0.05, CREAM);
      drapes(f, u + 0.08, 5.8, w - 0.16, 2.2, 0.09, 0x4f7eb5);
      panel(u + 0.07, 7.9, w - 0.14, 0.05, 0.095, CREAM);
      box(u - 0.2, 8.72, w + 0.4, 0.14, 0.3, 0.32, SAGE); gable(f, u - 0.24, 8.86, w + 0.48, 0.38, 0.32, SAGE, CREAM);
      for (const x of [u - 0.2, u + w + 0.05]) box(x, 8.1, 0.15, 0.62, 0.22, 0.24, CREAM);
    }
    // Shop fronts: leaded transoms, white-framed panes over a low brick wall and a door under a blue dome.
    const [a, b, panes, door, hood] = west ? [0.4, 7.3, [[0.65, 2.3], [4.95, 2.4]], 3.5, [2.2, 2.6]] : [0.75, 6.6, [[0.9, 1.75], [4.5, 1.95]], 3.24, [2.05, 2.65]];
    for (let x = a + 0.25; x < b; x += 0.42) panel(x, 3.1, 0.025, 1.3, 0.04, 0x37333b);
    for (const y of [3.42, 3.75, 4.08]) panel(a, y, b - a, 0.02, 0.04, 0x37333b);
    box(a, 2.78, b - a, 0.32, 0.1, 0.12, SAGE);
    panel(a, -0.3, b - a, 1.1, 0.03, 0xa8573f, M.BRICK);
    for (const [u, w] of panes) { light(f, u, 0.82, w, 1.95, 0.05, WHITE, [0.76], 0.06, 0.13); panel(u + w / 2 - 0.03, 0.88, 0.06, 1.83, 0.085, WHITE); }
    f.door(door, 0, 0.92, 2.15, 0.06, west ? 0xd9dad5 : IRON);
    dome(f, hood[0], hood[1], 2.25, 3.95, 1.15, blue, 0.1, 0x2468ab);
    if (west) {
      bay(f, 2.0, 2.45, 5.05, 5.5, 0.85, 5.56, 9.0, SAGE, CREAM, 0.45);
      for (const u of [2.68, 3.88]) { arched(f, u, 5.75, 0.94, 2.95, 0.87, CREAM); drapes(f, u + 0.08, 5.85, 0.78, 2.3, 0.905, 0xc9d2dc); panel(u + 0.07, 8.0, 0.8, 0.05, 0.91, CREAM); }
      for (const u of [2.47, 3.65, 4.86]) { panel(u, 5.7, 0.17, 3.2, 0.862, CREAM); box(u, 7.2, 0.17, 0.25, 0.93, 0.08, WHITE); }
      box(1.9, 9.0, 3.7, 0.2, 0.98, 1.0, SAGE); gable(f, 1.85, 9.2, 3.8, 0.7, 0.98, SAGE, CREAM);
      for (const u of [2.3, 5.0]) { box(u, 4.95, 0.26, 0.33, 0.8, 0.8, CREAM); box(u, 4.5, 0.26, 0.45, 0.42, 0.44, CREAM); }
      rail(f, 0.0, 1.9, 5.58, 0.82, 0.58); rail(f, 5.6, 2.1, 5.58, 0.82, 0.58);
      // Street door to the rooms upstairs.
      panel(7.98, -0.1, 0.86, 2.95, 0.03, SAGE); f.door(8.05, 0, 0.74, 2.2, 0.05, CREAM);
    } else {
      rail(f, 2.6, 2.1, 5.58, 0.82, 0.62);
      paint(ctx, f.rect(5.55, 1.0, 0.82, 0.82, 0.1), 'DOUBLE T MERCANTILE', DOUBLE_T);
    }
  }
  if (west) return;
  // Alley side: painted brick with pale-hooded windows, most in pairs (2174, 5823).
  const s = edge(0, 1), S = s.L, wall = 0x9a5547, high = [2.4, 5.2, 6.85, 9.8, 11.45, 14.4, 16.05, 19.6, 22.6];
  s.panel(0, -0.45, S, t + 0.45, 0.012, wall, M.BRICK);
  if (!ctx.near) { for (const u of high) s.panel(u, 5.9, 1, 2.7, 0.03, 0xc2c4c0); return; }
  s.panel(0, -0.45, S, 0.75, 0.03, 0xb9b3a6, M.CONCRETE);
  for (const u of high) {
    s.box(u - 0.16, 8.2, 1.32, 0.5, 0.07, 0.09, CREAM); for (const x of [u - 0.16, u + 0.98]) s.box(x, 7.75, 0.18, 0.45, 0.07, 0.09, CREAM);
    arched(s, u, 5.95, 1.0, 2.55, 0.075, WHITE); s.box(u - 0.12, 5.75, 1.24, 0.16, 0.12, 0.14, CREAM);
  }
  // Lower row (5823): arched sashes, one square window with its air conditioner between them, a tall dark opening further on.
  for (const u of [6.4, 11.0, 15.1]) { arched(s, u, 3.05, 0.85, 1.65, 0.06, WHITE); s.box(u - 0.1, 2.88, 1.05, 0.15, 0.1, 0.12, CREAM); }
  light(s, 9.0, 3.4, 1.2, 1.45, 0.05, WHITE, [0.55]); s.box(9.25, 3.45, 0.7, 0.42, 0.35, 0.35, 0xd8d8d2, M.METAL, true);
  s.panel(19.9, 2.0, 1.0, 2.4, 0.04, 0x2f3032); for (const u of [19.0, 22.2]) light(s, u, 2.1, 0.6, 0.95, 0.05, WHITE, [0.5]);
  s.door(S - 2.6, 0, 1.0, 2.25, 0.06, 0x4a4f4c);
}

// ---- The cream shop beside the plaza (5822) and the painted street scene on its brick side wall (5073). ----
function ivory(ctx, f, key, edge) {
  const { L, box, panel, face, p } = f, M = ctx.mat, t = ctx.top, wall = 0xd6d1c4, pale = 0xebe7db, side = edge(4, 0), rear = edge(3, 4), brick = 0xa7594c;
  panel(0, -0.4, L, t + 0.4, 0.012, wall);
  side.panel(0, -0.6, side.L, t + 0.6, 0.012, brick, M.BRICK); rear.panel(0, -0.6, rear.L, t + 0.6, 0.012, brick, M.BRICK);
  box(0, 7.92, L, 0.14, 0.5, 0.54, pale);
  face([p(0, 8.06, 0.48), p(L, 8.06, 0.48), p(L, t, 0.06), p(0, t, 0.06)], 0x8d8a84, M.SHINGLE, L, 1);
  if (!ctx.near) { panel(0.9, 5.35, 2.35, 2.1, 0.03, 0x6d7378); panel(0.1, 0.95, L - 0.2, 3.2, 0.03, 0x2d2f32); box(0, 4.3, L, 0.75, 0.5, 0.52, wall); side.panel(0.25, 0.75, 15.1, 5.9, 0.03, 0x7f93b4); return; }
  box(0, t - 0.06, L, 0.1, 0.14, 0.2, pale);
  for (const u of [0, L - 0.42]) gable(f, u, 8.06, 0.42, 0.95, 0.52, pale, wall);
  for (let x = 0.15; x < L; x += 0.24) box(x, 7.66, 0.09, 0.26, 0.4, 0.4, pale);
  // Three round-headed sashes under one wide arch.
  const mid = L / 2, q = (r, i) => p(mid - r * Math.cos((i * Math.PI) / 10), 6.35 + r * 0.98 * Math.sin((i * Math.PI) / 10), 0.09);
  for (let i = 0; i < 10; i++) face([q(1.3, i), q(1.3, i + 1), q(1.5, i + 1), q(1.5, i)].reverse(), pale);
  for (const u of [mid - 1.5, mid + 1.3]) box(u, 5.3, 0.2, 1.1, 0.09, 0.1, pale);
  arched(f, mid - 1.18, 5.35, 0.56, 1.85, 0.05, pale); arched(f, mid - 0.44, 5.35, 0.88, 2.2, 0.05, pale); arched(f, mid + 0.62, 5.35, 0.56, 1.85, 0.05, pale);
  box(mid - 0.33, 5.4, 0.66, 0.45, 0.42, 0.42, 0xd9d8d2);
  // Spindled cornice over the shop, dark glass and a low white brick wall.
  box(0, 4.96, L, 0.16, 0.66, 0.7, pale); face([p(0, 4.3, 0.16), p(L, 4.3, 0.16), p(L, 4.96, 0.58), p(0, 4.96, 0.58)], 0xaaa598);
  for (let x = 0.08; x < L; x += 0.2) face([p(x, 4.32, 0.19), p(x + 0.1, 4.32, 0.19), p(x + 0.1, 4.96, 0.61), p(x, 4.96, 0.61)], pale);
  box(0, 4.2, L, 0.12, 0.2, 0.22, wall);
  panel(0, -0.2, L, 4.4, 0.02, 0x3a3634);
  pane(f, 0.14, 0.98, 1.98, 3.15, 0.04, 0.1); panel(0.05, -0.2, 2.14, 1.15, 0.05, 0xe2ded3, M.BRICK);
  box(2.16, -0.1, 0.16, 4.3, 0.1, 0.1, 0x7b5a45); f.door(2.44, 0, 0.92, 2.3, 0.05, IRON); pane(f, 2.44, 2.42, 0.92, 1.7, 0.04, 0.1); light(f, 3.45, 0.7, 0.62, 3.4, 0.04, 0x55504c, [], 0.05, 0.1);
  paint(ctx, f.rect(0.3, 1.15, 1.65, 1.9, 0.055), 'MENU', board(165, 190, c => {
    c.fillStyle = '#1d211f'; c.beginPath(); c.ellipse(82, 95, 80, 92, 0, 0, 2 * Math.PI); c.fill(); c.fillStyle = '#dfe2dd';
    c.fillRect(48, 40, 68, 7); for (let i = 0; i < 7; i++) c.fillRect(82 - [30, 24, 34, 22, 28, 32, 20][i], 66 + i * 13, [60, 48, 68, 44, 56, 64, 40][i], 3);
  }));
  box(-0.02, -0.2, 0.1, t, 0.13, 0.12, 0x9c4b41);
  // Side wall: brick piers and a soldier course frame the mural; downpipe, floodlights and a white cabinet stand in front of it.
  side.box(0.1, 6.68, 15.35, 0.14, 0.05, 0.06, 0x8b4338, M.BRICK);
  paint(ctx, side.rect(0.25, 0.75, 15.1, 5.9, 0.03), 'MILBANK MILLS', milbank, { mural: true });
  side.box(13.98, 0.2, 0.18, 7.5, 0.2, 0.16, 0x8f8379); side.box(13.68, 7.65, 0.78, 0.5, 0.36, 0.36, 0x8a5349);
  for (const u of [2.7, 8.3, 13.1]) { side.box(u, 8.15, 0.05, 0.05, 0.4, 0.4, IRON, undefined, true); side.box(u - 0.17, 7.95, 0.4, 0.3, 0.55, 0.25, 0x4a4643, undefined, true); }
  side.box(15.55, 3.95, 1.1, 0.5, 0.35, 0.35, 0xe9e5dc);
}

// ---- First National Bank of 1887, painted light blue (2174, 5822). ----
function bank(ctx, f) {
  const { L, box, panel, face, p, label } = f, mid = L / 2, BLUE = 0x8299b8, PALE = 0xe3e7ea, NAVY = 0x39465a, t = ctx.top;
  panel(0, -0.4, L, t + 0.4, 0.012, BLUE);
  box(0, t - 0.16, L, 0.18, 0.5, 0.56, 0x64799a);
  box(mid - 1.2, t - 0.3, 2.4, 1.0, 0.42, 1.35, BLUE);
  // Pointed crown over the date stone.
  const y = t + 0.62, top = y + 1.45, w = 1.75;
  tri(f, mid - w, y, 2 * w, 1.45, 0.56, PALE); tri(f, mid - w + 0.25, y + 0.06, 2 * w - 0.5, 1.2, 0.575, NAVY); tri(f, mid - w + 0.5, y + 0.1, 2 * w - 1, 0.98, 0.59, BLUE);
  face([p(mid, top, 0.58), p(mid - w, y, 0.58), p(mid - w, y, -1.1), p(mid, top, -1.1)].reverse(), PALE);
  face([p(mid, top, 0.58), p(mid + w, y, 0.58), p(mid + w, y, -1.1), p(mid, top, -1.1)], PALE);
  box(0, 4.9, L, 0.34, 0.95, 1.0, BLUE);
  if (!ctx.near) { bay(f, 1.0, mid - 1.25, mid + 1.25, L - 1.0, 0.85, 5.3, 9.0, NAVY, NAVY, 0.2); panel(0.1, 0.3, L - 0.2, 4.5, 0.03, 0x2c3138); return; }
  box(mid - 0.92, t - 0.35, 1.84, 1.3, 0.62, 0.25, PALE);
  for (let i = 0; i < 8; i++) { const a = k => p(mid - 0.92 * Math.cos((k * Math.PI) / 8), t + 0.95 + 0.5 * Math.sin((k * Math.PI) / 8), 0.62); face([p(mid, t + 0.95, 0.62), a(i + 1), a(i)], PALE); }
  for (const [k, s] of ['1887', 'FIRST', 'National', 'BANK'].entries()) label(mid - [0.45, 0.62, 0.8, 0.62][k], t + 0.92 - k * 0.38, [0.9, 1.24, 1.6, 1.24][k], 0.36, 0.64, s, '#33445f');
  box(0, 9.72, L, 0.12, 0.24, 0.26, PALE); for (const u of [0.6, L - 1.75]) panel(u, 9.95, 1.15, 0.25, 0.03, PALE);
  for (const u of [0.04, mid - 1.62, mid + 1.3, L - 0.36]) { box(u, 9.85, 0.32, 0.5, 0.58, 0.6, PALE); box(u, 9.2, 0.32, 0.65, 0.32, 0.34, PALE); box(u + 0.1, 9.25, 0.12, 1.05, 0.6, 0.3, BLUE); }
  // Oriel with two dark sashes, white-capped posts and its own pediment.
  bay(f, 1.0, mid - 1.25, mid + 1.25, L - 1.0, 0.85, 5.3, 9.0, BLUE, NAVY, 0.16);
  for (const u of [mid - 1.1, mid + 0.06]) { light(f, u, 5.72, 1.04, 2.95, 0.86, NAVY, [0.42, 0.8], 0.06, 0.14); }
  for (const u of [mid - 1.27, mid - 0.06, mid + 1.13]) { box(u, 5.4, 0.13, 3.4, 0.95, 0.1, BLUE); box(u - 0.03, 8.55, 0.19, 0.26, 0.98, 0.12, PALE); box(u - 0.03, 5.36, 0.19, 0.3, 0.98, 0.12, PALE); }
  box(0.85, 9.0, L - 1.7, 0.16, 0.98, 1.0, PALE); gable(f, 0.85, 9.16, L - 1.7, 0.62, 0.98, PALE, 0x6f87a8);
  for (const u of [0.2, L - 0.78]) { arched(f, u, 5.7, 0.58, 2.75, 0.05, NAVY); box(u - 0.1, 8.5, 0.78, 0.2, 0.2, 0.22, PALE); for (const x of [u - 0.12, u + 0.56]) box(x, 8.05, 0.14, 0.45, 0.16, 0.18, PALE); }
  box(-0.02, 5.2, L + 0.04, 0.1, 1.02, 1.06, PALE);
  // Below: ribbed siding, tall dark glass set back behind slim white posts, and struts that carry the oriel.
  panel(0, 0, L, 4.9, 0.02, 0x2c3138); panel(0.05, 0.25, 1.45, 4.6, 0.04, 0x4d5868);
  for (let x = 0.15; x < 1.45; x += 0.18) panel(x, 0.25, 0.04, 4.6, 0.055, 0x3b4452);
  for (const [u, w] of [[1.72, 0.5], [3.5, 0.62], [4.2, 1.2]]) { pane(f, u, 0.75, w, 2.6, 0.04, 0.12); pane(f, u, 3.45, w, 1.35, 0.04, 0.1); }
  f.door(mid - 0.55, 0.12, 1.05, 2.35, 0.06, NAVY); pane(f, mid - 0.55, 2.6, 1.05, 2.2, 0.04, 0.1);
  box(1.6, -0.15, 0.68, 0.7, 0.14, 0.14, PALE); box(3.42, -0.15, L - 3.5, 0.7, 0.14, 0.14, PALE);
  for (const u of [mid - 1.25, mid + 0.6, mid + 1.2]) { box(u, 0.1, 0.13, 4.8, 0.24, 0.13, PALE); box(u - 0.04, 0.1, 0.21, 0.4, 0.28, 0.2, PALE); box(u - 0.04, 3.45, 0.21, 0.12, 0.28, 0.2, PALE); }
  for (const u of [mid - 1.25, mid + 1.2]) {
    const q = (x, k) => [p(x, 3.6 + k, 0.22), p(x, 4.75 + k * 0.3, 0.9), p(x, 4.9, 0.9), p(x, 4.0 + k, 0.22)], a = q(u, 0), b = q(u + 0.13, 0);
    face([...a].reverse(), PALE); face(b, PALE); face([a[0], b[0], b[1], a[1]], PALE); face([a[1], b[1], b[2], a[2]], PALE);
  }
}

// ---- Kingdom Coffee's upper floor: black brick, white segmental windows, white cornice with black brackets (2174). ----
export function coffeeTop(ctx, f) {
  const { L, box, panel } = f, t = ctx.top, black = 0x33343a;
  box(0, t - 0.34, L, 0.24, 0.3, 0.34, WHITE); box(0, t - 0.1, L, 0.1, 0.36, 0.42, black);
  if (!ctx.near) return;
  panel(0, t - 0.95, L, 0.6, 0.03, 0x222329);
  for (let x = 0.12; x < L - 0.1; x += 0.33) { box(x, t - 0.82, 0.14, 0.48, 0.24, 0.24, black); box(x + 0.19, t - 0.6, 0.1, 0.1, 0.06, 0.04, WHITE); }
  for (const u of [1.5, 3.4, 5.3]) { arched(f, u - 0.47, 5.12, 0.94, 2.35, 0.06, WHITE); light(f, u - 0.33, 5.2, 0.66, 1.65, 0.09, WHITE, [0.5], 0.06, 0.55); box(u - 0.58, 4.98, 1.16, 0.16, 0.16, 0.18, WHITE); }
}

// ---- The black and white fronts round the corner on Locust (2177). ----
function hood(f, u, y, w, c, dots) { f.box(u - 0.16, y + 0.32, w + 0.32, 0.14, 0.34, 0.36, c); f.box(u - 0.08, y + 0.18, w + 0.16, 0.14, 0.22, 0.24, c); for (const x of [u - 0.12, u + w]) { f.box(x, y - 0.12, 0.12, 0.32, 0.2, 0.22, c); if (dots) f.panel(x + 0.02, y + 0.03, 0.08, 0.08, 0.21, dots); } }
// Pressed-metal head shared by the two fronts: a hollow curved frieze between tall brackets under a black lip.
function cove(f, u, w, t, field, rib, n) {
  const { p, face, panel } = f, at = i => { const r = (i / 3) * Math.PI / 2; return [t - 1.1 + 0.62 * Math.sin(r), 0.06 + 0.36 * (1 - Math.cos(r))]; };
  for (let i = 0; i < 3; i++) { const [y, d] = at(i), [v, e] = at(i + 1); face([p(u, y, d), p(u + w, y, d), p(u + w, v, e), p(u, v, e)], field);
    for (let k = 1; k <= n; k++) { const x = u + (w * k) / (n + 1); face([p(x - 0.025, y, d + 0.012), p(x + 0.025, y, d + 0.012), p(x + 0.025, v, e + 0.012), p(x - 0.025, v, e + 0.012)], rib); } }
  panel(u, t - 1.5, w, 0.26, 0.06, WHITE);
}
function white(ctx, f) {
  const { L, box, panel } = f, t = ctx.top, dark = 0x3f4048, wall = 0xeceae6, pots = 0x83766a, mid = L / 2;
  panel(0, -0.4, L, t + 0.4, 0.012, wall); box(0, 4.15, L, 0.65, 0.34, 0.36, dark); box(0, t - 0.42, L, 0.42, 0.42, 0.46, dark); panel(0, t - 1.75, L, 1.4, 0.03, dark);
  const sash = [0.58, 2.36, 4.12], W = 0.68;
  tri(f, mid - 1.15, t - 0.5, 2.3, 1.25, 0.46, dark); tri(f, mid - 1.15, t - 0.5, 2.3, 1.25, 0.0, dark, true);
  for (const [a, b, c, d] of [[mid - 1.22, t - 0.5, mid, t + 0.82], [mid, t + 0.82, mid + 1.22, t - 0.5]]) f.face([f.p(a, b, 0.52), f.p(c, d, 0.52), f.p(c, d, 0), f.p(a, b, 0)], WHITE);
  if (!ctx.near) { for (const u of sash) panel(u, 5, W, 2.1, 0.03, 0x4b5b6e); panel(0.2, 0.6, 1.2, 1.45, 0.03, IRON); panel(2.17, 0, 0.92, 2.1, 0.03, IRON); panel(3.85, 0.6, 1.2, 1.45, 0.03, IRON); return; }
  // POSTAL 1890 on a white arch under the latticed gable (5873).
  for (const [u, w, n] of [[0.24, mid - 1.44, 2], [mid + 1.2, L - mid - 1.44, 2]]) cove(f, u, w, t, 0xcbbdae, dark, n);
  for (const x of [0, mid - 1.2, mid + 0.96, L - 0.24]) { box(x, t - 1.6, 0.24, 1.75, 0.46, 0.5, dark); for (const k of [0.05, 0.15]) panel(x + k, t - 1.5, 0.04, 0.95, 0.47, WHITE); }
  panel(mid - 0.94, t - 1.75, 1.88, 1.2, 0.05, dark); panel(mid - 0.88, t - 1.68, 1.76, 0.42, 0.06, WHITE); fan(f, mid, t - 1.26, 0.88, 0.62, 0.06, WHITE);
  paint(ctx, f.rect(mid - 0.86, t - 1.66, 1.72, 0.98, 0.075), 'POSTAL 1890', (c, w, h) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#25262c'; c.font = `bold ${h * 0.44}px Georgia, serif`; c.fillText('1890', w / 2, h * 0.7, w * 0.62);
    c.font = `bold ${h * 0.24}px Arial, sans-serif`; [...'POSTAL'].forEach((l, i) => { const a = -1.12 + i * 0.448; c.save(); c.translate(w / 2 + Math.sin(a) * w * 0.4, h * 0.86 - Math.cos(a) * h * 0.66); c.rotate(a * 0.8); c.fillText(l, 0, 0); c.restore(); });
  });
  for (let r = 0; r < 4; r++) for (let k = -3 + r; k <= 3 - r; k += 1) panel(mid + k * 0.17 - 0.06, t - 0.3 + r * 0.15, 0.12, 0.1, 0.475, 0xd9d6cf);
  for (const x of [0, 1.7, 3.62, L - 0.2]) box(x, 4.8, 0.2, t - 6.5, 0.1, 0.12, dark);
  for (const u of sash) { panel(u - 0.06, 4.95, W + 0.12, 2.4, 0.03, 0x24252b); light(f, u, 5.02, W, 1.6, 0.05, WHITE, [0.5], 0.05, 0.5); panel(u + 0.03, 6.76, W - 0.06, 0.22, 0.05, wall); fan(f, u + W / 2, 6.98, W / 2 - 0.03, 0.24, 0.05, wall); box(u - 0.14, 4.86, W + 0.28, 0.12, 0.14, 0.16, dark); hood(f, u - 0.02, 7.3, W + 0.04, dark); }
  for (const y of [4.3, 4.5]) box(0, y, L, 0.06, 0.38, 0.1, 0x55565e);
  for (const x of [0, 1.5, 3.62, L - 0.27]) { box(x, -0.2, 0.22, 4.4, 0.22, 0.24, dark); box(x - 0.03, 3.85, 0.28, 0.3, 0.28, 0.3, dark); box(x - 0.03, -0.2, 0.28, 0.55, 0.27, 0.29, dark); }
  for (const u of [0.24, 3.87]) light(f, u, 0.55, 1.2, 1.5, 0.03, WHITE, [], 0.05, 0.3);
  panel(2.12, -0.05, 1.02, 2.25, 0.03, dark); f.door(2.19, 0, 0.88, 2.1, 0.045, IRON);
  for (const u of [0.72, 2.52, 4.36]) box(u, 3.72, 0.17, 0.15, 0.24, 0.24, IRON);
  for (const [u, w] of [[0.22, 1.35], [3.87, 1.45]]) { box(u, -0.15, w, 0.55, 0.5, 0.42, pots, ctx.mat.WOOD); for (let x = u + 0.05; x < u + w - 0.15; x += 0.2) box(x, 0.4, 0.15, 0.13, 0.4, 0.2, [0x5f4a52, 0x59633f][Math.round(x * 5) % 2]); }
}
const UPTOWN = (c, w, h) => {
  c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = `italic 600 ${h * 0.62}px "Trebuchet MS", Arial, sans-serif`;
  const words = ["KRYSTAL'S", 'UPTOWN', 'SALON'], gap = h * 0.3, W = words.map(t => c.measureText?.(t)?.width || t.length * h * 0.42), sum = W[0] + W[1] + W[2] + gap * 2, k = Math.min(1, (w * 0.8) / sum); let x = w / 2 - (sum * k) / 2;
  for (const [i, t] of words.entries()) { const one = (c.measureText?.(t[0])?.width || h * 0.42) * k; c.fillStyle = '#d4483c'; c.fillText(t[0], x, h / 2, one); c.fillStyle = '#f2f1ec'; c.fillText(t.slice(1), x + one, h / 2, W[i] * k - one); x += (W[i] + gap) * k; }
  c.strokeStyle = '#e9e8e2'; c.lineWidth = h * 0.05; for (const X of [w * 0.05, w * 0.95]) { c.beginPath(); c.moveTo(X - h * 0.2, h * 0.2); c.lineTo(X + h * 0.2, h * 0.68); c.moveTo(X + h * 0.2, h * 0.2); c.lineTo(X - h * 0.2, h * 0.68); c.stroke(); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(X + s * h * 0.23, h * 0.78, h * 0.09, h * 0.12, 0, 0, Math.PI * 2); c.stroke(); } }
};
// Krystal's Uptown Salon (5873, 5920): grey with black iron, a dated tablet and its name on the round awning. The trolley mural fills the north wall.
function stripe(ctx, f, key, edge) {
  const { L, box, panel } = f, t = ctx.top, mid = L / 2, black = 0x202126, grey = 0x84858a, pink = 0xc98d8c, W = 0.66, sash = [0.12, 1.62, 3.42, 5.3];
  panel(0, -0.4, L, t + 0.4, 0.012, grey); box(0, t - 0.4, L, 0.4, 0.42, 0.46, black); panel(0, t - 1.75, L, 1.4, 0.03, black); box(0, 4.45, L, 0.3, 0.36, 0.38, 0xb8bbbd);
  const side = edge(2, 1); side.panel(0, -0.5, side.L, t + 0.3, 0.02, 0x6f9bd6);
  if (!ctx.near) { for (const u of sash) panel(u, 5, W, 2.1, 0.03, 0x4a5f9c); panel(1.15, 2.6, L - 1.45, 1.4, 0.9, 0x6b6c70); panel(1.3, 0.4, L - 1.8, 1.7, 0.03, 0xbdaea6); side.panel(0, -0.5, side.L, 3.4, 0.03, 0x7d7a5c); return; }
  paint(ctx, side.rect(0.12, 0, 15.8, 9.75, 0.035), 'Chillicothe depot', trolleyDepot, { mural: true });
  side.panel(0, -0.5, 0.12, t + 0.3, 0.035, black);
  // Cornice: white tablet with its two dates between red-striped coves on brackets.
  for (const [u, w] of [[0.24, 1.3], [mid + 1.22, L - mid - 1.46]]) { cove(f, u, w, t, 0x5a3b38, WHITE, 5); for (let x = u + 0.12; x < u + w - 0.2; x += 0.34) panel(x, t - 1.44, 0.2, 0.15, 0.07, black); }
  for (const x of [0, 1.54, mid + 0.98, L - 0.24]) { box(x, t - 1.65, 0.24, 1.8, 0.48, 0.52, black); for (const k of [0.04, 0.1, 0.16]) panel(x + k, t - 1.5, 0.03, 1.0, 0.49, WHITE); }
  panel(1.82, t - 1.6, mid - 0.88, 1.15, 0.08, WHITE); box(1.78, t - 1.72, mid - 0.8, 0.12, 0.16, 0.14, black);
  paint(ctx, f.rect(1.86, t - 1.52, mid - 0.96, 0.8, 0.095), '18 & 19', (c, w, h) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#22242b'; c.font = `bold ${h * 0.62}px Arial, sans-serif`; c.fillText('18', w * 0.13, h * 0.62, w * 0.22); c.fillText('19', w * 0.86, h * 0.62, w * 0.22);
    c.strokeStyle = '#5b5148'; c.lineWidth = h * 0.05; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(w * (0.5 + s * 0.2), h * 0.85); c.bezierCurveTo(w * (0.5 + s * 0.2), h * 0.3, w * (0.5 + s * 0.12), h * 0.75, w * (0.5 + s * 0.05), h * 0.4); c.stroke(); }
  });
  for (const x of [1.28, 2.62, 4.62]) box(x, 4.8, 0.16, t - 6.5, 0.08, 0.1, 0x505259);
  sash.forEach((u, i) => { panel(u - 0.05, 4.95, W + 0.1, 2.35, 0.03, black); light(f, u, 5.02, W, 1.6, 0.05, WHITE, [0.5], 0.05, 0.35); if (i) panel(u + 0.07, 5.9, W - 0.14, 0.68, 0.07, 0x3a57c4); arched(f, u + 0.02, 6.66, W - 0.04, 0.55, 0.05, WHITE); box(u - 0.1, 4.84, W + 0.2, 0.12, 0.13, 0.15, black); hood(f, u - 0.03, 7.3, W + 0.06, black, 0xc4473f); });
  box(0, 4.05, L, 0.4, 0.12, 0.14, black);
  for (const x of [0.02, 0.9]) { box(x, 4.35, 0.2, 0.7, 0.5, 0.52, black); panel(x + 0.04, 4.55, 0.12, 0.3, 0.51, WHITE); } panel(0.24, 4.3, 0.64, 0.12, 0.14, 0xb4534c);
  // Fluted piers with white scrolls and red rosettes, two slim columns, the pink-trimmed doors and the gridded windows.
  for (const [x, w] of [[0.88, 0.26], [L - 0.3, 0.3]]) { box(x, -0.15, w, 4.3, 0.2, 0.22, black); panel(x + 0.06, 3.0, w - 0.12, 0.85, 0.21, 0xd9d9d6); panel(x + 0.1, 3.08, w - 0.2, 0.7, 0.215, black); panel(x + 0.05, 0.02, w - 0.1, 0.28, 0.21, 0xc9cac8); panel(x + w / 2 - 0.06, 1.62, 0.12, 0.12, 0.215, 0xc4473f); }
  for (const x of [2.5, 4.72]) { box(x, -0.15, 0.13, 2.9, 0.16, 0.15, 0x505259); box(x - 0.02, -0.15, 0.17, 0.85, 0.18, 0.18, black); box(x - 0.02, 2.55, 0.17, 0.2, 0.19, 0.19, 0xb0443a); }
  const door = (u, w) => { panel(u, -0.05, w, 2.1, 0.04, 0x7c6f72); for (const [y, h] of [[0.2, 0.5], [0.85, 0.7], [1.7, 0.2]]) for (const x of [u + w * 0.12, u + w * 0.56]) { panel(x, y, w * 0.32, h, 0.05, pink); panel(x + 0.03, y + 0.03, w * 0.32 - 0.06, h - 0.06, 0.06, 0x7c6f72); } };
  door(0.18, 0.64);
  for (const u of [1.24, 5.36]) { const w = u > 3 ? 1.3 : 1.2; light(f, u, 0.45, w, 1.5, 0.04, WHITE, [], 0.05, 0.4); for (let i = 1; i < 5; i++) { panel(u + (w * i) / 5 - 0.01, 0.5, 0.02, 1.4, 0.075, 0xa8958b); panel(u + 0.05, 0.45 + i * 0.3, w - 0.1, 0.02, 0.075, 0xa8958b); } }
  panel(3.02, -0.05, 1.18, 2.3, 0.03, black); f.door(3.14, 0, 0.92, 2.1, 0.045, 0x64666c); for (const [y, h, c] of [[0.72, 1.24, 0xc4473f], [0.2, 0.36, pink]]) { panel(3.24, y, 0.72, h, 0.08, c); panel(3.28, y + 0.04, 0.64, h - 0.08, 0.09, c === pink ? 0x64666c : 0xbfc8c6); }
  barrel(f, 1.16, L - 1.46, 2.5, 4.12, 1.4, [black, 0xe9e9e6], 15);
  { // Below the stripes the cloth is black for the lettering.
    const a = 1.16 + (L - 1.46) / 15, w = (L - 1.46) * 13 / 15, y0 = 2.5, r = Math.PI / 2 * 0.62, y1 = y0 + 1.62 * Math.cos(r), d1 = 0.05 + 1.35 * Math.sin(r);
    f.face([f.p(a, y0, 1.415), f.p(a + w, y0, 1.415), f.p(a + w, y1, d1 + 0.045), f.p(a, y1, d1 + 0.045)], black);
    paint(ctx, [f.p(a, y0 + 0.02, 1.43), f.p(a + w, y0 + 0.02, 1.43), f.p(a + w, y1 - 0.02, d1 + 0.062), f.p(a, y1 - 0.02, d1 + 0.062)], "KRYSTAL'S UPTOWN SALON", UPTOWN);
  }
  // Cellar hatch between two low white rails.
  f.face([f.p(4.9, -0.12, 2.1), f.p(6.6, -0.12, 2.1), f.p(6.6, 0.42, 0.24), f.p(4.9, 0.42, 0.24)], 0x565a60); f.face([f.p(6.6, -0.12, 2.1), f.p(6.6, -0.12, 0.24), f.p(6.6, 0.42, 0.24)], black); f.face([f.p(4.9, -0.12, 0.24), f.p(4.9, -0.12, 2.1), f.p(4.9, 0.42, 0.24)], black); f.face([f.p(5.73, -0.1, 2.1), f.p(5.77, -0.1, 2.1), f.p(5.77, 0.43, 0.24), f.p(5.73, 0.43, 0.24)], black);
  for (const x of [4.6, 6.68]) { for (const d of [0.55, 1.95]) box(x, -0.2, 0.08, 0.95, d, 0.08, WHITE, undefined, true); for (const y of [0.3, 0.68]) box(x, y, 0.07, 0.07, 1.95, 1.45, WHITE, undefined, true); }
}

// ---- The big corner block (2175, 5820): brick over a sage ground floor, two timber oriels with boarded openings above. ----
const BALLET = board(500, 135, c => { c.fillStyle = '#f7f7f5'; c.fillRect(0, 0, 500, 135); c.strokeStyle = '#2b3230'; c.lineWidth = 6; c.strokeRect(3, 3, 494, 129); c.fillStyle = '#23262a'; c.font = 'bold 56px Arial'; c.fillText('BALLET   ARTS', 250, 48); c.fillStyle = '#5a5e62'; c.font = '38px Arial'; c.fillText('Center for Dance', 250, 100); });
function oriels(ctx, f, key, edge) {
  const { L, box, panel, p, face } = f, M = ctx.mat, t = ctx.top, side = edge(2, 1), brick = 0x8c4a3d, sage = 0x9da088, green = 0x6d8d76, cream = 0xd8ceb6, axes = [3.8, L - 3.8], mid = L / 2;
  panel(0, -0.65, L, t + 0.65, 0.012, brick, M.BRICK);
  panel(0, -0.65, L, 6.2, 0.03, sage, M.BLOCK); box(0, 5.5, L, 0.12, 0.12, 0.14, 0xb4b7a0);
  panel(0.55, 3.0, L - 1.1, 1.85, 0.045, green);
  if (!ctx.near) { for (const c of axes) { panel(c - 2.5, 9.65, 5, 3.6, 0.06, 0xe6e2d8); panel(c - 2.6, 6, 5.2, 3.3, 0.5, 0xb9b3a4); } panel(0.6, 0.35, L - 1.2, 2.3, 0.05, 0x363b3d); panel(1.35, 3.25, 4.95, 1.3, 0.1, 0xf0f0ee); panel(10.2, 3.25, 4.95, 1.3, 0.1, 0xe2e3e2); return; }
  box(0, t - 0.1, L, 0.12, 0.06, 0.34, 0xb9ad98);
  for (const c of axes) {
    // Oriel: flat front of three panes between slanted sides, dentilled cornice, moulded base.
    bay(f, c - 2.6, c - 1.35, c + 1.35, c + 2.6, 0.75, 6.12, 9.3, cream, 0xc9bfa8, 0.42);
    for (const [u, w] of [[-1.18, 0.62], [-0.5, 1.0], [0.56, 0.62]]) light(f, c + u, 6.38, w, 2.4, 0.76, 0xbfb49b, [0.72], 0.06, 0.45);
    box(c - 1.45, 5.95, 2.9, 0.2, 0.85, 0.85, cream); box(c - 1.5, 9.0, 3.0, 0.3, 0.95, 0.95, cream); for (let x = c - 1.42; x < c + 1.4; x += 0.2) box(x, 8.86, 0.09, 0.14, 0.9, 0.1, cream);
    for (const s of [-1, 1]) { const a = [c + s * 2.75, 0.04], b = [c + s * 1.5, 0.95], q = [p(a[0], 9.0, a[1]), p(b[0], 9.0, b[1]), p(b[0], 9.3, b[1]), p(a[0], 9.3, a[1])]; face(s < 0 ? q : q.reverse(), cream); const u = [p(a[0], 9.3, a[1]), p(b[0], 9.3, b[1]), p(b[0], 9.3, 0.04)]; face(s < 0 ? u : u.reverse(), cream); }
    // Boarded opening of the top floor in its timber frame, a ledge on the parapet.
    panel(c - 2.6, 9.4, 5.2, 4.0, 0.04, cream); panel(c - 2.3, 9.75, 4.6, 3.35, 0.055, WHITE); for (const u of [-0.78, 0.76]) panel(c + u, 9.75, 0.02, 3.35, 0.06, 0xd9d6cc);
    for (const u of [c - 2.6, c + 2.36]) box(u, 9.6, 0.24, 3.5, 0.14, 0.14, cream);
    box(c - 2.7, 9.5, 5.4, 0.16, 0.2, 0.2, cream); box(c - 2.85, 13.1, 5.7, 0.26, 0.3, 0.32, cream); for (const u of [c - 2.75, c + 2.5]) box(u, 12.65, 0.25, 0.45, 0.3, 0.3, cream);
    box(c - 2.75, 13.85, 5.5, 0.14, 0.12, 0.14, cream); box(c - 2.9, 14.15, 5.8, 0.18, 0.26, 0.28, cream);
  }
  // Narrow middle bay: sash and boarded light with iron wreaths over them.
  panel(mid - 0.68, 6.02, 1.36, 2.2, 0.04, cream); light(f, mid - 0.45, 6.15, 0.9, 1.85, 0.05, 0xc9bfa8, [0.5], 0.07, 0.4); box(mid - 0.85, 8.2, 1.7, 0.22, 0.22, 0.24, cream); box(mid - 0.75, 5.95, 1.5, 0.14, 0.16, 0.18, cream);
  panel(mid - 0.78, 9.55, 1.56, 3.1, 0.04, cream); panel(mid - 0.5, 9.8, 1.0, 2.6, 0.055, WHITE); box(mid - 0.92, 12.62, 1.84, 0.26, 0.26, 0.28, cream); box(mid - 0.85, 9.45, 1.7, 0.14, 0.16, 0.18, cream);
  for (const y of [8.95, 13.45]) for (let i = 0; i < 12; i++) { const g = (r, k) => p(mid + r * Math.cos((k * Math.PI) / 6), y + r * Math.sin((k * Math.PI) / 6), 0.08); face([g(0.33, i), g(0.52, i), g(0.52, i + 1), g(0.33, i + 1)], i % 2 ? 0x5f6d6d : 0x72807e); }
  // Shops: battens on the transom, two sign boards, a striped fringe and glass between sage piers.
  for (let x = 0.75; x < L - 0.6; x += 0.45) panel(x, 3.0, 0.03, 1.85, 0.055, 0x5d7b66);
  box(1.35, 3.25, 4.95, 1.3, 0.16, 0.12, 0xf3f3f1); box(10.15, 3.25, 4.95, 1.3, 0.16, 0.12, 0xf3f3f1); paint(ctx, f.rect(10.15, 3.25, 4.95, 1.3, 0.175), 'BALLET ARTS', BALLET);
  box(0.5, 2.92, L - 1, 0.08, 0.62, 0.62, 0xe6e6e2, undefined, true); for (let i = 0; i < 40; i++) panel(0.5 + (i * (L - 1)) / 40, 2.68, (L - 1) / 40, 0.25, 0.62, i % 2 ? IRON : 0xe6e6e2);
  panel(0.55, -0.2, L - 1.1, 2.9, 0.04, 0x3a3f40);
  const alu = 0xb7bbb6;
  for (const [u, w] of [[0.6, 1.3], [5.35, 1.55], [10.1, 1.25], [15.1, 1.25]]) light(f, u, 0.35, w, 2.3, 0.05, alu, [], 0.05, 0.14);
  light(f, 7.55, 0.4, 1.8, 2.25, 0.05, 0x44606c, [], 0.07, 0.12);
  for (const [u, w] of [[2.0, 0.85], [4.4, 0.85], [11.45, 0.95], [12.45, 1.1]]) light(f, u, 0.05, w, 2.6, 0.05, alu, [0.32], 0.05, 0.12);
  for (const u of [2.9, 13.65]) { for (const x of [u, u + 0.72]) f.door(x, 0, 0.7, 2.12, 0.055, alu); pane(f, u, 2.2, 1.42, 0.45, 0.05, 0.12); }
  for (const [u, w] of [[0, 0.55], [7.0, 0.5], [9.4, 0.65], [16.4, L - 16.4]]) { box(u, -0.5, w, 3.45, 0.14, 0.16, sage, M.BLOCK); box(u - 0.02, -0.5, w + 0.04, 0.75, 0.18, 0.2, 0xb2b49e); }
  // Webster Street side: dark timber sashes on three floors and the same sage corner with one pane.
  const S = side.L; side.panel(0, -0.65, S, t + 0.65, 0.012, brick, M.BRICK);
  for (let j = 0; j < 8; j++) for (const [y, h] of [[1.95, 1.7], [6.3, 2.35], [10.2, 2.35]]) {
    if (y < 2 && j > 5) continue; const u = 1.2 + j * 3.72;
    light(side, u, y, 1.35, h, 0.05, 0x75685a, [0.5], 0.08, 0.34); side.panel(u + 0.65, y + 0.06, 0.05, h - 0.12, 0.085, 0x75685a); if (y > 2) side.box(u - 0.14, y + h, 1.63, 0.2, 0.14, 0.16, 0x6b6058); side.box(u - 0.1, y - 0.14, 1.55, 0.14, 0.12, 0.14, 0x7d6f62);
  }
  side.panel(S - 4.85, -0.65, 4.85, 6.2, 0.03, sage, M.BLOCK); side.box(S - 4.85, 5.5, 4.85, 0.12, 0.12, 0.14, 0xb4b7a0); side.panel(S - 4.4, 3.0, 3.8, 1.85, 0.045, green); side.panel(S - 3.0, 3.6, 0.95, 0.7, 0.06, 0x4d4b48);
  light(side, S - 4.1, 0.4, 3.2, 2.3, 0.05, alu, [], 0.06, 0.18); side.panel(S - 2.5, 0.45, 0.06, 2.2, 0.085, alu);
}

// ---- Three-storey brick block with the green and white barrel awning (5820). ----
function sealed(ctx, f) {
  const { L, box, panel } = f, M = ctx.mat, t = ctx.top, brick = 0xa24d3a, sash = [0.68, 3.36, 5.94];
  panel(0, -0.45, L, t + 0.45, 0.012, brick, M.BRICK); panel(0, 4.1, L, 0.85, 0.03, WHITE); panel(0, -0.3, L, 2.9, 0.02, 0x35302e);
  if (!ctx.near) { for (const y of [5.3, 9.05]) for (const u of sash) panel(u, y, 1.14, 2.1, 0.03, 0x7a4a50); panel(0, 2.4, L, 1.75, 0.9, 0x8fa595); return; }
  box(0, t - 0.1, L, 0.12, 0.05, 0.3, 0xb5a893); panel(0, t - 0.75, L, 0.08, 0.03, 0x8a4031, M.BRICK);
  for (const y of [5.3, 9.05]) for (const u of sash) {
    light(f, u, y, 1.14, 2.1, 0.04, WHITE, [0.5], 0.07, 0.12); drapes(f, u + 0.08, y + 0.08, 0.98, 1.94, 0.062, 0x8f3b44); for (const x of [u + 0.08, u + 0.92]) panel(x, y + 0.08, 0.14, 1.0, 0.061, 0x8f3b44);
    box(u - 0.16, y - 0.2, 1.46, 0.18, 0.14, 0.16, WHITE);
    if (y < 6) { box(u - 0.2, y + 2.1, 1.54, 0.2, 0.12, 0.14, WHITE); box(u - 0.26, y + 2.26, 1.66, 0.08, 0.17, 0.19, WHITE); box(u + 0.45, y + 2.08, 0.24, 0.3, 0.2, 0.1, WHITE); }
    else { f.arch(u - 0.12, y + 1.75, 1.38, 0.72, 0.05, WHITE, WHITE); panel(u + 0.03, y + 1.7, 1.08, 0.36, 0.065, 0x8f3b44); }
  }
  // Shop: brick pier, show windows on a white plinth, door set back a little, white pier at the south end.
  panel(0, -0.45, 0.66, 2.95, 0.05, 0x7c392e, M.BRICK); box(0.66, -0.4, 3.35, 0.76, 0.2, 0.2, WHITE); box(5.35, -0.4, 2.1, 0.76, 0.2, 0.2, WHITE); box(7.42, -0.4, L - 7.42, 2.95, 0.22, 0.24, WHITE);
  for (const [u, w] of [[0.7, 2.1], [2.85, 1.15], [5.35, 1.3], [6.68, 0.76]]) light(f, u, 0.36, w, 2.2, 0.06, WHITE, [], 0.045, 0.15);
  panel(4.05, -0.05, 1.28, 2.6, 0.05, WHITE); f.door(4.32, 0, 0.92, 2.08, 0.06, WHITE); pane(f, 4.1, 0.1, 0.18, 1.95, 0.06, 0.12); pane(f, 4.1, 2.15, 1.18, 0.35, 0.06, 0.12);
  for (const u of [1.0, 5.55]) f.label(u, 1.55, 1.4, 0.5, 0.1, 'TRIPLE J', '#e4e6e2');
  barrel(f, 0, L, 2.5, 4.2, 1.35, [0x4f6b5c, 0xe4e7e1], 61);
}

// ---- First National Bank's stone front on the corner (2174, 5606): fluted piers, three bays, insurance office in the south one. ----
const FAMILY = board(420, 200, c => { c.fillStyle = '#f5efee'; c.strokeStyle = '#f5efee'; c.lineWidth = 7; c.beginPath(); c.moveTo(30, 66); c.lineTo(210, 28); c.lineTo(390, 66); c.stroke(); c.font = 'bold 44px Arial'; c.fillText('AMERICAN FAMILY', 210, 92, 370); c.fillRect(25, 118, 370, 30); c.fillStyle = '#8c2f3c'; c.font = 'bold 27px Arial'; c.fillText('I N S U R A N C E', 210, 134, 350); c.fillStyle = '#f5efee'; c.font = 'italic 24px Arial'; c.fillText('All your protection under one roof', 210, 176, 380); });
function portico(ctx, f) {
  const { L, box, panel, label, p, face } = f, M = ctx.mat, t = ctx.top, tan = 0xcebea1, shade = 0xb9a98a, wine = 0x8c2f3c, grey = 0x9fa3a3, axes = [1.8, 4.55, 7.28];
  panel(0, -0.46, L, t + 0.46, 0.015, STONE, M.STONE);
  box(0, 9.25, L, 0.3, 0.45, 0.5, tan); box(-0.03, 9.55, L + 0.06, 0.14, 0.62, 0.68, shade); box(0, 8.32, L, 0.14, 0.3, 0.32, tan);
  if (!ctx.near) { for (const x of axes) { panel(x - 0.45, 5.6, 0.9, 2.1, 0.03, 0x9aa7b0); panel(x - 0.8, 0.2, 1.6, 3.7, 0.03, 0x5a5f61); } panel(6.25, 2.6, 2.15, 1.5, 0.7, wine); return; }
  box(0, t - 0.1, L, 0.12, 0.1, 0.24, tan); for (let x = 0.1; x < L; x += 0.32) box(x, 9.08, 0.16, 0.17, 0.4, 0.4, tan);
  label(0.5, 8.58, L - 1, 0.42, 0.03, 'FIRST   NATIONAL   BANK', '#9c8d70');
  for (const x of [0.38, 3.08, 5.95, L - 0.4]) {
    box(x - 0.31, 0.45, 0.62, 7.1, 0.34, 0.36, 0xdccdb0, M.STONE); for (let j = 0; j < 6; j++) panel(x - 0.255 + j * 0.095, 0.7, 0.035, 6.7, 0.345, shade);
    box(x - 0.42, -0.4, 0.84, 0.6, 0.48, 0.5, tan, M.STONE); box(x - 0.37, 0.2, 0.74, 0.26, 0.42, 0.44, tan);
    // Capital: two rows of leaves between scrolls under a thin slab.
    box(x - 0.33, 7.55, 0.66, 0.1, 0.38, 0.4, tan); for (let j = -1; j < 2; j++) { box(x - 0.09 + j * 0.21, 7.65, 0.17, 0.26, 0.42, 0.2, 0xe6dcc4); box(x - 0.08 + j * 0.24, 7.9, 0.15, 0.24, 0.48, 0.2, STONE); } for (const u of [x - 0.42, x + 0.24]) box(u, 8.05, 0.18, 0.18, 0.52, 0.24, 0xe6dcc4); box(x - 0.42, 8.22, 0.84, 0.1, 0.52, 0.54, tan);
  }
  for (const x of axes) {
    light(f, x - 0.45, 5.6, 0.9, 2.15, 0.05, WHITE, [0.5], 0.06, 0.55); box(x - 0.72, 8.0, 1.44, 0.18, 0.3, 0.32, tan); for (const u of [x - 0.68, x + 0.54]) box(u, 7.68, 0.14, 0.34, 0.22, 0.24, tan);
    box(x - 0.98, 5.36, 1.96, 0.2, 0.16, 0.18, tan); box(x - 0.98, 4.6, 1.96, 0.16, 0.22, 0.24, shade);
  }
  // Three different openings at street level.
  panel(0.92, -0.2, 1.75, 4.15, 0.03, grey); pane(f, 1.0, 3.3, 1.58, 0.56, 0.045, 0.3); pane(f, 1.0, 2.35, 0.95, 0.85, 0.045, 0.28); panel(1.0, 0.5, 0.95, 1.78, 0.045, 0xb9bcb9); pane(f, 2.08, 0.4, 0.5, 2.75, 0.045, 0.14); panel(2.0, -0.1, 0.07, 3.35, 0.06, 0xc3c6c4);
  panel(3.7, 0.3, 1.68, 3.65, 0.03, 0xb6b3aa); panel(3.76, 2.72, 1.56, 1.18, 0.045, 0x85898a); panel(3.76, 0.55, 1.56, 2.1, 0.045, 0xd9d6cc); for (let x = 3.82; x < 5.3; x += 0.11) panel(x, 0.55, 0.03, 2.1, 0.055, 0x8f8f88); rail(f, 3.65, 1.75, 0.35, 0.42, 0.3, 0.12);
  panel(6.3, -0.1, 1.95, 3.0, 0.03, 0x4a4643); f.door(6.42, 0, 0.86, 2.35, 0.05, alu2); f.door(7.3, 0, 0.8, 2.35, 0.05, alu2);
  // Wine-red awning with straight slope and closed cheeks.
  const q = [p(6.25, 2.62, 1.0), p(8.42, 2.62, 1.0), p(8.42, 4.1, 0.12), p(6.25, 4.1, 0.12)]; face(q, wine); face([...q].reverse(), wine); f.panel(6.25, 2.42, 2.17, 0.2, 1.0, 0x7a2834);
  face([p(6.25, 2.62, 0.05), p(6.25, 2.62, 1.0), p(6.25, 4.1, 0.12)], wine); face([p(8.42, 4.1, 0.12), p(8.42, 2.62, 1.0), p(8.42, 2.62, 0.05)], wine);
  const s = (u, k) => p(u, 2.62 + 1.48 * k, 1.015 - 0.88 * k); paint(ctx, [s(6.4, 0.1), s(8.27, 0.1), s(8.27, 0.92), s(6.4, 0.92)], 'AMERICAN FAMILY INSURANCE', FAMILY);
  box(5.85, -0.3, 0.5, 0.55, 0.85, 0.45, 0xa89a88, undefined, true); for (let j = 0; j < 4; j++) box(5.86 + j * 0.12, 0.25, 0.13, 0.2, 0.8 - (j % 2) * 0.15, 0.2, j % 2 ? 0xe4e2dc : 0x5c7442, undefined, true);
}
const alu2 = 0xb4b7b6;

const FRONTS = { websterWest: pair, websterEast: pair, ivory, national: bank, white, stripe, oriels, sealed, portico };
/** Draws the photographed front of `key` if it stands here. */
export function buildWebsterFront(ctx, f, key, edge) {
  const front = FRONTS[key];
  if (front) front(ctx, f, key, edge);
  return Boolean(front);
}
