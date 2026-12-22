// Green, Olive, Vine, Church, Conn, Madison and Smith Streets (south side),
// fitted to Chillicothe Street References (May-June 2026). The first listed
// view of each house is its principal photo, compared against a render from
// the same pano. Measured outlines, roof parts and fronts stay as surveyed;
// a fit.parts override is used only where the photos plainly show a roof
// form the measured part does not (same datum, heights from the scan).
// u runs from the viewer's left while facing each wall. Green Street fronts
// face south (north side of the street) or north (south side).
import { frontage as sgoFrontage, applyStreetFit as sgoApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white: sgoWhite, sash: sgoSash, door: sgoDoor, lamp: sgoLamp, drain: sgoDrain,
  porch: sgoPorch, picture: sgoPicture, garage: sgoGarage, bed: sgoBed, bush: sgoBush,
  row: sgoRow, siding: sgoSiding, cladding: sgoCladding } = sgoFrontage;

const sgoPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const sgoWalk = (path, w = 1.0) => sgoPave(path, path.map(() => w));
const sgoDrive = (path, width, material = 'concrete') => sgoPave(path, path.map(() => width), material);
const sgoLights = (face, us, w = .8, y = .95, h = 1.2, shutters = null) => us.map(u => sgoSash(u, w, shutters, y, h, face));
const sgoVent = (u, y, face = 'front', w = .42, h = .5, colour = sgoWhite) => ({ kind: 'gable-vent', face, u, y, w, h, colour });
const sgoBase = (height, colour = '#9c998f', material = 'concrete') => ({ foundation: { height, material, colour } });
const sgoHouse = (wall, roof, trim = sgoWhite) => ({ ...sgoSiding(wall, roof, trim), form: 'ranch', storeys: 1 });
const sgoMetal = (wall, roof, trim = sgoWhite) => ({ ...sgoHouse(wall, roof, trim), roofMaterial: 'metal', metalPanelWidth: .42 });

const sgoHomes = new Map();
function sgoSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) sgoHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// ------------------------------------------------------------ Green Street

// From the 1466 position. White clapboard cottage: steep brown-shingle
// gable to the street with dark red rake boards and a red louvred vent over
// two sashes, a lower white wing to the west, and a small shed-roofed entry
// porch on brown posts on the east wall. The scan reads one square gable;
// the photo shows the street gable over the east two thirds.
sgoSurvey('Green Street', [-109.69, 3394.22], [
  [763706948, [1466, 1461, 1470], {
    style: sgoHouse('#ecebe4', '#8d7563'),
    fit: { ...sgoBase(.35, '#a19d93'), outlineWalls: false, parts: [
      { heading: 'compass', c: [-123.95, 3371.7], w: 10.6, d: 5.7, angle: 0, type: 'gable', ridgeDir: 0, eave: 2.95, ridge: 5.76,
        datum: 228.08, fasciaColour: '#7b3427' },
      { heading: 'compass', c: [-129.25, 3371.7], w: 10.6, d: 4.9, angle: 0, type: 'gable', ridgeDir: 1.5708, eave: 2.6, ridge: 3.9,
        datum: 228.08 }] },
    add: [sgoSash(.665, .7, null, .95, 1.25), sgoSash(.8, .7, null, .95, 1.25), { ...sgoVent(.73, 4.1, 'front', .42, .6, '#7b3427'), shape: 'rect' },
      sgoSash(.25, 1.3, null, .95, 1.2),
      sgoSash(.31, .95, null, .95, 1.25, 'right'), sgoDoor(.55, sgoWhite, .5, 'right'),
      sgoPorch(.4, .82, 1.6, 'shed', 2, { face: 'right', postWidth: .12, roofRise: .25, colour: '#6e4a36',
        postColour: '#6e4a36', roofColour: '#6e4a36', stepAt: .82, concreteColour: '#a8a49b' }),
      sgoDrain(.99), sgoDrain(.01, 'right')],
    planting: [sgoBush(.55, 1.8, 1.4, '#4f6d32', .7), sgoBush(.85, 1.2, 1.0, '#557236', .6),
      { ...sgoBush(.25, 1.4, 1.1, '#4c6a30', .7), face: 'right' }],
  }],
]);

// From the 1469 / 1470 positions. White vinyl ranch under a tan shingle hip
// roof: single white garage door at the west end between two lanterns, a
// rusted barn star, then a gabled porch on three brown posts with a brown
// rail and steps over a rose bed, the brown entry door and a wide window,
// two sashes to the east. Wide concrete drive.
sgoSurvey('Green Street', [-141.02, 3394.43], [
  [305391350, [1469, 1470, 1474], {
    style: sgoHouse('#eeeeea', '#968a7b'),
    fit: { ...sgoBase(.3, '#b0ada5'), parts: [
      { heading: 'compass', c: [-154.55, 3374.75], w: 13.3, d: 11.3, angle: 1.527, type: 'gable', ridgeDir: 1.527, eave: 2.4, ridge: 4.4,
        datum: 226.76 },
      { heading: 'compass', c: [-161.2, 3370.9], w: 14.6, d: 11.8, angle: -.041, type: 'hip', ridgeDir: -.041, eave: 2.4, ridge: 4.4,
        datum: 226.76 }] },
    add: [sgoGarage(.11, 2.5, sgoWhite), sgoLamp(.035), sgoLamp(.19),
      sgoPorch(.32, .66, 2.1, 'gable', 3, { postWidth: .16, roofRise: .9, colour: '#6f4330', postColour: '#6f4330',
        deckColour: '#6f4330', railing: true, stepAt: .2, stepRails: true, stepRailColour: '#6f4330',
        gableSiding: true }),
      sgoSash(.44, 1.8, null, .9, 1.25), sgoDoor(.555, '#5b3326', .5), sgoSash(.69, .85, null, .95, 1.2),
      sgoSash(.87, .85, null, .95, 1.2), sgoDrain(.005), sgoDrain(.995),
      ...sgoLights('right', [.12, .33], .7, 1.1, .9)],
    planting: [sgoBed(.4, 2.2, .8, 4, '#c43a4a'), sgoBush(.8, .7, .5, '#5a7534', .5)],
    driveway: sgoDrive([[-163.5, 3381.5], [-163.5, 3388], [-163, 3394.5]], 5.5),
  }],
]);

// From the 1474 position. Khaki lap siding under a pale grey ribbed metal
// roof, gable end to Green Street with two sashes and a vent. The entry is
// on the west side: three sashes, then a gabled porch on two brown posts
// with a brown rail and steps toward the drive, white storm door. White
// skirting, short board fence along the north half of the west yard. The
// scanned eave (3.8 m) is the tree canopy; the photo shows a 3 m wall.
sgoSurvey('Green Street', [-193.72, 3394.7], [
  [611931136, [1474, 1469, 453], {
    style: sgoMetal('#cdc29d', '#aeb1ae'),
    fit: { ...sgoBase(.4, '#e2e0d8'), parts: [
      { heading: 'compass', c: [-175.16, 3375.51], w: 15.75, d: 7.5, angle: .065, type: 'gable', ridgeDir: .065, eave: 3.05, ridge: 4.95,
        datum: 225.57 }] },
    add: [sgoSash(.335, .8, null, .95, 1.15), sgoSash(.51, .85, null, .95, 1.2), sgoSash(.673, .8, null, .95, 1.2),
      sgoDoor(.835, sgoWhite, .5),
      sgoPorch(.58, .95, 2.0, 'gable', 2, { postWidth: .14, roofRise: .8, colour: '#7a5236', postColour: '#7a5236',
        deckColour: '#8a6446', railing: true, stepAt: .15, stepRails: true, stepRailColour: '#8a6446', gableSiding: true }),
      ...sgoLights('right', [.31, .54], .72, 1.0, 1.15), sgoVent(.45, 3.55, 'right', .35, .3),
      sgoDrain(.99), sgoDrain(.02, 'right'),
      { kind: 'board-fence', path: [[-181.4, 3367.0], [-181.9, 3375.6]], height: 1.3, colour: '#a58d70' }],
    planting: [sgoBush(.4, .9, .5, '#5d7a37', .6)],
    driveway: sgoDrive([[-182, 3380], [-182, 3387], [-182, 3393.5]], 5.5),
  }],
]);

// From the 1467 / 1468 position, south side of Green Street.
sgoSurvey('Green Street', [-141.02, 3394.43], [
  // 1104 Green. White vinyl ranch under a silver ribbed metal hip roof. Two
  // single garage doors with window rows at the east end, an open breezeway,
  // a black-shuttered sash, white storm door over a low stoop, and a wide
  // three-part window between black shutters behind a golden shrub.
  [548947967, [1467, 1471, 1465], {
    style: sgoMetal('#f0f0ec', '#cfd2ce'),
    // The roof carries on over the back-west notch of the scanned outline.
    fit: { ...sgoBase(.25, '#b9b6ae'),
      roofOutline: [[-118.5, 3407.9], [-142.3, 3408.8], [-142.0, 3417.3], [-118.2, 3416.4]], parts: [
        { heading: 'compass', c: [-130.24, 3412.6], w: 23.85, d: 8.5, angle: 1.533, type: 'hip', ridgeDir: 1.533, eave: 2.45, ridge: 4.0,
          datum: 226.65 }] },
    add: [{ ...sgoGarage(.09, 2.2, '#efefeb'), windows: 4 }, { ...sgoGarage(.21, 2.1, '#efefeb'), windows: 4 },
      { ...sgoGarage(.338, 3.0, '#f0f0ec'), h: 2.25, openDepth: 2.0, wallAt: [-126.54, 3408.22] },
      sgoSash(.51, .7, '#2b2b2b', .95, 1.15), sgoDoor(.67, '#e9e6d8', .2),
      { ...sgoPicture(.866, 2.6, .75, 1.4), shutters: '#26272a' },
      sgoDrain(.005), sgoDrain(.995)],
    planting: [sgoBush(.86, 3.0, 1.3, '#a9ad4c', .95), sgoBush(.16, .5, .5, '#4f6d32', .4)],
    driveway: sgoDrive([[-122, 3407.4], [-122, 3402.5], [-122, 3398]], 5.2),
  }],
  // White vinyl ranch, dark grey ribbed metal gable roof with the gable ends
  // east and west. Front: single white garage door, white door with a
  // nine-lite top, lantern, a three-part window and a sash between black
  // shutters, boxwoods. Brick chimney rising beside the east gable where the
  // screened back porch begins.
  [726025680, [1468, 1471, 1475], {
    style: sgoMetal('#eff0ec', '#6c7174'),
    fit: { ...sgoBase(.2, '#a9a69e'), blankFaces: ['left'] },
    add: [sgoGarage(.16, 2.3, '#f2f2ef'), sgoDoor(.33, '#f4f4f0', .95), sgoLamp(.38),
      { ...sgoPicture(.48, 2.0, .85, 1.3), shutters: '#25272a' }, sgoSash(.855, .95, '#25272a', .9, 1.2),
      { kind: 'chimney', at: 'left-end', u: .27, w: .85, d: .6, datum: 225.7, height: 4.35, colour: '#8b4a38' },
      sgoDrain(.005), sgoDrain(.995)],
    planting: [...sgoRow([.62, .7, .78, .9], .75, .6, '#3f5a2c', .55), sgoBush(.22, .5, 1.1, '#3d5a2c', .4)],
    driveway: sgoDrive([[-151.5, 3407.8], [-151.5, 3403], [-151.5, 3398.5]], 3.6),
  }],
]);

// From the 1755 position. Pale yellow lap-siding cottage with its gable to
// Green Street: a sash, a white storm door under a white aluminium awning
// over a stoop with black rails, a sash; a flat-roofed breezeway with
// screened windows behind a new timber deck, and a set-back gabled garage
// with a white door and a small gable window. Chain-link front yard. The
// scan reads one hip over the L; the photo shows two street gables.
sgoSurvey('Green Street', [61.35, 3391.68], [
  [579879777, [1755, 1756], {
    style: sgoHouse('#e3d796', '#7d7468'),
    fit: { ...sgoBase(.3, '#b7b2a6'), parts: [
      { heading: 'compass', c: [51.0, 3369.56], w: 11.16, d: 8.43, angle: -.179, type: 'gable', ridgeDir: -.179, eave: 2.65, ridge: 4.3,
        datum: 224.7 },
      { heading: 'compass', c: [60.68, 3366.26], w: 7.9, d: 5.23, angle: -.179, type: 'gable', ridgeDir: -.179, eave: 2.7, ridge: 4.1,
        datum: 224.6 },
      { heading: 'compass', c: [56.53, 3367.02], w: 3.2, d: 7.9, angle: 1.392, type: 'flat', eave: 2.55, ridge: 2.55, datum: 224.6 }] },
    add: [sgoSash(.038, .85, null, .9, 1.25), sgoDoor(.263, sgoWhite, .3), sgoSash(.435, .95, null, .9, 1.25),
      sgoPorch(.155, .33, 1.0, 'shed', 0, { roofColour: '#f1f1ec', colour: '#f1f1ec', roofRise: .35,
        concreteColour: '#b5b1a8', stepAt: .5, stepRails: true, stepRailColour: '#26262a' }),
      sgoPicture(.593, 1.5, .8, 1.25), sgoDoor(.676, sgoWhite, .3),
      sgoPorch(.5, .705, 2.2, 'none', 0, { colour: '#c9a77c', deckColour: '#c9a77c', railing: true, stepAt: .85,
        stepRails: true, stepRailColour: '#c9a77c' }),
      { ...sgoGarage(.86, 2.6, '#f4f4f0'), windows: 0 }, { ...sgoSash(.836, .75, null, 2.85, .55), gable: true },
      sgoDrain(.49), sgoDrain(.005),
      { kind: 'board-fence', finish: 'woven-wire', path: [[44.6, 3380.0], [57.0, 3377.8]], height: 1.1, colour: '#8f9290' }],
    planting: [sgoBush(.6, 1.0, .7, '#557236', .9), sgoBush(.99, 2.2, 2.6, '#4e6e31', 1.2)],
    driveway: sgoDrive([[61.0, 3371.2], [61.6, 3378.5], [62.2, 3386.0]], 3.2, 'asphalt'),
  }],
]);

// From the 1481 / 1484 position, south side of Green Street (fronts face north).
sgoSurvey('Green Street', [-258.82, 3397.04], [
  // 1200 Green. White ribbed-metal single-wide end-on to the street under a
  // low weathered grey gable, a tall three-part window behind a shrub, white
  // corrugated skirting, and a flat carport with a rust-brown roof on white
  // posts along the east side ("1200" on its fascia) over the side door.
  [623194918, [1481, 1484, 455], {
    style: { ...sgoMetal('#e9eae6', '#7f786d'), wall: 'metal', form: 'mobile' },
    fit: { ...sgoBase(.75, '#d8d9d4', 'metal'), parts: [
      { heading: 'compass', c: [-261.84, 3417.6], w: 14.851, d: 5.3, angle: 3.132, type: 'gable', ridgeDir: 3.132, eave: 2.8, ridge: 3.8,
        datum: 220.17 }] },
    add: [{ ...sgoPicture(.53, 1.8, .55, 1.45), panes: [3, 1] },
      sgoSash(.74, .55, null, 1.2, .7, 'left'), sgoDoor(.84, '#e9e6dc', .2, 'left'),
      sgoPorch(.78, .9, 1.0, 'none', 0, { face: 'left', deckColour: '#8d7a62', colour: '#8d7a62' }),
      { kind: 'awning', roofColour: '#7d5a48', trim: '#efefea', roofMaterial: 'metal',
        poly: [[-259.2, 3409.9], [-255.5, 3409.9], [-255.5, 3418.6], [-259.2, 3418.6]],
        plane: { origin: [-259.2, 3409.9], elevation: 223.25, gradient: [-.08, 0] },
        supports: [[-255.7, 3410.1], [-255.7, 3414.3], [-255.7, 3418.4]] }],
    planting: [sgoBush(.62, 1.4, 1.5, '#557a35', .7)],
    driveway: sgoDrive([[-257.4, 3398.6], [-257.4, 3404.5], [-257.4, 3410.5]], 3.6, 'gravel'),
  }],
  // Pale blue-grey ribbed-metal single-wide under a big shade tree, end-on
  // to the street: one wide window in the street end over a timber planter,
  // a dark band under the white roof edge, a small arch-topped window along
  // the west side and brown board skirting.
  [352327581, [1484, 1481], {
    style: { ...sgoMetal('#b4c0cb', '#c4c7c5'), wall: 'metal', form: 'mobile' },
    fit: { ...sgoBase(.7, '#7a6650', 'wood'), parts: [
      { heading: 'compass', c: [-281.1, 3418.9], w: 16.2, d: 5.5, angle: .022, type: 'gable', ridgeDir: .022, eave: 3.05, ridge: 3.4,
        datum: 219.57, fasciaColour: '#3b3a36' }] },
    add: [sgoPicture(.55, 1.5, .8, 1.1), sgoSash(.3, .5, null, 1.0, .9, 'right')],
    planting: [sgoBush(.2, .8, .6, '#4c6a30', .5)],
    driveway: sgoDrive([[-275.6, 3398.4], [-275.6, 3404.5], [-275.6, 3410.5]], 3.4, 'gravel'),
  }],
]);

// From the 1501 position. White vinyl ranch with burgundy shutters under a
// brown shingle gable, ridge north-south, seen from the north-east: the east
// side carries a white board entry addition with brown trim (door over a
// small timber deck and two brown-framed windows) under the same roof, then
// a narrow and a wide shuttered sash; one shuttered sash in the north gable.
sgoSurvey('Green Street', [-512.51, 3402.58], [
  [191907366, [1501, 1499], {
    style: sgoHouse('#eeeeea', '#857d73'),
    fit: { ...sgoBase(.3, '#a9a59c'), blankFaces: ['front'] },
    add: [sgoDoor(.105, '#e8e6e0', .4, 'back'), { ...sgoSash(.24, .9, null, 1.0, .95, 'back'), frame: '#6b3a35' },
      { ...sgoSash(.45, 1.0, null, 1.0, .85, 'back'), frame: '#6b3a35' },
      sgoSash(.685, .45, '#6e2430', 1.0, 1.0, 'back'), sgoSash(.89, .75, '#6e2430', .95, 1.05, 'back'),
      sgoSash(.64, .75, '#6e2430', .95, 1.05, 'left'),
      sgoPorch(0, .3, 1.6, 'none', 0, { face: 'back', deckColour: '#7d6248', colour: '#7d6248' }),
      sgoDrain(.995, 'back'), sgoDrain(.625, 'back')],
    planting: [{ ...sgoBush(.4, 1.2, 1.1, '#4f7031', .8), face: 'back' }],
    entryWalk: sgoPave([[-523.1, 3425.2], [-520.4, 3425.2]], [.9, .9], 'gravel'),
  }],
]);

// ------------------------------------------------------------ Olive Street

// From the 1707 position. White single-wide end-on to Olive Street under a
// broad gable of white vertical boards that also covers the open carport to
// the east (dark board back wall, braced white posts), with a flat lean-to
// beyond. One black-shuttered sash in the street end between barn stars,
// white skirting; door and two sashes along the west side by a chain-link
// pen. The scanned ridge sits over the carport; the photo puts the gable
// apex over the house end.
sgoSurvey('Olive Street', [-170.55, 3060.3], [
  [1006325285, [1707, 1708, 1704], {
    style: { ...sgoHouse('#ecebe6', '#5f5c57'), form: 'mobile' },
    fit: { ...sgoBase(.6, '#dcdcd6', 'metal'), parts: [
      { heading: 'compass', c: [-163.0, 3037.9], w: 17.8, d: 7.1, angle: .018, type: 'gable', ridgeDir: .018, ridgeAt: [-163.0, 3037.9],
        continuous: true, eaves: [3.0, 2.45], eave: 2.45, ridge: 4.2, datum: 231.07 },
      { heading: 'compass', c: [-158.39, 3037.9], w: 17.8, d: 2.4, angle: .018, type: 'flat', eave: 2.45, ridge: 2.45, datum: 231.07 }] },
    add: [sgoSash(.18, .65, '#1f1f1f', 1.0, 1.0),
      { ...sgoGarage(.685, 5.4, '#5a4636', 'front', 7.0), h: 2.1, wallAt: [-160.19, 3046.84] },
      ...sgoLights('left', [.686, .93], .5, 1.0, 1.0), sgoDoor(.82, sgoWhite, .3, 'left'),
      sgoVent(.37, 2.85, 'front', .35, .3)],
    driveway: sgoDrive([[-160.2, 3047.4], [-160.2, 3052], [-160.2, 3057.5]], 5.4),
  }],
]);

// From the 1427 / 1429 position.
sgoSurvey('Olive Street', [-68.18, 3060.07], [
  // 1009 Olive. Small sage-green vinyl cottage under a brown shingle gable
  // (ridge east-west): a three-part window, lantern and white half-glass
  // door behind a dark-stained deck with rails across the whole front and
  // steps off the east end. The roof is carried over the scanned back notch.
  [644034650, [1427, 1428], {
    style: sgoHouse('#b9bcaa', '#7d7468'),
    fit: { ...sgoBase(.5, '#8b8a84'), roofOutline: [[-67.29, 3035.03], [-57.99, 3034.95], [-57.94, 3040.55], [-54.64, 3040.52], [-54.6, 3045.52], [-57.9, 3045.55], [-57.88, 3047.65], [-67.18, 3047.73]],
      parts: sections(1.5622, 229.96, [-62.58, 3041.34, 9.3, 12.7, 2.75, 4.8], [-56.42, 3043.04, 3.6, 5, 2.5, 2.8, 'shed', 'd', { eaves: [2.8, 2.5] }]) },
    add: [{ ...sgoSash(.22, 2.3, '#4b3a2e', .85, 1.2), layout: 'triple-vertical' }, sgoLamp(.5), { ...sgoDoor(.575, sgoWhite, .5), glass: true },
      sgoPorch(.02, .725, 2.4, 'none', 0, { colour: '#40362f', deckColour: '#75675a', railing: true, stepSide: 'right',
        stepRails: true, stepRailColour: '#4a3a2e' }),
      sgoDrain(.01)],
    driveway: sgoDrive([[-54.6, 3046.0], [-54.6, 3051.5], [-54.6, 3057.5]], 3.2, 'gravel'),
    outline: [[-66.98, 3035.33], [-58.28, 3035.25], [-58.24, 3040.75], [-54.94, 3040.72], [-54.9, 3045.32], [-58.2, 3045.35], [-58.18, 3047.35], [-66.88, 3047.43]],
  }],
  // Cream vinyl house with a brown shingle roof, east gable with a vent and
  // a hipped west end, dark grey shutters on three north sashes and one in
  // the gable wall. The small hip-roofed back entry beyond the scanned
  // outline is not modelled.
  [1066875956, [1429, 1430], {
    style: sgoHouse('#ddd4bd', '#7b6b5a'),
    fit: { ...sgoBase(.45, '#b4afa3'), parts: [
      // One ridge: the hip's ridge runs on under the gable part, which is open at its west end.
      { heading: 'compass', c: [-80.45, 3077.9], w: 12.3, d: 9.55, angle: 1.568, type: 'hip', ridgeDir: 1.568, eave: 3.08, ridge: 5.48,
        ridgeEnds: [[-81.83, 3077.9], [-75.0, 3077.9]], datum: 230.58 },
      { heading: 'compass', c: [-74.5, 3077.9], w: 5.6, d: 9.55, angle: 1.568, type: 'gable', ridgeDir: 1.568, eave: 3.08, ridge: 5.48,
        openEnd: [-77.3, 3077.9], datum: 230.58 }] },
    add: [...sgoLights('left', [.25, .5625, .83], .85, .95, 1.2, '#4b4d52'),
      sgoSash(.8, .75, '#4b4d52', .95, 1.2, 'back'), sgoVent(.5, 4.25, 'back', .3, .4)],
  }],
]);

// From the 1433 position. White clapboard house, grey shingles: a steep
// street gable with one blue-grey-shuttered sash, a hipped wing to the west
// with a side door over a timber stoop, a plain sash, two shuttered sashes
// and a small high light, and a shed-roofed porch on the east end with a
// black iron rail and white-railed steps down the side.
sgoSurvey('Olive Street', [-111.47, 3060.43], [
  [361959120, [1433, 1432], {
    style: sgoHouse('#f1f1ee', '#8f8f89'),
    fit: { ...sgoBase(.35, '#c9c7c0'), parts: [
      { heading: 'compass', c: [-121.35, 3041.75], w: 12.5, d: 8.5, angle: 1.532, type: 'hip', ridgeDir: 1.532, eave: 2.85, ridge: 4.4,
        datum: 231.4 },
      { heading: 'compass', c: [-126.5, 3043.6], w: 8.4, d: 5.8, angle: 1.532, type: 'hip', ridgeDir: 1.532, eave: 2.85, ridge: 4.2,
        datum: 231.4 },
      { heading: 'compass', c: [-120.25, 3041.9], w: 8.6, d: 4.2, angle: -.039, type: 'gable', ridgeDir: -.039, eave: 2.85, ridge: 4.8,
        datum: 231.4 }] },
    add: [sgoSash(.04, .55, null, 1.0, 1.0), sgoDoor(.108, '#f1f1ee', .3),
      sgoSash(.224, .7, '#5f6b7b', .9, 1.25), sgoSash(.346, .75, '#5f6b7b', .9, 1.25), sgoSash(.495, .65, null, 1.85, .4),
      sgoSash(.667, .7, '#5f6b7b', .9, 1.3), sgoDoor(.845, '#f1f1ee', .4), sgoSash(.93, .6, null, .95, 1.2),
      sgoPorch(.075, .14, 1.0, 'none', 0, { deckColour: '#9a978f', colour: '#9a978f' }),
      sgoPorch(.805, .995, 1.9, 'shed', 3, { postWidth: .12, colour: '#2b2b2b', postColour: '#ecebe6', roofRise: .3,
        railing: true, stepSide: 'right', stepRails: true, stepRailColour: sgoWhite }),
      sgoDrain(.53), sgoDrain(.8)],
    planting: [sgoBush(.82, 1.3, 1.3, '#56783a', .6), sgoBush(.74, 1.0, .6, '#4c6a30', 1.6)],
    entryWalk: sgoWalk([[-114.6, 3048.6], [-113.8, 3052.5], [-113.2, 3056.5]], .9),
  }],
]);

// From the 1597 position. White 1.5-storey hip-roof bungalow, dark grey
// shingles, the street porch set under the main roof across the east front
// on round white columns over brick piers, with a solid white rail, lattice
// skirt and timber steps; a small hipped dormer and four tall sashes on the north
// side over a high block foundation.
sgoSurvey('Olive Street', [-200.37, 3055.39], [
  [180834992, [1597, 1598, 1596], {
    style: { ...sgoHouse('#efefec', '#6d6a66'), form: 'bungalow' },
    fit: { ...sgoBase(.95, '#b7b3aa'), floor: 229.35,
      roofOutline: [[-232.98, 3079.52], [-233.09, 3068.72], [-217.69, 3068.57], [-217.58, 3079.37]],
      parts: sections(-0.0098, 229.35, [-225.33, 3074.04, 10.8, 15.4, 3.05, 6.1, 'hip', 'd', { ridgeEnds: [[-222.83, 3074.02], [-228.03, 3074.07]] }]) },
    add: [sgoSash(.32, .75, null, .8, 1.5), sgoSash(.583, .45, null, .8, 1.5), sgoDoor(.67, '#e6e4dc', .3),
      sgoSash(.865, .5, null, .8, 1.5),
      sgoPorch(0, .97, 2.3, 'main', 4, { surveyedSupports: true, eave: 2.8, datum: 229.35, colour: sgoWhite, postShape: 'round', postWidth: .3,
        postBase: { colour: '#8a4a3a', material: 'brick', width: .45, height: .85, toGrade: true },
        solidRail: true, railing: true, skirt: 'lattice', skirtColour: sgoWhite, deckColour: '#7a6a5a', stepAt: .2,
        stepRails: true, stepRailColour: '#6b4a36' }),
      ...sgoLights('right', [.077, .28], .8, .8, 1.5), ...sgoLights('right', [.444, .527], .6, .8, 1.5),
      { kind: 'dormer', face: 'right', pos: [-223.07, 3070.22], style: 'hip', w: 2.0, wallHeight: 1.6, windowWidth: .85, windowHeight: 1.1, windowPanes: [1, 1] }],
    planting: [{ ...sgoBush(.75, 1.4, 1.2, '#4e6e31', .6), face: 'right' }, sgoBush(.12, .8, .6, '#4f7a33', 2.6)],
    entryWalk: sgoWalk([[-213.2, 3077.2], [-211, 3077.2], [-208.6, 3077.2]], 1.0),
    outline: [[-232.58, 3079.11], [-232.68, 3069.11], [-220.18, 3068.99], [-220.08, 3078.99]],
  }],
]);

// From the 1483 position. Single-wide mobile on the north side: white
// metal walls over grey skirting under a near-flat dark roof, a grey-sided
// lean-to at the west end, two small high lights, a curtained window and a
// sash, a red door, and a railed timber deck. The scan's bump in front of
// the door is that deck, so the walls follow the roofed box only.
sgoSurvey('Green Street', [-288.82, 3397.56], [
  [254402423, [1483, 1478], {
    style: { ...sgoMetal('#ecebe6', '#4a4a4c'), form: 'mobile' },
    fit: { ...sgoBase(.7, '#9a9c9a', 'metal'), outlineWalls: false, parts: [
      { heading: 'compass', c: [-282.3, 3372.6], w: 18.6, d: 4.7, angle: 1.6, type: 'flat', eave: 3.1, ridge: 3.1, datum: 220.918 }] },
    add: [sgoCladding(0, .083, 'siding', '#a9aaa6', 2.6),
      { ...sgoSash(.273, .4, null, 1.35, .45), panes: [1, 1] }, { ...sgoSash(.357, .4, null, 1.35, .45), panes: [1, 1] },
      sgoSash(.484, 1.0, null, .85, 1.0), sgoSash(.649, 1.1, null, .85, 1.0), sgoDoor(.779, '#a3302a', .9),
      sgoPorch(.555, .85, 2.2, 'none', 0, { colour: '#7a6a58', deckColour: '#8a7a66', railing: true, stepSide: 'right' })],
  }],
]);

// From the 1752 position. White clapboard house under a slate-grey shingle
// gable roof, half hidden by a maple: a lower gabled wing at the west end
// with two sashes, a tall narrow light and two sashes in the main block, and
// on the east side a white-railed entry deck at the south corner, a door and
// a sash.
sgoSurvey('Green Street', [-0.49, 3392.56], [
  [920507575, [1752, 1745], {
    style: sgoHouse('#ecebe5', '#4f545c'),
    // Walls follow the two roof parts, so the wing's walls stop at its lower eave.
    fit: { ...sgoBase(.4, '#bdbab2'), outlineWalls: false, parts: [
      { heading: 'compass', c: [-29.18, 3375.1], w: 6.2, d: 9.4, angle: 1.546, type: 'gable', ridgeDir: 1.546, eave: 2.7, ridge: 4.0, datum: 227.379 },
      { heading: 'compass', c: [-21.38, 3375.0], w: 9.4, d: 9.4, angle: 1.546, type: 'gable', ridgeDir: 1.546, eave: 3.6, ridge: 5.5,
        datum: 227.379 }] },
    add: [sgoSash(.13, .8, null, .9, 1.2), sgoSash(.295, .8, null, .9, 1.2), sgoSash(.51, .55, null, .35, 1.9),
      sgoSash(.685, .85, null, .9, 1.35), sgoSash(.857, .75, null, .9, 1.35),
      sgoDoor(.17, sgoWhite, .9, 'right'), sgoDoor(.61, sgoWhite, .5, 'right'), sgoSash(.785, .9, null, .9, 1.3, 'right'),
      sgoPorch(.02, .3, 1.6, 'none', 0, { face: 'right', colour: sgoWhite, deckColour: '#cfcdc6', railing: true })],
    planting: [sgoBush(.25, 1.4, 1.0, '#4f7232', .6), sgoBush(.6, 2.4, .5, '#5a7a3a', .5),
      { ...sgoBush(.55, 2.2, 1.4, '#3f6a2c', .9), face: 'right' }],
  }],
]);

// From the 1500 position at the west end. Pale yellow vinyl house under
// green standing-seam roofs: the taller east block with a brick chimney and
// a white sash, its west gable showing over the lower west block, which has
// a white side door. Swing set and flowering shrubs in front.
sgoSurvey('Green Street', [-512.51, 3402.58], [
  [633187103, [1500, 1499], {
    style: sgoMetal('#ece6b6', '#5b7a60'),
    fit: { ...sgoBase(.35, '#a9a59a'), outlineWalls: false, parts: [
      { heading: 'compass', c: [-503.5, 3419.7], w: 7.9, d: 7.8, angle: 1.594, type: 'gable', ridgeDir: 1.594, ridgeAt: [-503.5, 3421.36],
        eave: 2.9, ridge: 4.3, datum: 213.509 },
      { heading: 'compass', c: [-511.2, 3419.5], w: 7.5, d: 7.8, angle: 1.594, type: 'gable', ridgeDir: 1.594, ridgeAt: [-511.2, 3421.36],
        eave: 2.45, ridge: 3.75, datum: 213.509 }] },
    add: [sgoSash(.035, .7, null, .9, 1.2), sgoSash(.39, .9, null, .9, 1.2), sgoDoor(.836, sgoWhite, .9),
      sgoDrain(.51), sgoDrain(.99),
      { kind: 'chimney', pos: [-505.0, 3421.0], w: .5, d: .5, aboveRoof: .6, colour: '#8a4a3a' }],
    planting: [sgoBush(.22, 1.2, .9, '#6b3b3e', .8), sgoBush(.3, 1.0, .6, '#4f7a33', .6)],
  }],
]);

// ------------------------------------------------------------ Smith Street

// From the 848 position (heading north up Williams Street's west edge).
sgoSurvey('Smith Street', [-46.52, 3260.88], [
  // White vinyl house under a green standing-seam roof, ridge along the
  // street, with a green-trimmed front gable porch at the west end (white
  // posts, dark green rails, brick-red pavers) over a half-glass door and a
  // small sash, a navy-shuttered sash mid-front, and an open flat-roofed
  // carport on white posts filling the east end beside the main gable wall.
  [946594517, [848], {
    style: sgoMetal('#efefea', '#5d8b5c'),
    fit: { ...sgoBase(.3, '#d8d8d2'), blankFaces: ['right'], parts: [
      { heading: 'compass', c: [-58.44, 3243.3], w: 7.3, d: 12.2, angle: 1.604, type: 'gable', ridgeDir: 1.604, eave: 2.44, ridge: 4.11,
        datum: 228.39, fasciaColour: '#3f6a48' },
      { heading: 'compass', c: [-52.34, 3243.5], w: 4.88, d: 12.2, angle: 1.604, type: 'flat', eave: 2.44, ridge: 2.44, datum: 228.39 }] },
    add: [sgoSash(.14, .6, null, .95, 1.1), sgoDoor(.25, '#f0f0ea', .45),
      sgoSash(.47, .6, '#2b3a55', .95, 1.2),
      { ...sgoGarage(.765, 4.0, '#d9d9d3', 'front', 8.0), h: 2.0, panels: [1, 1], wallAt: [-52.77, 3249.61] },
      sgoPorch(0, .31, 2.3, 'gable', 2, { postWidth: .16, colour: '#2f4a3c', postColour: sgoWhite, roofColour: '#5d8b5c',
        gableSiding: true, railing: true, concreteColour: '#a0685a' })],
    planting: [sgoBush(.4, .9, .7, '#557a36', .5)],
    driveway: sgoDrive([[-53.4, 3250.2], [-53.4, 3254.6], [-53.4, 3259.0]], 3.4, 'gravel'),
  }],
]);

// From the 1735 position at Smith and Williams. Pale grey clapboard
// bungalow under a grey-brown hip roof, two sashes on the Williams Street
// (west) front; on the Smith Street side a lower hip-roofed porch on brick
// piers with black iron columns, railing and concrete steps, a sash and a
// door behind it and a second sash under the porch roof. The double garage
// to the east is a separate building.
sgoSurvey('Smith Street', [-3.24, 3261.61], [
  [943184629, [1735, 1737], {
    style: sgoHouse('#dfe2de', '#6f675f'),
    fit: sgoBase(.55, '#9b978d'),
    add: [sgoSash(.234, .9, null, .95, 1.4), sgoSash(.78, .9, null, .95, 1.4),
      sgoSash(.164, .75, null, .95, 1.3, 'right'), sgoDoor(.25, '#e6e4dc', .45, 'right'), sgoSash(.465, 1.0, null, 1.05, 1.1, 'right'),
      sgoPorch(.11, .86, 2.2, 'shed', 2, { face: 'right', postWidth: .14, colour: '#262626', postColour: '#262626',
        postBase: { colour: '#8a4a3a', material: 'brick', width: .5, height: .9, toGrade: true }, railing: true,
        roofColour: '#6f675f', hipped: true, stepAt: .74, stepRails: true, stepRailColour: '#262626', concreteColour: '#a8a49b' }),
      sgoDrain(.86, 'right')],
    planting: [sgoBush(.02, 1.6, 1.6, '#4f6e33', 1.2)],
  }],
]);

// ------------------------------------------------------------ Church and Vine

// From the 2089 position (Church Street, looking south-east). Grey-green
// vinyl bungalow, its dark green shingle gable to the street with a small
// vent, a wide sash, a storm door and a sash behind a hip-roofed porch on
// four thin dark iron columns over a concrete slab; the south end of the
// front behind the porch is red brick. Two sashes on the north side.
sgoSurvey('Church Street', [297.32, 2483.97], [
  [246139388, [2089, 2087, 2090], {
    style: sgoHouse('#b9bfb3', '#3f4a40'),
    fit: sgoBase(.5, '#8f8c84'),
    add: [sgoSash(.18, 1.1, null, .9, 1.4), sgoDoor(.34, '#3d3d3a', .45), sgoSash(.56, .9, null, .9, 1.4),
      sgoCladding(.74, 1.0, 'brick', '#8c4a3c', 2.45), sgoVent(.34, 3.85, 'front', .3, .35), sgoDrain(.39),
      sgoPorch(0, .86, 2.0, 'shed', 4, { postWidth: .1, colour: sgoWhite, postColour: '#45443f', roofColour: '#3f4a40',
        roofRise: .45, concreteColour: '#aaa79f', hipped: true }),
      ...sgoLights('left', [.25, .745], .85, .9, 1.4)],
    planting: [sgoBush(.5, .8, .5, '#5b7a3a', .3)],
  }],
]);

// From the 210 position (Vine Street, looking east). Blue-grey vinyl ranch
// under a charcoal shingle hip roof with a cross gable over the north half
// of the front: two white-shuttered sashes in the gable wing, a white storm
// door with a lantern, and a three-part window under a brown awning on a
// low timber deck. Grey painted foundation; concrete drive to the south.
sgoSurvey('Vine Street', [431.02, 1781.97], [
  [1063131046, [210], {
    style: sgoHouse('#aeb7c3', '#4b4b4d'),
    fit: { ...sgoBase(.5, '#8e8e8b'), parts: [
      { heading: 'compass', c: [451.1, 1783.2], w: 13.3, d: 9.6, angle: 3.123, type: 'hip', ridgeDir: 3.123, eave: 3.3, ridge: 5.3, datum: 235.902 },
      { heading: 'compass', c: [448.7, 1780.5], w: 5.0, d: 7.6, angle: 1.552, type: 'gable', ridgeDir: 1.552, eave: 3.3, ridge: 4.94,
        datum: 235.902 }] },
    add: [sgoSash(.185, .8, '#f2f2ee', .9, 1.25), sgoSash(.395, .8, '#f2f2ee', .9, 1.25),
      sgoDoor(.61, '#f2f2ee', .95), sgoLamp(.657),
      { ...sgoPicture(.84, 2.3, .95, 1.0), awning: { colour: '#6f5d52', valanceColour: '#efefe9', depth: .7, drop: .4, valance: .16 } },
      sgoPorch(.555, .93, 1.6, 'none', 0, { colour: '#8a7258', deckColour: '#9a8266', railing: false })],
    driveway: sgoDrive([[440.6, 1792.6], [446.0, 1792.6], [452.0, 1792.6]], 3.2),
  }],
]);

// ------------------------------------------------------------ Conn Street

// From the 693 position (Conn Street, looking east). Single-wide mobile:
// white metal walls under a dark brown top band and a pale metal roof,
// black sheeting round the base; a brown-framed double sash and a small
// sash on the south side, the white door and timber steps at the east end.
sgoSurvey('Conn Street', [541.47, 2629.23], [
  [829934801, [693, 696], {
    style: { ...sgoMetal('#ecebe6', '#cfcfca'), form: 'mobile' },
    fit: { ...sgoBase(.75, '#232326', 'metal'), blankFaces: ['front'] },
    add: [{ ...sgoSash(.3, 1.3, null, .75, 1.0, 'right'), frame: '#6b4f3c' },
      { ...sgoSash(.52, .7, null, .95, .75, 'right'), frame: '#6b4f3c' }, sgoDoor(.79, sgoWhite, .9, 'right'),
      sgoPorch(.75, .87, 1.2, 'none', 0, { face: 'right', colour: '#7a6a58', deckColour: '#8a7a66', railing: true }),
      ...['right', 'front'].map(face => ({ kind: 'wall-trim', face, from: [.002, 2.05], to: [.998, 2.05], w: .3,
        colour: '#6b4f3c' }))],
  }],
]);

// From the 1959 position (Conn Street, looking south-west). One-and-a-half
// storey white clapboard bungalow with its steep gable to Conn Street: a
// two-light window and three small vents in the gable, and a full-width
// screened porch under a brown shingle hipped roof, standing on brick piers,
// with red-painted steps and rails to a red screen door.
sgoSurvey('Conn Street', [541.05, 2659.21], [
  [801441628, [1959, 1980], {
    style: sgoHouse('#efefea', '#6d655d'),
    // The porch deck stands about eight risers above the Conn Street lawn.
    fit: { ...sgoBase(.85, '#9a968c', 'block'), floor: 229.25 },
    add: [sgoDoor(.3, '#7a3a2a', .5, 'left'), { ...sgoSash(.505, .85, null, 4.55, .7, 'left'), gable: true },
      ...[[.5, 5.7, .28, .3], [.245, 3.65, .3, .35], [.79, 3.75, .3, .35]]
        .map(([u, y, w, h]) => ({ ...sgoVent(u, y, 'left', w, h), shape: 'rect' })),
      sgoPorch(0, 1, 2.4, 'shed', 4, { face: 'left', postWidth: .2, colour: '#6f8f78', postColour: '#e8e8e2',
        roofColour: '#6d655d', roofRise: 1.0, screen: [0, 1], hipped: true,
        postBase: { colour: '#8a4a3a', material: 'brick', width: .55, height: 1.0, toGrade: true },
        stepAt: .36, stepRails: true, stepRailColour: '#8a3a2a', deckColour: '#8a3a2a' })],
  }],
]);

// From the 1961 position (Conn Street, looking north-west). Single-wide
// mobile in tan vinyl with a brown band above white skirting under a pale
// metal roof: sashes, two small high lights, a white door behind a railed
// timber deck, and a tall sash in the south end.
sgoSurvey('Conn Street', [541.51, 2726.52], [
  [844669489, [1961, 1960], {
    style: { ...sgoMetal('#c8b896', '#dcdcd6'), form: 'mobile' },
    fit: sgoBase(.75, '#e9e9e4', 'metal'),
    add: [sgoSash(.255, .95, null, .8, 1.1), { ...sgoSash(.41, .45, null, 1.25, .5), frame: '#8a6c45' },
      sgoSash(.548, .8, null, .8, 1.1), sgoDoor(.658, sgoWhite, .9), sgoSash(.77, .9, null, .8, 1.1),
      { ...sgoSash(.92, .4, null, 1.25, .5), frame: '#8a6c45' },
      sgoPorch(.52, .83, 2.2, 'none', 0, { colour: '#8a7a5c', deckColour: '#9a8a6c', railing: true }),
      sgoSash(.4, .6, null, .9, 1.3, 'left'),
      ...['front', 'left'].map(face => ({ kind: 'wall-trim', face, from: [.002, .2], to: [.998, .2], w: .3,
        colour: '#8a6c45' }))],
    planting: [sgoBush(.86, 1.0, 1.0, '#4f7a33', .9)],
  }],
]);

// ------------------------------------------------------------ Madison Street

// From the 2092 position (Madison Street, looking south-south-west). "615":
// small white vinyl cottage under a low pale grey gable to Madison with a
// rectangular vent at the peak. An enclosed gabled entry vestibule at the
// east end holds a white storm door over two timber steps; one sash and the
// meter to the west. The scan puts the ridge 1.7 m east of where the photo
// shows the peak, so the ridge is set from the photo.
sgoSurvey('Madison Street', [337.7, 2457.65], [
  [607988104, [2092], {
    style: sgoHouse('#efefea', '#9b9a94'),
    fit: { ...sgoBase(.3, '#a6a39b'), parts: [
      { heading: 'compass', c: [333.4, 2475.3], w: 8.9, d: 8.7, angle: .021, type: 'gable', ridgeDir: .021,
        ridgeAt: [332.8, 2475.3], eave: 2.9, ridge: 3.8, datum: 235.002 }] },
    add: [sgoPorch(.09, .26, 1.3, 'gable', 0, { enclosed: true, roofRise: .3, colour: sgoWhite, doorColour: '#f4f4f0',
        doorGlass: true, doorWidth: .82, deckColour: '#6f6458', concreteColour: '#a8a49b' }),
      sgoSash(.835, .75, null, 1.0, 1.3), { ...sgoVent(.46, 2.95, 'front', .4, .28), shape: 'rect' },
      sgoDrain(.995), sgoDrain(.005)],
    planting: [sgoBush(.95, 1.0, .8, '#4f6d32', .5)],
  }],
]);

// Candidates left unfitted [photos]:
// Not houses (left to the other passes): 94824073 [2086] pole barn.
//   1014987965 [622] now a steel shop.   34372654 [2015 2010] trailer and storage lot.
//   542409034 [2019] and 269679725 [2020 2018] metal shops.   1026501641 [1950 1953] tow
//   shop.   177905283 [1955] workshop.   910007212 [696] metal building.   554564783 [403]
//   storage.   541864515 [1258] Quonset.   780096023 [1704 1708] pole building.
//   1058940106 [1708] and 41509119 [1479] sheds.   650169326 [653 1428] metal garage.
//   249172246 [1757] brick works (dec21-south-photo-scenes.js).   184131555 and
//   586722573 [2134 2137] metal storage.   517004320 [2138] alley garage.   1070412482 [1469] garage.   72795455
//   [848] white pole barn.   703693265 [210] brick apartment block.   106979106 [454]
//   flat metal box whose outline takes in its carports; its use is unclear.
// Hidden: 1040018100 [695], 163182940 [1498 1497], 324735702 [1751], 453514270
//   [1598 1596], 921210293 [1499 1500] behind vehicles and trees, 695491910 [848 1738]
//   behind a tree and shrubs.
// Unresolved: 80176785 [2085 2087] mostly behind a maple, and the scanned parts put
//   the tall gable over what the photo shows as a low sunroom.
// Garages (kind garage): 170452239 401903065 919353796 936761720 757282923 339246294.

export const southGreenOliveIds = [...sgoHomes.keys()];

export const southGreenOlivePass = {
  name: 'Green, Olive, Vine, Church, Conn, Madison and Smith Streets',
  fit(b) {
    const spec = sgoHomes.get(b?.id);
    if (!spec || b.kind !== 'house' || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    return sgoApplyStreetFit(b, spec);
  },
};
