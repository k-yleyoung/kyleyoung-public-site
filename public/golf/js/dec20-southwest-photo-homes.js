// South-west homes and shops: 3rd, Williams, 2nd, Samuel, Cowgill, East and
// Cherry Streets and the shops between Cherry and Curtis, fitted to
// Chillicothe Street References (December 20 pass). The first listed view of
// each building is the principal photo it was compared against in a render
// from the same pano. Measured outlines, roof parts and fronts are kept; a
// fit.parts override is used only where the photos plainly show a roof the
// measured part does not (same datum). u runs from the viewer's left while
// facing each wall (left wall: from the back corner, right wall: from the
// front corner). Openings on long walls were placed from the photo with the
// pano camera nudged until the photographed corners lined up (tools/wallu.py
// in the evidence folder). Sign boards are drawn blank.
//
// Industrial ids that south-workshops models as generic roll-up shops lose
// that inferred `workshop` model once their photographed walls are fitted.
//
// Targets left alone:
// - Drawn by other modules: 519184126, 932496395, 429843175, 658491041
//   (washington-district), 428917596 (washington-south), 818711154 and its
//   canopy 130922980 (service venue), 261980550 (south-workshops, view 1372).
// - Gone in 2026 photos (lawn in 1250, 1252, 1253): 128223171, 823003980,
//   823003518.
// - 645458828 and 534804400 are gone: the 7th Heaven store at Second and
//   Washington stands across both lots; the round-three south pass
//   (dec21-south-photo-scenes.js) removes them and adds the store.
// - Mapped outline disagrees with the photos: 260294624 (gable
//   faces south, the outline is nearly square), 908161689 (gable to the
//   south, the scan has the ridge east-west), 851705355, 378810876.
// - Hidden by trees, fences or other buildings, or only far views:
//   721354112, 484988138, 240284275, 950461636, 885130797, 574434648,
//   433460797, 160299913, 687251186, 286155658, 764191716, 653864630,
//   710880862, 722192093, 438779736, 82281490, 35145713, 115009470,
//   1606882406, 621464016, 559710256 and the remaining Clark, Crescent,
//   Hillcrest and Southwest Drive houses.
// - Under construction (house wrap): 263695230. Quonset 541864515 (2023
//   only; no barrel roof type).
import{ frontage as swFrontage, applyStreetFit as swApplyStreetFit } from './neighborhood-photo-fits.js';
import { sash as kitSash, man, door as kitDoor } from './photo-kit.js';

const { white: swWhite, sash: swSash, lamp: swLamp, drain: swDrain, porch: swPorch, bush: swBush } = swFrontage;

const swMetalRoof = (wall, wallColour, roofColour, trim = swWhite, metalPanelWidth = .45) =>
  ({ wall, wallColour, roofColour, trim, roofMaterial: 'metal', metalPanelWidth });
// Ribbed steel walls and roof.
const swShop = (wallColour, roofColour, trim = wallColour) => swMetalRoof('metal', wallColour, roofColour, trim, .91);
const swBase = (height, colour = '#9c988f', material = 'concrete') => ({ foundation: { height, material, colour } });
const swOverhead = (u, w, h, face = 'front', colour = '#f1f1ee', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.max(2, Math.round(h / .55))], ...options });
// Steel man door, no glazing.
const swMan = (u, face = 'front', colour = '#eeeeea', w = .92, h = 2.03) => ({ kind: 'door', u, face, colour, w, h, plain: true });
const swPlain = f => (f.plain ? { glazedPanel: null } : null);
// A flat board on the wall (blank sign, plywood over an opening, an electrical box).
const swBoard = (face, u0, u1, y0, y1, colour, material = 'wood', projection = .05) =>
  ({ kind: 'cladding', face, u0, u1, y0, y1, material, colour, projection });
// A band of the wall in another cladding (wainscot, gable panel).
const swBand = (face, u0, u1, y0, y1, colour, material = 'metal') => ({ kind: 'cladding', face, u0, u1, y0, y1, material, colour });
const swWindow = (u, w, y, h, face = 'front', frame = swWhite, panes = [1, 1], style = 'picture-group') =>
  ({ kind: 'window', u, w, y, h, face, frame, panes, style });
const swVent = (u, y, face = 'front', w = .45, h = .45, colour = swWhite) => ({ kind: 'gable-vent', face, u, y, w, h, colour, gable: true });
const swPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const swDrive = (path, width, material = 'concrete') => swPave(path, path.map(() => width), material);
const swGable = (c, w, d, angle, datum, eave, ridge, ridgeDir = angle) =>
  ({ n: 1, c, w, d, angle, datum, eave, ridge, ridgeDir, type: 'gable' });

const swHomes = new Map();
function swSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (swHomes.has(id)) throw new Error('dec20 southwest: ' + id + ' listed twice');
    swHomes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// ---------------------------------------------------------------- shops
// Madison Street at Cherry, from the 1256 and 1257 positions.
const swCarrGreen = '#2f5b3d';
swSurvey('Madison Street', [49.93, 2441.4], [
  // Lawn-equipment dealer: tan ribbed-steel pole building under a pale
  // metal gable (ridge north-south) with dark green trim and a green
  // wainscot. The Cherry Street eave wall carries a long white sign board
  // high up, a small orange dealer board, a dark plaque, a red metal awning
  // over the glazed entry, a window, two wall AC units and three small
  // windows toward the north end. The Madison gable end has a green panel
  // around a white flush door and a large white overhead door (1256, 1257).
  [86595394, [1256, 1257], {
    kind: 'industrial',
    style: swShop('#cbc5ad', '#c3c6c2', swCarrGreen),
    fit: { ...swBase(.12, '#9d9a92'), blankFaces: ['right', 'back'] },
    add: [
      swBand('front', 0, 1, -.08, .95, swCarrGreen), swBand('left', 0, 1, -.08, .95, swCarrGreen),
      swBand('back', 0, 1, -.08, .95, swCarrGreen), swBand('right', 0, 1, -.08, .95, swCarrGreen),
      swBoard('front', .025, .31, 2.95, 4.55, '#f2f2ee'), swBoard('front', .315, .38, 3.0, 3.75, '#e0912f'),
      swBoard('front', .028, .06, 2.1, 2.55, '#2b2b2b'),
      swPorch(.09, .3, 1.3, 'shed', 2, { roofColour: '#a2302b', colour: '#a2302b', postColour: '#6e553c', postWidth: .11,
        roofRise: .3, eave: 2.85, datum: 232.367 }),
      { kind: 'door', u: .135, face: 'front', colour: '#2d2d2d', w: 1.15, h: 2.2, glazedPanel: { sill: .1, tint: .55 } },
      swBoard('front', .27, .3, 1.2, 2.1, '#f2f2ee'),
      swWindow(.385, 1.4, .95, 1.35, 'front', '#f2f2ee'),
      swBoard('front', .47, .5, 2.85, 3.3, '#d3d4d0', 'metal', .3), swBoard('front', .625, .655, 2.85, 3.3, '#d3d4d0', 'metal', .3),
      swBoard('front', .515, .58, 3.35, 3.95, '#2a2c2e'),
      swWindow(.584, .9, 1.05, 1.25, 'front', '#f2f2ee'), swWindow(.692, .9, 1.05, 1.25, 'front', '#f2f2ee'),
      swWindow(.842, .9, 1.05, 1.25, 'front', '#f2f2ee'),
      swBand('left', .265, .745, -.08, 4.25, swCarrGreen),
      { kind: 'door', u: .33, face: 'left', colour: '#f2f2ee', w: 1.9, h: 2.15, plain: true, double: true },
      { kind: 'garage-door', u: .532, w: 4.2, h: 3.8, face: 'left', colour: '#f2f2ee', windows: 8, panel: 'flush' },
      { kind: 'wall-trim', face: 'left', from: [.005, 4.28], to: [.995, 4.28], w: .14, colour: swCarrGreen },
      swDrain(.005), swDrain(.995)],
  }],
]);

// First Street east of Walnut, from the 1244 and 1241 positions.
swSurvey('First Street', [18.74, 2340.37], [
  // Long white ribbed-steel warehouse under a low white metal gable running
  // east-west, on a concrete footing. The First Street wall has a row of
  // nineteen small window openings boarded with tan plywood at about 2.2 m;
  // the west gable end is blank (1244, 1241).
  [436338187, [1244, 1241], {
    kind: 'industrial',
    style: swShop('#eceee9', '#e4e6e2', '#eceee9'),
    fit: { ...swBase(.3, '#9e9b94'), blankFaces: ['front', 'left', 'right', 'back'] },
    add: [...Array.from({ length: 19 }, (_, i) => swBoard('front', .03 + i * .0522 - .0125, .03 + i * .0522 + .0125, 2.2, 3.05, '#b3a68d')),
      swDrain(.003), swDrain(.997)],
  }],
]);

// Curtis Street west of Washington, from the 2038 and 2033 positions.
swSurvey('Curtis Street', [103.22, 2761.06], [
  // Old white ribbed-steel works on a rough stone footing: two parallel
  // gables running east-west (a double gable on the west end, a louvre in
  // the nearer gable). The Curtis Street eave wall has a run of blue-framed
  // shop windows, a weathered stucco sign band over the middle three, an
  // aluminium glazed double door, a meter and a white door toward the east
  // end (2038, 2033, 2028). The scan read the two gables as one flat roof.
  [302052837, [2038, 2033, 2028], {
    kind: 'industrial',
    style: swShop('#edefed', '#d9dcd9', '#edefed'),
    fit: { ...swBase(.45, '#8d8a84', 'stone'), blankFaces: ['right', 'back'], parts: [
      swGable([124.88, 2730.87], 40.2, 15.65, 1.555, 236.125, 3.25, 5.4),
      swGable([125.12, 2746.52], 40.2, 15.65, 1.555, 236.125, 3.25, 5.4)] },
    planting: [[.04, 2.2, 1.6], [.1, 2.6, 1.9], [.16, 2.6, 2.0], [.22, 2.4, 1.8], [.28, 2.6, 1.9], [.34, 2.4, 1.7], [.4, 2.4, 1.8],
      [.45, 2.0, 1.5]]
      .map(([u, w, h]) => swBush(u, w, h, '#3d5a2a', 1.2)).concat([swBush(.635, 1.6, .8, '#4d6b33', .8)]),
    add: [
      ...[[.097, 1.45], [.152, 1.9], [.2125, 1.55], [.277, 1.9], [.34, 2.0], [.4, 1.6], [.4475, 1.7]]
        .map(([u, w]) => swWindow(u, w, .85, 1.25, 'front', '#6b8b9c', [2, 1])),
      swBoard('front', .33, .469, 2.22, 3.05, '#b9b6ac', 'stucco', .04),
      { kind: 'door', u: .543, face: 'front', colour: '#c9ccc9', w: 1.7, h: 2.15, double: true, glazedPanel: { sill: .1, tint: .5 } },
      { kind: 'service-meter', face: 'front', u: .588 }, swBoard('front', .612, .619, 1.1, 1.45, '#9a9c9a', 'metal', .08),
      swMan(.835, 'front', '#f1f2f0'),
      swVent(.75, 4.15, 'left', .4, .7, '#e4e6e3'), swDrain(.004)],
  }],
]);

// Leeper Street at Graves, from the 1368 and 1366 positions.
swSurvey('Leeper Street', [95.03, 2575.11], [
  // Grey painted concrete-block garage under a white metal gable running
  // east-west, white vinyl in the gables. The Leeper Street wall: a window
  // boarded with white plywood, a white overhead door, an electrical box, a
  // narrow white door, a white-trimmed portal around a service bay and a
  // second overhead door, a tall narrow window and a white door at the east
  // end. Two boarded windows in the west end; a dark sign board, a window and
  // a shipping container (not modelled) on the white east end (1368, 1366).
  [753507150, [1368, 1366], {
    kind: 'industrial',
    style: { ...swMetalRoof('block', '#a9a8a1', '#eef0ee', '#eef0ee', .91),
      wall2: { where: 'gables', material: 'siding', colour: '#ecece8' } },
    fit: { ...swBase(.05, '#9a9890'), blankFaces: ['back'] },
    add: [
      swBoard('front', .055, .141, 1.05, 2.55, '#e9e8e2'), swBoard('front', .08, .115, 1.75, 2.15, '#4b4a46', 'wood', .06),
      swOverhead(.251, 3.4, 3.1, 'front', '#efefec', { panel: 'flush' }),
      swBoard('front', .386, .405, 1.4, 2.55, '#ecece8', 'metal', .1),
      swMan(.454, 'front', '#efefec', .8, 2.0),
      swBand('front', .584, .811, -.08, 3.9, '#f0f0ec', 'wood'),
      swOverhead(.636, 2.7, 3.0, 'front', '#2e2c29', { panel: 'flush', panels: [1, 1] }),
      swOverhead(.747, 2.6, 3.0, 'front', '#efefec', { panel: 'flush' }),
      swWindow(.895, .7, 1.0, 1.8, 'front', '#f2f2ee'), swMan(.963, 'front', '#efefec', .85, 2.15),
      swBoard('left', .57, .65, 1.1, 2.4, '#5d4c3d'), swBoard('left', .8, .87, 1.1, 2.4, '#5d4c3d'),
      swBand('right', 0, 1, 1.8, 4.9, '#efefea', 'block'),
      swBoard('right', .233, .415, 3.5, 4.5, '#1f2a46'), swWindow(.1, 1.0, .85, 1.9, 'right', '#f2f2ee', [1, 2], 'double-hung'),
      swDrain(.01), swDrain(.99)],
  }],
]);

// Cherry Street at First, from the 1249 and 1247 positions.
swSurvey('Cherry Street', [52.14, 2360.38], [
  // White ribbed-steel shop under a white metal gable running north-south,
  // its eave wall to Cherry Street with one white man door near the north
  // end; the south gable end is blank (1249, 1247).
  [299869075, [1249, 1247], {
    kind: 'industrial',
    style: { ...swShop('#eef0ee', '#e6e8e5', '#eef0ee'), wall2: { where: 'gables', material: 'metal', colour: '#cfd2d0' } },
    fit: { ...swBase(.12, '#a5a29b'), blankFaces: ['left', 'right', 'back'] },
    add: [swMan(.31, 'front', '#f2f2f0'), swBand('right', 0, 1, -.08, 3.67, '#cfd2d0'), swDrain(.005), swDrain(.995)],
  }],
]);

// Curtis Street west end, from the 2037 and 2034 positions.
swSurvey('Curtis Street', [103.22, 2761.06], [
  // Long plain white ribbed-steel storage building under a low white metal
  // gable running east-west; the east gable end toward Washington is blank
  // and the long walls show no openings from the street (2037, 2034).
  [241085478, [2037, 2034], {
    kind: 'industrial',
    style: swShop('#eceeec', '#e3e5e2', '#eceeec'),
    fit: { ...swBase(.1, '#a5a29b'), blankFaces: ['front', 'left', 'right', 'back'] },
    add: [swDrain(.01), swDrain(.99)],
  }],
]);

// Williams Street at Curtis, from the 1390 and 1389 positions.
swSurvey('Williams Street', [-6.4, 2769.19], [
  // White ribbed-steel mini-storage under a low white metal gable running
  // north-south, its Williams Street eave wall lined with four white roll-up
  // doors and two flush white panel doors; blank north gable. The east wing
  // behind (hidden from the street) is carried under its own low gable. The
  // scan read a hip and two cross gables (1390, 1389).
  [433114713, [1390, 1389], {
    kind: 'industrial',
    style: swShop('#efefed', '#e6e7e4', '#efefed'),
    fit: { ...swBase(.1, '#a3a099'), blankFaces: ['left', 'right', 'back'], parts: [
      swGable([12.25, 2782.6], 21.8, 10.4, 3.133, 235.053, 2.9, 3.6),
      swGable([25.12, 2781.45], 15.35, 9.9, 1.562, 235.053, 2.8, 3.4)] },
    add: [
      swOverhead(.1065, 3.0, 2.3, 'front', '#f1f1ee', { panels: [1, 8] }),
      swOverhead(.2745, 3.1, 2.55, 'front', '#ecece8', { panel: 'flush', panels: [1, 1] }),
      swOverhead(.43, 2.8, 2.3, 'front', '#f1f1ee', { panels: [1, 8] }),
      swOverhead(.588, 2.8, 2.3, 'front', '#f1f1ee', { panels: [1, 8] }),
      swOverhead(.751, 3.0, 2.55, 'front', '#ecece8', { panel: 'flush', panels: [1, 1] }),
      swOverhead(.8955, 2.7, 2.3, 'front', '#f1f1ee', { panels: [1, 8] })],
  }],
]);

// ---------------------------------------------------------------- mobile homes and small buildings
// Olive Street at Williams, from the 1425 and 1427 positions.
swSurvey('Olive Street', [-38, 3060.14], [
  // Royal-blue lap-sided single-wide under a low grey metal roof with white
  // corner boards: a wide two-sash window in the south end and a row of
  // five small white sash along the east side; pale grey skirt (1425, 1427).
  [339246294, [1425, 1427], {
    kind: 'house',
    style: { ...swMetalRoof('siding', '#3f4a66', '#5d6064', '#f1f1ee', .4), form: 'mobile', storeys: 1 },
    fit: { foundation: { material: 'metal', colour: '#c8cac7', height: .55 } },
    add: [swWindow(.465, 1.45, .85, 1.05, 'front', '#f4f4f0', [1, 2], 'double-hung'),
      ...[[.098, .85, .75, 1.2], [.195, 1.15, .95, 1.0], [.444, 1.15, .95, 1.0], [.591, 1.15, .95, 1.0], [.9, .85, 1.0, .9]]
        .map(([u, w, y, h]) => swWindow(u, w, y, h, 'right', '#f4f4f0', [1, 2], 'double-hung')),
      kitSash(.07, .7, null, 1.15, .65, 'left'), man(.31, 'left', '#e4e6e4'), kitSash(.465, 1.2, null, .95, .8, 'left'), kitSash(.655, 1.1, null, .8, 1, 'left'), kitDoor(.735, '#eceeec', .5, 'left'), kitSash(.9, 1.8, null, .75, 1.2, 'left')],
  }],
]);

// Williams Street at Olive, from the 1415 and 1419 positions.
swSurvey('Williams Street', [-3.88, 3028.43], [
  // Old single-wide: the street end is yellow ribbed steel with a brown
  // band at sill height, brown corner trim and a deep brown ribbed fascia
  // over a brown-cased two-sash window and a meter box. The north side is
  // white with the same brown band and fascia (1415, 1419).
  [279772007, [1415, 1419], {
    kind: 'house',
    style: { ...swMetalRoof('metal', '#d6b03f', '#6e5644', '#5e4636', .4), form: 'mobile', storeys: 1 },
    fit: { foundation: { material: 'metal', colour: '#cfa93d', height: .3 } },
    add: [swBand('left', 0, 1, -.08, 3.0, '#ebe7dc'),
      // On a mobile home a cladding band starts from the skirt base, 0.55 m
      // below the floor, and ends at a height above the floor.
      ...['front', 'left'].flatMap(face => [swBand(face, 0, 1, .8, .65, '#5e4636'), swBand(face, 0, 1, 2.42, 2.4, '#6b5240')]),
      swWindow(.46, 1.0, .8, 1.05, 'front', '#5e4636', [1, 2], 'double-hung'),
      { kind: 'service-meter', face: 'front', u: .24 },
      swWindow(.72, .9, .8, .95, 'left', '#5e4636', [1, 2], 'double-hung')],
  }],
  // Grey ribbed-steel shed under a low white metal gable with white corner
  // trim; its Williams Street side is blank (1416).
  [823002186, [1416], {
    style: swShop('#8e959b', '#e2e4e2', '#eeeeec'),
    fit: { ...swBase(.08, '#9d9b95'), blankFaces: ['front'] },
  }],
]);

// Jameson Street at East, from the 2049 and 2047 positions (July 2023).
swSurvey('Jameson Street', [25.53, 2857.89], [
  // Weathered white lap-board garage under a dark grey shingle gable, its
  // gable end to the south with two side-by-side white flush overhead doors
  // (2049, 2047).
  [339927840, [2049, 2047], {
    style: { wall: 'siding', wallColour: '#d6d3c8', roofColour: '#5a5b5c', trim: '#e2e0d8', roofMaterial: 'shingle' },
    fit: { ...swBase(.1, '#9a978f') },
    add: [swOverhead(.266, 2.8, 2.0, 'front', '#e6e4dc', { panels: [1, 4] }),
      swOverhead(.753, 2.6, 2.0, 'front', '#e6e4dc', { panels: [1, 4] })],
  }],
]);

// East Street, from the 2051 position (July 2023) and 2057.
swSurvey('East Street', [30.78, 2956.34], [
  // White ribbed-steel two-car garage, gable end to the south under a pale
  // metal roof, two white raised-panel overhead doors in white frames on a
  // full-width concrete apron (2051, 2057).
  [34335090, [2051, 2057], {
    kind: 'garage',
    style: swShop('#efefed', '#e2e4e3', '#f4f4f2'),
    fit: { ...swBase(.1, '#a29f98') },
    add: [swOverhead(.252, 2.85, 2.1, 'front', '#f2f2f0', { panels: [4, 4] }),
      swOverhead(.737, 2.85, 2.1, 'front', '#f2f2f0', { panels: [4, 4] })],
    driveway: swDrive([[33.1, 2946.6], [33.1, 2942.7]], 8.6),
  }],
]);

// Samuel Street at East, from the 1600 position.
swSurvey('Samuel Street', [-204.02, 3002.19], [
  // Greige vinyl-sided garage under a brown shingle gable (ridge north-
  // south): on its Samuel Street eave wall a small white-cased window and a
  // white overhead door, a gravel drive in front (1600, 1603).
  [823000877, [1600, 1603], {
    style: { ...swFrontage.siding('#c9c0aa', '#77695b'), trim: '#f2f2ee' },
    fit: { ...swBase(.12, '#a09d95') },
    add: [swWindow(.22, .8, 1.5, .62, 'front', '#f4f4f0', [1, 1], 'double-hung'),
      swOverhead(.68, 2.9, 2.15, 'front', '#f2f2ee', { panels: [4, 4] })],
    driveway: swDrive([[-197.5, 2987.8], [-187.6, 2987.8]], 3.4, 'gravel'),
  }],
]);

// Frederick Street, from the 1581 position.
swSurvey('Frederick Street', [-167.05, 3159.1], [
  // Cream ribbed-steel garage, gable end to Frederick Street with a wide
  // white overhead door, white roof and trim, a downspout at the right
  // corner (1581, 1582).
  [128063801, [1581, 1582], {
    kind: 'garage',
    style: swShop('#e4e0d4', '#e9e9e5', '#f2f2ee'),
    fit: { ...swBase(.1, '#a29f98') },
    add: [swOverhead(.489, 3.3, 2.1, 'front', '#f1f0ec', { panels: [1, 4] }), swDrain(.93)],
  }],
]);

// Second Street at Walnut, from the 1278 position.
swSurvey('Second Street', [-100.87, 2246.15], [
  // White board-sided shed under a white metal gable (the scan read a hip),
  // its gable end to the north with a wide pair of white doors and a white
  // two-sash window in the gable (1278).
  [354003258, [1278], {
    style: { ...swMetalRoof('wood', '#eeeeea', '#e8e9e6', '#f4f4f0', .45) },
    fit: { ...swBase(.1, '#a29f98'), blankFaces: ['right'],
      parts: [swGable([-86.2, 2265.4], 8.9, 4.5, .025, 232.958, 2.6, 4.0)] },
    add: [{ kind: 'door', u: .47, face: 'front', colour: '#f0f0ec', w: 3.2, h: 2.05, double: true, plain: true },
      { ...swWindow(.43, 1.0, 2.15, .85, 'front', '#f4f4f0', [1, 2], 'double-hung'), gable: true }],
  }],
]);

// Second Street at Hickory, from the 1193 position.
swSurvey('Second Street', [-172.21, 2246.92], [
  // Small red ribbed-steel office under a white metal gable with white
  // corner trim: two tall white two-sash windows, a nine-lite white door
  // reached by a white wood landing with railings, and a white sign board
  // (drawn blank) beside the door (1193).
  [209053503, [1193], {
    style: swShop('#b02a2d', '#e9eae7', '#f2f2ee'),
    fit: { ...swBase(.1, '#a29f98') },
    add: [swWindow(.228, .7, .5, 1.9, 'front', '#f4f4f0', [1, 2], 'double-hung'),
      { kind: 'door', u: .508, face: 'front', colour: '#f2f2ee', w: .95, h: 1.98, glazedPanel: { sill: 1.0, tint: .3 } },
      swBoard('front', .64, .72, 1.35, 2.4, '#f4f4f0'),
      swWindow(.85, .7, .5, 1.9, 'front', '#f4f4f0', [1, 2], 'double-hung'),
      swPorch(.25, .63, 1.3, 'none', 0, { railing: true, elevation: .4, colour: '#f2f2ee', deckColour: '#e6e5df' })],
  }],
]);

// Hickory Street at Second, from the 1188 position.
swSurvey('Hickory Street', [-131.54, 2217.94], [
  // White vinyl-sided outbuilding under a brown shingle gable (ridge north-
  // south): one small window in the south gable wall, the Hickory Street
  // side blank (1188).
  [111749336, [1188], {
    style: { ...swFrontage.siding('#ebeae2', '#7a5f4d'), trim: '#f4f4f0' },
    fit: { ...swBase(.12, '#a09d95'), blankFaces: ['front'] },
    add: [swWindow(.26, .8, 1.1, .95, 'left', '#f4f4f0', [1, 2], 'double-hung')],
  }],
]);

// Donaldson Drive, from the 812 and 1614 positions.
swSurvey('Donaldson Drive', [-287.71, 2962.54], [
  // Pale blue-grey ribbed-steel single-wide with white trim on a grey metal
  // skirt: three white sash with grey shutters, a white half-glazed door at
  // the left and a glazed storm door under a coach lamp at the right
  // (812, 1614).
  [392055558, [812, 1614], {
    kind: 'house',
    style: { ...swMetalRoof('metal', '#c6ccd2', '#c9cdcf', '#f1f1ee', .4), form: 'mobile', storeys: 1 },
    fit: { foundation: { material: 'metal', colour: '#9a9d9e', height: .8 } },
    add: [swSash(.091, 1.0, '#8d9296', 1.27, .72), swSash(.61, 1.0, '#8d9296', 1.27, .72), swSash(.865, 1.0, '#8d9296', 1.27, .72),
      { kind: 'door', u: .251, face: 'front', colour: '#f2f2ee', w: .8, h: 1.98, glazedPanel: { sill: 1.3, tint: .3 } },
      { kind: 'door', u: .745, face: 'front', colour: '#f2f2ee', w: .85, h: 1.98, glazedPanel: { sill: .15, tint: .4 } },
      swLamp(.792)],
  }],
]);

// Cowgill Street at Frederick, from the 1440 position.
swSurvey('Cowgill Street', [-100.98, 3131.14], [
  // Weathered white single-wide with a deep black fascia band under a flat
  // white roof: a blank street end, one tall narrow sash and a wider sash on
  // the north side behind a young tree (1440, 1442).
  [778139563, [1440, 1442], {
    kind: 'house',
    style: { ...swMetalRoof('metal', '#e4e4df', '#bdbcb4', '#2e2f30', .4), form: 'mobile', storeys: 1 },
    fit: { foundation: { material: 'metal', colour: '#d9d9d3', height: .5 }, blankFaces: ['front'] },
    add: [swBand('front', 0, 1, 2.3, 2.25, '#2c2d2e'), swBand('left', 0, 1, 2.3, 2.25, '#2c2d2e'),
      swWindow(.11, 1.0, 1.0, .9, 'left', '#eeeeea', [1, 2], 'double-hung'),
      swWindow(.68, .5, .75, 1.25, 'left', '#eeeeea', [1, 2], 'double-hung')],
  }],
]);

// ---------------------------------------------------------------- houses
// Samuel Street at South, from the 1605 and 1603 positions.
swSurvey('Samuel Street', [-205.09, 2959.39], [
  // Greige vinyl cottage under a brown-grey shingle gable running east-west,
  // its gable end to Samuel Street with two white sash and a meter; on the
  // South Street side a long shed-roofed porch on white posts with a white
  // rail, a white nine-lite door and three sash. A garage wing to the south
  // under a lower roof shows a small sash and a white overhead door beside
  // a board fence (1605, 1603, 1606, 1600).
  [534688565, [1605, 1603, 1606, 1600], {
    style: { ...swFrontage.siding('#b0ab9b', '#837a6e'), trim: '#f2f2ee' },
    fit: { ...swBase(.3, '#9c998f'), parts: [
      { ...swGable([-190.6, 2971.0], 13.1, 6.2, 1.571, 231.437, 3.1, 4.4), continuous: true },
      swGable([-190.7, 2977.95], 13.1, 7.6, 3.12, 231.437, 2.85, 4.15)] },
    add: [swSash(.114, .95, null, .6, 1.5), { kind: 'service-meter', face: 'front', u: .246 }, swSash(.327, .9, null, .72, 1.4),
      swSash(.572, .7, null, 1.0, .7), swOverhead(.72, 2.4, 2.0, 'front', '#f2f2ee', { panels: [4, 4] }),
      swSash(.217, .9, null, .75, 1.3, 'left'), swSash(.4, 1.0, null, .8, 1.2, 'left'),
      { kind: 'door', u: .67, face: 'left', colour: '#f2f2ee', w: .9, h: 2.0, glazedPanel: { sill: 1.0, tint: .3 } },
      swSash(.85, 1.05, null, .6, 1.5, 'left'),
      ...[[.2, .45, 2], [.46, .8, 3]].map(([u0, u1, n]) =>
        ({ ...swPorch(u0, u1, 1.8, 'shed', n, { roofColour: '#837a6e', colour: '#f0f0ec', railing: true }), face: 'left' })),
      swDrain(.995, 'left'), swDrain(.45)],
  }],
]);

// South Street at East, from the 319 position and 1412 on East Street (July 2023).
swSurvey('South Street', [-81.39, 2956.51], [
  // Light grey ribbed-steel house under a grey metal gable running north-
  // south with a steel stove pipe: four dark-framed windows and a meter
  // along the west wall, two trim strips on the south gable end. A wing
  // gabled to East Street has a wide white sliding door and a darker grey
  // panel with a small window. The scan read one wide asymmetric gable
  // (319, 1412, 322).
  [598024082, [319, 1412, 322], {
    style: swShop('#b9bcb6', '#959a9c', '#e2e4e0'),
    fit: { ...swBase(.12, '#9a978f'), blankFaces: ['front'], parts: [
      { ...swGable([-66.62, 2940.95], 16.0, 9.2, 3.123, 231.384, 2.6, 5.1), continuous: true },
      swGable([-61.3, 2942.33], 6.8, 12.8, 1.552, 231.384, 2.5, 4.0)] },
    add: [...[.677, .77, .864, .95].map(u => swWindow(u, .8, .9, 1.0, 'left', '#4a3f36', [1, 1])),
      { kind: 'service-meter', face: 'left', u: .904 }, swDrain(.995, 'left'),
      { kind: 'wall-trim', face: 'front', from: [.155, 0], to: [.155, 2.3], w: .1, colour: '#e2e4e0' },
      { kind: 'wall-trim', face: 'front', from: [.3, 0], to: [.3, 2.3], w: .1, colour: '#e2e4e0' },
      swOverhead(.249, 3.7, 2.3, 'right', '#e9ebea', { panel: 'flush', panels: [1, 1] }),
      swBand('right', .369, .6, -.08, 2.5, '#a3a7a8'),
      swWindow(.485, 1.05, 1.1, .8, 'right', '#f2f2ee', [2, 1]),
      { kind: 'chimney', pos: [-69.0, 2944.0], aboveRoof: 1.2, w: .26, d: .26, material: 'metal', colour: '#b9bcbd' }],
  }],
]);

// Open steel carports mapped as closed buildings: the measured outline and
// roof stay, the walls go and posts stand along the eave sides.
const swCovers = new Map([
  // Regular-style white steel carport, open at both gable ends, four posts a
  // side (1188, 1193).
  [303551665, { street: 'Hickory Street', camera: [-131.54, 2217.94], views: [1188, 1193],
    roofColour: '#d9dbd9', trim: '#e3e5e3',
    posts: [-144.92, -150.0].flatMap(x => [2193.2, 2195.35, 2197.5, 2199.62].map(z => [x, z])) }],
  // Grey arched steel carport open to Cowgill Street (1679).
  [799295952, { street: 'Cowgill Street', camera: [-104.26, 2822.17], views: [1679],
    roofColour: '#b5b8b8', trim: '#a8abab',
    posts: [2822.72, 2828.4].flatMap(z => [-121.26, -124.5, -127.74].map(x => [x, z])) }],
]);

function swCover(b, { street, camera, views, roofColour, trim, posts }) {
  if (!b.poly?.some(([x, z]) => Math.hypot(x - camera[0], z - camera[1]) < 39)) return b;
  return {
    ...b, kind: 'carport', door: null, closed: true, coverPosts: posts, coverPostWidth: .08, coverThickness: .05,
    style: { ...b.style, source: 'seen', form: 'carport', roof: 'gable', roofMaterial: 'metal', roofColour, trim, metalPanelWidth: .25 },
    fit: { ...b.fit, continuousCover: true, streetReference: { street, camera, views } },
  };
}

export const dec20SouthwestIds = [...swHomes.keys(), ...swCovers.keys()];

export const dec20SouthwestPass = {
  name: 'South-west homes and shops: 3rd, Williams, 2nd, Samuel, Cowgill, East, Cherry',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const cover = swCovers.get(b.id);
    if (cover) return swCover(b, cover);
    const spec = swHomes.get(b.id);
    if (!spec) return b;
    const fitted = swApplyStreetFit(b, { amend: swPlain, ...spec });
    if (fitted === b) return b;
    // The inferred south-workshops model (generic roll-up bays) gives way to the photographed walls.
    const { workshop, ...rest } = fitted;
    return spec.kind ? { ...rest, kind: spec.kind } : rest;
  },
};
