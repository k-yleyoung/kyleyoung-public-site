// Walnut Street (west residential), Jackson to the south end, with the
// houses that face it. Chillicothe Street References 1132-1174, 1259-1285
// and 1482; the first listed view is the principal one. The houses keep the
// measured footprints; a fit's roof parts replace the scan's where the photos
// show a different ridge (street gables, cross gables, a low hip, flat roofs).
// West side (x -76..-55) fronts east, east side (x -32..-9) fronts west.
// u runs from the viewer's left while facing each wall.
import { frontage as wnwFrontage, applyStreetFit as wnwApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, sash as kitSash, vent, porch as kitPorch, door as kitDoor, lights } from './photo-kit.js';

const { white: wnwWhite, sash: wnwSash, door: wnwDoor, lamp: wnwLamp, drain: wnwDrain, porch: wnwPorch,
  garage: wnwGarage, bed: wnwBed, bush: wnwBush, siding: wnwSiding } = wnwFrontage;

const wnwPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const wnwFootpath = path => wnwPave(path, path.map(() => 1.0));
const wnwDrive = (path, width, material = 'concrete') => wnwPave(path, path.map(() => width), material);
const wnwLights = (face, us, w = .86, y = .95, h = 1.25, shutters = null) => us.map(u => wnwSash(u, w, shutters, y, h, face));
const wnwVent = (u, y, face = 'front', w = .5, h = .5) => ({ kind: 'gable-vent', face, u, y, w, h, colour: wnwWhite });
const wnwStack = (pos, aboveRoof, colour = '#8c4a3a', material = 'brick', w = .62, d = .56) => ({ kind: 'chimney', pos,
  aboveRoof, w, d, material, colour, capColour: '#8f8b84' });
const wnwBrickBase = (u0, u1) => ({ kind: 'cladding', u0, u1, material: 'brick', colour: '#7c4b3c', y0: -.08, y1: 1.1 });
const wnwBase = (material, colour, height) => ({ foundation: { height, material, colour } });

const wnwHomes = new Map();
function wnwSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) wnwHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// Between Ann and Elm, east side, from the 1168-1174 positions.
wnwSurvey('Walnut Street', [-43.52, 2091.93], [
  // Khaki lap-sided cottage under a brown pyramid roof. Large sash, a
  // storm-doored entry and a small sash on the front behind a dark-stained
  // deck with black balusters; three tall sashes along the north wall.
  [305962133, [1168, 1170], {
    style: wnwSiding('#cdc49f', '#86604f'),
    fit: wnwBase('block', '#77746d', .45),
    add: [wnwSash(.19, 1.05, null, .75, 1.45), wnwDoor(.44, '#ecebe6', .55), wnwLamp(.52), wnwSash(.64, .8, null, .95, 1.25),
      wnwPorch(.25, .98, 1.7, 'none', 0, { railing: [0, .86], railPattern: 'open', colour: '#2b2826', deckColour: '#4d4038',
        stepRailColour: '#2b2826' }),
      wnwDrain(.01), wnwDrain(.99), ...wnwLights('left', [.33, .66, .9], .7, .9, 1.45)],
    driveway: wnwDrive([[-20, 2081.5], [-30, 2081.5], [-38.6, 2081.5]], 3.2, 'gravel'),
    entryWalk: wnwFootpath([[-30.2, 2077.2], [-34.5, 2077.2], [-38.6, 2077.2]]),
  }],
  // No. 315: pale grey vinyl, front gable with a round vent over a full-width
  // porch on three stained posts, stained balusters and a lattice skirt.
  // Paired sashes with burgundy shutters either side of the dark door.
  [774577008, [1170, 1171, 1168], {
    style: wnwSiding('#c9cbc8', '#4f5254'),
    fit: { ...wnwBase('concrete', '#9a978f', .45),
      parts: [{ c: [-19.7, 2091.4], w: 16.98, d: 12.2, angle: 1.44, type: 'gable', ridgeDir: 1.44,
        eave: 3.22, ridge: 5.92, datum: 233.26, continuous: true }] },
    add: [wnwPorch(.02, .98, 2.0, 'shed', 3, { railing: [.12, 1], postWidth: .2, roofRise: .25, colour: '#86583d',
        postColour: '#7a4c33', roofColour: '#4f5254', deckColour: '#86583d', skirt: 'lattice', skirtColour: '#8a5b40',
        stepRailColour: '#86583d' }),
      wnwSash(.24, 1.7, '#5a2a2b', .85, 1.4), wnwDoor(.39, '#5b2a25', .6), wnwLamp(.46), wnwSash(.66, 1.6, '#5a2a2b', .85, 1.4),
      wnwVent(.5, 4.25, 'front', .55, .45), wnwDrain(.01), wnwDrain(.99),
      ...wnwLights('left', [.3, .6, .85]), ...wnwLights('right', [.25, .55, .8])],
    planting: [wnwBush(.93, 1.5, 1.0, '#4c6a33', 2.4)],
    driveway: wnwDrive([[-13, 2083.2], [-30, 2083.2], [-38.6, 2083.2]], 3.0, 'gravel'),
    entryWalk: wnwFootpath([[-31.2, 2087.6], [-35, 2087.6], [-38.6, 2087.6]]),
  }],
  // No. 313: cream lap siding, front gable with a smaller gable ahead of it,
  // brick chimney with a black cap on the ridge. Hipped porch on white
  // tapered columns across the front with natural wood rails, dark skirt and
  // steps at the south end. North wall: a pair, a single and a cross gable.
  [713925186, [1171, 1174, 1170], {
    style: wnwSiding('#e2d8bf', '#7f8285', '#efeadc'),
    fit: { ...wnwBase('concrete', '#8f8a80', .5),
      parts: [{ c: [-18.8, 2106.6], w: 18.03, d: 8.48, angle: -1.76, type: 'gable', ridgeDir: -1.76,
        eave: 3.49, ridge: 5.87, datum: 232.65, continuous: true }] },
    add: [wnwPorch(0, 1, 2.2, 'shed', 4, { railing: [0, .78], postWidth: .26, roofRise: .55, colour: '#c9a57f',
        postColour: '#f0ebdc', roofColour: '#7f8285', deckColour: '#a98a6a', skirtColour: '#4f4237',
        stepRailColour: '#c9a57f', postBase: { colour: '#efe9da', material: 'siding', width: .44, height: .95 } }),
      wnwSash(.2, .9, null, .9, 1.35), wnwDoor(.55, '#f0ebdc', .45), wnwSash(.82, .9, null, .9, 1.35),
      wnwVent(.5, 4.3, 'front', .45, .3),
      wnwStack([-16.8, 2106.6], 1.0, '#9b4a3a'), wnwDrain(.01), wnwDrain(.99),
      wnwSash(.24, .95, null, .9, 1.2, 'left'), wnwSash(.37, .6, null, .9, 1.35, 'left'), wnwSash(.42, .6, null, .9, 1.35, 'left'),
      wnwSash(.65, .75, null, .9, 1.3, 'left'), wnwSash(.81, .8, null, .9, 1.3, 'left'),
      ...wnwLights('right', [.3, .55, .8], .8, .9, 1.3)],
    planting: [wnwBush(.15, 1.6, 1.3, '#4a6731', 2.6), wnwBush(.62, .7, .5, '#557236', 2.4)],
    entryWalk: wnwFootpath([[-31, 2110.5], [-35, 2110.5], [-38.6, 2110.5]]),
  }],
]);

// Between Ann and Elm, west side, from the 1169 position.
wnwSurvey('Walnut Street', [-42.93, 2061.47], [
  // Long grey-vinyl duplex ranch: the south unit's railed porch, sash, white
  // storm door with a lantern and a second sash; two single white garage
  // doors in the middle; the north unit's door and small sash.
  [911526859, [1169, 1163], {
    style: wnwSiding('#c3c6c4', '#9a9993'),
    fit: wnwBase('concrete', '#a19d94', .3),
    add: [wnwPorch(0, .29, 1.6, 'shed', 2, { railing: [0, .48], railPattern: 'open', postWidth: .12, roofRise: .2,
        colour: '#a59a8a', postColour: '#a59a8a', roofColour: '#9a9993', concreteColour: '#b2ada3' }),
      wnwSash(.06, 1.1, null, .85, 1.3), wnwDoor(.128, '#efefea', .55), wnwSash(.21, 1.3, null, .85, 1.3),
      wnwGarage(.387, 2.75, wnwWhite), wnwGarage(.566, 2.7, wnwWhite),
      wnwDoor(.745, '#efefea', .55), wnwLamp(.79), wnwSash(.845, .8, null, 1.05, 1.1),
      wnwDrain(.01), wnwDrain(.99), ...wnwLights('left', [.35, .7]), ...wnwLights('right', [.3, .7])],
    driveway: wnwDrive([[-60.5, 2046], [-52, 2046], [-47.6, 2046]], 6.0),
    entryWalk: wnwFootpath([[-58.3, 2058.8], [-53, 2058.8], [-47.6, 2058.8]]),
  }],
]);

// North-west corner of Ann, from the 1163 position looking south-west.
wnwSurvey('Walnut Street', [-43.54, 2005.9], [
  // Greige vinyl, brown-grey roof. Front-gable porch at the street end on
  // round white columns over block piers; the long north wall has two sashes
  // with black shutters and a third on the low rear wing. The scan's garage
  // corner is the porch end; the south recess is hidden by the tree.
  [593997926, [1163, 1165], {
    style: wnwSiding('#cbc3af', '#857c71'),
    fit: { ...wnwBase('block', '#8b8378', .45), parts: sections(-0.0038, 235.15, [-67.06, 2027.51, 9.3, 18.4, 3, 5.5, 'gable', 'd'], [-64.91, 2029, 12.3, 8.5, 3.2, 6]) },
    add: [wnwPorch(.3, 1, 2.4, 'gable', 3, { postWidth: .24, postShape: 'round', colour: wnwWhite, roofRise: 1.35,
        gableSiding: true, concreteColour: '#9c958b', stepAt: .2,
        postBase: { colour: '#7f766b', material: 'block', width: .5, height: .95 } }),
      wnwDoor(.62, '#f1efe8', .5), wnwSash(.86, .8, null, .95, 1.25),
      wnwSash(.111, .82, '#1f2224', .95, 1.35, 'right'), wnwSash(.42, .82, '#1f2224', .95, 1.35, 'right'),
      wnwSash(.79, .7, '#1f2224', .95, 1.2, 'right'), wnwDrain(.01, 'right'), wnwDrain(.66, 'right'),
      kitSash(.35, .8, null, .95, 1.25), vent(.5, 4.3)],
    planting: [wnwBush(.5, 1.1, .7, '#4b6630', 1.2)],
    driveway: wnwDrive([[-62, 2017.5], [-54, 2017.5], [-48.2, 2017.5]], 3.4),
    entryWalk: wnwFootpath([[-53.0, 2026.0], [-50.5, 2026.0], [-48.2, 2026.0]]),
    outline: [[-60.63, 2035.04], [-69.13, 2035.17], [-69.25, 2031.97], [-76.15, 2032.1], [-76.28, 2023.1], [-57.88, 2022.83], [-57.85, 2032.23], [-60.64, 2032.34]],
  }],
]);
// Between Elm and Third, west side, from the 1172-1173 positions.
wnwSurvey('Walnut Street', [-43.52, 2091.93], [
  // No. 312: buff ashlar stone under a brown hip roof. Paired sash with an
  // AC unit, a triple sash and the house sign; the north corner is an inset
  // porch on a concrete slab with a storm door and a single sash.
  [135604803, [1172, 1169], {
    style: { ...wnwSiding('#bfae8e', '#87715f'), wall: 'stone' },
    fit: wnwBase('concrete', '#8f8a80', .3),
    add: [wnwSash(.21, 1.75, null, .95, 1.1), wnwSash(.495, .82, null, .8, 1.3), wnwSash(.554, .82, null, .8, 1.3), wnwSash(.613, .82, null, .8, 1.3),
      wnwDoor(.84, '#efeee8', .5), wnwSash(.905, .85, null, .95, 1.1),
      wnwPorch(.8, 1, 1.4, 'none', 1, { postAt: .94, postWidth: .14, colour: '#7b6553', concreteColour: '#a29d94' }),
      wnwDrain(.01), ...wnwLights('right', [.3, .6], .8, .95, 1.1)],
    entryWalk: wnwFootpath([[-57.2, 2094.8], [-53, 2094.8], [-48.2, 2094.8]]),
  }],
]);

wnwSurvey('Walnut Street', [-43.52, 2121.38], [
  // No. 306: dark red-brown board siding, brown roof with a stone chimney at
  // the south end. Full-width porch under the eave with tan limestone
  // half-walls and two full piers either side of the steps; a gridded pair
  // left and a white storm door.
  [360401945, [1173, 1172], {
    style: { ...wnwSiding('#6b3c30', '#8a6c5c'), wall: 'wood' },
    fit: wnwBase('stone', '#b9a78a', .5),
    add: [wnwPorch(.03, 1, 2.3, 'shed', 2, { colour: '#c8b796', solidRail: true, railing: true, postWidth: .34,
        postTrim: false, roofRise: .3, roofColour: '#8a6c5c', concreteColour: '#9b9890', stepAt: .42 }),
      wnwSash(.175, 1.3, null, .95, 1.25), wnwDoor(.37, '#efeee8', .5), wnwSash(.64, 1.1, null, .95, 1.25),
      { kind: 'chimney', at: 'left-end', u: .84, w: .85, d: .6, datum: 231.68, height: 5.1, material: 'stone', colour: '#b3a284', capColour: '#8f8b84' }, wnwDrain(.02)],
    entryWalk: wnwFootpath([[-55.1, 2118.1], [-51, 2118.1], [-48.2, 2118.1]]),
  }],
]);

// South of Third, west side, from the 1281-1285 positions.
wnwSurvey('Walnut Street', [-44.12, 2214.42], [
  // No. 206: white vinyl ranch under a red standing-seam roof. Two sashes
  // with maroon shutters, the storm door with a lantern and a triple sash;
  // a stained deck with a ramp and flower beds along the front.
  [1006138462, [1281, 1285], {
    style: { ...wnwSiding('#e4e6e2', '#b4383b'), roofMaterial: 'metal', metalPanelWidth: .42 },
    fit: wnwBase('concrete', '#a09c94', .35),
    add: [wnwSash(.137, .95, '#6d2a2d', .95, 1.3), wnwSash(.40, .95, '#6d2a2d', .95, 1.3),
      wnwDoor(.603, '#efefea', .55), wnwLamp(.655),
      wnwSash(.735, .7, null, .95, 1.3), wnwSash(.795, .7, null, .95, 1.3), wnwSash(.855, .7, null, .95, 1.3),
      wnwPorch(.5, .76, 1.8, 'none', 0, { railing: true, colour: '#8b5a3c', deckColour: '#8b5a3c', stepAt: .45,
        stepRailColour: '#8b5a3c' }),
      wnwDrain(.01), wnwDrain(.99), ...wnwLights('left', [.4, .75]), ...wnwLights('right', [.3, .7])],
    planting: [wnwBed(.2, 3.4, .9, 4, '#c2455a'), wnwBush(.47, 1.3, .8, '#4a6a31', 1.2), wnwBush(.95, 1.4, 2.4, '#3f5a2c', 1.0)],
    entryWalk: wnwFootpath([[-58.6, 2208.9], [-53, 2208.9], [-48.4, 2208.9]]),
  }],
  // White painted siding with black trim and black window frames, a black
  // gable at the north end. Hipped porch on white stuccoed piers with a
  // natural wood rail; on the south wall a narrow sash and a black bay.
  [626278484, [1283, 1284], {
    style: wnwSiding('#ecebe6', '#4b4a4c', '#26262a'),
    fit: wnwBase('concrete', '#c9c6bf', .55),
    add: [{ ...wnwSash(.08, .75, null, .95, 1.35), frame: '#1f1f21' },
      wnwPorch(.5, 1, 2.3, 'shed', 3, { colour: wnwWhite, postColour: wnwWhite, postWidth: .14, railing: [.3, 1],
        railPattern: 'open', roofColour: '#4b4a4c', concreteColour: '#a4a098',
        postBase: { colour: '#e8e6e0', material: 'stucco', width: .5, height: .95, toGrade: true } }),
      wnwDoor(.62, '#26262a', .5), { ...wnwSash(.81, .5, null, 1.2, .9), frame: '#1f1f21' },
      { ...wnwSash(.93, .8, null, .95, 1.35), frame: '#1f1f21' },
      { ...wnwSash(.23, .4, null, .95, 1.4, 'right'), frame: '#1f1f21' },
      { ...wnwSash(.55, 2.4, null, .8, 1.5, 'right'), frame: '#1f1f21' },
      { kind: 'chimney', at: 'ridge', u: .55, material: 'stucco', colour: '#d8d5ce', capColour: '#8f8b84' },
      wnwDrain(.01), wnwDrain(.99)],
    planting: [wnwBush(.98, 1.4, .9, '#4f6b33', 1.4)],
    entryWalk: wnwFootpath([[-31.5, 2205.6], [-36, 2205.6], [-39.4, 2205.6]]),
  }],
]);

wnwSurvey('Walnut Street', [-42.45, 2184.59], [
  // No. 215: white vinyl, side-gable roof with a central cross gable. Full
  // porch on black tapered posts over rough concrete-block piers with a
  // black fascia band, white skirting and wooden steps at the middle.
  [173510048, [1284, 1283], {
    style: wnwSiding('#eceee9', '#5f5e5c'),
    fit: { ...wnwBase('block', '#8b8577', .55),
      parts: [{ c: [-22.4, 2188.7], w: 11.255, d: 9.001, angle: 1.59, type: 'gable', ridgeDir: .02,
        eave: 3.81, ridge: 6.22, datum: 232.13, continuous: true },
      { c: [-25.3, 2188.3], w: 5.6, d: 3.1, angle: 1.59, type: 'gable', ridgeDir: 1.59,
        eave: 3.81, ridge: 5.25, datum: 232.13, continuous: true }] },
    add: [wnwPorch(.02, 1, 2.3, 'shed', 4, { colour: wnwWhite, postColour: '#2b2b2d', postWidth: .26, roofRise: .35,
        roofColour: '#5f5e5c', concreteColour: '#9e9a92', skirtColour: wnwWhite, stepAt: .51,
        postBase: { colour: '#8b8577', material: 'block', width: .55, height: .95, toGrade: true } }),
      wnwSash(.17, .55, null, 1.0, 1.35), wnwSash(.25, .55, null, 1.0, 1.35),
      wnwDoor(.45, '#f1f0ea', .5), wnwSash(.66, .55, null, 1.0, 1.35),
      wnwSash(.88, .8, null, 1.0, 1.3), wnwDrain(.02), wnwDrain(.985),
      ...wnwLights('left', [.4, .75]), ...wnwLights('right', [.3, .7])],
    entryWalk: wnwFootpath([[-30.4, 2188.4], [-35, 2188.4], [-39.2, 2188.4]]),
  }],
  // No. 212: cream vinyl under a grey roof. Split-level end with brick below
  // and blue-grey shutters, then the storm door beside a brick pier, a
  // picture window with shutters and a white single garage door.
  [266755833, [1285, 1281], {
    style: wnwSiding('#e6dfc2', '#6f6f6e'),
    fit: wnwBase('concrete', '#9d9990', .3),
    add: [wnwBrickBase(0, .5), wnwSash(.1, .8, '#6c7f8e', 1.35, 1.0), wnwSash(.255, .8, '#6c7f8e', 1.35, 1.0),
      wnwSash(.215, .7, null, .3, .6),
      wnwDoor(.593, '#eef0ee', .5), { kind: 'cladding', u0: .62, u1: .66, material: 'brick', colour: '#7c4b3c', y0: -.08, y1: 2.3 },
      wnwSash(.764, 1.6, '#6c7f8e', .85, 1.25), wnwGarage(.895, 2.5, '#efefea'),
      wnwDrain(.01), wnwDrain(.99), ...wnwLights('right', [.3, .7])],
    planting: [wnwBush(.66, .9, 1.7, '#3d5a2a', .9), wnwBush(.875, .9, 1.9, '#3d5a2a', .9), wnwBed(.75, 3.2, .8, 4, '#d9a441')],
    driveway: wnwDrive([[-58.8, 2188.3], [-53, 2188.3], [-48.4, 2188.3]], 3.4),
    entryWalk: wnwFootpath([[-58.3, 2192.9], [-55, 2190.5], [-53, 2190.5]]),
  }],
]);

// First to Second Street, from the 1267-1270 positions.
wnwSurvey('Walnut Street', [-44.99, 2278.58], [
  // No. 116: grey-green lap siding over a red brick wainscot, front gable.
  // Paired sash with black shutters, the black door in a brick-lined entry,
  // a narrow sash and a large single window; boxwood hedges along the front.
  [316536733, [1270, 1267], {
    style: wnwSiding('#a7a592', '#5f5e5a'),
    fit: wnwBase('brick', '#7e4434', .3),
    add: [{ kind: 'cladding', u0: 0, u1: 1, material: 'brick', colour: '#7e4434', y0: -.08, y1: .95 },
      { kind: 'cladding', u0: .43, u1: .47, material: 'brick', colour: '#7e4434', y0: .95, y1: 2.45 },
      { kind: 'cladding', u0: .64, u1: .68, material: 'brick', colour: '#7e4434', y0: .95, y1: 2.45 },
      wnwSash(.20, 1.72, '#232325', 1.0, 1.25), wnwDoor(.555, '#2a2826', .55),
      wnwSash(.745, .5, null, 1.0, 1.25), wnwSash(.86, .95, null, 1.0, 1.3), wnwDrain(.01), wnwDrain(.99),
      ...wnwLights('left', [.35, .7]), ...wnwLights('right', [.3, .7])],
    planting: [wnwBush(.06, 1.5, .8, '#4f6a32', .8), wnwBush(.27, 2.4, .8, '#4f6a32', .8), wnwBush(.66, 1.8, .7, '#4f6a32', .8)],
    entryWalk: wnwFootpath([[-58.4, 2282.8], [-53, 2282.8], [-48.6, 2282.8]]),
  }],
  // No. 115: cream vinyl, front gable with a lower gabled porch on square
  // posts; a new natural-wood deck and rail across the front with the steps
  // in the middle, a large window, a stained door with leaded glass and a pair.
  [958447814, [1269, 1268], {
    style: wnwSiding('#ebe1c4', '#5b4842'),
    fit: { ...wnwBase('concrete', '#9b978e', .5),
      parts: [{ c: [-20.4, 2279.8], w: 15.753, d: 8.256, angle: 1.72, type: 'gable', ridgeDir: 1.72,
        eave: 3.17, ridge: 4.91, datum: 235.69, continuous: true }] },
    add: [wnwPorch(.0, .6, 2.3, 'gable', 2, { colour: '#f1ead8', postWidth: .2, roofRise: 1.15, gableSiding: true,
        railing: [0, .68], deckColour: '#c9ad86', stepRailColour: '#c9ad86', roofColour: '#5b4842' }),
      wnwPorch(.6, .93, 2.3, 'none', 0, { colour: '#c9ad86', railing: [0, 1], deckColour: '#c9ad86', treadWidth: .2 }),
      wnwSash(.25, 1.25, null, .8, 1.4), wnwDoor(.472, '#9b5a32', .5), wnwSash(.735, 1.1, null, .9, 1.3),
      wnwVent(.5, 4.05, 'front', .4, .3), wnwDrain(.01), wnwDrain(.99),
      ...wnwLights('left', [.3, .6, .85]), ...wnwLights('right', [.3, .6, .85])],
    entryWalk: wnwFootpath([[-31.4, 2278.4], [-36, 2278.4], [-38.6, 2278.4]]),
  }],
  // No. 113: weathered white siding under a burgundy standing-seam roof,
  // side gables. North gable end with two sashes and an attic light; the
  // front has a sash under an aluminium awning and a small shed porch with
  // steps at the south end. Exposed block foundation.
  [532336667, [1269, 1268], {
    style: { ...wnwSiding('#e4e6e3', '#8d6a74'), roofMaterial: 'metal', metalPanelWidth: .42 },
    fit: { ...wnwBase('block', '#9a968e', .65), parts: sections(-3.131, 236.11, [-22.88, 2293.18, 8.6, 9.1, 3.2, 5.5], [-25.27, 2291.8, 6.1, 4.7, 3.2, 4.75, 'gable', 'd']) },
    add: [wnwSash(.05, .8, null, 1.0, 1.35), { ...wnwSash(.46, .85, null, 1.0, 1.4), awning: { colour: '#dddcd6' } },
      wnwPorch(.66, 1, 1.8, 'shed', 2, { colour: wnwWhite, railing: [0, .5], roofColour: '#6d3943', deckColour: '#8c8a84',
        stepRailColour: wnwWhite }),
      wnwDoor(.83, '#ecece6', .5),
      wnwSash(.18, .6, null, 1.0, 1.3, 'left'), wnwSash(.6, 1.0, null, 1.0, 1.3, 'left'),
      wnwVent(.5, 4.0, 'left', .45, .5), wnwDrain(.15), wnwDrain(.99)],
    entryWalk: wnwFootpath([[-29.5, 2296.0], [-34, 2296.0], [-38.4, 2296.0]]),
  }],
]);

wnwSurvey('Walnut Street', [-44.76, 2308.93], [
  // No. 108: cream lap siding, grey roof with a front gable at the north end.
  // Shed porch across the south part on white posts with white balusters and
  // brick-red steps; maroon shutters on every sash and a gable vent.
  [547265976, [1267, 1270], {
    style: wnwSiding('#e8e1c3', '#6f6c67'),
    fit: { ...wnwBase('brick', '#7b4537', .4), parts: sections(0.0102, 235.51, [-61.85, 2299.32, 5, 10.9, 3.6, 5.6, 'gable', 'd'], [-62.39, 2302.87, 7.1, 7.5, 3.6, 5.6], [-68.63, 2301.9, 8.1, 5.2, 2.8, 4.1, 'gable', 'd']) },
    add: [kitPorch(.01, .49, 2.1, 'shed', 3, { colour: wnwWhite, postWidth: .14, railing: [0, .66], roofRise: .35, roofColour: '#6f6c67', concreteColour: '#8a4b3d', stepMaterial: 'brick' }), kitSash(.25, .85, '#7a2a2d', .95, 1.4), kitDoor(.42, '#efefe9', .5), kitSash(.74, 1.35, '#7a2a2d', .95, 1.4), vent(.74, 4.3, 'front', .35, .4), kitSash(.55, .7, '#7a2a2d', .95, 1.4, 'left'), kitSash(.76, .7, '#7a2a2d', .95, 1.4, 'left'), kitSash(.11, .85, '#7a2a2d', .85, 1.45, 'right'), kitSash(.38, .85, '#7a2a2d', .85, 1.45, 'right'), kitSash(.64, .85, '#7a2a2d', .85, 1.45, 'right'), ...lights('back', [.3, .7])],
    planting: [wnwBed(.78, 3.2, .7, 4, '#d0566b')],
    entryWalk: wnwFootpath([[-54.6, 2301.6], [-51, 2301.6], [-48.4, 2301.6]]),
    outline: [[-71.27, 2305.82], [-71.19, 2297.93], [-67.19, 2297.97], [-67.18, 2296.87], [-56.48, 2296.98], [-56.53, 2301.78], [-58.93, 2301.75], [-58.98, 2306.35], [-66.18, 2306.28], [-66.17, 2305.88]],
  }],
]);

// Second to Third Street, east side, from the 1263 position.
wnwSurvey('Walnut Street', [-43.2, 2394.94], [
  // Two-storey taupe vinyl house under a brown side-gable roof, mostly behind
  // a large bush: upper sashes, a small shed entry roof with a pair beside the
  // door and wooden steps with rails. Windows right of u .5 are estimated.
  [744783736, [1263, 1264], {
    style: { ...wnwSiding('#8f8d80', '#9a6b52'), form: 'two-storey' },
    fit: wnwBase('concrete', '#9c988f', .4),
    add: [wnwSash(.03, .7, null, 3.4, 1.2), wnwSash(.185, .7, null, 3.4, 1.2), wnwSash(.385, .7, null, 3.4, 1.2),
      wnwSash(.62, .7, null, 3.4, 1.2), wnwSash(.82, .7, null, 3.4, 1.2),
      wnwSash(.27, 1.3, null, .95, 1.25), wnwDoor(.44, '#ecebe5', .5), wnwSash(.7, .9, null, .95, 1.3),
      wnwPorch(.09, .52, 1.6, 'shed', 2, { colour: '#8e7558', railing: [0, .45], deckColour: '#8e7558',
        stepRailColour: '#8e7558', roofColour: '#9a6b52' }),
      wnwDrain(.01), wnwDrain(.99)],
    planting: [wnwBush(.72, 4.5, 3.4, '#4d6c2f', 2.2)],
    entryWalk: wnwFootpath([[-28.4, 2373.5], [-33, 2373.5], [-38.6, 2373.5]]),
  }],
  // No. 71: greige lap siding under a grey hip roof with a hipped dormer and
  // a pair. Porch under the eave across the front on white corner columns
  // and cedar posts, wood deck, centred steps and a white storm door.
  [237173593, [1263, 1261], {
    style: wnwSiding('#ada698', '#8b8d8d'),
    fit: { ...wnwBase('concrete', '#9b978e', .45), roofOutline: [[-29.84, 2399.97], [-16.64, 2399.63], [-16.89, 2390.38], [-30.08, 2390.72]] },
    add: [wnwPorch(0, 1, 2.3, 'main', 4, { surveyedSupports: true, eave: 2.95, datum: 233.97, colour: wnwWhite, postColour: '#efefe9', postWidth: .16, roofRise: .3,
        roofColour: '#6f7173', deckColour: '#a88b6c', stepAt: .41, skirtColour: '#8b8b87' }),
      wnwSash(.25, 1.05, null, .9, 1.25), wnwDoor(.42, '#efefe9', .55), wnwSash(.64, 1.05, null, .9, 1.25),
      { kind: 'dormer', face: 'front', u: .44, style: 'hip', w: 3.1, wallHeight: 1.1, rise: .8, windowPanes: [2, 2] },
      wnwDrain(.01), wnwDrain(.99), ...wnwLights('left', [.3, .6]), ...wnwLights('right', [.3, .6])],
    driveway: wnwDrive([[-30.6, 2387.0], [-35, 2387.0], [-38.8, 2387.0]], 3.0, 'gravel'),
    entryWalk: wnwFootpath([[-32.2, 2394.5], [-36, 2394.5], [-38.8, 2394.5]]),
    outline: [[-27.78, 2390.67], [-27.54, 2399.92], [-16.64, 2399.63], [-16.89, 2390.38]],
  }],
]);

// Jackson to Clay, from the 1135-1150 positions.
wnwSurvey('Walnut Street', [-47.32, 1811.12], [
  // Square two-storey house at Clay, low hip roof with a bracketed white
  // cornice and a brick chimney. The Walnut wall has weathered grey
  // clapboard below and peeling tan boards above, a sash and a glazed door
  // under two awninged upper openings; the north wall is painted blue above.
  [729228714, [1136, 1144], {
    style: { ...wnwSiding('#c9b68e', '#6f7366', '#e6e1d3'), wall: 'wood', form: 'two-storey' },
    fit: { ...wnwBase('concrete', '#8e8a80', .3),
      parts: [{ c: [-72.2, 1821.1], w: 15.4, d: 8, angle: 1.55, type: 'hip', eave: 5.6, ridge: 7.4, datum: 238.977 }] },
    add: [{ kind: 'cladding', face: 'right', u0: 0, u1: .78, material: 'wood', colour: '#7d776b', y0: -.08, y1: 2.75 },
      { kind: 'cladding', face: 'back', u0: 0, u1: 1, material: 'wood', colour: '#536a85', y0: 3.0, y1: 5.3 },
      wnwSash(.21, 1.0, null, .9, 1.5, 'right'), wnwSash(.21, .75, null, 3.6, 1.25, 'right'),
      wnwDoor(.61, '#efeee8', .5, 'right'), wnwSash(.625, .75, null, 3.6, 1.25, 'right'),
      wnwPorch(.42, .82, 1.4, 'none', 0, { colour: '#8d8577', deckColour: '#8d8577', face: 'right', treadWidth: 1.2 }),
      wnwSash(.69, 1.5, null, .8, 1.6), wnwSash(.94, .5, null, 1.0, 1.6), wnwSash(.94, .5, null, 3.6, 1.2),
      wnwSash(.1, .5, null, 1.0, 1.2, 'back'), wnwSash(.36, .45, null, 1.0, 1.4, 'back'), wnwSash(.38, .4, null, 3.6, 1.3, 'back'),
      wnwStack([-71.4, 1821.1], .9, '#8a5444'), wnwDrain(.01, 'right'), wnwDrain(.99, 'right')],
    entryWalk: wnwFootpath([[-63.0, 1820.1], [-55, 1820.1], [-48.4, 1820.1]]),
  }],
  // Tan bungalow with a front gable, a gabled full-width porch on white
  // corner posts with a lattice skirt, three sashes along the south wall
  // and a red brick chimney.
  [46102237, [1137, 1144, 1132], {
    style: wnwSiding('#cbbd8c', '#a7a69d'),
    fit: { ...wnwBase('concrete', '#a29e95', .45),
      parts: [{ c: [-67.2, 1786.1], w: 15.744, d: 5.999, angle: -1.46, type: 'gable', ridgeDir: -1.46,
        eave: 3.46, ridge: 5.2, datum: 238.42, continuous: true }] },
    add: [wnwPorch(0, 1, 2.5, 'gable', 2, { colour: wnwWhite, postWidth: .2, roofRise: 1.25, gableSiding: true,
        skirt: 'lattice', skirtColour: wnwWhite, roofColour: '#a7a69d', concreteColour: '#a39f97', stepAt: .35 }),
      wnwSash(.2, 1.1, null, .95, 1.3), wnwDoor(.55, '#efeee8', .5), wnwVent(.5, 4.3, 'front', .4, .3),
      wnwSash(.23, .75, null, .95, 1.3, 'left'), wnwSash(.485, 1.5, null, .95, 1.3, 'left'), wnwSash(.79, 1.0, null, .95, 1.3, 'left'),
      wnwStack([-66.5, 1786.6], .9, '#9a4a3a'), wnwDrain(.01), wnwDrain(.99)],
    driveway: wnwDrive([[-61.5, 1781.2], [-55, 1781.2], [-48.6, 1781.2]], 3.0),
    entryWalk: wnwFootpath([[-57.3, 1786.7], [-53, 1786.7], [-48.6, 1786.7]]),
  }],
]);

wnwSurvey('Walnut Street', [-45.51, 1855.39], [
  // Taupe T1-11 cottage at the north-east corner of Clay: one storey (eaves
  // from 1139) under a steep roof, a gable end to Walnut, shingled gables, a
  // porch on white posts in the Clay-side notch with a cross gable and attic
  // window above, two brick chimneys and an exposed block foundation.
  [686030197, [1146, 1139], {
    style: { ...wnwSiding('#9e9081', '#6a6b6c'), wall2: { where: 'gables', material: 'siding', colour: '#ab9886' } },
    fit: { ...wnwBase('block', '#a9a69e', .55),
      parts: sections(-3.14, 239.98, [-28.98, 1823.41, 10.3, 8.4, 3.3, 7, 'hip'], [-32.03, 1824.1, 4.5, 3.7, 3.3, 5.8, 'gable', 'd']) },
    add: [wnwSash(.23, .85, null, .95, 1.15), wnwSash(.6, .7, null, .95, 1.15),
      wnwPorch(.13, .53, 2.0, 'shed', 3, { colour: wnwWhite, postWidth: .16, face: 'right', roofRise: .35,
        roofColour: '#6a6b6c', concreteColour: '#b9b5ab', stepAt: .9 }),
      wnwSash(.29, .7, null, .95, 1.2, 'right'), wnwDoor(.42, '#e9e6dd', .5, 'right'),
      wnwSash(.79, .9, null, .95, 1.15, 'left'),
      wnwStack([-28.2, 1820.9], .9, '#8a4c3c'), wnwStack([-29.6, 1825.2], 1.2, '#8a4c3c'),
      wnwDrain(.01), wnwDrain(.99)],
    planting: [wnwBush(.3, 1.8, 1.0, '#4a6a30', 2.4, 'right')],
    entryWalk: wnwFootpath([[-28.7, 1830.4], [-28.7, 1834], [-28.7, 1836.6]]),
    outline: [[-24.97, 1818.36], [-24.99, 1828.36], [-32.99, 1828.35], [-32.99, 1826.25], [-33.79, 1826.25], [-33.78, 1821.95], [-32.98, 1821.95], [-32.97, 1818.35]],
  }],
  // No. 456 on the Walnut side: white vinyl cape. A red door in a black
  // pointed surround beside a brick pier, a shuttered pair and sash, and a
  // natural-wood stoop and steps; the Clay gable has a shuttered pair above.
  [604461235, [1145, 1143], {
    style: wnwSiding('#ecede8', '#7d746a'),
    fit: { ...wnwBase('concrete', '#a3a098', .4),
      parts: [{ c: [-68.75, 1860.45], w: 9.15, d: 11.67, angle: 1.57, type: 'gable', ridgeDir: 0,
        eave: 3.2, ridge: 7.4, datum: 239.782, continuous: true }] },
    add: [wnwSash(.09, 1.4, null, .95, 1.3, 'left'),
      { kind: 'cladding', face: 'left', u0: .165, u1: .215, material: 'brick', colour: '#8a4535', y0: -.08, y1: 2.6 },
      { kind: 'cladding', face: 'left', u0: .27, u1: .39, material: 'wood', colour: '#1d1d1f', y0: .3, y1: 2.75 },
      wnwDoor(.33, '#c9302c', .55, 'left'), wnwSash(.555, .9, '#1f2022', .95, 1.3, 'left'),
      wnwPorch(.14, .47, 1.6, 'none', 0, { face: 'left', colour: '#b59a76', deckColour: '#b59a76', railing: [0, .35],
        stepRailColour: '#b59a76' }),
      { ...wnwSash(.3, 1.4, '#1f2022', 3.5, 1.1), gable: true }, wnwSash(.48, 1.2, '#1f2022', .95, 1.25), wnwDoor(.81, '#efeee8', .5),
      wnwDrain(.01, 'left'), wnwDrain(.99, 'left')],
    planting: [wnwBush(.66, 1.2, 1.4, '#3d5a2a', 1.0, 'left'), wnwBed(.25, 2.4, .7, 3, '#d8414b', .55)],
    entryWalk: wnwFootpath([[-62.4, 1862.4], [-55, 1862.4], [-48.6, 1862.4]]),
  }],
]);

wnwSurvey('Walnut Street', [-44.43, 1886.47], [
  // Cream vinyl house with flat roofs: a raised porch on brick piers under a
  // curved fascia, white posts and balusters, steps with rails at the north
  // end, a pair of sashes and a glazed door. The set-back flat-roofed upper
  // room is a raised flat part with step walls on the lower roof and a pair of
  // sashes facing Walnut (1150).
  [604568978, [1150, 1145], {
    style: wnwSiding('#e6e4d6', '#8d8b84'),
    fit: { ...wnwBase('brick', '#7b4a3c', .6),
      parts: [{ c: [-67.1, 1879.0], w: 12.76, d: 9.75, angle: 1.64, type: 'flat', eave: 3.7, ridge: 3.7, datum: 240.3 },
        { c: [-66.0, 1879.05], w: 6.0, d: 6.7, angle: 1.64, type: 'flat', eave: 5.5, ridge: 5.5, datum: 240.3,
          heading: 'compass', stepWalls: true }] },
    add: [wnwPorch(0, .64, 2.6, 'flat', 3, { colour: wnwWhite, postWidth: .2, railing: [0, .72], deckColour: '#8a8478',
        stepRailColour: wnwWhite, skirtColour: '#7b4a3c' }),
      wnwSash(.08, .6, null, .95, 1.3), wnwSash(.34, .75, null, .95, 1.4), wnwSash(.415, .75, null, .95, 1.4),
      wnwDoor(.58, '#ece9df', .5), wnwLamp(.645), { ...wnwSash(.73, .55, null, 1.2, .7), frame: '#6b5640' },
      wnwSash(.12, .5, null, 1.1, .9, 'right'), wnwDrain(.99),
      { ...wnwSash(.38, 1.3, null, 4.35, .8), panes: [2, 1], wallAt: [-63.0, 1880.5] }],
    entryWalk: wnwFootpath([[-57.0, 1878.4], [-52, 1878.4], [-48.4, 1878.4]]),
  }],
]);

wnwSurvey('Walnut Street', [-47.41, 1781.72], [
  // White three-bay garage on the corner lot: three green roll-up doors,
  // green fascia and a wide concrete apron to Walnut.
  [468961360, [1135, 1146], {
    style: { ...wnwSiding('#ecebe5', '#5d5e5a', '#3b5e4a'), form: 'ranch' },
    fit: wnwBase('concrete', '#b3afa6', .15),
    add: [wnwGarage(.285, 2.85, '#3f6b58'), wnwGarage(.552, 2.85, '#3f6b58'), wnwGarage(.819, 2.85, '#3f6b58'),
      wnwDrain(.01), wnwDrain(.99)],
    driveway: wnwDrive([[-30.3, 1785.3], [-35, 1785.3], [-40.2, 1785.3]], 12.0),
  }],
]);

// The storage lots at the south end, west side, from the 1261-1262 positions.
// Ribbed tan steel under low metal gables; the green roll-up doors face the
// aisles. Doors beyond those seen are continued at the measured spacing,
// and walls with no openings in the photos are kept blank. The aisles are
// entry walks rather than driveways so no car is parked between the rows.
const wnwSteel = (wall, roof, trim = wall) => ({ ...wnwSiding(wall, roof, trim), wall: 'metal', roofMaterial: 'metal', metalPanelWidth: .9 });
const wnwRollUps = (face, first, step, count, w = 2.4) =>
  Array.from({ length: count }, (_, i) => ({ ...wnwGarage(first + i * step, w, '#3d5c45', face), h: 2.2 }));
wnwSurvey('Walnut Street', [-43.2, 2394.94], [
  // Long storage row: blank east gable to Walnut, nine green roll-up doors
  // along the north aisle wall.
  [684214860, [1261, 1259, 1262], {
    style: wnwSteel('#bcb29b', '#cbc5b6'),
    fit: { ...wnwBase('concrete', '#b3afa6', .12), blankFaces: ['front', 'left', 'back'] },
    add: [...wnwRollUps('right', .055, .11, 9, 2.5), wnwDrain(.01), wnwDrain(.99)],
    entryWalk: wnwDrive([[-84, 2395.8], [-60, 2395.8], [-46.6, 2395.8]], 3.0),
  }],
  // Storage row across the aisle: green doors along its south wall and a
  // meter box on the blank east gable.
  [568669153, [1262, 1261], {
    style: wnwSteel('#bcb29b', '#cbc5b6'),
    fit: { ...wnwBase('concrete', '#b3afa6', .12), blankFaces: ['front', 'right', 'back'] },
    add: [...wnwRollUps('left', .054, .1105, 9), { kind: 'cladding', u0: .7, u1: .76, material: 'metal', colour: '#d2d3cf', y0: .9, y1: 1.5 },
      wnwDrain(.01), wnwDrain(.99)],
    // The concrete strip between this row and the pole barn.
    entryWalk: wnwDrive([[-72, 2385.55], [-60, 2385.55], [-46.6, 2385.55]], 3.0),
  }],
  // Pole barn: tan steel over a green wainscot with green trim and roof, a
  // wide sliding door, a white man door and a window on the Walnut gable.
  [64999899, [1262, 1265, 1266], {
    style: wnwSteel('#bdb49a', '#557352', '#2f5a3a'),
    fit: { ...wnwBase('concrete', '#b3afa6', .12), blankFaces: ['right', 'back'] },
    add: [{ kind: 'cladding', u0: 0, u1: 1, material: 'metal', colour: '#3d6a45', y0: -.08, y1: 1.05 },
      { kind: 'cladding', face: 'left', u0: 0, u1: 1, material: 'metal', colour: '#3d6a45', y0: -.08, y1: 1.05 },
      wnwDoor(.085, '#f1f0ec', 2.1), wnwSash(.265, .8, null, 1.15, 1.0),
      { ...wnwGarage(.69, 7.6, '#bdb49a'), h: 3.45, panels: [2, 1] },
      wnwSash(.765, 1.0, null, 1.2, .9, 'left'), wnwDrain(.01), wnwDrain(.99)],
    driveway: wnwDrive([[-53.6, 2374.7], [-50, 2374.7], [-46.6, 2374.7]], 7.0),
  }],
  // Small storage building with the company sign on its east gable and
  // roll-up doors along the north wall (two seen, the rest continued).
  [1057990085, [1261, 1259], {
    style: wnwSteel('#bcb29b', '#cbc5b6'),
    fit: { ...wnwBase('concrete', '#b3afa6', .12), blankFaces: ['front', 'left', 'back'] },
    add: [{ kind: 'cladding', u0: .28, u1: .62, material: 'metal', colour: '#f3f1ec', y0: 1.45, y1: 2.55 },
      ...wnwRollUps('right', .127, .103, 8, 2.3), wnwDrain(.01), wnwDrain(.99)],
    entryWalk: wnwDrive([[-81, 2409.4], [-60, 2409.4], [-46.4, 2409.4]], 4.0),
  }],
]);

// Skipped targets:
// - 772384786, 620407968, 137629916, 909470855, 329521647, 174180727,
//   826946724, 132074920: modelled by walnut-row.js (walnutRow fronts).
// - 963002211: faces Jackson; a one-storey south wing, a 1.5-storey cross
//   gable and a two-storey north block that the single scanned gable cannot
//   carry, and 1132 places it about 5 m from 1134.
// - 271276256, 876487715, 561521166, 930456218, 757791078, 722192093:
//   mostly behind trunks, canopy, bushes or a fence in every view.
// - 777705875: behind trees in 1482, the only close view; its scanned
//   front step does not match the visible wall.
// - 155171048, 349684545 (142, 145) and 510612339 (2008 views only): no
//   current clear photo. 323425334, 889037666, 1042230945, 459288268, 73201669:
//   detached garages. Ann, Bryan and Clay targets away from Walnut are left
//   for a later pass.

export const walnutWestPhotoIds = [...wnwHomes.keys()];

export function walnutWestPhotoFit(b) {
  const spec = wnwHomes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.walnutRow || b.fit?.streetReference) return b;
  const revised = wnwApplyStreetFit(b, spec);
  return revised === b ? b : revised;
}

export const walnutWestPass = {
  name: 'Walnut Street (west residential)',
  fit: walnutWestPhotoFit,
};
