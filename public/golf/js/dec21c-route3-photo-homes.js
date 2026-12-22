// Round five: buildings along capture route 3, matched to the December 2026 street pictures, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, stack, shrub, wainscot, frame,
  at, sash, door, drain, porch, bush, fence, triple as kitTriple, glass as kitGlass } from './photo-kit.js';
import { sections } from './photo-kit.js';

const homes = [], light = [], gone = [];
const white = '#eeeeea', trim = '#f2f2ee';
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: { ...plain, ...style } }]);
}
const none = { type: 'none', doors: 0 };
const plain = { garage: none, shutters: null, chimney: 'none', porch: 'none', dormers: { count: 0, style: 'gable' } };
// Several sashes under one casing: wide middle light, or equal lights.
const triple = (u, w, y = .9, h = 1.35, face = 'front') => ({ kind: 'window', u, w, face, y, h, style: 'picture-group' });
const pair = (u, w, y = .9, h = 1.3, face = 'front') => ({ ...sash(u, w, null, y, h, face), layout: 'double-vertical' });
const three = (u, w, y = .9, h = 1.3, face = 'front') => ({ ...sash(u, w, null, y, h, face), layout: 'triple-vertical' });
const shut = (window, shutters) => ({ ...window, shutters });
const framed = (window, colour) => ({ ...window, frame: colour });
// The front porch under the main roof.
const under = (u0, u1, depth, columns, options) =>
  ({ kind: 'porch', face: 'front', roof: 'main', u0, u1, depth, columns, surveyedSupports: true, colour: trim, ...options });
const mainPorch = style => ({ ...style, porch: 'full' });
// A small gable over the entry, tied into the main eave.
const peak = (u0, u1, roofRise = .9, depth = .35, options) =>
  ({ kind: 'porch', roof: 'gable', roofOnly: true, u0, u1, depth, roofRise, gableSiding: true, ...options });
const stoop = (u0, u1, depth = 1.1, options) => porch(u0, u1, depth, 'none', 0, options);
const boards = (face, u0, u1, y0, y1, colour, material = 'siding', options) =>
  ({ kind: 'cladding', face, u0, u1, y0, y1, colour, material, ...options });
const dormer = (u, w, style = 'gable', options) => ({ kind: 'dormer', face: 'front', u, w, style, ...options });
const glass = (face, u, w, y, h, frame = '#e9e8e2', panes = [1, 1]) => ({ kind: 'window', face, u, w, y, h, style: 'picture', panes, frame });
const inside = fit => ({ ...fit, outlineWalls: false });
const fences = (points, height, colour, finish) => points.slice(1).map((p, i) => fence([points[i], p], height, colour, finish));
// Wrought-iron porch: thin posts and open rails in one colour.
const iron = (colour = '#2b2b2e') => ({ postWidth: .1, postTrim: false, postColour: colour, colour, railPattern: 'open', surveyedSupports: true });
// A building's own frame (photo-kit frame) with its mapped ground level and the road edge in front of it:
// raise() sets the floor above the ground; walk() and drive() run straight out to the road from u, v.
function lot(cx, cz, F, datum, ground, road) {
  const section = frame(cx, cz, F, datum), world = at(cx, cz, F);
  const part = (...args) => ({ ...section(...args), heading: 'compass' });
  const strip = (width, material, end) => (u, v, w = width, to = road - end, u1 = u) =>
    ({ path: [[u, v], [(u + u1) / 2, (v + to) / 2], [u1, to]].map(p => world(...p)), widths: [w, w, w], material });
  return Object.assign(part, { world, raise: (h, colour, material) => ({ ...base(h, colour, material), floor: +(ground + h).toFixed(2) }),
    outline: (...points) => ({ poly: points.map(p => world(...p)) }), chimney: (u, v, height, ...rest) => stack(world(u, v), datum, height, ...rest),
    walk: strip(1.1, 'concrete', .3), drive: strip(3.2, 'concrete', 0), gravel: strip(3, 'gravel', 0) });
}
let P, Q, S;

// ================================================= West 3rd Street

P = lot(-830.04, 2138.37, 3.123, 231.351, 231.34, 35);
picture(4861, '3rd Street', [-806.18, 2177.2], [
  // Tan bungalow with white bargeboards: broad street gable, a lower gable at the left
  // and a gabled porch on white posts, white rails over a grey skirt, steps at the right.
  [741756606, {
    parts: [P(-6, 6, -10.1, 3.3, 3.7, 6.9, 'gable', 'v'), P(-6, 4.1, 3.3, 8, 3.7, 6.4, 'gable', 'v')],
    style: siding('#cdbd9a', '#9c8777', trim), fit: inside(P.raise(.8, '#b9b4a8')), driveway: P.drive(8, 0, 3.4),
    add: [sash(.12, 1, null, .6, 1.5), door(.62, '#e8e4d8', .3), pair(.42, 1.6, .7, 1.4), vent(.36, 3.8, 'front', .45, .6, '#6d655c'),
      porch(.16, .68, 2.2, 'gable', 3, { roofRise: 1.5, colour: trim, postWidth: .28, gableFill: true, gableColour: '#cdbd9a', gableMaterial: 'siding', railing: [0, .82], stepSide: 'right', deckColour: '#a9a49a', skirtColour: '#9fa3a6' }),
      ...lights('right', [.2, .5, .8]), P.chimney(2.5, -3, 7.2, '#8f8276')],
    planting: [bush(.1, 1.3, .7, '#8f5a5a', 1), bush(.3, 1.2, .6, '#5f7f38', 2.8)],
  }],
], [
  // Red brick house, grey hip roof, brick chimney at the south end over the glazed sunroom.
  [987872403, { wall: 'brick', wallColour: '#9a5c4b', roofColour: '#92979a', trim, chimney: 'brick', chimneySide: 'left', windows: 'picture' }, { parts: sections(-0.0088, 230.97, [-788.49, 2130.02, 22.3, 12.6, 2.8, 4.9, 'hip'], [-789.1, 2140.07, 9, 6.2, 2.8, 4.4, 'hip']), fit: { ...base(.3, '#8f6052', 'brick'), roofOutline: [[-782.05, 2141.07], [-782.28, 2118.77], [-794.68, 2118.9], [-794.56, 2130.9], [-797.18, 2130.93], [-797.11, 2137.33], [-794.72, 2137.3], [-794.68, 2141.31], [-792.16, 2141.29], [-792.12, 2144.6], [-785.92, 2144.54], [-785.95, 2141.11]] },
    add: [porch(.13, .66, 1.7, 'main', 4, { surveyedSupports: true, colour: '#eeeeea', postWidth: .3, eave: 2.8, datum: 230.97, stepAt: .5 }), kitTriple(.27, 2, .75, 1.4), door(.44, '#eeeeea', .4), sash(.58, 1, null, .85, 1.3), overhead(.83, 3.6, 2.1, 'front', '#eeeeea'), sash(.19, .95, null, 1.35, .7, 'right'), sash(.36, .95, null, 1.35, .7, 'right'), sash(.7, 1, null, 1, 1.2, 'right'), ...[.4, .498, .596, .694].map(u => kitGlass('left', u, 1.42, 1, 1.5, '#ecebe4', [4, 4])), kitGlass('back', .93, 2.3, 1, 1.5, '#ecebe4', [6, 4]), ...lights('back', [.12, .3, .62, .78], 1, 1, 1.2), door(.45, '#eeeeea', .4, 'back'), stack([-788.68, 2141.97], 230.97, 5.9, '#8c4f42', 1.15, .7)],
    outline: [[-783.75, 2141.08], [-783.89, 2127.54], [-782.19, 2127.52], [-782.28, 2118.77], [-794.68, 2118.9], [-794.56, 2130.9], [-797.18, 2130.93], [-797.11, 2137.33], [-794.72, 2137.3], [-794.68, 2141.31], [-792.16, 2141.29], [-792.12, 2144.6], [-785.92, 2144.54], [-785.95, 2141.11]] }],
]);

P = lot(-792.48, 2196.14, 6.265, 229.449, 229.52, 16.25);
picture(4862, '3rd Street', [-806.18, 2177.2], [
  // Blue lap-sided Cape under grey shingles: two gabled dormers, dark carved
  // shutters, a small gabled entry on wrought-iron posts and a brick chimney.
  [875220105, {
    storeys: 1.5, parts: [P(-4.7, 4.7, -3.6, 3.6, 3, 6.8, 'gable', 'u')],
    style: { ...siding('#7ba3cf', '#90939a', trim), form: 'one-and-half' }, fit: P.raise(.55, '#a9a49b'), entryWalk: P.walk(1.6, 5.4),
    add: [shut(sash(.12, 1, null, .75, 1.15), '#2f3540'), shut(triple(.41, 1.9, .65, 1.3), '#2f3540'), door(.74, white, .75), shut(pair(.88, 1.4, .65, 1.35), '#2f3540'),
      dormer(.24, 2, 'gable', { wallHeight: 1.6, rise: .8 }), dormer(.78, 2, 'gable', { wallHeight: 1.6, rise: .8 }),
      porch(.55, .8, 1.5, 'gable', 2, { ...iron(), colour: trim, roofRise: .5, eave: 2.95, datum: 229.449, gableFill: true, gableColour: '#7ba3cf', gableMaterial: 'siding', railing: [0, .3] }),
      sash(.16, .8, null, .65, 1.35, 'right'), sash(.52, .7, null, .95, .95, 'right'), sash(.85, .8, null, .65, 1.35, 'right'), gableLight(.52, .75, 3.3, 1.35, 'right'), drain(.99),
      P.chimney(.2, -.9, 7.4, '#8a5548', .9, .6)],
    planting: [bush(.12, 2.2, .9, '#4c6630', 1.1), bush(.38, 2, .9, '#4c6630', 1.2), bush(.86, 2.4, 1, '#4c6630', 1.1), bush(.97, 1, 1.3, '#54703a', 1.2)],
  }],
], [
  // Long grey-green steel-sided building under a pale ribbed roof, white windows.
  [1023533902, { wall: 'wood', wallColour: '#7c8984', roofColour: '#aeaaac', roofMaterial: 'metal', trim, frontWindows: 6 }],
]);

P = lot(-820.9, 2217.8, 6.265, 230.117, 230.15, 37.25);
picture(4863, '3rd Street', [-806.18, 2177.2], [
  // Dark green ranch under pale shingles: a wide front gable split by a big
  // brick chimney, cream shutters, a lattice-posted entry and tall flower beds.
  [633306544, {
    parts: [P(-11.1, 11.1, -3, 5.3, 2.6, 4.5, 'gable', 'u'), P(-3.9, 2.9, .5, 5.5, 2.6, 4.4, 'gable', 'v')],
    style: siding('#46595a', '#8f8c86', trim), fit: base(.3),
    add: [...[.07, .225, .37].map(u => sash(u, 1.05, '#c9c0aa', .8, 1.15)), shut(sash(.56, 1.05, null, .8, 1.15), '#c9c0aa'), man(.67, 'front', '#6a4a35'), shut(sash(.77, .95, null, .8, 1.05), '#c9c0aa'), sash(.91, 1.05, '#c9c0aa', .8, 1.15),
      { kind: 'chimney', at: 'front', u: .475, w: 1.25, d: .7, height: 5.3, datum: 230.117, material: 'brick', colour: '#75463a', capColour: '#5b4f49' },
      porch(.625, .72, 1.3, 'shed', 2, { colour: trim, postWidth: .16, roofRise: .3 })],
    planting: [.05, .12, .19, .26, .33, .4].map(u => bush(u, 1.6, 1.15, '#8a8a4c', 1.2)).concat([.76, .84, .92].map(u => bush(u, 1.5, .8, '#6c8440', 1.2))),
  }],
]);

// ================================================= Webster Street

P = lot(-107.53, 1620.03, 3.142, 235.129, 235.1, 20.75); Q = lot(-122.86, 1621.95, 3.142, 234.739, 234.81, 19);
picture(4864, 'Webster Street', [-104.41, 1644.68], [
  // Tall white asbestos-shingled house: narrow street gable with one wide triple
  // window, and a lower hipped wing at the right behind a shed-roofed porch.
  [674701777, {
    storeys: 2, extra: P.outline([-2.3, 7.6], [6, 7.5], [5.7, -7.6], [-3, -7.5]),
    parts: [P(-2.7, 2.6, -7.5, 7.6, 5.4, 8.1, 'gable', 'v'), P(2.6, 5.9, -7.5, 5.9, 5.3, 6.6, 'hip', 'v')],
    style: siding(white, '#3e4147', trim), fit: inside(P.raise(.35, '#8a8276', 'stone')), entryWalk: P.walk(4.1, 7.7, 1.5),
    add: [triple(.29, 2.2, .65, 1.8), sash(.29, .85, null, 4, .95), sash(.75, .7, null, 4, .8), door(.88, white, .8),
      porch(.61, 1, 1.6, 'shed', 2, { colour: trim, postWidth: .14, roofRise: .5 })],
  }],
  // White hipped bungalow on a high dark-brick base: the roof carries over a deep
  // porch on heavy blotched-brick piers, white boarded rails over openwork, red brick steps.
  [373189011, {
    parts: [Q(-5.8, 5.8, -9.2, 9.2, 4.2, 7.3, 'hip', 'v')],
    style: mainPorch(siding(white, '#8f7e74', trim)), fit: inside(Q.raise(1.15, '#7d6c63', 'brick')), entryWalk: Q.walk(1.9, 11.5, 1.6),
    add: [under(0, 1, 2.8, 3, { postColour: '#6f5a50', postWidth: .5, postTrim: false, railing: true, solidRail: true, stepAt: .72, treadWidth: 2, concreteColour: '#8f6456', stepMaterial: 'brick', skirt: 'lattice', skirtColour: '#77665d',
        postBase: { colour: '#6f5a50', material: 'brick', width: .75, height: .95, toGrade: true } }),
      sash(.24, .95, null, .7, 1.5), door(.5, '#dfe0dc', .5), sash(.72, .95, null, .7, 1.5), ...lights('right', [.14, .4, .47, .72], .85, .8, 1.35), Q.chimney(3.5, -4, 7, '#9a5a45', .6, .6)],
  }],
]);

// The front stands on Webster Street, not on Monroe Street round the corner.
P = lot(-103.09, 1667.9, 6.269, 235.61, 235.55, 18.5);
picture(4866, 'Webster Street', [-104.41, 1644.68], [
  // White two-storey duplex with a full-width gallery on both floors: brown brick
  // piers on white-painted bases below, solid boarded rails above, right bay screened.
  [25640000, {
    storeys: 2, extra: { front: 6.269, ...P.outline([5.7, 8.5], [-3.2, 8.1], [-2.6, -8.4], [6.3, -8]) },
    parts: [P(-2.9, 6, -8.4, 8.2, 6.3, 7.6, 'hip', 'v')],
    style: mainPorch(siding(white, '#8b8983', trim)), fit: inside(P.raise(1, '#e6e5df', 'brick')), entryWalk: P.walk(5, 9.5, 1.5), driveway: P.gravel(-8.4, -4, 4),
    add: [porch(.024, .976, 2.6, 'flat', 4, { eave: 3.9, datum: 235.61, colour: trim, postColour: '#74412f', postWidth: .5, postTrim: false, postBase: { colour: '#e9e8e2', material: 'brick', width: .75, height: .8, toGrade: true }, railing: [.33, .67], solidRail: true, skirt: 'lattice', skirtColour: trim, deckColour: '#8d877c' }),
      under(.024, .976, 2.6, 4, { postWidth: .24, postTrim: false, treadWidth: .2 }), { kind: 'balcony', face: 'front', u0: .024, u1: .976, y: 3.15, depth: 2.6, railing: [0, 1], solidRail: true, colour: trim, deckColour: '#cfcdc6' },
      door(.17, white, .75), shut(three(.5, 2.1, .55, 1.5), '#2a2b2e'), door(.86, white, .75), pair(.22, 1.2, 3.9, 1.1), sash(.5, .85, null, 3.95, 1),
      glass('front', .82, 2.6, 4, 1.15, trim, [3, 1]), P.chimney(-1, 2, 8, '#8a6a50', .6, .5)],
  }, 4865],
], [
  // Weathered white clapboard house, brown shingles, porch on heavy piers wrapped round the front.
  [548145896, { wall: 'siding', wallColour: '#e6e5e0', roofColour: '#8b7d78', trim, porch: 'full', porchPosts: '#8d8177', chimney: 'brick', chimneySide: 'centre' }, {}, 4679],
]);

picture(4865, 'Webster Street', [-104.41, 1644.68], [], [
  // Dark red brick house under low grey shingles behind the big tree, white sashes and porch posts.
  [829348259, { wall: 'brick', wallColour: '#79493f', roofColour: '#83827c', trim, porch: 'full', porchPosts: trim, frontWindows: 4 }],
]);

// ================================================= West Calhoun Street

P = lot(-571.26, 1576.18, 6.258, 230.416, 230.55, 18.25); Q = lot(-584.72, 1572.87, 6.258, 230.168, 230.2, 14.75);
picture(4867, 'West Calhoun Street', [-601.75, 1553.32], [
  // Charcoal cottage, brown shingles, white-posted porch over a white deck edge.
  [957432519, {
    parts: [P(-4.9, 4.3, .4, 7, 2.9, 5, 'gable', 'u'), P(-2.8, 4.7, -7.2, .4, 2.8, 4.6, 'gable', 'v')],
    style: siding('#555962', '#9b8577', trim), fit: base(.45, '#6d6a66'),
    add: [sash(.11, .9, null, .7, 1.35), sash(.32, .8, null, .7, 1.35), door(.53, white, .7), sash(.79, 1, null, .75, 1.35), porch(0, .68, 1.7, 'shed', 3, { colour: trim, postWidth: .16, roofRise: .5, deckColour: '#e4e3dd' }), ...lights('right', [.25, .7], .8)],
    planting: [bush(.93, 2, 1.8, '#4f7331', 1.4)],
  }, 4545],
  // White lap-sided cottage under near-black shingles: a run of sashes, a dark
  // storm door beneath a bracketed hood, one shaded pair, and a lean-to garage at the right.
  [1052869055, {
    parts: [Q(-4.9, 4.8, -3.8, 3.8, 2.95, 5.1, 'gable', 'u'), Q(4.8, 7.4, -3.6, 1.8, 2.3, 2.5, 'flat', 'u', { annex: true })],
    style: siding(white, '#3b3e45', trim), fit: base(.35), driveway: Q.drive(-6.5, 4, 3),
    add: [three(.15, 2.7, 1.1, .95), man(.387, 'front', '#33353a'), pair(.655, 1.3, .95, 1.15), overhead(.89, 2, 1.8), porch(.26, .49, 1, 'shed', 0, { eave: 2.65, datum: 230.168, roofRise: .25, colour: trim })],
    planting: [bush(.02, 1.6, 1.6, '#4f7331', 1.4)],
  }, 4545],
]);

P = lot(-618.06, 1575.16, 6.258, 229.179, 229.4, 16.25);
picture(4868, 'West Calhoun Street', [-601.75, 1553.32], [
  // White lap-sided house under ribbed grey steel: picture window, boarded-in
  // entry in the corner, and a street gable at the right with one sash and a louvre.
  [67840712, {
    parts: [P(-5.2, 0, -6, 3.3, 3.5, 6, 'gable', 'u'), P(-.1, 5.2, -6, 6.2, 3.4, 6, 'gable', 'v')],
    style: steelRoof(siding(white, '#6b6f76', trim), .3), fit: base(.4), entryWalk: P.walk(-.8, 5.5), driveway: P.drive(-7.6, 0, 4),
    add: [triple(.23, 2.5, .85, 1.35), man(.43, 'front', '#8b827c'), sash(.77, .9, null, 1, 1.35), vent(.77, 4.3, 'front', .36, .5), stoop(.34, .5, 1.4), ...lights('left', [.3, .72], .75)],
    planting: [bush(.62, 1.5, 1.2, '#54703a', 1.1), bush(.75, 1.9, 1.4, '#4c6630', 1.2), bush(.88, 1.5, 1.2, '#54703a', 1.1)],
  }],
], [
  // Cream cottage, dark roof, gabled entry and black shutters.
  [733859985, { wall: 'siding', wallColour: '#e3ddc9', roofColour: '#6f7277', trim, shutters: '#3a3b40', frontGable: true, frontWindows: 2, doorPos: 'centre' }],
]);

// ================================================= Edgewood Drive

P = lot(-698.94, 1295.84, 4.694, 233.39, 233.27, 10.75);
picture(4869, 'Edgewood Drive', [-714.91, 1320.61], [
  // White wide-lap cottage: gabled main house, grey shingles carried down over a low addition on the south side.
  [265336319, {
    parts: sections(3.1232, 233.49, [-700.06, 1294.6, 8.4, 4.7, 3.3, 5.45], [-697.64, 1295.66, 10.6, 4.1, 2.8, 5.4, 'gable', 'd'], [-700.66, 1299.96, 2.5, 3.3, 2.6, 3.5, 'hip', 'd']),
    style: siding(white, '#8b8b8e', trim), fit: base(.5), driveway: P.gravel(-7, 0, 3.4),
    add: [sash(.08, .7, null, .8, 1.35), sash(.32, .75, null, .9, 1.05), door(.6, white, .6), stoop(.52, .68, 1.2, { colour: '#7d4a35', deckColour: '#7d4a35', railing: [0, .5], railPattern: 'open' }), sash(.86, .8, null, .7, 1.2),
      sash(.25, .8, null, .8, 1.2, 'right'), sash(.6, .7, null, .9, .95, 'right'), sash(.88, .6, null, 1, .8, 'right')],
    planting: [bush(.8, 1.7, 1.9, '#7d9950', 1.2)],
  }],
]);

P = lot(-703.14, 1327.28, 4.694, 232.6, 232.6, 6); Q = lot(-696.58, 1345.24, 4.606, 232.411, 232.45, 11.75);
picture(4870, 'Edgewood Drive', [-714.91, 1320.61], [
  // White ribbed-steel garage, two taupe panelled doors under a shallow gable.
  [398481014, {
    kind: 'garage', from: 'shed', parts: [P(-3.8, 3.8, -2.4, 2.3, 2.5, 3.5, 'gable', 'v')],
    style: { ...steelRoof(siding('#f0f0ed', '#e6e6e2', trim)), wall: 'wood' }, fit: { ...base(.08), blankFaces: ['left', 'right', 'back'] }, driveway: P.drive(0, 2.3, 7),
    add: [overhead(.24, 2.9, 1.95, 'front', '#c9b79c', { panels: [1, 6] }), overhead(.68, 2.9, 1.95, 'front', '#c9b79c', { panels: [1, 6] })],
  }],
  // White vinyl ranch, brown hip roof; side entry with a fan-lit door over a low
  // timber deck, and a great clipped yew ball at the street corner.
  [934776134, {
    style: siding(white, '#93837a', trim), fit: base(.35),
    add: [{ ...door(.44, '#e6e5df', 1.2, 'left') }, porch(.12, .6, 2.4, 'none', 0, { face: 'left', deckColour: '#b3aea3' }), sash(.86, .8, null, .9, 1.2, 'left'), pair(.25, 1.6, .85, 1.3), door(.52, white, .5), pair(.8, 1.6, .85, 1.3), stoop(.45, .6, 1.2)],
    planting: [bush(.42, 4.2, 3.9, '#5a5a2c', 3.4)],
  }],
]);

picture(4871, 'Edgewood Drive', [-714.91, 1320.61], [], [
  // Barn-red house, brown shingles, dark band under the gable, behind its matching garage.
  [451442844, { wall: 'siding', wallColour: '#8d4a40', wall2: { where: 'gables', material: 'siding', colour: '#4b4845' }, roofColour: '#9c8475', trim: '#e6e2d8' }],
]);

P = lot(-735.9, 1306.87, 1.552, 233.2, 233.2, 19.75);
picture(4872, 'Edgewood Drive', [-714.91, 1320.61], [
  // White vinyl house, slate hip roof, black shutters; recessed entry with a
  // long white-railed ramp, and a flat-roofed garage at the right.
  [153886721, {
    parts: [P(-5.7, 1.6, .8, 7.2, 2.95, 4.2, 'hip', 'u'), P(-3.1, 5.4, -7.2, .8, 2.95, 4.3, 'hip', 'v'), P(1.6, 5.5, .8, 7.1, 2.75, 2.9, 'flat', 'u')],
    style: siding('#efede4', '#666a75', trim), fit: base(.4), driveway: P.drive(3.7, 7.2, 3.4),
    add: [shut(pair(.06, 1.2, .85, 1.3), '#2b2c30'), door(.25, '#33343a', .5), shut(three(.49, 1.7, .85, 1.35), '#2b2c30'), overhead(.82, 2.5, 2, 'front', '#efefeb'), { kind: 'lantern', u: .16, face: 'front', y: 1.75 },
      porch(.18, .36, 1.5, 'none', 1, { postAt: .1, colour: trim, postWidth: .14, surveyedSupports: true, railing: [0, .8], ramp: { side: 'right', length: 5, width: 1.15 } })],
    planting: [bush(.04, 1.6, .7, '#4c6630', 1.1), bush(-.02, 2.6, 2.3, '#6d8a45', 3.8), bush(.66, 1.2, .9, '#7f7440', 2)],
  }],
]);

P = lot(-804.03, 1592.57, 6.255, 228.411, 228.41, 29.25);
picture(4874, 'West Calhoun Street', [-812.17, 1559.31], [
  // Old two-bay garage under pale shingles, ivy down the gable: one open bay, one white door with a row of lights.
  [280982798, {
    parts: [P(-3.5, 3.4, -3.2, 3.2, 2.7, 4.9, 'gable', 'v')], style: { ...siding(white, '#a29d95', trim), details: ['garage-windows'] }, fit: { ...base(.1), blankFaces: ['left', 'right', 'back'] },
    add: [overhead(.24, 2.6, 1.95, 'front', '#26292a', { openDepth: 4 }), overhead(.72, 2.7, 1.95, 'front', '#efeeea'), boards('front', 0, .52, 2.15, 2.7, '#4a6a30', 'stucco', { projection: .1 })],
    planting: [bush(.02, 1.4, 2.3, '#4a6a30', .5)],
  }, 4875],
], [
  // White two-storey house behind the maples, black shutters.
  [685087861, { wall: 'siding', wallColour: white, roofColour: '#8d8b86', trim, shutters: '#2b2c30', porch: 'stoop', form: 'two-storey' }, { storeys: 2,
    parts: sections(-.0198, 228.74, [-793.41, 1579.18, 9.4, 8.5, 4.6, 7], [-788.61, 1581.88, 10.2, 7.4, 3.4, 6.1, 'gable', 'd'], [-789.04, 1590.09, 7, 8.4, 2.7, 3.9]) }],
]);

P = lot(-823.57, 1584.61, 6.255, 229.143, 229.19, 20.75);
picture(4875, 'West Calhoun Street', [-812.17, 1559.31], [
  // Blue-grey bungalow: a broad glazed front room on a dark red brick base,
  // entry steps at the side and a taller gable with two small lights behind.
  [85854649, {
    storeys: 1.5, parts: [P(-4.9, 4.9, -7, 3.6, 4.7, 7.4, 'gable', 'v'), P(-4.9, 4.9, 3.6, 9.1, 3.3, 5.6, 'gable', 'v')],
    style: siding('#93a5b5', '#9b9790', trim), fit: inside(P.raise(.35, '#7b4a44', 'brick')),
    add: [wainscot('front', 0, 1, 1.15, '#7b4a44'), wainscot('left', .4, 1, 1.15, '#7b4a44'), three(.17, 1.7, 1.2, 1.3), three(.39, 1.7, 1.2, 1.3), three(.61, 1.7, 1.2, 1.3), three(.83, 1.7, 1.2, 1.3),
      { ...man(.76, 'left', '#59463c') }, porch(.67, .9, 1.7, 'shed', 2, { face: 'left', colour: trim, postWidth: .16, roofRise: .5, concreteColour: '#8a5a4d' }), sash(.3, .9, null, .9, 1.3, 'left'),
      P.chimney(-3.9, -4.5, 7.4, '#7b4a44', .6, .6)],
    planting: [bush(-.14, 2.2, .4, '#8a3a34', 1.6)],
  }],
]);

P = lot(-822.58, 1539.2, 3.113, 230.3, 230.16, 17.25);
picture(4876, 'West Calhoun Street', [-812.17, 1559.31], [
  // White vinyl house in three steps: a window and a grey door at the left, a gabled
  // wing with a wide pair, then a long low part with two brown-framed pairs.
  [795496242, {
    extra: P.outline([8, 4.2], [-7, 4.2], [-7, -4], [8, -4]), parts: [P(-7, -.8, -4, 3.1, 3.2, 4.8, 'gable', 'u'), P(-.8, 8, -4, 3.1, 3.2, 4.8, 'gable', 'u'), P(-3, 1.4, -1, 4.2, 3.2, 4.7, 'gable', 'v')],
    style: siding(white, '#8f867c', trim), fit: inside(P.raise(.65, '#dedfdc', 'block')), driveway: P.drive(6, 3.2, 4),
    add: [pair(.085, 1.3, .85, 1.3), man(.215, 'front', '#77777a'), stoop(.17, .262, 1.2, { concreteColour: '#8a6a58' }), pair(.41, 1.9, .85, 1.35), framed(pair(.67, 1.4, .7, 1.25), '#6d5648'), framed(pair(.87, 1.4, .7, 1.25), '#6d5648'), sash(.4, .8, null, .8, 1.2, 'left')],
    planting: [.6, .7, .8].map(u => bush(u, 1.6, .6, '#4c6630', 1.2)),
  }],
], [
  // Red brick house with pale siding above and in the gables, brown shingles, white garage door.
  [981524916, { wall: 'brick', wallColour: '#8f594a', wall2: { where: 'gables', material: 'siding', colour: '#a9afb3' }, roofColour: '#8c8279', trim, garage: { type: 'attached', doors: 1, wide: false, side: 'right', faces: 'street', colour: '#efefec' }, porch: 'stoop' }],
]);

// ================================================= Mansur Street

P = lot(-150.88, 2099.07, 4.696, 232.198, 232.25, 17.5);
picture(4877, 'Mansur Street', [-171.74, 2123.94], [
  // Weathered blue-grey clapboard cottage under dark shingles: steep side gable
  // with one tall white sash and a small light, timber-posted porch across the front.
  [114109403, {
    parts: [P(-4.5, 4.6, 1.2, 6.8, 3.1, 5.6, 'gable', 'u'), P(-4.5, 4.4, -6.8, 1.2, 2.8, 4.7, 'hip', 'v')],
    style: siding('#94a0a8', '#6a6b72', trim), fit: base(.4, '#7f7b74', 'stone'),
    add: [sash(.18, .9, null, .6, 1.6), door(.47, '#7d868c', .7), sash(.76, .9, null, .6, 1.6), porch(0, 1, 1.9, 'shed', 3, { postColour: '#9a7a52', colour: '#9a7a52', postWidth: .14, roofRise: .6, deckColour: '#8a7a66' }),
      { ...sash(.21, .85, null, .6, 1.8, 'right') }, gableLight(.21, .65, 3.3, .75, 'right'), sash(.7, .7, null, .9, 1.1, 'right')],
  }],
]);

P = lot(-195.06, 2134.17, 1.555, 230.974, 230.97, 20.5); Q = lot(-194.28, 2125.24, 1.555, 230.959, 230.94, 19.5); S = lot(-194.79, 2115.82, 1.555, 231.131, 231.27, 20);
picture(4878, 'Mansur Street', [-171.74, 2123.94], [
  // Flagstone-veneered bungalow, ochre and rust, brown brick round the windows,
  // slate shingles with a bracketed cross gable above.
  [141939873, {
    parts: [P(-5.6, 5.5, .6, 7.3, 3.2, 5.9, 'gable', 'u'), P(-5.6, 5.5, -7.3, .6, 3.1, 5.7, 'gable', 'v')],
    style: { ...siding('#b79a6e', '#7b7a80', trim), wall: 'stone', storeys: 1.5 }, fit: base(.5, '#8d8478', 'stone'), entryWalk: P.walk(-2, 9),
    add: [{ ...pair(.68, 1.6, .65, 1.45), casingColour: '#6f4f47' }, door(.32, '#6b4a3a', .4), stoop(.24, .4, 1.3), { ...pair(.12, 1.5, .65, 1.45), casingColour: '#6f4f47' }, { ...sash(.22, .9, null, .65, 1.45, 'right'), casingColour: '#6f4f47' }, sash(.6, .8, null, .7, 1.3, 'right'),
      dormer(.5, 3, 'gable', { wallHeight: .7, rise: 1 }), drain(.96)],
    planting: [bush(.52, 2, .9, '#5d6440', 1.1), shrub(.1, 1.2, 1.7, 'right', '#5f7f38')],
  }],
  // Two-car garage beside it: white wide-lap, slate-blue panelled door, coach lamps.
  [586826159, {
    kind: 'garage', from: 'house', style: siding(white, '#9c958c', trim), fit: { ...base(.08), blankFaces: ['left', 'right', 'back'] }, driveway: Q.gravel(0, 6.3, 4.6),
    add: [overhead(.5, 3.5, 2.15, 'front', '#575868'), ...[.09, .91].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.75 }))],
  }],
  // White lap-sided cottage with a high wall over the entry: brown board shutters,
  // dark door under a small hipped porch on stained posts, dark skirting.
  [399768760, {
    extra: S.outline([-5.8, 6.8], [5.5, 6.6], [5.7, -1.7], [1.3, -1.9], [1.5, -6.9], [-5.3, -7.2]), parts: [S(-5.7, 5.6, -1.8, 6.7, 4.2, 6.4, 'gable', 'u'), S(-5.5, 1.4, -7, -1.8, 3.7, 5.6, 'gable', 'v')],
    style: siding(white, '#86827f', trim), fit: S.raise(.85, '#4a4a4c'), entryWalk: S.walk(.8, 9.2),
    add: [shut(sash(.21, .9, null, .5, 1.75), '#87503c'), { ...door(.54, '#33363d', 1.2) }, shut(sash(.85, .9, null, .5, 1.75), '#87503c'), { kind: 'lantern', u: .46, face: 'front', y: 1.7 },
      porch(.37, .8, 2, 'shed', 3, { postColour: '#7d4c36', colour: '#e6e4dc', postWidth: .2, roofRise: .45, hipped: true, roofColour: '#5f5e61', eave: 3.45, datum: 231.131, railing: [0, .16], stepAt: .42, treadWidth: 1.9, concreteColour: '#5b5a5a' }),
      sash(.3, .8, null, .6, 1.5, 'right')],
    planting: [bush(.06, 1.9, 1.9, '#4a5f34', 1.3), bush(.94, 2.6, 2, '#4f4a3a', 1.6)],
  }, 4879],
]);

P = lot(-191.84, 2099.09, 1.555, 231.517, 231.61, 16.75);
picture(4879, 'Mansur Street', [-171.74, 2123.94], [
  // Grey-green vinyl house under ribbed plum-brown steel, cedar-boarded front
  // beneath a gabled porch on dark stone-based posts.
  [374129213, {
    parts: [P(-4.5, 4.4, -6.9, 4.9, 2.9, 5.6, 'gable', 'v')],
    style: steelRoof(siding('#cdd0c4', '#9a817f', trim), .3), fit: inside(P.raise(.45, '#8f8c84')), driveway: P.gravel(-7, 0),
    add: [boards('front', 0, 1, -.08, 2.6, '#9c6440', 'wood'), sash(.2, .9, null, .7, 1.3), man(.45, 'front', '#dcd8cc'), sash(.75, .9, null, .7, 1.3),
      porch(0, 1, 2, 'gable', 3, { roofRise: 1.9, postColour: '#43393a', colour: '#43393a', postWidth: .22, gableFill: true, gableColour: '#9c6440', gableMaterial: 'wood', postBase: { colour: '#8a8078', material: 'stone', width: .6, height: .8, toGrade: true }, railing: [.5, 1] }),
      sash(.4, .65, null, 1.2, .95, 'left'), sash(.78, .95, null, .75, 1.35, 'left')],
    planting: [shrub(.45, 1.7, 1, 'left', '#6d8a45')],
  }],
]);

// ================================================= Hillside Drive

P = lot(-934.05, 1164.3, 4.698, 231.346, 231.84, 19.25); Q = lot(-933.95, 1186.65, 4.7, 231.582, 231.46, 19.75);
picture(4880, 'Hillside Drive', [-956.7, 1181.52], [
  // White vinyl ranch, pale grey hip roof, black shutters, low red-brick wall in front of the porch.
  [926, {
    roofType: 'hip', style: siding(white, '#a5a4a0', trim), fit: base(.3),
    add: [boards('front', .36, .6, 0, 1, '#905c4c', 'brick', { projection: .18 }), shut(pair(.5, 1.5, 1.15, 1.2), '#34373b'), door(.3, white, .5), stoop(.24, .355, 1.2), shut(sash(.79, .95, null, .85, 1.45), '#34373b'), shut(pair(.12, 1.5, .95, 1.3), '#34373b'), drain(.98),
      shut(sash(.14, .95, null, .85, 1.35, 'right'), '#34373b'), shut(sash(.5, .95, null, .85, 1.35, 'right'), '#34373b')],
    planting: [bush(.66, .6, .6, '#8a4a3a', .7), bush(.76, 1.6, .5, '#4c6630', .7)],
  }],
  // Cream lap-sided ranch, brown hip roof: white-cased triple window, storm door on a low stoop, garage at the right.
  [930, {
    style: { ...siding('#ece6cf', '#8d7c74', trim), details: ['garage-windows'] }, fit: Q.raise(.75, '#e4decb', 'block'), driveway: Q.drive(6.3, 7.5, 5),
    add: [sash(.075, .85, null, .5, 1.4), sash(.255, .75, null, .9, .95), triple(.475, 3, .5, 1.45), door(.66, white, .7), overhead(.86, 2.7, 2, 'front', '#f0efea'), stoop(.63, .75, 1.3), drain(.985), sash(.3, .9, null, .8, 1.2, 'left')],
    planting: [bush(.54, 1.1, .7, '#8a5a78', .9), bush(.6, 1, .9, '#6d8a45', 1.3), bush(.46, .8, .6, '#5f8a4a', .9)],
  }, 4881],
]);

P = lot(-935.55, 1206.9, 4.731, 232.305, 232.63, 18.5);
picture(4881, 'Hillside Drive', [-956.7, 1181.52], [
  // Pale blue-grey ranch, silver shingles, plum shutters, triple window and a side stoop.
  [949, {
    style: siding('#d3d7da', '#bdbcb8', trim), fit: base(.4), driveway: P.drive(-10, 2, 5),
    add: [shut(sash(.255, .9, null, .85, 1.35), '#6b5558'), shut(three(.565, 2.4, .85, 1.3), '#6b5558'), door(.81, white, .7), sash(.93, .8, null, .85, 1.3), stoop(.74, .88, 1.5, { railing: [0, .5], colour: '#6f6a64', railPattern: 'open' }), sash(.3, .9, null, .9, 1.2, 'left'), sash(.75, .9, null, .9, 1.2, 'left')],
  }],
]);

P = lot(-979.06, 1187.3, 1.56, 232.501, 232.69, 19); Q = lot(-978.26, 1166.14, 1.597, 232.173, 232.06, 18.5);
picture(4882, 'Hillside Drive', [-956.7, 1181.52], [
  // Cream lap-sided ranch under tan shingles: brown-framed sash, a long run of
  // glass, entry on a white scrolled post, and a street gable over the brown garage door.
  [75296421, {
    extra: { front: 1.56 }, parts: [P(-7.9, 7.9, -2.7, 5.6, 2.8, 4.3, 'gable', 'u'), P(-7.9, .3, -7.6, -2.7, 2.7, 3.9, 'gable', 'v'), P(1.3, 7.9, -2.7, 7.6, 2.8, 4.3, 'gable', 'v')],
    style: siding('#e9dfc3', '#b19b80', '#e3d8ba'), fit: base(.35), driveway: P.drive(3.4, 8, 5.4),
    add: [framed(sash(.29, .85, null, 1.05, 1), '#5a4338'), triple(.475, 2.7, .75, 1.35), man(.72, 'front', '#4f362c'), overhead(.86, 2.4, 2, 'front', '#6d4636'),
porch(.635, .755, 1.2, 'none', 1, { postAt: .08, colour: trim, postWidth: .11, surveyedSupports: true, concreteColour: '#8a6a58' })],
    planting: [bush(.06, 1.5, 1.6, '#7d9a4c', 1.2), bush(.2, 1.2, .7, '#5f7f38', 1), bush(.33, 1.3, .7, '#5f7f38', 1), bush(.45, 1.6, .6, '#5f7f38', 1)],
  }, 4653],
  // White wide-lap ranch set across the bend: gabled wing with a pair, picture
  // window, railed entry, broad red-brick chimney and a garage at the right.
  [77253777, {
    extra: { front: 1.597 }, parts: [Q(-8.6, 4.1, -4.6, 3.5, 2.95, 4.6, 'gable', 'u'), Q(-8.6, -3.4, -1.5, 4.6, 2.95, 4.4, 'gable', 'v'), Q(4.1, 8.6, -4.6, 4.5, 2.85, 4.4, 'hip', 'u')],
    style: siding(white, '#9b9a9c', trim), fit: inside(Q.raise(.55, '#e2e2de', 'block')), driveway: Q.drive(6, 4.6, 3.6),
    add: [pair(.153, 1.5, .85, 1.2), triple(.45, 2.6, .55, 1.65), door(.645, white, 1.1), overhead(.87, 2.5, 1.9), porch(.56, .735, 1.3, 'none', 1, { postAt: .93, colour: trim, postWidth: .12, surveyedSupports: true, railing: [0, .5], railPattern: 'open' }),
      sash(.22, .7, null, .8, 1.3, 'left'), sash(.72, .7, null, .8, 1.3, 'left'), vent(.5, 3.2, 'left', .32, .5), Q.chimney(2.4, .8, 5.6, '#a85848', 1.2, .7)],
    planting: [bush(-.01, 2.4, 1.6, '#8a9a5c', 1.6), bush(.1, 1.2, .6, '#5f7f38', .9), bush(.2, 1.9, 1, '#54603a', .9), bush(.45, 2.2, 1, '#6d8a45', 1), bush(.6, 1.7, 1, '#5a3f44', 1.8)],
  }],
]);

// ================================================= Hickory Drive

const patio = colour => ({ roof: 'hip', wall: 'brick', wallColour: colour, trim: '#5b4a40' });
const court = L => [L(-14.8, 14.9, -9.9, -.9, 2.9, 3.8, 'hip', 'u', { continuous: true }), L(6.7, 14.8, -1, 9.8, 2.7, 3.7, 'hip', 'v', { continuous: true }), L(-14.9, -7, -1, 9.8, 2.7, 3.7, 'hip', 'v', { continuous: true })];
P = lot(654.19, 344.76, 4.711, 229.982, 230.05, 21); Q = lot(606.75, 383.53, 1.582, 234.8, 234.87, 16.75); S = lot(603.81, 345.38, 1.569, 231.491, 231.62, 22.5);
picture(4883, 'Hickory Drive', [628.26, 361.18], [
  // Low tan-brick court of flats, light brown hip roofs with dark fascias and narrow bronze-framed sashes.
  [222970742, {
    kind: 'apartments', from: 'house', parts: court(P), style: { ...patio('#c4b190'), roofColour: '#aba195' }, fit: { ...base(.2), blankFaces: ['front'] },
    add: [.075, .185, .33, .79, .9].map(u => framed({ ...sash(u, .8, null, .7, 1.4) }, '#3a332e')).concat([man(.42, 'front', '#4b3b33', 1), framed(three(.49, 2, .6, 1.5), '#3a332e'), man(.575, 'front', '#7a4a37', 1), framed(pair(.65, 1.4, .7, 1.4), '#3a332e')]),
    planting: [bush(.12, 2.6, 1.3, '#6d8a45', 1), bush(.73, 1.5, 1.2, '#6d8a45', .9), bush(.95, 2, 1.4, '#7d9a4c', 1)],
  }],
]);
picture(4886, 'Hickory Drive', [628.26, 361.18], [
  // Its twin over the road in dark brown brick.
  [606904451, {
    kind: 'apartments', from: 'house', parts: court(S), style: { ...patio('#8a6350'), roofColour: '#a89d91' }, fit: { ...base(.2), blankFaces: ['front'] },
    add: [.09, .19, .8, .9].map(u => framed({ ...sash(u, .8, null, .7, 1.4) }, '#3a332e')).concat([framed(pair(.33, 1.4, .7, 1.4), '#3a332e'), man(.42, 'front', '#4b3b33', 1), framed(three(.51, 2, .6, 1.5), '#3a332e'), man(.61, 'front', '#4b3b33', 1), framed(sash(.69, .8, null, .7, 1.4), '#d8cfae')]),
    planting: [bush(.03, 1.9, 1.3, '#7d9a4c', 1), bush(.16, 2, .6, '#5f7f38', .8)],
  }],
]);
picture(4885, 'Hickory Drive', [628.26, 361.18], [
  // Ranch set into the slope: brick front with a deep porch, cream board-and-batten
  // at the garage end, russet hip roof with dark fascias.
  [133364224, {
    style: { ...siding('#e6d9c2', '#9a7466', '#6b4a3f') }, fit: Q.raise(.6, '#8a7a6c', 'stone'), driveway: Q.drive(11, -2, 5),
    add: [boards('front', 0, .24, -.08, 2.5, '#9a6353', 'brick'), boards('front', .55, .8, -.08, 1, '#9a6353', 'brick'), framed(triple(.12, 2, .8, 1.4), trim), door(.36, '#5a3a2e', .4), framed(triple(.47, 2, .6, 1.6), trim), framed(pair(.67, 1.6, 1, 1.1), trim), framed(pair(.88, 1.5, 1, 1.1), trim),
      porch(.25, .55, 1.5, 'none', 3, { colour: '#6b4a3f', postWidth: .14, surveyedSupports: true, stepAt: .3 }), framed(sash(.42, .85, null, 1.35, .9, 'right'), trim),
      ...[.06, .18, .3, .54, .66, .78, .9].map(u => boards('right', u - .004, u + .004, 0, 2.5, '#cdbfa6', 'panel', { projection: .03 }))],
    planting: [bush(.5, 2.6, 2.1, '#8a3a34', 2.4), bush(.8, 3.6, 2.6, '#6a4048', 2.6), bush(.2, 1.6, .8, '#5f7f38', 1.2)],
  }],
]);

// ================================================= West Calhoun Street at Locust

P = lot(-334.7, 1528.32, 3.139, 236.513, 236.53, 18); Q = lot(-314.1, 1527.65, 3.139, 237.021, 237.1, 18.5);
picture(4887, 'West Calhoun Street', [-340.32, 1550.61], [
  // Split-foyer in taupe lap siding over dark brick, ribbed grey-brown steel roof,
  // green shutters, sidelit entry at half level, white garage door at the left.
  [49669404, {
    storeys: 2, parts: [P(-6.6, 6.6, -5, 4.9, 4.2, 6.2, 'gable', 'u')],
    style: steelRoof(siding('#b3aa99', '#8a857d', trim), .4), fit: P.raise(.1, '#7b5b50', 'brick'), driveway: P.drive(-4.2, 5, 5),
    add: [wainscot('front', 0, 1, 1.35, '#7f5f53'), overhead(.18, 2.6, 2.1), shut(pair(.185, 1.6, 2.45, 1.3), '#4f6059'), sash(.39, .75, null, 3.2, .5), sash(.435, .5, null, .5, .75),
      { ...door(.55, '#e9e8e2', .8), elevation: .75, sidelights: true }, porch(.46, .64, 1.2, 'none', 0, { elevation: .7, railing: [0, .4], colour: trim }), shut(triple(.81, 2.5, 2.45, 1.3), '#4f6059'), pair(.8, 2, .4, .8), drain(.985)],
    planting: [.5, .59, .68, .77, .86].map(u => bush(u, 1.5, 1.1, '#54703a', 1.9)),
  }],
  // Pale wide-lap cottage, taupe shingles: side gable, clipped yew in the corner,
  // and a gabled wing with a timber deck in front of its door.
  [894053203, {
    storeys: 1.5, parts: [Q(-6.6, 1.6, -5.3, 4.9, 3, 5.8, 'gable', 'u'), Q(1, 6.5, -5.3, 5.3, 3, 5.6, 'gable', 'v')],
    style: siding('#e4e4e1', '#9d958b', trim), fit: Q.raise(.7, '#d8d6d0', 'block'), entryWalk: Q.walk(3.8, 8),
    add: [sash(.16, .8, null, .8, 1.3), sash(.44, .8, null, .8, 1.3), door(.68, white, .6), pair(.87, 1.4, .8, 1.3), gableLight(.79, .7, 3.2, 1.05), porch(.6, 1, 2, 'none', 0, { deckColour: '#a77b56', colour: '#a77b56', railing: [.35, 1] }),
      sash(.3, .8, null, .8, 1.3, 'left'), sash(.84, .8, null, .8, 1.3, 'left'), Q.chimney(-.6, .4, 6.6, '#9a5a4a', .6, .6)],
    planting: [bush(.4, 3, 1.9, '#4f5a3a', 1.4)],
  }],
]);

P = lot(-318.49, 1573.88, 6.28, 236.012, 235.94, 20.5); Q = lot(-333.76, 1572.92, 6.28, 235.813, 235.81, 19.5);
picture(4888, 'West Calhoun Street', [-340.32, 1550.61], [
  // Red brick bungalow on a high base: glazed-in porch between brick piers, blue
  // double doors up long concrete side steps, dark swept roof.
  [144810171, {
    storeys: 1.5, style: brick('#91574a', '#6b6d74', '#ece9e0'), fit: P.raise(1.5, '#8b5447', 'brick'),
    add: [grid(sash(.12, 1.4, null, .55, 1.75), [3, 4]), { ...man(.37, 'front', '#5f7f9f', 1.5), double: true }, grid(sash(.66, 1.4, null, .55, 1.75), [3, 4]), ...[.01, .245, .495, .84].map(u => boards('front', u, u + .06, -1.5, 2.9, '#814a3e', 'brick', { projection: .14 })),
      stoop(.27, .48, 2.4, { concreteColour: '#aaa498', treadWidth: 1.9 }), three(.1, 2, .8, 1.5, 'right'), three(.24, 2, .8, 1.5, 'right'), sash(.55, .9, null, .8, 1.4, 'right'), P.chimney(-1, -1, 9.4, '#8f6a58', .7, .6)],
    planting: [bush(.7, 3.2, 1.7, '#35492c', 1.7), bush(.94, 2.6, 2.4, '#7d9a4c', 1.6), bush(.15, 1.4, 1.1, '#4c6630', 1.1)],
  }],
  // Dark red-brown brick ranch, charcoal shingles, black iron entry rail and a white garage door.
  [123722425, {
    style: brick('#765048', '#7d7c80', trim), fit: base(.25), driveway: Q.drive(5.6, 5.9, 6),
    add: [shut(sash(.18, .95, null, .95, 1.2), '#2c2d30'), door(.385, white, .5), shut(pair(.58, 1.5, .95, 1.2), '#2c2d30'), overhead(.85, 2.8, 2), stoop(.27, .45, 1.5, { ...iron(), railing: [0, .6] }), drain(.985)],
  }],
]);

P = lot(-355.69, 1573.55, 6.28, 235.212, 235.31, 20);
picture(4889, 'West Calhoun Street', [-340.32, 1550.61], [
  // Grey craftsman: a wide bracketed porch gable with paired lights on tapered white
  // posts over rough stone piers, pale shingles, white balusters and a flat carport at the side.
  [726162293, {
    storeys: 1.5, parts: [P(-6.1, 6.2, -8.6, 3.6, 3.4, 7.2, 'hip', 'v'), P(-6.1, 3.7, 3.6, 5.9, 3.1, 5.7, 'gable', 'v')],
    style: siding('#949b9f', '#babbbb', trim), fit: inside(P.raise(.5, '#b7a68c', 'stone')), entryWalk: P.walk(-1.4, 10), driveway: P.gravel(-9.5, 0, 4),
    add: [porch(0, .79, 2.8, 'gable', 4, { roofRise: 2.5, gableFill: true, gableColour: '#949b9f', gableMaterial: 'siding', roofColour: '#babbbb', colour: trim, postShape: 'tapered', postTrim: false, postWidth: .4, railing: true, stepAt: .5, treadWidth: 1.3, postBase: { colour: '#bba88c', material: 'stone', width: .72, height: .85, toGrade: true }, skirtColour: '#e2e1da' }),
      sash(.14, 1, null, .6, 1.4), door(.4, '#4a4744', .5), triple(.62, 1.9, .6, 1.4), pair(.88, 1.4, .8, 1.3), sash(.3, .9, null, .9, 1.2, 'left'), sash(.6, .9, null, .9, 1.2, 'left'),
      { kind: 'awning', roofColour: '#c4c5c4', trim, poly: [[-11, 3], [-6.1, 3], [-6.1, -5], [-11, -5]].map(p => P.world(...p)), plane: { origin: P.world(-8.5, 0), elevation: 237.75, gradient: [0, 0] }, supports: [[-10.8, 2.8], [-10.8, -1], [-10.8, -4.8]].map(p => P.world(...p)) }],
    planting: [bush(.02, 1.3, .9, '#5f7f38', 3.4), bush(.72, 1.1, .7, '#5f7f38', 3.4)],
  }, 4629],
]);

// ================================================= 2nd Street

P = lot(-723.86, 2243.04, 3.119, 225.6, 225.43, 16.5); Q = lot(-743.9, 2242.55, 3.114, 226.41, 226.41, 17.25);
picture(4890, '2nd Street', [-741.75, 2263.0], [
  // Pale blue-white shingled house, silver roof: red board shutters, stained
  // door, striped awning over the end window and a lower garage at the left.
  [227324682, {
    parts: [P(-6.4, -2.9, -3.7, 2.8, 2.6, 4, 'gable', 'u'), P(-2.9, 6.4, -3.7, 3.7, 2.9, 4.5, 'gable', 'u')],
    style: siding('#dfe4e2', '#cfccc5', trim), fit: inside(base(.35)), driveway: P.drive(-4, 3, 3),
    add: [overhead(.135, 2.5, 1.95), man(.385, 'front', '#93562f'), shut(triple(.585, 2.3, .85, 1.25), '#a2403e'), { ...shut(sash(.85, .9, null, .85, 1.1), '#a2403e'), awning: { colour: '#e9e9e5', stripe: '#a9acac', depth: .6, drop: .4 } }, stoop(.32, .45, 1.1, { colour: '#6b6b6c' }), sash(.7, .8, null, .9, 1.2, 'left')],
    planting: [bush(.55, 1.3, .9, '#5f8a4a', 1.1), bush(.74, 1.5, 1.3, '#4c6630', 1.2), bush(.66, 1.6, .5, '#8a4a34', 1.4)],
  }],
  // White vinyl cottage deep under a maple: bottle-green window casings, dark red door on concrete steps.
  [730304807, {
    roofType: 'gable', style: siding(white, '#8a7f78', trim), fit: Q.raise(.45, '#e6e6e2'), entryWalk: Q.walk(-.5, 6),
    add: [framed(triple(.61, 2.4, .65, 1.35), '#2f4a3c'), door(.45, '#5a2c2c', .5), framed(sash(.845, .95, null, .7, 1.25), '#7f948c'), framed(sash(.2, .9, null, .7, 1.25), '#2f4a3c'), stoop(.39, .51, 1.2)],
    planting: [bush(.57, 1.5, 1.2, '#5a4a40', 1.1), bush(.79, 1.4, 1.3, '#5a4a40', 1.1), bush(.98, 1.6, 1.2, '#7a5048', 1.4)],
  }],
]);

P = lot(-724.7, 2286.74, 6.261, 224.66, 224.66, 20.5);
picture(4891, '2nd Street', [-741.75, 2263.0], [
  // Near-black board-sided ranch, russet shingles with a wide false gable over
  // the white triple window, storm door with an oval light, concrete drive.
  [651041066, {
    parts: [P(-7.2, 7.1, -1.6, 7.9, 2.75, 4.5, 'gable', 'u'), P(-7.1, .9, -8, -1.6, 2.6, 4, 'gable', 'v')],
    style: { ...siding('#514842', '#a07561', trim), wall: 'wood' }, fit: base(.35), driveway: P.drive(2.4, 8.4, 3),
    add: [sash(.155, .9, null, 1.05, 1.1), three(.43, 2.8, .7, 1.4), door(.595, '#e9e8e2', .5), sash(.875, .9, null, 1.05, 1.1), peak(.28, .68, 1.25, .35, { vent: .4 }), stoop(.55, .64, 1), sash(.5, .9, null, .95, 1.2, 'right'), drain(.99), drain(.01)],
    planting: [bush(-.2, 1, 1.3, '#4c6630', 3), bush(.1, 1.2, 1.3, '#54703a', 3)],
  }],
]);

P = lot(-742.65, 2284.52, 6.127, 225.49, 225.53, 18); Q = lot(-761.82, 2286.4, 6.264, 226.11, 226.11, 19);
picture(4891, '2nd Street', [-741.75, 2263.0], [
  // White wide-lap house next door: slate-blue shutters, a glazed yellow-blind door
  // between two of them, and a lower tan garage door set back at the right.
  [161082309, {
    extra: { front: 6.127 }, parts: [P(-7.4, 4.6, -4.2, 4.2, 2.7, 4.5, 'gable', 'u'), P(4.6, 7.4, -4.2, 3.4, 2.5, 4, 'gable', 'u')],
    style: siding(white, '#a39b97', trim), fit: inside(P.raise(.25)), driveway: P.drive(6, 3.4, 3.4),
    add: [shut(sash(.15, .9, null, .8, 1.25), '#34485a'), shut(sash(.35, .95, null, .75, 1.35), '#34485a'), shut(sash(.47, .95, null, .75, 1.35), '#34485a'), door(.61, '#d9c27a', .3), ...[.558, .652].map(u => boards('front', u, u + .022, 0, 2.05, '#34485a', 'wood', { projection: .05 })),
      overhead(.905, 2.4, 1.95, 'front', '#b5a48c'), stoop(.57, .66, 1), drain(.29)],
    planting: [bush(.51, 2, .6, '#4c6630', .6)],
  }, 4892],
]);
picture(4892, '2nd Street', [-741.75, 2263.0], [
  // Greige cottage: screened triple window, white door on a dark railed deck, small street gable, tan-brown shingles.
  [407786895, {
    parts: [Q(-7.4, -2.6, .7, 6.1, 2.7, 4.1, 'gable', 'u'), Q(-2.6, 3.4, -2, 6.1, 2.7, 4.5, 'gable', 'v'), Q(3.4, 7.4, -6.1, 4.4, 2.6, 4, 'gable', 'v'), Q(-4.8, 3.4, -6.1, -.2, 2.6, 3.8, 'gable', 'u')],
    style: siding('#cfc9bd', '#a8978b', trim), fit: inside(base(.4)),
    add: [framed(pair(.105, 1.3, 1, 1.35), '#5a5550'), framed(pair(.25, 1.3, 1, 1.35), '#5a5550'), door(.42, white, .5), framed(pair(.62, 1.3, 1, 1.2), '#5a5550'), framed(pair(.88, 1.4, 1, 1.2), '#5a5550'), drain(.055),
      stoop(.35, .73, 1.9, { railing: [0, 1], colour: '#4b403b', deckColour: '#6a5a50', railPattern: 'open', stepSide: 'left' }), framed(sash(.8, .8, null, 1, 1.2, 'left'), '#5a5550')],
  }],
]);

// ================================================= West Polk Street

P = lot(-594.34, 1341.36, 3.162, 232.127, 232.09, 19);
picture(4893, 'West Polk Street', [-592.88, 1361.6], [
  // Cream bungalow under grey shingles: full porch on square white posts with
  // white balusters, blue-grey shutters, and a wide shed dormer with four sashes.
  [359582822, {
    storeys: 1.5, parts: [P(-5.6, 1, 2.6, 11.5, 2.9, 5.9, 'gable', 'u'), P(-5.6, 1, -1.4, 2.6, 2.7, 4.2, 'gable', 'v'), P(-5.6, 0, -11.5, -1.4, 2.6, 4.3, 'gable', 'u'), P(0, 5.6, -11.5, -1.4, 2.6, 4.3, 'gable', 'u')],
    style: mainPorch(siding('#e9dfca', '#a5a29d', trim)), fit: inside(P.raise(.5, '#a9a49b')),
    add: [under(0, .59, 2.3, 4, { postWidth: .22, postTrim: false, railing: true, stepAt: .95, deckColour: '#a9a49b' }), shut(door(.16, '#8a5a4a', .8), '#4f6078'), shut(pair(.44, 1.7, .5, 1.7), '#4f6078'),
      dormer(.3, 5.2, 'shed', { wallHeight: 1.25, rise: .35, layout: 'triple-vertical' }), ...lights('right', [.12, .25])],
    planting: [bush(.52, 2.2, 1.6, '#7d9a4c', 2.6), bush(.06, 2.4, .6, '#6d8a45', 2.7)],
  }, 4567],
]);
P = lot(-585.91, 1381.27, 6.257, 231.128, 231.19, 17.25);
picture(4894, 'West Polk Street', [-592.88, 1361.6], [
  // Pale grey lap-sided ranch, taupe shingles: glazed picture wall and a
  // weathered timber deck whose ramp runs down to the right.
  [734938259, {
    style: siding('#dfe2e2', '#8d8884', trim), fit: base(.4), entryWalk: P.walk(3, 6.5),
    add: [pair(.1, 1.7, .8, 1.35), door(.3, white, .75), triple(.475, 2.6, .8, 1.35), sash(.725, .8, null, 1.15, .95), stoop(.13, .34, 1.7, { railing: [0, 1], colour: '#8a7458', deckColour: '#a39a8c', railPattern: 'horizontal', ramp: { side: 'right', length: 2.6, width: 1.2 } }), drain(.99), sash(.5, .8, null, 1, 1.2, 'right')],
    planting: [bush(.86, 1.7, .8, '#6d8a45', .9)],
  }, 4566],
]);
P = lot(-607.43, 1347.05, 3.151, 232.37, 232.37, 13.75);
picture(4895, 'West Polk Street', [-592.88, 1361.6], [
  // Old white shingle-sided cottage: gabled porch on black wrought-iron posts over
  // white slats, concrete side steps with an iron rail, brown roof, spare tall sashes.
  [110830805, {
    parts: [P(-4.5, 4.5, -6.7, 4.2, 3.5, 5.5, 'gable', 'v')], style: siding('#e7e7e2', '#8d776c', trim), fit: inside(P.raise(.85, '#c9c8c2', 'block')),
    add: [sash(.16, .9, null, .6, 1.4), door(.42, white, .6), { ...sash(.76, 1, null, .5, 1.5), casingColour: '#8f988c' },
      porch(.02, .8, 2.5, 'gable', 4, { ...iron('#35332f'), colour: trim, beam: .3, roofRise: 1.2, gableFill: true, gableColour: '#e7e7e2', gableMaterial: 'siding', roofColour: '#8d776c', railing: [0, 1], stepSide: 'right', skirt: 'lattice', skirtColour: '#dcdcd6', concreteColour: '#8f928e' }),
      ...lights('right', [.33, .72], '#8f988c')],
    planting: [bush(.05, 2.6, 1.8, '#8aa04a', 3.7), bush(.3, 1.6, 1.2, '#a35560', 3.3), bush(.5, 1.6, 1.1, '#6d8a45', 3.3)],
  }, 4893],
], [
  // Two white cottages beyond it under brown shingles, each with a little gabled entry.
  [714670457, { wall: 'siding', wallColour: '#eceae0', roofColour: '#96796c', trim, porch: 'portico' }],
  [568586537, { wall: 'siding', wallColour: white, roofColour: '#96796c', trim, shutters: '#8a3f3c', porch: 'stoop' }],
]);

// ================================================= Easton Street


P = lot(616.92, 828.07, 4.705, 242.48, 242.62, 21.75); Q = lot(616.29, 852.6, 4.705, 242.692, 242.72, 21);
picture(4896, 'Easton Street', [591.87, 849.57], [
  // Cream vinyl duplex: two white garage doors under a vented gable, a railed porch at each side of it.
  [539008003, {
    parts: [P(-9.5, .6, -10.1, 7.6, 2.8, 6.3, 'gable', 'u'), P(.6, 9.5, -10.1, 7.6, 2.8, 6.3, 'gable', 'u'), P(-2.9, 4.2, 1, 10.2, 2.8, 5.1, 'gable', 'v')],
    style: siding('#e6dcc3', '#968b85', trim), fit: inside(base(.12)), driveway: P.drive(.7, 10.2, 6.4),
    add: [overhead(.44, 2.6, 2.1), overhead(.625, 2.6, 2.1), vent(.535, 3.7, 'front', .6, .6), ...[.36, .71].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.9 })),
      porch(.02, .345, 2.4, 'shed', 3, { roofRise: .4, postWidth: .2, railing: [0, .8], stepSide: 'right' }), porch(.725, .99, 2.4, 'shed', 3, { roofRise: .4, postWidth: .2, railing: [.3, 1], stepSide: 'left' }), door(.31, white, .7), pair(.15, 1.4, .7, 1.4), door(.76, white, .7), pair(.89, 1.4, .7, 1.4),
      sash(.35, 1.6, null, .3, 1.8, 'right'), sash(.62, 1, null, 1.3, .6, 'right'), sash(.2, .9, null, .9, 1.2, 'right')],
  }],
  // Taupe one beside it, the same plan: glazed white door, a pair behind white rails.
  [763257148, {
    parts: [Q(-8.8, 0, -9.6, 7.7, 2.7, 6.1, 'gable', 'u'), Q(0, 8.8, -9.6, 7.7, 2.7, 6.1, 'gable', 'u'), Q(-3.9, 3.9, 1, 9.6, 2.7, 4.9, 'gable', 'v')],
    style: siding('#c5b194', '#968b85', trim), fit: inside(base(.12)), driveway: Q.drive(0, 9.6, 7.4),
    add: [overhead(.385, 2.7, 2.1), overhead(.59, 2.7, 2.1), vent(.49, 3.6, 'front', .6, .6), ...[.292, .705].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.9 })), door(.25, white, .7), pair(.13, 1.4, .7, 1.35), door(.75, white, .7), pair(.87, 1.4, .7, 1.35),
      porch(.02, .275, 1.8, 'shed', 2, { roofRise: .4, postWidth: .2, railing: [0, .72], stepAt: .86, treadWidth: 1.1 }), porch(.725, .98, 1.8, 'shed', 2, { roofRise: .4, postWidth: .2, railing: [.28, 1], stepAt: .14, treadWidth: 1.1 }), ...lights('left', [.3, .7])],
  }],
]);
P = lot(616.27, 877.11, 4.705, 242.729, 242.82, 20.75);
picture(4897, 'Easton Street', [591.87, 849.57], [
  // Third duplex, pale yellow vinyl: patio door and a pair in the north gable, corner porch, double garage gable.
  [657272884, {
    parts: [P(-9.1, -5.4, -8.9, 5.6, 2.6, 5.9, 'gable', 'u'), P(-5.4, 4.4, -8.9, 5.6, 2.6, 5.9, 'gable', 'u'), P(4.4, 9.1, -8.9, 5.6, 2.6, 5.9, 'gable', 'u'), P(-5.4, 4.4, 0, 8.8, 2.6, 5.2, 'gable', 'v')],
    style: siding('#ecdfbf', '#a69d95', trim), fit: inside(base(.12)), driveway: P.drive(-.5, 8.8, 7.4),
    add: [overhead(.325, 2.9, 2.1), overhead(.585, 2.9, 2.1), vent(.47, 3.9, 'front', .6, .6), porch(0, .2, 3, 'shed', 2, { roofRise: .5, postWidth: .2, railing: [0, 1] }), porch(.745, 1, 3, 'shed', 3, { roofRise: .5, postWidth: .2, railing: [.2, 1] }), door(.16, white, .7), sash(.07, .9, null, .7, 1.3), door(.78, white, .7), pair(.9, 1.4, .7, 1.35),
      glass('left', .47, 1.7, .1, 2), pair(.65, 1.7, .5, 1.5, 'left')],
  }],
]);
picture(4898, 'Easton Street', [591.87, 849.57], [], [
  // The back of a white house behind the cedar and a green-white shed.
  [745, { wall: 'siding', wallColour: white, roofColour: '#8f8a86', trim }],
  // White house with a flat-roofed patio on white posts behind it, grey-brown shingles.
  [11025, { wall: 'siding', wallColour: '#e4e7e8', roofColour: '#948b86', trim, porch: 'stoop' }],
]);

// ================================================= Atkins Drive

P = lot(-534.15, 767.4, 3.886, 224.874, 225.23, 16.25); Q = lot(-563.85, 798.5, .694, 225.936, 225.96, 20); S = lot(-588.65, 782.05, 6.174, 224.461, 224.62, 18.75);
picture(4899, 'Atkins Drive', [-561.82, 771.46], [
  // Stone-grey lap ranch, dark brown shingles: navy-black shutters, white storm
  // door and an open carport bay at the right, a run of clipped yews.
  [681, {
    style: siding('#cbc2b2', '#6a5f59', trim), fit: base(.45, '#dcd7ca'), driveway: P.drive(8, 4.5, 5),
    add: [shut(sash(.115, 1, null, .95, 1.35), '#262b36'), shut(sash(.27, 1, null, .95, 1.35), '#262b36'), shut(triple(.42, 2.7, 1, 1.3), '#262b36'), door(.575, white, .75), overhead(.82, 5.4, 2.1, 'front', '#34312e', { openDepth: 5 }), stoop(.55, .62, 1), sash(.55, .8, null, .9, 1.3, 'left'), sash(.82, .8, null, .9, 1.3, 'left')],
    planting: [.02, .08, .14, .2, .26, .33, .39].map(u => bush(u, 1.5, .9, '#33452a', 1.1)).concat([bush(.55, 1.8, 1.3, '#33452a', 1.2), bush(.7, 4, 1.2, '#4c6630', .8)]),
  }],
]);
picture(4900, 'Atkins Drive', [-561.82, 771.46], [
  // White ranch with black shutters, pale grey hip roof and a tan brick
  // chimney; open garage bay at the left beside the railed entry steps.
  [699, {
    style: siding(white, '#a9a8a4', trim), fit: base(.45), driveway: Q.drive(-6, 5.9, 5.4),
    add: [overhead(.29, 4.6, 2.1, 'front', '#34312e', { openDepth: 5 }), door(.495, white, .7), shut(triple(.63, 2.4, 1, 1.35), '#2a2c30'), shut(pair(.79, 1.2, 1, 1.35), '#2a2c30'), shut(sash(.91, .8, null, 1, 1.35), '#2a2c30'), stoop(.4, .53, 1.6, { railing: true, colour: trim, stepSide: 'left', concreteColour: '#5b5a58' }),
      Q.chimney(.4, 1, 5.7, '#a98068', 1, .7), sash(.25, .9, null, .9, 1.3, 'right'), sash(.6, .9, null, .9, 1.3, 'right'), overhead(.08, 2.4, 2.1)],
    planting: [.58, .66, .74, .82, .88].map(u => bush(u, .8, .9, '#4c6630', .7)).concat([shrub(.8, 1.6, 1.2, 'right', '#6d8a45')]),
  }],
]);
picture(4901, 'Atkins Drive', [-561.82, 771.46], [
  // Beige lap-sided house whose wide garage opens on the north end, taupe hip roof.
  [684, {
    style: siding('#d8d1c4', '#a19b95', trim), fit: base(.15), driveway: S.drive(-14.6, -2, 5.4),
    add: [overhead(.66, 4.7, 2.15, 'left', '#3a3835', { openDepth: 5 }), pair(.3, 1.5, .9, 1.3), sash(.42, .9, null, .9, 1.3), door(.55, '#8a4a3a', .6), triple(.75, 2.4, .8, 1.4), sash(.92, .9, null, .9, 1.3), stoop(.52, .58, 1), drain(1, 'left')],
    planting: [bush(.04, 1.4, .9, '#6d8a45', 1), bush(.12, 1.4, .9, '#6d8a45', 1)],
  }],
]);
P = lot(-563, 746.5, 3.622, 222.17, 223.07, 14);
picture(4902, 'Atkins Drive', [-561.82, 771.46], [
  // Taupe ranch, black shutters, brown hip roof: recessed entry on slim posts and
  // a wide sand-coloured carriage door with a row of lights, blue spruce by the walk.
  [668, {
    style: { ...mainPorch(siding('#8f8983', '#8f8378', '#e6e2d8')), details: ['garage-windows'] }, fit: inside(P.raise(.2)), driveway: P.drive(7, 5.2, 6),
    add: [under(.31, .575, 1.3, 3, { postWidth: .18, postTrim: false, colour: '#c9c3b8' }), shut(pair(.145, 1.3, 1.35, .95), '#2a2a2d'), shut(pair(.275, 1.3, 1.35, .95), '#2a2a2d'), shut(door(.4, '#4a3b34', .3), '#2a2a2d'), triple(.52, 2.4, .8, 1.35), man(.645, 'front', '#cdbfaa'), overhead(.8, 4.9, 2.05, 'front', '#d8c6ad')],
    planting: [bush(.545, 3, 2, '#7f9a94', 1.6), bush(.2, 3.4, .8, '#4c6630', .6), bush(.4, 1.4, 1.2, '#5f7f38', .5)],
  }],
], [
  // White ranch at the bend: grey hip roof, black shutters, blue door, garage under one row of lights.
  [664, { wall: 'siding', wallColour: white, roofColour: '#aaa6a2', trim, shutters: '#33363b', roof: 'hip', garage: { type: 'attached', doors: 1, wide: true, side: 'right', faces: 'street', colour: '#efefec' }, porch: 'stoop', details: ['garage-windows'] }],
]);

// ================================================= 10th Street

P = lot(1201.33, 965.82, 5.351, 232.099, 232.13, 16);
picture(4903, '10th Street', [1178.85, 961.79], [
  // Charcoal lap ranch, weathered hip roof: cedar board shutters, cedar-railed
  // landing, two white doors and a wide white garage door.
  [1002634048, {
    extra: { front: 5.351 }, parts: [P(-11.2, 11.2, -4.7, 4.7, 3.1, 5.3, 'hip', 'u')], style: siding('#666d72', '#928a81', '#3e4246'), fit: base(.4, '#5e6469'), driveway: P.drive(6.6, 4.7, 7),
    add: [shut(framed(pair(.085, 1.5, 1.45, .95), trim), '#9a6a48'), shut(framed(pair(.285, 1.4, 1.45, .95), trim), '#9a6a48'), framed(triple(.45, 2.6, 1.05, 1.3), trim), boards('front', .382, .392, 1, 2.45, '#9a6a48', 'wood', { projection: .05 }), door(.605, white, .6), man(.675, 'front', white), overhead(.835, 4.7, 2.1),
      stoop(.505, .63, 1.5, { railing: [0, .7], colour: '#9a6a48', deckColour: '#a5805c', railPattern: 'open', stepSide: 'right' })],
  }],
], [
  // Sea-green ranch behind the oak: silver-grey hip roof, white trim.
  [4966366, { wall: 'siding', wallColour: '#a9c5a8', roofColour: '#aeaeab', trim, roof: 'hip', garage: { type: 'attached', doors: 1, wide: false, side: 'right', faces: 'street', colour: '#efefec' }, porch: 'stoop' }],
]);
P = lot(1176.5, 992.96, 5.36, 233.079, 233.42, 15.75);
picture(4904, '10th Street', [1178.85, 961.79], [
  // Pale grey board-and-batten ranch, dark fascia, black shutters, a barn star
  // between the front windows, clipped hedge balls, garage at the far end.
  [272194562, {
    extra: { front: 5.36 }, parts: [P(-10.8, 10.7, -4.5, 4.5, 3.2, 5, 'hip', 'u')], style: { ...siding('#d3d2cb', '#9d958d', '#54504c'), wall: 'wood' }, fit: P.raise(.35, '#c9c8c1'), driveway: P.drive(7, 4.5, 5.6),
    add: [shut(framed(pair(.085, 1.4, 1, 1.2), trim), '#2c2e34'), shut(framed(pair(.29, 1.4, 1, 1.2), trim), '#2c2e34'), shut(framed(triple(.47, 2.5, .7, 1.5), trim), '#2c2e34'), door(.61, '#8f4038', .6), overhead(.825, 4.7, 2.1), porch(.55, .68, 1.3, 'none', 2, { ...iron('#e9e8e2'), railing: [.5, 1] }),
      shut(framed(sash(.2, .8, null, .8, 1.4, 'left'), trim), '#2c2e34'), shut(framed(sash(.7, .8, null, .8, 1.4, 'left'), trim), '#2c2e34'), boards('front', .18, .196, 1.55, 1.9, '#6a3a34', 'wood', { projection: .06 })],
    planting: [.1, .2, .3, .4, .5].map(u => bush(u, 1.9, 1.2, '#2f4526', 1.1)),
  }],
]);
P = lot(1161.44, 947.95, 1.555, 234.455, 234.77, 14);
picture(4905, '10th Street', [1178.85, 961.79], [
  // Pale lap-sided L-shaped ranch with a salmon-red roof, moss-grey shutters, red
  // door on the inner corner, stone planter and a white garage door at the south end.
  [1034638737, {
    extra: { front: 1.555 }, parts: [P(-3.2, 10.3, -2.3, 6.1, 3, 4.8, 'gable', 'u'), P(-10.3, -2, -6.3, 1.1, 2.9, 4.4, 'gable', 'u')],
    style: siding('#e4e8df', '#c3695a', trim), fit: base(.45, '#5f6562', 'block'),
    add: [shut(pair(.475, 1.7, .9, 1.3), '#6e7468'), shut(pair(.625, 1.3, .9, 1.3), '#6e7468'), shut(sash(.86, .9, null, .9, 1.3), '#6e7468'), shut(pair(.9, 1.2, .9, 1.3, 'left'), '#6e7468'), man(.72, 'left', '#a83a3c'), porch(.62, .86, 1.6, 'none', 0, { face: 'left', concreteColour: '#a89a84' }), triple(.18, 2.6, .8, 1.3), overhead(.38, 2.8, 2, 'left')],
    planting: [bush(.98, 3.2, 2.4, '#8fa84c', 1.7)],
  }],
]);
picture(4906, '10th Street', [1178.85, 961.79], [], [
  // Pale sea-grey board-sided ranch, slate-blue hip roof, dark green shutters.
  [6995454, { wall: 'siding', wallColour: '#c3d3cf', roofColour: '#5f6675', trim: '#d9e2df', shutters: '#3c5149', roof: 'hip', garage: { type: 'attached', doors: 1, wide: false, side: 'right', faces: 'street', colour: '#dfe5e3' }, porch: 'stoop' }],
]);

// ================================================= East Bridge Street

P = lot(1178.5, 1422.39, 3.124, 239.76, 239.68, 16.5); Q = lot(1163.09, 1419.22, 3.138, 240.397, 240.49, 20);
picture(4907, 'East Bridge Street', [1168.12, 1443.65], [
  // White cottage under a red steel roof that sweeps down over the porch: brown
  // spindle rails, red skirting, dark doors along the back wall.
  [207871718, {
    parts: [P(-4.8, 4.8, -5.3, 5.3, 2.7, 4.6, 'gable', 'u')], style: mainPorch(steelRoof(siding(white, '#c2443c', trim), .3)), fit: inside(P.raise(.5, '#a8403a', 'metal')),
    add: [under(0, 1, 2.8, 3, { postWidth: .16, postTrim: false, postColour: '#5a463c', railing: [0, .94], colour: '#5f4a3e', deckColour: '#6a5546', skirtColour: '#a8403a', stepSide: 'right' }), door(.08, '#4a4744', .4), man(.24, 'front', '#cfcac0'), framed(sash(.42, .9, null, .9, 1.1), '#4a3a34'), sash(.72, .9, null, .8, 1.2), sash(.2, .7, null, 1, .95, 'left')],
  }],
  // Weathered white wide-plank building: blue steel roof edge, one white door
  // between two dark-cased sashes, plank ramp.
  [184700223, {
    parts: [Q(-5.1, 5.1, -4.9, 4.9, 3.1, 5, 'gable', 'v')], style: steelRoof(siding('#e9e8e6', '#4a6494', '#4a5f8c'), .3), fit: Q.raise(.12, '#d9d8d2'), entryWalk: Q.walk(.4, 5, 1, 7.6),
    add: [{ ...sash(.235, 1, null, .95, 1.25), casingColour: '#5c4c48' }, man(.505, 'front', white), { ...sash(.785, 1.1, null, .95, 1.35), casingColour: '#6a4038' }, boards('front', 0, 1, 2.82, 2.98, '#6a5a55', 'wood'), boards('front', .86, .995, 1.75, 2.05, '#77675f', 'wood'), boards('front', .57, .7, 1, 1.3, '#77675f', 'wood'), ...lights('left', [.3, .7])],
  }],
]);
P = lot(1186.88, 1459.38, 6.306, 240.262, 240.27, 13.75);
picture(4908, 'East Bridge Street', [1168.12, 1443.65], [
  // White lap cottage, grey shingles with dark boards at the eaves: tall sashes in
  // the gabled wing and black brick-pattern roll siding on the part behind.
  [992097331, {
    parts: [P(-5.9, 1.2, -5.5, 5.7, 3, 5.4, 'gable', 'v'), P(1.2, 6, -5.5, 2, 2.7, 4.9, 'gable', 'u')], style: siding('#e6e6e4', '#a9aaab', '#46464a'), fit: base(.12),
    add: [framed(sash(.27, 1, null, .75, 1.7), '#5a4a42'), framed(sash(.13, .7, null, .8, 1.6, 'right'), '#5a4a42'), boards('front', .61, 1, -.08, 2.4, '#4f5056', 'brick'), boards('right', .34, .8, -.08, 2.3, '#4f5056', 'brick'), man(.88, 'right', white), sash(.8, .6, null, 1, .8), ...lights('left', [.3, .7])],
  }, 4809, 4848],
]);
P = lot(1149.47, 1486.81, .012, 240.43, 240.35, 40.5); Q = lot(1129.71, 1482.09, .012, 240.323, 240.52, 36);
picture(4909, 'East Bridge Street', [1168.12, 1443.65], [
  // Mini-storage rows: a long blank wall of grey ribbed steel with a blue eave, and
  // the gabled row beside it with seven blue doors under its sign.
  [375703249, {
    kind: 'industrial', from: 'house', parts: [P(-2.1, 2.1, -30.5, 30.5, 2.6, 3.1, 'gable', 'v')], style: { ...steelRoof(siding('#93949b', '#d3cabd', '#4a6282'), .3), wall: 'wood' }, fit: { ...P.raise(.05), blankFaces: ['front', 'left', 'back'] },
    add: Array.from({ length: 16 }, (_, i) => overhead(.035 + i * .062, 2.6, 2.1, 'right', '#3f5a96')),
  }, 4809],
  [986566895, {
    kind: 'industrial', from: 'house', parts: [Q(-6.4, 6.4, -20.3, 20.3, 2.6, 4.5, 'gable', 'v')], style: { ...steelRoof(siding('#d9d8d3', '#d3cabd', '#4a6282'), .3), wall: 'wood' }, maxDistance: 40,
    fit: { ...Q.raise(.05), blankFaces: ['front', 'back'], signText: 'STORAGE', signAt: { face: 'front', u0: .4, u1: .6, y0: 2.45, y1: 3.4, board: '#eceef2', ink: '#33466f' } },
    add: Array.from({ length: 7 }, (_, i) => man(.14 + i * .12, 'front', '#3f5a96', 1)).concat(...['left', 'right'].map(face => Array.from({ length: 11 }, (_, i) => overhead(.05 + i * .09, 2.6, 2.1, face, '#3f5a96')))),
  }],
]);

// ================================================= Walnut Street

P = lot(-25.27, 1493.18, 4.709, 238.867, 238.95, 17);
picture(4910, 'Walnut Street', [-48.19, 1498.5], [
  // White lap Cape, sand-brown shingles sweeping low at the right: street gable
  // with one upper sash, gabled entry alcove between two wide windows.
  [966989366, {
    storeys: 1.5, parts: [P(-4.2, 4.3, -5.4, 6.3, 3.1, 7.6, 'gable', 'u'), P(-4.1, .8, -.5, 6.7, 3.1, 6.7, 'gable', 'v'), P(-4.2, 4.3, -6.7, -5.4, 2.6, 3, 'shed', 'u')],
    style: siding(white, '#b39b7f', trim), fit: P.raise(.45, '#a89a8c'), entryWalk: P.walk(1.3, 8, 1.2),
    add: [triple(.25, 1.75, .6, 1.5), pair(.85, 1.5, .8, 1.35), { ...sash(.32, .85, null, 3.45, 1.25), gable: true }, door(.59, '#b98a5a', .3), porch(.44, .71, 1, 'gable', 2, { postWidth: .3, postTrim: false, colour: trim, roofRise: 1.25, gableFill: true, gableColour: white, gableMaterial: 'siding', roofColour: '#b39b7f', surveyedSupports: true, concreteColour: '#a08a72' }), drain(.985),
      sash(.3, .9, null, .9, 1.4, 'left'), sash(.66, .9, null, .9, 1.4, 'left'), sash(.3, .9, null, .9, 1.4, 'right'), sash(.7, .9, null, .9, 1.4, 'right')],
    planting: [bush(.12, 1.8, .5, '#8fa84c', .7), bush(.32, 1.4, .5, '#8fa84c', .6)],
  }],
]);
gone.push([919938610, { views: [4910], seen: 'graded bare soil from the walk back to a plank fence, no house', at: [-17.88, 1475.71] }]);

P = lot(-24.48, 1522.9, 4.729, 237.832, 237.94, 17.75);
picture(4911, 'Walnut Street', [-48.19, 1498.5], [
  // Blue Queen Anne with white trim and copper eaves: gabled north wing with
  // arched lights, glazed entry porch, tall hipped centre, round corner tower
  // under a slate cone and a white-railed porch wrapping the south corner.
  [39670399, {
    storeys: 2, parts: [P(-12.2, -4.5, -6, 5.7, 6.4, 9, 'gable', 'u'), P(-4.6, 9.1, -7, 7, 6.6, 11, 'hip', 'u'), P(9, 12.2, -5.8, 5.8, 6.3, 8.4, 'gable', 'u'), P(5.4, 8.4, 4, 7, 7.2, 11.6, 'spire', 'v')],
    style: siding('#4b6d8a', '#6d7078', trim), fit: P.raise(.8, '#8a857c', 'stone'), driveway: P.drive(-15.4, -6, 6),
    add: [porch(.03, .27, 1.8, 'hip', 0, { enclosed: true, porchWindows: true, doorColour: white, roofColour: '#8f5f48', roofRise: .7, stepSide: 'left', railing: [0, 0] }), sash(.17, .9, null, 3.65, 1.5), sash(.37, .95, null, .8, 1.9), sash(.5, .95, null, .8, 1.9), sash(.37, .95, null, 3.7, 1.6), sash(.5, .95, null, 3.7, 1.6), door(.62, '#3c4a58', .9),
      triple(.78, 2.2, .7, 1.8), pair(.78, 1.6, 3.7, 1.6), sash(.93, .9, null, 3.65, 1.5), porch(.57, .87, 2.3, 'shed', 5, { hipped: true, roofRise: .9, roofColour: '#6d7078', postWidth: .24, railing: true, stepAt: .13, treadWidth: 1.7, skirtColour: '#8a857c' }),
      { ...sash(.62, .8, null, .8, 1.6, 'left'), style: 'arched' }, { ...sash(.86, .8, null, .8, 1.6, 'left'), style: 'arched' }, sash(.88, .8, null, 3.65, 1.5, 'left'), { ...gableLight(.5, .7, 6.4, 1.1, 'left'), style: 'arched' },
      ...[.05, .95].map(u => drain(u)), boards('front', 0, 1, 5.24, 5.36, '#dfe3e6', 'wood'), sash(.45, .9, null, .8, 1.7, 'right'), sash(.45, .9, null, 3.65, 1.5, 'right')],
    planting: [bush(.05, 1.4, 2.4, '#6d8a45', .7), bush(.2, 2.2, 2.3, '#5f7f38', .7), bush(.4, 2.6, .9, '#5f7f38', .6)],
  }],
]);

P = lot(-70.5, 1510.61, 1.567, 238.444, 238.34, 21.5); Q = lot(-70.12, 1529.94, 3.139, 237.808, 237.76, 15.5);
picture(4912, 'Walnut Street', [-48.19, 1498.5], [
  // Church hall: red brick front with glazed entrance up a dark-railed concrete
  // landing, cream vertical steel above and along the sides, white steel roof.
  [142654311, {
    parts: [P(-5.3, 5.3, -8.8, 8.8, 3.7, 5.4, 'gable', 'v')], style: steelRoof({ ...siding('#dccfa6', '#e9ebea', '#e6dcbc'), wall: 'wood' }, .3), fit: { ...P.raise(1.05, '#cfc5a6'), blankFaces: ['front'] }, entryWalk: P.walk(-1.5, 10.8),
    add: [boards('front', 0, 1, -.08, 2.5, '#93564a', 'brick'), glass('front', .37, .55, .05, 2.1, '#dfe2e2'), man(.48, 'front', '#4c5258', 1), glass('front', .59, .55, .05, 2.1, '#dfe2e2'), vent(.5, 2.95, 'front', 1, .55, '#cdbf94'), porch(.3, .64, 1.9, 'none', 0, { concreteColour: '#8b857b', railing: true, colour: '#33322f', railPattern: 'open', stepSide: 'left' }), boards('front', .06, .13, .15, .5, '#c9b9a6', 'stone'),
      ...[.13, .3, .47, .64, .83].map(u => framed(sash(u, .75, null, 1.45, .8, 'right'), '#4c5258')), ...[.2, .5, .8].map(u => framed(sash(u, .75, null, 1.45, .8, 'left'), '#4c5258')), drain(.985)],
    planting: [bush(.1, 1.5, 1, '#5f7f38', 1.2), bush(.76, 1.5, .9, '#5a6a40', 1.2)],
  }],
  // The chapel beside it: fieldstone walls, a steep brown roof with a small cross,
  // low paired lights along the side.
  [1064930033, {
    parts: [Q(-12.1, 12.1, -5.4, 1.9, 2.6, 7.2, 'gable', 'u'), Q(-12.1, .3, 1.9, 5.4, 2.6, 3.8, 'shed', 'u'), Q(10.9, 11.9, -2.3, -1.3, 6.9, 7.9, 'spire', 'u', { crossFinial: { height: 1.3, width: .6 } })],
    style: { ...siding('#a39680', '#83706a', '#d9d3c4'), wall: 'stone' }, fit: { ...Q.raise(.15), blankFaces: ['right'] },
    add: [.175, .275, .37, .47, .6, .72, .84].map(u => ({ ...pair(u, 1.2, 1.05, .85, 'back') })).concat([pair(.62, 1.2, 1.05, .85), pair(.75, 1.2, 1.05, .85), pair(.88, 1.2, 1.05, .85), man(.42, 'front', '#6a4a3a', 1.6), pair(.12, 1.2, 1.05, .85), pair(.26, 1.2, 1.05, .85)]),
    planting: [shrub(.75, 2.6, 1.3, 'right', '#35452a'), shrub(.95, 2.4, 1.3, 'right', '#35452a')],
  }],
]);

// ================================================= Crescent Drive

picture(4913, 'Crescent Drive', [-759.17, 2357.63], [], [
  // White ranch deep under a maple, brown-tan hip roof.
  [388399876, { wall: 'siding', wallColour: white, roofColour: '#a48f83', trim, roof: 'hip', porch: 'recessed' }],
]);
P = lot(-749.38, 2380.61, 6.223, 225.434, 225.48, 19.25);
picture(4914, 'Crescent Drive', [-759.17, 2357.63], [
  // Butter-yellow vinyl ranch, taupe shingles: black shutters, dark ramp to the
  // entry and a projecting two-door garage under a vented gablet.
  [802496076, {
    parts: [P(-9.6, 9.7, -5.9, 2.8, 3, 4.8, 'gable', 'u'), P(1, 9.7, 2.8, 6.4, 2.7, 4.5, 'gable', 'v')],
    style: siding('#ebe2c4', '#91877f', trim), fit: inside(base(.35, '#5f6562')), driveway: P.drive(5.6, 6.4, 6.6),
    add: [shut(pair(.1, 1.8, 1.1, .9), '#26282c'), shut(triple(.38, 2.8, .7, 1.6), '#26282c'), stoop(.42, .54, 1.3, { railing: true, colour: '#33322f', deckColour: '#6f6a64', railPattern: 'horizontal', ramp: { side: 'left', length: 3, width: 1.1 } }), door(.51, white, .5), man(.61, 'front', white), overhead(.725, 2.6, 2.05), overhead(.89, 2.7, 2.05), vent(.765, 3.35, 'front', .5, .55, '#a9adb3'), drain(.28)],
  }],
], [
  // Pale yellow neighbour: brown-grey hip roof, black shutters, white garage door.
  [450461870, { wall: 'siding', wallColour: '#e6e1ca', roofColour: '#968678', trim, shutters: '#2a2c30', roof: 'hip', garage: { type: 'attached', doors: 1, wide: true, side: 'right', faces: 'street', colour: '#efefec' }, porch: 'stoop' }],
]);
P = lot(-774.27, 2379.96, 6.234, 226.58, 226.48, 19);
picture(4915, 'Crescent Drive', [-759.17, 2357.63], [
  // Slate-blue ranch under a silver steel hip roof: white-cased windows with
  // dark shutters, red door, white garage door at the end.
  [411500874, {
    extra: { front: 6.234 }, parts: [P(-9, 9, -4.8, 4.8, 2.9, 4.8, 'hip', 'u')], style: steelRoof(siding('#7f92a5', '#bcbfc2', trim), .35), fit: base(.45, '#71839a'), driveway: P.drive(7.3, 4.8, 3.4),
    add: [shut(pair(.185, 1.8, 1.15, 1), '#434a58'), shut(sash(.345, .95, null, 1.15, 1), '#434a58'), shut(three(.555, 2.7, .7, 1.5), '#434a58'), door(.71, '#b5473a', .3), overhead(.9, 2.5, 2), stoop(.67, .78, 1.3, { concreteColour: '#8f5f4c' }), sash(.2, .8, null, 1.1, 1, 'left'), sash(.7, .8, null, 1.1, 1, 'left'), drain(.1)],
    planting: [bush(.08, 1.2, .7, '#5f7f38', 1.1), bush(.64, 1, .8, '#7d9a4c', 1)],
  }],
]);
P = lot(-765.41, 2337.66, 3.022, 226.85, 226.78, 18);
picture(4916, 'Crescent Drive', [-759.17, 2357.63], [
  // Red-brown brick ranch, sand-grey hip roof: wide white garage door at the left,
  // recessed entry on a white scrolled post, white board shutters.
  [336109603, {
    extra: { front: 3.022 }, parts: [P(-9.8, 9.8, -5.3, 5.3, 2.8, 4.8, 'hip', 'u')], style: brick('#8a6352', '#aa9b8e', trim), fit: P.raise(.3, '#ddd8cc'), driveway: P.drive(-6.7, 5.3, 6.2),
    add: [overhead(.155, 4.5, 2.2), door(.445, '#e3dcc8', .3), porch(.31, .5, 1.3, 'none', 1, { ...iron('#e9e8e2'), postAt: .92, concreteColour: '#b8aea0' }), shut(pair(.59, 1.2, .9, 1.3), white), shut(sash(.765, .95, null, 1.05, 1.1), white), shut(sash(.925, .95, null, 1.05, 1.1), white), drain(.99), sash(.5, .9, null, 1, 1.1, 'right')],
  }],
]);

// ================================================= Hoyt Drive

P = lot(-1360.33, 1504.64, -.009, 224.59, 224.67, 22);
picture(4919, 'Hoyt Drive', [-1336.34, 1474.09], [
  // Cream lap house turned to Hoyt Drive, grey shingles: lower garage wing with a
  // dark door, black double doors with side lights, dark-shuttered sashes.
  [1630820726, {
    extra: { front: -.009 }, storeys: 1.5, parts: [P(-10.9, -4.4, -4.2, 8, 2.6, 4.6, 'gable', 'u'), P(-4.4, 10.8, -4.1, 8.2, 2.8, 6.3, 'gable', 'u')],
    style: siding('#e6e0cf', '#96959a', trim), fit: base(.2),
    add: [man(.33, 'front', '#4a4b4e'), sash(.37, .5, null, 1.6, .65), sash(.405, .5, null, 1.6, .65), { ...man(.505, 'front', '#3c3f44', 1.7), double: true, sidelights: true }, shut(sash(.635, 1, null, .5, 1.6), '#44474c'), shut(sash(.735, 1, null, .5, 1.6), '#44474c'), shut(sash(.87, .9, null, .5, 1.6), '#44474c'), pair(.13, 1.5, .9, 1.2), stoop(.46, .55, 1), P.chimney(1, 1.6, 6.9, '#7b6a62', .9, .6)],
    planting: [bush(.08, 3, 1.5, '#5f7f38', 2.6), bush(.43, 1.6, .9, '#7d9a4c', .7), bush(.6, 1.2, .8, '#5f7f38', .6), bush(.7, 1.4, .8, '#5f7f38', .7)],
  }],
]);
P = lot(-1359.83, 1448.8, 3.119, 223.827, 224, 25.25);
picture(4920, 'Hoyt Drive', [-1336.34, 1474.09], [
  // Weathered pink-brown brick under a tall slate-grey hip roof: white terrace in
  // the angle, sidelit entry beside a white bow window, garage at the west end.
  [78104741, {
    parts: [P(-11.5, -6.4, -7.2, 6.9, 2.8, 4.8, 'hip', 'v'), P(-6.4, 11.5, -7.2, 5, 2.8, 6.4, 'hip', 'u'), P(3.2, 11.5, -6, 7.6, 2.8, 5.9, 'hip', 'v')],
    style: brick('#93705f', '#757982', trim), fit: inside(base(.2)), driveway: P.drive(14.6, -3, 5),
    add: [pair(.115, 1.6, .5, 1.5), { ...man(.42, 'front', '#4c5866', 1), sidelights: true }, triple(.545, 2.1, .3, 1.9), porch(.5, .59, .6, 'shed', 0, { roofOnly: true, roofRise: .3, roofColour: '#e6e6e4' }), framed(pair(.78, 1.7, .5, 1.6), '#e6dcc3'), porch(.23, .63, 3, 'none', 0, { concreteColour: '#dfe1e2', steps: 0 }), overhead(.55, 4.6, 2, 'right', '#5b4a44'), drain(.215)],
    planting: [bush(.65, 2, 1, '#8a9a4c', 1.2), bush(.86, 2, 1, '#8a9a4c', 1.2), bush(.05, 2, .9, '#5f7f38', .8)],
  }],
]);
const endGarage = side => ({ type: 'attached', doors: 1, wide: true, side, faces: 'side', colour: '#efefec' });
picture(4917, 'Hoyt Drive', [-1336.34, 1474.09], [], [
  // Red brick ranch on the corner: grey hip roof with wide white eaves, garage door with lights in its north end.
  [75556610, { wall: 'brick', wallColour: '#a25a4a', roofColour: '#92959a', trim, roof: 'hip', chimney: 'brick', garage: endGarage('left'), details: ['garage-windows'], porch: 'stoop' }],
]);
picture(4918, 'Hoyt Drive', [-1336.34, 1474.09], [], [
  // White ranch whose garage opens on its south end, grey hip roof with a louvred cupola, screened porch behind.
  [1529270355, { wall: 'siding', wallColour: white, roofColour: '#92959c', trim, roof: 'hip', garage: endGarage('right'), porch: 'recessed' }],
]);

// ================================================= Northwood Terrace

P = lot(-1162.69, 1314.34, 4.712, 231.225, 230.99, 21.25);
picture(4921, 'Northwood Terrace', [-1191.25, 1322.25], [
  // White wide-lap ranch, blue-grey hip roof: open double garage at the left, red
  // door beside a grid-paned picture window, cedar board shutters.
  [71473401, {
    style: siding(white, '#868c95', trim), fit: P.raise(.55, '#d5d6d3'), driveway: P.drive(-7, 5, 5.4),
    add: [overhead(.175, 4.8, 2.15, 'front', '#33302e', { openDepth: 5 }), shut(pair(.405, 1.6, 1.15, .95), '#c19a70'), door(.515, '#b5473a', .5), triple(.64, 3, .55, 1.65), shut(pair(.845, 1.6, 1.15, .95), '#c19a70'), stoop(.49, .55, 1.1), drain(.02), drain(.98)],
    planting: [bush(.7, 1, .7, '#5f7f38', .6), bush(.8, 1, .7, '#5f7f38', .6)],
  }],
], [
  // Low neighbour: tan-brown hip roof, cream front with red-brown shutters, greige sides.
  [71987099, { wall: 'siding', wallColour: '#d5ccb8', roofColour: '#b3a092', trim, shutters: '#7d4a44', roof: 'hip', garage: { type: 'attached', doors: 1, wide: false, side: 'right', faces: 'street', colour: '#efefec' }, porch: 'stoop' }],
]);
P = lot(-1160.4, 1346.2, 5.124, 232.205, 232.37, 24);
picture(4922, 'Northwood Terrace', [-1191.25, 1322.25], [
  // Tall white Colonial end-on to the bend: steep gable, four sashes with
  // blue-grey shutters, lower wing behind.
  [74199023, {
    extra: { front: 5.124 }, storeys: 2, parts: [P(-4.7, 4.7, -2, 12.9, 4.3, 8.9, 'gable', 'v'), P(-4.7, 4.7, -12.9, -2, 2.9, 5.6, 'gable', 'v')],
    style: siding(white, '#8a8784', trim), fit: base(.35, '#c9c0ae'),
    add: [.22, .78].map(u => shut(sash(u, 1, null, .75, 1.6), '#8f99a8')).concat([.35, .65].map(u => ({ ...shut(sash(u, 1, null, 3.7, 1.45), '#8f99a8'), gable: true })), lights('left', [.55, .7, .85]), lights('right', [.12, .28]), [man(.42, 'right', '#7a4a42', 1), overhead(.72, 4.8, 2.1, 'right')]),
  }],
]);

P = lot(-1212.37, 1341.03, 1.57, 229.659, 229.92, 23.25); Q = lot(-1213.14, 1307.24, 1.57, 228.487, 228.48, 23.75);
picture(4923, 'Northwood Terrace', [-1191.25, 1322.25], [
  // Red brick ranch, taupe shingles: open carport bay at the left, recessed entry,
  // street gable at the right with two white-shuttered sashes over a clipped hedge.
  [72847753, {
    parts: [P(-12, 6.3, -4.5, 5.6, 2.6, 4.7, 'gable', 'u'), P(6.3, 12, -4.5, 7.2, 2.7, 4.8, 'gable', 'v'), P(-3.3, 3.3, -7.2, -4.5, 2.5, 3.4, 'shed', 'u')],
    style: brick('#9a5d4e', '#9d9189', trim), fit: inside(base(.25)), driveway: P.drive(-7.6, 5.6, 5),
    add: [overhead(.185, 5.4, 2.1, 'front', '#3b3430', { openDepth: 5 }), door(.43, white, .7), pair(.58, 1.6, .8, 1.25), ...[.71].map(u => boards('front', u, u + .018, 1.3, 1.9, '#e6e2d6', 'wood', { projection: .06 })), shut(sash(.83, .95, null, .95, 1.3), white), shut(sash(.945, .95, null, .95, 1.3), white), stoop(.39, .47, 1.1),
      shut(sash(.24, .8, null, .95, 1.3, 'right'), white), shut(sash(.6, .8, null, 1.15, .95, 'right'), white), drain(.99)],
    planting: [bush(.82, 3, .9, '#54703a', .95), bush(.94, 2.4, .9, '#54703a', .95)],
  }],
]);
picture(4924, 'Northwood Terrace', [-1191.25, 1322.25], [
  // White ranch behind its maple: small high sashes, a raised brick walk to the
  // picture window and a wide garage door at the right, three clipped yews.
  [72848888, {
    style: siding(white, '#adaaa4', trim), fit: Q.raise(.4), driveway: Q.drive(8.4, 6, 5.4),
    add: [sash(.06, .8, null, 1.35, .8), sash(.13, .8, null, 1.35, .8), sash(.2, .8, null, 1.35, .8), door(.36, white, .5), triple(.48, 2.6, .8, 1.35), overhead(.86, 4.8, 2.1), stoop(.32, .72, 1.6, { concreteColour: '#8f6a58' }), sash(.3, .8, null, .85, 1.05, 'left')],
    planting: [bush(.07, 1.8, 1, '#3c5a30', 1.1), bush(.17, 1.8, 1, '#3c5a30', 1.1), bush(.27, 1.6, 1, '#3c5a30', 1.1)],
  }],
]);

// ================================================= Polk Street

P = lot(-1417.93, 1361.95, 3.113, 222.474, 222.82, 17.75);
picture(4925, 'Polk Street', [-1431.18, 1384.08], [
  // White ranch under the oaks: brown shingles, brick wainscot at the left, a
  // wall of tall plate-glass lights, garage door tucked under the eave.
  [79895033, {
    style: siding(white, '#7d716a', trim), fit: P.raise(.35, '#a59b8f'), driveway: P.drive(6.7, 5.5, 3.4),
    add: [wainscot('front', 0, .24, .95, '#8d6050'), framed(sash(.115, 1, null, 1.05, 1.25), '#6b6f76'), ...[.29, .37, .45, .53, .61, .675].map(u => glass('front', u, u > .66 ? .9 : 1.35, .3, 2.05, '#e9e8e2')), door(.745, '#dfe3e6', .3), overhead(.87, 2.5, 2), porch(.79, 1, 1.1, 'none', 2, { colour: trim, postWidth: .16, surveyedSupports: true, railing: false }), sash(.4, .8, null, 1, 1.2, 'left')],
    planting: [bush(.27, 2.8, .9, '#54703a', 1), bush(.6, 5, .9, '#54703a', 1)],
  }],
]);
P = lot(-1417.69, 1407.11, 6.255, 222.742, 222.84, 20.75);
picture(4926, 'Polk Street', [-1431.18, 1384.08], [
  // Cream vinyl ranch, brown shingles: two-window street gable whose garage door
  // faces the drive, dark red door in the corner, wine-brown shutters.
  [73257533, {
    style: siding('#ebe7dc', '#93837b', trim), fit: base(.3), driveway: P.drive(4, 6, 6),
    add: [shut(sash(.15, 1, null, 1, 1.05), '#77564f'), shut(sash(.36, 1, null, 1, 1.05), '#77564f'), overhead(.2, 4.9, 2.1, 'right'), man(.555, 'front', '#5a2f30'), shut(sash(.725, 1.05, null, 1.05, 1.05), '#77564f'), shut(sash(.9, 1.05, null, 1.05, 1.05), '#77564f'), stoop(.51, .6, 1.2), drain(.985)],
    planting: [bush(.02, 1.1, .7, '#4c6630', 1.3), bush(.17, 2.4, .8, '#7f9a5c', .7), bush(.38, 2.2, .8, '#7f9a5c', .7), bush(.47, 1, .7, '#4c6630', 1.4), bush(.68, 1.3, .8, '#54703a', .9), bush(.78, 1, .8, '#54703a', .7), bush(.88, 1.2, .8, '#6d8a45', .9)],
  }],
], [
  // Orange brick ranch seen through the ornamental trees, grey roof.
  [77663066, { wall: 'brick', wallColour: '#a5695a', roofColour: '#a5a29d', trim, porch: 'stoop' }],
]);
P = lot(-1447.93, 1409.8, 6.277, 221.87, 222.05, 18);
picture(4927, 'Polk Street', [-1431.18, 1384.08], [
  // Long cream board-and-batten ranch, umber hip roof: rust-red shutters, dark
  // red door on brick steps, white multi-light bow beside it, junipers.
  [73883138, {
    extra: { front: 6.277 }, parts: [P(-12.5, 12.5, -.9, 8.2, 2.9, 4.9, 'hip', 'u'), P(-4, 4.5, -8.4, -.9, 2.9, 4.5, 'gable', 'v')],
    style: { ...siding('#ede6d1', '#80706a', '#e4dcc4'), wall: 'wood' }, fit: base(.35),
    add: [shut(framed(pair(.115, 1.7, 1.15, 1), trim), '#7d4340'), shut(framed(pair(.27, 1.7, 1.15, 1), trim), '#7d4340'), shut(door(.41, '#6e2a2c', .3), '#7d4340'), shut(grid(triple(.565, 2.8, .55, 1.65), [3, 4]), '#7d4340'), shut(framed(pair(.72, 1.6, 1.15, 1), trim), '#7d4340'), shut(framed(pair(.86, 1.6, 1.15, 1), trim), '#7d4340'), stoop(.37, .45, 1.4, { concreteColour: '#8f6456' }),
      shut(framed(sash(.75, .85, null, .9, 1.3, 'left'), trim), '#7d4340'), shut(framed(sash(.3, .85, null, .9, 1.3, 'left'), trim), '#7d4340'), P.chimney(-1, 3.4, 5.3, '#4c4a4c', 1.5, .6)],
    planting: [bush(.25, 4.6, 1.8, '#4c5f34', 2), bush(.72, 2.8, 1.4, '#6d8a45', 1.4)],
  }],
]);
P = lot(-1453.37, 1358.39, 3.113, 221.115, 221.2, 22.25);
picture(4928, 'Polk Street', [-1431.18, 1384.08], [
  // Brown brick house deep under the oaks: three white garage doors with clipped
  // corners, grey shingles, green gable end, taller wing at the left.
  [76096389, {
    storeys: 1.5, parts: [P(-12, -3.7, -10.8, 10.4, 3.4, 6.9, 'gable', 'v'), P(-3.7, 11.9, -3.4, 4.7, 3.1, 6, 'gable', 'u')],
    style: { ...brick('#80604f', '#97928f', trim), wall2: { where: 'gables', material: 'siding', colour: '#7f9282' } }, fit: base(.2), driveway: P.drive(-3, 11, 5),
    add: [overhead(.53, 2.7, 2.15), overhead(.68, 2.7, 2.15), overhead(.83, 2.7, 2.15), door(.4, '#4a4744', .4), shut(pair(.1, 1.5, .8, 1.4), '#3a3d44'), shut(pair(.25, 1.5, .8, 1.4), '#3a3d44'), { ...shut(sash(.175, 1, null, 3.6, 1.25), '#3a3d44'), gable: true }, porch(.36, .44, 1.4, 'none', 0, { railing: true, colour: trim })],
    planting: [bush(.47, 2, 1.2, '#5f7f38', .8), bush(.6, 2.4, 1.4, '#5f7f38', .9), bush(.94, 2, .9, '#4c6630', 1.2)],
  }],
]);

// ================================================= Grandview Street

P = lot(-1269.44, 1187.04, 4.733, 218.835, 219.1, 21.25);
picture(4929, 'Grandview Street', [-1296.15, 1196.27], [
  // White wide-lap ranch under orange-tan shingles: brick-red board shutters,
  // picture window, broad stone steps, garage door at the left.
  [76968888, {
    extra: { front: 4.733 }, style: siding(white, '#c99574', trim), fit: base(.35, '#d9d3c4'), driveway: P.drive(-6.4, 4.5, 3.2),
    add: [overhead(.145, 2.8, 2), shut(triple(.365, 2.8, .95, 1.4), '#96685b'), door(.51, white, .7), shut(pair(.675, 1.6, 1.3, 1.1), '#96685b'), shut(pair(.865, 1.7, 1.3, 1.1), '#96685b'), stoop(.41, .59, 1.6, { concreteColour: '#b59a84' }), drain(.245)],
    planting: [bush(.235, 2.8, 1.6, '#4c7030', 1.4), bush(.97, 3.4, 1.2, '#4c7030', 1.8), bush(-.06, 3.2, -1, '#54703a', 2.6)],
  }],
], [
  // Umber brick ranch at the bend, pale silver hip roof, white garage door and a red-leaved shrub.
  [73368238, { wall: 'brick', wallColour: '#7a6051', roofColour: '#bdbab2', trim, roof: 'hip', garage: { type: 'attached', doors: 1, wide: false, side: 'left', faces: 'street', colour: '#efefec' }, porch: 'stoop' }],
]);
P = lot(-1315.75, 1218.01, 1.584, 218.336, 218.95, 20);
picture(4930, 'Grandview Street', [-1296.15, 1196.27], [
  // Warm grey lap ranch on the slope: white board shutters, two white garage
  // doors at the left, grey-tan hip roof, three windows on the south end.
  [71172166, {
    style: siding('#a3a39c', '#aaa29b', trim), fit: P.raise(.35, '#b3a592', 'block'), driveway: P.drive(-7.4, 3, 6),
    add: [overhead(.115, 2.6, 2.05), overhead(.25, 2.6, 2.05), sash(.36, .8, null, 1.15, 1.05), door(.46, white, .7), shut(pair(.56, 1.2, 1.15, 1.05), white), shut(sash(.7, .9, null, 1.25, .95), white), shut(sash(.88, .9, null, 1.25, .95), white), stoop(.43, .49, 1.1),
      shut(sash(.28, .85, null, 1.3, 1, 'right'), white), shut(triple(.47, 1.6, 1.3, 1, 'right'), white), shut(sash(.7, .85, null, 1.3, 1, 'right'), white), drain(.1, 'right')],
    planting: [shrub(.45, 3.2, 1.6, 'right', '#8fa060'), bush(.6, 2, 1.2, '#4c5f34', 1.5)],
  }],
]);
P = lot(-1314.66, 1190.86, 1.592, 217.231, 217.6, 18.75); Q = lot(-1313.18, 1162.76, 1.598, 217.186, 217.54, 17.25);
picture(4931, 'Grandview Street', [-1296.15, 1196.27], [
  // Sage-grey vinyl ranch, taupe shingles: white garage door, white board
  // shutters, wreathed storm door and rhododendrons along the walk.
  [74433885, {
    extra: { front: 1.592 }, style: siding('#949789', '#9f978f', trim), fit: base(.25), driveway: P.drive(-5.5, 4.6, 5.4), entryWalk: P.walk(4.8, 5.4, 1, 7.4, -1.6),
    add: [overhead(.18, 4.7, 2.05), { kind: 'lantern', u: .35, face: 'front', y: 1.8 }, shut(grid(sash(.46, .95, null, .85, 1.2), [3, 4]), white), shut(sash(.63, .95, null, .85, 1.2), white), door(.775, white, .8), shut(pair(.905, 1.3, .85, 1.2), white), { kind: 'lantern', u: .82, face: 'front', y: 1.8 }, stoop(.74, .81, 1), drain(.4)],
    planting: [bush(.38, 1.5, 1, '#6d8a4a', 1), bush(.555, 1.6, 1, '#6d8a4a', 1), bush(.72, 1.5, 1, '#6d8a4a', 1), bush(.9, 1.9, 1, '#6d8a4a', 1.1), shrub(.1, 2.6, 1.6, 'right', '#54703a')],
  }],
  // White vinyl cottage beyond it, brown shingles, rust shutters, timber porch at the south end.
  [75737799, {
    parts: [Q(-8.1, -2.4, -5.2, 3.2, 2.95, 5, 'gable', 'u'), Q(-2.4, 4, -5.2, 3.2, 2.95, 5, 'gable', 'u'), Q(4, 8, -5.2, 2.4, 2.95, 5, 'gable', 'u'), Q(-2.4, 4, 2, 5.4, 2.8, 3.9, 'gable', 'v')], style: siding(white, '#8a8074', trim), fit: base(.35),
    add: [shut(sash(.12, .85, null, .75, 1.35), '#8a4a44'), shut(sash(.28, .85, null, .75, 1.35), '#8a4a44'), shut(triple(.53, 2.4, .75, 1.35), '#8a4a44'), door(.82, white, .6), porch(.77, .98, 2.6, 'shed', 2, { colour: '#a49680', roofColour: '#c9ccd0', postWidth: .14, deckColour: '#8f8674', roofRise: .4 }),
      sash(.09, .8, null, .8, 1.4, 'left'), sash(.67, .8, null, .8, 1.4, 'left'), vent(.38, 3.1, 'left', .5, .7, '#d9d9d5')],
  }],
]);

// ================================================= Hillcrest Street

P = lot(-1054.05, 2455.11, 4.702, 218.892, 219, 18); Q = lot(-1054.21, 2479.55, 4.701, 217.91, 218.02, 17.5);
picture(4932, 'Hillcrest Street', [-1078.74, 2478.0], [
  // Dove-grey split-foyer: jettied upper floor with black-shuttered pairs, entry
  // landing with white rails, two garage doors with fan lights below.
  [1567668158, {
    storeys: 2, style: { ...siding('#c2c2c2', '#9d9da2', trim), details: ['garage-windows'] }, fit: P.raise(-.85), driveway: P.drive(3.6, 5.5, 6.4),
    add: [shut(pair(.13, 1.7, 3.05, 1.35), '#2a2b2f'), shut(pair(.555, 1.7, 3.05, 1.35), '#2a2b2f'), shut(pair(.845, 1.7, 3.05, 1.35), '#2a2b2f'), overhead(.605, 2.9, 2), overhead(.845, 2.9, 2), { ...door(.36, white, .7), elevation: 1.5, sidelights: true }, boards('front', 0, 1, 2.12, 2.24, trim, 'wood', { projection: .12 }),
      porch(.2, .47, 1.8, 'none', 0, { elevation: 1.45, railing: [.25, 1], colour: trim, deckColour: '#d9d6cf' }), ...fences([[-4.5, 5.6], [-4.5, 7.3], [-.5, 7.3], [-.5, 5.6]].map(p => P.world(...p)), 1.1, '#d5d2cb'), ...[1, .55].map((y, i) => porch(.2, .255, 2.3 + i * .4, 'none', 0, { elevation: y, railing: false, deckColour: '#d9d6cf' }))],
    planting: [bush(.97, 1.3, 1, '#54703a', 1.2), shrub(.85, 2.4, 1.6, 'right', '#6d8a45')],
  }, 4796],
]);
picture(4933, 'Hillcrest Street', [-1078.74, 2478.0], [
  // White split-foyer next door: black garage doors, black sidelit door on a
  // black-railed deck over lattice, tall recessed entry, slate shingles.
  [1625565786, {
    storeys: 2, style: siding(white, '#858993', trim), fit: Q.raise(-.6), driveway: Q.drive(3.6, 5.9, 7),
    add: [shut(three(.14, 2.3, 2.95, 1.4), '#26272b'), shut(pair(.625, 1.7, 2.95, 1.4), '#26272b'), shut(pair(.88, 1.7, 2.95, 1.4), '#26272b'), overhead(.625, 2.9, 2, 'front', '#2b2b2e'), overhead(.85, 2.8, 2, 'front', '#2b2b2e'), { ...door(.41, '#26272b', .3), elevation: 1.15, sidelights: true }, ...[.3, .485, .735].map(u => ({ kind: 'lantern', u, face: 'front', y: u > .7 ? 1.6 : 2.7 })),
      porch(.27, .5, 2, 'none', 0, { elevation: 1.1, railing: [.2, 1], colour: '#2b2b2e', deckColour: '#4a4846' }), ...fences([[-3.5, 5.5], [-3.5, 7.3], [0, 7.3], [0, 5.5]].map(p => Q.world(...p)), .95, '#3a3a3c'), ...[.75, .4].map((y, i) => porch(.27, .32, 2.5 + i * .4, 'none', 0, { elevation: y, railing: false, deckColour: '#4a4846' })), ...[.012, .322, .505, .985].map(u => drain(u))],
    planting: [bush(.12, 2.4, 1.4, '#6d8a45', 2)],
  }],
], [
  // White two-level house behind the pear trees on the corner, white garage doors.
  [1740452759, { wall: 'siding', wallColour: white, roofColour: '#858993', trim, garage: { type: 'attached', doors: 2, wide: false, side: 'left', faces: 'street', colour: '#efefec' }, porch: 'stoop' }],
]);
P = lot(-1099.69, 2488.06, .89, 216.538, 216.89, 21);
picture(4934, 'Hillcrest Street', [-1078.74, 2478.0], [
  // Pale lap ranch, slate-grey shingles: long porch on stained posts, black
  // shutters, dark door, a red-leaved shrub at its corner.
  [1542340170, {
    extra: { front: .89 }, parts: [P(-12, -1.2, -4.9, 4.9, 3.1, 5.5, 'gable', 'u'), P(-1.2, 12, -4.9, 4.9, 3.1, 5.8, 'gable', 'u')],
    style: siding('#e4e3dd', '#8e929a', trim), fit: inside(base(.35)), driveway: P.drive(8.6, 4.9, 5),
    add: [shut(sash(.1, .95, null, .9, 1.35), '#26272b'), shut(sash(.38, .95, null, .9, 1.35), '#26272b'), man(.47, 'front', '#3a4148'), shut(three(.6, 2, .8, 1.5), '#26272b'), overhead(.86, 4.7, 2.1), porch(.455, .72, 1.7, 'shed', 4, { postColour: '#a9835c', colour: trim, postWidth: .14, postTrim: false, roofRise: .35, roofColour: '#8e929a', concreteColour: '#a9a59c' }), shut(sash(.24, .95, null, .9, 1.35), '#26272b')],
    planting: [bush(.41, 2, 1.6, '#7a4a4c', 1.5), bush(.05, 2.4, 3, '#6a4448', 3)],
  }],
]);

// ================================================= Webster Street, west

P = lot(-1314.26, 1654.08, 3.133, 225.296, 225.48, 21);
picture(4935, 'Webster Street', [-1325.18, 1678.47], [
  // Blue-painted brick ranch turned to Webster Street: russet hip roof, strip
  // windows high under the eave, deep porch before a wide window, white garage door.
  [1745591651, {
    extra: { front: 3.133 }, parts: [P(-10.5, 10.5, -4.9, 4.8, 3, 5.2, 'hip', 'u')], style: mainPorch(brick('#7a8fa6', '#8f7565', trim)), fit: inside(P.raise(.3, '#8f9298', 'block')), driveway: P.drive(8.6, 4.8, 3.2),
    add: [under(.38, .8, 1.4, 2, { postWidth: .16, postTrim: false }), glass('front', .1, 2.1, 1.75, .6, '#e9e8e2', [2, 1]), glass('front', .285, 2.1, 1.75, .6, '#e9e8e2', [2, 1]), door(.43, '#5a4a44', .4), triple(.63, 3, .8, 1.6), overhead(.905, 2.8, 2)],
    planting: [bush(.42, 1.6, 1.8, '#6d8a45', .8), bush(.02, 1.6, .9, '#6d8a45', .8)],
  }],
]);
P = lot(-1310.09, 1707.62, 1.562, 228.033, 228.23, 17.25); Q = lot(-1329.22, 1703.14, -.023, 227.65, 227.84, 20.5);
picture(4936, 'Webster Street', [-1325.18, 1678.47], [
  // Two-level house end-on: olive-grey lap upper floor over a brick basement
  // with garage door, storm door and a tall sash; cream siding on the long sides.
  [1550232258, {
    storeys: 2, parts: [P(-6.6, 6.7, -5.5, 5.5, 4, 5.8, 'gable', 'u')], style: { ...siding('#ded8c4', '#8f8a84', trim), wall2: { where: 'gables', material: 'siding', colour: '#6b6c62' } }, fit: P.raise(-1.2), driveway: { path: [P.world(6.7, -1.8), P.world(13, -1.8), P.world(19, -1.8)], widths: [3, 3.4, 3.8], material: 'concrete' },
    add: [boards('right', 0, 1, 2.05, 5, '#6b6c62'), boards('right', 0, 1, -.08, 2.05, '#875a4d', 'brick'), overhead(.33, 2.5, 1.95, 'right'), man(.6, 'right', white), sash(.745, 1.1, null, .15, 1.75, 'right'), sash(.36, 1, null, 3.6, .75, 'right'), sash(.64, 1, null, 3.6, .75, 'right'),
      sash(.15, 1, null, 3.4, 1), sash(.35, 1, null, 3.4, 1), { ...door(.55, '#6a4a3a', .6), elevation: 1.6 }, stoop(.5, .6, 1.2, { elevation: 1.5 }), triple(.78, 2.4, 3, 1.4), ...[.15, .32, .5, .68, .85].map(u => sash(u, .95, null, 3.6, .75, 'back'))],
    planting: [shrub(.9, 2, .8, 'right', '#6d8a45', .6)],
  }],
  // Slate-teal ranch: blank stained-brick gable to the street, a porch tucked
  // under its long slope with an eight-sided light, wide garage door in the wing.
  [1759620065, {
    parts: [Q(-8.3, 0, -8, 8, 3.3, 5, 'gable', 'v'), Q(0, 8.4, -5.1, 2.1, 3, 4.2, 'gable', 'u')], style: siding('#50626d', '#a6a29f', '#55686d'), fit: base(.3), driveway: Q.drive(6, 2.1, 5),
    add: [boards('front', 0, .365, -.08, 2.85, '#a48f7c', 'brick'), boards('front', .365, .495, -.08, 2.85, '#37454d', 'panel', { projection: .02 }), stoop(.38, .495, 1.2, { concreteColour: '#8c7a6c' }), glass('front', .392, .5, 1.3, .85, '#b9a9a0'), man(.445, 'front', '#d9dadb', .85), boards('front', .484, .495, -.08, 2.85, '#5d7a74', 'wood', { projection: .12 }), boards('front', 0, .497, 2.85, 3.05, '#5d7a74', 'wood', { projection: .1 }), framed(three(.6, 1.8, .9, 1.4), trim), framed(overhead(.84, 4, 2.05), trim),
      porch(.55, .98, 2.6, 'flat', 4, { face: 'left', colour: '#4f7068', railing: true, skirt: 'lattice', skirtColour: '#4f7068', postWidth: .14 }), framed(pair(.75, 1.6, .5, 1.6, 'left'), trim)],
  }],
]);
P = lot(-1352.76, 1702.97, -.023, 225.992, 226.02, 19.75);
picture(4937, 'Webster Street', [-1325.18, 1678.47], [
  // White wide-lap ranch stepping down the hill, grey shingles, slate shutters, clipped yews.
  [1718939072, {
    parts: [P(-11.6, .3, -2.7, 7.6, 3.4, 5, 'gable', 'u'), P(.3, 6.1, -2.7, 4.1, 3.4, 4.7, 'gable', 'u'), P(6.1, 11.5, -7.6, 7.6, 3.2, 4.5, 'gable', 'v')], style: siding(white, '#a3a2a2', trim), fit: base(.35), driveway: P.drive(8.9, 7.6, 4),
    add: [shut(pair(.1, 1.7, .95, 1.4), '#475062'), shut(pair(.385, 1.7, .95, 1.4), '#475062'), door(.545, white, .7), sash(.68, .9, null, .95, 1.3), overhead(.885, 3.2, 2), stoop(.51, .59, 1.3, { ...iron(), railing: [0, .4] }), sash(.9, .85, null, .9, 1.3, 'left')],
    planting: [bush(.12, 2, 1, '#3c5a30', .9), bush(.26, 3.4, 1.6, '#3c5a30', 1.5)],
  }],
]);
P = lot(-1350.49, 1656.82, 3.119, 224.254, 224.41, 20);
picture(4938, 'Webster Street', [-1325.18, 1678.47], [
  // Slate-blue ranch, dark panels beside the entry, taupe shingles: white garage
  // door at the left, white paired sashes, small sashes in the east gable.
  [1582181463, {
    parts: [P(-10.5, 10.4, -4.7, 4.7, 3.6, 5.3, 'gable', 'u')], style: siding('#5e7088', '#a99f97', trim), fit: P.raise(.65, '#4c586a', 'block'), driveway: P.drive(-7.4, 4.7, 4),
    add: [overhead(.155, 3, 2), boards('front', .25, .36, -.08, 2.7, '#43484f', 'metal'), pair(.44, 2.1, .8, 1.45), boards('front', .51, .59, -.08, 2.7, '#43484f', 'metal'), man(.55, 'front', '#2f3338', .9), pair(.86, 1.9, .8, 1.45), stoop(.36, .62, 1.6, { concreteColour: '#77777a' }), sash(.22, .8, null, .95, 1.15, 'right'), sash(.7, .8, null, .95, 1.15, 'right'), P.chimney(2, -.8, 6.1, '#8c847c', .9, .6), drain(.995)],
    planting: [bush(.8, 2.4, 1.1, '#54703a', .5)],
  }],
]);

// ================================================= Belair Drive

P = lot(-2275.9, 1467.08, 3.064, 225.97, 225.97, 21.5); Q = lot(-2272.72, 1514.89, -.012, 225.06, 225.06, 18);
picture(4939, 'Belair Drive', [-2301.39, 1491.68], [
  // White vinyl house with a pale ledgestone garage front: brown shingles, side
  // door in the big gable, a bracketed street gable with a triple window.
  [1851123111, {
    parts: [P(-11.2, -2, -6.8, 6.7, 2.7, 6.3, 'gable', 'u'), P(-2, 1, -6.6, 5, 2.7, 5.7, 'gable', 'u'), P(1, 6, -6.6, 5, 2.7, 5.7, 'gable', 'u'), P(6, 11.2, -6.6, 5, 2.7, 5.7, 'gable', 'u'), P(1, 6, -1, 6.7, 2.7, 5.4, 'gable', 'v')],
    style: siding('#e4e6e6', '#94877b', trim), fit: inside(base(.15)), driveway: P.drive(-6.6, 6.7, 6),
    add: [boards('front', 0, .405, -.08, 2.5, '#d3c7b4', 'stone'), overhead(.2, 5, 2.15), man(.46, 'front', '#cfd3d6'), sash(.52, .8, null, .8, 1.3), grid(three(.655, 1.9, .75, 1.4), [2, 3]), pair(.9, 1.6, .8, 1.35), sash(.35, .7, null, 1, 1.05, 'left'), man(.8, 'left', white), { kind: 'lantern', u: .7, face: 'left', y: 1.6 }, vent(.655, 3.6, 'front', .4, .5)],
    planting: [.12, .32, .52].map(u => shrub(u, 1.9, 1, 'left', '#6d8a45', .9)).concat([bush(.8, 1.8, 1.2, '#8a3a44', 1.2)]),
  }],
]);
picture(4940, 'Belair Drive', [-2301.39, 1491.68], [
  // White ranch behind its pear trees: street gable with slate shutters, red
  // brick entry piers, two white garage doors in the forward wing.
  [2053399836, {
    extra: { front: -.012 }, parts: [Q(-11.3, 2.8, -9.5, 8.1, 2.8, 5.6, 'gable', 'v'), Q(2.8, 11.3, -3.3, 9.5, 2.7, 5, 'gable', 'v'), Q(-2.4, 6, -5.1, -3.3, 2.6, 3.2, 'shed', 'u')],
    style: siding(white, '#a1a3a8', trim), fit: base(.2), driveway: Q.drive(7, 9.5, 7),
    add: [shut(pair(.17, 1.8, .8, 1.4), '#5f6a78'), shut(pair(.38, 1.8, .8, 1.4), '#5f6a78'), boards('front', .5, .622, -.08, 2.5, '#8d5548', 'brick'), man(.56, 'front', '#4a3f3a'), overhead(.725, 2.7, 2.1), overhead(.9, 2.7, 2.1), stoop(.52, .6, 1), man(.42, 'right', '#dfe3e6'), sash(.25, .8, null, 1, 1.1, 'right')],
    planting: [bush(.1, 2.4, 1.2, '#8a4a4c', 1.2), bush(.3, 2.8, 1.2, '#6d8a45', .9)],
  }],
]);
P = lot(-2311.36, 1516.64, -.05, 225.05, 225.05, 17.75);
picture(4941, 'Belair Drive', [-2301.39, 1491.68], [
  // Sage-grey vinyl house: garage across the front with a single and a double
  // white door, steeper gable with a round vent behind it, side deck.
  [1883975577, {
    parts: [P(-5.7, 5.7, 5, 11.4, 2.7, 4.9, 'gable', 'u'), P(-5.7, 5.7, -11.4, 5, 3, 7.2, 'gable', 'v')], style: siding('#aab4b0', '#948c87', trim), fit: base(.15), driveway: P.drive(1, 11.4, 9),
    add: [overhead(.2, 2.4, 2.05), overhead(.685, 4.7, 2.05), ...[.055, .955].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.75 })), man(.62, 'left', white), pair(.4, 1.6, .9, 1.4, 'left'), sash(.15, .9, null, .9, 1.4, 'left'), porch(.3, .68, 2.6, 'none', 0, { face: 'left', railing: true, colour: '#5a4f48', deckColour: '#7a6a5c' }), vent(.9, 1.6, 'left', .3, .3), ...lights('right', [.2, .4, .6])],
    planting: [shrub(.9, 2.6, 1, 'left', '#54703a', .7)],
  }],
]);
P = lot(-2336.47, 1473.7, 3.27, 226.47, 226.68, 18); Q = lot(-2306.52, 1469.45, 3.077, 226.83, 226.83, 20.75);
picture(4942, 'Belair Drive', [-2301.39, 1491.68], [
  // White split-level, brown shingles: dark brown shutters upstairs, brown door
  // and shuttered sash in the block-based lower floor, garage under the front.
  [1815743104, {
    storeys: 2, extra: { front: 3.27, ...P.outline([-8.9, 2], [-8.9, -4], [8.3, -4.1], [8.2, 4.2], [1.5, 4.2], [1.5, 2]) }, parts: [P(-8.9, 8.3, -4.1, 3.4, 4.5, 6.3, 'gable', 'u')], style: siding(white, '#928c89', trim), fit: P.raise(-.45, '#b3aca2', 'block'), driveway: P.drive(4.6, 4.2, 5),
    add: [shut(pair(.15, 1.5, 2.9, 1.2), '#4a403c'), shut(sash(.5, .9, null, 2.9, 1.2), '#4a403c'), shut(sash(.78, .9, null, 2.9, 1.2), '#4a403c'), man(.34, 'front', '#6a4a3c'), overhead(.78, 4.6, 1.9), shut(sash(.36, .9, null, 2.95, 1.05, 'right'), '#4a403c'), shut(sash(.68, .9, null, 2.95, 1.05, 'right'), '#4a403c'), shut(sash(.31, 1.1, null, .6, 1.05, 'right'), '#4a403c'), man(.68, 'right', '#7a5a4a'), P.chimney(-4.6, 0, 7, '#6a5a52', .8, .6)],
  }],
  // Beige vinyl ranch, grey hip roof: white garage door, recessed porch with
  // white posts and balusters, teal door with an oval light, black shutters.
  [1891572594, {
    extra: { front: 3.077 }, parts: [Q(-10.2, 10.2, -7, 6.9, 2.8, 5.6, 'hip', 'u')], style: mainPorch(siding('#e4d9bf', '#aaa59d', trim)), fit: inside(base(.35, '#c9c2b4')), driveway: Q.drive(-7.2, 6.9, 5.4),
    add: [under(.345, .69, 1.7, 4, { postWidth: .16, postTrim: false, railing: [0, .76], stepAt: .88, treadWidth: 1.6 }), overhead(.15, 4.8, 2.1), pair(.435, 1.9, .5, 1.6), shut(sash(.575, 1, null, 1.05, 1), '#26272b'), door(.655, '#35525a', .5), shut(pair(.84, 2, .75, 1.45), '#26272b'), ...[.285, .31].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.8 })), drain(.335), drain(.99)],
    planting: [bush(.77, 2, 1.1, '#c9b43c', 1.1), bush(.93, 1.8, 1.1, '#7a4a50', 1.1)],
  }, 4939],
]);

// ================================================= West Calhoun Street, west

P = lot(-1358.56, 1538.07, 3.117, 225.012, 225.13, 33.5); Q = lot(-1390.38, 1542.17, 3.117, 223.142, 223.41, 30.25); S = lot(-1402.87, 1540.61, 3.117, 222.038, 222.17, 32.25);
picture(4943, 'West Calhoun Street', [-1387.54, 1572.38], [
  // Low red brick ranch, stone-grey hip roof: garage door with a row of lights,
  // a forward room under a blue-grey gable, big brick chimney, blue spruce.
  [1731661296, {
    parts: [P(-10.7, 10.7, -4.9, 5, 2.6, 4.3, 'hip', 'u'), P(-1.3, 5.1, 2, 9.2, 2.6, 4, 'gable', 'v', { annex: true })],
    style: { ...brick('#a0604e', '#a9a6a0', trim), wall2: { where: 'gables', material: 'siding', colour: '#939ca6' }, details: ['garage-windows'] }, fit: base(.25), driveway: P.drive(-8.4, 4.8, 4.4),
    add: [overhead(.11, 3.4, 2.1), sash(.26, .95, null, .8, 1.3), sash(.375, .95, null, .8, 1.3), triple(.56, 2.7, .6, 1.5), sash(.69, .8, null, .8, 1.3), door(.79, white, .6), pair(.92, 1.4, .9, 1.2), P.chimney(-1.2, 2.6, 5.1, '#a0604e', 1.6, .8)],
    planting: [bush(0, 2.6, 1.6, '#8aa5a0', 2), bush(.8, 3, 2, '#d3b83c', 1.6)],
  }, 4919],
  // Taupe tri-level, brown shingles: two-storey gable at the left with blue
  // shutters and white grid windows at grade, black door, long golden hedge.
  [1595230120, {
    storeys: 2, parts: [Q(-7.6, .2, -5.7, 5.7, 4.1, 5.5, 'gable', 'v'), Q(.2, 7.6, -5.6, 3.1, 2.75, 4.4, 'gable', 'u')], style: siding('#aba398', '#93796d', trim), fit: base(.15),
    add: [shut(sash(.17, .95, null, 2.35, 1), '#56657f'), shut(sash(.38, .95, null, 2.35, 1), '#56657f'), grid(three(.11, 1.7, .1, 1.3), [2, 3]), shut(sash(.27, .95, null, .45, .85), '#56657f'), door(.56, '#33373c', .3), shut(grid(triple(.75, 3, .85, 1.25), [3, 4]), '#4c5f4c'), stoop(.53, .6, 1.2), Q.chimney(6.6, -1, 5.7, '#d9d5cc', .8, .8)],
    planting: [bush(.76, 4.6, 1.2, '#c3bb3c', 1.3), bush(.635, .9, 1, '#4c5f34', .9), bush(.28, 1.8, .8, '#6d8a45', .7)],
  }, 4946],
]);
picture(4946, 'West Calhoun Street', [-1387.54, 1572.38], [
  // Its low garage at the end of the drive: taupe siding and one wide white door.
  [1592618921, {
    kind: 'garage', from: 'shed', parts: [S(-2.4, 2.4, -4.8, 4.8, 2.4, 3.6, 'gable', 'v')], style: siding('#aba398', '#93796d', trim), fit: { ...base(.08), blankFaces: ['right', 'back'] }, driveway: S.drive(0, 4.8, 4.2), add: [overhead(.48, 3.9, 2.05), sash(.5, .8, null, 1, .9, 'left')],
  }, 4943],
]);
P = lot(-1379.93, 1597.63, -.114, 222.54, 222.26, 19);
picture(4944, 'West Calhoun Street', [-1387.54, 1572.38], [
  // Slate-blue ranch, grey shingles: white-framed picture window, white door,
  // broad stone chimney, garage door in a pale bay, a row of clipped box balls.
  [1701534623, {
    extra: { front: -.114 }, style: siding('#66768c', '#a2a5a9', trim), fit: P.raise(.4, '#d5d6d3'), driveway: P.drive(-6.4, 4.8, 4.8),
    add: [boards('front', 0, .285, -.08, 2.4, '#cfd1d3', 'siding', { projection: .03 }), overhead(.16, 4.4, 2), man(.31, 'front', white), triple(.525, 3.6, .75, 1.5), door(.705, white, .5), sash(.86, 1.1, null, .75, 1.45), stoop(.68, .73, 1), P.chimney(2.6, .4, 5.4, '#b9b1a6', 1.5, .8)],
    planting: [.3, .4, .485, .575, .665, .76, .82].map(u => bush(u, 1.1, .9, '#5f8038', .85)).concat([bush(.95, .9, 1, '#3c5a34', 1.3)]),
  }],
], [
  // White ranch across the drive: dark slate shutters, blue-grey gable, grey roof, white chimney.
  [1730880763, { wall: 'siding', wallColour: '#ecedee', wall2: { where: 'gables', material: 'siding', colour: '#949da7' }, roofColour: '#9a9ea4', trim, shutters: '#434c5c', chimney: 'stucco', chimneyColour: '#ecebe6', porch: 'recessed' }],
]);
picture(4945, 'West Calhoun Street', [-1387.54, 1572.38], [], [
  // Grey ranch past the red maple, brown shingles, wide garage door with lights at the near end.
  [1754114925, { wall: 'siding', wallColour: '#aaa7a4', roofColour: '#93847e', trim, roof: 'gable', garage: { type: 'attached', doors: 1, wide: true, side: 'left', faces: 'street', colour: '#c9c6c0' }, details: ['garage-windows'], porch: 'stoop' }],
]);

// ================================================= Peacher Street and Webster Street

P = lot(-1177.87, 1637.76, 3.089, 229.89, 230.02, 22.25); Q = lot(-1160.28, 1636.6, 3.111, 229.493, 229.64, 22);
picture(4947, 'Peacher Street', [-1180.27, 1667.31], [
  // Small white cottage whose low gable covers the whole porch, behind a tall
  // white board fence round the corner of the yard.
  [1609376987, {
    parts: [P(-3.5, 3.5, -6.4, 6.4, 2.6, 4, 'gable', 'v')], style: mainPorch(siding('#e4e7ea', '#8d929b', trim)), fit: inside(base(.3)),
    add: [under(0, 1, 2.7, 3, { postWidth: .16, postTrim: false, railing: false }), framed(three(.28, 2, .9, 1.2), '#5a5a5c'), door(.68, '#8a8f96', .6), ...lights('left', [.3, .6]), ...lights('right', [.3, .6]), ...fences([[-1188, 1649], [-1183.1, 1650.2], [-1177.7, 1651.7], [-1175.6, 1645.4]], 1.75, '#dfe4e6')],
  }],
  // White ranch under a green steel roof: garage door with lights, recessed
  // porch with white rails, broad red brick chimney.
  [1688049768, {
    parts: [Q(-8.8, 8.7, -5.6, 5.6, 3, 4.9, 'gable', 'u')], style: { ...mainPorch(steelRoof(siding(white, '#869a8c', trim), .4)), details: ['garage-windows'] }, fit: inside(base(.3)), driveway: Q.drive(-6.4, 5.6, 4.6),
    add: [under(.24, .54, 1.7, 4, { postWidth: .16, postTrim: false, railing: [.05, .95], stepAt: .4 }), overhead(.125, 2.8, 2.05), door(.35, '#8a4038', .5), pair(.45, 1.6, .7, 1.5), pair(.65, 1.6, .9, 1.3), pair(.87, 1.6, .9, 1.3), sash(.3, .9, null, .95, 1.25, 'left'), sash(.55, .9, null, .95, 1.25, 'left'), Q.chimney(-.6, -.6, 5.8, '#a5614f', 1.4, .8)],
    planting: [shrub(.6, 3.6, 1.4, 'left', '#9aa56a'), ...[.27, .34, .42, .5, .58].map(u => bush(u, .9, .45, '#8f9a4c', 2.7))],
  }],
]);
P = lot(-1155.56, 1677.82, -1.543, 227.975, 228.07, 19);
picture(4948, 'Peacher Street', [-1180.27, 1667.31], [
  // White lap ranch under two big silver maples: slate-blue shingles, black
  // shutters, wide picture group, clipped yews along the front.
  [1633255197, {
    extra: { front: -1.543 }, parts: [P(-4.8, 7.2, 1.1, 10, 3.1, 4.9, 'gable', 'u'), P(-7.2, -.2, -10, 1.1, 3, 4.1, 'gable', 'v')], style: siding(white, '#7f8796', trim), fit: base(.35), entryWalk: P.walk(-1.6, 10.6),
    add: [shut(pair(.24, 1.5, .8, 1.4), '#222327'), door(.37, white, .6), shut(triple(.565, 2.6, .75, 1.5), '#222327'), shut(sash(.86, .9, null, .8, 1.4), '#222327'), stoop(.34, .4, 1.2), sash(.72, .8, null, 1.1, .8, 'left')],
    planting: [.42, .52, .65, .78, .88].map(u => bush(u, 1.7, 1, '#35472a', 1.1)).concat([bush(.2, 3, 2, '#3c5a30', 3)]),
  }, 4637],
]);
P = lot(-1207.01, 1681.4, 1.565, 229.306, 229.36, 22.5);
picture(4949, 'Peacher Street', [-1180.27, 1667.31], [
  // Butter-yellow wide-lap ranch, mauve-brown hip roof: royal-blue shutters and
  // garage door, white-railed steps to a storm door, big viburnum at the left.
  [1588752688, {
    style: siding('#ece4c6', '#998c82', trim), fit: base(.4), driveway: P.drive(7.8, 5, 3.6),
    add: [shut(pair(.22, 1.4, 1, 1.25), '#47639a'), shut(sash(.435, .9, null, .95, 1.25), '#47639a'), door(.525, white, .8), shut(three(.665, 2.6, .75, 1.45), '#47639a'), overhead(.885, 2.6, 2, 'front', '#4c5d9c'), stoop(.46, .55, 1.7, { railing: true, colour: trim }), { kind: 'lantern', u: .885, face: 'front', y: 2.25 }, sash(.4, .8, null, 1, 1.1, 'right')],
    planting: [bush(.14, 4.6, 3, '#6d8f45', 2.3), bush(.665, 3, 1.1, '#7f9a4c', 1.3)],
  }, 4640],
]);

// ================================================= Dickinson Street and West Polk Street

P = lot(-385.94, 1333.76, 4.666, 235.62, 235.57, 17.75);
picture(4950, 'Dickinson Street', [-405.28, 1368.31], [
  // Long red-brown brick row of small flats: charcoal hip roof, black gutters,
  // white storm doors, front patios with concrete steps, a pale base at the north end.
  [215403567, {
    kind: 'apartments', from: 'house', extra: { front: 4.666 }, style: brick('#875d4d', '#5f6066', '#33343a'), fit: P.raise(.45, '#c9bfae'),
    add: [...[.05, .2, .385, .57, .66, .885].map(u => framed(pair(u, 1.5, .85, 1.25), '#c9c2b2')), ...[.13, .46, .73, .81].map((u, i) => door(u, i % 2 ? '#7a3f38' : white, .6)), ...[[.09, .19], [.42, .5], [.7, .84]].map(([a, b]) => porch(a, b, 1.7, 'none', 0, { concreteColour: '#c4bcae', railing: a < .6 ? [.1, .6] : false, colour: '#33343a' })), ...[.005, .3, .52, .995].map(u => drain(u))],
    planting: [bush(.62, 1.6, .7, '#6d8a45', .8), bush(.93, 1.4, .7, '#6d8a45', .8)],
  }],
]);
P = lot(-369.12, 1408.12, 4.686, 234.229, 234.1, 32.75);
picture(4951, 'Dickinson Street', [-405.28, 1368.31], [
  // The closed two-storey school: long red brick front with full-width ribbon
  // windows and pale blinds, slate-painted return wall ending in a brick pier,
  // a glazed link with white doors under a flat canopy, low gabled hall behind.
  [153511321, {
    parts: [P(-35.2, 18.2, -4.4, 19.9, 6.4, 6.4, 'flat', 'u'), P(18.2, 31, -1.6, 16.3, 6.4, 6.4, 'flat', 'u'), P(31, 42.2, .2, 20.6, 6.4, 6.4, 'flat', 'u'), P(-42.2, -28.8, -18.9, 3.6, 3.5, 5, 'gable', 'v'), P(-42.2, -35.2, 3.6, 6.6, 2.8, 2.8, 'flat', 'u', { annex: true }), P(-28.8, -20, -21, -4.4, 3.4, 3.4, 'flat', 'u', { annex: true }), P(22, 35, -7.3, .2, 3.6, 3.6, 'flat', 'u')],
    style: brick('#94604f', '#6f7371', '#e4e1d8'), fit: inside(base(.3, '#bdb5a8')), entryWalk: P.walk(-38.6, 6.6, 3.2, 32),
    add: [boards('left', .664, .905, -.08, 6, '#5e636a', 'stucco'), boards('front', .087, .714, 2.95, 3.12, '#55453d', 'wood', { projection: .14 }),
      ...[.129, .218, .307, .396, .485, .574, .663].flatMap(u => [glass('front', u, 7, 1.05, 1.8, '#e6e3da', [7, 1]), glass('front', u, 7, 3.95, 1.65, '#e6e3da', [7, 1])]), boards('front', .176, .26, -.08, .95, '#dcdad5', 'brick', { projection: .03 }),
      glass('front', .79, 9, 1.05, 1.8, '#e6e3da', [8, 1]), glass('front', .79, 9, 3.95, 1.65, '#e6e3da', [8, 1]), glass('front', .956, 6, 1.05, 1.8, '#e6e3da', [6, 1]), glass('front', .956, 6, 3.95, 1.65, '#e6e3da', [6, 1]),
      glass('front', .012, 1.5, .1, 2.35, white, [2, 2]), door(.031, white, .8), door(.044, white, .8), glass('front', .066, 2.2, .1, 2.35, white, [2, 2]), sash(.74, 1, null, 4.1, 1.5, 'left')],
  }],
]);
P = lot(-430.83, 1387.66, 1.545, 233.281, 233.38, 20.75); Q = lot(-429.89, 1372.38, 6.287, 233.5, 233.5, 12.5);
picture(4952, 'Dickinson Street', [-405.28, 1368.31], [
  // Beige lap bungalow with a pale metal roof: deep gabled porch on white square
  // posts and balusters over a tall board skirt, brick chimney on the slope.
  [747622491, {
    parts: [P(-6, 2.1, -6.7, 6.6, 3.7, 5.7, 'gable', 'v'), P(2.1, 6.2, -6.6, -.4, 3.2, 4.6, 'gable', 'u')], style: mainPorch(steelRoof(siding('#cbc4a6', '#d3d5d6', '#e2e3d8'), .3)), fit: inside(P.raise(.95, '#8d8a83', 'block')), entryWalk: P.walk(-2, 7),
    add: [under(0, 1, 2.4, 4, { postWidth: .26, railing: true, skirtColour: '#6d6659', stepAt: .4 }), ...[.14, .4].map(u => sash(u, .9, null, .6, 1.5)), door(.27, '#4a4038', .5), sash(.54, .9, null, .6, 1.5), sash(.3, .9, null, .9, 1.4, 'right'), P.chimney(.9, -1.6, 6.3, '#8f5648', .7, .6)],
    planting: [bush(.02, 1.8, 1.1, '#4c6630', 3.2)],
  }, 4953],
], [
  // Cream house behind the two old maples next door, grey roof, porch.
  [589215528, { wall: 'siding', wallColour: '#e3ddc9', roofColour: '#8f8b88', trim, porch: 'full' }, 4665],
]);
picture(4953, 'Dickinson Street', [-405.28, 1368.31], [
  // Two-storey block of flats end-on to Dickinson Street: taupe vertical boards,
  // off-centre gable with a black peak, black metal canopy over four black doors.
  [238479118, {
    kind: 'apartments', from: 'house', storeys: 2, extra: { front: 6.287, ...Q.outline([15.3, -6.8], [15.4, 2.2], [1.1, 2.2], [1.1, 6.9], [-11, 6.9], [-11.05, -.3], [-11.05, -4.1], [-11, -6.9]) },
    parts: [Q(-11, 1.1, -6.9, 6.9, 5.3, 6.9, 'gable', 'u', { ridgeAt: Q.world(-5, 2.7) }), Q(1.1, 15.4, -6.8, 2.2, 5.3, 6.6, 'gable', 'u')], style: { ...siding('#77706f', '#4a4c52', '#2b2c31'), wall: 'wood' }, fit: base(.15),
    add: [{ kind: 'awning', roofColour: '#2f3238', roofMaterial: 'metal', trim: '#2b2c31', poly: [[-12.1, 7.1], [-10.9, 7.1], [-10.9, -7.1], [-12.1, -7.1]].map(p => Q.world(...p)), plane: { origin: Q.world(-11, 0), elevation: 237.05, gradient: [-.75, 0] } }, ...[.12, .568, .83].map(u => framed(sash(u, 1.15, null, .7, 1.35, 'left'), '#2b2c31')), ...[.277, .385, .7].map((u, i) => man(u, 'left', i === 1 ? '#26272b' : '#4a3338')), framed(sash(.12, 1.15, null, 3.75, 1.3, 'left'), '#2b2c31'), framed(triple(.7, 3.2, 3.75, 1.3, 'left'), '#2b2c31'),
      ...[.33, .64, .77].map(u => ({ kind: 'lantern', u, face: 'left', y: 1.75 })), ...lights('front', [.2, .4, .65, .85])],
  }, 4952],
]);

// ================================================= North Locust Street

P = lot(270.45, 653.5, 3.178, 235.105, 235.72); Q = lot(269.1, 670.95, 4.752, 236, 236.02, 24.75);
picture(4955, 'Locust Street', [240.93, 645.12], [
  // Sage-cream lap cottage above the drive: gabled porch on white posts, grey
  // balusters over lattice, dark shutters and door, a big clipped yew at its corner.
  [633, {
    style: siding('#c9cbb6', '#8f8a80', trim), fit: P.raise(1, '#8f8a80', 'block'),
    add: [porch(.02, .64, 2.3, 'gable', 3, { face: 'left', roofRise: 1.4, gableFill: true, gableColour: '#c9cbb6', gableMaterial: 'siding', colour: trim, postWidth: .18, railing: true, skirt: 'lattice', skirtColour: '#a3a596', deckColour: '#8a8378', steps: 0 }), shut(sash(.13, 1, null, .55, 1.35, 'left'), '#3c3f3c'), man(.32, 'left', '#3b2f2a'), shut(sash(.5, 1, null, .55, 1.35, 'left'), '#3c3f3c'), ...lights('front', [.12, .3]), ...lights('back', [.2, .5, .8])],
    planting: [shrub(-.02, 2, 1.9, 'left', '#35472a', 2.9), shrub(.8, 2.4, 1.5, 'left', '#35472a', 1.6)],
  }],
  // White lap bungalow on a red brick base: full porch with brick piers to the
  // ground, grey solid panels under white caps, black rails.
  [638, {
    parts: [Q(-5, 5, -7.5, 7.5, 3.8, 6.1, 'gable', 'v')], style: mainPorch(siding(white, '#8f8c88', trim)), fit: inside(Q.raise(.8, '#94524a', 'brick')), entryWalk: Q.walk(0, 7.5),
    add: [under(0, 1, 2.4, 3, { postWidth: .3, postBase: { colour: '#94524a', material: 'brick', width: .7, height: .9, toGrade: true }, railing: true, colour: '#3a3b40', skirtColour: '#6d727a', stepAt: .62 }), pair(.25, 1.7, .7, 1.5), door(.6, '#7a4a3a', .5), sash(.84, 1, null, .7, 1.5), ...lights('left', [.25, .5, .75]), ...lights('right', [.25, .5, .75])],
    planting: [bush(.85, 2, 1.3, '#54703a', 4)],
  }],
]);
P = lot(219.2, 667.8, 1.587, 234.38, 234.43, 18.5);
picture(4956, 'Locust Street', [240.93, 645.12], [
  // Pale grey Cape Cod: steep grey roof with two gabled dormers and a brick
  // chimney, black shutters, picture window, open gabled side porch over a plank-railed deck.
  [637, {
    parts: [P(-6.4, 6.4, -3.7, 6, 2.81, 6.8, 'gable', 'u'), P(-8.9, -2.9, -6, 1.1, 2.77, 3.63, 'flat', 'u'), P(6.3, 9, 1.8, 6, 2.6, 4, 'gable', 'u', { open: true })],
    style: siding('#cfd1cd', '#a5a4a2', trim), fit: inside(base(.35)), entryWalk: P.walk(-1.4, 6),
    add: [dormer(.718, 1.9, 'gable', { wallHeight: 1.4, rise: .9, windowWidth: .8 }), dormer(.355, 1.9, 'gable', { wallHeight: 1.4, rise: .9, windowWidth: .8 }), shut(triple(.69, 2.6, .55, 1.5), '#2b2c30'), door(.42, '#2f3035', .3), shut(sash(.25, 1, null, .7, 1.35), '#2b2c30'), stoop(.38, .46, 1.2), pair(.07, 1.7, .8, 1.3),
      { ...shut(pair(.4, 1.7, 3.2, 1.15, 'right'), '#2b2c30'), gable: true }, sash(.25, .9, null, .8, 1.2, 'right'), man(.55, 'right', white), porch(.0, .66, 2.4, 'none', 3, { face: 'right', railing: true, colour: '#8d8275', deckColour: '#8d8275', postColour: trim, postWidth: .2, steps: 0 }), P.chimney(.5, 1, 7.6, '#8a5446', .8, .6)],
    planting: [bush(.55, 1.8, 1.2, '#6d8a45', .9), bush(.83, 2, 1.4, '#6d8a45', 1), bush(.16, 3.4, 1, '#9a9a4c', 1.2)],
  }],
]);
// Split-level behind the tall board fence: dark brown brick to the street, white lap on the sides, two white overhead doors in the west end wall.
picture(5981, 'Park Avenue', [247.05, 579.74], [
  [607, {
    keepFeatures: () => true, amend: f => f.kind === 'door' ? { colour: '#eeeeea' } : {}, style: siding('#e8e8e3', '#8b7a6e', trim),
    add: [boards('front', 0, 1, -.3, 3.35, '#66503f', 'brick'), ...[.47, .8].map(u => overhead(u, 2.5, 2.1, 'right', '#efefeb', { sill: 229.85 })), ...[.44, .85].map(u => sash(u, .9, null, 2.13, 1.3, 'right'))],
  }, 4954],
]);
picture(4957, 'Locust Street', [240.93, 645.12], [], [
  // White cottage behind the maple and the blue tarpaulin.
  [617, { wall: 'siding', wallColour: '#e3e7e2', roofColour: '#93928f', trim, shutters: '#2b2e31' }, null, 5981],
]);

// ================================================= Oaklawn Drive

P = lot(-563.1, -41, 4.961, 223.46, 223.5, 20.5); Q = lot(-569.8, -7.75, 4.917, 223.502, 223.75, 21.5);
picture(4958, 'Oaklawn Drive', [-595.23, -13.01], [
  // Slate-grey board-and-batten house: long asphalt roof with a second gable
  // stepping up behind, two white garage doors in the end, white full-height windows.
  [324, {
    storeys: 1.5, parts: [P(-8.7, -1.2, -5.2, 7.3, 2.9, 5.2, 'gable', 'v', { annex: true }), P(-1.2, 9.2, -5.2, 5, 2.9, 5.4, 'gable', 'u', { ridgeAt: P.world(4, .9) }), P(-7, 7.6, -5, -.4, 4.7, 6.3, 'gable', 'u', { stepWalls: true })],
    style: { ...siding('#69717c', '#94959a', trim), wall: 'wood' }, fit: base(.15), driveway: { path: [P.world(9.4, 1.6), P.world(14, 3), P.world(12, 12), P.world(6, 20.5)], widths: [6, 5, 4, 4], material: 'concrete' },
    add: [overhead(.34, 2.5, 2.05, 'right'), overhead(.58, 2.5, 2.05, 'right'), framed(sash(.8, 1, null, 1.65, .7, 'right'), white), man(.38, 'front', '#c9ccd2', .7), pair(.52, 1.5, .25, 1.9), sash(.66, 1.1, null, 1.5, .8), sash(.86, 1.1, null, 1.5, .8), pair(.14, 1.6, .4, 1.7), stoop(.34, .43, 1.4), P.chimney(-1, -2, 7.1, '#9a7866', 1, .7)],
    planting: [bush(.6, 1.8, .7, '#7a8a3c', .8), bush(.75, 2, .6, '#c98a4c', .8)],
  }],
  // Mixed red brick ranch, brown shingles, cream trim: deep cream porch between
  // white Y-braced posts, black door with sidelight, street gable over a bronze garage door.
  [330, {
    parts: [Q(-11, 11.6, -4.6, 6.9, 3, 5.4, 'gable', 'u'), Q(3.8, 11.6, 0, 7.1, 3.05, 5.1, 'gable', 'v'), Q(-3.7, 2, -8.7, -4.6, 2.9, 3.9, 'gable', 'v')],
    style: { ...mainPorch(brick('#9c7060', '#8d7c6f', '#ebdfc6')), wall2: { where: 'gables', material: 'stucco', colour: '#ebe6da' } }, fit: inside(base(.3)), driveway: Q.drive(7.8, 7, 6),
    add: [under(.345, .655, 1.6, 3, { colour: '#efe9da', postWidth: .24, postTrim: false, braces: true }), ...[[.345, .42], [.44, .655]].map(([a, b]) => boards('front', a, b, -.08, 2.5, '#ebdfc6', 'stucco')), shut(sash(.125, 1.3, null, .95, 1.25), '#33353c'), shut(sash(.265, 1.2, null, .95, 1.25), '#33353c'), { ...door(.39, '#2a2b30', .3), sidelights: true }, triple(.555, 2.9, .75, 1.45), overhead(.835, 4.9, 2.1, 'front', '#4a423f'), boards('front', .66, 1, 2.5, 2.78, '#8a6d5c', 'wood', { projection: .3 }), Q.chimney(-2, -.5, 6.1, '#94604f', 1, .7)],
    planting: [bush(.06, 3, .8, '#4c7030', .8), bush(.2, 3, .8, '#4c7030', .8), bush(.325, 1.4, 1, '#7f9a94', 1), bush(.47, 1.6, 1, '#7f9a94', 2.6), bush(.62, 1.8, 1.3, '#6e3a3c', 2.6)],
  }, 4959],
]);
P = lot(-580.3, 23.5, 5.004, 223.13, 223.2, 21.5);
picture(4959, 'Oaklawn Drive', [-595.23, -13.01], [
  // Blue-grey vertical-board house, grey shingles: street gable over a wide white
  // garage door, side door and shuttered sash in the north end, red brick porch beyond.
  [338, {
    parts: [P(-12, -4.4, -1.9, 6, 2.75, 5, 'gable', 'v'), P(-9.5, 12.3, -5.9, 5.6, 2.8, 6, 'gable', 'u'), P(-4.6, 3.4, -8.3, -5.9, 2.7, 3.4, 'shed', 'u')],
    style: { ...siding('#a9b6c2', '#a09e9c', trim), wall: 'wood' }, fit: base(.15), driveway: P.drive(-8.2, 6, 5.4),
    add: [overhead(.158, 4.9, 2.1), ...[.03, .285].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.9 })), boards('front', .315, .995, -.08, 2.5, '#8f5a4c', 'brick'), porch(.32, .7, 1.7, 'shed', 4, { colour: trim, roofColour: '#a09e9c', postWidth: .16, roofRise: .4 }), door(.41, '#6b3a34', .3), shut(pair(.53, 1.6, .8, 1.4), '#4a4c52'), shut(pair(.8, 1.6, .8, 1.4), '#4a4c52'), sash(.93, 1, null, .8, 1.4), door(.6, white, .5, 'left'), shut(sash(.86, 1, null, .95, 1.35, 'left'), '#3f434a')],
    planting: [shrub(.7, 1, .5, 'left', '#6d8a45', .6), shrub(.97, 1, .5, 'left', '#6d8a45', .6)],
  }],
]);
picture(4960, 'Oaklawn Drive', [-595.23, -13.01], [], [
  // Low tan-brown brick house deep under the oaks, white porch posts, brown hip roof.
  [334, { wall: 'brick', wallColour: '#94806e', roofColour: '#93857a', trim, porch: 'recessed', garage: { type: 'attached', doors: 1, wide: true, side: 'right', faces: 'street', colour: '#e4e0d4' } }],
]);
picture(4961, 'Oaklawn Drive', [-595.23, -13.01], [], [
  // Dark brown-red brick ranch behind the maple, tan-brown shingles.
  [321, { wall: 'brick', wallColour: '#80594c', roofColour: '#a39080', trim, porch: 'recessed' }],
]);

// ================================================= 11th Street

P = lot(1046.08, 1018.79, 1.03, 238.364, 238.55, 17); Q = lot(1061.18, 1035.32, .583, 237.379, 237.55, 21.25);
picture(4962, '11th Street', [1050.43, 990.63], [
  // Greige lap ranch, warm grey hip roof: black shutters, white grid windows,
  // black-railed entry deck, garage door with lights, one tall juniper by the corner.
  [802283825, {
    extra: { front: 1.03 }, style: { ...siding('#8f8c86', '#a59d95', trim), details: ['garage-windows'] }, fit: P.raise(.4, '#8a8780', 'block'), driveway: P.drive(-7, 4.2, 5.4),
    add: [overhead(.14, 4.6, 2), shut(triple(.41, 2.2, .75, 1.45), '#232427'), door(.525, '#3a3b40', .6), shut(pair(.66, 1.6, .75, 1.45), '#232427'), shut(sash(.88, 1, null, .75, 1.45), '#232427'), porch(.37, .57, 1.8, 'none', 0, { railing: true, colour: '#4a4038', deckColour: '#7a6a58', stepAt: .8 }),
      shut(sash(.24, .95, null, .8, 1.45, 'right'), '#232427'), shut(sash(.8, .95, null, .8, 1.45, 'right'), '#232427'), drain(.99)],
    planting: [bush(.905, 1.5, 2.3, '#3a5a34', .9), bush(.72, 2, .5, '#6d8a45', .8)],
  }],
  // Its neighbour round the bend: sage-grey lap with slate shutters at the left,
  // buff siding and a wide garage door at the right, terracotta-brown roof, timber deck.
  [412795478, {
    extra: { front: .583 }, style: siding('#8e9a90', '#9c8476', trim), fit: base(.35), driveway: Q.drive(5.4, 4.2, 5.4),
    add: [boards('front', .545, 1, -.08, 2.55, '#cdc0a5', 'siding', { projection: .03 }), shut(sash(.13, 1, null, .8, 1.35), '#5c6472'), shut(sash(.265, 1.2, null, .8, 1.35), '#5c6472'), shut(triple(.46, 2.6, .75, 1.45), '#5c6472'), door(.585, white, .6), overhead(.79, 4.9, 2.05), porch(.41, .56, 1.6, 'none', 0, { railing: true, colour: '#9a7858', deckColour: '#9a7858', stepSide: 'right' })],
  }],
]);
P = lot(1033.51, 1001.69, .816, 239.16, 239.16, 17.5); Q = lot(1017.75, 988.87, .288, 240.292, 240.15, 18);
picture(4963, '11th Street', [1050.43, 990.63], [
  // Mid-century house under one broad low gable: chocolate boards, clerestory
  // lights up to the ridge, glass wall beside an orange door, white garage door, brown carport screen.
  [861779181, {
    extra: { front: .816 }, style: { ...siding('#6a4c3b', '#7d6a5e', '#4d372b'), wall: 'wood' }, parts: [P(-5.6, 7.1, -8.5, 6.7, 2.3, 3.8, 'gable', 'v', { ridgeAt: P.world(-.1, 0) })], fit: P.raise(.1), driveway: P.drive(5.2, 6.7, 3.4),
    add: [glass('front', .25, 3.3, 1.42, .6, '#4d372b', [3, 1]), ...[[.25, 1.1, .3], [.345, 1.1, .55]].map(([u, w, h]) => ({ ...glass('front', u, w, 2.2, h, '#4d372b'), gable: true })), door(.44, '#b0714a', .6), { ...glass('front', .435, .85, 2.25, .6, '#4d372b'), gable: true }, glass('front', .555, 1.9, .25, 1.85, '#4d372b', [2, 2]), { ...glass('front', .53, 1, 2.2, .4, '#4d372b'), gable: true }, overhead(.83, 2.5, 1.75), stoop(.4, .5, 1.1),
      boards('front', 0, .1, -.08, 1.6, '#75553f', 'wood', { projection: .06 }), boards('front', .1, .14, -.08, 1.75, '#b58a48', 'wood', { projection: .08 })],
  }],
  // White lap ranch end-on beyond it: wide low gable with one high paired window, maroon-brown roof.
  [947176984, {
    extra: { front: .288 }, style: siding('#eceeee', '#8a6a66', trim), fit: base(.45, '#9fb0bc'),
    add: [{ ...pair(.645, 2, 1.75, .8, 'left'), casingColour: '#8a9aa6' }, triple(.3, 2.4, .8, 1.4), door(.5, '#7a4a42', .4), overhead(.83, 4.4, 2.05), stoop(.46, .54, 1.2), sash(.15, .9, null, .9, 1.3)],
    planting: [bush(.02, 2, 1.4, '#35472a', 1.2)],
  }, 4675],
]);
P = lot(1049.32, 958.1, 3.638, 239.455, 239.44, 17.75);
picture(4964, '11th Street', [1050.43, 990.63], [
  // White vertical-board ranch, slate low gable roof: set-back entry at the left,
  // black-shuttered windows, two flush white garage doors, flower bed along the wall.
  [626477352, {
    extra: { front: 3.638 }, style: { ...siding('#efebdf', '#7a7f88', trim), wall: 'wood' }, fit: base(.25), driveway: P.drive(8, 4.8, 6),
    add: [door(.1, '#3a3836', .4), shut(triple(.28, 3.4, .8, 1.4), '#3a3836'), shut(pair(.525, 2.2, .95, 1.3), '#4a4642'), shut(pair(.665, 1.7, .95, 1.3), '#4a4642'), overhead(.815, 2.6, 2.05), overhead(.925, 2.5, 2.05), stoop(.06, .14, 1.2), drain(.45)],
    planting: [bush(.47, 1.8, .7, '#7a9a4c', .9), bush(.6, 1.4, .5, '#a86a86', .8), bush(.24, 2.6, .6, '#7a4a6a', .8)],
  }],
]);

// ================================================= Maple Street

P = lot(771.58, 422.77, 4.574, 237.94, 237.94, 21); Q = lot(779.69, 413.24, 4.688, 238.138, 238.25, 29);
picture(4965, 'Maple Street', [744.15, 418.67], [
  // Split-foyer: greige lap upper floor jettied over red-brown brick, brick entry
  // bay with a white storm door, black shutters, two grey garage doors, wide drive.
  [776976054, {
    storeys: 2, extra: { front: 4.574 }, parts: [P(-8.7, 8.5, -2.7, 4.8, 3.35, 4.9, 'gable', 'u'), P(3.6, 8.4, -4.8, -2.7, 3.1, 3.5, 'shed', 'u')], style: siding('#d3cfc6', '#a5a4a4', trim), fit: P.raise(-1.15), driveway: P.drive(-5, 5, 7.6),
    add: [boards('front', 0, 1, -.3, 1.75, '#84584b', 'brick'), boards('front', .495, .61, 1.75, 4.35, '#84584b', 'brick'), boards('front', 0, .494, 1.72, 1.84, trim, 'wood', { projection: .16 }), boards('front', .611, 1, 1.72, 1.84, trim, 'wood', { projection: .16 }), shut(sash(.12, 1.1, null, 3.05, 1.15), '#26272b'), shut(sash(.375, 1.1, null, 3.05, 1.15), '#26272b'), shut(three(.82, 2.5, 2.85, 1.45), '#26272b'), { ...door(.555, white, .8), elevation: .62 }, overhead(.12, 2.8, 1.75, 'front', '#d9dadb'), overhead(.33, 2.8, 1.75, 'front', '#d9dadb'), pair(.8, 1.8, .75, .65), porch(.51, .6, 1.3, 'none', 0, { elevation: .58, railing: [.7, 1], colour: '#3a3b40' }), ...[.47, .64].map(u => ({ kind: 'lantern', u, face: 'front', y: 2.4 }))],
  }],
  // Cream metal workshop behind it with a tan wainscot and white roof.
  [676378330, {
    kind: 'garage', from: 'house', style: { ...steelRoof(siding('#e8e4cd', '#e2e3e1', trim), .5), wall: 'wood' }, fit: base(.12),
    add: [wainscot('front', 0, 1, .95, '#c9ad86', 'metal'), wainscot('left', 0, 1, .95, '#c9ad86', 'metal'), overhead(.35, 2.9, 2.1), man(.75, 'front', white), sash(.4, .8, null, 1.1, .9, 'left')],
  }],
]);
P = lot(768.07, 459.14, 4.799, 239.05, 238.12, 17.5);
picture(4966, 'Maple Street', [744.15, 418.67], [
  // White-fronted ranch on the slope: russet-grey hip roof, broad white stucco
  // chimney on the grey north end, brown board shutters, black timber stair up to the door.
  [1072048258, {
    extra: { front: 4.799 }, style: siding('#e9e6df', '#a08a80', trim), fit: P.raise(1, '#a5a29a'),
    add: [boards('left', 0, 1, -.08, 2.5, '#a5a3a0', 'siding'), P.chimney(-6.6, -1.6, 5.4, '#e6e3dc', .9, 2), shut(triple(.17, 2.4, .7, 1.5), '#8a6248'), man(.36, 'front', '#5a4a40'), shut(sash(.56, 1, null, 1, 1.2), '#8a6248'), shut(sash(.8, 1, null, 1, 1.2), '#8a6248'), porch(.3, .5, 1.5, 'none', 0, { railing: true, colour: '#2f2d2c', deckColour: '#3a3634', stepSide: 'right' })],
    planting: [shrub(.35, 5, 1.2, 'left', '#4c6630', 1), bush(.95, 2, 1.4, '#6d8a45', 1.2)],
  }],
]);
P = lot(729.4, 430.86, 1.555, 234.85, 234.1, 14.5);
picture(4967, 'Maple Street', [744.15, 418.67], [
  // Slate-blue lap cottage, dark grey hip roof: white-cased sashes, black door,
  // paired window at the right, low weathered deck across the middle.
  [808883136, {
    parts: [P(-7.4, 7.4, -3.7, 3.7, 3.26, 4.8, 'hip', 'u')], style: siding('#5c6f7b', '#8b8c90', trim), fit: P.raise(1.2, '#8f9296'), driveway: P.drive(5.6, 5.4, 5),
    add: [sash(.19, 1, null, .9, 1.4), sash(.44, 1, null, .9, 1.4), man(.635, 'front', '#2a292b'), pair(.86, 2, .55, 1.65), porch(.32, .75, 2.4, 'none', 0, { railing: false, deckColour: '#9a8c7c', skirtColour: '#7d6f60', stepAt: .5, treadWidth: 3 }), door(.55, white, .8, 'right'), stoop(.3, .8, 1.3, { face: 'right', concreteColour: '#8a7a70' }), drain(.995), drain(.02)],
    planting: [bush(.86, 1.8, .5, '#6d8a45', .7)],
  }],
]);
P = lot(725.18, 393.61, .749, 232.92, 232.73, 14.5);
picture(4968, 'Maple Street', [744.15, 418.67], [
  // Teal-grey cottage, taupe hip roof: two black-shuttered sashes in the end
  // wall over a pale base, three round shrubs.
  [746279263, {
    extra: { front: .749 }, style: siding('#728a8b', '#a89d92', trim), fit: P.raise(1, '#b9bec0'),
    add: [shut(sash(.2, 1, null, 1.15, 1.35, 'left'), '#2b2c30'), shut(sash(.7, 1, null, 1.15, 1.35, 'left'), '#2b2c30'), shut(three(.3, 2.4, .8, 1.5), '#2b2c30'), door(.52, white, .6), shut(sash(.75, 1, null, 1, 1.3), '#2b2c30'), stoop(.47, .57, 1.2), ...lights('back', [.2, .5, .8]), drain(.02, 'left')],
    planting: [shrub(.36, 1.4, 1.2, 'left', '#6d9a4c', .9), shrub(.62, 1, .9, 'left', '#6d9a4c', .9), shrub(.86, .9, .9, 'left', '#6d9a4c', .9)],
  }],
]);
P = lot(771.01, 269.98, 4.726, 232.239, 234.31, null); S = lot(...P.world(55, 21), 4.223, 232.239, 234.31, null);
picture(4969, 'Maple Street', [711.26, 275.26], [
  // Morningside Center, one storey of grey-blue lap wings on a high concrete base:
  // pale grey roofs, split gable at the west end with a recessed white door on a
  // white-railed concrete terrace and stair.
  [50202561, {
    parts: [P(-3.2, 13.9, -9, 47.5, 5.7, 8.3, 'gable', 'v'), P(23.5, 39, -9, 39.2, 5.7, 8.1, 'gable', 'v'), P(-29.3, 41.5, -24.6, -7.6, 5.7, 8.4, 'hip', 'u'), P(38, 71.1, -9.8, 4.9, 5.7, 7.9, 'gable', 'u'), P(-51, -34.8, -47, 26.2, 5.7, 8.1, 'gable', 'v'), P(-24.9, -10, -46.7, -20, 5.7, 7.9, 'gable', 'v'), P(-29.3, -14.2, -9, 8, 5.7, 7.9, 'gable', 'v', { annex: true }), P(-70.9, -50, 13, 26.2, 5.7, 7.8, 'gable', 'u', { annex: true }), S(-9, 9, -19, 15, 5.7, 7.9, 'gable', 'v', { annex: true })],
    style: siding('#a9b5c1', '#c6cbca', white), fit: { ...P.raise(.6, '#b0a89c'), outlineWalls: false },
    add: [boards('front', .5265, .5435, 0, 2.7, '#8894a1'), door(.535, white, .5), porch(.51, .594, 1.3, 'none', 0, { railing: true, colour: white, concreteColour: '#b9b1a5', skirtColour: '#a39c90', stepSide: 'left' }), ...[.49, .58].map(u => ({ kind: 'lantern', u, face: 'front', y: 2.3 })),
      ...lights('front', [.05, .17, .23, .34, .42, .69, .85, .95]), ...lights('left', [.1, .3, .6, .85]), ...lights('right', [.3, .42])],
  }],
]);
picture(4970, 'Maple Street', [711.26, 275.26], [
  // Umber brick duplex, taupe hip roof with dark eaves, narrow bronze-framed windows.
  [224158413, {
    extra: { front: 1.66 }, style: brick('#6d584c', '#a7988b', '#4a4038'), fit: base(.15), driveway: P.drive(-5.5, 5.4, 13),
    add: [...[.08, .45, .82].map(u => framed(sash(u, 1, null, .95, 1.15, 'right'), '#3a332e')), pair(.32, 1.5, .8, 1.3), man(.45, 'front', '#5a4038'), man(.6, 'front', '#5a4038'), pair(.8, 1.5, .8, 1.3), sash(.1, 1, null, .8, 1.3)],
  }, 4724],
], [
  // Its neighbour up the street: buff-tan end wall, taupe hip roof.
  [591946906, { wall: 'siding', wallColour: '#b7a585', roofColour: '#aa9d92', trim: '#6a5a4c', porch: 'stoop' }],
]);

P = lot(686.95, 266.08, 1.591, 229.014, 229.16, 21.25); Q = lot(691.77, 235.33, 1.566, 228.498, 228.52, 16.5);
picture(4971, 'Maple Street', [711.26, 275.26], [
  // U-shaped row of small flats round a courtyard: buff brick, low taupe hip roofs with
  // dark gutters, brown doors, flower beds, two clipped hedge balls by the street wing.
  [1025756921, {
    kind: 'apartments', from: 'house', extra: { front: 1.591 }, parts: [P(-14.9, 14.9, -6.9, -.8, 2.9, 4, 'hip', 'u'), P(-14.9, -6.4, -4.5, 9.8, 2.9, 4, 'hip', 'v'), P(7.4, 14.9, -4.5, 8.9, 2.9, 4, 'hip', 'v'), P(-8.8, 9.1, -9.5, -6.9, 2.8, 2.9, 'flat', 'u', { annex: true })], style: brick('#b8a48c', '#aaa197', '#4a4038'), fit: P.raise(.3, '#b8a48c'), entryWalk: P.walk(-1, 0, 1.4),
    add: [sash(.325, 1.2, null, 1, 1.1), man(.39, 'front', '#4a3c34'), framed(triple(.55, 2.6, .8, 1.35), '#4a4038'), framed(sash(.63, 1, null, .8, 1.35), '#4a4038'), man(.7, 'front', '#5a3a32'), framed(pair(.875, 2.2, .7, 1.45), '#4a4038'), framed(pair(.14, 2.2, .7, 1.45), '#4a4038'), drain(.752)],
    planting: [bush(.8, 2.2, 1.5, '#4c7030', 1.6), bush(.965, 2, 1.5, '#4c7030', 1.6), bush(.44, 2.2, .6, '#7a8a4c', .9), bush(.6, 2, .5, '#b07a86', .9)],
  }],
  // Its twin next along Maple Street, in mottled dark brown brick.
  [592855969, {
    kind: 'apartments', from: 'house', style: brick('#7b6a59', '#aaa197', '#4a4038'), fit: base(.25),
    add: [framed(pair(.57, 1.5, .8, 1.3, 'left'), '#4a4038'), framed(sash(.9, 1, null, .8, 1.3, 'left'), '#4a4038'), framed(pair(.18, 1.6, .8, 1.3), '#4a4038'), man(.36, 'front', '#4a3c34'), framed(triple(.6, 2.4, .8, 1.3), '#4a4038'), framed(sash(.88, 1, null, .8, 1.3), '#4a4038')],
    planting: [bush(.03, 1.8, .9, '#7f9a4c', 1)],
  }],
]);

// ================================================= Vine Street

P = lot(453.76, 1286.6, 4.728, 241.86, 241.94, 19.25);
picture(4972, 'Vine Street', [429.77, 1285.33], [
  // Cream bungalow behind the street maple: low white-boarded gable with three attic
  // lights, smaller gabled porch on red brick piers, seven concrete steps between brick cheeks.
  [80257737, {
    extra: { front: 4.728 }, parts: [P(-5.4, 3.4, -8.1, 8.1, 4, 6.6, 'gable', 'v', { annex: true }), P(3.4, 5.5, -4.5, 4.4, 3.8, 5.2, 'gable', 'u', { annex: true })],
    style: mainPorch(siding('#e6dfc0', '#9a9189', trim)), fit: inside(P.raise(1.15, '#7d5a4e', 'brick')), entryWalk: P.walk(1.3, 11, 1.6),
    add: [under(0, .8, 2.4, 3, { postColour: '#9a5344', postWidth: .55, postTrim: false, postBase: { colour: '#9a5344', material: 'brick', width: .75, height: .9, toGrade: true }, stepAt: .74, treadWidth: 2.4, concreteColour: '#b9b4a8', skirt: 'lattice', skirtColour: '#8a4c40' }), peak(.42, .8, .8, .5, { gableColour: '#e8dca0' }),
      door(.57, white, 1.1), pair(.2, 1.8, .7, 1.4), { ...three(.4, 2, 3.25, .8), gable: true }, ...lights('left', [.1, .4, .66]), ...lights('right', [.35, .6])],
    planting: [bush(.33, 2.6, 2.8, '#6f3f3e', 3.6), bush(.9, 2.2, 1.7, '#4c6630', 1.4)],
  }],
]);
P = lot(402.46, 1323.88, 3.1416, 241.08, 241.08, 17.25); Q = lot(406.42, 1303.17, 1.598, 241.784, 241.71, 21.5);
picture(4973, 'Vine Street', [429.77, 1285.33], [
  // Brown ribbed-steel workshop under a pale metal roof, white door and window on the yard side.
  // Its photographed walls replace the inferred south-workshops model.
  [823004367, {
    extra: { workshop: undefined }, parts: [P(-12.5, 12.5, -5, 5, 3.1, 4.7, 'gable', 'u')], style: { ...steelRoof(siding('#655c58', '#bab7b2', '#4c4442'), .5), wall: 'wood' }, fit: base(.1),
    add: [sash(.15, 1, null, 1, 1.1, 'back'), man(.32, 'back', white), overhead(.3, 3, 2.4), man(.55, 'front', white)],
  }],
  // Grey Victorian cottage with a bright blue metal roof: steep street gable over a
  // wrap-round porch on round white columns, white balusters over lattice, gabled side wing.
  [223431392, {
    extra: { front: 1.598 }, parts: [Q(-4.4, 3.1, 2.1, 8.1, 3.3, 6.1, 'gable', 'v'), Q(-4.4, 4.4, -.8, 4.9, 3.3, 5.8, 'gable', 'u'), Q(-4.4, 4.4, -10.3, -.8, 2.8, 3.5, 'gable', 'v')],
    style: steelRoof(siding('#858b8f', '#4a78a6', trim), .3), fit: inside(Q.raise(.65, '#8d9093', 'block')), entryWalk: Q.walk(-3.6, 11),
    add: [porch(0, .852, 2.3, 'shed', 5, { colour: trim, postWidth: .22, railing: true, skirt: 'lattice', skirtColour: '#d9d9d4', roofRise: .8, stepSide: 'left' }), sash(.15, .85, null, .6, 1.5), door(.33, white, .6), three(.6, 2.1, .6, 1.5),
      sash(.17, .85, null, .6, 1.6, 'right'), pair(.38, 1.7, .6, 1.6, 'right'), sash(.7, .9, null, .9, 1.1, 'right'), sash(.85, .9, null, .9, 1.1, 'right')],
  }, 4582],
]);
P = lot(409.57, 1284.99, 1.727, 242.1, 242.1, 18.25); Q = lot(403.63, 1255.09, 1.557, 243.139, 243.15, 24);
picture(4974, 'Vine Street', [429.77, 1285.33], [
  // White lap house close to the walk: street gable over a deep hipped porch, its left
  // bay closed in with lap boards, tapered white posts on brown brick piers, tall grasses.
  [432817450, {
    extra: { front: 1.727 }, parts: [P(-4.4, 2.2, -1.5, 7.5, 3.4, 6.4, 'gable', 'v'), P(-4.4, 4.5, -9.5, 2.4, 3.4, 6.2, 'hip', 'u'), P(-4.2, -1.1, 7.5, 9.7, 2.9, 3, 'flat', 'u', { annex: true })],
    style: siding(white, '#a39b90', trim), fit: inside(P.raise(.75, '#dfe1e1')), entryWalk: P.walk(1.4, 10),
    add: [porch(0, .744, 2.4, 'shed', 3, { colour: '#4a4a4c', postColour: trim, postWidth: .36, postBase: { colour: '#7d705c', material: 'brick', width: .75, height: 1, toGrade: true }, railing: [.5, 1], roofRise: .7, eave: 3.15, datum: 242.1, stepSide: 'right' }),
      framed(sash(.5, 1.6, null, .7, 1.5), '#5a5550'), door(.68, white, .8), ...lights('right', [.35, .6, .85]), ...lights('left', [.3, .55, .8])],
    planting: [bush(.56, 2.2, 1.1, '#93a068', 3.3), bush(.69, 2, 1, '#93a068', 3.3)],
  }, 4973],
  // Big white two-storey farmhouse on the corner lot: grey hip roof, street gable and
  // a gabled side bay with small arched attic lights, porch round two sides, white rails.
  [530972611, {
    extra: { front: 1.557 }, storeys: 2, parts: [Q(-3.5, 5.3, -7.4, 7.2, 6, 9.6, 'hip', 'v'), Q(-5.9, 0, -1, 3.4, 6, 8.6, 'gable', 'u'), Q(-3.4, 5.2, 3, 7.3, 6, 9, 'gable', 'v'), Q(-3.5, -1.5, -7.4, -1, 6, 6.3, 'hip', 'v'), Q(-3.5, -1.5, 3.4, 7.2, 6, 6.3, 'hip', 'v')],
    style: siding(white, '#a5a3a1', trim), fit: inside(Q.raise(.9, '#a9a49b')), entryWalk: Q.walk(1.5, 11),
    add: [sash(.45, .95, null, 3.45, 1.5), sash(.77, .95, null, 3.45, 1.5), sash(.38, .95, null, .7, 1.6), door(.6, white, .9), sash(.83, .95, null, .7, 1.6), { ...sash(.607, .6, null, 5.9, .9), gable: true },
      ...[.51, .66].flatMap(u => [sash(u, .9, null, 3.45, 1.5, 'left'), sash(u, .9, null, .7, 1.6, 'left')]), ...[.27, .87].map(u => sash(u, .95, null, 3.45, 1.5, 'left')), sash(.87, .95, null, .7, 1.6, 'left'), { ...sash(.585, .6, null, 5.8, .9, 'left'), gable: true }, ...[.7, 3.45].map(y => sash(.4, .95, null, y, 1.5, 'right')),
      porch(.222, .99, 2.2, 'shed', 4, { colour: trim, postWidth: .22, railing: true, skirt: 'lattice', skirtColour: '#d9d9d4', roofRise: .8, eave: 3.3, datum: 243.139 }), porch(.74, .985, 2.2, 'shed', 3, { face: 'left', colour: trim, postWidth: .22, railing: true, skirt: 'lattice', skirtColour: '#d9d9d4', roofRise: .8, eave: 3.3, datum: 243.139, steps: 0 })],
    planting: [shrub(.55, 3, 1.4, 'left', '#5f7f38', 1.6), shrub(.8, 2.6, 1.3, 'left', '#6d8a45', 3.4), shrub(.93, 2.6, 1.2, 'left', '#5f7f38', 3.4), bush(.9, 2.6, 1.6, '#4c6630', 3.4)],
  }, 4581],
]);

// ================================================= East Polk Street

P = lot(1406.05, 1307.98, 3.127, 235.572, 235.75, 19); Q = lot(1386.95, 1307.58, 3.181, 234.921, 235.17, 19.75);
picture(4975, 'East Polk Street', [1387.69, 1332.39], [
  // White wide-lap ranch over a low brick base, slate-blue metal roof, dark shutters.
  [304890198, {
    extra: { front: 3.127 }, style: steelRoof(siding('#e8e7e0', '#4c5160', trim), .3), fit: base(.3), driveway: P.gravel(-9, 1, 4),
    add: [wainscot('front', 0, 1, .5, '#8a5648', 'brick'), shut(sash(.17, 1.1, null, .9, 1.3), '#3c414c'), door(.42, white, .4), shut(triple(.635, 2.9, .75, 1.45), '#3c414c'), shut(sash(.92, 1.1, null, .9, 1.3), '#3c414c'), shut(sash(.25, .9, null, 1.1, 1.05, 'left'), '#3c414c'), shut(sash(.66, 1, null, .7, 1.5, 'left'), '#3c414c'), stoop(.38, .46, 1.1)],
  }],
  // White-painted cottage: street gable at the left, charcoal hip roof behind, shed porch over the door.
  [717708793, {
    extra: { front: 3.181 }, parts: [Q(-4.7, 4.7, -6.4, 3.4, 3.6, 6.5, 'hip', 'u'), Q(-4.7, .4, .5, 6.5, 3.6, 5.9, 'gable', 'v'), Q(.4, 4.7, 1.8, 3.4, 3.6, 3.8, 'hip', 'u')], style: siding('#e4e3de', '#444852', trim), fit: inside(base(.25)), driveway: Q.gravel(3.6, 6, 5),
    add: [sash(.29, 1, null, .9, 1.5), door(.63, white, .6), sash(.83, .9, null, 1.05, 1.1), porch(.54, 1, 2.2, 'shed', 2, { colour: trim, postWidth: .12, roofRise: .6 }), ...lights('left', [.3, .6]), ...lights('right', [.3, .7])],
  }],
], [
  // Low white outbuilding behind the two houses.
  [833211905, { wall: 'siding', wallColour: '#e6e7e6', roofColour: '#8f9296', trim }],
]);
P = lot(1412.38, 1352.83, 6.256, 237.791, 237.83, 18.5);
picture(4976, 'East Polk Street', [1387.69, 1332.39], [
  // White lap cottage up the bank: brown hip roof, picture window, dark storm door.
  [164596578, {
    extra: { front: 6.256 }, style: siding('#e9ebec', '#7d6d65', trim), fit: base(.4), driveway: P.gravel(-7.5, 2, 3),
    add: [pair(.2, 1.3, .9, 1.25), triple(.52, 2.4, .8, 1.45), man(.74, 'front', '#2f2f33'), stoop(.68, .82, 1.2, { railing: true, colour: '#33353a' }), sash(.25, .9, null, .9, 1.2, 'right'), sash(.7, .9, null, .9, 1.2, 'right')],
    planting: [bush(.4, 3, .9, '#6d8a45', 1.2), bush(.06, 1.6, .7, '#a5694f', 1.2)],
  }],
]);
P = lot(1365.47, 1367.12, 6.307, 237.06, 237.26, 31.75);
picture(4977, 'East Polk Street', [1387.69, 1332.39], [
  // White lap house at the end of its long drive: pale grey roof, low street gable with
  // three sashes, dark door beside it, broad white chimney at the far end.
  [545694195, {
    extra: { front: 6.307 }, style: siding(white, '#b4b1aa', trim), fit: base(.35), driveway: P.gravel(-9, 4, 3.6),
    parts: [P(-9.2, 5, -2.6, 5, 3, 4.6, 'gable', 'u', { annex: true }), P(-3.2, 1.9, 3, 7.9, 2.9, 4.2, 'gable', 'v'), P(-5.1, 5, -7.8, -2.6, 2.9, 3, 'flat', 'u')],
    add: [framed(three(.6, 2.9, .9, 1.15), trim), man(.375, 'front', '#3a3634'), framed(three(.2, 2.6, .9, 1.15), trim), sash(.9, 1, null, .9, 1.15), P.chimney(-8.6, .6, 5.6, '#e6e6e1', .9, 1.6), ...lights('right', [.3, .7])],
    planting: [bush(.78, 3, 1.6, '#4c6630', 1.6)],
  }],
]);

// ================================================= Bryan Street

P = lot(-861.98, 1308.06, 6.272, 235.666, 235.57, 25.25);
picture(4978, 'Bryan Street', [-885.56, 1275.18], [
  // Tan lap ranch end-on to the street: lower gable with two white garage doors, set-back
  // entry behind a redwood rail, grey-brown shingles, small high windows down the side.
  [972834471, {
    extra: { front: 6.272 }, parts: [P(-8.1, 8.2, -9.9, 7.4, 3.1, 5.8, 'gable', 'v', { ridgeAt: P.world(-1.6, 0) }), P(-7.6, 1.8, 6.5, 9.9, 3.05, 4.8, 'gable', 'v'), P(1.8, 8.2, 6, 7.4, 3.1, 3.2, 'hip', 'u')], style: siding('#c0b294', '#94908b', trim), fit: inside(base(.25)), driveway: P.drive(-3, 9.9, 7),
    add: [overhead(.175, 2.7, 2.05), overhead(.42, 2.7, 2.05), door(.75, white, .5), pair(.87, 1.4, .8, 1.25), porch(.615, 1, 2.2, 'shed', 2, { colour: '#a0623f', postColour: trim, postWidth: .2, railing: true, deckColour: '#a0623f', roofRise: .35, stepSide: 'left' }), ...[.18, .42, .66, .8].map(u => sash(u, .8, null, 1.35, .9, 'right')), ...lights('left', [.3, .6])],
    planting: [bush(.94, 1.2, 1, '#4c6630', 2.9), bush(.76, 1.6, .5, '#b5a04a', 2.9)],
  }, 4842],
], [
  // White cottage under the big maple, charcoal roof, porch.
  [188238053, { wall: 'siding', wallColour: '#e6e8ea', roofColour: '#5c5f66', trim, porch: 'full' }],
]);
P = lot(-889.5, 1305.82, 6.251, 235.426, 235.62, 22); Q = lot(-906.92, 1309.2, .017, 235.65, 235.35, 24.75);
picture(4979, 'Bryan Street', [-885.56, 1275.18], [
  // Blue-grey lap cottage, faded red-brown shingles: white door over timber steps at
  // the left, two sashes together, one at the far end, cream block base.
  [842638946, {
    extra: { front: 6.251 }, style: siding('#8c9aa5', '#8d6558', trim), fit: P.raise(.65, '#cbc8ba', 'block'), entryWalk: P.walk(-4.7, 8.5),
    add: [door(.07, white, .7), porch(0, .16, 1.5, 'none', 0, { railing: true, colour: '#a3937e', deckColour: '#a3937e', skirtColour: '#8d7f6c' }), sash(.235, .9, null, .7, 1.5), sash(.335, .9, null, .7, 1.5), sash(.79, 1, null, .7, 1.5), drain(.985), ...lights('right', [.3, .7])],
    planting: [bush(.2, 1.6, .7, '#8a9a6c', .9)],
  }, 4842],
  // Putty-coloured ribbed-steel garage behind the board fence, grey roof.
  [6239290, {
    kind: 'garage', from: 'house', style: { ...siding('#c5c4b5', '#8a8a8e', '#5c5c60'), wall: 'wood' }, fit: { ...base(.08), blankFaces: ['front', 'left'] }, add: [overhead(.5, 4.6, 2.2, 'right')],
  }, 4845],
]);
P = lot(-910, 1261.62, 3.123, 233.188, 232.66, 16.25);
picture(4980, 'Bryan Street', [-885.56, 1275.18], [
  // White lap house under the spreading oak: high navy-painted base on the slope, grey hip roof.
  [22311847, {
    extra: { front: 3.123 }, style: siding(white, '#8f8d89', trim), fit: P.raise(1.4, '#2f3743', 'block'),
    add: [sash(.3, 1, null, .75, 1.4, 'right'), sash(.76, 1, null, .75, 1.4, 'right'), drain(.02, 'right'), pair(.16, 1.6, .75, 1.4), door(.42, white, .6), pair(.7, 1.6, .75, 1.4), stoop(.36, .48, 1.4)],
  }],
]);

// ================================================= West 3rd Street, east side

P = lot(705.78, 2126.31, 3.156, 233.095, 233.13, 16.75);
picture(4981, 'West 3rd Street', [697.06, 2148.41], [
  // Faded blue board cottage: street gable with one window in a patch of white boards,
  // low porch on blue posts at the right over lattice, white-boarded rear lean-to.
  [347154328, {
    extra: { front: 3.156 }, parts: [P(-3.9, .1, -6.4, 6.4, 3, 5.2, 'gable', 'v'), P(.1, 3.9, -6.4, 3.8, 2.95, 4.5, 'gable', 'u')], style: siding('#93a5b9', '#76716d', trim), fit: inside(P.raise(.5, '#cfcdc4', 'block')), entryWalk: P.walk(3, 7.5),
    add: [boards('front', .12, .35, .55, 2.45, '#e9e9e4'), sash(.235, .85, null, .95, 1.15), sash(.58, .7, null, .6, 1.4), door(.72, white, .8), pair(.88, 1.2, .7, 1.3), porch(.52, 1, 2.2, 'shed', 3, { colour: '#8e9aa5', postWidth: .14, roofRise: .5, skirt: 'lattice', skirtColour: '#b9bcbc', stepSide: 'right' }),
      boards('left', 0, .4, -.08, 2.4, '#e6e4dc'), ...[.08, .2, .33].map(u => sash(u, .75, null, .5, 1.6, 'left'))],
    planting: [bush(.8, 1.8, .9, '#6d8a45', 3)],
  }],
]);
P = lot(697.53, 2167.09, 6.256, 234.524, 234.61, 15.5);
picture(4982, 'West 3rd Street', [697.06, 2148.41], [
  // White vinyl ranch above the retaining wall: ribbed grey roof, black shutters,
  // fan-lit pale door, concrete stoop and a walk down to the street steps.
  [504392077, {
    extra: { front: 6.256 }, style: steelRoof(siding('#e9e9ea', '#8d8f97', trim), .3), fit: base(.35), entryWalk: P.walk(-2.5, 5.4, 1.2, 14),
    add: [shut(pair(.13, 1.7, .85, 1.3), '#232529'), door(.305, '#d5d6d8', .4), shut(pair(.505, 1.7, .95, 1.2), '#232529'), shut(pair(.85, 1.7, .95, 1.2), '#232529'), stoop(.23, .38, 1.3, { concreteColour: '#8f8c86' }), drain(.004), drain(.996), ...lights('left', [.3, .7]), ...lights('right', [.3, .7])],
  }],
]);
P = lot(684.89, 2127.2, 3.123, 234.117, 234.14, 16.5);
picture(4983, 'West 3rd Street', [697.06, 2148.41], [
  // White shingle-sided cottage facing West 3rd: pale grey roof, small pedimented
  // portico on round white columns over block piers, dark board shutters, overgrown beds.
  [261513012, {
    extra: { front: 3.123 }, parts: [P(-6.3, 6.3, -6.8, 4.9, 3.3, 5.5, 'gable', 'u')], style: siding(white, '#b5b5b1', trim), fit: inside(base(.4)), entryWalk: P.walk(-.4, 8),
    add: [shut(sash(.1, 1, null, .65, 1.6), '#3a3d42'), shut(sash(.435, 1, null, .65, 1.6), '#3a3d42'), man(.54, 'front', '#3a3632'), shut(sash(.72, 1, null, .65, 1.6), '#3a3d42'), shut(sash(.9, 1.5, null, .65, 1.6), '#3a3d42'),
      porch(.41, .76, 1.9, 'gable', 2, { colour: trim, postWidth: .28, roofRise: .9, gableFill: true, gableColour: white, gableMaterial: 'siding', postBase: { colour: '#a5a5a3', material: 'block', width: .55, height: .75, toGrade: true }, stepSide: 'left' }), P.chimney(4.6, -1.4, 6, '#8a8a88', .3, .3), ...lights('left', [.4, .8])],
    planting: [bush(.2, 2.4, .9, '#6d8a45', 1), bush(.33, 1.6, 1.1, '#5f7f38', 1.2), bush(.6, 2.4, .7, '#7f9a5c', 2.9), bush(.82, 2.6, .5, '#6d8a45', .9), bush(.99, 1.4, .9, '#5f7f38', .8)],
  }],
], [
  // Tan house across Martin Street, garage gable forward, behind the big juniper.
  [196060330, { wall: 'siding', wallColour: '#b9ad9a', roofColour: '#a79a92', trim, frontGable: true, garage: { type: 'attached', doors: 1, wide: true, side: 'left', faces: 'street', colour: '#a89d8e' } }],
]);

// ================================================= 3rd Street, west end

P = lot(-934.22, 2156.43, 3.128, 229.342, 229.48, 18.75);
picture(4984, '3rd Street', [-944.96, 2180.9], [
  // Dark brown bungalow under a russet hip roof: porch on tapered white posts and dark
  // boarded piers, new cedar rails and skirt that run on as an open deck at the right.
  [700702936, {
    extra: { front: 3.128 }, parts: [P(-5.3, 1.8, -7.5, 7.6, 3.6, 5.7, 'hip', 'v', { annex: true }), P(1.8, 5.3, -7.5, 4.7, 3.6, 5, 'hip', 'v', { annex: true })], style: mainPorch(siding('#5b5551', '#a3816c', trim)), fit: inside(P.raise(.8, '#6d6a66', 'block')), driveway: P.drive(7.4, 2, 3.2),
    add: [under(0, .67, 2.9, 3, { colour: '#b5764c', postColour: trim, postWidth: .42, postTrim: false, postShape: 'tapered', postBase: { colour: '#5a504a', material: 'wood', width: .7, height: .95, toGrade: true }, railing: true, skirtColour: '#b5764c', deckColour: '#a06a48', steps: 0 }), porch(.67, .97, 2.4, 'none', 0, { colour: '#b5764c', railing: true, skirtColour: '#b5764c', deckColour: '#a06a48', stepSide: 'right' }),
      pair(.16, 2, .6, 1.5), door(.37, white, .8), sash(.53, 1.1, null, .6, 1.5), sash(.85, .9, null, .7, 1.4), ...lights('left', [.16, .3, .55], .85, .7, 1.4), drain(.67)],
  }],
]);
P = lot(-944.28, 2205.09, 6.275, 227.307, 227.9, 22.25);
picture(4985, '3rd Street', [-944.96, 2180.9], [
  // Brown brick Cape with a steep roof flaring out over the front porch: wide white
  // shed dormer with three sashes, oval-glass door, octagon light, brick garage gable at the right.
  [662052925, {
    extra: { front: 6.275 }, storeys: 1.5, parts: [P(-8.2, .4, -7.9, 3.1, 3.9, 7.7, 'gable', 'u'), P(.3, 9.7, -7.9, 8.1, 3.6, 6.4, 'gable', 'v')], style: brick('#93705c', '#7f7974', trim), fit: inside(P.raise(.45)), driveway: P.drive(5, 8.1, 6), entryWalk: P.walk(-1.6, 5.4, 1.2, 9),
    add: [shut(pair(.2, 1.8, .85, 1.35), '#4a5a66'), { ...door(.36, white, .2), sidelights: true }, glass('front', .458, .45, 1.55, .45, trim), dormer(.39, 3.6, 'shed', { pos: P.world(-1.4, 1.9), wallHeight: 1.5, rise: .5, layout: 'triple-vertical' }),
      porch(.02, .475, 1.8, 'shed', 3, { colour: trim, postWidth: .16, roofRise: .6, eave: 3.4, datum: 227.307, concreteColour: '#96938e' }), overhead(.737, 4.9, 2.1), ...lights('right', [.35, .65]), ...lights('left', [.3, .6])],
    planting: [bush(.44, 1.4, .8, '#7f9a5c', 2.6)],
  }],
], [
  // Greige house behind the pin oak, grey hip roof, covered patio on the low side.
  [314848058, { wall: 'siding', wallColour: '#b9b1a5', roofColour: '#9a9590', trim }],
]);
picture(4986, '3rd Street', [-944.96, 2180.9], [], [
  // White house down the street with its garage gable to the front, brown-grey roof.
  [1631910006, { wall: 'siding', wallColour: white, roofColour: '#a1958a', trim, frontGable: true, garage: { type: 'attached', doors: 1, side: 'right', faces: 'street', colour: '#e4e4e0' } }],
]);

// ================================================= Clay Street

P = lot(-1268.74, 1838.62, 3.127, 225.969, 225.93, 19);
picture(4987, 'Clay Street', [-1292.93, 1860.2], [
  // Pale yellow bungalow with a broad tan-orange hip roof: deep corner porch on white
  // posts over red brick piers, maroon shutters, brick steps, red-brown base.
  [1617776749, {
    extra: { front: 3.127 }, parts: [P(-5.4, 5.4, -7.7, 7.7, 3.4, 6.2, 'hip', 'v')], style: mainPorch(siding('#e9ddab', '#b8957c', trim)),
    outline: [[-1274.07, 1843.85], [-1263.28, 1843.71], [-1263.45, 1830.89], [-1274.24, 1831.03]],
    fit: { ...P.raise(.65, '#85574c', 'brick'), roofOutline: [[-1274.03, 1846.35], [-1263.24, 1846.21], [-1263.45, 1830.89], [-1274.24, 1831.03]] },
    add: [under(0, 1, 2.5, 2, { postWidth: .4, postTrim: false, postBase: { colour: '#9a5548', material: 'brick', width: .75, height: .95, toGrade: true }, railing: true, colour: '#7a5648', postColour: trim, stepAt: .5, treadWidth: 2.2, concreteColour: '#96584b', stepMaterial: 'brick', skirtColour: '#85574c' }),
      shut(sash(.2, .95, null, .6, 1.5), '#75403a'), door(.5, white, .7), shut(sash(.78, .95, null, .6, 1.5), '#75403a'), sash(.2, .8, null, .8, 1.4, 'left'), pair(.385, 1.9, .75, 1.45, 'left'), sash(.7, .85, null, .8, 1.45, 'left'), ...lights('right', [.25, .5, .75])],
    planting: [shrub(.08, 3, .8, 'left', '#6d8a45', 1), shrub(.38, 2.4, .6, 'left', '#7f9a5c', .9)],
  }],
]);
P = lot(-1267.41, 1889.48, -1.592, 225.269, 225.32, 16.5);
picture(4988, 'Clay Street', [-1292.93, 1860.2], [
  // House being rebuilt: bare white sheathing, new charcoal hip roof, fan-lit white door and one window in.
  [1683152734, {
    extra: { front: -1.592 }, parts: [P(-8.7, 8.7, -5, 4.9, 2.9, 5.3, 'hip', 'u')], style: siding('#e8eaea', '#555a66', trim), fit: base(.25),
    add: [door(.5, white, .4, 'left'), sash(.75, 1.1, null, .7, 1.4, 'left'), sash(.3, 1.1, null, .8, 1.3)],
  }],
]);
P = lot(-1306.22, 1885.12, 1.538, 222.641, 222.85, 15);
picture(4989, 'Clay Street', [-1292.93, 1860.2], [
  // Stone-grey lap house in the shade: gable end to Clay Street on a high pale block
  // base, slate-grey roof, corner windows, timber deck in front of the low wing.
  [1656803820, {
    extra: { front: 1.538 }, style: siding('#bbb3a4', '#878d96', trim), fit: P.raise(1.35, '#aaa8a0', 'block'),
    add: [pair(.19, 1.4, .8, 1.5, 'right'), sash(.55, .8, null, 1.5, .7, 'right'), sash(.93, .9, null, .8, 1.5), pair(.62, 1.7, .8, 1.4), door(.29, white, 1.2), porch(.02, .34, 2.2, 'none', 0, { railing: true, colour: '#6a5a4c', deckColour: '#7a6a58', stepSide: 'right' })],
  }],
], [
  // Tan house beyond it, brown-grey roof, garage to the street.
  [1718934942, { wall: 'siding', wallColour: '#b9a88e', roofColour: '#a3958a', trim, garage: { type: 'attached', doors: 1, wide: true, side: 'left', faces: 'street', colour: '#b9a88e' } }],
]);
P = lot(-1312.83, 1829.92, 1.559, 225.392, 226.17, 21.25);
picture(4990, 'Clay Street', [-1292.93, 1860.2], [
  // Long taupe lap ranch, brown-grey hip roof with a low brick chimney: white
  // double garage door with lights at the left, cream trim, white panel rail by the entry.
  [1697543764, {
    extra: { front: 1.559 }, style: { ...siding('#8b7a6a', '#ab9e92', '#e2d9c8'), details: ['garage-windows'] }, fit: P.raise(.35, '#a39a8c'), driveway: P.drive(-8.6, 3.1, 6),
    add: [overhead(.13, 4.9, 2.05), sash(.35, .8, null, 1.1, 1.1), man(.49, 'front', '#4a3a30'), sash(.6, 1, null, 1, 1.1), pair(.82, 1.6, .95, 1.2), P.chimney(.5, -1, 6.2, '#8a5a4a', 1, .6), ...fences([[-.6, 4.2], [-.6, 6.2], [4.4, 6.2]].map(p => P.world(...p)), .9, '#e4e4de')],
    planting: [bush(.93, 2.2, 1.5, '#4c6630', 1.5)],
  }, 4647],
]);

// ================================================= Belair Drive

P = lot(-2184.1, 1463.28, 3.11, 221.06, 221.01, 20.75); Q = lot(-2214.52, 1462.6, 3.122, 222.79, 222.79, 23);
picture(4991, 'Belair Drive', [-2208.61, 1487.77], [
  // Dark red-brown brick ranch, pale grey hip roof, two white garage doors, white vinyl fence along the side.
  [1822226917, {
    extra: { front: 3.11 }, parts: [P(-12.4, 12.5, -6.8, 6.5, 3.4, 5.8, 'hip', 'u'), P(-12.4, -2.2, 2, 8, 3.4, 5.3, 'hip', 'v')], style: brick('#70534a', '#a39f98', trim), fit: base(.3), driveway: P.drive(-7.3, 8, 6),
    add: [overhead(.115, 2.6, 2.05), overhead(.29, 2.6, 2.05), pair(.3, 1.6, .9, 1.3, 'left'), pair(.62, 1.6, .9, 1.3, 'left'), door(.5, white, .4), triple(.65, 2.4, .8, 1.4), pair(.86, 1.6, .9, 1.3), ...fences([[-15, -8], [-15, 6.5]].map(p => P.world(...p)), 1.6, '#e9eae8')],
  }],
  // Two-storey house: cream lap upper floor over red brick, brick garage gable
  // with two white panelled doors and a round louvre, low grey-roofed entry wing at the left.
  [1920523630, {
    extra: { front: 3.122 }, storeys: 2, parts: [Q(-6, 7.1, -2.8, 4.6, 5.5, 7.6, 'gable', 'u'), Q(-1.3, 7.1, 3, 7.9, 3, 5.1, 'gable', 'v'), Q(-9.5, -6, -2.8, 4, 3.5, 5, 'hip', 'v'), Q(-3.3, 6.5, -8, -2.8, 3.1, 4.4, 'hip', 'u')],
    style: { ...siding('#e4ddc6', '#9b9993', trim), wall2: { where: 'gables', material: 'brick', colour: '#9a5f4e' }, details: ['garage-windows'] }, fit: inside(base(.2)), driveway: Q.drive(2.9, 7.9, 8),
    add: [boards('front', .493, 1, -.08, 2.7, '#9a5f4e', 'brick'), boards('front', .21, .492, -.08, 2.5, '#9a5f4e', 'brick'), overhead(.62, 2.9, 2.1), overhead(.86, 2.9, 2.1), vent(.748, 3.45, 'front', .5, .5), ...[.507, .988].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.85 })), pair(.35, 1.6, .85, 1.3), sash(.33, 1, null, 3.6, 1.2), ...[[.53, -.7], [.93, 5.9]].map(([u, x]) => ({ ...sash(u, 1, null, 3.8, 1), wallAt: Q.world(x, 4.6) })), { ...door(.12, white, .3), sidelights: true }, ...lights('right', [.4, .8]), ...lights('left', [.5, .66])],
    planting: [bush(.3, 2.2, 1.2, '#4c6630', 1.2)],
  }, 4994],
]);
P = lot(-2183.02, 1510.63, .013, 219.78, 219.78, 18.25);
picture(4992, 'Belair Drive', [-2208.61, 1487.77], [
  // Taupe-brown lap house: steep front gable with two narrow sashes, reddish-brown roof
  // stepping down to the rear, white glazed door in the angle, golden shrubs.
  [1899591578, {
    extra: { front: .013 }, parts: [P(-6.4, 3.7, 0, 9.5, 3.6, 7.9, 'gable', 'v'), P(-6.4, 6.4, -9.4, 0, 3.5, 6.1, 'gable', 'v')], style: siding('#71675c', '#83706a', trim), fit: inside(P.raise(1, '#6a6056')),
    add: [sash(.29, .7, null, .8, 1.35), sash(.585, .7, null, .8, 1.35), door(.895, white, .3), stoop(.85, .96, 1.1), sash(.14, .7, null, .8, 1.35, 'right'), sash(.66, .7, null, .8, 1.35, 'right'), sash(.79, 1.1, null, 1.4, .6, 'right'), ...lights('left', [.25, .6])],
    planting: [bush(.6, 2, 1.5, '#b9b84c', 1), shrub(.1, 1.8, 1.2, 'right', '#b9b84c', 1), shrub(.32, 3.4, .8, 'right', '#6d8a45', .9), shrub(.72, 4, .9, 'right', '#7a8a55', .9)],
  }],
]);
P = lot(-2220.8, 1510.91, -.007, 222.75, 222.75, 16.75);
picture(4993, 'Belair Drive', [-2208.61, 1487.77], [
  // White lap house turned side-on to Belair Drive: grey-brown roofs, three gables
  // stepping back over a dark timber deck, tall sashes, white double garage door at the right.
  [2025825325, {
    extra: { front: -.007 }, storeys: 1.5, parts: [P(-8.9, 1.4, -8.4, 8.4, 3.5, 7.6, 'hip', 'v'), P(1.4, 9, .8, 8.4, 3.5, 5.7, 'hip', 'u'), P(-8.9, -3, 2.1, 6.3, 4.5, 6.7, 'gable', 'u'), P(-8.9, -3, -3.6, 2, 5, 7.8, 'gable', 'u'), P(-8.9, -4, -8.4, -5.6, 4.1, 5.8, 'gable', 'u'), P(-8.9, -7, 6.3, 8.4, 3.5, 3.7, 'hip', 'u'), P(-8.9, -7, -5.6, -3.6, 3.5, 3.7, 'hip', 'u'), P(1.4, 5.9, -5.2, .8, 3.3, 4.5, 'hip', 'v')],
    style: siding('#e6e8e7', '#928f8a', trim), fit: inside(P.raise(.6, '#c9c7c0')), driveway: P.drive(6.2, 8.4, 6),
    add: [overhead(.85, 4.5, 2.1), ...[.695, .985].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.85 })), sash(.745, .8, null, .6, 1.8, 'left'), sash(.665, .8, null, .6, 1.8, 'left'), sash(.44, .9, null, .3, 2.1, 'left'), { ...sash(.45, 1, null, 4.3, 1.4, 'left'), gable: true }, sash(.12, .9, null, .3, 2.1, 'left'), vent(.745, 4.3, 'left', .55, .55, '#d5d6d4'),
      porch(0, .54, 2.8, 'none', 0, { face: 'left', railing: true, colour: '#3a3f42', deckColour: '#5a5a56', skirt: 'lattice', skirtColour: '#4a4d4f', steps: 0 })],
    planting: [bush(.02, 2.8, 2, '#6a4346', 1.8), bush(.14, 2.6, 1.6, '#4c6630', 1.6), bush(.33, 2.4, 1, '#5f7f38', 1.4), bush(.47, 2.2, 1.1, '#b5b54a', 1.4), bush(.57, 1.8, 1.2, '#6d8a45', 1.3), shrub(.85, 2.6, 1.3, 'left', '#7f9a68', 1.6), shrub(.7, 2.4, .7, 'left', '#b9b84c', 2.6)],
  }],
]);
picture(4994, 'Belair Drive', [-2208.61, 1487.77], [], [
  // Brown brick house up the drive, brown roof, white-trimmed gable with an arched light.
  [1836497350, { wall: 'brick', wallColour: '#80624f', roofColour: '#87756c', trim, frontGable: true, porch: 'recessed' }, {}, 4939],
]);

// ================================================= East Jackson Street

P = lot(1698.42, 1708.49, 3.127, 227.7, 227.8, 19.75);
picture(4995, 'East Jackson Street', [1688.14, 1730.42], [
  // Red-orange brick ranch under a ribbed grey metal hip roof: long recessed porch
  // behind a dark redwood rail, brick piers, white garage door with lights under tan boards.
  [2305307397, {
    extra: { front: 3.127 }, parts: [P(-9.4, 9.4, -5.8, 5.8, 3.2, 5, 'hip', 'u'), P(1.1, 9.4, -1, 5.8, 3.2, 3.9, 'hip', 'u', { annex: true })], style: { ...mainPorch(steelRoof(brick('#99604d', '#8c9097', trim), .3)), details: ['garage-windows'] }, fit: inside(base(.4)), driveway: P.drive(4.8, 5.8, 5.4),
    add: [under(.02, .545, 1.8, 3, { colour: '#75493b', postColour: '#75493b', postWidth: .14, postTrim: false, railing: true, deckColour: '#7d5040', skirtColour: '#75493b', stepAt: .62, treadWidth: 1.6 }), sash(.135, 1.1, null, .7, 1.4), door(.29, '#4a4a4c', .5), pair(.37, 1.6, .7, 1.4), sash(.5, 1, null, .7, 1.4),
      boards('front', .635, .885, 2.05, 2.75, '#c6b598', 'siding'), overhead(.76, 4.6, 2.05), boards('left', 0, 1, -.08, 2.7, '#e6e6e0', 'siding'), sash(.5, 1, null, .9, 1.2, 'left')],
    planting: [bush(.6, 1.2, .8, '#b0564c', 1), bush(.93, .9, .5, '#b0564c', .8), bush(.06, 1, .6, '#8a9a5c', 1)],
  }],
]);
P = lot(1717.78, 1760.59, -.061, 228.57, 228.46, 25.5); Q = lot(1700.82, 1757.86, -.014, 228.82, 228.82, 22.25);
picture(4996, 'East Jackson Street', [1688.14, 1730.42], [
  // Tan and white striped steel shed, white roof, small white overhead door, lean-to at the left.
  [2420403793, {
    extra: { front: -.061 }, kind: 'garage', from: 'house', parts: [P(-3.2, 4.8, -8.5, 8.5, 3.9, 5.3, 'gable', 'v'), P(-4.7, -3.2, -8.5, 8.4, 3, 3.1, 'flat', 'u')], style: { ...steelRoof(siding('#cab08e', '#e6e7e7', trim), .5), wall: 'wood' }, fit: inside(base(.1)), driveway: P.gravel(.4, 8.6, 3),
    add: [boards('front', 0, .155, -.08, 2.7, '#ced5db', 'metal'), ...[[.23, .33], [.86, .95]].map(([a, b]) => boards('front', a, b, -.08, 3.5, '#d3d9de', 'metal')), boards('front', .46, .75, 2.05, 2.7, '#b99a76', 'wood', { projection: .05 }), overhead(.605, 2.4, 2, 'front', '#e2e6ea'), man(.905, 'front', '#d3d9de'), ...[.08, .24, .4, .56, .72, .88].map(u => boards('right', u, u + .07, -.08, 3.5, '#e2e4e4', 'metal'))],
  }],
  // Grey-green vertical-board ranch over a slate wainscot, grey roof: white door with
  // a wreath, weathered timber landing and long ramp.
  [2296400739, {
    extra: { front: -.014 }, parts: [Q(-7.6, 7.6, -2.5, 6.7, 3.3, 5.2, 'gable', 'u'), Q(-.6, 7.6, -6.8, -2.5, 3.2, 4, 'gable', 'v')], style: { ...siding('#b1b6b0', '#8b8b8c', trim), wall: 'wood' }, fit: Q.raise(.6, '#c4c0b2'),
    add: [...['front', 'left', 'right'].map(face => wainscot(face, 0, 1, .7, '#525c67', 'metal')), sash(.155, 1, null, .75, 1.35), three(.53, 2.7, .75, 1.35), door(.715, white, .7), pair(.885, 1.8, .75, 1.35), porch(.62, .78, 1.5, 'none', 0, { railing: true, colour: '#9a8b76', deckColour: '#9a8b76', ramp: { side: 'right', length: 4, width: 1.2 } }), Q.chimney(-1.4, 1, 5.5, '#8a7468', .35, .35), drain(.004)],
  }],
]);
P = lot(1655.32, 1758.35, -.012, 231.26, 231.38, 22);
picture(4997, 'East Jackson Street', [1688.14, 1730.42], [
  // Cream ranch on the bank, tan-grey roof, dark shutters: a big dark-stained deck
  // wraps the west end and most of the front.
  [2319443162, {
    extra: { front: -.012 }, parts: [P(-9.8, 9.8, -4.8, 4.7, 3.3, 5.2, 'gable', 'u')], style: siding('#ddd7c3', '#a6998c', trim), fit: P.raise(.65, '#5a524c', 'block'), driveway: P.drive(-14, 0, 3.4),
    add: [...[.24, .73].map(u => shut(pair(u, 1.7, .6, 1.4, 'left'), '#3c3a40')), ...[.08, .24, .5].map(u => shut(pair(u, 1.5, .6, 1.4), '#3c3a40')), door(.38, white, .7), shut(sash(.85, 1, null, .8, 1.2), '#3c3a40'), porch(0, 1, 2.6, 'none', 0, { face: 'left', railing: true, colour: '#4f453e', deckColour: '#5f554d', skirtColour: '#4a4440', steps: 0 }), porch(0, .56, 2.6, 'none', 0, { railing: true, colour: '#4f453e', deckColour: '#5f554d', skirtColour: '#4a4440', stepSide: 'right' })],
    planting: [bush(.1, 2, .7, '#8a9a5c', 3.6)],
  }],
]);
P = lot(1659.74, 1709.72, 3.18, 228.5, 228.5, 19.5);
picture(4998, 'East Jackson Street', [1688.14, 1730.42], [
  // White vertical-board ranch over a slate wainscot, low grey roof: white garage door
  // with lights near the left, open carport at the back corner.
  [2456747259, {
    extra: { front: 3.18 }, parts: [P(-8, 8, -2.2, 6, 2.8, 4.2, 'gable', 'u'), P(-8, 3, -6.1, -2.2, 2.8, 2.9, 'flat', 'u'), P(3, 8, -6.1, -2.2, 2.6, 2.7, 'flat', 'u', { open: true })], style: { ...siding('#ecedea', '#8f9297', trim), wall: 'wood', details: ['garage-windows'] }, fit: inside(base(.35)), driveway: P.drive(-3.6, 6, 3.4),
    add: [wainscot('front', 0, 1, .95, '#5a5f64', 'metal'), wainscot('right', 0, .68, .95, '#5a5f64', 'metal'), sash(.09, .9, null, 1.05, 1.05), overhead(.27, 2.6, 2.05), sash(.5, 1, null, 1.05, 1.05), door(.66, white, .4), pair(.85, 1.6, 1.05, 1.05), sash(.15, .9, null, 1.05, 1.05, 'right'), sash(.42, .9, null, 1.05, 1.05, 'right')],
  }],
]);

export const dec21cRoute3Pass = photoPass({ name: 'Route 3 homes (round five)', homes, light, gone });
