// Milbank Mills on Brunswick Street, drawn from views 1905, 1900 and 5190 (June 2026) and 0924 and 0925 (2013, for the
// sides no newer photo shows): the 33 m white concrete elevator, the red brick mill with its two roof monitors, two
// slate-blue grain bins (storage-bins.js) under a 55 m steel leg with its spouts, the brick office and the big steel store. Corners come
// from crossed photo rays; bin and leg positions agree with the LiDAR returns that used to grow as trees there.
import { frame, group, windowOn, doorOn, overheadOn, glass } from './corridor-photo-fronts.js';

const UP = [0, 1, 0], WHITE = '#e3e2dc', DARK = '#3b3d41', BRICK = '#7c4336', TIN = '#d9d9d3', GREEN = '#3f7f6c', SLATE = '#5b6c85';
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const box4 = (x0, z0, x1, z1) => ({ south: frame([x0, z1], [x1, z1]), north: frame([x1, z0], [x0, z0]), west: frame([x0, z0], [x0, z1]), east: frame([x1, z1], [x1, z0]) });

/** Square tube between two points: spouts, legs and braces. */
function tube(g, p, q, w, c, sides = 4) {
  const d = q.map((v, i) => v - p[i]), l = Math.hypot(...d), t = d.map(v => v / l), flat = Math.hypot(t[0], t[2]);
  const a = flat < 1e-3 ? [1, 0, 0] : [-t[2] / flat, 0, t[0] / flat], b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]];
  const at = (o, i) => o.map((v, k) => v + (a[k] * Math.cos(i * 2 * Math.PI / sides + Math.PI / 4) + b[k] * Math.sin(i * 2 * Math.PI / sides + Math.PI / 4)) * w * .707);
  for (let i = 0; i < sides; i++) {
    const m = (i + .5) * 2 * Math.PI / sides + Math.PI / 4;
    g.face([at(p, i), at(p, i + 1), at(q, i + 1), at(q, i)], c, 'METAL', a.map((v, k) => v * Math.cos(m) + b[k] * Math.sin(m)));
  }
  return g;
}

export const ELEVATOR = [[816.95, 2515.2], [832.5, 2515.2], [832.5, 2532.6], [821.4, 2532.6], [821.4, 2527.4], [816.95, 2527.4]];
export function elevator() {
  const both = group(), near = group({ near: true }), T = box4(821.9, 2516.8, 832.5, 2527.6), S = box4(816.95, 2515.2, 821.95, 2527.4), A = box4(821.4, 2527.5, 832.5, 2532.6);
  for (const [plan, y0, y1] of [[rect(821.9, 2516.8, 832.5, 2527.6), -1.2, 33], [rect(816.95, 2515.2, 821.95, 2527.4), -1.2, 16.4], [rect(821.4, 2527.5, 832.5, 2532.6), -1.2, 7]]) {
    both.prism(plan, y0, y1, WHITE, 'CONCRETE', { topColour: '#9b9992', topMat: 'MEMBRANE' });
  }
  // Rain-stained middle bays, slip-form pilasters, dark copings and the tarred foot.
  both.quad(T.south, 2.5, 7, 2.5, 26, .03, '#cfcdc6', 'CONCRETE').quad(T.north, 3.4, 0, 3.6, 33, .03, '#d4d2cb', 'CONCRETE');
  for (const [f, y0, y1] of [[T.south, 7, 33], [T.north, 0, 33], [T.east, 0, 33], [T.west, 16.4, 33], [S.south, 4.6, 16.4], [S.west, 0, 16.4], [S.north, 0, 16.4], [A.south, 0, 7], [A.east, 0, 7]]) {
    const n = Math.max(1, Math.round(f.L / 2.65));
    for (let i = 0; i <= n; i++) near.box(f, Math.min(f.L - .3, Math.max(0, i * f.L / n - .15)), y0, .3, y1 - y0, .1, .1, '#ebeae5', 'CONCRETE', { top: false });
    near.box(f, -.08, y1 - .1, f.L + .16, .16, .14, .3, DARK);
  }
  for (const f of [S.west, S.north, A.south, A.east, T.east, T.north]) near.quad(f, 0, -1.1, f.L, 1.5, .115, DARK, 'CONCRETE');
  const louvre = (f, u, y, w = 1.1, h = 1.7) => near.box(f, u, y, w, h, .06, .06, '#6d6c68', 'LOUVER').box(f, u - .06, y - .1, w + .12, .1, .12, .12, '#c5c3bc');
  louvre(T.south, .8, 20.4); louvre(T.south, 8.6, 20.4); louvre(T.north, 1.1, 20.4); louvre(T.north, 5.2, 20.2, 2, 1.8); louvre(T.north, 1.1, 30); louvre(T.north, 8.6, 30);
  louvre(T.east, 1.2, 20.4); louvre(T.east, 8.6, 20.4); louvre(T.west, 5.6, 19.4, .8, 2.1); louvre(T.west, 2, 17.2, .8, 1.6); louvre(S.west, 2, 11.4, .8, 1.8); louvre(S.west, 8.8, 12.6, .8, 1.8);
  // Truck doors: grey roll-up in the short tower, dark side door in the drive shed.
  both.quad(S.south, .55, -.4, 3.75, 4.7, .05, '#96979a', 'SECTIONAL_GARAGE');
  near.box(S.south, .3, 4.3, 4.2, .4, .4, .4, '#b7b4ab', 'CONCRETE', { bottom: true });
  near.quad(A.west, 1.2, -.4, 3.4, 4.7, .05, '#55514c', 'SECTIONAL_GARAGE'); near.quad(A.east, .9, -.4, 3.4, 4.4, .05, '#33312f');
  near.box(A.south, .9, 7.1, 1.8, 1.2, -1.2, 1.5, '#a9aaa8', 'LOUVER', { back: true });
  for (const u of [9.1, 9.55]) near.quad(A.south, u, .3, .05, 7.6, .3, '#8f9294', 'METAL'); for (let y = .5; y < 7.6; y += .55) near.quad(A.south, 9.1, y, .5, .05, .3, '#8f9294', 'METAL');
  for (const [x, z] of [[817.2, 2528.6], [820.9, 2528.6], [823.4, 2536.4]]) near.post(x, z, .28, -.6, 1.3, '#3f8f72', 'METAL');
  // Head-house hoist on the roof, and the white hopper silo beside the drive shed.
  near.post(828.6, 2519.6, 1.5, 33, 34.2, '#8d8f8e', 'METAL'); for (const x of [826.6, 829.2]) near.post(x, 2520.6, .14, 33, 36.4, DARK, 'METAL', false); near.box(frame([826.5, 2520.7], [829.3, 2520.7]), 0, 36.3, 2.8, .16, 0, .14, DARK, 'METAL', { bottom: true, back: true });
  const silo = Array.from({ length: 10 }, (_, k) => [838.9 + 1.15 * Math.cos(k * Math.PI / 5), 2521.6 + 1.15 * Math.sin(k * Math.PI / 5)]);
  near.walls(silo, -.5, 6.1, '#e8e8e4', 'METAL'); silo.forEach((p, k) => { const q = silo[(k + 1) % 10]; near.face([[p[0], 6.1, p[1]], [q[0], 6.1, q[1]], [838.9, 6.8, 2521.6]], '#d2d3d0', 'METAL', UP); });
  // Open green steel stand with the load-out hopper, and its two spouts into the tower.
  const stand = [[833.6, 2507.6], [838.2, 2507.6], [838.2, 2513.2], [833.6, 2513.2]];
  for (const [x, z] of stand) near.post(x, z, .26, -.5, 14.4, GREEN, 'METAL', false);
  both.prism(rect(833.5, 2507.5, 838.3, 2513.3), 5.2, 8.7, GREEN, 'METAL', { bottom: true }); near.prism(rect(834.2, 2508.6, 837.4, 2512.2), 12.7, 15, '#4a8a70', 'METAL');
  for (const y of [11.1, 14.4]) near.walls(rect(833.5, 2507.5, 838.3, 2513.3), y, y + .22, GREEN, 'METAL');
  stand.forEach((p, k) => { const q = stand[(k + 1) % 4]; for (const [a, b] of [[8.7, 11.1], [11.3, 14.4], [.2, 5.2]]) tube(near, [p[0], a, p[1]], [q[0], b, q[1]], .12, GREEN); });
  for (const [z, y] of [[2518.6, 20.6], [2525, 21.4]]) tube(near, [835.4, 14.6, 2510.4], [832.6, y, z], .42, GREEN);
  tube(near, [836.2, 13.4, 2508], [843.4, 6.6, 2499], .4, GREEN);
  return { floorAt: [821, 2534.2], step: .05, groups: [both, near].map(g => g.data()) };
}

const HALL = rect(815.75, 2416.15, 838.45, 2456), LINK = rect(817.4, 2456, 838.45, 2492.8), REAR = rect(829.5, 2492, 863.6, 2514.85);
const YARD = [[838.45, 2438.2], [859.2, 2438], [862.9, 2447.9], [862.9, 2456.2], [864.3, 2459.8], [867.8, 2459.7], [870.8, 2467.7], [870.95, 2499.5], [863.6, 2499.5], [863.6, 2492], [838.45, 2492]];
export function mill() {
  const both = group(), near = group({ near: true }), far = group({ far: true }), H = box4(815.75, 2416.15, 838.45, 2456), K = box4(817.4, 2456, 838.45, 2492.8), Q = box4(829.5, 2492.8, 863.6, 2514.85);
  const monitor = (x0, z0, x1, z1, y0, y1, wall, trim, light) => {
    both.walls(rect(x0, z0, x1, z1), y0 - .3, y1, wall, 'SIDING').hipBand(rect(x0 - .5, z0 - .5, x1 + .5, z1 + .5), y1, rect(x0 + 2.4, z0 + 2.4, x1 - 2.4, z1 - 2.4), y1 + .55, TIN, 'METALROOF').slab(rect(x0 + 2.4, z0 + 2.4, x1 - 2.4, z1 - 2.4), y1 + .55, TIN, 'METALROOF');
    for (const f of Object.values(box4(x0, z0, x1, z1))) {
      near.box(f, -.5, y1 - .14, f.L + 1, .2, .52, .1, trim, 'PLAIN', { bottom: true });
      const n = Math.max(2, Math.round(f.L / 1.9)); for (let i = 0; i < n; i++) near.quad(f, (i + .18) * f.L / n, y0 + .25, .64 * f.L / n, y1 - y0 - .6, .04, light);
    }
  };
  both.walls(HALL, -1.4, 3, BRICK, 'BRICK').hipBand(rect(815.3, 2415.7, 838.9, 2456), 3, rect(823.4, 2423.6, 832.4, 2448.4), 5.35, TIN, 'METALROOF');
  monitor(823.6, 2423.8, 832.2, 2448.2, 5.35, 7.1, '#e6e3da', '#a63c30', '#33594c');
  both.prism(LINK, -1.4, 5.5, BRICK, 'BRICK', { topColour: '#6c6a66', topMat: 'MEMBRANE' }).prism(YARD, -1.6, 4.1, BRICK, 'BRICK', { topColour: '#d3d2cb', topMat: 'METALROOF' });
  both.walls(REAR, -1.4, 6.2, BRICK, 'BRICK').hipBand(rect(829.1, 2491.6, 864, 2515.3), 6.2, rect(836, 2499.6, 856, 2507.4), 7.3, TIN, 'METALROOF');
  monitor(836.2, 2499.8, 855.8, 2507.2, 7.3, 8.6, '#d8cda6', '#6d6a63', '#9b4236');
  for (const f of [H.north, H.west, H.east, Q.south, Q.east]) near.box(f, -.4, f === H.north || f === H.west || f === H.east ? 2.88 : 6.08, f.L + .8, .16, .46, .12, '#ecebe6', 'PLAIN', { bottom: true });
  // Street and rail sides of the brick mill: tall dark multi-pane sashes, a green door and the teal name board.
  const sash = (f, u, w = 1.7, y = .55, h = 2) => { near.box(f, u - .08, y - .1, w + .16, .1, .1, .1, '#b9b3a6', 'STONE').quad(f, u, y, w, h, .03, '#31403f').quad(f, u + .08, y + .08, w - .16, h - .16, .045, glass(.12), 'GLASS'); for (let i = 1; i < 4; i++) near.quad(f, u + i * w / 4 - .025, y, .05, h, .06, '#4d5a58'); near.quad(f, u, y + h / 2 - .03, w, .06, .06, '#4d5a58'); };
  for (const u of [.9, 4.4, 8.1, 14.4, 18.6]) sash(H.north, u);
  doorOn(near, H.north, 11.5, 1.35, 2.05, '#5f7d6d'); near.box(H.north, 10.1, 2.2, 4.2, .62, .1, .08, '#2f6269').label(H.north, 10.25, 2.29, 3.9, .44, .11, 'MILBANK MILLS, INC.', '#e9ece6');
  for (const u of [1.3, 4.9, 8.5, 12.1, 20.5, 25, 29.5, 34]) sash(H.west, u, 1.15, .5, 2.1); doorOn(near, H.west, 16.4, 1.1, 2.1, '#e4e2dc');
  // The office end toward Brunswick Street (5429, June 2026): a stepped brick front two storeys tall in the middle, the white shopfront
  // under its low south steps, the cream block wall round the corner and the roofed truck dock with its teal edges.
  const W = K.west, at = z => z - 2456, cream = '#e2d9c4', teal = '#4f8a78', white = '#e6e6e0';
  for (const [a, b, top] of [[2469, 2471.4, 6.1], [2471.4, 2476.5, 6.9], [2476.5, 2486.5, 8.5], [2486.5, 2488, 6.8], [2488, 2490.2, 6.25], [2490.2, 2492.8, 5.75]]) {
    both.quad(W, at(a), -1.4, b - a, top + 1.4, .05, BRICK, 'BRICK'); near.quad(frame([817.4, b], [817.4, a]), 0, 5.4, b - a, top - 5.4, .3, BRICK, 'BRICK');
    near.box(W, at(a) - .04, top, b - a + .08, .14, .12, .5, '#cfc8ba', 'STONE', { back: true });
    for (const s of [0, 1]) near.quad(frame(s ? [817.35, b] : [817.7, a], s ? [817.7, b] : [817.35, a]), 0, 5.4, .35, top - 5.4, 0, BRICK, 'BRICK');
  }
  both.quad(W, at(2484.6), -.8, 8.2, 5.85, .14, white, 'STUCCO').quad(K.south, 0, -1, 12.1, 6.55, .04, cream, 'BLOCK');
  near.box(W, at(2484.5), 5.0, 8.4, .16, .2, .2, '#d2d2cc').box(K.south, -.1, 5.5, 12.2, .22, .14, .3, teal, 'METAL', { back: true }).box(K.south, 1.05, .7, .2, 4.1, .2, .16, teal, 'METAL').box(K.south, .75, 4.7, .8, .85, .42, .38, teal, 'METAL', { bottom: true });
  near.quad(W, at(2486), 1.05, 3.5, 2.85, .16, '#26292b').quad(W, at(2490.1), .85, 1.35, 3.05, .16, '#26292b').quad(W, at(2490.22), .9, 1.1, 2.85, .18, white, 'DOOR').quad(W, at(2490.42), 2, .7, 1.5, .2, glass(.12), 'GLASS');
  for (let i = 0; i < 3; i++) near.quad(W, at(2486.1) + i * 1.12, 1.15, 1.04, 2.65, .18, glass(.1), 'GLASS');
  const round = (u, y, w, h, frameColour) => { const top = (o, d, c, m) => near.face([W.p(u - o, y - o, d), W.p(u + w + o, y - o, d), ...Array.from({ length: 5 }, (_, k) => W.p(u + w / 2 + (w / 2 + o) * Math.cos(k * Math.PI / 4), y + h + (w / 2 + o) * .7 * Math.sin(k * Math.PI / 4), d))], c, m, W.n); top(.12, .07, frameColour, 'PLAIN'); top(0, .09, glass(.2), 'GLASS'); near.quad(W, u, y + h * .5, w, .06, .1, frameColour); };
  for (const z of [2479.1, 2482.6]) round(at(z), 5.6, .95, 1.5, '#eceae3');
  for (const z of [2457.6, 2461.2, 2464.8, 2470, 2473.4, 2477.4, 2480.5]) round(at(z), 1.3, 1.1, 1.7, '#b9b3a6');
  near.box(W, at(2477.9), 4.45, 6.2, .75, .12, .08, '#e9ebe4').label(W, at(2478.1), 4.53, 5.8, .58, .14, 'MILBANK MILLS', '#2f6b55');
  for (const z of [2472.6, 2475.6, 2479.4, 2483.2]) { const s = 1; near.prism([[816.3, z - s], [817.3, z - s], [817.3, z + s], [816.3, z + s]], .2, 2.2 + (z % 1) * .5, '#4d6b38', 'LEAF', { topColour: '#5a7a40', topMat: 'LEAF' }); }
  both.walls(rect(819.5, 2476.5, 837.5, 2484.7), 5.4, 7.5, '#a9aba8', 'METAL').slab(rect(819.3, 2476.3, 837.7, 2484.9), 7.5, TIN, 'METALROOF'); near.box(frame([819.5, 2484.7], [837.5, 2484.7]), -.2, 7.36, 18.4, .16, .12, .1, '#a63c30');
  const dock = frame([829.5, 2492.8], [829.5, 2514.85]), lip = frame([826, 2492.8], [826, 2514.85]);
  both.quad(dock, 0, -1, dock.L, 7.2, .04, '#dcdbd4', 'BLOCK').prism(rect(826, 2492.8, 829.5, 2514.85), -1, 2.75, '#4c4a47', 'STONE', { topColour: '#a5a29a', topMat: 'CONCRETE' })
    .face([[825.6, 6.4, 2492.4], [825.6, 6.4, 2515.1], [829.6, 6.75, 2515.1], [829.6, 6.75, 2492.4]], TIN, 'METALROOF', UP); near.face([[825.6, 6.15, 2515.1], [825.6, 6.15, 2492.4], [829.6, 6.5, 2492.4], [829.6, 6.5, 2515.1]], '#b9ab93', 'WOOD', [0, -1, 0]);
  both.quad(frame([825.6, 2492.4], [825.6, 2515.1]), 0, 6.1, 22.7, .32, .02, teal, 'METAL'); near.quad(lip, 0, 2.42, lip.L, .36, .05, teal, 'METAL').quad(frame([825.6, 2515.1], [829.6, 2515.1]), 0, 6.1, 4, .4, .02, teal, 'METAL').quad(frame([829.6, 2492.4], [825.6, 2492.4]), 0, 6.1, 4, .4, .02, teal, 'METAL');
  for (const z of [2494, 2499.2, 2504.9, 2510.6]) near.post(826.15, z, .13, 2.75, 6.2, white, 'METAL', false);
  for (const y of [3.3, 3.85]) near.box(dock, 6.4, y, 9, .12, .14, .08, teal, 'METAL'); for (const u of [6.4, 10.8, 15.3]) near.box(dock, u, 2.75, .12, 1.2, .16, .1, teal, 'METAL');
  for (const u of [2.6, 13.4]) near.quad(dock, u, 4.7, 1, .5, .07, '#4b4640');
  far.quad(H.north, .9, .6, 20, 1.9, .03, '#4b3f3b').quad(H.west, 1.3, .6, 34, 1.9, .03, '#54423c');
  // South and east sides toward the truck yard: pale green shutters under brick arches, and a tan steel door.
  const shutter = (f, u) => { near.quad(f, u, 1.9, 1.7, 1.75, .05, '#a7b59d', 'PLAIN').face(Array.from({ length: 6 }, (_, k) => f.p(u + .85 + .85 * Math.cos(k * Math.PI / 5), 3.65 + .4 * Math.sin(k * Math.PI / 5), .05)), '#a7b59d', 'PLAIN', f.n).quad(f, u + .82, 1.9, .06, 2.1, .06, '#7c8a74').box(f, u - .12, 1.76, 1.94, .14, .1, .1, '#a59d90', 'STONE'); };
  for (let i = 0; i < 9; i++) shutter(Q.south, 7.8 + i * 2.9);
  for (const u of [1.4, 11.2]) shutter(Q.east, u); near.quad(Q.east, 4.6, -.6, 5, 4.8, .06, '#b8aa90', 'METAL');
  const east = frame([870.95, 2499.5], [870.8, 2467.7]); near.quad(east, 3, -.8, 4, 3.8, .05, '#8f8a80', 'SECTIONAL_GARAGE'); for (const u of [10, 16, 22]) sash(east, u, 1.4, 1, 1.5);
  // The slate-blue steel lean-to beside the bins.
  both.quad(frame([864.3, 2459.8], [859.2, 2438]), 0, -1.8, 22.4, 5.7, .9, SLATE, 'METAL'); both.quad(frame([870.8, 2467.7], [867.8, 2459.7]), 0, -1.8, 8.5, 5.8, .06, SLATE, 'METAL');
  return { floorAt: [814, 2430], step: .1, groups: [both, near, far].map(g => g.data()) };
}

/** Low brick pump house by the rail spur: a shed roof falling to the street and pale wood slats over the short end. */
export function pumpHouse() {
  const plan = [[820.1, 2400.3], [829.4, 2407.6], [832, 2404.3], [822.7, 2397.1]], both = group(), near = group({ near: true });
  both.prism(plan, -.8, 2.5, '#8a4a3b', 'BRICK', { topColour: '#b8b5ab', topMat: 'MEMBRANE' });
  for (let i = 0; i < 4; i++) near.box(frame(plan[(i + 1) % 4], plan[i]), -.15, 2.42, Math.hypot(plan[i][0] - plan[(i + 1) % 4][0], plan[i][1] - plan[(i + 1) % 4][1]) + .3, .14, .18, .2, '#a9a69d', 'PLAIN', { bottom: true });
  const slats = frame(plan[3], plan[2]); for (let i = 0; i < 8; i++) near.box(slats, .3 + i * 1.45, 1.3, .7, 1.1, .07, .07, '#dccfae', 'WOOD');
  return { floorAt: [825, 2400], step: .02, groups: [both, near].map(g => g.data()) };
}

export const LEG = [885.5, 2454.5];
/** Bucket-elevator leg over the bins: a guyed lattice mast with two casings, work platforms, and spouts down to every bin. */
export function grainLeg() {
  const [x, z] = LEG, near = group({ near: true }), far = group({ far: true }), both = group(), r = 1.05, posts = [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], pale = '#7fa294';
  for (const p of posts) near.post(...p, .16, -.6, 51, pale, 'METAL', false);
  for (let y = 0; y < 50; y += 5) posts.forEach((p, k) => { const q = posts[(k + 1) % 4], f = frame(p, q); near.face([f.p(0, y + (k % 2) * 5, 0), f.p(.12, y + (k % 2) * 5, 0), f.p(f.L, y + (1 - k % 2) * 5, 0), f.p(f.L - .12, y + (1 - k % 2) * 5, 0)], pale, 'METAL').quad(f, 0, y + 4.9, f.L, .12, .01, pale, 'METAL'); });
  for (const [dx, h] of [[-.45, 52.5], [.45, 52.5]]) near.post(x + dx, z, .42, -.4, h, GREEN, 'METAL', false);
  far.post(x, z, 1.1, -.4, 52, '#6f9a89', 'METAL', false);
  both.prism(rect(x - 1.1, z - .7, x + 1.1, z + .7), 52.3, 54.6, '#2f8f74', 'METAL', { bottom: true });
  for (const y of [47.5, 51.8]) { near.prism(rect(x - 2, z - 1.7, x + 2, z + 1.7), y, y + .14, GREEN, 'METAL', { bottom: true }); for (const f of Object.values(box4(x - 2, z - 1.7, x + 2, z + 1.7))) near.quad(f, 0, y + 1, f.L, .07, 0, pale, 'METAL').quad(f, 0, y + .5, f.L, .05, 0, pale, 'METAL'); }
  // The shorter leg beside it.
  near.post(x + 2.9, z + 1.5, .7, -.4, 34, GREEN, 'METAL', false); near.prism(rect(x + 2.1, z + .9, x + 3.7, z + 2.1), 34, 36, '#2f8f74', 'METAL', { bottom: true });
  const from = [x, 44, z];
  for (const [i, to] of [[883.5, 22.4, 2431.1], [887.8, 22.2, 2445], [865.5, 18.5, 2456.5], [914, 5, 2466]].entries()) tube(both, i === 3 ? [x, 34, z] : from, to, .42, i === 3 ? '#8b9ba0' : GREEN);
  tube(near, [x, 40, z], [885.8, 21.4, 2433.5], .3, GREEN); tube(near, [x, 38, z], [886.4, 21.6, 2442.8], .3, GREEN);
  for (const [a, b] of [[865.5, 2456.5, 18.5], [923.2, 2469.6, 32]].map(([lx, lz, h]) => [[lx, lz], h])) {
    both.post(...a, .8, -3, b - 1.6, a[0] > 900 ? '#7c6a58' : GREEN, 'METAL', false); both.prism(rect(a[0] - .9, a[1] - .7, a[0] + .9, a[1] + .7), b - 1.6, b, '#2f8f74', 'METAL', { bottom: true });
    for (const s of [-.8, .8]) near.post(a[0] + s, a[1] + .8, .12, -3, b - 1, pale, 'METAL', false);
  }
  tube(both, [923.2, 30.2, 2469.6], [898, 7, 2461], .42, '#8b9ba0');
  for (const to of [[861, 5, 2468], [857, 5, 2458], [860, 5, 2446]]) tube(near, [865.5, 16.5, 2456.5], to, .28, GREEN);
  return { floorAt: LEG, step: .05, groups: [both, near, far].map(g => g.data()) };
}

const OFFICE = [[884.34, 2521.67], [898.91, 2522.07], [899.97, 2483.9], [885.41, 2483.48]];
export function office() {
  const both = group(), near = group({ near: true }), brick = '#a5603f', [a, b, c, d] = OFFICE, eave = 3.5, ridge = 4.9;
  const s = frame(a, b), n = frame(c, d), e = frame(b, c), w = frame(d, a);
  for (const f of [s, n]) both.face([f.p(0, -1, 0), f.p(f.L, -1, 0), f.p(f.L, eave, 0), f.p(f.L / 2, ridge, 0), f.p(0, eave, 0)], brick, 'BRICK', f.n);
  for (const f of [e, w]) both.quad(f, 0, -1, f.L, eave + 1, 0, brick, 'BRICK').face([f.p(-.4, eave - .1, .4), f.p(f.L + .4, eave - .1, .4), f.p(f.L + .4, ridge + .06, -s.L / 2), f.p(-.4, ridge + .06, -s.L / 2)], '#e2e2dc', 'METALROOF', [f.n[0], 5, f.n[2]]);
  both.quad(s, 5.65, -.2, 3.3, 3.2, .05, '#e6e7e3', 'SECTIONAL_GARAGE'); near.box(s, 5.45, 3.02, 3.7, .74, .12, .1, '#2c5a86').label(s, 5.6, 3.14, 3.4, .5, .13, 'MILBANK MILLS, INC.', '#eef0ee');
  windowOn(near, s, 1.2, 1.25, .9, 1.1, '#efefec', .2); windowOn(near, s, 3.3, 1.25, 1.1, 1.1, '#efefec', .2); windowOn(near, s, 10.8, 1.15, 1.6, 1.2, '#efefec', .2); near.quad(s, 13, 0, .9, 2.1, .05, '#6b6259', 'DOOR');
  for (const f of [e, w]) for (const u of [4, 11, 18, 25, 32]) windowOn(near, f, u, 1.2, 1.4, 1.2, '#efefec', .2);
  for (const f of [s, n]) for (const [u, v, y, h] of [[-.4, f.L / 2, eave - .1, ridge + .06], [f.L / 2, f.L + .4, ridge + .06, eave - .1]]) near.face([f.p(u, y - .2, .4), f.p(v, h - .2, .4), f.p(v, h, .4), f.p(u, y, .4)], '#4a4643', 'PLAIN', f.n);
  return { floorAt: [891.6, 2523.4], step: .05, groups: [both, near].map(g => g.data()) };
}

const STORE = [[904.6, 2532.4], [941.1, 2533.5], [942.9, 2472.1], [906.3, 2471]];
export function steelStore() {
  const both = group(), near = group({ near: true }), [a, b, c, d] = STORE, eave = 5, ridge = 14.1, wall = '#c2c7c9';
  const s = frame(a, b), n = frame(c, d), e = frame(b, c), w = frame(d, a);
  for (const f of [s, n]) {
    both.face([f.p(0, .3, 0), f.p(f.L, .3, 0), f.p(f.L, eave, 0), f.p(f.L / 2, ridge, 0), f.p(0, eave, 0)], wall, 'METAL', f.n).quad(f, -.1, -3, f.L + .2, 3.4, .08, '#a7a49b', 'CONCRETE');
    near.box(f, 21, 2.2, 1.2, 1, .06, .06, '#3f464a', 'LOUVER').box(f, f.L / 2 - .5, 11.6, 1, 1, .06, .06, '#6f7678', 'LOUVER'); doorOn(near, f, 24.6, 1, 2.1, '#8d9397');
  }
  for (const f of [e, w]) {
    both.quad(f, 0, .3, f.L, eave - .3, 0, wall, 'METAL').quad(f, -.1, -3, f.L + .2, 3.4, .08, '#a7a49b', 'CONCRETE')
      .face([f.p(-.3, eave - .1, .4), f.p(f.L + .3, eave - .1, .4), f.p(f.L + .3, ridge + .05, -s.L / 2), f.p(-.3, ridge + .05, -s.L / 2)], '#e0e0da', 'METALROOF', [f.n[0], 4, f.n[2]]);
    for (const u of [6, 20, 34, 48]) near.box(f, u, 1.2, 2.2, 1.1, .06, .06, '#5a6266', 'LOUVER');
    near.quad(f, 0, .55, f.L, .05, .5, '#9aa0a2', 'METAL');
  }
  near.box(e, 24, ridge, 10, .5, -s.L / 2 + .8, 1.6, '#a9adab', 'METAL', { back: true });
  return { floorAt: [903, 2500], step: .2, groups: [both, near].map(g => g.data()) };
}
