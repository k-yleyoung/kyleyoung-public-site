// Street View frames from 2013, 2023 and 2026 in the local east residential survey.
// Fit the assembled atlas only. The street-facing elevations are observed,
// while obscured sides, drive runs, roof breaks and heights are estimates.
import { frontage, applyStreetFit } from './neighborhood-photo-fits.js';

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
  [799352141, [2905, 2895, 2904], {
    style: metal('#ece9db', '#758573'),
    fit: { ...base(.28), parts: [wing([1406.25, 1668.28], 8.5, 6.92, 3.124, 3.11, 4.52, 1.553, 237.84)] },
    add: [porch(.025, .975, 1.95, 'shed', 4, { postWidth: .104, postColour: '#51463d', roofColour: '#bcbba8',
      roofRise: .46, deckColour: '#9c988f', railing: [.79, .98], stepAt: .415 }),
      sash(.18, .92, wine), door(.416, white, .6), lamp(.485), picture(.726, 2.18),
      drain(.01), ...side('left', .27, .67), ...side('right', .21), ...side('back', .25, .74)],
    planting: [bush(.14, 1.15, .45, '#455d2a', 2.51)],
    entryWalk: pavement([[1417.9, 1669.05], [1411.6, 1669.05]]),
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
    style: metal('#95533b', '#96a593'), fit: { ...base(.64), floor: 236.31 },
    add: [sash(.142, 1.22, '#354b3b'), door(.493, '#6a4030', .76), lamp(.427), sash(.763, 1.96, '#384e3e'),
      porch(.398, .97, 1.95, 'none', 0, { railing: true, stepRails: true, stepAt: .822,
        colour: '#8f6243', deckColour: '#9f7150' }), drain(.014), drain(.984),
      ...side('left', .28, .74), ...side('right', .26, .67), ...side('back', .24, .47, .82)],
    planting: [bed(.18, 3.8, .88, 4, '#c79862')],
    driveway: pavement([[1282.7, 1983.4], [1283.3, 2000.5], [1283.1, 2014]], 3.35, 'gravel'),
    entryWalk: pavement([[1283.25, 1999.4], [1287.1, 1999.22], [1287.15, 2001.25]]),
  }],
  [612854755, [2932, 2939, 2938], {
    style: siding('#d1c3aa', '#736255'), fit: base(.24),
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
    style: { ...siding('#764440', '#806e66'), wall: 'wood' }, fit: base(.32),
    add: [sash(.135, .9), sash(.382, 1), door(.576, '#a7a9a6', .92), lamp(.637), picture(.806, 2.25),
      drain(.01), drain(.99), ...side('left', .27, .79), ...side('right', .28, .62), ...side('back', .24, .75)],
    planting: [bush(.926, 1.23, .89, '#485b36')],
    driveway: pavement([[1342.55, 1983.29], [1342.8, 2002], [1343.1, 2014]], 3.57, 'gravel'),
    entryWalk: pavement([[1342.78, 1999.79], [1350.26, 1999.58], [1350.32, 2002.49]]),
  }],
  [528015455, [2940, 2941], {
    style: siding('#abb49a', '#967e64'), fit: { ...base(.4), floor: 235.62 },
    add: [sash(.158, 1.04), sash(.33, 1.04), door(.543, white), lamp(.598), picture(.771, 2.3),
      porch(.431, .942, 1.76, 'shed', 3, { roofRise: .58, postColour: cedar, postWidth: .11,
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
    style: siding('#ede5cb', '#836955', pine),
    fit: { ...base(.1), outlineWalls: false, parts: third, gableTimber: { centres: [third[0].c], colour: pine } },
    add: [cladding(0, .5, 'brick', '#765044', 2.12), cladding(.5, 1, 'brick', '#7e493b', 2.67),
      cladding(0, .5, 'wood', pine, 2.28, 2.12), cladding(0, .5, 'wood', pine, 4.39, 4.26),
      ...[.044, .25, .46].map(u => cladding(u - .006, u + .006, 'wood', pine, 4.26, 2.28)),
      garage(.245, 3.14, '#c9c7b9'), sash(.146, .86, null, 2.85, 1.21), sash(.348, .86, null, 2.85, 1.21),
      door(.565, white, .68), lamp(.619), picture(.793, 2.82, .91, 1.33), drain(.013), drain(.986),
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

export const eastSideIds = [...homes.keys()];
export function fitEastSide(b) {
  const spec = homes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit || b.door || b.venue || b.style?.source === 'seen') return b;
  return applyStreetFit(b, spec);
}

// Fill gaps in the canopy behind the photographed roofs. Positions, crown
// heights and radii are approximate. Keep existing lidar trees and their IDs.
const canopies = new Map([
  [1037498065, [[1177, 2146.65, 2.4, 1.58], [1175, 2171, 14.3, 6.4], [1180, 2166.1, 11.5, 5.3],
    [1186.3, 2172.2, 10.2, 4.9], [1193, 2168.8, 9.7, 4.6], [1199, 2166, 8.1, 3.9]]],
  [418691134, [[1163, 2169, 13.5, 6.15], [1157, 2169.2, 10.8, 4.73]]],
  [681924202, [[1351, 1598.8, 12.7, 5.1], [1329, 1614, 12.3, 5.23], [1343, 1619, 9.55, 4.7]]],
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
