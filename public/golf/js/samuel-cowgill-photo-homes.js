// Samuel, Cowgill, Second, Third and Curtis Streets (southwest), fitted to
// Chillicothe Street References (May-June 2026). The first listed view of
// each house is its principal photo, compared against a render from the same
// pano. The measured outline, roof parts and front stay as surveyed; only a
// roof whose gable ends are plainly visible gets a fit.parts override built
// from the measured part (same centre, size, datum and heights).
// Faces: Cowgill west side (x -140..-112) and Samuel west side front east,
// u = 0 at the south end; Cowgill east side (x -92..-74) and Samuel east side
// front west, u = 0 at the north end; north-facing fronts run u = 0 east.
// Side faces read from the viewer's left while facing each wall.
import { frontage as scwFrontage, applyStreetFit as scwApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, sash as kitSash, boards } from './photo-kit.js';

const { white: scwWhite, sash: scwSash, door: scwDoor, lamp: scwLamp, drain: scwDrain,
  porch: scwPorch, picture: scwPicture, garage: scwGarage, bed: scwBed, bush: scwBush,
  row: scwRow, siding: scwSiding, brick: scwBrick } = scwFrontage;

const scwPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const scwWalk = (path, w = 1.0) => scwPave(path, path.map(() => w));
const scwDrive = (path, width, material = 'concrete') => scwPave(path, path.map(() => width), material);
const scwLights = (face, us, w = .85, y = .9, h = 1.15, shutters = null) => us.map(u => scwSash(u, w, shutters, y, h, face));
const scwVent = (u, y, face = 'front', w = .45, h = .5) => ({ kind: 'gable-vent', face, u, y, w, h, colour: scwWhite });
const scwStack = (u, colour = '#94493b') => ({ kind: 'chimney', at: 'ridge', u, colour });
const scwBase = (material, colour, height, floor) => ({ ...(floor ? { floor } : {}), foundation: { height, material, colour } });
const scwHouse = (wall, roof, trim = scwWhite) => ({ ...scwSiding(wall, roof, trim), form: 'ranch', storeys: 1 });
const scwMetalRoof = (wall, roof, trim = scwWhite) => ({ ...scwHouse(wall, roof, trim), roofMaterial: 'metal', metalPanelWidth: .45 });
// Roof parts here use LiDAR compass headings (angle clockwise from north).
// `heading: 'compass'` tells houses.js so; without it a fitted part's axis is
// guessed from the outline and a narrow part can turn 90 degrees.
const scwRoof = part => ({ heading: 'compass', ...part });
// A measured roof part turned into the gable the photos show, ridge kept on its measured axis.
const scwGable = (part, eave = part.eave, ridge = part.ridge) => scwRoof({ ...part, type: 'gable', ridgeDir: part.angle, eave, ridge });

const scwHomes = new Map();
function scwSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) scwHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// ---------------------------------------------------------------- Cowgill

// 401 South Cowgill on the corner, from the 1694 position (1698/1040 show the
// south side). White lap siding with peeling paint under a sage-green ribbed
// metal roof, gable ends east-west. The Cowgill gable end is a sunroom with
// five sashes in a row and a louvred vent; the corner entry on the north wall
// has a glazed white door between two black lanterns, then a tall double
// window and two sashes toward the east end.
scwSurvey('Cowgill Street', [-102.09, 2967.58], [
  [20510553, [1694, 1698, 1040, 1699], {
    style: scwMetalRoof('#e9e7df', '#8da585'),
    fit: { ...scwBase('block', '#9c9a92', .3),
      parts: [scwGable({ n: 277, c: [-86, 2974.3], w: 17.2, d: 8.2, angle: 1.563, eave: 2.9, ridge: 5.0, datum: 231.199 })] },
    add: [scwDoor(.95, scwWhite, .45), scwLamp(.915), scwLamp(.985),
      scwSash(.63, 1.05, null, .7, 1.5), scwSash(.34, .8, null, .85, 1.25), scwSash(.14, .8, null, .85, 1.25),
      scwDrain(.885), scwDrain(.01),
      ...scwLights('right', [.16, .27, .38, .49, .6], .78, .95, 1.05), scwVent(.38, 3.75, 'right'),
      scwSash(.15, .9, null, .9, 1.15, 'back')],
  }],
]);

// From the 1696 / 361 position. Tan vinyl single-wide end-on to the street:
// green low-pitch metal roof, brown stone-pattern skirting, one grey-shuttered
// sash in the street end, two sashes along the north side and a timber
// canopy on posts beside it. Gravel lot to Cowgill.
scwSurvey('Cowgill Street', [-102.19, 2999.8], [
  [948621438, [1696, 361, 1700, 1695], {
    style: { ...scwMetalRoof('#cdbea4', '#4e7a57'), form: 'mobile' },
    fit: scwBase('stone', '#7c5e49', .72, 232.04),
    add: [scwSash(.5, .82, '#9ba2a5', .95, 1.15),
      scwSash(.29, .85, null, 1.0, 1.05, 'right'), scwSash(.52, .85, null, 1.0, 1.05, 'right'),
      scwPorch(.58, .84, 2.4, 'gable', 4, { face: 'right', postWidth: .14, roofRise: .55, colour: '#8b6c50',
        postColour: '#8b6c50', roofColour: '#6e6a63', deckColour: '#b9b2a3', gableMaterial: 'wood', gableColour: '#8b6c50', gableFill: true }),
      scwDrain(.02), scwDrain(.98)],
    driveway: scwDrive([[-103.5, 3011.2], [-109.5, 3011.2], [-115.5, 3011.2]], 5.2, 'gravel'),
  }],
]);

// 514 Cowgill, from the 1434 / 1436 positions. Light blue-grey vinyl ranch,
// grey shingle hip roof with a red brick flue at the ridge, white painted
// block base. Narrow white-shuttered sash, white storm door over concrete
// steps with black rails, a shuttered sash, then the forward north wing with
// a shuttered double window; two sashes on the north wall.
scwSurvey('Cowgill Street', [-102.09, 3070.41], [
  [629830434, [1434, 1436, 1438], {
    style: scwHouse('#a9b5c3', '#77797b'),
    fit: { ...scwBase('block', '#e3e3dd', .45), parts: sections(-0.0098, 231.36, [-125.98, 3100.11, 10.1, 10.6, 2.9, 5.1], [-126.11, 3092.46, 5.4, 8.7, 2.7, 4.6], [-132.98, 3100.18, 10.1, 4, 2.5, 3.4, 'shed', 'w', { eaves: [2.5, 3.3] }]) },
    add: [scwSash(.15, .7, scwWhite, .85, 1.25), scwDoor(.33, scwWhite, .9),
      scwPorch(.265, .395, 1.15, 'none', 0, { stepRails: true, stepRailColour: '#2a2a2a', concreteColour: '#a8a69f' }),
      scwSash(.53, 1.0, scwWhite, .85, 1.25), scwSash(.85, 1.55, scwWhite, .85, 1.25),
      { ...scwStack(.42, '#a3403a'), w: .5, d: .5 }, scwDrain(.68), scwDrain(.99),
      scwSash(.38, .9, null, .9, 1.15, 'right'), scwSash(.6, .9, null, .9, 1.15, 'right')],
    planting: [scwBush(.43, .7, 1.45, '#6b3d3a', .5), scwBush(.6, .7, .45), scwBush(.79, .9, .55), scwBush(.97, .9, .6)],
    entryWalk: scwWalk([[-119.6, 3100.2], [-113, 3100.2], [-106.3, 3100.2]]),
    outline: [[-134.93, 3105.25], [-135.03, 3095.15], [-130.23, 3095.1], [-130.28, 3089.8], [-121.78, 3089.72], [-121.73, 3095.02], [-120.73, 3095.01], [-120.63, 3105.11]],
  }],
]);

// From the 1438 position. Pale grey bungalow: front gable with knee braces
// and a louvred vent behind a full-width enclosed porch under its own low
// hipped roof (sash, wide window, glazed door, wide window) with a
// white-railed deck and steps. The curved white metal carport at the north
// end of the front is open (cars, furniture under it); navy-shuttered sashes
// on the south wall, gravel two-track to the carport.
scwSurvey('Cowgill Street', [-100.98, 3131.14], [
  [41145241, [1438, 1436], {
    style: scwHouse('#c9cdca', '#6f6d6a'),
    fit: { ...scwBase('block', '#a7a59d', .4), parts: [
      scwRoof({ c: [-125.8, 3115], w: 13, d: 11.3, angle: 1.59, eave: 2.8, ridge: 5, type: 'gable', ridgeDir: 1.59, datum: 231.075 }),
      scwRoof({ c: [-118.3, 3117.1], w: 7.6, d: 2.5, angle: .019, eave: 2.45, ridge: 3.35, type: 'hip', ridgeDir: .019, datum: 231.075 }),
      scwRoof({ c: [-114.8, 3111.6], w: 4.5, d: 4.1, angle: 1.59, eave: 2.6, ridge: 2.6, type: 'flat', datum: 231.075 }),
      scwRoof({ n: 87, c: [-132.4, 3123.2], w: 12.8, d: 3.4, angle: 1.59, eave: 2.6, ridge: 2.6, type: 'flat', datum: 231.075 })] },
    add: [scwSash(.316, .85, null, .95, 1.0), scwSash(.42, 1.3, null, .85, 1.1), scwDoor(.518, scwWhite, .45),
      scwSash(.65, 1.9, null, .85, 1.1), { ...scwGarage(.873, 3.5, '#efefec'), wallAt: [-112.55, 3111.6], openDepth: 3.9 },
      scwPorch(.36, .74, 1.6, 'none', 0, { railing: true, colour: scwWhite, deckColour: '#a99f8e',
        stepRails: false, stepAt: .7 }),
      scwDrain(.285), scwDrain(.745),
      ...scwLights('left', [.62, .8], .8, .95, 1.15, '#2f3a55'),
      ...scwLights('right', [.3, .55], .8, .9, 1.15, '#2f3a55')],
    driveway: scwDrive([[-101.6, 3111.6], [-106.8, 3111.6], [-112.2, 3111.6]], 3.4, 'gravel'),
  }],
]);

// From the 1447 / 1443 positions. White lap-sided ranch under a pale grey
// hip roof with dark green fascia, downspouts and board shutters. Shuttered
// double window at the north end of the front, a recessed cedar porch with
// spindle rails and a dark door, then the attached garage (door raised).
// Round shrubs along the north wall; concrete drive to the garage.
scwSurvey('Cowgill Street', [-100.67, 3171.64], [
  [896040215, [1447, 1443, 1448], {
    style: scwHouse('#f1f1ed', '#8e908f', '#e9ebe6'),
    fit: scwBase('block', '#8a8a85', .3),
    add: [scwSash(.3, 1.5, '#2d4034', .9, 1.15),
      scwPorch(.49, .75, 2.6, 'none', 3, { postColour: '#a96d3e', colour: '#a96d3e', deckColour: '#98683f',
        railing: true, postWidth: .2, stepAt: .45 }),
      scwDoor(.58, '#3b3a38', .7), scwSash(.68, 1.5, null, .85, 1.3), scwLamp(.63),
      { ...scwGarage(.86, 2.75, scwWhite), wallAt: [-88.9, 3184.5], openDepth: 5.2, soffitDepth: .35 },
      { kind: 'downspout', u: .2, face: 'front', colour: '#2d4034' }, scwDrain(.99),
      scwSash(.06, .9, null, 1.45, .6, 'left'), scwSash(.38, .6, null, 1.45, .6, 'left'),
      scwSash(.6, .7, null, 1.35, .75, 'left'), scwSash(.74, 1.35, '#2d4034', .9, 1.15, 'left'),
      scwSash(.92, 1.25, '#2d4034', .9, 1.15, 'left')],
    planting: [scwBush(.26, 1.4, 1.1, '#4d6b35', 1.2),
      ...scwRow([.12, .27, .4, .52], 1.0, .85, '#43602f', .7).map(f => ({ ...f, face: 'left' }))],
    driveway: scwDrive([[-92.6, 3184.6], [-97.5, 3184.6], [-102.4, 3184.6]], 4.6),
  }],
]);

// From the 1449 position. Pale cream bungalow, steep brown-shingle gable to
// Cowgill with a louvred vent, full-width hipped porch on four white square
// columns over white sided half walls with a lattice skirt; tall narrow
// sashes along the north wall.
scwSurvey('Cowgill Street', [-100.74, 3201.97], [
  [254914622, [1449, 1447, 1452], {
    style: scwHouse('#efe5c3', '#8a6a52'),
    fit: { ...scwBase('block', '#e8e4d6', .6),
      parts: [scwRoof({ n: 397, c: [-82.4, 3211], w: 15.3, d: 13, angle: 1.569, eave: 3.4, ridge: 6.4, type: 'hip', ridgeDir: 1.569, datum: 229.532 }),
        scwGable({ c: [-86.9, 3211], w: 6.3, d: 13, angle: 1.569, eave: 3.4, ridge: 6.4, datum: 229.532 })] },
    add: [scwPorch(.02, .7, 2.3, 'shed', 4, { postWidth: .26, roofRise: .55, colour: scwWhite, postColour: scwWhite,
        roofColour: '#8a6a52', deckColour: '#b9b4a8', railing: true, solidRail: true, skirt: 'lattice',
        skirtColour: scwWhite, stepAt: .58, stepRails: true, stepRailColour: '#2a2a2a' }),
      scwPorch(.715, .985, 3.6, 'shed', 2, { postWidth: .26, roofRise: .9, colour: scwWhite, postColour: scwWhite,
        roofColour: '#8a6a52', deckColour: '#b9b4a8', railing: true, solidRail: true, skirt: 'lattice', skirtColour: scwWhite }),
      scwSash(.18, .9, null, .95, 1.3), scwDoor(.45, scwWhite, .5), scwSash(.62, 1.1, null, .95, 1.3),
      scwSash(.9, .8, null, .95, 1.25), scwVent(.45, 4.1, 'front', .45, .6), scwDrain(.01), scwDrain(.99),
      ...scwLights('left', [.18, .34, .5, .7], .6, .95, 1.35)],
    planting: [scwBush(.03, 1.6, 1.5, '#4e7236', 1.0)],
    entryWalk: scwWalk([[-91, 3211], [-95.5, 3211], [-99.6, 3211]]),
  }],
]);

// From the 1450 / 1451 positions. Beige vinyl single-wide end-on to the
// street: grey shingle low gable with a round vent, one sash in the street
// end, sashes and a door along the north side over a chain-link fence and
// gravel drive; on the south side a white-railed landing at the entry wing
// with a long access ramp running west along the wall.
scwSurvey('Cowgill Street', [-100.74, 3232.37], [
  [99848299, [1450, 1451], {
    style: { ...scwHouse('#d9d3c7', '#8c857b'), form: 'mobile' },
    fit: scwBase('concrete', '#b3aaa0', .5),
    add: [scwSash(.6, .85, null, .9, 1.15), { ...scwVent(.667, 2.25), w: .42, h: .42 }, scwDrain(.34), scwDrain(.99),
      scwSash(.25, 1.0, null, .9, 1.15, 'right'), scwSash(.41, .7, null, .9, 1.15, 'right'),
      scwSash(.565, .7, null, .9, 1.15, 'right'), scwDoor(.695, scwWhite, .5, 'right'), scwSash(.79, .7, null, .9, 1.15, 'right'),
      scwSash(.25, .85, null, .9, 1.15, 'left'), scwDoor(.49, scwWhite, .5, 'left'),
      scwPorch(.42, .545, 2.3, 'none', 0, { face: 'left', railing: true, colour: scwWhite, deckColour: '#b7b2a6',
        ramp: { side: 'left', length: 8, width: 1.1, deckColour: '#a9a497' } }),
      boards('front', 0, 1, -.1, 3.2, '#a8a19a')],
    driveway: scwDrive([[-103, 3211.2], [-109, 3211.2], [-115.5, 3211.2]], 3.6, 'gravel'),
  }],
]);

// From the 1448 position (1450 shows the north end). White lap-sided ranch
// under a grey shingle roof: black-shuttered sashes, white entry door on a
// small railed stoop and one more sash toward the north corner.
scwSurvey('Cowgill Street', [-100.67, 3171.64], [
  [377383398, [1448, 1450], {
    style: scwHouse('#eeeeea', '#76777a'),
    fit: scwBase('block', '#a19f98', .35),
    add: [scwSash(.42, .85, '#2b2b2d', .9, 1.15), scwSash(.54, .85, '#2b2b2d', .9, 1.15),
      scwDoor(.72, scwWhite, .45), scwLamp(.66),
      scwPorch(.66, .78, 1.2, 'none', 0, { stepRails: true, stepRailColour: scwWhite, concreteColour: '#a7a59e' }),
      scwSash(.91, .85, null, .9, 1.15), scwDrain(.01), scwDrain(.99)],
  }],
]);

// From the 1454 position (1453 / 1455 pass it). Narrow weathered-white two
// storey with a steep brown shingle gable to Cowgill and a lower wing on its
// south side: one sash per floor and an attic sash in the street gable, two
// small upper sashes and two ground-floor openings on the north wall, grey
// skirting at the base.
scwSurvey('Cowgill Street', [-98.46, 3260.97], [
  [890002268, [1454, 1453, 1455], {
    style: { ...scwHouse('#e4e2da', '#7b5f4f'), form: 'two-storey', storeys: 2 },
    fit: { ...scwBase('block', '#9aa0a6', .3), parts: [
      scwRoof({ c: [-82.75, 3276.2], w: 12.4, d: 6.1, angle: 1.551, type: 'gable', ridgeDir: 1.551, eave: 4.6, ridge: 7, datum: 229.432 }),
      scwRoof({ c: [-81.3, 3281.1], w: 9, d: 3.9, angle: 1.551, type: 'gable', ridgeDir: 1.551, eave: 2.5, ridge: 3.4, datum: 229.432 })] },
    add: [scwSash(.3, .8, null, .9, 1.25), scwSash(.3, .75, null, 2.95, 1.0), { ...scwSash(.3, .6, null, 4.35, .75), gable: true },
      scwSash(.22, .7, null, 1.0, 1.0, 'left'), scwSash(.7, 1.5, null, .85, 1.3, 'left'),
      scwSash(.23, .6, null, 3.0, .8, 'left'), scwSash(.63, .6, null, 3.0, .8, 'left')],
  }],
]);

// From the 1461 / 1462 position. Cream vinyl ranch with a brown shingle hip
// roof; the north part of the street front is a front gable in red-brown
// vertical boards with white trim over a triple window. Brown door between two
// stone-pattern pilasters, one sash on the cream south part.
scwSurvey('Cowgill Street', [-99.92, 3334.58], [
  [691970876, [1461, 1462], {
    style: { ...scwHouse('#e3d6b3', '#8f7a64'), wall2: { material: 'wood', colour: '#7a4634', where: 'gables' } },
    fit: { ...scwBase('block', '#a39d92', .3), parts: [
      scwRoof({ c: [-124.2, 3332.5], w: 16.3, d: 8.6, angle: 1.568, type: 'hip', ridgeDir: 1.568, eave: 2.9, ridge: 4.2, datum: 229.512 }),
      scwGable({ c: [-118.6, 3329.95], w: 5.2, d: 3.6, angle: 1.568, eave: 2.9, ridge: 4.1, datum: 229.512 })] },
    add: [scwSash(.26, 1.0, null, .9, 1.15), { kind: 'cladding', face: 'front', u0: .6, u1: 1, material: 'wood', colour: '#7a4634', y0: -.08, y1: 3.2 },
      { kind: 'cladding', face: 'front', u0: .485, u1: .515, material: 'stone', colour: '#6f5a4a', y0: -.08, y1: 2.2 },
      { kind: 'cladding', face: 'front', u0: .835, u1: .865, material: 'stone', colour: '#6f5a4a', y0: -.08, y1: 2.2 },
      scwDoor(.55, '#6d4a32', .45), scwSash(.65, .5, null, 1.1, 1.0), scwSash(.75, .85, null, .9, 1.15), scwSash(.93, .85, null, .9, 1.15),
      scwDrain(.01)],
  }],
]);

// ---------------------------------------------------------------- Samuel

// From the 1550 position (1551 / 1553 at an angle). White vinyl hip-roof
// ranch with charcoal shutters on every window: shuttered double window,
// sash, glazed white door with a wreath, shuttered double window; one
// shuttered sash on the south end. Red metal carport to the north is
// another building.
scwSurvey('Samuel Street', [-202.27, 3338.66], [
  [1028613668, [1550, 1551, 1553], {
    style: scwHouse('#e7e7e2', '#86807a'),
    fit: scwBase('block', '#a9a8a2', .35),
    add: [scwSash(.16, 1.75, '#4a4b4d', .9, 1.15), scwSash(.405, .9, '#4a4b4d', .9, 1.15),
      scwDoor(.57, '#efefea', .45), scwSash(.76, 1.8, '#4a4b4d', .9, 1.15), scwDrain(.005), scwDrain(.995),
      scwSash(.8, .9, '#4a4b4d', .9, 1.15, 'left')],
  }],
]);

// From the 1554 position (1558 / 376 pass it). Brown board-sided ranch under
// a brown shingle roof whose gable faces south, with a screened porch under
// its own front gable across the north part of the front: screened bays
// over a lattice skirt. Red metal carport in front is a separate structure.
scwSurvey('Samuel Street', [-202.21, 3308.45], [
  [278285937, [1554, 1558, 376], {
    style: { ...scwHouse('#8c6a4f', '#6f5646', '#c8b08f'), wall: 'wood' },
    fit: { ...scwBase('block', '#7d6a58', .25), parts: [
      scwRoof({ c: [-226.15, 3286.4], w: 15.2, d: 13.9, angle: -.028, type: 'gable', ridgeDir: -.028, eave: 2.9, ridge: 5.3, datum: 224.56 }),
      scwRoof({ c: [-219.6, 3283.45], w: 4.6, d: 10.3, angle: 1.543, type: 'gable', ridgeDir: 1.543, eave: 2.5, ridge: 4.1, datum: 224.56 })] },
    add: [{ kind: 'cladding', face: 'front', u0: .33, u1: .995, material: 'wood', colour: '#a07c5e', y0: -.08, y1: .7 },
      ...[.43, .55, .67, .79, .91].map(u => scwPicture(u, 1.15, .8, 1.25)),
      scwSash(.16, .9, null, .9, 1.1), scwDrain(.01)],
    planting: [scwBed(.6, 4.5, .9, 6, '#d65aa0'), scwBush(.27, 1.2, .8)],
  }],
]);

// From the 1557 position (1562 down the street). Grey vinyl single-wide side
// on to the street with a rusted low metal gable roof and white metal
// skirting: white door with a narrow lite under a lantern, window unit in the
// north end. The measured outline covers only its north half (see report).
scwSurvey('Samuel Street', [-202.17, 3267.81], [
  [331136580, [1557, 1562], {
    style: { ...scwMetalRoof('#b3b7bb', '#cfc6be'), form: 'mobile' },
    fit: scwBase('metal', '#e8e8e2', .65),
    add: [scwDoor(.35, '#efefe9', .5), scwLamp(.25), scwSash(.75, .7, null, .9, .85, 'left'), scwDrain(.01),
      kitSash(.9, .9, null, .3, 1.6)],
  }],
]);

// From the 1559 position (1565 / 378 at an angle). Slate-grey vertical-panel
// manufactured home with white trim, white skirting and a low gable roof: a
// stained timber deck with spindle rails, lattice and side steps reaches the
// orange-red door;
// white-trimmed sashes either side and a big window toward the south end,
// one sash in the south end. Flower beds and a wagon wheel in front.
scwSurvey('Samuel Street', [-198.93, 3255.13], [
  [259344817, [1559, 1565, 378], {
    style: { ...scwHouse('#4f575e', '#5e5f61', '#efefeb'), wall: 'wood' },
    fit: { ...scwBase('metal', '#ecece6', .7),
      parts: [scwGable({ c: [-184.7, 3239.88], w: 15.913, d: 6.364, angle: -.163, eave: 3.3, ridge: 4.12, datum: 227.53 })] },
    add: [scwSash(.06, .9, null, .9, 1.1), scwSash(.46, 1.0, null, .9, 1.1), scwDoor(.585, '#c4492c', .7),
      scwSash(.885, 1.3, null, .85, 1.2), scwSash(.66, 1.0, null, .9, 1.1, 'right'),
      scwPorch(.18, .72, 2.2, 'none', 0, { railing: true, colour: '#8b6f52', deckColour: '#8b6f52', skirt: 'lattice',
        skirtColour: '#8b6f52', stepSide: 'left' }),
      scwDrain(.64), scwDrain(.995)],
    planting: [scwBed(.12, 2.4, 1.1, 5, '#e07a3a'), scwBed(.8, 3.2, 1.0, 6, '#9a6fd0')],
  }],
]);

// From the 1564 position (378 from Washington). White vinyl gable ranch with
// the ridge along Samuel and black shutters: two shuttered sashes, a glazed
// door on a concrete stoop with a timber rail, and a shuttered double
// window; walk-out block base at the south end, wishing well on the lawn.
scwSurvey('Samuel Street', [-198.93, 3255.13], [
  [662854980, [1564, 378], {
    style: { ...scwHouse('#f0f0ec', '#a9aaa8'), roof: 'gable' },
    fit: { ...scwBase('block', '#9c9a94', .3),
      parts: [scwRoof({ c: [-222.7, 3242.5], w: 14.9, d: 9.4, angle: .027, type: 'gable', ridgeDir: .027, eave: 2.45, ridge: 4.0, datum: 225.9 })] },
    add: [scwSash(.18, .85, '#202022', .9, 1.15), scwSash(.39, .85, '#202022', .9, 1.15), scwDoor(.52, '#efefea', .45),
      scwPorch(.46, .6, 1.3, 'none', 0, { stepRails: true, stepRailColour: '#8a5a3a', concreteColour: '#a9a7a0' }),
      scwSash(.7, 1.5, '#202022', .9, 1.15), scwDrain(.005), scwDrain(.995)],
  }],
]);

// From the 1570 position (1573 / 1567 at an angle). Pale blue-grey vinyl
// hip-roof ranch: a green-shuttered sash on the set-back south part, a
// covered porch with timber posts, rails, lattice and steps in front of a
// double window and the storm door, then a three-part picture window.
scwSurvey('Samuel Street', [-201.74, 3201.45], [
  [67550129, [1570, 1573, 1567], {
    style: { ...scwHouse('#cfd8da', '#6f7072'), roof: 'hip' },
    fit: scwBase('block', '#b0aea6', .5),
    add: [scwSash(.13, .8, '#3d5a4a', .9, 1.15),
      scwPorch(.31, .55, 2.0, 'shed', 3, { railing: true, colour: '#7b5638', postColour: '#7b5638', deckColour: '#7b5638',
        skirt: 'lattice', skirtColour: '#7b5638', roofColour: '#6f7072', roofRise: .4, stepAt: .8 }),
      scwSash(.43, 1.3, null, .9, 1.15), scwDoor(.52, '#ecece6', .5), scwPicture(.8, 2.0, .8, 1.3), scwDrain(.995)],
  }],
]);

// From the 1588 position (1574 up the street). Red brick with a Tudor street
// gable: white stucco between grey timbers above a blank brick wall; lower
// rear ell behind. The railed deck off the north side is not modelled.
scwSurvey('Samuel Street', [-202.37, 3135.33], [
  [186400453, [1588, 1574], {
    style: { ...scwBrick('#8e4a3c', '#6b6b6b'), roof: 'gable', wall2: { material: 'stucco', colour: '#ecebe4', where: 'gables' } },
    fit: { ...scwBase('block', '#8c8a85', .25),
      blankFaces: ['front'], gableTimber: { colour: '#6c6f70', layout: 'vertical', centres: [[-223.6, 3140.55]] },
      parts: [
        scwRoof({ c: [-223.6, 3140.55], w: 18.1, d: 11.2, angle: 1.571, type: 'gable', ridgeDir: 1.571, eave: 2.45, ridge: 5.2, datum: 227.65 }),
        scwRoof({ c: [-228.95, 3148.95], w: 6.9, d: 5.5, angle: 1.571, type: 'hip', ridgeDir: 1.571, eave: 2.45, ridge: 4.0, datum: 227.65 })] },
    add: [scwDrain(.33), scwDrain(.995)],
  }],
]);

// From the 1589 position (1590 at an angle). Pale grey vinyl ranch with a low
// gable to the south and a full-width front porch: brown-stained deck,
// rails and skirt under a grey shed roof, sashes and the door behind.
scwSurvey('Samuel Street', [-202.37, 3135.33], [
  [558215682, [1589, 1590], {
    style: scwHouse('#c4c7c6', '#6a6a6a'),
    fit: scwBase('block', '#a8a69f', .55),
    add: [scwPorch(.01, .99, 2.4, 'shed', 5, { railing: true, colour: '#6b3f2a', postColour: '#6b3f2a', deckColour: '#6b3f2a',
        skirtColour: '#6b3f2a', roofColour: '#6a6a6a', roofRise: .45, stepAt: .55 }),
      scwSash(.14, .9, null, .9, 1.15), scwSash(.34, .9, null, .9, 1.15), scwDoor(.62, '#efefea', .5), scwSash(.82, .9, null, .9, 1.15)],
  }],
]);

// From the 1591 position (1592 at an angle). Pale yellow vinyl ranch behind
// a chain-link fence, grey shingle gable to Samuel: a charcoal-shuttered sash,
// the white door and a second shuttered sash in the street gable; four
// sashes along the north side.
scwSurvey('Samuel Street', [-200.53, 3105.26], [
  [41980502, [1591, 1592], {
    style: scwHouse('#efe6b4', '#7c7e80'),
    fit: scwBase('block', '#a6a49c', .3),
    add: [scwSash(.2, .8, '#4a4d52', .9, 1.15), scwDoor(.6, scwWhite, .45), scwSash(.85, .8, '#4a4d52', .9, 1.15),
      ...scwLights('left', [.08, .24, .46, .79], .75, .95, 1.05)],
  }],
]);

// From the 1593 position (1594 at an angle). Pale grey vinyl house with a
// tall grey block base on the falling north end: two sashes and a round
// vent in the north gable; a small front gable in tan boards over the entry
// with timber steps and rails.
scwSurvey('Samuel Street', [-201.25, 3074.33], [
  [26833866, [1593, 1594], {
    style: scwHouse('#c9ccce', '#7b7d7f'),
    fit: scwBase('block', '#8f8d88', .6),
    add: [scwDoor(.51, scwWhite, .9), scwSash(.75, .9, null, .95, 1.15),
      scwPorch(.42, .6, 1.6, 'gable', 2, { roofRise: 1.0, gableMaterial: 'wood', gableColour: '#b8916a', gableFill: true, colour: '#6b4a33',
        postColour: '#6b4a33', deckColour: '#6b4a33', railing: true, stepRails: true, stepRailColour: '#6b4a33' }),
      scwSash(.36, .8, null, .95, 1.15, 'right'), scwSash(.7, .8, null, .95, 1.15, 'right'),
      { ...scwVent(.53, 4.0, 'right'), w: .4, h: .4 }],
  }],
]);

// ---------------------------------------------------------------- Second Street

// From the 2103 position (2100 / 2101 approach it). Navy-blue lap-sided
// house with white trim: the steep south gable has white rakes over a
// hipped front porch on white columns with blue-skirted rails; paired and
// single white sashes and a side entry along the east wall; the blue
// detached-looking garage at the back has a white overhead door.
scwSurvey('2nd Street', [495.81, 2239.08], [
  [1034817065, [2103, 2100, 2101], {
    style: scwHouse('#34466e', '#6c6d70', '#f2f2ee'),
    fit: { ...scwBase('block', '#8f8e8a', .45), parts: [
      scwGable({ c: [477.1, 2217.7], w: 18.7, d: 7.8, angle: .022, eave: 3.1, ridge: 5.9, datum: 237.637 }),
      scwRoof({ n: 352, c: [487.9, 2202.7], w: 10.8, d: 10.3, angle: .022, type: 'gable', ridgeDir: .022, eave: 2.3, ridge: 4.8, datum: 237.637 })] },
    add: [scwPorch(.0, .399, 2.4, 'shed', 3, { colour: scwWhite, postColour: scwWhite, roofColour: '#6c6d70', railing: true,
        skirtColour: '#34466e', deckColour: '#9a9892', postWidth: .22, roofRise: .45, stepAt: .5 }),
      scwSash(.12, .9, null, .9, 1.3), scwDoor(.28, scwWhite, .6), { ...scwSash(.2, .8, null, 3.3, .9), gable: true },
      scwGarage(.8, 2.7, scwWhite), scwDoor(.66, scwWhite, .3),
      scwSash(.19, 2.0, null, .9, 1.3, 'right'), scwSash(.34, .9, null, .9, 1.3, 'right'), scwDoor(.41, scwWhite, .6, 'right')],
  }],
]);

// From the 1198 position. White lap-sided cottage under a pale grey shingle
// roof with a brick flue: glazed door in the south part, a small front gable
// over a white triple window on a brick base, one more sash to the north;
// two small sashes and a double window in the south gable end.
scwSurvey('2nd Street', [-264.7, 2252.47], [
  [717805702, [1198], {
    style: scwHouse('#f0efea', '#b4b6b5'),
    fit: { ...scwBase('block', '#a9a79f', .35), parts: [
      scwRoof({ n: 269, c: [-287.8, 2231.9], w: 13.7, d: 9.6, angle: .02, type: 'gable', ridgeDir: .02, eave: 2.8, ridge: 4.2, datum: 228.112 }),
      scwRoof({ c: [-284.6, 2231.65], w: 3.4, d: 3.4, angle: .02, type: 'gable', ridgeDir: 1.59, eave: 2.8, ridge: 4.0, datum: 228.112 })] },
    add: [scwDoor(.175, '#efefe9', .45), scwSash(.53, 2.3, null, .85, 1.25), scwSash(.83, .9, null, .9, 1.2),
      { kind: 'cladding', face: 'front', u0: .4, u1: .66, material: 'brick', colour: '#8b4a3c', y0: -.08, y1: .6 },
      { ...scwVent(.53, 2.95), w: .35, h: .35 }, scwStack(.3, '#9a5a48'),
      scwSash(.2, .6, null, 1.2, .8, 'left'), scwSash(.45, .6, null, 1.2, .8, 'left'), scwSash(.78, 1.5, null, .9, 1.2, 'left')],
    planting: [scwBush(.06, 1.3, 1.7, '#4a6b32', 1.0), scwBush(.34, 1.0, .6), scwBush(.7, 1.6, .7)],
  }],
]);

// From the 1190 position, up the street past the grey two-storey. Small tan
// vinyl house with a white low-pitch metal gable roof, its gable end to the
// camera: a white door and narrow sash in the street (west) wall, a sash and
// a window air conditioner in the south gable wall, white corner trim.
scwSurvey('2nd Street', [-131.85, 2248.14], [
  [1042705260, [1190], {
    style: { ...scwMetalRoof('#d8c59c', '#ecedea'), roof: 'gable' },
    fit: { ...scwBase('concrete', '#b7b2a6', .2),
      parts: [scwGable({ c: [-118.57, 2212.78], w: 14.251, d: 8.251, angle: .012, eave: 2.49, ridge: 3.68, datum: 229.86 })] },
    add: [scwDoor(.58, '#f1f1ec', .3), scwSash(.77, .55, null, .95, 1.05), scwDrain(.99),
      scwSash(.43, .8, null, .9, 1.05, 'right'), scwSash(.72, .7, null, 1.0, .75, 'right'), scwVent(.5, 2.95, 'right', .4, .3)],
  }],
]);

// ---------------------------------------------------------------- Third Street

// From the 1183 position, at Hickory. Tall pale grey vinyl cottage with a
// steep shingled gable end to Third Street: a white-trimmed paired sash in
// that wall and a brick flue on the ridge behind; the east side is mostly
// behind a tree and the shrubs along the sidewalk. The survey marks the
// west wall as the front, so the street gable is the right face here.
scwSurvey('3rd Street', [-124.58, 2159.31], [
  [417944731, [1183], {
    style: { ...scwHouse('#e4e6e3', '#625c58'), roof: 'gable' },
    fit: { ...scwBase('concrete', '#b2aea5', .45),
      parts: [scwGable({ c: [-153.5, 2137.8], w: 12.8, d: 8.7, angle: 3.133, eave: 3.6, ridge: 6.2, datum: 231.114 })] },
    add: [scwSash(.455, .72, null, 1.0, 1.3, 'right'), scwSash(.545, .72, null, 1.0, 1.3, 'right'),
      scwSash(.3, .8, null, 1.0, 1.25, 'back'), scwSash(.7, .8, null, 1.0, 1.25, 'back'),
      scwStack(.3), scwDrain(.01, 'right'), scwDrain(.99, 'right')],
  }],
]);

// ---------------------------------------------------------------- Curtis Street

// From the 1963 position. Red-brick hip-roofed ranch with its long side to
// Curtis Street: a white-posted porch tucked under the roof across the middle,
// cream vertical siding above a brick wainscot behind it, a black glazed door,
// black-shuttered windows, concrete steps with a black rail, and a brick
// chimney behind the ridge.
scwSurvey('Curtis Street', [470.74, 2757.59], [
  [531868873, [1963], {
    style: { ...scwBrick('#7e5c4e', '#808184'), roof: 'gable' },
    fit: { ...scwBase('concrete', '#b9b5ab', .35),
      parts: [scwRoof({ c: [491.56, 2738.16], w: 18.751, d: 10.502, angle: 2.068, type: 'gable', ridgeDir: 2.068, eave: 3.37, ridge: 5.43, datum: 229.11 })] },
    add: [
      { kind: 'cladding', face: 'right', u0: .29, u1: .815, material: 'wood', vertical: true, colour: '#ece4c9', y0: 1.0, y1: 3.2 },
      scwSash(.127, 2.1, '#1d1d20', .95, 1.45, 'right'), scwSash(.375, 2.0, '#1d1d20', .95, 1.45, 'right'),
      scwDoor(.546, '#202022', .5, 'right'), scwSash(.704, 1.6, '#1d1d20', .95, 1.45, 'right'),
      scwSash(.904, 1.6, '#1d1d20', .95, 1.45, 'right'),
      scwPorch(.29, .815, 1.7, 'shed', 4, { face: 'right', postWidth: .16, colour: scwWhite, postColour: scwWhite,
        roofColour: '#808184', concreteColour: '#c4c0b6', stepAt: .5, stepRails: true, stepRailColour: '#1d1d20' }),
      scwStack(.66, '#8e4f40'), scwDrain(.005, 'right'), scwDrain(.995, 'right')],
  }],
]);

// ---------------------------------------------------------------- Not fitted
// Candidates looked at and left alone (photo numbers in brackets):
// Cowgill
//   644443268 [1695 1696 361] open arched steel carport behind chain-link, not a house.
//   752068510 [1452 1449] outline joins a one-storey house and a two-storey garage
//     apartment into one hipped block; needs splitting before it can be fitted.
//   714803796 [1457 1455 1459] the tan side-gabled house with the deck reads mirrored
//     against this outline from 1455 and 1459, and 1457's pose cannot see its north
//     wall face-on as the photo does; which wall carries the deck is unresolved.
//   421266971 [1430] mostly behind trees; only a porch post and roof edge show.
//   546885495 [1694 1698] white outbuilding mostly hidden behind 401's sunroom.
//   111608994 [1453] behind a privacy fence and tree.   594689172 [1460] behind trees.
//   439719308 [1461] open carports in front hide the house.   145683280 [1458 1459] far
//     and partly hidden.   Garages 764191716 799295952 548871537 778139563 632906058
//     1064231936 823004030 (a white single-wide kinded garage) are outbuildings.
// Samuel
//   111851019 [1550 1553] open carport.   331136580's outline is noted at its fit.
//   304511556 [1576] behind a large tree; only the north gable shows.
//   574633199 [1572] a corner of grey panel siding only.   160299913 [1599] behind a fence
//     and trees.   1057860507 [1476] hidden by a tree.   665620019 [1646] too far.
//   Garages 96389598 (red carport) 320825353 999459192 9366888 823001186.
// Second, Third and Curtis
//   939315002 [1180 1179] sits behind 351797120 (already fitted) in both views.
//   645028175 [1311] the stone-based white house in that view is 542254205 (fitted);
//     this one is the white metal garage behind it.
//   441080311 [2104 2105] Hess Heating & Cooling block building; 487811925 [2116] and
//     704196456 [1347] brick commercial; 534804400 [1308] gone (7th Heaven store, drawn by
//     dec21-south-photo-scenes.js);
//     783359249 [2024] urgent-care clinic; 120810302 [1197] Sargent's Glass. All kinded
//     house; left for a commercial pass.
//   885130797 [1184] behind a tree; only its porch gable shows.
//   600437424 [2115] 6081779 [2114] 698802556 [1181] 835555357 [1312] 433460797 [1294]
//     hidden by trees or clutter.   307131283 [1194] 223136250 [1276]
//     the building at the projected spot does not match the outline.
//   721354112 484988138 240284275 [396-399] behind trees.   803408716 513037793 [193]
//     65481096 [2106] 482820422 862354473 [727 728] 841739217 [2100]
//     661454033 [2127] 484841884 [2145] 957356456 [1287] 574434648 265391526 [1183 1185]
//     760580501 [1197] 338627988 [1965]: distant, oblique or obscured in their only
//     views; not fitted.   748493050 [241] storage and 645458828 [1305] (gone under the
//     7th Heaven store): dec21-south-photo-scenes.js.   378810876 [2027 2028]
//     auto shop: commercial.
//   Garages 195771887 724466856 354003258 303551665 209053503 950461636 903434061.

export const samuelCowgillIds = [...scwHomes.keys()];

export const samuelCowgillPass = {
  name: 'Samuel and Cowgill Streets (southwest)',
  fit(b) {
    const spec = scwHomes.get(b?.id);
    if (!spec || b.kind !== 'house' || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    return scwApplyStreetFit(b, spec);
  },
};
