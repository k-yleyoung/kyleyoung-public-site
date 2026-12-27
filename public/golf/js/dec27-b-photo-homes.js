// Round six, batch B: buildings photographed at capture stops 160 to 399 that no earlier round matched to their pictures, one by one.
import { photoPass, siding, base, sash, door, overhead, vent, bush } from './photo-kit.js';
import { trim, none, plain, pair, glass, shut, inside, shop, steel, lot } from './dec21c-route6-photo-homes.js';
import { group } from './north-washington-fronts.js';
import { pane, line } from './dec21c-route15-photo-homes.js';

const homes = [], light = [], gone = [];
const near = { at: null }, both = { at: null, near: false };
const row = (list, id, street, camera, views, rest) => list.push([id, { street, camera, views, ...rest, style: { ...plain, garage: none, ...rest.style } }]);
const ring = (L, ...points) => points.map(p => L.world(...p));
let P;

// ================================================= Clay Street

// White lap house on the rise above Clay Street (0047, 0048): a gable to the street at the west end with two shuttered windows under a small
// vent, the long low part to the east, and at the back of the west side the garage, its door open to the drive under a white box with two lights.
P = lot(-951.8, 1890.5, 0, 227.83, 227.83, 30);
{
  const E = 12.9, W = 14.6, u = x => (E + x) / (E + W), black = '#24272b';
  row(light, 550121913, 'Clay Street', [-999.73, 1853.85], [47, 48], {
    outline: ring(P, [-12.9, 9], [-12.9, -5.7], [-9.8, -5.7], [-9.8, -9.2], [-3.8, -9.2], [-3.8, -1.8], [6.2, -1.8], [6.2, -6.9], [W, -6.9], [W, 1.5], [12.4, 1.5], [12.4, 9]),
    parts: [P(-12.9, 6.2, -1.8, 8.7, 2.7, 4.8, 'gable', 'u'), P(6.2, 12.4, 1.5, 9, 2.75, 5, 'gable', 'v'), P(6.2, W, -6.9, 1.5, 2.55, 3.6, 'gable', 'u'), P(-9.8, -3.8, -9.2, -1.8, 2.6, 4.1, 'gable', 'v')],
    style: siding('#eceeec', '#8b8a86', trim),
    fit: { ...inside(base(.3, '#dfe0db')), ...shop, streetDetails: [
      // The white box with two lights that stands on the garage roof over the door.
      line(P.world(W - .15, -1.2), P.world(W - .15, -4.4), (g, f) => { g.box(f, 0, 2.6, f.L, 1.9, 0, 2.6, '#f1f2ef', 'SIDING', { back: true }); for (const x of [.55, 1.8]) g.quad(f, x, 3.55, .85, .62, .03, trim).quad(f, x + .07, 3.62, .71, .48, .04, pane(.22), 'GLASS'); }, both),
    ] },
    add: [shut(pair(u(-6), 1.5), black), shut(pair(u(-1.1), 1.5), black), door(u(2.2), '#f0efea', .2), ...[7.6, 10.5].map(x => shut(sash(u(x), .95), black)), vent(u(9.25), 3.75, 'front', .4, .62, black),
      { ...shut(sash((9 - 7.5) / 18.2, .75, null, .95, 1.3, 'right'), black), wallAt: P.world(12.4, 7.5) }, { ...overhead((9 + 3.2) / 18.2, 3.9, 2.15, 'right', '#33302e'), wallAt: P.world(W, -3.2) },
      sash(.37, .95, null, .9, 1.3, 'back'), sash(.53, .95, null, .9, 1.3, 'back'), sash(.72, .95, null, .9, 1.3, 'left')],
    planting: [bush(u(7.4), 2.6, 1.05, '#3f5c30', 1), bush(u(10.4), 2.8, 1, '#3f5c30', 1)],
  });
}

// White lap house behind Clay Street, seen across the yards from the west (0428): one small window in a long plain wall under a brown roof.
P = lot(-1118.2, 1824.7, Math.PI, 221.38, 221.38, 30);
row(light, 1603415499, 'Clay Street', [-1180.26, 1860.07], [428], {
  outline: ring(P, [-5.2, 5.7], [5.2, 5.7], [5.2, -5.7], [-5.2, -5.7]), parts: [P(-5.2, 5.2, -5.7, 5.7, 2.9, 4.7, 'gable', 'v')],
  style: siding('#efeee8', '#746158', trim), fit: { ...base(.2) },
  add: [sash(.24, .9), door(.52, '#eeeeea', .3), sash(.78, .9), sash(.29, .8, null, 1.1, .85, 'left'), sash(.5, .9, null, .95, 1.2, 'right'), sash(.5, .9, null, .95, 1.2, 'back')],
});

// Garage behind the bungalow: pale walls under a brown roof, glimpsed past the tree (5539); the roof is clear in the aerial picture.
row(light, 930346873, 'Clay Street', [-535.27, 1843.31], [5539], { style: siding('#cfcfc2', '#8f7f68', trim) });

// ================================================= Jackson, Polk and Green Streets

// Pale blue-grey house at the head of its drive (5486): white garage door with a row of lights at the west end; a tree hides the rest of the front.
P = lot(-835.28, 1727.4, 3.028, 225.43, 225.43, 28);
row(light, 489772346, 'Jackson Street', [-840.67, 1760.88], [5486], {
  style: siding('#d3dade', '#5f6a6e', trim), fit: { ...base(.15) },
  add: [{ ...overhead(.185, 3.9, 2.1, 'front', '#f0f1ee'), windows: true }, sash(.36, 1), door(.5, '#eeeeea', .1), pair(.62, 1.7), sash(.88, 1), sash(.5, .9, null, .9, 1.2, 'left'), sash(.5, .9, null, .9, 1.2, 'right'), sash(.3, .9, null, .9, 1.2, 'back'), sash(.65, .9, null, .9, 1.2, 'back')],
});

// Garage at the end of the drive off Polk Street (5525): grey shingles, its gable and white door to the south, ribbed steel sheet leaning at the corner.
P = lot(-116.2, 1313.2, 4.7124, 240.51, 240.51, 17);
row(light, 209664110, 'West Polk Street', [-117.89, 1352.27], [5525], {
  kind: 'garage', from: 'house', outline: ring(P, [-4.2, 3.6], [4.2, 3.6], [4.2, -4.1], [-4.2, -4.1]), parts: [P(-4.2, 4.2, -4.1, 3.6, 2.35, 3.7, 'gable', 'u')],
  style: siding('#e9e9e4', '#a5a6a2', trim),
  fit: { ...base(.1), streetDetails: [line(P.world(5.6, -3), P.world(5.6, -5.3), (g, f) => { g.box(f, 0, 1.25, f.L, 1.05, 0, 1.4, '#b9bdbd', 'METAL', { bottom: true }); for (const u of [0, f.L - .1]) g.box(f, u, -.1, .1, 1.35, 0, .1, '#6f6558', 'WOOD'); })] },
  add: [overhead(.42, 2.75, 2.1, 'right', '#f2f2ee'), sash(.5, .75, null, 1.1, .85), sash(.5, .75, null, 1.1, .85, 'left')],
});

// Red steel shed with a white roof, and the lower wing with a porch on posts added to its south end since the aerial picture (1501, 1499, both May 2026).
P = lot(-624.2, 3421.6, 0, 214.21, 214.21, 13);
row(homes, 823001404, 'Green Street', [-590.39, 3403.39], [5536, 1501, 1499], {
  outline: ring(P, [-4, 4], [-4, -4], [-3.3, -4], [-3.3, -15.8], [3.7, -15.8], [3.7, -4], [4, -4], [4, 4]),
  parts: [P(-4, 4, -4, 4, 3, 4.1, 'gable', 'v'), P(-3.3, 3.7, -15.8, -4, 2.85, 3.6, 'gable', 'v')],
  style: steel('#a3262b', '#eef0ef', trim),
  fit: { ...inside(base(.1)), ...shop, streetDetails: [
    line(P.world(-3.32, -15.8), P.world(-3.32, -4), (g, f) => { g.quad(f, 0, 0, f.L, 2.8, .02, '#94826f', 'SIDING').quad(f, 1.3, .05, .95, 2.05, .04, '#6d4f3b', 'DOOR'); for (const u of [4, 7.8]) g.quad(f, u, .95, 1.1, 1.1, .04, trim).quad(f, u + .08, 1.03, .94, .94, .05, pane(.25), 'GLASS'); }),
    line(P.world(-6, -15.8), P.world(-6, -4), (g, f) => { g.face([f.p(0, 2.45, 0), f.p(f.L, 2.45, 0), f.p(f.L, 2.88, -2.7), f.p(0, 2.88, -2.7)], '#eef0ef', 'METALROOF', [0, 1, 0]).face([f.p(0, 2.4, -2.7), f.p(f.L, 2.4, -2.7), f.p(f.L, 2.4, 0), f.p(0, 2.4, 0)], '#c9c4b8', 'PLAIN', [0, -1, 0]).quad(f, 0, 2.3, f.L, .16, .01, trim); }, both),
    line(P.world(-6, -15.8), P.world(-6, -4), (g, f) => { for (const u of [.05, 2.95, 5.85, 8.75, f.L - .2]) g.box(f, u, -.1, .14, 2.42, -.05, .14, '#8d7a63', 'WOOD', { back: true }); }),
    line(P.world(-4.02, -4), P.world(-4.02, 4), (g, f) => g.quad(f, 3.4, 1.35, .95, .95, .02, trim).quad(f, 3.49, 1.44, .77, .77, .03, pane(.25), 'GLASS')),
  ] },
  add: [],
});

// ================================================= Harvester Road

// Grand River Metals: worn white ribbed steel over a dark grey foot, a rusted red roof, and in the end wall toward the road a white overhead door,
// a louvred vent under the peak, two small windows and a big bush (1812, June 2026). The empty steel sign frame and the name board stand at the corner.
P = lot(895.58, 3565.1, Math.PI, 230.95, 230.95, 30);
{
  const R = z => (3571.43 - z) / 12.7, foot = '#4f565b';
  row(homes, 202594097, 'Harvester Road', [929.26, 3552.81], [1812, 5496], {
    kind: 'industrial', extra: { industrialSite: undefined },
    parts: [P(-15.7, 15.7, -6.4, 6.4, 3.34, 5.2, 'gable', 'u')], style: steel('#e6e7e2', '#9c5a4e', '#e4e4de'),
    fit: { ...base(.1), ...shop, noSign: true, streetDetails: [
      line(P.world(16.6, -5.65), P.world(16.6, -6.85), (g, f) => { for (const u of [0, f.L - .1]) g.box(f, u, -.2, .1, 4.4, 0, .1, '#6d4238', 'METAL', { back: true }); for (const y of [2.6, 4.1]) g.box(f, 0, y, f.L, .09, 0, .09, '#6d4238', 'METAL', { back: true }); }, both),
      line(P.world(17, -6.3), P.world(16.6, -7.5), (g, f) => { g.quad(f, 0, .1, f.L, .8, 0, '#3d4c5a').label(f, .1, .54, f.L - .2, .24, .02, 'GRAND RIVER', '#e6e9ea').label(f, .1, .22, f.L - .2, .24, .02, 'METALS INC', '#e6e9ea'); }),
      line(P.world(15.72, 6.4), P.world(15.72, -6.4), (g, f) => { g.quad(f, 5.95, 4.0, 1, .72, .03, '#8d8f8e', 'METAL'); for (let i = 0; i < 5; i++) g.quad(f, 6.02, 4.05 + i * .13, .86, .07, .05, '#7a4a42', 'METAL'); }),
    ] },
    add: [{ kind: 'cladding', face: 'right', u0: 0, u1: R(3562.35), y0: -.08, y1: 1.15, colour: foot, material: 'metal' }, { kind: 'cladding', face: 'right', u0: R(3560.05), u1: 1, y0: -.08, y1: 1.15, colour: foot, material: 'metal' },
      ...['front', 'back', 'left'].map(face => ({ kind: 'cladding', face, u0: 0, u1: 1, y0: -.08, y1: 1.15, colour: foot, material: 'metal' })),
      overhead(R(3561.2), 2.1, 2.55, 'right', '#eceeec'), glass('right', R(3569.4), .8, 1.6, .75, '#eeeeea'), glass('right', R(3566.9), .8, 1.25, 1.05, '#eeeeea')],
    planting: [{ kind: 'shrub', face: 'right', u: R(3564.6), w: 3.4, h: 3.3, out: 1.8, colour: '#4c6a35' }],
  });
}

// ================================================= Seen only over a bank or a thicket: roof colour

// Brown hipped roof just above the highway bank (5520); the aerial picture gives its shape.
P = lot(3466.4, 3796.65, 0, 231.44, 231.44, 30);
row(light, 2483510763, 'Chicago-Kansas City Expressway', [3482.68, 3751.63], [5520], {
  parts: [P(-4.9, 8.4, -4.4, 7.3, 2.7, 4.4, 'hip', 'u'), P(-8.5, -2, -7.7, 1.3, 2.7, 4, 'hip', 'v')], style: siding('#bbbdaf', '#76625b', trim),
});
// Grey roof over the thicket (5526).
row(light, 1036268192, 'Unnamed lane', [-350.55, 3956.32], [5526], { maxDistance: 75, style: siding('#e5dfd1', '#8f979a', trim) });

// ================================================= From the pictures taken for the buildings nobody could see before

// House behind the hedge on East 10th Street (6529, June 2023): over the leaves stand a low hipped roof across the front and, above it, the front gable with
// brown boards, all in grey-tan shingles; a patch of red-brown wall shows through.
P = lot(1409.83, 1101.21, 3.134, 228.09, 228.09, 29);
row(light, 982075563, 'East 10th Street', [1406.29, 1129.83], [6529], {
  parts: [P(-5.7, 2.6, -5.2, 9, 3.7, 5.8, 'gable', 'v'), P(-5.7, 2.6, 8.9, 11.5, 3.45, 4.4, 'shed', 'u', { eaves: [4.4, 3.45] }), P(-2.2, 5.7, -11.55, -5.2, 2.7, 3.8, 'gable', 'v'), P(2.5, 5.7, -5.3, -.2, 2.6, 3.3, 'shed', 'v', { eaves: [3.3, 2.6] })],
  style: siding('#94604a', '#8f877c', '#6e5140'),
});

// The two houses in the trees off Trenton Road, over a board fence (6542, October 2013, the newest picture there is). The southern one: rust-brown shingles,
// its ridge running back from a brown gable to the south.
P = lot(1539.84, 696.91, -3.0963, 235.8, 235.8, 40);
row(light, 2243502304, 'Trenton Road', [1490.72, 720.34], [6542], {
  parts: [P(-4.2, 4.2, -4.55, 4.55, 2.75, 4.67, 'gable', 'v')], style: siding('#75594a', '#955f48', '#5a463b'),
});
// The northern one: a white gable end toward the road with a dark round-topped opening in it.
P = lot(1533.8, 683.6, -1.565, 236.2, 236.2, 40);
row(light, 2400434970, 'Trenton Road', [1490.72, 720.34], [6542], {
  outline: ring(P, [-4.8, 3.65], [4.8, 3.65], [4.8, -3.65], [-4.8, -3.65]), parts: [P(-4.8, 4.8, -3.65, 3.65, 2.5, 3.75, 'gable', 'u')], style: siding('#ecebe5', '#6d5a50', trim),
  fit: { ...base(.2), streetDetails: [line(P.world(4.82, 3.65), P.world(4.82, -3.65), (g, f) => {
    const m = f.L / 2, arc = Array.from({ length: 9 }, (_, i) => [m - .8 * Math.cos(Math.PI * i / 8), 1.75 + .8 * Math.sin(Math.PI * i / 8)]);
    g.face([[m - .8, 1.2], [m + .8, 1.2], ...arc.reverse()].map(([a, y]) => f.p(a, y, .03)), '#2b2a2a', 'PLAIN', f.n);
  }, near)] },
  add: [sash(.25, .9), door(.5, '#eeeeea', .2), sash(.75, .9), sash(.3, .9, null, .9, 1.2, 'back'), sash(.7, .9, null, .9, 1.2, 'back')],
});

// Pale blue-green building behind the green ranch house on East Jackson Street: a strip of wall and dark roof edge beside the garage (6540, 6626, May 2026).
row(light, 2429442502, 'East Jackson Street', [1732.55, 1722.87], [6540, 6626], { style: siding('#bccfcb', '#666c6e', trim) });

// Outbuilding behind the tan corner house on West 3rd Street (6547, May 2026): yellow-tan panels over a dark brown foot, brown corner boards, one window in the
// street end, and a low light steel roof that climbs to the back (the older aerial picture still has the green one).
P = lot(-227.58, 2191.92, 6.304, 229.4, 229.4, 30);
{
  const tan = '#d3bf90', foot = '#65564a';
  row(light, 54381919, 'West 3rd Street', [-195.93, 2160.61], [6547], {
    outline: ring(P, [-3.45, 3.4], [3.45, 3.4], [3.45, -3.4], [-3.45, -3.4]), parts: [P(-3.45, 3.45, -3.4, 3.4, 2.5, 3.2, 'shed', 'u', { eaves: [3.2, 2.5] })],
    style: { ...steel(tan, '#c3c8c9', '#6b5a4c'), wall: 'siding' },
    fit: { ...base(.1), ...shop, streetDetails: [[[-3.45, 3.42], [3.45, 3.42]], [[-3.47, -3.4], [-3.47, 3.4]], [[3.47, 3.4], [3.47, -3.4]], [[3.45, -3.42], [-3.45, -3.42]]].map(([a, b]) => line(P.world(...a), P.world(...b), (g, f) => {
      g.quad(f, 0, -.1, f.L, 1, .02, foot, 'SIDING'); for (const u of [0, f.L - .1]) g.quad(f, u, 0, .1, 2.45, .03, '#5b4a3d');
    }, near)) },
    add: [sash(.2, .75, null, 1.05, 1.15), sash(.76, .75, null, 1.05, 1.15), overhead(.5, 2.75, 2.1, 'back', '#e6e2d6')],
  });
}

// ================================================= No longer there

const empty = (id, views, seen, at) => gone.push([id, { views, seen, at }]);
empty(978311094, [5296, 5458], 'mown lawn and a concrete drive', [978.62, 760.9]);
empty(543978890, [1501, 1499], 'open grass, with the shed and a trailer beyond it in full view', [-580.9, 3423.2]);
empty(40167792, [5526], 'a thicket; bare field in the aerial picture', [-344.6, 4008.3]);
empty(437214384, [5526], 'a thicket; bare field in the aerial picture', [-334, 4007.65]);
empty(37939132, [5534], 'trees and a log pile; no roof in the aerial picture', [612.8, 2293.7]);

// ================================================= The map lacks these

// Four hopper bins on steel legs in a row behind the grey hall on East Ryan Lane (5333, June 2026; the aerial picture for the plan).
const BINS = [1363.75, 1368.3, 1372.85, 1377.4].map(x => [x, 3032.9]);
function hopperBins() {
  const close = group({ near: true }), far = group({ far: true }), r = 2.25, c = [1370.6, 3032.9];
  const at = ([x, z], k, y, n) => (i => [x + k * Math.cos(i), y, z + k * Math.sin(i)]);
  const cone = (g, b, n, r0, y0, r1, y1, colour) => {
    const a = at(b, r0, y0), d = at(b, r1, y1);
    for (let i = 0; i < n; i++) { const p = 2 * Math.PI * i / n, q = 2 * Math.PI * (i + 1) / n, m = (p + q) / 2, up = (r0 - r1) / (y1 - y0 || 1); g.face([a(p), a(q), d(q), d(p)], colour, 'METAL', [Math.cos(m), up, Math.sin(m)]); }
  };
  for (const b of BINS) {
    for (const [g, n] of [[close, 14], [far, 5]]) { cone(g, b, n, r, 2.6, r, 8.65, '#74838f'); cone(g, b, n, r + .06, 8.65, .3, 9.85, '#cdd2d4'); }
    cone(close, b, 14, .3, 1, r, 2.6, '#6d7b86'); close.post(...b, .55, 9.8, 10.15, '#7e8488', 'METAL');
    for (const y of [4.6, 6.6]) cone(close, b, 14, r + .03, y, r + .03, y + .07, '#5f6d79');
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) close.post(b[0] + i * 1.62, b[1] + j * 1.62, .16, -.3, 3.1, '#6a4a3e', 'METAL', false);
  }
  return { industrialSite: { district: 'street-view', model: 'hopper-bins', floorAt: c, step: 0, groups: [close.data(), far.data()] }, poly: [[1361.4, 3030.6], [1379.8, 3030.6], [1379.8, 3035.2], [1361.4, 3035.2]] };
}
const missing = [[238401379, { id: -2127201, kind: 'industrial', name: '', height: 8.65, ridge: 10.15, roof: 'cone', front: Math.PI, style: { source: 'seen', wall: 'metal', roofMaterial: 'metal' },
  fit: { streetReference: { street: 'East Ryan Lane', camera: [1329.05, 2963.05], views: [5333], maxDistance: 85 } }, ...hopperBins() }]];

const pass = photoPass({ name: 'Batch B buildings (round six)', homes, light, gone });
export const dec27BPass = { ...pass,
  finish(course) {
    pass.finish(course);
    const have = new Set((course?.buildings ?? []).map(b => b?.id));
    for (const [beside, building] of missing) if (have.has(beside) && !have.has(building.id)) course.buildings.push(building);
  } };
