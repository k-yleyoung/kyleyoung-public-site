// The two rows of ranch apartments that face each other across a mown court on West 3rd Street (view 5017, May 2026):
// brick street ends under white gable siding, white-sided court fronts with dark shutters, and paired patios split by a
// white privacy wall with an air conditioner beside each. The map had a storage shed for the east row and nothing for the west.
import { frame, group, windowOn, doorOn } from './corridor-photo-fronts.js';

const WHITE = '#e8e9e6', BRICK = '#5d4038', ROOF = '#55575c', DARK = '#2c3036', EAVE = 2.6, RIDGE = 5.3;

/** One row: `court` is its court wall [north, south], `back` the matching back corners, `parts` the z of each privacy wall. */
export function courtRow({ court: [n, s], back: [bn, bs], parts }) {
  const both = group(), near = group({ near: true }), far = group({ far: true }), east = bn[0] > n[0];
  const front = east ? frame(n, s) : frame(s, n), rear = east ? frame(bs, bn) : frame(bn, bs);
  const north = east ? frame(bn, n) : frame(n, bn), south = east ? frame(s, bs) : frame(bs, s);
  for (const f of [front, rear]) {
    both.quad(f, 0, -.8, f.L, EAVE + .8, 0, WHITE, 'SIDING').quad(f, 0, -.8, f.L, 1.15, .02, BRICK, 'BRICK');
    const mid = north.L / 2;
    both.face([f.p(-.35, EAVE - .12, .45), f.p(f.L + .35, EAVE - .12, .45), f.p(f.L + .35, RIDGE, -mid), f.p(-.35, RIDGE, -mid)], ROOF, 'SHINGLE', [f.n[0] * .4, 1, f.n[2] * .4]);
    near.box(f, -.35, EAVE - .26, f.L + .7, .16, .47, .1, '#f1f1ee', 'PLAIN', { bottom: true });
  }
  for (const f of [north, south]) {
    both.quad(f, 0, -.8, f.L, EAVE + .85, 0, BRICK, 'BRICK').face([f.p(0, EAVE, .03), f.p(f.L, EAVE, .03), f.p(f.L / 2, RIDGE - .04, .03)], '#e3e2d4', 'SIDING', f.n);
    near.box(f, f.L / 2 - .35, 4.05, .7, .7, .06, .04, '#d8d7cc', 'LOUVER');
    for (const [a, b, h, k] of [[-.45, f.L / 2, EAVE - .2, RIDGE], [f.L / 2, f.L + .45, RIDGE, EAVE - .2]]) near.face([f.p(a, h - .16, .3), f.p(b, k - .16, .3), f.p(b, k + .02, .3), f.p(a, h + .02, .3)], '#dfe0d6', 'PLAIN', f.n);
  }
  const at = z => (east ? z - n[1] : s[1] - z);
  for (const z of parts) {
    near.box(front, at(z) - .06, -.4, .12, 2.55, 2.3, 2.3, '#f3f4f3', 'PLAIN');
    far.box(front, at(z) - .06, -.4, .12, 2.55, 2.3, 2.3, '#f3f4f3', 'PLAIN');
    for (const d of [-1, 1]) {
      const u = (gap, w) => at(z) + d * gap - w / 2;
      if (u(6.2, 1) < .3 || u(6.2, 1) + 1.3 > front.L) continue;
      near.quad(front, Math.min(u(.1, 0), u(3.6, 0)), -.03, 3.5, .08, 2.6, '#c9c7c0', 'CONCRETE').face([front.p(Math.min(u(.1, 0), u(3.6, 0)), .05, 0), front.p(Math.max(u(.1, 0), u(3.6, 0)), .05, 0), front.p(Math.max(u(.1, 0), u(3.6, 0)), .05, 2.6), front.p(Math.min(u(.1, 0), u(3.6, 0)), .05, 2.6)], '#cfcdc6', 'CONCRETE', [0, 1, 0]);
      windowOn(near, front, u(2, .75), 1.15, .75, 1.0, '#eff0ee', .16); windowOn(near, front, u(5.3, 1), .6, 1, 1.55, '#eff0ee', .2);
      for (const [g, w, y, h] of [[2, .75, 1.1, 1.1], [5.3, 1, .55, 1.65]]) for (const k of [-1, 1]) near.quad(front, u(g, 0) + k * (w / 2 + .22) - .16, y, .32, h, .05, DARK);
      doorOn(near, front, u(3.4, .92), .92, 2.05, '#eceeec'); near.quad(front, u(3.4, .55), .75, .55, 1.0, .07, '#9aa6ab', 'GLASS');
      near.box(front, u(4.6, .8), -.3, .8, 1.05, 1.25, .8, '#7c8583', 'LOUVER', { back: true });
      far.quad(front, u(4.4, 2.8), .7, 2.8, 1.3, .04, '#a7adad');
    }
  }
  const c = [(n[0] + s[0]) / 2, (n[1] + s[1]) / 2];
  return { floorAt: [c[0] + (east ? -.3 : .3), c[1]], step: .1, groups: [both, near, far].map(g => g.data()) };
}
export const EAST_ROW = { court: [[-379.85, 2179.45], [-377.88, 2232.98]], back: [[-366.07, 2178.95], [-364.1, 2232.47]], parts: [2188.3, 2201.5, 2214.7, 2227.4] };
export const WEST_ROW = { court: [[-397.6, 2175], [-396.0, 2218.6]], back: [[-411.4, 2175.5], [-409.8, 2219.1]], parts: [2183.9, 2197.1, 2210.3] };
