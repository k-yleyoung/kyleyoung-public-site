// Mid-town (Walnut, Ann, Locust, 2nd, Church, Cherry, 1st, Bryan and the
// streets between), fitted to Chillicothe Street References (May-June 2026).
// The first listed view of each building is the principal photo it was
// compared against in a render from the same pano. Measured outlines, roof
// parts and fronts are kept; a fit.parts override is used only where the
// photos plainly show a roof form the measured part does not (same datum,
// heights from the scan). u runs from the viewer's left while facing each
// wall (left wall: from the back corner, right wall: from the front corner).
import { frontage as mtFrontage, applyStreetFit as mtApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white: mtWhite, sash: mtSash, door: mtDoor, lamp: mtLamp, drain: mtDrain, porch: mtPorch,
  picture: mtPicture, garage: mtGarage, cladding: mtCladding, bed: mtBed, bush: mtBush, row: mtRow } = mtFrontage;

const mtSiding = (wallColour, roofColour, trim = mtWhite) => ({ wall: 'siding', wallColour, roofColour, trim });
const mtBrick = (wallColour, roofColour, trim = mtWhite) => ({ wall: 'brick', wallColour, roofColour, trim });
const mtMetalRoof = (wall, wallColour, roofColour, trim = mtWhite, metalPanelWidth = .45) =>
  ({ wall, wallColour, roofColour, trim, roofMaterial: 'metal', metalPanelWidth });
const mtShop = (wallColour, roofColour, trim = wallColour) => mtMetalRoof('metal', wallColour, roofColour, trim, .91);
const mtBase = (height, colour = '#9c988f', material = 'concrete') => ({ foundation: { height, material, colour } });
const mtLights = (face, us, w = .86, y = .9, h = 1.2, shutters = null) => us.map(u => mtSash(u, w, shutters, y, h, face));
const mtOverhead = (u, w, h, face = 'front', colour = '#f3f3f0', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.round(h / .55)], ...options });
// Steel man door, no glazing.
const mtMan = (u, face = 'front', colour = '#eeeeea') => ({ kind: 'door', u, face, colour, w: .92, h: 2.03, plain: true });
const mtPlain = f => (f.plain ? { glazedPanel: null } : null);
const mtVent = (u, y, face = 'front', w = .45, h = .45, colour = mtWhite) => ({ kind: 'gable-vent', face, u, y, w, h, colour });
// Chimney at a measured world position; height is above the datum (ground level of the scan).
const mtStack = (pos, datum, height, colour = '#8c4a3a', material = 'brick', w = .62, d = .56) =>
  ({ kind: 'chimney', pos, datum, height, w, d, material, colour, capColour: '#8f8b84' });
const mtPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const mtWalk = (path, w = 1.0, material = 'concrete') => mtPave(path, path.map(() => w), material);
const mtDrive = (path, width, material = 'concrete') => mtPave(path, path.map(() => width), material);
// finish: undefined (vertical boards), 'panel' (capped privacy panels) or 'woven-wire' (chain-link / wire).
const mtFence = (path, height, colour, finish) => ({ kind: 'board-fence', path, height, colour, ...(finish ? { finish } : {}) });
const mtGable = (c, w, d, angle, datum, eave, ridge, ridgeDir = angle) =>
  ({ n: 1, c, w, d, angle, datum, eave, ridge, ridgeDir, type: 'gable' });

const mtHomes = new Map();
function mtSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (mtHomes.has(id)) throw new Error('mid-town: ' + id + ' listed twice');
    mtHomes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// Open carports mapped as closed buildings: the measured outline and roof
// stay, the walls go and posts stand where the photo shows them.
const mtCovers = new Map();
function mtCover(b, { street, camera, views, roofColour, trim, posts, roof = 'gable' }) {
  if (!b.poly?.some(([x, z]) => Math.hypot(x - camera[0], z - camera[1]) < 39)) return b;
  return {
    ...b, kind: 'carport', door: null, closed: true, coverPosts: posts, coverPostWidth: .08, coverThickness: .05,
    style: { ...b.style, source: 'seen', form: 'carport', roof, roofMaterial: 'metal', roofColour, trim, metalPanelWidth: .25 },
    fit: { ...b.fit, continuousCover: true, streetReference: { street, camera, views } },
  };
}

// ---- group A
// Ann Street, north side between Cherry and Washington, from the 1322-1329 positions.
mtSurvey('Ann Street', [62.66, 2036.43], [
  // White vinyl story-and-a-half under a dark brown shingle hip roof with a
  // brick chimney at the peak and gable dormers to the south and east
  // (paired sashes); a set-back west wing gabled to the west. Ann wall: a tall sash, a three-part bay and a small
  // high sash over a blue-grey painted block base; an open porch on white
  // posts with a white rail and lattice skirt at the south-west corner; a
  // lower wing with a shed-roofed side door at the east end (1325, 1322, 1329).
  [443799943, [1325, 1322, 1329], {
    style: mtSiding('#eeeeea', '#5d554e', '#f4f4f0'),
    // Walls follow the parts: the open porch fills the south-west corner of
    // the measured outline, in front of a set-back west wing gabled to the west.
    fit: { ...mtBase(.8, '#7e8693', 'block'), floor: 236.0, outlineWalls: false, parts: [
      { n: 1, c: [69.575, 2017.7], w: 12.55, d: 8.9, angle: 1.561, type: 'hip', ridgeDir: 1.561, eave: 3.35, ridge: 7.5, datum: 234.97,
        ridgeEnds: [[67.75, 2017.7], [71.4, 2017.7]] },
      { n: 1, c: [61.5, 2016.25], w: 3.6, d: 5.9, angle: 1.561, type: 'gable', ridgeDir: 1.561, eave: 3.3, ridge: 5.8, datum: 234.97 },
      { n: 1, c: [76.8, 2017.6], w: 1.95, d: 8.9, angle: 1.561, type: 'hip', ridgeDir: 1.561, eave: 3.1, ridge: 4.3, datum: 234.97 }] },
    add: [
      mtPorch(0, .2, 2.9, 'shed', 2, { postWidth: .14, roofRise: .3, colour: '#f2f2ee', railing: true, skirt: 'lattice',
        skirtColour: '#f2f2ee', deckColour: '#9a9890', stepAt: .1 }),
      mtSash(.32, .9, null, .25, 1.72), { kind: 'window', style: 'bay', u: .552, w: 2.6, y: .16, h: 1.46, face: 'front' },
      mtSash(.775, .7, null, 1.05, .85), mtDrain(.205), mtDrain(.99),
      { kind: 'dormer', face: 'front', pos: [69.4, 2021.5], style: 'gable', w: 2.4, wallHeight: 1.3, windowPanes: [2, 2] },
      { kind: 'dormer', face: 'right', pos: [74.1, 2017.7], style: 'gable', w: 2.0, wallHeight: 1.1, windowPanes: [2, 2] },
      mtStack([68.0, 2017.7], 234.97, 8.95, '#8b4b3c'),
      mtSash(.35, .85, null, .4, 1.2, 'right'), mtDoor(.7, '#efefea', .9, 'right'),
      mtPorch(.6, .9, 1.4, 'shed', 2, { face: 'right', postWidth: .1, roofRise: .25, colour: '#f2f2ee', concreteColour: '#a19e96' }),
      mtFence([[72.4, 2024.6], [88.5, 2024.6]], 1.85, '#8c8276'),
      mtFence([[57.5, 2030.2], [88.5, 2030.2]], 1.05, '#9a9d9b', 'woven-wire')],
    planting: [mtBush(.62, 1.6, .6, '#55702f', .6)],
  }],
]);

// Ann Street, north side east of Washington, from the 1333/1334 position.
mtSurvey('Ann Street', [122.19, 2037.55], [
  // Pale sage lap-sided American foursquare-cottage (no. 402) under a brown
  // shingle hip roof with a brick chimney at the peak and hipped dormers with
  // paired sashes to the south and east, on a rough limestone basement wall.
  // Ann wall: sash, low side door at grade, small sash, a box bay and a wide
  // sash; an east porch on round columns over brick piers with a brown rail
  // and lattice skirt; a small back porch on the west side (1334, 1333, 1338).
  // The walls stop at x 113.4 and 125.5 in 1334; the scanned outline also
  // holds the east porch and back porch.
  [118331346, [1334, 1333, 1338], {
    style: mtSiding('#c9c1a9', '#978274', '#ebe7cf'),
    fit: { ...mtBase(1.0, '#b9b19d', 'stone'), floor: 237.45, outlineWalls: false,
      roofOutline: [[113.3, 2006.5], [125.65, 2006.65], [125.6, 2018.05], [113.25, 2017.95]], parts: [
      { n: 1, c: [119.45, 2012.25], w: 12.1, d: 11.3, angle: -1.559, type: 'hip', ridgeDir: -1.559, eave: 4.4, ridge: 7.95,
        datum: 236.51, ridgeEnds: [[119.05, 2012.25], [119.85, 2012.26]] }] },
    add: [
      mtSash(.099, .85, null, .91, 1.57), { ...mtDoor(.273, '#e9e5d2', .9), floorOffset: -.6, h: 1.95, w: .86 },
      mtSash(.364, .7, null, 1.05, 1.13), { kind: 'window', style: 'bay', u: .587, w: 2.4, y: .91, h: 1.55, face: 'front' },
      mtSash(.851, 1.1, null, .91, 1.55),
      ...[.12, .49].map(u => ({ kind: 'window', u, w: .62, y: -.72, h: .38, face: 'front', style: 'double-hung', panes: [1, 1] })),
      mtDrain(.005), mtSash(.2, .95, null, .91, 1.55, 'right'), mtDoor(.5, '#ebe7cf', .9, 'right'),
      mtSash(.76, .95, null, .91, 1.55, 'right'),
      { kind: 'dormer', face: 'front', pos: [120.25, 2016.0], style: 'hip', w: 2.5, wallHeight: 1.3, windowPanes: [2, 2] },
      { kind: 'dormer', face: 'right', pos: [123.4, 2012.25], style: 'hip', w: 2.5, wallHeight: 1.3, windowPanes: [2, 2] },
      mtStack([120.3, 2012.25], 236.51, 9.1, '#8b4637'),
      mtPorch(0, .93, 2.6, 'shed', 4, { face: 'right', hipped: true, eave: 4.05, datum: 236.51, postWidth: .3, postShape: 'round',
        colour: '#ebe7cf', postColour: '#ebe7cf', balusterColour: '#6f5c4b', railing: true, skirt: 'lattice', skirtColour: '#6f5c4b',
        deckColour: '#7d6a58', stepAt: .2,
        postBase: { colour: '#8d4535', material: 'brick', height: .95, width: .52, toGrade: true } }),
      mtPorch(.35, .72, 1.8, 'shed', 2, { face: 'left', postWidth: .14, roofRise: .3, colour: '#7d6a58', deckColour: '#7d6a58' })],
    planting: [mtBed(.6, 5.5, .8, 3, '#e7a13a')],
  }],
]);

// Behind Ann Street east of Washington, from the 1330 position.
mtSurvey('Ann Street', [93.54, 2037.03], [
  // Tan lap-sided outbuilding under a brown shingle gable roof, ridge east to
  // west, with a plain cream man door and a lamp on the south wall; the west
  // gable end is blank (1330, 1333, 1334).
  [698299913, [1330, 1333, 1334], {
    style: mtSiding('#d3cbab', '#7c6858', '#ddd6bb'),
    // In 1330 the east wall ends at x 105.75; the scanned roof runs on to x 108.7.
    fit: { ...mtBase(.15, '#a6a093'), blankFaces: ['left', 'right', 'back'], outlineWalls: false, parts: [
      mtGable([102.72, 2004.12], 6.05, 8.48, -1.546, 235.8, 2.8, 3.9)] },
    add: [{ ...mtMan(.73, 'front', '#d8d1b6'), h: 1.98, w: .8 }, { ...mtLamp(.63), y: 2.0 }],
  }],
]);

// South-west corner of Ann and Cherry, from the 1324 position (the house faces Cherry Street).
mtSurvey('Cherry Street', [53.27, 2038.27], [
  // Grey-blue lap-sided bungalow under a pale grey shingle hip roof with a wide
  // hipped dormer (paired sashes) over the Cherry Street porch. The porch runs
  // most of the east wall under its own low hip roof: square grey columns on red
  // brick piers, a cream balustrade, red lattice skirt and brick steps to the
  // door. Ann Street wall: a glazed side door off a white-railed wooden landing
  // with a ramp, then two narrow sashes; a low rear wing to the west (1324, 1327).
  [771185998, [1324, 1327], {
    style: mtSiding('#a7afb3', '#9d9f9d', '#efece2'),
    fit: { ...mtBase(1.0, '#98938b'), floor: 235.6, outlineWalls: false, parts: [
      { n: 1, c: [30.15, 2049.6], w: 14.1, d: 13.2, angle: -1.565, type: 'hip', ridgeDir: -1.565, eave: 4.0, ridge: 7.7,
        datum: 234.01, ridgeEnds: [[29.7, 2049.6], [30.6, 2049.6]] },
      mtGable([20.95, 2052.75], 6.9, 4.2, 0, 234.01, 3.2, 4.8)] },
    add: [
      { kind: 'dormer', face: 'left', pos: [36.8, 2047.8], style: 'hip', w: 2.9, wallHeight: 1.35, windowWidth: 1.45, windowHeight: .82,
        windowPanes: [4, 2] },
      mtPorch(.36, .985, 2.3, 'shed', 4, { face: 'left', hipped: true, eave: 3.3, datum: 234.01, postWidth: .36,
        colour: '#f2efe4', postColour: '#a8b0b3', balusterColour: '#f2efe4', railing: true, skirt: 'lattice',
        skirtColour: '#7b4033', deckColour: '#8e4a3a', roofColour: '#c9cbc8', stepAt: .45,
        postBase: { colour: '#8f4537', material: 'brick', height: .95, width: .55, toGrade: true } }),
      mtSash(.37, 1.3, null, .9, 1.5, 'left'), mtDoor(.64, '#5b3a2e', .45, 'left'), mtSash(.83, .95, null, .9, 1.5, 'left'),
      mtDoor(.145, '#efece2', .2, 'front'), mtSash(.354, .55, null, .95, 1.45), mtSash(.547, .55, null, .95, 1.45),
      mtPorch(.06, .24, 1.6, 'none', 0, { railing: true, colour: '#f2f1ec', deckColour: '#9c8f80',
        ramp: { side: 'right', length: 4.0, width: 1.0 } })],
  }],
]);

// Ann Street, south side east of Cherry, from the 1328 position.
mtSurvey('Ann Street', [93.54, 2037.03], [
  // White painted gable-front garage (no. 812) under a low weathered grey roof:
  // a white panelled overhead door, a white man door to its right and a
  // rectangular louvred vent in the gable (1328, 1326).
  [327130239, [1328, 1326], {
    style: mtSiding('#ebeae4', '#b9b8b1', '#efefea'),
    // In 1328 the front is 5 m wide (x 87-92, gable peak at x 89.5); the outline is 7.2 m.
    fit: { ...mtBase(.12, '#a3a097'), blankFaces: ['left', 'right', 'back'], outlineWalls: false, parts: [
      mtGable([89.5, 2051.1], 10.2, 5.0, 3.126, 234.807, 2.75, 3.7)] },
    add: [mtOverhead(.34, 2.46, 2.1, 'front', '#f1f0eb'), { ...mtMan(.79, 'front', '#efeee8'), w: .86 },
      { ...mtVent(.5, 2.95, 'front', .5, .32, '#efefea'), shape: 'rect' }],
  }],
]);

// Cherry Street, east side north of Clay, from the 1319 position.
mtSurvey('Cherry Street', [48.04, 2066.03], [
  // Cream vinyl hip-roofed cottage under weathered grey shingles. A full-width
  // Cherry Street porch on five square white posts with a white balustrade,
  // white lattice skirt and steps to the glazed door, between a wide window and
  // a sash, both with black shutters. South wall: a shuttered sash, a box bay
  // with an air conditioner and a small sash (1319, 1318). The photos put the
  // walls about 2 m north of the outline and the east end at x 81.
  [224509153, [1319, 1318], {
    style: mtSiding('#e7e3d4', '#8a8986', '#f2f2ee'),
    fit: { ...mtBase(.45, '#a19d94'), floor: 235.33, outlineWalls: false,
      roofOutline: [[66.2, 2058.5], [81.5, 2057.6], [81.6, 2069.9], [66.3, 2070.6]], parts: [
        { n: 1, c: [73.85, 2064.25], w: 14.7, d: 10.7, angle: 1.509, type: 'hip', ridgeDir: 1.509, eave: 3.65, ridge: 6.9, datum: 234.48 }] },
    add: [
      mtPorch(0, 1, 2.2, 'shed', 5, { eave: 3.2, datum: 234.48, postWidth: .2, colour: '#f2f2ee', railing: true, skirt: 'lattice',
        skirtColour: '#f2f2ee', deckColour: '#7f8b96', stepAt: .55 }),
      mtSash(.33, 1.4, '#262626', .75, 1.3), { ...mtDoor(.604, '#efeee8', .5), lites: [2, 3] },
      mtSash(.795, 1.0, '#262626', .75, 1.3),
      mtSash(.14, .85, '#262626', .8, 1.3, 'right'), { kind: 'window', style: 'bay', u: .46, w: 2.2, y: .75, h: 1.3, face: 'right' },
      mtSash(.69, .6, null, 1.25, .8, 'right'), mtDrain(.995, 'right')],
  }],
]);

// A painted mural block: stacked 0.3 m bands across a wall, one colour per band.
const mtAMural = (face, u0, u1, y0, y1, colours) => {
  const n = Math.max(1, Math.round((y1 - y0) / .3));
  return Array.from({ length: n }, (_, i) => ({ kind: 'wall-trim', face, from: [u0, y0 + .15 + i * .3], to: [u1, y0 + .15 + i * .3],
    w: .3, colour: Array.isArray(colours) ? colours[Math.min(i, colours.length - 1)] : colours }));
};

// The alley behind the Ann Street business block, from the 417 position (looking south).
mtSurvey('Ann Street', [196.1, 2037.86], [
  // Long red brick business building with a white gutter along its alley
  // wall. The north end of that wall is painted teal and carries framed murals:
  // a woman in a rust robe, a white-framed harvest scene with a wagon, a grey
  // panel with red crates, an ochre medallion and three small panels (417).
  [894444114, [417], {
    kind: 'industrial',
    style: mtBrick('#9a4c3c', '#6d6965', '#e9e9e4'),
    fit: { blankFaces: ['left', 'back', 'front'], parts: [{ ...mtGable([207.8, 2065.1], 45.4, 8.6, 3.136, 237.281, 4.85, 5.4), ridgeAt: [209.45, 2065.12] }] },
    add: [
      { ...mtCladding(.003, .4, 'stucco', '#5ba58b', 5.2, -.6), face: 'right' }, mtDrain(.012, 'right'),
      ...mtAMural('right', .016, .046, .4, 3.6, ['#8a4632', '#8a4632', '#94523a', '#94523a', '#8a4632', '#8a4632', '#a8744e', '#c9ad7c', '#c9ad7c', '#c9ad7c', '#e2d4b0']),
      ...mtAMural('right', .046, .114, .1, 1.9, ['#ebe6d8', '#8aa05c', '#c98a3c', '#8aa05c', '#a7b56c', '#ebe6d8']),
      ...mtAMural('right', .118, .162, 1.0, 3.9, ['#a9a49b', '#a53a2e', '#a53a2e', '#b9b4ab', '#d9c9a8', '#d9c9a8', '#b9b4ab', '#b9b4ab', '#a9a49b', '#a9a49b']),
      ...mtAMural('right', .171, .2, 1.2, 3.8, ['#e8e0c8', '#cdb57c', '#cdb57c', '#9fb07a', '#cdb57c', '#cdb57c', '#cdb57c', '#cdb57c', '#e8e0c8']),
      ...mtAMural('right', .24, .29, 1.4, 3.5, '#7d93a8'), ...mtAMural('right', .3, .34, 1.4, 3.5, '#b56a4a'),
      ...mtAMural('right', .35, .39, 1.4, 3.5, '#8fa0b0')],
  }],
  // Long flat-roofed white painted block building on the south side of Ann
  // Street: a wide dark double door under a small shingled gable hood near the
  // east end, then two and five square dark windows (417).
  [812593149, [417], {
    kind: 'industrial',
    style: { wall: 'block', wallColour: '#f1f0ea', roofColour: '#8b8a86', trim: '#f1f0ea' },
    add: [
      { kind: 'door', face: 'left', u: .126, w: 1.9, h: 2.15, colour: '#3b3b3b', plain: true, double: true },
      mtPorch(.085, .197, 1.0, 'gable', 0, { face: 'left', roofRise: .55, colour: '#efefea', roofColour: '#8d8478' }),
      ...[.278, .37, .549, .618, .689, .756, .825].map(u => ({ kind: 'window', face: 'left', u, w: 1.4, y: .7, h: 1.3,
        style: 'picture-group', frame: '#2c2c2c' }))],
  }],
]);

// Walnut Street, east side south of Ann, from the 1166/1167 position.
mtSurvey('Walnut Street', [-41.55, 2039.94], [
  // Brown board-and-batten ranch under a brown shingle hip roof with white
  // gutters. Walnut Street wall: a flush white double garage door beside a
  // brick pier at the north end, a three-light window, the entry door, a sash
  // and a low tan brick planter wall; a small high sash on the north end (1167).
  // Pale blue-grey lap-sided foursquare on the Ann and Walnut corner under a
  // light grey hip roof with a brick chimney. Walnut Street wall: a one-storey
  // box bay under its own little hip roof below an upper sash, and a low wing
  // to the north with two white garage doors. Ann Street: an enclosed sunporch
  // under a low hip roof on red brick piers, with a glazed white door and two
  // paired windows; upper sashes in the house wall behind it (1166).
  [561521166, [1166], {
    style: mtSiding('#a8b3b8', '#a4a4a1', '#f2f2ee'),
    fit: { ...mtBase(.3, '#a6a39b'), floor: 235.8, outlineWalls: false,
      roofOutline: [[-31.6, 2003.4], [-21.0, 2003.4], [-21.0, 2027.9], [-31.6, 2027.9]], parts: [
      { n: 1, c: [-25.7, 2019.75], w: 9.5, d: 9.2, angle: 0, type: 'hip', ridgeDir: 0, eave: 5.0, ridge: 8.5, datum: 235.398,
        stepWalls: true },
      { ...mtGable([-26.3, 2009.25], 10.4, 11.5, 1.5708, 235.398, 2.9, 4.3), type: 'hip' },
      { n: 1, c: [-27.5, 2026.15], w: 8.0, d: 3.3, angle: 1.5708, type: 'hip', ridgeDir: 1.5708, eave: 2.5, ridge: 3.4, datum: 235.398 }] },
    add: [
      mtOverhead(.245, 2.2, 2.1, 'front', '#f2f2ee'), mtOverhead(.35, 2.2, 2.1, 'front', '#f2f2ee'), mtSash(.55, .9, null, .8, 1.2),
      { kind: 'window', style: 'bay', u: .7, w: 2.6, y: .5, h: 1.6, face: 'front' }, mtSash(.735, .75, null, 2.85, 1.25),
      { ...mtDoor(.307, '#f2f2ee', .9, 'right'), w: .82 },
      ...[.494, .695].map(u => ({ kind: 'window', face: 'right', u, w: 1.3, y: .75, h: 1.15, style: 'picture-group' })),
      ...[.171, .573, .76].map(u => ({ ...mtCladding(u - .025, u + .025, 'brick', '#9b4334', .8, -.3), face: 'right' })),
      { ...mtSash(.18, .75, null, 2.85, 1.25, 'right'), wallAt: [-29.6, 2024.5] },
      { ...mtSash(.707, .75, null, 2.85, 1.25, 'right'), wallAt: [-24.1, 2024.5] },
      mtStack([-23.2, 2020.5], 235.398, 9.2, '#8f4a3c')],
  }],
  [927414330, [1167], {
    style: { wall: 'wood', wallColour: '#6a5649', roofColour: '#8b6c5c', trim: '#efefea' },
    driveway: mtDrive([[-29.2, 2048.0], [-35.0, 2047.9], [-40.5, 2047.8]], 5.2),
    add: [
      mtSash(.75, .7, null, 1.0, 1.15), mtDrain(.02, 'right'), mtDrain(.88),
      mtOverhead(.16, 4.3, 2.15, 'right', '#efefea', { panel: 'flush' }),
      { ...mtCladding(.03, .052, 'brick', '#8c7565', 1.05, -.1), face: 'right' },
      { kind: 'window', face: 'right', u: .377, w: 1.75, y: .95, h: 1.2, style: 'picture-group' },
      { kind: 'door', face: 'right', u: .468, w: .85, h: 2.05, colour: '#5a4335', plain: true },
      mtSash(.606, .67, null, 1.0, 1.15, 'right'),
      { ...mtCladding(.51, .82, 'brick', '#8f7b69', 1.02, -.1), face: 'right' }],
  }],
]);

// Ann Street at Elm, south-west corner, from the 2150/2152 position.
mtSurvey('Ann Street', [337.72, 2036.69], [
  // Off-white vinyl cottage under dark grey shingles: an east-facing front
  // gable over an inset entry porch on two white posts with a lattice rail,
  // a hipped main body behind with three sashes on the Ann Street side, and a
  // metal-clad flue on the gable ridge (2152, 2150).
  [633095290, [2152, 2150], {
    style: mtSiding('#ecebe4', '#817f7d', '#f4f4f0'),
    fit: { ...mtBase(.75, '#a7a49c'), floor: 241.35, outlineWalls: false,
      roofOutline: [[308.6, 2044.3], [326.0, 2044.7], [325.8, 2054.2], [308.6, 2053.8]], parts: [
        { n: 1, c: [320.75, 2047.35], w: 5.5, d: 5.1, angle: 1.5948, type: 'gable', ridgeDir: 1.5948, eave: 3.4, ridge: 4.9, datum: 240.61 },
        { n: 1, c: [313.45, 2049.3], w: 9.1, d: 9.4, angle: 1.5948, type: 'hip', ridgeDir: 1.5948, eave: 3.3, ridge: 5.1, datum: 240.61 },
        { n: 1, c: [320.75, 2051.95], w: 5.5, d: 4.1, angle: 1.5948, type: 'hip', ridgeDir: 1.5948, eave: 3.2, ridge: 4.3, datum: 240.61 }] },
    add: [
      mtPorch(.43, 1.0, 2.3, 'gable', 2, { face: 'left', roofRise: 1.45, gableSiding: true, postWidth: .16, colour: '#efeee8',
        railing: true, railPattern: 'lattice', deckColour: '#8d8a84' }),
      mtSash(.52, .95, null, .85, 1.3, 'left'), mtDoor(.66, '#efeee8', .5, 'left'),
      ...[.452, .671, .822].map(u => mtSash(u, .9, null, 1.1, 1.3)),
      mtStack([320.4, 2047.35], 240.61, 6.1, '#cfcfcb', 'metal', .5, .5)],
  }],
]);

// ---- group B
// Group B: north mid-town (Locust, Elmdale, Springhill, Bryan, Kennedy, Cherry, Walnut, Calhoun).

// Locust Street north of Elmdale, from the 2250-2258 positions (Locust
// fronts face east). Several outlines here sit about 3 m east of where the
// photos put the walls; openings are placed between the photographed corners.
mtSurvey('Locust Street', [238.95, 930.84], [
  // Sage-green asbestos-shingle bungalow under a silver standing-seam hip
  // roof with a hipped east dormer and a brick chimney. Open front porch
  // under its own low hip on square red-brick piers, white balusters over a
  // dark lattice skirt, brick-cheeked steps near the north end; a tall sash
  // past the porch. North wall: a small high sash, a tall sash, then three
  // sashes toward the back, over a tall red-brick foundation (2250, 2252, 2255).
  [775, [2250, 2252, 2255], {
    style: { ...mtMetalRoof('siding', '#a9b496', '#aaa69d', '#efefea'), form: 'bungalow', porch: 'full' },
    fit: { ...mtBase(1.0, '#8a4a3c', 'brick'), floor: 234.5,
      roofOutline: [[205.5, 946.9], [225.3, 946.9], [225.3, 936.9], [205.5, 936.9]],
      parts: [{ w: 20, d: 10.2, angle: 1.569, eave: 3.9, ridge: 6.9, type: 'hip', ridgeDir: 1.569, datum: 233.735,
        ridgeEnds: [[209.25, 941.89], [222.16, 941.89]], c: [215.42, 941.91] }] },
    add: [
      mtPorch(0, .9, 2.4, 'main', 4, { surveyedSupports: true, colour: '#efefea', postColour: '#8a4a3c', postWidth: .48,
        postTrim: false, postBase: { colour: '#8a4a3c', material: 'brick', width: .56, height: .9, toGrade: true },
        railing: true, deckColour: '#8d8a83', skirt: 'lattice', skirtColour: '#4a4540', stepAt: .8,
        stepMaterial: 'brick' }),
      mtSash(.38, .9, null, .9, 1.5), mtDoor(.72, '#dcd9cf', .5), mtSash(.955, .55, null, .95, 1.55),
      { kind: 'dormer', face: 'front', pos: [223.4, 941.9], style: 'hip', w: 2.4, wallHeight: .45, windowPanes: [2, 1] },
      mtStack([212.4, 943.2], 233.735, 7.7, '#6b3f34'),
      mtSash(.146, .85, null, .9, 1.8, 'right'),
      ...mtLights('right', [.565, .68], .55, .9, 1.6), mtSash(.885, .95, null, .9, 1.6, 'right'),
      mtDrain(.995), mtDrain(.01, 'right'),
      mtSash(.4, .6, null, 1.0, 1.3, 'left'), { ...mtPicture(.6, 1.8, .9, 1.45, 'left'), style: 'double-hung', panes: [3, 2] },
      mtSash(.86, 1.6, null, .9, 1.45, 'left')],
    planting: [mtBush(.2, 1.6, .8, '#4f6a30', 2.6), mtBush(.98, .9, .7, '#557236', .7)],
    entryWalk: mtWalk([[236.0, 944.6], [231.0, 942.2], [227.9, 940.2]], 1.2),
    outline: [[205.5, 946.94], [222.8, 946.9], [222.78, 936.9], [205.48, 936.94]],
  }],
  // Cream-tan shake-sided ranch: a front gable over the north two-thirds
  // with a recessed entry (dark-brown painted back wall, cedar corner post,
  // white sash, black full-glass storm door, porch light, paired sash) on a
  // low concrete stoop; a single garage to the south under a dark shingle
  // side-gable roof, white sectional door with a lite row (2255, 2252).
  [790, [2255, 2252], {
    style: { ...mtSiding('#d9cca2', '#45484a', '#f1efe8'), form: 'bungalow', frontGable: true, porch: 'none' },
    fit: { ...mtBase(.3, '#b3aea3'), floor: 235.45,
      roofOutline: [[211.2, 964.9], [224.6, 964.7], [224.4, 952.6], [211, 952.8]],
      parts: [
        { w: 13.52, d: 8.5, angle: 1.556, eave: 2.95, ridge: 4.75, type: 'gable', ridgeDir: 1.556, datum: 235.035, c: [217.75, 956.75] },
        { w: 4.4, d: 13.5, angle: 0, eave: 2.95, ridge: 4.25, type: 'gable', ridgeDir: 0, datum: 235.035, c: [217.85, 962.75] }] },
    add: [
      { ...mtGarage(.135, 2.75, '#f1f0ec'), windows: true },
      mtCladding(.335, .635, 'wood', '#5c4a3b', 2.55, -.05),
      mtPorch(.33, .64, 1.15, 'none', 1, { postAt: .03, postWidth: .16, colour: '#a7784a', postTrim: false,
        concreteColour: '#bdb8ad', stepAt: .2 }),
      mtSash(.435, .85, null, .9, 1.3), mtDoor(.568, '#232323', .12), { kind: 'lantern', face: 'front', u: .51, y: 1.95 },
      mtSash(.8, 1.75, null, .85, 1.35), mtDrain(.995)],
    planting: [mtBush(.72, 1.0, .6, '#4f6a30', .6)],
  }],
  // Grey board-and-batten story-and-a-half whose gable faces Locust (the
  // mapped front is the blank north wall): a white cornice band across the
  // gable, a diamond-pane attic light between two small square vents and an
  // apex vent; cedar shutters on a single, a pair and a single sash; a white
  // door under an arched pediment hood on a two-step stoop. A low raised
  // rear section shows above the south slope. The one-car garage projects
  // at the south end under a west-facing shingle slope: white glazed door,
  // coach lantern (2253; camera refit 1.5 m north-west, 3 degrees right).
  [783, [2253], {
    style: { ...mtSiding('#a9a7a1', '#4b4d4f', '#f1f0eb'), wall: 'wood', form: 'one-and-half', storeys: 1.5 },
    fit: { ...mtBase(.3, '#a29f98'), floor: 235.75, parts: [
      { w: 10.351, d: 12.492, angle: 1.57247, eave: 3.45, ridge: 7.6, type: 'gable', ridgeDir: 1.57247, datum: 235.478,
        ridgeAt: [273.135, 952.4], c: [273.136, 952.437] },
      { w: 7.949, d: 7.039, angle: 0.00167, eave: 5.56, ridge: 6.397, type: 'gable', ridgeDir: 0.00167, datum: 235.478,
        ridgeAt: [276.122, 955.362], roofColour: '#b8bbbb', c: [274.787, 955.36], stepWalls: true },
      { w: 4.1, d: 6.9, angle: 0.00167, eave: 3.15, ridge: 5.0, type: 'gable', ridgeDir: 0.00167, datum: 235.478,
        c: [267.95, 960.35] }] },
    add: [
      mtSash(.125, 1.0, '#b06f3c', .85, 1.45, 'right'), mtSash(.342, 1.75, '#b06f3c', .85, 1.45, 'right'),
      { kind: 'door', u: .471, face: 'right', colour: '#f2f1ec', w: .9, h: 2.03, lites: 2, gableHood: true },
      mtSash(.636, 1.0, '#b06f3c', .85, 1.45, 'right'),
      { kind: 'window', u: .383, face: 'right', w: .8, h: .75, y: 4.72, style: 'double-hung', panes: [3, 3], gable: true },
      { ...mtVent(.383, 6.4, 'right', .3, .3), shape: 'rect' }, { ...mtVent(.114, 3.95, 'right', .3, .3), shape: 'rect' },
      { ...mtVent(.653, 3.93, 'right', .3, .3), shape: 'rect' },
      { ...mtGarage(.871, 2.55, '#f3f3ef', 'right'), h: 2.25, windows: true }, { kind: 'lantern', face: 'right', u: .87, y: 2.45 },
      { ...mtCladding(0, .735, 'stucco', '#f1f0eb', 3.1, 2.98), face: 'right' },
      mtDrain(.73, 'right')],
    planting: [{ ...mtBush(.42, .6, .45, '#5b7a3a', .9), face: 'right' }],
  }],
]);

// Locust Street south of Elmdale, from the 2249 position.
mtSurvey('Locust Street', [238.44, 891.25], [
  // Khaki vinyl ranch mostly behind two street trees: a white two-car
  // sectional door at the south end under the main side gable, maroon
  // shutters on a pair, a wide triple and a single sash, and a small entry
  // porch in the corner against the front-gabled north wing (white
  // fretwork posts and rails, red-brown door). Asphalt drive (2249).
  [740, [2249], {
    style: { ...mtSiding('#bab190', '#a2a39f', '#f0efe9'), form: 'bungalow' },
    fit: { ...mtBase(.35, '#a8a49a'), floor: 230.25 },
    add: [
      { ...mtGarage(.19, 4.6, '#f2f2ee'), h: 2.2 },
      mtSash(.376, 1.7, '#6c2b2b', 1.05, 1.15), { ...mtSash(.527, 2.4, '#6c2b2b', .95, 1.3), panes: [3, 2] },
      mtSash(.618, .9, null, 1.05, 1.15), mtDoor(.664, '#7a3a2c', .5),
      mtPorch(.6, .687, 3.0, 'none', 2, { colour: '#f0efe9', postWidth: .3, railing: true, railPattern: 'lattice',
        deckColour: '#9c958a', stepAt: .5 }),
      { ...mtSash(.53, .9, '#6c2b2b', 1.05, 1.15, 'left') }, mtDrain(.33)],
    planting: [mtBed(.45, 3.4, 1.4, 5, '#d8d8c8')],
    driveway: mtDrive([[237.0, 881.6], [229.0, 881.6], [222.4, 881.6]], 5.4, 'asphalt'),
  }],
]);

// Springhill Street, from the 2225-2227 position (looking at north walls).
mtSurvey('Springhill Street', [207.79, 1166.28], [
  // Pale blue-grey vinyl two-storey under a wide-eaved dark hip roof (the
  // eaves carry paired brackets). North wall, from the east: three small
  // stair sashes stepping up, a tall upper sash, a first-floor triple with
  // gridded tops, a single sash and a second tall upper sash; painted block
  // foundation. A low link holds a red door on a red-stained wood deck with
  // steps and rails, with a coach lantern; the two-car garage beyond has its
  // gable to the street and two white sectional doors (2225).
  [928, [2225], {
    style: { ...mtSiding('#c4c9cd', '#4a4b4e', '#f3f3ef'), form: 'two-storey', storeys: 2 },
    fit: { ...mtBase(.9, '#cfccc4', 'block'), floor: 241.0, outlineWalls: false, parts: [
      { w: 12.0, d: 10.4, angle: 1.561, eave: 7.2, ridge: 9.2, type: 'hip', ridgeDir: 1.561, datum: 240.021, c: [212.75, 1188.05] },
      { w: 6.5, d: 2.0, angle: 3.132, eave: 7.0, ridge: 7.7, type: 'hip', ridgeDir: 3.132, datum: 240.021, c: [205.7, 1189.95] },
      { w: 7.1, d: 7.2, angle: 3.132, eave: 3.1, ridge: 4.5, type: 'gable', ridgeDir: 3.132, datum: 240.021, c: [203.05, 1183.0] }] },
    add: [
      mtSash(.099, .72, null, 1.88, .92, 'right'), mtSash(.165, .68, null, 2.81, 1.0, 'right'),
      mtSash(.231, .72, null, 3.74, 1.0, 'right'),
      mtSash(.331, .95, null, 3.73, 1.8, 'right'), mtSash(.56, .95, null, 3.75, 1.8, 'right'),
      { ...mtSash(.381, 3.1, null, .9, 1.85, 'right'), panes: [3, 2] }, mtSash(.58, .72, null, 1.5, 1.15, 'right'),
      { kind: 'door', u: .656, face: 'right', colour: '#c3352c', w: .9, h: 2.03, plain: true },
      { kind: 'lantern', face: 'right', u: .688, y: 1.6 },
      mtPorch(.627, .7, 1.8, 'none', 0, { face: 'right', colour: '#7d4630', deckColour: '#7d4630', railing: true, stepSide: 'left' }),
      { ...mtGarage(.797, 2.3, '#f2f2ee', 'right'), h: 2.2, panel: 'flush' },
      { ...mtGarage(.926, 2.3, '#f2f2ee', 'right'), h: 2.2, panel: 'flush' }],
    planting: [{ ...mtBush(.03, 2.0, 1.4, '#5f7d40', 1.0), face: 'right' }, { ...mtBush(.5, 1.6, .5, '#5b7a3a', .6), face: 'right' }],
  }],
]);

// Springhill Street, from the 2228 position (the store's south front).
mtSurvey('Springhill Street', [177.49, 1166.34], [
  // Long cream ribbed-metal store under a tall red standing-seam mansard
  // fascia with a flat roof behind; three wide storefront windows and a
  // glazed double entry between them (2228). Salvage stock and a small
  // Goodyear board stand on the pavement in front.
  [906, [2228, 2226], {
    style: { ...mtShop('#e3ddc6', '#b8363b', '#e3ddc6') },
    fit: { ...mtBase(.15, '#a9a59b'), floor: 237.15,
      parts: [{ c: [175.3, 1143.9], w: 40, d: 21.9, angle: 1.578, eave: 4.95, ridge: 4.95, type: 'flat', ridgeDir: 1.578, datum: 236.386 }],
      mansard: { height: 1.55, run: .12, overhang: .35, colour: '#b8363b', material: 'metal', fasciaColour: '#b8363b' } },
    add: [
      { ...mtPicture(.38, 3.4, .5, 1.7), frame: '#2f2f2f' }, { ...mtPicture(.62, 3.6, .5, 1.7), frame: '#2f2f2f' },
      { kind: 'door', u: .501, face: 'front', colour: '#2f2f2f', w: 1.8, h: 2.15, double: true, glass: true }],
  }],
]);

// Bryan Street, from the 1123 position (July 2023; camera refit 3 m west).
mtSurvey('Bryan Street', [-36.43, 1261.32], [
  // Cream vinyl cottage under a brown shingle side gable, gable end to the
  // west with a louvred vent and red shutters. South side: a box bay under
  // a shed roof (narrow sash and a wide leaded picture window), then a small
  // cross gable over the white entry door, a sidelight and a red-shuttered
  // sash; a dark-brown wood deck with rails, a white lattice skirt and steps
  // to the walk. The set-back rear wing has a red-shuttered sash (1123).
  [575530240, [1123, 1094], {
    style: { ...mtSiding('#e7ddb6', '#674839', '#f4f2ea'), form: 'cottage' },
    fit: { ...mtBase(.45, '#b4b0a6'), floor: 238.93, parts: [
      { c: [-26.6, 1241.5], w: 15.7, d: 11.9, angle: 1.55, eave: 3.2, ridge: 6.9, type: 'gable', ridgeDir: 1.55, ridgeAt: [-26.56, 1244.02], datum: 238.941 },
      { c: [-28.95, 1246.35], w: 2.4, d: 3.6, angle: -.02, eave: 3.2, ridge: 4.45, type: 'gable', ridgeDir: -.02, datum: 238.941 }] },
    add: [
      { ...mtSash(.185, 3.2, null, .9, 1.7, 'right'), style: 'bay' },
      mtDoor(.402, '#f4f2ea', .55, 'right'), mtSash(.335, .4, null, .9, 1.7, 'right'),
      mtSash(.545, .8, '#b5573f', .95, 1.45, 'right'), mtSash(.905, .8, '#b5573f', .95, 1.3, 'right'),
      mtPorch(.29, .52, 1.9, 'shed', 2, { face: 'right', colour: '#5b3a26', postWidth: .14, deckColour: '#6e4a33',
        railing: true, railPattern: 'open', skirt: 'lattice', skirtColour: '#f4f2ea', stepAt: .85, stepRails: true,
        stepRailColour: '#5b3a26', roofColour: '#674839', roofRise: .45 }),
      mtSash(.75, .7, '#b5573f', .95, 1.6), { ...mtVent(.68, 3.7, 'front', .4, .5), shape: 'round' }, mtDrain(.01, 'right')],
    planting: [{ ...mtBush(.09, 2.6, 1.0, '#3f5a2c', .9), face: 'right' }, { ...mtBush(.6, 2.2, .9, '#3f5a2c', 2.4), face: 'right' }],
  }],
]);

// John F Kennedy Avenue, from the 2204 position (July 2023).
mtSurvey('John F Kennedy Avenue', [242.84, 1238.96], [
  // Long grey lap-sided ranch, gable end to the west with a dark louvred
  // vent and two small high sashes; six small sashes along the north side,
  // white gutters and a corner downspout; a tall bare concrete foundation
  // with basement lights (2204).
  [208599941, [2204, 2215], {
    style: { ...mtSiding('#808286', '#45474b', '#f1f1ee'), form: 'ranch' },
    fit: { ...mtBase(.75, '#b9b5ab'), floor: 243.15, parts: [
      { c: [267.29, 1252.09], w: 20.153, d: 9.551, angle: -1.583, eave: 2.95, ridge: 4.85, type: 'gable', ridgeDir: -1.583, datum: 243 }] },
    add: [
      mtSash(.232, .9, null, 1.52, .95), mtSash(.687, .85, null, 1.54, 1.0),
      { ...mtVent(.484, 3.82, 'front', .5, .68, '#3b3d42'), shape: 'rect' },
      ...[[.158, .7], [.26, .75], [.405, .7], [.625, .6], [.749, .85], [.893, .75]].map(([u, w]) => mtSash(u, w, null, 1.52, 1.0, 'left')),
      mtDrain(.985, 'left')],
  }],
]);

// Bryan and Locust Streets, from the 2213 position.
mtSurvey('Bryan Street', [241.1, 1260.78], [
  // White ribbed-steel pole building under a white metal gable roof, gable
  // end to the north and no openings there; two gridded sliders along the
  // Locust side over a long edged planting bed (2213, 2211).
  [53504485, [2213, 2211], {
    style: mtShop('#eeeeea', '#f1f1ed', '#eeeeea'),
    fit: { ...mtBase(.1, '#b8b4aa'), floor: 243.4, parts: [
      { c: [275.4, 1273.9], w: 15.6, d: 10.1, angle: 3.129, eave: 3.2, ridge: 4.9, type: 'gable', ridgeDir: 3.129, datum: 243.146 }] },
    add: [{ ...mtSash(.214, .9, null, 1.2, .85), panes: [3, 2] }, { ...mtSash(.706, .85, null, 1.2, .85), panes: [3, 2] }],
    planting: [mtBed(.5, 11.5, 1.0, 10, '#7f9a4a')],
  }],
  // Slate-blue lap-sided Foursquare under a wide-eaved hip with an ochre
  // fascia and an ochre belt at the second floor, on a rough stone base.
  // A porch along the Locust (east) side on four square blue columns with
  // cream panels, dark balustrades with fretwork, a low hipped roof and a
  // cream skirt board; a glazed door and a tall sash behind it, small upper
  // sashes; two tall sashes and an upper sash on the Bryan side (2203; camera
  // refit 2 m west).
  [888155216, [2203, 2219], {
    style: { ...mtSiding('#7f91ab', '#4d5055', '#efe6c8'), form: 'two-storey', storeys: 2 },
    fit: { ...mtBase(.85, '#8a8172', 'stone'), floor: 242.5, parts: [
      { c: [219.7, 1279.3], w: 11.0, d: 11.4, angle: 1.567, eave: 7.7, ridge: 10.0, type: 'hip', ridgeDir: 1.567, datum: 241.36,
        fasciaColour: '#c99a38' }] },
    add: [
      mtPorch(0, .85, 2.5, 'shed', 4, { face: 'left', hipped: true, roofRise: .5, colour: '#efe6c8', postColour: '#8193ad',
        postWidth: .42, railing: true, balusterColour: '#3e2c26', deckColour: '#7a756c', skirtColour: '#efe6c8',
        roofColour: '#4d5055', stepAt: .5 }),
      mtSash(.16, .8, null, .8, 1.6, 'left'), mtDoor(.54, '#efe6c8', .5, 'left'),
      mtSash(.165, .8, null, 4.4, 1.2, 'left'), mtSash(.547, .7, null, 4.45, 1.05, 'left'),
      mtSash(.314, .8, null, .8, 1.55), mtSash(.489, .62, null, .9, 1.45), mtSash(.508, .62, null, 4.4, 1.2),
      { ...mtCladding(0, 1, 'siding', '#c99a38', 3.45, 3.3), face: 'left' }, mtCladding(0, 1, 'siding', '#c99a38', 3.45, 3.3),
      { ...mtCladding(.86, 1, 'siding', '#efe6c8', .22, -.05), face: 'left' }, mtCladding(0, 1, 'siding', '#efe6c8', .22, -.05)],
    planting: [mtBush(.72, 3.0, 1.5, '#3f5a2c', 1.4)],
  }],
]);

// Locust Street, from the 2211 position.
mtSurvey('Locust Street', [240.84, 1289.99], [
  // Tan lap-sided two-storey under a brown shingle hip, a front gable over
  // the north bay faced in blue fish-scale shingles with an arched light.
  // A wraparound porch on red brick piers and white tapered columns with
  // white railings and a hipped brown roof runs from the steps (brick
  // cheeks, concrete treads and walk) round onto the south side; white
  // storm door, a tall sash and tall upper pairs; stone foundation (2211,
  // 2196; the 2211 camera sits about 3 m short, so front u are rescaled to
  // the photographed corners).
  [975524430, [2211, 2196, 2213], {
    style: { ...mtSiding('#c9bf98', '#7e5646', '#f4f2ea'), form: 'two-storey', storeys: 2,
      wall2: { material: 'siding', colour: '#5f7697', where: 'gables' } },
    fit: { ...mtBase(.5, '#a59c8b', 'stone'), floor: 243.9, parts: [
      { c: [262.5, 1287.3], w: 14.2, d: 11, angle: 1.6, eave: 7.0, ridge: 9.9, type: 'hip', ridgeDir: 1.6, datum: 242.951 },
      // The front gable runs from the north corner across the north bay (2196), centred on
      // the arched light and the upper pair; its ridge height is the measured one. It is one
      // gable across the outline's step at the bay, so it is kept whole (`continuous`).
      { c: [257.4, 1284.78], w: 4.2, d: 6.4, angle: 1.6, eave: 7.0, ridge: 9.4, type: 'gable', ridgeDir: 1.6, datum: 242.951, continuous: true }] },
    add: [
      mtPorch(.55, 1, 2.4, 'shed', 3, { hipped: true, roofRise: 1.05, colour: '#f4f2ea', postWidth: .3,
        postBase: { colour: '#8e4434', material: 'brick', width: .5, height: .9 }, railing: true,
        deckColour: '#8e8a82', roofColour: '#7e5646', stepAt: .22, concreteColour: '#c8c4bb', eave: 2.5, datum: 243.9 }),
      // The side run takes the open rail (rails and posts) to keep the house inside the near
      // mesh budget; the street front keeps its balusters.
      mtPorch(0, .66, 2.4, 'shed', 3, { face: 'right', hipped: true, roofRise: 1.05, colour: '#f4f2ea', postWidth: .3,
        postBase: { colour: '#8e4434', material: 'brick', width: .5, height: .9 }, railing: true, railPattern: 'open',
        deckColour: '#8e8a82', roofColour: '#7e5646', stepWidth: 0, eave: 2.5, datum: 243.9 }),
      mtSash(.27, 1.15, null, .35, 2.05), mtDoor(.69, '#f4f2ea', .35), mtSash(.858, .85, null, 1.6, .5),
      { ...mtSash(.31, 1.7, null, 3.6, 1.8), panes: [2, 2] }, mtSash(.75, .75, null, 3.45, 1.65),
      { kind: 'window', u: .3, face: 'front', w: .6, h: 1.1, y: 6.2, style: 'arched', gable: true },
      ...[[.1, .55], [.348, 1.0], [.541, .9], [.776, .75]].map(([u, w]) => mtSash(u, w, null, 3.35, 1.55, 'right')),
      mtSash(.482, .5, null, .5, 1.9, 'right'), mtSash(.633, .45, null, .8, 1.5, 'right'), mtSash(.85, .85, null, .8, 1.5, 'right')],
    planting: [mtBed(.82, 3.2, .9, 4, '#b98fc8'), mtBush(.3, 2.4, .6, '#5b7a3a', .5)],
  }],
]);

// ---- group C
// Group C: Locust, Clay, Vine and Elm around downtown, Walnut 1750-1970, and
// the far south (Olive, Smith, Green, North Washington).
const mtCGreen = '#2f5d38';
// A horizontal trim strip (hood, sill course) across a face at height y above the floor.
const mtCStrip = (u0, u1, y, w, face = 'front', colour = '#f2f0ea') =>
  ({ kind: 'wall-trim', face, from: [u0, y], to: [u1, y], w, colour });
const mtCHood = { colour: '#f2f0ea', depth: .3, drop: .22, valance: .26 };
const mtCBand = (u0, u1, y0, y1, colour, face = 'front', material = 'wood') =>
  ({ kind: 'cladding', face, u0, u1, y0, y1, colour, material });

// Clay Street, from the 2169 position (the camera stands about 2 m south of
// its recorded spot; the measured outline matches with that correction).
mtSurvey('Clay Street', [281.7, 1836.56], [
  // 611 Clay: two-storey red-brick commercial block. Clay front: a white
  // bracketed cornice under the parapet, two round oculi, three tall
  // upper sashes under white pediment hoods (the middle one boarded), a
  // white storefront cornice over green-framed shop windows and three
  // green glazed doors. West wall: five upper and two lower sashes on
  // stone sills, a boarded arched attic window, a white rear door and a
  // darker weathered brick base (2169, 2167).
  [510865194, [2169, 2167], {
    style: mtBrick('#8e3f31', '#6f6d69', '#f2f0ea'),
    fit: { ...mtBase(.12, '#8d8378'), parts: [
      { n: 1, c: [302.05, 1820.75], w: 17.4, d: 13, angle: 3.135, type: 'flat', eave: 11.24, ridge: 11.24, datum: 239.558 }] },
    add: [
      // Clay Street storefront under a white cornice.
      { ...mtPicture(.105, 1.9, .5, 2.75), frame: mtCGreen },
      { ...mtDoor(.24, mtCGreen, .3), h: 2.4 }, { ...mtPicture(.35, .7, .5, 2.75), frame: mtCGreen },
      { ...mtDoor(.43, mtCGreen, .3), h: 2.4 }, { ...mtPicture(.576, 1.6, .5, 2.75), frame: mtCGreen },
      { ...mtDoor(.705, mtCGreen, .3), h: 2.4 }, { ...mtPicture(.86, 1.75, .5, 2.75), frame: mtCGreen },
      mtCBand(0, 1, 3.45, 3.95, '#f2f0ea'), mtCBand(0, 1, 3.3, 3.45, mtCGreen),
      { kind: 'awning', roofColour: '#e8e6e0', trim: '#f2f0ea', roofMaterial: 'metal',
        poly: [[295.3, 1829.5], [308.6, 1829.4], [308.6, 1829.8], [295.3, 1829.9]],
        plane: { origin: [302, 1829.6], elevation: 243.72, gradient: [0, 0] } },
      // Upper floor: pedimented sashes (the middle one boarded), two oculi
      // and the deep bracketed main cornice.
      { ...mtSash(.25, 1.1, null, 4.3, 2.55), panes: [1, 2], awning: mtCHood },
      { ...mtSash(.574, 1.05, null, 6.05, 1.25), panes: [1, 1], frame: '#f2f0ea', awning: mtCHood },
      { ...mtSash(.76, .95, null, 4.45, 2.35), panes: [1, 2], awning: mtCHood },
      { kind: 'window', style: 'round-louvre', face: 'front', u: .268, w: .95, h: .95, y: 8.65 },
      { kind: 'window', style: 'round-louvre', face: 'front', u: .79, w: .8, h: .8, y: 8.55 },
      mtCBand(0, 1, 10.3, 11.09, '#f2f0ea'), mtCStrip(.003, .997, 10.25, .12, 'front', '#d8d4ca'),
      { kind: 'awning', roofColour: '#e8e6e0', trim: '#f2f0ea', roofMaterial: 'metal',
        poly: [[295.2, 1829.1], [308.75, 1829.0], [308.75, 1829.85], [295.2, 1829.95]],
        plane: { origin: [302, 1829.5], elevation: 250.8, gradient: [0, 0] } },
      // West wall, from the back (north) corner: a stone string course under
      // the boarded attic arch, five upper and two lower sashes on stone
      // sills, a white side door and a darker weathered base.
      { ...mtMan(.05, 'left', '#f2f0ea'), h: 2.3 },
      ...[.167, .268, .372, .503].map(u => ({ ...mtSash(u, 1.0, null, 6.4, 2.1, 'left'), panes: [1, 2] })),
      { ...mtSash(.805, 1.05, null, 5.85, 2.1, 'left'), panes: [1, 2] },
      ...[.26, .725].map(u => ({ ...mtSash(u, 1.25, null, .97, 1.72, 'left'), panes: [1, 2] })),
      mtCStrip(.09, .58, 9.08, .2, 'left', '#b9ab92'),
      { kind: 'window', style: 'arched', face: 'left', u: .34, w: 1.2, y: 9.25, h: .75, archRise: .3, frame: '#f2f0ea', panes: [1, 1] },
      mtCBand(.1, 1, -.1, .95, '#7a3a2f', 'left', 'brick')],
  }],
]);

// Clay Street, from the 2166 position at the Locust corner.
mtSurvey('Clay Street', [339.48, 1836.2], [
  // 606 Clay: a small red-brick office under a brown shingle hip with
  // wide white soffits. The Clay (north) front is boarded with white
  // plywood panels in a white frame around one small window and the
  // "606" plate; the east wall has a white door near the front and two
  // small high windows; one small window on the west wall (2168, 2166).
  [711543182, [2168, 2166], {
    style: mtBrick('#86372b', '#88715f', '#f4f4f0'),
    fit: { ...mtBase(.12, '#8b3b2e', 'brick'), parts: [
      { n: 1, c: [319.85, 1855.95], w: 11.143, d: 6.372, angle: 3.117, type: 'hip', eave: 3.0, ridge: 4.15, datum: 239.37 }] },
    add: [
      mtCBand(.015, .985, .74, 2.14, '#eeeeea', 'front', 'stucco'),
      ...[.015, .375, .53, .875, .985].map(u => ({ kind: 'wall-trim', face: 'front', from: [u, .74], to: [u, 2.14], w: .09, colour: '#f6f6f2' })),
      mtCStrip(.015, .985, 2.12, .09, 'front', '#f6f6f2'), mtCStrip(.01, .99, .72, .1, 'front', '#f6f6f2'),
      { ...mtPicture(.452, .62, 1.38, .6), frame: '#f6f6f2' },
      mtCBand(.4, .505, .82, 1.22, '#f8f8f6', 'front', 'stucco'),
      { ...mtMan(.835, 'left', '#f4f4f0'), w: .95, h: 2.0 },
      ...[.51, .665].map(u => ({ ...mtSash(u, .62, null, 1.7, .42, 'left'), panes: [1, 1] })),
      { ...mtSash(.17, .55, null, 1.92, .45, 'right'), panes: [1, 1] }],
  }],
]);

// Olive Street, from the 1428 position.
mtSurvey('Olive Street', [-68.18, 3060.07], [
  // White steel shop building under a brown ribbed roof with brown corner
  // and eave trim. North gable: one wide white sectional door set left of
  // centre, a dark round vent at the west corner. A man door on the west
  // wall beside the concrete walk; the east wall is blank (1428, 1424).
  [650169326, [1428, 1424, 653], {
    style: mtShop('#e8e9e5', '#c5b9b1', '#6a3f2b'),
    fit: { floor: 229.45, ...mtBase(.1, '#8a6f58', 'wood'), blankFaces: ['back'], parts: [
      { n: 1, c: [-59.44, 3077.8], w: 13.79, d: 9.55, angle: -3.135, type: 'gable', eave: 2.62, ridge: 3.82, datum: 229.46, ridgeDir: -3.135 }] },
    add: [
      mtOverhead(.518, 6.3, 2.1, 'left', '#f1f1ec', { panel: 'flush', panels: [1, 4] }),
      { kind: 'window', style: 'round-louvre', face: 'left', u: .921, w: .44, h: .44, y: 1.55 },
      { ...mtMan(.54, 'front', '#efefea'), h: 2.03 }],
    entryWalk: mtWalk([[-65.1, 3071.5], [-65.1, 3084.5]], 1.1),
    driveway: mtDrive([[-59.0, 3070.6], [-59.0, 3062.0]], 6.6, 'gravel'),
  }],
]);

// North Washington Street, from the 1779-1785 position across the lot.
mtSurvey('North Washington Street', [209.31, 3573.39], [
  // 917 North Washington, Siemer's Barber Shop: a flat-roofed painted
  // tan block shop. Glazed white door at the north end under a small
  // white hood, a weathered wood landing whose railed ramp runs south
  // along the wall to the lot, three white sashes on a concrete ledge
  // and the white sign board above them (1785, 1779, 1781, 1783).
  [295181154, [1785, 1779, 1781, 1783], {
    style: { wall: 'block', wallColour: '#cbb07a', roofColour: '#77736d', trim: '#f4f4f0' },
    fit: { floor: 221.05, ...mtBase(.5, '#c3a873', 'block'), parts: [
      { n: 1, c: [239.9, 3575.7], w: 10.2, d: 5.6, angle: 1.587, type: 'flat', eave: 4.55, ridge: 4.55, datum: 220.361 }],
      noSign: true, signText: ["Siemer's", 'BARBER SHOP'],
      signAt: { face: 'front', u0: .476, u1: .904, y0: 2.81, y1: 3.77, board: '#f6f6f4', ink: '#26387c' } },
    add: [
      { ...mtDoor(.13, '#f4f4f2', .95), w: .86, h: 2.2 },
      { kind: 'awning', roofColour: '#f1f1ee', trim: '#f4f4f0', roofMaterial: 'metal',
        poly: [[234.79, 3572.99], [234.78, 3574.04], [234.25, 3574.04], [234.26, 3572.99]],
        plane: { origin: [234.79, 3573.5], elevation: 224.0, gradient: [.2, 0] } },
      ...[.547, .69, .833].map(u => ({ ...mtSash(u, .72, null, .99, 1.38), panes: [1, 2] })),
      mtCStrip(.418, .972, .9, .14, 'front', '#d6bf8c'),
      mtPorch(0, .24, 1.5, 'none', 0, { railing: true, colour: '#a59a88', deckColour: '#9d927f',
        ramp: { side: 'right', length: 3.4, width: 1.1, deckColour: '#9d927f' } })],
  }],
]);

// Locust Street at Jackson, from the 2171 position.
mtSurvey('Locust Street', [244.69, 1785.67], [
  // The two-storey white marble-panelled bank block on the Locust and
  // Jackson corner: a navy panel band under a tall white parapet, dropping
  // lower over the north-east corner, a mirrored corner window on
  // Locust, a window and a tall glass door on Jackson; otherwise blank
  // panelled walls (2173, 2171). Re-kinded from a house.
  [992765455, [2173, 2171], {
    kind: 'commercial',
    style: { wall: 'stucco', wallColour: '#e9e7e1', roofColour: '#8a8986', trim: '#e9e7e1' },
    fit: { ...mtBase(.2, '#d9d6cf', 'stone'), noSign: true, parts: [
      { n: 1, c: [220.9, 1782.2], w: 50.1, d: 27.2, angle: 3.135, type: 'flat', eave: 9.1, ridge: 9.1, datum: 240.943 }] },
    add: [
      ...['front', 'right'].flatMap(face => [
        mtCBand(0, 1, 5.08, 6.95, '#2c4a85', face, 'stucco'),
        mtCStrip(.001, .999, 3.04, .08, face, '#d3d0c8')]),
      mtCBand(.965, 1, 4.26, 6.95, '#2c4a85', 'front', 'stucco'),
      mtCBand(0, .065, 4.26, 6.95, '#2c4a85', 'right', 'stucco'),
      { ...mtPicture(.9385, 5.75, .3, 2.85), panes: [3, 1], frame: '#26282b' },
      { ...mtPicture(.3155, 2.7, .35, 2.65, 'right'), panes: [2, 1], frame: '#26282b' },
      { kind: 'door', u: .393, face: 'right', colour: '#3a3c40', w: 1.0, h: 2.9, glazedPanel: { sill: .1, tint: .3 } }],
  }],
]);

// Vine Street, from the 210/213 position (the camera stands about 4 m west
// of its recorded spot; the measured outline matches with that correction).
const mtCStone = '#cfc5ae';
mtSurvey('Vine Street', [431.02, 1781.97], [
  // 515 Vine: two-storey brick apartment block over a raised basement. The
  // Vine front is dark brown brick with a false-front parapet standing well
  // above the side eave, a limestone belt course and limestone lintels over
  // paired, triple and single tall sashes. The south wall is lighter red
  // brick under a white soffit, with single sashes at the front and two
  // stacked weathered wood porches with a door along its back half (210, 213).
  [703693265, [210, 213], {
    style: mtBrick('#775446', '#77736e', '#f4f4f0'),
    fit: { ...mtBase(.3, '#8f8a80'), parts: [
      { n: 1, c: [449.1, 1763.5], w: 17.8, d: 14, angle: .02, type: 'flat', eave: 8.35, ridge: 8.35, datum: 235.732 },
      { n: 1, c: [442.45, 1763.4], w: 17.7, d: .7, angle: -.02, type: 'flat', eave: 10.0, ridge: 10.0, datum: 235.732, stepWalls: true }] },
    add: [
      mtCladding(0, 1, 'brick', '#4d3024', 10.2),
      // Front bays from the north: paired, triple, single, single.
      ...[[.13, .195], [.365, .433, .501], [.6465], [.85]].flatMap((bay, i) => bay.flatMap(u => [
        { ...mtSash(u, i === 2 ? .7 : i === 3 ? 1.0 : 1.08, null, 1.72, 2.0), panes: [1, 2] },
        { ...mtSash(u, i === 2 ? .7 : i === 3 ? 1.0 : 1.08, null, 5.33, 1.94), panes: [1, 2] }])),
      ...[[.088, .237], [.324, .542], [.619, .674], [.811, .889]].flatMap(([u0, u1]) =>
        [mtCStrip(u0, u1, 3.88, .32, 'front', mtCStone), mtCStrip(u0, u1, 7.47, .38, 'front', mtCStone),
          mtCStrip(u0, u1, 1.66, .1, 'front', mtCStone)]),
      mtCStrip(.002, .998, 5.22, .16, 'front', mtCStone),
      // South wall.
      ...[.1135, .292].flatMap(u => [{ ...mtSash(u, .8, null, 1.83, 1.8, 'right'), panes: [1, 2] },
        { ...mtSash(u, .8, null, 5.07, 1.84, 'right'), panes: [1, 2] }]),
      { ...mtDoor(.392, '#f0efea', 1.1, 'right'), h: 2.05, floorOffset: .85 },
      { ...mtDoor(.392, '#f0efea', 1.1, 'right'), h: 2.05, floorOffset: 4.35 },
      mtPorch(.32, .97, 1.5, 'none', 3, { face: 'right', floorOffset: .85, railing: true, railPattern: 'horizontal', postWidth: .12,
        colour: '#8d7d68', deckColour: '#8d7d68' }),
      { kind: 'balcony', face: 'right', u0: .32, u1: .97, depth: 1.5, y: 4.35, roof: 'none', columns: 3, railing: true,
        railPattern: 'horizontal', postWidth: .12, colour: '#8d7d68', deckColour: '#8d7d68' },
      { kind: 'awning', roofColour: '#f2f2ee', trim: '#f4f4f0', roofMaterial: 'metal',
        poly: [[442.8, 1772.3], [455.9, 1772.6], [455.9, 1773.1], [442.8, 1772.8]],
        plane: { origin: [449, 1772.6], elevation: 244.13, gradient: [0, 0] } }],
  }],
]);

// Vine Street at Green, from the 2134 position.
mtSurvey('Vine Street', [436.47, 2182.66], [
  // A low-pitched cream ribbed-steel storage building with slate-blue
  // corner and eave trim and a pale steel roof, on a concrete slab in a
  // gravel lot. The east gable and the north wall are blank; a small lower
  // lean-to with a steel door beyond the west end is not in the outline
  // (2134).
  [184131555, [2134], {
    style: mtShop('#e2e0d4', '#d8d5c8', '#4b5b7a'),
    fit: { floor: 238.42, ...mtBase(.12, '#a9a59c'), blankFaces: ['front', 'right'], parts: [
      { n: 1, c: [419, 2199.4], w: 9.6, d: 7.1, angle: 1.55, type: 'gable', eave: 3.38, ridge: 4.05, ridgeDir: 1.55, datum: 238.39 }] },
    add: [...['front', 'right'].flatMap(face => [.008, .992].map(u =>
      ({ kind: 'wall-trim', face, from: [u, 0], to: [u, 3.1], w: .16, colour: '#4b5b7a' })))],
  }],
]);

// Clay Street at Locust, from the 2165 position.
mtSurvey('Clay Street', [339.48, 1836.2], [
  // White clapboard craftsman bungalow on a rock-faced stone foundation
  // under a dark hip roof. Clay (north) side: a glazed sunroom at the east
  // end, two singles and two pairs of tall sashes, a gable dormer with a
  // pair of sashes. Locust (west) side: a deep gabled porch on tall brick
  // piers with white columns, lattice skirt and a railed stair, over a
  // single sash, the door and a triple sash (2165).
  [41234307, [2165], {
    style: mtSiding('#ecebe6', '#55524a', '#f4f4f0'),
    fit: { floor: 239.7, ...mtBase(.9, '#a9a294', 'stone'), parts: [
      { n: 1, c: [362.54, 1858.51], w: 15.383, d: 10.612, angle: 1.59, type: 'hip', eave: 4.2, ridge: 6.73, ridgeDir: 1.59, datum: 239 }] },
    add: [
      { ...mtPicture(.118, 3.3, .45, 1.95), frame: '#f4f4f0' },
      ...[.29, .399].map(u => ({ ...mtSash(u, .72, null, 1.0, 1.75), panes: [1, 2] })),
      ...[.528, .588, .827, .887].map(u => ({ ...mtSash(u, .9, null, 1.0, 1.75), panes: [1, 2] })),
      { kind: 'dormer', pos: [361.05, 1854.7], style: 'gable', w: 2.9, wallHeight: 1.2, windowWidth: 1.55, windowHeight: .8, windowPanes: [2, 2] },
      { ...mtSash(.178, 1.05, null, .98, 1.27, 'right'), panes: [1, 2] },
      { ...mtDoor(.336, '#f2f1ec', .9, 'right'), h: 2.05 },
      ...[.632, .727, .823].map(u => ({ ...mtSash(u, .95, null, 1.03, 1.36, 'right'), panes: [1, 2] })),
      mtPorch(0, .92, 2.4, 'gable', 3, { face: 'right', postWidth: .26, colour: '#f2f1ec', roofRise: 1.6,
        gableSiding: true, railing: true, skirt: 'lattice', skirtColour: '#f2f1ec', deckColour: '#8b8678',
        postBase: { colour: '#7a3b2e', width: .58, height: .95, toGrade: true }, stepAt: .7,
        stepRails: true, stepRailColour: '#f2f1ec' })],
  }],
]);

// ---- group D
// Group D: Church, Madison, Asher, Liberia, Waples, Curtis and Jameson.

// Madison Street no. 615 (607988104) is fitted by the South Green/Olive pass.

// Church Street, from the 619 / 622 position.
const mtDBand = (u0, u1, face) => ({ ...mtCladding(u0, u1, 'metal', '#2e2b2a', 1.14), face });
mtSurvey('Church Street', [295.57, 2617.39], [
  // No. 121: new charcoal steel shop with a near-black roof, gable ridge
  // running north-south. The Church Street eave wall has two 14 ft black
  // overhead doors, a white steel man door under a wall light, a black
  // wainscot, and at the south end a glazed entry with sidelights under a
  // black shed canopy on two posts. Concrete apron to the street (619, 622).
  [823003667, [619, 622], {
    style: mtShop('#727376', '#2b2a2d', '#2e2c2c'),
    // The outline's 3 m notch at the north-west corner is not in the photo.
    fit: { ...mtBase(.1, '#9b9890'), floor: 233.95, outlineWalls: false,
      roofOutline: [[310.1, 2598.85], [325.13, 2598.91], [324.95, 2618.41], [309.95, 2618.27]],
      parts: [{ ...mtGable([317.55, 2608.6], 19.5, 15.1, -.01, 233.95, 4.75, 6.8), heading: 'compass' }] },
    add: [
      mtOverhead(.2, 4.25, 4.15, 'back', '#2f2c2b', { panel: 'flush' }),
      mtOverhead(.576, 4.35, 4.15, 'back', '#2f2c2b', { panel: 'flush' }),
      mtMan(.388, 'back', '#f2f2ee'), { kind: 'lantern', u: .386, face: 'back', y: 3.4 },
      { kind: 'door', u: .858, face: 'back', colour: '#f2f2ee', w: .95, h: 2.08, sidelights: true,
        glazedPanel: { sill: .1, tint: .45 } },
      mtPorch(.73, .955, 1.9, 'shed', 2, { face: 'back', colour: '#2e2c2c', roofColour: '#2b2a2d', postWidth: .14, postTrim: false,
        beamHeight: .3, concreteColour: '#b9b6ae', soffit: false }),
      mtDBand(0, .092, 'back'), mtDBand(.309, .462, 'back'), mtDBand(.689, 1, 'back'),
      mtDBand(0, 1, 'left'), mtDBand(0, 1, 'right'), mtDBand(0, 1, 'front'),
      { kind: 'patio', poly: [[296.8, 2598.0], [309.9, 2598.6], [309.9, 2613.2], [302.5, 2613.6], [297.2, 2617.0]],
        colour: '#c4c0b6', subdivisions: 2 }],
  }],
]);

// Church Street north of Madison, from the 2086 position (looking west).
mtSurvey('Church Street', [296.38, 2515.18], [
  // Big white steel pole barn, gable end to Church Street under a pale metal
  // roof with a small flue at the ridge. One tall white sliding door hangs
  // right of centre from a track that runs left over the wall; dark
  // concrete footing along the base (2086).
  [94824073, [2086], {
    kind: 'industrial',
    style: mtShop('#eceee9', '#e2e3df', '#eceee9'),
    fit: { ...mtBase(.3, '#77746e'), floor: 237.48 },
    add: [
      // The door rises past the eave line into the gable: an overhead door
      // to the eave and a flat panel above it, edged by the frame.
      mtOverhead(.634, 4.36, 3.1, 'front', '#f0f0eb', { panel: 'flush' }),
      { kind: 'wall-trim', face: 'front', from: [.541, 3.72], to: [.727, 3.72], w: 1.24, colour: '#f2f2ee' },
      ...[.539, .729].map(u => ({ kind: 'wall-trim', face: 'front', from: [u, .02], to: [u, 4.36], w: .09, colour: '#d6d6d0' })),
      { kind: 'wall-trim', face: 'front', from: [.392, 4.42], to: [.732, 4.42], w: .12, colour: '#d6d6d0' },
      mtStack([277.2, 2512.6], 237.39, 6.9, '#5f6162', 'metal', .32, .32)],
  }],
]);

// Jameson Street, from the 2019 position (the photo camera stands about
// 2.5 m east of its recorded spot).
mtSurvey('Jameson Street', [295.54, 2748.48], [
  // Light grey steel shop under a sage-green metal roof with dark green
  // trim. The tall main block runs east-west with a white overhead door in
  // its east gable; a lower wing with a north-south ridge fronts it to the
  // south, with a dark green wainscot, a corner downspout and one grid sash
  // in its south gable (2019).
  [542409034, [2019], {
    style: mtShop('#c9cbc6', '#5f9466', '#2f6b42'),
    fit: { ...mtBase(.08, '#8f8c86'), floor: 232.51, outlineWalls: false,
      parts: [{ ...mtGable([279.1, 2730.4], 19.0, 10.5, 1.614, 232.01, 4.75, 6.5), heading: 'compass' },
        { ...mtGable([283.7, 2739.3], 7.6, 8.2, .045, 232.01, 2.85, 4.3), heading: 'compass' }] },
    add: [
      mtOverhead(.771, 3.12, 3.6, 'front', '#f4f4f0', { panel: 'flush' }),
      { ...mtCladding(0, .438, 'metal', '#2f6b3e', .82), face: 'front' },
      { ...mtCladding(.56, 1, 'metal', '#2f6b3e', .82), face: 'left' },
      { ...mtSash(.80, .8, null, 1.06, 1.0, 'left'), panes: [2, 3], frame: '#f2f2ee' }, mtDrain(.004)],
    driveway: mtDrive([[296.5, 2731.6], [288.9, 2731.6]], 4.4),
  }],
]);

// Curtis Street, from the 2024 position (looking north).
mtSurvey('Curtis Street', [239.19, 2759.72], [
  // Urgent-care clinic: white painted block walls under a grey-green shingle
  // hip roof with a dark green fascia and a metal vent stack. The south front
  // has a cream sign board, a black-framed glazed double door between two
  // wall lights, and a downspout at the east corner; a concrete parking lot
  // runs to the street. The photo camera stands back and east of its recorded
  // spot, so openings are placed between the photographed roof ends
  // (2024, 2022).
  [783359249, [2024, 2022], {
    kind: 'hospital',
    style: { wall: 'block', wallColour: '#f1f1ee', roofColour: '#727a6d', trim: '#3d6b4a', form: 'commercial' },
    fit: { ...mtBase(.12, '#b7b4ac'), floor: 234.97 },
    add: [
      { ...mtCladding(.215, .386, 'wood', '#ebe5c6', 3.03, 1.92), face: 'front' },
      { kind: 'door', u: .543, face: 'front', colour: '#2a2a2c', w: 1.8, h: 2.2, double: true,
        glazedPanel: { sill: .1, tint: .6 } },
      { kind: 'lantern', u: .443, face: 'front', y: 3.05 }, { kind: 'lantern', u: .639, face: 'front', y: 3.05 },
      { kind: 'patio', poly: [[226.0, 2745.3], [253.0, 2744.7], [253.0, 2755.5], [226.0, 2755.5]],
        colour: '#c2bfb7', subdivisions: 2 },
      mtDrain(.985), mtStack([246.0, 2739.5], 234.731, 6.6, '#a7a9aa', 'metal', .28, .28)],
  }],
]);

// Church Street south of Jameson, from the 2018 position (looking north-east).
const mtDBlue = (u0, u1, face) => ({ ...mtCladding(u0, u1, 'metal', '#3f63a6', .95), face });
mtSurvey('Church Street', [295.54, 2748.48], [
  // Light grey steel shop with a blue wainscot and blue trim under a pale
  // metal roof. Its ridge runs east-west north of centre, so the west gable
  // end facing Church Street has a long south slope over the lower south
  // range. A wall light, meter and condenser on the west end (2018, 2020).
  [269679725, [2018, 2020], {
    kind: 'industrial',
    style: mtShop('#c6c8c6', '#dfe4e8', '#3f63a6'),
    // Keep the measured roof whole over the notched outline (one long south slope).
    fit: { ...mtBase(.1, '#8f8c86'), surveyedRoofOutline: true },
    add: [mtDBlue(0, 1, 'left'), mtDBlue(0, 1, 'front'), mtDBlue(0, 1, 'right'), mtDBlue(0, 1, 'back'),
      { kind: 'lantern', u: .637, face: 'left', y: 2.55 }, mtMan(.5, 'back', '#f2f2ee')],
  }],
]);

// Liberia Street, from the 1990 position (the photo camera stands about
// 6.5 m east of its recorded spot; the outline and scanned eave fit it there).
const mtDWhite = (u, w, y, h, face) => ({ ...mtSash(u, w, null, y, h, face), frame: '#f0efe9' });
mtSurvey('Liberia Street', [468.45, 2622.48], [
  // Weathered dark board cottage on a tall grey block foundation under a
  // brown-grey shingle gable running north-south. The Liberia Street eave
  // wall has two tall white sashes and a white door with a small light; the
  // south gable end has three narrow sashes (1990, 1988).
  [271836626, [1990, 1988], {
    style: { wall: 'wood', wallColour: '#695d52', roofColour: '#7d7062', trim: '#6a5d50' },
    fit: { ...mtBase(.55, '#8a8780', 'block'), floor: 232.11 },
    add: [mtDWhite(.21, .77, .86, 1.38), mtDWhite(.369, .75, .86, 1.38), mtDoor(.58, '#f2f2ee', 1.45),
      mtDWhite(.597, .62, 1.5, .9, 'left'), mtDWhite(.80, .8, 1.1, 1.3, 'left'), mtDWhite(.95, .55, 1.0, 1.25, 'left')],
  }],
]);

// Asher Street, from the 1974 position (looking east; heights corrected by
// the door: the photo's horizon sits about 1.5 m high on this building).
mtSurvey('Asher Street', [380.49, 2661.28], [
  // Overgrown white panelled hall, its steep gable end to Asher Street under
  // a rust-edged roof running back east. A white panelled double door up a
  // few steps, under a flat white canopy on thin posts that runs to the
  // north corner. The south side and the east end are buried in vines and
  // trees (1974, 1975).
  [129044734, [1974, 1975], {
    style: { wall: 'wood', wallColour: '#e3e5e2', roofColour: '#8f8d88', trim: '#eeeeea', roofMaterial: 'metal',  },
    fit: { ...mtBase(.45, '#8f8c86'), floor: 231.95, outlineWalls: false,
      roofOutline: [[388.8, 2666.3], [409.0, 2666.3], [409.0, 2674.3], [388.8, 2674.3]],
      parts: sections(-1.5708, 231.86, [398.89, 2670.31, 20.16, 7.96, 5.92, 8.2]), blankFaces: ['front', 'back'] },
    add: [
      { kind: 'door', u: .412, face: 'right', colour: '#efefea', w: 1.3, h: 1.84, double: true, plain: true },
      mtPorch(.108, 1.0, 1.6, 'flat', 2, { face: 'right', datum: 231.95, eave: 2.4, colour: '#ecece8', postWidth: .07,
        postTrim: false, roofColour: '#efefeb', soffit: false, concreteColour: '#a9a69e' })],
  }],
]);

// Waples Street, from the 1382 position (looking south down a drive).
mtSurvey('Waples Street', [32.32, 2672.63], [
  // Small tan board-and-batten building under a low dark shingle hip roof
  // (the scan had it flat), one white sash on its north end, between
  // brown board fences; the west one carries a gate (1382).
  [918576968, [1382], {
    style: { wall: 'wood', wallColour: '#b09c8a', roofColour: '#5b5a58', trim: '#b09c8a' },
    fit: { ...mtBase(.15, '#8f8c86'), outlineWalls: false,
      parts: [{ n: 1, c: [38.8, 2697.75], w: 11.1, d: 5.6, angle: 3.104, ridgeDir: 3.104, datum: 233.864,
        eave: 2.6, ridge: 3.4, type: 'hip', heading: 'compass' }] },
    add: [mtDWhite(.593, .66, .91, .95),
      mtFence([[41.45, 2692.0], [47.5, 2691.9]], 1.85, '#8b5d50'), mtFence([[37.1, 2692.15], [33.8, 2692.3]], 1.85, '#8b5d50')],
  }],
]);

// Skipped in group D:
//   876266693  demolished: an empty gravel and dirt lot (2002).
//   653864630  hidden: the white two-car garage in 2047/2049 is 339927840
//              (14.5 m from the camera, unfitted), which stands in front of it.
//   80176785   mostly hidden by a maple and parked cars (2085) and behind an
//              arched steel carport (2087); its scanned parts can't be checked.
//   553206425  T-plan cottage whose south gable wing the outline can't carry;
//              the roof form stays unresolved (1997, 2000, 2001, 2094).
//   1014987965 light grey steel building behind the 823003667 shop: only its
//              south gable shows past the shop and parked trucks (622, 619).
//   378810876  flat-roofed block office with a deep projecting canopy and a
//              raised grey parapet; the outline seems to include the canopy,
//              so the wall line is uncertain (2028, 2027).
//   34372654   a box semi-trailer stands in front; no building visible (2015, 2010).
//   535909503  buried in vines and trees (1975, 1974).
//   338627988  collapsed roof in the trees behind rubble (1965).

// ---- group E
// Group E: Second, Third and First Streets and south Walnut.

// Second Street at Locust, from the 1347 / 1304 positions.
mtSurvey('Second Street', [179.26, 2242.35], [
  // No. 121: brown brick office under a dark grey shingle gable running
  // east-west, white fascia and soffits. The Second Street eave wall has
  // three wide white windows with transom lights (1347); the west gable has
  // four more and the house number (1304). Gravel bed along the walls.
  [704196456, [1347, 1304], {
    style: mtBrick('#6e4a3b', '#58585a', '#f2f2ee'),
    fit: mtBase(.12, '#8f8c86'),
    add: [...[.375, .52, .66].map(u => ({ ...mtSash(u, 1.5, null, .69, 1.48), panes: [1, 2] })),
      ...[.149, .344, .541, .73].map(u => ({ ...mtSash(u, 1.5, null, .55, 1.5, 'right'), panes: [1, 2] })),
      mtDrain(.02), mtDrain(.985), mtDrain(.02, 'right')],
    planting: [{ ...mtBush(.5, .8, .6, '#6f7f3c', .6), face: 'right' }, { ...mtBush(.6, .6, .5, '#7f8d48', .6), face: 'right' }],
  }],
]);

// Third Street at Cherry, from the 1289 position.
mtSurvey('Third Street', [46.46, 2156.87], [
  // White ribbed-steel service garage under a low white metal gable running
  // north-south. Its west eave wall faces a wide concrete apron: a white
  // overhead door (partly behind a tree), a taller white door with a pair of
  // lights, two steel man doors, a second white door with lights, then two
  // bronze overhead doors between white steel posts (1289).
  [781972337, [1289], {
    style: mtShop('#eeeeea', '#dfe1df', '#f4f4f0'),
    fit: { ...mtBase(.12, '#b9b6ae'), parts: [
      { n: 1, c: [78, 2179.99], w: 28.641, d: 10.61, angle: 3.136, type: 'gable', ridgeDir: 3.136, eave: 3.75, ridge: 5.5,
        datum: 235.72 }] },
    add: [mtOverhead(.087, 3.0, 2.9, 'right', '#f2f2ee', { panel: 'flush' }),
      mtOverhead(.255, 3.0, 3.3, 'right', '#f4f4f0', { windows: 'pair' }),
      mtMan(.355, 'right', '#f2f2ee'), mtMan(.406, 'right', '#e6dfcf'),
      mtOverhead(.561, 3.45, 3.25, 'right', '#f4f4f0', { windows: 'pair' }),
      mtOverhead(.732, 4.0, 3.3, 'right', '#6c5646', { panel: 'flush' }),
      mtOverhead(.905, 3.95, 3.3, 'right', '#6c5646', { panel: 'flush' })],
  }],
]);

// First Street, from the 1242 position.
mtSurvey('First Street', [18.74, 2340.37], [
  // Old frame garage gabled to First Street, about 6.2 m wide (the scanned
  // outline also takes in the yard to the west): brown-painted plywood over
  // white lap siding below 1.3 m, grey shingle roof. A wide white overhead
  // door with a row of small lights in the gable end; one six-light window
  // in the east wall (1242).
  [262135093, [1242], {
    kind: 'garage',
    style: { wall: 'wood', wallColour: '#7c6050', roofColour: '#6e6e6b', trim: '#d9d3c7' },
    fit: { ...mtBase(.1, '#9a968e'), outlineWalls: false, parts: [
      { n: 1, c: [-2.5, 2355.7], w: 10.5, d: 6.2, angle: 3.128, type: 'gable', ridgeDir: 3.128, eave: 2.6, ridge: 4.6, datum: 234.297 }] },
    add: [mtOverhead(.4, 4.3, 2.1, 'front', '#eeece6', { windows: 8 }),
      { ...mtSash(.48, 1.3, null, 1.28, .8, 'left'), panes: [3, 2] },
      ...['front', 'left'].map(face => ({ kind: 'cladding', face, u0: 0, u1: 1, material: 'siding', colour: '#e9e7e0', y0: -.08, y1: 1.29 }))],
  }],
]);

// Second Street west of Cherry, from the 1311 position.
mtSurvey('Second Street', [-14.0, 2244.73], [
  // White ribbed-steel two-car garage under a low white metal gable, its
  // gable end to Second Street with two white raised-panel overhead doors
  // and a gooseneck lamp under the peak; gravel drive (1311). Placed from
  // 1311: the gable end stands about 2 m behind the outline's south edge.
  [645028175, [1311, 1294], {
    kind: 'garage',
    style: mtShop('#f1f1ee', '#e9eae7', '#f4f4f1'),
    fit: { ...mtBase(.1, '#a8a59d'), outlineWalls: false, parts: [
      { n: 1, c: [14.2, 2226.25], w: 5.5, d: 7.6, angle: 3.151, type: 'gable', ridgeDir: 3.151, eave: 2.76, ridge: 3.75, datum: 234.88 }] },
    add: [mtOverhead(.255, 2.5, 2.2, 'front', '#f4f4f1'), mtOverhead(.708, 2.4, 2.2, 'front', '#f4f4f1'),
      { ...mtLamp(.6, 'front'), y: 2.35 }],
  }],
]);

// Third Street west of Cherry, from the 1287 position (957356456 faces south).
mtSurvey('Third Street', [16.79, 2157.46], [
  // Pale yellow vinyl cottage under a tan shingle hip with a white-faced
  // front gable at the south-west and a lower east wing gabled to the east.
  // Full front porch under a hipped shed roof on white columns over red
  // brick piers, steps near the west end; a door with a fanlight between
  // sashes behind it; a side door in the east wall; a pair of sashes in the
  // wing's south wall and in its east gable (1287, 1482). The photo puts the
  // porch about 2 m further west than the outline; openings are placed
  // between the photographed corners.
  [957356456, [1287, 1482], {
    style: mtSiding('#e6dcab', '#a27f66', '#f4f2ea'),
    fit: { ...mtBase(.6, '#9c988f'), parts: [
      { n: 1, c: [-9.36, 2134.16], w: 11.3, d: 7.5, angle: .174, type: 'hip', ridgeDir: .174, eave: 4.35, ridge: 6.5, datum: 232.08 },
      { n: 1, c: [-11.98, 2137.14], w: 4.0, d: 3.6, angle: .174, type: 'gable', ridgeDir: .174, eave: 4.35, ridge: 6.0, datum: 232.08 },
      { n: 1, c: [-3.28, 2131.96], w: 3.7, d: 5.2, angle: 1.745, type: 'gable', ridgeDir: 1.745, eave: 4.3, ridge: 5.4, datum: 232.08 }] },
    add: [
      mtPorch(0, .56, 2.2, 'shed', 4, { hipped: true, colour: '#f4f2ea', postColour: '#f4f2ea', postWidth: .2,
        postBase: { colour: '#9a4637', material: 'brick', width: .42, height: .9, toGrade: true },
        deckColour: '#7c7a76', stepAt: .3, roofColour: '#a27f66' }),
      mtSash(.07, .55, null, .55, 1.6), { ...mtDoor(.2, '#f4f2ea', 1.6), h: 2.15 }, mtSash(.31, .8, null, .55, 1.6),
      mtSash(.5, .95, null, .55, 1.6),
      mtSash(.22, .8, null, .7, 1.45, 'right'), { ...mtDoor(.41, '#f4f2ea', 1.6, 'right'), h: 2.1 },
      mtSash(.786, 1.6, null, .7, 1.3), mtSash(.6, 1.3, null, .7, 1.3, 'right'), mtVent(.64, 3.55, 'right', .36, .45),
      mtDrain(.6), mtDrain(.995)],
  }],
]);

// Walnut Street at Third, from the 1482 position (777705875 faces west).
mtSurvey('Walnut Street', [-43.52, 2121.38], [
  // Grey-blue lap-sided cottage under a steep dark grey shingle hip with a
  // gable to the north and a narrow gabled wing to the west, on a low
  // block base. Tall narrow sashes (three in the north wall, one west), a
  // pair in the west gable; a small porch with a black rail and steps in the
  // corner south of the wing; a white flat-roofed lean-to with a boarded
  // window at the north-east corner; a brick chimney behind the ridge
  // (1482, 1287). Walls follow the photographed massing; the outline's
  // south-west corner holds the porch.
  [777705875, [1482, 1287], {
    style: mtSiding('#dfe7e7', '#45484d', '#f2f2ee'),
    fit: { ...mtBase(.4, '#8f8b84', 'block'), outlineWalls: false, useSimplifiedRoof: true, parts: [
      { n: 1, c: [-25.95, 2131.6], w: 11.6, d: 4.6, angle: 1.571, type: 'hip', ridgeDir: 1.571, eave: 3.45, ridge: 5.4, datum: 231.669 },
      { n: 1, c: [-25.6, 2130.6], w: 3.4, d: 2.6, angle: 1.571, type: 'gable', ridgeDir: 0, eave: 3.45, ridge: 4.95, datum: 231.669 },
      { n: 1, c: [-25.05, 2135.3], w: 9.9, d: 2.8, angle: 1.571, type: 'gable', ridgeDir: 1.571, eave: 3.45, ridge: 4.75, datum: 231.669 },
      { n: 1, c: [-24.05, 2139.75], w: 7.9, d: 6.1, angle: 1.571, type: 'hip', ridgeDir: 1.571, eave: 3.45, ridge: 5.0, datum: 231.669 },
      { n: 1, c: [-22.025, 2128.3], w: 3.65, d: 1.9, angle: 1.571, type: 'flat', eave: 3.0, ridge: 3.0, datum: 231.669, annex: true }] },
    add: [
      mtSash(.25, .8, null, .87, 1.35), { ...mtSash(.49, .95, null, .87, 1.25), panes: [2, 2] },
      mtPorch(.59, .765, 2.2, 'shed', 2, { face: 'front', railing: true, colour: '#3a3a3a', postColour: '#2a2a2a',
        balusterColour: '#222222', deckColour: '#4b4741', postWidth: .1, stepAt: .95, stepRails: true,
        stepRailColour: '#222222', roofRise: .3 }),
      { ...mtDoor(.66, '#f2f2ee', 1.5), h: 2.0 },
      ...[[.39, .7], [.568, .8], [.78, .8]].map(([u, w]) => mtSash(u, w, null, .87, 1.35, 'left')),
      mtCladding(.07, .1, 'wood', '#f2f2ee', 2.0, .9), mtDrain(.14), mtDrain(.42),
      mtStack([-27.5, 2135.0], 231.669, 5.5, '#8b4a3a')],
  }],
]);

// First Street west of Walnut, from the 1237 position (151086166 faces south).
mtSurvey('First Street', [-44.06, 2343.54], [
  // Pale blue vinyl ranch under a low grey shingle gable running east-west,
  // its east gable end to the camera. South wall: a glazed door and a
  // timber deck at the west end, a sash, a pair of lights and a gooseneck
  // lamp toward the south-east corner; one sash in the east gable (1237).
  // The photographed east end stands about 2.4 m inside the outline.
  [151086166, [1237], {
    style: mtSiding('#8ea6aa', '#5e6166', '#f4f4f0'),
    fit: { ...mtBase(.2, '#a5a39b'), outlineWalls: false, parts: [
      { n: 1, c: [-68.95, 2321.2], w: 10.9, d: 7.6, angle: -1.607, type: 'gable', ridgeDir: -1.607, eave: 2.75, ridge: 3.45, datum: 235.48 }] },
    add: [
      { ...mtDoor(.31, '#f4f4f0', .5), h: 2.0 },
      mtPorch(.12, .44, 2.6, 'none', 0, { railing: true, colour: '#8a6a4a', postColour: '#8a6a4a', balusterColour: '#8a6a4a',
        deckColour: '#80603f', stepAt: .2 }),
      mtSash(.532, .85, null, .9, 1.1), { ...mtSash(.84, 1.0, null, .88, 1.12), panes: [2, 1] }, { ...mtLamp(.937), y: 2.0 },
      { ...mtSash(.8, 1.0, null, .95, 1.15, 'right'), panes: [2, 1] }, mtDrain(.995)],
  }],
]);

// First Street at Calhoun, from the 1355 position (202676834 faces north).
mtSurvey('First Street', [246.73, 2330.23], [
  // White-painted concrete-block house under a silver ribbed metal roof:
  // a steep gable end to First Street with a lower wing gabled the same way
  // to the west, and a full-length
  // open porch on plain posts under a metal shed roof along the east wall.
  // Tall boarded openings in the north walls, a small boarded vent high in
  // the main gable; the porch wall has a sash, a half-glazed door and a
  // boarded window (1355). Triangulated from 1355 the whole house sits about
  // 2 m west of the outline (porch and wing ends alike), so it is kept to the
  // outline, whose east strip holds the porch.
  [202676834, [1355], {
    style: { ...mtMetalRoof('block', '#e8e8e3', '#b7babb', '#e8e8e3', .3) },
    fit: { ...mtBase(.15, '#b4b2aa'), outlineWalls: false, blankFaces: ['front'], parts: [
      { n: 1, c: [232.7, 2353.15], w: 9.7, d: 8.6, angle: .037, type: 'gable', ridgeDir: .037, eave: 3.25, ridge: 5.75, datum: 237.39 },
      // The wing's low gable dies into the main roof just above its west eave.
      { n: 1, c: [228.3, 2353.15], w: 9.7, d: 5.8, angle: .037, type: 'gable', ridgeDir: .037, eave: 3.2, ridge: 4.2, datum: 237.39 }] },
    add: [
      { kind: 'cladding', face: 'front', u0: .25, u1: .33, y0: .87, y1: 2.76, colour: '#dcdcd6', material: 'wood' },
      { kind: 'cladding', face: 'front', u0: .51, u1: .59, y0: .72, y1: 2.67, colour: '#dcdcd6', material: 'wood' },
      { kind: 'cladding', face: 'front', u0: .81, u1: .894, y0: .64, y1: 2.82, colour: '#dcdcd6', material: 'wood' },
      mtVent(.355, 4.15, 'front', .55, .7, '#dcdcd6'),
      mtPorch(.01, .99, 2.1, 'shed', 5, { face: 'left', postWidth: .12, colour: '#e6e4dc', postColour: '#d9d6cc',
        deckColour: '#9c9a94', roofColour: '#b7babb', roofRise: .45 }),
      mtSash(.21, .9, null, .9, 1.2, 'left'), { ...mtDoor(.475, '#eeeeea', 1.0, 'left'), h: 2.0 },
      { kind: 'cladding', face: 'left', u0: .72, u1: .825, y0: .9, y1: 2.1, colour: '#dcdcd6', material: 'wood' }],
  }],
]);

export const midTownPhotoIds = [...mtHomes.keys(), ...mtCovers.keys()];

export const midTownPass = {
  name: 'Mid-town homes (Walnut, Ann, Locust, 2nd, Church, Cherry, 1st, Bryan)',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const cover = mtCovers.get(b.id);
    if (cover) return mtCover(b, cover);
    const spec = mtHomes.get(b.id);
    if (!spec) return b;
    const fitted = mtApplyStreetFit(b, { amend: mtPlain, ...spec });
    // A few outlines are mapped with the wrong use (a garage kinded house, say).
    return spec.kind && fitted !== b ? { ...fitted, kind: spec.kind } : fitted;
  },
};
