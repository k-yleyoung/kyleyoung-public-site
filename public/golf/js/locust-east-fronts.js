// Locust Street, the east side of the square, as it stood in June 2026: the old brick shop at the north end (photo 2180), the pink steel
// shops and The Grove (5392; which plot is which from 2174, 2180 and 5606, whose bank ends at Webster Street), the white
// arcade front, The Charmed Nook and Hometown Healthy Living (5616), Security Finance, Beemer's and the pharmacy (5617). The tops of the walls are from 2175 and 2170.
// u runs to the viewer's right along the wall, y up from the walk, d out from the wall, all in metres.
const WHITE = 0xf1f1ee, CREAM = 0xe4dfd0, IVORY = 0xdcd5c4, DARK = 0x2a2b2e, SKY = 0x86b2cd, SAGE = 0xa2a495, ALU = 0xb9babb;

const pane = (f, u, y, w, h, d, tint = 0.16) => f.face(f.rect(u, y, w, h, d), [0.1, 0.1, tint], f.glass);
/** Framed light with bars at the given heights (fractions). */
function light(f, u, y, w, h, d, c, bars = [0.5], edge = 0.07, tint = 0.3) {
  f.panel(u, y, w, h, d, c);
  pane(f, u + edge, y + edge, w - 2 * edge, h - 2 * edge, d + 0.015, tint);
  for (const b of bars) f.panel(u + edge, y + h * b - 0.025, w - 2 * edge, 0.05, d + 0.03, c);
}
/** The same under a round head: white corners close the square pane. */
function arched(f, u, y, w, h, d, c) {
  light(f, u, y, w, h, d, c, [0.45]);
  const r = w / 2 - 0.05, x = u + w / 2, top = y + h - 0.05, at = i => [x - r * Math.cos((i * Math.PI) / 8), top - r + r * Math.sin((i * Math.PI) / 8)];
  for (let i = 0; i < 8; i++) {
    const [a, b] = at(i), [e, g] = at(i + 1);
    f.face([f.p(a, b, d + 0.035), f.p(e, g, d + 0.035), f.p(e, top + 0.05, d + 0.035), f.p(a, top + 0.05, d + 0.035)], c);
  }
}
/** Rounded awning: a quarter ellipse from the wall down to a valance. */
function dome(f, u, w, y0, y1, depth, c, valance = 0.16, edge = c, n = 5) {
  const at = i => { const a = ((n - i) / n) * Math.PI / 2; return [y0 + (y1 - y0) * Math.cos(a), 0.05 + (depth - 0.05) * Math.sin(a)]; };
  for (let i = 0; i < n; i++) {
    const [y, d] = at(i), [t, e] = at(i + 1), v = [f.p(u, y, d), f.p(u + w, y, d), f.p(u + w, t, e), f.p(u, t, e)];
    f.face(v, c);
    f.face([...v].reverse(), c);
    for (const [x, turn] of [[u, false], [u + w, true]]) {
      const cheek = [f.p(x, y0, 0.05), f.p(x, y, d), f.p(x, t, e)];
      f.face(turn ? cheek.reverse() : cheek, edge);
    }
  }
  f.box(u, y0 - valance, w, valance, depth, 0.03, edge, undefined, true);
}
/** Parapet that rises above the roof line, with a pale coping along its edge. */
function crest(f, points, base, c, m, coping, near) {
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, y] = points[i], [b, t] = points[i + 1];
    if (b - a > 0.03) {
      const wall = d => [f.p(a, base, d), f.p(b, base, d), f.p(b, t, d), f.p(a, y, d)];
      f.face(wall(0.02), c, m, b - a, (y + t) / 2 - base);
      f.face(wall(-0.3).reverse(), c, m, b - a, (y + t) / 2 - base);
    }
    f.face([f.p(a, y, 0.07), f.p(b, t, 0.07), f.p(b, t, -0.33), f.p(a, y, -0.33)], coping);
    if (near) f.face([f.p(a, y - 0.13, 0.07), f.p(b, t - 0.13, 0.07), f.p(b, t, 0.07), f.p(a, y, 0.07)], coping);
  }
}
const paint = (ctx, corners, text, drawLettering, extra) => ctx.signs.push({ corners, text, painted: true, drawLettering, ...extra });
/** Lettering helper: a board `W` by `H` units, whatever its size on the sheet. */
const board = (W, H, draw) => (c, w, h) => { c.scale(w / W, h / H); c.textAlign = 'center'; c.textBaseline = 'middle'; draw(c); };

/** The same drawing on a front of another width: everything along the wall is scaled, heights and depths stay. */
function fitted(f, drawn) {
  const k = f.L / drawn, out = { ...f, L: drawn, p: (u, y, d) => f.p(u * k, y, d) };
  for (const name of ['rect', 'panel', 'box', 'door', 'window', 'label']) out[name] = (u, y, w, ...rest) => f[name](u * k, y, w * k, ...rest);
  return out;
}

// ---- The north end: an old painted-brick shop with a pressed-metal cornice, a cream signboard and a shake awning (2180) ----
const EVANS = board(590, 125, c => {
  c.fillStyle = '#d3dbc8'; c.fillRect(0, 0, 590, 125); c.strokeStyle = '#a5433a'; c.lineWidth = 7; c.strokeRect(4, 4, 582, 117);
  // Older white lettering shows through behind the red line.
  c.fillStyle = '#e9ebe0'; for (const [x, w] of [[70, 120], [205, 150], [372, 60], [446, 86]]) c.fillRect(x, 74, w, 34);
  c.fillStyle = '#b5493c'; c.fillRect(18, 12, 44, 18);
  c.font = 'bold 56px Arial, sans-serif'; c.lineWidth = 7; c.strokeStyle = '#8d9a8b'; c.strokeText('EVANS', 295, 40, 300); c.fillStyle = '#f5f5ef'; c.fillText('EVANS', 295, 40, 300);
  c.fillStyle = '#c4553f'; c.font = 'bold 31px Arial, sans-serif'; c.fillText('CHILLICOTHE HEATING & AIR', 295, 92, 540);
});
function northEnd(ctx, f) {
  const { L, box, panel, p, face } = f, brick = ctx.mat.BRICK, metal = 0xb3a78f, trim = 0xa89a7c, rust = 0x7d6650, wood = 0x7c705f, dark = 0x2c2926;
  // Worn paint in pale bands along the open side wall, and the red brick end pier.
  const patch = (a, b, y0, y1, c) => face([p(-0.02, y0, -b), p(-0.02, y0, -a), p(-0.02, y1, -a), p(-0.02, y1, -b)], c, brick, b - a, y1 - y0);
  patch(0, 0.75, -0.2, 6.3, 0xa8937c); patch(0.75, 13.5, 3.35, 4.2, 0xad987f); patch(0.75, 6.2, 0.9, 2.3, 0xa38a74); patch(7.6, 12, 0.2, 1.5, 0xa38a74); patch(2.4, 9, 5.5, 5.95, 0x9b7a68);
  box(0, -0.35, 0.3, 6.75, 0.06, 0.3, 0x86473a, brick);
  // Weathered pressed metal over the shop between two cornices on brackets (5871, 5872).
  panel(0.3, 4.9, L - 0.3, 1.2, 0.05, metal);
  box(0.1, 6.1, L - 0.1, 0.34, 0.5, 0.56, trim, undefined, true); box(0.18, 5.98, L - 0.26, 0.12, 0.36, 0.36, rust, undefined, true);
  box(0.26, 4.82, L - 0.3, 0.26, 0.3, 0.28, trim, undefined, true); box(0.3, 4.72, L - 0.36, 0.1, 0.2, 0.2, rust, undefined, true);
  for (const u of [0.12, L - 0.4]) { box(u, 5.3, 0.26, 0.8, 0.4, 0.38, rust, undefined, true); box(u, 4.5, 0.24, 0.4, 0.26, 0.24, rust, undefined, true); }
  for (let u = 0.3; u < L - 0.1; u += 0.32) panel(u, 6.02, 0.07, 0.06, 0.38, trim);
  panel(0.3, 4.4, L - 0.3, 0.4, 0.055, dark);
  box(0.3, 3.2, L - 0.4, 1.25, 0.1, 0.08, 0xa5433a);
  paint(ctx, f.rect(0.3, 3.2, L - 0.4, 1.25, 0.115), 'EVANS HEATING & AIR', EVANS);
  // The awning: four courses of grey shakes, open at the ends.
  for (let i = 0; i < 4; i++) {
    const at = k => [3.18 - 0.2 * k, 0.08 + 0.3 * k], [y, d] = at(i), [t, e] = at(i + 1), v = [p(0.3, t - 0.03, e), p(L + 0.1, t - 0.03, e), p(L + 0.1, y, d), p(0.3, y, d)];
    face(v, [0xa8997f, 0x9a8b72, 0xb0a188, 0xa09077][i], ctx.mat.WOOD); face([...v].reverse().map(([x, y, z]) => [x, y - 0.03, z]), 0x4f463d);
    for (let u = 0.34 + (i % 2) * 0.2; u < L; u += 0.42) face([p(u, t - 0.02, e + 0.004), p(u + 0.03, t - 0.02, e + 0.004), p(u + 0.03, y + 0.01, d), p(u, y + 0.01, d)], 0x5f564c);
  }
  box(0.3, 2.28, L - 0.2, 0.1, 1.29, 0.06, 0x6b5f52, undefined, true);
  // Four clear panes in weathered wood over a plain bulkhead, and the dark set-back door at the right.
  panel(0.3, -0.35, L - 0.3, 3.5, 0.02, wood);
  panel(0.3, -0.1, 4.67, 0.5, 0.035, 0x6b6355);
  for (const [a, b] of [[0.3, 1.41], [1.41, 2.58], [2.58, 3.77], [3.77, 4.97]]) { pane(f, a + 0.03, 0.46, b - a - 0.06, 2.4, 0.04, 0.12); box(b - 0.03, 0.4, 0.06, 2.5, 0.09, 0.08, wood); }
  box(0.3, 0.38, 4.67, 0.08, 0.1, 0.09, wood);
  panel(5.05, -0.1, L - 5.05, 3.05, 0.035, dark); f.door(5.37, 0, 0.78, 2.15, 0.05, 0x3b352f); pane(f, 5.37, 2.28, 0.78, 0.5, 0.05, 0.12);
}

// ---- The Grove, orange brick with a white fascia (5392) ----
const SOAPS = board(767, 36, c => {
  c.fillStyle = '#f5f4f0'; c.fillRect(0, 0, 767, 36); c.fillStyle = '#6d5f9e'; c.font = 'bold 29px "Rockwell","Georgia",serif';
  for (const [x, t] of [[130, 'SOAPS'], [248, 'TEAS'], [385, 'HERBS'], [522, 'OILS'], [685, 'ORGANIC']]) c.fillText(t, x, 19);
});
const OVAL = board(100, 150, c => {
  const g = c.createLinearGradient(0, 0, 100, 120);
  if (g?.addColorStop) for (const [k, v] of [[0, '#7b5fb0'], [0.3, '#b56fb5'], [0.5, '#e2c36a'], [0.7, '#7fb87d'], [1, '#5f8fd0']]) g.addColorStop(k, v);
  c.fillStyle = g?.addColorStop ? g : '#a77fc0'; c.beginPath(); c.ellipse(50, 58, 46, 57, 0, 0, 2 * Math.PI); c.fill();
  c.fillStyle = '#4a2f7c'; c.font = 'italic bold 25px Georgia'; c.fillText('the', 50, 46); c.fillText('Grove', 50, 72);
  c.fillStyle = '#5b3d8f'; c.fillRect(0, 121, 100, 27); c.fillStyle = '#f4eefb'; c.font = 'bold 9px Arial'; c.fillText('Handcrafts and', 50, 129); c.fillText('Unique Finds', 50, 140);
});
function grove(ctx, front) {
  const f = fitted(front, 7.67), { L, box, panel } = f, brick = ctx.mat.BRICK, frame = 0xeceff0, stone = 0xd9d0bd;
  box(0, ctx.top - 0.1, L, 0.13, 0.08, 0.2, stone);
  // Upper floor: two steel windows with barred side lights between narrow slots of glass block, a brick course over them.
  panel(0, 6.95, L, 0.24, 0.02, 0xa5683f, brick);
  box(0, 4.98, L, 0.24, 0.06, 0.1, stone);
  for (const u of [0.56, 6.58]) {
    panel(u, 5.25, 0.38, 1.6, 0.02, 0x46536f);
    for (let i = 0; i < 8; i++) panel(u, 5.25 + i * 0.2, 0.38, 0.03, 0.03, 0xa39a6d);
    panel(u + 0.175, 5.25, 0.03, 1.6, 0.03, 0xa39a6d);
  }
  for (const u of [1.57, 3.81]) {
    panel(u, 5.24, 2.03, 1.62, 0.03, frame);
    pane(f, u + 0.5, 5.3, 1.03, 1.5, 0.05, 0.62);
    for (const x of [u + 0.05, u + 1.6]) {
      pane(f, x, 5.3, 0.38, 1.5, 0.05, 0.5);
      for (let i = 1; i < 5; i++) panel(x, 5.27 + i * 0.3, 0.38, 0.045, 0.065, frame);
    }
  }
  // Shop front in cream paint: a plain service door, a blank pane, two show windows, the glass door and an angled pane.
  panel(0, -0.2, L, 3.25, 0.02, CREAM);
  panel(0.12, 0.02, 1.0, 2.85, 0.04, 0xf3f1ea);
  panel(0.24, 0.08, 0.74, 2.0, 0.055, 0xfbfaf6);
  for (const y of [0.25, 0.85, 1.4]) for (const x of [0.32, 0.64]) panel(x, y, 0.26, 0.44, 0.065, 0xe6e3da);
  panel(0.33, 2.28, 0.55, 0.52, 0.055, 0x8c8a80);
  box(1.18, -0.2, 0.4, 3.25, 0.12, 0.12, CREAM);
  panel(1.6, 0.18, 3.14, 2.72, 0.05, 0xf4f3ee);
  panel(1.67, 0.27, 0.95, 2.55, 0.065, 0xcfcfca);
  for (const u of [2.68, 3.71]) { pane(f, u, 0.27, 0.97, 1.82, 0.065, 0.12); pane(f, u, 2.18, 0.97, 0.66, 0.065, 0.1); }
  panel(1.6, 2.09, 3.14, 0.08, 0.075, 0xf4f3ee);
  paint(ctx, f.rect(2.74, 0.34, 0.85, 1.7, 0.08), 'Tie dye', board(85, 170, c => {
    for (const [r, v] of [[120, '#cfd9a8'], [84, '#c9869b'], [70, '#d9dfae'], [52, '#79a7a5'], [36, '#e0d7a0'], [22, '#b8677f'], [10, '#7fb0a0']]) { c.fillStyle = v; c.beginPath(); c.ellipse(42, 95, r, r, 0, 0, 2 * Math.PI); c.fill(); }
  }));
  f.label(2.72, 2.24, 0.9, 0.36, 0.085, 'OPEN', '#7be07a');
  panel(4.78, 0.02, 1.0, 2.88, 0.05, 0xf4f3ee);
  f.door(4.84, 0.04, 0.88, 2.08, 0.06, 0xe9e8e2);
  pane(f, 4.9, 2.2, 0.76, 0.62, 0.07, 0.1);
  panel(5.83, 0.18, 1.22, 2.72, 0.05, 0xf4f3ee);
  pane(f, 5.9, 0.27, 1.08, 1.82, 0.065, 0.12);
  pane(f, 5.9, 2.18, 1.08, 0.66, 0.065, 0.1);
  box(7.1, -0.2, 0.57, 3.25, 0.12, 0.12, CREAM);
  box(0, 3.05, L, 0.36, 0.42, 0.42, WHITE, undefined, true);
  paint(ctx, f.rect(0, 3.06, L, 0.34, 0.435), 'SOAPS TEAS HERBS OILS ORGANIC', SOAPS);
  for (let u = 0.2; u < L; u += 0.42) panel(u, 2.96, 0.05, 0.07, 0.43, 0xfff1c9);
  // Bracket and oval sign, read from both directions.
  box(4.06, 5.0, 0.05, 0.05, 1.55, 1.55, DARK, undefined, true);
  const [near, far] = [0.42, 1.42].map(d => f.p(4.085, 0, d));
  for (const [a, b] of [[near, far], [far, near]])
    paint(ctx, [[a[0], a[1] + 3.52, a[2]], [b[0], b[1] + 3.52, b[2]], [b[0], b[1] + 4.98, b[2]], [a[0], a[1] + 4.98, a[2]]], 'the Grove', OVAL);
  // Prayer flags on both ends of the front and the flower stand by the door.
  for (const [u, c] of [[1.35, 0x9b4f98], [7.4, 0x7a4a94]]) { box(u, 1.55, 0.05, 1.3, 0.5, 0.05, 0xc98b3f, undefined, true); box(u - 0.02, 1.7, 0.09, 0.55, 0.52, 0.09, c, undefined, true); }
  for (let i = 0; i < 3; i++) {
    box(3.9, 0.12 + i * 0.24, 1.0, 0.05, 0.95 - i * 0.2, 0.2, DARK, undefined, true);
    for (let j = 0; j < 5; j++) box(3.94 + j * 0.2, 0.17 + i * 0.24, 0.15, 0.24, 0.93 - i * 0.2, 0.15, [0x6d8a4c, 0xc9a7c6, 0xc6603c, 0xe0d5e4, 0x597a45][(i * 2 + j) % 5], undefined, true);
  }
}

// ---- The pink steel shops: ribbed sheets, a grey corrugated band with small shaded windows, a thin canopy (5392) ----
const LEMONS = board(370, 285, c => {
  c.fillStyle = '#b9b5a4'; c.fillRect(0, 0, 370, 285); c.fillStyle = '#8a4f3a'; c.strokeStyle = '#8a4f3a'; c.lineWidth = 13;
  c.beginPath(); c.moveTo(0, 285); c.lineTo(14, 110); c.lineTo(62, 105); c.lineTo(108, 285); c.fill();
  c.beginPath(); c.moveTo(36, 112); c.quadraticCurveTo(110, 40, 245, 48); c.quadraticCurveTo(310, 55, 365, 95); c.stroke();
  for (let i = 0; i < 34; i++) { const x = (i * 83) % 370, y = 6 + ((i * 47) % 74) + (x > 250 ? 28 : 0); c.fillStyle = ['#4f8d43', '#6aa552', '#f0d84a', '#f1ece0'][i % 4]; c.beginPath(); c.ellipse(x, y, i % 4 === 3 ? 6 : 11, i % 4 === 3 ? 6 : 8, i, 0, 2 * Math.PI); c.fill(); }
  c.fillStyle = '#e09a2c'; c.strokeStyle = '#6b3f1d'; c.lineWidth = 5; c.font = 'italic bold 62px "Cooper Black","Georgia",serif';
  c.strokeText('The', 140, 186, 90); c.fillText('The', 140, 186, 90); c.font = 'italic bold 84px "Cooper Black","Georgia",serif'; c.strokeText('Grove', 268, 176, 180); c.fillText('Grove', 268, 176, 180);
  c.fillStyle = '#3a3a34'; c.font = 'italic 21px Georgia'; c.fillText('Airbnb', 262, 229); c.fillText('Established 2023', 250, 255);
});
const LIGHTHOUSE = board(220, 64, c => { c.fillStyle = '#f4f4f0'; c.font = 'bold 33px Futura,"Arial",sans-serif'; c.fillText('LIGHTHOUSE', 110, 18, 214); c.font = '30px Futura,"Arial",sans-serif'; c.fillText('marketplace', 110, 48, 190); });
// One steel front over three plots (5871, 5872); `at` counts from the north end of the first, `from` is where each plot starts.
const STEEL = { salmon: 0, salmon2: 6.27, salmon3: 13.36 };
function steelShops(ctx, f, key) {
  const { L, box, panel } = f, M = ctx.mat, t = 9.9, pink = 0xcd8478, rose = 0xb76a62, tile = 0xe6e4df, from = STEEL[key], here = (a, b) => [Math.max(0, a - from), Math.min(L, b - from)];
  // Clip a stretch of the long front to this plot.
  const run = (a, b, draw) => { const [u, v] = here(a, b); if (v - u > 0.04) draw(u, v - u); };
  panel(0, 3.1, L, ctx.top - 3.1, 0.014, pink, M.SIDING);
  box(0, 7.4, L, t - 7.4, 0.2, 0.45, pink, M.METALROOF, true);
  box(0, 3.3, L, 2.45, 0.16, 0.15, pink, M.METALROOF);
  box(0, t - 0.02, L, 0.08, 0.24, 0.53, 0xb9776c);
  for (let u = 0.3; u < L; u += 0.6) { panel(u, 7.45, 0.04, t - 7.5, 0.215, rose); panel(u, 3.35, 0.04, 2.36, 0.175, rose); }
  panel(0, 5.72, L, 1.7, 0.12, 0xb6b8b8);
  for (let i = 0; i < 13; i++) panel(0, 5.77 + i * 0.13, L, 0.05, 0.13, 0xdcdddc);
  for (const n of [1.0, 5.7, 9.3, 12.2, 15.6]) {
    const x = n - from; if (x + 0.475 < 0 || x + 0.475 > L) continue;
    f.window(x, 5.8, 0.95, 0.95, 0.14, 0xe9e8e4, 1, 2);
    const v = [f.p(x - 0.1, 6.55, 0.72), f.p(x + 1.05, 6.55, 0.72), f.p(x + 1.05, 7.12, 0.16), f.p(x - 0.1, 7.12, 0.16)];
    f.face(v, 0xd3d5d3); f.face([...v].reverse().map(([x, y, z]) => [x, y - 0.03, z]), 0x9a9c9b);
  }
  box(0, 3.0, L, 0.3, 1.15, 1.15, rose, M.METAL, true);
  panel(0, 3.12, L, 0.05, 1.16, 0xe3b9b2);
  for (let u = 0.8; u < L; u += 2.4) { const v = [f.p(u, 3.3, 1.0), f.p(u + 0.04, 3.3, 1.0), f.p(u + 0.04, 4.7, 0.17), f.p(u, 4.7, 0.17)]; f.face(v, rose); f.face([...v].reverse(), rose); }
  // Shop fronts between piers of white glazed brick.
  panel(0, -0.35, L, 3.4, 0.02, tile, M.BRICK);
  for (const [a, b] of [[0, 0.72], [6.77, 7.68], [8.35, 9.16], [14.4, 15.5], [20.08, 21.1]]) run(a, b, (u, w) => box(u, -0.35, w, 3.35, 0.14, 0.13, tile, M.BRICK));
  const whole = (a, b) => a >= from - 0.02 && b <= from + L + 0.02;
  for (const [a, w, c] of [[0.72, 1.0, 0xcfd0cf], [7.68, 0.67, 0x8f9294], [12.4, 0.94, 0xf0f0ec], [18.96, 1.12, 0xcfd0cf]]) if (whole(a, a + w)) {
    const u = a - from; panel(u, -0.05, w, 2.95, 0.035, ALU); f.door(u + 0.05, 0, w - 0.1, 2.2, 0.05, c); pane(f, u + 0.05, 2.32, w - 0.1, 0.5, 0.05, 0.1);
  }
  for (const [a, b, n] of [[1.77, 6.63, 3], [9.16, 12.35, 2], [13.38, 14.4, 1], [15.5, 18.9, 2]]) run(a, b, (u, w) => {
    light(f, u, 0.5, w, 2.4, 0.04, ALU, [], 0.05, 0.12);
    for (let i = 1; i < n; i++) run(a + ((b - a) * i) / n - 0.03, a + ((b - a) * i) / n + 0.03, (x, v) => panel(x, 0.5, v, 2.4, 0.08, ALU));
  });
  if (whole(9.16, 12.35)) {
    paint(ctx, f.rect(9.22 - from, 0.56, 3.07, 2.28, 0.09), 'The Grove', LEMONS);
    // White brick bench ends on the walk with the plank between them.
    const u = 8.1 - from; for (const x of [u, u + 2.3]) box(x, -0.2, 0.3, 0.62, 0.75, 0.42, tile, M.BRICK, true); box(u + 0.1, 0.32, 2.4, 0.08, 0.72, 0.36, 0x8a6b4c, M.WOOD, true);
  }
  if (whole(15.5, 18.9)) {
    const u = 15.5 - from; panel(u + 0.1, 0.56, 1.35, 0.62, 0.06, 0x4f93b8);
    for (const [x, c] of [[1.3, 0xc98b80], [1.95, 0xd98a45], [2.55, 0xc0574f], [2.95, 0x9a8fa5]]) panel(u + x, 0.75, 0.36, 0.85, 0.06, c);
    paint(ctx, f.rect(u + 1.82, 1.98, 1.5, 0.44, 0.09), 'LIGHTHOUSE marketplace', LIGHTHOUSE);
    f.label(19.31 - from, 1.62, 0.42, 0.18, 0.08, 'OPEN', '#e6eef8');
  }
}

// ---- The white arcade front (5616, far left): a tall plain wall with a painted sign over a recessed door ----
const PARCADE = board(335, 117, c => {
  c.fillStyle = '#f4f4f2'; c.fillRect(0, 0, 335, 117); c.strokeStyle = '#c9cac8'; c.lineWidth = 1.5; c.strokeRect(2, 2, 331, 113);
  // A golf ball on its tee, shaded round the left (5820).
  c.strokeStyle = c.fillStyle = '#34373b'; c.lineWidth = 2; c.beginPath(); c.ellipse(53, 53, 32, 32, 0, 0, 2 * Math.PI); c.stroke();
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { const u = x * 5.6 + (y % 2 ? 2.8 : 0), v = y * 5.4, r = Math.hypot(u, v); if (r < 30 && u + v * 0.4 < 8) { c.beginPath(); c.ellipse(53 + u, 53 + v, u < -8 ? 2.6 : 1.6, u < -8 ? 2.6 : 1.6, 0, 0, 2 * Math.PI); c.fill(); } }
  c.fillRect(42, 87, 22, 4); c.fillRect(50, 90, 6, 14);
  c.font = '34px Baskerville,"Georgia",serif'; c.fillText('THE PARCADE', 211, 40, 226); c.fillRect(100, 62, 222, 2); c.font = '20px Baskerville,"Georgia",serif'; c.fillText('Chillicothe', 211, 82);
});
function arcade(ctx, f) {
  const { L, box, panel } = f, wall = 0xf3f3f0;
  panel(0, 3.3, L, ctx.top - 3.3, 0.03, wall);
  box(-0.02, ctx.top - 0.1, L + 0.04, 0.18, 0.1, 0.4, 0xc9c8c2);
  panel(0, 6.15, L, 0.025, 0.04, 0xd3d2cd);
  paint(ctx, f.rect(1.2, 4.05, 3.35, 1.17, 0.045), 'THE PARCADE', PARCADE);
  panel(0, -0.35, L, 3.7, 0.02, 0xe9e8e3);
  box(0, 3.3, L, 0.12, 0.14, 0.12, 0xa9a8a2);
  for (const u of [0.55, 3.16]) { panel(u, 0.35, 1.86, 2.95, 0.035, ALU); for (const x of [u + 0.05, u + 0.98]) pane(f, x, 0.4, 0.83, 2.85, 0.05, 0.3); }
  panel(1.98, 0, 1.14, 3.25, 0.035, 0xd9d8d3); f.door(2.05, 0, 1.0, 2.25, 0.05, 0xdedcd4); pane(f, 2.1, 2.38, 0.9, 0.8, 0.05, 0.2);
  for (const u of [0, L - 0.55]) box(u, -0.35, 0.55, 3.7, 0.12, 0.1, wall);
  f.label(3.36, 1.75, 0.8, 0.32, 0.065, 'OPEN', '#dfeaea');
  for (const [u, c] of [[3.5, 0x6d6796], [3.86, 0xc9c5cf], [4.35, 0xa3474e], [4.7, 0x4f6f9e], [0.75, 0x7c6a8d], [1.4, 0xb9b4bd]]) panel(u, 0.45, 0.3, 0.55, 0.06, c);
}

// ---- The Charmed Nook (5616, left) ----
const NOOK = board(520, 63, c => {
  c.fillStyle = '#eceeed'; c.fillRect(0, 0, 520, 63);
  c.fillStyle = '#c9a98f'; c.beginPath(); c.ellipse(34, 32, 24, 26, 0, 0, 2 * Math.PI); c.fill(); c.fillStyle = '#7d5a48'; c.beginPath(); c.ellipse(34, 20, 20, 13, 0, 0, 2 * Math.PI); c.fill();
  c.fillStyle = '#50676c'; c.font = 'italic 50px "Segoe Script","Brush Script MT","Snell Roundhand",cursive'; c.fillText('The Charmed Nook', 288, 34, 430);
});
function nook(ctx, f) {
  const { L, box, panel } = f, t = ctx.top;
  // Stone coping, thicker over the two ends.
  box(-0.02, t - 0.02, L + 0.04, 0.2, 0.16, 0.45, IVORY);
  for (const u of [0, L - 2.25]) box(u, t - 0.27, 2.25, 0.25, 0.12, 0.14, IVORY);
  for (const u of [0.3, L - 1.12]) { light(f, u, 5.16, 0.76, 1.25, 0.03, 0xe8e6e0); dome(f, u - 0.17, 1.1, 6.27, 7.15, 0.85, SAGE, 0.12); }
  panel(2.08, 5.16, 2.02, 1.35, 0.02, 0xb59a98);
  for (const u of [2.36, 3.1]) light(f, u, 5.16, 0.72, 1.35, 0.035, 0xf0efec, [0.33, 0.66]);
  for (let i = 0; i < 13; i++) panel(2.34 + i * 0.125, 5.16, 0.025, 0.85, 0.26, DARK);
  for (const y of [5.18, 5.98]) box(2.3, y, 1.6, 0.04, 0.28, 0.26, DARK, undefined, true);
  dome(f, 1.72, 2.4, 6.27, 7.15, 0.95, SAGE, 0.12);
  box(0, 4.98, L, 0.18, 0.07, 0.1, IVORY);
  panel(0.4, 4.33, 5.3, 0.65, 0.05, 0xeceeed);
  paint(ctx, f.rect(0.42, 4.34, 5.26, 0.63, 0.065), 'The Charmed Nook', NOOK);
  // Dark shop front under one deep rounded awning.
  panel(0, -0.3, L - 0.36, 3.1, 0.02, DARK);
  f.door(0.2, 0, 0.98, 2.2, 0.05, DARK);
  pane(f, 0.28, 2.27, 0.82, 0.36, 0.05, 0.1);
  f.door(3.7, 0, 1.02, 2.2, 0.05, DARK);
  pane(f, 3.78, 2.27, 0.86, 0.36, 0.05, 0.1);
  for (const [u, w] of [[1.35, 1.12], [2.53, 1.08], [4.82, 1.16]]) { pane(f, u, 0.18, w, 1.95, 0.05, 0.1); pane(f, u, 2.2, w, 0.43, 0.05, 0.08); }
  f.label(1.42, 1.35, 1.0, 0.36, 0.065, 'Charmed Nook', '#e8e6de');
  dome(f, 0.02, L - 0.12, 2.72, 4.27, 1.5, SAGE, 0.16);
  for (let i = 0; i < 24; i++) panel(0.1 + i * 0.26, 2.47, 0.13, 0.1, 1.5, 0x94968a);
}

// ---- Hometown Healthy Living (5616, right) ----
const HOMETOWN = board(288, 104, c => {
  c.fillStyle = '#2fae66'; c.fillRect(0, 0, 288, 86); c.fillStyle = '#2a6fb4'; c.fillRect(0, 86, 288, 18); c.fillStyle = '#ffffff';
  c.font = 'bold 34px "Cooper Black","Georgia",serif'; c.fillText('Hometown', 144, 24, 180); c.fillText('Healthy Living', 144, 60, 226);
  c.font = 'bold 12px Arial'; c.fillText('HEALTHCARE EQUIPMENT & SUPPLIES', 156, 96, 230);
});
const HOMETOWN_CREST = [[0, 9.03], [0.5, 9.05], [0.72, 9.12], [0.9, 9.32], [1.13, 9.6], [4.94, 9.58], [5.05, 9.3], [5.2, 9.12], [5.45, 9.0], [6.52, 9.0], [6.68, 9.2], [6.84, 9.48], [10.4, 9.44], [10.55, 9.15], [10.85, 8.98], [11.28, 8.95]];
function hometown(ctx, f) {
  const { L, box, panel } = f, M = ctx.mat, brick = 0xa14f3f, deep = 0x8c4236;
  const fit = HOMETOWN_CREST.map(([u, y]) => [(u * L) / 11.28, y]);
  if (!ctx.near) { crest(f, [fit[0], fit[4], fit[5], fit[8], fit[9], fit[11], fit[12], fit[15]], ctx.top - 0.05, brick, M.BRICK, IVORY, false); return; }
  crest(f, fit, ctx.top - 0.05, brick, M.BRICK, IVORY, true);
  box(0, ctx.top - 0.12, L, 0.16, 0.085, 0.05, brick, M.BRICK);
  box(0, 8.3, L, 0.2, 0.07, 0.09, deep, M.BRICK);
  // Two sunk panels of herringbone brick with a stone diamond in the middle of each.
  for (const [u, w] of [[0.72, 4.68], [6.48, 4.24]]) {
    panel(u, 6.78, w, 1.08, 0.05, deep, M.BRICK);
    panel(u + 0.14, 6.92, w - 0.28, 0.8, 0.065, 0xaa5a48, M.BRICK);
    for (const y of [6.92, 7.7]) panel(u + 0.14, y, w - 0.28, 0.025, 0.075, 0x6f352c);
    const x = u + w / 2, y = 7.32, s = 0.15;
    f.face([f.p(x, y - s, 0.085), f.p(x + s, y, 0.085), f.p(x, y + s, 0.085), f.p(x - s, y, 0.085)], IVORY);
  }
  for (const u of [0.72, 2.54, 4.32, 6.47, 8.1, 9.7]) light(f, u, 4.2, 1.07, 2.12, 0.03, 0xe5e0d4, [0.5], 0.09, 0.45);
  box(0, 4.05, L, 0.15, 0.09, 0.1, IVORY);
  panel(0, 3.02, L, 0.68, 0.05, 0xb16a54);
  // Shop front: brick ends and stall risers, plate glass, a recessed pair of doors, one ribbed post.
  panel(0, -0.3, L, 3.3, 0.02, 0x6b6660);
  for (const [u, w] of [[0, 0.36], [L - 0.32, 0.32]]) panel(u, -0.3, w, 3.1, 0.05, brick, M.BRICK);
  for (const [u, w] of [[0.36, 2.66], [6.62, L - 6.94]]) panel(u, -0.3, w, 0.5, 0.05, deep, M.BRICK);
  light(f, 0.38, 0.2, 2.56, 2.45, 0.05, ALU, [], 0.05, 0.1);
  for (const u of [2.98, 3.35]) light(f, u, 0.2, 0.33, 2.45, 0.05, ALU, [0.33], 0.04, 0.1);
  panel(3.72, 0, 1.74, 2.68, 0.05, 0xd8d8d6);
  for (const u of [3.8, 4.61]) { pane(f, u, 0.12, 0.77, 1.86, 0.065, 0.12); box(u === 3.8 ? 4.47 : 4.66, 0.85, 0.05, 0.4, 0.12, 0.05, ALU); }
  pane(f, 3.8, 2.1, 1.58, 0.5, 0.065, 0.1);
  pane(f, 5.52, 0.1, 0.72, 2.5, 0.05, 0.08);
  box(6.28, -0.1, 0.32, 2.9, 0.3, 0.28, 0xd5d3c9);
  for (let i = 0; i < 4; i++) panel(6.32 + i * 0.07, 0, 0.02, 2.75, 0.31, 0xa9a79d);
  for (const [u, w] of [[6.66, 0.95], [7.65, 1.83], [9.52, 0.8], [10.36, 0.56]]) light(f, u, 0.2, w, 2.45, 0.05, ALU, [], 0.04, 0.1);
  panel(9.0, 0.95, 0.5, 0.82, 0.075, 0x4e86c2);
  // Flat metal canopy with a green edge, and the boxed sign standing on it.
  box(0, 2.72, L, 0.24, 1.6, 1.6, 0x4f907e, M.METAL, true);
  panel(0, 2.72, L, 0.05, 1.615, 0x9fc3b6);
  for (const u of [4.35, 6.12]) box(u, 2.95, 0.07, 0.55, 1.12, 0.07, DARK, undefined, true);
  box(3.86, 3.4, 2.92, 1.09, 1.2, 0.22, DARK, undefined, true);
  const sign = [f.rect(3.91, 3.44, 2.82, 1.01, 1.215)];
  for (const corners of sign) paint(ctx, corners, 'Hometown Healthy Living', HOMETOWN);
  box(3.05, -0.05, 0.42, 0.42, 0.75, 0.42, 0xb0a48e, M.STONE, true);
  box(3.1, 0.37, 0.32, 0.22, 0.7, 0.32, 0x5b7a45, undefined, true);
}

// ---- Security Finance, white pressed metal picked out in blue (5617, left; the tray cornice from 2175) ----
const SECURITY = board(360, 112, c => {
  c.fillStyle = '#f3f3f1'; c.fillRect(0, 0, 360, 112); c.fillStyle = '#2f9ba3'; c.fillRect(16, 20, 108, 70);
  c.strokeStyle = '#f0cf4a'; c.lineWidth = 9; for (const r of [28, 45, 62]) { c.beginPath(); c.arc(88, 92, r, Math.PI, 1.62 * Math.PI); c.stroke(); }
  c.fillStyle = '#2f9ba3'; c.font = 'bold 42px "Rockwell","Georgia",serif'; c.fillText('SECURITY', 236, 38, 200); c.fillText('FINANCE', 226, 78, 180);
});
function security(ctx, f) {
  const { L, box, panel } = f, M = ctx.mat, top = 11.1, wall = 0xeceff0, relief = 0xd6dde0;
  panel(0, 3, L, top - 3.6, 0.03, wall);
  // The cornice leans out like a tray: sloping white panels between brackets in a blue frame.
  const lean = [f.p(0, 10.2, 0.2), f.p(L, 10.2, 0.2), f.p(L, top, 0.95), f.p(0, top, 0.95)];
  f.face(lean, wall);
  f.face([f.p(0, top, 0.95), f.p(L, top, 0.95), f.p(L, top, -0.3), f.p(0, top, -0.3)], relief);
  for (const [u, turn] of [[0, false], [L, true]]) { const side = [f.p(u, 10.2, -0.3), f.p(u, 10.2, 0.2), f.p(u, top, 0.95), f.p(u, top, -0.3)]; f.face(turn ? side.reverse() : side, SKY); }
  f.face([f.p(L, 10.2, -0.3), f.p(0, 10.2, -0.3), f.p(0, top, -0.3), f.p(L, top, -0.3)], relief);
  if (!ctx.near) return;
  box(-0.02, top - 0.12, L + 0.04, 0.16, 0.99, 0.12, SKY, undefined, true);
  box(0, 10.12, L, 0.12, 0.26, 0.24, SKY);
  for (const u of [0.02, 1.9, 3.38, 4.87, L - 0.14])
    for (const [a, turn] of [[u, false], [u + 0.12, true]]) { const v = [f.p(a, 10.2, 0.2), f.p(a, 10.2, 0.32), f.p(a, top - 0.1, 0.98), f.p(a, top - 0.1, 0.9)]; f.face(turn ? v.reverse() : v, SKY); }
  // End piers with blue rosette blocks.
  for (const u of [0, L - 0.6]) {
    box(u, 3.7, 0.6, 6.45, 0.26, 0.24, wall);
    for (const x of [0.13, 0.27, 0.41]) panel(u + x, 4.35, 0.035, 5.6, 0.27, relief);
    for (const y of [3.85, 6.72, 9.5]) { box(u - 0.01, y, 0.62, 0.62, 0.3, 0.05, SKY); const x = u + 0.3, m = y + 0.31, s = 0.2; f.face([f.p(x, m - s, 0.315), f.p(x + s, m, 0.315), f.p(x, m + s, 0.315), f.p(x - s, m, 0.315)], wall); }
  }
  // Stamped friezes.
  for (const [y, h] of [[9.72, 0.38], [6.2, 0.5]]) {
    panel(0.6, y, L - 1.2, h, 0.05, relief);
    for (let i = 0; i < 18; i++) panel(0.66 + i * 0.316, y + h * (i % 2 ? 0.2 : 0.45), 0.2, h * 0.35, 0.06, WHITE);
    for (const v of [y - 0.05, y + h]) box(0.6, v, L - 1.2, 0.06, 0.12, 0.08, SKY);
  }
  box(0.6, 6.93, L - 1.2, 0.14, 0.2, 0.16, SKY);
  light(f, 0.98, 7.1, 0.86, 2.45, 0.06, WHITE, [0.52], 0.07, 0.62);
  light(f, 5.05, 7.1, 0.98, 2.45, 0.06, WHITE, [0.52], 0.07, 0.62);
  for (const u of [2.36, 3.5]) arched(f, u, 7.1, 0.96, 2.45, 0.06, WHITE);
  for (const u of [0.7, 1.95, 2.17, 3.35, 4.52, 4.76, 6.08]) { box(u, 7.07, 0.13, 2.5, 0.19, 0.15, WHITE); box(u - 0.025, 7.07, 0.18, 0.24, 0.21, 0.17, SKY); box(u - 0.025, 9.42, 0.18, 0.18, 0.21, 0.17, relief); }
  light(f, 0.72, 4.35, 1.6, 1.62, 0.06, WHITE, [], 0.08, 0.62);
  light(f, 4.6, 4.35, 1.7, 1.62, 0.06, WHITE, [], 0.08, 0.62);
  for (const u of [2.44, 3.52]) arched(f, u, 4.35, 0.98, 1.62, 0.06, WHITE);
  // Boxed sign standing on a ribbed white metal canopy.
  box(0.36, 3.78, 3.66, 1.18, 0.98, 0.24, 0x9d9f9f, undefined, true);
  paint(ctx, f.rect(0.4, 3.82, 3.58, 1.1, 0.995), 'SECURITY FINANCE', SECURITY);
  box(0, 3.16, L, 0.5, 1.6, 1.6, 0xd3dde2, M.METAL, true);
  for (let i = 1; i < 5; i++) panel(0, 3.16 + i * 0.1, L, 0.025, 1.61, 0x9fb2bd);
  // Shop front trimmed in teal and yellow.
  panel(0, -0.35, L, 3.52, 0.03, 0x8a4a3c, M.BRICK);
  box(0.03, -0.1, 0.4, 3.3, 0.3, 0.26, 0xb7b6ad);
  for (let i = 0; i < 5; i++) panel(0.07 + i * 0.075, 0, 0.02, 3.15, 0.31, 0x8f8e86);
  panel(0.45, 0.02, 3.2, 3.14, 0.045, ALU);
  for (const [u, w] of [[0.5, 0.42], [0.95, 0.3], [3.12, 0.42]]) { pane(f, u, 0.62, w, 2.2, 0.06, 0.12); panel(u, 0.08, w, 0.2, 0.06, 0x2f8f9b); panel(u, 0.28, w, 0.22, 0.06, 0xe9cf55); panel(u, 2.86, w, 0.2, 0.06, 0x2f8f9b); }
  panel(1.32, 0, 1.72, 2.3, 0.06, 0xdadbda);
  for (const u of [1.4, 2.21]) { pane(f, u, 0.12, 0.75, 2.08, 0.075, 0.12); box(u === 1.4 ? 2.05 : 2.24, 0.85, 0.05, 0.4, 0.13, 0.05, ALU); }
  pane(f, 1.4, 2.4, 1.56, 0.44, 0.06, 0.1); panel(1.32, 2.88, 1.72, 0.2, 0.065, 0x2f8f9b);
  panel(3.7, 0.12, 2.85, 2.95, 0.06, 0xd9dad8);
  pane(f, 3.78, 0.62, 2.69, 2.2, 0.075, 0.12);
  panel(3.78, 0.2, 2.69, 0.2, 0.075, 0x2f8f9b); panel(3.78, 0.4, 2.69, 0.2, 0.075, 0xe9cf55); panel(3.78, 2.82, 2.69, 0.2, 0.075, 0x2f8f9b);
  f.label(4.35, 2.84, 1.6, 0.17, 0.09, 'LOANS     TAXES', '#e6f2f0');
  paint(ctx, f.rect(4.1, 1.35, 1.85, 1.0, 0.09), '$50 reasons', board(185, 100, c => {
    c.fillStyle = '#2f9ba3'; c.fillRect(0, 0, 185, 100); c.fillStyle = '#e8b93c'; c.font = 'bold 54px Arial'; c.fillText('$50', 92, 34); c.font = 'bold 21px Arial'; c.fillText('REASONS', 92, 78);
  }));
}

// ---- Beemer's and the pharmacy, dark mixed brick to the corner (5617, right) ----
const BEEMERS = board(480, 62, c => { c.fillStyle = '#f3f0ec'; c.fillRect(0, 0, 480, 62); c.fillStyle = '#b8323a'; c.font = 'bold 54px "Old English Text MT","UnifrakturCook","Luminari","Georgia",serif'; c.fillText("Beemer's", 240, 33); });
const HEALTH = board(600, 62, c => {
  c.fillStyle = '#17855a'; c.fillRect(0, 0, 600, 62); c.fillStyle = '#f6fbf7'; c.beginPath(); c.arc(72, 26, 20, 0, Math.PI); c.fill(); c.fillRect(48, 20, 48, 6); c.fillRect(62, 46, 20, 7); c.fillRect(50, 8, 6, 16);
  c.font = 'bold 32px Arial'; c.fillText('YOUR R', 222, 32); c.fillText('FOR HEALTH', 420, 32); c.font = 'bold 25px Arial'; c.fillText('x', 294, 43);
});
const RED_CREST = [[0, 8.92], [6.1, 9.12], [6.12, 9.42], [8.1, 9.92], [10.3, 9.92], [12.27, 9.42], [12.29, 9.12], [18.39, 8.92]];
function beemers(ctx, f) {
  const { L, box, panel } = f, M = ctx.mat, brick = ctx.tint, deep = 0x743c31;
  crest(f, RED_CREST, ctx.top - 0.05, brick, M.VARIEGATED_BRICK, 0xd9d6cc, ctx.near);
  if (!ctx.near) { panel(0.1, 3.1, 6, 1.2, 0.5, 0xf0dcd8); panel(6.15, 3.1, L - 6.2, 1.2, 0.5, 0x23946a); for (let i = 0; i < 5; i++) panel(0.48 + i * 3.6, 4.65, 3, 2.05, 0.03, 0xb9c1c8); return; }
  panel(0, -0.4, L, ctx.top + 0.35, 0.012, brick, M.VARIEGATED_BRICK);
  box(0, ctx.top - 0.12, L, 0.16, 0.085, 0.05, brick, M.VARIEGATED_BRICK);
  box(0, 6.78, L, 0.24, 0.035, 0.05, deep, M.BRICK);
  box(0, 4.5, L, 0.14, 0.09, 0.1, 0xc9c4b6);
  // Five white window groups: sash, wide pane under a transom light, sash.
  for (let i = 0; i < 5; i++) {
    const u = 0.48 + i * 3.6;
    panel(u, 4.64, 3.0, 2.06, 0.03, WHITE);
    for (const x of [u + 0.09, u + 2.29]) { pane(f, x, 4.74, 0.62, 1.86, 0.045, 0.5); panel(x, 5.62, 0.62, 0.05, 0.055, WHITE); }
    pane(f, u + 0.86, 4.74, 1.28, 1.36, 0.045, 0.45); pane(f, u + 0.86, 6.2, 1.28, 0.4, 0.045, 0.4);
    for (const x of [u + 0.74, u + 2.18]) box(x, 4.64, 0.09, 2.06, 0.07, 0.05, WHITE);
  }
  // The clothes shop: leaded transom, two show windows and a door set back between them.
  panel(0.3, -0.05, 5.65, 3.2, 0.02, 0x3b332d);
  panel(0.35, 2.58, 5.55, 0.56, 0.035, 0x927a58);
  for (let i = 0; i < 19; i++) panel(0.35 + i * 0.3, 2.58, 0.02, 0.56, 0.045, 0x54452f);
  for (const [u, w] of [[0.35, 1.62], [4.28, 1.62]]) { panel(u, -0.05, w, 0.35, 0.05, 0xcfc4ae); light(f, u, 0.3, w, 2.05, 0.05, 0xb9a98c, [], 0.05, 0.14); }
  for (const u of [2.02, 3.92]) pane(f, u, 0.3, 0.3, 2.05, 0.03, 0.12);
  f.door(2.62, 0, 1.0, 2.2, 0.04, 0x5a4a3c);
  dome(f, 0.12, 5.98, 3.72, 4.42, 1.35, 0xf2e2df, 0.62, 0xc4494c);
  panel(0.12, 3.1, 5.98, 0.62, 1.36, 0xf3f0ec);
  paint(ctx, f.rect(1.1, 3.11, 4.4, 0.6, 1.375), "Beemer's", BEEMERS);
  // The pharmacy: brick piers, a leaded transom, dark glass with white strips, then doors and glass on to the corner.
  panel(6.65, 0.42, 4.45, 2.75, 0.03, 0x232326);
  panel(6.7, 2.55, 4.35, 0.6, 0.045, 0x8b7552);
  for (let i = 0; i < 15; i++) panel(6.7 + i * 0.3, 2.55, 0.02, 0.6, 0.055, 0x4e412d);
  for (const u of [6.74, 8.2, 9.64]) { pane(f, u, 0.5, 1.36, 1.72, 0.045, 0.08); panel(u, 1.93, 1.36, 0.27, 0.06, 0xeef1f0); f.label(u + 0.18, 1.96, 1.0, 0.2, 0.07, 'Health Mart', '#3f8f7f'); }
  panel(11.7, -0.05, 1.5, 3.2, 0.03, 0xcfc8b8);
  f.door(11.82, 0, 1.0, 2.2, 0.045, 0xddd6c6);
  pane(f, 11.82, 2.32, 1.26, 0.7, 0.045, 0.1);
  panel(13.85, 0.42, 3.4, 2.75, 0.03, 0x232326);
  for (const u of [13.93, 15.6]) pane(f, u, 0.5, 1.58, 2.55, 0.045, 0.08);
  dome(f, 6.14, L - 6.14, 3.72, 4.42, 1.35, 0x2f9f76, 0.62, 0x17855a);
  paint(ctx, f.rect(6.6, 3.11, 5.8, 0.6, 1.365), 'YOUR Rx FOR HEALTH', HEALTH);
}

const FRONTS = { cornice: northEnd, salmon: steelShops, salmon2: steelShops, salmon3: steelShops, jewelry: grove, striped: arcade, rose: nook, parapet: hometown, cool: security, red: beemers };
/** Draws the photographed front of `key` if there is one. */
export function buildEastFront(ctx, f, key, tint) {
  const front = FRONTS[key];
  if (!front) return false;
  if (ctx.near || ['parapet', 'cool', 'red'].includes(key)) front({ ...ctx, tint }, f, key);
  else if (front === steelShops) f.box(0, 6.35, f.L, 4.35, 0.2, 0.45, 0xcd8478, ctx.mat.METALROOF, true);
  return true;
}
export { arched, board, dome, light, paint, pane };
