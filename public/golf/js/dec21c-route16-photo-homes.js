// Round five: buildings along capture route 16 and left-overs of the earlier routes, matched to the street pictures, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, shrub, wainscot, at, sash, door,
  drain, porch, bush, bed, fence } from './photo-kit.js';
import { white, trim, none, plain, doors, triple, pair, three, glass, shut, framed, on, boards, under, mainPorch, peak, stoop, iron, shop, inside, posts, rooms, roofed, steel, lot, cover, front, side, disc, peakFace } from './dec21c-route8-photo-homes.js';

const homes = [], light = [], gone = [];
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row, style: { condition: 'good', garage: none, ...row.style } }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: { ...plain, ...style } }]);
}
// A lot the picture shows empty.
const empty = (id, photo, seen, at) => gone.push([id, { views: [photo], seen, at }]);
let P, Q, B;

// ================================================= Terraces and the south-west streets

P = lot(1087.52, 1151.19, 3.1666, 240.11, 14.75);
Q = lot(1097.49, 1139.59, 3.1902, 239.65, 25);
picture(5905, 'John F Kennedy Terrace', [1092.05, 1169.21], [
  // White board-and-batten ranch: charcoal roof, maroon shutters, a dark storm door, and a weathered railed deck across the front.
  [330243493, {
    extra: { front: 3.1666 }, parts: [P(-7, 7, -4.1, 4.1, 2.8, 3.95, 'gable', 'u')], style: siding('#e9e8e1', '#3f4045', trim),
    fit: { ...inside(P.raise(.4)), streetDetails: [front(P, -7, 7, 4.12, (g, f) => { for (let u = .4; u < f.L; u += .61) g.quad(f, u, .4, .05, 2.3, .02, '#d2d1c8'); })] },
    add: [sash(.179, .75, null, .6, 1.15), shut(three(.471, 2, .6, 1.25), '#5a2733'), door(.639, '#3a4548', .05), shut(sash(.864, .95, null, .6, 1.25), '#5a2733'), { kind: 'lantern', u: .586, face: 'front', y: 1.6 }, drain(.989),
      porch(.221, .743, 2.1, 'none', 0, { railing: true, colour: '#8d8577', deckColour: '#8d8577', stepAt: .84 })],
    entryWalk: P.walk(2.2, 7),
  }],
  // Its white lap garage behind: one wide overhead door filling the gable end, a lamp over it.
  [479495793, {
    extra: { front: 3.1902 }, kind: 'garage', parts: [Q(-3.2, 3.2, -4.6, 4.6, 2.7, 3.75, 'gable', 'v')], style: siding('#e8e8e3', '#857d72', trim),
    fit: { ...inside(base(.05)), streetDetails: [front(Q, -3.2, 3.2, 4.62, (g, f) => g.box(f, 3.1, 2.62, .16, .22, 0, .16, '#4a4b4b'))] },
    add: [overhead(.5, 4.9, 2.1), drain(.016)], driveway: Q.gravel(.2, 5.2, 5, 26),
  }],
]);
P = lot(487.75, 1989.51, -.0291, 238.04, 7);
picture(5916, 'Herriman Street', [485.2, 1978.76], [
  // Pale ribbed-metal double garage: rust-red corners and rake, two white overhead doors of different widths, a black private-property
  // sign between them, the meter mast at the right corner.
  [808252321, {
    extra: { front: -.0291 }, kind: 'garage', parts: [P(-5, 5, -5.1, 5.2, 2.55, 3.85, 'gable', 'v', { fasciaColour: '#a2402f' })], style: steel('#d3d5d3', '#8d908f', '#c4c7c5'),
    fit: { ...inside(base(.05)), streetDetails: [front(P, -5, 5, 5.22, (g, f) => {
      for (const u of [0, 9.82]) g.quad(f, u, 0, .18, 2.5, .04, '#a2402f', 'METAL'); g.quad(f, .1, 2.5, 9.8, .04, .03, '#b4b7b5'); g.box(f, 4.62, 1.82, .42, .32, 0, .03, '#26282a');
      g.label(f, 4.65, 1.99, .36, .11, .035, 'PRIVATE', '#eceeea'); g.label(f, 4.65, 1.85, .36, .11, .035, 'PROPERTY', '#eceeea');
      g.box(f, 9.4, 1.65, .28, .34, 0, .16, '#a9adad', 'METAL'); g.box(f, 9.51, 1.95, .06, 2.7, .05, .06, '#8b9092', 'METAL', { back: true });
    })] },
    add: [overhead(.327, 2.45, 2.05), overhead(.685, 3, 2.1)], driveway: P.gravel(1.2, 5.8, 6),
  }],
]);
P = lot(705.66, 1890.44, 3.1233, 231.93, 8);
picture(5917, 'Gale Street', [702.03, 1902.3], [
  // Narrow white two-storey under a green shingle gable: paired sashes above and below, a turquoise nine-light door in the steep-roofed
  // entry at the left, a red railed landing, trumpet vine and a dish at the right corner.
  [1054783044, {
    kind: 'house', storeys: 2, parts: [P(-1.4, 2.9, -3.8, 3.8, 4.85, 6.4, 'gable', 'v'), P(-2.9, -1.36, -3.8, 3.6, 2.45, 4.7, 'gable', 'u', { ridgeAt: P.world(-2.1, -.6) })], style: siding('#eceeec', '#76896f', trim),
    fit: { ...inside(P.raise(.3, '#8a5a4a', 'brick')), streetDetails: [front(P, -2.46, -1.64, 3.62, (g, f) => { for (const u of [.16, .32, .48, .64]) g.quad(f, u - .01, 1.28, .025, .82, .08, '#eef0ee'); for (const y of [1.28, 1.55, 1.82, 2.08]) g.quad(f, .16, y, .49, .025, .08, '#eef0ee'); }), front(P, 2.1, 3, 4.7, (g, f) => { g.box(f, .42, 0, .06, 1.1, -.05, .06, '#8b9092', 'METAL', { back: true }); disc(g, f, .45, 1.3, .38, .03, '#c9cccb', 0, 2 * Math.PI, 14); })] },
    add: [pair(.631, 1.5, 3, 1.15), pair(.636, 1.75, .5, 1.2), { ...door(.143, '#62aebb', .95), w: .82 }, { kind: 'lantern', u: .335, face: 'front', y: 1.75 }, drain(.004),
      porch(0, .256, 1.25, 'none', 0, { railing: [.42, 1], colour: '#b3452c', deckColour: '#93402c', stepAt: .2 })],
    planting: [bush(.97, 1.1, 3, '#55783a', .45), bush(.274, 1.1, .8, '#5d8040', 1.8), bush(.709, .7, .5, '#5d8040', .5)],
  }],
]);
P = lot(15.69, 3123.89, 4.7318, 227.1, 12.75);
picture(5922, 'Williams Street', [-0.76, 3130.0], [
  // Taupe two-storey L-shaped house: gable wing at the left, light brown shingles, a deep porch tucked in the corner with worn wooden
  // steps and pale rails, a grey board fence at its end.
  [181786665, {
    extra: { front: 4.7318 }, storeys: 2, parts: [P(-4.6, -.5, -5.4, 5.4, 5.3, 7.6, 'gable', 'v'), P(-.54, 4.6, -5.4, 2.4, 5.3, 7.5, 'gable', 'u')], style: siding('#a19b91', '#9f8d7a', trim),
    fit: { ...inside(P.raise(.5, '#8f8b84', 'block')) },
    add: [sash(.22, .65, null, 3.85, 1.1), sash(.166, .68, null, .8, 1.4), sash(.253, .68, null, .8, 1.4), sash(.669, .75, null, 3.85, 1.1), door(.554, white, .9), sash(.778, .85, null, 1, 1.15), { ...vent(.215, 6.2, 'front', .5, .65), shape: 'rect' }, sash(.463, .6, null, 3.8, 1.2, 'right'),
      porch(.449, 1, 3, 'shed', 2, { roofRise: .75, railing: [.35, 1], colour: '#c9c3b6', deckColour: '#8f887b', postColour: '#6f675c', stepAt: .16, roofColour: '#9f8d7a' }), P.chimney(1.6, -1.5, 8.1, '#3d3d3f', .22, .22, 'metal'), fence([P.world(4.75, 4.6), P.world(6.6, 4.3)], 1.9, '#9a948a')],
    planting: [bush(.335, .7, .4, '#5d8040', .4)],
  }],
]);
P = lot(-155.64, 2085.39, 4.7362, 232.47, 13);
picture(5923, 'Mansur Street', [-171.52, 2092.82], [
  // Low white cottage on its bank behind the maples: gable front with a hooded slab door, small windows under grey metal awnings,
  // black iron stair rails, a set-back wing under charcoal shingles with a brick chimney.
  [288559456, {
    extra: { front: 4.7362 }, parts: [P(-6.6, -1.3, -5.6, 5.7, 2.9, 4.9, 'gable', 'v'), P(-1.34, 2.3, -5.6, 5, 2.65, 4.6, 'gable', 'u'), P(2.26, 6.6, -5.4, -.6, 2.6, 4, 'gable', 'u')], style: siding('#e8e9e6', '#4a4b4f', trim),
    fit: { ...inside(P.raise(.45, '#dddcd6')), streetDetails: [front(P, -3.45, -2, 5.72, (g, f) => { g.face([f.p(0, 2.25, .75), f.p(f.L, 2.25, .75), f.p(f.L, 2.75, .03), f.p(0, 2.75, .03)], '#aeb4b6', 'METAL', [0, 1, 0]); g.box(f, 0, 2.17, f.L, .08, .72, .03, '#aeb4b6', 'METAL'); })] },
    add: [{ ...sash(.113, .75, null, .95, .75), awning: { colour: '#aab1b4', depth: .7, drop: .45 } }, door(.293, white, .85), { ...sash(.519, .65, null, .8, .7), awning: { colour: '#aab1b4', depth: .6, drop: .22 } }, sash(.837, .8, null, .8, 1.1),
      stoop(.239, .346, 1.1, { ...iron('#2b2b2e'), railing: [0, 1], concreteColour: '#b5b1a6' }), P.chimney(.4, -.3, 5.3, '#8a4c3d', .65, .55)],
    entryWalk: P.walk(-2.7, 7), planting: [bush(.439, 1.2, .5, '#5d8040', .7), bush(.607, 1.2, .5, '#5d8040', .7), bush(.761, 1.4, .7, '#5d8040', 1)],
  }, 4877],
]);
P = lot(-151.15, 1993.43, 4.7493, 235.49, 17.5);
picture(5928, 'Mansur Street', [-171.38, 1991.15], [
  // White cottage among shrubs: gable wing at the right with a wide white awning over its shuttered window, at the left a porch
  // under the pale grey main roof on white iron posts, a dark security door.
  [937257330, {
    extra: { front: 4.7493 }, parts: [P(-.5, 5.1, -4.1, 9.1, 3.2, 4.95, 'gable', 'v'), P(-4.9, -.46, 1, 9.05, 3.05, 4.3, 'gable', 'u', roofed), ...rooms(P, 3.05, [-4.85, -.46, 1.05, 7.5]), P(-4.9, .1, -9.1, 1.04, 3, 4.4, 'gable', 'v', roofed), ...rooms(P, 3, [-4.9, .1, -9.1, -4.06], [-4.9, -.46, -4.1, 1.04])], style: siding('#eceeed', '#b9b9b7', trim),
    fit: { ...inside(P.raise(.5, '#b9b6ae')), streetDetails: [front(P, -4.9, -.5, 7.5, (g, f) => { g.box(f, 0, 0, f.L, .42, 0, 1.55, '#b3aea3', 'CONCRETE'); g.box(f, 2.1, 0, 1.4, .22, 1.55, .35, '#7f8f80', 'CONCRETE'); for (const u of [.06, 2, 4.2]) { for (const o of [0, .22]) g.box(f, u + o - .11, .42, .04, 2.45, 1.4, .04, trim, 'METAL', { back: true }); for (const y of [.9, 1.5, 2.1, 2.7]) g.box(f, u - .11, y, .26, .04, 1.4, .04, trim, 'METAL', { back: true }); } }), posts(P, [[-2.65, 9.6], [-1.35, 9.6]], .1, 1.05, '#2b2b2e', .05)] },
    add: [{ ...pair(.71, 2, .6, 1.05), awning: { colour: '#eceeee', depth: 1, drop: .75, valance: .2 } }, boards('front', .558, .592, .62, 2.15, '#2a2b2e', 'wood', { projection: .04 }), boards('front', .828, .862, .62, 2.15, '#2a2b2e', 'wood', { projection: .04 }), { ...vent(.715, 3.35, 'front', .4, .4), shape: 'rect' }, shut(sash(.09, .8, null, .8, 1.35), '#2a2b2e'), door(.275, '#2f3133', .1), { kind: 'lantern', u: .37, face: 'front', y: 1.7 }, drain(.45), P.chimney(-2.8, 5, 5, '#8b8f91', .24, .24, 'metal')],
    entryWalk: P.walk(-2, 9.9), planting: [bush(.09, 2.2, 1.3, '#3f6330', 2.6), bush(.02, 1.6, 1.9, '#5f8a3d', 1.6), bush(.57, 2, 1.1, '#7a9f45', 1.4), bush(.77, 2.4, 1.3, '#86ab4a', 1.5), bush(.95, 2.2, 1.8, '#7a9f45', 1.5)],
  }, 5422],
]);
P = lot(-902.5, 1994.14, .0154, 226.76, 19);
picture(5931, 'Jennings Place', [-910.32, 1970.45], [
  // Long white lap house under dark brown shingles: a hipped wing at the left with a sliding window and a basement light, two little
  // gabled dormers, a green-floored porch in the middle, a bay window at the right.
  [166651734, {
    extra: { front: .0154 }, parts: [P(-8.05, -1.06, -9.05, 6.55, 3.15, 4.75, 'hip', 'v'), P(-1.1, 8.05, -9.05, 9.05, 2.8, 6.4, 'gable', 'u', roofed), ...rooms(P, 2.8, [-1.06, 3.1, -9, 7.6], [3.06, 8.05, -9, 9.05])], style: siding('#e6e7e4', '#53453f', trim),
    fit: { ...inside(P.raise(.35, '#c9c8c2')), streetDetails: [front(P, -6, -5.2, 6.57, (g, f) => { g.quad(f, 0, 0, f.L, .34, .03, '#c9c8c2'); g.quad(f, .06, .02, f.L - .12, .28, .05, '#33383b', 'GLASS'); }), front(P, -1.05, 3.05, 7.6, (g, f) => { g.box(f, .02, .28, .13, 2.3, 1.2, .13, trim, 'PLAIN', { back: true }); g.box(f, 0, 2.4, f.L, .2, 1.18, .16, trim, 'PLAIN', { back: true }); })] },
    add: [{ ...glass('front', .109, 1.4, 1.4, .95, trim, [2, 2]) }, { ...door(.571, white, .75) }, sash(.481, .8, null, .8, 1.2), { ...sash(.807, 2.1, null, .35, 1.35), style: 'bay' }, drain(.425), stoop(.438, .688, 1.35, { concreteColour: '#4b6349' }),
      ...[P.world(.6, 5.6), P.world(6, 5.6)].map(pos => ({ kind: 'dormer', face: 'front', pos, style: 'gable', w: 1.7, wallHeight: 1.05, rise: .55, windowWidth: .5, windowHeight: .75, colour: '#e6e7e4', material: 'siding' }))],
    planting: [bush(.053, 2.4, 1.4, '#35512f', 1.2), bush(.301, 1.8, 1.3, '#4d6a3b', 1), bush(.649, 1, 1, '#5f8a3d', 2), bush(.929, 1.4, .5, '#4d6a3b', .6)],
  }],
]);
empty(472343507, 5926, 'a lawn with a trampoline, open from both sides (also 5294)', [1037.53, 779.86]);
empty(117567818, 5929, 'a fenced car park and trees; the aerial shows bare concrete', [1004.38, 1459.79]);

// ================================================= Left-overs of the earlier routes

empty(175448731, 713, 'the farmhouse of October 2013; the newer aerial shows a mown field, house and trees gone', [1422.49, 677.75]);
P = lot(469.74, 1715.38, 3.167, 235.39, 22.5);
picture(5644, 'Jackson Street', [484.54, 1739.09], [
  // White two-storey gable wing at the left with a one-storey wing beside it under brown shingles; tan siding and small sashes at the
  // back, four narrow sashes along the left side (4459).
  [464015287, {
    extra: { front: 3.167 }, storeys: 2, parts: [P(-6.9, -1.1, -5.7, 5, 5.1, 7.55, 'gable', 'v'), P(-1.14, 6.9, -5.7, 5.7, 2.7, 5.1, 'gable', 'u')], style: siding('#e9eae7', '#9b776a', trim),
    fit: { ...inside(P.raise(.4)) },
    add: [sash(.21, .85, null, .6, 1.35), sash(.21, .8, null, 3.55, 1.2), door(.587, white, .5), sash(.82, .9, null, .7, 1.2), stoop(.537, .638, 1.2, { concreteColour: '#b5b1a6' }),
      sash(.674, .55, null, 3.6, 1.2, 'back'), sash(.812, .8, null, 3.6, 1.2, 'back'), sash(.812, .8, null, 1, 1.15, 'back'), boards('back', 0, .579, 0, 2.3, '#cbb898'), sash(.391, 1, null, 1.1, 1.05, 'back'), sash(.188, .8, null, 1, 1.15, 'back'), man(.543, 'back', '#4a4340'),
      ...[.149, .386, .553, .781].map(v => sash(v, .7, null, 3.6, 1.2, 'left')), ...[.132, .386, .579].map(v => sash(v, .8, null, 1, 1.2, 'left'))],
    entryWalk: P.walk(1.2, 7.2),
  }, 4459],
]);
P = lot(1010.73, 2299.74, 6.2667, 229.93, 20);
picture(4532, '2nd St', [990.47, 2236.35], [
  // Blue steel shop with a white roof running far down on the right over a white lean-to: a big sliding door on a white track, a
  // six-light window, a white walk door, blue wainscot along the lean-to.
  [678886531, {
    extra: { workshop: null, height: 5, ridge: 6.9 }, parts: [P(-9.4, 3.3, -12.4, 12.4, 4.4, 6.9, 'gable', 'v', { ridgeAt: P.world(-2.8, 0), eaves: [4.4, 4.75] }), P(3.26, 9.4, -6.4, 12.3, 2.8, 4.7, 'shed', 'v', { eaves: [4.7, 2.8] })], style: steel('#42689c', '#eceeee', '#e6e8e8'), maxDistance: 72,
    fit: { ...inside(base(.08)), ...shop, streetDetails: [front(P, -9.4, 3.3, 12.42, (g, f) => { g.quad(f, .85, .05, 7.4, 4.5, .04, '#42689c', 'METAL'); g.box(f, .75, 4.5, 7.6, .16, .02, .12, '#eceeee', 'METAL'); for (const u of [.75, 4.5, 8.2]) g.quad(f, u, .05, .09, 4.5, .06, '#eceeee'); g.quad(f, .95, 1.05, 1.3, .75, .06, '#eceeee'); for (const u of [1.02, 1.44, 1.86]) g.quad(f, u, 1.12, .34, .6, .08, '#39424a', 'GLASS'); }),
      front(P, 3.32, 9.4, 12.32, (g, f) => g.face([f.p(0, 2.7, .03), f.p(f.L, 2.7, .03), f.p(0, 4.62, .03)], '#dcdcd6', 'METAL', f.n))] },
    add: [boards('front', .681, .766, 0, 1.05, '#dcdcd6', 'metal'), boards('front', .681, .999, 1.05, 2.7, '#dcdcd6', 'metal'), boards('right', .004, .758, 1.05, 2.7, '#dcdcd6', 'metal'), wainscot('front', .766, .999, 1.05, '#3f6597', 'metal'), wainscot('right', .004, .758, 1.05, '#3f6597', 'metal'), glass('front', .574, 1.5, 1.4, 1.2, trim, [3, 2]), glass('front', .495, .7, 2, .6, trim, [1, 1]), { ...man(.723, 'front', '#eceeee'), wallAt: P.world(4.2, 12.3) }, glass('front', .878, 1.2, 1.35, .95, trim, [2, 1]),
      ...[.117, .258, .5].map(v => glass('right', v, .9, 1.3, .8, trim, [1, 1])), glass('left', .661, 1, 1.4, .9, trim, [2, 1])],
  }, 5555],
]);
P = lot(-646.28, -2718.27, 3.1172, 251.82, 40);
picture(5679, 'Liv 228', [-637.74, -2674.43], [], [
  // Red-brick ranch under a grey hip roof, almost hidden by its maples; its east end is white above a basement garage (5507).
  [88060474, brick('#74483a', '#8a8a89', trim), { extra: { fit: { streetDetails: [side(P, 'right', 7.62, -5.15, 5.05, (g, f) => {
    g.quad(f, 0, -1, f.L, 3.85, .1, '#e3e3de', 'SIDING'); g.quad(f, 5.6, 0, 2.9, 2.2, .13, trim); g.quad(f, 5.7, 0, 2.7, 2.1, .15, '#eceeec', 'GARAGE'); for (let i = 0; i < 4; i++) g.quad(f, 5.84 + i * .64, 1.62, .5, .3, .17, '#39424a', 'GLASS');
  }, { near: undefined })] } } }, 5507],
]);
picture(5694, 'Milwaukee Avenue', [1631.14, 1473.14], [], [
  // Long low white outbuilding behind the yard, grey-brown roof.
  [2447700616, steel('#dfe3e5', '#94897f', '#e6e8e8'), { kind: 'shed', from: 'house' }],
]);
B = lot(-586, -2732.65, Math.PI, 250, 20);
// Brown board garage with a low tan steel roof beside the gravel drive (5506, 5507).
picture(5507, 'Liv 228', [-597.8, -2675.75], [], [
  [-2112160, { ...steelRoof(siding('#94653c', '#c3a888', '#7a4f30')), wall: 'wood' }, { extra: { fit: { streetDetails: [
    front(B, -2.5, 2.5, 5.45, (g, f) => { g.quad(f, 1.1, 0, 3.2, 2.2, .06, '#7a4f30', 'WOOD'); g.quad(f, 1.2, 0, 3, 2.1, .13, '#eceeec', 'GARAGE'); }, { near: undefined }),
    side(B, 'left', -2.5, -5.45, 5.45, (g, f) => { g.quad(f, 7.6, .05, .95, 2, .06, '#6b4a33', 'WOOD'); g.box(f, 8.9, 1.75, .14, .22, 0, .14, '#2f2f30'); })] } } }, 5506],
]);

// ================================================= Fairlane Drive and Jackson Street, styled by eye before these pictures

P = lot(-2395.83, 1610.98, -1.5908, 224.7, 17.25);
picture(5900, 'Fairlane Drive', [-2420.93, 1626.67], [
  // Long red-brick ranch under one charcoal hip roof: a grey stone wall set back behind a pale patio in the middle, a flush brick garage
  // at the right with a dark door under four white fan lights, small evergreens along the bedrooms, a white south end.
  [1860397487, {
    extra: { front: -1.5908 }, again: true, parts: [P(-12.2, 12.2, -5.5, 5.5, 3.1, 5.6, 'hip', 'u', roofed), ...rooms(P, 3.1, [-12.2, -3.3, -5.5, 5.5], [-3.34, 5.14, -5.5, 4.3], [5.1, 12.2, -5.5, 5.5])], style: brick('#985540', '#58595d', trim),
    fit: { ...inside(P.raise(.75, '#985540', 'brick')), streetDetails: [
      front(P, 5.1, 12.2, 5.52, (g, f) => { g.quad(f, 1.05, 0, 5.3, 2.32, .04, trim); g.quad(f, 1.2, 0, 5, 2.2, .06, '#3d3f43', 'GARAGE'); for (let i = 0; i < 4; i++) { g.quad(f, 1.3 + i * 1.22, 1.78, 1.12, .34, .08, trim); g.face([f.p(1.36 + i * 1.22, 1.83, .1), f.p(2.36 + i * 1.22, 1.83, .1), f.p(2.12 + i * 1.22, 2.04, .1), f.p(1.6 + i * 1.22, 2.04, .1)], '#39424a', 'GLASS', f.n); } g.box(f, .42, 1.6, .16, .32, 0, .16, '#2f2f30'); g.box(f, 6.6, 1.6, .16, .32, 0, .16, '#2f2f30'); }),
      front(P, -3.3, 5.1, 4.3, (g, f) => g.box(f, 0, 0, 8.4, .14, 0, 2.3, '#cbc7bd')), side(P, 'right', 12.24, -5.5, 5.5, (g, f) => { g.quad(f, 0, -.9, 11, 3.8, .02, '#e4e2da', 'SIDING'); g.quad(f, 2.6, .75, .75, 1.4, .05, trim); g.quad(f, 2.68, .83, .59, 1.24, .07, '#39424a', 'GLASS'); })] },
    add: [pair(.092, 1.9, 1.05, 1), sash(.205, .8, null, 1.05, 1), pair(.309, 1.9, 1.05, 1), boards('front', .365, .709, 0, 2.2, '#8e8983', 'stone'), door(.422, '#5a3a34', .7), sash(.523, 1.05, null, .95, 1), pair(.66, 1.3, .75, 1.2), { kind: 'lantern', u: .459, face: 'front', y: 1.7 },
      stoop(.389, .463, 1, { concreteColour: '#cbc7bd' }), drain(.361)],
    planting: [bush(.02, .75, 2, '#66812f', 1.2), bush(.066, 1.1, .9, '#6f8f3a', 1.3), bush(.131, .65, 1.8, '#7d8537', 1.2), bush(.205, .65, 1.6, '#8a7a3a', 1.2), bush(.258, 1, .8, '#5d8040', 1.4), bush(.311, .7, 1.8, '#7d8537', 1.2)],
    driveway: P.drive(8.7, 5.5, 5.6),
  }],
]);
P = lot(-2440.02, 1613.89, 1.5457, 226.72, 18.5);
picture(5901, 'Fairlane Drive', [-2420.93, 1626.67], [
  // White board-and-batten ranch with a pale grey hip roof: the garage wing comes forward at the left between white brick piers, a low
  // brick planter at its corner, a wide window bank, a wine-red storm door and two pairs of sashes over white brick along the wing.
  [2056470445, {
    extra: { front: 1.5457 }, again: true, parts: [P(-11.9, 12, -6.2, 3.7, 2.95, 5.3, 'hip', 'u'), P(-11.9, -4, -6.2, 6.2, 2.95, 4.95, 'hip', 'v', roofed), ...rooms(P, 2.95, [-11.9, -4, 3.66, 6.2])], style: siding('#eeece4', '#a5a7a9', trim),
    fit: { ...inside(P.raise(.12, '#efece5', 'brick')), streetDetails: [
      front(P, -4, 12, 3.74, (g, f) => { for (let u = .3; u < 16; u += .5) g.quad(f, u, u > 7.6 ? 1.1 : .1, .05, u > 7.6 ? 1.75 : 2.75, .02, '#dcd9cf'); }),
      front(P, -11.9, -4, 6.22, (g, f) => { for (let u = 1.6; u < 6.6; u += .42) g.quad(f, u, 2.38, .05, .5, .03, '#dcd9cf'); for (const u of [.55, 7.3]) disc(g, f, u, 1.75, .24, .03, '#d5d1c5'); g.box(f, .5, 1.68, .12, .26, .03, .12, '#6d5a3c'); }),
      front(P, -13, -11.9, 6.2, (g, f) => { g.box(f, 0, 0, 1.1, .72, -1.5, 1.5, '#efece5', 'BRICK', { back: true }); g.box(f, .12, .72, .86, .22, -1.35, 1.2, '#6b8f3c', 'PLAIN', { back: true }); })] },
    add: [boards('front', 0, .052, 0, 2.7, '#efece5', 'brick'), boards('front', .283, .331, 0, 2.7, '#efece5', 'brick'), overhead(.167, 5.3, 2.15, 'front', '#dde0e2'), triple(.458, 2.8, 1, 1.4), door(.628, '#6d2a33', .65), wainscot('front', .653, 1, .95, '#efece5'), pair(.743, 1.5, 1.1, 1.35), pair(.921, 1.5, 1.1, 1.35),
      sash(.879, .5, null, .9, 1.3, 'left'), drain(.004), fence([P.world(-12, 1.4), P.world(-14.6, 1.4)], 1.7, '#8d8577'), fence([P.world(12.1, 2.4), P.world(16.4, 2.4)], 1.6, '#8d8577')],
    planting: [bush(.707, 1.1, .6, '#4f6b34', .7), bush(.825, 1.2, .6, '#5d8040', .7), bush(.95, 1.2, .7, '#4f6b34', .7)],
  }],
]);
P = lot(-616.22, 1776.74, 6.3092, 228.26, 26.25);
picture(5908, 'Jackson Street', [-630.53, 1746.84], [
  // Dark red-brick ranch with a brown gable roof and a broad brick chimney: paired windows either side of a white storm door on a blue
  // step, three high lights at the right, a white lap west end; set back at the left a white-gabled garage with a dark door.
  [959093067, {
    extra: { front: 6.3092 }, again: true, parts: [P(-2.5, 10.5, -2.9, 6.3, 2.95, 4.9, 'gable', 'u'), P(-10.6, -5.2, -6.3, 2, 2.5, 3.85, 'gable', 'v'), P(-5.24, 1.6, -6.3, 1.9, 2.5, 3.8, 'gable', 'u', roofed), ...rooms(P, 2.5, [-5.24, -2.4, -6.3, 1.9], [-2.5, 1.6, -6.3, -2.86])], style: brick('#744a40', '#64544c', trim, { wall2: { material: 'siding', colour: '#e7e8e6', where: 'gables' } }),
    fit: { ...inside(P.raise(.5, '#744a40', 'brick')), streetDetails: [side(P, 'right', 10.53, -2.9, 6.3, (g, f) => { g.quad(f, 0, -.3, 9.2, 3.8, .02, '#e4e5e2', 'SIDING'); for (const u of [3.3, 8]) { g.quad(f, u - .42, 1.72, .84, 1.34, .04, trim); g.quad(f, u - .34, 1.8, .68, 1.18, .06, '#39424a', 'GLASS'); } }, { near: undefined }),
      front(P, -10.6, -5.2, 2.02, (g, f) => { g.quad(f, 1, 0, 3.7, 2.1, .04, '#a19c94'); g.quad(f, 1.1, 0, 3.5, 2, .06, '#2f3135', 'GARAGE'); })] },
    add: [pair(.457, 2, .95, 1.2), door(.559, white, .8), pair(.673, 1.9, .95, 1.2), three(.905, 2.7, 1.55, .65), stoop(.526, .597, 1.1, { concreteColour: '#4f86b5' }), P.chimney(-1.9, 1.5, 6.1, '#5f3e37', 1.7, .7), drain(.995)],
    planting: [bush(.454, 1.5, .55, '#4a6630', .9), bush(.625, 1.3, .8, '#4a6630', .9), bush(.749, 1.8, .45, '#5d7a45', .8), bush(.9, 2, .4, '#5d7a45', .8)],
    driveway: P.drive(-7.8, 2, 4.2),
  }],
]);
P = lot(-651.39, 1778.0, 6.2622, 227.07, 24);
picture(5909, 'Jackson Street', [-630.53, 1746.84], [
  // White duplex built into the bank: the upper floor hangs over the lower one, four shuttered sashes above, a garage door, two white
  // half-glass doors and two shuttered pairs below, a red-brown deck at the uphill end.
  [155122614, {
    extra: { front: 6.2622 }, again: true, storeys: 2, parts: [P(-7.9, 7.9, -4.7, 4.35, 4.2, 6.05, 'gable', 'u')], style: siding('#e6e6e2', '#8f8e8d', trim),
    fit: { ...inside(P.raise(-.7, '#d8d7d1', 'block')), streetDetails: [
      front(P, -7.9, 7.9, 4.37, (g, f) => { g.box(f, 0, 2.3, f.L, 2.65, 0, .36, '#e6e6e2', 'SIDING'); for (const u of [2.9, 6.55, 9.85, 13.4]) { for (const s of [-.68, .38]) g.quad(f, u + s, 3.4, .3, 1.25, .39, '#a3a19a'); g.quad(f, u - .4, 3.38, .8, 1.29, .38, trim); g.quad(f, u - .33, 3.45, .66, .55, .4, '#39424a', 'GLASS'); g.quad(f, u - .33, 4.05, .66, .55, .4, '#39424a', 'GLASS'); } }),
      side(P, 'left', -7.92, -4.4, .2, (g, f) => { g.box(f, 0, .95, 4.6, .16, 0, 1.8, '#6e2f2b', 'WOOD', { back: true }); g.box(f, 0, 1.11, 1.8, .95, 1.7, .08, '#6e2f2b', 'WOOD', { back: true }); g.box(f, 0, 1.11, .08, .95, 0, 1.8, '#6e2f2b', 'WOOD', { back: true }); g.box(f, 1.8, 1.96, 2.8, .1, 1.7, .08, '#6e2f2b', 'WOOD', { back: true });
        for (let u = 1.9; u < 4.6; u += .3) g.box(f, u, 1.11, .06, .85, 1.71, .05, '#6e2f2b', 'WOOD', { back: true }); g.box(f, 4.52, 1.11, .08, .95, 0, 1.8, '#6e2f2b', 'WOOD', { back: true }); g.quad(f, 3.1, 1.11, .96, 2.1, .03, trim); g.quad(f, 3.18, 1.13, .8, 2, .05, '#d9d8d2'); g.quad(f, 3.3, 1.95, .56, 1, .07, '#39424a', 'GLASS'); for (const u of [.05, 2.3, 4.45]) g.box(f, u, 0, .1, .95, 1.65, .1, '#6e2f2b', 'WOOD', { back: true }); })] },
    add: [overhead(.106, 2.5, 2), door(.239, white, .5), shut(pair(.382, 1.3, .85, 1.15), '#a3a19a'), shut(pair(.592, 1.3, .85, 1.15), '#a3a19a'), door(.731, white, .5), { kind: 'lantern', u: .281, face: 'front', y: 1.85 }, { kind: 'lantern', u: .69, face: 'front', y: 1.85 },
      shut(sash(.807, .75, null, 3.35, 1.25, 'left'), '#a3a19a'), sash(.254, .75, null, 3.35, 1.25, 'left'), { ...vent(.519, 5.6, 'left', .3, .5), shape: 'rect' }],
  }],
]);

// The map lacks this garage: outline from the aerial picture, checked against both street pictures.
const BROWN_GARAGE = { id: -2112160, kind: 'garage', name: '', height: 2.4, ridge: 3.3, roof: 'gable', storeys: 1, front: Math.PI, style: {},
  poly: [[-588.5, -2738.1], [-583.5, -2738.1], [-583.5, -2727.2], [-588.5, -2727.2]] };
const pass = photoPass({ name: 'Route 16 homes (round five)', homes, light, gone });
// Mapped as a house: the blue steel shop on Second Street. The corrected kind sets how far off a photo may stand.
const SHOP = 678886531;
export const dec21cRoute16Pass = { ...pass, fit(b) {
  if (b?.id !== SHOP || b.kind !== 'house') return pass.fit(b);
  const shop = { ...b, kind: 'industrial' }, fitted = pass.fit(shop);
  return fitted === shop ? b : fitted;
}, finish(course) {
  pass.finish(course);
  const has = id => course.buildings?.some(b => b?.id === id);
  if (has(88530607) && !has(BROWN_GARAGE.id)) course.buildings.push(pass.fit(BROWN_GARAGE));
} };
