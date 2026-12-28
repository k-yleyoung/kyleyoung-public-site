// Round five: buildings along capture route 1, matched to the December 2026 street pictures, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, stack, shrub, wainscot, frame,
  at, sash, door, lamp, drain, porch, bush, fence, three as kitThree, pair as kitPair, glass as kitGlass, boards as kitBoards } from './photo-kit.js';
import { sections } from './photo-kit.js';
import { shopWall } from './webster-south-fronts.js';

const homes = [], light = [], gone = [];
const white = '#eeeeea', trim = '#f2f2ee';
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style }]);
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
// A small gable over the entry, tied into the main eave.
const peak = (u0, u1, roofRise = .9, depth = .35, options) =>
  ({ kind: 'porch', roof: 'gable', roofOnly: true, u0, u1, depth, roofRise, gableSiding: true, ...options });
const fences = (points, height, colour, finish) => points.slice(1).map((p, i) => fence([points[i], p], height, colour, finish));
const stoop = (u0, u1, depth = 1.1, options) => porch(u0, u1, depth, 'none', 0, options);
const boards = (face, u0, u1, y0, y1, colour, material = 'siding', options) =>
  ({ kind: 'cladding', face, u0, u1, y0, y1, colour, material, ...options });
// Shopfronts: every opening comes from the row, on whichever wall the street sees.
const shop = { blankFaces: ['front', 'back', 'left', 'right'], wallEaves: 'split' };
const glass = (face, u, w, y, h, frame = '#e9e8e2', panes = [1, 1]) => ({ kind: 'window', face, u, w, y, h, style: 'picture', panes, frame });
const tall = (face, u, w, y, h, options) => ({ ...sash(u, w, null, y, h, face), ...options });
const arch = { style: 'arched', archRise: .22 };
const mainPorch = style => ({ ...style, porch: 'full' });
// A building's own frame (photo-kit frame) with its mapped ground level and the road edge in front of it:
// raise() sets the floor above the ground; walk() and drive() run straight out to the road from u, v.
function lot(cx, cz, F, datum, ground, road) {
  const section = frame(cx, cz, F, datum), world = at(cx, cz, F);
  const part = (...args) => ({ ...section(...args), heading: 'compass' });
  const strip = (width, material, end) => (u, v, w = width, to = road - end, u1 = u) =>
    ({ path: [[u, v], [(u + u1) / 2, (v + to) / 2], [u1, to]].map(p => world(...p)), widths: [w, w, w], material });
  return Object.assign(part, { world, raise: (h, colour, material) => ({ ...base(h, colour, material), floor: +(ground + h).toFixed(2) }),
    walk: strip(1.1, 'concrete', .3), drive: strip(3.2, 'concrete', 0), gravel: strip(3, 'gravel', 0) });
}

// ================================================= West Calhoun Street

let P = lot(-510.82, 1529.87, 3.117, 230.77, 230.74, 19.25), Q = lot(-494.39, 1531.83, 3.117, 230.555, 230.61, 16.75);
picture(4543, 'West Calhoun Street', [-520.37, 1551.47], [
  // White bungalow under a ribbed galvanised hip roof with a hipped dormer; the
  // porch runs under the roof on red brick posts over rough stone piers.
  [315968431, {
    parts: [P(-4.5, 4.5, -9.6, 9.5, 3.5, 6.3, 'hip', 'v')],
    style: mainPorch(steelRoof(siding(white, '#b9bdbe', trim))),
    fit: { ...P.raise(.75, '#93897b', 'stone'), outlineWalls: false }, entryWalk: P.walk(0, 13.5),
    add: [under(0, 1, 2.6, 3, { eave: 3.5, datum: 230.77, beamHeight: .45, postWidth: .42, postColour: '#a4523f', postTrim: false, railing: true, stepAt: .68, stepMaterial: 'brick', skirt: 'lattice',
        deckColour: '#a9a59b', postBase: { colour: '#93897b', material: 'stone', width: .66, height: .8, toGrade: true } }),
      sash(.15, 1, null, .6, 1.4), door(.56, '#4a3c33', .3), sash(.83, .9, null, .6, 1.4),
      { kind: 'dormer', face: 'front', u: .5, style: 'hip', w: 2.6, wallHeight: .95, rise: .7, layout: 'triple-vertical', windowHeight: .55 },
      { ...sash(.3, .9, null, .9, 1.2, 'left'), awning: { colour: '#dfe1de', stripe: '#8d9290' } }, sash(.7, .8, null, .9, 1.2, 'left'),
      ...lights('right', [.3, .7])],
    planting: [bush(.14, 1.2, .9, '#4f6e33', 1.2)],
  }],
  // Low white hipped house, picture window right of the door.
  [288974385, {
    style: siding(white, '#7c837f', trim), fit: base(.3), entryWalk: Q.walk(-1.2, 5.4), driveway: Q.drive(-8.2, 3, 2.8),
    add: [sash(.13, .75, null, .8, 1.25), door(.39, '#e9e9e4', .5), triple(.7, 1.9, .8, 1.2), ...lights('left', [.22, .67], .75, .8, 1.2), stoop(.32, .47, 1)],
    planting: [bush(.88, 1.5, 1, '#5b5a34', .8)],
  }],
]);

P = lot(-504.54, 1573.07, 6.258, 230.035, 230.01, 17);
Q = lot(-519.52, 1571.8, 6.258, 229.976, 230.04, 15.25);
picture(4544, 'West Calhoun Street', [-520.37, 1551.47], [
  // Cream vinyl one-and-a-half storey house on a high block base: a gabled front
  // wing, the main gable behind it, and the entry with white-railed steps at the left.
  [861440970, {
    parts: [P(-2.8, 5.2, -5.7, 5.5, 4, 7, 'gable', 'v'), P(-3.4, .9, 2, 5.7, 3.9, 5.6, 'gable', 'v'), P(-5.3, -2.8, 2.2, 5.6, 3.7, 4.6, 'gable', 'u')],
    style: siding('#ddd6c2', '#927e70', trim), fit: P.raise(1.05, '#8f8778', 'block'), driveway: P.drive(8.3, -1, 3),
    add: [grid(pair(.4, 1.5, .95, 1.45), [4, 3]), pair(.83, 1.6, 1.1, 1.3), man(.14), sash(.05, .55, null, .9, 1.2),
      gableLight(.62, .8, 3.7, 1.05), stoop(.02, .22, 1.6, { railing: [.0, .3], colour: trim }),
      ...lights('right', [.2, .72], .75, 1.1, 1.1), drain(.6)],
  }],
  // Cream bungalow with a broad low front gable over a raised porch on
  // black wrought-iron posts and rails; dark red door with a long light.
  [474247234, {
    parts: [Q(-4.6, 4.6, -7.4, 7.3, 3.4, 5.2, 'gable', 'v')],
    style: mainPorch(siding('#ece7d6', '#56585b', trim)), fit: { ...Q.raise(.95, '#d2cec2'), outlineWalls: false }, entryWalk: Q.walk(-.7, 9.5, 1.5),
    add: [under(0, 1, 2.3, 4, { postWidth: .1, postTrim: false, postColour: '#242426', colour: '#242426', railing: true, railPattern: 'open', stepAt: .42, treadWidth: 1.7, concreteColour: '#cfcbc0' }),
      sash(.27, .95, null, .7, 1.4), door(.44, '#4b2027', .3), sash(.65, .95, null, .7, 1.4), vent(.5, 3, 'front', .5, .6, '#c9c4b2'),
      ...lights('left', [.3, .7])],
    planting: [bush(.12, 1.9, 1.5, '#66803c', 3), bush(.9, 1.1, .9, '#66803c', 2.9)],
  }],
]);

P = lot(-536.33, 1572.74, 6.258, 230.026, 229.94, 15.75); Q = lot(-549.67, 1573.12, 6.258, 230.17, 230.04, 15.75);
picture(4545, 'West Calhoun Street', [-520.37, 1551.47], [
  // White cottage: the main ridge runs across, a front gable at the right with
  // one tall shuttered sash; a cream boarded porch fills the corner at the left.
  [209092281, {
    parts: [P(-4.2, 4.1, -5.6, 5.4, 2.6, 4.8, 'gable', 'u'), P(-.7, 4.1, -.2, 5.5, 2.6, 4.7, 'gable', 'v')],
    style: siding(white, '#8d8379', trim), fit: base(.25),
    add: [sash(.71, .85, '#4b4746', .7, 1.6), vent(.71, 3.7, 'front', .32, .36, '#6a6a68'), boards('front', 0, .41, -.05, 2.35, '#d9cfb6', 'wood', { vertical: true }),
      man(.2, 'front', '#cfc5ad'), vent(.5, 3.6, 'left', .3, .3, '#6a6a68')],
  }],
  // Taupe vinyl cottage, gable to the street with a small gabled porch over the white door.
  [183453441, {
    style: siding('#a79b8e', '#85796f', '#d9d4c8'), fit: base(.2),
    add: [sash(.22, .8, null, .75, 1.3), door(.45, white, .4), sash(.7, .8, null, .75, 1.3),
      porch(.36, .92, 1.5, 'gable', 2, { postWidth: .14, colour: '#cbc3b6', roofRise: .95, gableSiding: true, surveyedSupports: true })],
  }],
]);

P = lot(-547.68, 1531.35, 3.117, 231.7, 231.75, 18.75); Q = lot(-527.47, 1528.53, 3.117, 231.14, 231.15, 21);
picture(4546, 'West Calhoun Street', [-520.37, 1551.47], [
  // Cream clapboard villa under a brown hip roof with hipped dormers to the
  // front and side; stone porch at the front, a glazed corner room and a bay down the side.
  [985301883, {
    parts: [P(-4.5, 4.5, -8.6, 8.6, 3.9, 7, 'hip', 'v')],
    style: siding('#dccfac', '#93806f', '#efe8d2'), fit: P.raise(.7, '#a3947d', 'stone'), entryWalk: P.walk(-1, 12), driveway: P.drive(9.5, -3, 3),
    add: [porch(0, 1, 2.6, 'shed', 4, { colour: '#efe8d2', postColour: '#a3947d', postWidth: .4, roofRise: .5, railing: true, solidRail: true, stepAt: .3, deckColour: '#a49a8a' }),
      pair(.25, 1.6, .8, 1.5), door(.5, '#5a4030', .3), pair(.78, 1.6, .8, 1.5),
      three(.13, 2.6, .8, 1.35, 'right'), sash(.4, 1, null, .7, 1.6, 'right'), { ...sash(.62, 2.3, null, .7, 1.6, 'right'), style: 'bay' }, sash(.85, .9, null, .8, 1.4, 'right'),
      { kind: 'dormer', face: 'front', u: .5, style: 'hip', w: 2.4, wallHeight: 1.05, rise: .7, layout: 'triple-vertical' }],
  }],
  // White lap-sided house, green-grey roof: a gabled wing with two tall
  // sashes, then a picture window and a navy door under the long eave.
  [868056099, {
    parts: [Q(-4.8, 4.8, -7.4, 7.2, 3, 5.3, 'gable', 'u'), Q(-4.8, -1, -1, 7.4, 3, 5.1, 'gable', 'v')],
    style: siding(white, '#737b69', trim), fit: Q.raise(.45, '#75493c', 'brick'), entryWalk: Q.walk(1.8, 8.7),
    add: [grid(sash(.11, .9, null, .35, 1.9), [2, 2]), grid(sash(.27, .9, null, .35, 1.9), [2, 2]), pair(.5, 1.6, .95, 1.05), door(.66, '#24365f', .3), drain(.4),
      stoop(.58, .76, 1.2, { railing: [0, .12], colour: '#2b2b2d', stepMaterial: 'stone' }), ...lights('right', [.15, .5], .7), ...lights('left', [.2, .5, .8], .8)],
  }],
]);

// ================================================= Cooper Street

P = lot(-544.17, 1441.06, 3.137, 232.677, 232.67, 16.25); Q = lot(-525.11, 1442.33, 3.137, 233.28, 233.14, 15);
picture(4547, 'Cooper Street', [-547.59, 1460.82], [
  // Long low white house under pale shingles: a pair, a wide triple window,
  // a grey door and an open carport on the right.
  [10188777, {
    parts: [P(-7.7, 3.2, -4.7, 4.7, 2.5, 4.1, 'gable', 'u'), P(3.2, 7.7, -4.7, 4.7, 2.3, 2.45, 'flat', 'u')],
    style: siding(white, '#b1ab9c', trim), fit: base(.3), driveway: P.gravel(5.5, 2),
    add: [pair(.115, 1.5, .8, 1.25), triple(.345, 2.5, .75, 1.35), man(.475, 'front', '#7b7d7f'), sash(.61, .6, null, 1.25, .8),
      overhead(.86, 3.9, 2, 'front', '#5d5a55', { openDepth: 7, wallAt: P.world(5.5, 4.7) }),
      stoop(.44, .7, 1.4, { railing: [.25, 1], railPattern: 'open', colour: '#2b2b2d' }), ...lights('left', [.4], .8)],
  }],
  // White wide-lap house, slate roof: garage door at the left, a gabled wing
  // with a white metal awning over its window, turquoise porch post and door.
  [111053298, {
    parts: [Q(-6.4, 6.4, -4.5, 4.4, 2.7, 4.5, 'gable', 'u'), Q(-.9, 5, 0, 4.5, 2.65, 4, 'gable', 'v')],
    style: siding(white, '#606468', trim), fit: base(.3), driveway: Q.drive(-4.9, 4.6), entryWalk: Q.walk(3.8, 5),
    add: [overhead(.12, 2.5, 2.05), sash(.33, .8, null, .8, 1.2), { ...pair(.6, 1.9, .6, 1.2), awning: { colour: '#efefeb', depth: .9, drop: .6 } },
      man(.79, 'front', '#7cc3c1'), boards('front', .84, .865, -.05, 2.3, '#7cc3c1', 'wood', { projection: .12 }), vent(.6, 3.2, 'left', .35, .35)],
    planting: [bush(.95, 2, 1.9, '#5f7c3a', 1)],
  }, 4548],
]);

P = lot(-547.32, 1479.55, 6.263, 232.371, 232.38, 15.25);
picture(4549, 'Cooper Street', [-547.59, 1460.82], [
  // White ranch under charcoal shingles: a broad front gable with a picture
  // window, the entry tucked beside it on one black post, a second picture
  // window and the garage door; clipped hedge along the front.
  [474519488, {
    parts: [P(-8.3, 8.2, -5, 4.8, 3, 5, 'hip', 'u'), P(-5.1, -.1, -.5, 5.1, 3, 4.8, 'gable', 'v')],
    style: siding(white, '#74777b', trim), fit: base(.45), driveway: P.drive(6.2, 5),
    add: [sash(.055, .75, null, .95, 1.25), triple(.31, 2.6, .95, 1.4), vent(.345, 3.3, 'front', .32, .5), { ...man(.53), lites: 4 }, triple(.67, 2.2, .95, 1.3), overhead(.875, 2.7, 2.05),
      porch(.505, .78, 1.5, 'none', 1, { postAt: .24, postColour: '#26262a', postWidth: .11, surveyedSupports: true, colour: '#26262a', stepMaterial: 'brick', concreteColour: '#9a5a4a' }),
      stack([-548, 1481], 232.37, 5.6, '#7e4436'), stack([-540.4, 1481.4], 232.37, 5.2, '#b9bcbd', .2, .2, 'metal')],
    planting: [.05, .14, .23, .32, .41].map(u => bush(u, 1.7, 1.1, '#3f5a26', 1.3)),
  }],
]);

picture(4550, 'Cooper Street', [-547.59, 1460.82], [
  // Taupe siding over a red brick wainscot, brown shingles with a small gable
  // above the entry; a pair of sashes, white door, triple window.
  [736703066, {
    roofType: 'gable',
    style: siding('#bcb29f', '#9d8c80', trim), fit: base(.3),
    add: [wainscot('front', 0, .9, .95, '#9c5746'), pair(.18, 1.7, .95, 1.3), door(.55, white, .4), three(.745, 2.2, .95, 1.25), peak(.5, .7, .95),
      stack([-567.6, 1480], 232.13, 4.9, '#8b8f91', .16, .16, 'metal'), ...lights('left', [.5], .7)],
  }],
]);

P = lot(-561.74, 1440.82, 3.121, 231.969, 232.05, 17); Q = lot(-579.88, 1441.76, 3.078, 231.349, 231.44, 15);
picture(4551, 'Cooper Street', [-547.59, 1460.82], [
  // White ranch, pale grey roof: three slate-shuttered sashes at the left, a
  // sheltered dark green door, and a wing at the right with black shutters.
  [851082032, {
    style: siding(white, '#b3b5ad', trim), fit: base(.35), entryWalk: Q.walk(.5, 6.6), driveway: Q.drive(10, -2, 2.8),
    add: [sash(.08, .75, '#7f929c', .85, 1.3), sash(.21, .75, '#7f929c', .85, 1.3), man(.5, 'front', '#26372f', 1.0), sash(.6, .7, null, .8, 1.3), pair(.7, 1.3, .8, 1.3), sash(.88, .95, '#2d3033', .85, 1.25),
      porch(.37, .755, 1.2, 'none', 2, { postWidth: .12, colour: trim, surveyedSupports: true, concreteColour: '#96604f' }), vent(.5, 3.1, 'right', .5, .3, '#5c6268')],
  }],
  // Beige vinyl ranch with dark green window frames under pale shingles; a
  // lower garage steps down at the left.
  [1061170853, {
    parts: [P(-2.2, 7.7, -2.5, 4.9, 2.75, 4.3, 'gable', 'u'), P(-7.6, -2.2, -2.4, 4.6, 2, 3.2, 'hip', 'u')],
    style: siding('#ddd4c0', '#b4b2a5', trim), fit: base(.25, '#a4644f', 'brick'), driveway: P.drive(-5.2, 5, 2.8),
    add: [{ ...overhead(.16, 2.4, 1.85) }, framed(pair(.485, 1.6, 1.05, 1.05), '#2f4a3c'), door(.645, white, .5), framed(triple(.765, 2.2, .75, 1.4), '#2f4a3c'),
      boards('front', .84, 1, .05, 2.6, '#cfc6b3'), stoop(.36, .83, 1.2, { concreteColour: '#a4644f' }), ...lights('right', [.3, .72], .6, 1, 1.1)],
    planting: [bush(.3, 1.6, .8, '#6a4a37', 1.6), bush(.97, 2.2, 1.8, '#5f7f38', 1.4)],
  }],
]);

// ================================================= Webster Street

P = lot(358.53, 1621.46, 4.714, 240.195, 240.27, 17);
picture(4552, 'Webster Street', [328.17, 1644], [
  // Limestone one-and-a-half storey house, brown roof down to the ground floor
  // with a long low shed dormer; dark red shingled gables, white sashes and a big
  // stone chimney on the south end.
  [498395810, {
    // The roof runs lower and longer over the street side (the scan).
    parts: sections(-3.14, 241.17, [358.59, 1621.38, 13.2, 14.2, 2.9, 8.1, 'gable', 'w', { eaves: [3.4, 2.9], ridgeAt: [359.99, 1621.48] }]), storeys: 1.5,
    style: { wall: 'stone', wallColour: '#cbc2b0', roofColour: '#8d7869', trim, form: 'one-and-half', wall2: { where: 'gables', material: 'siding', colour: '#75604f' } },
    fit: P.raise(.9, '#a59c8b', 'stone'), entryWalk: P.walk(3.6, 8.5),
    add: [sash(.36, .9, null, .8, 1.5), sash(.56, .9, null, .8, 1.5), door(.78, '#5f4031', .3), sash(.93, .8, null, .8, 1.4), stoop(.68, .88, 1.3, { concreteColour: '#dcd8cd' }),
      { kind: 'dormer', face: 'front', pos: [356.29, 1621.88], style: 'shed', w: 3, wallHeight: .8, colour: '#75604f' },
      sash(.12, .9, null, .8, 1.5, 'right'), sash(.55, .9, null, .8, 1.5, 'right'), pair(.8, 1.7, .8, 1.5, 'right'), gableLight(.36, .8, 3.5, 1.3, 'right'), gableLight(.64, .8, 3.5, 1.3, 'right')],
    planting: [bush(.86, 1.8, 1.1, '#56713a', 1.5), bush(.98, 1.2, .8, '#56713a', 1.2)],
  }],
]);

// Webster Street, north side west of Elm: five brick shopfronts, their short south ends on the street.
const row = lot(324.88, 1615.14, 1.572, 240.542, 240.67, 10), gym = lot(317.66, 1616.49, 1.572, 240.897, 240.95, 17);
const pub = lot(310.73, 1616.47, 1.572, 241.243, 241.25, 17), twin = lot(303.8, 1614.9, 3.144, 241.4, 241.38, 26), west = lot(297.29, 1614.89, 3.144, 241.509, 241.45, 26);
const redBrick = (colour, extra) => ({ wall: 'brick', wallColour: colour, roofColour: '#8d8b86', trim: '#ecebe4', roof: 'flat', ...extra });
picture(4556, 'Webster Street', [328.17, 1644], [
  // Furniture outlet: white cast-iron pilasters round the stair door, a blue
  // board over two square windows and a glass door, two arched sashes and a white boxed oriel above.
  [807907856, {
    kind: 'commercial', from: 'house', parts: [row(-17.2, 17.1, -3.7, 3.5, 8.9, 8.9, 'flat')],
    style: redBrick('#9a5846'), fit: { ...base(.15), ...shop, streetDetails: shopWall('outlet') },
    add: [.1, .3, .5, .7, .9].map(u => tall('front', u, .85, 4.75, 2, arch)),
  }, 4555],
  // Exercise equipment shop: a deep brick doorway, black-on-red board over one wide window, three arched sashes with plum hoods.
  [119710342, {
    kind: 'commercial', from: 'house', parts: [gym(-15.8, 15.8, -3.6, 3.6, 8.8, 8.8, 'flat')],
    style: redBrick('#9c5645'), fit: { ...base(.15), ...shop, streetDetails: shopWall('weights') },
  }, 4555],
]);
picture(4555, 'Webster Street', [328.17, 1644], [
  // The tavern: varnished pine front between black posts, slate awning, a red
  // door, hanging Bud Light box and three boarded yellow arches above.
  [506056956, {
    kind: 'commercial', from: 'house', parts: [pub(-15.8, 15.8, -3.4, 3.4, 8.8, 8.8, 'flat')],
    style: redBrick('#92503f'), fit: { ...base(.12), ...shop, streetDetails: shopWall('tavern') },
  }, 5588],
  // Two matching fronts with white-sided ground floors: rectangular sashes and
  // a plum bracketed cornice at the west one, four round-headed sashes under
  // a corbelled brick frieze at the other.
  [691077482, {
    kind: 'commercial', from: 'house', parts: [twin(-3.6, 3.6, -17.4, 17.4, 8.8, 8.8, 'flat')],
    style: redBrick('#96523f'), fit: { ...base(.12), ...shop, streetDetails: shopWall('arches') },
  }, 5588],
  [927823369, {
    kind: 'commercial', from: 'house', parts: [west(-3, 3, -17.3, 17.4, 8.8, 8.8, 'flat')],
    style: redBrick('#8a4a3f'), fit: { ...base(.12), ...shop, streetDetails: shopWall('corbels') },
  }, 4556, 5588],
]);

// South-west corner of Webster and Elm.
const recovery = lot(317.86, 1662.8, .749, 240.68, 240.68, 15.25), hall = lot(299.26, 1662.07, .002, 241.097, 241.03, 14.5);
picture(4554, 'Webster Street', [328.17, 1644], [
  // Recovery of Chillicothe: white lap-sided gable set square to the corner, navy band along the foot, one board and a louvre.
  [778750936, {
    kind: 'commercial', from: 'house', extra: { front: .749 }, parts: [recovery(-5.7, 5.6, -5.3, 5.3, 2.8, 4.9, 'gable', 'v')],
    style: { ...siding(white, '#cfd3d4', trim), roof: 'gable' },
    fit: { ...base(.12), ...shop, signText: ['RECOVERY of CHILLICOTHE', 'One Day at a Time'], signAt: { face: 'front', u0: .39, u1: .67, y0: 2.4, y1: 3.45, board: '#e9ecef', ink: '#2c4380', out: .06 } },
    add: [...['front', 'left', 'right'].map(face => boards(face, 0, 1, -.08, .95, '#2f4270')), vent(.52, 3.95, 'front', .42, .6), man(.75, 'right'), glass('right', .35, 1, 1, 1)],
  }],
  // Two-storey red brick hall: three tall sashes over a recessed stone-framed
  // entry with steps, blank east wall with one small upper sash.
  [928716338, {
    parts: [hall(-4.5, 4.4, -9.3, -4.5, 8.7, 8.7, 'flat'), hall(-4.5, 4.4, -4.5, 9.3, 9.6, 9.6, 'flat')],
    style: redBrick('#a66b56'), fit: { ...hall.raise(1, '#93624f', 'brick'), ...shop, streetDetails: shopWall('hall') },
    add: [...[.2, .5, .8].map(u => tall('front', u, 1.05, 5, 2.4)), tall('front', .2, 1.1, .75, 2.5), tall('front', .8, 1.1, .75, 2.5), { ...man(.5, 'front', '#2b2a2c', 1.1), h: 2.6 },
      boards('front', .06, .94, 3.3, 3.65, '#b9a08a', 'stone', { projection: .08 }), boards('front', 0, .07, -.9, 9.3, '#8f4c3b', 'brick', { projection: .1 }), boards('front', .93, 1, -.9, 9.3, '#8f4c3b', 'brick', { projection: .1 }),
      boards('front', 0, 1, 7.6, 7.75, '#9a6a57', 'brick', { projection: .1 }), boards('front', 0, 1, 8.1, 8.5, '#8f4c3b', 'brick', { projection: .15 }), stoop(.36, .64, 1.2, { concreteColour: '#8a7a6c' }),
      tall('left', .14, .9, 5.2, 1.5)],
  }],
]);
// ================================================= Elm Street at Jackson

const manor = lot(364.52, 1762.91, 0, 238.148, 238.16, 18), office = lot(358.61, 1785.04, 4.712, 238.456, 238.42, 15.25);
picture(4557, 'Elm Street', [340.06, 1752.8], [
  // Red brick mansion on a high terrace: segmental-arched pairs with white
  // heads, stone sill bands, brick corner piers and a two-storey portico on brick columns toward Elm.
  [248527803, {
    parts: [manor(-12.5, 9.3, -8.3, 8.3, 9.4, 12, 'hip', 'u'), manor(9.2, 12.6, -4.8, 3.6, 8.9, 9.1, 'flat', 'v', { open: { postWidth: .58, colour: '#8f6555', between: 2, beam: .9 } })],
    style: redBrick('#b0543f', { roof: 'hip', roofColour: '#6c6761', trim: '#eceae0' }), fit: manor.raise(1.15, '#cfccc2', 'stucco'),
    add: [...[1.35, 4.95].flatMap(y => [pair(.214, 1.6, y, 1.5, 'right'), pair(.886, 1.4, y, 1.5, 'right'), ...[.123, .32, .51, .73].map(u => pair(u, 1.6, y, 1.6))]).map(f => f.face === 'right' ? { ...f, ...arch, archRise: .3 } : f),
      ...['front', 'right'].flatMap(face => [boards(face, 0, 1, 4.65, 4.8, '#e4dfd2', 'stucco', { projection: .06 }), boards(face, 0, 1, 7.8, 8.3, '#eceae0', 'stucco', { projection: .16 })]),
      boards('front', .848, .876, 0, 7.8, '#8f6555', 'brick', { projection: .16 }), boards('right', .15, .175, 0, 7.8, '#8f6555', 'brick', { projection: .16 }), { ...man(.54, 'right', '#3b2a25', 1.2), h: 2.4 }],
    planting: [bush(.95, 2.4, 1.5, '#4c6b30', 1.6)],
  }],
  // One-storey red brick office under a broad brown hip roof, high white-framed windows along the north side.
  [582770, {
    kind: 'commercial', from: 'house', parts: [office(-7.4, 7.4, -8.4, 8.4, 3, 6.8, 'hip', 'v')],
    style: redBrick('#b06350', { roof: 'hip', roofColour: '#a99c89' }), fit: { ...base(.15), ...shop },
    add: [...[.1, .25, .4, .55, .7, .87].map(u => glass('left', u, 1.3, 1.3, .95, '#efeee8')), { ...man(.12, 'front', '#8a8f92', 1), h: 2.1 }, ...[.35, .5, .72, .9].map(u => glass('front', u, 1.3, .8, 1.35, '#efeee8', [2, 1])),
      porch(.02, .3, 1.4, 'none', 2, { postWidth: .14, colour: '#efeee8', surveyedSupports: true })],
    planting: [bush(.6, 3, 1, '#7d8a3f', 1.8), bush(.85, 2.4, .9, '#4c6b30', 1.8)],
  }],
], [
  // Grey block shop with a green front.
  [808833579, { ...plain, wall: 'block', wallColour: '#b3b4b1', roofColour: '#c6c6c2', trim: '#e6e6e1', roof: 'flat' }],
]);
const corner = lot(326.07, 1773.29, 1.571, 238.751, 238.77, 10.75), old = lot(318.96, 1770.51, 1.555, 238.963, 239, 17.75);
picture(4558, 'Elm Street', [340.06, 1752.8], [
  // Corner block painted brick red: white bracketed cornice and pedimented hoods
  // over five narrow arched sashes, a white bay window on the Jackson end; a
  // one-storey red link and a small white clapboard shop behind.
  [304425544, {
    kind: 'commercial', from: 'house', parts: [corner(-3, 16.5, -3.4, 3.4, 9.5, 9.5, 'flat'), corner(-7.3, -3, -3.4, 3.4, 4, 4, 'flat'), corner(-16.5, -7.3, -3.4, 3.4, 3.6, 3.6, 'flat')],
    style: redBrick('#a44a3c', { trim: '#eeece4' }), fit: { ...base(.12), ...shop },
    add: [boards('front', 0, .28, 0, 3.5, '#eeeeea', 'siding', { projection: .05 }), glass('front', .1, 1.4, 1.1, 1, '#f4f4f0', [3, 2]), man(.2), man(.335, 'front', white),
      ...[.47, .58, .69, .795, .89].flatMap(u => [tall('front', u, .8, 5.15, 1.9, arch), boards('front', u - .018, u + .018, 7.25, 7.6, '#eeece4', 'stucco', { projection: .14 })]),
      ...[.42, .525, .635, .745, .845].flatMap(u => [boards('front', u - .004, u + .004, 2.8, 7.7, '#96382b', 'brick', { projection: .1 }), boards('front', u - .008, u + .008, 7.7, 8.4, '#eeece4', 'stucco', { projection: .18 })]),
      boards('front', .411, 1, 8.4, 9.35, '#eeece4', 'stucco', { projection: .17 }), boards('right', 0, 1, 8.4, 9.35, '#eeece4', 'stucco', { projection: .17 }), boards('right', 0, 1, 3.8, 8.4, '#a85a4a', 'siding', { projection: .05 }),
      { ...glass('right', .45, 3.2, .7, 1.9, '#f4f4f0'), style: 'bay' }, { ...man(.88, 'right', white, .85) }, glass('front', .487, .5, 1.6, .5)],
  }],
  // Its neighbour in weathered brown brick: three narrow upper sashes, a small shop window and an arched doorway.
  [187463858, {
    kind: 'commercial', from: 'house', parts: [old(-13.7, 13.7, -3.7, 3.9, 10.1, 10.1, 'flat')],
    style: redBrick('#86705f', { trim: '#ecebe6' }), fit: { ...base(.12), ...shop },
    add: [...[.195, .485, .785].map(u => tall('right', u, .95, 5.35, 1.8)), glass('right', .53, 1.6, 2.2, .9, '#e9e7e0', [2, 1]), { ...man(.12, 'right', white, .85), h: 2.2 }, { ...man(.81, 'right', '#6b4a35', 1.25), h: 2.55, style: 'round-arch', archColour: '#7a6655' },
      boards('right', 0, 1, 9, 9.6, '#75614f', 'brick', { projection: .12 })],
  }],
]);
const metal = lot(308.12, 1716.61, 3.142, 239.4, 239.27, 21.25), white1 = lot(319.83, 1708.51, 1.549, 239.325, 239.39, 16.25);
picture(4559, 'Elm Street', [340.06, 1752.8], [
  // Tall tan ribbed-metal false front over red brick, a hanging cola sign and a thin canopy, bare grey side wall.
  [425293150, {
    maxDistance: 75, parts: [metal(-3.2, 3.2, -9.1, 9.1, 10.1, 10.1, 'flat')],
    style: { wall: 'block', wallColour: '#a39f94', roofColour: '#a9a7a0', trim: '#e2ddcf', roof: 'flat' },
    fit: { ...base(.12), ...shop, streetDetails: shopWall('ribbed') },
  }, 5227],
  // White painted block corner building, two storeys at the corner and one behind;
  // the low garage wing beside it has three brown overhead doors on the forecourt.
  [777151688, {
    maxDistance: 75, parts: [white1(-17.2, -8.6, -8.9, -1.9, 6.7, 6.7, 'flat'), white1(-8.6, -2.2, -8.7, -1.7, 4.2, 4.2, 'flat'), white1(-2.2, 17.2, -8.5, 8.9, 3.8, 3.8, 'flat')],
    style: { wall: 'block', wallColour: '#eeeeea', roofColour: '#d5d5d0', trim: '#dcdcd6', roof: 'flat' }, fit: { ...base(.12), ...shop },
    add: [glass('left', .19, 4.6, .6, 1.85, '#35383c', [3, 1]), glass('left', .115, 1.05, 3.5, 1.45, '#35383c'), glass('left', .27, 1.05, 3.5, 1.45, '#35383c'),
      ...[[-15.2, 1.9], [-10.8, 1.3]].map(([u, w]) => ({ ...glass('front', (u + 17.2) / 34.6, w, 3.4, 1.6, '#35383c'), wallAt: white1.world(u, -1.95) })),
      { ...man((-14.9 + 17.2) / 34.6, 'front', '#2f3236', 1.3), h: 2.3, wallAt: white1.world(-14.9, -1.95) },
      ...[0, 3.3, 6.6].map(v => ({ ...overhead((v + 8.9) / 17.8, 2.7, 2.5, 'left', '#5a4d44'), wallAt: white1.world(-2.2, v) })),
      boards('front', .45, 1, 0, 3.7, '#aaa59a', 'block'), glass('front', .5, 1.6, .5, 2.2), glass('front', .6, 1.3, .5, 2.2), { ...man(.78, 'front', '#4a4f4e', 1), h: 2.2 }, glass('front', .9, 1.2, .8, 1.6)],
  }],
]);

// ================================================= Jackson Street

// Porches that stand inside the mapped outline: the body part stops at the real front wall.
const inside = fit => ({ ...fit, outlineWalls: false });
P = lot(-318.64, 1717.59, 3.148, 230.39, 230.39, 20); Q = lot(-304.57, 1721.04, 3.148, 230.71, 230.67, 16.5);
let A = lot(-291.41, 1716.93, 3.148, 231.004, 230.81, 20.75);
picture(4560, 'Jackson Street', [-326.72, 1743.29], [
  // Taupe clapboard bungalow on a brown block base: broad front gable, and a
  // smaller gable over a white-railed porch at the right; black shutters, tan chimney.
  [377137267, {
    parts: [P(-4.5, 4.5, -9, 6.5, 3.2, 5.2, 'gable', 'v')],
    style: siding('#b7ad9f', '#83705f', trim), fit: inside(P.raise(.6, '#6b5248', 'block')), entryWalk: P.walk(2.4, 10), driveway: P.drive(-7, -2, 3.2),
    add: [sash(.27, 1, '#2e2a2b', .75, 1.35), porch(.44, 1, 2.5, 'gable', 2, { roofRise: 1.15, gableSiding: true, colour: trim, postWidth: .2, railing: true, stepAt: .66, treadWidth: 1.4, stepMaterial: 'brick', stepRails: true, skirt: 'lattice',
        postBase: { colour: '#6b5248', material: 'brick', width: .5, height: .75, toGrade: true } }),
      door(.62, '#3a3230', .3), sash(.84, 1, null, .75, 1.35), vent(.47, 3, 'front', .4, .5), ...lights('left', [.5, .68, .82, .94], .7, .75, 1.35),
      stack(P.world(-1.4, .5), 230.39, 6, '#a59a88')],
    planting: [bush(.47, 1.1, 1, '#5a6a36', 3.1), bush(.1, 1.6, .4, '#8b8a55', .7)],
  }],
  // Cream bungalow, slate roof: the porch gable stands on white tapered posts over orange brick piers, lattice at its left end.
  [880127934, {
    parts: [Q(-4.5, 4.5, -6.3, 3.6, 3.2, 5, 'gable', 'v')],
    style: siding('#e4dec6', '#73757a', trim), fit: inside(Q.raise(.55, '#b8674a', 'brick')), entryWalk: Q.walk(-1.4, 7.6),
    add: [porch(0, .54, 2.8, 'gable', 2, { roofRise: 1.25, gableSiding: true, colour: trim, postWidth: .3, railing: true, stepAt: .5, stepMaterial: 'brick',
        postBase: { colour: '#b8674a', material: 'brick', width: .62, height: .7, toGrade: true } }),
      sash(.11, .9, null, .6, 1.4), door(.29, '#ded9c6', .5), sash(.46, .9, null, .6, 1.4), sash(.78, 1, null, .6, 1.4), ...lights('left', [.3, .7], .8, .7, 1.2),
      stack(Q.world(-1.6, -1), 230.71, 5.7, '#b0a48f')],
    planting: [bush(.7, 1.5, .8, '#5b7434', 1.1)],
  }],
]);

P = lot(-312.32, 1774.14, .007, 231.7, 231.79, 29.25);
picture(4561, 'Jackson Street', [-326.72, 1743.29], [
  // White ranch, grey shingles: a gabled wing with a pair of sashes at the left,
  // the recessed entry with a black storm door, and a double garage under its own gable.
  [628752712, {
    parts: [P(-8.5, 1.2, -6.4, 2.6, 2.8, 4.5, 'gable', 'u'), P(-8.5, -4.6, -1, 4.2, 2.8, 4, 'gable', 'v'), P(1, 8.5, -6.4, 6.4, 2.8, 4.7, 'gable', 'v')],
    style: siding(white, '#7c7d81', trim), fit: base(.2), driveway: P.drive(4.8, 6.6, 4.2),
    add: [pair(.09, 1.9, .85, 1.35), sash(.27, .55, null, .85, 1.25), door(.405, '#2b2d30', .6), pair(.5, 1.5, .85, 1.3), overhead(.78, 4.7, 2.1),
      peak(.24, .48, .6, .5), ...lights('right', [.35, .7], .7, 1, 1)],
    planting: [bush(.44, .9, .6, '#7f8c45', 1.4)],
  }],
]);

P = lot(-331.62, 1768.37, .007, 231.229, 231.48, 23.75); Q = lot(-348.04, 1770.38, .007, 230.6, 230.75, 25.75);
picture(4562, 'Jackson Street', [-326.72, 1743.29], [
  // Slate-blue cottage under a low brown hip: windows wrap both chamfered
  // corners, cedar shutters, and a hipped porch with cedar rails and steps, white posts and a small dormer.
  [789695589, {
    style: siding('#7b858e', '#8d8072', trim), fit: base(.35, '#3f434a'), entryWalk: P.walk(.6, 9),
    add: [sash(.055, .7, null, .55, 1.75), sash(.24, .95, '#b87a40', .55, 1.75), sash(.84, .95, '#b87a40', .55, 1.75), pair(.955, .95, .55, 1.75),
      porch(.35, .74, 1.7, 'shed', 5, { roofRise: .35, postColour: trim, colour: '#96643c', postWidth: .13, railing: true, stepAt: .56, treadWidth: 1.5, stepRails: true, deckColour: '#8a5c3a', stepMaterial: 'wood', skirt: 'lattice', skirtColour: '#6b4a34' }),
      sash(.44, .75, null, .75, 1.2), door(.545, white, .7), sash(.63, .75, null, .75, 1.2), { kind: 'dormer', face: 'front', u: .53, style: 'gable', w: 1.7, wallHeight: .7, rise: .5, windowHeight: .5 },
      ...lights('left', [.3, .7]), ...lights('right', [.3, .7])],
    planting: [.16, .3, .8, .9].map(u => bush(u, 1, .5, '#55703a', .8)),
  }],
  // Tan clapboard cottage under a brown hip roof with a white gabled dormer over the porch.
  [408249474, {
    parts: [Q(-6.4, 6.4, -2.6, 8, 3.3, 5.9, 'hip', 'u'), Q(.4, 5.6, -8.4, -1, 3.2, 4.7, 'gable', 'v')],
    style: siding('#c2a78a', '#988d85', trim), fit: base(.3), driveway: Q.gravel(-8.4, 1),
    add: [sash(.2, .9, null, .6, 1.6), sash(.42, .7, null, .6, 1.6), door(.52, '#4a3f38', .4), sash(.62, .7, null, .6, 1.6), sash(.84, .9, null, .6, 1.6),
      porch(.33, .72, 1.6, 'shed', 3, { roofRise: .4, postColour: '#8e7a66', colour: trim, postWidth: .22, railing: [0, .45], railPattern: 'lattice' }),
      { kind: 'dormer', face: 'front', u: .45, style: 'gable', w: 2.2, wallHeight: .6, rise: .7, colour: '#e6e4de', windowHeight: .5 }, ...lights('left', [.3, .7], .9, .6, 1.6)],
  }],
]);

P = lot(-331.8, 1713.38, 3.148, 230.108, 230.14, 24); Q = lot(-350.09, 1712.78, 3.148, 230.115, 230.16, 24.5);
picture(4563, 'Jackson Street', [-326.72, 1743.29], [
  // White wide-lap cottage over a cream ashlar base: a steep gable with a
  // many-paned picture window, then a long slope over the glazed entry room; flat carport at the right.
  [818005777, {
    parts: [P(-2.1, 5.7, -1.4, 8.1, 2.75, 5, 'gable', 'u'), P(-2.1, 1.7, 0, 8.2, 3.1, 5.3, 'gable', 'v'), P(-3.4, 5.6, -8.1, -1.4, 2.75, 4.5, 'gable', 'v'), P(-5.6, -3.4, -4.4, .4, 2.6, 2.8, 'flat', 'u')],
    style: siding(white, '#808084', trim), fit: P.raise(.45, '#a8a093', 'block'), driveway: P.drive(7.4, -1, 3), entryWalk: P.walk(3.6, 9.4, 2.4),
    add: [boards('front', .315, 1, -.1, .45, '#cfc0a8', 'stone'), boards('left', .52, 1, -.1, .45, '#cfc0a8', 'stone'), grid({ ...triple(.535, 1.45, .6, 1.5), style: 'picture', shutters: '#4f545e' }, [6, 5]), vent(.515, 3.7, 'front', .35, .5, '#8d8f92'),
      sash(.725, .45, null, .85, 1), door(.8, white, .7), sash(.885, .45, null, .85, 1), glass('front', .955, .95, .85, 1, trim), stoop(.755, .85, 1.1),
      sash(.75, .9, '#4f545e', .6, 1.5, 'left'), { kind: 'awning', roofColour: '#8f9092', trim: '#e6e6e2', poly: [[5.9, 3.4], [9, 3.4], [9, -3], [5.9, -3]].map(p => P.world(...p)),
        plane: { origin: P.world(7.4, 0), elevation: 232.55, gradient: [0, 0] }, supports: [[8.9, 3.2], [8.9, -2.8]].map(p => P.world(...p)) }],
  }],
]);

// ================================================= West Polk Street at Miller

P = lot(-516.43, 1340.69, 1.519, 232.954, 233.18, 11);
picture(4564, 'West Polk Street', [-533.39, 1359.75], [
  // Pale cream wide-lap cottage under a bright metal roof, gable toward Polk
  // Street with black-shuttered sashes; a screened porch with a brick pier on the Miller side.
  [407052520, {
    parts: [P(-7, 7, -6.6, 1.4, 3, 5.4, 'gable', 'u'), P(-7, 3, 1.4, 6.5, 2.8, 3.5, 'hip', 'u')],
    style: steelRoof(siding('#e6e4d6', '#c9d2d7', trim)), fit: base(.25, '#8d877b', 'block'),
    add: [sash(.21, .95, '#2b2d31', .65, 1.6, 'left'), sash(.46, .95, '#2b2d31', .65, 1.6, 'left'), three(.81, 3.8, .45, 1.8, 'left'), boards('left', .64, .72, -.1, 1, '#a65844', 'brick', { projection: .16 }),
      sash(.86, .9, '#2b2d31', .65, 1.6, 'back'), { ...pair(.5, .9, 1.35, .6, 'back'), shutters: '#2b2d31' }, sash(.2, .8, null, .7, 1.5, 'back'),
      door(.3, white, .5), sash(.15, .9, null, .7, 1.5), sash(.55, .9, null, .7, 1.5)],
  }],
]);

P = lot(-502.45, 1379.37, 6.257, 234.04, 233.71, 16.5); Q = lot(-516.43, 1379.68, 6.257, 233.58, 233.38, 17.5);
picture(4565, 'West Polk Street', [-533.39, 1359.75], [
  // Pair of small gable-front houses with full porches: white with maroon shutters and brown posts.
  [219548747, {
    parts: [P(-3.7, 3.7, -6.4, 6.4, 3.3, 4.8, 'gable', 'v')],
    style: mainPorch(siding(white, '#b3b2ad', trim)), fit: inside(P.raise(.65, '#b5b0a5', 'block')),
    add: [under(0, 1, 2.3, 4, { postWidth: .18, postColour: '#6a574a', postTrim: false, colour: '#8c7a69', railing: [0, .7], railPattern: 'horizontal', stepAt: .85, deckColour: '#8a7a6a' }),
      sash(.34, .95, '#73333a', .7, 1.3), door(.63, white, .5), vent(.5, 3.2, 'front', .7, .35, '#c9d0d2'), sash(.33, 1, '#73333a', .7, 1.3, 'right'), sash(.75, .8, '#73333a', .7, 1.3, 'right')],
  }],
  // Its tan neighbour: dark green shutters, grey posts and rail, lattice skirt.
  [577377793, {
    parts: [Q(-3.7, 3.7, -6.4, 4.2, 3.35, 4.8, 'gable', 'v')],
    style: siding('#b09a75', '#a6a9a9', trim), fit: inside(Q.raise(.6, '#a08b69', 'block')),
    add: [porch(.13, .92, 2.2, 'gable', 2, { roofRise: 1.2, gableSiding: true, postColour: '#555a51', colour: '#857e70', trim, postWidth: .15, railing: true, stepAt: .9, stepSide: 'right', skirt: 'lattice', skirtColour: '#7a7467', deckColour: '#8a8172' }),
      sash(.27, .95, '#31503f', .7, 1.15), door(.52, white, .75), sash(.8, .95, '#31503f', .7, 1.15), sash(.35, .8, '#31503f', .7, 1.15, 'right'), sash(.88, .8, '#31503f', .7, 1.15, 'right')],
  }],
]);

P = lot(-536.27, 1379.58, 6.257, 232.477, 232.59, 16.75);
picture(4566, 'West Polk Street', [-533.39, 1359.75], [
  // White two-storey house: low hipped porch roof on rough stone piers with
  // plank rails and lattice, two pairs of sashes above, brick chimney on the right.
  [373744429, {
    storeys: 2, parts: [P(-3.6, 4.2, -7.6, 5, 5.3, 7.4, 'gable', 'u')],
    style: siding(white, '#938a7e', trim), fit: inside(P.raise(.65, '#a39179', 'stone')), entryWalk: P.walk(.1, 9),
    add: [porch(0, 1, 2.5, 'shed', 4, { roofRise: .75, postColour: '#a5947b', colour: '#9c6240', postWidth: .5, postTrim: false, railing: true, stepAt: .5, treadWidth: 1.7, stepMaterial: 'stone', skirt: 'lattice' }),
      sash(.17, 1.3, null, .65, 1.4), door(.42, white, .7), sash(.72, 1.1, null, .65, 1.4), pair(.24, 1.7, 3.1, 1.2), pair(.68, 1.7, 3.1, 1.2),
      ...lights('right', [.3, .7], .85, .8, 1.3), ...lights('right', [.3, .7], .85, 3.1, 1.2), stack(P.world(3.4, -1.6), 232.477, 8.2, '#84402f')],
    planting: [bush(.14, 2.4, .7, '#5f7f35', 3.2), bush(.86, 2.4, .6, '#6b8440', 3.2)],
  }],
]);
P = lot(-533.97, 1342.01, 3.115, 232.338, 232.36, 17.5); Q = lot(-551.37, 1379.28, 6.257, 232.26, 232.2, 17);
picture(4567, 'West Polk Street', [-533.39, 1359.75], [
  // White wide-lap cottage, black board shutters, grey shingles; the garage sits back at the left under a lower roof.
  [781953973, {
    parts: [P(-3.6, 7.2, -4.9, 4.8, 3, 5.2, 'gable', 'u'), P(-7.2, -3.6, -4.9, 3.2, 2.7, 3.9, 'gable', 'u')],
    style: siding(white, '#83858a', trim), fit: inside(P.raise(.45, '#3b3b3d', 'block')), driveway: P.drive(-5.4, 3.4, 3),
    add: [overhead(.13, 2.5, 1.95, 'front', '#dcdcd6', { wallAt: P.world(-5.4, 3.2) }), sash(.38, 1, '#2c2c30', .6, 1.4), door(.56, white, .5), sash(.88, 1, '#2c2c30', .6, 1.4),
      porch(.48, .64, 1.1, 'shed', 2, { roofRise: .2, postWidth: .08, colour: '#e6e6e4' }), ...lights('right', [.3, .7])],
    planting: [bush(.72, 2, 1.7, '#66733c', 1.2)],
  }, 4564],
]);

// ================================================= Walnut Street

P = lot(-27.63, 1571.85, 4.709, 237.125, 237.27, 14.5); Q = lot(-25.46, 1588.29, 4.709, 237.017, 237.01, 16.5);
picture(4568, 'Walnut Street', [-46.93, 1597.36], [
  // White two-storey house under an olive hip roof with a brick chimney: a
  // glazed one-storey sun room along the right, a broad low porch on brick posts at the left.
  [316006745, {
    storeys: 2, parts: [P(-4.8, 3.4, -5.5, 2.8, 6.2, 9.1, 'hip', 'u'), P(3.4, 6.6, -5.5, 2.2, 3.7, 4.5, 'hip', 'v')],
    style: siding(white, '#8f8c70', trim), fit: inside(P.raise(.95, '#595a5f', 'block')), driveway: P.drive(8.2, -2, 2.8),
    add: [porch(0, .52, 2.9, 'shed', 2, { roofRise: .5, postColour: '#8c5d50', colour: trim, postWidth: .5, postTrim: false, railing: true, stepAt: .1, concreteColour: '#6a6a6c' }),
      sash(.14, .9, null, .7, 1.5), door(.32, '#5a4a40', .5), sash(.58, 1, null, .7, 1.4), sash(.2, .9, null, 3.6, 1.4), sash(.55, .9, null, 3.6, 1.4),
      pair(.2, 1.7, .75, 1.5, 'right'), pair(.52, 2, .75, 1.5, 'right'), sash(.85, .8, null, .75, 1.3, 'right'),
      ...[1.6, -2.2, -4.4].map(v => ({ ...tall('right', (2.8 - v) / 8.3, .85, 3.75, 1.3), wallAt: P.world(3.4, v) })), stack(P.world(.4, -1.2), 237.125, 10.2, '#a65a44')],
  }],
  // Tall white house with a flared front gable and paired attic lights; its
  // porch gable rides on brick posts over rough stone piers, white rail above red boards, steps at the right.
  [749024315, {
    storeys: 2, parts: [Q(-1.8, 4.5, -3.2, 6, 5.9, 8.9, 'gable', 'v'), Q(-1.6, 4.3, -7.7, -3.2, 3.2, 3.6, 'flat', 'v')],
    style: siding(white, '#8f8b83', trim), fit: inside(Q.raise(.85, '#a99f90', 'stone')), driveway: Q.gravel(7, -2, 2.8),
    add: [porch(0, .92, 2.4, 'gable', 2, { roofRise: 1.25, gableSiding: true, postColour: '#966250', colour: trim, postWidth: .48, postTrim: false, railing: true, stepAt: .9, stepSide: 'right', concreteColour: '#8b6459',
        postBase: { colour: '#b1a899', material: 'stone', width: .72, height: .85, toGrade: true } }),
      door(.2, '#4a3f3a', .6), sash(.44, .9, null, .65, 1.4), sash(.78, 1, null, .65, 1.4), sash(.3, .85, null, 3.35, 1.25), sash(.74, .85, null, 3.35, 1.25), { ...pair(.5, 1.35, 5.4, 1.15), gable: true },
      ...[.1, .32, .5].map(u => sash(u, .75, null, 3.6, 1.25, 'right')), sash(.1, .9, null, .7, 1.4, 'right'), pair(.44, 1.4, .7, 1.4, 'right'), sash(.8, .6, null, 1, 1, 'right')],
    planting: [bush(.02, .9, .7, '#5b7a35', 2.8)],
  }],
]);

P = lot(-24.62, 1606.9, 4.709, 236.868, 236.83, 17.25); Q = lot(-29.34, 1621.96, 4.709, 236.778, 236.82, 12.5);
picture(4569, 'Walnut Street', [-46.93, 1597.36], [
  // White two-car garage, two strap-hinged doors, faded red shingles.
  [728904616, {
    kind: 'garage', from: 'house', style: siding('#e8e8e4', '#a57b71', trim), fit: base(.08), driveway: Q.gravel(-14.8, 1.5, 5.5),
    add: [overhead(.27, 2.65, 2.05, 'front', white), overhead(.71, 2.65, 2.05, 'front', white), sash(.4, .6, null, 1, .6, 'left')],
    planting: [shrub(.5, 1.6, .6, 'left', '#3c5226', .7)],
  }],
  // White foursquare under a faded red hip roof, one-storey lean-to at the back corner, behind a tall cedar board fence.
  [788890480, {
    storeys: 2, parts: [Q(-4.7, 7.8, -4.9, 4.9, 6, 8.6, 'hip', 'u'), Q(-7.8, -4.7, -4.8, -.1, 3, 3.9, 'shed', 'v')],
    style: siding('#eceded', '#a4756a', trim), fit: base(.45),
    add: [{ ...sash(.85, .95, null, 3.7, 1.5, 'left'), wallAt: Q.world(-4.7, 3.4) }, { ...sash(.85, .95, null, .8, 1.5, 'left'), wallAt: Q.world(-4.7, 3.4) },
      pair(.3, 1.3, 1.1, 1, 'left'), sash(.27, .9, '#8c9196', .8, 1.5), door(.55, white, .5), sash(.82, .9, '#8c9196', .8, 1.5), ...[.3, .58, .85].map(u => sash(u, .9, null, 3.7, 1.4)),
      stoop(.5, .6), ...fences([[-9.4, -4], [-9.4, 7], [-2, 8.6], [5, 8.6]].map(p => Q.world(...p)), 1.6, '#9c6442')],
  }],
]);

P = lot(-68.73, 1606.38, 1.568, 236.165, 236.15, 20); Q = lot(-81.81, 1601.45, -1.577, 236.04, 236.01, 9); A = lot(-66.81, 1624.44, 1.571, 236.26, 236.18, 18);
picture(4570, 'Walnut Street', [-46.93, 1597.36], [
  // Cream painted foursquare, blue-grey casings: hipped porch on square masonry
  // posts and piers with a white baluster rail, brown steps at the left.
  [641427888, {
    storeys: 2, parts: [P(-3.7, 4.2, -6.4, 4.8, 6.4, 9, 'hip', 'v')],
    style: siding('#ebe8df', '#a49b91', '#8b9dab'), fit: inside(P.raise(.75, '#b5afa3', 'block')), entryWalk: P.walk(-2.4, 9), driveway: P.gravel(6.6, -5, 2.8),
    add: [porch(0, .95, 2.4, 'shed', 3, { roofRise: .75, postColour: '#ebe8df', colour: trim, trim: '#8b9dab', postWidth: .48, postTrim: false, railing: true, stepAt: .19, treadWidth: 1.7, stepMaterial: 'brick',
        postBase: { colour: '#ebe8df', material: 'stucco', width: .68, height: .75, toGrade: true } }),
      sash(.24, 1, null, 3.6, 1.6), sash(.74, 1, null, 3.6, 1.6), sash(.13, .45, null, .7, 1.45), door(.27, white, .85), sash(.71, 1, null, .5, 1.6), sash(.42, .4, null, .7, 1.45),
      ...lights('right', [.25, .7], .85, 3.6, 1.5), ...lights('right', [.25, .7], .85, .6, 1.6), ...lights('left', [.3, .7], .85, 3.6, 1.5), ...lights('left', [.3, .7], .85, .6, 1.6)],
    planting: [bush(.5, 2.4, .7, '#4b6a2c', 3), bush(.78, 1.8, .6, '#5b7a35', 3)],
  }],
  // White single garage with a dark fascia; its door faces Walnut Street.
  [823002955, { style: siding('#e8e9e8', '#9a9d9f', '#43474d'), fit: base(.08), add: [overhead(.5, 2.6, 2, 'back', white), man(.3, 'left')] }],
  // Weathered white foursquare set toward Walnut Street: hipped dormer, gable
  // over the entry, square porch piers, and a small boxed bay on the north side.
  [261783620, {
    extra: { front: 1.571 }, storeys: 2, parts: [A(-5, 5, -7, 4.8, 6.6, 9.6, 'hip', 'v')],
    style: siding('#e6e5df', '#8f837b', trim), fit: inside(A.raise(.75, '#8f8c84', 'block')), entryWalk: A.walk(-1.5, 8.5),
    add: [porch(0, 1, 2.5, 'shed', 3, { roofRise: .7, postWidth: .5, postTrim: false, colour: '#e6e5df', railing: true, solidRail: true, stepAt: .28, skirt: 'lattice' }), peak(.08, .5, .8, 2.7),
      pair(.25, 1.7, .7, 1.4), door(.5, '#4c423c', .5), sash(.8, 1, null, .7, 1.4), sash(.28, .95, null, 3.7, 1.4), sash(.72, .95, null, 3.7, 1.4),
      { kind: 'dormer', face: 'front', u: .5, style: 'hip', w: 2.6, wallHeight: 1, rise: .6, layout: 'double-vertical', windowHeight: .7 },
      sash(.27, 1.05, null, 3.7, 1.6, 'right'), three(.27, 1.6, 2, .5, 'right'), boards('right', .52, .72, 1.7, 3.9, '#ebeae5', 'siding', { projection: .18 }), sash(.62, .5, null, 3, .5, 'right'), sash(.88, .85, null, 3.7, 1.4, 'right'), sash(.88, .85, null, .9, 1.3, 'right')],
  }],
]);

P = lot(-69.28, 1589.14, 1.568, 236.447, 236.45, 20.5); Q = lot(-83.5, 1589.41, 1.568, 236.399, 236.42, 34.75); A = lot(-73.95, 1567.82, 6.281, 237.042, 237.16, 15);
picture(4571, 'Walnut Street', [-46.93, 1597.36], [
  // Pale blue-white two-storey gable front under navy shingles: leaded attic
  // pair, dark-framed porch windows, and a deep gabled porch on tan masonry posts.
  [714368639, {
    storeys: 2, parts: [P(-4, 3.7, -7.2, 4.8, 6, 9.7, 'gable', 'v')],
    style: siding('#d9dfe6', '#343a4b', trim), fit: inside(P.raise(.85, '#a89d89', 'stone')), entryWalk: P.walk(2.6, 9.5),
    add: [porch(.06, 1, 2.6, 'gable', 3, { roofRise: 1.7, gableSiding: true, postColour: '#b8ad99', colour: trim, postWidth: .5, postTrim: false, railing: true, stepAt: .84, treadWidth: 1.6, concreteColour: '#70605b' }),
      framed(pair(.39, 1.8, .55, 1.6), '#43342e'), framed(sash(.12, .5, null, .55, 1.6), '#43342e'), door(.8, '#43342e', .8), sash(.27, .95, null, 3.6, 1.45), sash(.78, .8, null, 3.9, 1.1), { ...grid(pair(.5, 1.5, 6, 1.2), [3, 3]), gable: true },
      ...lights('left', [.2, .5, .82], .7, 3.7, 1.4), ...lights('left', [.45, .82], .7, .7, 1.6), ...lights('right', [.3, .7], .8, .7, 1.5), ...lights('right', [.3, .7], .8, 3.7, 1.4), stack(P.world(-2.6, -4), 236.447, 9.6, '#8f4a3a', .5, .5)],
    planting: [bush(.3, 2, .7, '#4d6a2f', 3.3), bush(.56, 2, .7, '#5b7a35', 3.3), shrub(.88, 1.6, .7, 'left', '#6b8a3c', .9)],
  }],
]);

// ================================================= Cooper Street, east end

P = lot(-143.14, 1439.7, 3.141, 239.46, 239.28, 17); Q = lot(-126.03, 1437.61, 3.139, 239.345, 239.37, 19);
picture(4572, 'Cooper Street', [-156.35, 1458.11], [
  // Slate-grey cottage, charcoal shingles and white casings: triple picture
  // window in the front gable and a little gabled stoop on cedar posts.
  [605954057, {
    parts: [P(-3.2, 4.2, -2.4, 6.4, 3.4, 6, 'gable', 'v'), P(-4.2, 4.2, -6.5, -2.4, 3.4, 5.7, 'gable', 'u')],
    style: siding('#949a97', '#565a60', trim), fit: inside(P.raise(.4, '#7d7f7e', 'block')), driveway: P.gravel(-6.6, -3, 3), entryWalk: P.walk(2.8, 8),
    add: [triple(.4, 1.75, .6, 1.35), vent(.5, 3.9, 'front', .35, .4), door(.8, white, .5), porch(.66, .98, 1.4, 'gable', 2, { roofRise: .8, gableSiding: true, postColour: '#a8754c', colour: '#b98a5c', postWidth: .16, railing: true, stepAt: .75, deckColour: '#96694a', stepMaterial: 'brick' }),
      ...lights('left', [.58, .84], .8, .5, 1.55), sash(.17, .8, null, .5, 1.55, 'left'), ...lights('right', [.25, .75])],
    planting: [bush(.45, .6, .8, '#38562a', 3.6), bush(.15, 1.6, .4, '#7a8a4a', .7), bush(.45, 1.6, .4, '#a08a55', .7)],
  }],
  // Taupe vinyl house: a triple window with dark shutters, then single and
  // picture windows under the long eave, cream stone at the foot.
  [516350618, {
    style: siding('#c5bba6', '#8c8176', trim), fit: base(.3, '#b9aa8c', 'stone'), driveway: Q.gravel(3.5, 6, 5),
    add: [{ ...three(.235, 1.8, .9, 1.6), shutters: '#39403a' }, door(.345, '#75675a', .3), sash(.44, 1.2, null, .9, 1.6), triple(.64, 2, .9, 1.5), sash(.85, 1, null, .9, 1.5), sash(.6, .8, null, .9, 1.4, 'left')],
  }],
]);

P = lot(-141.03, 1478.69, 6.283, 238.06, 238.01, 15.25); Q = lot(-156.58, 1478.23, 6.283, 238.23, 238.16, 15);
picture(4573, 'Cooper Street', [-156.35, 1458.11], [
  // Pale grey hipped cottage with a two-light dormer, a full low porch on
  // slim posts behind a clipped hedge, blue-green shutters on the side.
  [577088407, {
    parts: [P(-5.2, 5.2, -8.2, 6.2, 3.7, 6.9, 'hip', 'v')],
    style: siding('#e2e0d6', '#6f6f74', trim), fit: inside(P.raise(.7, '#d3d0c6', 'block')), driveway: P.gravel(7.6, -3, 2.8),
    add: [porch(0, .98, 2.2, 'shed', 4, { roofRise: .3, colour: trim, postWidth: .12, stepAt: .12, railing: [0, .06] }), { ...pair(.23, 1.7, .6, 1.4), shutters: '#4d5a5e' }, door(.5, '#d9d7cc', .75), { ...pair(.8, 1.7, .6, 1.4), shutters: '#4d5a5e' },
      { kind: 'dormer', face: 'front', u: .5, style: 'hip', w: 2.5, wallHeight: .85, rise: .45, layout: 'double-vertical', windowHeight: .6 },
      sash(.17, .85, '#7f98a3', .7, 1.5, 'right'), sash(.45, .85, null, .7, 1.3, 'right'), sash(.72, .8, null, .7, 1.3, 'right'), stack(P.world(2.2, -4), 238.06, 7, '#4b4745', .45, .45)],
    planting: [.12, .3, .48, .66, .84].map(u => bush(u, 2.3, 1.5, '#41592a', 3.3)),
  }],
  // Grey painted-shingle bungalow: wide low gables one in front of the other,
  // an open timber truss over the porch on slate posts and stuccoed piers, tall pale chimney.
  [410061787, {
    parts: [Q(-5.8, 5.8, -8, 5.6, 3.6, 5.8, 'gable', 'v')],
    style: siding('#8d9492', '#6d6560', '#77807f'), fit: inside(Q.raise(.8, '#8f9390', 'stucco')), entryWalk: Q.walk(-.2, 9.8, 1.8),
    add: [porch(.24, .92, 2.5, 'gable', 2, { roofRise: 1.2, postColour: '#6f8089', colour: '#7f8b8f', postWidth: .24, railing: true, stepAt: .36, treadWidth: 2.2, deckColour: '#6b6560',
        postBase: { colour: '#b2b3ac', material: 'stucco', width: .85, height: .8, toGrade: true } }),
      framed({ ...triple(.23, 2.7, .75, 1.55) }, '#5b6c78'), door(.47, white, .8), framed(pair(.75, 1.7, .75, 1.5), '#5b6c78'), vent(.5, 3.9, 'front', .7, .35, '#6b6a66'),
      stack(Q.world(-4.9, -1.2), 238.23, 6.4, '#b5b0a6', .8, .6), ...lights('left', [.3, .7]), ...lights('right', [.3, .7])],
    planting: [bush(.1, 2.4, .9, '#5f7f35', 1.6), bush(.2, 1.4, .8, '#c98a4a', 3.2), bush(.62, 1.8, .8, '#5f7f35', 3.3)],
  }, 4574],
]);

P = lot(-173.24, 1478.22, 6.283, 238.45, 238.38, 14.75);
picture(4574, 'Cooper Street', [-156.35, 1458.11], [
  // Mauve-grey cottage, tan hip roof with a blank hipped dormer; porch with new
  // cedar posts and rails; a white triple window on the east side.
  [702511999, {
    parts: [P(-5.3, 5.3, -8, 5.9, 3.6, 6.8, 'hip', 'v')],
    style: siding('#97928f', '#a8978a', trim), fit: inside(P.raise(.7, '#8f8b86', 'block')), entryWalk: P.walk(.6, 9.2),
    add: [porch(.06, .98, 2.1, 'shed', 4, { roofRise: .35, postColour: '#bb8b56', colour: '#bb8b56', trim, postWidth: .16, railing: true, stepAt: .55, treadWidth: 1.5, deckColour: '#a77c50' }),
      sash(.25, .95, null, .7, 1.5), door(.52, white, .6), sash(.78, .95, null, .7, 1.5), { kind: 'dormer', face: 'front', u: .5, style: 'hip', w: 2.4, wallHeight: .9, rise: .4, windowHeight: .1 },
      three(.45, 2.4, .7, 1.5, 'left'), sash(.82, .9, null, .7, 1.5, 'left'), sash(.15, .7, null, 1, 1.1, 'left')],
  }],
], [
  // Grey hipped cottage mostly behind a big shrub.
  [654905413, { ...plain, wall: 'siding', wallColour: '#acaba7', roofColour: '#9d9894', trim, porch: 'full', porchPosts: trim }],
]);

P = lot(-159.8, 1439.76, 3.141, 239.378, 239.38, 17);
picture(4575, 'Cooper Street', [-156.35, 1458.11], [
  // White wide-lap bungalow, clipped gables stepping forward over a deep porch
  // on tapered posts and painted brick piers; lattice, centre steps.
  [898140735, {
    parts: [P(-4.6, 4.9, -8.4, 6, 3.4, 6.4, 'gable', 'v')],
    style: siding(white, '#77787b', trim), fit: inside(P.raise(.65, '#e4e3de', 'block')), entryWalk: P.walk(.2, 9.6, 1.5),
    add: [porch(0, 1, 2.4, 'gable', 4, { roofRise: 1.8, gableSiding: true, colour: trim, postWidth: .32, stepAt: .5, treadWidth: 1.7, deckColour: '#8a5f4a', skirt: 'lattice',
        postBase: { colour: '#efefec', material: 'brick', width: .68, height: .8, toGrade: true } }),
      sash(.22, 1, null, .55, 1.4), door(.5, white, .7), sash(.8, 1, null, .55, 1.4), ...lights('right', [.25, .55, .82]), ...lights('left', [.25, .55, .82])],
  }, 4572],
]);

// ================================================= Burnam Road

P = lot(560.07, 787.48, 4.712, 239.992, 239.73, 16.5); Q = lot(558.15, 805.95, 4.688, 239.687, 240.01, 14.5);
picture(4576, 'Burnam Road', [538.14, 815.07], [
  // White cottage: gabled front wing with a pair of sashes and a square louvre,
  // a small porch gable on iron posts tucked beside it, brick chimney on the ridge.
  [689, {
    parts: [P(-6.7, 6.7, -4.3, 3.1, 3.4, 5, 'gable', 'u'), P(1.5, 6.7, 0, 4.3, 3.3, 4.8, 'gable', 'v')],
    style: siding(white, '#99999a', trim), fit: inside(P.raise(.45, '#a49f94', 'block')), entryWalk: P.walk(-.5, 5),
    add: [pair(.8, 1.9, .8, 1.3), vent(.8, 3.3, 'front', .4, .45), pair(.33, 1.7, .8, 1.3), door(.52, white, .7), porch(.25, .605, 1.2, 'gable', 2, { roofRise: .7, gableSiding: true, postWidth: .08, postColour: '#3a3a3c', colour: trim }),
      sash(.35, .9, null, .8, 1.3, 'right')],
  }],
  // White lap-sided ranch with black shutters: the entry stoop under a small
  // gable on iron posts, a broad triple window behind a clipped hedge.
  [704, {
    style: siding(white, '#a3a19e', trim), fit: Q.raise(.4, '#a49f94', 'block'), entryWalk: Q.walk(-1.8, 6.2, 1),
    add: [{ ...pair(.15, 1.55, .65, 1.3), shutters: '#2c2d32' }, porch(.27, .5, 1.3, 'gable', 2, { roofRise: .75, gableSiding: true, postWidth: .08, postColour: '#38383a', colour: '#38383a', trim, railing: [0, .35], railPattern: 'open', stepAt: .5, stepRails: true, concreteColour: '#6f6d6b' }),
      door(.43, white, .85), { ...three(.635, 2.5, .65, 1.35), layout: undefined, style: 'picture-group', shutters: '#2c2d32' }, { ...pair(.89, 1.7, .65, 1.3), shutters: '#2c2d32' }, ...lights('right', [.3, .7]), stack(Q.world(2.4, -.4), 239.687, 5.9, '#93584a', .45, .45)],
    planting: [bush(.06, 1.9, 1.4, '#46632c', 1.1), ...[.56, .65, .74, .83, .92].map(u => bush(u, 1.6, 1.25, '#41592a', 1.1)), bush(.25, 1, .8, '#6b8440', 1.5)],
  }],
]);

P = lot(561.43, 823.95, 4.712, 240.29, 240.16, 17.75);
picture(4577, 'Burnam Road', [538.14, 815.07], [
  // Cream vinyl ranch, grey shingles, black shutters: a dark stained deck with
  // wide steps in front of the triple window and storm door; russet and evergreen shrubs.
  [11024, {
    style: siding('#ebe2c6', '#95959a', trim), fit: P.raise(.4, '#a8a396', 'block'), entryWalk: P.walk(3.9, 9.8),
    add: [sash(.12, .8, '#2c2d31', .6, 1.3), { ...triple(.43, 2.3, .75, 1.15), shutters: '#2c2d31' }, door(.655, '#5d6266', .85), sash(.845, .8, '#2c2d31', .75, 1.1),
      porch(.33, .86, 2.4, 'none', 0, { colour: '#54423e', deckColour: '#6a5049', railing: [0, .58], stepAt: .8, treadWidth: 2.1, skirt: 'boards' }), ...lights('left', [.7], .8, 1, 1.1)],
    planting: [bush(.075, .9, 1.5, '#48642e', .9), bush(.15, 1.2, 1, '#7d9440', .9), bush(.245, 1.9, 1.7, '#79503f', 1.2), bush(.3, 1.1, 1.1, '#7d9440', 2.2), bush(.94, 1, 1.2, '#48642e', 1.4)],
  }, 4576],
]);

P = lot(517.7, 843.9, 1.57, 239.17, 238.94, 19.5); Q = lot(516.2, 826.15, 1.599, 238.71, 239.16, 21);
picture(4578, 'Burnam Road', [538.14, 815.07], [
  // Tan vinyl ranch behind a clipped hedge: porch gable with blue-grey
  // shutters either side, dark rail, and a lower wing with a half-glazed white door.
  [722, {
    style: siding('#d9cdb5', '#b8a493', trim), fit: base(.25),
    add: [peak(.34, .66, .9, .7), { ...sash(.41, .85, '#8fa1a8', .85, 1.3) }, { ...sash(.55, .85, '#8fa1a8', .85, 1.3) }, door(.63, '#7a4f3d', .5), three(.14, 2, .9, 1.25), sash(.72, .9, null, .9, 1.25), door(.9, white, .6),
      stoop(.5, .72, 1.5, { railing: [0, .7], colour: '#5b463d' }), ...[-7, -4.4, -1.8, .8, 3.4, 6].map(u => ({ kind: 'yard-shrub', c: P.world(u, 10.5), width: 2.8, height: 1.2, colour: '#4b6a2f' }))],
  }],
  // Long low white house, streaked grey shingles: three pairs of sashes, black-boxed
  // front door, then a brown storm door and one more sash at the drive.
  [715, {
    style: siding(white, '#928d87', trim), fit: base(.35, '#a5a196', 'block'), driveway: Q.drive(5.4, 7.2, 5),
    add: [pair(.13, 1.6, .95, 1.15), door(.36, '#d9dad8', .85), pair(.5, 1.6, .95, 1.15), pair(.7, 1.6, .95, 1.15), door(.845, '#7b4c38', .85), sash(.93, .95, null, .95, 1.15), stoop(.32, .4, 1), stoop(.81, .88, .9), ...lights('right', [.35], .8, 1, 1.1)],
    planting: [bush(.25, 1, .5, '#6b8440'), bush(.57, 1, .6, '#6b8440')],
  }, 4579],
]);

P = lot(518, 808.55, 1.553, 238.701, 239.1, 19); Q = lot(516.25, 788.25, 1.564, 238.818, 238.89, 20.75);
picture(4579, 'Burnam Road', [538.14, 815.07], [
  // Pale blue-grey hipped ranch with a teal front door between glass side
  // panels, black shutters, and a flat-roofed white garage set back at the left.
  [708, {
    parts: [P(-3.3, 7.7, -5.8, 5.8, 3.05, 4.7, 'hip', 'u'), P(-7.7, -3.3, -5.8, .7, 2.8, 3, 'flat', 'u')],
    style: siding('#ccd2d7', '#a9a7a3', trim), fit: P.raise(.2, '#a5a196', 'block'), driveway: P.drive(-4.2, .9, 6),
    add: [overhead(.15, 2.5, 2.05, 'front', '#ecebe6'), { ...pair(.45, 1.7, .75, 1.25), shutters: '#2d2f36' }, door(.66, '#74a0ac', .55), sash(.607, .3, null, .2, 1.85), sash(.713, .3, null, .2, 1.85), { ...pair(.875, 1.6, .75, 1.25), shutters: '#2d2f36' },
      stoop(.6, .73, .9), ...lights('right', [.3, .7], .8, .9, 1.1)],
  }, 4580],
  // Tan vinyl house, pale shingles: gable end with a brick-edged entry, and a
  // full-depth carport at the left behind a brown lattice screen.
  [688, {
    parts: [Q(-2.5, 5.7, -6.4, 5.4, 3.3, 4.8, 'gable', 'v')],
    style: siding('#ddd2ba', '#cdb698', trim), fit: inside(base(.2)), driveway: Q.drive(-1.6, 6.6, 6),
    add: [sash(.14, .85, null, .95, 1.2), door(.41, white, .85), triple(.68, 1.9, .85, 1.25), porch(.3, .98, 1.2, 'none', 1, { postAt: .0, postColour: '#75614f', postWidth: .12, colour: '#75614f', concreteColour: '#97786b' }),
      vent(.5, 3.4, 'front', .5, .3), ...lights('left', [.3, .7]),
      { kind: 'awning', roofColour: '#cdb698', trim, poly: [[-6.2, 5.6], [-2.5, 5.6], [-2.5, -6], [-6.2, -6]].map(p => Q.world(...p)), plane: { origin: Q.world(-4.3, 0), elevation: 241.75, gradient: [0, 0] }, supports: [[-6, 5.4], [-6, 0], [-6, -5.8]].map(p => Q.world(...p)) },
      ...fences([[-6.1, 5.4], [-6.1, -5.8]].map(p => Q.world(...p)), 1.05, '#7b675a')],
  }, 4580],
]);
picture(4580, 'Burnam Road', [538.14, 815.07], [], [
  // Cream cottage behind the maples.
  [683, { ...plain, wall: 'siding', wallColour: '#e6e2d3', roofColour: '#a9a6a2', trim, porch: 'stoop' }],
]);

// ================================================= Elm Street at West Polk

P = lot(358.07, 1267.82, 4.717, 243.079, 243.14, 15.75); Q = lot(358.39, 1252.07, 4.738, 243.38, 243.25, 15.75);
picture(4581, 'Elm Street', [339.18, 1286.47], [
  // White clapboard cottage with steep gables to the street and the side,
  // raised porch between them on slim posts with cedar rails and red-brown steps.
  [605856481, {
    parts: [P(-5.1, 5, -5, 4.7, 3.9, 7.2, 'gable', 'u'), P(-5.1, -1.4, 0, 7.4, 3.9, 6.6, 'gable', 'v'), P(-.6, 5, -7.8, -5, 3.3, 3.7, 'flat', 'u')],
    style: siding(white, '#a5a4a2', trim), fit: inside(P.raise(.95, '#aaa598', 'block')), driveway: P.drive(7.6, -1, 3),
    add: [pair(.18, 1.6, .7, 1.5), vent(.18, 4, 'front', .35, .5), porch(.37, 1, 2.6, 'shed', 3, { roofRise: .35, postWidth: .15, postColour: trim, colour: '#b0916f', trim, railing: true, stepAt: .1, treadWidth: 1.5, stepRails: true, deckColour: '#966a58', skirt: 'lattice', skirtColour: '#85705e' }),
      door(.62, '#8f6040', .3), sash(.84, .9, null, .6, 1.5), pair(.26, 1.7, .7, 1.5, 'right'), pair(.58, 1.7, .7, 1.5, 'right'), { ...pair(.42, 1.1, 3.35, 1.15, 'right'), gable: true }, sash(.9, .6, null, 1.1, 1, 'right')],
    planting: [bush(.66, 2, 1.1, '#86a04a', 3.4), bush(.86, 2.2, 1.1, '#86a04a', 3.4)],
  }],
]);

P = lot(359.37, 1287.67, 4.717, 242.91, 242.91, 17.25);
picture(4582, 'Elm Street', [339.18, 1286.47], [
  // White wide-lap cottage: a low broad gable with two tall sashes and a
  // louvre, then a porch at the right on tapered posts over grey block piers, dark brown door.
  [865140887, {
    parts: [P(-5.4, .9, -8.1, 5, 3.6, 6, 'gable', 'v'), P(.9, 5.3, -8.1, 2.7, 3.5, 5.1, 'gable', 'u')],
    style: siding(white, '#a9a6a3', trim), fit: inside(P.raise(.5, '#b0aa9e', 'stone')), entryWalk: P.walk(1.9, 6.4, 1.4), driveway: P.gravel(-7, 2, 4),
    add: [sash(.13, 1.1, null, .55, 1.95), sash(.44, 1.1, null, .55, 1.95), vent(.295, 4.3, 'front', .4, .5), porch(.6, 1, 2.3, 'shed', 3, { roofRise: .5, postWidth: .28, colour: trim, stepAt: .2, treadWidth: 1.2, concreteColour: '#a39c92',
        postBase: { colour: '#8f8a80', material: 'block', width: .46, height: .8, toGrade: true } }),
      door(.67, '#46342e', .3), sash(.84, .9, null, .55, 1.6), ...lights('left', [.3, .65], .95, .55, 1.8)],
    planting: [bush(.1, 2, .8, '#6d8a3f', .9), bush(.35, 1.4, .4, '#7f9950', .9), bush(.55, 1.2, .7, '#6d8a3f', 1)],
  }],
]);

P = lot(359.89, 1306.71, 4.717, 242.551, 242.56, 17.75); Q = lot(359.6, 1324.89, 4.715, 242.356, 242.23, 17.5);
picture(4583, 'Elm Street', [339.18, 1286.47], [
  // White foursquare under a tan-grey hip: full porch with its own hipped roof,
  // boxed white posts and solid rails over lattice; glazed sleeping porch at the back.
  [108858635, {
    storeys: 2, parts: [P(-4.9, 4.9, -7, 4.4, 6.7, 9.6, 'hip', 'v')],
    style: siding(white, '#a19a93', trim), fit: inside(P.raise(.85, '#a8a398', 'block')), entryWalk: P.walk(0, 9.4),
    add: [porch(0, 1, 2.6, 'shed', 4, { roofRise: .85, colour: trim, postWidth: .3, railing: true, solidRail: true, stepAt: .5, skirt: 'lattice' }),
      sash(.2, 1, null, .7, 1.5), door(.5, '#c9c6bc', .8), sash(.78, 1, null, .7, 1.5), sash(.27, .85, null, 3.75, 1.4), sash(.42, .85, null, 3.75, 1.4), sash(.76, .85, null, 3.75, 1.4),
      three(.12, 2.1, 3.75, 1.35, 'left'), sash(.42, .85, null, 3.75, 1.4, 'left'), sash(.73, .85, null, 3.75, 1.4, 'left'), sash(.58, .6, null, 2.3, 1.5, 'left'), pair(.14, 1.1, 1.5, .7, 'left'), sash(.34, .7, null, 1.4, .9, 'left'), sash(.76, .85, null, .7, 1.5, 'left')],
  }, 4582],
]); // the yellow corner house (142910267) is in dec21c-route18-photo-homes.js

P = lot(317.76, 1305.2, 1.576, 243.53, 243.54, 17.5);
picture(4584, 'Elm Street', [339.18, 1286.47], [
  // Cream vinyl cottage, tan shingles: a front gable with one white-framed
  // pair, the roof running down at the left over a corner porch.
  [612510633, {
    parts: [P(-4.5, 4.5, -8.2, 5.6, 3.7, 5.9, 'gable', 'v'), P(-.6, 4.5, 3, 8.1, 3.6, 5.5, 'gable', 'v')],
    style: siding('#e0dac6', '#b8987f', trim), fit: inside(base(.4)), entryWalk: P.walk(-2.5, 8.2),
    add: [pair(.74, 1.6, 1, 1.35), porch(0, .43, 2.5, 'shed', 2, { roofRise: .4, postWidth: .12, colour: trim }), door(.2, white, .5), sash(.36, .8, null, .8, 1.3), ...lights('right', [.25, .55, .82])],
    planting: [bush(.08, 1.8, 1.4, '#7d9440', 3.4), bush(.36, 1.8, 1.4, '#7d9440', 3.4), bush(.92, 1.5, 1, '#5f7f35', .9)],
  }],
  // Pale two-storey house, mauve-brown roof with dark fascia, a lower gabled wing and a porch round the corner (6206).
  [848320704, {
    storeys: 2, parts: sections(1.5602, 243.71, [317.89, 1323.79, 10.5, 9.2, 6.7, 8.2, 'gable', 'w', { gableColour: '#85888b', gableMaterial: 'siding' }], [309.74, 1323.67, 5.8, 9.2, 3.8, 8, 'gable', 'w'], [305.24, 1323.72, 3.2, 8, 2.7, 3.5, 'shed', 'd', { eaves: [2.7, 3.5] }]),
    style: siding('#e9ebee', '#a29594', '#6b6265'), fit: inside(base(.5, '#b3aea4', 'block')),
    add: [porch(.47, 1, 1.6, 'shed', 4, { roofRise: .55, colour: white, postWidth: .16, roofColour: '#a08a88', deckColour: '#8d8880', railing: [.6, 1], stepAt: .3 }),
      porch(.02, .98, 1.6, 'shed', 4, { face: 'right', roofRise: .55, colour: white, postWidth: .16, roofColour: '#a08a88', deckColour: '#8d8880', railing: [.02, .42], stepAt: .55 }),
      door(.62, white, .5), sash(.54, .9, null, .8, 1.5), sash(.75, .9, null, .8, 1.5), sash(.92, .9, null, .8, 1.5), sash(.3, 1, null, .8, 1.4), ...[.54, .73, .92].map(u => sash(u, .9, null, 3.95, 1.5)),
      ...[.2, .48, .72].map(u => sash(u, .9, null, 3.95, 1.5, 'right')), door(.25, white, .5, 'right'), sash(.8, .95, null, .8, 1.3, 'right'),
      sash(.14, .9, null, 3.95, 1.4, 'back'), sash(.4, .9, null, 3.95, 1.4, 'back'), sash(.14, .8, null, 1, 1, 'back'), sash(.45, .9, null, .9, 1.3, 'back'), sash(.8, .9, null, .9, 1.3, 'back'), sash(.5, .9, null, .8, 1.3, 'left')],
  }],
]);

// ================================================= Vine Street

P = lot(451.28, 1473.41, 4.707, 237.942, 238.04, 16); Q = lot(449.27, 1455.59, 4.707, 238.429, 238.47, 14);
picture(4586, 'Vine Street', [429.87, 1492.9], [
  // Pale sage cottage, crossed gables over a high wrap-round porch: white square
  // posts and rails, white lattice, a broad flight of steps at the left.
  [368602766, {
    parts: [P(-5.7, 4.2, -7.7, 5, 4.1, 6.2, 'gable', 'v'), P(-5.7, 4.2, -2.5, 4.6, 4.1, 6, 'gable', 'u')],
    style: siding('#e2e3d2', '#97989a', trim), fit: inside(P.raise(.95, '#b7b19f', 'block')), driveway: P.gravel(7.6, -4, 2.8), entryWalk: P.walk(-2.4, 9.8),
    add: [porch(.33, 1, 2.7, 'gable', 3, { roofRise: 1.5, gableSiding: true, colour: trim, postWidth: .26, railing: true, stepAt: .14, treadWidth: 2, stepRails: true, skirt: 'lattice' }),
      sash(.17, .95, null, .6, 1.5), pair(.5, 1.6, .6, 1.5), door(.8, white, .7), pair(.22, 1.6, .6, 1.5, 'right'), sash(.55, .85, null, .6, 1.5, 'right'), sash(.82, .85, null, .6, 1.5, 'right')],
    planting: [bush(.02, 1.6, .9, '#5b6f35', 1)],
  }],
]);

P = lot(450.53, 1490.72, 4.707, 237.916, 237.91, 15.25); Q = lot(450.12, 1508.63, 4.707, 237.582, 237.69, 14.75);
const brickPorch = (skirt, options) => under(0, 1, 2.6, 4, { postColour: '#8f6a5e', postWidth: .4, postTrim: false, colour: trim, railing: true, solidRail: true, treadWidth: 1.9, skirt: 'lattice', skirtColour: skirt,
  postBase: { colour: '#8f6a5e', material: 'brick', width: .62, height: .85, toGrade: true }, ...options });
picture(4587, 'Vine Street', [429.87, 1492.9], [
  // White bungalow, brown roof sweeping down over the porch; broad gabled
  // dormer, red brick piers, white solid rails over dark green lattice, concrete flight in the middle.
  [700414957, {
    parts: [P(-5.2, 5.1, -7.6, 7.7, 3.7, 8.4, 'gable', 'u')],
    style: mainPorch(siding(white, '#6a5e57', trim)), fit: inside(P.raise(1.1, '#a59f94', 'block')), entryWalk: P.walk(0, 10.6, 1.7),
    add: [brickPorch('#345244', { stepAt: .5, eave: 3.7, datum: 237.916, beamHeight: .35 }), sash(.24, .95, null, .55, 1.35), door(.5, white, .85), sash(.78, .95, null, .55, 1.35),
      { kind: 'dormer', face: 'front', u: .51, style: 'gable', w: 3.3, wallHeight: 1.6, rise: 1.05, layout: 'double-vertical', windowHeight: 1.15 }, ...lights('right', [.35, .7]), ...lights('left', [.35, .7])],
  }],
  // Its neighbour: grey-green roof, black shutters, black lattice, brick-sided steps right of centre and a brick chimney on the ridge.
  [875399717, {
    parts: [Q(-5.2, 5.1, -6.6, 6.6, 4, 8.4, 'gable', 'u')],
    style: mainPorch(siding(white, '#7a7f7b', trim)), fit: inside(Q.raise(1.15, '#8f6a5e', 'brick')), entryWalk: Q.walk(1.8, 9.8, 1.5), driveway: Q.drive(-8, -3, 3),
    add: [brickPorch('#2f3033', { stepAt: .67, stepMaterial: 'brick', eave: 4, datum: 237.582, beamHeight: .35 }), sash(.18, .95, '#2c2d32', .55, 1.45), door(.42, '#5a4037', .8), sash(.72, 1.1, '#2c2d32', .55, 1.45),
      { kind: 'dormer', face: 'front', u: .46, style: 'gable', w: 3, wallHeight: 1.5, rise: .95, layout: 'double-vertical', windowHeight: 1.1 },
      { ...pair(.45, 1.7, 3.3, 1.25, 'left'), gable: true }, { ...pair(.17, 1.7, .6, 1.4, 'left'), shutters: '#2c2d32' }, sash(.42, .5, null, 1.3, .7, 'left'), sash(.68, 1.1, null, .6, 1.5, 'left'), stack(Q.world(-2, -.8), 237.582, 9.4, '#7f5144', .55, .55)],
  }],
]);

P = lot(409.75, 1510.43, 1.566, 238.372, 238.45, 19); Q = lot(409.31, 1495.84, 1.566, 238.4, 238.48, 19.25); A = lot(407.95, 1529.2, 3.139, 238.456, 238.46, 15);
picture(4588, 'Vine Street', [429.87, 1492.9], [
  // White bungalow with a burgundy metal roof reaching down over a white
  // porch on rock-faced piers, lattice panel at its end; triple attic window in the gable.
  [325209082, {
    parts: [P(-4.7, 4.7, -7, 7, 3.4, 8.6, 'gable', 'u')],
    style: mainPorch(steelRoof(siding(white, '#8d6670', trim))), fit: inside(P.raise(.9, '#a5a197', 'block')), entryWalk: P.walk(-2.6, 9.6), driveway: P.drive(7.4, -5, 3),
    add: [under(0, 1, 2.6, 3, { eave: 3.4, datum: 238.372, beamHeight: .35, colour: trim, postWidth: .3, railing: true, solidRail: true, stepAt: .25, skirt: 'lattice', postBase: { colour: '#e9e8e3', material: 'block', width: .75, height: .95, toGrade: true } }),
      sash(.24, 1, null, .6, 1.5), door(.5, white, .7), sash(.78, 1, null, .6, 1.5), { kind: 'dormer', face: 'front', u: .5, style: 'shed', w: 3.6, wallHeight: 1.2, rise: .3, layout: 'triple-vertical', windowHeight: .8 },
      { ...three(.5, 2.1, 3.5, 1.35, 'right'), gable: true }, sash(.3, .95, null, .6, 1.5, 'right'), sash(.55, .65, null, .9, 1.1, 'right'), sash(.8, .8, null, .7, 1.2, 'right')],
    planting: [bush(.12, 2, 1, '#3d5528', 3.6)],
  }],
  // Blue-grey cottage under charcoal shingles: long porch on cedar posts and
  // rails, dark slatted skirt, white door, concrete steps.
  [706813729, {
    parts: [Q(-5.6, 5.6, .5, 8.2, 3.7, 5.9, 'gable', 'u'), Q(-5.5, 2.5, -8.3, 1, 3.6, 5.8, 'gable', 'v')],
    style: mainPorch(siding('#aebdc5', '#5d5f64', trim)), fit: inside(Q.raise(.8, '#6f6a63', 'block')), entryWalk: Q.walk(-1.4, 10.4, 1.4),
    add: [under(0, 1, 2.3, 5, { eave: 3.7, datum: 238.4, beamHeight: .25, postColour: '#866b57', colour: '#866b57', postTrim: false, postWidth: .15, railing: true, railPattern: 'horizontal', stepAt: .375, treadWidth: 1.4, deckColour: '#5f4e46', skirt: 'boards', skirtColour: '#5f4e46' }),
      sash(.21, .85, null, .7, 1.4), door(.42, white, .45), sash(.63, .9, null, .7, 1.4), sash(.86, .9, null, .7, 1.4), ...lights('left', [.25, .5])],
    planting: [bush(.12, 2.2, .7, '#48642e', 3), bush(.6, 1.6, .5, '#48642e', 3)],
  }],
]);

P = lot(405.62, 1473.43, 1.566, 238.923, 238.96, 23);
picture(4589, 'Vine Street', [429.87, 1492.9], [
  // Pale blue-white two-storey farmhouse with tall black shutters; porch along
  // the right two thirds on square white posts with a baluster rail.
  [223326988, {
    storeys: 2, parts: [P(-4.8, 4.9, -3, 4.8, 5.8, 8.2, 'gable', 'u'), P(-4.8, 3, -7.4, -3, 3.4, 4.6, 'gable', 'v')],
    style: siding('#e3e9ec', '#95999c', trim), fit: inside(P.raise(.55, '#a09b90', 'stone')), driveway: P.gravel(-8, -1, 3.2), entryWalk: P.walk(.2, 9),
    add: [porch(.3, 1, 2.3, 'shed', 4, { roofRise: .5, colour: trim, postWidth: .24, railing: [.32, 1], stepAt: .16, treadWidth: 1.9, stepMaterial: 'brick' }),
      sash(.14, .85, '#2d2f34', .6, 1.6), door(.42, '#40454a', .6), sash(.62, .85, '#2d2f34', .6, 1.6), sash(.87, .85, '#2d2f34', .6, 1.6), ...[.14, .5, .87].map(u => sash(u, .85, '#2d2f34', 3.4, 1.5)),
      ...[.6, .85].flatMap(u => [sash(u, .85, '#2d2f34', .6, 1.6, 'left'), sash(u, .85, '#2d2f34', 3.4, 1.5, 'left')]), ...lights('right', [.2, .45], .85, 3.4, 1.5)],
    planting: [bush(.62, 2, .6, '#8aa04c', 3), bush(.88, 1.6, .6, '#8aa04c', 3), bush(.08, 1.8, 1, '#5f7f35', 1.2)],
  }],
]);

// ================================================= West Polk Street at Monroe

P = lot(-124.91, 1330.55, 3.138, 240.714, 240.75, 14);
picture(4590, 'West Polk Street', [-142.41, 1348.85], [], [
  // Tall white Victorian behind the corner maples: grey hipped roof, white porch.
  [133339202, { ...plain, wall: 'siding', wallColour: white, roofColour: '#969a9c', trim, porch: 'full', porchPosts: trim },
    { front: 3.138, storeys: 2, parts: [P(-5.2, 5.2, -7.6, 7.4, 6.2, 9.4, 'hip', 'v')] }],
]);

P = lot(-126.59, 1375.49, 6.256, 240.565, 240.61, 21.25);
picture(4591, 'West Polk Street', [-142.41, 1348.85], [
  // White vinyl ranch, russet shingles: a front gable with a broad triple
  // window and red shutters, garage wing set back at the left, evergreen at the right.
  [249691095, {
    parts: [P(-3.2, 7.2, -7.4, 6.2, 2.9, 4.8, 'hip', 'v'), P(-3.2, 2.9, 2, 7.4, 2.8, 4.5, 'gable', 'v'), P(-7.3, -3.2, -1.6, 5.6, 2.7, 3.5, 'hip', 'u')],
    style: siding(white, '#a48378', trim), fit: inside(base(.2)), driveway: P.drive(-5.3, 5.6, 3.6),
    add: [overhead(.14, 2.6, 2.05), { ...three(.48, 2.5, .75, 1.3), shutters: '#8f534e' }, vent(.48, 3.35, 'front', .5, .45, '#8d9092'), sash(.86, .9, '#8f534e', .75, 1.3), sash(.3, .9, '#8f534e', .75, 1.3, 'right'), sash(.62, .9, '#8f534e', .75, 1.3, 'right')],
    planting: [bush(.92, 3.2, 1.8, '#4d6a30', 1.8), bush(.36, 1, .6, '#6d8a3f', .8), bush(.6, 1, .6, '#6d8a3f', .8)],
  }],
]);

P = lot(-143.95, 1376.34, 6.264, 240.71, 240.53, 19.75); Q = lot(-159.07, 1374.32, 6.264, 240.54, 240.5, 17.5); A = lot(-176.16, 1375.14, 6.264, 240.092, 240.23, 18);
picture(4592, 'West Polk Street', [-142.41, 1348.85], [
  // Cream cottage behind a clipped hedge: wide gable with black-shuttered
  // sashes and an attic louvre, small entry gable, dark screened porch at the left.
  [789568239, {
    parts: [P(-1.2, 6, -8.3, 7.9, 3.8, 6.6, 'gable', 'v'), P(-6, -1.2, -5, 7, 3.3, 5.5, 'gable', 'u')],
    style: siding('#efece0', '#a1a0a1', trim), fit: inside(P.raise(.8, '#b0aa9f', 'block')), entryWalk: P.walk(-2.2, 9),
    add: [glass('front', .115, 2.3, .4, 2, trim, [3, 1]), door(.32, '#3d4c57', .85), porch(.24, .395, 1.3, 'gable', 2, { roofRise: 1, gableSiding: true, colour: trim, postWidth: .14, railing: true, stepAt: .5 }), sash(.585, .95, '#2c2e33', .75, 1.35), sash(.835, .95, '#2c2e33', .75, 1.35), vent(.7, 3.9, 'front', .5, .6),
      stack(P.world(-3.4, 1), 240.71, 6.6, '#8c6356'), ...lights('left', [.3, .55], .9, .75, 1.3)],
    planting: [bush(.12, 2.2, 1.4, '#4d6a30', 1.2), bush(.27, 2, 1.4, '#4d6a30', 1.2), ...[.56, .7, .84, .95].map(u => bush(u, 2, 1.3, '#4d6a30', 1.2))],
  }],
  // Cream lap-sided cottage under brown shingles: front gable with a dark
  // two-light window, a tiny entry gable, and a railed landing with steps at the right.
  [1020151519, {
    parts: [Q(-4.9, 4.9, -4.1, 3, 3.2, 5.3, 'gable', 'u'), Q(-4.9, -.1, -4.1, 4.1, 3.2, 5.5, 'gable', 'v')],
    style: siding('#e9e5d3', '#a18a80', trim), fit: inside(Q.raise(.6, '#a59f92', 'concrete')), driveway: Q.gravel(-7, -2, 2.8),
    add: [{ ...pair(.26, 1.7, .75, 1.35), frame: '#5f5650' }, vent(.25, 3.9, 'front', .5, .6), peak(.5, .74, 1, 1), door(.62, white, .8), { ...pair(.85, 1.7, .75, 1.35), frame: '#5f5650' },
      porch(.5, .98, 1.9, 'none', 0, { railing: true, colour: trim, stepAt: .88, treadWidth: 1.1, stepRails: true, deckColour: '#8b8178' }), ...[.42, .74].map(u => ({ ...pair(u, 1.1, .75, 1.25, 'left'), frame: '#5f5650' }))],
    planting: [bush(.12, 1.6, .7, '#5f7f35', .9), bush(.4, 1.3, .8, '#8aa04c', .9)],
  }],
  // White Cape Cod, tan shingles and two gabled dormers: garage wing at the
  // left, a steep little entry gable with a dark star, black shutters, clipped hedge, broad brick chimney.
  [960326865, {
    storeys: 1.5, parts: [A(-3.8, 7.5, -6.3, 5.4, 3.1, 7.3, 'gable', 'u'), A(-7.6, -3.8, -2.2, 3.7, 2.7, 4.8, 'gable', 'u')],
    style: siding(white, '#b8a28f', trim), fit: inside(base(.3)), driveway: A.drive(-5.6, 3.7, 3.4), entryWalk: A.walk(2.6, 6, 1.1),
    add: [overhead(.12, 2.5, 2.05), sash(.34, .9, '#2c2e33', .8, 1.35), peak(.58, .78, 1.7, .9), door(.68, '#4b4f54', .95), sash(.9, .9, '#2c2e33', .8, 1.35), ...[.45, .72].map(u => ({ kind: 'dormer', face: 'front', u, style: 'gable', w: 1.5, wallHeight: 1.1, rise: .8, windowHeight: 1 })),
      { ...pair(.5, 1.7, 3.6, 1.2, 'left'), gable: true, wallAt: A.world(-3.8, -.5) }, stack(A.world(5.2, .5), 240.092, 8.3, '#8c6356', 1.1, .6)],
    planting: [bush(.5, 2, 1, '#4d6a30', 1.4), bush(.83, 2, 1, '#4d6a30', 1.4), bush(.95, 1.6, 1, '#4d6a30', 1.4)],
  }],
]);

P = lot(-160.97, 1329.22, 1.566, 240.199, 240.26, 19.5);
picture(4593, 'West Polk Street', [-142.41, 1348.85], [], [
  // Long white lap-sided house on the corner, seen between the trees.
  [666966596, { ...plain, wall: 'siding', wallColour: white, roofColour: '#a39f99', trim, porch: 'stoop' }],
]);

// ================================================= West Calhoun Street

P = lot(-123.25, 1521.47, 3.139, 237.289, 237.32, 24.25);
picture(4594, 'West Calhoun Street', [-140.91, 1549.53], [
  // Red-brown brick Tudor cottage: two steep gables, one to the street and one
  // to the drive, dark brown shingles, white sashes, overgrown shrubs in front.
  [837582595, {
    storeys: 1.5, parts: [P(-5.9, 3.4, -7.9, 6.6, 3.6, 7.4, 'gable', 'u'), P(-5.4, 1, 0, 7.8, 3.5, 7.2, 'gable', 'v')],
    style: { ...redBrick('#785a4f', { roofColour: '#77675d' }), roof: 'gable' }, fit: inside(P.raise(.55, '#7d6f66', 'concrete')), driveway: P.drive(-8.4, -2, 3.6),
    add: [{ ...sash(.38, .85, null, 3.9, 1.1), gable: true }, pair(.28, 1.9, .8, 1.4), door(.52, '#5b4338', .7), sash(.68, .9, null, .8, 1.4), stoop(.45, .59, 1.2),
      { ...sash(.5, .8, null, 4.2, 1.2, 'left'), gable: true }, sash(.33, .85, null, .8, 1.4, 'left'), sash(.68, .85, null, .8, 1.4, 'left')],
    planting: [bush(.1, 2.4, 2, '#7b6a4c', 1.6), bush(.22, 2.6, 2.1, '#7b6a4c', 1.8), bush(.42, 2.6, 2.6, '#6d8a3f', 2.4)],
  }],
]);

P = lot(-122.38, 1570.78, 6.28, 236.677, 236.7, 18);
picture(4595, 'West Calhoun Street', [-140.91, 1549.53], [
  // Warm grey vinyl cottage, low gable to the street, blue-grey shutters and
  // a red-stained deck with a ramp in front; a huge lilac beside the gravel drive.
  [699432207, {
    style: siding('#b9b0a4', '#8f8886', trim), fit: P.raise(.45, '#a29d94', 'block'), driveway: P.gravel(7.6, -3, 3.6),
    add: [sash(.15, .8, '#647b87', .75, 1.35), door(.44, white, .8), sash(.76, .8, '#647b87', .75, 1.35),
      porch(.02, .66, 2.3, 'none', 0, { colour: '#a5705f', railing: true, stepAt: .02, stepSide: 'left', treadWidth: 1.4, stepMaterial: 'wood', deckColour: '#a5705f', skirt: 'boards', skirtColour: '#a5705f' }), ...lights('right', [.3, .6], .9, .75, 1.3),
      { kind: 'yard-shrub', c: P.world(11.6, 6.6), width: 5.4, height: 4.4, colour: '#5f8038' }],
  }],
]);

P = lot(-142.36, 1572.66, 5.989, 236.41, 236.41, 19.75); Q = lot(-161.17, 1572.13, 6.074, 236.11, 236.09, 19);
picture(4596, 'West Calhoun Street', [-140.91, 1549.53], [
  // White lap-sided cottage: one wide front gable, its left slope running down
  // over the side wing, a broad picture window, white crossbuck door and dark steps.
  [1048408426, {
    parts: [P(-4.8, 5.7, -5, 5.2, 3.4, 6, 'gable', 'v', { ridgeAt: P.world(2.1, 0) })],
    style: siding(white, '#a39488', trim), fit: inside(P.raise(.75, '#97928a', 'concrete')), entryWalk: P.walk(1.6, 6.6),
    add: [triple(.35, 2.6, .85, 1.3), door(.65, '#e9e7e1', .5), stoop(.57, .75, 1.3, { railing: [.72, 1], colour: '#3a3a3c', concreteColour: '#6d645d' }), ...lights('left', [.25, .5])],
    planting: [bush(.2, 1.8, 1.5, '#4a6630', 1.2), bush(.35, 2.4, 1.9, '#4a6630', 1.4), bush(.5, 1.6, 1.3, '#4a6630', 1.2), bush(.9, 2.6, 2.2, '#4a6630', 1.4)],
  }],
  // Long light ranch under brown-grey shingles: dark-shuttered pairs at each
  // end and a deep shaded porch with slim posts between them.
  [379367291, {
    parts: [Q(-5.8, 5.4, -6.6, 6.6, 3.2, 5.6, 'gable', 'u')],
    style: siding('#c0b9ab', '#9c8f86', trim), fit: base(.35, '#8d8880', 'block'), entryWalk: Q.walk(.6, 7, 1), driveway: Q.drive(8, -4, 3.4),
    add: [{ ...pair(.17, 1.4, .9, 1.25), shutters: '#4e525a' }, boards('front', .33, .76, .1, 2.75, '#6f655d', 'panel'), sash(.42, .85, null, .85, 1.3), door(.55, '#54473f', .6), sash(.67, .85, null, .85, 1.3),
      porch(.33, .76, .9, 'none', 4, { postWidth: .1, colour: '#a9a196', railing: [0, .32] }), { ...pair(.89, 1.4, .9, 1.25), shutters: '#4e525a' }, ...lights('left', [.3, .65])],
  }, 4597],
]);

P = lot(-144.19, 1524.11, 3.139, 236.763, 236.8, 21.5); Q = lot(-160.31, 1526.76, 3.212, 236.557, 236.57, 19);
picture(4598, 'West Calhoun Street', [-140.91, 1549.53], [
  // Charcoal foursquare with a two-storey white portico: round columns under a
  // small pediment, brick-red door between side lights, blue-grey steps, one window boarded over.
  [974063124, {
    storeys: 2, parts: [P(-5.5, 5.4, -6.1, 5.9, 6.1, 8.8, 'hip', 'v')],
    style: siding('#63646a', '#a09186', trim), fit: P.raise(.95, '#8f8a83', 'block'), entryWalk: P.walk(-.6, 9.6, 1.3),
    add: [porch(.25, .66, 1.9, 'gable', 2, { eave: 6.35, datum: 236.763, roofRise: 1.7, gableSiding: true, colour: trim, postWidth: .5, postShape: 'round', stepAt: .48, treadWidth: 2.4, deckColour: '#a7b4b9', concreteColour: '#a7b4b9', stepMaterial: 'concrete' }),
      door(.46, '#85494a', .1), sash(.395, .3, null, .15, 1.95), sash(.525, .3, null, .15, 1.95), sash(.17, 1.1, null, .75, 1.4), pair(.46, 1.6, 3.5, 1.25), sash(.17, 1.1, null, 3.3, 1.45), sash(.77, 1.1, null, 3.3, 1.45),
      boards('front', .69, .85, .5, 2.05, '#b8946a', 'panel'), ...lights('left', [.25, .65], .9, .75, 1.4), ...lights('left', [.25, .65], .9, 3.3, 1.4), stack(P.world(3, -3), 236.763, 9.6, '#7d5a4e')],
    planting: [bush(.12, 2.4, 2.1, '#35491f', 1.3), bush(.97, 2.6, 4, '#3d5a35', 2.4)],
  }],
]);

// ================================================= Dickinson Street

P = lot(-383.76, 1869.24, 4.703, 234.81, 234.75, 15.75);
picture(4599, 'Dickinson Street', [-403.72, 1901.94], [
  // Long cream hipped ranch, tan shingles, white sash pairs and a white
  // double garage door at the right-hand end.
  [376489701, {
    style: siding('#ece4d0', '#ab9d91', trim), fit: base(.2), driveway: P.drive(7.4, 4, 5.2),
    add: [pair(.1, 1.7, .9, 1.25), pair(.31, 1.5, .9, 1.25), sash(.395, .85, null, .75, 1.5), pair(.5, 1.5, .9, 1.1), three(.6, 1.6, 1.1, .95), overhead(.79, 4.6, 2.1), door(.22, '#8a6a50', .6), stoop(.18, .26, 1), ...lights('right', [.5], 1.2, 1, 1)],
    planting: [...[.06, .16, .28, .45, .56].map(u => bush(u, 1.5, .9, '#4f6d2e', .9))],
  }],
]);

P = lot(-382.69, 1910.89, 4.703, 235.95, 236.1, 16.5); Q = lot(-383.38, 1930.39, 4.703, 236.39, 236.47, 15.75);
picture(4600, 'Dickinson Street', [-403.72, 1901.94], [
  // White Cape Cod, grey shingles and two gabled dormers: brick-red shutters,
  // dark storm door, a low block terrace with iron rails; stepped block wall at the walk.
  [353366186, {
    storeys: 1.5, parts: [P(-5.7, 5.7, -4.1, 4.2, 3.4, 7.6, 'gable', 'u')],
    style: siding(white, '#828387', trim), fit: P.raise(.6, '#b3b3b0', 'block'), entryWalk: P.walk(.8, 5.8, 1.4),
    add: [sash(.08, .8, null, .7, 1.4), { ...pair(.34, 1.4, .7, 1.4), shutters: '#8f5650' }, door(.56, '#4a2f2c', .85), { ...sash(.84, .95, '#8f5650', .7, 1.4) },
      ...[.3, .82].map(u => ({ kind: 'dormer', face: 'front', u, style: 'gable', w: 1.7, wallHeight: 1.3, rise: .9, windowHeight: 1.05 })),
      porch(.33, .95, 1.4, 'none', 0, { colour: '#7b7f82', railing: [0, .3], railPattern: 'open', concreteColour: '#a9adae', stepAt: .37 }), ...lights('left', [.3, .65], .75, .7, 1.4), stack(P.world(-.6, 0), 235.95, 8.4, '#8f6153'),
      { kind: 'site-wall', poly: [[-4.6, 11.2], [.1, 11.2], [.1, 11.55], [-4.6, 11.55]].map(p => P.world(...p)), height: .55, colour: '#8b766b', material: 'block', nearOnly: true }, { kind: 'site-wall', poly: [[1.6, 11.2], [6.4, 11.2], [6.4, 11.55], [1.6, 11.55]].map(p => P.world(...p)), height: .4, colour: '#8b766b', material: 'block', nearOnly: true }],
  }],
  // Butter-yellow house with grey shutters: a street gable with a tall triple
  // window, two-storey block behind, and an enclosed porch at the right on brown brick piers.
  [798465888, {
    storeys: 1, parts: [Q(-5.1, 5.2, -8.4, -3.4, 5.9, 8, 'hip', 'u'), Q(-5.1, .4, -3.4, 8.4, 3.9, 6.6, 'gable', 'v'), Q(.4, 5.2, -3.4, 5.6, 3.4, 5, 'gable', 'u')],
    style: siding('#eedfbc', '#96918a', trim), fit: inside(Q.raise(.6, '#b1aa9c', 'block')), driveway: Q.drive(-8.6, -5, 4),
    add: [three(.27, 2.1, .7, 1.75), porch(.55, 1, 2.6, 'shed', 3, { roofRise: .5, postColour: '#8a6357', postWidth: .5, postTrim: false, colour: trim, railing: true, solidRail: true, stepAt: .5 }), door(.72, white, .7), sash(.62, .9, null, .7, 1.4), sash(.9, .9, null, .7, 1.4),
      { ...pair(.72, 1.4, .8, 1.35, 'left'), shutters: '#626b72' }, { ...sash(.47, .9, '#626b72', .8, 1.35, 'left') }, pair(.17, 1.3, 3.6, 1.35, 'left'), sash(.17, .6, null, 1.6, .6, 'left')],
  }],
], [
  // White gabled outbuilding behind the Cape Cod.
  [357835923, { ...plain, wall: 'siding', wallColour: white, roofColour: '#adadab', trim }],
]);

P = lot(-429.17, 1915.7, 1.562, 235.682, 235.71, 22.5);
picture(4601, 'Dickinson Street', [-403.72, 1901.94], [
  // White board-and-batten ranch on a brown brick base, low tan-grey hips: the
  // bedroom wing comes forward at the left, dark-shuttered; garage door and recessed entry at the right.
  [239619803, {
    parts: [P(-7.5, 7.6, -6.7, 1.2, 3.1, 4.7, 'hip', 'u'), P(-7.5, .8, 1.2, 6.6, 3.1, 4.7, 'hip', 'v')],
    style: siding('#ebe8e1', '#aba096', trim), fit: inside(P.raise(.4, '#8d7466', 'brick')), driveway: P.drive(4.4, 1.3, 5.6),
    add: [wainscot('front', 0, .55, .45, '#8d7466'), { ...pair(.13, 1.5, .95, 1.2), shutters: '#5e5753' }, { ...pair(.4, 1.5, .95, 1.2), shutters: '#5e5753' }, door(.6, '#5a4d45', .4), overhead(.79, 3, 2.1, 'front', '#dfdcd4'), sash(.2, .9, '#5e5753', .95, 1.2, 'right'), sash(.72, 1, null, 1, 1.1, 'right')],
    planting: [bush(.06, 1.4, .8, '#8aa04c', .9), bush(.3, 1.4, .8, '#a9b27a', .9)],
  }],
], [
  // White house behind the big maple; only its walls show.
  [82065508, { ...plain, wall: 'siding', wallColour: '#e9e8e3', roofColour: '#9f9990', trim, porch: 'stoop' }],
]);

P = lot(-424.33, 1880.38, 1.562, 234.79, 234.61, 17.25);
picture(4602, 'Dickinson Street', [-403.72, 1901.94], [
  // Pale green cottage, tan shingles, crossed gables: porch at the right under
  // a long shed roof, white posts, balusters and steps; young conifers along the walls.
  [341314635, {
    parts: [P(-6, -1.6, -2, 6.8, 3.3, 5.8, 'gable', 'v'), P(-6, 6, -6.8, 2.6, 3.3, 5.8, 'gable', 'u')],
    style: siding('#d3e0c2', '#b4a296', trim), fit: inside(P.raise(.45, '#c9c7c0', 'block')), driveway: P.gravel(-9, -4, 3.2), entryWalk: P.walk(5, 9.4),
    add: [sash(.18, .95, null, .7, 1.5), porch(.37, 1, 4, 'shed', 3, { roofRise: .7, colour: trim, postWidth: .16, railing: true, stepAt: .86, treadWidth: 1.5, stepRails: true, concreteColour: '#d5d3cc' }), door(.5, white, .6), sash(.72, .9, null, .7, 1.4), sash(.9, .9, null, .7, 1.4),
      sash(.75, .9, null, .7, 1.5, 'left'), sash(.22, .9, null, .7, 1.5, 'left'), sash(.42, .9, null, .7, 1.5, 'left')],
    planting: [bush(.04, 1, 1.9, '#4c6a40', .9), bush(.27, 1.2, 2, '#4c6a40', 1), bush(.1, 1.2, .7, '#7d9440', .8), bush(.34, 1.1, .8, '#3f5c2c', .9)],
  }],
]);

// ================================================= Sunset Avenue

P = lot(-1071.22, 1701.51, -1.6, 223.8, 223.84, 15.75); Q = lot(-1069.95, 1722.8, -1.6, 223.162, 223.21, 16.5);
picture(4603, 'Sunset Avenue', [-1089.46, 1730.61], [
  // Pale green ranch, brown shingles: brown-shuttered sashes, white gable end.
  [1677452474, {
    style: siding('#ccdbcd', '#94817a', trim), fit: base(.4, '#a9b3a8', 'block'), driveway: P.gravel(9.5, -4, 3.2),
    add: [sash(.14, .95, '#7b615a', .9, 1.3), sash(.49, .95, '#7b615a', .9, 1.3), sash(.71, .95, '#7b615a', .9, 1.3), door(.34, '#8a6a50', .6), stoop(.29, .39, 1), sash(.25, .95, '#7b615a', .9, 1.3, 'right'), sash(.79, .95, '#7b615a', .9, 1.3, 'right'),
      vent(.5, 3.4, 'right', .4, .5)],
    planting: [bush(.9, 3, 1.9, '#4a6630', 1.7), bush(.55, 2, 1.3, '#4a6630', 1.3)],
  }],
  // Two-storey house, brick below and white siding above, black shutters: a
  // lattice-sided entry porch, white garage wing at the left and a lean-to at the right.
  [1649363736, {
    storeys: 2, parts: [Q(-4.7, 5.9, -4.1, 4.1, 4.6, 7.1, 'gable', 'u'), Q(-7.9, -4.7, -4.1, 3.4, 2.75, 2.95, 'flat', 'u'), Q(5.9, 7.9, -4.1, 2.6, 2.4, 3.2, 'shed', 'u')],
    style: siding(white, '#8f8682', trim), fit: inside(base(.25)), entryWalk: Q.walk(.7, 5.4, 1.1), driveway: Q.gravel(-6.3, 3.4, 3.2),
    add: [boards('front', .205, .865, 0, 2.6, '#8d6f62', 'brick'), overhead(.1, 2.6, 2), { ...sash(.345, 1.1, '#3f4751', .9, 1.45) }, { ...sash(.745, 1.2, '#3f4751', .9, 1.45) }, { ...sash(.335, 1.15, '#3f4751', 3, 1.1) }, { ...sash(.745, 1.15, '#3f4751', 3, 1.1) },
      door(.535, white, .75), porch(.425, .645, 1.2, 'shed', 2, { roofRise: .55, postWidth: .42, colour: trim, concreteColour: '#bdb4a4' }), stack(Q.world(-1.6, -.4), 223.162, 8, '#93655a', .5, .5)],
    planting: [bush(.17, 1.8, 1.4, '#4a6630', 1.3), bush(.32, 2, 1.1, '#4a6630', 1.2), bush(.68, 2, 1.3, '#5d6b3a', 1.2), bush(.88, 3.2, 2.1, '#4a7034', 1.7)],
  }],
]);

P = lot(-1064.72, 1747.93, 3.137, 222.387, 222.41, 15.25);
picture(4604, 'Sunset Avenue', [-1089.46, 1730.61], [
  // Pale grey-blue house seen from its side yard: steep dark roof, a recessed
  // side porch with an arched beam and white rail, attic pair in the gable, wood fence behind.
  [1729372579, {
    parts: [P(-8.2, 2.1, -5.5, 5.5, 3.2, 7, 'gable', 'v'), P(2.1, 8.2, -5.5, 1.8, 3.1, 5.4, 'gable', 'u')],
    style: siding('#cdd3d8', '#77747a', trim), fit: inside(base(.3)), entryWalk: P.walk(-3, 6.4),
    add: [three(.3, 2.4, .9, 1.2), door(.5, white, .7), sash(.12, .9, null, .9, 1.3), sash(.75, .95, null, .9, 1.3), { ...pair(.32, 1.5, 3.9, 1.2), gable: true },
      { ...porch(.3, .62, 1.3, 'shed', 2, { roofRise: .4, colour: trim, postWidth: .18, railing: [0, .55] }), face: 'left' }, man(.44, 'left'), sash(.13, .9, null, .9, 1.4, 'left'), sash(.8, .9, null, .9, 1.4, 'left'), { ...pair(.7, 1.3, 3.8, 1.2, 'back'), gable: true }, sash(.7, .9, null, .9, 1.4, 'back'),
      ...fences([[-8.3, -5.4], [-8.3, -10.5], [-1.5, -10.5]].map(p => P.world(...p)), 1.7, '#b0a596')],
    planting: [shrub(.72, 2, 1.2, 'left', '#3f5c2c')],
  }],
]);

P = lot(-1112.13, 1749.7, 1.485, 223.66, 223.66, 20.75);
picture(4605, 'Sunset Avenue', [-1089.46, 1730.61], [
  // Slate-blue cottage behind a great overgrown bush: grey roof, small front
  // gable over a white pair with dark shutters, two little sashes in the end wall.
  [1704208627, {
    parts: [P(-6.8, 6.5, -3.7, 3.7, 3.05, 4.9, 'gable', 'u')],
    style: siding('#a9b8c3', '#9a9797', trim), fit: base(.4, '#93a3ae', 'block'),
    add: [{ ...pair(.86, 1.6, .85, 1.35), shutters: '#3d4350' }, peak(.72, 1, .8, .6), door(.66, white, .7), stoop(.61, .71, 1), sash(.35, 1.2, '#3d4350', .85, 1.35), sash(.32, .7, null, 1, 1.15, 'right'), sash(.68, .7, null, 1, 1.15, 'right')],
  }],
], [
  // Long cream ranch at the bend, russet-brown hipped roof, slim white posts.
  [1528919362, { ...plain, wall: 'siding', wallColour: '#eae1c4', roofColour: '#a88f86', trim }],
  // Pale grey cottage with a gabled front porch.
  [1627893177, { ...plain, wall: 'siding', wallColour: '#e2e5e8', roofColour: '#a09b97', trim, porch: 'full', porchPosts: trim, frontGable: true }],
]);

P = lot(-1112.39, 1730.66, 1.542, 224.084, 224.13, 20.5); Q = lot(-1114.72, 1713.75, 1.542, 224.654, 224.88, 22.25);
picture(4606, 'Sunset Avenue', [-1089.46, 1730.61], [
  // Warm grey vinyl ranch, faded rose metal roof, burgundy shutters: white
  // storm door between two wide windows and a lower garage wing at the right.
  [1591322423, {
    parts: [P(-7.1, 3.2, -3.7, 3.7, 3.1, 4.5, 'gable', 'u'), P(3.2, 7.1, -3.7, 3.7, 2.95, 4.2, 'gable', 'u')],
    style: steelRoof(siding('#c3beb9', '#b5a5a4', trim)), fit: P.raise(.35, '#8f8b86', 'block'), driveway: P.drive(5.2, 3.7, 4.2),
    add: [{ ...pair(.167, 1.5, .8, 1.3), shutters: '#7f4c55' }, door(.43, white, .7), { ...three(.6, 1.9, .8, 1.3), shutters: '#7f4c55' }, stoop(.39, .47, 1), overhead(.865, 2.3, 2, 'front', '#f1f0eb', { sill: -.3 }), ...lights('left', [.4], .9, .8, 1.3)],
    planting: [bush(.1, .9, .4, '#8aa04c'), bush(.24, .9, .5, '#8aa04c'), bush(.33, .8, .4, '#8aa04c')],
  }],
  // Charcoal ranch, dark shingles, white trim: three screened porch bays at
  // the left, white side door, and a gabled garage wing beyond with a tall white door.
  [1507182389, {
    parts: [Q(-7.2, 4.2, -6, 6, 2.75, 4.5, 'gable', 'u'), Q(4.2, 9.7, -6, 6.6, 2.85, 4.9, 'gable', 'v', { annex: true })],
    style: siding('#74757b', '#666a74', trim), fit: inside(base(.2)), driveway: Q.drive(7.2, 6.6, 5),
    add: [boards('front', .008, .325, .05, 2.35, '#4b4c50', 'panel'), ...[.006, .112, .219, .325].map(u => boards('front', u, u + .009, 0, 2.4, trim, 'panel', { out: .08 })), sash(.36, .75, null, 1.15, .95), door(.595, white, .5), overhead(.83, 3.1, 2.45), vent(.83, 3.6, 'front', .5, .3, '#5c5e66')],
    planting: [bush(.42, .9, .7, '#a0708a', .7), bush(.5, 1, .7, '#7c8f5a', .7)],
  }, 4607],
]);

P = lot(-1113.2, 1695.21, 1.542, 224.967, 225.03, 20.25);
// ================================================= North Washington Street, Strand Hotel block

P = lot(180.91, 1895.74, 4.708, 239.003, 239.84, 22.5); Q = lot(175.85, 1868.08, 4.708, 240.03, 240.03, 17.5);
const strand = '#a5876d', strandDark = '#73625a';
picture(4608, 'North Washington Street', [149.91, 1901.51], [
  // Strand Hotel garage: tan brick over a dark brick base, arched and stepped
  // parapet, big white steel-sash windows either side of the open bay, white panel doors, banner sign.
  [1011393046, {
    kind: 'commercial', from: 'house',
    parts: [P(-9.6, 9.6, -16.7, 16.8, 5.7, 5.8, 'flat', 'u'), ...[[-2.6, 3.4, 6.5], [-1.5, 1.6, 7.4], [-.95, 1.05, 7.95]].map(([a, b, y], i) => P(a, b, 15.2, 16.4 + i * .03, y, y + .1, 'flat', 'u', { stepWalls: true }))],
    style: redBrick(strand, { trim: '#d6cbb6' }), fit: { ...base(.1), ...shop, floor: 238.42, signText: ['NOW LEASING', 'STRAND HOTEL APARTMENTS'], signAt: { face: 'front', u0: .37, u1: .63, y0: 5.05, y1: 6.05, board: '#efeee9', ink: '#33373c', out: .08 } }, driveway: P.drive(0, 16.8, 5.4),
    add: [boards('front', 0, .385, 0, 2.7, strandDark, 'brick'), boards('front', .615, 1, 0, 2.7, strandDark, 'brick'), boards('front', .385, .397, 0, 4.05, '#efeee9', 'panel'), boards('front', .603, .615, 0, 4.05, '#efeee9', 'panel'), boards('front', .397, .603, 3.95, 4.05, '#efeee9', 'panel'), boards('front', .397, .603, 0, 3.95, '#2a2a2c', 'stucco'),
      glass('front', .195, 3.3, 1.2, 3, '#eceae4', [8, 4]), glass('front', .795, 3.5, 1.2, 3, '#eceae4', [8, 4]), door(.045, white, .5), door(.94, white, .5), glass('front', .045, .95, 2.35, .7, white, [3, 2]), glass('front', .94, .95, 2.35, .7, white, [3, 2]),
      { ...tall('front', .28, .6, 4.5, 1.2), ...arch }, { ...tall('front', .72, .6, 4.5, 1.2), ...arch }, wainscot('right', 0, 1, 2.7, strandDark)],
  }],
  // Strand Hotel itself: five storeys of the same brick, white sashes in
  // regular columns, stone band under the top floor, dark brick base with painted panels.
  [507228487, {
    kind: 'apartments', from: 'house', storeys: 5, parts: [Q(-18, 18.1, -11.6, 11.5, 15.2, 15.3, 'flat', 'u')],
    style: redBrick(strand, { trim: '#dcd3c0' }), fit: { ...base(.1), ...shop, floor: 240.06 },
    add: [boards('front', 0, 1, -.6, .85, strandDark, 'brick'), boards('front', 0, 1, 11, 11.3, '#cfc2a8', 'stone'),
      ...[.9, 5.15, 8.45, 11.7].flatMap(y => [.07, .155, .34, .43, .57, .66, .845, .93].map(u => sash(u, 1.15, null, y, 1.75))), ...[5.6, 8.9, 12.1].flatMap(y => [.28, .72].map(u => sash(u, .65, null, y, 1.15))),
      door(.5, '#4c3a30', .7), porch(.44, .56, 1.6, 'flat', 2, { colour: '#e4ddcd', postWidth: .3 }), ...[5.15, 8.45, 11.7].flatMap(y => [.1, .3, .5, .7, .9].map(u => sash(u, 1.15, null, y, 1.75, 'right'))),
      boards('front', .815, .872, -.55, .7, '#8fa9bd', 'panel', { out: .05 }), boards('front', .65, .675, -.55, .6, '#4c5058', 'panel', { out: .05 })],
  }],
]);

P = lot(121.33, 1928.11, 1.566, 237.426, 237.38, 19);
picture(4610, 'North Washington Street', [149.91, 1901.51], [
  // Insurance office: long low brown-brick building, cream gable to the
  // street, brown shingles, clipped bushes and the red sign standing on the roof.
  [124526699, {
    kind: 'commercial', from: 'house', style: { ...redBrick('#8f7a6c', { roofColour: '#8c7b6d', trim: '#ece8dc' }), roof: 'gable' },
    fit: { ...base(.15), blankFaces: shop.blankFaces, signText: 'State Farm', signAt: { face: 'front', u0: .36, u1: .86, y0: 4.15, y1: 4.95, board: '#cf3a36', ink: '#f6f2ee', out: -3 } }, driveway: P.gravel(8, -8, 7),
    add: [sash(.3, 1.2, null, 1, 1.15), sash(.68, 1.2, null, 1, 1.15), sash(.92, .8, null, 1, 1.15), man(.12, 'left', '#d9d4c8'), ...[.3, .6].map(u => sash(u, 1.2, null, 1, 1.15, 'left')), man(.7, 'right', '#8d7f72')],
    planting: [...[.08, .34, .6, .88].map(u => bush(u, 1.5, 1.05, '#5a7a33', 1.1))],
  }],
]);

P = lot(110.03, 1875.87, 6.275, 238.492, 238.51, 32.75);
// ================================================= Jackson Street, east

P = lot(-179.31, 1715.99, 3.148, 233.556, 233.61, 22.5); Q = lot(-162.76, 1718.58, 3.148, 234.325, 234.31, 20); A = lot(-145.05, 1719.36, 1.556, 234.69, 234.72, 12);
picture(4612, 'Jackson Street', [-184.42, 1741.25], [
  // Terracotta bungalow: wide gable with a grille window over a full screened
  // porch, white posts and rail, brick base, shrubs along the front.
  [1065912631, {
    parts: [P(-5.1, 1.9, -5.6, 10.9, 3.2, 5.7, 'gable', 'v'), P(-7.9, 7.8, -10.8, 3, 3.1, 5.5, 'hip', 'u')],
    style: siding('#bc9a82', '#767272', trim), fit: inside(P.raise(.6, '#8c6458', 'brick')), driveway: P.drive(4.2, -4, 3),
    add: [boards('front', .186, .622, 0, .78, '#8f8b86', 'panel'), boards('front', .186, .622, .78, 2.4, '#56524f', 'panel'), boards('front', .186, .622, .74, .82, trim, 'panel', { out: .07 }), boards('front', .186, .622, 2.4, 2.6, trim, 'panel', { out: .07 }),
      ...[.186, .24, .294, .348, .402, .456, .51, .564, .617].map((u, i) => boards('front', u, u + (i % 4 ? .004 : .012), 0, 2.45, trim, 'panel', { out: i % 4 ? .05 : .09 })),
      { ...sash(.405, .85, null, 3.2, .95), gable: true, wallAt: P.world(-1.6, 10.9) }, ...lights('left', [.5], .9, .8, 1.4)],
    planting: [bush(.23, 2.2, .9, '#5f7f35', 1.2), bush(.42, 1.8, 1.4, '#42602b', 1.1), bush(.56, 2.4, 1, '#5f7f35', 1.2)],
  }],
  // Greige vinyl bungalow on a brick base: porch gable with an arched centre,
  // paired white posts, baluster rail, long clipped hedge and brick planter wall.
  [776161148, {
    parts: [Q(-5.2, 5.1, -7.1, 5.4, 3.6, 5.8, 'gable', 'v')],
    style: siding('#cbc3b6', '#868386', trim), fit: inside(Q.raise(.55, '#8d6a5d', 'brick')), driveway: Q.drive(-9, -6, 3.2),
    add: [porch(.18, .98, 1.8, 'gable', 4, { roofRise: 1.7, gableSiding: true, colour: trim, postWidth: .13, railing: true, stepAt: .08 }), sash(.13, .8, null, .7, 1.4), door(.42, white, .7), pair(.66, 1.9, .55, 1.6), sash(.87, .8, null, .7, 1.4), sash(.62, .85, null, .7, 1.4, 'left'), sash(.15, .85, null, .7, 1.4, 'left'), sash(.4, .85, null, .7, 1.4, 'left'),
      { kind: 'site-wall', poly: [[-6.6, 12.6], [-1.4, 12.6], [-1.4, 13], [-6.6, 13]].map(p => Q.world(...p)), height: .7, colour: '#93604f', material: 'brick', nearOnly: true }],
    planting: [bush(.1, 2, 1.5, '#4a6630', 2.6), ...[.32, .5, .68, .86].map(u => bush(u, 2.1, 1.1, '#5a7a33', 2.7))],
  }],
  // White two-storey corner house: screened sleeping porches on both floors at the near corner, brown roof, maroon shutters.
  [429279636, {
    storeys: 2, style: siding(white, '#7b6259', trim, { ...plain, form: 'two-storey', storeys: 2 }),
    fit: { ...base(.5), parts: sections(-0.0148, 234.94, [-144.72, 1719.45, 13, 9.9, 6.2, 9.2], [-149.86, 1723.32, 5, 4.7, 5.8, 7.15, 'gable', 'd'], [-139.16, 1723.31, 5.1, 2.5, 5.8, 6.6, 'gable', 'd']) },
    add: [...[[.81, 3.5, 'back', [4, 1]], [.095, 1.9, 'left', [3, 1]], [.935, 1.5, 'left', [2, 1]]].flatMap(([u, w, face, panes]) => [.75, 3.85].map(y => ({ ...framed(sash(u, w, null, y, y > 2 ? 1.45 : 1.9, face), trim), panes }))),
      ...[.75, 3.75].flatMap(y => [sash(.42, .9, '#7f565b', y, 1.4, 'back'), sash(.55, .9, null, y, 1.4, 'back'), pair(.3, 1.5, y, 1.4, 'left'), sash(.76, .85, '#7f565b', y, 1.4, 'left'), sash(.5, .9, null, y, 1.4), sash(.82, .9, null, y, 1.4)]),
      door(.62, white, .7)],
  }],
]);

P = lot(-183.79, 1772.86, .095, 234.99, 234.99, 27.25); Q = lot(-166.33, 1771.59, .007, 235.358, 235.43, 25.75);
picture(4613, 'Jackson Street', [-184.42, 1741.25], [
  // Two-storey house, dark red brick below and white panels above: enclosed
  // entry under its own steep gable, long concrete flight, white triple windows.
  [656778369, {
    storeys: 2, parts: [P(-7.2, 8, 1, 7.2, 5.9, 7.4, 'gable', 'u'), P(-7.2, 1.9, -7.2, 1, 4.6, 4.8, 'flat', 'v'), P(-1.1, 3.2, 5, 8.7, 3.4, 5.6, 'gable', 'v', { annex: true })],
    style: siding('#e9eae5', '#a4999a', trim), fit: inside(P.raise(.85, '#7c594f', 'brick')), entryWalk: P.walk(-.1, 11, 1.5),
    add: [boards('front', 0, .4, 0, 2.95, '#7f5c52', 'brick', { wallAt: P.world(-5, 7.2) }), boards('front', .69, 1, 0, 2.95, '#7f5c52', 'brick', { wallAt: P.world(6, 7.2) }), boards('front', .5, .69, 0, 1.05, '#7f5c52', 'brick', { wallAt: P.world(1.5, 8.7) }),
      { ...pair(.27, 1.6, .85, 1.45), wallAt: P.world(-3.1, 7.2) }, door(.47, white, .8), { ...glass('front', .605, .7, 1.75, .6, trim), wallAt: P.world(2, 8.7) }, { ...three(.86, 2.2, .85, 1.45), wallAt: P.world(5.9, 7.2) },
      ...[.3, .46, .63].map((u, i) => ({ ...sash(u, .85, null, 3.75, 1.2), wallAt: P.world(-7.2 + u * 15.2, 7.2) })), { ...pair(.88, 1.7, 3.65, 1.4), wallAt: P.world(6.2, 7.2) }, stoop(.42, .54, 1.6, { railing: true, colour: '#55575a', treadWidth: 1.6, concreteColour: '#b3a594' }), stack(P.world(-2.4, 4), 234.99, 8.2, '#7c594f', .5, .5)],
    planting: [bush(.1, 2.2, 2.2, '#3f5c2c', 1.4), bush(.72, 1.8, 1.5, '#4a6630', 1.3), bush(.82, 1.6, 1.8, '#5f7f35', 1.4), bush(.95, 2, 1.4, '#4a6630', 1.3)],
  }],
  // Red-brick foursquare with a white hipped-roof porch on brick piers, steps
  // and white handrail at the left, dark shrubs along the front.
  [905571328, {
    storeys: 2, parts: [Q(-6, 6, -5.6, 7.4, 6.4, 9.2, 'hip', 'v', { continuous: true }), Q(-6, 3.4, -9.9, -5.6, 5.8, 7, 'hip', 'v')],
    style: { ...redBrick('#96685c', { roofColour: '#77757a' }), roof: 'hip' }, fit: inside(Q.raise(.8, '#86594e', 'brick')), entryWalk: Q.walk(-4.4, 12, 1.2),
    add: [porch(.03, 1, 2.5, 'shed', 4, { roofRise: .7, colour: trim, postWidth: .3, postBase: { colour: '#86594e', material: 'brick', width: .6, height: .9, toGrade: true }, stepAt: .13, treadWidth: 1.4, stepRails: true, railing: true, solidRail: false }),
      door(.4, '#5a443c', .7), sash(.18, 1, null, .7, 1.5), pair(.62, 1.7, .7, 1.5), sash(.87, .95, null, .7, 1.5), ...[.2, .82].map(u => sash(u, .95, null, 3.7, 1.4)), pair(.48, 1.6, 3.7, 1.4), ...[.25, .6].flatMap(u => [sash(u, .95, null, .7, 1.5, 'right'), sash(u, .95, null, 3.7, 1.4, 'right')])],
    planting: [bush(.42, 2.2, 1.5, '#4a5c30', 3.7), bush(.62, 2, 1.6, '#41592a', 3.7), bush(.86, 2.6, 2.2, '#3a5228', 3.7)],
  }],
]);

P = lot(-201.46, 1769.07, .007, 234.182, 234.52, 23.5);
picture(4614, 'Jackson Street', [-184.42, 1741.25], [
  // White bungalow under a broad low gable: glazed sunroom at the left of a
  // deep porch with dark brick rail walls and white tapered posts, ferns on the rail.
  [556503540, {
    parts: [P(-4.7, 4.7, -9.6, 9.6, 3.6, 5.8, 'gable', 'v')],
    style: mainPorch(siding(white, '#9a9591', trim)), fit: inside(P.raise(.6, '#66514a', 'brick')), entryWalk: P.walk(.6, 11), driveway: P.gravel(-7.6, 0, 3.2),
    add: [under(0, 1, 2.6, 3, { screen: [0, .24], eave: 3.6, datum: 234.182, beamHeight: .35, colour: '#66514a', postColour: trim, postWidth: .32, postTrim: false, railing: true, solidRail: true, stepAt: .45, postBase: { colour: '#66514a', material: 'brick', width: .6, height: 1.05, toGrade: true } }),
      door(.62, white, .7), pair(.42, 1.5, .6, 1.5), sash(.85, .9, null, .7, 1.4), vent(.47, 3.7, 'front', .7, .35), three(.93, 1.9, .7, 1.45, 'left'), ...[.2, .42, .63].map(u => sash(u, .9, '#6d655e', .8, 1.35, 'left'))],
    planting: [bush(.45, .9, 1.3, '#8aa04c', 3), bush(.72, .9, 1.3, '#8aa04c', 3)],
  }],
]);

P = lot(-201.88, 1717.6, 3.148, 233.043, 233.03, 20.75);
picture(4615, 'Jackson Street', [-184.42, 1741.25], [
  // White cottage with a dark red brick base: brick-framed white door up red
  // steps, triple window, big arched screen porch at the right under the swept eave, hipped dormer on the side.
  [283648762, {
    parts: [P(-4.3, 4.4, -7.5, 7.5, 2.95, 6.5, 'gable', 'v'), P(.6, 3.6, -3.4, -.2, 5.05, 5.8, 'hip', 'u')],
    style: siding(white, '#978f89', trim), fit: inside(P.raise(.5, '#85534d', 'brick')), driveway: P.drive(6.8, -8, 3.4), entryWalk: P.walk(-2.5, 9.4),
    add: [wainscot('front', 0, 1, .95, '#85534d'), boards('front', .1, .3, 0, 2.6, '#85534d', 'brick', { out: .04 }), door(.2, white, .8), stoop(.1, .3, 1.3, { concreteColour: '#9d6d64' }), three(.58, 2, .95, 1.35), boards('front', .76, .985, 0, 2.6, '#85534d', 'brick', { out: .04 }), { ...glass('front', .873, 1.5, .2, 1.65, trim, [2, 2]), style: 'arched', archRise: .5 },
      pair(.13, 1.4, .5, 1.75, 'right'), sash(.55, .8, null, 1, 1.1, 'right'), sash(.68, .8, null, 1, 1.1, 'right'), { ...pair(.62, 1.1, 3.35, .95, 'right'), wallAt: P.world(3.6, -1.8) }],
    planting: [bush(.04, 1.4, 1.2, '#4a6630', 1.4), bush(.36, 1.5, 1.1, '#4a6630', 1.2), bush(.6, 1.4, .5, '#8aa04c', .8), bush(.97, 1.5, 1.2, '#6d8a3f', 1.1)],
  }],
]);

// ================================================= Miller Street at Bryan

P = lot(-494.06, 1246.01, 4.719, 234.608, 234.62, 7.5);
picture(4616, 'Miller Street', [-504.75, 1263.71], [
  // Tall white Victorian on the corner: hipped roof, bay to the street, and a
  // corner porch in its notch with a shallow roof on clustered columns; dense shrubs round it.
  [103044196, {
    storeys: 2, parts: [P(-4.9, 7.9, -9.2, 1, 7.4, 11.6, 'hip', 'u'), P(-1.6, 4.5, -1.6, 2.9, 7.3, 10.6, 'hip', 'v')],
    style: siding(white, '#a3a3a2', trim), fit: inside(P.raise(.85, '#a9a499', 'stone')), entryWalk: P.walk(6.2, 8.4, 1.2),
    // The house stands 2.6 m further from the street and 1.5 m south of its mapped outline (laser survey).
    outline: [[-495.05, 1250.49], [-495.07, 1253.89], [-483.57, 1253.96], [-483.53, 1247.57], [-484.93, 1247.56], [-484.89, 1241.16], [-494.99, 1241.09], [-495.01, 1244.39], [-496.91, 1244.38], [-496.95, 1250.48]],
    add: [porch(.745, 1, 2.9, 'shed', 3, { roofRise: .6, colour: '#efeee8', postWidth: .24, postShape: 'round', postBase: { colour: '#c4beb1', material: 'stone', width: .5, height: .7, toGrade: true }, stepAt: .5 }), man(.86, 'front', '#6a5a50'),
      // 5774: the porch on the kitchen side, three posts under a steel lean-to roof.
      porch(.46, .855, 2.3, 'shed', 3, { face: 'left', roofRise: .8, colour: '#efeee8', postColour: '#8f7f68', postWidth: .13, roofColour: '#c9c8c2', deckColour: '#9a8b76', railing: [0, .35], stepAt: .3 }), man(.75, 'left', '#e8e6df'), sash(.55, .8, null, 1, 1, 'left'), sash(.78, .85, null, 4.3, 1.6, 'left'), sash(.3, .85, null, 4.3, 1.6, 'left'),
      ...[.33, .67].flatMap(u => [sash(u, .95, null, .8, 1.75), sash(u, .95, null, 4.3, 1.6)]), ...[.12, .88].map(u => sash(u, .9, null, 4.3, 1.6)), sash(.12, .9, null, .8, 1.75), sash(.27, 1, '#3a3a3d', .6, 1.9, 'right'), ...[.5, .8].map(u => sash(u, .95, null, .8, 1.75, 'right')), ...[.3, .55, .82].map(u => sash(u, .95, null, 4.3, 1.6, 'right'))],
    planting: [shrub(.32, 2.4, 1.5, 'right', '#35491f'), shrub(.48, 2.6, 1.7, 'right', '#35491f'), shrub(.65, 2.4, 1.6, 'right', '#3f5c2c'), bush(.6, 1.4, 1.3, '#4a6630', 1), bush(.93, 1.8, 1.5, '#35491f', 3.9)],
  }],
]);

P = lot(-492.78, 1291.81, 6.263, 233.702, 233.82, 18);
picture(4617, 'Miller Street', [-504.75, 1263.71], [
  // Blue-grey board-and-batten cottage on the corner: street gable with a
  // white-framed pair and round louvre, porch at the left on slim posts over white piers.
  [325485344, {
    extra: { front: 6.263 }, parts: [P(-.4, 5.1, -5.2, 9, 3.6, 6.2, 'gable', 'v'), P(-5.1, -.4, -1, 6.2, 3.6, 5.9, 'gable', 'u', { annex: true }),
      P(-5.1, -.4, -5.2, -1, 3.9, 4.4, 'shed', 'u', { eaves: [3.9, 4.4] }), P(-.4, 4.7, -7.8, -5.2, 2.9, 3.5, 'shed', 'u', { eaves: [2.9, 3.5] })], // the lean-to and the flat rear room of 5766
    style: siding('#a6afb6', '#ae9f94', trim), fit: inside(P.raise(.4, '#e4e3dd', 'block')), entryWalk: P.walk(-2.8, 9.4),
    add: [porch(0, .455, 2.8, 'shed', 3, { roofRise: .8, colour: trim, postWidth: .16, postBase: { colour: '#e9e8e2', material: 'brick', width: .5, height: .75, toGrade: true }, railing: [0, .4], stepAt: .62 }), door(.33, '#59636c', .7), sash(.14, .85, null, .6, 1.5),
      pair(.74, 1.7, .75, 1.55), vent(.735, 4.7, 'front', .5, .5), { ...pair(.33, 1.6, 1.05, .9, 'back'), wallAt: [-494.32, 1299.59] }, { ...sash(.88, .7, null, .8, 1.5, 'back'), wallAt: [-488.92, 1296.88] }, ...[.17, .5, .76].map(u => sash(u, .75, null, .7, 1.6, 'right')), ...[.08, .25, .33, .42, .6, .68, .86].map(u => boards('right', u - .003, u + .003, 0, 3.2, '#7f8d99', 'panel', { out: .03 }))],
    planting: [bush(.6, .8, .5, '#8aa04c', .7), bush(.95, .7, .9, '#4c6a40', .7)],
  }],
], [
  // White gabled farmhouse behind the walnut trees.
  [247419610, { ...plain, wall: 'siding', wallColour: white, roofColour: '#98938f', trim, porch: 'stoop' }],
]);

P = lot(-518.21, 1300.03, 1.531, 233.96, 233.92, 11.75); Q = lot(-535, 1293.46, 6.26, 233.66, 233.56, 17.5);
picture(4618, 'Miller Street', [-504.75, 1263.71], [
  // Long brown-brick ranch on the corner under a mauve-grey standing-seam hip:
  // deep recessed entry, dark-framed windows, concrete parking pad.
  [596984980, {
    style: { ...redBrick('#8a6d61', { roofColour: '#b7afae', trim: '#6d5f58' }), roof: 'hip', roofMaterial: 'metal', metalPanelWidth: .42 }, fit: base(.15), driveway: P.drive(1.5, 5, 6),
    add: [sash(.06, .95, null, .85, 1.4), sash(.28, 1, null, .85, 1.4), boards('front', .44, .645, 0, 2.4, '#4a3b38', 'panel'), door(.5, '#59667a', .4), boards('front', .636, .645, 0, 2.4, '#b0917a', 'panel', { out: .1 }), three(.8, 1.7, .75, 1.6), pair(.955, 1.3, .75, 1.6), { ...sash(.25, 1.1, null, .95, 1.35, 'right') }, { ...sash(.77, .95, null, .95, 1.35, 'right') }],
    planting: [bush(.67, 1.8, 1.5, '#7b4a44', 1), bush(.74, 1.4, .8, '#5f7f35', .9), bush(.87, 1.6, .7, '#5f7f35', .9)],
  }],
  // White vinyl ranch next door, grey roof, brick-red shutters and a grey-green storm door.
  [20871540, {
    style: siding(white, '#a7a5a6', trim), fit: base(.35, '#b0aca3', 'block'), driveway: Q.drive(7.6, 1, 3.6),
    add: [{ ...sash(.165, .85, '#a05a48', .75, 1.35) }, { ...three(.5, 2.3, .75, 1.35), shutters: '#a05a48' }, door(.755, '#8d958f', .7), { ...sash(.89, .8, '#a05a48', 1.2, .9) }, stoop(.68, .97, 1.1, { concreteColour: '#a5776a' }), ...lights('left', [.3, .7], .85, .8, 1.3)],
    planting: [bush(.38, 1.3, 1.6, '#56707a', 1.1), bush(.55, 1.6, .7, '#5f7f35', .9)],
  }],
]);

P = lot(-526.34, 1246.42, 1.577, 234.917, 235.09, 18);
picture(4619, 'Miller Street', [-504.75, 1263.71], [], [
  // Weathered yellow house deep under the cedars, faded red-brown roof.
  [380749688, { ...plain, wall: 'siding', wallColour: '#ddd2b0', roofColour: '#93776f', trim, porch: 'stoop' }, { storeys: 1.5 }],
]);

picture(4614, 'Jackson Street', [-184.42, 1741.25], [], [
  // Pale grey-green cottage with crossed gables under the trees.
  [1041734245, { ...plain, wall: 'siding', wallColour: '#dfe3da', roofColour: '#b9b6b0', trim, porch: 'full', porchPosts: trim }],
]);

// ================================================= Webster Street at Dickinson

P = lot(-333.33, 1620.56, 3.14, 234.21, 234.25, 20.75); Q = lot(-351.38, 1619.13, 3.14, 234.28, 234.33, 22);
picture(4629, 'Webster Street', [-354.43, 1645.27], [
  // White cottage: a very wide low porch gable on slim posts, black iron rail, grey block base with a clipped hedge; drive down the left side.
  [627474011, {
    parts: [P(-5.6, 5.6, -4.5, 2.1, 3.7, 5.5, 'gable', 'u')],
    style: siding(white, '#8d9095', trim), fit: inside(P.raise(.65, '#8b9396', 'block')), driveway: P.drive(-8.4, -3, 3), entryWalk: P.walk(4.4, 5.6),
    add: [porch(.2, 1, 2.4, 'gable', 3, { roofRise: .8, gableSiding: true, postWidth: .15, colour: trim, railing: [.02, .66], railPattern: 'open', stepAt: .83, concreteColour: '#8b9396' }),
      sash(.29, .9, null, .75, 1.35), door(.5, white, .8), sash(.7, .8, null, .75, 1.35), ...lights('left', [.2, .55, .85], .75, .8, 1.3), lamp(.42), lamp(.58)],
    planting: [.33, .45, .57, .69].map(u => bush(u, 1.5, 1.1, '#2f4a24', 3)),
  }],
  // White pyramid-roofed cottage: hipped porch across the front, white balusters over a boarded grey-blue base, navy shutters, wide wooden steps at the right.
  [363289426, {
    parts: [Q(-5.7, 5.7, -9.8, 7.5, 3.4, 7.1, 'hip', 'v')],
    style: siding('#ebe9e1', '#7b7c80', trim), fit: inside(Q.raise(.75, '#93a0a5', 'block')), entryWalk: Q.walk(4.2, 12.4, 1.3),
    add: [porch(0, 1, 2.3, 'shed', 4, { hipped: true, roofRise: .45, colour: trim, postWidth: .16, railing: true, stepAt: .84, treadWidth: 1.7, stepRails: true, skirt: 'boards', skirtColour: '#9aa6aa', deckColour: '#8d999d' }),
      { ...sash(.25, 1.15, '#232c4b', .6, 1.5) }, door(.52, '#2b2c30', .9), { ...sash(.79, 1.05, '#232c4b', .6, 1.5) }, sash(.7, .8, null, .8, 1.3, 'right'), sash(.3, .8, null, .8, 1.3, 'right')],
    planting: [bush(.1, 2.6, 1.7, '#4a6630', 3.2), bush(.6, 1.2, .9, '#5f7f35', 3)],
  }],
]);

P = lot(-332.1, 1664.33, 6.281, 232.71, 232.28, 16.5);
picture(4630, 'Webster Street', [-354.43, 1645.27], [
  // Long white cottage with slate-blue shutters down the side, black porch posts at the front behind a big clipped shrub.
  [136048458, {
    parts: [P(-5.8, 6.2, -6, 6, 3.5, 5.9, 'hip', 'v')],
    style: siding(white, '#9b9d9f', trim), fit: P.raise(.7, '#a7a196', 'block'), entryWalk: P.walk(-2.5, 7.6),
    add: [porch(.12, .46, 1.5, 'shed', 2, { roofRise: .4, colour: '#2e3033', trim, postWidth: .1, railing: [0, .5], railPattern: 'open', stepAt: .7 }), sash(.06, 1, null, .8, 1.3), sash(.22, .9, null, .8, 1.3), door(.35, white, .7), sash(.56, 1, '#5e6c78', .8, 1.3), sash(.84, 1, '#5e6c78', .8, 1.3),
      ...[.24, .5, .71].map(u => sash(u, .85, '#5e6c78', .8, 1.45, 'right'))],
    planting: [bush(.7, 3.4, 2.4, '#3a5a2a', 2.2), bush(.52, 1.8, 1.3, '#4a6630', 1.6)],
  }],
]);

P = lot(-369.93, 1666.79, 6.281, 232.627, 232.58, 18.75);
picture(4631, 'Webster Street', [-354.43, 1645.27], [
  // Blue-grey lap-sided bungalow: broad side gable with a louvre, white-railed porch on white brick piers with rose caps, long blue-grey steps at the right.
  [322292766, {
    parts: [P(-5.4, 5.4, -8.6, 6.3, 3.5, 6.1, 'hip', 'v'), P(-5.4, .4, -1.7, 6.3, 3.5, 5.6, 'gable', 'u')],
    style: siding('#a7b1bb', '#807f80', trim), fit: inside(P.raise(.65, '#d9d8d3', 'block')), entryWalk: P.walk(3.9, 11.6),
    add: [sash(.12, 1.25, null, .7, 1.45), porch(.25, 1, 2.2, 'shed', 3, { roofRise: .45, colour: trim, postWidth: .3, railing: true, stepAt: .82, treadWidth: 1.7, stepRails: true, postBase: { colour: '#dcd5cf', material: 'brick', width: .75, height: .95, toGrade: true }, concreteColour: '#8b9cab' }),
      sash(.4, 1, null, .7, 1.45), door(.6, white, .7), sash(.82, 1, null, .7, 1.45), sash(.157, .85, null, .85, 1.4, 'left'), sash(.36, .75, null, 1.25, 1, 'left'), pair(.537, 1.7, .8, 1.5, 'left'), sash(.771, 1.05, null, .8, 1.5, 'left'), vent(.64, 3.85, 'left', .35, .6), drain(.02)],
    planting: [bush(.1, 2.6, .9, '#5a7a33', 1.1), bush(.35, 2.8, 1, '#4a6630', 3), shrub(.8, .9, 1.3, 'left', '#3a5a34', .7), shrub(.3, 1.4, .8, 'left', '#5a7a33', .9), shrub(.58, 1, .7, 'left', '#5a7a33', .7)],
  }],
]);

P = lot(-370.61, 1621.81, 3.14, 234.19, 234.09, 19.5);
picture(4632, 'Webster Street', [-354.43, 1645.27], [
  // Cream clapboard Craftsman, brown-red shingles and deep white eaves: porch gable with a big bracket, red-brick piers and brown rail, attic pair, long shed dormer on the side.
  [33957598, {
    storeys: 1.5, parts: [P(-4.9, 4.9, -1.8, 8.5, 3.85, 7.3, 'gable', 'v'), P(-4.9, 4.9, -8.6, -1.8, 3.6, 5, 'gable', 'u')],
    style: siding('#e9dcb9', '#7e5f57', trim), fit: P.raise(.95, '#b9b2a4', 'block'), entryWalk: P.walk(.6, 12.4, 1.2),
    add: [porch(.29, .97, 2.5, 'gable', 2, { roofRise: 1.05, gableSiding: true, gableColour: '#e9dcb9', colour: trim, balusterColour: '#7b3f31', trim, postWidth: .42, postColour: '#e9dcb9', railing: [.42, 1], stepAt: .22, treadWidth: 1.6, stepRails: true, concreteColour: '#7d8287', postBase: { colour: '#8d4636', material: 'brick', width: .62, height: .95, toGrade: true } }),
      porch(0, .29, 2.5, 'flat', 1, { postAt: 0, colour: '#7b3f31', trim, postWidth: .42, postColour: '#e9dcb9', railing: [.1, 1], concreteColour: '#7d8287', postBase: { colour: '#8d4636', material: 'brick', width: .62, height: .95, toGrade: true } }),
      pair(.3, 1.6, .7, 1.5), door(.53, '#5a3a2c', .4), pair(.77, 1.6, .7, 1.5), { ...framed(pair(.5, 1.7, 3.75, 1.05), '#ece8dc'), gable: true },
      ...[[.064, .6, .75], [.145, .55, .75], [.36, .55, 1.15], [.466, .55, 1.4]].map(([u, w, h]) => sash(u, w, null, 2.65 - h, h, 'right')), sash(.28, 1.15, null, 1.1, 1.6, 'right'),
      { kind: 'dormer', face: 'right', pos: P.world(3.5, 4.6), style: 'shed', w: 3.6, wallHeight: 1.05, rise: .45, layout: 'triple-vertical', windowHeight: .75 }],
    planting: [bush(.62, 1.7, 1.2, '#33552a', 3.4), bush(.8, 1.7, 1.2, '#33552a', 3.4), bush(.12, .9, 2.1, '#2f4a24', 3.2), bush(.98, 1.8, 1.5, '#6a4038', 2), shrub(.2, 2.6, 1.3, 'right', '#3f5c2c', 1.2), shrub(.33, 2, 1.6, 'right', '#3a5a2a', 1.4)],
  }],
]);

// ================================================= Sunset Avenue at Webster

P = lot(-1070.64, 1614.45, -1.583, 226.427, 226.52, 19.25); Q = lot(-1061.37, 1623.55, -1.611, 225.383, 225.65, 28.25); A = lot(-1069.54, 1639.1, 3.087, 225.266, 225.37, 16);
picture(4634, 'Sunset Avenue', [-1092.24, 1616.4], [
  // Taupe lap-sided ranch with a front gable, broad white casings and a low brick-edged flower bed under the windows.
  [1566973115, {
    parts: [P(-6.4, 6.6, -4.4, 3.9, 2.9, 4.6, 'gable', 'u'), P(.2, 6.6, -.5, 4.35, 2.9, 4.4, 'gable', 'v')],
    style: siding('#91867b', '#8c7871', trim), fit: base(.3, '#8f877c', 'block'),
    add: [sash(.08, .9, null, 1.15, 1.2), pair(.315, 1.45, 1.15, 1.2), pair(.63, 1.7, .65, 1.75), door(.83, white, .7), sash(.94, .8, null, 1, 1.3), stoop(.78, .9, 1.1), ...lights('left', [.3, .7], .85, 1.1, 1.2)],
    planting: [...[.05, .17, .26, .37, .45].map((u, i) => bush(u, .9, i % 2 ? .5 : .7, i % 2 ? '#5b6b3a' : '#3f5c2c', .8)), bush(.57, 1, .6, '#4a6630', .8), bush(.7, 1, .7, '#5b6b3a', .8)],
  }, 4633],
  // Its garage at the end of the drive, same taupe siding, white door.
  [1558822000, {
    kind: 'garage', from: 'house', parts: [Q(-3.3, 3.3, -5.2, 5.2, 2.7, 4.4, 'gable', 'v')], style: siding('#91867b', '#8c7871', trim), fit: base(.1), driveway: Q.drive(3.5, 5.3, 4.4),
    add: [overhead(.64, 2.9, 2.1), man(.15)],
  }],
  // Cream ranch with a mauve-brown hipped roof, end-on to Sunset: triple window over a planter shelf, long wall of dark sashes, garage wing at the right.
  [1512282869, {
    style: siding('#e6e0cb', '#8d7a77', trim), fit: base(.35, '#dcd7c6', 'block'),
    add: [...[.567, .71].map(u => sash(u, .8, null, .95, 1.35, 'back')), pair(.44, 1.4, .95, 1.35, 'back'), sash(.852, .9, null, 1.35, .9, 'back'), framed(three(.18, 3.6, 1.15, 1.15, 'left'), '#d9d3c4'), { ...overhead(.92, 1.9, 2, 'left'), wallAt: A.world(-9, 4.6) },
      sash(.2, .9, null, .9, 1.3), door(.53, white, .7), sash(.88, 1.1, null, .9, 1.3), ...lights('right', [.3, .7])],
    planting: [shrub(.9, 1.7, 1.6, 'back', '#4a5c30', 1.1), shrub(.18, 1.2, .8, 'left', '#2f3f24', 1), shrub(.27, 1.2, .8, 'left', '#2f3f24', 1), shrub(.36, 1.2, .9, 'left', '#2f3f24', 1)],
  }],
]);
picture(4633, 'Sunset Avenue', [-1092.24, 1616.4], [], [
  // Cream ranch seen from behind: red-brown roof, timber deck.
  [1572185838, { ...plain, wall: 'siding', wallColour: '#e4e1d4', roofColour: '#8f5a51', trim }],
]);

P = lot(-1116.44, 1642.43, 3.111, 226.56, 226.58, 14.75); Q = lot(-1117.12, 1626.85, 1.53, 226.97, 227.11, 21.75);
picture(4635, 'Sunset Avenue', [-1092.24, 1616.4], [
  // White cottage facing Sunset: gabled entry porch at the left, two wide windows, garage door with four small lights, brick chimney.
  [1638859513, {
    style: siding(white, '#8f8f94', trim, { details: ['garage-windows'] }), fit: P.raise(.3, '#d9d8d2', 'block'),
    add: [{ ...porch(.1, .42, 1.1, 'gable', 2, { roofRise: .8, gableSiding: true, colour: trim, postWidth: .13 }), face: 'right' }, sash(.2, 1.2, null, .85, 1.3, 'right'), door(.35, white, .7, 'right'), sash(.615, 1.35, null, .95, 1.3, 'right'), overhead(.825, 2.5, 2.05, 'right'),
      ...lights('front', [.65, .88]), sash(.2, .9), ...lights('left', [.3]), stack(P.world(3, 1.5), 226.56, 4.9, '#8a4f3e', .5, .5)],
    planting: [shrub(.27, 3.4, .8, 'right', '#33552a', 1.8)],
  }],
  // Butter-yellow ranch, near-black roof: recessed picture window over an oxblood panel, pale blue door, one red-brown shutter, white garage door and cracked concrete drive.
  [1711439163, {
    parts: [Q(-6.6, 6.5, -5.8, 5.6, 2.95, 4.5, 'gable', 'u')],
    style: siding('#e9d9a4', '#4c4e56', trim), fit: base(.25), driveway: Q.drive(3.9, 5.5, 3.4),
    add: [sash(.105, .75, null, 1.25, 1.35), boards('front', .14, .16, 1.2, 2.65, '#8d4a3c', 'panel'), door(.28, '#b4ccd1', .8), boards('front', .4, .455, 0, 2.55, '#c4b68b', 'siding'), boards('front', .455, .655, 0, 1.2, '#7a2f2c', 'panel', { vertical: true }), boards('front', .455, .655, 1.2, 2.55, '#8f4a40', 'panel'), framed(three(.56, 2.1, 1.3, 1.15), '#d9d8d2'), overhead(.808, 2.45, 2.1), sash(.35, .8, null, 1, 1.2, 'right')],
    planting: [bush(.1, 2.6, 1.2, '#4b3a36', 1.3), bush(.25, 2.4, 1, '#5a4a3a', 1.4)],
  }],
]);
picture(4636, 'Sunset Avenue', [-1092.24, 1616.4], [], [
  // Pale yellow house behind a clipped hedge, rose-brown roof, screened porch.
  [1550234771, { ...plain, wall: 'siding', wallColour: '#ece2bd', roofColour: '#93695f', trim, porch: 'recessed', shutters: null }],
  // Cream house with a mottled stone garage end, rust-brown hipped roof, white porch posts.
  [1645088544, { ...plain, wall: 'siding', wallColour: '#e8e0c9', roofColour: '#a5705c', trim, porch: 'full', porchPosts: trim }],
]);

// ================================================= Peacher Street at Webster

P = lot(-1156.91, 1732.36, -1.523, 225.887, 225.92, 21.5);
picture(4637, 'Peacher Street', [-1183.02, 1741.07], [
  // White lap-sided house, russet shingles: gabled room with a wood-framed triple window, garage and porch door set back at the left, railway-tie bed in front.
  [1556201830, {
    parts: [P(-2.6, 7.8, -8.3, 6.9, 3, 5.6, 'hip', 'u'), P(-2, 3.6, 2, 8.2, 2.94, 4.3, 'gable', 'v'), P(-7.7, -2.6, -1.4, 5.4, 2.9, 4, 'gable', 'u')],
    style: siding(white, '#a0685a', trim), fit: inside(base(.4, '#d8d6cf', 'block')), driveway: P.drive(-5.6, 5.4, 4.4),
    add: [overhead(.115, 2.5, 2, 'front', '#e4e3de', { sill: -.3 }), door(.292, white, .5), framed(three(.555, 3.2, .95, 1.55), '#b79a86'), framed(sash(.86, .85, null, .95, 1.45), '#b79a86'), ...lights('right', [.25, .7], .9, .9, 1.35),
      { kind: 'site-wall', poly: [[-1.6, 9.6], [7.4, 9.6], [7.4, 9.85], [-1.6, 9.85]].map(p => P.world(...p)), height: .3, colour: '#6b5143', material: 'wood', nearOnly: true }],
    planting: [bush(.88, 2.4, 1.8, '#5f7f35', 3.6), bush(.96, 2.4, 2.3, '#5f7f35', 2.6)],
  }, 4606],
], [
  // Blue-grey cottage behind the oak, pale grey shingles, white casings.
  [1718810795, { ...plain, wall: 'siding', wallColour: '#8595a7', roofColour: '#a3a5a9', trim, porch: 'stoop' }],
]);

P = lot(-1160.07, 1750.45, -1.523, 225.17, 225.27, 19.25); Q = lot(-1163.78, 1764.19, -1.456, 224.976, 225.01, 16.75);
picture(4638, 'Peacher Street', [-1183.02, 1741.07], [
  // Bright white ranch, grey shingles: a wide front gable with triple window and octagonal louvre, dark glass door in the corner, garage at the left, broad white concrete drive.
  [1560302293, {
    parts: [P(-6.6, 6.6, -5.7, 3.9, 2.9, 4.9, 'gable', 'u'), P(.2, 6.6, -1, 5.7, 2.84, 5, 'gable', 'v')],
    style: siding('#f3f3ef', '#94959a', trim, { details: ['garage-windows'] }), fit: inside(base(.25)), driveway: P.drive(-3.4, 3.9, 6),
    add: [overhead(.125, 2.6, 2.05), door(.31, '#3a3436', .25), porch(.27, .5, 1.7, 'none', 0, { concreteColour: '#a86a55' }), three(.655, 2.8, .85, 1.45), sash(.89, .75, null, .9, 1.35), vent(.755, 3.9, 'front', .5, .5, '#dfe0dd'), lamp(.255), ...lights('left', [.6]), stack(P.world(-2.6, -.3), 225.17, 5.6, '#e9e8e4', .4, .4, 'block')],
    planting: [bush(.58, 1.1, .9, '#5f7f35', .9), bush(.7, .9, .6, '#8aa04c', .9)],
  }],
  // Long white garage next door, grey-brown hipped roof, blank lap-sided flank.
  [1646743698, {
    kind: 'garage', from: 'house', style: siding(white, '#827873', trim), fit: base(.12), driveway: Q.gravel(-.2, 7.4, 3.4),
    add: [overhead(.4, 2.6, 2.05), man(.88)],
  }],
]);

P = lot(-1207.3, 1751.07, 1.618, 227.18, 227.2, 21.5);
picture(4639, 'Peacher Street', [-1183.02, 1741.07], [
  // White ranch, tan shingles, navy shutters: picture window and door at the left, clipped hedge, lower garage wing at the right with a row of lights, long concrete drive.
  [1505032818, {
    parts: [P(-7.2, 3.35, -3.6, 3.6, 3, 4.75, 'gable', 'u'), P(3.35, 7.2, -3.6, 3.3, 2.85, 4.5, 'gable', 'u')],
    style: siding(white, '#a4958d', trim, { details: ['garage-windows'] }), fit: P.raise(.45, '#cfccc3', 'block'), driveway: P.drive(5.3, 3.4, 3.4),
    add: [glass('front', .075, 1.5, .55, 1.65, '#ecebe6', [2, 1]), sash(.175, .7, null, .9, 1.25), door(.255, '#dfe5de', .8), sash(.443, .85, '#39455a', 1.05, 1.2), sash(.633, .85, '#39455a', 1.2, 1), overhead(.86, 2.5, 2.05, 'front', '#f1f0eb', { sill: -.35 }), stoop(.21, .3, 1.2),
      ...lights('right', [.5]), ...lights('left', [.35, .7]), stack(P.world(.4, .2), 227.18, 5.5, '#4a4548', .5, .4)],
    planting: [bush(.09, 2.2, .7, '#3a4a2c', .9), ...[.37, .48, .59, .68].map(u => bush(u, 1.9, .85, '#33472a', .9))],
  }],
]);

P = lot(-1206.82, 1727.16, 1.618, 227.68, 227.7, 22.25);
picture(4640, 'Peacher Street', [-1183.02, 1741.07], [
  // Red-brown brick ranch, taupe hipped roof: white triple window, glazed entry in a shadowed recess, garage door with a row of lights at the right.
  [1753624520, {
    parts: [P(-8.2, 8.4, -4.5, 4.5, 2.85, 4.4, 'hip', 'u'), P(1.2, 5, 1, 4.8, 2.85, 3.9, 'hip', 'v')],
    style: { ...redBrick('#8d6355', { roofColour: '#978982', trim }), roof: 'hip', details: ['garage-windows'] }, fit: P.raise(.4, '#875647', 'brick'), driveway: P.drive(6.6, 4.6, 3.2),
    add: [sash(.14, .9, null, .95, 1.35), three(.465, 2.45, .95, 1.35), boards('front', .6, .785, 0, 2.5, '#6e4538', 'brick'), door(.635, '#e6e9e4', .15), sash(.592, .3, null, .15, 1.85), overhead(.875, 2.6, 2.05, 'front', '#f1f0eb', { sill: -.3 }), stoop(.6, .785, .7), drain(.02), ...lights('left', [.3, .7])],
    planting: [bush(.02, 2.4, 2.2, '#5f7f35', .8)],
  }],
]);

// ================================================= Hillcrest Street

P = lot(-1054.33, 2121.31, -1.586, 225.115, 225.26, 20.25);
picture(4641, 'Hillcrest Street', [-1079.12, 2124.07], [
  // Greige vinyl ranch, mottled grey shingles, cedar plank shutters round dark windows: low front gable, white door up steps, lower garage wing at the left, flower beds.
  [1562146929, {
    parts: sections(3.1264, 225.76, [-1057.14, 2123.06, 12, 8.4, 2.6, 4.15], [-1057.25, 2115.42, 3.7, 8.4, 2.3, 3.5], [-1058.78, 2125.49, 6, 5.35, 2.6, 3.75, 'gable', 'd'], [-1050.68, 2119.97, 7, 7, 2.4, 3.1, 'gable', 'd']),
    style: siding('#dedcd3', '#929197', trim), fit: P.raise(.5, '#b7b2a7', 'block'), driveway: P.drive(-6, 7, 3.4), entryWalk: P.walk(.8, 8.3),
    add: [overhead(.12, 2.6, 2.05, 'front', '#f1f0eb', { sill: -.35 }), { ...framed(glass('front', .37, 2.3, .55, 1.75, '#2b2b2e', [3, 1]), '#2b2b2e'), shutters: '#b06a3c' }, door(.55, white, .95), { ...framed(sash(.665, .85, '#b06a3c', .85, 1.25), '#2b2b2e') }, { ...framed(sash(.9, .85, '#b06a3c', .85, 1.25), '#2b2b2e') },
      stoop(.49, .61, 1.2, { railing: [0, .12], colour: trim, concreteColour: '#8f8a80' }), lamp(.51), ...lights('right', [.3, .7]), stack(P.world(3.2, 1.5), 225.115, 5.7, '#e9e8e4', .6, .5, 'block')],
    planting: [bush(.26, 1.6, 1.3, '#6f9038', 1), ...[.64, .71, .78, .85, .93].map((u, i) => bush(u, .8, i % 2 ? .4 : .55, i % 2 ? '#8f6a52' : '#5f7f35', 1.2))],
  }, 4642],
]);

P = lot(-1056.47, 2139.44, -1.549, 225.696, 225.77, 18.5); Q = lot(-1055.16, 2157.32, -1.583, 225.991, 226.13, 19.75);
picture(4642, 'Hillcrest Street', [-1079.12, 2124.07], [
  // White ranch, pale grey hipped roof: garage thrust forward at the left, a wall of four tall lights, brick wainscot and tan porch slab, buff brick chimney.
  [1694204597, {
    parts: [P(-8.3, 8.3, -5.3, 4.1, 2.85, 4.7, 'hip', 'u'), P(-8.3, -3.8, -.5, 5.35, 2.85, 4.3, 'hip', 'v')],
    style: siding('#f1f1ed', '#b1afac', trim), fit: inside(base(.35, '#c2ab88', 'block')), driveway: P.drive(-6, 5.4, 3.8), entryWalk: undefined,
    add: [overhead(.13, 2.6, 2.05, 'front', '#f1f0eb', { sill: -.25 }), { ...glass('front', .37, 3, .65, 1.75, '#ecebe6', [4, 1]) }, wainscot('front', .5, 1, .75, '#a5644f'), door(.565, white, .95), sash(.66, .85, null, 1.05, 1), pair(.86, 1.7, .85, 1.4), porch(.28, .72, 1.4, 'none', 0, { concreteColour: '#d3bd97' }),
      boards('front', .28, .46, 0, .55, '#a5644f', 'brick'), ...lights('left', [.18], .8, .9, 1.3), stack(P.world(.6, 0), 225.696, 5.4, '#c0a27a', .7, .5)],
    planting: [bush(.76, .9, .7, '#5f7f35', .9), bush(.84, .8, .6, '#5f7f35', .9), bush(.94, 1, .8, '#5f7f35', .9)],
  }],
  // Slate-blue ranch, russet hipped roof, white garage front at the left and a brick chimney; the right half is behind maples.
  [1526073288, {
    style: siding('#8d9ca2', '#97685a', trim), fit: base(.3), driveway: Q.drive(-5.6, 6.2, 3.4),
    add: [boards('front', 0, .28, 0, 2.7, '#efefeb', 'siding'), overhead(.14, 2.4, 2.05), door(.42, white, .5), pair(.62, 1.8, .8, 1.45), sash(.85, .9, null, .8, 1.35), ...lights('left', [.4], .8, .9, 1.2), stack(Q.world(-1.6, .4), 225.991, 5.3, '#8f4f3f', .6, .5)],
    planting: [...[.36, .48, .6].map(u => bush(u, 2.2, .9, '#4a6630', 1)), bush(.75, 2, 1.4, '#3f5c2c', 1.1)],
  }],
]);

P = lot(-1097.15, 2140.17, 1.593, 223.694, 223.77, 16);
picture(4643, 'Hillcrest Street', [-1079.12, 2124.07], [
  // Peach lap-sided ranch, warm grey hipped roof and brick chimney: open garage at the left, weathered deck rail with flower pots, white windows and door.
  [1559044016, {
    parts: [P(-8.8, 8.8, -4.9, 5, 3, 4.8, 'hip', 'u')],
    style: siding('#d6ab92', '#9b9693', trim), fit: base(.35, '#b79681', 'block'), driveway: P.drive(-5.8, 5.2, 4.6),
    add: [overhead(.15, 2.5, 2.05, 'front', '#3a3638', { openDepth: 5, sill: -.2 }), boards('front', .27, .37, 0, 2.55, '#a47862', 'siding'), three(.5, 2.5, .95, 1.4), door(.64, white, .8), sash(.755, 1, null, 1.1, 1.2), sash(.955, 1.1, null, .85, 1.5), sash(.11, 1, null, .85, 1.5, 'right'), sash(.75, .8, null, 1.3, .9, 'right'),
      porch(.43, .8, 1.9, 'none', 0, { colour: '#8d857c', deckColour: '#8d857c', railing: true, stepAt: .84 }), stack(P.world(-.9, 1.6), 223.694, 5.5, '#93503f', .9, .5),
      ...fences([[8.8, 1], [12, 1]].map(p => P.world(...p)), 1.6, '#8a7b69')],
    planting: [bush(.4, .8, .6, '#6b8440', 1), bush(.56, .9, .5, '#a0605c', 2.4), bush(.86, .9, .7, '#5f7f35', .9), bush(.98, 1.2, .8, '#4a6630', 1)],
  }],
]);

P = lot(-1097.44, 2121.55, 1.556, 223.13, 223.24, 16.5); Q = lot(-1097.78, 2103.48, 1.647, 222.312, 222.46, 16.75);
picture(4644, 'Hillcrest Street', [-1079.12, 2124.07], [
  // White ranch, tan shingles, black casings with cedar shutters: gabled garage at the left with a black door, long recessed porch, corner window at the right.
  [1728240324, {
    parts: [P(-7.6, 7.5, -4.6, 3.6, 2.95, 4.8, 'gable', 'u'), P(-7.6, -3.7, -1, 5.4, 2.9, 4.4, 'gable', 'v'), P(3, 7.5, -1, 4.55, 2.95, 4.65, 'gable', 'u')],
    style: siding(white, '#ab9b8e', trim, { details: ['garage-windows'] }), fit: inside(base(.2)), driveway: P.drive(-5.6, 5.4, 4.6),
    add: [overhead(.128, 2.7, 2.1, 'front', '#3b4046'), door(.305, '#e4e3dd', .25), boards('front', .345, .362, 1.3, 1.75, '#a9683c', 'panel'), { ...framed(three(.54, 2.5, .75, 1.45), '#2f3431'), shutters: '#a9683c' }, { ...framed(pair(.92, 1.4, .8, 1.45), '#2f3431'), shutters: '#a9683c' }, framed(sash(.12, .8, null, .8, 1.4, 'right'), '#2f3431'), sash(.7, .85, null, .9, 1.3, 'right'),
      porch(.265, .7, 1.1, 'main', 2, { surveyedSupports: true, colour: trim }), drain(.705)],
    planting: [bush(.86, 1.5, 1.6, '#5f8a2e', 1), bush(.76, .7, .35, '#a8503f', .7)],
  }, 4643],
  // Grey ranch, brown shingles: white garage door at the left, triple window, pale green storm door, stone veneer low on the projecting right-hand room.
  [1687075972, {
    parts: [Q(-8.3, 8.2, -4.7, 4, 3, 4.9, 'hip', 'u'), Q(3.2, 8.2, -1, 4.7, 3, 4.5, 'hip', 'v')],
    style: siding('#979a9c', '#93807a', trim), fit: inside(base(.25)), driveway: Q.drive(-1, 4.6, 4.4),
    add: [overhead(.105, 2.6, 2.05), three(.32, 2.6, .85, 1.35), door(.51, '#cfe0d8', .2), sash(.605, .85, null, 1.2, .95), pair(.855, 1.7, .85, 1.35), wainscot('front', .7, 1, .85, '#a9a59c', 'stone'), stoop(.46, .58, .9), ...lights('left', [.4])],
  }],
]);

// ================================================= Grandview Street

P = lot(-1265.86, 1742.58, -1.58, 229.201, 229.18, 19.25);
picture(4645, 'Grandview Street', [-1290.97, 1767.51], [
  // Greige lap-sided house, slate-blue shingles: small gabled entry with a dark door at the left, white window pair, maples in front.
  [1692075563, {
    parts: [P(-6.8, 6.8, -4, 4.4, 2.75, 5.1, 'hip', 'u'), P(-6.8, -3, .5, 6.1, 2.69, 4.2, 'gable', 'v'), P(-2.4, 2.6, -6.1, -4, 2.7, 3.5, 'hip', 'u')],
    style: siding('#b7b1a9', '#5a6070', trim), fit: inside(P.raise(.35, '#8f8b84', 'block')), driveway: P.gravel(-3.6, 6.4, 3.4),
    add: [door(.14, '#2c2e33', .5), stoop(.08, .2, 1), pair(.42, 1.7, .7, 1.5), sash(.72, .95, null, .8, 1.35), sash(.94, .85, null, .8, 1.35), ...lights('right', [.3, .55]), vent(.14, 3.1, 'front', .3, .4)],
    planting: [bush(.02, 1.3, .9, '#c8cf5a', 1)],
  }],
], [
  // Slate-blue house deep under the maples, white porch columns.
  [1613836991, { ...plain, wall: 'siding', wallColour: '#97a1aa', trim, porch: 'full', porchPosts: trim }],
]);

P = lot(-1267.02, 1762.27, -1.58, 228.635, 228.82, 18); Q = lot(-1265.32, 1785.35, -1.58, 227.729, 227.77, 19.5);
picture(4646, 'Grandview Street', [-1290.97, 1767.51], [
  // Sea-green ranch under a ribbed grey metal roof, white casings: wide three-light window, dark glazed door, lower garage end with a screened opening, cracked concrete drive.
  [1605846073, {
    parts: [P(-9.4, 5.2, -4.7, 4.7, 2.85, 4.6, 'gable', 'u'), P(5.2, 9.4, -4.7, 4.5, 2.7, 4.3, 'gable', 'u')],
    style: steelRoof(siding('#5b957f', '#a3a8b2', trim)), fit: base(.3, '#d4d5d0', 'block'), driveway: P.drive(7.2, 4.6, 4.6),
    add: [sash(.07, .8, null, .95, 1.35), sash(.235, .8, null, 1.3, .9), glass('front', .48, 3.1, .85, 1.45, trim, [3, 1]), door(.715, '#33353a', .2), boards('front', .655, .672, .7, 2, '#e9e8e2', 'panel'), overhead(.89, 2.8, 2.15, 'front', '#4a4643', { panels: [1, 1] }), stoop(.67, .76, .9), ...lights('right', [.5])],
    planting: [bush(.17, 1, .6, '#6b8440', .8), bush(.36, .9, .5, '#6b8440', .8)],
  }, 4645],
  // Grey-green ranch, weathered grey shingles: garage set back at the left, charcoal-shuttered triple window, small porch with a flag on the rail, gabled end room.
  [1558589046, {
    parts: [Q(-7.9, -3.6, -5.1, 3.4, 2.6, 3.9, 'gable', 'u'), Q(-3.6, 8, -5.1, 4.9, 2.75, 4.7, 'gable', 'u')],
    style: siding('#a9b6b4', '#a09f98', trim), fit: inside(Q.raise(.4, '#9aa29f', 'block')), driveway: Q.drive(-4.4, 3.6, 5),
    add: [overhead(.12, 2.6, 2.05, 'front', '#f1f0eb', { sill: -.25 }), { ...triple(.4, 2.5, .8, 1.45), shutters: '#6b7070' }, door(.605, white, .85), { ...sash(.775, .85, '#6b7070', .95, 1.25) }, sash(.88, .85, null, .95, 1.25), peak(.69, 1, 1, .4), porch(.53, .69, 1.2, 'none', 0, { colour: '#5d6262', railing: [0, .4], stepAt: .7 }),
      { ...sash(.91, .6, null, .85, 1.35, 'left'), wallAt: Q.world(-3.6, 4.2) }, sash(.35, .7, null, 1.1, 1, 'left'), ...lights('right', [.3, .7]),
      ...Array.from({ length: 7 }, (_, i) => boards('front', .72, .83, .06 + i * .11, .17 + i * .11, i % 2 ? '#eeeae4' : '#b0444a', 'panel', { out: .12 })), boards('front', .72, .765, .45, .83, '#34466f', 'panel', { out: .14 })],
    planting: [bush(.33, 1, .7, '#6b8440', .9), bush(.52, 1.2, .8, '#6b8440', .9), bush(.95, .8, .5, '#5f7f35', .8)],
  }],
]);

P = lot(-1315.99, 1782.3, 1.562, 227.889, 227.67, 23.75);
picture(4647, 'Grandview Street', [-1290.97, 1767.51], [
  // Barn-red house, rose-brown shingles, white shutters: broad gabled wing forward at the right, garage and white-railed ramp in the corner, brick chimney.
  [1707600843, {
    parts: [P(-8.9, 8.8, -4.2, 4.2, 3.3, 4.6, 'hip', 'u'), P(-.5, 8.9, -4, 8.1, 3.24, 5.2, 'gable', 'v'), P(1.3, 6.7, -8, -4.1, 3.2, 3.35, 'flat', 'u')],
    style: siding('#83403a', '#ad9288', trim), fit: inside(P.raise(.4, '#6f3531', 'block')), driveway: P.drive(-5.3, 4.3, 3.6),
    add: [overhead(.2, 2.5, 2.05, 'front', '#ecebe6', { sill: -.25 }), door(.42, white, .7), { ...sash(.61, 1.1, white, 1.05, 1.1) }, { ...pair(.85, 1.6, 1.05, 1.1), shutters: white }, porch(.31, .47, 1.7, 'none', 0, { colour: trim, railing: [0, 1], deckColour: '#a9a69e' }),
      sash(.07, .7, null, 1.1, 1.15, 'right'), pair(.175, 1.6, 1.1, 1.15, 'right'), sash(.33, .7, null, 1.1, 1.15, 'right'), stack(P.world(5, .5), 227.889, 6, '#6e4a42', .7, .6)],
    planting: [bush(.8, 1.6, .9, '#4a4a35', .9), bush(.93, .9, .8, '#4a6630', .8)],
  }],
]);

P = lot(-1313.32, 1760.22, 1.562, 228.7, 228.85, 21); Q = lot(-1310.82, 1735.08, 1.562, 229.003, 229.41, 18.25);
picture(4648, 'Grandview Street', [-1290.97, 1767.51], [
  // Long white shake ranch, salmon hipped roof, fretted brown shutters: big clipped hedge, three-light window, blue-grey door and a white double garage at the right.
  [1568149572, {
    parts: [P(-9.8, 9.8, -5.1, 4.3, 3, 5, 'hip', 'u'), P(3.2, 9.8, -2, 5.15, 2.94, 4.7, 'hip', 'v')],
    style: siding('#ebeae2', '#bb867b', trim), fit: inside(P.raise(.45, '#dcdedd', 'block')), driveway: P.drive(6.6, 5.2, 5.6),
    add: [sash(.085, .95, '#5d463f', .95, 1.25), sash(.235, .95, '#5d463f', .95, 1.25), glass('front', .372, .8, 1.35, .85, trim, [1, 1]), glass('front', .52, 3.2, .7, 1.55, '#e2e4de', [3, 1]), boards('front', .428, .436, .8, 2.3, '#5d463f', 'panel'), door(.632, '#6f8288', .45), overhead(.835, 4.8, 2.1, 'front', '#f1f0eb', { sill: -.3 }), stoop(.6, .66, .8), ...lights('left', [.3, .7], .85, .95, 1.25)],
    planting: [...[.2, .265, .33, .395, .455].map(u => bush(u, 2.1, 1.75, '#33552a', 1.5)), bush(.98, 1.4, 1.6, '#5a5a3a', .8), bush(.69, .5, .5, '#a0605c', .6)],
  }],
  // Red-brown brick ranch, pale grey hipped roof: high strip window, a wall of four white-framed lights, deep porch recess beside the forward brick wing.
  [1567171738, {
    parts: [Q(-8.7, 8.7, -5.7, 4, 2.9, 4.9, 'hip', 'u'), Q(3.7, 8.7, -2, 5.8, 2.84, 4.4, 'hip', 'v')],
    style: { ...redBrick('#8f6051', { roofColour: '#b7b4ad', trim }), roof: 'hip' }, fit: inside(Q.raise(.2, '#7d5346', 'brick')), driveway: Q.gravel(-3, 4.6, 3),
    add: [glass('front', .15, 2.6, 1.45, .75, '#e9e8e2', [3, 1]), door(.3, '#e4e6e0', .25), glass('front', .45, 3, .75, 1.4, '#ecebe6', [4, 1]), boards('front', .56, .7, 0, 2.5, '#6a463b', 'brick'), door(.64, white, .6), sash(.85, .9, null, 1, 1.2)],
    planting: [...[.06, .16, .27, .38, .48].map(u => bush(u, 2, 1, '#4a6630', 1)), bush(.75, 1.7, 1.6, '#7d9a34', 1.2)],
  }],
]);

// ================================================= Rosewood Lane

P = lot(-805.33, 2036.78, 3.146, 232.375, 232.46, 23.5);
picture(4649, 'Rosewood Lane', [-816.23, 2062.35], [
  // Pale blue-grey ranch, grey shingles: white double garage at the left, raised porch with white newels and red flower boxes, dark-shuttered windows behind a big maple.
  [553237192, {
    parts: [P(-11.4, -5.7, -2, 7.6, 2.75, 4.3, 'gable', 'u'), P(-5.7, 11.4, -2.2, 6.6, 3.1, 4.9, 'gable', 'u'), P(2.4, 11.3, -7.7, -2.2, 3, 4.6, 'gable', 'v')],
    style: siding('#c9d0d6', '#a7a8a8', trim), fit: inside(P.raise(.6, '#a9a69e', 'block')), driveway: P.drive(-8.4, 7.6, 5.8),
    add: [overhead(.125, 4.7, 2.1, 'front', '#efeee9', { sill: -.5 }), sash(.285, .85, null, .85, 1.25), door(.355, '#4a3f3c', .3), { ...triple(.455, 2.3, .75, 1.4), shutters: '#454b58' }, { ...pair(.615, 1.5, .75, 1.4), shutters: '#454b58' }, sash(.82, .95, '#454b58', .75, 1.35),
      porch(.255, .45, 1.8, 'none', 0, { colour: trim, railing: true, stepAt: .5, stepRails: true, concreteColour: '#a9a498' }), lamp(.32), ...[.28, .42].map(u => ({ kind: 'cladding', face: 'front', u0: u - .016, u1: u + .016, y0: .82, y1: .98, colour: '#a0483c', material: 'panel', out: 1.72 })), ...lights('right', [.3, .7]), vent(.66, 3, 'left', .4, .5)],
    planting: [bush(.48, 1.4, .6, '#6b8440', 1.2), bush(.86, 1.2, .8, '#4a6630', .9)],
  }],
], [
  // Orange-red brick ranch on the corner, grey hipped roof and tall brick chimney.
  [189236264, { ...plain, wall: 'brick', wallColour: '#a9664f', roofColour: '#a6a29d', trim, chimney: 'brick', windows: 'picture' }],
]);

P = lot(-804.7, 2084.11, 1.562, 231.759, 231.86, 39.25);
picture(4650, 'Rosewood Lane', [-816.23, 2062.35], [
  // Greige lap-sided ranch, grey hipped roof, navy shutters; it faces Rosewood with the garage forward at the left, white glazed door and a low timber rail.
  [960749326, {
    parts: [P(-5.8, 3.2, -7.8, 7.7, 3, 4.9, 'hip', 'v'), P(-1, 5.8, 2.9, 7.7, 2.94, 4.1, 'hip', 'u')],
    style: siding('#bcb4a7', '#787774', trim), fit: base(.3, '#b3ab9c', 'block'),
    driveway: { path: [P.world(6, 5.3), P.world(14, 5.3), P.world(20, 6.5)], widths: [3.4, 3.6, 4], material: 'concrete' },
    add: [overhead(.13, 2.4, 2.05, 'right', '#e9e6de'), { ...three(.52, 2.4, .85, 1.35, 'right'), shutters: '#44586e' }, door(.695, white, .5, 'right'), sash(.92, .9, '#44586e', .85, 1.35, 'right'), wainscot('right', .77, 1, .55, '#b7ab8f'), { ...porch(.33, .74, 1.5, 'none', 0, { colour: '#8d7c66', railing: [0, .82], railPattern: 'horizontal', stepAt: .88, concreteColour: '#aaa69c' }), face: 'right' },
      sash(.3, .9, null, .85, 1.3), sash(.7, .9, null, .85, 1.3), ...lights('back', [.3, .7]), ...lights('left', [.25, .5, .75])],
    planting: [shrub(.8, 2.1, 1.7, 'right', '#4a7030', 1.5), shrub(.95, 1.9, .8, 'right', '#5f7f35', 1.2)],
  }],
]);

P = lot(-829.66, 2087.61, 1.562, 231.579, 231.61, 30);
picture(4651, 'Rosewood Lane', [-816.23, 2062.35], [
  // Cream-white ranch along Rosewood, taupe shingles: lower garage wing with a door and slider at the left, dark triple window, iron storm door, brick chimney.
  [37280617, {
    parts: [P(-5.2, 4.7, 2.3, 9.9, 2.75, 4.2, 'gable', 'v'), P(-5.2, 5.3, -9.9, 2.3, 3, 4.9, 'gable', 'v')],
    style: siding('#ebe8dc', '#ac9d90', trim), fit: inside(P.raise(.3, '#a9a498', 'block')),
    driveway: { path: [P.world(5.4, 1.2), P.world(11, 1), P.world(17.5, .2)], widths: [6.5, 6, 5], material: 'asphalt' },
    add: [sash(.07, .8, null, .95, 1.2, 'right'), man(.2, 'right', '#e4e2da'), pair(.29, 1.5, 1.05, 1, 'right'), { ...framed(three(.47, 2.6, .65, 1.6, 'right'), '#e9e6dc') }, door(.625, '#e9e9e4', .2, 'right'), { ...pair(.85, 1.6, .85, 1.35, 'right'), shutters: '#5a5450' }, { ...porch(.38, .7, 1.2, 'none', 0, { concreteColour: '#b5a99c' }), face: 'right' },
      sash(.3, .9, null, .95, 1.2), sash(.7, .9, null, .95, 1.2), vent(.5, 3.5, 'front', .3, .5), ...lights('left', [.2, .5, .8]), ...lights('back', [.3, .7]), stack(P.world(.4, .4), 231.579, 5.9, '#8f5a49', .5, .5)],
    planting: [...[.76, .82, .88, .94].map(u => shrub(u, 1.2, .8, 'right', '#8fa63e', 1.2))],
  }],
], [
  // White house behind the oaks, pale roof.
  [834468955, { ...plain, wall: 'siding', wallColour: '#ecebe6', roofColour: '#bfc0c0', trim }],
]);

P = lot(-827.15, 2039.3, 3.146, 231.451, 231.39, 21);
picture(4652, 'Rosewood Lane', [-816.23, 2062.35], [
  // Cream vinyl ranch, very pale shingles, two front gables with scalloped peaks: recessed porch with a blue fan-light door and red bench, white garage door at the right.
  [655812821, {
    parts: [P(-7.8, 7.8, -5.2, 3.7, 3.05, 5, 'gable', 'u'), P(-7.8, -3.1, -1, 5.3, 2.99, 4.1, 'gable', 'v'), P(3.3, 7.8, -1, 5.3, 2.99, 4.2, 'gable', 'v')],
    style: siding('#e6e1ca', '#c9c8c3', trim), fit: inside(P.raise(.4, '#a9a498', 'block')), driveway: P.drive(5.5, 5.3, 3.4), entryWalk: undefined,
    add: [framed(pair(.15, 1.4, .95, 1.35), '#dfe0dc'), door(.49, '#456699', 1.2), three(.63, 2.1, .85, 1.35), overhead(.86, 2.6, 2.05, 'front', '#f1f0eb', { sill: -.2 }), porch(.305, .71, 1.5, 'none', 0, { concreteColour: '#b8ae9d', stepAt: .3 }),
      boards('front', .585, .685, .32, .42, '#a83a36', 'panel', { out: .55 }), boards('front', .585, .685, .55, .98, '#a83a36', 'panel', { out: .3 }), lamp(.535), ...lights('right', [.3, .7]), stack(P.world(3.6, -.8), 231.451, 5.7, '#7d7a76', .5, .4)],
    planting: [bush(.08, 1.1, .6, '#7d5a4a', 1), bush(.24, 1.8, .7, '#a9b84a', 1.1), bush(.72, .8, .5, '#6b8440', 2), bush(.97, 1.4, .8, '#a9b84a', 1.1), bush(.45, .8, .5, '#a0605c', 2), shrub(.2, 3, 2.4, 'right', '#4a7030', 1.6)],
  }],
]);

// ================================================= Bryan Street

P = lot(-996.77, 1218.87, 3.14, 233.648, 234.02, 19.75); Q = lot(-976.12, 1217.9, 3.273, 233.831, 234.11, 21.25);
picture(4653, 'Bryan Street', [-1002.7, 1240.15], [
  // Pale blue-grey vinyl ranch, silver shingles: big picture window, white door, red-brick planter wall, two beige garage doors in a slightly lower wing.
  [75593287, {
    parts: [P(-9.6, 3, -4.9, 4.9, 3.35, 5.2, 'gable', 'u'), P(3, 9.5, -4.9, 4.8, 3.25, 4.9, 'gable', 'u')],
    style: siding('#c8d0d6', '#c5c8cb', trim), fit: P.raise(.35, '#8d8a85', 'block'), driveway: P.drive(6, 4.9, 6), entryWalk: P.walk(-1.8, 6),
    add: [glass('front', .148, 3.1, .85, 1.5, '#ecebe6', [1, 1]), door(.41, white, .75), sash(.615, .85, null, 1.45, .95), wainscot('front', .465, .66, 1.3, '#a05a48'), overhead(.715, 1.9, 2.1, 'front', '#cdc4af', { sill: -.25 }), overhead(.885, 2.7, 2.1, 'front', '#cdc4af', { sill: -.25 }), porch(.3, .47, 1.6, 'none', 0, { concreteColour: '#c9b795', stepAt: .7 }), lamp(.36),
      ...lights('right', [.4]), ...lights('left', [.3, .7]), stack(P.world(-4.4, -.8), 233.648, 6.1, '#a05a48', 1.2, .6), { kind: 'site-wall', poly: [[-5.2, 6], [-3.9, 6], [-3.9, 6.8], [-5.2, 6.8]].map(p => P.world(...p)), height: .45, colour: '#9c5a4a', material: 'brick', nearOnly: true }],
    planting: [bush(.24, 1.1, 1.1, '#8aa04c', 1.5), bush(.5, 1.6, .4, '#5f7f35', .8)],
  }, 4656],
  // White lap-sided house, russet shingles: side gable, broad front gable over a cluttered porch recess, two sashes at the right.
  [74750724, {
    parts: [Q(-8.3, 8.7, -3, 4.9, 3.3, 4.8, 'gable', 'u'), Q(-8.2, 1.2, -1, 5.8, 3.24, 4.8, 'gable', 'v'), Q(-9, -2.2, -5.1, -3, 3.1, 3.7, 'hip', 'u')],
    style: siding(white, '#9a7468', trim), fit: inside(Q.raise(.35, '#c9c7c0', 'block')), driveway: Q.drive(5.4, 5, 3.2),
    add: [boards('front', .36, .55, 0, 2.55, '#b9bab8', 'panel'), door(.4, white, .7), sash(.47, 1, null, .75, 1.4), boards('front', .53, .542, 0, 2.6, '#6a4a42', 'panel', { out: .1 }), pair(.61, 1.3, .8, 1.4), sash(.75, .9, null, 1.05, 1.15), sash(.89, .85, null, .85, 1.4), vent(.62, 3.3, 'left', .45, .5, '#6d6f74'), sash(.8, .7, null, 1.2, 1, 'left'), sash(.3, .85, null, .9, 1.3, 'left')],
    planting: [bush(.13, 2, 2.4, '#8aa04c', 1.3), bush(.25, 2.5, 1.9, '#3f6630', 1.8)],
  }],
]);

P = lot(-996.54, 1264.53, 6.281, 235.107, 235.11, 19.25);
picture(4654, 'Bryan Street', [-1002.7, 1240.15], [
  // White ranch over a tan brick base, grey-green shingles: charcoal front gable with a white louvre, oval-light door, dark shutters, brick garage end, black iron rail.
  [71906595, {
    parts: [P(-7.2, 7.2, -6.2, 4.8, 3.1, 4.9, 'gable', 'u'), P(-7.2, -1.1, -1, 6.2, 3.04, 4.7, 'gable', 'v')],
    style: siding(white, '#929c98', trim, { wall2: { material: 'siding', colour: '#353841', where: 'gables' } }), fit: inside(P.raise(.45, '#9c7a6a', 'brick')), driveway: P.drive(5.5, 5, 4),
    add: [glass('front', .135, 2.7, 1, 1.45, trim, [2, 1]), door(.472, '#3b3f42', .55), { ...pair(.615, 1.6, 1.05, 1.15), shutters: '#383b42' }, boards('front', .735, 1, -.05, 2.75, '#b38f7a', 'brick'), overhead(.87, 2.9, 2.15, 'front', '#f1f0eb', { sill: -.35 }), wainscot('front', 0, .42, .65, '#8f7265'), wainscot('front', .5, .735, .85, '#ad8570'), vent(.21, 3.1, 'front', .6, .7),
      stoop(.43, .54, 1.5, { concreteColour: '#b5ad9d', colour: '#2b2b2d', railing: [0, .18] }), stack(P.world(.6, -1), 235.107, 5.6, '#8a6152', 1.3, .7), ...lights('right', [.4]), ...lights('left', [.3, .7])],
  }],
], [
  // Tan brick ranch behind the spreading redbud, light brown hipped roof, tall brick chimney.
  [70214660, { ...plain, wall: 'brick', wallColour: '#b08b70', roofColour: '#b28f79', trim, chimney: 'brick' }],
]);

P = lot(-1019.69, 1263.01, 6.281, 234.76, 234.99, 17.75);
picture(4655, 'Bryan Street', [-1002.7, 1240.15], [
  // Cream-white ranch, brown shingles, navy shutters: gabled garage at the left with ivy up its side, crimson door, triple window, broken concrete drive.
  [78720640, {
    parts: [P(-7.5, 7.5, -4.5, 3.9, 2.95, 4.7, 'gable', 'u'), P(-7.5, -3.4, -1, 4.6, 2.89, 4.3, 'gable', 'v')],
    style: siding('#eae7dc', '#958179', trim), fit: inside(P.raise(.3, '#a9a498', 'block')), driveway: P.drive(-5.6, 4.6, 3.4),
    add: [overhead(.12, 2.5, 2.05, 'front', '#f3f2ee', { sill: -.2 }), door(.31, '#a03238', 1.4), triple(.475, 2.4, .8, 1.4), sash(.725, .85, '#3b4358', 1.05, 1.05), sash(.875, .85, '#3b4358', .75, 1.35), porch(.275, .62, 1.3, 'none', 0, { concreteColour: '#a08a7a', stepAt: .2 }), ...lights('right', [.3, .7]), ...lights('left', [.3])],
    planting: [shrub(.85, 2.6, 2.7, 'left', '#4a6630', .7), bush(.02, 1.2, 1.6, '#4a6630', .7)],
  }],
]);

P = lot(-1017.87, 1219.7, 3.14, 232.958, 233.36, 19);
picture(4656, 'Bryan Street', [-1002.7, 1240.15], [
  // Pale grey vinyl ranch, grey shingles: gabled room with a high strip window, shadowed porch, garage wing at the right, broad concrete apron, brick chimney.
  [70659936, {
    parts: [P(-9.2, 5.3, -4.4, 3.9, 3.5, 5, 'gable', 'u'), P(5.3, 9.2, -4.4, 4.2, 3.4, 4.8, 'gable', 'u'), P(-9.2, -3.3, -1, 4.4, 3.44, 4.7, 'gable', 'v')],
    style: siding('#c9ced1', '#a9a6a7', trim), fit: inside(P.raise(.3, '#a3a19b', 'block')), driveway: P.drive(4, 4.4, 8),
    add: [glass('front', .165, 1.8, 1.65, .7, trim, [3, 1]), boards('front', .325, .53, 0, 2.6, '#a9adae', 'siding'), door(.39, white, .7), sash(.475, .85, null, 1.05, 1.15), glass('front', .605, .95, 1.5, .7, trim, [2, 1]), sash(.72, 1, null, 1.05, 1.2), overhead(.905, 2.5, 2.1, 'front', '#f1f0eb', { sill: -.2 }), stoop(.33, .53, .6), lamp(.815),
      sash(.38, .85, null, 1.05, 1.1, 'right'), vent(.5, 3.5, 'right', .35, .5), stack(P.world(-1.6, .2), 232.958, 6, '#9c5542', .5, .5)],
  }],
]);

// ================================================= Jansen Street

P = lot(-1499.67, 1404.31, -.0296, 217.79, 217.79, 15.75); Q = lot(-1498.97, 1425.88, -1.5957, 217.8, 217.8, 19.5);
picture(4657, 'Jansen Street', [-1522.77, 1436.49], [
  // Powder-blue ranch, weathered brown roof; its long side faces Jansen Street: glazed door, maroon-shuttered triple window, garage at the near end under a higher gable.
  [2062869633, {
    parts: [P(-4.2, 4.1, -2.6, 9, 2.75, 4.1, 'gable', 'v'), P(-4.3, 4.3, -9, -2.6, 2.85, 4.4, 'gable', 'v')],
    style: siding('#bccbd2', '#8f8a86', trim), fit: base(.3, '#9aa3a6', 'block'),
    driveway: { path: [P.world(4.4, -6.3), P.world(9.5, -5.6), P.world(17.6, -1.5)], widths: [3, 2.8, 2.8], material: 'concrete' },
    add: [sash(.12, .9, null, .85, 1.35, 'right'), door(.245, '#3c4145', .2, 'right'), { ...three(.45, 2.6, .85, 1.35, 'right'), shutters: '#5c3540' }, { ...pair(.63, 1.3, .85, 1.35, 'right'), shutters: '#5c3540' }, overhead(.855, 2.6, 2.1, 'right', '#f1f0eb', { sill: -.15 }),
      pair(.36, 1.7, .9, 1.05, 'back'), vent(.5, 3, 'back', .6, .75, '#5d6b75'), ...lights('front', [.3, .7]), ...lights('left', [.3, .7])],
    planting: [shrub(.35, 1, .5, 'right', '#8a4a50', 1), shrub(.7, 1.1, .5, 'right', '#4a4a45', 1)],
  }],
  // White vinyl ranch, pale grey hipped shingles: charcoal shutters, recessed grey door beside a wide double garage under a higher hip, and a broad concrete apron.
  [1835864167, {
    parts: [Q(-10.05, 10.05, -5.9, 4, 2.95, 4.5, 'hip', 'u'), Q(-1, 10.05, -5, 6, 2.89, 5, 'hip', 'u')],
    style: siding(white, '#c0c1c2', trim), fit: inside(Q.raise(.35, '#cfcec8', 'block')), driveway: Q.drive(6, 6, 6.6),
    add: [{ ...pair(.135, 1.6, 1.15, 1), shutters: '#5b5d62' }, { ...glass('front', .35, 3, .85, 1.45, trim, [3, 1]) }, boards('front', .268, .28, .8, 2.35, '#5b5d62', 'panel'), door(.585, '#8f979d', .5), overhead(.81, 5, 2.15, 'front', '#f3f2ee', { sill: -.3 }), boards('front', .515, .525, .2, 1.3, '#4a3d38', 'panel', { out: .1 }), stoop(.47, .625, 1.5, { concreteColour: '#cbb99a', stepAt: .4 }), lamp(.635),
      sash(.35, .9, null, .95, 1.2, 'left'), sash(.7, .9, null, .95, 1.2, 'left'), ...lights('right', [.4])],
    planting: [bush(.985, .9, .9, '#a0505c', 1.2)],
  }],
]);

P = lot(-1499.56, 1448.08, -1.5957, 217.71, 217.71, 18.25);
picture(4658, 'Jansen Street', [-1522.77, 1436.49], [
  // White ranch over a whitewashed brick base, charcoal hipped roof, black shutters: half-glazed grey door, triple window, two garage doors at the right behind a pear tree.
  [1980820913, {
    parts: [P(-10.2, 10.2, -4.9, 4.9, 3, 4.6, 'hip', 'u')],
    style: siding(white, '#868b91', trim), fit: P.raise(.35, '#e3e1dc', 'brick'), driveway: P.drive(7, 5, 5.6),
    add: [sash(.075, 1, '#3a3c40', 1, 1.35), sash(.25, 1.1, '#3a3c40', 1, 1.35), door(.4, '#77807f', .45), { ...triple(.555, 2.6, .85, 1.5), shutters: '#3a3c40' }, overhead(.735, 2.5, 2.1, 'front', '#f3f2ee', { sill: -.25 }), overhead(.885, 2.5, 2.1, 'front', '#f3f2ee', { sill: -.25 }), wainscot('front', 0, .37, 1, '#e3e1dc'), wainscot('front', .43, .665, .8, '#e3e1dc'), lamp(.445), stoop(.36, .45, .9),
      sash(.55, .6, '#3a3c40', 1, 1.3, 'left'), sash(.82, .6, '#3a3c40', 1, 1.3, 'left'), ...lights('right', [.4])],
    planting: [bush(.1, 1.6, .4, '#5f7f35', .9), bush(.33, 1.5, .5, '#5f7f35', .9), bush(.5, 1, .5, '#6b8440', .9)],
  }],
]);

P = lot(-1541.43, 1449.16, 1.5459, 216.29, 216.29, 17.25);
picture(4659, 'Jansen Street', [-1522.77, 1436.49], [
  // White lap-sided ranch, grey-green shingles, dark green shutters: iron-railed
  // steps, triple window under a small gable with a diamond light, two garage doors and a red maple at the right.
  [1917769990, {
    parts: [P(-9.8, 9.8, -5.2, 5.1, 3.05, 4.8, 'gable', 'u')],
    style: siding(white, '#98a09a', trim), fit: P.raise(.45, '#d9d8d2', 'block'), driveway: P.drive(6.9, 5.2, 6),
    add: [{ ...pair(.145, 1.7, .95, 1.25), shutters: '#46574f' }, door(.31, white, .7), { ...three(.505, 2.7, .9, 1.35), shutters: '#46574f' }, peak(.4, .64, 1, .5), overhead(.765, 2.45, 2.1, 'front', '#f3f2ee', { sill: -.35 }), overhead(.905, 2.45, 2.1, 'front', '#f3f2ee', { sill: -.35 }), stoop(.24, .37, 1.3, { railing: true, railPattern: 'open', colour: '#2b2b2d', stepAt: .75, stepRails: true }),
      sash(.42, .95, null, .85, 1.25, 'right'), ...lights('left', [.3, .7]), vent(.5, 3.2, 'right', .5, .5)],
    planting: [bush(.21, .8, .8, '#5a4a45', 1), bush(.985, 1.8, 2.2, '#7a3a40', 1.4)],
  }],
]);

P = lot(-1542.58, 1427.16, 1.5459, 216.02, 216.02, 17.75);
picture(4660, 'Jansen Street', [-1522.77, 1436.49], [
  // Cream-yellow ranch, brown shingles, blue-grey shutters: garage and side door at the left, a shadowed porch recess with a blue lattice gate, triple window, cracked concrete apron.
  [2016004446, {
    parts: [P(-9.6, -1.8, -5.4, 5.4, 3, 4.6, 'gable', 'u'), P(-1.8, 9.6, -5.4, 5.4, 3, 4.75, 'gable', 'u')],
    style: siding('#e9e1c8', '#8f776a', trim), fit: P.raise(.35, '#d6ceb6', 'block'), driveway: P.drive(-5.6, 5.4, 6.6),
    add: [overhead(.18, 4.9, 2.15, 'front', '#eee8d6', { sill: -.3 }), man(.355, 'front', '#e8e1cc'), boards('front', .41, .545, 0, 2.55, '#6f665a', 'panel'), sash(.445, .9, null, 1.2, .9), door(.51, '#8a7f6c', .5), triple(.7, 2.7, .95, 1.4), boards('front', .608, .625, .85, 2.4, '#8ba2ae', 'panel'), boards('front', .775, .792, .85, 2.4, '#8ba2ae', 'panel'), sash(.905, .85, '#8ba2ae', .95, 1.4),
      stoop(.41, .545, 1.3, { concreteColour: '#cfc0a0', railing: [.55, 1], colour: '#86a8b8', stepAt: .3 }), ...lights('right', [.3, .7]), ...lights('left', [.4])],
    planting: [bush(.58, 1.6, .5, '#5f7050', 1)],
  }],
], [
  // White ranch behind the maples, rose-brown shingles, dark shutters.
  [2045977358, { ...plain, wall: 'siding', wallColour: white, roofColour: '#93807a', trim, shutters: '#5a514c', porch: 'stoop' }],
]);

// ================================================= Peacher Street

P = lot(-1149.55, 1949.04, -1.595, 218.626, 218.73, 19.75); Q = lot(-1147.33, 1972.66, -1.595, 217.758, 217.76, 21.5);
picture(4661, 'Peacher Street', [-1172.79, 1977.31], [
  // Greige lap-sided ranch, dark grey shingles, crimson shutters: long clipped hedge across the front, white door at the left end, two sashes in the gable wall.
  [1758654103, {
    parts: [P(-8.3, 8.2, -4.6, 4.6, 2.95, 4.4, 'gable', 'u')],
    style: siding('#cbc6b9', '#87868a', trim), fit: P.raise(.35, '#b9b5ac', 'block'), driveway: P.drive(-6, 4.6, 5),
    add: [door(.12, white, .6), { ...triple(.51, 2.6, .85, 1.35), shutters: '#8a3038' }, { ...pair(.845, 1.7, .85, 1.35), shutters: '#8a3038' }, sash(.11, .8, null, .8, 1.35, 'right'), sash(.82, .75, null, .9, 1.1, 'right'), vent(.5, 3.1, 'right', .35, .4), stoop(.06, .18, 1), ...lights('left', [.4])],
    planting: [...[.27, .37, .47, .57, .67, .77, .87].map(u => bush(u, 1.9, 1.15, '#3f6630', 1.2))],
  }],
  // Pale blue ranch under a white ribbed metal roof, red brick below the sills: one open garage bay and one shut, oval-light door, wide window, pairs at the right.
  [1504860309, {
    parts: [Q(-10, 10, -6.2, 6.2, 2.9, 4.6, 'gable', 'u')],
    style: steelRoof(siding('#cbd9e1', '#f0f1f1', trim)), fit: base(.3, '#a8604d', 'brick'), driveway: Q.drive(-6.9, 6.2, 6),
    add: [overhead(.108, 2.3, 2.2, 'front', '#3a3631', { openDepth: 5.5, sill: -.2, wallAt: Q.world(-7.84, 6.2) }), overhead(.248, 2.5, 2.15, 'front', '#f3f2ee', { sill: -.2 }), door(.39, '#eceae4', .15), triple(.535, 2.4, .8, 1.45), pair(.715, 1.6, .75, 1.4), pair(.95, 1.2, .75, 1.35), wainscot('front', .325, .362, .7, '#a8604d'), wainscot('front', .418, 1, .65, '#a8604d'), lamp(.345), stoop(.32, .44, 1.3, { concreteColour: '#c9b9a2' }),
      wainscot('right', 0, 1, .65, '#a8604d'), ...lights('right', [.3, .6]), ...lights('left', [.6]), stack(Q.world(3, -.8), 217.758, 5.2, '#a5604c', .5, .5)],
    planting: [bush(.47, 1.8, 1, '#4a7030', 1.2), bush(.56, 1.8, 1, '#4a7030', 1.2), bush(.49, .8, 1.4, '#8aa04c', .8), bush(.67, 1.8, .7, '#7a9a4a', 1), bush(.78, 1.8, .7, '#7a9a4a', 1), bush(.88, 1.2, 1, '#6b9440', 1), bush(.985, 1.5, 2, '#6b9440', .9)],
  }, 4662],
]);

P = lot(-1150.28, 2000.33, -1.583, 217.391, 217.43, 18);
picture(4662, 'Peacher Street', [-1172.79, 1977.31], [
  // Big blue-painted block house, sage ribbed metal roof: weathered white boards fill the gable over a screened back porch, white doors at the left, brick below the sliding windows.
  [1603156905, {
    parts: [P(-10.8, 10.7, -8.1, 8.2, 2.7, 6, 'gable', 'u')],
    style: steelRoof(siding('#6288a8', '#9aa89f', '#dcdcd6', { wall2: { material: 'siding', colour: '#c6c8c3', where: 'gables' } })), fit: base(.15), driveway: P.drive(-3, 8.2, 6.5),
    add: [door(.13, white, .3), overhead(.25, 2.9, 2.1, 'front', '#efeee9'), glass('front', .43, 3.2, .85, 1.3, '#a9a59c', [2, 1]), wainscot('front', .335, .53, .8, '#a8604d'), boards('front', .545, .69, 0, 2.45, '#5f5a52', 'panel'), door(.62, '#8a6f58', .4), glass('front', .84, 2.2, .85, 1.3, '#a9a59c', [2, 1]), porch(.545, .69, 1.1, 'none', 0, {}),
      glass('left', .16, 2, .75, 1.55, '#d9d8d2', [3, 1]), glass('left', .34, 2.2, .75, 1.55, '#d9d8d2', [3, 1]), wainscot('left', .08, .43, .7, '#c9cac6', 'panel'), sash(.6, .7, null, 1, 1.2, 'left'), sash(.87, .85, null, .85, 1.35, 'left'), gableLight(.5, .6, 3.2, 1.4, 'left'), ...lights('right', [.3, .7])],
    planting: [bush(.04, 1.5, .5, '#c9c4ba', .9), shrub(.02, 1.4, 1.1, 'left', '#6b9440', 1)],
  }],
]);

P = lot(-1190.94, 2004.77, 1.558, 218.578, 218.48, 16.5); Q = lot(-1190.96, 1985.46, 1.546, 219.112, 219.15, 16);
picture(4663, 'Peacher Street', [-1172.79, 1977.31], [
  // White ranch in two steps under russet shingles: dark-shuttered slider and sash, glazed entry, garage door at the right end.
  [1708811626, {
    parts: [P(-6.9, 1.2, -5, 5.1, 2.6, 4.4, 'gable', 'u'), P(1.2, 6.9, -4.9, 3.3, 2.5, 4.1, 'gable', 'u')],
    style: siding(white, '#96786c', trim), fit: base(.2), driveway: P.drive(4.6, 3.3, 5),
    add: [glass('front', .24, 2.2, 1, 1.05, trim, [2, 1]), boards('front', .13, .155, .95, 2.1, '#4a4648', 'panel'), boards('front', .325, .35, .95, 2.1, '#4a4648', 'panel'), sash(.49, .75, '#4a4648', 1, 1.05), door(.635, white, .5), overhead(.83, 2.5, 2.05, 'front', '#eceae4'), vent(.5, 3.1, 'right', .4, .4), ...lights('left', [.3, .7]), ...lights('right', [.4])],
    planting: [bush(.45, 1.2, .8, '#7a9a4a', 5), bush(.62, 1.6, .7, '#7a9a4a', 6)],
  }],
  // Butter-yellow ranch, broad white shutters, grey-brown shingles: brown porch rail over a clipped hedge, triple window, brick chimney where the garage steps back.
  [1716217094, {
    parts: [Q(-8.4, 4.4, -5, 4.9, 2.75, 4.9, 'gable', 'u'), Q(4.4, 8.5, -4.9, 3.1, 2.7, 4.6, 'gable', 'u')],
    style: siding('#eed48c', '#7e7770', trim), fit: base(.35, '#d9c07c', 'block'), driveway: Q.drive(6.4, 3.1, 5),
    add: [sash(.07, .85, white, .95, 1.3), sash(.31, .85, white, .95, 1.3), door(.47, white, .6), { ...three(.665, 2.5, .95, 1.3), shutters: white }, overhead(.885, 2.5, 2.1, 'front', '#eceae4', { sill: -.2 }), porch(.36, .53, 1.4, 'none', 0, { colour: '#7a5a48', railing: true, stepAt: .97, stepRails: true, concreteColour: '#8a6c58' }), lamp(.51),
      ...lights('right', [.4]), ...lights('left', [.3, .7]), stack(Q.world(4.8, -.4), 219.112, 6, '#8f6d5d', .8, .7), stack(Q.world(.4, -1.6), 219.112, 5.2, '#8f5a49', .5, .5)],
    planting: [bush(.03, 1.3, 1, '#4a6630', .9), bush(.17, 1.6, 1.1, '#4a6630', .9), bush(.27, 1.6, 1, '#4a6630', .9), bush(.38, 1.7, .9, '#7a9a4a', 2.4), bush(.47, 1.7, .9, '#7a9a4a', 2.4), bush(.68, 1.5, 1.15, '#c23a4a', 1)],
  }],
], [
  // Yellow garage behind the board fence, pale shingles.
  [823002687, { ...plain, wall: 'siding', wallColour: '#e6cf8d', roofColour: '#aaa39c', trim }],
]);
// ================================================= Cooper Street at Dickinson

picture(4665, 'Cooper Street', [-461.97, 1461.31], [], [
  // Pale blue-grey two-storey house glimpsed through the oak, white casings.
  [522167572, { ...plain, wall: 'siding', wallColour: '#bcc5d0', trim }],
]);
P = lot(-450.75, 1483.42, 6.278, 232.02, 232.24, 19.75);
picture(4666, 'Cooper Street', [-461.97, 1461.31], [
  // Weathered cream workshop garage: white overhead door, dark slider high at the right, brick-edged flower beds.
  [553603176, {
    parts: [P(-4, 4, -4, 4.1, 2.75, 4.15, 'gable', 'v')], style: siding('#eae5d6', '#a59d94', '#a59b8c'), fit: base(.15), driveway: undefined,
    add: [overhead(.4, 2.6, 2.1, 'front', '#f1f0eb'), glass('front', .84, 1.1, 1.45, .65, '#4a4540', [2, 1]), glass('right', .72, .8, 1.45, .65, '#4a4540', [1, 1]), ...lights('left', [.4]),
      { kind: 'site-wall', poly: [[1.6, 5.2], [4.6, 5.2], [4.6, 6.6], [1.6, 6.6]].map(p => P.world(...p)), height: .4, colour: '#9c5a4a', material: 'brick', nearOnly: true }],
    planting: [bush(.8, 1.9, 1.3, '#7f9a5a', 1.9), bush(.5, .9, .8, '#c2483f', 1.6), shrub(.35, 2.4, .5, 'right', '#7f9a5a', .9), shrub(.75, 2, .5, 'right', '#8aa04c', .9)],
  }],
]);
P = lot(-476.31, 1479.9, 6.278, 231.75, 231.44, 16);
picture(4667, 'Cooper Street', [-461.97, 1461.31], [
  // White cottage, warm grey shingles: triple window and storm door on the left, front gable at the right with a round louvre, sheltering a slip of porch.
  [1010743277, {
    parts: [P(-5.8, 5.8, -5.8, 4, 3, 5, 'gable', 'u'), P(1.4, 5.8, -1, 5.8, 2.94, 4.9, 'gable', 'v')],
    style: siding(white, '#b6b0aa', trim), fit: inside(P.raise(.4, '#c9c7c0', 'block')), driveway: P.drive(5.6, 5.8, 5.4),
    add: [sash(.13, .85, null, .85, 1.35), triple(.375, 1.8, .75, 1.5), door(.555, white, .25), sash(.94, .5, null, .5, 1.7), boards('front', .625, .735, 0, 2.6, '#cfcfd0', 'siding'), { ...vent(.81, 3.3, 'front', .7, .75), style: 'round' }, lamp(.487), stoop(.49, .62, 1.4), ...lights('right', [.3, .7]), ...lights('left', [.3, .7])],
    planting: [bush(.9, 1.5, .9, '#8aa04c', 1), bush(.99, 2.3, 1.7, '#4f7038', 1.4)],
  }],
]);
P = lot(-485.46, 1442.24, 3.137, 232.71, 232.67, 15); Q = lot(-467.03, 1436.13, 3.137, 232.481, 232.55, 21);
picture(4668, 'Cooper Street', [-461.97, 1461.31], [
  // Khaki lap-sided house, tan-brown shingles, hipped end to the drive: a dark corner porch behind a red-brown rail, white-cased pair, big shrubs in front.
  [646048642, {
    parts: [P(-6.8, 1, -5.2, 4.3, 2.7, 4.6, 'gable', 'u'), P(1, 6.7, -5.2, 5.3, 2.64, 4.3, 'hip', 'v')],
    style: siding('#bfb7a2', '#a88c77', trim), fit: inside(base(.35)),
    add: [sash(.15, .9, null, .8, 1.35), door(.36, white, .4), sash(.5, .85, null, .8, 1.35), boards('front', .62, .98, 0, 2.3, '#4f463e', 'panel'), porch(.6, .99, .8, 'none', 0, { colour: '#8a4a38', railing: true, concreteColour: '#8a5a48' }), { ...framed(pair(.24, 1.7, .8, 1.35, 'right'), trim) }, sash(.86, .7, null, .8, 1.35, 'right'), ...lights('left', [.3, .7])],
    planting: [bush(.45, 3, 2.3, '#7f8a4a', 3.4), bush(.72, 2.6, 2, '#7a9a4a', 5)],
  }, 4548],
  // White vinyl house, tan shingles, black shutters: gabled wing at the left with a broad pair, posts before the shuttered picture window, gabled carport over the garage door.
  [480878133, {
    parts: [Q(-7.7, 7.8, -6, 2.4, 2.8, 4.6, 'gable', 'u'), Q(-6.7, -1.7, -1, 9.1, 2.74, 4.2, 'gable', 'v')],
    style: siding(white, '#b8aa9d', trim), fit: inside(base(.2)), driveway: Q.drive(5.7, 2.4, 3.6),
    add: [{ ...pair(.215, 1.7, .75, 1.45), shutters: '#3b3c40' }, vent(.215, 3.1, 'front', .4, .5), { ...glass('front', .6, 1.7, .75, 1.35, trim, [2, 1]) }, boards('front', .515, .535, .75, 2.1, '#3b3c40', 'panel'), boards('front', .665, .685, .75, 2.1, '#3b3c40', 'panel'), door(.71, white, .3), overhead(.86, 2.7, 2.1, 'front', '#f1f0eb', { sill: -.1 }),
      { ...porch(.735, .985, 6, 'gable', 2, { colour: trim, postWidth: .16, roofRise: .8, gableSiding: true, concreteColour: '#c9c4b8' }) }, porch(.44, .73, 1.6, 'none', 2, { colour: trim, postWidth: .12 }), ...lights('right', [.3, .7]), ...lights('left', [.3, .7])],
    planting: [bush(.45, 1.3, .8, '#4a5a30', .9), bush(.53, 1.3, .8, '#8a6a58', .9), bush(.71, 1.5, .9, '#8fb050', 2.4)],
  }, 4665],
]);

// ================================================= Webster Street at Cherry

P = lot(-547.62, 1620.12, 3.136, 228.034, 227.93, 22);
picture(4669, 'Webster Street', [-554.55, 1645.9], [
  // Grey-green shake house, broad front gable, weathered cream casings; behind it a two-storey flat-roofed addition, lavender-grey in front and faded teal at the side.
  [150683369, {
    parts: [P(-6.8, 2.2, -2.3, 11.1, 3, 5.2, 'gable', 'v'), P(-8.2, -.4, -11, -2.3, 5, 5.05, 'flat', 'u'), P(-.4, 8.2, -11, -2.3, 2.94, 4.4, 'gable', 'u')],
    style: siding('#aeb7a8', '#8f9190', '#dddbcf'), fit: inside(base(.3, '#8f938a', 'block')), entryWalk: undefined,
    add: [sash(.235, 1, null, .85, 1.35), { ...pair(.4, 1.6, .85, 1.4) }, sash(.575, 1, null, .85, 1.3), vent(.363, 3.9, 'front', .45, .5), boards('front', .515, .521, 0, 3.2, '#c9c8bb', 'panel'),
      { ...sash(.05, .7, null, 3.4, .85), wallAt: P.world(-7.5, -2.3) }, sash(.58, .8, null, .8, 1.3, 'left'), sash(.76, .8, null, .8, 1.3, 'left'), boards('left', 0, .39, .1, 4.9, '#93b0aa', 'siding'), ...lights('right', [.75])],
    planting: [bush(.26, 1.9, 1.4, '#6b9440', 1), shrub(.5, 2.2, 1, 'left', '#6b8440', 1), bush(.12, 1.2, .7, '#6b9440', .7)],
  }],
]);

P = lot(-528.89, 1665.33, 6.277, 228.57, 228.42, 16.5); Q = lot(-545.4, 1663.01, 6.277, 227.783, 227.82, 14.25);
picture(4670, 'Webster Street', [-554.55, 1645.9], [
  // Barn-red house, mauve-brown hipped roof: open garage bay in the middle, shadowed entry at the left.
  [150991560, {
    parts: [P(-4.9, 4.9, -4.9, 4.9, 2.9, 4.4, 'hip', 'u')],
    style: siding('#9a5257', '#8b757a', '#6f4a4a'), fit: base(.15), driveway: P.drive(.6, 4.9, 3.6),
    add: [overhead(.57, 3, 2.15, 'front', '#3a3033', { openDepth: 5, wallAt: P.world(.7, 4.9) }), boards('front', .03, .36, 0, 2.5, '#5d3c41', 'siding'), sash(.27, .8, null, .8, 1.4), door(.12, '#4a3a3c', .4), stoop(.03, .36, 1), ...lights('left', [.3, .7]), ...lights('right', [.3, .7])],
    planting: [bush(.93, 2, 1, '#6b9440', 1.6), bush(.78, 1.6, .8, '#7a9a4a', 1.9)],
  }],
  // Mint-green shake cottage, tall grey-brown roof: storm door, white-shuttered front window behind a redbud, block base, gravel drive to the back.
  [866103978, {
    parts: [Q(-6.2, 6.2, -4.9, 5, 3.15, 5.9, 'gable', 'u')],
    style: siding('#cfdec8', '#777471', trim), fit: Q.raise(.55, '#a39f95', 'block'), entryWalk: Q.walk(-4, 5.5), driveway: undefined,
    add: [door(.177, white, .15), { ...three(.42, 2.2, .8, 1.35), shutters: white }, sash(.8, .9, white, .8, 1.35), { ...sash(.31, .85, white, .75, 1.4, 'right') }, sash(.58, .8, null, .9, 1.2, 'right'), stoop(.03, .27, 1.3, { railing: [0, .35], railPattern: 'open', colour: '#3b3d3f', stepAt: .6 }), wainscot('right', 0, 1, .06, white, 'panel'), ...lights('left', [.4])],
    planting: [bush(.03, 2.2, .9, '#5f7f35', 2.2), bush(.33, 1.2, .8, '#4a5a30', .9), bush(.56, 1.4, .9, '#7a9a4a', .8), bush(.78, 2.4, 2.4, '#5f8040', 2.4)],
  }, 4671],
]);

P = lot(-556.45, 1676.34, 6.277, 227.349, 227.46, 24);
picture(4671, 'Webster Street', [-554.55, 1645.9], [
  // White one-car garage at the end of the gravel, dark green roof edge.
  [108875678, {
    from: 'shed', kind: 'garage', parts: [P(-2.7, 2.8, -3.7, 3.75, 2.4, 3.2, 'gable', 'v')], style: siding('#ecebe7', '#5d6a66', '#4a5a55'), fit: inside(base(.08)), driveway: P.gravel(0, 3.75, 6.5),
    add: [overhead(.5, 4, 2.05, 'front', '#f3f2ee'), ...fences([[-2.8, 3.4], [-9, 3.5]].map(p => P.world(...p)), 1.8, '#9c8468')],
  }],
]);
P = lot(-582.69, 1663.7, 6.194, 228.01, 227.72, 16.5);
picture(4672, 'Webster Street', [-554.55, 1645.9], [
  // Rustic red-brown brick ranch, warm grey shingles, white soffits: blank brick gable with one small window, open double garage, posts along the porch.
  [623144712, {
    parts: [P(-10.4, 10.4, -5.8, 5.8, 2.75, 5.6, 'gable', 'u')],
    style: brick('#94695a', '#aa9b90', trim), fit: base(.2), driveway: P.drive(-6.6, 5.8, 6.4),
    add: [overhead(.165, 4.9, 2.2, 'front', '#3a3633', { openDepth: 5.5, wallAt: P.world(-6.97, 5.8) }), door(.42, white, .5), triple(.6, 2.4, .8, 1.4), pair(.85, 1.6, .8, 1.35), porch(.32, .98, 1.4, 'none', 4, { colour: trim, postWidth: .12 }), { ...framed(sash(.62, .75, null, 1, 1.2, 'left'), trim) }, ...lights('right', [.3, .7])],
    planting: [bush(.03, .9, .6, '#c9c4ba', .7)],
  }],
]);
P = lot(-584.56, 1622.56, 3.136, 228.86, 228.83, 21); Q = lot(-563.47, 1623.86, 3.136, 228.34, 228.34, 19.5);
picture(4673, 'Webster Street', [-554.55, 1645.9], [
  // White ranch, slate-mauve shingles, black shutters: oxblood deck rail across the left half, garage door at the right end.
  [203542015, {
    parts: [P(-5, 5, -5.8, 5.8, 2.9, 4.6, 'gable', 'u')],
    style: siding(white, '#8d8d95', trim), fit: base(.4), driveway: P.drive(3.4, 5.8, 3),
    add: [{ ...sash(.17, .85, '#3b3c40', .9, 1.3) }, sash(.31, .85, '#3b3c40', .9, 1.3), door(.45, '#5a4a48', .3), sash(.6, .8, null, 1.1, 1.1), overhead(.82, 2.4, 2.05, 'front', '#f1f0eb', { sill: -.2 }), porch(.01, .5, 2.2, 'none', 0, { colour: '#7a3a3a', railing: true, deckColour: '#7a3a3a', stepAt: .9 }),
      sash(.27, .85, '#3b3c40', .95, 1.2, 'right'), sash(.7, .85, null, .95, 1.2, 'right'), ...lights('left', [.3, .7])],
    planting: [bush(.62, 1.8, 2.2, '#7f9a4a', 2.6)],
  }],
  // Cream-pink vinyl house, burgundy ribbed roof, maroon shutters: open garage under a lower hip, broad gable running over a railed porch at the right.
  [37766400, {
    parts: [Q(-6.4, -2.8, -.8, 8, 2.75, 3.9, 'hip', 'u'), Q(-3.6, 6.4, -5.7, 8.2, 2.8, 4.7, 'gable', 'v'), Q(-2.7, 2, -8.3, -5.6, 2.6, 3.2, 'gable', 'v')],
    style: steelRoof(siding('#e6dacc', '#80525a', trim)), fit: inside(base(.35, '#cfc4b4')), driveway: Q.drive(-4.4, 8.2, 4.6),
    add: [overhead(.16, 2.8, 2.1, 'front', '#3a3033', { openDepth: 5.5, sill: -.2, wallAt: Q.world(-4.35, 8.1) }), sash(.445, .95, '#7f3a46', 1.1, 1.05), boards('front', .64, .985, 0, 2.5, '#cdbfae', 'siding'), door(.75, '#3f4144', .1), boards('front', .8, .822, .6, 2.2, '#7f3a46', 'panel'), pair(.9, 1.5, .7, 1.5),
      porch(.64, .985, 1.1, 'none', 2, { colour: '#4a3a38', railing: [.35, 1], railPattern: 'open', postWidth: .12, concreteColour: '#cbbda6', stepAt: .12 }), ...lights('right', [.12, .3, .5, .72], .75, .9, 1.25), ...lights('left', [.3])],
    planting: [bush(.3, .5, .4, '#dfe0d8', .5), bush(.42, .5, .4, '#dfe0d8', .5), bush(.55, .5, .4, '#8aa04c', .5), bush(.985, 1.4, 1.9, '#5f4a68', 1.5)],
  }],
]);

// ================================================= 11th Street

A = lot(972.67, 939.51, 2.66, 241.93, 241.93, 19.5); P = lot(994.68, 943.33, 3.191, 241.124, 241.14, 18);
picture(4674, '11th Street', [972.26, 960.93], [
  // Taupe board-sided house, tan shingles: wide low gable over a timber-railed porch, pair of windows and storm door, garage door in a lower wing, broken concrete strip.
  [330059265, {
    extra: { front: 2.66 }, parts: [A(-6.6, 2.1, -6, 6.3, 2.75, 4.1, 'gable', 'u'), A(2.1, 6.7, -4.3, 5.6, 2.65, 3.9, 'gable', 'u')],
    style: { ...siding('#928a7a', '#ab9f92', trim), wall: 'wood' }, fit: base(.35, '#8d8577', 'block'), driveway: A.drive(4.4, 5.6, 3.2, 15.9, -4.8),
    add: [sash(.12, .95, null, .85, 1.3), pair(.445, 2.1, .85, 1.3), door(.58, white, .1), overhead(.815, 2.7, 2.1, 'front', '#f1f0eb', { sill: -.2 }), { ...porch(.27, .655, 1.7, 'gable', 2, { colour: '#6f6456', roofRise: .7, gableSiding: true, railing: true, railColour: '#8a7a66', stepAt: .8, deckColour: '#a98a68' }) }, lamp(.67), ...lights('right', [.4]), ...lights('left', [.3, .7])],
    planting: [bush(.33, 1.6, 1.1, '#8a5a54', 2.3), bush(.42, 1.4, 1.1, '#8a5a54', 2.3), bush(.2, 1.6, 1.6, '#4a6630', 1.2)],
  }],
  // White board-and-batten modern house, charcoal low gables: blank garage wing with clerestory lights in its end gable, cedar posts and deck across the entry.
  [911071339, {
    parts: [P(-9.9, -3.3, -7, 5.3, 2.5, 3.8, 'gable', 'u'), P(-3.3, 10, -3.3, 7, 2.5, 4, 'gable', 'u')],
    style: { ...siding(white, '#737780', trim), wall: 'wood' }, fit: base(.2), driveway: P.drive(-1.4, 7, 4.4),
    add: [door(.395, '#35363a', .3), glass('front', .47, 1.8, .15, 2.1, trim, [2, 2]), pair(.675, 1.7, .9, 1.35), pair(.88, 1.6, .9, 1.35), porch(.42, .8, 1.9, 'gable', 4, { colour: '#b57f55', trim, postWidth: .16, roofRise: .9, gableSiding: true, concreteColour: '#b57f55', stepAt: .06 }),
      glass('left', .44, 2.6, 1.8, .4, trim, [4, 1]), ...lights('right', [.3, .7])],
    planting: [bush(.55, 1, .5, '#a0503c', 1.5), bush(.65, 1, .5, '#b5483c', 1.5), bush(.74, .9, .5, '#6b8440', 1.5)],
  }],
]);
A = lot(972.51, 986.92, -.009, 241.615, 241.56, 22.25);
picture(4675, '11th Street', [972.26, 960.93], [
  // Pale grey ranch, blue-grey shingles, white trim: cream storm door, a ribbon of three sliders, stepped-back right half with a pair and a garage door with slot lights.
  [1038343471, {
    extra: { front: -.009 }, parts: [A(-8.5, 2.6, -3.6, 6.1, 2.65, 4.1, 'gable', 'u'), A(2.6, 8.5, -6.1, 5.6, 2.6, 4.05, 'gable', 'u')],
    style: { ...siding('#c9ccce', '#a5aab5', trim), details: ['garage-windows'] }, fit: base(.25, '#bfc0be', 'block'), driveway: A.drive(6.1, 5.6, 3.6),
    add: [sash(.1, .95, null, .9, 1.25), door(.3, '#dcdcae', .15), ...[.37, .443, .516].map(u => glass('front', u, 1.1, 1.3, .85, trim, [2, 1])), glass('front', .665, 1.1, 1.1, 1, '#d9dad6', [1, 2]), glass('front', .735, 1.1, 1.1, 1, '#d9dad6', [1, 2]), overhead(.87, 2.5, 2.05, 'front', '#f3f2ee', { sill: -.1 }),
      ...lights('right', [.4]), ...lights('left', [.4]), stoop(.27, .34, .9)],
    planting: [bush(.01, 2.4, 1.5, '#5f8a40', 1), bush(.69, 1.8, .4, '#8a7a66', .8)],
  }, 4676],
], [
  // Cream ranch deep under the maples, brown-grey hipped roof.
  [764014510, { ...plain, wall: 'siding', wallColour: '#e0ddd0', roofColour: '#a1948b', trim, windows: 'small' }, {}, 4963],
]);
picture(4676, '11th Street', [972.26, 960.93], [], [
  // Tan ribbed-metal shed under the copper maple.
  [20532413, { wall: 'metal', wallColour: '#d3c6b2', trim: '#8f5a45' }],
]);
// ================================================= Webster Street at Monroe

P = lot(-162.68, 1618.85, 3.14, 234.7, 234.7, 22); Q = lot(-146.03, 1615.88, 3.14, 234.966, 235.11, 25);
picture(4678, 'Webster Street', [-170.03, 1644.81], [
  // White Victorian cottage, mottled grey-tan shingles, rough limestone base: steep front gable over a boxed bay with two tall sashes, side wing, small corner porch.
  [536052483, {
    parts: [P(-4.5, -2.2, -3.4, 2.5, 3.55, 5.9, 'gable', 'u'), P(2.7, 4.4, -3.4, 3.4, 3.4, 5, 'gable', 'u'), P(-2.3, 2.8, -6, 6.1, 3.6, 6.3, 'gable', 'v')],
    style: siding('#efeee8', '#a79f96', trim), fit: inside(P.raise(.75, '#c4b592', 'stone')), entryWalk: P.walk(3.6, 6), driveway: P.gravel(6.6, 0),
    add: [sash(.46, .85, null, .45, 1.9), sash(.62, .85, null, .45, 1.9), vent(.53, 4.2, 'front', .4, .5, '#6d7478'), sash(.12, .85, null, .6, 1.7), door(.895, white, .3), porch(.83, .99, 2.1, 'shed', 1, { postAt: 1, colour: trim, roofRise: .5, railing: true, stepAt: .5, concreteColour: '#b3a58e' }),
      ...lights('left', [.3, .6], .85, .6, 1.6), ...lights('right', [.35, .6], .85, .6, 1.6)],
  }],
  // White clapboard cottage, grey shingles: side gable, front gable with a boxed pair, stone base, brick-red steps at the right.
  [1011492754, {
    parts: [Q(-1.6, 5, -7.9, 7.9, 3.55, 5.9, 'gable', 'v'), Q(-5.2, -1.5, -1.1, 3.9, 3.49, 5.8, 'gable', 'u'), Q(-3.6, -1.5, -7.9, -1.1, 3.2, 4.2, 'shed', 'u')],
    style: siding(white, '#9d9fa1', trim), fit: inside(Q.raise(.7, '#b9ab90', 'stone')), driveway: undefined,
    add: [{ ...pair(.6, 1.7, .95, 1.5) }, boards('front', .5, .7, .35, .9, '#eeeeea', 'siding', { out: .1 }), door(.9, white, .4), porch(.8, .99, 1.5, 'shed', 1, { postAt: 1, colour: trim, roofRise: .5, railing: true, stepAt: .5, concreteColour: '#8a4a3c' }), sash(.585, .75, null, 1, 1.4, 'left'), sash(.2, .8, null, .9, 1.4, 'left'), ...lights('right', [.3, .6])],
  }, 4596],
]);

P = lot(-144.99, 1667.77, 1.556, 234.446, 234.53, 11.25); Q = lot(-160.09, 1664.74, 6.127, 233.82, 233.82, 17);
picture(4679, 'Webster Street', [-170.03, 1644.81], [
  // White story-and-a-half house, charcoal cross gables: shallow porch roof with a small gable along Webster Street, brown-red deck and rail, big lilac at the corner.
  [959825128, {
    parts: [P(-7.1, 7.1, -5.4, 5.4, 3.9, 8, 'gable', 'u'), P(-.6, 5.8, -5.6, 0, 3.84, 7.6, 'gable', 'v')],
    style: siding(white, '#787c84', trim), fit: inside(P.raise(.6, '#a7a49c', 'block')),
    add: [{ ...pair(.5, 1.7, 4.4, 1.6, 'right'), gable: true }, { ...pair(.22, 1.8, .85, 1.4, 'right') }, door(.61, '#4a3a34', .3, 'right'), pair(.83, 1.8, .85, 1.4, 'right'), { ...porch(.03, .97, 1.9, 'shed', 3, { colour: '#8a5248', postColour: trim, trim, roofRise: .6, railing: [0, .7], concreteColour: '#8a5248', stepAt: .06 }), face: 'right' },
      { ...pair(.32, 1.6, 4.3, 1.5, 'back'), gable: true }, sash(.09, .85, null, 1, 1.4, 'back'), sash(.3, .9, null, .9, 1.4, 'back'), sash(.65, .85, null, .9, 1.4, 'back'), ...lights('front', [.25, .75]), ...lights('left', [.3, .7]), stack(P.world(2.6, -1.4), 234.446, 8.6, '#7a6a66', .5, .5)],
    planting: [shrub(.72, 4.4, 2.8, 'right', '#6f9038', 3.4), shrub(.96, 3.4, 2.7, 'right', '#6f9038', 3.4)],
  }],
  // White lap-sided cottage, brown-maroon shingles, black shutters: front gable with a tall pair, metal awnings on the drive side, flat-roofed side porch on iron posts.
  [599796976, {
    parts: [Q(-2.3, 2.2, -1, 7.4, 3.35, 5.6, 'gable', 'v'), Q(-4.2, -2.2, -3.8, 3.2, 3.29, 5.5, 'gable', 'u'), Q(2.1, 3.7, -3.8, 2.8, 3.29, 5.4, 'gable', 'u'), Q(-1.1, 3.7, -7.5, -3.7, 2.8, 3.6, 'shed', 'u')],
    style: siding(white, '#806058', trim), fit: inside(Q.raise(.5, '#b3aea2', 'stone')), entryWalk: Q.walk(-3.2, 7), driveway: Q.gravel(6.6, -3, 3.2),
    add: [{ ...pair(.525, 1.6, .5, 1.85), shutters: '#34363a' }, vent(.525, 3.6, 'front', .45, .5, '#9aa0a4'), door(.125, white, .4), porch(.01, .235, 3.1, 'flat', 2, { colour: trim, trim, postWidth: .07, postColour: '#3b3d3f', concreteColour: '#b3aea2' }),
      ...[.14, .4, .575].map(u => ({ ...sash(u, .85, '#34363a', .65, 1.5, 'right'), awning: { colour: '#efefeb', stripe: '#c9cbcc' } })), ...lights('left', [.45])],
    planting: [shrub(.06, .8, .5, 'right', '#6b8440', .5), shrub(.62, 1.2, .8, 'right', '#6b8440', .7)],
  }, 4680],
]);

P = lot(-175.23, 1682.68, 6.281, 233.611, 233.54, 35); Q = lot(-183.9, 1662.45, 6.281, 233.27, 233.23, 14.75);
picture(4680, 'Webster Street', [-170.03, 1644.81], [
  // White two-car garage under a white ribbed roof, the right-hand bay standing open.
  [1071213846, {
    parts: [P(-4.7, 4.7, -5.9, 5.8, 2.75, 4.2, 'gable', 'v')], style: steelRoof(siding(white, '#e9ebeb', trim)), fit: base(.1), driveway: P.gravel(0, 5.8, 6.5),
    add: [overhead(.26, 2.9, 2.15, 'front', '#f1f0eb'), overhead(.735, 2.8, 2.15, 'front', '#3a3633', { openDepth: 6, wallAt: P.world(2.21, 5.8) }), ...lights('right', [.4]), ...lights('left', [.4]), ...fences([[4.8, 2], [13, 2]].map(p => P.world(...p)), 1.6, '#a08a6e')],
  }, 4612],
  // Pale grey bungalow, brown-grey shingles, mauve shutters: gabled porch on tapered white posts over brick piers, brown rail and lattice, small gabled bump on the drive side.
  [1041436438, {
    parts: [Q(-4.5, 4.5, -3.7, 3.7, 3.35, 5.9, 'gable', 'v'), Q(-5, -3, -3.2, .3, 3.29, 4.9, 'gable', 'u')],
    style: siding('#e3e4e2', '#5f5b5a', trim), fit: inside(Q.raise(.75, '#8f8d88', 'block')), entryWalk: Q.walk(3, 6.2), driveway: undefined,
    add: [sash(.142, 1.2, null, .7, 1.5), door(.375, '#3b3a40', .3), sash(.875, .85, '#75606a', .6, 1.6), boards('front', .53, .54, 0, 2.5, '#cfd0ce', 'panel'),
      porch(.02, .86, 1.95, 'gable', 2, { colour: '#7a5648', trim, postColour: '#f0efea', postTrim: false, postWidth: .42, roofRise: 1.7, gableSiding: true, railing: true, stepAt: .84, skirt: 'lattice', stepRails: true, concreteColour: '#8f7468', postBase: { colour: '#9c5746', material: 'brick', width: .62, height: .85, toGrade: true } }), vent(.5, 4.2, 'front', .45, .6, '#8a8078'),
      sash(.1, .5, null, 1.1, .9, 'left'), { ...pair(.33, 1.3, .8, 1.4, 'left'), shutters: '#75606a' }, sash(.8, .85, '#75606a', .8, 1.4, 'left'), ...lights('right', [.3, .7])],
    planting: [bush(.58, 1.1, 1.3, '#c0454f', 2.8)],
  }],
]);
P = lot(-569.85, 1159.55, 3.137, 235.92, 235.92, 18.5);
picture(4682, 'Springhill Street', [-601.22, 1181.09], [
  // Cream vinyl house under pale tan ribbed metal: two-door garage gable to the street, smaller entry gable, long shrub hedge on the left.
  [922, {
    parts: [P(-10.2, -1.4, -1.1, 8.5, 2.9, 4.3, 'gable', 'v'), P(-1.5, 6.4, -8.4, 8.4, 2.84, 4.1, 'gable', 'v'), P(6.3, 10.2, -8.4, 8.4, 2.6, 3.2, 'gable', 'v')],
    style: steelRoof(siding('#ebe5d3', '#e3d3ae', '#f1efe8')), fit: base(.1), driveway: P.drive(-5.8, 8.5, 7),
    add: [overhead(.095, 3, 2.2), overhead(.285, 3, 2.2), lamp(.19), lamp(.395), door(.6, white, .1), porch(.545, .7, 1.5, 'gable', 2, { trim, roofRise: .6, gableSiding: true, concreteColour: '#d8d2c2' }), vent(.62, 3.2, 'front', .4, .45, '#cfc8b4'), glass('left', .6, 1.1, 1, 1.1, trim, [2, 1]), glass('left', .79, 1.1, 1, 1.1, trim, [2, 1])],
    planting: [bush(.48, 1.4, 1, '#6d8440', 1), ...[.5, .62, .74, .86].map(u => shrub(u, 2.6, 1.1, 'left', '#5c7a3c', 3.2))],
  }],
]);

P = lot(-578.2, 1202.4, 6.268, 235.169, 235.18, 17.25); Q = lot(-592.45, 1203.65, 6.262, 235.04, 235.04, 18.25);
picture(4683, 'Springhill Street', [-601.22, 1181.09], [
  // White lap-sided ranch, brown-grey shingles, green shutters: red brick panel around the living-room pair, flue pipe at the drive end.
  [943, {
    parts: [P(-6.5, 6.5, -4.6, 4.6, 3, 4.9, 'gable', 'u')], style: siding('#efeeea', '#8d8078', trim), fit: P.raise(.3, '#cfcbc2', 'block'), driveway: P.drive(3.9, 4.8, 3.4),
    add: [sash(.2, .9, '#3f6b51', .85, 1.2), sash(.47, .9, '#3f6b51', .85, 1.2), door(.66, white, .2), boards('front', .712, .998, -.1, 2.45, '#ad5c43', 'brick'), { ...pair(.855, 1.75, .8, 1.3), shutters: '#3f6b51' }, stoop(.58, .73, 1.1), sash(.68, .8, null, 1, 1, 'right'), stack(P.world(5.6, 1.2), 235.169, 5.6, '#75594e', .3, .3, 'metal')],
    planting: [bush(.56, .9, .5, '#5d7a45', .7)],
  }],
  // Pale blue-grey ribbed-metal garage with green trim and roof, broad white door.
  [945, {
    parts: [Q(-4.3, 4.3, -4.6, 4.6, 3, 4.4, 'gable', 'v')], style: steelRoof({ ...siding('#d3dbdc', '#4a7563', '#35604f'), wall: 'metal' }), fit: base(.05), driveway: Q.gravel(-.4, 4.6, 3.6),
    add: [overhead(.46, 4.1, 2.5), glass('right', .5, .6, 1.2, .8, '#e8ebea')],
  }],
]);

P = lot(-635.2, 1204.8, 6.271, 235.763, 235.5, 18.5);
P = lot(-626.25, 1160.6, 3.134, 236.293, 236.28, 18.75);
picture(4685, 'Springhill Street', [-601.22, 1181.09], [
  // White ranch under weathered beige-grey shingles: shallow entry gable, railed wood deck, single garage door at the right, stockade fence behind.
  [921, {
    parts: [P(-6.7, 6.6, -4.6, 6.9, 2.75, 4.4, 'gable', 'u'), P(-6.7, 3.3, -6.9, .5, 2.7, 4.3, 'gable', 'v')], style: siding('#efeee8', '#beb6a9', trim), fit: base(.2), driveway: P.drive(4, 7, 5.6),
    add: [three(.18, 2, .65, 1.45), door(.31, '#4c4f55', .2), pair(.49, 1.4, .8, 1.25), sash(.7, .95, null, .8, 1.25), overhead(.885, 2.4, 2.1), peak(.09, .55, 1.2, .5),
      porch(.01, .37, 2, 'none', 0, { colour: '#a87b58', concreteColour: '#a87b58', railing: true, stepAt: .72 }), glass('right', .37, .85, 1.1, .95, trim, [1, 2]), ...fences([[6.8, .3], [13.4, .3]].map(p => P.world(...p)), 1.8, '#7a5a45')],
  }],
]);

P = lot(-603.25, 1150.75, 3.112, 236.21, 236.21, 28.25);
picture(4686, 'Springhill Street', [-601.22, 1181.09], [
  // White split-entry flats, dark ribbed-metal roof, slate shutters: four pairs above four half-sunk pairs, gabled portico on square posts.
  [910, {
    parts: [P(-10.2, 10.2, -5, 5.1, 4.2, 6.1, 'gable', 'u')], style: steelRoof(siding('#e9ede9', '#6d6e75', trim)), fit: base(.1), entryWalk: P.walk(0, 6.4), driveway: undefined,
    add: [...[.097, .324, .677, .903].flatMap(u => [{ ...pair(u, 1.75, 2.75, 1.05), shutters: '#3d454d' }, { ...pair(u, 1.75, .25, .9), shutters: '#3d454d' }]), door(.5, white, .05), glass('front', .462, .3, 1.05, .9), glass('front', .538, .3, 1.05, .9), boards('front', .428, .446, .15, 2.15, '#3d454d', 'panel'), boards('front', .554, .572, .15, 2.15, '#3d454d', 'panel'),
      porch(.394, .607, 1.4, 'gable', 2, { trim, roofRise: 1.1, gableSiding: true, postWidth: .26, height: 2.35, concreteColour: '#c5c0b5' })],
  }],
]);

P = lot(-1079.41, 1218.15, 4.714, 230.466, 230.6, 17.75);
picture(4687, 'Sunset Avenue', [-1100.46, 1241.99], [
  // Tan-grey brick ranch, red-brown hip roof, navy shutters: the long side faces Bryan Street over a curved concrete drive.
  [72880202, {
    parts: [P(-6.4, 6.4, -7.2, 7.2, 2.9, 4.7, 'hip', 'v')], style: brick('#b7a899', '#a8664f', trim), fit: base(.2),
    driveway: { path: [[-1074.5, 1236.5], [-1082, 1230], [-1087.5, 1219]], widths: [5, 4.4, 4], material: 'concrete' },
    add: [door(.2, white, .15, 'right'), { ...stoop(.14, .26, 1.2), face: 'right' }, { ...pair(.5, 1.8, .8, 1.35, 'right'), shutters: '#2f3642' }, { ...pair(.83, 1.5, .8, 1.35, 'right'), shutters: '#2f3642' }, ...lights('front', [.3, .7])],
    planting: [shrub(.29, 1, .8, 'right', '#4d6638', .8), shrub(.38, 1, .8, 'right', '#4d6638', .8), shrub(.67, .9, .6, 'right', '#5a7340', .8)],
  }],
], [
  // Red-brown brick ranch, pale grey roof, deep recessed entry behind a cedar.
  [70631845, { ...plain, wall: 'brick', wallColour: '#99584a', roofColour: '#b5b6b6', trim, porch: 'recessed', shrubs: 'row' }, {}, 4656],
]);

P = lot(-1072.33, 1266.74, 6.064, 232.289, 232.7, 21.25);
picture(4688, 'Sunset Avenue', [-1100.46, 1241.99], [
  // Long rose-brick ranch, brown shingles: broad grey-brown chimney on the front, slot windows, wooden garage door in the west gable.
  [70899102, {
    parts: [P(-13.2, 12, -5.4, 5.1, 3.1, 4.9, 'gable', 'u')], extra: { front: 6.064 }, style: brick('#b9806a', '#a97861', '#e9e2d6'), fit: base(.1), driveway: { path: [P.world(12, -1), P.world(18, -1), P.world(24.5, -.5)], widths: [4.8, 4.8, 4.8], material: 'concrete' },
    add: [pair(.085, 1.8, .6, 1.5), three(.225, 2.1, .7, 1.4), door(.425, '#8a5f4a', .15), pair(.51, 1.7, .9, 1.2), sash(.71, .95, null, .9, 1.2), ...[.8, .87, .935].map(u => glass('front', u, 1, 1.35, .45, '#5e4a40')), overhead(.5, 4.8, 2.1, 'right', '#9d7657'), boards('front', .295, .37, 0, 2.95, '#8e8480', 'stone'), stack(P.world(-4.4, 4.7), 232.289, 5.4, '#8e8480', 1.9, .7, 'stone')],
    planting: [...[.06, .16, .26].map(u => bush(u, 2.4, .8, '#3f5733', 1.1)), ...[.72, .81, .9].map(u => bush(u, 2.2, .8, '#3f5733', 1.1))],
  }],
]);

P = lot(-1120.93, 1251.06, 1.564, 229.924, 230.04, 18.75);
picture(4689, 'Sunset Avenue', [-1100.46, 1241.99], [
  // Pale yellow lap siding, light grey roof: open two-car garage gable, railed entry between the wings, slot windows in the right gable, taller flat-roofed rear.
  [75166524, {
    parts: [P(-10.4, 7.7, -5.8, 4.8, 2.7, 4.3, 'gable', 'u'), P(-10.4, -3.3, -1, 8.6, 2.7, 4.3, 'gable', 'v'), P(.7, 7.7, 0, 4.9, 2.66, 4.1, 'gable', 'v'), P(3.1, 10.5, -8.6, -.4, 3.9, 4.1, 'flat', 'u')],
    style: siding('#ead9a2', '#b9bdc4', trim), fit: base(.15), driveway: P.drive(-6.8, 8.6, 5), entryWalk: { path: [P.world(-4.3, 11.5), P.world(-2.6, 8.6), P.world(-1.6, 6.5)], widths: [1, 1, 1], material: 'concrete' },
    add: [overhead(.172, 4.9, 2.2, 'front', '#403c3a', { openDepth: 6, wallAt: P.world(-6.8, 8.55) }), door(.42, white, .2), sash(.49, .8, null, 1, 1, 'front'), porch(.35, .53, 1.7, 'flat', 1, { trim, railing: true, postAt: 1, stepAt: .5 }), glass('front', .628, 1, 1.45, .5), glass('front', .778, 1, 1.45, .5), stack(P.world(9.8, -5), 229.924, 4.9, '#7d4438', .9, .7)],
    planting: [bush(.57, 1.3, .8, '#4a6438', 1), bush(.655, 1.3, .8, '#4a6438', 1), bush(.75, 1.1, .6, '#4a6438', 1), shrub(.5, 1.6, 1.4, 'right', '#4a6438', .9)],
  }],
], [
  // Red brick ranch, grey roof, tall front chimney beside a broad picture window.
  [70147983, { ...plain, wall: 'brick', wallColour: '#9c4c3e', roofColour: '#8d909b', trim, chimney: 'brick', windows: 'picture', porch: 'recessed' }],
]);

P = lot(-1121.64, 1223.88, 1.591, 228.264, 227.9, 19);
picture(4690, 'Sunset Avenue', [-1100.46, 1241.99], [
  // White ranch, maroon shingles, dark shutters: single garage door at the near end, triple window beside the door.
  [74177108, {
    parts: [P(-7.9, 7.9, -1.8, 5.8, 3.5, 5.1, 'gable', 'u'), P(-4.4, 2.9, -5.8, -1.3, 3.4, 4, 'hip', 'u')], style: siding(white, '#7b4440', trim), fit: P.raise(1.1, '#a8a59d', 'block'), driveway: P.drive(-5.9, 5.9, 3.2),
    add: [overhead(.12, 2.9, 2.1), door(.335, white, .15), three(.5, 2.4, .75, 1.4), { ...sash(.72, 1.1, '#3f3538', .95, 1.2) }, { ...sash(.905, 1.1, '#3f3538', .95, 1.2) }, stoop(.27, .5, 1.5), sash(.7, 1, '#3f3538', .85, 1.4, 'left')],
  }],
], [
  // Pale yellow ranch, grey-brown shingles, garage at the near end.
  [71315146, { ...plain, wall: 'siding', wallColour: '#e6dfb6', roofColour: '#918b84', trim, garage: { type: 'attached', doors: 1, wide: false, side: 'left', faces: 'street', colour: '#e6dfb6' }, porch: 'recessed', shrubs: 'few' }, {}, 4765],
]);

P = lot(-240.16, 1720.31, 3.173, 232.03, 232.11, 17.75); Q = lot(-256.965, 1715.125, 4.71, 231.48, 231.54, 14);
picture(4691, 'Jackson Street', [-255.93, 1742.4], [
  // White Dutch colonial, dark grey gambrel with a full-width upper storey, black shutters: arched hood over the door, red-brown deck, brick chimney.
  [896810639, {
    parts: [{ ...P(-4.9, 3.9, -3.9, 3.9, 3, 7.6, 'gambrel', 'u'), gambrelBreak: [.3, .74] }, P(-4.6, 3.8, -2.6, 3.68, 5.5, 7.5, 'gable', 'u'), P(-7.7, 7.7, -3.85, 0, 2.6, 2.7, 'flat', 'u')],
    style: siding('#eceeec', '#74757a', trim), fit: inside(P.raise(.5, '#dcdcd8', 'block')), driveway: undefined, storeys: 2,
    add: [{ ...pair(.292, 1.5, .85, 1.5), shutters: '#2c3037' }, { ...pair(.62, 1.5, .85, 1.5), shutters: '#2c3037' }, ...[.292, .62].map(u => ({ ...pair(u, 1.5, 3.55, 1.25), shutters: '#2c3037', wallAt: P.world((u - .5) * 15.36, 3.68) })), door(.45, '#dfe2e4', .3), peak(.405, .53, .8, .7),
      porch(.365, .7, 2.2, 'none', 0, { colour: '#a5623f', concreteColour: '#a5623f', railing: true, stepAt: .72 }), ...[[.27, 3.3], [.66, 3.3], [.66, .85]].map(([u, y]) => ({ ...sash(u, .8, '#2c3037', y, 1.3, 'left'), gable: y > 3, wallAt: P.world(-4.9, u * 7.8 - 3.9) })), stack(P.world(2.2, -.4), 232.03, 8.6, '#9b4f3d', .9, .7), ...fences([[-7.8, -.4], [-14.5, -.4]].map(p => P.world(...p)), 1.7, '#98876f')],
  }, 4615],
  // Pale lavender-grey bungalow end-on to Jackson Street: black-shuttered pair of windows, corner porch under the tail of the roof, red-stained steps.
  [823002897, {
    parts: [Q(-7.1, 7.1, -2.1, 4.8, 3, 4.75, 'gable', 'u'), Q(-7.1, 1.6, -4.8, -2, 2.6, 3.1, 'flat', 'u')],
    style: siding('#bfc3cb', '#8f9094', trim), fit: inside(Q.raise(.45, '#a5a39d', 'block')), driveway: { path: [[-267.6, 1739.5], [-266.4, 1727], [-265.8, 1712]], widths: [3.6, 3.4, 3.2], material: 'concrete' },
    entryWalk: { path: [Q.world(8.8, -3.4), Q.world(9.2, 2), Q.world(8.8, 7.2)], widths: [1, 1, 1], material: 'concrete' },
    add: [sash(.19, 1.05, '#33363d', .8, 1.3, 'right'), sash(.52, 1.05, '#33363d', .8, 1.3, 'right'), vent(.36, 3.15, 'right', .35, .4, '#ddd5b4'), { ...porch(.01, .38, 2.6, 'none', 0, { colour: '#a4583c', deckColour: '#9a4a34', concreteColour: '#9a4a34', railing: true, stepSide: 'right' }), face: 'back', wallAt: Q.world(4.4, -2.1) }, { kind: 'awning', roofColour: '#8f9094', trim, poly: [[7.6, -5.2], [1.6, -5.2], [1.6, -2], [7.6, -2]].map(p => Q.world(...p)), plane: { origin: Q.world(4.4, -3.6), elevation: 234.3, gradient: [0, 0] }, supports: [[6.9, -4.6], [4.2, -4.6]].map(p => Q.world(...p)) }, ...lights('front', [.25, .7])],
  }],
]);

P = lot(-241.11, 1768.28, 6.265, 232.997, 233.01, 23); Q = lot(-256.43, 1770.63, 6.267, 232.706, 232.68, 25.5);
picture(4692, 'Jackson Street', [-255.93, 1742.4], [
  // Cream house with red-brown roofs: two-storey block with brown shutters at the drive end, low cat-slide roof over a trellised porch behind a big maple.
  [823494094, {
    parts: [P(.1, 5.8, -1.4, 4.7, 5.2, 7, 'gable', 'u'), P(.1, 5.8, -6.8, -1.3, 2.7, 2.9, 'flat', 'v'), P(-5.8, .2, -6.8, 6.8, 2.7, 5.6, 'gable', 'u')], style: siding('#ebe5d3', '#a5594c', trim), fit: inside(P.raise(.3, '#a9a59b', 'block')), storeys: 2,
    driveway: { path: [P.world(7.6, 22.8), P.world(9, 8), P.world(8.6, -6)], widths: [3, 2.7, 2.7], material: 'concrete' },
    add: [{ ...pair(.765, 1.5, 3.55, 1.35), shutters: '#574846' }, sash(.765, 1.05, '#574846', .8, 1.35), door(.25, white, .3), porch(.05, .5, 1.9, 'shed', 3, { colour: trim, trim, deckColour: '#8d8478', roofRise: .5, stepAt: .5 }), boards('front', .455, .508, .3, 2.4, '#8d4a3b', 'panel'),
      sash(.33, .9, null, 3.6, 1.3, 'right'), pair(.245, 1.25, .8, 1.35, 'right'), pair(.37, 1.25, .8, 1.35, 'right'), sash(.47, .5, null, 1.3, .7, 'right'), sash(.66, .8, null, .7, 1.2, 'right'), stack(P.world(3, .8), 232.997, 7.7, '#8a5b4e', .9, .6)],
    planting: [bush(.77, 1.8, 1.1, '#9d7078', 1.1), bush(.9, 1.2, .7, '#6f8c46', 1)],
  }, 4614],
]);

P = lot(-272.29, 1776.22, -.2, 232.8, 232.8, 31.25);
picture(4693, 'Jackson Street', [-255.93, 1742.4], [
  // White gabled cottage, green metal roof: gabled porch on white posts over dark brick piers, steps cut through the bank to the sidewalk.
  [1003222633, {
    parts: [Q(-4.6, 4.6, 1.5, 7.9, 3.2, 5.2, 'gable', 'u'), Q(-1.6, 4.6, 0, 8, 3.2, 5.6, 'gable', 'v'), Q(-4.6, 4.6, -8, 1.6, 3.1, 4.6, 'gable', 'v')], style: steelRoof(siding('#eff0ee', '#93b092', '#e9ebe7')), fit: Q.raise(.6, '#a9a69e', 'block'), entryWalk: Q.walk(.3, 11, 1.4), driveway: undefined,
    add: [boards('front', .2, .33, .5, 2.1, '#e3d5ab', 'panel'), man(.53, 'front', '#f0f0ee', .95), porch(.0, .72, 2.4, 'gable', 2, { trim, postColour: '#f0f0ec', postTrim: false, postWidth: .3, colour: trim, deckColour: '#7a6655', skirtColour: '#5d4d42', concreteColour: '#8f7c6a', roofRise: 1.35, gableSiding: true, railing: [0, .55], stepAt: .73, skirt: 'lattice', postBase: { colour: '#6f3f38', material: 'brick', width: .55, height: .8, toGrade: true } }),
      sash(.84, 1.15, null, .85, 1.45), ...lights('left', [.25, .6]), ...lights('right', [.35, .7])],
    planting: [bush(.22, 2.6, .5, '#5f8f3c', 2.8)],
  }, 4692],
  // Storybook cottage in weathered blue shingle, grey roofs: twin steep front gables, arched red door, pale brick chimney half lost in shrubs.
  [595365112, {
    parts: [P(-5.6, 4.9, -5.4, 5.7, 2.8, 5.9, 'gable', 'u'), P(-.7, 4.9, -9.1, 9.5, 2.74, 5.7, 'gable', 'v'), P(-3.1, .4, 3, 9.4, 2.4, 4.6, 'gable', 'v', { continuous: true })], extra: { front: -.2 },
    style: siding('#8ea3c4', '#80818a', '#dfe3e6'), fit: base(.25, '#7f8a99', 'block'), driveway: undefined,
    add: [sash(.07, .95, null, .8, 1.4), door(.41, '#97403c', .15), pair(.74, 1.9, .75, 1.4), vent(.735, 4.3, 'front', .35, .6, '#dfe3e6'), stoop(.36, .47, 1), pair(.72, 1.4, .8, 1.35, 'left'), sash(.4, .9, null, .8, 1.35, 'left'), { kind: 'chimney', at: 'front', u: .21, w: 1.2, d: .7, material: 'stone', colour: '#b3aeab', height: 7, datum: 232.8 }],
    planting: [bush(.12, 2.8, 2.6, '#5b7f3e', 1.2), bush(.6, 1.2, 1.1, '#6d9147', 1), shrub(.86, 2, 1.7, 'left', '#4d6e38', 1.6)],
  }, 4561],
]);

P = lot(-274.73, 1717.11, 3.086, 231.2, 231.2, 20.75);
picture(4694, 'Jackson Street', [-255.93, 1742.4], [
  // Cream Cape cottage, slate-grey roof: gabled box bay with three lights, blue door in the corner porch, chimney behind the ridge.
  [136152786, {
    parts: [P(-7.1, 3, -2, 7.3, 2.9, 6.6, 'gable', 'u'), P(2.9, 6.8, -2, 7.3, 2.9, 6.6, 'gable', 'u', { open: true }), P(2.8, 6.75, -1.95, 4, 2.84, 2.9, 'flat', 'u'), P(-3.3, 3, -7.5, -1.9, 2.8, 4.6, 'gable', 'v')], extra: { front: 3.086 }, style: siding('#e8dfbd', '#62656b', trim), fit: inside(base(.4, '#b5ab93', 'stone')), entryWalk: P.walk(3, 9.5), driveway: P.drive(9, -5, 3),
    add: [sash(.147, 1.2, '#68746e', .65, 1.5), { ...glass('front', .49, 3.6, .55, 1.65, trim, [3, 2]), style: 'bay' }, peak(.28, .7, 1.9, .4), { ...porch(.73, .99, 3.2, 'flat', 1, { postAt: 1, colour: trim, trim, stepAt: .2, concreteColour: '#cbbfa3' }), wallAt: P.world(4.9, 4) }, { ...door(.765, '#5f82a5', .35), wallAt: P.world(3.5, 4) }, { ...sash(.9, 1, null, .8, 1.3), wallAt: P.world(5.4, 4) },
      { ...sash(.31, .85, '#3f4a48', 3.8, 1.3, 'right'), gable: true, wallAt: P.world(6.8, 2.7) }, sash(.5, .9, '#3f4a48', .75, 1.4, 'right'), ...lights('left', [.7, .85]), stack(P.world(2.4, 1.6), 231.2, 7.6, '#d8cfb2', .9, .7)],
    planting: [bush(.15, 1.6, .6, '#a0634a', .9), bush(.33, 1.4, .6, '#c08a3e', 1.6), bush(.6, 1.6, .7, '#8c5a4a', 1.4)],
  }, 4560],
]);

P = lot(-475.6, 246.2, 4.744, 232.478, 232.79, 17.75); Q = lot(-476.25, 270.4, 4.707, 231.62, 231.7, 17);
picture(4695, 'Fairchild Street', [-497.39, 274.56], [
  // Pale ranch, warm grey roof: garage gable forward at the right with a white door, porch wall set back beside it, big shrub at the corner.
  [402, {
    parts: [P(-9.6, 9.6, -4.8, 4.8, 2.9, 4.6, 'hip', 'u'), P(3.3, 9.6, .5, 4.85, 2.86, 4, 'gable', 'v')], style: siding('#dfe1dc', '#aaa49c', trim), fit: base(.15), driveway: P.drive(6.4, 4.8, 4.4),
    add: [sash(.12, 1, null, .9, 1.2), sash(.31, 1.1, null, .9, 1.2), door(.4, '#b9a37c', .2), pair(.59, 1.7, .9, 1.2), overhead(.845, 4, 2.1), stoop(.36, .56, 1.3), ...lights('right', [.7])],
    planting: [shrub(.12, 2.4, 1.9, 'right', '#6f8b4b', 1.3)],
  }],
  // Charcoal vinyl ranch, pale grey roof, white windows: cedar garage door and cedar-lined entry at the left.
  [413, {
    parts: [Q(-9.9, 9.9, -5, 4.9, 2.8, 4.7, 'gable', 'u')], style: siding('#5b5d63', '#b7b5b2', '#f0f0ee'), fit: base(.2, '#9b978f', 'block'), driveway: Q.drive(-8.1, 4.9, 3.4),
    add: [overhead(.092, 2.7, 2.15, 'front', '#b8743f'), door(.187, '#5d3a28', .1), boards('front', .008, .02, 0, 2.6, '#a5663c', 'panel'), boards('front', .212, .222, 0, 2.6, '#b8743f', 'panel'), triple(.335, 2.6, .8, 1.45), pair(.54, 1.7, .95, 1.25), sash(.78, 1.1, null, .95, 1.2), ...lights('left', [.4])],
    planting: [bush(.9, 1.6, 1, '#7d9b52', 1.3)],
  }],
]);

P = lot(-476.4, 294.25, 4.743, 230.761, 230.77, 17);
picture(4696, 'Fairchild Street', [-497.39, 274.56], [
  // White board-and-batten ranch, dark slate hip roof, black shutters: garage at the near end, white-railed deck at the door.
  [432, {
    parts: [P(-9.7, 9.7, -4.8, 4.8, 2.8, 4.7, 'hip', 'u')], style: { ...siding('#eff0ec', '#626773', trim), wall: 'wood', details: ['garage-windows'] }, fit: base(.25), driveway: P.drive(-6.6, 4.9, 6),
    add: [overhead(.11, 3.2, 2.1), { ...three(.395, 2.4, .75, 1.4), shutters: '#26282c' }, door(.55, white, .3), sash(.7, .95, '#26282c', .75, 1.35), sash(.88, .9, null, .9, 1.1), porch(.5, .82, 2, 'none', 0, { colour: trim, deckColour: '#8f5c47', concreteColour: '#8f5c47', railing: true, stepAt: .16 })],
    planting: [bush(.92, 1.2, .8, '#6d8a4a', 1)],
  }],
], [
  // Sage-grey ranch, brown-grey roof, dark shutters.
  [444, { ...plain, wall: 'siding', wallColour: '#b8bdb4', roofColour: '#a39186', trim, shutters: '#4a4f4e', porch: 'stoop', shrubs: 'row' }],
]);

P = lot(-522.8, 301.35, 1.598, 230.597, 230.67, 22.75); Q = lot(-523.8, 276.7, 1.606, 231.349, 231.37, 23.75);
picture(4697, 'Fairchild Street', [-497.39, 274.56], [
  // Cream ranch, red-brown hip roofs: two single garage doors in the forward wing, corner-post porch beside it, dark shutters.
  [437, {
    parts: [P(-9.3, 9.1, -3.4, 6.1, 2.9, 4.7, 'hip', 'u'), P(2.4, 9.1, -8.6, -3, 2.84, 3.9, 'gable', 'v'), P(2.2, 9.1, 0, 8.2, 2.9, 4.5, 'hip', 'v')], style: siding('#ddd3b9', '#a77c6c', trim), fit: base(.1), driveway: P.drive(5.7, 8.3, 6),
    add: [overhead(.735, 2.75, 2.1), overhead(.908, 2.75, 2.1), lamp(.822), sash(.13, 1.2, '#46403c', .8, 1.3), sash(.3, 1, '#46403c', .8, 1.3), sash(.42, 1, '#46403c', .8, 1.3), door(.555, white, .1), porch(.47, .62, 2, 'flat', 1, { trim, postAt: 0, postWidth: .22, postColour: '#ddd3b9' })],
    planting: [bush(.21, 1, .7, '#4f6a3c', .8), bush(.37, 1.1, .8, '#4f6a3c', .8)],
  }],
  // Tan-grey ranch, warm grey hip roofs: two white garage doors forward at the left, fanlight door, long dark clipped hedge.
  [423, {
    parts: [Q(-9, 9.2, -2.2, 7.2, 2.9, 4.9, 'hip', 'u'), Q(-5.9, 1.6, -8.6, -2, 2.7, 4.2, 'gable', 'v'), Q(-9, -2.3, 2.5, 8.9, 2.9, 4.5, 'hip', 'v')], style: siding('#d0c9b8', '#a99f92', trim), fit: base(.15), driveway: Q.drive(-5.6, 8.9, 6.4),
    add: [overhead(.105, 2.6, 2.1), overhead(.26, 2.6, 2.1), lamp(.183), door(.405, white, .25), lamp(.45), triple(.53, 2.2, .8, 1.35), sash(.745, .95, null, .9, 1.15), stoop(.375, .45, 1.1), sash(.92, .95, null, .9, 1.15)],
    planting: [.49, .57, .65, .73, .81, .89, .96].map(u => bush(u, 1.8, .85, '#31482c', 1.2)),
  }],
]);

P = lot(-519.7, 251.35, 1.561, 232.485, 232.72, 19.75);
picture(4698, 'Fairchild Street', [-497.39, 274.56], [
  // White ranch on a red-brown brick base, grey hip roofs: brown half-timber surrounds on the front windows, wide garage door at the far end.
  [406, {
    parts: [P(-10.1, 10.1, -6.1, 3.3, 3, 5.1, 'hip', 'u'), P(-10.1, -3.6, -2.9, 6.1, 3, 4.8, 'hip', 'v')], style: siding('#eff1ef', '#a09b94', trim), fit: base(.5, '#a5644c', 'brick'), driveway: P.drive(5, 3.4, 5),
    add: [framed(pair(.165, 1.5, 1.05, 1.35), '#5d3f2e'), boards('front', .119, .127, .1, 1, '#5d3f2e', 'panel'), boards('front', .161, .169, .1, 1, '#5d3f2e', 'panel'), boards('front', .203, .211, .1, 1, '#5d3f2e', 'panel'), boards('front', .119, .211, .02, .1, '#5d3f2e', 'panel'), framed(sash(.365, .85, null, 1.05, 1.3), '#5d3f2e'), door(.5, white, .3), overhead(.75, 4.7, 2.1),
      sash(.24, .7, null, .95, 1.2, 'left'), pair(.506, 1.4, .95, 1.2, 'left'), sash(.74, .8, null, .95, 1.3, 'left')],
    planting: [bush(.43, 1.6, .5, '#5a6b40', .9)],
  }],
]);
P = lot(-238.71, 1818.53, 3.133, 234.948, 235.01, 20.25); Q = lot(-221.73, 1818.65, 3.161, 235.518, 235.56, 20);
picture(4699, 'Clay Street', [-245.27, 1841.64], [
  // Tan clapboard cottage on a cut-stone base, pale hip roof: steep front gable with a round louver, shed porch on brown posts running past the corner.
  [23689590, {
    parts: [P(-4.2, 4.2, -8.4, 3.2, 3.3, 6.4, 'hip', 'v'), P(-2.2, 2.2, 0, 6.2, 3.24, 5.9, 'gable', 'v')], style: siding('#c9b89c', '#bebab2', trim), fit: inside(P.raise(.5, '#cbc4b4', 'stone')), entryWalk: P.walk(.7, 9), driveway: undefined,
    add: [{ ...sash(.1, .9, null, .7, 1.55), wallAt: P.world(-3.3, 3.2) }, { ...sash(.38, .9, null, .7, 1.55), wallAt: P.world(-1, 6.2) }, { ...door(.61, white, .3), wallAt: P.world(.9, 6.2) }, { ...porch(.25, .755, 2.2, 'shed', 3, { colour: '#8d8478', trim, roofRise: .6, postColour: '#6a4c3c', postWidth: .13, concreteColour: '#8d8478', stepAt: .7 }), wallAt: P.world(0, 6.2) }, { kind: 'awning', roofColour: '#bebab2', trim, poly: [[2.1, 8.4], [4.5, 8.4], [4.5, 3.4], [2.1, 3.4]].map(p => P.world(...p)), plane: { origin: P.world(3, 6), elevation: 237.75, gradient: [0, 0] }, supports: [[4.3, 8.2], [4.3, 5.6]].map(p => P.world(...p)) }, vent(.5, 4.2, 'front', .55, .55, '#e4ddcd'),
      sash(.4, .85, null, .7, 1.5, 'left'), sash(.58, .85, null, .7, 1.5, 'left'), ...lights('right', [.3, .55]), stack(P.world(0, -2), 234.948, 7.2, '#a39a90', .5, .5)],
  }],
  // Long white house in the middle of new siding: pale roof, weathered gable end, bare plywood door, flat white garage behind.
  [503544545, {
    parts: [Q(-5.2, 8, -2.1, 9.2, 3, 5.1, 'gable', 'u'), Q(-8.1, -1.6, -9.1, .5, 2.6, 2.65, 'flat', 'u')], extra: { front: 3.161 }, style: { ...siding('#eef0f1', '#c9c9c6', '#f2f2ef'), details: ['garage-windows'] }, fit: base(.25, '#934c3f', 'brick'), driveway: Q.drive(-6.6, .6, 3.2),
    add: [sash(.3, .85, null, .85, 1.5), door(.505, '#b98d66', .1), sash(.665, .85, null, .85, 1.5), sash(.88, .85, null, .85, 1.5), stoop(.46, .55, 1.1), overhead(.093, 2.4, 2.05, 'front', '#f2f2ef', { wallAt: Q.world(-6.6, .5) }), boards('front', .188, .3, 2.45, 2.95, '#a39a8f', 'siding'),
      sash(.56, .75, null, .8, .8, 'left'), boards('left', .66, .705, 1.1, 2.2, '#dddcd6', 'panel'), boards('left', .835, .885, .9, 2.4, '#b9aea1', 'panel')],
  }],
]);

P = lot(-208.55, 1865.86, 6.32, 237.46, 237.44, 20.75); Q = lot(-224.53, 1864.29, 6.263, 236.645, 236.76, 19);
picture(4700, 'Clay Street', [-245.27, 1841.64], [
  // Split-level in grey and white: small gabled bedroom block over the garage, one-storey wing with door and living-room window under a grey roof.
  [852311537, {
    parts: [Q(-5.1, .6, -5.6, 5.6, 4.1, 5.5, 'gable', 'v'), Q(.5, 5.2, -5.6, 3.9, 2.95, 4.5, 'gable', 'u')], style: siding('#ecedeb', '#a0a1a3', trim), fit: base(.15), driveway: Q.drive(-1.8, 5.7, 3.2),
    add: [boards('front', 0, .552, 1.75, 4, '#8f959d'), boards('front', .56, 1, .05, 2.9, '#8f959d'), boards('front', 0, .13, .05, 1.7, '#8e5b4d', 'brick'), overhead(.33, 2.7, 1.6), pair(.27, 2, 2.35, 1.2), vent(.27, 4.4, 'front', .45, .45), door(.63, white, .2), glass('front', .82, 2.1, .85, 1.35, trim, [3, 1]), stoop(.58, .7, 1.2),
      sash(.8, .85, null, 1.1, 1, 'right'), vent(.57, 3.5, 'right', .4, .4), ...lights('left', [.4])],
  }],
]);

P = lot(-255.64, 1865.43, .0466, 235.9, 235.89, 21.5);
picture(4701, 'Clay Street', [-245.27, 1841.64], [
  // Tan bungalow whose broad gable faces Clay Street: porch under the roof on brick columns, white panelled balustrade, three small lights in the gable, steps down the bank.
  [477679183, {
    parts: [P(-4.85, 4.85, -2.5, 9.75, 3.5, 7, 'gable', 'v', { continuous: true, wallBase: 239.35, stepWalls: true }), P(-4.85, 4.85, -9.75, .5, 3.45, 6.1, 'hip', 'v')], extra: { front: .0466 }, style: mainPorch(siding('#bbaa95', '#928d86', '#ece7da')), fit: inside(P.raise(.75, '#8c7d6f', 'block')), entryWalk: P.walk(-1.2, 11), driveway: undefined,
    add: [under(0, 1, 2.3, 3, { eave: 3.5, datum: 235.9, beamHeight: .4, colour: '#eeebe2', postWidth: .45, postColour: '#7d5a4e', postTrim: false, railing: true, solidRail: true, stepAt: .37, skirt: 'lattice', deckColour: '#a39a8d', postBase: { colour: '#7d6a60', material: 'brick', width: .7, height: .95, toGrade: true } }),
      door(.17, '#e8e2d4', .25), { ...pair(.5, 1.7, .6, 1.5), shutters: '#6d6a68' }, { ...three(.51, 2, 4.3, .9), gable: true, wallAt: P.world(0, 9.75) }, sash(.66, .8, null, .7, 1.6, 'left'), pair(.79, 1.3, .7, 1.5, 'left'), sash(.3, .85, null, .7, 1.4, 'left'), ...lights('right', [.3, .6])],
    planting: [shrub(.8, 1.8, 1.3, 'left', '#44592f', 1.1), shrub(.6, 1.8, 2.1, 'left', '#6d8c40', 3)],
  }],
]);

P = lot(-256.22, 1818.58, 3.138, 234.572, 234.67, 20.25); Q = lot(-283.92, 1817.37, 3.154, 233.848, 233.95, 21.5);
picture(4702, 'Clay Street', [-245.27, 1841.64], [
  // White clapboard cottage under twin mauve-brown hip roofs: porch beneath the main roof on painted-brick posts, black rail, dark door, red roses at the corner.
  [868418475, {
    parts: [P(-5.05, 3.5, -8.1, 8.1, 3.9, 7, 'hip', 'v'), P(-1, 5.1, -8.1, 2.8, 3.84, 6.4, 'hip', 'v')], style: mainPorch(siding('#eceee9', '#b2998c', '#f1efe6')), fit: inside(P.raise(.85, '#c2c4c5', 'brick')), entryWalk: P.walk(1.4, 10.5), driveway: P.drive(7.6, -4, 3, 20.2),
    add: [under(0, .84, 2.6, 2, { eave: 3.9, datum: 234.572, beamHeight: .45, postWidth: .55, postColour: '#c6c8c9', postTrim: false, colour: '#f1efe6', balusterColour: '#2a2a2c', railing: true, stepAt: .66, skirt: 'lattice', deckColour: '#a87b62', concreteColour: '#cdbf9f' }),
      framed(sash(.3, 1.1, null, .7, 1.6), '#2d2e32'), door(.62, '#2d2e32', .3), { ...framed(sash(.93, 1, null, .6, 1.6), '#2d2e32'), wallAt: P.world(4.3, 2.8) }, ...[[.46, 1.55], [.66, 1.55], [.83, 1.55]].map(([u, h]) => framed(sash(u, .6, null, .7, h, 'right'), '#2d2e32'))],
    planting: [bush(.8, 1.8, 1.2, '#b8443f', 1.6), bush(.52, 2, 1, '#5a7139', 2.6)],
  }],
  // Tall white farmhouse, pale steel hip roof with steep cross gables, long side porch on slim posts, low rear wing.
  [766313384, {
    parts: [Q(-.4, 10.6, -5.9, 9.15, 5.1, 8.9, 'hip', 'v'), Q(4.8, 10.65, 1.5, 8, 5.04, 7.9, 'gable', 'u'), Q(-.4, 5.6, 3, 9.2, 5.04, 7.6, 'gable', 'v'), Q(-14.4, -1.3, -9.1, .3, 3.2, 5.4, 'gable', 'u')], style: steelRoof(siding('#e9edf1', '#dbe1e6', trim)), fit: inside(base(.35)), storeys: 2, driveway: undefined,
    add: [{ ...porch(.07, .415, 3.4, 'shed', 5, { colour: trim, trim, roofRise: .5, postWidth: .12, stepAt: .3 }), face: 'right' }, sash(.155, .95, null, 3.1, 1.6, 'right'), sash(.35, .75, null, 3.3, 1.1, 'right'), door(.1, white, .1, 'right'), sash(.2, 1.2, null, .7, 1.5, 'right'), glass('right', .37, 1.3, 1.1, .9, trim, [2, 1]), door(.455, white, .1, 'right'),
      ...[.59, .765, .825].map(u => sash(u, .8, null, 3.1, 1.5)), sash(.6, .9, null, .8, 1.5), sash(.8, .9, null, .8, 1.5), vent(.22, 6.4, 'right', .5, .5, '#dfe5ea'), ...lights('front', [.12, .35])],
  }, 4728],
]);

P = lot(-969.36, 2084.99, .026, 228.094, 228.33, 18.25); Q = lot(-988.2, 2085.88, 0, 227.546, 227.69, 18.75);
picture(4703, 'Rosewood Lane', [-990.1, 2064.87], [
  // White lap-sided ranch, mauve-brown shingles: two slider windows in the near gable, copper-red maple and low hedge across the front.
  [1573160838, {
    parts: [P(-7.7, 7.7, -4.6, 4.6, 2.6, 4.5, 'gable', 'u')], style: siding('#f0f0ee', '#a8958e', trim), fit: base(.15), driveway: P.drive(-5.5, 4.7, 3.2),
    add: [glass('right', .27, 1.5, 1.15, .75, trim, [2, 1]), glass('right', .73, 1.2, 1.15, .75, trim, [2, 1]), pair(.62, 1.5, .8, 1.2), sash(.85, 1, null, .8, 1.2), door(.42, white, .1)],
    planting: [bush(.66, 5, 4.2, '#7a4148', 4.4), bush(.3, 2.2, .8, '#57733d', 1.4)],
  }],
  // Ranch with an orange-red brick front, white siding and blue-grey hip roof: double pair of garage doors set back at the left, sheltered entry by the corner.
  [1694073239, {
    parts: [Q(-2.4, 8.2, -5.9, 5.9, 2.8, 4.7, 'hip', 'u'), Q(-8.2, -1.5, -5.9, 3.7, 2.74, 4.2, 'hip', 'u')], style: siding('#eff0ee', '#8f929b', trim), fit: base(.3), driveway: Q.drive(-5.3, 3.8, 5.8),
    add: [overhead(.105, 2.5, 2.1), overhead(.275, 2.5, 2.1), boards('front', .358, .72, -.05, 2.5, '#b9583d', 'brick'), pair(.46, 2, .8, 1.3), door(.765, white, .3), boards('front', .835, .87, 0, 2.5, trim, 'panel'), sash(.94, .95, null, .8, 1.3), stoop(.725, .85, 1.2), sash(.4, .9, null, .9, 1.2, 'right'), stack(Q.world(2.6, -1), 227.546, 5.2, '#8b7f76', 1, .6)],
    planting: [bush(.41, .9, .5, '#5f8147', .7), bush(.68, 1.1, .5, '#5f8147', .7)],
  }, 4704],
]);

P = lot(-1006.36, 2086.31, .023, 226.66, 226.77, 19); Q = lot(-1025.55, 2087.7, .026, 225.516, 225.77, 20.25);
picture(4704, 'Rosewood Lane', [-990.1, 2064.87], [
  // Taupe ranch, grey hip roof, slate shutters: white metal carport over the end of the drive, plain wooden deck at the door.
  [1525218132, {
    parts: [P(-8.1, 8.1, -4.7, 4.7, 2.8, 4.7, 'hip', 'u')], style: siding('#c9bfae', '#8d8b8b', trim), fit: base(.4), driveway: { path: [[-1001.2, 2068], [-1001.7, 2074], [-1002.2, 2080.7]], widths: [3.4, 3.2, 3.2], material: 'concrete' },
    add: [{ ...pair(.15, 1.6, .9, 1.1), shutters: '#6b7080' }, { ...pair(.4, 1.6, .9, 1.1), shutters: '#6b7080' }, door(.62, white, .3), sash(.85, 1, '#6b7080', .9, 1.2), porch(.55, .92, 1.9, 'none', 0, { colour: '#8a7462', concreteColour: '#8a7462', railing: true, stepAt: .3 }), sash(.57, .7, null, .9, 1.1, 'left'),
      { kind: 'awning', roofColour: '#d5dadb', trim: '#c9ced0', poly: [[-6, 11], [-1, 11], [-1, 5.6], [-6, 5.6]].map(p => P.world(...p)), plane: { origin: P.world(-3.5, 8.3), elevation: 229.2, gradient: [0, 0] }, supports: [[-5.8, 10.8], [-1.2, 10.8], [-5.8, 5.9], [-1.2, 5.9]].map(p => P.world(...p)) }],
  }],
]);

P = lot(-1015.94, 2040.57, 3.134, 223.97, 224.18, 20); Q = lot(-997.48, 2041.13, 3.163, 225.341, 225.6, 19.25);
picture(4705, 'Rosewood Lane', [-990.1, 2064.87], [
  // Split-level, slate hip roofs: pinkish upper storey with mauve shutters, brown brick below, white-railed deck shaded by two dark canopies, white siding at the end.
  [1629135689, {
    parts: [P(-7.7, .8, -2.4, 6.8, 5, 6.6, 'hip', 'u'), P(.6, 7.6, -6.8, 6.75, 3.85, 5.6, 'hip', 'v')], style: siding('#e6e4e0', '#797a80', trim), fit: inside(base(.2)), storeys: 2, driveway: undefined,
    add: [boards('front', .005, .545, 1.95, 3.6, '#dcc4bd'), boards('front', .005, .545, 0, 1.92, '#80503f', 'brick'), boards('front', .56, .985, 0, 2.4, '#80503f', 'brick'), ...[.13, .36].map(u => ({ ...pair(u, 1.4, 2.15, 1.15), shutters: '#6a4a48' })), glass('front', .3, 1.5, .6, 1.1), man(.61, 'front', white), glass('front', .78, 2.2, .6, 1.4, trim, [2, 1]),
      porch(.18, .97, 2.6, 'none', 0, { colour: trim, deckColour: '#8f8478', concreteColour: '#8f8478', railing: true, stepAt: .42 }), ...[[-4.2, -1.4], [1, 5.4]].map(([a, b]) => ({ kind: 'awning', roofColour: '#5b5651', trim: '#3a3938', poly: [[a, 9], [b, 9], [b, 6.9], [a, 6.9]].map(p => P.world(...p)), plane: { origin: P.world((a + b) / 2, 8), elevation: 227.55, gradient: [0, 0] }, supports: [[a + .1, 8.9], [b - .1, 8.9]].map(p => P.world(...p)) }))],
    planting: [bush(.06, 1.8, 1.6, '#6f9340', 4.6), bush(.2, 1.3, 1.3, '#6f9340', 4.8)],
  }, 4706],
]);
picture(4706, 'Rosewood Lane', [-990.1, 2064.87], [
  // Tan brick and white siding ranch, grey-brown roof: high slider windows, three-light bay by the door, tall tan brick chimney against the garage gable.
  [1524917265, {
    parts: [Q(-9.6, 9.6, -3.4, 5.9, 2.8, 4.9, 'gable', 'u'), Q(2.3, 9.6, -3.4, 6, 2.7, 4.3, 'gable', 'v'), Q(-3.9, 1, -6.1, -3.2, 2.6, 3.2, 'gable', 'v')], extra: { front: 3.163 }, style: siding('#eff0ef', '#a3958d', trim), fit: base(.1), driveway: Q.drive(5.9, 6.1, 5.4),
    add: [wainscot('front', .002, .385, 1.35, '#bf9164'), glass('front', .103, 1.9, 1.5, .7, trim, [2, 1]), glass('front', .303, 1.9, 1.5, .7, trim, [2, 1]), door(.418, white, .1), boards('front', .443, .456, 0, 2.5, '#bf9164', 'brick'), three(.535, 2.5, .85, 1.2), stoop(.39, .6, 1), overhead(.885, 2.4, 2.1),
      boards('front', .672, .758, 0, 2.55, '#c0935f', 'brick'), stack(Q.world(4.05, 5.55), 225.341, 5.6, '#c0935f', 1.6, .75), ...lights('left', [.4])],
  }, 4705],
]);

// ================================================= Light rows redone in full, 27 December 2026, nearest the square first

// Each roof section keeps its whole rectangle, across notches in the outline.
const whole = parts => parts.map(p => ({ ...p, continuous: true }));
// The roof reaches over a porch cut into the walls.
const roofed = (fit, roofOutline) => ({ ...fit, roofOutline });
// A chimney standing outside the wall, from the ground up.
const outside = (chimney, base) => ({ ...chimney, base });

picture(4571, 'Walnut Street', [-46.93, 1597.36], [
  // White low-gabled two-storey bungalow with blue-grey window frames and a tall sided chimney.
  [766173153, { style: { ...plain, wall: 'siding', wallColour: white, roofColour: '#8f8379', trim: '#90a1af', chimney: 'stone', form: 'two-storey', storeys: 2 }, parts: sections(-1.573, 237.36, [-70.74, 1568.78, 9.3, 10.2, 5.7, 6.6, 'gable', 'w', { stepWalls: true }], [-65.54, 1568.82, 3.3, 10.1, 3.05, 4.1], [-69.65, 1562.48, 11.5, 3, 2.95, 3.9, 'gable', 'd']), outline: [[-63.88, 1573.87], [-75.38, 1573.89], [-75.41, 1560.99], [-63.91, 1560.97]], fit: { ...base(.4, '#8a5a48', 'brick'), wallEaves: 'split' },
    add: [stack([-66.18, 1573.37], 237.36, 7.3, '#eeeeea', 1.1, .7, 'siding'), stack([-72.19, 1570.68], 237.36, 7.1, '#eeeeea', .9, .7, 'siding'), kitThree(.16, 1.9, .8, 1.4, 'back'), kitPair(.5, 1.3, .8, 1.4, 'back'), kitThree(.14, 1.7, 3.9, 1.05, 'back'), sash(.42, 1.1, null, 3.75, 1.3, 'back'), sash(.68, .9, null, 3.75, 1.3, 'back'), sash(.1, 1.3, null, .8, 1.5, 'left'), kitThree(.42, 2.3, .9, 1.3, 'left'), sash(.67, 1.1, null, .8, 1.5, 'left'), kitGlass('left', .885, 2.6, .85, 1.45, '#90a1af', [4, 3]), { ...kitThree(.3, 1.7, 3.95, 1.1, 'left'), wallAt: [-66.09, 1570.0] }, { ...kitPair(.6, 1.5, 3.95, 1.1, 'left'), wallAt: [-66.1, 1566.13] }, kitGlass('front', .18, 3.2, .85, 1.45, '#90a1af', [4, 3]), door(.48, '#eeeeea', .5), kitGlass('front', .78, 3.4, .85, 1.45, '#90a1af', [4, 3]), { ...kitThree(.38, 2, 3.95, 1.1), wallAt: [-68.27, 1563.68] }, { ...kitThree(.78, 2, 3.95, 1.1), wallAt: [-72.87, 1563.69] }, { ...sash(.38, .8, null, 4, 1.1, 'right'), awning: { colour: '#eeeeea', stripe: '#cfd3d4' } }, { ...kitGlass('right', .62, 3.4, 4, .85, '#90a1af', [5, 1]), awning: { colour: '#eeeeea', stripe: '#cfd3d4' } }, sash(.84, 1, null, 3.75, 1.4, 'right'), ...lights('right', [.3, .55, .8], .9, .9, 1.3)] }, 4595, 5603],
]);
P = lot(-83.49, 1589.41, 1.568, 236.42, 236.42, 34.75);
picture(4570, 'Walnut Street', [-46.93, 1597.36], [
  // White garage on the lane under a white ribbed roof: two bays to the west, gable to the south.
  [935454045, {
    parts: whole([P(-5, 5, -4.2, 4.2, 3.1, 4.6, 'gable', 'u')]),
    outline: [[-5.03, -4.23], [5.03, -4.23], [5.03, 4.23], [-5.03, 4.23]].map(p => P.world(...p)), style: steelRoof(siding('#efefeb', '#e2e4e5', trim)), fit: inside(base(.1)),
    add: [overhead(.27, 3.1, 2.05, 'back', '#dfdfdb'), overhead(.73, 3.1, 2.05, 'back', '#dfdfdb'), man(.3), sash(.65, .8, null, 1, 1.1), man(.8, 'left'), vent(.5, 3.45, 'left', .4, .4), vent(.5, 3.45, 'right', .4, .4)],
  }, 4571, 4864],
]);

P = lot(368.38, 1703.59, 4.691, 238.83, 238.83, 21.75);
picture(4553, 'Webster Street', [328.17, 1644], [], [
  // Four storeys of tan brick stepping back from Elm Street: small and wide bronze windows in each step, blank walls to the north, plant boxes on the flat roof.
  [969608237, { ...brick('#cdb193', '#d8d6cf', '#cbb79a'), form: 'commercial', roof: 'flat', roofMaterial: 'membrane' }, { kind: 'apartments', from: 'house', storeys: 4,
    parts: whole([P(-11.8, 10.2, -10.2, 7.2, 10.3, 10.3, 'flat'), P(-17.2, -11.7, -10.1, -2.7, 10.3, 10.3, 'flat'), P(-13.7, -11.7, -2.7, 4.7, 10.3, 10.3, 'flat'), P(-11.8, 2.9, 7.1, 10.05, 10.3, 10.3, 'flat'), P(-11.8, -4.3, 10, 12, 10.3, 10.3, 'flat'), P(-4.5, 17.3, -11.9, 2.95, 10.3, 10.3, 'flat')]),
    outline: [[-17.23, -10.13], [-11.83, -10.13], [-11.83, -10.23], [-4.53, -10.23], [-4.53, -11.93], [17.33, -11.93], [17.33, 2.98], [10.23, 2.98], [10.23, 7.23], [2.93, 7.23], [2.93, 10.08], [-4.27, 10.08], [-4.27, 12.03], [-11.83, 12.03], [-11.83, 4.73], [-13.73, 4.73], [-13.73, -2.67], [-17.23, -2.67]].map(p => P.world(...p)),
    fit: { ...base(.2, '#b89c80', 'brick'), wallEaves: 'split' },
    add: [...[1.15, 3.65, 6.15, 8.6].flatMap(y => [...[.205, .43, .632, .85].map(u => framed(sash(u, .75, null, y, 1.05), '#5a5148')), ...[.32, .53, .733, .94].map(u => framed(pair(u, 1.5, y - .1, 1.25), '#5a5148')),
      ...[.12, .3, .5, .66, .77].map(u => framed(pair(u, 1.5, y - .1, 1.25, 'back'), '#5a5148')), ...[.3, .7].map(u => framed(sash(u, .9, null, y, 1.1, 'right'), '#5a5148'))]), door(.68, '#4c453e', .8)] }],
]);

P = lot(110.02, 1875.87, 6.275, 238.51, 238.51, 30.25);
picture(4611, 'North Washington Street', [149.91, 1901.51], [
  // Low mottled-brick office under a white metal gable: slit windows, dark plank panel in the peak, red timber ramp to the double door on the yard side.
  [399969018, {
    kind: 'commercial', from: 'house', parts: whole([P(-11.5, 11.5, -5.8, 5.7, 3.1, 5.2, 'gable', 'u')]),
    outline: [[-11.53, -5.83], [11.53, -5.83], [11.53, 5.73], [-11.53, 5.73]].map(p => P.world(...p)), style: { ...steelRoof(brick('#a5826a', '#ecece9', trim)), form: 'commercial' }, fit: inside(base(.1)),
    add: [wainscot('back', 0, 1, .55, '#b98a74'), wainscot('left', 0, 1, .55, '#b98a74'), ...[.075, .17, .345, .71, .855].map(u => glass('back', u, .42, 1.15, 1.65, '#4d443d')), { ...glass('back', .487, 2, .75, 2.05, '#2f2b29', [2, 1]) }, ...[.08, .41, .68, .93].map(u => glass('left', u, .42, 1.2, 1.55, '#4d443d')),
      glass('back', .84, .8, 0, .4, '#e4e2dc'), glass('left', .08, .8, 0, .4, '#e4e2dc'), { ...glass('left', .42, 1.9, 3.15, 1.15, '#3f342f'), gable: true }, drain(.97, 'back'),
      porch(.3, .56, 1.5, 'none', 0, { face: 'back', colour: '#8f4a38', deckColour: '#8f5a44', concreteColour: '#8f4a38', railing: true, stepAt: .9 }), porch(.04, .3, 1.5, 'none', 0, { face: 'back', colour: '#8f4a38', deckColour: '#8f5a44', concreteColour: '#8f4a38', railing: true, stepAt: .1 }),
      ...[.1, .3, .7, .9].map(u => glass('front', u, .42, 1.2, 1.55, '#4d443d')), man(.5, 'front', '#5a524a'), ...[.2, .5, .8].map(u => glass('right', u, .42, 1.2, 1.55, '#4d443d'))],
  }, 5449, 6211],
]);

P = lot(-105.37, 1568.81, 6.280, 237.25, 237.25, 15);
picture(4595, 'West Calhoun Street', [-140.91, 1549.53], [
  // White steep-gabled house under charcoal shingles: attic light in the front gable, square-posted porch over white lattice, cross gable down the side.
  [307274692, {
    storeys: 1.5, parts: whole([P(-3.1, 5, -7.4, 5.7, 3.65, 7.7, 'gable', 'v'), P(-5.15, 5.1, -5, .95, 3.6, 7.1, 'gable', 'u')]), style: siding('#f0f0ed', '#55575c', trim), fit: P.raise(.85, '#dcdbd5', 'block'),
    outline: [[-3.1, 5.7], [5, 5.7], [5, -7.4], [-5.15, -7.4], [-5.15, .95], [-3.1, .95]].map(p => P.world(...p)), entryWalk: P.walk(.5, 8.6),
    add: [porch(.205, 1, 2.1, 'shed', 3, { roofRise: .75, colour: trim, postWidth: .34, railing: true, stepAt: .45, skirt: 'lattice', skirtColour: '#f2f2ee', deckColour: '#a9a69e' }), sash(.48, .9, null, .75, 1.6), door(.68, '#e9e9e4', .5), sash(.9, .8, null, .75, 1.6), gableLight(.6, .7, 3.6, 1.3),
      sash(.17, .85, null, .95, 1.5, 'right'), glass('right', .17, .8, -.7, .5, trim, [2, 1]), sash(.42, .6, null, .75, 1.6, 'right'), sash(.62, .9, null, .8, 1.5, 'right'), gableLight(.58, .8, 3.3, 1.2, 'right'), sash(.88, .8, null, .95, 1.3, 'right'), ...lights('left', [.25, .55, .85], .85, .8, 1.5), ...lights('back', [.3, .7])],
    planting: [bush(.9, 2.2, .9, '#4d6a35', 2.8), shrub(.36, 1.8, 2.2, 'right', '#64863c', 1.1)],
  }, 4571],
]);

P = lot(407.95, 1529.20, 3.139, 238.40, 238.40, 15.75);
picture(4767, 'West Calhoun Street', [376.71, 1546.3], [
  // Yellow two-and-a-half storey house: cross gables closed by skirt roofs, a porch the width of the front on white block piers with brick caps, lattice below.
  [917024187, {
    storeys: 2, parts: whole([P(-5.2, 5.2, -6.8, 6.8, 6.4, 10.3, 'gable', 'v'), P(-5.3, 5.3, -3.7, 3.7, 6.34, 10.1, 'gable', 'u')]),
    outline: [[-5.33, -3.73], [-5.23, -3.73], [-5.23, -6.83], [5.23, -6.83], [5.23, -3.73], [5.33, -3.73], [5.33, 3.73], [5.23, 3.73], [5.23, 6.83], [-5.23, 6.83], [-5.23, 3.73], [-5.33, 3.73]].map(p => P.world(...p)), style: siding('#ecd796', '#8f9294', trim), fit: inside(P.raise(1, '#b9b3a4', 'block')), entryWalk: P.walk(-2.6, 11),
    add: [porch(0, 1, 2.7, 'shed', 4, { roofRise: .75, colour: '#f0f0ec', postColour: '#8a5646', postTrim: false, postWidth: .42, postBase: { colour: '#efefea', material: 'block', width: .66, height: .9, toGrade: true }, railing: true, solidRail: true, stepAt: .24, treadWidth: 1.7, skirt: 'lattice', skirtColour: '#f0f0ec', deckColour: '#a19d94' }),
      sash(.27, .95, null, .7, 1.5), door(.43, '#efefea', .5), glass('front', .72, 2.2, .7, 1.5, trim, [3, 1]), sash(.27, .95, null, 3.45, 1.4), sash(.68, .95, null, 3.45, 1.4), { ...three(.5, 2, 6, .95), gable: true },
      ...lights('left', [.3, .72], .95, 3.45, 1.4), ...lights('left', [.3, .7], .95, .75, 1.5), { ...pair(.5, 1.4, 5.75, 1, 'left'), gable: true, wallAt: P.world(-5.3, 0) },
      glass('right', .33, 2.2, .75, 1.6, trim, [3, 1]), sash(.64, 1.1, null, .75, 1.6, 'right'), sash(.85, .8, null, .8, 1.4, 'right'), sash(.13, .7, null, 3.4, 1.3, 'right'), sash(.3, .55, null, 3.7, .7, 'right'), sash(.42, .7, null, 3.4, 1.4, 'right'), sash(.64, 1.1, null, 3.4, 1.4, 'right'), pair(.85, 1.4, 3.4, 1.4, 'right'),
      ...lights('back', [.25, .75], .9, 3.45, 1.4), ...lights('back', [.3, .8], .9, .8, 1.4)],
  }, 4588, 4453],
]);

P = lot(-163.47, 1681.71, 1.556, 233.91, 233.91, 29.5);
picture(4679, 'Webster Street', [-170.03, 1644.81], [
  // White ribbed-metal garage at the end of the gravel, blank to the street, its door on the alley side.
  [457102505, {
    parts: whole([P(-3.8, 3.8, -2.6, 2.6, 2.35, 3.2, 'gable', 'u')]),
    outline: [[-3.83, -2.63], [3.83, -2.63], [3.83, 2.63], [-3.83, 2.63]].map(p => P.world(...p)), style: { ...steelRoof(siding('#eeeeec', '#e3e5e6', '#e9e9e6')), wall: 'metal' }, fit: inside(base(.05)),
    add: [overhead(.5, 2.7, 2, 'left', '#e9e9e6'), man(.8, 'back', '#e9e9e6')],
  }, 4680],
]);

P = lot(-120.49, 1478.68, 6.281, 238.04, 238.04, 15.25);
picture(4573, 'Cooper Street', [-156.35, 1458.11], [
  // Weathered white bungalow: one long grey slope runs out over the porch on red brick piers; shed dormer, red chimney, tan shutters in the west gable.
  [168486515, {
    parts: whole([P(-3.2, 6.9, -8.8, 9, 3.5, 8.1, 'gable', 'u')]), style: mainPorch(siding('#ebe8df', '#918d87', trim)), fit: roofed(inside(P.raise(.8, '#d6d2c8', 'block')), [[-3.23, -8.83], [6.93, -8.83], [6.93, 9.03], [-3.23, 9.03]].map(p => P.world(...p))),
    outline: [[-3.2, 9], [6.9, 9], [6.9, -8.8], [-3.2, -8.8]].map(p => P.world(...p)), entryWalk: P.walk(1.8, 10.4),
    add: [under(0, 1, 2.9, 4, { eave: 3.5, datum: 238.04, beamHeight: .35, postColour: '#a54a38', postTrim: false, postWidth: .5, postBase: { colour: '#a54a38', material: 'brick', width: .62, height: .75, toGrade: true }, railing: true, stepAt: .5, deckColour: '#a59f94' }),
      pair(.22, 1.7, .7, 1.45), door(.5, '#e4e0d4', .5), pair(.8, 1.7, .7, 1.45), { kind: 'dormer', face: 'front', u: .42, style: 'shed', w: 3.4, wallHeight: .95, rise: .45, layout: 'triple-vertical', windowHeight: .65 },
      { ...pair(.27, 1.5, .95, 1.4, 'right'), shutters: '#a98a52' }, { ...sash(.42, .85, '#a98a52', .95, 1.4, 'right') }, sash(.52, .8, null, .95, 1.4, 'right'), { ...pair(.46, 1.4, 3.75, 1.15, 'right'), gable: true, shutters: '#a98a52' }, glass('right', .31, .7, -.65, .45),
      ...lights('left', [.3, .55, .8], .9, .9, 1.35), { ...pair(.5, 1.4, 3.75, 1.15, 'left'), gable: true }, ...lights('back', [.25, .75]), outside(stack(P.world(-3.3, 3.7), 238.04, 7.4, '#a5452f', .6, 1.1), 238)],
    planting: [bush(.93, 2, 1.1, '#55702f', -1.6)],
  }, 5618],
]);

P = lot(-160.30, 1526.76, 3.139, 236.57, 236.57, 20);
picture(4598, 'West Calhoun Street', [-140.91, 1549.53], [
  // Old brick house painted blue-grey: arched windows with white hoods in the west gable, a front cross gable, turned porch posts and a two-window bay.
  [290904596, {
    storeys: 1.5, parts: whole([P(-6.6, 6.7, -4.7, 4.7, 4.4, 8.6, 'gable', 'u'), P(2, 6.2, -.5, 5.1, 4.34, 7.7, 'gable', 'v')]),
    outline: [[-6.63, -4.73], [6.73, -4.73], [6.73, 4.73], [6.23, 4.73], [6.23, 5.13], [1.97, 5.13], [1.97, 4.73], [-6.63, 4.73]].map(p => P.world(...p)), style: brick('#a5aeba', '#98938c', trim), fit: inside(P.raise(.5, '#8f97a2', 'stone')), entryWalk: P.walk(1.4, 7),
    add: [{ ...sash(.12, .85, null, .8, 1.65), ...arch }, { ...sash(.36, .85, null, .8, 1.65), ...arch }, door(.72, '#e3e1da', .6), { ...sash(.88, .85, null, .8, 1.65), ...arch }, porch(.66, .96, 1.9, 'shed', 3, { roofRise: .55, colour: trim, braces: true, railing: true, stepAt: .2, deckColour: '#8f8b84' }), { ...gableLight(.81, .75, 4.2, 1.35) },
      ...[.31, .48].map(u => ({ ...gableLight(u, .75, 3.8, 1.45, 'left'), ...arch })), ...[.24, .56, .75].map(u => ({ ...sash(u, .85, null, .8, 1.6, 'left'), ...arch, awning: { colour: '#ecebe4', stripe: '#a98f7e' } })),
      ...[.36, .6].map(u => ({ ...sash(u, .85, null, .85, 1.75, 'right'), ...arch })), gableLight(.5, .7, 3.8, 1.35, 'right'), ...lights('back', [.2, .5, .8], .85, .85, 1.5), stack(P.world(-.9, 0), 236.57, 9.3, '#a45f4a', .55, .55)],
    planting: [shrub(.12, 2.4, 2.2, 'left', '#4f7032', 1), shrub(.6, 2.8, 1.9, 'left', '#56773a', 1), shrub(.93, 1.7, 1.8, 'left', '#6d8b43', 1)],
  }, 5324],
]);

P = lot(-176.00, 1570.19, 6.280, 236.10, 236.10, 16.25);
picture(5325, 'West Calhoun Street', [-191.78, 1549.97], [
  // Narrow white house with a steep front gable: twin window and white door behind a low brick terrace wall, an upstairs wall standing out of the east slope.
  [909794690, {
    storeys: 2, parts: whole([P(-3.05, 3.05, -6, 6, 2.95, 7.3, 'gable', 'v'), P(-2.6, .1, -5.9, 4.3, 5.75, 7.1, 'shed', 'v', { eaves: [5.75, 7.1] })]),
    outline: [[-3.08, -6.03], [3.08, -6.03], [3.08, 6.03], [-3.08, 6.03]].map(p => P.world(...p)), style: siding('#e8e9e8', '#95908b', trim), fit: inside(base(.3)), entryWalk: P.walk(1, 7.5),
    add: [pair(.3, 1.45, .95, 1.15), { ...door(.665, white, .4), w: 1 }, lamp(.84), porch(0, 1, 1.5, 'none', 0, { colour: '#7d4538', railing: true, solidRail: true, stepAt: .66, concreteColour: '#a8a39a' }), gableLight(.5, .6, 4.4, .9),
      pair(.92, 1, .95, 1.2, 'left'), boards('left', .52, .85, 0, 2.55, '#d9cdb8'), { ...sash(.72, .85, null, 3.9, 1.3, 'left'), wallAt: P.world(-2.6, 2.6) }, { ...sash(.35, .85, null, 3.9, 1.3, 'left'), wallAt: P.world(-2.6, -1.8) }, sash(.2, .9, null, .9, 1.2, 'left'), sash(.3, .9, null, 1, 1.2, 'right'), ...lights('back', [.3, .7])],
  }, 4596, 4597],
]);

P = lot(413.59, 1456.34, 1.566, 239.29, 239.29, 15);
picture(4589, 'Vine Street', [429.87, 1492.9], [
  // Pale yellow cottage: green shingles run down over the front porch on white posts and tan stone piers, white rails and lattice; a board fence along the side.
  [726881499, {
    parts: whole([P(-4.4, 4.4, -4.5, 4.7, 2.9, 5, 'gable', 'u')]), style: mainPorch(siding('#ece2a6', '#73886d', trim)), fit: inside(P.raise(.75, '#b9b2a2', 'stone')),
    outline: [[-4.4, 4.7], [4.4, 4.7], [4.4, -4.5], [-4.4, -4.5]].map(p => P.world(...p)), entryWalk: P.walk(-1.6, 6),
    add: [under(0, 1, 2.2, 4, { eave: 2.9, datum: 239.29, postColour: '#eeeeea', postTrim: false, postWidth: .3, postBase: { colour: '#a8987e', material: 'stone', width: .5, height: .6, toGrade: true }, railing: true, stepAt: .32, skirt: 'lattice', deckColour: '#a9a69e' }),
      sash(.2, .9, null, .6, 1.4), door(.42, '#eeeeea', .5), sash(.72, 1.2, null, .6, 1.4), sash(.36, .9, null, .8, 1.3, 'right'), sash(.68, .9, null, .8, 1.3, 'right'), sash(.16, 1.1, null, .9, 1.2, 'left'), sash(.42, .8, null, 1, 1.15, 'left'), sash(.68, .8, null, 1, 1.15, 'left'), ...lights('back', [.3, .7]),
      fence([P.world(-7.4, .6), P.world(-7.4, -4.4)], 1.5, '#8d745a'), fence([P.world(-7.4, .6), P.world(-4.6, .6)], 1.5, '#8d745a')],
  }, 5215],
]);
P = lot(-193.07, 1703.91, 3.148, 233.31, 233.31, 34.5);
picture(4615, 'Jackson Street', [-184.42, 1741.25], [
  // Arched steel cover at the end of the concrete drive: pale ribbed roof, tan ribbed sides and back, the whole front open and dark.
  [838264644, {
    parts: whole([P(-2.66, 2.66, -4.24, 4.24, 2.25, 2.95, 'gable', 'v')]),
    outline: [[-2.69, -4.27], [2.69, -4.27], [2.69, 4.27], [-2.69, 4.27]].map(p => P.world(...p)), style: { ...steelRoof(siding('#94897a', '#d3cfc6', '#d8d4ca')), wall: 'metal' }, fit: inside(base(.04)),
    add: [{ ...overhead(.5, 4.9, 2.12, 'front', '#2c2723'), panels: [1, 1] }],
  }],
]);

P = lot(449.27, 1455.59, 4.707, 238.49, 238.49, 14);
picture(4586, 'Vine Street', [429.87, 1492.9], [
  // White foursquare under a grey hip: hipped porch on white posts across the front, a stair bay with its own cap on the south wall.
  [31993255, {
    storeys: 2, parts: whole([P(-4.5, 4.5, -4.8, 4.5, 6.3, 8.8, 'hip', 'u'), P(4.3, 5.1, -1.9, 1, 5.9, 6.3, 'hip', 'v')]),
    outline: [[-4.53, -4.83], [4.53, -4.83], [4.53, -1.93], [5.13, -1.93], [5.13, 1.03], [4.53, 1.03], [4.53, 4.53], [-4.53, 4.53]].map(p => P.world(...p)), style: siding('#eff0ef', '#87898a', trim), fit: inside(P.raise(.8, '#b9b5aa', 'block')), entryWalk: P.walk(2, 8),
    add: [porch(.01, .93, 2.5, 'shed', 4, { hipped: true, roofRise: .7, colour: '#efefec', postWidth: .3, railing: true, stepAt: .72, deckColour: '#a5a198', skirt: 'lattice', skirtColour: '#e2e2dd' }), pair(.25, 1.6, .7, 1.5), door(.72, '#e6e6e1', .6), ...[.2, .5, .8].map(u => sash(u, .9, null, 3.6, 1.5)),
      sash(.17, .95, null, .8, 1.5, 'right'), sash(.17, .95, null, 3.55, 1.5, 'right'), sash(.55, 1.1, null, 1.95, 1.6, 'right'), sash(.85, .9, null, .8, 1.5, 'right'), sash(.88, .9, null, 3.55, 1.5, 'right'), ...lights('left', [.25, .7], .9, .8, 1.5), ...lights('left', [.25, .7], .9, 3.55, 1.5), ...lights('back', [.25, .75], .9, 3.55, 1.5), stack(P.world(-1.5, -2.4), 238.43, 9.7, '#8c4f3e', .55, .55)],
  }, 5214],
]);

P = lot(-110.51, 1371.90, 6.256, 240.97, 240.97, 16.5);
picture(5524, 'West Polk Street', [-117.89, 1352.27], [
  // Pale blue-grey shake-sided ranch, light grey shingles: broad picture group in the front gable, garage set back at the left, tall window at the right.
  [957294981, {
    parts: whole([P(-7, 6.9, -4.9, 3.7, 2.9, 4.8, 'gable', 'u'), P(-2.95, 2.4, -1, 4.85, 2.9, 4.5, 'gable', 'v')]), style: siding('#d2dade', '#a5a5a2', trim), fit: roofed(base(.35), [[-7.03, -4.93], [6.93, -4.93], [6.93, 3.73], [2.43, 3.73], [2.43, 4.88], [-2.98, 4.88], [-2.98, 3.73], [-7.03, 3.73]].map(p => P.world(...p))),
    outline: [[-7, 2.2], [-2.95, 2.2], [-2.95, 4.85], [2.4, 4.85], [2.4, 3.7], [6.9, 3.7], [6.9, -4.9], [-7, -4.9]].map(p => P.world(...p)), driveway: P.drive(-5.3, 2.3, 3),
    add: [overhead(.12, 2.4, 2.05, 'front', '#e9edef'), man(.245, 'front', '#e4e2da'), triple(.475, 2.9, .7, 1.45), sash(.83, 1, null, .55, 1.65), vent(.48, 3.55, 'front', .7, .35, '#e9edef'), drain(.67), ...lights('right', [.25, .6], .85, .85, 1.3), ...lights('left', [.6]), ...lights('back', [.2, .45, .75], 1, .9, 1.2)],
    planting: [bush(.36, 1.2, .5, '#5d7a3c', .8), bush(.72, 1, .5, '#5d7a3c', .8)],
  }, 4591],
]);

P = lot(-219.67, 1720.83, 3.148, 232.61, 232.61, 17.5);
picture(4615, 'Jackson Street', [-184.42, 1741.25], [
  // Taupe two-storey gable house: a screened porch with a white rail line runs round the front and east side under a low roof; slate shutters upstairs.
  [379500092, {
    storeys: 2, parts: whole([P(-8.1, 3.9, -4.5, 4.4, 5.6, 8.2, 'gable', 'u'), P(3.8, 7.6, -4.2, 4.4, 2.7, 3.7, 'shed', 'v', { eaves: [3.7, 2.7] })]),
    outline: [[-8.13, -4.53], [3.93, -4.53], [3.93, -4.23], [7.63, -4.23], [7.63, 4.43], [-8.13, 4.43]].map(p => P.world(...p)), style: siding('#a89f97', '#908681', trim), fit: inside(P.raise(.45, '#8f8a82', 'block')), entryWalk: P.walk(4.4, 7),
    add: [porch(.02, .74, 2.4, 'shed', 6, { roofRise: .7, colour: '#eeeeea', postWidth: .14, screen: [0, .8], stepAt: .92, deckColour: '#8f8a82' }), door(.6, '#e6e6e1', .5), ...lights('front', [.15, .4], .95, .8, 1.5), framed(glass('front', .87, 3.3, .55, 1.7, trim, [4, 1]), trim),
      ...[.14, .4, .64].map(u => sash(u, .9, '#4c4d53', 3.4, 1.5)), { ...sash(.32, .9, '#4c4d53', 3.4, 1.45, 'right'), wallAt: P.world(3.9, 1.5) }, glass('right', .28, 3.6, .55, 1.7, trim, [4, 1]), glass('right', .74, 3.6, .55, 1.7, trim, [4, 1]),
      ...lights('left', [.3, .7], .9, .8, 1.4), ...lights('left', [.3, .7], .9, 3.4, 1.4), ...lights('back', [.2, .5], .9, .8, 1.4), ...lights('back', [.4, .65], .9, 3.4, 1.4)],
    planting: [shrub(.35, 2.2, 1.1, 'right', '#5d7a3a', 1)],
  }],
]);

P = lot(-187.76, 1438.49, 3.141, 239.57, 239.57, 18.25);
picture(4575, 'Cooper Street', [-156.35, 1458.11], [
  // Weathered tan shake-sided house: long grey-brown gable, white porch posts by the door, an open garage bay at the east end of the front and a shuttered window round the corner.
  [176042237, {
    parts: whole([P(-8.5, 5.2, -5.5, 5.5, 2.6, 5.7, 'gable', 'u'), P(5, 11.2, -5.4, 2.4, 2.6, 4.9, 'gable', 'u')]), style: siding('#b0a286', '#9c9286', trim), fit: roofed(base(.3), [[-8.53, -5.53], [5.23, -5.53], [5.23, -5.43], [11.23, -5.43], [11.23, 2.43], [5.23, 2.43], [5.23, 5.53], [-8.53, 5.53]].map(p => P.world(...p))),
    outline: [[-8.5, 5.5], [5.2, 5.5], [5.2, 2.4], [11.2, 2.4], [11.2, -5.4], [-8.5, -5.4]].map(p => P.world(...p)),
    add: [{ ...overhead(.86, 3, 2.1, 'front', '#3b332c'), panels: [1, 1] }, man(.53), sash(.63, .9, null, .8, 1.35), pair(.35, 1.6, .8, 1.3), sash(.12, .9, null, .8, 1.3), porch(.45, .69, 1.5, 'shed', 3, { roofRise: .35, colour: trim, postWidth: .12, deckColour: '#a29e95' }),
      sash(.72, .95, '#574a40', .75, 1.35, 'right'), sash(.58, .9, '#5d4a4c', .75, 1.35, 'left'), ...lights('back', [.2, .45, .75])],
  }, 5221],
]);

P = lot(-108.41, 1333.98, 3.114, 240.78, 240.78, 14);
picture(5523, 'West Polk Street', [-117.89, 1352.27], [
  // Steep Cape under dark shingles, barn red since the older picture: white casings, green shutters, gabled entry under a grey awning, broad brick chimney on the west gable, white picket fence.
  [444798932, {
    storeys: 2, parts: whole([P(-3.7, 6.6, -4.7, 3.2, 3.6, 7.5, 'gable', 'u'), P(-3.6, 6.5, -2, 4.5, 3.7, 7.8, 'gable', 'v'), P(1.4, 4.2, 4.3, 5.6, 2.9, 4.5, 'gable', 'v')]),
    outline: [[-3.73, -4.73], [6.63, -4.73], [6.63, 3.23], [6.53, 3.23], [6.53, 4.53], [4.23, 4.53], [4.23, 5.63], [1.37, 5.63], [1.37, 4.53], [-3.63, 4.53], [-3.63, 3.23], [-3.73, 3.23]].map(p => P.world(...p)), style: siding('#98584d', '#5d5f66', trim), fit: inside(P.raise(.6, '#5d6a5c', 'block')), entryWalk: P.walk(2.8, 7),
    add: [{ ...pair(.42, 1.2, .8, 1.3), shutters: '#3f6e55' }, door(.795, '#4a3b34', .5), { ...sash(.95, .75, null, .8, 1.3), shutters: null }, { ...gableLight(.44, .9, 3.6, 1.35), wallAt: P.world(0, 4.5) }, { ...gableLight(.81, .7, 3, .95), wallAt: P.world(5.3, 4.5) }, { kind: 'porch', face: 'front', roof: 'shed', roofOnly: true, u0: .72, u1: .87, depth: .9, roofRise: .35, columns: 0, roofColour: '#a7abad' }, stoop(.71, .88, 1.1, { railing: true, colour: '#2f3032' }),
      outside(stack(P.world(-3.85, 1.1), 240.78, 8.3, '#8a4a3a', .6, 1.5), 240.7), sash(.36, .7, null, .8, 1.5, 'left'), { ...sash(.84, .5, null, .8, 1.5, 'left'), wallAt: P.world(-3.6, 4) }, gableLight(.5, .9, 3.8, 1.3, 'left'), ...lights('right', [.3, .7]), gableLight(.5, .9, 3.8, 1.3, 'right'), ...lights('back', [.2, .5, .8]),
      ...fences([P.world(-4.4, 5), P.world(-3, 9.4), P.world(7.6, 9.8)], .95, '#efefeb', 'picket')],
    planting: [bush(.36, 2, 1.1, '#4f6f38', .9), bush(.55, 1.3, .8, '#3f5c33', .9)],
  }, 4590],
]);

P = lot(-209.19, 1866.68, 6.276, 237.43, 237.43, 21.5);
picture(4700, 'Clay Street', [-245.27, 1841.64], [
  // White foursquare, grey hip roof, three black-shuttered windows over a white-railed porch on a brick base, steps at its east end.
  [1032930566, {
    storeys: 2, parts: whole([P(-5.1, 5.1, -3.85, 6.4, 6, 8.8, 'hip', 'u'), P(-4.9, 5, -6.35, -3.8, 3.2, 3.8, 'shed', 'u', { eaves: [3.2, 3.8] })]),
    outline: [[-5.13, -3.88], [-4.93, -3.88], [-4.93, -6.38], [5.03, -6.38], [5.03, -3.88], [5.13, -3.88], [5.13, 6.43], [-5.13, 6.43]].map(p => P.world(...p)), style: siding('#efeeea', '#a7a49f', trim), fit: inside(P.raise(.75, '#b5ab99', 'stone')), entryWalk: P.walk(-3.6, 9.4),
    add: [porch(0, 1, 2.5, 'shed', 4, { hipped: true, roofRise: .6, colour: '#efeeea', postWidth: .36, railing: true, stepAt: .13, treadWidth: 1.7, concreteColour: '#6d5146', deckColour: '#8f8a84' }), door(.17, '#e6e6e1', .5), { ...sash(.47, 1, '#2c2e31', .6, 1.6) }, { ...sash(.8, 1, '#2c2e31', .6, 1.6) }, ...[.2, .48, .8].map(u => sash(u, .85, '#2c2e31', 3.35, 1.6)),
      sash(.37, .8, null, 3.5, 1.3, 'right'), sash(.62, .85, null, 3.5, 1.3, 'right'), sash(.25, .9, null, .9, 1.4, 'right'), ...lights('left', [.4, .75], .9, .9, 1.4), ...lights('left', [.4, .75], .9, 3.5, 1.3), ...lights('back', [.3, .7])],
    planting: [bush(.1, 1.1, .8, '#6d8b43', 3.2), bush(.9, 1, .8, '#6d8b43', 3.2)],
  }],
]);

P = lot(-291.42, 1716.93, 3.148, 231.07, 231.07, 22.5);
picture(4560, 'Jackson Street', [-326.72, 1743.29], [
  // Beige cottage under a teal ribbed roof with a white-roofed back: gabled corner porch on a white post, tan chimney on the ridge.
  [291834834, {
    parts: whole([P(-4.8, 4.9, -5, 7.3, 3.2, 5, 'gable', 'v'), P(-4.8, 4.9, -10.1, -4.9, 3.1, 4.7, 'gable', 'v', { roofColour: '#e4e6e6' })]),
    outline: [[-4.83, -10.13], [4.93, -10.13], [4.93, 7.33], [-4.83, 7.33]].map(p => P.world(...p)), style: steelRoof(siding('#cbbfb0', '#2f6f74', trim)), fit: inside(P.raise(.5, '#a8a196', 'block')), entryWalk: P.walk(1, 11),
    add: [porch(.44, 1, 2.7, 'gable', 2, { roofRise: 1.05, gableSiding: true, colour: trim, postWidth: .2, railing: true, stepAt: .12, roofColour: '#2f6f74', deckColour: '#8f7763' }), door(.6, '#5c4a40', .5), pair(.85, 1.3, .8, 1.35), pair(.22, 1.5, .8, 1.35),
      sash(.84, .95, null, .8, 1.5, 'left'), sash(.6, .8, null, 1.2, .95, 'left'), sash(.25, .9, null, .8, 1.4, 'left'), drain(.94, 'left'), pair(.62, 1.6, .8, 1.4, 'right'), sash(.3, .9, null, .8, 1.4, 'right'), ...lights('back', [.3, .7]), stack(P.world(.1, -1.6), 231.07, 5.9, '#a08d77', .75, .6)],
  }, 4694],
]);

P = lot(358.39, 1252.07, 4.738, 243.27, 243.27, 15.75);
picture(4581, 'Elm Street', [339.18, 1286.47], [
  // White two-storey house with charcoal corner boards: tall paired windows to the street, a black-bracketed side porch by the timber door.
  [386756937, {
    storeys: 2, parts: whole([P(-3.1, 3.1, -5.3, 5.3, 5.4, 7.7, 'gable', 'v')]),
    outline: [[-3.13, -5.33], [3.13, -5.33], [3.13, 5.33], [-3.13, 5.33]].map(p => P.world(...p)), style: siding('#eeeeea', '#6f6d69', '#4a4d52'), fit: inside(P.raise(.35, '#8f8b84', 'block')),
    add: [...[.33, .67].flatMap(u => [sash(u, .8, null, .7, 1.75), sash(u, .8, null, 3.4, 1.65)]), porch(.04, .44, 2, 'shed', 2, { face: 'right', roofRise: .8, colour: '#3d4045', postWidth: .16, braces: true, deckColour: '#a09c94' }), door(.38, '#8a5a35', .7, 'right'), sash(.62, .8, null, .8, 1.5, 'right'), sash(.65, .8, null, 3.4, 1.5, 'right'),
      ...[.45, .64].map(u => sash(u, .85, null, 3.3, 1.65, 'back')), sash(.56, .8, null, .5, 1.7, 'back'), gableLight(.5, .6, 5.9, .7, 'back'), sash(.35, .8, null, .8, 1.5, 'left'), sash(.7, .8, null, .8, 1.5, 'left'), ...lights('left', [.3, .7], .8, 3.4, 1.5), wainscot('right', .49, .5, 5, '#4a4d52', 'panel')],
  }, 6110],
]);

P = lot(-294.1, 1767.8, .007, 232.54, 232.54, 23.2);
picture(4561, 'Jackson Street', [-326.72, 1743.29], [
  // White house on a grey block base, blue-white ribbed roof with gables east and west: black shutters, white-railed porch sheltered under the front slope at the right.
  [215384675, {
    parts: whole([P(-6.7, 6.7, -5.6, 5.6, 3.3, 5.3, 'gable', 'u')]), style: steelRoof(siding('#ecedee', '#a9b4bd', trim)), fit: roofed(P.raise(.75, '#a9a9a6', 'block'), [[-6.73, -5.63], [6.73, -5.63], [6.73, 5.63], [-6.73, 5.63]].map(p => P.world(...p))), entryWalk: P.walk(5.6, 7.6),
    outline: [[-6.7, 5.6], [.2, 5.6], [.2, 3.5], [6.7, 3.5], [6.7, -5.6], [-6.7, -5.6]].map(p => P.world(...p)),
    add: [sash(.14, .95, '#33363a', .7, 1.35), pair(.38, 1.5, .7, 1.35), { ...pair(.6, 1.4, .7, 1.35), shutters: '#33363a' }, door(.86, '#e9e9e5', .4), porch(.52, 1, 2.05, 'none', 4, { surveyedSupports: true, colour: trim, postWidth: .14, railing: true, stepAt: .88, deckColour: '#a9a69e' }),
      sash(.48, .95, '#33363a', .75, 1.3, 'right'), lamp(.22, 'right'), vent(.5, 3.3, 'right', .4, .45, '#d9dadb'), sash(.8, .95, '#33363a', .75, 1.3, 'right'), sash(.15, .95, '#33363a', .75, 1.3, 'left'), sash(.74, .95, '#33363a', .75, 1.3, 'left'), glass('left', .73, .8, -.6, .4), ...lights('back', [.2, .5, .8])],
  }, 4693],
]);

P = lot(-317.3, 1664.5, 6.281, 232.51, 232.51, 17);
picture(4630, 'Webster Street', [-354.43, 1645.27], [
  // White cottage, tan shingles: gable and one window to the street, a small gabled porch at the left on black posts and a longer one down the west side.
  [185397736, {
    parts: whole([P(-3.2, 3.2, -6.3, 5.9, 3.15, 4.85, 'gable', 'v')]),
    outline: [[-3.23, -6.33], [3.23, -6.33], [3.23, 5.93], [-3.23, 5.93]].map(p => P.world(...p)), style: siding('#efefec', '#a1968b', trim), fit: inside(P.raise(.4, '#9d988e', 'block')),
    add: [sash(.72, .95, null, .75, 1.45), door(.25, '#e6e6e1', .5), porch(0, .5, 1.9, 'gable', 3, { roofRise: .8, gableSiding: true, colour: '#4a4038', postWidth: .13, railing: true, deckColour: '#8f8a82', stepAt: .5 }), porch(.22, .8, 1.9, 'shed', 4, { face: 'right', roofRise: .35, colour: '#4a4038', postWidth: .12, railing: true, stepAt: .7, deckColour: '#8f8a82' }),
      sash(.34, .9, null, .8, 1.35, 'right'), man(.5, 'right', '#6a5447'), sash(.66, .9, null, .8, 1.35, 'right'), ...lights('left', [.35, .75], .85, .85, 1.3), ...lights('back', [.3, .7]), vent(.5, 3.6, 'front', .3, .4, '#d9d8d2')],
    planting: [bush(.72, 2, 1.2, '#4c6b34', 1.1)],
  }, 4713],
]);

P = lot(-350.06, 1712.78, 3.148, 230.17, 230.17, 26.25);
picture(4563, 'Jackson Street', [-326.72, 1743.29], [
  // White storybook cottage under near-black shingles: steep entry gable at the left, attic light in the main gable, and a gabled side porch with two great pointed screens.
  [307511456, {
    storeys: 1.5, parts: whole([P(-2.7, 4.3, -1.5, 9.4, 3.05, 6.5, 'gable', 'v'), P(-4.5, -.5, 7.7, 11.3, 2.6, 4.9, 'gable', 'v'), P(-4.5, -2.6, -1.5, 7.75, 2.4, 3.1, 'shed', 'v', { eaves: [2.4, 3.1] }), P(4, 7, 2.6, 6.6, 2.97, 5.7, 'gable', 'u'), P(-3.2, 4, -11.4, -1.4, 3, 5.5, 'gable', 'v')]),
    outline: [[-4.53, -1.53], [-3.23, -1.53], [-3.23, -11.43], [4.03, -11.43], [4.03, -1.53], [4.33, -1.53], [4.33, 2.57], [7.03, 2.57], [7.03, 6.63], [4.33, 6.63], [4.33, 9.43], [-0.47, 9.43], [-0.47, 11.33], [-4.53, 11.33]].map(p => P.world(...p)), style: siding('#eceef0', '#4d4f54', trim), fit: inside(P.raise(.3, '#a7a49c', 'block')), entryWalk: P.walk(-2.4, 12.4),
    add: [door(.23, '#eeeeea', .8), lamp(.155), stoop(.02, .33, 1.2), pair(.62, 1.5, .8, 1.5), gableLight(.46, .8, 3.5, 1.1), { ...glass('front', .88, 1.8, .1, 1.6, trim, [2, 1]), style: 'arched', archRise: .8 }, { ...glass('right', .3, 2.2, .1, 1.9, trim, [2, 1]), style: 'arched', archRise: .9, gable: true }, vent(.3, 3.4, 'right', .3, .4),
      stack(P.world(3.6, .6), 230.17, 7, '#7a4c40', .7, .7), sash(.52, .8, null, .9, 1.3, 'right'), ...lights('right', [.7, .88]), sash(.75, .9, null, .8, 1.3, 'left'), overhead(.5, 2.5, 2.1, 'back'), man(.7, 'back')],
    planting: [bush(.55, 1.4, .6, '#7b6a4a', .8), bush(.72, 1, .6, '#55703a', .8)],
  }],
]);

P = lot(-363.39, 1765.00, 0.007, 229.98, 229.98, 18.75);
picture(4562, 'Jackson Street', [-326.72, 1743.29], [
  // White board-and-batten cottage: gable to the east with a small vent, its front slope running low over a full porch, a flat-topped bump by the back corner.
  [345412837, {
    parts: whole([P(-4.9, 4.9, -5.6, 5.6, 2.45, 5.2, 'gable', 'u'), P(-6.3, -4.8, -5, -1.4, 2.35, 2.6, 'shed', 'v', { eaves: [2.35, 2.6] })]),
    outline: [[-6.33, -5.03], [-4.93, -5.03], [-4.93, -5.63], [4.93, -5.63], [4.93, 5.63], [-4.93, 5.63], [-4.93, -1.37], [-6.33, -1.37]].map(p => P.world(...p)), style: mainPorch({ ...siding('#e9e9e6', '#96908b', trim) }), fit: inside(base(.26)),
    add: [under(0, 1, 2.2, 4, { eave: 2.45, datum: 229.98, postWidth: .12, stepAt: .5, deckColour: '#a9a69e' }), boards('left', 0, 1, -.05, 2.3, '#e6e6e3', 'wood', { vertical: true }), man(.45), pair(.25, 1.5, .7, 1.3), pair(.75, 1.5, .7, 1.3), sash(.64, .85, null, .75, 1.35, 'left'), vent(.5, 4, 'left', .35, .35, '#c9cac8'), ...lights('right', [.3, .65]), ...lights('back', [.3, .7])],
  }],
]);

picture(5026, 'Dickinson Street', [-407.07, 1592.97], [
  // White bungalow on the corner: braced gables, clipped shingle roof, box bay between the small lights, columned porch on rough stone at the south end.
  [94133477, { style: { ...plain, roofColour: '#a3a6a8', wall: 'siding', wallColour: white, trim, porch: 'full', porchPosts: trim }, parts: sections(3.1352, 234.12, [-387.51, 1622.21, 16.4, 9.9, 4.1, 8], [-387.7, 1622.81, 6, 10.7, 5.5, 7.95, 'gable', 'd']), fit: { ...base(1.1, '#a39c8c', 'stone'), floor: 235.17 },
    add: [sash(.1, 1.2, null, .85, 1.35), { ...kitThree(.42, 2.8, .7, 1.5), style: 'bay' }, door(.66, '#eeeeea', .5), sash(.82, 1.2, null, .85, 1.35), gableLight(.46, .9, 3.6, 1.3), gableLight(.57, .9, 3.6, 1.3), sash(.2, .9, null, .85, 1.35, 'left'), sash(.5, .8, null, .85, 1.3, 'left'), kitPair(.78, 2, .7, 1.5, 'left'), gableLight(.3, .5, 4, .5, 'left'), gableLight(.43, .9, 3.8, 1.3, 'left'), gableLight(.6, .9, 3.8, 1.3, 'left'), gableLight(.74, .6, 3.95, .7, 'left'), kitBoards('front', 0, 1, 2.45, 2.62, '#f2f2ee', 'panel', { projection: .06 }), kitBoards('left', 0, 1, 2.45, 2.62, '#f2f2ee', 'panel', { projection: .06 }), kitBoards('right', 0, 1, 2.45, 2.62, '#f2f2ee', 'panel', { projection: .06 }), kitBoards('back', 0, 1, 2.45, 2.62, '#f2f2ee', 'panel', { projection: .06 }), ...lights('back', [.3, .5, .72, .9], .9, .85, 1.35), gableLight(.45, .9, 3.6, 1.3, 'back'), gableLight(.56, .9, 3.6, 1.3, 'back'), ...lights('right', [.25, .5], .9, .85, 1.35), porch(.6, 1, 1.8, 'shed', 3, { face: 'right', roofRise: .4, postWidth: .32, colour: '#eeeeea', railing: false, postBase: { colour: '#a39c8c', material: 'stone', width: .6, height: .9, toGrade: true } })],
    outline: [[-382.61, 1613.98], [-382.5, 1630.38], [-392.5, 1630.44], [-392.61, 1614.04]] }, 4632],
]);

P = lot(-388.70, 1666.41, 4.707, 232.38, 232.38, 12);
picture(4759, 'Dickinson Street', [-406.67, 1699.94], [
  // Tan-brown bungalow under a dark hip with a hipped dormer to the west: porch across the north end on white tapered posts over brick, lattice-skirted deck at the back corner.
  [502161216, {
    parts: whole([P(-9.5, 9.5, -4.75, 4.75, 3.5, 6.5, 'hip', 'u')]), style: siding('#a39583', '#706f72', trim), fit: roofed(P.raise(.85, '#93897b', 'stone'), [[-9.53, -4.78], [9.53, -4.78], [9.53, 4.78], [-9.53, 4.78]].map(p => P.world(...p))),
    outline: [[-6.9, 4.75], [9.5, 4.75], [9.5, -4.75], [-6.9, -4.75]].map(p => P.world(...p)),
    add: [porch(0, 1, 2.5, 'none', 4, { face: 'left', surveyedSupports: true, colour: trim, postTrim: false, postShape: 'tapered', postWidth: .34, postBase: { colour: '#7c5143', material: 'brick', width: .6, height: .95, toGrade: true }, railing: true, stepAt: .5, skirt: 'lattice', deckColour: '#a39f96' }), door(.5, '#e4e2da', .5, 'left'), pair(.2, 1.5, .8, 1.4, 'left'), pair(.8, 1.5, .8, 1.4, 'left'),
      { kind: 'dormer', face: 'front', u: .62, style: 'hip', w: 2.6, wallHeight: 1, rise: .7, layout: 'triple-vertical', windowHeight: .6 }, three(.82, 2.6, .8, 1.45), pair(.5, 1.6, .8, 1.4), sash(.2, .95, null, .8, 1.4), sash(.3, .7, null, 1.1, 1, 'right'), three(.72, 2.6, 1, 1.2, 'right'), sash(.45, 1, null, .8, 1.4, 'back'), sash(.78, 1, null, .8, 1.4, 'back'), sash(.15, .9, null, .9, 1.2, 'back'),
      porch(.52, 1, 2.2, 'none', 0, { face: 'right', colour: '#8a6a4f', deckColour: '#8a6a4f', concreteColour: '#8a6a4f', railing: true, stepAt: .9, skirt: 'lattice', skirtColour: '#e2e2dd' })],
  }, 4631],
]);

P = lot(-427.98, 1860.22, 6.259, 233.73, 233.73, 16);
picture(4602, 'Dickinson Street', [-403.72, 1901.94], [
  // White two-storey house under a slate hip, black shutters, a great red chimney at the corner; low gabled wing and garage to the east.
  [517221150, {
    storeys: 2, parts: whole([P(-5.9, 7.7, -8.3, 1.35, 6.3, 8.9, 'hip', 'u'), P(-9.7, -5.7, -5, 1.4, 3.1, 5.4, 'gable', 'u'), P(-9.6, -1.2, 1.3, 8.6, 2.8, 4.8, 'gable', 'u')]),
    outline: [[-9.73, -5.03], [-5.93, -5.03], [-5.93, -8.33], [7.73, -8.33], [7.73, 1.38], [-1.17, 1.38], [-1.17, 8.63], [-9.63, 8.63], [-9.63, 1.43], [-9.73, 1.43]].map(p => P.world(...p)), style: siding('#e6e9ec', '#66707c', trim), fit: inside(P.raise(.4, '#a19c92', 'block')),
    add: [outside(stack(P.world(-6.15, -7), 233.73, 9.5, '#93493a', .8, 1.3), 233.6), ...[.17, .45, .7].map(u => sash(u, .95, '#2f3238', 3.45, 1.5, 'back')), ...[.17, .45].map(u => sash(u, .95, '#2f3238', .8, 1.5, 'back')), door(.6, '#e6e6e1', .5, 'back'), ...[.18, .4].map(u => ({ ...sash(u, .8, '#2f3238', 3.45, 1.4, 'left'), wallAt: P.world(-5.9, -8.3 + 17.3 * u) })),
      { ...pair(.4, 1.8, .8, 1.35, 'left') }, overhead(.79, 2.6, 2.1, 'left'), vent(.38, 3.9, 'left', .4, .45), ...[.55, .75, .93].flatMap(u => [sash(u, .95, '#2f3238', .8, 1.5), sash(u, .95, '#2f3238', 3.45, 1.5)]), ...lights('right', [.6, .85], .95, .8, 1.5), ...lights('right', [.6, .85], .95, 3.45, 1.4)],
    planting: [shrub(.42, 3.6, 2.4, 'left', '#4c6b30', 1.6)],
  }],
]);

P = lot(-479.14, 1530.92, 3.117, 230.83, 230.83, 17.25);
picture(4543, 'West Calhoun Street', [-520.37, 1551.47], [
  // White cottage, gables east and west: the grey roof runs out over a street porch on square grey posts, dark slot vent in the west gable.
  [70700329, {
    parts: whole([P(-4.5, 4.4, -6.6, 6.7, 2.6, 4.9, 'gable', 'u')]), style: mainPorch(siding('#eeeeea', '#858a85', trim)), fit: inside(P.raise(.35, '#a5a198', 'block')), entryWalk: P.walk(0, 7.5),
    outline: [[-4.5, 6.7], [4.4, 6.7], [4.4, -6.6], [-4.5, -6.6]].map(p => P.world(...p)),
    add: [under(0, 1, 2.5, 4, { eave: 2.6, datum: 230.83, postTrim: false, postWidth: .26, postColour: '#a4a6a5', stepAt: .5, deckColour: '#a5a29a' }), door(.5, '#e6e6e1', .5), sash(.24, 1, null, .6, 1.4), sash(.77, 1, null, .6, 1.4), vent(.5, 3.35, 'left', .85, .3, '#2f3032'), ...lights('left', [.35, .7], .85, .75, 1.3), ...lights('right', [.35, .72], .85, .75, 1.35), vent(.5, 3.35, 'right', .85, .3, '#2f3032'), ...lights('back', [.3, .7]), stack(P.world(1.2, -.4), 230.83, 5.5, '#8c4f3e', .5, .5)],
    planting: [shrub(.86, 2, 2, 'left', '#58793a', 1)],
  }, 5365],
]);

P = lot(-484.39, 1576.45, 6.258, 230.37, 230.37, 20.75);
picture(4544, 'West Calhoun Street', [-520.37, 1551.47], [
  // White cottage under a grey hip, small white front gable over a full porch on square white posts.
  [547932545, {
    parts: whole([P(-4.1, 4.1, -6.4, 6.4, 3.1, 5.2, 'hip', 'v'), P(-1.4, 2, 2.6, 6.45, 3.22, 4.95, 'gable', 'v')]), style: siding('#eeeeec', '#8f908d', trim), fit: roofed(P.raise(.5, '#a5a198', 'block'), [[-4.13, -6.43], [4.13, -6.43], [4.13, 6.43], [2.03, 6.43], [2.03, 6.48], [-1.43, 6.48], [-1.43, 6.43], [-4.13, 6.43]].map(p => P.world(...p))), entryWalk: P.walk(0, 7.5),
    outline: [[-4.1, 4.2], [4.1, 4.2], [4.1, -6.4], [-4.1, -6.4]].map(p => P.world(...p)),
    add: [porch(0, 1, 2.2, 'none', 4, { surveyedSupports: true, colour: trim, postWidth: .3, stepAt: .5, deckColour: '#a5a198' }), door(.5, '#e6e6e1', .5), sash(.2, .95, null, .65, 1.45), sash(.8, .95, null, .65, 1.45),
      sash(.45, .9, null, .8, 1.4, 'right'), sash(.78, .9, null, .8, 1.4, 'right'), ...lights('left', [.4, .75]), ...lights('back', [.3, .7]), stack(P.world(1.6, -1.2), 230.41, 5.7, '#a5583f', .6, .6)],
  }],
]);
P = lot(-492.43, 1478.17, 6.278, 232.10, 232.10, 14.25);
picture(4667, 'Cooper Street', [-461.97, 1461.31], [
  // White cottage under a tan hip: door in the east wall below a steep gabled hood on braces, dark wooden steps and rail, small paired lights beside it.
  [1044537751, {
    parts: whole([P(-4.8, 4.7, -5.9, 5.9, 3.1, 5.2, 'hip', 'v')]),
    outline: [[-4.83, -5.93], [4.73, -5.93], [4.73, 5.93], [-4.83, 5.93]].map(p => P.world(...p)), style: siding('#ecedee', '#ad9685', trim), fit: P.raise(.7, '#9d988e', 'block'),
    add: [porch(.7, .92, 1.7, 'gable', 2, { face: 'left', roofRise: .95, gableSiding: true, colour: '#5b5049', postColour: trim, postWidth: .12, braces: true, railing: true, deckColour: '#6d6058', skirt: 'none', stepAt: .5 }), door(.83, '#8fa3ad', .5, 'left'), pair(.94, .9, 1, .9, 'left'), sash(.55, .95, null, .75, 1.35, 'left'), sash(.25, .9, null, .8, 1.3, 'left'),
      pair(.25, 1.6, .75, 1.35), sash(.75, .95, null, .75, 1.35), ...lights('right', [.3, .72], .9, .8, 1.3), ...lights('back', [.3, .7])],
    planting: [shrub(.56, 3.4, 1.5, 'left', '#4c6b3a', 1.4)],
  }, 4548],
]);

P = lot(-516.41, 1623.32, 3.136, 229.13, 229.13, 18.75);
picture(4669, 'Webster Street', [-554.55, 1645.9], [
  // Pale grey-lilac ranch: white-cased window in a front cross gable, set-back entry beside it, plain west end with one window.
  [149684166, {
    parts: whole([P(-8, 8, -3.3, 2.6, 2.75, 4.1, 'gable', 'u'), P(-7.9, -2.6, -1, 3.3, 2.85, 4.2, 'gable', 'v')]),
    outline: [[-8.03, -3.33], [8.03, -3.33], [8.03, 2.63], [-2.57, 2.63], [-2.57, 3.33], [-7.93, 3.33], [-7.93, 2.63], [-8.03, 2.63]].map(p => P.world(...p)), style: siding('#b4b5bb', '#a59a96', trim), fit: inside(P.raise(.35, '#a5a198', 'block')), driveway: P.drive(6, 3.3, 2.8),
    add: [sash(.16, .95, null, .85, 1.5), sash(.45, .9, null, .9, 1.3), door(.6, '#e6e6e1', .4), porch(.36, .68, 1.1, 'none', 0, { deckColour: '#a5a198', stepAt: .75 }), pair(.8, 1.5, .85, 1.3), sash(.42, .85, null, .9, 1.4, 'left'), sash(.5, .85, null, .9, 1.3, 'right'), ...lights('back', [.2, .45, .75])],
    planting: [bush(.4, 1.1, 1, '#5d7a3c', .8)],
  }, 5399],
]);

P = lot(-508.22, 1479.90, 6.278, 232.09, 232.09, 16);
picture(4548, 'Cooper Street', [-547.59, 1460.82], [
  // White ranch: broad west gable with a metal flue and small dark windows, brick chimney on the rear wing, black-shuttered front and a posted porch.
  [47609196, {
    parts: whole([P(-7.3, 7.4, -3.2, 5.6, 3.05, 4.75, 'gable', 'u'), P(-3.6, 4, -7.4, -3, 2.9, 4, 'gable', 'v')]), style: siding('#eeeeec', '#9d877a', trim), fit: roofed(inside(P.raise(.35, '#a5a198', 'block')), [[-7.33, -3.23], [-3.63, -3.23], [-3.63, -7.43], [4.03, -7.43], [4.03, -3.23], [7.43, -3.23], [7.43, 5.63], [-7.33, 5.63]].map(p => P.world(...p))),
    outline: [[-7.3, 5.6], [-1.6, 5.6], [-1.6, 3.8], [7.4, 3.8], [7.4, -3.2], [4, -3.2], [4, -7.4], [-3.6, -7.4], [-3.6, -3.2], [-7.3, -3.2]].map(p => P.world(...p)), driveway: P.drive(-5, 5.7, 3),
    add: [sash(.17, .95, '#2d3033', .7, 1.4), { ...sash(.6, .95, '#2d3033', .7, 1.4) }, door(.46, '#e6e6e1', .4), porch(.4, 1, 1.75, 'none', 4, { surveyedSupports: true, colour: trim, postWidth: .13, deckColour: '#a9a69e', stepAt: .1 }), sash(.83, .95, null, .7, 1.4),
      sash(.38, .75, null, .75, 1.2, 'right'), sash(.63, .75, null, .75, 1.1, 'right'), sash(.27, .95, '#2d3033', .7, 1.4, 'left'), stack(P.world(6.9, 1.2), 232.09, 5.6, '#b9b7b0', .3, .3, 'metal'), stack(P.world(2.6, -4.8), 232.09, 4.9, '#8e4334', .9, .7), ...lights('back', [.1, .5, .9], .85, .8, 1.2)],
    planting: [shrub(.12, 2.6, 2.8, 'right', '#56783c', 1.2)],
  }, 4667],
]);

P = lot(-505.23, 1441.54, 3.137, 233.09, 233.09, 15.75);
picture(4548, 'Cooper Street', [-547.59, 1460.82], [
  // White cottage under blue ribbed metal: plain west gable, shrubs along the front, low flat-roofed garage at the back of the east side.
  [58475356, {
    parts: whole([P(-8.7, 4.6, -6.4, 4.8, 2.6, 4.4, 'gable', 'u'), P(4.5, 8.5, -6.4, .7, 2.5, 2.75, 'shed', 'u', { eaves: [2.5, 2.75], roofColour: '#e2e4e3' })]),
    outline: [[-8.73, -6.43], [8.53, -6.43], [8.53, 0.73], [4.63, 0.73], [4.63, 4.83], [-8.73, 4.83]].map(p => P.world(...p)), style: steelRoof(siding('#eeeeec', '#7888a0', trim)), fit: inside(P.raise(.3, '#a5a198', 'block')), driveway: P.drive(6.5, .8, 2.8),
    add: [sash(.12, .95, null, .75, 1.35), pair(.3, 1.6, .75, 1.35), door(.46, '#e6e6e1', .5), stoop(.41, .52, 1.2), sash(.63, .95, null, .75, 1.35), overhead(.88, 2.6, 2.05, 'front', '#e9e9e5'), sash(.3, .85, null, .8, 1.3, 'left'), ...lights('back', [.2, .5]), man(.8, 'back')],
    planting: [bush(.1, 1.9, 1.5, '#587a3c', 1), bush(.24, 1.6, 1.1, '#6b8b46', .9), bush(.62, 1.5, 1, '#587a3c', .9), shrub(.8, 2.2, 2, 'left', '#6b8b46', 1)],
  }, 4547],
]);

P = lot(-490.48, 1341.21, 4.660, 233.56, 233.56, 8.25);
picture(4564, 'West Polk Street', [-533.39, 1359.75], [], [
  // White cottage under a broad tan hip: the south side opens as a full porch on tapered white posts over buff stone piers.
  [467877465, siding('#ecece9', '#b19f8c', trim), {
    parts: whole([P(-6.7, 6.8, -5.4, 5.3, 3.45, 6.1, 'hip', 'u')]), fit: roofed(P.raise(.65, '#aca28f', 'stone'), [[-6.73, -5.43], [6.83, -5.43], [6.83, 5.33], [-6.73, 5.33]].map(p => P.world(...p))),
    outline: [[-6.7, 5.3], [4.2, 5.3], [4.2, -5.4], [-6.7, -5.4]].map(p => P.world(...p)),
    add: [porch(0, 1, 2.6, 'none', 4, { face: 'right', surveyedSupports: true, colour: trim, postTrim: false, postShape: 'tapered', postWidth: .32, postBase: { colour: '#ab9478', material: 'stone', width: .62, height: .95, toGrade: true }, railing: true, stepAt: .5, deckColour: '#a5a198' }), door(.5, '#e6e6e1', .5, 'right'), pair(.2, 1.6, .7, 1.45, 'right'), pair(.8, 1.6, .7, 1.45, 'right'),
      sash(.68, .95, null, .85, 1.4), pair(.3, 1.6, .8, 1.4), ...lights('back', [.25, .7]), ...lights('left', [.3, .7])],
    planting: [bush(.56, 1.5, 1.2, '#55773c', .8), bush(.9, 1.6, .9, '#6b8b46', .9)],
  }],
]);

P = lot(-551.37, 1379.29, 6.257, 232.20, 232.20, 14.25);
picture(5589, 'West Polk Street', [-553.1, 1360.68], [
  // Tan bungalow under a brown ribbed roof: braced porch gable on white posts, grey steps, dark rail, red chimney through the east eave, clipped evergreens.
  [830757493, {
    parts: whole([P(-3.75, 3.75, -5.6, 3.3, 3.35, 4.95, 'gable', 'v')]),
    outline: [[-3.78, -5.63], [3.78, -5.63], [3.78, 3.33], [-3.78, 3.33]].map(p => P.world(...p)), style: steelRoof(siding('#a3958a', '#8a7468', trim)), fit: inside(P.raise(.85, '#8d857b', 'block')), entryWalk: P.walk(-.1, 7.2),
    add: [porch(.1, .9, 2.4, 'gable', 4, { roofRise: 1.15, gableFill: true, gableColour: '#8d8076', colour: '#3d3431', postColour: trim, postWidth: .22, railing: true, stepAt: .47, treadWidth: 2, deckColour: '#8b8987', concreteColour: '#8b8987', skirt: 'lattice', skirtColour: '#5a4a42', roofColour: '#8a7468' }), door(.45, '#eeeeea', .5), pair(.16, 1.35, .75, 1.4), pair(.82, 1.35, .75, 1.4),
      outside(stack(P.world(-3.95, .6), 232.26, 5.1, '#9a4032', .6, .85), 232.2), pair(.68, 1.4, .8, 1.35, 'left'), sash(.47, .6, null, 1.4, .75, 'left'), sash(.2, .6, null, 1.4, .75, 'left'), ...lights('right', [.25, .6, .85]), ...lights('back', [.3, .7]), stack(P.world(-1.2, -2.6), 232.26, 5.3, '#8f8f8d', .4, .4, 'metal')],
    planting: [bush(-.08, 1.5, 2.5, '#4a5f35', 1.6), bush(.13, 2.2, 1.7, '#557a3a', 2.9), bush(1.04, 1.4, 2.3, '#4a5f35', 2)],
  }, 4566],
]);

P = lot(-568.39, 1380.76, 6.257, 231.57, 231.57, 15.25);
picture(4894, 'West Polk Street', [-592.88, 1361.6], [
  // Low white ranch, white ribbed roof: garage door and wide shuttered window in the set-back part, a shuttered window in the part that steps forward, satellite dish on the corner.
  [713104605, {
    parts: whole([P(-5.8, 7.4, -5, 4.2, 2.95, 4.6, 'gable', 'u'), P(2.6, 7.4, 3.7, 4.9, 2.7, 3.2, 'shed', 'u', { eaves: [3.2, 2.7] })]),
    outline: [[-5.83, -5.03], [7.43, -5.03], [7.43, 4.93], [2.57, 4.93], [2.57, 4.23], [-5.83, 4.23]].map(p => P.world(...p)), style: steelRoof(siding('#eeefee', '#e9ebeb', trim)), fit: inside(P.raise(.3, '#a5a198', 'block')), driveway: P.drive(-4.3, 4.3, 2.9),
    add: [overhead(.13, 2.4, 2.05, 'front', '#ececea'), { ...pair(.42, 2, .75, 1.45), shutters: '#38363c' }, door(.585, '#e2e2de', .7), porch(.27, .64, 1.3, 'none', 0, { deckColour: '#a9a69e', stepAt: .85 }), sash(.83, .95, '#5a4148', .75, 1.35), { ...sash(.22, .95, null, .85, 1.3, 'right') }, sash(.62, .8, null, .9, 1.2, 'right'), vent(.45, 3.35, 'right', .3, .45, '#4a4d50'), ...lights('left', [.4, .75]), ...lights('back', [.2, .5, .8])],
    planting: [shrub(.55, 1.8, 1.1, 'right', '#587a3c', 1)],
  }, 5589],
]);

P = lot(-551.23, 1340.66, 3.115, 232.10, 232.10, 16.75);
picture(4567, 'West Polk Street', [-533.39, 1359.75], [
  // White cottage behind the street maple: paired window at the corner, stoop with a white lattice rail beneath a small bracketed hood, plain east gable with one window, low store at the back.
  [447529304, {
    parts: whole([P(-3, 6.6, -2.4, 7.2, 2.95, 5.1, 'gable', 'u'), P(-6, -2.9, -1.6, 2.4, 2.4, 2.7, 'shed', 'u', { eaves: [2.4, 2.7], roofColour: '#d9dad8' }), P(-6.2, -2.8, -7.1, -1.5, 2.3, 3.2, 'gable', 'v')]),
    outline: [[-6.23, -7.13], [-2.77, -7.13], [-2.77, -2.43], [6.63, -2.43], [6.63, 7.23], [-3.03, 7.23], [-3.03, 2.43], [-6.03, 2.43], [-6.03, -1.47], [-6.23, -1.47]].map(p => P.world(...p)), style: siding('#ebe9df', '#96897f', trim), fit: inside(P.raise(.45, '#a5a198', 'block')),
    add: [pair(.81, 1.6, .75, 1.4), door(.45, '#e6e6e1', .5), porch(.36, .55, 1.4, 'shed', 0, { roofRise: .4, colour: trim, railing: true, stepAt: .2, deckColour: '#a9a69e' }), sash(.315, .8, null, .75, 1.6), { ...sash(.32, .9, null, .8, 1.45, 'right') }, ...lights('left', [.3]), ...lights('back', [.55, .15]), drain(.97)],
    planting: [bush(.3, .8, 1.1, '#5c5a35', .8), bush(.57, .8, 1.2, '#6a5a35', .9), bush(.92, 1.6, .6, '#5f8440', .8)],
  }],
]);

P = lot(-564.41, 1344.13, 3.115, 231.63, 231.63, 13.75);
picture(4567, 'West Polk Street', [-533.39, 1359.75], [
  // White cottage, green metal roof: paired window with dark green shutters by the corner, wide light toward the middle, one tall window in the plain east gable.
  [580725107, {
    parts: whole([P(-7.6, 5.5, -4.4, 4.3, 2.86, 4.8, 'gable', 'u')]),
    outline: [[-7.63, -4.43], [5.53, -4.43], [5.53, 4.33], [-7.63, 4.33]].map(p => P.world(...p)), style: steelRoof(siding('#eceeec', '#83988f', trim)), fit: inside(P.raise(.3, '#a5a198', 'block')),
    add: [{ ...pair(.86, 1.5, .75, 1.35), shutters: '#2f4a3f' }, door(.6, '#e6e6e1', .5), stoop(.54, .66, 1.2, { railing: true, colour: trim }), pair(.36, 1.8, .75, 1.35), sash(.12, .9, null, .8, 1.3), sash(.5, .95, null, .75, 1.55, 'right'), sash(.5, .9, null, .8, 1.3, 'left'), ...lights('back', [.2, .5, .8])],
    planting: [bush(.72, 1.4, .8, '#6b8b46', .9), bush(.9, 1.2, .6, '#587a3c', .9)],
  }],
]);

P = lot(-560.91, 1203.10, 0.020, 235.20, 235.20, 18.5);
picture(4683, 'Springhill Street', [-601.22, 1181.09], [
  // Long white double: two doors, five windows, the big ones with dark brown shutters, plain gables under brown shingles.
  [944, {
    parts: whole([P(-7.3, 7.3, -5.2, 5.2, 2.8, 4.7, 'gable', 'u')]),
    outline: [[-7.33, -5.23], [7.33, -5.23], [7.33, 5.23], [-7.33, 5.23]].map(p => P.world(...p)), style: siding('#efeeea', '#8d8078', trim), fit: inside(base(.25)), driveway: P.drive(-.6, 5.3, 6),
    add: [sash(.12, 1, '#574a45', .7, 1.45), door(.235, '#e6e6e1', .5), pair(.39, 1.5, .75, 1.35), sash(.57, .9, null, .8, 1.3), sash(.725, .8, null, 1, .95), door(.8, '#e6e6e1', .5), sash(.9, 1, '#574a45', .7, 1.45), ...lights('back', [.15, .4, .6, .85]), drain(.99)],
  }, 6037],
]);

P = lot(-635.19, 1204.72, 6.271, 235.70, 235.70, 18.5);
picture(4684, 'Springhill Street', [-601.22, 1181.09], [
  // White ranch on a block base under a wide tan hip: garage wing gabled to the drive with a dark star on its east wall.
  [948, {
    parts: whole([P(-11, 11, -8.2, 1.2, 3.05, 4.9, 'hip', 'u'), P(2.7, 11, 1.1, 8.1, 2.8, 4.1, 'gable', 'v')]),
    outline: [[-11.03, -8.23], [11.03, -8.23], [11.03, 8.13], [2.67, 8.13], [2.67, 1.23], [-11.03, 1.23]].map(p => P.world(...p)), style: siding('#edeeeb', '#bb9476', trim), fit: inside(P.raise(.45, '#a7a59d', 'block')), driveway: P.drive(6.9, 8.2, 5),
    add: [sash(.62, .9, null, .8, 1.4, 'left'), sash(.77, .9, null, .8, 1.4, 'left'), sash(.05, .95, null, .8, 1.4), sash(.2, .95, null, .8, 1.4), pair(.36, 1.8, .7, 1.45), door(.52, '#e6e6e1', .5), stoop(.46, .58, 1.4), overhead(.81, 4.6, 2.1, 'front', '#ecedea'), { kind: 'cladding', face: 'left', u0: .15, u1: .19, y0: 1.35, y1: 1.75, colour: '#2f3032', material: 'metal' }, ...lights('back', [.15, .35, .6, .85]), ...lights('right', [.7, .85])],
    planting: [shrub(.52, 2.6, 4.6, 'left', '#6f9445', 1.8), bush(.5, 2.4, .7, '#b07b6a', 2.2)],
  }],
]);

// The russet-roofed cottage has come down: only its poured foundation walls stand in the mown lot (4548, 4549, 5706).
gone.push([1008016429, { views: [4549, 5706, 4548], seen: 'bare foundation', at: [-527.8, 1479.6] }]);
P = lot(935.52, 975.11, 6.240, 242.85, 242.85, 13);
picture(6171, 'Broadway Street', [911.62, 940.34], [
  // Sage grey ranch with vertical siding under a brown hip: dusky shutters, picture window by the recessed corner entry, tan downspout.
  [200717514, {
    parts: whole([P(-4.4, 4.4, -7.5, 7.5, 2.95, 4.4, 'hip', 'v')]), style: siding('#a9ada4', '#867c77', '#dcd8cc'), fit: roofed(P.raise(.3, '#a5a198', 'concrete'), [[-4.43, -7.53], [4.43, -7.53], [4.43, 7.53], [-4.43, 7.53]].map(p => P.world(...p))),
    outline: [[-4.4, 7.5], [4.4, 7.5], [4.4, -5], [2.9, -5], [2.9, -7.5], [-4.4, -7.5]].map(p => P.world(...p)),
    add: [...[.2, .5, .82].map(u => sash(u, .9, '#6b5f62', .75, 1.35)), ...[.5, .8].map(u => sash(u, .9, '#6b5f62', .75, 1.35, 'back')), sash(.14, .85, '#6b5f62', .8, 1.2, 'right'), sash(.42, .8, '#6b5f62', .95, 1, 'right'), { ...three(.65, 2.2, .75, 1.3, 'right'), shutters: '#6b5f62' }, { ...door(.91, '#e6e6e1', .5, 'right'), wallAt: P.world(2.9, -6.3) }, porch(.83, 1, 1.5, 'none', 0, { face: 'right', deckColour: '#a9a69e', stepAt: .5 }), drain(.98), ...lights('left', [.2, .5, .8])],
    planting: [shrub(.12, 1, 1.4, 'right', '#7d9156', .8), shrub(.6, 2.4, .5, 'right', '#6c8450', .7)],
  }, 4676],
]);

P = lot(956.90, 993.33, 0.098, 241.74, 241.74, 31);
picture(4676, '11th Street', [972.26, 960.93], [
  // Windowless red brick block with flat roofs, the front bay a step higher than the rest, thin pale coping.
  [212238831, {
    parts: whole([P(-3.6, 3.6, 4.5, 5.6, 3.75, 3.75, 'flat', 'u', { stepWalls: true }), P(-3.6, 3.6, -5.6, 4.6, 3, 3, 'flat', 'v')]),
    outline: [[-3.63, -5.63], [3.63, -5.63], [3.63, 5.63], [-3.63, 5.63]].map(p => P.world(...p)), style: { ...brick('#a4553f', '#9a9a96', '#cfc4b4'), chimney: 'none' }, fit: { ...inside(base(.1)), blankFaces: ['front', 'left'] },
    add: [overhead(.6, 2.6, 2.2, 'right', '#d8d3c8'), man(.85, 'right'), ...lights('back', [.5], .8, 1.1, .9)],
  }, 5050],
]);

P = lot(937.18, 938.47, 3.099, 242.75, 242.75, 16.75);
picture(4677, '11th Street', [972.26, 960.93], [
  // Greige ranch, russet-tan shingles: low gabled front wing with one window, taller gable behind it, timber deck and glazed door down the east side.
  [78305426, {
    parts: whole([P(-5.1, 6.8, -6.3, 3.3, 3.2, 5.3, 'gable', 'v'), P(-5.2, 2.2, 3.2, 6.6, 2.85, 4.3, 'gable', 'v')]),
    outline: [[-5.23, 3.17], [-5.13, 3.17], [-5.13, -6.33], [6.83, -6.33], [6.83, 3.33], [2.23, 3.33], [2.23, 6.63], [-5.23, 6.63]].map(p => P.world(...p)), style: siding('#cfcabb', '#c0977e', trim), fit: inside(P.raise(.45, '#a7a298', 'block')),
    add: [sash(.24, .8, null, .8, 1.35), pair(.8, 1.4, .9, 1.35), drain(.6), porch(.32, .84, 2.6, 'none', 0, { face: 'right', colour: '#a5714a', deckColour: '#a5714a', concreteColour: '#a5714a', railing: true, stepAt: .9 }), door(.38, '#e6e6e1', .9, 'right'), pair(.57, 1.4, .9, 1.2, 'right'), sash(.9, .9, null, .9, 1.2, 'right'), sash(.6, .9, null, .8, 1.3, 'left'), sash(.85, .9, null, .8, 1.3, 'left'), ...lights('back', [.3, .7]), stack(P.world(.4, 1.7), 242.665, 5.9, '#c9c7c0', .3, .3, 'metal'),
      ...fences([P.world(-7, 9.5), P.world(12, 9.5), P.world(12, -8)], 1.1, '#b9bcbb', 'chain-link')],
    planting: [bush(.72, 2.2, 1.7, '#6d9347', 1.1)],
  }, 5164],
]);

P = lot(-851.43, 2038.61, 3.134, 230.48, 230.48, 21.5);
picture(4652, 'Rosewood Lane', [-816.23, 2062.35], [
  // Tan ranch under a taupe hip, brown shutters: recessed porch with a long white rail at the west end of the front, two windows round the east corner.
  [162255546, {
    parts: whole([P(-9.3, 9.3, -2.4, 6.7, 2.95, 4.7, 'hip', 'u'), P(-7.1, 1.7, -7, -2.3, 2.85, 3.5, 'gable', 'u')]), style: siding('#b5a797', '#a39588', trim), fit: roofed(inside(P.raise(.35, '#a7a298', 'block')), [[-9.33, -2.43], [-7.13, -2.43], [-7.13, -7.03], [1.73, -7.03], [1.73, -2.43], [9.33, -2.43], [9.33, 6.73], [-9.33, 6.73]].map(p => P.world(...p))),
    outline: [[-9.3, 5], [-.6, 5], [-.6, 6.7], [9.3, 6.7], [9.3, -2.4], [1.7, -2.4], [1.7, -7], [-7.1, -7], [-7.1, -2.4], [-9.3, -2.4]].map(p => P.world(...p)),
    add: [porch(0, .47, 1.65, 'none', 4, { surveyedSupports: true, colour: trim, postWidth: .13, railing: true, stepAt: .93, deckColour: '#a9a69e' }), door(.4, '#e6e6e1', .5), three(.18, 2.2, .7, 1.4), sash(.56, .95, '#66534a', .75, 1.4), sash(.76, .95, '#66534a', .75, 1.4), ...[.3, .43].map(u => sash(u, .9, '#66534a', .8, 1.35, 'right')), ...lights('left', [.25, .5]), ...lights('back', [.15, .85])],
    planting: [bush(.93, 2.6, 2.4, '#4c6b36', 1.3), shrub(.12, 1.8, 2, 'right', '#7da34d', 1), shrub(.55, 1.6, .7, 'right', '#c1a640', .9)],
  }],
]);

P = lot(-1041.04, 1265.21, 6.281, 234.27, 234.27, 19.75);
picture(4655, 'Bryan Street', [-1002.7, 1240.15], [
  // White ranch, russet-brown shingles: low gable to the street with two slate-shuttered windows, a high strip light in the plain east wall.
  [71214321, {
    parts: whole([P(-8.1, -.4, -3.9, 6.4, 2.7, 4.3, 'gable', 'v'), P(-.6, 8.1, -6.4, 4.2, 2.63, 4.6, 'gable', 'u'), P(-.6, 2, -6.4, -3.8, 2.6, 2.6, 'flat', 'u')]),
    outline: [[-8.13, -3.93], [-0.63, -3.93], [-0.63, -6.43], [8.13, -6.43], [8.13, 4.23], [-0.37, 4.23], [-0.37, 6.43], [-8.13, 6.43]].map(p => P.world(...p)), style: siding('#eff0f1', '#a5877a', trim), fit: inside(P.raise(.35, '#a7a298', 'block')),
    add: [sash(.11, .95, '#454a58', .75, 1.4), sash(.32, .95, '#454a58', .75, 1.4), door(.55, '#e6e6e1', .5), stoop(.5, .6, 1.2), three(.75, 2.4, .7, 1.4), sash(.93, .9, '#454a58', .8, 1.3), glass('left', .7, 1.3, 1.6, .5, trim, [2, 1]), sash(.35, .85, '#454a58', .9, 1.2, 'left'), ...lights('right', [.35, .7]), ...lights('back', [.2, .5])],
    planting: [bush(.2, 3, 1, '#6d9347', .9), bush(.42, 2.6, 1.4, '#55773c', 1), shrub(.62, 2, .7, 'left', '#8b7a5c', .7)],
  }],
]);

P = lot(-1025.55, 2087.70, -0.009, 225.77, 225.77, 20.25);
picture(4704, 'Rosewood Lane', [-990.1, 2064.87], [
  // Pale blue-white cottage, light ribbed roof ridged to the street: tall red brick chimney up the front gable, narrow black-shuttered windows, more white windows down the west side.
  [1733182342, {
    parts: whole([P(-7.6, 5.4, -6, 5.6, 2.75, 4.7, 'gable', 'v')]),
    outline: [[-7.63, -6.03], [5.43, -6.03], [5.43, 5.63], [-7.63, 5.63]].map(p => P.world(...p)), style: steelRoof(siding('#d3dbde', '#c9c9c4', trim)), fit: inside(P.raise(.35, '#a7a298', 'block')),
    add: [outside(stack(P.world(-1.9, 5.8), 225.516, 5.7, '#9b4a3c', 1.25, .6), 225.7), sash(.7, .85, '#3a3f45', .8, 1.45), sash(.2, .9, null, .8, 1.4), door(.88, '#e6e6e1', .5), stoop(.82, .94, 1.2), sash(.6, .85, null, .85, 1.3, 'right'), sash(.85, .85, null, .85, 1.3, 'right'), sash(.25, .85, null, .85, 1.3, 'right'), pair(.35, 1.6, .85, 1.35, 'back'), sash(.75, .9, null, .85, 1.3, 'back'), ...lights('left', [.3, .7])],
    planting: [bush(.02, 3.6, 3.4, '#5f7f3e', 3.6), bush(.52, 3, 1.2, '#7f9f50', 4), bush(.85, 2.6, 1.1, '#7f9f50', 4.4)],
  }, 4641],
]);

P = lot(-1039.11, 1220.20, 3.140, 231.91, 231.91, 18.5);
picture(4656, 'Bryan Street', [-1002.7, 1240.15], [
  // White ranch on a raised block base, grey hip roof: black-shuttered windows to the east, porch cut in at the west with a timber ramp rail, shrubs massed along the front.
  [76497411, {
    parts: whole([P(-11.8, 6.9, -4.4, 5.2, 3.75, 5.6, 'hip', 'u')]), style: siding('#eceeed', '#a9a9ab', trim), fit: roofed(P.raise(.95, '#b5b2a9', 'block'), [[-11.83, -4.43], [6.93, -4.43], [6.93, 5.23], [-11.83, 5.23]].map(p => P.world(...p))),
    outline: [[-10, 3.2], [-1, 3.2], [-1, 5.2], [6.9, 5.2], [6.9, -4.4], [-11.8, -4.4], [-11.8, 5.2], [-10, 5.2]].map(p => P.world(...p)), driveway: P.drive(-8.5, 5.4, 3),
    add: [porch(.1, .57, 1.9, 'none', 4, { surveyedSupports: true, colour: '#8a6a4f', postColour: trim, postWidth: .14, railing: true, stepAt: .15, deckColour: '#9a8a78' }), door(.36, '#4a4d50', .6), pair(.2, 1.5, .7, 1.4), three(.49, 2, .7, 1.4), sash(.69, .95, '#33383a', .75, 1.4), sash(.87, .95, '#33383a', .75, 1.4), ...lights('right', [.3, .7]), ...lights('left', [.35, .7]), ...lights('back', [.15, .4, .65, .88])],
    planting: [bush(.56, 2.6, 2, '#4a6a34', 1.3), bush(.68, 2.2, 1.1, '#63853f', 1.1), bush(.78, 2.2, 1, '#55773c', 1.1), bush(.98, 1.7, 2.8, '#6d9347', .9)],
  }],
]);
P = lot(-1113.19, 1695.22, 1.542, 225.03, 225.03, 20.25);
picture(5408, 'Sunset Avenue', [-1090.74, 1666.41], [
  // Long blue-grey ranch, brown-grey shingles: shuttered window, wide shuttered picture window, big grey garage door at the north end, blank gable.
  [1618801664, {
    parts: whole([P(-8.4, 8.4, -4.1, 4.1, 2.65, 4.4, 'gable', 'u')]),
    outline: [[-8.43, -4.13], [8.43, -4.13], [8.43, 4.13], [-8.43, 4.13]].map(p => P.world(...p)), style: siding('#a3abb2', '#80797a', '#e6e8ea'), fit: inside(base(.22)), driveway: P.drive(5.6, 4.2, 5),
    add: [sash(.235, .95, '#5b6875', .75, 1.35), { ...three(.48, 2, .75, 1.4), shutters: '#5b6875' }, overhead(.8, 4.4, 2.15, 'front', '#7d8994'), door(.61, '#e6e6e1', .5), sash(.08, .9, '#5b6875', .75, 1.35), sash(.35, .85, null, .9, 1.2, 'left'), ...lights('back', [.2, .45, .75]), drain(.99)],
  }, 6631],
]);

P = lot(-1047.14, 2090.26, 0.011, 224.28, 224.28, 23);
picture(4641, 'Hillcrest Street', [-1079.12, 2124.07], [
  // Long tan ranch under russet hips, cream chimney: rear wing with a white-posted corner porch to the west and a row of windows along its south wall.
  [1751875851, {
    parts: whole([P(-9.7, 17.2, 0, 9.6, 2.85, 4.5, 'hip', 'u'), P(-2.4, 8, -8.7, .1, 2.8, 4.2, 'hip', 'v')]), style: siding('#b3a897', '#a5705a', trim), fit: roofed(base(.25), [[-9.73, -0.03], [-2.43, -0.03], [-2.43, -8.73], [8.03, -8.73], [8.03, -0.03], [17.23, -0.03], [17.23, 9.63], [-9.73, 9.63]].map(p => P.world(...p))), driveway: P.drive(-5.6, 9.7, 5),
    outline: [[-9.7, 0], [-2.4, 0], [-2.4, -8.7], [6, -8.7], [6, 0], [17.2, 0], [17.2, 9.6], [-9.7, 9.6]].map(p => P.world(...p)),
    add: [{ ...porch(.53, .985, 2, 'none', 4, { face: 'right', surveyedSupports: true, colour: trim, postWidth: .16, deckColour: '#a9a69e' }) }, { ...door(.72, '#e6e6e1', .8, 'right') }, { ...pair(.86, 1.5, .8, 1.35, 'right') }, { ...sash(.57, .9, null, .8, 1.35, 'right') },
      pair(.09, 1.5, .85, 1.3, 'back'), pair(.2, 1.6, .85, 1.3, 'back'), sash(.31, .8, null, .85, 1.3, 'back'), sash(.46, .9, null, .8, 1.35, 'back'), sash(.54, .9, null, .8, 1.35, 'back'), pair(.64, 1.6, .8, 1.35, 'back'), sash(.85, .9, null, .85, 1.3, 'back'),
      stack(P.world(10, 4.2), 224.28, 5.7, '#cfc6b2', 1.5, .8, 'stone'), overhead(.15, 4.6, 2.1, 'front', '#ebe8e0'), door(.36, '#e6e6e1', .5), stoop(.32, .4, 1.3), three(.5, 2.4, .7, 1.4), pair(.7, 1.6, .8, 1.3), pair(.88, 1.6, .8, 1.3)],
  }],
]);

P = lot(-1096.58, 2158.70, 1.558, 224.05, 224.05, 13);
picture(4643, 'Hillcrest Street', [-1079.12, 2124.07], [
  // White ranch on a dark stone base, grey roof with a black flue: posted porch cut in along most of the front, dark-framed garage opening at the north end, two windows in the plain south gable.
  [1707627973, {
    parts: whole([P(-7.6, 7.6, -4.8, 4.8, 3.15, 5.3, 'gable', 'u')]), style: siding('#eff0ef', '#9f9b98', trim), fit: roofed(P.raise(.35, '#6b6660', 'stone'), [[-7.63, -4.83], [7.63, -4.83], [7.63, 4.83], [-7.63, 4.83]].map(p => P.world(...p))), driveway: P.drive(5, 4.9, 5),
    outline: [[-7.6, 3], [2.8, 3], [2.8, 4.8], [7.6, 4.8], [7.6, -4.8], [-7.6, -4.8]].map(p => P.world(...p)),
    add: [porch(0, .68, 1.8, 'none', 5, { surveyedSupports: true, colour: trim, postWidth: .12, railing: true, stepAt: .9, deckColour: '#a9a69e' }), pair(.13, 1.6, .7, 1.45), door(.42, '#4a3b34', .5), three(.27, 2, .7, 1.45), sash(.58, .95, null, .75, 1.4), { ...overhead(.86, 2.7, 2.15, 'front', '#4a4644'), frame: '#2f2f31' },
      ...lights('left', [.22, .6], .95, .85, 1.35), stack(P.world(4.2, -.2), 224.05, 6.7, '#2f2f31', .3, .3, 'metal'), ...lights('back', [.15, .4, .65, .88])],
    planting: [bush(.03, 1.6, 1.4, '#5f7f3e', .8)],
  }, 6348],
]);

P = lot(-1206.84, 1703.96, 1.565, 228.63, 228.63, 22.25);
picture(4640, 'Peacher Street', [-1183.02, 1741.07], [
  // Charcoal-brown shake ranch under russet shingles: white octagon vent, white-cased windows, dark recessed entry, white garage door at the north end.
  [1763966998, {
    parts: whole([P(-9.3, 9.2, -4.9, 5, 2.7, 4.8, 'gable', 'u')]), style: siding('#726c6c', '#94614f', trim), fit: roofed(P.raise(.35, '#8d8780', 'block'), [[-9.33, -4.93], [9.23, -4.93], [9.23, 5.03], [-9.33, 5.03]].map(p => P.world(...p))), driveway: P.drive(7.2, 5.1, 3.4),
    outline: [[-9.3, 5], [-2.2, 5], [-2.2, 3.8], [1.2, 3.8], [1.2, 5], [9.2, 5], [9.2, -4.9], [-9.3, -4.9]].map(p => P.world(...p)),
    add: [pair(.12, 1.8, .7, 1.4), sash(.31, .7, null, 1.1, .95), porch(.385, .565, 1.2, 'none', 2, { surveyedSupports: true, colour: trim, postWidth: .12, deckColour: '#a9a69e' }), door(.45, '#e6e6e1', .5), pair(.65, 1.9, .55, 1.6), sash(.775, .7, null, 1.1, .95), overhead(.895, 2.6, 2.1, 'front', '#efeee9'),
      sash(.55, .9, null, .8, 1.5, 'left'), vent(.5, 3.3, 'left', .6, .6), glass('left', .75, .8, -.28, .28), ...lights('right', [.4]), ...lights('back', [.15, .4, .65, .88]), drain(.005)],
    planting: [bush(.2, 1.6, .7, '#5f7f3e', .8), shrub(.75, 1.2, .8, 'left', '#5f7f3e', .8)],
  }, 4949],
]);

P = lot(-1209.50, 1774.04, 1.593, 226.45, 226.45, 20);
picture(5379, 'Peacher Street', [-1186.38, 1808.18], [
  // Pale blue-white ranch, grey roof, dark grey shutters: broad south gable, two shuttered pairs, white-railed stoop past the middle of the front.
  [1611066662, {
    parts: whole([P(-9.4, 9.4, -1.5, 7.9, 2.6, 4.7, 'gable', 'u'), P(.7, 9.1, -8.1, -1.4, 2.5, 3.9, 'gable', 'v')]),
    outline: [[-9.43, -1.53], [0.67, -1.53], [0.67, -8.13], [9.13, -8.13], [9.13, -1.53], [9.43, -1.53], [9.43, 7.93], [-9.43, 7.93]].map(p => P.world(...p)), style: siding('#dbe1e6', '#a0a3a8', trim), fit: inside(P.raise(.35, '#a7a59d', 'block')), entryWalk: P.walk(2.4, 10),
    add: [{ ...pair(.11, 1.5, .75, 1.35), shutters: '#555a61' }, { ...pair(.36, 1.6, .75, 1.35), shutters: '#555a61' }, door(.63, '#e6e6e1', .5), porch(.52, .74, 1.7, 'none', 0, { railing: true, colour: trim, deckColour: '#a9a69e', stepAt: .5 }), sash(.83, .95, '#555a61', .8, 1.35), sash(.94, .95, '#555a61', .8, 1.35), sash(.27, .95, '#555a61', .8, 1.4, 'left'), sash(.42, .8, '#555a61', .9, 1.2, 'right'), ...lights('right', [.7]), ...lights('back', [.25, .7, .9]), drain(.005)],
  }, 4639],
]);

P = lot(-1193.74, 1941.53, 1.546, 221.41, 221.41, 17.25);
picture(6605, 'Peacher Street', [-1172.95, 1967.19], [
  // Greige ranch, tan-brown shingles, slate-blue shutters: broad south gable with one window, small cross gable beyond the first pair, low rear wing.
  [1741896020, {
    parts: whole([P(-6.7, 6.6, -2.4, 6.3, 2.95, 4.7, 'gable', 'u'), P(-6.6, -.3, -6.4, -2.3, 2.7, 3.9, 'gable', 'v'), P(.3, 4.8, 3, 7.2, 3.02, 4.3, 'gable', 'v')]),
    outline: [[-6.73, -2.43], [-6.63, -2.43], [-6.63, -6.43], [-0.27, -6.43], [-0.27, -2.43], [6.63, -2.43], [6.63, 6.33], [4.83, 6.33], [4.83, 7.23], [0.27, 7.23], [0.27, 6.33], [-6.73, 6.33]].map(p => P.world(...p)), style: siding('#c3baab', '#a27d63', trim), fit: inside(P.raise(.3, '#a7a298', 'block')),
    add: [{ ...pair(.13, 1.4, .8, 1.35), shutters: '#4a5766' }, door(.31, '#e6e6e1', .5), stoop(.24, .36, 1.2), three(.7, 2.2, .75, 1.4), sash(.94, .9, '#4a5766', .8, 1.35), { ...sash(.36, .9, '#4a5766', .9, 1.4, 'left') }, sash(.74, .8, null, 1.1, 1.05, 'left'), drain(.01), ...lights('right', [.3]), ...lights('back', [.2, .7])],
    planting: [bush(.1, 1.1, .7, '#8fa64f', .8), bush(.5, 2.8, 2, '#587a3c', 1.9)],
  }, 4664],
]);

P = lot(-1193.44, 1962.71, 1.546, 220.28, 220.28, 17.5);
picture(6605, 'Peacher Street', [-1172.95, 1967.19], [
  // Cream lap-sided ranch, brown shingles: raised dark-railed deck, triple picture window, door between two lamps, red chimney over it, vine mound at the north end.
  [1603781218, {
    parts: whole([P(-6.4, 6.5, -6.9, 6.9, 3.2, 5.2, 'gable', 'u')]),
    outline: [[-6.43, -6.93], [6.53, -6.93], [6.53, 6.93], [-6.43, 6.93]].map(p => P.world(...p)), style: siding('#e6dfc6', '#8d7b74', trim), fit: inside(P.raise(.75, '#8a8378', 'block')),
    add: [porch(.1, .58, 1.7, 'none', 0, { colour: '#3b3130', deckColour: '#6d5c52', railing: true, stepAt: .92, skirt: 'lattice', skirtColour: '#3b3130' }), three(.32, 2.6, .55, 1.4), door(.5, '#5a3a30', .5), lamp(.445), lamp(.555), pair(.79, 1.6, .7, 1.35), sash(.33, .9, '#8f4a42', .8, 1.35, 'left'), sash(.68, .9, '#8f4a42', .8, 1.35, 'left'), stack(P.world(1.2, .4), 220.28, 6.1, '#8c4a3c', .9, .7), ...lights('right', [.3, .7]), ...lights('back', [.2, .5, .8])],
    planting: [bush(.76, 3.2, 2.6, '#5f8a3c', 1.8), bush(.05, 2.6, 1.6, '#4f7036', 2), bush(.33, 4, .7, '#3f5a30', 2.3), shrub(.6, 3, 1.4, 'left', '#6b8b46', 1.2)],
  }, 4664],
]);

P = lot(-1314.17, 1804.59, 1.562, 226.27, 226.27, 22.25);
picture(4647, 'Grandview Street', [-1290.97, 1767.51], [
  // Pale sage ranch, russet-tan shingles: posted porch along the front, white garage door at the north end, blue-white boarded gable with an octagon vent over two windows and a door.
  [1735611447, {
    parts: whole([P(-8.8, 8.7, -2.1, 6.3, 3.05, 4.9, 'gable', 'u'), P(-6.2, 2.4, -6.3, -2, 2.95, 4.5, 'gable', 'v')]), style: siding('#b3c2bc', '#ad8e80', trim), fit: roofed(P.raise(.1, '#a7a59d', 'block'), [[-8.83, -2.13], [-6.23, -2.13], [-6.23, -6.33], [2.43, -6.33], [2.43, -2.13], [8.73, -2.13], [8.73, 6.33], [-8.83, 6.33]].map(p => P.world(...p))), driveway: P.drive(6, 6.4, 5.5),
    outline: [[-8.8, 4.7], [3.4, 4.7], [3.4, 6.3], [8.7, 6.3], [8.7, -2.1], [2.4, -2.1], [2.4, -6.3], [-6.2, -6.3], [-6.2, -2.1], [-8.8, -2.1]].map(p => P.world(...p)),
    add: [porch(0, .695, 1.6, 'none', 5, { surveyedSupports: true, colour: trim, postWidth: .12, deckColour: '#a9a69e', railing: [.0, .5] }), door(.52, '#e6e6e1', .5), pair(.14, 1.6, .7, 1.4), three(.36, 2.2, .7, 1.4), sash(.63, .95, null, .7, 1.4), overhead(.85, 2.7, 2.1, 'front', '#f1f1ed'),
      boards('right', .001, .665, 2.95, 4.7, '#d5dfe2', 'wood', { vertical: true }), vent(.33, 3.65, 'right', .55, .55), sash(.2, .85, null, .9, 1.2, 'right'), man(.4, 'right', '#eeeeea'), sash(.55, .9, null, .9, 1.2, 'right'), ...lights('left', [.3]), ...lights('back', [.1, .4, .6])],
  }, 4990],
]);

P = lot(-1497.89, 1470.03, -1.596, 217.71, 217.71, 18.5);
picture(4658, 'Jansen Street', [-1522.77, 1436.49], [
  // Long cream ranch, brown-grey shingles: white door, black-shuttered windows, open garage bay cut deep into the south end below a brick chimney.
  [2027753620, {
    parts: whole([P(-9.6, 9.6, -5.5, 5.6, 3.1, 4.6, 'gable', 'u')]),
    // 4658: keep the garage end and take the mouth south of the transformer pole.
    outline: [[-9.63, -5.53], [9.63, -5.53], [9.63, 5.63], [-9.63, 5.63]].map(p => P.world(...p)), style: siding('#e6dfc9', '#938a80', trim), fit: inside(P.raise(.2, '#a7a298', 'block')), driveway: P.drive(7, 5.7, 5, 18.5, 8),
    add: [door(.2, '#eeeeea', .8), stoop(.16, .24, 1.2), sash(.08, .95, '#33363a', .75, 1.4), { ...pair(.36, 1.6, .7, 1.45), shutters: '#33363a' }, pair(.58, 1.6, .8, 1.3), { ...overhead(.85, 4.6, 2.25, 'front', '#3a322c'), panels: [1, 1] }, stack(P.world(8.1, .3), 217.71, 5.6, '#8c5546', 1.3, .7), ...lights('left', [.3, .7]), ...lights('back', [.15, .4, .65, .88])],
    planting: [bush(.45, 1.4, .7, '#5f7f3e', .8)],
  }],
]);

P = lot(-1542.00, 1472.22, 1.546, 216.28, 216.28, 17.5);
picture(4659, 'Jansen Street', [-1522.77, 1436.49], [
  // Grey vertical-board ranch: wide triple window, a pair and a narrow light along the front, dark carport bay at the south end, plain north gable.
  [1882548628, {
    parts: whole([P(-9.2, 9.2, -4.4, 5.3, 3.15, 4.9, 'gable', 'u'), P(-1.4, 6.4, -6.4, -4.3, 2.6, 2.9, 'shed', 'u', { eaves: [2.6, 2.9], roofColour: '#d8dad9' })]),
    outline: [[-9.23, -4.43], [-1.43, -4.43], [-1.43, -6.43], [6.43, -6.43], [6.43, -4.43], [9.23, -4.43], [9.23, 5.33], [-9.23, 5.33]].map(p => P.world(...p)), style: { ...siding('#b1b3b4', '#8f9093', '#e2e4e4') }, fit: inside(P.raise(.2, '#a7a298', 'block')), driveway: P.drive(-6.8, 5.4, 4.6),
    add: [{ ...overhead(.135, 4.2, 2.3, 'front', '#34343a'), panels: [1, 1] }, door(.33, '#e6e6e1', .5), three(.52, 2.7, .7, 1.45), pair(.71, 1.5, .7, 1.45), sash(.88, .75, null, .75, 1.4), ...lights('back', [.85]), pair(.12, 1.6, .8, 1.2, 'back'), sash(.4, .8, null, .8, 1.2, 'left')],
    planting: [bush(.6, 1.2, .4, '#6b8b46', .7)],
  }, 578],
]);

export const dec21cRoute1Pass = photoPass({ name: 'Route 1 homes (round five)', homes, light, gone });
