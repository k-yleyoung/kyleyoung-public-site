// Steel halls, sheds and works that had only their outline and a flat or guessed roof, each drawn whole from its newest street photo
// (the number stands at every builder). Site kit of corridor-photo-fronts.js, registered in landmark-business-fronts.js.
// Heights are metres above the building's floor; u runs from the viewer's left along a wall.
import { frame, grid, group, rectShop, windowOn, doorOn, rollUpOn, fpost, freeBoard, site, glass, wallPoly, shrub } from './corridor-photo-fronts.js';

/** A hall whose north side runs from nw to ne and that reaches `deep` metres to the south. */
export function hall(nw, ne, deep, o) {
  const f = frame(nw, ne);
  return rectShop(grid(nw, Math.atan2(ne[1] - nw[1], ne[0] - nw[0])), [0, 0, f.L, deep], { below: -1.2, ov: .25, ...o });
}
const at = (f, u, d) => [f.p(u, 0, d)[0], f.p(u, 0, d)[2]];
const EAST_WEST = (top, more) => ({ type: 'gable', along: 'a', top, ...more }), NORTH_SOUTH = (top, more) => ({ type: 'gable', along: 'b', top, ...more });
export const pipe = (g, f, u, h, c, foot = null) => { g.box(f, u - .07, 0, .14, h, .13, .13, c, 'METAL', { top: false }); if (foot) g.box(f, u - .1, 0, .2, .35, .2, .2, foot, 'METAL'); };
export const louvre = (g, f, u, y, w, h, c = '#a9aca6') => g.box(f, u, y, w, h, .07, .07, c, 'LOUVER', { top: false });
export const plate = (g, f, u, y, w, h, c, m = 'PLAIN', d = .05) => g.box(f, u, y, w, h, d, d, c, m, { top: false });
/** Lettering stretched to its board. */
export const letters = (g, f, u, y, w, h, d, text, ink, font = "900 PXpx Arial, Helvetica, sans-serif", stroke = null) => g.label(f, u, y, w, h, d, text, ink, { drawLettering(c, W, H) {
  c.font = font.replace('PX', (H * .98).toFixed(1)); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink;
  c.save(); c.translate(W / 2, H * .53); c.scale(W * .97 / Math.max(1, c.measureText(text).width), 1); if (stroke) { c.strokeStyle = stroke; c.lineWidth = H * .16; c.lineJoin = 'round'; c.strokeText(text, 0, 0); } c.fillText(text, 0, 0); c.restore();
} });
/** A lean-to against frame f: roof from yIn at the wall down to yOut at depth d, closed by walls of the same steel. */
export function leanTo(o, f, u, w, d, yIn, yOut, wall, roof, mat = 'METAL', over = .25) {
  const { shell, near, far } = o, front = [f.p(u, -1, d), f.p(u + w, -1, d), f.p(u + w, yOut, d), f.p(u, yOut, d)];
  shell.face([f.p(u - over, yOut - .08, d + over), f.p(u + w + over, yOut - .08, d + over), f.p(u + w + over, yIn, 0), f.p(u - over, yIn, 0)], roof, 'METALROOF', [f.n[0] * .3, 1, f.n[2] * .3]);
  for (const g of [near, far]) {
    g.face(front, wall, mat, f.n);
    for (const [x, s] of [[u, -1], [u + w, 1]]) g.face([f.p(x, -1, 0), f.p(x, -1, d), f.p(x, yOut, d), f.p(x, yIn, 0)], wall, mat, f.t.map(v => v * s));
  }
  near.quad(f, u - over, yOut - .26, w + 2 * over, .2, d + over, '#e9eae7');
  return frame(f.p(u, 0, d).filter((_, i) => i !== 1), f.p(u + w, 0, d).filter((_, i) => i !== 1));
}

/** Brunswick Street warehouse (1839, May 2026): beige ribbed steel on a raised pad, four downpipes and two louvres to the south. */
export function beigeWarehouse() {
  const beige = '#cfc8b3', o = hall([737.05, 3269.4], [782.3, 3269.41], 67.7, { eave: 9.35, wall: beige, roofColour: '#d6d4c9', fascia: '#b9b3a0', below: -2.6, roof: EAST_WEST(10.9) }), { near, faces: { s, e } } = o;
  for (const u of [8.3, 19.3, 33.2, 44.9]) pipe(near, s, u, 9.2, '#aaa593', '#eeeeea');
  for (const u of [1, 11.3, 21.9, 30.6, 41.4]) near.box(s, u, 8.1, .9, .1, .35, .35, '#8d897b', 'METAL', { bottom: true });
  louvre(near, s, 20.3, 7.1, 1.25, 1.3); louvre(near, s, 40, 7.1, 1.25, 1.3);
  plate(near, e, 40.2, 0, 2.2, 3.2, '#e9eae6', 'DOOR'); plate(near, e, 43.9, 0, 1, 2.2, '#a9b2b6', 'DOOR');
  for (const u of [24.2, 47]) near.box(e, u, 6.7, .7, .18, .25, .25, '#6d6b62', 'METAL');
  near.box(e, 58, 0, 1.1, .7, .7, .6, '#5d6163', 'METAL');
  return site([785, 3303], o);
}

/** Corporate Drive works (5493, Jun 2023): white steel under a low dark-edged gable, smoke stack, overhead door over green glazing. */
export function corporateWorks() {
  const white = '#dfe0db', dark = '#4b4d4d', o = hall([1375.04, 3166.86], [1451.7, 3165.65], 48.4, { eave: 6.1, wall: white, roofColour: '#e5e5e3', fascia: dark, roof: EAST_WEST(7.65) }), { near, faces: { s, w, e } } = o;
  // The south front: door, brown door, dust collector, the white addition and the board fence.
  plate(near, s, .5, 0, 3.05, 4.95, '#8b8e90'); near.quad(s, .62, 2.45, 2.8, 2.4, .06, '#b4b5bb', 'SECTIONAL_GARAGE').quad(s, .62, .05, 2.8, 2.35, .06, [0, .12, .1], 'GLASS');
  for (let i = 0; i < 5; i++) near.quad(s, .62 + i * .69, .05, .07, 2.35, .07, '#5d7f72'); for (const y of [.05, .8, 1.55, 2.3]) near.quad(s, .62, y, 2.8, .07, .07, '#5d7f72');
  plate(near, s, 3.85, 0, .95, 2.15, '#5d4a40', 'DOOR'); plate(near, s, 8.8, 0, .85, 2.15, '#4c4a48', 'DOOR'); near.box(s, 8.7, 3.9, 1.1, .8, .5, .5, '#4a4b4c', 'METAL', { bottom: true });
  leanTo(o, s, 16.6, 7, 3.4, 3.8, 3.5, white, '#e9e9e7'); leanTo(o, s, 24, 5, 2.4, 3.6, 3.3, '#d3d4cf', '#e9e9e7');
  near.box(s, 29.6, 2.4, 4.1, 1.1, 1.4, 1.4, '#6f8296', 'METAL', { bottom: true }).box(s, 30.6, 3.5, 2, 1.8, 1.2, 1.2, '#8b9aa8', 'METAL'); plate(near, s, 30.2, 0, 2.6, 2.3, '#6b3a34');
  near.box(s, 33.8, -.1, 17, 2.05, 1.6, .06, '#a5876a', 'WOOD', { back: true });
  for (const u of [35, 59.6, 67]) plate(near, s, u, 2.4, .9, 1.1, '#5a5450'); for (const u of [59.6, 67]) plate(near, s, u, .7, .9, 1, '#5a5450');
  // The west end: louvres, two lean-tos and the hedge of bushes at its foot.
  louvre(near, w, 38.2, 4.15, 2.6, 1.4, '#9b9d99'); louvre(near, w, 38.2, .7, 2.6, 1.3, '#9b9d99'); plate(near, w, 32.5, 4.3, 1.1, 1.1, '#b9bab4'); plate(near, w, 34.3, 1.5, .95, .95, '#7f807c');
  const lean = leanTo(o, w, 11.9, 14, 7, 5.9, 4, white, '#eeeeeb'); windowOn(near, lean, 3, 1.6, 1.2, .85, '#ecece8'); windowOn(near, lean, 11.6, 1.5, 1, .9, '#6a4a3c');
  leanTo(o, w, 26.1, 7, 2.6, 4.1, 3.5, '#d2cbb8', '#e9e6da');
  for (const [u, r] of [[32.2, .8], [34.6, .6], [38.9, .75], [42, .7]]) shrub(near, at(w, u, 1.3), r, r * 1.2, '#49603a');
  leanTo(o, e, 15.5, 16, 7.6, 5.6, 4, white, '#e5e5e3');
  const [x, , z] = s.p(3.4, 0, -3.2); o.shell.post(x, z, .75, 6, 8.9, '#8d6f5c', 'METAL'); near.post(x, z, 1.25, 8.9, 9.05, '#6d5a4e', 'METAL').post(x, z, 1.9, 6.1, 6.6, '#e9e9e6', 'METAL'); near.post(...s.p(2, 0, -3).filter((_, i) => i !== 1), .14, 6, 8.2, '#eeeeec');
  return site([1376, 3217], o);
}

/** Elks lodge, Harvester Road (5310, May 2026): white steel under a green roof, a gabled entry; the board's words are too small to read, so it carries the lodge's name from the map. */
export function elksLodge() {
  const white = '#e6e9ea', green = '#7f9b8b', o = hall([934.84, 3015.59], [959.05, 3015.24], 47.6, { eave: 3.8, wall: white, roofColour: green, fascia: '#6f8a7b', rake: '#6f8a7b', ov: .45, roof: NORTH_SOUTH(7.6) }), { near, shell, far, faces: { s, w, e } } = o, a = 9.35, b = 14.6, d = 2.1;
  for (const g of [near, far]) { g.face([s.p(a, -1, d), s.p(b, -1, d), s.p(b, 2.55, d), s.p(12, 3.65, d), s.p(a, 2.55, d)], white, 'METAL', s.n); for (const [u, k] of [[a, -1], [b, 1]]) g.face([s.p(u, -1, 0), s.p(u, -1, d), s.p(u, 2.55, d), s.p(u, 2.55, 0)], white, 'METAL', s.t.map(v => v * k)); }
  for (const [u, y] of [[a - .75, 2.4], [b + .75, 2.4]]) shell.face([s.p(u, y, d + .35), s.p(12, 3.85, d + .35), s.p(12, 3.85, 0), s.p(u, y, 0)], green, 'METALROOF', [0, 1, 0]);
  for (const [u0, y0, u1, y1] of [[a - .75, 2.4, 12, 3.85], [12, 3.85, b + .75, 2.4]]) near.face([s.p(u0, y0 - .2, d + .36), s.p(u1, y1 - .2, d + .36), s.p(u1, y1 + .02, d + .36), s.p(u0, y0 + .02, d + .36)], '#6f8a7b', 'PLAIN', s.n);
  plate(near, s, 11.5, 0, 1.05, 2.15, '#2c2d2e', 'PLAIN', d + .05); near.quad(s, 11.62, .15, .8, 1.85, d + .07, glass(.25), 'GLASS');
  letters(near, s, 11.45, 2.7, 1.1, .33, d + .03, 'ELKS', '#4a4d4f'); // a second line of three marks under it is not legible
  near.box(s, 12, 4.9, .3, .55, .25, .25, '#8b8f90', 'METAL');
  freeBoard(near, s, 4.5, 1.85, 1.95, 1.2, .12, '#f0f0ec', ['CHILLICOTHE', 'ELKS LODGE'], '#4a4b4c', { edge: '#55585a' });
  for (const u of [2.6, 22]) near.box(s, u, 0, .95, .85, 1.1, .9, '#6c7173', 'METAL');
  for (const [f, u, r] of [[w, 45.5, 1.2], [w, 27, 1], [s, 16.6, .45], [s, 17.7, .5], [s, 20.3, .45], [e, 2, 1.1]]) shrub(near, at(f, u, 1), r, r * 1.5, '#4d6a3e');
  plate(near, w, 31.5, 0, 1.05, 2.15, '#4d5357', 'DOOR'); plate(near, w, 33.2, 0, 1, 2.15, '#4d5357', 'DOOR');
  leanTo(o, e, 14, 7.6, 5, 3.6, 2.9, white, green); leanTo(o, e, 28.5, 5.2, 7.5, 3.6, 2.8, white, green); leanTo(o, e, 42.4, 5.2, 6.9, 3.6, 2.8, white, green);
  return site([946.8, 3066.5], o);
}

/** Ryan Lane hall (5333, Jun 2026): pale grey steel, a low gable toward the lane, dark downpipes and brown doors. */
export function ryanGreyHall() {
  const grey = '#cdd1cd', brown = '#5e5548', o = hall([1364.12, 2974.57], [1413.5, 2973.47], 54.95, { eave: 6.5, wall: grey, roofColour: '#c3c7c3', fascia: '#8f938f', roof: EAST_WEST(7.75) }), { near, faces: { w, n } } = o;
  for (const u of [11.8, 21, 30.6, 40.2]) pipe(near, n, u, 6.3, '#5b6062');
  for (const [f, u] of [[w, 25.5], [w, 44.3], [n, 10.6], [n, 41.1]]) doorOn(near, f, u, 1, 2.25, brown);
  near.box(w, 22, .2, .8, 1.2, .3, .3, '#8c6a4d', 'METAL').box(w, 45, 4.95, .35, .2, .3, .3, '#55585a', 'METAL').box(n, 41.2, 4.9, .6, .15, .5, .5, '#55585a', 'METAL'); plate(near, n, 44.7, 1.1, .4, .6, '#8a8e8c'); plate(near, n, 48, 1.4, .5, .6, '#8a8e8c');
  return site([1362, 3002], o);
}

/** North Missouri Construction (5497, Jun 2026): cream steel over a brown wainscot, tan roof, the big dark sliding doors half open. */
export function constructionShop() {
  const cream = '#e4e1d8', brown = '#4d4541', o = hall([1396.92, 3603.01], [1419.16, 3603.33], 42.4, { eave: 4.75, wall: cream, roofColour: '#ab9d8b', fascia: brown, ov: .8, roof: NORTH_SOUTH(8), holes: { w: [[15.6, 24.4, 0, 4.4]] } }), { near, far, faces: { w, n, s, e } } = o;
  for (const f of [n, s, e]) near.quad(f, 0, -.4, f.L, 1.4, .02, brown, 'METAL'); near.quad(w, 0, -.4, 10.4, 1.4, .02, brown, 'METAL').quad(w, 29, -.4, 13.4, 1.4, .02, brown, 'METAL');
  for (const [u, k] of [[10.4, 5.2], [24.4, 4.6]]) plate(near, w, u, 0, k, 4.55, '#57524e', 'METAL', .12); near.quad(w, 10.4, 4.4, 18.6, .3, .16, brown); far.quad(w, 10.4, 0, 18.6, 4.5, .03, '#4b4643');
  near.quad(w, 15.6, 0, 8.8, 4.4, -5, '#24221f').face([w.p(15.6, 0, 0), w.p(15.6, 0, -5), w.p(15.6, 4.4, -5), w.p(15.6, 4.4, 0)], '#36322e', 'METAL', w.t).face([w.p(24.4, 0, 0), w.p(24.4, 0, -5), w.p(24.4, 4.4, -5), w.p(24.4, 4.4, 0)], '#36322e', 'METAL', w.t.map(v => -v)).slab([[15.6, 0], [24.4, 0], [24.4, -5], [15.6, -5]].map(([u, d]) => w.p(u, 0, d).filter((_, i) => i !== 1)), .03, '#7b766d', 'CONCRETE');
  for (const u of [30, 34, 38.6]) windowOn(near, w, u, 1.35, 1.8, .95, '#3f3b38');
  pipe(near, w, .2, 4.6, '#d9d6cc'); near.box(n, 22, 4.5, .2, 1.6, .4, .2, '#6e7274', 'METAL'); near.quad(n, 0, 4.65, n.L, .08, .03, '#c9c5ba');
  return site([1395, 3622], o);
}

/** The plant south of US 36 (5346, Jun 2026): tall white ribbed steel, one dark overhead door, two docks with hoods, a lower east half. */
export function whitePlant() {
  const white = '#e3e4df', big = hall([1640.37, 3605.9], [1684.4, 3605.9], 75.3, { eave: 9.4, wall: white, roofColour: '#d9dad6', fascia: '#cfd0cb', roof: EAST_WEST(11.5) }), low = hall([1684.4, 3605.7], [1762.6, 3605.8], 76.3, { eave: 7.1, wall: white, roofColour: '#d9dad6', fascia: '#cfd0cb', roof: EAST_WEST(9.2) }), { near, far, faces: { s } } = big;
  plate(near, s, 14.9, 0, 5.1, 5.35, '#d2d3ce'); near.quad(s, 15.05, 0, 4.8, 5.2, .06, '#26282a', 'SECTIONAL_GARAGE'); far.quad(s, 15.05, 0, 4.8, 5.2, .04, '#2b2d2f'); plate(near, s, 32.9, 0, 1.05, 2.2, '#eeeeec', 'DOOR');
  for (const u of [35.7, 39.7]) { near.box(s, u, .9, 3.2, 2.75, .75, .75, '#4c5052', 'METAL').quad(s, u + .5, 1, 2.2, 2.2, .77, '#1f2122'); far.quad(s, u, .9, 3.2, 2.75, .05, '#4c5052'); }
  for (const u of [21.3, 30, 43.8]) pipe(near, s, u, 9.3, '#c3c5c0'); for (const u of [11.8, 17.3, 29.6, 37.2, 39.9]) near.box(s, u, 6.7, .45, .3, .4, .4, '#70757a', 'METAL', { bottom: true });
  const dock = leanTo(low, low.faces.s, .1, 16.7, 10.9, 5, 4.3, white, '#dcddd8'); near.quad(dock, 6, 1, 3, 2.8, .06, '#c6c8c4', 'SECTIONAL_GARAGE').quad(dock, 11, 1, 3, 2.8, .06, '#c6c8c4', 'SECTIONAL_GARAGE');
  for (const u of [22, 38, 54, 70]) pipe(low.near, low.faces.s, u, 7, '#c3c5c0');
  // Two rust-red containers by the loading door (in the photo and the 2024 aerial alike) and the units on both roofs.
  for (const [u, c] of [[6.4, '#a8584a'], [22.2, '#a04f42']]) for (const g of [near, far]) g.box(s, u, 0, 6.1, 2.6, 5, 2.4, c, g === near ? 'ROLL_UP' : 'METAL', { back: true });
  const top = low.faces.s; for (const [u, d, w] of [[13, -20, 4], [31, -18, 4], [31, 3, 4], [49, 21, 4]]) if (d < 0) low.near.box(top, u, 7.6, w, 1.5, d, 2.6, '#c6c1b6', 'METAL', { back: true });
  return site([1660, 3683.5], big, low);
}

/** Brick warehouse by the Hamilton ramp (5655, Apr 2026): fifteen dock doors under a deep eave, ribbed gable gone rusty. Its paint tag is left out. */
export function dockWarehouse() {
  const brick = '#ab7768', angle = Math.atan2(3893.82 - 3894.69, .38 + 21.78), g = grid([-21.78, 3894.69], angle), roof = '#dedcd5', o = rectShop(g, [1.5, 0, 20.7, 51], { eave: 4.45, wall: brick, wallMat: 'BRICK', gableColour: '#b9b5ad', gableMat: 'METAL', roofColour: roof, fascia: '#c8c5bd', ov: .25, below: -1, roof: NORTH_SOUTH(7.35) }), { shell, near, far, faces: { s, e, w } } = o;
  const back = rectShop(grid([-17.35, 3862.6], angle), [0, 0, 12.8, 31.8], { eave: 4.4, wall: brick, wallMat: 'BRICK', roofColour: roof, fascia: '#c8c5bd', below: -1, roof: NORTH_SOUTH(6.6) });
  for (const f of [e, w]) { shell.face([f.p(-.25, 4.05, 2), f.p(51.25, 4.05, 2), f.p(51.25, 4.42, 0), f.p(-.25, 4.42, 0)], roof, 'METALROOF', [0, 1, 0]); near.quad(f, -.25, 3.86, 51.5, .22, 2, '#c8c5bd'); for (let u = 4; u < 50; u += 9.2) near.box(f, u, 3.55, .12, .5, 1.9, 1.9, '#8e8a83', 'METAL', { bottom: true }); }
  for (let i = 0; i < 15; i++) { const u = .75 + i * 3.32; plate(near, e, u - .12, .75, 2.4, 2.75, '#7c4638'); near.quad(e, u, .8, 2.16, 2.6, .07, '#e9e8e3', 'ROLL_UP').box(e, u + .1, .45, 1.95, .3, .25, .25, '#3a3836', 'PLAIN'); far.quad(e, u, .8, 2.16, 2.6, .03, '#e9e8e3'); }
  for (const f of [s, e, w]) near.quad(f, 0, -.6, f.L, 1.1, .025, '#b3aa9a', 'CONCRETE'); near.quad(s, 6.6, .5, .08, 3.9, .02, '#6d3f34').quad(s, 10.6, .5, .08, 3.9, .02, '#6d3f34');
  for (const [u, k] of [[4.9, .4], [8.2, .35], [10.4, .3], [13.6, .25]]) { const top = 4.45 + 2.9 * (1 - Math.abs(u - 9.6) / 9.6); near.quad(s, u, 4.5, k, top - 4.75, .02, '#a57c68', 'METAL'); }
  near.box(e, -.05, .3, .13, 3.6, .15, .13, '#e6e5e0', 'METAL').face([e.p(0, 3.8, .15), e.p(.1, 3.95, .15), e.p(3.2, 4.1, 1.9), e.p(3.2, 3.95, 1.9)], '#e6e5e0');
  return site([1.5, 3920], o, back);
}

/** Corrugated sheds along the railway at Jackson Street (2786, May 2026): three rusty roofs in a row, boarded end toward the street. */
export function railwaySheds() {
  const zinc = '#a8aeb3', rust = '#8c6d63', end = b => [1064.78 + b * .0088, 1765.51 + b], part = (b0, b1, w, eave, top, o) => hall(end(b0), [end(b0)[0] + w, end(b0)[1] - .07], b1 - b0, { eave, wall: zinc, roofColour: rust, fascia: '#7d6256', ov: .2, roof: NORTH_SOUTH(top), ...o });
  const a = part(0, 14, 8.75, 3.15, 4.55, { ov: .3 }), b = part(14, 29, 8.75, 2.8, 4), c = part(29, 48.2, 8.9, 3.4, 4.6), south = hall([1065.2, 1813.75], [1083.67, 1813.6], 9.85, { eave: 3.4, wall: zinc, roofColour: rust, fascia: '#7d6256', roof: EAST_WEST(4.8) }), wing = hall([1073.85, 1804.2], [1104.94, 1803.93], 9.5, { eave: 4.3, wall: zinc, roofColour: '#a88f80', fascia: '#7d6256', roof: EAST_WEST(5.1) }), { near, far, faces: { n } } = a, w = frame(end(0), end(58));
  for (const g of [near, far]) wallPoly(g, n, [[0, -1], [n.L, -1], [n.L, 3.15], [n.L / 2, 4.55], [0, 3.15]], '#8f807b', 'WOOD', .03); for (const u of [2.4, 4.9]) near.quad(n, u, -.1, .05, 3, .045, '#6d615d'); near.quad(n, 0, 2.95, n.L, .09, .05, '#75686a').box(n, 8.15, 0, .16, 1.9, .3, .16, '#4b4642', 'WOOD').box(n, 1.05, -.2, .5, .5, .06, .06, '#2a2624', 'PLAIN').box(n, 6.6, -.2, .7, .6, .06, .06, '#2a2624', 'PLAIN');
  for (const [u, h] of [[13.6, .45], [17.6, .7], [22.5, .65]]) plate(near, w, u, -.1, .7, h, '#242322');
  for (const [u0, y0, u1, y1] of [[29, 1.65, 34, 2.05], [34, 2.05, 41, 3.3], [48, 1.35, 53, 3.2]]) near.face([w.p(u0, y0, .14), w.p(u1, y1, .14), w.p(u1, y1 + .16, .14), w.p(u0, y0 + .16, .14)], '#8a7a66', 'METAL', w.n);
  plate(near, w, 40.4, 1.4, .1, 1.9, '#6f7376'); plate(near, w, 3.6, 1.7, 2.2, 1.1, '#9aa1a7', 'METAL', .03);
  return site([1063.5, 1795], a, b, c, south, wing);
}

/** The brown board shop on Graves Street (5696, May 2026): dark vertical boards on a concrete base, a long shingle gable with ridge vents. */
export function brownBoards() {
  const brown = '#65594f', trim = '#55463d', o = hall([116.38, 3250.3], [153.04, 3249.7], 13.35, { eave: 3.35, wall: brown, wallMat: 'WOOD', roofColour: '#81786d', roofMat: 'SHINGLE', fascia: trim, ov: .4, roof: EAST_WEST(6.7) }), { near, faces: { n, w, s, e } } = o;
  for (const f of [n, w, s, e]) near.quad(f, 0, -.8, f.L, 1.2, .03, '#b0aca3', 'CONCRETE');
  for (const u of [27, 29.2, 33.4, 35.3]) windowOn(near, n, u, 1.4, .75, 1.25, '#8d7b68'); windowOn(near, w, 4.5, 1.5, 1, 1.4, '#7b6a5b');
  for (const u of [16.8, 19.6]) near.box(n, u, 0, 1.2, 1, 1.7, 1, '#a59c8c', 'METAL'); plate(near, n, 23.4, .5, .9, 1.7, '#5b4c43');
  pipe(near, n, 20.9, 3.2, trim); pipe(near, w, .3, 3.3, trim); near.box(w, 2.35, .2, .5, .7, .16, .16, '#a7aaa9', 'METAL').box(w, 1.7, .5, .35, .35, .14, .14, '#8c9090', 'METAL').box(w, 2.9, .4, .06, 5.6, .1, .06, '#8c9090', 'METAL');
  for (let u = 2.5; u < 35; u += 3.4) near.box(n, u, 6.35, .5, .16, -5.7, .5, '#4a453f', 'PLAIN', { back: true });
  for (const u of [23.7, 24.8]) near.post(...n.p(u, 0, -1.4).filter((_, i) => i !== 1), .16, 3.8, 4.8, '#5a5552', 'METAL');
  return site([118, 3249], o);
}

/** White steel shop under a green roof south of US 36 (5517, Aug 2026), its west gable an open truss over the end wall. */
export function greenRoofShop() {
  const green = '#8fa398', dark = '#5f7368', white = '#d8dddf', o = hall([4999.6, 3762.26], [5029.83, 3762.26], 18.6, { eave: 3.75, wall: white, roofColour: green, fascia: dark, ov: .5, roof: EAST_WEST(5.75) }), { near, shell, faces: { w, n } } = o;
  shell.face([w.p(-.5, 3.65, 1.5), w.p(w.L / 2, 5.75, 1.5), w.p(w.L / 2, 5.75, .4), w.p(-.5, 3.65, .4)], green, 'METALROOF', [0, 1, 0]).face([w.p(w.L + .5, 3.65, 1.5), w.p(w.L / 2, 5.75, 1.5), w.p(w.L / 2, 5.75, .4), w.p(w.L + .5, 3.65, .4)], green, 'METALROOF', [0, 1, 0]);
  for (const [u0, y0, u1, y1] of [[-.5, 3.65, w.L / 2, 5.75], [w.L / 2, 5.75, w.L + .5, 3.65]]) near.face([w.p(u0, y0 - .5, 1.5), w.p(u1, y1 - .5, 1.5), w.p(u1, y1, 1.5), w.p(u0, y0, 1.5)], dark, 'METAL', w.n);
  for (const u of [.1, w.L - .1]) fpost(near, w, u, 1.4, .16, -.3, 3.4, '#e4e7e6'); windowOn(near, w, 5, 1.1, 1.3, 1.1, '#e4e7e6'); doorOn(near, w, 8.6, .95, 2.1, '#c9cecd'); windowOn(near, w, 12, 1.1, 1.3, 1.1, '#e4e7e6');
  doorOn(near, n, 12.3, .95, 2.1, '#c9cecd'); near.box(n, 17.4, 1.2, .5, .6, .2, .2, '#6e7577', 'METAL'); windowOn(near, n, 21, 1.2, 1.2, 1, '#e4e7e6'); windowOn(near, n, 4, 1.2, 1.2, 1, '#e4e7e6');
  return site([4998, 3770], o);
}

/** The long low shop behind the maples (5675, Aug 2026): red-brown boards, a tan gable with its overhead door, a white roof. */
export function tanGableShop() {
  const brown = '#77706a', tan = '#cbbfad', o = hall([5099.96, 3775.39], [5142.9, 3774.6], 18, { eave: 3.4, wall: brown, wallMat: 'WOOD', gableColour: tan, gableMat: 'METAL', roofColour: '#ecebe7', fascia: '#e3e1da', ov: .5, roof: EAST_WEST(6) }), { near, far, faces: { w, n } } = o;
  near.box(w, 0, 3.2, w.L, .16, .08, .08, '#ded8ca'); plate(near, w, 4.4, 0, 4.4, 3, '#ded8ca'); near.quad(w, 4.55, 0, 4.1, 2.85, .07, tan, 'SECTIONAL_GARAGE'); far.quad(w, 4.4, 0, 4.4, 3, .04, tan); doorOn(near, w, 10.4, .95, 2.1, '#5b4b42');
  for (const u of [6.8, 17, 27, 36]) windowOn(near, n, u, 1.25, 1.3, 1.1, '#e6e4dd'); doorOn(near, n, 22, .95, 2.1, '#5b4b42');
  return site([5098, 3784], o);
}

/** Fries farm dealer on US 36 (5515, Aug 2026): a low canopied front before the taller hall, an open shed behind and the yellow pole sign. */
export function friesDealer() {
  const white = '#d9dbd8', blue = '#2453a6', yellow = '#f0bd1c', g = grid([3941.76, 3802.2], -.0064), roof = '#dfe0dc';
  const main = rectShop(g, [0, 6, 28.1, 17], { eave: 5.05, wall: white, roofColour: roof, fascia: '#c9cbc7', ov: .15, below: -1, roof: EAST_WEST(5.6) }), front = rectShop(g, [1.8, 0, 17.3, 6], { eave: 3.55, wall: white, roofColour: roof, ov: 0, below: -1 }), side = rectShop(g, [17.3, 1.6, 26.6, 6], { eave: 3.55, wall: white, roofColour: roof, ov: 0, below: -1 }), { near, far, shell } = main, n = frame(g(28.1, 0), g(0, 0));
  // Canopy over both parts of the front, its thin white edge at 3.9 m.
  shell.face([n.p(-1.3, 3.75, 1), n.p(27.6, 3.75, 1), n.p(27.6, 4.15, -6), n.p(-1.3, 4.15, -6)], roof, 'METALROOF', [0, 1, 0]); near.quad(n, -1.3, 3.55, 28.9, .24, 1, '#f1f1ee').slab([[-1.3, 1], [27.6, 1], [27.6, -6], [-1.3, -6]].map(([u, d]) => n.p(u, 0, d).filter((_, i) => i !== 1)), 3.55, '#c9cac6', 'METAL', [0, -1, 0]);
  const d = -1.6; plate(near, n, 7.6, 0, 3, 2.7, '#3a3d3f', 'PLAIN', d + .06); near.quad(n, 7.75, .1, 1.3, 2.45, d + .08, glass(.24), 'GLASS').quad(n, 9.15, .1, 1.3, 2.45, d + .08, glass(.2), 'GLASS'); far.quad(n, 7.6, 0, 3, 2.7, d + .04, '#3a3d3f');
  near.quad(n, 2.3, 2.2, .85, .5, d + .05, '#4c5b56').quad(n, 3.7, 1.95, 1.75, .65, d + .05, '#e8eaea').quad(n, 5.9, 1.1, .85, .55, d + .05, '#3f7d4c').quad(n, 6.1, 1.95, .6, .6, d + .05, '#3f7d4c'); letters(near, n, 3.8, 2.02, 1.55, .5, d + .07, 'FRIES', blue, 'italic 900 PXpx Arial, Helvetica, sans-serif');
  plate(near, n, 12.35, 1.3, 4.75, 1.45, '#33383c', 'PLAIN', .08); near.quad(n, 12.45, 1.4, 4.55, 1.25, .1, '#f1f2f0').quad(n, 13, 1.45, 3.4, .2, .11, blue); letters(near, n, 13.1, 1.72, 3.3, .82, .12, 'FRIES', blue, 'italic 900 PXpx Arial, Helvetica, sans-serif');
  for (const u of [12.9, 20.5]) near.post(...n.p(u, 0, -5).filter((_, i) => i !== 1), .16, 4, 5.3, '#e9eae8', 'METAL');
  // The open shed that carries on south under the same line.
  const shed = frame(g(0, 17), g(0, 33.4)), back = frame(g(28.1, 33.4), g(28.1, 17)); shell.face([shed.p(0, 4.85, .3), shed.p(16.6, 4.85, .3), shed.p(16.6, 5.4, -14.05), shed.p(0, 5.4, -14.05)], roof, 'METALROOF', [0, 1, 0]).face([back.p(-.2, 4.85, .3), back.p(16.4, 4.85, .3), back.p(16.4, 5.4, -14.05), back.p(-.2, 5.4, -14.05)], roof, 'METALROOF', [0, 1, 0]);
  for (const f of [shed, back]) { near.quad(f, 0, 4.6, 16.4, .26, .3, '#f1f1ee'); for (const u of [5.4, 10.9, 16.2]) fpost(near, f, u, 0, .22, -.4, 4.7, '#8e9290', 'METAL'); }
  near.quad(frame(g(0, 33.4), g(28.1, 33.4)), 0, -.5, 28.1, 5.2, 0, white, 'METAL');
  // The pole sign on the verge, 7.5 m high.
  const sign = frame([3947, 3774], [3944.95, 3774]), rear = frame(sign.b, sign.a); for (const g of [near, far]) g.post(3946, 3774.2, .4, -2.5, 6.2, yellow); far.box(sign, 0, 6.15, 2.05, 1.32, .25, .45, yellow, 'PLAIN', { back: true });
  near.box(sign, 0, 6.15, 2.05, .42, .25, .45, blue, 'PLAIN', { back: true, bottom: true }).box(sign, 0, 6.57, 2.05, .9, .25, .45, yellow, 'PLAIN', { back: true });
  for (const [f, k] of [[sign, .265], [rear, .215]]) { letters(near, f, .5, 6.8, 1.45, .38, k, 'NEW HOLLAND', '#1d3f86'); letters(near, f, .4, 6.23, 1.25, .25, k, 'AGRICULTURE', '#f3f4f1'); }
  return site([3955, 3800.5], main, front, side);
}

/** Survey returns off these halls' own eaves and gables; the photos show bare wall and grass there. Raw records [x, z, height, radius, kind]. */
export const HALL_RETURNS = [
  [277060849, 'warehouse', [[754.5, 3338.5, 11.8624, 3, 0], [742.5, 3338.5, 12.3685, 3, 0], [783.5, 3272.5, 9.5101, 3.5, 0]]],
  [272911419, 'works', [[1374.5, 3173.5, 6.7364, 3, 0], [1421.5, 3165.5, 6.5764, 3, 0]]], [775221644, 'lodge', [[950.5, 3063.5, 7.706, 5.3499, 0]]],
  [238401379, 'steel-hall', [[1376.5, 3029.5, 6.6239, 3, 0], [1367.5, 3029.5, 6.5968, 3.5, 0], [1371.5, 3029.5, 6.575, 4, 0], [1398.5, 3029.5, 6.6031, 3, 0], [1409.5, 3029.5, 7.6029, 3, 0]]],
  [338354512, 'steel-hall', [[1419.5, 3636.5, 5.6933, 3.9611, 0], [1401.5, 3646.5, 6.1305, 3, 0], [1419.5, 3641.5, 5.6632, 3, 0], [1414.5, 3646.5, 7.1911, 3, 0], [1419.5, 3645.5, 5.694, 3, 0], [1410.5, 3646.5, 8.0665, 3, 0], [1420.5, 3611.5, 5.4012, 3, 0]]],
  [870747610, 'warehouse', [[-6.5, 3861.5, 6.0522, 4.7235, 0], [2.5, 3929.5, 5.3538, 3, 0]]], [225278338, 'brick-flats', [[375.5, 2076.5, 7.0592, 3, 0], [375.5, 2094.5, 7.1935, 3.5, 0]]],
  [418936353, 'calvary-baptist', [[186.5, 2219.5, 10.4205, 1.5, 0]]], [240886953, 'lumber-yard', [[546.5, 3001.5, 7.4719, 2, 0]]],
];
/** [map id, street, camera, photos, model, builder, reach, kind]; the kind only where the map calls the hall a house. */
export const PHOTO_HALLS = [
  [277060849, 'Brunswick Street', [810.42, 3367.56], [1839], 'warehouse', beigeWarehouse, 75],
  [272911419, 'Corporate Drive', [1343.58, 3245.03], [5493], 'works', corporateWorks, 75],
  [775221644, 'Harvester Road', [926.3, 3114.61], [5310], 'lodge', elksLodge, 75, 'commercial'],
  [238401379, 'East Ryan Lane', [1329.05, 2963.05], [5333], 'steel-hall', ryanGreyHall, 75, 'industrial'],
  [338354512, 'South Mitchell Avenue', [1351.34, 3565.93], [5497], 'steel-hall', constructionShop, 75, 'industrial'],
  [1465172214, 'Industrial Road', [1629.91, 3731.95], [5346], 'works', whitePlant, 75, 'industrial'],
  [870747610, 'Ramp to Hamilton', [18.77, 3962.68], [5655], 'warehouse', dockWarehouse, 75, 'industrial'],
  [667029033, 'Jackson Street', [1046.06, 1741.1], [2786], 'railway-sheds', railwaySheds, 75, 'industrial'],
  [569345878, 'Graves Street', [102.21, 3242.21], [5696], 'board-shop', brownBoards, 75],
  [2446389862, 'US 36', [4959.9, 3725.72], [5517], 'steel-hall', greenRoofShop, 75],
  [2460072435, 'US 36', [5068.9, 3722.93], [5675], 'board-shop', tanGableShop, 75],
  [2503762935, 'US 36', [3927.82, 3745.9], [5515], 'farm-dealer', friesDealer, 75],
];
