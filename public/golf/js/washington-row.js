// West side of the square. One business may span several underlying parcels.
// Google Earth Street View, looking west from 39.792925, -93.553610 and
// 39.794055, -93.553634. Also checked the bank photo and downtown directory. Names describe the photographed elevations, not a live
// directory. The dimensions and displays are estimates. No photo textures.
const bank = 0xc29b73,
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
  [353727776, 'hartman', 'HORSMAN LAW LLC', 10.55, 0x52606b],
  [571892918, 'jewels', 'LAUHOFF', 8.25, 0xf1eee8],
  [47505043, 'family', 'Family Affair', 8.62, 0xecebe8],
  [903212549, 'press', 'CONSTITUTION • TRIBUNE', 13.48, 0xc28a60],
  [627900820, 'cafe', 'BOJI STONE', 9.48, 0x974c3c],
  [309186818, 'clothing', 'Friends', 9.48, 0x974c3c],
  [191275640, 'tailor', 'CLOTHING', 9.48, 0x974c3c],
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

function casing(f, x, y, w, h, tone, blind = false) {
  f.panel(x - 0.055, y - 0.07, w + 0.11, h + 0.14, 0.109, tone);
  if (blind) f.panel(x, y, w, h, 0.13, 0xcdd6d8);
  else f.window(x - 0.05, y - 0.05, w + 0.1, h + 0.1, 0.117, tone, 1, 1, 0.45);
  f.panel(x, y + h - 0.16, w, 0.16, 0.153, 0xb2b0a5);
  f.panel(x, y, w, 0.07, 0.156, 0x465153);
}

function office(ctx, f, s) {
  const { near, mat: M, top: H } = ctx,
    { L, box, panel, label } = f;
  const trim = 0xadafa6;
  panel(0.04, 0, L - 0.08, 4.31, 0.068, 0x9c9c8c, M.SIDING);
  for (const y of [4.95, 9.02]) {
    const w = (L - 1.13) / 9;
    panel(0.38, y - 0.16, L - 0.76, 3, 0.075, y > 6 ? ink : 0xc3cbcf);
    if (near) {
      for (let j = 0; j < 9; j++) {
        const x = 0.53 + j * w;
        casing(f, x, y, w - 0.09, 2.64, trim, y < 6);
        if (y > 6) {
          panel(x, y + 0.065, w - 0.09, 0.49, 0.159, 0x557667);
          panel(x + 0.1, y + 0.15, w - 0.29, 0.32, 0.163, 0x3e6057);
        }
      }
      box(0.32, y - 0.19, L - 0.64, 0.16, 0.25, 0.23, trim, M.STONE);
      box(0.35, y + 2.66, L - 0.7, 0.13, 0.21, 0.19, trim);
    }
  }
  // Stepped copper flashing follows the shallow gable, above the flat deck.
  const profile = [
    [0, 0],
    [0.89, 0],
    [0.89, 0.42],
    [L / 2, 1.18],
    [L - 0.89, 0.42],
    [L - 0.89, 0],
    [L, 0],
  ];
  for (let j = 1; j < profile.length; j++) {
    const [x, lo] = profile[j - 1],
      [end, hi] = profile[j];
    if (end === x) continue;
    f.face(
      [f.p(x, H - 0.02, 0.11), f.p(end, H - 0.02, 0.11), f.p(end, H + hi, 0.11), f.p(x, H + lo, 0.11)],
      s.tint,
      M.VARIEGATED_BRICK,
      end - x,
      1,
    );
    if (near)
      f.face(
        [
          f.p(x, H + lo - 0.055, 0.15),
          f.p(end, H + hi - 0.055, 0.15),
          f.p(end, H + hi + 0.047, 0.15),
          f.p(x, H + lo + 0.047, 0.15),
        ],
        slate,
      );
  }
  if (!near) return;
  box(0.32, H - 0.74, L - 0.64, 0.14, 0.25, 0.24, 0x925a38);
  for (const x of [0.07, L - 0.31]) {
    box(x, 4.36, 0.24, H - 4.37, 0.235, 0.225, 0x9c5037, M.BRICK);
    box(x - 0.03, H - 1.38, 0.3, 0.14, 0.285, 0.21, cream);
  }
  panel(L / 2 - 1.62, H - 0.3, 3.24, 0.42, 0.167, 0xbdbdb8, M.STONE);
  label(L / 2 - 1.46, H - 0.24, 2.92, 0.31, 0.18, 'LAMBERT', '#736c60');
  box(0.01, 2.66, L - 0.02, 1.48, 0.32, 0.3, 0xa19f92, M.SIDING);
  box(0.02, 4.09, L - 0.04, 0.19, 0.43, 0.4, cream);
  for (const x of [0.05, L - 0.43]) box(x, 0, 0.38, 4.21, 0.41, 0.4, cream);
  for (const x of [0.57, 3.8]) display(f, x, 0.62, 3.06, 1.91, trim, 3, 0.42);
  f.window(L - 1.92, 0.51, 1.17, 1.94, 0.1, trim, 1, 2, 0.56);
  panel(7.1, 0.03, 2.98, 2.61, 0.074, 0x393b3c);
  f.door(7.46, 0.03, 1.32, 2.59, 0.11, slate);
  box(9.76, -0.15, 0.13, 2.88, 1.032, 1.01, trim);
  for (const [i, text] of [s.text, 'SIGNS'].entries()) {
    const x = L * 0.5 + (i ? 0.1 : -3.63);
    panel(x, 2.87, 3.58, 1.01, 0.35, 0xf6f3e9);
    label(x + 0.1, 3.0, 3.38, 0.74, 0.369, text, i ? '#426665' : '#212934');
  }
  const planter = L * 0.73;
  box(planter, -0.16, 2.39, 0.66, 3.46, 1.04, 0xad624d, M.BRICK, true);
  box(planter - 0.06, 0.5, 2.51, 0.087, 3.52, 1.18, cream, M.STONE, true);
  box(planter + 0.12, 0.57, 2.15, 0.1, 3.36, 0.82, 0x484133, M.PLAIN, true);
  for (let i = 0; i < 17; i++) {
    const x = planter + 0.14 + i * 0.123,
      d = 3.28 - (i % 3) * 0.26;
    const y = 0.73 + 0.059 * Math.sin(i * 11);
    box(x, 0.61, 0.2, y - 0.47, d, 0.16, 0x628337, M.PLAIN, true);
    box(x + 0.018, y + 0.11, 0.124, 0.095, d - 0.02, 0.1, [0xebe5c9, 0xcc5866, 0xe4bf69][i % 3], M.PLAIN, true);
  }
}

function continuousAwning(f, striped, name) {
  const { L, p, face, panel, label } = f,
    n = striped ? Math.round(L / 0.17) : 4;
  for (let i = 0; i < n; i++) {
    const x = (L * i) / n,
      u = (L * (i + 1)) / n;
    const c = striped ? [0xb7ab96, 0x806f5b, 0xcfbea0, 0x766754][i % 4] : 0x92836d;
    for (let j = 0; j < 6; j++) {
      const q = (w, t) => p(w, 2.37 + 1.61 * Math.cos((t * Math.PI) / 12), 0.11 + 1.64 * Math.sin((t * Math.PI) / 12));
      const v = [q(x, j + 1), q(u, j + 1), q(u, j), q(x, j)];
      face(v, c);
    }
  }
  panel(0.008, 2.24, L - 0.016, 0.15, 1.753, striped ? 0xc4b298 : 0x887962);
  if (striped) {
    panel(L * .5 - 1.63, 2.39, 3.26, .62, 1.77, 0x302622);
    label(L * .5 - 1.5, 2.48, 3, .43, 1.79, name, '#ffead1');
  } else label(L * 0.5 - 1.61, 2.48, 3.22, 0.55, 1.792, name);
}
// Boji Stone Cafe, 612 Washington (cafe5 / cafe11): black-framed storefront,
// centred recessed door with numbered transom, café curtains, painted sign
// band and a striped awning. Door centre sits at façade mid-span.
function bojiCafe(ctx, f, s) {
  const { L, panel, box, label } = f,
    { mat: M } = ctx,
    black = 0x15171a,
    mid = L / 2,
    dw = 1.02;
  // Black frame: piers, sill rail, transom bar and head.
  for (const x of [0.06, mid - dw / 2 - 0.16, mid + dw / 2 + 0.04, L - 0.22]) box(x, 0, 0.12, 3.02, 0.2, 0.19, black);
  box(0.06, 0.52, L - 0.12, 0.08, 0.2, 0.2, black);
  box(0.06, 2.42, L - 0.12, 0.1, 0.2, 0.2, black);
  box(0.06, 2.96, L - 0.12, 0.12, 0.22, 0.21, black);
  panel(0.12, 0, L - 0.24, 0.52, 0.09, 0x2c2a28, M.STONE); // dark bulkhead
  // Recessed door bay with its own frame and numbered transom.
  panel(mid - dw / 2 - 0.04, 0, dw + 0.08, 2.42, 0.02, 0x232527);
  f.door(mid - dw / 2, 0.02, dw, 2.32, 0.04, black);
  f.window(mid - dw / 2, 2.52, dw, 0.42, 0.12, black, 1, 1, 0.5);
  label(mid - 0.3, 2.58, 0.6, 0.3, 0.14, '612', '#e9dcb4');
  // Display windows both sides with lower café curtains on brass rods.
  for (const [a, b] of [[0.18, mid - dw / 2 - 0.16], [mid + dw / 2 + 0.16, L - 0.22]]) {
    const w = b - a;
    display(f, a, 0.6, w, 1.82, black, 2, 0.32, 0.1);
    for (let i = 0; i < 3; i++) f.window(a + (i * w) / 3, 2.52, w / 3 - 0.03, 0.42, 0.11, black, 1, 1, 0.45);
    panel(a + 0.05, 1.32, w - 0.1, 0.025, 0.15, 0xb8964f);
    const n = Math.max(2, Math.round(w / 0.24));
    for (let i = 0; i < n; i++) panel(a + 0.06 + (i * (w - 0.12)) / n, 0.64, (w - 0.12) / n - 0.015, 0.68, 0.14, i % 2 ? 0x7b3034 : 0x922b2f);
  }
  // Painted sign band between storefront and awning.
  panel(0.1, 3.08, L - 0.2, 0.62, 0.12, 0x1f2a26);
  box(0.1, 3.7, L - 0.2, 0.07, 0.17, 0.16, cream);
  label(mid - 2.3, 3.16, 4.6, 0.46, 0.15, 'BOJI STONE CAFE', '#efe3c2');
  continuousAwning(f, true, s.text);
}

function clothes(ctx, f, s) {
  const { L, panel, box } = f,
    { top: H, near, mat: M } = ctx;
  const cafe = s.front === 'cafe';
  panel(0, 0, L, 3.88, 0.05, cafe ? 0x23201d : 0xb9ad98);
  if (!cafe) panel(0.12, 0.26, L - 0.24, 2.49, 0.073, ink);
  box(0, H - 0.26, L, 0.28, 0.245, 0.256, cream);
  if (!near) return;
  const count = 3;
  panel(0, 6.45, L, 0.14, 0.068, cream);
  for (let j = 0; j < count; j++) {
    const x = (L * (j + 0.5)) / count - 0.51;
    f.window(x, 4.94, 1.05, 1.98, 0.094, cream, 1, 1, 0.21 + j * 0.09);
    box(x - 0.08, 6.91, 1.21, 0.147, 0.2, 0.22, cream, M.STONE);
    box(x - 0.08, 4.82, 1.21, 0.12, 0.184, 0.19, cream, M.STONE);
  }
  for (let j = 0; j < L - 0.1; j += 0.32) box(j, H - 0.47, 0.16, 0.24, 0.196, 0.21, cream);
  for (const y of [7.43, 8.39, 8.65]) panel(0.02, y, L - 0.04, 0.107, 0.062, 0x7c4034, M.BRICK);
  if (cafe) return bojiCafe(ctx, f, s);
  for (let j = 0; j < 4; j++) {
    const w = (L - 0.35) / 4,
      x = 0.175 + j * w;
    if ((s.front === 'cafe' && j === 0) || (s.front === 'clothing' && j === 0)) f.door(x, 0.035, w, 2.39, 0.13, slate);
    else {
      f.window(x, 0.32, w, 2.14, 0.1, slate, 1, 1, 0.17 + j * 0.06);
      // Hanging garments under the curved awning.
      const a = x + 0.3,
        y = 1.46,
        dye = [0xa48c70, 0x758494, 0xb74460, 0x8a6973][j];
      f.panel(a, y, w - 0.6, 0.026, 0.17, 0xaaa28d);
      const v = [
        [0.32, 0],
        [0.55, 0],
        [0.75, -0.19],
        [0.62, -0.42],
        [0.54, -0.35],
        [0.64, -0.91],
        [0.16, -0.91],
        [0.28, -0.35],
        [0.14, -0.42],
        [0.05, -0.16],
      ];
      for (let r = 0; r < v.length; r++)
        f.face(
          [[0.405, -0.24], v[(r + 1) % v.length], v[r]].map(([u, h]) => f.p(a - 0.13 + u, y + h, 0.174)),
          dye,
        );
    }
  }
  continuousAwning(f, s.front === 'cafe', s.text);
}

function merchant(ctx, f, s) {
  const { L, box, panel, label } = f,
    { near, top: H } = ctx;
  const law = s.front === 'hartman',
    craft = s.front === 'family';
  const wd = law ? 0x97acbd : 0x343e49;
  panel(0, 0.03, L, H - 0.04, 0.037, s.tint, ctx.mat.STUCCO);
  panel(0.29, 0.35, L - 0.58, 2.08, 0.08, ink);
  box(0.03, H - 0.18, L - 0.06, 0.19, 0.32, 0.35, wd);
  if (!near) return;
  const n = craft ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const d = (L - 0.14) / n,
      x = 0.07 + d * (i + 0.5),
      w = law ? 1.16 : 1.11,
      y = law ? 4.42 : 4.09,
      h = law ? 4.05 : 2.69;
    f.arch(x - w / 2, y, w, h, 0.095, 0x3a474c, wd);
    f.window(x - w / 2 + 0.018, y + 0.014, w - 0.036, h - 0.49, 0.165, law ? ink : cream, 1, 2, 0.35 + i * 0.061);
    box(x - w / 2 - 0.08, y - 0.088, w + 0.16, 0.115, 0.24, 0.22, wd);
    box(x - 0.1, y + h - 0.06, 0.2, 0.26, 0.266, 0.26, law ? cream : craft ? 0xac4859 : slate);
    if (law) box(0.01 + i * d, 4.03, 0.198, H - 3.88, 0.22, 0.22, 0x859aa7);
  }
  for (let j = 0; j < L - 0.14; j += 0.31) box(j, H - 0.39, 0.13, 0.24, 0.2, 0.21, wd);
  box(0.01, 2.84, L - 0.02, 1.16, 0.157, 0.14, law ? ink : 0xdbdcd9);
  if (law) {
    box(L * 0.5 - 1.15, H - 0.85, 2.3, 0.59, 0.19, 0.15, ink);
    label(L * 0.5 - 1.07, H - 0.78, 2.14, 0.42, 0.2, 'HARTMAN');
    label(0.28, 3.13, L - 0.56, 0.51, 0.167, s.text, '#ffdfa1');
    f.door(L * 0.5 - 0.85, 0.032, 1.7, 2.67, 0.11, ink);
    for (const x of [0.47, L - 1.55]) f.window(x, 0.6, 1.08, 1.97, 0.1, slate, 1, 2, 0.17);
    return;
  }
  if (craft) {
    label(0.71, 3.46, L - 1.42, 0.41, 0.169, s.text, '#222831');
    label(1.14, 3.04, L - 2.28, 0.36, 0.169, 'CREATIONS', '#222831');
  } else {
    panel(0.79, 3.02, L - 1.58, 0.9, 0.17, ink);
    label(0.88, 3.38, L - 1.76, 0.44, 0.18, s.text);
    label(1.5, 3.09, L - 3, 0.26, 0.18, 'Jewelry');
  }
  f.awning(0.04, 2.32, L - 0.08, craft ? 0x303639 : 0x727247, craft);
  if (!craft) {
    for (const u of [0.31, L - 0.33]) {
      box(u - 0.217, -0.08, 0.434, 0.52, 0.92, 0.45, 0x635444, ctx.mat.PLAIN, true);
      box(u - 0.25, 0.38, 0.5, 0.09, 0.94, 0.49, ink, ctx.mat.PLAIN, true);
      for (let i = 0; i < 11; i++) {
        const x = u - 0.054 + 0.225 * Math.cos(i * 2.39),
          d = 0.764 + 0.208 * Math.sin(i * 2.39);
        const h = 0.095 + (i % 4) * 0.047;
        box(x, 0.46, 0.123, h, d, 0.143, 0x538334, ctx.mat.PLAIN, true);
        box(x, 0.46 + h, 0.127, 0.093, d, 0.119, [0xe684a6, 0xfa587f, 0xbc375c][i % 3], ctx.mat.PLAIN, true);
      }
    }
  }
  f.door(0.094, 0.03, 1.07, 2.34, 0.14, cream);
  display(f, 1.18, 0.33, L - 1.26, 2.04, cream, 3, 0.21, 0.11);
  for (let j = 0; j < 8; j++) {
    const w = (L - 1.52) / 8,
      x = 1.32 + j * w,
      y = 0.47 + (j % 3) * 0.095;
    panel(x, 0.414, w - 0.04, y - 0.35, 0.188, 0xb5a681);
    panel(x + 0.07, y, w - 0.19, 0.25, 0.192, [0xb8955a, 0x896946, 0xe4cb7f][j % 3]);
  }
}

function bankFace(ctx, f, s, elevation) {
  const { L, box, panel, label } = f,
    { near, top: H, mat: M } = ctx;
  const frame = 0xa13d34;
  function bays(g, n, side = false) {
    const d = g.L / n;
    if (near) g.panel(0.008, -0.32, g.L - 0.016, H + 0.31, 0.035, 0xd0af83, M.BRICK);
    for (let j = 0; j < n; j++) {
      const w = d * (side ? 0.53 : 0.84),
        x = (j + 0.5) * d - w / 2;
      for (const y of [0.52, 4.68]) {
        if (!near) g.panel(x, y, w, 2.63, 0.09, ink);
        else {
          const count = side ? 3 : 5;
          g.panel(x, y, w, 2.66, 0.091, frame);
          g.face(g.rect(x + 0.092, y + 0.08, w - 0.184, 2.5, 0.11), [0, 0, 0.38], M.GLASS);
          g.box(x - 0.11, y + 2.65, w + 0.22, 0.22, 0.182, 0.178, cream, M.STONE);
          g.box(x - 0.07, y - 0.13, w + 0.14, 0.13, 0.155, 0.162, cream, M.STONE);
          g.panel(x, y + 2.1, w, 0.07, 0.146, frame);
          for (let i = 1; i < count; i++)
            g.box(x + 0.092 + (i * (w - 0.184)) / count - 0.035, y, 0.07, 2.65, 0.153, 0.052, frame);
          if (!side) for (const u of [x - 0.072, x + w - 0.015]) g.box(u, y, 0.087, 2.66, 0.16, 0.155, cream, M.STONE);
        }
      }
      if (near) g.box(x - 0.34, -0.21, 0.22, H + 0.31, 0.211, 0.22, 0xb29374, M.STONE);
    }
    g.box(0, H - 0.18, g.L, 0.18, 0.29, 0.35, cream);
    if (!near) return;
    for (const y of [0.14, 3.76, 7.89, 8.89]) g.box(0, y, g.L, 0.109, 0.231, 0.218, cream, M.STONE);
    for (let u = 0.25; u < g.L - 0.18; u += 0.32) g.panel(u, H - 1.16, 0.095, 0.52, 0.133, 0x563d30);
  }
  const end = s.front === 'corner';
  bays(f, end ? 2 : 1);
  if (end) bays(elevation(ctx, ctx.b.poly[2], ctx.b.poly[3]), 7, true);
  if (!near) return;
  if (end) {
    box(2.78, -0.03, 3.96, 3.12, 0.38, 0.38, 0x93836e, M.STONE);
    for (const u of [3.06, 4.78]) f.door(u, 0.025, 1.68, 2.74, 0.42, frame);
    box(1.34, 2.83, 6.86, 0.42, 1.64, 1.68, 0x793e33, M.METAL, true);
    for (const x of [1.81, 7.69]) {
      const end = f.p(x, 4.88, 0.28),
        a = f.p(x, 3.21, 1.51);
      const chain = [a, f.p(x + 0.05, 3.21, 1.51), f.p(x + 0.05, 4.88, 0.28), end];
      f.face(chain, ink);
    }
    label(1.43, 2.88, 6.66, 0.33, 1.65, s.text);
  } else {
    panel(0.06, 0.16, 2.3, 0.3, 0.159, 0x887c67);
    label(0.14, 0.196, 2.12, 0.21, 0.166, s.text);
  }
}

export function buildCourtRow(ctx, front, s, elevation) {
  if (s.front.startsWith('five')) fiveHundred(ctx, front, s);
  else if (s.front === 'press') office(ctx, front, s);
  else if (['cafe', 'clothing', 'tailor'].includes(s.front)) clothes(ctx, front, s);
  else if (['north', 'middle', 'corner'].includes(s.front)) bankFace(ctx, front, s, elevation);
  else {
    merchant(ctx, front, s);
    if (s.front === 'hartman' && ctx.near) hartmanReturn(ctx, elevation(ctx, ctx.b.poly[2], ctx.b.poly[1]));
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
  panel(0.01, -0.19, L - 0.02, H + 0.19, 0.037, 0x52606b, M.STUCCO);
  for (const y of [3.94, 9.72, 10.05]) box(0.015, y, L - 0.03, 0.153, 0.202, 0.218, 0x93a6ae);
  for (let i = 0; i < 10; i++) {
    const x = 1.33 + (i * (L - 2.66)) / 9;
    side.arch(x - 0.66, 4.78, 1.32, 3.78, 0.099, 0x424b54, 0x91a1ab);
    side.window(x - 0.628, 4.806, 1.256, 3.233, 0.133, ink, 1, 2, 0.217 + i * 0.023);
    box(x - 0.801, 4.647, 1.602, 0.152, 0.22, 0.217, 0x93a6ae);
    box(x - 0.115, 8.492, 0.23, 0.29, 0.191, 0.173, cream);
    box(x - 1.266, 0.01, 0.192, H - 0.01, 0.172, 0.169, 0x6e808a);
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
