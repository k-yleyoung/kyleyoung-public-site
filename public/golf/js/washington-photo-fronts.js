// Four south-side businesses measured from the 2026 street photos and the LiDAR: Hornet Express, El Toro, the Fire
// Department and Images salon. Drawn with the elevation frames of washington-fronts.js (u to the viewer's right, y above
// the floor, d out of the wall). Signs are lettered in code, without phone or house numbers.
import { ShapeUtils, Vector2 } from 'three';

const white = 0xeeeeea, black = 0x1d2023, dark = 0x2a2d30, concrete = 0xb9b2a5;

/** Walls and flat roof of one mass; `skip` drops hidden walls, `cap` adds a metal coping close up. */
function mass(ctx, elevation, poly, y0, y1, colour, mat, { cap, capH = 0.2, skip = [], roof = 0xa3a5a4 } = {}) {
  const { near, buf, floor, mat: M } = ctx;
  poly.forEach((a, i) => {
    if (skip.includes(i)) return;
    const f = elevation(ctx, a, poly[(i + 1) % poly.length]);
    f.panel(0, y0, f.L, y1 - y0, 0, colour, mat);
    if (near && cap !== undefined) f.box(-0.05, y1 - capH, f.L + 0.1, capH + 0.03, 0.06, 0.3, cap, M.PLAIN);
  });
  const c = Array(3).fill((((roof >> 8) & 255) / 255) ** 2.2);
  for (const t of ShapeUtils.triangulateShape(poly.map(p => new Vector2(...p)), []))
    buf.face([...t].reverse().map(i => [poly[i][0], floor + y1, poly[i][1]]), c, M.MEMBRANE, t.map(i => poly[i]));
}
const rect = (x0, z0, x1, z1) => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; // south, east, north, west

/** Framed glass split into cols by rows. */
function glazing(f, M, u, y, w, h, d, frame, cols = 1, rows = 1, { t = 0.07, tint = [0.1, 0.1, 0.24] } = {}) {
  f.panel(u, y, w, h, d, frame);
  const pw = (w - t) / cols, ph = (h - t) / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
    f.face(f.rect(u + t + i * pw, y + t + j * ph, pw - t, ph - t, d + 0.015), tint, M.GLASS);
}
/** Lettering whose capitals fill the box: the sign canvas sets them a little under half its row height. */
const text = (f, u, y, w, h, d, words, ink) => f.label(u, y - h * 0.55, w, h * 2.1, d, words, ink);
const post = (f, u, y0, y1, d, c, w = 0.13, m) => f.box(u - w / 2, y0, w, y1 - y0, d + w / 2, w, c, m, true);

// ---------------------------------------------------------------------------
// Hornet Express (1341, 1344): brick piers under a grey coping with ribbed grey metal between them, a glazed front, a
// roll-up door, the little brick office with its red sign, two glazed bays, and the tunnel through the back half.
export function buildWash(ctx, elevation) {
  const { mat: M, near } = ctx, brick = 0x906c59, grey = 0x8b9299, coping = 0x9aa1a7, red = 0xb3282b;
  const main = [[103.22, 2136.6], [109.3, 2141.4], [113.53, 2141.4], [113.53, 2130.68], [112.86, 2130.68], [112.86, 2101.63], [103.21, 2101.63]];
  mass(ctx, elevation, main, -1, 4.62, brick, M.VARIEGATED_BRICK, { cap: coping, skip: [0, 6], roof: 0xb4b6b5 });
  mass(ctx, elevation, [[112.86, 2130.68], [116.1, 2130.68], [116.1, 2125.05], [112.86, 2125.05]], -1, 4.85, brick, M.VARIEGATED_BRICK, { cap: coping, skip: [3], roof: 0xb4b6b5 });
  const back = elevation(ctx, main[6], main[0]), exit = elevation(ctx, main[0], main[1]);
  back.panel(0, -1, back.L, 5.62, 0, grey, M.METAL);
  exit.panel(0, -1, exit.L, 5.62, 0, grey, M.METAL);
  exit.panel(1.9, -0.6, 3.85, 3.2, 0.03, 0x17191b);
  const s = elevation(ctx, [113.53, 2141.4], [113.53, 2130.68]), n = elevation(ctx, [112.86, 2125.05], [112.86, 2101.63]);
  s.panel(0.72, 0, 4.2, 3.75, 0.02, grey, M.METAL);
  s.panel(6.17, 0, 4.05, 3.72, 0.02, grey, M.METAL);
  for (const [u, w] of [[0.05, 3.85], [4.65, 4.1], [18.95, 3.95]]) n.panel(u, -0.2, w, 3.93, 0.02, grey, M.METAL);
  for (const u of [9.45, 14.25]) n.panel(u, -0.2, 3.9, 3.8, 0.02, 0x39434b);
  n.panel(19.3, -0.3, 3.1, 2.86, 0.035, 0x17191b);
  if (!near) return;
  back.box(-0.05, 4.42, back.L + 0.1, 0.23, 0.08, 0.3, coping, M.PLAIN);
  exit.box(-0.05, 4.42, exit.L + 0.1, 0.23, 0.12, 0.3, coping, M.PLAIN);
  // Tunnel mouths: jambs, a lit side wall and the brushes' dark core.
  exit.panel(1.9, -0.6, 0.75, 3.2, 0.04, 0x596066, M.METAL);
  exit.box(1.78, -0.6, 0.12, 3.3, 0.08, 0.08, coping);
  exit.box(5.75, -0.6, 0.12, 3.3, 0.08, 0.08, coping);
  exit.box(1.78, 2.6, 4.09, 0.12, 0.08, 0.08, coping);
  exit.panel(3.35, 2.76, 0.72, 0.36, 0.05, red);
  exit.panel(3.4, 2.81, 0.62, 0.26, 0.06, white);
  text(exit, 3.46, 2.84, 0.5, 0.2, 0.07, 'EXIT', '#22262a');
  n.panel(21.6, -0.3, 0.8, 2.86, 0.045, 0x5a5348, M.VARIEGATED_BRICK);
  // Glazed front with its door, and the roll-up beside it.
  for (const [u, w] of [[0.72, 1.68], [3.28, 1.64]]) { s.panel(u, 0.05, w, 2.63, 0.04, 0xb9bfc3); s.panel(u + 0.07, 0.12, w - 0.14, 2.49, 0.05, 0xbdb9ab); }
  glazing(s, M, 2.4, 0.05, 0.88, 2.63, 0.06, 0xb9bfc3, 1, 1, { tint: [0.1, 0.1, 0.12] });
  s.panel(6.17, 0, 4.05, 2.65, 0.05, 0xb4b8b9, M.ROLL_UP);
  for (const [u, w] of [[0.72, 4.2], [6.17, 4.05]]) s.box(u, 2.66, w, 0.09, 0.07, 0.07, coping);
  // Office: a window to the south, one to the east, the grey door, and the sign across the corner.
  const o = elevation(ctx, [116.1, 2130.68], [116.1, 2125.05]), so = elevation(ctx, [113.53, 2130.68], [116.1, 2130.68]);
  glazing(so, M, 0.85, 1.25, 1.2, 1.1, 0.04, 0xb9bfc3, 2, 1);
  glazing(o, M, 0.4, 1.25, 1.35, 1.1, 0.04, 0xb9bfc3, 2, 1);
  for (const [f, u, w] of [[so, 0.75, 1.4], [o, 0.3, 1.55]]) f.box(u, 1.12, w, 0.12, 0.08, 0.08, 0x755648, M.VARIEGATED_BRICK);
  o.panel(2.7, -0.05, 1.2, 2.3, 0.03, coping);
  o.panel(2.8, 0, 1, 2.2, 0.045, 0x7f868c);
  o.panel(2.98, 1.35, 0.26, 0.6, 0.055, [0.1, 0.1, 0.2], M.GLASS);
  o.box(0.75, 3.02, 4.75, 1.06, 0.3, 0.28, red, M.PLAIN, true);
  o.panel(0.9, 3.14, 4.45, 0.82, 0.31, white);
  text(o, 1.05, 3.48, 4.15, 0.42, 0.33, 'HORNET EXPRESS', '#a92328');
  text(o, 2, 3.2, 2.2, 0.22, 0.33, 'TUNNEL WASH', '#33383c');
  // Two glazed bays.
  for (const u of [9.45, 14.25]) glazing(n, M, u, 0, 3.9, 3.6, 0.03, 0xc4c9cc, 4, 4, { t: 0.06, tint: [0.1, 0.1, 0.3] });
  n.panel(20.3, 2.75, 0.8, 0.34, 0.05, white);
  // Bollards.
  const lot = elevation(ctx, [0, 0], [1, 0]);
  for (const [x, z] of [[114.3, 2141.3], [114.3, 2136.1], [114.3, 2135.1], [114.3, 2130.9], [113.7, 2120.8], [113.7, 2120.1], [113.7, 2116], [113.7, 2106.2], [113.7, 2101.9], [105.2, 2139.1], [103.3, 2138], [109, 2142.2]])
    lot.box(x - 0.1, -0.5, 0.2, 1.65, z + 0.1, 0.2, red, M.PLAIN);
  // Corner sign: black post, white cabinet in a red and grey honeycomb border, and the hornet standing on top.
  for (const [a, b] of [[[125.2, 2140.6], [128.5, 2140.6]], [[128.5, 2140.4], [125.2, 2140.4]]]) {
    const f = elevation(ctx, a, b), ink = '#2b2f33';
    f.panel(0, 3.65, 3.3, 1.65, 0.05, 0xd9dcdd);
    for (let i = 0; i < 9; i++) for (const y of [3.65, 5.05]) f.panel(i * 0.37, y, 0.35, 0.25, 0.056, i % 2 ? red : 0xaab0b4);
    for (let i = 0; i < 3; i++) for (const u of [0, 3.05]) f.panel(u, 3.93 + i * 0.38, 0.25, 0.35, 0.056, i % 2 ? red : 0xb9bec1);
    f.face([f.p(0.12, 4.47, 0.07), f.p(0.6, 3.84, 0.07), f.p(2.7, 3.84, 0.07), f.p(3.18, 4.47, 0.07), f.p(2.7, 5.12, 0.07), f.p(0.6, 5.12, 0.07)], white);
    text(f, 0.5, 4.16, 2.3, 0.26, 0.085, 'HORNET EXPRESS', ink);
    text(f, 1.05, 3.94, 1.2, 0.14, 0.085, 'TUNNEL WASH', ink);
    hornet(f, 1.65, 4.44, 0.36, 0.085, red);
    hornet(f, 1.65, 5.62, 1, 0.05, red);
  }
  const f = elevation(ctx, [125.2, 2140.6], [128.5, 2140.6]);
  f.box(1.53, -0.6, 0.24, 4.3, -0.02, 0.2, black, M.PLAIN, true);
  f.box(1.58, 5.3, 0.14, 0.4, -0.02, 0.14, black, M.PLAIN, true);
  f.box(0, 3.65, 3.3, 1.65, 0.045, 0.29, 0x8f969b, M.PLAIN);
}
/** Flat hornet: striped tail, body, head with feelers, two pairs of swept wings; `y` is the tail tip, `k` the scale. */
function hornet(f, u, y, k, d, red) {
  const at = (a, b, e = 0) => f.p(u + a * k, y + b * k, d + e);
  f.face([at(0, 0), at(0.15, 0.36), at(0.12, 0.62), at(-0.12, 0.62), at(-0.15, 0.36)], black);
  for (const b of [0.2, 0.38]) f.face([at(-0.13, b, 0.01), at(0.13, b, 0.01), at(0.13, b + 0.09, 0.01), at(-0.13, b + 0.09, 0.01)], red);
  f.face([at(-0.1, 0.62), at(0.1, 0.62), at(0.18, 0.95), at(0.08, 1.12), at(-0.08, 1.12), at(-0.18, 0.95)], black);
  f.face([at(-0.14, 1.2), at(0, 1.1), at(0.14, 1.2), at(0.1, 1.38), at(-0.1, 1.38)], black);
  for (const s of [-1, 1]) {
    const put = (pts, c, e) => f.face((s > 0 ? pts : [...pts].reverse()).map(([a, b]) => at(a * s, b, e)), c);
    put([[0.1, 0.98], [1.2, 1.18], [1.36, 1.5], [1.22, 1.6]], black, -0.005);
    put([[0.3, 1.07], [1.27, 1.42], [1.22, 1.58]], red, 0.008);
    put([[0.1, 0.9], [0.55, 0.68], [0.72, 0.82], [0.5, 0.98]], black, -0.005);
    put([[0.3, 0.88], [0.6, 0.76], [0.52, 0.93]], red, 0.008);
    put([[0.04, 1.36], [0.09, 1.36], [0.3, 1.64], [0.24, 1.68]], black, 0);
  }
}

// ---------------------------------------------------------------------------
// El Toro (1300, 1301, 1307): olive-tan stucco with a dark flat cap and a ledgestone base, a deep porch behind two broad
// arches, letters standing on the porch floor, and dark boards along the north side of the taller back half.
const LETTERS = { // bars [u, y, w, h] in a 0.62 by 1.12 cell
  E: [[0, 0, 0.2, 1.12], [0.2, 0, 0.42, 0.2], [0.2, 0.46, 0.32, 0.2], [0.2, 0.92, 0.42, 0.2]],
  L: [[0, 0, 0.2, 1.12], [0.2, 0, 0.42, 0.2]],
  T: [[0.21, 0, 0.2, 0.92], [0, 0.92, 0.62, 0.2]],
  O: [[0, 0.1, 0.19, 0.92], [0.43, 0.1, 0.19, 0.92], [0.1, 0, 0.42, 0.18], [0.1, 0.94, 0.42, 0.18]],
  R: [[0, 0, 0.19, 1.12], [0.19, 0.94, 0.33, 0.18], [0.43, 0.6, 0.19, 0.4], [0.19, 0.46, 0.33, 0.18], [0.43, 0, 0.19, 0.46]],
};
export function buildToro(ctx, elevation) {
  const { mat: M, near } = ctx, tan = 0xb3a07a, cap = 0x3d322e, ledge = 0x7d766f, rim = 0xd3cdbf, boards = 0x453b37;
  const roof = { cap, capH: 0.24, roof: 0xb9bbb8 };
  mass(ctx, elevation, rect(98.57, 2294.31, 122.44, 2308.76), -1.2, 6.15, tan, M.STUCCO, roof);
  mass(ctx, elevation, rect(122.44, 2294.31, 127.9, 2304.25), -1.2, 4.75, tan, M.STUCCO, { ...roof, skip: [1, 3] });
  // Porch: fascia with the arches cut from its lower edge, roof, ceiling and floor.
  const X = 133.17, N = 2294.31, S = 2304.25, e = elevation(ctx, [X, S], [X, N]);
  const up = elevation(ctx, [127.9, S], [X, S]), dn = elevation(ctx, [X, N], [127.9, N]);
  up.face([[127.9, S], [X, S], [X, N], [127.9, N]].map(([x, z]) => [x, ctx.floor + 4.75, z]), 0xb9bbb8, M.MEMBRANE, 5.3, 10);
  up.face([[127.9, N], [X, N], [X, S], [127.9, S]].map(([x, z]) => [x, ctx.floor + 3.95, z]), 0x6d5a45);
  const slab = elevation(ctx, [127.9, S + 0.2], [X + 0.4, S + 0.2]);
  slab.box(0, -0.9, slab.L, 1, 0, e.L + 0.3, concrete, M.CONCRETE, true);
  const arch = (f, u0, u1, spring, rise, top, n) => {
    const pt = i => [u0 + ((u1 - u0) * i) / n, spring + rise * Math.sin((Math.PI * i) / n) ** 0.8];
    for (let i = 0; i < n; i++) {
      const [a, y] = pt(i), [b, h] = pt(i + 1);
      f.face([f.p(a, y, 0), f.p(b, h, 0), f.p(b, top, 0), f.p(a, top, 0)], tan, M.STUCCO, b - a, 0.8);
      if (!near) continue;
      f.face([f.p(a, y, 0.03), f.p(b, h, 0.03), f.p(b, h + 0.19, 0.03), f.p(a, y + 0.19, 0.03)], rim);
      f.face([f.p(a, y, -0.32), f.p(b, h, -0.32), f.p(b, h, 0.03), f.p(a, y, 0.03)], rim);
    }
  };
  const n = near ? 12 : 2;
  for (const u of [0.42, 5.17]) arch(e, u, u + 4.37, 3.1, 0.85, 4.75, n);
  for (const [u, w] of [[0, 0.42], [4.79, 0.38], [9.54, 0.4]]) e.panel(u, 3.1, w, 1.65, 0, tan, M.STUCCO);
  // The porch sides open under a scalloped edge that climbs in lobes to a flat top (1301).
  for (const f of [up, dn]) {
    if (!near) { f.panel(0, 3.95, f.L, 0.8, 0, tan, M.STUCCO); for (const u of [0, f.L - 0.5]) f.panel(u, 3.05, 0.5, 0.9, 0, tan, M.STUCCO); continue; }
    const u0 = .45, u1 = f.L - .45, lobes = 9, m = lobes * 4;
    const edge = i => { const t = i / m; return [u0 + (u1 - u0) * t, 3 + .82 * Math.min(1, Math.sin(Math.PI * t) * 1.35) + .15 * Math.abs(Math.sin(Math.PI * t * lobes))]; };
    f.panel(0, 3, u0, 1.75, 0, tan, M.STUCCO); f.panel(u1, 3, u0, 1.75, 0, tan, M.STUCCO);
    for (let i = 0; i < m; i++) {
      const [a, y] = edge(i), [b, h] = edge(i + 1);
      f.face([f.p(a, y, 0), f.p(b, h, 0), f.p(b, 4.75, 0), f.p(a, 4.75, 0)], tan, M.STUCCO, b - a, 0.8);
      f.face([f.p(a, y, -.3), f.p(b, h, -.3), f.p(b, h, 0), f.p(a, y, 0)], 0x9b8a67, M.STUCCO);
    }
  }
  for (const u of [0.05, 4.8, 9.52]) {
    if (!near) { e.panel(u - 0.08, 0, 0.5, 3.15, 0, boards); continue; }
    e.box(u, 1.4, 0.36, 1.75, -0.03, 0.34, boards, M.PLAIN, true);
    e.box(u - 0.08, 0, 0.5, 1.42, 0.03, 0.5, ledge, M.STONE, true);
  }
  // Front wall in the shade of the porch: three arched windows and the white-framed door.
  const f = elevation(ctx, [127.9, S], [127.9, N]);
  const sign = { s: elevation(ctx, [128.4, 2299.3], [133.6, 2299.3]), n: elevation(ctx, [133.6, 2299.1], [128.4, 2299.1]) };
  if (near) sign.s.box(0, 4.75, 5.2, 1.75, 0, 0.2, white, M.PLAIN, true);
  else for (const w of [sign.s, sign.n]) w.panel(0, 4.75, 5.2, 1.75, 0, white);
  if (!near) {
    for (const u of [0.35, 2.8, 5.2]) f.panel(u, 1.45, 1.6, 1.6, 0.03, dark);
    return;
  }
  const stone = (w, u, l, h, y = -1.2) => { w.panel(u, y, l, h - y, 0.05, ledge, M.STONE); w.box(u, h, l, 0.07, 0.1, 0.1, 0xb8b0a4); };
  const arched = (w, u, wd, y = 1.45, h = 1.55) => {
    w.panel(u - 0.16, y - 0.06, wd + 0.32, h, 0.03, rim, M.STUCCO);
    const c = u + wd / 2, a = i => [c - (wd / 2 + 0.16) * Math.cos((Math.PI * i) / 6), y + h - 0.06 + 0.34 * Math.sin((Math.PI * i) / 6)];
    for (let i = 0; i < 6; i++) w.face([w.p(c, y + h - 0.06, 0.03), w.p(...a(i + 1), 0.03), w.p(...a(i), 0.03)], rim, M.STUCCO);
    glazing(w, M, u, y, wd, h, 0.045, white, 1, 1, { tint: [0.1, 0.1, 0.14] });
  };
  stone(f, 0, 7.4, 1.33); stone(f, 9.05, f.L - 9.05, 1.33);
  for (const u of [0.35, 2.75, 5.2]) arched(f, u, 1.6);
  text(f, 5.5, 2.05, 1, 0.3, 0.09, 'OPEN', '#e8dcc0');
  glazing(f, M, 7.55, 0.1, 1.35, 2.9, 0.06, white, 1, 1, { t: 0.12, tint: [0.1, 0.1, 0.2] });
  f.panel(7.6, 2.25, 1.25, 0.1, 0.085, white); f.panel(8.62, 0.1, 0.08, 2.2, 0.085, white);
  // Bull-head emblems at the arch corners, front and north.
  for (const [w, u] of [[e, 0.45], [e, 9.45], [dn, 0.4]]) {
    const b = pts => w.face(pts.map(([a, y]) => w.p(u + a, 4.08 + y, 0.035)), boards);
    b([[-0.16, 0], [0.16, 0], [0.24, 0.36], [-0.24, 0.36]]);
    b([[-0.24, 0.24], [-0.2, 0.36], [-0.3, 0.56], [-0.36, 0.32]]);
    b([[0.24, 0.24], [0.36, 0.32], [0.3, 0.56], [0.2, 0.36]]);
  }
  // Standing letters, blue sides and flowered faces.
  const flowers = [0xd9c24a, 0x7fae6a, 0xd9803a, 0xe2d9a0];
  for (const [word, u0] of [['EL', 2.25], ['TORO', 5.5]]) [...word].forEach((ch, i) => LETTERS[ch].forEach(([u, y, w, h], k) => {
    e.box(u0 + i * 0.8 + u, 0.1 + y, w, h, -0.55, 0.26, 0x24459b, M.PLAIN, true);
    e.panel(u0 + i * 0.8 + u + 0.02, 0.12 + y, w - 0.04, h - 0.04, -0.54, flowers[(i + k) % 4]);
  }));
  // Roof sign, flag at the street end and cactus at the other on both faces.
  for (const [w, flagU, cactusU] of [[sign.s, 4.05, 0.1], [sign.n, 0.1, 4.05]]) {
    for (const [u, y, l, h] of [[0.04, 4.98, 5.12, 0.05], [0.04, 6.42, 5.12, 0.05], [0.04, 4.98, 0.05, 1.49], [5.11, 4.98, 0.05, 1.49], [1.13, 4.98, 0.04, 1.49], [4.03, 4.98, 0.04, 1.49]])
      w.panel(u, y, l, h, 0.012, 0xc23a2a);
    text(w, 1.4, 5.86, 2.4, 0.5, 0.02, 'EL TORO', '#c4371f');
    text(w, 1.22, 5.43, 2.76, 0.36, 0.02, 'MEXICAN RESTAURANT', '#c9471f');
    text(w, 1.5, 5.12, 2.2, 0.2, 0.02, 'Authentic Mexican Food', '#3a3230');
    for (const [k, c] of [[0, 0x2f7a4d], [1, 0xf2f0e8], [2, 0xb93a30]]) w.panel(flagU + 0.08 + k * 0.3, 5.12, 0.3, 1.2, 0.014, c);
    disc(w, flagU + 0.53, 5.72, 0.33, 0.02, 0x4a7fa0); disc(w, flagU + 0.53, 5.72, 0.18, 0.028, 0x4b3a2a);
    disc(w, cactusU + 0.5, 5.72, 0.42, 0.014, 0xe59a35); disc(w, cactusU + 0.5, 5.72, 0.29, 0.02, 0xd8582c);
    for (const [u, y, l, h] of [[0.44, 5.3, 0.13, 0.85], [0.27, 5.6, 0.08, 0.32], [0.27, 5.57, 0.2, 0.08], [0.66, 5.7, 0.08, 0.3], [0.55, 5.65, 0.19, 0.08]]) w.panel(cactusU + u, y, l, h, 0.028, 0x3f6b35);
  }
  // North side: OPEN window and small awning, then the boarded bay with paired windows, then the kitchen end.
  const m = elevation(ctx, [127.9, N], [122.44, N]), q = elevation(ctx, [122.44, N], [98.57, N]);
  stone(m, 0, m.L, 1.33); arched(m, 1.45, 1.6);
  text(m, 1.75, 2.05, 1, 0.3, 0.09, 'OPEN', '#e8dcc0');
  m.box(3.9, 3.3, 1.7, 0.3, 0.7, 0.7, cap, M.PLAIN, true);
  stone(q, 0.6, 15.1, 1.4, -0.9);
  q.panel(0.95, 1.47, 14.45, 3.55, 0.06, boards, M.WOOD);
  q.box(0.75, 4.95, 14.85, 0.2, 0.42, 0.42, cap, M.PLAIN, true);
  for (const u of [0.95, 3.75, 6.68, 9.47, 12.56, 15.35]) q.box(u - 0.09, 0, 0.18, 5, 0.17, 0.12, 0x352c29);
  for (const u of [1.29, 2.43, 7.06, 8.28, 12.9, 14.06, 17.2, 18.37]) glazing(q, M, u, 3.73, 0.93, 0.94, 0.08, white, 1, 2, { t: 0.08 });
  glazing(q, M, 1.05, 1.5, 2.45, 0.8, 0.08, white, 1, 1); glazing(q, M, 6.93, 1.5, 1.18, 0.8, 0.08, white, 1, 1);
  text(q, 3.98, 4.16, 0.85, 0.42, 0.08, 'EL TORO', '#a58658');
  // Tan bull on the boards.
  for (const pts of [[[4.95, 3.75], [5.85, 3.62], [5.9, 4], [5.1, 4.12]], [[5.75, 3.7], [6.1, 3.72], [6.12, 3.98], [5.85, 4.05]], [[5, 3.4], [5.12, 3.4], [5.25, 3.8], [5.05, 3.85]], [[5.6, 3.38], [5.72, 3.38], [5.8, 3.75], [5.62, 3.75]], [[4.85, 4.35], [4.92, 4.38], [5.12, 4.08], [5, 4.02]]])
    q.face(pts.map(p => q.p(...p, 0.075)), 0xa58658);
  q.panel(16.95, -0.2, 1.3, 2.75, 0.04, 0x8b8f92);
  q.face([q.p(16.7, 2.9, 1.3), q.p(22.05, 2.9, 1.3), q.p(22.05, 3.5, 0.05), q.p(16.7, 3.5, 0.05)], 0xe4e6e3, M.METALROOF, 5.3, 1.4);
  q.panel(16.7, 2.78, 5.35, 0.13, 1.3, white);
  for (const u of [16.8, 19.4, 21.95]) post(q, u, -0.6, 2.85, 1.2, 0x5c5048, 0.12);
  // South side: brown door above its concrete dock.
  const s = elevation(ctx, [122.44, 2308.76], [122.44, S]), b = elevation(ctx, [122.44, S], [127.9, S]), l = elevation(ctx, [98.57, 2308.76], [122.44, 2308.76]);
  stone(b, 0, b.L, 1.33); arched(b, 3.4, 1.3); stone(l, 12, l.L - 12, 1.3);
  stone(s, 0, 1.35, 1.3); stone(s, 3.45, 1.06, 1.3);
  s.panel(1.38, 0.35, 2.04, 2.85, 0.03, 0x4e3d33); s.panel(1.52, 0.35, 1.76, 2.65, 0.045, 0x5c483c); s.panel(2.39, 0.35, 0.03, 2.65, 0.05, 0x382b24);
  s.box(0.9, -0.9, 3.6, 1.15, 1.3, 1.3, concrete, M.CONCRETE);
}
function disc(f, u, y, r, d, c) {
  f.face(Array.from({ length: 10 }, (_, i) => f.p(u + r * Math.cos((i * Math.PI) / 5), y + r * Math.sin((i * Math.PI) / 5), d)), c);
}

// ---------------------------------------------------------------------------
// Fire Department (1351, 1352, 1356, 1357): two storeys of mottled brick with narrow full-height dark bays, the entrance
// under a flat black canopy, the lower west hall, and the seven-door engine bay under its own sloping roof.
export function buildFire(ctx, elevation) {
  const { mat: M, near } = ctx, brick = 0x996f5b, trim = 0x4c4844, copper = 0x7b4a38, door = 0x7d6259, eave = 0x6a655f;
  const V = M.VARIEGATED_BRICK, cap = { cap: trim, capH: 0.12, roof: 0x9b9c9a };
  mass(ctx, elevation, [[224.2, 2296.3], [224.2, 2260.9], [232.5, 2260.9], [232.5, 2296.3]].reverse(), -1.2, 7.95, brick, V, cap);
  mass(ctx, elevation, rect(224.49, 2296.3, 236.1, 2311), -1.5, 7.95, brick, V, cap);
  mass(ctx, elevation, rect(221.75, 2304.3, 224.49, 2311), -1.5, 6.95, brick, V, { ...cap, skip: [1] });
  // West hall under a low roof, ridge east to west.
  const hall = [201.7, 2266, 224.2, 2291], [x0, z0, x1, z1] = hall, mid = (z0 + z1) / 2;
  for (const [a, b] of [[[x0, z1], [x1, z1]], [[x1, z0], [x0, z0]]]) {
    const f = elevation(ctx, a, b), h = (z1 - z0) / 2;
    f.panel(0, -1.3, f.L, 7.35, 0, brick, V);
    f.face([f.p(-0.2, 6, 0.3), f.p(f.L, 6, 0.3), f.p(f.L, 7.2, -h), f.p(-0.2, 7.2, -h)], 0xa9aba8, M.METALROOF, f.L, h);
    if (near) f.box(-0.2, 5.9, f.L + 0.2, 0.2, 0.34, 0.3, eave);
  }
  const w = elevation(ctx, [x0, z0], [x0, z1]);
  w.panel(0, -1.3, w.L, 7.35, 0, brick, V);
  w.face([w.p(0, 6.05, 0), w.p(w.L, 6.05, 0), w.p(mid - z0, 7.2, 0)], brick, V, w.L, 1.2);
  // Engine bay: walls to a sloping roof that drains south over the doors.
  const s = elevation(ctx, [202.14, 2322.08], [236.23, 2322.08]), back = 2310.6, deep = 2322.08 - back;
  s.panel(0, -1.5, s.L, 5.3, 0, brick, V);
  for (const [x, a, b, p, q] of [[236.23, 2322.08, back, 3.75, 5.65], [202.14, back, 2322.08, 5.65, 3.75]]) {
    const f = elevation(ctx, [x, a], [x, b]);
    f.face([f.p(0, -1.5, 0), f.p(f.L, -1.5, 0), f.p(f.L, q, 0), f.p(0, p, 0)], brick, V, f.L, 6);
    if (near) f.face([f.p(-0.3, p - 0.25, 0.1), f.p(f.L, q - 0.2, 0.1), f.p(f.L, q + 0.08, 0.1), f.p(-0.3, p + 0.03, 0.1)], eave);
  }
  const n = elevation(ctx, [221.75, back], [202.14, back]);
  n.panel(0, -1.5, n.L, 7.15, 0, brick, V);
  s.face([s.p(-0.1, 3.72, 0.45), s.p(s.L + 0.1, 3.72, 0.45), s.p(s.L + 0.1, 5.68, -deep), s.p(-0.1, 5.68, -deep)], 0xb3b6b4, M.METALROOF, s.L, deep);
  const bays = Array.from({ length: 7 }, (_, i) => 3.55 + i * 4.43);
  for (const u of bays) {
    s.panel(u, -0.85, 3.1, 3.45, 0.02, door, near ? M.PLAIN : M.GARAGE);
    if (!near) continue;
    // Ribbed brown sections, three small lights at chest height.
    for (let j = 1; j < 9; j++) s.panel(u, -0.85 + j * 0.383, 3.1, 0.03, 0.03, 0x5f4a43);
    for (let j = 0; j < 3; j++) glazing(s, M, u + 0.28 + j * 0.96, 0.22, 0.62, 0.3, 0.035, black, 1, 1, { t: 0.045 });
  }
  // Dark bays: u from the left end of each wall, width; heights of the sill, lower light, spandrel and head.
  const wing = elevation(ctx, [232.5, 2296.3], [232.5, 2260.84]), e = elevation(ctx, [236.1, 2311], [236.1, 2296.3]);
  const slots = [...[3.92, 7.4, 10.9, 14.24, 17.7, 20.7, 23.8, 30.4].map(u => [wing, u, 0.82, [0.73, 1.47, 2.97, 4.59, 6.18]]),
    ...[4.25, 6.81].map(u => [e, u, 0.78, [0.15, 0.85, 2.45, 4.56, 6]])];
  for (const [f, u, l, [base, low, sill, mids, head]] of slots) {
    f.panel(u, base, l, head - base, 0.02, dark);
    if (!near) continue;
    glazing(f, M, u, low, l, sill - low, 0.035, black, 1, 2, { t: 0.08, tint: [0.1, 0.1, 0.32] });
    glazing(f, M, u, mids, l, head - mids, 0.035, black, 1, 2, { t: 0.08, tint: [0.1, 0.1, 0.5] });
    f.panel(u + 0.05, sill + 0.03, l - 0.1, mids - sill - 0.06, 0.03, 0x34383c);
  }
  e.panel(9.36, 0.05, 1.72, 5.95, 0.02, dark);
  if (!near) return;
  // Soldier course under the metal edge, downspouts, lamps and plaques.
  for (const f of [wing, e]) f.box(0, 7.35, f.L, 0.48, 0.035, 0.035, 0x8a6250, V);
  for (const u of [6.65, 19.1, 29.7]) { wing.box(u - 0.06, -0.3, 0.12, 7.85, 0.13, 0.12, copper); wing.box(u - 0.16, 7.5, 0.32, 0.24, 0.2, 0.2, copper); }
  for (const u of [5.7, 12.6, 19.4, 26.4, 33.2]) wing.box(u - 0.18, 3.62, 0.36, 0.17, 0.2, 0.2, dark);
  wing.panel(27.44, 2.45, 0.56, 0.52, 0.03, 0x6b5136);
  // Entrance: three-light window, spandrel, dark double door, canopy on rods, raised letters.
  glazing(e, M, 9.36, 4.56, 1.72, 1.44, 0.035, black, 3, 1, { t: 0.08, tint: [0.1, 0.1, 0.4] });
  e.panel(9.42, 3, 1.6, 1.5, 0.03, 0x34383c);
  for (const u of [9.42, 10.25]) glazing(e, M, u, 0.08, 0.8, 2.4, 0.04, black, 1, 1, { t: 0.11, tint: [0.1, 0.1, 0.18] });
  e.box(10.16, 0.95, 0.04, 0.5, 0.12, 0.04, 0xb9bcbd); e.box(10.32, 0.95, 0.04, 0.5, 0.12, 0.04, 0xb9bcbd);
  e.box(5.75, 2.56, 6.35, 0.36, 1.25, 1.25, 0x26282a, M.PLAIN, true);
  e.box(5.7, 2.76, 6.45, 0.12, 1.3, 1.3, 0x33363a, M.PLAIN, true);
  for (const u of [6.6, 9, 11.4]) e.face([e.p(u, 2.92, 1), e.p(u + 0.05, 2.92, 1), e.p(u + 0.05, 3.7, 0.02), e.p(u, 3.7, 0.02)], 0x9da1a3);
  text(e, 11.4, 2.08, 1.02, 0.3, 0.05, 'FIRE', '#d9d8d2');
  text(e, 11.36, 1.64, 2.5, 0.3, 0.05, 'DEPARTMENT', '#d9d8d2');
  e.panel(8.18, 1.08, 0.6, 0.75, 0.03, 0x6b5136); e.panel(8.22, 1.12, 0.52, 0.67, 0.036, 0x4d3b2a);
  e.box(11.3, 1.12, 0.3, 0.24, 0.12, 0.12, black);
  // Landing, steps, rail and the block planter at the corner.
  e.box(8.6, -0.8, 3.1, 0.86, 1.7, 1.7, concrete, M.CONCRETE);
  for (let i = 0; i < 4; i++) e.box(8.6, -0.8, 3.1, 0.71 - i * 0.15, 2.0 + i * 0.3, 0.31, concrete, M.CONCRETE);
  for (const u of [11.62]) { post(e, u, 0, 0.95, 1.5, 0xb9bcbd, 0.05); post(e, u, -0.6, 0.55, 2.35, 0xb9bcbd, 0.05); e.face([e.p(u, 0.9, 1.5), e.p(u, 0.5, 2.4), e.p(u, 0.56, 2.4), e.p(u, 0.96, 1.5)], 0xb9bcbd); e.face([e.p(u, 0.96, 1.5), e.p(u, 0.56, 2.4), e.p(u, 0.5, 2.4), e.p(u, 0.9, 1.5)], 0xb9bcbd); }
  // Block planter: a tall front wall returning to the steps, bark inside, the low end stepping down along the wing.
  e.box(11.95, -0.9, 5.6, 1.55, 3, 0.3, 0xa08a72, M.BLOCK, true); e.box(11.95, -0.9, 0.3, 1.55, 2.7, 2.7, 0xa08a72, M.BLOCK, true); e.box(17.25, -0.9, 0.3, 1.55, 2.7, 2.7, 0xa08a72, M.BLOCK, true);
  e.box(12.2, -0.9, 5.1, 1.42, 2.72, 2.72, 0x5b4335, M.BLOCK); e.box(17.5, -0.9, 3.2, 1.2, 1.6, 1.6, 0xa08a72, M.BLOCK);
  // Engine bay details: gutter, spouts, concrete pier feet, wall lights, bollards, the plain west end and its door.
  s.box(-0.1, 3.58, s.L + 0.2, 0.2, 0.52, 0.12, 0x6a655f);
  s.panel(-0.1, 3.42, s.L + 0.2, 0.18, 0.03, eave);
  for (const u of [2.95, 11.85, 20.7, 29.6]) s.box(u, -0.85, 0.12, 4.4, 0.14, 0.12, eave);
  const piers = [[0, bays[0]], ...bays.map((u, i) => [u + 3.1, bays[i + 1] ?? s.L])];
  for (const [a, b] of piers) s.box(a, -1.4, b - a, 0.95, 0.035, 0.035, concrete, M.CONCRETE);
  for (const u of bays) { s.box(u + 3.6, 2.5, 0.32, 0.18, 0.2, 0.2, 0x9b968c); for (const o of [-0.32, 3.42]) s.box(u + o - 0.1, -1.4, 0.2, 1.65, 1.1, 0.2, 0xe0d6b4); }
  s.panel(1.15, -0.85, 1, 2.1, 0.03, 0x4f4a47); s.panel(1.22, -0.85, 0.86, 2.03, 0.04, 0x6b6460);
  // Round roof ventilator.
  const vent = elevation(ctx, [0, 0], [1, 0]);
  for (const [r, a, b, c] of [[0.75, 5, 6.5, 0xb9bdbf], [1.05, 6.5, 7.1, 0xc9cdcf], [0.8, 7.1, 7.5, 0xb0b5b8]]) {
    const at = i => [211.5 + r * Math.cos((i * Math.PI) / 5), 2313 + r * Math.sin((i * Math.PI) / 5)];
    for (let i = 0; i < 10; i++) { const k = elevation(ctx, at(i + 1), at(i)); k.panel(0, a, k.L, b - a, 0, c, M.METAL); }
    vent.face(Array.from({ length: 10 }, (_, i) => { const [x, z] = at(9 - i); return [x, ctx.floor + b, z]; }), c);
  }
}

// ---------------------------------------------------------------------------
// Images salon (1298, 0233, 1300): a grey two-storey block with one-storey wings, a red steel gable over the front porch
// and the red outside stair up its east wall.
export const SALON_OUTLINE = [[83, 2328.7], [94, 2328.7], [94, 2318.5], [96, 2318.5], [96, 2311.3], [94, 2311.3], [94, 2313], [83, 2313]];
export function buildSalon(ctx, elevation) {
  const { mat: M, near } = ctx, grey = 0x969aa0, side = 0x888b91, red = 0xb8303a, stair = 0x8a3b34;
  const edge = { cap: 0x6f7277, capH: 0.1, roof: 0x9d9fa0 };
  mass(ctx, elevation, rect(86, 2319, 94, 2328.7), -1, 6.5, grey, M.STUCCO, edge);
  mass(ctx, elevation, rect(83, 2313, 86, 2328.6), -1, 3.45, grey, M.STUCCO, { ...edge, skip: [1] });
  mass(ctx, elevation, rect(86, 2313, 94, 2319), -1, 3.45, side, M.STUCCO, { ...edge, skip: [0, 3] });
  mass(ctx, elevation, rect(94, 2311.3, 96, 2318.5), -1, 3.4, side, M.STUCCO, edge);
  // Porch roof, ridge to the street.
  const Z = 2331.6, W = 85.2, E = 94.6, f = elevation(ctx, [W, Z], [E, Z]), half = f.L / 2, e = elevation(ctx, [E, Z], [E, 2328.7]), w = elevation(ctx, [W, 2328.7], [W, Z]);
  for (const k of [e, w]) k.face([k.p(0, 2.2, 0), k.p(k.L, 2.2, 0), k.p(k.L, 4.15, -half), k.p(0, 4.15, -half)], red, M.METALROOF, k.L, half);
  f.face([f.p(0.25, 2.3, -0.7), f.p(f.L - 0.25, 2.3, -0.7), f.p(half, 4.05, -0.7)], side, M.STUCCO, 9, 1.8);
  f.box(-0.3, -0.8, f.L + 0.8, 0.82, 0.25, 3.1, concrete, M.CONCRETE);
  const u = x => x - W, F = elevation(ctx, [86, 2328.7], [94, 2328.7]), S = elevation(ctx, [94, 2328.7], [94, 2319]);
  F.panel(3.1, 0.05, 0.95, 2.05, 0.04, 0xc0342f);
  S.panel(0.5, 3.85, 2.4, 1.4, 0.04, white);
  if (!near) return;
  f.face([[W, 2328.7], [E, 2328.7], [E, Z], [W, Z]].map(([x, z]) => [x, ctx.floor + 2.14, z]), 0xd9d9d4);
  for (const [a, b, p, q] of [[0, half, 2.2, 4.15], [half, f.L, 4.15, 2.2]]) {
    f.face([f.p(a, p - 0.2, 0.01), f.p(b, q - 0.2, 0.01), f.p(b, q - 0.06, 0.01), f.p(a, p - 0.06, 0.01)], white);
    f.face([f.p(a, p - 0.06, 0.02), f.p(b, q - 0.06, 0.02), f.p(b, q + 0.04, 0.02), f.p(a, p + 0.04, 0.02)], red);
    // Boarded soffit from the barge to the gable wall.
    f.face([f.p(b, q - 0.08, -0.7), f.p(b, q - 0.08, 0), f.p(a, p - 0.08, 0), f.p(a, p - 0.08, -0.7)], 0xe4e4df);
  }
  for (const k of [e, w]) k.panel(0, 2.02, k.L, 0.19, 0.01, white);
  for (const x of [85.9, 88.4, 91.1, 94]) post(f, u(x), 0, 2.25, -0.45, white, 0.2);
  f.box(u(89), 2.22, 1.75, 1.15, -0.62, 0.06, red, M.PLAIN);
  f.panel(u(89.06), 2.28, 1.63, 1.03, -0.61, white);
  text(f, u(89.15), 2.7, 1.45, 0.5, -0.6, 'IMAGES', '#24272b');
  text(f, u(89.3), 2.42, 1.15, 0.17, -0.6, 'hair & tanning salon', '#3a3d41');
  // Street wall: paired white-framed windows, the red door with its oval light, the wing's black door.
  for (const [a, y, l, h] of [[0.6, 4.25, 1.7, 1.3], [4.35, 3.9, 1.85, 1.65], [0.5, 0.35, 2.4, 1.75], [4.6, 0.3, 2.35, 1.8]]) {
    F.panel(a - 0.1, y - 0.1, l + 0.2, h + 0.2, 0.03, white);
    glazing(F, M, a, y, l, h, 0.045, black, 2, y > 3 ? 2 : 1, { t: 0.06, tint: [0.1, 0.1, 0.26] });
    F.panel(a + l / 2 - 0.05, y, 0.1, h, 0.07, white);
  }
  F.panel(3, 0.02, 1.15, 2.15, 0.03, white);
  F.face(Array.from({ length: 10 }, (_, i) => F.p(3.58 + 0.17 * Math.cos((i * Math.PI) / 5), 1.45 + 0.36 * Math.sin((i * Math.PI) / 5), 0.055)), [0.1, 0.1, 0.25], M.GLASS);
  const wing = elevation(ctx, [83, 2328.6], [86, 2328.6]);
  wing.panel(1, 0, 1.1, 2.2, 0.03, white); glazing(wing, M, 1.08, 0.02, 0.94, 2.1, 0.045, black, 1, 1, { t: 0.13 });
  // East wall: sign, window, small picture board, upper door.
  S.panel(0.43, 3.78, 2.54, 1.54, 0.035, red); S.panel(0.5, 3.85, 2.4, 1.4, 0.045, white);
  text(S, 0.75, 4.5, 1.95, 0.6, 0.06, 'IMAGES', '#24272b'); text(S, 1.15, 4.05, 1.1, 0.34, 0.06, 'Salon', '#2c2f33');
  S.panel(3.35, 3.95, 1.15, 1.6, 0.04, white); glazing(S, M, 3.58, 4.25, 0.7, 1.15, 0.055, black, 1, 2, { t: 0.06 });
  S.panel(5.35, 4.45, 0.8, 0.85, 0.04, white); S.panel(5.42, 4.52, 0.66, 0.71, 0.05, 0xd9d6cd);
  S.panel(7.05, 3.1, 1.05, 2.1, 0.04, black);
  // Outside stair in two flights to a railed landing on posts.
  const rail = (a, p, b, q, d) => { for (const g of [1, 0]) { const v = [[a, p + 0.85], [b, q + 0.85], [b, q + 0.95], [a, p + 0.95]].map(([m, y]) => S.p(m, y, d)); S.face(g ? v : v.reverse(), stair); } };
  const flight = (a, p, b, q) => {
    const n = Math.round((q - p) / 0.2), run = (b - a) / n, rise = (q - p) / n;
    for (let i = 0; i < n; i++) S.box(a + i * run, p + (i + 1) * rise - 0.05, run + 0.03, 0.05, 1.05, 0.95, 0xa79c8e);
    for (let i = 0; i < n; i += 1) S.box(a + (i + 0.5) * run, p + (i + 0.7) * rise, 0.04, 0.88, 1.12, 0.04, stair);
    const v = [[a, p - 0.12], [b, q - 0.12], [b, q + 0.14], [a, p + 0.14]].map(([m, y]) => S.p(m, y, 1.12));
    S.face(v, stair); rail(a, p, b, q, 1.13);
  };
  flight(0.6, -0.15, 2.5, 1.45); flight(3.3, 1.45, 5.2, 3.05);
  S.box(2.5, 1.33, 0.8, 0.12, 1.12, 1.1, stair, M.PLAIN, true); rail(2.5, 1.45, 3.3, 1.45, 1.13);
  S.box(5.2, 2.85, 4, 0.2, 2.9, 2.88, stair, M.PLAIN, true); rail(5.2, 3.05, 9.2, 3.05, 2.9);
  for (let i = 0; i <= 13; i++) S.box(5.2 + i * 0.303, 3.05, 0.04, 0.88, 2.89, 0.04, stair);
  const end = elevation(ctx, [94, 2323.5], [96.9, 2323.5]);
  for (let i = 4; i <= 9; i++) end.box(i * 0.3, 3.05, 0.04, 0.88, 0, 0.04, stair);
  end.box(1.1, 3.9, 1.8, 0.1, 0.01, 0.05, stair);
  for (const [a, y, d] of [[5.3, 3, 2.8], [9.1, 3, 2.8], [2.55, 1.4, 1.05], [3.25, 1.4, 1.05]]) post(S, a, -0.8, y, d, stair, 0.13);
  const back = elevation(ctx, [96, 2318.5], [96, 2311.3]);
  back.panel(1.6, 0, 0.95, 2.05, 0.03, white);
}
