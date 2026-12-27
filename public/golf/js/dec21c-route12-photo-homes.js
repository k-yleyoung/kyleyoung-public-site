// Round five: buildings along capture route 12, matched to the 2026 street pictures, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, shrub, wainscot, at, sash, door,
  drain, porch, bush, bed, fence } from './photo-kit.js';
import { lot, cover, cooler, louvre, along, level } from './dec21c-route11-photo-homes.js';
import { white, trim, none, plain, doors, triple, pair, three, glass, shut, framed, on, boards, under, mainPorch, peak, stoop, iron, shop, inside, open, rooms, roofed, steel, front, side, disc, peakFace } from './dec21c-route6-photo-homes.js';

const homes = [], light = [], gone = [];
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row, style: { condition: 'good', garage: none, ...row.style } }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: { ...plain, ...style } }]);
}
// A lot the picture shows empty.
const empty = (id, photo, seen, at) => gone.push([id, { views: [photo], seen, at }]);
let P, Q, S, U;

// ================================================= West Calhoun Street, Park Lane, Liv 228 and Peacher Street

P = lot(-85.47, 1574.28, 6.2276, 236.95, 236.95, 21.5);
picture(5603, 'West Calhoun Street', [-90.05, 1549.33], [
  // White double garage behind a white vinyl fence, its gable end to the street: two white doors, each with a row of arched
  // lights, a small dark lamp on the post between them.
  [119555551, {
    extra: { front: 6.2276 }, from: 'house', kind: 'garage', parts: [P(-3.15, 3.35, -4.8, 4.8, 2.75, 3.4, 'gable', 'v')], style: siding('#e9ebe8', '#8d8f92', trim), driveway: P.drive(.1, 4.8, 6.2), fit: { ...inside(base(.1)), ...shop },
    add: [...[.285, .723].map(u => overhead(u, 2.4, 2.3, 'front', '#f1f1ee', { windows: 4 })), { kind: 'lantern', u: .503, y: 1.75 }, { ...drain(.004) }],
  }],
]);
P = lot(689.0, 163.05, 3.137, 225.84, 225.84, 15.75);
picture(5605, 'Park Lane', [697.32, 180.65], [
  // Dark brown brick duplex, the mirror of its neighbour: two dark doors and two windows in one shallow recess under the
  // tan hip roof, a thin black post in the middle, dark brown eaves and frames.
  [607846328, {
    parts: [P(-7.5, 6.9, -5.3, 5, 2.5, 3.85, 'hip', 'u', roofed), ...rooms(P, 2.5, [-7.5, -3.8, -5.3, 5], [-3.8, 3.2, -5.3, 3.3], [3.2, 6.9, -5.3, 5])], style: brick('#6f594b', '#a39487', '#4a3a31'), entryWalk: P.walk(-.3, 5.2),
    fit: { ...inside(base(.15)), streetDetails: [front(P, -3.8, 3.2, 5, (g, f) => { g.box(f, 0, 0, 7, .15, 0, 1.7, '#bdb6aa', 'CONCRETE'); g.box(f, 3.65, .1, .1, 2.2, -.05, .1, '#2b2b2e', 'PLAIN', { back: true }); }), side(P, 'right', 6.92, -5.3, 5, cooler(5.5, .95, .85, '#5a5d5b'))] },
    add: [...[.125, .875].map(u => framed(sash(u, 1.05, null, 1, 1.05), '#4a3a31')), door(.299, '#3e332e', .5), door(.701, '#3e332e', .5), ...[.42, .58].map(u => framed(pair(u, 1.4, 1.1, .95), '#4a3a31')), framed(sash(.34, 1, null, .95, 1.1, 'right'), '#4a3a31'), { ...drain(.004), colour: '#4a3a31' }],
  }],
]);
P = lot(727.21, -2680.3, 6.268, 246.25, 246.25, 15);
picture(5607, 'Liv 228', [731.17, -2695.6], [
  // Long tan-grey lap mobile home behind a big oak: white skirting, a low white metal roof, tall narrow windows with white
  // shutters.
  [81986400, {
    parts: [P(-12.3, 12.3, -2.4, 2.4, 3.3, 3.75, 'gable', 'u')], style: steelRoof(siding('#9c9180', '#e6e7e8', trim)), fit: inside(P.raise(.8, '#e6e6e1', 'metal')),
    add: [...[.224, .309, .687, .85].map(u => shut(sash(u, .7, null, .65, 1.35), '#eeeeea')), door(.524, white, .4), stoop(.492, .557, 1.2, { railing: true, colour: '#9a8467', deckColour: '#9a8467' })],
  }],
]);
P = lot(-1156.18, 2047.97, -1.297, 217.19, 217.19, 11.5);
picture(5608, 'Peacher Street', [-1173.27, 2037.55], [
  // White lap ranch, grey roof, black shutters: a timber ramp climbs along the front to an iron-railed landing at the white
  // storm door, then a wide triple window and three more. Concrete drive at the left end.
  [1643223029, {
    extra: { front: -1.297, ...P.outline([-8.7, -4.4], [11, -4.4], [11, 4.4], [-8.7, 4.4]) }, parts: [P(-8.7, 11, -4.4, 4.4, 2.85, 4.05, 'gable', 'u')], style: siding('#eceeef', '#7c7f82', trim), driveway: P.drive(-10.6, 0, 3.4, 15.40),
    fit: { ...inside(P.raise(.5, '#b9b6ae', 'block')), streetDetails: [front(P, -5.3, -.6, 4.42, (g, f) => { const up = u => .06 + .46 * u / 4.7, n = [0, 1, 0]; g.face([f.p(0, up(0), 1.45), f.p(4.7, up(4.7), 1.45), f.p(4.7, up(4.7), .2), f.p(0, up(0), .2)], '#a88d6b', 'WOOD', n); g.face([f.p(0, 0, 1.45), f.p(4.7, 0, 1.45), f.p(4.7, up(4.7), 1.45), f.p(0, up(0), 1.45)], '#8d7559', 'WOOD', f.n); for (const d of [.28, 1.45]) { for (const u of [0, 1.17, 2.34, 3.5, 4.6]) g.box(f, u, up(u), .09, .95, d, .09, '#a88d6b', 'WOOD', { back: true }); for (const y of [.45, .85]) g.face([f.p(0, up(0) + y, d), f.p(4.7, up(4.7) + y, d), f.p(4.7, up(4.7) + y + .1, d), f.p(0, up(0) + y + .1, d)], '#b0956f', 'WOOD', f.n); } })] },
    add: [shut(sash(.065, .85, null, .8, 1.15), '#26262a'), shut(sash(.264, .9, null, 1.05, .95), '#26262a'), door(.456, white, .8), { kind: 'lantern', u: .419, y: 1.7 }, shut(triple(.602, 3.3, .7, 1.35), '#26262a'), shut(sash(.766, 1, null, .95, 1.1), '#26262a'), shut(sash(.929, .95, null, .75, 1.3), '#26262a'), stoop(.411, .523, 1.45, { railing: true, stepRailColour: '#2b2b2e', colour: '#2b2b2e', concreteColour: '#b9b4a8' }), drain(.997)],
  }],
]);

// ================================================= Garr Field Avenue, Grandview Street and West Third Street

P = lot(-1002.21, 2406.93, 1.557, 222.77, 222.77, 23.5);
picture(5609, 'Garr Field Avenue', [-975.4, 2417.76], [
  // Tan lap ranch with a front-gabled double garage at the right, a lamp each side of its white door: the rest stands back
  // under the roof behind a white-railed porch with white posts and a red-brown brick wall.
  [1609178628, {
    parts: [P(-9.5, 8.9, -8.6, 4.5, 2.85, 4.7, 'gable', 'u', roofed), P(.1, 8.9, -1, 8.6, 2.85, 4.75, 'gable', 'v'), ...rooms(P, 2.85, [-9.5, .15, -8.6, 2.6], [0, 8.9, -8.6, 4.4])], style: siding('#b5a896', '#a9a8a2', trim), driveway: P.drive(4.5, 8.6, 5.6), entryWalk: P.walk(-2, 4.7, 1.1, 8.5),
    fit: { ...inside(base(.2)), blankFaces: ['left', 'right'], streetDetails: [front(P, -9.5, .1, 4.45, (g, f) => { g.box(f, 0, 0, 9.6, .2, .05, 1.9, '#bdb6aa', 'CONCRETE'); for (const u of [.75, 5, 6.45, 8.45, 9.45]) g.box(f, u, .2, .14, 2.42, 0, .14, trim, 'PLAIN', { back: true }); for (const [a, b] of [[.85, 5], [5.1, 6.45], [8.55, 9.5]]) { g.box(f, a, 1.12, b - a, .07, 0, .07, trim, 'PLAIN', { back: true }); g.box(f, a, .42, b - a, .06, 0, .05, trim, 'PLAIN', { back: true }); for (let u = a + .12; u < b; u += .22) g.quad(f, u, .45, .04, .7, -.02, trim); } })] },
    add: [{ ...overhead(.761, 4.7, 2.05), wallAt: P.world(4.5, 8.6) }, { kind: 'lantern', u: .592, y: 1.75 }, { kind: 'lantern', u: .94, y: 1.75 }, { ...boards('front', 0, .516, -.1, 2.55, '#a5674a', 'brick', { projection: .03 }), wallAt: P.world(-5, 2.6) }, { ...door(.413, white, .6), wallAt: P.world(-1.9, 2.6) }, { ...shut(pair(.266, 1.7, .75, 1.3), '#4b423d'), wallAt: P.world(-4.6, 2.6) }, { ...shut(pair(.103, 1.5, .75, 1.3), '#4b423d'), wallAt: P.world(-7.6, 2.6) }],
    planting: [bush(.092, 1.3, .8, '#5b7a3c', 2.7), bush(.19, 1.2, .8, '#5b7a3c', 2.7), bush(.304, 1, .6, '#6f8c47', 2.7)],
  }],
]);
P = lot(-1313.23, 1249.99, 1.6039, 221.07, 221.07, 17.25);
picture(5610, 'Grandview Street', [-1292.61, 1253.81], [
  // Cream lap ranch under a rose-brown roof, hipped over the two cream garage doors at the left: brown trim and shutters, a
  // tan brick apron under the windows, a white door on a railed concrete step.
  [73927221, {
    extra: { front: 1.6039 }, parts: [P(-12.3, 9, -4.2, 4.15, 2.5, 3.95, 'hip', 'u'), P(-6, 12.4, -4.2, 4.15, 2.5, 3.95, 'gable', 'u')], style: siding('#ddd0a5', '#8e786a', '#8a5a41'), driveway: P.drive(-9.2, 4.15, 5.8),
    fit: inside(P.raise(.15, '#a39c90', 'block')),
    add: [...[[.069, 2.5], [.182, 2.55]].map(([u, w]) => overhead(u, w, 2.1, 'front', '#e3d8b4', { windows: 4 })), door(.263, '#e3d8b4', .1), boards('front', .296, .701, -.1, .72, '#b88b64', 'brick', { projection: .03 }), shut(pair(.42, 1.64, .8, 1.25), '#6d4636'), shut(sash(.525, .74, null, .8, 1.25), '#6d4636'), shut(three(.63, 2.5, .8, 1.25), '#6d4636'), door(.727, white, .6), stoop(.701, .758, 1.2, { deckHeight: .3, railing: true, stepRailColour: '#2b2b2e', colour: '#2b2b2e', concreteColour: '#b9b4a8' }), shut(pair(.869, 1.6, .8, 1.25), '#6d4636'), { ...drain(.998), colour: '#8a5a41' }],
  }],
]);
P = lot(-330.59, 2139.97, 3.189, 231.87, 231.87, 19.5);
picture(5611, 'West 3rd Street', [-317.82, 2162.57], [
  // White wide-lap house under a red-brown metal roof on a tall concrete footing: a railed brown deck with lattice under it
  // along the front, a gabled side porch on white posts, a small attic window above it, a dish at the corner.
  [116021706, {
    extra: { front: 3.189, ...P.outline([-5.3, -4.9], [5.3, -4.9], [5.3, -1.5], [7.3, -1.5], [7.3, 1.7], [5.3, 1.7], [5.3, 5.2], [-5.3, 5.2]) }, parts: [P(-5.3, 5.3, -4.9, 4.2, 3.3, 6, 'gable', 'u'), P(-5.3, .5, 3.1, 5.2, 2.95, 3.75, 'shed', 'u', { eaves: [3.75, 2.95] }), P(5.25, 7.3, -1.5, 1.7, 2.9, 3.85, 'gable', 'u', open(trim, 0))], style: steelRoof(siding('#e9ebec', '#9c5f63', trim)), 
    fit: { ...inside(P.raise(.75, '#b3afa6', 'concrete')), streetDetails: [front(P, -5.3, 2.1, 6.68, (g, f) => { g.box(f, 5.8, .55, 1.6, .15, 0, 2.48, '#7d5b45', 'WOOD'); for (const [u, d] of [[5.8, 0], [7.32, 0], [7.32, -1.2], [7.32, -2.4]]) g.box(f, u, .7, .08, .95, d, .08, '#7d5b45', 'WOOD', { back: true }); for (const y of [1, 1.55]) { g.box(f, 5.8, y, 1.6, .08, 0, .06, '#7d5b45', 'WOOD', { back: true }); g.box(f, 7.34, y, .06, .08, 0, 2.48, '#7d5b45', 'WOOD', { back: true }); } for (const [a, b] of [[0, .9], [2.9, 7.4]]) { g.quad(f, a, -.1, b - a, .7, -.05, '#5e4435'); for (let u = a + .1; u < b; u += .3) g.quad(f, u, -.1, .07, .7, -.04, '#8c6a52'); } }), side(P, 'right', 7.3, -1.5, 1.7, (g, f) => { g.box(f, 0, .55, 3.2, .2, 0, 2, '#7d5b45', 'WOOD'); for (const u of [.02, 1.1, 2.1, 3.1]) g.box(f, u, .75, .08, .9, 0, .08, '#7d5b45', 'WOOD', { back: true }); for (const y of [1.05, 1.55]) g.box(f, 0, y, 3.2, .08, 0, .06, '#7d5b45', 'WOOD', { back: true }); for (let i = 0; i < 6; i++) g.quad(f, .1 + i * .52, 0, .4, .55, -.03, '#8c6a52'); }), front(P, 4.55, 5.05, 4.24, (g, f) => { g.box(f, .22, 2.95, .05, .5, .3, .3, '#55585c'); disc(g, f, .25, 3.45, .3, .34, '#8f9398'); })] },
    add: [porch(0, .547, 1.5, 'none', 0, { railing: true, colour: '#7d5b45', deckColour: '#7d5b45', deckHeight: .7, stepAt: .3 }), sash(.585, .75, null, .95, 1.35), sash(.91, .56, null, 1.25, 1), { ...pair(.274, 1.5, .75, 1.2) }, door(.465, white, .5, 'right'), sash(.624, .7, null, .85, 1.3, 'right'), gableLight(.475, .55, 3.7, .65, 'right'), drain(.98, 'right')],
  }],
]);

// ================================================= Lakeview Drive, Fairlane Drive and Grandview Street

P = lot(918.27, 179.77, 1.557, 231.46, 231.46, 22.5);
picture(5612, 'Lakeview Drive', [946.24, 172.43], [
  // Two-storey cream lap house over brown-red brick: a big front-gabled garage at the right with brick up to its slope and a
  // half-round louvre, a black-shuttered dormer gable, and a white-railed porch under a shed roof.
  [465693626, {
    extra: { front: 1.557, driveways: [{ material: 'concrete', path: [[941.3, 178.65], [935.4, 178], [929, 177.3], [922.4, 176.8]], widths: [7.6, 6.3, 5.5, 5.7] }], ...P.outline([-8.2, -6.5], [8.2, -6.5], [8.2, 7.4], [1.1, 7.4], [1.1, 5.3], [-8.2, 5.3]) }, storeys: 2, parts: [P(-8.2, -1.5, -6.5, 3.8, 6.2, 8.4, 'gable', 'u'), P(-1.5, 7.2, -6.5, 3.8, 6.2, 8.4, 'gable', 'u'), P(1.1, 8.2, 0, 7.4, 3.75, 6.6, 'gable', 'v'), P(-2.3, 1.4, 1, 4.2, 6.7, 8.1, 'gable', 'v'), P(-8.2, 1.1, 1.9, 5.3, 3.6, 4.6, 'gable', 'u', roofed), ...rooms(P, 3.4, [-8.2, -4.9, 3.6, 4.95])], style: siding('#d9d2c2', '#8f7f73', trim), driveway: P.drive(4.65, 7.4, 5.4),
    fit: { ...inside(P.raise(1.5, '#bf7050', 'brick')), streetDetails: [front(P, -4.9, 1.1, 5.25, (g, f) => { g.box(f, 0, -.2, 6, .45, 0, 1.4, '#bdb6aa', 'CONCRETE'); for (const u of [.02, 2.05, 3.7, 5.85]) g.box(f, u, .1, .13, 2.2, 0, .13, trim, 'PLAIN', { back: true }); for (const [a, b] of [[.1, 2.05], [3.8, 5.85]]) { g.box(f, a, .95, b - a, .07, 0, .07, trim, 'PLAIN', { back: true }); g.box(f, a, .28, b - a, .06, 0, .05, trim, 'PLAIN', { back: true }); for (let u = a + .12; u < b; u += .22) g.quad(f, u, .3, .04, .68, -.02, trim); } }), front(P, 1.1, 8.2, 7.42, (g, f) => { disc(g, f, 3.55, 3.55, .5, .06, trim, 0, Math.PI); for (const y of [.08, .2, .32]) g.quad(f, 3.55 - Math.sqrt(.18 - y * y * .9), 3.55 + y, 2 * Math.sqrt(.18 - y * y * .9), .05, .075, '#b9b4a6'); })] },
    add: [overhead(.784, 4.93, 2.1, 'front', '#e4dccb'), boards('front', .568, .632, -.1, 2.3, '#bf7050', 'brick', { projection: .04 }), boards('front', .935, .999, -.1, 2.3, '#bf7050', 'brick', { projection: .04 }), { kind: 'lantern', u: .601, y: 1.75 }, { kind: 'lantern', u: .966, y: 1.75 }, { ...shut(sash(.47, .8, null, 3.55, 1.3), '#2b2b2e'), wallAt: P.world(-.49, 4.2) }, { ...shut(sash(.159, .85, null, 3.4, 1.2), '#2b2b2e'), wallAt: P.world(-5.6, 3.8) },
      { ...boards('front', 0, .201, -.1, 2.2, '#bf7050', 'brick', { projection: .03 }), wallAt: P.world(-6.5, 4.95) }, { ...pair(.116, 1.5, .75, 1.3), wallAt: P.world(-6.3, 4.95) }, { ...boards('front', .201, .567, -.1, 2.2, '#bf7050', 'brick', { projection: .03 }), wallAt: P.world(-2, 3.8) }, { ...door(.305, '#4a3a34', .3), wallAt: P.world(-3.2, 3.8) }, { ...framed(grid(glass('front', .455, 1.42, .55, 1.4, '#3a3230'), [4, 4]), '#3a3230'), wallAt: P.world(-.73, 3.8) }],
    planting: [bush(.11, 1.6, .7, '#5b7a3c', .8), bush(.439, 1.4, .7, '#5b7a3c', 2.2)],
  }],
]);
P = lot(-2288.68, 1724.45, -1.5221, 222.55, 222.55, 23.75);
picture(5613, 'Fairlane Drive', [-2318.05, 1741.99], [
  // Long red-brown brick ranch, tan-brown hip roof with white gutters: two paired windows, a recess with a glazed cream
  // door, a lamp and a five-light bow window, an oval plaque, and a cream double garage door at the right.
  [2034839982, {
    extra: { front: -1.5221 }, parts: [P(-11.7, 11.9, -3.9, 8, 2.8, 5.1, 'hip', 'u', roofed), P(-2, 4.5, -8.4, -3.8, 2.7, 4.6, 'hip', 'v'), ...rooms(P, 2.8, [-11.7, -4.1, -3.9, 8], [-4.2, 3, -3.9, 6.3], [2.9, 11.9, -3.9, 8])], style: brick('#b8684b', '#a3928a', trim), driveway: P.drive(6.9, 8, 6.2), entryWalk: P.walk(-3.4, 8.1),
    fit: { ...inside(base(.2)), streetDetails: [front(P, 3.1, 3.7, 8.02, (g, f) => { disc(g, f, .3, 1.95, .19, .03, '#d8cdb4'); disc(g, f, .3, 2.13, .19, .03, '#d8cdb4'); })] },
    add: [...[.122, .265].map(u => pair(u, 1.5, 1.1, 1.2)), { ...door(.346, '#e0d6bc', .8), wallAt: P.world(-3.54, 6.3) }, { ...{ kind: 'lantern', u: .386, y: 1.7 }, wallAt: P.world(-2.6, 6.3) }, { ...grid(glass('front', .491, 2.67, .7, 1.6, trim), [5, 2]), wallAt: P.world(-.11, 6.3) }, overhead(.786, 5.7, 2.2, 'front', '#e3dac4'), sash(.273, .95, null, .95, 1.25, 'right'), sash(.578, .95, null, .95, 1.25, 'right'), drain(.004), drain(.997), drain(.316)],
    planting: [bush(.123, 1.7, .6, '#5b7a3c', .8), bush(.258, 1.5, .6, '#5b7a3c', .8)],
  }],
]);
P = lot(-1262.5, 1684.16, -1.547, 228.78, 228.78, 23.25);
picture(5614, 'Grandview Street', [-1291.57, 1665.37], [
  // Pale grey-white lap house on the corner, grey hip roof: a gabled white-posted portico over a blue door, a bow window and
  // smaller windows with diamond panes, and two white basement garage doors under a small roof on the downhill end.
  [1589603049, {
    extra: { front: -1.547, ...P.outline([-8.6, -5], [8.6, -5], [8.6, 5], [3.82, 5], [3.82, 6.4], [.63, 6.4], [.63, 5], [-8.6, 5]) }, parts: [P(-8.6, 8.6, -5, 5, 3.5, 4.85, 'hip', 'u'), P(.63, 3.82, 4.9, 6.4, 3, 3.65, 'gable', 'v', open(trim, 0))], style: siding('#dfe0dc', '#9a9ca6', trim), driveway: { path: [P.world(-12.2, 23.6), P.world(-12.2, 14), P.world(-12.1, 5), P.world(-11.7, -.5)], widths: [5.8, 5.4, 5.9, 5.8], material: 'concrete' }, entryWalk: P.walk(2.2, 7.4),
    fit: { ...inside(P.raise(.3, '#dcdcd6', 'block')), streetDetails: [side(P, 'left', -8.64, -4.8, 5, level(1.57, (g, f) => { for (const [u, w] of [[2.35, 2.6], [6.95, 2.5]]) { g.box(f, u - .1, -1.55, w + .2, 2.2, .03, .04, '#c9cac6'); g.box(f, u, -1.55, w, 2.15, .06, .04, '#f1f1ee', 'PLAIN'); for (const y of [-1.02, -.48, .06]) g.quad(f, u, y, w, .03, .07, '#b9bab6'); } g.box(f, 5.45, -1.55, .9, 2.05, .06, .04, '#f1f1ee'); g.box(f, 1.6, .92, 8.2, .12, .75, .75, '#9a9ca6'); })), front(P, .63, 3.82, 6.4, (g, f) => { g.box(f, 0, 0, 3.2, .28, 0, 1.5, '#b9b6ae', 'CONCRETE'); g.box(f, .5, 0, 2.2, .14, .35, .35, '#b9b6ae', 'CONCRETE'); })] },
    add: [grid(sash(.224, .6, null, 1.9, 1), [3, 4]), grid(sash(.445, .85, null, 1.9, 1), [4, 4]), door(.574, '#5673a0', .4), grid(glass('front', .818, 2.45, 1.15, 1.8, trim), [10, 7]), sash(.24, .8, null, 1.1, 1.2, 'left'), sash(.76, .8, null, 1.1, 1.2, 'left'), { ...drain(.004) }],
    planting: [bush(.39, 1.3, 1.9, '#3d5a33', 1), bush(.884, 1.2, .8, '#5b7a3c', .9), bush(.762, 1, .7, '#5b7a3c', .9)],
  }],
]);

// ================================================= Cooper Street, Lambert Drive and Red Bud Lane

P = lot(-104.11, 1476.78, 6.2002, 238.26, 238.26, 13.5);
picture(5618, 'Cooper Street', [-95.02, 1463.29], [
  // Dark grey lap foursquare with deep cream eaves: a wide low dormer with two small windows, tall cream-framed windows with
  // plum shutters, and a full front porch whose shingled gable stands on tapered cream posts over red-brown brick piers.
  [709207266, {
    extra: { front: 6.2002, ...P.outline([-3, -6], [6.6, -6], [6.6, 6.9], [-3, 6.9]) }, storeys: 2, parts: [P(-3, 6.6, -3.9, 4.5, 6.35, 8.8, 'hip', 'u'), P(-2, 5.6, -6, -3.8, 3.2, 4, 'shed', 'u', { eaves: [3.2, 4] }), P(-2.9, 6.5, 4.4, 6.9, 3.15, 4.6, 'gable', 'v', roofed), P(.6, 3, .5, 3.1, 7.95, 8.1, 'hip', 'u')], style: siding('#5a5760', '#8d8580', '#e3dcc6'), entryWalk: P.walk(-1.2, 7.2, 1.1),
    fit: { ...inside(P.raise(.85, '#77757a', 'block')), streetDetails: [front(P, .6, 3, 3.14, (g, f) => { for (const u of [.4, 1.35]) { g.box(f, u, 7.2, .7, .68, .03, .03, '#e3dcc6'); g.quad(f, u + .1, 7.28, .5, .52, .04, '#3a4048', 'GLASS'); } }),
      front(P, -2.9, 6.5, 6.88, (g, f) => { peakFace(3.12, 4.5, '#8f8468', 'SHINGLE')(g, f); g.box(f, 0, 2.95, 9.4, .22, .03, .2, '#e3dcc6'); g.box(f, 3.2, -.2, 6.2, 1, 0, 2.4, '#a5583f', 'BRICK'); g.box(f, 0, .55, 9.4, .25, -.02, 2.4, '#b9b4a8', 'CONCRETE'); for (const u of [0, 3, 5.9, 8.7]) { g.box(f, u, -.2, .7, 1.95, .02, .7, '#a5583f', 'BRICK', { back: true }); g.box(f, u - .05, 1.75, .8, .1, .07, .8, '#cfc8ba', 'CONCRETE', { back: true }); if (u !== 3) g.box(f, u + .14, 1.85, .42, 1.1, -.12, .42, '#e3dcc6', 'PLAIN', { back: true }); } for (const [a, b] of [[3.7, 5.9], [6.6, 8.7]]) { g.box(f, a, 1.6, b - a, .05, -.3, .05, '#26262a', 'PLAIN', { back: true }); for (let u = a + .15; u < b; u += .3) g.quad(f, u, .8, .03, .8, -.3, '#26262a'); } for (const i of [0, 1, 2]) g.box(f, .85, -.2, 2, .75 - .22 * i, .3 * i + .3, .3, '#c2bcb0', 'CONCRETE'); }), front(P, -.75, -.15, 4.5, (g, f) => g.box(f, 0, 4.45, .6, .42, .35, .35, '#d9d8d1')), side(P, 'left', -3, -2.45, -1.8, (g, f) => g.box(f, 0, 4.4, .6, .42, .35, .35, '#d9d8d1'))] },
    add: [...[.267, .65].map(u => shut(sash(u, 1, null, 3.55, 1.65), '#4c3a45')), door(.199, white, .5), sash(.659, 1.2, null, .6, 1.45), sash(.368, .85, null, 3.5, 1.55, 'left'), sash(.564, .8, null, 2.05, 1.5, 'left'), sash(.314, .8, null, 1.15, 1.1, 'left'), { ...drain(.981, 'left'), colour: '#e3dcc6' }],
  }],
]);
P = lot(-262.3, 212.8, 0, 232.32, 232.32, 21.25);
picture(5621, 'Lambert Drive', [-287.11, 189.67], [
  // Long cream-tan lap fourplex, tan-grey hip roofs, seen from its corner: a white garage door with arched lights in the end
  // wall, a dark-screened porch on cream posts half way along the side, a broad low brick chimney on the ridge.
  [384, {
    parts: [P(-5.4, 3.7, -11.1, 11.1, 3.05, 4.98, 'hip', 'v'), P(-7.7, 3.64, 2.2, 11.04, 2.99, 4.7, 'hip', 'u'), P(1.2, 7.7, -1, 4.3, 3.1, 4.06, 'hip', 'u', roofed)], style: siding('#dccdb8', '#9e948a', trim), driveway: P.drive(-3.8, 11.1, 3.4),
    fit: { ...inside(P.raise(.4, '#b3aca0', 'block')), streetDetails: [side(P, 'right', 7.68, -1, 4.3, (g, f) => { g.box(f, 0, 0, 5.3, .98, 0, .08, '#8b7b6b', 'WOOD', { back: true }); g.quad(f, 0, .98, 5.3, 1.9, -.08, '#3b3f40'); for (const u of [0, 1.2, 2.45, 3.7, 5.18]) g.box(f, u, .1, .12, 2.85, .03, .12, '#e6dac6', 'PLAIN', { back: true }); g.box(f, 0, 1, 5.3, .1, .03, .1, '#e6dac6', 'PLAIN', { back: true }); }), front(P, 3.72, 7.7, 4.28, (g, f) => { g.box(f, 0, 0, 1.3, .98, 0, .08, '#8b7b6b', 'WOOD', { back: true }); g.box(f, 2.3, 0, 1.7, .98, 0, .08, '#8b7b6b', 'WOOD', { back: true }); g.quad(f, 0, .98, 4, 1.9, -.08, '#3b3f40'); g.quad(f, 1.3, .3, 1, 2.2, -.03, '#4b4f50'); for (const u of [0, 1.24, 2.24, 3.86]) g.box(f, u, .1, .12, 2.85, .03, .12, '#e6dac6', 'PLAIN', { back: true }); g.box(f, 1.36, 2.3, .9, .12, .02, .06, '#e6dac6'); g.box(f, 1.3, 0, 1, .3, .5, .5, '#b3aca0', 'CONCRETE'); })] },
    add: [overhead(.342, 2.43, 2.05, 'front', '#f1f1ee', { windows: 4 }), sash(.811, .86, null, 1.25, 1), ...[.124, .233, .271, .68, .901].map(v => sash(v, .75, null, 1.2, 1.05, 'right')), { kind: 'service-meter', face: 'right', u: .036 }, { ...P.chimney(-.85, 1.5, 5.75, '#7d5f4d', 1.3, .7) }, drain(.007, 'right')],
  }],
]);
P = lot(456.75, -133.25, 3.179, 230.17, 230.17, 20);
picture(5622, 'Red Bud Lane', [428.86, -114.95], [
  // No house here: an open weathered pole shelter under the trees, stacked with odds and ends, a smaller one beside it, a pale
  // blue tarpaulin and a wooden table in front.
  [304, {
    from: 'house', kind: 'garage', parts: [P(-6.4, 1.4, -3.6, 3.6, 2.9, 3.2, 'gable', 'u', roofed), P(1.5, 4.4, -1.6, 1.8, 2.7, 2.95, 'gable', 'u', roofed), ...rooms(P, 2.85, [-6.4, 1.4, -3.6, -2.7])], style: { ...steelRoof(siding('#6f6253', '#7d766c', '#6f6253')) },
    fit: { ...inside(base(.02)), ...shop, streetDetails: [front(P, -6.4, 4.4, 3.6, (g, f) => { for (const u of [.02, 2.5, 5, 7.65]) for (const d of [0, -3.5]) g.box(f, u, -.2, .14, 2.75, d, .14, '#6f6253', 'WOOD', { back: true }); g.box(f, 0, 2.55, 7.8, .16, .02, .06, '#6f6253', 'WOOD', { back: true }); g.box(f, 0, 1.2, 2.5, .12, .02, .06, '#6f6253', 'WOOD', { back: true }); for (const [u, d] of [[8, -1.85], [10.6, -1.85], [8, -5], [10.6, -5]]) g.box(f, u, -.2, .12, 2.55, d, .12, '#6f6253', 'WOOD', { back: true }); }), front(P, -6, 4.2, 1, (g, f) => { g.box(f, .6, 0, 1.6, 1, 0, 1.4, '#7a5b42', 'WOOD', { back: true }); g.box(f, 2.7, 0, 1.2, 1.4, -.6, .9, '#59605c', 'PLAIN', { back: true }); g.box(f, 4.4, 0, 1.9, .8, .5, 1, '#8f8778', 'WOOD', { back: true }); g.box(f, 8, 0, 1.4, .9, -.3, .8, '#6a5444', 'WOOD', { back: true }); }), front(P, -5.2, -1, 5.4, (g, f) => { g.box(f, 0, 0, 2.2, .5, 0, 1.5, '#a9c3d6', 'PLAIN', { back: true }); g.box(f, 2.9, .68, 1.5, .06, 0, .8, '#9a8467', 'WOOD', { back: true }); for (const u of [2.95, 4.28]) g.box(f, u, 0, .08, .68, -.05, .7, '#9a8467', 'WOOD', { back: true }); })] },
  }],
]);


// ================================================= Oaklawn Drive, Trenton Street, Vine Street and North Elm Street

P = lot(-605.7, -125.85, 1.65, 222.32, 222.32, 24.75);
picture(5624, 'Oaklawn Drive', [-580.09, -106.02], [
  // White lap story-and-a-half with navy shutters and steep grey roofs: a big front gable over a pent strip with an arched
  // window and three below it, a second arched gable behind, and a gabled porch on tapered posts over dark brick.
  [306, {
    extra: { ...P.outline([-11.1, -8.5], [2.3, -8.5], [2.3, -6.1], [11.3, -6.1], [11.3, .9], [7.1, .9], [7.1, 4.9], [4.1, 4.9], [4.1, 6.5], [-.8, 6.5], [-.8, 4.9], [-4.6, 4.9], [-4.6, 8.3], [-11.1, 8.3]) }, parts: [P(-11, 7.1, -6, 4.9, 3, 8.4, 'hip', 'u'), P(-11.15, -4.6, -1, 8.2, 2.95, 6.5, 'gable', 'v'), P(-11, 2.3, -8.5, -5.9, 2.65, 3.05, 'shed', 'u', { eaves: [2.65, 3.05] }), P(6.9, 11.3, -6.1, .8, 2.95, 6.3, 'hip', 'v'), P(-5.1, -.8, 0, 4.5, 5.4, 7.7, 'gable', 'v'), P(-.7, 4, 4.8, 6.4, 3.05, 5.4, 'gable', 'v', roofed)], style: siding('#eef0ef', '#8f9096', trim), entryWalk: P.walk(1.1, 6.6), driveway: { path: [P.world(-21, 6.4), P.world(-16, 6.2), P.world(-11.2, 6.2)], widths: [5.6, 5.6, 5.6], material: 'concrete' },
    fit: { ...inside(P.raise(.4, '#6e5a55', 'brick')), streetDetails: [front(P, -11.4, -4.3, 8.22, (g, f) => { g.face([f.p(0, 2.95, .55), f.p(7.1, 2.95, .55), f.p(7.1, 3.4, .02), f.p(0, 3.4, .02)], '#8f9096', 'SHINGLE', f.n); g.box(f, 0, 2.82, 7.1, .13, .55, .06, trim); }), front(P, -.7, 4, 6.4, (g, f) => { g.box(f, 0, .1, 4.7, .28, 0, 1.6, '#bdb6aa', 'CONCRETE'); for (const u of [.05, 3.05, 3.75]) { if (u > 3.5) continue; g.box(f, u, .1, .9, 1.2, .05, .9, '#7d5f55', 'BRICK', { back: true }); g.box(f, u - .04, 1.3, .98, .08, .09, .98, '#c9c4ba', 'CONCRETE', { back: true }); g.box(f, u + .2, 1.38, .5, 1.5, -.15, .5, trim, 'PLAIN', { back: true }); } g.box(f, 0, 2.85, 4.7, .22, .02, .2, trim); })] },
    add: [...[.045, .138, .23].map(u => shut(sash(u, .72, null, .65, 1.5), '#2f3546')), { ...shut({ ...sash(.143, .8, null, 3.2, 1.45), style: 'arched' }, '#2f3546'), gable: true }, { ...{ ...sash(.364, 1.2, null, 4.95, .7), style: 'arched' }, wallAt: P.world(-2.95, 4.5), gable: true }, door(.487, '#2f3546', .2), sash(.585, .9, null, .65, 1.5), shut(sash(.732, 1, null, .55, 1.65), '#2f3546'), { ...shut(sash(.906, .9, null, .55, 1.5), '#2f3546'), wallAt: P.world(9.2, .8) },
      ...[.913, .749].map(v => ({ ...overhead(v, 2.2, 2.1, 'left', '#f1f1ee', { windows: 4, straps: true }) })), { kind: 'lantern', face: 'left', u: .832, y: 2.05 }],
    planting: [bush(.094, 1.2, .7, '#5b7a3c', .8), bush(.183, 1.2, .7, '#5b7a3c', .8), bush(.732, 1.4, .7, '#5b7a3c', .8)],
  }],
]);
P = lot(471.75, 681.4, 4.725, 239.91, 239.91, 21.25);
picture(5628, 'Vine Street', [446.93, 705.04], [
  // Red-brown brick ranch on the corner, rose-brown hip roof: a white-framed double window by the front corner, three narrow
  // ones along the end wall, a white downspout, and a capped brick pier with a sloping rail by the side steps.
  [642, {
    parts: [P(-13.7, 8.9, -5.8, 5.8, 2.7, 5.1, 'hip', 'u'), P(6, 13.7, -5.8, 4.7, 2.64, 4.9, 'hip', 'u')], style: brick('#b56b4c', '#a88074', trim),
    fit: { ...inside(base(.45, '#a35f45', 'brick')), streetDetails: [side(P, 'right', 13.72, 1, 3.9, (g, f) => { g.box(f, 1.55, -.2, .5, 1.35, 1.5, .5, '#b56b4c', 'BRICK', { back: true }); g.box(f, 1.45, 1.15, .7, .12, 1.6, .7, '#c9b9a4', 'CONCRETE', { back: true }); g.face([f.p(0, 1.3, 1.25), f.p(1.55, .75, 1.25), f.p(1.55, .88, 1.25), f.p(0, 1.43, 1.25)], '#8a4f3a', 'PLAIN', f.n); g.box(f, 1.3, -.2, 1.5, .5, 1, 1, '#b3aca0', 'CONCRETE'); })] },
    add: [pair(.898, 2, .7, 1.45), { ...three(.701, 2.4, .7, 1.45) }, door(.558, white, .5), stoop(.529, .588, 1.3), pair(.391, 1.6, .9, 1.25), pair(.208, 1.6, .9, 1.25), sash(.069, .9, null, .9, 1.25), ...[.28, .453, .759].map(v => sash(v, .85, null, .75, 1.35, 'right')), drain(.995)],
    planting: [bush(.664, 1.8, 1.3, '#4c6a34', 1.4), { ...bush(.2, 1.2, .7, '#c9a94a', 1.6), face: 'right' }],
  }],
]);
P = lot(383.89, 643.0, 4.735, 235.57, 235.57, 16.5);
picture(5629, 'North Elm Street', [365.48, 620.05], [
  // White lap and red-brown brick house on a block footing: a brick pier beside the white garage door under the main roof, a
  // white-railed porch, a gabled bay with a fan light over its triple window, and a brick end with two windows.
  [624, {
    parts: [P(-11, 4, -5.3, 3, 2.72, 4.75, 'gable', 'u'), P(-3.5, 11, -5.3, 4.65, 2.75, 5.15, 'gable', 'u', roofed), P(.3, 4.4, -1, 5.3, 2.8, 4.75, 'gable', 'v'), ...rooms(P, 2.75, [-3.5, .4, -5.3, 2.95], [.35, 11, -5.3, 4.65])], style: siding('#e9ebec', '#8d8a88', trim), driveway: P.drive(-8.1, 3, 3.6),
    fit: { ...inside(P.raise(.3, '#cfcfca', 'block')), streetDetails: [front(P, -11, -6.4, 3.03, level(.7, (g, f) => { g.box(f, 0, -.8, 1.25, 3.3, .05, .06, '#b87453', 'BRICK'); g.box(f, 1.32, -.8, 3.36, 3.1, .02, .03, '#f1f1ee'); for (const y of [-.2, .35, .9, 1.45]) g.quad(f, 1.4, y, 3.2, .03, .03, '#c4c5c2'); })), front(P, -3.5, .3, 4.62, (g, f) => { g.box(f, 0, 0, 3.8, .28, 0, 1.7, '#bdb6aa', 'CONCRETE'); for (const u of [0, 2.3, 3.65]) g.box(f, u, .25, .14, 2.3, 0, .14, trim, 'PLAIN', { back: true }); for (const [a, b] of [[.14, 2.3]]) { for (const y of [.42, 1.1]) g.box(f, a, y, b - a, .07, 0, .07, trim, 'PLAIN', { back: true }); for (let u = a + .12; u < b; u += .2) g.quad(f, u, .45, .04, .68, -.02, trim); } }), front(P, 1.1, 3.6, 5.32, (g, f) => { disc(g, f, 1.25, 2.52, .5, .04, trim, 0, Math.PI); disc(g, f, 1.25, 2.54, .4, .05, '#46525c', 0, Math.PI); })] },
    add: [{ ...door(.391, white, .7), wallAt: P.world(-2.4, 2.95) }, { ...shut(three(.607, 2.4, .6, 1.5), '#8d9bb0'), wallAt: P.world(2.35, 5.3) }, { ...boards('front', .703, 1, -.25, 2.4, '#b87453', 'brick', { projection: .03 }), wallAt: P.world(8, 4.65) }, ...[[.778, 6.1], [.919, 9.2]].map(([u, at]) => ({ ...shut(sash(u, .9, null, .85, 1.25), '#8d9bb0'), wallAt: P.world(at, 4.65) }))],
    planting: [{ kind: 'hedge', u: .851, w: 5.6, h: .9, out: 1.1, colour: '#4c6a34' }],
  }],
]);

// ================================================= North Washington Street and Dorney Drive

P = lot(116.0, 792.1, 1.599, 228.95, 228.95, 18.5);
picture(5630, 'North Washington Street', [135.42, 825.85], [
  // Old grey-painted brick shop on the hill: white ribbed metal over tan along the street, four bays of painted-over factory
  // windows on two floors down the side, a set-back upper storey under a brown overhanging roof, a red brick chimney, and
  // concrete steps with a yellow rail at the corner.
  [692, {
    storeys: 1, parts: [P(-19.9, 23, -11.4, 13.55, 3.45, 3.45, 'flat', 'u'), P(-5.8, 9, -11.3, 8.2, 6.7, 7.25, 'hip', 'u'), P(22.9, 25.8, -7.2, 7.9, 2.6, 2.6, 'flat', 'u')], style: brick('#9aa1ac', '#6b5a4c', '#6b5a4c'),
    fit: { ...inside(P.raise(.15, '#9aa1ac', 'brick')), ...shop, noSign: true, streetDetails: [side(P, 'left', -19.93, -10.8, 8.9, level(4.1, (g, f) => { for (const u of [.02, 4.7, 9.2, 13.7, 19.2]) g.box(f, u, -4.3, .45, 7.7, .09, .1, '#9aa1ac', 'BRICK'); g.box(f, 0, .1, 19.7, .3, .09, .1, '#9aa1ac', 'BRICK'); [[4, 1.45], [8.6, 1.5], [13.2, 1.5], [17.7, 1.5]].forEach(([u, w], i) => { g.quad(f, u - w / 2, .72, w, 2, .03, '#a9b0ba'); for (let k = 1; k < 6; k++) g.quad(f, u - w / 2, .72 + k * .33, w, .035, .04, '#7c838e'); for (const k of [.25, .5, .75]) g.quad(f, u - w / 2 + w * k, .72, .035, 2, .04, '#7c838e'); g.box(f, u - w / 2 - .05, .62, w + .1, .1, .12, .12, '#c3c8cf'); const c = [2.6, 7.2, 11.7, 16.7][i], W = [3.3, 3.5, 3.5, 4.1][i]; g.quad(f, c - W / 2, -3.35, W, 3.1, .03, '#a9b0ba'); for (let k = 1; k < 7; k++) { g.quad(f, c - W / 2, -3.35 + k * .443, W, .035, .04, '#7c838e'); g.quad(f, c - W / 2 + W * k / 7, -3.35, .035, 3.1, .04, '#7c838e'); } }); })),
      front(P, -23, -6, 13.6, level(.6, (g, f) => { g.box(f, 3.1, -1.4, 13.9, 1.45, 1.5, 1.5, '#b9b4a8', 'CONCRETE'); for (let i = 0; i < 6; i++) g.box(f, 2.8 - i * .3, -1.5, .32, 1.35 - i * .2, 1.4, 1.2, '#c2bcb0', 'CONCRETE'); for (const [u, y] of [[3.2, .05], [1.3, -1.1], [4.8, .05]]) g.box(f, u, y, .06, 1, 1.45, .06, '#d2a52e', 'PLAIN', { back: true }); g.box(f, 3.2, 1, 1.6, .06, 1.45, .06, '#d2a52e', 'PLAIN', { back: true }); g.face([f.p(1.3, -.12, 1.45), f.p(3.2, .99, 1.45), f.p(3.2, 1.06, 1.45), f.p(1.3, -.05, 1.45)], '#d2a52e', 'PLAIN', f.n); }))] },
    add: [boards('front', 0, .939, .95, 3.98, '#e9ebec', 'metal', { projection: .04 }), boards('front', 0, .939, -.1, .95, '#8d8573', 'metal', { projection: .05 }), boards('left', .818, 1, .95, 3.98, '#e9ebec', 'metal', { projection: .04 }), boards('left', .818, 1, -.1, .95, '#8d8573', 'metal', { projection: .05 }), { kind: 'cladding', face: 'left', u0: .874, u1: .928, y0: .62, y1: 2.2, colour: '#99a1ae', material: 'panel', projection: .08 },
      ...[.079, .162, .324, .501, .742, .851].map(u => glass('front', u, .95, .7, 1.45, '#8d8573', [1, 2])), overhead(.235, 2.1, 2.35, 'front', '#efefec'), { ...door(.398, '#7e8894', .8), w: .9 }, { ...door(.632, '#7e8894', .8), w: 1.6 }, ...[[.357, -3.6], [.4, -1.6], [.479, 2], [.545, 5]].map(([u, at]) => ({ ...glass('front', u, .95, 4.85, 1.35, '#6b7280', [2, 3]), wallAt: P.world(at, 8.2) })), { ...P.chimney(7.6, 7, 9.4, '#b0634a', 1.1, 1.1) }],
    planting: [{ kind: 'flagpole', u: .118, out: 3.4, h: 8 }],
  }],
]);
P = lot(130.25, 586.4, 1.585, 230.47, 230.47, 33.25);
picture(5631, 'North Washington Street', [154.32, 621.71], [
  // The old armoury, all painted white under dark copings: a tall flat-roofed hall with white fins between dark window strips,
  // and a lower wing with dark windows, brown downspouts and a fluted entry under a flat metal canopy hung on rods.
  [595, {
    storeys: 1, parts: [P(-6.9, 21.2, -18.9, 19.4, 6.9, 6.9, 'flat', 'v'), P(-21.3, -6.85, -7.8, 17.2, 3.3, 3.3, 'flat', 'v')], style: brick('#f0f0ee', '#d9d9d6', '#4a4543'),
    extra: { ...P.outline([-6.9, -18.9], [21.2, -18.9], [21.2, 19.4], [-6.9, 19.4], [-6.9, 17.2], [-21.3, 17.2], [-21.3, -7.8], [-6.9, -7.8]) },
    fit: { ...inside(P.raise(.1, '#e9e9e6', 'brick')), ...shop, noSign: true, streetDetails: [front(P, -19, -14.2, 17.22, level(0, (g, f) => { for (const [a, b] of [[0, 1.2], [3.6, 4.8]]) { g.box(f, a, -.2, b - a, 4.45, .45, .5, '#f0f0ee'); for (const k of [.25, .5, .75]) g.quad(f, a + (b - a) * k - .06, 2, .1, 1.95, .47, '#33343a'); } g.box(f, 1.2, 2.75, 2.4, 1, .2, .25, '#3f6fa3'); g.box(f, 0, 4.2, 4.8, .14, .5, .55, '#4a4543'); g.box(f, -.4, 2.3, 5.4, .3, 1.9, 1.5, '#5d5d60', 'METAL', { back: true, bottom: true }); for (const u of [.6, 4.2]) g.face([f.p(u, 3.8, .46), f.p(u + .05, 3.8, .46), f.p(u + .05, 2.6, 1.8), f.p(u, 2.6, 1.8)], '#8a5a3c', 'PLAIN', f.r); g.box(f, 1.2, -.2, 2.4, .3, .5, .5, '#bdb6aa', 'CONCRETE'); })),
      side(P, 'left', -21.32, -7.8, 17.2, level(1.2, (g, f) => g.box(f, 0, 3.92, 25, .16, .06, .4, '#4a4543'))), front(P, -21.35, -6.9, 17.22, (g, f) => g.box(f, 0, 3.92, 14.4, .16, .06, .4, '#4a4543')), side(P, 'left', -6.92, -18.9, 19.4, level(1.3, (g, f) => g.box(f, 0, 7.52, 38.3, .18, .06, .4, '#4a4543'))),
      front(P, -6.9, 21.2, 19.42, level(0, (g, f) => { g.box(f, 0, 7.52, 28.1, .18, .06, .4, '#4a4543'); for (let i = 0; i < 8; i++) { const u = 1.2 + i * 3.4; g.box(f, u, -.7, .5, 7.9, .45, .5, '#f4f4f2'); if (i < 7) for (const y of [.75, 3.75]) { g.quad(f, u + 1.1, y, 1.7, 1.8, .03, '#2f3237', 'GLASS'); g.quad(f, u + 1.92, y, .06, 1.8, .04, '#55565a'); } } g.box(f, .1, -.2, .5, 7.7, .12, .15, '#4a4543'); }))] },
    add: [...[[.46, 1.5], [.615, 1.5], [.672, 1.5], [.82, 2]].map(([v, w]) => glass('left', v, w, .7, 1.7, '#3a3b3f', [2, 1])), ...[.503, .762].map(v => ({ ...drain(v, 'left'), colour: '#4a4543' })), glass('front', .028, .85, .7, 1.7, '#3a3b3f', [2, 1]), { ...door(.111, '#8a9096', .8), w: 1.8 }, ...[.65, 3.5].map(y => ({ ...glass('left', .973, 1.35, y, 1.7, '#3a3b3f', [2, 1]), wallAt: P.world(-6.9, 18.35) }))],
  }],
]);
P = lot(-367.55, 563.8, .022, 220.91, 220.91, 18.5);
picture(5632, 'Dorney Drive', [-345.64, 539.46], [
  // Two-storey white lap fourplex over a dark red-brown brick ground floor, gables standing on the eaves at the front and end:
  // black-shuttered paired windows upstairs, a triple window and a door for each half below, a black flue at the end.
  [583, {
    storeys: 2, parts: [P(-7.2, 7.2, -6, 6, 5.85, 7.75, 'hip', 'u'), P(-6.95, -2, -2.2, 5.4, 5.95, 7.9, 'gable', 'u'), P(-6.3, .2, 1, 5.6, 5.95, 7.75, 'gable', 'v'), P(.3, 6.8, 1, 5.6, 5.95, 7.75, 'gable', 'v')], style: siding('#e6e8e9', '#9b8d84', trim), driveway: P.drive(4, 7, 6),
    fit: { ...inside(P.raise(.5, '#a8a49b', 'concrete')), noSign: true, streetDetails: [side(P, 'left', -7.22, -2.2, 5.4, (g, f) => { g.box(f, 1.2, 5.6, .16, 2.4, .3, .16, '#2b2b2e', 'PLAIN', { back: true }); g.box(f, 1.1, 7.95, .36, .14, .4, .36, '#2b2b2e', 'PLAIN', { back: true }); g.box(f, 3.9, 6.5, .34, .45, .03, .03, '#7b7f86'); })] },
    add: [boards('front', 0, 1, -.45, 2.42, '#87594c', 'brick', { projection: .03 }), ...[.139, .431, .653, .896].map(u => shut(pair(u, 1.55, 3.75, 1.45), '#2b2b2e')), shut(three(.153, 2.6, .55, 1.65), '#2b2b2e'), door(.396, '#9fa9a5', .8), door(.622, '#b9c1bd', .1), shut(three(.847, 2.6, .55, 1.65), '#2b2b2e'), drain(.004), ...[[.198, 3.75, 1.3], [.408, 4.05, 1], [.739, 3.7, 1.4], [.198, 1.05, 1.1], [.408, 1.05, 1.1], [.739, .6, 1.6]].map(([v, y, h]) => shut(sash(v, .85, null, y, h, 'left'), '#2b2b2e'))],
  }],
]);

// ================================================= Fair Street, Tomahawk Road, Harvest Drive, Lakeview Drive and Easton Street

P = lot(-341.65, 786.55, 1.558, 221.0, 221.0, 21.25);
picture(5633, 'Fair Street', [-316.74, 803.02], [
  // Taupe lap ranch, dark grey roof: a taupe garage door in a white frame, a wide white triple window with brown shutters, and
  // a gabled front section with a white storm door behind a dogwood. Chairs and a piece of white picket stand by the wall.
  [686, {
    extra: { ...P.outline([-8.5, -4.5], [8.4, -4.5], [8.4, 5.6], [-8.5, 5.6]) }, parts: [P(-8.5, 8.4, -4.5, 4.5, 2.8, 4.2, 'gable', 'u'), P(-1, 5.5, 0, 5.6, 2.74, 4.1, 'gable', 'v'), ...rooms(P, 2.99, [-1, 5.5, 3.5, 5.58])], style: siding('#8f8272', '#77777a', trim), driveway: P.drive(-6.6, 4.5, 4.4),
    fit: { ...inside(base(.2)), streetDetails: [front(P, -5.2, -1.2, 4.9, (g, f) => { for (const u of [.2, 1.9]) { g.box(f, u, .3, .6, .08, .25, .55, '#7a4a3a', 'WOOD', { back: true }); g.box(f, u, .1, .6, .95, -.3, .06, '#7a4a3a', 'WOOD', { back: true }); } for (const u of [3, 3.17, 3.34, 3.51, 3.68]) g.box(f, u, 0, .1, .95, -.1, .04, trim, 'PLAIN', { back: true }); g.box(f, 2.95, .25, .85, .08, -.07, .03, trim, 'PLAIN', { back: true }); g.box(f, 2.95, .65, .85, .08, -.07, .03, trim, 'PLAIN', { back: true }); }), front(P, -.4, .8, 5.62, (g, f) => g.box(f, 0, -.1, 1.2, .35, 1, 1, '#b3aca0', 'CONCRETE'))] },
    add: [overhead(.086, 2.45, 2.05, 'front', '#8f8272'), shut(three(.314, 2.4, 1, 1.35), '#5f4a40'), { ...door(.515, white, .8), wallAt: P.world(.2, 5.6) }, { kind: 'lantern', u: .47, y: 1.7 }, { ...shut(sash(.627, .95, null, .85, 1.2), '#5f4a40'), wallAt: P.world(2.1, 5.6) }, { ...shut(sash(.763, .95, null, .85, 1.2), '#5f4a40'), wallAt: P.world(4.4, 5.6) }, door(.386, '#4a3f38', .1, 'left'), { kind: 'service-meter', face: 'left', u: .604 }],
    planting: [bush(.592, 1.5, .9, '#5b7a3c', .9), bush(.698, 1.3, .7, '#5b7a3c', .9), bush(.811, 1.3, .8, '#5b7a3c', .9)],
  }],
]);
P = lot(-102.1, -917.95, 4.695, 229.02, 229.02, 19.5);
picture(5634, 'Tomahawk Road', [-124.95, -888.21], [
  // Pale blue-grey lap ranch, brown-grey hip roof: a white garage door with a row of lights at the far left, a brown-railed
  // deck to the front door, a white triple window, and two white-shuttered windows round the near corner. The concrete drive
  // reaches the kerb; its flare there and the pad at the back door are measured on the 2023 aerial.
  [82, {
    extra: { driveway: { material: 'concrete', path: [[-122.22, -926.1], [-117.69, -926.06], [-112.53, -925.71], [-107.49, -924.43]], widths: [6.32, 5.36, 5.21, 5.93] },
      entryWalks: [{ material: 'concrete', path: [[-96.64, -919.04], [-93.74, -919.12]], widths: [5.88, 5.9] }] },
    parts: [P(-9.6, 9.6, -3.4, 5.2, 2.95, 4.7, 'hip', 'u'), P(-7.3, 5, -5.2, -3.3, 2.88, 3.6, 'shed', 'u', { eaves: [2.88, 3.6] })], style: siding('#cfd3dc', '#8f8880', trim), fit: inside(P.raise(.4, '#b3b0a8', 'block')),
    add: [overhead(.076, 2.5, 2, 'front', '#f1f1ee', { windows: 4 }), door(.296, white, .8), porch(.165, .348, 1.6, 'none', 0, { railing: true, colour: '#7d5b45', deckColour: '#7d5b45', stepAt: .1 }), three(.495, 2.7, .8, 1.45), sash(.714, .85, null, 1.15, 1), sash(.903, .85, null, .9, 1.25), ...[.253, .539].map(v => shut(sash(v, .66, null, .8, 1.25, 'right'), '#f1f1ee')), drain(.997)],
    planting: [bush(.809, 2, 1.3, '#4c6a34', 1.1), { ...bush(.3, 1.4, .5, '#5b7a3c', .6), face: 'right' }, { ...bush(.62, 1.6, .5, '#5b7a3c', .6), face: 'right' }],
  }],
]);
P = lot(795.59, -1723.63, 3.8853, 253.03, 253.03, 31.25);
picture(5635, 'Harvest Drive', [788.61, -1689.95], [
  // White lap story-and-a-half, steep dark grey roof: a cedar-posted porch under two gabled dormers, a white front gable with
  // two shuttered windows and a round plaque, a long lower wing to the right with garage doors in its end wall.
  [227790140, {
    extra: { front: 3.8853, driveways: [{ material: 'concrete', path: [[817.2, -1692], [816.4, -1698.5], [812.6, -1705.6], [806.2, -1711.9]], widths: [9, 7.8, 6.6, 6.4] }, { material: 'concrete', path: [[820.9, -1692], [821.2, -1701], [821.2, -1709.6]], widths: [5, 4.8, 4.8] }], ...P.outline([-7.6, -9.4], [5.3, -9.4], [5.3, -3.9], [13, -3.9], [13, 5], [5.3, 5], [5.3, 8.7], [4, 8.7], [4, 9.2], [-.2, 9.2], [-.2, 8.7], [-7.6, 8.7]) }, parts: [P(-7.6, 5.3, -9.4, 8.7, 2.9, 7.2, 'gable', 'u', roofed), P(5.25, 13, -3.9, 5, 2.85, 6.3, 'gable', 'u'), P(-.2, 4, 3, 9.2, 2.85, 5, 'gable', 'v'), P(-4.4, -3.05, 3, 8, 5, 5.65, 'gable', 'v'), P(-2.05, -.7, 3, 8, 5, 5.65, 'gable', 'v'), ...rooms(P, 2.9, [-7.6, -4.4, -9.4, 6.4], [-4.42, -.7, -9.4, 6.4], [-1.3, -.1, -9.4, 6.4], [-.15, 5.3, -9.4, 8.2], [3, 5.3, 4.95, 8.2])], style: siding('#eef0f0', '#7d8085', trim), entryWalk: P.walk(-2.2, 8.8, 1.1, 9.6),
    fit: { ...inside(P.raise(.35, '#b9b6ae', 'concrete')), streetDetails: [front(P, -7.6, -.2, 8.65, (g, f) => { g.box(f, 0, 0, 7.4, .33, 0, 2.3, '#bdb6aa', 'CONCRETE'); for (const u of [.12, 2.3, 4.45, 6.55]) g.box(f, u, .3, .2, 2.42, -.02, .2, '#a9683f', 'WOOD', { back: true }); g.box(f, 0, 2.68, 7.4, .2, 0, .18, trim); }), front(P, 1.4, 2.1, 9.22, (g, f) => { disc(g, f, .4, 4.1, .27, .04, '#d6d8d8'); disc(g, f, .4, 4.1, .2, .05, '#eef0f0'); }), side(P, 'right', 5.32, 2, 8.2, (g, f) => { disc(g, f, 1.4, 2.35, .24, .03, '#4d545c'); g.box(f, 4.15, 4.6, .8, .95, .02, .02, trim); g.quad(f, 4.23, 4.68, .64, .79, .04, '#46525c', 'GLASS'); }), ...[[-4.4, -3.05], [-2.05, -.7]].map(([a, b]) => front(P, a, b, 8.02, (g, f) => { g.box(f, .32, 4.12, .7, 1, .02, .02, trim); g.quad(f, .38, 4.18, .58, .88, .03, '#46525c', 'GLASS'); g.quad(f, .38, 4.6, .58, .05, .04, trim); g.quad(f, .65, 4.18, .04, .88, .04, trim); }))] },
    add: [...[[.413, .9], [.498, 2.65]].map(([u, at]) => ({ ...shut(grid(sash(u, .78, null, 1, 1.4), [3, 4]), '#6c7078'), wallAt: P.world(at, 9.2) })), ...[[.068, -6.2], [.204, -3.4]].map(([u, at]) => ({ ...shut(sash(u, .8, null, .7, 1.4), '#4b4f56'), wallAt: P.world(at, 6.4) })), { ...door(.274, '#4b4f56', .4), wallAt: P.world(-1.95, 6.4) }, ...[.74, .888].map(u => shut(grid(sash(u, .75, null, 1.3, 1.05), [3, 4]), '#6c7078')), ...[.317, .478].map(v => overhead(v, 2.45, 2.1, 'right', '#f1f1ee')), { kind: 'lantern', face: 'right', u: .398, y: 1.95 }, { kind: 'service-meter', u: .665 }],
    planting: [bush(.058, 1.6, .6, '#5b7a3c', 2.9), bush(.146, 1.4, .6, '#a9763f', 2.9), bush(.204, 1.2, .5, '#5b7a3c', 2.9), bush(.383, 1.5, .9, '#7a5a45', .8), bush(.515, 1.7, .9, '#7a5a45', .8)],
  }],
]);
P = lot(996.13, -12.7, 1.6213, 234.55, 234.55, 25); Q = lot(996.13, -12.7, .931, 234.55, 234.55, 25);
picture(5636, 'Lakeview Drive', [1035.21, -12.39], [
  // Big greige stucco and stone house under steep grey hips, its double garage wing turned half toward the drive: two dark
  // red-brown doors, stone piers, a small gable over the second, a stone entry gable with an arched light, a larger gable
  // behind it, and a deep porch with a triple window.
  [628528982, {
    extra: { front: 1.6213, ...P.outline([-11.5, -7.5], [11, -7.5], [11, 6.1], [7.3, 6.1], [7.3, 8.6], [-.2, 8.6], [-.7, 5.5], [-10.3, 13.5], [-16.9, 5.5], [-11.5, 1]) }, parts: [P(-10, 10.9, -7, 6.1, 3.4, 9.5, 'hip', 'u'), Q(-16.4, -4, -6.5, 3.8, 3.35, 8.7, 'hip', 'u', { turned: true }), Q(-11.6, -6.6, -1, 4.05, 3.45, 6.3, 'gable', 'v', { turned: true }), P(-.2, 7.3, 1, 6.6, 4.7, 8.3, 'gable', 'v')], style: siding('#a39b8c', '#8b8f96', trim, { wall: 'stucco' }), driveway: { path: [P.world(3, 25), P.world(-1, 18), Q.world(-11.6, 4)], widths: [5, 8, 8.6], material: 'concrete' },
    fit: { ...inside(P.raise(.4, '#a79c92', 'stone')), roofOutline: P.outline([-20, -10.5], [14.6, -10.5], [14.6, 16.5], [-20, 16.5]).poly, streetDetails: [front(Q, -16.4, -6.6, 4.07, level(-0.3, (g, f) => { for (const [a, b, h] of [[4.5, 5.6, 3.4], [8.4, 9.8, 3.4]]) g.box(f, a, -.3, b - a, h + .3, .1, .15, '#b5a999', 'STONE'); for (const [a, b] of [[-.05, .8], [3.8, 4.5]]) g.box(f, a, -.3, b - a, 1.2, -.18, .1, '#b5a999', 'STONE'); g.box(f, 7.12, 4.65, .4, .6, .03, .03, trim); })), side(Q, 'left', -16.43, -6.5, 3.8, level(0.5, (g, f) => { g.box(f, 0, -.4, 10.3, 1.6, .06, .08, '#b5a999', 'STONE'); })),
      front(P, .1, 3.55, 8.62, level(-0.38, (g, f) => { const up = [0, 1, 0]; for (const [a, b, c, d] of [[-.45, 3.83, 1.725, 6.6], [3.9, 3.83, 1.725, 6.6]]) { const [l, h] = a < c ? [a, c] : [c, a], yl = a < c ? b : d, yh = a < c ? d : b; g.face([f.p(l, yl, .4), f.p(h, yh, .4), f.p(h, yh, -2.4), f.p(l, yl, -2.4)], '#8b8f96', 'SHINGLE', up); g.face([f.p(l, yl - .24, .42), f.p(h, yh - .24, .42), f.p(h, yh, .42), f.p(l, yl, .42)], trim, 'PLAIN', f.n); } for (const u of [0, 2.8]) g.box(f, u, -.2, .65, 4.55, .04, .65, '#b5a999', 'STONE', { back: true }); peakFace(4.25, 6.3, '#b5a999', 'STONE')(g, f); g.box(f, .65, 3.8, 2.15, .55, .02, .3, '#b5a999', 'STONE', { bottom: true }); g.box(f, 0, -.2, 3.45, .58, .3, 2.5, '#c2bcb0', 'CONCRETE'); g.box(f, .5, -.2, 2.5, .4, .65, .35, '#c2bcb0', 'CONCRETE'); })),
      front(P, .1, 3.55, 6.12, level(-0.35, (g, f) => { g.box(f, .85, .35, 2, 2.15, .03, .03, '#33302f'); for (const u of [.93, 2.45]) g.quad(f, u, .5, .3, 1.85, .05, '#6d7a80', 'GLASS'); g.box(f, 1.38, .38, .92, 2.05, .06, .03, '#3a2c2a'); disc(g, f, 1.85, 1.72, .27, .08, '#c4644a'); g.box(f, .95, 2.62, 1.8, .45, .03, .03, trim); g.quad(f, 1.03, 2.68, 1.64, .4, .05, '#46525c', 'GLASS'); disc(g, f, 1.85, 3.02, .9, .03, trim, .2, Math.PI - .2); })),
      front(P, 3.4, 7.3, 8.6, level(-0.45, (g, f) => { g.face([f.p(.3, 3.85, .4), f.p(4.3, 3.85, .4), f.p(4.3, 4.85, -2), f.p(.3, 4.85, -2)], '#8b8f96', 'SHINGLE', [0, 1, 0]); g.box(f, .3, 3.7, 4, .16, .42, .04, trim); g.box(f, 0, -.2, 3.9, .58, 0, 2.5, '#c2bcb0', 'CONCRETE'); g.box(f, 3.2, .35, .62, 1, -.04, .62, '#b5a999', 'STONE', { back: true }); g.box(f, 3.38, 1.35, .28, 2.4, -.2, .28, '#4a3a34', 'PLAIN', { back: true }); g.box(f, 0, 3.6, 3.9, .25, 0, .25, '#a39b8c'); })), front(P, 7.35, 10.9, 6.13, level(-0.5, (g, f) => { g.box(f, 0, -.4, 3.55, 1.25, .05, .06, '#b5a999', 'STONE'); g.box(f, .15, .85, 2.6, 2, .22, .25, '#a39b8c'); g.box(f, .8, 1.3, 1.25, 1.15, .25, .04, trim); g.quad(f, .87, 1.37, .52, 1, .27, '#46525c', 'GLASS'); g.quad(f, 1.46, 1.37, .52, 1, .27, '#46525c', 'GLASS'); }))] },
    add: [...[[.291, -14.1], [.423, -9.4]].map(([u, at]) => ({ ...overhead(u, 2.8, 2.55, 'front', '#6b3a34', { windows: 4 }), wallAt: Q.world(at, at > -10 ? 4.05 : 3.8) })), { ...sash(.527, 1.4, null, .85, 1.1), style: 'arched', wallAt: P.world(-2, 6.1) }, { ...grid(glass('front', .789, 2.5, .6, 1.95, trim), [3, 4]), wallAt: P.world(5.15, 6.6) }, { ...sash(.729, .5, null, 5.95, .45), style: 'arched', gable: true, wallAt: P.world(3.5, 6.6) }],
    planting: [bush(.557, 1.3, .6, '#8a5a6a', 1.2)],
  }],
]);
P = lot(580.67, 1696.43, 1.563, 233.64, 233.64, 14.25);
picture(5637, 'Easton Street', [594.89, 1720.19], [
  // Grey-beige ribbed-steel garage, sage-green metal roof and trim, a louvred cupola on the ridge: two dark green overhead
  // doors in the gable end and a white door at the back of the side wall.
  [122367279, {
    extra: { ...P.outline([-4.1, -5.5], [4.1, -5.5], [4.1, 4.6], [-4.1, 4.6]) }, from: 'house', kind: 'garage', parts: [P(-4.1, 4.1, -5.5, 4.6, 3.1, 4.8, 'gable', 'v')], style: steel('#c2bcb2', '#6b9c86', '#3d6b58'), driveway: P.drive(1, 4.6, 6),
    fit: { ...inside(base(.12)), ...shop, streetDetails: [front(P, -.55, .55, -.1, (g, f) => { g.box(f, 0, 4.4, 1.1, 1, 0, 1.1, '#3d6b58', 'METAL', { back: true }); g.quad(f, .15, 4.85, .8, .45, .02, '#c2bcb2', 'LOUVER'); g.box(f, -.12, 5.4, 1.34, .1, .12, 1.34, '#6b9c86', 'METAL', { back: true }); }), side(P, 'left', -.56, -1.2, -.1, (g, f) => { g.quad(f, .15, 4.85, .8, .45, .02, '#c2bcb2', 'LOUVER'); g.face([f.p(-.12, 5.5, .12), f.p(1.22, 5.5, .12), f.p(.55, 5.95, -.55)], '#6b9c86', 'METAL', f.n); }), front(P, -.55, .55, -.1, (g, f) => g.face([f.p(-.12, 5.5, .12), f.p(1.22, 5.5, .12), f.p(.55, 5.95, -.55)], '#6b9c86', 'METAL', f.n))] },
    add: [...[.287, .732].map(u => overhead(u, 3, 2.3, 'front', '#4d5a55')), man(.089, 'left', '#eeeeea', 1), ...[.01, .99].map(u => ({ ...drain(u), colour: '#3d6b58' }))],
  }],
]);

export const dec21cRoute12Pass = photoPass({ name: 'Route 12 homes (round five)', homes, light, gone });
