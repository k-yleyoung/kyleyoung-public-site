// South-west Chillicothe, round two: 3rd, Williams, 2nd, Cherry, Cowgill,
// Samuel, East, Hickory, Jameson and Page Street homes, garages and a church
// fitted to Chillicothe Street References (December 20). The first listed view
// of each building is the photo its render was compared against from the same
// pano position. Measured outlines, roof parts and fronts are kept; fit.parts
// is used only for the church, which has no measured roof. u runs from the
// viewer's left while facing each wall (left wall: from the back corner, right
// wall: from the front corner). Openings were placed with tools/wallu.py in the
// evidence folder, the pano heading nudged until photographed corners lined
// up. Sign boards are drawn blank.
//
// Targets left alone (round one already lists demolished and mis-outlined ids):
// - Mapped outline disagrees with the photos: 212538497 (1199 shows a gable to
//   2nd Street and a lower east wing; the scan has one east-west ridge),
//   414534830 (outline covers only the right part of the garage in 1240),
//   573167149 (the steel shed in 1384 runs off the frame and is far longer than
//   its 3 by 4 m outline), 816144728 (the garage in 749 and 1214 stands about
//   twice as far as the outline), 606308432 (two-storey block with several
//   one-storey wings under separate roofs; no measured roof parts),
//   704937732 (two-storey farmhouse in 751 on a one-storey scan),
//   723161206 (L outline against a garage wing and porch in 1409),
//   915922233 (only the taller block behind the low outline shows in 1307).
// - Gone: 823003137 (mowers and a trailer on the lot in 1253).
// - Blurred 2008 frames only: 854015814, 123306282, 1759821084, 1559213780 and
//   the remaining Clark Street houses.
// - Hidden by trees, fences, vehicles or fitted neighbours, or only far views:
//   835555357, 669493359, 323425334, 223136250, 939315002, 698802556, 55764000,
//   453184479, 832475322, 672181935, 749788184, 107729740, 548871537, 892510425,
//   641910506, 1510405255, 181786665, 552023762, 631060476, 1061500244,
//   1545307632, 993148180, 942993379, 340802462, 183031846, 916501925,
//   454986048, 173275181, 706408272, 830304141, 2067447, 172655983, 265391526,
//   1037825171, 932522546, 794461321, 279007734, 229338130.
import { frontage as swbFrontage, applyStreetFit as swbApplyStreetFit } from './neighborhood-photo-fits.js';

const { white: swbWhite, sash: swbSash, drain: swbDrain, porch: swbPorch } = swbFrontage;

const swbMetalRoof = (wall, wallColour, roofColour, trim = swbWhite, metalPanelWidth = .45) =>
  ({ wall, wallColour, roofColour, trim, roofMaterial: 'metal', metalPanelWidth });
// Ribbed steel walls and roof.
const swbShop = (wallColour, roofColour, trim = wallColour) => swbMetalRoof('metal', wallColour, roofColour, trim, .91);
const swbBase = (height, colour = '#9c988f', material = 'concrete') => ({ foundation: { height, material, colour } });
const swbOverhead = (u, w, h, face = 'front', colour = '#f1f1ee', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.max(2, Math.round(h / .55))], ...options });
// An open bay: a dark recess `depth` metres deep behind the wall at `wallAt`.
const swbOpenBay = (u, w, h, wallAt, depth, shelving = false) =>
  ({ kind: 'garage-door', u, w, h, face: 'front', colour: '#3a3733', wallAt, openDepth: depth, shelving, panels: [1, 1] });
// Plain door, no glazing.
const swbPlainDoor = (u, face, colour, w = .92, h = 2.03, options) => ({ kind: 'door', u, face, colour, w, h, plain: true, ...options });
const swbPlain = f => (f.plain ? { glazedPanel: null } : null);
// A flat board on the wall (blank sign, plywood over an opening).
const swbBoard = (face, u0, u1, y0, y1, colour, material = 'wood', projection = .05) =>
  ({ kind: 'cladding', face, u0, u1, y0, y1, material, colour, projection });
// A band of the wall in another cladding.
const swbBand = (face, u0, u1, y0, y1, colour, material = 'metal') => ({ kind: 'cladding', face, u0, u1, y0, y1, material, colour });
const swbWindow = (u, w, y, h, face = 'front', frame = swbWhite, panes = [1, 1], style = 'picture-group') =>
  ({ kind: 'window', u, w, y, h, face, frame, panes, style });
const swbVent = (u, y, face = 'front', w = .45, h = .45, colour = swbWhite) => ({ kind: 'gable-vent', face, u, y, w, h, colour, gable: true });
// frontage.bush ignores face; this one keeps it.
const swbShrub = (u, w, h, colour, face = 'front', out = .9) => ({ kind: 'shrub', u, w, h, colour, out, face });
const swbTrim = (face, from, to, w, colour) => ({ kind: 'wall-trim', face, from, to, w, colour });

const swbHomes = new Map();
function swbSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (swbHomes.has(id)) throw new Error('dec20b southwest: ' + id + ' listed twice');
    swbHomes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// ---------------------------------------------------------------- houses
// Third Street, from the 193 position.
swbSurvey('Third Street', [-480.61, 2166.6], [
  // Red-brown brick bungalow under a brown shingle hip with white trim: a
  // white-posted gabled portico over a white storm door, a paired window to
  // its left and a triple window to its right, purple-leaf shrubs; four
  // windows and a downspout along the west side; a tan stone chimney on the
  // east wall (193, 190).
  [513037793, [193, 190], {
    style: { ...swbFrontage.brick('#7b4234', '#6f625a', '#f2f2ee') },
    fit: { ...swbBase(.35, '#a29d93') },
    add: [swbSash(.2, 1.7, null, .8, 1.35), { kind: 'door', u: .55, face: 'front', colour: '#f2f2ee', w: .92, h: 2.03, glazedPanel: { sill: .35, tint: .35 } },
      swbPorch(.44, .7, 1.6, 'gable', 2, { colour: '#f2f2ee', postColour: '#f2f2ee', roofColour: '#6f625a' }),
      swbWindow(.84, 1.3, .8, 1.35, 'front', '#f2f2ee', [3, 1]),
      ...[[.166, .7], [.347, .85], [.508, .85], [.85, .9]].map(([u, w]) => swbSash(u, w, null, .9, 1.3, 'left')),
      swbDrain(.42, 'left'), swbDrain(.995),
      { kind: 'chimney', pos: [-452.62, 2141.6], base: 232.85, datum: 233.12, height: 6.3, w: .6, d: 1.0, material: 'stone',
        colour: '#b5a58a', capColour: '#8d867b' }],
    planting: [swbShrub(.79, 1.6, 1.1, '#5b3040'), swbShrub(.93, 1.4, 1.0, '#5b3040')],
  }],
]);

// Jameson Street, from the 547 position (July 2023).
swbSurvey('Jameson Street', [-103.3, 2858.82], [
  // White vinyl church under one dark grey shingle gable running north-south
  // (the scan has no roof; the outline's notch on the west side sits under
  // the same roof, so roofOutline keeps the part from being clipped to the
  // outline's largest rectangle). A tall dark brown cross on the blank south
  // gable end; on the west side a dark brown double door at a stoop, three
  // narrow tall windows and a second dark door. The freestanding sign and the
  // stoop's black rail are left out (547).
  [133060164, [547, 546], {
    kind: 'church',
    style: { ...swbFrontage.siding('#ecece7', '#4e5153', '#f2f2ee') },
    fit: { ...swbBase(.3, '#a29e96'), blankFaces: ['left'], outlineWalls: false,
      roofOutline: [[-88.41, 2884.1], [-74.46, 2884.48], [-75.11, 2907.8], [-88.36, 2907.44]], parts: [
      { n: 1, c: [-81.55, 2895.95], w: 23.4, d: 13.7, angle: -.012, datum: 233.27, eave: 3.6, ridge: 7.4, ridgeDir: -.012, type: 'gable', heading: 'compass' }] },
    add: [swbTrim('left', [.5, 3.75], [.5, 6.1], .2, '#3b2b22'), swbTrim('left', [.45, 5.35], [.55, 5.35], .18, '#3b2b22'),
      swbPlainDoor(.1, 'front', '#3b2a20', 1.6, 2.15, { double: true }),
      ...[.23, .33, .45].map(u => swbWindow(u, .5, 1.05, 1.6, 'front', '#f2f2ee')),
      swbPlainDoor(.7, 'front', '#3b2a20', .92, 2.05)],
  }],
]);

// Williams Street, from the 1420 position.
swbSurvey('Williams Street', [-2.63, 3069.32], [
  // White vinyl cape under a grey shingle gable running north-south: on the
  // north gable end a small attic window and a sash below; on the street
  // side a sash, then a small gabled entry porch with a white rail over a
  // glazed door and a second sash (1420).
  [134069514, [1420], {
    style: { ...swbFrontage.siding('#edeee9', '#8a8c89', '#f4f4f0') },
    fit: { ...swbBase(.35, '#a19d95') },
    add: [{ ...swbSash(.52, .6, null, 3.0, .85, 'left'), gable: true }, swbSash(.74, .75, null, .9, 1.15, 'left'),
      swbSash(.13, .85, null, .85, 1.25), { kind: 'door', u: .46, face: 'front', colour: '#f2f2ee', w: .9, h: 2.0, glazedPanel: { sill: 1.0, tint: .3 } },
      swbSash(.63, .85, null, .85, 1.2),
      swbPorch(.37, .72, 1.5, 'gable', 2, { railing: true, colour: '#f2f2ee', postColour: '#f2f2ee', roofColour: '#8a8c89' })],
  }],
]);

// Third Street at Wilson, from the 399 position.
swbSurvey('Third Street', [-267.08, 2161.79], [
  // White wide-lap ranch under a pale grey gable running north-south: one
  // sash in the north gable end, brown-shuttered windows and a white storm
  // door toward the north end of the street side (399).
  [102295374, [399], {
    style: { ...swbFrontage.siding('#ebebe6', '#cfd0cd', '#f2f2ee') },
    fit: { ...swbBase(.3, '#a29e96') },
    add: [swbSash(.55, .9, null, 1.0, 1.2, 'right'),
      ...[.3, .48, .62, .74].map(u => swbSash(u, .8, '#5c4536', .85, 1.2)),
      { kind: 'door', u: .9, face: 'front', colour: '#f2f2ee', w: .9, h: 2.0, glazedPanel: { sill: .35, tint: .35 } }],
  }],
]);

// East Street at South, from the 1604 position.
swbSurvey('East Street', [-205.09, 2959.39], [
  // Red brick house with a cream vinyl gable to the south under a grey
  // shingle roof: a small high window and a white sash in the brick, a gable
  // vent, a meter and a downspout (1604, 1607).
  [929935913, [1604, 1607], {
    style: { ...swbFrontage.brick('#9b4b3c', '#8c8983', '#f2f2ee'), wall2: { material: 'siding', colour: '#e8e1cb', where: 'gables' } },
    fit: { ...swbBase(.25, '#a19d95') },
    add: [swbWindow(.47, .7, 2.0, .45, 'left', '#f2f2ee', [1, 1]), swbSash(.68, .75, null, 1.0, 1.45, 'left'),
      swbVent(.58, 4.0, 'left', .4, .4), { kind: 'service-meter', face: 'left', u: .83 }, swbDrain(.89, 'left')],
  }],
]);

// Olive Street at Samuel, from the 1598 position.
swbSurvey('Olive Street', [-200.37, 3055.39], [
  // White vinyl house under a grey shingle gable with a red brick chimney:
  // on the Samuel Street side a wide black-shuttered window, a glazed white
  // door up a stoop with a black rail, and a small shuttered sash (1598, 1596).
  [453514270, [1598, 1596], {
    style: { ...swbFrontage.siding('#edede8', '#76797a', '#f2f2ee') },
    fit: { ...swbBase(.5, '#a19d95') },
    add: [swbSash(.25, 1.6, '#262626', .9, 1.3, 'right'),
      { kind: 'door', u: .5, face: 'right', colour: '#f2f2ee', w: .9, h: 2.0, glazedPanel: { sill: 1.0, tint: .3 } },
      { ...swbPorch(.44, .57, 1.2, 'none', 0, { railing: true, elevation: .45, colour: '#262626', deckColour: '#a6a39c' }), face: 'right' },
      swbSash(.86, .7, '#262626', 1.0, 1.1, 'right'),
      { kind: 'chimney', pos: [-229.0, 3043.0], aboveRoof: .9, w: .55, d: .55, material: 'brick', colour: '#8a4a3a' }],
  }],
]);

// ------------------------------------------------- garages and outbuildings
// Second Street, from the 1312 position.
swbSurvey('Second Street', [-14, 2244.73], [
  // Cream lap-sided shop garage under a brown shingle gable with dark brown
  // fascia: on the Second Street eave wall a green-framed door, a white
  // overhead door under a white sign board (drawn blank), a meter and a
  // downspout at the corner (1312, 1309).
  [74911754, [1312, 1309], {
    kind: 'garage',
    style: { ...swbFrontage.siding('#e4dbc2', '#76624f', '#5b3d2d') },
    fit: { ...swbBase(.12, '#a09c93'), blankFaces: ['right'] },
    add: [swbPlainDoor(.17, 'front', '#4a6a50', .92, 2.0), swbOverhead(.76, 2.9, 2.1, 'front', '#f2f2ee'),
      swbBoard('front', .66, .86, 2.2, 2.5, '#ecebe4'), { kind: 'service-meter', face: 'front', u: .92 }, swbDrain(.99)],
  }],
]);

// Cherry Street at First, from the 1247 position (June 2026).
swbSurvey('Cherry Street', [52.14, 2360.38], [
  // Small white vinyl garage under a dark grey shingle gable: a greige
  // raised-panel overhead door in the west gable end, one small window in
  // the north side (1247, 231, 1249).
  [953216709, [1247, 231, 1249], {
    kind: 'garage',
    style: { ...swbFrontage.siding('#efefeb', '#56595b', '#f4f4f0') },
    fit: { ...swbBase(.1, '#a29f98') },
    add: [swbOverhead(.48, 2.7, 2.0, 'front', '#a9a497', { panels: [4, 4] }), swbWindow(.39, .45, 1.2, .7, 'left', '#f4f4f0')],
  }],
]);

// Samuel Street at Cowgill, from the 1656 position.
swbSurvey('Samuel Street', [-106.39, 2685.04], [
  // White steel carport shed under a low white roof: the east side open on
  // stored gear, the north side a closed white wall (1656).
  [999459192, [1656], {
    style: swbShop('#eeeeec', '#e6e7e4', '#f2f2f0'),
    fit: { ...swbBase(.08, '#a29f98'), blankFaces: ['right'] },
    add: [swbOpenBay(.5, 6.8, 2.0, [-127.0, 2705.4], 5.5, true)],
  }],
]);

// First Street at Hickory, from the 1233 position.
swbSurvey('First Street', [-103.56, 2340.79], [
  // White ribbed-steel single-wide on a dark skirt: a wide window between
  // weathered brown board shutters on its long south side (1233).
  [533027512, [1233, 1230], {
    style: { ...swbMetalRoof('metal', '#ecece8', '#d4d5d2', '#f2f2ee', .4), form: 'mobile', storeys: 1 },
    fit: { foundation: { material: 'metal', colour: '#7b776f', height: .7 } },
    add: [swbSash(.59, 1.5, '#6b4a3a', .75, 1.15, 'left'), swbDrain(.02, 'left')],
  }],
]);

// Hickory Street, from the 1229 and 1228 positions (July 2023).
swbSurvey('Hickory Street', [-131.35, 2387.65], [
  // White steel garage with dark corner and eave trim: a white overhead door
  // in its north gable end (1229, 438).
  [189650630, [1229, 438], {
    style: swbShop('#eeefec', '#e8e9e6', '#33373a'),
    fit: { ...swbBase(.1, '#a29f98'), blankFaces: ['front'] },
    add: [swbOverhead(.52, 2.6, 2.2, 'left', '#f2f2f0')],
  }],
]);

// Page Street, from the 1215 position (May 2008).
swbSurvey('Page Street', [-263.02, 2463.43], [
  // White board garage under a rusted low metal gable; most of the west
  // gable end is boarded with tan plywood (1215, 750).
  [863650756, [1215, 750], {
    style: { ...swbMetalRoof('wood', '#e5e5df', '#8a7564', '#e5e5df', .6) },
    fit: { ...swbBase(.08, '#a29f98'), blankFaces: ['left'] },
    add: [swbBoard('front', .03, .64, .02, 2.15, '#b39b6e')],
  }],
]);

// Samuel Street at Clay, from the 1636 position.
swbSurvey('Samuel Street', [-204.26, 2804.33], [
  // Tan board-sided garage under a brown shingle gable: an open bay with a
  // car inside, a small red-brown plaque, and a white overhead door with a
  // row of four lites (1636, 1639).
  [323712773, [1636, 1639], {
    kind: 'garage',
    style: { wall: 'wood', wallColour: '#d6b08a', roofColour: '#9c7b63', trim: '#cfa982' },
    fit: { ...swbBase(.08, '#a29f98'), blankFaces: ['right'] },
    add: [swbOpenBay(.43, 2.5, 2.0, [-166.09, 2792.6], 5.0), swbBoard('front', .575, .595, 1.6, 1.85, '#8a4b3a'),
      swbOverhead(.76, 2.7, 2.0, 'front', '#f2f2ee', { windows: 4 })],
  }],
]);

// Samuel Street, from the 1645 position.
swbSurvey('Samuel Street', [-204.86, 2773.4], [
  // Cream vinyl two-car garage under a grey shingle gable, two white
  // overhead doors in its west gable end (1645, 1644, 1646).
  [9366888, [1645, 1644, 1646], {
    style: { ...swbFrontage.siding('#e6e1d2', '#8f8a80', '#f4f4f0') },
    fit: { ...swbBase(.1, '#a29f98') },
    add: [swbOverhead(.29, 2.6, 2.1, 'front', '#f2f2ee'), swbOverhead(.72, 2.6, 2.1, 'front', '#f2f2ee')],
  }],
]);

// East Street, from the 2059 position.
swbSurvey('East Street', [65.29, 2958.6], [
  // Terracotta-sided outbuilding under a red metal roof carried forward on
  // wood posts over its north side: a wide glazed door and a white sash; the
  // east side in grey-green siding behind a vinyl privacy fence (2059, 2060).
  [210465123, [2059, 2060], {
    style: { ...swbMetalRoof('siding', '#b1593e', '#983a31', '#efefe9', .45) },
    fit: { ...swbBase(.1, '#a29f98'), blankFaces: ['left'] },
    add: [swbBand('left', 0, 1, -.08, 2.85, '#9aa59f', 'siding'),
      { kind: 'door', u: .2, face: 'front', colour: '#3a3a36', w: 1.6, h: 2.05, double: true, glazedPanel: { sill: .1, tint: .5 } },
      swbSash(.67, .8, null, .95, 1.1),
      swbPorch(.03, .97, 1.8, 'shed', 3, { roofColour: '#983a31', colour: '#7a5a3e', postColour: '#7a5a3e', eave: 2.5 })],
  }],
]);

// Open steel carports mapped as closed buildings: the measured outline and
// roof stay, the walls go and posts stand along the eave sides.
const swbCovers = new Map([
  // White regular-style steel carport over a pickup, gable end to the east
  // (1228, 438; July 2023).
  [575521946, { street: 'Hickory Street', camera: [-131.35, 2387.65], views: [1228, 438],
    roofColour: '#d9dbd9', trim: '#cfd2d0',
    posts: [2392.75, 2397.85].flatMap(z => [-172.0, -170.05, -168.05, -166.05].map(x => [x, z])) }],
]);

function swbCover(b, { street, camera, views, roofColour, trim, posts }) {
  if (!b.poly?.some(([x, z]) => Math.hypot(x - camera[0], z - camera[1]) < 39)) return b;
  return {
    ...b, kind: 'carport', door: null, closed: true, coverPosts: posts, coverPostWidth: .08, coverThickness: .05,
    style: { ...b.style, source: 'seen', form: 'carport', roof: 'gable', roofMaterial: 'metal', roofColour, trim, metalPanelWidth: .25 },
    fit: { ...b.fit, continuousCover: true, streetReference: { street, camera, views } },
  };
}

export const dec20bSouthwestIds = [...swbHomes.keys(), ...swbCovers.keys()];

export const dec20bSouthwestPass = {
  name: 'south-west Chillicothe (round two)',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const cover = swbCovers.get(b.id);
    if (cover) return swbCover(b, cover);
    const spec = swbHomes.get(b.id);
    if (!spec) return b;
    const fitted = swbApplyStreetFit(b, { amend: swbPlain, ...spec });
    if (fitted === b) return b;
    const { workshop, ...rest } = fitted;
    return spec.kind ? { ...rest, kind: spec.kind } : rest;
  },
};
