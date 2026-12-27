// Round five: buildings along capture route 17 (stops 780 to 865) that the street pictures show differently from the earlier surveys, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, shrub, wainscot, sash, door,
  drain, porch, bush, bed, fence } from './photo-kit.js';
import { white, trim, none, plain, doors, triple, pair, three, glass, shut, framed, on, boards, under, mainPorch, peak, stoop, iron, shop, inside, open, rooms, roofed, steel, lot, front, side, disc, peakFace, stackOf } from './dec21c-route6-photo-homes.js';
import { group, frame as wall } from './north-washington-fronts.js';
import { pane, line, block, glazing } from './dec21c-route15-photo-homes.js';

const homes = [], light = [], gone = [];
// Drawn close up only, or in both meshes; heights are above the building's floor unless `at` names a spot on the ground.
const near = { at: null }, both = { at: null, near: false };
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row, style: { condition: 'good', garage: none, ...row.style } }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: { ...plain, ...style } }]);
}
// A pointed church window in a white casing: sill y0, arch from y1 to the tip y2.
const lancet = (g, f, u, w, y0, y1, y2) => { const ring = (a, b, c, d) => [f.p(a, c, d), f.p(b, c, d), f.p(b, y1, d), f.p(b - (b - a) * .14, y1 + (y2 - y1) * .55, d), f.p((a + b) / 2, y2 + (c < y0 ? .12 : 0), d), f.p(a + (b - a) * .14, y1 + (y2 - y1) * .55, d), f.p(a, y1, d)];
  return g.face(ring(u - .1, u + w + .1, y0 - .1, .03), white, 'PLAIN', f.n).face(ring(u, u + w, y0, .05), pane(.2), 'GLASS', f.n).quad(f, u, (y0 + y1) / 2 - .03, w, .06, .06, white); };
// Bethel's corner tower stands at 45 degrees to the walls: its east, north, west and south corners.
const tower = [[2.45, 7.09], [3.62, 8.26], [4.79, 7.09], [3.62, 5.92]];
// The earlier surveys styled these by eye: `again` lets the clearer picture replace that. A recoloured home keeps its shape and openings.
const again = { again: true };
let P;


// ================================================= Strategy Lane

P = lot(315.15, 30.50, 4.699, 227.26, 227.26, 15.75);
picture(5969, 'Strategy Lane', [291.12, 76.6], [
  // Edward Jones: a brick hall whose steep gable faces south, with a dark glazed strip from the ground to the rake, the name board on the brick, the entry in a
  // recess on the road side, and the name again on a black board on two posts by the lane (5966).
  [340, {
    ...again, parts: [P(-15.7, 15.7, -6.9, 7, 3.35, 6.6, 'gable', 'u', roofed), ...rooms(P, 3.35, [-.5, 15.7, -6.9, 7], [-15.7, -.45, -6.9, 3.8])], style: brick('#7f5443', '#756d64', '#4a423d'),
    fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [
      side(P, 'left', -15.72, -6.9, 7, (g, f) => g.face([f.p(0, 3.3, 0), f.p(f.L, 3.3, 0), f.p(f.L / 2, 6.5, 0)], '#7f5443', 'BRICK', f.n), both),
      side(P, 'right', 15.72, -6.9, 7, (g, f) => { const x = v => 7 - v; g.face([f.p(0, 3.3, 0), f.p(f.L, 3.3, 0), f.p(f.L / 2, 6.5, 0)], '#7f5443', 'BRICK', f.n)
        .face([f.p(x(2.5), -.1, .04), f.p(x(.45), -.1, .04), f.p(x(.45), 6.25, .04), f.p(x(2.5), 5.3, .04)], '#353d40', 'PLAIN', f.n).quad(f, x(2.4), .1, 1.85, 2.75, .05, pane(.24), 'GLASS').quad(f, x(2.4), 3.05, 1.85, 2.15, .05, pane(.2), 'GLASS')
        .box(f, x(-.5), 2.9, 3.6, .62, .14, .14, '#17211f').label(f, x(-.7), 3, 1.75, .42, .15, 'Edward Jones', '#f0f1ee').label(f, x(-2.6), 3.05, 1.35, .24, .15, 'INVESTMENTS', '#b9c0bc'); }, both),
      line(P.world(-15.7, 3.82), P.world(-.5, 3.82), (g, f) => { g.quad(f, 6.7, 0, 2, 2.35, .04, '#332c28').quad(f, 6.8, .08, .85, 2.17, .05, pane(.3), 'GLASS').quad(f, 7.75, .08, .85, 2.17, .05, pane(.38), 'GLASS'); for (const u of [2.4, 11.4]) g.quad(f, u, .7, 1.7, 1.7, .04, '#332c28').quad(f, u + .08, .78, 1.54, 1.54, .05, pane(.32), 'GLASS'); }),
      line(P.world(-15.5, 6.8), P.world(-.5, 6.8), (g, f) => { for (const u of [0, 5, 10]) g.box(f, u, -.1, .2, 3.35, .1, .2, '#4a423d', 'WOOD', { back: true }); }),
      ...[[[286.4, 51.76], [289.06, 51.76]], [[289.06, 51.64], [286.4, 51.64]]].map(([a, b], i) => line(a, b, (g, f) => { g.quad(f, 0, 3.2, f.L, .56, 0, '#1c2224').label(f, .38, 3.28, 1.95, .4, .02, 'Edward Jones', '#e4e6e3'); if (!i) for (const u of [0, 2.54]) g.box(f, u, -.4, .12, 4.18, .02, .16, '#1c2224', 'METAL', { back: true }); g.quad(f, 0, 3.74, f.L, .04, .01, '#3a4143'); }, { ...both, at: [287.7, 51.7] })),
    ] },
    add: [glass('front', .1, 1.7, .8, 1.6, '#332c28', [2, 1]), glass('front', .45, 1.7, .8, 1.6, '#332c28', [2, 1]), glass('front', .8, 1.7, .8, 1.6, '#332c28', [2, 1])].map(w => ({ ...w, u: (15.2 + w.u * 16.2) / 31.4 })),
  }, 5966, 5971],
]);

P = lot(317.20, 119.70, .005, 225.74, 225.74, 12.75);
picture(5968, 'Strategy Lane', [291.12, 76.6], [
  // Low office building in cream ribbed steel over a smooth foot, under a mauve-brown steel roof with a deep maroon fascia; a small raised gable over one window,
  // the eastern two thirds set back in the shade of the eave. A white notice board on posts stands by the drive.
  [358, {
    ...again, parts: [P(-21.4, 21.4, -7.2, 5.4, 3.3, 5.3, 'gable', 'u'), P(-11.7, -7.1, 5.2, 7.3, 3.2, 4.3, 'gable', 'v'), P(10.4, 13.7, 2.6, 5.4, 3.25, 4.85, 'gable', 'v')], style: steel('#cdc6b2', '#92808a', '#54323f'),
    fit: { ...inside(base(.14)), ...shop, noSign: true, roofOutline: [[-21.4, 7.3], [21.4, 7.3], [21.4, -7.2], [-21.4, -7.2]].map(p => P.world(...p)), streetDetails: [
      ...[[P.world(-21.4, 5.42), P.world(21.4, 5.42)], [P.world(21.42, 5.4), P.world(21.42, -7.2)], [P.world(21.4, -7.22), P.world(-21.4, -7.22)]].map(([a, b]) => line(a, b, (g, f) => g.quad(f, 0, 0, f.L, 1.2, .02, '#d8cdb3', 'STUCCO'))),
      line(P.world(-21.9, 5.95), P.world(-12, 5.95), (g, f) => g.quad(f, 0, 2.95, f.L, .5, 0, '#54323f', 'METAL'), both), line(P.world(-6.8, 5.95), P.world(10.2, 5.95), (g, f) => g.quad(f, 0, 2.95, f.L, .5, 0, '#54323f', 'METAL'), both), line(P.world(13.9, 5.95), P.world(21.9, 5.95), (g, f) => g.quad(f, 0, 2.95, f.L, .5, 0, '#54323f', 'METAL'), both),
      line(P.world(21.9, -7.75), P.world(-21.9, -7.75), (g, f) => g.quad(f, 0, 2.95, f.L, .5, 0, '#54323f', 'METAL'), both),
      // The notice board: white frame with a shallow peaked cap, two name rows on the side toward the highway.
      ...[[[298.55, 95.25], [300.6, 96.95]], [[300.66, 96.87], [298.61, 95.17]]].map(([a, b], i) => line(b, a, (g, f) => { g.quad(f, 0, .75, f.L, 1.4, 0, '#dfe2e3').face([f.p(-.25, 2.13, .02), f.p(f.L + .25, 2.13, .02), f.p(f.L + .1, 2.22, .02), f.p(f.L / 2, 2.38, .02), f.p(-.1, 2.22, .02)], '#eceeee', 'PLAIN', f.n);
        for (const u of [0, f.L - .14]) g.box(f, u, -.3, .14, 2.65, .04, .1, '#eff0ee'); if (!i) g.quad(f, .2, 1.8, f.L - .4, .28, .02, '#34413f').quad(f, .2, 1.05, f.L - .4, .24, .02, '#a9b2b8').quad(f, .2, 1.05, .4, .24, .03, '#2c3f63').label(f, .7, 1.09, 1.6, .16, .03, 'MENTAL HEALTH', '#26303c'); }, { ...both, at: [299.6, 96.1] })),
    ] },
    add: [...[[3.5, .85, 1.1, 1.2], [18.3, .85, .86, 1.37]].map(([u, w, y, h], i) => glass('front', (u + 21.4) / 42.8, w, y, h, i ? '#eeeee8' : '#2f2a28')), glass('front', (12.4 + 21.4) / 42.8, .85, .92, 1.34, '#eeeee8'), ...[14.8, 15.85].map(u => glass('front', (u + 21.4) / 42.8, .8, 1.39, .87, '#eeeee8')), { ...door((6.5 + 21.4) / 42.8, '#2f2a28', .1), glazed: true }, { ...door((-9.4 + 21.4) / 42.8, '#2f2a28', .1), glazed: true, wallAt: P.world(-9.4, 7.3) },
      ...[-19, -15.5, -4, 0].map(u => glass('front', (u + 21.4) / 42.8, .85, 1.1, 1.2, '#2f2a28')), ...[.12, .33].map(u => glass('right', u, .8, .8, 1.35, '#eeeee8')), ...[16.7, 13.5, 4, -5.8, -13, -18].map(u => glass('back', (21.4 - u) / 42.8, 1, 1.4, .65, '#5b5048')), drain(.955), drain(.52)],
  }, 5971, 5973],
]);

picture(5966, 'Strategy Lane', [294.24, 34.28], [], [
  // The clinic's long brick and board building under a grey-brown shingle roof.
  [353, { roofColour: '#83786c' }, again, 5971],
]);

// ================================================= Irving Avenue

P = lot(-269.98, 1011.33, .011, 232.415, 232.77, 30.75);
picture(6039, 'Irving Avenue', [-254.47, 976.49], [
  // Bethel AME church: white lap siding high over a dark block basement that the slope lays bare to the east, pointed windows with a wide traceried one in the
  // gable, and a tower set cornerwise at the north-west corner, its steep dark roof flared at the eave and tipped with a rod. The door is in the tower's far side.
  [822, {
    ...again, parts: [P(-5.4, 3.2, -7, 6.7, 6.53, 11, 'gable', 'v')], style: { ...siding('#eeeeea', '#5f5c61'), roofPitch: null },
    fit: { ...inside({ ...base(1.5, '#565e69', 'stone'), floor: 234.46 }), ...shop, noSign: true, streetDetails: [
      line(P.world(-5.4, 6.72), P.world(3.2, 6.72), (g, f) => { lancet(g, f, 1.67, .42, 1.1, 2.9, 3.58); lancet(g, f, 6.93, .36, 1.1, 2.9, 3.58); lancet(g, f, 3.74, 1.52, 1.1, 2.55, 3.68);
        g.quad(f, 4.45, 1.1, .1, 1.45, .06, white).quad(f, 3.74, 2.45, 1.52, .16, .06, white); for (const s of [-1, 1]) g.face([f.p(4.5 - .05, 2.55, .06), f.p(4.5 + .05, 2.55, .06), f.p(4.5 + s * .5 + .05, 3.3, .06), f.p(4.5 + s * .5 - .05, 3.3, .06)], white, 'PLAIN', f.n);
        g.quad(f, 2.08, -1.86, 1.34, .98, .04, white).quad(f, 2.15, -1.79, .57, .84, .06, pane(.2), 'GLASS').quad(f, 2.78, -1.79, .57, .84, .06, pane(.28), 'GLASS'); }),
      line(P.world(-5.42, -7), P.world(-5.42, 6.7), (g, f) => { for (const v of [-5, -.9, 3.3]) lancet(g, f, v + 6.8, .42, 1.1, 2.9, 3.58); g.quad(f, 5.6, -2.85, 1, 2.05, .04, '#5d6f8c', 'DOOR').quad(f, 5.75, -1.6, .7, .7, .05, '#c9c3a0').quad(f, 5.55, -.72, 1.1, .6, .05, '#e4e6e3'); }),
      line(P.world(3.22, 6.7), P.world(3.22, -7), (g, f) => { for (const v of [2.2, -.9, -5]) lancet(g, f, 6.5 - v, .42, 1.1, 2.9, 3.58); }),
      // Tower walls from its north corner round, then the flared roof and rod.
      ...tower.map((a, i) => line(P.world(...a), P.world(...tower[(i + 1) % 4]), (g, f) => { g.quad(f, 0, 0, f.L, 6.1, 0, '#eeeeea', 'SIDING').quad(f, 0, -2.4, f.L, 2.4, 0, '#565e69', 'STONE').quad(f, 0, 0, .1, 6.1, .02, white).quad(f, f.L - .1, 0, .1, 6.1, .02, white); }, both)),
      line(P.world(...tower[0]), P.world(...tower[1]), (g, f) => { g.quad(f, .42, 1, .62, 1.52, .03, white).quad(f, .52, 1.08, .42, 1.36, .05, '#cfd3d2').quad(f, .52, 1.74, .42, .05, .06, white).quad(f, .4, 3.55, .68, 1.45, .03, '#f3f3ef').quad(f, .5, 3.65, .48, 1.25, .04, '#dfe1de'); }),
      line(P.world(...tower[1]), P.world(...tower[2]), (g, f) => { g.quad(f, .3, 0, 1.05, 2.2, .03, white).quad(f, .4, 0, .85, 2.08, .05, '#d9d5c6', 'DOOR').quad(f, .55, 3.5, .55, 1.5, .03, white).quad(f, .64, 3.58, .37, 1.34, .05, pane(.24), 'GLASS'); }),
      (() => { const g = group({ ...both }), at = (r, i, y) => { const [x, z] = P.world(3.62 + r * [-1, 0, 1, 0][i % 4], 7.09 + r * [0, 1, 0, -1][i % 4]); return [x, y, z]; }, up = (i, k) => { const [x, z] = P.world(3.62 + [-1, 1, 1, -1][i], 7.09 + [1, 1, -1, -1][i]), [a, b] = P.world(3.62, 7.09); return [x - a, k, z - b]; };
        for (let i = 0; i < 4; i++) { g.face([at(1.55, i, 5.95), at(1.55, i + 1, 5.95), at(1.55, i + 1, 6.1), at(1.55, i, 6.1)], white, 'PLAIN', up(i, 0)); for (const [r, y, s, t] of [[1.55, 6.1, 1.06, 6.7], [1.06, 6.7, .14, 9.75]]) g.face([at(r, i, y), at(r, i + 1, y), at(s, i + 1, t), at(s, i, t)], '#453e4c', 'SHINGLE', up(i, 1)); }
        g.slab([0, 1, 2, 3].map(i => { const [x, , z] = at(1.55, i, 0); return [x, z]; }), 5.95, '#dcdcd6', 'PLAIN', [0, -1, 0]); return g.data(); })(),
      line(P.world(3.59, 7.09), P.world(3.65, 7.09), (g, f) => g.box(f, 0, 9.7, .06, .95, .03, .06, '#d5d7d8', 'METAL', { back: true })),
    ] },
    add: [],
  }],
]);


// ================================================= Locust Street

P = lot(267.20, 790.05, 4.734, 230.73, 230.73, 22);
picture(5978, 'Locust Street', [238.17, 832.24], [
  // Tan lap ranch above the street: a broad plain gable to the west with a small gabled entry at its left, and to the south a brick panel with one window beside
  // the wide gable over two white garage doors.
  [693, {
    parts: [P(-9, 9, -9.2, 9.2, 3, 6.9, 'gable', 'v'), P(1, 9, -2.1, 6.8, 3, 5.4, 'gable', 'u')], style: siding('#cbbb9d', '#8f7c6c'),
    fit: base(.2),
    add: [boards('right', 0, .131, -.1, 2.7, '#8a6a55', 'brick'), ...[4.3, .65].map(v => overhead((9.2 - v) / 18.4, 2.8, 2.1, 'right', '#f1f1ed')), sash((9.2 - 8.05) / 18.4, .9, null, .95, 1.25, 'right'), door(.2, '#e9e6dc', .1), porch(.12, .3, 1.5, 'gable', 2, { roofRise: 1, gableSiding: true, colour: trim }), sash(.08, .9, null, .95, 1.25)],
    planting: [bush(.42, 2.6, 1.3, '#4c6a34', 3.5), bush(.7, .9, .6, '#50693a', .9)],
  }],
]);

P = lot(261.70, 560.90, 3.124, 228.424, 228.71, 19);
picture(5983, 'Locust Street', [240.26, 526.6], [
  // Brick ranch seen from behind: cream siding on the garden side under a tan-brown hipped roof, a broad dark brick chimney and a screened porch in dark mesh.
  [576, {
    ...again, keepFeatures: () => true, parts: [P(-11.5, 11.5, -3.6, 6.7, 3.02, 5.52, 'hip', 'u'), P(-4.95, -.95, -7, -3.5, 2.75, 3.3, 'shed', 'u', { eaves: [2.75, 3.3] })], style: brick('#90765f', '#997c62'),
    fit: { streetDetails: [
      line(P.world(-.95, -7.02), P.world(-4.95, -7.02), (g, f) => { g.quad(f, 0, .4, f.L, 1.95, .03, '#2f3230'); for (let u = 0; u < 4; u += .98) g.quad(f, u, .4, .08, 1.95, .05, '#e4e0d2'); g.quad(f, 0, 1.2, f.L, .06, .05, '#e4e0d2'); }),
      ...[[[-4.97, -7], [-4.97, -3.7]], [[-.93, -3.7], [-.93, -7]]].map(([a, b]) => line(P.world(...a), P.world(...b), (g, f) => g.quad(f, .05, .4, f.L - .1, 1.95, .03, '#2f3230'))),
    ] },
    add: [boards('back', 0, 1, -.1, 2.75, '#ded7c4'), boards('left', 0, 1, -.1, 2.75, '#ded7c4'), pair((11.5 - 7.05) / 23, 2, 1.2, 1.1, 'back'), sash((11.5 - 3.1) / 23, .9, null, 1.2, 1.1, 'back'), man((11.5 + 6.65) / 23, 'back', '#e9e6db'), porch(.77, .81, 1.2, 'none', 0, { face: 'back', railing: true, colour: '#6b5648', deckColour: '#7d6654' }),
      sash(.55, .9, null, 1.1, 1.1, 'left'), P.chimney(1.35, -3.15, 5.75, '#5b463e', 2.1, .75)],
  }],
]);

P = lot(208.10, 572.80, 5.189, 229.40077209472656, 229.46, 19.5);
picture(5983, 'Locust Street', [240.26, 526.6], [], [
  // The house at the bend, tan lap over a walk-out lower floor: a white-railed balcony along the end wall, a blue door above it, and below it a white door under a
  // small hood between two white windows.
  [592, siding('#b9ab92', '#64706a', trim, { porch: 'stoop' }), {
    ...again, fit: { blankFaces: ['left'], streetDetails: [
      line(P.world(-8.32, -5.3), P.world(-8.32, 3.6), (g, f) => { const x = v => v + 5.3; g.quad(f, 0, -2.1, f.L, 2.1, .02, '#b1a38b', 'SIDING').quad(f, x(-3.8), .5, .95, 2.08, .05, trim).quad(f, x(-3.72), .5, .79, 2, .06, '#53748f', 'DOOR');
        for (const [v, w, y, h] of [[-3.6, 1.15, -1.4, 1.25], [.35, 1.45, -1.25, 1.1]]) g.quad(f, x(v), y, w, h, .05, trim).quad(f, x(v) + .08, y + .08, w - .16, h - .16, .06, pane(.3), 'GLASS');
        g.quad(f, x(-2.1), -2, 1.35, 2.1, .05, '#f1f1ed', 'DOOR').box(f, x(-2.3), .1, 1.75, .1, .05, .6, trim).quad(f, x(-2.1), .2, 1.35, .3, .5, trim); }),
      line(P.world(-9.45, -4.9), P.world(-9.45, 3.6), (g, f) => { g.box(f, 0, .35, f.L, .16, 0, 1.12, '#8f8371', 'WOOD', { bottom: true }).box(f, 0, .6, f.L, .06, 0, .06, trim).box(f, 0, 1.45, f.L, .07, 0, .07, trim); for (let u = 0; u < f.L; u += .34) g.quad(f, u, .6, .06, .9, .01, trim); for (const u of [0, 2.8, 5.7, f.L - .1]) g.box(f, u, .5, .1, 1.1, 0, .1, trim); }),
    ] },
    add: [sash(.3, .9, null, .95, 1.2), door(.55, '#ecebe6', .5), sash(.8, .9, null, .95, 1.2)],
  }],
]);

// ================================================= Lambert Drive, Boyd Street

P = lot(-609.05, 224.15, 1.553, 226.234, 227.49, 21.25);
picture(5960, 'Lambert Drive', [-631.84, 201.12], [
  // Cream lap house on a tall white block basement, two white overhead doors in the end wall facing the drive and navy shutters above them.
  [393, {
    ...again, keepFeatures: () => true, style: siding('#e4dcc6', '#937e70'), fit: { ...base(2, '#dedcd3', 'stone'), floor: 227.71 },
    add: [...[2.4, -1.9].map(v => overhead((5.1 - v) / 10.2, 2.5, 2.1, 'right', '#efeee8', { sill: 225.55 })), ...[2.6, -2].map(v => shut(sash((5.1 - v) / 10.2, 1, null, .95, 1.2, 'right'), '#2d3a52'))],
  }],
]);

P = lot(-451.55, 168.85, 3.131, 233.78, 234.04, 22.75);
picture(5963, 'Lambert Drive', [-421.06, 195.3], [
  // Grey-tan lap over a brick foot, brown-grey roof, near-black shutters: the front wing's gable to the street and, on its side, a wide triple window.
  [371, {
    ...again, keepFeatures: () => true, style: siding('#aaa592', '#8f7f76', trim, { wall2: { where: 'lower', material: 'brick', colour: '#8d6654' } }), fit: { floor: 234.26 },
    amend: f => f.shutters ? { shutters: '#2f3234' } : {},
    add: [{ ...shut(three((10 - 8.4) / 20, 1.9, .75, 1.5, 'right'), '#2f3234'), wallAt: P.world(.62, 8.6) }],
  }],
]);

// ================================================= Fair Street, Dorney Drive

P = lot(-298.50, 325.00, 4.7124, 229.34, 229.62, 18.5);
picture(6100, 'Fair Street', [-320.64, 357.88], [
  // Blue lap right down to the grass under a pale silver roof.
  [449, { ...again, keepFeatures: f => f.kind !== 'cladding', style: siding('#6484a5', '#bfc2c5'), fit: { floor: 229.95 }, add: [sash(.42, 1.1, null, 1.1, 1.05, 'right'), glass('right', .5, 1.2, -.9, .55, trim)] }],
]);

P = lot(-300.30, 520.95, 4.735, 221.47, 221.45, 17);
picture(6097, 'Fair Street', [-321.96, 481.92], [
  // Blue lap on both floors; brick only round the garage door and entry.
  [559, {
    ...again, keepFeatures: f => !(f.kind === 'cladding' && f.face === 'right'), style: brick('#805544', '#6c625c'), fit: { outlineWalls: undefined },
    add: [boards('left', 0, 1, -.1, 2.55, '#4c7094'), boards('right', 0, 1, -.9, 3.65, '#4c7094'), boards('back', 0, .355, -.9, 3.65, '#4c7094'), boards('back', .355, 1, -.1, 2.55, '#4c7094'), ...[8.5, 5.4].map(u => glass('back', (10.8 - u) / 21.6, 1.1, .2, .55, trim, [2, 1])), ...[.45, .68].map(u => sash(u, .75, null, 2.05, 1.15, 'right')), man(.55, 'right'), sash(.28, .95, null, 1, 1.15, 'left')],
  }, 6112],
]);

P = lot(-124.15, 1155.10, 4.733, 237.183, 237.37, 11.25);
picture(5996, 'Springhill Street', [-112.91, 1171.17], [
  // Cream ribbed steel with a white three-light window in the end wall.
  [914, { ...again, keepFeatures: () => true, style: steel('#cfc6ae', '#d6d5cf'), add: [glass('right', .28, 1.35, .95, 1.2, '#eeeee8', [3, 2])] }],
]);

// ================================================= Recoloured from clearer pictures

picture(6026, 'Borden Street', [-412.02, 263.42], [], [
  [387, { wall: 'siding', wallColour: '#ecece8', roofColour: '#5b5f66', shutters: '#26282b', trim }, again, 5963],
  [400, { wall: 'wood', wallColour: '#cdc6b6', roofColour: '#505764', trim: '#5a5852' }, again, 6024],
  [401, { wall: 'siding', wallColour: '#4d5a62', roofColour: '#73776b', trim }, again],
]);
picture(6029, 'Ridgecrest Drive', [-384.45, 93.67], [
  // Cream lap ranch, grey roof, dark shutters, the garage door a little clear of the wall's end.
  [361, { ...again, keepFeatures: () => true, amend: f => f.kind === 'garage-door' ? { u: .14, w: 4.6 } : {}, style: siding('#ddd0b4', '#77777a', trim, { porch: 'recessed' }), add: [] }],
], [
  [351, { wall: 'brick', wallColour: '#a06d52', roofColour: '#857b72', shutters: '#a6a88b', trim, porch: 'recessed', chimney: 'brick', garage: doors(1, 'right') }, again],
]);
picture(6038, 'Irving Avenue', [-254.47, 976.49], [], [
  [781, { wall: 'brick', wallColour: '#8a4a3c', roofColour: '#9b8f85', shutters: '#2e2a2c', trim, porch: 'recessed' }],
]);
picture(6041, 'Simpson Park', [-209.41, 438.36], [], [
  [534, { wall: 'brick', wallColour: '#714638', roofColour: '#a3a4a4', shutters: '#414739', trim, porch: 'full', garage: doors(1, 'right') }, again],
]);
picture(6072, 'Country Club Drive', [-238.9, 333.63], [], [
  [426, { wall: 'brick', wallColour: '#a86750', roofColour: '#5f6266', shutters: '#eeeeea', trim, porch: 'stoop', garage: doors(1, 'right') }, again, 6115],
]);
picture(6084, 'North Washington Street', [139.7, 701.15], [], [
  [629, { wall: 'siding', wallColour: '#a7b2b9', roofColour: '#9c8578', trim, porch: 'portico' }, again, 6087],
]);
picture(6039, 'Irving Avenue', [-254.47, 976.49], [], [
  // Grey-green lap, tan-brown roof, white trim.
  [841, { wall: 'siding', wallColour: '#8f9184', roofColour: '#8f7d6d', trim }],
]);

// ================================================= Meadowlane Drive

picture(6032, 'Meadowlane Drive', [-472.78, -80.71], [], [
  // Cream lap Cape Cod with black shutters, three dormers in a grey roof and a white garage door.
  [303, siding('#e0d8c4', '#77797b', trim), { ...again, add: [shut(three(.143, 2.24, .67, 1.35), '#2a2c2e'), door(.344, '#4a3a32', .1), shut(pair(.549, 1.92, .79, 1.18), '#2a2c2e'), overhead(.824, 4.58, 2.05, 'front', '#ebe8de'), stoop(.258, .479, 1.34),
    ...[.143, .341, .523].map(u => ({ kind: 'dormer', style: 'gable', face: 'front', u, w: 1.5, ridgeDepth: 3.75, rise: .72, setback: .6, wallHeight: 1.16, windowHeight: .72, windowWidth: .64 }))] }],
]);

export const dec21cRoute17Pass = photoPass({ name: 'Route 17 homes (round five)', homes, light, gone });
