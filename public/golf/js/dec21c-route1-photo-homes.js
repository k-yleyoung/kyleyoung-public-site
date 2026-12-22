// Round five: buildings along capture route 1, matched to the December 2026 street pictures, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, stack, shrub, wainscot, frame,
  at, sash, door, drain, porch, bush, fence } from './photo-kit.js';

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
], [
  // White cottage, gable to the street, grey roof carried over a side porch on grey posts.
  [70700329, { ...plain, wall: 'siding', wallColour: white, roofColour: '#858a85', trim, porch: 'full', porchPosts: '#9b9d9d', frontGable: true }],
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
], [
  // White cottage, grey shingles, a small gable with a diamond light over the porch.
  [547932545, { ...plain, wall: 'siding', wallColour: white, roofColour: '#8f8d88', trim, porch: 'full', porchPosts: trim, frontGable: true }],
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
], [
  // White gabled house, brown roof, a brick chimney at the back; the street front is behind the trees.
  [1008016429, { ...plain, wall: 'siding', wallColour: white, roofColour: '#76706a', trim, chimney: 'brick', chimneySide: 'left' }],
]);

picture(4548, 'Cooper Street', [-547.59, 1460.82], [], [
  // Low white house, slate-blue roof carried over a full porch.
  [58475356, { ...plain, wall: 'siding', wallColour: white, roofColour: '#8c95a3', trim, porch: 'full', porchPosts: trim }, {}, 4547],
  // White cottage under russet shingles, tall front window and a porch on a brick base.
  [47609196, { ...plain, wall: 'siding', wallColour: white, roofColour: '#a18674', trim, porch: 'full', porchPosts: trim }],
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
    parts: [P(-6.4, 6.4, -6.9, 6.9, 4, 8.6, 'gable', 'u')], storeys: 1.5,
    style: { wall: 'stone', wallColour: '#cbc2b0', roofColour: '#8d7869', trim, form: 'one-and-half', wall2: { where: 'gables', material: 'siding', colour: '#7d352e' } },
    fit: P.raise(.9, '#a59c8b', 'stone'), entryWalk: P.walk(3.6, 8.5),
    add: [sash(.36, .9, null, .8, 1.5), sash(.56, .9, null, .8, 1.5), door(.78, '#5f4031', .3), sash(.93, .8, null, .8, 1.4), stoop(.68, .88, 1.3, { concreteColour: '#dcd8cd' }),
      { kind: 'dormer', face: 'front', u: .53, style: 'shed', w: 3, wallHeight: .7, colour: '#7d352e' },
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
    style: redBrick('#a5654f'), fit: { ...base(.15), ...shop, signText: 'FURNITURE OUTLET', signAt: { face: 'left', u0: .25, u1: .9, y0: 2.35, y1: 3.5, board: '#7f9cc0', ink: '#f2f4f2', out: .1 } },
    add: [boards('left', .005, .055, 0, 3.95, '#e9e8e2', 'stucco', { projection: .1 }), boards('left', .15, .2, 0, 3.95, '#e9e8e2', 'stucco', { projection: .1 }),
      boards('left', .055, .15, 2.35, 3.8, '#efeee9'), { ...man(.103, 'left', '#2d2f33', .66), h: 2.25 }, boards('left', .95, .995, 0, 4, '#e9e8e2', 'stucco', { projection: .1 }),
      boards('left', .44, .455, 0, 2.35, '#e9e8e2', 'stucco', { projection: .1 }), boards('left', .69, .705, 0, 2.35, '#e9e8e2', 'stucco', { projection: .1 }),
      glass('left', .315, 1, .95, 1.15), { ...door(.572, '#cfcec8', .05, 'left'), w: 1, h: 2.2 }, glass('left', .83, 1.05, .95, 1.15),
      tall('left', .115, .8, 4.75, 2.1, arch), tall('left', .355, .85, 4.75, 2.1, arch), boards('left', .505, .925, 4.1, 7.95, '#f0f0ed', 'stucco', { projection: .18 }),
      boards('left', .71, .72, 4.5, 7.7, '#d5d5d0', 'stucco', { projection: .182 }), boards('left', 0, 1, 8.3, 8.55, '#8f4736', 'brick', { projection: .1 }),
      ...[.1, .3, .5, .7, .9].map(u => tall('front', u, .85, 4.75, 2, arch))],
  }, 4555],
  // Exercise equipment shop: a deep brick doorway, black-on-red board over one wide window, three arched sashes with plum hoods.
  [119710342, {
    kind: 'commercial', from: 'house', parts: [gym(-15.8, 15.8, -3.6, 3.6, 8.8, 8.8, 'flat')],
    style: redBrick('#a3604b'), fit: { ...base(.15), ...shop, signText: ['EXERCISE EQUIPMENT', 'WEIGHT MACHINES - TREADMILLS'], signAt: { face: 'left', u0: .36, u1: .92, y0: 2.4, y1: 3.65, board: '#c3272e', ink: '#1d1718', out: .08 } },
    add: [boards('left', .03, .27, 0, 2.9, '#4b2a23', 'brick'), { ...man(.15, 'left', '#3a2a26', .9), h: 2.2 }, glass('left', .635, 2.4, .65, 1.55, '#e9e8e2', [2, 1]),
      ...[.13, .48, .85].flatMap(u => [tall('left', u, .85, 4.7, 2.1, arch), boards('left', u - .085, u + .085, 7.05, 7.25, '#4d3a4a', 'wood', { projection: .16 })]),
      boards('left', 0, 1, 3.95, 4.05, '#d0a58d', 'brick'), boards('left', 0, 1, 8, 8.35, '#4d3a4a', 'wood', { projection: .17 })],
  }, 4555],
]);
picture(4555, 'Webster Street', [328.17, 1644], [
  // The tavern: varnished pine front between black posts, slate awning, a red
  // door, Bud Light board and three boarded yellow arches above.
  [506056956, {
    kind: 'commercial', from: 'house', parts: [pub(-15.8, 15.8, -3.4, 3.4, 8.8, 8.8, 'flat')],
    style: redBrick('#905b48'), fit: { ...base(.12), ...shop, signText: ['BUD', 'LIGHT'], signAt: { face: 'left', u0: .03, u1: .21, y0: 4.15, y1: 5.25, board: '#2b1d18', ink: '#e8d9b0', out: .17 } },
    add: [boards('left', 0, 1, 0, 2.95, '#c48d4e', 'wood', { vertical: true }), boards('left', 0, .035, 0, 4, '#1f2024', 'wood', { projection: .12 }), boards('left', .955, 1, 0, 4.1, '#1f2024', 'wood', { projection: .12 }),
      glass('left', .14, .65, 1, .95, '#1f2024'), glass('left', .42, .8, .95, 1.1, '#1f2024'), { ...man(.62, 'left', '#7a2430', .95), h: 2.15 }, glass('left', .85, .85, .95, 1.1, '#1f2024'),
      boards('left', .035, .955, 3.15, 4, '#4a525a'), boards('left', .02, .97, 2.95, 3.15, '#2a2d32', 'metal', { projection: .18 }),
      ...[.165, .49, .81].map(u => tall('left', u, 1, 5, 2.2, { ...arch, boarded: '#dcc98a' })), boards('left', 0, 1, 7.6, 8.5, '#7e4233', 'brick', { projection: .08 })],
  }],
  // Two matching fronts with white-sided ground floors: rectangular sashes and
  // a plum bracketed cornice at the west one, four round-headed sashes under
  // a corbelled brick frieze at the other.
  [691077482, {
    kind: 'commercial', from: 'house', parts: [twin(-3.6, 3.6, -17.4, 17.4, 8.8, 8.8, 'flat')],
    style: redBrick('#a06450'), fit: { ...base(.12), ...shop },
    add: [boards('front', 0, 1, 0, 3.75, '#ecebe6'), boards('front', .4, .6, 0, 3.75, '#dcd8c6', 'stucco', { projection: .04 }), tall('front', .24, .9, .55, 1.65), tall('front', .8, .9, .55, 1.65),
      boards('front', 0, 1, 3.75, 4.15, '#5d4348', 'wood', { projection: .14 }), ...[.13, .38, .63, .88].map(u => tall('front', u, .75, 4.75, 2, arch)), boards('front', 0, 1, 7.5, 8.45, '#8a4635', 'brick', { projection: .08 })],
  }],
  [927823369, {
    kind: 'commercial', from: 'house', parts: [west(-3, 3, -17.3, 17.4, 8.8, 8.8, 'flat')],
    style: redBrick('#8c5646'), fit: { ...base(.12), ...shop },
    add: [boards('front', 0, 1, 0, 3.75, '#ecebe6'), tall('front', .28, .85, .55, 1.65), boards('front', .42, .58, 0, 3.75, '#dcd8c6', 'stucco', { projection: .04 }), tall('front', .74, .85, .55, 1.65),
      boards('front', 0, 1, 3.75, 4.2, '#5d4348', 'wood', { projection: .14 }), ...[.2, .5, .8].map(u => tall('front', u, .95, 4.75, 2.15)), boards('front', 0, 1, 7.25, 7.5, '#5d4348', 'wood', { projection: .12 }),
      boards('front', 0, 1, 8, 8.55, '#5d4348', 'wood', { projection: .18 })],
  }, 4556],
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
    style: redBrick('#a66b56'), fit: { ...hall.raise(1, '#93624f', 'brick'), ...shop },
    add: [...[.2, .5, .8].map(u => tall('front', u, 1.05, 5, 2.4)), tall('front', .2, 1.1, .75, 2.5), tall('front', .8, 1.1, .75, 2.5), { ...man(.5, 'front', '#2b2a2c', 1.1), h: 2.6 },
      boards('front', .06, .94, 3.3, 3.65, '#b9a08a', 'stone', { projection: .08 }), boards('front', 0, .07, -.9, 9.3, '#8f4c3b', 'brick', { projection: .1 }), boards('front', .93, 1, -.9, 9.3, '#8f4c3b', 'brick', { projection: .1 }),
      boards('front', 0, 1, 7.6, 7.75, '#9a6a57', 'brick', { projection: .1 }), boards('front', 0, 1, 8.1, 8.5, '#8f4c3b', 'brick', { projection: .15 }), stoop(.36, .64, 1.2, { concreteColour: '#8a7a6c' }),
      tall('left', .14, .9, 5.2, 1.5)],
  }],
]);
picture(4553, 'Webster Street', [328.17, 1644], [], [
  // Four-storey tan brick apartment block, flat roof.
  [969608237, { ...plain, wall: 'brick', wallColour: '#d9c1a2', roofColour: '#b9b6ae', trim: '#cfc0a8', roof: 'flat' }, { kind: 'apartments', from: 'house' }],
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
    style: redBrick('#8d7b69', { trim: '#e4e1d8' }), fit: { ...base(.12), ...shop },
    add: [...[.2, .47, .74].map(u => tall('right', u, .75, 5.7, 2.1)), glass('right', .42, 1.3, 2.1, 1, '#d9d6cc'), { ...man(.12, 'right', white, .85), h: 2.2 }, { ...man(.8, 'right', '#33302d', 1.1), h: 2.3, style: 'round-arch', archColour: '#b5aa9a' },
      boards('right', 0, 1, 9, 9.6, '#75614f', 'brick', { projection: .12 })],
  }],
]);
const metal = lot(308.12, 1716.61, 3.142, 239.4, 239.27, 21.25), white1 = lot(319.83, 1708.51, 1.549, 239.325, 239.39, 16.25);
picture(4559, 'Elm Street', [340.06, 1752.8], [
  // Tall tan ribbed-metal false front with a red Coca-Cola panel, red band and shop window below, bare grey side wall.
  [425293150, {
    maxDistance: 75, parts: [metal(-3.2, 3.2, -9.1, 9.1, 10.1, 10.1, 'flat')],
    style: { wall: 'block', wallColour: '#a39f94', roofColour: '#a9a7a0', trim: '#e2ddcf', roof: 'flat' },
    fit: { ...base(.12), ...shop, signText: 'Coca-Cola', signAt: { face: 'front', u0: .27, u1: .6, y0: 6.1, y1: 7.35, board: '#b8323a', ink: '#f4ece4', out: .16 } },
    add: [boards('front', 0, 1, 5.8, 9.9, '#dcc6a2', 'wood', { vertical: true, projection: .08 }), boards('front', 0, 1, 3.7, 5.8, '#b3513c'), boards('front', 0, 1, 0, 3.5, '#b8604a', 'brick'), boards('front', 0, 1, 3.5, 3.7, '#d9d3c6', 'metal', { projection: .18 }),
      glass('front', .3, 1.7, .4, 2.6), boards('front', .46, .8, .3, 3.3, '#cdb894', 'wood', { vertical: true }), { ...man(.9, 'front', '#6b3a30', .8), h: 2.2 }],
  }],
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
], [
  // Beige cottage under a teal metal roof, gables to the street over a small porch.
  [291834834, { ...plain, wall: 'siding', wallColour: '#cfc4b5', roofColour: '#41717a', roofMaterial: 'metal', trim, porch: 'full', porchPosts: trim, frontGable: true },
    { parts: [A(-4.8, 4.8, -10.1, 7.8, 3.2, 4.9, 'gable', 'v')] }],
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
], [
  // White house under a blue metal roof, the porch along the left on white posts.
  [215384675, { ...plain, wall: 'siding', wallColour: white, roofColour: '#6d8fb9', roofMaterial: 'metal', trim, porch: 'full', porchPosts: trim }],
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
], [
  // White board-sided cottage, grey-brown roof.
  [345412837, { ...plain, wall: 'siding', wallColour: '#e9e9e6', roofColour: '#96908b', trim, porch: 'full', porchPosts: trim }],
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
], [
  // White storybook cottage: a small steep entry gable in front of the main one, dark roof.
  [307511456, { ...plain, wall: 'siding', wallColour: white, roofColour: '#4d4f54', trim, frontGable: true, chimney: 'brick', chimneySide: 'right' },
    { parts: [Q(-4.5, 4.3, -11.3, 9.4, 3.3, 6.3, 'gable', 'v'), Q(-4.5, -.3, 5, 11.4, 2.9, 4.7, 'gable', 'v')] }],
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
], [
  // White cottage under a tan hip roof, corner porch on white posts over stone piers.
  [467877465, { ...plain, wall: 'siding', wallColour: white, roofColour: '#b8a593', trim, porch: 'full', porchPosts: trim }],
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
], [
  // Low white house with black shutters under a pale metal roof.
  [713104605, { ...plain, wall: 'siding', wallColour: white, roofColour: '#d9d9d6', trim, shutters: '#2d2e31' }],
]);
picture(4567, 'West Polk Street', [-533.39, 1359.75], [], [
  // Two white cottages behind the big street trees.
  [580725107, { ...plain, wall: 'siding', wallColour: white, trim, shutters: '#2f4a3f' }],
  [447529304, { ...plain, wall: 'siding', wallColour: '#e9e6da', roofColour: '#8e8078', trim, porch: 'stoop' }],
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
], [
  // Grey bungalow under a russet metal roof, white truss in the porch gable, brick chimney.
  [830757493, { ...plain, wall: 'siding', wallColour: '#a9a096', roofColour: '#92776c', roofMaterial: 'metal', trim, porch: 'full', porchPosts: trim, frontGable: true, chimney: 'brick' }, {}, 4566],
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
], [
  // Small white outbuilding with a white metal roof behind the fence.
  [935454045, { ...plain, wall: 'siding', wallColour: '#e9e9e5', roofColour: '#e2e4e5', roofMaterial: 'metal', trim }, {}, 4570],
  // White low-gabled two-storey bungalow with blue-grey window frames and a tall sided chimney.
  [766173153, { ...plain, wall: 'siding', wallColour: white, roofColour: '#8f8379', trim: '#90a1af', chimney: 'stone' }, { parts: [A(-5, 5.1, -6.3, 6.3, 5.9, 7, 'gable', 'u')] }, 4595],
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
], [
  // Weathered white bungalow, long grey slope over a porch on red brick piers, brick chimney.
  [168486515, { ...plain, wall: 'siding', wallColour: '#ebe8df', roofColour: '#8f8a83', trim, porch: 'full', porchPosts: '#a65a46', chimney: 'brick' }],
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
], [
  // Weathered shingle-sided house behind the trees, white porch posts.
  [176042237, { ...plain, wall: 'siding', wallColour: '#a89a7c', roofColour: '#9c9286', trim, porch: 'full', porchPosts: trim }],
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
], [
  // White two-storey house with charcoal corner boards and a bracketed side porch.
  [386756937, { ...plain, wall: 'siding', wallColour: white, roofColour: '#76736f', trim: '#54565a', porch: 'portico', storeys: 2 }, { storeys: 2 }],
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
], [
  // Golden yellow foursquare with dark sage window trim, white porch.
  [142910267, { ...plain, wall: 'siding', wallColour: '#e5b970', roofColour: '#8b8178', trim: '#5c6355', porch: 'full', porchPosts: trim }, { storeys: 2, parts: [Q(-5.6, 5.6, -6.5, 6.5, 6.4, 9, 'hip', 'v')] }],
]);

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
], [
  // Pale two-storey house, mauve-brown roof with dark fascia.
  [848320704, { ...plain, wall: 'siding', wallColour: '#e9ebee', roofColour: '#a29594', trim: '#6b6265' }, { roofType: 'gable' }],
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
], [
  // White foursquare, grey hip roof, brick chimney, porch across the front.
  [31993255, { ...plain, wall: 'siding', wallColour: white, roofColour: '#87898a', trim, porch: 'full', porchPosts: trim, chimney: 'brick' }, { storeys: 2, parts: [Q(-4.5, 4.5, -4.8, 4.8, 6.4, 8.8, 'hip', 'u')] }],
]);

P = lot(450.53, 1490.72, 4.707, 237.916, 237.91, 15.25); Q = lot(450.12, 1508.63, 4.707, 237.582, 237.69, 14.75);
const brickPorch = (skirt, options) => under(0, 1, 2.6, 4, { postColour: '#8f6a5e', postWidth: .4, postTrim: false, colour: trim, railing: true, solidRail: true, treadWidth: 1.9, skirt: 'lattice', skirtColour: skirt,
  postBase: { colour: '#8f6a5e', material: 'brick', width: .62, height: .85, toGrade: true }, ...options });
picture(4587, 'Vine Street', [429.87, 1492.9], [
  // White bungalow, brown roof sweeping down over the porch; broad gabled
  // dormer, red brick piers, white solid rails over dark green lattice, concrete flight in the middle.
  [700414957, {
    parts: [P(-5.2, 5.1, -7.6, 7.7, 3.7, 8.4, 'gable', 'u')],
    style: mainPorch(siding(white, '#917a71', trim)), fit: inside(P.raise(1.1, '#a59f94', 'block')), entryWalk: P.walk(0, 10.6, 1.7),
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
], [
  // Yellow two-and-a-half storey house with white trim and a deep side porch.
  [917024187, { ...plain, wall: 'siding', wallColour: '#ecd796', roofColour: '#868c8e', trim, porch: 'full', porchPosts: trim }],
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
], [
  // Pale yellow cottage behind a board fence and trees.
  [726881499, { ...plain, wall: 'siding', wallColour: '#ece2b6', roofColour: '#aca89f', trim }],
]);

// ================================================= West Polk Street at Monroe

P = lot(-124.91, 1330.55, 3.138, 240.714, 240.75, 14);
picture(4590, 'West Polk Street', [-142.41, 1348.85], [], [
  // Tall white Victorian behind the corner maples: grey hipped roof, white porch.
  [133339202, { ...plain, wall: 'siding', wallColour: white, roofColour: '#969a9c', trim, porch: 'full', porchPosts: trim },
    { front: 3.138, storeys: 2, parts: [P(-5.2, 5.2, -7.6, 7.4, 6.2, 9.4, 'hip', 'v')] }],
  // Barn-red cottage with white trim.
  [444798932, { ...plain, wall: 'siding', wallColour: '#98584d', roofColour: '#8d8a87', trim, porch: 'stoop' }],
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
], [
  // Pale blue-grey ranch with light grey shingles.
  [957294981, { ...plain, wall: 'siding', wallColour: '#d2dade', roofColour: '#aeada9', trim, porch: 'stoop' }],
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
], [
  // White steep-gabled house, charcoal roof, white wrap-round porch over lattice.
  [307274692, { ...plain, wall: 'siding', wallColour: white, roofColour: '#626367', trim, porch: 'full', porchPosts: trim }, { storeys: 1.5 }],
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
], [
  // Pale two-storey gable house beside the ranch.
  [909794690, { ...plain, wall: 'siding', wallColour: '#dfdfdb', roofColour: '#928d86', trim }, { storeys: 2 }],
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
], [
  // Slate-grey gabled cottage with white trim and turned porch posts, deep in shade.
  [290904596, { ...plain, wall: 'siding', wallColour: '#7a808a', roofColour: '#847b75', trim, porch: 'full', porchPosts: trim, dormers: { count: 1, style: 'gable' } }, { storeys: 1.5 }],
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
], [
  // White two-storey house, slate roof, tall red chimney at the gable.
  [517221150, { ...plain, wall: 'siding', wallColour: '#e6e9ec', roofColour: '#66707c', trim, shutters: '#2f3238', chimney: 'brick' }, { storeys: 2 }],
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
picture(4607, 'Sunset Avenue', [-1089.46, 1730.61], [], [
  // Taupe ranch beyond the charcoal one.
  [1618801664, { ...plain, wall: 'siding', wallColour: '#c3bab0', roofColour: '#99928c', trim }],
]);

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
picture(4611, 'North Washington Street', [149.91, 1901.51], [], [
  // Low mottled-brick office with a white metal roof and narrow dark windows.
  [399969018, { ...plain, wall: 'brick', wallColour: '#a68d7e', roofColour: '#ececea', roofMaterial: 'metal', trim }, { kind: 'commercial', from: 'house' }],
]);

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
], [
  // White two-storey corner house: sleeping porches, brown roof, maroon shutters, brick chimney.
  [429279636, { ...plain, wall: 'siding', wallColour: white, roofColour: '#8f776c', trim, shutters: '#7f565b', porch: 'full', porchPosts: trim, chimney: 'brick' }, { storeys: 2 }],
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
], [
  // Taupe two-storey gable house behind the maples, screened white porch across the front.
  [379500092, { ...plain, wall: 'siding', wallColour: '#a49b93', roofColour: '#908681', trim, shutters: '#4c4d53', porch: 'full', porchPosts: trim }, { storeys: 2 }],
  // Arched metal carport at the end of the concrete drive.
  [838264644, { ...plain, wall: 'metal', wallColour: '#8d8378', roofColour: '#c9c5bd', roofMaterial: 'metal', trim }, { kind: 'carport', from: 'garage' }],
]);

// ================================================= Miller Street at Bryan

P = lot(-494.06, 1246.01, 4.719, 234.608, 234.62, 7.5);
picture(4616, 'Miller Street', [-504.75, 1263.71], [
  // Tall white Victorian on the corner: hipped roof, bay to the street, and a
  // corner porch in its notch with a shallow roof on clustered columns; dense shrubs round it.
  [103044196, {
    storeys: 2, parts: [P(-6.4, 6.4, -6.6, 4.9, 7.4, 11, 'hip', 'v'), P(-3.1, 3, 2, 7.9, 7.3, 9.8, 'hip', 'v')],
    style: siding(white, '#a3a3a2', trim), fit: inside(P.raise(.85, '#a9a499', 'stone')), entryWalk: P.walk(4.7, 8.4, 1.2),
    add: [porch(.745, 1, 2.9, 'shed', 3, { roofRise: .6, colour: '#efeee8', postWidth: .24, postShape: 'round', postBase: { colour: '#c4beb1', material: 'stone', width: .5, height: .7, toGrade: true }, stepAt: .5 }), man(.86, 'front', '#6a5a50'),
      ...[.33, .67].flatMap(u => [sash(u, .95, null, .8, 1.75), sash(u, .95, null, 4.3, 1.6)]), ...[.12, .88].map(u => sash(u, .9, null, 4.3, 1.6)), sash(.12, .9, null, .8, 1.75), sash(.27, 1, '#3a3a3d', .6, 1.9, 'right'), ...[.5, .8].map(u => sash(u, .95, null, .8, 1.75, 'right')), ...[.3, .55, .82].map(u => sash(u, .95, null, 4.3, 1.6, 'right'))],
    planting: [shrub(.32, 2.4, 1.5, 'right', '#35491f'), shrub(.48, 2.6, 1.7, 'right', '#35491f'), shrub(.65, 2.4, 1.6, 'right', '#3f5c2c'), bush(.6, 1.4, 1.3, '#4a6630', 1), bush(.93, 1.8, 1.5, '#35491f', 3.9)],
  }],
]);

P = lot(-492.78, 1291.81, 6.263, 233.702, 233.82, 18);
picture(4617, 'Miller Street', [-504.75, 1263.71], [
  // Blue-grey board-and-batten cottage on the corner: street gable with a
  // white-framed pair and round louvre, porch at the left on slim posts over white piers.
  [325485344, {
    extra: { front: 6.263 }, parts: [P(-.4, 5.1, -9, 9, 3.6, 6.4, 'gable', 'v'), P(-5.1, -.4, -5, 6.2, 3.6, 5.8, 'gable', 'u', { annex: true })],
    style: siding('#a6afb6', '#ae9f94', trim), fit: inside(P.raise(.4, '#e4e3dd', 'block')), entryWalk: P.walk(-2.8, 9.4),
    add: [porch(0, .455, 2.8, 'shed', 3, { roofRise: .8, colour: trim, postWidth: .16, postBase: { colour: '#e9e8e2', material: 'brick', width: .5, height: .75, toGrade: true }, railing: [0, .4], stepAt: .62 }), door(.33, '#59636c', .7), sash(.14, .85, null, .6, 1.5),
      pair(.74, 1.7, .75, 1.55), vent(.735, 4.7, 'front', .5, .5), ...[.17, .5, .76].map(u => sash(u, .75, null, .7, 1.6, 'right')), ...[.08, .25, .33, .42, .6, .68, .86].map(u => boards('right', u - .003, u + .003, 0, 3.2, '#7f8d99', 'panel', { out: .03 }))],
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

export const dec21cRoute1Pass = photoPass({ name: 'Route 1 homes (round five)', homes, light, gone });
