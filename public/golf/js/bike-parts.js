// Parts more than one bike has: the plate and the chain.
import { MAT } from './bike-kit.js';

const { STEEL, BLACK } = MAT;
/** Chain links come in pairs: this far apart, so the runs repeat after it. */
export const LINK = 0.03175;

/** A motorcycle plate, 18 by 10 cm, facing back, on its bracket. */
export function plate(K, [x, y, z], tilt) {
  const c = Math.cos(tilt), s = Math.sin(tilt), P = (u, v, d = 0) => [x + u * .0889, y + v * .0508 * c + d * s, z - v * .0508 * s + d * c], n = [0, s, c];
  // carPlate reads u from the left as seen from behind: right is +x there.
  K.face({ f: 15, c: [1, 1, 1] }, P(-1, -1), P(1, -1), P(1, 1), n, n, n, [[-1, -1, 2], [1, -1, 2], [1, 1, 2]]);
  K.face({ f: 15, c: [1, 1, 1] }, P(-1, -1), P(1, 1), P(-1, 1), n, n, n, [[-1, -1, 2], [1, 1, 2], [-1, 1, 2]]);
  K.block(BLACK, [.18, .1, .004], [x, y, z - .004], [-tilt, 0, 0], 0);
}

/** Chain: two runs of paired links between the sprockets, and the band wrapped round each. */
export function chain(K, B, tags) {
  const [x, y0, z0, r0, r1] = B.chain, [y1, z1] = [B.rear[0], B.wheelbase / 2], { near } = K, D = Math.hypot(y1 - y0, z1 - z0);
  const base = Math.atan2(y1 - y0, z1 - z0), swing = Math.asin((r1 - r0) / D);
  for (const side of [1, -1]) { // the tight run on top, the slack one below
    const a = base + side * swing, dir = [Math.sin(a), Math.cos(a)], off = [side * Math.cos(a), -side * Math.sin(a)];
    const from = [y0 + off[0] * r0, z0 + off[1] * r0], len = D * Math.cos(swing), n = near ? Math.round(len / LINK) : 1, step = len / n;
    const moving = [side > 0 ? 14 : 15, tags.swing[1], tags.swing[2], a];
    K.part(near ? moving : tags.swing);
    for (let i = 0; i < n; i++) {
      const at = (t) => [x, from[0] + dir[0] * t, from[1] + dir[1] * t], tilt = -a;
      if (near) K.block(STEEL, [.017, .0135, step * .56], at((i + .28) * step), [tilt, 0, 0], 0);
      if (!i) K.part(near ? tags.swing : K.m.tag).block(near ? BLACK : STEEL, near ? [.0125, .012, len] : [.014, .014, len], at(len / 2), [tilt, 0, 0], 0).part(near ? moving : tags.swing);
    }
  }
  if (!near) { K.part(); return; }
  K.part(tags.swing);
  const wrap = (y, z, r, a0, a1, n) => { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + .5) / n; K.block(i % 2 ? BLACK : STEEL, [i % 2 ? .0125 : .017, .0135, Math.abs(a1 - a0) * r / n * 1.02], [x, y + r * Math.cos(a), z + r * Math.sin(a)], [a, 0, 0], 0); } };
  wrap(y1, z1, r1, -base + -swing, Math.PI - base + swing, 20);
  K.part();
}
