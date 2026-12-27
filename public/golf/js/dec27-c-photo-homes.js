// Round six, batch C: buildings photographed at capture stops 400 to 639 that no earlier round matched to their pictures, one by one.
import { photoPass, siding, brick, steelRoof, base, shrub } from './photo-kit.js';
import { white, trim, none, plain, shop, inside, steel, lot } from './dec21c-route6-photo-homes.js';
import { pane, line, block } from './dec21c-route15-photo-homes.js';

const homes = [], light = [], gone = [];
// Drawn close up only, or in both meshes; heights are above the building's floor unless `at` names a spot on the ground.
const near = { at: null }, both = { at: null, near: false };
// One picture: full rows are [id, row], light rows (45 to 75 m away, or half hidden) likewise. `views` adds other pictures of the same building.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], add: [], ...row, style: { condition: 'good', garage: none, ...row.style } }]);
  for (const [id, row, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], add: [], ...row, style: { ...plain, ...row.style } }]);
}
// Walls stand under the roof sections, everything on them comes from `streetDetails`; the floor is the lot's mapped ground.
const shell = (floor, streetDetails, extra) => ({ ...inside(base(.1)), ...shop, noSign: true, floor, streetDetails: streetDetails.flat(), ...extra });
// A wall seen from outside, from its left end l to its right end r in the lot's own metres; x() turns a lot coordinate into metres along it.
const wallOf = (P, which, at, l, r, fill, options = near) => {
  const flat = which === 'front' || which === 'back', p = c => flat ? P.world(c, at) : P.world(at, c);
  return line(p(l), p(r), (g, f) => fill(g, f, c => Math.abs(c - l)), options);
};
// Sash or fixed window, centre c: frame, glass and a meeting rail.
const win = (g, f, c, w, y, h, frame = white, rail = 'h') => {
  g.quad(f, c - w / 2, y, w, h, .04, frame).quad(f, c - w / 2 + .07, y + .07, w - .14, h - .14, .055, pane(.3), 'GLASS');
  if (rail === 'h') g.quad(f, c - w / 2, y + h / 2 - .03, w, .06, .065, frame);
  if (rail === 'v') g.quad(f, c - .035, y, .07, h, .065, frame);
};
// Personnel door with a lit upper half, and a ribbed overhead or sliding leaf in a frame.
const way = (g, f, c, colour = white, frame = trim, w = .95, h = 2.08) => g.quad(f, c - w / 2 - .08, 0, w + .16, h + .08, .035, frame).quad(f, c - w / 2, 0, w, h, .05, colour, 'DOOR').quad(f, c - w * .28, h * .52, w * .56, h * .36, .06, pane(.26), 'GLASS');
const leaf = (g, f, c, w, h, colour, frame = trim, mat = 'METAL', y = 0) => g.quad(f, c - w / 2 - .12, y, w + .24, h + .12, .035, frame).quad(f, c - w / 2, y, w, h, .05, colour, mat);
// Corner boards and the rake boards of a gable wall: eave and ridge heights.
const edged = (g, f, eave, ridge, colour, w = .16) => {
  g.quad(f, 0, 0, w, eave, .03, colour).quad(f, f.L - w, 0, w, eave, .03, colour);
  const m = f.L / 2; for (const [a, b] of [[0, m], [f.L, m]]) g.face([f.p(a, eave - .3, .03), f.p(b, ridge - .3, .03), f.p(b, ridge - .03, .03), f.p(a, eave - .03, .03)], colour, 'PLAIN', f.n);
};
// The golden M: two tall round arches side by side.
const arches = (g, f, u, y, w, h, d) => {
  const t = w * .13, top = (c, r, k) => Array.from({ length: 7 }, (_, i) => { const a = Math.PI * i / 6; return [c - r * Math.cos(a), k * Math.sin(a) ** .6]; });
  for (const c of [u + w * .28, u + w * .72]) { const o = top(c, w * .28, h), i = top(c, w * .28 - t, h - t);
    for (let k = 0; k < 6; k++) g.face([o[k], o[k + 1], i[k + 1], i[k]].map(([a, b]) => f.p(a, y + b, d)), '#e8b52a', 'PLAIN', f.n); }
};
let P;

// ================================================= West Old Highway 36, Washington Street south

P = lot(150.06, 3865.25, 1.5435, 217.43, 217.43, 40);
{
  const dark = '#4a423f', grey = '#8f8881', stone = '#474342', cream = '#e9ddc4', gold = '#dcb63c';
  picture(5685, 'West Old Highway 36', [146.63, 3785.33], [
    // McDonald's: the grey dining-room front faces the highway under a dark sign band and a long yellow arch, a dark tower and glass entry at its left;
    // the drive-through sides are cream below a deep brown band.
    [836400790, {
      parts: [P(-16.4, -10.4, -1.1, 9.7, 5.3, 5.3, 'flat'), P(-10.4, 14, -7, 9.7, 5.3, 5.3, 'flat')], maxDistance: 75,
      outline: [[14, 9.7], [-16.4, 9.7], [-16.4, -1.1], [-10.4, -1.1], [-10.4, -7], [14, -7]].map(p => P.world(...p)),
      style: siding(cream, '#d9d9d4', dark, { wall: 'stucco' }),
      fit: shell(217.45, [
        wallOf(P, 'right', 14.02, 9.7, -7, (g, f, x) => { g.quad(f, 0, 2.62, x(5.3), 2.75, .02, dark).box(f, x(5.3), 0, x(-7) - x(5.3), 4.7, .3, .3, grey, 'STUCCO').box(f, x(4.6), 4.7, x(-6.6) - x(4.6), .82, .28, .5, '#40474b', 'METAL', { back: true })
          .box(f, x(4.95), 3, 8.5, .27, .85, .55, gold, 'METAL', { bottom: true }).quad(f, x(5.3), 0, x(-7) - x(5.3), .88, .33, stone, 'STONE').label(f, x(3.9), 4.5, 7.6, 1.2, .34, "McDonald's", '#f0f1ee');
          // The yellow arch over the sign band, on short posts.
          const arc = Array.from({ length: 9 }, (_, i) => [x(6.5) + 13.6 * i / 8, 6.05 - 1.15 * ((i - 4.9) / 4.9) ** 2]);
          for (let i = 0; i < 8; i++) { const [a, b] = arc[i], [c, d] = arc[i + 1]; g.face([f.p(a, b - .17, .7), f.p(c, d - .17, .7), f.p(c, d, .7), f.p(a, b, .7)], gold, 'PLAIN', f.n).face([f.p(a, b, .7), f.p(c, d, .7), f.p(c, d, .1), f.p(a, b, .1)], gold, 'PLAIN', [0, 1, 0]); }
        }, both),
        wallOf(P, 'right', 14.02, 9.7, -7, (g, f, x) => { for (const v of [3.7, .85, -2]) g.quad(f, x(v) - 1.15, .9, 2.3, 2.1, .33, '#33383a').quad(f, x(v) - 1.07, .97, 2.14, 1.95, .35, '#4d575a').quad(f, x(v) - 1.07, 2.2, 2.14, .72, .36, '#7d8786');
          for (const v of [3.7, .85, -2]) g.quad(f, x(v) - .03, .97, .06, 1.95, .37, '#33383a'); arches(g, f, x(-4.5), 3.25, 1.25, 1.1, .36);
          g.quad(f, .35, 0, 2.2, 2.45, .05, '#e4e5e1').quad(f, .5, .1, .9, 2.2, .07, pane(.3), 'GLASS').quad(f, 1.5, .1, .95, 2.2, .07, pane(.38), 'GLASS').box(f, .2, 2.45, 2.5, .16, .9, .9, '#c9cbc7', 'METAL', { bottom: true });
          for (const v of [3.2, -.6, -4.6]) g.box(f, x(v), 5.5, .07, .4, .25, .07, '#8d9092', 'METAL', { back: true }); }),
        wallOf(P, 'front', 9.72, -16.4, 14, (g, f, x) => { g.quad(f, 0, 2.95, f.L, 2.38, .02, dark).quad(f, 0, 0, f.L, .7, .02, '#8a6656', 'BRICK').box(f, x(-13), 3.75, 14, .18, 1.1, 1.1, '#c5c8c7', 'METAL', { bottom: true }); }, both),
        wallOf(P, 'front', 9.72, -16.4, 14, (g, f, x) => { way(g, f, x(-1.2), '#3d4244', '#33383a', 1.1, 2.2); for (const u of [-10.5, -5.5]) g.quad(f, x(u) - .95, .95, 1.9, 1.5, .04, '#33383a').quad(f, x(u) - .87, 1.03, .85, 1.34, .06, pane(.3), 'GLASS').quad(f, x(u) + .02, 1.03, .85, 1.34, .06, pane(.4), 'GLASS');
          for (const u of [5, 8.4, 11.8]) win(g, f, x(u), 1.9, .9, 1.95, '#33383a', 'v'); }),
        wallOf(P, 'left', -16.42, -1.1, 9.7, (g, f, x) => { g.quad(f, 0, 4.4, x(5.2), .92, .02, dark).quad(f, x(5.2), 2.95, x(9.7) - x(5.2), 2.38, .02, dark).quad(f, x(5.2), 0, x(9.7) - x(5.2), .55, .02, '#8a5a4a', 'BRICK'); }, both),
        wallOf(P, 'left', -16.42, -1.1, 9.7, (g, f, x) => { arches(g, f, x(6.4), 3.65, 1.7, 1.45, .06); g.quad(f, x(8.15), .55, .5, 2, .04, '#33302e').box(f, x(6.6), 0, .4, 3, .25, .25, '#dcd8cf', 'METAL'); }),
        wallOf(P, 'back', -7.02, 14, -10.4, (g, f) => g.quad(f, 0, 2.95, f.L, 2.38, .02, dark).quad(f, 0, 0, f.L, .7, .02, stone, 'STONE'), both),
        wallOf(P, 'back', -7.02, 14, -10.4, (g, f, x) => { for (const u of [11.5, 7.8, 4.1]) win(g, f, x(u), 2.2, .9, 1.95, '#33383a', 'v'); way(g, f, x(-.5), '#6a625d', dark); }),
        wallOf(P, 'back', -1.12, -10.4, -16.4, (g, f) => g.quad(f, 0, 4.4, f.L, .92, .02, dark), both), wallOf(P, 'left', -10.42, -7, -1.1, (g, f) => g.quad(f, 0, 4.4, f.L, .92, .02, dark), both),
        block(P, -12, -6.5, 1, 5, 5.3, 6.25, '#dcd6c8', 'METAL', both),
      ]),
      planting: [.34, .42, .5, .6].map(u => shrub(u, .9, 3.4, 'left', '#3f5a33', 1.3)),
    }, 5864],
  ]);
}

// ================================================= Windle Drive

P = lot(-129.82, 829.25, -1.2634, 229.3, 229.3, 30);
{
  const tan = '#b4937a', deep = '#5b4a42', ivy = '#555b3d';
  picture(5711, 'Windle Drive', [-189.27, 772.24], [
    // The church on the hill: a tall windowless hall in tan brick under a low hipped roof, a steep A-frame porch on open white timbers at the corner beside it,
    // two-storey flat-roofed wings to the north with ivy over the brick, and a long gabled hall behind.
    [714, {
      parts: [P(-11.5, 10.1, -2, 25.7, 6.6, 8, 'hip', 'v'), P(-20.4, -11.4, -21.3, 21.7, 6.2, 6.2, 'flat'), P(-31.2, -20.3, -20.7, 14.7, 5.6, 5.6, 'flat'), P(-28.6, -18.8, -26.5, -20.6, 4.6, 4.6, 'flat', 'u', { annex: true }),
        P(-11.5, 20.1, -25.3, -11.7, 6.4, 8.4, 'gable', 'u'), P(-11.5, 10.1, -11.8, -1.9, 5.6, 5.6, 'flat'), P(10.1, 17.3, -11.8, -2, 5.6, 5.6, 'flat'), P(17.2, 31.2, -7.4, -2.2, 5, 5, 'flat', 'u', { open: { postWidth: .3, colour: '#e6e2d8', between: 1, beam: .3 } })],
      maxDistance: 60, style: brick(tan, '#85756f', deep), fit: shell(229.35, [
        // The A-frame: shingled upper slopes, slanting timbers carrying them to the ground, glass doors in the shade behind.
        wallOf(P, 'front', 27.6, -20.6, -13.2, (g, f) => { const m = f.L / 2, s = 5.7 / m, rise = 3.55, z = -5.9;
          for (const e of [-1, 1]) { const at = (y, d) => f.p(m + e * (5.7 - y) / s, y, d); g.face([at(5.7 - rise, 0), at(5.7, 0), at(5.7, z), at(5.7 - rise, z)], '#6e5c55', 'SHINGLE', [e * f.t[0], .6, e * f.t[2]]).face([at(5.7 - rise, -.02), at(5.7, -.02), at(5.7, z), at(5.7 - rise, z)], '#4d423d', 'WOOD', [-e * f.t[0], -.6, -e * f.t[2]]);
            const rake = (d, w, c) => g.face([[(5.7 - -.3) / s, -.3], [0, 5.7], [0, 5.7 - w * 1.8], [(5.7 + .3) / s - w, -.3]].map(([a, y]) => f.p(m + e * a, y, d)), c, 'PLAIN', f.n);
            rake(.03, .3, '#e4ded2'); for (const d of [-1.45, -2.9, -4.4]) { g.face([f.p(m + e * 6 / s, -.3, d), f.p(m + e * 3.3 / s, 2.4, d), f.p(m + e * (3.3 / s - .22), 2.4, d), f.p(m + e * (6 / s - .22), -.3, d)], '#e4ded2', 'PLAIN', f.n); } } }, both),
        wallOf(P, 'front', 21.75, -20.4, -13.3, (g, f) => { g.quad(f, 1.3, -.1, 4.5, 2.9, .02, '#2d2826').quad(f, 2.55, 0, .95, 2.2, .04, pane(.24), 'GLASS').quad(f, 3.6, 0, .95, 2.2, .04, pane(.3), 'GLASS'); }),
        wallOf(P, 'front', 21.75, -13.1, -11.5, (g, f) => { for (const y of [.35, 3.4]) g.quad(f, .2, y, 1.2, 1.75, .03, '#2b2726').quad(f, .28, y + .07, 1.04, 1.6, .05, pane(.24), 'GLASS'); }),
        wallOf(P, 'back', -21.32, -11.5, -18.7, (g, f, x) => { way(g, f, x(-14.6), '#5b4a42', deep, 1.8, 2.2); }, { ...near, at: P.world(-14.6, -22) }),
        // Pale control joints divide the hall's walls.
        wallOf(P, 'front', 25.72, -11.5, 10.1, (g, f) => { for (const u of [4.6, 9.6, 14.6, 19.4]) g.quad(f, u, 0, .1, 6.5, .015, '#c9ad95'); g.quad(f, 0, 6.35, f.L, .25, .03, deep); }),
        ...[['right', 10.12, 25.7, -1.9], ['left', -11.52, 21.8, 25.7]].map(([w, at, l, r]) => wallOf(P, w, at, l, r, (g, f) => { for (let u = 4.6; u < f.L - 1; u += 5) g.quad(f, u, 0, .1, 6.5, .015, '#c9ad95'); g.quad(f, 0, 6.35, f.L, .25, .03, deep); })),
        wallOf(P, 'front', 14.72, -31.2, -20.4, (g, f) => { for (const patch of [[[.2, -.4], [3.4, -.4], [3.7, 1.8], [3, 3.1], [3.3, 4.3], [2.3, 5.2], [1.4, 4.4], [1, 2.6], [.4, 2.1]], [[3.9, -.4], [7.6, -.4], [7.2, 1.5], [7.8, 3.6], [6.9, 5.4], [5.6, 4.7], [4.7, 5.1], [4.4, 2.7]], [[8.1, -.4], [10.7, -.4], [10.7, 5.3], [9.7, 5.5], [9, 4], [8.6, 2.4]]]) g.face(patch.map(([a, b]) => f.p(a, b, .05)), ivy, 'PLAIN', f.n); }, both),
        wallOf(P, 'right', -20.35, 21.7, 14.8, (g, f) => g.face([[3.4, -.3], [6.9, -.3], [6.9, 5.6], [5.8, 5.2], [5, 3.6], [4.1, 2.9]].map(([a, b]) => f.p(a, b, .05)), ivy, 'PLAIN', f.n)),
        wallOf(P, 'left', -31.22, -20.7, 14.7, (g, f, x) => { for (const v of [-17, -11.5, -6, -.5, 5, 10.5]) for (const y of [.8, 3.4]) win(g, f, x(v), 1.8, y, 1.4, '#4c4340', 'v'); }),
        wallOf(P, 'back', -25.32, 20.1, -10.3, (g, f, x) => { for (const u of [17, 11.5, 6, .5, -5]) win(g, f, x(u), 1.8, 3.9, 1.4, '#4c4340', 'v'); way(g, f, x(-8.5), '#5b4a42', deep); }),
        wallOf(P, 'right', 17.32, -2.2, -7.4, (g, f) => { g.quad(f, 1.2, 1.7, 2.8, 2.5, .03, '#3a3432').quad(f, 1.3, 1.75, 1.25, 2.3, .05, pane(.28), 'GLASS').quad(f, 2.65, 1.75, 1.25, 2.3, .05, pane(.34), 'GLASS'); }),
      ]),
      planting: [.18, .34, .5, .66, .82].map(u => shrub(u, 3, .9, 'front', '#4a5c33', 1.1)),
    }],
  ]);
}

// ================================================= Cherry Street, the lane behind Walnut Street

P = lot(-11.10, 1442.16, -1.5911, 240.45, 240.45, 30);
picture(1110, 'Cherry St', [47.42, 1459.71], [], [
  // Small orange-brick house behind the hill, two tan-brown gables at right angles; its east gable is tan panelling between white boards, and the west end of
  // the long wing stands open as a carport on a white post (5690).
  [613373517, {
    parts: [P(-.5, 4.3, -6.7, 6.7, 2.65, 4.2, 'gable', 'v', { open: true }), P(-.45, 4.25, -6.7, 1.6, 2.4, 2.4, 'flat'), P(-4.3, -.5, -6.7, .5, 2.65, 4, 'gable', 'u'), P(-.6, 1.9, -5.6, -.6, 3.06, 4, 'gable', 'u')], style: brick('#b97f59', '#a08d7b', trim),
    fit: shell(240.6, [
      wallOf(P, 'back', -6.72, 4.3, -.5, (g, f) => { g.quad(f, 0, 0, f.L, 2.65, .02, '#bd8f70', 'WOOD').face([f.p(0, 2.4, .02), f.p(f.L, 2.4, .02), f.p(f.L, 2.6, .02), f.p(f.L / 2, 4.1, .02), f.p(0, 2.6, .02)], '#bd8f70', 'WOOD', f.n); edged(g, f, 2.65, 4.2, '#f0ede4', .18); }, both),
      wallOf(P, 'front', .52, -4.3, -.5, (g, f, x) => { win(g, f, x(-2.3), 1.5, 1.2, 1.05, white, 'v'); g.quad(f, x(-3.3), .3, 1, .75, .05, '#ecebe4'); }),
      wallOf(P, 'front', 1.62, -.5, 4.3, (g, f, x) => { way(g, f, x(.6), '#e6e4dc'); }),
      wallOf(P, 'front', 6.6, -.5, 4.3, (g, f) => { for (const u of [.05, f.L - .19]) g.box(f, u, -.4, .14, 3.05, 0, .14, trim, 'PLAIN', { back: true }); g.face([f.p(0, 2.6, .02), f.p(f.L, 2.6, .02), f.p(f.L / 2, 4.1, .02)], '#bd8f70', 'WOOD', f.n); }, both),
      wallOf(P, 'back', -6.72, -.5, -4.3, (g, f, x) => win(g, f, x(-2.4), 1.2, 1, 1.2)), wallOf(P, 'left', -4.32, -6.7, .5, (g, f, x) => { win(g, f, x(-4.8), .9, 1, 1.2); win(g, f, x(-1.4), .9, 1, 1.2); }),
      wallOf(P, 'right', 4.32, 1.6, -6.7, (g, f, x) => { win(g, f, x(-.4), .9, 1, 1.2); win(g, f, x(-4.2), 1.4, 1, 1.2, white, 'v'); }),
    ]),
  }, 5690],
]);

// ================================================= Gale Street

P = lot(610.54, 1925.47, 3.1284, 231.75, 231.75, 60);
{
  const blue = '#2f66cc', pale = '#e3e8ea';
  picture(4497, 'Gale St', [673.07, 1903.94], [], [
    // The bus company's big blue steel shed: a wide low gable to the yard, two white sliding doors on one long rail, white corner and rake trim. The lower
    // shed the map and the older aerial view show on its south side is gone: 4497 looks across its place to the cottages on Hill Street. Mapped as a house.
    [834730990, {
      kind: 'industrial', from: 'house', parts: [P(-13.4, 13.4, -17.1, 1.7, 4.35, 6.65, 'gable', 'u')], outline: [[-13.4, -17.1], [13.4, -17.1], [13.4, 1.7], [-13.4, 1.7]].map(p => P.world(...p)), style: steel(blue, '#c4cfd3', trim),
      fit: shell(231.8, [
        wallOf(P, 'right', 13.42, 1.7, -17.1, (g, f, x) => { edged(g, f, 4.3, 6.6, trim, .26); g.quad(f, x(-3.75), 0, 7.95, 3.85, .05, pale, 'METAL').quad(f, x(.3), 3.85, 16, .16, .07, '#c3d2ea'); }, both),
        wallOf(P, 'right', 13.42, 1.7, -17.1, (g, f, x) => { g.quad(f, x(-7.73), 0, .07, 3.85, .06, '#9aa3a8').quad(f, x(-7), 5.55, .3, .55, .2, '#5d6a7c').quad(f, x(-8.3), 5.05, .6, .35, .12, '#8f938c'); }),
        wallOf(P, 'left', -13.42, -17.1, 1.7, (g, f) => edged(g, f, 4.3, 6.6, trim, .26)), wallOf(P, 'back', -17.12, 13.4, -13.4, (g, f) => { for (const u of [0, f.L - .26]) g.quad(f, u, 0, .26, 4.3, .03, trim); way(g, f, 5, '#dfe3e4'); }),
      ]),
    }],
  ]);
}

// ================================================= South of US 36

// The mapped outline sits 1.5 m east of where the picture and the aerial view put the walls.
P = lot(1203.64, 4048.52, .0293, 219.79, 219.79, 40);
{
  const skirt = '#55565b', dark = '#4b4b50', navy = '#262c44';
  picture(5730, 'Chicago-Kansas City Expressway', [1153.94, 3988.42], [], [
    // Long cream steel shop with a dark skirt under a brown gable roof: a navy awning over the office end, two tall dark overhead doors and small high windows
    // along the west side. Mapped as a house.
    [638508905, {
      kind: 'commercial', from: 'house', parts: [P(-5.7, 5.7, -20, 20, 5.05, 6.7, 'gable', 'v')], outline: [[-5.7, -20], [5.7, -20], [5.7, 20], [-5.7, 20]].map(p => P.world(...p)), style: steel('#ded8c8', '#8c7a6d', '#5a4c44'),
      fit: shell(219.85, [
        wallOf(P, 'right', 5.72, 20, -20, (g, f, x) => { g.quad(f, 0, 0, f.L, 1.02, .02, skirt, 'METAL'); for (const [v, w, h] of [[3.9, 3.4, 3.6], [-8.8, 3.4, 3.85]]) g.quad(f, x(v) - w / 2, 0, w, h, .04, dark, 'METAL'); }, both),
        wallOf(P, 'right', 5.72, 20, -20, (g, f, x) => { for (const [v, w, y] of [[15.1, 1.15, 3.95], [10.9, .95, 4.05]]) win(g, f, x(v), w, y, .75, '#4a4745', 'v'); g.quad(f, x(12.7), 4.05, .32, .3, .06, '#3c3a3a').quad(f, x(-6.7), 3.95, .4, .25, .12, '#3c3a3a'); win(g, f, x(-1.3), 1.15, 1.25, .9, '#d9d5c8', 'v'); way(g, f, x(1), '#5a5a5e', '#c9c4b5'); way(g, f, x(-11.7), '#6a6a6c', '#c9c4b5');
          for (const v of [3.9, -8.8]) for (const y of [.75, 1.5, 2.25, 3]) g.quad(f, x(v) - 1.7, y, 3.4, .03, .05, '#36363a'); for (const v of [19.8, 6.1, -4.4, -19.7]) g.quad(f, x(v), 0, .1, 5, .05, '#cfc8b6'); }),
        wallOf(P, 'front', 20.02, -5.7, 5.7, (g, f, x) => { g.quad(f, 0, 0, f.L, 1.02, .02, skirt, 'METAL').quad(f, 0, 2.2, f.L, .35, .03, '#ece8dc'); const [a, b, d] = [x(-5.6), x(4.6), 1.5];
          g.face([f.p(a, 2.5, d), f.p(b, 2.5, d), f.p(b - .35, 3.65, .03), f.p(a + .5, 3.65, .03)], navy, 'METAL', [f.n[0], .8, f.n[2]]).face([f.p(a, 2.5, .03), f.p(a, 2.5, d), f.p(a + .5, 3.65, .03)], navy, 'METAL', [-f.t[0], 0, -f.t[2]]).face([f.p(b, 2.5, .03), f.p(b, 2.5, d), f.p(b - .35, 3.65, .03)], navy, 'METAL', f.t); g.quad(f, a, 2.42, b - a, .12, d, '#3a4058'); }, both),
        wallOf(P, 'front', 20.02, -5.7, 5.7, (g, f, x) => { for (const [u, w] of [[-3.8, 1.9], [-.6, 1.5], [3.2, 1.5]]) win(g, f, x(u), w, .95, 1.25, '#45464a', 'v'); way(g, f, x(1.3), '#3f4246', '#45464a'); for (const u of [.1, 3.5, 7, 10.1]) g.box(f, u, 0, .1, 2.45, 1.45, .1, '#6d6e70', 'METAL', { back: true }); }),
        wallOf(P, 'back', -20.02, 5.7, -5.7, (g, f) => { g.quad(f, 0, 0, f.L, 1.02, .02, skirt, 'METAL'); leaf(g, f, 5.7, 3.4, 3.7, dark, '#cfc8b6'); }), wallOf(P, 'left', -5.72, -20, 20, (g, f, x) => { g.quad(f, 0, 0, f.L, 1.02, .02, skirt, 'METAL'); for (const v of [-13, -4, 5]) leaf(g, f, x(v), 3.4, 3.7, dark, '#cfc8b6'); }),
        ...[-.9, -4.6].map(v => wallOf(P, 'right', 4.2, v, v - .22, (g, f) => g.box(f, 0, 5.2, .22, 2.1, 0, .22, '#8f8f8d', 'METAL', { back: true }))),
      ]),
    }],
  ]);
}

P = lot(-397.74, 3749.98, -3.1175, 212.1, 212.1, 60);
picture(1527, 'Gilbert St', [-319.27, 3751.14], [], [
  // Large shop in cream lap siding under a broad grey shingle gable, one glazed door in the long east wall; behind it a lower grey link and a hipped wing with a
  // rusty brown roof, and a flat metal lean-to on the west side.
  [224308195, {
    parts: [P(-6.5, 16.4, -6, 16.2, 2.9, 7.15, 'gable', 'v'), P(-6.5, 6.8, -11.3, -5.9, 2.9, 4.5, 'gable', 'u'), P(-3.6, 6.8, -16.2, -10.4, 3.3, 5.2, 'hip', 'u', { roofColour: '#93705f' }), P(-16.4, -6.4, 8.2, 16.2, 2.8, 2.8, 'flat', 'u', { roofColour: '#c3ccd0' })], style: siding('#d9d2c1', '#8b8780', '#e3dfd2'),
    fit: shell(212.2, [
      wallOf(P, 'right', 16.42, 16.2, -6, (g, f, x) => { way(g, f, x(5.2), '#4a5150', '#e9e6dc', 1, 2.1); g.quad(f, x(5.6), 1, .8, .06, .07, '#d9d6cc'); }),
      wallOf(P, 'front', 16.22, -6.5, 16.4, (g, f, x) => { leaf(g, f, x(1), 4.2, 2.6, '#e6e4dc'); way(g, f, x(5.6), '#e6e4dc'); win(g, f, x(10.5), 1.7, 1, 1.2, white, 'v'); }),
      wallOf(P, 'right', 6.82, -10.4, -16.2, (g, f, x) => win(g, f, x(-13.3), 1.2, 1.2, 1.1)), wallOf(P, 'back', -6.02, 16.4, 6.8, (g, f, x) => win(g, f, x(11.5), 1.2, 1.1, 1.1)),
    ]),
  }, 5734, 1525],
]);

// ================================================= US 65 north

P = lot(1158.67, -2796.04, 2.8156, 252.17, 252.17, 50);
{
  const red = '#8b3532', blue = '#3b6ca6';
  picture(5740, 'Liv 228', [1130.08, -2729.9], [], [
    // Kelly's Fireworks: a long white steel hall with a barn-red skirt and trim, the name in blue on the wall, a pale overhead door at the left and a porch with a
    // small raised gable over the shop entrance. Mapped as a house.
    [88132174, {
      kind: 'commercial', from: 'house', extra: { door: [...P.world(2.1, 10.1), -.326] }, parts: [P(-15.7, 15.6, -9.5, 9.5, 3.4, 6, 'gable', 'u')], style: steel('#e8e9e7', '#d5dcde', red),
      fit: shell(252.2, [
        ...[['front', 9.52, -15.7, 15.6], ['back', -9.52, 15.6, -15.7], ['left', -15.72, -9.5, 9.5], ['right', 15.62, 9.5, -9.5]].map(([w, at, l, r]) => wallOf(P, w, at, l, r, (g, f) => { g.quad(f, 0, 0, f.L, 1, .02, red, 'METAL'); if (w === 'left' || w === 'right') edged(g, f, 3.4, 6, red, .16); else for (const u of [0, f.L - .16]) g.quad(f, u, 0, .16, 3.35, .03, red); }, both)),
        wallOf(P, 'front', 9.52, -15.7, 15.6, (g, f, x) => { leaf(g, f, x(-13), 2.5, 2.7, '#d9d9d2', red); g.quad(f, .16, 0, .14, 3.35, .05, '#f1f1ee').label(f, x(-8.6), 1.05, 7, 1.8, .06, 'Fireworks', blue);
          g.labels.push({ text: 'Kelly’s', ink: blue, corners: [[x(-11.2), .95], [x(-7.7), 2], [x(-8.2), 3.4], [x(-11.7), 2.35]].map(([u, y]) => f.p(u, y, .06)) });
          win(g, f, x(.75), 1.5, .95, 1.15, white, 'v'); win(g, f, x(4.95), 1.4, .95, 1.15, white, 'v'); g.quad(f, x(1.75), 0, 1.35, 2.2, .04, white).quad(f, x(1.8), .05, .62, 2.05, .06, '#2f6fae', 'DOOR').quad(f, x(2.45), .05, .6, 2.05, .06, pane(.3), 'GLASS'); g.quad(f, x(-3.4), .1, .08, 1.5, .1, '#7a7a78').quad(f, x(-2.9), .1, .08, 1.3, .1, '#7a7a78'); }),
        // The porch: flat white roof with a red fascia, posts, the raised gable over the door.
        wallOf(P, 'front', 12, -2.6, 7.7, (g, f, x) => { g.box(f, 0, 2.4, f.L, .32, 0, 2.5, '#eceeec', 'METAL', { bottom: true }).quad(f, 0, 2.4, f.L, .13, .03, red); const a = x(2), b = x(6.4), m = (a + b) / 2;
          for (const d of [.03]) g.face([f.p(a, 2.72, d), f.p(b, 2.72, d), f.p(m, 3.35, d)], '#eceeec', 'METAL', f.n); for (const [p, q] of [[a, m], [b, m]]) g.face([f.p(p, 2.72, .06), f.p(q, 3.37, .06), f.p(q, 3.37, -2.5), f.p(p, 2.72, -2.5)], '#d5dcde', 'METALROOF', [0, 1, 0]);
          for (const u of [.3, x(1.9), x(4), x(6.4)]) g.box(f, u, -.1, .14, 2.5, -.05, .14, white, 'PLAIN', { back: true, top: false }); }, both),
        wallOf(P, 'left', -15.72, -9.5, 9.5, (g, f, x) => { leaf(g, f, x(4.3), 3.2, 3.1, '#3f4242', red); g.quad(f, x(-.35), 5.1, .7, .3, .05, '#a9adad'); }), wallOf(P, 'back', -9.52, 15.6, -15.7, (g, f, x) => { way(g, f, x(7), '#dcdcd6', red); way(g, f, x(-8), '#dcdcd6', red); }),
      ]),
    }],
  ]);
}

// Martin's old place by the highway: brush has closed over the house. What shows past it (6511) is the porch across the end toward the road: the last brown
// shingles at its left, bare rafters under a red creeper beyond them, two posts with braces, a blue door and a white door leaning in the wreckage.
P = lot(1002.17, -2506.53, 1.5743, 254.6, 254.6, 40);
picture(6511, 'North Washington Street', [1050.58, -2484.64], [], [
  [84190640, {
    parts: [P(-4.5, 4.5, -9.9, 9.6, 2.65, 3.6, 'gable', 'v'), P(-6.5, -5.1, 9.6, 14.3, 2.6, 3.7, 'gable', 'u', { open: { postWidth: .16, colour: '#d9d4c6', between: 0, beam: .15 } })], outline: [[-4.5, -9.9], [4.5, -9.9], [4.5, 9.6], [1.7, 9.6], [1.7, 14.3], [-6.5, 14.3], [-6.5, 9.6], [-4.5, 9.6]].map(p => P.world(...p)), style: { ...brick('#8d5747', '#8a6148', '#cbbfae'), condition: .25 },
    fit: shell(254.7, [
      wallOf(P, 'front', 9.62, -4.5, 4.5, (g, f, x) => { way(g, f, x(-3.2), '#3f6f9c', '#cbbfae'); g.face([[x(-2), 0], [x(-1.2), 0], [x(-1.75), 1.95], [x(-2.1), 1.95]].map(([a, b]) => f.p(a, b, .35)), '#e4e4de', 'PLAIN', f.n).quad(f, x(.9), .9, 1.6, 1.15, .04, '#3a302c'); }),
      // The porch frame without its roof: beam, posts with braces, rafters up to the ridge, creeper over the middle.
      wallOf(P, 'front', 14.2, -5.1, 1.7, (g, f) => {
        g.box(f, 0, 2.42, f.L, .18, 0, .14, '#bdb29c', 'WOOD', { back: true, bottom: true }).box(f, 0, 3.55, f.L, .14, -2.2, .06, '#a89d88', 'WOOD', { back: true, bottom: true });
        for (const u of [.02, 2, f.L - .16]) { g.box(f, u, -.4, .15, 2.85, 0, .14, '#d9d4c6', 'WOOD', { back: true }); for (const e of [-1, 1]) g.face([f.p(u + .07, 1.75, .01), f.p(u + .07 + e * .62, 2.42, .01), f.p(u + .07 + e * .48, 2.42, .01), f.p(u + .07, 1.92, .01)], '#d9d4c6', 'WOOD', f.n); }
        for (let u = .25; u < f.L; u += .8) for (const n of [-1, 1]) g.face([f.p(u, 2.58, .1), f.p(u + .09, 2.58, .1), f.p(u + .09, 3.68, -2.2), f.p(u, 3.68, -2.2)], '#cfc4ae', 'WOOD', [0, n, 0]);
        for (const [a, b] of [[.7, 2.3], [2, 3.6], [3.4, 4.9]]) g.face([f.p(a, 2.7, .06), f.p(b, 2.62, .06), f.p(b - .2, 3.35, -1.4), f.p(a + .3, 3.6, -1.9)], '#7d4a35', 'PLAIN', [0, 1, 0]);
      }, both),
      wallOf(P, 'left', -4.52, -9.9, 9.6, (g, f, x) => { for (const v of [-6.5, -2.8, 4.5]) g.quad(f, x(v) - .6, .9, 1.2, 1.15, .04, '#3a302c'); }), wallOf(P, 'right', 4.52, 9.6, -9.9, (g, f, x) => { for (const v of [4.5, -4]) g.quad(f, x(v) - .6, .9, 1.2, 1.15, .04, '#3a302c'); })]),
    planting: [...[.03, .16, .29, .42, .55, .68, .8, .92].map((u, i) => shrub(u, 4.6, 3.5 + (i % 3) * .5, 'left', ['#6a7138', '#5b6a35', '#76763c'][i % 3], 2)), shrub(.68, 4.2, 3.3, 'front', '#6a7138', 3)],
  }, 5744],
]);

// ================================================= State Route V

P = lot(2591.48, 1351.30, .011, 233.6, 233.6, 45);
{
  const red = '#8c3b3c', tin = '#e9ebee', brickRed = '#8f5747', board = '#8d857c';
  // Brick over the house walls, which the barn's white steel would otherwise continue across.
  const clad = (which, at, l, r, h = 2.1) => wallOf(P, which, at, l, r, (g, f) => g.quad(f, 0, -.9, f.L, h + .9, .02, brickRed, 'BRICK'), both);
  picture(5749, 'State Route V', [2533.6, 1306.52], [], [
    // A tall white steel barn with red trim, its long lean-to toward the road and a row of small upper windows, joined to an empty brick ranch house: boarded
    // windows, a white panel where the garage was, and peeling white boards in the west gable.
    [2435335941, {
      parts: [P(-21.2, 2.4, 4.7, 9.9, 6, 7.5, 'shed', 'u', { eaves: [7.5, 6] }), P(-21.2, 2.4, -2.8, 4.7, 4.95, 7.5, 'shed', 'u', { eaves: [4.95, 7.5] }), P(-21.2, 2.4, 9.85, 14.1, 2.85, 4.1, 'shed', 'u', { eaves: [4.1, 2.85] }), P(-21.2, -1.9, -10.9, -2.75, 3, 4.6, 'shed', 'u', { eaves: [3, 4.6], roofColour: '#e4e2dc' }),
        P(-1.9, 8.3, -10.9, -1.3, 2.15, 4.95, 'gable', 'u'), P(8.2, 21.2, -10.9, -1.3, 2.1, 4.2, 'gable', 'u'), P(8.8, 15.7, -14.1, -8, 2.1, 3.7, 'gable', 'v')],
      outline: [[8.8, -14.1], [15.7, -14.1], [15.7, -10.9], [21.2, -10.9], [21.2, -1.3], [2.4, -1.3], [2.4, 14.1], [-21.2, 14.1], [-21.2, -10.9], [8.8, -10.9]].map(p => P.world(...p)), style: { ...steel(tin, '#6f665f', '#e6e4de'), condition: .6 },
      fit: shell(233.62, [
        // Barn: west wall trim, then the two window rows on the road side.
        wallOf(P, 'right', 2.42, 14.1, -2.8, (g, f, x) => { const strip = (a, ya, b, yb) => g.face([f.p(x(a), ya - .24, .04), f.p(x(b), yb - .24, .04), f.p(x(b), yb, .04), f.p(x(a), ya, .04)], red, 'PLAIN', f.n); strip(14.1, 2.85, 9.9, 4.1); strip(9.9, 6, 4.7, 7.5); strip(4.7, 7.5, -2.8, 4.95); g.quad(f, 0, 0, .16, 2.8, .04, red).quad(f, x(9.98), 4, .16, 2, .04, red).quad(f, f.L - .16, 2, .16, 2.95, .04, red); }, both),
        wallOf(P, 'right', 2.42, 14.1, -2.8, (g, f, x) => { for (const [v, y] of [[7, 4.5], [3.5, 4.5], [-.2, 3.6]]) win(g, f, x(v), .55, y, .95, '#4a4a4c'); }),
        wallOf(P, 'front', 9.92, -21.2, 2.4, (g, f) => { for (let i = 0; i < 6; i++) win(g, f, 2.4 + i * 3.8, .55, 4.55, .95, '#4a4a4c'); }),
        wallOf(P, 'front', 14.12, -21.2, 2.4, (g, f, x) => { g.quad(f, 0, 0, .14, 2.8, .04, red); win(g, f, x(-11.5), .55, 1.35, .85, '#4a4a4c'); win(g, f, x(-6.6), .55, 1.35, .85, '#4a4a4c'); way(g, f, x(-.9), '#dfe1e3', '#b9bcc0', 1, 2.05); }),
        // House.
        clad('front', -1.28, 2.4, 21.2), clad('right', 21.22, -1.3, -10.9), clad('back', -10.92, 21.2, 15.7), clad('back', -14.12, 15.7, 8.8), clad('right', 15.72, -10.9, -14.1), clad('left', 8.78, -14.1, -10.9), clad('back', -10.92, 8.8, -1.9),
        wallOf(P, 'front', -1.24, 2.4, 21.2, (g, f, x) => { for (const u of [4.5, 9.2, 16.5, 18.7]) g.quad(f, x(u) - .7, .75, 1.4, 1.1, .04, white).quad(f, x(u) - .62, .82, 1.24, .96, .05, board, 'WOOD'); way(g, f, x(7.6), '#eceae4', white, .9, 1.95); g.quad(f, x(10.7), -.1, 4.1, 2.12, .05, '#e6e5df', 'WOOD'); }),
        wallOf(P, 'right', 21.24, -1.3, -10.9, (g, f) => { const m = f.L / 2; g.quad(f, 1, .75, 1.1, 1.1, .04, board, 'WOOD').quad(f, 3.2, -.2, 3.3, 2.2, .04, '#3a3634').quad(f, 3.3, -.1, .1, 2, .06, white).quad(f, 4.2, -.1, 1.6, 2, .06, '#d5d3cc').quad(f, 7, -.2, 1.3, 2.2, .05, '#ebeae5', 'DOOR');
          g.face([f.p(.2, 2.05, .05), f.p(f.L - .2, 2.05, .05), f.p(m, 4.05, .05)], '#e4e2db', 'WOOD', f.n); for (const [a, b, w, h] of [[3.1, 2.25, .5, .25], [4.2, 2.6, .35, .5], [5.3, 2.3, .7, .22], [4.7, 3.2, .3, .3]]) g.quad(f, a, b, w, h, .06, '#8d8378'); }),
        wallOf(P, 'right', 8.32, -1.3, -10.9, (g, f) => g.face([f.p(0, 2.1, .03), f.p(f.L, 2.1, .03), f.p(f.L / 2, 4.9, .03)], '#e9e8e3', 'WOOD', f.n), both),
        wallOf(P, 'back', -14.14, 15.7, 8.8, (g, f, x) => g.quad(f, x(13) - .8, .75, 1.6, 1.1, .04, board, 'WOOD')),
      ]),
    }],
  ]);
}

P = lot(4974.89, 1328.47, .0152, 225.77, 225.77, 60);
{
  const dark = '#3b3c3f', tin = '#e1e4e8', door = '#c9c7c0';
  picture(5762, 'State Route V', [4933.37, 1265.12], [
    // Two white steel shop buildings side by side with dark corner and rake trim: an overhead door in each west gable, a tall framed sliding door in the second
    // one, a lower shed roof on its far side, and two small windows in the long north wall.
    [2507072197, {
      maxDistance: 75, parts: [P(-13, 13.3, 4.7, 14.8, 4.4, 5.95, 'gable', 'u'), P(-13, 13.3, -7.2, 4.4, 4.2, 5.75, 'gable', 'u'), P(-3.7, 13.3, -14.8, -7.15, 2.95, 4.1, 'shed', 'u', { eaves: [2.95, 4.1] }), P(-13, -3.6, -10.1, -7.15, 3.4, 4.1, 'shed', 'u', { eaves: [3.4, 4.1] })],
      outline: [[-3.7, -14.8], [13.3, -14.8], [13.3, 14.8], [-13, 14.8], [-13, -10.1], [-3.7, -10.1]].map(p => P.world(...p)), style: steel(tin, '#e8eaea', dark), fit: shell(225.85, [
        wallOf(P, 'right', 13.32, 14.8, 4.7, (g, f, x) => { edged(g, f, 4.4, 5.95, dark, .16); g.quad(f, x(9.6), 0, .16, 4.4, .035, dark).quad(f, 0, 4.25, f.L, .12, .035, dark); leaf(g, f, x(11.85), 3.7, 3.7, door, '#8b8d8e'); }, both),
        wallOf(P, 'right', 13.32, 4.4, -7.2, (g, f, x) => { edged(g, f, 4.2, 5.75, dark, .16); leaf(g, f, x(1.2), 2.8, 3.1, door, '#8b8d8e'); g.quad(f, x(-1), 0, 5.2, 3.7, .04, dark).quad(f, x(-1.15), 0, 2.6, 3.5, .06, tin, 'METAL').quad(f, x(-3.85), 0, 2.2, 3, .05, '#2a2b2d'); }, both),
        wallOf(P, 'right', 13.32, -7.2, -14.8, (g, f) => g.quad(f, f.L - .14, 0, .14, 2.9, .03, dark).quad(f, 0, 0, .14, 4, .03, dark)),
        wallOf(P, 'front', 14.82, -13, 13.3, (g, f, x) => { for (const u of [0, f.L - .16]) g.quad(f, u, 0, .16, 4.35, .03, dark); for (const u of [-9.3, -1.6]) win(g, f, x(u), .9, .95, 1.05, '#55575a'); }),
        wallOf(P, 'left', -13.02, 4.7, 14.8, (g, f, x) => { edged(g, f, 4.4, 5.95, dark, .16); way(g, f, x(9.7), '#d9dadb', dark); }), wallOf(P, 'left', -13.02, -7.2, 4.4, (g, f, x) => { edged(g, f, 4.2, 5.75, dark, .16); leaf(g, f, x(-1.4), 3.4, 3.2, door, '#8b8d8e'); }),
      ]),
    }],
  ]);
}

// ================================================= Chillicothe Municipal Airport

P = lot(5215.81, 3798.44, -1.577, 233.21, 233.21, 60);
{
  const red = '#8c3f38', cream = '#ecebe4', dim = '#393332';
  const flag = [5196.05, 3750.9];
  const gable = (u0, u1, open) => wallOf(P, 'front', 20.92, u0, u1, (g, f) => { edged(g, f, 3.55, 6, cream, .18); if (open) g.quad(f, f.L / 2 - 2.6, 0, 5.2, 3.5, .04, cream).quad(f, f.L / 2 - 2.45, 0, 4.9, 3.35, .06, dim); }, both);
  picture(5758, 'Chillicothe Municipal Airport', [5178.34, 3720.29], [
    // Barn-red steel offices and shops at the airport turn: three long halls side by side with white roofs, the first with a small white gabled porch and white
    // windows, tall doors in the west gables of the others, and a lower wing reaching north toward the road; the flag stands on the lawn in front.
    [2498374155, {
      maxDistance: 75, parts: [P(-17.2, .8, -20.9, 20.9, 3.55, 6, 'gable', 'v'), P(1.8, 19.6, -20.9, 20.6, 3.55, 6, 'gable', 'v'), P(19.9, 37.9, -20.9, 20.4, 3.55, 6, 'gable', 'v'), P(.7, 1.9, -20.9, 11.4, 3.4, 3.4, 'flat'), P(-37.9, -17.1, -20.9, -2.4, 3.45, 5.7, 'gable', 'u')],
      style: steel(red, '#ecebe3', cream), fit: shell(233.2, [
        gable(-17.2, .8), gable(1.8, 19.6, true), gable(19.9, 37.9, true),
        wallOf(P, 'front', 20.92, -17.2, .8, (g, f) => { leaf(g, f, 6.4, 3.7, 3, cream, dim); way(g, f, 10.4, cream, cream); }),
        wallOf(P, 'left', -17.22, -2.4, 20.9, (g, f, x) => { for (const v of [.6, 9.8, 13.3]) { win(g, f, x(v), 1.6, 1.05, 1.35, white, 'v'); } way(g, f, x(5.7), '#e4e4de', white); win(g, f, x(4.4), .9, 1.05, 1.35); win(g, f, x(7), .9, 1.05, 1.35); way(g, f, x(17.4), cream, cream); for (const u of [.05, f.L - .22]) g.quad(f, u, 0, .16, 3.5, .05, cream); }),
        // The porch: a white gable on posts.
        wallOf(P, 'left', -19.4, 3.8, 7.7, (g, f) => { const m = f.L / 2; for (const u of [.05, f.L - .2]) g.box(f, u, -.2, .15, 2.75, 0, .15, white, 'PLAIN', { back: true, top: false }); g.quad(f, 0, 2.5, f.L, .2, .02, white).face([f.p(-.15, 2.68, .02), f.p(f.L + .15, 2.68, .02), f.p(m, 3.62, .02)], white, 'SIDING', f.n);
          for (const [a, b] of [[-.25, m], [f.L + .25, m]]) g.face([f.p(a, 2.66, .15), f.p(b, 3.7, .15), f.p(b, 3.7, -2.2), f.p(a, 2.66, -2.2)], '#e6e5de', 'METALROOF', [0, 1, 0]); }, both),
        wallOf(P, 'front', -2.38, -37.9, -17.2, (g, f, x) => { for (const [u, w] of [[-36, 2], [-31.9, 1.7], [-22.8, 1.5]]) win(g, f, x(u), w, 1.05, 1.35, white, 'v'); way(g, f, x(-27), '#e4e4de', white); const a = x(-28.4), b = x(-25.6), m = (a + b) / 2; g.face([f.p(a, 2.5, .5), f.p(b, 2.5, .5), f.p(m, 3.3, .5)], white, 'SIDING', f.n); for (const [p, q] of [[a, m], [b, m]]) g.face([f.p(p, 2.48, .55), f.p(q, 3.34, .55), f.p(q, 3.34, 0), f.p(p, 2.48, 0)], '#e6e5de', 'METALROOF', [0, 1, 0]); g.quad(f, .05, 0, .16, 3.4, .05, cream); }),
        wallOf(P, 'left', -37.92, -20.9, -2.4, (g, f, x) => { edged(g, f, 3.45, 5.7, cream, .18); for (const v of [-14, -11.4]) win(g, f, x(v), 2.3, 1, 1.5, white, 'v'); win(g, f, x(-6), 1.6, 1.05, 1.35, white, 'v'); }),
        wallOf(P, 'back', -20.92, 37.9, -37.9, (g, f, x) => { for (const u of [29, 10.7]) leaf(g, f, x(u), 4.9, 3.3, cream, dim); way(g, f, x(-8), cream, cream); for (const u of [-22, -28, -34]) win(g, f, x(u), 1.6, 1.05, 1.35, white, 'v'); }),
        line([flag[0] - .05, flag[1]], [flag[0] + .05, flag[1]], (g, f) => { g.box(f, 0, 0, .1, 7.5, .05, .1, '#c9cccd', 'METAL', { back: true }); for (const [y, c] of [[6.95, '#a43a3a'], [6.6, '#eeeeea'], [6.25, '#a43a3a']]) g.quad(f, .1, y, 1.35, .35, 0, c); g.quad(f, .1, 6.7, .6, .6, .02, '#2f3c66'); }, { at: flag }),
      ]),
      planting: [[.07, 2, 1.3], [.14, 2.6, 1.3], [.27, .9, 2.8], [.8, 3, 2.2]].map(([u, w, h]) => shrub(u, w, h, 'left', '#3f5a30', 1.3)),
    }],
  ]);
}

// ================================================= Sunset Avenue, State Route V in town, Martin Street, the west side

P = lot(-1079.02, 1090.89, -2.1373, 223.55, 223.55, 40);
picture(4763, 'Sunset Avenue', [-1103.01, 1141.4], [], [
  // Dark red lap ranch among the oaks under a broad brown hipped roof, its white basement wall laid bare by the slope.
  [73231990, {
    parts: [P(-8.8, 8.8, -5, 5, 2.85, 5, 'hip', 'u')], style: siding('#8d3b3b', '#6f5b52', '#6b4a42'),
    fit: { ...inside(base(1, '#e6e4dc', 'concrete')), ...shop, floor: 224.1, streetDetails: [
      wallOf(P, 'front', 5.02, -8.8, 8.8, (g, f, x) => { for (const [u, w] of [[-4.6, 1.5], [-.3, 1.5], [6, 1.8]]) win(g, f, x(u), w, .8, 1.2, '#5a3230', 'v'); win(g, f, x(2.6), 1, 1.1, .9, '#5a3230'); for (const u of [-5.2, .6]) g.quad(f, x(u), -.62, .9, .42, .04, '#4b4a47').quad(f, x(u) + .06, -.56, .78, .3, .05, pane(.25), 'GLASS'); }),
      wallOf(P, 'left', -8.82, -5, 5, (g, f, x) => { way(g, f, x(0), '#d9d3c6', '#6b4a42'); win(g, f, x(-2.7), 1.2, .8, 1.2, '#5a3230'); win(g, f, x(2.7), 1.2, .8, 1.2, '#5a3230'); }), wallOf(P, 'right', 8.82, 5, -5, (g, f, x) => { win(g, f, x(2.4), 1.2, .8, 1.2, '#5a3230'); win(g, f, x(-2.4), 1.2, .8, 1.2, '#5a3230'); }),
      wallOf(P, 'back', -5.02, 8.8, -8.8, (g, f, x) => { for (const u of [6, 1.8, -5.5]) win(g, f, x(u), 1.4, .8, 1.2, '#5a3230', 'v'); way(g, f, x(-1.6), '#d9d3c6', '#6b4a42'); }),
    ] },
  }],
]);

P = lot(1703.39, 1368.11, 1.5532, 225.3, 225.3, 40);
picture(5665, 'East Street', [1729.79, 1389.03], [], [
  // Blue-grey steel machine shed: four sliding leaves between dark posts fill the east gable end, a low brown roof. Leaves hide it
  // from East Street (5665); 6471, 75 m off on Route V, shows it.
  [2468228919, {
    kind: 'garage', from: 'house', parts: [P(-5, 5, -7.1, 7.1, 3.35, 4.9, 'gable', 'v')], style: steel('#a3afbb', '#766b63', '#4a525c'),
    fit: shell(225.35, [
      wallOf(P, 'front', 7.12, -5, 5, (g, f) => { g.quad(f, 0, 3.28, f.L, .14, .06, '#39424c'); for (let i = 0; i < 4; i++) g.quad(f, .1 + i * 2.45, 0, 2.45, 3.28, .03, i % 2 ? '#aab6c2' : '#b1bcc7', 'METAL'); for (let i = 0; i < 5; i++) g.quad(f, i * 2.45, 0, .2, 3.28, .05, '#39424c'); }),
      wallOf(P, 'right', 5.02, 7.1, -7.1, (g, f, x) => { win(g, f, x(-.8), .8, 1.1, .95, '#4a525c'); way(g, f, x(-3), '#8f9aa6', '#4a525c'); }),
    ]),
  }, 6471],
]);

P = lot(697.20, 2181.89, 1.5855, 234.4, 234.4, 30);
picture(6508, 'Herriford Street', [715.09, 2177.15], [
  // White lap garage at the end of the drive: black steel roof with black rake boards, a white panelled door in a frame with clipped corners, a barn lamp
  // on each side, a downspout at the left corner, and the tall board fence that runs from it to the house.
  [1006289618, {
    parts: [P(-2.8, 2.8, -3.8, 3.8, 2.5, 3.8, 'gable', 'v')], outline: [[2.8, 3.8], [-2.8, 3.8], [-2.8, -3.8], [2.8, -3.8]].map(p => P.world(...p)), style: steelRoof(siding('#eff0ec', '#484c51', '#26282b')),
    fit: shell(234.5, [
      wallOf(P, 'front', 3.82, -2.8, 2.8, (g, f, x) => {
        g.face([[1.36, 0], [4.24, 0], [4.24, 1.98], [4.02, 2.2], [1.58, 2.2], [1.36, 1.98]].map(([a, b]) => f.p(a, b, .03)), '#dedfda', 'PLAIN', f.n)
          .face([[1.47, 0], [4.13, 0], [4.13, 1.88], [3.93, 2.08], [1.67, 2.08], [1.47, 1.88]].map(([a, b]) => f.p(a, b, .045)), '#f3f3f0', 'PLAIN', f.n);
        for (const y of [.52, 1.04, 1.56]) g.quad(f, 1.47, y, 2.66, .025, .055, '#c6c8c4');
        for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) g.quad(f, 1.57 + i * .66, .1 + k * .52, .54, .3, .05, '#e6e7e3');
        for (const u of [.72, 4.88]) g.box(f, u - .04, 1.98, .08, .12, .16, .16, '#1f2022', 'METAL').box(f, u - .12, 1.84, .24, .14, .26, .24, '#1f2022', 'METAL', { bottom: true });
        for (const u of [0, f.L - .1]) g.quad(f, u, 0, .1, 2.5, .03, '#f4f4f1'); g.box(f, -.1, 0, .08, 2.45, .02, .08, '#f4f4f1', 'METAL');
      }),
      wallOf(P, 'right', 2.82, 3.8, -3.8, (g, f, x) => way(g, f, x(1.2))),
      line(P.world(2.5, 4), P.world(9.1, 4.2), (g, f) => { g.box(f, 0, -.35, f.L, 2.05, 0, .06, '#8b7c6b', 'WOOD', { back: true }); for (let u = .16; u < f.L; u += .32) g.quad(f, u, -.35, .02, 2.05, .01, '#5f5448'); }, both),
    ]),
  }, 4982],
]);

P = lot(1559.93, 1083.3, 1.5549, 225.57, 225.57, 60);
{
  const red = '#7c2b28', dark = '#2a1f1d', pale = '#b9a79f';
  picture(6512, 'East 10th Street', [1577.27, 1128.76], [], [
    // Old red board barn beside the lane, WOOD painted in white across its gable over a broad opening half closed by a pale sheet; patched, rusty steel on the
    // roof and a braced sliding door at the far end of the lane side.
    [2445131618, {
      kind: 'shed', from: 'house', parts: [P(-4.7, 4.7, -3.35, 3.35, 2.55, 3.95, 'gable', 'u')], outline: [[4.7, 3.35], [-4.7, 3.35], [-4.7, -3.35], [4.7, -3.35]].map(p => P.world(...p)),
      style: { ...steelRoof(siding(red, '#b9b4ae', '#5b2422')), wall: 'wood', condition: .5 },
      fit: shell(225.75, [
        wallOf(P, 'left', -4.72, -3.35, 3.35, (g, f) => { g.quad(f, 2.75, .45, 2.5, 1.55, .03, dark).quad(f, 2.75, .45, 1.15, 1.5, .05, '#b8c0bb').label(f, 1.95, 2.35, 2.15, .55, .05, 'WOOD', '#e3dfd8').quad(f, 1.35, -.2, .3, .45, .05, '#d9d6cf'); }),
        wallOf(P, 'front', 3.37, -4.7, 4.7, (g, f) => { g.quad(f, 5.4, 2.3, 3.9, .1, .1, '#4a3b36', 'METAL').quad(f, 5.6, 0, 2.9, 2.3, .06, '#86302c', 'WOOD'); for (const u of [5.6, 8.42]) g.quad(f, u, 0, .08, 2.3, .08, pale);
          for (const y of [0, 1.12, 2.22]) g.quad(f, 5.6, y, 2.9, .08, .08, pale); g.face([f.p(5.62, .06, .08), f.p(5.74, .06, .08), f.p(8.48, 1.15, .08), f.p(8.36, 1.15, .08)], pale, 'WOOD', f.n).face([f.p(8.36, 1.18, .08), f.p(8.48, 1.18, .08), f.p(5.74, 2.24, .08), f.p(5.62, 2.24, .08)], pale, 'WOOD', f.n); }),
      ]),
      planting: [shrub(.62, 2.2, 1.7, 'left', '#3f5a30', 1.2), shrub(.05, 2.4, 2.2, 'left', '#49662f', 1), shrub(.95, 1.8, 1.3, 'left', '#49662f', 1.1)],
    }],
  ]);
}

P = lot(-535.73, 1313.24, 1.792, 232.8, 232.8, 30);
picture(6510, 'Miller Street', [-502.79, 1343.4], [], [
  // Beige ribbed garage seen past the corner of the grey house: its plain gable with grey-white rake boards, a small pale vent in the peak and an air conditioner
  // through the wall, a brown board bin in front; a long light grey shingle roof. The other three sides are hidden.
  [650701268, {
    parts: [P(-3.37, 3.37, -5.25, 5.25, 2.8, 4, 'gable', 'v')], style: { ...siding('#c6bca4', '#a9a69e', '#d9dad4'), wall: 'metal' },
    fit: shell(232.95, [
      wallOf(P, 'front', 5.27, -3.37, 3.37, (g, f) => { edged(g, f, 2.8, 4, '#d9dad4', .12); g.quad(f, 3.1, 2.95, .8, .22, .04, '#d8d3c4').box(f, 5.35, 1.4, .52, .42, .3, .3, '#d5d8d8', 'METAL', { bottom: true }).quad(f, 5.41, 1.46, .4, .3, .31, '#8f9596').box(f, 2.9, -.1, 1.7, 1.2, 1.1, .9, '#8f7256', 'WOOD'); }),
      wallOf(P, 'right', 3.39, 5.25, -5.25, (g, f, x) => { leaf(g, f, x(1.5), 2.75, 2.1, '#e6e5de', '#d9dad4', 'SIDING'); way(g, f, x(-2.4)); }),
    ]),
  }],
]);

// Red roof over the thicket on Litton Road (6513); the walls behind the leaves can't be seen.
light.push([1070174501, { street: 'Litton Road', camera: [1305.4, 230.66], views: [6513], style: { roofColour: '#a4574b' } }]);

P = lot(-884.16, 1430.65, 1.5708, 233.7, 233.7, 60);
picture(5638, 'residential', [-800.88, 1428.5], [], [
  // Two-storey red house behind the white cottage, seen past its porch: dark red lap walls to a low-pitched grey-brown gable, white paired windows.
  [450539264, {
    parts: [P(-8.8, 8.8, -8, 12.2, 5.4, 8.1, 'gable', 'v'), P(-5.6, 8.8, -12.2, -7.9, 2.5, 3.1, 'shed', 'u', { eaves: [2.5, 3.1] })], style: siding('#70323a', '#69625d', '#5b2f2f'),
    fit: shell(233.9, [
      wallOf(P, 'front', 12.22, -8.8, 8.8, (g, f, x) => { for (const u of [-6.2, 0, 6.2]) win(g, f, x(u), 1.8, 3.55, 1.25, white, 'v'); for (const u of [-6.2, 6.2]) win(g, f, x(u), 1.8, .9, 1.25, white, 'v'); way(g, f, x(0), '#e9e8e2', white); }),
      wallOf(P, 'right', 8.82, 12.2, -8, (g, f, x) => { for (const v of [8.5, 2, -4.5]) for (const y of [.9, 3.55]) win(g, f, x(v), 1.2, y, 1.25); }), wallOf(P, 'left', -8.82, -8, 12.2, (g, f, x) => { for (const v of [8.5, 2, -4.5]) for (const y of [.9, 3.55]) win(g, f, x(v), 1.2, y, 1.25); }),
      wallOf(P, 'back', -8.02, 8.8, -8.8, (g, f, x) => { for (const u of [5, 0, -5]) win(g, f, x(u), 1.4, 3.55, 1.25, white, 'v'); }),
    ]),
  }],
]);

export const dec27CPass = photoPass({ name: 'Batch C buildings (round six)', homes, light, gone });
