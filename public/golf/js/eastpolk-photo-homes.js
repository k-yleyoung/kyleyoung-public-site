// Polk Street east of Jefferson toward Woodward, plus the Jefferson corner.
// Chillicothe Street References 2475-2509; the first listed view is the
// principal one. Measured footprints are kept; roofParts are kept except
// where the photos show a different roof form, which is re-pitched on the
// same plan (fit.parts).
// Not fitted: 841527944 (screened by the twin maples in 2493/2496/2498 and
// indistinct from 275611997 in 2489).
import { frontage as epFrontage, applyStreetFit as epApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, porch as kitPorch, door as kitDoor, triple, sash as kitSash, vent, lights, drain as kitDrain, glass, pair } from './photo-kit.js';

const { white: epWhite, coal: epCoal, sash: epSash, picture: epPicture, door: epDoor, lamp: epLamp,
  drain: epDrain, porch: epPorch, garage: epGarage, bed: epBed, bush: epBush, row: epRow,
  siding: epSiding } = epFrontage;

const epPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const epFootpath = path => epPave(path, path.map(() => 1.05));
const epLights = (face, us, w = .9, y = .92, h = 1.22, shutters = null) =>
  us.map(u => epSash(u, w, shutters, y, h, face));
const epTop = (u, w, y, h, face = 'front') => ({ ...epSash(u, w, null, y, h, face), gable: true });
const epVent = (u, y, face = 'front') => ({ kind: 'gable-vent', face, u, y, w: .44, h: .48 });
const epStack = (pos, datum, height, w = .64) => ({ kind: 'chimney', pos, datum, height, w, d: .56,
  material: 'brick', colour: '#8e4d3c', capColour: '#a29f96' });
const epMetal = (wall, roof, trim) => ({ ...epSiding(wall, roof, trim), roofMaterial: 'metal', metalPanelWidth: .4 });
const epFound = (height, colour = '#9a978e', material = 'concrete') => ({ height, material, colour });
const epBrickPier = (colour = '#8a4b3b', height = .95) =>
  ({ colour, material: 'brick', width: .52, height, toGrade: true });
// Same measured plan and heights, re-pitched to the roof form seen in the photos.
const epRepitch = (part, type, extra = {}) => ({ ...part, type, ...extra });

const epHomes = new Map();
function epSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) epHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// North side of Polk at Jefferson (2479/2475). South front.
epSurvey('Polk Street', [744.83, 1340.15], [
  // White cottage under a pale grey roof: forward gable over the east wing
  // with a hipped porch on four white posts, brick chimney at the east.
  [113592257, [2479, 2475], {
    style: epSiding('#eeefea', '#959a9a'),
    fit: { foundation: epFound(.45) },
    add: [epPorch(.4, .98, 2.0, 'shed', 4, { hipped: true, postWidth: .14, colour: epWhite, postColour: epWhite,
        deckColour: '#8d8a82', roofColour: '#959a9a' }),
      epDoor(.62, epWhite, .5), epLamp(.67), epSash(.18, .86, null, .95, 1.2),
      epSash(.48, .86, null, .95, 1.2), epSash(.86, .86, null, .95, 1.2), epVent(.69, 2.29),
      epStack([745.6, 1312.4], 241.15, 7.3),
      epDrain(.01), epDrain(.375), epDrain(.99),
      ...epLights('left', [.3, .7]), ...epLights('right', [.3, .7])],
    planting: [epBush(.08, 1.1, .8, '#4c6a33', .8), epBush(.9, 1.0, .8, '#4f6d36', 2.4)],
    entryWalk: epFootpath([[742.0, 1326.6], [742.0, 1330.2], [742.0, 1334.0]]),
  }],
]);

// West side of Jefferson south of Polk (2478/2477). East front.
epSurvey('Jefferson Street', [765.57, 1340.11], [
  // White cottage, front gable behind a full-width hipped porch in dark
  // shingles. White kneewall with lattice skirt; posts stand on green
  // boxed bases. Dark door right of centre.
  [557833332, [2478, 2477], {
    style: epSiding('#f0f0eb', '#55595a'),
    fit: { foundation: epFound(.5, '#8f8c84'), parts: sections(-0.2532, 242.15, [757.45, 1359.67, 3.4, 9.4, 3, 5.55, 'gable', 'w', { gableColour: '#55595a' }], [756.55, 1356.19, 4, 9.4, 3, 5.55], [756.97, 1354.84, 5, 8.5, 2.7, 3.85, 'gable', 'd']), roofOutline: [[753.32, 1362.49], [751.5, 1355.43], [752.66, 1355.13], [752.23, 1353.48], [760.46, 1351.35], [761.71, 1356.19], [761.42, 1356.27], [762.42, 1360.14]] },
    add: [epPorch(.0, .93, 2.3, 'main', 3, { face: 'right', surveyedSupports: true, eave: 2.6, datum: 242.15, railing: true, solidRail: true, postWidth: .3, colour: epWhite, postColour: epWhite, deckColour: '#8a877f', skirt: 'lattice', skirtColour: '#4a4d4a', postBase: { colour: '#2f5c47', material: 'stone', width: .55, height: .95, toGrade: true } }), epDoor(.58, '#4a3a33', .55, 'right'), epSash(.36, .95, null, .8, 1.4, 'right'), epSash(.86, .8, null, .95, 1.25, 'right'), epSash(.3, .8, null, .95, 1.2), epSash(.8, .8, null, .95, 1.2), glass('left', .22, 1.5, 1.6, .45), pair(.54, 1.5, .95, 1.35, 'left'), kitSash(.83, .9, null, .9, 1.4, 'left'), epDrain(.01), epDrain(.99)],
    planting: [epBush(.3, 1.0, .6, '#4c6a33', .5)],
    outline: [[753.71, 1361.98], [752.23, 1356.27], [760.56, 1354.12], [762.03, 1359.83]],
  }],
]);

// North side of Polk, Jefferson to the alley (2483/2484/2482/2480). South fronts.
epSurvey('Polk Street', [786.12, 1340.14], [
  // White front-gable cottage. Bracketed gable hood over the door, three
  // shuttered sashes to the west, red-stained deck with railing, open
  // carport under the low east wing.
  [243591894, [2483, 2484, 2480], {
    style: epSiding('#f1f1ec', '#7d7b6c'),
    fit: { foundation: epFound(.38) },
    add: [epPorch(.02, .6, 2.3, 'none', 0, { railing: true, stepRails: true, colour: '#9b4a3a',
        deckColour: '#8e4535', postColour: '#9b4a3a' }),
      epPorch(.37, .51, .9, 'gable', 0, { roofOnly: true, roofRise: .55, colour: epWhite, gableMaterial: 'siding',
        gableColour: epWhite, gableFill: true }),
      epDoor(.44, '#3f3733', .5), epLamp(.36),
      epSash(.12, .55, null, .95, 1.2), epSash(.2, .55, null, .95, 1.2), epSash(.28, .55, epCoal, .95, 1.2),
      epVent(.47, 3.8), epSash(.82, .7, null, 1.1, .7),
      epDrain(.01), epDrain(.64), epDrain(.99),
      ...epLights('left', [.3, .7]), ...epLights('right', [.25, .55])],
    planting: [epBush(.55, .8, .6, '#4a6633', .6)],
    driveway: epPave([[781.8, 1336.2], [781.8, 1328.0], [781.8, 1319.4]], [3.2, 3.0, 3.0]),
  }],
  // White front-gable bungalow (hip footprint re-pitched as gable). Deep
  // porch under the gable on brick piers with timber posts, steps right of
  // centre, exterior brick chimney on the east wall.
  [158002714, [2483, 2482], {
    style: epSiding('#eeeee8', '#4e5a5b'),
    fit: { parts: [epRepitch({ c: [792.5, 1315.4], w: 15.8, d: 8.8, angle: 3.103, eave: 3.7, ridge: 6.2,
        ridgeDir: 3.103, datum: 243.198 }, 'gable')], foundation: epFound(.6, '#8a4b3b', 'brick') },
    add: [epPorch(.02, .98, 2.4, 'gable', 3, { roofRise: 1.6, railing: true, postWidth: .2, colour: epWhite,
        postColour: '#76563d', deckColour: '#8b877e', gableMaterial: 'siding', gableColour: '#eeeee8', gableFill: true,
        postBase: epBrickPier() }),
      epDoor(.6, epWhite, .5), epLamp(.68), epSash(.3, 1.3, null, .9, 1.3), epSash(.82, .85, null, .95, 1.2),
      epVent(.5, 4.6), epStack([796.4, 1313.0], 243.2, 7.3),
      epDrain(.01), epDrain(.99), ...epLights('left', [.25, .5, .8]), ...epLights('right', [.3, .6, .85])],
    planting: [...epRow([.12, .3], 1.4, .9, '#4b6a32', 1.0), epBush(.86, 1.6, 1.0, '#4d6c34', 1.0)],
    entryWalk: epFootpath([[793.4, 1326.0], [793.4, 1330.0], [792.4, 1334.4]]),
  }],
  // Two-storey white frame house behind the street maple. Exterior brick
  // chimney up the west wall, shed porch across the forward block.
  [397134267, [2482, 2484, 2483], {
    style: epSiding('#efefea', '#7a7c72'),
    fit: { foundation: epFound(.5), parts: sections(1.5522, 244.0, [807.34, 1310.62, 9.4, 14.2, 6.1, 8.6, 'gable', 'd'], [814.17, 1309.5, 4.7, 12.2, 2.8, 3.85, 'shed', 'd', { eaves: [3.85, 2.8] }]), roofOutline: [[802.41, 1303.51], [816.51, 1303.25], [816.74, 1315.65], [812.24, 1315.73], [812.28, 1317.73], [802.68, 1317.91]] },
    add: [epPorch(0, .66, 2.8, 'shed', 4, { postWidth: .15, roofRise: .35, colour: epWhite, postColour: epWhite,
        roofColour: '#7a7c72', deckColour: '#8c887f' }),
      epDoor(.36, epWhite, .5), epLamp(.43), epSash(.13, .85, null, .95, 1.4), epSash(.54, .85, null, .95, 1.4),
      epSash(.84, .85, null, .95, 1.25), epSash(.15, .85, null, 3.9, 1.35), epSash(.51, .85, null, 3.9, 1.35), epVent(.33, 7.2),
      epStack([803.58, 1312.69], 243.67, 9.2, .8),
      epDrain(.01), epDrain(.655), epDrain(.99),
      ...epLights('left', [.4, .75]), ...epLights('left', [.3, .7], .85, 3.9, 1.35), ...epLights('right', [.3, .7])],
    planting: [epBush(.7, 1.6, 1.1, '#4a6731', 1.0)],
    outline: [[802.92, 1303.9], [815.91, 1303.66], [816.13, 1315.16], [811.73, 1315.24], [811.77, 1317.24], [803.17, 1317.4]],
  }],
]);

// South side of Polk east of Jefferson (2481). West front with the turret.
epSurvey('Polk Street', [786.12, 1340.14], [
  // Navy shingle Victorian with yellow trim: corner turret spire, gabled
  // entry porch on brick posts with railed steps, attic light in the gable.
  [587711816, [2481], {
    front: 5.287,
    // The scan separates the low left wing from the main ridge and
    // the tall narrow peak at the far right of the front elevation.
    style: { ...epSiding('#414959', '#77787c', '#d9c35c'),
      wall2: { where:'gables', material:'siding', colour:'#ddd8be' } },
    fit: { floor:244.3, surveyedRoofOutline:true, parts: [
      { c: [794.88, 1364.892], w: 8.32, d: 10.3, angle: .578, eave: 7.55, ridge: 11.65, type: 'gable',
        ridgeDir: .578, ridgeAt: [795.525, 1365.312], datum: 243.217 },
      { c: [797.19, 1359.521], w: 3.28, d: 8.3, angle: .578, eave: 7.65, ridge: 7.65, type: 'flat',
        ridgeDir: 2.149, datum:243.217, continuous:true },
      { c: [793.56, 1370.979], w: 3.36, d: 5.87, angle: .578, eave: 7.25, ridge: 9.36, type: 'hip',
        ridgeDir: 2.149, datum:243.217, continuous:true },
      { c: [792.69, 1363.344], w: 5.04, d: 4.94, angle: .578, eave: 7.6, ridge: 10.36, type: 'gable',
        ridgeDir: 2.149, ridgeAt: [792.69, 1363.344], datum:243.217 },
      { c: [789.702, 1366.241], w: 3.09, d: 3.1, angle: .578, ridgeDir: .578, eave: 7.63, ridge: 13.15, type: 'spire',
        datum: 243.217, continuous: true, roofColour: '#303437' }],
      foundation: epFound(1.12, '#63514b', 'brick') },
    add: [epPorch(.33, .60, 2.25, 'gable', 2, { roofRise: 1.55, roofTieIn: .3, stepRails: true, postWidth: .235,
        postBase:epBrickPier('#8c513b',1.38), railing:true, treadWidth:1.55, colour: '#d9c35c',
        postColour: '#a17d60', deckColour: '#91857d', gableMaterial: 'siding',
        gableColour: '#414959', stepRailColour: '#835448' }),
      epDoor(.465, '#5a4030', .5), epLamp(.395), epSash(.12, 1.04, null, 1.02, 1.26),
      epSash(.291, 1.16, null, .86, 1.52), epSash(.291, 1.16, null, 4.04, 1.61),
      epSash(.12, 1.04, null, 4.04, 1.5), epSash(.398, .77, null, 4.17, 1.32), epSash(.59, .77, null, 4.17, 1.32),
      epSash(.708, .8, null, 4.06, 1.66), epSash(.806, .8, null, 4.06, 1.66),
      epTop(.487, .84, 6.54, 1.18),
      epStack([798.562, 1363.293], 243.217, 12.45, .64),
      epDrain(.022), epDrain(.223), epDrain(.849),
      ...epLights('left', [.38,.64], .84, 1.0, 1.4), ...epLights('left', [.38,.64], .84, 4.0, 1.35),
      ...epLights('right', [.3, .7], .85, 1.0, 1.4), ...epLights('right', [.3, .7], .85, 4.0, 1.35),
      ...epLights('back', [.3, .7], .85, 4.0, 1.35)],
  }],
]);

// South side of Polk, alley to Woodward (2488/2492). West entry.
epSurvey('Polk Street', [816.97, 1340.22], [
  // Tan vinyl cottage under a grey standing-seam gable (hip re-pitched).
  // Teal-shuttered windows, teal gable hood over the door above stone-faced
  // steps; paired window with an awning in the north gable end.
  [1025193971, [2488, 2492], {
    front: 4.694,
    style: { ...epMetal('#d4cbb4', '#a7abae'), wallColour: '#c9c2b2' },
    fit: { parts: sections(3.1232, 244.41, [827.7, 1355.7, 8.4, 6.6, 3, 5.8, 'gable', 'd'], [827.94, 1363.65, 7.9, 5.8, 3.7, 5.7]), foundation: epFound(.7, '#a8a49a') },
    add: [kitPorch(.02, .34, 1.2, 'gable', 0, { face: 'left', roofRise: .7, colour: '#74a8a2', gableMaterial: 'siding', gableColour: '#8fa9a6', gableFill: true, deckColour: '#a8a49a' }), kitDoor(.18, '#eeeeea', .5, 'left'), { ...triple(.63, 2.3, 1, 1.35, 'left'), shutters: '#5f9e98' }, { ...kitSash(.17, 1.2, null, 1, 1.45), panes: [2, 3] }, { ...kitSash(.4, .9, null, 1, 1.2), awning: { colour: '#b9b2a2' } }, { ...kitSash(.62, .9, null, 1, 1.2), awning: { colour: '#b9b2a2' } }, kitSash(.85, .9, null, 1, 1.2), vent(.262, 4.6), ...lights('back', [.3, .7]), ...lights('right', [.35, .7]),
      kitDrain(.985)],
    }],
]);

// North side of Polk toward Woodward (2495/2497/2500). South fronts.
epSurvey('Polk Street', [850.65, 1339.37], [
  // Greige siding under a maroon standing-seam roof. Attached garage at
  // the west, forward gable with a shuttered light, timber porch with
  // railing and lattice skirt across the east half.
  [1064554256, [2495, 2497, 2500], {
    style: epMetal('#cac3ae', '#b08e8d'),
    fit: { foundation: epFound(.4), parts: sections(1.5452, 244.74, [855.74, 1318.91, 14.5, 7.5, 2.8, 4.7], [859.63, 1316.36, 6, 4.8, 4.5, 6.7], [859.81, 1311.7, 6.2, 5.7, 2.5, 4.2, 'gable', 'd'], [856.31, 1319.74, 4.8, 6, 3.1, 5.3, 'gable', 'd', { stepWalls: true }]) },
    add: [epGarage(.2, 3.0, epWhite),
      epPorch(.4, .86, 2.2, 'shed', 3, { railing: true, roofRise: .3, postWidth: .13, colour: '#7a4f38',
        postColour: epWhite, deckColour: '#7a4f38', roofColour: '#b08e8d', skirtColour: '#e4e2dc' }),
      epDoor(.44, '#6a2f35', .5), epLamp(.5), epSash(.6, .9, null, .95, 1.2), epSash(.9, .9, null, .95, 1.2),
      epDrain(.01), epDrain(.99),
      ...epLights('left', [.4, .75]), ...epLights('right', [.3, .7]),
      { ...epSash(.53, .9, null, 3.3, .6), gable: true }],
    planting: [epBed(.7, 2.4, .6, 5, '#d36a8a', .3), epBush(.02, .8, .7, '#4b6a33', .6)],
    driveway: epPave([[851.4, 1335.8], [851.4, 1330.0], [851.4, 1323.8]], [3.4, 3.2, 3.2]),
  }],
]);

epSurvey('Polk Street', [861.63, 1338.5], [
  // White cottage under a bright blue standing-seam roof, red brick
  // chimney, timber deck with railed steps and a blue shed hood at the door.
  [56276924, [2500, 2495, 2497], {
    style: epMetal('#f2f2ee', '#6d8bb8'),
    fit: { foundation: epFound(.42) },
    add: [epPorch(.46, .98, 2.4, 'none', 0, { railing: true, stepRails: true, colour: '#7a5a3e',
        deckColour: '#7a5a3e', postColour: '#7a5a3e' }),
      epPorch(.63, .81, 1.0, 'shed', 0, { roofOnly: true, roofRise: .25, colour: epWhite, roofColour: '#6d8bb8' }),
      epDoor(.72, epWhite, .5), epSash(.55, .9, null, .95, 1.25), epSash(.88, .8, null, 1.0, 1.15),
      epSash(.14, .8, null, 1.0, 1.15), epStack([872.8, 1316.4], 244.58, 6.1),
      epDrain(.01), epDrain(.99), ...epLights('left', [.3, .7]), ...epLights('right', [.35, .7])],
    planting: [epBush(.2, .8, .6, '#4e6b35', .5)],
    entryWalk: epFootpath([[873.6, 1326.2], [873.6, 1330.2], [873.6, 1334.2]]),
  }],
  // Blue-grey 1.5-storey: broad west gable with a triple attic light, brick
  // chimney, porch on brick piers with white columns at the north-west.
  [718273144, [2501, 2499], {
    style: { ...epSiding('#6b7787', '#4b5157'), form: 'one-and-half' },
    fit: { foundation: epFound(.5, '#8f8b82'), parts: sections(-1.597, 244.63, [889.95, 1355.35, 8.2, 10.6, 3, 7.75]) },
    add: [epPorch(0, 1, 2.3, 'shed', 4, { railing: true, roofRise: 1.0, postWidth: .34, colour: '#3a3532', postColour: epWhite, deckColour: '#5d5f63', roofColour: '#4b5157',
        stepAt: .5, stepWidth: 1.8, postBase: { colour: '#56606d', material: 'siding', width: .6, height: .85, toGrade: true }, eave: 2.4, datum: 243.94 }),
      { ...epDoor(.47, '#33302e', .5), h: 2.1 }, epSash(.24, 1.1, epCoal, .8, 1.4), epSash(.72, 1.1, epCoal, .8, 1.4),
      
      epDrain(.01), epDrain(.99), ...[.42, .5, .58].map(u => epTop(u, .78, 4.9, 1.0, 'right')),
      ...epLights('right', [.25, .72], .9, 1.0, 1.25, epCoal), ...epLights('left', [.3, .7]),
      { kind: 'dormer', face: 'front', pos: [890.04, 1350.85], style: 'shed', w: 5.0, wallHeight: 2.1, windowPanes: [4, 1], windowWidth: 3.4, windowHeight: 1.2, windowShutters: '#33302e' },
      epStack([893.1, 1353.37], 244.377, 9.3)],
    planting: [epBush(.1, 1.0, .7, '#4c6a33', .5)],
    entryWalk: epFootpath([[887.5, 1346.9], [887.5, 1345.6], [887.5, 1344.2]]),
    outline: [[894.19, 1360.54], [885.99, 1360.76], [885.72, 1350.16], [893.91, 1349.95]],
  }],
]);

// Woodward corner lot (2502/2499/2501). West front on Woodward.
epSurvey('Woodward Street', [847.36, 1361.39], [
  // Green metal-clad workshop house under a red standing-seam gable with
  // red-orange trim. Overhead door and side door in the north gable to Polk.
  [281050553, [2502, 2499, 2501], {
    style: epMetal('#657574', '#ac7870', '#c2532f'),
    fit: { foundation: epFound(.15) },
    add: [epSash(.88, .9, null, 2.1, .7), epDrain(.01), epDrain(.99),
      epGarage(.56, 2.8, epWhite, 'left'), epDoor(.14, '#b0452f', .9, 'left'),
      epVent(.5, 4.3, 'left'), ...epLights('back', [.5])],
    driveway: epPave([[872.2, 1343.6], [872.2, 1352.0], [872.2, 1361.8]], [3.4, 3.2, 3.2]),
  }],
]);

export const eastpolkPhotoIds = [...epHomes.keys()];

export function eastpolkPhotoFit(b) {
  const spec = epHomes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit?.streetReference) return b;
  const base = Number.isFinite(spec.front) ? { ...b, front: spec.front } : b;
  const revised = epApplyStreetFit(base, spec);
  return revised === base ? b : revised;
}
