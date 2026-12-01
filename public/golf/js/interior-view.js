// Interior meshes from an interiors.js layout: floors, walls, door frames and props, merged by material.
import * as THREE from 'three';
import { Mesher } from './vehicles-view.js';

const WALL_H = 2.6;
const WALL_T = 0.15; // matches interiors.js INTERIOR.wall, so walls look as thick as they collide
const DOOR_H = 2.1;

const _c = new THREE.Color();
/** sRGB hex to a linear [r, g, b] shade. */
function hex(h) { _c.setHex(h); return [_c.r, _c.g, _c.b]; }
const scale = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

const WOOD = hex(0x9a6b45);
const DARK_WOOD = hex(0x5a3a26);
const WHITE = hex(0xe9e6df);
const METAL = hex(0x8a9096);
const BLACKISH = hex(0x1b1d21);
const FABRICS = [0x5b6f8a, 0x8a5b4f, 0x6d7a55, 0x7d7268, 0x4f5f66, 0x9a8466].map(hex);
const BOOKS = [0xb5473a, 0x3f6aa0, 0xd8b44a, 0x4f8a5b, 0xe6e1d3, 0x6b4a7a].map(hex);
const HOUSE_WALLS = [0xe8dfcf, 0xe4dbc8, 0xcfd9d7, 0xdadcc8, 0xe5d2c5, 0xd5dae1];
const OAK_KITCHEN = [0xa77b4c, 0x615b4e];
const PAINTED_KITCHEN = [0xe4e2d9, 0x535758];
const BLUE_LIVING_ROOM = { seating: 0x4d5158, rug: 0x576b82 };
const RANCH_FINISH = {
  walls: [0xe8e0ce, 0xd5d9cf, 0xe8d8c7], floors: { living: [0xa98765, 'board'], kitchen: [0xd8cbb5, 'tile'] },
  kitchen: OAK_KITCHEN,
};
const HOUSE_FINISHES = {
  ranch: RANCH_FINISH,
  'raised-ranch': RANCH_FINISH,
  'split-level': {
    walls: [0xe2d7c7, 0xd9d9ca, 0xd4dbe0], floors: { living: [0xb4a494, 'plain'], hall: [0x9d7855, 'board'] },
    kitchen: PAINTED_KITCHEN, ...BLUE_LIVING_ROOM,
  },
  bungalow: {
    walls: [0xeddfd0, 0xe0d6b5, 0xcbd9d7], floors: { living: [0x996b4c, 'board'], hall: [0x996b4c, 'board'], kitchen: [0xd6cdba, 'tile'] },
    kitchen: OAK_KITCHEN,
  },
  'two-storey': {
    walls: [0xe8e1d9, 0xd9dce0, 0xe1d5ca], floors: { living: [0xb28a61, 'board'], hall: [0xb28a61, 'board'], bed: [0xc4b6a5, 'plain'] },
    kitchen: PAINTED_KITCHEN, ...BLUE_LIVING_ROOM,
  },
};
const BASIN = hex(0xb8c6ca);
const STONE = hex(0xa5a39a);

/** Floor finishes by room name: [colour, pattern] with pattern 'tile', 'board' or 'plain'. */
const FLOORS = [
  ['gymnasium', 0xc59b67, 'board'], ['bakery', 0xcac0a9, 'tile'], ['floral', 0x9cafa0, 'tile'],
  ['fitness', 0x68737a, 'plain'], ['shoe shop', 0xb99e83, 'board'],
  ['lanes', 0xa77b4c, 'board'], ['auditorium', 0x454354, 'plain'], ['gallery', 0xb49272, 'board'],
  ['wash', 0xc1d4cd, 'tile'], ['cafe', 0xad8a68, 'board'], ['diner', 0xcbb7a4, 'tile'], ['service bay', 0x999e9f, 'plain'],
  ['kitchen', 0xd9d4c8, 'tile'], ['bath', 0xc9d3d8, 'tile'], ['locker', 0xb9bec2, 'tile'],
  ['bed', 0xc2b49c, 'plain'], ['office', 0x8e98a3, 'plain'], ['flat', 0xb38a62, 'board'],
  ['living', 0xa9784d, 'board'], ['dining', 0x9c6f48, 'board'], ['bar', 0x6e4b33, 'board'],
  ['hall', 0xa47a52, 'board'], ['corridor', 0xa8a39a, 'plain'], ['lobby', 0xcfc9bd, 'tile'],
  ['shop', 0xd0ccc4, 'tile'], ['store', 0xd0ccc4, 'tile'], ['garage', 0x9d9b95, 'plain'],
  ['shed', 0x8f8b80, 'plain'], ['floor', 0xa9a7a1, 'plain'], ['back', 0x9a9892, 'plain'],
];

const WALLS = { house: 0xe8dfcf, apartments: 0xe3dccd, clubhouse: 0xd9dcc8, commercial: 0xe4e4e0, industrial: 0xc9ccce, civic: 0xe0ddd2, garage: 0xcfcbc2, shed: 0xc4b9a6 };

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function floorFor(name = '', finish) {
  const n = name.toLowerCase();
  const hit = FLOORS.find(([k]) => n.includes(k));
  if (hit) {
    const [colour, pattern] = finish?.floors[hit[0]] ?? hit.slice(1);
    return { colour: hex(colour), pattern };
  }
  const h = hashString(n);
  return { colour: scale(hex(0xb0a898), 0.85 + (h % 7) * 0.03), pattern: 'plain' };
}

/** A subdivided rectangle from corner a along edges u and v (so baked light varies across it). */
function panel(m, a, u, v, shade, want, cell = 1, pattern = null) {
  const lu = Math.hypot(...u), lv = Math.hypot(...v);
  const [cu, cv] = Array.isArray(cell) ? cell : [cell, cell];
  const nu = Math.max(1, Math.ceil(lu / cu)), nv = Math.max(1, Math.ceil(lv / cv));
  const at = (i, j) => [a[0] + (u[0] * i) / nu + (v[0] * j) / nv, a[1] + (u[1] * i) / nu + (v[1] * j) / nv, a[2] + (u[2] * i) / nu + (v[2] * j) / nv];
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const s = pattern ? pattern(i, j, shade) : shade;
      m.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), s, want);
    }
  }
}

/** A wall slab from (x1, z1) to (x2, z2), extended by half its thickness at each end. */
function wall(m, x1, z1, x2, z2, y0, y1, shade, top) {
  const len = Math.hypot(x2 - x1, z2 - z1);
  if (len < 1e-3) return;
  const tx = (x2 - x1) / len, tz = (z2 - z1) / len;
  const nx = -tz, nz = tx;
  const e = WALL_T / 2;
  const ax = x1 - tx * e, az = z1 - tz * e;
  const L = len + WALL_T;
  const h = y1 - y0;
  for (const s of [-1, 1]) {
    const ox = nx * e * s, oz = nz * e * s;
    panel(m, [ax + ox, y0, az + oz], [tx * L, 0, tz * L], [0, h, 0], shade, [nx * s, 0, nz * s], 0.9);
  }
  for (const [px, pz, d] of [[ax, az, -1], [ax + tx * L, az + tz * L, 1]]) {
    m.quad([px - nx * e, y0, pz - nz * e], [px + nx * e, y0, pz + nz * e], [px + nx * e, y1, pz + nz * e], [px - nx * e, y1, pz - nz * e], shade, [tx * d, 0, tz * d]);
  }
  m.quad([ax - nx * e, y1, az - nz * e], [ax + nx * e, y1, az + nz * e], [ax + nx * e + tx * L, y1, az + nz * e + tz * L], [ax - nx * e + tx * L, y1, az - nz * e + tz * L], top, [0, 1, 0]);
  if (y0 < 0.01) {
    // Skirting board, a touch proud of the wall.
    m.geometry(new THREE.BoxGeometry(L, 0.1, WALL_T + 0.02), scale(shade, 0.7),
      new THREE.Matrix4().makeRotationY(-Math.atan2(tz, tx)).setPosition(ax + (tx * L) / 2, 0.05, az + (tz * L) / 2));
  }
}

/** Props in their own frame: length along X, depth along Z, front facing -Z, floor at y = 0. */
const PROPS = {
  sofa(m, L, D, h, v, finish) {
    const f = finish?.seating ? hex(finish.seating) : FABRICS[v % FABRICS.length];
    const arm = Math.min(0.2, L * 0.12);
    m.box(L, 0.4, D, 0, 0.2, 0, scale(f, 0.85));
    m.box(L, h - 0.18, 0.22, 0, 0.18 + (h - 0.18) / 2, D / 2 - 0.11, f);
    for (const s of [-1, 1]) m.box(arm, 0.62, D, s * (L / 2 - arm / 2), 0.31, 0, scale(f, 0.9));
    const seats = L > 1.5 ? 2 : 1;
    const sw = (L - 2 * arm) / seats;
    for (let k = 0; k < seats; k++) m.box(sw - 0.03, 0.12, D - 0.26, -L / 2 + arm + sw * (k + 0.5), 0.46, -0.11, scale(f, 1.08));
  },
  table(m, L, D, h, v) {
    const w = v % 2 ? WOOD : DARK_WOOD;
    m.box(L, 0.05, D, 0, h - 0.025, 0, w);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(0.06, h - 0.05, 0.06, sx * (L / 2 - 0.07), (h - 0.05) / 2, sz * (D / 2 - 0.07), scale(w, 0.8));
  },
  bed(m, L, D, h, v) {
    const f = FABRICS[(v + 2) % FABRICS.length];
    m.box(L, 0.3, D, 0, 0.15, 0, DARK_WOOD);
    m.box(L - 0.06, h - 0.3, D - 0.1, 0, 0.3 + (h - 0.3) / 2, 0.02, WHITE);
    m.box(L, h + 0.45, 0.07, 0, (h + 0.45) / 2, D / 2 - 0.035, DARK_WOOD);
    m.box(L - 0.02, 0.07, D * 0.62, 0, h + 0.02, -D / 2 + D * 0.31 + 0.02, f);
    const pw = L > 1.2 ? (L - 0.3) / 2 : L - 0.2;
    for (let k = 0; k < (L > 1.2 ? 2 : 1); k++) m.box(pw, 0.1, 0.38, L > 1.2 ? (k ? 1 : -1) * (pw / 2 + 0.05) : 0, h + 0.04, D / 2 - 0.3, scale(WHITE, 1.05));
  },
  counter(m, L, D, h) {
    m.box(L, h - 0.04, D - 0.04, 0, (h - 0.04) / 2, 0.02, WHITE);
    m.box(L, 0.04, D, 0, h - 0.02, 0, hex(0x5d5d5a));
    for (let x = -L / 2 + 0.3; x < L / 2 - 0.1; x += 0.6) m.box(0.012, h - 0.18, 0.01, x + 0.3, (h - 0.04) / 2, -D / 2 + 0.035, scale(WHITE, 0.6));
  },
  'kitchen-counter'(m, L, D, h, v, finish) {
    const cabinet = finish?.kitchen ? hex(finish.kitchen[0]) : [WHITE, WOOD, hex(0x60736b)][v % 3];
    const worktop = finish?.kitchen ? hex(finish.kitchen[1]) : v % 2 ? STONE : hex(0x524d48);
    m.box(L - 0.04, h - 0.12, D - 0.045, 0, (h - 0.04) / 2 + 0.04, 0.012, cabinet);
    m.box(L, 0.045, D, 0, h - 0.0225, 0, worktop);
    m.box(L - 0.035, 0.09, D - 0.13, 0, 0.045, 0.035, scale(cabinet, 0.64));
    for (const x of [-0.75, -0.25, 0.25, 0.75]) {
      m.box(L / 4 - 0.02, h - 0.2, 0.018, x * L / 2, (h - 0.04) / 2 + 0.032, -D / 2 + 0.026, scale(cabinet, 0.93));
      m.box(Math.min(0.18, L / 9), 0.022, 0.026, x * L / 2, h - 0.14, -D / 2 + 0.008, METAL);
    }
    const sink = -L * 0.22;
    m.box(0.53, 0.012, 0.34, sink, h + 0.006, -0.02, METAL);
    m.box(0.435, 0.013, 0.245, sink, h + 0.009, -0.02, BASIN);
    m.beam([sink, h, 0.16], [sink, h + 0.145, 0.16], 0.019, 0.019, METAL, 8);
    m.beam([sink, h + 0.145, 0.16], [sink, h + 0.145, 0.055], 0.019, 0.015, METAL, 8);
    const cooktop = L * 0.23;
    m.box(0.55, 0.012, 0.44, cooktop, h + 0.006, 0, BLACKISH);
    for (const x of [-0.135, 0.135]) for (const z of [-0.11, 0.1]) {
      m.beam([cooktop + x, h + 0.01, z], [cooktop + x, h + 0.018, z], 0.079, 0.079, scale(METAL, 0.44), 10);
    }
  },
  vanity(m, L, D, h, v) {
    const cabinet = v % 2 ? WHITE : WOOD;
    m.box(L - 0.05, h - 0.05, D - 0.035, 0, (h - 0.05) / 2, 0.012, cabinet);
    m.box(L, 0.045, D, 0, h - 0.0225, 0, WHITE);
    m.box(L * 0.54, 0.009, D * 0.55, 0, h + 0.004, -0.035, BASIN);
    m.beam([0, h, D * 0.3], [0, h + 0.13, D * 0.3], 0.017, 0.017, METAL, 8);
    m.beam([0, h + 0.13, D * 0.3], [0, h + 0.13, D * 0.14], 0.017, 0.015, METAL, 8);
    m.box(L * 0.83, 0.58, 0.045, 0, h + 0.46, D / 2 - 0.024, DARK_WOOD);
    m.box(L * 0.75, 0.51, 0.008, 0, h + 0.46, D / 2 - 0.05, hex(0xa4c3c6));
    for (const x of [-L / 4, L / 4]) m.box(0.118, 0.022, 0.025, x, h - 0.16, -D / 2, METAL);
  },
  toilet(m, L, D, h) {
    m.box(L * 0.94, h * 0.65, D * 0.32, 0, h * 0.65, D * 0.32, WHITE);
    m.box(L * 0.99, 0.042, D * 0.34, 0, h - 0.019, D * 0.32, WHITE);
    m.beam([0, 0, -D * 0.13], [0, h * 0.55, -D * 0.13], L * 0.32, L * 0.49, WHITE, 12);
    m.beam([0, h * 0.54, -D * 0.13], [0, h * 0.59, -D * 0.13], L * 0.49, L * 0.49, WHITE, 12);
    m.beam([0, h * 0.585, -D * 0.13], [0, h * 0.595, -D * 0.13], L * 0.32, L * 0.3, BASIN, 12);
    m.box(0.055, 0.017, 0.025, L / 3, h * 0.87, D * 0.15, METAL);
  },
  tub(m, L, D, h) {
    const rim = 0.065;
    m.box(L, h * 0.32, D, 0, h * 0.16, 0, WHITE);
    for (const side of [-1, 1]) {
      m.box(L, h, rim, 0, h / 2, side * (D - rim) / 2, WHITE);
      m.box(rim, h, D - 2 * rim, side * (L - rim) / 2, h / 2, 0, WHITE);
    }
    m.box(L - 2 * rim, 0.01, D - 2 * rim, 0, h * 0.32 + 0.005, 0, scale(WHITE, 0.77));
    m.beam([L * 0.4, h * 0.32, 0], [L * 0.4, h * 0.34, 0], 0.026, 0.026, METAL, 8);
    m.beam([L * 0.42, h, D * 0.4], [L * 0.42, h + 0.17, D * 0.4], 0.02, 0.02, METAL, 8);
    m.beam([L * 0.42, h + 0.17, D * 0.4], [L * 0.42, h + 0.17, D * 0.25], 0.02, 0.016, METAL, 8);
  },
  nightstand(m, L, D, h, v) {
    const w = v % 2 ? WOOD : scale(WHITE, 0.84);
    m.box(L, h - 0.06, D, 0, h / 2 + 0.03, 0, w);
    for (const y of [h * 0.36, h * 0.72]) {
      m.box(L - 0.035, h * 0.33, 0.018, 0, y, -D / 2 + 0.006, scale(w, 0.9));
      m.box(L * 0.24, 0.026, 0.024, 0, y, -D / 2 - 0.006, METAL);
    }
    m.beam([0, h, 0.056], [0, h + 0.24, 0.056], 0.038, 0.025, DARK_WOOD, 8);
    m.beam([0, h + 0.20, 0.056], [0, h + 0.38, 0.056], 0.129, 0.082, hex(0xe5d2a0), 10);
  },
  shelf(m, L, D, h, v) {
    m.box(L, h, 0.03, 0, h / 2, D / 2 - 0.015, scale(WOOD, 0.75));
    for (const s of [-1, 1]) m.box(0.03, h, D, s * (L / 2 - 0.015), h / 2, 0, WOOD);
    const levels = Math.max(2, Math.round(h / 0.42));
    for (let k = 0; k <= levels; k++) {
      const y = 0.04 + ((h - 0.06) * k) / levels;
      m.box(L - 0.06, 0.025, D - 0.03, 0, y, 0, WOOD);
      if (k === levels) continue;
      // Books or boxes standing on the shelf.
      let x = -L / 2 + 0.06;
      let n = v * 7 + k * 13;
      while (x < L / 2 - 0.12) {
        const w = 0.05 + ((n * 37) % 5) * 0.02;
        const bh = Math.min((h - 0.06) / levels - 0.06, 0.18 + ((n * 17) % 4) * 0.04);
        if ((n * 11) % 9 !== 0) m.box(w - 0.01, bh, D * 0.7, x + w / 2, y + 0.0125 + bh / 2, 0.02, BOOKS[n % BOOKS.length]);
        x += w;
        n++;
      }
    }
  },
  chair(m, L, D, h, v) {
    const w = v % 2 ? WOOD : DARK_WOOD;
    const seat = Math.min(0.46, h);
    m.box(L, 0.05, D, 0, seat - 0.025, 0, w);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(0.04, seat - 0.05, 0.04, sx * (L / 2 - 0.04), (seat - 0.05) / 2, sz * (D / 2 - 0.04), scale(w, 0.8));
    if (h > seat + 0.15) m.box(L, h - seat, 0.04, 0, seat + (h - seat) / 2, D / 2 - 0.02, w);
  },
  tv(m, L, D, h) {
    const stand = Math.min(0.45, h * 0.45);
    m.box(L, stand, D, 0, stand / 2, 0, DARK_WOOD);
    const sh = Math.max(0.2, h - stand - 0.05);
    m.box(L * 0.92, sh, 0.05, 0, stand + 0.05 + sh / 2, D / 2 - 0.08, BLACKISH);
    m.box(L * 0.86, sh * 0.86, 0.01, 0, stand + 0.05 + sh / 2, D / 2 - 0.11, hex(0x223042));
  },
  fridge(m, L, D, h) {
    const c = hex(0xdfe2e4);
    m.box(L, h, D, 0, h / 2, 0, c);
    m.box(L + 0.004, 0.012, 0.02, 0, h * 0.66, -D / 2, scale(c, 0.5));
    for (const y of [h * 0.82, h * 0.42]) m.box(0.025, 0.3, 0.04, L / 2 - 0.08, y, -D / 2 - 0.02, METAL);
  },
  rack(m, L, D, h, v) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(0.05, h, 0.05, sx * (L / 2 - 0.025), h / 2, sz * (D / 2 - 0.025), hex(0x3f6fa8));
    const levels = Math.max(2, Math.round(h / 0.6));
    for (let k = 0; k <= levels; k++) {
      const y = 0.1 + ((h - 0.12) * k) / levels;
      m.box(L, 0.03, D, 0, y, 0, METAL);
      if (k === levels) continue;
      let n = v + k * 5;
      for (let x = -L / 2 + 0.1; x < L / 2 - 0.4; x += 0.55) {
        if (n++ % 4 === 3) continue;
        const bh = Math.min(0.35, (h - 0.12) / levels - 0.08);
        m.box(0.45, bh, D * 0.8, x + 0.25, y + 0.015 + bh / 2, 0, hex(n % 2 ? 0xa98457 : 0x93714b));
      }
    }
  },
  'bowling-lane'(m, L, D) {
    m.box(L, .10, D, 0, .05, 0, hex(0xcc9b5b));
    for (const side of [-1, 1]) m.box(.10, .052, D, side * (L / 2 - .05), .112, 0, DARK_WOOD);
    m.box(L - .22, .009, .035, 0, .107, -D / 2 + .6, DARK_WOOD);
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i <= row; i++) {
        const x = .18 * (i - row / 2), z = D / 2 - 1.05 + row * .19;
        m.beam([x,.105,z], [x,.26,z], .049, .063, WHITE, 6);
        m.beam([x,.26,z], [x,.37,z], .063, .031, WHITE, 6);
        m.beam([x,.37,z], [x,.405,z], .032, .033, hex(0xb54443), 6);
        m.beam([x,.405,z], [x,.45,z], .034, .025, WHITE, 6);
      }
    }
  },
  'arcade-cabinet'(m, L, D, h, v) {
    const paint = v % 2 ? hex(0x386c70) : hex(0x915768);
    m.box(L, h * .46, D * .93, 0, h * .23, 0, paint);
    m.box(L * .94, h * .43, D * .64, 0, h * .67, D * .10, BLACKISH);
    m.box(L * .76, h * .26, .025, 0, h * .68, -D * .23, hex(0x67b5b1));
    m.box(L, h * .11, D * .80, 0, h * .94, D * .05, paint);
    m.box(L, .075, D * .47, 0, h * .48, -D * .24, DARK_WOOD);
    m.box(.06, .09, .06, -L * .22, h * .48 + .08, -D * .33, METAL);
    m.box(.085, .025, .085, L * .22, h * .48 + .05, -D * .33, hex(0xe4a447));
  },
  screen(m, L, D, h) {
    m.box(L, h, D, 0, h / 2, 0, BLACKISH);
    m.box(L * .94, h * .74, .035, 0, h * .55, -D / 2, hex(0xc3d7d8));
  },
  'seat-row'(m, L, D, h) {
    const seats = Math.max(1, Math.floor(L / .61)), spacing = L / seats;
    const fabric = hex(0x884654);
    m.box(L - .12, .24, D * .5, 0, .25, 0, BLACKISH);
    for (let i = 0; i < seats; i++) {
      const x = -L / 2 + spacing * (i + .5);
      m.box(spacing - .08, .14, D * .85, x, .45, 0, fabric);
      m.box(spacing - .07, h - .44, .12, x, .44 + (h - .44) / 2, D / 2 - .06, fabric);
      m.box(.06, .08, D * .63, x + spacing / 2 - .04, .62, 0, BLACKISH);
    }
  },
  'display-case'(m, L, D, h, v) {
    m.box(L, .69, D, 0, .345, 0, DARK_WOOD);
    m.box(L, .045, D, 0, .714, 0, hex(0xcabf9c));
    for (const x of [-1, 1]) for (const z of [-1, 1]) m.box(.035, h - .74, .035, x * (L / 2 - .03), (h + .74) / 2, z * (D / 2 - .03), METAL);
    m.box(L, .035, D, 0, h, 0, hex(0xa9c3bc));
    // Miniature rolling stock on a rail plinth, an original nod to the local museum's railroad exhibit.
    m.box(L * .72, .04, .2, 0, .76, 0, BLACKISH);
    for (const x of [-.22, .17]) {
      m.box(L * .3, .17, .16, L * x, .88, 0, v % 2 ? hex(0x45635a) : hex(0x925146));
      m.box(L * .34, .035, .19, L * x, .982, 0, BLACKISH);
    }
  },
  washer(m, L, D, h) {
    for (const k of [-1, 0, 1]) {
      const x = k * L / 3;
      m.box(L / 3 - .025, h, D, x, h / 2, 0, WHITE);
      m.beam([x,h * .50,-D / 2], [x,h * .50,-D / 2 - .03], .25, .24, METAL, 14);
      m.beam([x,h * .50,-D / 2 - .03], [x,h * .50,-D / 2 - .046], .185, .185, hex(0x3a5260), 14);
      m.box(.30, .075, .017, x, h * .84, -D / 2, BLACKISH);
    }
  },
  booth(m, L, D, h) {
    const seat = hex(0x8b453b);
    for (const side of [-1, 1]) {
      m.box(L, .44, .32, 0, .22, side * (D / 2 - .16), seat);
      m.box(L, h - .4, .12, 0, .4 + (h - .4) / 2, side * (D / 2 - .06), seat);
    }
    m.box(.12, .7, .14, 0, .35, 0, METAL);
    m.box(L * .82, .07, D * .38, 0, .735, 0, hex(0xd9b58e));
  },
  fireplace(m,L,D,h){
    m.box(L,h,D,0,h/2,0,STONE);m.box(L*.62,h*.63,.035,0,h*.38,-D/2,BLACKISH);
    m.box(L*.93,.09,D,0,h*.93,0,DARK_WOOD);
    for(let i=0;i<5;i++){
      const x=(i-2)*L*.087, top=h*(i%2?.43:.55);
      m.beam([x,h*.15,-D*.57],[x+.03,top,-D*.57],.07,.012,hex(i%2?0xe48635:0xe5bb5b),6);
    }
  },
  'pool-table'(m, L, D, h) {
    m.box(L,.15,D,0,h-.075,0,DARK_WOOD); m.box(L-.13,.025,D-.13,0,h,0,hex(0x316e61));
    for(const x of [-1,1]) for(const z of [-1,1]) m.box(.12,h-.15,.12,x*L*.39,(h-.15)/2,z*D*.35,DARK_WOOD);
    for(let i=0;i<6;i++) m.box(.06,.045,.055,(i%3-1)*.08,h+.035,Math.floor(i/3)*.07,BOOKS[i]);
  },
  'bakery-case'(m,L,D,h) {
    m.box(L,h*.48,D,0,h*.24,0,WOOD);
    for(const y of [h*.5,h*.75,h*.99]) m.box(L,.035,D,0,y,0,METAL);
    for(const x of [-1,1]) for(const z of [-1,1]) m.box(.04,h*.51,.04,x*(L/2-.02),h*.75,z*(D/2-.02),METAL);
    for(let i=0;i<6;i++) for(const y of [.53,.78]) m.box(.22,.09,.19,(i-2.5)*L/7,h*y+.035,0,i%2?hex(0xc77e40):hex(0xe8b971));
  },
  'flower-stand'(m,L,D,h) {
    m.box(L,.07,D,0,h*.33,0,WOOD); m.box(L*.82,h*.32,D*.76,0,h*.16,0,DARK_WOOD);
    for(let i=0;i<4;i++){const x=(i-1.5)*L/4.6;
      m.beam([x,h*.36,0],[x,h*.58,0],.09,.14,METAL,7);
      for(const side of [-1,0,1]){const xx=x+side*.075, top=h*(side===0?.97:.84);
        m.beam([x,h*.52,0],[xx,top,0],.014,.014,hex(0x46704c),5);
        m.beam([xx,top,0],[xx,top+.055,0],.063,.04,BOOKS[(i+2)%6],6);}
    }
  },
  'weight-rack'(m,L,D,h){
    m.box(L,h*.13,D,0,h*.07,0,BLACKISH);
    for(const side of [-1,1]) m.box(.07,h,.10,side*L*.44,h*.5,D*.22,METAL);
    for(const y of [h*.47,h*.84]){m.box(L,.05,D*.69,0,y,0,METAL);
      for(let i=0;i<5;i++){const x=(i-2)*L*.17;
        m.beam([x,y+.13,-.16],[x,y+.13,.16],.028,.028,METAL,6);
        for(const z of [-.13,.13])m.beam([x,y+.13,z-.04],[x,y+.13,z+.04],.09,.09,BLACKISH,8);}
    }
  },
  'basketball-hoop'(m,L,D,h){
    m.box(.09,h,.1,0,h/2,D*.32,METAL);m.box(L,h*.32,.06,0,h*.82,D*.25,WHITE);
    m.box(L*.38,.035,.04,0,h*.77,D*.19,hex(0xb24f32));
    for(let i=0;i<10;i++){const a=i*Math.PI/5,b=(i+1)*Math.PI/5;
      m.beam([.24*Math.cos(a),h*.71,-.12+.24*Math.sin(a)],[.24*Math.cos(b),h*.71,-.12+.24*Math.sin(b)],.024,.024,hex(0xc55a30),5);}
  },
  'shoe-wall'(m,L,D,h){
    m.box(L,h,.06,0,h/2,D*.43,WOOD);
    for(let row=1;row<=4;row++){const y=h*row/5;m.box(L,.04,D,0,y,0,WHITE);
      for(let i=0;i<5;i++){const x=(i-2)*L*.18;m.box(.19,.09,.27,x,y+.065,0,BOOKS[(row+i)%6]);m.box(.19,.025,.3,x,y+.025,-.01,WHITE);}}
  },
  'tool-bench'(m, L, D, h) {
    m.box(L, .85, D, 0, .425, 0, hex(0x536b72));
    m.box(L, .08, D, 0, .89, 0, METAL);
    m.box(L, h - .9, .05, 0, .9 + (h - .9) / 2, D / 2 - .025, DARK_WOOD);
    for (let i = 0; i < 4; i++) m.box(L * .35, .03, .04, -L * .21, .2 + i * .15, -D / 2, METAL);
  },
  'sales-desk'(m, L, D, h) {
    m.box(L, h * .65, D, 0, h * .325, 0, WOOD);
    m.box(.12, .13, .1, 0, h * .65 + .065, 0, METAL);
    m.box(.52, .31, .06, 0, h - .14, 0, BLACKISH);
  },
  locker(m, L, D, h) {
    const c = hex(0x6d8496);
    m.box(L, h, D, 0, h / 2, 0, c);
    const n = Math.max(1, Math.round(L / 0.4));
    for (let k = 1; k < n; k++) m.box(0.012, h - 0.06, 0.012, -L / 2 + (L * k) / n, h / 2, -D / 2, scale(c, 0.45));
    for (let k = 0; k < n; k++) for (const y of [h - 0.15, h - 0.22]) m.box(L / n - 0.12, 0.012, 0.012, -L / 2 + (L * (k + 0.5)) / n, y, -D / 2, scale(c, 0.55));
  },
  bar(m, L, D, h) {
    m.box(L, h - 0.05, D - 0.08, 0, (h - 0.05) / 2, 0.04, DARK_WOOD);
    m.box(L + 0.04, 0.05, D + 0.04, 0, h - 0.025, 0, hex(0x3d2618));
    m.box(L, 0.04, 0.04, 0, 0.22, -D / 2 - 0.06, METAL);
  },
};

/** Two soft ceiling lights' worth of brightness, baked into vertex colours. */
function bakeLight(m, W, D) {
  const along = W >= D;
  const half = (along ? W : D) / 4;
  const lights = along ? [[-half, 0], [half, 0]] : [[0, -half], [0, half]];
  const r2 = Math.max(9, ((Math.max(W, D) / 2.2) ** 2));
  const { p, c, n } = m;
  for (let i = 0; i < p.length; i += 3) {
    let light = 0;
    for (const [lx, lz] of lights) {
      const dx = p[i] - lx, dy = p[i + 1] - 2.5, dz = p[i + 2] - lz;
      const d2 = dx * dx + dy * dy + dz * dz;
      // Faces turned towards the light catch more of it.
      const facing = Math.max(0, -(n[i] * dx + n[i + 1] * dy + n[i + 2] * dz) / Math.sqrt(d2 + 1e-6));
      light += Math.exp(-d2 / r2) * (0.55 + 0.45 * facing);
    }
    const k = 0.72 + 0.42 * Math.min(1.2, light);
    c[i] *= k; c[i + 1] *= k; c[i + 2] *= k;
  }
}

/**
 * Meshes for an interior layout from interiors.js `layoutFor`, in the layout's local frame
 * (origin at the centre, floor at y = 0); place the returned group with the layout's frame.
 * Two meshes: everything lit (floors, walls, door frames, props) and the glowing exit frame.
 * @param {{size: number[], kind?: string, rooms: {x: number, z: number, w: number, d: number, name: string}[],
 *   walls: number[][], doors: {x: number, z: number, heading: number, width?: number, exit: boolean}[],
 *   props: {kind: string, x: number, z: number, w: number, d: number, h: number, rot: number}[],
 *   parking?: {x: number, z: number, w: number, d: number}|null}} layout
 * @returns {THREE.Group}
 */
export function buildInterior(layout) {
  const [W, D] = layout.size ?? [8, 8];
  const m = new Mesher();
  const glow = new Mesher();
  const theme = hashString(String(layout.id ?? ''));
  const home = layout.kind === 'house' || layout.kind === 'apartments';
  const finish = Object.hasOwn(HOUSE_FINISHES, layout.houseForm) ? HOUSE_FINISHES[layout.houseForm] : null;
  const interiorWalls = finish?.walls ?? HOUSE_WALLS;
  const wallShade = hex(home ? interiorWalls[theme % interiorWalls.length] : WALLS[layout.kind] ?? WALLS.house);
  const top = hex(0x3a3836);

  // Base slab under everything, so the edges read as a cut-away model.
  m.box(W + 0.5, 0.2, D + 0.5, 0, -0.1, 0, hex(0x4a4744));

  // Floors.
  for (const [index, room] of (layout.rooms ?? []).entries()) {
    const { colour, pattern } = floorFor(room.name, finish);
    const v = (theme + hashString(room.name ?? '')) % 5;
    const tint = scale(colour, 0.96 + v * 0.02);
    const pat = pattern === 'tile' ? (i, j, s) => ((i + j) % 2 ? s : scale(s, 0.9))
      : pattern === 'board' ? (i, j, s) => scale(s, 0.87 + (((j * 7 + v) * 13) % 5) * 0.04 + (i % 3) * 0.015)
        : null;
    const cell = pattern === 'tile' ? 0.6 : pattern === 'board' ? [1.35, 0.18] : 1;
    const x0 = room.x - room.w / 2, z0 = room.z - room.d / 2;
    // Boards run along the room's long side.
    if (pattern === 'board' && room.d > room.w) panel(m, [x0, 0.002, z0], [0, 0, room.d], [room.w, 0, 0], tint, [0, 1, 0], cell, pat);
    else panel(m, [x0, 0.002, z0], [room.w, 0, 0], [0, 0, room.d], tint, [0, 1, 0], cell, pat);
    if (home && ['living room', 'bedroom', 'flat'].includes(room.name) && room.w >= 2.7 && room.d >= 2.5) {
      const w = Math.min(2.5, room.w * 0.65), d = Math.min(1.85, room.d * 0.6);
      const rug = room.name === 'living room' && finish?.rug ? hex(finish.rug) : FABRICS[(theme + index) % FABRICS.length];
      m.box(w, 0.006, d, room.x, 0.006, room.z, scale(rug, 0.61));
      m.box(w - 0.15, 0.003, d - 0.15, room.x, 0.009, room.z, rug);
      for (const s of [-1, 1]) m.box(w - 0.22, 0.002, 0.04, room.x, 0.012, room.z + s * (d / 2 - 0.13), scale(rug, 1.45));
    }
  }
  if (layout.parking) {
    const { x, z, w, d } = layout.parking;
    const line = hex(0xe8e2c8);
    m.box(0.08, 0.004, d, x - w / 2, 0.005, z, line);
    m.box(0.08, 0.004, d, x + w / 2, 0.005, z, line);
  }

  // Walls (the layout already leaves the door gaps).
  for (const [x1, z1, x2, z2] of layout.walls ?? []) wall(m, x1, z1, x2, z2, 0, WALL_H, wallShade, top);

  // Doorways: a header over every gap, a wooden frame on inner doors, a glowing frame on the exit.
  const glowShade = hex(0x9dffc8);
  for (const d of layout.doors ?? []) {
    const width = d.width ?? 1.2;
    const h = Number.isFinite(d.heading) ? d.heading : 0;
    const fx = Math.sin(h), fz = -Math.cos(h); // crossing direction
    const tx = Math.cos(h), tz = Math.sin(h); // along the wall
    const ax = d.x - (tx * width) / 2, az = d.z - (tz * width) / 2;
    const bx = d.x + (tx * width) / 2, bz = d.z + (tz * width) / 2;
    wall(m, ax + tx * WALL_T / 2, az + tz * WALL_T / 2, bx - tx * WALL_T / 2, bz - tz * WALL_T / 2, DOOR_H, WALL_H, wallShade, top);
    const target = d.exit ? glow : m;
    const shade = d.exit ? glowShade : DARK_WOOD;
    const rot = new THREE.Matrix4().makeRotationY(-h);
    const inner = width - WALL_T - 0.02;
    for (const s of [-1, 1]) {
      target.geometry(new THREE.BoxGeometry(0.07, DOOR_H, WALL_T + 0.05), shade, rot.clone().setPosition(d.x + tx * s * (inner / 2 - 0.035), DOOR_H / 2, d.z + tz * s * (inner / 2 - 0.035)));
    }
    target.geometry(new THREE.BoxGeometry(inner, 0.07, WALL_T + 0.05), shade, rot.clone().setPosition(d.x, DOOR_H - 0.035, d.z));
    if (d.exit) {
      // A glowing mat just inside, so the way out is easy to spot from above.
      glow.geometry(new THREE.BoxGeometry(inner - 0.1, 0.01, 0.7), scale(glowShade, 0.75), rot.clone().setPosition(d.x + fx * 0.5, 0.008, d.z + fz * 0.5));
    }
  }

  // Props.
  for (const [n, pr] of (layout.props ?? []).entries()) {
    const rot = Number.isFinite(pr.rot) ? pr.rot : 0;
    // w and d are the footprint on the layout's axes; rot says which way the front faces.
    const sideways = Math.abs(Math.sin(rot)) > 0.5;
    const L = sideways ? pr.d : pr.w;
    const Dp = sideways ? pr.w : pr.d;
    const sub = new Mesher();
    const make = PROPS[pr.kind];
    if (make) make(sub, L, Dp, pr.h ?? 0.8, theme + n + hashString(pr.kind), finish);
    else sub.box(L, pr.h ?? 0.8, Dp, 0, (pr.h ?? 0.8) / 2, 0, WOOD);
    m.geometry(sub.build(), null, new THREE.Matrix4().makeRotationY(-rot).setPosition(pr.x, 0, pr.z));
  }

  bakeLight(m, W, D);
  const group = new THREE.Group();
  group.name = 'interior';
  const lit = new THREE.Mesh(m.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
  lit.name = 'interior-lit';
  group.add(lit);
  if (glow.p.length) {
    const g = new THREE.Mesh(glow.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    g.name = 'interior-exit';
    group.add(g);
  }
  return group;
}

/**
 * Free the GPU resources of a group made by buildInterior (remove it from the scene first).
 * @param {THREE.Object3D} group
 */
export function disposeInterior(group) {
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) for (const mat of [].concat(o.material)) mat.dispose();
  });
}
