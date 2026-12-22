// South Chillicothe, round two (3rd, Slack, Jackson, 2nd, Church, Conn,
// Brunswick, Madison, Samuel, Cowgill and the south industrial streets),
// fitted to Chillicothe Street References (December 20). The first listed
// view of each building is the principal photo it was compared against in a
// render from the same pano. Measured outlines, roof parts and fronts are
// kept; a fit.parts override is used only where the photos plainly show a
// roof form the measured part does not (same datum, heights from the scan).
// u runs from the viewer's left while facing each wall (left wall: from the
// back corner, right wall: from the front corner); heights are metres above
// the fitted floor. Openings were located by casting the photo's pixel rays
// onto the outline, with the pano offset solved from photographed corners
// where the index pose was off.
import { frontage as dbFrontage, applyStreetFit as dbApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, door, porch } from './photo-kit.js';

const { white: dbWhite, drain: dbDrain, cladding: dbCladding } = dbFrontage;

// Ribbed steel walls under a steel roof.
const dbSteel = (wallColour, roofColour, trim = wallColour, metalPanelWidth = .3) =>
  ({ wall: 'metal', wallColour, roofColour, trim, roofMaterial: 'metal', metalPanelWidth });
const dbBase = (height, colour = '#a19d95', material = 'concrete') => ({ foundation: { height, material, colour } });
const dbAll = ['front', 'right', 'back', 'left'];
// Overhead door: ribbed roll-up or sectional, panels counted across and down.
const dbOverhead = (u, w, h, face = 'front', colour = '#f2f2ee', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.max(2, Math.round(h / .5))], ...options });
// Steel or board man door, no glazing.
const dbMan = (u, face = 'front', colour = '#f0f0ec', w = .92, h = 2.03) => ({ kind: 'door', u, face, colour, w, h, plain: true });
const dbPlain = f => (f.plain ? { glazedPanel: null } : null);
const dbWin = (u, w, y, h, face = 'front', frame = '#f2f2ee', panes = [1, 1]) =>
  ({ kind: 'window', u, w, y, h, face, frame, style: 'double-hung', panes });
const dbLight = (u, y, face = 'front') => ({ kind: 'lantern', u, y, face });
const dbVent = (u, y, face = 'front', w = .45, h = .45, colour = dbWhite) => ({ kind: 'gable-vent', face, u, y, w, h, colour, shape: 'rect' });
const dbShrub = (u, w, h, colour = '#4b6a31', out = .9, face = 'front') => ({ kind: 'shrub', u, w, h, colour, out, face });
// A vertical band of cladding from grade to the eave (painted steel panels, boards).
const dbBand = (face, u0, u1, material, colour, y1 = 6, y0 = -.4) => ({ ...dbCladding(u0, u1, material, colour, y1, y0), face, projection: .02 });

const dbHomes = new Map();
function dbSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (dbHomes.has(id)) throw new Error('dec20b south: ' + id + ' listed twice');
    dbHomes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// ---- Slack Street

// Slack Street north of 2nd, from the 2113 position (2111 and 2112 beside it).
dbSurvey('Slack Street', [527.81, 2179.19], [
  // Pale grey ribbed-steel garage under a pale grey steel roof, its west
  // gable end to the street: one wide ribbed roll-up door a little left of
  // centre, weeds at the north corner; the north wall has a small dark window
  // and a dark steel door near the back (2113, 2112, 2111).
  [195771887, [2113, 2112, 2111], {
    kind: 'garage',
    style: dbSteel('#d6d9d8', '#c8cbcb', '#dfe1e0'),
    fit: { ...dbBase(.08, '#a29e95'), blankFaces: dbAll },
    add: [
      dbOverhead(.49, 3.0, 2.35, 'front', '#d3d5d1', { panels: [1, 12] }),
      dbWin(.3, .55, 1.15, .75, 'left', '#3d3f40'),
      dbMan(.62, 'left', '#4a4c4c', .85, 2.0)],
    planting: [dbShrub(.95, 1.1, .8, '#55722f', .45)],
  }],
]);

// Jackson Street, from the 4147 position (its pano sits about 3.5 m south of the index point).
dbSurvey('Jackson Street', [502.51, 2092.96], [
  // Red ribbed-steel shed with white corner trim under a single-slope
  // galvanised roof (red-striped panels), high at the east: the long west
  // wall alternates red and cream panels, the north end is red with one pale
  // panel high at its back corner (4147, 4149).
  [383260293, [4147, 4149], {
    style: dbSteel('#a64a3a', '#bfc1bd', '#ecebe4'),
    fit: { ...dbBase(.06, '#8f8b82'), blankFaces: dbAll, outlineWalls: false, parts: [
      { c: [523.145, 2108.214], w: 7.432, d: 6.372, angle: -.022, ridgeDir: -.022, type: 'shed', eave: 2.35, ridge: 3.55,
        eaves: [2.35, 3.55], continuous: true, datum: 238.33 }] },
    add: [
      ...[[.109, .223], [.337, .448], [.556, .669], [.778, .883]].map(([u0, u1]) => dbBand('left', u0, u1, 'metal', '#e6e3d6', 2.6)),
      dbBand('back', .2, .34, 'metal', '#c9cbc8', 3.4, 1.9)],
  }],
]);

// ---- 3rd Street

// 3rd Street, from the 2143 position (2139 the same pano).
dbSurvey('3rd Street', [385.97, 2149.3], [
  // Two-storey foursquare in weathered pale olive-yellow lap siding, vines on
  // the north wall, under a pale sage standing-seam hip roof, on a grey block
  // base about 0.9 m high. North wall: two tall upper sashes, a wide lower
  // sash, a tall stair-landing sash, a small high sash and a white door at
  // grade; east wall: two tall upper sashes over a white-painted lean-to
  // (2143, 2139; the lean-to is outside the outline and left off).
  [851715001, [2143, 2139], {
    style: { wall: 'siding', wallColour: '#c7c07a', roofColour: '#b6bea4', trim: '#e9e7da', roofMaterial: 'metal', metalPanelWidth: .45 },
    fit: { ...dbBase(.3, '#9c9a94', 'block'), blankFaces: dbAll },
    add: [
      ...[.283, .75].map(u => dbWin(u, .85, 5.15, 1.7, 'left', '#ecebe3')),
      dbWin(.248, 1.15, 2.15, 1.35, 'left', '#ecebe3'), dbWin(.54, .85, 3.05, 1.9, 'left', '#ecebe3'),
      dbWin(.849, 1.0, 2.9, .62, 'left', '#ecebe3', [2, 1]),
      { kind: 'door', u: .533, w: .8, h: 2.05, face: 'left', colour: '#e8e7e0', floorOffset: -.2, glazedPanel: { sill: 1.1, tint: .35 } },
      { ...dbCladding(0, 1, 'block', '#9c9a94', .7, -.5), face: 'left' },
      ...[.353, .745].map(u => dbWin(u, .85, 5.15, 1.7, 'back', '#ecebe3')),
      { ...dbCladding(0, 1, 'block', '#9c9a94', .7, -.5), face: 'back' },
      dbDrain(.995, 'left')],
  }],
]);

// ---- Church Street

// Church Street, from the 2091 position (2089 and 2092 nearby).
dbSurvey('Church Street', [317.89, 2459.25], [
  // Small white lap-sided garage under a dark grey shingle roof, its north
  // gable end to the street: one white-cased window under a small flood
  // lamp, a broad hedge along its foot (2091, 2089, 2092).
  [757282923, [2091, 2089, 2092], {
    style: { wall: 'siding', wallColour: '#e9e9e4', roofColour: '#4f5053', trim: '#f2f2ee' },
    fit: { ...dbBase(.1, '#9f9b92'), blankFaces: dbAll },
    add: [dbWin(.47, .9, 1.25, .78, 'left'), dbLight(.9, 2.25, 'left')],
    planting: [dbShrub(.42, 4.4, 1.25, '#3f5a2b', .7, 'left'), dbShrub(.72, 1.4, 1.7, '#55722f', .8, 'left')],
  }],
]);

// ---- Brunswick Street

// Brunswick Street, from the 1903 position (1900 south of it).
dbSurvey('Brunswick Street', [810.26, 2595.07], [
  // Derelict board shack under a rusted corrugated gable roof. The west end
  // is peeling white-painted boards over a 0.7 m grey block base with a low
  // basement opening, two windows high in the boards; the north and south
  // walls are weathered grey-brown horizontal boards, a white door with a
  // glazed top in the south wall (1903, 1900).
  [852370846, [1903, 1900], {
    style: { wall: 'wood', wallColour: '#6f6456', roofColour: '#8c5a44', trim: '#7a6e60', roofMaterial: 'metal', metalPanelWidth: .2 },
    fit: { ...dbBase(.1, '#8e8b84', 'block'), blankFaces: dbAll },
    add: [
      { ...dbCladding(0, 1, 'wood', '#d6d2c3', 2.9, .5), face: 'front' },
      { ...dbCladding(0, 1, 'block', '#9a978f', .5, -.6), face: 'front' },
      dbWin(.15, .75, 1.0, 1.3, 'front', '#d8d4c6'), dbWin(.55, .75, 1.0, 1.3, 'front', '#d8d4c6'),
      { kind: 'window', u: .31, w: .55, y: -.2, h: .5, face: 'front', frame: '#8c8a83', boarded: '#2b2a28' },
      { kind: 'door', u: .466, w: .85, h: 1.95, face: 'right', colour: '#e4e2da', glazedPanel: { sill: 1.05, tint: .35 } }],
  }],
]);

// ---- Samuel Street

// Samuel Street, from the 1554 position.
dbSurvey('Samuel Street', [-202.21, 3308.45], [
  // Red ribbed-steel carport garage with rounded eaves: the east gable end is
  // open the full width under a red header, the south wall closed in red
  // horizontal panels, the north and west walls lined in pale grey steel
  // (1554, 1558, 1551).
  [96389598, [1554, 1558, 1551], {
    kind: 'garage',
    style: dbSteel('#a3513d', '#a8553f', '#9a4a37'),
    fit: { ...dbBase(.06, '#a7a399'), blankFaces: dbAll },
    add: [{ kind: 'garage-door', face: 'front', u: .5, w: 5.7, h: 2.45, colour: '#a3513d', wallAt: [-215.9, 3298.36], openDepth: 7.7,
      soffitDepth: .2 }],
  }],
]);

// ---- Madison Street

// Primrose and Madison, from the 840 position (1924 north-west of it).
dbSurvey('Madison Street', [650.82, 2522.23], [
  // Dark grey vertical-ribbed steel shop under a white steel roof with white
  // rake, eave and corner trim; pale grey panels stand in from each corner.
  // South gable end: a white man door, an open 3.3 m overhead door with a
  // lamp over it and a white louvred vent under the peak; the west wall is
  // blank with a downspout at its south end (840, 1924).
  [598932499, [840, 1924], {
    kind: 'industrial',
    style: dbSteel('#6c6d70', '#e4e6e4', '#eeeeea'),
    fit: { ...dbBase(.1, '#a4a198'), blankFaces: dbAll, noSign: true },
    add: [
      dbBand('back', .053, .102, 'metal', '#a9abab', 4.5), dbBand('back', .9, .95, 'metal', '#a9abab', 4.5),
      dbMan(.084, 'back', '#f1f1ee', .9, 2.05),
      { kind: 'garage-door', face: 'back', u: .253, w: 3.3, h: 3.0, colour: '#2a2a2a', panels: [1, 1],
        wallAt: [652.74, 2504.76], openDepth: 6 },
      dbLight(.242, 3.6, 'back'), dbVent(.499, 6.35, 'back', .5, .6),
      dbBand('right', .93, .975, 'metal', '#a9abab', 4.5), dbDrain(.985, 'right')],
  }],
]);

// ---- Brunswick Street (south)

// South Brunswick Street, from the 1867 position (280 beside it).
dbSurvey('Brunswick Street', [807.31, 2930.79], [
  // White ribbed-steel garage under a low white steel gable roof (the scan
  // reads a hip), with charcoal corner, rake and eave trim; the south wall
  // and east gable end are blank (1867, 280).
  [96246093, [1867, 280], {
    kind: 'garage',
    style: dbSteel('#eceeec', '#e6e8e6', '#3e4143'),
    fit: { ...dbBase(.05, '#a9a59c'), blankFaces: dbAll, outlineWalls: false, parts: [
      { c: [775.4, 2917.9], w: 9.6, d: 4.3, angle: 1.54, ridgeDir: 1.54, type: 'gable', eave: 2.5, ridge: 3.1, datum: 232.104 }] },
  }],
]);

// ---- Cowgill Street

// Cowgill Street, from the 1462 position (its pano sits some metres south of the index point).
dbSurvey('Cowgill Street', [-99.92, 3334.58], [
  // White lap-sided outbuilding on white skirting under a dark grey shingle
  // gable roof with a black stovepipe; its east gable end has one grey
  // panelled-over window, the south wall a window (an AC unit in it, not
  // drawn), a second
  // window and a small high light (1462, 1458; the render's garage door is
  // not there).
  [823004030, [1462, 1458], {
    style: { wall: 'siding', wallColour: '#e8e9e5', roofColour: '#55595d', trim: '#f0f0ec' },
    fit: { ...dbBase(.25, '#e2e3df'), blankFaces: dbAll },
    add: [
      { kind: 'window', u: .575, w: .95, y: 1.5, h: .9, face: 'front', frame: '#d9dad6', boarded: '#b5b8b8' },
      dbWin(.29, .6, 1.15, 1.0, 'left'),
      dbWin(.536, .62, 1.45, .8, 'left'), dbWin(.69, .42, 2.0, .3, 'left'),
      { kind: 'chimney', pos: [-120.4, 3323.4], datum: 229.81, height: 4.6, w: .16, d: .16, material: 'metal', colour: '#2e2f31' },
      { ...dbWin(.12, .8, 1.35, .8, 'right'), shutters: '#3a3f44' }, door(.3, '#eeeeea', .5, 'right'), dbWin(.46, .6, 1.3, .9, 'right'), dbWin(.72, 1.6, 1.0, 1.1, 'right'), porch(.58, .97, 1.5, 'shed', 3, { face: 'right', colour: '#f0f0ec', roofColour: '#e4e5e2', roofRise: .3, deckColour: '#b3b0a8' })],
  }],
]);

// ---- Conn Street

// Conn Street, from the 695 position.
dbSurvey('Conn Street', [541.47, 2629.23], [
  // White lap-sided shed under a low galvanised-steel gable roof (a blue tarp
  // and old shingles on its south end), one small window near the south end
  // of the east wall, no doors on the street sides (695).
  [401903065, [695], {
    style: { wall: 'siding', wallColour: '#eeefec', roofColour: '#a9b1b4', trim: '#f2f2ee', roofMaterial: 'metal', metalPanelWidth: .6 },
    fit: { ...dbBase(.06, '#a5a197'), blankFaces: dbAll },
    add: [dbWin(.26, .6, 1.05, .9, 'front')],
  }],
]);

// Conn Street at Violet, from the 1960 position (1961 beside it).
dbSurvey('Conn Street', [545.59, 2686.35], [
  // Dark brown ribbed-steel garage with white corner, rake and eave trim
  // under a white steel roof; its east gable end has one smooth white
  // overhead door over a concrete apron (1960, 1961).
  [936761720, [1960, 1961], {
    style: dbSteel('#514b45', '#e8e9e6', '#f2f2ee'),
    fit: { ...dbBase(.06, '#a7a399'), blankFaces: dbAll },
    add: [dbOverhead(.485, 2.75, 2.15, 'front', '#f1f1ed', { panels: [1, 4], panel: 'flush' })],
  }],
]);

// ---- Storey Lane

// Storey Lane, from the 884 position.
dbSurvey('Storey Lane', [854.74, 2750.53], [
  // Green ribbed-steel annex with white corner and eave trim under a white
  // steel gable roof, standing before the big green steel hall (884).
  [710943453, [884], {
    style: dbSteel('#43704f', '#e6e8e6', '#f0f0ec'),
    fit: { ...dbBase(.06, '#a7a399'), blankFaces: dbAll },
  }],
]);

// ---- Samuel Street (south)

// Samuel Street, from the 1475 position (1542 beside it).
dbSurvey('Samuel Street', [-199.6, 3420.89], [
  // White ribbed-steel hall under a white steel gable roof with a vent pipe:
  // the long north wall is blank but for a downspout and gas meter at its
  // west end; the west gable end has a white overhead door (1475, 1542).
  [1060487875, [1475, 1542], {
    kind: 'industrial',
    style: dbSteel('#eceeec', '#eceeec', '#f4f4f2'),
    fit: { ...dbBase(.06, '#a7a399'), blankFaces: dbAll, noSign: true },
    add: [dbOverhead(.55, 3.0, 2.6, 'front', '#eff0ee', { panels: [1, 12] }), dbDrain(.985, 'left')],
  }],
]);

// Samuel Street south of Calhoun, from the 1570 position (1576 beside it).
dbSurvey('Samuel Street', [-201.74, 3201.45], [
  // Pale tan lap-sided two-car garage under a brown shingle hip roof, white
  // trim; two smooth white overhead doors and a lamp at the south corner of
  // its east front (1570, 1576).
  [320825353, [1570, 1576], {
    style: { wall: 'siding', wallColour: '#d8ccb3', roofColour: '#7b6a5c', trim: '#f2f2ee' },
    fit: { ...dbBase(.1, '#a39f96'), blankFaces: dbAll, parts: sections(1.5431, 226.73, [-231.4, 3197.86, 8.49, 8.49, 2.55, 3.75, 'gable', 'd']) },
    add: [dbOverhead(.235, 2.55, 2.05, 'front', '#f3f3ef', { panel: 'flush' }), dbOverhead(.575, 2.55, 2.05, 'front', '#f3f3ef', { panel: 'flush' }),
      dbLight(.035, 1.9)],
  }],
]);

// ---- 2nd Street

// 2nd Street at Locust, from the 241 position.
dbSurvey('2nd Street', [386.48, 2240.05], [
  // One-storey red-brick shop under a flat roof with a light coping: its
  // south wall has three dark-framed windows, a dark door between two small
  // lamps; the gable-roofed east bay is charcoal ribbed steel with a white
  // overhead door near its east end (241).
  [754789694, [241], {
    kind: 'industrial',
    style: { wall: 'brick', wallColour: '#a3503e', roofColour: '#8f8d88', trim: '#cfccc4', roofMaterial: 'membrane' },
    fit: { ...dbBase(.1, '#8d8a84'), blankFaces: dbAll, noSign: true },
    add: [
      ...[[.103, 1.2], [.25, 1.2], [.554, 1.4]].map(([u, w]) => dbWin(u, w, 1.15, 1.15, 'right', '#3a3a38', [1, 1])),
      dbMan(.4, 'right', '#33302c', .95, 2.05), dbLight(.376, 2.0, 'right'), dbLight(.43, 2.0, 'right'),
      dbBand('right', .767, 1, 'metal', '#3c3e41', 6, -.4),
      dbOverhead(.951, 2.4, 2.4, 'right', '#efefeb'),
      dbBand('back', .25, 1, 'metal', '#3c3e41', 6, -.4)],
  }],
]);

// 2nd Street east of Slack, from the 2106 position.
dbSurvey('2nd Street', [558.15, 2237.94], [
  // A row of small shops under one low roof with a brown fascia: from the
  // east, a grey ribbed-steel gable block (a window and a white door), then
  // red vertical boards with a white six-lite door, white vertical siding,
  // weathered barn-wood with a half-glazed white door, lamp and mailbox, and
  // white siding with a brown-framed window (2106). West of that the street
  // front is not seen and is kept as white siding.
  [65481096, [2106], {
    kind: 'industrial',
    style: dbSteel('#a3a5a3', '#c9ccca', '#f2f2ee'),
    // The scan's flat 20 m east block is drawn as the 10 m grey gable block the
    // photo shows and a low hip over the shops between it and the measured hip.
    fit: { ...dbBase(.1, '#a39f96'), blankFaces: dbAll, noSign: true, parts: [
      { c: [577.85, 2263.1], w: 30, d: 10.1, angle: 3.137, ridgeDir: 3.137, type: 'gable', eave: 3.0, ridge: 4.6, datum: 237.048 },
      { c: [567.85, 2263.1], w: 30, d: 9.95, angle: 3.137, ridgeDir: 3.137, type: 'hip', eave: 2.9, ridge: 3.9, datum: 237.048,
        fasciaColour: '#6e3b34' },
      { c: [549.9, 2253.7], w: 26, d: 11, angle: 1.566, ridgeDir: 1.566, type: 'hip', eave: 2.9, ridge: 4.2, datum: 237.048,
        fasciaColour: '#6e3b34' }] },
    add: [
      dbWin(.06, .6, .9, 1.25, 'front'), { ...dbMan(.098, 'front', '#f2f2ee', .85, 2.0), plain: false, glazedPanel: { sill: 1.0, tint: .35 } },
      { ...dbBand('front', .22, .315, 'wood', '#9b3a32', 2.6), vertical: true },
      { ...dbMan(.27, 'front', '#f2f2ee', .85, 2.0), plain: false, glazedPanel: { sill: 1.05, tint: .35 } },
      { ...dbBand('front', .315, .38, 'siding', '#eeefec', 2.6), vertical: true },
      { ...dbBand('front', .38, .457, 'wood', '#8a7d6c', 2.6), vertical: true },
      { ...dbMan(.416, 'front', '#f0f0ec', .9, 2.0), plain: false, glazedPanel: { sill: .95, tint: .35 } },
      dbLight(.403, 1.85), { kind: 'wall-trim', face: 'front', from: [.43, 1.15], to: [.437, 1.15], w: .2, colour: '#2b2b2b' },
      dbBand('front', .457, 1, 'siding', '#eeefec', 2.6),
      { ...dbWin(.485, 1.2, .95, 1.2, 'front', '#6e3b34'), style: 'picture' }],
  }],
]);

// ---- US 36 Business

// US 36 Business at the south edge of town, from the 1532 position.
dbSurvey('US 36 Business Road', [-128.95, 3802.9], [
  // Two-storey office: the upper floor is dark brown brick (1528 across the
  // lot and 1534 from the drive show it nearly chocolate; 1533 catches only
  // its east corner; round three) with three
  // tall dark-framed windows over a dark fascia band; the recessed ground
  // floor is a dark-framed glass curtain wall over tan kick panels with a
  // glass door and one brick bay, dark steel posts along the front, a flat
  // roof with a dark coping (1532). The recess is drawn flush.
  [797308535, [1532, 1528, 1534], {
    kind: 'commercial',
    style: { wall: 'brick', wallColour: '#5a4034', roofColour: '#5d5a57', trim: '#2f2d2c', roofMaterial: 'membrane' },
    fit: { ...dbBase(.1, '#8d8a84'), blankFaces: dbAll, noSign: true },
    add: [
      { ...dbWin(.165, 2.6, 3.8, 2.9, 'front', '#2b2b2b', [2, 1]), style: 'picture' },
      { ...dbWin(.55, 1.2, 3.9, 3.0, 'front', '#2b2b2b'), style: 'picture' },
      { ...dbWin(.91, 2.8, 4.0, 3.0, 'front', '#2b2b2b', [2, 1]), style: 'picture' },
      dbBand('front', .02, .98, 'metal', '#3b3735', 3.35, 2.85),
      dbBand('front', .06, .23, 'stucco', '#c9b98a', .45, -.2), dbBand('front', .385, .92, 'stucco', '#c9b98a', .45, -.2),
      { ...dbWin(.145, 4.4, .45, 2.3, 'front', '#2b2b2b', [5, 1]), style: 'picture' },
      { ...dbWin(.42, 1.8, .45, 2.3, 'front', '#2b2b2b', [2, 1]), style: 'picture' },
      { kind: 'door', u: .47, w: 1.0, h: 2.3, face: 'front', colour: '#2b2b2b', glass: true },
      ...[.555, .692, .83].map(u => ({ ...dbWin(u, 3.85, .45, 2.3, 'front', '#2b2b2b', [4, 1]), style: 'picture' })),
      ...[.012, .29, .63, .97].map(u => ({ kind: 'wall-trim', face: 'front', from: [u, -.1], to: [u, 2.85], w: .2, colour: '#2a2a2a' }))],
  }],
]);

// ---- More of Conn Street and 2nd and 3rd Streets

// Conn Street, from the 693 position (looking east).
dbSurvey('Conn Street', [541.47, 2629.23], [
  // White ribbed-steel shed under a white steel gable roof with white trim:
  // its west wall has one white steel door near the north end (693).
  [919353796, [693], {
    style: dbSteel('#eef0ee', '#e9ebea', '#f2f2ee'),
    fit: { ...dbBase(.05, '#a7a399'), blankFaces: dbAll },
    add: [dbMan(.14, 'front', '#f1f1ee', .9, 2.05)],
  }],
]);

// 2nd Street at Locust, from the 1349 position.
dbSurvey('2nd Street', [252.26, 2246.2], [
  // Bright blue-painted bar under a dark grey shingle gable roof with white
  // trim; a white door in the west wall behind the fenced patio (1349; the
  // patio fence, shade sails and the north awning are not drawn).
  [1020800267, [1349], {
    style: { wall: 'siding', wallColour: '#3552a3', roofColour: '#5c5b58', trim: '#eeeeea' },
    fit: { ...dbBase(.1, '#8f8b84'), blankFaces: dbAll },
    add: [dbMan(.29, 'right', '#f1f1ee', .95, 2.0)],
  }],
]);

// 3rd Street east of Slack, from the 3061 position.
dbSurvey('3rd Street', [625.58, 2145.68], [
  // Pale sage board-and-batten steel building over a grey ribbed wainscot
  // under a tan steel gable roof: one white six-light window with white
  // shutters in the south wall; a weathered board fence by its west end (3061).
  [749155693, [3061], {
    style: dbSteel('#c1c6ba', '#cdbf9c', '#e9e9e3', .5),
    fit: { ...dbBase(.06, '#a7a399'), blankFaces: dbAll },
    add: [
      dbBand('front', 0, 1, 'metal', '#a9aca4', .7),
      { ...dbWin(.413, 1.05, .95, .8, 'front', '#f2f2ee', [3, 2]), shutters: '#eeeeea' }],
  }],
]);

// ---- North Washington Street

// North Washington at Curtis, from the 2078 position (2026 and 2025 south of it).
dbSurvey('North Washington Street', [199.46, 2795.12], [
  // Old fuel canopy: a flat white canopy with a deep fascia, a dark strip along its top
  // edge, on six dark grey columns over the empty pump islands (2078, 2026, 2025).
  // The red stripe along the fascia's foot is not drawn.
  [430583175, [2078, 2026, 2025], {
    style: { roofColour: '#efefec', wallColour: '#efefec', trim: '#ecece8', roofMaterial: 'metal' },
    cover: { coverThickness: .95, coverPostWidth: .34, coverPostColour: '#3d434b', coverCapColour: '#454b54', coverPosts: [
      [173.79, 2784.93], [173.63, 2787.92], [180.78, 2785.30], [180.62, 2788.30], [187.77, 2785.68], [187.61, 2788.68]] },
  }],
]);

export const dec20bSouthIds = [...dbHomes.keys()];

// Tree returns that the photos show as walls, eaves or open gravel:
// [x, z, height, radius, kind] as recorded.
export const DEC20B_SOUTH_TREE_RETURNS = [
  [642.5, 2505.5, 6.3238, 2, 0], [649.5, 2505.5, 5.9911, 2, 0], [654.5, 2505.5, 7.5888, 2.5, 0], // 598932499 south gable end (840)
  [168.5, 2789.5, 5.9691, 2.5, 0], [181.5, 2789.5, 6.2434, 4, 0], [188.5, 2788.5, 5.1931, 4, 0], // 430583175 canopy (2078)
];

export const dec20bSouthPass = {
  name: 'South Chillicothe (round two): 2nd, 3rd, Slack, Jackson, Church, Conn, Brunswick, Madison, Samuel, Cowgill, US 36',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const spec = dbHomes.get(b.id);
    if (!spec) return b;
    const { kind, cover, ...survey } = spec;
    const fitted = dbApplyStreetFit(b, { amend: dbPlain, ...survey });
    if (fitted === b) return b;
    // None of these carries the south-workshops bay model; a stray flag is dropped all the same.
    // `cover` sets an open canopy's fascia depth and columns.
    const { workshop, ...rest } = fitted;
    return { ...rest, ...(kind ? { kind } : {}), ...cover };
  },
  finish(course) {
    if (!course?.buildings?.some(b => dbHomes.get(b.id)?.streetReference === b.fit?.streetReference)) return;
    const excluded = course.photoTreeExclusions ?? [];
    if (excluded.includes(DEC20B_SOUTH_TREE_RETURNS[0])) return;
    course.photoTreeExclusions = [...excluded, ...DEC20B_SOUTH_TREE_RETURNS];
  },
};
