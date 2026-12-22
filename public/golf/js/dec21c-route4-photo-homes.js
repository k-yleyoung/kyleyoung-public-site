// Round five: buildings along capture route 4, matched to the December 2026 street pictures, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, shut, overhead, man, vent, gableLight, stack, shrub, wainscot, frame,
  at, sash, door, drain, porch, bush, bed, fence, triple as kitTriple } from './photo-kit.js';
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
const framed = (window, colour) => ({ ...window, frame: colour });
// The front porch under the main roof.
const under = (u0, u1, depth, columns, options) =>
  ({ kind: 'porch', face: 'front', roof: 'main', u0, u1, depth, columns, surveyedSupports: true, colour: trim, ...options });
const mainPorch = style => ({ ...style, porch: 'full' });
// A small gable over the entry, tied into the main eave.
const peak = (u0, u1, roofRise = .9, depth = .35, options) =>
  ({ kind: 'porch', roof: 'gable', roofOnly: true, u0, u1, depth, roofRise, gableSiding: true, ...options });
// Bungalow porch: a gable on posts over piers, with a solid wall between them and a skirt below.
const craft = (u0, u1, depth, columns, { rail = trim, pier = rail, post = trim, fill = trim, skirt = pier, ...options } = {}) =>
  porch(u0, u1, depth, 'gable', columns, { railing: true, solidRail: true, colour: rail, postColour: post, postWidth: .34, postBase: { colour: pier, width: .6, height: .85, toGrade: true, material: 'brick' },
    gableFill: true, gableColour: fill, gableMaterial: 'siding', skirtColour: skirt, ...options });
const stoop = (u0, u1, depth = 1.1, options) => porch(u0, u1, depth, 'none', 0, options);
const boards = (face, u0, u1, y0, y1, colour, material = 'siding', options) =>
  ({ kind: 'cladding', face, u0, u1, y0, y1, colour, material, ...options });
const dormer = (u, w, style = 'gable', options) => ({ kind: 'dormer', face: 'front', u, w, style, ...options });
const glass = (face, u, w, y, h, frame = '#e9e8e2', panes = [1, 1]) => ({ kind: 'window', face, u, w, y, h, style: 'picture', panes, frame });
const tall = (face, u, w, y, h, options) => ({ ...sash(u, w, null, y, h, face), ...options });
// Shopfronts: every opening comes from the row, on whichever wall the street sees.
const shop = { blankFaces: ['front', 'back', 'left', 'right'], wallEaves: 'split' };
const inside = fit => ({ ...fit, outlineWalls: false });
const fences = (points, height, colour, finish) => points.slice(1).map((p, i) => fence([points[i], p], height, colour, finish));
// Wrought-iron porch: thin posts and open rails in one colour.
const iron = (colour = '#2b2b2e') => ({ postWidth: .1, postTrim: false, postColour: colour, colour, railPattern: 'open', surveyedSupports: true });
// A building's own frame (photo-kit frame) with its mapped ground level and the road edge in front of it:
// raise() sets the floor above the ground; walk() and drive() run straight out to the road from u, v.
function lot(cx, cz, F, datum, ground, road) {
  const section = frame(cx, cz, F, datum), world = at(cx, cz, F);
  const part = (...args) => ({ ...section(...args), heading: 'compass', continuous: true });
  const strip = (width, material, end) => (u, v, w = width, to = road - end, u1 = u) =>
    ({ path: [[u, v], [(u + u1) / 2, (v + to) / 2], [u1, to]].map(p => world(...p)), widths: [w, w, w], material });
  return Object.assign(part, { world, raise: (h, colour, material) => ({ ...base(h, colour, material), floor: +(ground + h).toFixed(2) }),
    outline: (...points) => ({ poly: points.map(p => world(...p)) }), chimney: (u, v, height, ...rest) => stack(world(u, v), datum, height, ...rest),
    walk: strip(1.1, 'concrete', .3), drive: strip(3.2, 'concrete', 0), gravel: strip(3, 'gravel', 0) });
}
let P, Q, S;

// ================================================= South Washington Street

P = lot(274.63, 3277.60, -1.5708, 224.592, 224.63, 20);
picture(4999, 'South Washington Street', [205.36, 3273.58], [
  // Phone shop: beige stucco front in three steps, a taller panelled bay over the
  // doors with white bands, brown base course, dark glazing and a second shop at the right.
  [266463290, {
    maxDistance: 75, parts: [P(-15.2, 15.3, -15.2, 14.3, 4.9, 4.9, 'flat'), P(-15.2, -9.9, 14.3, 15.3, 4.9, 4.9, 'flat'), P(-9.9, -4, 14.3, 15.3, 5.3, 5.3, 'flat'),
      P(-4, 4.3, 14.3, 15.3, 6.3, 6.3, 'flat'), P(4.3, 9.4, 14.3, 15.3, 5.3, 5.3, 'flat'), P(9.4, 15.3, 14.3, 15.3, 4.9, 4.9, 'flat')],
    style: { wall: 'stucco', wallColour: '#c9b8a5', roofColour: '#c6c2ba', trim: '#e4ddd2', roof: 'flat' },
    fit: { ...inside(base(.12)), ...shop, noSign: true, signText: 'cricket', signAt: { face: 'front', u0: .5, u1: .72, y0: 3.95, y1: 5.75, ink: '#ffffff', out: .17 } },
    add: [boards('front', 0, .275, -.1, 1.15, '#8f6b54', 'stucco'), boards('front', .735, .78, -.1, 1.15, '#8f6b54', 'stucco'), boards('front', .172, .202, -.1, 3.9, '#e4ddd2', 'stucco', { projection: .1 }),
      glass('front', .318, 2.5, .2, 2.1, '#cbbfb0', [4, 1]), ...[.367, .487, .624].map(u => boards('front', u, u + .018, -.1, 6.9, '#e4ddd2', 'stucco', { projection: .12 })),
      boards('front', .388, .486, 3.3, 6.5, '#8a6048', 'stucco', { projection: .03 }), boards('front', .508, .626, 3.3, 4.1, '#8a6048', 'stucco', { projection: .03 }), boards('front', .508, .626, 5.6, 6.5, '#8a6048', 'stucco', { projection: .03 }),
      boards('front', .366, .641, 3.05, 3.3, '#e4ddd2', 'stucco', { projection: .13 }), boards('front', .366, .641, 5.5, 5.75, '#e4ddd2', 'stucco', { projection: .13 }), boards('front', .366, .641, 6.5, 6.9, '#e4ddd2', 'stucco', { projection: .15 }),
      { ...man(.436, 'front', '#3b332d', 1.8), h: 2.6, double: true, glass: true }, glass('front', .562, 3, .15, 2.6, '#4a423b', [3, 1]), glass('front', .7, 1.9, .2, 2.1, '#4a423b', [2, 1]),
      boards('front', .782, .8, -.1, 5, '#e4ddd2', 'stucco', { projection: .1 }), glass('front', .892, 4.4, .15, 2.75, '#34363a', [4, 1]), boards('front', .82, .965, 3.15, 3.95, '#a5a8ab', 'metal', { projection: .08 }),
      boards('front', .97, 1, -.1, 5, '#e4ddd2', 'stucco', { projection: .1 }), { ...man(.2, 'left', '#8f6b54', 1) }],
  }],
], [
  // Solar canopy over the car lot: blue panels on grey posts, high along the north edge.
  [988207874, { wall: 'metal', roofColour: '#50699a', roofMaterial: 'metal', trim: '#9b9fa3' }, { extra: { closed: true, coverThickness: .22, coverPostWidth: .2, coverPlane: { origin: [263.8, 3239], elevation: 229.55, gradient: [0, -.26] },
    coverPosts: [3235, 3243.6].flatMap(z => [246, 253, 260, 267, 274, 281].map(x => [x, z])) } }],
]);
picture(5000, 'South Washington Street', [205.36, 3273.58], [], [
  // Buffet: olive-tan steel sides under a grey hip roof, red trim.
  [646269775, { wall: 'siding', wallColour: '#a8946f', roofColour: '#8d867e', trim: '#a5434b' }],
]);
P = lot(180.62, 3300.07, 1.542, 223.858, 223.79, 22.5);
picture(5001, 'South Washington Street', [205.36, 3273.58], [
  // Verizon: lilac-grey stucco box with two taller entry blocks under wide caps, a
  // charcoal sign panel on the north one, square windows either side.
  [954783660, {
    parts: [P(-5.6, 5.3, -13.7, 13.6, 3.7, 3.7, 'flat'), P(-2.6, 1.8, 11.6, 13.7, 5.4, 5.4, 'flat'), P(2.6, 5.5, -2.8, 2.2, 5.4, 5.4, 'flat')],
    style: { wall: 'stucco', wallColour: '#c2c1c5', roofColour: '#d6d6d5', trim: '#d2d2d4', roof: 'flat' },
    fit: { ...inside(base(.12)), ...shop, noSign: true, signText: 'verizon', signAt: { face: 'right', u0: .478, u1: .584, y0: 3.2, y1: 4.6, board: '#57585f', ink: '#ffffff', out: .12 } },
    add: [glass('front', .16, 1.1, .5, 1.45, '#d9d8d6'), { ...man(.38, 'front', '#4c4a48', 1.1), h: 2.2, glass: true }, glass('front', .78, 1.7, .5, 1.45, '#d9d8d6'), boards('front', .27, .5, 2.6, 4.5, '#57585f', 'stucco', { projection: .06 }),
      glass('right', .18, 1.75, .5, 1.45, '#d9d8d6'), glass('right', .34, 1.75, .5, 1.45, '#d9d8d6'), boards('right', .238, .262, 0, 2.6, '#b3b2b7', 'stucco', { projection: .16 }),
      boards('front', .27, .65, 5.55, 6, '#d6d6d8', 'stucco', { projection: .16 }), boards('right', .421, .601, 5.55, 6, '#d6d6d8', 'stucco', { projection: .16 }),
      { ...man(.53, 'right', '#4c4a48', 1.7), h: 2.2, double: true, glass: true }, boards('right', .47, .592, 2.5, 2.75, '#d6d6d8', 'metal', { projection: .18 }), man(.8, 'right', '#b3b2b7')],
  }],
]);
P = lot(170.43, 3249.26, 1.5687, 225.925, 225.8, 32.5);
const timber = { roofRise: .85, colour: '#b98f55', postColour: '#bd9457', postWidth: .16, treadWidth: .2, surveyedSupports: true, concreteColour: '#cfc9bb' };
picture(5002, 'South Washington Street', [205.36, 3273.58], [
  // Boot shop: mixed tan brick under a shingled canopy on yellow pine posts right round
  // the corner, a brown-red parapet that climbs in steps to the middle of the south side.
  [827499463, {
    maxDistance: 75, parts: [P(-5, 11.9, -15.5, 15.5, 4.3, 6.2, 'gable', 'u'), P(-11.8, -5.9, -15.5, -7.8, 2.9, 2.9, 'flat'),
      ...[[-7.8, -3, 5.6], [-3, 3, 6.4], [3, 7, 5.6], [7, 11, 4.8], [11, 15.5, 4]].map(([a, b, h]) => P(-5.9, -4.9, a, b, h, h, 'flat'))],
    style: { wall: 'brick', wallColour: '#8f4a3c', roofColour: '#a08f7d', trim: '#b98f55' },
    fit: { ...inside(base(.12)), ...shop, noSign: true, signText: 'BOOTERY', signAt: { face: 'front', u0: .4, u1: .58, y0: 3.5, y1: 4.15, board: '#a4a9ae', ink: '#f4f4f2', out: .16 } },
    add: [boards('front', .25, 1, -.1, 3, '#a89078', 'variegated-brick'), boards('left', 0, 1, -.1, 3, '#a89078', 'variegated-brick'),
      porch(.293, .998, 1.7, 'shed', 8, timber), porch(.26, .39, 1.7, 'shed', 2, { ...timber, face: 'left' }), porch(.411, .59, 1.7, 'shed', 3, { ...timber, face: 'left' }), porch(.61, .72, 1.7, 'shed', 2, { ...timber, face: 'left' }), porch(.73, .85, 1.7, 'shed', 2, { ...timber, face: 'left' }), porch(.86, 1, 1.7, 'shed', 2, { ...timber, face: 'left' }),
      ...[.34, .415].map(u => glass('front', u, 1.4, .6, 1.5, '#3d3a37')), { ...man(.49, 'front', '#3d3a37', 1), h: 2.1, glass: true }, ...[.58, .675, .8, .92].map(u => glass('front', u, 1.5, .6, 1.5, '#3d3a37')),
      ...[.33, .47, .55, .67, .79, .9].map(u => glass('left', u, .7, .9, 1.2, '#4a4038')), man(.14, 'left', '#5a4536')],
  }],
]);

// ================================================= Calhoun Street at Washington

picture(5003, 'West Calhoun Street', [92.66, 1547.31], [], [
  // Small red brick building at the end of the lane, behind the tan warehouse.
  [542153503, { wall: 'brick', wallColour: '#a9604b', roofColour: '#8a8580', trim: '#d9d3c6', frontWindows: 0 }],
]);
P = lot(78.08, 1577.68, -0.0136, 239.748, 239.79, 25.25);
picture(5005, 'West Calhoun Street', [92.66, 1547.31], [
  // Barn-red steel garage with white corner trim, gable to Calhoun Street; two tall white doors on the lane side.
  [511533291, {
    from: 'house', kind: 'garage', extra: { front: 1.565, ...P.outline([-5.6, 8.8], [4.6, 8.8], [4.6, -8.8], [-5.6, -8.8]) },
    parts: [P(-5.6, 4.6, -3, 8.8, 3.8, 5.3, 'gable', 'v'), P(-5.6, 4.6, -8.8, -3, 3.2, 4.3, 'gable', 'v')],
    style: { wall: 'metal', wallColour: '#a4413e', roofColour: '#a5423f', roofMaterial: 'metal', trim: '#eeeeea', garage: none }, fit: inside(base(.12)),
    add: [overhead(.74, 2.8, 3.1), overhead(.17, 2.4, 2.6), boards('right', 0, .014, 0, 3.8, '#eeeeea', 'metal', { projection: .05 }), boards('right', .986, 1, 0, 3.8, '#eeeeea', 'metal', { projection: .05 }),
      boards('front', .985, 1, 0, 3.8, '#eeeeea', 'metal', { projection: .05 })],
  }],
]);

// ================================================= Parkview Circle

P = lot(1114.17, 240.08, -2.3885, 239, 239.05, 26.75);
picture(5006, 'Parkview Circle', [1084.02, 260.09], [
  // Sage lap siding, white trim: steep garage gable with a tall attic light, then the
  // entry in the corner, a small gable over an arched window and a bigger gable behind it.
  [999282461, {
    parts: [P(-6.6, 1.5, 1, 11.4, 3, 7, 'gable', 'v'), P(-6.5, 10.5, -7.2, 1.2, 3, 7.2, 'gable', 'u'), P(3.6, 10.5, -2, 3.45, 3, 6.4, 'gable', 'v'), P(3.8, 7.4, 0, 3.5, 3, 5, 'gable', 'v')],
    style: siding('#aaa899', '#a39c8c', trim), fit: { ...P.raise(.25), outlineWalls: false }, driveway: P.drive(-2.6, 11.4, 5.4),
    add: [{ ...overhead(.225, 4.7, 2.05), lites: 8 }, gableLight(.236, .9, 3.4, 1.5), 
      { ...tall('front', .73, 1.75, .75, 1.65), style: 'arched', archRise: .75, gable: true }, pair(.885, 1.35, .75, 1.5), door(.54, '#e9e6dc', .4), porch(.47, .61, 1.3, 'none', 1, { postAt: .05, postWidth: .2, surveyedSupports: true, colour: trim }),
      ...lights('left', [.25, .5])],
    planting: [bush(.02, 1.8, .8, '#6d7f3c', 1.2)],
  }],
]);
P = lot(1116.49, 287.95, -0.8317, 237.78, 237.98, 25);
picture(5007, 'Parkview Circle', [1084.02, 260.09], [
  // Red-brown brick: small gable over the left garage door, the second door under the
  // long eave, a tall entry gable with a brick arch and an arched window under the right gable.
  [1049227873, {
    parts: [P(-7.9, 7, -8.5, 7.5, 3.4, 7.2, 'hip', 'u'), P(-7.9, -3.7, 0, 7.6, 3.4, 5.3, 'gable', 'v'), P(-.3, 6, 0, 8.6, 4.4, 6.9, 'gable', 'v'), P(2.9, 7.1, 2, 9.4, 3.4, 5.5, 'gable', 'v')],
    style: brick('#93705f', '#b3a08c', trim), fit: { ...P.raise(.25), outlineWalls: false }, driveway: P.drive(-4.2, 7.6, 6),
    add: [{ ...overhead(.15, 2.85, 2.3), lites: 4 }, { ...overhead(.395, 2.85, 2.3), lites: 4 }, vent(.15, 4.3, 'front', .5, .5, white), vent(.68, 5.5, 'front', .5, .5, white),
      { ...man(.612, 'front', '#eceae2', .95), sidelights: true, glazedPanel: { sill: .3, tint: .4 } }, boards('front', .55, .675, 2.25, 2.75, '#84503f', 'brick', { projection: .05 }), stoop(.555, .67, 1.1),
      { ...tall('front', .85, 1.35, 1.15, 1.6), style: 'arched', archRise: .65 }],
    planting: [bush(.77, 1.4, 1.1, '#3f5a26', 1), bush(.95, 1.4, 1.1, '#3f5a26', 1), { ...bed(.59, 2.3, .8, 5, '#e2bb5c', 1.7) }, bush(-.1, 2, 1, '#5b7a35', 0)],
  }],
]);
P = lot(1082.55, 297.10, 0.0472, 236.188, 235.49, 17.5);
picture(5008, 'Parkview Circle', [1084.02, 260.09], [
  // Rough limestone and white panelled gables under a big brown roof: a glazed bay at the
  // left, an arched entry hood on white columns, porch window, dark double garage door under a wide gable.
  [133179076, {
    storeys: 1.5, parts: [P(-5.3, 7.6, -6.9, 5, 4.1, 9.3, 'gable', 'u'), P(-8.6, -5.3, -6.9, 5, 4.1, 7.3, 'gable', 'u'), P(-8.4, -5.4, 0, 6.5, 4.1, 5.7, 'gable', 'v'), P(.4, 7.6, 0, 6.9, 4.1, 7.4, 'gable', 'v')],
    style: { wall: 'stone', wallColour: '#d6c6a9', wall2: { where: 'gables', material: 'stucco', colour: '#e8e7e4' }, roofColour: '#6f655c', trim },
    fit: { ...P.raise(.95), outlineWalls: false }, driveway: P.drive(4, 7, 5.4),
    add: [boards('front', .03, .165, -.1, 3.1, '#e8e7e4', 'stucco', { projection: .06 }), { ...triple(.0975, 2.0, .85, 1.75) }, porch(.205, .345, 2.2, 'gable', 2, { roofRise: 1.1, colour: trim, postWidth: .2, eave: 4, datum: 236.188, archRise: .5 }),
      { ...door(.29, '#33302e', .4), sidelights: true, h: 2.2 }, three(.43, 2.3, .75, 1.75), porch(.345, .52, 2.2, 'shed', 1, { postAt: .96, colour: trim, postWidth: .2, roofRise: .55, eave: 3.9, datum: 236.188, treadWidth: .2 }),
      overhead(.72, 5, 2.55, 'front', '#4a4340'), boards('front', .57, .87, 2.65, 3.25, '#e8e7e4', 'stucco', { projection: .05 }), gableLight(.715, .7, 4.3, .9),
      { kind: 'dormer', face: 'front', u: .42, style: 'gable', w: 3.4, wallHeight: 1.6, rise: 1.5, colour: '#e8e7e4', material: 'stucco', windowWidth: 1.2, windowHeight: 1.2, windowPanes: [2, 2] }],
    planting: [bush(.04, .8, .6, '#4f6e33', 1), bush(.13, .9, .8, '#4f6e33', 1), bush(.37, 1.4, .8, '#5f8a3a', 2.9), bush(.44, 1.4, .8, '#5f8a3a', 2.9), bush(.5, 1.2, .8, '#5f8a3a', 2.9)],
  }],
]);
P = lot(1081.90, 235.56, 3.1199, 237.604, 237.56, 19.25);
picture(5009, 'Parkview Circle', [1084.02, 260.09], [
  // Tan lap siding with limestone piers: two gabled dormers over the porch side and a
  // broad garage gable at the right, one wide tan door.
  [335304490, {
    storeys: 1.5, extra: P.outline([-7.5, 5.1], [.3, 5.1], [.3, 8.1], [7.4, 8.1], [7.4, -7.9], [-7.5, -7.9]), parts: [P(-7.5, 7.4, -7.9, 5.1, 3.1, 8.1, 'gable', 'u'), P(.3, 7.4, -2, 8.1, 2.9, 5.7, 'gable', 'v')],
    style: siding('#c4b49d', '#a39182', '#d9ccb8'), fit: { ...P.raise(.25), outlineWalls: false }, driveway: P.drive(3.9, 8, 5.4),
    add: [door(.2, '#4d4136', .3), three(.4, 1.8, .55, 1.65), boards('front', .245, .305, -.1, 2.7, '#cdb48d', 'stone', { projection: .08 }), boards('front', .1, .15, -.1, 2.7, '#cdb48d', 'stone', { projection: .08 }),
      boards('front', .515, .585, -.1, 2.7, '#cdb48d', 'stone', { projection: .12 }), boards('front', .905, .97, -.1, 2.7, '#cdb48d', 'stone', { projection: .12 }), overhead(.75, 4.7, 2.05, 'front', '#cdbda8'), vent(.76, 4.5, 'front', .5, .5, '#b9aa95'),
      porch(.02, .51, .9, 'shed', 3, { roofRise: .35, colour: '#c4b49d', postWidth: .16, treadWidth: .2 }),
      ...[.38, .53].map(u => dormer(u, 1.5, 'gable', { wallHeight: 1.5, rise: .7, windowWidth: .7, windowHeight: 1.1, setback: 1.6 }))],
    planting: [bush(.2, 1.3, .7, '#7da23c', 2), bush(.33, 1.1, .7, '#7da23c', 2), { ...bush(.07, .8, 1.1, '#5b7f38', 1.2), kind: 'cone' }, { ...bush(1.06, 1, 1.5, '#4d5f30', -.5) }],
  }],
]);

// ================================================= Litton Road
// Four twin houses to one plan: red-brown brick, a garage gable at each end, two
// overlapping gables between them with tall arched windows, and an entry in each corner.

const twinHouse = (at, floor, eave, extra) => ({
  parts: [at(-14.3, 14.3, -8.1, 5.2, eave, eave + 4.2, 'hip', 'u'), at(-14.3, -6.6, -3, 8.1, eave, eave + 2.3, 'gable', 'v'), at(6.4, 14.3, -3, 8.1, eave, eave + 2.3, 'gable', 'v'),
    at(-5.7, 0, 0, 5.24, eave, eave + 2.3, 'gable', 'v'), at(-5.6, 5.6, 0, 5.22, eave, eave + 3.8, 'gable', 'v')],
  style: { ...brick('#8b7364', '#a3917f', trim), form: 'duplex' }, fit: { ...at.raise(floor, '#8b7364', 'brick'), outlineWalls: false },
  add: [...[.13, .87].flatMap(u => [overhead(u, 4.9, 2.15, 'front', '#cfc0b2'), vent(u, 3.5, 'front', .6, .6, '#b9b4ab')]), vent(.5, 5, 'front', .6, .6, '#b9b4ab'),
    ...[.405, .59].map(u => ({ ...pair(u, 1.7, .55, 1.6), style: 'arched', archRise: .8, gable: true })), door(.29, '#6d5a4e', .3), door(.705, '#6d5a4e', .3), man(.5, 'back'), ...lights('left', [.36, .75], .9, .9, 1.2), ...lights('right', [.25, .64], .9, .9, 1.2)],
  planting: [{ ...bush(.335, 1.3, 1.5, '#5f7f38', 1.1), kind: 'cone' }, { ...bush(.655, 1.3, 1.5, '#5f7f38', 1.1), kind: 'cone' }, bush(.4, 1.2, .8, '#6f8a3c', 1.1), bush(.5, 1.4, 1, '#6b4a3c', 1.1), bush(.57, 1.2, .8, '#6f8a3c', 1.1)], ...extra,
});
P = lot(1279.70, -29.81, 1.5704, 245.767, 245.87, 21.25);
picture(5011, 'Litton Road', [1306.09, -38.42], [
  [222538185, { ...twinHouse(P, .4, 2.8), driveway: P.drive(10.4, 8, 5.4) }],
]);
P = lot(1279.95, -64.38, 1.5669, 243.907, 243.75, 21);
picture(5012, 'Litton Road', [1306.09, -38.42], [
  [845940126, { ...twinHouse(P, .75, 3.1), driveway: P.drive(-10.4, 8, 5.4) }],
], [
  [1048582067, { wall: 'brick', wallColour: '#8b7364', roofColour: '#a3917f', trim, garage: { type: 'attached', doors: 1, wide: true, side: 'left', faces: 'street', colour: '#cfc0b2' } },
    { parts: (S = lot(1279.78, -99.42, 1.5603, 242.065, 241.99, 21.25), [S(-14.3, 14.3, -8.1, 5.2, 4, 8.2, 'hip', 'u'), S(-14.3, -6.6, -3, 8, 4, 6.3, 'gable', 'v'), S(6.4, 14.3, -3, 8, 4, 6.3, 'gable', 'v'), S(-2.4, 5.2, 0, 5.3, 4, 7.3, 'gable', 'v')]) }],
]);
S = lot(1279.39, 2.80, 1.56, 246.548, 246.82, 20);
picture(5010, 'Litton Road', [1306.09, -38.42], [], [
  [677699076, { wall: 'brick', wallColour: '#8b7364', roofColour: '#a3917f', trim, garage: { type: 'attached', doors: 1, wide: true, side: 'right', faces: 'street', colour: '#cfc0b2' } },
    { parts: [S(-13.6, 13.6, -8.3, 5.6, 3, 7, 'hip', 'u'), S(-13.6, -6.1, -3, 8.2, 3, 5.3, 'gable', 'v'), S(5.6, 13.6, -3, 8.5, 3, 5.3, 'gable', 'v'), S(-2.4, 5, 0, 5.7, 3, 6.3, 'gable', 'v')] }],
]);

// ================================================= Dickinson Street and West 3rd

P = lot(-426.52, 1952.09, 1.5553, 236.38, 236.28, 20.25);
S = lot(-425.41, 1969.92, 1.5586, 236.21, 236.1, 19.25);
picture(5015, 'Dickinson Street', [-404.21, 1983.26], [
  // Bungalow with a wide front gable over a deep porch: tan siding, rust roof, grey block
  // porch walls with white posts, round gable vent.
  [308529257, {
    parts: [S(-5, 5, -9.3, -1, 3.5, 5.4, 'hip', 'v'), S(-5, 5, -4, 6.9, 3.5, 5.5, 'gable', 'v')],
    style: siding('#cdbb9b', '#a07f6f', '#ebe9e2'), fit: { ...S.raise(.75, '#7d7a75', 'block'), outlineWalls: false }, extra: S.outline([-5, 6.9], [5, 6.9], [5, -9.3], [-5, -9.3]),
    add: [craft(.02, .98, 2.4, 3, { roofRise: 1.95, eave: 3.5, datum: 236.21, rail: '#a39ba0', pier: '#8d8489', post: '#ebe9e2', fill: '#cdbb9b', stepAt: .55 }),
      tall('front', .2, 1.1, .75, 1.45), door(.49, '#6f5c48'), tall('front', .67, 1.2, .75, 1.45), pair(.87, 1.2, 1, 1), ...[.33, .64].map(u => pair(u, 1.7, .9, 1.35, 'left')), tall('left', .8, .9, .95, 1.25), stack(S.world(-.6, 3.2), 236.21, 6, '#a5644e', .8, .6)],
  }],
  // Blue-grey siding on a brick base: a side-gabled front wing with an outside brick
  // chimney, three sashes, and a corner porch on heavy brick piers.
  [425998604, {
    parts: [P(-5.3, 5.3, -9.5, .5, 3.2, 5.6, 'hip', 'v'), P(-5.3, 5.3, -.6, 7.2, 3.2, 5.8, 'gable', 'u')], extra: P.outline([-5.3, 7.2], [5.3, 7.2], [5.3, -9.5], [-5.3, -9.5]),
    style: siding('#c0cccf', '#8f9296', '#eef0ee'), fit: { ...P.raise(.6, '#7f4a3b', 'brick'), outlineWalls: false },
    add: [three(.2, 2.3, .95, 1.25), craft(.42, 1, 2.3, 2, { roofRise: 1.5, eave: 3.2, datum: 236.38, rail: '#7e4a3c', post: '#7e4a3c', postWidth: .5, postBase: { colour: '#7e4a3c', width: .8, height: .95, toGrade: true, material: 'brick' }, fill: '#dfe3e2', stepAt: .75 }),
      door(.6, '#e9e9e4'), tall('front', .82, 1.3, .9, 1.35), tall('left', .8, .6, 1.4, .9), tall('left', .3, .9, .9, 1.3), P.chimney(-4.6, 3.2, 6.6, '#8a4b3a', .7, .6), boards('left', .69, .77, -.1, 4.2, '#8a4b3a', 'brick', { projection: .18 })],
  }],
]);
P = lot(-423.68, 1989.55, 1.5431, 236.24, 236.07, 17.75);
picture(5014, 'Dickinson Street', [-404.21, 1983.26], [
  // Olive bungalow, white trim and knee braces, dark roof: gabled porch on tapered white
  // columns and olive piers, white panel rail, maroon door, unpainted deck steps at the left.
  [982328328, {
    parts: [P(-3.1, 5.2, -7.4, 5, 3.9, 5.9, 'gable', 'v')], extra: P.outline([-3.1, 5], [5.2, 5], [5.2, -7.4], [-3.1, -7.4]),
    style: siding('#77786a', '#584a45', '#e8e9e4'), fit: { ...P.raise(.95, '#57594f', 'block'), outlineWalls: false },
    add: [craft(.13, .93, 2.4, 2, { roofRise: 1.35, eave: 3.75, datum: 236.24, rail: '#eceee9', pier: '#77786a', skirt: '#4d4f47', postWidth: .4, postShape: 'tapered', fill: '#77786a', stepAt: .2, stepWidth: 2.2, deckColour: '#8d8172' }),
      triple(.29, 1.3, .8, 1.35), door(.445, '#6b2c33'), triple(.73, 1.3, .8, 1.35), vent(.5, 4, 'front', .4, .5, '#5c5d52'), ...lights('right', [.25, .6], .9)],
  }],
], [
  // White house behind the trees: dark shutters under a blue-green steel roof.
  [10745109, { wall: 'siding', wallColour: '#e9ebee', roofColour: '#4d7c7d', roofMaterial: 'metal', trim, shutters: '#434a55', porch: 'stoop' }, {}, 4750],
]);
P = lot(-381.21, 2136.98, -1.7093, 232.08, 232.08, 16.25);
picture(5016, 'West 3rd Street', [-388.82, 2164.4], [
  // Red brick with white gables and a rust roof; the south end has a gabled brick porch
  // with a pierced brick rail.
  [46151804, {
    parts: [P(-9.5, 6.9, -4.4, 4.1, 3.3, 5.3, 'gable', 'u')], extra: P.outline([-9.5, 4.1], [6.9, 4.1], [6.9, -4.4], [-9.5, -4.4]),
    style: { wall: 'brick', wallColour: '#95594b', wall2: { where: 'gables', material: 'siding', colour: '#efefec' }, roofColour: '#85584e', trim: '#efefec' }, fit: { ...P.raise(.4), outlineWalls: false },
    add: [craft(.02, .56, 2.6, 2, { face: 'right', roofRise: 1.35, rail: '#95594b', post: '#95594b', postWidth: .5, postBase: { colour: '#95594b', width: .52, height: .95, toGrade: true, material: 'brick' }, fill: '#efefec', stepAt: .9 }),
      tall('right', .14, 1.2, .8, 1.3), man(.36, 'right', '#efefec'), tall('right', .74, .95, .7, 1.35), vent(.5, 3.9, 'right', .45, .6, '#a9a49b'), ...lights('front', [.2, .42, .7], 1, .8, 1.3), man(.56, 'front', '#efefec')],
  }],
], [
  [247444043, { wall: 'brick', wallColour: '#955b4b', roofColour: '#777c85', trim: '#e9e9e4', porch: 'none' }],
]);
picture(5018, 'West 3rd Street', [-388.82, 2164.4], [], [
  // Craftsman house on the corner: taupe siding, pale roof, one gabled dormer over the south porch.
  [640715278, { wall: 'siding', wallColour: '#cbc6b9', roofColour: '#a7a39c', trim, porch: 'full', dormers: { count: 1, style: 'gable' } }, { extra: { front: 3.1719 } }],
]);
picture(5026, 'Dickinson Street', [-407.07, 1592.97], [], [
  // Little white outbuilding behind the lane: tan roof, gable just above the fence.
  [352565653, { wall: 'siding', wallColour: '#e4e4de', roofColour: '#bda592', trim }],
]);
P = lot(-428.09, 1592.65, 1.5561, 232.819, 232.82, 19.5);
picture(5027, 'Dickinson Street', [-407.07, 1592.97], [
  // Two-car garage in white lap siding, gable to the street, a lantern between the doors.
  [845405743, {
    from: 'house', kind: 'garage', style: siding('#efefea', '#6b6660', trim, { garage: none }), fit: base(.08), driveway: P.drive(0, 3.9, 7.6),
    add: [...[.22, .78].map(u => ({ ...overhead(u, 3, 2.25), lites: 4 })), man(.3, 'back')],
  }],
]);
P = lot(-424, 1569.5, 1.5708, 233.03, 232.97, 14);
picture(5028, 'Dickinson Street', [-407.07, 1592.97], [
  // White clapboard cottage square to the street, brown roof, attic light in the south gable, porch at the north end.
  [831984948, {
    extra: { front: 1.5708, ...P.outline([-6.5, 3.8], [5.5, 3.8], [5.5, -3.8], [-6.5, -3.8]) }, parts: [P(-6.5, 5.5, -3.8, 3.8, 3.6, 5.6, 'gable', 'u')],
    style: siding('#e8eaec', '#70574f', trim), fit: { ...P.raise(.55, '#8f8c86', 'block'), outlineWalls: false },
    add: [tall('front', .13, .95, .65, 1.7), tall('front', .43, 1.2, .6, 1.7), tall('front', .8, .95, .65, 1.7), tall('left', .56, .95, .65, 1.6), tall('left', .27, .7, 1.2, .9), man(.1, 'left'), gableLight(.46, .75, 3.2, 1, 'left'),
      porch(0, 1, 2.3, 'shed', 3, { face: 'right', roofRise: .6, colour: '#8d9aa3', postColour: trim, postWidth: .3, railing: true, solidRail: true, stepAt: .5, skirtColour: '#8d9aa3' }), man(.5, 'right', '#eeeeea'), tall('right', .2, 1, .7, 1.5), tall('right', .8, 1, .7, 1.5)],
  }],
]);
picture(5025, 'Dickinson Street', [-407.07, 1592.97], [], [
  // Big two-storey house behind the maples: taupe siding, white trim, limestone base.
  [23720755, { wall: 'siding', wallColour: '#cec7bb', roofColour: '#8b8681', trim, foundation: 'stone' }, (S = lot(-384.81, 1574.63, -1.5403, 234.635, 234.75, 16.5), { parts: [S(-9.9, 9.9, -3.4, 8.1, 6.4, 9.6, 'hip', 'u'), S(2.9, 9.9, -8.2, 6, 6.4, 9.3, 'gable', 'v')] })],
]);

// ================================================= Grandview Street

P = lot(-1263.50, 1307.72, -1.548, 226.948, 227.31, 26.5);
picture(5021, 'Grandview Street', [-1293.13, 1313.15], [
  // Long pale-yellow ranch, dark green shutters; the garage end is white with two closed white doors.
  [76336558, {
    style: siding('#f0eac2', '#8f8c86', trim), fit: P.raise(.45, '#e9e7dd'), driveway: P.drive(-7.9, 4.9, 6),
    add: [boards('front', 0, .336, -.1, 2.7, '#eeeeea', 'siding', { projection: .012 }), ...[.112, .247].map(u => overhead(u, 2.6, 2.15, 'front', '#f3f3ee')),
      shut(triple(.48, 2.15, .75, 1.35), '#3f4d47'), { ...door(.641, '#54665c', .3), glazedPanel: { sill: .3, tint: .5 } }, stoop(.61, .675, 1.2), shut(tall('front', .727, .85, 1, .95), '#3f4d47'), shut(tall('front', .888, .95, .75, 1.3), '#3f4d47'),
      ...lights('right', [.3, .7], .9, .9, 1.1)],
    planting: [bush(.34, 3.3, 1.4, '#426329', .8), bush(.475, 3, 1, '#426329', .8), { ...bush(.575, 1.2, 2, '#6b8f35', .8), kind: 'cone' }, bush(.86, 3.4, .6, '#6f8a45', .7), bush(.7, 1, .5, '#a2694f', .7)],
  }],
]);
P = lot(-1320.94, 1307.73, 1.598, 224.403, 224.7, 25.5);
picture(5024, 'Grandview Street', [-1293.13, 1313.15], [
  // Brick ranch, white panels under the picture windows; a white-sided gable wing at the
  // right with black shutters, brick steps and a corner porch between them.
  [79309798, {
    parts: [P(-10.2, 3.6, -6.7, 4.9, 3.1, 5, 'gable', 'u'), P(3.4, 10.2, -6.7, 7.4, 3.1, 5.1, 'gable', 'v')], extra: P.outline([-10.2, 4.9], [3.4, 4.9], [3.4, 7.4], [10.2, 7.4], [10.2, -6.7], [-10.2, -6.7]),
    style: brick('#8b6156', '#918c86', '#f0f0ec'), fit: { ...P.raise(.6), outlineWalls: false },
    add: [boards('front', .67, 1, -.1, 4.6, '#eef0f0'), boards('right', 0, 1, -.1, 4.6, '#eef0f0'), shut(pair(.2, 1.6, .75, 1.3), '#25272b'), boards('front', .16, .24, -.05, .7, '#eef0f0'), shut(tall('front', .33, .9, 1.1, .95), '#25272b'), triple(.46, 1.7, .5, 1.6),
      door(.6, '#7d3a35'), porch(.53, .665, 2.4, 'shed', 1, { roofRise: .35, postAt: .06, colour: '#f0f0ec', postWidth: .14, concreteColour: '#9c5b4c', treadWidth: 1.2 }), ...[.76, .89].map(u => shut(tall('front', u, .8, .6, 1.25), '#25272b')), vent(.83, 3.5, 'front', .4, .35, '#a5a5a0')],
    planting: [bush(.13, 1.6, 1, '#48582f', .9), bush(.28, 2.2, 1.1, '#48582f', .9), bush(.51, 1.6, 1.3, '#3c4d2a', 1.2)],
  }],
]);
picture(5022, 'Grandview Street', [-1293.13, 1313.15], [], [
  // Orange-buff brick over a garage basement, white gable to the street.
  [72962697, { wall: 'brick', wallColour: '#bf8c6c', wall2: { where: 'gables', material: 'siding', colour: '#eeeeea' }, roofColour: '#8d827a', trim, garage: { type: 'tuck-under', doors: 2, wide: false, side: 'left', faces: 'street', colour: '#eeeeea' } }],
]);
picture(5023, 'Grandview Street', [-1293.13, 1313.15], [], [
  [71386451, { wall: 'brick', wallColour: '#8d5b4b', wall2: { where: 'gables', material: 'siding', colour: '#e9ebea' }, roofColour: '#a29d95', trim, garage: { type: 'attached', doors: 1, wide: true, side: 'left', faces: 'street', colour: '#eeeeea' } }],
]);

// ================================================= Fairchild and Boyd Streets

P = lot(-477.50, 466.90, -1.5861, 223.396, 223.67, 16);
picture(5029, 'Fairchild Street', [-498.96, 484.19], [
  // Ranch with a brick wainscot under white siding, black shutters, rust-red door set back, white garage door at the left.
  [528, {
    style: siding('#efefe9', '#a59d94', trim), fit: P.raise(.35), driveway: P.drive(-7.8, 4.9, 3.6),
    add: [boards('front', .235, .925, -.1, 1.15, '#ad6552', 'brick', { projection: .05 }), overhead(.105, 3, 2.05, 'front', '#f1f1ec'), shut(triple(.335, 2.2, 1.05, 1.15), '#2b2c2d'), door(.497, '#8d4b3d', .3), stoop(.46, .54, 1.2),
      shut(tall('front', .66, .9, 1.1, 1), '#2b2c2d'), shut(tall('front', .79, .9, 1.1, 1), '#2b2c2d'), tall('front', .965, .45, 1.1, .8), tall('right', .3, .9, 1.1, .9), tall('right', .75, .9, 1.1, .9)],
    planting: [bush(.19, 2.4, 1.3, '#8fa45a', 1), bush(.32, 1.6, .5, '#7d9a4a', .9), bush(.53, 1.1, .7, '#9aa84b', 1.6), bush(.82, 2, 1.1, '#7f9a5c', 1)],
  }],
]);
P = lot(-473.95, 492.00, -1.5437, 222.481, 223.18, 19.5);
picture(5030, 'Fairchild Street', [-498.96, 484.19], [
  // Blue-grey lap siding with navy shutters, white oval-light door on a low stoop, white garage door and pale blue side door behind the carport.
  [538, {
    style: siding('#b9c1ca', '#74777b', '#eef0f0'), fit: P.raise(.25, '#5f7890'), driveway: P.drive(-8.2, 7.4, 4.6),
    add: [overhead(.115, 2.9, 2.05), man(.21, 'front', '#a9c4db', .85), shut(triple(.365, 2.7, .8, 1.25), '#2c3846'), { ...door(.545, '#eceeec', .3), glazedPanel: { sill: .5, tint: .4 } }, stoop(.5, .64, 1.4, { concreteColour: '#c9b9a0' }),
      ...[.7, .87].map(u => shut(pair(u, 1.35, .8, 1.25), '#2c3846')), boards('front', .72, 1, -.6, .1, '#56708a', 'block')],
  }],
], [
  // Steel carport over the drive, ivory panels.
  [535, { wall: 'metal', wallColour: '#dcd9cd', roofColour: '#e3e0d6', roofMaterial: 'metal', trim: '#c9c6bb' }, {}, 5029],
]);
P = lot(-519.85, 495.70, 1.5913, 223.343, 223.57, 19.5);
picture(5031, 'Fairchild Street', [-498.96, 484.19], [
  // Pale-yellow split level under a low hip: overhanging garage block at the left, half-basement windows, black glazed door.
  [544, {
    style: siding('#ebe3c2', '#9c9187', '#f0efe8'), fit: P.raise(.45), driveway: P.drive(-7.4, 5, 3.6),
    add: [overhead(.12, 2.7, 1.75, 'front', '#ecead9'), boards('front', 0, .245, 1.65, 4, '#ebe3c2', 'siding', { projection: .16 }), pair(.38, 2, 2.05, 1.1), pair(.39, 1.2, .02, .7), pair(.79, 2, 2.05, 1.1), pair(.79, 1.2, .02, .7), { ...door(.535, '#2b2b2e', .3), glazedPanel: { sill: .3, tint: .5 } },
      ...lights('left', [.4], .9, 2.1, 1), ...lights('right', [.3, .7], .9, 2.1, 1)],
    planting: [bush(.26, 2.1, 1.9, '#3f5a2c', .9), bush(.36, 1.4, .8, '#5b7a3c', .8), bush(.62, 2.6, .5, '#6f7d4b', .8), bush(.85, 2.6, .5, '#6f7d4b', .8)],
  }],
]);
P = lot(-521.10, 472.30, 1.5968, 224.717, 224.8, 20.75);
picture(5032, 'Fairchild Street', [-498.96, 484.19], [
  // Sage-tan ranch under a dark plum steel roof, black shutters, red door with a stained wood ramp rail, white garage door.
  [533, {
    style: { ...siding('#aba897', '#5f4c53', '#e9e9e2'), roofMaterial: 'metal' }, fit: P.raise(.4), driveway: P.drive(-7, 3.1, 6.4),
    add: [overhead(.137, 2.7, 2.05), { ...shut(tall('front', .445, 2.1, .75, 1.3), '#2c2c30'), style: 'picture', panes: [4, 3] }, door(.58, '#a02e35', .3), porch(.545, .672, 1.6, 'none', 0, { deckColour: '#8a5545', postColour: '#8a5545', colour: '#8a5545', railing: true, stepAt: .5 }),
      { ...shut(tall('front', .83, 1.75, .75, 1.35), '#2c2c30'), style: 'picture', panes: [2, 1] }, ...lights('right', [.3, .7], 1, .9, 1.1)],
    planting: [bush(.7, .8, 1.5, '#4d6b3a', .7), bush(.36, .7, .5, '#b05a73', 1), bush(.42, .7, .5, '#d9d3c9', 1)],
  }],
]);
P = lot(-564.00, 471.90, -1.5328, 224.24, 224.29, 18.75);
picture(5033, 'Boyd Street', [-586.16, 454.11], [
  // Tan lap siding, white panel shutters, rosy-brown hip roof; wide white garage door and a white storm door beside it.
  [531, {
    style: siding('#cabfab', '#b0998b', '#f0efe9'), fit: P.raise(.5), driveway: P.drive(-7.5, 5, 5.6),
    add: [overhead(.13, 4.7, 2.2), { ...door(.4, '#e9e9e4', .2), glazedPanel: { sill: .3, tint: .55 } }, stoop(.36, .46, 1.3), shut(triple(.6, 2.2, .75, 1.35), '#f0efe9'), shut(tall('front', .855, .85, .75, 1.35), '#f0efe9'),
      tall('left', .5, .95, .85, 1.35), pair(.9, .9, -.35, .5)],
    planting: [bush(.5, 1.6, .7, '#66793f', 1), bush(.6, 2.2, .7, '#66793f', 1)],
  }],
], [
  [545, { wall: 'siding', wallColour: '#a6a28b', roofColour: '#a48d80', trim: '#eceae2', garage: { type: 'attached', doors: 1, wide: true, side: 'left', faces: 'street', colour: '#eceae2' } }, {}, 5031],
]);

P = lot(-609.35, 471.50, 1.5675, 224.443, 224.64, 19.75);
picture(5034, 'Boyd Street', [-586.16, 454.11], [
  // Sage ranch, white panel shutters: white double garage door in the front block at the
  // right, long red-brown deck with a black baluster rail along the set-back left part.
  [532, {
    parts: [P(-10.4, 10.4, -4.7, 3.2, 3, 4.5, 'hip', 'u'), P(5.4, 10.4, -4.7, 4.7, 3, 4.4, 'hip', 'v')], extra: P.outline([-10.4, 3.2], [5.4, 3.2], [5.4, 4.7], [10.4, 4.7], [10.4, -4.7], [-10.4, -4.7]),
    style: siding('#8d9286', '#948c86', '#ecece6'), fit: { ...P.raise(.55, '#7d8177'), outlineWalls: false }, driveway: P.drive(7.9, 4.7, 4.8),
    add: [overhead(.88, 4.2, 2.1), shut(tall('front', .11, .85, .8, 1.25), '#e6e6de'), shut(tall('front', .27, 1.15, .8, 1.25), '#e6e6de'), { ...door(.38, '#ecece6', .3), glazedPanel: { sill: .3, tint: .5 } }, shut(triple(.61, 2.1, .8, 1.25), '#e6e6de'),
      porch(.235, .69, 1.6, 'none', 0, { deckColour: '#7d4c40', colour: '#7d4c40', postColour: '#7d4c40', balusterColour: '#33302e', railing: true, stepAt: .88, skirtColour: '#7d4c40' }), tall('right', .35, .6, 1, 1.2)],
    planting: [bush(.04, 2.2, 1.2, '#4c6432', .9), bush(.67, .8, .5, '#7d9a4a', .9)],
  }],
]);
// One long tan house: the bedroom end (mapped as a separate garage) and the garage end meet in the middle.
P = lot(-609.20, 454.55, 1.5676, 224.74, 224.74, 19.75);
S = lot(-609.40, 442.05, 1.6012, 225.29, 225.29, 20.25);
picture(5035, 'Boyd Street', [-586.16, 454.11], [
  [521, {
    from: 'garage', kind: 'house', storeys: 1, parts: [P(-2.1, 8.2, -4.7, 4.7, 3.8, 5.3, 'hip', 'u'), P(3, 8.2, -4.7, 4.7, 3.8, 5.3, 'gable', 'u')], extra: P.outline([-2.1, 4.7], [8.2, 4.7], [8.2, -4.7], [-2.1, -4.7]),
    style: siding('#aea797', '#8d7b74', '#e6e4dc', { garage: none, chimney: 'none' }), fit: { ...P.raise(1.4, '#a39c8c'), outlineWalls: false },
    add: [...[.227, .517].map(u => shut(tall('front', u, .85, .75, 1.3), '#57534e')), triple(.85, 2.2, .75, 1.3), boards('front', 0, 1, -1.2, .1, '#aea797'), ...lights('left', [.3, .7], .9, .8, 1.3)],
    planting: [bush(.12, 1.3, .8, '#5b7040', .8), { ...bush(.33, 1.4, 1.9, '#754f49', 2), kind: 'cone' }, bush(.6, 3, .6, '#6d8060', .8)],
  }],
  [514, {
    parts: [S(-4.3, 5.2, -4.6, 4.7, 3.3, 4.8, 'hip', 'u'), S(-4.3, .6, -4.6, 4.7, 3.3, 4.8, 'gable', 'u')], extra: S.outline([-4.3, 4.7], [5.2, 4.7], [5.2, -4.6], [-4.3, -4.6]),
    style: siding('#aea797', '#8d7b74', '#e6e4dc', { chimney: 'none' }), fit: { ...S.raise(.9, '#a39c8c'), outlineWalls: false }, driveway: S.drive(1.4, 4.7, 4.8),
    add: [overhead(.6, 4.3, 2.1), { ...door(.196, '#4d4a47', .2), glazedPanel: { sill: .25, tint: .5 } }, porch(.13, .47, 1.5, 'none', 0, { railing: [0, .62], colour: '#eeeeea', postColour: '#eeeeea', stepAt: .82, concreteColour: '#a9a294' }), ...lights('right', [.3, .7], .9, .8, 1.2)],
  }],
]);

// ================================================= West Polk Street and State Street

P = lot(-811.86, 1341.52, -3.1059, 234.919, 234.93, 24);
S = lot(-789.59, 1341.61, -3.1207, 234.35, 234.35, 23.5);
picture(5036, 'West Polk Street', [-815.69, 1367.6], [
  // White duplex, one long brown roof: four sashes in each wing, a recessed porch between them behind three flat arches.
  [153102082, {
    parts: [P(-3.1, 10.4, -7.2, 7.2, 2.6, 5.3, 'gable', 'u')], extra: P.outline([-3.1, 7.2], [1.4, 7.2], [1.4, 5.6], [5.9, 5.6], [5.9, 7.2], [10.4, 7.2], [10.4, -7.2], [-3.1, -7.2]),
    style: { ...siding('#e8eaea', '#8b7c72', trim, { garage: none }), form: 'duplex' }, fit: P.raise(.3), walk: P.walk(5, 8),
    add: [...[.105, .225, .775, .895].map(u => pair(u, 1.55, .65, 1.35)), door(.47, '#e6e6e2', .3), door(.55, '#e6e6e2', .3), tall('front', .385, .8, .75, 1.3), tall('front', .615, .8, .75, 1.3),
      porch(.334, .666, 1.7, 'none', 4, { fittedSupports: true, surveyedSupports: true, colour: '#eeeeea', postWidth: .2, archRise: .35, archesBetweenPosts: true, concreteColour: '#a5826c', stepAt: .5 })],
    planting: [bush(.02, 1, 1, '#7f9a4a', .8), bush(.17, 2.2, 1.2, '#5f4542', 1), bush(.33, 1.7, 1.7, '#8aa63c', 1.3), bush(.85, 1.6, .7, '#5f4542', 1)],
  }],
  // White house next door: gabled wing to the street, garage door in the set-back left part, grey roofs.
  [92508978, {
    parts: [S(.6, 8.6, -8.5, 8.5, 3.2, 5.2, 'gable', 'v'), S(-8.8, .8, -8.5, 1.7, 2.9, 4.8, 'gable', 'u')], style: siding('#e8eaec', '#85878a', trim), fit: { ...S.raise(.25), outlineWalls: false }, driveway: S.drive(-4.3, 1.7, 5),
    add: [overhead(.255, 4, 2.1, 'front', '#dfe1e1'), tall('front', .47, .55, 1, .95), pair(.77, 1.6, .75, 1.3), ...[.7, .88].map(u => tall('left', u, .75, .75, 1.3)), vent(.77, 3.6, 'front', .4, .5, '#c9cbcc')],
  }],
], [
  // Row of open garage bays behind the duplexes.
  [588565685, { wall: 'siding', wallColour: '#e9eaea', roofColour: '#8c837d', trim: '#e2e3e3', garage: { type: 'none', doors: 0 } }, {}, 5038],
]);
S = lot(-820.78, 1392.88, 1.4174, 234.3, 234.24, 15.5);
picture(5037, 'West Polk Street', [-815.69, 1367.6], [
  // Small hip-roofed house facing Polk Street: taupe lap siding, a full porch on tapered
  // white posts over cream piers, white picket rail, varnished door, wooden steps.
  [353195267, {
    extra: { front: -.1534 }, parts: [S(-8, 8, -3.7, 3.7, 3.5, 5.3, 'hip', 'u')],
    style: mainPorch(siding('#aca296', '#75675e', '#eceae2', { garage: none })), fit: { ...S.raise(.9, '#a39c8c', 'block'), outlineWalls: false },
    add: [under(0, 1, 2.2, 2, { postColour: '#eceae2', postWidth: .34, postShape: 'tapered', postBase: { colour: '#c9bd9c', width: .55, height: .8, toGrade: true, material: 'stucco' }, railing: true, stepAt: .28, deckColour: '#8b7c6a', skirtColour: '#8b8577' }),
      tall('front', .1, .95, .6, 1.4), { ...door(.31, '#7a4a2c', .3), glazedPanel: { sill: .35, tint: .4 } }, tall('front', .66, .85, .6, 1.45), ...lights('left', [.3, .7], .95, .7, 1.3), ...lights('right', [.35, .75], .95, .7, 1.3)],
    planting: [bush(.62, 2.8, 1.2, '#3d5528', 3), bush(.92, 1.2, 1.3, '#5b7540', 3)],
  }],
]);
P = lot(-835.06, 1340.82, -3.1194, 235.457, 235.55, 25.5);
picture(5038, 'West Polk Street', [-815.69, 1367.6], [
  // White cottage: gabled front wing with three sashes, a flat pergola porch at its left,
  // a lean-to porch along its right side, tufts of tan grass.
  [114264735, {
    parts: [P(-7.6, 7.6, -7.9, 1, 2.6, 5.6, 'gable', 'u'), P(-3, 5.8, -3, 7.8, 2.6, 5.1, 'gable', 'v')], extra: P.outline([-7.6, 1], [-3, 1], [-3, 7.8], [5.8, 7.8], [5.8, 1], [7.6, 1], [7.6, -7.9], [-7.6, -7.9]),
    style: siding('#ecedec', '#9a8177', trim), fit: { ...P.raise(.3) },
    add: [three(.75, 2.4, .7, 1.3), porch(.67, .99, 3.2, 'flat', 3, { face: 'left', colour: trim, postWidth: .22, concreteColour: '#a5826c' }), door(.16, '#5d5752', .3), porch(.01, .42, 1.9, 'shed', 3, { face: 'right', roofRise: .5, colour: trim, postWidth: .2, concreteColour: '#a5826c' }),
      pair(.13, 1.5, .7, 1.25, 'right'), man(.31, 'right', '#5d5752'), tall('right', .51, .85, .65, 1.35), tall('right', .7, .55, 1, .8), tall('right', .89, .8, .7, 1.2), vent(.592, 3.9, 'front', .4, .4, '#c9cbcc')],
    planting: [bush(.04, 2.2, 1.2, '#b59a72', 4.3), bush(.33, 1.6, 1, '#b59a72', 1), bush(.5, 2.2, 1, '#55663c', .9), bush(.72, 1.6, .8, '#7d7a50', .9), bush(1, 2, 1.7, '#bd9f74', 1.5)],
  }],
]);

// ================================================= East Bridge Street

P = lot(1638.01, 1413.38, -3.0957, 227.33, 227.38, 17.5);
S = lot(1652.11, 1408.03, 3.1255, 226.53, 226.53, 22.5);
picture(5039, 'East Bridge Street', [1631.98, 1435.34], [
  // Dark grey bungalow, hip roof with a gable over the porch at the right, white storm door and white-cased windows.
  [2424954827, {
    parts: [P(-4, 3.8, -3.7, 2.2, 3, 4.9, 'hip', 'u')], extra: P.outline([-4, 2.2], [3.8, 2.2], [3.8, -3.7], [-4, -3.7]),
    style: siding('#76726a', '#56514e', '#e6e6e0'), fit: { ...P.raise(.35, '#6d6962'), outlineWalls: false },
    add: [porch(.32, .99, 1.6, 'gable', 2, { roofRise: 2, eave: 3, datum: 227.33, colour: '#615c55', postWidth: .2, gableFill: true, gableColour: '#76726a', gableMaterial: 'siding', deckColour: '#5d554e' }), tall('front', .18, .95, .55, 1.4), { ...door(.5, '#ecece8', .2), glazedPanel: { sill: .55, tint: .5 } }, tall('front', .83, .85, .55, 1.4),
      P.chimney(-.6, -.8, 6, '#6d5b52'), ...lights('left', [.3, .65], .8, .7, 1.3)],
  }],
  // White ribbed-steel mobile home, end-on, brown roof, a little covered deck half way along.
  [2250762728, {
    parts: [S(-2.6, 2.6, -10.3, 10.3, 3, 3.55, 'gable', 'v')], style: { ...siding('#e9ecef', '#97796b', '#8f9094'), wall: 'metal', form: 'mobile', wall2: { where: 'gables', material: 'siding', colour: '#a3a6aa' } }, fit: { ...S.raise(.6, '#eceeef') },
    add: [porch(.56, .71, 1.6, 'shed', 2, { face: 'left', roofRise: .25, colour: '#8b8377', postWidth: .12, deckColour: '#7d7468', skirt: 'lattice', skirtColour: '#d9dad8' }), man(.64, 'left'), tall('left', .5, .6, 1.2, .6), tall('left', .25, .9, .9, 1), tall('right', .3, .9, .9, 1), tall('right', .7, .9, .9, 1)],
  }],
], [
  [2419653609, { wall: 'metal', wallColour: '#8d7f73', roofColour: '#8b8782', trim: '#8d7f73' }],
]);
P = lot(1654.59, 1449.97, -0.025, 227.09, 227.09, 12.75);
picture(5040, 'East Bridge Street', [1631.98, 1435.34], [
  // Highview Baptist Church: white lap siding, rose steel roof, gabled entry portico on the west end.
  [2271915436, {
    from: 'house', kind: 'church', roofType: 'gable', parts: [P(-9.2, 9.2, -5.1, 5.2, 4.4, 7.1, 'gable', 'u')], style: { ...siding('#eceeee', '#a5716f', trim), roofMaterial: 'metal', metalPanelWidth: .4 }, fit: { ...P.raise(.9, '#e2e4e4', 'block'), blankFaces: ['front', 'back', 'left', 'right'], noSign: true },
    add: [...[.17, .38, .62, .83].map(u => tall('front', u, .75, 1, 1.3)), ...[.17, .38, .62, .83].map(u => tall('back', u, .75, 1, 1.3)), porch(.24, .76, 3.4, 'gable', 2, { face: 'right', roofRise: 1.5, colour: trim, postWidth: .4, gableFill: true, gableColour: '#eceeee', gableMaterial: 'siding', stepAt: .5, concreteColour: '#cfcac0' }),
      { ...man(.5, 'right', '#eeeeea', 1.8), double: true, glass: true }, vent(.5, 5.2, 'right', .6, .6, '#b9b4ab')],
  }],
]);
P = lot(1607.24, 1412.43, 3.1228, 228.98, 228.98, 19);
picture(5041, 'East Bridge Street', [1631.98, 1435.34], [
  // White farmhouse on the corner, pale steel roof: side-gabled front with black shutters
  // and a blue door, awning on the end window, a lower back wing and a white carport behind.
  [2362646091, {
    parts: [P(-4.6, 7.2, 3.3, 8, 3, 4.9, 'gable', 'u'), P(-1, 7.2, -.8, 3.4, 2.9, 3.9, 'gable', 'u')], extra: P.outline([-4.6, 8], [7.2, 8], [7.2, -.8], [-1, -.8], [-1, 3.3], [-4.6, 3.3]),
    style: { ...siding('#ebedee', '#b9bcc0', trim), roofMaterial: 'metal' }, fit: { ...P.raise(.45, '#77797c', 'block'), outlineWalls: false },
    add: [porch(.02, .3, 1.4, 'shed', 3, { roofRise: .35, ...iron('#55585c'), concreteColour: '#b9b2a6' }), shut(tall('front', .16, .85, .7, 1.4), '#2c3034'), shut(tall('front', .4, .85, .7, 1.4), '#2c3034'), door(.58, '#66839b', .3), stoop(.52, .64, 1.1), shut(tall('front', .78, .85, .7, 1.4), '#2c3034'),
      { ...pair(.27, 1.4, .95, 1.05, 'right'), awning: { colour: '#6f8291', depth: .7, drop: .35 } }, pair(.7, 1.2, 1.1, .8, 'right'), porch(0, .69, 6.5, 'flat', 4, { face: 'back', eaveDrop: .3, colour: trim, postWidth: .24, treadWidth: .2, floorOffset: -.35, concreteColour: '#b9b2a6' })],
    planting: [bush(.95, 1.2, .5, '#55703a', .5)],
  }],
]);

// ================================================= Elm Street

P = lot(357.39, 1440.55, -1.5862, 241.15, 241.15, 15);
S = lot(364.65, 1454.00, -1.5576, 240.553, 240.48, 22.25);
picture(5042, 'Elm Street', [338.42, 1451.82], [
  // White clapboard on brick: gabled wing at the left with a small awninged window, then a
  // hip-roofed part with a corner porch on brick piers, white rail and a lattice screen.
  [497105048, {
    parts: [P(-5.6, 5.6, -7.4, 2.7, 3.7, 6, 'hip', 'v'), P(-5.5, .3, -3, 7.4, 3.9, 5.7, 'gable', 'v')], extra: P.outline([-5.5, 7.4], [.3, 7.4], [.3, 2.7], [5.6, 2.7], [5.6, -7.4], [-5.5, -7.4]),
    style: siding('#e8ebea', '#a2a19e', trim), fit: { ...P.raise(.85, '#8d5f51', 'brick') },
    add: [{ ...tall('front', .3, .75, .75, .85), awning: { colour: '#dfe2e0', depth: .6, drop: .7 } }, vent(.262, 3.9, 'front', .35, .4, '#c9cbcb'), tall('right', .2, .9, .6, 1.5), porch(.53, .99, 2.2, 'shed', 2, { roofRise: .5, colour: trim, postColour: trim, postWidth: .3, postShape: 'tapered', postBase: { colour: '#8d5f51', width: .5, height: .85, toGrade: true, material: 'brick' }, railing: [.35, .95], stepAt: .15, skirt: 'lattice' }),
      door(.66, '#e6e8e6', .3), tall('front', .84, .9, .6, 1.4), ...[.55, .8].map(u => tall('right', u, .8, .6, 1.4)), ...lights('left', [.3, .6], .9, .7, 1.4)],
    planting: [bush(.62, 1.6, .5, '#6f8a45', 3)],
  }],
  // Orange-red brick, long hip roof in mauve steel, narrow end to the street.
  [347125550, {
    parts: [S(-4.8, 4.8, -16.9, 16.9, 3.1, 5, 'hip', 'v')], style: { ...brick('#ab705b', '#93817f', '#eeeeea', { garage: none }), roofMaterial: 'metal' }, fit: S.raise(.35), add: [tall('front', .27, .9, .95, 1.15), tall('front', .72, .9, .95, 1.15), ...[.15, .4, .62, .85].map(u => tall('right', u, .9, .9, 1.15)), man(.52, 'right'), stoop(.49, .55, 1.2, { face: 'right' }), ...[.2, .5, .8].map(u => tall('left', u, .9, .9, 1.15))],
    planting: [bush(.48, 2.2, 1.7, '#4c6b33', .9)],
  }],
]);
P = lot(357.67, 1477.93, -1.5461, 240.21, 240.13, 15.25);
picture(5043, 'Elm Street', [338.42, 1451.82], [
  // Pale grey board siding with a tan brick front, rose steel roof with a grey front gable.
  [56498365, {
    parts: [P(-4.9, 4.9, -7.9, 2, 3.8, 5.7, 'hip', 'v'), P(-4.9, 4.9, -3, 7.9, 3.8, 5.7, 'gable', 'v')], style: { ...siding('#bcbec3', '#a56e6e', '#e6e6e2'), roofMaterial: 'metal' }, fit: P.raise(.7, '#a9aaad'),
    add: [boards('front', 0, 1, -.1, 2.9, '#ae9478', 'variegated-brick'), ...[.28, .55].map(u => tall('front', u, .5, .8, 1.5)), man(.8, 'front', '#e6e6e2'), man(.125, 'left'), porch(.05, .3, 1.3, 'none', 0, { face: 'left', deckColour: '#8d857a', railing: [0, .3], colour: '#8d857a', stepAt: .85 }), tall('left', .23, .65, .65, 1.25), tall('left', .555, .8, .95, 1), tall('left', .875, .75, .6, 1.4), ...[.3, .7].map(u => tall('right', u, .8, .8, 1.3))],
  }],
], [
  // Tan brick front beyond the maple.
  [924030047, { wall: 'brick', wallColour: '#c6b08d', roofColour: '#cfccc4', trim: '#d9d3c5' }],
]);

// ================================================= Bryan Street

P = lot(-341.80, 1246.57, 3.1352, 236.43, 236.43, 18.5);
picture(5044, 'Bryan Street', [-355.96, 1266.34], [
  // White clapboard cottage, near-white shingles, storm door over concrete steps, a low wing behind.
  [1045376675, {
    parts: [P(-5.8, 3.6, -1.3, 5, 2.85, 4.6, 'gable', 'u'), P(-5.8, -.2, -5.1, -1.2, 2.6, 3.5, 'gable', 'v')], extra: P.outline([-5.8, 5], [3.6, 5], [3.6, -1.3], [-.2, -1.3], [-.2, -5.1], [-5.8, -5.1]),
    style: siding('#eceeef', '#d3d1ca', '#e3e4e2'), fit: { ...P.raise(.35), outlineWalls: false },
    add: [tall('front', .165, .75, .65, 1.25), { ...door(.485, '#eceeee', .2), glazedPanel: { sill: .55, tint: .5 } }, stoop(.4, .62, 1.4, { concreteColour: '#b3a18c' }), tall('front', .8, .75, .65, 1.25), tall('left', .2, .8, 1, .9), tall('left', .72, .7, .7, 1.2), vent(.69, 3.3, 'left', .35, .2, '#4a4a48')],
    planting: [bush(-.01, .9, .7, '#8aa556', .6)],
  }],
]);
P = lot(-359.24, 1285.23, 0.0491, 235.944, 235.99, 13);
picture(5045, 'Bryan Street', [-355.96, 1266.34], [
  // Split-level: brown shake wing with a wide picture window and an oval-light door, beside
  // a barn-red gabled block over a brown garage door. The survey mapped only part of it.
  [115177933, {
    from: 'shed', kind: 'house', storeys: 1, parts: [P(-3.6, .2, -3.2, 3.2, 4.9, 5.7, 'gable', 'v'), P(-10.3, -3.4, -3.2, 2.7, 3.8, 5.3, 'hip', 'u')], extra: { ...P.outline([-10.3, 2.7], [-3.6, 2.7], [-3.6, 3.2], [.2, 3.2], [.2, -3.2], [-10.3, -3.2]) },
    style: { ...siding('#675a52', '#75675d', '#6d5047', { garage: none, chimney: 'none' }), wall2: { where: 'gables', material: 'siding', colour: '#944a3d' } }, fit: { ...P.raise(.35, '#5d5049'), outlineWalls: false },
    add: [boards('front', .635, 1, 2, 5.4, '#944a3d', 'siding', { projection: .14 }), boards('right', 0, 1, 2, 4.4, '#944a3d', 'siding', { projection: .1 }), overhead(.83, 2.5, 2, 'front', '#74685a'), framed(pair(.8, 1.75, 2.95, .95), '#e6e4dc'), vent(.8, 4.35, 'front', .4, .45, '#4a3a34'),
      framed(triple(.27, 3, .9, 1.4), '#e6e4dc'), { ...door(.53, '#b5a58a', .2), glazedPanel: { sill: .3, tint: .5 } }, stoop(.48, .59, 1.2)],
    planting: [bush(.645, 2.4, 1.7, '#5f7a45', 2.6), bush(.45, .7, .8, '#4a4d40', 1)],
  }],
]);
P = lot(-370.01, 1287.78, 0.0265, 235.567, 235.75, 15.25);
picture(5046, 'Bryan Street', [-355.96, 1266.34], [
  // Victorian cottage in taupe boards: white shingled gable over an ornate white bay
  // window, a small porch in the corner, dark green window casings.
  [136234596, {
    parts: [P(-4.7, 4.7, -3, 5, 3.6, 5.7, 'gable', 'u'), P(-1.9, 4.7, -7.4, -1, 3.6, 5.2, 'gable', 'v'), P(.1, 4.7, -1, 7.3, 3.6, 5.6, 'gable', 'v')], extra: P.outline([-4.7, 5], [.1, 5], [.1, 7.3], [4.7, 7.3], [4.7, -7.4], [-1.9, -7.4], [-1.9, -3], [-4.7, -3]),
    style: siding('#b3ac9d', '#98867a', '#a59d8d', { wall2: { where: 'gables', material: 'shingle', colour: '#e9e7df' } }), fit: { ...P.raise(.65, '#5f5b54', 'block') },
    add: [boards('front', .64, .885, .35, 3, '#eeece4', 'wood', { projection: .16 }), framed(tall('front', .763, 1.05, .75, 1.75), '#e9e7df'), porch(.63, .895, .7, 'shed', 0, { roofOnly: true, roofRise: .5, colour: '#eeece4', treadWidth: .2, concreteColour: '#5f5b54' }), vent(.755, 4.2, 'front', .35, .35, '#c9b87a'),
      porch(.2, .505, 1.9, 'shed', 1, { postAt: .06, roofRise: .35, colour: '#a59d8d', postWidth: .4, deckColour: '#6d675e', stepAt: .75, skirtColour: '#5f5b54' }), framed(tall('front', .13, .8, .55, 1.7), '#4d5c54'), { ...door(.29, '#e6e4dc', .3), glazedPanel: { sill: .4, tint: .5 } }, tall('front', .42, .8, .5, 1.75),
      ...[.45, .68].map(u => framed(tall('left', u, .85, .55, 1.7), '#4d5c54')), porch(.36, .56, .7, 'shed', 0, { face: 'left', roofOnly: true, roofRise: .5, colour: '#d9d1bd', treadWidth: .2, concreteColour: '#5f5b54' }), P.chimney(-1, -3, 6.6, '#8d5f51')],
    planting: [bush(1.04, 1.2, 1.8, '#a9ad3c', .4)],
  }],
]);

// ================================================= Burnam Road

P = lot(563.31, 326.70, -1.5832, 233.77, 233.2, 19.5);
picture(5047, 'Burnam Road', [538.11, 346.56], [
  // Taupe ranch on a slope: brick base showing at the left, long white-railed deck to a
  // white door, tan double garage door at the right, chimney on the ridge.
  [11009, {
    parts: [P(-10.4, 10.4, -6.6, 6.4, 3.3, 5.5, 'gable', 'u')], style: siding('#b3a792', '#a39387', '#ecece6'), fit: P.raise(1.2, '#8d6759', 'brick'), driveway: P.drive(7.4, 6.4, 5.6),
    add: [tall('front', .115, .95, .7, 1.3), tall('front', .275, .65, .9, 1), door(.46, '#ecece6', .3), pair(.59, 1.4, .7, 1.35), overhead(.86, 4.3, 2.05, 'front', '#b8a99a'), porch(.235, .7, 1.8, 'none', 0, { railing: true, colour: '#eeeeea', postColour: '#eeeeea', deckColour: '#c9c6be', stepAt: .9 }),
      ...lights('left', [.3, .7], .9, .8, 1.2), P.chimney(-3.4, .4, 6.1, '#96604f', 1.1, .6)],
    planting: [bush(.3, 3, .7, '#a3a04b', 2.6), bush(.5, 2.4, .7, '#8f9a4b', 2.6), bush(1.02, 2, 1.5, '#7f9a55', 6)],
  }],
], [
  [11008, { wall: 'siding', wallColour: '#eaedee', roofColour: '#868991', trim, shutters: '#42544f', porch: 'recessed', garage: { type: 'attached', doors: 1, wide: true, side: 'right', faces: 'street', colour: '#eceeee' } }],
]);
picture(5048, 'Burnam Road', [538.11, 346.56], [], [
  [11010, { wall: 'siding', wallColour: '#b4c3cc', roofColour: '#a0948a', trim: '#e9ebeb', wall2: { where: 'lower', material: 'brick', colour: '#7d5d50' } }, { parts: sections(3.1412, 237.82, [564.29, 375.5, 6.9, 7.6, 4.2, 5.35], [564.7, 384.65, 11.4, 6.6, 3.2, 4.6]),
    add: [sash(.2, 1.3, null, 2.15, 1.25), sash(.2, 1.2, null, .1, .95), kitTriple(.52, 2.3, .85, 1.35), door(.68, '#6a5a4e', .4), sash(.85, 1.1, null, .95, 1.2), ...lights('back', [.14, .36, .82], 1, .95, 1.15), sash(.68, 1.1, null, 2.2, 1.1, 'back'), porch(.63, .73, 1.1, 'none', 0)],
    outline: [[568.09, 372.05], [568.1, 378.95], [568.0, 378.95], [568.0, 390.35], [561.4, 390.35], [561.4, 378.95], [560.5, 378.95], [560.49, 372.05]] }, 4885],
]);
P = lot(517.10, 327.25, 1.553, 233.7, 233.92, 20);
S = lot(500.60, 338.65, 1.5428, 233.49, 233.49, 20);
picture(5049, 'Burnam Road', [538.11, 346.56], [
  // White painted-brick ranch, black shutters: panelled garage door at the left, dark
  // storm door in a corner entry with one white post, round louvre near the right end.
  [452, {
    parts: [P(-11.8, 11.8, -5.1, 5.1, 3, 4.86, 'hip', 'u')], style: brick('#ecebe6', '#9b948e', trim), fit: P.raise(.25, '#d9d7d0'), driveway: P.drive(-9.5, 5.1, 6.4),
    add: [overhead(.1, 4.4, 2.1), shut({ ...triple(.325, 2, 1, 1), panes: [4, 1] }, '#2b2b2c'), { ...door(.462, '#45413d', .3), glazedPanel: { sill: .3, tint: .5 } }, porch(.43, .51, 1.3, 'shed', 1, { postAt: .9, roofRise: .15, colour: '#eeeeea', postWidth: .2, concreteColour: '#b3aca0' }),
      shut(pair(.635, 1.1, 1.05, .85), '#2b2b2c'), shut(pair(.82, 1.1, 1.05, .85), '#2b2b2c'), tall('left', .68, .5, 1.1, .9)],
    planting: [bush(.295, 2, 1.2, '#93a552', 1), bush(.74, 2.6, .8, '#4d6a35', 1.4), bush(.88, 2.4, .8, '#4d6a35', 1.4)],
  }],
  // White steel workshop behind it: dark trim, a wide open bay.
  [456, {
    style: { wall: 'metal', wallColour: '#e2e7eb', roofColour: '#dfe3e7', roofMaterial: 'metal', trim: '#44474c' }, fit: base(.1), add: [overhead(.545, 2.9, 2.2, 'front', '#33342f'), man(.87, 'front', '#dfe3e6')], planting: [bush(.2, .9, 1.6, '#7d4a80', .5)],
  }],
]);

// ================================================= Broadway Street

P = lot(943.46, 1021.28, -1.5001, 241.45, 241.45, 23.5);
picture(5050, 'Broadway Street', [912.74, 1016.38], [
  // White cottage under a hip roof with a little louvred gable: gabled entry on two posts,
  // picture window at the right, clipped yews in front.
  [152928013, {
    parts: [P(-4.9, 4.9, -1.7, 7.3, 3.1, 4.6, 'hip', 'v'), P(-.4, 4.9, -7.7, .5, 3.1, 4.6, 'gable', 'v'), P(-1.8, 1.8, -1.5, 4.6, 4, 4.95, 'gable', 'v')], extra: P.outline([-4.9, 7.3], [4.9, 7.3], [4.9, -7.7], [-.4, -7.7], [-.4, -1.7], [-4.9, -1.7]),
    style: siding('#e6ebf0', '#a39b94', trim, { storeys: 1 }), fit: { ...P.raise(.65, '#8d8f92'), outlineWalls: true },
    add: [pair(.185, 1.35, .75, 1.3), triple(.71, 2.6, .75, 1.3), { ...door(.44, '#e9ecee', .3), glazedPanel: { sill: .5, tint: .5 } }, porch(.32, .6, 1.4, 'gable', 2, { roofRise: .6, colour: trim, postWidth: .14, gableFill: true, gableColour: '#e6ebf0', gableMaterial: 'siding', stepAt: .75, concreteColour: '#b3aca0' }), P.chimney(-1.6, .4, 6.6, '#96604f', .5, .5),
      ...lights('right', [.25, .6], .9, .8, 1.3), ...lights('left', [.3, .6], .9, .8, 1.3)],
    planting: [bush(.06, 2.8, 1.5, '#3f5a2c', 1.3), bush(.35, 3, 1.5, '#3f5a2c', 2.2), bush(.99, 2, 1.5, '#7f9470', .9)],
  }],
], [
  // White clapboard behind the maple, red brick porch piers.
  [848348026, { wall: 'siding', wallColour: '#e9ecee', roofColour: '#8d8f94', trim, porch: 'full', porchPosts: '#96604f', chimney: 'none' }, {}, 4676],
]);
P = lot(942.67, 1038.95, -1.5791, 241.211, 241.16, 22.75);
picture(5051, 'Broadway Street', [912.74, 1016.38], [
  // Grey hip roof, cream siding down the sides and tan-red brick across the front, a white gable over the entry.
  [860053851, {
    parts: [P(-4.8, 4.7, -8.7, 8.7, 3.2, 5.1, 'hip', 'v')], style: siding('#ebe9e0', '#96989c', '#dfe6e6'), fit: P.raise(.55, '#a9a69f', 'block'),
    add: [boards('front', 0, .62, -.1, 2.8, '#9b7765', 'brick'), porch(.02, .98, 1.8, 'shed', 3, { roofRise: .35, colour: '#e6ecec', ...iron('#dfe6e6'), concreteColour: '#a9a69f', stepAt: .5 }), peak(.36, .88, 1, 1.9), tall('front', .13, .9, .7, 1.35), { ...door(.445, '#4a4a48', .3), glazedPanel: { sill: .3, tint: .5 } }, pair(.75, 1.6, .7, 1.35),
      pair(.4, 1.1, .75, 1.3, 'left'), tall('left', .53, .6, 1.1, .8), man(.62, 'left'), stoop(.58, .67, 1.3, { face: 'left' }), tall('left', .75, .9, .9, 1.1)],
    planting: [bush(.8, 2.6, .9, '#55703a', 2.5)],
  }],
], [
  // White cottage, rosy-brown roof with one small dormer on the side.
  [327245178, { wall: 'siding', wallColour: '#e9ecee', roofColour: '#a98f80', trim }],
]);

// ================================================= Woodrow Avenue

picture(5052, 'Woodrow Avenue', [-766.73, 1860.66], [], [
  // White cottage, olive-brown roof, wide red-brick chimney on the street side, dark shutters.
  [486853774, { wall: 'siding', wallColour: '#ebebe6', roofColour: '#8d816a', trim, shutters: '#465250', chimney: 'brick', chimneySide: 'centre', porch: 'recessed', roof: 'gable' }, { extra: { front: -3.1968 } }],
]);
picture(5053, 'Woodrow Avenue', [-766.73, 1860.66], [], [
  // Raised white house behind the oak: maroon shutters, brown roof.
  [235136857, { wall: 'siding', wallColour: '#e6e4dc', roofColour: '#7d6a62', trim, shutters: '#6b3c38', roof: 'gable' }, { roofType: 'gable' }, 5054],
]);
S = lot(-788.16, 1865.84, 0.025, 228.375, 228.29, 13);
picture(5054, 'Woodrow Avenue', [-766.73, 1860.66], [
  // White gable front to Woodrow Avenue, a gabled entry porch with white lattice panels, box hedge.
  [814949583, {
    extra: { front: 1.5958 }, parts: [S(-7, 7.1, -4.3, 4.4, 3.3, 5.6, 'gable', 'u')], style: siding('#eae8e0', '#8f8a82', trim), fit: S.raise(.85, '#a3a09a', 'block'),
    add: [tall('front', .14, 1, .85, 1.35), tall('front', .42, 1, .85, 1.35), tall('front', .53, .7, 1.45, .7), porch(.61, .985, 1.9, 'gable', 2, { roofRise: .9, colour: trim, postWidth: .24, gableFill: true, gableColour: '#eae8e0', gableMaterial: 'siding', railing: true, railPattern: 'lattice', stepAt: .5, stepWidth: 1.1, skirtColour: '#a3a09a', concreteColour: '#a3a09a' }),
      { ...door(.8, '#eceae4', .3), glazedPanel: { sill: .3, tint: .5 } }, ...lights('left', [.2, .5, .8], .9, .8, 1.3), ...lights('right', [.2, .5, .8], .9, .8, 1.3)],
    planting: [bush(.12, 2.4, .9, '#2f4224', .7), bush(.4, 2.8, .9, '#2f4224', .7), bush(1.02, 1.4, 1.1, '#2f4224', .8)],
  }],
]);

// ================================================= Monroe Street

P = lot(-123.88, 1766.03, -1.5508, 236.017, 236.08, 7.25);
picture(5055, 'Monroe Street', [-137.12, 1800.53], [
  // Two-storey white house on a brick base: a sleeping porch of sashes along the south side, black shutters, low hip roof.
  [230348555, {
    storeys: 2, parts: [P(-6.9, 6.9, -5.7, 5.7, 6.8, 8.6, 'hip', 'u')], style: siding('#e9ebeb', '#aca8a2', trim), fit: P.raise(.7, '#8d5a4c', 'brick'),
    add: [...[.44, .52, .6, .68].map(u => tall('right', u, .75, 3.85, 1.45)), tall('right', .83, .8, 3.85, 1.4), { ...man(.46, 'right', '#e6e6e0'), glazedPanel: { sill: .4, tint: .5 } }, stoop(.42, .5, 1, { face: 'right' }), shut(pair(.72, 1.3, 1.05, .95, 'right'), '#33373b'), shut(tall('right', .1, .7, 3.7, 1.5), '#33373b'), triple(.1, 1.8, .6, 1.6, 'right'), tall('right', .27, .85, .75, 1.4), ...[.22, .3].map(u => tall('right', u, .7, 3.85, 1.4)),
      ...[.15, .85].flatMap(u => [shut(tall('front', u, .85, .7, 1.5), '#33373b'), shut(tall('front', u, .85, 3.7, 1.5), '#33373b')]), tall('front', .5, .8, 3.8, 1.3), door(.5, '#e6e6e0', .3), porch(.28, .72, 1.8, 'shed', 2, { roofRise: .4, colour: trim }), P.chimney(3.2, -.6, 9.6, '#a5604c', .9, .7)],
  }],
]);
P = lot(-113.92, 1793.49, -1.5382, 237.334, 237.46, 17.5);
picture(5056, 'Monroe Street', [-137.12, 1800.53], [
  // White gable front behind the maple: one wide window, long clipped hedge.
  [253681863, {
    parts: [P(-5.2, 5.3, -8.9, 8.8, 3.3, 5.9, 'gable', 'v')], style: siding('#e8eaf0', '#96979a', trim), fit: P.raise(.5, '#dfe1e6'), add: [pair(.4, 1.3, .85, 1.25), pair(.74, 1.3, .85, 1.25), ...lights('left', [.2, .5, .8], .9, .8, 1.2), man(.35, 'right'), porch(.2, .5, 1.6, 'shed', 2, { face: 'right', roofRise: .35, colour: trim, railing: true }), ...lights('right', [.65, .85], .9, .8, 1.2)],
    planting: [bush(.2, 3, 1.3, '#8a9a45', 1), bush(.48, 3, 1.3, '#7d9440', 1), bush(.72, 2.6, 1.3, '#7d9440', 1)],
  }],
]);
P = lot(-115.35, 1816.54, -1.3497, 238.51, 238.21, 16);
picture(5057, 'Monroe Street', [-137.12, 1800.53], [
  // White lap siding: the garage wing comes forward with one wide door, the house steps back at the left.
  [701148202, {
    parts: [P(-4.1, 4.3, -7.5, 1, 3.2, 4.8, 'hip', 'u'), P(-1.3, 4.3, -3, 7.5, 3.2, 4.7, 'hip', 'v')], extra: P.outline([-4.1, 1], [-1.3, 1], [-1.3, 7.5], [4.3, 7.5], [4.3, -7.5], [-4.1, -7.5]),
    style: siding('#e9ebe6', '#96897e', trim), fit: { ...P.raise(.25) }, driveway: P.drive(1.7, 7.5, 5),
    add: [overhead(.7, 3.9, 2.15), { ...man(.66, 'left'), glazedPanel: { sill: 1, tint: .4 } }, tall('left', .25, .9, 1, .9), man(.17, 'front', '#5d5752'), ...lights('right', [.3, .7], .9, .9, 1.1)],
  }],
]);

P = lot(-148.59, 1816.05, 1.549, 237.197, 237.3, 11);
picture(5058, 'Monroe Street', [-137.12, 1800.53], [
  // White farmhouse stepping down in three roofs along Monroe Street: tall gabled part with
  // a dormer, a middle bay, then a low workshop end with a picture window and two old doors.
  [324203299, {
    storeys: 1, parts: [P(-10.4, -.9, -2.3, 4, 4.4, 6.7, 'gable', 'u'), P(-.9, 2.8, -4, 4, 3.4, 4.6, 'gable', 'u'), P(2.8, 9.6, -1.1, 4, 2.9, 3.5, 'gable', 'u')], extra: P.outline([-10.4, 4], [9.6, 4], [9.6, -1.1], [2.8, -1.1], [2.8, -4], [-.9, -4], [-.9, -2.3], [-10.4, -2.3]),
    style: siding('#eae9e4', '#77777b', '#e6e4dd', { garage: none }), fit: { ...P.raise(.2, '#dddcd6'), outlineWalls: false },
    add: [dormer(.225, 1.7, 'gable', { wallHeight: 1.3, rise: .7, windowWidth: .7, windowHeight: 1 }), shut(tall('front', .115, .65, 1.2, 1.3), '#2c2d2f'), shut(pair(.355, 1.3, 1.4, 1.05), '#2c2d2f'), shut(tall('front', .555, .65, 1.6, .85), '#2c2d2f'),
      { ...man(.7, 'front', '#dcdacb'), glazedPanel: { sill: 1, tint: .4 } }, man(.82, 'front', '#e4e3de'), framed(glass('front', .92, 1.45, .55, .95), '#b9b5a8'), shut(tall('right', .32, .6, .75, .85), '#2c2d2f')],
    planting: [bush(.31, 2.4, 1.4, '#55703a', 1)],
  }],
]);

// ================================================= Deringer Drive

P = lot(-646.80, 252.80, -1.5744, 223.576, 223.6, 17.5);
S = lot(-647.15, 275.75, -1.5514, 224.174, 224.23, 17.25);
picture(5059, 'Deringer Drive', [-670.15, 254.91], [
  // Tan ranch behind a pin oak: maroon shutters, wide gridded front window, white garage door at the right.
  [409, {
    parts: [P(-8.7, 8.7, -5, 5.1, 2.9, 4.5, 'gable', 'u')], style: siding('#b6aa95', '#97897d', '#ecebe5'), fit: P.raise(.3), driveway: P.drive(5.2, 5.1, 3.6),
    add: [shut(tall('front', .1, 1.05, .8, 1.25), '#5e3338'), shut(tall('front', .255, 1.05, .8, 1.25), '#5e3338'), door(.43, '#e6e4dc', .3), shut(grid(sash(.585, 1.7, null, .5, 1.6), [3, 4]), '#5e3338'), overhead(.805, 2.7, 2.1), ...lights('right', [.3, .7], .9, .9, 1.1)],
  }],
]);
picture(5060, 'Deringer Drive', [-670.15, 254.91], [
  // Slate-blue ranch with red-brown boards framing the windows, white gable ends and a
  // recessed porch full of flower pots.
  [422, {
    parts: [S(-7.5, 7.5, -4.2, 4.1, 3, 4.5, 'gable', 'u')], style: { ...siding('#5c6e80', '#58595d', '#ece9e2', { garage: none }), wall2: { where: 'gables', material: 'siding', colour: '#e6e3da' } }, fit: S.raise(.25),
    add: [tall('front', .175, 1.05, .75, 1.3), tall('front', .36, 1.05, .75, 1.3), ...[.1, .25, .435].map(u => boards('front', u, u + .013, 0, 2.5, '#7d4c47', 'wood')), boards('front', .1, .448, .52, .66, '#7d4c47', 'wood'), { ...door(.6, '#7d3f3a', .1), glazedPanel: { sill: .4, tint: .5 } }, triple(.755, 1.9, .45, 1.75)],
    planting: [bush(.12, 2, .5, '#8a5d56', .7), bush(.36, 2.2, .5, '#5d7545', .7), bush(.62, 1.6, .55, '#93463f', 1.4), bush(.86, 2, .5, '#5d7545', .9)],
  }],
]);
P = lot(-687.10, 252.25, 1.5622, 220.799, 221.56, 16);
picture(5061, 'Deringer Drive', [-670.15, 254.91], [
  // Cream lap-sided ranch, tan-pink shingles, brown shutters: double garage door at the left, white storm door behind two dogwoods.
  [408, {
    parts: [P(-9.8, 9.9, -4.8, 4.8, 4.3, 6, 'gable', 'u')], style: siding('#e9e7dc', '#a28c7e', trim), fit: P.raise(.85, '#e2e0d4'), driveway: P.drive(-6.2, 4.8, 5.2),
    add: [overhead(.19, 4.9, 2.1), shut(pair(.475, 1.6, .85, 1.1), '#4d3a38'), { ...door(.62, '#ecece8', .3), glazedPanel: { sill: .5, tint: .5 } }, stoop(.585, .655, 1.1), shut(tall('front', .755, .9, .85, 1.1), '#4d3a38'), shut(tall('front', .885, .9, .85, 1.1), '#4d3a38')],
    planting: [bush(.7, 1.4, .5, '#4c6a3a', .8), bush(.84, 2, .5, '#5b7a45', .8)],
  }],
  // Tan boards and brick beyond the dogwoods: the surveyed front stands, in this picture's colours.
  [395, { style: siding('#ab9883', '#8b7a70', '#6b5144', { chimney: 'none' }), keepFeatures: () => true }],
]);

// ================================================= Vine Street

P = lot(473.70, 763.75, 1.5616, 238.455, 238.72, 20);
S = lot(473.40, 786.20, -1.5446, 237.044, 236.79, 21);
picture(5062, 'Vine Street', [449.4, 786.8], [
  // Cream brick ranch on a basement, low blue-grey hip roof with a dark green fascia, brown shutters; its long back faces Vine Street.
  [679, {
    parts: [P(-11, 11, -5.3, 5.3, 3.2, 5, 'hip', 'u')], style: brick('#c9c0ab', '#8f9297', '#5f7168', { garage: none }), fit: P.raise(.55, '#cfcabd', 'block'),
    add: [shut(tall('back', .68, 1, 1.05, .95), '#54483f'), shut(tall('back', .84, 1.2, 1.05, .95), '#54483f'), man(.55, 'back', '#4d6a66'), stoop(.515, .585, 1.1, { face: 'back' }), shut(tall('back', .16, 1, 1.05, .95), '#54483f'), shut(tall('back', .33, 1, 1.05, .95), '#54483f'),
      tall('left', .14, .75, 1.05, .95), tall('left', .68, .75, 1.05, .95)],
    planting: [{ ...bush(.6, .8, 1.2, '#7d9a4a', .7), face: 'back' }, { ...bush(.68, 1, .7, '#4c6a3a', .8), face: 'back' }],
  }],
  // Red brick, white board gable to the street with white shutters, brown-pink roof; the garage wing sits back at the left.
  [687, {
    parts: [S(-1.8, 8.7, -5.4, 8.5, 3, 4.75, 'gable', 'v'), S(-8.8, 5.4, -8.5, .2, 2.9, 4.4, 'gable', 'u')], extra: S.outline([-8.8, .2], [-1.8, .2], [-1.8, 8.5], [8.7, 8.5], [8.7, -5.4], [5.4, -5.4], [5.4, -8.5], [-8.8, -8.5]), style: { ...brick('#905848', '#9c8b83', '#ecebe2'), wall2: { where: 'gables', material: 'siding', colour: '#e6e5da' } }, fit: { ...S.raise(.35) }, driveway: S.drive(-5.2, .2, 5),
    add: [overhead(.2, 4.2, 2.1), shut(pair(.535, 1.6, 1.05, .9), '#ecebe2'), shut(pair(.835, 1.6, 1.05, .9), '#ecebe2'), vent(.69, 3.45, 'front', .5, .5, '#c9c7bd'), door(.37, '#e6e4dc', .3), ...lights('right', [.3, .65], .9, .95, 1.1)],
    planting: [bush(.34, 2.2, 2, '#8fa04a', 1.4), bush(.5, 3, .7, '#6d8a4a', .9), bush(.72, 4, .6, '#6d8a4a', .9), bush(.97, 2.2, 1.7, '#7f9572', 1)],
  }],
], []);
P = lot(426.00, 793.05, 1.5934, 235.917, 236.2, 19.75);
picture(5063, 'Vine Street', [449.4, 786.8], [
  // Storey-and-a-half in grey-tan brick under one steep grey roof: gabled garage wing with a
  // black pent roof, recessed wooden door, small inset dormer with an octagonal light.
  [696, {
    storeys: 1.5, parts: [P(-7.3, 7.3, -8.2, 5.3, 2.8, 8.2, 'gable', 'u'), P(-7.1, 1.1, .9, 7.3, 2.75, 6.2, 'gable', 'v')], extra: P.outline([-7.1, 7.3], [1.1, 7.3], [1.1, 5.3], [7.3, 5.3], [7.3, -8.2], [-7.3, -8.2], [-7.3, .9], [-7.1, .9]),
    style: { ...brick('#9d8f83', '#74757a', '#d9d6cf'), wall2: { where: 'gables', material: 'siding', colour: '#d8d3ca' } }, fit: { ...P.raise(.15) }, driveway: P.drive(-2.9, 7.3, 6),
    add: [overhead(.3, 4.9, 2.1, 'front', '#c4b5a5'), porch(.1, .5, .8, 'shed', 0, { roofOnly: true, roofRise: .45, colour: '#2d2d30', roofColour: '#2d2d30' }), vent(.295, 4, 'front', .5, .5, '#e4e1da'),
      { ...door(.715, '#7a4a30', .2), glazedPanel: { sill: 1, tint: .4 } }, tall('front', .655, .3, .3, 1.8), porch(.62, .775, 1.1, 'shed', 1, { roofRise: .2, postAt: .97, colour: '#d9d6cf', postWidth: .12, concreteColour: '#a58270' }),
      dormer(.715, 1.4, 'shed', { wallHeight: 1.3, windowWidth: .55, windowHeight: .55, setback: 1.6 }), framed(pair(.885, 1.4, .75, 1.35), '#a9b3b5')],
    planting: [bush(.12, 1, .7, '#5d7a3c', .8), bush(.64, 1.2, .5, '#b5b85a', 1.4), bush(.85, 3.6, .9, '#7a6259', .9), bush(1.01, 1, 1.2, '#7f9a4a', .7)],
  }],
]);
P = lot(426.70, 767.60, 1.5554, 237.258, 237.42, 18.5);
picture(5064, 'Vine Street', [449.4, 786.8], [
  // Split-level: white upper storey over two garage doors, then a red-brick wing with a big
  // chimney, black-framed storm door and a wide picture window.
  [682, {
    parts: [P(-10.6, -1.9, -2.4, 6.8, 4.5, 6.1, 'hip', 'v'), P(-1.9, 10.5, -2.4, 5, 3.5, 5, 'hip', 'u'), P(2, 10.5, -7.4, -1, 3.5, 4.8, 'hip', 'v')], extra: P.outline([-10.6, 6.8], [-1.9, 6.8], [-1.9, 5], [10.5, 5], [10.5, -7.4], [2, -7.4], [2, -2.4], [-10.6, -2.4]),
    style: brick('#93594a', '#928e89', '#ecebe6'), fit: { ...P.raise(.8, '#a9a69c', 'block'), outlineWalls: false }, driveway: P.drive(-6.8, 6.8, 6),
    add: [boards('front', 0, .412, 1.15, 3.5, '#e8e9e8', 'siding', { projection: .02 }), overhead(.105, 2.6, 2), overhead(.265, 2.6, 2), pair(.1, 1.2, 2.45, .85), pair(.29, 1.2, 2.45, .85), { ...stack(P.world(3.4, 3.6), 237.258, 6, '#93594a', 1.9, .8) },
      tall('front', .47, .8, .95, 1.15), { ...door(.71, '#3a3a3c', .1), glazedPanel: { sill: .3, tint: .5 } }, triple(.875, 2.7, .85, 1.3), stoop(.66, .97, 1.3), boards('left', 0, 1, 1.15, 3.5, '#e8e9e8', 'siding', { projection: .02 })],
    planting: [bush(.47, 1, .5, '#7d8a55', .7), bush(.67, .8, .6, '#8a5548', 1.7)],
  }],
]);

// ================================================= West Polk Street

P = lot(-456.93, 1379.32, 0.0306, 233.94, 233.82, 18.75);
Q = lot(-470.61, 1379.03, -0.2735, 234.11, 233.91, 18.5);
picture(5065, 'West Polk Street', [-467.13, 1359.98], [
  // Little white bungalow: gabled porch on square posts, picket rail over lattice, wooden steps, small attic vent.
  [904577762, {
    parts: [P(-2.9, 4.1, -5.5, 5, 3.5, 5.3, 'gable', 'v')], extra: P.outline([-2.9, 5], [4.1, 5], [4.1, -5.5], [-2.9, -5.5]), style: siding('#ecedec', '#747173', trim, { garage: none }), fit: P.raise(.95, '#b5afa3', 'block'),
    add: [porch(.03, .99, 2.4, 'gable', 4, { roofRise: 1.45, colour: trim, postWidth: .28, railing: true, gableFill: true, gableColour: '#ecedec', gableMaterial: 'siding', gableVent: true, skirt: 'lattice', deckColour: '#9a8f80', stepAt: .37 }), tall('front', .19, .85, .55, 1.4), { ...door(.45, '#d5cfc2', .2), glazedPanel: { sill: .4, tint: .6 } },
      ...lights('right', [.32, .585, .815], .6, 1, 1.5), tall('right', .08, .9, .7, 1.3), ...lights('left', [.3, .7], .8, .7, 1.4)],
  }],
  // Tan bungalow with a white-railed porch across the front, lattice below, steps at the right.
  [1014919765, {
    parts: [Q(-3.7, 3.7, -5.6, 3.3, 3.62, 5.2, 'gable', 'v')], extra: Q.outline([-3.7, 3.3], [3.7, 3.3], [3.7, -5.6], [-3.7, -5.6]), style: siding('#c8b9a5', '#6b6d70', '#ecebe4', { garage: none }), fit: Q.raise(.95, '#b5afa3', 'block'),
    add: [porch(0, .82, 2.3, 'gable', 3, { roofRise: 1.3, colour: trim, postWidth: .16, railing: true, gableFill: true, gableColour: '#c8b9a5', gableMaterial: 'siding', skirt: 'lattice', deckColour: '#b5a58c', stepAt: .93 }), tall('front', .2, .9, .6, 1.4), framed(tall('front', .47, 1, .6, 1.4), '#d9ceb5'), { ...door(.72, '#ecebe4', .2), glazedPanel: { sill: .4, tint: .5 } },
      ...lights('left', [.3, .7], .8, .8, 1.3), Q.chimney(-2.6, -2.4, 6, '#9d7e6f', 1, .6)],
    planting: [bush(.98, 1.4, 1.1, '#6d5548', 3), { ...bush(.86, 1.6, 1.3, '#6d8050', .8), face: 'left' }],
  }],
]);
// Its white garage at the end of the drive: one open bay and a pair of glazed swing doors.
S = lot(-465.78, 1392.92, -0.0067, 233.717, 233.78, 32);
picture(5065, 'West Polk Street', [-467.13, 1359.98], [
  [194417754, {
    from: 'house', kind: 'garage', parts: [S(-5.6, 2.7, -3.2, 3.2, 2.35, 4.3, 'gable', 'v')], extra: S.outline([-5.6, 3.2], [2.7, 3.2], [2.7, -3.2], [-5.6, -3.2]), style: siding('#dde0e5', '#8c8a88', '#dde0e5'), fit: S.raise(.1),
    add: [overhead(.265, 2.4, 2.05, 'front', '#2b2b2c'), { ...man(.735, 'front', '#d5d8de', 1.75), double: true, glazedPanel: { sill: 1.1, tint: .4 } }], driveway: S.drive(-1.8, 3.2, 3.6),
  }],
]);
P = lot(-489.14, 1378.49, -0.0254, 233.868, 233.96, 17);
picture(5066, 'West Polk Street', [-467.13, 1359.98], [
  // White cottage side-on to its drive: iron-posted flat porch over the front door, two sliding windows in the gable end, black metal flue.
  [347535413, {
    parts: [P(-5.8, 5.8, -6.2, 4.2, 3.1, 5.2, 'gable', 'u')], extra: P.outline([-5.8, 4.2], [5.8, 4.2], [5.8, -6.2], [-5.8, -6.2]), style: siding('#e8e9ea', '#938e8a', trim, { garage: none }), fit: P.raise(.65, '#c9c7c1', 'block'), driveway: P.drive(-8, 4, 4),
    add: [tall('front', .17, .8, .55, 1.3), { ...door(.46, '#ddd9cb', .2), glazedPanel: { sill: .9, tint: .5 } }, tall('front', .77, .8, .55, 1.3), porch(.4, .93, 1.8, 'flat', 3, { ...iron('#3a3a3d'), railing: true, stepAt: .13, concreteColour: '#b5afa3' }), tall('left', .44, .6, .95, 1.4), pair(.785, 1.6, .75, 1.5, 'left'), P.chimney(.6, -1.6, 5.9, '#4a494b', 1, .8)],
    planting: [bush(.5, 2.2, 1.3, '#4c6536', 2.5), bush(.8, 3.4, .7, '#8fa84a', 2.6)],
  }],
]);

// ================================================= 10th Street and Alexander Street

P = lot(1126.91, 1072.12, -1.2676, 236.791, 237.06, 20.25);
picture(5067, '10th Street', [1095.03, 1087.56], [
  // Sage split-foyer on a brick base with dark shutters and basement lights, tan hip roof.
  [154913466, {
    parts: [P(-8.8, 10, -2.8, 6.9, 3.6, 6, 'hip', 'u'), P(-8.8, -1.4, -7.2, -2, 3.6, 4.6, 'hip', 'v')], style: siding('#b9bcaf', '#a49486', '#e4e2d8', { garage: none }), fit: P.raise(.95, '#866a5f', 'brick'),
    add: [shut(tall('front', .16, .9, .85, 1.1), '#464a47'), shut(tall('front', .36, .9, .85, 1.1), '#464a47'), { ...door(.6, '#8a5a48', .2), glazedPanel: { sill: .4, tint: .4 } }, stoop(.55, .645, 1.3), shut(tall('front', .75, .75, 1, .95), '#464a47'), shut(pair(.905, 1.2, .75, 1.2), '#464a47'), ...[.78, .93].map(u => glass('front', u, .8, -.65, .5)),
      ...[.195, .46].map(u => shut(tall('right', u, .85, .75, 1.2), '#464a47'))],
    planting: [bush(1, 1.2, .7, '#8f8a5a', .7), { ...bush(.45, 2.4, .9, '#5d7a4a', 1), face: 'right' }],
  }],
]);
P = lot(1113.62, 1097.50, -0.9539, 238.06, 238.29, 17);
S = lot(1098.21, 1117.77, -0.5763, 239.288, 239.33, 21.25);
picture(5068, '10th Street', [1095.03, 1087.56], [
  // Cream ranch above the street: bow of five sashes over a stone panel, wooden deck and
  // long steps with a white picket rail, brown shutters.
  [597005289, {
    parts: [P(-7.9, 7.9, -4.5, 4.5, 3.89, 5.3, 'gable', 'u')], style: siding('#e6dfca', '#9c897b', '#e9e6da', { garage: none }), fit: P.raise(1.1, '#a59a89', 'block'),
    add: [pair(.12, 1.6, .95, 1.1), shut(pair(.395, 1.4, .95, 1), '#5e4238'), door(.545, '#7d5f50', .4), { ...triple(.76, 2.9, .7, 1.4), panes: [5, 1] }, boards('front', .635, .93, -.95, .55, '#a1927f', 'variegated-brick'),
      porch(.44, .665, 1.6, 'none', 0, { railing: true, colour: '#8d7a66', postColour: '#8d7a66', deckColour: '#8d7a66', stepAt: .2, skirtColour: '#8d7a66' })],
    planting: [bush(.64, 2, 1, '#4f6134', 2.2), bush(.94, 1.4, 1.5, '#6d4a45', .7)],
  }],
  // White split-level: two garage doors under the bedroom storey, a long porch at the right on white posts.
  [805675836, {
    parts: [S(-8.9, -2, -.6, 9.5, 4.2, 6, 'hip', 'v'), S(-2, 6.2, -11.3, 8, 3, 5, 'hip', 'v')], extra: S.outline([-8.9, 9.5], [-2, 9.5], [-2, 8], [6.2, 8], [6.2, -11.3], [-2, -11.3], [-2, -.6], [-8.9, -.6]),
    style: siding('#e9ebec', '#93949a', trim), fit: { ...S.raise(.4, '#a9a69f', 'block'), outlineWalls: false }, driveway: S.drive(-5.6, 9.5, 6),
    add: [overhead(.1, 2.9, 2.1), overhead(.32, 2.7, 2.1), tall('front', .195, .95, 2.35, .85), shut(tall('front', .37, .7, 2.35, .85), '#454c56'), door(.485, '#4d3630', .2), shut(triple(.7, 2.3, .65, 1.2), '#454c56'), vent(.545, 1.55, 'front', .3, .3, '#7d6a5a'),
      porch(.46, 1, 1.4, 'shed', 4, { roofRise: .3, colour: trim, postWidth: .16, concreteColour: '#a9a69f', stepAt: .15 })],
  }],
]);
P = lot(1076.97, 1078.95, 2.6424, 236.477, 236.77, 16.25);
picture(5069, '10th Street', [1095.03, 1087.56], [
  // Long brown-brick ranch on a rise: white sliding windows with brown shutters, screened storm door, white flue, tan shingles.
  [497877476, {
    parts: [P(-8.5, 8.5, -4.8, 4.7, 4.2, 5.4, 'gable', 'u')], style: { ...brick('#96796a', '#a59383', '#e6e4dc', { garage: none, chimney: 'none' }), wall: 'variegated-brick' }, fit: P.raise(1.4, '#92796a', 'brick'),
    add: [...[.155, .355, .69, .87].map(u => shut(pair(u, 1.6, .95, 1), '#5e4c45')), { ...door(.485, '#d9d6cd', .2), glazedPanel: { sill: .3, tint: .4 } }, stoop(.43, .54, 1.4), P.chimney(4, -1.6, 6.2, '#dddad0', .6, .6), P.chimney(2, -2.4, 5.5, '#8d5548', 1.2, .6), tall('right', .3, .8, .9, 1)],
    planting: [bush(.06, 2.4, 1.5, '#5b7a45', 1), bush(.27, 2.2, 1, '#6d8a4a', 1), bush(.92, 2.2, 2, '#6d8a4a', 1.2)],
  }],
]);

// ================================================= Litton Road, east side

P = lot(1384.58, 585.91, 0.0015, 241.695, 241.64, 26.5);
picture(5070, 'Liv 2322', [1356.91, 578.5], [
  // Long red tile-brick shop, flat roof stepping down to the south, steel multi-pane windows, no doors on this side.
  [776356464, {
    from: 'house', kind: 'industrial', roofType: 'flat', parts: [P(-17, 17, 7.4, 13.9, 4.2, 4.2, 'flat'), P(-17, 17, 1.8, 7.4, 3.85, 3.85, 'flat'), P(-17, 17, -13.9, 1.8, 3.5, 3.5, 'flat')], style: brick('#83483a', '#8f8d89', '#b5b2aa', { garage: none, storeys: 1 }), fit: { ...P.raise(.4, '#9a958b', 'block'), wallEaves: 'split', noSign: true, blankFaces: ['right'] },
    add: [...[[.085, 1.5], [.285, 1.3], [.4, 1.3], [.585, 1.1]].map(([u, w]) => glass('right', u, w, 1.3, 1.25, '#a9a69c', [4, 3]))],
  }],
]);
P = lot(1328.87, 570.52, -1.5834, 241.565, 241.63, 19.5);
S = lot(1346.85, 562.94, 1.5429, 242.14, 242.11, 12);
picture(5071, 'Liv 2322', [1356.91, 578.5], [
  // White house seen from the drive behind it: a deep back porch on dark posts under grey shingles.
  [1060109103, {
    parts: [P(-4.9, 4.9, -4.6, 6.4, 3.5, 6.5, 'gable', 'v')], extra: P.outline([-4.9, 6.4], [4.9, 6.4], [4.9, -4.6], [-4.9, -4.6]), style: siding('#e6e6e2', '#8a8b8a', '#e6e6e2', { garage: none }), fit: P.raise(.6, '#a9a69f', 'block'),
    add: [porch(.03, .97, 1.8, 'shed', 4, { face: 'back', roofRise: 1.1, colour: '#e6e6e2', postColour: '#4d4a48', postWidth: .14, concreteColour: '#8d8a83', stepAt: .4 }), { ...man(.38, 'back', '#ddddd8'), glazedPanel: { sill: .9, tint: .4 } }, tall('back', .7, .9, .8, 1.3)],
  }],
], []);
picture(5072, 'Liv 2322', [1356.91, 578.5], [
  // White wide-lap garage end with one plain door, joined by a recessed entry to a pale grey house with slate shutters.
  [882603926, {
    parts: [S(-9.4, -4.3, -2.4, 5.8, 2.7, 4.4, 'gable', 'u'), S(-4.3, 9.3, -2.4, 4.8, 2.75, 4.2, 'gable', 'u'), S(2.4, 9.3, -5.8, -1, 2.6, 4, 'gable', 'v')], extra: S.outline([-9.4, 5.8], [-4.3, 5.8], [-4.3, 4.8], [9.3, 4.8], [9.3, -5.8], [2.4, -5.8], [2.4, -2.4], [-9.4, -2.4]),
    style: siding('#dfe1e2', '#8e8a85', '#ecebe6', { garage: none }), fit: { ...S.raise(.3, '#a9a59b', 'block'), outlineWalls: false },
    add: [overhead(.84, 2.4, 2, 'left', '#eeeeec'), tall('left', .5, .6, .7, 1.05), ...[.455, .68].map(u => shut(tall('front', u, .8, .95, .95), '#5d6b74')), man(.325, 'front', '#e6e6e4')],
    driveway: S.drive(-7, 7, 3), planting: [bush(.98, 2.2, 2.2, '#5d7a45', 1.4)],
  }],
]);

// ================================================= Commercial Street

P = lot(1230.42, 1651.95, -1.5393, 241.23, 241.28, 17.25);
picture(5075, 'Commercial Street', [1210.73, 1671.9], [
  // Pale grey mobile home with dark window casings and skirting, red-stained deck rail across the entry.
  [146560980, {
    parts: [P(-6.4, 6.4, -2.7, 3.8, 3.1, 4, 'gable', 'u')], extra: P.outline([-6.4, 3.8], [6.4, 3.8], [6.4, -2.7], [-6.4, -2.7]), style: { ...siding('#d3d3d6', '#8b8b8f', '#5e5a57', { garage: none }), roofMaterial: 'metal' }, fit: P.raise(.6, '#54524f'),
    add: [pair(.13, 1.4, .7, 1.35), tall('front', .325, .5, 1.25, .75), tall('front', .52, .8, .65, 1.4), door(.685, '#ecebe6', .2), pair(.85, 1.4, .65, 1.35), porch(.17, .75, 1.8, 'none', 0, { railing: true, railPattern: 'horizontal', colour: '#8f5548', postColour: '#8f5548', deckColour: '#93705f', stepAt: .62, skirtColour: '#6d4a40' }), ...lights('right', [.22, .7], .7, .65, 1.4)],
  }],
]);
P = lot(1242.46, 1680.61, -1.5521, 241.168, 241.21, 28.75);
picture(5076, 'Commercial Street', [1210.73, 1671.9], [
  // Grey ribbed-steel mobile home, end-on: bright blue skirting and roof edge, one narrow window with blue shutters, new board fence at the left.
  [369347279, {
    parts: [P(-2.4, 2.4, -11.9, 11.9, 3.1, 3.85, 'gable', 'v')], style: { ...siding('#837d76', '#b9c3cc', '#7f9cbb', { garage: none }), wall: 'metal', roofMaterial: 'metal' }, fit: P.raise(.65, '#4a6c9f'),
    add: [shut(framed(tall('front', .37, .38, 1.05, 1), '#ecece8'), '#5474a5'), ...[.2, .42, .66, .84].map(u => framed(tall('left', u, .75, .95, 1), '#ecece8')), man(.54, 'left', '#dcdad4'), ...fences([P.world(-2.6, 8.8), P.world(-6.6, 8.8), P.world(-6.6, -3)], 1.75, '#b58d66')],
    planting: [bush(-.35, 1.4, .8, '#5d7f3c', .3), bush(.02, 1.6, .8, '#5d7f3c', 1.2)],
  }],
]);
P = lot(1190.19, 1670.40, 1.617, 240.52, 240.52, 16.75);
S = lot(1184.70, 1653.42, 1.5586, 240.293, 240.16, 21.75);
picture(5077, 'Commercial Street', [1210.73, 1671.9], [
  // White wide-lap cottage under a pale green ribbed roof; three-part picture window with ribbon sashes either side.
  [1055962479, {
    roofType: 'gable', parts: [P(-6.8, 7, -2.7, 5.8, 2.7, 4.6, 'gable', 'u'), P(-6.8, 1.1, -5.8, -1.5, 2.6, 3.5, 'gable', 'v')], extra: P.outline([-6.8, 5.8], [7, 5.8], [7, -2.7], [1.1, -2.7], [1.1, -5.8], [-6.8, -5.8]),
    style: { ...siding('#e9eae8', '#a9b8ae', '#dcdcd6', { garage: none }), roofMaterial: 'metal' }, fit: { ...P.raise(.3), outlineWalls: false },
    add: [tall('front', .1, .8, .5, 1.25), triple(.41, 2.3, .7, 1.2), tall('front', .66, .85, .85, 1.05), pair(.88, 1.4, .85, 1.05), man(.45, 'left'), ...lights('right', [.4], .9, .85, 1.1)],
    planting: [bush(.22, 1.2, .6, '#3f5d30', .5), bush(.46, 1.8, .6, '#3f5d30', .5), bush(.7, 1.8, .4, '#3f5d30', .5)],
  }],
  // White mobile home with brown corner boards and roof band, wooden step to an enclosed entry.
  [429919245, {
    parts: [S(-2.9, 1.5, -10.3, 10.3, 3.05, 3.05, 'flat'), S(1.5, 3.1, -10.3, -4.2, 2.8, 2.8, 'flat')], style: { ...siding('#e6e8ea', '#dcdcd9', '#8f6a5c', { garage: none }), wall: 'metal', form: 'mobile' }, fit: { ...S.raise(.55, '#8d8a85'), outlineWalls: false },
    add: [...[.17, .4].map(u => framed(tall('front', u, .65, .95, 1), '#c9c8c4')), boards('front', 0, .73, 2.25, 2.7, '#8f6a5c', 'metal'), boards('front', 0, .035, -.1, 2.3, '#8f6a5c', 'metal'), boards('front', .7, .733, -.1, 2.3, '#8f6a5c', 'metal'), boards('left', 0, 1, 2.35, 2.7, '#8f6a5c', 'metal'),
      framed(tall('left', .53, .6, .95, 1), '#c9c8c4'), framed(pair(.66, 1.4, .9, 1.1, 'left'), '#c9c8c4'), man(.79, 'left', '#e6e8ea'), porch(.7, .83, 1.4, 'none', 0, { face: 'left', deckColour: '#a5765a', concreteColour: '#a5765a' }), framed(tall('left', .91, .7, .95, 1), '#c9c8c4')],
  }],
]);

// ================================================= Shagbark Drive

P = lot(2953.85, 3461.52, -2.8607, 230.55, 230.55, 21.25);
picture(5078, 'Shagbark Drive', [2934.91, 3482.47], [
  // White ranch, near-white roof, black shutters: red-brown deck with a sunburst rail before the wooden door, wide garage door at the right.
  [2353950213, {
    parts: [P(-10.8, 10.8, -4.6, 4.6, 2.9, 4.1, 'gable', 'u')], style: siding('#eaebea', '#cfccc5', trim), fit: P.raise(.35), driveway: P.drive(7.6, 4.6, 5.4),
    add: [shut(tall('front', .065, .8, .95, 1), '#2b2b2c'), shut(three(.262, 2.3, .55, 1.4), '#2b2b2c'), { ...door(.385, '#8d5a38', .1), glazedPanel: { sill: 1, tint: .4 } }, shut(tall('front', .515, .85, .95, .95), '#2b2b2c'), overhead(.85, 4.7, 2), porch(.32, .56, 2.8, 'none', 0, { railing: true, railPattern: 'cross', colour: '#8a5138', postColour: '#8a5138', deckColour: '#93593f', stepAt: .5, skirtColour: '#8a5138' }),
      porch(.57, .7, 1.8, 'none', 0, { railing: true, colour: '#8a5138', postColour: '#8a5138', deckColour: '#93593f', skirtColour: '#8a5138' }), ...lights('left', [.3, .7], .8, .95, 1)],
    planting: [bush(.03, 1.6, 1.5, '#b9bfa5', 1.2)],
  }],
]);
P = lot(2968.97, 3481.11, -2.9754, 231.16, 231.16, 7.25);
S = lot(2968.97, 3481.11, -1.4046, 230.5, 230.5, 12);
picture(5079, 'Shagbark Drive', [2934.91, 3482.47], [
  // Bow-roofed steel garage: cream front with dark edging, one window, a half-glazed door and an overhead door.
  [2303055172, {
    extra: { front: -1.4046 }, parts: [S(-2.9, 2.9, -4.6, 4.6, 2.35, 3, 'gable', 'v')], style: { ...siding('#d9d5c8', '#cfd0cf', '#574b45'), wall: 'metal', roofMaterial: 'metal' }, fit: S.raise(.05),
    add: [glass('front', .155, .6, .95, 1.1, '#cfccc2', [2, 1]), { ...man(.385, 'front', '#ecebe8'), glazedPanel: { sill: 1, tint: .4 } }, overhead(.7, 2.4, 2)],
  }],
]);

P = lot(2940.40, 3516.72, 0.2881, 230.84, 230.84, 29);
S = lot(2907.68, 3506.36, .2823, 229.71, 229.71, 39);
picture(5080, 'Shagbark Drive', [2934.91, 3482.47], [
  // Taupe ranch under a long low hip roof: wide white garage door, railed deck before the picture window, pink-tipped shrubs.
  [2240089051, {
    parts: [P(-11.1, 12.1, -4.3, 4, 2.95, 4.3, 'hip', 'u')], extra: P.outline([-11.1, 4], [12.1, 4], [12.1, -4.3], [-11.1, -4.3]), style: siding('#a49a8b', '#8f827a', '#e6e2d8', { chimney: 'none' }), fit: P.raise(.45, '#7d7468'), driveway: P.drive(-7.4, 4, 5.4),
    add: [overhead(.16, 5.2, 2.05), pair(.45, 2.3, .85, 1.1), { ...door(.585, '#3f3c3a', .1), glazedPanel: { sill: .4, tint: .5 } }, pair(.71, 1.9, .95, .9), tall('front', .92, .9, .95, .9), porch(.32, .64, 2, 'none', 0, { railing: true, colour: '#8d8070', postColour: '#8d8070', deckColour: '#8d8070', stepAt: .85, skirtColour: '#8d8070' }), ...lights('right', [.4], .9, .9, 1)],
    planting: [bush(.68, 1.3, 1, '#9a7f63', .9), bush(.79, 1.4, 1, '#9a7f63', .9), bush(.92, 1.3, .9, '#9a7f63', .9), bush(.03, 2.4, 1.8, '#5d7a45', 3)],
  }],
]);
picture(5081, 'Shagbark Drive', [2934.91, 3482.47], [
  // Olive-grey ranch, square to the drive rather than cut across the corner as mapped:
  // porch on four posts, white rails, hostas along the front, white garage door at the right.
  [2464927622, {
    parts: [S(-8.6, -3.6, -3.9, 4.6, 2.9, 4.3, 'gable', 'u'), S(-3.6, 7.8, -4.2, 3.2, 3.05, 4.8, 'gable', 'u')], extra: { ...S.outline([-8.6, 4.6], [-3.6, 4.6], [-3.6, 3.2], [7.8, 3.2], [7.8, -4.2], [-8.6, -4.2]), front: .2823 },
    style: siding('#a5a896', '#85796f', '#e4e4dc', { chimney: 'none' }), fit: { ...S.raise(.35), outlineWalls: false }, driveway: S.drive(5.4, 3.2, 4),
    add: [pair(.115, 1.7, .85, 1.1), porch(.305, .81, 1.7, 'shed', 4, { roofRise: .35, colour: '#d5d8d0', postWidth: .14, railing: true, stepAt: .96, concreteColour: '#a5a197' }), tall('front', .335, .7, .7, 1.4), { ...door(.42, '#5e3a36', .2), glazedPanel: { sill: .4, tint: .4 } }, tall('front', .51, .8, .7, 1.4), pair(.62, 1.3, .7, 1.4), overhead(.9, 2.6, 2.05), ...lights('left', [.6], .9, .9, 1.1)],
    planting: [bush(.02, 1.4, 1.8, '#5b4a48', 1), bush(.2, 3, .5, '#6f9a45', .8), bush(.42, 3.6, .6, '#7fa84a', 2.4), bush(.67, 3.6, .6, '#7fa84a', 2.4)],
  }],
]);
picture(5082, 'Shagbark Drive', [2934.91, 3482.47], [], [
  // Pale yellow house, orange-brown shingles, white shutters.
  [2462270162, { wall: 'siding', wallColour: '#d5cc9e', roofColour: '#a88470', trim: '#ecebe2', shutters: '#ecebe2', porch: 'portico', chimney: 'none' }],
]);

// ================================================= County road 228, north of town

picture(5083, 'Liv 228', [800.86, -2696.9], [], [
  // Cream ribbed-steel sheds and the long cream house behind the purple maple.
  [84692264, { wall: 'metal', wallColour: '#d8d1bb', roofColour: '#cfcdc4', trim: '#ecebe2' }],
  [80418371, { wall: 'metal', wallColour: '#d8d1bd', roofColour: '#d2d1cb', trim: '#e6e4da', garage: { type: 'attached', doors: 2, wide: false, side: 'right', faces: 'street', colour: '#e8e8e4' } }],
]);
P = lot(798.41, -2675.35, -0.0004, 248.187, 248.03, 21);
picture(5084, 'Liv 228', [800.86, -2696.9], [
  // White double-wide on dark field-stone skirting: green shutters, little gable over the big window, dark green deck.
  [86341338, {
    parts: [P(-9.7, 9.8, -4.3, 4.2, 3.55, 4.8, 'gable', 'u')], style: siding('#e9ebec', '#878b87', trim, { form: 'ranch', garage: none, chimney: 'none' }), fit: P.raise(1.3, '#7a7c7e', 'stone'),
    add: [shut(tall('front', .08, .9, .7, 1.2), '#476259'), shut(tall('front', .24, .9, .65, 1.2), '#476259'), shut(tall('front', .335, .55, .95, .85), '#476259'), { ...door(.435, '#dfe3e0', .3), glazedPanel: { sill: .35, tint: .5 } }, shut(triple(.555, 1.5, .6, 1.3), '#476259'), peak(.45, .665, .8, .3), shut(pair(.705, 1.1, .7, 1.25), '#476259'), shut(pair(.875, 1.7, .7, 1.25), '#476259'),
      porch(.385, .635, 2.4, 'none', 0, { railing: true, railPattern: 'horizontal', colour: '#41574e', postColour: '#41574e', deckColour: '#6d6a60', stepAt: .8, skirtColour: '#41574e' })],
  }],
]);
picture(5085, 'Liv 228', [800.86, -2696.9], [], [
  // Pinkish stucco cottage lost in vines, white metal roof; the round-roofed steel carport beyond it.
  [85619276, { wall: 'stucco', wallColour: '#b9a89f', roofColour: '#cfd0cd', trim: '#e2e2de' }],
  [84457718, { wall: 'metal', wallColour: '#dfe1e1', roofColour: '#e4e5e5', trim: '#c9cbcb' }],
]);

// ================================================= 3rd Street and Garr Field

P = lot(-1129.83, 2157.99, 3.129, 221.688, 221.75, 21);
S = lot(-1151.08, 2156.09, 3.1192, 220.65, 220.77, 23.25);
picture(5086, '3rd Street', [-1132.45, 2185.83], [
  // Sage wide-lap house built into the bank: a wall of nine lights, porch on white posts
  // over a dark-railed deck, ribbon windows, and a garage door below at the right.
  [1613155080, {
    parts: [P(-7.7, 7.8, -4.8, 3.2, 3.5, 5, 'gable', 'u')], extra: P.outline([-7.7, 3.2], [7.8, 3.2], [7.8, -4.8], [-7.7, -4.8]), style: siding('#a3a28d', '#8b9290', '#e4e4dc', { garage: none, chimney: 'none' }), fit: P.raise(1.2, '#d3d3ce', 'block'), driveway: P.drive(5.9, 3.2, 3.4),
    add: [{ ...glass('front', .175, 3.5, .35, 1.75, '#ecebe6', [3, 3]) }, { ...door(.395, '#e4e6e6', .2), glazedPanel: { sill: 1.1, tint: .5 } }, glass('front', .62, 2.2, 1.35, .65, '#ecebe6', [4, 1]), glass('front', .87, 2.2, 1.35, .65, '#ecebe6', [5, 1]), overhead(.865, 2.7, 1.9),
      porch(.305, .775, 1.7, 'shed', 4, { roofRise: .25, colour: '#4a4442', postColour: '#e8e8e2', postWidth: .3, railing: true, deckColour: '#8a5a45', stepAt: .22, skirtColour: '#a9a197' })],
  }],
  // White wide-lap cottage behind the pine: brown hip roof, black shutters, red deck with a pale rail.
  [1504384423, {
    parts: [S(-3.7, 6.6, -1.8, 6.1, 3.1, 5, 'hip', 'u'), S(-6.5, 3.8, -6.1, 0, 2.8, 2.8, 'flat')], style: siding('#e6e8e9', '#8f8279', trim, { garage: none, chimney: 'none' }), fit: S.raise(.65, '#d5d3cc', 'block'),
    add: [shut(tall('front', .435, 1.25, .75, 1), '#303134'), door(.655, '#e6e8e8', .3), shut(tall('front', .86, 1.05, .4, 1.55), '#303134'), porch(.335, .79, 1.8, 'none', 0, { railing: true, colour: '#cfc7b8', postColour: '#cfc7b8', deckColour: '#8f4a3c', stepAt: .16, skirtColour: '#8a4236' })],
  }],
]);
picture(5087, '3rd Street', [-1132.45, 2185.83], [], [
  // Pale hip-roofed house above the bank, carport on steel posts behind a chain-link fence.
  [1684232329, { wall: 'siding', wallColour: '#d8d5ca', roofColour: '#a7a098', trim: '#ecebe4', garage: { type: 'carport', doors: 0, side: 'left', faces: 'street', colour: '#d8d5ca' } }],
]);
P = lot(-1152.79, 2206.65, -0.0224, 220.009, 219.49, 20);
picture(5088, '3rd Street', [-1132.45, 2185.83], [
  // Pale grey raised ranch on a slope: dark shutters, weathered deck the length of the
  // front with stairs going down to the drive.
  [1502653555, {
    parts: [P(-8, 8.1, -4.6, 4.6, 3.4, 5.6, 'gable', 'u')], style: siding('#dcdfe5', '#7f7e84', trim, { garage: none, chimney: 'none' }), fit: P.raise(1.35, '#d5d5d2', 'block'),
    add: [...[.09, .225, .565, .85].map(u => shut(tall('front', u, .9, .85, 1.2), '#484c53')), { ...door(.4, '#e4e6e8', .3), glazedPanel: { sill: .4, tint: .5 } }, porch(.01, .79, 1.7, 'none', 0, { railing: true, colour: '#8f8778', postColour: '#8f8778', deckColour: '#958c7d', stepAt: .93, skirtColour: '#7d7568' }), ...lights('right', [.3, .7], .9, .9, 1.1)],
    planting: [bush(.68, 2.4, 1, '#7d9a5a', 2.6)],
  }],
]);

// ================================================= Dorney Drive

P = lot(-626.65, 562.75, 0.0339, 219.498, 220.39, 19.5);
picture(5089, 'Dorney Drive', [-625.59, 538.55], [
  // Long tan board house, low brown roof with deep overhangs at both ends, dark storm
  // doors, greyed cedar in the middle, maroon and gold shrubs.
  [577, {
    parts: [P(-9.9, 10.1, -5.5, 5.5, 3.7, 5.6, 'gable', 'u')], style: { ...siding('#b3a48c', '#a48f7d', '#d9d2c2', { garage: none, chimney: 'none' }), wall: 'wood' }, fit: P.raise(.2), walk: P.walk(-4.4, 6.4),
    add: [framed(pair(.165, 1.3, 1, 1.15), '#ecebe4'), door(.285, '#5e584f', .2), boards('front', .35, .7, 0, 2.6, '#9d8b74', 'wood'), framed(pair(.44, 1.8, 1.25, .95), '#ecebe4'), framed(pair(.61, 1.8, 1.25, .95), '#ecebe4'), door(.745, '#3f3a36', .1), framed(tall('front', .86, 1.1, 1.05, 1.1), '#ecebe4'),
      porch(.04, .345, 1.4, 'none', 0, { concreteColour: '#b3ada0' }), porch(.71, .97, 1.4, 'none', 0, { concreteColour: '#b3ada0' })],
    planting: [bush(.42, 1.2, 1.6, '#7f9a45', .9), bush(.505, 3, 1.5, '#6a5048', 1), bush(.625, 1.5, 2, '#a5a04a', 1), bush(.73, 2.6, .4, '#5b8a4a', 1.6), bush(.9, 3, 1.3, '#7a6a4a', 2.2)],
  }],
]);
P = lot(-646.15, 520.35, -1.5453, 222.978, 223.01, 14.75);
picture(5090, 'Dorney Drive', [-625.59, 538.55], [
  // Pale green-grey ranch seen from behind: white glazed patio door, small dark window, long brown deck, chain-link yard. To the street (6045) a white overhead
  // door, dark shutters and a white-railed stoop.
  [555, {
    parts: [P(-10.7, 10.8, -4.9, 5, 2.9, 4.5, 'hip', 'u')], style: siding('#c6cabd', '#6a6d75', trim, { chimney: 'none' }), fit: P.raise(.6, '#a9a69c', 'block'),
    add: [pair(.27, 1.6, .8, 1), { ...man(.395, 'back', '#ecebe6', 1.8), double: true, glass: true }, tall('back', .555, .7, .85, 1), man(.635, 'back'), porch(.32, .74, 2.2, 'none', 0, { face: 'back', railing: true, colour: '#6f5044', postColour: '#6f5044', deckColour: '#7d6050', stepAt: .95, skirtColour: '#6f5044' })].map((f, i) => i === 0 ? { ...f, face: 'back' } : f).concat(
      overhead(.13, 4.6, 2.05, 'front', '#eceeea', { sill: 223.05 }), shut(pair(.43, 1.7, .9, 1.2), '#2f3336'), door(.59, '#efefeb', .5), porch(.53, .74, 1.7, 'none', 0, { railing: true, colour: trim, deckColour: '#b9b5aa' }), shut(sash(.8, 1, null, .9, 1.2), '#2f3336'), sash(.92, .9, null, .9, 1.2)),
    planting: [{ ...bush(.4, 2.4, .8, '#5b7a45', 3), face: 'back' }, { ...bush(.84, 3.4, 2, '#5d8a3f', 3), face: 'back' }],
  }],
], [
  [542, { wall: 'siding', wallColour: '#bcbfa9', roofColour: '#988579', trim: '#ecebe2', roof: 'hip' }],
]);

// ================================================= Olive Street and Graves Street

P = lot(136.07, 3045.81, -1.5922, 228.708, 228.84, 32.75);
picture(5091, 'Olive Street', [91.3, 3060.24], [
  // End of the shopping centre: a blank dark-red brick wall with a stepped-up corner,
  // tan store fronts and a flat white canopy on posts along the south side.
  [32466272, {
    parts: [P(.6, 10.4, 2, 28.7, 3.2, 3.2, 'flat'), P(-11.5, 11.4, -28.4, 2.2, 4.5, 4.5, 'flat'), P(10.2, 11.4, 2, 28.7, 3.9, 3.9, 'flat')], extra: P.outline([.6, 28.7], [11.4, 28.7], [11.4, -28.4], [-11.5, -28.4], [-11.5, 2.2], [.6, 2.2]), style: brick('#80594e', '#cfcdc8', '#e0dfda', { garage: none }), fit: inside({ ...shop, ...P.raise(.12), noSign: true }),
    add: [boards('right', 0, .463, 2.7, 4.3, '#cdc1a9', 'stucco', { projection: .1 }), boards('right', .469, 1, 2.7, 4.9, '#cdc1a9', 'stucco', { projection: .1 }), ...[.035, .155, .235, .355, .435, .555, .635, .755, .835, .955].map(u => glass('right', u, 3.6, .4, 2.1, '#8d8a84', [3, 1])), ...[.095, .295, .495, .695, .895].map(u => ({ ...man(u, 'right', '#6d6a66', 1.8), h: 2.4, double: true, glass: true })),
      ...[[.004, .46, 7], [.474, .996, 8]].map(([a, b, n]) => porch(a, b, 3, 'flat', n, { face: 'right', colour: '#e4e3de', postWidth: .14, treadWidth: .2, floorOffset: -.05, concreteColour: '#b9b2a6' })), man(.3, 'back', '#8d8a84'), man(.5, 'back', '#8d8a84')],
  }],
]);
P = lot(81.25, 3075.48, 1.4512, 230.06, 230.06, 15.5);
picture(5092, 'Olive Street', [91.3, 3060.24], [
  // Pale yellow cottage on the corner: steep main gable with a red-brick chimney up its
  // side, glazed entry wing with a small deck, brown board shutters, lower wing behind.
  [511022909, {
    parts: [P(-3, 6.1, -1.7, 2.8, 2.95, 5.3, 'gable', 'u'), P(1.4, 4.8, 2.6, 5.9, 2.75, 3.9, 'gable', 'v'), P(-5.1, 5.7, -8.4, -1.6, 2.8, 4.5, 'gable', 'v')], extra: P.outline([-3, 2.8], [1.4, 2.8], [1.4, 5.9], [4.8, 5.9], [4.8, 2.8], [6.1, 2.8], [6.1, -1.7], [5.7, -1.7], [5.7, -8.4], [-5.1, -8.4], [-5.1, -1.7], [-3, -1.7]),
    style: siding('#e0d8b2', '#b09684', '#ecebe4', { garage: none, chimney: 'none' }), fit: P.raise(.3, '#c9c3ad'),
    add: [glass('front', .8, 1.3, .35, 1.8, '#ecebe4', [2, 2]), { ...man(.65, 'front', '#e6e4dc'), glazedPanel: { sill: .3, tint: .5 } }, porch(.56, .74, 1.8, 'none', 0, { railing: true, colour: '#9a8f80', postColour: '#9a8f80', deckColour: '#a39a8b', stepAt: .5 }), shut(pair(.105, 1.6, .5, 1.55, 'right'), '#7f5a48'),
      tall('right', .265, .7, 1.05, .95), boards('right', .355, .445, -.2, 2.75, '#8f5648', 'brick', { projection: .18 }), P.chimney(5.25, .3, 6.3, '#8f5648', .7, 1.1), tall('right', .485, .55, 1.05, .95), shut(pair(.65, 1.5, 1.05, .9, 'right'), '#7f5a48'), tall('front', .3, .9, .8, 1.3)],
    planting: [bush(.97, 1.4, .5, '#5d7a45', 1)],
  }],
]);
P = lot(72.73, 3039.97, -3.0865, 231.02, 230.87, 14);
picture(5093, 'Olive Street', [91.3, 3060.24], [
  // Red brick ranch, pale grey hip roof with a broad brick chimney: big white-framed picture
  // window, small flat-roofed entry on white posts at the corner, brick planter walls.
  [1069237764, {
    parts: [P(-10.1, 10.1, -4.5, 4.5, 3.1, 4.8, 'hip', 'u')], style: brick('#935a4b', '#c0c0bf', trim, { garage: none, chimney: 'none' }), fit: P.raise(.5, '#935a4b', 'brick'),
    add: [pair(.24, 1.7, .95, 1), { ...door(.585, '#e6e6e2', .2), glazedPanel: { sill: .8, tint: .5 } }, tall('front', .685, .6, 1.1, .5), { ...glass('front', .8, 2.1, .45, 1.45, '#ecebe6') }, P.chimney(3.2, .2, 5.8, '#935a4b', .95, .8), stoop(.55, .625, 1.2),
      porch(.03, .5, 1.8, 'flat', 3, { face: 'right', colour: trim, postWidth: .18, concreteColour: '#b3ada0', stepAt: .85 }), { ...man(.17, 'right'), glazedPanel: { sill: 1, tint: .4 } }, tall('right', .68, .8, .75, 1.1), boards('right', .3, .47, -.1, 2.1, '#7d493c', 'brick', { projection: .12 }), ...fences([P.world(-10.2, 6.8), P.world(-4.6, 6.8), P.world(-4.6, 4.7)], 1, '#7a4742')],
    planting: [bush(.52, 3.6, 1.9, '#5d8a3f', 3.4), bush(.97, 3, 1.5, '#5d8a3f', 3.4), { ...bush(.66, 1.4, .7, '#7f9a45', 1), face: 'right' }],
  }],
]);

// ================================================= Normal Street

P = lot(-250.35, 1065.55, 3.1251, 233.999, 234.11, 14.75);
picture(5094, 'Normal Street', [-274.92, 1084.36], [
  // Grey-blue lap siding, tan hip roof, a raised weathered deck along the east half of the front.
  [856, {
    parts: [P(-10.6, 10.6, -4.6, 4.6, 3.61, 5.2, 'hip', 'u')], style: siding('#b9c0c4', '#a59a8e', '#ecebe6', { chimney: 'none' }), fit: P.raise(.8, '#a9a69c', 'block'),
    add: [...[.51, .615, .75].map(u => tall('front', u, .8, 1.05, 1)), { ...door(.9, '#5c6166', .2), glazedPanel: { sill: .4, tint: .4 } }, porch(.47, .985, 3, 'none', 0, { railing: true, colour: '#9a8f80', postColour: '#9a8f80', deckColour: '#a0968a', stepAt: .93, skirtColour: '#8d8376' }), overhead(.17, 4.2, 2.1)],
    planting: [bush(.86, 2, 1, '#5d7a45', 4.4)],
  }],
]);
P = lot(-295.50, 1101.90, -0.0128, 235.877, 235.92, 14);
picture(5095, 'Normal Street', [-274.92, 1084.36], [
  // Cream ranch, gable end to the street with one shuttered double window; the long side has a deck and a dark storm door.
  [879, {
    parts: [P(-4.4, 4.4, -7.4, 7.4, 3.23, 5.1, 'gable', 'v')], style: siding('#e0ded4', '#94847d', trim, { garage: none, chimney: 'none' }), fit: P.raise(.65, '#a9a69c', 'block'),
    add: [shut(pair(.29, 1.6, .85, 1.35), '#565459'), vent(.42, 3.4, 'front', .5, .5, '#cfccc2'), ...[.35, .575, .745].map(u => shut(tall('left', u, .95, 1, .95), '#565459')), { ...man(.9, 'left', '#4a3c3a'), glazedPanel: { sill: .4, tint: .5 } }, porch(.6, .985, 1.8, 'none', 0, { face: 'left', railing: true, colour: '#9a8676', postColour: '#9a8676', deckColour: '#a08f80', stepAt: .5, skirtColour: '#8d7d6e' })],
  }],
]);
P = lot(-286.85, 1065.55, 3.1335, 234.547, 234.64, 15.5);
picture(5096, 'Normal Street', [-274.92, 1084.36], [
  // Tan ranch on a rise, one garage door at the left under a taller roof, white-railed ramp to a white storm door.
  [858, {
    parts: [P(-10.7, -5.2, -4.7, 4.8, 3.45, 5.7, 'gable', 'u'), P(-5.4, 10.7, -4.7, 4.8, 3.45, 5.5, 'gable', 'u')], style: siding('#b9a998', '#a59789', '#ecebe4', { chimney: 'none' }), fit: P.raise(.75, '#c2b2a0'), driveway: P.drive(-7.6, 4.8, 3.6),
    add: [overhead(.15, 3, 2.1), tall('front', .355, 1, .6, 1.35), { ...door(.48, '#ecebe6', .2), glazedPanel: { sill: .45, tint: .5 } }, tall('front', .575, .9, .65, 1.35), tall('front', .71, .8, 1.25, .75), tall('front', .88, .9, .65, 1.35), porch(.235, .52, 1.8, 'none', 0, { railing: true, colour: '#ecebe6', postColour: '#ecebe6', deckColour: '#c9c5ba', stepAt: .05, skirtColour: '#a99a8a' }), man(.35, 'right')],
    planting: [bush(.67, 1.2, .8, '#7f9a5a', 1)],
  }],
]);

// ================================================= Bryan Street, west

P = lot(-771.15, 1301.84, -0.0551, 234.2, 234.2, 20.75);
S = lot(-788.44, 1299.30, -0.0092, 234.71, 234.57, 18);
picture(5097, 'Bryan Street', [-793.84, 1279.59], [
  // Cream cottage, side gable, low garage end with two old white doors, weathered deck, vine at the corner.
  [208222787, {
    roofType: 'gable', parts: [P(-3.4, 6.5, -6.6, 6.6, 2.95, 4.9, 'gable', 'u'), P(-6.8, -3.2, -1.3, 6.4, 2.6, 3.8, 'gable', 'u')], extra: P.outline([-6.8, 6.4], [-3.4, 6.4], [-3.4, 6.6], [6.5, 6.6], [6.5, -6.6], [-3.4, -6.6], [-3.4, -1.3], [-6.8, -1.3]),
    style: siding('#d6cec0', '#938b83', '#e8e8e2', { garage: none, chimney: 'none' }), fit: { ...P.raise(.35), outlineWalls: false },
    add: [overhead(.13, 1.7, 2, 'front', '#e4e3dc'), man(.235, 'front', '#ecebe6'), tall('front', .39, .85, .85, 1.1), tall('front', .56, .75, .75, 1.3), { ...door(.7, '#ecebe6', .2), glazedPanel: { sill: 1, tint: .5 } }, pair(.85, 1.7, .75, 1.35), porch(.31, .76, 1.5, 'none', 0, { railing: true, colour: '#958c7e', postColour: '#958c7e', deckColour: '#a0978a', stepAt: .88 }), tall('right', .6, .8, .9, 1.1), P.chimney(-1.4, -1, 5.2, '#8d9294', .5, .5)],
    planting: [bush(.985, .9, 2.4, '#6d8f45', .4), bush(.76, 1.2, 1, '#6d8f45', .8)],
  }],
  // Grey cottage under a bright white metal roof: black shutters, tiny gabled entry on white posts, hydrangea at the corner.
  [316608369, {
    parts: [S(-6.9, -2.7, -4.2, 4.2, 2.65, 4, 'gable', 'u'), S(-2.8, 6.9, -4.2, 4.2, 2.95, 4.5, 'gable', 'u')], style: { ...siding('#a5aba6', '#e2e4e6', trim, { chimney: 'none' }), roofMaterial: 'metal' }, fit: { ...S.raise(.4), outlineWalls: false }, driveway: S.drive(-5, 4.2, 3.4),
    add: [overhead(.19, 2.4, 2.05, 'front', '#dfe1dd'), shut(tall('front', .4, .95, 1.05, 1.1), '#2b3036'), shut(tall('front', .585, .8, .9, 1.25), '#2b3036'), { ...door(.682, '#ecebe8', .3), glazedPanel: { sill: .5, tint: .4 } }, porch(.632, .735, 1.1, 'gable', 2, { roofRise: .35, colour: trim, postWidth: .14, gableFill: true, gableColour: '#ecebe8', stepAt: .5, stepWidth: 1.1 }), shut(pair(.875, 1.7, .9, 1.2), '#2b3036')],
    planting: [bush(.92, 1.9, .9, '#8fae7a', .9)],
  }],
]);
picture(5098, 'Bryan Street', [-793.84, 1279.59], [], [
  // Pale grey-green board siding behind the mulberry.
  [129456183, { wall: 'siding', wallColour: '#b6bcb6', roofColour: '#938880', trim: '#ecebe6' }, {}, 5036],
]);

// ================================================= Lakeview Drive

const arch = (window, rise) => ({ ...window, style: 'arched', ...(rise ? { archRise: rise } : {}) });
P = lot(918.15, 252.82, 1.596, 230.106, 229.24, 22);
picture(5100, 'Lakeview Drive', [948.81, 237.08], [
  // Cream house with pinkish brick corners: tall gabled garage wing at the right, porch on
  // slim posts under the main roof, and a big gabled dormer with a double window.
  [1007820340, {
    storeys: 1, parts: [P(-8.3, 1.4, -3.8, 5.4, 4, 7.4, 'gable', 'u'), P(1, 8.4, -5.1, 7, 4.3, 8.7, 'gable', 'v'), P(-4.5, 1.2, -7.1, -2, 4, 5.6, 'gable', 'v')], extra: P.outline([-8.3, 5.4], [1, 5.4], [1, 7], [8.4, 7], [8.4, -5.1], [1.4, -5.1], [1.4, -7.1], [-4.5, -7.1], [-4.5, -3.8], [-8.3, -3.8]),
    style: siding('#d9d2c3', '#8b8b8e', '#ecebe4', { chimney: 'none' }), fit: { ...P.raise(2.05, '#b3a494', 'brick'), outlineWalls: false }, driveway: P.drive(4.4, 7, 5.6),
    add: [three(.17, 2, .65, 1.6), porch(.28, .545, 1.5, 'shed', 4, { roofRise: .35, colour: trim, postWidth: .12, concreteColour: '#b9b2a6' }), { ...door(.45, '#54433b', .2), glazedPanel: { sill: .4, tint: .4 } }, tall('front', .53, .7, .8, 1.3), overhead(.77, 5, 2.2, 'front', '#e4dfd2'), boards('front', .557, .6, -1, 2.5, '#b09c8c', 'brick'), boards('front', .955, 1, -1, 2.5, '#b09c8c', 'brick'),
      dormer(.44, 3.4, 'gable', { wallHeight: 1.7, rise: 1.6, setback: 1.2, windowWidth: 1.7, windowHeight: 1.3, windowPanes: [4, 3], colour: '#d9d2c3' })],
    planting: [bush(.16, 2.6, .9, '#7d5550', .9), bush(.03, 1.6, 1.3, '#4c6a3a', .9), bush(.93, 4, 1.7, '#7d9a55', 7)],
  }],
]);
P = lot(918.83, 226.68, 1.6024, 230.469, 231.38, 21.5);
picture(5101, 'Lakeview Drive', [948.81, 237.08], [
  // Cream siding and red-brown brick, brown shingles: garage gable at the right, set-back upper storey
  // with a small gable over a double window, tall gridded windows beside the entry, sided chimney at the left end.
  [779175840, {
    storeys: 1, parts: [P(-6.2, 6.1, -7.4, 4.6, 4.2, 8.6, 'gable', 'u'), P(.4, 6.1, 1, 7.3, 4.2, 7.4, 'gable', 'v'), { ...P(-2.8, 2.4, -4, 2.7, 7.4, 9.7, 'gable', 'u'), stepWalls: true }], extra: P.outline([-6.2, 4.6], [.4, 4.6], [.4, 7.3], [6.1, 7.3], [6.1, -7.4], [-6.2, -7.4]),
    style: siding('#d6cdbd', '#93877f', '#e6e0d2', { chimney: 'none' }), fit: { ...P.raise(.3, '#a99f92'), outlineWalls: false }, driveway: P.drive(3.2, 7.3, 5.6),
    add: [boards('front', 0, .55, -.1, 2.75, '#a07264', 'brick', { projection: .02 }), boards('front', .54, .61, -.1, 2.6, '#a07264', 'brick', { projection: .03 }), boards('front', .93, 1, -.1, 2.6, '#a07264', 'brick', { projection: .03 }), glass('front', .075, .95, .75, 1.9, '#d9d2c2', [4, 6]), glass('front', .185, .95, .75, 1.9, '#d9d2c2', [4, 6]),
      { ...door(.41, '#4d4038', .3), glazedPanel: { sill: .3, tint: .5 } }, porch(.3, .53, 1.3, 'shed', 1, { roofRise: .3, colour: '#e0d9ca', postAt: .95, postWidth: .3, concreteColour: '#b9b2a6' }), overhead(.77, 4.4, 2.1, 'front', '#d9cfbc'), vent(.77, 4.6, 'front', .6, .6, '#e0d9ca'), { ...pair(.56, 1.5, 4.75, 1.25), wallAt: P.world(.7, 2.7) }, P.chimney(-5.7, -.4, 9, '#d6cdbd', 1, 1.6)],
    planting: [bush(.13, 3, 1, '#3f5a30', .9), bush(.32, 2, 1.7, '#c5bd45', 1.2), bush(.46, 1.6, .9, '#5d8040', 1.6), bush(-.06, 3, 1.1, '#5b4643', .3)],
  }],
], [
  // Taupe house next door: brick entry, white garage door, rust shutters.
  [104968201, { wall: 'siding', wallColour: '#c3b5a3', roofColour: '#958a80', trim: '#e4ddd0', shutters: '#8d6153', porch: 'portico', garage: { type: 'attached', doors: 1, wide: true, side: 'right', faces: 'street', colour: '#e8e6e0' } }],
]);
P = lot(959.98, 99.67, 2.759, 233.647, 233.46, 26.75);
picture(5102, 'Lakeview Drive', [974.65, 121.69], [
  // White lap siding on tan field stone, brown shingles: three white carriage doors between
  // stone piers, a great gable above them with an arched light, a second gable with a tall
  // arched window, and a stone gable at the left with an arched picture window.
  [83268025, {
    storeys: 1, parts: [P(-10.2, 5.5, -8.3, 5, 4, 9.6, 'hip', 'u'), P(-1.4, 10.9, 2.5, 10.1, 3.9, 5.9, 'hip', 'u'), P(-11, -6.6, 2, 7.6, 4.1, 6.2, 'gable', 'v'), { ...P(1, 9, -4, 8.2, 5, 8.9, 'gable', 'v'), stepWalls: true }, { ...P(-7.6, -2.6, -4, 4.4, 6.6, 8.9, 'gable', 'v'), stepWalls: true }],
    extra: P.outline([-11, 7.6], [-6.6, 7.6], [-6.6, 5], [-1.4, 5], [-1.4, 10.1], [10.9, 10.1], [10.9, 2.5], [5.5, 2.5], [5.5, -8.3], [-10.2, -8.3], [-10.2, 2], [-11, 2]),
    style: siding('#eceef0', '#a59385', trim, { chimney: 'none' }), fit: { ...P.raise(1.25, '#b3a693', 'stone'), outlineWalls: false }, driveway: P.drive(4.9, 10.1, 9),
    add: [...[.571, .731, .895].map(u => overhead(u, 2.7, 2.4)), ...[[.438, .505], [.636, .666], [.796, .828], [.96, 1]].map(([a, b]) => boards('front', a, b, -.5, 2.75, '#b5a792', 'stone', { projection: .12 })), boards('front', 0, .201, -.5, 2.95, '#b5a792', 'stone', { projection: .02 }),
      arch(pair(.1, 1.9, .8, 1.2), .6), boards('front', .2, .44, -.5, 2.7, '#b5a792', 'stone', { projection: .02 }), { ...door(.3, '#5d4a3f', .3), sidelights: true, glazedPanel: { sill: .3, tint: .5 } },
      { ...arch(pair(.27, 1.3, 4.1, 1.2), .5), wallAt: P.world(-5.1, 4.4), gable: true }, { ...arch(pair(.731, .95, 4.8, .9), .4), wallAt: P.world(5, 8.2), gable: true }],
    planting: [bush(.09, 4.4, 1, '#8d88a5', 1.2), { ...bush(.0, 2.2, 4, '#6d8488', 2.4), kind: 'cone' }],
  }],
], [
  // Brick and sage siding behind the pines, long tan hip roof.
  [792672222, { wall: 'brick', wallColour: '#91665a', roofColour: '#a7958a', trim: '#ecebe6', porch: 'portico' }],
]);
P = lot(997.87, 139.80, -0.4299, 235.457, 235.51, 19.25);
picture(5103, 'Lakeview Drive', [974.65, 121.69], [
  // Tan siding between brick corners: steep garage gable with a half-round vent and one wide
  // carriage door, two-storey gabled bay with maroon shutters, white-railed porch behind the crab apple.
  [1036772967, {
    storeys: 1, parts: [P(-8.5, -.6, -1.6, 8.4, 3.15, 6.6, 'gable', 'v'), P(-5.9, 9.1, -8.2, 1, 3.3, 7.8, 'hip', 'u'), P(-1, 4.3, -5, 5.3, 6, 8.2, 'gable', 'v')], extra: P.outline([-8.5, 8.4], [-.6, 8.4], [-.6, 5.3], [4.3, 5.3], [4.3, 1], [9.1, 1], [9.1, -8.2], [-5.9, -8.2], [-5.9, -1.6], [-8.5, -1.6]),
    style: siding('#cfc6b2', '#92796f', '#e8e4d8', { chimney: 'none' }), fit: { ...P.raise(.25, '#a99f92'), wallEaves: 'split' }, driveway: P.drive(-4.5, 8.4, 5.6),
    add: [overhead(.226, 5, 2.2), boards('front', 0, .063, -.1, 2.6, '#a06658', 'brick', { projection: .14 }), boards('front', .388, .449, -.1, 2.6, '#a06658', 'brick', { projection: .14 }), vent(.224, 5, 'front', .9, .5, '#ecebe4'), shut(pair(.585, 1.4, 3.75, 1.3), '#7d5054'), shut(pair(.56, 1.4, .7, 1.45), '#7d5054'),
      porch(.455, .727, 1.2, 'shed', 0, { roofOnly: true, roofRise: .5, colour: '#e8e4d8' }), { ...door(.675, '#5d3f38', .3), glazedPanel: { sill: .4, tint: .4 } }, { ...porch(.735, .985, 1.8, 'shed', 3, { roofRise: .45, colour: trim, postWidth: .16, railing: true }), wallAt: P.world(6.5, 1) }, { ...tall('front', .85, 1, .6, 1.4), wallAt: P.world(6.5, 1) }],
    planting: [bush(.52, 2.2, 1.2, '#3f5a30', 1), bush(.62, 3.6, .6, '#b5a545', 1.6), { ...bush(.85, 3.4, .6, '#b5a545', 2.6), wallAt: P.world(6.5, 1) }],
  }],
]);
picture(5104, 'Lakeview Drive', [974.65, 121.69], [], [
  // Taupe brick with arched entry and windows, charcoal roof, white siding toward the back.
  [335583609, { form: 'ranch', wall: 'brick', wallColour: '#aa9f8e', roofColour: '#73767f', trim: '#e6e4de', porch: 'recessed' }],
]);

// ================================================= East Street duplexes

P = lot(1711.29, 1653.72, 1.5424, 225.86, 225.86, 22.25);
S = lot(1711.56, 1633.74, 1.5421, 225.88, 225.88, 21.5);
picture(5105, 'East Street', [1735.31, 1644.2], [
  // Pale grey two-storey duplex: gabled double garage in front, shuttered sashes above it, white entry door under a little dark roof.
  [2266141342, {
    storeys: 2, parts: [P(-5.4, 5.4, -7.9, .8, 5.7, 7.6, 'gable', 'u'), P(-5.4, 3.3, -3, 4.9, 5.7, 7.6, 'gable', 'v'), P(-4.9, 3.6, 4.6, 7.9, 2.8, 4.2, 'gable', 'v')], extra: P.outline([-4.9, 7.9], [3.6, 7.9], [3.6, 4.9], [3.3, 4.9], [3.3, .8], [5.4, .8], [5.4, -7.9], [-5.4, -7.9], [-5.4, 4.9], [-4.9, 4.9]),
    style: { ...siding('#d3d7dc', '#8d867f', trim, { chimney: 'none' }), form: 'duplex' }, fit: { ...P.raise(.15), outlineWalls: false }, driveway: P.drive(-.6, 7.9, 8),
    add: [overhead(.265, 3, 2.15), overhead(.62, 3.2, 2.15), vent(.44, 2.95, 'front', .5, .8, trim), ...[[-3.9, 0], [1.75, 0]].map(([u]) => ({ ...shut(tall('front', (u + 5.4) / 10.8, .95, 3.5, 1.45), '#3a3a3f'), wallAt: P.world(u, 4.9) })), { ...gableLight(.4, .4, 5.75, .5), wallAt: P.world(-1.05, 4.9) }, { ...door(.91, '#e6e9ec', .2), glazedPanel: { sill: 1, tint: .5 } }, tall('front', .91, .9, 3.4, 1.2),
      porch(.815, .995, 1, 'shed', 0, { roofOnly: true, roofRise: .5, colour: trim, roofColour: '#5d5a58' }), tall('right', .5, .8, 3.5, 1.3), tall('right', .75, .8, .9, 1.2)],
    planting: [bush(.86, 1.2, .8, '#4c6a45', 2.4), { ...bush(.5, 1.8, 2, '#3f5d30', .9), face: 'right' }],
  }],
], [
  [2254512679, { wall: 'siding', wallColour: '#c8b39d', roofColour: '#a9948a', trim: '#ecebe4', porch: 'portico' }],
]);
picture(5106, 'East Street', [1735.31, 1644.2], [
  // Its beige twin, turned the other way: olive-brown shutters, entry at the left.
  [2260961059, {
    storeys: 2, parts: [S(-5.3, 5.3, -8.6, .8, 5.75, 7.5, 'gable', 'u'), S(-3.4, 5.3, -3.5, 5.6, 5.75, 7.5, 'gable', 'v'), S(-3.8, 4.8, 5.3, 8.6, 2.8, 4.2, 'gable', 'v')], extra: S.outline([-3.8, 8.6], [4.8, 8.6], [4.8, 5.6], [5.3, 5.6], [5.3, -8.6], [-5.3, -8.6], [-5.3, .8], [-3.4, .8], [-3.4, 5.6], [-3.8, 5.6]),
    style: { ...siding('#d2c8b7', '#988b80', trim, { chimney: 'none' }), form: 'duplex' }, fit: { ...S.raise(.15), outlineWalls: false }, driveway: S.drive(.6, 8.6, 8),
    add: [overhead(.33, 2.9, 2.1), overhead(.7, 2.9, 2.1), vent(.547, 2.95, 'front', .5, .8, trim), ...[-1.7, 2.9].map(u => ({ ...shut(tall('front', (u + 5.3) / 10.6, .95, 3.5, 1.45), '#625e50'), wallAt: S.world(u, 5.6) })), { ...door(.1, '#ecebe6', .2), glazedPanel: { sill: 1, tint: .5 } }, tall('front', .1, .9, 3.4, 1.2),
      porch(.005, .178, 1, 'shed', 0, { roofOnly: true, roofRise: .5, colour: trim, roofColour: '#6d6660' }), tall('left', .36, .8, 1, 1.1)],
    planting: [bush(.15, 1.2, .8, '#8a5a6d', 2)],
  }],
], [
  [2221205909, { wall: 'siding', wallColour: '#d9d3bd', roofColour: '#988b80', trim }],
]);

// ================================================= 16th Street and Maple Street

picture(5107, '16th Street', [739.73, 520.16], [], [
  // Grey-painted house on the bank, white-sided gable end over the drive, charcoal roof.
  [985579416, { wall: 'siding', wallColour: '#9a9c94', roofColour: '#797a7e', trim: '#eceeec', wall2: { where: 'gables', material: 'siding', colour: '#e8eaec' }, porch: 'full' }, { roofType: 'gable' }],
]);
P = lot(757.14, 545.41, -0.0116, 239.032, 239.11, 17.5);
picture(5108, '16th Street', [739.73, 520.16], [
  // Red-brick ranch, brown hip roof, wide cream garage door at the left, shaded porch on
  // turned posts, weeping mulberry on the lawn, white siding round the side.
  [732114822, {
    parts: [P(-10.9, 10.9, -7.6, 7.6, 2.95, 5, 'hip', 'u')], style: brick('#92594b', '#988980', '#d9cdb5', { chimney: 'none' }), fit: P.raise(.2), driveway: P.drive(-7.3, 7.6, 6),
    add: [overhead(.165, 5.2, 2.2, 'front', '#d9cbb0'), door(.385, '#e4dfd2', .3), three(.52, 2.4, .5, 1.6), porch(.42, .64, 1.3, 'shed', 4, { roofRise: .2, colour: '#d9cdb5', postWidth: .1, concreteColour: '#b3aca0', treadWidth: .2 }), tall('front', .76, 1, .9, 1.1), shut(tall('front', .905, .8, .95, .95), '#3f4045'),
      boards('right', 0, 1, -.1, 2.5, '#e4e6e6', 'siding', { projection: .02 }), ...lights('right', [.15, .5, .8], .7, 1, .9)],
    planting: [bush(.78, 5, 3.2, '#6d9a45', 5), bush(.5, 3.4, .5, '#7f9a45', 1.6), bush(.94, 2.4, .8, '#5b4a4d', .9)],
  }],
]);
P = lot(728.68, 549.88, -1.4878, 239.14, 238.88, 18.75);
picture(5109, '16th Street', [739.73, 520.16], [
  // Tan board-and-batten ranch, gable end to 16th Street, rust-brown roof, dark shutters, grey board fence round the yard.
  [627747287, {
    parts: [P(-11.3, 11.3, -4.1, 4.1, 2.95, 4.4, 'gable', 'u')], style: siding('#c2b5a3', '#a58576', '#ecebe4', { chimney: 'none' }), fit: P.raise(.35),
    add: [shut(tall('left', .28, .85, 1.1, .95), '#474a50'), shut(tall('left', .7, .85, 1.1, .95), '#474a50'), ...lights('back', [.88, .7, .5], .8, 1, 1.2), { ...man(.8, 'back', '#ecebe6', 1.7), double: true, glass: true }, ...fences([P.world(-11.4, -4.2), P.world(-11.4, -13)], 1.8, '#8d867e')],
    planting: [{ ...bush(.24, 2.4, 1.7, '#5d7a50', .9), face: 'left' }, { ...bush(.78, 3.2, 1.8, '#7f9a55', 1.1), face: 'left' }],
  }],
]);
P = lot(726.37, 506.11, 3.0832, 237.5, 237.5, 16.25);
picture(5110, '16th Street', [739.73, 520.16], [
  // Tan split-level under pale grey hip roofs: raised bedroom end over a stone base at the
  // left, stone entry, open double garage at the right, roses by the drive.
  [254793263, {
    parts: [P(-4.4, 9.2, -3.1, 5.9, 3.05, 4.9, 'hip', 'u'), P(-9.3, -4.2, -4.2, 5.4, 4, 5.1, 'hip', 'v'), P(-2.4, 3.4, -6.3, -2.5, 3, 4, 'hip', 'v')], extra: P.outline([-9.3, 5.4], [-4.4, 5.4], [-4.4, 5.9], [9.2, 5.9], [9.2, -3.1], [3.4, -3.1], [3.4, -6.3], [-2.4, -6.3], [-2.4, -4.2], [-9.3, -4.2]),
    style: siding('#cdbda0', '#b9b7b5', '#e4dcc8', { form: 'ranch', chimney: 'none' }), fit: { ...P.raise(.35, '#a3917d', 'stone'), outlineWalls: false }, driveway: P.drive(5, 5.9, 5.4),
    add: [overhead(.77, 4.7, 2.15, 'front', '#4a443e'), door(.41, '#ecebe4', .3), boards('front', .43, .485, -.1, 2.4, '#a3907c', 'stone', { projection: .1 }), pair(.555, 2, .6, 1.4), boards('front', 0, .262, -.3, 1.15, '#a3907c', 'stone', { projection: .06 }), shut(tall('front', .19, 1.1, 2.1, 1.1), '#33343a'), glass('front', .18, 1.6, .15, .7, '#d9d2c2', [2, 1]),
      porch(.29, .5, 1.2, 'shed', 1, { postAt: .97, roofRise: .2, colour: '#e4dcc8', postWidth: .14, concreteColour: '#b3aca0' })],
    planting: [bush(1, 3, 2.3, '#6d8f45', 3), bush(.33, 1.4, .8, '#4c6a3a', 1.8)],
  }],
]);

// ================================================= Alexander Street

P = lot(1156.13, 793.11, -1.5695, 233.983, 233.99, 22.5);
picture(5111, 'Alexander Street', [1129.79, 825.82], [], [
  // Senior apartments: cream siding panels over red brick, long grey-brown roof.
  [739324783, { wall: 'siding', wallColour: '#dcd5c0', roofColour: '#96918a', trim: '#ecebe4', wall2: { where: 'lower', material: 'brick', colour: '#9d6555' } },
    { parts: [P(-15.6, 15.5, -7.8, 7.8, 2.5, 5.5, 'gable', 'u')], extra: P.outline([-15.6, 7.8], [15.5, 7.8], [15.5, -7.8], [-15.6, -7.8]) }],
]);
P = lot(1160.38, 830.64, -1.5963, 233.011, 233.01, 26.25);
picture(5112, 'Alexander Street', [1129.79, 825.82], [
  // The next block: cream siding above a dark brick base, brick panel in the middle, single and paired sashes.
  [196675688, {
    parts: [P(-11.9, 11.8, -8.2, 8.1, 2.45, 5.8, 'gable', 'u')], style: siding('#dcd6c2', '#94908a', '#ecebe4', { garage: none, chimney: 'none' }), fit: P.raise(.15, '#80594d', 'brick'),
    add: [boards('front', 0, 1, -.1, .3, '#80594d', 'brick', { projection: .1 }), boards('front', .425, .545, .3, 2.15, '#80594d', 'brick', { projection: .1 }), boards('front', .975, 1, .3, 2.15, '#80594d', 'brick', { projection: .1 }), boards('front', 0, .025, .3, 2.15, '#80594d', 'brick', { projection: .1 }),
      ...[.235, .4, .575, .75].map(u => tall('front', u, .95, .45, 1.55)), pair(.895, 1.9, .45, 1.55), pair(.1, 1.9, .45, 1.55), boards('right', 0, 1, -.1, 2.2, '#80594d', 'brick', { projection: .02 }), boards('left', 0, 1, -.1, 2.2, '#80594d', 'brick', { projection: .02 }), man(.4, 'back'), man(.6, 'back')],
  }],
]);
P = lot(1104.62, 844.61, 1.5617, 236.246, 236.24, 23);
picture(5113, 'Alexander Street', [1129.79, 825.82], [
  // White lap-sided cottage behind the maple: open gabled carport at the left, weathered porch deck, two clipped yews.
  [804322819, {
    parts: [P(-2, 9.2, -5.7, 4, 2.8, 5, 'gable', 'u'), { ...P(-9.1, -2, -5.7, 5.7, 2.9, 4.7, 'gable', 'v'), open: { postWidth: .16 } }], extra: P.outline([-9.1, 5.7], [-2, 5.7], [-2, 4], [9.2, 4], [9.2, -5.7], [-9.1, -5.7]), style: siding('#e4e6e9', '#a3a5a8', trim, { garage: none, chimney: 'none' }), fit: P.raise(.5, '#b5b1a8', 'block'), driveway: P.drive(-5.5, 5.7, 5),
    add: [porch(.51, .83, 1.8, 'shed', 3, { roofRise: .35, colour: trim, postWidth: .16, railing: true, deckColour: '#a39a8c', stepAt: .06, skirtColour: '#a39a8c' }), tall('front', .554, .8, .8, 1.2), { ...door(.664, '#e6e8ea', .2), glazedPanel: { sill: .5, tint: .5 } }, tall('front', .75, .9, .7, 1.3), pair(.925, 1.5, .8, 1.2), ...lights('right', [.4, .7], .9, .8, 1.2)],
    planting: [bush(.89, 1.6, 1.3, '#5d8a45', 1), bush(.985, 1.6, 1.3, '#5d8a45', 1)],
  }],
]);
P = lot(1105.17, 817.47, 1.5466, 235.693, 235.78, 22.25);
picture(5114, 'Alexander Street', [1129.79, 825.82], [
  // Taupe bungalow under a rust-brown roof: smaller gable over the porch, stained deck rail, tall windows down the side.
  [865985372, {
    parts: [P(-4.7, 4.7, -6.9, 4.9, 3.2, 6, 'gable', 'v')], extra: P.outline([-4.7, 4.9], [4.7, 4.9], [4.7, -6.9], [-4.7, -6.9]), style: siding('#aca191', '#9b7a6e', '#e6e2d8', { garage: none, chimney: 'none' }), fit: P.raise(.6, '#b5b1a6', 'block'), driveway: P.gravel(-6.6, 2),
    add: [porch(.02, .64, 2, 'gable', 2, { roofRise: 1.5, colour: '#8f6d54', postColour: '#e6e2d8', postWidth: .14, railing: true, gableFill: true, gableColour: '#aca191', gableMaterial: 'siding', deckColour: '#8f6d54', skirtColour: '#8a6a52', stepAt: .82 }), { ...door(.4, '#e6e2d8', .2), glazedPanel: { sill: .7, tint: .5 } }, tall('front', .74, 1, .5, 1.6), ...[.2, .42, .64, .86].map(u => tall('left', u, .6, .5, 1.6)), ...lights('right', [.3, .7], .8, .6, 1.4)],
    planting: [{ ...bush(.55, 5, .8, '#7f9a55', .7), face: 'left' }],
  }],
]);

// ================================================= Morningside Drive

P = lot(868.11, 407.01, -1.5585, 237.14, 237.42, 19.5);
picture(5115, 'Morningside Drive', [846.37, 424.05], [
  // Pale grey ranch: gabled garage bay at the right with a wide white door and a man door,
  // porch on paired white posts, red maple on the lawn.
  [615564904, {
    parts: [P(-10.6, 10.6, -5.3, 4.6, 3.95, 6.4, 'gable', 'u'), P(3.4, 9.6, 1, 5.7, 3.95, 5.7, 'gable', 'v')], extra: P.outline([-10.6, 4.6], [3.4, 4.6], [3.4, 5.7], [9.6, 5.7], [9.6, 4.6], [10.6, 4.6], [10.6, -5.3], [-10.6, -5.3]),
    style: siding('#d9dcdf', '#9c9792', trim, { chimney: 'none' }), fit: { ...P.raise(.35), outlineWalls: false }, driveway: P.drive(7, 5.7, 5),
    add: [overhead(.84, 3.8, 2.1), man(.717, 'front', '#ecebe8'), shut(tall('front', .145, .95, 1, 1.3), '#e4e6e8'), porch(.24, .655, 1.4, 'shed', 5, { roofRise: .25, colour: trim, postWidth: .24, archRise: .18, archesBetweenPosts: true, concreteColour: '#b9b2a6', treadWidth: .2 }), door(.36, '#4a4a4d', .3), tall('front', .42, .9, .8, 1.4), shut(tall('front', .61, .9, .9, 1.3), '#e4e6e8'), tall('right', .24, .7, 1.1, 1)],
    planting: [bush(.5, 3, 2.8, '#6a4245', 3), bush(.52, 2.4, .8, '#a5a040', 3.4), bush(.99, 2.6, 1.6, '#6d9045', 1.4), { ...bush(.2, 2.4, 1, '#4c6a3a', 1), face: 'right' }],
  }],
]);
P = lot(869.79, 434.11, -1.4541, 238.58, 238.58, 21.25);
picture(5116, 'Morningside Drive', [846.37, 424.05], [
  // Brown-red brick ranch on a rise: black shutters, recessed white entry with brick steps,
  // two garage doors in a hipped wing at the right.
  [714987076, {
    parts: [P(-10.5, 5.3, -5.8, 4, 3.95, 6.4, 'hip', 'u'), P(4.7, 10.5, -5.8, 5.6, 3.95, 6, 'hip', 'v')], extra: P.outline([-10.5, 4], [4.7, 4], [4.7, 5.6], [10.5, 5.6], [10.5, -5.8], [-8.3, -5.8], [-8.3, 1], [-10.5, 1]), style: brick('#7a5a4b', '#9b948c', '#e6e2d6', { chimney: 'none' }), fit: { ...P.raise(1.65, '#7a5a4b', 'brick'), outlineWalls: false }, driveway: P.drive(7.6, 5.6, 6),
    add: [shut(tall('front', .4, 1, .95, 1.3), '#2f3034'), shut(tall('front', .56, .85, 1.2, .95), '#2f3034'), { ...door(.255, '#ecebe4', .3), glazedPanel: { sill: .5, tint: .5 } }, porch(.18, .3, 1.3, 'none', 0, { concreteColour: '#a98a7a', stepAt: .75 }), man(.685, 'front', '#ecebe4'), overhead(.795, 2.6, 2.2), overhead(.93, 2.4, 2.2), tall('front', .08, .9, .95, 1.3)],
    planting: [bush(.13, 2.2, 2, '#3f6a30', 1.4)],
  }],
]);
P = lot(814.03, 410.40, 1.543, 238.84, 238.84, 27.25);
picture(5117, 'Morningside Drive', [846.37, 424.05], [
  // Long dark-brown brick ranch, tan shingles: deep porch on braced cedar posts, leaded
  // door and wide picture window, broad brick chimney, a row of clipped shrubs.
  [199790608, {
    parts: [P(-13.5, 13.5, -3.4, 6.2, 3, 5.4, 'hip', 'u'), P(-13.5, -4, -8.2, 0, 3, 5, 'hip', 'v')], extra: P.outline([-13.5, 6.2], [13.5, 6.2], [13.5, -3.4], [-4, -3.4], [-4, -8.2], [-13.5, -8.2]), style: brick('#776459', '#b39c8a', '#c9b496', { chimney: 'none' }), fit: { ...P.raise(.3, '#776459', 'brick'), outlineWalls: false },
    add: [...[.08, .235, .755, .915].map(u => framed(pair(u, 1.4, .75, 1.35), '#d9cdb5')), { ...door(.365, '#4a3f38', .3), glazedPanel: { sill: .2, tint: .4 } }, framed(triple(.5, 2.9, .5, 1.6), '#d9cdb5'), porch(.31, .685, 1.6, 'shed', 5, { roofRise: 0.75, colour: '#bfa98c', postWidth: .2, braces: true, concreteColour: '#9a8f86', treadWidth: .2, eave: 2.15, datum: 239.14 }), P.chimney(-3, 1.2, 6.3, '#776459', 1.9, .8)],
    planting: [bush(.06, 1.7, .9, '#a58a6a', 1), bush(.13, 1.5, .7, '#8a5d5f', 1), bush(.24, 1.5, .8, '#7f9a45', 1), bush(.29, 1.6, .9, '#a58a6a', 1), bush(.46, 1.6, .6, '#8fa845', 2.4), bush(.6, 1.8, .8, '#7f9a45', 2.4), bush(.83, 1.4, .5, '#8a5d5f', 1), bush(.95, 2, .9, '#a5866a', 1)],
  }],
]);

// ================================================= Garr Field Avenue: these two face the avenue, not Hillcrest

P = lot(-948.84, 2458.47, -1.5863, 223.84, 223.5, 18);
S = lot(-947.4, 2482.68, -1.5478, 223.95, 223.35, 18);
picture(5118, 'Garr Field Avenue', [-977.17, 2468.74], [
  // Beige split-foyer: gabled wing over the garage at the left, white door between
  // sidelights, white-shuttered triple sashes upstairs and at ground level, concrete steps.
  [730194528, {
    storeys: 1, parts: [P(-8.3, 6.6, -6, 4.8, 4.5, 6.7, 'gable', 'u'), P(-8.3, -2.6, 0, 6, 4.5, 6.4, 'gable', 'v')], extra: { ...P.outline([-8.3, 6], [-2.6, 6], [-2.6, 4.8], [6.6, 4.8], [6.6, -6], [-8.3, -6]), front: -1.5863 },
    style: siding('#d0c9bd', '#b3afa8', trim, { garage: none, chimney: 'none' }), fit: { ...P.raise(.65, '#b5afa5'), outlineWalls: false }, driveway: P.drive(-5.6, 6, 4),
    add: [overhead(.19, 3.6, 2, 'front', '#ecebe8'), shut(tall('front', .2, 1.3, 2.2, 1.4), '#eceeec'), { ...door(.475, '#e8e8e6', .3), sidelights: true, glazedPanel: { sill: .8, tint: .5 } }, shut(three(.755, 2, 2.05, 1.6), '#eceeec'), shut(three(.76, 1.8, -.2, .85), '#eceeec'), porch(.39, .56, 1.6, 'none', 0, { concreteColour: '#b3a692', stepAt: .25 })],
    planting: [bush(.95, .9, 1.2, '#5d7a40', .5)],
  }],
  // White split-foyer beside it: bay window under a black roof in the left gable, tan brick
  // entry, maroon shutters, two garage doors below at the right.
  [825007440, {
    storeys: 1, parts: [S(-7.9, 7.9, -5.3, 4.4, 3.65, 6, 'gable', 'u'), S(-7.9, -2.5, 0, 5.3, 3.65, 5.4, 'gable', 'v')], extra: { ...S.outline([-7.9, 5.3], [-2.5, 5.3], [-2.5, 4.4], [7.9, 4.4], [7.9, -5.3], [-7.9, -5.3]), front: -1.5478 },
    style: siding('#e8ebee', '#777980', trim, { garage: none, chimney: 'none' }), fit: { ...S.raise(.35, '#bfae9b', 'brick'), outlineWalls: false }, driveway: S.drive(5, 4.4, 6),
    add: [boards('front', 0, .342, -.35, .95, '#bfae9b', 'brick', { projection: .08 }), boards('front', .345, .495, -.35, 3.4, '#bfae9b', 'brick', { projection: .03 }), triple(.17, 2.4, 1.6, 1.4), porch(.06, .285, .7, 'shed', 0, { roofOnly: true, roofRise: .35, eave: 3.4, datum: 223.95, colour: trim, roofColour: '#3a3a3f', treadWidth: .2, concreteColour: '#b9ad9d' }), glass('front', .17, 1.2, 0, .7, '#e8e8e4', [2, 1]),
      { ...door(.42, '#eceeec', .1), sidelights: true }, porch(.34, .53, 1.6, 'none', 0, { railing: true, colour: '#5d5048', postColour: '#5d5048', concreteColour: '#b9b2a6', stepAt: .15 }), overhead(.635, 2.4, 2), overhead(.85, 2.6, 2), shut(tall('front', .645, .85, 2.3, 1.2), '#6d4b4c'), shut(tall('front', .885, .85, 2.3, 1.2), '#6d4b4c')],
    planting: [bush(.01, 2.2, 1.8, '#6d8f45', .9)],
  }],
]);
picture(5119, 'Garr Field Avenue', [-977.17, 2468.74], [], [
  // Cream lap siding, long grey hip roof, dark shutters.
  [1648937947, { wall: 'siding', wallColour: '#e0dccd', roofColour: '#9c9b99', trim: '#ecebe4', shutters: '#4d4d4a' }, { planting: [bush(.62, .9, .55, '#4a5f36', .7, 'back'), bush(.7, .9, .5, '#4a5f36', .7, 'back'), bush(.9, .9, .55, '#4a5f36', .7, 'back')],
    add: [overhead(.17, 4.7, 2.2, 'back', '#ecebe2'), { kind: 'lantern', u: .337, face: 'back', y: 1.75 }, { kind: 'lantern', u: .43, face: 'back', y: 1.75 }, { ...door(.385, '#ecebe4', .95, 'back'), lites: true }, sash(.8, 1, '#4d4d4a', .95, 1.15, 'back'), ...lights('front', [.25, .5, .75], 1, .9, 1.2, '#4d4d4a'), ...lights('left', [.2, .45, .7], .9, .9, 1.2), door(.6, '#ecebe4', .5, 'left'), sash(.8, .9, '#4d4d4a', .9, 1.2, 'right')] }],
]);
P = lot(-1001.85, 2452.03, 1.5979, 221.924, 222.24, 23.75);
picture(5120, 'Garr Field Avenue', [-977.17, 2468.74], [
  // White ranch, charcoal roof: black garage door in the gabled wing at the right, black
  // window in the gable end, pear tree and day lilies along the walk.
  [1747292387, {
    parts: [P(-7, 7.1, -8.9, 5.2, 3.2, 6.2, 'gable', 'u'), P(.9, 7.1, 0, 7.6, 3.1, 5.1, 'gable', 'v')], extra: P.outline([-7, 5.2], [.9, 5.2], [.9, 7.6], [7.1, 7.6], [7.1, -8.9], [-7, -8.9]), style: siding('#e9ebee', '#777981', trim, { chimney: 'none' }), fit: { ...P.raise(.5, '#c9c5ba'), outlineWalls: false }, driveway: P.drive(4, 7.6, 5.4),
    add: [overhead(.78, 4.7, 2.15, 'front', '#3a3838'), { ...door(.46, '#eceeee', .3), glazedPanel: { sill: .4, tint: .5 } }, tall('front', .12, 1, .8, 1.3), framed(tall('front', .29, 1, .8, 1.3), '#ecebe8'), porch(.36, .55, 1.3, 'shed', 1, { postAt: .06, roofRise: .25, colour: trim, postWidth: .2, concreteColour: '#b9b2a6' }), glass('left', .3, 1.3, .8, 1.3, '#4a4a4c', [2, 1]), glass('left', .78, .9, .8, 1.3, '#4a4a4c', [1, 1])],
    planting: [bush(.42, 1.1, .5, '#8fa84a', 2), bush(.5, 1.1, .6, '#8fa84a', 2), bush(.56, 1.1, .5, '#8fa84a', 2.8)],
  }],
]);

// A scan return beside 982328328 where photo 5014 shows open lawn.
const NOT_TREES = [[-417.5, 1986.5, 5.26, 3]];
const pass = photoPass({ name: 'Route 4 homes (round five)', homes, light, gone });
export const dec21cRoute4Pass = {
  ...pass,
  finish(course) {
    pass.finish(course);
    if (!course?.buildings?.some(b => b.id === 982328328)) return;
    const have = course.photoTreeExclusions ?? [], seen = new Set(have.map(String)), add = NOT_TREES.filter(row => !seen.has(String(row)));
    if (add.length) course.photoTreeExclusions = [...have, ...add];
  },
};
