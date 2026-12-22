// Southwest homes (Northwood Terrace, Westport, Edgewood, Hoyt, Highland, Westview,
// Crescent, Garr Field, Jansen, Shy, Summit, Sunnyview, Glenwood, Magnolia, Cooper,
// Calhoun, Grandview, Jennings, Rosewood, Directory, Mansur, Rinehart, Boehner, Irvin,
// Hogan, Clark, Hillcrest, Walnut and neighbours), fitted to Chillicothe Street
// References. The first listed view of each house is the principal photo, compared
// against a render from the same camera. Footprints, LiDAR roof parts and fronts are
// kept; u runs from the viewer's left facing each wall (left wall: from the back
// corner, right wall: from the front corner). Window y is the sill above the floor.
import { frontage as wsFrontage, applyStreetFit as wsApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, vent } from './photo-kit.js';

const { white: wsWhite, sash: wsSash, door: wsDoor, lamp: wsLamp, drain: wsDrain, porch: wsPorch,
  picture: wsPicture, garage: wsGarage, cladding: wsCladding, bed: wsBed, bush: wsBush, row: wsRow,
  siding: wsSiding, brick: wsBrick } = wsFrontage;

const wsPave = (path, width, material = 'concrete') => ({ path, widths: path.map(() => width), material });
const wsWalk = (path, width = 1.0) => wsPave(path, width);
const wsMetal = (wall, roof, trim = wsWhite) => ({ ...wsSiding(wall, roof, trim), roofMaterial: 'metal', metalPanelWidth: .4 });
const wsBase = (material, colour, height) => ({ foundation: { height, material, colour } });
// A sash with shutters (or none), its casing kept white when the trim is darker.
const wsShut = (u, w, shutters, y = .9, h = 1.3, face = 'front', frame) =>
  ({ ...wsSash(u, w, shutters, y, h, face), ...(frame ? { frame } : {}) });
const wsLights = (face, us, w = .86, y = .9, h = 1.25, shutters = null) => us.map(u => wsSash(u, w, shutters, y, h, face));
const wsVent = (u, y, face = 'front', w = .42, h = .46) => ({ kind: 'gable-vent', face, u, y, w, h, colour: wsWhite });
const wsOverhead = (u, w, h, colour = '#f0f0ec', face = 'front', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .62)), Math.max(3, Math.round(h / .52))], ...options });
const wsRidgeStack = (u, colour = '#8c4f3e', material = 'brick') => ({ kind: 'chimney', at: 'ridge', u, colour, material });
const wsStack = (pos, datum, height, w = .6, colour = '#8c4f3e', material = 'brick') =>
  ({ kind: 'chimney', pos, datum, height, w, d: .56, material, colour, capColour: '#9b978f' });
const wsFence = (path, height, colour, finish) => ({ kind: 'board-fence', path, height, colour, ...(finish ? { finish } : {}) });
const wsGreen = '#56703a';

const wsHomes = new Map();
function wsSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) wsHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// Northwood Terrace, east side, from the 1200 Northwood Terrace position (733).
wsSurvey('Northwood Terrace', [-1191.3, 1218.69], [
  // White vinyl hip-roofed ranch under grey-brown shingles with black
  // shutters: two shuttered sash, the white storm door on a grey concrete
  // stoop with white rails and a lantern, a shuttered triple picture window,
  // then the open attached garage, a downspout and a small high sash. A flat
  // white aluminium carport roof on two posts runs off the south end; a long
  // clipped hedge across the north half and a satellite dish on the roof.
  [71032689, [733], {
    style: wsSiding('#eeeeea', '#87807a'),
    fit: wsBase('concrete', '#a19d94', .25),
    add: [wsShut(.088, .9, '#26282b', .95, 1.3), wsShut(.283, .9, '#26282b', .95, 1.3),
      wsDoor(.393, '#f2f2ee', .45), wsLamp(.425),
      wsPorch(.25, .44, 1.5, 'none', 0, { railing: true, railPattern: 'open', colour: wsWhite, deckColour: '#8f8f8c',
        stepAt: .55, stepRails: true }),
      { ...wsPicture(.544, 2.6, .95, 1.3), shutters: '#26282b' },
      wsGarage(.765, 2.4, '#efeeea', 'front', 5.2), wsDrain(.84), wsSash(.93, .5, null, 1.4, .6), wsDrain(.01),
      { kind: 'awning', roofColour: '#efefec', trim: wsWhite,
        poly: [[-1171.87, 1210.94], [-1166.31, 1210.88], [-1166.27, 1214.68], [-1171.83, 1214.74]],
        plane: { origin: [-1171.87, 1210.94], elevation: 227.7, gradient: [0, -.04] },
        supports: [[-1171.47, 1214.64], [-1166.63, 1214.59]] }],
    planting: [wsBush(.1, 4.6, .85, '#3f5a2c', .95), wsBush(.2, .7, .5, wsGreen, 2.2)],
  }],
  // White vinyl side-gabled ranch under pale grey shingles with dark red
  // shutters: a shuttered sash, a shuttered triple window, the red door with
  // a light and house number, and a single white garage door at the south
  // end; a round shrub at the left and a small one by the door.
  [76141287, [733], {
    style: wsSiding('#e9ebe8', '#cbccca'),
    fit: wsBase('concrete', '#a3a099', .25),
    add: [wsShut(.135, .85, '#9e2f35', .75, 1.25),
      { ...wsPicture(.46, 2.35, .75, 1.25), shutters: '#9e2f35' },
      { ...wsDoor(.668, '#a8323a', 1.45), w: .9 }, wsLamp(.71),
      wsOverhead(.832, 2.5, 2.05, '#f2f2ee'), wsDrain(.99), wsDrain(.01)],
    planting: [wsBush(.24, 1.3, 1.1, '#4d6b2f', .9), wsBush(.6, .5, .35, wsGreen, .5)],
  }],
  // Off-white vinyl side-gabled ranch under brown-grey shingles, its blank
  // north gable end (meters, a vent) to the viewer: a wide white double
  // garage door with a lamp, a natural-wood deck stoop with rails and steps
  // before the door, and brown-shuttered sash along the rest of the front.
  [79372385, [733, 734], {
    style: wsSiding('#e6e2d3', '#8d7f74'),
    fit: { ...wsBase('concrete', '#a19d94', .25), blankFaces: ['left'] },
    add: [wsOverhead(.196, 4.9, 2.1, '#f1f0ea'), wsLamp(.38),
      wsShut(.49, .75, '#6b4a3e', .95, 1.25), wsDoor(.565, '#efefe9', .45),
      wsPorch(.4, .6, 1.6, 'none', 0, { railing: true, railPattern: 'open', colour: '#c9ab84', deckColour: '#b08f6a',
        stepAt: .2, stepRails: true, stepRailColour: '#c9ab84' }),
      wsShut(.65, .75, '#6b4a3e', .95, 1.25), wsShut(.86, .75, '#6b4a3e', .95, 1.25),
      wsDrain(.01), wsDrain(.99), wsVent(.5, 3.1, 'left')],
  }],
]);

// Westport Road at Northwood, from the 1904 Westport position (878, 880).
wsSurvey('Westport Road', [-1245.54, 1245.5], [
  // 1904: pale yellow vinyl split-level under charcoal shingles. A one-storey
  // hipped wing holds a black-shuttered picture window behind a long hedge and
  // the white door with an oval light and house number, up white-railed
  // concrete steps; the two-storey hipped block has black-shuttered sash above
  // two cream garage doors with a row of dark lights. The measured outline
  // runs about 2.8 m past the wing's east end, so walls follow the two blocks.
  [78434309, [878], {
    style: wsSiding('#ece3b6', '#55524f'),
    fit: { ...wsBase('concrete', '#a5a196', .3), outlineWalls: false, parts: [
      { c: [-1239.22, 1262.85], angle: -1.554, w: 6.34, d: 9.15, eave: 3.8, ridge: 5.5, datum: 223.81, type: 'hip', ridgeDir: -1.554 },
      { c: [-1245.72, 1262.74], angle: -1.554, w: 6.65, d: 9.15, eave: 4.9, ridge: 6.6, datum: 223.81, type: 'hip', ridgeDir: -1.554 },
    ] },
    add: [{ ...wsPicture(.212, 2.7, 1.2, 1.3), shutters: '#1f1f21' },
      { ...wsDoor(.445, '#f4f4f0', .6), w: .95 }, wsLamp(.378),
      wsPorch(.37, .5, 1.3, 'none', 0, { railing: true, railPattern: 'open', colour: wsWhite, deckColour: '#a8a59d',
        stepAt: .5, stepRails: true }),
      wsShut(.622, .9, '#1f1f21', 3.1, 1.3), wsShut(.888, .9, '#1f1f21', 3.1, 1.3),
      wsOverhead(.695, 2.3, 2.0, '#ece6cf', 'front', { windows: 4 }), wsOverhead(.89, 2.3, 2.0, '#ece6cf', 'front', { windows: 4 }),
      wsDrain(.995), wsDrain(.545)],
    planting: [wsBush(.11, 3.6, 1.3, '#3d5a2b', 1.0), wsBush(.51, 1.3, 1.0, '#41602c', .9), wsBush(.47, .8, .7, '#6e2b2b', 1.6)],
    driveway: { material: 'concrete', path: [[-1246.27, 1257.85], [-1246.21, 1254.15], [-1245.65, 1249.6]], widths: [5.2, 5.0, 4.4] },
  }],
  // Light grey vinyl hip-roofed ranch on the corner, grey shingles and slate
  // blue shutters: on the east wall two sash; on the Westport front a paired
  // sash, a shuttered picture window between sash lights, the house number
  // and a recessed entry hidden behind clipped yews. The outline's front
  // notch is not in the photos, so walls follow the LiDAR roof blocks.
  [71320929, [878, 879], {
    style: wsSiding('#e4e6e4', '#7f7b75'),
    fit: { ...wsBase('concrete', '#a4a29c', .25), outlineWalls: false, partsFromRoof: true },
    add: [{ ...wsShut(.096, 1.5, '#5b6b7e', 1.0, 1.15), panes: [2, 2] },
      { ...wsPicture(.44, 2.9, .95, 1.25), shutters: '#5b6b7e' },
      wsDoor(.7, '#e9e9e4', .5), wsLamp(.66), wsDrain(.005),
      wsSash(.47, 1.0, null, 1.05, 1.1, 'left'), wsSash(.82, 1.0, null, 1.05, 1.1, 'left')],
    planting: [wsBush(.26, 3.0, 1.6, '#466a2c', 1.4), wsBush(.48, 2.0, 1.1, '#4d6f30', 1.0), wsBush(.75, 3.2, 1.2, '#3f5c2a', 1.0),
      { ...wsBush(.6, 1.2, .6, wsGreen, .6), face: 'left' }],
  }],
]);

// Westport Road, north side opposite, from the same position looking north (880).
wsSurvey('Westport Road', [-1245.54, 1245.5], [
  // 1905: pale yellow vinyl ranch under dark brown shingles with brown
  // shutters: two shuttered sash, a shuttered triple window, the brown door
  // behind a storm door on a concrete step with a black handrail, and two
  // cream garage doors in brown trim at the east end. The garage end runs
  // about 2.5 m past the outline, so features are spread over the visible
  // front.
  [77564328, [880], {
    style: wsSiding('#e9dfb5', '#4f4440'),
    fit: wsBase('concrete', '#9c998f', .35),
    add: [wsShut(.067, .75, '#4a3328', 1.2, 1.2), wsShut(.255, .75, '#4a3328', 1.2, 1.2),
      { ...wsPicture(.41, 2.2, 1.05, 1.3), shutters: '#4a3328' },
      { ...wsDoor(.54, '#5a3a2e', .45), w: .9 }, wsLamp(.585),
      wsPorch(.5, .6, 1.0, 'none', 0, { stepAt: .5, deckColour: '#a5a299', railing: [.85, 1], colour: '#262626' }),
      wsOverhead(.777, 2.2, 2.0, '#e9dfc0'), wsOverhead(.915, 2.2, 2.0, '#e9dfc0'), wsDrain(.715), wsDrain(.005)],
    driveway: wsPave([[-1235.29, 1226.27], [-1235.39, 1230.97], [-1235.49, 1239.5]], 5.0),
  }],
]);

// Hoyt Drive, from the 1916 Hoyt position (645 south, 647 north).
wsSurvey('Hoyt Drive', [-1427.37, 1476.08], [
  // Red-brick hip-roofed ranch under grey shingles: a projecting west wing
  // with a wide paired window over small shrubs, the coral door with a wreath
  // in the recessed porch, a tall three-part window and a paired sash behind
  // the porch, then a broad tan flush double garage door; white trim.
  [71306868, [647], {
    style: wsBrick('#8e4f3e', '#6f6f6d'),
    fit: { ...wsBase('concrete', '#9e9a90', .2), parts: [
      { c: [-1417.9, 1448.2], w: 25.6, d: 14.3, angle: 1.554, eave: 2.75, ridge: 5.4, type: 'hip', ridgeDir: 1.554, datum: 221.717 },
    ] },
    add: [{ ...wsSash(.113, 1.9, null, .7, 1.5), panes: [2, 2] }, wsDrain(.238),
      { ...wsDoor(.27, '#b4533e', .5), w: .9 },
      { ...wsPicture(.416, 3.2, .4, 1.8), panes: [3, 2] }, { ...wsSash(.55, 1.4, null, .95, 1.2), panes: [2, 2] },
      wsPorch(.3, .5, 1.4, 'none', 0, { deckColour: '#b8b4aa' }), wsDrain(.645),
      wsOverhead(.792, 5.1, 2.15, '#c8b596', 'front', { panel: 'flush' })],
    planting: [...wsRow([.06, .1, .15, .2], .6, .5, wsGreen, .5), wsBush(.7, 2.6, .9, '#3f6a2a', .9)],
  }],
  // Red-brown brick hip-roofed ranch under dark grey shingles, its long south
  // wall to Hoyt (the outline's front points west): a paired sash, a black-
  // shuttered sash behind the big oak, the white storm door on a small stoop
  // with a black rail, and two black-shuttered paired sash; a downspout and a
  // round bush at the east end.
  [71427931, [647, 646], {
    style: wsBrick('#9a5a45', '#4d4d4f'),
    fit: wsBase('concrete', '#9e9a90', .2),
    add: [{ ...wsSash(.152, 1.7, null, .95, 1.2, 'right'), panes: [2, 2] }, wsSash(.4, .9, '#222222', .95, 1.2, 'right'),
      wsDoor(.578, '#f1f1ec', .45, 'right'), wsLamp(.61, 'right'),
      wsPorch(.53, .63, 1.1, 'none', 0, { face: 'right', deckColour: '#a9a59c', railing: [.8, 1], colour: '#1f1f1f' }),
      { ...wsSash(.712, 1.5, '#222222', .95, 1.2, 'right'), panes: [2, 2] },
      { ...wsSash(.869, 1.5, '#222222', .95, 1.2, 'right'), panes: [2, 2] }, wsDrain(.938, 'right')],
    planting: [{ ...wsBush(.88, 1.6, 1.4, '#4f7a31', .9), face: 'right' }],
  }],
  // Taupe-grey board-and-batten ranch under grey shingles, its street wall
  // the outline's back: a white flush single garage door at the west end, a
  // triple sash, a many-paned picture window over a low sill, a lantern, the
  // white storm door on a concrete stoop and two single sash; white trim.
  [1543642756, [645], {
    style: wsSiding('#7b7572', '#5f6163'),
    fit: wsBase('concrete', '#9a978f', .15),
    add: [wsOverhead(.096, 2.65, 2.05, '#f3f3ef', 'back', { panel: 'flush' }),
      ...wsLights('back', [.226, .269, .311], .75, .8, 1.35),
      { ...wsSash(.48, 2.8, null, .35, 1.8, 'back'), panes: [6, 4] }, wsLamp(.563, 'back'),
      { ...wsDoor(.617, '#f3f3ef', .35, 'back'), w: 1.0 },
      wsPorch(.55, .67, 1.0, 'none', 0, { face: 'back', deckColour: '#a9a59c', stepAt: .5 }),
      wsSash(.733, .85, null, .8, 1.35, 'back'), wsSash(.908, .85, null, .8, 1.35, 'back'), wsDrain(.99, 'back')],
    planting: [{ ...wsBush(.35, 2.8, .8, '#4f7a31', .7), face: 'back' }],
  }],
]);

// Highland Avenue, from the 600 Highland position looking west (609).
wsSurvey('Highland Avenue', [-770.89, 1705.04], [
  // White clapboard cottage under charcoal shingles: a steep entry gable at
  // the north corner over a white door in a black surround, a lantern, a
  // black-framed paired sash and a single sash, all behind a full-width
  // weathered wood deck with rails and steps at the south end.
  [128463038, [609], {
    style: wsSiding('#efefeb', '#4b4c4e'),
    fit: { ...wsBase('concrete', '#8f8b84', .55), floor: 225.1 },
    add: [{ ...wsDoor(.07, '#f1f1ec', 1.2), w: .85 }, wsLamp(.15),
      wsPorch(.0, .3, .4, 'gable', 0, { roofOnly: true, roofRise: 1.8, gableColour: '#efefeb', roofColour: '#4b4c4e' }),
      { ...wsSash(.478, 2.0, null, 1.1, 1.1), panes: [2, 2], frame: '#1d1d1f' },
      { ...wsSash(.81, .8, null, 1.1, 1.1), frame: '#1d1d1f' },
      wsPorch(.0, 1, 2.4, 'none', 0, { railing: true, railPattern: 'open', colour: '#9a9184', deckColour: '#8d8478',
        stepAt: .96 }), wsDrain(.995)],
  }],
  // The attached garage wing south of it: white siding under charcoal
  // shingles, a front gable over the open single garage bay; an enclosed
  // porch with tall windows and a storm door on its set-back left part.
  [247099186, [609], {
    style: wsSiding('#efefeb', '#4b4c4e'),
    fit: { ...wsBase('concrete', '#8f8b84', .15), parts: [
      { c: [-800.04, 1704.96], angle: -0.03, w: 4.32, d: 12.08, eave: 2.5, ridge: 3.9, datum: 224.8, type: 'gable', ridgeDir: 1.541 },
      { c: [-795.71, 1708.26], angle: -0.03, w: 2.54, d: 3.62, eave: 2.4, ridge: 3.3, datum: 224.8, type: 'gable', ridgeDir: -0.03 },
    ] },
    add: [{ ...wsGarage(.66, 2.6, '#efefeb', 'front', 5), h: 2.05 },
      wsSash(.1, .7, null, .45, 1.4), { ...wsDoor(.22, '#f1f1ec', .3), w: .75 }, wsSash(.32, .6, null, .45, 1.4)],
  }],
]);

// Westview, from the 698 Westview position (719 west, 720 north).
wsSurvey('Westview', [-946.54, 1703.96], [
  // White ribbed-steel two-bay garage under a pale grey metal gable roof with
  // navy corner and opening trim: two open overhead bays and a white steel
  // man door, on a broad concrete apron. The outline runs about 1.6 m past
  // its south end, so walls follow the measured building.
  [172693120, [719], {
    style: { ...wsMetal('#eef0ef', '#b9bcbc', '#26324a'), wall: 'metal', metalPanelWidth: .3, storeys: 1 },
    fit: { ...wsBase('concrete', '#a9a7a0', .1), outlineWalls: false, blankFaces: ['left', 'right', 'back'], parts: [
      { c: [-959.44, 1701.05], angle: -0.011, w: 7.5, d: 8.96, eave: 2.7, ridge: 3.6, datum: 224.48, type: 'gable', ridgeDir: -0.011 },
    ] },
    add: [{ ...wsGarage(.244, 2.27, '#2b2c2e', 'front', 6), h: 2.45 }, { ...wsGarage(.634, 2.2, '#2b2c2e', 'front', 6), h: 2.45 },
      { kind: 'door', u: .92, face: 'front', colour: '#f3f3f0', w: .9, h: 2.03, glazedPanel: null }],
    driveway: wsPave([[-954.66, 1701.09], [-950.96, 1701.05], [-947.46, 1701.01]], 7.5),
  }],
  // White vinyl hip-roofed ranch seen from Westview at its back: a wood
  // deck with rails, a sash, a small high sash, a lantern and twin sliding
  // glass doors on the deck, high paired bedroom lights, a brick chimney
  // with two flues; concrete foundation.
  [1693312654, [720], {
    style: wsSiding('#efefec', '#8a7563'),
    fit: wsBase('concrete', '#a7a49c', .3),
    add: [wsSash(.275, .8, null, .9, 1.2, 'back'), wsSash(.415, .6, null, 1.45, .6, 'back'), wsLamp(.47, 'back'),
      { ...wsDoor(.53, '#ecece8', .1, 'back'), w: 1.6, double: true },
      ...wsLights('back', [.61, .654, .77, .816], .7, 1.5, .5), ...wsLights('back', [.935, .975], .35, 1.45, .55),
      wsPorch(.17, .59, 3.0, 'none', 0, { face: 'back', railing: true, railPattern: 'open', colour: '#a88c6a',
        deckColour: '#8f7a62', stepAt: .9 }), wsDrain(.9, 'back'), wsRidgeStack(.8, '#8f4f3e')],
  }],
]);

// Crescent Drive, from the 144 Crescent position (615 east, 617 west).
wsSurvey('Crescent Drive', [-795.75, 2446.96], [
  // Hip-roofed ranch: white-painted brick with cedar board shutters on two
  // sash, the white storm door with an oval light and a black lantern, a
  // grey-sided triple window, and a blue-grey sided garage end with a white
  // door with arched lights; a black-painted wood deck with rails across the
  // front, the floor raised about 0.8 m.
  [40272321, [617], {
    style: { ...wsBrick('#e8e6e0', '#77746f'), shutters: null },
    fit: { ...wsBase('concrete', '#8f8b84', .8), floor: 227.7, outlineWalls: false, partsFromRoof: true },
    add: [wsShut(.126, 1.0, '#a8643a', 1.0, 1.35), wsShut(.325, 1.0, '#a8643a', 1.0, 1.35),
      { ...wsDoor(.442, '#f3f3ef', .55), w: .95 }, wsLamp(.49),
      { ...wsSash(.593, 3.0, null, 1.1, 1.25), panes: [3, 2] },
      wsCladding(.48, .995, 'siding', '#a2aab0', 3.3),
      wsOverhead(.875, 4.7, 1.95, '#f3f3ef', 'front', { windows: 4 }),
      wsPorch(.02, .78, 2.4, 'none', 0, { railing: true, railPattern: 'open', colour: '#1f1f1f', deckColour: '#3a3a3a',
        stepAt: .97, skirtColour: '#2a2a2a' }), wsDrain(.995), wsDrain(.6)],
  }],
  // Red-brick hip-roofed ranch under brown shingles with white stone quoins:
  // a white garage door at the north end, a small sash, a white three-part
  // window, the white storm door in a small recess behind a low brick planter,
  // and a lower hipped garage wing with a second white door at the south end.
  [404847787, [615], {
    style: wsBrick('#8f4a3a', '#7a5e4e'),
    fit: { ...wsBase('concrete', '#9e9a90', .2), parts: [
      { c: [-777.71, 2457.24], angle: -3.164, w: 16.43, d: 8.95, eave: 3.0, ridge: 4.4, datum: 224.48, type: 'hip', ridgeDir: -3.164 },
      { c: [-777.47, 2468.05], angle: -3.164, w: 5.19, d: 8.95, eave: 2.6, ridge: 3.6, datum: 224.48, type: 'hip', ridgeDir: -3.164 },
    ] },
    add: [wsOverhead(.126, 4.4, 2.0, '#f3f3ef'), wsDrain(.02), wsSash(.277, .6, null, 1.1, .75),
      { ...wsPicture(.443, 2.3, .8, 1.05), panes: [3, 1] }, { ...wsDoor(.542, '#f3f3ef', .45), w: .85 },
      wsOverhead(.82, 2.4, 2.0, '#f3f3ef'), wsCladding(.0, .015, 'stone', '#e6e1d6', 2.4), wsCladding(.255, .27, 'stone', '#e6e1d6', 2.4),
      { kind: 'site-wall', poly: [[-782.35, 2456.91], [-782.2, 2463.39], [-783.35, 2463.42], [-783.5, 2456.94]],
        height: .6, material: 'brick', colour: '#8f4a3a', nearOnly: true }],
    planting: [wsBush(.06, 1.2, 1.4, '#4a6e2f', .7)],
  }],
]);
// Not fitted (group A, Hoyt/Highland/Westview/Crescent):
// 1752255951 - rear building directly behind 1543642756 from Hoyt (645); none of its walls is seen.
// 583071521 - Highland corner house seen from its side across the yard (610), front behind dense trees.
// 627783948 - 717/720 see its long side obliquely behind parked cars and a pickup; the street wall
//   is the outline's right/back corner and the carport roof is hidden; not reliable enough.
// 559710256 - Crescent (615): about two-thirds of its front is behind a large purple-leaf maple.

// Jansen Street, from the 804 Jansen position (575-578).
wsSurvey('Jansen Street', [-1518.61, 1538.53], [
  // Tan vinyl hip-roofed ranch under grey-brown shingles with sage-green
  // shutters: two shuttered sash, a wide shuttered four-light picture
  // window, a downspout, the white storm door on a low concrete stoop with
  // a light, then a single white garage door at the south end.
  [1958048588, [575], {
    style: { ...wsSiding('#c9bfa8', '#7f776d'), roof: 'hip', ridge: 'along-street' },
    fit: wsBase('concrete', '#a19d94', .25),
    add: [wsShut(.155, .85, '#6f8a72', .85, 1.45), wsShut(.318, .85, '#6f8a72', .85, 1.45),
      { ...wsPicture(.537, 3.1, .75, 1.45), shutters: '#6f8a72' }, wsDrain(.65),
      wsDoor(.728, '#f2f2ee', .45), wsLamp(.77), wsPorch(.68, .81, 1.3, 'none', 0, {}),
      wsOverhead(.90, 2.65, 2.15, '#f2f2ee'), wsDrain(.995), wsDrain(.005)],
  }],
  // Light grey vinyl side-gabled ranch under grey shingles with dark grey
  // shutters, its long west side to Jansen: two shuttered sash and a small
  // sash, a shuttered picture window, a lamp and the dark storm door by an
  // open carport with a flat white roof on two posts at the south end; a
  // lower gabled addition behind, two shuttered sash in the north gable.
  [1990212937, [575, 576], {
    style: wsSiding('#d9dbd8', '#77787a'),
    fit: { ...wsBase('concrete', '#a19d94', .25), outlineWalls: false, parts: [
      { c: [-1498.16, 1558.02], angle: 1.563, w: 6.95, d: 13.20, eave: 2.85, ridge: 4.25, datum: 217.02, type: 'gable', ridgeDir: 3.134 },
      { c: [-1492.67, 1555.95], angle: 1.563, w: 4.08, d: 9.14, eave: 2.6, ridge: 3.7, datum: 217.05, type: 'gable', ridgeDir: 1.563 },
    ] },
    add: [wsShut(.251, .8, '#5d6063', .85, 1.35, 'left'), wsShut(.437, .7, null, 1.15, 1.0, 'left'),
      { ...wsPicture(.677, 2.8, .75, 1.45, 'left'), shutters: '#5d6063' }, wsLamp(.833, 'left'),
      wsDoor(.891, '#5d6063', .45, 'left'),
      wsShut(.63, .75, '#5d6063', .9, 1.25, 'back'), wsShut(.82, .75, '#5d6063', .9, 1.25, 'back'),
      { kind: 'awning', roofColour: '#efefec', trim: wsWhite,
        poly: [[-1501.56, 1568.38], [-1494.61, 1568.32], [-1494.64, 1564.62], [-1501.59, 1564.68]],
        plane: { origin: [-1501.56, 1568.38], elevation: 219.65, gradient: [0, .03] },
        supports: [[-1501.23, 1568.27], [-1494.94, 1568.22]] }],
    planting: [{ ...wsBush(.2, 2.6, 1.1, '#566038', .9), face: 'left' }, { ...wsBush(.58, 3.2, 1.0, '#6a4f3c', .9), face: 'left' }],
  }],
  // White vinyl ranch under grey-brown shingles with black shutters, facing
  // east: a wide white garage door, a shuttered bow window, the white storm
  // door up iron-railed steps with a window box, and two shuttered sash in
  // the front-gabled south end.
  [1974724799, [577, 578], {
    style: wsSiding('#eeeeea', '#8a8279'),
    fit: wsBase('concrete', '#a19d94', .2),
    add: [wsOverhead(.124, 4.4, 2.0, '#f1f1ec'), { ...wsPicture(.384, 2.6, .8, 1.35), shutters: '#26282b' },
      wsDoor(.546, '#f2f2ee', .45), wsLamp(.58),
      wsPorch(.50, .62, 1.4, 'none', 0, { stepRails: true, stepRailColour: '#26282b' }),
      wsShut(.74, .8, '#26282b', .9, 1.3), wsShut(.95, .8, '#26282b', .9, 1.3), wsDrain(.005), wsDrain(.995)],
  }],
  // Hip-roofed ranch in taupe-brown siding over a red brick base, brick to
  // the eaves at the south end: a wide white-framed three-light picture
  // window, the white storm door by a lamp, and a window behind the big
  // tree; a weeping cherry hides the north third.
  [2019091977, [577], {
    style: { ...wsSiding('#6f5e50', '#8a8178'), wall2: { material: 'brick', colour: '#8b4a3c', where: 'lower' },
      roof: 'hip', ridge: 'along-street' },
    add: [wsPicture(.50, 2.75, .95, 1.35), wsDoor(.663, '#f2f2ee', .45),
      wsCladding(.676, 1, 'brick', '#8b4a3c', 2.6), wsSash(.81, .8, null, .95, 1.3)],
    planting: [wsBush(.55, 3.5, .45, '#4f6b30', .7), wsBush(.75, 2.5, .6, '#4a6530', .8)],
  }],
]);

// Shy Drive, from the 830 Shy position (409-411).
wsSurvey('Shy Drive', [-2219.14, 1569.54], [
  // Red brick ranch with tan vinyl gables under grey shingles: a big
  // front-gabled three-car garage with white doors (the left one open, a
  // boat inside) and lanterns between, a recessed tan-sided porch with a
  // white post, a window pair and a maroon door, and a small brick gabled
  // wing with a white window at the west end.
  [2024239370, [409], {
    style: { ...wsBrick('#8e4b3a', '#6e6e6c'), wall2: { material: 'siding', colour: '#cfc29b', where: 'gables' } },
    fit: { ...wsBase('concrete', '#a19d94', .2), outlineWalls: false, parts: [
      { c: [-2229.41, 1585.62], angle: -0.939, w: 9.61, d: 8.10, eave: 3.0, ridge: 5.0, datum: 221.45, type: 'gable', ridgeDir: 0.632 },
      { c: [-2223.62, 1593.2], angle: -0.939, w: 8.68, d: 13.51, eave: 3.0, ridge: 5.2, datum: 221.45, type: 'gable', ridgeDir: -0.939 },
      { c: [-2220.29, 1592.86], angle: -0.939, w: 3.71, d: 9.01, eave: 3.0, ridge: 5.0, datum: 221.45, type: 'gable', ridgeDir: 0.632 },
    ] },
    add: [wsSash(.10, 1.0, null, .85, 1.3), wsCladding(.2, .475, 'siding', '#cfc29b', 2.8),
      wsPicture(.312, 1.3, .8, 1.35), wsDoor(.425, '#6e2f2c', .45),
      wsPorch(.2, .47, 1.5, 'shed', 2, { colour: wsWhite }),
      wsLamp(.506), wsGarage(.595, 2.3, '#2e2b28', 'front', 6), wsLamp(.677),
      wsOverhead(.747, 2.2, 2.1, '#f2f2ee', 'front', { windows: 4 }), wsLamp(.83),
      wsOverhead(.909, 2.3, 2.1, '#f2f2ee', 'front', { windows: 4 })],
  }],
  // Brick ranch seen from its west corner: a front-gabled brick wing with
  // a double window and a round vent, a white-posted porch with a white
  // rail and the door, a white garage door and a second brick gable with a
  // window; the west gable end is white vinyl with a sash over a walk-out.
  [2007359961, [410], {
    style: wsBrick('#8a5444', '#7d7468'),
    fit: { ...wsBase('concrete', '#a19d94', .3), outlineWalls: false, parts: [
      { c: [-2249.14, 1571.41], angle: -0.834, w: 21.01, d: 9.32, eave: 3.0, ridge: 5.0, datum: 222.5, type: 'gable', ridgeDir: -0.834 },
      { c: [-2240.61, 1574.66], angle: -0.834, w: 3.99, d: 6.66, eave: 3.0, ridge: 5.0, datum: 222.5, type: 'gable', ridgeDir: 0.737 },
      { c: [-2248.84, 1567.64], angle: -0.834, w: 4.62, d: 5.99, eave: 3.0, ridge: 4.9, datum: 222.5, type: 'gable', ridgeDir: 0.737 },
    ] },
    add: [wsSash(.088, 1.5, null, .8, 1.45), { ...wsSash(.09, .55, null, 2.75, .55), style: 'round-louvre', gable: true },
      wsCladding(.19, .36, 'siding', '#e6dfc8', 2.8),
      wsPorch(.19, .36, 1.9, 'shed', 2, { railing: [0, .7], railPattern: 'open', colour: wsWhite }),
      wsLamp(.27), wsDoor(.30, '#ece9e0', .45), wsOverhead(.44, 2.6, 2.1, '#efefea'),
      wsSash(.575, .9, null, .85, 1.3), { ...wsSash(.61, .5, null, 2.7, .5), style: 'round-louvre', gable: true },
      { ...wsCladding(0, 1, 'siding', '#eeeeea', 3.0), face: 'left' }, wsSash(.73, .9, null, .9, 1.3, 'left')],
  }],
]);

// Summit Drive, from the 911 Summit position (449-451).
wsSurvey('Summit Drive', [-2507.87, 1570.17], [
  // White vinyl hip-roofed ranch under grey shingles with black shutters:
  // a shuttered sash and a narrow shuttered sash, a shuttered triple
  // picture window, a lamp and the white storm door on a low stoop, then
  // two single white garage doors; a big shrub between the doors.
  [1853176471, [449], {
    style: { ...wsSiding('#eeeeea', '#7c7d7c'), roof: 'hip', ridge: 'along-street' },
    fit: wsBase('concrete', '#a19d94', .25),
    add: [wsShut(.139, 1.1, '#26282b', .85, 1.3), wsShut(.316, .75, '#26282b', .85, 1.3),
      { ...wsPicture(.508, 2.3, .8, 1.35), shutters: '#26282b' }, wsLamp(.60),
      wsDoor(.634, '#f2f2ee', .45), wsPorch(.6, .67, 1.2, 'none', 0, {}),
      wsOverhead(.795, 2.5, 2.1, '#f2f2ee'), wsOverhead(.925, 2.5, 2.1, '#f2f2ee'), wsDrain(.03), wsDrain(.99)],
    planting: [wsBush(.05, 1.0, .8), wsBush(.78, 2.0, 1.2, '#4d6b2f', 1.6), ...wsRow([.36, .45, .52], .5, .35, '#5d7a3c', .7)],
  }],
  // Cream vinyl hip-roofed ranch under dark shingles with black shutters: a
  // shuttered sash, the black door in a recessed entry with a lantern, two
  // shuttered double windows, and a white double garage door at the south
  // end; a small brick chimney.
  [2034539489, [451], {
    style: { ...wsSiding('#ece9dc', '#6f6a64'), roof: 'hip', ridge: 'along-street' },
    fit: wsBase('concrete', '#a19d94', .25),
    add: [wsShut(.277, 1.0, '#26282b', .85, 1.3), wsDoor(.415, '#2b2b2d', 1.4), wsLamp(.45),
      wsShut(.55, 1.75, '#26282b', .85, 1.3), wsShut(.70, 1.8, '#26282b', .85, 1.3),
      wsOverhead(.866, 4.6, 2.1, '#f1f1ec'), wsSash(.5, .9, null, .9, 1.25, 'right'), wsShut(.10, 1.0, '#26282b', .85, 1.3)],
    planting: [wsBush(.2, 2.0, 1.2, '#3f5a2c', .9)],
  }],
  // Red-brown brick hip-roofed ranch under grey shingles: two sash at the
  // north end behind a spruce, the white storm door with a white rail, a
  // sash, then a projecting garage wing with a white double door.
  [1863104130, [451], {
    style: { ...wsBrick('#6c463b', '#77787a'), roof: 'hip', ridge: 'along-street' },
    fit: wsBase('concrete', '#a19d94', .2),
    add: [wsSash(.12, .9, null, .85, 1.3), wsSash(.24, .9, null, .85, 1.3), wsDoor(.335, '#f2f2ee', .45),
      wsPorch(.29, .55, 1.6, 'shed', 2, { colour: wsWhite }),
      wsSash(.53, .8, null, .85, 1.3), wsOverhead(.78, 4.8, 2.1, '#f2f2ee')],
    planting: [...wsRow([.03, .14, .25, .35], 1.4, 1.1, '#3f5f2c', .9), ...wsRow([.63, .67, .82], .6, .4, '#5d7a3c', .7)],
  }],
]);

// Sunnyview Drive, from the 908 Sunnyview position (486, 488).
wsSurvey('Sunnyview Drive', [-2600.07, 1578.11], [
  // Dark red-brown brick hip-roofed ranch under brown shingles: a white
  // double garage door with a lamp, a sash, a tall triple window, a lamp
  // and the white storm door in an open entry, and a sash at the east end;
  // a shrub under the triple window.
  [1898100061, [486], {
    style: { ...wsBrick('#6e4a3e', '#7d6457'), roof: 'hip', ridge: 'along-street' },
    fit: wsBase('concrete', '#a19d94', .2),
    add: [wsOverhead(.175, 5.6, 2.1, '#f1f1ec'), wsLamp(.30), wsSash(.404, .9, null, .9, 1.3),
      wsPicture(.558, 2.2, .45, 1.85), wsLamp(.633), wsDoor(.668, '#f2f2ee', .45),
      wsPorch(.64, .75, 1.4, 'none', 0, {}), wsSash(.855, .9, null, .9, 1.3)],
    planting: [wsBush(.28, .9, 1.4, '#4d6b2f', .7), wsBush(.45, 1.3, 1.1, '#4d6b2f', .8)],
  }],
  // Brown brick ranch under grey shingles with dark shutters: a white
  // double garage door, a lamp, a shuttered sash, a picture window over a
  // white siding panel, the dark door on a stoop, and two shuttered sash.
  [1867468234, [486], {
    style: { ...wsBrick('#8a5a48', '#77787a'), roof: 'hip', ridge: 'along-street' },
    fit: wsBase('concrete', '#a19d94', .2),
    add: [wsDrain(.02), wsOverhead(.15, 5.0, 2.15, '#f1f1ec'), wsLamp(.27), wsShut(.35, .9, '#3b3b3b', .9, 1.3),
      wsPicture(.48, 3.0, .9, 1.3), wsCladding(.424, .536, 'siding', '#eeeeea', .9),
      wsDoor(.578, '#3a3230', .45), wsPorch(.55, .61, 1.2, 'none', 0, {}),
      wsShut(.665, .9, '#3b3b3b', .9, 1.3), wsShut(.837, .9, '#3b3b3b', .9, 1.3)],
  }],
  // Dark chocolate brick hip-roofed ranch under grey shingles: a sash, the
  // white door with sidelights off a concrete patio, a sash, a brick
  // chimney and a white double garage door at the east end.
  [2035965140, [488], {
    style: { ...wsBrick('#463b37', '#8a8987'), roof: 'hip', ridge: 'along-street' },
    fit: wsBase('concrete', '#a19d94', .2),
    add: [wsSash(.11, 1.25, null, .85, 1.3), { ...wsDoor(.34, '#f2f2ee', .45), sidelights: true },
      wsPorch(.2, .47, 2.0, 'none', 0, {}), wsSash(.44, .9, null, .85, 1.3),
      wsOverhead(.73, 4.2, 2.1, '#f1f1ec'), wsRidgeStack(.47, '#463b37')],
  }],
]);

// Magnolia Street, from the 3016 Magnolia position (371, 372).
wsSurvey('Magnolia Street', [-2497.93, 1636.56], [
  // Olive-tan vinyl side-gabled ranch under dark shingles: a white double
  // garage door, a recessed porch with the white door and a window, a lamp,
  // a triple picture window and a sash behind a clipped boxwood hedge.
  [1903462793, [372], {
    style: { ...wsSiding('#b5a985', '#5f5f5f'), roof: 'hip', ridge: 'along-street' },
    fit: wsBase('concrete', '#a19d94', .25),
    add: [wsOverhead(.24, 4.8, 2.1, '#f1f1ec'), wsPorch(.40, .52, 1.0, 'none', 0, {}),
      wsDoor(.47, '#f2f2ee', 1.4), wsSash(.53, .9, null, .9, 1.25), wsLamp(.62),
      wsPicture(.76, 2.6, .8, 1.35), wsSash(.94, .9, null, .9, 1.25)],
    planting: [{ kind: 'hedge', u: .79, w: 7.4, h: 1.15, colour: '#3d5a2a', out: 1.0 }, wsBush(.56, 1.0, .9, '#3d5a2a', .9)],
  }],
  // Orange-red brick hip-roofed ranch under grey shingles: three high
  // two-light sliders, the dark storm door in a recessed entry, a
  // four-light picture window, and two single white garage doors.
  [2035658926, [372], {
    style: { ...wsBrick('#9a5440', '#6b6b69'), roof: 'hip', ridge: 'along-street' },
    fit: wsBase('concrete', '#a19d94', .2),
    add: [{ ...wsSash(.085, 1.3, null, 1.4, .75), panes: [2, 1] }, { ...wsSash(.245, 1.3, null, 1.4, .75), panes: [2, 1] },
      { ...wsSash(.397, 1.3, null, 1.4, .75), panes: [2, 1] }, wsDoor(.531, '#3a3a3a', .45),
      wsPicture(.62, 2.6, .75, 1.4), wsOverhead(.785, 3.3, 2.1, '#f2f2ee'), wsOverhead(.925, 2.6, 2.1, '#f2f2ee')],
    planting: wsRow([.1, .18, .25, .34, .41], .8, .7, '#4f6b30', .7),
  }],
]);

// Glenwood Drive, from the 901 Glenwood position (288).
wsSurvey('Glenwood Drive', [-2288.62, 1627.18], [
  // Raised ranch in cream siding over a red-brown brick lower storey under
  // brown-grey shingles: a two-storey window bank at the north end, an
  // upper sash, a white double garage door and a sash; the long west side
  // has rows of upper windows behind a white vinyl privacy fence.
  [1877016774, [288], {
    style: { ...wsSiding('#e5dfcc', '#7b6e66'), roof: 'hip' },
    fit: { ...wsBase('concrete', '#a19d94', .2), parts: sections(-0.8444, 221.08, [-2324.63, 1635.25, 13.5, 12.6, 4, 6.7, 'hip'], [-2315.96, 1632.04, 4.8, 10.7, 3.9, 5, 'hip', 'd'], [-2322.32, 1626.4, 5.2, 10.7, 3.9, 5.3, 'hip', 'd'], [-2319.26, 1629.58, 4, 4, 3.9, 4.2, 'hip']) },
    add: [wsCladding(0, 1, 'brick', '#7f4c44', 1.75), { ...wsCladding(0, 1, 'brick', '#7f4c44', 1.75), face: 'left' },
      wsFence([[-2328.37, 1652.39], [-2309.36, 1631.67]], 1.8, '#f1f1ee', 'panel'),
      wsPicture(.135, 1.7, 2.0, .95), wsPicture(.135, 1.3, .55, 1.05), wsSash(.33, 1.0, null, 2.0, .9),
      wsOverhead(.66, 4.6, 2.1, '#f1f1ec'), wsSash(.96, .9, null, 2.0, .9),
      wsSash(.15, .7, null, 2.0, .95, 'left'), wsSash(.27, .7, null, 2.0, .95, 'left'),
      wsPicture(.865, 2.9, 2.0, .95, 'left')],
    planting: [wsBush(.3, 2.2, 1.6, '#4a6a30', 1.2), wsBush(.42, 1.2, 1.1, '#7a3d45', .9)],
  }],
]);

// Cooper Street, from the 1221 Cooper position (392-394).
wsSurvey('Cooper Street', [-297.21, 1460.63], [
  // White vinyl side-gabled ranch under brown-grey shingles whose roof runs
  // on over a full-width front porch with white posts and white rails:
  // windows, a white door and a teal door behind the porch.
  [194884246, [394], {
    style: wsSiding('#eeeeea', '#6b5f58'),
    fit: wsBase('concrete', '#a19d94', .3),
    add: [wsPorch(.02, .98, 2.0, 'shed', 7, { railing: true, railPattern: 'open', colour: wsWhite }),
      wsDoor(.18, '#f2f2ee', .9), wsPicture(.355, 2.3, .8, 1.35), wsSash(.59, .6, null, 1.2, .7),
      wsDoor(.673, '#3e7f86', .9), wsPicture(.836, 2.0, .9, 1.0)],
  }],
  // Grey-blue vinyl cape under weathered grey shingles: the red door
  // between two lanterns, a bay window under the front cross gable, and a
  // sash at the east end; the west gable end has a sash below and an attic
  // window above.
  [11262272, [392], {
    style: wsSiding('#b9bfc4', '#8d8a86'),
    fit: { ...wsBase('concrete', '#a19d94', .25), parts: [
      { c: [-314.38, 1479.81], angle: -1.575, w: 13.10, d: 8.93, eave: 3.2, ridge: 6.7, datum: 236.94, type: 'gable', ridgeDir: -1.575 },
      { c: [-325.29, 1481.23], angle: -1.575, w: 8.73, d: 6.16, eave: 2.9, ridge: 4.6, datum: 236.94, type: 'hip', ridgeDir: -1.575 },
      { c: [-313.3, 1477.79], angle: -1.575, w: 4.80, d: 4.91, eave: 3.2, ridge: 5.5, datum: 236.94, type: 'gable', ridgeDir: -0.004 },
    ] },
    add: [wsLamp(.037), wsDoor(.072, '#9a3a34', .45), wsLamp(.109), { ...wsSash(.245, 3.0, null, .6, 1.4), style: 'bay' },
      wsSash(.445, 1.0, null, .85, 1.3), wsSash(.3, .7, null, .9, 1.2, 'left')],
    planting: [wsBush(.13, 1.4, 1.0, '#3f6a2c', .8), wsBush(.24, 1.2, .6, '#56703a', .7), wsBush(.48, 3.0, .8, '#4f6b30', .8),
      { kind: 'cone', u: .57, w: 1.6, h: 5, colour: '#34502a', out: 1.2 }, { kind: 'cone', u: .63, w: 1.6, h: 5.4, colour: '#34502a', out: 1.4 }],
  }],
]);

// Calhoun Street, from the 1210 Calhoun position (218).
wsSurvey('Calhoun Street', [-252.42, 1550.34], [
  // Pale grey vinyl side-gabled ranch under grey-brown shingles: an open
  // single garage, a shuttered window over a small railed stoop, the door
  // behind the pole and a shuttered window; a small sash in the west gable.
  [307216286, [218], {
    style: wsSiding('#dfe0dc', '#8f877c'),
    fit: wsBase('concrete', '#a19d94', .2),
    add: [wsGarage(.146, 2.5, '#3a3530', 'front', 5.5), wsShut(.43, 1.5, '#2e2f31', .9, 1.2),
      wsDoor(.575, '#f2f2ee', .45), wsShut(.75, 1.2, '#2e2f31', .9, 1.2),
      wsSash(.635, .6, null, 1.3, .55, 'left')],
  }],
]);

// Grandview Avenue, from the 799 Grandview position (268).
wsSurvey('Grandview Avenue', [-1290.9, 1593.24], [
  // Sage-green vinyl ranch under dark shingles, its east gable end to the
  // viewer: two white sash with navy shutters, a louvred gable vent and a
  // grey block foundation; a small white-posted porch at the back corner.
  [1642864968, [268], {
    style: wsSiding('#b2b9a3', '#55504c'),
    fit: wsBase('block', '#a39f97', .3),
    add: [wsShut(.54, 1.05, '#384356', .95, 1.1, 'left'), wsShut(.785, 1.05, '#384356', .95, 1.1, 'left'),
      wsVent(.66, 3.3, 'left', .9, .35)],
  }],
]);

// Not fitted (group B): 1958985733 front not seen (only its blank grey side
// and back deck in 411); 1819277321 hidden behind a tree (289); 841816582
// mostly hidden behind the near 1200 Calhoun house, outline misregistered
// (219); 1861030459 hazy front-gabled garage with a two-storey block behind
// needs a measured massing (488).

// Grandview Avenue, east side, from the 407 Grandview position (538, May 2026).
wsSurvey('Grandview Avenue', [-1289.05, 1966.93], [
  // Pale beige vinyl ranch under grey-brown shingles with a small ridge
  // chimney: tan-shuttered sash over a white lap wainscot on the north half,
  // a wide triple picture window behind a concrete stoop with steps, the
  // white storm door under a lantern, and a single white garage door in the
  // low front-gabled wing to the south; a round shrub before the stoop.
  [1735866460, [538], {
    style: wsSiding('#d6cdb3', '#857d73'),
    fit: wsBase('concrete', '#a29d92', .25),
    add: [wsShut(.078, .9, '#a8916f', .9, 1.2), wsShut(.28, .9, '#a8916f', .9, 1.2),
      wsCladding(.005, .41, 'siding', '#efefea', .85),
      wsPicture(.52, 2.9, .75, 1.35), wsDoor(.715, '#efefea', .45), wsLamp(.674),
      wsPorch(.6, .76, 1.6, 'none', 0, { deckColour: '#a9a59b', stepAt: .3 }),
      wsOverhead(.86, 3.0, 2.05, '#f1f0ea'), wsDrain(.765), wsDrain(.995),
      wsRidgeStack(.36, '#8f7a6a')],
    planting: [wsBush(.52, 1.5, 1.2, '#4f6d31', .9), wsBush(.33, .6, .4, wsGreen, .5)],
  }],
  // Beige vinyl hip-roofed ranch under grey shingles behind a big oak: a red
  // brick chimney at the north corner beside a low recessed carport, a broad
  // picture window, the white door on a small stoop, a paired sash, a wide
  // horizontal window and an open garage at the south end.
  [1645144825, [538], {
    style: wsSiding('#c2b69e', '#76736e'),
    fit: wsBase('block', '#9d998f', .3),
    add: [wsPicture(.255, 2.7, .7, 1.5), { ...wsDoor(.465, '#efefea', .45), w: .85 }, wsLamp(.495),
      wsPorch(.43, .53, 1.3, 'none', 0, { deckColour: '#a39f95', stepAt: .5 }),
      wsSash(.605, 1.7, null, .8, 1.3), wsSash(.755, 1.8, null, 1.1, .95),
      { ...wsGarage(.9, 2.6, '#e9e6dc', 'front', 5), h: 2.1, wallAt: [-1259.2, 1989.66] }, wsDrain(.995),
      wsStack([-1259.13, 1973.06], 221.81, 5.9, .75, '#94493a')],
    planting: [wsBush(.35, .8, .5, wsGreen, .5)],
  }],
  // Cream vinyl house under a big maple, the roof hidden: a front-gabled
  // sunroom at the south end with a row of seven small windows and a large
  // round shrub, a single sash in the middle behind a low wood-railed deck,
  // and a wood deck with a ramp and steps across the north wing to two white
  // doors. Fitted to the walls seen between the leaves.
  [1748038450, [540], {
    style: wsSiding('#ddd5bd', '#76767a'),
    fit: { ...wsBase('block', '#9f9b92', .3), floor: 219.6 },
    add: [{ ...wsDoor(.15, '#efefea', 1.0), w: .85 }, { ...wsDoor(.262, '#efefea', 1.0), w: .85 },
      wsSash(.32, .75, null, .8, 1.1), wsSash(.557, .6, null, .55, 1.15),
      ...wsLights('front', [.63, .678, .725, .777, .83, .877, .924], .62, .55, 1.15),
      wsPorch(.01, .25, 2.4, 'none', 0, { railing: [0, 1], railPattern: 'open', colour: '#9a7d5c', deckColour: '#8f7558', stepSide: 'right' }),
      wsPorch(.27, .45, 1.6, 'none', 0, { railing: [0, 1], railPattern: 'open', colour: '#9a7d5c', deckColour: '#8f7558', stepSide: 'left' }),
      wsDrain(.995)],
    planting: [wsBush(.84, 2.6, 1.3, '#3f5f2a', .9)],
  }],
]);

// Jennings Avenue, from the 335 Jennings Avenue position (931, Sep 2013).
wsSurvey('Jennings Avenue', [-926.43, 2019.68], [
  // White vinyl hip-roofed ranch under grey shingles (2013): a tan-shuttered
  // sash, a raised porch with white rails, lattice skirt and side steps at
  // its north end before the white nine-lite door and a tan-shuttered triple
  // window, and a single white garage door with a house-number plaque; the
  // siding runs almost to grade, three shrubs in a brick-edged bed.
  [317583731, [931, 505], {
    style: wsSiding('#efefea', '#7b7c74'),
    fit: { ...wsBase('concrete', '#dddcd5', .2), floor: 228.07 },
    add: [wsShut(.12, .75, '#a88b6a', 1.0, 1.15),
      wsDoor(.345, '#f1f1ec', 1.35),
      { ...wsPicture(.53, 2.3, 1.0, 1.15), shutters: '#a88b6a' },
      wsPorch(.31, .72, 1.6, 'none', 2, { railing: [0, 1], railPattern: 'open', colour: wsWhite, postColour: wsWhite,
        postWidth: .12, deckColour: '#b7b1a5', skirt: 'lattice', skirtColour: wsWhite, stepSide: 'left', stepRails: true }),
      wsOverhead(.84, 2.5, 2.05, '#f3f3ef'), wsDrain(.005), wsDrain(.995)],
    planting: [wsBush(.38, 1.2, .8, '#4f6d31', 1.9), wsBush(.52, 1.6, .9, '#557a35', 1.9), wsBush(.7, 1.3, .8, '#4a6a2e', 1.9)],
  }],
]);

// Rosewood Lane, from the 1610 Rosewood position (503 south, 505 north; Sep 2013).
wsSurvey('Rosewood Lane', [-912.84, 2062.84], [
  // Barn-red lap-sided hip-roofed ranch under brown shingles (2013): the
  // white door with a four-lite top behind a white railed stoop, a lantern,
  // a white-shuttered triple window and an open single garage; a low clipped
  // hedge at the north end. The outline runs on past the 2013 garage wall.
  [987394241, [505, 931, 932], {
    style: wsSiding('#7b3328', '#7a5b49'),
    fit: wsBase('concrete', '#a09c92', .25),
    add: [{ ...wsDoor(.273, '#f1f1ec', 1.35), lites: 4 }, wsLamp(.315),
      wsPorch(.16, .38, 1.3, 'none', 0, { railing: [0, 1], railPattern: 'open', colour: wsWhite, deckColour: '#bdb8ad', stepSide: 'left' }),
      { ...wsPicture(.447, 2.4, .8, 1.25), shutters: '#f0f0ea' },
      { ...wsGarage(.7, 2.45, '#efefea', 'front', 5), h: 2.1, wallAt: [-896.39, 2047.32] }, wsDrain(.06), wsDrain(.78)],
    planting: [wsBush(.12, 4.2, .85, '#3f5a2c', .8), wsBush(.48, 2.2, .7, '#4f6d31', .8)],
  }],
  // White lap-sided hip-roofed ranch on a red brick wainscot under dark
  // grey-green shingles with a ridge vent box (2013), its street wall the
  // outline's back: maroon-shuttered paired sash, the white door with an
  // oval light on a low stoop, a maroon-shuttered picture window and a
  // shuttered sash. The outline runs past the 2013 east corner.
  [611917255, [503], {
    style: wsSiding('#ebeae4', '#5b5e57'),
    fit: { ...wsBase('brick', '#8a3d30', .3), blankFaces: ['left', 'right'], parts: sections(1.5522, 229.93, [-909.27, 2087.6, 22.2, 10.5, 2.7, 5.1, 'hip'], [-902.9, 2085.73, 9.6, 9.2, 2.45, 4.85, 'hip', 'd'], [-909.66, 2096.36, 10.9, 14.8, 2.7, 4.7, 'hip', 'd']), roofOutline: [[-920.46, 2082.56], [-907.77, 2082.32], [-907.79, 2081.22], [-898.19, 2081.04], [-897.97, 2092.64], [-904.27, 2092.76], [-904.07, 2103.66], [-914.97, 2103.86], [-915.17, 2092.96], [-920.27, 2093.05]] },
    add: [wsShut(.26, 1.4, '#7a2630', .85, 1.25, 'back'), { ...wsDoor(.468, '#f1f1ec', .9, 'back'), w: .9 },
      { ...wsPicture(.6, 2.4, .85, 1.25, 'back'), shutters: '#7a2630' }, wsShut(.77, .75, '#7a2630', .85, 1.25, 'back'),
      { ...wsCladding(.01, .4, 'brick', '#8a3d30', .8), face: 'back' }, { ...wsCladding(.42, .99, 'brick', '#8a3d30', .8), face: 'back' },
      wsPorch(.44, .5, 1.1, 'none', 0, { face: 'back', deckColour: '#b3ada2' }),
      wsDrain(.41, 'back'), wsDrain(.71, 'back')],
    planting: [{ ...wsBush(.3, .6, .4, wsGreen, .6), face: 'back' }, { ...wsBush(.8, .7, .45, wsGreen, .6), face: 'back' }],
    outline: [[-920.05, 2083.05], [-907.36, 2082.81], [-907.38, 2081.81], [-898.68, 2081.65], [-898.48, 2092.15], [-904.58, 2092.26], [-904.38, 2103.16], [-914.58, 2103.35], [-914.78, 2092.45], [-919.88, 2092.55]],
  }],
  // Cream vinyl ranch under grey shingles, its street wall the outline's back
  // (2013): a front-gabled single garage with a white door, a picture window,
  // the maroon door on a concrete stoop with an iron rail, and a front-gabled
  // bedroom wing with a dark-shuttered paired window.
  [749526285, [503, 504], {
    style: wsSiding('#dcdcd8', '#6f7173'),
    fit: { ...wsBase('concrete', '#a09c92', .25), blankFaces: ['left'], parts: sections(1.5522, 229.23, [-933.09, 2082.9, 17.5, 7.8, 2.7, 4.1], [-926.51, 2081.28, 4.5, 5.2, 2.6, 3.85, 'gable', 'd'], [-936.51, 2081.46, 5.9, 5.2, 2.7, 4, 'gable', 'd'], [-934.2, 2089.97, 8, 6.3, 2.2, 3.2, 'shed', 'w', { eaves: [3.2, 2.2] }]) },
    add: [wsOverhead(.157, 2.4, 2.0, '#efeee8', 'back'), wsPicture(.355, 1.8, .85, 1.25, 'back'),
      { ...wsDoor(.435, '#6e2f2c', .5, 'back'), w: .85 },
      wsPorch(.39, .46, 1.3, 'none', 0, { face: 'back', railing: true, railPattern: 'open', colour: '#3b3936', deckColour: '#b3ada2', stepAt: .2 }),
      wsShut(.7, 1.2, '#3f3d3b', .85, 1.2, 'back'), wsDrain(.5, 'back')],
    planting: [{ ...wsBush(.62, 2.6, .9, '#4a6a2e', .8), face: 'back' }, { ...wsBush(.85, 1.6, .8, '#4f6d31', .8), face: 'back' }],
  }],
]);

// Directory Street, south side, from the 1309 Directory position (830, May 2026).
wsSurvey('Directory Street', [-335.15, 2004.38], [
  // Taupe vinyl ranch on a tan brick base under grey shingles: a single white
  // raised-panel garage door between brick piers, then a sash; the house
  // (1308) runs on east past this outline with its door and shuttered sash.
  [793190242, [830], {
    style: wsSiding('#a59d8f', '#55575a'),
    fit: wsBase('brick', '#b8a58a', .3),
    add: [wsOverhead(.215, 2.5, 2.0, '#f1f1ec'), wsCladding(.0, .07, 'brick', '#b8a58a', 2.6),
      wsCladding(.43, 1, 'brick', '#b8a58a', .9), wsSash(.925, .65, null, .95, 1.2), wsDrain(.01)],
    planting: [wsBush(.55, 3.4, 1.9, '#4d6b2f', 1.2)],
  }],
  // Small white hip-roofed house under dark grey shingles with a porch set
  // under the main roof between a slim white post and a broad corner pier:
  // paired sash with slate shutters, the door, a second shuttered pair; a
  // chimney stack on the ridge. The screened side porch under a lower roof
  // at the west end is not modelled.
  [731756587, [830], {
    style: { ...wsSiding('#ecebe6', '#4d4f52'), porch: 'full', columns: 0 },
    fit: wsBase('concrete', '#a39f96', .3),
    add: [{ kind: 'porch', face: 'front', roof: 'main', depth: 1.4, u0: .05, u1: .765, columns: 2, surveyedSupports: true,
        postWidth: .3, postColour: wsWhite, colour: wsWhite, concreteColour: '#a6a39b' },
      wsShut(.285, 1.6, '#4f5a63', .9, 1.2), { ...wsDoor(.472, '#efefea', .5), w: .85 },
      wsShut(.645, 1.6, '#4f5a63', .9, 1.2), wsRidgeStack(.42, '#5a5856', 'block')],
  }],
]);

// Hillcrest Street, from the 206 Hillcrest position (473, May 2008).
wsSurvey('Hillcrest Street', [-1079.8, 2292.37], [
  // Grey-blue vinyl split-foyer on a red-brown brick lower storey under grey
  // shingles (2008): a red brick chimney up the north gable, a black-shuttered
  // triple window and two shuttered sash upstairs, the white door in a brick
  // entry bay at mid level, and a grey garage door below the south end.
  [1737369846, [473], {
    style: wsSiding('#7f8a99', '#5e5f63'),
    fit: wsBase('brick', '#7a4537', .3),
    add: [wsCladding(.0, 1, 'brick', '#7a4537', 1.1), wsCladding(.475, .585, 'brick', '#7a4537', 3.4),
      { ...wsPicture(.3, 2.0, 1.95, 1.15), shutters: '#26282b' }, wsSash(.33, .9, null, .05, .6), { ...wsDoor(.512, '#efefea', .9), w: .9 },
      wsShut(.68, 1.0, '#26282b', 1.95, 1.15), wsShut(.905, .9, '#26282b', 1.95, 1.15),
      wsOverhead(.875, 2.4, 2.0, '#b9bcbd'),
      { kind: 'chimney', at: 'left-end', u: .9, w: .9, d: .6, material: 'brick', colour: '#7d3f32' }],
    planting: [wsBush(.1, 2.4, 2.8, '#2f4a26', 1.4), wsBush(.42, 1.2, .9, '#4a6a2e', .9)],
  }],
]);

// Not fitted (group C1): 1718409090 behind the red maple in 539/540 and cut by
// the frame; 1626259057 hidden behind its neighbour in 467 (2013);
// 166651734 behind trees in 466 and at the frame edge in 931/934 (2013);
// 546982438 seen only from behind over a neighbour's roof in 933 (2013);
// 252589620 a blurred 2013 oblique in 467 (tan hip ranch, carport, railed
// side porch) - too little for openings; 1065162055 lower half cut by the
// 932 crop and a fence (2013); 1759821084 behind a red maple, blurred
// (473/476, May 2008); 1559213780 front behind a tree and poles, garage end
// cut by the frame (475/476, 2008); 964338902 behind trees, blurred (784,
// 2008); 123306282 blurred 2008 oblique in 782/783 (tan lap hip ranch,
// red-brown roof, white garage door near F.8) - openings not readable.

// Mansur Street, from the 333 Mansur position (680-682).
wsSurvey('Mansur Street', [-171.63, 2042.39], [
  // Pale cream vinyl front-gabled bungalow under grey shingles: the main
  // gable (a wide louvred vent in it) carries a full-width porch on two
  // heavy square white columns, a white baluster rail and grey concrete steps
  // with a black iron handrail at the right; a tall sash and the white storm
  // door behind the rail, a brick chimney on the north slope, a tall sash, a
  // paired sash and a small sash down the north side over a block foundation.
  [119717446, [682], {
    style: { ...wsSiding('#ece7d6', '#8f8f8e'), porch: 'full' },
    fit: { ...wsBase('block', '#a39f96', .6), floor: 235.1, parts: sections(-0.0028, 235.1, [-191.24, 2029.47, 9.1, 16.2, 2.65, 4.15, 'gable', 'd']), roofOutline: [[-201.76, 2033.05], [-186.29, 2032.89], [-186.38, 2024.43], [-201.85, 2024.59]] },
    add: [{ kind: 'porch', face: 'front', roof: 'main', depth: 2.4, u0: 0, u1: 1, columns: 2, surveyedSupports: true,
        postWidth: .62, postColour: wsWhite, colour: wsWhite, deckColour: '#a3a19b', eave: 2.35, datum: 235.1, railing: [.04, .72], railPattern: 'open',
        stepAt: .84, stepRails: true, stepRailColour: '#1f1f1f', skirtColour: '#a8a59e' },
      wsShut(.24, 1.0, null, .55, 1.65), { ...wsDoor(.62, '#efefea', .4), w: .9 },
      wsSash(.25, .7, null, .9, 1.2, 'left'), wsSash(.48, .8, null, .85, 1.35, 'left'), wsSash(.545, .8, null, .85, 1.35, 'left'),
      wsSash(.8, .95, null, .6, 1.6, 'left'),
      wsStack([-189.3, 2031.8], 234.51, 5.3, .6, '#6f3b2f'),
      vent(.5, 3.05, 'front', 1.25, .5)],
    outline: [[-201.76, 2033.05], [-188.69, 2032.9], [-188.78, 2024.44], [-201.85, 2024.59]],
  }],
  // Weathered white wood hip-roofed cottage under dark shingles, empty and
  // boarded: a full porch inset under the front hip on white posts standing
  // on red brick piers, a white board rail and skirt, white steps at the
  // left, and brown plywood over the door and the front window.
  [617479695, [682], {
    style: { ...wsSiding('#dcdbd3', '#5d5850'), porch: 'full' },
    fit: { ...wsBase('brick', '#8a4b3b', .5), roofOutline: [[-188.17, 2043.62], [-201.07, 2043.16], [-201.25, 2049.66], [-188.45, 2050.12]] },
    add: [{ kind: 'porch', face: 'front', roof: 'main', depth: 2.0, u0: 0, u1: 1, columns: 4, surveyedSupports: true,
        postWidth: .25, postColour: wsWhite, colour: wsWhite, deckColour: '#b9b5ab', railing: [.4, .97], solidRail: true,
        postBase: { colour: '#8a4b3b', material: 'brick', width: .42, height: .75 }, stepAt: .2 },
      { ...wsDoor(.34, '#8b6c50', 1.7), glazedPanel: undefined },
      wsCladding(.58, .74, 'wood', '#8f6d4c', 2.1, 1.0)],
    outline: [[-190.27, 2043.53], [-201.07, 2043.16], [-201.25, 2049.66], [-190.5, 2050.05]],
  }],
  // White vinyl side-gabled house under charcoal shingles on a black-painted
  // foundation, its front-gabled wing to the street at the south end with a
  // black-shuttered sash: a gabled porch with a white pediment on stained
  // posts over white boxed piers and stained rails, steps with black iron
  // rails at its south end, the dark door with a lantern and a sash.
  [579955335, [680], {
    style: wsSiding('#ececea', '#4a4b50'),
    fit: { ...wsBase('block', '#2c2c2c', .35), outlineWalls: false, parts: [
      { c: [-148.83, 2048.85], angle: -3.146, w: 13.95, d: 5.98, eave: 3.0, ridge: 6.3, datum: 233.39, type: 'gable', ridgeDir: -3.146 },
      { c: [-151.85, 2053.39], angle: -3.146, w: 4.88, d: 7.23, eave: 2.9, ridge: 5.4, datum: 233.39, type: 'gable', ridgeDir: -1.575 },
    ] },
    add: [wsPorch(.04, .65, 2.6, 'gable', 3, { colour: '#b07a4a', gableSiding: true, postColour: '#a86a3c', postWidth: .16, roofRise: 1.3,
        postBase: { colour: wsWhite, material: 'siding', width: .4, height: .85 }, railing: true, railPattern: 'open',
        balusterColour: '#b07a4a', deckColour: '#9a8d7c', stepAt: .84, stepRails: true, stepRailColour: '#1f1f1f' }),
      { ...wsDoor(.38, '#3f342c', .9), w: .9 }, wsLamp(.455), wsSash(.5, .9, null, .9, 1.3),
      wsShut(.8, .8, '#222324', .7, 1.5), wsDrain(.995)],
    planting: [wsBush(.33, 1.0, .9, '#4f6b2e', 3.1)],
  }],
  // Light blue-grey vinyl house under a pinkish-brown standing-seam metal
  // roof, mostly behind a street tree: a shed-roofed porch on two dark
  // stained posts, a white sash, the dark door and a second sash.
  [558935241, [681, 682], {
    style: wsMetal('#a9b3b9', '#8f6b60'),
    fit: wsBase('block', '#9f9b93', .4),
    add: [wsPorch(.044, .486, 2.0, 'shed', 2, { colour: '#5e4632', postWidth: .16, roofColour: '#8f6b60', deckColour: '#9b948a' }),
      wsSash(.13, .85, null, .9, 1.3), { ...wsDoor(.35, '#3e3430', .9), w: .9 }, wsSash(.56, .85, null, .9, 1.3)],
  }],
]);

// Rinehart Drive, from the 1809 Rinehart position (853-856).
wsSurvey('Rinehart Drive', [-1223.82, 2077.88], [
  // White vinyl hip-roofed ranch under grey shingles: sash along the front
  // behind a white-railed patio, a white single garage door, then a slider,
  // a lantern and a sash down the east side under a long flat white
  // aluminium carport roof on dark brown posts that runs on past the back
  // corner; a red shed in the yard beyond.
  [1599893006, [856, 855], {
    style: wsSiding('#ececea', '#86888a'),
    fit: wsBase('concrete', '#a3a099', .25),
    add: [wsSash(.04, .9, null, .9, 1.2), wsSash(.245, 1.4, null, .9, 1.2), wsSash(.385, 1.4, null, .9, 1.2),
      wsPorch(.0, .32, 1.8, 'none', 0, { railing: true, railPattern: 'open', colour: wsWhite, deckColour: '#a9a59d', stepAt: .5 }),
      wsOverhead(.62, 2.6, 2.1, '#f2f2ee'),
      { ...wsPicture(.07, 1.6, 1.0, 1.0, 'right'), style: 'double-hung', panes: [2, 1] }, wsLamp(.17, 'right'),
      wsSash(.29, .85, null, 1.0, 1.0, 'right'),
      { kind: 'awning', roofColour: '#efefec', trim: '#5a4636', roofMaterial: 'metal',
        poly: [[-1237.27, 2065.68], [-1234.55, 2058.61], [-1231.47, 2059.79], [-1234.19, 2066.87]],
        plane: { origin: [-1237.27, 2065.68], elevation: 220.35, gradient: [-.131, -.05] },
        supports: [[-1234.25, 2066.47], [-1232.87, 2062.88], [-1231.74, 2059.94]] }],
  }],
  // Greige vinyl hip-roofed ranch under light brown shingles with white trim
  // and dark green shutters: a white raised-panel garage door and a lamp, a
  // shuttered triple window, the white door with an oval light and a house
  // number on a low concrete stoop, then three shuttered sash; a pale block
  // chimney on the ridge and a small sash on the west end.
  [1642267509, [856], {
    style: wsSiding('#b8aa92', '#8f8170'),
    fit: wsBase('concrete', '#a5a29b', .25),
    add: [wsOverhead(.081, 2.9, 2.1, '#f2f2ee'), wsLamp(.162),
      { ...wsPicture(.257, 2.8, .98, 1.2), shutters: '#3e5a49' },
      wsLamp(.34), { ...wsDoor(.37, '#f0f0eb', 1.1), w: .9 },
      wsPorch(.32, .485, 1.4, 'none', 0, { deckColour: '#a9a69f' }), wsDrain(.51),
      wsShut(.613, .85, '#3e5a49', .98, 1.2), wsShut(.76, .85, '#3e5a49', .98, 1.2), wsShut(.913, .85, '#3e5a49', .98, 1.2),
      wsSash(.4, .7, null, 1.2, .9, 'left'), wsDrain(.7, 'left'), wsDrain(.005),
      wsRidgeStack(.59, '#b8b5ad', 'block')],
  }],
  // Long pale yellow vinyl hip-roofed ranch under grey shingles: black-
  // shuttered sash at the west end, a pale chimney on the ridge, and two
  // white single garage doors with arched window rows at the east end with
  // a lamp between them; a boat on its trailer in the drive.
  [1729633139, [854, 853], {
    style: wsSiding('#e4dbb2', '#8e8f8e'),
    fit: wsBase('concrete', '#a5a29b', .2),
    add: [wsShut(.38, .82, '#232323', .75, 1.25), wsShut(.48, .82, '#232323', .75, 1.25),
      wsRidgeStack(.44, '#d6d3cb', 'block'),
      wsOverhead(.79, 2.6, 1.95, '#f2f2ee', 'front', { windows: 4 }), wsLamp(.855),
      wsOverhead(.92, 2.5, 1.95, '#f2f2ee', 'front', { windows: 4 }), wsDrain(.998)],
  }],
  // White vinyl hip-roofed ranch under dark grey shingles with black
  // shutters: a white flush service door with a lamp over it, a shuttered
  // triple window, the dark door with a storm door and a lamp behind a white
  // picket-railed deck, a shuttered sash and a narrow shuttered sash; a
  // white chimney on the ridge and big shrubs at the east end.
  [1571282989, [854], {
    style: wsSiding('#ececea', '#6e6c6a'),
    fit: { ...wsBase('concrete', '#a5a29b', .25), parts: sections(1.4497, 216.75, [-1233.47, 2099.98, 21.87, 8.86, 3.24, 4.03]) },
    add: [wsOverhead(.345, 2.0, 1.95, '#f2f2ee', 'front', { panel: 'flush' }), { ...wsLamp(.345), y: 2.15 },
      { ...wsPicture(.52, 2.55, .8, 1.3), shutters: '#232323' },
      wsLamp(.623), { ...wsDoor(.651, '#2c2a2a', .5), w: .85 },
      wsPorch(.51, .69, 2.2, 'none', 0, { railing: true, railPattern: 'open', colour: wsWhite, deckColour: '#b3ada2', stepAt: .45, stepRails: true }),
      wsShut(.78, .95, '#232323', .85, 1.3), wsShut(.965, .6, '#232323', .85, 1.3),
      wsRidgeStack(.64, '#dcdad3', 'block')],
    planting: [wsBush(.88, 3.2, 1.5, '#4c6a34', 1.5)],
  }],
]);

// Boehner Place, from the 612 Boehner position (773/775).
wsSurvey('Boehner Place', [-1389.3, 1774.43], [
  // Red brick ranch under light grey shingles with black shutters: a long
  // porch across the middle on four square white columns with its own roof
  // under the main eave, shuttered sash either side of the dark stained door,
  // and a red Japanese maple at the west end beside the drive.
  [1704116274, [775], {
    style: wsBrick('#8e4b3b', '#a7a8a6'),
    fit: wsBase('concrete', '#a19d94', .25),
    add: [wsPorch(.087, .731, 1.8, 'shed', 4, { colour: wsWhite, postWidth: .2, roofColour: '#a7a8a6', roofRise: .35,
        deckColour: '#a6a39b' }),
      wsShut(.07, .9, '#262626', .8, 1.3), wsShut(.27, .9, '#262626', .8, 1.3),
      { ...wsDoor(.447, '#4b3122', 1.7), glazedPanel: undefined },
      wsShut(.58, .9, '#262626', .8, 1.3), wsShut(.88, .9, '#262626', .8, 1.3)],
    planting: [wsBush(.02, 3.2, 2.6, '#7a2a2c', 2.4)],
  }],
  // White vinyl house under charcoal shingles: a front-gabled garage wing
  // with a white double door between two lanterns and a gable vent, then
  // the set-back main block with a blue-and-white striped awning over the
  // dark glazed door, a natural wood deck with crossed rails, a lantern and
  // two black-shuttered sash.
  [1652297188, [773], {
    style: wsSiding('#efefec', '#3d3f44'),
    fit: wsBase('concrete', '#a5a29b', .2),
    add: [wsOverhead(.225, 4.8, 2.0, '#f2f2ee'), wsLamp(.077), wsLamp(.375), wsVent(.22, 2.55, 'front', .4, .4),
      wsDrain(.41), { ...wsDoor(.66, '#2f3035', .5), w: .9 }, wsLamp(.70),
      wsPorch(.58, .86, 2.0, 'none', 0, { railing: true, railPattern: 'open', colour: '#a68461', deckColour: '#9c7b58',
        stepAt: .3, stepRails: true }),
      wsPorch(.625, .695, 1.0, 'shed', 0, { roofOnly: true, roofColour: '#3b5f9e', roofRise: .45, colour: wsWhite }),
      wsShut(.775, .85, '#232323', .8, 1.2), wsShut(.935, .85, '#232323', .8, 1.2), wsDrain(.99)],
  }],
]);

// Irvin Place, from the Irvin Place position (893/894).
wsSurvey('Irvin Place', [-1017.25, 1910.05], [
  // Red brick ranch under a weathered cedar-shake hip roof with dark
  // stained trim: on its west side a glazed French door, then a wide open
  // three-car carport under the main roof with a stained beam over it.
  [1713950810, [893], {
    style: wsBrick('#8b4d3c', '#8f8273', '#4a3426'),
    fit: { ...wsBase('concrete', '#a19d94', .2), floor: 224.95, blankFaces: ['front'] },
    add: [{ ...wsDoor(.465, '#4a3426', .25, 'right'), w: 1.1 },
      { ...wsGarage(.66, 10, '#4a3426', 'right', 6.5), h: 2.05, wallAt: [-1005.45, 1906.6] },
      wsCladding(.45, .86, 'wood', '#4a3426', 3.2, 2.1)],
  }],
]);

// Hogan Street, from the 1117 Hogan position (802/803).
wsSurvey('Hogan Street', [-203.98, 1933.16], [
  // Hip-roofed ranch under charcoal shingles: a red brick front with two
  // white sash pairs and a white downspout, a small concrete stoop and a
  // brown privacy fence at the east end; the west side in weathered white
  // board siding with a door and lamp, three sash and a white door behind
  // an ornamental black storm door.
  [826861578, [802, 803], {
    style: wsSiding('#d3d1c9', '#424346'),
    fit: wsBase('concrete', '#a19d94', .2),
    add: [wsCladding(0, .56, 'brick', '#8a4b3c', 3.0),
      wsSash(.105, .78, null, .9, 1.2), wsSash(.17, .78, null, .9, 1.2), wsSash(.37, .75, null, .9, 1.2), wsDrain(.02),
      wsPorch(.58, .68, 1.2, 'none', 0, { deckColour: '#a9a59c' }),
      { ...wsCladding(0, 1, 'wood', '#cfcdc5', 3.0), face: 'left', vertical: true },
      { ...wsDoor(.47, '#e6e6e0', .5, 'left'), w: .85 }, wsLamp(.515, 'left'),
      wsSash(.545, .7, null, .9, 1.2, 'left'), wsSash(.656, .78, null, .9, 1.2, 'left'), wsSash(.712, .78, null, .9, 1.2, 'left'),
      { ...wsDoor(.855, '#2b2b2b', .3, 'left'), w: .85 }, wsLamp(.96, 'left'),
      wsFence([[-220.96, 1943.88], [-226.25, 1944.03]], 1.8, '#6f5b4b')],
  }],
]);

// Garr Field Avenue, from the 230 Garr Field position (36).
wsSurvey('Garr Field Avenue', [-975.81, 2336.59], [
  // Tan vinyl ranch under dark grey shingles: a front-gabled garage wing
  // with a wide white door between two lanterns and a round vent high in
  // the gable, then the set-back main block with a lamp, the white door
  // with sidelights in a shallow entry, and a black-shuttered sash behind
  // two round clipped shrubs.
  [1694214829, [36], {
    style: wsSiding('#c9bea8', '#55585c'),
    fit: wsBase('concrete', '#a5a29b', .2),
    add: [wsOverhead(.18, 5.0, 2.15, '#f2f2ee'), wsLamp(.033), wsLamp(.375), wsVent(.2, 3.85, 'front', .45, .45), wsDrain(.41),
      wsLamp(.44), { ...wsDoor(.51, '#efefea', .4), w: .95 },
      wsPorch(.43, .6, 1.3, 'none', 0, { deckColour: '#a9a69f' }),
      wsShut(.75, 1.0, '#232323', .8, 1.3), wsShut(.96, .9, '#232323', .8, 1.3)],
    planting: [wsBush(.68, 1.6, 1.1, '#3f6a2a', 1.0), wsBush(.86, 1.6, 1.1, '#3f6a2a', 1.0)],
  }],
  // Tan vinyl house under brown shingles: a front-gabled garage wing at the
  // east end with a wide white double door and a lantern, and the set-back
  // main block with a white sash behind a yellow-green shrub and a red
  // Japanese maple.
  [1728426390, [36], {
    style: wsSiding('#c4b59a', '#7a6a5d'),
    fit: wsBase('concrete', '#a5a29b', .2),
    add: [wsOverhead(.813, 4.8, 2.1, '#f2f2ee'), wsLamp(.585), wsDrain(.995), wsSash(.365, 1.0, null, .8, 1.2)],
    planting: [wsBush(.2, 3.5, 1.3, '#9fae3c', 1.0), wsBush(.47, 1.6, 1.9, '#6e2f35', 1.0)],
  }],
]);

// Virginia Avenue, from the 201 Virginia position (692, May 2008 imagery).
wsSurvey('Virginia Avenue', [-1171.0, 2345.3], [
  // Cream vinyl split-foyer under dark grey shingles (2008): its tall blank
  // south gable end with meters toward the viewer, dark upper windows and
  // lower-level windows along the front, the door at mid level.
  [1650247781, [692], {
    style: wsSiding('#e6dcc0', '#4a4b4e'),
    fit: { ...wsBase('concrete', '#a5a29b', .2), blankFaces: ['right'] },
    add: [wsSash(.2, .9, null, 2.0, 1.3), wsSash(.55, 1.1, null, 2.0, 1.3), wsSash(.77, 1.4, null, 2.0, 1.3),
      wsSash(.74, 1.4, null, .3, .9), { ...wsDoor(.43, '#e8e4d8', .5), w: .9 }],
  }],
]);

// Not fitted (group C2): 491358712 hidden behind a street-tree trunk and shrubs in 681, frame cut at the
// bottom; 1708315507 behind a privacy fence and trees in 895/896; 1606882406 almost wholly behind a big
// front-yard tree in 36 (only a brick entry pier and a garage edge show); 1668263039 photo 894 is cut off
// above the window sills, so only the roof and upper wall are visible.

// Group D: Walnut, Cherry, East and 5th Avenue (central and south), from scattered positions.
// Steel man doors stay unglazed (applyStreetFit would otherwise glaze them).
const wsPlain = f => (f.plain ? { glazedPanel: null } : null);
const wsMan = (u, face, colour) => ({ kind: 'door', u, face, colour, w: .92, h: 2.02, plain: true });

// Walnut Street at the 906 block, from the 144 position (June 2026).
wsSurvey('Walnut Street', [-48.18, 1421.31], [
  // Dark brown craftsman one-and-a-half storey under a pale metal roof,
  // cream trim, most of it behind tall yews and young trees: a broad front
  // cross gable with knee braces over a porch on rough-faced concrete-block
  // piers with a patterned block screen at the north corner; the door in the
  // porch shade; paired and single sash on the north side under a second
  // braced gable with a small attic window; rock-faced block foundation.
  [651977613, [144], {
    style: { ...wsMetal('#3e3028', '#d9d9d5', '#e4dfcf'), form: 'one-and-half' },
    fit: { ...wsBase('block', '#b3ab98', .6), floor: 240.45 },
    add: [wsPorch(.66, 1.0, 2.4, 'shed', 3, { face: 'right', postWidth: .55, postColour: '#bdb6a3', colour: '#e4dfcf',
        roofColour: '#4c4640', roofRise: .4, deckColour: '#a9a293', stepAt: .5,
        postBase: { colour: '#b3ab98', material: 'block', width: .62, height: 1.0, toGrade: true } }),
      { ...wsDoor(.84, '#4a3a2e', .95, 'right'), w: .9 },
      { kind: 'dormer', face: 'right', u: .78, pos: [-72.86, 1432.9], style: 'gable', w: 5.2, wallHeight: 1.5 },
      wsSash(.2, .85, null, .95, 1.3, 'back'), wsSash(.26, .85, null, .95, 1.3, 'back'),
      wsSash(.6, .95, null, .95, 1.3, 'back'), wsSash(.7, .55, null, 1.1, 1.0, 'back'),
      { ...wsSash(.5, .6, null, 3.4, .85, 'back'), gable: true }],
    planting: [{ ...wsBush(.18, 4.2, 3.4, '#2e4a27', 1.6), face: 'right' }, { ...wsBush(.42, 3.4, 3.0, '#34522b', 1.4), face: 'right' }],
  }],
]);

// Cherry Street, west side behind the 500 block, from the 1114 position (June 2026).
wsSurvey('Cherry Street', [48.14, 1520.42], [
  // Grey ribbed-steel building with a pale grey low-pitched metal gable roof
  // and a vent stack, its long east wall to Cherry: two sliding windows with
  // dark red shutters, a grey steel man door under a wall light, an AC
  // condenser and gas meters on a slab at grade.
  [114564484, [1114, 1111], {
    style: { ...wsMetal('#a6a9a7', '#cfd0cc', '#bfc1bf'), wall: 'metal', metalPanelWidth: .91 },
    fit: wsBase('concrete', '#9e9b94', .1),
    amend: wsPlain,
    add: [{ ...wsSash(.1, 1.5, '#7a2e2a', .83, .85, 'right'), panes: [2, 1] },
      { ...wsSash(.405, 1.5, '#7a2e2a', .83, .85, 'right'), panes: [2, 1] },
      wsMan(.547, 'right', '#a4a7a5'), { ...wsLamp(.556, 'right'), y: 2.15 }],
  }],
]);

// East Street at Donaldson, from the 1614 position (May 2026).
wsSurvey('East Street', [-298.86, 2959.27], [
  // Single-wide home under a blue standing-seam roof, mid re-siding: house
  // wrap on the upper wall over grey lap siding, a gabled front addition at
  // the south-east end in pale grey siding with a white door under a small
  // shed hood, a white-framed window and a low wood deck; yard ornaments,
  // a swing and flower beds in front.
  [885137684, [1614, 812, 809], {
    style: { ...wsMetal('#e9ebec', '#4f79b3', '#e6e6e2'), form: 'mobile', storeys: 1 },
    fit: { foundation: { material: 'siding', colour: '#9fa3a3', height: .75 }, parts: [
      { c: [-264, 2944.2], angle: 2.384, w: 17.93, d: 4.39, eave: 3.0, ridge: 3.45, datum: 230.27, type: 'gable', ridgeDir: 2.384 },
      { c: [-259.95, 2948.55], angle: 2.384, w: 6.1, d: 4.39, eave: 3.0, ridge: 3.95, datum: 230.27, type: 'gable', ridgeDir: .813,
        roofColour: '#4f79b3' },
    ] },
    add: [wsSash(.11, .75, null, .8, 1.05, 'left'), wsSash(.39, .9, null, .8, 1.05, 'left'),
      { ...wsCladding(.005, .66, 'siding', '#a4a8a8', .55, -.08), face: 'left' },
      { ...wsCladding(.66, .995, 'siding', '#c6c9c8', 2.6, -.08), face: 'left' },
      { ...wsDoor(.735, '#f2f2ee', .9, 'left'), w: .85 },
      wsPorch(.68, .93, 1.8, 'shed', 2, { face: 'left', deckColour: '#8a7258', colour: '#e8e8e4', postColour: '#8a7258',
        roofColour: '#e8e8e4', roofRise: .2, eave: 2.55, datum: 230.27, railing: [.5, 1], railPattern: 'open', stepAt: .2,
        postWidth: .12 }),
      wsSash(.825, 1.05, null, .75, 1.05, 'left')],
    planting: [{ ...wsBed(.55, 5, 1.1, 6, '#d9607a', 1.6), face: 'left' }, { ...wsBush(.4, 1.6, .9, '#4d6d30', 1.8), face: 'left' }],
  }],
]);

// East Street, south side, from the 1608 position (May 2026).
wsSurvey('East Street', [-205.09, 2959.39], [
  // Grey ribbed-steel shop with white corner trim under a grey metal roof,
  // its gable end to East Street holding two white overhead doors, and a
  // lower open-fronted gabled lean-to bay on its west side.
  [937751810, [1608, 809], {
    style: { ...wsMetal('#a3a5a4', '#b8b9b7', '#ececea'), wall: 'metal', metalPanelWidth: .91 },
    fit: { ...wsBase('concrete', '#a09d96', .1), outlineWalls: false, blankFaces: ['left', 'right', 'back'], parts: [
      { c: [-241.43, 2970.65], angle: 1.601, w: 7.6, d: 7.55, eave: 3.45, ridge: 4.5, datum: 230.677, type: 'gable', ridgeDir: .03 },
      { c: [-247.56, 2970.46], angle: 1.601, w: 4.66, d: 7.55, eave: 2.9, ridge: 3.25, datum: 230.677, type: 'gable', ridgeDir: .03 },
    ] },
    add: [wsOverhead(.196, 2.1, 1.9, '#f1f1ee'), wsOverhead(.49, 2.1, 1.9, '#f1f1ee'),
      wsOverhead(.816, 3.8, 1.95, '#3b3a37', 'front', { openDepth: 6 })],
  }],
]);

// 5th Avenue, east side, from the 1503 position (May 2026).
wsSurvey('5th Avenue', [-545.55, 3459.93], [
  // White house under grey shingles with thick black window trim: a white
  // board-and-batten garage wing at the north end with a white overhead
  // door and a glazed side door, then a slider, a sash and a tall sash on a
  // grey block foundation behind a ragged shrub bed and an ivy vine, and an
  // enclosed screened porch with a lattice skirt at the south end; gravel
  // drive to the garage.
  [31355149, [1503, 1502], {
    style: wsSiding('#efefea', '#7f7f7b'),
    fit: { ...wsBase('block', '#9e9a92', .41), floor: 213.41, parts: [
      { c: [-528.6, 3453.52], angle: 3.131, w: 6.06, d: 9.65, eave: 3.85, ridge: 4.25, datum: 212.503, type: 'gable', ridgeDir: 1.56,
        roofColour: '#e4e4e0' },
      { c: [-528.6, 3461.29], angle: 3.131, w: 9.47, d: 9.65, eave: 4.0, ridge: 6.9, datum: 212.503, type: 'gable', ridgeDir: 3.131 },
      { c: [-528.6, 3466.84], angle: 3.131, w: 1.63, d: 9.65, eave: 3.25, ridge: 3.7, datum: 212.503, type: 'gable', ridgeDir: 1.56 },
    ] },
    amend: f => f.kind === 'window' && f.frame === '#1d1d1d' ? { casingWidth: .11 } : null,
    add: [{ ...wsCladding(.0, .353, 'metal', '#efefec', 3.3), metalPanelWidth: .4 },
      { ...wsCladding(0, 1, 'metal', '#efefec', 3.3), face: 'left' },
      wsOverhead(.14, 2.9, 2.05, '#f1f1ec'), { ...wsDoor(.268, '#f1f1ec', 1.0), w: .82 },
      { ...wsShut(.468, 1.7, null, 1.4, .95, 'front', '#1d1d1d'), panes: [2, 1] },
      wsShut(.623, .95, null, 1.0, 1.28, 'front', '#1d1d1d'), wsShut(.8, 1.05, null, .72, 1.7, 'front', '#1d1d1d'),
      { ...wsPicture(.955, 1.3, .55, 1.4), frame: '#ecece6' }, wsDrain(.905)],
    planting: [wsBush(.4, 1.3, 1.2, '#4e6b33', .7), wsBush(.5, 1.8, 1.0, '#557a35', .7), wsBush(.6, 2.0, 1.3, '#4b6a30', .7),
      wsBush(.7, 2.0, 1.2, '#557a35', .7), wsBush(.8, 2.0, 1.4, '#4e6b33', .7), wsBush(.88, 1.4, 1.1, '#557a35', .7)],
    driveway: wsPave([[-534.3, 3452.9], [-539.5, 3452.9], [-543.5, 3453.0]], 3.2, 'gravel'),
  }],
]);

// Not fitted (group D): 104358277 hidden behind trees (1093, Jul 2023); 188669608 hidden behind an
// evergreen and a parked RV (1092, May 2008 imagery); 387800908 rear-lot building, only a white gable
// end glimpsed between houses behind trees and a wood fence (1161, 1335, 1165); 974774379 behind house
// 311576048 and a privacy fence (57, 58); 993148180 brick house almost wholly hidden by trees (322, Jul
// 2023); 309620300 demolished, overgrown empty lot with debris (1504); 414534830 white detached garage
// seen, but the outline covers only its right ~60% (1240); 575521946 open steel carport over trucks,
// not a shed (1228, 2023); 892510425 blurred and behind a truck (1215, May 2008); 832475322 outline lies
// on a house's front porch, no shed in view (1648); 118126214 41 m off behind a tree (1394, 2023);
// 710880862 attached open lean-to carport between house and garage (1628); 172655983 attached open
// shed-roof porch of a white house (1707); 304285826 lattice-skirted deck in front of a single-wide
// (1556); 56507348 grey switchgear cabinet inside a substation fence (1487); 1583874202 outline is the
// stone-veneer enclosed front porch of a house (429); 1919799710 hidden behind house 1853176471 (449);
// 771648322 outline covers only the end of a white single-wide and a parked car (1484).
// Outside group D: 207748271 (brick house outline east of 114564484) is open lawn in 1114 and 1111
// (Jun 2026), and garage 392055558 on East Street is a white single-wide in 812 and 1614 (May 2026).

// Candidates not fitted here (beyond the per-street notes above):
// Already photo-fitted by an earlier pass, so this pass never sees them unfitted:
//   932 (commercial), 936, 950, 952, 962, 965 (Walnut/Springhill, walnut-west), 941 (McNally),
//   946, 960 (Edgewood), 73497937, 198549072, 148480647 (Cherry, cherry-williams).
// Northwood Terrace / Westport / Edgewood:
//   73465578 - front behind a large tree (735).
//   70774274 - front hidden by a parked travel trailer and a tree (879, 880).
//   402836991 - seen only from the rear across a chain-link fence and hedge (914).
//   374028277 - the outline's 11.4 m front disagrees with the ~5 m gable end seen in 914; 915 is cut off.
//   925 - hidden by trees and a utility pole (675).
// Demolished or changed: 309620300 is an empty lot in 1504; 207748271 is lawn in 1111/1114 (likely gone);
//   392055558, mapped as a garage, is a white single-wide home (812, 1614).


export const westSouthIds = [...wsHomes.keys()];

export const westSouthPass = {
  name: 'Southwest homes (Walnut, Edgewood, Grandview, Mansur, Westport)',
  fit(b) {
    const spec = wsHomes.get(b?.id);
    if (!spec || !(spec.kinds ?? ['house']).includes(b.kind) || b.fit?.streetReference || b.style?.source === 'seen') return b;
    const revised = wsApplyStreetFit(b, spec);
    return revised === b ? b : revised;
  },
};
