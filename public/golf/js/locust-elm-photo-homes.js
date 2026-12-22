// Locust, Asher, Henry and Herriford Streets (south residential), fitted to
// Chillicothe Street References (May-June 2026). The first listed view is the
// principal photo each house was compared against in a render from the same
// camera. Footprints, LiDAR roof parts and fronts are kept; u runs from the
// viewer's left while facing each wall (left wall: from the back corner,
// right wall: from the front corner).
// Not fitted, with the reason:
//   gone in the photos: 964934965 (dirt lot, 1945), 370762294 (lawn, 1943/1940),
//     992644033 (garage gone, 1944), 769966697 (lawn, 1940), 44078449 (lawn,
//     1880), 151046063 and 272394301 (lawn, 1883/1879), 805256559 (vacant lot
//     with an old slab, 442), 1024106295 (lawn behind chain-link, 1932/1925),
//     79680291 (garage gone, 1932), 876266693 (gravel lot, 2002);
//   hidden: 745927202 (hedge and trees, 1946/1911), 665806503 (truck and trees,
//     1910/1913), 755915282 (behind the tire shop 672263021), 509643187 (tree,
//     2198), 984558772 (cedar and bush, 1928/1930);
//   553206425: a T-plan cottage with a south-facing gable wing (2000/2001) that
//     its six-point outline cannot carry (fitted with part walls in
//     dec21-north-photo-scenes.js on December 21);
//   479031918: the yellow Victorian already built by locust-victorian.js;
//   partly hidden: 131754957 (pickup, 1944), 676141198 (tree, 514), 413032568
//     (junk piles, 1912), 928548269 (outbuilding behind growth, 2149);
//   155038563: the beige steel garage already reads as photographed (1353);
//   not reached in this pass: 129044734 (overgrown white barn, 1974/2009, no
//     measured roof), 775, 783, 740, 790, 865, 71169130, 992765455, 623253982,
//     535909503 and the industrial 573014743.
// A new house at about (614, 2648) on Henry (1936) has no outline in the atlas.
import { frontage as leFrontage, applyStreetFit as leApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, boards, door as kitDoor } from './photo-kit.js';

const { white: leWhite, sash: leSash, door: leDoor, lamp: leLamp, drain: leDrain, porch: lePorch,
  picture: lePicture, cladding: leCladding, bush: leBush, row: leRow, bed: leBed } = leFrontage;

const leSiding = (wallColour, roofColour, trim = leWhite) => ({ wall: 'siding', wallColour, roofColour, trim });
const leMetalRoof = (wall, wallColour, roofColour, trim = leWhite, metalPanelWidth = .45) =>
  ({ wall, wallColour, roofColour, trim, roofMaterial: 'metal', metalPanelWidth });
const leShop = (wallColour, roofColour, trim) => leMetalRoof('metal', wallColour, roofColour, trim, .91);
const leBase = (height, colour = '#9c988f', material = 'concrete') => ({ foundation: { height, material, colour } });
const leLights = (face, us, w = .86, y = .9, h = 1.2, shutters) => us.map(u => leSash(u, w, shutters, y, h, face));
const leOverhead = (u, w, h, face, colour = '#fbfbf8', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.round(h / .55)], ...options });
const leMan = (u, face, colour = '#eeeeea') => ({ kind: 'door', u, face, colour, w: .92, h: 2.03, plain: true });
// Steel man doors have no light; the street-fit default would glaze them.
const lePlain = f => (f.plain ? { glazedPanel: null } : null);
const leVent = (u, y, face, w = .45, h = .45) => ({ kind: 'gable-vent', face, u, y, w, h, colour: leWhite });
const leGable = (c, w, d, angle, datum, eave, ridge, ridgeDir = angle) =>
  ({ c, w, d, angle, datum, eave, ridge, ridgeDir, type: 'gable', continuous: true });

const leHomes = new Map();
function leSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) leHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// Asher Street, west side, north to south.
leSurvey('Asher Street', [378.37, 2457.5], [
  // Sage lap-sided bungalow, grey metal roof with the gable to the north. Its
  // north wall carries a big stained-timber gable porch with knee braces, a
  // wood deck, rails and steps, a dark lit door and shuttered windows (2093);
  // the Asher wall has paired windows and side steps at its south end (2094).
  [955991519, [2093, 2094, 1998], {
    style: { ...leMetalRoof('siding', '#b1b9a5', '#7b8083'), shutters: null },
    fit: { ...leBase(.75, '#8f8a80', 'block'),
      parts: [leGable([367.2, 2478.3], 15.3, 9.1, 3.132, 233.828, 3.95, 6.1)] },
    add: [
      lePorch(.06, .94, 2.5, 'gable', 4, { face: 'right', colour: '#6f4b33', postColour: '#6f4b33', postWidth: .2,
        braces: true, railing: true, railPattern: 'open', deckColour: '#7b5c41', stepRails: true, stepAt: .58,
        gableColour: '#6f4b33', gableMaterial: 'wood', gableFill: true, roofRise: 1.75, roofColour: '#7b8083', soffit: false,
        floorOffset: .5, skirtColour: '#6a4a33' }),
      leDoor(.47, '#4a2f20', 1.15, 'right'),
      leSash(.2, .9, '#7c5a3b', .95, 1.3, 'right'), leSash(.75, .9, '#7c5a3b', .95, 1.3, 'right'),
      leDoor(.05, '#d7d3c8', .9), ...leLights('front', [.4, .5, .78], .9, .95, 1.3),
      ...leLights('left', [.3, .7], .86, .95, 1.25), leDrain(.99), leDrain(.01, 'right')],
    planting: [leBush(.74, 2.8, 2.3, '#5d7b35', 1.3), leBush(.9, 1.2, 1.1, '#4f6d31', .8)],
  }],
]);

leSurvey('Asher Street', [382.48, 2537.41], [
  // White vinyl ranch, light grey metal gable roof running along Asher. Front:
  // window, dark door behind a storm door on an unpainted wood stoop with rails,
  // a two-light window and a single white garage door at the north end. The
  // south gable wall has two windows and a vent (2000, 2001).
  [764388079, [2000, 2001, 1997, 1999], {
    style: leMetalRoof('siding', '#efefeb', '#b5b8b7', '#e9e9e4'),
    fit: leBase(.32, '#9d9a93'),
    add: [
      leSash(.14, .92, null, .95, 1.2), leDoor(.34, '#3a3836', 1.3),
      lePorch(.26, .46, 1.7, 'none', 0, { railing: true, railPattern: 'open', colour: '#b99c76',
        deckColour: '#a98b67', stepRails: true, stepAt: .55, soffit: false }),
      lePicture(.55, 1.55, .95, 1.15), leOverhead(.86, 2.5, 2.1, 'front', '#f1f1ee', { panel: 'flush' }),
      ...leLights('left', [.27, .7], .82, .95, 1.15), leVent(.72, 3.15, 'left', .42, .42),
      ...leLights('right', [.35], .82, .95, 1.15), leSash(.7, .6, null, 1.35, .7, 'right'),
      leDrain(.02), leDrain(.98)],
    planting: [leBush(.07, .8, .6, '#567335', .5)],
  }],
]);

leSurvey('Asher Street', [381.74, 2568.53], [
  // Royal blue shingle-sided house under a grey hip roof. A white gable porch
  // on the front (railing, lattice skirt, glazed door) with a long white ramp
  // from its south end out toward the street; a window and a paired window on
  // the front north of it, a window and a three-light window on the south
  // wall (2003, 2000, 1997). December 21: 2000 and 1997 both put the porch
  // at the middle and north of the front, from about u .3 to the paired
  // window at u .8 (it was drawn on the south end, outside the 2000 view).
  [540076540, [2003, 2000, 1997, 1999], {
    style: leSiding('#2f57a5', '#8f8d88', '#f1f1ec'),
    fit: leBase(.55, '#9a968e'),
    add: [
      lePorch(.3, .76, 2.3, 'gable', 3, { colour: '#f1f1ec', railing: true, skirt: 'lattice',
        gableColour: '#f1f1ec', roofRise: 1.35, stepAt: .5,
        ramp: { side: 'front', length: 5, width: 1.1, at: .8, deckColour: '#d8d8d2' } }),
      leSash(.14, .9, null, .95, 1.2), leDoor(.56, '#f1f1ec', .95), leSash(.69, .8, null, .95, 1.2),
      lePicture(.83, 1.6, .95, 1.2),
      leSash(.42, .9, null, .95, 1.25, 'left'), lePicture(.82, 1.9, .9, 1.25, 'left'),
      leDrain(.66, 'left'), leDrain(.99)],
    planting: [leBed(.88, 2.4, .7, 6, '#efe9df', .45), leBush(.99, .9, 1, '#4c6a30', .7, 'left')],
  }],
  // Blue ribbed-metal pole barn under a white metal gable roof. The gable end
  // facing Asher is open, showing rust-brown timber framing and trusses; the
  // north eave wall is plain blue (2004, 553).
  [301833075, [2004, 553, 2002, 2007, 2005], {
    style: leShop('#2c4e9c', '#e7e8e5', '#e7e8e5'),
    fit: { ...leBase(.05, '#8f8b84'), blankFaces: ['left', 'right', 'back'] },
    add: [leOverhead(.5, 10, 3.85, 'front', '#5d4630', { openDepth: 8, wallAt: [391.25, 2583.95] })],
  }],
]);

leSurvey('Asher Street', [381.56, 2609.71], [
  // Small blue-grey sided cottage with a white low metal gable roof: a window
  // behind a pergola, a larger window, a white storm-doored entry and a small
  // window on the front; chain-link kennel to the north (552, 553).
  [797448384, [552, 553], {
    style: leMetalRoof('siding', '#8d959d', '#dcdedc', '#eeeeea'),
    fit: leBase(.25, '#8f8c86'),
    add: [leSash(.2, .82, null, .95, 1.25), leSash(.57, 1.15, null, .9, 1.25), leDoor(.72, '#efefec', 1.05),
      leLamp(.76), leSash(.91, .82, null, 1.05, 1.05), leDrain(.02)],
  }],
]);

leSurvey('Asher Street', [381.57, 2599.49], [
  // Grey vertical-panel single-wide home with a pale low roof, white-framed
  // windows and a small roofed wood deck with steps at its south end (2006).
  [347512357, [2006, 2005], {
    style: { ...leMetalRoof('metal', '#8b908f', '#c8cac7', '#e6e6e1', .4), form: 'mobile' },
    fit: leBase(.55, '#c9c9c4', 'block'),
    add: [leSash(.25, .85, null, .9, 1.1), leSash(.52, .85, null, .9, 1.1), leDoor(.9, '#e6e6e1', 1.15),
      lePorch(.8, .99, 1.9, 'shed', 2, { colour: '#7a6a58', railing: true, railPattern: 'open',
        deckColour: '#7d6b57', stepRails: true, stepAt: .2, roofColour: '#c8cac7' })],
    planting: [leBush(.12, 2.2, 1.3, '#4f7030', .9), leBush(.66, 1.6, 2, '#5a7c36', 1.2)],
  }],
]);

// Steel shops between Curtis and Waples, east of Asher.
leSurvey('Curtis Street', [357.94, 2759.84], [
  // Light grey steel shop, green roof and corner trim. South wall: two white
  // overhead doors, a black photography sign over a white man door with a
  // lamp, two small windows; one overhead door in the east gable end (480, 1969).
  [187468384, [480, 1967, 1969, 1970], {
    style: leShop('#b2b9bd', '#8f9c98', '#7c8b8a'),
    fit: { ...leBase(.08, '#a29f98'), blankFaces: ['left', 'back'] },
    add: [leOverhead(.17, 3, 3), leOverhead(.42, 3, 3), leCladding(.52, .61, 'metal', '#1c1c1e', 3.25, 2.45),
      leMan(.565, 'front'), { ...leLamp(.565), y: 3.5 }, ...leLights('front', [.73, .86], .84, .95, 1.45),
      leOverhead(.5, 3.6, 3.4, 'right')],
  }],
]);

leSurvey('Asher Street', [381.45, 2733.74], [
  // Grey steel shop, pale blue-grey roof and blue trim. Its east gable end has
  // a white man door and two tall white overhead doors; the lower wing to the
  // south carries a door and a window (1969, 1973).
  [37407960, [1969, 1973, 1970], {
    style: leShop('#c1c4c6', '#9cabc0', '#2d4f8f'),
    fit: { ...leBase(.08, '#a29f98'), blankFaces: ['right', 'back'], parts: sections(-0.0098, 230.21, [350.5, 2702.15, 13, 17.5, 5.1, 7.1, 'gable', 'd'], [347.19, 2711.43, 5.9, 9.5, 2.9, 5.1, 'shed', 'd', { eaves: [2.9, 5.1] }]) },
    add: [leMan(.35, 'front'), leOverhead(.51, 3.5, 3.6), leOverhead(.83, 3.5, 3.6),
      { ...leLamp(.51), y: 3.85 },
      leMan(.35, 'left')],
    outline: [[341.92, 2708.54], [341.79, 2695.94], [358.99, 2695.77], [359.12, 2708.37], [351.92, 2708.44], [351.97, 2714.34], [342.47, 2714.43], [342.42, 2708.53]],
  }],
]);

leSurvey('Asher Street', [380.49, 2661.28], [
  // Charcoal steel shop with a white roof and white trim. The east eave wall
  // has a white man door at each end and two tall white overhead doors with a
  // row of lights; the north gable end and the west wall are blank (1973, 2009).
  [734098115, [1973, 2009], {
    style: leShop('#66686b', '#e3e4e1', '#ecece8'),
    fit: { ...leBase(.08, '#a29f98'), blankFaces: ['front', 'right', 'back'] },
    add: [leMan(.04, 'left'), leOverhead(.22, 3.6, 4, 'left', '#eeeeea', { windows: 4 }),
      leOverhead(.79, 3.6, 4.1, 'left', '#eeeeea', { windows: 4 }), leMan(.96, 'left'),
      { ...leLamp(.22, 'left'), y: 4.3 }, { ...leLamp(.79, 'left'), y: 4.4 }],
  }],
]);

// Henry Street and its corners, north to south.
leSurvey('Madison Street', [654.15, 2471.22], [
  // Slate-blue board-and-batten cottage, white trim, dark shingles and a
  // brick chimney at the ridge. A front-facing gable wing at the west end
  // with one window and a vent, then a three-light window, a white door and a
  // wide three-light window; one window in the east gable wall (1915, 1916).
  [857634900, [1915, 1916], {
    style: leSiding('#72819a', '#56585b', '#f0f0eb'),
    fit: { ...leBase(.35, '#8d8a84'), parts: [
      leGable([646.8, 2453.1], 10.1, 8.7, 3.127, 235.465, 2.95, 4.9, 1.556),
      leGable([644.05, 2455.1], 6.2, 3.3, 3.127, 235.465, 2.95, 4.35)] },
    add: [leSash(.2, 1, null, .95, 1.25), leVent(.2, 3.05, 'front', .55, .38),
      lePicture(.455, 1.4, .95, 1.15), leDoor(.625, '#f2f2ee', 1.25), lePicture(.81, 1.8, .95, 1.15),
      leSash(.32, .7, null, 1.05, 1.1, 'right'), leDrain(.99),
      { kind: 'chimney', pos: [647.1, 2454.4], datum: 235.465, height: 5.55, w: .5, d: .5,
        material: 'brick', colour: '#7c4b3c', capColour: '#8d8a84' }],
    planting: [leBush(.03, .9, .7, '#5a7a3a', .6)],
  }],
]);

leSurvey('Henry Street', [625.45, 2526.26], [
  // White lap-sided house under a silver standing-seam gable running
  // north-south. East wall: paired window, white storm-doored entry with a
  // lamp, wide paired window. North gable: window, glazed door with a step,
  // small window and a louvred vent; wooden AC screen at the corner (1925).
  [1069030099, [1925, 1924], {
    style: leMetalRoof('siding', '#f0f0ec', '#a8acad', '#f3f3ef', .42),
    fit: leBase(.42, '#9a978f'),
    add: [lePicture(.18, 1.5, .95, 1.4, 'left'), leDoor(.57, '#efefeb', 1.2, 'left'), { ...leLamp(.635, 'left'), y: 1.9 },
      lePicture(.83, 1.9, .95, 1.4, 'left'),
      leSash(.22, .7, null, .95, 1.35), leDoor(.55, '#e8e8e3', .55), leSash(.71, .55, null, 1.05, 1.1),
      leVent(.47, 3.35, 'front', .22, .48), leDrain(.01, 'left')],
  }],
  // Grey steel tire shop: the south gable end has a white eave band, light
  // corner panels and a tall open service bay (840, 1924).
  [756149181, [840, 1924], {
    style: leShop('#9b9da0', '#9a9c9e', '#eeeeea'),
    fit: { ...leBase(.06, '#a29f98'), blankFaces: ['front', 'left', 'back'] },
    add: [leOverhead(.67, 3.7, 4.3, 'right', '#2c2c2c', { openDepth: 6, wallAt: [641.0, 2504.68] }),
      leCladding(.0, .12, 'metal', '#c9cacb', 4.8, -.05), { ...leCladding(.0, .12, 'metal', '#c9cacb', 4.8, -.05), face: 'right' }],
  }],
]);

leSurvey('Henry Street', [623.31, 2564.19], [
  // White lap-sided house with grey shingles: an enclosed, hip-roofed porch
  // at the east end with a three-light window, a north cross gable with one
  // tall window and a lower west wing with a pair and two small high windows
  // (1929); the east end has the storm-doored entry (1932).
  [400100744, [1929, 1932, 1925], {
    style: leSiding('#ebeae5', '#858380', '#f2f2ee'),
    fit: { ...leBase(.45, '#99958d'), parts: [
      { c: [613.7, 2594.22], w: 6, d: 4, angle: 3.221, ridgeDir: 3.221, type: 'hip', eave: 2.95, ridge: 4.1, datum: 230.4 },
      leGable([608.72, 2593.82], 6, 6, 3.221, 230.4, 2.95, 5.15),
      { c: [602.49, 2593.33], w: 6, d: 6.5, angle: 3.221, ridgeDir: 3.221, type: 'hip', eave: 2.95, ridge: 4.3, datum: 230.4 }] },
    add: [lePicture(.15, 1.6, .9, 1.15, 'right'), leSash(.4, .8, null, .9, 1.4, 'right'),
      lePicture(.59, 1.3, .95, 1.2, 'right'), leSash(.68, .55, null, 1.55, .6, 'right'), leSash(.9, .55, null, 1.55, .6, 'right'),
      leDoor(.6, '#efefeb', 1.2), lePicture(.25, 1.5, .9, 1.15), leDrain(.99)],
  }],
]);

leSurvey('Henry Street', [624.15, 2654.63], [
  // Sage vinyl house, grey shingles, gable to the south with a small high
  // window and a larger one; on the front a window, then a gabled porch on
  // two wood posts with a wood deck, rails and steps to the south, a white
  // door and a tall window (1936).
  [646358528, [1936], {
    style: leSiding('#b3bc9b', '#6c6e70', '#f2f2ee'),
    fit: leBase(.5, '#9e9b94', 'block'),
    add: [leSash(.16, .6, null, 1.5, .65, 'left'), leSash(.6, .9, null, 1.05, 1.1, 'left'),
      leSash(.18, 1, null, .9, 1.4), leDoor(.42, '#f2f2ee', .9), leSash(.6, .75, null, .45, 1.95),
      lePorch(.3, .98, 1.7, 'gable', 2, { colour: '#a27b52', postColour: '#a27b52', postWidth: .16, railing: true,
        railPattern: 'horizontal', deckColour: '#9b7b57', stepRails: true, stepAt: .08, roofRise: .9,
        gableColour: '#b3bc9b', gableFill: true, floorOffset: .45, roofColour: '#6c6e70' }),
      leDrain(.01), leDrain(.99, 'left')],
  }],
]);

leSurvey('Henry Street', [623.5, 2594.91], [
  // Long pale board-sided ranch with rust shutters and grey-brown shingles:
  // an inset porch with black rails and posts at the north end (two windows,
  // lamp, dark glazed door, a pair), then a charcoal garage door with a dark
  // side door, and a lower south unit with a window, door and window (1933).
  [194458425, [1933, 1932], {
    style: { ...leSiding('#dcdedf', '#7c7368', '#f0f0eb'), roof: 'gable', ridge: 'along-street' },
    fit: leBase(.3, '#9a968f'),
    add: [leSash(.025, .85, '#a4552f', .9, 1.3), leSash(.075, .85, '#a4552f', .9, 1.3), { ...leLamp(.105), y: 1.95 },
      leDoor(.13, '#4a3324', .9), lePicture(.235, 1.6, .9, 1.3),
      lePorch(.0, .34, 1.8, 'shed', 4, { colour: '#262626', postColour: '#262626', railing: true, railPattern: 'open',
        stepAt: .62, roofColour: '#7c7368', roofRise: .45 }),
      leMan(.485, 'front', '#3c3b3a'), leOverhead(.58, 3.1, 2.15, 'front', '#3d3d3f', { panel: 'flush' }),
      leSash(.83, .7, '#a4552f', .95, 1.2), leDoor(.885, '#3c3b3a', 1.2), leSash(.94, .7, '#a4552f', .95, 1.2)],
  }],
]);

// Herriford Street, west side, north to south.
leSurvey('Herriford Street', [716.51, 2618.86], [
  // Weathered white lap-sided cottage, dark shingles: the north gable has a
  // tall window and a louvred vent; the street front carries a low shed porch
  // on thin posts over a lattice-skirted deck, a window, a white storm-doored
  // entry and a window (1941).
  [375649714, [1941, 1944], {
    style: leSiding('#e5e5df', '#4f5053', '#eeeeea'),
    fit: { ...leBase(.55, '#8e8a83'), parts: sections(3.1352, 233.31, [732.24, 2628.71, 8.4, 4.4, 3, 4.2, 'gable', 'w', { continuous: true }], [737.44, 2629.38, 6.2, 7.8, 2.5, 4.1, 'gable', 'd', { continuous: true }], [728.74, 2628.73, 8.4, 3, 2.2, 2.95, 'shed', 'w', { eaves: [2.95, 2.2], continuous: true }]), roofOutline: [[741.32, 2626.25], [741.36, 2632.45], [734.46, 2632.5], [734.47, 2632.9], [727.27, 2632.94], [727.21, 2624.54], [734.41, 2624.5], [734.42, 2626.3]] },
    add: [lePorch(.03, 1, 2.9, 'main', 3, { surveyedSupports: true, eave: 2.1, datum: 233.31, railing: [0, .3], colour: '#d9d6cd', postWidth: .1, skirt: 'lattice', skirtColour: '#4a3a2c',
        deckColour: '#5a4a3b', stepAt: .5, roofColour: '#4f5053' }),
      leSash(.2, .6, null, 1.05, .8), leDoor(.42, '#f0f0ec', .55), leSash(.7, .6, null, .95, 1.2),
      leSash(.78, .55, null, 1.05, 1.15, 'left'),
      leVent(.829, 3.3, 'left', .25, .4),
      { kind: 'awning', roofColour: '#d9d9d5', trim: '#d9d6cd', poly: [[741.18, 2619.65], [741.23, 2626.65], [734.53, 2626.7], [734.48, 2619.7]],
        plane: { origin: [737.85, 2623.18], elevation: 235.76, gradient: [-0.0, 0.0] }, supports: [[734.68, 2619.9], [734.7, 2623.2], [740.98, 2619.86], [741.0, 2623.16], [734.72, 2626.4]] }],
    outline: [[740.93, 2626.76], [740.96, 2631.96], [734.06, 2632.0], [734.06, 2632.5], [730.46, 2632.52], [730.42, 2624.92], [734.02, 2624.9], [734.03, 2626.8]],
  }],
]);

leSurvey('Herriford Street', [718.45, 2724.7], [
  // Old raised white frame store on block piers under a rust-red metal gable
  // facing the street: a shed porch along the gable end with a boarded door
  // and window, and a lean-to carport along the north side over numbered
  // storage doors and a corrugated lower wall (1884, 1883).
  [1057040223, [1884, 1883, 1882, 1879], {
    style: { ...leMetalRoof('siding', '#e8e7e1', '#a87568', '#eeede8', .6), wallColour: '#868c8e' },
    fit: { ...leBase(.95, '#a9a69e', 'block'), blankFaces: ['back'],
      parts: sections(3.1352, 231.91, [736.03, 2738.84, 7.6, 15.6, 2.7, 4.15, 'gable', 'd']) },
    add: [lePorch(.0, 1.0, 1.9, 'shed', 3, { colour: '#dcd9d0', postWidth: .13, deckColour: '#8a8275', stepAt: .95,
        roofColour: '#a87568', floorOffset: .55 }),
      leMan(.3, 'front', '#e9e7e0'), leCladding(.66, .86, 'wood', '#ecebe5', 2.1, .65),
      lePorch(.0, .99, 3.2, 'shed', 5, { face: 'left', colour: '#e6e4dd', postWidth: .14, floorOffset: -1.5,
        roofColour: '#a87568', roofRise: .7 }),
      leMan(.3, 'left', '#e3e1da'), leMan(.44, 'left', '#e3e1da'), leMan(.58, 'left', '#e3e1da'),
      leCladding(.64, .99, 'metal', '#8e908c', 2.0),
      boards('front', 0, 1, -.2, 4, '#e8e7e1'), boards('left', 0, .62, -.2, 2.6, '#e8e7e1'), ...[[.07, .15], [.38, .43], [.59, .64]].map(([a, b]) => boards('right', a, b, .9, 2.2, '#f1f1ee', 'wood')), kitDoor(.72, '#f1f1ee', .4, 'right')],
    outline: [[743.81, 2735.09], [743.85, 2742.29], [728.35, 2742.39], [728.31, 2735.19]],
  }],
]);

leSurvey('Herriford Street', [715.19, 2686.29], [
  // White ribbed-steel building with dark green trim and a low white roof:
  // one slider window in the west gable end, two small windows high on the
  // north wall (1886, 1885).
  [631377537, [1886, 1885], {
    style: leShop('#eeeeeb', '#ececea', '#2f3b33'),
    fit: { ...leBase(.05, '#a29f98'), blankFaces: ['left', 'back'] },
    add: [leSash(.17, .5, null, 1.3, .6), leSash(.69, .5, null, 1.3, .6), leSash(.55, .95, null, 1.05, .55, 'right')],
  }],
]);

leSurvey('Herriford Street', [716.92, 2838.11], [
  // Light grey steel building with a charcoal wainscot and trim: a plain
  // gable end toward Herriford and two narrow windows on the south eave wall
  // (1877).
  [40324220, [1877], {
    style: leShop('#c0c3c6', '#5c5f63', '#55585c'),
    fit: { ...leBase(.05, '#a29f98'), blankFaces: ['left', 'right', 'back'],
      parts: [{ c: [736.5, 2830.4], w: 12.9, d: 8.5, angle: .006, ridgeDir: 1.577, type: 'gable', eave: 3.75,
        ridge: 5.6, datum: 231.477, continuous: true }] },
    add: [leSash(.35, .5, null, 1.3, 1.0), leSash(.62, .5, null, 1.3, 1.0),
      ...['front', 'left', 'right', 'back'].map(face => ({ ...leCladding(0, 1, 'metal', '#6c6f73', 1.05), face }))],
  }],
]);

leSurvey('Herriford Street', [718.45, 2724.7], [
  // "217": white lap-sided house under a grey shingle gable along the street,
  // red door behind a white storm door over wooden steps, a three-part window
  // between red shutters and a red rose bush beneath it (1884, 1885).
  [145263131, [1884, 1885], {
    style: leSiding('#efeeea', '#8e8d8a', '#f5f5f1'),
    fit: leBase(.42, '#a39f96'),
    add: [leSash(.24, .9, '#a8322c', .95, 1.3), leDoor(.51, '#9c2f2a', 1.05), lePicture(.765, 2.2, .95, 1.3),
      leCladding(.66, .695, 'wood', '#a8322c', 2.25, .95), leCladding(.835, .87, 'wood', '#a8322c', 2.25, .95),
      leDrain(.99)],
    planting: [leBush(.75, 2, .9, '#3f6a2e', .6), leBed(.75, 2.2, .8, 6, '#c8243a', .5)],
  }],
]);

// Locust Street, east side, north to south.
leSurvey('Locust Street', [241.64, 1397.07], [
  // Tan cedar-look lap siding, light grey roof with a red brick chimney at the
  // ridge, white trim. Front: a paired six-over-six window with an AC unit,
  // a cross gable over a wide three-window group, then a white storm door
  // with a mailbox at the south end (2189, 2190). The single-car garage on
  // the north end, with a white overhead door under a lower side-gabled
  // roof, is missing from the outline: it is an annex part, walled to grade.
  // Front u runs over the garage and house together.
  [312892395, [2189, 2190], {
    style: leSiding('#c4976b', '#d3d5d3', '#f2f2ee'),
    fit: { ...leBase(.32, '#a19d94'), parts: [
      leGable([264.5, 1402.9], 12.1, 9.2, .035, 243.67, 2.9, 6),
      leGable([262.2, 1403.15], 5.9, 4.6, .035, 243.67, 2.9, 5.3, 1.606),
      { c: [263.35, 1394.9], w: 3.5, d: 6.6, angle: .035, ridgeDir: .035, type: 'gable', eave: 2.6, ridge: 4.2,
        datum: 243.67, heading: 'compass', annex: true }] },
    add: [leOverhead(.111, 2.6, 2.05, 'front'),
      leSash(.311, .82, null, .85, 1.45), leSash(.365, .82, null, .85, 1.45),
      leSash(.597, .8, null, .85, 1.45), leSash(.656, .8, null, .85, 1.45), leSash(.714, .8, null, .85, 1.45),
      leDoor(.915, '#f3f3ef', 1.15), leDrain(.996),
      { kind: 'chimney', pos: [264.5, 1401.9], datum: 243.67, height: 6.8, w: .55, d: .5,
        material: 'brick', colour: '#8e4436', capColour: '#77706a' }],
  }],
]);

leSurvey('Locust Street', [242.62, 1345.04], [
  // "925": white-sided house on a tall block foundation under a low dark hip
  // roof. Dark green shutters at every window; the north wall has three
  // windows of falling size, the Locust wall a four-light window, a door on
  // a white-railed wood landing with stairs to the south, and a window (2193).
  [135242116, [2193, 2191], {
    style: leSiding('#eeeeea', '#3d4148', '#f3f3ef'),
    fit: { ...leBase(.85, '#b8b6ae', 'block'), parts: [
      { c: [267.75, 1360.65], w: 14.9, d: 5.9, angle: 1.589, ridgeDir: 1.589, type: 'hip', eave: 3.32, ridge: 4.45, datum: 244.03 },
      { c: [269.95, 1367.1], w: 10.1, d: 7.0, angle: 1.589, ridgeDir: 1.589, type: 'hip', eave: 3.32, ridge: 4.5, datum: 244.03 }] },
    add: [leSash(.16, .75, '#2f4a3a', .95, 1.35), leSash(.42, .75, '#2f4a3a', 1.3, .9), leSash(.7, .65, '#2f4a3a', 1.6, .6),
      { ...lePicture(.34, 1.9, 1.0, 1.0, 'right'), shutters: '#2f4a3a' }, leDoor(.57, '#efefeb', 1.2, 'right'),
      leSash(.9, .7, '#2f4a3a', 1.0, 1.0, 'right'),
      lePorch(.46, 1.0, 1.7, 'none', 0, { face: 'right', colour: '#f2f2ee', railing: true, railPattern: 'open',
        deckColour: '#9a8a72', stepAt: .96, stepRails: true, floorOffset: .55 }),
      leDrain(.99), leDrain(.01, 'right')],
  }],
]);

leSurvey('Locust Street', [241.06, 1318.91], [
  // "1003": white two-storey Italianate with a steep grey hip roof, salmon
  // trimmed front gable with a round-topped attic window, tall two-over-two
  // windows, a two-storey bay on the south half and a panelled door under a
  // numbered transom, raised on limestone with an open wood deck (2197). The
  // front gable is a continuous gable part over the bay on the measured hip.
  [218049761, [2197, 2198], {
    style: leSiding('#ecebe5', '#7e8084', '#f2f1ec'),
    fit: { ...leBase(.8, '#bdb5a0', 'stone'), parts: [
      { c: [265, 1322.9], w: 19.1, d: 9.8, angle: 1.563, ridgeDir: 1.563, type: 'hip', eave: 6.9, ridge: 10.9, datum: 243.538, n: 314 },
      leGable([258.0, 1325.1], 5.0, 5.9, 1.5708, 243.538, 6.9, 10.2)] },
    add: [leDoor(.24, '#e9dcd6', .9), { ...leSash(.24, .5, null, 2.35, .3), panes: [1, 1] },
      { ...leSash(.24, .82, null, 3.9, 2.0), panes: [1, 2] },
      { ...leSash(.49, .82, null, .65, 2.05), panes: [1, 2] }, { ...leSash(.49, .82, null, 3.9, 2.05), panes: [1, 2] },
      { kind: 'window', style: 'bay', u: .855, w: 2.4, y: .7, h: 2.0, face: 'front' },
      { kind: 'window', style: 'bay', u: .855, w: 2.4, y: 4.05, h: 1.95, face: 'front' },
      { kind: 'window', face: 'front', u: .73, y: 7.0, w: 1.0, h: 1.0, style: 'arched', archRise: .5, gable: true,
        frame: '#d4917f', panes: [1, 2] },
      lePorch(.03, .6, 1.5, 'none', 0, { deckColour: '#8d8371', stepAt: .55, floorOffset: .55 })],
  }],
]);

leSurvey('Locust Street', [241.64, 1397.07], [
  // Pale yellow storey-and-a-half house with its gable to Locust: a paired
  // six-over-six attic window over a full white-columned porch that wraps
  // onto the south side, a tall exterior brick chimney and a gable dormer on
  // the south roof, light grey shingles (2190, 2191; a tree trunk hides the
  // middle of the front).
  [526521659, [2190, 2191, 2193], {
    style: leSiding('#e6e2b9', '#cfd0cc', '#f4f4ef'),
    fit: leBase(.55, '#a49f95'),
    add: [{ ...leSash(.4, .68, null, 3.35, 1.2), gable: true }, { ...leSash(.6, .68, null, 3.35, 1.2), gable: true },
      leSash(.25, .85, null, .9, 1.5), leDoor(.62, '#6b4a33', 1.1),
      lePorch(.0, 1.0, 2.2, 'shed', 3, { colour: '#f4f4ef', postWidth: .24, skirt: 'lattice', skirtColour: '#4d6a92',
        stepAt: .5, roofColour: '#cfd0cc' }),
      lePorch(.0, .38, 2.0, 'shed', 2, { face: 'right', colour: '#f4f4ef', postWidth: .24, skirt: 'lattice',
        skirtColour: '#4d6a92', roofColour: '#cfd0cc' }),
      leDoor(.3, '#6b4a33', 1.1, 'right'), leSash(.15, .8, null, .9, 1.4, 'right'),
      leSash(.44, .8, null, .9, 1.4, 'right'), leSash(.66, .8, null, .9, 1.4, 'right'),
      { kind: 'chimney', pos: [267.4, 1385.4], datum: 244.04, height: 7.2, w: .9, d: .55,
        material: 'brick', colour: '#8c4434', capColour: '#77706a' },
      { kind: 'dormer', face: 'right', pos: [268.97, 1384.28], style: 'gable', w: 1.8, wallHeight: 1.2, windowPanes: [1, 2] }],
    planting: [leBush(.75, 2.2, 1.6, '#4d6c33', 1.4), leBush(.95, 1.4, 2.6, '#2f5230', 1.2)],
  }],
]);

leSurvey('Locust Street', [242.3, 1487.5], [
  // Anderson's tire store: flat-roofed brick block with a metal coping. Its
  // north wall is painted red, with two open service bays and a white man
  // door; the Locust front is natural brick with an open bay, a window and a
  // glazed door (2184).
  [386013159, [2184, 2185], {
    style: { wall: 'brick', wallColour: '#bf7c62', roofColour: '#6c6c6a', trim: '#e6e6e1' },
    fit: { ...leBase(.05, '#a29f98'), blankFaces: ['right', 'back'] },
    add: [...[[0, .21], [.39, .545], [.775, 1]].map(([u0, u1]) => ({ ...leCladding(u0, u1, 'brick', '#8b2e2b', 4.2), face: 'left' })),
      leOverhead(.3, 3.4, 3.2, 'left', '#2b2b2b', { openDepth: 6, wallAt: [269.46, 1502.52] }),
      leOverhead(.66, 4.4, 3.2, 'left', '#2b2b2b', { openDepth: 6, wallAt: [262.08, 1502.52] }),
      leMan(.9, 'left'),
      leOverhead(.14, 3.3, 3.35, 'front', '#2b2b2b', { openDepth: 6, wallAt: [255.12, 1505.64] }),
      leSash(.6, 1.3, null, 1.0, 1.6), leDoor(.7, '#3a3a3a', .3)],
  }],
  // White steel tire shed under a silver metal gable: plain eave wall to
  // Locust with tires stacked along it, two open doorways into the timber
  // framed inside at the south gable end (2185, 2187).
  [672263021, [2185, 2187], {
    style: leShop('#efefec', '#c8cbcc', '#d2d4d2'),
    fit: { ...leBase(.05, '#a29f98'), blankFaces: ['front', 'left', 'back'] },
    add: [leOverhead(.3, 1.8, 2.2, 'right', '#3a3127', { openDepth: 3, wallAt: [258.42, 1481.31] }),
      leOverhead(.7, 1.8, 2.2, 'right', '#3a3127', { openDepth: 3, wallAt: [261.82, 1481.29] })],
  }],
]);

// Open steel carports mapped as closed garages: the measured outline and
// roof stay, the walls go and posts stand where the photo shows them.
const leCovers = new Map([
  // Silver arched-roof carport on eight square posts beside the blue house,
  // open at both ends (2003, 1997).
  [499613174, { street: 'Asher Street', camera: [381.74, 2568.53], views: [2003, 1997],
    roofColour: '#c3c6c6', trim: '#b7bbbb',
    posts: [[358.1, 2553.3], [360.3, 2553.28], [362.4, 2553.25], [364.45, 2553.2],
      [358.05, 2548.2], [360.25, 2548.18], [362.35, 2548.15], [364.4, 2548.12]] }],
  // Grey gabled steel carport on square posts against the east wall of the
  // tire shop's neighbour, open to the south and east (840).
  [929860602, { street: 'Primrose Street', camera: [650.82, 2522.23], views: [840],
    roofColour: '#80858a', trim: '#e9e9e5',
    posts: [[655.5, 2510.8], [661.55, 2510.7], [661.5, 2507.9], [661.45, 2505.1], [655.4, 2505.2]] }],
]);

function leCover(b, { street, camera, views, roofColour, trim, posts }) {
  if (!b.poly?.some(([x, z]) => Math.hypot(x - camera[0], z - camera[1]) < 39)) return b;
  return {
    ...b, kind: 'carport', door: null, closed: true, coverPosts: posts, coverPostWidth: .08, coverThickness: .05,
    style: { ...b.style, source: 'seen', form: 'carport', roof: 'gable', roofMaterial: 'metal',
      roofColour, trim, metalPanelWidth: .25 },
    fit: { ...b.fit, continuousCover: true, streetReference: { street, camera, views } },
  };
}


export const locustElmPhotoIds = [...leHomes.keys(), ...leCovers.keys()];

export const locustElmPass = {
  name: 'Locust and Elm Streets (south residential)',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const cover = leCovers.get(b.id);
    if (cover) return leCover(b, cover);
    const spec = leHomes.get(b.id);
    return spec ? leApplyStreetFit(b, { amend: lePlain, ...spec }) : b;
  },
};
