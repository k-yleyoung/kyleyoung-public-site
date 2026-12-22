// Ground gear standing about the field: tugs and tow bars, a power cart, wheeled extinguishers, cones, trailers, the
// propane tank, bins, benches. Positions and boxes are GEAR in airport-buildings-data.js; whatever has a height there is
// solid in the same box. Everything generic, no maker's marks. Pure geometry on Geo writers.
import { hex, tint, yawFor } from './airport-buildings-geo.js';
import { GEAR } from './airport-buildings-data.js';
import { fitting, utilityTractor } from './airport-buildings-interiors.js';

const WOOD = -7;
const GALV = hex(0x9fa3a6), GREY = hex(0x55595c), RUBBER = hex(0x1c1d1e), RED = hex(0xa3261f), YELLOW = hex(0xd9a419);
const WHITE = hex(0xe9e9e4), CONCRETE = hex(0xa7a59d), TIMBER = hex(0x8c7a5f), ORANGE = hex(0xd9541a);

/** A wheel standing on the ground at local x, z, its axle along x. */
function wheel(g, x, z, r, w, rim = GALV) {
  g.finish(0, 0.55, 0.06).rod([x - w / 2, r, z], [x + w / 2, r, z], r, r, RUBBER, 10);
  g.finish(0, 0.35, 0.3).rod([x - w / 2 - 0.008, r, z], [x + w / 2 + 0.008, r, z], r * 0.55, r * 0.55, rim, 8);
}

const DRAW = {
  // Horizontal propane tank on two saddles, valves under a domed lid.
  propane(g, w, d) {
    const r = w / 2 - 0.05, y = r + 0.32, l = d / 2 - r * 0.55;
    g.finish(0, 0.35, 0.35).rod([0, y, -l], [0, y, l], r, r, WHITE, 14, false);
    for (const s of [-1, 1]) g.rod([0, y, s * l], [0, y, s * (l + r * 0.35)], r, r * 0.82, WHITE, 14, false).rod([0, y, s * (l + r * 0.35)], [0, y, s * (l + r * 0.55)], r * 0.82, r * 0.25, WHITE, 14);
    g.rod([0, y + r - 0.04, 0], [0, y + r + 0.16, 0], 0.17, 0.15, tint(WHITE, 0.9), 9);
    g.finish(0, 0.7, 0.05);
    for (const s of [-1, 1]) g.block(0, -0.1, s * l * 0.6, w * 0.8, 0.55, 0.22, CONCRETE, 'b');
    g.finish(0, 0.3, 0.2).rod([0.1, y + r + 0.05, 0], [0.5, 0.05, 0.3], 0.018, 0.018, hex(0xb08d3a), 4, false);
  },
  // Tandem-axle flatbed, tongue down on its jack toward +z.
  flatbed(g, w, d) {
    const bed = d - 1.3, z0 = -d / 2, y = 0.62;
    g.finish(0, 0.45, 0.2);
    for (const s of [-1, 1]) g.box(s * (w / 2 - 0.35), y - 0.09, z0 + bed / 2, 0.08, 0.14, bed, GREY, '').box(s * (w / 2 - 0.03), y, z0 + bed / 2, 0.06, 0.12, bed, GREY, '');
    g.rod([-0.6, y - 0.1, z0 + bed], [0, 0.45, d / 2 - 0.1], 0.045, 0.045, GREY, 5, false).rod([0.6, y - 0.1, z0 + bed], [0, 0.45, d / 2 - 0.1], 0.045, 0.045, GREY, 5, false);
    g.rod([0, 0, d / 2 - 0.35], [0, 0.7, d / 2 - 0.35], 0.035, 0.035, GALV, 6);
    g.finish(WOOD, 0.7, 0.03).box(0, y, z0 + bed / 2, w - 0.12, 0.05, bed - 0.02, tint(TIMBER, 0.85), '');
    for (const s of [-1, 1]) for (const z of [-0.42, 0.42]) wheel(g, s * (w / 2 + 0.02), z0 + bed * 0.42 + z, 0.36, 0.2, WHITE);
    g.finish(0, 0.45, 0.2);
    for (const s of [-1, 1]) g.box(s * (w / 2 + 0.02), 0.78, z0 + bed * 0.42, 0.24, 0.03, 1.7, GREY, '');
  },
  // Box trailer with a ramp door.
  enclosed(g, w, d, h) {
    const l = d - 1.0, z0 = -d / 2;
    g.finish(0, 0.25, 0.3).box(0, 0.42 + (h - 0.42) / 2, z0 + l / 2, w, h - 0.42, l, WHITE, '');
    g.finish(0, 0.3, 0.4).box(0, 0.62, z0 + l / 2, w + 0.02, 0.35, l + 0.02, GALV, 'tb').box(0, h - 0.02, z0 + l / 2, w + 0.04, 0.07, l + 0.04, GALV, '');
    g.box(0, 1.35, z0 - 0.02, w - 0.2, h - 1.1, 0.03, tint(WHITE, 0.92), '');
    for (const s of [-1, 1]) {
      wheel(g, s * (w / 2 - 0.06), z0 + l * 0.42, 0.34, 0.2);
      g.finish(0, 0.35, 0.2).box(s * (w / 2 + 0.08), 0.76, z0 + l * 0.42, 0.2, 0.03, 0.95, GREY, '');
      g.rod([s * 0.6, 0.45, z0 + l], [0, 0.45, d / 2 - 0.08], 0.04, 0.04, GREY, 5, false);
      g.glow(hex(0xb0201a, 0.05)).box(s * (w / 2 - 0.1), 0.72, z0 - 0.02, 0.12, 0.1, 0.02, RED, '').glow(null);
    }
    g.rod([0, 0, d / 2 - 0.35], [0, 0.68, d / 2 - 0.35], 0.035, 0.035, GALV, 6);
  },
  // Round concrete cistern lid with an iron hatch.
  well(g, w, d, h) {
    g.finish(0, 0.7, 0.05).rod([0, -0.2, 0], [0, h, 0], w / 2, w / 2, CONCRETE, 16);
    g.finish(0, 0.55, 0.25).rod([0.15, h, 0], [0.15, h + 0.05, 0], 0.32, 0.32, hex(0x4a3f38), 12);
  },
  dumpster(g, w, d, h) {
    const body = hex(0x2f4a3c);
    g.finish(0, 0.6, 0.15).box(0, 0.12 + (h - 0.3) / 2, 0, w, h - 0.3, d, body, '');
    for (const x of [-w / 2 + 0.1, 0, w / 2 - 0.1]) g.box(x, h * 0.5, d / 2 + 0.03, 0.08, h - 0.4, 0.06, tint(body, 0.85), '');
    g.finish(0, 0.5, 0.15);
    for (const s of [-1, 1]) g.quad([s > 0 ? 0.02 : -w / 2, h, -d / 2], [s > 0 ? w / 2 : -0.02, h, -d / 2], [s > 0 ? w / 2 : -0.02, h - 0.16, d / 2 + 0.05], [s > 0 ? 0.02 : -w / 2, h - 0.16, d / 2 + 0.05], hex(0x24282a), [0, 1, 0]);
    for (const s of [-1, 1]) g.quad([s * w / 2, h - 0.18, -d / 2], [s * w / 2, h, -d / 2], [s * w / 2, h - 0.16, d / 2], [s * w / 2, h - 0.18, d / 2], body, [s, 0, 0]);
  },
  // Tow tractor, nose to +z: ballasted steel body, sloping bonnet with a grille, open seat behind the wheel.
  tug(g) {
    const paint = YELLOW, dark = hex(0x2b2d2f);
    g.finish(0, 0.4, 0.3).prism([[-0.98, 0.26], [1.0, 0.26], [1.04, 0.34], [1.04, 0.62], [0.98, 0.84], [0.22, 0.93], [0.16, 0.6], [-0.36, 0.56], [-0.46, 0.8], [-0.98, 0.76]], -0.42, 0.42, paint, false);
    // The sides as two convex plates each: bonnet, and the low body behind it.
    for (const s of [-1, 1]) {
      const x = s * 0.42, n = [s, 0, 0];
      g.quad([x, 0.26, 0.16], [x, 0.34, 1.04], [x, 0.62, 1.04], [x, 0.6, 0.16], paint, n).quad([x, 0.6, 0.16], [x, 0.62, 1.04], [x, 0.84, 0.98], [x, 0.93, 0.22], paint, n);
      g.quad([x, 0.26, -0.98], [x, 0.26, 0.16], [x, 0.6, 0.16], [x, 0.56, -0.36], paint, n).quad([x, 0.26, -0.98], [x, 0.56, -0.36], [x, 0.8, -0.46], [x, 0.76, -0.98], paint, n);
      // Mudguards with a non-slip step between them.
      g.box(s * 0.56, 0.62, -0.62, 0.28, 0.04, 0.74, paint, '').box(s * 0.56, 0.62, 0.68, 0.28, 0.04, 0.62, paint, '').box(s * 0.53, 0.3, 0.02, 0.22, 0.05, 0.62, dark, '');
    }
    g.finish(0, 0.35, 0.1).box(0, 0.5, 1.05, 0.56, 0.26, 0.03, dark, 'k').box(0, 0.34, 1.07, 1.02, 0.12, 0.06, dark, '').box(0, 0.4, -1.02, 0.7, 0.2, 0.08, dark, '');
    g.box(0, 0.66, -0.2, 0.46, 0.1, 0.42, RUBBER, '').box(0, 0.9, -0.43, 0.44, 0.38, 0.08, RUBBER, '');
    g.rod([0, 0.86, 0.2], [0, 1.08, 0.04], 0.022, 0.022, dark, 5).rod([0, 1.075, 0.045], [0, 1.1, 0.03], 0.19, 0.19, dark, 10);
    g.finish(0, 0.9, 0.05);
    for (const s of [-1, 1]) g.rod([s * 0.32, 0.72, 0.99], [s * 0.32, 0.72, 1.05], 0.07, 0.07, hex(0xdfe3e2), 8);
    g.finish(0, 0.4, 0.4).rod([0.3, 0.88, 0.5], [0.3, 1.16, 0.46], 0.025, 0.025, GREY, 6);
    for (const x of [-0.56, 0.56]) {
      wheel(g, x, -0.62, 0.3, 0.2);
      wheel(g, x, 0.68, 0.26, 0.17);
    }
    // Tow bar hooked on behind.
    g.finish(0, 0.45, 0.25).rod([0, 0.34, -1.0], [0, 0.12, -2.7], 0.03, 0.03, RED, 6).rod([-0.28, 0.12, -2.95], [0, 0.12, -2.7], 0.022, 0.022, RED, 5).rod([0.28, 0.12, -2.95], [0, 0.12, -2.7], 0.022, 0.022, RED, 5);
    wheel(g, 0.13, -2.2, 0.11, 0.05);
  },
  tractor(g, w, d, h) {
    utilityTractor(g, 0, 0.9, h);
    // Three-gang mower on the back.
    const deck = hex(0xc99a1c);
    g.finish(0, 0.6, 0.15);
    for (const x of [-1.15, 0, 1.15]) g.box(x, 0.24, -1.75, 1.1, 0.16, 1.25, tint(deck, 0.8), '').rod([x, 0.32, -1.75], [x, 0.44, -1.75], 0.2, 0.16, GREY, 7);
    for (const x of [-1.6, 1.6]) wheel(g, x, -2.5, 0.16, 0.1);
    g.rod([0, 0.5, -1.0], [0, 0.34, -1.7], 0.05, 0.05, GREY, 5, false);
  },
  // Ground power cart: battery box and coiled cable on two wheels.
  gpu(g, w, d, h) {
    g.finish(0, 0.35, 0.25).box(0, 0.28 + (h - 0.28) / 2, 0, w, h - 0.28, d - 0.3, hex(0x35506b), '');
    g.box(0, h - 0.2, d / 2 - 0.14, w - 0.16, 0.22, 0.02, hex(0x1f2326), '');
    g.rod([-w / 2 - 0.07, 0.62, -0.05], [-w / 2, 0.62, -0.05], 0.2, 0.2, RUBBER, 9);
    for (const s of [-1, 1]) {
      wheel(g, s * (w / 2 + 0.02), -0.15, 0.2, 0.07);
      g.rod([s * 0.2, 0.75, -d / 2 + 0.16], [s * 0.2, 1.0, -d / 2 - 0.02], 0.014, 0.014, GALV, 4, false);
    }
    g.rod([-0.2, 1.0, -d / 2 - 0.02], [0.2, 1.0, -d / 2 - 0.02], 0.016, 0.016, RUBBER, 5);
    g.block(0, 0, d / 2 - 0.3, 0.06, 0.3, 0.06, GREY);
  },
  // Wheeled dry-chemical extinguisher.
  extinguisher(g) {
    g.finish(0, 0.3, 0.35).rod([0, 0.22, 0], [0, 1.02, -0.1], 0.17, 0.17, hex(0xb9211b), 10, false).rod([0, 1.02, -0.1], [0, 1.14, -0.115], 0.17, 0.06, hex(0xb9211b), 10);
    for (const s of [-1, 1]) {
      wheel(g, s * 0.25, -0.02, 0.22, 0.06);
      g.rod([s * 0.12, 1.0, -0.1], [s * 0.14, 1.28, -0.3], 0.014, 0.014, GREY, 4, false);
    }
    g.rod([-0.14, 1.28, -0.3], [0.14, 1.28, -0.3], 0.016, 0.016, RUBBER, 5);
    g.finish(0, 0.4, 0.1).rod([0.2, 0.55, 0.1], [0.2, 0.9, 0.06], 0.035, 0.035, RUBBER, 5);
  },
  // Fuelling step ladder.
  ladder(g, w, d, h) {
    const col = hex(0xb9bdbf);
    g.finish(0, 0.35, 0.4);
    for (const s of [-1, 1]) g.rod([s * w * 0.45, 0, d / 2], [s * w * 0.36, h, 0], 0.022, 0.022, col, 4).rod([s * w * 0.45, 0, -d / 2], [s * w * 0.36, h - 0.1, 0], 0.018, 0.018, col, 4, false);
    for (let i = 1; i <= 4; i++) g.box(0, (i * h) / 5, d / 2 - (i * d) / 10, w * 0.78, 0.03, 0.1, col, '');
    g.box(0, h - 0.02, 0, w * 0.8, 0.04, 0.24, YELLOW, '');
  },
  cone(g) {
    g.finish(0, 0.4, 0.15).block(0, 0, 0, 0.36, 0.03, 0.36, tint(ORANGE, 0.8), 'b');
    g.rod([0, 0.03, 0], [0, 0.28, 0], 0.13, 0.08, ORANGE, 8, false).rod([0, 0.28, 0], [0, 0.45, 0], 0.08, 0.055, WHITE, 8, false).rod([0, 0.45, 0], [0, 0.7, 0], 0.055, 0.022, ORANGE, 8);
  },
  bench(g, w) {
    g.finish(WOOD, 0.45, 0.1);
    for (const z of [-0.14, 0, 0.14]) g.block(0, 0.43, z, w, 0.04, 0.115, TIMBER);
    for (const y of [0.62, 0.78]) g.box(0, y, -0.25, w, 0.11, 0.035, TIMBER, '');
    g.finish(0, 0.35, 0.25);
    for (const s of [-1, 1]) {
      g.block(s * (w / 2 - 0.2), 0, 0.14, 0.05, 0.43, 0.05, RUBBER);
      g.rod([s * (w / 2 - 0.2), 0, -0.16], [s * (w / 2 - 0.2), 0.85, -0.29], 0.025, 0.025, RUBBER, 4, false);
    }
  },
  bin(g, w, d, h) {
    g.finish(0, 0.45, 0.1).rod([0, 0, 0], [0, h - 0.18, 0], w * 0.42, w * 0.48, hex(0x6a5a48), 10, false).rod([0, h - 0.18, 0], [0, h, 0], w * 0.5, w * 0.24, hex(0x3a322a), 10);
  },
  planter(g, w, d, h) {
    g.finish(0, 0.55, 0.05).rod([0, 0, 0], [0, h * 0.75, 0], w * 0.3, w * 0.44, hex(0xb5ab98), 10, false).rod([0, h * 0.75, 0], [0, h, 0], w * 0.5, w * 0.5, hex(0xb5ab98), 10, false);
    g.disc(0, h - 0.05, 0, w * 0.48, hex(0x3a2d22), 10);
    const flowers = [hex(0xb5303a), hex(0xd9b13a), hex(0xe7e3da), hex(0x7d3f8c)];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = w * 0.36 * Math.sqrt((i + 0.5) / 9), x = Math.cos(a) * r, z = Math.sin(a) * r, y = h + 0.1 + (i % 3) * 0.05;
      g.rod([x, h - 0.06, z], [x * 1.1, y, z * 1.1], 0.02, 0.09, hex(0x47662c), 4, false).rod([x * 1.1, y - 0.01, z * 1.1], [x * 1.1, y + 0.04, z * 1.1], 0.05, 0.02, flowers[i % 4], 5);
    }
  },
  // Electrical cabinet on a pad.
  cabinet(g, w, d, h) {
    g.finish(0, 0.7, 0.05).block(0, -0.2, 0, w + 0.5, 0.3, d + 0.5, CONCRETE, 'b');
    g.finish(0, 0.35, 0.2).block(0, 0.1, 0, w, h - 0.1, d, hex(0x5d6f5c), 'b').box(0, h * 0.55, d / 2 + 0.01, 0.02, h - 0.35, 0.012, hex(0x2e372d), '').box(0.06, h * 0.55, d / 2 + 0.02, 0.03, 0.14, 0.03, GALV, '');
  },
  drums(g, w, d, h) { fitting(g, 'drums', w, d, h); },
};

/** Write the gear of one cluster. */
export function gear(g, cluster, heightAt) {
  for (const [what, x, z, bearing, home, w, d, h] of GEAR) {
    if (home !== cluster) continue;
    const y = heightAt(x, z);
    g.frame(x, Number.isFinite(y) ? y : 238.75, z, yawFor(bearing));
    DRAW[what](g, w, d, h);
  }
}
