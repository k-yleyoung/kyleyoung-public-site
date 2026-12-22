// The rooms behind the hangar doors that stand open: N5807R's bay in the row hangar and the mechanic's shop. Steel frame,
// liner, purlins, ceiling lamps, a trowelled floor and everything that stands on it. Pure geometry on Geo writers.
//
// Light is worked out once, per vertex: how much sky each point sees through the door, and what the ceiling lamps add
// (Geo.indoors). The material then keeps the sun out, so a room reads as a room in every weather and costs one draw.
import { hex, tint } from './airport-buildings-geo.js';
import { FITTINGS, byId } from './airport-buildings-data.js';
import { BAY_SLAB, POOL_WHITE } from './airport-buildings-hangars.js';

const RIB = 0.305;
const FLOOR = -5, WOOD = -7;
const STEEL = hex(0x6d7276), GREY = hex(0x55595c), RUBBER = hex(0x1c1d1e), RED = hex(0xa3261f), YELLOW = hex(0xd9a419);
const TIMBER = hex(0x9a7850), LINER = hex(0xe6e7e2), OXIDE = hex(0x76382b), GALV = hex(0x9fa3a6), WHITE = hex(0xefefea);
const LAMP = hex(0xf6f8ff, 3.4);

/** A square bar between two points of the plane z = const (axis 'x') or x = const (axis 'z'): four long faces. */
function strut(g, a, b, w, h, col, axis = 'x') {
  const P = axis === 'x' ? (u, y, v) => [u, y, v] : (u, y, v) => [v, y, u];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * (h / 2), ny = ((b[0] - a[0]) / l) * (h / 2);
  const at = (p, s, v) => P(p[0] + nx * s, p[1] + ny * s, p[2] + (v * w) / 2);
  for (const s of [-1, 1]) {
    g.quad(at(a, s, -1), at(b, s, -1), at(b, s, 1), at(a, s, 1), col, P(nx * s, ny * s, 0));
    g.quad(at(a, -1, s), at(b, -1, s), at(b, 1, s), at(a, 1, s), col, P(0, 0, s));
  }
}

/** Work in a frame whose +z points to `front` ('z', '-z', 'x' or '-x' of the room) at a room point. */
function placed(g, x, z, front, draw) {
  const { ox, oy, oz, yaw } = g, w = g.toWorld(x, 0, z);
  g.frame(w[0], oy, w[2], yaw + { z: 0, x: Math.PI / 2, '-z': Math.PI, '-x': -Math.PI / 2 }[front]);
  draw(g);
  g.frame(ox, oy, oz, yaw);
}

// ---------------------------------------------------------------- fittings: each stands in its w x d x h box, front to +z

const DRAW = {
  bench(g, w, d) {
    g.finish(WOOD, 0.4, 0.1).block(0, 0.86, 0, w, 0.06, d, TIMBER);
    g.block(0, 0.22, 0, w - 0.1, 0.03, d - 0.08, tint(TIMBER, 0.8));
    g.finish(0, 0.3, 0.2);
    const n = Math.max(2, Math.round(w / 1.8));
    for (let i = 0; i <= n; i++) for (const s of [-1, 1]) g.block(-w / 2 + 0.06 + ((w - 0.12) * i) / n, 0, s * (d / 2 - 0.06), 0.06, 0.86, 0.06, STEEL);
    // Drawer pedestal, vise, parts trays, a coffee can and a trouble lamp.
    g.block(w / 2 - 0.4, 0.26, 0.02, 0.5, 0.58, d - 0.12, hex(0x4c6277));
    for (let i = 0; i < 3; i++) g.box(w / 2 - 0.4, 0.4 + i * 0.18, d / 2 - 0.03, 0.2, 0.02, 0.03, GALV, '');
    g.block(-w / 2 + 0.32, 0.92, d / 2 - 0.2, 0.16, 0.12, 0.24, hex(0x2f4f7a));
    g.block(-w / 2 + 0.32, 1.02, d / 2 - 0.12, 0.2, 0.07, 0.1, hex(0x2f4f7a));
    const bits = [hex(0xb8452c), hex(0x3c5f86), hex(0xc7b27a), hex(0x5d6a4b), hex(0x8b8f92)];
    for (let i = 0; i < Math.round(w * 1.4); i++) g.block(-w / 2 + 0.8 + i * 0.62, 0.92, -d / 2 + 0.2 + (i % 3) * 0.07, 0.2 + (i % 4) * 0.07, 0.09 + ((i * 7) % 5) * 0.035, 0.18 + (i % 2) * 0.09, bits[i % 5]);
    g.rod([-0.3, 0.92, -0.08], [-0.3, 1.1, -0.08], 0.055, 0.055, hex(0x8f2a22), 8);
    // Pegboard with the tools hung in rows.
    const zb = -d / 2 + 0.03, x0 = -w / 2 + 0.2, x1 = Math.min(w / 2 - 0.2, x0 + 4.4);
    g.finish(0, 0.25, 0.05).quad([x0, 1.12, zb], [x1, 1.12, zb], [x1, 2.3, zb], [x0, 2.3, zb], hex(0xa88d63), [0, 0, 1]);
    g.finish(0, 0.2, 0.3);
    for (let i = 0; i < Math.round((x1 - x0) * 5); i++) {
      const x = x0 + 0.13 + i * 0.2, row = i % 3, len = 0.12 + ((i * 5) % 7) * 0.03;
      g.box(x, 2.12 - row * 0.36 - len / 2, zb + 0.02, 0.035 + (i % 4 === 0 ? 0.05 : 0), len, 0.02, i % 5 === 0 ? RED : i % 5 === 3 ? hex(0x2d3f6b) : GALV, 'b');
    }
  },
  chest(g, w, d, h) {
    g.finish(0, 0.25, 0.35).block(0, 0.1, 0, w, 0.92, d, RED).block(0, 1.02, -0.03, w - 0.05, h - 1.02, d - 0.08, RED);
    for (let i = 0; i < 6; i++) g.box(0, 0.24 + i * 0.145, d / 2 + 0.008, w - 0.12, 0.018, 0.02, GALV, '');
    for (let i = 0; i < 3; i++) g.box(0, 1.12 + i * 0.13, d / 2 - 0.062, w - 0.14, 0.016, 0.02, GALV, '');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.block(sx * (w / 2 - 0.1), 0, sz * (d / 2 - 0.1), 0.05, 0.1, 0.1, RUBBER);
  },
  press(g, w, d, h) {
    g.finish(0, 0.35, 0.25).block(0, 0, 0, 0.42, 0.06, 0.6, GREY);
    g.rod([0, 0.06, -0.12], [0, h - 0.1, -0.12], 0.045, 0.045, GALV, 8, false);
    g.block(0, 0.98, 0.08, 0.34, 0.04, 0.36, GREY);
    g.block(0, h - 0.42, 0.02, 0.26, 0.34, 0.62, hex(0x4f6b58));
    g.rod([0, h - 0.62, 0.2], [0, h - 0.42, 0.2], 0.035, 0.05, GALV, 8);
    g.rod([0.13, h - 0.3, 0.16], [0.36, h - 0.48, 0.28], 0.012, 0.012, RUBBER, 4);
  },
  rack(g, w, d, h) {
    const blue = hex(0x2c4f7e), orange = hex(0xc8611f), bays = Math.round(w / 2.7);
    g.finish(0, 0.35, 0.3);
    for (let i = 0; i <= bays; i++) {
      const x = -w / 2 + 0.05 + ((w - 0.1) * i) / bays;
      for (const s of [-1, 1]) g.block(x, 0, s * (d / 2 - 0.05), 0.08, h, 0.07, blue);
      for (let k = 0; k < 3; k++) g.rod([x, 0.3 + k * 1.0, -d / 2 + 0.05], [x, 1.2 + k * 1.0, d / 2 - 0.05], 0.018, 0.018, blue, 4, false);
    }
    const goods = [hex(0xa88355), hex(0x9c7a4d), hex(0xb79768), hex(0x38506c), hex(0xcfccc2), hex(0x5e6a45), hex(0x7d2f27)];
    for (const [k, y] of [0.12, 1.3, 2.45].entries()) {
      if (k) for (const s of [-1, 1]) g.finish(0, 0.35, 0.3).box(0, y - 0.07, s * (d / 2 - 0.05), w - 0.1, 0.11, 0.05, orange, '');
      g.finish(WOOD, 0.5, 0.05).block(0, y - 0.02, 0, w - 0.16, 0.03, d - 0.12, tint(TIMBER, 0.85), k ? '' : 'b');
      g.finish(0, 0.35, 0.08);
      for (let i = 0; i < bays * 3; i++) {
        const n = (i * 13 + k * 29) % 17;
        if (n % 6 === 5) continue;
        g.block(-w / 2 + 0.5 + i * ((w - 0.6) / (bays * 3)), y + 0.01, (n % 3 - 1) * 0.07, 0.42 + (n % 4) * 0.09, 0.3 + (n % 5) * 0.13, 0.5 + (n % 3) * 0.12, goods[n % 7]);
      }
    }
  },
  cradle(g, w, d, h) {
    // A pair of wings off for the winter, leading edge down in carpeted timber cradles.
    const wing = [[0, 0.32], [0.09, 0.38], [0.13, 0.62], [0.11, 1.1], [0.05, 1.7], [0.012, h - 0.05], [-0.012, h - 0.05], [-0.03, 1.7], [-0.05, 1.1], [-0.05, 0.62], [-0.04, 0.38]];
    for (const [z, col] of [[-0.3, WHITE], [0.28, WHITE]]) {
      g.finish(0, 0.12, 0.45).prism(wing.map(([a, y]) => [z + a, y]), -w / 2, w / 2 - 0.1, col);
      g.box(-w * 0.25, 1.2, z + 0.125, w * 0.35, 0.14, 0.012, hex(0x24406e), 'b');
    }
    for (const x of [-w / 2 + 0.7, w / 2 - 0.9]) {
      g.finish(WOOD, 0.45, 0.05).block(x, 0, 0, 0.09, 0.3, d, TIMBER);
      for (const z of [-d / 2 + 0.06, 0, d / 2 - 0.06]) g.block(x, 0.3, z, 0.09, 0.95, 0.07, TIMBER);
      g.finish(0, 0.5, 0.02).block(x, 0.29, 0, 0.12, 0.05, d - 0.1, hex(0x5b2a2a));
    }
  },
  engine(g, w, d, h) {
    // A flat four on its stand: crankcase, finned cylinders, sump, magnetos and the propeller flange.
    const alloy = hex(0x9b9c99), fin = hex(0x6f716f), y = 1.12;
    g.finish(0, 0.35, 0.3).block(0, y - 0.18, 0, 0.32, 0.36, 0.78, alloy);
    for (const s of [-1, 1]) {
      for (const z of [-0.18, 0.2]) {
        g.finish(0.035, 0.35, 0.3).rod([s * 0.16, y + 0.02, z], [s * 0.44, y + 0.02, z], 0.125, 0.125, fin, 9);
        g.finish(0, 0.3, 0.35).box(s * 0.49, y + 0.02, z, 0.1, 0.24, 0.24, hex(0x3b3f42), '');
        g.rod([s * 0.3, y - 0.1, z], [s * 0.2, y - 0.36, z + 0.05], 0.022, 0.022, hex(0x7a5b48), 5, false);
      }
      g.rod([s * 0.1, y + 0.1, -0.5], [s * 0.1, y + 0.1, -0.39], 0.06, 0.06, hex(0x2d3a55), 7);
    }
    g.block(0, y - 0.32, 0, 0.26, 0.15, 0.5, tint(alloy, 0.8));
    g.rod([0, y, 0.39], [0, y, 0.55], 0.06, 0.06, GALV, 8).rod([0, y, 0.55], [0, y, 0.58], 0.12, 0.12, GALV, 10);
    for (const sx of [-1, 1]) {
      g.finish(0, 0.35, 0.25).block(sx * 0.3, 0.12, 0, 0.06, 0.07, d - 0.1, hex(0x2f5a8a));
      g.rod([sx * 0.3, 0.17, -0.4], [sx * 0.12, y - 0.1, -0.36], 0.03, 0.03, hex(0x2f5a8a), 4, false);
      for (const sz of [-1, 1]) g.rod([sx * 0.3 - 0.03, 0.06, sz * (d / 2 - 0.1)], [sx * 0.3 + 0.03, 0.06, sz * (d / 2 - 0.1)], 0.06, 0.06, RUBBER, 7);
    }
    g.finish(0, 0.6, 0.3).block(0, 0.01, 0.1, 0.5, 0.05, 0.6, hex(0x2a2826));
  },
  tractor(g, w, d, h) { utilityTractor(g, 0, 0.2, h); },
  compressor(g, w, d, h) {
    const red = hex(0x9c2a22);
    if (h > 1.5) {
      g.finish(0, 0.3, 0.35).rod([0, 0.2, 0], [0, 1.35, 0], 0.3, 0.3, red, 10).rod([0, 1.35, 0], [0, 1.45, 0], 0.3, 0.12, red, 10);
      for (const a of [0.5, 2.6, 4.7]) g.rod([Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24], [Math.cos(a) * 0.24, 0.28, Math.sin(a) * 0.24], 0.025, 0.025, red, 4, false);
    } else {
      g.finish(0, 0.3, 0.35).rod([-w / 2 + 0.05, 0.42, 0], [w / 2 - 0.05, 0.42, 0], 0.26, 0.26, red, 10);
      for (const s of [-1, 1]) g.block(s * (w / 2 - 0.25), 0, 0, 0.05, 0.2, 0.4, GREY);
    }
    const top = h > 1.5 ? 1.45 : 0.66;
    g.finish(0, 0.35, 0.25).block(-0.12, top, 0, 0.28, 0.3, 0.3, GREY);
    g.rod([0.18, top + 0.18, -0.03], [0.18, top + 0.18, 0.03], 0.17, 0.17, RUBBER, 9);
  },
  drums(g, w, d) {
    for (const [i, col] of [hex(0x2d4f73), hex(0x26282a), hex(0x2d4f73)].entries()) {
      const x = -w / 2 + 0.34 + i * ((w - 0.68) / 2);
      g.finish(0, 0.45, 0.3).rod([x, 0, 0], [x, 0.88, 0], 0.29, 0.29, col, 10);
      for (const y of [0.29, 0.59]) g.rod([x, y - 0.015, 0], [x, y + 0.015, 0], 0.302, 0.302, tint(col, 1.15), 10, false);
    }
    g.finish(0, 0.3, 0.3).rod([-w / 2 + 0.34, 0.88, 0], [-w / 2 + 0.34, 1.2, 0], 0.03, 0.03, GALV, 5).rod([-w / 2 + 0.34, 1.16, 0], [-w / 2 + 0.34, 1.05, 0.25], 0.02, 0.02, GALV, 4);
  },
  stand(g, w, d, h) {
    // Rolling maintenance stand: steps up to a railed platform.
    const col = hex(0xc79a22), top = 1.5;
    g.finish(0, 0.4, 0.25).block(0, top, -d / 2 + 0.5, w - 0.1, 0.05, 0.95, hex(0x8b8f90), '');
    for (const sx of [-1, 1]) {
      const x = sx * (w / 2 - 0.08);
      for (const z of [-d / 2 + 0.08, -d / 2 + 0.95]) g.block(x, 0.08, z, 0.05, h - 0.15, 0.05, col);
      g.rod([x, 0.1, d / 2 - 0.1], [x, top, -d / 2 + 0.98], 0.035, 0.035, col, 4, false).rod([x, 1.0, d / 2 - 0.15], [x, h - 0.1, -d / 2 + 0.95], 0.022, 0.022, col, 4, false);
      g.box(x, h - 0.09, -d / 2 + 0.5, 0.04, 0.04, 0.9, col, '');
      g.box(x, top + 0.5, -d / 2 + 0.5, 0.04, 0.04, 0.9, col, '');
      for (const z of [-d / 2 + 0.08, d / 2 - 0.12]) g.rod([x - 0.03, 0.08, z], [x + 0.03, 0.08, z], 0.08, 0.08, RUBBER, 7);
    }
    g.box(0, h - 0.09, -d / 2 + 0.06, w - 0.1, 0.04, 0.04, col, '');
    for (let i = 1; i < 6; i++) g.block(0, i * 0.25, d / 2 - 0.1 - i * 0.21, w - 0.2, 0.035, 0.22, hex(0x8b8f90), '');
  },
  shelves(g, w, d, h) {
    g.finish(0, 0.3, 0.2);
    for (const y of [0.15, 0.75, 1.35, 1.95]) g.block(0, y, 0, w, 0.04, d, STEEL, '');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.block(sx * (w / 2 - 0.03), 0, sz * (d / 2 - 0.03), 0.04, h, 0.04, STEEL);
    const goods = [hex(0xa88355), hex(0x6b5a3e), hex(0x2c5a8a), hex(0xd2c069), hex(0xcfccc2)];
    for (let i = 0; i < 15; i++) {
      const y = [0.19, 0.79, 1.39][i % 3], c = Math.floor(i / 3);
      g.block(-w / 2 + 0.24 + c * 0.39, y, (i % 2) * 0.05, 0.24 + (i % 4) * 0.035, 0.18 + ((i * 7) % 5) * 0.06, 0.34, goods[(i * 3) % 5]);
    }
  },
  office(g, w, d, h) {
    const wall = hex(0xdcd8cc), frame = hex(0x4a4d50);
    g.finish(0, 0.18, 0.08);
    g.quad([-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, h, d / 2], [-w / 2, h, d / 2], wall, [0, 0, 1]);
    for (const s of [-1, 1]) g.quad([s * w / 2, 0, -d / 2], [s * w / 2, 0, d / 2], [s * w / 2, h, d / 2], [s * w / 2, h, -d / 2], wall, [s, 0, 0]);
    g.quad([-w / 2, h, -d / 2], [w / 2, h, -d / 2], [w / 2, h, d / 2], [-w / 2, h, d / 2], TIMBER, [0, 1, 0]);
    g.finish(0, 0.2, 0.2).box(0, 0.07, d / 2 + 0.01, w, 0.14, 0.02, frame, 'b').box(0, h - 0.03, d / 2 + 0.02, w + 0.04, 0.12, 0.06, frame, '');
    const pane = (x, y0, y1, pw) => {
      g.glow(hex(0xffe3b4, 0.62), 0.35).quad([x - pw / 2, y0, d / 2 + 0.02], [x + pw / 2, y0, d / 2 + 0.02], [x + pw / 2, y1, d / 2 + 0.02], [x - pw / 2, y1, d / 2 + 0.02], hex(0x4a4f4c), [0, 0, 1]).glow(null);
      for (const [cx, cy, bw, bh] of [[x, y0, pw + 0.1, 0.06], [x, y1, pw + 0.1, 0.06], [x - pw / 2, (y0 + y1) / 2, 0.06, y1 - y0], [x + pw / 2, (y0 + y1) / 2, 0.06, y1 - y0]]) g.box(cx, cy, d / 2 + 0.03, bw, bh, 0.05, frame, '');
    };
    pane(-w * 0.28, 1.0, 2.15, 2.4);
    pane(w * 0.3, 1.0, 2.15, 2.0);
    // Desk, filing cabinet and board seen through the glass, as flat shapes on it.
    for (const [x, y, pw, ph, col] of [[-w * 0.36, 1.14, 0.9, 0.26, 0x5b4a38], [-w * 0.23, 1.24, 0.4, 0.36, 0x2c3036], [w * 0.36, 1.26, 0.5, 0.5, 0x7d8486], [w * 0.25, 1.75, 0.7, 0.42, 0xe9e6da]]) {
      g.glow(hex(col, 0.45), 0.4).quad([x - pw / 2, y - ph / 2, d / 2 + 0.024], [x + pw / 2, y - ph / 2, d / 2 + 0.024], [x + pw / 2, y + ph / 2, d / 2 + 0.024], [x - pw / 2, y + ph / 2, d / 2 + 0.024], hex(col), [0, 0, 1]).glow(null);
    }
    g.finish(0, 0.25, 0.2).box(0.35, 1.05, d / 2 + 0.02, 0.92, 2.1, 0.05, hex(0x6b4a33), 'b').box(0.7, 1.02, d / 2 + 0.07, 0.05, 0.05, 0.08, GALV, '');
    g.sign({ text: 'OFFICE', at: [0.35, 2.3, d / 2 + 0.03], width: 0.62, height: 0.16, colour: '#f1efe6', back: '#26344a', font: 'bold' });
    // Things that ended up on the roof.
    const goods = [hex(0xa88355), hex(0x9c7a4d), hex(0xcfccc2), hex(0x3a5a7e)];
    for (let i = 0; i < 8; i++) g.finish(0, 0.45, 0.05).block(-w / 2 + 0.6 + i * 0.98, h, -0.3 + ((i * 5) % 4) * 0.3, 0.5 + (i % 3) * 0.16, 0.28 + ((i * 3) % 4) * 0.14, 0.6, goods[i % 4]);
  },
};

/** One fitting in its w x d x h box at the origin of the frame, front to +z. */
export const fitting = (g, what, w, d, h) => DRAW[what](g, w, d, h);

/** Utility tractor with a roll bar and canopy, nose to +z (no maker's marks). */
export function utilityTractor(g, x, z, h = 2.5, col = hex(0xa8281c)) {
  g.finish(0, 0.45, 0.35).block(x, 0.62, z + 0.75, 0.62, 0.62, 1.35, col).block(x, 1.24, z + 0.7, 0.54, 0.1, 1.2, tint(col, 0.9));
  g.finish(0, 0.4, 0.1).box(x, 0.95, z + 1.435, 0.5, 0.5, 0.03, hex(0x232425), '');
  g.block(x, 0.5, z - 0.35, 0.5, 0.45, 1.3, hex(0x2f3234)).block(x, 0.92, z - 0.35, 1.2, 0.06, 0.95, hex(0x2f3234), '');
  g.block(x, 1.0, z - 0.62, 0.52, 0.14, 0.46, RUBBER).block(x, 1.1, z - 0.84, 0.5, 0.45, 0.1, RUBBER);
  g.rod([x, 1.15, z + 0.12], [x, 1.42, z - 0.12], 0.02, 0.02, GREY, 4, false).rod([x, 1.42, z - 0.12], [x, 1.45, z - 0.15], 0.2, 0.2, RUBBER, 9);
  g.rod([x + 0.2, 1.3, z + 1.0], [x + 0.2, 2.0, z + 1.0], 0.035, 0.035, GREY, 6);
  for (const s of [-1, 1]) {
    g.finish(0, 0.55, 0.06).rod([x + s * 0.58, 0.68, z - 0.62], [x + s * 0.92, 0.68, z - 0.62], 0.68, 0.68, RUBBER, 12).rod([x + s * 0.5, 0.38, z + 1.15], [x + s * 0.72, 0.38, z + 1.15], 0.38, 0.38, RUBBER, 10);
    g.finish(0, 0.35, 0.3).rod([x + s * 0.925, 0.68, z - 0.62], [x + s * 0.93, 0.68, z - 0.62], 0.36, 0.36, hex(0xd8d4c4), 10).rod([x + s * 0.725, 0.38, z + 1.15], [x + s * 0.73, 0.38, z + 1.15], 0.2, 0.2, hex(0xd8d4c4), 8);
    g.block(x + s * 0.52, 0.95, z - 0.95, 0.06, h - 1.05, 0.06, hex(0x2f3234));
    g.box(x + s * 0.72, 1.42, z - 0.62, 0.36, 0.04, 1.0, col, '');
  }
  g.finish(0, 0.35, 0.2).box(x, h - 0.08, z - 0.5, 1.25, 0.07, 1.4, tint(col, 0.95), '');
}

/** A United States flag hung flat on a wall facing +z: stripes, canton and rows of stars. */
function flag(g, x, y, z, h) {
  const w = h * 1.9, red = hex(0x9c1f2b), blue = hex(0x232f5c), s = h / 13;
  const patch = (x0, y0, x1, y1, lift, col) => g.quad([x + x0, y + y0, z + lift], [x + x1, y + y0, z + lift], [x + x1, y + y1, z + lift], [x + x0, y + y1, z + lift], col, [0, 0, 1]);
  g.finish(0, 0.12, 0.05);
  patch(-w / 2, -h / 2, w / 2, h / 2, 0, hex(0xeceae4));
  for (let i = 0; i < 7; i++) patch(-w / 2, h / 2 - (2 * i + 1) * s, w / 2, h / 2 - 2 * i * s, 0.004, red);
  patch(-w / 2, h / 2 - 7 * s, -w / 2 + w * 0.4, h / 2, 0.008, blue);
  for (let j = 0; j < 9; j++) {
    for (let i = 0; i < (j % 2 ? 5 : 6); i++) {
      const u = -w / 2 + w * 0.4 * ((i + 0.5 + (j % 2) * 0.5) / 6), v = h / 2 - 7 * s * ((j + 0.8) / 9.6), r = s * 0.22;
      patch(u - r, v - r, u + r, v + r, 0.012, WHITE);
    }
  }
}

// ---------------------------------------------------------------- rooms

/** Walls, roof, frame, floor and lamps of an open hangar bay; then its fittings. `g` is framed on the building. */
export function hangarInterior(g, bay) {
  const b = byId(bay.id), family = b.kind === 'row';
  const x0 = bay.x0 + 0.08, x1 = bay.x1 - 0.08, z0 = bay.z0 + 0.08, z1 = bay.z1 - 0.05;
  const xc = (x0 + x1) / 2, w = x1 - x0, d = z1 - z0, E = b.eave, R = b.ridge, head = bay.height + 0.25;
  // Roof underside: the ridge runs along x over the row, along z over the shop.
  const roofY = family ? (x, z) => E + (R - E) * (1 - Math.abs(z) / (b.depth / 2)) - 0.18 : (x) => E + (R - E) * (1 - Math.abs(x) / (b.width / 2)) - 0.18;
  const lamps = [];
  if (family) for (const x of [xc - 2.9, xc + 2.9]) for (const z of [-4.5, -1.5, 1.5, 4.5]) lamps.push([x, z]);
  else for (const x of [-5, 0, 5]) for (const z of [-9, -3, 3, 9]) lamps.push([x, z]);
  const power = family ? 0.60 : 0.62;
  const near = (v) => Math.min(1, Math.max(0, v));
  const daylight = (x, y, z) => {
    if (z > z1) return 1;
    // The share of sky a point sees: the door's height over the distance in, less up under the roof and at the sides.
    const deep = z1 - z, side = Math.max(0, Math.abs(x - xc) - w * 0.3) / w;
    const open = 1 / (1 + (deep / (head * 1.05)) ** 1.6);
    return 0.045 + 0.86 * open * (1 - 0.55 * near(y / R)) * (1 - 0.8 * side);
  };
  const lamplight = (x, y, z) => {
    if (z > z1 + 0.5) return 0;
    const wall = Math.min(x - x0, x1 - x, z - z0), corner = 1 - 0.42 * near(1 - wall / 1.1) * near(1 - y / 1.4) - 0.16 * near(1 - wall / 2.5);
    return power * corner * (1 - 0.3 * near((z - z1 + 2) / 2)) * (y > E - 0.6 ? 0.72 : 1);
  };
  g.indoors(daylight, lamplight);

  // Floor: power-trowelled slab standing 7 cm proud of the ground, its edge showing in the doorway.
  const slab = BAY_SLAB, nx = Math.ceil(w / 3), nz = Math.ceil(d / 2.6), concrete = hex(0xb4b1a6);
  g.finish(FLOOR, family ? 0.55 : 0.95, 0.25).ribAlong(1, 0);
  g.sheet([x0, slab, z0], [x1, slab, z0], [x1, slab, z1 + 0.05], [x0, slab, z1 + 0.05], concrete, [0, 1, 0], nx, nz);
  g.ribAlong();
  g.finish(0, 0.5, 0.05).quad([x0, -0.4, z1 + 0.05], [x1, -0.4, z1 + 0.05], [x1, slab, z1 + 0.05], [x0, slab, z1 + 0.05], concrete, [0, 0, 1]);

  // Liner panels: full height in the bay, to head height in the shop with vinyl-faced insulation above.
  const dado = family ? E : 2.44, quilt = hex(0xdfe1dd);
  const wallOf = (a, c, n, across, top) => {
    g.finish(RIB, 0.2, 0.2).sheet([a[0], 0, a[1]], [c[0], 0, c[1]], [c[0], dado, c[1]], [a[0], dado, a[1]], LINER, n, across, 2);
    if (dado < top) g.finish(1.22, 0.15, 0.1).sheet([a[0], dado, a[1]], [c[0], dado, c[1]], [c[0], top, c[1]], [a[0], top, a[1]], quilt, n, across, 2);
  };
  wallOf([x0, z0], [x1, z0], [0, 0, 1], nx, E);
  wallOf([x0, z0], [x0, z1], [1, 0, 0], Math.ceil(d / 3), E);
  wallOf([x1, z0], [x1, z1], [-1, 0, 0], Math.ceil(d / 3), E);
  g.finish(family ? RIB : 1.22, 0.15, 0.1);
  // The gables over them in the same steps as the walls, so the light baked at their corners runs on without a seam.
  const peak = R - 0.18, steps = (a, c, n) => [...new Set([...Array(n + 1).keys()].map((i) => a + ((c - a) * i) / n).concat((a + c) / 2))].sort((p, q) => p - q);
  const gable = (a, c, n, at, col, want) => {
    const cuts = steps(a, c, n), mid = (a + c) / 2, top = (v) => E + (peak - E) * (1 - Math.abs(v - mid) / ((c - a) / 2));
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [p, q] = [cuts[i], cuts[i + 1]];
      if (top(p) - E < 1e-6) g.tri(at(p, E), at(q, E), at(q, top(q)), col, want);
      else if (top(q) - E < 1e-6) g.tri(at(p, E), at(q, E), at(p, top(p)), col, want);
      else g.quad(at(p, E), at(q, E), at(q, top(q)), at(p, top(p)), col, want);
    }
  };
  if (family) for (const [x, s] of [[x0, 1], [x1, -1]]) gable(z0, z1, Math.ceil(d / 3), (v, y) => [x, y, v], LINER, [s, 0, 0]);
  else for (const [z, s] of [[z0, 1], [z1, -1]]) gable(x0, x1, nx, (v, y) => [v, y, z], quilt, [0, 0, s]);
  // Over and beside the door, seen from inside.
  g.quad([x0, head, z1], [x1, head, z1], [x1, E, z1], [x0, E, z1], quilt, [0, 0, -1]);
  const half = (family ? 6.1 : b.door.width / 2) + 0.26;
  for (const s of [-1, 1]) if (xc + s * half > x0 && xc + s * half < x1) g.quad([xc + s * half, 0, z1], [s < 0 ? x0 : x1, 0, z1], [s < 0 ? x0 : x1, head, z1], [xc + s * half, head, z1], quilt, [0, 0, -1]);
  // Roof insulation between the purlins.
  g.finish(0, 0.1, 0.1);
  if (family) {
    for (const s of [-1, 1]) g.sheet([x0, roofY(0, s * d / 2), s < 0 ? z0 : z1], [x1, roofY(0, s * d / 2), s < 0 ? z0 : z1], [x1, R - 0.18, 0], [x0, R - 0.18, 0], WHITE, [0, -1, 0], 4, 2);
    g.finish(0, 0.2, 0.2);
    for (const z of [-6.4, -4.8, -3.2, -1.6, 0, 1.6, 3.2, 4.8, 6.4]) g.box(xc, roofY(0, z) - 0.1, z, w, 0.2, 0.06, GALV, 't');
    for (const x of [x0 + 0.12, x1 - 0.12]) {
      for (const s of [-1, 1]) strut(g, [s * (b.depth / 2 - 0.25), E - 0.3, x], [0, R - 0.45, x], 0.16, 0.28, OXIDE, 'z');
      for (const z of [z0 + 0.14, z1 - 0.2]) g.block(x, 0, z, 0.2, E - 0.2, 0.26, OXIDE);
    }
  } else {
    for (const s of [-1, 1]) g.sheet([s * w / 2, roofY(w / 2), z0], [0, R - 0.18, z0], [0, R - 0.18, z1], [s * w / 2, roofY(w / 2), z1], WHITE, [0, -1, 0], 2, 5);
    g.finish(0, 0.2, 0.2);
    for (const x of [-8.2, -6.7, -5.2, -3.7, -2.2, -0.7, 0.7, 2.2, 3.7, 5.2, 6.7, 8.2]) g.box(x, roofY(x) - 0.09, (z0 + z1) / 2, 0.06, 0.18, d, GALV, 't');
    // Portal frames: tapered columns and rafters in red-oxide primer.
    for (const z of [z0 + 0.25, -6.2, 0, 6.2, z1 - 0.35]) {
      for (const s of [-1, 1]) {
        const k = s * (w / 2 - 0.3);
        strut(g, [s * (w / 2 - 0.18), 0, z], [k, E - 0.4, z], 0.2, 0.36, OXIDE);
        strut(g, [k, E - 0.42, z], [0, R - 0.55, z], 0.2, 0.42, OXIDE);
      }
    }
    for (const y of [3.4, 5.2]) {
      for (const s of [-1, 1]) g.box(s * (w / 2 - 0.1), y, (z0 + z1) / 2, 0.16, 0.06, d, GALV, '');
      g.box(xc, y, z0 + 0.1, w, 0.06, 0.16, GALV, '');
    }
  }
  // Ceiling lamps: LED strips in the bay, high bays on chains in the shop.
  for (const [x, z] of lamps) {
    const y = roofY(x, z) - (family ? 0.34 : 0.9);
    if (!family) g.finish(0, 0.2, 0.3).box(x, y + 0.06, z, 0.62, 0.07, 0.34, GREY, 'b').box(x, y + 0.35, z, 0.02, 0.55, 0.02, GREY, 'tb');
    g.glow(LAMP, 0.75).finish(0, 0, 0.3).box(x, y, z, family ? 1.25 : 0.56, 0.05, family ? 0.13 : 0.28, WHITE, family ? 't' : 'tlrfk').glow(null);
  }
  g.pool(xc, bay.z1 + 3.2, family ? 6.5 : 9.5, POOL_WHITE, 0.9);
  for (const s of [-0.28, 0.28]) g.lamp(xc + s * w, head - 0.6, z1 - 0.8, POOL_WHITE, 0.8);

  // Everything that stands on the slab.
  const { ox, oy, oz, yaw } = g;
  g.frame(ox, oy + slab, oz, yaw);
  for (const [what, x, z, sx, sz, h] of FITTINGS[bay.id]) {
    const left = x - bay.x0, right = bay.x1 - x, back = z - bay.z0;
    const front = back < 1.2 ? 'z' : what === 'tractor' || what === 'stand' || what === 'engine' ? 'z' : left < right ? 'x' : '-x';
    const turned = front !== 'z';
    placed(g, x, z, front, () => DRAW[what](g, turned ? sz : sx, turned ? sx : sz, h));
  }
  if (family) familyExtras(g, xc, x0, x1, z0);
  else shopExtras(g, x0, x1, z0, z1);
  g.frame(ox, oy, oz, yaw);
  g.indoors();
}

function familyExtras(g, xc, x0, x1, z0) {
  flag(g, xc - 3.6, 2.6, z0 + 0.06, 1.15);
  // Step ladder on the wall, tow bar, wheel chocks, oil pan under the nose, fridge, chair, hose reel, extinguisher.
  const y = hex(0xc9b25a);
  g.finish(0, 0.3, 0.2);
  for (const z of [0.3, 0.9]) g.rod([x0 + 0.24, 0, z], [x0 + 0.16, 1.95, 0.6], 0.025, 0.025, y, 4);
  for (let i = 1; i < 6; i++) g.box(x0 + 0.21, i * 0.32, 0.6, 0.05, 0.03, 0.55 - i * 0.05, y, '');
  g.rod([xc - 2.6, 0.05, 4.6], [xc - 1.2, 0.05, 5.2], 0.022, 0.022, RED, 5).rod([xc - 2.6, 0.05, 4.6], [xc - 2.75, 0.05, 4.86], 0.018, 0.018, RED, 4);
  for (const s of [-1, 1]) for (const dz of [-0.36, 0.36]) g.finish(0, 0.45, 0.1).prism([[4.1 + dz - 0.09, 0.0], [4.1 + dz + 0.09, 0.0], [4.1 + dz, 0.13]], xc + s * 1.25 - 0.13, xc + s * 1.25 + 0.13, YELLOW);
  g.finish(0, 0.4, 0.4).block(xc, 0, 5.4, 0.62, 0.035, 0.46, hex(0x3a3b3b));
  g.finish(0, 0.15, 0.3).block(x0 + 0.45, 0, 3.6, 0.6, 0.85, 0.6, hex(0xe4e4e0)).box(x0 + 0.76, 0.6, 3.38, 0.02, 0.24, 0.03, GALV, '');
  g.finish(0, 0.3, 0.1).block(xc - 0.2, 0.42, z0 + 1.8, 0.45, 0.04, 0.42, GREY).block(xc - 0.2, 0.46, z0 + 2.0, 0.45, 0.42, 0.04, GREY);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.rod([xc - 0.2 + sx * 0.2, 0, z0 + 1.8 + sz * 0.2], [xc - 0.2 + sx * 0.2, 0.42, z0 + 1.8 + sz * 0.17], 0.012, 0.012, GALV, 4, false);
  g.rod([x1 - 0.18, 1.7, 2.6], [x1 - 0.02, 1.7, 2.6], 0.24, 0.24, hex(0xc65a1e), 10);
  g.rod([x1 - 0.1, 1.0, 3.6], [x1 - 0.1, 1.45, 3.6], 0.08, 0.08, hex(0xc21f1a), 8);
  g.finish(0, 0.2, 0.05).block(xc + 1.5, 0, z0 + 1.25, 2.4, 0.015, 0.9, hex(0x2b2c2d));
  g.rod([x0 + 0.5, 0, 5.2], [x0 + 0.5, 0.78, 5.2], 0.26, 0.29, hex(0x4a5a4e), 9);
  // Charts and a calendar over the bench.
  for (const [x, w, h, col] of [[xc + 4.4, 0.8, 1.0, 0xbfd0b4], [xc + 5.4, 0.5, 0.7, 0xe7e3d6]]) g.finish(0, 0.1, 0.05).box(x, 1.75, z0 + 0.04, w, h, 0.01, hex(col), '');
}

function shopExtras(g, x0, x1, z0, z1) {
  flag(g, 0.6, 3.7, z0 + 0.12, 1.7);
  // Yellow lines keep a way through to the office and the back door.
  g.finish(0, 0.55, 0.1);
  for (const [xa, za, xb, zb] of [[-5.7, z1 - 0.4, -5.6, -5.6], [-9.4, -5.6, -5.6, -5.5], [6.9, z1 - 0.4, 7.0, -9.6]]) g.quad([xa, 0.004, za], [xb, 0.004, za], [xb, 0.004, zb], [xa, 0.004, zb], hex(0xc99a1c), [0, 1, 0]);
  // Unit heater, hose reel, ducting, jacks parked by the wall, a propeller on its hook, bins and a fire extinguisher.
  g.finish(0, 0.3, 0.2).box(8.2, 5.2, z0 + 1.4, 1.0, 0.8, 0.7, hex(0xb9b3a2), '').box(8.2, 5.2, z0 + 1.76, 0.86, 0.66, 0.02, hex(0x3a3b3b), '');
  g.rod([8.2, 5.6, z0 + 1.4], [8.2, 7.1, z0 + 1.4], 0.09, 0.09, GALV, 7, false);
  g.rod([-2.4, 2.9, z0 + 0.08], [-2.4, 2.9, z0 + 0.3], 0.27, 0.27, hex(0xc65a1e), 10);
  for (const [x, z] of [[6.5, -11.0], [5.9, 9.9], [6.5, 10.9]]) {
    g.finish(0, 0.4, 0.25).rod([x, 0.1, z], [x, 1.35, z], 0.06, 0.045, hex(0x2f5a8a), 7).rod([x, 1.35, z], [x, 1.62, z], 0.022, 0.03, GALV, 6);
    for (const a of [0.4, 2.5, 4.6]) g.rod([x + Math.cos(a) * 0.45, 0.02, z + Math.sin(a) * 0.45], [x, 0.95, z], 0.022, 0.022, hex(0x2f5a8a), 4, false);
  }
  for (const s of [-1, 1]) g.finish(0, 0.15, 0.5).quad([-6.6, 2.4, z0 + 0.2], [-6.6 + s * 0.09, 2.4 + s * 0.05, z0 + 0.2], [-6.6 + s * 0.03, 2.4 + s * 0.95, z0 + 0.17], [-6.6 - s * 0.04, 2.4 + s * 0.95, z0 + 0.17], hex(0x3a3d40), [0, 0, 1]);
  g.rod([-6.6, 2.4, z0 + 0.12], [-6.6, 2.4, z0 + 0.26], 0.1, 0.07, GALV, 8);
  for (const [x, z, col] of [[-5.9, -10.9, 0x4a5a4e], [3.2, -10.7, 0x7d2f27]]) g.finish(0, 0.4, 0.1).rod([x, 0, z], [x, 0.82, z], 0.25, 0.29, hex(col), 9, false).disc(x, 0.6, z, 0.27, hex(0x1d1e1f), 9);
  g.finish(0, 0.25, 0.3).rod([x1 - 0.25, 1.0, 10.6], [x1 - 0.25, 1.5, 10.6], 0.09, 0.09, hex(0xc21f1a), 8);
  g.finish(0, 0.35, 0.3).block(2.6, 0, -9.9, 0.55, 0.85, 0.42, hex(0x9d2f22)).box(2.6, 0.9, -9.9, 0.62, 0.03, 0.48, GALV, '');
  // Creeper and drip tray left out on the floor.
  g.finish(0, 0.5, 0.05).block(-1.6, 0.06, -5.2, 0.5, 0.04, 1.1, hex(0x7d2f27)).block(1.5, 0, -3.6, 0.8, 0.04, 0.6, hex(0x34312d));
}
