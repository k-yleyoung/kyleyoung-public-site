// Northeast homes (Elm, Locust, 11th, Park, Jennifer, Morningside, Burnam,
// 15th and the streets around them), fitted to Chillicothe Street References
// (May-June 2026). The first listed view of each building is the principal
// photo it was compared against in a render from the same camera. Measured
// footprints, LiDAR roof parts and fronts are kept; u runs from the viewer's
// left while facing each wall (left wall: from the back corner, right wall:
// from the front corner, back wall: from the right-hand corner).
// Not fitted, with the reason:
//   62 of the candidates already carry photo fits from earlier modules
//     (elm-street-homes, eleventh-street-homes, north-locust, neighborhood-
//     photo-fits and others), which the street-view hook leaves alone;
//   gone: 756 (vacant gravel lot with display sheds and a parked semi
//     trailer, 2247);
//   hidden: 84163042 (behind 82223732, 858/859), 315318048 (street tree,
//     643), 615 (street tree and 613, 215), 383719642 (behind 151011306 in
//     849/1039, beyond the camera guard in 768), 461779825 (behind houses in
//     all six 10th Street views), 38908287 (tree; only its roof in 2580),
//     842 (behind 838 in 2332/2333), 58350168 (behind 417848899 and 78180668,
//     261/2397), 348956661 (below the crop of 967, trees);
//   196562087: only the upper storey of its north gable shows between
//     888155216 and a hedge at 38 m (2219, 2203).
// Seen without an outline: a grey-green shed near (973, -2245) (858), a
// white wing south-east of 735405642 near x 781, z 801-807 (711), a lean-to
// at the south end of 133924603 (2648), an open carport west of the white
// house in 2392, a shed east of 1034950619 (1016) and a flat white steel
// carport west of 838 (2333).
import { frontage as enFrontage, applyStreetFit as enApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white: enWhite, sash: enSash, door: enDoor, lamp: enLamp, drain: enDrain, porch: enPorch,
  picture: enPicture, cladding: enCladding, bed: enBed, bush: enBush, row: enRow } = enFrontage;

const enHouse = (wall, wallColour, roofColour, trim = enWhite, extra) => ({ wall, wallColour, roofColour, trim, ...extra });
const enSiding = (wallColour, roofColour, trim = enWhite, extra) => enHouse('siding', wallColour, roofColour, trim, extra);
const enMetalRoof = (wall, wallColour, roofColour, trim = enWhite, extra) =>
  enHouse(wall, wallColour, roofColour, trim, { roofMaterial: 'metal', metalPanelWidth: .42, ...extra });
// A mobile home stands 0.55 m up on its skirt; the renderer paints that band
// with wall2 'lower', so the skirt colour and material go there.
const enMobile = (wall, wallColour, roofColour, trim = enWhite, skirt = '#a9aba7', extra) =>
  enMetalRoof(wall, wallColour, roofColour, trim, { form: 'mobile', storeys: 1,
    wall2: { material: 'metal', colour: skirt, where: 'lower' }, ...extra });
const enBase = (height, colour = '#9c988f', material = 'concrete') => ({ foundation: { height, material, colour } });
const enSkirt = (colour, height = .6) => enBase(height, colour, 'metal');
const enLights = (face, us, w = .86, y = .9, h = 1.2, shutters = null) => us.map(u => enSash(u, w, shutters, y, h, face));
const enOverhead = (u, w, h, face = 'front', colour = '#f1f0ec', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.round(h / .55)], ...options });
const enMan = (u, face = 'front', colour = '#eeeeea') => ({ kind: 'door', u, face, colour, w: .92, h: 2.03, plain: true });
const enVent = (u, y, face = 'front', w = .42, h = .46) => ({ kind: 'gable-vent', face, u, y, w, h, colour: enWhite });
const enStack = (pos, datum, height, w = .6, colour = '#8c4f3e', material = 'brick') =>
  ({ kind: 'chimney', pos, datum, height, w, d: .56, material, colour, capColour: '#9b978f' });
const enGable = (c, w, d, angle, datum, eave, ridge, ridgeDir = angle, type = 'gable') =>
  ({ c, w, d, angle, datum, eave, ridge, ridgeDir, type, continuous: true });
const enPave = (path, width, material = 'concrete') => ({ path, widths: path.map(() => width), material });
const enFence = (path, height, colour, finish) => ({ kind: 'board-fence', path, height, colour, ...(finish ? { finish } : {}) });
// Boarded or blank openings drawn as a flat panel on the wall.
const enBoard = (u0, u1, y0, y1, face = 'front', colour = '#8e8f8a') => ({ ...enCladding(u0, u1, 'wood', colour, y1, y0), face });
// Steel man doors have no light; the street-fit default would glaze them.
const enPlain = f => (f.plain ? { glazedPanel: null } : null);

const enHomes = new Map();
function enSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) enHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// Jennifer Lane mobile-home court, from the 967-970 position at its mouth.
enSurvey('Jennifer Lane', [1244, 1167.05], [
  // White vinyl single-wide, its low white gable end to the lane: one window
  // with black shutters in the middle of the end wall, a grey metal skirt and
  // a bush at the west corner (968).
  [889895964, [968], {
    style: enMobile('siding', '#ebebe6', '#d6d8d5', '#e4e4df', '#a3a5a1'),
    fit: enSkirt('#a3a5a1', .6),
    add: [enSash(.5, .86, '#202327', .75, 1.45)],
    planting: [enBush(.9, 1.3, 1.0, '#4d6a2f', .6)],
  }],
  // Old flat-roofed white metal single-wide with a dark skirt. The north end
  // has a boarded window; the west side two small high windows either side of
  // a boarded one (968).
  [602194617, [968, 967], {
    style: enMobile('metal', '#e2e3dd', '#a9aba7', '#cfd0cb', '#5a5c5d'),
    fit: { ...enSkirt('#5a5c5d', .5), blankFaces: ['front'] },
    add: [enBoard(.36, .62, .95, 1.95), enBoard(.38, .47, 1.2, 2.15, 'right'),
      enSash(.24, .7, null, 1.4, .55, 'right'), enSash(.6, .62, null, 1.3, .7, 'right')],
  }],
  // Pale blue-grey ribbed-metal single-wide under a white low gable with a
  // white skirt: a door up wooden steps with rails on the east side and one
  // small window in the north gable end (969).
  [200907247, [969], {
    style: enMobile('metal', '#b9c2c8', '#dcdedc', '#e6e7e3', '#e3e4e0'),
    fit: enSkirt('#e3e4e0', .7),
    add: [enDoor(.62, '#eeeeea', .5, 'back'),
      enPorch(.56, .68, 1.3, 'none', 0, { face: 'back', railing: true, railPattern: 'open', stepSide: 'left',
        colour: '#9b7a55', deckColour: '#9b7a55' }),
      enSash(.86, .7, null, 1.05, 1.0, 'back'), enSash(.72, .6, null, 1.1, .9, 'left')],
  }],
  // 1970s single-wide: a tan bullnose end toward the lane with a wide
  // three-part window (satellite dish and AC box below), white ribbed-metal
  // sides with a tan top band, two small windows and a window AC unit on the
  // east side, white skirt (970, 969).
  [356930055, [970, 969], {
    style: enMobile('metal', '#e3e5e2', '#c9cbc6', '#c7a67b', '#ececea'),
    fit: enSkirt('#ececea', .65),
    add: [enCladding(0, 1, 'wood', '#c9a97d', 2.7), enPicture(.5, 1.9, .95, 1.25),
      { ...enCladding(0, 1, 'wood', '#c9a97d', 2.7, 2.42), face: 'right' },
      enSash(.08, .7, null, 1.25, .7, 'right'), enSash(.19, .7, null, 1.2, .8, 'right')],
    planting: [enBush(.75, 1.6, 1.0, '#557a35', .5)],
  }],
]);

// ==== GROUP A BEGIN (outer north: Sioux, Harvest, Apache, Waters Edge, Lakeview, Parkview, Hickory) ====
// West Sioux Drive (County Road 2284), from the 858-860 position on the
// drive between the two houses.
enSurvey('West Sioux Drive', [975.16, -2292.61], [
  // Cream vinyl double-wide under brown-grey shingles. The south gable end
  // to the road is plain but for one window with dark green shutters (a wagon
  // wheel leans below it); the west side carries a small front cross gable
  // over a white glazed door, a shuttered pair and single shuttered windows,
  // with the recessed garage bay and its white side door at the north end
  // (860).
  [87253488, [860], {
    style: enSiding('#e6dfc6', '#77736b', '#f4f4f0'),
    fit: { ...enBase(.35, '#a7a49b'), parts: [
      enGable([996.2, -2322.4], 20.5, 8.7, 3.136, 252.877, 2.9, 4.0),
      enGable([993.6, -2320.3], 5.2, 3.0, 3.136, 252.877, 2.9, 3.75, 1.566)] },
    add: [enSash(.82, .9, '#2f4a3c', .85, 1.3), enDrain(.02),
      enSash(.9, .9, '#2f4a3c', .85, 1.3, 'left'), enSash(.69, 1.6, '#2f4a3c', .85, 1.3, 'left'),
      enDoor(.53, '#f2f2ee', .9, 'left'), enSash(.33, .8, '#2f4a3c', .85, 1.3, 'left'),
      enDoor(.145, '#f2f2ee', 1.4, 'left'), enDrain(.76, 'left')],
    planting: [enBush(.12, .6, 1.1, '#3f5f2e', .55), enBush(.8, .6, .5, '#4c6b31', .5), enBush(.965, .9, 1.1, '#3f5f2e', .6),
      ...enRow([.5, .56, .62, .78, .84, .88], .55, .5, '#46662e', .55).map(f => ({ ...f, face: 'left' }))],
  }],
  // Cream vinyl ranch with tan wooden shutters, mostly behind a big yard
  // tree. A plain gable end faces east with one small window; the north
  // front has a shuttered window, the door with a hanging basket and a large
  // gridded window behind a white vinyl-railed deck (858, 859).
  [82223732, [858, 859], {
    style: enSiding('#efe5c6', '#77756d', '#f2f2ee'),
    fit: { ...enBase(.3, '#a9a59b'), parts: [enGable([959.4, -2268.7], 17.7, 8.4, 1.512, 251.959, 2.9, 4.6)] },
    add: [enSash(.25, .8, '#b89a6c', .9, 1.25), enDoor(.395, '#efefea', .5),
      { ...enSash(.57, 1.5, null, .75, 1.45), panes: [4, 3] }, enSash(.66, .55, null, 1.2, .8, 'left'),
      enPorch(.48, .92, 2.4, 'none', 0, { railing: true, railPattern: 'open', colour: '#f3f3ef',
        deckColour: '#8b7c68', stepAt: .2, stepSide: 'front' }), enDrain(.01)],
    planting: [enBush(.3, 1.0, .7, '#5a7a3a', .6), enBush(.14, .8, .6, '#4d6b31', .5)],
  }],
]);

// Harvest Drive, from the 507-508 position.
enSurvey('Harvest Drive', [680.4, -1618.49], [
  // Pale grey vinyl walk-out ranch under a grey hip roof. The north wall
  // stands on a grey painted block lower storey with a man door, a lamp and
  // two white overhead garage doors; above them two windows between rust-red
  // shutters. A covered patio runs along the east side; stone steps climb the
  // bank either side (507, 508).
  [617380197, [507, 508], {
    style: enSiding('#c9ccce', '#6f7273', '#eeeeea'),
    fit: { ...enBase(1.0, '#b4b6b6', 'block'), floor: 253.3 },
    add: [enOverhead(.47, 2.75, 2.15, 'front', '#f1f1ee', { sill: 251.45, panel: 'flush' }),
      enOverhead(.8, 2.75, 2.15, 'front', '#f1f1ee', { sill: 251.4, panel: 'flush' }),
      { ...enMan(.26, 'front', '#e9e9e6'), floorOffset: -1.85 }, enDrain(.96),
      enSash(.45, .9, '#9a4a2e', .95, 1.1), enSash(.56, .9, '#9a4a2e', .95, 1.1),
      enPorch(.05, .5, 2.6, 'shed', 3, { face: 'left', colour: '#eeeeea', postWidth: .13, roofColour: '#6f7273', roofRise: .4 }),
      enSash(.7, .8, null, .95, 1.1, 'left')],
    planting: [enBush(.05, 1.6, .9, '#4f6a33', .8)],
  }],
]);

// Hickory Drive, from the 389 position.
enSurvey('Hickory Drive', [627.73, 450.98], [
  // "1608": cream painted-brick ranch under a light grey hip roof. Two white
  // flush garage doors at the south end; a porch under the eave on three
  // white posts before a triple six-over-six window between slate shutters,
  // a lantern, the house number and a red door; two more shuttered windows
  // to the north, a smoke bush at the corner of the porch (389).
  [497392540, [389], {
    style: enHouse('brick', '#e0d5b6', '#9a9c9c', '#f2f2ee'),
    fit: { ...enBase(.15, '#bdb7a8'), parts: sections(-0.0058, 239.05, [605.99, 442.09, 22.4, 10.4, 2.65, 4.75], [601.54, 442.52, 6.6, 7.5, 2.7, 4, 'gable', 'd']) },
    add: [enOverhead(.076, 2.75, 2.15, 'front', '#f3f3ef', { panel: 'flush' }),
      enOverhead(.225, 2.75, 2.15, 'front', '#f3f3ef', { panel: 'flush' }), { ...enLamp(.33), y: 1.95 },
      { ...enSash(.469, 2.75, '#68737f', .45, 1.65), panes: [3, 2] }, { ...enLamp(.58), y: 1.95 },
      enDoor(.615, '#9c2b2b', 2.0), enSash(.75, 1.0, '#68737f', .95, 1.15), enSash(.915, 1.0, '#68737f', .95, 1.15),
      enPorch(.36, .72, 1.4, 'none', 3, { colour: '#f2f2ee', postWidth: .14 }), enDrain(.99)],
    planting: [enBush(.8, 2.0, 2.3, '#6e3c44', 1.4), enBush(.985, 1.8, 2.0, '#4f7a35', 1.1),
      enBed(.55, 4.5, .9, 5, '#d7a85a', .6)],
    driveway: enPave([[611.4, 449.9], [616.5, 449.9], [622.5, 449.6]], 6.4),
  }],
]);

// Lakeview Drive, from the 264-265 position at the bend.
enSurvey('Lakeview Drive', [1051.46, 102.03], [
  // Red brick ranch under a tall brown-grey hip roof. The garage wing's
  // gable faces the street with two white single doors and a round vent; the
  // porch under the main eave has pairs of square white columns on brick
  // piers before a gridded window, the white entry door between two
  // lanterns and a pair; one more window to the east, shrubs along the front
  // (265, 264).
  [476217591, [265, 264], {
    style: enHouse('brick', '#9a5440', '#7a716a', '#f2f2ee'),
    fit: { ...enBase(.3, '#a39b8e'), floor: 234.75, parts: [
      enGable([1036.1, 78.3], 14.2, 13.3, 1.406, 233.571, 4.0, 8.9, 1.406, 'hip'),
      enGable([1026.6, 88.4], 8.4, 7.8, 2.976, 233.571, 4.0, 7.1, 2.976)] },
    add: [enOverhead(.1, 2.5, 2.15, 'front', '#f3f3ef'), enOverhead(.27, 2.5, 2.15, 'front', '#f3f3ef'),
      enVent(.19, 3.75, 'front', .3, .3), enLamp(.36), enDrain(.385),
      { ...enSash(.47, .95, null, .85, 1.45), panes: [2, 3] }, enLamp(.53), enDoor(.58, '#f2f2ee', .4), enLamp(.645),
      { ...enSash(.7, 1.6, null, .85, 1.45), panes: [4, 3] }, enSash(.91, .85, null, .95, 1.3),
      ...[.44, .6, .79].map(u => enPorch(u - .022, u + .022, .55, 'none', 2, { surveyedSupports: true, colour: '#f4f4f0',
        postWidth: .19, postBase: { colour: '#9a5440', material: 'brick', width: .42, height: .75, toGrade: true } }))],
    planting: [...enRow([.63, .67, .74, .78], 1.1, .8, '#3f6a2e', .7), enBush(.84, 1.4, 1.3, '#6a3b3a', .9)],
  }],
]);

// Grand Drive, the office the photo index calls Apache, from the 779
// position.
enSurvey('Grand Drive', [294.25, -1425.4], [
  // Single-storey office in dark variegated red-brown brick under a dark
  // grey hip roof with a wide pale fascia. The north side has five tall
  // narrow white-framed windows tight under the soffit, downspouts at the
  // corner and between the first two; the east end two more narrow windows
  // over an AC unit (779).
  [19, [779], {
    style: enHouse('brick', '#7f4c3f', '#5b5a57', '#d3cdbf'),
    fit: enBase(.15, '#8d877c'),
    add: [...[.043, .188, .376, .562, .752].map(u => ({ ...enSash(u, .52, null, 1.0, 1.4, 'left'), panes: [1, 1] })),
      enDrain(.08, 'left'), enDrain(.004, 'left'), enDrain(.99, 'back'),
      ...[.77, .895].map(u => ({ ...enSash(u, .52, null, 1.0, 1.4, 'back'), panes: [1, 1] }))],
  }],
]);

// Lakeview Village, the three-unit townhouse on the cul-de-sac, from the
// 1020 position.
enSurvey('Lakeview Village', [1264.8, -861.58], [
  // Orange-red brick, three front-gabled garage bays with white raised-panel
  // double doors and dark grey shingles; the entries sit back between the
  // bays behind round ornamental trees, shrubs and a white-stone bed (1020).
  [282198026, [1020], {
    style: enHouse('brick', '#a65a43', '#4f524f', '#f2f2ee'),
    fit: { ...enBase(.15, '#a39d92'), floor: 237.6, parts: [
      enGable([1269.16, -827.62], 32.6, 17.5, 1.484, 237.45, 2.8, 5.9, 1.484, 'hip'),
      enGable([1255.78, -838.91], 7.9, 14, 1.484, 237.45, 2.8, 5.6, -.087),
      enGable([1268.27, -839.99], 8.07, 14, 1.484, 237.45, 2.8, 5.6, -.087),
      enGable([1280.08, -841.0], 8.5, 14, 1.484, 237.45, 2.8, 5.6, -.087)] },
    add: [...[.132, .499, .867].map(u => enOverhead(u, 4.9, 2.2, 'front', '#f4f3ee')),
      ...[.02, .385, .752].map(u => enLamp(u)),
      { ...enDoor(.316, '#f2f2ee', .5), wallAt: [1274.4, -836.9] }, { ...enDoor(.688, '#f2f2ee', .5), wallAt: [1262.3, -835.8] }],
    planting: [enBush(.31, 1.0, .9, '#3f5f2e', 1.0), enBush(.69, 1.0, .9, '#3f5f2e', 1.0),
      enBush(.33, 2.6, 3.4, '#3d5a2b', 10.5), enBush(.69, 2.6, 3.4, '#3d5a2b', 10.5)],
  }],
]);

// Waters Edge Drive, from the 500 position.
enSurvey('Waters Edge Drive', [1072.16, -108.55], [
  // Big storey-and-a-half house: taupe-sided garage wing with two gable
  // dormers over a wooden carriage door and a second bay, a brown
  // standing-seam porch roof over a glazed door, then two stacked-stone
  // front gables, the first with an arched entry between lanterns, the
  // second with a mullioned pair; tan shingles (500). The dormers and the
  // stone chimney are left out: the side dormers do not seat on the wing
  // roof and the chimney breaks the far-LOD budget.
  [591046221, [500], {
    style: enSiding('#c9b596', '#a8957a', '#efeadf'),
    fit: { ...enBase(.2, '#8f8676'), parts: [enGable([1044.82, -132.62], 17.2, 14.2, .938, 232.74, 5.7, 10.2), enGable([1043.06, -135.05], 11.5, 8.2, .938, 232.74, 5.9, 10.2, 2.509), enGable([1047.56, -129.43], 6.4, 8.4, .938, 232.74, 5.6, 9.1, 2.509), enGable([1051.85, -133.03], 5.9, 7.4, .938, 232.74, 5.5, 7.6, 2.509), enGable([1042.19, -120.05], 10.5, 9.3, 2.634, 232.74, 5.4, 9.5)], floor: 235.0 },
    add: [enOverhead(.09, 2.5, 2.3, 'right', '#8a5a36', { panel: 'carriage' }), enOverhead(.223, 2.5, 2.3, 'right', '#c9c2b4'),
      ...[.027, .155, .282].map(u => enLamp(u, 'right')),
      { ...enCladding(.575, 1, 'stone', '#ab977d', 4.4) },
      { ...enDoor(.682, '#5a3a2a', 1.0), w: 1.0, h: 2.3 }, enLamp(.611), enLamp(.73),
      { ...enSash(.54, 1.9, null, .5, 1.6), panes: [3, 2] },
      { ...enSash(.885, 2.2, null, .6, 1.5), panes: [4, 2] }],
    planting: [enBush(.53, 1.2, .8, '#55753a', .8), enBush(.79, 1.4, .8, '#4c6b31', .8)],
  }],
]);

// Lakeview Terrace duplexes, from the 769-772 position.
enSurvey('Lakeview Terrace', [1089.91, 126.35], [
  // Brick duplex under a tan hip roof, its long west side to the street:
  // a front-gabled garage at each end (one wide door each, a round vent in
  // the south gable), two stepped front gables between with a tall window
  // each, and the two entries in shaded porches with lanterns (769, 772).
  [131609886, [769, 772], {
    style: enHouse('brick', '#82594a', '#a89c88', '#ece9e2'),
    fit: { ...enBase(.15, '#9b9387'), blankFaces: ['front'], parts: [
      enGable([1111.6, 108.1], 29.8, 16.6, 2.878, 237.304, 2.7, 7.4, 2.878, 'hip'),
      enGable([1104.78, 98.45], 7.0, 7, 2.848, 237.304, 2.7, 5.3, 1.277),
      enGable([1106.1, 105.92], 5.1, 7, 2.848, 237.304, 2.7, 4.8, 1.277),
      enGable([1108.13, 110.91], 5.7, 8, 2.848, 237.304, 2.7, 6.5, 1.277),
      enGable([1111.27, 119.92], 6.6, 7, 2.848, 237.304, 2.7, 5.2, 1.277)] },
    add: [enOverhead(.14, 4.9, 2.15, 'right', '#e9e4da'), enOverhead(.884, 4.9, 2.15, 'right', '#e9e4da'),
      enLamp(.25, 'right'), { ...enDoor(.335, '#7a3f2e', .3, 'right') }, enDrain(.348, 'right'),
      enSash(.418, .8, null, .8, 1.45, 'right'), enSash(.57, .85, null, .8, 1.45, 'right'), enDrain(.636, 'right'),
      enLamp(.72, 'right'), { ...enDoor(.752, '#e9e6de', .25, 'right') }, enLamp(.98, 'right'),
      { kind: 'window', style: 'round-louvre', face: 'right', u: .884, w: .5, h: .5, y: 3.3, gable: true }],
    planting: [enBush(.36, 1.4, .8, '#3d5f2d', .8), enBush(.66, .8, .5, '#4a6b31', .6)],
  }],
  // The matching duplex south of the drive: one front gable over a pair of
  // double garage doors with a round vent, the north entry in a shaded porch
  // with a lantern; most of it behind a young tree and a parked car (769, 770).
  [968778712, [769, 770], {
    style: enHouse('brick', '#94705c', '#a89c88', '#ece9e2'),
    fit: { ...enBase(.15, '#9b9387'), blankFaces: ['front'], parts: [
      enGable([1117.4, 151.5], 31.2, 18.6, 3.137, 237.865, 2.85, 6.7, 3.137, 'hip'),
      enGable([1113.6, 151.07], 13, 11.6, 3.137, 237.865, 2.85, 6.9, 1.566),
      enGable([1110.2, 148.0], 6.9, 5.6, 3.137, 237.865, 2.85, 5.1, 1.566)] },
    add: [enOverhead(.39, 4.6, 2.15, 'right', '#e9e4da'), enOverhead(.552, 4.6, 2.15, 'right', '#e9e4da'),
      { kind: 'window', style: 'round-louvre', face: 'right', u: .47, w: .5, h: .5, y: 3.1, gable: true },
      enLamp(.235, 'right'), enDoor(.26, '#e9e6de', .25, 'right'), enLamp(.71, 'right')],
    planting: [enBush(.66, 1.0, .8, '#3d5f2d', .7)],
  }],
]);

// Parkview Circle, from the 640-643 position.
enSurvey('Parkview Circle', [1009.32, 255.68], [
  // Beige vinyl two-storey: a big front gable with a round vent and a skirt
  // roof over two cream garage doors between cultured-stone piers with
  // lanterns, a small gable over the shuttered upper pair, and a one-storey
  // wing at the west with a shuttered pair; red Japanese maple by the door
  // (643).
  [808419185, [643], {
    style: enSiding('#d3c6a6', '#7d7266', '#e9e2d0'),
    // The mapped outline is a rough oval, so the walls follow the photo's
    // massing: two-storey hip block, garage gable, family room, west wing.
    fit: { ...enBase(.2, '#a69d8c'), floor: 234.25, outlineWalls: false,
      roofOutline: [[1002.29, 221.22], [1012.28, 220.95], [1012.32, 222.45], [1019.62, 222.26], [1019.85, 230.75],
        [1017.85, 230.81], [1018.06, 238.8], [1010.46, 239.01], [1010.35, 234.71], [1007.55, 234.78], [1007.54, 234.58],
        [1006.74, 234.6], [1006.78, 236.1], [1001.69, 236.24], [1001.53, 230.24], [1002.53, 230.21]],
      parts: [enGable([1007.47, 227.83], 10, 13.5, 1.5442, 233.81, 5.6, 8.0, 3.115, 'hip'),
        enGable([1009.0, 232.89], 3.0, 3.7, 1.5442, 233.81, 5.6, 7.0, 3.115),
        enGable([1014.16, 234.91], 7.6, 8.0, 1.5442, 233.81, 3.0, 6.4, 3.115),
        enGable([1016.09, 226.6], 7.3, 8.5, 1.5442, 233.81, 3.0, 5.2, 3.115, 'hip'),
        enGable([1004.16, 233.17], 5.1, 6.0, 1.5442, 233.81, 2.9, 4.6, 3.115)] },
    add: [enOverhead(.5694, 2.75, 2.15, 'front', '#e3d9be', { panel: 'flush' }),
      enOverhead(.759, 2.75, 2.15, 'front', '#e3d9be', { panel: 'flush' }),
      ...[[.4595, .4913], [.6503, .6792], [.8382, .8699]].map(([a, c]) => enCladding(a, c, 'stone', '#b5a385', 2.7)),
      enLamp(.4754), enLamp(.854),
      enPorch(.447, .882, .45, 'shed', 0, { roofColour: '#7d7266', eaveDrop: .1, roofRise: .25 }),
      { kind: 'window', style: 'round-louvre', face: 'front', u: .6647, w: .62, h: .62, y: 3.7, gable: true },
      { ...enSash(.1185, 1.3, '#4a3b32', .9, 1.3), panes: [4, 2] }, { ...enSash(.3699, 1.0, '#4a3b32', 3.3, 1.2), panes: [4, 2] },
      enDoor(.396, '#efe9dc', .5)],
    planting: [enBush(.41, 2.2, 2.6, '#6a2a2e', 1.3), enBush(.19, 1.0, .8, '#4c6b31', .6), enBush(.9, .9, .7, '#6a2a2e', .6)],
  }],
  // Beige vinyl storey-and-a-half over a walk-out with brick across the
  // front: a brick gable with an arched window, the entry set back beside
  // it and a brick garage wing with a wide door; the west wall has two tall
  // narrow windows, transoms above and basement windows (640, 643).
  [668412498, [640, 643], {
    style: enSiding('#cbbd9a', '#6e655c', '#ece6d6'),
    fit: { ...enBase(.25, '#a39a8a'), floor: 235.0 },
    add: [enCladding(0, .44, 'brick', '#8d5444', 3.7), enCladding(.44, 1, 'brick', '#8d5444', 4.0),
      { ...enCladding(.69, 1, 'brick', '#8d5444', 4.0), face: 'left' },
      { ...enSash(.12, 1.3, null, .8, 1.7), style: 'arched', archRise: .3, panes: [2, 3] },
      enDoor(.29, '#6b4a36', .4), enLamp(.25), enOverhead(.645, 4.9, 2.15, 'front', '#e8e2d2'), enLamp(.92),
      ...[.43, .571].flatMap(u => [{ ...enSash(u, .5, null, 1.95, 1.8, 'left'), panes: [1, 2] },
        { ...enSash(u, .5, null, 4.3, .45, 'left'), panes: [1, 1] }]),
      { ...enSash(.42, .75, null, -.5, .8, 'left'), panes: [2, 1] }, { ...enSash(.608, .75, null, -.5, .7, 'left'), panes: [2, 1] },
      enSash(.84, .8, null, .9, 1.3, 'left')],
    planting: [enBush(.33, 1.6, .9, '#3f6a2e', .9), enBush(.55, 1.4, .8, '#3f6a2e', .8),
      ...enRow([.35, .5, .6], 1.4, .9, '#2f4f2a', .7).map(f => ({ ...f, face: 'left' }))],
  }],
]);
// ==== GROUP A END ====

// ==== GROUP B1 BEGIN (Morningside, 16th, Liv 232, Burnam, 15th Terrace, 15th, Snow) ====
// Morningside Drive, the 1600 block, from the 347-349 position.
enSurvey('Morningside Drive', [846.61, 493.63], [
  // "1603": buff brick hip-roofed ranch, light grey shingles, white trim. A
  // single sash, a pair, the glass storm-doored entry recessed behind two
  // white posts beside a second pair, a lantern on the brick pier, then two
  // flush white garage doors under a white band; boxwoods in a stone-edged
  // bed along the north half (347).
  [649252722, [347], {
    style: enHouse('brick', '#a39582', '#9c9a93', '#f1f1ec'),
    fit: enBase(.2, '#9d978c'),
    keep: f => f.face === 'back',
    add: [enDrain(.018), enSash(.114, .82, null, 1.05, 1.22), enSash(.291, 1.7, null, 1.05, 1.22),
      { ...enDoor(.426, '#3b3530', .3), coveredByPorch: true },
      enPorch(.456, .586, 1.6, 'none', 2, { colour: enWhite, postWidth: .14 }),
      enSash(.577, 1.6, null, 1.05, 1.22), enLamp(.696),
      enOverhead(.778, 2.45, 2.1, 'front', '#f1f0ec', { panel: 'flush' }),
      enOverhead(.911, 2.45, 2.1, 'front', '#f1f0ec', { panel: 'flush' }),
      enCladding(.715, .985, 'siding', '#f0efea', 2.8, 2.2), enDrain(.997)],
    planting: enRow([.04, .09, .15, .2, .25, .3, .35], .65, .55, '#4d7a2d', .8),
  }],
  // Red-brown brick ranch, gable ends north and south with cream siding in
  // the gables and grey-brown shingles. One window high in the north gable
  // wall; two white garage doors at the north end of the front, a window by
  // the entry and a cream-sided bay further south, mostly behind a tree
  // (347, 348).
  [183698268, [347, 348], {
    style: enHouse('brick', '#8b5242', '#86827a', enWhite, { wall2: { material: 'siding', colour: '#e8e1cb', where: 'gables' } }),
    fit: enBase(.2, '#9d978c'),
    keep: () => false,
    add: [enDrain(.006), enOverhead(.073, 2.45, 2.1, 'front', '#efeeea'), enOverhead(.19, 2.45, 2.1, 'front', '#efeeea'),
      enSash(.315, 1.0, null, 1.0, 1.3), enCladding(.526, .6, 'siding', '#e3dcc6', 3.2), enSash(.708, .9, null, 1.0, 1.25),
      enSash(.6, .75, null, 1.05, 1.1, 'left'), enDrain(.01, 'left')],
  }],
  // Red-brown brick hip-roofed ranch with brown shingles. An open two-car
  // bay at the south end under a cream-sided header, a brick pier, a recessed
  // porch on a stained timber post with a knee brace before the door, and a
  // window at the north end; ferns along the north bed (349).
  [521949191, [349], {
    style: enHouse('brick', '#a3664c', '#8b7c6f', '#efe9da'),
    fit: enBase(.15, '#9a948a'),
    keep: () => false,
    add: [enOverhead(.162, 5.2, 2.0, 'front', '#3a3631', { openDepth: 5.5, wallAt: [826.38, 495.74] }),
      enCladding(.04, .285, 'siding', '#ece3c8', 2.85, 2.0),
      { ...enDoor(.39, '#4f3d2f', .5), coveredByPorch: true },
      enPorch(.32, .46, 1.4, 'none', 1, { colour: '#5d4330', postAt: .76, braces: true }),
      enSash(.89, .95, null, 1.0, 1.2), enDrain(.995)],
    planting: enRow([.86, .91, .96], .8, .5, '#5f8a3a', .7),
  }],
  // Brown brick hip-roofed ranch, light brown shingles. A window, a long
  // shaded recess with a white post before a glass storm door and sidelight,
  // a brick pier with a plaque, one wide flush cream garage door and a big
  // round bush at the north corner; three windows on the north wall (349).
  [491512574, [349, 348], {
    style: enHouse('brick', '#8f5f4b', '#968b80', '#efeee9'),
    fit: enBase(.18, '#9a948a'),
    keep: () => false,
    add: [enSash(.15, 1.1, null, 1.0, 1.25),
      enPorch(.17, .5, 1.3, 'none', 1, { colour: enWhite, postAt: .96, postWidth: .14 }),
      enDoor(.525, '#efefea', .35), enSash(.578, .55, null, .9, 1.4),
      enOverhead(.795, 5.3, 2.15, 'front', '#ece6d6', { panel: 'flush' }), enDrain(.985),
      ...enLights('right', [.25, .6, .82], .75, 1.0, 1.2)],
    planting: [enBush(.4, 4.2, 1.5, '#6a9a38', 1.4), enBush(.93, 2.2, 1.6, '#4f7f2f', 1.1),
      ...enRow([.04, .09], .9, .7, '#4a6e2c', .8)],
  }],
]);
// 16th Street, from the 462/464 position at 311.
enSurvey('16th Street', [656.70, 522.92], [
  // Dark red-brown brick under a hipped grey-brown roof with a dark fascia;
  // the north end toward the street shows two tall casements with diamond
  // leaded lights over big bushes; a tall tree hides the rest (462).
  [638366678, [462], {
    style: enHouse('brick', '#7a4636', '#6f675e', '#4f4037'),
    fit: { ...enBase(.2, '#6b4a3f'),
      parts: [enGable([648.2, 547.5], 28.4, 12.5, 3.141, 241.785, 3.8, 7.6, 3.141, 'hip')] },
    keep: () => false,
    add: [{ ...enSash(.122, 1.06, null, 1.05, 1.4, 'left'), panes: [2, 4], frame: '#2d2723' },
      { ...enSash(.386, 1.06, null, 1.05, 1.4, 'left'), panes: [2, 4], frame: '#2d2723' }],
    planting: [{ ...enBush(.14, 2.6, 1.9, '#4a6f2e', 1.3), face: 'left' },
      { ...enBush(.6, 3.2, 2.6, '#53793a', 1.6), face: 'left' },
      { ...enBush(.85, 3.4, 2.8, '#4f7434', 1.8), face: 'left' }],
  }],
  // Long brick ranch behind two street trees: a tan stucco recess with a red
  // door at the west, a wide three-part picture window in red-brown brick
  // over a raised brick bed, and tan stucco again at the east end (464).
  [797908858, [464], {
    style: enHouse('brick', '#9a5643', '#6a655e'),
    fit: enBase(.2, '#9d978c'),
    keep: () => false,
    add: [{ ...enCladding(.285, .42, 'stucco', '#d8c3a2', 3.4), face: 'right' },
      enDoor(.405, '#8a3328', .5, 'right'), enPicture(.54, 3.4, .55, 1.45, 'right'),
      { ...enCladding(.855, 1, 'stucco', '#d8c3a2', 3.4), face: 'right' }],
  }],
]);
// Livingston County Road 232 (LIV 232), from the 535 position (October 2013).
enSurvey('Livingston County Road 232', [1412.64, 530.41], [
  // Small painted concrete-block house, its gable end to the road with two
  // boarded windows and a grey shingle roof; a low lean-to of weathered grey
  // boards with one window at the east end, and a white side wall with a
  // plain door on the west (535, 571, 572).
  [632285168, [535, 571, 572], {
    style: enHouse('block', '#d3cfc5', '#8b8984', '#d6d5cf'),
    fit: { ...enBase(.12, '#a9a69e'),
      parts: [enGable([1412.39, 542.55], 6.22, 7.2, 1.601, 241.289, 2.4, 4.3, .03),
        { ...enGable([1417.55, 542.6], 4.11, 7.25, 1.601, 241.289, 2.3, 2.3, .03, 'shed'), eaves: [2.1, 2.3] }] },
    keep: () => false,
    add: [{ ...enCladding(0, .402, 'wood', '#aba596', 2.3), face: 'front' },
      { ...enCladding(0, 1, 'wood', '#aba596', 2.3), face: 'left' },
      { ...enSash(.212, .82, null, .55, .78), frame: '#e0ddd5' },
      enBoard(.528, .604, .85, 1.8, 'front', '#b9a27f'), enBoard(.793, .869, .85, 1.8, 'front', '#b9a27f'),
      { ...enCladding(0, 1, 'siding', '#e9e9e3', 2.4), face: 'right' },
      enMan(.47, 'right', '#7b7468')],
  }],
]);
// 15th Terrace, from the 737/738 position at 220.
enSurvey('15th Terrace', [750.82, 609.15], [
  // Red-brown brick hip-roofed ranch with a grey roof and a brick chimney: two
  // shuttered windows, a white storm door over its steps, a shuttered
  // five-light picture window, then an open garage bay under a cream board
  // header at the west end; the west wall is pale blue-grey siding with one
  // window behind shrubs (738, 737).
  [241396469, [738, 737], {
    style: enHouse('brick', '#8b4e3e', '#7f7b74'),
    fit: enBase(.15, '#9a948a'),
    keep: () => false,
    add: [enSash(.096, 1.0, '#3b302b', .95, 1.2), enSash(.25, 1.0, '#3b302b', .95, 1.2),
      enDoor(.44, '#efefea', .4), { ...enSash(.61, 3.0, '#3b302b', .85, 1.35), panes: [5, 1] },
      enOverhead(.8675, 4.3, 2.1, 'front', '#3a3631', { openDepth: 5.5, wallAt: [769.14, 624.5] }),
      enCladding(.77, .965, 'siding', '#e7e1cc', 2.9, 2.1), enDrain(.997),
      { ...enCladding(0, 1, 'siding', '#c9d0cc', 3.0), face: 'right' },
      enSash(.3, 1.0, null, 1.0, .95, 'right'),
      enStack([775.2, 629.4], 243.085, 5.9, .9, '#8a4b3b')],
    planting: [{ ...enBush(.15, 1.4, 1.2, '#4f7a35', .8), face: 'right' },
      { ...enBush(.5, 1.6, 1.5, '#5b2f2c', .9), face: 'right' },
      { ...enBush(.72, 1.8, 1.4, '#567f3a', .9), face: 'right' }],
  }],
]);
// 15th Street, from the 425/426 position at 500.
enSurvey('15th Street', [524.50, 729.96], [
  // White vinyl gable-front garage with a light grey roof: one white panel
  // door and a light on the south end, a two-pane window high on the east
  // wall above a board fence that runs across to the house (426).
  [659, [426], {
    style: enSiding('#ecece8', '#9a9893'),
    keep: () => false,
    add: [enOverhead(.42, 2.4, 2.1, 'front', '#f3f3ef'), enLamp(.8),
      { ...enSash(.41, 1.2, null, 1.35, .7, 'right'), panes: [2, 1] },
      enFence([[505.0, 721.15], [514.1, 721.0]], 1.8, '#a09584')],
  }],
  // Greige vinyl gable-front garage with a grey roof and one wide flush white
  // door on the north end, half hidden behind the porch next door (425, 426).
  [671, [425, 426], {
    style: enSiding('#c6baa2', '#85827c'),
    keep: () => false,
    add: [enOverhead(.54, 3.6, 2.3, 'front', '#f3f3ef', { panel: 'flush' })],
  }],
]);
// Snow Street, from the 1007 position looking east.
enSurvey('Snow Street', [190.97, 743.36], [
  // White sided cottage with a grey roof, a red brick chimney and a dark skirt,
  // seen from the west: a white panel garage door on the low west wing, a
  // small window and a storm-doored entry on the wing's south side, three
  // sash windows along the west wall and two in the south gable (1007).
  [661, [1007], {
    style: enSiding('#efefeb', '#8f8f8b'),
    fit: enBase(.55, '#34322f'),
    keep: () => false,
    add: [enOverhead(.118, 2.4, 2.1, 'back', '#f3f3ef'),
      enSash(.164, .6, null, 1.0, .8, 'left'), enDoor(.33, '#f2f2ee', .35, 'left'),
      enSash(.485, .84, null, .85, 1.4, 'back'), enSash(.638, .84, null, .85, 1.4, 'back'),
      enSash(.77, .8, null, .85, 1.4, 'back'),
      enSash(.48, .8, null, .85, 1.3, 'left'), enSash(.8, .8, null, .85, 1.3, 'left'),
      { ...enStack([221.0, 729.9], 233.124, 7.0, .7, '#8f4a3a'), aboveRoof: .9 }],
  }],
]);
// ==== GROUP B1 END ====

// ==== GROUP B2 BEGIN (Trenton Road, Villa, Central, McVey, 12th) ====
// Trenton Road, south side, from the 304/305 position.
enSurvey('Trenton Road', [1065.72, 728.43], [
  // Powder-blue lap-sided garage under a weathered brown shingle gable; its
  // north eave wall to the road is blank (304).
  [19047444, [304], {
    style: enSiding('#b7c5cc', '#6d6458', '#e9e9e4'),
    fit: { ...enBase(.1, '#9d9a92'), blankFaces: ['front'] },
  }],
  // White lap-sided house on a slate-blue skirt: a silver standing-seam
  // gable block at the west end shows its gable to the road (one window and
  // a round vent); a lower, dark-shingled east wing has a small high window
  // beside the downspout and one window in its east wall (304, 305).
  [183209199, [304, 305], {
    style: enMetalRoof('siding', '#eeeeea', '#c8cccb', '#f1f1ed'),
    fit: { ...enBase(.6, '#6e7d92'), parts: sections(3.0912, 238.07, [1043.85, 755.55, 9.2, 9, 3.4, 4.4, 'gable', 'd', { roofColour: '#5f5e5a' }], [1039.5, 755.57, 9.4, 5.1, 3.4, 5.7], [1035.86, 756.96, 6.6, 3.1, 2.7, 3.4, 'shed', 'w', { eaves: [3.4, 2.7] }]) },
    add: [enSash(.7, .7, null, 1.2, 1.15, 'left'), enSash(.57, .5, null, 1.5, .6, 'left'), enVent(.625, 4.2, 'left', .4, .4),
      enSash(.33, .55, null, 1.4, .8, 'left'), enDrain(.45, 'left'),
      enSash(.81, .72, null, 1.45, 1.2, 'back')],
    outline: [[1034.47, 760.23], [1048.28, 760.03], [1048.12, 750.83], [1036.72, 751.11], [1036.84, 753.6], [1034.2, 753.74]],
  }],
  // Cream vinyl house, brown shingle gable: only the west gable end shows
  // past the big maple, with two sash and two small shrubs (304).
  [840261068, [304], {
    style: enSiding('#e9e2c6', '#6f6559', '#f1efe6'),
    fit: enBase(.3, '#a29e94'),
    add: [enSash(.3, .78, null, .9, 1.2, 'right'), enSash(.68, .78, null, .9, 1.2, 'right')],
    planting: [{ ...enBush(.32, .8, .7, '#4f6b31', .5), face: 'right' }, { ...enBush(.72, 1.0, .8, '#476430', .5), face: 'right' }],
  }],
]);

// Villa Street at Central, from the 988/990 position.
enSurvey('Villa Street', [760.29, 776.76], [
  // White vinyl ranch under grey shingles, satellite dish at the west end.
  // The west gable wall has two narrow high windows; the front a sash over a
  // clipped hedge and cone shrub, red barberries and a brown-railed wood deck
  // before the entry (the door and east half are behind the maple) (990).
  [203527000, [990], {
    style: enSiding('#eeeeea', '#8b8c89', '#f2f2ee'),
    fit: enBase(.28, '#a3a097'),
    add: [enSash(.165, .72, null, 1.2, 1.08), enDoor(.53, '#efefeb', .5),
      enPorch(.38, .62, 1.7, 'none', 0, { railing: true, railPattern: 'open', stepAt: .625,
        colour: '#8a5a3e', deckColour: '#8a5a3e' }),
      enSash(.29, .45, null, 1.0, 1.1, 'left'), enSash(.67, .45, null, 1.0, 1.1, 'left'), enDrain(.01)],
    planting: [enBush(.04, .7, 1.2, '#3f6430', .5), ...enRow([.1, .16, .22, .27], 1.1, .65, '#4a6e31', .55),
      ...enRow([.33, .39, .44], 1.1, .9, '#7a3b33', .6)],
  }],
]);

// Central Street, from the 711 position.
enSurvey('Central Street', [803.57, 816.48], [
  // White lap-sided house under grey shingles with its gable end to Central:
  // a small attic window and a black-shuttered window below; brown-railed
  // porch deck along the north side (711, 988).
  [735405642, [711, 988], {
    style: enSiding('#efefeb', '#8d8e8b', '#f3f3ef'),
    fit: enBase(.3, '#a29f97'),
    add: [{ ...enSash(.49, .55, null, 2.85, .55), gable: true }, enSash(.64, .85, '#2b2f33', .8, 1.4),
      enPorch(.2, .72, 1.8, 'none', 0, { face: 'right', railing: true, railPattern: 'open', stepAt: .5,
        colour: '#5b4636', deckColour: '#6d5644' }),
      enDoor(.5, '#eeeeea', .5, 'right'), enSash(.36, .85, null, .9, 1.2, 'right'), enSash(.93, .8, null, .9, 1.2, 'right')],
  }],
]);

// Central Street, west of Villa, from the 953 position.
enSurvey('Central Street', [764.82, 847.69], [
  // Small white lap-sided house under a grey shingle gable running north-
  // south; the eave wall toward Central is blank (953).
  [1069671124, [953], {
    style: enSiding('#e6e9e8', '#8a8b88', '#eeeeea'),
    fit: { ...enBase(.25, '#a19e96'), blankFaces: ['right'] },
  }],
]);

// 12th Street at McVey, from the 765-768 position.
enSurvey('12th Street', [1059.87, 891.86], [
  // White vinyl ranch, light grey shingles and sage-green shutters: shuttered
  // sash, a green storm door under a lantern on a two-step stoop, then two
  // more shuttered sash and a round bush (765).
  [987325600, [765], {
    style: enSiding('#efefeb', '#b9bab5', '#f3f3ef'),
    fit: enBase(.3, '#a6a399'),
    add: [enSash(.155, .85, '#6f8a6a', .9, 1.15), enDoor(.398, '#7b9a78', .5), enLamp(.433), enDrain(.313),
      enSash(.55, .85, '#6f8a6a', .9, 1.15), enSash(.79, .85, '#6f8a6a', .9, 1.15)],
    planting: [enBush(.74, 1.8, 1.1, '#41672f', .9), enBush(.42, .7, .5, '#5d7c3a', .5)],
  }],
  // Not a house: a white ribbed-steel garage under a low white metal gable to
  // the street, one wide white overhead door with a row of five lights; a
  // small window and a white man door in the west wall (768, 765).
  [504820612, [768, 765], {
    style: enMetalRoof('metal', '#eceeeb', '#e4e6e3', '#f2f2ef', { form: 'other', storeys: 1, metalPanelWidth: .9 }),
    fit: { ...enBase(.1, '#a29f98'), blankFaces: ['right', 'back'] },
    add: [enOverhead(.5, 5.0, 2.75, 'front', '#f1f1ee', { windows: 5 }),
      enSash(.58, .5, null, 1.3, .5, 'left'), enMan(.76, 'left', '#f0f0ec')],
  }],
  // White vinyl house, light grey shingles, satellite dish on the east gable.
  // The east gable wall has two narrow windows; the north wall a sash, a
  // smaller high one and a pair behind a tall white picket privacy fence;
  // the low flat-roofed north-west wing one sash (766, 767).
  [70239361, [766, 767], {
    style: enSiding('#f0f0ec', '#c4c5c0', '#f4f4f0'),
    fit: enBase(.35, '#a5a29a'),
    add: [enSash(.126, 1.0, null, .95, 1.3), enSash(.27, .62, null, 1.35, .9),
      enSash(.385, .65, null, 1.3, .8), enSash(.45, .65, null, 1.3, .8), enSash(.69, .75, null, .8, .9),
      enSash(.21, .5, null, .75, 1.3, 'left'), enSash(.46, .5, null, .75, 1.3, 'left'), enDrain(.01),
      enFence([[1050.0, 904.4], [1042.5, 904.4]], 2.0, '#f1f1ec')],
  }],
]);
// ==== GROUP B2 END ====

// ==== GROUP C1 BEGIN (Oak, Maple, 10th, John F Kennedy, Easton) ====
// Oak Street alley at the 2377/2378 position, looking west between the two garages.
enSurvey('Oak Street', [807.27, 1056.99], [
  // Red-brown brick garage under grey shingles with pale grey lap siding in
  // the gables: one white raised-panel overhead door between brick piers in
  // its east gable to Oak (2377, 2378).
  [235467544, [2377, 2378], {
    style: enHouse('brick', '#8d4636', '#6d6d69', '#f0f0ec', { wall2: { material: 'siding', colour: '#e2e4e2', where: 'gables' } }),
    fit: enBase(.1, '#a29f98'),
    keep: () => false,
    add: [enOverhead(.5, 2.9, 2.1, 'front', '#f1f1ee', { panels: [4, 4] })],
  }],
  // White lap-sided outbuilding under grey-brown shingles; its north eave
  // wall to the gravel alley is blank. The east gable to Oak is behind a
  // parked travel trailer and a white two-rail fence (2377, 2378).
  [526551908, [2377, 2378], {
    style: enSiding('#eeeeea', '#6c675f', '#f1f1ed'),
    fit: { ...enBase(.1, '#a29f98'), blankFaces: ['right'] },
  }],
]);

// Maple Street, from the 2392 position (July 2023).
enSurvey('Maple Street', [700.42, 1065.47], [
  // Weathered white vertical-board garage under dark grey shingles, its gable
  // to Maple: two flush white overhead doors either side of a narrow pier and
  // a small square vent near the peak (2392).
  [265113942, [2392], {
    style: enHouse('wood', '#e2e0d6', '#5e6160', '#efefea'),
    fit: enBase(.1, '#a29f98'),
    keep: () => false,
    add: [enOverhead(.28, 2.9, 2.25, 'front', '#efefeb', { panel: 'flush' }),
      enOverhead(.735, 2.9, 2.25, 'front', '#efefeb', { panel: 'flush' }), { ...enVent(.5, 2.9, 'front', .3, .3), shape: 'rect' }],
  }],
]);

// Maple Street, from the 2648 position (July 2023).
enSurvey('Maple Street', [700.6, 1177.91], [
  // Not a house: a white ribbed-steel shop under a silver standing-seam gable,
  // its long east eave wall to Maple. A small gabled white-steel entry with
  // brown trim and a white door, a wide white roll-up door, a red banner sign,
  // a second roll-up door with a brown panel above (2648). Mapped as a house;
  // drawn as the industrial shop it is (December 21). Only these two overhead
  // doors and the entry show in 2648.
  [133924603, [2648], {
    from: 'house', kind: 'industrial',
    style: enMetalRoof('metal', '#eef0ee', '#b9bcbc', '#f2f2ef', { form: 'other', storeys: 1, metalPanelWidth: .9 }),
    fit: enBase(.1, '#a29f98'),
    keep: () => false,
    add: [enPorch(.162, .291, 1.8, 'gable', 0, { enclosed: true, wallColour: '#eef0ee', wallMaterial: 'metal',
      colour: '#6e4a33', roofColour: '#b9bcbc', doorColour: '#f2f2ef', doorWidth: .8, stepAt: .5 }),
    enOverhead(.517, 5.3, 2.5, 'front', '#f3f3f0', { panel: 'flush', panels: [1, 12] }),
    enCladding(.723, .739, 'metal', '#b3262c', 2.9, .9),
    enOverhead(.853, 2.7, 2.25, 'front', '#f3f3f0', { panel: 'flush', panels: [1, 11] }),
    enCladding(.876, .937, 'metal', '#7a4a34', 3.1, 2.35)],
  }],
]);

// Oak Street, from the 2652/2653 position.
enSurvey('Oak Street', [809.12, 1181.44], [
  // Low white vertical-board outbuilding under a dark shingle roof running
  // north-south; its west eave wall is blank under vines and shrubs (2653).
  [598707798, [2653], {
    style: enHouse('wood', '#e3e2d8', '#2f3234', '#8d8b82'),
    fit: { ...enBase(.1, '#9d9a92'), blankFaces: ['front'] },
    planting: enRow([.12, .32, .52, .72, .9], 1.7, 1.5, '#4a6a2e', .55),
  }],
  // Beige vinyl garage under brown shingles with rust-brown rakes: a wide
  // white overhead door and a half-round vent in its south gable to the gravel
  // drive. The south half of the west eave wall is blank behind a chain-link
  // fence; the north half is behind shrubs (2652, 2653).
  [434445372, [2652, 2653], {
    style: enSiding('#d9d1bb', '#8b7360', '#7b4a32'),
    fit: { ...enBase(.1, '#a29f97'), blankFaces: ['front'] },
    add: [enOverhead(.49, 4.3, 2.25, 'right', '#f0efea', { panel: 'flush' }), enVent(.5, 3.3, 'right', .6, .4),
      enDrain(.97)],
  }],
]);

// John F Kennedy Terrace, from the 1016/1018 position.
enSurvey('John F Kennedy Terrace', [1049.95, 1168.66], [
  // Greige vinyl ranch under light grey shingles: an open single garage bay
  // at the west end, then a flat white aluminium canopy on one post over a
  // paired window and a white storm door, and a wide-cased window east (1018).
  [699644423, [1018], {
    style: enSiding('#bdb9a6', '#9a9b97', '#f1f1ed'),
    fit: enBase(.25, '#a9a69e'),
    keep: () => false,
    add: [enOverhead(.187, 2.55, 2.0, 'front', '#3a3631', { openDepth: 5.5, wallAt: [1043.9, 1155.56] }),
      enPorch(.327, .734, 1.3, 'shed', 1, { colour: '#f2f2ee', postAt: .97, postWidth: .1, roofColour: '#efefeb',
        roofRise: .15, stepAt: .77, concreteColour: '#b7b4ab' }),
      enSash(.456, 1.6, null, .75, 1.25), { ...enDoor(.641, '#f0f0ec', .35), coveredByPorch: true },
      enSash(.848, 1.05, null, .75, 1.3), enDrain(.02), enDrain(.985)],
  }],
  // White vinyl house under light grey shingles on a dark block base: a red-
  // brown wood deck with spindle rails along the north wall to the door, its
  // steps running down to the west, then a navy-shuttered paired window; two
  // shuttered windows in the west gable wall. The east half is behind a
  // maple (1016).
  [1034950619, [1016], {
    style: enSiding('#f0f0ec', '#a6a5a0', '#f3f3ef'),
    fit: { ...enBase(.7, '#5f6163', 'block'), floor: 241.35 },
    keep: () => false,
    add: [enPorch(.36, .62, 2.4, 'none', 0, { railing: [0, 1], colour: '#8e4636', deckColour: '#8e4636', stepSide: 'right' }),
      enDoor(.609, '#2f2b29', .5), enSash(.806, 1.45, '#28324c', .8, 1.3),
      enSash(.16, .85, '#28324c', .8, 1.3, 'right'), enSash(.675, .85, '#28324c', .8, 1.3, 'right')],
    planting: [enBush(.56, 1.4, .8, '#8f9b3c', 2.6), enBush(.97, 1.0, 1.0, '#4d6b30', .6)],
  }],
]);

// Easton Street at John F Kennedy Avenue, from the 2414 position (July 2023).
enSurvey('Easton Street', [592.07, 1233.48], [
  // White lap-sided bungalow on a tall block base under a grey-brown hip
  // roof with a brick chimney. Three windows of different heights on the
  // Easton side; a gabled corner porch facing John F Kennedy Avenue on two
  // white columns over brick piers, brick steps with white rails, the door,
  // a lantern and a window behind (2414, 257).
  [573668231, [2414, 2637, 257], {
    style: enSiding('#ecebe6', '#857d74', '#efefea'),
    fit: { ...enBase(.9, '#9e988c', 'block'), floor: 240.75, outlineWalls: false,
      parts: [enGable([573.1, 1253.75], 11.9, 8.5, 3.138, 239.886, 3.4, 6.3, 3.138, 'hip')] },
    keep: () => false,
    add: [enSash(.132, .75, null, 1.1, 1.15), enSash(.451, 1.0, null, .5, 1.85), enSash(.764, .85, null, .7, 1.65),
      enDrain(.005),
      enPorch(0, .68, 2.0, 'gable', 2, { face: 'right', gableSiding: true, vent: .35, colour: '#efefea',
        postWidth: .3, postBase: { colour: '#8c4a3a', width: .48 }, stepAt: .59, stepRails: true,
        stepRailColour: '#e9e9e4', stepMaterial: 'brick', concreteColour: '#8c4a3a', roofColour: '#857d74' }),
      { ...enDoor(.5, '#3b3532', .5, 'right'), coveredByPorch: true }, enSash(.08, .8, null, .6, 1.5, 'right'),
      enLamp(.35, 'right'),
      enStack([573.8, 1256.6], 239.886, 7.0, .55, '#9a4a3a')],
  }],
  // Weathered white lap-sided shed under taupe shingles, its gables north
  // and south: an open bay under a pent hood in the north gable, two boarded
  // narrow windows in the east wall, a blank south gable (2414, 257).
  [564674216, [2414, 257], {
    style: enSiding('#e8e7e1', '#8c8378', '#ecebe6'),
    fit: { ...enBase(.1, '#a29f98'), blankFaces: ['left'] },
    keep: () => false,
    add: [enBoard(.18, .29, .8, 1.9, 'front', '#efeeea'), enBoard(.5, .615, .8, 1.9, 'front', '#efeeea'),
      enOverhead(.5, 2.7, 2.0, 'right', '#2f2d2a', { openDepth: 4.0, wallAt: [580.5, 1262.03] }),
      enPorch(0, 1, .55, 'shed', 0, { face: 'right', roofColour: '#8c8378', roofRise: .2, colour: '#ecebe6' })],
  }],
]);
// ==== GROUP C1 END ====

// ==== GROUP C2 BEGIN (N Washington, 11th, Elm, Locust) ====
// Locust Street at 11th, from the 2261 position looking north-east.
enSurvey('Locust Street', [239.88, 1020.79], [
  // Orange-red brick ranch under a dark charcoal shingle roof, hipped at the
  // north end, with a big capped brick chimney behind the ridge and pale sage
  // siding in the south gable. Along Locust: a sash between cream shutters, a
  // white-framed three-part picture window, the white door with a sidelight
  // in a shaded recess between white jambs, a small square leaded window and
  // a second cream-shuttered sash; one tall window in the south gable wall
  // and clipped boxwoods along the front (2261).
  [814, [2261], {
    style: enHouse('brick', '#a65a42', '#4b4f57', '#f1f0ea', { wall2: { material: 'siding', colour: '#d9dcc8', where: 'gables' } }),
    fit: enBase(.3, '#8e4c3b'),
    keep: () => false,
    add: [enSash(.236, .9, '#e4dfca', .75, 1.3), enPicture(.42, 3.0, .45, 1.75),
      enCladding(.582, .706, 'wood', '#4a3c33', 2.35), enCladding(.582, .592, 'wood', '#f1f0ea', 2.4),
      enCladding(.696, .706, 'wood', '#f1f0ea', 2.4), { ...enDoor(.668, '#f2f1ec', .5), sidelights: true, w: .85 },
      { ...enSash(.754, .62, null, 1.35, .7), panes: [3, 3] }, enSash(.908, .8, '#e4dfca', .75, 1.3), enDrain(.988),
      enSash(.08, .6, null, .85, 1.45, 'right'), enStack([271.1, 994.8], 238.195, 6.0, 1.1, '#9a4a36')],
    planting: [...enRow([.71, .745], 1.1, .85, '#3f6a2c', .7), enBush(.95, 2.2, 1.15, '#40642c', .9)],
  }],
]);

// Elm Street, from the 2307-2309 position.
enSurvey('Elm Street', [337.64, 985.66], [
  // Pale grey-white steel garage at the end of the gravel drive between the
  // two bungalows: a low gable to Elm with charcoal rake and corner trim and
  // its overhead door standing open on a dark interior (2308, 2307).
  [808, [2308, 2307, 2309], {
    style: enMetalRoof('metal', '#e3e4e0', '#7d8083', '#6d7174', { form: 'other', storeys: 1 }),
    fit: { ...enBase(.08, '#a29f98'), blankFaces: ['right'] },
    keep: () => false,
    add: [enOverhead(.5, 2.6, 1.85, 'front', '#2f2a26', { openDepth: 4.5, wallAt: [304.05, 989.85] })],
  }],
]);

// Locust Street, from the 2279 position looking east-south-east.
enSurvey('Locust Street', [239.98, 1106.59], [
  // Light grey lap-sided garage, white trim and a pale grey roof, its gable
  // toward Locust behind 894: a wide open overhead bay with a dark interior
  // and a lamp over it; the north wall is blank (2279).
  [887, [2279], {
    style: enSiding('#cdd0d2', '#c3c5c3', '#efefeb', { form: 'other', storeys: 1 }),
    fit: { ...enBase(.08, '#a29f98'), blankFaces: ['left'] },
    keep: () => false,
    add: [enOverhead(.5, 2.6, 2.0, 'front', '#2b2826', { openDepth: 5, wallAt: [273.85, 1116.85] }),
      { ...enLamp(.5), y: 2.25 }],
  }],
]);
// ==== GROUP C2 END ====

export const eastNorthPhotoIds = [...enHomes.keys()];

export const eastNorthPass = {
  name: 'Northeast homes (Elm, Locust, 11th, Park, Jennifer)',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const spec = enHomes.get(b.id);
    if (!spec) return b;
    // `from`/`kind` re-kind a building the map types wrongly, only from the kind it was mapped with.
    const { from, kind, ...survey } = spec;
    if (from && b.kind !== from && b.kind !== kind) return b;
    const fitted = enApplyStreetFit(b, { amend: enPlain, ...survey });
    return fitted === b || !kind ? fitted : { ...fitted, kind };
  },
};
