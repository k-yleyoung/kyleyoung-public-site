// West side of the square. One business may span several underlying parcels.
// Google Earth Street View, looking west from 39.792925, -93.553610 and
// 39.794055, -93.553634. Also checked the bank photo and downtown directory. Names describe the photographed elevations, not a live
// directory. The dimensions and displays are estimates. No photo textures.
const bank = 0xcab391,
  cream = 0xeadfca,
  ink = 0x272e36,
  slate = 0x536470;
const entries = [
  [751885508, 'fiveCorner', 'GIFTS ON MAIN', 9.1, 0xcc9d6e],
  [459755846, 'fiveRed', '506', 8.1, 0xad4f38],
  [40772028, 'fiveMall', 'COUNTRY CORNER', 9.1, 0x9e4635],
  [896348714, 'fiveSlate', 'WASHINGTON', 9.6, 0x6c7b8d],
  [634797243, 'fiveStone', 'CHILLICOTHE COMMERCE CENTER', 10.04, 0xd8c4a1],
  [315952429, 'fiveGold', 'Beltone', 8.68, 0xd2ac7d],
  [991000055, 'fiveBroad', 'WASHINGTON', 8.7, 0x9c5039],
  [202008161, 'fiveEnd', '5TH', 8.7, 0x9c5039],
  [353727776, 'hartman', 'HORSMAN LAW LLC', 10.55, 0x929397],
  [571892918, 'jewels', 'LAUHOFF', 8.25, 0xe3e2de],
  [47505043, 'family', 'Family Affair', 8.62, 0xe3e2de],
  [903212549, 'press', 'Constitution - Tribune', 13.48, 0xd0a68e],
  [627900820, 'cafe', 'BOJI STONE', 9.48, 0x86452f],
  [309186818, 'clothing', 'Friends', 9.48, 0xb08572],
  [191275640, 'tailor', 'CLOTHING', 9.48, 0xb08572],
  [1013166574, 'north', 'CHILLICOTHE', 9.58, bank],
  [570967437, 'middle', 'STATE BANK', 9.58, bank],
  [352523547, 'corner', 'CHILLICOTHE STATE BANK', 9.58, bank],
];
export const courtRow = new Map(entries.map(([id, front, text, height, tint]) => [id, { front, text, height, tint }]));

// Use physical mullions in shop displays. The house shader would otherwise
// paint white muntins whose thickness increases with the width of the glass.
function display(f, x, y, w, h, tone, n, tint, d = 0.12) {
  f.window(x, y, w, h, d, tone, 1, 1, tint);
  for (let i = 1; i < n; i++) f.box(x + (i * w) / n - 0.029, y + 0.04, 0.058, h - 0.08, d + 0.059, 0.058, tone);
}

// ---------------------------------------------------------------- 600 block
// Measured on street pictures 4541 (looking south-west) and 4542 (north-west),
// October 2025, projected onto the shop fronts. Parapets agree with the LiDAR
// peaks listed in washington-district.js. s.height is the roof deck; the
// parapets stand above it. No picture shows the bank's south side or the
// Hartman side wall, so those keep their layout and take the front's colours.
// The shared shell runs a steel flashing round the deck, 0.07 m proud of the
// wall: parapet faces start under it and stand 0.08 m out to cover it.
const SERIF = 'Georgia, "Times New Roman", serif',
  SCRIPT = '"Snell Roundhand", "Brush Script MT", "Segoe Script", cursive',
  BLACKLETTER = '"Old English Text MT", Luminari, "Lucida Blackletter", Georgia, serif',
  SANS = 'Helvetica, Arial, sans-serif';
// Sign faces drawn in code. A line is [text, font style, family, size, y, ink, outline];
// size and y are fractions of the face height.
const lettering = (paint, ...lines) => (c, w, h) => {
  if (paint) {
    c.fillStyle = paint;
    c.fillRect(0, 0, w, h);
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (const [text, style, family, size, y, ink, outline] of lines) {
    c.font = `${style} ${size * h}px ${family}`;
    if (outline) {
      c.strokeStyle = outline;
      c.lineWidth = 0.06 * h;
      c.strokeText(text, w / 2, y * h, w * 0.93);
    }
    c.fillStyle = ink;
    c.fillText(text, w / 2, y * h, w * 0.93);
  }
};
const sign = (ctx, corners, text, drawLettering) => ctx.signs.push({ corners, text, painted: true, drawLettering });
// Metres along a front from a map z. The row is read from south to north.
const along = (f) => (z) => f.p(0, 0, 0)[2] - z;
const pane = (ctx, f, u, y, w, h, d, seed) => f.face(f.rect(u, y, w, h, d), [0, 0, seed], ctx.mat.GLASS);

// Glass between the bars of one frame. cuts are fractions of the width; the
// frame shows through the gaps.
function lights(ctx, f, u, y, w, h, d, tone, cuts, bar, seed) {
  f.panel(u, y, w, h, d, tone);
  for (let i = 1; i < cuts.length; i++) {
    const a = u + cuts[i - 1] * w + bar / 2,
      e = u + cuts[i] * w - bar / 2;
    pane(ctx, f, a, y + bar, e - a, h - 2 * bar, d + 0.018, seed + 0.013 * i);
  }
}

// Tufts of foliage with blooms on top, for the pots and beds on the walk.
function flowers(ctx, f, u, w, d, depth, y, h, n, greens, blooms, spread = 0.17) {
  for (let i = 0; i < n; i++) {
    const x = u + w * ((i * 0.618 + 0.13) % 1),
      k = d - depth * ((i * 0.377 + 0.21) % 1),
      r = spread * (1 + 0.3 * (i % 3)),
      t = h * (0.7 + 0.3 * Math.sin(i * 2.4) ** 2);
    const foot = [f.p(x - r, y, k + r), f.p(x + r, y, k + r), f.p(x + r, y, k - r), f.p(x - r, y, k - r)],
      tip = f.p(x + 0.09 * Math.sin(i * 5), y + t, k);
    for (let j = 0; j < 4; j++) f.face([foot[j], foot[(j + 1) % 4], tip], greens[(i + j) % greens.length], ctx.mat.LEAF);
    if (blooms) f.panel(x - 0.07, y + t * 0.62, 0.14, 0.12, k + 0.1, blooms[i % blooms.length]);
  }
}

function pot(ctx, f, u, d, w, blooms) {
  f.box(u - w / 2, -0.06, w, 0.42, d, w * 0.8, 0x5d5145, ctx.mat.PLAIN, true);
  flowers(ctx, f, u - w * 0.62, w * 1.24, d + 0.1, w, 0.3, 0.66, 13, [0x55722f, 0x6d8238, 0x47632c], blooms);
}

function column(f, u, d, r, h, c) {
  const at = (i) => [u + r * Math.cos((i * Math.PI) / 4), d + r * Math.sin((i * Math.PI) / 4)];
  for (let i = 0; i < 8; i++) {
    const [a, e] = at(i + 1),
      [b, g] = at(i);
    f.face([f.p(a, 0, e), f.p(b, 0, g), f.p(b, h, g), f.p(a, h, e)], c);
  }
}

// The Constitution-Tribune building: two rows of nine office windows over a
// shop front that sits under a deep metal canopy on round posts.
function office(ctx, f, s) {
  const { near, mat: M, top: H } = ctx,
    { L, box, panel } = f;
  const frame = 0xd9d9d4,
    concrete = 0xa9a294,
    siding = 0xaaa596,
    side = 0x9a4f3b;
  // Window edges along the wall, wider beside the hidden structural posts.
  const cuts = [0.55, 1.44, 2.68, 4.07, 5.46, 6.7, 8.09, 9.53, 10.75, 11.79];
  const a = cuts[0],
    W = cuts[9] - a;
  panel(0.02, 0, L - 0.04, 4.5, 0.05, siding, M.METAL);
  panel(a, 5.33, W, 2.62, 0.05, near ? frame : 0xe4e5e4);
  panel(a, 9.24, W, 2.66, 0.05, near ? frame : 0x3c444b);
  // The parapet steps up off both corners to a shallow gable.
  const profile = [
    [0, 14.3],
    [0.92, 14.3],
    [0.92, 15],
    [L / 2, 15.5],
    [L - 0.92, 15],
    [L - 0.92, 14.3],
    [L, 14.3],
  ];
  for (let j = 1; j < profile.length; j++) {
    const [x, lo] = profile[j - 1],
      [end, hi] = profile[j];
    if (end === x) continue;
    f.face([f.p(x, H, 0), f.p(end, H, 0), f.p(end, hi, 0), f.p(x, lo, 0)], s.tint, M.VARIEGATED_BRICK, end - x, 1);
    if (!near) continue;
    f.face([f.p(end, H, -0.32), f.p(x, H, -0.32), f.p(x, lo, -0.32), f.p(end, hi, -0.32)], side, M.VARIEGATED_BRICK);
    f.face([f.p(x, lo, 0.05), f.p(end, hi, 0.05), f.p(end, hi, -0.35), f.p(x, lo, -0.35)], concrete);
    f.face([f.p(x, lo - 0.12, 0.05), f.p(end, hi - 0.12, 0.05), f.p(end, hi, 0.05), f.p(x, lo, 0.05)], concrete);
  }
  if (!near) return;
  for (const [x, end] of [
    [0, L],
    [0.92, L - 0.92],
  ]) {
    const [lo, hi] = x ? [14.3, 15] : [H, 14.3];
    f.face([f.p(x, lo, -0.32), f.p(x, lo, 0), f.p(x, hi, 0), f.p(x, hi, -0.32)], side, M.VARIEGATED_BRICK);
    f.face([f.p(end, lo, 0), f.p(end, lo, -0.32), f.p(end, hi, -0.32), f.p(end, hi, 0)], side, M.VARIEGATED_BRICK);
  }
  // Darker brick at both corners, stone strings and a framed panel up top.
  for (const x of [0, L - 0.36]) panel(x, 4.5, 0.36, 9.8, 0.08, side, M.VARIEGATED_BRICK);
  for (const [y, h] of [
    [8.17, 0.05],
    [12.42, 0.05],
    [12.62, 0.05],
  ])
    panel(0.4, y, L - 0.8, h, 0.03, 0x7c5a48, M.BRICK);
  box(0.3, H - 0.12, L - 0.6, 0.16, 0.1, 0.1, concrete, M.STONE);
  for (const x of [0.62, L - 0.76]) panel(x, 12.85, 0.14, 0.52, 0.08, concrete, M.STONE);
  f.label(L / 2 - 1.35, 13.95, 2.7, 0.48, 0.05, 'LAMBERT', '#d8cfbf');
  for (let j = 1; j < cuts.length; j++) {
    const x = cuts[j - 1] + 0.09,
      w = cuts[j] - cuts[j - 1] - 0.18;
    // Second floor: white blinds behind every light.
    panel(x, 7.5, w, 0.38, 0.065, 0xc3c3be);
    panel(x, 5.38, w, 2.08, 0.062, 0xf1f2f2);
    // Third floor: dark glass over teal spandrels.
    panel(x, 11.4, w, 0.4, 0.065, 0xc3c3be);
    pane(ctx, f, x, 9.74, w, 1.62, 0.07, 0.02 + 0.0011 * j);
    panel(x, 9.29, w, 0.37, 0.065, j === 9 ? 0xe9e9e5 : 0x47706c);
  }
  // The agent's board still hangs in the fifth window upstairs.
  sign(ctx, f.rect(cuts[4] + 0.12, 9.3, 1, 0.7, 0.08), 'FOR SALE',
    lettering('#f1f1ee', ['FOR SALE', 'bold', SANS, 0.3, 0.2, '#24406f'], ['SOLD', 'bold', SANS, 0.3, 0.8, '#2f6a63']));
  for (const y of [5.18, 9.08]) {
    box(a - 0.1, y, W + 0.2, 0.15, 0.14, 0.14, concrete, M.STONE);
    for (const x of [a, 2.05, 4.07, 6.1, 8.09, 10.1, a + W - 0.2]) panel(x, y - 0.12, 0.2, 0.12, 0.09, concrete);
  }
  // Canopy: sloped ribbed hood, fascia with the two boards, moulded lower edge.
  f.face([f.p(0, 4.02, 1.2), f.p(L, 4.02, 1.2), f.p(L, 4.52, 0.06), f.p(0, 4.52, 0.06)], 0xe8e6de, M.SIDING, L, 1.25);
  f.face([f.p(L, 4.02, 1.2), f.p(L, 4.02, 0), f.p(L, 4.52, 0.06)], 0xe8e8e4);
  f.face([f.p(0, 4.02, 0), f.p(0, 4.02, 1.2), f.p(0, 4.52, 0.06)], 0xe8e8e4);
  box(0, 2.92, L, 1.1, 1.12, 1.12, siding, M.METAL);
  box(0, 2.7, L, 0.22, 1.19, 1.19, 0xc6c1b2);
  for (const x of [0.8, 3.36, 8.76]) column(f, x, 0.95, 0.11, 2.7, 0xc2bcac);
  const boards = [
    [3.5, 'Constitution - Tribune', ['Constitution - Tribune', '', BLACKLETTER, 0.86, 0.52, '#23211f']],
    [6.33, 'SIGNS', ['SIGNS', 'bold', SANS, 0.98, 0.54, '#c9cbbf', '#5a5d58']],
  ];
  for (const [i, [x, text, line]] of boards.entries()) {
    panel(x, 3.03, 2.45, 0.9, 1.14, 0xf4f3ee);
    if (i) {
      sign(ctx, f.rect(x + 0.07, 3.17, 2.31, 0.58, 1.155), text, lettering(null, line));
      sign(ctx, f.rect(x + 0.6, 3.77, 1.25, 0.14, 1.155), 'SAME DAY', lettering(null, ['SAME DAY', 'bold', SANS, 0.95, 0.55, '#5a5d58']));
    } else {
      sign(ctx, f.rect(x + 0.05, 3.5, 2.35, 0.38, 1.155), text, lettering(null, line));
      sign(ctx, f.rect(x + 0.2, 3.09, 2.05, 0.2, 1.155), 'A product of CherryRoad',
        lettering(null, ['A product of CherryRoad', '', SANS, 0.85, 0.52, '#4d4b48']));
    }
  }
  // Four tenants below, with blinds, blue curtains and paired office lights.
  const tan = 0xc9c4b5;
  lights(ctx, f, 1.1, 0.93, 1.8, 1.4, 0.07, tan, [0, 1], 0.05, 0.05);
  for (let i = 0; i < 9; i++) panel(1.17 + i * 0.187, 0.98, 0.13, 1.28, 0.092, i % 2 ? 0x8d9499 : 0xa2a8ab);
  sign(ctx, f.rect(1.3, 2, 1.4, 0.24, 0.1), 'LIFE COACH', lettering(null, ['LIFE COACH', 'bold', SERIF, 0.95, 0.54, '#17181a']));
  lights(ctx, f, 3.7, 0.95, 2.5, 1.33, 0.07, tan, [0, 0.31, 0.63, 1], 0.06, 0.09);
  for (const [x, w] of [
    [3.78, 0.28],
    [4.12, 0.27],
    [5.33, 0.26],
    [5.66, 0.24],
  ])
    panel(x, 1.02, w, 1.19, 0.095, 0x7f9fb0);
  f.door(4.46, 0.02, 0.86, 2.25, 0.1, 0x2b2d2f);
  lights(ctx, f, 6.62, 1.03, 1.58, 1.28, 0.07, 0xdedcd2, [0, 0.5, 1], 0.08, 0.02);
  f.door(9.02, 0.02, 0.95, 2.3, 0.09, tan);
  lights(ctx, f, 10.62, 0.98, 0.92, 1.35, 0.07, tan, [0, 1], 0.07, 0.08);
  // Potted flowers by the post, and the long brick bed of grasses at the kerb.
  pot(ctx, f, 3.75, 1.75, 0.62, [0xc23a35, 0xd4574b]);
  const bed = L * 0.73;
  box(bed, -0.16, 2.5, 0.62, 3.7, 1.15, 0xad624d, M.BRICK, true);
  panel(bed + 0.06, 0.465, 2.38, 0.01, 3.7, 0x484133);
  flowers(ctx, f, bed + 0.1, 2.3, 3.62, 0.95, 0.42, 0.82, 18, [0x8a8f4a, 0x6d7d3a, 0x9c9a5c], null);
  flowers(ctx, f, bed + 0.1, 2.3, 3.66, 0.35, 0.42, 0.42, 12, [0x5b7434, 0x6b7f3a], [0xcf4636, 0xb93430]);
}

// A quarter-round canvas awning. bands are [colour, relative width] repeats.
const AWNING = { top: 4.42, edge: 2.48, out: 1.56 };
const barrelAt = (f, u, t, lift = 0) =>
  f.p(
    u,
    AWNING.edge + (AWNING.top - AWNING.edge + lift) * Math.cos((t * Math.PI) / 2),
    0.08 + (AWNING.out + lift) * Math.sin((t * Math.PI) / 2),
  );
function barrelAwning(f, u0, u1, bands, repeats, under, ends) {
  const steps = 5,
    q = (u, j) => barrelAt(f, u, j / steps);
  const total = bands.reduce((n, [, w]) => n + w, 0) * repeats;
  let u = u0;
  for (let r = 0; r < repeats; r++)
    for (const [c, w] of bands) {
      const v = u + ((u1 - u0) * w) / total;
      for (let j = 0; j < steps; j++) f.face([q(u, j + 1), q(v, j + 1), q(v, j), q(u, j)], c);
      f.panel(u, AWNING.edge - 0.12, v - u, 0.12, AWNING.out + 0.08, c);
      u = v;
    }
  // Scalloped hem and closed ends.
  const n = Math.round((u1 - u0) / 0.26),
    d = AWNING.out + 0.08,
    y = AWNING.edge - 0.12;
  for (let i = 0; i < n; i++) {
    const a = u0 + ((u1 - u0) * i) / n,
      e = u0 + ((u1 - u0) * (i + 1)) / n;
    f.face([f.p(a, y, d), f.p((a + e) / 2, y - 0.07, d), f.p(e, y, d)], bands[0][0]);
  }
  for (const e of ends) {
    const ring = [f.p(e, AWNING.edge, 0.08), ...Array.from({ length: steps + 1 }, (_, j) => q(e, steps - j))];
    f.face(e === u0 ? ring : ring.reverse(), under);
  }
}

// Hood-moulded sash with drawn curtains and a shadowed reveal.
function curtained(ctx, f, x, w, curtain) {
  const stone = 0xe6dcc9,
    { box, panel } = f;
  panel(x - w / 2, 5.28, w, 1.95, 0.045, stone);
  pane(ctx, f, x - w / 2 + 0.08, 5.36, w - 0.16, 1.82, 0.06, 0.02);
  if (curtain) panel(x - w / 2 + 0.15, 5.38, w - 0.27, 1.68, 0.068, curtain);
  box(x - w / 2 - 0.13, 7.23, w + 0.26, 0.13, 0.14, 0.14, stone, ctx.mat.STONE);
  for (const u of [x - w / 2 - 0.13, x + w / 2 + 0.01]) panel(u, 6.86, 0.12, 0.37, 0.1, stone);
}

// Friends Clothing (two parcels of faded brick) and the Boji Stone Cafe (dark
// red brick) share one cornice, one window line and one height.
const upstairs = {
  tailor: [
    [1701.3, 0.86],
    [1699.2, 0.86],
    [1697.05, 0.86],
  ],
  clothing: [
    [1695.2, 0.86],
    [1693.5, 0.86],
    [1691.8, 0.86],
  ],
  cafe: [
    [1690, 0.86],
    [1688.45, 1.08],
    [1686.9, 1.04],
    [1685.3, 1.04],
  ],
};
function clothes(ctx, f, s) {
  const { L, panel, box } = f,
    { top: H, near, mat: M } = ctx,
    at = along(f);
  const cafe = s.front === 'cafe',
    parapet = 10.38,
    chalk = 0xcbc2b6;
  panel(0, 0, L, AWNING.top, 0.03, cafe ? 0x23201d : 0x77736a);
  if (!near) {
    if (!cafe) panel(0, 2.5, L, 1.9, 0.6, 0xb7a884);
    box(0, H - 0.05, L, parapet - H + 0.05, 0.05, 0.36, s.tint);
    return;
  }
  box(0, H - 0.13, L, parapet - H - 0.27, 0.08, 0.42, s.tint, M.VARIEGATED_BRICK);
  // Whitewashed brick cornice over a row of tapered corbels.
  box(0, parapet - 0.42, L, 0.42, 0.17, 0.51, chalk, M.BRICK);
  panel(0, parapet - 0.5, L, 0.08, 0.1, 0x8f8176, M.BRICK);
  const n = Math.round(L / 0.335);
  for (let j = 0; j < n; j++) {
    const x = ((j + 0.5) * L) / n,
      y = parapet - 0.5;
    f.face([f.p(x - 0.05, y - 0.28, 0.09), f.p(x + 0.05, y - 0.28, 0.09), f.p(x + 0.1, y, 0.14), f.p(x - 0.1, y, 0.14)], 0xe2dcd2);
  }
  // Sunk brick panels, outlined by the shadow of their edges.
  const dark = cafe ? 0x4e2620 : 0x7b5748;
  for (const [a, e] of { tailor: [[1701.75, 1696.75]], clothing: [[1695.6, 1691.3]], cafe: [[1690.35, 1689.7], [1689.25, 1684.45]] }[
    s.front
  ]) {
    const u = at(a),
      w = a - e;
    for (const y of [8.03, 8.88]) panel(u, y, w, 0.06, 0.02, dark, M.BRICK);
    for (const x of [u, u + w - 0.05]) panel(x, 8.09, 0.05, 0.79, 0.02, dark, M.BRICK);
  }
  panel(0, 6.86, L, 0.1, 0.03, 0xe6dcc9);
  box(0, 5.09, L, 0.13, 0.12, 0.12, 0xe6dcc9, M.STONE);
  for (const [i, [z, w]] of upstairs[s.front].entries())
    curtained(ctx, f, at(z), w, cafe ? [0xa9adaa, 0x9da3a1, null, 0x959c9c][i] : [0xb9c0bd, 0xb1b9b7, 0xbdc2bd][i]);
  if (cafe) return bojiCafe(ctx, f, s);
  const white = 0xdedcd3,
    riser = 0x98a0a5;
  if (s.front === 'tailor') {
    // Show windows on a pale riser, then the glazed entrance.
    const w = at(1697.75) - 0.1;
    box(0.02, -0.1, w + 0.08, 0.78, 0.16, 0.14, riser);
    lights(ctx, f, 0.1, 0.68, w, 1.8, 0.08, white, [0, 0.31, 0.65, 1], 0.045, 0.02);
    f.door(at(1697.68), 0.02, 0.92, 2.42, 0.1, white);
    lights(ctx, f, at(1696.74), 0.3, 0.3, 2.14, 0.1, white, [0, 1], 0.05, 0.03);
    garment(f, 1.15, 2.05, 0x6d5b52);
    garment(f, 3.25, 2.05, 0x7a3f45);
    barrelAwning(f, 0, L, [[0xbcad8b, 1], [0xb6a785, 1]], 4, 0x6f6752, [0]);
  } else {
    const a = at(1695.95),
      e = at(1691.25);
    lights(ctx, f, 0, 0.3, a - 0.02, 2.14, 0.1, white, [0, 1], 0.05, 0.03);
    box(a, -0.1, 0.2, 2.6, 0.18, 0.16, white);
    box(a + 0.2, -0.1, e - a - 0.2, 0.78, 0.16, 0.14, riser);
    lights(ctx, f, a + 0.22, 0.68, e - a - 0.24, 1.8, 0.08, white, [0, 0.36, 0.67, 0.84, 1], 0.045, 0.02);
    box(e, -0.1, L - e, 2.6, 0.1, 0.08, 0x6b3428, M.BRICK);
    garment(f, a + 0.75, 2.05, 0xd8cdb0);
    garment(f, a + 3.6, 2.05, 0x4f5a66);
    // Dark shrubs on the walk in front of the show window.
    flowers(ctx, f, a - 0.1, 1.5, 1.1, 0.6, -0.05, 0.85, 16, [0x46532d, 0x566032, 0x5a6636], null, 0.27);
    barrelAwning(f, 0, at(1691.15), [[0xbcad8b, 1], [0xb6a785, 1]], 4, 0x6f6752, []);
  }
  // Painted across both parcels: "Friends" over "CLOTHING", centred on the door.
  const [lo, hi, w] = s.front === 'clothing' ? [0.77, 0.5, 2.3] : [0.95, 0.8, 2],
    x = at(1696.95) - w / 2;
  sign(ctx, [barrelAt(f, x, lo, 0.05), barrelAt(f, x + w, lo, 0.05), barrelAt(f, x + w, hi, 0.05), barrelAt(f, x, hi, 0.05)], s.text,
    lettering(null, s.front === 'clothing' ? ['Friends', '', SCRIPT, 0.96, 0.5, '#fbf8ee'] : ['CLOTHING', 'italic bold', SERIF, 0.9, 0.54, '#fbf8ee']));
}

// A coat or dress on a hanger behind the show window.
function garment(f, u, y, dye) {
  const half = [
    [0.05, 0],
    [0.24, -0.09],
    [0.31, -0.42],
    [0.22, -0.44],
    [0.17, -0.27],
    [0.24, -0.98],
  ];
  const outline = [...half.map(([x, h]) => [-x, h]), ...half.reverse()];
  for (let i = 0; i < outline.length; i++) {
    const [a, b] = [outline[i], outline[(i + 1) % outline.length]];
    f.face([[0, -0.3], a, b].map(([x, h]) => f.p(u + x, y + h, 0.115)), dye);
  }
}

// Boji Stone Cafe: a cream door to the flats, then the black shop front. The
// cafe door stays centred on the parcel, where the interior expects it.
function bojiCafe(ctx, f, s) {
  const { L, panel, box } = f,
    { mat: M } = ctx,
    at = along(f);
  const black = 0x1b1a1b,
    cream2 = 0xe9e5d9,
    mid = L / 2;
  panel(0.04, 0, 0.88, 2.44, 0.09, cream2);
  panel(0.4, 1.68, 0.2, 0.3, 0.1, 0x4d4a47);
  box(0.94, -0.1, 0.24, 2.6, 0.16, 0.14, 0x6b3428, M.BRICK);
  box(1.2, -0.1, 0.27, 2.6, 0.2, 0.18, cream2);
  box(L - 0.62, -0.1, 0.62, 2.6, 0.14, 0.12, 0x6b3428, M.BRICK);
  for (const [a, e] of [
    [1.52, mid - 0.56],
    [mid + 0.56, L - 0.66],
  ]) {
    panel(a, 0, e - a, 0.36, 0.09, 0x3a2624);
    lights(ctx, f, a, 0.36, e - a, 2.1, 0.09, black, [0, 1], 0.06, 0.02);
    panel(a + 0.08, 0.46, e - a - 0.16, 0.5, 0.115, 0x5d262a);
  }
  f.door(mid - 0.54, 0.02, 1.08, 2.4, 0.1, 0xb9b3a6);
  sign(ctx, f.rect(1.56, 1.5, mid - 2.16, 0.62, 0.13), 'CAFE',
    lettering(null, ['COFFEEHOUSE', 'bold', SERIF, 0.2, 0.13, '#eee9dd'], ['CAFE', 'bold', SERIF, 0.56, 0.5, '#f5f1e6'],
      ['BOOKSTORE', 'bold', SERIF, 0.2, 0.88, '#eee9dd']));
  // White banner in the third window upstairs.
  const x = at(1686.9);
  sign(ctx, f.rect(x - 0.44, 5.36, 0.88, 1.16, 0.075), s.text,
    lettering('#f6f5f2', ['Boji Stone', 'bold', SERIF, 0.15, 0.3, '#6b5a55'], ['Cafe', 'bold', SERIF, 0.36, 0.58, '#c43a3f']));
  for (const z of [1689.35, 1687.85, 1686.35]) panel(at(z), 7.62, 0.28, 0.28, 0.04, 0xb5564b);
  // Round hanging sign on its bracket, readable from both directions.
  const ring = (side) =>
    Array.from({ length: 8 }, (_, i) =>
      f.p(1.07, 2.02 + 0.24 * Math.sin((i * Math.PI) / 4), 0.5 + side * 0.24 * Math.cos((i * Math.PI) / 4)),
    );
  f.face(ring(1), 0x6a4a33);
  f.face(ring(-1), 0x6a4a33);
  barrelAwning(
    f, at(1691.15), L - 0.05,
    [[0xe4e0d6, 3], [0xa89d8c, 1], [0xd2ccc0, 1], [0xa89d8c, 1]], 7, 0x7a7467, [at(1691.15), L - 0.05],
  );
  pot(ctx, f, 1.95, 1.05, 0.8, [0xd9503c, 0xe37a4c, 0xc43c3a]);
  // The OPEN flag by the kerb.
  const u = at(1686), d = 3.1;
  box(u - 0.02, -0.08, 0.04, 2.35, d, 0.04, 0xd9d6cc, M.PLAIN, true);
  const flag = [f.p(u, 1.15, d), f.p(u + 1.25, 0.95, d + 0.1), f.p(u + 1.25, 1.75, d + 0.1), f.p(u, 2.2, d)];
  const paint = (c, w, h) => {
    for (const [i, tone] of ['#c5342f', '#f4f3ef', '#2b4b93'].entries()) {
      c.fillStyle = tone;
      c.fillRect(0, (h * i) / 3, w, h / 3 + 1);
    }
    lettering(null, ['OPEN', 'bold', SANS, 0.36, 0.52, '#1d1e22'])(c, w, h);
  };
  sign(ctx, flag, 'OPEN', paint);
  sign(ctx, [flag[1], flag[0], flag[3], flag[2]], 'OPEN', paint);
}

// Shed awning with a scalloped hem. Dark stripes lie on one pale sheet.
function shedAwning(f, u0, u1, [top, edge, out], sheet, stripe, count) {
  const w = u1 - u0,
    hem = 0.16;
  const slope = (a, e, lift, c) =>
    f.face([f.p(a, edge, out + lift), f.p(e, edge, out + lift), f.p(e, top, 0.08 + lift), f.p(a, top, 0.08 + lift)], c);
  slope(u0, u1, 0, sheet);
  f.panel(u0, edge - hem, w, hem, out, sheet);
  for (let i = 0; i < count; i++) {
    const a = u0 + (w * i) / count;
    if (stripe) {
      slope(a, a + (w / count) * 0.5, 0.012, stripe);
      f.panel(a, edge - hem, (w / count) * 0.5, hem, out + 0.012, stripe);
    } else f.face([f.p(a, edge - hem, out), f.p(a + w / count / 2, edge - hem - 0.07, out), f.p(a + w / count, edge - hem, out)], sheet);
  }
  for (const u of [u0, u1]) {
    const end = [f.p(u, edge, 0.08), f.p(u, edge, out), f.p(u, top, 0.08)];
    f.face(u === u0 ? end : end.reverse(), stripe ?? sheet);
  }
}

// Round-headed sash with a painted hood: white band between black lines, label
// stops at the springing and a keystone.
function roundWindow(ctx, f, x, key, seed) {
  const N = 10,
    r = 0.5,
    sill = 5.02,
    spring = 6.86;
  const arc = (i, t, d) => f.p(x + t * Math.cos((i * Math.PI) / N), spring + t * Math.sin((i * Math.PI) / N), d);
  const disc = (t, d, y0, c, m) => {
    const pts = [f.p(x - t, y0, d), f.p(x + t, y0, d), ...Array.from({ length: N + 1 }, (_, i) => arc(i, t, d))];
    const uv = pts.map(([, y, z]) => [(f.p(x - t, 0, 0)[2] - z) / (2 * t), (y - pts[0][1]) / (pts[7][1] - pts[0][1])]);
    ctx.buf.face(pts, c, m, uv);
  };
  const black = ink3,
    paint = [0.83, 0.83, 0.82],
    M = ctx.mat;
  for (const [a, e, d, c] of [
    [r + 0.04, r + 0.3, 0.06, 0x2b2c2f],
    [r + 0.09, r + 0.26, 0.075, 0xf0efec],
  ])
    for (let i = 0; i < N; i++) f.face([arc(i, a, d), arc(i, e, d), arc(i + 1, e, d), arc(i + 1, a, d)], c);
  for (const side of [-1, 1]) {
    const u = x + side * (r + 0.17) - 0.16;
    f.panel(u, spring - 0.24, 0.32, 0.26, 0.065, 0x2b2c2f);
    f.panel(u + 0.04, spring - 0.2, 0.24, 0.18, 0.08, 0xf0efec);
  }
  const wedge = (t, y0, y1, d, c) =>
    f.face([f.p(x - t * 0.7, y0, d), f.p(x + t * 0.7, y0, d), f.p(x + t, y1, d), f.p(x - t, y1, d)], c);
  wedge(0.17, spring + r + 0.02, spring + r + 0.38, 0.09, 0x2b2c2f);
  wedge(0.13, spring + r + 0.05, spring + r + 0.35, 0.1, key);
  disc(r + 0.05, 0.05, sill, black, M.PLAIN);
  disc(r, 0.085, sill, paint, M.PLAIN);
  disc(r - 0.09, 0.1, sill + 0.09, [0, 0, seed], M.GLASS);
  f.panel(x - r + 0.05, spring - 0.05, 2 * r - 0.1, 0.09, 0.115, 0xeeeeeb);
  f.panel(x - r + 0.05, 5.86, 2 * r - 0.1, 0.05, 0.115, 0xeeeeeb);
}
const ink3 = [0.025, 0.026, 0.03];

// The white building: Family Affair Creations and Lauhoff Jewelry behind one
// painted front with seven round-headed windows.
function merchant(ctx, f, s) {
  if (s.front === 'hartman') return hartman(ctx, f, s);
  const { L, box, panel } = f,
    { near, top: H, mat: M } = ctx;
  const craft = s.front === 'family',
    coal = 0x34363a,
    white = 0xf6f6f4,
    top = craft ? 8.98 : 8.45;
  panel(0, 0, L, H, 0.03, white, M.STUCCO);
  if (!near) {
    panel(0.2, 0.3, L - 0.4, 2.9, 0.07, craft ? 0x55565a : 0x77776a);
    box(0, H - 0.1, L, top - H + 0.1, 0.12, 0.4, craft ? 0x55585c : white);
    return;
  }
  // Four windows on the south parcel and three on the north, evenly read.
  const xs = craft ? [0.92, 2.5, 4.1, 5.68] : [1.4, 3.15, 4.9];
  for (const [i, x] of xs.entries())
    roundWindow(ctx, f, x, craft ? 0xc9929b : 0xf0efec, craft && i < 3 ? 0.05 + i * 0.002 : 0.02 + i * 0.002);
  if (craft) for (const x of xs.slice(0, 3)) for (const u of [x - 0.38, x + 0.03]) panel(u, 5.95, 0.35, 0.82, 0.108, 0xdcddd8);
  const shop = 2.62;
  if (craft) {
    // Slate pent roof, white fascia and black corbels tipped with pink.
    box(0, H - 0.13, L, 0.25, 0.3, 0.6, white);
    f.face([f.p(0, H + 0.12, 0.36), f.p(L, H + 0.12, 0.36), f.p(L, top, 0.02), f.p(0, top, 0.02)], 0x55585c, M.SHINGLE, L, 0.5);
    f.face([f.p(L, H + 0.12, 0.36), f.p(L, H + 0.12, -0.3), f.p(L, top, 0.02)], 0x55585c);
    f.face([f.p(0, top, 0.02), f.p(L, top, 0.02), f.p(L, H + 0.12, -0.3), f.p(0, H + 0.12, -0.3)], 0x55585c, M.SHINGLE, L, 0.5);
    const n = 20;
    for (let j = 0; j < n; j++) {
      const x = ((j + 0.5) * L) / n;
      f.face([f.p(x - 0.03, 8.2, 0.05), f.p(x + 0.03, 8.2, 0.05), f.p(x + 0.09, H - 0.13, 0.22), f.p(x - 0.09, H - 0.13, 0.22)], coal);
      panel(x - 0.04, 8.13, 0.08, 0.1, 0.07, 0xc9929b);
    }
    box(0, 4.83, L, 0.16, 0.11, 0.1, coal);
  } else {
    box(0, H - 0.12, L, top - H + 0.12, 0.08, 0.4, white, M.STUCCO);
    box(0, H, 0.62, 0.52, 0.085, 0.38, white, M.STUCCO);
    panel(0.62, top - 0.05, L - 0.62, 0.05, 0.095, coal);
    panel(0.3, 4.92, L - 0.6, 0.05, 0.045, coal);
  }
  // Toothed black quoins at the two outer corners.
  for (let j = 0; j < 12; j++) panel(craft ? 0.02 : L - 0.14, 5.06 + j * 0.27, 0.12, 0.14, 0.045, coal);
  if (craft) {
    // Black-framed show window with the shop's name on the glass, then the door.
    panel(0.28, 0.1, 4.55, 2.2, 0.05, 0x1c1c1e);
    lights(ctx, f, 0.36, 0.42, 4.4, 1.84, 0.07, 0x1c1c1e, [0, 0.15, 0.62, 1], 0.05, 0.02);
    const shelf = [0xc65f2e, 0x5d4a86, 0xb8955a, 0x4f7a5b, 0xd9cfae, 0xa8433b];
    for (let j = 0; j < 9; j++) {
      const w = 0.24 + 0.07 * (j % 3);
      panel(0.52 + j * 0.45, 0.48, w, 0.24 + 0.17 * ((j * 5) % 4), 0.1, shelf[j % 6]);
    }
    sign(ctx, f.rect(3.05, 1.22, 1.6, 0.68, 0.112), s.text,
      lettering(null, ['Family Affair', 'bold', SERIF, 0.32, 0.18, '#f4f2ea'], ['Creations', 'bold', SERIF, 0.32, 0.52, '#f4f2ea'],
        ['Crafts & Collectibles', '', SERIF, 0.2, 0.83, '#f4f2ea']));
    f.door(5.3, 0.03, 0.88, 2.25, 0.07, 0x55565a);
    shedAwning(f, 0.02, L - 0.02, [3.32, 2.22, 1.42], white, 0x26272b, 26);
    return;
  }
  // Jeweller: pier with a plaque, one wide window on a grey riser.
  panel(0.34, 1.62, 0.22, 0.3, 0.05, 0x4a4b4e);
  panel(0.86, 0.06, 5, 0.34, 0.06, 0x8f9091);
  lights(ctx, f, 0.86, 0.4, 5, 1.85, 0.07, 0xd8d6cf, [0, 0.48, 1], 0.06, 0.02);
  for (let j = 0; j < 10; j++) panel(3.42 + j * 0.24, 0.5, 0.15, 1.65, 0.1, j % 2 ? 0x8a765c : 0x9c886a);
  for (let j = 0; j < 5; j++) panel(1.1 + j * 0.45, 0.5, 0.28, 0.2 + 0.1 * (j % 3), 0.1, [0xc9a24d, 0x6b5647, 0xd8cfb8][j % 3]);
  shedAwning(f, 0.02, L - 0.02, [3.32, 2.22, 1.42], 0x8b8b73, null, 24);
  const board = [1.62, 3.62, 3.4, 0.86];
  box(board[0] - 0.05, board[1] - 0.05, board[2] + 0.1, board[3] + 0.1, 0.1, 0.07, 0xdcdcd8);
  panel(...board, 0.11, 0x57585b);
  sign(ctx, f.rect(board[0] + 0.3, board[1] + 0.42, 2.8, 0.4, 0.125), s.text, lettering(null, ['LAUHOFF', 'bold', SERIF, 0.98, 0.54, '#f7f6f2']));
  sign(ctx, f.rect(board[0] + 0.6, board[1] + 0.03, 2.3, 0.42, 0.125), 'Jewelry', lettering(null, ['Jewelry', 'bold', SCRIPT, 0.9, 0.5, '#f7f6f2']));
  // Scrolled ironwork along the top of the board.
  for (let j = 0; j < 7; j++) {
    const x = board[0] + 0.35 + j * 0.45,
      y = 4.68;
    f.face([f.p(x - 0.2, y, 0.12), f.p(x, y - 0.09, 0.12), f.p(x + 0.2, y, 0.12), f.p(x, y + 0.11, 0.12)], coal);
    panel(x - 0.05, y - 0.02, 0.1, 0.06, 0.13, white);
  }
  const red = [0xc65a4c, 0xd98a72, 0xa94a40];
  pot(ctx, f, 0.1, 1.2, 0.85, red);
  pot(ctx, f, L - 0.25, 1.6, 0.8, red);
}

// The Hartman building: grey painted brick in three bays between panelled
// piers, with tall windows under white hoods.
const hartmanGrey = 0x929397,
  hartmanTrim = 0xe2e3e4;
function hartman(ctx, f, s) {
  const { L, box, panel } = f,
    { near, top: H, mat: M } = ctx;
  const top = 11.05;
  panel(0, 0, L, H, 0.03, hartmanGrey, near ? M.BRICK : M.PLAIN);
  if (!near) {
    panel(0.3, 0.2, L - 0.6, 2.7, 0.06, 0x3a3b3f);
    box(0, H - 0.1, L, top - H + 0.1, 0.1, 0.4, hartmanTrim);
    return;
  }
  box(0, H - 0.12, L, top - H + 0.02, 0.08, 0.45, 0x77787c);
  box(0, top - 0.1, L, 0.1, 0.12, 0.5, hartmanTrim);
  // Two bands with dentils under the name panel, the sill and the hood line.
  for (const [y, h, d] of [
    [9.98, 0.18, 0.16],
    [9.28, 0.16, 0.18],
    [4.98, 0.14, 0.13],
  ])
    box(0, y, L, h, d, d - 0.02, hartmanTrim);
  for (const [y, h] of [
    [9.66, 0.32],
    [9.08, 0.2],
  ])
    for (let j = 0; j < 21; j++) panel(0.12 + j * 0.284, y, 0.15, h, 0.1, hartmanTrim);
  const piers = [0.02, 1.93, 3.87, L - 0.34];
  for (const x of piers) {
    box(x, 4.75, 0.32, 6.4, 0.22, 0.2, hartmanGrey);
    box(x - 0.04, 11.05, 0.4, 0.14, 0.3, 0.6, hartmanTrim);
    panel(x + 0.09, 5.4, 0.14, 2.2, 0.235, hartmanTrim);
    for (const [y, h] of [
      [4.75, 0.36],
      [7.72, 0.22],
      [9.2, 0.3],
    ])
      panel(x - 0.03, y, 0.38, h, 0.245, hartmanTrim);
  }
  for (const x of [1.14, 3.06, 5]) {
    // Tall sash, stone imposts and a peaked hood around a large keystone.
    const w = 0.92,
      y = 5.12;
    const p = (u, v, d) => f.p(x + u, v, d);
    f.face(
      [p(-0.46, y, 0.05), p(0.46, y, 0.05), p(0.46, 7.75, 0.05), p(0.25, 8, 0.05), p(-0.25, 8, 0.05), p(-0.46, 7.75, 0.05)],
      0x35373b,
    );
    pane(ctx, f, x - w / 2 + 0.07, y + 0.06, w - 0.14, 1.35, 0.07, 0.02);
    pane(ctx, f, x - w / 2 + 0.07, y + 1.49, w - 0.14, 1.2, 0.07, 0.021);
    for (const u of [-0.7, 0.44]) panel(x + u, 7.62, 0.26, 0.3, 0.16, hartmanTrim);
    for (const side of [-1, 1]) {
      const v = [p(side * 0.7, 7.92, 0.17), p(side * 0.44, 7.76, 0.17), p(side * 0.2, 8.02, 0.17), p(side * 0.17, 8.52, 0.17), p(side * 0.4, 8.42, 0.17)];
      f.face(side < 0 ? v : v.reverse(), hartmanTrim);
    }
    f.face([p(-0.14, 7.95, 0.2), p(0.14, 7.95, 0.2), p(0.24, 8.66, 0.2), p(-0.24, 8.66, 0.2)], 0xe7e8e8);
    box(x - 0.3, 8.66, 0.6, 0.11, 0.24, 0.2, hartmanTrim);
  }
  sign(ctx, f.rect(2.26, 10.5, 1.6, 0.36, 0.09), 'HARTMAN', lettering(null, ['HARTMAN', 'bold', SERIF, 0.98, 0.54, '#f4f5f5']));
  // Black board with gilt letters, gooseneck lamps above it.
  box(0.5, 3.24, L - 1, 0.62, 0.12, 0.09, 0x2c2a29);
  sign(ctx, f.rect(0.62, 3.29, L - 1.24, 0.52, 0.135), s.text, lettering(null, [s.text, 'bold', SERIF, 0.8, 0.54, '#d8b978']));
  for (const x of [1.4, 3.06, 4.72]) {
    f.face([f.p(x - 0.02, 4.3, 0.05), f.p(x + 0.02, 4.3, 0.05), f.p(x + 0.02, 4.36, 0.62), f.p(x - 0.02, 4.36, 0.62)], 0x2c2a29);
    f.face([f.p(x - 0.13, 4.13, 0.68), f.p(x + 0.13, 4.13, 0.68), f.p(x + 0.05, 4.36, 0.6), f.p(x - 0.05, 4.36, 0.6)], 0x2c2a29);
  }
  // Entrance under a white lintel, one shop window each side.
  box(1.3, 2.86, 2.1, 0.16, 0.12, 0.1, hartmanTrim);
  panel(1.4, 0, 1.9, 2.86, 0.05, 0x3a3b3f);
  f.door(1.46, 0.02, 0.98, 2.45, 0.07, 0x4c4d51);
  lights(ctx, f, 2.5, 0.7, 0.78, 2.05, 0.07, 0x4c4d51, [0, 1], 0.06, 0.03);
  lights(ctx, f, 0.52, 0.85, 0.62, 1.55, 0.06, hartmanTrim, [0, 1], 0.06, 0.02);
  lights(ctx, f, 3.85, 0.85, 1.7, 1.75, 0.06, hartmanTrim, [0, 0.5, 1], 0.06, 0.08);
}

// Chillicothe State Bank: one long front of pale brick over three parcels. The
// bays do not line up with the parcel lines, so they are placed by map z.
const bankStone = 0xe5dac6,
  maroon = 0x65302f;
const triple = [0, 0.29, 0.71, 1],
  quintuple = [0, 0.17, 0.34, 0.66, 0.83, 1];
// Lower and upper windows of one bay. Side lights are sashes with a pale rail.
function bankBay(ctx, g, u, w, cuts, entry) {
  const n = cuts.length - 1;
  for (const [y, h, rail] of [
    [0.55, 2.85, 1.38],
    [5.15, 2.42, 1.17],
  ]) {
    if (entry && y < 1) continue;
    lights(ctx, g, u, y, w, h, 0.05, maroon, cuts, 0.13, 0.02);
    for (let i = 0; i < n; i++) if (i !== (n - 1) / 2)
      g.panel(u + cuts[i] * w + 0.065, y + rail, (cuts[i + 1] - cuts[i]) * w - 0.13, 0.055, 0.08, 0xded9cf);
  }
  g.panel(u, 3.42, w, 0.58, 0.05, maroon);
  const k = Math.round(w / 0.44);
  pane(ctx, g, u + 0.06, 3.5, w - 0.12, 0.42, 0.068, 0.02);
  for (let i = 1; i < k; i++) g.panel(u + (w * i) / k - 0.03, 3.5, 0.06, 0.42, 0.08, maroon);
}
function bankFace(ctx, f, s, elevation) {
  const { box, panel } = f,
    { near, top: H, mat: M } = ctx,
    at = along(f);
  const coping = 10.42;
  const end = s.front === 'corner';
  // [south end, north end] of the piece of the front drawn with each parcel.
  const [from, to] = { corner: [1725.11, 1713.9], middle: [1713.9, 1708.24], north: [1708.24, 1702] }[s.front];
  const bays = { corner: [[1724.25, 1721.25], [1720.75, 1717.5], [1717.05, 1714.2]], middle: [[1713.55, 1708.55]], north: [[1706.75, 1702.35]] }[
    s.front
  ];
  const u0 = at(from),
    W = from - to;
  const flank = end ? elevation(ctx, ctx.b.poly[2], ctx.b.poly[3]) : null;
  if (!near) {
    const a = at(bays[0][0]),
      w = at(bays.at(-1)[1]) - a;
    for (const [y, h] of [
      [0.55, 3.4],
      [5.15, 2.42],
    ])
      panel(a, y, w, h, 0.05, 0x3b3335);
    box(u0, H - 0.05, W, coping - H + 0.05, 0.1, 0.4, bankStone);
    if (!end) return;
    for (const z of [1721.2, 1717.5]) panel(at(z), 0, 0.45, 8, 0.07, s.tint);
    for (let j = 0; j < 7; j++) {
      const d = flank.L / 7;
      for (const y of [0.55, 5.15]) flank.panel((j + 0.235) * d, y, d * 0.53, 2.6, 0.05, 0x3b3335);
    }
    flank.box(0, H - 0.05, flank.L, coping - H + 0.05, 0.1, 0.4, bankStone);
    return;
  }
  const skin = (g, a, w, step) => {
    // Plain brick field, stone plinth and strings, blind arcade and coping.
    g.panel(a, 0, w, H, 0.03, s.tint, M.BRICK);
    g.box(a, -0.35, w, 0.85, 0.14, 0.12, 0xcfc3ad, M.STONE);
    for (const [y, h, d] of [
      [4, 0.15, 0.11],
      [5.02, 0.13, 0.17],
      [8.88, 0.16, 0.18],
    ])
      g.box(a, y, w, h, d, d - 0.02, bankStone, M.STONE);
    g.box(a, 9.04, w, coping - 9.2, 0.08, 0.42, s.tint, M.BRICK);
    g.box(a, coping - 0.16, w, 0.16, 0.16, 0.56, bankStone, M.STONE);
    for (let u = a + 0.75; u < a + w - 0.35; u += step) g.panel(u, 9.14, step * 0.52, 0.68, 0.092, 0x6f5b45);
  };
  skin(f, u0, W, 0.29);
  for (const [i, [a, e]] of bays.entries()) {
    const entry = end && i === 1;
    bankBay(ctx, f, at(a), a - e, a - e > 4 ? quintuple : triple, entry);
    for (let u = at(a) + 0.06; u < at(e) - 0.1; u += 0.27) panel(u, 4.78, 0.12, 0.24, 0.1, bankStone);
  }
  // Stone lintels with a raised, splayed centre and a keystone.
  for (const [a, e, c, r] of { corner: [[1724.7, 1713.9, 1719.15, 1.95]], middle: [[1713.9, 1708.25, 1711.05, 1.35]], north: [[1707.1, 1702.05, 1704.55, 1.35]] }[
    s.front
  ]) {
    box(at(a), 7.57, a - e, 0.32, 0.17, 0.14, bankStone, M.STONE);
    f.face([f.p(at(c) - r, 7.88, 0.16), f.p(at(c) + r, 7.88, 0.16), f.p(at(c) + r * 0.72, 8.2, 0.16), f.p(at(c) - r * 0.72, 8.2, 0.16)], bankStone, M.STONE, 2 * r, 0.32);
    f.face([f.p(at(c) - 0.12, 7.57, 0.2), f.p(at(c) + 0.12, 7.57, 0.2), f.p(at(c) + 0.17, 8.3, 0.2), f.p(at(c) - 0.17, 8.3, 0.2)], 0xf0e8d9);
  }
  // Brick piers between the bays; the slimmer pair beside the entrance is stone.
  for (const [a, e, c] of {
    corner: [[1725.11, 1724.3, s.tint], [1721.22, 1720.78, 0xdccaa9], [1717.48, 1717.07, 0xdccaa9], [1714.2, 1713.9, s.tint]],
    middle: [[1713.9, 1713.58, s.tint], [1708.52, 1708.24, s.tint]],
    north: [[1708.24, 1706.8, s.tint], [1702.32, 1702, s.tint]],
  }[s.front])
    box(at(a), -0.3, a - e, 7.87, 0.15, 0.13, c, c === s.tint ? M.BRICK : M.STUCCO);
  // Pale quoins up the sides of the wide upper windows.
  for (const z of { corner: [1724.42, 1714.27], middle: [1713.72, 1708.6], north: [1706.92, 1702.42] }[s.front])
    panel(at(z), 5.15, 0.15, 2.42, 0.165, bankStone, M.STONE);
  // Raised coping blocks at the pier lines, each sweeping down in a curve.
  for (const [a, e, left, right] of { corner: [[1725.11, 1724.5, 0, 1]], middle: [[1714.6, 1713.15, 1, 1], [1709.05, 1707.6, 1, 1]], north: [[1702.55, 1702, 1, 0]] }[
    s.front
  ]) {
    const u = at(a),
      w = a - e;
    box(u, coping, w, 0.42, 0.06, 0.46, s.tint, M.BRICK);
    box(u - 0.05, coping + 0.4, w + 0.1, 0.14, 0.18, 0.6, bankStone, M.STONE);
    for (const [on, x, side] of [
      [left, u, -1],
      [right, u + w, 1],
    ]) {
      if (!on) continue;
      const curve = (i, d) => f.p(x + side * i * 0.15, coping + [0.5, 0.2, 0.05, 0][i], d);
      for (let i = 0; i < 3; i++) {
        const [near0, near1, far0, far1] = [curve(i, 0.12), curve(i + 1, 0.12), curve(i, -0.36), curve(i + 1, -0.36)];
        const foot = (j) => f.p(x + side * j * 0.15, coping - 0.02, 0.12);
        f.face([foot(i), foot(i + 1), near1, near0], bankStone);
        f.face([near0, near1, far1, far0], bankStone);
      }
    }
  }
  if (!end) {
    const [a, e] = bays[0];
    if (s.front === 'north') {
      // Plain white service door in the wide pier.
      box(at(1707.95), 0.06, 0.95, 2.2, 0.17, 0.03, 0xe9e6db);
      panel(at(1707.13), 1.02, 0.06, 0.16, 0.18, 0x77736a);
    }
    sign(ctx, f.rect(at((a + e) / 2) - 0.62, 1.62, 1.24, 0.17, 0.085), s.text, lettering(null, [s.text, 'bold', SERIF, 0.9, 0.54, '#e9e4d6']));
    return;
  }
  // South side: seven narrower bays under the same strings.
  skin(flank, 0, flank.L, 0.42);
  for (let j = 0; j < 7; j++) {
    const d = flank.L / 7,
      w = d * 0.53,
      u = (j + 0.5) * d - w / 2;
    for (const [y, h] of [
      [0.55, 3.4],
      [5.15, 2.42],
    ]) {
      lights(ctx, flank, u, y, w, h, 0.05, maroon, triple, 0.13, 0.02);
      flank.box(u - 0.11, y + h, w + 0.22, 0.24, 0.17, 0.14, bankStone, M.STONE);
    }
    flank.box((j ? j * d : 0) - (j ? 0.2 : 0), -0.3, 0.4, 7.87, 0.15, 0.13, s.tint, M.BRICK);
  }
  // Entrance bay: side light, glazed double door and a stone return.
  const [a] = bays[1],
    u = at(a);
  panel(u, 0, 3.25, 3.42, 0.05, maroon);
  pane(ctx, f, u + 0.1, 0.5, 0.95, 2.8, 0.07, 0.02);
  for (const x of [u + 1.2, u + 1.96]) f.door(x, 0.02, 0.76, 2.42, 0.07, 0xc9c6bd);
  pane(ctx, f, u + 1.2, 2.56, 1.52, 0.74, 0.07, 0.025);
  panel(u + 2.8, 0, 0.45, 3.42, 0.075, 0xd9c6a4, M.STUCCO);
  // Flat maroon canopy hung on two rods, lettered on its three open sides.
  const x0 = at(1721.1),
    w = 4,
    out = 2.05,
    y = 3.08,
    h = 0.46;
  box(x0, y, w, h, out, out - 0.1, 0x7b3231, M.PLAIN, true);
  sign(ctx, f.rect(x0 + 0.12, y + 0.04, w - 0.24, h - 0.08, out + 0.015), s.text, lettering(null, [s.text, 'bold', SERIF, 0.72, 0.54, '#f3eadb']));
  for (const north of [false, true]) {
    const x = north ? x0 + w : x0,
      [p, q] = north ? [f.p(x, 0, out), f.p(x, 0, 0.1)] : [f.p(x, 0, 0.1), f.p(x, 0, out)];
    const face = elevation(ctx, [p[0], p[2]], [q[0], q[2]]);
    sign(ctx, face.rect(0.1, y + 0.04, face.L - 0.2, h - 0.08, 0.015), 'STATE BANK', lettering(null, ['STATE BANK', 'bold', SERIF, 0.72, 0.54, '#f3eadb']));
    f.face([f.p(x, y + h, out - 0.1), f.p(x + 0.05, y + h, out - 0.1), f.p(x + 0.05, 4.95, 0.12), f.p(x, 4.95, 0.12)], 0x3a2f2e);
  }
}

export function buildCourtRow(ctx, front, s, elevation) {
  if (s.front.startsWith('five')) fiveHundred(ctx, front, s);
  else if (s.front === 'press') office(ctx, front, s);
  else if (['cafe', 'clothing', 'tailor'].includes(s.front)) clothes(ctx, front, s);
  else if (['north', 'middle', 'corner'].includes(s.front)) bankFace(ctx, front, s, elevation);
  else {
    merchant(ctx, front, s);
    if (s.front === 'hartman' && ctx.near) {
      hartmanReturn(ctx, elevation(ctx, ctx.b.poly[2], ctx.b.poly[1]));
      // Pale party wall standing above the jeweller's roof.
      const south = elevation(ctx, ctx.b.poly[0], ctx.b.poly[3]);
      south.panel(0, 8, south.L, ctx.top - 8.03, 0.02, 0xc9c9c8, ctx.mat.STUCCO);
    }
  }
}

// The stone arch, its concentric voussoirs and the divided fanlight have
// different radii. Centre all three on the actual width of this parcel.
function commerceCenter(ctx, f, s) {
  const { near, top: H, mat: M } = ctx,
    { L, p, face, panel, box, label } = f;
  const sandstone = 0xe4d3b8,
    mortar = 0xb29d7d,
    wood = 0x743e2e;
  const mid = L / 2,
    spring = 7.08,
    radius = mid - 1.21,
    peak = H + 1.57;
  const arc = (i, r, d) => p(mid + r * Math.cos((i * Math.PI) / 24), spring + r * Math.sin((i * Math.PI) / 24), d);
  panel(0, 0, L, H, 0.05, mortar, M.STONE);
  face([p(0, H - 0.02, 0.12), p(L, H - 0.02, 0.12), p(mid, peak, 0.12)], sandstone, M.STONE, L, 1.57);
  panel(1.21, 4.23, 2 * radius, spring - 4.22, 0.11, ink);
  panel(0.53, 0.29, L - 1.06, 2.31, 0.09, ink);
  if (!near) return;
  // Project each course separately with alternating corner returns.
  for (let j = 0; j < 15; j++) {
    const y = 3.94 + 0.4 * j;
    box(0.24, y, L - 0.48, 0.38, 0.102, 0.1, j % 3 ? 0xdac9ad : 0xd6c3a5, M.STONE);
    const w = j % 2 ? 0.48 : 0.6;
    for (const x of [0.06, L - 0.06 - w]) box(x, y, w, 0.372, 0.38, 0.36, sandstone, M.STONE);
  }
  for (const x of [0.13, L - 0.63]) {
    box(x, -0.08, 0.5, 4.02, 0.37, 0.36, sandstone, M.STONE);
    box(x - 0.06, 0, 0.62, 0.55, 0.44, 0.4, mortar, M.STONE);
    box(x - 0.065, 9.66, 0.63, 0.43, 0.49, 0.46, sandstone, M.STONE);
  }
  // Dark oak sashes with the central pair raised above the sidelights.
  const cols = [1.21, mid - 0.79, mid + 0.79, L - 1.21];
  for (let i = 0; i < 3; i++) {
    const x = cols[i],
      w = cols[i + 1] - x;
    f.window(x, 4.18, w, spring - 4.18, 0.155, wood, 1, 1, 0.25 + i * 0.065);
    box(x - 0.047, 4.2, 0.104, spring - 4.2, 0.264, 0.13, wood);
  }
  for (let i = 0; i < 24; i++) {
    face([p(mid, spring, 0.151), arc(i, radius, 0.151), arc(i + 1, radius, 0.151)], i % 2 ? 0x415a81 : 0x617595);
    for (const [r, t, c, d] of [
      [radius - 0.11, radius, wood, 0.22],
      [radius, radius + 0.38, i % 2 ? 0xe6d6b9 : 0xd5c1a5, 0.27],
      [radius + 0.38, radius + 0.45, mortar, 0.28],
    ]) {
      face([arc(i, r, d), arc(i, t, d), arc(i + 1, t, d), arc(i + 1, r, d)], c);
    }
    if (i % 2 === 1) face([arc(i - 0.055, radius, 0.2), arc(i + 0.055, radius, 0.2), p(mid, spring, 0.2)], 0x978252);
  }
  for (const x of [mid - 0.79, mid + 0.79])
    box(x - 0.062, spring - 0.03, 0.124, Math.sqrt((radius - 0.04) ** 2 - 0.79 ** 2), 0.266, 0.125, wood);
  for (const x of [mid - 1.23, mid, mid + 1.23]) {
    const y = spring + (x === mid ? 0.89 : 0.52),
      r = x === mid ? 0.47 : 0.31;
    for (const [k, c] of [
      [1, 0xe3c484],
      [0.71, 0x38739c],
      [0.33, 0xeed696],
    ]) {
      const a = r * k,
        d = 0.227 + (1 - k) * 0.02;
      face([p(x - a, y, d), p(x, y - a, d), p(x + a, y, d), p(x, y + a, d)], c);
    }
  }
  box(1.17, spring - 0.08, L - 2.34, 0.12, 0.267, 0.13, wood);
  box(0.82, 4.06, L - 1.64, 0.17, 0.36, 0.36, sandstone, M.STONE);
  for (const y of [3.82, H - 0.29, H - 0.11]) box(0.035, y, L - 0.07, 0.14, 0.46, 0.42, sandstone, M.STONE);
  for (let i = 0; i < 16; i++) box(0.51 + (i * (L - 1)) / 16, H - 0.54, 0.135, 0.27, 0.352, 0.33, sandstone);
  for (const x of [0, L]) {
    const a = p(x, H, 0.49),
      b = p(mid, peak, 0.49),
      c = p(mid, peak + 0.14, 0.49),
      d = p(x, H + 0.14, 0.49);
    face(x ? [b, a, d, c] : [a, b, c, d], sandstone);
    const e = p(mid, peak + 0.14, 0.02),
      g = p(x, H + 0.14, 0.02);
    face(x ? [c, d, g, e] : [d, c, e, g], mortar);
    // Close the soffit from below, including the return to the gable.
    const inner = p(x, H, 0.1),
      ridge = p(mid, peak, 0.1);
    face(x ? [b, ridge, inner, a] : [a, inner, ridge, b], mortar);
  }
  label(mid - 0.82, H + 0.38, 1.64, 0.47, 0.154, '1888', '#8e7657');
  box(0.41, 2.6, L - 0.82, 1.16, 0.36, 0.35, 0xb49d79);
  panel(0.51, 2.69, L - 1.02, 0.98, 0.37, 0xf2e9d8);
  label(0.61, 3.06, L - 1.22, 0.493, 0.385, s.text, '#563628');
  label(1.45, 2.776, L - 2.9, 0.25, 0.387, 'WASHINGTON STREET', '#563628');
  display(f, 0.63, 0.27, L - 2.64, 2.31, wood, 3, 0.19, 0.14);
  f.door(L - 1.99, 0.03, 1.32, 2.53, 0.14, wood);
}

// Small ornamental metal hoods, corbels and the date tablet above the
// antique mall. The paired shop windows flank a recessed central entrance.
function antiqueMall(ctx, f, s) {
  const { L, panel, box, label } = f,
    { mat: M, top: H } = ctx;
  const sage = 0x83917d,
    red = 0x853235,
    linen = 0xf4ead9;
  panel(0, 0.05, L, 4, 0.075, red);
  panel(0.16, 0.39, L - 0.32, 2.18, 0.09, ink);
  box(0.01, H - 0.19, L - 0.02, 0.21, 0.4, 0.42, cream);
  if (!ctx.near) return;
  for (const u of [0.19, L * 0.5 + 0.91]) {
    const w = L * 0.5 - 1.1;
    display(f, u, 0.44, w, 2.21, sage, 3, 0.25, 0.13);
    f.awning(u - 0.045, 2.29, w + 0.09, 0x9e2639);
    box(u, 0.16, w, 0.31, 0.21, 0.19, sage, M.WOOD);
    for (let i = 0; i < 7; i++) {
      const x = u + 0.19 + (i * (w - 0.38)) / 7,
        h = 0.32 + 0.32 * Math.abs(Math.sin(i * 13.9));
      panel(x, 0.53, 0.37, h, 0.181, [0x826653, 0xce9c78, 0x78816a, 0xb29f8d][i % 4]);
      panel(x - 0.04, 0.53 + h, 0.45, 0.065, 0.185, cream);
    }
  }
  panel(L / 2 - 0.91, 0.03, 1.82, 2.93, 0.089, ink);
  f.door(L / 2 - 0.687, 0.03, 1.374, 2.69, 0.13, sage);
  for (const u of [0, L / 2 - 0.989, L / 2 + 0.79, L - 0.2]) box(u, -0.08, 0.2, 3.06, 0.342, 0.33, sage);
  box(0.04, 2.9, L - 0.08, 1.13, 0.22, 0.218, red);
  panel(1.37, 2.99, L - 2.74, 0.98, 0.246, linen);
  label(1.46, 3.4, L - 2.92, 0.516, 0.259, s.text, '#842839');
  label(2.04, 3.053, L - 4.08, 0.318, 0.259, 'CRAFT & ANTIQUE MALL', '#393934');
  for (const [y, h, d, c] of [
    [4, 0.16, 0.36, sage],
    [4.15, 0.115, 0.44, cream],
    [4.28, 0.08, 0.31, red],
    [7.24, 0.38, 0.14, sage],
    [7.65, 0.1, 0.28, cream],
    [7.98, 0.13, 0.24, cream],
    [8.42, 0.12, 0.32, sage],
    [8.59, 0.17, 0.38, linen],
    [8.78, 0.13, 0.45, red],
  ])
    box(0.014, y, L - 0.028, h, d, d + 0.01, c);
  for (const a of [0.097, 0.209, 0.321, 0.5, 0.679, 0.791, 0.903]) {
    const x = a * L;
    f.window(x - 0.446, 4.58, 0.892, 2.61, 0.12, linen, 1, 1, 0.28);
    box(x - 0.516, 4.48, 1.032, 0.126, 0.22, 0.23, cream);
    box(x - 0.54, 7.13, 1.08, 0.18, 0.266, 0.26, sage);
    panel(x - 0.339, 7.37, 0.678, 0.16, 0.161, 0x61745f);
  }
  for (const x of [0.14, 0.386, 0.614, 0.86]) {
    const u = x === 0.14 ? 0.12 : x === 0.86 ? L - 0.12 : x * L;
    box(u - 0.11, 4.38, 0.22, 3.28, 0.245, 0.23, red);
    box(u - 0.18, 7.89, 0.36, 1.21, 0.356, 0.35, red);
    for (const y of [8.39, 8.84, 9.02]) box(u - 0.22, y, 0.44, 0.11, 0.473, 0.47, cream);
  }
  for (let i = 0; i < 39; i++) box(0.154 + (i * (L - 0.3)) / 39, 8.24, 0.127, 0.17, 0.27, 0.27, cream);
  box(L / 2 - 1, 8.06, 2, 0.55, 0.38, 0.36, red);
  label(L / 2 - 0.94, 8.117, 1.88, 0.43, 0.398, '1893');
}

function fiveHundred(ctx, f, s) {
  const { L, box, panel, label } = f,
    { mat: M, top: H, near } = ctx;
  const type = s.front;
  if (type === 'fiveStone') return commerceCenter(ctx, f, s);
  if (type === 'fiveMall') return antiqueMall(ctx, f, s);
  const corner = type === 'fiveCorner',
    red = type === 'fiveRed',
    blue = type === 'fiveSlate',
    gold = type === 'fiveGold';
  const broad = type === 'fiveBroad' || type === 'fiveEnd';
  const base = broad ? 0xe6dac5 : blue ? 0x475766 : gold ? 0xb58162 : cream;
  const n = broad ? Math.round(L / 2.55) : blue ? 4 : 3;
  const W = (L - 0.4) / n;
  const y = broad ? 4.2 : blue ? 4.36 : gold ? 4.02 : 4.11;
  const h = broad ? 3.12 : blue ? 3.52 : gold ? 2.42 : 2.36;
  panel(0.015, 0, L - 0.03, 3.74, 0.04, base, gold ? M.BRICK : M.STUCCO);
  if (blue) panel(0.02, 3.74, L - 0.04, H - 3.75, 0.042, s.tint, M.STUCCO);
  panel(0.23, 0.3, L - 0.46, 2.37, 0.075, ink);
  panel(0.01, H - 0.14, L - 0.02, 0.152, 0.09, cream);
  for (let i = 0; i < n; i++) {
    const x = 0.2 + W * (i + 0.5),
      w = Math.min(1.22, W * (broad ? 0.49 : 0.62));
    if (!near) {
      panel(x - w / 2, y, w, h, 0.085, ink);
      continue;
    }
    f.window(x - w / 2, y, w, h, 0.114, broad ? ink : cream, 1, 1, 0.17 + (i % 3) * 0.085);
    box(x - w / 2 - 0.09, y - 0.115, w + 0.18, 0.12, 0.223, 0.217, cream, M.STONE);
    if (broad) {
      box(x - w / 2 - 0.17, y + h, w + 0.34, 0.187, 0.194, 0.19, cream, M.STONE);
      for (const a of [x - w / 2 - 0.17, x + w / 2]) box(a, y + h - 0.92, 0.17, 0.92, 0.19, 0.185, cream, M.STONE);
    } else if (blue) {
      f.arch(x - w / 2, y + h - 0.37, w, 0.89, 0.16, 0x45505e, 0xb1b5ae);
      box(x - W / 2, 4.06, 0.178, 4.61, 0.251, 0.25, 0x92a0a9);
      box(x - 0.212, 8.41, 0.424, 0.38, 0.218, 0.21, 0x455263);
      const p = (dx, dy) => f.p(x + dx, 8.6 + dy, 0.226);
      f.face([p(-0.16, 0), p(0, -0.16), p(0.16, 0), p(0, 0.16)], cream);
    } else if (corner) f.awning(x - w / 2 - 0.1, y + h - 0.42, w + 0.2, 0x42372e, true);
    else if (red) {
      box(x - w / 2 - 0.054, y + h, w + 0.108, 0.14, 0.226, 0.23, cream, M.STONE);
      if (i === 1) {
        box(x - 0.41, y - 0.42, 0.82, 0.44, 0.48, 0.52, 0x756d61, M.METAL);
        for (let j = 0; j < 6; j++) panel(x - 0.35, y - 0.36 + j * 0.051, 0.68, 0.02, 0.49, ink);
      }
    }
  }
  if (!near) return;
  if (broad) panel(0.01, y + h - 0.94, L - 0.02, 0.135, 0.088, cream, M.STONE);
  box(0.015, H - 0.13, L - 0.03, 0.16, 0.267, 0.26, cream);
  box(0.018, 3.67, L - 0.036, 0.152, 0.253, 0.25, base);
  if (blue || red) {
    if (blue) box(0.02, H - 0.54, L - 0.04, 0.19, 0.364, 0.36, 0x8a99a3);
    for (let j = 0; j < 20; j++) {
      const a = (L - 0.18) / 20;
      box(0.09 + j * a, H - (blue ? 0.33 : 0.97), a * 0.51, blue ? 0.21 : 0.853, 0.185, 0.18, blue ? 0xa2adb3 : cream);
    }
  }
  const right = type !== 'fiveEnd' && !corner,
    entry = right ? L - 1.62 : 0.31;
  f.door(entry, 0.03, 1.27, 2.64, 0.137, gold ? 0x6f4533 : ink);
  const count = broad && right ? 3 : 1;
  for (let i = 0; i < count; i++) {
    const w = (L - 1.86) / count,
      x = (right ? 0.23 : 1.63) + w * i;
    display(f, x, 0.34, w, 2.39, broad ? ink : slate, Math.ceil(w / 1.7), 0.18 + i * 0.047, 0.117);
    if (broad) box(x - 0.08, 0.04, 0.19, 3.57, 0.244, 0.24, base, M.STONE);
    if (!broad) panel(x, 0.42, w, 0.16, 0.16, 0x6d5a49);
    if (corner || gold) {
      const n = corner ? 5 : 3;
      for (let j = 0; j < n; j++) {
        const u = x + 0.16 + (j * (w - 0.32)) / n,
          level = 0.58 + 0.08 * (j % 2);
        const width = (w - 0.32) / n - 0.08;
        panel(u, 0.58, width, level - 0.21, 0.156, corner ? 0x8e624c : 0xcebba5);
        panel(u, level + 0.37, width, 0.049, 0.159, cream);
        panel(
          u + 0.07,
          level + 0.42,
          width - 0.14,
          0.21 + 0.13 * (j % 2),
          0.161,
          corner ? [0xc79b50, 0x627c70, 0x9e5156][j % 3] : 0x6b8493,
        );
      }
    }
  }
  if (corner) {
    f.awning(0.09, 2.14, L - 0.18, 0x2b9997);
    panel(0.68, 2.88, L - 1.36, 0.78, 0.128, 0xf5eac9);
    label(0.83, 3.263, L - 1.66, 0.357, 0.142, 'Martin House', '#422f2a');
    label(1.15, 2.96, L - 2.3, 0.287, 0.142, s.text, '#422f2a');
  } else if (gold) {
    box(0.06, 2.61, L - 0.12, 1.06, 0.35, 0.34, ink);
    label(0.71, 2.994, L - 1.42, 0.596, 0.371, s.text);
    label(0.49, 2.708, L - 0.98, 0.254, 0.371, 'HEARING CARE CENTER');
    for (const a of [0.09, L - 1.96, L - 0.31]) box(a, -0.14, 0.22, 2.83, 0.31, 0.29, 0xc48862, M.BRICK);
  } else if (red) {
    box(0.015, 2.64, L - 0.03, 0.82, 1.17, 1.18, cream, M.METAL);
    for (let j = 0; j < 42; j++) panel(0.09 + (j * (L - 0.18)) / 42, 2.67, 0.036, 0.738, 1.18, 0xc3b49d);
    label(entry + 0.27, 2.19, 0.72, 0.3, 0.21, s.text);
  } else {
    const width = Math.min(L - 1.07, 3.15);
    label(L / 2 - width / 2, 3.024, width, 0.37, 0.13, s.text, blue ? '#f3efe6' : '#675846');
    if (blue) box(0.13, 2.67, L - 0.26, 0.142, 0.96, 0.97, 0x313a46, M.METAL);
  }
}

// North return of Hartman House, seen from Webster. The iron stair stays
// against the side wall and projects just over a metre onto the sidewalk.
function hartmanReturn(ctx, side) {
  const { box, panel, L, p, face } = side;
  const { mat: M, top: H } = ctx;
  panel(0.01, -0.19, L - 0.02, H + 0.19, 0.037, hartmanGrey, M.BRICK);
  for (const y of [3.94, 9.72, 10.05]) box(0.015, y, L - 0.03, 0.153, 0.202, 0.218, hartmanTrim);
  for (let i = 0; i < 10; i++) {
    const x = 1.33 + (i * (L - 2.66)) / 9;
    side.arch(x - 0.66, 4.78, 1.32, 3.78, 0.099, 0x35373b, hartmanTrim);
    side.window(x - 0.628, 4.806, 1.256, 3.233, 0.133, ink, 1, 2, 0.217 + i * 0.023);
    box(x - 0.801, 4.647, 1.602, 0.152, 0.22, 0.217, hartmanTrim);
    box(x - 0.115, 8.492, 0.23, 0.29, 0.191, 0.173, cream);
    box(x - 1.266, 0.01, 0.192, H - 0.01, 0.172, 0.169, 0x85868a);
    if (i < 8) side.window(x - 0.56, 1.263, 1.123, 1.912, 0.132, slate, 1, 2, 0.27);
  }
  const start = 6.1,
    run = 6.57,
    top = 4.47;
  side.door(start + run + 0.18, top, 1.126, 2.47, 0.205, ink);
  box(start + run, top - 0.117, 1.65, 0.117, 1.36, 1.337, ink, M.METAL, true);
  for (let i = 0; i < 23; i++) {
    const x = start + (i * run) / 23,
      y = ((i + 1) * top) / 23;
    box(x, y - 0.063, run / 23 + 0.018, 0.063, 1.344, 1.236, ink, M.METAL, true);
    box(x + 0.087, y, 0.038, 0.98, 1.344, 0.049, ink, M.METAL, true);
  }
  for (const y of [0.107, 1.036]) {
    face(
      [
        p(start, y, 1.374),
        p(start + run, top + y, 1.374),
        p(start + run, top + y + 0.104, 1.374),
        p(start, y + 0.104, 1.374),
      ],
      ink,
    );
    box(start + run, top + y, 1.65, 0.085, 1.375, 0.081, ink, M.METAL, true);
  }
  for (let j = 0; j < 11; j++) box(start + run + j * 0.156, top, 0.042, 1.09, 1.36, 0.056, ink, M.METAL, true);
}
