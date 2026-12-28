// The inside of an ordinary home, drawn by place-view.js like the town's shops: finishes that go with the kind of
// house it is, windows with curtains onto the real street, the furniture, the front door. Every home is invented in
// the general style of its time; none is taken from a real one. In a home the player owns, the walls, floors, kitchen
// and sofa are the ones chosen (`layout.homeFinish`), and home-decor.js adds the small things instead of this file.
import { dim } from './place-mesh.js';
import { LOOKS } from './place-props.js';

const WHITE = 0xf1efe9, STEEL = 0xb9bec2, CHROME = 0xcfd4d8, DARK = 0x202327, SHADE = 0xf0e2bf;

const ERAS = {
  // Plaster and boards, wide casings: the older streets round the square.
  old: { trim: [0x7d5230, 0xefebe0, 0x8c5f38], wall: [0xe9dcc0, 0xc9d3bf, 0xe6d3a4, 0xcbd9d7, 0xe8d0c2, 0xd9c79c], living: [[0x9a663f, 'board'], [0xb07d4e, 'board'], [0x7f5637, 'board']], bed: [[0xa87448, 'board'], [0xb8a98f, 'carpet']],
    kitchen: [[0xd8d4c8, 'check'], [0xc9b79a, 'tiles'], [0xb07d4e, 'board']], cabinet: [[0xe9e5d8, 0x6d5137], [0xa77b4c, 0x615b4e], [0xb9c7b4, 0xd8cdb4]], door: [0x6b3a22, 0x7a2f2b, 0x2f4a3a] },
  // Oak trim, carpet and sheet vinyl: the ranch houses.
  ranch: { trim: [0x9a6a3c, 0xb07f4c, 0xefebe0], wall: [0xe8e0ce, 0xddd3bd, 0xd5d9cf, 0xe8d8c7, 0xe2dcc9], living: [[0xb8a98f, 'carpet'], [0xa1917c, 'carpet'], [0x8f9a92, 'carpet'], [0xb28a61, 'board']], bed: [[0xb8a98f, 'carpet'], [0x9fa9b0, 'carpet'], [0xb9a3a0, 'carpet']],
    kitchen: [[0xd8cbb5, 'tiles'], [0xc9bda6, 'tile'], [0xbfae92, 'tiles']], cabinet: [[0xa9733c, 0xd9cfba], [0xb07f4c, 0x7c6a52], [0x8c5a30, 0xcfc3a8]], door: [0xe9e5da, 0x6b3a22, 0x3f5d6b] },
  // Grey plank, white trim and white or blue-grey cabinets: done up lately.
  redone: { trim: [0xf3f1ea], wall: [0xd6d3cc, 0xcfd4d6, 0xe6e2d8, 0xc4cbc4, 0xdcd6ca], living: [[0xa39b8f, 'plank'], [0xb9a98f, 'plank'], [0x8a7a68, 'plank']], bed: [[0xc3bdb2, 'carpet'], [0xa39b8f, 'plank']],
    kitchen: [[0xa39b8f, 'plank'], [0xb9a98f, 'plank'], [0xd7d6d1, 'tile']], cabinet: [[0xf1f0ec, 0x4a4d50], [0x5c6a72, 0xe9e6de], [0xf1f0ec, 0xd8d4ca]], door: [0x2f3f5c, 0x23272b, 0x8a2f35] },
};
const SEATS = [0x6b6257, 0x4d5b6b, 0x7d5a45, 0x5f6a58, 0x8a8273, 0x4b4744, 0x7a3f3a], WOODS = [0x8a5a34, 0x5a3a26, 0xa9743f, 0x6b4327], CLOTH = [0xd9c9a8, 0x9fb0b8, 0xb9c2a6, 0xd8b9a8, 0xe9e4d6, 0x8f9f9a, 0x9a6a5c];

const hash = (text) => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h ^ (h >>> 13)) >>> 0; };

/** Is this an ordinary home: a house, a flat over a shop or a block of flats, without a room of its own making? */
export const isHome = (layout) => (layout.kind === 'house' || layout.kind === 'apartments') && !layout.place && !layout.profile && !layout.venue && !layout.serviceVenue;

/** Everything place-view.js needs to know to draw a home. */
export function homePlace(layout) {
  const seed = hash('home ' + (layout.id ?? '')), own = layout.homeFinish ?? null, pick = (list, k) => list[(seed >>> k) % list.length], late = (seed >>> 3) % 20;
  const form = layout.houseForm, era = ERAS[/ranch|split/.test(form ?? '') ? (late < 13 ? 'ranch' : 'redone') : late < 13 ? 'old' : 'redone'], wall = own?.walls?.[0] ?? pick(era.wall, 5);
  const [cabinet, worktop] = own?.kitchen ?? pick(era.cabinet, 7), living = own?.floors.living ?? pick(era.living, 9);
  return { key: 'home', base: 'home', seed, sign: [], own: !!layout.home, finish: {
    wall, trim: pick(era.trim, 11), ceiling: 'home', windows: 'home', mat: 0x6a5a48, living, era: era === ERAS.old ? 'old' : era === ERAS.ranch ? 'ranch' : 'redone',
    bed: own?.floors.bed ?? pick(era.bed, 13), kitchen: own?.floors.kitchen ?? (living[1] === 'plank' ? living : pick(era.kitchen, 15)), bath: own?.floors.bath ?? [[0xe4e2da, 'mosaic'], [0xd6cdba, 'tiles'], [0xc3c6c4, 'tile']][(seed >>> 17) % 3],
    walls: own?.walls ? [wall] : [0, 1, 2].map((k) => era.wall[((seed >>> 5) + k * 2 + 1) % era.wall.length]), cabinet, worktop, seat: own?.seating ?? pick(SEATS, 4), chair: pick(SEATS, 8), rug: own?.rug ?? pick([0x7a3a34, 0x4d6274, 0x6d6a4c, 0xa98a5c, 0x5b5560], 6), wood: pick(WOODS, 10), cloth: pick(CLOTH, 12), door: pick(era.door, 14),
    panelled: !own && era === ERAS.ranch && (seed >>> 19) % 6 === 0, steel: era === ERAS.redone, fan: (seed >>> 20) % 5 < 3, on: (seed >>> 22) % 2 === 0,
  } };
}

/** Floor, walls and ceiling of one room of a home. */
export function homeFinish(place, room, i) {
  const f = place.finish, use = room.name ?? '', base = { wall: f.wall, trim: f.trim, ceiling: 'home', windows: 'home', mat: f.mat };
  if (/kitchen/.test(use)) return { ...base, floor: f.kitchen };
  if (/bath/.test(use)) return { ...base, wall: f.walls[i % f.walls.length], floor: f.bath, wains: { h: 1.15, colour: 0xf2f2ee, pattern: 'tile', cap: 0xe2e2dc } };
  if (/bed/.test(use)) return { ...base, wall: f.walls[i % f.walls.length], floor: f.bed, ceiling: f.fan ? 'fan' : 'home' };
  if (/corridor/.test(use)) return { ...base, floor: [0x7a6a5c, 'carpet'] };
  if (/living|flat/.test(use)) return { ...base, floor: f.living, ceiling: f.fan ? 'fan' : 'home', ...(f.panelled ? { wall: 0x9a6b42, sponge: false, wains: { h: 2.6, colour: 0x9a6b42, pattern: 'bead', cap: f.trim } } : {}) };
  return { ...base, floor: f.living };
}

// ----- printed cloth -----
const quilt = (print, n) => print.cell('home/quilt' + n, 132, 132, (g, w) => {
  const s = w / 6, tones = [['#f4efe2', '#9b3d3a', '#c98d6a'], ['#f2efe6', '#3f5f86', '#9fb6cc'], ['#f3eedd', '#5f7a4e', '#c9b26a']][n];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    g.fillStyle = tones[0]; g.fillRect(i * s, j * s, s, s); g.fillStyle = tones[1 + ((i + j) % 2)];
    if ((i + 2 * j) % 3) { g.beginPath(); g.moveTo(i * s, j * s); g.lineTo((i + 1) * s, j * s); g.lineTo(i * s, (j + 1) * s); g.fill(); } else g.fillRect((i + 0.25) * s, (j + 0.25) * s, s / 2, s / 2);
    g.strokeStyle = 'rgba(60,50,40,0.18)'; g.strokeRect(i * s, j * s, s, s);
  }
});
/** White on white with a border, so that the rug's own colour shows through. */
const rug = (print) => print.cell('home/rug', 160, 112, (g, w, h) => {
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffffff'; g.fillRect(8, 8, w - 16, h - 16); g.fillStyle = '#bdbdbd'; g.fillRect(14, 14, w - 28, h - 28); g.fillStyle = '#e6e6e6'; g.fillRect(17, 17, w - 34, h - 34);
  g.strokeStyle = '#a8a8a8'; g.lineWidth = 2; for (let k = 0; k < 7; k++) { const x = 32 + k * 16; g.beginPath(); g.moveTo(x, 28); g.lineTo(x + 8, h / 2); g.lineTo(x, h - 28); g.lineTo(x - 8, h / 2); g.closePath(); g.stroke(); }
  for (let k = 0; k < 420; k++) { g.fillStyle = k % 2 ? 'rgba(255,255,255,0.35)' : 'rgba(40,36,30,0.14)'; g.fillRect((k * 61) % w, (k * 37) % h, 2, 1); }
  g.fillStyle = '#f0ead8'; for (let y = 2; y < h; y += 5) { g.fillRect(0, y, 4, 2); g.fillRect(w - 4, y, 4, 2); }
});

// ----- furniture; L along x, the back at +z, the front towards -z -----
const legs = (m, L, D, h, hex, r = 0.025) => { for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(r * 2, h, r * 2, x * (L / 2 - 0.05), h / 2, z * (D / 2 - 0.05), hex); };
function drawers(m, w, y0, y1, n, x, z, hex, pull = CHROME) {
  const s = (y1 - y0) / n;
  for (let k = 0; k < n; k++) { const y = y0 + (k + 0.5) * s; m.box(w - 0.02, s - 0.02, 0.016, x, y, z - 0.004, dim(hex, 1.08)); m.box(Math.min(0.12, w * 0.3), 0.014, 0.022, x, y, z - 0.02, pull); }
}
/** A cabinet door with a raised frame. */
function leaf(m, w, h, x, y, z, hex, hand = 1) {
  m.box(w - 0.012, h, 0.016, x, y, z, hex); m.box(w - 0.13, h - 0.13, 0.006, x, y, z - 0.01, dim(hex, 0.9)); m.box(w - 0.18, h - 0.18, 0.006, x, y, z - 0.013, dim(hex, 1.05));
  m.ball(x + hand * (w / 2 - 0.045), y + (h > 0.5 ? h * 0.36 : 0), z - 0.026, 0.013, 0.013, 0.013, CHROME, 5, 3);
}
function lampOn(m, glow, f, x, y, z, r0, r1, tall) { (f.night > 0.25 ? glow : m).beam([x, y, z], [x, y + tall, z], r0, r1, f.night > 0.25 ? 0xffe2a8 : SHADE, 12); }

const HOME = {
  sofa(m, L, D, h, p, glow, f) {
    LOOKS.sofa(m, L, D, h, { colour: f.seat });
    if (!p.own) for (const s of [-1, 1]) m.box(0.4, 0.36, 0.13, s * (L / 2 - 0.44), 0.62, D / 2 - 0.36, s < 0 ? f.cloth : f.rug, 0.24, 0, s * 0.1);
    if (!p.own && p.n % 2) m.box(0.62, 0.02, D * 0.5, L * 0.12, h + 0.012, D / 2 - 0.12, f.cloth), m.box(0.62, 0.5, 0.02, L * 0.12, h - 0.24, D / 2 - 0.27, f.cloth, 0.12);
  },
  armchair(m, L, D, h, p, glow, f) { LOOKS.armchair(m, L, D, h, { colour: f.chair }); },
  chair(m, L, D, h, p, glow, f) { LOOKS.waiting(m, L, D, h, { colour: f.chair }); },
  tv(m, L, D, h, p, glow, f) {
    const w = f.wood; m.box(L, 0.42, D - 0.04, 0, 0.25, 0.01, w); m.box(L + 0.03, 0.03, D, 0, 0.475, 0, dim(w, 0.8)); m.box(L - 0.08, 0.05, D - 0.1, 0, 0.025, 0.02, DARK);
    for (const s of [-1, 1]) leaf(m, L * 0.3, 0.34, s * L * 0.33, 0.26, -D / 2 + 0.024, w, -s); m.box(L * 0.32, 0.15, 0.01, 0, 0.33, -D / 2 + 0.026, dim(w, 0.35)); m.box(0.3, 0.05, 0.2, 0, 0.3, 0, DARK);
    m.box(0.34, 0.02, 0.2, 0, 0.5, 0.04, DARK); m.box(0.06, 0.09, 0.05, 0, 0.54, 0.07, DARK); m.box(L * 0.96, 0.66, 0.04, 0, 0.91, 0.07, 0x15171a);
    if (f.on) glow.face(0, 0.915, 0.047, L * 0.92, 0.61, m.print.screen(p.n % 2)); else m.box(L * 0.92, 0.61, 0.004, 0, 0.915, 0.048, 0x1b2126);
  },
  table(m, L, D, h, p, glow, f) {
    m.box(L, 0.035, D, 0, h - 0.018, 0, f.wood); m.box(L - 0.12, 0.08, D - 0.12, 0, h - 0.075, 0, dim(f.wood, 0.75)); legs(m, L, D, h - 0.04, dim(f.wood, 0.85), 0.03);
    if (p.own) return;
    m.box(L * 0.92, 0.006, 0.3, 0, h + 0.003, 0, f.cloth); m.beam([0, h + 0.005, 0], [0, h + 0.09, 0], 0.07, 0.15, 0xe6e2d6, 10); for (const [x, z, c] of [[-0.05, 0, 0xb3322a], [0.05, 0.03, 0xd9a22e], [0, -0.05, 0x7fa04a], [0.01, 0.05, 0xb3322a]]) m.ball(x, h + 0.1, z, 0.042, 0.04, 0.042, c, 6, 4);
  },
  'dining-chair'(m, L, D, h, p, glow, f) {
    const w = f.wood; m.box(0.42, 0.035, 0.42, 0, 0.45, 0, w); m.box(0.37, 0.025, 0.36, 0, 0.475, -0.01, f.cloth);
    for (const s of [-1, 1]) { m.box(0.034, 0.44, 0.034, s * 0.18, 0.22, -0.18, w); m.box(0.034, h, 0.034, s * 0.18, h / 2, 0.19, w); m.box(0.022, 0.022, 0.36, s * 0.18, 0.18, 0, w); }
    m.box(0.38, 0.08, 0.024, 0, h - 0.04, 0.19, w); for (let k = 0; k < 4; k++) m.box(0.02, 0.36, 0.014, -0.12 + k * 0.08, h - 0.26, 0.19, w);
  },
  'coffee-table'(m, L, D, h, p, glow, f) {
    m.box(L, 0.035, D, 0, h - 0.018, 0, f.wood); legs(m, L, D, h - 0.03, dim(f.wood, 0.8), 0.028); m.box(L - 0.1, 0.02, D - 0.1, 0, 0.13, 0, dim(f.wood, 0.85));
    m.box(0.27, 0.02, 0.2, -L * 0.2, h + 0.01, 0, 0x3f5f86, 0, 0.2); m.box(0.25, 0.018, 0.19, -L * 0.2 + 0.02, h + 0.03, 0, 0xc9a24c, 0, -0.15); m.beam([L * 0.24, h, 0.06], [L * 0.24, h + 0.095, 0.06], 0.036, 0.04, WHITE, 8, true); m.box(0.05, 0.018, 0.17, L * 0.05, h + 0.01, -0.13, DARK, 0, 0.4);
  },
  'lamp-table'(m, L, D, h, p, glow, f) {
    m.box(L, 0.03, D, 0, 0.57, 0, f.wood); m.box(L - 0.06, 0.13, D - 0.06, 0, 0.49, 0, dim(f.wood, 0.9)); legs(m, L, D, 0.55, dim(f.wood, 0.8), 0.02); m.ball(0, 0.505, -D / 2 + 0.02, 0.014, 0.014, 0.014, CHROME, 5, 3);
    m.beam([0, 0.585, 0], [0, 0.72, 0], 0.075, 0.1, f.rug, 9); m.beam([0, 0.72, 0], [0, 0.88, 0], 0.1, 0.022, f.rug, 9); lampOn(m, glow, f, 0, 0.9, 0, 0.19, 0.12, 0.25);
  },
  'floor-lamp'(m, L, D, h, p, glow, f) { m.beam([0, 0, 0], [0, 0.03, 0], 0.15, 0.13, 0x4a4038, 10, true); m.beam([0, 0.03, 0], [0, h - 0.24, 0], 0.013, 0.013, 0x4a4038, 6); lampOn(m, glow, f, 0, h - 0.28, 0, 0.2, 0.13, 0.27); },
  shelf(m, L, D, h, p) {
    const w = p.wood, n = 5, step = (h - 0.1) / n; m.quad([L / 2, 0, D / 2 - 0.015], [-L / 2, 0, D / 2 - 0.015], [-L / 2, h, D / 2 - 0.015], [L / 2, h, D / 2 - 0.015], dim(w, 0.6), [0, 0, -1]);
    for (const s of [-1, 1]) m.box(0.03, h, D, s * (L / 2 - 0.015), h / 2, 0, w); m.box(L + 0.03, 0.035, D + 0.02, 0, h, 0, w); m.box(L - 0.06, 0.09, 0.02, 0, 0.045, -D / 2 + 0.03, dim(w, 0.8));
    for (let k = 0; k < n; k++) {
      const y = 0.09 + k * step, uv = m.print.goods(['books', 'books', 'gifts', 'books', 'antiques'][(k + p.n) % 5], (k + p.n) % 2), du = uv[2] - uv[0], part = Math.min(1, (L - 0.08) / 1.3), a = ((p.n * 3 + k * 5) % 7) / 7 * (1 - part);
      m.box(L - 0.06, 0.022, D - 0.03, 0, y, 0, w); m.face(0, y + 0.135, -0.02, L - 0.08, 0.25, [uv[0] + du * a, uv[1], uv[0] + du * (a + part), uv[3]]);
    }
  },
  bed(m, L, D, h, p, glow, f) {
    const w = f.wood, c = f.cloth, q = quilt(m.print, p.n % 3), y = h + 0.03;
    m.box(L, 0.22, D - 0.1, 0, 0.21, 0, w); legs(m, L, D - 0.1, 0.12, dim(w, 0.7), 0.035); m.box(L - 0.05, h - 0.31, D - 0.14, 0, 0.31 + (h - 0.31) / 2, 0, WHITE);
    m.box(L + 0.03, 0.07, D * 0.68, 0, y - 0.035, -D * 0.13, c); for (const s of [-1, 1]) m.box(0.02, 0.3, D * 0.68, s * (L / 2 + 0.012), y - 0.2, -D * 0.13, dim(c, 0.92)); m.box(L + 0.03, 0.3, 0.02, 0, y - 0.2, -D * 0.47, dim(c, 0.88));
    if (!p.own) { m.quad([L / 2 + 0.016, y + 0.002, -D * 0.468], [-L / 2 - 0.016, y + 0.002, -D * 0.468], [-L / 2 - 0.016, y + 0.002, D * 0.1], [L / 2 + 0.016, y + 0.002, D * 0.1], WHITE, [0, 1, 0], q); m.box(L + 0.035, 0.03, 0.26, 0, y + 0.01, D * 0.15, WHITE); }
    for (const s of L > 1.2 ? [-1, 1] : [0]) { m.box(L > 1.2 ? L * 0.42 : L * 0.7, 0.13, 0.4, s * L * 0.235, h + 0.07, D / 2 - 0.3, WHITE, 0.18); m.box(L > 1.2 ? L * 0.36 : L * 0.6, 0.3, 0.1, s * L * 0.235, h + 0.17, D / 2 - 0.17, c, 0.3); }
    for (const s of [-1, 1]) m.box(0.07, h + 0.5, 0.07, s * (L / 2 - 0.02), (h + 0.5) / 2, D / 2 - 0.04, w); m.box(L, 0.1, 0.05, 0, h + 0.42, D / 2 - 0.04, w); m.box(L - 0.08, 0.5, 0.025, 0, h + 0.12, D / 2 - 0.035, dim(w, 0.88));
  },
  nightstand(m, L, D, h, p, glow, f) {
    m.box(L, h - 0.09, D, 0, 0.09 + (h - 0.09) / 2, 0, f.wood); legs(m, L, D, 0.1, dim(f.wood, 0.7), 0.02); m.box(L + 0.02, 0.025, D + 0.02, 0, h - 0.012, 0, dim(f.wood, 1.1)); drawers(m, L - 0.03, 0.12, h - 0.03, 2, 0, -D / 2, f.wood);
    m.beam([0, h, 0.05], [0, h + 0.2, 0.05], 0.06, 0.03, f.rug, 8); if (!p.own) { lampOn(m, glow, f, 0, h + 0.2, 0.05, 0.14, 0.09, 0.19); m.box(0.14, 0.03, 0.2, 0.1, h + 0.015, -0.1, 0x7a2f2b, 0, 0.2); } else m.beam([0, h + 0.2, 0.056], [0, h + 0.38, 0.056], 0.129, 0.082, SHADE, 10);
  },
  dresser(m, L, D, h, p, glow, f) {
    m.box(L, h - 0.08, D, 0, 0.08 + (h - 0.08) / 2, 0, f.wood); m.box(L + 0.03, 0.03, D + 0.02, 0, h - 0.015, 0, dim(f.wood, 1.1)); m.box(L - 0.06, 0.08, D - 0.06, 0, 0.04, 0.01, dim(f.wood, 0.6)); for (const s of [-1, 1]) drawers(m, L / 2 - 0.04, 0.12, h - 0.05, 3, s * L / 4, -D / 2, f.wood);
    m.box(L * 0.62, 0.78, 0.035, 0, h + 0.42, D / 2 - 0.04, f.wood); m.box(L * 0.62 - 0.1, 0.68, 0.006, 0, h + 0.42, D / 2 - 0.061, 0xb4c4c8); m.box(0.24, 0.1, 0.16, -L * 0.34, h + 0.05, 0, 0x7a4a30); m.beam([L * 0.36, h, 0], [L * 0.36, h + 0.14, 0], 0.03, 0.02, 0xd8b9a8, 7, true); m.beam([L * 0.28, h, 0.06], [L * 0.28, h + 0.1, 0.06], 0.026, 0.026, 0x9fb0b8, 7, true);
  },
  hamper(m, L, D, h) { m.box(L, h - 0.04, D, 0, h / 2 - 0.02, 0, 0xb59a6c); for (let k = 0; k < 5; k++) m.box(L + 0.006, 0.012, D + 0.006, 0, 0.08 + k * 0.11, 0, 0x94794e); m.box(L + 0.02, 0.05, D + 0.02, 0, h - 0.025, 0, 0xc4aa7c); },
  trash(m, L, D, h) { m.box(L, h - 0.06, D, 0, h / 2 - 0.03, 0, 0xc9ccce); m.box(L + 0.01, 0.07, D + 0.01, 0, h - 0.035, 0, 0x33373a); m.box(0.12, 0.02, 0.05, 0, 0.03, -D / 2 - 0.02, 0x33373a); },
  hutch(m, L, D, h, p, glow, f) {
    const w = f.wood; m.box(L, 0.86, D, 0, 0.43, 0, w); m.box(L + 0.03, 0.03, D + 0.02, 0, 0.875, 0, dim(w, 1.1)); for (const s of [-1, 1]) leaf(m, L / 2 - 0.03, 0.62, s * L / 4, 0.42, -D / 2 - 0.006, w, -s);
    m.box(L, h - 0.9, 0.02, 0, 0.9 + (h - 0.9) / 2, D / 2 - 0.012, dim(w, 0.65)); for (const s of [-1, 1]) m.box(0.03, h - 0.9, D * 0.62, s * (L / 2 - 0.015), 0.9 + (h - 0.9) / 2, D * 0.19, w); m.box(L + 0.03, 0.05, D * 0.68, 0, h - 0.025, D * 0.17, w);
    for (let k = 0; k < 3; k++) { const y = 0.93 + k * 0.33; if (k) m.box(L - 0.05, 0.02, D * 0.58, 0, y - 0.03, D * 0.2, w); for (let i = 0; i < 4; i++) m.beam([-L * 0.36 + i * L * 0.24, y + 0.11, D / 2 - 0.05], [-L * 0.36 + i * L * 0.24, y + 0.115, D / 2 - 0.09], 0.1, 0.1, [WHITE, 0x9fb6cc, WHITE, 0xd8b98a][(i + k) % 4], 10, true); }
  },
  'kitchen-counter'(m, L, D, h, p, glow, f) {
    const c = f.cabinet, top = f.worktop, z = -D / 2 + 0.035, sink = -L * 0.22, cook = L * 0.23, stove = f.steel ? 0xb4b9bc : 0xeceae2;
    m.box(L - 0.02, h - 0.14, D - 0.06, 0, 0.1 + (h - 0.14) / 2, 0.02, c); m.box(L - 0.05, 0.1, D - 0.13, 0, 0.05, 0.04, dim(c, 0.35)); m.box(L, 0.04, D, 0, h - 0.02, 0, top); m.box(L, 0.1, 0.02, 0, h + 0.05, D / 2 - 0.012, top);
    const bays = [[-L / 2 + 0.01, sink - 0.36], [sink - 0.36, sink + 0.36], [sink + 0.36, cook - 0.38], [cook + 0.38, L / 2 - 0.01]];
    for (const [k, [a, b]] of bays.entries()) { if (b - a < 0.18) continue; const x = (a + b) / 2, two = b - a > 0.6; m.box(b - a - 0.015, 0.13, 0.016, x, h - 0.12, z, dim(c, 1.06)); if (k !== 1) m.box(0.1, 0.014, 0.024, x, h - 0.12, z - 0.016, CHROME); for (const s of two ? [-1, 1] : [0]) leaf(m, two ? (b - a) / 2 : b - a, h - 0.34, x + s * (b - a) / 4, 0.1 + (h - 0.34) / 2 + 0.03, z, c, s ? -s : 1); }
    // The sink, set in, and its tap.
    m.box(0.66, 0.008, 0.42, sink, h + 0.004, -0.02, STEEL); for (const s of [-1, 1]) m.box(0.27, 0.004, 0.32, sink + s * 0.15, h + 0.01, -0.03, 0x7c8285); m.beam([sink, h, 0.2], [sink, h + 0.25, 0.18], 0.016, 0.014, CHROME, 7); m.beam([sink, h + 0.25, 0.18], [sink, h + 0.21, 0.0], 0.014, 0.012, CHROME, 7);
    // The stove.
    m.box(0.755, h - 0.02, D + 0.01, cook, h / 2 - 0.01, 0, stove); m.box(0.755, 0.014, D, cook, h + 0.003, 0, f.steel ? 0x17191b : 0xe4e2da); m.box(0.64, 0.42, 0.014, cook, h * 0.5, -D / 2 - 0.01, 0x202428); m.box(0.6, 0.03, 0.035, cook, h * 0.78, -D / 2 - 0.03, f.steel ? 0x8f9598 : 0xd8d6ce); m.box(0.7, 0.13, 0.014, cook, 0.12, -D / 2 - 0.01, dim(stove, 0.9));
    m.box(0.755, 0.17, 0.05, cook, h + 0.09, D / 2 - 0.03, stove); m.box(0.2, 0.07, 0.006, cook, h + 0.1, D / 2 - 0.058, 0x16211a); for (const s of [-0.3, -0.2, 0.2, 0.3]) m.beam([cook + s, h + 0.1, D / 2 - 0.055], [cook + s, h + 0.1, D / 2 - 0.08], 0.022, 0.02, 0x2a2c2e, 8, true);
    for (const x of [-0.18, 0.18]) for (const zz of [-0.13, 0.12]) m.beam([cook + x, h + 0.008, zz], [cook + x, h + 0.018, zz], x * zz > 0 ? 0.1 : 0.075, x * zz > 0 ? 0.1 : 0.075, 0x26282a, 12, true);
    if (p.own) return; // home-decor.js hangs the wall cupboards and sets out the worktop
    m.surface([L / 2, h + 0.1, D / 2 - 0.004], [-1, 0, 0], [0, 1, 0], L, 0.38, 'tile', 0.6, 0xf0eee6, [0, 0, -1]);
    for (const [a, b] of [[-L / 2 + 0.01, cook - 0.385], [cook + 0.385, L / 2 - 0.01]]) {
      if (b - a < 0.28) continue;
      const n = Math.max(1, Math.round((b - a) / 0.42)), w = (b - a) / n; m.box(b - a, 0.72, 0.31, (a + b) / 2, 1.82, D / 2 - 0.165, c); m.box(b - a + 0.02, 0.05, 0.35, (a + b) / 2, 2.2, D / 2 - 0.175, dim(c, 1.05)); for (let k = 0; k < n; k++) leaf(m, w, 0.66, a + (k + 0.5) * w, 1.82, D / 2 - 0.33, c, k % 2 ? -1 : 1);
    }
    m.box(0.755, 0.4, 0.38, cook, 1.68, D / 2 - 0.2, f.steel ? 0xb4b9bc : 0xe4e2da); m.box(0.5, 0.26, 0.008, cook - 0.09, 1.69, D / 2 - 0.394, 0x1c2023); m.box(0.755, 0.3, 0.31, cook, 2.035, D / 2 - 0.165, c); glow.box(0.3, 0.006, 0.12, cook, 1.477, D / 2 - 0.22, 0xfff0cc);
    // On the worktop: a toaster, the coffee maker, a roll of paper, a jar.
    const free = (sink + 0.36 + cook - 0.38) / 2; m.box(0.27, 0.18, 0.16, -L / 2 + 0.22, h + 0.09, 0.08, f.steel ? 0xb4b9bc : 0x7a2f2b); m.box(0.2, 0.006, 0.03, -L / 2 + 0.22, h + 0.182, 0.08, DARK);
    m.box(0.18, 0.3, 0.2, free, h + 0.15, 0.12, DARK); m.beam([free, h + 0.02, 0], [free, h + 0.13, 0], 0.055, 0.045, 0x3a2418, 8, true); if (L / 2 - cook - 0.38 > 0.24) { m.beam([L / 2 - 0.13, h, 0.12], [L / 2 - 0.13, h + 0.27, 0.12], 0.055, 0.055, WHITE, 9, true); }
  },
  fridge(m, L, D, h, p, glow, f) {
    const c = f.steel ? 0xb7bcbf : 0xeceae3, z = -D / 2; m.box(L, h - 0.04, D - 0.06, 0, h / 2 + 0.02, 0.03, dim(c, 0.9)); m.box(L, 0.05, D - 0.1, 0, 0.025, 0.04, DARK);
    m.box(L - 0.012, h * 0.3, 0.05, 0, h * 0.85 - 0.01, z + 0.03, c); m.box(L - 0.012, h * 0.65, 0.05, 0, h * 0.36, z + 0.03, c); for (const [y, t] of [[h * 0.8, 0.26], [h * 0.55, 0.46]]) m.box(0.028, t, 0.045, L / 2 - 0.07, y, z - 0.015, f.steel ? 0x7d8386 : dim(c, 0.85));
    if (!p.own) for (const [x, y, w, t, tone] of [[-0.16, 1.32, 0.14, 0.19, 0xf7f3e2], [0.02, 1.36, 0.12, 0.09, 0xcfe0ec], [-0.02, 1.16, 0.1, 0.13, 0xf3d9c4], [-0.22, 1.12, 0.05, 0.05, 0xb3322a], [0.1, 1.22, 0.04, 0.04, 0xd9a22e]]) m.box(w, t, 0.004, x, y - (y > h * 0.7 ? 0 : 0.02), z + 0.002, tone);
  },
  vanity(m, L, D, h, p, glow, f) {
    const c = f.cabinet; m.box(L - 0.02, h - 0.13, D - 0.04, 0, 0.09 + (h - 0.13) / 2, 0.02, c); m.box(L - 0.06, 0.09, D - 0.12, 0, 0.045, 0.04, dim(c, 0.4)); for (const s of [-1, 1]) leaf(m, L / 2 - 0.02, h - 0.24, s * L / 4, 0.1 + (h - 0.24) / 2 + 0.02, -D / 2 + 0.024, c, -s);
    m.box(L, 0.035, D, 0, h - 0.018, 0, WHITE); m.box(L, 0.09, 0.018, 0, h + 0.045, D / 2 - 0.01, WHITE); m.beam([0, h + 0.001, -0.02], [0, h + 0.004, -0.02], 0.19, 0.19, 0xd3d8d8, 14, true); m.beam([0, h + 0.004, -0.02], [0, h + 0.006, -0.02], 0.15, 0.15, 0xb4bcbd, 14, true);
    m.beam([0, h, 0.16], [0, h + 0.14, 0.15], 0.016, 0.013, CHROME, 7); m.beam([0, h + 0.14, 0.15], [0, h + 0.11, 0.03], 0.013, 0.011, CHROME, 7); for (const s of [-1, 1]) m.beam([s * 0.09, h, 0.16], [s * 0.09, h + 0.05, 0.16], 0.016, 0.02, CHROME, 6, true);
    m.box(L * 0.86, 0.72, 0.03, 0, h + 0.52, D / 2 - 0.018, f.trim); m.box(L * 0.86 - 0.08, 0.64, 0.004, 0, h + 0.52, D / 2 - 0.036, 0xb7c7ca); m.box(L * 0.7, 0.06, 0.05, 0, h + 0.96, D / 2 - 0.03, CHROME); for (const s of [-1, 0, 1]) glow.ball(s * L * 0.25, h + 0.95, D / 2 - 0.085, 0.045, 0.045, 0.045, 0xfff1d0, 7, 4);
    if (!p.own) { m.beam([L * 0.34, h, 0.1], [L * 0.34, h + 0.12, 0.1], 0.03, 0.028, f.cloth, 7, true); m.box(0.1, 0.02, 0.07, -L * 0.34, h + 0.01, 0.08, 0xd8e6d2); }
  },
  toilet(m, L, D, h) {
    m.box(L * 0.92, h * 0.42, D * 0.26, 0, h * 0.76, D * 0.35, WHITE); m.box(L, 0.035, D * 0.29, 0, h - 0.012, D * 0.35, WHITE); m.beam([0, 0, -0.02], [0, 0.2, -0.05], 0.12, 0.13, WHITE, 10); m.beam([0, 0.2, -0.05], [0, 0.4, -0.09], 0.13, 0.2, WHITE, 14);
    m.beam([0, 0.4, -0.09], [0, 0.435, -0.09], 0.21, 0.205, 0xf7f6f1, 14, true); m.box(0.34, 0.03, 0.1, 0, 0.42, 0.12, WHITE); m.box(0.07, 0.016, 0.03, -L * 0.34, h * 0.88, D * 0.21, CHROME);
  },
  tub(m, L, D, h, p, glow, f) {
    const r = 0.07; m.box(L, h, r, 0, h / 2, -D / 2 + r / 2, WHITE); m.box(L, h, r, 0, h / 2, D / 2 - r / 2, WHITE); for (const s of [-1, 1]) m.box(r, h, D - 2 * r, s * (L - r) / 2, h / 2, 0, WHITE); m.box(L - 2 * r, 0.02, D - 2 * r, 0, 0.14, 0, 0xe0e2df);
    m.surface([L / 2, h, D / 2 - 0.004], [-1, 0, 0], [0, 1, 0], L, 1.5, 'tile', 0.6, 0xf4f3ee, [0, 0, -1]); m.beam([L * 0.42, h + 0.2, D / 2 - 0.02], [L * 0.42, h + 0.2, D / 2 - 0.14], 0.02, 0.02, CHROME, 7, true); m.beam([L * 0.42, 1.92, D / 2 - 0.02], [L * 0.42, 1.84, D / 2 - 0.2], 0.012, 0.045, CHROME, 8, true);
    // The curtain, drawn halfway along its rod.
    m.beam([-L / 2, 2.0, -D / 2 + 0.05], [L / 2, 2.0, -D / 2 + 0.05], 0.012, 0.012, CHROME, 6); const n = 9, w = L * 0.46 / n; for (let k = 0; k < n; k++) m.box(w + 0.006, 1.72, 0.022, -L / 2 + 0.02 + (k + 0.5) * w, 1.13, -D / 2 + 0.05 + (k % 2 ? 0.022 : -0.012), dim(f.cloth, k % 2 ? 1.06 : 0.92));
  },
  plant(m, L, D, h, p) { LOOKS.plant(m, L, D, h, p); },
  wardrobe: box(0x6e4b2e), 'gun-safe': box(0x2a2d30), // home-garage-view.js draws them; this is what stands inside
};
function box(hex) { return (m, L, D, h) => m.box(L - 0.02, h - 0.01, D - 0.02, 0, h / 2, 0, hex); }

/** Draw one piece of a home's furniture in its own frame; false when this file has no look for it. */
export function homeProp(m, glow, place, p, L, D, n, night) {
  const make = HOME[p.kind];
  if (!make) return false;
  const f = place.finish;
  f.night = night;
  make(m, L, D, p.h, { ...p, n: n + (place.seed & 7), own: place.own, wood: f.wood }, glow, f);
  return true;
}

/** Casings, sashes and curtains; local +z is into the room. */
export function homeWindowFrames(S) {
  const { m, panes, place, night } = S, f = place.finish, t = f.trim, sash = f.era === 'old' && t !== 0xefebe0 ? t : WHITE;
  for (const p of panes) m.within(p.x, p.z, Math.atan2(-p.fx, p.fz), () => {
    const h = p.head - p.sill, y = (p.head + p.sill) / 2, W = p.w / 2, wide = p.w > 1.5;
    for (const s of [-1, 1]) { m.box(0.09, h + 0.06, 0.18, s * (W + 0.045), y, 0, t); m.box(0.04, h, 0.05, s * (W - 0.02), y, -0.03, sash); }
    m.box(p.w + 0.24, 0.11, 0.19, 0, p.head + 0.055, 0, t); m.box(p.w + 0.26, 0.035, 0.25, 0, p.sill - 0.012, 0.03, t); m.box(p.w + 0.18, 0.08, 0.17, 0, p.sill - 0.07, 0, t);
    m.box(p.w, 0.045, 0.05, 0, p.head - 0.022, -0.03, sash); m.box(p.w, 0.055, 0.05, 0, p.sill + 0.025, -0.03, sash);
    if (wide) for (const s of [-1, 1]) m.box(0.06, h, 0.06, s * W * 0.5, y, -0.03, sash); else m.box(p.w, 0.04, 0.055, 0, y, -0.03, sash);
    if (p.room === 'bath') { m.quad([-W, p.sill, -0.06], [W, p.sill, -0.06], [W, p.head, -0.06], [-W, p.head, -0.06], dim(0xe4ecee, 0.18 + 0.82 * (1 - night)), [0, 0, 1]); return; }
    // Curtains on a rod; a short valance over the kitchen's. A bedroom's are half drawn, everybody's are after dark.
    const c = p.room === 'living' ? f.cloth : p.room === 'kitchen' ? f.rug : [f.cloth, 0xe9e4d6, 0x9fb0b8][(p.at + place.seed) % 3], pleats = (x0, x1, y0, y1) => { const n = Math.max(3, Math.round((x1 - x0) / 0.075)), w = (x1 - x0) / n; for (let k = 0; k < n; k++) m.box(w + 0.004, y1 - y0, 0.02, x0 + (k + 0.5) * w, (y0 + y1) / 2, 0.125 + (k % 2 ? 0.018 : 0), dim(c, k % 2 ? 1.04 : 0.9)); };
    m.beam([-W - 0.2, p.head + 0.13, 0.13], [W + 0.2, p.head + 0.13, 0.13], 0.011, 0.011, f.era === 'redone' ? 0x2b2c2e : 0xa98a4c, 6);
    if (p.room === 'kitchen') { pleats(-W - 0.1, W + 0.1, p.head - 0.26, p.head + 0.12); return; }
    const shut = night > 0.6 ? 0.62 : p.room === 'bed' ? 0.3 : 0.16, low = p.room === 'living' ? p.sill - 0.32 : p.sill - 0.18;
    for (const s of [-1, 1]) { const a = s * (W + 0.16), b = s * (W - p.w * shut * 0.5); pleats(Math.min(a, b), Math.max(a, b), low, p.head + 0.12); }
  });
}

/** The front door: a panelled leaf with a light in it. Local +z is into the house. */
export function homeDoor(S, w, tall) {
  const { m, night, place } = S, c = place.finish.door, t = place.finish.trim;
  for (const s of [-1, 1]) m.box(0.1, tall, 0.19, s * (w - 0.05), tall / 2, 0, t); m.box(2 * w + 0.06, 0.12, 0.2, 0, tall + 0.03, 0, t);
  m.box(2 * w - 0.2, tall - 0.03, 0.045, 0, (tall - 0.03) / 2, -0.01, c);
  for (const s of [-1, 1]) { m.box(w * 0.62, 0.62, 0.012, s * w * 0.4, 0.5, 0.017, dim(c, 0.86)); m.box(w * 0.5, 0.52, 0.012, s * w * 0.4, 0.5, 0.022, dim(c, 1.06)); m.box(w * 0.62, 0.36, 0.012, s * w * 0.4, 1.12, 0.017, dim(c, 0.86)); m.box(w * 0.5, 0.26, 0.012, s * w * 0.4, 1.12, 0.022, dim(c, 1.06)); }
  m.box(w * 1.36, 0.42, 0.014, 0, 1.66, 0.017, dim(c, 0.8)); for (let k = 0; k < 4; k++) m.box(w * 0.3, 0.36, 0.01, (k - 1.5) * w * 0.33, 1.66, 0.023, dim(0xdbe8ee, 0.12 + 0.88 * (1 - night)));
  m.ball(w - 0.2, 1.0, 0.06, 0.03, 0.03, 0.03, 0xb9964c, 8, 5); m.beam([w - 0.2, 1.14, 0.01], [w - 0.2, 1.14, 0.045], 0.024, 0.022, 0xb9964c, 8, true);
}

/** Rugs, pictures, a kitchen clock, hooks with coats by the door. The owner's own things take their place in an owned home. */
export function dressHome(S) {
  const { m, print, rooms, props, doors, exit, panes, place } = S, f = place.finish, T = 0.075;
  const cover = (r, w, d) => { const flat = r.w >= r.d, u = Math.min(w, (flat ? r.w : r.d) - 1.1), v = Math.min(d, (flat ? r.d : r.w) - 0.9); if (u > 1 && v > 0.7) m.within(r.x, r.z, flat ? 0 : Math.PI / 2, () => m.face(0, 0.007, 0, u, v, rug(print), 'u', f.rug)); };
  for (const r of rooms) if (/living|flat/.test(r.name)) cover(r, 2.7, 1.9); else if (/bed/.test(r.name) && f.bed[1] !== 'carpet') cover(r, 2.0, 1.4);
  if (place.own) return;
  let n = place.seed >>> 2;
  for (const r of rooms) {
    if (/bath/.test(r.name)) continue;
    const X = r.w / 2, Z = r.d / 2;
    for (const [flat, side] of [[true, 1], [false, -1], [false, 1], [true, -1]]) {
      const len = flat ? r.w : r.d, edge = (flat ? r.z : r.x) + side * (flat ? Z : X), mid = flat ? r.x : r.z, rot = flat ? (side > 0 ? 0 : Math.PI) : -side * Math.PI / 2;
      const clear = (u, half, low) => Math.abs(u) + half < len / 2 - 0.2 && !props.some((p) => (p.kind === 'kitchen-counter' ? 2.2 : p.kind === 'dresser' ? 1.8 : p.kind === 'bed' ? 1.12 : p.kind === 'tv' ? 1.3 : p.h) > low && Math.abs((flat ? p.z : p.x) - edge) < (flat ? p.d : p.w) / 2 + 0.3 && Math.abs((flat ? p.x : p.z) - mid - u) < (flat ? p.w : p.d) / 2 + half)
        && !doors.some((d) => Math.abs((flat ? d.z : d.x) - edge) < 0.15 && Math.abs((flat ? d.x : d.z) - mid - u) < half + 0.75) && !panes.some((p) => Math.abs((flat ? p.z : p.x) - edge) < 0.1 && Math.abs((flat ? p.x : p.z) - mid - u) < half + p.w / 2 + 0.24);
      const hang = (u, y, wide, high, uv) => { const at = edge - side * (T + 0.012); m.within(flat ? mid + u : at, flat ? at : mid + u, rot, () => { m.box(wide + 0.03, high + 0.03, 0.018, 0, y, 0.006, 0x3a2a1e); m.face(0, y, -0.008, wide, high, uv); }); };
      if (/kitchen/.test(r.name)) { if (flat && clear(0, 0.2, 1.7)) hang(0, 1.95, 0.3, 0.3, print.clock()); continue; }
      const sofa = props.find((p) => p.kind === 'sofa' && Math.abs((flat ? p.z : p.x) - edge) < 0.9 && Math.abs((flat ? p.x : p.z) - mid) < len / 2 && Math.abs((flat ? p.x : p.z) - mid) < 4), over = sofa ? (flat ? sofa.x : sofa.z) - mid : null;
      const spots = over !== null ? [[over - 0.55, 0.62], [over + 0.55, 0.62]] : len > 4.4 ? [[-len * 0.22, 0.62], [len * 0.22, 0.5]] : [[0, 0.7]];
      for (const [u, wide] of spots) for (const o of [0, 0.45, -0.45]) if (clear(u + o, wide / 2 + 0.03, 1.2)) { hang(u + o, 1.58, wide, wide * 0.78, print.picture([0, 1, 2, 4, 6, 7][n++ % 6])); break; }
    }
  }
  // Hooks beside the front door.
  const room = rooms.find((r) => Math.abs(exit.x - r.x) < r.w / 2 && Math.abs(r.z - r.d / 2 - exit.z) < 0.2);
  for (const s of [1, -1]) {
    const x = exit.x + s * 1.02;
    if (!room || Math.abs(x - room.x) > room.w / 2 - 0.35 || panes.some((p) => Math.abs(p.z - exit.z) < 0.1 && Math.abs(p.x - x) < p.w / 2 + 0.45) || props.some((p) => p.h > 1 && Math.abs(p.x - x) < p.w / 2 + 0.3 && Math.abs(p.z - exit.z) < p.d / 2 + 0.35)) continue;
    m.box(0.62, 0.09, 0.022, x, 1.7, exit.z + T + 0.012, f.wood); for (const [o, c, l] of [[-0.18, f.chair, 0.82], [0.03, 0x39465a, 0.7], [0.2, f.cloth, 0.3]]) { m.beam([x + o, 1.7, exit.z + T + 0.02], [x + o, 1.68, exit.z + T + 0.075], 0.008, 0.008, 0xa98a4c, 5); m.box(l > 0.5 ? 0.24 : 0.1, l, 0.09, x + o, 1.68 - l / 2, exit.z + T + 0.075, c); }
    for (const o of [-0.16, -0.04, 0.14, 0.25]) m.box(0.09, 0.07, 0.27, x + o, 0.035, exit.z + T + 0.2, o > 0 ? 0x4a3a2c : DARK);
    break;
  }
}

/** Lamplight is warmer than day: `k` 0 by day, 1 at night. */
export function warm(m, k) {
  if (!(k > 0.05)) return;
  const { c } = m, r = 1 + 0.05 * k, g = 1 - 0.05 * k, b = 1 - 0.2 * k;
  for (let i = 0; i < c.length; i += 3) { c[i] *= r; c[i + 1] *= g; c[i + 2] *= b; }
}
