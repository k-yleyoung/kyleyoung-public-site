// North central Chillicothe: Comstock, 10th, John F Kennedy and Trenton.
// Fitted to Chillicothe Street References 2627-2712 (June 2026); the first
// listed view is the principal one, compared against a render from the same
// position. Measured footprints, roof parts and front bearings are kept.
// u runs from the viewer's left while facing each wall. Where the scanned
// roof form disagrees with the photos, `roofType` re-types the scanned
// sections in fit.parts (the measured eaves, ridges and datum are kept).
import { frontage as ncFrontage, applyStreetFit as ncApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, shut, sash as kitSash, door as kitDoor, porch as kitPorch } from './photo-kit.js';

const { white: ncWhite, sash: ncSash, door: ncDoor, lamp: ncLamp, drain: ncDrain,
  porch: ncPorch, picture: ncPicture, garage: ncGarage, bed: ncBed, bush: ncBush,
  row: ncRow, siding: ncSiding, cladding: ncClad } = ncFrontage;

const ncPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const ncWalk = path => ncPave(path, path.map(() => 1.0));
const ncDrive = (path, width, material = 'concrete') => ncPave(path, path.map(() => width), material);
const ncVent = (u, y, face = 'front', w = .42, h = .46) => ({ kind: 'gable-vent', face, u, y, w, h, colour: ncWhite });
const ncShut = (window, shutters) => ({ ...window, shutters });
const ncHedge = (u, w, h, out, colour = '#4a6630', face = 'front') => ({ kind: 'hedge', face, u, w, h, out, colour });
const ncStack = (pos, datum, height, w = .55, colour = '#8a4a3a') => ({ kind: 'chimney', pos, datum, height, w, d: .5,
  material: 'brick', colour, capColour: '#8f8b84' });
const ncBase = (height, colour = '#9c9990', material = 'concrete') => ({ foundation: { height, material, colour } });
const ncEntryGable = (u0, u1, rise, extra = {}) => ncPorch(u0, u1, .3, 'gable', 0,
  { roofOnly: true, gableSiding: true, roofRise: rise, ...extra });

const ncHomes = new Map();
function ncSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) ncHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// ------------------------------------------------------------------- 10th
// North side fronts south onto 10th (front π, u from the west); south side
// fronts north (u from the east).

// From the 2657 position, 10th at Locust, looking south-east.
ncSurvey('10th Street', [836.5, 1115.4], [
  // Pale greige vinyl house, gable end to 10th with brown shingles and tin
  // stars. Taupe-shuttered pair at the east, a wood deck with railed centre
  // steps and flower boxes across the rest, the white storm door (wreath)
  // between taupe panels, lantern and mailbox; two sashes down the west side.
  [358130656, [2657, 2667], {
    style: ncSiding('#e2dbd2', '#6d5f58'),
    fit: ncBase(.4, '#9e9990'),
    add: [ncShut(ncSash(.195, 1.8, null, 1.0, 1.25), '#7d6e63'), ncLamp(.645),
      ncShut(ncDoor(.79, ncWhite, .5), '#7d6e63'),
      ncPorch(.22, .93, 2.0, 'none', 0, { railing: true, stepAt: .5, stepRails: true, colour: '#8f7a61',
        deckColour: '#8a7458', elevation: .6 }),
      ncDrain(.005), ncDrain(.995), ncSash(.18, .9, null, 1.0, 1.25, 'right'), ncSash(.5, .9, null, 1.0, 1.25, 'right')],
    planting: [ncBush(.985, 1.3, 1.05, '#57303a', 1.0), ncBed(.4, 2.4, .7, 4, '#d24a6a', 2.4)],
  }],
]);

// From the 2662/2664/2665 position, west of Locust.
ncSurvey('10th Street', [866.5, 1116.0], [
  // Cream vinyl hip-roof ranch, brown shingles. Plain sash left of the white
  // storm door (wreath, lantern, mailbox), a black-shuttered sash to the
  // right; a wood deck with railed steps at the east end, the whole front
  // behind a long clipped hedge.
  [417241531, [2662, 2664], {
    style: ncSiding('#e3d8bf', '#6c5d55'),
    fit: ncBase(.45, '#a29d92'),
    add: [ncSash(.21, 1.15, null, .95, 1.3), ncDoor(.44, ncWhite, .55), ncLamp(.52),
      ncShut(ncSash(.755, 1.0, null, .95, 1.3), '#24252a'), ncDrain(.01), ncDrain(.99),
      ncPorch(.5, .995, 2.1, 'none', 0, { railing: true, stepAt: .84, stepRails: true, colour: '#8b7558',
        deckColour: '#8f7c63', elevation: .55 })],
    planting: [ncHedge(.34, 6.0, 1.15, 2.4, '#3e5e2b'), ncBush(.47, 1.0, .6, '#4c6a32', 3.4)],
  }],
  // Lime-green two-storey foursquare: low hipped roof (scanned as a gable)
  // with a squat flue at the peak, white trim, dark basement band. Two
  // upper sashes and a triple window below on the 10th Street wall, no door;
  // three upper and two lower sashes down the shaded west wall (2665).
  [176933146, [2665, 2664], {
    style: { ...ncSiding('#adbd8a', '#767674'), form: 'two-storey' },
    // The mapped outline took in the side porch and sat two metres off the scanned walls.
    outline: [[882.39, 1092.93], [892.29, 1092.8], [892.41, 1102.4], [882.51, 1102.52]],
    fit: { ...ncBase(.5, '#6f6a63'), parts: [
      { c: [887.4, 1097.66], w: 10.9, d: 10.8, angle: 1.558, ridgeDir: 1.558, type: 'hip', eave: 5.95, ridge: 9, datum: 243.1 }] },
    add: [ncSash(.29, .85, null, 3.55, 1.35), ncSash(.74, .85, null, 3.55, 1.35),
      ncSash(.187, .95, null, .95, 1.45), ncSash(.297, .95, null, .95, 1.45), ncSash(.407, .95, null, .95, 1.45),
      ncSash(.74, .8, null, .95, 1.45), ncDrain(.99),
      ncSash(.26, .8, null, 3.55, 1.35, 'left'), ncSash(.48, .8, null, 3.55, 1.35, 'left'), ncSash(.69, .8, null, 3.55, 1.35, 'left'),
      ncSash(.25, .7, null, 1.4, .95, 'left'), ncSash(.69, .8, null, .95, 1.45, 'left'), ncDrain(.01, 'left'),
      ncPorch(.02, .98, 2.6, 'shed', 3, { face: 'right', hipped: true, railing: true, stepAt: .78, roofRise: .5, postWidth: .22, colour: '#e9e7dd',
        roofColour: '#767674', postBase: { width: .45, height: 1.1, material: 'brick', colour: '#8a4a38' } }),
      ncDoor(.22, '#e8e6de', .8, 'right'), ncSash(.62, 1.5, null, .8, 1.4, 'right'),
      ncSash(.27, .85, '#2c2c2e', 3.6, 1.35, 'right'), ncSash(.68, .85, '#2c2c2e', 3.6, 1.35, 'right'),
      ncStack([887.4, 1097.66], 243.1, 9.4, .5, '#5c5853')],
  }],
]);

// From the 2670 position, looking back west along the south side.
ncSurvey('10th Street', [897.2, 1115.0], [
  // Two-storey painted-masonry house, white paint peeling to grey, on a
  // stone base; grey shingle gable roof running east-west. Its 10th Street
  // (north) wall shows one stacked pair of tall segment-headed sashes; the
  // west half of that wall is behind the big walnut.
  [987212592, [2670, 2671], {
    style: { wall: 'brick', wallColour: '#e3e1d6', roofColour: '#77736d', trim: '#ecebe4', form: 'two-storey' },
    fit: { ...ncBase(.5, '#8f8a80', 'stone'), parts: sections(-0.0088, 244.21, [895.42, 1135.18, 6.1, 7.6, 5.5, 7.7, 'gable', 'd'], [894.85, 1139.19, 7.9, 5.8, 3.9, 6.4]) },
    add: [ncSash(.69, .95, null, 3.5, 1.5), { ...ncSash(.69, 1.5, null, .8, 1.75), panes: [2, 2] }, ncDoor(.12, '#5a4a3c', .4), ncSash(.3, .9, null, .8, 1.5),
      ncPorch(.01, .43, 1.9, 'shed', 3, { colour: '#8a7a62', roofColour: '#77736d', roofRise: .7, railing: true, balusterColour: '#8a7a62', deckColour: '#8d8878', stepAt: .15 }),
      ncSash(.2, .9, null, 3.4, 1.4, 'right'), ncSash(.2, .9, null, .8, 1.6, 'right'), ncSash(.62, .9, null, 3.4, 1.4, 'right'), ncSash(.62, .9, null, .8, 1.6, 'right'),
      ncSash(.3, .9, null, 3.4, 1.4, 'back'), ncDrain(.01, 'right'), ncDrain(.99, 'right')],
    outline: [[891.99, 1143.16], [897.79, 1143.11], [897.75, 1138.21], [899.25, 1138.2], [899.19, 1132.1], [891.59, 1132.17], [891.65, 1138.27], [891.95, 1138.26]],
  }],
]);

// From the 2682 position, looking north-west.
ncSurvey('10th Street', [972.4, 1114.5], [
  // Not a house: a weathered two-car garage of white-painted vertical boards
  // (paint peeling to grey) under a grey cedar-shingle gable, its two white
  // panelled doors in the 10th Street gable end and blank side walls.
  [692583241, [2682, 2683], {
    kind: 'garage', from: 'house',
    style: { ...ncSiding('#dcdcd3', '#7a736a', '#e4e3dc'), wall: 'wood' },
    fit: ncBase(.12, '#9b978f'),
    add: [ncGarage(.25, 2.4, '#efefea'), ncGarage(.7, 2.4, '#efefea'), ncDrain(.005)],
  }],
]);

// From the 2680 position, east of Elm.
ncSurvey('10th Street', [972.4, 1114.5], [
  // Long white ranch with a green standing-seam roof and an exterior brick
  // chimney on the west gable. Black-shuttered four-light window, white
  // double entry door under a lantern, two shuttered pairs to the east;
  // clipped hedges and round shrubs along the front.
  [1046662557, [2680, 2687, 2684], {
    style: { ...ncSiding('#eef0ec', '#5f8670'), roofMaterial: 'metal' },
    fit: ncBase(.35, '#a19e96'),
    add: [ncShut(ncSash(.245, 2.7, null, .95, 1.25), '#1e1f22'), ncLamp(.44), ncDoor(.49, ncWhite, .3),
      ncShut(ncSash(.69, 1.25, null, .95, 1.25), '#1e1f22'), ncShut(ncSash(.865, 1.1, null, .95, 1.25), '#1e1f22'),
      ncDrain(.005), ncDrain(.995), { ...ncStack([976.45, 1092.3], 239.91, 5.75, .95, '#8c4b3b'), base: 239.95 }],
    planting: [ncBush(.1, 1.1, 1.0, '#4b6b31', .7), ncHedge(.3, 3.9, .95, .8, '#3d5b2a'),
      ncBush(.7, 1.6, 1.0, '#4e6e34', .8), ncHedge(.875, 3.3, .85, .8, '#3d5b2a')],
  }],
]);

// From the 2687/2689 position, east of Comstock.
ncSurvey('10th Street', [1012.5, 1113.1], [
  // Slate-blue vinyl ranch, grey shingles. Open two-car garage at the west
  // end (its gable end to the west with one window), a white-trimmed pair,
  // the storm door under a small entry gable, then a projecting brick-faced
  // front gable with one wide window.
  // Split-foyer: tan vinyl upper floor over a red-brick lower level, brown
  // shingles. The entry sits in a full-height brick panel (white door with
  // an arched light, concrete stoop); four-light diamond-grille window and
  // half-sunk basement windows to the east. The west half is behind the big
  // maple in every view; the photographed house ends near u .83, so the
  // scanned east end (likely a set-back wing) is left plain.
  [37078184, [2687, 2684, 2685], {
    style: ncSiding('#d9d0b0', '#76574c'),
    fit: { ...ncBase(.12, '#9d988f'), parts: sections(1.5641, 239.12, [1007.42, 1089.95, 15.93, 9.38, 4.82, 5.46]) },
    add: [ncClad(.002, .998, 'brick', '#8b4c3c', 1.3), ncClad(.48, .57, 'brick', '#8b4c3c', 3.0),
      ncDoor(.525, '#ecece7', .95), ncPorch(.48, .57, 1.2, 'none', 0, { elevation: .25, deckColour: '#b4afa6' }),
      ncSash(.41, .75, null, 1.95, 1.1), ncSash(.71, 2.6, null, 1.8, 1.3),
      ncSash(.3, 1.0, null, .35, .65), ncSash(.71, 1.9, null, .35, .65), ncDrain(.84)],
    planting: [ncBush(.7, 1.5, .8, '#4e6b35', .7)],
  }],
  // Across 10th at Comstock (2686, looking south-west under the oaks): small
  // white vinyl ranch, grey shingles, black shutters on every sash, a wood
  // stoop with plain rails near the east end; AC unit by the west pair.
  [33287248, [2686], {
    style: ncSiding('#efefec', '#6b6b6a'),
    fit: { ...ncBase(.3, '#9d998f'), parts: sections(-1.5618, 241.64, [987.98, 1134.41, 9.7, 9.5, 2.6, 4.15, 'hip']) },
    add: [shut(kitSash(.17, .85, null, .85, 1.25, 'left'), '#1c1d20'), shut(kitSash(.44, .9, null, .85, 1.25, 'left'), '#1c1d20'), kitDoor(.6, '#eeeeea', .5, 'left'), kitPorch(.33, .68, 1.2, 'none', 0, { face: 'left', railing: true, stepAt: .85, colour: '#8a7a64', deckColour: '#8d7c66' }), kitSash(.08, .6, null, 1, 1.1), shut(kitSash(.5, .85, null, .95, 1.2), '#1c1d20'), shut(kitSash(.82, .85, null, .95, 1.2), '#1c1d20'), ncDrain(.005), ncDrain(.995)],
  }],
  [935202380, [2689, 2687], {
    style: ncSiding('#5f7488', '#6c6d6e'),
    fit: { ...ncBase(.3, '#9b988f'), parts: sections(1.5616, 238.65, [1028.99, 1090.65, 12, 8.4, 3, 4.75], [1034.71, 1087.9, 8.1, 14, 3, 5.1, 'gable', 'd', { ridgeAt: [1034.86, 1087.7] }], [1036.51, 1093.48, 4.6, 5.6, 2.9, 4.15, 'gable', 'd', { gableMaterial: 'brick', gableColour: '#8d5d4a' }]), roofOutline: [[1028.99, 1080.45], [1029.05, 1086.15], [1022.55, 1086.21], [1022.63, 1095.31], [1033.73, 1095.21], [1033.74, 1096.61], [1039.14, 1096.56], [1038.99, 1080.36]] },
    add: [{ ...ncGarage(.223, 4.9, ncWhite, 'front', 2.4), wallAt: [1027.1, 1094.84] },
      ncSash(.57, 1.65, null, .95, 1.25), ncDoor(.7, ncWhite, .35), ncLamp(.742),
      ncClad(.758, .998, 'brick', '#8d5d4a', 2.95), ncSash(.88, 1.6, null, .95, 1.25),
      ncDrain(.005),  ncSash(.7, 1.1, null, 1.0, 1.0, 'left')],
    planting: [ncBush(.86, 1.4, .9, '#4d6a33', .7)],
    outline: [[1029.3, 1080.75], [1029.35, 1086.45], [1022.95, 1086.51], [1023.03, 1094.91], [1034.93, 1094.8], [1034.94, 1096.2], [1038.74, 1096.16], [1038.6, 1080.66]],
  }],
]);

// ----------------------------------------------------------- Kennedy Ave
// The scanned fronts of these houses face the side streets; their Kennedy
// walls are 'left' (west-facing fronts) or 'right' (east-facing fronts).

// From the 2635/2636 position, west end of Kennedy at Trenton.
ncSurvey('John F Kennedy Avenue', [507.4, 1233.0], [
  // Olive-grey craftsman bungalow, gable end to Kennedy under a taupe metal
  // roof, brick chimney on the ridge. A glazed sun porch with a red-brick
  // base runs across the Kennedy wall, white storm door and brick steps;
  // maroon-shuttered pair in the gable. Paired sashes and a small cross
  // gable down the west side.
  [705312186, [2635, 2636, 2634], {
    style: { ...ncSiding('#7b7a68', '#8a8379', '#e6e2d6'), roofMaterial: 'metal' },
    fit: ncBase(.35, '#7a3b30', 'brick'),
    add: [ncClad(.002, .998, 'brick', '#7b3a2f', .85, -.08), { ...ncClad(.002, .998, 'brick', '#7b3a2f', .85, -.08), face: 'left' },
      ncPicture(.19, 2.9, .95, 1.25, 'left'), ncDoor(.4, ncWhite, .55, 'left'), ncPicture(.67, 3.9, .95, 1.25, 'left'),
      { ...ncShut(ncSash(.55, 1.25, null, 3.3, 1.1, 'left'), '#5e2a2a'), gable: true },
      ncPorch(.33, .47, 1.3, 'none', 0, { face: 'left', railing: true, elevation: .6, colour: '#7b3a2f', deckColour: '#8a4436' }),
      ncSash(.12, 1.1, null, .95, 1.3), ncSash(.33, 1.1, null, .95, 1.3), ncSash(.62, 1.3, null, .95, 1.3),
      ncDrain(.005), ncDrain(.995, 'left'), ncStack([525.43, 1251.2], 241.53, 8.55, .7, '#8c4637')],
  }],
  // Slate-blue vinyl house, gable end to Kennedy with grey shingles, a
  // rectangular louvred vent and a tall white-cased window in the gable. A
  // full-width hip-roofed porch on square white columns and piers with white rails; white door
  // between two sashes, house number 424.
  [293583978, [2635, 2636], {
    style: { ...ncSiding('#6b7891', '#7f7f7b'), form: 'one-and-half' },
    fit: { ...ncBase(.55, '#a3a09a'), parts: sections(3.1352, 241.91, [511.22, 1253.08, 5.1, 8, 4.4, 7, 'gable', 'd'], [511.31, 1251.75, 2.75, 3.2, 4.6, 6.6], [511.31, 1259.28, 7.7, 7.3, 2.9, 5]) },
    add: [ncPorch(.0, 1.0, 2.7, 'shed', 4, { face: 'left', hipped: true, railing: true, stepAt: .5, roofRise: .45, postWidth: .32,
        colour: ncWhite, postColour: ncWhite, roofColour: '#8a8a86', deckColour: '#8f9190', elevation: .55,
        postBase: { colour: ncWhite, material: 'siding', width: .48, height: .75, toGrade: true }, eave: 2.8, datum: 241.91 }),
      ncSash(.2, .9, null, .95, 1.4, 'left'), ncDoor(.5, '#f1efe6', .45, 'left'), ncSash(.79, .9, null, .95, 1.4, 'left'),
      { ...ncVent(.5, 5.2, 'left'), shape: 'rect' },
      ncSash(.2, .9, null, .95, 1.4), ncDrain(.995, 'left'),
      ncSash(.8, .8, null, .95, 1.4),
      { ...ncSash(.2, .8, null, 3.6, 1.2), gable: true }, { ...ncSash(.5, .8, null, 4.5, 1.0, 'left'), gable: true }],
    outline: [[515.0, 1250.6], [515.08, 1262.9], [507.78, 1262.95], [507.74, 1255.55], [507.44, 1255.55], [507.41, 1250.65]],
  }],
]);

// From the 2637 position, Kennedy east of Trenton.
ncSurvey('John F Kennedy Avenue', [537.4, 1232.9], [
  // Cream craftsman bungalow (no. 408), gable end to Kennedy with a louvred
  // vent and a wide sash in the gable; grey shingles (scanned as a hip).
  // Gabled porch on white tapered columns over red-brick piers, wood rails,
  // lattice skirt and a wide flight of wood steps; dark door between
  // green-shuttered windows. The scan's 2.4 m north bump is this porch, so
  // the porch here stands in front of the scanned wall line.
  [442501773, [2637, 2638], {
    roofType: 'gable',
    style: ncSiding('#e6dfbf', '#6f6c66'),
    fit: ncBase(.6, '#8c4a3a', 'brick'),
    add: [ncShut(ncSash(.25, 1.0, null, 1.0, 1.4, 'left'), '#3c4a3d'), ncDoor(.6, '#3a2b28', .55, 'left'),
      ncShut(ncSash(.83, 1.3, null, 1.0, 1.4, 'left'), '#3c4a3d'),
      { ...ncSash(.6, 1.3, null, 3.65, .75, 'left'), gable: true }, ncVent(.6, 4.75, 'left'),
      ncPorch(.345, .99, 2.0, 'gable', 3, { face: 'left', railing: true, stepAt: .3, stepRails: true, roofRise: 1.0,
        postWidth: .26, colour: '#8b7a66', postColour: '#efeee6', roofColour: '#6f6c66', deckColour: '#7a6a58',
        elevation: .85, skirt: 'lattice', skirtColour: '#e9e8e0', gableSiding: true,
        postBase: { colour: '#9a4a38', material: 'brick', width: .5, height: .95, toGrade: true } }),
      ncDrain(.005, 'left'), ncSash(.2, 1.0, null, 1.0, 1.3), ncSash(.45, 1.0, null, 1.0, 1.3)],
  }],
]);

// From the 2640/2642 position, east of North Maple.
ncSurvey('John F Kennedy Avenue', [643.6, 1229.4], [
  // Cream vinyl cottage, gable end to Kennedy (scanned as a hip): one
  // six-over-six sash, the white entry door under a little bracketed gable
  // hood with a mailbox, brick steps with a white rail, a second sash.
  [849448956, [2640, 2642], {
    roofType: 'gable',
    style: ncSiding('#ebe5cf', '#64615c'),
    fit: ncBase(.45, '#a09b90'),
    // The bracketed hood is two surveyed awning planes meeting at a ridge.
    add: [ncSash(.31, .85, null, .95, 1.35, 'left'),
      { kind: 'awning', poly: [[648.37, 1247.25], [649.34, 1247.25], [649.34, 1246.45], [648.37, 1246.45]],
        plane: { origin: [648.37, 1247], elevation: 242.98, gradient: [-.46, 0] }, roofColour: '#64615c', trim: ncWhite },
      { kind: 'awning', poly: [[647.4, 1247.25], [648.37, 1247.25], [648.37, 1246.45], [647.4, 1246.45]],
        plane: { origin: [648.37, 1247], elevation: 242.98, gradient: [.46, 0] }, roofColour: '#64615c', trim: ncWhite },
      ncDoor(.59, ncWhite, .5, 'left'), ncSash(.8, .8, null, .95, 1.35, 'left'), ncVent(.5, 4.35, 'left'),
      ncPorch(.47, .67, 1.0, 'none', 0, { face: 'left', railing: true, elevation: .45, colour: ncWhite, deckColour: '#a39e96' }),
      ncDrain(.01, 'left'), ncDrain(.99, 'left')],
  }],
  // White vinyl ranch along Kennedy, gable roof with dark grey shingles.
  // Single white garage door at the east end, a black-shuttered pair, the
  // dark green door between a wreath and a lantern, a shuttered sash at the
  // west end; shrubs under the windows.
  [805322325, [2640], {
    style: ncSiding('#edefeb', '#53585a'),
    fit: ncBase(.3, '#a3a098'),
    add: [ncGarage(.18, 2.7, '#f1f1ed', 'left'), ncShut(ncSash(.575, 1.5, null, .95, 1.3, 'left'), '#26302c'),
      ncDoor(.73, '#2f4a3e', .3, 'left'), ncLamp(.77, 'left'), ncShut(ncSash(.89, .95, null, .95, 1.3, 'left'), '#26302c'),
      ncDrain(.005, 'left'), ncDrain(.995, 'left')],
    planting: [{ ...ncBush(.4, 1.2, .8, '#4b6630', .6), face: 'left' }, ncHedge(.89, 2.2, .7, .6, '#466330', 'left')],
    driveway: ncDrive([[636.85, 1247.2], [636.83, 1241.5], [636.8, 1235.8]], 3.2),
  }],
]);

// From the 2643/2644 position, looking west along the north side.
ncSurvey('John F Kennedy Avenue', [643.6, 1229.4], [
  // White vinyl cottage, gable end to Kennedy with a vent, brown-grey
  // shingles. A small shed-roofed stoop with a white rail and the flag at the
  // west corner; one black-shuttered sash under a shed hood; a tall sash and
  // two downspouts down the east wall, where the rear wing steps down.
  [605828470, [2644, 2643], {
    style: ncSiding('#efefeb', '#6e665e'),
    fit: ncBase(.35, '#77746f'),
    add: [ncPorch(.02, .3, 1.3, 'shed', 2, { railing: true, stepAt: .55, roofRise: .25, colour: ncWhite, postColour: ncWhite,
        roofColour: '#6e665e', deckColour: '#8d8a84', elevation: .45 }),
      ncDoor(.15, ncWhite, .5), ncShut(ncSash(.64, 1.0, null, .95, 1.35), '#1f2124'), ncVent(.6, 3.55),
      { kind: 'awning', poly: [[623.95, 1215.1], [627.5, 1215.12], [627.5, 1215.7], [623.95, 1215.68]],
        plane: { origin: [625.7, 1215.1], elevation: 243.1, gradient: [0, -.45] }, roofColour: '#6e665e', trim: ncWhite },
      ncDrain(.99), ncSash(.2, .8, null, .95, 1.4, 'right'), ncDrain(.41, 'right')],
    planting: [ncBush(.5, 1.0, .5, '#5a6f3c', .5)],
  }],
]);

// From the 2645/2646 position, Kennedy at Easton.
ncSurvey('John F Kennedy Avenue', [672.1, 1231.5], [
  // Narrow white two-storey, gable end to Kennedy, brown shingles and a
  // brick flue on the ridge. Paired sashes upstairs and down, the lower pair
  // under a small shed hood; the entry is tucked in at the west corner.
  // The scanned eave (3.4 m) is a storey too low for the photographed upper
  // floor: the eave and ridge here are read from 2645/2646 (estimated).
  [821066464, [2646, 2645], {
    style: { ...ncSiding('#f1f1ee', '#5f5a55'), form: 'two-storey' },
    fit: { ...ncBase(.4, '#9b978e'), parts: [
      { c: [661.5, 1207.3], w: 14, d: 6.2, angle: .01, ridgeDir: .01, type: 'gable', eave: 5.0, ridge: 7.15, datum: 240.37 }] },
    add: [{ ...ncSash(.47, 1.15, null, 3.55, 1.35), gable: true }, ncSash(.47, 1.15, null, .9, 1.55),
      { kind: 'awning', poly: [[660.3, 1214.37], [663.05, 1214.36], [663.05, 1215.05], [660.3, 1215.06]],
        plane: { origin: [661.7, 1214.37], elevation: 243.4, gradient: [0, -.5] }, roofColour: '#4d4844', trim: ncWhite },
      ncDoor(.19, ncWhite, .3), ncLamp(.1), ncDrain(.99),
      ncSash(.12, .7, null, .95, 1.4, 'right'), ncSash(.12, .7, null, 3.3, 1.2, 'right'), ncSash(.45, .7, null, 3.3, 1.2, 'right'),
      ncStack([661.5, 1211.6], 240.37, 7.9, .6, '#9a4a3a')],
  }],
]);

// ---------------------------------------------------------------- Comstock
// East side, x 1015-1036, fronts west onto Comstock (front 3π/2, u from the
// north). West side, x 978-997, fronts east (u from the south).

// North of the alley, from the 2690 position (looking at the west gable end).
ncSurvey('Comstock Street', [1006.3, 1138.3], [
  // Slate-blue vinyl house, gable end (not a hip) to Comstock with a single
  // window and a vent; long north wall with a white door, rear deck at the
  // east end. Dark brown shingles, thin flue, no masonry chimney.
  [670675555, [2690, 2693, 2691], {
    roofType: 'gable',
    style: ncSiding('#727c84', '#5a4f47'),
    fit: ncBase(.35, '#8f8c86'),
    add: [ncSash(.37, .8, null, .95, 1.15), ncVent(.45, 2.95), ncDrain(.95),
      ncDoor(.74, ncWhite, .5, 'left'), ncLamp(.78, 'left'),
      ncSash(.55, .7, null, 1.2, .9, 'left'), ncDrain(.97, 'left'),
      ncPorch(.02, .4, 2.2, 'none', 0, { face: 'left', railing: true, colour: '#9a8b74', deckColour: '#8d7a60' })],
    entryWalk: ncWalk([[1015.6, 1151.2], [1012, 1151.2], [1010.8, 1151.2]]),
  }],
]);

// From the 2692 position: the white ranch with the deck and projecting garage.
ncSurvey('Comstock Street', [1009.4, 1174.9], [
  // Pale grey vinyl ranch, gable roof along the street, slate-blue
  // shutters. North gable end with one small window; single sash, a
  // paired sash, the entry behind a brown wood deck and ramp, another
  // sash, a second door, then the forward garage wing whose two-car door
  // faces Comstock (2696).
  [514086819, [2692, 2696, 2700], {
    style: { ...ncSiding('#e2e4df', '#58554f'), roof: 'gable', ridge: 'along-street' },
    // No scanned roof: the house and the garage wing both carry ridges along
    // the street, so the wing shows a level eave over its door, not a gable.
    fit: { ...ncBase(.3, '#9a978f'), parts: [
      { c: [1030.1, 1193], w: 16.6, d: 6.4, angle: 0, ridgeDir: 0, type: 'gable', eave: 3.0, ridge: 4.45, datum: 242.39 },
      { c: [1028, 1203.9], w: 5.8, d: 8, angle: 0, ridgeDir: 0, type: 'gable', eave: 2.95, ridge: 4.1, datum: 242.39 }] },
    add: [ncShut(ncSash(.155, .85, null, .95, 1.2), '#3e4a5a'), ncShut(ncSash(.355, 1.75, null, .95, 1.2), '#3e4a5a'),
      ncDoor(.475, ncWhite, .5), ncLamp(.51),
      ncPorch(.38, .77, 2.4, 'none', 0, { railing: true, colour: '#7a5a3f', deckColour: '#7d5f45', elevation: .45 }),
      ncShut(ncSash(.64, .85, null, .95, 1.2), '#3e4a5a'), ncDoor(.722, ncWhite, .45),
      ncGarage(.885, 4.6, '#ecece6'), ncLamp(.775),
      ncSash(.3, .7, null, 1.15, .9, 'left'), ncDrain(.01), ncDrain(.755), ncDrain(.99)],
    planting: [ncBush(.2, .9, .7, '#4f6b34', .6)],
    driveway: ncDrive([[1023.2, 1203.7], [1017, 1203.7], [1011.2, 1203.7]], 5.2),
    entryWalk: ncWalk([[1026.6, 1193.8], [1019, 1193.8], [1011.2, 1193.8]]),
  }],
]);

// From the 2700 position (heading 69): the sage ranch and its pale garage.
ncSurvey('Comstock Street', [1007.71, 1236.84], [
  // Pale sage vinyl ranch (manufactured double-wide), grey shingles with
  // box vents. A small front gable over the entry; paired sash and a single
  // sash with dark green shutters, white storm door with a lantern on its
  // left, a sash at the north end behind the clipped box hedge that runs
  // along the north half of the front. Gable end to the south.
  [403368687, [2700, 2696, 2692], {
    style: ncSiding('#c8cfc0', '#7c7e78'),
    fit: ncBase(.45, '#b9b8ac'),
    add: [ncShut(ncSash(.07, .85, null, .95, 1.15), '#2f4a3b'),
      ncShut(ncSash(.465, 1.75, null, .95, 1.15), '#2f4a3b'),
      ncEntryGable(.4, .7, .95, { vent: .3 }),
      ncLamp(.63), ncDoor(.665, '#f2f2ee', .3),
      ncShut(ncSash(.785, .85, null, .95, 1.15), '#2f4a3b'),
      ncSash(.5, .8, null, .95, 1.1, 'right'),
      ncDrain(.01), ncDrain(.99)],
    planting: [ncHedge(.155, 4.3, .85, 1.05), ncHedge(.45, 3.6, .85, 1.05), ncBush(.78, .5, .45, '#557236', .5)],
    entryWalk: ncWalk([[1022.1, 1230.9], [1016.5, 1230.9], [1011.2, 1230.9]]),
  }],
  // Detached pale cream two-car garage north of the ranch, gable end to the
  // street with the door raised (dark interior in 2696/2700); gravel drive.
  [1010849500, [2696, 2700], {
    style: ncSiding('#dcd6ba', '#a19f98'),
    fit: ncBase(.12, '#a7a398'),
    add: [{ ...ncGarage(.55, 4.6, '#e8e6dc', 'front', 2.6), wallAt: [1028.7, 1215.6] }, ncSash(.5, .7, null, .95, .9, 'left'), ncDrain(.02)],
    driveway: ncDrive([[1028.2, 1215.3], [1020, 1215.5], [1011.2, 1215.8]], 5.4, 'gravel'),
  }],
]);

// From the 2694 position (heading 279), west side.
ncSurvey('Comstock Street', [1009.4, 1174.9], [
  // White vinyl hipped ranch, light grey shingles. Single garage at the
  // south end, then a three-part window, the entry with a storm door and a
  // small concrete patio, a paired sash and a single sash, all with dark
  // brown shutters. Concrete drive to the garage.
  [548294265, [2694, 2697], {
    style: { ...ncSiding('#eeeeea', '#b3b4af'), roof: 'hip' },
    fit: ncBase(.25, '#a4a19a'),
    add: [ncGarage(.12, 2.6, '#f1f1ec'), ncShut(ncPicture(.39, 2.3, .85, 1.25), '#4a3a33'),
      ncDoor(.535, ncWhite, .35), ncLamp(.575),
      ncShut(ncSash(.665, 1.7, null, .95, 1.15), '#4a3a33'), ncShut(ncSash(.9, .85, null, .95, 1.15), '#4a3a33'),
      ncDrain(.01), ncDrain(.99)],
    planting: [ncBush(.47, .6, .5, '#557236', .5)],
    driveway: ncDrive([[990.3, 1179.3], [997, 1179.3], [1003.6, 1179.3]], 3.6),
    entryWalk: ncWalk([[990.3, 1172.6], [994, 1172.6], [996, 1177.6]]),
  }],
]);

// The Kennedy corner, from the 2698/2699 position.
ncSurvey('Comstock Street', [1003.4, 1228.6], [
  // White vinyl cottage, gable end to Comstock with one sash and a vent,
  // light grey shingles. The entry faces Kennedy on the north wall: a
  // black-shuttered pair, the white door and lantern, a single shuttered
  // sash; hostas and a hanging basket along that wall.
  [590636550, [2698, 2699], {
    style: ncSiding('#efefeb', '#a9aaa5'),
    fit: ncBase(.3, '#9e9b93'),
    add: [ncSash(.43, .8, null, .95, 1.15), ncVent(.6, 3.15), ncDrain(.26), ncDrain(.99),
      ncShut(ncSash(.26, 1.8, null, .95, 1.15, 'right'), '#252629'), ncDoor(.565, ncWhite, .5, 'right'),
      ncLamp(.49, 'right'), ncShut(ncSash(.77, .85, null, .95, 1.15, 'right'), '#252629'), ncDrain(.02, 'right')],
    planting: [...ncRow([.45, .68, .86], .6, .45, '#58783a', .55).map(p => ({ ...p, face: 'right' }))],
    entryWalk: ncWalk([[983.3, 1236.7], [983.3, 1235], [983.3, 1233.2]]),
  }],
  // Sage-khaki hipped bungalow (mapped as a garage) with a brown shingle
  // roof and a brick chimney at the ridge. A white-railed porch with a
  // lattice skirt and side steps runs along the Kennedy (south) wall under
  // the main eave; two tall sashes on the Comstock wall.
  [838184744, [2699, 2698], {
    kind: 'house', from: 'garage',
    style: { ...ncSiding('#b8bb9c', '#6b4a3a'), form: 'bungalow' },
    fit: ncBase(.55, '#8f8a80'),
    add: [ncPorch(.04, .86, 1.8, 'shed', 3, { face: 'left', railing: true, stepAt: .14, stepRails: true,
        roofRise: .3, postWidth: .13, colour: ncWhite, postColour: ncWhite, roofColour: '#6b4a3a',
        deckColour: '#9a958a', skirt: 'lattice', skirtColour: '#efefea' }),
      ncSash(.3, .8, null, .95, 1.3, 'left'), ncDoor(.62, ncWhite, .5, 'left'), ncSash(.8, .7, null, .95, 1.3, 'left'),
      ncSash(.26, .75, null, .9, 1.45), ncSash(.8, .75, null, .9, 1.45),
      ncStack([993.1, 1205.2], 243.02, 6.1, .6, '#7e4636'), ncDrain(.01), ncDrain(.99)],
    planting: [{ ...ncBush(.5, .7, 1.5, '#3f5c2b', 2.2), face: 'left' }],
    entryWalk: ncWalk([[991.6, 1212.1], [995.5, 1212.3], [999.5, 1212.4], [1003.6, 1212.4]]),
  }],
]);

// South of Kennedy, from the 2707 position (heading 89).
ncSurvey('Comstock Street', [1007.3, 1265.9], [
  // White vinyl ranch with gable ends (2709), pale grey shingles, short brick flue behind the ridge. Black
  // shutters on a single sash, a three-part window and a small sash; white
  // storm door with a lantern, concrete stoop and steps; no planting.
  [961755068, [2707, 2701, 2709], {
    style: ncSiding('#ecece8', '#b1b2ae'),
    fit: { ...ncBase(.42, '#a19e96'), parts: sections(1.4267, 242.16, [1024.78, 1265.41, 8.48, 12.72, 2.98, 4.65, 'gable', 'd']) },
    add: [ncShut(ncSash(.09, .72, null, 1.0, 1.1), '#272727'), ncShut(ncPicture(.375, 2.2, .85, 1.3), '#272727'),
      ncDoor(.57, ncWhite, .45), ncLamp(.625),
      ncPorch(.48, .665, 1.3, 'none', 0, { concreteColour: '#b3afa6' }),
      ncShut(ncSash(.74, .75, null, 1.05, .95), '#272727'),
      ncStack([1023.81, 1270.7], 241.9, 5.6, .5, '#8b4b3c'),
      ncDrain(.01), ncDrain(.99), ncSash(.5, .8, null, 1.0, 1.0, 'left'), ncSash(.5, .8, null, 1.0, 1.0, 'right')],
    entryWalk: ncWalk([[1020.4, 1266.9], [1015.5, 1266.9], [1011.2, 1266.9]]),
  }],
]);

// From the 2709 position (heading 67).
ncSurvey('Comstock Street', [1007.5, 1297.2], [
  // Very pale blue-grey ranch with gable ends, dark grey shingles. Maroon shutters
  // on a single sash, a paired sash and the picture window; maroon door
  // behind a white storm door; the main roof carries a porch over the
  // south half on three white posts. Brick-edged bed under the north
  // windows, a red-leaved shrub at the south corner.
  [718792430, [2709, 2703, 2705], {
    style: ncSiding('#e1e5e4', '#56595b'),
    fit: { ...ncBase(.35, '#a19e96'), parts: sections(1.5473, 241.93, [1023.96, 1289.17, 10, 14.06, 3.08, 3.85, 'gable', 'd']) },
    add: [ncShut(ncSash(.088, .75, null, 1.25, 1.0), '#6b2b2e'), ncShut(ncSash(.354, 1.65, null, 1.25, 1.0), '#6b2b2e'),
      ncPorch(.385, .995, 1.9, 'shed', 3, { roofRise: .22, postWidth: .14, colour: ncWhite, postColour: ncWhite,
        roofColour: '#56595b', deckColour: '#a9a59c' }),
      ncDoor(.51, '#7b2a2c', .55), ncLamp(.565),
      ncShut(ncPicture(.77, 2.8, .7, 1.5), '#6b2b2e'),
      ncDrain(.005), ncDrain(.995), ncSash(.5, .8, null, 1.0, 1.0, 'left')],
    planting: [{ ...ncBed(.2, 5.2, .8, 0, null, .6), colour: '#8f8a80', edge: '#97503d' }, ncBush(.985, .9, .8, '#7a3a34', 1.4)],
    entryWalk: ncWalk([[1019.4, 1289.4], [1015.5, 1289.4], [1011.2, 1289.4]]),
  }],
]);

// From the 2708 position (heading 245), west side south of Kennedy.
ncSurvey('Comstock Street', [1007.5, 1297.2], [
  // Tan vinyl manufactured home, low gable end to Comstock with a tall
  // black-shuttered sash; a white-roofed porch over a brown wood deck with
  // two flights of steps covers the south half of that end, the door and a
  // sash behind it. Tan skirting.
  [4950715, [2708, 2712], {
    style: { ...ncSiding('#bfb196', '#b4b4ae'), form: 'mobile', roofMaterial: 'shingle' },
    fit: ncBase(.6, '#a89c86'),
    add: [ncShut(ncSash(.83, .75, null, .8, 1.35), '#232427'), ncSash(.36, .9, null, .9, 1.1), ncDoor(.47, ncWhite, .5),
      ncPorch(.03, .51, 2.5, 'gable', 3, { railing: true, stepAt: .72, stepRails: true, roofRise: .55, postWidth: .12,
        colour: '#6e4c34', postColour: ncWhite, roofColour: '#e4e4df', deckColour: '#6e4c34', floorOffset: .1 }),
      ncDrain(.53), ncDrain(.99), ncSash(.3, .8, null, .8, 1.2, 'right'), ncSash(.7, .8, null, .8, 1.2, 'right')],
    planting: [ncRow([.6, .7], .7, .45, '#5b7c3c', .5)].flat(),
    entryWalk: ncWalk([[999.6, 1305.3], [1001.6, 1305.3], [1003.6, 1305.3]]),
  }],
]);

// Not fitted (candidates in this area, 2608-2723):
// - 597015750 (Comstock, 2709/2711) and 973534127 (2711): the photos show a
//   yard with a trampoline and an empty lot by the overpass; the map's
//   houses there do not exist. A fit cannot remove a building.
// - 494931799, 128806942 (Comstock) and 374417623, 350240775 (10th): behind
//   trees or overgrowth in every view; 414096345 (2710): split-level massing
//   the scan does not resolve.
// - 362167201 (10th): front behind a tree and its roof contradicts the scan;
//   517114029 (10th, 2677/2682) and 1050453903 (Kennedy, 2642): cross-gabled
//   massing the single scanned part cannot show; 569731066 (Trenton, 2627):
//   6 m from the camera, gablets and a rear wing not in the scan.
// - 911364552, 121263908, 614918965 (Kennedy) and 342140856, 432037148
//   (Trenton): mostly hidden by trees, fences or nearer houses.
// - 186054660, 622702815: hidden by trees (see kennedy-photo-homes.js).
// - 793977723, 151055554, 1007709076 and the detached garages 727813038,
//   963015855, 172039682, 352280365, 661262011, 581152299: not reviewed in
//   this pass (oblique views or outbuildings; lower priority).
// - 853-937, 1002417894, 941440158, 151011306, 352780581, 480736577,
//   624666691, 36463777, 144087482, 208599941 (McVey and the far ends): no
//   capture from 2608-2723 within the 39 m camera guard.

export const northCentralPhotoIds = [...ncHomes.keys()];

export function northCentralPhotoFit(b) {
  const spec = ncHomes.get(b?.id);
  if (!spec || b.fit?.streetReference || b.style?.source === 'seen') return b;
  if (spec.kind ? b.kind !== spec.from : b.kind !== 'house') return b;
  const { roofType, kind, from, ...survey } = spec;
  const parts = roofType && b.roofParts?.length ? b.roofParts.map(p => ({ ...p, type: roofType })) : null;
  const revised = ncApplyStreetFit(b, parts ? { ...survey, fit: { ...survey.fit, parts } } : survey);
  if (revised === b) return b;
  return kind ? { ...revised, kind } : revised;
}

// LiDAR tree returns the photos contradict: [x, z, height, radius, kind] as
// stored in the vegetation records, with a replacement where the crown is
// real but stands elsewhere.
// Tree records the photos contradict. Laser-fitted crowns (CORE_CROWN_FITS)
// are left standing even where the photos show none: 2646 shows an open,
// fenced side yard at x 670.5 (z 1203.5-1215.5), 2698 open lawn at
// (999.5, 1247.5), and in 2707 the crown at (1018.5, 1269.5) stands behind
// 961755068 rather than in its front lawn.
export const NC_TREE_EXCLUSIONS = [
  // 2700: the 10.9 m "tree" in front of the sage ranch is the utility pole.
  [1014.5, 1231.5, 10.94923, 2, 0],
  // 2698: open lawn at the cottage's gable end on the Kennedy corner.
  [994.5, 1254.5, 12.55937, 4, 1],
  [990.5, 1242.5, 4.53897, 3, 0],
];
export const NC_TREES = [];

export const northCentralPass = {
  name: '10th, 11th, Kennedy, Comstock and Springhill (north central)',
  fit: northCentralPhotoFit,
  finish(course) {
    if (!course.buildings?.some(b => b.fit?.streetReference && ncHomes.has(b.id))) return;
    const excluded = course.photoTreeExclusions ?? [];
    if (excluded.includes(NC_TREE_EXCLUSIONS[0])) return;
    course.photoTreeExclusions = [...excluded, ...NC_TREE_EXCLUSIONS];
    course.photoTrees = [...(course.photoTrees ?? []), ...NC_TREES];
  },
};
