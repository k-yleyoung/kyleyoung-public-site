// Round five: landmarks and larger buildings along capture route 15 (stops 673 to 725) that no street picture had shown, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, shrub, wainscot, at, sash, door,
  drain, porch, bush, bed, fence } from './photo-kit.js';
import { white, trim, none, plain, doors, triple, pair, three, glass, shut, framed, on, boards, under, mainPorch, peak, stoop, iron, shop, inside, open, rooms, roofed, steel, lot, front, side, disc, peakFace, stackOf } from './dec21c-route6-photo-homes.js';

import { group, frame as wall } from './north-washington-fronts.js';

const homes = [], light = [], gone = [];
// Drawn close up only, or in both meshes; heights are above the building's floor unless `at` names a spot on the ground.
const near = { at: null }, both = { at: null, near: false };
const pane = (tint = .3) => [0, 0, tint];
// One wall line from a to b (viewer's left to right), as a drawing group.
const line = (a, b, fill, options = near) => { const f = wall(a, b), g = group({ ...options }); fill(g, f); return g.data(); };
// A box over a rectangle of the lot: four outer faces, top and underside.
const block = (L, u0, u1, v0, v1, y0, y1, colour, mat = 'PLAIN', { top = colour, soffit = null, ...options } = near) => {
  const g = group({ at: null, ...options }), ring = [L.world(u0, v1), L.world(u1, v1), L.world(u1, v0), L.world(u0, v0)];
  ring.forEach((a, i) => { const f = wall(a, ring[(i + 1) % 4]); g.quad(f, 0, y0, f.L, y1 - y0, 0, colour, mat); });
  if (top) g.slab(ring, y1, top, mat === 'BRICK' ? 'PLAIN' : mat);
  if (soffit) g.slab(ring, y0, soffit, 'PLAIN', [0, -1, 0]);
  return g.data();
};
// A shopfront canopy along its outer edge a to b: a thin fascia on white posts, its top sloping up to the wall `depth` behind.
const canopy = (a, b, depth, posts, { y = 2.62, h = .34, rise = .5, colour = '#eeeeea', foot = -.8, width = .15 } = {}) => {
  const f = wall(a, b), roof = group({ ...both }), legs = group({ ...near });
  roof.quad(f, 0, y, f.L, h, 0, colour).face([f.p(0, y + h, 0), f.p(f.L, y + h, 0), f.p(f.L, y + h + rise, -depth), f.p(0, y + h + rise, -depth)], colour, 'METALROOF', [0, 1, 0]);
  roof.face([f.p(0, y, -depth), f.p(f.L, y, -depth), f.p(f.L, y, 0), f.p(0, y, 0)], '#c9c7c0', 'PLAIN', [0, -1, 0]);
  for (const u of posts) legs.box(f, u - width / 2, foot, width, y - foot, -.06, width, colour, 'PLAIN', { top: false });
  return [roof.data(), legs.data()];
};
// Shop glass in white or dark frames: n panes over an optional coloured base.
const glazing = (g, f, u, w, y, h, n, frame, { base: foot = 0, colour = frame, d = .05, tint = .34 } = {}) => {
  g.quad(f, u, y - foot, w, h + foot, d, frame);
  const s = w / n;
  for (let i = 0; i < n; i++) { if (foot) g.quad(f, u + i * s + .05, y - foot + .04, s - .1, foot - .08, d + .02, colour); g.quad(f, u + i * s + .05, y + .05, s - .1, h - .1, d + .02, pane(tint + (i % 3) * .05), 'GLASS'); }
  return g;
};
const drum = (g, [x, z], r0, r1, y0, y1, colour, mat = 'CONCRETE', n = 10) => {
  const p = (i, r, y) => [x + r * Math.cos(i * 2 * Math.PI / n), y, z + r * Math.sin(i * 2 * Math.PI / n)];
  for (let i = 0; i < n; i++) g.face([p(i, r0, y0), p(i + 1, r0, y0), p(i + 1, r1, y1), p(i, r1, y1)], colour, mat, [Math.cos((i + .5) * 2 * Math.PI / n), 0, Math.sin((i + .5) * 2 * Math.PI / n)]);
  return g;
};
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row, style: { condition: 'good', garage: none, ...row.style } }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: { ...plain, ...style } }]);
}
// A lot the picture shows empty.
const empty = (id, photo, seen, at) => gone.push([id, { views: [photo], seen, at }]);
let P, S;

// ================================================= Park Lane

P = lot(398.90, 313.05, 4.6977, 227.01, 227.01, 17.75);
picture(5811, 'Park Lane', [369.06, 267.23], [
  // Park Center, an L of brick shops behind a long white canopy on thin posts. Smith Furniture at the north end stands taller behind dark ribbed steel, with a
  // glass bay on a blue base between two dark entries; Clifton's lettered board rises over the canopy; Shoe Sensation's stands on the south wing, whose
  // canopy also runs round the walk-through court.
  [453, {
    again: true, maxDistance: 65, extra: { front: 4.6977 }, storeys: 1,
    parts: [P(-60.6, -37, -69.8, -30, 4.97, 4.97, 'flat', 'u'), P(-37.05, 12.1, -69.8, -30, 4.2, 4.2, 'flat', 'u'), P(12.05, 33.4, -61.9, -30, 4.2, 4.2, 'flat', 'u'), P(33.35, 45.05, -61.9, -30, 3.6, 3.6, 'flat', 'u'),
      P(45, 53.8, -39.05, -31.15, 3.6, 3.6, 'flat', 'v', { continuous: true }), P(45, 71.7, -31.2, -4.2, 3.6, 3.6, 'flat', 'v'), P(61.6, 74.35, -4.25, 9.1, 3.6, 3.6, 'flat', 'v'), P(45, 74.35, 9.05, 20.3, 3.6, 3.6, 'flat', 'v'), P(45, 80.7, 20.25, 83.3, 3.6, 3.6, 'flat', 'v'),
      P(-82.3, -60.55, -62, -31.1, 3.6, 3.6, 'flat', 'v'), P(-82, -72.5, -83.5, -61.95, 3.6, 3.6, 'flat', 'v', { continuous: true })],
    style: { ...brick('#9c5d45', '#46484e', '#eeeeea'), roofMaterial: 'membrane' },
    fit: { ...inside(base(.3)), ...shop, noSign: true, streetDetails: [
      ...canopy(P.world(-60.6, -27.65), P.world(42.05, -27.65), 2.35, [-38.55, -29.35, -24.75, -20.2, -15.6, -11, -6.6, -2.2, 2.3, 6.9, 11.5, 16, 20.5, 25, 29.4, 33.6, 37.9].map(u => u + 60.6)),
      ...canopy(P.world(42.05, -27.65), P.world(42.05, -1.6), 2.95, [4.7, 9.6, 14.5, 20, 25.9]), ...canopy(P.world(42.05, -1.6), P.world(59, -1.6), 2.6, [3.4, 8.5, 13.6]), ...canopy(P.world(59, -1.6), P.world(59, 6.5), 2.6, [4]),
      ...canopy(P.world(59, 6.5), P.world(42.05, 6.5), 2.6, [3.4, 8.5, 13.6, 16.9]), ...canopy(P.world(42.05, 6.5), P.world(42.05, 83.2), 2.95, [5.6, 11.2, 16.8, 22.4, 28, 33.6, 39.2, 44.8, 50.4, 56, 61.6, 67.2, 72.8]),
      // Smith Furniture: the dark steel front, stepped down over its south entry, and the glass bay.
      line(P.world(-60.6, -29.95), P.world(-25.5, -29.95), (g, f) => g.box(f, 0, 3.2, 23.6, 2.24, .06, .1, '#5e5852', 'METAL').box(f, 23.6, 3.2, 11.5, 1.47, .06, .1, '#5e5852', 'METAL'), both),
      line(P.world(-60.6, -29.95), P.world(-25.5, -29.95), (g, f) => { g.quad(f, 17.4, -.8, 4.7, 3.5, .03, '#2f2d2f').quad(f, 31.2, -.8, 3.9, 3.5, .03, '#2f2d2f').box(f, 32.4, .2, 1.9, 2, .1, .06, '#b9a06a').quad(f, 32.52, .32, 1.66, 1.76, .11, '#3c4a4c');
        g.box(f, 14.4, 4.02, 6.4, .84, .14, .08, '#3f708c').quad(f, 14.5, 4.12, 6.2, .64, .15, '#e9ecea').label(f, 14.7, 4.16, 5.8, .56, .17, 'SMITH FURNITURE', '#2b2b2d'); }),
      block(P, -38.55, -29.35, -30, -27.95, -.8, 2.62, '#e9e9e5', 'PLAIN', { ...near, top: null }),
      line(P.world(-38.5, -27.95), P.world(-29.4, -27.95), (g, f) => { glazing(g, f, 0, 4.45, .3, 2, 5, '#e9e9e5', { base: .72, colour: '#2f6ea6', d: .02 }); glazing(g, f, 4.65, 4.45, .3, 2, 5, '#e9e9e5', { base: .72, colour: '#2f6ea6', d: .02 }); }),
      // Clifton's: the shopfront and its board.
      line(P.world(-9.6, -29.95), P.world(-2.6, -29.95), (g, f) => { glazing(g, f, 0, 7, .15, 2.4, 5, '#5b4a3f', { base: .35, colour: '#8a5a45' }); g.quad(f, 4.05, -.25, 1.8, 2.5, .09, '#d8d8d4'); for (const u of [4.12, 5]) g.quad(f, u, -.15, .76, 2.3, .11, pane(.4), 'GLASS'); g.quad(f, .5, 1.5, .9, .7, .1, '#d9762f').quad(f, 2.1, 1.4, .8, .8, .1, '#e3b13c'); }),
      line(P.world(-11.6, -27.6), P.world(-1.4, -27.6), (g, f) => g.box(f, 0, 3.05, f.L, 2.75, .05, .4, '#b3babd', 'PLAIN', { back: true }).face([f.p(0, 5.8, .05), f.p(f.L, 5.8, .05), f.p(f.L * .6, 6.2, .05), f.p(f.L / 2, 6.5, .05), f.p(f.L * .4, 6.2, .05)], '#b3babd', 'PLAIN', f.n).box(f, -.15, 5.72, f.L + .3, .16, .12, .5, '#e6e8e7'), both),
      line(P.world(-11.6, -27.6), P.world(-1.4, -27.6), (g, f) => g.box(f, .75, 3.5, 8.7, 1.85, .12, .06, '#e8ebeb').quad(f, .9, 3.65, 8.4, 1.55, .13, '#d3dadb').label(f, 1.5, 3.82, 7.2, 1.2, .15, 'CLIFTON’S', '#a32d3c')),
      // Grey panelled fronts and the dark corner store.
      line(P.world(10.6, -29.95), P.world(44.8, -29.95), (g, f) => { g.quad(f, 0, -.4, f.L, 3.1, .03, '#8f979b', 'METAL'); for (let u = 2.2; u < 19; u += 2.2) g.quad(f, u, -.4, .06, 3.1, .04, '#777f83'); glazing(g, f, 20, 6.6, .1, 2.35, 5, '#38383b', { base: .3 }); }),
      // Shoe Sensation and the court.
      line(P.world(45, -30), P.world(45, -4.2), (g, f) => { glazing(g, f, 2.6, 13.4, .25, 2.2, 9, '#4a4845', { base: .45 }); g.quad(f, 21.4, 1, 1.6, .62, .06, '#dfe6ec').quad(f, 21.5, 1.08, .8, .46, .07, '#3d6db0').quad(f, 23, 1, 1.8, .7, .06, '#b4552f').box(f, 24.6, -.3, 1.1, 2.75, .05, .05, '#e4e6e4').quad(f, 24.72, -.2, .86, 2.3, .07, pane(.35), 'GLASS'); }),
      line(P.world(44.95, -18), P.world(44.95, -12.2), (g, f) => g.box(f, 0, 3.6, f.L, 3.5, .1, .3, '#dcb98a', 'PLAIN', { back: true }), both),
      line(P.world(44.95, -18), P.world(44.95, -12.2), (g, f) => g.label(f, .5, 5.15, 4.8, 1.45, .13, 'SHOE', '#a1412b').label(f, .5, 4.1, 4.8, .85, .13, 'sensation', '#a1412b')),
      line(P.world(45.6, -4.2), P.world(60.5, -4.2), (g, f) => glazing(g, f, .8, 11, .1, 2.35, 8, '#dfe1de', { base: .3 })),
    ] },
  }],
]);

P = lot(360.85, 290.20, 6.152, 224.94, 224.94, 12.75);
picture(5812, 'Park Lane', [369.06, 267.23], [
  // Missouri Coffee Company: a small box of mixed red and black brick under a deep white flat roof that overhangs on slim black corner posts, a second canopy behind,
  // tall dark glass from the base to the soffit with the company's outline of the state.
  [429, {
    again: true, entry: [...P.world(-2.33, 9.31), 3.011], parts: [P(-6, 5.3, -2.7, 8.7, 3.95, 3.95, 'flat', 'u', roofed), P(-3.8, 3.6, -9.1, -2.65, 3.05, 3.05, 'flat', 'u', roofed), P(-4.9, 2.7, -1.6, 7.55, 3.2, 3.2, 'flat', 'u')],
    style: { wall: 'variegated-brick', wallColour: '#8a5548', roofColour: '#d6d4cc', trim: '#e9e9e6', roofMaterial: 'membrane' },
    fit: { ...inside(base(.42)), ...shop, noSign: true, streetDetails: [block(P, -6.05, 5.35, -2.75, 8.75, 3.55, 4.5, '#e6e7e6', 'PLAIN', { ...both, top: null, soffit: '#cfcdc6' }), block(P, -3.85, 3.65, -9.15, -2.75, 2.75, 3.3, '#e6e7e6', 'PLAIN', { ...both, top: '#d6d4cc', soffit: '#cfcdc6' }),
      ...[[-5.8, 8.5], [5.1, 8.5], [-5.8, -2.5], [5.1, -2.5], [-3.6, -8.9], [3.4, -8.9]].map(([u, v], i) => block(P, u - .11, u + .11, v - .11, v + .11, -.4, i > 3 ? 2.75 : 3.55, '#1f1f22', 'PLAIN', { ...near, top: null })),
      block(P, -5.6, -4.9, -2.6, 8.4, -.3, .08, '#b9b2a4', 'CONCRETE'), block(P, 2.7, 5.2, -2.6, 8.6, -.4, .1, '#b9b2a4', 'CONCRETE'),
      line(P.world(-4.9, 7.55), P.world(2.7, 7.55), (g, f) => { const u = 1.95; g.quad(f, u, .3, 1.25, 3.2, .03, '#1d1d20').quad(f, u + .1, .42, 1.05, 2.5, .04, pane(.5), 'GLASS'); const s = (x, y) => f.p(u + .22 + x * .62, 1.35 + y * .8, .06), o = [[.02, 1], [.72, 1], [.86, .72], [.8, .62], [1, .3], [1.05, .1], [.93, .1], [.93, 0], [.84, .12], [.15, .12], [.15, .62], [0, .85]];
        o.forEach((a, i) => { const b = o[(i + 1) % o.length], w = .035, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w; g.face([s(a[0], a[1]), s(b[0], b[1]), s(b[0] + nx, b[1] + ny), s(a[0] + nx, a[1] + ny)], '#e9eceb', 'PLAIN', f.n); });
        g.label(f, u + .32, 1.88, .42, .13, .07, 'MO', '#e9eceb').label(f, u + .32, 1.72, .5, .14, .07, 'COFFEE', '#e9eceb').label(f, u + .36, 1.58, .3, .11, .07, 'CO.', '#e9eceb').box(f, 6.5, .3, .22, 2.4, .12, .12, '#8f9694').box(f, 6.4, 1.7, .4, .55, .2, .2, '#9aa19f'); }),
      line(P.world(-4.9, -1.6), P.world(-4.9, 7.55), (g, f) => { g.quad(f, 4.3, .1, 1.2, 3.4, .03, '#1d1d20').quad(f, 4.4, .2, 1, 2.6, .04, pane(.5), 'GLASS'); for (const u of [1.1, 2]) g.box(f, u, .08, .7, 1.1, .75, .7, '#2a2b2d'); }),
      front(P, -.4, 1.4, 1.2, (g, f) => g.box(f, 0, 4.35, 1.8, .7, 0, 1.3, '#a59f93', 'METAL'), { at: null })] },
  }],
]);

P = lot(338.85, 254.85, 3.0555, 224.51, 224.51, 22.5);
S = lot(334.15, 196.75, 4.701, 224.09, 224.09, 20);
picture(5813, 'Park Lane', [369.06, 267.23], [
  // Gaslight Real Estate: a long low cream block building with a white-trimmed parapet, a white shed-roofed walk on posts along the whole lawn side ending in a
  // heavier portico at the street door, painted butterfly wings, a plain tan end wall between white posts.
  [410, {
    again: true, entry: [...P.world(-15.6, 5.16), -0.086], parts: [P(-19.15, 19.1, -4.5, 4.3, 3.3, 3.3, 'flat', 'u')], style: { wall: 'stucco', wallColour: '#d8c3a4', roofColour: '#4a4d52', trim: '#ecebe6', roofMaterial: 'membrane' },
    fit: { ...inside(base(.12)), ...shop, noSign: true, streetDetails: [line(P.world(-19.2, 4.3), P.world(19.15, 4.3), (g, f) => g.box(f, 0, 3.05, f.L, .56, .06, .06, '#dcc8aa', 'PLAIN').box(f, 0, 3.6, f.L, .4, .14, .3, '#ecebe6', 'PLAIN', { back: true }), both),
      ...canopy(P.world(-13.4, 6), P.world(19.1, 6), 1.7, [3.1, 8.3, 13, 18, 22.8, 28, 32.1], { y: 2.8, h: .16, rise: .16, foot: -.3, width: .17, colour: '#ecebe6' }),
      block(P, -19.4, -13.4, 4.3, 6.6, 2.72, 3.2, '#ecebe6', 'PLAIN', { ...both, soffit: '#dedbd2' }), ...[-19, -13.9].map(u => block(P, u - .22, u + .22, 5.95, 6.4, .5, 2.72, '#ecebe6')), ...[-19, -13.9].map(u => block(P, u - .32, u + .32, 5.85, 6.5, -.3, .5, '#e2e0d8')),
      block(P, -19.4, 19.1, 4.3, 6.4, -.3, .04, '#c2b8a6', 'CONCRETE'),
      line(P.world(-19.15, 4.3), P.world(19.1, 4.3), (g, f) => { for (const u of [9, 13.6, 18.2, 22.8, 27.4, 32]) g.box(f, u, 0, .35, 3, .07, .07, '#d3bd9d', 'STUCCO');
        const wing = (u, y, w, h, c) => { for (const s of [-1, 1]) g.face([[.06, 0], [.5, -.35], [.9, -.2], [1, .5], [.8, 1], [.4, .75], [.06, .35]].map(([a, b]) => f.p(u + s * a * w, y + b * h, .05)), c, 'PLAIN', f.n); }; wing(12.4, .75, .6, .75, '#e9eef0'); wing(16.4, 1, 1.15, 1.1, '#cfdbe6'); wing(16.4, 1.15, .7, .6, '#e3c6cc');
        glazing(g, f, 5.4, 3.1, 1.15, .95, 2, '#eeede8'); g.quad(f, 2.55, 0, 2.05, 2.5, .04, '#e9e7e1').quad(f, 2.7, .05, 1, 2.1, .06, '#3b3835').quad(f, 2.82, .5, .76, 1.45, .07, pane(.4), 'GLASS').quad(f, 3.82, .5, .62, 1.65, .06, pane(.4), 'GLASS').box(f, 5.2, .02, 2.4, .5, .75, .6, '#2d2c2b').box(f, 31.9, .02, .16, 1.15, 1, .16, '#7a4a35'); })] },
    add: [man(.945, 'front', '#cdb796', 1), boards('right', .055, .08, 0, 3.4, '#ecebe6', 'plain', { projection: .08 }), boards('right', .955, .985, 0, 3.4, '#ecebe6', 'plain', { projection: .08 }), boards('right', 0, 1, 3.4, 3.62, '#ecebe6', 'plain', { projection: .1 })],
  }],
], [
  // Max Curnow: only the back of the lot shows. White painted block with three small windows and a roll door, and the newer white steel shop, missing from the map, on its east side.
  [383, { wall: 'metal', wallColour: '#e9ebea', wall2: { colour: '#1f5fa8', material: 'metal', where: 'accent' }, trim: '#dfe2e2', roof: 'flat', roofColour: '#ecebe5', garage: { type: 'none', doors: 0 }, windows: 'picture' }, {
    again: true, parts: [S(-19.7, 21.9, -18.5, 17.5, 5.5, 5.5, 'flat', 'u'), S(-22.2, 2.7, 17.4, 27.4, 4, 4, 'flat', 'u'), S(1.3, 24.4, -33.3, -18.45, 4.8, 5.7, 'shed', 'u', { eaves: [4.8, 5.7] }), S(-20.7, 1.35, -41.2, -18.45, 4.5, 5.7, 'shed', 'u', { eaves: [4.5, 5.7] })],
    outline: [[-22.2, 27.4], [2.7, 27.4], [2.7, 17.7], [5.3, 17.7], [5.4, 22.6], [15.5, 22.6], [15.6, 17.3], [21.9, 17.3], [21.9, -18.5], [24.4, -18.5], [24.4, -33.3], [1.3, -33.3], [1.3, -41.2], [-20.7, -41.2], [-20.7, -18.7], [-19.7, -18.7], [-19.7, 15.8], [-22.2, 15.8]].map(p => S.world(...p)),
    extra: { storeys: 1, fit: { blankFaces: ['back', 'left', 'right'], streetDetails: [line(S.world(21.9, 17.3), S.world(21.9, -18.5), (g, f) => { g.quad(f, 0, -.2, f.L, 6, .02, '#eceeec', 'BLOCK').box(f, 21.6, 0, 3.7, 3.85, .04, .05, '#3a3b3d').quad(f, 21.75, 0, 3.4, 3.7, .06, '#2a2b2d'); for (const u of [28.2, 30, 31.8]) g.box(f, u, 2.3, .95, .7, .05, .05, '#f1f1ee').quad(f, u + .06, 2.36, .83, .58, .07, pane(.45), 'GLASS'); }),
      line(S.world(24.4, -18.5), S.world(24.4, -33.3), (g, f) => g.quad(f, 9.6, 0, 4, 3.6, .04, '#dcdfde').quad(f, 9.75, 0, 3.7, 3.45, .05, '#2a2b2d'))] } },
  }],
]);

// ================================================= Elm Street at First

P = lot(314.17, 2307.51, 3.1398, 235.823, 235.23, 24.5);
picture(5819, 'Elm Street', [343.66, 2354.86], [
  // The bakery that sold the first sliced bread: red-brown brick with a stepped parapet, stone sill band and diamonds, CHILLICOTHE BAKING CO. painted in white
  // along First Street and BAKERY on Elm, glass-block windows, a white sectional door, steps up to a corner entry behind a brick pier, and a loaf and its
  // slices on the roof. The north wall is painted pale grey (5768).
  [43831549, {
    extra: { front: 3.1398 }, parts: [P(1.95, 17.35, -.2, 16.75, 5.7, 5.7, 'flat', 'u'), P(1.95, 14.55, 16.7, 18.3, 5.7, 5.7, 'flat', 'u'), P(-10.45, 2, -.2, 18.3, 5.2, 5.2, 'flat', 'u'), P(-17.4, -10.4, 0, 18.3, 3.35, 3.35, 'flat', 'u'),
      P(-5.7, 17.35, -8.5, -.15, 3.55, 3.55, 'flat', 'u'), P(-5.7, 17.35, -18.3, -8.45, 4.05, 4.05, 'flat', 'u'), P(-10.35, -5.65, -18.3, -9, 3.2, 4.6, 'gable', 'u')],
    style: { wall: 'variegated-brick', wallColour: '#8b5747', roofColour: '#e4e2dc', trim: '#8a8a85', roofMaterial: 'membrane' },
    fit: { ...inside(base(.5, '#8d8a82')), ...shop, floor: 235.45, noSign: true, streetDetails: [
      // The corner entry: lintel wall over the recess, the pier, the raised floor and its steps.
      block(P, 14.5, 17.35, 16.7, 18.3, 3.5, 6.35, '#8b5747', 'BRICK', { ...both, top: '#e4e2dc', soffit: '#a5a298' }), block(P, 16.35, 17.35, 17.85, 18.3, -.7, 3.5, '#8b5747', 'BRICK', { ...both, top: null }), block(P, 14.55, 17.3, 16.7, 17.95, -.6, .5, '#b5ada0', 'CONCRETE'),
      ...[0, 1, 2].map(i => block(P, 14.6, 16.35, 17.9, 18.55 + i * .3, -.7, .3 - i * .25, '#b5ada0', 'CONCRETE')),
      line(P.world(14.55, 16.75), P.world(17.35, 16.75), (g, f) => g.quad(f, .1, .5, 1.85, 2.75, .03, '#a7aaa8').quad(f, .18, .6, .5, 2.55, .04, '#26282a').quad(f, .78, .6, 1.07, 2, .04, pane(.5), 'GLASS').quad(f, .78, 2.68, 1.07, .47, .04, pane(.4), 'GLASS')),
      // First Street wall.
      line(P.world(-17.4, 18.3), P.world(17.35, 18.3), (g, f) => { const s = '#cbbfa9', at = u => u + 17.4; for (const [a, b] of [[-17.4, -14.25], [-10.7, 3.2], [9.7, 14.5]]) g.box(f, at(a), 1.12, b - a, .13, .06, .07, s);
        g.quad(f, at(-14.2), -.2, 3.45, 3.3, .04, '#e8e8e3').quad(f, at(-11.75), .15, .85, 2.1, .06, '#cfd1cd').quad(f, at(-11.64), .75, .62, 1.4, .07, pane(.5), 'GLASS');
        for (const [a, b] of [[-9.55, -7.65], [-6.2, -4.3], [-3, -1.1], [1, 2.4]]) { g.quad(f, at(a), 1.25, b - a, 2.25, .04, '#a9b7ba'); for (let u = a + .2; u < b - .05; u += .2) g.quad(f, at(u), 1.25, .025, 2.25, .05, '#8696a0'); for (let y = 1.45; y < 3.45; y += .2) g.quad(f, at(a), y, b - a, .025, .05, '#8696a0'); }
        g.quad(f, at(3.3), -.45, 6.4, 4.1, .04, '#d9dad6').quad(f, at(3.55), -.45, 5.95, 3.85, .05, '#eeefec', 'SECTIONAL_GARAGE'); for (let i = 0; i < 6; i++) g.quad(f, at(3.75) + i * .97, 1.02, .62, .2, .07, '#2b2f31');
        g.quad(f, at(11), 1.22, 1.45, 2.2, .04, '#9da1a0'); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) g.quad(f, at(11.08) + a * .67, 1.3 + b * 1.04, .6, .97, .05, pane(.5), 'GLASS');
        for (const u of [-7, -1.4, 4.9, 9.8, 14.8]) g.face([f.p(at(u) - .2, 5.35, .05), f.p(at(u), 5.13, .05), f.p(at(u) + .2, 5.35, .05), f.p(at(u), 5.57, .05)], s, 'PLAIN', f.n);
        for (const u of [-10, -7.2, -6.5, -4, -3.3, -.8, 2.9, 10.2, 10.9, 12.6, 14.2]) g.quad(f, at(u), 3.52, .16, .3, .05, s);
        g.label(f, at(-9.4), 4.02, 12.8, .95, .06, 'CHILLICOTHE', '#eeeeea').label(f, at(4.65), 4.02, 7.5, .95, .06, 'BAKING', '#eeeeea').label(f, at(12.95), 4.02, 3.3, .95, .06, 'CO.', '#eeeeea'); }),
      // Elm Street wall.
      line(P.world(17.35, 17.85), P.world(17.35, -18.3), (g, f) => { const at = v => 17.85 - v; g.box(f, at(16.6), 1.12, 8.4, .13, .06, .07, '#cbbfa9').label(f, at(17.3), 3.95, 9.8, .78, .06, 'BAKERY', '#eeeeea');
        g.quad(f, at(16.1), 1.4, 2.5, 2.05, .04, '#9da1a0'); for (let i = 0; i < 6; i++) g.quad(f, at(16.02) + (i % 3) * .81, 1.48 + (i > 2 ? .97 : 0), .73, .9, .05, pane(.5), 'GLASS');
        g.quad(f, at(7.5), .1, 1.8, 3.2, .04, '#dfe0dc').quad(f, at(7.35), .25, 1.5, 2.1, .05, pane(.45), 'GLASS').quad(f, at(7.35), 2.45, 1.5, .7, .05, pane(.4), 'GLASS').quad(f, at(4.7), .8, 2.45, 2.6, .04, '#e6e7e4').quad(f, at(4.4), 1.35, .85, 1.5, .05, '#7fa6c9').quad(f, at(3.3), 1.35, .85, 1.5, .05, '#9bb9d3');
        g.quad(f, at(-1.1), 1.3, 2.1, 1.4, .04, '#e6e5df').quad(f, at(-1.2), 1.4, .9, 1.2, .05, pane(.45), 'GLASS').quad(f, at(-2.2), 1.4, .9, 1.2, .05, pane(.45), 'GLASS').quad(f, at(-4.4), 1.75, 2.1, .95, .04, '#e6e5df').quad(f, at(-4.5), 1.85, 1.9, .75, .05, pane(.45), 'GLASS');
        g.quad(f, at(-9), .1, 1.2, 2.95, .04, '#d8cbb0').quad(f, at(-14.6), 1.55, 1.2, 1.75, .04, '#e9e9e4').quad(f, at(-14.7), 1.65, 1, .75, .05, pane(.45), 'GLASS').quad(f, at(-14.7), 2.47, 1, .73, .05, '#cfd0cb'); }),
      line(P.world(17.35, -18.3), P.world(-10.35, -18.3), (g, f) => { g.quad(f, 0, .1, 23, 4.55, .03, '#c3c3bd', 'STUCCO'); for (const u of [5.9, 11, 16]) g.quad(f, u, 1.65, 1.5, 1.65, .04, '#ecece8').quad(f, u + .12, 1.77, .58, 1.4, .05, pane(.45), 'GLASS').quad(f, u + .8, 1.77, .58, 1.4, .05, pane(.45), 'GLASS'); }),
      // The loaf and its slices on their white plinth.
      block(P, 12.7, 17.1, 14, 17.2, 6.2, 6.62, '#e7e4dc', 'PLAIN', both), block(P, 13, 16.8, 15.2, 16.8, 6.62, 6.98, '#a3825e', 'PLAIN', both),
      line(P.world(13, 16.85), P.world(16.8, 16.85), (g, f) => { g.box(f, .3, 6.98, 1.15, .62, -.2, 1.2, '#dfe5ea', 'PLAIN').box(f, .22, 7.6, 1.3, .62, -.15, 1.3, '#c98a4c', 'PLAIN').label(f, .32, 7.12, 1.1, .36, -.17, 'SLICED', '#2d4d7c').label(f, .5, 6.66, 2.6, .28, .02, 'HOME OF SLICED BREAD', '#33241a');
        for (let i = 0; i < 4; i++) { const u = 1.7 + i * .5; g.face([f.p(u, 6.98, -.1), f.p(u + 1, 7.62, -.1), f.p(u + 1, 7.62, -1.25), f.p(u, 6.98, -1.25)], '#e7c48d', 'PLAIN', [0, 1, 0]).face([f.p(u, 6.98, -.1), f.p(u + .16, 6.98, -.1), f.p(u + 1.14, 7.6, -.1), f.p(u + 1, 7.7, -.1)], '#b9763c', 'PLAIN', f.n); } }, both),
    ] },
  }, 5768],
]);

// ================================================= Madison Street

P = lot(-62.37, 2447.32, 1.5029, 232.41, 232.22, 13.75);
picture(5833, 'Walnut Street', [-37.65, 2452.34], [
  // Vadnais Electrical: blue ribbed steel with a white stripe near each corner, the gable to Madison Street, one big sliding door on a white track, white service
  // door, lettered board, lamp in the gable. Two green bins by the wall.
  [854345870, {
    from: 'house', kind: 'industrial', extra: { front: 1.5029 }, parts: [P(-6.35, 6.35, -9.55, 9.55, 4.87, 6.45, 'gable', 'v')], style: steel('#4a78ab', '#dfe1e0', '#dfe3e5'),
    fit: { ...base(.08), ...shop, noSign: true, streetDetails: [
      line(P.world(-6.35, 9.55), P.world(6.35, 9.55), (g, f) => { const w = '#dfe4e6'; g.face([f.p(.74, 0, .04), f.p(1.7, 0, .04), f.p(1.7, 5.02, .04), f.p(.74, 4.79, .04)], w, 'METAL', f.n).face([f.p(10.54, 0, .04), f.p(11.45, 0, .04), f.p(11.45, 4.87, .04), f.p(10.54, 5.09, .04)], w, 'METAL', f.n);
        g.box(f, 4.06, .03, 4.3, 4.25, .13, .1, '#4473a6', 'METAL').quad(f, 4.06, .03, .07, 4.25, .14, w).quad(f, 8.29, .03, .07, 4.25, .14, w).box(f, 3.62, 4.28, 9, .13, .2, .2, w).box(f, 5.95, 4.62, .42, .36, .3, .3, '#232427').quad(f, 6.02, 4.66, .28, .18, .31, '#e9dfb8');
        g.box(f, .66, 3.12, 3.02, .8, .1, .1, '#f1f2f0').label(f, 1.5, 3.55, 2.05, .27, .12, 'Vadnais Electrical', '#25344f').label(f, 1.85, 3.22, 1.45, .25, .12, 'Company LLC', '#25344f').label(f, .76, 3.5, .24, .26, .12, 'V', '#2b2b2d').label(f, 1.16, 3.42, .22, .26, .12, 'E', '#2b2b2d').face([f.p(1.12, 3.82, .12), f.p(.98, 3.56, .12), f.p(1.06, 3.56, .12), f.p(.98, 3.28, .12), f.p(1.2, 3.62, .12), f.p(1.11, 3.62, .12)], '#dfa92e', 'PLAIN', f.n);
        g.box(f, .0, 0, .14, 4.7, .05, .06, w).box(f, 12.56, 0, .14, 4.7, .05, .06, w); for (const u of [1.72, 2.6]) g.box(f, u, 0, .68, .95, .85, .7, '#2f6b45').box(f, u - .04, .95, .76, .09, .89, .78, u < 2 ? '#8f9a94' : '#3c7d50'); }),
    ] },
    driveway: P.drive(-.15, 9.6, 4.6, 15), entryWalk: P.walk(-5.6, 9.6, 1.1, 14),
    add: [man(.061, 'front', '#eceeed'), framed(glass('front', .207, .92, 1.25, .92, '#e9ebea', [1, 2]), '#e9ebea'), boards('left', .9, .955, 0, 4.7, '#dfe4e6', 'metal', { vertical: true }), boards('left', .74, .86, 0, 3.6, '#4473a6', 'metal', { vertical: true, projection: .08 })],
  }],
]);

// ================================================= South Washington Street, behind Friendly Auto

P = lot(280.85, 3405.47, 4.6901, 221.02, 221.32, 20);
picture(5841, 'South Washington Street', [206.46, 3380.37], [
  // Pale grey steel shop under a deep blue ribbed-steel mansard: a stone-faced office front with a blue awning in the middle, white service doors, an auction
  // board, a tall roll door at the right; low rubble stone along the foot of the wall.
  [143600675, {
    maxDistance: 60, extra: { front: 4.6901 }, parts: [P(-12.1, 11.8, -11, 27.2, 4.55, 4.55, 'flat', 'v'), P(-10.45, -.7, -27.5, -10.95, 4.5, 5.7, 'gable', 'v', { roofColour: '#5a6d66' })], style: { ...steel('#c9ccca', '#dedcd5', '#7ea6c6'), roofMaterial: 'membrane' },
    fit: { ...inside(base(.1)), floor: 220.75, ...shop, noSign: true, streetDetails: [
      (() => { const g = group({ ...both }), q = (u, v, y) => { const [x, z] = P.world(u, v); return [x, y, z]; }, c = '#6f9dc4', hi = 7.25, lo = 4.7;
        g.face([q(-12.85, 27.95, lo), q(12.55, 27.95, lo), q(10.6, 26.1, hi), q(-10.9, 26.1, hi)], c, 'METALROOF', [0, 1, 0]).face([q(12.55, 27.95, lo), q(12.55, 14, lo), q(10.6, 14, hi), q(10.6, 26.1, hi)], c, 'METALROOF', [0, 1, 0]).face([q(-12.85, 14, lo), q(-12.85, 27.95, lo), q(-10.9, 26.1, hi), q(-10.9, 14, hi)], c, 'METALROOF', [0, 1, 0]);
        g.face([q(10.6, 26.1, hi), q(10.6, 14, hi), q(9.6, 14, 5.3), q(9.6, 25.1, 5.3)], '#c9c9c4', 'PLAIN', [0, 1, 0]).face([q(-10.9, 14, hi), q(-10.9, 26.1, hi), q(-9.9, 25.1, 5.3), q(-9.9, 14, 5.3)], '#c9c9c4', 'PLAIN', [0, 1, 0]).face([q(-10.9, 26.1, hi), q(10.6, 26.1, hi), q(9.6, 25.1, 5.3), q(-9.9, 25.1, 5.3)], '#c9c9c4', 'PLAIN', [0, 1, 0]);
        for (const s of [1, -1]) g.face([q(s > 0 ? 12.55 : -12.85, 14, lo), q(s > 0 ? 9.6 : -9.9, 14, lo), q(s > 0 ? 9.6 : -9.9, 14, 5.3), q(s > 0 ? 10.6 : -10.9, 14, hi)], c, 'METAL', [0, 0, 1]);
        g.face([q(-12.85, 27.95, lo), q(12.55, 27.95, lo), q(11.8, 27.2, lo), q(-12.1, 27.2, lo)], '#d9dcda', 'PLAIN', [0, -1, 0]); return g.data(); })(),
      line(P.world(-12.1, 27.2), P.world(11.8, 27.2), (g, f) => { const st = '#a89a88'; g.quad(f, 4.7, 0, 11.6, .85, .04, st, 'STONE').quad(f, 23.1, 0, .8, .95, .04, st, 'STONE').quad(f, 7.1, 0, 4.3, 3.75, .06, st, 'STONE').face([f.p(7.1, 3.75, .06), f.p(11.4, 3.75, .06), f.p(10.7, 4.25, .06), f.p(7.8, 4.25, .06)], st, 'STONE', f.n);
        g.quad(f, 2.15, .7, 1.35, 1.55, .04, '#ecedea').quad(f, 2.23, .78, 1.19, 1.39, .05, pane(.5), 'GLASS').quad(f, 7.45, .65, 1.55, 1.45, .08, '#e2e2de').quad(f, 7.53, .73, 1.39, 1.29, .09, '#2c2e31').label(f, 7.6, 1.5, 1.25, .3, .1, 'AUCTION', '#e9e9e4').label(f, 7.75, 1.05, .95, .24, .1, 'OFFICE', '#e9e9e4');
        g.quad(f, 9.5, .02, 1.05, 2.15, .08, '#2d2a28').quad(f, 9.65, .3, .75, 1.7, .09, pane(.5), 'GLASS').quad(f, 12.9, .7, 1.1, 1.55, .04, '#ecedea').quad(f, 12.98, .78, .44, 1.39, .05, pane(.5), 'GLASS').quad(f, 13.48, .78, .44, 1.39, .05, pane(.5), 'GLASS');
        g.face([f.p(7.3, 3.05, .08), f.p(11.45, 3.05, .08), f.p(11.55, 2.4, 1), f.p(7.2, 2.4, 1)], '#1f3f86', 'PLAIN', f.n).quad(f, 7.2, 2.15, 4.35, .26, 1, '#2f62b8');
        g.box(f, 12.7, 2.5, 3.75, 2.05, .1, .06, '#eceeed').quad(f, 12.95, 4.2, 3.25, .33, .11, '#2b2c2f').label(f, 13.2, 4.22, 2.75, .29, .12, 'AUCTION!', '#f1f1ee').label(f, 12.95, 3.78, .8, .28, .12, 'BUY', '#3c3d40').label(f, 15.4, 3.78, .85, .28, .12, 'SELL', '#3c3d40').quad(f, 12.95, 3.42, 3.25, .09, .11, '#b23a35').label(f, 13.1, 3, 2.95, .3, .12, 'AUTO AUCTION', '#b23a35');
        g.quad(f, 18.4, 0, 3.35, 4.3, .04, '#dcdedb').quad(f, 18.55, 0, 3.05, 4.15, .05, '#eaecea', 'ROLL_UP'); }),
    ] },
    add: [man(.187, 'front', '#eff0ee'), man(.636, 'front', '#eff0ee')],
  }],
]);

// ================================================= East Ryan Lane

P = lot(1249.92, 2859.35, 1.5839, 232.766, 232.62, 20);
picture(5835, 'East Ryan Lane', [1296.2, 2962.16], [
  // Steel yard: the long high hall stands open below a deep skirt of grey-green ribbed steel on pale posts at its south end; the workshops behind are pale taupe
  // ribbed steel, one bay taller.
  [521650163, {
    maxDistance: 75, extra: { front: 1.5839 }, parts: [P(-48.8, 5.75, 29.8, 51.7, 7.35, 7.35, 'flat', 'u', roofed), P(5.7, 49.8, 27.5, 49.8, 7.35, 7.35, 'flat', 'u'), P(5.7, 42.7, -29.2, 27.55, 6.1, 6.1, 'flat', 'v'), P(-1.9, 5.75, -.3, 11.9, 6.6, 6.6, 'flat', 'v'), P(-7.6, 5.75, -31.5, -.25, 4.6, 4.6, 'flat', 'v'),
      P(-2.6, 42.55, -51, -29.15, 6.1, 6.1, 'flat', 'v'), P(42.75, 47.15, -61, -29.4, 4.8, 4.8, 'flat', 'v', { continuous: true }), P(7.15, 31.75, 49.7, 60, 4.6, 5.6, 'shed', 'u', { eaves: [5.6, 4.6], continuous: true, roofColour: '#a5544a' })], style: steel('#b9b3a5', '#a9b0b2', '#6e766f'),
    fit: { ...inside(base(.1)), ...shop, streetDetails: [block(P, -48.8, 5.7, 29.8, 51.7, 4.35, 8, '#6d756f', 'METAL', { ...both, top: null }), block(P, -48.6, 5.6, 30, 51.5, 7.1, 7.2, '#5a5f5b', 'METAL', { ...near, top: null, soffit: '#55595a' }),
      ...[29.95, 51.55].flatMap(v => [-48.6, -39.6, -30.6, -21.6, -12.6, -3.6].map(u => block(P, u - .14, u + .14, v - .14, v + .14, -.5, 4.4, '#cfd2cf', 'PLAIN', { ...near, top: null }))), ...[37.1, 44.4].map(v => block(P, -48.74, -48.46, v - .14, v + .14, -.5, 4.4, '#cfd2cf', 'PLAIN', { ...near, top: null })),
      ...[[-44, 34, 9, .5], [-31, 40, 12, .7], [-16, 36, 11, .5]].map(([u, v, l, h]) => block(P, u, u + l, v, v + 2.2, -.2, h, '#7d5546', 'METAL'))] },
  }],
]);

// ================================================= Harvester Road

P = lot(863.73, 3266.71, 4.7076, 234.008, 233.98, 20);
picture(5810, 'Harvester Road', [927.11, 3308.42], [
  // Not one flat building but two pale blue-grey steel sheds side by side, gables to the lane: the west one with a weathered, rust-streaked roof and an open
  // sliding door, the east one under white steel with its door shut.
  [440820643, {
    maxDistance: 60, extra: { front: 4.7076 }, parts: [P(-16.6, 17, -.1, 14.3, 4.3, 6, 'gable', 'u', { roofColour: '#a18f86' }), P(-16, 17, -14.5, -1.6, 3.85, 5.5, 'gable', 'u', { roofColour: '#e6e7e6' })], style: steel('#a9b5bc', '#e6e7e6', '#9aa5ab'),
    fit: { ...inside(base(.1)), ...shop, streetDetails: [line(P.world(17, 14.5), P.world(17, -14.5), (g, f) => { g.quad(f, 5.3, 0, 3.9, 3.85, .04, '#26282a').box(f, 1.3, .05, 4, 3.8, .12, .08, '#a3b0b8', 'METAL').box(f, 1.2, 3.85, 9.2, .12, .16, .16, '#7f8a90').box(f, 19.6, .05, 4.6, 3.6, .12, .08, '#a3b0b8', 'METAL').box(f, 19.4, 3.65, 8.4, .12, .16, .16, '#7f8a90'); })] },
  }],
]);

// ================================================= McCormick Street

P = lot(603.39, 3390.82, 3.1326, 224.474, 224.4, 20);
picture(5836, 'McCormick Street', [551.65, 3462.49], [
  // Ready-mix plant: a long white truck shed with a row of open bays behind the gravel pile, and at its west end the two concrete silos on their steel legs with the
  // aggregate belt climbing to them (the belt and the silos also from the air).
  [272408820, {
    maxDistance: 75, extra: { front: 3.1326 }, parts: [P(-17, 19, -6.6, 6.6, 4.6, 5.9, 'gable', 'u')], style: steel('#e4e6e3', '#eceeec', '#d3d6d3'),
    fit: { ...inside(base(.1)), ...shop, streetDetails: [
      line(P.world(-17, 6.6), P.world(19, 6.6), (g, f) => { for (const u of [2.2, 6.3, 10.4, 14.6, 18.7, 23.6]) g.quad(f, u, 0, 3.4, 3.7, .04, '#26282a'); }),
      (() => { const g = group({ ...both }), c = '#a9a59a', s = '#77746c'; for (const [x, z, r, a, b] of [[582.2, 3398, 1.7, 10.2, 18.2], [586.2, 3398.3, 1.95, 10.4, 20.4]]) { drum(g, [x, z], r, r, a, b, c).slab(Array.from({ length: 10 }, (_, i) => [x + r * Math.cos(i * Math.PI / 5), z + r * Math.sin(i * Math.PI / 5)]), b, '#8f8b82'); drum(g, [x, z], .5, r, a - 2.6, a, s, 'METAL', 8); } return g.data(); })(),
      (() => { const g = group({ ...near }); for (const [x, z, r, a] of [[582.2, 3398, 1.7, 10.2], [586.2, 3398.3, 1.95, 10.4]]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) drum(g, [x + i * r * .75, z + j * r * .75], .14, .14, -.5, a, '#6d6a63', 'METAL', 4); drum(g, [586.2, 3398.3], .5, .5, 20.4, 21.6, '#6d6a63', 'METAL', 6); return g.data(); })(),
      (() => { const g = group({ ...both }), a = [563, 3426.5], b = [581.2, 3398.6], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l * .75, (b[0] - a[0]) / l * .75], y0 = 1.6, y1 = 15.4, q = (p, k, y) => [p[0] + n[0] * k, y, p[1] + n[1] * k], c = '#cfc9bb'; g.face([q(a, -1, y0 + 1.3), q(b, -1, y1 + 1.3), q(b, 1, y1 + 1.3), q(a, 1, y0 + 1.3)], c, 'METALROOF', [0, 1, 0]); for (const k of [-1, 1]) g.face([q(a, k, y0), q(b, k, y1), q(b, k, y1 + 1.3), q(a, k, y0 + 1.3)], c, 'METAL', [n[0] * k, 0, n[1] * k]); g.face([q(a, -1, y0), q(b, -1, y1), q(b, 1, y1), q(a, 1, y0)], '#8f897c', 'PLAIN', [0, -1, 0]); return g.data(); })(),
      (() => { const g = group({ ...near }); for (const t of [.3, .6, .88]) for (const k of [-.7, .7]) drum(g, [563 + 18.2 * t + k, 3426.5 - 27.9 * t + k * .6], .12, .12, -.8, 1.6 + 13.8 * t, '#6d6a63', 'METAL', 4); return g.data(); })(),
    ] },
  }],
]);

picture(5824, 'Harvester Road', [931.96, 3718.28], [], [
  // Tan ribbed steel under a white roof (yard of the Harvester Road shops).
  [324568306, steel('#cbb596', '#eceeee', '#b7a183'), {}],
]);

export const dec21cRoute15Pass = photoPass({ name: 'Route 15 landmarks (round five)', homes, light, gone });
