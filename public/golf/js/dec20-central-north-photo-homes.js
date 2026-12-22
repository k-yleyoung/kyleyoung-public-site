// Central homes north of z 1695 (Webster, Calhoun, Jefferson, Easton,
// Woodward, Cherry and Mechanic Streets and the blocks between), fitted to
// Chillicothe Street References (December 20 pass; May-June 2026 views, with
// July 2023 views where they are the only close ones). The first listed view
// of each building is its principal photo, compared against a render from the
// same pano. Measured outlines, roof parts and fronts are kept; fit.parts
// (same datum as the scan) is used only where the photos plainly show a roof
// form the measured part does not. u runs from the viewer's left while facing
// each wall (left wall: from the back corner, right wall: from the front).
// Left unfitted on purpose: 986154332 (Calhoun, an empty treed lot in 4339 and
// 4348), 137978134 and 758376801 (behind trees in 4339, 4370 and 4374),
// 529726319 (hidden behind 893588418), 774799852 (only a corner under trees
// in 4466 and 4470), 108254123 (rear corner only, 4360 and 4363).
import { frontage as cnFrontage, applyStreetFit as cnApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, porch as kitPorch, door as kitDoor, sash as kitSash, lights, drain as kitDrain } from './photo-kit.js';

const { white: cnWhite, sash: cnSash, door: cnDoor, lamp: cnLamp, drain: cnDrain, porch: cnPorch,
  picture: cnPicture, cladding: cnClad, bed: cnBed, bush: cnBush } = cnFrontage;

const cnHouse = (wall, roof, trim = cnWhite, extra = {}) => ({ wall: 'siding', wallColour: wall, roofColour: roof, trim, ...extra });
const cnBase = (height, colour = '#9c988f', material = 'concrete', floor) =>
  ({ ...(floor ? { floor } : {}), foundation: { height, material, colour } });
const cnLights = (face, us, w = .85, y = .9, h = 1.25, shutters = null) => us.map(u => cnSash(u, w, shutters, y, h, face));
const cnGableLight = (u, w, y, h, face = 'front', shutters = null) => ({ ...cnSash(u, w, shutters, y, h, face), gable: true });
const cnVent = (u, y, face = 'front', w = .45, h = .45, colour = cnWhite) => ({ kind: 'gable-vent', face, u, y, w, h, colour });
const cnStack = (pos, datum, height, colour = '#8c4a3a', w = .6, d = .55) =>
  ({ kind: 'chimney', pos, datum, height, w, d, material: 'brick', colour, capColour: '#8f8b84' });
const cnOverhead = (u, w, h, face = 'front', colour = '#efefea', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.round(h / .55)], ...options });
const cnPart = (type, c, w, d, angle, datum, eave, ridge, ridgeDir = angle, extra = {}) =>
  ({ n: 1, c, w, d, angle, datum, eave, ridge, ridgeDir, type, continuous: true, ...extra });
const cnPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const cnWalk = (path, w = 1.0, material = 'concrete') => cnPave(path, path.map(() => w), material);
const cnDrive = (path, width, material = 'concrete') => cnPave(path, path.map(() => width), material);

const cnHomes = new Map();
function cnSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (cnHomes.has(id)) throw new Error('dec20 central-north: ' + id + ' listed twice');
    cnHomes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// ------------------------------------------------------------ Calhoun Street

// South side between Jefferson and Easton, from the 4342-4345 position (u = 0 at the east end).
cnSurvey('Calhoun Street', [684.65, 1546.32], [
  // Medium-blue lap-sided gable-front-and-wing cottage under dark grey
  // shingles: the steep front gable on the east half has a louvred vent and a
  // triple window (wide sash between narrow lights) with cream shutters; the
  // west half is a porch recessed under the hipped wing, hung with grey
  // tarps between white columns, concrete steps at its east end and a dark
  // plank skirt (4343, 4345, 4342).
  [39199845, [4343, 4345, 4342, 4328], {
    style: { ...cnHouse('#5a6f94', '#4a4946', '#e9e6dc'), porch: 'full' },
    fit: { ...cnBase(.55, '#8f8b84', 'block'), outlineWalls: false, parts: [
      cnPart('gable', [696.45, 1572.2], 17.8, 4.3, 3.125, 238.397, 3.3, 6.0),
      cnPart('hip', [692.05, 1572.25], 17.8, 4.6, 3.125, 238.397, 3.3, 5.4)] },
    add: [{ ...cnSash(.24, 1.9, '#d9cfb0', .75, 1.5), layout: 'triple-vertical' }, cnVent(.24, 4.85, 'front', .5, .4),
      { kind: 'porch', face: 'front', roof: 'main', u0: .5, u1: 1, depth: 2.3, columns: 3, surveyedSupports: true,
        postWidth: .24, colour: '#f1efe8', postColour: '#f1efe8', deckColour: '#5f4f42', skirtColour: '#5d4a3b',
        enclosed: true, wallColour: '#9a9a96', stepAt: .12 },
      cnDoor(.72, '#e9e6dc', .5), cnDrain(.01), cnDrain(.49),
      ...cnLights('left', [.25, .6], .8, .9, 1.3), ...cnLights('right', [.3, .55, .8], .8, .9, 1.3)],
    driveway: cnDrive([[687.4, 1581.0], [687.4, 1570], [687.4, 1557.2]], 3.0, 'gravel'),
  }],
  // Tan vinyl house under a near-black shingle gable running east-west; the
  // north slope carries on over a porch along the street wall on dark
  // stained posts with a stained baluster rail, lattice skirt and wood steps
  // at the east end. A sash with black shutters either side of the white
  // storm door, a shuttered sash at the west end and in each gable (4342,
  // 4328, 4331).
  [965570536, [4342, 4328, 4331, 4343], {
    style: { ...cnHouse('#e2dcc4', '#716c65', '#ece8da'), porch: 'full' },
    fit: { ...cnBase(.6, '#8d877c', 'block'), outlineWalls: false },
    add: [{ kind: 'porch', face: 'front', roof: 'main', u0: 0, u1: 1, depth: 2.4, columns: 4, surveyedSupports: true,
        postWidth: .14, colour: '#5c4a3b', postColour: '#5c4a3b', balusterColour: '#4a3b30', deckColour: '#6b5847',
        railing: [.08, .78], skirt: 'lattice', skirtColour: '#4f4034', stepAt: .04, stepRails: true, stepRailColour: '#4a3b30' },
      cnSash(.2, .85, '#222222', .9, 1.3), cnDoor(.4, '#efefe9', .5), cnSash(.58, .85, '#222222', .9, 1.3),
      cnSash(.86, .85, '#222222', .9, 1.3),
      cnSash(.5, .85, '#2e2e2e', .9, 1.3, 'left'), cnVent(.5, 4.6, 'left', .4, .35),
      cnSash(.35, .85, '#222222', .9, 1.3, 'right'), cnSash(.75, .85, null, .9, 1.3, 'right'), cnVent(.55, 4.6, 'right', .4, .35),
      cnDrain(.02, 'left'), cnDrain(.98, 'right')],
  }],
  // Navy-blue sided two-car garage, gable to Calhoun with white trim and two
  // cream panelled doors, at the end of the gravel drive west of the blue
  // cottage (4345, 4342; mapped as a house).
  [740277605, [4345, 4342, 4343], {
    kind: 'garage',
    style: cnHouse('#2f4572', '#4d4c49', '#ecebe5', { form: 'ranch', storeys: 1 }),
    fit: { ...cnBase(.12, '#a7a39a'), blankFaces: ['back'] },
    add: [cnOverhead(.27, 2.6, 2.15, 'front', '#d8cba6'), cnOverhead(.73, 2.6, 2.15, 'front', '#d8cba6'),
      cnVent(.5, 2.7, 'front', .35, .25), cnDrain(.01), cnDrain(.99)],
  }],
]);

// South side west of Jefferson, from the 4328-4331 position (u = 0 at the east end).
cnSurvey('Calhoun Street', [738.56, 1546.57], [
  // White vinyl cottage: a front-gable wing to Calhoun with a vent and a
  // pair of sashes between black shutters; a small gabled vestibule with a
  // glazed white door on a stoop with black iron rails in the notch west of
  // it; a long rear block gabled east-west with awnings over its west
  // windows (4329, 4331, 4342).
  [918580363, [4329, 4331, 4328, 4342], {
    style: cnHouse('#eeeeea', '#3f3e3c', '#f4f4f0'),
    fit: { ...cnBase(.45, '#9b968c', 'block'), parts: [
      cnPart('gable', [731.9, 1569.4], 13.7, 8.9, .049, 239.812, 3.0, 6.3, 1.62),
      cnPart('gable', [734.35, 1566.0], 7.0, 4.75, .049, 239.812, 3.0, 5.7, .049)] },
    add: [{ ...cnSash(.25, 1.55, '#1f1f21', .95, 1.3), panes: [2, 2] }, cnVent(.25, 4.6, 'front', .35, .25),
      cnPorch(.56, .8, 1.5, 'gable', 2, { postWidth: .12, roofRise: .7, gableSiding: true, colour: '#f4f4f0',
        railing: true, balusterColour: '#1d1d1d', railPattern: 'open', deckColour: '#9d9a93', stepAt: .5,
        stepRails: true, stepRailColour: '#1d1d1d', roofColour: '#3f3e3c' }),
      cnDoor(.68, '#f4f4f0', .9), cnSash(.92, .75, null, .95, 1.25),
      ...cnLights('right', [.62, .82], .85, .95, 1.2).map(w => ({ ...w, awning: { colour: '#e8e8e2' } })),
      ...cnLights('left', [.3, .7], .85, .95, 1.25), cnDrain(.01), cnDrain(.5)],
  }],
]);

// North side between Easton and Jefferson, from the 4337/4344 position (u = 0 at the west end).
cnSurvey('Calhoun Street', [684.65, 1546.32], [
  // Grey vinyl two-storey upright-and-wing: the front gable on the west half
  // with an octagonal attic light over a gabled entry porch (sided half
  // walls, white posts, glazed door); triple sashes up and down in the wing,
  // which is gabled to the east; a one-storey sun porch with a band of
  // screens and a white lattice skirt at the east end; a white one-storey
  // rear wing; grey shingles and a chimney on the wing ridge (4337, 4346).
  [397882272, [4337, 4346, 4338, 4341], {
    style: cnHouse('#a9adb1', '#6a6c6d', '#f2f2ee', { form: 'two-storey', storeys: 2 }),
    fit: { ...cnBase(.55, '#9a978f'), outlineWalls: false, useSimplifiedRoof: true, parts: [
      cnPart('gable', [668.6, 1522.05], 11.1, 4.9, .027, 238.441, 5.7, 8.4),
      cnPart('gable', [673.85, 1521.4], 9.6, 5.7, .027, 238.441, 5.7, 7.6, 1.598),
      cnPart('hip', [678.05, 1524.7], 6.0, 2.75, .027, 238.441, 2.9, 3.9),
      cnPart('hip', [671.6, 1514.0], 5.0, 10.4, .027, 238.441, 3.0, 4.6)] },
    add: [{ kind: 'window', style: 'round-louvre', u: .185, w: .62, h: .62, y: 6.45, face: 'front', gable: true },
      cnPorch(0, .37, 1.4, 'gable', 2, { postWidth: .16, roofRise: 1.1, gableSiding: true, colour: '#f2f2ee',
        solidRail: true, railing: [0, .3], deckColour: '#9a978f', stepAt: .5, skirt: 'lattice', skirtColour: '#f2f2ee',
        roofColour: '#6a6c6d' }),
      cnDoor(.2, '#f4f4f0', .45), cnSash(.09, .5, null, 1.0, 1.5), cnSash(.29, .35, null, 1.0, 1.6),
      { ...cnSash(.58, 1.9, null, .95, 1.4), layout: 'triple-vertical' }, { ...cnSash(.58, 1.9, null, 3.65, 1.2), layout: 'triple-vertical' },
      { ...cnSash(.89, 1.95, null, 1.0, 1.15), panes: [3, 1] },
      cnDrain(.37), cnDrain(.79),
      { ...cnSash(.5, 1.9, null, 1.0, 1.15, 'right'), panes: [4, 1] },
      cnSash(.85, .7, null, 3.7, 1.25, 'left'), cnSash(.45, .7, null, 3.7, 1.25, 'left'),
      ...cnLights('left', [.12, .22, .35, .5], .55, 1.2, 1.0),
      { kind: 'chimney', pos: [674.2, 1521.4], datum: 238.441, height: 8.4, w: .55, d: .5, material: 'brick', colour: '#6d4a3e', capColour: '#8f8b84' }],
    planting: [cnBush(.45, .6, .6, '#4d6a32', .6), cnBush(.55, .5, .7, '#4d6a32', .6), cnBush(.7, .6, .6, '#4d6a32', .6)],
    driveway: cnDrive([[681.5, 1546.0], [681.5, 1530], [683.5, 1505]], 3.0, 'asphalt'),
  }],
  // Tan-grey rock-faced concrete-block foursquare under a grey shingle hip:
  // a broad sided front gable with an attic light, two upper sashes, a
  // full-width hipped porch on square white columns over block piers that
  // wraps past the east corner, a sash either side of the door and sashes up
  // and down the west wall (4344, 4337, 4335).
  [557988769, [4344, 4337, 4335], {
    style: { ...cnHouse('#a59b8b', '#6c6b68', '#f1efe8', { form: 'two-storey', storeys: 2 }), wall: 'stone',
      wall2: { where: 'gables', material: 'siding', colour: '#c9c1b0' } },
    fit: { ...cnBase(.6, '#8f877a', 'stone'), outlineWalls: false, parts: sections(1.5682, 239.18, [694.13, 1523.9, 10.79, 13.26, 6.12, 9.86, 'hip', 'd'], [693.73, 1520.99, 11.59, 7.5, 6.12, 8.72], [693.72, 1515.26, 11.59, 4.03, 6.12, 7.52]) },
    add: [cnPorch(0, 1, 2.6, 'shed', 3, { hipped: true, postWidth: .28, colour: '#f1efe8', postColour: '#f1efe8',
        roofColour: '#6c6b68', deckColour: '#8d877d', stepAt: .55, roofRise: .5,
        postBase: { colour: '#9a9080', material: 'stone', width: .5, height: .9, toGrade: true } }),
      cnPorch(0, .32, 1.5, 'shed', 1, { face: 'right', postWidth: .28, colour: '#f1efe8', postColour: '#f1efe8',
        roofColour: '#6c6b68', deckColour: '#8d877d', roofRise: .4,
        postBase: { colour: '#9a9080', material: 'stone', width: .5, height: .9, toGrade: true } }),
      cnSash(.2, .85, null, 1.0, 1.5), cnDoor(.55, '#5d4b3e', .9), cnSash(.8, .85, null, 1.0, 1.5),
      cnSash(.3, .85, null, 3.75, 1.35), cnSash(.75, .8, null, 3.75, 1.35),
      { kind: 'dormer', face: 'front', pos: [692.4, 1526.6], style: 'gable', w: 3.6, wallHeight: .6, windowPanes: [2, 1] },
      ...cnLights('left', [.4, .62, .85], .75, 1.0, 1.4), ...cnLights('left', [.42, .62, .82], .75, 3.75, 1.3),
      cnDrain(.01), cnDrain(.99)],
    planting: [cnBush(.12, 1.8, 1.6, '#3f5f2c', 1.2), cnBush(.4, 2.2, .9, '#4b6a31', 3.2), cnBush(.75, 2.0, .9, '#4b6a31', 3.2)],
  }],
]);

// North side, Easton to Jefferson, from the 4346 position (u = 0 at the west end).
cnSurvey('Calhoun Street', [654.31, 1546.58], [
  // Ranch with pale grey-lilac vinyl over a buff ashlar-stone wainscot under a
  // low brown shingle gable: a small and a double sash with black shutters
  // on the sided west half; the white storm door, then the stone runs to the
  // eave around a wide window with black shutters; concrete steps and a
  // metal flue near the east end (4346, 4349).
  [667335402, [4346, 4349, 4341], {
    style: cnHouse('#c8c6cb', '#7a5a4d', '#ecebe6'),
    fit: cnBase(.3, '#a2927a', 'stone'),
    add: [cnClad(0, .56, 'stone', '#b9a688', .95), cnClad(.56, 1, 'stone', '#b9a688', 2.6),
      cnSash(.09, .75, '#1d1d1f', 1.0, 1.0), { ...cnSash(.36, 1.35, '#1d1d1f', .95, 1.1), panes: [2, 1] },
      cnDoor(.6, '#f1f0ec', .45), { ...cnSash(.82, 1.6, '#1d1d1f', .85, 1.2), panes: [2, 1] },
      { kind: 'chimney', pos: [652.3, 1527.6], datum: 237.51, height: 5.2, w: .22, d: .22, material: 'metal', colour: '#b8b8b4', capColour: '#9b9b97' },
      cnDrain(.01), cnDrain(.99), ...cnLights('left', [.35, .7], .8, 1.0, 1.0), ...cnLights('right', [.3, .7], .8, 1.0, 1.0)],
    planting: [cnBush(.99, 2.2, 1.4, '#3d5a2c', 1.2, 'right')],
  }],
]);

// Behind the Calhoun houses: two garages seen from Calhoun.
cnSurvey('Calhoun Street', [738.56, 1546.57], [
  // Cream ribbed-steel garage under a low white metal gable, its north gable
  // end to Calhoun with a white man door with a diamond light; seen over a
  // chain-link fence between the houses (4329, 4331).
  [663468651, [4329, 4331, 4328], {
    style: { ...cnHouse('#d9cfb1', '#e6e4dd', '#ecebe5', { form: 'ranch', storeys: 1 }), wall: 'metal',
      roofMaterial: 'metal', metalPanelWidth: .9 },
    fit: { ...cnBase(.12, '#b3afa6'), blankFaces: ['back'] },
    add: [{ ...cnDoor(.62, '#f1f0ec', .9), plain: true }, cnDrain(.01), cnDrain(.99)],
  }],
]);
cnSurvey('Calhoun Street', [654.31, 1546.58], [
  // Off-white vinyl two-car garage west of the grey upright-and-wing, gable
  // to Calhoun with two white doors at the end of its drive (4346); a door
  // and a sash in its north wall (2454). Mapped as a house.
  [130568217, [4346, 2454], {
    kind: 'garage',
    style: cnHouse('#e2e4e2', '#8d8e8d', '#f4f4f0', { form: 'ranch', storeys: 1 }),
    fit: cnBase(.12, '#b3afa6'),
    add: [cnOverhead(.27, 2.7, 2.15, 'front', '#f2f2ee'), cnOverhead(.73, 2.7, 2.15, 'front', '#f2f2ee'),
      { ...cnDoor(.35, '#f2f2ee', .9, 'back'), plain: true }, cnSash(.7, .8, null, 1.0, 1.0, 'back'), cnDrain(.01), cnDrain(.99)],
    driveway: cnDrive([[663.2, 1546.0], [663.2, 1525], [663.2, 1511.5]], 5.5, 'asphalt'),
  }],
]);
cnSurvey('Mechanic Street', [679.07, 1458.96], [
  // White vinyl two-car garage at the head of the asphalt drive from
  // Calhoun, gabled north-south: two white panelled doors in the south gable
  // end (4337, 4344), a sash in the north gable end (2454).
  [333643191, [4337, 2454, 4344], {
    kind: 'garage',
    style: cnHouse('#eeeeea', '#77797b', '#f4f4f0', { form: 'ranch', storeys: 1 }),
    fit: cnBase(.12, '#b3afa6'),
    add: [cnOverhead(.27, 2.6, 2.1, 'back', '#f2f2ee'), cnOverhead(.73, 2.6, 2.1, 'back', '#f2f2ee'), cnSash(.55, .75, null, 1.0, 1.0), cnDrain(.01, 'back'), cnDrain(.99, 'back')],
  }],
]);

// North side west of Jefferson, from the 4333 position (u = 0 at the west end).
cnSurvey('Calhoun Street', [708.11, 1546.56], [
  // White vinyl two-storey under a dark grey shingle hip with a short ridge:
  // two sashes up and down the street wall, a shed porch on square posts at
  // the east end before the door, a small enclosed back entry on the west
  // side and a row of clipped yews along the front (4333, 4344, 4335).
  [1015669299, [4333, 4344, 4335], {
    style: cnHouse('#eeefeb', '#4e4f51', '#f4f4f0', { form: 'two-storey', storeys: 2 }),
    fit: { ...cnBase(.6, '#a19e96'), parts: sections(1.5682, 240.1, [719.29, 1520.82, 9.2, 14.2, 5.9, 8.8, 'hip', 'd', { stepWalls: true }], [719.31, 1529.07, 9.2, 2.7, 2.9, 3.5, 'shed', 'w', { eaves: [3.6, 2.9] }]), wallEaves: 'split', roofOutline: [[714.67, 1513.63], [723.87, 1513.61], [723.91, 1530.41], [714.71, 1530.43]] },
    add: [kitPorch(.535, 1, 2.5, 'main', 2, { surveyedSupports: true, eave: 2.8, datum: 240.1, colour: '#f1f1ec', postWidth: .16, deckColour: '#9c9991', stepAt: .5 }), kitDoor(.68, '#efefea', .5), kitSash(.86, .85, null, 1, 1.35), kitSash(.25, .85, null, 1, 1.35), kitSash(.38, .85, null, 1, 1.35), { ...kitSash(.35, .95, null, 3.75, 1.45), wallAt: [718.01, 1527.93] }, { ...kitSash(.67, .95, null, 3.75, 1.45), wallAt: [720.81, 1527.72] }, ...lights('left', [.2, .45, .7, .92], .75, 1.0, 1.3), ...lights('left', [.2, .5, .75], .75, 3.7, 1.3), ...lights('right', [.35, .75], .75, 1.0, 1.3), ...lights('right', [.3, .7], .75, 3.7, 1.3), kitDrain(.99)],
    planting: [cnBush(.32, 1.4, .9, '#2f4a25', .8), cnBush(.44, 1.4, .9, '#2f4a25', .8), cnBush(.56, 1.4, .9, '#2f4a25', .8),
      cnBush(.82, 1.6, 1.6, '#2f4a25', 3.0)],
    outline: [[714.87, 1513.83], [723.67, 1513.81], [723.71, 1527.71], [719.61, 1527.72], [719.61, 1530.22], [714.91, 1530.23]],
  }],
]);

// North side, Trenton to Easton, from the 4433-4438 position (u = 0 at the west end).
cnSurvey('Calhoun Street', [533.1, 1547.77], [
  // Red-brick cottage under a pale grey shingle hip: a pedimented entry
  // portico on square white posts with white balustered sides before the
  // white storm door, a double sash with grids east of it; the west half is
  // behind a tree (4433, 4436). The scanned outline is turned to the street.
  [1052808090, [4433, 4436], {
    style: { ...cnHouse('#9c6450', '#b4b5b3', '#f1f0ea'), wall: 'brick', roof: 'hip' },
    fit: { ...cnBase(.45, '#8a8178'), parts: sections(1.5672, 237.5, [541.34, 1524.12, 12.7, 6.9, 3.1, 5.1, 'hip'], [542.42, 1517.42, 8.5, 13.5, 3.1, 5.1, 'hip', 'd']) },
    add: [cnPorch(.46, .7, 1.6, 'gable', 2, { postWidth: .18, roofRise: .9, gableSiding: true, gableFill: true, colour: '#f1f0ea',
        gableColour: '#f1f0ea', gableMaterial: 'siding',
        railing: true, balusterColour: '#f1f0ea', deckColour: '#a3a099', stepAt: .5, roofColour: '#a6a7a4' }),
      cnDoor(.575, '#f1f0ea', .45), { ...cnSash(.82, 1.4, null, .9, 1.25), panes: [2, 2] },
      { ...cnSash(.3, 1.35, null, .9, 1.25), panes: [2, 2] }, cnDrain(.99)],
    outline: [[538.35, 1510.88], [546.35, 1510.85], [546.38, 1520.95], [547.38, 1520.95], [547.41, 1527.25], [535.31, 1527.29], [535.28, 1520.99], [538.38, 1520.98]],
  }],
  // White painted two-storey prairie box under a near-flat hip with deep
  // eaves; a red-brick chimney up the street wall between paired upper
  // sashes; a one-storey sun porch across the front under a street-facing
  // gable with exposed rafter tails, white half walls and screens; sashes
  // up and down the west wall over a block base (4436, 4433, 4438).
  [893588418, [4436, 4433, 4438], {
    style: cnHouse('#f0f0ec', '#77797a', '#f4f4f0', { form: 'two-storey', storeys: 2 }),
    fit: { ...cnBase(.5, '#a19d93', 'block'), outlineWalls: false, parts: [
      cnPart('hip', [560.93, 1523.5], 9.0, 9.55, .041, 236.583, 5.6, 6.7),
      cnPart('gable', [560.83, 1529.6], 2.7, 9.3, .041, 236.583, 2.85, 4.3, .041)] },
    add: [{ ...cnSash(.3, 1.4, null, 3.8, 1.2), panes: [2, 2], wallAt: [559.0, 1528.0] },
      { ...cnSash(.86, 1.3, null, 3.8, 1.2), panes: [2, 2], wallAt: [564.4, 1528.05] },
      { kind: 'chimney', pos: [562.9, 1528.15], datum: 236.583, height: 7.4, w: .7, d: .45, material: 'brick', colour: '#9a3f33', capColour: '#8f8b84' },
      cnClad(.03, .97, 'wood', '#f2f2ee', .95, -.08),
      { ...cnSash(.33, 3.4, null, .95, 1.3), panes: [4, 1] }, cnDoor(.62, '#efefea', .5), { ...cnSash(.82, 1.4, null, .95, 1.3), panes: [2, 1] },
      ...cnLights('left', [.15, .38, .62], .6, 1.0, 1.25), cnSash(.86, .6, null, 1.0, 1.35, 'left'),
      cnSash(.2, .6, null, 3.8, .8, 'left'), cnSash(.6, .7, null, 3.8, 1.1, 'left'), cnDrain(.01), cnDrain(.99)],
  }],
]);

// The north-west corner of Calhoun and Easton, from the 4351/4353 position.
cnSurvey('Calhoun Street', [593.31, 1546.1], [
  // Cream vinyl bungalow, gable ends to Calhoun under grey shingles: an
  // enclosed porch across the Calhoun gable under its own gable with flared
  // eaves, an arched screened opening, the white door with steps down to
  // the corner and a band of windows; a gabled dormer with a pair on the
  // Easton slope (4353, 4351). Faces: front is Easton, left is Calhoun.
  [19632499, [4353, 4351], {
    style: cnHouse('#ebe5cf', '#77797b', '#f4f2ea'),
    fit: { ...cnBase(.6, '#9f9a90', 'block'), outlineWalls: false, parts: [
      cnPart('gable', [577.4, 1524.6], 10.9, 8.5, -.027, 236.55, 3.99, 6.61),
      cnPart('gable', [578.55, 1530.55], 2.6, 6.6, -.027, 236.55, 2.9, 4.7)] },
    add: [{ ...cnSash(.63, 1.3, null, .8, 1.5, 'left'), style: 'arched', archRise: .5 },
      cnDoor(.4, '#f4f2ea', .5, 'left'), { ...cnSash(.86, 1.2, null, .9, 1.2, 'left'), panes: [2, 1] },
      cnGableLight(.22, .7, 3.4, .9, 'left'),
      { kind: 'dormer', face: 'front', pos: [579.8, 1522.4], style: 'gable', w: 2.0, wallHeight: 1.1, windowPanes: [2, 2] },
      ...cnLights('front', [.25, .55, .8], .8, 1.0, 1.25), ...cnLights('right', [.3, .7], .8, 1.0, 1.25),
      cnDrain(.01), cnDrain(.99)],
    planting: [cnBush(.5, 1.2, .8, '#4a6a30', 1.4, 'left'), cnBush(.2, 1.0, .7, '#4a6a30', 1.0, 'left')],
    entryWalk: cnWalk([[576.3, 1534.6], [577.0, 1538.0], [578.0, 1541.0]]),
  }],
]);

// South side, Trenton to Easton, from the 4433-4439 and 4442 positions (u = 0 at the east end).
cnSurvey('Calhoun Street', [563.63, 1548.37], [
  // Butter-yellow vinyl ranch under a low grey front gable, a brown
  // variegated-brick wainscot: the attached garage's white door at the east
  // end, a sash with black shutters, a small gable on a white post over the
  // white door with a fan light, a dark sash beyond; a concrete patio across
  // the front (4442, 4439).
  [920797393, [4442, 4439], {
    style: cnHouse('#e9dc9c', '#6f7070', '#f4f2ea'),
    fit: cnBase(.2, '#9b968c'),
    add: [cnClad(.25, 1, 'variegated-brick', '#6e5547', 1.0), cnOverhead(.12, 2.6, 2.1, 'front', '#f1f0ea'),
      cnSash(.36, 1.0, '#1f1f20', 1.0, 1.0), cnPorch(.42, .6, 1.8, 'gable', 1, { postWidth: .14, roofRise: .55,
        gableSiding: true, colour: '#f4f2ea', concreteColour: '#a8a49b', postAt: .05 }),
      { ...cnDoor(.5, '#f4f2ea', 1.6), style: 'arched' }, cnSash(.62, .9, null, 1.0, 1.1),
      cnPorch(.25, .75, 2.4, 'none', 0, { concreteColour: '#a8a49b' }),
      ...cnLights('right', [.3, .7], .8, 1.0, 1.1), cnDrain(.01), cnDrain(.99)],
    driveway: cnDrive([[568.0, 1562.4], [568.0, 1555], [568.0, 1549.6]], 3.4),
  }],
  // Khaki vinyl bungalow under brown shingles: a front gable on the east
  // half with a shallow square bay (picture window between narrow lights)
  // and a vent; a porch on the west half on white posts over stuccoed
  // piers with white balusters, the door and a sash behind; a hipped main
  // roof behind and a white-painted rear wing (4439, 4442, 4435).
  [908614292, [4439, 4442, 4435], {
    style: cnHouse('#bfb595', '#7d6c5c', '#f2f0e8'),
    fit: { ...cnBase(.6, '#a29d92', 'block'), parts: [
      cnPart('gable', [549.1, 1568.0], 11.2, 4.0, .02, 236.2, 3.0, 5.7),
      cnPart('hip', [548.85, 1575.0], 12.6, 11.5, .02, 236.2, 3.0, 5.4),
      cnPart('hip', [545.1, 1565.6], 6.4, 4.0, .02, 236.2, 3.0, 4.6)] },
    add: [{ kind: 'window', style: 'bay', u: .475, w: 2.2, y: .7, h: 1.5, face: 'front' }, cnVent(.475, 4.3, 'front', .35, .3),
      cnPorch(.66, 1, 2.2, 'shed', 3, { postWidth: .16, colour: '#f2f0e8', railing: [0, .75], balusterColour: '#f2f0e8',
        roofColour: '#7d6c5c', deckColour: '#9d9890', stepAt: .88, roofRise: .3,
        postBase: { colour: '#e6e2d6', material: 'stucco', width: .45, height: .9, toGrade: true } }),
      cnDoor(.8, '#4a3b31', .5), cnSash(.93, .7, null, .95, 1.3),
      ...cnLights('left', [.2, .45, .7], .8, .95, 1.25), ...cnLights('right', [.35, .6, .85], .8, .95, 1.25),
      cnSash(.15, .8, null, .95, 1.25), cnDrain(.31), cnDrain(.99)],
    planting: [cnBush(.75, .8, .6, '#4b6a31', 2.6)],
  }],
]);

cnSurvey('Calhoun Street', [533.1, 1547.77], [
  // Pale mint-grey lap-sided cottage under grey shingles: the front gable on
  // the west part with a tall triple window and a vent; a low enclosed porch
  // on the east part with a screened window, sided half wall and a white
  // storm door; concrete steps to the walk (4435, 4434, 4439).
  [770922850, [4435, 4434, 4439], {
    style: cnHouse('#c4d5cd', '#7d7f7e', '#f0f0ea'),
    fit: { ...cnBase(.4, '#99958c', 'block'), outlineWalls: false, parts: [
      cnPart('gable', [524.4, 1573.35], 13.1, 8.0, .024, 236.16, 3.2, 6.0),
      cnPart('hip', [530.1, 1569.5], 4.8, 3.8, .024, 236.16, 2.6, 3.3)] },
    add: [{ ...cnSash(.12, 1.5, null, .85, 1.25), panes: [2, 1] }, cnDoor(.24, '#f0f0ea', .5),
      cnClad(0, .33, 'siding', '#e4e7e2', .85, -.08),
      { ...cnSash(.56, 1.6, null, .75, 1.6), layout: 'triple-vertical' }, cnVent(.64, 4.7, 'front', .45, .3),
      ...cnLights('right', [.3, .6, .85], .8, .9, 1.3), ...cnLights('left', [.3, .6], .8, .9, 1.3), cnDrain(.32), cnDrain(.99)],
    entryWalk: cnWalk([[529.4, 1567.0], [529.4, 1558], [529.4, 1549.4]]),
  }],
  // Periwinkle-grey vinyl two-storey under a grey hip with a hipped dormer
  // and a brick chimney: down the east wall sashes up and down, a plain
  // white side door and a small square light; a hipped porch across the
  // north front on square posts with a wood rail and steps (4434, 4435).
  [503690937, [4434, 4435, 4430], {
    style: cnHouse('#a2a8ba', '#6e6f71', '#f2f2ee', { form: 'two-storey', storeys: 2 }),
    fit: { ...cnBase(.6, '#a09b90', 'block'), parts: [
      cnPart('hip', [507, 1570], 15.8, 7.8, 3.132, 235.926, 5.6, 7.9, 3.132)] },
    add: [cnPorch(0, 1, 2.2, 'shed', 3, { hipped: true, postWidth: .16, colour: '#f2f2ee', railing: true,
        balusterColour: '#8a6d52', deckColour: '#8a6d52', stepAt: .4, stepRails: true, stepRailColour: '#8a6d52',
        roofColour: '#6e6f71', roofRise: .45 }),
      cnDoor(.4, '#f2f2ee', .5), cnSash(.75, .8, null, 1.0, 1.35), cnSash(.3, .8, null, 3.7, 1.3), cnSash(.72, .8, null, 3.7, 1.3),
      { kind: 'dormer', face: 'front', pos: [507.0, 1564.6], style: 'hip', w: 2.2, wallHeight: .9, windowPanes: [2, 1] },
      { kind: 'chimney', pos: [508.6, 1573.6], datum: 235.926, height: 8.7, w: .6, d: .5, material: 'brick', colour: '#8a4a3a', capColour: '#8f8b84' },
      ...cnLights('left', [.13, .32], .8, 1.0, 1.35), { ...cnDoor(.52, '#f4f4f0', .9, 'left'), plain: true },
      cnSash(.83, .5, null, 1.1, .6, 'left'), ...cnLights('left', [.1, .31, .55, .8], .8, 3.7, 1.3),
      ...cnLights('right', [.3, .7], .8, 1.0, 1.35), ...cnLights('right', [.3, .7], .8, 3.7, 1.3), cnDrain(.01), cnDrain(.99)],
  }],
]);

// ------------------------------------------------------------ Webster Street

// North side, Trenton to Easton, from the 4473-4480 positions (u = 0 at the west end).
cnSurvey('Webster Street', [535.04, 1642.16], [
  // Grey lap-sided two-storey Victorian under a green standing-seam hip on a
  // rock-faced stone base: a wraparound porch under a green metal hip on
  // round white columns over red-brick piers, a white panelled rail, a white
  // lattice skirt and wide concrete steps with cheek walls and a black
  // handrail; the two-storey square front bay is drawn flush, its pair of
  // sashes above the porch roof (4474, 4480, 4477).
  [1061116140, [4474, 4480, 4477, 4473], {
    style: { ...cnHouse('#8e959c', '#3f6a55', '#f2f2ee', { form: 'two-storey', storeys: 2 }), roofMaterial: 'metal', metalPanelWidth: .42 },
    fit: { ...cnBase(.95, '#9a8c76', 'stone'), parts: sections(1.5702, 235.43, [548.75, 1613.78, 6.7, 18.2, 5.8, 8.2, 'hip', 'd'], [549.76, 1617.48, 6.9, 5.2, 5.8, 8.1], [544.35, 1616.38, 6.9, 7.4, 5.8, 8.1]) },
    add: [cnPorch(.36, .915, 2.8, 'shed', 3, { hipped: true, postWidth: .26, postShape: 'round', colour: '#f2f2ee',
        postColour: '#f2f2ee', roofColour: '#3f6a55', railing: true, balusterColour: '#f2f2ee', skirt: 'lattice',
        skirtColour: '#f2f2ee', deckColour: '#8d8a84', stepAt: .2, stepRails: true, stepRailColour: '#1d1d1d', roofRise: .5,
        postBase: { colour: '#8c3f33', material: 'brick', width: .5, height: 1.0, toGrade: true } }),
      cnPorch(.01, .36, 5.6, 'shed', 2, { hipped: true, postWidth: .26, postShape: 'round', colour: '#f2f2ee',
        postColour: '#f2f2ee', roofColour: '#3f6a55', railing: true, railPattern: 'open', balusterColour: '#f2f2ee',
        skirt: 'lattice', skirtColour: '#f2f2ee', deckColour: '#8d8a84', roofRise: .5,
        postBase: { colour: '#8c3f33', material: 'brick', width: .5, height: 1.0, toGrade: true } }),
      cnDoor(.24, '#3d3a37', .5), cnSash(.42, .8, null, .9, 1.7), { ...cnSash(.62, 1.5, null, .9, 1.6), panes: [2, 1] },
      cnSash(.12, .75, null, 3.8, 1.45), { kind: 'window', style: 'bay', u: .7, w: 2.8, y: 3.75, h: 1.6, face: 'front' }, cnSash(.46, .75, null, 3.8, 1.45),
      cnSash(.5, .75, null, .9, 1.6, 'left'), ...cnLights('left', [.5, .8], .75, 3.8, 1.45),
      ...cnLights('right', [.3, .6], .75, .9, 1.6), ...cnLights('right', [.1, .3, .65], .75, 3.8, 1.45),
      cnDrain(.01), cnDrain(.99)],
    outline: [[545.5, 1604.68], [552.0, 1604.68], [552.0, 1614.98], [553.1, 1614.98], [553.11, 1619.98], [552.01, 1619.98], [552.01, 1622.78], [545.51, 1622.78], [545.51, 1619.98], [541.01, 1619.98], [541.0, 1612.78], [545.5, 1612.78]],
  }],
  // White vinyl two-storey under a red standing-seam roof: a front gable on
  // the west half with a vent and a pair of sashes between burgundy
  // shutters, a hip over the east half; a full-width porch under red metal
  // on square white posts with white balusters, a red-painted skirt and
  // wood steps with rails at the east end, the white door with an oval
  // light; every sash has burgundy shutters; a tall brick chimney up the
  // west wall (4480, 4474, 4473).
  [1028968999, [4480, 4474, 4473], {
    style: { ...cnHouse('#eeeeea', '#b8463c', '#f4f4f0', { form: 'two-storey', storeys: 2 }), roofMaterial: 'metal', metalPanelWidth: .42 },
    fit: { ...cnBase(.7, '#8d3b33', 'brick'), outlineWalls: false, parts: [
      cnPart('hip', [562.75, 1616.35], 14.5, 10.5, 3.124, 234.976, 5.8, 8.8),
      cnPart('gable', [559.95, 1619.85], 7.6, 4.9, 3.124, 234.976, 5.8, 8.5, 3.124)] },
    add: [cnPorch(0, 1, 2.4, 'shed', 5, { postWidth: .16, colour: '#f4f4f0', postColour: '#f4f4f0', roofColour: '#b8463c',
        railing: true, balusterColour: '#f4f4f0', skirtColour: '#8d3b33', deckColour: '#9c9a94', stepAt: .78, stepRails: true,
        stepRailColour: '#f4f4f0', roofRise: .4 }),
      cnSash(.2, .9, '#7a2a2a', .95, 1.4), cnDoor(.62, '#f4f4f0', .9), cnSash(.86, .9, '#7a2a2a', .95, 1.4),
      { ...cnSash(.24, 1.4, '#7a2a2a', 3.7, 1.35), panes: [2, 2] }, cnSash(.74, .8, '#7a2a2a', 3.7, 1.35),
      cnVent(.24, 7.0, 'front', .4, .3),
      { kind: 'chimney', pos: [557.9, 1616.3], w: .7, d: .55, datum: 234.976, height: 9.6, material: 'brick', colour: '#8f4636', capColour: '#8f8b84' },
      cnSash(.85, .8, '#7a2a2a', .95, 1.4, 'left'), cnSash(.85, .8, '#7a2a2a', 3.7, 1.35, 'left'),
      ...cnLights('right', [.3, .7], .8, .95, 1.4, '#7a2a2a'), ...cnLights('right', [.3, .7], .8, 3.7, 1.35, '#7a2a2a'),
      cnDrain(.01), cnDrain(.99)],
    planting: [cnBed(.75, 3.0, .7, 4, '#e0a030')],
  }],
]);

// North side, Locust to Trenton, from the 4464/4466 position (u = 0 at the west end).
cnSurvey('Webster Street', [473.61, 1642.84], [
  // Red-brick two-storey foursquare under a brown-grey hip with two brick
  // stacks: a full-width porch on square brick piers with a solid brick
  // rail and a shingled hip behind a balcony parapet, central steps with a
  // black rail; two front doors (it is a duplex), white sashes with
  // limestone sills, a limestone water table over a high brick base with
  // basement lights; the west wall with sashes up and down (4464, 4466).
  [365210258, [4464, 4466], {
    style: { ...cnHouse('#8a4a3c', '#7a7168', '#f2f0ea', { form: 'two-storey', storeys: 2 }), wall: 'brick' },
    fit: { ...cnBase(1.15, '#844638', 'brick'), parts: [
      cnPart('hip', [483.9, 1618.0], 15.3, 9.9, .031, 235.688, 6.5, 9.4)] },
    add: [cnPorch(.01, .99, 2.5, 'shed', 5, { hipped: true, postWidth: .55, colour: '#84473a', postColour: '#8a4a3c',
        roofColour: '#7a7168', railing: true, solidRail: true, balusterColour: '#8a4a3c', deckColour: '#a39d92',
        stepAt: .62, stepRails: true, stepRailColour: '#1d1d1d', roofRise: .45 }),
      cnSash(.1, .8, null, 1.3, 1.5), cnSash(.29, .6, null, 1.3, 1.5), cnDoor(.37, '#f2f0ea', .9),
      cnDoor(.56, '#3d3a37', .95), { ...cnSash(.82, 1.1, null, 1.3, 1.5), panes: [2, 1] },
      ...[.1, .26].map(u => ({ kind: 'window', u, w: .7, y: -.25, h: .5, face: 'front', style: 'double-hung', panes: [1, 1] })),
      cnSash(.17, .95, null, 4.2, 1.45), cnSash(.57, .7, null, 4.2, 1.45), { ...cnSash(.68, .8, null, 3.9, 1.9), panes: [1, 2] },
      { ...cnClad(0, 1, 'stone', '#d4cec0', 1.3, 1.12) }, { ...cnClad(0, 1, 'stone', '#d4cec0', 1.3, 1.12), face: 'left' },
      ...cnLights('left', [.38, .78], .8, 1.3, 1.5), ...cnLights('left', [.38, .78], .8, 4.2, 1.45),
      ...cnLights('right', [.25, .6], .8, 1.3, 1.5), ...cnLights('right', [.25, .6], .8, 4.2, 1.45),
      cnStack([479.25, 1623.4], 235.688, 8.7, '#7a3e32', .7, .6), cnStack([487.9, 1619.0], 235.688, 10.0, '#7a3e32', .7, .6),
      cnDrain(.02)],
    entryWalk: cnWalk([[485.0, 1640.6], [485.0, 1634], [485.0, 1628.3]], 1.5),
  }],
]);

cnSurvey('Webster Street', [535.04, 1642.16], [
  // Sage-grey lap-sided Victorian cottage under dark grey shingles: the
  // street gable with fish-scale shingles, a vent and a box bay under a
  // little hipped hood; on the east side a deck on red-brick piers with a
  // stained rail, lattice skirt and steps before the white door with a
  // gridded light, then a glazed sun room at the back corner; a brick
  // chimney and a block base with basement lights (4477, 4475).
  [456362899, [4477, 4475], {
    style: { ...cnHouse('#a3b3a8', '#4d5054', '#efede4'), wall2: { where: 'gables', material: 'shingle', colour: '#97a89d' } },
    fit: { ...cnBase(.9, '#9b958a', 'block'), parts: [
      cnPart('gable', [523.8, 1615], 9.9, 9.8, .043, 235.057, 3.7, 6.3, 1.614),
      cnPart('gable', [525.9, 1622.5], 4.9, 4.9, .043, 235.057, 3.6, 6.0, .043),
      cnPart('gable', [522.4, 1608.3], 6.4, 3.5, 1.614, 235.057, 3.4, 5.2, .043)] },
    add: [{ kind: 'window', style: 'bay', u: .7, w: 2.2, y: .5, h: 1.6, face: 'front' }, cnVent(.7, 5.0, 'front', .5, .35),
      ...[.6, .8].map(u => ({ kind: 'window', u, w: .6, y: -.75, h: .4, face: 'front', style: 'double-hung', panes: [1, 1] })),
      cnPorch(.12, .55, 2.0, 'none', 0, { face: 'right', railing: true, colour: '#6a5644', deckColour: '#6a5644',
        skirt: 'lattice', skirtColour: '#5e4a3a', stepAt: .15, stepRails: true, stepRailColour: '#6a5644' }),
      cnDoor(.4, '#f4f2ea', .9, 'right'), { ...cnSash(.75, 1.0, null, .6, 1.9, 'right'), panes: [1, 2] },
      { ...cnSash(.9, 1.0, null, .6, 1.9, 'right'), panes: [1, 2] }, cnSash(.25, .8, null, .9, 1.4, 'left'),
      cnSash(.6, .8, null, .9, 1.4, 'left'), cnDrain(.47), cnDrain(.99)],
    driveway: cnDrive([[531.5, 1641.0], [531.5, 1630], [531.5, 1618]], 3.0, 'gravel'),
  }],
]);

// South side, Vine to Trenton, from the 4460-4471 positions (u = 0 at the east end).
cnSurvey('Webster Street', [504.38, 1642.69], [
  // Split-level: an olive-tan side-gabled east half in vertical siding with
  // a brick front under a paired window and the door, its east gable with
  // a side door up wood steps; a taller front-gabled west half with two
  // sashes, a dark brown half-timbered gable and a brick base; grey-brown
  // shingles, a white downspout at the corner (4471, 4468).
  [980349763, [4471, 4468], {
    style: { ...cnHouse('#a39a72', '#6f6a64', '#f0eee6'), wall: 'board', wall2: { where: 'gables', material: 'siding', colour: '#9a9070' } },
    fit: { ...cnBase(.45, '#8c8478', 'block'), outlineWalls: false, parts: [
      cnPart('gable', [492.45, 1661.25], 6.95, 8.5, 1.598, 236.16, 3.2, 5.1),
      cnPart('gable', [484.95, 1660.9], 8.1, 8.5, 1.598, 236.16, 3.5, 5.9, .027)] },
    add: [{ ...cnSash(.18, 1.6, null, .95, 1.2), panes: [2, 1] }, cnDoor(.37, '#f0eee6', .9),
      cnClad(0, .46, 'brick', '#8a5040', .95), cnClad(.46, 1, 'brick', '#8a5040', .9),
      cnSash(.62, .8, null, 1.5, 1.3), cnSash(.86, .8, null, 1.5, 1.3), cnVent(.74, 4.4, 'front', .4, .3, '#5a4636'),
      { ...cnDoor(.45, '#f0eee6', .9, 'left'), plain: true }, cnPorch(.38, .52, 1.1, 'none', 0, { face: 'left' }),
      cnSash(.2, .8, null, .95, 1.2, 'left'), ...cnLights('right', [.3, .7], .8, 1.2, 1.2), cnDrain(.01), cnDrain(.46)],
    planting: [cnBush(.55, 1.6, 1.3), cnBush(.66, 1.2, 1.1)],
    driveway: cnDrive([[498.6, 1643.5], [498.6, 1651], [498.6, 1659]], 3.0, 'gravel'),
    entryWalk: cnWalk([[490.3, 1643.5], [490.3, 1650], [490.3, 1655.6]], 1.0),
  }],
]);

// South side at the Vine Street corner, from the 4460/4461/4465 positions.
cnSurvey('Webster Street', [441.5, 1643.31], [
  // White vinyl two-storey Folk Victorian facing Webster: a side-gabled
  // block with a gingerbread wall gable over the middle, a two-storey box
  // bay under its own steep front gable at the Vine Street corner, a full
  // porch between on square posts with a dark rail, a white lattice skirt
  // and steps with dark rails up to the red door; dark grey shingles over
  // a stone base (4461, 4460, 4465).
  [771540968, [4461, 4460, 4465], {
    style: { ...cnHouse('#f1f1ec', '#4f5257', '#f6f6f2', { form: 'two-storey', storeys: 2 }) },
    fit: { ...cnBase(.75, '#8d8173', 'stone'), outlineWalls: false, parts: sections(3.1302, 237.04, [453.46, 1661.73, 5.7, 9.2, 6.5, 8.5, 'gable', 'd'], [453.4, 1665.93, 5.3, 6.6, 6.5, 8.6], [449.54, 1660.07, 3.5, 3.2, 6.5, 8.2]) },
    add: [cnPorch(.02, .74, 2.1, 'shed', 4, { face: 'left', postWidth: .16, colour: '#e9e9e4', postColour: '#e9e9e4',
        railing: true, railPattern: 'open', balusterColour: '#3a3a3a', skirt: 'lattice', skirtColour: '#f2f2ee',
        deckColour: '#6f6f6c', stepAt: .55, stepRails: true, stepRailColour: '#3a3a3a', roofRise: 1.0, eave: 2.85, datum: 237.05 }),
      
      { ...cnDoor(.5, '#a8402f', .95, 'left'), plain: true }, 
      
      
      
      
      cnSash(.47, .8, null, 3.1, 1.35, 'back'), cnSash(.6, .8, null, .95, 1.5, 'back'),
      ...cnLights('right', [.3, .7], .8, .95, 1.5), cnDrain(.01, 'left'), cnDrain(.93, 'back'),
      { kind: 'dormer', face: 'left', pos: [452.43, 1659.19], style: 'gable', w: 2.2, wallHeight: .6, windowPanes: [1, 2], windowWidth: .4, windowHeight: .35 },
      ...cnLights('left', [.18, .36, .6, .8], .8, 3.95, 1.75), ...cnLights('left', [.2, .36, .8], .8, .85, 1.7)],
    planting: [cnBush(.8, 1.4, 1.0)],
    outline: [[458.02, 1658.83], [458.09, 1664.53], [456.69, 1664.54], [456.73, 1668.54], [450.14, 1668.62], [450.09, 1664.62], [448.89, 1664.63], [448.86, 1661.83], [447.96, 1661.84], [447.92, 1658.34], [451.12, 1658.3], [451.12, 1658.9]],
  }],
  // White frame cottage end-on to Webster: a front gable with a big vent
  // over a porch set in under the main roof on white lattice posts with
  // black iron rails, green-painted steps, a nine-light door and a sash; a
  // metal flue and a low side wing to the east (4465).
  [410847796, [4465, 4468], {
    style: { ...cnHouse('#f1f1ec', '#5d5650', '#f4f4f0'), porch: 'full' },
    fit: { ...cnBase(.8, '#a09c94', 'block'), outlineWalls: false, parts: sections(1.5345, 236.67, [471.55, 1662.37, 9.18, 8.5, 2.89, 5.73], [471.52, 1661.66, 9.18, 7.77, 2.89, 5.48], [471.98, 1658.84, 5.5, 6.29, 2.89, 4.73, 'gable', 'd']) },
    add: [{ kind: 'porch', face: 'front', roof: 'main', u0: 0, u1: .84, depth: 1.8, columns: 2, surveyedSupports: true,
        postWidth: .22, colour: '#f4f4f0', postColour: '#f4f4f0', deckColour: '#45604c', railing: true, railPattern: 'open',
        balusterColour: '#1f1f1f', stepAt: .3, stepRails: true, stepRailColour: '#1f1f1f' },
      { ...cnDoor(.27, '#f4f4f0', .9), panes: [3, 3] }, cnSash(.63, .8, null, .9, 1.3),
      { kind: 'chimney', pos: [470.3, 1660.3], datum: 236.389, height: 6.5, w: .2, d: .2, material: 'metal', colour: '#b8b8b4', capColour: '#9b9b97' },
      ...cnLights('right', [.3, .65], .8, .9, 1.25), ...cnLights('left', [.16, .6], .8, .9, 1.25), cnDrain(.98, 'right')],
    planting: [cnBush(.2, 1.4, 1.1), cnBush(.9, 1.6, 1.2)],
  }],
]);

// South side, Trenton to Easton, from the 4478/4479-4481 positions (u = 0 at the east end).
cnSurvey('Webster Street', [565.42, 1642.08], [
  // Slate-blue bungalow under brown-grey shingles: a front gable with a vent
  // over a full-width hipped porch on white posts over red-brick piers,
  // white balusters, a lattice skirt and steps with white rails; the door
  // and three sashes behind; sashes along both sides over a raised block
  // base with basement lights (4481, 4478, 4479).
  [133387097, [4481, 4478, 4479], {
    style: cnHouse('#4c5571', '#776b62', '#f2f2ee'),
    fit: { ...cnBase(1.0, '#7e8796', 'block'), outlineWalls: false, parts: [
      cnPart('gable', [547.2, 1660.95], 9.1, 7.6, .024, 234.567, 4.1, 6.0)] },
    add: [cnPorch(0, 1, 2.2, 'shed', 3, { hipped: true, postWidth: .18, colour: '#f2f2ee', postColour: '#f2f2ee',
        railing: true, balusterColour: '#f2f2ee', skirt: 'lattice', skirtColour: '#6f7a8e', deckColour: '#8c8a86',
        roofColour: '#776b62', stepAt: .5, stepRails: true, stepRailColour: '#f2f2ee', roofRise: .4,
        postBase: { colour: '#8d4637', material: 'brick', width: .5, height: 1.1, toGrade: true } }),
      cnDoor(.2, '#f2f2ee', .5), cnSash(.38, .8, null, .9, 1.35), { ...cnSash(.6, 1.3, null, .9, 1.35), panes: [2, 2] },
      cnSash(.8, .8, null, .9, 1.35), cnVent(.5, 5.0, 'front', .4, .3),
      ...cnLights('left', [.3, .55, .8], .8, .9, 1.3), ...cnLights('right', [.2, .5, .78], .8, .9, 1.3),
      ...[.3, .7].map(u => ({ kind: 'window', u, w: .6, y: -.8, h: .4, face: 'right', style: 'double-hung', panes: [1, 1] })),
      cnDrain(.01), cnDrain(.99)],
    driveway: cnDrive([[541.0, 1643.2], [541.0, 1650], [541.0, 1658]], 3.0, 'gravel'),
  }],
]);

// Webster Street, Easton to Jefferson, from the 4372/4375 positions.
cnSurvey('Webster Street', [655.65, 1638.85], [
  // White Craftsman bungalow: a steep side-gabled roof in grey shingles
  // sweeping down over a full-width recessed porch on tapered white
  // columns over stone piers with white rails, a wide shed dormer with
  // three sashes, a brick stack at the ridge; a tall west gable with two
  // attic sashes, sashes below and a high block base (4372).
  [1043407109, [4372], {
    style: { ...cnHouse('#f0f0ec', '#7f8388', '#f6f6f2'), porch: 'full' },
    fit: { ...cnBase(.9, '#a29e96', 'block'), outlineWalls: false, parts: [
      cnPart('gable', [670.9, 1618.9], 15.3, 10.0, .027, 237.525, 3.6, 8.6, 1.598)] },
    add: [{ kind: 'porch', face: 'front', roof: 'main', u0: 0, u1: 1, depth: 2.4, columns: 4, surveyedSupports: true,
        postWidth: .3, colour: '#f6f6f2', postColour: '#f6f6f2', deckColour: '#8c8a86', railing: true, balusterColour: '#f6f6f2',
        stepAt: .78, postBase: { colour: '#8d7b66', material: 'stone', width: .55, height: 1.0, toGrade: true } },
      { kind: 'dormer', face: 'front', pos: [671.0, 1624.3], style: 'shed', w: 4.4, wallHeight: 1.6, layout: 'triple-vertical', windowWidth: .8, windowHeight: 1.0, windowPanes: [1, 2] },
      cnSash(.2, .9, null, .9, 1.4), cnDoor(.48, '#f6f6f2', .9), { ...cnSash(.72, 1.4, null, .9, 1.4), panes: [2, 1] },
      cnStack([672.7, 1618.9], 237.525, 9.5, '#8c4a3a', .6, .55),
      cnGableLight(.47, .7, 3.4, 1.1, 'left'), cnGableLight(.61, .7, 3.4, 1.1, 'left'),
      cnSash(.45, .8, null, .9, 1.3, 'left'), { ...cnSash(.88, .75, null, 1.3, .7, 'left'), panes: [2, 1] },
      ...[.3, .62].map(u => ({ kind: 'window', u, w: .6, y: -.7, h: .4, face: 'left', style: 'double-hung', panes: [1, 1] })),
      ...cnLights('right', [.3, .6], .8, .9, 1.3), cnDrain(.02, 'left')],
    planting: [cnBush(.45, 1.4, .8), cnBush(.62, 1.0, .7)],
    driveway: cnDrive([[662.6, 1638.5], [662.6, 1632], [662.8, 1622]], 3.0),
    entryWalk: cnWalk([[674.4, 1638.5], [674.4, 1633], [674.4, 1629.3]], 1.2),
  }],
]);

cnSurvey('Webster Street', [686.3, 1638.37], [
  // White lap-sided hip-roofed duplex ranch: two doors side by side with
  // little lamps over shared concrete steps, a three-part picture window
  // either side and single sashes at the ends, grey shingles; the tuck-under
  // garage at the east end is under the grade line and left out (4375).
  [368644708, [4375], {
    style: cnHouse('#eeeeea', '#7b7a78', '#f4f4f0'),
    fit: { ...cnBase(.55, '#a8a49c', 'concrete'), parts: [
      cnPart('hip', [693.3, 1661.3], 19.5, 10.1, 1.564, 237.49, 3.3, 5.4)] },
    add: [cnSash(.07, .8, null, .9, 1.25), { ...cnPicture(.23, 2.0, .85, 1.3), panes: [3, 1] }, cnDoor(.36, '#f4f4f0', .9),
      cnDoor(.44, '#f4f4f0', .9), { ...cnPicture(.62, 2.4, .85, 1.3), panes: [3, 1] }, cnSash(.82, .8, null, .9, 1.25),
      cnPorch(.33, .47, 1.3, 'none', 0, { stepAt: .5 }), cnLamp(.4),
      ...cnLights('left', [.3, .7], .8, .9, 1.2), ...cnLights('right', [.3, .7], .8, .9, 1.2), cnDrain(.01), cnDrain(.99)],
    entryWalk: cnWalk([[694.9, 1643.0], [694.9, 1650], [694.9, 1654.8]], 1.2),
  }],
]);

// Jefferson Street at the Webster corner, from the 4392/4393 position.
cnSurvey('Jefferson Street', [770.89, 1633.15], [
  // Pale grey vinyl story-and-a-half cottage: a dark standing-seam roof on
  // the long north-south block, a silver standing-seam front gable to
  // Jefferson with a pair of sashes and an attic sash, a gabled entry porch
  // on the Webster side on white posts with white rails and steps, the
  // door under it, a brick stack and a rock-faced block base (4392, 4393).
  [900434257, [4392, 4393], {
    style: { ...cnHouse('#d3d7da', '#454b57', '#f6f6f2'), roofMaterial: 'metal', metalPanelWidth: .42 },
    fit: { ...cnBase(.6, '#a39a8a', 'block'), outlineWalls: false, parts: [
      cnPart('gable', [755.85, 1614.8], 14.0, 5.4, .032, 239.005, 3.6, 6.7),
      cnPart('gable', [759.8, 1620.2], 5.5, 3.0, .032, 239.005, 3.6, 6.3, 1.603, { roofColour: '#b7babd' })] },
    add: [cnPorch(.23, .48, 2.0, 'gable', 2, { face: 'left', postWidth: .16, colour: '#f6f6f2', postColour: '#f6f6f2',
        railing: true, balusterColour: '#f6f6f2', deckColour: '#9c9a94', roofColour: '#454b57', stepAt: .2, stepRails: true,
        stepRailColour: '#f6f6f2', gableColour: '#f6f6f2' }),
      { ...cnDoor(.37, '#f6f6f2', .6, 'left'), plain: true }, cnSash(.27, .7, null, .9, 1.2, 'left'),
      ...cnLights('left', [.8, .88], .65, .9, 1.25),
      cnSash(.1, .7, null, .9, 1.3), cnSash(.25, .7, null, .9, 1.3), cnGableLight(.18, .6, 3.3, 1.0),
      ...cnLights('front', [.6, .67], .6, 1.0, 1.0),
      cnStack([755.85, 1620.4], 239.005, 7.4, '#8c4a3a', .6, .5),
      ...cnLights('right', [.4], .8, .9, 1.25), ...cnLights('back', [.3, .7], .8, .9, 1.25), cnDrain(.73, 'left')],
    planting: [cnBush(.3, 1.2, .9, undefined, .9), cnBush(.6, 1.4, .8)],
  }],
]);

export const dec20CentralNorthIds = [...cnHomes.keys()];

// Steel man doors stay unglazed.
const cnPlain = f => (f.plain ? { glazedPanel: null } : null);

export const dec20CentralNorthPass = {
  name: 'Central homes north of z 1695: Webster, Calhoun, Jefferson, Easton, Woodward, Cherry, Mechanic',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const spec = cnHomes.get(b.id);
    if (!spec) return b;
    const fitted = cnApplyStreetFit(b, { amend: cnPlain, ...spec });
    // A few outlines are mapped with the wrong use (a garage kinded house).
    return spec.kind && fitted !== b ? { ...fitted, kind: spec.kind } : fitted;
  },
};
