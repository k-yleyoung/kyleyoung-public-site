// 1st, Wilson, Hickory, Page, Jameson, Waples, Leeper, Gilbert and Keith, fitted to Chillicothe Street References.
// The first listed view is the principal one; each camera is that view's sidecar position (metres on the
// core map). The houses keep their measured footprints, roof sections and fronts. u runs from the viewer's
// left while facing each wall. Where the photographed wall is shorter than the footprint, openings are
// spaced between the photographed corners.
// Not fitted (houses only, or not readable):
// - Businesses and shops: 286015027, 563552874, 599307525, 880051900, 708492164, 465785066, 751337852,
//   780767946, 8909734, 19943536, 682162580, 369819679, 326133945, 216204258 (steel shop with an overhead door).
// - Garages and outbuildings: 694505938, 918576968, 140907003, 262135093, 395164142, 543337344, 653864630
//   (weathered board shed, larger than its footprint), 734945542 (office trailer in an industrial yard).
// - Hidden or blurred: 942993379 and 286155658 (trees), 533027512, 157723555 (shrubs), 151086166 and 566036878
//   (half behind trees), 641910506 (blurred), 704937732 and 854015814 (dark, blurred 2008 frames only).
// - Photo disagrees with the measured roof: 202676834 and 815487751 (street gable against an east-west
//   ridge), 280839823 (east-west gable against an L-shaped north-south wing).
import { sections } from './photo-kit.js';
import { frontage as sjwFrontage, applyStreetFit as sjwApplyStreetFit } from './neighborhood-photo-fits.js';

const { white: sjwWhite, sash: sjwSash, door: sjwDoor, lamp: sjwLamp, drain: sjwDrain, porch: sjwPorch,
  cladding: sjwCladding, bed: sjwBed, bush: sjwBush, row: sjwRow } = sjwFrontage;

const sjwPave = (path, width, material = 'concrete') => ({ path, widths: path.map(() => width), material });
const sjwWall = (wall, wallColour, roofColour, trim = sjwWhite, extra = {}) => ({ wall, wallColour, roofColour, trim, ...extra });
const sjwMetalRoof = (wall, wallColour, roofColour, trim = sjwWhite, extra = {}) =>
  sjwWall(wall, wallColour, roofColour, trim, { roofMaterial: 'metal', metalPanelWidth: .42, ...extra });
const sjwBase = (material, colour, height, floor) => ({ foundation: { height, material, colour }, ...(floor ? { floor } : {}) });
const sjwFramed = (feature, frame) => ({ ...feature, frame });
const sjwLight = (u, y, face = 'front') => ({ ...sjwLamp(u, face), y });
const sjwStack = (pos, datum, height, w = .6, colour = '#8a4a3a', material = 'brick') =>
  ({ kind: 'chimney', pos, datum, height, w, d: .55, material, colour, capColour: '#9a968e' });
const sjwFlue = (pos, datum, height) => ({ kind: 'chimney', pos, datum, height, w: .2, d: .2, material: 'metal', colour: '#9b9d9c' });
const sjwFence = (path, height, colour, finish) => ({ kind: 'board-fence', path, height, colour, ...(finish ? { finish } : {}) });

const sjwHomes = new Map();
function sjwSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) sjwHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// Waples Street, south of Liberia.
sjwSurvey('Waples Street', [444.01, 2655.85], [
  // 509: white lap-sided cottage under a maroon standing-seam roof, maroon corner boards and casings.
  // Two-over-two window, a glazed maroon door with the "509" plaque and a lantern, a second window;
  // wooden steps to the door on a low block foundation; stepping stones out to the gravel lane.
  [559970876, [1976], {
    style: sjwMetalRoof('siding', '#efefeb', '#7d5953', '#7d2c28', { form: 'ranch' }),
    fit: sjwBase('block', '#77746e', .18),
    add: [sjwFramed(sjwSash(.543, .8, null, .81, 1.22), '#7d2c28'),
      { ...sjwDoor(.757, '#8e2b25', .95), w: .9, h: 1.74, elevation: .36 }, sjwLight(.817, 2.06),
      sjwFramed(sjwSash(.897, .72, null, .8, 1.2), '#7d2c28'),
      sjwPorch(.718, .796, .9, 'none', 0, { elevation: .36, deckColour: '#8b7d68', colour: '#8b7d68' })],
    entryWalk: sjwPave([[450.17, 2647.31], [449.96, 2649.91], [449.12, 2652.35]], .7),
  }],
]);

// Wilson Street, west side (fronts east) at the 1202 position.
sjwSurvey('Wilson Street', [-266.24, 2314.97], [
  // White vinyl ranch, brown-grey shingled hip with a cross gable over the middle. Black-shuttered
  // windows either side of a storm-doored entry and lantern. Stained deck with a spindle rail and
  // lattice skirt runs along the front, steps at the south end, boxwoods at both corners.
  [729609218, [1202, 1203], {
    style: sjwWall('siding', '#e9e8e2', '#5f5a52', sjwWhite, { form: 'ranch' }),
    fit: sjwBase('concrete', '#9a968c', .62, 227.49),
    add: [sjwSash(.211, .95, '#1f1f1f', .85, 1.2), { ...sjwDoor(.406, '#2a2a2a', .3), h: 2.03 }, sjwLight(.489, 1.95),
      sjwSash(.583, .95, '#1f1f1f', .85, 1.2), sjwSash(.856, .95, '#1f1f1f', .85, 1.2),
      sjwPorch(.30, .74, .35, 'gable', 0, { roofOnly: true, roofRise: 1.25, gableSiding: true }),
      sjwPorch(.1, .885, 2.4, 'none', 0, { railing: true, stepAt: .16, colour: '#7b5d43', deckColour: '#7b5d43',
        skirt: 'lattice', skirtColour: '#7b5d43' }),
      sjwDrain(.01), sjwDrain(.99)],
    planting: [sjwBush(.16, 1.1, .8, '#3f5a2c', 2.9), sjwBush(.96, 1.5, .9, '#3f5a2c', .9)],
    entryWalk: sjwPave([[-286.49, 2308.71], [-284.07, 2307.72], [-282.15, 2302.55], [-281.22, 2296.7]], 1.0),
  }],
]);

// Jameson Street, north side (fronts south) at the 2044 position.
sjwSurvey('Jameson Street', [55.37, 2857.43], [
  // White vinyl cottage, dark shingles. Front-gabled porch with a sided knee wall at the west end,
  // a brown door and side light under the main eave on two posts, a window, a small window, and a
  // white east door under a little gable hood over a concrete stoop. Concrete walk to the west entry.
  [666385042, [2044, 2043], {
    style: sjwWall('siding', '#ecece6', '#48484a', sjwWhite, { form: 'bungalow' }),
    fit: sjwBase('concrete', '#9c9890', .3),
    add: [sjwPorch(.0, .335, 2.0, 'gable', 3, { solidRail: true, roofRise: 1.5, gableSiding: true, colour: '#ecece6',
      postColour: sjwWhite, deckColour: '#9c9890' }),
      sjwPorch(.335, .525, 1.3, 'shed', 2, { postColour: sjwWhite, roofColour: '#48484a', deckColour: '#9c9890' }),
      { ...sjwDoor(.392, '#4a3428', .75), w: .85 }, sjwSash(.466, .45, null, .9, 1.1),
      sjwSash(.588, .98, null, .82, 1.3), sjwSash(.796, .52, null, 1.1, .85),
      { ...sjwDoor(.922, '#e9e9e4', .5), gableHood: true }, sjwLight(.966, 1.8)],
    entryWalk: sjwPave([[54.08, 2842.04], [53.78, 2845.66], [53.64, 2849.67]], 1.0),
  }],
]);

// Keith Avenue, north side (fronts south) at the 1508 position.
sjwSurvey('Keith Avenue', [-473.13, 3487.87], [
  // Cream vinyl split-level under a tan metal roof. Two-storey west block on a tan brick wainscot with
  // white French doors and two lanterns at grade, grey-shuttered windows above and beside; brick
  // chimney at the west gable. The east wing stands on a raised block base: shuttered single and
  // paired windows, a black storm door on a concrete stoop, and a front gable with a shuttered window.
  [177168893, [1508, 1509], {
    style: sjwMetalRoof('siding', '#d9d3bf', '#b39a72', sjwWhite, { form: 'one-and-half' }),
    fit: { ...sjwBase('block', '#aaa69c', .25), outlineWalls: false, parts: [
      { c: [-475.3, 3469.55], w: 7.98, d: 9.55, angle: -1.583, type: 'gable', ridgeDir: -1.583, eave: 4.56, ridge: 6.0, datum: 213.26 },
      { c: [-464.44, 3469.55], w: 13.76, d: 9.55, angle: -1.583, type: 'gable', ridgeDir: -1.583, eave: 3.2, ridge: 4.55, datum: 213.26 },
    ] },
    add: [sjwCladding(0, .367, 'brick', '#c8b48e', .92), sjwCladding(.367, 1, 'block', '#bdb9ae', .5),
      { kind: 'door', u: .147, w: 1.5, h: 2.03, double: true, colour: '#f2f2ee', glazedPanel: { sill: .2, tint: .4 } },
      sjwLight(.09, 2.1), sjwLight(.202, 2.1),
      sjwSash(.099, .85, '#7a7d80', 3.3, .74), sjwSash(.284, .85, '#7a7d80', 3.3, .74), sjwSash(.284, .85, '#7a7d80', 1.26, .7),
      sjwSash(.432, .85, '#7a7d80', 2.03, .8), sjwSash(.574, 1.6, '#7a7d80', 2.03, .8),
      { ...sjwDoor(.685, '#26262a', .5), elevation: .85 },
      sjwPorch(.64, .72, 1.4, 'none', 0, { elevation: .85, deckColour: '#a9a69e', colour: '#a9a69e' }),
      sjwPorch(.72, 1, .6, 'gable', 0, { roofOnly: true, roofRise: 1.5, gableSiding: true }),
      sjwSash(.879, .9, '#7a7d80', 2.01, .89), sjwDrain(.37), sjwDrain(.72),
      sjwStack([-478.6, 3471.2], 213.39, 6.7, .42, '#b5553e')],
    planting: [sjwBed(.18, 7.2, .9, 4, '#c86a8a', .6), sjwBed(.64, 1.6, .6, 3, '#d65d7a', .5)],
    entryWalk: sjwPave([[-464, 3475.77], [-465.27, 3479.29], [-466.08, 3483.8]], 1.0),
    driveway: sjwPave([[-474.89, 3474.7], [-474.78, 3483.9]], 5.0, 'gravel'),
  }],
]);

// Gilbert Street, east side (fronts west) at the 1547 position.
sjwSurvey('Gilbert Street', [-320.02, 3431.17], [
  // Light-blue manufactured home with a white metal roof and a small front gable over the entry.
  // Window, glazed door with a lantern, a paired window and a wide window; open wooden stairs to the
  // door; white skirting board over a grey concrete-block foundation.
  [329336637, [1547, 1546], {
    style: sjwMetalRoof('siding', '#a9bdd0', '#e5e6e2', sjwWhite, { form: 'ranch' }),
    fit: sjwBase('block', '#8e8c86', .8, 219.85),
    add: [sjwSash(.152, .65, null, .75, 1.0), { ...sjwDoor(.341, '#e6e2d6', 1.1), h: 2.0 }, sjwLight(.392, 1.95),
      sjwSash(.558, 1.15, null, .67, 1.05), sjwSash(.843, 1.1, null, .67, 1.15),
      sjwPorch(.2, .5, .5, 'gable', 0, { roofOnly: true, roofRise: 1.1, gableSiding: true }),
      sjwPorch(.18, .39, 1.25, 'none', 0, { railing: true, stepRails: true, stepAt: .35,
        deckColour: '#8b7b62', colour: '#8b7b62' })],
  }],
]);

// 1st Street at Hickory, the 1240 position (east of the house).
sjwSurvey('1st Street', [-11.24, 2340.48], [
  // Butter-yellow vinyl bungalow under a white metal roof, its street gable (south wall) carrying a
  // gabled porch on white posts with a white rail, lattice skirt and centre steps. Red brick chimney on
  // the east slope, two windows on the east wall; chain-link fence along the walk.
  [805308693, [1240, 1238], {
    style: sjwMetalRoof('siding', '#e6d8a6', '#dcdcd6', sjwWhite, { form: 'bungalow' }),
    fit: sjwBase('block', '#9b968c', .55, 236.05),
    add: [sjwPorch(.06, .94, 2.3, 'gable', 4, { railing: true, stepAt: .5, roofRise: 1.2, gableSiding: true,
      skirt: 'lattice', skirtColour: '#47443f', postColour: sjwWhite, deckColour: '#8d8a82', face: 'right' }),
      { ...sjwDoor(.6, '#e8e6dc', .5, 'right') }, sjwSash(.3, .9, null, .8, 1.3, 'right'),
      sjwSash(.46, .85, null, .85, 1.25, 'back'), sjwSash(.81, .85, null, .85, 1.25, 'back'),
      { kind: 'gable-vent', face: 'right', u: .5, y: 3.85, w: .45, h: .3, colour: sjwWhite },
      sjwDrain(.02, 'back'), sjwStack([-24.0, 2320.5], 235.71, 6.1, .55, '#9a3b2c'),
      // Round the corner from Walnut Street to the gate, and on to the drive (1238, 1240).
      sjwFence([[-34.9, 2304], [-33.9, 2330.4], [-26.98, 2330.7]], 1.2, '#b6b9b5', 'woven-wire'),
      sjwFence([[-25.51, 2330.7], [-18.8, 2330.5]], 1.2, '#b6b9b5', 'woven-wire')],
    entryWalk: sjwPave([[-26.34, 2327.87], [-26.24, 2331.47]], 1.0),
    planting: [sjwBush(.75, .9, .7, '#4c6633', 2.6)],
  }],
]);

// Leeper Street, west side (fronts east) at the 1371 position.
sjwSurvey('Leeper Street', [95.03, 2575.11], [
  // White steel-sided dwelling with a white metal roof; a shed porch on four white posts runs along the
  // front over a concrete slab. Small slider window, dark glazed door, a window behind the porch
  // fridge, a window with a wall AC unit, and a white overhead door at the north end.
  [767372713, [1371, 1369], {
    style: sjwMetalRoof('metal', '#eeeeeb', '#f0f0ec', sjwWhite, { form: 'ranch' }),
    fit: { ...sjwBase('concrete', '#a5a29b', .15), parts: [{ c: [73.65, 2568.485], w: 16.97, d: 16.44, angle: -0.046,
      type: 'gable', ridgeDir: -0.046, eave: 3.75, ridge: 4.95, datum: 234.14 }] },
    add: [sjwPorch(.02, .84, 2.6, 'shed', 4, { postColour: sjwWhite, roofColour: '#f0f0ec', deckColour: '#b5b2aa' }),
      sjwSash(.145, .85, null, 1.15, .6), { ...sjwDoor(.244, '#2d2f31', .25), w: .9 },
      sjwSash(.399, 1.1, null, 1.0, .9), sjwSash(.61, 1.0, null, .95, 1.0),
      { kind: 'garage-door', u: .9, w: 2.7, h: 2.4, colour: '#f2f2ee', panels: [4, 5] },
      sjwDrain(.995)],
    entryWalk: sjwPave([[85.26, 2572.36], [90.06, 2572.14]], 1.2),
    driveway: sjwPave([[81.57, 2561.83], [90.56, 2561.42]], 4.2),
  }],
]);

// Wilson Street at 1st, the 1202 and 1206 positions.
sjwSurvey('Wilson Street', [-266.24, 2314.97], [
  // Beige vinyl cottage under grey shingles: storm-doored entry and two windows under a porch on
  // square posts across the north half, wooden steps with a rail at the north end; shrub at the porch.
  [595517426, [1202], {
    style: sjwWall('siding', '#d8cfb8', '#66655f', sjwWhite, { form: 'bungalow' }),
    fit: sjwBase('concrete', '#9a968c', .45, 227.15),
    add: [{ ...sjwDoor(.6, '#3a3a38', .3) }, sjwSash(.72, .55, null, .95, 1.05), sjwSash(.88, .85, null, .85, 1.2),
      sjwSash(.25, .9, null, .85, 1.2), sjwPorch(.6, .99, 1.6, 'shed', 3, { railing: [.75, 1], postColour: '#ecebe4',
        deckColour: '#8d887d', roofColour: '#66655f', stepAt: .84 }), sjwDrain(.99)],
    planting: [sjwBush(.78, 1.3, 1.0, '#47652f', 2.3)],
    entryWalk: sjwPave([[-293.31, 2322.2], [-288.02, 2321.13]], .9),
  }],
]);
sjwSurvey('1st Street', [-265.54, 2339.26], [
  // White vinyl cottage at Wilson and 1st, grey shingled roof with the street gable over a porch of
  // square white posts and a white spindle rail on a lattice skirt; two windows along the east side,
  // a stuccoed chimney behind the ridge.
  [942988418, [1206], {
    style: sjwWall('siding', '#ebebe5', '#5d5b57', sjwWhite, { form: 'bungalow' }),
    fit: sjwBase('block', '#9a968c', .55, 227.2),
    add: [sjwPorch(.03, .97, 2.2, 'shed', 3, { railing: true, stepAt: .5, skirt: 'lattice', skirtColour: '#e6e6e0',
      postColour: sjwWhite, roofColour: '#5d5b57', deckColour: '#8d887d' }),
      { ...sjwDoor(.5, '#e8e8e2', .5) }, sjwSash(.2, .85, null, .8, 1.3), sjwSash(.8, .85, null, .8, 1.3),
      sjwSash(.45, .8, null, .85, 1.3, 'right'), sjwSash(.76, .8, null, .85, 1.3, 'right'),
      { kind: 'chimney', at: 'ridge', u: .7, w: .6, d: .6, material: 'stucco', colour: '#c9c6bd' }],
    entryWalk: sjwPave([[-275.02, 2356.82], [-269.33, 2355.69]], 1.0),
  }],
]);

// Hickory Street, west side, from the 1227 position on 1st.
sjwSurvey('Hickory Street', [-134.96, 2346.0], [
  // White-painted masonry bungalow under a galvanized standing-seam hip. Paired and single sashes along
  // the east wall; on the north end a gabled porch on square white columns over dark block piers, and a
  // cross gable with a vent above it; stuccoed chimney at the ridge.
  [170574167, [1227, 1229], {
    style: sjwMetalRoof('stucco', '#e4e4de', '#b9bcbb', sjwWhite, { form: 'bungalow' }),
    fit: sjwBase('block', '#8d8a83', .5, 233.6),
    add: [sjwSash(.41, .5, null, .9, 1.4), sjwSash(.47, .5, null, .9, 1.4), sjwSash(.64, .55, null, .9, 1.45),
      sjwSash(.71, .55, null, .9, 1.45), sjwSash(.9, .7, null, .75, 1.6),
      sjwPorch(.12, .9, 2.6, 'gable', 3, { face: 'right', roofRise: 1.3, postWidth: .26, postColour: sjwWhite,
        roofColour: '#b9bcbb', deckColour: '#a09c94', gableSiding: false, colour: '#d6d6d0',
        postBase: { colour: '#45413d', material: 'block', width: .42, height: 1.0, toGrade: true } }),
      sjwPorch(.32, .68, .3, 'gable', 0, { face: 'right', roofOnly: true, roofRise: 1.5, colour: '#d6d6d0', vent: .5 }),
      { ...sjwDoor(.5, '#5d5f60', .45, 'right') }, sjwSash(.25, .8, null, .9, 1.4, 'right'),
      sjwSash(.78, .8, null, .9, 1.4, 'right'),
      sjwStack([-148.9, 2361.6], 233.34, 6.3, .62, '#bdbab2', 'stucco')],
    entryWalk: sjwPave([[-149.08, 2351.24], [-149.19, 2346.04]], 1.1),
  }],
]);

// 1st Street east of Hickory, the 1239 position.
sjwSurvey('1st Street', [-44.06, 2343.54], [
  // Brown-shingled 1.5-storey with steep gables. The street gable has a small hooded entry, a window
  // under a little gable hood and a white-shuttered window in the gable. Along the east side a shed porch
  // on white posts, a shuttered window, and a cross gable with a shuttered upper window.
  [443716686, [1239], {
    style: sjwWall('siding', '#7b6152', '#4a4a4b', '#e8e6df', { form: 'one-and-half' }),
    // The cross gable stands as high as the front one (photo 1239 and the scan).
    fit: { ...sjwBase('concrete', '#8e8a82', .35), parts: sections(-1.752, 234.9, [-24.27, 2356.44, 3.55, 9.3, 4.3, 6.7, 'gable', 'd'],
      [-22.98, 2354.48, 7.0, 5.9, 3.9, 6.6, 'gable', 'w', { eaves: [4, 3.9], ridgeAt: [-22.83, 2355.01] }], [-20.39, 2358.73, 3.45, 3.4, 2.7, 3.6]) },
    add: [{ ...sjwDoor(.35, '#f0efea', .5), w: .8, gableHood: true }, sjwSash(.66, 1.0, null, .85, 1.25),
      { ...sjwSash(.67, .7, '#f0efea', 3.9, 1.05), gable: true },
      sjwPorch(.28, .97, 2.2, 'shed', 3, { face: 'right', roofRise: .4, postColour: '#f0efea', roofColour: '#4a4a4b', deckColour: '#8e8a82' }),
      sjwSash(.55, .85, null, .85, 1.3, 'right'), sjwSash(.83, .85, '#f0efea', .85, 1.3, 'right'),
      { ...sjwSash(.38, .8, '#f0efea', 4.15, 1.05, 'right'), gable: true }],
    entryWalk: sjwPave([[-22.67, 2350.6], [-23.58, 2345.68]], .9),
  }],
]);

// Jameson Street at Waples, the 2044/2045 position.
sjwSurvey('Jameson Street', [55.37, 2857.43], [
  // White vinyl 1.5-storey under green shingles with a brick chimney. On the south (street) side a wide
  // gabled dormer with three windows, two tall sashes below and an entry porch with a shed roof at the
  // west corner; a lower window on the west wall. Shrubs along the south wall.
  [781201685, [2045, 2044], {
    style: sjwWall('siding', '#e9e8e2', '#5f6b52', sjwWhite, { form: 'one-and-half' }),
    fit: { ...sjwBase('concrete', '#8f8b83', .4), parts: [{ c: [75.7, 2832.5], w: 16.1, d: 11.2, angle: 1.553,
      type: 'gable', ridgeDir: 1.553, eave: 3.5, ridge: 9.4, datum: 235.072 }] },
    add: [sjwSash(.34, .85, null, .95, 1.4, 'left'), sjwSash(.73, .8, null, .95, 1.4, 'left'),
      { kind: 'dormer', face: 'left', pos: [73.71, 2836.14], w: 3.6, style: 'gable', layout: 'triple-vertical',
        windowHeight: .95, wallHeight: 1.5, colour: '#e9e8e2' },
      sjwPorch(.0, .16, 1.6, 'shed', 2, { face: 'left', postColour: sjwWhite, roofColour: '#5f6b52', deckColour: '#9a968e' }),
      { ...sjwDoor(.07, '#ecebe5', .5, 'left') },
      sjwSash(.2, .5, null, 1.0, .9, 'back'), sjwSash(.45, .5, null, 1.0, .9, 'back'),
      sjwDrain(.48, 'left'), sjwStack([71.1, 2832.6], 235.33, 10.0, .6, '#8f4a3a')],
    planting: [sjwRow([.42, .52], 1.4, 1.0, '#4a6a32', .8).map(p => ({ ...p, face: 'left' }))].flat(),
  }],
]);

// Keith Avenue, the 1513 position.
sjwSurvey('Keith Avenue', [-370.69, 3486.91], [
  // Single-wide mobile home, end to the street: ribbed white metal walls and low gable, a three-sash
  // window in the street end, white metal skirting; a covered wooden deck with steps on the west side.
  [362103438, [1513], {
    style: sjwMetalRoof('metal', '#dcdcd7', '#dedfdb', sjwWhite, { form: 'mobile' }),
    fit: sjwBase('metal', '#e7e7e3', .7),
    add: [sjwSash(.345, .95, null, .6, 1.4), sjwSash(.52, .95, null, .6, 1.4), sjwSash(.695, .95, null, .6, 1.4),
      sjwPorch(.78, 1, 1.9, 'shed', 2, { face: 'left', railing: true, colour: '#5e4a3a', deckColour: '#6b5644',
        postColour: '#5e4a3a', roofColour: '#5a4a3c' })],
  }],
]);

// Keith Avenue at Gilbert, the 1545 position.
sjwSurvey('Keith Avenue', [-259.42, 3480.6], [
  // Light grey single-wide under a flat metal roof, long side to the camera: a small window, a high
  // window and a white door with a small light toward the east end.
  [1031940500, [1545, 1546], {
    style: sjwMetalRoof('metal', '#bfc1be', '#c9cac6', sjwWhite, { form: 'mobile' }),
    fit: sjwBase('metal', '#c4c4bf', .6),
    add: [sjwSash(.3, .7, null, .9, .9, 'right'), sjwSash(.54, .55, null, 1.25, .55, 'right'),
      { ...sjwDoor(.65, '#efefeb', .9, 'right') }, sjwPorch(.6, .7, 1.0, 'none', 0, { face: 'right', deckColour: '#8a7d68', colour: '#8a7d68' })],
  }],
]);

// Page Street at Wilson. Only May 2008 imagery exists for this camera, so these two follow that date.
sjwSurvey('Page Street', [-263.02, 2463.42], [
  // White 1.5-storey with its gable to the street and a sash in the gable, a full-width porch on square
  // white columns, dark shingles, brick chimney toward the back of the ridge, three sashes along the
  // south side (window AC unit in the first) on a red brick foundation.
  [792105957, [749, 1214], {
    style: sjwWall('siding', '#e6e6e0', '#4f4a47', sjwWhite, { form: 'one-and-half' }),
    fit: sjwBase('brick', '#7d4a3c', .5),
    add: [sjwPorch(0, 1, 2.4, 'shed', 4, { postWidth: .22, postColour: sjwWhite, roofColour: '#4f4a47', deckColour: '#8f8b83' }),
      { ...sjwSash(.56, .8, null, 3.9, 1.1), gable: true }, sjwSash(.25, .9, null, .85, 1.35), { ...sjwDoor(.6, '#e8e6de', .5) },
      sjwSash(.135, .85, null, .85, 1.35, 'right'), sjwSash(.335, .85, null, .85, 1.35, 'right'),
      sjwSash(.5, .8, null, .85, 1.35, 'right'), sjwStack([-242.85, 2451.2], 229.89, 8.3, .6, '#7d4a3c')],
  }],
  // White hipped cottage behind a full-width porch on four square white columns; dark shingles; the
  // windows and door read only as dark openings behind the porch in this view.
  [513751304, [1215, 1216, 750], {
    style: sjwWall('siding', '#e4e4de', '#3c3c40', sjwWhite, { form: 'bungalow' }),
    fit: { ...sjwBase('concrete', '#9a968e', .4), parts: [{ c: [-263.693, 2490.965], w: 12.731, d: 9.55, angle: 3.062,
      type: 'hip', ridgeDir: 3.062, eave: 3.48, ridge: 6.38, datum: 228.06 }] },
    add: [sjwPorch(.02, .98, 2.3, 'shed', 4, { postWidth: .22, postColour: sjwWhite, roofColour: '#3c3c40', deckColour: '#8f8b83' }),
      sjwSash(.14, .8, null, .85, 1.3), sjwSash(.29, .85, null, .85, 1.3), { ...sjwDoor(.46, '#3e3c3a', .5) },
      sjwSash(.66, .8, null, .85, 1.3), sjwSash(.85, .85, null, .85, 1.3)],
  }],
]);

export const southJamesonWaplesIds = Object.freeze([...sjwHomes.keys()]);

export function southJamesonWaplesFit(b) {
  const spec = sjwHomes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit?.streetReference) return b;
  return sjwApplyStreetFit(b, spec);
}

export const southJamesonWaplesPass = {
  name: '1st, Wilson, Hickory, Page, Jameson, Waples, Leeper, Gilbert and Keith',
  fit(b) { return southJamesonWaplesFit(b); },
};
