// Calhoun, Polk, Montgomery, Missouri Avenue, Broadway, Woodward, Dickinson
// and Fair: the houses no earlier pass fitted, matched to Chillicothe Street
// References (May-June 2026; 2621-2626 are July 2023). The first listed view of
// each house is its principal photo, compared against a render from the same
// pano. Measured outlines, roof parts and front bearings are kept; a roof is
// only replaced (fit.parts, built from the measured part where there is one)
// where the photo plainly shows another shape or ridge direction.
// u runs from the viewer's left while facing each wall: 'front' is the
// measured front, 'left' and 'right' are the walls on the viewer's left and
// right while facing it.
//
// Not fitted (houses only; skipped where the photos do not show the house clearly):
//   751        - its only view (67) is from 2008 and the house is privacy-blurred.
//   799501468  - behind 507764481 (already fitted) in 181; no other view reaches it.
//   73896519   - only the July 2023 views (2513, 2514) show a derelict two-storey, absent
//                from the 2026 view 2507, and that wall disagrees with the measured eave.
//   1018580715 - a detached tan garage with a carport (2520), not a house.
//   580910100  - a brown-roofed outbuilding (2572).
//   311094684  - 1117 shows an open lot and a garage-like white building.
//   423268321, 249774141 - street trees cover most of the walls in 2568/2573 and 2571/2574.
//   158079810  - a bush hides all but the corner of a glazed porch in 729.
//   592415322, 253592445, 545932439 - not visible or hidden by trees.
//   2467027576 - behind 2269649895 in 368/370.
//   820994131, 274137520, 288353898, 729597331 - too distant or tree-covered in 518/521, 59 and 218.
//   936154917, 274932141, 835286048, 309056374, 400008718, 728192797,
//   823004174 - garages.
import { frontage as cmFrontage, applyStreetFit as cmApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, triple, door as kitDoor } from './photo-kit.js';

const { white: cmWhite, sash: cmSash, door: cmDoor, lamp: cmLamp, drain: cmDrain, porch: cmPorch,
  picture: cmPicture, garage: cmGarage, bed: cmBed, bush: cmBush, row: cmRow, siding: cmSiding } = cmFrontage;

const cmPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const cmWalk = (path, w = 1.0) => cmPave(path, path.map(() => w));
const cmDrive = (path, width, material = 'concrete') => cmPave(path, path.map(() => width), material);
const cmLights = (face, us, w = .85, y = .9, h = 1.2, shutters = null) => us.map(u => cmSash(u, w, shutters, y, h, face));
const cmGableLight = (u, w, y, h, face = 'front', panes) => ({ ...cmSash(u, w, null, y, h, face), gable: true, ...(panes ? { panes } : {}) });
const cmVent = (u, y, face = 'front', w = .42, h = .46) => ({ kind: 'gable-vent', face, u, y, w, h, colour: cmWhite });
const cmStack = (u, colour = '#8c4a3a', at = 'ridge') => ({ kind: 'chimney', at, u, colour, material: 'brick' });
// floor is an absolute elevation where the photo shows the entry raised above the measured grade.
const cmBase = (material, colour, height, floor) => ({ ...(floor ? { floor } : {}), foundation: { height, material, colour } });
const cmHouse = (wall, roof, trim = cmWhite, extra = {}) => ({ ...cmSiding(wall, roof, trim), ...extra });
const cmMetal = (wall, roof, trim = cmWhite, extra = {}) => ({ ...cmHouse(wall, roof, trim, extra), roofMaterial: 'metal', metalPanelWidth: .42 });
// A measured roof part with the shape and ridge the photos show; centre, size and datum stay measured.
const cmReroof = (part, type, ridgeDir = part.ridgeDir, eave = part.eave, ridge = part.ridge) =>
  ({ ...part, type, ridgeDir, eave, ridge, continuous: true });
// A roof part over part of a footprint, centre and size in metres, angle the heading of w.
const cmPart = (c, w, d, angle, type, ridgeDir, eave, ridge, datum) =>
  ({ c, w, d, angle, type, ridgeDir, eave, ridge, datum, continuous: true });

const cmHomes = new Map();
function cmSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) cmHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// ------------------------------------------------------------ Polk, 2612-2626

// From the 2616-2620 position, looking south across Polk (u = 0 at the east end).
cmSurvey('Polk Street', [532.4, 1342.3], [
  // Light blue foursquare: dark hip roof with deep eaves and a hipped dormer
  // with two small lights; two upper sashes on the front. Full-width porch on
  // three square white columns with black iron railings, white lattice skirt
  // and centre-right steps with black iron rails; glazed entry pair on the
  // left, door at the right end. Brick chimney behind the ridge.
  [221374907, [2617, 2619, 2613], {
    style: cmHouse('#a7b5c7', '#55585b', cmWhite, { form: 'two-storey', storeys: 2 }),
    fit: { ...cmBase('concrete', '#c9c6bd', .9, 239.6),
      parts: sections(-1.583, 239.6, [540.98, 1363, 7.6, 9.6, 6.25, 8.4, 'hip', 'd']) },
    add: [cmSash(.27, .95, null, 3.55, 1.35), cmSash(.75, .95, null, 3.55, 1.35),
      cmPicture(.3, 1.6, .75, 1.6), cmDoor(.73, cmWhite, .5), cmLamp(.63),
      cmPorch(0, .84, 2.5, 'shed', 3, { railing: true, balusterColour: '#262626', stepAt: .66, stepRails: true,
        stepRailColour: '#262626', postWidth: .42, roofRise: .85, colour: cmWhite, postColour: cmWhite,
        roofColour: '#55585b', deckColour: '#a9a59c', skirt: 'lattice', skirtColour: '#efefe9', hipped: true, eave: 2.75, datum: 239.6 }),
      
      cmStack(.5, '#87473a'), cmDrain(.02), cmDrain(.98),
      ...cmLights('right', [.12, .4, .72], .85, 3.55, 1.3), ...cmLights('right', [.45, .75], .7, 1.1, .9),
      { kind: 'dormer', face: 'front', pos: [540.94, 1359.8], style: 'hip', w: 2.8, wallHeight: .8, windowPanes: [2, 1], windowWidth: 1.5, windowHeight: .65, rise: .55 },
      ...cmLights('left', [.27, .55, .86], .8, 3.9, 1.35), ...cmLights('left', [.4, .84], .9, 1.0, 1.45)],
    planting: [cmBush(.9, .9, .8, '#4e6b34', .7)],
    entryWalk: cmWalk([[537.4, 1354.4], [537.4, 1350.6], [537.4, 1347.4]]),
    outline: [[544.84, 1367.76], [537.24, 1367.85], [537.12, 1358.25], [544.72, 1358.16]],
  }],
  // Navy bungalow, front gable with a triple sash under the peak. Porch
  // across the gable front under its own low gable, on three dark red brick
  // piers with a white rail and pierced brick skirt; brick-walled steps at
  // the west end. Exterior brick chimney where the recessed east wing meets
  // the gable; single sash in the wing.
  [593591317, [2617, 2619], {
    style: cmHouse('#2c3a56', '#6a6b6a', cmWhite, { ridge: 'toward-street', roof: 'gable' }),
    fit: cmBase('brick', '#7a3b2e', .8, 240.0),
    add: [cmSash(.12, .7, null, .95, 1.25), { ...cmGableLight(.6, 1.7, 3.1, 1.15), panes: [3, 2] },
      cmSash(.42, 1.1, null, .85, 1.35), cmDoor(.7, cmWhite, .5), cmSash(.88, .8, null, .9, 1.3),
      cmPorch(.3, .99, 2.3, 'gable', 3, { railing: [0, .62], stepAt: .84, postWidth: .5, roofRise: .8,
        colour: cmWhite, postColour: '#7d3b2f', roofColour: '#6a6b6a', deckColour: '#8a8680',
        skirt: 'lattice', skirtColour: '#6f3a2d', postTrim: false }),
      { kind: 'chimney', at: 'left-end', u: .87, w: .62, d: .5, datum: 239.2, height: 6.6, material: 'brick', colour: '#7d3b2f', capColour: '#9e9a92' },
      cmDrain(.27), cmDrain(.99),
      ...cmLights('left', [.55, .8], .8, .95, 1.25), ...cmLights('right', [.2, .45, .7], .8, .95, 1.25)],
    planting: [cmBush(.97, 1.2, 1.0, '#3f5a34', .9)],
    entryWalk: cmWalk([[524.6, 1354.6], [524.9, 1350.6], [525.3, 1347.4]]),
  }],
]);

// From the 2614 position, looking north-west (u = 0 at the west end).
cmSurvey('Polk Street', [562.8, 1342.3], [
  // Cream bungalow with a terracotta-red shingle roof, gable to the street:
  // paired sashes under the peak, full porch on tapered piers over stone
  // bases with the steps at the east end, brick chimney on the ridge.
  // Four sashes along the east wall; a shallow bay on the west side.
  [168723810, [2614, 2616, 2620, 2615], {
    style: { ...cmHouse('#ebe2cc', '#9a5444'), roofColour: '#a3705c' },
    fit: { ...cmBase('stone', '#8f877a', .6, 240.7),
      parts: sections(1.5582, 240.7, [548.51, 1319.92, 8.8, 10, 3.2, 6.15, 'gable', 'd'], [548.43, 1313.72, 8.4, 2.8, 2.3, 3]) },
    add: [{ ...cmGableLight(.5, 1.4, 3.05, 1.0), panes: [2, 2] },
      cmSash(.2, 1.2, null, .85, 1.35), cmDoor(.55, cmWhite, .5), cmSash(.8, .85, null, .9, 1.3),
      cmPorch(.02, .98, 2.4, 'shed', 3, { railing: false, stepAt: .86, postWidth: .26, roofRise: .95,
        colour: cmWhite, postColour: '#ebe2cc', roofColour: '#a8664f', deckColour: '#a49e93',
        postBase: { colour: '#8f877a', material: 'stone', width: .5, height: .8, toGrade: true }, hipped: true, eave: 2.4, datum: 240.7 }),
      cmStack(.5, '#8a4637'), cmDrain(.01), cmDrain(.99),
      ...cmLights('right', [.2, .4, .6, .78], .82, .9, 1.25),
      { ...cmSash(.45, 1.7, null, .85, 1.2, 'left'), style: 'bay' }, ...cmLights('left', [.2, .75], .8, .9, 1.2),
      { kind: 'dormer', face: 'right', pos: [551.3, 1319.08], style: 'shed', w: 3.0, wallHeight: .8, panes: [3, 1], windowWidth: 1.7, windowHeight: .45 }],
    planting: [cmBush(.3, 1.1, .8, '#5b3a3a', .7), cmBush(.7, 1.0, .8, '#4c6a33', .7)],
    entryWalk: cmWalk([[550.0, 1329.5], [550.0, 1335.0], [550.2, 1339.6]]),
    outline: [[544.01, 1312.37], [552.81, 1312.26], [552.97, 1324.86], [544.17, 1324.97]],
  }],
]);

// From the 2623-2626 position at Trenton Street.
cmSurvey('Polk Street', [497.4, 1340.8], [
  // Pale blue lap-sided bungalow on the Trenton corner, side gable with the
  // gable end to Trenton (two shuttered sashes below, two in the gable), a
  // white-painted chimney on the ridge, dark brown shutters and base. The
  // Polk side carries a shuttered pair, a shuttered triple and the gabled
  // entry porch with brown gable boards, square white columns, white rails
  // and centre steps.
  [409891570, [2623, 2622, 2621], {
    style: cmHouse('#e1e5e6', '#5e6062'),
    fit: { ...cmBase('concrete', '#5b3e33', .5, 241.0), parts: sections(3.1262, 241, [508.54, 1320.7, 10.1, 11.5, 3.2, 6.5, 'gable', 'd'], [505.58, 1316.29, 6, 5.3, 3.3, 5.4]) },
    add: [...cmLights('front', [.3, .7], .75, .95, 1.3, '#4b3329'),
      cmGableLight(.38, .6, 3.4, .95), cmGableLight(.62, .6, 3.4, .95),
      { ...triple(.19, 2.6, .75, 1.45, 'right'), shutters: '#4b3329' },
      cmDoor(.47, cmWhite, .5, 'right'), { ...triple(.68, 2.2, .75, 1.45, 'right'), shutters: '#4b3329' },
      { ...cmPorch(.41, .99, 2.2, 'gable', 3, { railing: true, stepAt: .45, stepRails: true, postWidth: .26,
        roofRise: 1.5, roofTieIn: 2.4, colour: cmWhite, postColour: cmWhite, roofColour: '#5e6062', deckColour: '#6f4a3a',
        gableColour: '#5b3e33', postBase: { colour: cmWhite, material: 'siding', width: .4, height: .7 } }), face: 'right' },
      cmStack(.55, '#e6e4de'), cmDrain(.02), cmDrain(.98), cmDrain(.5, 'right'),
      ...cmLights('left', [.3, .65], .8, .95, 1.25, '#4b3329')],
    planting: [cmBed(.3, 2.4, .5, 3, '#b8a24a', .4)],
    outline: [[514.32, 1315.66], [514.47, 1325.46], [502.87, 1325.64], [503.18, 1313.43], [508.18, 1313.45], [508.12, 1315.75]],
  }],
  // White 1.5-storey with a red-brown shingle roof, the gable to Polk: paired
  // sashes under the peak and a lower cross-gabled porch on dark posts with a
  // dark-stained deck, black rails and centre steps. Shed dormer on the
  // Trenton slope, chimney behind the ridge.
  [74339259, [2625, 2626], {
    style: cmHouse('#eeeee9', '#7a3b31'),
    fit: { ...cmBase('block', '#8f8a80', .9, 240.9),
      parts: [cmPart([486.3, 1362.3], 15.8, 8.6, 3.123, 'gable', 3.123, 3.7, 7.6, 239.865),
        cmPart([480.6, 1361.1], 5.3, 3.1, 3.123, 'hip', 3.123, 2.9, 3.8, 239.865)] },
    add: [{ ...cmGableLight(.37, 1.25, 3.3, 1.05, 'right'), panes: [2, 2] },
      cmSash(.15, .9, null, .9, 1.3, 'right'), cmDoor(.37, cmWhite, .45, 'right'), cmSash(.58, .9, null, .9, 1.3, 'right'),
      { ...cmPorch(.05, .68, 1.9, 'gable', 3, { railing: true, stepAt: .58, stepRails: true, stepRailColour: '#2a2420',
        postWidth: .14, roofRise: 1.1, roofTieIn: .8, colour: '#2a2420', postColour: '#2f2622', roofColour: '#7a3b31',
        deckColour: '#3a2c26', skirtColour: '#3a2c26', gableColour: '#eeeee9', soffit: true }), face: 'right' },
      { kind: 'dormer', face: 'front', pos: [488.2, 1366.2], style: 'shed', w: 4.5, wallHeight: 1.3, windowPanes: [2, 1], roofColour: '#7a3b31' },
      { ...cmSash(.12, 1.2, null, .9, 1.3), panes: [2, 2] }, cmSash(.55, .85, null, .9, 1.3),
      cmStack(.45, '#b7aea2'), cmDrain(.02, 'right'), cmDrain(.98, 'right'),
      ...cmLights('left', [.3, .6], .8, .95, 1.25)],
    planting: [cmBed(.5, 4, .6, 3, '#7a4b3a', .45)],
    driveway: cmDrive([[492.5, 1368.5], [496.5, 1368.5], [500.5, 1368.5]], 3.2, 'gravel'),
  }],
]);

// From the 2610 position, looking north-west (u = 0 at the west end).
cmSurvey('Polk Street', [643.1, 1341.7], [
  // Long cream ranch with a brown shingle roof and maroon shutters: small
  // front-gabled entry porch on red-brown posts, open carport bay at the
  // east end under the main roof.
  [666705107, [2610, 2612, 2609], {
    style: cmHouse('#e6dfc2', '#7a6352', cmWhite, { form: 'ranch', storeys: 1 }),
    fit: cmBase('concrete', '#a39d90', .3),
    add: [cmSash(.08, .9, '#5e2c27', .9, 1.2), cmSash(.24, .9, '#5e2c27', .9, 1.2),
      cmDoor(.43, '#2a2522', .45), cmLamp(.39),
      cmPorch(.37, .5, 1.6, 'gable', 2, { railing: [.5, 1], postWidth: .14, roofRise: .7, colour: '#8a4b38',
        postColour: '#8a4b38', roofColour: '#7a6352', deckColour: '#8a4b38', gableColour: '#e6dfc2', gableFill: true }),
      cmSash(.55, .85, '#5e2c27', .9, 1.2), cmSash(.68, .85, '#5e2c27', .9, 1.2),
      cmGarage(.89, 3.3, '#3a3634', 'front', 5.0),
      cmDrain(.01), cmDrain(.78), ...cmLights('left', [.35, .65], .85, .9, 1.2, '#2e2e2e')],
    planting: [cmBush(.33, 1.0, .8, '#4c6a33', .6), cmBush(.47, 1.2, .9, '#3f5a2c', .7), cmBed(.6, 3, .6, 4, '#d06a7a', .45)],
    driveway: cmDrive([[644.6, 1326.0], [644.6, 1331.0], [644.6, 1337.0]], 3.4),
  }],
]);

// ------------------------------------------------------- Polk and Broadway

// From the 2716-2722 position, looking north across Polk (u = 0 at the west end).
cmSurvey('Polk Street', [892.1, 1339.0], [
  // White 1.5-storey: a steep two-storey front gable on the east half with a
  // roofed box bay below and one sash and a vent above; the main roof behind
  // the west half carries a gabled dormer with two sashes over a porch on
  // turned posts with a wood rail and centre steps. One-storey hipped wing at
  // the west end; shed side porch at the east end. Rubble stone foundation.
  [404797611, [2716, 2722, 2569], {
    style: cmHouse('#f1f1ec', '#a39d92'),
    fit: { ...cmBase('stone', '#8d8478', .55, 245.3),
      parts: sections(1.5452, 245.3, [891.74, 1314.61, 3.9, 8.4, 4.5, 6.6], [894.97, 1315.93, 6.5, 5.8, 4.5, 7.4], [896.05, 1318.8, 4.5, 4.8, 5, 6.5, 'gable', 'd'], [888.1, 1315.01, 3.4, 7.6, 2.9, 4.3, 'shed', 'd', { eaves: [2.9, 4.3] }]) },
    add: [cmPorch(.29, .62, 2.3, 'shed', 3, { railing: [0, .55], stepAt: .7, postWidth: .16, postShape: 'round', eave: 2.95, datum: 245.3, roofRise: .8,
        colour: '#6d5a48', postColour: cmWhite, roofColour: '#a39d92', deckColour: '#7d6a58' }),
      cmPorch(0, .75, 2.1, 'shed', 6, { face: 'right', railing: true, stepAt: .35, postWidth: .14, eave: 2.9, datum: 245.3, roofRise: .8, colour: '#6d5a48',
        postColour: '#6d5a48', roofColour: '#a39d92', deckColour: '#7d6a58' }),
      cmSash(.37, .85, null, .85, 1.35), cmDoor(.5, cmWhite, .45), cmLamp(.44), { ...cmSash(.81, 2.0, null, .7, 1.5), style: 'bay' }, cmSash(.81, 1.4, null, 3.4, 1.1), cmVent(.81, 5.5),
      { kind: 'dormer', face: 'front', pos: [892.35, 1318.55], style: 'gable', w: 1.9, wallHeight: 1.05, windowPanes: [2, 2], windowWidth: 1.35, windowHeight: .8, rise: .95 },
      cmSash(.15, .85, null, .85, 1.35, 'right'), cmDoor(.4, cmWhite, .45, 'right'), cmSash(.28, .85, null, .85, 1.35, 'right'), { ...cmSash(.43, 1.5, null, 4.0, 1.1, 'right'), panes: [2, 2] }],
    planting: [cmBush(.27, .9, .7, '#4f6d36', .6), ...cmRow([.62, .74], .6, .7, '#4a6631', .5)],
    entryWalk: cmWalk([[892.4, 1323.2], [892.4, 1328.5], [892.4, 1334.5]]),
    outline: [[886.3, 1311.25], [889.7, 1311.16], [889.68, 1310.56], [893.48, 1310.47], [893.55, 1313.07], [898.15, 1312.95], [898.36, 1321.15], [893.96, 1321.26], [893.89, 1318.66], [886.49, 1318.85]],
  }],
]);

// From the 2564 position at Broadway, looking south-east (front u = 0 at the east end).
cmSurvey('Polk Street', [926.3, 1338.8], [
  // Beige vinyl house with grey-brown shingles and black shutters. The
  // projecting north gable has a vent and a door off a small wood deck; its
  // west wall has a shuttered triple window with an air-conditioner. The
  // recessed north wall has a glazed door behind a railed deck with steps;
  // two shuttered sashes along the Broadway side.
  [1018454096, [2564, 2560, 2713], {
    style: cmHouse('#cbbfae', '#7a675b', cmWhite, { form: 'ranch', storeys: 1 }),
    fit: cmBase('concrete', '#a8a294', .3),
    add: [cmDoor(.13, cmWhite, .5), cmLamp(.05), cmVent(.27, 2.95),
      cmPorch(.0, .32, 1.8, 'none', 0, { railing: true, stepAt: .6, colour: '#8a7864', deckColour: '#8a7864' }),
      cmDoor(.9, cmWhite, .5), cmLamp(.83),
      cmPorch(.66, .99, 1.8, 'none', 0, { railing: true, stepAt: .4, colour: '#8a7864', deckColour: '#8a7864' }),
      { ...cmSash(.17, 1.6, '#2b2b2b', .9, 1.15, 'right'), panes: [3, 2] },
      cmSash(.47, .85, '#2b2b2b', .9, 1.15, 'right'), cmSash(.7, .85, '#2b2b2b', .9, 1.15, 'right'),
      cmSash(.9, .85, '#2b2b2b', .9, 1.15, 'right'), cmDrain(.56), cmDrain(.35, 'right'),
      ...cmLights('left', [.3, .6], .85, .9, 1.15, '#2b2b2b')],
    planting: [cmBush(.3, .8, .7, '#4c6a33', .55), ...cmRow([.45, .55], .8, .7, '#4c6a33', .55)],
  }],
]);

// From the 2489 position, looking north-east (u = 0 at the west end).
cmSurvey('Polk Street', [817.0, 1340.2], [
  // White lap-sided house under a charcoal standing-seam roof: a gabled
  // wing to Polk on the west with one wide low sash, and the south slope of
  // the side-gabled body coming down over a porch on black iron posts and
  // rails to the east, with a small shed dormer above it.
  [841527944, [2489, 2493, 2496], {
    style: cmMetal('#eeeee9', '#3d4043'),
    fit: { ...cmBase('block', '#a8a59c', .45),
      parts: [cmPart([822.6, 1316.15], 10.8, 16.7, Math.PI / 2, 'gable', Math.PI / 2, 2.5, 6.3, 244.058),
        cmPart([820.25, 1320.3], 8.4, 6.1, 0, 'gable', 0, 3.1, 6.3, 244.058),
        cmPart([829.5, 1314.2], 4.4, 2.8, 0, 'gable', Math.PI / 2, 2.4, 3.6, 244.058)] },
    add: [cmSash(.2, 1.35, null, 1.25, .65), cmVent(.23, 4.4),
      cmPorch(.56, .815, 1.4, 'shed', 3, { railing: [.0, .55], postWidth: .08, roofRise: .3, colour: '#262626',
        postColour: '#262626', roofColour: '#3d4043', deckColour: '#9c988f' }),
      cmDoor(.74, cmWhite, .45), cmSash(.62, .85, null, .9, 1.25),
      { kind: 'dormer', face: 'front', pos: [825.6, 1319.6], style: 'shed', w: 1.8, wallHeight: .95, windowPanes: [2, 1] },
      cmDrain(.01), cmDrain(.54),
      ...cmLights('left', [.55, .8], .75, .95, 1.2), ...cmLights('right', [.25, .4], .8, .9, 1.2)],
    planting: [cmBush(.55, 2.2, 1.7, '#3f5a2c', 1.1)],
    entryWalk: cmWalk([[826.5, 1325.8], [826.5, 1329.5], [826.5, 1333.6]]),
  }],
]);

// From the 2542 position, looking north-east across Broadway (u = 0 at the west end).
cmSurvey('Broadway Street', [932.8, 1544.3], [
  // Tan lap-sided house under a brown standing-seam roof: gable end to
  // Broadway over a porch that wraps from the Broadway side onto the south
  // front, on square tan columns with dark wood rails; a cross gable on the
  // front with three sashes.
  [614297, [2542], {
    style: cmMetal('#b5a48c', '#7d7468', '#ece6d8'),
    fit: { ...cmBase('concrete', '#9f988b', .5),
      parts: [cmReroof({ c: [951.6, 1528.8], w: 19.1, d: 8.5, angle: 1.565, ridgeDir: 1.565, eave: 4.2, ridge: 5.7, datum: 239.17 }, 'gable', 1.565, 3.4, 6.2),
        cmPart([956.2, 1528.85], 8.4, 5.6, 0, 'gable', 0, 3.4, 6.0, 239.17)] },
    add: [cmSash(.12, .85, null, .9, 1.25), cmDoor(.28, cmWhite, .45), cmSash(.42, .85, null, .9, 1.25),
      cmPorch(.0, .5, 2.3, 'shed', 3, { railing: true, railPattern: 'horizontal', stepAt: .55, postWidth: .26, roofRise: .35,
        colour: '#5a4636', postColour: '#bfa98c', roofColour: '#7d7468', deckColour: '#8f8577' }),
      { ...cmPorch(.0, 1.0, 2.3, 'shed', 2, { railing: [0, .7], railPattern: 'horizontal', postWidth: .26, roofRise: .35, colour: '#5a4636',
        postColour: '#bfa98c', roofColour: '#7d7468', deckColour: '#8f8577' }), face: 'left' },
      ...cmLights('front', [.6, .7, .8], .8, .9, 1.3), cmVent(.5, 4.6, 'left'),
      cmSash(.5, .85, null, .9, 1.25, 'left'), cmSash(.5, .85, null, .9, 1.25, 'right'),
      cmDrain(.01), cmDrain(.99)],
    planting: [cmBush(.55, 1.4, 1.0, '#4c6a33', .8), cmBed(.3, 2, .5, 3, '#c8c8c0', .4)],
  }],
]);

// From the 2544 position, looking north-east across Broadway (u = 0 at the north end).
cmSurvey('Broadway Street', [925.9, 1515.5], [
  // White lap-sided cottage with a dark shingle roof: storm-doored entry and
  // a paired sash on the Broadway end, and a glazed sun porch with a ribbon of
  // sashes over a white lattice skirt across the south end.
  [347591014, [2544, 2542, 2546], {
    style: cmHouse('#efefea', '#63656a'),
    fit: { ...cmBase('concrete', '#e8e8e2', .45), parts: sections(3.1212, 240.66, [952.15, 1483.18, 6.4, 9.6, 3.1, 5.3, 'gable', 'd', { eaves: [3.9, 3.15], ridgeAt: [951.93, 1482.48] }], [952.57, 1489.32, 6.3, 8.6, 2.2, 3.15, 'shed', 'd', { eaves: [3.15, 2.25] }], [946.12, 1484.45, 8.9, 4.9, 3.2, 5.3], [943.49, 1484.01, 2.4, 2.15, 2.7, 4.2, 'gable', 'd', { continuous: true }]), roofOutline: [[956.88, 1479.88], [957.14, 1492.38], [948.34, 1492.56], [948.26, 1488.86], [943.76, 1488.95], [943.69, 1485.45], [942.19, 1485.48], [942.13, 1482.58], [943.63, 1482.55], [943.58, 1480.05], [948.48, 1479.95], [948.48, 1480.05]] },
    add: [cmDoor(.304, cmWhite, .5), cmSash(.1, .8, null, .9, 1.25), { ...cmSash(.55, 1.3, null, .9, 1.2), panes: [2, 2] },
      ...cmLights('front', [.8, .92], .7, 1.0, .9),
      ...cmLights('right', [.46, .54, .62, .7, .78, .86, .94], .62, 1.0, .95),
      cmSash(.2, .8, null, .9, 1.15, 'right'), ...cmLights('left', [.3, .77], .8, .9, 1.15), cmDrain(.01)],
    planting: [cmBush(.2, .8, .9, '#3f5a2c', .55), cmBush(.3, .8, .9, '#3f5a2c', .55)],
    outline: [[956.59, 1480.19], [956.83, 1492.09], [948.63, 1492.25], [948.56, 1488.56], [944.06, 1488.65], [943.99, 1485.15], [942.49, 1485.18], [942.44, 1482.88], [943.94, 1482.85], [943.89, 1480.35], [948.09, 1480.26], [948.09, 1480.36]],
  }],
]);

// From the 2548 position, looking south-west down Broadway (u = 0 at the south end).
cmSurvey('Broadway Street', [925.2, 1454.5], [
  // Weathered two-storey frame house, the paint peeling to grey, under dark
  // shingles: the two-storey block shows its gable end to the north with
  // two sashes on each floor; a one-storey wing faces Broadway with a gabled
  // porch on white posts, and a small shed-roofed back porch sits at the
  // west end of the north wall.
  [646869463, [2548, 2545], {
    style: cmHouse('#d4d3cd', '#4c4a47', '#e2e1dc', { form: 'two-storey', storeys: 2 }),
    fit: { ...cmBase('stone', '#7f786e', .4),
      parts: [cmPart([902.35, 1484.65], 9.9, 8.3, .022, 'gable', .022, 4.6, 8.2, 241.409),
        cmPart([909.55, 1484.7], 6.1, 9.9, 1.593, 'gable', 1.593, 2.9, 4.9, 241.409)] },
    add: [cmPorch(.08, .92, 2.0, 'gable', 4, { railing: false, roofRise: 1.0, postWidth: .14, colour: '#e2e1dc',
        postColour: '#e2e1dc', roofColour: '#4c4a47', deckColour: '#8b867d' }),
      cmDoor(.55, '#7c4a3a', .45), cmSash(.25, .8, null, .9, 1.3), cmSash(.8, .8, null, .9, 1.3),
      ...cmLights('right', [.62, .84], .78, 2.85, 1.15), ...cmLights('right', [.2, .62, .84], .8, .9, 1.3),
      { ...cmPorch(.88, .99, 1.6, 'shed', 2, { postWidth: .12, roofRise: .3, colour: '#e2e1dc', roofColour: '#4c4a47' }), face: 'right' },
      ...cmLights('left', [.18, .42], .8, 2.85, 1.15), ...cmLights('left', [.18, .42, .8], .8, .9, 1.3)],
    planting: [cmBush(.1, 1.4, 1.1, '#3f5a2c', .9)],
  }],
]);

// ------------------------------------------------------ Montgomery, 368-370

// From the 368-370 position on Montgomery Street at Chicago Avenue.
cmSurvey('Montgomery Street', [1436.2, 1590.8], [
  // White vinyl cottage facing north: a steep gable with a louvred vent on
  // the west half, a lower hipped wing to the east with one sash, and a
  // corner porch at the west end under a low hip on one white post. Grey
  // block foundation, shrubs along the gable front.
  [2291427727, [368], {
    style: cmHouse('#eff0ee', '#a39889'),
    fit: { ...cmBase('block', '#a3a097', .45),
      parts: sections(-1.5915, 237.15, [1441.08, 1605.45, 4.9, 9.1, 2.5, 5.1, 'gable', 'd'], [1446.33, 1605.44, 7, 8.9, 2.4, 4.7, 'hip']), roofOutline: [[1449.92, 1609.82], [1438.72, 1610.05], [1438.54, 1600.95], [1449.73, 1600.72]] },
    add: [cmSash(.15, .8, null, .9, 1.5), { ...cmVent(.8, 3.5, 'front', .45, .4), shape: 'rect' }, kitDoor(.5, '#a8392e', .45, 'right'), cmSash(.22, .85, null, .85, 1.35, 'right'), cmSash(.76, .85, null, .85, 1.35, 'right'), cmPorch(.06, .95, 3, 'gable', 3, { face: 'right', postWidth: .22, gableSiding: true, eave: 2.4, datum: 237.15, roofRise: 1.5, colour: cmWhite, postColour: cmWhite, roofColour: '#a39889', deckColour: '#b9b6ad', postBase: { colour: '#4a3d3a', material: 'brick', width: .45, height: .9, toGrade: true } }), cmDrain(.01), ...cmLights('left', [.35, .7], .8, .95, 1.2)],
    planting: cmRow([.58, .66, .74, .82, .9], .8, .6, '#4c6a33', .5),
    outline: [[1449.72, 1609.62], [1438.82, 1609.85], [1438.64, 1601.15], [1449.54, 1601.12]],
  }],
  // White cottage facing south: a steep front gable with a roofed box bay
  // window, a low wing with a paired sash on the west, and the long slope of
  // a lean-to on the east with a dark-framed sash, a slider and an AC unit.
  [2269649895, [370], {
    style: cmHouse('#f0f1ee', '#8f8f8c'),
    fit: { ...cmBase('block', '#a6a49c', .4),
      parts: [cmPart([1439.55, 1572.5], 12.4, 3.9, 0, 'gable', 0, 2.7, 5.0),
        { ...cmPart([1444.45, 1574.3], 8.6, 5.9, 0, 'shed', 0, 3.3, 3.3, 235.6), eaves: [3.3, 2.4] },
        { ...cmPart([1443.2, 1568.15], 3.7, 3.4, 0, 'shed', 0, 3.3, 3.3, 235.6), eaves: [3.3, 2.78] },
        cmPart([1436.4, 1572.5], 12.3, 2.4, 0, 'hip', 0, 2.5, 3.4)] },
    add: [{ ...cmSash(.08, 1.3, null, .85, 1.1), panes: [2, 2] },
      { ...cmSash(.36, 1.9, null, .7, 1.35), style: 'bay' }, cmVent(.34, 3.6, 'front', .35, .35),
      cmSash(.6, .75, null, .95, 1.0), { ...cmSash(.8, 1.0, null, 1.0, .75), panes: [2, 1] },
      cmDrain(.5), ...cmLights('left', [.4, .75], .8, .9, 1.1), ...cmLights('right', [.3, .6], .8, .9, 1.1)],
    planting: [cmBush(.1, .7, .7, '#4c6a33', .5)],
  }],
]);

// ------------------------------------------------- Calhoun at Kennedy, 218-221

// From the 218-221 position on Calhoun Street.
cmSurvey('Calhoun Street', [-252.4, 1550.3], [
  // Charcoal board-and-batten Cape Cod: two gabled dormers with single
  // sashes, a shuttered pair and a shuttered triple with rust-stained wood
  // shutters, a recessed entry on a cedar post with a wood rail, and a
  // one-car garage with a white glazed door under a lower side gable.
  [225482298, [218], {
    style: cmHouse('#4e5155', '#80786e', cmWhite, { wall: 'wood', form: 'one-and-half', storeys: 1.5 }),
    fit: { ...cmBase('block', '#a7a399', .35),
      parts: sections(-1.4786, 238.03, [-238.63, 1525.9, 14.25, 9.01, 3.06, 5.71]) },
    add: [{ ...cmSash(.2, 1.35, '#7a4a32', .85, 1.15), panes: [2, 2] },
      { ...cmSash(.53, 2.0, '#7a4a32', .85, 1.15), panes: [3, 2] },
      { kind: 'dormer', face: 'front', pos: [-241.85, 1529.1], style: 'gable', w: 1.4, wallHeight: 1.15, windowPanes: [1, 2] },
      { kind: 'dormer', face: 'front', pos: [-238.3, 1529.5], style: 'gable', w: 1.4, wallHeight: 1.15, windowPanes: [1, 2] },
      cmDoor(.77, cmWhite, .4),
      cmPorch(.68, .8, .9, 'shed', 1, { railing: [.5, 1], postAt: .95, postWidth: .16, roofRise: .25, colour: '#a0674a',
        postColour: '#a0674a', roofColour: '#80786e', deckColour: '#a39f95' }),
      cmGarage(.91, 2.5, cmWhite), cmDrain(.02), cmDrain(.66),
      ...cmLights('left', [.3, .7], .75, .95, 1.1), ...cmLights('right', [.4], .75, .95, 1.1)],
    planting: [cmBush(.66, .7, .7, '#4c6a33', .5)],
    driveway: cmDrive([[-233.0, 1533.0], [-233.6, 1540.0], [-234.0, 1546.0]], 3.2),
  }],
  // Pale almond lap siding (taupe only in shade: 219 shows the sunlit side): a
  // steep gable to the west whose slopes are almost wholly taken up by long
  // shed dormers front and back, so only the west end shows the steep rakes.
  // Paired sashes on both floors, a pent roof across the front, and a corner
  // porch on ledgestone piers with white columns, white rails and steps.
  // The mapped outline lies too far west and too near the street; both photos agree on this one.
  [421772027, [219, 220, 221], {
    poly: [[-232.8, 1573.55], [-232.6, 1563.95], [-241.05, 1563.74], [-241.29, 1573.34]],
    style: cmHouse('#dfd9cd', '#6e655d', cmWhite, { form: 'two-storey', storeys: 2 }),
    fit: { ...cmBase('concrete', '#8e877c', .35), wallEaves: 'split', parts: [
      { ...cmPart([-236.95, 1568.65], 8.45, 9.6, 1.596, 'gable', 1.596, 6.6, 8.6, 236.4), heading: 'compass', stepWalls: true, wallBase: 239.15 },
      { ...cmPart([-236.95, 1568.65], 8.45, 10.7, 1.596, 'gable', 1.596, 2.9, 8.65, 236.4), heading: 'compass' }] },
    add: [...[[.19, -234.2], [.285, -235.05], [.755, -239.0], [.85, -239.8]].map(([u, x]) => ({ ...cmSash(u, .72, null, 3.95, 1.5), wallAt: [x, u < .5 ? 1563.4 : 1564.4] })),
      ...[.19, .285].map(u => cmSash(u, .72, null, .65, 1.6)), cmDoor(.72, cmWhite, .4),
      { kind: 'awning', roofColour: '#6e655d', trim: cmWhite,
        poly: [[-232.65, 1563.95], [-236.4, 1563.85], [-236.4, 1563.15], [-232.65, 1563.25]],
        plane: { origin: [-234.6, 1563.9], elevation: 239.75, gradient: [0, .42] } },
      cmPorch(.44, 1.0, .9, 'shed', 2, { railing: true, stepAt: .22, stepRails: true, postWidth: .26,
        roofRise: .35, colour: cmWhite, postColour: cmWhite, roofColour: '#6e655d', deckColour: '#9b958b',
        postBase: { colour: '#a39a88', material: 'stone', width: .55, height: 1.0, toGrade: true } }),
      { kind: 'cladding', face: 'right', u0: .02, u1: .28, y0: .1, y1: 2.35, material: 'siding', colour: '#90877a' }, cmSash(.15, 1.1, null, .75, 1.45, 'right'),
      { ...cmSash(.48, 1.4, null, .8, 1.5, 'right'), panes: [2, 2] }, { ...cmSash(.82, 1.3, null, 1.7, .65, 'right'), panes: [2, 1] },
      cmGableLight(.375, .75, 3.75, 1.4, 'right'), cmGableLight(.565, .7, 3.95, 1.15, 'right'), cmVent(.5, 6.1, 'right'),
      cmGableLight(.4, .8, 3.65, 1.4, 'left'), cmGableLight(.6, .8, 3.65, 1.4, 'left'),
      ...cmLights('left', [.3, .7], .8, .8, 1.5), cmDrain(.01), cmDrain(.68)],
    planting: [...cmRow([.48, .58, .68, .78], .9, .6, '#3f6a34', .6), cmBush(.1, 1.6, 1.1, '#3f5a2c', .8)],
    entryWalk: cmWalk([[-239.5, 1560.2], [-240.5, 1557.0], [-241.5, 1554.6]]),
  }],
]);

// From the 178 position on Polk Street, looking east (u = 0 at the north end).
cmSurvey('Polk Street', [-238.9, 1352.3], [
  // White bungalow with a grey hip roof: a broad low cross gable over a
  // paired sash, a red brick chimney up the front wall, and a front-gabled
  // porch on brick piers with a wood rail and lattice skirt at the south
  // end; brick foundation, wood deck with steps on the north side.
  [505626483, [178, 181], {
    style: cmHouse('#f0f0ec', '#6b6a68'),
    fit: { ...cmBase('brick', '#8a4535', .5),
      parts: [cmReroof({ c: [-213.7, 1333.9], w: 16.9, d: 9.4, angle: 3.108, ridgeDir: 3.108, eave: 3.8, ridge: 6.2, datum: 239.412 }, 'hip', 3.108, 3.4, 5.9),
        cmPart([-216.1, 1332.8], 5.0, 4.2, 1.537, 'gable', 1.537, 3.4, 5.6, 239.412)] },
    add: [{ ...cmSash(.37, 1.35, null, .85, 1.25), panes: [2, 2] }, cmSash(.52, .75, null, .9, 1.2),
      cmVent(.42, 4.8, 'front', .4, .4), cmSash(.67, .75, null, .9, 1.2),
      { kind: 'chimney', at: 'front', u: .586, w: .95, d: .6, datum: 239.412, height: 6.6, material: 'brick', colour: '#94493a', capColour: '#9e9a92' },
      cmDoor(.785, cmWhite, .5), { ...cmSash(.9, 1.2, null, .85, 1.25), panes: [2, 2] },
      cmPorch(.72, .995, 2.2, 'gable', 3, { railing: true, postWidth: .45, roofRise: 1.3, colour: '#5b4636',
        postColour: '#8f4636', roofColour: '#6b6a68', deckColour: '#7a6553', skirt: 'lattice', skirtColour: '#6b5040',
        gableColour: '#f0f0ec', gableFill: true, stepAt: .5, postBase: { colour: '#8f4636', material: 'brick', width: .5, height: 1.0, toGrade: true } }),
      { ...cmPorch(.6, .98, 1.8, 'none', 0, { railing: true, stepAt: .5, colour: '#7a6553', deckColour: '#7a6553' }), face: 'left' },
      cmDrain(.13), cmDrain(.99), ...cmLights('left', [.3], .8, .9, 1.2), ...cmLights('right', [.3, .65], .8, .9, 1.2)],
    planting: [cmBush(.45, 1.0, .8, '#4c6a33', .5)],
  }],
]);

// ----------------------------------------------------- Missouri Avenue, 282-284

// From the 282-284 position on Missouri Avenue (u = 0 at the north end of the
// west row, at the south end of the east row).
cmSurvey('Missouri Avenue', [1315.0, 1536.2], [
  // White single-wide with a green band under the eave: glazed door over a
  // red step, a sash with green shutters, and a lattice-walled porch under
  // its own green gable at the south end; white skirting.
  [1029898011, [282], {
    style: cmHouse('#e4e5e1', '#6f7468', cmWhite, { form: 'mobile' }),
    fit: cmBase('siding', '#e9e9e4', .55),
    add: [cmDoor(.26, cmWhite, .45), { ...cmPorch(.225, .295, .9, 'none', 0, { deckColour: '#8a3a30' }) },
      cmSash(.4, .8, '#3f6a3a', .95, 1.0), cmSash(.08, .8, null, .95, 1.0),
      { kind: 'cladding', u0: 0, u1: .53, material: 'siding', colour: '#4f6b45', y0: 2.15, y1: 2.45 },
      cmPorch(.53, .985, 2.6, 'gable', 4, { railing: true, railPattern: 'lattice', postWidth: .14, roofRise: .8,
        colour: '#f2f2ee', postColour: '#f2f2ee', roofColour: '#4f6b45', deckColour: '#b8b5ad',
        skirt: 'lattice', skirtColour: '#f2f2ee', gableColour: '#f2f2ee' }),
      cmDrain(.01), ...cmLights('left', [.5], .8, .95, 1.0), ...cmLights('right', [.5], .8, .95, 1.0)],
    planting: [cmBush(.31, .8, .7, '#4c6a33', .55)],
  }],
  // Long, narrow low house under a light brown metal roof: pale grey panel
  // siding and a white door on the north half, a darker grey bump-out, then
  // a recessed porch under a small front gable with a round vent at the
  // south end; dark-framed sash under a vent in the north gable end.
  [557707799, [282, 283], {
    style: cmMetal('#c8cbc9', '#a8957a', '#e9e9e6'),
    fit: cmBase('concrete', '#4a4a47', .35),
    add: [cmDoor(.125, cmWhite, .45), cmPorch(.09, .16, 1.0, 'none', 0, { deckColour: '#9b978e' }),
      { kind: 'cladding', u0: .49, u1: 1, material: 'siding', colour: '#868b89', y0: -.08, y1: 2.55 },
      cmPorch(.755, .995, 1.6, 'gable', 3, { railing: [.3, 1], postWidth: .14, roofRise: .9, colour: '#2f2f2f',
        postColour: '#2f2f2f', roofColour: '#a8957a', deckColour: '#8e8a82', gableColour: '#868b89', gableFill: true, vent: true }),
      cmDoor(.79, cmWhite, .45), cmSash(.875, .8, null, 1.0, .9),
      cmSash(.3, .9, '#2f3a33', .9, 1.0, 'left'), cmVent(.3, 2.95, 'left', .4, .36), cmDrain(.48),
      ...cmLights('right', [.5], .8, .9, 1.0)],
  }],
  // Greige ranch: one-car garage with a glazed white door at the south end,
  // a gabled entry porch on white posts with white rails (the measured
  // bump-out), a storm door, then a paired sash and a single sash with white
  // shutters; positions follow 283 as well, since 284 is foreshortened.
  [577651107, [284, 283], {
    style: cmHouse('#a9a393', '#8a7d70', cmWhite, { form: 'ranch', storeys: 1 }),
    fit: cmBase('concrete', '#a7a398', .3),
    add: [cmGarage(.11, 2.6, cmWhite), cmDoor(.53, cmWhite, .45),
      cmPorch(.415, .635, 1.4, 'gable', 3, { railing: [0, .7], postWidth: .16, roofRise: 1.0, colour: cmWhite,
        postColour: cmWhite, roofColour: '#8a7d70', deckColour: '#a9a59c', stepAt: .85, gableColour: '#a9a393', gableFill: true }),
      { ...cmSash(.72, 1.35, '#f2f2ee', .9, 1.15), panes: [2, 2] }, cmSash(.85, .85, '#f2f2ee', .9, 1.15),
      cmSash(.3, .85, '#f2f2ee', .9, 1.15),
      cmDrain(.165), cmDrain(.998), ...cmLights('right', [.4, .7], .8, .9, 1.15)],
    planting: cmRow([.68, .74, .8, .86, .92], .7, .5, '#3f5a2c', .5),
    driveway: cmDrive([[1300.0, 1573.5], [1306.0, 1573.5], [1311.5, 1573.5]], 3.4),
  }],
  // Pole-barn style house: grey-green vertical metal siding over a dark
  // brown wainscot, white trim, light grey metal roof, two sashes facing
  // Missouri Avenue.
  [664685552, [284], {
    style: cmMetal('#737a79', '#b5b6b3', '#eeeeea', { wall: 'metal' }),
    fit: cmBase('concrete', '#3f3a35', .15),
    add: [cmSash(.3, .75, null, .95, 1.0), cmSash(.58, .75, null, .95, 1.0),
      { kind: 'cladding', u0: 0, u1: 1, material: 'metal', colour: '#393a3c', y0: -.08, y1: .82 },
      { kind: 'cladding', u0: 0, u1: 1, material: 'metal', colour: '#393a3c', y0: -.08, y1: .82, face: 'right' },
      { kind: 'cladding', u0: 0, u1: 1, material: 'metal', colour: '#393a3c', y0: -.08, y1: .82, face: 'left' },
      cmDrain(.02), cmDrain(.98), ...cmLights('right', [.5], .75, .95, 1.0)],
  }],
  // White double-wide set end-on to the street: the gable end carries a
  // large arched sash between dark grey shutters and two wall lamps; a
  // lattice-skirted deck with a long ramp runs along the south side past a
  // shuttered sash.
  [1021383294, [284, 283], {
    style: cmHouse('#e7e9e7', '#8a8d8e', cmWhite, { form: 'mobile' }),
    fit: cmBase('siding', '#e2e3e0', .55),
    add: [{ ...cmSash(.7, 1.3, '#5a5d61', .75, 1.5), style: 'arched', panes: [2, 3] }, cmLamp(.52), cmLamp(.91),
      cmSash(.6, .8, null, .95, 1.0, 'left'), cmSash(.82, .8, '#6e6a66', .95, 1.0, 'left'),
      { ...cmPorch(.53, .7, 1.6, 'none', 0, { railing: true, skirt: 'lattice', skirtColour: '#f0f0ec', colour: '#f0f0ec',
        deckColour: '#b3aca0', ramp: { side: 'right', length: 4.0, width: 1.1, deckColour: '#b3aca0' } }), face: 'left' },
      ...cmLights('right', [.3, .6], .8, .95, 1.0)],
  }],
]);

// --------------------------------------------- Missouri Avenue and Montgomery

// From the 729-731 position on Missouri Avenue, looking west (u = 0 at the south end).
cmSurvey('Missouri Avenue', [1316.0, 1663.2], [
  // Weathered white board-sided cottage under a steep dark grey shingle
  // roof: a dark-boarded lean-to at the south end, a brick mailbox pier, a
  // small sash, a white door and a dark sash; the north half is behind a
  // street tree.
  [369583623, [731], {
    style: cmHouse('#e9e8e2', '#4f5153', '#f2f2ee'),
    fit: cmBase('concrete', '#9b978e', .3),
    add: [{ kind: 'cladding', u0: 0, u1: .1, material: 'wood', colour: '#3c3a38', y0: -.08, y1: 2.3 },
      cmSash(.46, .6, null, 1.1, .75), cmDoor(.61, cmWhite, .5), cmSash(.77, .7, null, 1.0, .95),
      cmPorch(.57, .66, .9, 'none', 0, { deckColour: '#9b978e' }), cmDrain(.12),
      ...cmLights('left', [.4, .7], .75, 1.0, 1.0), ...cmLights('right', [.4, .7], .75, 1.0, 1.0)],
    planting: [cmBush(.85, 1.2, 1.0, '#3f5a2c', .8)],
  }],
]);

// From the 520 position on Montgomery Street, looking west (u = 0 at the east end).
cmSurvey('Montgomery Street', [1216.8, 1592.7], [
  // Red-sided house with white trim and a grey roof, the gable end to
  // Montgomery with a paired sash; a white porch on posts with a low roof
  // and white rail along the front of the east side.
  [453268777, [520], {
    style: cmHouse('#9b3c35', '#6f6e6c'),
    fit: { ...cmBase('concrete', '#a19c92', .35), parts: sections(1.5629, 240.42, [1186.51, 1608.4, 14.47, 9.71, 2.98, 4.51]) },
    add: [{ ...cmSash(.5, 1.4, null, .9, 1.2), panes: [2, 2] }, cmSash(.2, .8, null, .9, 1.2), cmSash(.8, .8, null, .9, 1.2),
      { ...cmPorch(.5, .98, 1.8, 'shed', 3, { railing: true, postWidth: .14, roofRise: .3, colour: cmWhite,
        postColour: cmWhite, roofColour: '#6f6e6c', deckColour: '#a19c92' }), face: 'left' },
      cmDoor(.72, cmWhite, .45, 'left'), cmSash(.3, .85, null, .9, 1.2, 'left'),
      ...cmLights('right', [.3, .65], .85, .9, 1.2), cmDrain(.01), cmDrain(.99)],
  }],
  // Mapped as a garage, but a white single-wide mobile home with maroon trim
  // bands and a low pale roof: white sashes and a white door at the west
  // half, then sashes between maroon shutters, a storm door and a white
  // lattice deck at the east end, on grey skirting (521, December 21).
  [979181677, [521], {
    from: 'garage', kind: 'house',
    style: cmHouse('#eeeeea', '#c4c6c3', '#8c3b36', { form: 'mobile', storeys: 1 }),
    fit: cmBase('block', '#8d8b86', .35),
    add: [cmSash(.05, .9, null, .9, 1.0), cmSash(.14, .9, null, .9, 1.0), cmSash(.47, .8, null, 1.0, .7),
      cmDoor(.545, cmWhite, .35), cmSash(.645, 1.0, '#8c3b36', .9, 1.0), cmSash(.8, 1.0, '#8c3b36', .9, 1.0),
      cmDoor(.9, '#d9d9d4', .35),
      cmPorch(.84, 1, 1.6, 'none', 0, { skirt: 'lattice', skirtColour: cmWhite, deckColour: '#b3afa6' }),
      { kind: 'cladding', u0: 0, u1: 1, material: 'siding', colour: '#8c3b36', y0: 2.42, y1: 2.7 },
      { kind: 'cladding', u0: 0, u1: 1, material: 'siding', colour: '#8c3b36', y0: -.08, y1: .12 }],
  }],
]);

// ----------------------------------------------------------- Dickinson, 59-60

// From the 59-60 position on Dickinson Street, looking west (u = 0 at the south end).
cmSurvey('Dickinson Street', [-408.2, 1480.2], [
  // Grey-sided storey-and-a-half with white trim: the steep gable end to
  // Dickinson carries a paired sash with black shutters and a round louvred
  // vent near the peak; the long north side is behind a spruce.
  [759460174, [60, 59], {
    style: cmHouse('#a5aaad', '#80817f', cmWhite, { form: 'one-and-half', storeys: 1.5 }),
    fit: cmBase('concrete', '#a3a199', .4),
    add: [{ ...cmSash(.5, 1.45, '#232325', .9, 1.25), panes: [2, 2] },
      { kind: 'window', style: 'round-louvre', face: 'front', u: .5, y: 4.3, w: .62, h: .62, gable: true },
      ...cmLights('right', [.25, .5, .75], .85, .9, 1.2, '#232325'), ...cmLights('left', [.3, .6], .85, .9, 1.2, '#232325'),
      cmDrain(.02), cmDrain(.98)],
  }],
]);

export const calhounMontgomeryIds = [...cmHomes.keys()];

export function calhounMontgomeryPhotoFit(b) {
  const spec = cmHomes.get(b?.id);
  if (!spec || (b.kind !== (spec.from ?? 'house') && b.kind !== spec.kind) || b.style?.source === 'seen' || b.fit?.streetReference) return b;
  // `from`/`kind` re-kind a building the map types wrongly, only from the kind it was mapped with.
  // `poly` replaces an outline the photos contradict.
  const { from, kind, poly, ...survey } = spec;
  const fitted = cmApplyStreetFit(b, survey);
  return fitted === b ? b : { ...fitted, ...(kind ? { kind } : {}), ...(poly ? { poly } : {}) };
}

export const calhounMontgomeryPass = {
  name: 'Calhoun, Polk, Montgomery, Missouri, Broadway and Dickinson',
  fit: calhounMontgomeryPhotoFit,
};
