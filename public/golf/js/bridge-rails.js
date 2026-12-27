// The rails of the street bridges that have no concrete wall (street-bridges.js), and the wire fence on one that has.
// Drawn piece by piece between two stations of the deck, like the deck itself (rail-district.js).
import { Color } from 'three';
import { MAT } from './houses.js';

const colour = (hex) => new Color(hex).toArray();
const PLANK = colour(0xb5afa1), CURB = colour(0xa8a396), POST = colour(0xd6d3c8), RUST = colour(0x7a4836), ZINC = colour(0x979d9d);

/** Kerb (m) along each edge under the rails, and how high it is. */
const CURB_WIDTH = .34, CURB_HEIGHT = .2;

/**
 * One rail of a deck between stations `a` and `b` ({x, z, nx, nz, along}); `edge` 1 or -1 is the side, `length` the deck's.
 * `height(x, z)` is the deck. Everything stands within PARAPET_WIDTH of the edge, where the cars meet the rail.
 */
export function drawRail(buf, a, b, { half, rail, fence }, edge, length, height) {
  const spot = (along, across, up) => {
    const t = (along - a.along) / (b.along - a.along || 1), nx = a.nx + (b.nx - a.nx) * t, nz = a.nz + (b.nz - a.nz) * t;
    const cx = a.x + (b.x - a.x) * t, cz = a.z + (b.z - a.z) * t, x = cx + nx * across * edge, z = cz + nz * across * edge;
    return [x, height(cx + nx * half * edge, cz + nz * half * edge) + up, z];
  };
  // A box from `s0` to `s1` along the deck, `w0` to `w1` across it (from the middle out) and `y0` to `y1` above it.
  const box = (s0, s1, w0, w1, y0, y1, tone, material, ends = true) => {
    const corners = (y) => [[s0, w0], [s0, w1], [s1, w1], [s1, w0]].map(([s, w]) => spot(s, w, y));
    const low = corners(y0), high = corners(y1), rise = y1 - y0;
    const face = (quad, wide) => buf.face(edge > 0 ? quad : quad.slice().reverse(), tone, material, edge > 0
      ? [[0, 0], [wide, 0], [wide, rise], [0, rise]] : [[0, rise], [wide, rise], [wide, 0], [0, 0]]);
    buf.face(edge > 0 ? high : high.slice().reverse(), tone, material, (edge > 0 ? high : high.slice().reverse()).map(([x, , z]) => [x, z]));
    for (const i of ends ? [0, 1, 2, 3] : [1, 3]) {
      const j = (i + 1) % 4;
      face([low[i], low[j], high[j], high[i]], i % 2 ? s1 - s0 : w1 - w0);
    }
  };
  const every = (step, draw, from = 0) => { for (let i = Math.ceil((a.along - from) / step - 1e-6); from + i * step < b.along - 1e-6 || (b.along >= length - 1e-6 && from + i * step <= length + 1e-6); i++) draw(from + i * step); };
  const s0 = a.along, s1 = b.along;
  if (rail === 'boards') {
    const step = length / Math.max(1, Math.round(length / 2.4));
    box(s0, s1, half - CURB_WIDTH, half, -.1, CURB_HEIGHT, CURB, MAT.CONCRETE, false);
    for (const y of [.31, .61, .91]) box(s0, s1, half - .26, half - .21, y, y + .19, PLANK, MAT.WOOD, false);
    every(step, (s) => { const c = Math.max(.08, Math.min(length - .08, s)); box(c - .08, c + .08, half - .21, half - .05, 0, 1.12, PLANK, MAT.WOOD); });
  } else if (rail === 'iron') {
    const [from, to] = [.5, length - .5], lo = Math.max(s0, from), hi = Math.min(s1, to);
    box(s0, s1, half - CURB_WIDTH, half, -.1, .06, CURB, MAT.CONCRETE, false);
    if (hi > lo) for (const y of [.12, .98]) box(lo, hi, half - .24, half - .18, y, y + .05, RUST, MAT.METAL, false);
    every(.17, (s) => { if (s > from && s < to) box(s - .012, s + .012, half - .222, half - .198, .17, .98, RUST, MAT.PLAIN); });
    for (const s of [.25, length - .25]) if (s >= s0 && s < s1 + 1e-6) {
      box(s - .25, s + .25, half - .42, half + .06, -.1, 1.12, POST, MAT.CONCRETE);
      box(s - .31, s + .31, half - .48, half + .12, 1.12, 1.26, POST, MAT.CONCRETE);
    }
  } else if (rail === 'beam') {
    const step = length / Math.max(1, Math.round(length / 1.9));
    box(s0, s1, half - .3, half - .25, .43, .55, ZINC, MAT.METAL, false);
    box(s0, s1, half - .27, half - .23, .55, .62, ZINC, MAT.METAL, false);
    box(s0, s1, half - .3, half - .25, .62, .74, ZINC, MAT.METAL, false);
    every(step, (s) => { const c = Math.max(.07, Math.min(length - .07, s)); box(c - .06, c + .06, half - .23, half - .09, -.05, .7, ZINC, MAT.METAL); });
  }
  if (fence === edge) {
    // Posts on the wall that bend in over the street at the top, and four rails; the wire itself reads as nothing from a car.
    const step = length / Math.max(1, Math.round(length / 3)), bend = [[.2, 2.2], [.3, 2.55], [.5, 2.85], [.78, 3.05]];
    for (const [w, y] of [[.2, .98], [.2, 1.75], [.2, 2.2], [.78, 3.03]]) box(s0, s1, half - w - .02, half - w + .02, y - .02, y + .02, ZINC, MAT.METAL, false);
    every(step, (s) => {
      const c = Math.max(.03, Math.min(length - .03, s));
      box(c - .03, c + .03, half - .23, half - .17, .9, 2.2, ZINC, MAT.METAL);
      for (let i = 1; i < bend.length; i++) {
        const [w0, y0] = bend[i - 1], [w1, y1] = bend[i];
        const quad = [spot(c - .03, half - w0, y0), spot(c + .03, half - w0, y0), spot(c + .03, half - w1, y1), spot(c - .03, half - w1, y1)];
        for (const q of [quad, quad.slice().reverse()]) buf.face(q, ZINC, MAT.METAL, [[0, 0], [.06, 0], [.06, .4], [0, .4]]);
      }
    });
  }
}
