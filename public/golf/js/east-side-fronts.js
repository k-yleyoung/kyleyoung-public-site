// Street View frames from 2013, 2023 and 2026 in the local east residential survey.
// Fit the assembled atlas only. The street-facing elevations are observed,
// while obscured sides, drive runs, roof breaks and heights are estimates.
import { frontage, applyStreetFit } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white, coal, cedar, sash, picture, door, lamp, drain, garage, porch, cladding,
  bed, bush, row, siding } = frontage;
const homes = new Map();
function survey(street, camera, rows) {
  for (const [id, views, spec] of rows) homes.set(id, { ...spec, streetReference: { street, camera, views } });
}
const pavement = (path, width = 1.04, material = 'concrete') => ({
  path, widths: path.map(() => width), material,
});
const base = height => ({ foundation: { height, material: 'concrete', colour: '#98968c' } });
const vent = (u, y) => ({ kind: 'gable-vent', face: 'front', shape: 'rect', u, y, w: .35, h: .44 });
const side = (face, ...us) => us.map(u => sash(u, .88, null, .94, 1.1, face));
const metal = (colour, roof) => ({ ...siding(colour, roof), roofMaterial: 'metal', metalPanelWidth: .42 });
const wing = (c, w, d, angle, eave, ridge, ridgeDir, datum, type = 'gable') =>
  ({ c, w, d, heading: 'compass', angle, eave, ridge, ridgeDir, datum, type });
const wine = '#713738';

// Broadway. The front gable ends before the recessed landing. The second
// polygon is a detached garage, classified as residential in the source.
survey('Broadway Street', [932.8, 1638.19], [
  [263077652, [2756, 2759, 2761], {
    style: siding('#eeeae0', '#997b65'),
    fit: { ...base(.39), parts: [
      { ...wing([942.65, 1656.7], 10.06, 7.85, 3.114, 3.18, 4.93, 1.543, 236.406), continuous: true },
      { ...wing([946.86, 1661.1], 9.5, 8.92, 3.114, 3.14, 4.74, 3.114, 236.406), continuous: true },
    ] },
    add: [sash(.14, 1.12, wine), sash(.55, 1.12, wine), vent(.348, 3.52),
      door(.807, white), lamp(.749), sash(.936, .82), drain(.01), drain(.684),
      porch(.71, .99, 2.64, 'none', 0, { railing: true, stepAt: .36, stepRails: true, colour: white }),
      ...side('left', .18, .46), ...side('right', .16, .68), ...side('back', .22, .72)],
    planting: [bush(.59, .86, .54), bed(.145, 2, .78, 3, '#e2c273')],
    entryWalk: pavement([[931.64, 1663.5], [939.9, 1663.35]]),
  }],
]);
survey('Broadway Street', [926.62, 1682.81], [
  [662495122, [2761, 2759, 2756], {
    style: siding('#eae9e2', '#987863'),
    fit: { ...base(.09), parts: [wing([945.5, 1672.2], 12.4, 6.8, 1.56, 2.73, 4.01, 1.56, 235.995)] },
    add: [sash(.175, .92, wine, .91, 1.06), garage(.65, 3.7, white), lamp(.33), vent(.5, 2.7),
      drain(.975), door(.28, wine, .96, 'left'), ...side('right', .59)],
    driveway: pavement([[932.5, 1673.4], [939.5, 1673.32]], 4.15),
  }],
]);

survey('Chicago Avenue', [1424.93, 1682.51], [
  [783041426, [2904, 2906, 2895], {
    style: { ...metal('#484c4c', '#a6adb0'), wall: 'metal', trim: '#302f30' },
    fit: { ...base(.13), parts: [wing([1405.6, 1683.2], 11.6, 6.9, 3.11, 2.88, 4.2, 3.11, 237.405)] },
    add: [sash(.327, .98, '#292929'), door(.56, white, .95), lamp(.616), sash(.8, .98, '#292929'),
      drain(.016), drain(.99), ...side('right', .48), ...side('back', .3, .78)],
    driveway: pavement([[1421, 1690.8], [1406, 1691.05], [1397, 1691.3]], 3.01, 'gravel'),
    entryWalk: pavement([[1413.1, 1682.45], [1408.9, 1682.55]]),
  }],
  // View 2905 and the LAWN survey in paving-lawn.js show grass from the porch to Chicago Avenue.
  [799352141, [2905, 2895, 2904], {
    style: { ...metal('#ece9db', '#758573'), roofColour: '#c9ccc6' },
    fit: { ...base(.28), parts: sections(-1.5402, 238.1, [1406.27, 1668.25, 6.9, 8.49, 2.87, 4.15, 'gable', 'd']) },
    add: [porch(.025, .975, 1.95, 'shed', 4, { postWidth: .104, postColour: '#51463d', roofColour: '#bcbba8',
      roofRise: .46, deckColour: '#9c988f', railing: [.79, .98], stepAt: .415 }),
      sash(.18, .92, wine), door(.416, white, .6), lamp(.485), picture(.726, 2.18),
      drain(.01), ...side('left', .27, .67), ...side('right', .21), ...side('back', .25, .74)],
    planting: [bush(.14, 1.15, .45, '#455d2a', 2.51)],
  }],
]);

// An upper storey over the garage and a lower wing with a perpendicular
// ridge. Retain the measured bearing and datum when splitting the scan.
function split(c, w, d, angle, datum, upper, lower, hip = false) {
  const dx = Math.sin(angle) * w / 4, dz = -Math.cos(angle) * w / 4;
  const type = hip ? 'hip' : 'gable';
  return [
    wing([c[0] + dx, c[1] + dz], w / 2, d, angle, ...upper, angle + Math.PI / 2, datum, type),
    wing([c[0] - dx, c[1] - dz], w / 2, d, angle, ...lower, angle, datum, type),
  ];
}
survey('Montgomery Street', [1332.7, 1593.48], [
  [681924202, [2879, 2881, 2873], {
    style: siding('#455d73', '#926d56'),
    fit: { ...base(.11), outlineWalls: false, parts: split([1340, 1608.6], 13.8, 8.6, 1.558, 241.154, [4.51, 5.94], [2.96, 4.12]) },
    add: [cladding(0, .5, 'brick', '#835643', 2.11), cladding(.5, 1, 'brick', '#934f3d', .74),
      garage(.206, 3.07, '#614b3c'), sash(.116, 1.05, '#787979', 2.61, 1.25),
      sash(.356, 1.08, '#787979', 2.61, 1.25), door(.565, white, .64), lamp(.62),
      picture(.796, 2.74, .77, 1.36), drain(.012), drain(.492), drain(.988),
      sash(.41, 1, null, 2.68, 1.14, 'left'), ...side('right', .27, .75), ...side('back', .24, .8)],
    planting: [bed(.806, 4.18, 1.16, 4, '#c38d68'), ...row([.68, .856, .95], .79, .48, '#485b30', .65)],
    driveway: pavement([[1344, 1593.67], [1344.1, 1604.36]], 3.62),
    entryWalk: pavement([[1343.8, 1601.68], [1339.14, 1601.72], [1339.16, 1604.31]]),
  }],
]);

survey('East Bridge Street', [961.61, 1441.94], [
  [22534502, [2725, 2729, 2724], {
    style: siding('#e9e7d9', '#797772'),
    fit: { ...base(.58), floor: 242.33 },
    add: [porch(.012, .988, 2.32, 'gable', 4, { roofRise: .95, gableFill: true, gableColour: '#dfded6',
      postWidth: .2, colour: white, railing: true, stepRails: true, deckColour: '#99836d',
      ramp: { side: 'right', length: 5.64, width: 1.13, deckColour: '#a28163' } }),
      sash(.192, 1.31), door(.49, '#f2f0e9'), lamp(.58), sash(.79, 1.3), drain(.01), drain(.99),
      ...side('left', .2, .48, .77), ...side('right', .3, .79), ...side('back', .33, .72),
      { kind: 'chimney', pos: [973.1, 1417.7], datum: 241.782, height: 6.62, w: .45, d: .44, material: 'brick', colour: '#814a3a' }],
    entryWalk: pavement([[974, 1442.22], [974.02, 1427.64]]),
  }],
]);
survey('East Bridge Street', [991.06, 1442.16], [
  [129230366, [2728, 2724], {
    style: siding('#e4dfcd', '#9c8873'), fit: base(.32),
    add: [sash(.177, .78), sash(.416, .86), door(.757, '#716353'), lamp(.867), vent(.5, 3.38),
      porch(.59, .93, 1.23, 'shed', 2, { postWidth: .11, roofRise: .32, stepRails: true }),
      drain(.018), drain(.98), ...side('left', .26, .59, .83), ...side('right', .22, .44, .77), ...side('back', .27, .68)],
    planting: [bed(.31, 3.8, 1.14, 4, '#e0b39d'), bush(.098, .89, .73)],
    entryWalk: pavement([[989.6, 1442.32], [989.7, 1428.38], [990, 1425.41]]),
  }],
]);

// Herriman, from the end of Collier looking south. The paired views pick
// out the different porches on five neighbouring shallow rooflines.
survey('Herriman Street', [1300.06, 1975.84], [
  [710546434, [2932, 2928, 2939], {
    style: metal('#734f3e', '#96a593'), fit: { ...base(.64), floor: 236.31 },
    add: [sash(.142, 1.22, '#354b3b'), door(.493, '#6a4030', .76), lamp(.427), sash(.763, 1.96, '#384e3e'),
      porch(.398, .97, 1.95, 'none', 0, { railing: true, stepRails: true, stepAt: .822,
        colour: '#8f6243', deckColour: '#9f7150' }), drain(.014), drain(.984),
      ...side('left', .28, .74), ...side('right', .26, .67), ...side('back', .24, .47, .82)],
    planting: [bed(.18, 3.8, .88, 4, '#c79862')],
    driveway: pavement([[1282.7, 1983.4], [1283.3, 2000.5], [1283.1, 2014]], 3.35, 'gravel'),
    entryWalk: pavement([[1283.25, 1999.4], [1287.1, 1999.22], [1287.15, 2001.25]]),
  }],
  [612854755, [2932, 2939, 2938], {
    style: siding('#d1c3aa', '#797169'), fit: base(.24),
    add: [cladding(.568, 1, 'brick', '#7f5342', .73), sash(.18, 1.04, coal), door(.466, '#664734', .8),
      lamp(.518), picture(.771, 2.63, .76), drain(.013), drain(.986),
      porch(.365, .585, 1.39, 'shed', 2, { roofRise: .28, postColour: '#75644f', postWidth: .11 }),
      ...side('left', .28, .72), ...side('right', .48), ...side('back', .3, .6)],
    planting: [bush(.118, .83, .75), bush(.924, 1.29, .61)],
    driveway: pavement([[1302, 1983.54], [1302.14, 2001.17], [1302.34, 2015.6]], 3.23),
    entryWalk: pavement([[1302, 2000.3], [1311.45, 2000.16], [1311.47, 2002.15]]),
  }],
]);
survey('Herriman Street', [1332.32, 1979.71], [
  [527532821, [2938, 2939], {
    style: siding('#4d5e66', '#655e57'), fit: base(.31),
    add: [sash(.213, 1.06), door(.48, '#59382b', .86), lamp(.539), picture(.755, 2.61),
      porch(.388, .581, 1.57, 'gable', 2, { gableFill: true, gableColour: '#505d61', roofRise: .85,
        colour: '#926143', postColour: '#906344', deckColour: '#a38260', postWidth: .166 }),
      drain(.024), drain(.987), ...side('left', .32, .75), ...side('right', .32, .68), ...side('back', .26, .75)],
    planting: [bush(.26, 1.39, .67, '#495f35'), bed(.747, 3.83, .8, 3, '#c49380')],
    driveway: pavement([[1323.96, 1983.45], [1324.6, 2000.15]], 3.36),
    entryWalk: pavement([[1328.3, 1983.39], [1328.5, 1996.35], [1328.52, 2000.58]]),
  }],
]);
survey('Herriman Street', [1363.12, 1979.32], [
  [122167810, [2941, 2942, 2937], {
    style: { ...siding('#6f5d59', '#806e66'), wall: 'wood' }, fit: base(.32),
    add: [sash(.135, .9), sash(.382, 1), door(.576, '#a7a9a6', .92), lamp(.637), picture(.806, 2.25),
      drain(.01), drain(.99), ...side('left', .27, .79), ...side('right', .28, .62), ...side('back', .24, .75)],
    planting: [bush(.926, 1.23, .89, '#485b36')],
    driveway: pavement([[1342.55, 1983.29], [1342.8, 2002], [1343.1, 2014]], 3.57, 'gravel'),
    entryWalk: pavement([[1342.78, 1999.79], [1350.26, 1999.58], [1350.32, 2002.49]]),
  }],
  [528015455, [2940, 2941], {
    style: siding('#abb49a', '#7c6453'), fit: { ...base(.4), floor: 235.62, parts: sections(-1.6584, 235.62, [1374.3, 2009.31, 13.8, 9.5, 3.25, 5, 'hip'], [1377.77, 2007.7, 6.6, 7.1, 3.25, 4.9, 'gable', 'd', { gableColour: '#56574f', gableMaterial: 'wood' }]) },
    add: [sash(.158, 1.04), sash(.33, 1.04), door(.543, white), lamp(.598), picture(.771, 2.3),
      porch(.47, .98, 1.9, 'none', 0, {
        deckColour: '#a48467', colour: '#aa8a67', stepAt: .216 }), drain(.018), drain(.975),
      ...side('left', .31, .64), ...side('right', .23, .81), ...side('back', .3, .7)],
    planting: [bed(.223, 3.89, 1.27, 5, '#d3b079'), bed(.778, 4.11, 1.15, 5, '#d5cb83', 2.59)],
    entryWalk: pavement([[1373.6, 1980.55], [1373.14, 1996.06], [1373.47, 2002.8]]),
  }],
]);

// Third Street. Dark trim on cream infill above the garage, including
// the two short tie beams below the peak. The next split has two hips.
const third = split([1186.4, 2156.2], 13.7, 8.9, 1.555, 237.165, [4.69, 5.93], [3.01, 4.43]);
const pine = '#344b40';
survey('3rd Street', [1179.18, 2137], [
  [1037498065, [2962, 2965], {
    style: siding('#ede5cb', '#8e796c', pine),
    fit: { ...base(.1), outlineWalls: false, parts: third, gableTimber: { centres: [third[0].c], colour: pine } },
    add: [cladding(0, .5, 'brick', '#e3d8ba', 2.12), cladding(.5, 1, 'brick', '#6b483c', 2.67),
      cladding(0, .5, 'wood', pine, 2.28, 2.12), cladding(0, .5, 'wood', pine, 4.39, 4.26),
      ...[.044, .25, .46].map(u => cladding(u - .006, u + .006, 'wood', pine, 4.26, 2.28)),
      garage(.245, 3.14, '#c9c7b9'), sash(.146, .86, null, 2.85, 1.21), sash(.348, .86, null, 2.85, 1.21),
      door(.565, white, .68), lamp(.619), { ...picture(.77, 1.7, .95, 1.15), shutters: pine }, drain(.013), drain(.986),
      sash(.49, 1.15, null, 2.81, 1.23, 'left'), ...side('right', .28, .71), ...side('back', .31, .72)],
    planting: [bed(.78, 4.32, 1.3, 5, '#e3c7bd'), bush(.939, 1.39, 1.09, '#456132')],
    driveway: pavement([[1189.72, 2141], [1189.83, 2151.79]], 4.42),
    entryWalk: pavement([[1189.8, 2149.35], [1185.45, 2149.34], [1185.46, 2151.8]]),
  }],
  [418691134, [2963, 2965], {
    style: siding('#e6d9b6', '#ad875f'), fit: { ...base(.17),
      outlineWalls: false, parts: split([1163.2, 2157.6], 13.8, 9.2, 1.563, 237.508, [4.68, 6.02], [3.13, 4.49], true) },
    add: [cladding(0, .5, 'brick', '#96745b', 2.15), garage(.235, 3.22, '#776550'),
      sash(.131, 1.04, '#9b826d', 2.61, 1.27), sash(.371, 1.04, '#9b826d', 2.61, 1.27),
      door(.564, '#e1dad0'), lamp(.626), sash(.792, 2.23, '#967e62', .73, 1.39),
      drain(.012), drain(.987), sash(.35, .89, null, 2.58, 1.16, 'left'),
      ...side('right', .27, .72), ...side('back', .25, .76)],
    planting: [...row([.716, .859, .954], 1.18, .56, '#526533', .88)],
    driveway: pavement([[1166.57, 2141.32], [1166.7, 2153.16]], 5.84),
    entryWalk: pavement([[1166.7, 2150.2], [1162.24, 2150.27], [1162.26, 2153.16]]),
  }],
]);

// Third at St Paul. The tall green gambrel faces the side street. Its
// northern wall has a high paired light and two narrow sashes, not dormers.
survey('3rd Street', [1262.36, 2136.63], [
  [953732225, [2975, 2967, 2977], {
    style: { ...siding('#397765', '#746253', '#efe9db'), roof: 'gambrel' },
    fit: { ...base(.34), parts: [{
      ...wing([1251.9, 2154.2], 13, 8.8, 1.597, 3.68, 7.29, 1.597, 234.585, 'gambrel'),
      gambrelBreak: [.43, .71],
    }] },
    add: [sash(.183, 1.66, null, 1.35, 1.04), sash(.504, .8, null, .76, 1.62), sash(.861, .82, null, .76, 1.62),
      drain(.026), drain(.98),
      { ...porch(.037, .967, 1.64, 'shed', 3, { colour: white, roofRise: .43, stepAt: .68 }), face: 'right' },
      door(.676, white, .89, 'right'), lamp(.59, 'right'), sash(.351, 1.01, null, .92, 1.22, 'right'),
      ...['right', 'left'].map(face => ({ ...sash(.506, .88, null, 3.82, 1.65, face), gable: true })),
      sash(.625, .86, null, 1.03, 1.1, 'left'), ...side('back', .2, .51, .8)],
    planting: [{ ...bush(.881, 1.64, 1.54, '#44612b', 2.55), face: 'right' }],
    driveway: pavement([[1231.05, 2161.28], [1240.04, 2161.28], [1244.7, 2161.36]], 4.34, 'gravel'),
    entryWalk: pavement([[1242.04, 2161.28], [1242.1, 2155.53], [1243.86, 2155.53]]),
  }],
]);
survey('3rd Street', [1225.66, 2139.79], [
  [747518214, [2968, 2969, 2967], {
    style: siding('#a69e90', '#8f8070'), fit: { ...base(.24), blankFaces: ['right'] },
    add: [
      sash(.223, 1.03), door(.429, white, .78), lamp(.483), picture(.752, 2.36, .81, 1.3),
      drain(.017), drain(.974), ...side('left', .3, .75), ...side('back', .21, .46, .82),
      porch(.38,.5,1.2,'none',0,{colour:'#b9b2a4',deckColour:'#8e7f6c',stepAt:.5})],
    planting: [bed(.637, 7.8, 1.96, 6, '#d3a76e', 3.22), ...row([.53, .63, .718], 1.49, 1.27, '#48642f', 2.46)],
    driveway: pavement([[1227.36, 2168.71], [1216.23, 2168.8], [1207.37, 2168.94]], 3.43),
    entryWalk: pavement([[1221.23, 2168.71], [1221.21, 2160.02], [1217.91, 2160.02]]),
  }],
]);

// A metal outbuilding with a low green skirt is a separate roof from the
// white shed at the curb. The smaller building has its own collision outline.
survey('3rd Street', [1293, 2136.68], [
  [1053647822, [2977, 2975], {
    style: { ...metal('#e2e3da', '#a5b3b0'), wall: 'metal', trim: '#355144' },
    fit: { ...base(.1), parts: [wing([1272.1, 2156.9], 12.6, 9.9, 1.562, 4.17, 5.75, 1.562, 233.436)] },
    add: [...['front', 'left', 'right', 'back'].map(face =>
      ({ ...cladding(0, 1, 'metal', '#425b49', .93), face })),
      { ...garage(.807, 2.91, '#e8e6db'), h: 2.75 }, lamp(.653), drain(.01), drain(.99),
      { ...garage(.532, 3.58, white, 'left'), h: 2.88 }, door(.171, '#d4d7ce', .9, 'left')],
    driveway: pavement([[1268.14, 2143.38], [1268.16, 2152.1]], 3.45, 'gravel'),
  }],
]);

// The Mitchell corner has a steep hip with a narrow service wing, a brick
// chimney and a freestanding, pale metal garage across the lawn.
survey('South Mitchell Avenue', [1329.34, 2202.67], [
  [203871583, [2980, 2979], {
    style: { ...metal('#deded1', '#b7beb9'), wall: 'metal', trim: '#61716b' },
    fit: { ...base(.08), parts: [wing([1299.6, 2191.8], 11.1, 8.9, 1.587, 2.77, 4.03, .016, 233.229)] },
    add: [sash(.602, .76, null, 1.09, .89), garage(.477, 4.91, '#a89b7b', 'right'),
      { ...vent(.49, 2.86), face: 'right' }, lamp(.77, 'right'), drain(.017), drain(.978), door(.72, white, .91, 'left')],
    driveway: pavement([[1299.48, 2183.14], [1299.49, 2187.48]], 5.11, 'gravel'),
  }],
  [671797576, [2980, 2979, 2982], {
    style: siding('#eeeae0', '#b5906a'), fit: { ...base(.29), parts: [
      { ...wing([1307.32, 2211.24], 9.24, 9.28, 3.135, 3.18, 6.19, 3.135, 233.087, 'hip'), continuous: true },
      wing([1308.84, 2202.49], 8.25, 6.06, 3.135, 2.84, 4.31, 3.135, 233.087),
    ] },
    add: [sash(.238, 2.05, '#746145', 1.08, .96), sash(.602, .98, '#796246', .93, 1.14), drain(.014), drain(.967),
      door(.585, '#674d38', .47, 'right'), lamp(.711, 'right'), ...side('left', .219, .644), ...side('back', .18, .55),
      { kind: 'chimney', pos: [1306, 2211.83], datum: 233.087, height: 6.73, w: .65, d: .54, material: 'brick', colour: '#914d3a' }],
    planting: [bush(.824, 1.65, 1.38), bush(.527, .84, .54)],
    entryWalk: pavement([[1308.36, 2198.43], [1308.31, 2196.48], [1303.9, 2196.48]]),
  }],
]);
survey('2nd Street', [1329.95, 2232.4], [
  [934793923, [2981, 2983], {
    outline: [[1308.41, 2259.95], [1308.32, 2247.25], [1316.87, 2247.19], [1316.96, 2259.89]],
    style: siding('#93a1ae', '#8e8c88'), fit: { ...base(.47), parts: [
      { ...wing([1312.66, 2253.55], 12.76, 8.5, 3.14, 3.25, 4.67, 3.14, 233.1), continuous: true },
    ] },
    add: [porch(.044, .236, 1.6, 'none', 0, { stepRails: true, colour: '#987955', deckColour: '#a68a66' }),
      door(.143, white, .91), lamp(.204), sash(.328, 1.13, coal, 1.19, 1.06),
      sash(.55, .94, coal, 1.14, 1.15), sash(.816, .95, coal, 1.15, 1.14),
      drain(.023), drain(.981), sash(.388, .86, coal, 1.14, 1.06, 'right'),
      { ...vent(.341, 2.62), face: 'right', colour: coal }, ...side('left', .22, .63), ...side('back', .21, .67)],
    planting: [bed(.573, 7.71, .79, 5, '#e6bdb1'), bush(.381, 1.33, .64)],
    driveway: pavement([[1326.19, 2262.4], [1314.92, 2262.46], [1308.21, 2262.5]], 3.61, 'gravel'),
    entryWalk: pavement([[1320.03, 2262.4], [1320.03, 2258.12], [1318.36, 2258.12]]),
  }],
]);

export const eastSideIds = [...homes.keys()];
export function fitEastSide(b) {
  const spec = homes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit || b.door || b.venue || b.style?.source === 'seen') return b;
  return applyStreetFit(b, spec);
}

// Fill gaps in the canopy behind the photographed roofs. Positions, crown
// heights and radii are approximate. Keep existing lidar trees and their IDs.
// Height 0 holds the place of a tree that later photos ruled out.
const canopies = new Map([
  [953732225, [[1243.9, 2144.89, 6.3, 3.22], [1241.5, 2145.46, 2.06, 1.8]]],
  [1053647822, [[1284.1, 2151.6, 7.32, 3.86]]],
  [671797576, [[1300, 2221.1, 9.44, 4.15], [1302, 2218.9, 5.47, 3.46]]],
  [1037498065, [[1177, 2146.65, 2.4, 1.58], [1175, 2171, 14.3, 6.4], [1180, 2166.1, 11.5, 5.3],
    [1186.3, 2172.2, 10.2, 4.9], [1193, 2168.8, 9.7, 4.6], [1199, 2166, 8.1, 3.9]]],
  [418691134, [[1163, 2169, 13.5, 6.15], [1157, 2169.2, 10.8, 4.73]]],
  [681924202, [[1351, 1598.8, 12.7, 5.1], [1329, 1614, 0, 0], [1343, 1619, 0, 0]]], // 2868, 2879: open lawn and roof
  [528015455, [[1385.1, 1996.8, 5.38, 2.64], [1371.6, 2021, 8.52, 4.23]]],
  [122167810, [[1363.4, 2018.5, 9.5, 4.47], [1341, 2003.7, 5.3, 2.38], [1358.3, 2022.1, 11, 4.83]]],
  [710546434, [[1278, 2017, 9.67, 4.81], [1273, 2021, 10.74, 5.35], [1271, 2015, 7.75, 3.4], [1284, 2025, 9.84, 5.28]]],
  [22534502, [[967, 1417, 12.12, 5.21], [960, 1413, 11.33, 5.48]]],
]);
export function eastSideTrees(b) {
  const survey = homes.get(b.id);
  if (!survey || b.fit?.streetReference !== survey.streetReference) return [];
  return (canopies.get(b.id) ?? []).map(tree => [...tree, 0]);
}

// Missing from the scan. Looking west in 2977 shows the white shed in
// front of the workshop, while 2975 shows the width of the single bay.
// The two camera rays constrain the front. The rear wall is inferred.
export function thirdStreetGarage() {
  const poly = [[1260.66, 2145.12], [1265.14, 2145.12], [1265.14, 2151.2], [1260.66, 2151.2]];
  return applyStreetFit({
    id: 810002975, poly, kind: 'garage', name: '', front: 0, height: 2.48, ridge: 3.53, roof: 'gable',
    storeys: 1, src: 'street-reference',
    roofParts: [wing([1262.9, 2148.16], 6.08, 4.48, 0, 2.48, 3.53, 0, undefined)],
  }, {
    streetReference: { street: '3rd Street', camera: [1262.36, 2136.63], views: [2975, 2977] },
    style: { ...metal('#e0ded3', '#c7c6bb'), wall: 'wood', roof: 'gable' },
    fit: { ...base(.08), blankFaces: ['left', 'right', 'back'] },
    add: [{ ...garage(.5, 3.04, '#bcae90'), h: 2.03, panels: [1, 7] }, drain(.968)],
    driveway: pavement([[1262.87, 2143.37], [1262.9, 2145.19]], 3.36, 'gravel'),
  });
}
