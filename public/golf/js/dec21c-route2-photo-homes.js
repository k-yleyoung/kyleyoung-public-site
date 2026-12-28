// Round five: buildings along capture route 2, matched to the December 2026 street pictures, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, stack, shrub, wainscot, frame,
  at, sash, door, drain, porch, bush, fence } from './photo-kit.js';
import { sections } from './photo-kit.js';

const homes = [], light = [], gone = [];
const white = '#eeeeea', trim = '#f2f2ee';
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
// Paint and siding are clean unless a row says otherwise (`condition`), so no house gets made-up peeling paint.
const clean = style => ({ condition: 'good', ...style });
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row, style: clean(row.style) }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: clean(style) }]);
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
    extra: { front: 3.1809 }, parts: [P(-4, 3.95, .9, 8.6, 6.1, 8.1, 'hip', 'v'), P(-4, 3.95, -8.6, 1, 3.3, 5.4, 'gable', 'v', { roofColour: '#9a7d66' })], storeys: 2,
    style: siding('#ece3c4', '#a19c94', trim), fit: { ...inside(P.raise(.45, '#b9b2a3', 'block')), wallEaves: 'split' }, // cream, with a two-storey bay and a low rear wing (5406) driveway: P.drive(-7.5, 0, 3.2, 21),
    add: [porch(0, 1, 2.2, 'shed', 3, { roofRise: .55, roofColour: '#dcdad2', postWidth: .16, colour: trim, stepAt: .8 }), door(.3, '#6a625a', .3), triple(.78, 2, .75, 1.35),
      shuttered(sash(.33, .75, null, 3.3, 1.35), '#3b332e'), shuttered(sash(.8, .75, null, 3.3, 1.35), '#3b332e'), sash(.7, .7, null, 3.3, 1.2, 'left'), sash(.7, .6, null, 1.3, .7, 'left'),
      ...[.75, 3.3].map(y => ({ ...sash(.345, 1.9, null, y, 1.45, 'right'), style: 'bay' })), sash(.16, .8, null, 3.3, 1.35, 'right'), sash(.16, .8, null, .8, 1.35, 'right'), door(.67, '#6a625a', .3, 'right'), sash(.8, .8, null, .9, 1.2, 'right'), sash(.92, .8, null, .9, 1.2, 'right')],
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
    parts: [P(-5.6, 3.4, -7.8, 5, 4.2, 7.1, 'gable', 'v'), P(3.4, 6.2, -7.8, -1.2, 3.2, 3.9, 'gable', 'v', open('#cbbd9c', 1, .1))],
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
  [886326809, { ...plain, wall: 'siding', wallColour: '#ece9df', roofColour: '#5b5753', trim, porch: 'full', porchPosts: trim, chimney: 'brick', chimneySide: 'centre', frontGable: true }, {}, 4630],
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
    parts: sections(3.1152, 216.84, [-1500.1, 1598.61, 7.4, 13.6, 2.95, 3.9, 'gable', 'd', { eaves: [2.95, 3.75], ridgeAt: [-1501.52, 1601.45] }], [-1501.4, 1606.05, 7.4, 10.6, 2.25, 3.75, 'shed', 'd', { eaves: [3.75, 2.25], open: { postWidth: .12, colour: '#eeeeea' } }]),
    style: siding('#eeeeea', '#8f857a', trim), fit: { ...inside(P.raise(.08)), roofOutline: [[-1493.5, 1594.84], [-1493.3, 1602.13], [-1496.3, 1602.21], [-1496.11, 1609.51], [-1506.41, 1609.78], [-1506.79, 1595.19]] }, driveway: P.drive(4, 7, 5),
    add: [carport('right', 0, .74, 6.9, 3), shuttered(sash(.34, .85, null, .95, 1.15), '#2f5a48'), shuttered(sash(.76, .85, null, .85, 1.25), '#2f5a48'), vent(.5, 2.95), sash(.2, .9, null, 1.35, .5, 'right'), sash(.5, .9, null, 1.35, .5, 'right')],
    planting: [bush(.12, 3, 1.2, '#4d7431', 1.3), bush(.32, 2.6, 1.3, '#4d7431', 1.3)],
    outline: [[-1493.5, 1594.84], [-1493.3, 1602.13], [-1506.6, 1602.48], [-1506.79, 1595.19]],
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
    style: siding('#f0f0ed', '#a19e9b', trim), fit: inside(P.raise(.4, '#a3988c', 'block')), driveway: P.drive(-10.7, 0, 3, 22.4, -4),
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
    storeys: 2, style: { ...brick('#94755b', '#70635a', '#4a372e'), wall2: { where: 'upper', material: 'siding', colour: '#5c4438' } }, fit: inside(Q.raise(.2)), driveway: S.drive(0, 5.85, 6.5, 12),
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
  [584427537, { ...plain, wall: 'brick', wallColour: '#94594a', wall2: { where: 'lower', material: 'stucco', colour: '#bdbab3' }, roofColour: '#aaa093', trim }, { parts: sections(3.1362, 223.27, [-774.61, 2509.34, 15.2, 9.5, 3.75, 5.55, 'hip']), outline: [[-770.3, 2502.01], [-770.23, 2516.51], [-779.03, 2516.56], [-779.1, 2502.06]] }],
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
    style: siding('#e9dfc3', '#574c46', trim), fit: base(.25, '#9c5f4c', 'brick'), driveway: P.drive(-6.6, 4.6, 8),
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
    style: siding('#eff0ee', '#4e535b', trim), fit: base(.3, '#d9d7d0'), driveway: P.drive(-11, 6, 3.2),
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
    kind: 'industrial', from: 'house', style: { ...siding('#d2ccbf', '#e0ddd6', '#f0efea'), wall: 'block', roofMaterial: 'metal', condition: 'fair' }, fit: { ...base(.1), ...shop },
    add: [.71, .88, .5, .3].map(u => boards('right', u - .026, u + .026, 1.9, 4.1, '#bfb6a2', 'siding', { projection: .03 })),
  }],
]);

// ================================================= Graves Street

P = lot(127.09, 3144.87, 4.707, 228.72, 228.48, 23.25);
Q = lot(136.66, 3173.89, 4.71, 227.927, 227.92, 32.75);
// The paint centre (4771) is drawn whole in photo-yards.js.
picture(4772, 'Graves Street', [101.74, 3171.11], [
  // Tan ribbed-metal warehouse on a concrete footing, white eave trim; a low tan
  // link and an older red-brick block beyond the yard.
  [260776125, {
    parts: [Q(-2.9, 34.3, -22.5, 22.6, 4.6, 4.6, 'flat', 'u'), Q(-19.2, -3, -21, -5.3, 3.3, 3.3, 'flat', 'u'), Q(-34.8, -19.1, -21, -10.6, 4.4, 4.4, 'flat', 'u')],
    style: { wall: 'metal', wallColour: '#e0cb95', roofColour: '#c9c8c2', trim: '#ecebe6' }, fit: { ...base(.35, '#a7a39a'), ...shop },
    add: [man(.41, 'front', '#9a9fa6'), boards('front', 0, .225, 0, 4.4, '#94503f', 'brick'), boards('left', 0, .23, 0, 4.4, '#94503f', 'brick'), { kind: 'service-meter', face: 'front', u: .52 }, { kind: 'service-meter', face: 'front', u: .6 }],
  }],
]);

P = lot(79.88, 3201.5, 1.569, 226.18, 226.06, 17.5);
Q = lot(81.73, 3180.52, 6.3832, 227.07, 227.08, 19);
picture(4773, 'Graves Street', [101.74, 3171.11], [
  // Taupe lap-sided house, gable end to Graves Street with one white sash; a dark
  // screened porch on a red lattice base at the back corner and a brown front rail.
  [302920861, {
    extra: { front: 6.3832 }, parts: [Q(-7.1, 7.1, -3.2, 5.3, 2.95, 5.1, 'gable', 'u')],
    style: siding('#7b7267', '#6f5f55', '#5f564d'), fit: inside(Q.raise(.4, '#c9cfc4', 'block')),
    add: [sash(.15, .85, null, .95, 1.3), sash(.33, .85, null, .95, 1.3), door(.62, '#4c4038', .3), porch(.55, .85, 1.7, 'shed', 2, { railing: true, colour: '#4a382f', roofRise: .35, stepAt: .5 }),
      framed(sash(.36, .85, null, 1, 1.2, 'left'), trim), porch(.68, .98, 2.2, 'shed', 3, { face: 'back', railing: true, colour: '#3c2e28', roofRise: .4, skirt: 'lattice', skirtColour: '#a24638' })],
  }],
  // Tan upright-boarded outbuilding, pinkish roof, white side door and a small dark sash.
  [610796971, {
    kind: 'garage', from: 'house', style: siding('#dcb88f', '#b99a8c', trim), fit: { ...base(.08), ...shop },
    add: [boards('right', 0, 1, 0, 2.4, '#dcb88f', 'siding', { vertical: true }), sash(.56, .6, null, 1.2, .8, 'right'), man(.93, 'right', white)],
  }],
]);
empty(675128740, 4774, 'mown grass from the kerb back to a row of trees', [79.55, 3140.9]);

// ================================================= West Calhoun Street, west end

P = lot(-1001.03, 1535.97, 3.119, 228.865, 228.88, 25.25);
Q = lot(-985.76, 1533.81, 3.7201, 229.34, 229.34, 27);
picture(4775, 'West Calhoun Street', [-999.23, 1566.19], [
  // Cream-white garrison colonial, dark roof: a long upper floor jutting over black-shuttered
  // sashes, brick steps with iron rails and yellow-green bushes either side.
  [1624066756, {
    parts: [P(-6.2, 6.2, -5.8, 5.8, 5.6, 8, 'gable', 'u')], storeys: 2,
    style: siding('#eceadf', '#5d5f62', trim), fit: base(.55, '#c8c2b6', 'block'), entryWalk: P.walk(-.6, 7.4, 1.1, 24.8, 3.5),
    add: [boards('front', 0, 1, 2.62, 2.84, '#eceadf', 'plain', { projection: .3 }), shuttered(glass('front', .15, 1.5, .65, 1.4, trim, [2, 2]), '#3a3a3c'), door(.45, white, .3), shuttered(glass('front', .78, 1.5, .65, 1.4, trim, [2, 2]), '#3a3a3c'),
      stoop(.38, .52, 1.6, { railing: [0, 1], colour: '#2f2e30', concreteColour: '#8a5a48' }), ...[.2, .4, .82].map(u => sash(u, .85, null, 3.3, 1.35))],
    planting: [bush(.31, 1.4, .9, '#a9b04a', 1), bush(.6, 1.4, .9, '#a9b04a', 1), shrub(.93, 1.6, 1.3, 'front', '#4c4a3c', 1), bush(.72, 2.4, .6, '#4f6637', .8)],
  }],
  // White lap Cape Cod, charcoal roof, two gabled dormers, a brick stack at the right
  // end and a dark door in a white surround behind a huge spreading juniper.
  [1765366403, {
    extra: { front: 3.7201 }, parts: [Q(-5, 6.3, -5.4, 4.4, 2.9, 6.6, 'gable', 'u')],
    style: siding('#e9e8e3', '#5f6269', trim), fit: inside(Q.raise(.4, '#c4c0b8', 'block')),
    add: [sash(.2, 1.4, null, .9, .8), door(.6, '#45403d', .3), shuttered(sash(.87, .95, null, .85, 1.3), '#35363a'), ...[.22, .82].map(u => ({ kind: 'dormer', face: 'front', u, style: 'gable', w: 1.7, wallHeight: 1.35, rise: .8 })), stack(Q.world(5.9, -.5), 229.34, 7.4, '#8f4a3c', .7, 1)],
    planting: [bush(.45, 4.6, 1.7, '#4b5f35', 3.4), bush(.78, 3.6, 1.6, '#4b5f35', 3.6)],
  }],
]);
P = lot(-1002.38, 1586.87, .2745, 226.94, 226.94, 18.5);
picture(4776, 'West Calhoun Street', [-999.23, 1566.19], [
  // Low red brick ranch, light grey roof: a wide white-blinded window and a small
  // sash left of a recessed porch with white iron posts.
  [1592287559, {
    extra: { front: .2745 }, style: brick('#8f4c42', '#a9a9ab', trim), fit: base(.25),
    add: [triple(.09, 2.5, .75, 1.35), sash(.3, .8, null, 1.1, .95), door(.42, white, .3), porch(.36, .56, 1.3, 'flat', 2, { colour: trim, postWidth: .1, roofRise: .1 }), pair(.68, 1.7, .9, 1.2), sash(.87, .9, null, .95, 1.2)],
    planting: [bush(.2, 2.6, .8, '#4c5f38', .8)],
  }],
], [
  // Dark red brick ranch, tan gables, grey roof and a brick stack.
  [1568534766, { ...plain, wall: 'brick', wallColour: '#8a4a42', roofColour: '#8f8b8a', trim: '#d3c3a4', chimney: 'brick' }, null, 4737],
]);
picture(4777, 'West Calhoun Street', [-999.23, 1566.19], [], [
  // Red brick, pale grey hip roof.
  [1618436380, { ...plain, wall: 'brick', wallColour: '#8d4c42', roofColour: '#a5a8a4', trim }],
]);
P = lot(-1020.72, 1538.28, 2.9514, 228.61, 228.56, 23.25);
picture(4778, 'West Calhoun Street', [-999.23, 1566.19], [
  // Cream painted-brick Cape Cod, grey roof and two gabled dormers: a white flat
  // portico on columns, slate-blue shutters and a glazed sunroom at the right.
  [1759349680, {
    extra: { front: 2.9514 }, parts: [P(-6.7, -4, -3, 3, 2.6, 4.2, 'gable', 'u'), P(-4, 4.4, -3.4, 3.4, 2.95, 6.4, 'gable', 'u'), P(4.4, 6.6, -3.2, 3, 2.6, 3.9, 'gable', 'u')],
    style: { ...brick('#cfc4ae', '#77787f', trim) }, fit: inside(P.raise(.35, '#b9b1a0', 'block')), entryWalk: P.walk(-.6, 5),
    add: [shuttered(sash(.33, .9, null, .85, 1.3), '#4f5d78'), door(.47, white, .3), porch(.4, .6, 1.4, 'flat', 2, { colour: trim, postWidth: .2, roofRise: .25 }), shuttered(pair(.71, 1.6, .85, 1.3), '#4f5d78'), triple(.92, 1.8, .7, 1.4),
      ...[.4, .68].map(u => ({ kind: 'dormer', face: 'front', u, style: 'gable', w: 1.5, wallHeight: 1.2, rise: .7 }))],
  }],
]);
P = lot(-1038.84, 1541.07, 3.1416, 228.55, 228.55, 25);
picture(6509, 'West Calhoun Street', [-1052.66, 1565.6], [
  // Grey-green Cape Cod under a steep red-brown roof: two white gabled dormers, a brick stack at the ridge,
  // a white-framed door between two sashes and a small east wing (6509 and 5796 of 2008, and the aerial).
  [1622015623, {
    extra: { front: 3.1416 }, parts: [P(-4.5, 4.5, -4.12, 4.12, 2.9, 7.2, 'gable', 'u'), P(4.5, 6.9, -2.2, 1.8, 2.5, 3.9, 'gable', 'u')],
    style: siding('#75817c', '#6b4038', trim), fit: inside(P.raise(.45, '#8a8781', 'block')), entryWalk: P.walk(-.3, 5),
    add: [sash(.17, 1.15, null, .75, 1.4), framed(door(.375, '#e4e2da', .35), trim), stoop(.31, .44, 1.2), sash(.57, 1.1, null, .75, 1.4), sash(.88, .9, null, .8, 1.2),
      ...[-2.3, 2.1].map(u => ({ kind: 'dormer', face: 'front', pos: P.world(u, 2.5), style: 'gable', w: 1.45, wallHeight: 1.25, rise: .75 })),
      sash(.3, .75, null, 1.25, .95, 'left'), sash(.68, .85, null, .85, 1.4, 'left'), { ...pair(.5, 1.5, 3.7, 1.2, 'left'), gable: true }, stack(P.world(.4, -.3), 235.2, 1.4, '#7d4437', .8, .6), ...lights('back', [.25, .7])],
    outline: [[-1043.34, 1536.95], [-1034.34, 1536.95], [-1034.34, 1538.87], [-1031.94, 1538.87], [-1031.94, 1542.87], [-1034.34, 1542.87], [-1034.34, 1545.19], [-1043.34, 1545.19]],
    planting: [bush(.2, 1.7, 1.4, '#3f5a2c', 1.1), bush(.72, 1.7, 1.3, '#3f5a2c', 1.1)],
  }, 5796, 4778],
]);

// ================================================= Southwest Drive

P = lot(-858.97, 2242.14, 4.688, 229.8, 229.8, 19.25);
Q = lot(-843.5, 2246.65, 4.688, 229.93, 229.9, 34.75);
picture(4779, 'Southwest Drive', [-881.44, 2252.51], [
  // Cream boards over buff brick under a chocolate gable, a stepped brick stack at the
  // left; red-brown steps to a dark storm door, the roof running on over a carport.
  [856501095, {
    parts: [P(-4.7, 2.3, -6, 6.1, 2.85, 4.7, 'gable', 'v', { annex: true }), P(2.3, 5.2, -6, 6.1, 2.4, 2.85, 'shed', 'v', { ...open('#ddd2ba', 2, .14), eaves: [2.85, 2.35] })],
    style: { ...siding('#e6dcc6', '#8d8379', '#d8ccb2'), wall2: { where: 'gables', material: 'siding', colour: '#43281f' } }, fit: inside(base(.6, '#b5905f', 'brick')), driveway: P.drive(3.4, 6, 3.2),
    add: [wainscot('front', 0, 1, .75, '#b5905f'), shuttered(sash(.55, .95, null, .85, 1.25), '#4f2f26'), door(.8, '#3c3431', .2),
      stoop(.7, .95, 1.4, { railing: [0, 1], colour: '#7c4433', skirt: 'lattice', skirtColour: '#8a5a48', stepAt: .2 }), carport('right', .02, .98, 2.8, 4, { eave: 2.35, datum: 229.8 }), stack(P.world(-2.9, 5.7), 229.8, 5.1, '#b5905f', 1.5, .8)],
    planting: [bush(.04, 1.6, 1.1, '#5a2f35', 1.4), bush(.45, 1.4, .5, '#5c7f38', .9)],
  }],
  // Off-white double garage behind it, one wide white door.
  [57400273, { style: siding('#e3ded2', '#8f8880', '#e3ded2'), fit: { ...base(.08), ...shop }, add: [overhead(.56, 3.4, 2.05)] }],
], [
  // White siding, steep blue-charcoal roof, behind a board fence and trees.
  [602852664, { ...plain, wall: 'siding', wallColour: white, roofColour: '#4c5362', trim }],
]);
P = lot(-859.49, 2287.22, 4.7826, 228.8, 228.8, 18.75);
picture(4780, 'Southwest Drive', [-881.44, 2252.51], [
  // White vinyl ranch, tan-brown roof: two white doors in the garage wing, black
  // shutters on the wide window and the pairs beyond it.
  [247884899, {
    extra: { front: 4.7826 }, parts: [P(-9.7, -5.2, -4.3, 5.4, 2.7, 4.1, 'gable', 'u'), P(-5.2, 9.8, -4.3, 2.4, 2.75, 4.3, 'gable', 'u')],
    style: siding('#efece4', '#a2968c', trim), fit: base(.25), driveway: P.drive(-7.4, 5.4, 5),
    add: [overhead(.062, 2, 2.05), overhead(.172, 2, 2.05), door(.45, white, .3), shuttered(triple(.6, 2.3, .8, 1.35), '#35363a'), shuttered(pair(.79, 1.6, .9, 1.2), '#35363a'), shuttered(sash(.94, .8, null, .9, 1.2), '#35363a'), sash(.35, .8, null, 1, 1.1, 'left')],
  }],
]);
P = lot(-905.41, 2261.62, 1.574, 227.579, 227.28, 20.5);
picture(4781, 'Southwest Drive', [-881.44, 2252.51], [
  // Buff stone-brick ranch, brown-grey hip roof with a dark stack: taupe garage door,
  // grey-blue shutters round a picture window, clipped shrubs and roses along the front.
  [882906436, {
    parts: [P(-9.1, 9.2, -4.6, 4.6, 3.05, 5.7, 'hip', 'u')],
    style: brick('#b8ab92', '#93837a', '#e4ddcf'), fit: base(.3), driveway: P.drive(5.9, 4.6, 4),
    add: [sash(.12, .9, '#7d8b98', .9, 1.3), door(.34, '#5b4a40', .3), shuttered(glass('front', .53, 2.1, .85, 1.3, '#e4ddcf', [4, 2]), '#7d8b98'), overhead(.83, 3.1, 2.15, 'front', '#9a8c7c'), stack(P.world(5.4, -.7), 227.579, 6.5, '#5d5450', 1.1, .8)],
    planting: [shrub(.67, 3, 2.3, 'front', '#5f9436', 1.4), bush(.47, 1.6, 1.2, '#7fa850', 1.2), bush(.55, 1.8, .8, '#b8465a', 1.3), bush(.38, 1.2, .6, '#8a5a6a', 1.2)],
  }],
]);
P = lot(-902.52, 2239.82, 1.4121, 228.04, 228.04, 17.5);
picture(4782, 'Southwest Drive', [-881.44, 2252.51], [
  // Pale grey lap ranch with black trim: a black double door in the wide garage gable,
  // white storm door in the corner, black-framed windows beyond.
  [805514319, {
    extra: { front: 1.4121 }, parts: [P(-11.5, -2, -1.9, 6, 2.95, 5.1, 'gable', 'v'), P(-7.2, 10.8, -6.1, 5.2, 2.9, 4.6, 'gable', 'u')],
    style: siding('#d3d6d6', '#a9a6a3', '#2d2a2c'), fit: base(.3, '#b9bbb8'), driveway: P.drive(-6, 6, 6.5),
    add: [overhead(.245, 4.9, 2.15, 'front', '#332c2b'), { ...door(.6, white, .3), trim: '#2d2a2c' }, framed(pair(.72, 1.7, 1.1, 1), '#2d2a2c'), framed(sash(.94, .9, null, 1.1, 1), '#2d2a2c'), vent(.22, 3.6, 'front', .45, .6, '#c9cccc'), stoop(.56, .64, 1.1)],
    planting: [bush(.02, 1.8, .8, '#4d7a34', 2.4)],
  }],
]);

// ================================================= Northwood Terrace

P = lot(-1167.46, 1114.09, 4.745, 221.732, 221.63, 17.25);
picture(4783, 'Northwood Terrace', [-1190.07, 1127.65], [
  // White vinyl ranch on a white basement, salmon-brown roof, black shutters: a dark
  // boarded deck up to the front door, garage door at the low left end.
  [72180398, {
    parts: [P(-8.3, 8.4, -4.5, 4.5, 3.5, 5.4, 'gable', 'u')],
    style: siding('#eeeeea', '#bb8a78', trim), fit: base(1, '#eceae4', 'block'), driveway: P.drive(-6.6, 4.5, 4),
    add: [overhead(.12, 2.6, 2.1), door(.33, '#37302f', .3), shuttered(three(.545, 2.2, .85, 1.35), '#34363a'), shuttered(sash(.77, .85, null, 1.1, 1.1), '#34363a'), shuttered(sash(.915, .9, null, .8, 1.4), '#34363a'),
      porch(.1, .44, 2.2, 'none', 0, { railing: true, stepAt: .04, treadWidth: 1.2, colour: '#5e3f37', deckColour: '#6d4b41', skirtColour: '#5e3f37' }), sash(.35, .7, null, .85, 1.3, 'right'), sash(.6, .7, null, .85, 1.3, 'right'), vent(.5, 3.4, 'right', .5, .6, '#dfe0dc')],
    planting: [bush(.56, 1.3, 1.1, '#6d9440', 1.2)],
  }],
], [
  // White lap house behind the hedge, charcoal gabled roof.
  [75428437, { ...plain, wall: 'siding', wallColour: white, roofColour: '#4d515b', roof: 'gable', trim }],
]);
P = lot(-1152.95, 1131.7, 4.705, 222.53, 222.56, 32);
Q = lot(-1167.42, 1136.93, 4.705, 222.34, 221.99, 17.5);
S = lot(-1167.8, 1159.62, 4.705, 222.77, 222.99, 17);
picture(4784, 'Northwood Terrace', [-1190.07, 1127.65], [
  // White lap ranch riding a white basement: brown hip roof, black shutters, the garage
  // door down in the bank and concrete steps climbing to the door at the right.
  [74527934, {
    parts: [Q(-7, 7, -4.7, 4.6, 3.45, 5.2, 'hip', 'u')],
    style: siding('#f1efe8', '#937b6c', trim), fit: base(1.05, '#eceae4', 'block'), driveway: Q.drive(-4.2, 4.6, 3.6),
    add: [overhead(.2, 2.6, 1.9, 'front', '#eeeeea'), shuttered(glass('front', .19, 1.4, 1.05, .85, trim, [2, 1]), '#3a3336'), shuttered(sash(.4, .75, null, 1.05, .9), '#3a3336'), shuttered(triple(.64, 2, .8, 1.15), '#3a3336'), door(.86, '#5b4a44', .2),
      stoop(.8, .93, 1.3, { railing: [0, 1], colour: '#d8d8d6', concreteColour: '#b9a999' }), sash(.45, .75, null, 1, 1, 'left'), sash(.8, .6, null, 1, 1, 'left'), sash(.42, .6, null, 1, 1, 'right')],
    planting: [shrub(.74, 2.6, 1.9, 'front', '#93a860', 1.2)],
  }, 4766],
  // White lap garage, brown gable to the street.
  [71040638, { parts: [P(-3.3, 3.2, -2.7, 2.7, 2.6, 3.4, 'gable', 'v')], style: siding('#f0f0ec', '#a08a7a', trim), fit: { ...inside(base(.08)), ...shop }, add: [overhead(.5, 2.7, 2.05, 'right')] }, 4766],
  // Light grey ranch, brown hip roof: three-light window, white door on a railed stoop,
  // white garage door at the far end.
  [79269011, {
    style: siding('#dcdee0', '#9d8b82', trim), fit: base(.35, '#c2c4c4', 'block'), driveway: S.drive(6.8, 4.3, 3.6),
    add: [sash(.12, .75, null, .9, 1.25), three(.4, 2.1, .85, 1.3), door(.55, white, .3), overhead(.86, 2.7, 2.1), stoop(.51, .69, 1.4, { railing: [.3, 1], colour: '#d8d8d6' }), sash(.27, .85, null, 1, 1.1, 'left'), sash(.68, .85, null, 1, 1.1, 'left')],
    planting: [bush(.15, 2, .6, '#7a6a5a', 1), bush(.32, 2, .6, '#5c7a3a', 1), bush(.45, 1.8, .7, '#6a5a50', 1), bush(.77, 2, .7, '#7a5f58', 1)],
  }, 4765],
]);
P = lot(-1207.67, 1154.6, 1.563, 220.5, 221.35, 17.75);
picture(4785, 'Northwood Terrace', [-1190.07, 1127.65], [
  // Long white painted ranch, tan-grey hip roof, dark green shutters; an open garage
  // bay beside the porch posts and clipped evergreens under the windows.
  [73848582, {
    style: brick('#eeeeea', '#a89c92', trim), fit: base(.35, '#dfe0dc', 'block'), driveway: P.drive(-7.2, 4.6, 5),
    add: [overhead(.15, 2.6, 2.1, 'front', '#4a4440'), sash(.25, .7, null, .95, 1.2), door(.34, white, .3), shuttered(three(.48, 2.3, .8, 1.35), '#37493f'), shuttered(sash(.66, .9, null, .85, 1.3), '#37493f'), shuttered(sash(.93, .9, null, .85, 1.3), '#37493f'), shuttered(sash(.12, .85, null, .85, 1.3, 'right'), '#37493f')],
    planting: [bush(.3, 4, .9, '#46603a', 1.2), bush(.62, 2.6, 1.3, '#4a5f3e', 1.4), bush(.85, 2, .6, '#5c7a3a', 1.2)],
  }],
]);
P = lot(-1210.22, 1124.48, 1.563, 219.36, 220.04, 20);
picture(4786, 'Northwood Terrace', [-1190.07, 1127.65], [
  // Putty-white lap ranch, grey-brown roof: a wide garage gable with a dark panelled
  // door, storm door in the corner porch, slate shutters and rounded evergreens.
  [72981518, {
    parts: [P(-9.4, 2.6, -5.1, 4.4, 3.5, 5.4, 'gable', 'u'), P(2.6, 9.4, -5.1, 5.2, 3.5, 5.6, 'gable', 'v')],
    style: siding('#dfe0da', '#a49c95', trim), fit: inside(P.raise(.35, '#c9c7bf', 'block')), driveway: P.drive(6.1, 5.2, 5.2),
    add: [shuttered(pair(.12, 1.3, .75, 1.3), '#4b5a66'), shuttered(three(.39, 2.3, .7, 1.35), '#4b5a66'), door(.575, white, .8), stoop(.52, .63, 1.2, { concreteColour: '#c9c7c0' }), overhead(.83, 4.5, 2.2, 'front', '#3a2f2b'), stack(P.world(1.6, -.4), 219.36, 6, '#6b7078', .45, .45),
      fence([P.world(-9.6, .5), P.world(-15.5, .5)], 1.7, '#a8713f', 'panel')],
    planting: [shrub(.04, 2.2, 2.4, 'front', '#5f7f38', 1), bush(.19, 1.6, 1.2, '#567a35', 1), bush(.33, 1.7, 1.2, '#567a35', 1)],
  }],
]);

// ================================================= 15th Street at Maple

P = lot(756.05, 677.5, 3.115, 244.98, 244.52, 18.25);
Q = lot(777.74, 676.98, 3.1228, 245.106, 245.23, 17.5);
picture(4787, '15th Street', [747.16, 696.87], [
  // White lap ranch, charcoal hip roof, black shutters: a storm door and a
  // diamond-paned window share a grey-floored corner porch.
  [229510444, {
    parts: sections(1.5442, 244.74, [755.99, 677.51, 18.3, 10.7, 3, 5.05, 'hip', 'w', { ridgeEnds: [[747.34, 677.74], [761.24, 677.37]] }]),
    style: siding('#f0f0ee', '#6f7277', trim), fit: base(.35, '#d9dbd8', 'block'), driveway: P.drive(7, 5.3, 4),
    add: [shuttered(pair(.09, 1.2, .95, .95), '#26272b'), shuttered(pair(.24, 1.2, .95, .95), '#26272b'), { ...door(.34, white, .7), trim }, shuttered(glass('front', .43, 1.1, .75, 1.2, trim, [3, 3]), '#26272b'), stoop(.31, .52, 1.4, { concreteColour: '#7f848c' }), shuttered(sash(.6, .85, null, .85, 1.1), '#26272b'), overhead(.87, 2.8, 2.1)],
  }],
  // Dark brown brick ranch, taupe hip roof: a white-sided left wing, thin white posts
  // along the shaded entry and a white garage door at the far end.
  [813896726, {
    extra: { front: 3.1228 }, style: brick('#6a4a40', '#8f8580', trim), fit: base(.3), driveway: Q.drive(9.4, 5.4, 3.4),
    add: [boards('front', 0, .36, -.05, 3.2, '#e6e8ea'), sash(.3, .8, null, 1.1, .95), shuttered(sash(.43, .55, null, .95, 1.1), trim), shuttered(sash(.52, .55, null, .95, 1.1), trim), glass('front', .64, 1.2, .5, 1.6, trim, [2, 3]), door(.74, '#5b4038', .3),
      porch(.6, .86, 1.4, 'flat', 2, { colour: trim, postWidth: .12, roofRise: .1 }), overhead(.93, 2.6, 2.15)],
  }],
]);
P = lot(778.5, 716.24, 6.257, 246.25, 246.33, 14.25);
Q = lot(754.06, 716.37, 6.257, 246.211, 246.23, 13.75);
picture(4788, '15th Street', [747.16, 696.87], [
  // White lap ranch over a red brick base, weathered grey hip roof, black shutters,
  // an oak storm door and a wide white garage door; roses and a clipped hedge.
  [874938541, {
    style: siding('#f0efea', '#98918b', trim), fit: base(.3, '#8d4433', 'brick'), driveway: Q.drive(6, 5, 6),
    add: [wainscot('front', 0, .645, 1.2, '#9a4c38'), wainscot('left', 0, 1, 1.2, '#9a4c38'), shuttered(pair(.11, 1.5, 1.25, .95), '#26272b'), shuttered(pair(.26, 1.4, 1.25, .95), '#26272b'), door(.39, '#b98a52', .3), shuttered(triple(.51, 1.7, .95, 1.25), '#26272b'), overhead(.78, 4.9, 2.15)],
    planting: [shrub(.29, 2.4, 1.9, 'front', '#8aa85a', 1.2), bush(.36, 1.4, .9, '#a85f6a', 1.3), bush(.53, 4.6, .95, '#5f8f35', 1), ...[.03, .09, .15].map(u => bush(u, .9, .65, '#4c6a30', .7))],
  }],
  // Grey-white ranch, blue-grey roof: glazed doors deep under the eave, the garage
  // door in a wing at the right.
  [558139289, {
    style: siding('#d3d6d2', '#8f969e', trim), fit: base(.25), driveway: P.drive(7.4, 4.9, 5),
    add: [sash(.095, .85, null, .95, 1.05), sash(.285, .85, null, .95, 1.05), door(.5, '#6d6560', .3), three(.64, 2.3, .3, 1.8), overhead(.86, 4, 2.15, 'front', '#e9e4da')],
  }],
]);
P = lot(726.65, 670.4, 4.717, 244.046, 244.07, 16);
picture(4789, '15th Street', [747.16, 696.87], [], [
  // Pale blue-grey vinyl, taupe roof, dark shutters; big clipped shrubs along the back.
  [697761890, { ...plain, wall: 'siding', wallColour: '#b3c0c8', roofColour: '#a39a92', trim, shutters: '#4a525c' }],
]);
picture(4790, '15th Street', [747.16, 696.87], [
  // Red-brown brick ranch, variegated brown hip roof: two white garage doors in the
  // south end, white sashes and a timber deck along the back.
  [661216706, {
    parts: [P(-12.9, 12.8, -5.9, 3, 3.1, 5.8, 'hip', 'u'), P(-12.7, -3.8, 0, 6.1, 3.05, 4.6, 'hip', 'v')],
    style: brick('#9c5a45', '#7a665f', trim), fit: base(.25),
    add: [overhead(.5, 2.5, 2.2, 'right'), overhead(.74, 2.5, 2.2, 'right'), sash(.385, 1, null, 1.1, .9, 'back'), pair(.575, 1.7, .95, 1.1, 'back'), { ...door(.683, white, .5), face: 'back' }, sash(.76, .7, null, 1, 1.1, 'back'), sash(.83, .9, null, 1, 1.1, 'back'),
      porch(.62, .98, 3, 'none', 0, { face: 'back', railing: true, stepAt: .8, colour: '#9a6a48', deckColour: '#a87a55', skirtColour: '#9a6a48' })],
    planting: [shrub(.22, 2.4, 1.6, 'back', '#4c6a34', 1.4), shrub(.33, 2.4, 2, 'back', '#3f5a30', 1.4)],
  }],
]);

// ================================================= Bryan Street

P = lot(-265.87, 1248.22, 3.1836, 237.73, 237.73, 15.25);
Q = lot(-246.35, 1246.49, 1.563, 238.331, 238.38, 15);
picture(4791, 'Bryan Street', [-276.29, 1267.43], [
  // White lap bungalow, charcoal hipped roofs and a hipped dormer: iron posts on capped
  // stone piers across the porch, a side wing over a white basement door.
  [988726332, {
    extra: { front: 3.1836 }, parts: [P(-3.8, 6.7, -4.9, 2.3, 4.25, 7.3, 'hip', 'u'), P(-6.8, -3.7, -4.9, 1.1, 4.2, 6.3, 'hip', 'u')],
    style: mainPorch(siding('#efede6', '#5f646c', trim)), fit: inside(P.raise(1.3, '#cdb994', 'stone')), driveway: P.drive(-5, 1.1, 4.4),
    add: [pair(.11, 1.3, .95, 1.15), overhead(.12, .95, 2, 'front', '#eeeeea'), sash(.268, .5, null, .7, 1.5), porch(.28, 1.02, 2.5, 'shed', 3, { roofRise: .45, eave: 3.85, datum: 237.73, colour: '#33343a', postWidth: .1, railing: true, railPattern: 'open', postBase: { colour: '#d8c7a2', material: 'stone', width: .75, height: .85, toGrade: true }, stepAt: .55, treadWidth: 1.4, skirtColour: '#cdb994' }),
      door(.4, '#4a4440', .3), sash(.54, .9, null, .6, 1.5), pair(.8, 1.7, .6, 1.5), { kind: 'dormer', face: 'front', u: .62, style: 'hip', w: 2.5, wallHeight: 1.3, rise: .8, layout: 'double-vertical' }, sash(.7, .5, null, .9, 1.2, 'left')],
    planting: [bush(.88, 2.2, 1.1, '#5a6f3c', 3.2), bush(.98, 2, 1, '#4c6334', 3.4)],
  }],
  // White upright-boarded cottage end-on to the street, near-black roof, pinkish iron
  // and casements along the drive side, a dark metal flue.
  [58482273, {
    parts: [Q(-4.3, 4.2, -6.8, 6.8, 2.85, 4.8, 'gable', 'v')], style: siding('#e6eaec', '#4b4a48', trim), fit: base(.15),
    add: [boards('left', 0, 1, 0, 2.7, '#dfe6ea', 'siding', { vertical: true }), framed(sash(.09, .7, null, .7, 1.4, 'left'), '#a77a72'), framed(sash(.19, .8, null, .7, 1.4, 'left'), trim), framed(pair(.44, 1.4, .8, 1.3, 'left'), '#b9a39c'), sash(.58, .8, null, .8, 1.3, 'left'), framed(three(.76, 1.9, .8, 1.3, 'left'), '#a77a72'), stack(Q.world(.9, -5.4), 238.331, 5.8, '#3f4246', .35, .35)],
  }],
]);
P = lot(-242.53, 1283.95, 6.266, 238.72, 238.72, 14);
picture(4792, 'Bryan Street', [-276.29, 1267.43], [
  // Cream-sided house, sage-green roof and shutters: an open timber-trussed porch
  // stands on the gable end toward Bryan Street.
  [811546446, {
    parts: [P(-.1, 6.7, -5.7, 5.9, 2.85, 4.9, 'gable', 'v'), P(-6.7, 0, -5.7, 3.4, 2.8, 4.7, 'gable', 'u')],
    style: siding('#ece8d4', '#5f7d6c', trim), fit: inside(P.raise(.3, '#cfcab8', 'block')),
    add: [porch(.5, 1, 2.5, 'gable', 3, { roofRise: 1.95, colour: '#7a5138', postWidth: .2, railing: true, stepAt: .85, deckColour: '#8a5c42', skirtColour: '#7a5138' }), door(.6, '#7a4a38', .3), three(.86, 2.1, .7, 1.4),
      shuttered(sash(.13, 1, null, .9, 1.3, 'right'), '#aab0a2'), shuttered(pair(.52, 1.9, .9, 1.3, 'right'), '#aab0a2'), shuttered(pair(.81, 1.9, .9, 1.3, 'right'), '#aab0a2'), { kind: 'service-meter', face: 'right', u: .2 }],
  }],
]);
P = lot(-283.02, 1287.03, 6.266, 237.767, 237.85, 16.5);
Q = lot(-300.87, 1287.44, 4.573, 237.58, 237.52, 14.5);
picture(4793, 'Bryan Street', [-276.29, 1267.43], [
  // Ochre-brown two-storey house, low grey roof and brick stack: a mossy porch roof on
  // white bracketed posts and brick piers, green door, one new board fence and one old.
  [131964510, {
    parts: [P(-5, 4.9, -5.8, 3.6, 5.5, 7.2, 'gable', 'u')], storeys: 2,
    style: { ...mainPorch(siding('#94793a', '#a6a5a2', trim)), condition: 'worn' }, fit: inside(P.raise(.5, '#8a4f3f', 'brick')), entryWalk: P.walk(1.6, 6.4),
    add: [porch(0, 1.1, 2.3, 'shed', 4, { roofRise: .9, eave: 2.75, datum: 237.767, roofColour: '#6f665f', postWidth: .18, colour: '#e6e2d6', postBase: { colour: '#96543f', material: 'brick', width: .5, height: .8, toGrade: true }, stepAt: .6, treadWidth: 1.5 }),
      pair(.27, 1.7, .7, 1.2), door(.58, '#2f4a45', .3), pair(.26, 1.6, 3.1, 1.4), sash(.82, .85, null, 3.1, 1.35), stack(P.world(-1.6, -1.4), 237.767, 7.9, '#8f4a3c', .5, .5),
      fence([[-272.6, 1275.4], [-279.2, 1274.5]], 1.1, '#d4ad6c', 'panel'), fence([[-284, 1278.3], [-300.4, 1280.26]], 1.1, '#8d857c', 'panel')],
  }],
  // Cream-white cottage, pale tan roof, black shutters: a gabled bay with a wide window
  // toward Bryan Street.
  [444090103, {
    extra: { front: 4.573 }, parts: [Q(-3.7, 3.7, -5.6, 5.6, 2.95, 5.1, 'gable', 'v'), Q(-4.4, 0, -1.4, 2.6, 2.95, 4.7, 'gable', 'u', { annex: true })],
    style: siding('#eeeadc', '#b9aea2', trim), fit: base(.35, '#cfcabb', 'block'),
    add: [shuttered(sash(.13, .85, null, .85, 1.3, 'left'), '#26272b'), shuttered(triple(.55, 1.9, .8, 1.4, 'left'), '#26272b'), sash(.88, .75, null, .85, 1.3, 'left'), shuttered(sash(.5, .85, null, .85, 1.3, 'back'), '#26272b'), door(.5, white, .3), sash(.2, .85, null, .85, 1.3), sash(.8, .85, null, .85, 1.3)],
  }],
]);

P = lot(-288.07, 1241.95, 3.124, 237.385, 237.27, 22);
picture(4794, 'Bryan Street', [-276.29, 1267.43], [
  // Brown brick L-shaped ranch, tan-boarded gable with a round vent, pale grey roof:
  // the entry set back beside a tan garage door at the head of a broad concrete apron.
  [477623794, {
    parts: [P(-10, 10, -7.8, .1, 3.15, 5, 'gable', 'u'), P(-5.7, 3.8, 0, 7.9, 3.1, 4.7, 'gable', 'v')],
    style: { ...brick('#8f6c58', '#c5c1ba', '#8a7462'), wall2: { where: 'gables', material: 'siding', colour: '#c9a882' } }, fit: base(.2), driveway: P.drive(6.2, .1, 7),
    add: [pair(.345, 1.7, .95, 1.1), pair(.585, 1.7, .95, 1.1), door(.72, '#5b4438', .3), overhead(.875, 2.9, 2.15, 'front', '#c9a67c'), vent(.45, 3.35, 'front', .6, .6, '#7a6452'), pair(.32, 1.5, 1.1, .9, 'right')],
  }],
]);

// ================================================= Hillcrest Street

P = lot(-1051.71, 2368.48, -1.581, 220.311, 219.78, 21);
picture(4795, 'Hillcrest Street', [-1077.25, 2394.68], [
  // Greige house, big brown hip roof with a steep front gable at the left: white posts
  // and rails along the porch, red and gold shrubs below it.
  [1554782106, {
    parts: [P(-8.4, 8.5, -6.8, 4.3, 3.75, 7.7, 'hip', 'u'), P(-8.4, -3.4, -2, 3.9, 3.75, 7, 'gable', 'v')],
    style: mainPorch(siding('#d5ccba', '#97705a', trim)), fit: inside(P.raise(.85, '#c5beb0', 'block')),
    add: [porch(.02, 1, 2.6, 'shed', 6, { roofRise: .5, eave: 3.6, datum: 220.311, colour: trim, postWidth: .16, railing: true, stepAt: .42, treadWidth: 1.4, skirtColour: '#c9c2b4' }), sash(.12, .85, null, .6, 1.4), pair(.3, 1.6, .5, 1.5), door(.5, '#5a5048', .4), pair(.62, 1.7, .5, 1.5), sash(.8, .85, null, .6, 1.4), sash(.72, .7, null, 1.3, .9, 'right')],
    planting: [bush(.06, 1.6, .9, '#7a3a3a', 3.6), bush(.17, 2, .9, '#a8a04a', 3.6), bush(.55, 3.4, .9, '#4b3a3a', 3.4), bush(.72, 2.2, .9, '#5a3838', 3.4)],
  }],
]);
P = lot(-1055.03, 2408.06, -1.581, 220.395, 220.52, 17.5);
picture(4796, 'Hillcrest Street', [-1077.25, 2394.68], [
  // Taupe split-foyer, dark roof: an arched window over a lower pair in the left gable,
  // navy shutters, steps between, white garage door under the right gable.
  [1509510706, {
    parts: [P(-7.6, 7.7, -5.1, 4, 4.6, 6.9, 'gable', 'u'), P(-7.6, -1.2, 0, 5, 4.6, 6.2, 'gable', 'v'), P(1.3, 7.7, 0, 5, 4.6, 6.3, 'gable', 'v')],
    storeys: 2, style: siding('#a09c90', '#6e6c6a', trim), fit: inside(P.raise(.15)), driveway: P.drive(4.6, 5, 5.2),
    add: [shuttered({ ...sash(.2, 2, null, 2.3, 1.45), style: 'arched', archRise: .4, panes: [4, 3] }, '#2f3644'), shuttered(pair(.2, 1.9, .45, 1), '#2f3644'), door(.5, '#4a3a38', .3), stoop(.43, .57, 1.8, { railing: [0, 1], colour: '#3a3536' }), overhead(.8, 4.8, 2.1), shuttered(pair(.8, 1.7, 2.7, 1.1), '#2f3644'),
      boards('front', 0, 1, 2.02, 2.14, '#8c887c', 'plain')],
    planting: [bush(.03, 2.4, 1.3, '#3a4232', .3)],
  }],
], [
  // Off-white split-level next door, grey roof and dark shutters.
  [1686326972, { ...plain, wall: 'siding', wallColour: '#e4e4de', roofColour: '#9a9a98', trim, shutters: '#3a3d44' }, null, 4932],
]);
P = lot(-1098.01, 2414.99, 1.7688, 218.57, 218.57, 19.25);
Q = lot(-1098.62, 2389.93, 1.561, 218.495, 218.85, 19.75);
picture(4797, 'Hillcrest Street', [-1077.25, 2394.68], [
  // Cream vinyl house, black hip roof: a wide cream door in the garage gable, buff
  // brick and white rails on the porch, a round burgundy maple at the corner.
  [1514227676, {
    extra: { front: 1.7688 }, parts: [P(-6.9, 8.1, -7.2, 4.4, 3.05, 5.6, 'hip', 'u'), P(2.2, 8.1, 0, 7, 3.05, 5.1, 'gable', 'v')],
    style: siding('#e6dabd', '#3f434b', trim), fit: inside(P.raise(.3, '#c9bfa8', 'block')), driveway: P.drive(5.1, 7, 5.2),
    add: [boards('front', .02, .6, 0, 2.6, '#a88d74', 'brick'), sash(.12, .9, null, .8, 1.35), door(.27, white, .3), pair(.47, 2, .75, 1.4), porch(.04, .59, 1.8, 'shed', 3, { roofRise: .3, colour: trim, railing: true, stepAt: .42 }), overhead(.81, 4.7, 2.15, 'front', '#e9dfc6'), sash(.32, .75, null, 1.1, 1.1, 'right')],
    planting: [shrub(.93, 2, 2.2, 'front', '#6b3a42', 1.6), bush(.9, 1.2, .7, '#4b5f35', 1), bush(.5, 2.6, .8, '#a0404a', 2.6), shrub(.5, 2, 1.1, 'right', '#8a3a5a', 1)],
  }],
  // Blue-grey ranch over a pale brick base, black roof: white shutters, a white door in
  // the recess and a garage gable reaching toward the street.
  [1615782079, {
    parts: [Q(-8.9, 8.8, -9.1, 3.8, 3.15, 6, 'gable', 'u'), Q(.9, 8.8, 0, 9.2, 3.15, 5.4, 'gable', 'v')],
    style: siding('#9aa1a6', '#3a3a40', trim), fit: base(.2, '#cbc4b8', 'brick'), driveway: Q.drive(4.9, 9.2, 5.2),
    add: [wainscot('front', 0, .55, .85, '#cbc4b8'), shuttered(sash(.087, .7, null, .95, 1.2), trim), shuttered(sash(.25, .7, null, .95, 1.2), trim), door(.42, white, .3), stoop(.36, .52, 1.4), overhead(.777, 4.9, 2.15)],
    planting: [bush(.02, .9, .55, '#6a3038', .7), bush(.31, 1, .6, '#6a3038', .7)],
  }],
]);
picture(4798, 'Hillcrest Street', [-1077.25, 2394.68], [], [
  // Rose-beige siding, burgundy shutters, white posts at a deep-set entry.
  [1535904399, { ...plain, wall: 'siding', wallColour: '#cfc0b4', roofColour: '#94796f', trim, shutters: '#5a2f3a', porch: 'recessed' }],
]);

// ================================================= Cherry Street

P = lot(75.44, 1892.04, 4.4811, 238.37, 238.37, 22.25);
picture(4799, 'Cherry Street', [49.2, 1921.32], [
  // Tall white farmhouse, sage-green roof, rubble footing: a narrow two-storey gable
  // to the street and a small columned porch tucked in the corner beside it.
  [929056210, {
    extra: { front: 4.4811 }, parts: [P(-.4, 3.9, -9.1, 8.9, 5.9, 8.9, 'gable', 'v'), P(-4.6, -.3, -5.9, 5.6, 5.7, 7.5, 'hip', 'v')],
    storeys: 2, style: siding('#efefeb', '#8f9a78', trim), fit: inside(P.raise(.45, '#b5ad9c', 'stone')),
    add: [sash(.75, .8, null, .8, 1.75), sash(.75, .7, null, 3.7, 1.3), porch(.02, .48, 2.6, 'shed', 2, { roofRise: .6, eave: 3.05, datum: 238.37, colour: trim, postWidth: .18 }), door(.36, '#d8d2c4', .3), sash(.16, .75, null, .8, 1.6), sash(.22, .75, null, 3.6, 1.35),
      ...[.14, .4, .7].flatMap(u => [sash(u, .8, null, .8, 1.7, 'right'), sash(u, .75, null, 3.6, 1.35, 'right')])],
    planting: [shrub(.45, 1.8, 1.1, 'right', '#5f7a3c', 2)],
  }],
]);
P = lot(76.72, 1953.01, 4.705, 236.674, 236.74, 24);
picture(4800, 'Cherry Street', [49.2, 1921.32], [
  // Red-orange brick offices: a flat-roofed wing under a navy steel mansard, narrow
  // arched dark windows, joined to a steep-gabled brick house with a timber deck.
  [1003012610, {
    kind: 'commercial', from: 'house', maxDistance: 50, parts: [P(-13.5, -2.3, -15.2, 3.65, 4.7, 4.7, 'flat', 'u'), P(-2.3, 13.5, -10.7, 10.8, 4.2, 9, 'hip', 'v'), P(-2.3, 5.6, 4.2, 9.4, 4.2, 7.6, 'gable', 'u'), P(1.2, 7.3, 8, 15.2, 4.2, 7.4, 'gable', 'v')],
    style: { ...brick('#b8674b', '#8d9095', '#3a4150'), wall2: { where: 'gables', material: 'siding', colour: '#3d4552' } }, fit: { ...base(.2), ...shop },
    add: [boards('front', 0, .415, 2.75, 4.6, '#3a4252', 'siding', { vertical: true, projection: .3 }), boards('left', 0, .62, 2.75, 4.6, '#3a4252', 'siding', { vertical: true, projection: .3 }),
      ...[.07, .155, .24].map(u => ({ ...framed(sash(u, .65, null, .6, 1.6), '#26262a'), style: 'arched', archRise: .12, panes: [1, 1] })), { ...man(.34, 'front', '#1f1f22', 1), glazedPanel: .8 },
      ...[.08, .185, .295].map(u => ({ ...framed(sash(u, .65, null, .6, 1.6, 'left'), '#26262a'), style: 'arched', archRise: .12, panes: [1, 1] })), glass('left', .44, 2.6, .6, 1.6, '#26262a', [2, 1]), { ...sash(.72, 1.2, null, .8, 1.9, 'left'), panes: [1, 2] }, sash(.85, .75, null, .8, 1.8, 'left'),
      { ...door(.6, '#3a3230', .4) }, pair(.68, 1.6, .8, 1.8), sash(.88, .9, null, .8, 1.8), porch(.89, .985, 1.6, 'none', 0, { face: 'left', railing: true, stepAt: .7, colour: '#a08c6e', deckColour: '#a89a82' })],
  }],
]);
P = lot(27.21, 1961.54, 1.6077, 237.318, 237.36, 18.75);
Q = lot(21.54, 1930.88, 1.58, 238.412, 238.36, 24.5);
picture(4801, 'Cherry Street', [49.2, 1921.32], [
  // White lap ranch under white standing-seam metal with dark rakes: buff-grey brick
  // below a strip window in the gable, ironwork posts and a wide slate-shuttered bay.
  [934640687, {
    parts: [Q(-6.6, 6.8, -2, 7.4, 2.85, 4.6, 'gable', 'u'), Q(-6.8, -.9, -10.3, -1.8, 2.4, 3.5, 'gable', 'v'), Q(-1, 6.9, 3, 10.3, 2.9, 4.9, 'gable', 'v')],
    style: steelRoof(siding('#efefec', '#e4e5e5', trim)), fit: base(.25, '#b0a594', 'block'), entryWalk: Q.walk(-1.8, 10.5),
    add: [wainscot('front', .44, 1, 1.55, '#b3a995'), pair(.77, 2, 1.7, .6), boards('front', .435, 1, 2.72, 2.86, '#4b4b50', 'plain'), shuttered(triple(.19, 2.6, .55, 1.6), '#4a5560'), door(.375, '#4a5560', .3), porch(.3, .435, 2.2, 'flat', 2, { colour: '#3a3538', postWidth: .22, roofColour: '#e4e5e5', roofRise: .12 }),
      ...[.15, .6].map(u => sash(u, .85, null, 1.1, 1, 'left'))],
    planting: [bush(.62, 2.2, .9, '#c9a83c', 1), bush(.76, 1.8, 1.2, '#4f6f3a', .8), bush(.93, 2.2, .9, '#6a5a9a', 1), bush(.35, 1.8, 1.3, '#54622f', 3.4)],
  }],
], [
  // Blue lap cottage, rust-brown gabled roof, red footing and a white-railed porch.
  [704596658, { ...plain, wall: 'siding', wallColour: '#6289b6', roofColour: '#a5806f', trim, porch: 'full' }, { parts: [P(-4.2, 4.2, -6.7, 6.6, 3.15, 5, 'gable', 'v')] }],
]);
P = lot(23.11, 1913.74, 1.5225, 238.99, 238.97, 23);
Q = lot(24.46, 1894.11, 1.5393, 239.461, 239.51, 22);
picture(4802, 'Cherry Street', [49.2, 1921.32], [
  // Putty-sided duplex under one wide low gable: a second gable on white posts shelters
  // a brown-railed deck with white lattice and a flight of steps to each door.
  [460489422, {
    extra: { front: 1.5225 }, parts: [P(-7.7, 7.7, -9.5, 6.6, 3.2, 6, 'gable', 'v')],
    style: mainPorch(siding('#d3cdbb', '#8d8276', trim)), fit: inside(P.raise(.6, '#c9c3b2', 'block')), entryWalk: P.walk(-1.8, 10.4),
    add: [sash(.12, .95, null, .8, 1.35), door(.29, white, .3), triple(.42, 1.9, .8, 1.2), pair(.6, 1.4, .8, 1.2), door(.7, '#5a4034', .3), sash(.88, .8, null, .8, 1.35),
      porch(.22, .92, 2.8, 'gable', 3, { roofRise: 1.95, eave: 3.1, datum: 238.99, colour: trim, postWidth: .22, railing: true, stepAt: .2, treadWidth: 1.4, skirt: 'lattice', deckColour: '#7a5a42', gableColour: '#e6dcc2' }), stack(P.world(-4, -5), 238.99, 5.6, '#7c7a78', .3, .3)],
    planting: [bush(.9, 2, 1, '#7a3f45', 3.4)],
  }],
  // White clapboard bungalow of two storeys, pale metal roof on braces and a brick
  // flue: a blue-roofed porch on tapered posts and grey-green brick piers.
  [694377302, {
    extra: { front: 1.5393 }, parts: [Q(-5.3, 5.3, -8.6, 6.1, 4.7, 8.3, 'gable', 'v')], storeys: 2,
    style: mainPorch(steelRoof(siding('#efefee', '#c3cfd4', trim))), fit: inside(Q.raise(.5, '#9a948a', 'block')),
    add: [porch(0, 1, 2.5, 'shed', 3, { roofRise: .7, eave: 3, datum: 239.461, roofColour: '#5878a3', colour: '#e6e2d6', postWidth: .4, postBase: { colour: '#8f9684', material: 'brick', width: .7, height: 1, toGrade: true }, railing: true, stepAt: .75, treadWidth: 1.4, skirtColour: '#8f9684' }),
      triple(.25, 2.2, .7, 1.5), door(.55, '#6a4a3a', .3), sash(.82, .9, null, .7, 1.5), { ...pair(.5, 1.5, 3.75, 1.4), gable: true },
      sash(.13, .85, null, .9, 1.4, 'left'), pair(.76, 1.9, .9, 1.5, 'left'), pair(.42, 1.5, 3, 1.1, 'left'), { ...sash(.33, .7, null, 1.3, .8, 'left'), awning: { colour: '#dfe3e2', depth: .7, drop: .4 } }, stack(Q.world(-.6, -1.6), 239.461, 9.2, '#8f4a3c', .5, .5)],
    planting: [shrub(.42, 2.4, 1.7, 'left', '#6f9440', 1.2), shrub(.8, 3, 1.9, 'left', '#5f8238', 1.4), bush(.85, 4, 2, '#7c9a45', 4)],
  }],
]);

// ================================================= Broadway Street

P = lot(937.2, 792.12, 4.7855, 242.11, 242.11, 31.5);
picture(4803, 'Broadway Street', [904.87, 812.08], [
  // Slate-grey ranch, taupe hip roof: broad white-framed windows, a deep shaded porch
  // with a white rail and a white lattice screen at its end.
  [380753559, {
    extra: { front: 4.7855 }, parts: [P(-7, 7.3, -5.6, 5.6, 3.05, 5.3, 'hip', 'u')],
    style: siding('#838d9d', '#a39a92', trim), fit: { ...base(.25, '#7c8492'), roofOutline: [[942.74, 793.78], [938.25, 793.48], [937.85, 799.46], [931.11, 799.01], [932.08, 784.79], [943.3, 785.55]] }, driveway: P.drive(6, 5.6, 5.5),
    add: [triple(.1, 2, .8, 1.5), { ...glass('front', .375, 3.4, .75, 1.55, trim, [4, 1]) }, door(.58, '#4a4c52', .3), pair(.72, 1.7, 1.2, .8), under(.52, .85, 1.6, 2, { railing: [0, .5] }), boards('front', .86, 1, .1, 2.5, '#e4e7e8', 'plain')],
    outline: [[942.74, 793.78], [938.25, 793.48], [937.85, 799.46], [931.11, 799.01], [931.26, 796.87], [932.85, 796.98], [933.17, 792.27], [931.58, 792.15], [932.08, 784.79], [943.3, 785.55]],
  }],
]);

P = lot(932.92, 804.6, 4.7343, 242.312, 242.4, 22.25);
picture(4803, 'Broadway Street', [904.87, 812.08], [
  // Blue-grey shingled cottage, steep grey roof and brick flue: a shingled gable on
  // four white posts over the porch, white storm door.
  [654042644, {
    extra: { front: 4.7343 }, parts: [P(-4.4, 4.4, -5.1, 3.1, 3.15, 6.2, 'gable', 'u')],
    style: mainPorch(siding('#8f979c', '#a39d96', trim)), fit: inside(P.raise(.35, '#b9b4aa', 'block')),
    add: [porch(.03, .75, 2.1, 'gable', 4, { roofRise: 1.55, gableSiding: true, colour: '#e9e9e6', postWidth: .16, deckColour: '#b9b3a8' }), pair(.2, 1.3, .8, 1.3), door(.42, white, .3), sash(.64, .8, null, .8, 1.3), sash(.3, .8, null, .8, 1.35, 'right'), sash(.66, .8, null, .8, 1.35, 'right'), stack(P.world(-.9, -.9), 242.312, 7, '#9a5a45', .5, .5)],
  }],
]);
P = lot(933.81, 823.67, 4.7081, 242.378, 242.29, 17.75);
Q = lot(934.61, 846.09, 4.712, 242.251, 242.37, 17);
picture(4804, 'Broadway Street', [904.87, 812.08], [
  // One mapped outline, two white houses: a low hip-roofed one with a broad picture
  // window, then a cottage with a steep fieldstone entry gable round a white door.
  [936238147, {
    extra: { front: 4.7081 }, parts: [P(-11, -2.9, -5.4, 5.4, 2.9, 4.9, 'hip', 'u'), P(-.7, 7.6, -5.4, 3.6, 3, 5.7, 'gable', 'u'), P(2.7, 5.6, 0, 5.2, 2.75, 5.2, 'gable', 'v')],
    style: siding('#efefec', '#8a8582', trim), fit: inside(P.raise(.3, '#c2c0ba', 'block')), driveway: P.drive(-9, 5.4, 5),
    add: [pair(.06, 1.6, .75, 1.25), door(.18, '#6a5f56', .3), triple(.285, 2.9, .65, 1.35), stoop(.15, .21, 1.2, { concreteColour: '#9a5a4a' }), pair(.588, .95, .8, 1.25),
      boards('front', .623, .754, 0, 2.7, '#8f7d6a', 'stone', { projection: .05 }), { ...door(.69, white, .2), arched: false }, three(.8, 1.5, .8, 1.3)],
    planting: [bush(.3, 1.6, 1.5, '#7a9450', 4), bush(.79, 2, .7, '#6f8a4a', 2.4)],
  }],
], [
  // White clapboard house, sea-green metal cross gables.
  [1041332892, { ...plain, ...steelRoof(siding('#e9e9e4', '#86ad9c', trim)), porch: 'enclosed' },
    { parts: [Q(-5.1, 5.2, -.8, 7.3, 3.1, 5.6, 'gable', 'v'), Q(-5.1, 5.2, -7.3, -.8, 3.1, 5.6, 'gable', 'u')] }],
]);
P = lot(895.68, 839.35, 1.5199, 243.7, 243.51, 14.75);
Q = lot(893.29, 821.76, 1.4376, 243.46, 243.51, 13.5);
picture(4805, 'Broadway Street', [904.87, 812.08], [
  // White wide-shingled cottage, grey roof: a little garage door at the left, black
  // shutters on a triple window behind ironwork porch posts, a gable with one sash.
  [901615403, {
    extra: { front: 1.4376 }, parts: [Q(-6.1, .3, -3.2, 2, 2.95, 4.4, 'hip', 'u'), Q(-.4, 6.1, -3.2, 1.2, 3.1, 5.8, 'gable', 'u'), Q(.5, 6.1, 0, 3.2, 3.05, 5, 'gable', 'v')],
    style: siding('#f0f0ee', '#989490', trim), fit: inside(Q.raise(.45, '#bab7ae', 'block')), driveway: Q.gravel(-4.4, 2),
    add: [overhead(.145, 2, 2), shuttered(three(.345, 1.8, .8, 1.35), '#2e2f33'), { ...door(.49, white, .3), w: .8 }, porch(.28, .54, 1.3, 'flat', 2, { colour: '#2f3033', postWidth: .12, railing: true, stepAt: .1, roofColour: '#e9e9e6', roofRise: .1 }), sash(.79, .95, null, .75, 1.5), sash(.22, .8, null, .8, 1.4, 'right'), sash(.68, .8, null, .8, 1.4, 'right')],
    planting: [bush(.29, 2.6, 1, '#93775a', 2.2)],
  }],
  // Tan vinyl ranch, warm grey roof: a square white louvre in the gable end, brown
  // shutters and railed steps along the front.
  [106867111, {
    extra: { front: 1.5199 }, style: siding('#cdb998', '#a7927f', trim), fit: base(.35, '#b9ae98', 'block'),
    add: [door(.16, white, .3), stoop(.08, .24, 1.3, { railing: [0, 1], colour: '#4a4036' }), sash(.42, .85, null, .9, 1.25), shuttered(sash(.83, .9, null, .8, 1.4), '#5a4a40'), vent(.5, 3.2, 'right', .75, .8, '#efefec'), { kind: 'service-meter', face: 'right', u: .28 }],
  }],
]);

// ================================================= Commercial Street

P = lot(1226.6, 1485.62, 4.739, 240.501, 240.54, 12.75);
picture(4806, 'Commercial Street', [1206.55, 1511.03], [
  // Long low white-sided house, rust-brown roof, dark-framed sashes and a covered
  // porch at the far end behind a rounded shrub.
  [109065102, {
    style: siding('#e9e8e4', '#9b6a58', trim), fit: base(.35, '#c9c7c0', 'block'),
    add: [porch(.02, .26, 1.6, 'flat', 3, { colour: trim, railing: true, roofColour: '#9b6a58', roofRise: .15 }), door(.17, '#5b4a40', .3), pair(.4, 1.5, .8, 1.2), framed(sash(.9, .85, null, .8, 1.3), '#3a3638'), framed(sash(.68, .85, null, 1, 1, 'right'), '#3a3638')],
    planting: [shrub(.5, 4, 2.6, 'front', '#3f5530', 2), shrub(.3, 1.8, 2, 'right', '#4c6636', 1.6)],
  }, 4848],
]);
P = lot(1228.08, 1509.14, 4.726, 240.844, 240.82, 14.5);
picture(4807, 'Commercial Street', [1206.55, 1511.03], [
  // Pale sky-blue house, board-and-batten beyond a lap-sided garage end, grey roof:
  // dark railed steps to the door and a wide white-framed window.
  [428371641, {
    style: siding('#bfd2df', '#a5a2a0', trim), fit: base(.25, '#8d8a86', 'block'), entryWalk: P.walk(-2, 5.4),
    add: [boards('front', .32, 1, 0, 2.3, '#bfd2df', 'siding', { vertical: true }), door(.39, '#4a4540', .3), stoop(.33, .5, 1.4, { railing: [0, 1], colour: '#2f3033' }), pair(.6, 1.4, .95, 1.05), { ...three(.83, 2.3, .95, 1.05) }],
    planting: [shrub(.99, 1.8, 2, 'front', '#4d6a35', .2)],
  }, 4806],
], [
  // White outbuilding across the lawn, low roof, one dark sash.
  [53298051, { ...plain, wall: 'siding', wallColour: '#e6e6e4', roofColour: '#b5b2ae', trim }],
]);
P = lot(1187.91, 1533.59, 1.4354, 240.42, 240.26, 18.5);
Q = lot(1190, 1518.12, 1.584, 240.33, 240.2, 16.5);
picture(4808, 'Commercial Street', [1206.55, 1511.03], [
  // Pale grey house under a steep dark hipped roof with a concrete flue: charcoal
  // casings, an open deck on block piers and a gable on the south side.
  [666756532, {
    extra: { front: 1.4354 }, parts: [P(-4.2, 4.2, -7.4, 7.4, 3.1, 6.9, 'hip', 'v'), P(0, 4.25, -3.6, 1.8, 3.05, 5.6, 'gable', 'u')],
    style: siding('#cbccce', '#888279', trim), fit: base(.6, '#8f8c88', 'block'),
    add: [framed(sash(.22, .85, null, .6, 1.6), '#4a4a4e'), { ...door(.48, '#3f4347', .3), trim: '#4a4a4e' }, framed(sash(.78, .85, null, .6, 1.6), '#4a4a4e'), porch(.12, .95, 2, 'none', 0, { deckColour: '#b7b1a6', skirtColour: '#9a958c', stepAt: .1 }), sash(.13, .8, null, .7, 1.5, 'right'), man(.62, 'right', '#7a7672'), stack(P.world(0, 0), 240.42, 7.7, '#b5afa6', .7, .7)],
  }],
  // Putty wide-lap cottage, brown shingles, sashes cased in dark green: a little
  // bargeboarded gable on timber posts at the head of a railed ramp.
  [462064427, {
    parts: [Q(-6.4, 6.4, -4.2, 4.2, 2.8, 4.6, 'gable', 'u')], style: siding('#dbd5c6', '#8a7b74', trim), fit: base(.35, '#a9a398', 'block'), entryWalk: Q.walk(.3, 6.2),
    add: [framed(sash(.14, 1, null, .8, 1.3), '#2f463c'), door(.525, '#4a3830', .3), porch(.42, .64, 1.4, 'gable', 2, { roofRise: .8, gableSiding: true, colour: '#b3a58c', postWidth: .14, railing: true, stepAt: .5, treadWidth: 1.4 }), framed(sash(.8, 1, null, .8, 1.3), '#2f463c'),
      fence([Q.world(-6.5, 3.6), Q.world(-10.4, 4.2)], 1.9, '#dcd8cc', 'panel')],
    planting: [bush(.72, 1.2, .5, '#5f7a3a', .7), bush(.92, 1.8, .5, '#5f7a3a', .7), bush(.14, 1.6, .4, '#a8553a', .8)],
  }],
]);
P = lot(1190.45, 1492.89, 1.7786, 240.51, 240.41, 16.5);
picture(4809, 'Commercial Street', [1206.55, 1511.03], [
  // White lap cottage, sea-green metal roof, dark green trim: a canted window under a
  // brown hood in the gable, a glazed entry room and a brown-roofed garage alongside.
  [647212582, {
    extra: { front: 1.7786 }, parts: [P(-7.5, -3.1, -3, 3, 2.6, 3.9, 'gable', 'v', { roofColour: '#8d7468' }), P(-3.1, 7.5, -3, 2, 3, 5.2, 'gable', 'u'), P(3.8, 7.5, -1, 3, 3.05, 5.5, 'gable', 'v')],
    style: steelRoof(siding('#efefec', '#8fb0a0', trim)), fit: inside(P.raise(.35, '#3d4f4a', 'block')), driveway: P.drive(-5.2, 3, 4.5),
    add: [overhead(.15, 2.5, 2, 'front', '#e4e4e0'), sash(.35, 1, null, .95, 1), pair(.5, 1.7, .85, 1.15), door(.65, '#2f4a40', .3), stoop(.6, .7, 1), { ...framed(three(.87, 1.9, .55, 1.55), '#2f4a40'), awning: { colour: '#8d7468', depth: .8, drop: .55 } }, framed(sash(.5, .8, null, 1, .8, 'left'), '#3d4f4a')],
  }, 4908],
]);

// ================================================= Bryan Street at Monroe

picture(4810, 'Bryan Street', [-150.14, 1263.17], [], [
  // White clapboard, gable end behind the maples.
  [973, { ...plain, wall: 'siding', wallColour: '#e2e2dc', trim, porch: 'full' }],
]);
picture(4811, 'Bryan Street', [-150.14, 1263.17], [], [
  // Low dark brown brick ranch under the trees, grey-brown hip roof.
  [459750208, { ...plain, wall: 'brick', wallColour: '#7d5444', roofColour: '#8a807a', trim }, null, 4590],
]);
P = lot(-168.47, 1282.65, 6.264, 239.78, 239.82, 14);
picture(4812, 'Bryan Street', [-150.14, 1263.17], [
  // Red-brown brick duplex, brown hip roof: white doors either side of two white garage
  // doors, sage siding on the end wall.
  [928629442, {
    style: brick('#8f5a4a', '#7f7672', trim), fit: base(.25), driveway: P.drive(0, 4.8, 7),
    add: [pair(.085, 1.4, .85, 1.25), pair(.26, 1.4, .85, 1.25), door(.335, white, .3), overhead(.43, 2.7, 2.1), overhead(.57, 2.7, 2.1), door(.665, white, .3), pair(.74, 1.4, .85, 1.25), pair(.915, 1.4, .85, 1.25), boards('left', 0, 1, -.05, 2.9, '#a3a698')],
  }],
], [
  // White storey-and-a-half gable end, grey roof.
  [186662066, { ...plain, wall: 'siding', wallColour: '#e6e6e0', roofColour: '#6f6a68', trim, porch: 'full' }],
]);

P = lot(-171.32, 1243.39, 3.0132, 239.35, 239.35, 18.5);
Q = lot(-156.2, 1237.95, 1.56, 239.276, 239.29, 14.25);
picture(4813, 'Bryan Street', [-150.14, 1263.17], [
  // White lap cottage, charcoal roof, dark shutters: a shaded garage bay at the left
  // and clipped evergreens either side of a dark door.
  [516118661, {
    extra: { front: 3.0132 }, parts: [P(-6.5, 6.2, -2.1, 4.8, 2.85, 4.6, 'gable', 'u'), P(-.7, 6.2, -4.8, -2, 2.8, 3.8, 'gable', 'u')],
    style: siding('#e6e4dc', '#4b4d54', trim), fit: base(.3, '#c9c6bd', 'block'), driveway: P.drive(-5, 4.8, 3.2),
    add: [overhead(.12, 2.5, 2.05, 'front', '#8f8c84'), shuttered(pair(.375, 1.6, .8, 1.3), '#3a3336'), door(.51, '#3d2f2f', .3), shuttered(sash(.665, .85, null, .8, 1.3), '#3a3336'), shuttered(sash(.9, .85, null, .8, 1.3), '#3a3336'), sash(.2, .8, null, .8, 1.3, 'right')],
    planting: [bush(.6, 1.5, 1.1, '#7d8a45', 1), bush(.72, 2.2, .8, '#5a3a3c', 1), bush(.86, 1.6, .8, '#6a6b45', 1)],
  }],
  // White wide-lap house end-on to Bryan Street, a pair and a small sheltered door in
  // the gable, big dark yews at the corners.
  [977, {
    style: siding('#e6e4da', '#9b9a98', trim), fit: base(.35, '#c4c1b8', 'block'),
    add: [pair(.31, 1.7, 1, 1.15, 'left'), { ...door(.68, '#4a3f3e', .3), face: 'left' }, stoop(.6, .78, 1.2, { face: 'left' }), sash(.2, .85, null, .9, 1.25), door(.45, white, .3), pair(.7, 1.6, .9, 1.25)],
    planting: [shrub(.03, 2.2, 2, 'left', '#36482c', 1), shrub(.48, 1.9, 1.5, 'left', '#36482c', 1)],
  }],
]);

// ================================================= Virginia Avenue

P = lot(-1183.64, 2209, -1.6567, 217.768, 217.81, 18.5);
Q = lot(-1178.08, 2232.62, -1.678, 217.682, 217.7, 18.75);
picture(4816, 'Virginia Avenue', [-1199.47, 2247.46], [
  // Cream vinyl split-foyer over red-brown brick, taupe roof: a tall brick entry with an
  // octagon light, dark railed deck, two white garage doors in the lower level.
  [1607549934, {
    extra: { front: -1.678 }, parts: [Q(-7.5, 7.4, -5.1, 5.2, 4.35, 6.4, 'gable', 'u')],
    style: siding('#e9e7da', '#8f857c', trim), fit: base(1.15, '#7d5346', 'brick'), driveway: Q.drive(3.6, 5.2, 6.5),
    add: [shuttered(three(.185, 2.3, .85, 1.55), '#3a3638'), boards('front', .39, .53, -.1, 3.1, '#7d5346', 'brick'), door(.47, '#2d2a2c', .2), { ...vent(.45, 2.35, 'front', .6, .6, '#e9e7da') }, shuttered(sash(.635, .85, null, 1.2, 1.15), '#3a3638'), shuttered(sash(.87, .85, null, 1.2, 1.15), '#3a3638'), overhead(.67, 2.7, 2.1), overhead(.885, 2.7, 2.1),
      porch(.24, .52, 1.8, 'none', 0, { railing: true, stepAt: .1, colour: '#2f2d2e', deckColour: '#4a4646', skirtColour: '#7d5346' })],
    planting: [bush(.08, 2.2, .8, '#b07a4a', 1)],
  }],
  // Pale sage ranch, stone-grey hip roof: columns at a recessed entry, a white panelled
  // door with a row of lights, dark shutters.
  [1729096128, {
    extra: { front: -1.6567 }, style: siding('#d5d9ca', '#a8a49a', trim), fit: base(.25), driveway: P.drive(7, 5.2, 5.2),
    add: [shuttered(pair(.07, 1.6, .8, 1.25), '#33363a'), shuttered(pair(.2, 1.6, .8, 1.25), '#33363a'), door(.52, white, .3), under(.42, .62, 1.4, 2, { colour: trim, postWidth: .25 }), overhead(.84, 4.8, 2.15)],
    planting: [bush(.94, 2.2, 1.6, '#cbb48e', 1), bush(.3, 4, .6, '#7a8a4f', 1)],
  }],
]);
P = lot(-1173.57, 2256.11, -1.785, 217.249, 217.46, 18.25);
Q = lot(-1169.78, 2278.03, -1.7321, 217.041, 217.41, 17.25);
picture(4817, 'Virginia Avenue', [-1199.47, 2247.46], [
  // Slate-blue vinyl raised ranch, grey hip roof: darker shutters, a white storm door on
  // a dark railed deck, clipped hedge and two white garage doors below the right end.
  [1570875101, {
    parts: [P(-8.2, 8.1, -5.2, 5.2, 4.35, 6.7, 'hip', 'u')], style: siding('#949bab', '#90919a', trim), fit: base(.35, '#b9bbbd', 'block'), driveway: P.drive(4.6, 5.2, 6),
    add: [shuttered(triple(.215, 2.1, 1.75, 1.4), '#4b505c'), door(.447, white, .3), shuttered(sash(.635, .9, null, 1.95, 1.2), '#4b505c'), shuttered(sash(.89, .9, null, 1.95, 1.2), '#4b505c'), overhead(.69, 2.5, 2.05), overhead(.875, 2.5, 2.05),
      porch(.38, .58, 1.8, 'none', 0, { railing: true, stepAt: .5, treadWidth: 1.4, colour: '#34343a', deckColour: '#a39a8c' })],
    planting: [bush(.14, 2.6, 1.3, '#3f5a30', 1), bush(.29, 2.8, 1.3, '#3f5a30', 1)],
  }],
  // White vinyl split-foyer, light grey roof with a small front gable on a white
  // column, dark shutters, beige garage door.
  [1728154748, {
    extra: { front: -1.7321 }, parts: [Q(-7.6, 7.5, -5.2, 4.6, 4.4, 6.6, 'gable', 'u'), Q(.2, 7.5, 0, 5.2, 4.4, 6, 'gable', 'v')],
    style: siding('#eeeeea', '#a9a8a6', trim), fit: base(.95, '#d5d6d2', 'block'), driveway: Q.drive(4.4, 5.2, 5),
    add: [shuttered(triple(.235, 1.8, 1.05, 1.4), '#55575c'), door(.4, '#5a5450', .3), shuttered(sash(.66, .85, null, 1.2, 1.2), '#55575c'), shuttered(sash(.88, .85, null, 1.2, 1.2), '#55575c'), overhead(.78, 2.8, 2.1, 'front', '#cdbfa8'), porch(.34, .62, 1.6, 'none', 0, { railing: true, stepAt: .2, colour: trim, deckColour: '#c4bfb3' })],
  }],
]);
P = lot(-1218.55, 2255.01, 1.356, 215.558, 216.23, 19.25);
picture(4818, 'Virginia Avenue', [-1199.47, 2247.46], [
  // Blush-cream vinyl ranch over dark brown brick, burgundy shutters: a storm door on a
  // white-railed stoop, garage gable reaching forward with one wide white door.
  [1653151081, {
    style: siding('#e4d8c7', '#9c948a', trim), fit: base(.25, '#66504a', 'brick'), driveway: P.drive(4.9, 8.9, 6),
    add: [wainscot('front', 0, .55, .85, '#66504a'), wainscot('front', .575, .625, .85, '#66504a'), shuttered(sash(.135, .95, null, .95, 1.3), '#6a3a3c'), shuttered(sash(.305, .95, null, .95, 1.3), '#6a3a3c'), door(.487, white, .3), stoop(.42, .55, 1.3, { railing: [0, .4], colour: trim }), overhead(.795, 4.8, 2.15)],
    planting: [bush(.24, 2.2, 1.4, '#55613f', 1), bush(.545, 1.8, .8, '#b79a6e', 2)],
  }],
]);
picture(4819, 'Virginia Avenue', [-1199.47, 2247.46], [], [
  // White-walled house deep under the trees.
  [1664067710, { ...plain, wall: 'siding', wallColour: '#e9e9e6', trim }],
]);

// ================================================= Fairlane Drive

P = lot(-2331.64, 1677.47, -2.416, 222.35, 222.35, 18.75);
picture(4820, 'Fairlane Drive', [-2338.18, 1705.66], [
  // Long off-white ranch, brown-grey hip roof: a wide garage door at the left, picture
  // window over a patio, deep entry recess, two boxed sashes above red mulch.
  [1894593612, {
    parts: [P(-11.5, 11.5, -4.9, 4.9, 3.3, 5.4, 'hip', 'u')], style: siding('#ece8dd', '#8f8379', trim), fit: base(.3, '#b9b5ab', 'block'), driveway: P.drive(-8.2, 4.9, 6),
    add: [overhead(.145, 4.9, 2.2), triple(.425, 2.2, .75, 1.5), door(.57, '#cfc8b8', .3), boards('front', .515, .625, 0, 2.6, '#b7b2a6', 'siding', { vertical: true }), sash(.715, 1.2, null, .75, 1.45), sash(.9, 1.2, null, .75, 1.45), stoop(.36, .62, 2.2, { concreteColour: '#b5b1a8' }), sash(.35, .85, null, .95, 1.25, 'right'), sash(.7, .85, null, .95, 1.25, 'right')],
    planting: [bush(.8, 1.9, 1.4, '#6f7a45', 1), bush(.88, 1.9, 1.4, '#a86a45', 1)],
  }],
], [
  // Low ranch behind the trees, weathered upright boards and a pale grey roof.
  [1977987118, { ...plain, wall: 'siding', wallColour: '#b0aa9c', roofColour: '#a9a8a6', trim, porch: 'recessed' }],
]);
P = lot(-2308.26, 1696.31, -2.3978, 221.91, 221.91, 20.5);
picture(4821, 'Fairlane Drive', [-2338.18, 1705.66], [
  // Taupe-sided ranch over warm red brick, brown roof and brick stack: ribbon sashes,
  // white-railed entry, and a garage gable with a round white louvre.
  [1880287792, {
    parts: [P(-9.9, 9.9, -6, 4.9, 3.35, 5.9, 'gable', 'u'), P(3.7, 9.9, 0, 6, 3.35, 5.5, 'gable', 'v')],
    style: siding('#998e80', '#8a766a', trim), fit: base(.3, '#a5583f', 'brick'), driveway: P.drive(7.4, 6, 5),
    add: [wainscot('front', 0, .4, 1.35, '#ab6048'), pair(.07, 2.1, 1.5, .9), pair(.31, 2.1, 1.5, .9), sash(.46, .8, null, 1.35, .9), door(.57, '#5d5046', .3), porch(.44, .62, 1.3, 'none', 0, { railing: [.1, .6], colour: trim, deckColour: '#b9b4a8' }), overhead(.865, 4.6, 2.15), vent(.845, 3.55, 'front', .7, .7, '#f0f0ec'), stack(P.world(-.6, 0), 221.91, 6.8, '#a5583f', 1.3, .7)],
    planting: [bush(.18, 2.8, 2, '#7fa53a', 1.4), bush(.37, 1.8, 1.1, '#8a8a4a', 1.2)],
  }],
]);
P = lot(-2340.06, 1741.74, 1.5584, 221.76, 221.76, 17.5);
picture(4822, 'Fairlane Drive', [-2338.18, 1705.66], [
  // Long brown-red brick ranch seen end-on: broad white rake boards, slate-blue
  // shutters and a brick stack on a pale tan roof.
  [1875271964, {
    extra: { front: 1.5584 }, parts: [P(-15.8, 15.8, -4.8, 4.9, 3.2, 6.1, 'gable', 'u')],
    style: brick('#94644f', '#a59a90', trim), fit: base(.25), driveway: P.drive(-9, 4.9, 5),
    add: [shuttered(sash(.47, .95, null, .85, 1.35, 'right'), '#4a5a72'), overhead(.23, 4.9, 2.15), door(.52, white, .3), pair(.4, 1.8, .85, 1.35), pair(.66, 1.8, .85, 1.35), sash(.86, .95, null, .85, 1.35), stack(P.world(4, .4), 221.76, 6.9, '#94644f', 1, .7)],
  }],
]);
P = lot(-2361.45, 1710.84, .7256, 224.04, 224.04, 17.5);
picture(4823, 'Fairlane Drive', [-2338.18, 1705.66], [
  // Orange-red brick ranch, brown-grey hip roof, black shutters: two white garage doors
  // at the right end, a columnar evergreen and orange barberries in the bed.
  [1864301045, {
    parts: [P(-12.4, 12.3, -5.3, 5.3, 3, 4.9, 'hip', 'u')], style: brick('#ac6650', '#80766d', trim), fit: base(.25), driveway: P.drive(9.2, 5.3, 6),
    add: [shuttered(triple(.2, 1.8, .85, 1.3), '#2e2f33'), shuttered(pair(.41, 1.5, .85, 1.3), '#2e2f33'), door(.52, white, .3), stoop(.47, .56, 1.4), shuttered(three(.64, 2.4, .7, 1.45), '#2e2f33'), overhead(.8, 2.6, 2.15), overhead(.925, 2.6, 2.15)],
    planting: [shrub(.085, 1.5, 2.3, 'front', '#3f5a34', 1.2), bush(.02, 2.4, .9, '#c98a45', 1.4), bush(.66, 3, .7, '#4b5a38', 1), bush(.33, 1.8, .8, '#8a5a4a', 1)],
  }],
], [
  // Pale sage siding round a dark brick front, rosy brown hip roof and stack.
  [1814592236, { ...plain, wall: 'siding', wallColour: '#d8ddd2', roofColour: '#a58a7c', roof: 'hip', trim, chimney: 'brick', porch: 'recessed' }],
]);

// ================================================= Saint Louis Avenue

P = lot(1551.05, 1662.61, -1.5728, 232.47, 232.47, 16.5);
picture(4824, 'Saint Louis Avenue', [1529.82, 1631.76], [
  // Tan ribbed-steel garage, white roof, barn-red trim and wainscot, two white doors.
  [2419028337, {
    kind: 'garage', from: 'house', parts: [P(-4.5, 4.5, -3.8, 3.8, 2.65, 3.8, 'gable', 'u')], style: { ...steelRoof(siding('#cfc8ba', '#dedbd4', '#8c3a33')), wall: 'metal' }, fit: { ...base(.08), ...shop }, driveway: P.gravel(.4, 3.8, 6),
    add: [boards('front', 0, 1, 0, .65, '#9c3b33', 'metal'), boards('left', 0, 1, 0, .65, '#9c3b33', 'metal'), framed(sash(.105, .9, null, 1.1, .7), trim), overhead(.33, 2.4, 2.1), overhead(.72, 2.4, 2.1)],
  }],
]);
P = lot(1510.47, 1652.93, 1.5688, 234.19, 234.19, 19.75);
picture(4825, 'Saint Louis Avenue', [1529.82, 1631.76], [
  // Taupe vinyl house end-on to the avenue, sage metal roof, slate shutters: a lower
  // wing at the left and a wooden stair to the side door.
  [2291223670, {
    parts: [P(-1.7, 5.6, -8.7, 8.7, 3.05, 4.5, 'gable', 'v'), P(-5.8, -1.6, 1.8, 8.6, 2.85, 3.6, 'hip', 'v')],
    style: steelRoof(siding('#b8b0a4', '#a9b5a8', trim)), fit: inside(P.raise(.45, '#7a6a62', 'block')),
    add: [sash(.24, .8, null, .95, 1), shuttered(sash(.56, .85, null, .85, 1.15), '#7a848c'), shuttered(sash(.82, .85, null, .85, 1.15), '#7a848c'), shuttered(sash(.18, .85, null, .95, 1.1, 'right'), '#7a848c'), { ...door(.36, white, .3), face: 'right' }, stoop(.33, .46, 1.5, { face: 'right', railing: [.4, 1], colour: '#7a6a5a', skirt: 'lattice' }), shuttered(sash(.585, .85, null, .95, 1.1, 'right'), '#7a848c'), shuttered(sash(.845, .85, null, .95, 1.1, 'right'), '#7a848c')],
    planting: [bush(.12, 2.6, 1.4, '#6f7a3f', 1.2), bush(.6, 3.4, 1.1, '#8a8a45', 1.4), bush(.97, 2.2, 1.3, '#93b05c', 2.4)],
  }],
]);
P = lot(1511.14, 1620.65, 1.546, 234.39, 234.39, 19);
picture(4826, 'Saint Louis Avenue', [1529.82, 1631.76], [
  // Weathered white board garage, curling grey shingles: one white door shut, the
  // other bay standing open and dark.
  [2345426142, {
    kind: 'garage', from: 'house', parts: [P(-3.9, 3.9, -3.9, 3.9, 2.4, 3.8, 'gable', 'v')], style: { ...siding('#e9e8e3', '#8f8b84', trim), condition: 'worn' }, fit: { ...base(.1, '#77736e'), ...shop }, driveway: P.gravel(.3, 3.9, 6),
    add: [overhead(.24, 2.6, 2.05), overhead(.68, 2.5, 2.05, 'front', '#2b2927')],
  }],
]);

P = lot(1511.57, 1607.13, 1.546, 234.59, 234.59, 18.25);
picture(4826, 'Saint Louis Avenue', [1529.82, 1631.76], [
  // White clapboard cottage on dark block, green shingles and a tin flue: honey-timber
  // porch rail across the front, wooden steps at its middle.
  [2232426571, {
    parts: [P(-6.7, 6.7, -5.4, 2.7, 3.7, 6, 'gable', 'u')], style: mainPorch(siding('#ecebe6', '#71806c', trim)), fit: inside(P.raise(.75, '#5d5a57', 'block')),
    add: [porch(0, .56, 2.4, 'shed', 3, { roofRise: .7, railing: true, stepAt: .52, postWidth: .12, colour: '#c0946a', deckColour: '#a5835f' }), door(.4, white, .3), sash(.17, .85, null, .75, 1.35), pair(.76, 1.5, .8, 1.3), pair(.42, 1.6, .7, 1.4, 'left'), stack(P.world(-1.6, .4), 234.59, 6.4, '#8d8f90', .22, .22, 'metal')],
  }],
]);

// ================================================= Easton Street

P = lot(622.28, 911.39, 4.705, 243, 243, 26.5);
Q = lot(620.81, 936.93, 4.705, 243.244, 243.15, 24.75);
S = lot(618.13, 951.72, 4.705, 243.624, 243.6, 22);
picture(4827, 'Easton Street', [592.55, 939.63], [
  // Long low duplex of pale sage upright boards under a white metal roof, its end
  // carried forward over an open carport on slim posts.
  [469334404, {
    parts: [P(-1.3, 4.5, -4.2, 13.2, 2.6, 3.5, 'gable', 'v'), P(-4.6, 4.5, -13.3, -4.2, 2.6, 3.7, 'gable', 'v')], style: steelRoof({ ...siding('#ccd3cb', '#eceeee', trim), wall: 'wood' }), fit: base(.15), driveway: P.gravel(3.6, 15, 5),
    add: [carport('front', .36, .995, 3.6, 3, { eave: 2.55, datum: 243, roof: 'shed', roofRise: .3, colour: '#c5ccc4' }), pair(.68, 1.3, .9, 1.1), man(.2), { ...door(.05, white, .3), face: 'right' }, pair(.12, 1.5, .9, 1.1, 'right'), sash(.34, .9, null, .95, 1.05, 'right'), { ...door(.53, white, .3), face: 'right' }, pair(.62, 1.8, .9, 1.1, 'right'), sash(.86, .9, null, .95, 1.05, 'right')],
    planting: [shrub(.4, 2.6, 1, 'right', '#7f7a45'), shrub(.89, 2.6, 1, 'right', '#7f6a45')],
  }, 4897],
  // Its twin nearer the corner: a wide low gable on sage posts, one white door and a
  // big yew in front.
  [424411030, {
    parts: [Q(-4.4, 4.3, -13.8, 13.8, 2.45, 3.6, 'gable', 'v')], style: mainPorch({ ...siding('#ccd3cb', '#d9dbd8', '#b4bdb8'), wall: 'wood' }), fit: inside(Q.raise(.15)), driveway: Q.gravel(-3, 13.8, 3.4),
    add: [under(0, 1, 1.8, 3, { eave: 2.45, datum: 243.244, colour: '#b4bdb8', postWidth: .16 }), man(.84), pair(.45, 1.6, .9, 1.2), pair(.3, 1.4, .95, 1, 'left'), pair(.7, 1.4, .95, 1, 'left')],
    planting: [bush(.42, 4.2, 2.4, '#33502c', 2.2)],
  }, 4828],
]);
picture(4828, 'Easton Street', [592.55, 939.63], [
  // Cream vinyl ranch, tan-brown roof and blue-grey eaves: garage at the left, white-
  // railed porch under the middle gable, a forward wing with slate shutters.
  [1030749369, {
    style: siding('#f0e0b2', '#a58e7e', '#a9b3bc'), fit: base(.3, '#c4bfb0', 'block'), driveway: S.drive(-5.3, 4.6, 4.4),
    add: [overhead(.135, 2.7, 2.1, 'front', '#efe8cf'), shuttered(sash(.32, .85, null, .95, 1.15), '#4f5a68'), shuttered(sash(.42, .85, null, .95, 1.15), '#4f5a68'), door(.52, white, .3), porch(.27, .57, 1.5, 'none', 2, { railing: true, colour: trim, postWidth: .12 }),
      shuttered(three(.78, 2.4, .75, 1.5), '#4f5a68'), shuttered(pair(.87, 1.5, .75, 1.5, 'left'), '#4f5a68'), pair(.45, 1.4, .95, 1.1, 'left')],
    planting: [bush(.6, 2.2, 1, '#8aa05a', 1.6)],
  }],
]);
P = lot(561.27, 933.68, 4.712, 241.71, 241.73, 16.25);
picture(4829, 'Easton Street', [592.55, 939.63], [
  // White lap house seen from behind: charcoal hip roof, dark brown window casings, a
  // brown side door at the end.
  [11027, {
    style: siding('#eeece4', '#75767c', trim), fit: base(.25),
    add: [framed(sash(.18, .9, null, .8, 1.35, 'back'), '#4f3f38'), { ...door(.335, white, .3), face: 'back' }, framed(pair(.47, 1.4, 1.2, .95, 'back'), '#4f3f38'), framed(pair(.625, 1.7, .9, 1.35, 'back'), '#4f3f38'), { ...door(.91, '#6d4a3c', .3), face: 'back' }, stoop(.3, .38, 1.1, { face: 'back' }),
      door(.45, white, .3), framed(pair(.2, 1.6, .9, 1.3), '#4f3f38'), framed(pair(.7, 1.8, .9, 1.3), '#4f3f38')],
  }, 4830],
], [
  // Deep slate-blue boards at the back, sun-bleached tan roof.
  [11028, { ...plain, wall: 'siding', wallColour: '#5a6872', roofColour: '#b8ada3', trim }],
]);
P = lot(560.84, 915.47, 4.712, 241.14, 241.14, 16);
picture(4830, 'Easton Street', [592.55, 939.63], [
  // White cottage from behind, silver roof: black-and-white tin awnings on every
  // sash, a lower wing at the far end.
  [11026, {
    parts: [P(-3.3, 6.5, -4.7, 4.7, 3.2, 5.2, 'gable', 'u'), P(-6.5, -3.3, -4.7, 1.1, 2.7, 3.9, 'gable', 'u')], style: siding('#f0f0ec', '#c6c9cc', trim), fit: base(.25),
    add: [...[sash(.1, .95, null, .8, 1.25, 'back'), sash(.24, .9, null, 1.15, .9, 'back'), pair(.46, 1.8, 1.1, .95, 'back'), sash(.42, .9, null, .8, 1.35, 'right'), sash(.72, .9, null, .8, 1.35, 'right')].map(w => ({ ...w, awning: { colour: '#4b4f55' } })), { ...door(.63, white, .3), face: 'back' },
      door(.55, white, .3), pair(.75, 1.7, .9, 1.3), pair(.4, 1.5, .9, 1.3)],
  }],
]);

// ================================================= 15th Street at Easton Street and Hickory Drive

P = lot(653.95, 706.84, 3.081, 245.47, 245.47, 18.75);
Q = lot(680.48, 705.8, 3.126, 245.516, 245.55, 19.5);
picture(4831, '15th Street', [640.64, 726.79], [
  // Grey lap ranch, silver-grey roof, charcoal shutters: diamond panes in the white
  // door and one pair, a wide white garage door at the right.
  [229595568, {
    extra: { front: 3.081 }, parts: sections(1.5127, 245.69, [653.95, 706.71, 22.28, 10.08, 2.62, 4.16]),
    style: siding('#bcc0c6', '#a9a8a3', trim), fit: base(.3), driveway: P.drive(6.8, 4.9, 6),
    add: [shuttered(triple(.145, 2, .85, 1.35), '#4a4b50'), door(.262, white, .3), stoop(.23, .3, 1.2), shuttered(pair(.375, 1, 1.15, .95), '#4a4b50'), shuttered(three(.52, 2, .95, 1.1), '#4a4b50'), overhead(.77, 5, 2.15)],
    planting: [shrub(.03, 2.4, 3.4, 'front', '#3f5a34', 1), bush(.1, 2, .9, '#8aa04a', 1), bush(.2, 1.8, .7, '#7a9450', 1)],
  }],
  // Grey-sage upright boards, rosy brown hip roof: garage at the left, plum-red boards
  // by the recessed entry.
  [918878542, {
    parts: [Q(-12, -2.9, -6.3, 6.1, 3, 4.9, 'hip', 'v'), Q(-3.2, 12, -6.2, 5.9, 3, 5, 'hip', 'u')], style: { ...siding('#aeb2ab', '#a37e74', trim), wall: 'wood' }, fit: base(.25), driveway: Q.drive(-7.4, 6, 5.2),
    add: [overhead(.19, 4.8, 2.15), boards('front', .315, .37, 0, 2.6, '#8c5560', 'siding', { vertical: true }), door(.45, '#8c5560', .3), sash(.56, .9, null, .9, 1.3), pair(.72, 1.8, .9, 1.3), pair(.9, 1.6, .9, 1.3), sash(.75, .9, null, 1.2, 1, 'left')],
  }, 4789],
]);
P = lot(671.27, 749.14, 6.2144, 245.8, 245.75, 17);
picture(4832, '15th Street', [640.64, 726.79], [
  // Buff ledgestone ranch, blue-grey roof, plain white gable ends over a tall pale
  // foundation with cellar lights.
  [545538533, {
    extra: { front: 6.2144 }, parts: [P(-11.4, 11.4, -5.3, 5.3, 3.4, 5.4, 'gable', 'u')], style: { ...brick('#cbbfa8', '#9ea2a8', trim), wall: 'stone', wall2: { where: 'gables', material: 'siding', colour: '#efeee8' } }, fit: P.raise(.7, '#d3cfc2'),
    add: [sash(.37, .9, null, .85, 1.25, 'right'), sash(.68, .9, null, .85, 1.25, 'right'), door(.46, '#6a5a4e', .3), stoop(.42, .52, 1.6), pair(.24, 1.6, .85, 1.25), triple(.6, 2.2, .75, 1.4), pair(.84, 1.6, .85, 1.25)],
  }],
]);
P = lot(640.61, 749.08, 6.267, 244.328, 244.42, 16.5);
picture(4833, '15th Street', [640.64, 726.79], [
  // Greige vinyl ranch, taupe hip roof, burgundy shutters: wide garage at the left,
  // white storm door on a railed step, clipped shrubs in a gravel bed.
  [948825863, {
    style: siding('#d6cfc3', '#8d827a', trim), fit: base(.25, '#bdb8ad'), driveway: P.drive(-7.4, 5, 5.6),
    add: [overhead(.16, 5, 2.2), shuttered(pair(.411, 1.6, 1.3, .9), '#6a2f38'), door(.521, white, .3), stoop(.475, .575, 1.3, { railing: [0, .3], colour: trim }), shuttered(three(.66, 2.7, .95, 1.3), '#6a2f38'), shuttered(pair(.875, 1.6, 1.3, .9), '#6a2f38')],
    planting: [bush(.78, 1.2, .9, '#4f8a3a', .8), bush(.87, .8, .7, '#4f8a3a', .8), bush(.955, .7, .6, '#4f8a3a', .8)],
  }],
]);
P = lot(613.25, 752.58, 4.705, 243.316, 243.31, 18.75);
picture(4834, '15th Street', [640.64, 726.79], [
  // Long dark brown brick ranch, taupe hip roof: black shutters along the street side,
  // groups of tall lights in the recess behind a brick planter wall.
  [1022040766, {
    style: brick('#745649', '#8f8177', '#8a7a6c'), fit: base(.2), driveway: P.drive(-3, 13.4, 5),
    add: [shuttered(sash(.06, .95, null, .85, 1.35, 'left'), '#2b2a2c'), shuttered(sash(.18, .95, null, .85, 1.35, 'left'), '#2b2a2c'), three(.275, 1.9, .75, 1.5, 'left'), three(.41, 2.2, .75, 1.5, 'left'), { ...door(.5, '#4a3a34', .3), face: 'left' }, pair(.6, 1.7, .75, 1.5, 'left'), pair(.85, 1.7, .85, 1.35, 'left'), sash(.35, .8, null, 1.2, 1, 'back'), sash(.6, .8, null, 1.2, 1, 'back'),
      overhead(.3, 5, 2.15), pair(.66, 1.7, .85, 1.35)],
    planting: [shrub(.12, 2.4, .9, 'left', '#4f7a3a', .9), shrub(.27, 2.4, .9, 'left', '#4f7a3a', .9), shrub(.62, 2.4, 1.1, 'left', '#8aa04a', 1.4)],
  }],
]);
P = lot(609.54, 702.36, 1.566, 244.48, 244.31, 15.5);
picture(4835, '15th Street', [640.64, 726.79], [
  // Blue-grey lap ranch, apricot-brown hip roof: roofed porch at the middle on grey
  // posts, two white garage doors with a strip of lights.
  [425385153, {
    style: siding('#a9b9c4', '#c18c6e', trim), fit: { ...base(.25, '#cfcbc0', 'block'), roofOutline: [[614.18, 712.76], [604.64, 712.64], [604.89, 691.96], [614.44, 692.07]] }, driveway: P.drive(6.8, 4.8, 6),
    add: [pair(.115, 1.5, .85, 1.25), under(.4, .7, 1.8, 3, { colour: '#8fa0a6', postWidth: .13 }), door(.55, white, .3), pair(.45, 1.5, .8, 1.3), three(.635, 2, .7, 1.45), overhead(.765, 2.5, 2.1), overhead(.9, 2.5, 2.1), sash(.32, .9, null, .9, 1.25, 'left'), sash(.55, .65, null, 1.1, .9, 'left'), sash(.77, .9, null, .9, 1.25, 'left')],
    planting: [bush(.37, 1.6, 1.5, '#5f7a3a', 1.4)],
    outline: [[614.36, 698.17], [612.56, 698.18], [612.48, 704.43], [614.28, 704.42], [614.18, 712.76], [604.64, 712.64], [604.89, 691.96], [614.44, 692.07]],
  }],
]);

// ================================================= Webster Street, east of Calhoun

P = lot(-879.63, 1625.78, 3.111, 227.302, 227.35, 24);
Q = lot(-857.84, 1623.64, 3.142, 227.577, 227.6, 26);
picture(4836, 'Webster Street', [-884.11, 1651.01], [
  // Pale grey-green lap house, charcoal roof, dark sage shutters: red brick below a wide
  // picture window, gable-fronted garage joined on at the left.
  [263918459, {
    style: siding('#d5d9d3', '#74777b', trim), fit: base(.3, '#b5b1a7', 'block'), driveway: P.drive(-8.4, .8, 4.6),
    add: [overhead(.115, 2.7, 2.1), shuttered(pair(.255, 1, .9, 1.35), '#5f655f'), shuttered(triple(.53, 2.9, .85, 1.5), '#5f655f'), wainscot('front', .41, .65, .8, '#9c5344'), door(.71, white, .3), shuttered(sash(.87, .85, null, 1.05, 1.25), '#5f655f'), stoop(.66, .97, 2, { concreteColour: '#b9b4a8' })],
    planting: [bush(.29, 2, 1.4, '#8aa63a', 1.2), bush(.375, 1.8, 1.7, '#5f8a35', 1)],
  }, 4838, 4736],
  // Pale mint-white lap house, taupe roof: a cross gable with sea-green shutters and an
  // arched porch in the corner beside it.
  [474152881, {
    parts: [Q(-9.6, 9.6, -5.7, 4.2, 2.9, 5.2, 'gable', 'u'), Q(-6.4, 2.6, 0, 5.8, 2.9, 5.2, 'gable', 'v')], style: siding('#e4e7e0', '#a5978e', trim), fit: base(.3, '#c4c0b5', 'block'), driveway: Q.drive(8, 5.7, 3.2),
    add: [shuttered(sash(.3, .9, null, .85, 1.35), '#8fa8a0'), shuttered(sash(.49, .9, null, .85, 1.35), '#8fa8a0'), door(.71, white, .3), porch(.64, .79, 1.4, 'none', 1, { railing: true, colour: trim }), sash(.09, .6, null, 1.4, .7), pair(.9, 1.4, 1.5, .5), sash(.3, .7, null, 1.3, .8, 'left')],
  }],
]);

P = lot(-844.6, 1673.61, 6.255, 226.653, 226.71, 17.5);
picture(4837, 'Webster Street', [-884.11, 1651.01], [
  // Orange-red brick ranch, taupe hip roof: white-cased groups of sashes and round
  // evergreens along the front.
  [647622791, {
    style: brick('#a0634c', '#998a80', trim), fit: base(.25),
    add: [three(.33, 2.3, .85, 1.35), door(.64, '#4a4543', .3), stoop(.59, .7, 1.3), shuttered(pair(.78, 1.5, .85, 1.35), '#3a3a3a'), pair(.12, 1.6, .85, 1.35)],
    planting: [bush(.57, 1.3, 1, '#7aa03a', 1), bush(.9, 1.8, .9, '#8a9a4a', 1)],
  }],
], [
  // White house behind a dark maple, grey roof.
  [831003897, { ...plain, porch: 'stoop', wall: 'siding', wallColour: '#e9e9e5', roofColour: '#97989a', trim }],
]);
P = lot(-903.99, 1626.25, 3.111, 227.022, 227.05, 24.25);
Q = lot(-898.28, 1614.79, 3.111, 227.274, 227.34, 35.5);
picture(4838, 'Webster Street', [-884.11, 1651.01], [
  // Putty upright boards over violet-grey ashlar: a front gable with a white awning on
  // its strip of lights, a railed white deck, glazed room at the right end.
  [669246840, {
    parts: [P(-6.7, 6.6, -4.8, 2.6, 3.1, 5.7, 'gable', 'u'), P(-5.4, .6, 0, 4.9, 3, 5.3, 'gable', 'v')],
    style: { ...siding('#cdc9b9', '#9c8b82', trim), wall: 'wood' }, fit: inside(P.raise(.35, '#8a8084', 'stone')), driveway: P.drive(-3, 9, 5),
    add: [boards('front', .1, .53, 0, 2.5, '#8d8388', 'stone'), { ...three(.3, 2.6, 1.25, .85), awning: { colour: '#f2f2ee', depth: .9, drop: .6 } }, sash(.05, .8, null, .9, 1.2), sash(.61, .9, null, .8, 1.35), door(.7, white, .3), three(.86, 2, .6, 1.6), three(.45, 2.6, .6, 1.6, 'right'),
      porch(.55, 1, 3.4, 'none', 0, { railing: true, colour: trim, deckColour: '#6d6260', skirtColour: '#5a5050' }), stack(P.world(1.6, -1.1), 227.05, 6.9, '#6d656b', 1.1, .7)],
    planting: [bush(.2, 1.6, .6, '#b0706a', .8)],
  }, 4737],
  // Its garage behind, in the same putty boards: one wide door.
  [650372171, {
    kind: 'garage', from: 'house', style: { ...siding('#cdc9b9', '#a08f85', trim), wall: 'wood' }, fit: { ...base(.1), ...shop }, driveway: Q.drive(.4, 4.4, 5, 14),
    add: [overhead(.57, 5, 2.15)],
  }, 4737],
]);

// ================================================= Jennings Place

P = lot(-834.31, 1990.28, 6.3206, 230.416, 230.46, 15.25);
Q = lot(-857.26, 1990.55, 6.273, 229.012, 228.99, 15.25);
picture(4840, 'Jennings Place', [-874.27, 1970.08], [
  // White clapboard ranch, grey hip roof, black shutters: garage door with a row of
  // lights, big picture window over a red-edged bed, sheltered door beside the wing.
  [309673539, {
    parts: [Q(-9.7, 4.6, -4, 3.2, 2.8, 4.1, 'hip', 'u'), Q(4, 9.7, -4, 4, 2.8, 4.3, 'hip', 'v')], style: siding('#f0f0ed', '#a5a19d', trim), fit: inside(Q.raise(.35, '#c9c3b2', 'block')), driveway: Q.drive(-7.8, 3.4, 3.4),
    add: [overhead(.125, 2.7, 2.1), shuttered(sash(.255, .95, null, 1.2, .95), '#232428'), shuttered(triple(.44, 2.5, .8, 1.4), '#232428'), door(.61, '#5a5654', .3), stoop(.56, .68, 1.2, { concreteColour: '#b0705a' }), shuttered(pair(.85, 1.6, .8, 1.35), '#232428'), shuttered(sash(.25, .9, null, .85, 1.3, 'right'), '#232428'), shuttered(pair(.62, 1.4, .85, 1.3, 'right'), '#232428')],
    planting: [bush(.42, 3.4, .5, '#7a6a45', .9), bush(.78, 1.4, .8, '#6a7a45', .8)],
  }],
  // Pale sage cottage, rosy tan roof: a front gable at the right, dark-shuttered lights
  // behind a clipped reddish hedge.
  [446227847, {
    extra: { front: 6.3206 }, parts: [P(-7.4, 7.3, -4.7, 3, 2.9, 4.7, 'gable', 'u'), P(2.6, 7.3, 0, 4.6, 2.9, 4.7, 'gable', 'v')], style: siding('#d3d8cd', '#ab938a', trim), fit: inside(P.raise(.3)),
    add: [sash(.86, .85, null, .85, 1.3), shuttered(three(.55, 2, .8, 1.35), '#4a4a4c'), door(.4, white, .3), pair(.18, 1.6, .85, 1.3), sash(.3, .85, null, .85, 1.3, 'right'), sash(.7, .85, null, .85, 1.3, 'right')],
    planting: [bush(.45, 3.4, 1, '#3f5a30', 1.6), bush(.72, 2.6, .9, '#a5604a', 2)],
  }],
]);
P = lot(-880.32, 1950.17, 3.147, 227.749, 227.66, 18.25);
picture(4841, 'Jennings Place', [-874.27, 1970.08], [
  // White clapboard cottage, red-brown roof: a triple sash, screen door, and a single
  // garage under a slightly lower roof at the right.
  [966619212, {
    parts: [P(-7.5, 3.2, -.3, 7.1, 2.75, 4.7, 'gable', 'u'), P(3.2, 7.5, -.1, 7, 2.65, 4.4, 'gable', 'u'), P(-3.8, 4.6, -7.1, -.2, 2.65, 3.9, 'gable', 'v')], style: siding('#edece7', '#7f645a', trim), fit: base(.2), driveway: P.drive(5.4, 7, 4.4),
    add: [sash(.08, .85, null, .85, 1.25), three(.45, 2.3, .9, 1.25), door(.65, white, .2), stoop(.6, .7, 1), overhead(.86, 2.2, 2.05)],
    planting: [bush(.24, 2, 1.8, '#7a9a4a', 1.4), bush(.4, 1.2, .7, '#7a5a5a', .8), bush(.52, 1, .7, '#7a5a5a', .8), bush(.755, 1, .6, '#6a9a3a', .8)],
  }],
]);
picture(4839, 'Jennings Place', [-874.27, 1970.08], [], [
  // White lap cottage behind maples and a blue spruce.
  [368513755, { ...plain, wall: 'siding', wallColour: '#e4e4e1', roofColour: '#7c7d82', trim, foundation: 'block' }],
]);

// ================================================= West Polk Street at Calhoun

P = lot(-885.8, 1344.03, 3.114, 235.777, 235.83, 23.5);
picture(4842, 'West Polk Street', [-897.61, 1368.35], [
  // Sky-blue lap sides behind a red brick front: white garage door, two arched porch
  // openings in the brick, grey hip roof.
  [1051888153, {
    style: brick('#a2604c', '#a7a6a4', trim), fit: base(.2), driveway: P.drive(-7.2, 5.9, 5.6),
    add: [boards('left', 0, 1, 0, 2.9, '#abc6d8'), overhead(.15, 2.8, 2.1), { ...door(.35, '#5f7b8c', 0), arched: true, w: 1.1 }, { ...door(.45, '#5f7b8c', 0), arched: true, w: 1.1 }, pair(.66, 1.7, .85, 1.35), pair(.87, 1.6, .85, 1.35), sash(.6, .8, null, 1, 1.2, 'left')],
    planting: [bush(.3, 1.6, .7, '#8aa04a', .9), bush(.41, 2.4, 1.8, '#8aa84a', 1.2), bush(.86, 5, 2.9, '#6f8f45', 2.6)],
  }],
]);
P = lot(-861.49, 1394.8, 6.4737, 234.86, 234.79, 23.75);
Q = lot(-886.62, 1393.55, 4.7729, 234.85, 234.85, 20);
picture(4843, 'West Polk Street', [-897.61, 1368.35], [
  // Pale stone-grey storey-and-a-half cottage, red-brown roof swept low over a front
  // gable: arched entry, small dormer at the left, white chimney.
  [1007966652, {
    extra: { front: 6.4737 }, parts: [P(-7.9, 7.9, -5.6, 4.2, 3.5, 7.4, 'gable', 'u'), P(-1.6, 7.9, 1, 5.6, 3.4, 6.9, 'gable', 'v')], style: siding('#d6d2c6', '#8f675d', '#d6d2c6'), fit: inside(P.raise(.35, '#c4c0b4', 'block')),
    add: [{ ...door(.29, '#4a4542', .2), arched: true }, sash(.12, .85, null, .85, 1.3), sash(.52, .6, null, 1.2, .8), three(.74, 2.3, .8, 1.35), { kind: 'dormer', face: 'front', u: .2, style: 'gable', w: 2.4, wallHeight: 1.1, rise: .8, layout: 'triple-vertical' },
      gableLight(.42, 1.5, 3.7, 1.35, 'right'), sash(.22, .8, null, .9, 1.2, 'right'), sash(.38, .6, null, 1, 1, 'right'), pair(.62, 1.6, .85, 1.3, 'right'), stack(P.world(-1.4, -.6), 234.79, 8.4, '#e6e3da', 1.3, .7)],
  }],
  // Cream vinyl ranch under a coral-red metal roof, wine-red shutters: flat white
  // awnings on posts over the end porch and the garage door, two big round yews.
  [823000554, {
    extra: { front: 4.7729 }, parts: [Q(-5.3, 1.5, -10.2, -6.4, 2.9, 4.8, 'gable', 'v'), Q(-5.3, 7.5, -6.5, 2.6, 2.95, 5.6, 'gable', 'v'), Q(-5.3, 7.5, 2.6, 10.1, 2.95, 5.3, 'gable', 'v')],
    style: steelRoof(siding('#ebe5d2', '#b96f6a', trim)), fit: inside(Q.raise(.3, '#c4c0b4', 'block')), driveway: { path: [[-7.6, 8.5], [-13, 8.5], [-20.5, 8.5]].map(p => Q.world(...p)), widths: [4, 4.4, 5], material: 'concrete' },
    add: [porch(.005, .12, 1.5, 'flat', 2, { face: 'left', railing: true, colour: trim, postWidth: .1 }), { ...door(.07, white, .3), face: 'left' }, shuttered(pair(.25, 1.6, .85, 1.35, 'left'), '#7f2f35'), shuttered(sash(.4, .9, null, .85, 1.35, 'left'), '#7f2f35'), shuttered(pair(.525, 1.6, .8, 1.4, 'left'), '#7f2f35'), shuttered(sash(.7, .8, null, 1.25, .9, 'left'), '#7f2f35'),
      overhead(.92, 2.5, 2.05, 'left', '#dcdad2'), door(.4, white, .3), pair(.7, 1.7, .85, 1.35)],
    planting: [shrub(.19, 3, 1.6, 'left', '#5f8a3f', 1.4), shrub(.42, 3, 1.7, 'left', '#5f8a3f', 1.4), shrub(.6, 1.6, .5, 'left', '#8aa04a', 1)],
  }],
]);
P = lot(-922.82, 1392.82, 6.3045, 234.707, 234.7, 20.25);
picture(4844, 'West Polk Street', [-897.61, 1368.35], [
  // White lap cottage, charcoal roof: white lattice screen at the left, sage-shuttered
  // picture window.
  [545818693, {
    extra: { front: 6.3045 }, style: siding('#efefec', '#5b5a60', trim), fit: base(.3),
    add: [boards('front', .06, .26, .05, 2.2, '#dcdcd8', 'siding', { vertical: true, projection: .06 }), shuttered(triple(.5, 2.1, .85, 1.35), '#5f665f'), door(.71, white, .3), stoop(.66, .76, 1.1), sash(.89, .8, null, .95, 1.2), pair(.5, 1.5, .9, 1.2, 'left'), pair(.5, 1.5, .9, 1.2, 'right')],
  }],
]);

S = lot(-895.89, 1386.6, 6.255, 234.8, 234.8, 17);
picture(4843, 'West Polk Street', [-897.61, 1368.35], [
  // The flat white metal awning on slim posts before that ranch's garage door.
  [98262884, {
    parts: [S(-1.95, 1.95, -1.6, 1.6, 2.45, 2.55, 'flat', 'u', open())], style: steelRoof(siding(trim, '#e9e9e6', trim)), fit: inside({ ...base(.05), ...shop }), add: [],
  }],
]);
P = lot(-912.46, 1337.34, 3.114, 235.843, 235.87, 31);
picture(4845, 'West Polk Street', [-897.61, 1368.35], [
  // Rosy brick ranch, grey roof with a gable end at the drive: tall white sashes in the
  // brick, then a putty-boarded porch recess with black iron rails.
  [1031726729, {
    parts: [P(-8.1, 7.9, 1.2, 11.8, 3.2, 5.7, 'gable', 'u'), P(-8, 3.9, -11.6, 1.4, 3.1, 4.8, 'gable', 'v')], style: mainPorch(siding('#d2ccbd', '#737273', trim)), fit: inside(P.raise(.35, '#b9b4a8')), driveway: P.drive(10.4, -3, 4.2),
    add: [boards('front', 0, .54, 0, 2.7, '#ab6a56', 'brick'), under(.55, .99, 1.7, 2, { eave: 3.2, datum: 235.843, railing: [.6, 1], colour: '#4a4644', postWidth: .1 }), sash(.13, .95, null, .5, 1.6), sash(.32, .95, null, .5, 1.6), sash(.45, .95, null, .5, 1.6), door(.605, '#4a3f3a', .3), three(.78, 2.2, .75, 1.35), boards('right', 0, 1, 0, 2.7, '#ecebe6'), sash(.2, .8, null, 1, 1.1, 'right'), stack(P.world(-5.2, 5.6), 235.87, 6.8, '#8d8f90', .35, .35, 'metal')],
    planting: [bush(.12, 2.4, .5, '#b0705a', .7), bush(.4, 2.4, .5, '#b0705a', .7)],
  }, 4979],
]);

// ================================================= East Bridge Street, west of the tracks

P = lot(1261.49, 1422.46, 4.117, 238.31, 238.24, 15.25);
Q = lot(1278.74, 1420.64, 3.3982, 238.34, 238.51, 16.75);
picture(4846, 'East Bridge Street', [1251.53, 1442.18], [
  // Bungalow with a red-brown roof swept over a full porch: flared white piers on stone
  // bases, whitewashed rubble on the side walls.
  [591962653, {
    extra: { front: 4.117 }, parts: [P(-3.4, 3.4, -4.4, 4.4, 3.4, 6.2, 'gable', 'u')], style: mainPorch(siding('#ebe7da', '#80615a', trim)), fit: inside(P.raise(.45, '#9d9488', 'stone')),
    add: [under(0, 1, 2.1, 3, { eave: 3.4, datum: 238.31, postWidth: .42, postTrim: false, postBase: { colour: '#a89e92', material: 'stone', width: .6, height: .8, toGrade: true } }), door(.3, '#5a4a44', .3), sash(.13, .9, null, .8, 1.3), pair(.68, 1.6, .8, 1.3), ...['left', 'right'].map(face => boards(face, 0, 1, 0, 2.95, '#dcd8cd', 'stone'))],
  }],
  // Butter-yellow lap house, red-brown roof: a white gabled wing stepping forward and a
  // white-boarded skirt under the first sash.
  [647878142, {
    extra: { front: 3.3982 }, parts: [Q(-6.8, 6.7, -2.6, 2.3, 3.1, 5.2, 'gable', 'u'), Q(-1.8, 2.2, -1, 2.7, 3.1, 5.6, 'gable', 'v')], style: siding('#ecdfb6', '#84594f', trim), fit: base(.35, '#b9b2a4', 'block'),
    add: [sash(.15, .85, null, 1, 1.3), boards('front', .06, .34, 0, .8, '#efefec'), boards('front', .375, .66, 0, 3, '#e9eae8'), pair(.52, 1.4, .85, 1.35), door(.74, white, .3), sash(.89, .85, null, .9, 1.3), sash(.5, .9, null, .9, 1.3, 'left')],
  }],
]);
P = lot(1239.42, 1458.88, 6.267, 239.582, 239.66, 14.25);
picture(4848, 'East Bridge Street', [1251.53, 1442.18], [
  // Long grey-taupe manufactured home on a white skirt, burgundy shutters: wooden steps up
  // to a latticed landing near the right end.
  [739114348, {
    parts: [P(-8.9, 9, -3.3, 3.3, 3.45, 4.2, 'gable', 'u')], style: siding('#bfb9ae', '#a09a93', trim), fit: P.raise(.7, '#e2e3df', 'metal'),
    add: [shuttered(sash(.15, .85, null, .85, 1.15), '#6a3438'), shuttered(sash(.53, .8, null, 1.1, .8), '#6a3438'), shuttered(pair(.68, 1.3, .85, 1.15), '#6a3438'), door(.86, white, .3), stoop(.79, .93, 1.8, { railing: [.3, 1], stepAt: .12, colour: '#8d8378', skirt: 'lattice', skirtColour: '#8d8a84', deckColour: '#8a8076' })],
    planting: [bush(.02, 1.6, .8, '#5a5a48', .8), bush(.38, 3, 2.3, '#c7bd72', 2.6)],
  }, 4806],
]);
P = lot(1249.57, 1420.51, 3.1831, 238.04, 237.89, 17.25);
picture(4849, 'East Bridge Street', [1251.53, 1442.18], [
  // White clapboard cottage, charcoal roof: gable to the street at the left, a low porch
  // tucked beside it.
  [965108304, {
    extra: { front: 3.1831 }, parts: [P(-5.2, -1.4, -5.3, 5.3, 3.3, 5.7, 'gable', 'v', { annex: true }), P(-1.5, 3, -5.2, 3.6, 3.2, 5.4, 'gable', 'u')], style: siding('#eae9e4', '#66666b', trim), fit: inside(P.raise(.4)),
    add: [pair(.23, 1.7, .75, 1.35), porch(.47, 1, 1.6, 'shed', 2, { roofRise: .5, postWidth: .12, colour: trim }), shuttered(sash(.8, .85, null, .85, 1.3), '#4a3a3a'), door(.58, white, .3)],
    planting: [bush(.2, 2.6, .7, '#5a6a45', .8)],
  }, 4846],
], [
  // Low tan brick house behind it, weathered brown roof.
  [420348605, { ...plain, wall: 'brick', wallColour: '#cbb699', roofColour: '#7d6c62', trim }, undefined, 4846],
]);
picture(4847, 'East Bridge Street', [1251.53, 1442.18], [], [
  // White-sided house behind a big shade tree.
  [192070847, { ...plain, wall: 'siding', wallColour: '#e6e4dc', roofColour: '#9a9a98', trim }],
]);

// ================================================= Hickory Drive at Park Lane

P = lot(627.47, 162.91, 3.119, 224.925, 224.99, 16.25);
Q = lot(658.65, 149.17, 3.137, 225.268, 225.33, 29.75);
picture(4850, 'Hickory Drive', [629.87, 204.08], [
  // Red-brown brick duplex, taupe hip roof, dark brown trim: two dark doors and wide
  // sliders behind a shared porch, red geraniums along the front.
  [322949166, {
    parts: [P(-8.2, 8.2, -5.6, 5.5, 2.75, 4.3, 'hip', 'u')], style: mainPorch(brick('#8d5f4f', '#a0938a', '#4a3f39')), fit: inside(P.raise(.12)), entryWalk: P.walk(-.6, 5.6),
    add: [under(.24, .78, 1.3, 3, { eave: 2.75, datum: 224.925, colour: '#4a3f39', postWidth: .12 }), grid(sash(.13, 1.2, null, .75, 1.3), [2, 1]), door(.3, '#3c3431', .3), grid(sash(.42, 1.6, null, .85, 1.2), [2, 1]), grid(sash(.59, 1.6, null, .85, 1.2), [2, 1]), door(.71, '#3c3431', .3), grid(sash(.87, 1.2, null, .75, 1.3), [2, 1])],
    planting: [bush(.63, 1.1, .6, '#b8503f', 2.2), bush(.73, 1, .6, '#7a9a45', 2.2), bush(.83, 1.1, .6, '#b8503f', 1), bush(.94, 1.2, .7, '#7a9a45', 1)],
  }],
], [
  // Tan brick row across Park Lane, taupe roof.
  [978391776, { ...plain, wall: 'brick', wallColour: '#c4ac94', roofColour: '#a3968c', trim: '#4f443c' },
    { parts: [Q(-14.7, 14.8, -6.8, -1.4, 3.1, 4.1, 'hip', 'u'), Q(6.6, 14.6, -1.5, 9.3, 2.8, 3.9, 'hip', 'v'), Q(-14.7, -7.7, -1.5, 9.6, 2.8, 3.9, 'hip', 'v'), Q(-8.7, 8.8, -9.6, -6.7, 2.8, 3.4, 'hip', 'u')] }],
]);
P = lot(670.03, 206.16, 6.278, 226.215, 226.31, 20.25);
picture(4851, 'Hickory Drive', [629.87, 204.08], [
  // Buff brick block, taupe hip roof, dark brown fascia and gutters: one dark ribbon of
  // four lights high in the end wall.
  [339964940, {
    parts: [P(-11.5, 11.5, -7.5, 7.6, 2.95, 5.2, 'hip', 'u'), P(-5.4, 5.5, -9.7, 9.6, 2.95, 4.7, 'hip', 'v')], style: brick('#b59f7d', '#a3958a', '#4a3f39'), fit: base(.15),
    add: [{ ...glass('right', .6, 3.6, 1, 1.45, '#4a3f39', [4, 1]) }, door(.36, '#4a3f39', .3), door(.64, '#4a3f39', .3), grid(sash(.45, 1.6, null, .85, 1.25), [2, 1]), grid(sash(.55, 1.6, null, .85, 1.25), [2, 1]), grid(sash(.14, 1.6, null, .85, 1.25), [2, 1]), grid(sash(.86, 1.6, null, .85, 1.25), [2, 1])],
    planting: [shrub(.06, 3, 1.3, 'right', '#33452c', 1.2)],
  }],
]);
P = lot(609.2, 221.34, 1.569, 225.588, 225.68, 17);
Q = lot(601.4, 202.81, 6.355, 225.21, 225.07, 16);
picture(4852, 'Hickory Drive', [629.87, 204.08], [
  // Pale oatmeal brick duplex, taupe roof, dark brown trim: sliders either side of a
  // recessed porch.
  [171482836, {
    parts: [P(-8.2, 8.2, -5.6, 5.5, 2.75, 4.3, 'hip', 'u')], style: mainPorch(brick('#cdbfab', '#a3958c', '#4a3f39')), fit: inside(P.raise(.12)), entryWalk: P.walk(-2, 5.6),
    add: [under(.28, .76, 1.3, 2, { eave: 2.75, datum: 225.588, colour: '#4a3f39', postWidth: .12 }), grid(sash(.13, 1.1, null, .85, 1.15), [2, 1]), door(.37, '#3c3431', .3), grid(sash(.5, 1.4, null, .85, 1.2), [2, 1]), grid(sash(.66, 1.4, null, .85, 1.2), [2, 1]), grid(sash(.87, 1.1, null, .85, 1.15), [2, 1]), grid(sash(.75, 1, null, .95, 1, 'right'), [2, 1])],
    planting: [bush(.8, 1.4, .8, '#6a7a45', .9)],
  }],
  // Its neighbour in dark brown brick, one slider toward the drive.
  [1026666306, {
    extra: { front: 6.355 }, parts: [Q(-5.3, 5.3, -5.3, 5.2, 2.65, 4, 'hip', 'u')], style: brick('#8b7262', '#a39288', '#4a3f39'), fit: base(.12),
    add: [grid(sash(.62, 1.2, null, .95, 1.15, 'left'), [2, 1]), door(.45, '#3c3431', .3), grid(sash(.2, 1.4, null, .85, 1.2), [2, 1]), grid(sash(.75, 1.4, null, .85, 1.2), [2, 1])],
    planting: [shrub(.76, 1.5, 1.3, 'left', '#8aa05a', .9)],
  }],
]);

// ================================================= Ann Street at Elm and Locust

P = lot(368.03, 2007.71, 4.703, 240.572, 240.47, 24);
picture(4853, 'Ann Street', [309.14, 2036.72], [
  // Red brick church hall: pale roof swept low behind a wide gable with three slender
  // arched lights, slate awning over the front window, flat-roofed wing at the left.
  [846785280, {
    kind: 'civic', maxDistance: 60, parts: [P(2.2, 14.1, -13.7, 12.2, 3.8, 9.6, 'gable', 'v', { roofColour: '#d3d4d2' }), P(-14.2, 2.3, -6.6, 13.8, 5.2, 5.2, 'flat', 'u')], style: brick('#b2664f', '#c9c9c5', trim), fit: base(.2),
    add: [sash(.09, 1, null, 1.9, 2), sash(.3, 1, null, 1.9, 2), { ...door(.47, '#4a4643', .4), w: 1.6 }, { kind: 'porch', roof: 'flat', roofOnly: true, u0: .42, u1: .56, depth: 1.4, eave: 3.1, datum: 240.572, colour: '#6f7f8c' }, sash(.645, 1.1, null, 1.1, 1.2), { ...three(.77, 2.6, .9, 1.6), awning: { colour: '#7d8fa0', depth: .8, drop: .4 } }, sash(.92, 1.1, null, 1.1, 1.2),
      ...[.745, .785, .825].map(u => ({ ...gableLight(u, .55, 4.4, 1.5), arched: true }))],
    planting: [bush(.12, 6, 1.1, '#4f7a3a', 1.2), bush(.72, 2, 1, '#5f8a35', 1), bush(.93, 4, 2.6, '#7a8a5a', 2.4)],
  }],
]);
P = lot(273.95, 2060.26, 6.277, 238.821, 238.83, 21);
Q = lot(272.58, 2046.76, 6.277, 238.632, 238.86, 7.5);
picture(4855, 'Ann Street', [309.14, 2036.72], [
  // Rust-brown ribbed-steel warehouse, no openings toward the lane.
  [507083354, {
    kind: 'industrial', from: 'house', maxDistance: 60, style: { ...siding('#97796a', '#c9cbca', '#8a6f62'), wall: 'metal' }, fit: { ...base(.1), ...shop }, add: [man(.92, 'left', '#8a6f62')],
  }],
  // Two-storey red brick shop: garage door and an upper sash at the corner, rows of tall lights along Ann Street; the block
  // toward the lane has one storey, a white tin lean-to over plank doors (the rest of the back is in shop-photo-details.js).
  [691161548, {
    kind: 'commercial', from: 'house', storeys: 2, maxDistance: 60, parts: [Q(-7.9, 15.5, -4.85, 4.85, 6.7, 6.7, 'flat', 'u'), Q(-15.5, -7.9, -4.65, 1.1, 4.2, 4.2, 'flat', 'u')], style: brick('#a05746', '#cfcfca', '#8d8a86'), fit: { ...base(.15), ...shop },
    add: [overhead(.8, 2.7, 2.6, 'left', '#b9b9b6'), sash(.79, .9, null, 3.9, 1.5, 'left'), man(.38, 'left', '#5f4538', 1.5), porch(.21, .597, 1.5, 'shed', 0, { face: 'left', roofOnly: true, eave: 3.5, datum: 238.632, roofRise: .5, roofColour: '#e4e6e6', colour: '#b9a48c' }),
      ...[.28, .36, .46, .62].flatMap(u => [sash(u, .75, null, 4, 1.7), sash(u, .75, null, 1, 1.7)]), man(.54, 'front', '#6f7a86')],
  }],
]);

// ================================================= Litton Road

P = lot(1324.52, 118.5, 4.712, 247.306, 247.32, 15);
picture(4857, 'Litton Road', [1305.11, 131.91], [
  // Pale steel pole barn, maroon trim: blank gable behind pampas grass, a row of bays
  // between maroon posts down the side.
  [251281581, {
    kind: 'garage', from: 'house', parts: [P(-4.95, 4.95, -6.3, 6.3, 3.1, 4.5, 'gable', 'v')], style: { ...steelRoof(siding('#cdd2d2', '#e6e8e8', '#7f333b')), wall: 'metal' }, fit: { ...base(.08), ...shop },
    add: [overhead(.13, 2.5, 2.4, 'right', '#e4e4e0'), ...[.38, .63, .87].map(u => overhead(u, 2.5, 2.4, 'right', '#3b3835')), ...[.255, .505, .75].map(u => boards('right', u - .012, u + .012, 0, 2.6, '#7f333b', 'metal', { projection: .08 }))],
    planting: [shrub(.12, 2.6, 2.4, 'front', '#b5a76f', 1.6), shrub(.42, 2.8, 2.6, 'front', '#b5a76f', 1.8)],
  }],
]);
picture(4858, 'Litton Road', [1305.11, 131.91], [], [
  // Low pale house under big shade trees, white metal roof.
  [241939566, { ...plain, garage: doors(1, 'left'), wall: 'siding', wallColour: '#d3d1c8', roofColour: '#e0e4e8', roofMaterial: 'metal', trim }],
]);
P = lot(1268.17, 129.42, 1.57, 245.623, 245.77, 30);
picture(4859, 'Litton Road', [1305.11, 131.91], [
  // Cream steel garage, grey roof and corner trim: one wide beige door, a slider beside
  // it, round emblem in the peak, white gravel apron.
  [465568218, {
    kind: 'garage', from: 'house', parts: [P(-5, 5.1, -6.4, 6.5, 3.2, 4.5, 'gable', 'v')], style: { ...steelRoof(siding('#dcd8cb', '#8f969d', '#959ca3')), wall: 'metal' }, fit: { ...base(.08), ...shop }, driveway: P.gravel(1, 6.5, 8),
    add: [overhead(.63, 5.4, 2.45, 'front', '#cfc3b0'), framed(grid(sash(.18, 1.2, null, 1.2, .95), [2, 1]), trim), vent(.5, 3.05, 'front', .4, .4, '#4a4e52')],
    planting: [bush(.14, 2.6, .8, '#6f9a3a', .7)],
  }],
]);
empty(838162139, 4859, 'mown lawn under two shade trees, the drive and field in plain view beyond', [1271.84, 153.31]);
P = lot(1268.33, 104.66, 1.57, 245.495, 244.91, 30);
picture(4860, 'Litton Road', [1305.11, 131.91], [
  // Pale blue-grey ranch, grey roof, slate shutters: triple sash and a star at the left,
  // white-railed decks, garnet doors at the front and in the gable end.
  [576614109, {
    parts: [P(-9.9, 9.8, -3, 6.4, 3.3, 4.9, 'gable', 'u'), P(-.1, 6.3, -6.6, -3, 3.2, 4.4, 'gable', 'v')], style: siding('#d2d9df', '#a5a7ab', trim), fit: P.raise(.95, '#c9cccb', 'block'), driveway: P.gravel(-7, 7.5, 6),
    add: [shuttered(three(.14, 2.6, .9, 1.25), '#74838f'), shuttered(sash(.345, .95, null, 1.15, .95), '#74838f'), shuttered(pair(.52, 1.6, .9, 1.25), '#74838f'), door(.64, '#98383a', .3), porch(.46, .8, 1.9, 'none', 0, { railing: true, stepAt: .06, colour: trim, deckColour: '#b9b4aa' }), pair(.9, 1.6, .9, 1.25),
      { ...door(.45, '#98383a', .3), face: 'left' }, shuttered(sash(.25, .8, null, 1.1, 1, 'left'), '#74838f'), three(.8, 2.4, .85, 1.25, 'left'), stoop(.41, .62, 1.6, { face: 'left', railing: [0, .6], stepAt: .8, colour: trim, deckColour: '#8d8a84' })],
    planting: [bush(.55, 4, .5, '#b7c46a', 2.4), bush(.8, 3, .5, '#b7c46a', 2.4)],
  }],
]);

export const dec21cRoute2Pass = photoPass({ name: 'Route 2 homes (round five)', homes, light, gone });
