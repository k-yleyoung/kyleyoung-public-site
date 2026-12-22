// Woodward Street between Polk and Calhoun. Chillicothe Street References
// 2488-2547; the first listed view is the principal one. The houses keep the
// measured footprints. Street-facing gables use revised scan sections.
// West side (x 823-837) fronts east, east side (x 855-870) fronts west.
// u runs from the viewer's left while facing each wall.
// Not fitted: 73896519 (the two-storey wall seen in 2513/2517 disagrees with
// the measured 2.9 m eave), 1018580715 (behind 1055776895 in every frame).
import { frontage as wdwFrontage, applyStreetFit as wdwApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, porch as kitPorch, sash as kitSash, door as kitDoor, pair, stack, lights, gableLight, three, boards } from './photo-kit.js';

const { white: wdwWhite, coal: wdwCoal, sash: wdwSash, door: wdwDoor, lamp: wdwLamp,
  drain: wdwDrain, porch: wdwPorch, picture: wdwPicture, garage: wdwGarage,
  bed: wdwBed, bush: wdwBush, row: wdwRow, siding: wdwSiding } = wdwFrontage;

const wdwPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const wdwFootpath = path => wdwPave(path, path.map(() => 1.0));
const wdwDrive = (path, width, material = 'concrete') => wdwPave(path, path.map(() => width), material);
const wdwLights = (face, us, w = .86, y = .95, h = 1.2) => us.map(u => wdwSash(u, w, null, y, h, face));
const wdwGableLight = (u, w, y, h, face = 'front') => ({ ...wdwSash(u, w, null, y, h, face), gable: true });
const wdwVent = (u, y, face = 'front') => ({ kind: 'gable-vent', face, u, y, w: .42, h: .46, colour: wdwWhite });
const wdwStack = (pos, datum, height, w = .62, colour = '#8c4a3a') => ({ kind: 'chimney', pos, datum, height, w, d: .56,
  material: 'brick', colour, capColour: '#9e9a92' });
const wdwMetal = (wall, roof) => ({ ...wdwSiding(wall, roof), roofMaterial: 'metal', metalPanelWidth: .4 });
const wdwBase = (material, colour, height) => ({ foundation: { height, material, colour } });

const wdwHomes = new Map();
function wdwSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) wdwHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// North end, from the 2502-2506 position (sites 567715435 and 301809902).
wdwSurvey('Woodward Street', [847.36, 1361.39], [
  // Grey vertical-panel metal dwelling, low gable with the ridge along the
  // street. Two windows on the east wall (the north one carries a window AC
  // unit), one window toward the west end of the north gable wall.
  // Small shrubs along the south half of the front; gravel drive to the south.
  [567715435, [2503, 2505, 2504, 2511], {
    style: wdwMetal('#a6aaa7', '#8b9193'),
    fit: wdwBase('concrete', '#9a978f', .18),
    add: [wdwSash(.24, .78, null, .95, 1.15), wdwSash(.62, .78, null, .95, 1.15),
      wdwSash(.85, .8, null, .95, 1.1, 'right'), wdwSash(.5, .8, null, .95, 1.1, 'left'),
      wdwVent(.5, 3.75, 'right'), wdwDrain(.01), wdwDrain(.99)],
    planting: [...wdwRow([.08, .2, .34], .7, .6, '#557236', .55), wdwBush(.92, .6, .5, '#4f6d36', .5)],
    driveway: wdwDrive([[831.6, 1384.6], [838.5, 1385.4], [845.2, 1385.6]], 3.0, 'gravel'),
  }],
  // Tan lap-sided cottage, dark grey shingles, brick chimney at the ridge.
  // Large north gable wall with three windows; the street front has a single
  // window on the recessed north bay, a three-light picture window, a second
  // sash and a storm-doored entry at the south end. Steps cut through the
  // low walk-side retaining wall.
  [301809902, [2506, 2508, 2502, 2492], {
    style: wdwSiding('#d8c49c', '#6c6a64'),
    fit: { ...wdwBase('concrete', '#a09a8c', .3), parts: sections(1.488, 244.8, [863.87, 1382.97, 9.54, 12.73, 3.06, 5.1, 'gable', 'd'], [862.18, 1384.97, 13.26, 9.02, 3.09, 4.7], [862.04, 1383.12, 8.5, 12.73, 2.45, 5.36, 'gable', 'd'], [861.51, 1386.36, 8.5, 6.37, 2.89, 4.85, 'gable', 'd']) },
    add: [wdwSash(.13, .82, null, .95, 1.2), wdwPicture(.53, 1.7, .85, 1.25), wdwSash(.71, .78, null, .95, 1.2),
      wdwDoor(.86, '#8f9493', .4), wdwLamp(.92),
      wdwStack([862.6, 1383.3], 244.8, 6.1),
      wdwVent(.5, 3.9, 'left'), wdwDrain(.3), wdwDrain(.99),
      ...wdwLights('left', [.35, .62, .88], .8), ...wdwLights('right', [.4, .7])],
    planting: [wdwBush(.78, .9, .8, '#4e6b34', .7), wdwBed(.62, 1.6, .6, 4, '#c94f4f', .45)],
    entryWalk: wdwFootpath([[854.6, 1388], [851.5, 1388], [848.6, 1388]]),
  }],
]);

// Middle block, from the 2507-2512 position.
wdwSurvey('Woodward Street', [846.91, 1390.99], [
  // Pale grey 2-storey with a front gable over the south half: shed-roofed
  // bay window below a wide upper window. Glazed entry porch on the north
  // half with a red door, railed concrete steps. Brick chimney at the south
  // eave. Foundation shrubs under the bay.
  [338290344, [2511, 2509, 2505, 2515], {
    style: { ...wdwSiding('#d3d4cd', '#4a5657'), form: 'one-and-half' },
    fit: { ...wdwBase('concrete', '#8f8d86', .45), parts: sections(-0.0028, 244.41, [829.2, 1395.48, 10, 7.9, 3.1, 6.3, 'gable', 'w', { eaves: [5.0, 3.1], ridgeAt: [829.05, 1395.58] }], [831.26, 1396.52, 7.9, 4, 3.3, 6.15, 'gable', 'd', { eaves: [4.6, 3.3], ridgeAt: [831.66, 1397.97] }], [824.56, 1397.14, 4.1, 1.8, 3.3, 4, 'shed', 'w', { eaves: [3.3, 4.0] }]) },
    add: [{ kind: 'window', style: 'bay', face: 'front', u: .22, w: 3, y: .75, h: 1.55 }, { ...pair(.26, 1.5, 3.3, 1.2), gable: true },
      wdwPorch(.57, .97, 1.8, 'shed', 3, { railing: true, stepRails: true, postWidth: .12, roofRise: .3,
        colour: '#5d6264', postColour: '#d6d8d3', roofColour: '#4a5354', deckColour: '#8a867d' }),
      wdwDoor(.77, '#9b2f2c', .35), wdwLamp(.86), { kind: 'dormer', face: 'front', pos: [831.74, 1392.47], style: 'shed', w: 2.1, wallHeight: 1.25, rise: .35 },
      wdwStack([831.4, 1399.7], 244.1, 7.4, .6, '#7d3e32'),
      wdwDrain(.01), wdwDrain(.99),
      ...wdwLights('left', [.3, .7]), ...wdwLights('left', [.45], .8, 3.2, 1.05).map(w => ({ ...w, gable: true })),
      ...wdwLights('right', [.35, .7]), ...wdwLights('right', [.55], .8, 3.2, 1.05).map(w => ({ ...w, gable: true }))],
    planting: [...wdwRow([.06, .14, .3], .9, .7, '#4d6a34', .7), wdwBush(.95, 1.0, .9, '#4a6631', .8)],
    entryWalk: wdwFootpath([[835.2, 1393.3], [840, 1393.3], [844.4, 1393.3]]),
    outline: [[823.76, 1399.09], [823.75, 1395.19], [825.35, 1395.19], [825.34, 1390.69], [833.04, 1390.57], [833.17, 1400.36], [825.37, 1400.39], [825.36, 1399.09]],
  }],
  // White vinyl house with attached garage on the recessed north wing:
  // single white garage door and a service door, then the forward front
  // gable with a small window, paired sashes and an entry at the south end.
  // Wide concrete drive to the street, chain-link fence to the north.
  [1063234280, [2510, 2507, 2513, 2508], {
    style: wdwSiding('#eeeeea', '#3a4b4f'),
    fit: wdwBase('concrete', '#a3a097', .25),
    add: [wdwSash(.06, .7, null, 1.2, .8), wdwGarage(.27, 2.6, wdwWhite), wdwDoor(.4, wdwWhite, .6),
      wdwLamp(.45), wdwSash(.58, .7, null, 1.1, 1.0), wdwVent(.75, 2.59),
      wdwSash(.74, 1.3, null, .95, 1.2), wdwDoor(.9, wdwWhite, .45), wdwLamp(.95),
      wdwDrain(.01), wdwDrain(.5), wdwDrain(.99),
      ...wdwLights('left', [.4, .75]), ...wdwLights('right', [.3, .65])],
    planting: [wdwBush(.78, 1.1, .8, '#4b6a33', .7), wdwBush(.86, .8, .7, '#4b6a33', .6)],
    driveway: wdwDrive([[861, 1404.6], [855, 1404.6], [848.6, 1404.6]], 4.6),
    entryWalk: wdwFootpath([[856.2, 1415.4], [852.5, 1415.4], [848.8, 1415.4]]),
  }],
]);

// South of the alley, from the 2513-2517 position.
wdwSurvey('Woodward Street', [846.04, 1422.39], [
  // White frame 1.5-storey: gabled front dormer with paired sashes, full
  // front porch on brick piers with three square columns and lattice skirt,
  // brick chimney rising on the north wall near the front corner.
  [960142929, [2516, 2524, 2514], {
    style: wdwSiding('#efefea', '#7d857e'),
    fit: { ...wdwBase('concrete', '#9a978f', .55), parts: sections(-0.0028, 243.62, [829.94, 1444.22, 9.1, 13.2, 4, 7.6, 'gable', 'w', { eaves: [4.15, 3.85], ridgeAt: [829.74, 1444.22] }], [826.99, 1444.23, 7.4, 5.4, 5.85, 7.55, 'shed', 'w', { eaves: [5.85, 7.55], stepWalls: true }]), roofOutline: [[823.35, 1448.79], [823.33, 1439.69], [836.53, 1439.65], [836.55, 1448.75]], foundation: { height: .55, material: 'concrete', colour: '#a5a196' } },
    add: [kitPorch(0, 1, 2.7, 'main', 4, { surveyedSupports: true, railing: true, solidRail: true, postWidth: .26, colour: '#eeeeea', postColour: '#eeeeea', eave: 3.85, datum: 243.62, beamHeight: .5, stepAt: .22, skirt: 'lattice', skirtColour: '#ecebe5', deckColour: '#8c877e', postBase: { colour: '#a8a196', material: 'stone', width: .5, height: 1, toGrade: true } }), kitSash(.2, .9, null, .8, 1.45), kitDoor(.5, '#eeeeea', .5), kitSash(.76, .9, null, .8, 1.45), { kind: 'dormer', face: 'front', pos: [834.94, 1444.5], style: 'gable', w: 3.3, wallHeight: 1.7, rise: .75, windowPanes: [2, 2] }, { ...pair(.35, 1.5, 4.75, .85, 'back'), wallAt: [824.28, 1442.83] }, { ...pair(.68, 1.5, 4.75, .85, 'back'), wallAt: [824.29, 1445.93] }, { ...stack([832.22, 1439.51], 243.31, 7.2, '#7c4a3c', .6, .75), base: 243.2 }, ...lights('right', [.26, .8], .85, .8, 1.45), kitSash(.36, .85, null, .8, 1.45, 'left'), kitSash(.62, .85, null, .8, 1.45, 'left'), gableLight(.5, 1.5, 4.5, 1.1, 'left')],
    planting: [wdwBush(.95, .9, .8, '#4c6a33', .7)],
    entryWalk: wdwFootpath([[839, 1444.9], [842, 1444.9], [844.4, 1444.9]]),
    outline: [[823.35, 1448.79], [823.33, 1439.69], [833.83, 1439.66], [833.85, 1448.76]],
  }],
]);

// From the 2518-2521 position.
wdwSurvey('Woodward Street', [845.97, 1453.35], [
  // Sage-green lap siding under a green standing-seam roof, gable to the
  // street. Glazed gabled porch with white sashes across the north part of
  // the front, white-railed steps; three windows on the north wall.
  [963980942, [2519, 2524, 2516], {
    style: wdwMetal('#a9b98a', '#3f6b4c'),
    fit: { ...wdwBase('concrete', '#9a978f', .35), parts: sections(-0.0028, 243.09, [830.02, 1464.14, 8.2, 12.9, 2.8, 5.4, 'gable', 'd'], [837.37, 1464.32, 6.8, 2.2, 2.3, 3.5, 'gable', 'd', { roofColour: '#6b6660' }]) },
    add: [{ ...wdwSash(.215, 2.3, null, .85, 1.15), layout: 'triple-vertical' }, wdwDoor(.47, wdwWhite, .8), wdwLamp(.56), { ...wdwSash(.715, 2.3, null, .85, 1.15), layout: 'triple-vertical' },
      { ...wdwSash(.067, 1.6, null, .85, 1.15, 'right'), panes: [2, 1] }, { ...wdwSash(.933, 1.6, null, .85, 1.15, 'left'), panes: [2, 1] },
      wdwDrain(.99),
      ...wdwLights('right', [.45, .68, .85], .78, .95, 1.2), ...wdwLights('left', [.35, .6], .78, .95, 1.2)],
    planting: [wdwBush(.22, .8, .7, '#557236', .6), wdwBed(.1, 1.2, .5, 3, '#d8c95a', .45)],
    entryWalk: wdwFootpath([[838.9, 1463.7], [841.5, 1463.7], [844.4, 1463.7]]),
    outline: [[836.48, 1468.22], [836.48, 1467.72], [838.48, 1467.72], [838.46, 1460.92], [836.46, 1460.92], [836.46, 1459.92], [823.56, 1460.06], [823.58, 1468.26]],
  }],
  // White 1.5-storey, gable to the street with a single upper sash; shed
  // porch across the front. Views 2518 and 2520 show the lattice panel
  // and the entry on opposite ends.
  [1055776895, [2518, 2520, 2517, 2525], {
    style: wdwSiding('#f0f0eb', '#3a5157'),
    fit: { ...wdwBase('concrete', '#8f8c84', .4),
      // Street gable faces west. The central 3DEP cross-section peaks across
      // the narrow span. The low end returns are the porch and rear addition.
      parts: [{ c: [864.6, 1448.6], w: 15.4, d: 6.3, angle: 1.593, type: 'gable',
        ridgeDir: 1.593, eave: 5.22, ridge: 7.7, datum: 243.063, continuous: true }],
    },
    add: [wdwPorch(.025, .975, 1.83, 'shed', 3, { railing: [.03,.53], railPattern:'lattice',
        postWidth:.15, stepAt:.772, roofRise:.46, colour:'#89654b', soffit:true,
        postColour:'#705338', roofColour:'#555456', deckColour:'#7d6a56', skirtColour:'#8a6a4c' }),
      wdwDoor(.78, wdwWhite, .5), wdwLamp(.68), wdwSash(.34, .89, null, .83, 1.39),
      wdwGableLight(.5, .77, 3.7, 1.28), wdwVent(.5, 5.35), wdwDrain(.99),
      ...wdwLights('left', [.35, .6], .8, .95, 1.25), ...wdwLights('left', [.35, .6], .78, 2.91, .86),
      ...wdwLights('right', [.4, .7], .8, .95, 1.25)],
    entryWalk: wdwFootpath([[855.1, 1450.1], [853.95, 1450.1]]),
  }],
  // White lap-sided 1.5-storey under a green standing-seam roof, gable to
  // the street. Wood-railed front deck with a shed roof, upper gable sash,
  // dark block foundation; two windows on the north wall.
  [846208350, [2520, 2517, 2521, 2522], {
    style: wdwMetal('#efefea', '#7b9683'),
    fit: { ...wdwBase('concrete', '#56585a', .5),
      // Street gable faces west. The central 3DEP cross-section peaks across
      // the narrow span. The low end returns are the porch and rear addition.
      parts: sections(3.1382, 242.96, [862.95, 1464.79, 6.8, 9, 4.35, 6.65, 'gable', 'd'], [868.8, 1464.77, 6.8, 2.9, 3, 4, 'shed', 'w', { eaves: [2.9, 4.0] }]),
    },
    add: [wdwPorch(.04, .96, 2.0, 'shed', 2, { railing: true, postWidth: .13, roofRise: .3, colour: wdwWhite,
        postColour: wdwWhite, roofColour: '#7b9683', deckColour: '#7a6550' }),
      wdwSash(.18, .8, null, .95, 1.2), wdwDoor(.42, wdwWhite, .5), wdwLamp(.55), wdwSash(.75, .8, null, .95, 1.2),
      wdwGableLight(.5, .7, 3.95, .9), wdwDrain(.01), wdwDrain(.99),
      ...wdwLights('left', [.45, .65], .78, .95, 1.25), ...wdwLights('right', [.4, .7], .78, .95, 1.25),
      { kind: 'dormer', face: 'right', pos: [862.06, 1467.59], style: 'gable', w: 1.9, wallHeight: 1, rise: .8 }, { kind: 'dormer', face: 'left', pos: [862.04, 1461.99], style: 'gable', w: 1.9, wallHeight: 1, rise: .8 }, { ...stack([863.35, 1464.79], 242.96, 7.5, '#8a4f3e', .6, .6) }, kitSash(.55, .7, null, 3, 1.1, 'right'), kitSash(.42, .7, null, 3, 1.1, 'left')],
    planting: [wdwBush(.08, .9, .8, '#4a6631', .7)],
    entryWalk: wdwFootpath([[855, 1463.3], [851.5, 1463.3], [848.6, 1463.3]]),
    outline: [[870.24, 1461.37], [870.26, 1468.17], [858.46, 1468.21], [858.44, 1461.41]],
  }],
]);

// South end, from the 2522-2527 position.
wdwSurvey('Woodward Street', [846.27, 1513.15], [
  // Beige hip-roofed cottage with a small centre front gable over a
  // three-part brown-framed window, wood-railed deck and steps toward the
  // north end, brick flue behind the ridge.
  [687490038, [2526, 2519], {
    style: { ...wdwSiding('#d9cca6', '#bcc4c0'), wallColour: '#cfc09b' },
    fit: { ...wdwBase('concrete', '#8f8a7e', .45), parts: sections(-0.0168, 242.73, [826.25, 1485.13, 7, 6.9, 4.2, 6.4, 'hip', 'd'], [825.58, 1489.64, 2.4, 5.4, 2.8, 3.4, 'shed', 'd', { eaves: [2.8, 3.6] }], [830.27, 1486.31, 9.1, 4.7, 3.35, 5.05], [833.52, 1486.15, 8.9, 4.6, 3, 5.1, 'hip', 'd']), roofOutline: [[822.9, 1490.88], [822.75, 1481.78], [835.65, 1481.57], [835.8, 1490.67]], wallEaves: 'split' },
    add: [kitPorch(.755, 1, 2, 'main', 2, { face: 'left', surveyedSupports: true, eave: 2.8, datum: 242.73, colour: '#a3906f', postWidth: .13, railing: true, deckColour: '#7a6550' }), kitDoor(.83, '#6b4b39', .4, 'left'), kitSash(.915, .8, null, .9, 1.2, 'left'), { ...three(.56, 2, .8, 1.55, 'left', '#7a5b45'), awning: { colour: '#c9b896' } }, boards('left', .08, .2, 1.3, 1.9, '#4a4d50'), boards('left', .24, .36, 1.3, 1.9, '#4a4d50'), stack([828.59, 1484.49], 242.55, 7.2, '#9a5a45', .5, .5), kitSash(.42, .8, null, .95, 1.15), kitSash(.75, .9, null, .95, 1.2), ...lights('right', [.3, .65]), ...lights('back', [.3, .7])],
    planting: [wdwBush(.2, .8, .6, '#557236', .5)],
    entryWalk: wdwFootpath([[837.2, 1486.2], [840.5, 1486.2], [844.4, 1486.2]]),
    outline: [[823.0, 1490.78], [822.85, 1481.88], [835.55, 1481.67], [835.66, 1488.57], [832.46, 1488.62], [832.5, 1490.72], [828.1, 1490.8], [828.1, 1490.7]],
  }],
  // Cream vinyl ranch with brown shingles. Shed porch on slim white posts at
  // the north end with a black-shuttered door bay, small sash, then the
  // recessed attached garage at the south end with its door raised.
  // Concrete drive to the street; front walk returns to the drive.
  [791430737, [2527, 2521], {
    style: wdwSiding('#ece2bd', '#76675e'),
    fit: { ...wdwBase('concrete', '#a09c90', .3), parts: sections(3.1252, 242.73, [862.93, 1485.39, 12, 7.9, 2.75, 4.85], [865.14, 1495.01, 7.7, 7.4, 2.8, 4.65]) },
    add: [wdwPorch(.02, .3, 1.6, 'shed', 3, { postWidth: .12, roofRise: .3, colour: wdwWhite,
        postColour: wdwWhite, roofColour: '#76675e', deckColour: '#9a968c' }),
      wdwSash(.07, .8, wdwCoal, .95, 1.2), wdwDoor(.16, wdwWhite, .45), wdwLamp(.2),
      wdwSash(.25, .9, wdwCoal, .95, 1.2), wdwSash(.44, .7, null, 1.1, .95),
      wdwGarage(.8, 2.7, wdwWhite, 'front', .9), wdwLamp(.88),
      wdwDrain(.01), wdwDrain(.612), wdwDrain(.99),
      ...wdwLights('right', [.42, .62], .7, 1.1, .9), ...wdwLights('left', [.5])],
    planting: [wdwBush(.33, 1.1, .7, '#4f6d36', .6), wdwBed(.1, 1.4, .5, 3, '#e1a3b4', .4)],
    driveway: wdwDrive([[859.6, 1495], [854, 1495], [848.6, 1495]], 3.4),
    entryWalk: wdwFootpath([[856.3, 1482.6], [855.2, 1484.5], [855.2, 1493.3]]),
    outline: [[866.58, 1479.33], [866.78, 1491.33], [868.58, 1491.3], [868.7, 1498.7], [861.7, 1498.82], [861.58, 1491.42], [859.28, 1491.45], [859.08, 1479.46]],
  }],
]);

export const woodwardPhotoIds = [...wdwHomes.keys()];

export function woodwardPhotoFit(b) {
  const spec = wdwHomes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit?.streetReference) return b;
  const revised = wdwApplyStreetFit(b, spec);
  return revised === b ? b : revised;
}
