// Round five: buildings along capture route 2, matched to the December 2026 street pictures, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, stack, shrub, wainscot, frame,
  at, sash, door, drain, porch, bush, fence } from './photo-kit.js';

const homes = [], light = [], gone = [];
const white = '#eeeeea', trim = '#f2f2ee';
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style }]);
}
// A lot the picture shows empty.
const empty = (id, photo, seen, at) => gone.push([id, { views: [photo], seen, at }]);
const none = { type: 'none', doors: 0 };
const plain = { garage: none, shutters: null, chimney: 'none', porch: 'none', dormers: { count: 0, style: 'gable' } };
const doors = (count, side, colour = trim, extra) => ({ type: 'attached', doors: count, side, faces: 'street', colour, ...extra });
// Several sashes under one casing: wide middle light, or equal lights.
const triple = (u, w, y = .9, h = 1.35, face = 'front') => ({ kind: 'window', u, w, face, y, h, style: 'picture-group' });
const pair = (u, w, y = .9, h = 1.3, face = 'front') => ({ ...sash(u, w, null, y, h, face), layout: 'double-vertical' });
const three = (u, w, y = .9, h = 1.3, face = 'front') => ({ ...sash(u, w, null, y, h, face), layout: 'triple-vertical' });
const shuttered = (window, colour) => ({ ...window, shutters: colour });
const framed = (window, colour) => ({ ...window, frame: colour });
// The front porch under the main roof.
const under = (u0, u1, depth, columns, options) =>
  ({ kind: 'porch', face: 'front', roof: 'main', u0, u1, depth, columns, surveyedSupports: true, colour: trim, ...options });
// A small gable over the entry, tied into the main eave.
const peak = (u0, u1, roofRise = .9, depth = .35, options) =>
  ({ kind: 'porch', roof: 'gable', roofOnly: true, u0, u1, depth, roofRise, gableSiding: true, ...options });
const stoop = (u0, u1, depth = 1.1, options) => porch(u0, u1, depth, 'none', 0, options);
const boards = (face, u0, u1, y0, y1, colour, material = 'siding', options) =>
  ({ kind: 'cladding', face, u0, u1, y0, y1, colour, material, ...options });
// Shopfronts: every opening comes from the row, on whichever wall the street sees.
const shop = { blankFaces: ['front', 'back', 'left', 'right'], wallEaves: 'split' };
const glass = (face, u, w, y, h, frame = '#e9e8e2', panes = [1, 1]) => ({ kind: 'window', face, u, w, y, h, style: 'picture', panes, frame });
const mainPorch = style => ({ ...style, porch: 'full' });
// Slab and thin posts under a carport's own open roof section.
const carport = (face, u0, u1, depth, posts, options) =>
  porch(u0, u1, depth, 'none', posts, { face, surveyedSupports: true, eaveDrop: .1, postWidth: .12, colour: '#ded5b4', deckColour: '#b9b4aa', ...options });
// Walls stand under the listed roof sections instead of on the mapped outline.
const inside = fit => ({ ...fit, outlineWalls: false });
// Posts for an open-sided roof section.
const open = (colour = trim, between = 1, postWidth = .13) => ({ open: { postWidth, colour, between, beam: .15 } });
// A building's own frame (photo-kit frame) with its mapped ground level and the road edge in front of it:
// raise() sets the floor above the ground; walk() and drive() run straight out to the road from u, v.
function lot(cx, cz, F, datum, ground, road) {
  const section = frame(cx, cz, F, datum), world = at(cx, cz, F);
  const part = (...args) => ({ ...section(...args), heading: 'compass', continuous: true });
  const strip = (width, material, end) => (u, v, w = width, to = road - end, u1 = u) =>
    ({ path: [[u, v], [(u + u1) / 2, (v + to) / 2], [u1, to]].map(p => world(...p)), widths: [w, w, w], material });
  return Object.assign(part, { world, raise: (h, colour, material) => ({ ...base(h, colour, material), floor: +(ground + h).toFixed(2) }),
    walk: strip(1.1, 'concrete', .3), drive: strip(3.2, 'concrete', 0), gravel: strip(3, 'gravel', 0) });
}
let P, Q, S;

// ================================================= East Bridge Street at Saint Louis Avenue

P = lot(1545.36, 1414.31, -1.576, 232.8, 232.8, 13.25);
picture(4707, 'East Bridge Street', [1518.11, 1435.5], [
  // Narrow white cottage under a white metal gable; a picture window in the south
  // end, a low lean-to on the north and a flat-roofed porch round the back corner.
  [2285189882, {
    parts: [P(-3.4, 6.15, 1.1, 4.65, 3.35, 5.4, 'gable', 'u'), P(-6.2, -3.4, .4, 4.6, 2.75, 2.95, 'flat', 'u'), P(-3.4, 3.2, -4.6, 1.1, 3, 4, 'gable', 'u'),
      P(3.2, 6.1, -4, 1.1, 2.9, 3, 'flat', 'u', open())],
    style: steelRoof(siding(white, '#e2e5e6', trim)), fit: inside(P.raise(.35, '#8f9294', 'block')), driveway: P.gravel(-1.5, 5),
    add: [{ ...sash(.165, .7, null, 1.25, 1), boarded: '#c0915c' }, pair(.39, 1.5, .95, 1.35), sash(.735, .7, null, .95, 1.35), triple(.17, 1.9, .95, 1.45, 'right')],
  }],
]);

P = lot(1550.87, 1457.26, -1.688, 232.46, 232.46, 18.5);
picture(4708, 'East Bridge Street', [1518.11, 1435.5], [
  // White house behind a weathered picket fence: charcoal roof, the double garage door in the gable toward Saint Louis Avenue.
  [2249004299, {
    extra: { front: -1.688 }, parts: [P(-3.85, 4.15, -9, 6.4, 3.1, 5.2, 'gable', 'v')],
    style: siding(white, '#4d4a4a', trim), fit: inside(P.raise(.25, '#8d9092', 'block')), driveway: P.drive(.7, 6.4, 5),
    add: [fence([[1536.2, 1450.6], [1536, 1445.8]], .95, '#a3937e', 'picket'), fence([[1536, 1445.8], [1551.5, 1445.4]], .95, '#a3937e', 'picket'), overhead(.58, 4.9, 2.1, 'front', '#d6d8d8'), sash(.2, .9, '#3a3d40', .8, 1.3, 'left'), sash(.55, .9, '#3a3d40', .8, 1.3, 'left'), man(.87, 'left')],
  }],
]);

P = lot(1501.41, 1457.88, -.022, 233.88, 233.88, 18.25);
picture(4709, 'East Bridge Street', [1518.11, 1435.5], [
  // Low white steel storage building in ribbed sheet, no openings toward the street.
  [2460994611, { style: steelRoof({ ...siding('#dfe2dc', '#eceeec', '#eceeec'), roof: 'gable' }), fit: { ...base(.05), blankFaces: ['front', 'back', 'left', 'right'] }, add: [] }],
  // White painted house, broad grey gable roof, brick stack on the ridge; a pair with a window air conditioner.
  [2408163329, {
    parts: [P(-4.6, 4.6, -5.75, 5.7, 2.8, 5, 'gable', 'u')],
    style: siding('#e9e9e8', '#7d7a7b', trim), fit: inside(P.raise(.25, '#8f8f90', 'block')),
    add: [man(.07, 'front', '#4c4a4a'), pair(.33, 1.5, .7, 1.5), sash(.77, .75, null, .8, 1.3),
      stack(P.world(-3.4, -.4), 233.88, 5.7, '#8a4a3c')],
    planting: [bush(.2, 1.8, .5, '#4c5a34', .7), bush(.62, 2.2, .5, '#4c5a34', .7)],
  }],
], [
  // Long low white house, a band of sashes round its left end.
  [2254595545, { ...plain, wall: 'siding', wallColour: '#e4e2da', roofColour: '#cfd0cd', roofMaterial: 'metal', trim }],
]);

P = lot(1508.11, 1418.47, 3.1196, 234.43, 234.77, 14.25);
Q = lot(1515.62, 1406.34, 1.5656, 234.29, 234.29, 12.25);
picture(4710, 'East Bridge Street', [1518.11, 1435.5], [
  // White lap-sided cottage under a grey metal roof: a gabled wing with a shuttered
  // pair, the door tucked in the corner beside a vertical-boarded room.
  [2446609125, {
    parts: [P(-3.45, 3.45, -4.4, 3.6, 3.3, 5.45, 'gable', 'u'), P(-3.45, -.3, 0, 4.9, 3.45, 5.15, 'gable', 'v')],
    style: steelRoof(siding(white, '#929296', trim)), fit: inside(P.raise(.55, '#a9b3b9', 'block')), entryWalk: P.walk(1.6, 5.6),
    add: [shuttered(pair(.26, 1.65, .7, 1.45), '#6b5a56'), boards('front', .52, 1, .55, 2.7, white, 'siding', { vertical: true }), door(.735, white, .7),
      stoop(.52, .8, 1.6, { railing: [0, .6], colour: '#6a5d58', railPattern: 'open' }), sash(.3, .6, null, 1.3, 1, 'right'), sash(.58, .75, null, 1.2, 1.1, 'right'), sash(.88, .6, null, 1.3, .9, 'right')],
  }, 4711],
]);
picture(4711, 'East Bridge Street', [1518.11, 1435.5], [
  // White steel garage, panelled door in its low gable toward Bridge Street, and a flat carport on timber posts beside it.
  [2396900152, {
    kind: 'garage', from: 'house', parts: [Q(-4.2, 4.2, -.9, 3.75, 2.45, 3.25, 'gable', 'u'), Q(-4.2, 1.5, -3.8, -.9, 2.15, 2.2, 'flat', 'u', open('#8a6b4d', 3, .1))],
    style: steelRoof({ ...siding('#e6eaec', '#eef0f0', trim), wall: 'metal' }), fit: inside(base(.08)),
    add: [overhead(.655, 3, 2.1, 'left', '#eeece4')],
  }, 4710],
]);

// ================================================= Webster Street at Miller

P = lot(-270.39, 1625.62, 3.14, 234.27, 234.27, 15.5);
picture(4714, 'Webster Street', [-271.24, 1645.06], [
  // Big white bungalow, one broad gable over a full porch: round white columns
  // on slate-blue rock-faced piers, dark lattice and a flight of concrete steps.
  [692865731, {
    parts: [P(-7.1, 7.2, -5, 7.2, 3.35, 8, 'gable', 'v')],
    style: mainPorch(siding(white, '#8f8c88', trim)), fit: inside(P.raise(.8, '#8d99a2', 'block')), entryWalk: P.walk(-.6, 10),
    add: [under(0, 1, 2.6, 5, { eave: 3.35, datum: 234.27, beamHeight: .45, postWidth: .24, postTrim: false, postBase: { colour: '#71808b', material: 'block', width: .62, height: .75, toGrade: true }, stepAt: .5, treadWidth: 1.7, stepMaterial: 'stone', skirt: 'lattice', skirtColour: '#54606a', deckColour: '#77736c' }),
      sash(.14, .8, null, .5, 1.5), sash(.24, .8, null, .5, 1.5), door(.5, white, .4), sash(.7, .9, null, .5, 1.5), sash(.84, .9, null, .5, 1.5), { ...pair(.5, 1.7, 3.3, 1.3), gable: true }],
    planting: [bush(.1, .9, 1, '#5d6f3a', 3.3), bush(.32, .9, .8, '#6a6f58', 3.3)],
  }, 4712],
  // Low brown-red brick ranch, taupe hip roof, white storm door at the left end.
  [967216272, {
    style: brick('#91604f', '#8f8985', '#e6e0d4'), fit: base(.2), driveway: lot(-294.91, 1616.67, 3.14, 234.645, 234.64, 24.5).gravel(4, 5.8),
    add: [door(.13, white, .3), pair(.35, 1.9, .95, 1.3), sash(.58, .9, null, 1.5, .8), pair(.79, 1.9, .95, 1.3), sash(.95, .9, null, .95, 1.3), stoop(.08, .2, 1.1)],
  }],
]);

P = lot(-240.4, 1619.1, 3.1809, 233.938, 233.89, 22);
picture(4712, 'Webster Street', [-271.24, 1645.06], [
  // Cream two-storey house, hipped roof, black shutters over a white-roofed porch.
  [252502051, {
    extra: { front: 3.1809 }, parts: [P(-4, 3.95, -8.6, 6.4, 5.5, 7.5, 'hip', 'v')], storeys: 2,
    style: siding('#e8e3d4', '#a19c94', trim), fit: inside(P.raise(.45, '#b9b2a3', 'block')), driveway: P.drive(-7.5, 0, 3.2, 21),
    add: [porch(0, 1, 2.2, 'shed', 3, { roofRise: .55, roofColour: '#dcdad2', postWidth: .16, colour: trim, stepAt: .8 }), door(.3, '#6a625a', .3), triple(.78, 2, .75, 1.35),
      shuttered(sash(.33, .75, null, 3.3, 1.35), '#3b332e'), shuttered(sash(.8, .75, null, 3.3, 1.35), '#3b332e'), sash(.7, .7, null, 3.3, 1.2, 'left'), sash(.7, .6, null, 1.3, .7, 'left')],
    planting: [bush(.12, 1.4, 1, '#66793a', 2.9), bush(.35, 1.4, .8, '#66793a', 2.9)],
  }],
], [
  // White house behind a big maple, two garage doors at the drive.
  [396549127, { ...plain, wall: 'siding', wallColour: white, trim, garage: doors(2, 'left', trim, { wide: false }) }],
]);

P = lot(-275.75, 1664.58, 6.281, 232.969, 232.98, 16.75);
Q = lot(-288.12, 1665.95, 6.281, 232.89, 232.9, 18);
picture(4713, 'Webster Street', [-271.24, 1645.06], [
  // White bungalow with a second gable over the porch, white posts on red
  // brick piers, white rails and steps up to a red door.
  [289635309, {
    parts: [P(-5.6, 3.4, -7.8, 5, 4.2, 7.1, 'gable', 'v'), P(3.4, 5.6, -7.8, -.8, 3.4, 4.2, 'gable', 'v')],
    style: siding(white, '#9b938a', trim), fit: inside(P.raise(1.2, '#8f4b3a', 'brick')), entryWalk: P.walk(-1.6, 10.6, 1.6),
    add: [porch(.1, .7, 2.9, 'gable', 2, { roofRise: 1.75, gableSiding: true, postWidth: .24, postBase: { colour: '#a04c39', material: 'brick', width: .55, height: .75, toGrade: true }, railing: true, stepAt: .42, treadWidth: 1.5, stepRails: true, stepRailColour: trim, colour: trim, deckColour: '#dcdcd6', stepMaterial: 'wood', skirt: 'lattice' }),
      sash(.17, 1.1, null, .6, 1.4), door(.38, '#b2382c', 1.2), sash(.6, 1.1, null, .6, 1.4), vent(.4, 4.6, 'front', .5, .6, '#8b8d8e'), ...lights('left', [.25, .6])],
    planting: [bush(.52, 1.8, 1.5, '#5c7a34', 3.6), bush(.03, 1.4, 1.5, '#4c6a30', 1.6)],
  }],
  // Pinkish-tan four-square: brown hip roof, a hip-roofed porch on tapered white
  // posts over dark stone piers, white rail and lattice.
  [599608117, {
    parts: [Q(-4.4, 4.2, -8.2, 6, 5.75, 8, 'hip', 'v')], storeys: 2,
    style: siding('#cdbbab', '#8a7c72', trim), fit: inside(Q.raise(.75, '#a89d92', 'block')), driveway: Q.gravel(-6.5, 0),
    add: [porch(0, 1, 2.4, 'shed', 3, { roofRise: .95, postWidth: .36, colour: trim, postBase: { colour: '#5b5450', material: 'stone', width: .8, height: .75, toGrade: true }, railing: true, stepAt: .8, treadWidth: 1.3, skirt: 'lattice', skirtColour: '#dcdad3', deckColour: '#cfcac0' }),
      triple(.25, 2, .6, 1.4), door(.56, '#4c423c', .3), sash(.2, .8, null, 3.15, 1.4), sash(.72, .8, null, 3.15, 1.4),
      sash(.3, .7, null, 3.4, 1.1, 'left'), sash(.48, .5, null, 3.7, .7, 'left'), sash(.72, .85, null, 3.15, 1.4, 'left')],
    planting: [shrub(.55, 3.4, 2.4, 'left', '#5f6b44', 1.6), bush(.2, 1.6, .5, '#4c5a30', 3)],
  }, 4630],
], [
  // White house with a brown roof, small louvred gables and a tall red brick stack; porch along the front.
  [886326809, { ...plain, wall: 'siding', wallColour: '#ece9df', roofColour: '#8d867d', trim, porch: 'full', porchPosts: trim, chimney: 'brick', chimneySide: 'centre', frontGable: true }, {}, 4630],
]);

// ================================================= Sunset Avenue at West Calhoun

P = lot(-1118.31, 1542.09, 3.11, 229.036, 229.17, 22);
Q = lot(-1119.37, 1532.8, 1.583, 229.028, 228.99, 24);
S = lot(-1122.41, 1517.01, 1.3892, 229.48, 229.48, 27.25);
const navy = '#46566a';
picture(4717, 'Sunset Avenue', [-1093.35, 1515.94], [
  // Navy one-and-a-half storey house with white casings: a bracketed box bay in the east gable and paired sashes above.
  [1537032180, {
    storeys: 1.5, style: { ...siding(navy, '#8d8177', trim), form: 'one-and-half' }, fit: P.raise(.7, '#8a857d', 'block'),
    add: [{ ...pair(.27, 1.9, 1, 1.15, 'right'), style: 'bay' }, sash(.55, .6, null, 1, 1.2, 'right'), sash(.8, .85, null, .65, 1.6, 'right'),
      { ...pair(.42, 1.7, 3.6, 1.2, 'right'), gable: true }, gableLight(.62, .6, 3.6, 1.1, 'right'),
      sash(.2, .9, null, .8, 1.4), door(.5, white, .4), sash(.8, .9, null, .8, 1.4), pair(.12, 1.4, .8, 1.4, 'back'), stoop(.42, .58, 1.2)],
  }],
  // Its navy garage: low white metal gable roof, white door toward Sunset Avenue.
  [1677842261, { kind: 'garage', from: 'shed', style: steelRoof(siding(navy, '#e8eaea', trim)), fit: base(.08), driveway: Q.gravel(1.2, 4.4), add: [overhead(.68, 2.7, 2)] }],
  // Long brown brick ranch, tan roof: cream shutters, a white-panelled entry
  // recess, a wide triple window and the garage door toward the drive.
  [1593808799, {
    extra: { front: 1.3892 }, parts: [S(-10.9, 10.8, -4.8, 5.3, 3.1, 4.5, 'gable', 'u'), S(-6.2, 2.3, -6.9, -4.8, 2.9, 3.3, 'gable', 'v')],
    style: brick('#7d5547', '#a59485', trim), fit: inside(S.raise(.45, '#a39a90')), driveway: S.drive(6, 5.3, 4.6),
    add: [shuttered(sash(.1, 1.1, null, .95, 1.2), '#e7dfca'), shuttered(sash(.3, 1.1, null, .95, 1.2), '#e7dfca'), boards('front', .39, .45, 0, 2.4, '#dfe3e6'), door(.485, '#5a3a30', .5), triple(.625, 2.9, .6, 1.5),
      overhead(.865, 2.9, 2.1, 'front', '#5d534c'), stoop(.4, .53, 1.4)],
    planting: [bush(.2, 2.2, 1.9, '#8a5a30', 1.2), bush(.56, 1.6, .7, '#4c5d30', 1), bush(.7, 1.8, .8, '#4c5d30', 1)],
  }, 4718],
]);
picture(4718, 'Sunset Avenue', [-1093.35, 1515.94], [], [
  // Tan ranch behind the trees: blue-grey hip roof, brick chimney on the front, white garage doors at the right.
  [74769199, { ...plain, wall: 'siding', wallColour: '#d3c9b4', roofColour: '#8b939b', trim, chimney: 'brick', garage: doors(2, 'right', trim, { wide: false }) }],
]);
picture(4715, 'Sunset Avenue', [-1093.35, 1515.94], [], [
  // White house half hidden by a maple, white railed steps at the entry.
  [76037463, { ...plain, wall: 'siding', wallColour: white, trim, porch: 'stoop' }],
]);

// ================================================= Hickory Drive

P = lot(647.94, 599.52, 4.717, 243.475, 243.45, 16.25);
picture(4719, 'Hickory Drive', [627.07, 621.19], [
  // Blue-grey board-and-batten ranch under a cream metal hip roof, white shutters, white garage door at the right.
  [998266590, {
    style: steelRoof(siding('#93a4b0', '#e6dbb8', trim)), fit: base(.3), driveway: P.drive(6.5, 5, 5),
    add: [...['front', 'right'].map(face => boards(face, 0, 1, .3, 2.6, '#93a4b0', 'siding', { vertical: true })), shuttered(sash(.11, .75, null, 1.2, 1.1), trim), shuttered(sash(.28, .75, null, 1.2, 1.1), trim), pair(.5, 2.3, 1.1, 1.2), door(.62, white, .5),
      overhead(.82, 4.7, 2.05), shuttered(sash(.29, .6, null, 1.3, .9, 'right'), trim), man(.59, 'right')],
    planting: [bush(.12, 2.4, 1.7, '#5d7a3c', 1.8), bush(.27, 2, 1.5, '#5d7a3c', 1.8)],
  }],
]);
P = lot(648.7, 625.3, 4.8603, 243.9, 243.9, 17.25);
Q = lot(647.23, 649.52, 4.708, 244.528, 244.47, 15.75);
picture(4720, 'Hickory Drive', [627.07, 621.19], [
  // White lap-sided ranch, grey roof: an open double garage in the gable wing, a
  // diamond-paned picture window behind the porch and black-shuttered pairs at the right.
  [602805962, {
    extra: { front: 4.8603 }, parts: [P(-10, 10.2, -5.8, 3, 2.75, 4.5, 'gable', 'u'), P(-10, -3.4, -3, 7.5, 2.85, 4.5, 'hip', 'v')],
    style: siding(white, '#918e8a', trim), fit: inside(P.raise(.3, '#b9b5ab')), driveway: P.drive(-6.7, 7.5, 5.6),
    add: [overhead(.16, 5.2, 2.1, 'front', '#3b3a3a', { openDepth: 5.5 }), { ...triple(.44, 2.7, .55, 1.55), panes: [6, 4] }, man(.585, 'front', '#2b2c2f'), sash(.645, .85, null, .75, 1.35), sash(.71, .5, '#26272b', .8, 1.3),
      shuttered(pair(.8, 1.35, .95, 1.1), '#26272b'), shuttered(pair(.925, 1.35, .95, 1.1), '#26272b'), stack(P.world(-3, -1.2), 243.9, 5.6, '#8e4c3c', .9, .7),
      porch(.345, .75, 1.9, 'shed', 4, { roofRise: .2, colour: trim, postWidth: .13 })],
    planting: [bush(.42, 3, .75, '#b3a045', 2.8), bush(.56, 3, .75, '#b3a045', 2.8), bush(.68, 1.6, .7, '#b3a045', 2.6), bush(.86, 1.1, .8, '#4f7434', 1.4)],
  }, 4719],
  // Taupe-sided ranch, pinkish hip roof: maroon shutters, a recessed entry and brick planter, garage door at the right.
  [91311834, {
    style: siding('#cfc1b0', '#b7a296', trim), fit: base(.45, '#9a8f86', 'block'), driveway: Q.drive(5.4, 5.3, 4.6),
    add: [shuttered(pair(.095, 1.5, .95, 1.25), '#76433f'), shuttered(pair(.215, 1.5, .95, 1.25), '#76433f'), boards('front', .29, .5, -.05, 2.35, '#a4735f', 'brick'), door(.33, white, .3), three(.43, 2.1, .7, 1.4),
      overhead(.72, 4.6, 2.05), peak(.27, .38, .6), porch(.28, .52, 1.4, 'none', 2, { colour: trim, postWidth: .15, surveyedSupports: true }), shuttered(sash(.45, .8, null, .95, 1.25, 'left'), '#76433f')],
    planting: [bush(.02, 2, 1.7, '#48692e', 1.6), bush(.13, 2.2, 1.6, '#48692e', 1.7), bush(.42, 1.6, .7, '#6d8a4a', 2)],
  }],
]);

P = lot(603.81, 623.19, 1.575, 242.81, 243.11, 21);
Q = lot(603.24, 600.97, 1.575, 242.842, 243.24, 21.75);
picture(4721, 'Hickory Drive', [627.07, 621.19], [
  // Red brick ranch under rosy shingles: a wide triple window, and a white-sided
  // gable over the entry and the double garage door.
  [834412391, {
    parts: [P(-9.3, 9.2, -5.5, 4.6, 3.7, 5.6, 'gable', 'u'), P(.5, 9.2, -1, 5.5, 3.8, 5.35, 'gable', 'v')],
    style: { ...brick('#a95c43', '#b38f81', trim), wall: 'variegated-brick', wall2: { where: 'gables', material: 'siding', colour: white } },
    fit: inside(P.raise(.6, '#9a5744', 'brick')), driveway: P.drive(6, 5.5, 5.4),
    add: [pair(.14, 1.65, 1.15, 1.1), triple(.435, 3, .75, 1.4), door(.59, white, .3), overhead(.815, 4.9, 2.15, 'front', '#efefec', { floorOffset: -.35 }), stoop(.545, .635, 1.1, { concreteColour: '#cfc6b4' }),
      boards('front', .53, .54, -.1, 2.5, '#5a3d34', 'wood', { projection: .3 })],
    planting: [bush(.255, 2, 1, '#7ea055', 1), bush(.12, .8, .6, '#c9a22f', 1)],
  }, 4722],
], [
  // Dark slate house behind three pear trees, tan hip roof, white garage door at the left.
  [968587616, { ...plain, wall: 'siding', wallColour: '#5b6a71', roofColour: '#a3968a', trim, garage: doors(1, 'left', trim, { wide: true }), shutters: trim }],
]);
picture(4722, 'Hickory Drive', [627.07, 621.19], [
  // Sage-grey hipped ranch, sandy roof: a high window in a white panel, a deep
  // porch on white posts between the wings, white garage door in the right wing.
  [476945538, {
    style: siding('#7b887f', '#c4ae99', trim), fit: Q.raise(.45, '#c9c4b8', 'block'), driveway: Q.drive(6.6, 6.5, 5),
    add: [boards('front', .11, .215, .75, 2.1, trim), sash(.163, 1.35, null, 1.45, .6), boards('front', .39, .605, 0, 2.5, '#8c6f56', 'wood'), triple(.445, 1.7, .55, 1.5), door(.56, '#5d5148', .3),
      porch(.385, .612, 1.9, 'none', 3, { colour: trim, postWidth: .14, surveyedSupports: true, stepAt: .72, treadWidth: 1.6 }), overhead(.8, 4.7, 2.1), sash(.3, .8, null, 1.4, .7, 'left'), sash(.72, .8, null, 1.4, .7, 'left')],
    planting: [bush(.07, 1.3, .7, '#8a5a4c', .9), bush(.27, 1.4, .8, '#a5545a', .9)],
  }],
], [
  // Brick and white-sided ranch, slate-grey roof, porch posts and white garage at the right.
  [670414462, { ...plain, wall: 'brick', wallColour: '#94604c', wall2: { where: 'garage', material: 'siding', colour: white }, roofColour: '#83858a', trim, porch: 'full', porchPosts: trim, garage: doors(1, 'right', trim, { wide: true }) }],
]);

// Hickory Drive's low brick duplexes: one plan in different bricks, dark brown frames and gutters under tan hip roofs.
const umber = '#4a4038';
const duplex = (wallColour, extra = [], wall = 'variegated-brick') => ({
  style: { ...brick(wallColour, '#b3a08f', '#51463d'), wall }, fit: base(.15),
  add: [framed(pair(.12, 1.1, .9, 1.1), umber), man(.37, 'front', umber), framed(pair(.48, 1.4, .75, 1.3), umber), framed(pair(.64, 1.5, .75, 1.3), umber), framed(pair(.86, 1.1, .85, 1.15), umber),
    porch(.27, .74, 1.3, 'none', 3, { postColour: umber, colour: umber, postWidth: .1, surveyedSupports: true }), ...extra],
});
const sides = [framed(pair(.28, 1, .85, 1.1, 'right'), umber), framed(pair(.74, .8, .85, 1.1, 'right'), umber), framed(pair(.2, .8, .85, 1.1, 'left'), umber), framed(pair(.68, 1.1, .85, 1.1, 'left'), umber)];
picture(4723, 'Hickory Drive', [629.38, 271.83], [[341120055, duplex('#8f6d53', sides, 'brick')]]);
picture(4725, 'Hickory Drive', [629.38, 271.83], [[979333979, duplex('#a39079', sides), 4970]]);
picture(4726, 'Hickory Drive', [629.38, 271.83], [
  [719615946, { ...duplex('#b29c80', sides), planting: [bush(.72, 1.2, .5, '#7c8a4c', 1.9), bush(.88, 1.6, .5, '#7c8a4c', 1.2)] }],
  [501696604, duplex('#a85a40', sides, 'brick'), 4886],
]);
S = lot(653.39, 266.28, 4.711, 226.632, 226.65, 20.5);
const court = [S(-14.8, 15, -7.4, -1.1, 2.7, 3.6, 'hip', 'u'), S(6.4, 14.8, -4, 9.85, 2.5, 3.6, 'hip', 'v'), S(-14.9, -7.5, -4, 9.95, 2.6, 3.6, 'hip', 'v')];
picture(4724, 'Hickory Drive', [629.38, 271.83], [
  // The brown brick court behind the mailboxes: two wings and a middle range of small apartments, each door beside a wide window.
  [321761301, {
    kind: 'apartments', from: 'house', parts: court,
    style: { ...brick('#815b4b', '#b09c8c', '#51463d') }, fit: base(.15),
    add: [...[.075, .185, .8, .885].map(u => framed(pair(u, .95, .85, 1.15), umber)), framed(sash(.32, 1, null, .85, 1.15), umber), man(.395, 'front', umber), framed(pair(.452, 2.1, .85, 1.15), umber),
      framed(pair(.54, 2.1, .85, 1.15), umber), man(.595, 'front', umber), framed(sash(.66, .9, null, .85, 1.15), umber)],
    planting: [bush(.035, 2.2, 1.6, '#48702f', 1.4), bush(.2, 1.8, 1.4, '#48702f', 1.4), bush(.97, 2, 1.5, '#48702f', 1.4)],
  }, 4723, 4971],
]);

P = lot(600.68, 255.26, 1.569, 226.91, 226.97, 25.5);
picture(4727, 'Hickory Drive', [629.38, 271.83], [
  // The matching red-brown court across the street.
  [170327919, {
    kind: 'apartments', from: 'house',
    parts: [P(-14.9, 15.1, -7.2, -.9, 2.8, 3.6, 'hip', 'u'), P(7.3, 15, -4, 9.2, 2.6, 3.6, 'hip', 'v'), P(-15, -6.5, -4, 9.6, 2.6, 3.6, 'hip', 'v')],
    style: { ...brick('#a2654e', '#8f7e72', '#51463d') }, fit: base(.15),
    add: [...[.115, .19, .8, .89].map(u => framed(pair(u, .95, .85, 1.15), umber)), framed(sash(.32, .9, null, .85, 1.15), umber), man(.385, 'front', umber), framed(pair(.435, 1.7, .85, 1.15), umber),
      framed(pair(.505, 1.9, .85, 1.15), umber), man(.555, 'front', umber), framed(sash(.63, .9, null, .85, 1.15), umber)],
    planting: [bush(.09, 1.7, 1.5, '#3f5f2c', 1.4), bush(.26, 1.8, 1.7, '#3f5f2c', 1.4)],
  }],
]);

// ================================================= Clay Street

P = lot(-332.35, 1820.47, 3.2917, 232.76, 232.76, 17.5);
Q = lot(-310.74, 1815.85, 3.0078, 232.94, 232.94, 22.5);
picture(4728, 'Clay Street', [-336.86, 1841.34], [
  // Bright blue bungalow, grey metal roof: a low wide porch gable on tapered
  // grey posts over white brick piers, white lattice.
  [360114617, {
    extra: { front: 3.2917 }, parts: [P(-5, 5.5, -4.9, 5.9, 3.5, 6, 'gable', 'u'), P(-4.2, 2, -8.7, -1, 3.4, 6.3, 'gable', 'v')],
    style: steelRoof(siding('#3d7cb8', '#96928d', trim)), fit: inside(P.raise(.7, '#b9b9b4', 'block')), entryWalk: P.walk(.5, 9.6, 1.4),
    add: [porch(0, 1, 2.7, 'gable', 4, { roofRise: 1.9, gableSiding: true, postWidth: .3, postColour: '#7f8d97', colour: trim, postBase: { colour: '#efeeea', material: 'brick', width: .6, height: .45, toGrade: true }, stepAt: .53, treadWidth: 1.8, skirt: 'lattice', deckColour: '#8b9298' }),
      sash(.16, 1, null, .6, 1.45), door(.52, '#4b545c', .4), sash(.79, 1.1, null, .6, 1.45), sash(.3, .8, null, .8, 1.3, 'right'), sash(.7, .8, null, .8, 1.3, 'left')],
  }],
  // White lap-sided cottage under a white metal roof, tall sashes with white
  // hoods, a boxed bay and a shaded porch; rough stone foundation.
  [1000271405, {
    extra: { front: 3.0078 }, parts: [Q(-8.1, 7.3, -.1, 5.8, 3.5, 6.2, 'gable', 'u'), Q(-2.8, 7.3, -5.9, -.2, 3.3, 4.6, 'gable', 'u'), Q(-1.6, 1.8, 1, 5.85, 3.6, 5.6, 'gable', 'v')],
    style: steelRoof(siding(white, '#e4e6e6', trim)), fit: inside(Q.raise(.6, '#a99b8c', 'stone')),
    add: [sash(.2, .85, null, .6, 1.7), sash(.36, .75, null, .6, 1.7), { ...three(.54, 2.6, .6, 1.6), style: 'bay' }, door(.74, '#8b8478', .4), sash(.88, .8, null, .6, 1.6), sash(.42, .85, null, .6, 1.7, 'left'),
      porch(.67, 1, 1.9, 'shed', 3, { roofRise: .5, postWidth: .14, colour: trim })],
  }],
]);

P = lot(-330.06, 1868.74, .016, 234.065, 234.11, 24);
Q = lot(-353.94, 1864.11, .016, 234.92, 234.66, 19.75);
picture(4729, 'Clay Street', [-336.86, 1841.34], [
  // Butter-yellow ranch, brown hip roof, white shutters round a wide pair; clipped yews.
  [669409953, {
    style: siding('#eadfae', '#91796a', trim), fit: base(.35, '#b9b2a4'), driveway: P.drive(6.6, 4, 4), entryWalk: P.walk(-.3, 11, 1.1, 23, -4),
    add: [shuttered(pair(.2, 1.4, .8, 1.35), trim), door(.45, '#3e3531', .3), shuttered(pair(.76, 1.9, .7, 1.45), trim), stoop(.37, .53, 1.1), { ...sash(.35, .8, null, .95, 1.1, 'right') }, sash(.7, .8, null, .95, 1.1, 'right')],
    planting: [bush(.57, 2.2, 1.6, '#5d7a34', 1.7), bush(.8, 3.4, .9, '#4a6a2c', 2.2), bush(.12, 2, .9, '#4a6a2c', 1.8), bush(.98, 1.5, .8, '#6d8a40', 1.6)],
  }],
  // White vinyl ranch behind a stone wall: picture groups, two entries with white rails.
  [16014606, {
    style: siding('#e9ebec', '#a08f86', trim), fit: base(.45, '#a59c93', 'block'), driveway: Q.drive(-11.5, -1, 3.2),
    add: [pair(.105, 1.3, .8, 1.3), triple(.345, 2.6, .8, 1.35), { ...man(.505, 'front', trim), lites: 4 }, door(.645, trim, .3), triple(.8, 2.6, .8, 1.35), stoop(.46, .56, 1.2, { railing: [.35, 1], colour: '#d9dad8' }), stoop(.58, .76, 1.6, { railing: [.45, 1], colour: '#8c8a88' }),
      sash(.28, .75, null, .95, 1.2, 'left'), sash(.77, .75, null, .95, 1.2, 'left'), vent(.5, 2.9, 'left', .3, .4)],
  }, 4599],
]);

P = lot(-367.63, 1819.12, 3.158, 232.452, 232.67, 18.25);
Q = lot(-351.11, 1818.86, 3.158, 232.717, 232.72, 18.75);
S = lot(-344.03, 1813.33, 3.158, 232.458, 232.51, 24.5);
picture(4730, 'Clay Street', [-336.86, 1841.34], [
  // Taupe hipped bungalow with a hipped dormer and a deep porch on fat white
  // columns over white-painted brick piers, brick steps, a striped awning on the side wing.
  [165101844, {
    parts: [P(-8.2, 2.9, -8.2, 8.2, 3.55, 6.8, 'hip', 'v'), P(2.8, 8.3, -8.2, 1.2, 3.3, 5.4, 'hip', 'v')],
    style: mainPorch(siding('#c2b6a6', '#97877e', trim)), fit: inside(P.raise(.75, '#a8a093', 'block')), entryWalk: P.walk(-4, 10.5),
    add: [under(0, .67, 2.6, 4, { eave: 3.55, datum: 232.452, postWidth: .36, postTrim: false, postBase: { colour: '#e4e2da', material: 'brick', width: .75, height: .75, toGrade: true }, railing: true, stepAt: .28, treadWidth: 1.9, stepMaterial: 'brick', skirt: 'lattice', skirtColour: '#d8d6cd' }),
      door(.2, '#5b4d42', .3), triple(.09, 1.6, .6, 1.4), triple(.48, 2, .6, 1.4), { kind: 'dormer', face: 'front', u: .335, style: 'hip', w: 2.6, wallHeight: 1, rise: .8, layout: 'triple-vertical' },
      triple(.35, 1.6, .6, 1.4, 'right'), { ...pair(.84, 1.8, .7, 1.05), awning: { colour: '#dfe5e2', stripe: '#8fb0a4', depth: .9, drop: .7 } }, stack([-365.5, 1815], 232.45, 7.3, '#b7b0a8', .55, .55)],
  }],
  // White clapboard cottage: a steep rosy hip roof, low porch-like front gable
  // with exposed tails, brick corner piers and the door set back at the left.
  [266009112, {
    parts: [Q(-5, 2.95, -4.6, 5.4, 3.25, 7, 'hip', 'v'), Q(-3.6, 5.2, 2.7, 8.1, 3.1, 4.4, 'gable', 'v'), Q(-5, .3, -8.1, -4.6, 3.1, 4.8, 'gable', 'v')],
    style: siding('#ecebe2', '#a88d84', trim), fit: inside(Q.raise(.5, '#9d968b', 'block')), driveway: Q.drive(6.6, 4, 2.8),
    add: [door(.33, white, .3), sash(.6, 1, null, .7, 1.4), sash(.87, 1.05, null, .7, 1.4), stoop(.24, .43, 1.3, { stepMaterial: 'brick', concreteColour: '#a08d7d' }),
      ...[[.14, .19], [.425, .47], [.955, 1]].map(([a, c]) => boards('front', a, c, -.45, .8, '#8d4d3e', 'brick', { projection: .16 })),
      boards('right', 0, .05, -.45, .8, '#8d4d3e', 'brick', { projection: .16 }), sash(.11, .85, null, .7, 1.4, 'right'), sash(.21, .85, null, .7, 1.4, 'right'), sash(.55, .9, null, .8, 1.2, 'right')],
    planting: [bush(.45, 1, .6, '#6e7d44', 1)],
  }],
  // Its white garage, door up on bicycles and lawn chairs; mossy brown shingles.
  [983693405, {
    kind: 'garage', from: 'shed', style: siding('#e8e8e4', '#7a726a', trim), fit: base(.06),
    add: [overhead(.63, 2.4, 1.95, 'front', '#45403c', { openDepth: 4, wallAt: S.world(.7, 3.15) })],
  }],
]);

// ================================================= Morningside Drive

P = lot(867.84, 609.55, 4.707, 243.926, 243.91, 18.25);
picture(4731, 'Morningside Drive', [848.03, 638.48], [
  // Tawny brick ranch, slate hip roof and a broad brick stack: two white garage
  // doors, a timber-posted porch, black-shuttered sashes and a white-sided end wall.
  [554168783, {
    style: { ...brick('#ab8f7d', '#74777f', '#e9e7e0'), wall: 'variegated-brick' }, fit: base(.3), driveway: P.drive(-8.7, 5.4, 6),
    add: [overhead(.085, 2.6, 2.15), overhead(.205, 2.6, 2.15), man(.295), triple(.465, 1.9, .55, 1.6), door(.57, '#5a4535', .3), shuttered(sash(.8, .9, null, 1, 1.25), '#26272b'), shuttered(sash(.905, .9, null, 1, 1.25), '#26272b'),
      porch(.42, .7, 1.8, 'none', 3, { postColour: '#7b5f49', colour: '#7b5f49', postWidth: .15, surveyedSupports: true, railing: [.5, 1] }), boards('right', 0, 1, -.1, 2.7, '#f1f3f2'), sash(.36, .8, null, 1.05, 1.15, 'right'), sash(.7, .8, null, 1.05, 1.15, 'right'),
      stack(P.world(-.9, -.4), 243.926, 5.9, '#a98673', 2.3, .9)],
    planting: [bush(.375, 1.6, 1.7, '#6b7f35', 1.3), bush(.78, 1.6, .6, '#a9b08a', 1), bush(.9, 1.6, .6, '#7b8d55', 1)],
  }],
]);
P = lot(871.57, 640.48, 4.707, 244.394, 244.37, 21.75);
picture(4732, 'Morningside Drive', [848.03, 638.48], [
  // Rosy brick ranch behind a big maple: a hipped wing at the left, the entry
  // terrace in the corner and a white double garage door at the right.
  [732530353, {
    style: brick('#a87360', '#a19c96', trim), fit: base(.3), driveway: P.drive(7.6, 4.6, 5.6),
    add: [triple(.12, 2, .8, 1.35), pair(.31, 1.6, .9, 1.25), door(.47, white, .4), sash(.58, 1, null, .9, 1.25), overhead(.79, 4.9, 2.15), stoop(.43, .56, 1.8, { concreteColour: '#a8705c' })],
    planting: [bush(.05, 1.3, 1, '#7d5548', 1.1), bush(.215, 1.3, 1, '#7d5548', 1.1)],
  }],
], [
  // Dark brown brick ranch, grey hip roof, dark double-flued stack; garage doors at the left.
  [3544700, { ...plain, wall: 'brick', wallColour: '#806757', roofColour: '#a29d97', trim, chimney: 'brick', garage: doors(2, 'left', '#eee8d8', { wide: false }) }],
]);
P = lot(823.95, 653.36, 1.565, 245.36, 245.26, 18.75);
picture(4733, 'Morningside Drive', [848.03, 638.48], [
  // Dark brown brick ranch, tan roof: two white garage doors at the left, a
  // raised white-railed deck in the recess, blue-framed windows at the right.
  [163615541, {
    style: { ...brick('#806757', '#a19182', '#e6e0d4'), wall: 'variegated-brick' }, fit: base(.35), driveway: P.drive(-8.6, 5.3, 6),
    add: [overhead(.08, 2.5, 2.1), overhead(.22, 2.5, 2.1), triple(.55, 2, .8, 1.35), door(.665, white, .3), framed(pair(.89, 1.5, .85, 1.25), '#a9bccb'),
      porch(.33, .69, 2, 'none', 0, { railing: true, stepAt: .16, colour: trim, deckColour: '#e4e6e6', skirtColour: '#e6e8e8' })],
    planting: [bush(.73, 1.8, .9, '#5c7a30', 1.2), bush(.83, 2.6, .8, '#4f6d2c', 1.1), bush(.96, 1.4, 1.1, '#7d3b42', 1.1)],
  }, 4734],
], [
  // Red-brown brick ranch, white shutters, two white garage doors at the left.
  [571532503, { ...plain, wall: 'brick', wallColour: '#9f6250', roofColour: '#a49f98', trim, shutters: trim, garage: doors(2, 'left', trim, { wide: false }) }],
]);
P = lot(818.49, 625.28, 1.565, 244.436, 244.26, 24);
picture(4734, 'Morningside Drive', [848.03, 638.48], [
  // Pale taupe brick house, mottled grey roof: a broad garage gable with a round
  // louvre, a recessed entry and a second gable, both with cream shutters.
  [519608952, {
    parts: [P(-11.5, 11.5, -9.3, 6.4, 2.75, 6, 'hip', 'u'), P(-11.55, -3.1, .5, 9.25, 2.85, 5.4, 'gable', 'v'), P(4, 11.5, 0, 8.6, 2.85, 4.9, 'hip', 'v'), P(4, 9.6, 3, 9.2, 2.9, 4.6, 'gable', 'v')],
    style: brick('#bbb0a2', '#a0a4a6', '#ece6da'), fit: inside(P.raise(.25)), driveway: P.drive(-7.3, 9.2, 7),
    add: [overhead(.18, 5.3, 2.15), { kind: 'window', style: 'round-louvre', u: .18, w: .6, h: .6, y: 3.35, gable: true }, door(.335, white, .3), shuttered(three(.45, 2, .6, 1.5), '#e9e2d2'), door(.555, '#8f8577', .4),
      shuttered(triple(.785, 2.1, .6, 1.5), '#e9e2d2'), boards('front', .615, .625, 0, 2.5, '#e9e2d2', 'wood')],
  }],
], [
  // Brown brick ranch behind a spreading maple, tan roof, white garage door.
  [555370017, { ...plain, wall: 'brick', wallColour: '#866a5d', roofColour: '#b09c8c', trim, garage: doors(1, 'right', trim, { wide: true }) }],
]);

// ================================================= West Calhoun Street

P = lot(-887.87, 1533.65, 3.113, 230.743, 230.83, 24.75);
picture(4735, 'West Calhoun Street', [-904.65, 1561.11], [
  // Low white house, charcoal roof, black shutters: two white garage doors, a
  // four-light window and a pale panelled door.
  [202239783, {
    style: siding(white, '#5b5f67', trim), fit: base(.2), driveway: P.drive(-6.8, 5.8, 5.4),
    add: [overhead(.095, 2.6, 2.05), overhead(.24, 2.6, 2.05), shuttered({ ...triple(.425, 3.2, .55, 1.45), style: 'picture', panes: [4, 1] }, '#2b2c30'), man(.645), shuttered(pair(.85, 1.9, .9, 1.05), '#2b2c30'), stoop(.6, .69, 1)],
    planting: [bush(.42, 2.6, .4, '#6b6a4a', 1), bush(.8, 1.6, .7, '#6f8a4a', 1)],
  }],
]);
P = lot(-880.95, 1585.27, 6.255, 229.183, 229.01, 19.75);
picture(4736, 'West Calhoun Street', [-904.65, 1561.11], [
  // Mid-grey lap-sided house: white garage door under a low roof, a gabled sun
  // room with a gridded picture window, a flat-roofed entry and the main gable behind.
  [867872134, {
    parts: [P(-2.8, 6.3, -8.1, 2.5, 3.8, 5.9, 'gable', 'v'), P(-6.5, -.6, 1, 8, 3.1, 4.4, 'gable', 'u'), P(-.7, 3.7, 2.6, 8.1, 3.7, 5, 'gable', 'v'), P(3.65, 5.9, 2.6, 7.4, 3.45, 3.45, 'flat', 'u')],
    style: siding('#9ea09e', '#96999a', trim), fit: inside(P.raise(.85, '#a59c8c', 'block')), driveway: P.drive(-3.5, 8, 5), entryWalk: P.walk(4.9, 9, 1.2),
    add: [overhead(.235, 4.8, 2.1), glass('front', .625, 3.6, .75, 1.35, trim, [5, 3]), vent(.625, 3.35, 'front', .3, .45, '#d9dad8'), man(.885), stoop(.83, .96, 1.2, { railing: [0, .3], colour: trim }), pair(.12, 1.1, .8, 1.35, 'right'),
      sash(.45, .85, null, .8, 1.3, 'right'), sash(.64, .7, null, .9, 1.2, 'right'), sash(.8, .8, null, .8, 1.3, 'right')],
    planting: [bush(.56, 1.9, 1.3, '#50692f', 1.6), bush(.75, 1.9, 1, '#63803a', 1.8), bush(.3, 1.6, .5, '#c98a4a', .9)],
  }, 4836, 4838],
], [
  // Cream storybook house: steep brown gables, brick stack, a shaded recessed entry.
  [432063752, { ...plain, wall: 'siding', wallColour: '#ece6d6', roofColour: '#94887d', trim, chimney: 'brick', chimneySide: 'left', porch: 'recessed' }],
]);
P = lot(-902.51, 1589.93, 6.255, 228.999, 228.84, 24);
Q = lot(-915.31, 1586.64, 6.1335, 228.97, 228.91, 20.25);
picture(4737, 'West Calhoun Street', [-904.65, 1561.11], [
  // Taupe-grey bungalow behind a white picket fence: a wide bracketed gable with
  // twin attic lights over the porch, white posts, rails and ramp; small garage behind at the right.
  [523220385, {
    parts: [P(-6.6, 2.95, -6, 10.9, 3.3, 5.6, 'gable', 'v'), P(3, 6.65, -10.8, -3.9, 2.55, 3.4, 'gable', 'v')],
    style: mainPorch(siding('#968f86', '#8d8176', trim)), fit: inside(P.raise(.85, '#8f8a82', 'block')), entryWalk: P.walk(-2.6, 13.4),
    add: [under(0, .72, 2.5, 4, { eave: 3.3, datum: 228.999, postWidth: .26, railing: true, stepAt: .4, treadWidth: 1.6, stepRails: true, stepRailColour: trim, deckColour: '#8f8b84', skirtColour: '#77736c' }),
      triple(.2, 1.9, .55, 1.45), door(.38, white, .4), sash(.58, 1, null, .6, 1.4), { ...pair(.36, 1.2, 3, .45), gable: true }, overhead(.86, 2.4, 1.95),
      ...lights('right', [.25, .5]), fence([[-893.8, 1567.2], [-906, 1568.4]], 1, trim, 'picket'), fence([[-906, 1568.4], [-906.3, 1578.5]], 1, trim, 'picket')],
  }, 4838],
  // White bungalow: a grey gabled porch on block piers with a white balustrade
  // and lattice, black shutters, a small bay room at the left.
  [664226390, {
    extra: { front: 6.1335 }, parts: [Q(-5.3, 5.3, -6.6, 4.3, 3.6, 5.9, 'hip', 'v')],
    style: siding('#ebeae4', '#94928e', trim), fit: inside(Q.raise(.75, '#a9a399', 'block')), driveway: Q.gravel(-7.6, 1, 2.8),
    add: [porch(.16, 1, 2.5, 'gable', 4, { roofRise: 1.6, gableSiding: true, postWidth: .2, postBase: { colour: '#e6e5df', material: 'block', width: .62, height: .75, toGrade: true }, railing: true, stepAt: .86, treadWidth: 1.4, skirt: 'lattice', colour: trim }),
      shuttered(sash(.27, .9, null, .6, 1.4), '#3a3a3c'), door(.44, '#6a625a', .3), shuttered(pair(.68, 1.6, .6, 1.4), '#3a3a3c'), pair(.2, 1.2, .9, 1.1, 'left'), sash(.72, .85, null, .7, 1.4, 'left'),
      stack(Q.world(-3, -3.5), 228.97, 6.2, '#6e5a52')],
  }],
], [
  // White house on the Westview corner: tan-grey roof, dark green shutters, railed porch, brick stack.
  [601190516, { ...plain, wall: 'siding', wallColour: '#ebe9e2', roofColour: '#aaa094', trim, shutters: '#37463c', porch: 'full', porchPosts: trim, chimney: 'brick' }, {}, 4776],
]);
P = lot(-925.23, 1533.08, 3.113, 230.324, 230.35, 26.25);
picture(4738, 'West Calhoun Street', [-904.65, 1561.11], [
  // Lavender-grey Victorian under a rust-red roof: a tall gabled bay with an
  // arched sash, bracketed eaves, brick stacks and a white screened porch that wraps the east side.
  [697771897, {
    parts: [P(-1, 7.7, -5.4, 2.7, 6.9, 10.8, 'gable', 'u'), P(-1.2, 2.8, -1, 5.4, 7, 10, 'gable', 'v'), P(-10.1, -1, -5.4, 3.8, 4.1, 6.4, 'gable', 'u')],
    storeys: 2, style: siding('#b1a9b0', '#a4594a', trim), fit: inside(P.raise(.95, '#8a5a4c', 'brick')), entryWalk: P.walk(6, 7.4),
    add: [porch(.72, 1, 2.8, 'shed', 3, { eave: 3.6, datum: 230.324, roofRise: .5, postWidth: .26, railing: true, stepAt: .2, colour: trim, deckColour: '#a7a9ab', skirtColour: '#8a5a4c' }), porch(.26, 1, 2.4, 'shed', 4, { face: 'right', eave: 3.6, datum: 230.324, roofRise: .5, postWidth: .26, colour: trim, deckColour: '#a7a9ab', skirtColour: '#8a5a4c' }),
      glass('front', .6, 1.7, .6, 1.8, trim, [2, 1]), { ...sash(.565, .95, null, 3.8, 1.6), style: 'arched', archRise: .25 }, sash(.665, .5, null, 3.8, 1.5), gableLight(.607, .7, 6.4, .9), door(.77, white, .3), glass('front', .9, 1.9, .5, 1.9, trim, [2, 1]),
      sash(.79, .75, null, 3.9, 1.5), sash(.92, .75, null, 3.9, 1.5), sash(.37, .9, null, .8, 1.6), sash(.12, .8, null, .6, 1.4), sash(.75, .8, null, 3.9, 1.5, 'right'), pair(.42, 1.5, 3.9, 1.5, 'right'), gableLight(.6, .6, 6.8, .8, 'right'),
      stack(P.world(4.6, -1.4), 230.324, 12.3, '#96503f', .9, .7)],
    planting: [bush(.46, 1.6, 1.1, '#46602c', 1.2), bush(.92, 1.8, .9, '#3f5a2a', 4.2)],
  }],
]);

// ================================================= Southwest Drive

P = lot(-858.5, 2481.52, 4.8014, 227.83, 227.83, 19);
picture(4739, 'Southwest Drive', [-882.92, 2495.28], [
  // Dark brown house under a tan-brown hip roof: brown garage door at the left,
  // a white picture window and a white door under a small brick-clad gable.
  [232222723, {
    extra: { front: 4.8014 }, parts: [P(-9.3, 9.4, -5, 3.2, 2.8, 5.3, 'hip', 'u'), P(-9.3, -4.8, 0, 6.3, 2.9, 4.4, 'hip', 'v')],
    style: brick('#6a5548', '#94857a', '#5a4a3f'), fit: inside(P.raise(.3)), driveway: P.drive(-7, 6.3, 4.6),
    add: [overhead(.13, 3.9, 2, 'front', '#5b4336'), framed(triple(.385, 2.5, .65, 1.4), trim), door(.55, white, .5), framed(pair(.82, 1.6, 1.2, .9), '#8a7c70'), boards('front', .245, .52, -.1, 2.5, '#5c4335', 'wood', { projection: .02 }), stoop(.49, .61, 1.3), peak(.49, .61, .7)],
    planting: [bush(.67, 2.3, 1.7, '#7f9a45', 1.7), bush(.86, 3, 1.6, '#6c8434', 1.7)],
  }],
]);
P = lot(-858.85, 2506.48, 4.716, 227.65, 227.54, 18.75);
picture(4740, 'Southwest Drive', [-882.92, 2495.28], [
  // Tan-sided ranch, brown shingles: open garage at the left, black-shuttered
  // pairs and a white storm door over railed steps.
  [981147079, {
    style: siding('#d2c4a6', '#ab9e90', trim), fit: base(.4, '#a68f7e', 'brick'), driveway: P.drive(-7.8, 4.7, 5),
    add: [overhead(.135, 4.6, 2.1, 'front', '#4a4541', { openDepth: 5, wallAt: P.world(-7.7, 4.8) }), shuttered(pair(.34, 1.7, .95, 1.1), '#2c2c30'), door(.522, white, .4), shuttered(pair(.66, 1.6, .95, 1.1), '#2c2c30'), shuttered(pair(.86, 1.5, .95, 1.1), '#2c2c30'),
      stoop(.49, .625, 1.7, { railing: [.45, 1], colour: '#5b5148', concreteColour: '#b09a88' })],
    planting: [bush(.3, 2, 1.4, '#4f7a30', 1.6), bush(.43, 1.4, .5, '#7d8f4c', 1.2)],
  }],
]);
picture(4741, 'Southwest Drive', [-882.92, 2495.28], [], [
  // White house with a red-brown hip roof far back behind a great tree.
  [181180057, { ...plain, wall: 'siding', wallColour: white, wall2: { where: 'lower', material: 'brick', colour: '#9a6250' }, roofColour: '#a3705f', trim }],
]);

P = lot(-904.1, 2493.96, 1.4256, 226.73, 226.73, 19.75);
Q = lot(-903.78, 2465.41, 1.6429, 226.47, 226.47, 19.5);
picture(4741, 'Southwest Drive', [-882.92, 2495.28], [
  // Taupe vinyl ranch: a wide blank-faced gable to the street with four high
  // white windows over a brick-edged bed, the open garage set back at the right.
  [553881162, {
    extra: { front: 1.4256 }, parts: [P(-9.1, 1, -8.9, 9.1, 2.6, 4.8, 'gable', 'v'), P(1, 10.6, -8.9, -1.5, 2.6, 4.3, 'gable', 'u')],
    style: siding('#ada195', '#948679', trim), fit: base(.25), driveway: P.drive(5, -1.5, 5.4),
    add: [...[.07, .185, .305, .445].map(u => pair(u, 1.15, 1.15, .85)), overhead(.7, 4.6, 2.1, 'front', '#4a4643', { openDepth: 5, wallAt: P.world(4.6, -1.5) })],
    planting: [bush(.12, 2.2, .8, '#6f8f3c', 1), bush(.25, 2.7, 1.9, '#6d3539', 1.3), bush(.38, 2, .8, '#93ab48', 1)],
  }, 4742],
  // Dark red brick ranch, rust-red shingles, white soffits and gutters: broad
  // brick stack, awning over the end window, clipped shrubs.
  [798205193, {
    extra: { front: 1.6429 }, parts: [Q(-11.6, 11.7, -3.9, 7.3, 2.9, 4.9, 'gable', 'u'), Q(-6.3, 1.9, -7.7, -3.8, 2.8, 4.4, 'gable', 'v')],
    style: brick('#95533f', '#b3614f', trim), fit: base(.35),
    add: [sash(.1, .95, null, .95, 1.2), sash(.185, .95, null, .95, 1.2), triple(.42, 2.3, .7, 1.45), door(.56, white, .4), sash(.72, .95, null, .95, 1.2), sash(.88, .95, null, .95, 1.2),
      { ...pair(.6, 1.6, .8, 1.35, 'left'), awning: { colour: '#f1f1ec', depth: .8, drop: .6 } }, stack(Q.world(-6, 1.7), 226.47, 5.7, '#9a5644', 1.6, .8)],
    planting: [bush(.11, 3, 1.1, '#5f8a35', 2), bush(.2, 2, .9, '#50762f', 2)],
  }, 4742],
]);

// ================================================= Jansen Street

P = lot(-1499.81, 1602.11, -1.5972, 216.76, 216.76, 13.75);
picture(4743, 'Jansen Street', [-1519.33, 1627.13], [
  // White gabled house with green shutters; its roof runs on down over a deep
  // cream-lined carport on thin posts.
  [1804096302, {
    parts: [P(-7.7, .7, -7.2, 7, 2.75, 4, 'gable', 'v'), P(.7, 7.7, -3.6, 7, 2.2, 2.7, 'shed', 'v', { eaves: [2.7, 2.2], ...open() })],
    style: siding('#eeeeea', '#8f857a', trim), fit: inside(P.raise(.08)), driveway: P.drive(4, 7, 5),
    add: [carport('right', 0, .74, 6.9, 3), shuttered(sash(.34, .85, null, .95, 1.15), '#2f5a48'), shuttered(sash(.76, .85, null, .85, 1.25), '#2f5a48'), vent(.5, 2.95), sash(.2, .9, null, 1.35, .5, 'right'), sash(.5, .9, null, 1.35, .5, 'right')],
    planting: [bush(.12, 3, 1.2, '#4d7431', 1.3), bush(.32, 2.6, 1.3, '#4d7431', 1.3)],
  }],
], [
  // Pale green lap-sided house with a grey roof, side-on across the yard.
  [2029575661, { ...plain, wall: 'siding', wallColour: '#b3d2ab', roofColour: '#8f9195', trim, porch: 'portico' }],
]);
P = lot(-1493.18, 1642.1, -1.2462, 215.93, 215.93, 19.5);
picture(4744, 'Jansen Street', [-1519.33, 1627.13], [
  // Cream lap house in two halves: black shingles and dark shutters at the left,
  // a tan-roofed wing with a white garage door at the right.
  [1912545812, {
    extra: { front: -1.2462 }, parts: [P(-9.7, .2, -1.3, 5.4, 2.75, 4.9, 'gable', 'u', { roofColour: '#4c4f58' }), P(.2, 10, -4.3, 5.4, 2.75, 4.6, 'hip', 'u'), P(-2.1, 4.7, -8.1, -4.2, 2.7, 4.2, 'gable', 'v')],
    style: siding('#ebe8dc', '#a39589', trim), fit: base(.35), driveway: P.drive(7.4, 5.4, 4.4),
    add: [shuttered(pair(.19, 1.5, .85, 1.3), '#2f2d30'), door(.4, '#54474a', .3), pair(.58, 1.5, .8, 1.35), overhead(.87, 3.6, 2.1), shuttered(sash(.64, .8, null, .9, 1.2, 'left'), '#2f2d30'), shuttered(sash(.86, .8, null, .9, 1.2, 'left'), '#2f2d30'), vent(.75, 3.2, 'left', .45, .5, '#c9c6bb')],
    planting: [bush(.24, 3, .8, '#41602c', 1), bush(.33, 2, .8, '#41602c', 1), bush(.64, 2.8, 1.4, '#6f8f42', 1.3)],
  }],
]);
P = lot(-1538.03, 1642, 1.5444, 215.09, 215.09, 19);
picture(4745, 'Jansen Street', [-1519.33, 1627.13], [
  // White lap ranch behind a big maple, warm grey hip roof, rust-brown shutters
  // and a cedar fence on to its neighbour.
  [1959302931, {
    parts: [P(-8.4, 8.4, -6.4, 3.9, 2.7, 4.6, 'hip', 'u'), P(-8.4, -1, 0, 6.4, 2.75, 4.4, 'hip', 'v')],
    style: siding(white, '#a4978d', trim), fit: base(.3), driveway: P.drive(10.6, 3, 4),
    add: [sash(.12, .9, null, .9, 1.2), pair(.31, 1.6, .9, 1.2), door(.49, white, .5), shuttered(triple(.63, 2.1, .85, 1.25), '#84492f'), shuttered(sash(.86, .85, null, .85, 1.25), '#84492f'),
      fence([P.world(8.4, 2.4), P.world(12.8, 2.4)], 1.8, '#c59a68', 'panel')],
    planting: [bush(.73, .8, .5, '#4d7431', .8), bush(.93, .8, .5, '#4d7431', .8)],
  }],
], [
  // White black-shuttered ranch across the field, grey roof.
  [2055940035, { ...plain, wall: 'siding', wallColour: '#efefec', roofColour: '#aaa7a4', trim, shutters: '#3a3a3e' }],
]);
P = lot(-1537.92, 1619.99, 1.5444, 215.24, 215.24, 18.5);
Q = lot(-1537.83, 1600.03, 1.4317, 215.55, 215.78, 17.75);
picture(4746, 'Jansen Street', [-1519.33, 1627.13], [
  // Cream vinyl ranch, maroon shutters: open double garage, a picture-window
  // gable and the white door beside it, one iron post.
  [2046906178, {
    parts: [P(-8.6, 8.6, -5.1, 4.2, 2.65, 4.5, 'gable', 'u'), P(-2.2, 3.7, 1, 5.1, 2.7, 4, 'gable', 'v')],
    style: siding('#ece4c8', '#a2958a', trim), fit: base(.35, '#b3a795', 'block'), driveway: P.drive(-5.2, 4.2, 6), entryWalk: P.walk(2.4, 6.4, 1.2, 7.4, -2.5),
    add: [overhead(.19, 4.9, 2, 'front', '#423c39'), shuttered(triple(.48, 2, .85, 1.25), '#6b2a33'), door(.645, white, .4), shuttered(pair(.78, 1.4, .95, 1.1), '#6b2a33'), shuttered(sash(.91, .75, null, .95, 1.1), '#6b2a33'),
      stoop(.61, .72, 1.4)],
    planting: [bush(.78, 2.4, .8, '#4c5f2c', 1.2), bush(.9, 2.2, .9, '#4c5f2c', 1.2)],
  }],
  // Dark brown brick front, tan-sided gable end, grey roof: white picture window.
  [1932042025, {
    extra: { front: 1.4317 }, parts: [Q(-5.3, 5.3, -4.2, 4.2, 2.75, 4.5, 'gable', 'u')],
    style: siding('#dccbb5', '#8b8e96', trim), fit: base(.3),
    add: [boards('front', 0, 1, -.1, 2.62, '#85594a', 'brick'), sash(.17, .65, null, 1.1, .95), door(.4, '#5d4336', .3), triple(.63, 2.4, .7, 1.4), sash(.32, .8, null, .95, 1.2, 'left'), sash(.8, .8, null, .95, 1.2, 'left'), vent(.5, 3.35, 'left', .4, .5, '#e9e3d8'),
      fence([Q.world(-5.3, 1.2), Q.world(-9.9, 1.2)], 1.6, '#b08a63', 'panel')],
    planting: [bush(.08, 1.6, 1.2, '#7d9a55', 1.2), bush(.45, 2.8, .7, '#46602c', 1), bush(.75, 2.8, .7, '#46602c', 1)],
  }],
]);

// ================================================= Dickinson Street, south

picture(4747, 'Dickinson Street', [-404.19, 2074.87], [], [
  // White two-storey house behind a great maple, tan-brown hip roof, dark
  // shutters and a shaded porch.
  [1032326496, { ...plain, wall: 'siding', wallColour: '#efeeea', roofColour: '#a6846f', trim, shutters: '#5c5a5c', porch: 'full', porchPosts: trim }],
]);
// Only lawn and a gravel lot stand here now.
empty(638754417, 4747, 'mown lawn and a gravel lot', [-381.76, 2070.38]);
P = lot(-381.31, 2098.79, 4.664, 233.64, 233.79, 16.5);
picture(4748, 'Dickinson Street', [-404.19, 2074.87], [
  // Weathered pale-green cottage: a tall front gable with one hooded window,
  // dark-shuttered sashes down the side, a small brick flue.
  [250693642, {
    extra: { front: 4.664 }, parts: [P(-6.1, -.2, -4.4, 5.8, 3.15, 5.3, 'gable', 'v'), P(-.3, 6.1, -5.8, 1.6, 2.7, 4, 'gable', 'u'), P(-6.1, -.3, -5.8, -4.4, 2.5, 2.6, 'flat', 'u')],
    style: siding('#e4e7dc', '#a8a6a0', trim), fit: inside(P.raise(.5, '#a59d92', 'block')),
    add: [sash(.24, 1, null, .55, 1.6), shuttered(sash(.27, .8, null, .8, 1.45, 'left'), '#4d5852'), shuttered(sash(.48, .8, null, .8, 1.45, 'left'), '#4d5852'), shuttered(sash(.7, .8, null, .8, 1.45, 'left'), '#4d5852'),
      door(.58, white, .1), sash(.8, .85, null, .6, 1.25), porch(.51, .72, 1.7, 'shed', 2, { roofRise: .4, postWidth: .12 }), stack(P.world(-3.1, -.6), 233.64, 6.3, '#8d7468', .55, .55)],
    planting: [bush(.36, 2.4, 1.6, '#7f9a4c', 1.4), bush(.5, 1.6, 1.4, '#6f8f42', 3)],
  }],
], [
  // Low white house, red-brown roof, black sashes.
  [838618060, { ...plain, wall: 'siding', wallColour: '#f0f0ec', roofColour: '#97705f', trim }],
]);
P = lot(-429.97, 2093.03, 1.6056, 234.115, 234.11, 24.75);
picture(4749, 'Dickinson Street', [-404.19, 2074.87], [
  // White foursquare under a grey hip roof with hipped dormers: black shutters
  // upstairs, a wide gabled porch on brick piers with blue steps.
  [381864317, {
    extra: { front: 1.6056 }, parts: [P(-4.7, 4.7, -4.8, 4.8, 6.6, 9.4, 'hip', 'v')],
    storeys: 2, style: siding('#eceae2', '#85868c', trim), fit: P.raise(.7, '#8f8a83', 'block'), driveway: P.gravel(8.2, -4, 3.4), entryWalk: P.walk(0, 8),
    add: [porch(0, 1, 2.7, 'gable', 4, { roofRise: 1.3, gableSiding: true, postWidth: .3, postBase: { colour: '#9a4a3e', material: 'brick', width: .62, height: .85, toGrade: true }, stepAt: .5, treadWidth: 2.2, deckColour: '#6c86ab', colour: trim }),
      shuttered(sash(.2, .95, null, 3.7, 1.5), '#33343a'), sash(.5, .65, null, 4.2, .85), shuttered(sash(.8, .95, null, 3.7, 1.5), '#33343a'), sash(.24, .95, null, .6, 1.5), door(.5, white, .3), sash(.78, .95, null, .6, 1.5),
      { kind: 'dormer', face: 'front', u: .5, style: 'hip', w: 2.4, wallHeight: 1, rise: .8, layout: 'double-vertical' },
      sash(.28, .8, null, 3.7, 1.5, 'right'), sash(.24, .95, null, 1.5, .7, 'right'), man(.6, 'right'), sash(.8, .85, null, 1.2, 1.2, 'right'), sash(.78, .8, null, 3.7, 1.5, 'right')],
  }],
]);
P = lot(-431.58, 2061.16, 1.564, 234.89, 234.85, 26);
Q = lot(-428.64, 2046.26, 1.4904, 235.11, 235.02, 23);
picture(4750, 'Dickinson Street', [-404.19, 2074.87], [
  // Cream-white gabled cottage behind the poles: high door with a dark-railed
  // stair, a side deck at the left.
  [234022391, {
    parts: [P(-4.1, 4.1, -7.9, 7.9, 3.1, 5, 'gable', 'v')],
    style: siding('#edeadb', '#918f89', trim), fit: P.raise(.6, '#8e7b69', 'stone'), entryWalk: P.walk(-1, 11),
    add: [sash(.1, .75, null, .9, 1.3), door(.38, white, .4), stoop(.29, .48, 1.5, { railing: [0, 1], colour: '#3d3631', concreteColour: '#7c6d60' }), sash(.8, .75, null, 1.1, .95), sash(.88, .85, null, .8, 1.35, 'left'), sash(.3, .85, null, .8, 1.35, 'left'),
      porch(.42, .74, 2, 'none', 0, { face: 'left', railing: true, colour: '#6e5a48', deckColour: '#84705e', skirtColour: '#6e5a48' })],
  }],
  // Slate-grey bungalow, white trim, pale shingles: a deep porch across the front
  // on white posts, twin attic sashes, a gabled side dormer and a brick stack.
  [843695865, {
    extra: { front: 1.4904 }, parts: [Q(-5.3, 5.3, -6.1, 3.9, 3.3, 6.4, 'gable', 'v')],
    style: siding('#9596a1', '#b7b5b2', trim), fit: inside(Q.raise(.45, '#a3988c', 'block')), entryWalk: Q.walk(1.8, 8.5),
    add: [porch(0, 1, 2.4, 'shed', 5, { roofRise: .8, postWidth: .2, stepAt: .62, treadWidth: 1.5, skirtColour: '#a98458', deckColour: '#96897a', colour: trim }), pair(.22, 1.6, .6, 1.5), door(.48, '#6d5648', .4), pair(.76, 1.7, .6, 1.5), { ...pair(.5, 1.6, 3.55, 1), gable: true },
      { kind: 'dormer', face: 'left', pos: Q.world(-3.6, -1.6), style: 'gable', w: 2.3, wallHeight: .9, rise: .8, layout: 'double-vertical' }, pair(.42, 1.6, .75, 1.45, 'left'), sash(.75, 1, null, .75, 1.45, 'left'), stack(Q.world(-1.2, -3.6), 235.11, 7.3, '#8f5746', .7, .6)],
  }],
]);

// ================================================= Jackson Street

P = lot(-454.78, 1716.14, 3.479, 228.92, 228.89, 22.25);
Q = lot(-479.1, 1715.01, 3.1876, 228.65, 228.65, 23.75);
picture(4751, 'Jackson Street', [-467.91, 1742.43], [
  // White Cape Cod: a steep dormered front section with navy shutters ahead of a
  // taller two-storey back.
  [925428991, {
    extra: { front: 3.479 }, parts: [P(-7.9, 7.9, -3, .5, 5.2, 7, 'gable', 'u'), P(-2.5, 5.5, -1.8, 3, 3.05, 6.3, 'gable', 'u')],
    style: siding('#f0f0ed', '#a19e9b', trim), fit: inside(P.raise(.4, '#a3988c', 'block')), driveway: P.drive(-11, 0, 3),
    add: [pair(.15, 1.3, 3.5, 1.35), pair(.14, 1.1, .9, .8), shuttered(sash(.41, .85, null, .7, 1.5), '#28304c'), shuttered(sash(.51, .85, null, .7, 1.5), '#28304c'), door(.655, '#3a3b45', .2), shuttered(sash(.79, .85, null, .7, 1.5), '#28304c'), pair(.93, 1.1, 3.5, 1.35), sash(.93, .9, null, .8, 1.3),
      ...[-.7, 3.7].map(u => ({ kind: 'dormer', face: 'front', pos: P.world(u, 2.1), style: 'gable', w: 1.6, wallHeight: 1.15, rise: .8 })), stoop(.61, .7, 1.2)],
    planting: [bush(.07, 1.8, .9, '#6d8443', 3.4), bush(.18, 2, 1, '#8da24c', 3), bush(.29, 2.3, 2, '#3d5a2c', 3), bush(.39, 1, .7, '#30482a', 1), bush(.95, 3.2, 1.3, '#52713a', 3)],
  }],
  // White lap cottage, warm grey roof, salmon shutters over a long clipped hedge,
  // red brick entry and stack.
  [827279522, {
    extra: { front: 3.1876 }, parts: [Q(-9.1, 8.9, -4.5, 1.5, 2.9, 5.3, 'gable', 'u'), Q(-.8, 8.9, -1.4, 4.5, 2.95, 5.2, 'gable', 'u')],
    style: siding('#eeeeeb', '#a09a94', trim), fit: Q.raise(.4, '#a3988c', 'block'),
    add: [door(.4, white, .3), stoop(.33, .455, 1.7, { stepMaterial: 'brick', concreteColour: '#9a5444' }), pair(.18, 1.5, .8, 1.35), shuttered(pair(.63, 1.25, .85, 1.35), '#c97663'), shuttered(pair(.86, 1.25, .85, 1.35), '#c97663'), sash(.25, .85, null, .8, 1.35, 'right'), sash(.62, .85, null, .8, 1.35, 'right'),
      stack(Q.world(-.6, -1.2), 228.65, 6.2, '#a4584a', .9, .7)],
    planting: [bush(.56, 2.6, 1.1, '#3a5a2c', 1), bush(.68, 2.8, 1.1, '#3a5a2c', 1), bush(.8, 2.8, 1.1, '#3a5a2c', 1), bush(.92, 2.4, 1.1, '#3a5a2c', 1)],
  }],
]);
P = lot(-461.7, 1767.09, 6.3181, 228.994, 228.96, 22);
picture(4752, 'Jackson Street', [-467.91, 1742.43], [
  // Taupe vinyl cottage, dark grey roof, whitewashed foundation: a plain front
  // gable and a shed-roofed porch with broad concrete steps at the left.
  [339843053, {
    extra: { front: 6.3181 }, parts: [P(-1.6, 3.2, -4.1, 4.1, 3.1, 5.4, 'gable', 'v'), P(-4.5, -1.4, -4.1, 1.8, 3, 4.6, 'gable', 'u'), P(3, 4.5, -4.1, .6, 2.7, 3.2, 'hip', 'v')],
    style: siding('#b3a797', '#8c8d94', trim), fit: inside(P.raise(.75, '#e2dfd5', 'block')), driveway: P.drive(4.4, 4, 3.4),
    add: [sash(.6, .8, null, .9, 1.45), vent(.59, 3.75, 'front', .42, .5), sash(.1, .75, null, .75, 1.35), door(.265, '#4a4e57', .2), porch(0, .31, 2.2, 'shed', 1, { roofRise: .45, stepAt: .42, treadWidth: 2, skirtColour: '#c9c5ba', colour: trim }), sash(.6, .8, null, .7, 1.3, 'right')],
  }],
], [
  // Brick-fronted duplex with sage-green ends, grey roof, white garage doors.
  [929330352, { ...plain, wall: 'brick', wallColour: '#a45c4a', wall2: { where: 'upper', material: 'siding', colour: '#a9c3a4' }, roofColour: '#84858a', trim, garage: doors(2, 'left', trim, { wide: false }) }],
]);
P = lot(-476.55, 1771.97, 6.262, 228.69, 228.69, 26.5);
Q = lot(-496.76, 1767.94, 6.262, 228.003, 227.82, 22);
picture(4753, 'Jackson Street', [-467.91, 1742.43], [
  // Pale blue vinyl ranch on a navy foundation: a gable with one diamond window,
  // a timber-railed porch and a white garage door.
  [296269138, {
    parts: [P(-7.8, -3.4, -1.8, 5.4, 3, 4.7, 'gable', 'u'), P(1.3, 7.7, -1.8, 5.4, 3, 4.7, 'gable', 'u'), P(-3.6, 1.5, -1.8, 6.4, 3.05, 4.7, 'gable', 'v'), P(-2.3, 7.8, -6.3, 0, 2.9, 4.3, 'gable', 'v')],
    style: siding('#d5e0e5', '#a49d96', trim), fit: inside(P.raise(.55, '#2d3963', 'block')), driveway: P.drive(6, 5.4, 3.4),
    add: [sash(.115, .85, null, .85, 1.45), sash(.4, .55, null, 1.6, .55), triple(.65, 1.8, .7, 1.45), door(.755, white, .3), overhead(.89, 2.7, 2.1), porch(.59, .8, 2, 'shed', 2, { roofRise: .35, railing: true, stepAt: .84, treadWidth: 1.3, colour: '#8d6a52', deckColour: '#8d6a52', skirtColour: '#7b5b47' })],
  }],
  // White house with dark green gables: a three-light window under the front
  // gable, a white garage door at the right.
  [460587521, {
    parts: [Q(-7.5, 7.6, -5, 2.9, 2.8, 4.5, 'gable', 'u'), Q(-4.2, 1.2, 1, 5.1, 2.85, 4.4, 'gable', 'v')],
    style: siding('#eceeec', '#aaa49c', trim), fit: base(.35), driveway: Q.gravel(5, 2.9, 3),
    add: [sash(.12, .8, null, .8, 1.35), triple(.4, 1.8, .75, 1.45), door(.64, white, .3), overhead(.83, 2.8, 2.1), boards('front', .22, .575, 2.62, 4.2, '#4b5f55', 'siding', { gable: true }), vent(.4, 3.05)],
    planting: [bush(.1, 3.6, 1.5, '#7f9a3f', 1.8)],
  }],
]);
picture(4754, 'Jackson Street', [-467.91, 1742.43], [], [
  // Long low red-brick hall, tan-brown roof, white window frames.
  [546731676, { ...plain, wall: 'brick', wallColour: '#a7614e', roofColour: '#b28d7d', trim }],
]);

// ================================================= Crescent Drive

P = lot(-747.59, 2512.39, 3.1542, 221.46, 221.46, 20.25);
picture(4755, 'Crescent Drive', [-756.42, 2537.6], [
  // Cream vinyl duplex, pale shingles: two white garage doors under a wide centre gable.
  [415248310, {
    extra: { front: 3.1542 }, parts: [P(-9.9, 9.8, -7.7, 4.8, 2.7, 4.7, 'gable', 'u'), P(-4, 4.5, 0, 7.7, 2.75, 4.5, 'gable', 'v')],
    style: siding('#f0e8ca', '#c2c0b9', trim), fit: base(.3, '#e9e1c5'), driveway: P.drive(.25, 7.7, 8),
    add: [pair(.12, 1.5, .95, 1.2), door(.255, white, .2), overhead(.41, 2.9, 2.15), overhead(.615, 2.9, 2.15), door(.755, white, .2), pair(.88, 1.5, .95, 1.2), stoop(.21, .29, 1, { concreteColour: '#7c5f4b' })],
  }],
], [
  // Dark brown brick ranch, rosy brown hip roof.
  [26939935, { ...plain, wall: 'brick', wallColour: '#8c6353', roofColour: '#ab7060', trim }],
]);
P = lot(-723.31, 2554.91, 6.23, 219.609, 219.75, 16.75);
Q = lot(-747.98, 2555.72, 6.3047, 220.73, 220.73, 16.25);
S = lot(-745.63, 2555.67, 5.5193, 220.73, 220.73, 16);
picture(4756, 'Crescent Drive', [-756.42, 2537.6], [
  // Low brown-grey brick duplex, light grey hip roof, white garage doors mid-front.
  [887604583, {
    style: brick('#8f7a69', '#bab6af', trim), fit: base(.2), driveway: P.drive(-1.3, 6.2, 7),
    add: [triple(.07, 2, .85, 1.3), door(.22, white, .3), overhead(.375, 2.7, 2.1), overhead(.565, 2.7, 2.1), door(.68, white, .3), triple(.83, 2.1, .85, 1.3), sash(.42, .75, null, 1.2, .9, 'right')],
    planting: [bush(.3, 2.2, .7, '#7f9c45', 2)],
  }],
  // Dark brown board house set at an angle: a boarded upper floor over two brown
  // garage doors in tan brick, the main roof sweeping down over a shaded entry.
  [406609709, {
    parts: [S(-4.25, 4.25, -5.85, 5.85, 4.9, 6.5, 'gable', 'u', { turned: true }), Q(3, 9.3, -7, 1.2, 2.7, 6, 'gable', 'u')],
    storeys: 2, style: { ...brick('#94755b', '#97857a', '#4a372e'), wall2: { where: 'upper', material: 'siding', colour: '#5c4438' } }, fit: inside(Q.raise(.2)), driveway: S.drive(0, 5.85, 6.5, 12),
    add: [...[.1, .29].flatMap(u => [overhead(u, 2.9, 2.1, 'right', '#5d4035'), sash(u, .9, null, 2.95, 1.4, 'right')]),
      boards('front', .78, 1, -.1, 2.6, '#54402f', 'siding'), door(.81, '#8a6a55', .3), triple(.91, 1.9, .6, 1.4)],
    planting: [bush(.86, 2.4, 1.2, '#7fae35', 1.8), bush(.97, 2.4, 1.2, '#7fae35', 1.8)],
  }],
]);
P = lot(-775.07, 2557.52, 6.23, 221.36, 221.44, 16.5);
picture(4757, 'Crescent Drive', [-756.42, 2537.6], [
  // Two-level fourplex: dark shingled upper floor over brown brick, paired garage
  // doors between two raised entries under little hipped hoods.
  [604608128, {
    storeys: 2, style: { ...brick('#8a6c5a', '#a0968d', trim) }, fit: base(.25, '#c7c2b8'), driveway: P.drive(0, 4.8, 8),
    add: [...['front', 'left', 'right', 'back'].map(face => boards(face, 0, 1, 2.45, 4.95, '#564a43', 'shingle')), ...[.07, .385, .615, .93].map(u => pair(u, 1.6, 3, 1.2)), pair(.07, 1.7, .5, 1.1), pair(.93, 1.7, .5, 1.1), overhead(.385, 2.6, 2, 'front', '#5f473c'), overhead(.615, 2.6, 2, 'front', '#5f473c'),
      ...[.2, .8].map(u => ({ ...door(u, '#4d3a32', .2), awning: { colour: '#6a5b51', depth: 1, drop: .6 } })), stoop(.15, .26, 1.6, { railing: [0, 1], colour: '#54463c' }), stoop(.74, .85, 1.6, { railing: [0, 1], colour: '#54463c' }),
      pair(.66, 2.8, 3, 1.2, 'left'), pair(.66, 2.8, .5, 1.1, 'left')],
  }],
], [
  // Red-brown brick house on a high basement, brown shingles, white porch posts.
  [812973080, { ...plain, wall: 'brick', wallColour: '#94604f', roofColour: '#a18d82', trim, porch: 'recessed', chimney: 'brick' }],
]);
picture(4758, 'Crescent Drive', [-756.42, 2537.6], [], [
  // Red-brown brick over a pale stucco basement, light brown hip roof.
  [584427537, { ...plain, wall: 'brick', wallColour: '#94594a', wall2: { where: 'lower', material: 'stucco', colour: '#bdbab3' }, roofColour: '#aaa093', trim }],
]);

// ================================================= Dickinson Street, north

P = lot(-384.59, 1683.62, 4.707, 231.828, 231.84, 16);
picture(4759, 'Dickinson Street', [-406.67, 1699.94], [
  // White lap double garage at the head of a long concrete drive, brown shingles.
  [556938482, {
    kind: 'garage', from: 'house', style: siding('#edeeeb', '#94857a', trim), fit: { ...base(.08), ...shop }, driveway: P.drive(-1, 4.8, 5.5),
    add: [overhead(.27, 2.9, 2.05), overhead(.73, 2.9, 2.05), sash(.6, .85, null, 1.1, .85, 'right')],
  }],
  // Pale blue-grey outbuilding behind it, grey gabled roof.
  [311821153, { kind: 'garage', from: 'house', style: siding('#b3bfc7', '#a3a3a1', trim), fit: { ...base(.08), ...shop }, add: [overhead(.5, 2.8, 2)] }],
]);
P = lot(-387.73, 1713.14, 4.707, 229.987, 230.17, 12.75);
picture(4760, 'Dickinson Street', [-406.67, 1699.94], [
  // Long cream storybook house under one sweeping brown roof: a lower garage at the
  // left, a second garage door, a hipped dormer, a railed deck and a brick-buttressed gable.
  [357745563, {
    parts: [P(-12.3, -7.3, -5.2, 4.3, 2.65, 5.8, 'gable', 'u'), P(-7.3, 8, -5.1, 4.6, 2.65, 6.8, 'gable', 'u'), P(5.6, 11.3, -5, 5.3, 2.7, 5.6, 'gable', 'v')],
    style: siding('#e9dfc3', '#8d6e60', trim), fit: base(.25, '#9c5f4c', 'brick'), driveway: P.drive(-6.6, 4.6, 8),
    add: [overhead(.11, 3, 2.15), overhead(.26, 2.7, 2.15), door(.345, white, .3), sash(.41, .75, null, 1.15, .8), sash(.49, .75, null, 1.15, .8), triple(.6, 2.1, .75, 1.4), pair(.7, .9, 1.4, .5), sash(.8, .6, null, 1.35, .55), sash(.855, .6, null, 1.35, .55), gableLight(.86, .5, 3.6, .7),
      { kind: 'dormer', face: 'front', u: .335, style: 'hip', w: 3.1, wallHeight: 1.2, rise: .8, layout: 'double-vertical' }, porch(.33, .64, 2.6, 'none', 0, { railing: [.42, 1], stepAt: .15, treadWidth: 3, colour: '#4b382f', deckColour: '#6b5143', skirtColour: '#4b382f' }),
      boards('front', .755, .78, -.1, 2, '#96604e', 'brick', { projection: .3 }), boards('front', .925, .955, -.1, 2, '#96604e', 'brick', { projection: .3 })],
    planting: [bush(.63, 1.9, 1.1, '#75854d', 3), bush(.985, 2.2, 1.6, '#3a5230', 1)],
  }, 4759],
]);
P = lot(-429.43, 1705.98, 1.566, 229.394, 229.54, 21.25);
picture(4761, 'Dickinson Street', [-406.67, 1699.94], [
  // White wide-board house, blue-charcoal hip roof, brick stack: a patio in the
  // corner behind a scalloped white picket fence.
  [721842995, {
    parts: [P(-8.4, 3.3, 3.5, 11.7, 2.6, 4.2, 'hip', 'u'), P(-8.4, 1.9, -11.6, 5, 2.55, 4.1, 'hip', 'v'), P(1.8, 8.6, -11.4, -2.5, 2.5, 4.2, 'gable', 'u')],
    style: siding('#eff0ee', '#6d727e', trim), fit: base(.3, '#d9d7d0'), driveway: P.drive(-11, 6, 3.2),
    add: [pair(.12, 1.5, .7, 1.3), door(.27, white, .3), pair(.42, 1.5, .7, 1.3), sash(.14, .8, null, .7, 1.4, 'right'), pair(.72, .8, 1.6, .4), sash(.89, .85, null, .6, 1.4), stack(P.world(-1.2, 5.2), 229.394, 5.1, '#a05a4b', 1.3, .7),
      fence([[-412.95, 1705.62], [-413.49, 1700.01]], 1.15, trim, 'picket'), fence([[-413.49, 1700.01], [-414.44, 1693.24]], 1.15, trim, 'picket')],
  }],
]);

// ================================================= Sunset Avenue, north

P = lot(-1083.85, 1135.32, 4.6937, 226.219, 226.27, 15.25);
picture(4763, 'Sunset Avenue', [-1103.01, 1141.4], [
  // Pale grey vinyl ranch, charcoal hip roof, white corner posts: a long deck with
  // white rails and a board skirt before a fanlight door and a wide window.
  [75172006, {
    extra: { front: 4.6937 }, parts: [P(-9, 9, -3.7, 5.2, 2.9, 4.5, 'hip', 'u'), P(-9, -1.7, -5.5, 0, 2.85, 4.2, 'hip', 'v')],
    style: siding('#c9cbd0', '#666b74', trim), fit: base(.45, '#8c9096', 'block'),
    add: [sash(.36, .85, null, 1.15, 1.2), { ...door(.59, white, .4), fan: true }, triple(.71, 2.6, .85, 1.45), sash(.91, .9, null, .95, 1.25),
      porch(.49, .84, 2.3, 'none', 0, { railing: true, stepAt: .92, treadWidth: 1.2, colour: trim, deckColour: '#cfcac0', skirtColour: '#baa48c' })],
  }],
], [
  // Low oxblood board ranch under the trees, mossy brown hip roof, brick stack.
  [79601511, { ...plain, wall: 'siding', wallColour: '#964c40', roofColour: '#86726a', trim: '#cfc6b8', chimney: 'brick' }],
]);
picture(4764, 'Sunset Avenue', [-1103.01, 1141.4], [], [
  // Rose-red brick house, white gables and shutters, soft grey roof.
  [77905254, { ...plain, wall: 'brick', wallColour: '#ad6652', roofColour: '#979594', trim, shutters: trim }],
]);
P = lot(-1119.26, 1159.8, 1.6127, 226.236, 227.35, 15.5);
picture(4765, 'Sunset Avenue', [-1103.01, 1141.4], [
  // Slate-blue ranch, brown hip roof, cream frames: a four-light window, white
  // door on a railed stoop, pale basement wall where the ground falls away.
  [73261351, {
    extra: { front: 1.6127 }, style: siding('#727d8c', '#998a80', '#eee6d2'), fit: base(.3, '#dfe2e4', 'block'),
    add: [pair(.14, 1.6, .9, 1.3), sash(.36, .9, null, .95, 1.25), door(.565, white, .3), stoop(.5, .62, 1.5, { railing: [0, .3], colour: '#3a3a40', concreteColour: '#b8b4ac' }), { ...triple(.7, 2.4, .8, 1.35), style: 'picture', panes: [4, 1] }, sash(.925, .9, null, .9, 1.3),
      sash(.2, .85, null, .95, 1.25, 'right'), sash(.62, .85, null, .95, 1.25, 'right')],
    planting: [bush(.8, 1.4, .6, '#54713a', 1), bush(.67, 1.4, .5, '#54713a', 1)],
  }],
], [
  // White ranch, pale grey roof, a dark-edged carport cover before it.
  [71897094, { ...plain, wall: 'siding', wallColour: '#ebebe8', roofColour: '#9c9ca0', trim, porch: 'full', porchPosts: '#6d6a68' }],
]);
P = lot(-1123.97, 1131.99, 1.403, 225.05, 225.79, 18);
picture(4766, 'Sunset Avenue', [-1103.01, 1141.4], [
  // Cream vinyl split-level: a low wing with a wide window and white-railed porch,
  // two storeys at the right over a white garage door; barberries and clipped box.
  [71406912, {
    parts: [P(-7.4, -.4, -5.3, 4.9, 3.5, 5.1, 'gable', 'u'), P(-.5, 7.4, -5.3, 5.3, 5.2, 6.7, 'hip', 'u')],
    style: siding('#ebe4cb', '#96877b', trim), fit: inside(P.raise(.7, '#c9c2b2', 'block')), driveway: P.drive(4.4, 5.3, 5.6),
    add: [triple(.19, 2.6, .55, 1.45), door(.4, '#4a4340', .3), porch(.08, .46, 1.6, 'none', 0, { railing: true, stepAt: .93, treadWidth: 1.1, colour: trim, deckColour: '#c9c5bb', skirtColour: '#d8d2c0' }),
      pair(.62, 1.4, 2.1, 1), pair(.88, 1.4, 2.1, 1), overhead(.8, 3.6, 2.15), sash(.3, .85, null, 2, 1.1, 'right'), sash(.7, .85, null, 2, 1.1, 'right')],
    planting: [bush(.06, 2.1, 1.3, '#8b4a4f', 2.4), bush(.42, 2.6, 1.3, '#8b4a4f', 3.6), bush(.2, 1.6, .9, '#4d7a30', 2.6), bush(.3, 1.6, .9, '#4d7a30', 2.6)],
  }],
]);

// ================================================= Calhoun and Elm

P = lot(395.24, 1528.53, 3.139, 238.66, 238.53, 15.5);
picture(4767, 'West Calhoun Street', [376.71, 1546.3], [
  // White lap story-and-a-half cottage, silver-grey roof: twin attic sashes over a
  // gabled porch on white block piers, a sash-lined lean-to behind.
  [683222299, {
    parts: [P(-5.3, 5.3, -6, 6, 3.6, 7.3, 'gable', 'v'), P(-5.3, 2, -9, -5.9, 3, 3.6, 'hip', 'u')],
    style: siding('#eceae4', '#aab0b3', trim), fit: inside(P.raise(.65, '#d8d6cf', 'block')), entryWalk: P.walk(2, 11),
    add: [porch(0, 1, 2.9, 'gable', 3, { roofRise: 1.4, gableSiding: true, postWidth: .3, postBase: { colour: '#e9e8e2', material: 'block', width: .65, height: .7, toGrade: true }, stepAt: .72, treadWidth: 1.6, skirt: 'lattice', colour: trim, deckColour: '#9b9a96' }),
      pair(.24, 1.7, .6, 1.5), door(.55, '#7b4a38', .4), sash(.82, .95, null, .6, 1.5), { ...pair(.5, 1.4, 3.75, 1.2), gable: true }, sash(.34, .85, null, .75, 1.55, 'left'), sash(.62, .95, null, .75, 1.55, 'left'), pair(.12, 1.7, .75, 1.3, 'left')],
    planting: [bush(.03, 1.6, .7, '#5f7d3a', 1)],
  }],
]);
P = lot(372.56, 1590.24, 4.714, 239.947, 239.99, 31);
Q = lot(352.69, 1585.38, 4.714, 239.905, 239.91, 11);
const fascia = (face, y0 = 2.35, y1 = 3.7) => boards(face, 0, 1, y0, y1, '#cb383d', 'plain', { projection: .14 });
picture(4768, 'West Calhoun Street', [376.71, 1546.3], [
  // Casey's: white ribbed walls under a deep red fascia, ice chest on the north side.
  [421393203, {
    kind: 'commercial', from: 'house', maxDistance: 50, style: { wall: 'metal', wallColour: '#eeeeea', roofColour: '#c9c9c6', trim: '#3c3a3c' }, fit: { ...base(.1), ...shop },
    add: [...['front', 'back', 'left', 'right'].map(face => fascia(face)), boards('left', .75, .97, 0, 1.75, '#d7dce2', 'plain', { projection: .55 }), boards('left', .835, .885, .1, 1.7, '#3f62a8', 'plain', { projection: .6 }), boards('left', .12, .165, 1.5, 2, '#2d2c2e', 'plain'),
      glass('front', .3, 3.4, .5, 1.7, '#d9dad8', [3, 1]), glass('front', .72, 3.4, .5, 1.7, '#d9dad8', [3, 1]), { ...man(.52, 'front', '#d9dad8', 1.8), double: true, glazedPanel: .9 }],
  }],
], [
  // The pump canopy: red fascia over a white soffit on four dark posts.
  [876255247, { roof: 'flat', wall: 'metal', form: 'carport', wallColour: '#eeeeea', roofColour: '#cb383d', trim: '#cb383d' },
    { kind: 'carport', from: 'house', extra: { door: null, coverThickness: .85, coverPostWidth: .32, coverPosts: [-9, -3, 3, 9].map(u => Q.world(u, 0)) } }],
]);
P = lot(360.39, 1527.63, 3.137, 239.637, 239.67, 16.75);
Q = lot(363.87, 1510.68, 4.692, 239.346, 239.32, 21);
picture(4770, 'West Calhoun Street', [376.71, 1546.3], [
  // Narrow flat-roofed shop, its long north wall a faded blue-green mural of sky,
  // hills and riders; the end wall mustard.
  [773644965, {
    kind: 'commercial', from: 'house', style: { ...siding('#a9b9b9', '#cfccc4', '#5f7a72') }, fit: { ...base(.08), ...shop },
    add: [boards('front', 0, 1, 2.1, 3.55, '#b4c6cd', 'siding'), boards('front', .08, .4, 1.3, 2.35, '#8fa59f', 'siding', { projection: .04 }), boards('front', .4, .72, 1.3, 2, '#9db0a6', 'siding', { projection: .04 }), boards('front', .72, 1, 1.3, 2.6, '#7f9890', 'siding', { projection: .04 }),
      boards('front', 0, 1, 0, 1.3, '#adab9a', 'siding'), boards('right', 0, 1, 0, 3.55, '#b3a044', 'siding'), sash(.5, .5, null, 1.4, 1, 'right')],
  }],
  // Long putty-painted block warehouse, white ribbed metal roof, boarded windows.
  [1491913, {
    kind: 'industrial', from: 'house', style: { ...siding('#d2ccbf', '#e0ddd6', '#f0efea'), wall: 'block', roofMaterial: 'metal' }, fit: { ...base(.1), ...shop },
    add: [.71, .88, .5, .3].map(u => boards('right', u - .026, u + .026, 1.9, 4.1, '#bfb6a2', 'siding', { projection: .03 })),
  }],
]);

// ================================================= Graves Street

P = lot(127.09, 3144.87, 4.707, 228.72, 228.48, 23.25);
Q = lot(136.66, 3173.89, 4.71, 227.927, 227.92, 32.75);
picture(4771, 'Graves Street', [101.74, 3171.11], [
  // Diamond Vogel Paint: white-painted block, a green hood over the long sign,
  // dark shutters, a small domed awning on the side door and a loading door behind.
  [674446778, {
    kind: 'commercial', from: 'house', style: { ...siding('#e9e7e1', '#c6c6c2', '#a9adab'), wall: 'block' },
    fit: { ...base(.12), ...shop, signText: ['PAINT AND DECORATING CENTER', 'Diamond Vogel'], signAt: { face: 'front', u0: .02, u1: .98, y0: 2.3, y1: 3.05, board: '#e3dfd6', ink: '#3b3a3a', out: .75 } }, driveway: P.drive(0, 12.2, 9),
    add: [boards('front', 0, 1, 3.05, 3.3, '#5cc47d', 'plain', { projection: .8 }), boards('front', 0, 1, 2.2, 2.3, '#5cc47d', 'plain', { projection: .8 }), boards('front', 0, 1, 3.32, 3.85, '#a9adab', 'plain'),
      shuttered(glass('front', .2, 2.3, .75, 1.25), '#4b4a4d'), { ...man(.43, 'front', '#e4e2dc', 1), glazedPanel: .9 }, shuttered(sash(.86, 1, null, 1.1, 1), '#4b4a4d'),
      { ...pair(.06, 1.2, .95, 1.15, 'right'), panes: [2, 2] }, { ...man(.15, 'right', '#cfd4d6'), awning: { colour: '#e9dcae', stripe: '#8fd0a0', depth: 1, drop: .8 } }, sash(.24, .9, null, 1, 1, 'right'), overhead(.86, 3, 2.7, 'right', '#e6e6e2')],
  }],
]);
picture(4772, 'Graves Street', [101.74, 3171.11], [
  // Tan ribbed-metal warehouse on a concrete footing, white eave trim; a low tan
  // link and an older red-brick block beyond the yard.
  [260776125, {
    parts: [Q(-2.9, 34.3, -22.5, 22.6, 4.6, 4.6, 'flat', 'u'), Q(-19.2, -3, -21, -5.3, 3.3, 3.3, 'flat', 'u'), Q(-34.8, -19.1, -21, -10.6, 4.4, 4.4, 'flat', 'u')],
    style: { wall: 'metal', wallColour: '#e0cb95', roofColour: '#c9c8c2', trim: '#ecebe6' }, fit: { ...base(.35, '#a7a39a'), ...shop },
    add: [man(.41, 'front', '#9a9fa6'), boards('front', 0, .225, 0, 4.4, '#94503f', 'brick'), boards('left', 0, .23, 0, 4.4, '#94503f', 'brick'), { kind: 'service-meter', face: 'front', u: .52 }, { kind: 'service-meter', face: 'front', u: .6 }],
  }],
]);

export const dec21cRoute2Pass = photoPass({ name: 'Route 2 homes (round five)', homes, light, gone });
