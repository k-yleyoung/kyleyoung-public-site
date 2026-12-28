// Furniture for the plain public rooms, drawn by each prop's `look` (place-rooms.js chooses them). Every
// builder works in the prop's own frame: L along x, D front to back, the front towards -z, h its height.
// `m` is the room's mesher, `glow` takes parts that are lit from inside. References: the interior photos
// named in place-rooms.js (El Toro, China Garden, Donut Palace, the Days Inn, PC's Elkhorn Steakhouse, Country Carpet, Friends Clothing, Images,
// Maurices, Pigskin Pub, Hy-Vee, Chillicothe Ford, the Animal Hospital and the courthouse).
import { dim } from './place-mesh.js';
import { vehicleGeometry, vehicleWheelMounts, wheelGeometry } from './vehicles-view.js';

const OAK = 0xa5692e, WALNUT = 0x5a3a26, STEEL = 0xb9bec2, DARK = 0x202327, WHITE = 0xf1efe9, IRON = 0x1b1c1e, CHROME = 0xcfd4d8;

/** Goods along a shelf line, `L` metres wide, standing at y on the plane z. */
function row(m, L, y, z, clear, goods, n = 0, facing = 'f', cx = 0) {
  const H = Math.min(clear, 0.26), count = Math.max(1, Math.round(L / 1.25)), w = L / count, part = Math.min(1, w / 1.3);
  for (let i = 0; i < count; i++) {
    const uv = m.print.goods(goods, (n + i) % 2), du = uv[2] - uv[0], a = ((n * 37 + i * 53) % 10) / 10 * (1 - part);
    m.face(cx - L / 2 + w * (i + 0.5), y + H / 2, z, w, H, [uv[0] + du * a, uv[1], uv[0] + du * (a + part), uv[3]], facing);
  }
}

/** A shelving unit: back, ends, boards and stock. `levels` boards from y0 up; `ends` colour of the frame. */
function shelves(m, L, D, h, { goods, frame = WHITE, back = frame, board = frame, levels = Math.max(2, Math.round(h / 0.36)), y0 = 0.1, n = 0, tags = false, top = true, clear = null }) {
  const Z = D / 2, step = (h - y0 - (top ? 0.03 : 0)) / levels;
  m.quad([L / 2, 0, Z - 0.02], [-L / 2, 0, Z - 0.02], [-L / 2, h, Z - 0.02], [L / 2, h, Z - 0.02], back, [0, 0, -1]);
  for (const s of [-1, 1]) m.box(0.035, h, D, s * (L / 2 - 0.018), h / 2, 0, frame);
  m.box(L - 0.06, y0, D - 0.05, 0, y0 / 2, 0.02, dim(frame, 0.55));
  if (top) m.box(L, 0.035, D, 0, h - 0.018, 0, frame);
  for (let k = 0; k < levels; k++) {
    const y = y0 + k * step;
    if (k) m.box(L - 0.06, 0.025, D - 0.03, 0, y - 0.012, 0, board);
    if (tags) m.face(0, y - 0.012, -Z + 0.004, L - 0.08, 0.036, m.print.tags());
    row(m, L - 0.09, y, -Z + 0.06, clear ?? step - 0.05, Array.isArray(goods) ? goods[k % goods.length] : goods, n + k);
  }
}

function legs(m, L, D, h, hex, r = 0.025, inset = 0.06) { for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(r * 2, h, r * 2, x * (L / 2 - inset), h / 2, z * (D / 2 - inset), hex); }
function table(m, L, D, h, top, leg = top, t = 0.045) { m.box(L, t, D, 0, h - t / 2, 0, top); legs(m, L, D, h - t, leg, 0.03); }

/** A chair at x, z; rot 0 faces -z. kinds: ladder, metal, office, soft. */
function chair(m, x, z, rot, kind = 'ladder', hex = 0xa2682f, frame = 0x1d1c1b) {
  m.within(x, z, rot, () => {
    if (kind === 'office') {
      m.beam([0, 0.08, 0], [0, 0.45, 0], 0.035, 0.03, DARK, 5); for (let k = 0; k < 5; k++) m.beam([0, 0.08, 0], [Math.cos(k * 1.257) * 0.27, 0.05, Math.sin(k * 1.257) * 0.27], 0.025, 0.02, DARK, 4);
      m.box(0.5, 0.09, 0.48, 0, 0.49, 0, hex); m.box(0.47, 0.6, 0.08, 0, 0.86, 0.24, hex, 0.1); for (const s of [-1, 1]) { m.box(0.05, 0.035, 0.3, s * 0.28, 0.68, 0.02, DARK); m.box(0.035, 0.2, 0.035, s * 0.28, 0.58, 0.06, DARK); }
      return;
    }
    if (kind === 'soft') { m.box(0.56, 0.1, 0.5, 0, 0.42, -0.02, hex); m.box(0.56, 0.42, 0.08, 0, 0.66, 0.25, hex, 0.12); for (const s of [-1, 1]) { m.box(0.035, 0.62, 0.035, s * 0.29, 0.31, -0.22, frame); m.box(0.035, 0.62, 0.035, s * 0.29, 0.31, 0.22, frame); m.box(0.045, 0.035, 0.5, s * 0.29, 0.63, 0, frame); } return; }
    if (kind === 'parsons') { m.box(0.45, 0.09, 0.46, 0, 0.46, 0, hex); m.box(0.45, 0.52, 0.07, 0, 0.77, 0.21, frame, 0.08); for (const a of [-1, 1]) for (const b of [-0.18, 0.2]) m.box(0.04, 0.42, 0.04, a * 0.19, 0.21, b, 0x241a15); return; }
    m.box(0.42, 0.045, 0.42, 0, 0.45, 0, hex);
    for (const a of [-1, 1]) { m.box(0.035, 0.43, 0.035, a * 0.185, 0.215, -0.18, frame); m.box(0.035, 0.93, 0.035, a * 0.185, 0.465, 0.19, frame); }
    if (kind === 'metal') { m.box(0.38, 0.05, 0.025, 0, 0.92, 0.19, frame); m.box(0.12, 0.4, 0.015, 0, 0.7, 0.19, frame); } else for (const y of [0.62, 0.74, 0.88]) m.box(0.36, y > 0.8 ? 0.09 : 0.05, 0.022, 0, y, 0.19, frame);
  });
}

/** What stands on a dining table: napkins, ketchup and shakers. */
function condiments(m, y, x = 0, z = 0) {
  m.box(0.1, 0.13, 0.13, x, y + 0.065, z, 0x2a2c2e); m.box(0.085, 0.09, 0.012, x, y + 0.07, z - 0.066, WHITE);
  m.beam([x + 0.12, y, z + 0.03], [x + 0.12, y + 0.17, z + 0.03], 0.028, 0.018, 0xc0261c, 6, true); m.beam([x + 0.12, y, z - 0.04], [x + 0.12, y + 0.14, z - 0.04], 0.026, 0.016, 0xe0b02c, 6, true);
  for (const s of [0, 1]) m.beam([x - 0.1, y, z - 0.03 + s * 0.06], [x - 0.1, y + 0.08, z - 0.03 + s * 0.06], 0.018, 0.014, s ? 0x3a3836 : WHITE, 5, true);
}

function monitor(m, glow, x, y, z, rot = 0) {
  m.within(x, z, rot, () => { m.box(0.5, 0.31, 0.03, 0, y + 0.27, 0, DARK); m.box(0.05, 0.12, 0.04, 0, y + 0.06, 0.02, DARK); m.box(0.2, 0.015, 0.14, 0, y + 0.008, 0.01, DARK); m.box(0.4, 0.02, 0.13, 0, y + 0.01, -0.22, 0x33373b); });
  glow.within(x, z, rot, () => glow.quad([0.225, y + 0.14, -0.017], [-0.225, y + 0.14, -0.017], [-0.225, y + 0.41, -0.017], [0.225, y + 0.41, -0.017], 0x9fc3dc, [0, 0, -1]));
}

function register(m, glow, x, y) {
  m.box(0.34, 0.1, 0.36, x, y + 0.05, 0.08, 0x34383c); m.box(0.3, 0.2, 0.05, x, y + 0.24, 0.02, DARK, 0.25);
  glow.quad([x + 0.12, y + 0.17, 0.075], [x - 0.12, y + 0.17, 0.075], [x - 0.12, y + 0.31, 0.04], [x + 0.12, y + 0.31, 0.04], 0x8fb6cc, [0, 0, 1]);
  m.box(0.09, 0.14, 0.06, x + 0.3, y + 0.09, -0.16, 0x2b2f33, -0.4);
}

/** A run of counter: body, kick, top. */
function counter(m, L, D, h, body, top = 0x2f3133, { panels = true, over = 0.05 } = {}) {
  m.box(L - 0.04, h - 0.05, D - 0.06, 0, (h - 0.05) / 2, 0.01, body); m.box(L - 0.02, 0.1, D - 0.03, 0, 0.05, 0, dim(body, 0.4));
  if (panels) { const n = Math.max(2, Math.round(L / 0.7)), w = L / n; for (let i = 0; i < n; i++) m.box(w - 0.1, h - 0.34, 0.014, -L / 2 + w * (i + 0.5), h / 2 + 0.02, -D / 2 + 0.034, dim(body, 1.22)); }
  m.box(L + 0.02, 0.05, D + over, 0, h - 0.025, -over / 4, top);
}

function plantAt(m, x, z, h, pot = 0x7c4a34, n = 0, y = 0) {
  if (y) return m.within(x, z, 0, () => plantAt(m, 0, 0, h, pot, n), y);
  m.beam([x, 0, z], [x, 0.3, z], 0.14, 0.18, pot, 8); m.beam([x, 0.27, z], [x, 0.29, z], 0.17, 0.17, 0x2e2119, 8, true);
  const uv = m.print.foliage(n), H = h - 0.26; for (const r of [0, 1.05, 2.1]) m.within(x, z, r, () => { m.face(0, 0.26 + H / 2, 0, H * 0.72, H, uv, 'f'); m.face(0, 0.26 + H / 2, 0.001, H * 0.72, H, uv, 'b'); });
}

function sofa(m, L, D, h, hex, seats = 3) {
  const a = 0.2, s = (L - 2 * a) / seats, d2 = dim(hex, 0.86);
  m.box(L, 0.24, D - 0.05, 0, 0.2, 0.02, d2); m.box(L, h - 0.1, 0.24, 0, h / 2, D / 2 - 0.13, hex); for (const k of [-1, 1]) { m.box(a, 0.5, D - 0.06, k * (L / 2 - a / 2), 0.33, 0, hex); m.beam([k * (L / 2 - a / 2), 0.58, -D / 2 + 0.05], [k * (L / 2 - a / 2), 0.58, D / 2 - 0.05], 0.11, 0.11, hex, 8); }
  for (let i = 0; i < seats; i++) { const x = -L / 2 + a + s * (i + 0.5); m.box(s - 0.02, 0.16, D - 0.32, x, 0.4, -0.08, dim(hex, 1.1)); m.box(s - 0.03, 0.42, 0.17, x, 0.66, D / 2 - 0.31, dim(hex, 1.06), 0.14); }
  m.box(0.4, 0.38, 0.13, -L / 2 + 0.42, 0.62, 0, 0xc9b58c, 0.3, 0.3);
}

/** Garments hanging from a rail between x0 and x1 at height y. */
function garments(m, x0, x1, y, z, drop, tones, seed = 0) {
  const n = Math.floor((x1 - x0) / 0.055);
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * (x1 - x0) / n, hex = tones[(i * 3 + seed + (i >> 3)) % tones.length], len = drop * (0.86 + ((i * 7 + seed) % 5) * 0.035);
    m.box(0.03, len, 0.4, x, y - 0.06 - len / 2, z, hex); m.box(0.034, 0.05, 0.24, x, y - 0.05, z, dim(hex, 1.1));
  }
}
const WEAR = [0x2c3a55, 0x7b2b34, 0xd8cdb0, 0x4f5a66, 0x94a58c, 0xc9a0a0, 0x22252b, 0xb5653d, 0xe9e6de, 0x5d7f97];

function figure(m, x, z, rot, shirt, skirt, base = 0xd8c6a8) {
  m.within(x, z, rot, () => {
    m.beam([0, 0, 0], [0, 0.02, 0], 0.17, 0.17, IRON, 10, true); m.beam([0, 0.02, 0], [0, 0.85, 0], 0.014, 0.014, IRON, 5);
    m.beam([0, 0.62, 0], [0, 1.0, 0], 0.24, 0.155, skirt, 9); m.beam([0, 0.96, 0], [0, 1.36, 0], 0.15, 0.2, shirt, 9); m.beam([0, 1.36, 0], [0, 1.47, 0], 0.19, 0.06, shirt, 9); m.beam([0, 1.45, 0], [0, 1.56, 0], 0.05, 0.05, base, 7, true);
    for (const s of [-1, 1]) m.beam([s * 0.19, 1.37, 0], [s * 0.27, 0.95, -0.03], 0.055, 0.04, shirt, 6);
  });
}

const cars = new Map();
/** A real vehicle of the game's fleet, as flat-shaded triangles (kept once: the showroom and the lifts share it). */
function car(m, kind, hex, y) {
  let a = cars.get(kind);
  if (!a) {
    const g = vehicleGeometry(kind, undefined, false), flat = g.index ? g.toNonIndexed() : g, w = wheelGeometry(), wheel = w.index ? w.toNonIndexed() : w;
    a = { p: flat.attributes.position.array, n: flat.attributes.normal.array, c: flat.attributes.color.array, wheels: vehicleWheelMounts(kind), wp: wheel.attributes.position.array, wn: wheel.attributes.normal.array, wc: wheel.attributes.color?.array };
    cars.set(kind, a);
  }
  const paint = dim(hex, 1), body = [0, 0, 0];
  for (let i = 0; i < a.p.length; i += 3) {
    const own = a.c[i] === 1 && a.c[i + 1] === 1 && a.c[i + 2] === 1;
    for (let k = 0; k < 3; k++) body[k] = own ? paint[k] : a.c[i + k];
    m.v(a.p[i], a.p[i + 1] + y, a.p[i + 2], a.n[i], a.n[i + 1], a.n[i + 2], body, m.wu, m.wv);
  }
  for (const w of a.wheels) for (let i = 0; i < a.wp.length; i += 3) m.v(w.x + a.wp[i] * w.w, w.y + a.wp[i + 1] * w.r + y, w.z + a.wp[i + 2] * w.r, a.wn[i], a.wn[i + 1], a.wn[i + 2], a.wc ? [a.wc[i], a.wc[i + 1], a.wc[i + 2]] : dim(DARK, 1), m.wu, m.wv);
}

const bedspread = [0x5b6f8a, 0x8a5b4f, 0x6d7a55, 0x9a8466];

export const LOOKS = {
  // ----- counters -----
  till(m, L, D, h, p, glow) {
    counter(m, L, D, h, p.colour ?? 0x7f9a8c); register(m, glow, L * 0.18, h);
    m.box(0.46, 0.02, 0.2, -L / 2 + 0.36, h + 0.01, -D / 2 + 0.13, 0x3a3d40); row(m, 0.44, h + 0.02, -D / 2 + 0.05, 0.12, 'candy', 1, 'f', -L / 2 + 0.36);
    m.face(-0.02, h + 0.09, -D / 2 + 0.07, 0.17, 0.13, m.print.sign('THANK\nYOU', { bg: '#f4f1e6', fg: '#b23a2e', aspect: 1.3 })); m.beam([L / 2 - 0.16, h, -0.1], [L / 2 - 0.16, h + 0.1, -0.1], 0.035, 0.042, WHITE, 7);
  },
  checkout(m, L, D, h, p, glow) {
    counter(m, L, D, h, 0xe6e4de, 0x3a3d40, { panels: false }); m.box(L * 0.55, 0.02, D * 0.6, -L * 0.18, h + 0.012, -0.04, 0x17191b); m.box(L, 0.12, 0.02, 0, h - 0.14, -D / 2 + 0.01, p.colour ?? 0xa9231f);
    register(m, glow, L * 0.3, h); m.beam([L / 2 - 0.06, h, D / 2 - 0.1], [L / 2 - 0.06, 2.0, D / 2 - 0.1], 0.02, 0.02, STEEL, 5); glow.within(0, 0, 0, () => glow.box(0.24, 0.24, 0.1, L / 2 - 0.06, 2.08, D / 2 - 0.1, 0xfff4d8));
    row(m, L * 0.5, h - 0.75, -D / 2 - 0.004, 0.24, 'candy', 2, 'f', -L * 0.15); row(m, L * 0.5, h - 0.48, -D / 2 - 0.004, 0.24, 'candy', 3, 'f', -L * 0.15);
  },
  reception(m, L, D, h, p, glow) {
    const c = p.colour ?? 0x6b4a33; counter(m, L, D, h, c, dim(c, 0.6)); m.box(L - 0.1, 0.04, D * 0.55, 0, 0.74, D * 0.16, dim(c, 1.4)); monitor(m, glow, L * 0.2, h - 0.2, 0.14, Math.PI);
    m.box(0.2, 0.05, 0.28, -L * 0.28, h + 0.025, 0, WHITE); m.beam([-L * 0.08, h, -0.1], [-L * 0.08, h + 0.11, -0.1], 0.035, 0.035, 0x2c5f6b, 7); m.beam([-L * 0.08, h + 0.05, -0.1], [-L * 0.06, h + 0.2, -0.1], 0.005, 0.005, 0xb23a2e, 4);
    m.face(0, h * 0.62, -D / 2 + 0.02, Math.min(1.5, L * 0.6), 0.22, m.print.sign('PLEASE CHECK IN', { bg: '#f2efe6', fg: '#3a3a38', aspect: 6 })); chair(m, L * 0.18, D / 2 + 0.38, 0, 'office', 0x2f3337);
  },
  'desk-dark'(m, L, D, h, p, glow) { counter(m, L, D, h, 0x241f1d, 0x151312); register(m, glow, L * 0.2, h); row(m, L * 0.45, h, 0.05, 0.22, 'care', 1, 'f', -L * 0.2); plantAt(m, L / 2 - 0.2, 0.1, 0.5, 0x33302d, 1, h); },
  'red-desk'(m, L, D, h, p, glow) {
    counter(m, L, D, h, 0x9d2b27, 0xe8e4da, { panels: false }); m.face(0, h * 0.56, -D / 2 + 0.02, Math.min(3, L * 0.86), 0.34, m.print.sign('ANIMAL HOSPITAL', { bg: '#9d2b27', fg: '#f6f0e2', aspect: 8 }));
    monitor(m, glow, L * 0.22, h - 0.18, 0.12, Math.PI); m.box(0.3, 0.32, 0.18, -L * 0.3, h + 0.16, 0, 0xd9c79c); row(m, 0.28, h + 0.03, -0.1, 0.24, 'pets', 1, 'f', -L * 0.3); m.box(0.24, 0.05, 0.3, 0, h + 0.03, 0, WHITE);
  },
  'oak-counter'(m, L, D, h, p, glow) { counter(m, L, D, h, OAK, 0x7c4a1d); monitor(m, glow, 0.5, h - 0.2, 0.1, Math.PI); m.box(0.3, 0.04, 0.24, -0.5, h + 0.02, 0, WHITE); m.face(0, h * 0.6, -D / 2 + 0.02, 1.4, 0.2, m.print.sign('INFORMATION', { bg: '#efe6cc', fg: '#5a3a1a', aspect: 7, serif: true })); chair(m, 0, D / 2 + 0.36, 0, 'ladder', 0x8a5a2c, 0x5a3a1c); },
  'tile-counter'(m, L, D, h, p, glow) {
    const c = p.colour ?? 0x7b2422; m.box(L, h, D, 0, h / 2, 0, c); m.surface([L / 2 - 0.01, 0.08, -D / 2 - 0.003], [-1, 0, 0], [0, 1, 0], L - 0.02, h - 0.16, 'tiles', 0.6, 0xc48a5c, [0, 0, -1]);
    m.box(L + 0.06, 0.05, D + 0.08, 0, h, 0, 0x3a241a); register(m, glow, L * 0.15, h + 0.02); m.beam([-L * 0.34, h, 0], [-L * 0.34, h + 0.11, 0], 0.07, 0.09, 0xe9e3d3, 9); m.ball(-L * 0.34, h + 0.12, 0, 0.07, 0.04, 0.07, 0xc8352c, 7, 3); row(m, 0.4, h + 0.02, -0.18, 0.14, 'candy', 0, 'f', -L * 0.12);
  },
  'cafe-counter'(m, L, D, h, p, glow) {
    counter(m, L, D, h, p.colour ?? 0x55706b, 0x8a5f3a); register(m, glow, L * 0.3, h); const w = L * 0.42; m.box(w, 0.03, 0.46, -L * 0.22, h + 0.015, 0, STEEL);
    for (const y of [0.03, 0.2]) row(m, w - 0.06, h + y, -0.12, 0.16, 'donuts', y > 0.1 ? 1 : 0, 'f', -L * 0.22); m.box(w, 0.012, 0.36, -L * 0.22, h + 0.2, 0, CHROME); m.box(w, 0.02, 0.4, -L * 0.22, h + 0.4, 0, CHROME); for (const s of [-1, 1]) m.box(0.015, 0.4, 0.4, -L * 0.22 + s * w / 2, h + 0.2, 0, CHROME);
  },
  'donut-case'(m, L, D, h, p, glow) {
    // Three tiers of trays behind glass with a lit top, as on the Donut Palace counter.
    m.box(L, 0.34, D, 0, 0.17, 0, 0x8d9294); m.box(L, 0.06, D + 0.03, 0, 0.37, 0, STEEL);
    m.quad([L / 2, 0.4, D / 2 - 0.02], [-L / 2, 0.4, D / 2 - 0.02], [-L / 2, h, D / 2 - 0.02], [L / 2, h, D / 2 - 0.02], 0xd9dcd9, [0, 0, -1]);
    const n = Math.round(L / 0.62), w = (L - 0.08) / n;
    for (let k = 0; k < 3; k++) {
      const y = 0.42 + k * 0.28, dz = -D / 2 + 0.09 + k * 0.08; m.box(L - 0.06, 0.014, D - 0.16 - k * 0.12, 0, y, 0.02 + k * 0.05, CHROME);
      for (let i = 0; i < n; i++) {
        const x = -L / 2 + 0.04 + w * (i + 0.5); m.box(w - 0.05, 0.03, 0.36, x, y + 0.02, dz + 0.2, 0xc7c94e);
        for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) { const t = (i * 5 + k * 3 + r) % 6, X = x - w / 2 + 0.09 + q * (w - 0.17) / 3, Z = dz + 0.08 + r * 0.115; m.beam([X, y + 0.035, Z], [X, y + 0.075, Z], 0.052, 0.044, [0xb97b3c, 0xc98a45, 0x9c6430][t % 3], 7); m.beam([X, y + 0.072, Z], [X, y + 0.082, Z], 0.045, 0.036, [0xe3b878, 0x4a2818, 0xe9a9b6, 0xf2e6d2, 0xd99a55, 0x5b3320][t], 7, true); }
      }
      glow.box(L - 0.1, 0.012, 0.03, 0, y + 0.262, -D / 2 + 0.05 + k * 0.05, 0xfff6e2);
    }
    m.box(L, 0.05, D * 0.66, 0, h - 0.025, D * 0.16, 0xe6e7e4); for (const x of [-1, 0, 1]) m.box(0.03, h - 0.4, 0.03, x * (L / 2 - 0.015), (h + 0.4) / 2, -D / 2 + 0.03, CHROME);
    m.beam([L / 2 - 0.02, h - 0.03, -D / 2 + 0.05], [-L / 2 + 0.02, h - 0.03, -D / 2 + 0.05], 0.015, 0.015, CHROME, 5); register(m, glow, L / 2 - 0.4, h); m.box(0.26, 0.1, 0.18, -L / 2 + 0.4, h + 0.05, 0.1, WHITE); m.face(-0.4, h + 0.1, 0.02, 0.36, 0.17, m.print.sign('KOLACHES 2 / $5', { bg: '#fdf3d7', fg: '#a6322a', aspect: 2 }));
  },
  'pub-bar'(m, L, D, h, p) {
    const c = p.colour ?? 0x4a3626; m.box(L, h - 0.06, D - 0.12, 0, (h - 0.06) / 2, 0.04, c); const n = Math.round(L / 0.12); for (let i = 0; i < n; i++) m.box(0.05, h - 0.22, 0.02, -L / 2 + (i + 0.5) * L / n, h / 2, -D / 2 + 0.09, dim(c, i % 2 ? 1.25 : 0.7));
    m.box(L + 0.06, 0.07, D + 0.06, 0, h - 0.03, 0, 0x6a4526); m.beam([-L / 2, 0.2, -D / 2], [L / 2, 0.2, -D / 2], 0.022, 0.022, 0xb08a48, 6); for (let x = -L / 2 + 0.5; x < L / 2 - 0.4; x += 1.4) { condiments(m, h, x, -0.05); m.beam([x + 0.45, h, -0.1], [x + 0.45, h + 0.14, -0.1], 0.03, 0.036, 0xd9a23c, 7); }
    for (let k = 0; k < 4; k++) { m.beam([-0.24 + k * 0.16, h, 0.2], [-0.24 + k * 0.16, h + 0.36, 0.2], 0.02, 0.02, CHROME, 6); m.box(0.035, 0.16, 0.03, -0.24 + k * 0.16, h + 0.42, 0.16, [0xc8352c, 0x2f8a57, 0xf2b632, 0x1f6fb2][k]); }
  },
  'back-bar'(m, L, D, h, p, glow) {
    m.box(L, 0.95, D, 0, 0.475, 0, 0x3a2a1e); m.box(L, 0.04, D + 0.03, 0, 0.96, 0, 0x5a3d27); m.quad([L / 2, 1, D / 2 - 0.03], [-L / 2, 1, D / 2 - 0.03], [-L / 2, h, D / 2 - 0.03], [L / 2, h, D / 2 - 0.03], 0x55646b, [0, 0, -1]);
    const fw = Math.min(1.7, L * 0.3); LOOKS.cooler(m, fw, D - 0.04, 0.9, { goods: 'bottles', plain: true, n: 1 }, glow); for (const y of [1.0, 1.4, 1.78]) { if (y > 1) m.box(L - 0.2, 0.03, 0.2, 0, y - 0.015, 0.08, 0x6a4526); row(m, L - 0.3, y, 0, 0.27, 'bottles', Math.round(y * 5)); }
    if (p.quiet) return;
    glow.face(L * 0.3, h - 0.02, -0.02, 0.96, 0.52, m.print.screen(0)); glow.face(-L * 0.3, h - 0.02, -0.02, 0.96, 0.52, m.print.screen(1)); for (const s of [-1, 1]) m.box(1.02, 0.58, 0.04, s * L * 0.3, h - 0.02, 0.01, DARK);
  },
  'elk-bar'(m, L, D, h, p, glow) {
    // PC's Elkhorn: bottles below, and above them a boarded hood with an elk in a fan of coloured glass, a deer's head either side.
    h = p.tall ?? h; LOOKS['back-bar'](m, L, D, 1.95, { quiet: true }, glow); const W = Math.min(2.5, L * 0.5), Z = -D / 2 - 0.02, y0 = 2.02, c = [0, y0 + 0.14], R = Math.min(W * 0.4, h - y0 - 0.2); m.box(W, h - y0 + 0.06, D * 0.7, 0, (h + y0) / 2, 0.03, 0xcfc6ae); m.box(W + 0.1, 0.07, D * 0.8, 0, y0, 0.03, 0xe6dfcc); m.box(W + 0.1, 0.06, D * 0.8, 0, h, 0.03, 0xe6dfcc);
    const zf = 0.03 - D * 0.35 - 0.006, tones = [0x2f7a4a, 0xc8352c, 0xe08a2c, 0x2f6a88, 0xe0b63c]; for (let i = 0; i < 10; i++) for (const [a, b, t] of [[0.72, 1, tones[(i * 2 + 1) % 5]], [0, 0.7, i % 3 ? 0xf0a040 : 0xe8782c]]) { const p0 = Math.PI * i / 10 + 0.012, p1 = Math.PI * (i + 1) / 10 - 0.012, q = (r, u) => [c[0] + Math.cos(u) * r * R * 1.25, c[1] + Math.sin(u) * r * R, zf]; glow.quad(q(a, p0), q(a, p1), q(b, p1), q(b, p0), t, [0, 0, -1]); }
    const e = (x, y, w, t, tilt = 0) => m.within(0, 0, 0, () => m.beam([x - w / 2 * Math.cos(tilt), y - w / 2 * Math.sin(tilt), zf - 0.012], [x + w / 2 * Math.cos(tilt), y + w / 2 * Math.sin(tilt), zf - 0.012], t, t, 0x1d1512, 5)); const y = c[1] + 0.13; e(0, y, 0.24, 0.045); for (const x of [-0.1, -0.06, 0.07, 0.11]) e(x, y - 0.08, 0.13, 0.01, Math.PI / 2); e(0.15, y + 0.07, 0.13, 0.024, 1.1); e(0.2, y + 0.13, 0.07, 0.018, -0.2); for (const s of [0, 1]) { e(0.15 - s * 0.03, y + 0.2, 0.16, 0.006, 1.9 + s * 0.3); e(0.12 - s * 0.03, y + 0.21, 0.07, 0.005, 1.1); }
    for (const s of [-1, 1]) m.within(s * (W / 2 + 0.55), -0.02, 0, () => { m.beam([0, 2.35, D / 2 - 0.02], [0, 2.4, -0.02], 0.13, 0.09, 0x9a6b42, 8); m.ball(0, 2.46, -0.12, 0.075, 0.08, 0.13, 0xa87848, 8, 6); m.ball(0, 2.42, -0.24, 0.04, 0.04, 0.07, 0x4a3424, 7, 5); for (const k of [-1, 1]) { m.beam([k * 0.04, 2.52, -0.08], [k * 0.2, 2.72, -0.04], 0.014, 0.012, 0xd9c49a, 5); m.beam([k * 0.2, 2.72, -0.04], [k * 0.17, 2.86, -0.16], 0.012, 0.006, 0xd9c49a, 5); m.beam([k * 0.13, 2.63, -0.06], [k * 0.13, 2.78, -0.15], 0.01, 0.005, 0xd9c49a, 5); } });
  },
  // A diner's own (general style): ribbed steel counter, round stools, the pass, pies behind glass, a jukebox, gumballs.
  'diner-counter'(m, L, D, h, p) {
    const c = p.colour ?? 0xa3352e, z = -D / 2 + 0.17, n = Math.max(3, Math.round(L / 0.62)), w = L / n; m.box(L, h - 0.05, D - 0.17, 0, (h - 0.05) / 2, 0.085, c); m.box(L, 0.14, 0.02, 0, 0.07, z - 0.005, IRON);
    for (let i = 0; i < n; i++) { const x = -L / 2 + w * (i + 0.5); m.box(w - 0.04, h - 0.42, 0.014, x, h / 2 + 0.02, z - 0.006, i % 2 ? CHROME : dim(c, 1.15)); if (i % 2) for (const k of [-1, 0, 1]) m.box(0.02, h - 0.46, 0.012, x + k * w * 0.26, h / 2 + 0.02, z - 0.018, 0x9aa1a6); }
    m.box(L + 0.04, 0.045, D + 0.03, 0, h - 0.022, 0, 0xe7e1d2); m.box(L + 0.05, 0.05, 0.014, 0, h - 0.025, -D / 2 - 0.018, CHROME); m.beam([-L / 2 + 0.05, 0.2, z - 0.12], [L / 2 - 0.05, 0.2, z - 0.12], 0.02, 0.02, CHROME, 6);
    for (let i = 0, x = -L / 2 + 0.6; x < L / 2 - 0.5; x += 1.44, i++) {
      condiments(m, h, x, 0.02); m.box(0.2, 0.012, 0.29, x + 0.5, h + 0.006, -0.12, i % 2 ? 0xf3efe2 : 0xc8453a); m.beam([x + 0.74, h, -0.06], [x + 0.74, h + 0.09, -0.06], 0.035, 0.042, WHITE, 7);
      if (i % 3 === 1) { m.beam([x + 0.36, h, 0.17], [x + 0.36, h + 0.13, 0.17], 0.03, 0.03, CHROME, 6); m.beam([x + 0.36, h + 0.13, 0.17], [x + 0.36, h + 0.145, 0.17], 0.16, 0.16, CHROME, 10, true); m.beam([x + 0.36, h + 0.145, 0.17], [x + 0.36, h + 0.24, 0.17], 0.13, 0.125, i % 2 ? 0x4a2a1a : 0xf0dfc0, 10, true); }
    }
  },
  'diner-stool'(m, L, D, h, p) { m.beam([0, 0, 0], [0, 0.03, 0], 0.2, 0.19, CHROME, 10, true); m.beam([0, 0.03, 0], [0, h - 0.1, 0], 0.035, 0.035, CHROME, 7); m.beam([0, 0.27, 0], [0, 0.285, 0], 0.15, 0.15, CHROME, 9, true); m.beam([0, h - 0.11, 0], [0, h - 0.055, 0], 0.175, 0.185, CHROME, 11); m.beam([0, h - 0.055, 0], [0, h, 0], 0.19, 0.17, p.colour ?? 0xa3352e, 11, true); },
  'pass-window'(m, L, D, h, p, glow) {
    const z = -D / 2, y0 = 1.14, y1 = 1.86, w = L - 0.36; m.box(L, 0.92, D, 0, 0.46, 0, 0xb4babe); m.box(L + 0.03, 0.04, D + 0.05, 0, 0.94, -0.01, STEEL); for (let i = 0; i < 4; i++) { m.box(L / 4 - 0.03, 0.74, 0.012, -L / 2 + (i + 0.5) * L / 4, 0.48, z - 0.004, 0xc9ced1); m.box(0.2, 0.02, 0.025, -L / 2 + (i + 0.5) * L / 4, 0.78, z - 0.018, 0x7d8488); }
    // The opening: a lit kitchen behind it, its hood, a shelf of pans, plates waiting under the lamps and the tickets above.
    m.box(L, y0 - 0.96, D * 0.6, 0, (y0 + 0.96) / 2, D * 0.2, STEEL); m.box(L, h - y1, D * 0.6, 0, (h + y1) / 2, D * 0.2, p.colour ?? 0xa3352e); for (const s of [-1, 1]) m.box((L - w) / 2, y1 - y0, D * 0.6, s * (L + w) / 4, (y0 + y1) / 2, D * 0.2, STEEL);
    glow.quad([w / 2, y0, D / 2 - 0.012], [-w / 2, y0, D / 2 - 0.012], [-w / 2, y1, D / 2 - 0.012], [w / 2, y1, D / 2 - 0.012], 0xe8dcc0, [0, 0, -1]); m.box(w * 0.42, 0.2, 0.02, w * 0.2, y1 - 0.11, D / 2 - 0.03, 0x8f979b); m.box(w * 0.4, 0.02, 0.05, -w * 0.24, 1.55, D / 2 - 0.04, 0x8f979b);
    for (let i = 0; i < 4; i++) m.beam([-w * 0.4 + i * 0.27, 1.56, D / 2 - 0.05], [-w * 0.4 + i * 0.27, 1.56 + 0.07 + (i % 2) * 0.05, D / 2 - 0.05], 0.08, 0.085, i % 2 ? 0x6b7276 : 0x3a3d40, 8);
    m.box(w + 0.08, 0.03, D * 0.9, 0, y0, -0.02, CHROME);
    for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.62 - 0.1; m.beam([x, y0 + 0.015, -0.03], [x, y0 + 0.03, -0.03], 0.13, 0.14, WHITE, 10, true); m.ball(x - 0.04, y0 + 0.045, -0.03, 0.065, 0.03, 0.05, [0x9c5a2c, 0xd9a441, 0x7a3d22][i], 7, 3); m.ball(x + 0.06, y0 + 0.04, -0.05, 0.04, 0.02, 0.05, [0x5f8f3c, 0xf1e3b0, 0xe0b45a][i], 6, 3); m.beam([x, y1 - 0.17, -0.03], [x, y1 - 0.06, -0.03], 0.085, 0.04, 0xc8453a, 8); glow.box(0.09, 0.012, 0.09, x, y1 - 0.172, -0.03, 0xffc27a); m.beam([x, y1 - 0.06, -0.03], [x, y1, -0.03], 0.008, 0.008, IRON, 4); }
    m.box(w * 0.5, 0.03, 0.03, w * 0.22, y1 + 0.03, z + D * 0.4 - 0.02, CHROME); for (let i = 0; i < 5; i++) m.box(0.075, 0.13, 0.006, w * 0.02 + i * 0.13, y1 - 0.045, z + D * 0.4 - 0.036, i % 2 ? WHITE : 0xd9ead0, 0, 0, (i - 2) * 0.03);
  },
  'pie-case'(m, L, D, h, p, glow) {
    m.box(L, 0.5, D, 0, 0.25, 0, STEEL); m.box(L, 0.12, D, 0, h - 0.06, 0, STEEL); for (const s of [-1, 1]) m.box(0.03, h - 0.6, D, s * (L / 2 - 0.015), h / 2 + 0.19, 0, 0xc4cacd); m.quad([L / 2, 0.5, D / 2 - 0.02], [-L / 2, 0.5, D / 2 - 0.02], [-L / 2, h - 0.1, D / 2 - 0.02], [L / 2, h - 0.1, D / 2 - 0.02], 0xe9ece9, [0, 0, -1]);
    glow.box(L - 0.1, 0.014, 0.04, 0, h - 0.128, -D / 2 + 0.06, 0xfff6e2); m.face(0, h - 0.06, -D / 2 - 0.004, L - 0.06, 0.1, m.print.sign('HOMEMADE PIE', { bg: '#f6efdc', fg: '#8e2b26', aspect: 6.8, serif: true }));
    for (let k = 0; k < 4; k++) { const y = 0.52 + k * 0.3; m.box(L - 0.06, 0.012, D - 0.1, 0, y, 0, CHROME); for (const s of [-1, 1]) { const x = s * L * 0.23, t = (k * 2 + (s > 0 ? 1 : 0)) % 5; m.beam([x, y + 0.01, -0.12], [x, y + 0.055, -0.12], 0.11, 0.15, 0xc9ced1, 11); m.beam([x, y + 0.05, -0.12], [x, y + 0.075, -0.12], 0.145, 0.12, [0xc98a45, 0xf4ecd6, 0xb9722f, 0xa5342c, 0xe6b84a][t], 11, true); } }
  },
  jukebox(m, L, D, h, p, glow) {
    const z = -D / 2, r = L / 2, y = h - r, arch = (g, a, b, hex, dz, n = 9) => { for (let i = 0; i < n; i++) { const u = Math.PI * i / n, v = Math.PI * (i + 1) / n, q = (k, t) => [Math.cos(t) * k, y + Math.sin(t) * k, z + dz]; g.quad(q(a, u), q(a, v), q(b, v), q(b, u), hex, [0, 0, -1]); } };
    m.box(L, y, D - 0.04, 0, y / 2, 0.02, 0x6a2f1c); for (let i = 0; i < 9; i++) { const u = Math.PI * (i + 0.5) / 9; m.turned(Math.PI * r / 9 + 0.02, 0.05, D - 0.04, Math.cos(u) * (r - 0.025), y + Math.sin(u) * (r - 0.025), 0.02, 0x6a2f1c, 0, 0, u - Math.PI / 2); }
    arch(glow, r - 0.1, r - 0.02, 0xffa63c, 0.012); arch(glow, r - 0.16, r - 0.11, 0xe8463c, 0.01); arch(m, 0, r - 0.05, 0x20262b, 0.02);
    for (const s of [-1, 1]) { glow.box(0.08, y - 0.2, 0.02, s * (r - 0.06), y / 2 + 0.1, z + 0.02, 0xffa63c); glow.box(0.04, y - 0.2, 0.02, s * (r - 0.13), y / 2 + 0.1, z + 0.02, 0x4fae7c); }
    m.face(0, y + 0.02, z + 0.004, L * 0.52, 0.2, m.print.sign('PLAY 2 / 50¢', { bg: '#f7edd0', fg: '#8e2b26', aspect: 2.2 })); m.box(L * 0.56, 0.05, 0.1, 0, y - 0.12, z - 0.02, CHROME);
    m.box(L * 0.56, y - 0.34, 0.02, 0, y / 2 - 0.05, z + 0.012, 0x8a5a24); for (let i = -2; i <= 2; i++) m.box(0.02, y - 0.36, 0.02, i * L * 0.1, y / 2 - 0.05, z, CHROME); m.box(L, 0.08, D, 0, 0.04, 0, IRON);
  },
  gumballs(m, L, D, h) { for (const s of [-1, 1]) { const x = s * L * 0.25; m.beam([x, 0, 0], [x, 0.03, 0], 0.12, 0.12, IRON, 8, true); m.beam([x, 0.03, 0], [x, h - 0.5, 0], 0.025, 0.025, IRON, 6); m.box(0.2, 0.2, 0.2, x, h - 0.42, 0, 0xb3261e); m.box(0.07, 0.07, 0.02, x, h - 0.44, -0.11, CHROME); for (let k = 0; k < 16; k++) { const a = k * 2.4, y = h - 0.3 + (k % 5) * 0.045; m.ball(x + Math.cos(a) * 0.075, y, Math.sin(a) * 0.075, 0.04, 0.035, 0.04, [0xc8352c, 0xf2c12e, 0x2f8a57, 0x1f6fb2, 0xf08a2c, 0xf4f0e6][k % 6], 5, 3); } m.beam([x, h - 0.08, 0], [x, h, 0], 0.11, 0.06, 0xb3261e, 8, true); } },
  'coffee-bar'(m, L, D, h, p, glow) {
    m.box(L, 0.9, D, 0, 0.45, 0, 0x5b4636); m.box(L, 0.04, D + 0.03, 0, 0.92, 0, 0x2f3133); for (let k = 0; k < 2; k++) { const x = -L * 0.28 + k * 0.42; m.box(0.24, 0.44, 0.34, x, 1.16, 0.02, 0x23272a); m.beam([x, 0.95, -0.12], [x, 1.1, -0.12], 0.07, 0.06, 0x3a1d10, 8); }
    m.box(0.4, 0.5, 0.36, L * 0.26, 1.19, 0.02, STEEL); for (let k = 0; k < 4; k++) m.beam([L * 0.02 + k * 0.09, 0.94, -0.1], [L * 0.02 + k * 0.09, 1.2, -0.1], 0.04, 0.045, k % 2 ? WHITE : 0xb5653d, 7);
    m.box(L, 0.03, 0.24, 0, 1.56, 0.1, 0x6a4a30); row(m, L - 0.1, 1.575, -0.01, 0.24, 'gifts', 1); m.face(0, h, 0.12, Math.min(1.1, L * 0.6), 0.26, m.print.sign('COFFEE', { bg: '#3a2a20', fg: '#f2e6cf', aspect: 4, serif: true }));
  },
  vending(m, L, D, h, p, glow) {
    const c = p.colour ?? 0xa31f22; m.box(L, h, D, 0, h / 2, 0, c); const w = L * 0.62; glow.quad([L / 2 - 0.07, 0.42, -D / 2 - 0.004], [L / 2 - 0.07 - w, 0.42, -D / 2 - 0.004], [L / 2 - 0.07 - w, h - 0.12, -D / 2 - 0.004], [L / 2 - 0.07, h - 0.12, -D / 2 - 0.004], 0xe9eef0, [0, 0, -1]);
    for (let k = 0; k < 5; k++) row(m, w - 0.04, 0.45 + k * 0.255, -D / 2 - 0.01, 0.21, c === 0xa31f22 ? 'drinks' : 'snacks', k, 'f', L / 2 - 0.07 - w / 2); m.box(0.2, 0.36, 0.02, -L / 2 + 0.14, 1.2, -D / 2 - 0.008, 0x2a2d30); glow.box(0.12, 0.05, 0.01, -L / 2 + 0.14, 1.31, -D / 2 - 0.022, 0x7fe0a0); m.box(w, 0.16, 0.02, L / 2 - 0.07 - w / 2, 0.27, -D / 2 - 0.006, 0x17191b);
  },

  'motel-desk'(m, L, D, h, p, glow) {
    // Two heights, as at the Days Inn: guests sign on the low part, the screens hide behind the high one.
    const low = 1.04, tall = L * 0.46, x = L / 2 - tall / 2, c = p.colour ?? 0x5d6771, top = p.top ?? DARK, Z = -D / 2, clad = (cx, w, y0, y1) => m.surface([cx + w / 2, y0, Z - 0.004], [-1, 0, 0], [0, 1, 0], w, y1 - y0, p.front ?? 'plain', 0.3, c, [0, 0, -1]);
    m.box(L, low - 0.05, D, 0, (low - 0.05) / 2, 0, dim(c, 0.8)); clad(0, L, 0.09, low - 0.05); m.box(L, 0.09, D + 0.01, 0, 0.045, 0, dim(c, 0.4)); m.box(L + 0.04, 0.05, D + 0.05, 0, low - 0.025, 0, top);
    m.box(tall, h - low, 0.3, x, (h + low) / 2, Z + 0.15, dim(c, 0.8)); clad(x, tall, low, h - 0.04); m.box(tall + 0.04, 0.045, 0.34, x, h - 0.02, Z + 0.15, top); m.box(0.5, 0.26, 0.3, -L / 2 + 0.25, low + 0.13, Z + 0.15, dim(c, 0.9)); plantAt(m, -L / 2 + 0.25, Z + 0.15, 0.5, 0x4a2c22, 0, low + 0.26);
    if ((p.front ?? 'plain') === 'plain') for (const y of [0.4, 0.74]) m.box(L, 0.025, 0.01, 0, y, Z - 0.008, STEEL);
    monitor(m, glow, x, low, 0.2, Math.PI); m.box(0.3, 0.02, 0.22, -L * 0.12, low + 0.01, -0.12, WHITE); m.ball(-L * 0.12 + 0.3, low + 0.03, -0.14, 0.045, 0.035, 0.045, 0xd9b65a, 6, 4); chair(m, x, D / 2 + 0.36, 0, 'office', 0x2f3337);
  },
  'key-rack'(m, L, D, h) {
    m.box(L, 1.0, 0.05, 0, h - 0.5, D / 2 - 0.03, 0x6e4220); m.box(L + 0.08, 0.06, 0.09, 0, h, D / 2 - 0.05, 0x8a5a2c); m.box(L, 0.86, D, 0, 0.43, 0, 0x5a3a26); m.box(L + 0.04, 0.04, D + 0.03, 0, 0.88, 0, 0x2f3236);
    const n = Math.floor((L - 0.1) / 0.15); for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.15, y = h - 0.14 - k * 0.23; m.box(0.02, 0.02, 0.05, x, y, D / 2 - 0.07, 0xd9b65a); if ((i * 3 + k * 5) % 7 < 5) { m.box(0.018, 0.07, 0.008, x, y - 0.05, D / 2 - 0.085, 0xc9a24c); m.box(0.04, 0.075, 0.012, x, y - 0.12, D / 2 - 0.087, [0xb23a2e, 0x2f5b86, 0x2f7a5b][k % 3]); } }
  },
  'breakfast-bar'(m, L, D, h, p, glow) {
    // Dark cupboards under a pale top: juice, coffee, cereal, waffles, toast, pastries and fruit.
    m.box(L, 0.86, D - 0.04, 0, 0.43, 0.02, 0x2b2422); m.box(L + 0.03, 0.045, D + 0.02, 0, 0.9, 0, 0xe6e3da); const n = Math.max(3, Math.round(L / 0.55)); for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * L / n; m.box(L / n - 0.03, 0.8, 0.015, x, 0.44, -D / 2 + 0.03, 0x362d2a); m.box(0.16, 0.02, 0.02, x, 0.76, -D / 2 + 0.012, STEEL); }
    const at = (u) => -L / 2 + L * u, y = 0.925; m.box(0.42, 0.56, 0.4, at(0.1), y + 0.28, 0.06, DARK); glow.box(0.38, 0.2, 0.01, at(0.1), y + 0.42, -0.146, 0xf2a53a); for (let k = 0; k < 4; k++) m.box(0.03, 0.05, 0.04, at(0.1) - 0.13 + k * 0.087, y + 0.25, -0.16, [0xe0762a, 0xc8352c, 0xf2c230, 0x7fae3f][k]);
    for (const k of [0, 1]) { m.beam([at(0.27) + k * 0.2, y, 0.06], [at(0.27) + k * 0.2, y + 0.36, 0.06], 0.075, 0.085, STEEL, 9, true); m.box(0.03, 0.06, 0.08, at(0.27) + k * 0.2, y + 0.07, -0.05, DARK); }
    for (const k of [0, 1]) { m.box(0.17, 0.12, 0.2, at(0.45) + k * 0.19, y + 0.06, 0.06, DARK); m.beam([at(0.45) + k * 0.19, y + 0.14, 0.06], [at(0.45) + k * 0.19, y + 0.46, 0.06], 0.075, 0.08, k ? 0xd9a23c : 0x9c5a2c, 9, true); }
    m.beam([at(0.62), y, 0.02], [at(0.62), y + 0.12, 0.02], 0.13, 0.15, DARK, 10, true); m.beam([at(0.62), y + 0.12, 0.02], [at(0.62), y + 0.17, 0.02], 0.14, 0.12, STEEL, 10, true); m.box(0.32, 0.2, 0.2, at(0.73), y + 0.1, 0.06, STEEL); for (const k of [-1, 1]) m.box(0.1, 0.05, 0.03, at(0.73) + k * 0.07, y + 0.21, 0.06, 0xb5763a);
    for (let k = 0; k < 3; k++) { m.box(0.42, 0.015, 0.26, at(0.86), y + 0.03 + k * 0.15, 0.05, STEEL); for (let i = 0; i < 4; i++) m.ball(at(0.86) - 0.14 + i * 0.093, y + 0.065 + k * 0.15, 0.03, 0.045, 0.03, 0.06, [0xc98a4a, 0xa8622c, 0xe2b878][(i + k) % 3], 6, 4); }
    m.beam([at(0.965), y, -0.04], [at(0.965), y + 0.1, -0.04], 0.05, 0.12, IRON, 8); for (let i = 0; i < 5; i++) m.ball(at(0.965) + Math.cos(i * 1.26) * 0.06, y + 0.13, -0.04 + Math.sin(i * 1.26) * 0.06, 0.042, 0.042, 0.042, [0xc8352c, 0xf2b632, 0x7fae3f][i % 3], 6, 4);
  },
  teller(m, L, D, h, p, glow) {
    const c = p.colour ?? 0x6b4327, n = Math.max(2, Math.round(L / 1.5)), w = L / n; counter(m, L, D, h, c, 0x2b2f33);
    for (let i = 0; i <= n; i++) m.box(0.06, 0.7, 0.32, -L / 2 + i * w * (1 - 0.06 / L) + 0.03, h + 0.35, -0.08, c);
    for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * w; m.box(w - 0.06, 0.04, 0.32, x, h + 0.7, -0.08, dim(c, 1.15)); m.box(w * 0.3, 0.52, 0.012, x - w * 0.31, h + 0.4, -0.1, 0xb9cdd4); m.box(w * 0.3, 0.52, 0.012, x + w * 0.31, h + 0.4, -0.1, 0xb9cdd4); monitor(m, glow, x + w * 0.2, h - 0.18, 0.22, Math.PI); m.face(x, h + 0.8, -0.2, 0.42, 0.13, m.print.sign(i ? 'NEXT WINDOW' : 'TELLER', { bg: '#1f3f68', aspect: 3.2 })); m.box(0.2, 0.012, 0.14, x, h + 0.006, -D / 2 + 0.14, WHITE); }
  },
  rope(m, L, D, h) { const n = Math.max(2, Math.round(L / 1.4) + 1), w = (L - 0.24) / (n - 1); for (let i = 0; i < n; i++) { const x = -L / 2 + 0.12 + i * w; m.beam([x, 0, 0], [x, 0.03, 0], 0.14, 0.13, 0xb08a48, 10, true); m.beam([x, 0.03, 0], [x, h - 0.05, 0], 0.022, 0.022, 0xd9b65a, 7); m.ball(x, h - 0.02, 0, 0.04, 0.04, 0.04, 0xd9b65a, 7, 5); if (i) for (let k = 0; k < 6; k++) { const a = k / 6, b = (k + 1) / 6, y = (t) => h - 0.12 - 0.22 * (1 - (2 * t - 1) ** 2); m.beam([x - w + w * a, y(a), 0], [x - w + w * b, y(b), 0], 0.022, 0.022, 0x8c1f27, 5); } } },
  'writing-stand'(m, L, D, h) { m.box(L, 0.05, D, 0, h - 0.03, 0, 0x5a3a26); m.box(L * 0.8, h - 0.05, 0.06, 0, (h - 0.05) / 2, D * 0.3, 0x6b4327); m.box(L * 0.7, 0.06, D * 0.7, 0, 0.03, 0, 0x4a2c1a); for (let i = 0; i < 4; i++) m.box(0.2, 0.05, 0.12, -L * 0.36 + i * L * 0.24, h + 0.02, D * 0.2, [WHITE, 0xd9e6d0, 0xe9d9c0, WHITE][i]); m.beam([0, h, 0], [0.05, h + 0.12, -0.03], 0.006, 0.006, 0x23314c, 4); },
  'card-case'(m, L, D, h, p, glow) { m.box(L, 0.45, D, 0, 0.225, 0, 0x2a2c2e); m.box(L, 0.03, D, 0, h - 0.015, 0, STEEL); for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(0.025, h - 0.45, 0.025, x * (L / 2 - 0.015), (h + 0.45) / 2, z * (D / 2 - 0.015), STEEL); glow.box(L - 0.1, 0.02, 0.03, 0, h - 0.045, -D / 2 + 0.05, 0xf4f1e2); for (let k = 0; k < 3; k++) { const y = 0.47 + k * 0.17, z = -D / 2 + 0.1 + k * 0.13; m.box(L - 0.06, 0.012, 0.13, 0, y, z, 0x6d7276); row(m, L - 0.12, y + 0.01, z - 0.02, 0.13, k % 2 ? 'books' : 'candy', k + (p.n ?? 0)); } },
  'fire-engine'(m, L, D, h, p, glow) {
    // An engine nose out: cab, pump panel, shuttered lockers, hose bed and a ladder. No maker's marks.
    const H = p.tall ?? 3.1, R = 0xb01f1a, W = Math.min(2.5, L - 0.1), F = -D / 2, cab = Math.min(2.7, D * 0.33), back = D - cab - 0.7; m.box(W - 0.3, 0.3, D - 0.4, 0, 0.62, 0, IRON);
    m.box(W, 0.95, cab, 0, 1.12, F + cab / 2, R); m.box(W, 0.1, cab + 0.01, 0, 1.42, F + cab / 2, WHITE); m.box(W - 0.06, 0.95, cab - 0.1, 0, 2.07, F + cab / 2 + 0.05, 0x1d2529); for (const s of [-1, 1]) for (const z of [0.06, cab * 0.5, cab - 0.05]) m.box(0.08, 0.96, 0.12, s * (W / 2 - 0.04), 2.07, F + z, R); m.box(W, 0.14, cab, 0, 2.6, F + cab / 2, WHITE);
    m.box(W + 0.08, 0.3, 0.32, 0, 0.62, F + 0.05, CHROME); m.box(1.0, 0.42, 0.03, 0, 1.1, F - 0.012, CHROME); for (let k = 0; k < 4; k++) m.box(0.94, 0.03, 0.02, 0, 0.96 + k * 0.1, F - 0.03, IRON); for (const s of [-1, 1]) { glow.box(0.26, 0.2, 0.02, s * (W / 2 - 0.25), 1.08, F - 0.02, 0xf3efdc); m.beam([s * (W / 2 + 0.02), 1.9, F + 0.1], [s * (W / 2 + 0.18), 1.9, F], 0.015, 0.015, IRON, 4); m.box(0.04, 0.34, 0.16, s * (W / 2 + 0.16), 1.9, F, IRON); }
    for (let k = 0; k < 6; k++) glow.box(0.28, 0.13, 0.26, -0.78 + k * 0.31, 2.74, F + 0.5, k % 2 ? 0xdfe6ea : 0xd8241d);
    m.box(W, 1.9, 0.62, 0, 1.55, F + cab + 0.35, STEEL); for (const s of [-1, 1]) for (let k = 0; k < 6; k++) m.beam([s * W / 2, 1.0 + (k % 3) * 0.34, F + cab + 0.2 + (k > 2 ? 0.28 : 0)], [s * (W / 2 + 0.06), 1.0 + (k % 3) * 0.34, F + cab + 0.2 + (k > 2 ? 0.28 : 0)], 0.075, 0.075, k % 2 ? 0xd9b65a : CHROME, 8, true);
    const z0 = F + cab + 0.7, zc = z0 + back / 2; m.box(W, 1.75, back, 0, 1.5, zc, R); m.box(W + 0.01, 0.1, back, 0, 1.3, zc, WHITE); m.box(W - 0.5, 0.14, back - 0.2, 0, 2.4, zc, 0xd9cdb0); for (const s of [-1, 1]) { const n = 3, w = back / n; for (let i = 0; i < n; i++) m.surface([s * (W / 2 + 0.008), 1.42, z0 + i * w + 0.06], [0, 0, 1], [0, 1, 0], w - 0.12, 0.86, 'slat', 0.6, 0xb9bec2, [s, 0, 0]); }
    for (const y of [2.0, 2.34]) m.beam([W / 2 + 0.09, y, z0 + 0.1], [W / 2 + 0.09, y, D / 2 - 0.1], 0.03, 0.03, CHROME, 5); for (let k = 0; k < 9; k++) m.box(0.03, 0.34, 0.03, W / 2 + 0.09, 2.17, z0 + 0.2 + k * (back - 0.4) / 8, CHROME);
    for (const z of [F + cab * 0.62, D / 2 - back * 0.32]) for (const s of [-1, 1]) { m.beam([s * (W / 2 - 0.34), 0.52, z], [s * (W / 2 + 0.01), 0.52, z], 0.52, 0.52, 0x17181a, 14, true); m.beam([s * (W / 2 + 0.01), 0.52, z], [s * (W / 2 + 0.03), 0.52, z], 0.28, 0.24, CHROME, 10, true); }
  },
  turnout(m, L, D, h) { m.box(L, h, 0.04, 0, h / 2, D / 2 - 0.02, 0x8b2a25); const n = 3, w = L / n; for (let i = 0; i <= n; i++) m.box(0.035, h, D, -L / 2 + 0.018 + i * (L - 0.035) / n, h / 2, 0, 0x8b2a25); m.box(L, 0.03, D, 0, h - 0.3, 0, 0x8b2a25); m.box(L, 0.04, D, 0, 0.3, 0, 0x8b2a25); for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * w; m.box(w * 0.62, 0.8, 0.2, x, 1.2, 0.02, 0xc2a467); for (const y of [0.92, 1.3]) m.box(w * 0.64, 0.055, 0.21, x, y, 0.02, 0xe2e24a); m.box(w * 0.5, 0.42, 0.18, x, 0.58, 0.04, 0xb39457); m.ball(x, h - 0.2, 0, 0.15, 0.1, 0.18, [0xc8352c, 0xf2c230, 0x23272b][i], 9, 6); for (const s of [-1, 1]) m.box(0.1, 0.28, 0.24, x + s * 0.08, 0.15, 0, 0x1d1c1b); } },

  // ----- shop shelving -----
  gondola(m, L, D, h, p) {
    const frame = p.dark ? 0x26292c : 0xeceae3, back = p.dark ? { back: 0x1c1f21 } : {};
    if (D < 0.7) return shelves(m, L, D, h, { goods: p.goods ?? 'pantry', frame, ...back, tags: true, n: p.n });
    for (const r of [0, Math.PI]) m.within(0, 0, r, () => m.within(0, -D / 4, 0, () => shelves(m, L, D / 2, h, { goods: p.goods ?? 'pantry', frame, ...back, tags: true, top: false, n: (p.n ?? 0) + (r ? 3 : 0) })));
    for (const s of [-1, 1]) m.within(s * (L / 2 + 0.01), 0, s * Math.PI / 2, () => { m.box(D, h, 0.02, 0, h / 2, 0.01, p.dark ? 0x2b2e31 : 0xdfe0dc); const n = Math.max(2, Math.floor((h - 0.3) / 0.36)); for (let k = 0; k < n; k++) { m.box(D - 0.06, 0.02, 0.2, 0, 0.14 + k * 0.36, -0.1, frame); row(m, D - 0.1, 0.155 + k * 0.36, -0.14, 0.26, p.goods ?? 'pantry', 5); } });
  },
  hutch(m, L, D, h, p) { const c = [WALNUT, 0x7c5a3a, 0xe9e3d3, 0x7f9a8c][(p.n ?? 0) % 4]; m.box(L, 0.78, D, 0, 0.39, 0, c); m.box(L + 0.03, 0.04, D + 0.02, 0, 0.8, 0, dim(c, 0.8)); for (const s of [-1, 1]) { m.box(L / 2 - 0.08, 0.6, 0.015, s * L / 4, 0.42, -D / 2 - 0.005, dim(c, 1.18)); m.box(0.03, 0.03, 0.03, s * 0.06, 0.5, -D / 2 - 0.02, 0xb08a48); } m.within(0, 0.05, 0, () => shelves(m, L, D - 0.1, h - 0.82, { goods: p.goods ?? ['gifts', 'antiques'], frame: c, back: dim(c, 0.8), levels: 3, y0: 0.01, n: p.n }), 0.82); },
  pigeonholes(m, L, D, h) { m.box(L, h, D, 0, h / 2, 0, 0x6e4220); const n = Math.floor((L - 0.16) / 0.2); for (let k = 0; k < 6; k++) for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 0.2, y = 1.0 + k * 0.17; m.box(0.165, 0.135, 0.01, x, y, -D / 2 - 0.004, 0x2a1a10); if ((i * 5 + k * 3) % 4 === 0) m.box(0.1, 0.012, 0.02, x, y - 0.05, -D / 2 - 0.012, 0xf0e8d4); else if ((i + k) % 3 === 0) m.box(0.02, 0.05, 0.012, x, y - 0.03, -D / 2 - 0.012, 0xb08a48); } m.box(L + 0.08, 0.08, D + 0.05, 0, h, 0, 0x8a5a2c); m.box(L + 0.03, 0.05, D + 0.03, 0, 0.88, 0, 0x8a5a2c); },
  'hall-clock'(m, L, D, h) { m.box(L * 0.8, h - 0.5, D * 0.8, 0, (h - 0.5) / 2, 0, 0x5b3217); m.box(L, 0.5, D, 0, h - 0.27, 0, 0x6e4220); m.box(L + 0.05, 0.05, D + 0.04, 0, h, 0, 0x7c4a1f); m.box(L * 0.42, 0.9, 0.01, 0, 0.95, -D * 0.4 - 0.004, 0xd7cdb4); m.box(0.1, 0.1, 0.012, 0, 0.72, -D * 0.4 - 0.01, 0xc79a3c); m.box(0.32, 0.32, 0.01, 0, h - 0.27, -D / 2 - 0.004, 0xf3ecd8); m.box(0.015, 0.12, 0.012, 0, h - 0.21, -D / 2 - 0.01, 0x17181a); m.box(0.09, 0.015, 0.012, -0.04, h - 0.27, -D / 2 - 0.01, 0x17181a); },
  pillar(m, L, D, h, p) { h = p.tall ?? h; m.box(L, h, D, 0, h / 2, 0, 0xe2d3a8); m.box(L + 0.05, 1.2, D + 0.05, 0, 0.6, 0, 0x7a4a24); m.box(L + 0.1, 0.12, D + 0.1, 0, 0.06, 0, 0x5e3819); m.box(L + 0.1, 0.06, D + 0.1, 0, 1.22, 0, 0x5e3819); m.box(L + 0.16, 0.16, D + 0.16, 0, h - 0.08, 0, 0xcdbb88); m.box(L + 0.08, 0.1, D + 0.08, 0, h - 0.21, 0, 0xd8c794); },
  cabinet(m, L, D, h, p) { const c = [0x4a2c1a, 0x6b4327, 0x8a5a2c][(p.n ?? 0) % 3]; shelves(m, L, D, h, { goods: 'antiques', frame: c, back: dim(c, 0.7), levels: 4, y0: 0.34, n: p.n }); m.box(L + 0.06, 0.07, D + 0.04, 0, h, 0, dim(c, 1.2)); m.box(0.04, h - 0.4, 0.02, 0, h / 2 + 0.15, -D / 2, c); },
  books(m, L, D, h, p) { const o = { goods: 'books', frame: WALNUT, back: 0x3d281a, n: p.n, levels: Math.round(h / 0.33) }; if (!p.free) return shelves(m, L, D, h, o); for (const r of [0, Math.PI]) m.within(0, 0, r, () => m.within(0, -D / 4, 0, () => shelves(m, L, D / 2, h, o))); },
  files(m, L, D, h) { for (const s of [-1, 1]) { m.box(L / 2 - 0.01, h, D, s * L / 4, h / 2, 0, 0x9c9a90); for (let k = 0; k < 4; k++) { m.box(L / 2 - 0.05, h / 4 - 0.03, 0.02, s * L / 4, h * (k + 0.5) / 4, -D / 2 - 0.005, 0xb4b2a8); m.box(0.12, 0.02, 0.03, s * L / 4, h * (k + 0.68) / 4, -D / 2 - 0.02, 0x55585b); } } m.box(L * 0.4, 0.22, D * 0.6, -L * 0.2, h + 0.11, 0, 0xb08a5e); },
  bolts(m, L, D, h, p) { shelves(m, L, D, h, { goods: 'bolts', frame: 0xd9cbb0, back: 0x9a8a70, levels: 5, n: p.n }); },
  boxes(m, L, D, h, p) { shelves(m, L, D, h, { goods: ['cartons', 'auto', 'cartons', 'tools'], frame: 0x8e9498, back: 0x5a5e61, levels: 6, n: p.n }); },
  shelving(m, L, D, h, p) { for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(0.045, h, 0.045, x * (L / 2 - 0.03), h / 2, z * (D / 2 - 0.03), 0x3f4a55); for (let k = 0; k < 4; k++) { const y = 0.16 + k * (h - 0.25) / 3.6; m.box(L, 0.03, D, 0, y, 0, 0x9a9c9c); let x = -L / 2 + 0.08; for (let j = 0; x < L / 2 - 0.25; j++) { const w = 0.28 + ((j * 7 + k * 5 + (p.n ?? 0)) % 4) * 0.07, b = 0.2 + ((j * 5 + k * 3) % 4) * 0.06; if (x + w > L / 2 - 0.05) break; m.box(w - 0.03, b, D * 0.75, x + w / 2, y + 0.015 + b / 2, 0, [0xb08a5e, 0xa67f53, 0x6f8391, 0xbd976a][(j + k) % 4]); x += w; } } },
  slatwall(m, L, D, h, p) {
    const c = p.bare ?? (p.goods === 'phones' ? 0xf4f3f0 : p.goods ? 0xe9e6de : 0xd9b64e); m.box(L, h - 0.12, 0.05, 0, 0.12 + (h - 0.12) / 2, D / 2 - 0.03, c); m.surface([L / 2, 0.12, D / 2 - 0.057], [-1, 0, 0], [0, 1, 0], L, h - 0.12, p.bare ? 'pegs' : 'slat', p.bare ? 0.4 : 0.6, c, [0, 0, -1]);
    const list = p.goods ? [p.goods] : ['handbags', 'jewelry', 'knits', 'handbags'], n = Math.floor((h - 0.3) / 0.36);
    for (let k = 0; k < n; k++) { const y = 0.3 + k * 0.36, g = list[(k + (p.n ?? 0)) % list.length]; if (k % 3 === 0) m.box(L - 0.1, 0.02, 0.24, 0, y - 0.01, D / 2 - 0.18, 0x2b2d2f); row(m, L - 0.14, y, D / 2 - 0.1 - (k % 3 === 0 ? 0.13 : 0), 0.28, g, k + (p.n ?? 0)); }
  },
  guitars(m, L, D, h, p) { m.surface([L / 2, 0.3, D / 2 - 0.02], [-1, 0, 0], [0, 1, 0], L, h - 0.3, 'slat', 0.6, 0x8f9499, [0, 0, -1]); const n = Math.floor(L / 0.45); for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * L / n, c = [0xb5572a, 0x23272b, 0xd9a24a, 0x7a2320, 0x2c5a7a][(i + (p.n ?? 0)) % 5], z = D / 2 - 0.12, y = 1.05 + (i % 2) * 0.12; m.within(x, z, 0, () => { m.ball(0, y - 0.13, 0, 0.18, 0.16, 0.05, c, 9, 4); m.ball(0, y + 0.1, 0, 0.13, 0.13, 0.05, c, 9, 4); m.box(0.05, 0.62, 0.03, 0, y + 0.42, -0.02, 0x4a2c1a); m.box(0.08, 0.16, 0.025, 0, y + 0.78, -0.02, 0x23170f); m.beam([0, y, -0.052], [0, y, -0.056], 0.05, 0.05, 0x120d0a, 8, true); }); } m.box(L - 0.2, 0.42, D - 0.06, 0, 0.21, 0, 0x24272a); },
  trophies(m, L, D, h, p) { shelves(m, L, D, h, { goods: 'trophies', frame: 0x6b4327, back: 0x3e4a44, levels: 4, y0: 0.4, n: p.n }); },
  brochures(m, L, D, h) { m.box(L, h, 0.06, 0, h / 2, D / 2 - 0.1, 0x5a4632, 0.1); for (let k = 0; k < 4; k++) row(m, L - 0.08, 0.3 + k * 0.27, -0.02 + k * 0.02, 0.25, 'jewelry', k); m.box(L, 0.05, D, 0, 0.03, 0, 0x5a4632); },
  'wall-rail'(m, L, D, h, p) { m.box(L, 0.03, 0.03, 0, h - 0.1, D / 2 - 0.26, CHROME); for (const s of [-1, 1]) m.box(0.03, 0.03, 0.26, s * (L / 2 - 0.05), h - 0.1, D / 2 - 0.13, CHROME); garments(m, -L / 2 + 0.06, L / 2 - 0.06, h - 0.1, D / 2 - 0.25, 0.8, WEAR, p.n); m.box(L, 0.03, 0.03, 0, h - 1.12, D / 2 - 0.26, CHROME); garments(m, -L / 2 + 0.06, L / 2 - 0.06, h - 1.12, D / 2 - 0.25, 0.72, WEAR.slice(3), (p.n ?? 0) + 4); },
  rail(m, L, D, h, p) { for (const s of [-1, 1]) { m.beam([s * (L / 2 - 0.05), 0, 0], [s * (L / 2 - 0.05), h, 0], 0.016, 0.016, CHROME, 5); m.box(0.04, 0.03, D, s * (L / 2 - 0.05), 0.015, 0, CHROME); } m.box(L, 0.028, 0.028, 0, h, 0, CHROME); garments(m, -L / 2 + 0.1, L / 2 - 0.1, h, 0, 0.92, (p.n ?? 0) % 2 ? [0x23314c, 0x2e4468, 0x1c2433, 0x6d7a8a, 0xd8cdb0] : WEAR, p.n); m.beam([0, h, 0], [0, h + 0.14, 0], 0.008, 0.008, CHROME, 4); if (p.plain) return; const uv = m.print.sign('40% OFF', { bg: '#c0271f', aspect: 2 }); m.face(0, h + 0.23, -0.005, 0.36, 0.18, uv); m.face(0, h + 0.23, 0.005, 0.36, 0.18, uv, 'b'); },
  fitting(m, L, D, h) { m.box(L, h, 0.05, 0, h / 2, D / 2 - 0.03, WALNUT); m.quad([L / 2 - 0.1, 0.12, D / 2 - 0.062], [0.06, 0.12, D / 2 - 0.062], [0.06, h - 0.12, D / 2 - 0.062], [L / 2 - 0.1, h - 0.12, D / 2 - 0.062], 0xa9bcc4, [0, 0, -1]); m.beam([0, h - 0.08, -0.1], [-L / 2, h - 0.08, -0.1], 0.014, 0.014, CHROME, 5); for (let i = 0; i < 7; i++) m.box(0.075, h - 0.2, 0.05, -L / 2 + 0.05 + i * 0.075, h / 2, -0.1 + (i % 2) * 0.03, i % 2 ? 0x7f3b3f : 0x8f484b); },
  mannequin(m, L, D, h, p) { const k = p.n ?? 0; figure(m, 0, 0, 0, [0x9d2b2b, 0x8a7a5c, 0x3b5570][k % 3], [0x23272d, 0xd8cdb0, 0x4a3b33][k % 3]); m.beam([-0.12, 1.42, -0.12], [0.14, 1.16, -0.19], 0.05, 0.045, [0xc9a24c, 0x2f5a41, 0xd8cdb0][k % 3], 6); },
  'gift-table'(m, L, D, h, p) { const c = [0xf1ede2, 0x8a6038, 0x6b7f74][(p.n ?? 0) % 3]; table(m, L, D, h, c, c); m.box(L * 0.9, 0.03, D * 0.8, 0, 0.2, 0, dim(c, 0.9)); const g = p.goods ?? ['gifts', 'knits', 'antiques', 'toys'][(p.n ?? 0) % 4]; for (const f of ['f', 'b']) { row(m, L - 0.16, h, f === 'f' ? -D * 0.3 : D * 0.3, 0.25, g, p.n ?? 0, f); row(m, L - 0.3, 0.215, f === 'f' ? -D * 0.3 : D * 0.3, 0.25, g, (p.n ?? 0) + 1, f); } m.box(L * 0.5, 0.16, D * 0.3, 0, h + 0.08, 0, dim(c, 0.8)); for (const f of ['f', 'b']) row(m, L * 0.48, h + 0.16, f === 'f' ? -0.05 : 0.05, 0.25, g, (p.n ?? 0) + 2, f); },
  'bolt-table'(m, L, D, h, p) { table(m, L, D, h, 0xe6dcc6); for (let i = 0; i < 9; i++) m.beam([-L / 2 + 0.14 + i * (L - 0.28) / 8, h + 0.07, -D * 0.4], [-L / 2 + 0.14 + i * (L - 0.28) / 8, h + 0.07, D * 0.4], 0.07, 0.07, WEAR[(i * 3 + (p.n ?? 0)) % 10], 7, true); },
  'phone-table'(m, L, D, h, p, glow) { m.box(L, 0.06, D, 0, h - 0.03, 0, 0xf4f3f0); m.box(L * 0.7, h - 0.06, D * 0.4, 0, (h - 0.06) / 2, 0, 0x9b7a55); for (const f of [-1, 1]) for (let i = 0; i < 5; i++) { const x = -L / 2 + 0.22 + i * (L - 0.44) / 4; m.box(0.08, 0.16, 0.012, x, h + 0.1, f * D * 0.28, DARK, f * 0.35); m.beam([x, h, f * D * 0.24], [x, h + 0.08, f * D * 0.27], 0.02, 0.012, 0xd9d9d6, 5); glow.within(x, f * D * 0.28 , f > 0 ? Math.PI : 0, () => glow.quad([0.034, h + 0.03, -0.034], [-0.034, h + 0.03, -0.034], [-0.034, h + 0.17, 0.018], [0.034, h + 0.17, 0.018], [0xb4287a, 0x5fa8d8, 0x7fc49a][i % 3], [0, 0, -1])); } },
  bins(m, L, D, h, p) { m.box(L, h * 0.62, D, 0, h * 0.31, 0, 0x5a3f2b); for (const f of ['f', 'b']) for (let k = 0; k < 2; k++) row(m, L - 0.08, h * 0.62, (f === 'f' ? -1 : 1) * (D * 0.36 - k * 0.16), 0.24, 'records', k + (p.n ?? 0), f); for (const s of [-1, 0, 1]) m.box(0.03, 0.3, D, s * (L / 2 - 0.015), h * 0.62 + 0.13, 0, 0x7c5a3a); },
  sacks(m, L, D, h, p) { m.box(L, 0.12, D, 0, 0.06, 0, 0xa8845a); for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const c = [0xe6dcc0, 0xb9422f, 0x4a7a52, 0xd9b468][(k + (p.n ?? 0) + (s > 0 ? 1 : 0)) % 4]; m.box(L * 0.47, 0.16, D * 0.86, s * L * 0.245, 0.21 + k * 0.17, (k % 2) * 0.03, c); m.box(L * 0.24, 0.1, 0.01, s * L * 0.245, 0.21 + k * 0.17, -D * 0.44 + (k % 2) * 0.03, WHITE); } },
  pallet(m, L, D, h, p) { m.box(L, 0.12, D, 0, 0.06, 0, 0xa8845a); const c = [0xb08a5e, 0xa67f53, 0xbd976a]; for (let k = 0; k < 2; k++) for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(L * 0.47, 0.38, D * 0.47, x * L * 0.24, 0.32 + k * 0.4, z * D * 0.24, c[(k + (x > 0 ? 1 : 0) + (z > 0 ? 1 : 0) + (p.n ?? 0)) % 3]); m.face(-L * 0.24, 0.72, -D * 0.478, L * 0.3, 0.14, m.print.sign('THIS SIDE UP', { bg: '#b08a5e', fg: '#4a3520', aspect: 3.4 })); },
  pallets(m, L, D, h, p) { h = p.tall ?? h; for (const x of [-1, 0, 1]) for (const z of [-1, 1]) m.box(0.09, h, 0.07, x * (L / 2 - 0.05), h / 2, z * (D / 2 - 0.04), 0x27507e); for (let k = 0; k < 3; k++) { const y = k * (h - 0.4) / 2 + 0.02; if (k) for (const z of [-1, 1]) m.box(L, 0.12, 0.05, 0, y - 0.05, z * (D / 2 - 0.04), 0xd8701f); for (let i = 0; i < 4; i++) { const x = -L / 2 + (i + 0.5) * L / 4, t = (i * 3 + k * 5 + (p.n ?? 0)) % 7; if (t === 6) continue; m.box(1.05, 0.1, D * 0.9, x, y + 0.06, 0, 0xa8845a); m.box(0.98, 0.5 + (t % 3) * 0.18, D * 0.84, x, y + 0.11 + (0.5 + (t % 3) * 0.18) / 2, 0, [0xb08a5e, 0xa67f53, 0xd9dcdc, 0xbd976a, 0x5f7f97, 0xb08a5e][t]); } } },
  tyres(m, L, D, h, p) { for (const x of [-1, 1]) m.box(0.05, h, 0.05, x * (L / 2 - 0.03), h / 2, 0, 0x8e2b26); for (let k = 0; k < 2; k++) { const y = 0.42 + k * 0.86; for (const z of [-0.12, 0.16]) m.box(L, 0.04, 0.04, 0, y - 0.34, z, 0x8e2b26); const n = Math.floor(L / 0.24); for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * L / n; m.beam([x - 0.09, y, 0], [x + 0.09, y, 0], 0.33, 0.33, i % 2 ? 0x1b1c1d : 0x232425, 12); if (i === 0 || i === n - 1) m.beam([x, y, 0], [x + (i ? 0.095 : -0.095), y, 0], 0.31, 0.31, 0x222324, 12, true); if (i === 0 || i === n - 1) m.beam([x, y, 0], [x + (i ? 0.098 : -0.098), y, 0], 0.17, 0.17, 0xa9adb0, 10, true); } } },
  cooler(m, L, D, h, p, glow) {
    const Z = -D / 2, body = p.plain ? 0x1d1f22 : 0x2a2d30; m.box(L, h, 0.05, 0, h / 2, D / 2 - 0.03, body); for (const s of [-1, 1]) m.box(0.04, h, D, s * (L / 2 - 0.02), h / 2, 0, body); m.box(L, 0.14, D, 0, 0.07, 0, body); m.box(L, p.plain ? 0.05 : 0.26, D, 0, h - (p.plain ? 0.025 : 0.13), 0, body);
    const top = h - (p.plain ? 0.06 : 0.27); glow.quad([L / 2 - 0.05, 0.16, D / 2 - 0.09], [-L / 2 + 0.05, 0.16, D / 2 - 0.09], [-L / 2 + 0.05, top, D / 2 - 0.09], [L / 2 - 0.05, top, D / 2 - 0.09], 0xd7e6ee, [0, 0, -1]);
    const n = Math.max(2, Math.round((top - 0.16) / 0.33)); for (let k = 0; k < n; k++) { const y = 0.16 + k * (top - 0.16) / n; m.box(L - 0.08, 0.015, D - 0.18, 0, y, 0, 0xc9d2d6); if (p.goods === 'flowers') { const uv = m.print.foliage(1 + (k % 2)); for (let i = 0; i < 3; i++) glow.face(-L / 3 + i * L / 3, y + 0.17, -0.05, 0.33, 0.33, uv); } else glow.within(0, 0, 0, () => row(glow, L - 0.1, y + 0.01, Z + 0.13, (top - 0.16) / n - 0.04, p.goods ?? 'drinks', k + (p.n ?? 0))); }
    for (const s of [-1, 1]) m.box(0.045, top - 0.12, 0.03, s * (L / 2 - 0.022), 0.14 + (top - 0.12) / 2, Z + 0.015, p.plain ? 0x2a2d30 : STEEL); m.box(0.02, 0.5, 0.035, L / 2 - 0.09, h * 0.52, Z - 0.02, CHROME);
    if (!p.plain) glow.face(0, h - 0.13, Z - 0.004, L - 0.03, 0.2, m.print.sign({ dairy: 'DAIRY', flowers: 'FRESH FLOWERS' }[p.goods] ?? 'RIVERSIDE COLA', { bg: p.goods === 'dairy' ? '#e9eef0' : p.goods === 'flowers' ? '#4f7a52' : '#a8231f', fg: p.goods === 'dairy' ? '#24507e' : '#ffffff', aspect: 4.6 }));
  },
  'cold-island'(m, L, D, h, p, glow) { m.box(L, h - 0.12, D, 0, (h - 0.12) / 2, 0, 0xeceeed); m.box(L + 0.03, 0.14, D + 0.03, 0, h - 0.3, 0, 0x3a3f43); for (const s of [-1, 1]) { m.box(L, 0.14, 0.05, 0, h - 0.07, s * (D / 2 - 0.02), 0xdfe3e4); m.box(0.05, 0.14, D, s * (L / 2 - 0.02), h - 0.07, 0, 0xdfe3e4); } glow.box(L - 0.1, 0.01, D - 0.1, 0, h - 0.13, 0, 0xc9dbe2); for (const f of ['f', 'b']) for (let k = 0; k < 2; k++) row(m, L - 0.12, h - 0.13, (f === 'f' ? -1 : 1) * (D * 0.36 - k * 0.2), 0.2, k ? 'snacks' : 'dairy', k + (p.n ?? 0), f); const uv = m.print.sign('FROZEN  2 FOR $5', { bg: '#f6d24a', fg: '#b3261e', aspect: 4 }); for (const f of ['f', 'b']) m.face(0, h + 0.28, f === 'f' ? -0.01 : 0.01, 0.8, 0.2, uv, f); m.beam([0, h - 0.1, 0], [0, h + 0.2, 0], 0.012, 0.012, STEEL, 4); },
  blooms(m, L, D, h, p) { m.box(L, h * 0.35, D, 0, h * 0.175, 0, 0x8a6a45); m.box(L, h * 0.3, D * 0.5, 0, h * 0.5, D * 0.24, 0x7c5d3c); for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) { const x = -L / 2 + (i + 0.5) * L / 4, y = k ? h * 0.65 : h * 0.35, z = k ? D * 0.24 : -D * 0.22; m.beam([x, y, z], [x, y + 0.2, z], 0.08, 0.11, [0x8fa3a8, 0x55706b, 0xb8bdbf][(i + k) % 3], 8); const uv = m.print.foliage(1 + ((i + k) % 2)); for (const r of [0, 1.57]) m.within(x, z, r, () => { m.face(0, y + 0.36, 0, 0.36, 0.42, uv); m.face(0, y + 0.36, 0.001, 0.36, 0.42, uv, 'b'); }); } },

  // ----- carpets and furniture -----
  'plank-rack'(m, L, D, h, p) { m.box(L, 0.2, D, 0, 0.1, 0, 0x3a2c20); for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const x = -L / 2 + (i + 0.5) * L / 6; m.box(L / 6 - 0.02, 0.62, 0.02, x, 0.5 + r * 0.55, -D / 2 + 0.22 + r * 0.17, [0xa87242, 0x6b4327, 0xc9b48c, 0x8a8278, 0xb98b5a, 0x54402f][(i * 2 + r + (p.n ?? 0)) % 6], 0.28); } for (const s of [-1, 1]) m.box(0.03, h, D * 0.8, s * L / 2, h / 2, 0.06, 0x2b211a); m.face(0, h + 0.02, D * 0.28, L * 0.7, 0.18, m.print.sign('LUXURY VINYL PLANK', { bg: '#e9e0c8', fg: '#5a3a1c', aspect: 6 })); },
  'carpet-rack'(m, L, D, h, p) { for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) m.box(L / 3 - 0.03, 0.42, 0.07, -L / 2 + (i + 0.5) * L / 3, 0.34 + r * 0.46, -D / 2 + 0.16 + r * 0.17, [0x9a8466, 0x6f7378, 0xb7aa94, 0x54606a, 0x7a5a4a, 0xcabfa8][(i + r * 2 + (p.n ?? 0)) % 6], 0.35); for (const s of [-1, 1]) m.box(0.03, h, D, s * L / 2, h / 2, 0, 0x5a4632); m.box(L, 0.1, D, 0, 0.05, 0, 0x5a4632); },
  sofa(m, L, D, h, p) { sofa(m, L, D, h, p.colour ?? 0x5b6f8a, L > 1.95 ? 3 : 2); },
  armchair(m, L, D, h, p) { sofa(m, L, D, h, p.colour ?? 0x7d7268, 1); },
  sectional(m, L, D, h, p) { m.within(0, D / 2 - 0.47, 0, () => sofa(m, L, 0.94, h, p.colour ?? 0x4a4034, 3)); const c = p.colour ?? 0x4a4034; m.box(0.92, 0.3, D - 0.94, -L / 2 + 0.46, 0.2, -0.47, dim(c, 0.86)); m.box(0.86, 0.16, D - 0.98, -L / 2 + 0.46, 0.42, -0.47, dim(c, 1.1)); },
  'tv-dresser'(m, L, D, h) { m.box(L, 0.74, D, 0, 0.37, 0, 0x3a271c); m.box(L + 0.03, 0.03, D + 0.02, 0, 0.755, 0, 0x2b1c14); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { m.box(L / 2 - 0.05, 0.2, 0.012, s * L / 4, 0.14 + k * 0.23, -D / 2 - 0.004, 0x4a3224); m.box(0.12, 0.02, 0.02, s * L / 4, 0.14 + k * 0.23, -D / 2 - 0.016, STEEL); } m.box(1.04, 0.6, 0.05, 0, 1.13, 0.06, DARK); m.box(0.98, 0.54, 0.01, 0, 1.13, 0.03, 0x0e1214); m.box(0.34, 0.03, 0.2, 0, 0.785, 0.04, DARK); m.box(0.08, 0.08, 0.06, 0, 0.82, 0.07, DARK); },
  island(m, L, D, h, p) { const c = p.colour ?? 0x56707a; counter(m, L - 0.2, D - 0.2, h, c, 0xe9e6dd, { over: 0.24 }); m.box(0.5, 0.02, 0.4, L * 0.2, h + 0.006, 0, 0x8e9498); m.beam([L * 0.2, h, 0.24], [L * 0.2, h + 0.3, 0.24], 0.016, 0.016, CHROME, 6); m.beam([L * 0.2, h + 0.3, 0.24], [L * 0.2, h + 0.26, 0.06], 0.016, 0.014, CHROME, 6); for (let k = 0; k < 4; k++) m.box(0.2, 0.012, 0.2, -L * 0.32 + k * 0.22, h + 0.008, -0.1, [0x3d3f42, 0xb59a78, 0x8a8f94, 0xe2d8c4][k]); },
  headstone(m, L, D, h, p) { const c = [0x6e7176, 0x2f3236, 0x8d6a62][p.tone ?? 0], t = 0.2; m.box(L, 0.2, D, 0, 0.1, 0, dim(c, 1.25)); m.box(L * 0.8, h - 0.36, t, 0, 0.2 + (h - 0.36) / 2, 0, c); m.box(L * 0.62, 0.1, t, 0, h - 0.11, 0, c); m.box(L * 0.66, h - 0.52, 0.006, 0, 0.2 + (h - 0.36) / 2, -t / 2 - 0.003, dim(c, 1.35)); m.box(0.03, 0.3, 0.008, 0, h * 0.62, -t / 2 - 0.008, dim(c, 0.6)); m.box(0.17, 0.03, 0.008, 0, h * 0.68, -t / 2 - 0.008, dim(c, 0.6)); for (let k = 0; k < 2; k++) m.box(L * (0.4 - k * 0.12), 0.025, 0.008, 0, h * 0.4 - k * 0.07, -t / 2 - 0.008, dim(c, 0.6)); },
  'vault-door'(m, L, D, h) { const Z = -D / 2; m.box(L, h, D * 0.5, 0, h / 2, D * 0.25, 0x8a9095); m.beam([0, h * 0.5, 0.02], [0, h * 0.5, Z + 0.06], 0.94, 0.94, 0xb9bec2, 24, true); m.beam([0, h * 0.5, Z + 0.07], [0, h * 0.5, Z + 0.03], 0.74, 0.7, 0xa4aab0, 24, true); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; m.beam([Math.cos(a) * 0.83, h * 0.5 + Math.sin(a) * 0.83, Z + 0.06], [Math.cos(a) * 0.83, h * 0.5 + Math.sin(a) * 0.83, Z + 0.02], 0.035, 0.035, 0x6d7276, 6, true); } for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4, x = Math.cos(a) * 0.3, y = Math.sin(a) * 0.3; m.beam([-x, h * 0.5 - y, Z - 0.03], [x, h * 0.5 + y, Z - 0.03], 0.018, 0.018, 0xd9b65a, 6); } m.beam([0, h * 0.5, Z + 0.03], [0, h * 0.5, Z - 0.05], 0.07, 0.06, 0xd9b65a, 9, true); m.beam([0.42, h * 0.5 + 0.34, Z + 0.03], [0.42, h * 0.5 + 0.34, Z - 0.02], 0.07, 0.07, IRON, 10, true); },
  'deposit-boxes'(m, L, D, h) { m.box(L, h, D, 0, h / 2, 0, 0x7f868b); const nx = Math.round(L / 0.27), ny = 9; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = -L / 2 + (i + 0.5) * L / nx, y = 0.12 + (j + 0.5) * (h - 0.18) / ny; m.box(L / nx - 0.02, (h - 0.18) / ny - 0.02, 0.012, x, y, -D / 2 - 0.004, (i + j) % 2 ? 0xb4a06a : 0xbfab74); m.box(0.025, 0.025, 0.012, x + 0.06, y, -D / 2 - 0.014, 0x4a4032); } },
  'mixing-desk'(m, L, D, h, p, glow) { const z = -D / 2 + 0.42; m.box(L, 0.06, 0.8, 0, 0.75, z, 0x3a2a1e); for (const s of [-1, 1]) m.box(0.08, 0.74, 0.7, s * (L / 2 - 0.06), 0.37, z, 0x2b1f17); m.box(L * 0.5, 0.1, 0.44, 0, 0.83, z + 0.08, 0x2a2d30, -0.12); for (let i = 0; i < 12; i++) m.box(0.02, 0.02, 0.05, -L * 0.22 + i * L * 0.04, 0.9, z + 0.04 + (i % 4) * 0.05, i % 3 ? WHITE : 0xc8352c); monitor(m, glow, L * 0.36, 0.78, z, Math.PI); m.beam([-L * 0.34, 0.78, z - 0.1], [-L * 0.34, 1.14, z], 0.014, 0.014, IRON, 5); m.beam([-L * 0.34, 1.14, z], [-L * 0.16, 1.16, z + 0.2], 0.014, 0.014, IRON, 5); m.beam([-L * 0.16, 1.16, z + 0.2], [-L * 0.13, 1.05, z + 0.26], 0.03, 0.035, 0x1b1c1e, 8, true); glow.box(0.5, 0.14, 0.03, 0, 1.12, z - 0.28, 0xd8241d); m.face(0, 1.12, z - 0.3, 0.48, 0.13, m.print.sign('ON AIR', { bg: '#c0271f', aspect: 3.7 })); m.box(0.06, 0.26, 0.03, 0, 0.92, z - 0.26, IRON); chair(m, 0, D / 2 - 0.4, 0, 'office', 0x2f3337); },
  'coffee-table'(m, L, D, h) { table(m, L, D, h, WALNUT); m.box(L * 0.85, 0.02, D * 0.8, 0, 0.14, 0, WALNUT); m.box(0.24, 0.03, 0.18, 0.1, h + 0.015, 0, 0x7a2f2b); },
  'side-table'(m, L, D, h, p) { table(m, L, D, h, p.colour ?? 0x7c5a3a); m.box(0.24, 0.02, 0.3, -0.1, h + 0.01, 0, 0x2b6cb0, 0, 0.3); m.box(0.24, 0.02, 0.3, 0.12, h + 0.012, 0.05, 0xc8352c, 0, -0.2); },
  'lamp-table'(m, L, D, h, p, glow) { table(m, L, D, 0.58, WALNUT); m.beam([0, 0.58, 0], [0, 0.9, 0], 0.09, 0.03, 0x4f6a78, 9); glow.beam([0, 0.92, 0], [0, 1.2, 0], 0.2, 0.12, 0xf6dfae, 12); m.beam([0, 0.88, 0], [0, 0.94, 0], 0.012, 0.012, 0xb08a48, 5); },
  rocker(m, L, D, h, p) { const c = p.colour ?? 0x8a5a2c; m.box(0.5, 0.05, 0.48, 0, 0.44, 0, c); for (const s of [-1, 1]) { m.box(0.04, 0.05, D, s * 0.24, 0.04, 0, c); m.box(0.035, 0.4, 0.035, s * 0.22, 0.24, -0.2, c); m.box(0.035, h - 0.1, 0.035, s * 0.22, h / 2, 0.24, c, 0.12); m.box(0.05, 0.03, 0.46, s * 0.27, 0.66, 0, c); m.box(0.03, 0.2, 0.03, s * 0.27, 0.56, -0.2, c); } for (let i = 0; i < 5; i++) m.box(0.03, 0.5, 0.02, -0.16 + i * 0.08, 0.76, 0.24, c, 0.12); m.box(0.5, 0.11, 0.03, 0, h - 0.03, 0.31, c, 0.12); },
  bed(m, L, D, h, p) { const c = bedspread[(p.n ?? 0) % 4]; m.box(L, 0.3, D - 0.1, 0, 0.17, 0, WALNUT); m.box(L - 0.06, 0.28, D - 0.16, 0, 0.44, -0.02, WHITE); m.box(L, 0.1, D * 0.66, 0, 0.58, -D * 0.15, c); m.box(L + 0.04, h, 0.08, 0, h / 2, D / 2 - 0.04, WALNUT); for (const s of [-1, 1]) m.box(L * 0.42, 0.15, 0.38, s * L * 0.24, 0.65, D * 0.34, WHITE, 0.15); },
  piano(m, L, D, h) { m.box(L, h, D * 0.5, 0, h / 2, D * 0.22, 0x2a1a12); m.box(L, 0.1, D, 0, 0.7, 0, 0x2a1a12); m.box(L - 0.16, 0.02, 0.15, 0, 0.76, -D * 0.33, WHITE); for (let i = 0; i < 18; i++) if (i % 7 !== 2 && i % 7 !== 6) m.box(0.02, 0.02, 0.09, -L / 2 + 0.14 + i * (L - 0.28) / 17, 0.775, -D * 0.3, DARK); for (const s of [-1, 1]) m.box(0.08, 0.68, D, s * (L / 2 - 0.05), 0.34, 0, 0x2a1a12); m.box(0.5, 0.24, 0.02, 0, 1.0, -0.03, WHITE, 0.2); },

  // ----- salon, office, clinic -----
  styling(m, L, D, h, p, glow) {
    const Z = D / 2, c = p.colour ?? 0x1c1b1b; m.box(L - 0.1, 0.05, 0.4, 0, 0.82, Z - 0.2, 0x1d1b1a); m.box(0.5, 0.7, 0.34, -L / 2 + 0.36, 0.45, Z - 0.2, 0x2a2725); for (let k = 0; k < 3; k++) m.box(0.4, 0.02, 0.02, -L / 2 + 0.36, 0.28 + k * 0.2, Z - 0.38, CHROME);
    m.box(0.92, 1.12, 0.04, 0.05, 1.5, Z - 0.03, 0x1d1b1a); m.quad([0.45, 1.0, Z - 0.054], [-0.35, 1.0, Z - 0.054], [-0.35, 2.0, Z - 0.054], [0.45, 2.0, Z - 0.054], 0xb4c5cb, [0, 0, -1]); glow.box(0.7, 0.04, 0.04, 0.05, 2.1, Z - 0.08, 0xfff0d2); row(m, 0.6, 0.845, Z - 0.12, 0.2, 'care', p.n ?? 0, 'f', 0.3);
    m.within(0.05, -0.2, 0, () => { m.beam([0, 0, 0], [0, 0.04, 0], 0.3, 0.28, CHROME, 12, true); m.beam([0, 0.04, 0], [0, 0.42, 0], 0.05, 0.05, CHROME, 7); m.box(0.56, 0.13, 0.52, 0, 0.5, 0, c); m.box(0.52, 0.5, 0.11, 0, 0.82, -0.25, c, -0.08); m.box(0.26, 0.14, 0.08, 0, 1.14, -0.28, c); for (const s of [-1, 1]) { m.box(0.07, 0.06, 0.4, s * 0.31, 0.74, 0, c); m.box(0.03, 0.2, 0.05, s * 0.31, 0.62, 0, CHROME); } m.box(0.4, 0.03, 0.14, 0, 0.2, 0.42, CHROME); });
  },
  'basin-chair'(m, L, D, h) {
    m.box(0.56, 0.1, 0.52, 0, 0.44, -0.2, DARK); m.box(0.56, 0.56, 0.1, 0, 0.72, 0.12, DARK, 0.42); m.box(0.5, 0.07, 0.42, 0, 0.32, -0.55, DARK, -0.5); for (const s of [-1, 1]) m.box(0.06, 0.05, 0.42, s * 0.32, 0.64, -0.14, 0x34373a); m.box(0.4, 0.4, 0.3, 0, 0.2, -0.16, 0x2b2d30);
    m.box(0.34, 0.8, 0.26, 0, 0.4, D / 2 - 0.16, 0x2b2d30); m.box(0.56, 0.18, 0.46, 0, 0.88, D / 2 - 0.25, 0x17181a); m.box(0.46, 0.012, 0.34, 0, 0.976, D / 2 - 0.25, 0x3d4246); m.beam([0, 0.97, D / 2 - 0.07], [0, h - 0.04, D / 2 - 0.12], 0.014, 0.012, CHROME, 6); m.beam([0, h - 0.04, D / 2 - 0.12], [0, h - 0.07, D / 2 - 0.26], 0.012, 0.016, CHROME, 6);
  },
  'water-cooler'(m, L, D, h) { m.box(L, 0.98, D, 0, 0.49, 0, 0xe9ebe9); m.box(L * 0.72, 0.24, 0.02, 0, 0.74, -D / 2 - 0.002, 0x3b4044); for (const s of [-1, 1]) m.box(0.035, 0.05, 0.06, s * 0.06, 0.8, -D / 2 - 0.03, s < 0 ? 0x2b6cb0 : 0xc8352c); m.beam([0, 0.98, 0], [0, 1.04, 0], 0.06, 0.13, 0x9cc7e2, 10); m.beam([0, 1.04, 0], [0, h, 0], 0.135, 0.13, 0x9cc7e2, 10, true); m.beam([L / 2 + 0.03, 0.62, 0], [L / 2 + 0.03, 0.92, 0], 0.035, 0.035, WHITE, 7); },
  'fish-tank'(m, L, D, h, p, glow) {
    m.box(L, 0.74, D, 0, 0.37, 0, 0x4a3324); for (const s of [-1, 1]) m.box(L / 2 - 0.05, 0.6, 0.014, s * L / 4, 0.38, -D / 2 - 0.004, 0x5c4130); m.box(L, 0.1, D, 0, h - 0.05, 0, DARK); m.box(L, 0.04, D, 0, 0.76, 0, DARK); for (const x of [-1, 1]) m.box(0.015, h - 0.86, D, x * (L / 2 - 0.008), (h + 0.68) / 2, 0, 0x2c6f8f);
    glow.quad([L / 2 - 0.015, 0.78, D / 2 - 0.06], [-L / 2 + 0.015, 0.78, D / 2 - 0.06], [-L / 2 + 0.015, h - 0.1, D / 2 - 0.06], [L / 2 - 0.015, h - 0.1, D / 2 - 0.06], 0x4f9fc4, [0, 0, -1]); m.box(L - 0.04, 0.05, D - 0.08, 0, 0.8, 0, 0xc7b28a);
    for (let i = 0; i < 6; i++) { const x = -L * 0.4 + i * L * 0.16; m.beam([x, 0.82, 0.06], [x + 0.03 * (i % 2 ? 1 : -1), 1.0 + (i % 3) * 0.08, 0.04], 0.03, 0.006, i % 2 ? 0x3f8a4a : 0x2f6f3c, 5); } for (let i = 0; i < 6; i++) m.ball(-L * 0.36 + i * L * 0.145, 0.96 + (i * 5 % 4) * 0.075, -0.05 - (i % 2) * 0.05, 0.045, 0.024, 0.012, [0xf08a2c, 0xf2d13a, 0xe9e6de][i % 3], 7, 4); m.ball(L * 0.3, 0.84, 0, 0.1, 0.07, 0.07, 0x6e6a64, 7, 4);
  },
  'play-table'(m, L, D, h) { m.beam([0, 0, 0], [0, h - 0.04, 0], 0.06, 0.06, 0xf2c12e, 7); m.beam([0, h - 0.04, 0], [0, h, 0], 0.36, 0.36, 0xf4f0e6, 14, true); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; m.beam([Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46], [Math.cos(a) * 0.46, 0.28, Math.sin(a) * 0.46], 0.12, 0.13, [0xc8352c, 0x1f6fb2, 0x2f8a57, 0xf08a2c][i], 9, true); } for (let i = 0; i < 6; i++) m.box(0.07, 0.07, 0.07, -0.14 + (i % 3) * 0.13, h + 0.035 + (i === 4 ? 0.07 : 0), -0.1 + (i >> 1) * 0.08, [0x1f6fb2, 0xf2c12e, 0xc8352c][i % 3], 0, i * 0.5); },
  'dryer-chair'(m, L, D, h, p) { chair(m, 0, 0.05, 0, 'soft', 0x2a2827, CHROME); m.beam([0.3, 0, 0.3], [0.3, 1.45, 0.3], 0.02, 0.02, CHROME, 6); m.beam([0.3, 1.45, 0.3], [0, 1.45, 0.12], 0.02, 0.02, CHROME, 6); m.ball(0, 1.32, 0.08, 0.22, 0.2, 0.22, 0xd9d6d0, 10, 5); },
  waiting(m, L, D, h, p) { chair(m, 0, 0.02, 0, 'soft', p.colour ?? 0x4f5f66, 0x3a332c); },
  'wagon-bench'(m, L, D, h) { for (const s of [-1, 1]) { const x = s * (L / 2 - 0.42); const R = 0.42; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, b = a + Math.PI / 6; m.beam([x + Math.cos(a) * R, R + 0.02 + Math.sin(a) * R + 0.4, D / 2 - 0.08], [x + Math.cos(b) * R, R + 0.42 + Math.sin(b) * R, D / 2 - 0.08], 0.03, 0.03, 0x6b4327, 5); if (k % 2 === 0) m.beam([x, R + 0.42, D / 2 - 0.08], [x + Math.cos(a) * R, R + 0.42 + Math.sin(a) * R, D / 2 - 0.08], 0.016, 0.016, 0x8a5a2c, 4); } m.box(0.08, 0.45, D * 0.8, s * (L / 2 - 0.12), 0.225, 0, 0x6b4327); m.box(0.07, 0.06, D * 0.7, s * (L / 2 - 0.1), 0.66, -0.05, 0x6b4327); } for (let k = 0; k < 4; k++) m.box(L - 0.1, 0.04, 0.14, 0, 0.45, -D * 0.3 + k * 0.17, 0x9c6a38); },
  'oak-bench'(m, L, D, h) { for (let k = 0; k < 3; k++) m.box(L, 0.035, D / 3 - 0.02, 0, 0.44, -D / 3 + k * D / 3, OAK); for (let k = 0; k < 4; k++) m.box(L, 0.09, 0.025, 0, 0.56 + k * 0.12, D / 2 - 0.05 + k * 0.012, OAK, 0.1); const n = Math.max(2, Math.round(L / 1.1)); for (let i = 0; i <= n; i++) { const x = -L / 2 + 0.04 + i * (L - 0.08) / n; m.box(0.05, 0.44, D - 0.06, x, 0.22, 0, 0x7c4a1d); if (i === 0 || i === n) { m.box(0.06, 0.05, D - 0.04, x, 0.66, 0, 0x7c4a1d); m.box(0.05, 0.24, 0.05, x, 0.54, -D / 2 + 0.06, 0x7c4a1d); } } },
  desk(m, L, D, h, p, glow) {
    const c = p.dark ? 0x4a2c1a : [0x8a6a4a, 0x9a938a, 0x6b4a33][(p.n ?? 0) % 3], z = -D / 2 + 0.4; m.box(L, 0.05, 0.78, 0, h - 0.025, z, c); for (const s of [-1, 1]) m.box(0.42, h - 0.05, 0.7, s * (L / 2 - 0.23), (h - 0.05) / 2, z, dim(c, 0.85)); m.box(L - 0.9, 0.5, 0.03, 0, 0.45, z - 0.3, dim(c, 0.75));
    if (!p.plain) monitor(m, glow, 0.2, h, z, Math.PI); m.box(0.22, 0.02, 0.3, -0.35, h + 0.01, z, WHITE); m.box(0.18, 0.06, 0.2, 0.62, h + 0.03, z, 0x2a2d30); m.beam([-0.62, h, z - 0.2], [-0.62, h + 0.1, z - 0.2], 0.035, 0.035, 0x2c5f6b, 6); chair(m, 0, D / 2 - 0.42, 0, 'office', p.dark ? 0x17181a : 0x33393f);
  },
  meeting(m, L, D, h) { m.box(L, 0.06, D * 0.5, 0, h - 0.03, 0, WALNUT); for (const s of [-1, 1]) m.box(0.1, h - 0.06, D * 0.34, s * L * 0.32, (h - 0.06) / 2, 0, 0x4a2c1a); const n = Math.max(2, Math.floor(L / 0.75)); for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * L / n; chair(m, x, -D / 2 + 0.24, Math.PI, 'ladder', 0x6b4327, 0x3d2616); chair(m, x, D / 2 - 0.24, 0, 'ladder', 0x6b4327, 0x3d2616); } },
  'folding-table'(m, L, D, h) { m.box(L, 0.04, D * 0.4, 0, h - 0.02, 0, 0xe4e1d8); legs(m, L, D * 0.4, h - 0.04, 0x55585b, 0.015, 0.2); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) chair(m, -L / 3 + i * L / 3, s * (D / 2 - 0.24), s < 0 ? Math.PI : 0, 'metal', 0x8a8378, 0x5b5e60); },
  'exam-table'(m, L, D, h) { m.box(L * 0.8, h - 0.12, D * 0.7, 0, (h - 0.12) / 2, 0, 0xbfc6c4); m.box(L, 0.1, D, 0, h - 0.05, 0, 0x3f6f78); m.box(L * 0.7, 0.01, D * 0.8, 0.1, h + 0.005, 0, WHITE); m.box(0.4, 0.08, D * 0.8, -L / 2 + 0.24, h + 0.04, 0, 0x3f6f78); },
  cabinets(m, L, D, h, p) { const c = p.colour ?? 0xe6e4dc; counter(m, L, D, 0.92, c, 0x7f8486); m.box(L, 0.65, 0.32, 0, h - 0.33, D / 2 - 0.17, c); const n = Math.round(L / 0.6); for (let i = 0; i < n; i++) m.box(L / n - 0.04, 0.58, 0.012, -L / 2 + (i + 0.5) * L / n, h - 0.33, D / 2 - 0.335, dim(c, 1.1)); m.box(0.4, 0.02, 0.3, 0.3, 0.93, 0, 0x55606a); m.beam([0.3, 0.93, 0.16], [0.3, 1.18, 0.1], 0.015, 0.012, CHROME, 5); row(m, L * 0.3, 0.93, 0.02, 0.2, 'care', 0, 'f', -L * 0.3); },

  // ----- dining -----
  booth(m, L, D, h, p) { const c = p.colour ?? 0x7c2f2a; for (const s of [-1, 1]) { const z = s * (D / 2 - 0.26); m.box(L, 0.42, 0.46, 0, 0.21, z - s * 0.02, dim(c, 0.55)); m.box(L - 0.04, 0.1, 0.48, 0, 0.46, z - s * 0.05, c); m.box(L, h - 0.1, 0.12, 0, (h - 0.1) / 2 + 0.05, s * (D / 2 - 0.06), c); for (let i = 0; i < 4; i++) m.box(L / 4 - 0.03, 0.46, 0.04, -L / 2 + (i + 0.5) * L / 4, 0.76, s * (D / 2 - 0.14), dim(c, 1.12)); m.box(L + 0.02, p.cap ? 0.13 : 0.04, 0.16, 0, h - (p.cap ? 0.05 : 0.02), s * (D / 2 - 0.07), p.cap ?? 0x4a2f1e); } m.box(L - 0.08, 0.045, 0.66, 0, 0.75, 0, p.table ?? 0x5a3a26); m.beam([0, 0, 0], [0, 0.73, 0], 0.05, 0.04, IRON, 7); m.beam([0, 0, 0], [0, 0.03, 0], 0.24, 0.24, IRON, 9, true); condiments(m, 0.772, L * 0.3 , 0); },
  'four-top'(m, L, D, h, p) { const c = p.table ?? (p.dark ? 0x2b1d18 : 0x54331f); m.box(L, 0.045, D * 0.44, 0, h - 0.022, 0, c); m.box(L + 0.01, 0.02, D * 0.44 + 0.01, 0, h - 0.05, 0, dim(c, 0.6)); for (const s of [-1, 1]) { m.beam([s * L * 0.28, 0, 0], [s * L * 0.28, h - 0.05, 0], 0.035, 0.035, IRON, 6); m.box(0.06, 0.03, 0.5, s * L * 0.28, 0.015, 0, IRON); for (const x of [-1, 1]) chair(m, x * L * 0.25, s * (D / 2 - 0.27), s < 0 ? Math.PI : 0, 'ladder', p.colour ?? 0xa2682f); } condiments(m, h); },
  'two-top'(m, L, D, h, p) { m.beam([0, 0, 0], [0, h - 0.04, 0], 0.035, 0.035, IRON, 6); m.beam([0, 0, 0], [0, 0.03, 0], 0.22, 0.22, IRON, 9, true); m.box(L, 0.04, L, 0, h - 0.02, 0, p.colour ?? 0x7a5636); for (const s of [-1, 1]) chair(m, 0, s * (D / 2 - 0.24), s < 0 ? Math.PI : 0, p.seat == null ? 'metal' : 'parsons', p.seat ?? 0x3a3d40, p.back ?? 0x2a2c2e); m.box(0.09, 0.1, 0.1, 0.1, h + 0.05, 0, DARK); },
  stool(m, L, D, h, p) { const c = p.colour ?? 0xa32a22; m.beam([0, h - 0.05, 0], [0, h, 0], 0.18, 0.17, c, 10, true); for (const x of [-1, 1]) for (const z of [-1, 1]) m.beam([x * 0.19, 0, z * 0.19], [x * 0.11, h - 0.04, z * 0.11], 0.016, 0.016, c, 4); for (const s of [-1, 1]) { m.box(0.3, 0.02, 0.02, 0, 0.26, s * 0.16, c); m.box(0.02, 0.02, 0.3, s * 0.16, 0.3, 0, c); } },
  'half-wall'(m, L, D, h, p) {
    if (p.brick) { m.box(L, h - 0.06, D, 0, (h - 0.06) / 2, 0, 0x8f3a2c); for (const s of [-1, 1]) m.surface([-s * L / 2, 0, s * (D / 2 + 0.004)], [s, 0, 0], [0, 1, 0], L, h - 0.06, 'brick', 1.2, 0xa8422f, [0, 0, s]); m.box(L + 0.08, 0.08, D + 0.12, 0, h - 0.02, 0, 0x8a5526); return; }
    m.box(L, h - 0.06, D, 0, (h - 0.06) / 2, 0, 0xe0b63c); for (const s of [-1, 1]) m.surface([-s * L / 2, 0, s * (D / 2 + 0.004)], [s, 0, 0], [0, 1, 0], L, h * 0.62, 'tiles', 0.6, 0x9a6b4a, [0, 0, s]); m.box(L + 0.05, 0.06, D + 0.08, 0, h - 0.03, 0, 0x5b3324); for (let x = -L / 2 + 0.6; x < L / 2; x += 1.5) plantAt(m, x, 0, 0.62, 0xb5572a, 0, h); },
  'arch-pass'(m, L, D, h, p, glow) {
    // El Toro: a tiled pass under a clay roof, brick-edged arches either side of the serving hatch.
    h = p.tall ?? h; const Z = -D / 2 + 0.12, n = Math.max(2, Math.round(L / 2.2)), w = L / n; m.box(L, 1.0, D - 0.12, 0, 0.5, 0.06, 0x9a6b4a); m.surface([L / 2, 0, Z - 0.004], [-1, 0, 0], [0, 1, 0], L, 1.0, 'tiles', 0.6, 0xa87652, [0, 0, -1]); m.box(L + 0.04, 0.07, D, 0, 1.03, 0, 0x8c2a22);
    m.quad([L / 2, 1.06, D / 2 - 0.03], [-L / 2, 1.06, D / 2 - 0.03], [-L / 2, h, D / 2 - 0.03], [L / 2, h, D / 2 - 0.03], 0x4a3a30, [0, 0, -1]); row(m, L - 0.4, 1.07, D / 2 - 0.1, 0.26, 'gifts', 1);
    for (let i = 0; i < n; i++) { const x = -L / 2 + w * (i + 0.5), r = w * 0.36, y = 1.75; for (const s of [-1, 1]) m.quad([x + s * w / 2, 1.06, Z], [x + s * r, 1.06, Z], [x + s * r, y, Z], [x + s * w / 2, y, Z], 0xe0b63c, [0, 0, -1]); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 10, b = a + Math.PI / 10, A = [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.75, Z], B = [x + Math.cos(b) * r, y + Math.sin(b) * r * 0.75, Z], c = k < 5 ? 1 : -1, top = h - 0.42; m.quad(A, B, [k < 5 ? B[0] : B[0], top, Z], [A[0], top, Z], 0xe0b63c, [0, 0, -1]); m.box(0.11, 0.17, 0.05, x + Math.cos((a + b) / 2) * (r + 0.06), y + Math.sin((a + b) / 2) * (r * 0.75 + 0.06), Z - 0.02, k % 2 ? 0xa4503a : 0xefe2c2, 0, 0, (a + b) / 2); if (k === 0 || k === 9) m.quad([x + c * w / 2, y, Z], [x + c * r, y, Z], [x + c * r, top, Z], [x + c * w / 2, top, Z], 0xe0b63c, [0, 0, -1]); } glow.box(0.12, 0.16, 0.12, x, h - 0.75, 0.1, 0xffd58a); }
    const T = Math.round(L / 0.2); for (let i = 0; i < T; i++) { const x = -L / 2 + (i + 0.5) * L / T; m.beam([x, h - 0.02, Z + 0.1], [x, h - 0.46, Z - 0.42], 0.1, 0.1, i % 3 ? 0xb5502e : 0xa04528, 6); }
  },
  buffet(m, L, D, h, p, glow) {
    // China Garden: burl edges, granite top, pans under a brass-posted sneeze guard and heat lamps.
    m.box(L, 0.78, D - 0.24, 0, 0.39, 0, 0x5e1a20); for (const s of [-1, 1]) { const n = Math.round(L / 1.1); for (let i = 0; i < n; i++) m.box(L / n - 0.14, 0.5, 0.02, -L / 2 + (i + 0.5) * L / n, 0.42, s * (D / 2 - 0.12), 0x7a272c); } m.box(L + 0.1, 0.07, D, 0, 0.82, 0, 0x9c6430); m.box(L + 0.02, 0.03, D - 0.1, 0, 0.86, 0, 0x2f2b2c);
    const n = Math.round(L / 0.42), foods = [0xb5572a, 0xd9a23c, 0x7a3a1c, 0x6f8f3c, 0xe6d9b0, 0xc8352c, 0x8a5a2c, 0xd98a4a], k0 = (p.seed ?? 0) * 3; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const x = -L / 2 + (i + 0.5) * L / n, z = s * D * 0.18, c = foods[(i * 3 + (s > 0 ? 4 : 0) + k0) % 8]; m.box(L / n - 0.04, 0.02, D * 0.3, x, 0.885, z, STEEL); m.box(L / n - 0.09, 0.03, D * 0.25, x, 0.895, z, dim(c, 0.8)); for (let q = 0; q < 6; q++) m.box(0.09, 0.05, 0.08, x - 0.1 + (q % 3) * 0.1, 0.92, z - 0.07 + Math.floor(q / 3) * 0.14, dim(c, 0.9 + (q % 3) * 0.14), 0.2 * q, q, 0); m.beam([x + 0.08, 0.92, z], [x + 0.14, 1.04, z + s * 0.16], 0.008, 0.008, STEEL, 4); }
    const P = Math.max(2, Math.round(L / 1.9)); for (let i = 0; i <= P; i++) { const x = -L / 2 + 0.05 + i * (L - 0.1) / P; m.beam([x, 0.87, 0], [x, h, 0], 0.018, 0.018, 0xb98d3e, 6); } m.box(L, 0.05, 0.3, 0, h, 0, 0x6e4a26); for (const s of [-1, 1]) { m.beam([-L / 2, h - 0.03, s * 0.36], [L / 2, h - 0.03, s * 0.36], 0.012, 0.012, 0xb98d3e, 5); m.beam([-L / 2, h - 0.3, s * 0.5], [L / 2, h - 0.3, s * 0.5], 0.01, 0.01, 0xcfe0e2, 4); } glow.box(L - 0.2, 0.02, 0.12, 0, h - 0.035, 0, 0xffe0a8);
    for (const y of [0, 1, 2, 3, 4, 5]) m.beam([L / 2 - 0.1, 0.875 + y * 0.018, 0], [L / 2 - 0.1, 0.885 + y * 0.018, 0], 0.09, 0.115, WHITE, 9, y === 5);
  },
  'bun-rack'(m, L, D, h) { for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(0.03, h, 0.03, x * (L / 2 - 0.02), h / 2, z * (D / 2 - 0.02), STEEL); for (let k = 0; k < 9; k++) { const y = 0.2 + k * (h - 0.3) / 8.5; m.box(L - 0.06, 0.015, D - 0.04, 0, y, 0, CHROME); if (k % 3 !== 2) row(m, L - 0.1, y + 0.01, -D / 2 + 0.05, 0.11, 'donuts', k); } },
  range(m, L, D, h, p, glow) { m.box(L, 0.88, D, 0, 0.44, 0, STEEL); m.box(L, 0.04, D, 0, 0.9, 0, 0x2a2c2e); for (let i = 0; i < 2; i++) { m.box(L * 0.42, 0.42, 0.02, (i ? 1 : -1) * L * 0.24, 0.42, -D / 2 - 0.006, 0x8f9598); m.box(L * 0.34, 0.03, 0.04, (i ? 1 : -1) * L * 0.24, 0.68, -D / 2 - 0.03, CHROME); m.beam([(i ? 1 : -1) * L * 0.24, 0.92, 0], [(i ? 1 : -1) * L * 0.24, 1.12, 0], 0.15, 0.16, 0x9aa0a3, 9, true); } m.box(L, 0.35, D * 0.9, 0, h, D * 0.05, STEEL); glow.box(L * 0.7, 0.015, 0.1, 0, h - 0.18, -0.05, 0xfff2d2); m.quad([L / 2, 0.92, D / 2 - 0.01], [-L / 2, 0.92, D / 2 - 0.01], [-L / 2, h, D / 2 - 0.01], [L / 2, h, D / 2 - 0.01], 0xa9aeb1, [0, 0, -1]); },
  'steel-fridge'(m, L, D, h) { m.box(L, h, D, 0, h / 2, 0, 0xaeb4b7); for (const s of [-1, 1]) { m.box(L / 2 - 0.03, h - 0.3, 0.02, s * L / 4, h / 2 - 0.02, -D / 2 - 0.008, 0xc3c8ca); m.box(0.025, 0.4, 0.04, s * 0.06, h * 0.55, -D / 2 - 0.03, 0x6d7276); } },
  fold(m, L, D, h) { table(m, L, D, h, 0xe9e7df, 0x8d9294); m.box(L - 0.2, 0.02, D - 0.1, 0, 0.26, 0, 0xc9cccc); for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) m.box(0.3, 0.05, 0.36, -L / 2 + 0.3 + i * 0.42, h + 0.03 + k * 0.052, 0, WEAR[(i * 3 + k) % 10]); m.box(0.5, 0.26, 0.4, -L * 0.2, 0.4, 0, 0x7fa9c9); },
  prep(m, L, D, h) { table(m, L, D, h, STEEL, 0x9aa0a3); m.box(L - 0.1, 0.02, D - 0.1, 0, 0.24, 0, STEEL); for (let i = 0; i < 3; i++) m.box(0.3, 0.14, 0.4, -L / 3 + i * L / 3, 0.32, 0, 0xcfd3d4); m.box(0.4, 0.03, 0.28, -0.4, h + 0.015, 0, 0xe4d9b8); for (let i = 0; i < 4; i++) m.beam([0.3 + i * 0.14, h, 0.1], [0.3 + i * 0.14, h + 0.12, 0.1], 0.05, 0.06, [0xb5572a, 0x6f8f3c, 0xe6d9b0, 0xc8352c][i], 7, true); },

  // ----- cars, tools, works -----
  car(m, L, D, h, p) { car(m, p.car ?? 'car', p.colour ?? 0xa3261f, 0); },
  lift(m, L, D, h, p) { const y = p.up ?? 0.9, c = 0xb3261e, H = p.tall ?? 3.1; for (const s of [-1, 1]) { m.box(0.26, H, 0.3, s * (L / 2 - 0.14), H / 2, 0, c); m.box(0.34, 0.03, 0.6, s * (L / 2 - 0.14), 0.015, 0, 0x8e1c17); for (const z of [-1, 1]) m.beam([s * (L / 2 - 0.2), y + 0.05, 0], [s * 0.55, y + 0.12, z * 1.1], 0.06, 0.05, 0x26282a, 5); } m.box(L, 0.16, 0.2, 0, H - 0.05, 0, c); car(m, p.car ?? 'suv', p.colour ?? 0x2f3b46, y); m.box(0.8, 0.02, 0.5, 0, 0.012, 0.4, 0x3a3a39); m.beam([0, 0, -0.9], [0, 0.4, -0.9], 0.2, 0.2, 0x2b6cb0, 10, true); },
  bench(m, L, D, h, p) { m.box(L, 0.06, D, 0, 0.9, 0, 0x7c5a3a); m.box(L - 0.1, 0.8, D - 0.12, 0, 0.42, 0.03, 0x6d7276); for (let i = 0; i < 3; i++) m.box(L / 3 - 0.1, 0.2, 0.02, -L / 3 + i * L / 3, 0.68, -D / 2 + 0.08, 0xb3261e); m.surface([L / 2, 0.98, D / 2 - 0.02], [-1, 0, 0], [0, 1, 0], L, h - 0.98, 'pegs', 0.4, 0xc9b48c, [0, 0, -1]); row(m, L - 0.2, 1.1, D / 2 - 0.05, 0.26, 'tools', p.n ?? 0); row(m, L - 0.2, 1.4, D / 2 - 0.05, 0.26, 'tools', (p.n ?? 0) + 1); m.box(0.24, 0.2, 0.3, L * 0.36, 1.03, -0.1, 0x34506b); m.box(0.4, 0.14, 0.2, -L * 0.2, 1.0, 0, 0xc8352c); },
  chest(m, L, D, h, p) { const c = [0xb3261e, 0xe0a81c, 0x23272b][(p.n ?? 0) % 3]; m.box(L, h - 0.14, D, 0, 0.14 + (h - 0.14) / 2, 0, c); for (let k = 0; k < 6; k++) { m.box(L - 0.08, (h - 0.3) / 6 - 0.02, 0.015, 0, 0.24 + k * (h - 0.28) / 6, -D / 2 - 0.004, dim(c, 1.15)); m.box(L * 0.7, 0.015, 0.02, 0, 0.29 + k * (h - 0.28) / 6, -D / 2 - 0.018, CHROME); } for (const s of [-1, 1]) m.box(0.08, 0.14, 0.4, s * (L / 2 - 0.12), 0.07, 0, DARK); m.box(0.3, 0.06, 0.12, 0.1, h + 0.03, 0, STEEL); },
  forklift(m, L, D, h) { const c = 0xe0a81c; m.box(0.95, 0.55, 1.2, 0, 0.55, 0.3, c); m.box(1.0, 0.5, 0.4, 0, 0.6, 0.85, 0x2a2c2e); m.box(0.5, 0.12, 0.45, 0, 0.9, 0.35, DARK); m.box(0.46, 0.4, 0.1, 0, 1.1, 0.58, DARK); for (const x of [-1, 1]) { for (const z of [-0.2, 0.8]) m.box(0.05, 1.25, 0.05, x * 0.45, 1.45, z, 0x2a2c2e); m.box(0.08, h, 0.09, x * 0.3, h / 2, -0.45, 0x3a3d40); m.box(0.12, 0.04, 0.95, x * 0.25, 0.08, -0.95, 0x55585b); for (const z of [-0.2, 0.75]) m.beam([x * 0.4, 0.26, z], [x * 0.56, 0.26, z], 0.25, 0.25, 0x191a1b, 10, true); } m.box(1.0, 0.05, 1.1, 0, 2.05, 0.3, 0x2a2c2e); },
  lathe(m, L, D, h, p) { const c = [0x6f8a7a, 0x7f8f98][(p.n ?? 0) % 2]; m.box(L * 0.3, 0.7, D * 0.7, -L * 0.33, 0.35, 0, c); m.box(L * 0.2, 0.6, D * 0.6, L * 0.36, 0.3, 0, c); m.box(L, 0.2, D * 0.5, 0, 0.82, 0, 0x8d9294); m.box(L * 0.28, 0.5, D * 0.6, -L * 0.34, 1.15, 0, c); m.beam([-L * 0.2, 1.15, 0], [-L * 0.13, 1.15, 0], 0.15, 0.15, STEEL, 10, true); m.beam([-L * 0.13, 1.15, 0], [L * 0.3, 1.15, 0], 0.04, 0.04, CHROME, 8); m.box(0.2, 0.3, 0.3, L * 0.34, 1.07, 0, c); m.box(0.3, 0.16, 0.4, L * 0.06, 0.98, -0.1, 0x55606a); m.box(L * 0.8, 0.03, D, 0, 0.62, 0, 0x3a3d40); },
  mill(m, L, D, h, p) { const c = [0x7f8f98, 0x6f8a7a][(p.n ?? 0) % 2]; m.box(0.7, 0.35, 0.9, 0, 0.17, 0.1, c); m.box(0.5, h - 0.3, 0.5, 0, h / 2, 0.36, c); m.box(0.42, 0.45, 0.85, 0, h - 0.35, -0.05, c); m.beam([0, h - 0.55, -0.35], [0, h - 0.95, -0.35], 0.09, 0.04, STEEL, 9, true); m.box(L, 0.09, 0.32, 0, 0.98, -0.32, 0x8d9294); m.box(0.4, 0.5, 0.4, 0, 0.65, -0.2, c); m.box(0.26, 0.34, 0.1, 0.42, 1.55, -0.2, 0x33393f); },
  'bar-stock'(m, L, D, h) { for (const x of [-1, 1]) m.box(0.07, h, D, x * (L / 2 - 0.2), h / 2, 0, 0x27507e); for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) m.beam([-L / 2, 0.4 + k * 0.42, -D / 2 + 0.1 + i * 0.11], [L / 2, 0.4 + k * 0.42, -D / 2 + 0.1 + i * 0.11], 0.03 + (i % 3) * 0.012, 0.03 + (i % 3) * 0.012, [0x9aa0a3, 0x7a6a5a, 0xb9bec2][(i + k) % 3], 6, true); },
  sewing(m, L, D, h, p, glow) { const z = -D / 2 + 0.34; m.box(L, 0.05, 0.62, 0, 0.75, z, 0xc9b48c); legs(m, L, 0.62, 0.72, 0x55606a, 0.02); m.within(0, z, 0, () => { m.box(0.42, 0.1, 0.18, 0, 0.82, 0, 0xe4e6e2); m.box(0.1, 0.26, 0.16, 0.18, 0.98, 0, 0xe4e6e2); m.box(0.42, 0.1, 0.14, 0, 1.1, 0, 0xe4e6e2); m.box(0.06, 0.14, 0.1, -0.18, 1.0, 0, 0xe4e6e2); }); for (let i = 0; i < 3; i++) m.beam([-0.5 + i * 0.12, 0.775, z + 0.18], [-0.5 + i * 0.12, 0.93, z + 0.18], 0.04, 0.03, WEAR[(i + (p.n ?? 0)) % 10], 6, true); m.box(0.34, 0.06, 0.24, 0.42, 0.8, z, 0xb98b5a); glow.box(0.1, 0.03, 0.06, -0.1, 1.04, z - 0.1, 0xfff0d0); chair(m, 0, D / 2 - 0.24, 0, 'metal', 0x4a4f54, 0x55585b); },
  units(m, L, D, h, p) { m.box(L, 0.1, D, 0, 0.05, 0, 0xa8845a); m.box(L * 0.86, h - 0.12, D * 0.84, 0, 0.1 + (h - 0.12) / 2, 0, 0xc6c8c4); for (let k = 0; k < 8; k++) m.box(L * 0.7, 0.03, 0.01, 0, 0.3 + k * 0.1, -D * 0.425, 0x8b908f); m.beam([0, h - 0.02, 0], [0, h, 0], 0.32, 0.32, 0x3a3d40, 12, true); },
  /** A block of storage units with their doors on both long sides. */
  'unit-block'(m, L, D, h, p) {
    h = p.tall ?? h; const n = Math.max(1, Math.round(L / 2.8)), w = L / n; m.box(L, h, D - 0.2, 0, h / 2, 0, 0xc9c6bb); m.box(L + 0.02, 0.1, D - 0.12, 0, h - 0.05, 0, 0x8b8e8c);
    for (const s of [0, 1]) for (let i = 0; i < n; i++) m.within((s ? 1 : -1) * (-L / 2 + (i + 0.5) * w), (s ? 1 : -1) * (D / 2 - 0.06), s * Math.PI, () => LOOKS['unit-door'](m, w - 0.24, 0.12, h - 0.12, { n: (p.n ?? 0) + s * n + i }));
  },
  'unit-door'(m, L, D, h, p) { h = p.tall ?? h; m.surface([L / 2, 0, -D / 2], [-1, 0, 0], [0, 1, 0], L, h, 'slat', 0.6, 0xc25a22, [0, 0, -1]); for (const s of [-1, 1]) m.box(0.09, h, D, s * (L / 2 + 0.02), h / 2, 0, 0x8b8e8c); m.box(0.14, 0.05, 0.04, 0, 0.5, -D / 2 - 0.02, STEEL); m.face(L / 2 - 0.3, h - 0.3, -D / 2 - 0.006, 0.3, 0.22, m.print.sign(String(12 + (p.n ?? 0)), { bg: '#f4f1e6', fg: '#2b2f33', aspect: 1.4 })); },
  lockers(m, L, D, h) { const n = Math.round(L / 0.3); for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * L / n; m.box(L / n - 0.012, h, D, x, h / 2, 0, i % 2 ? 0x5a7486 : 0x64808f); m.box(0.02, 0.1, 0.03, x + 0.07, h * 0.55, -D / 2 - 0.012, CHROME); for (let k = 0; k < 3; k++) m.box(0.12, 0.012, 0.01, x, h - 0.2 - k * 0.04, -D / 2 - 0.004, 0x2b3a44); } },
  treadmill(m, L, D, h, p, glow) { m.box(L * 0.8, 0.16, D * 0.9, 0, 0.1, 0.05, 0x2a2c2e); m.box(L * 0.56, 0.02, D * 0.82, 0, 0.19, 0.08, 0x111213); for (const s of [-1, 1]) { m.beam([s * L * 0.4, 0.15, -D * 0.36], [s * L * 0.4, 1.2, -D * 0.42], 0.03, 0.03, 0x8d9294, 6); m.beam([s * L * 0.4, 1.05, -D * 0.4], [s * L * 0.38, 0.98, -D * 0.05], 0.025, 0.025, DARK, 6); } m.box(L * 0.8, 0.3, 0.08, 0, 1.28, -D * 0.42, 0x23262a, 0.4); glow.within(0, 0, 0, () => glow.quad([-0.2, 1.2, -D * 0.42 + 0.075], [0.2, 1.2, -D * 0.42 + 0.075], [0.2, 1.36, -D * 0.42 + 0.02], [-0.2, 1.36, -D * 0.42 + 0.02], 0x6fc2d8, [0, 0.3, 1])); },
  dumbbells(m, L, D, h) { for (const s of [-1, 1]) m.box(0.06, h, D * 0.8, s * (L / 2 - 0.1), h / 2, 0, 0x2a2c2e); for (let k = 0; k < 3; k++) { const y = 0.26 + k * 0.33, z = -D * 0.22 + k * 0.17; m.box(L, 0.04, 0.26, 0, y, z, 0x3a3d40, 0.25); for (let i = 0; i < 8; i++) { const x = -L / 2 + 0.2 + i * (L - 0.4) / 7; for (const s of [-1, 1]) m.beam([x, y + 0.09, z + s * 0.05], [x, y + 0.09, z + s * 0.14], 0.055 + k * 0.006, 0.055 + k * 0.006, 0x1b1c1d, 6, true); m.beam([x, y + 0.09, z - 0.06], [x, y + 0.09, z + 0.06], 0.016, 0.016, CHROME, 5); } } },
  cable(m, L, D, h, p) { const c = [0x5c3d86, 0x2a2c2e][(p.n ?? 0) % 2]; for (const s of [-1, 1]) m.box(0.08, h, 0.08, s * (L / 2 - 0.1), h / 2, D * 0.3, c); m.box(L, 0.08, 0.1, 0, h, D * 0.3, c); for (let k = 0; k < 12; k++) m.box(0.34, 0.045, 0.16, 0, 0.14 + k * 0.055, D * 0.32, 0x1d1e20); m.beam([0, 0.8, D * 0.3], [0, h, D * 0.3], 0.008, 0.008, CHROME, 4); m.box(0.42, 0.1, 0.42, 0, 0.5, -D * 0.1, 0x17181a); m.box(0.4, 0.55, 0.1, 0, 0.85, 0.12, 0x17181a); m.beam([0, 0, -D * 0.1], [0, 0.46, -D * 0.1], 0.05, 0.05, c, 6); m.beam([-0.5, h - 0.25, -0.1], [0.5, h - 0.25, -0.1], 0.018, 0.018, CHROME, 5); },
  'bench-press'(m, L, D, h) { m.box(0.3, 0.1, 1.2, 0, 0.45, -0.15, 0x17181a); for (const z of [-0.6, 0.3]) m.box(0.36, 0.42, 0.06, 0, 0.21, z, 0x5c3d86); for (const s of [-1, 1]) { m.box(0.06, h - 0.1, 0.08, s * 0.5, (h - 0.1) / 2, 0.5, 0x5c3d86); m.beam([s * 0.56, h - 0.08, 0.46], [s * 0.66, h - 0.08, 0.46], 0.22, 0.22, 0x1b1c1d, 12, true); m.beam([s * 0.66, h - 0.08, 0.46], [s * 0.56, h - 0.08, 0.46], 0.22, 0.22, 0x1b1c1d, 12, true); } m.beam([-L / 2, h - 0.08, 0.46], [L / 2, h - 0.08, 0.46], 0.014, 0.014, CHROME, 6); },

  // ----- public buildings, plants, the odd thing -----
  'iron-stair'(m, L, D, h, p) {
    // Black iron risers, pale treads and an oak rail, climbing to the back wall.
    const H = p.tall ?? h, n = 20, r = H / n, t = D / n; for (let i = 0; i < n; i++) { const z = -D / 2 + (i + 0.5) * t, y = (i + 1) * r; m.box(L, 0.05, t + 0.03, 0, y - 0.025, z - 0.015, 0xd9d6c8); m.box(L - 0.06, r, 0.025, 0, y - r / 2 - 0.02, z - t / 2 + 0.015, IRON); }
    for (const s of [-1, 1]) { const x = s * (L / 2 - 0.03); m.quad([x, 0, -D / 2], [x, H, D / 2], [x, H - 0.32, D / 2], [x, -0.02, -D / 2 + 0.36], IRON, [s, 0, 0]); m.quad([x, 0, -D / 2], [x, H, D / 2], [x, H - 0.32, D / 2], [x, -0.02, -D / 2 + 0.36], IRON, [-s, 0, 0]); for (let i = 0; i < n; i += 1) { const z = -D / 2 + (i + 0.5) * t, y = (i + 1) * r; m.box(0.02, 0.84, 0.02, x, y + 0.4, z, IRON); if (i % 4 === 2) m.ball(x, y + 0.42, z, 0.045, 0.08, 0.045, IRON, 5, 3); } m.beam([x, 0.98, -D / 2], [x, H + 0.86, D / 2], 0.035, 0.035, OAK, 6); m.box(0.13, 1.2, 0.13, x, 0.6, -D / 2 - 0.02, IRON); m.ball(x, 1.27, -D / 2 - 0.02, 0.08, 0.08, 0.08, IRON, 7, 4); }
  },
  'judge-bench'(m, L, D, h) { m.box(L, h * 0.8, D * 0.5, 0, h * 0.4, -D * 0.2, OAK); m.box(L + 0.08, 0.06, D * 0.6, 0, h * 0.82, -D * 0.2, 0x7c4a1d); for (let i = 0; i < 5; i++) m.box(L / 5 - 0.12, h * 0.5, 0.02, -L / 2 + (i + 0.5) * L / 5, h * 0.4, -D * 0.46, 0xb87a3a); m.box(0.7, h, 0.12, 0, h * 0.62, D * 0.4, 0x3a1c18); },
  flag(m, L, D, h) { m.beam([0, 0, 0], [0, 0.05, 0], 0.14, 0.12, 0xb08a48, 10, true); m.beam([0, 0.05, 0], [0, h, 0], 0.014, 0.014, 0xb08a48, 6); m.ball(0, h + 0.03, 0, 0.035, 0.05, 0.035, 0xd9b65a, 6, 3); for (let i = 0; i < 7; i++) m.box(0.045, 0.95, 0.05, 0.03 + i * 0.03, h - 0.55 - i * 0.02, -0.02 + (i % 2) * 0.05, i < 3 ? 0x25345e : i % 2 ? 0xf2efe8 : 0xb3282d, 0, 0, 0.06); },
  plant(m, L, D, h, p) { plantAt(m, 0, 0, h, [0x7c4a34, 0x3a3d40, 0xe2ddd0][(p.n ?? 0) % 3], 0); },
  tree(m, L, D, h, p, glow) { m.beam([0, 0, 0], [0, 0.3, 0], 0.05, 0.05, WALNUT, 6); for (let k = 0; k < 4; k++) m.beam([0, 0.25 + k * 0.42, 0], [0, 0.85 + k * 0.42, 0], 0.46 - k * 0.1, 0.06, [0x24502f, 0x2c5e38][k % 2], 11); for (let i = 0; i < 26; i++) { const y = 0.4 + (i * 0.063), r = 0.45 - (y - 0.3) * 0.22, a = i * 2.4; glow.ball(Math.cos(a) * r, y, Math.sin(a) * r, 0.028, 0.028, 0.028, [0xff5a48, 0xffd76a, 0x6fd08a, 0x74b8ff][i % 4], 5, 3); } glow.ball(0, h, 0, 0.07, 0.09, 0.03, 0xffe08a, 5, 3); for (let i = 0; i < 4; i++) m.box(0.22, 0.16, 0.18, Math.cos(i * 1.7) * 0.34, 0.08, Math.sin(i * 1.7) * 0.34, [0xb3261e, 0x2f6a41, 0xe9e2cf, 0xc9a24c][i]); },
  sleigh(m, L, D, h) { for (const s of [-1, 1]) { m.beam([-L / 2, 0.06, s * D * 0.36], [L / 2 - 0.3, 0.06, s * D * 0.36], 0.02, 0.02, IRON, 5); m.beam([L / 2 - 0.3, 0.06, s * D * 0.36], [L / 2, 0.5, s * D * 0.36], 0.02, 0.02, IRON, 5); for (const x of [-0.6, 0.3]) m.box(0.03, 0.3, 0.03, x, 0.2, s * D * 0.36, IRON); } m.box(L * 0.7, 0.42, D * 0.72, -0.1, 0.56, 0, 0x23262a); m.box(0.1, 0.8, D * 0.74, -L * 0.42, 0.9, 0, 0x23262a, 0, 0, 0.25); m.box(L * 0.3, 0.3, D * 0.7, L * 0.24, 0.75, 0, 0x23262a, 0, 0, -0.5); m.box(L * 0.4, 0.14, D * 0.6, -0.2, 0.82, 0, 0x9d2b27); for (let i = 0; i < 3; i++) { m.ball(-0.35 + i * 0.32, 1.02, 0.1 * (i - 1), 0.13, 0.15, 0.12, [0x8a5a34, 0xc9a06a, 0x6b4327][i], 7, 4); m.ball(-0.35 + i * 0.32, 1.22, 0.1 * (i - 1), 0.09, 0.09, 0.09, [0x8a5a34, 0xc9a06a, 0x6b4327][i], 7, 4); } },
};
