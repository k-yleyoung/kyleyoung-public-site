// East residential survey, May–June 2026. Distances are in map metres.
// Keep measured outlines and roof samples. Interpolate hidden elevations,
// the runs of private walks and roof breaks from the visible sides.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white, cream, coal, cedar, sash, picture, door, lamp, drain, garage, porch, cladding,
  bed, bush, row, siding, brick } = frontage;
const base = (height, floor) => ({ foundation: { height, colour: '#a39e93', material: 'concrete' },
  ...(floor == null ? {} : { floor }) });
const strip = (path, width = 1.04, material = 'concrete') => ({ path, widths: path.map(() => width), material });
const side = (face, ...us) => us.map(u => sash(u, .84, null, .98, 1.07, face));
const shrub = (c, width, height, colour) => ({ kind: 'yard-shrub', c, width, height, colour });
const vent = (u, y, face = 'front', w = .48) =>
  ({ kind: 'gable-vent', shape: 'rect', u, y, face, colour: '#77766e', w, h: .42 });
const stack = (pos, datum, height, colour = '#885641') =>
  ({ kind: 'chimney', pos, datum, height, w: .57, d: .49, material: 'brick', colour, capColour: '#94918c' });
const gable = (c, w, d, angle, eave, ridge, ridgeDir, datum) =>
  ({ c, w, d, angle, type: 'gable', heading: 'compass', eave, ridge, ridgeDir, datum, continuous: true });
const homes = new Map();
function survey(street, camera, rows) {
  for (const [id, views, spec] of rows) homes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// Looking north across Third. The cottage sits at an angle to the street.
// Its front gable and porch both have a timber rake with a short return.
survey('3rd Street', [1262.36, 2136.63], [
  [968914711, [2976, 2966], {
    front: Math.PI - .168,
    style: siding('#b4d0da', '#b9886a', '#eae5d6'),
    fit: { ...base(.37), parts: sections(1.4028, 234.68, [1249.95, 2120.85, 10.5, 8.9, 2.75, 5.15, 'gable', 'd', { continuous: true }], [1252.65, 2123.94, 5.4, 3.5, 2.6, 3.95, 'gable', 'd']), roofOutline: [[1244.26, 2117.51], [1254.19, 2115.82], [1255.62, 2124.18], [1245.68, 2125.87]] },
    add: [{ kind: 'board-fence', path: [[1260.75, 2122.17], [1260.61, 2111.58]], height: 1.72, colour: '#867860' },
      { ...sash(.5, .75, null, 3.35, .95), gable: true }, stack([1251.06, 2119.78], 234.47, 5.95),
      porch(.47, .94, 2.1, 'main', 2, { surveyedSupports: true, eave: 2.5, datum: 234.68, postWidth: .3,
        postColour: cream, deckColour: '#a18b75', stepAt: .5 }),
      sash(.197, .96, null, .63, 1.55), door(.558, '#a8815e', .8), lamp(.488), sash(.78, .9, null, .65, 1.51),
      drain(.014), drain(.98), ...side('left', .34, .74), ...side('right', .22, .69), ...side('back', .31, .79)],
    driveway: strip([[1259.32, 2137.3], [1258.18, 2126.6], [1256.47, 2114.99]], 3.12, 'gravel'),
    entryWalk: strip([[1258.76, 2128.67], [1252.02, 2129.7], [1251.6, 2127.2]]),
    planting: [bed(.198, 2.61, .86, 4, '#b47770')],
    outline: [[1244.26, 2117.51], [1254.19, 2115.82], [1255.4, 2122.9], [1250.03, 2123.81], [1250.25, 2125.09], [1245.68, 2125.87]],
  }],
  [1067888292, [2974, 2978, 2976], {
    style: brick('#95664d', '#bc8964', '#e6dfcb'),
    fit: base(.24),
    add: [shrub([1280.15, 2131.85], 2.81, 1.89, '#506528'), shrub([1282.57, 2131.46], 1.93, 1.53, '#657837'),
      sash(.094, 1.15, '#839286', .73, 1.41), sash(.267, 1.13, '#839286', .73, 1.41),
      door(.47, '#634431', .38), lamp(.429), picture(.637, 2.74, .61, 1.44), garage(.887, 3.92, white),
      drain(.012), drain(.75), drain(.988), stack([1277.14, 2115.35], 233.564, 6.13, '#754a39'),
      ...side('left', .24, .72), ...side('back', .12, .32, .58, .8)],
    driveway: strip([[1287.1, 2137.13], [1285.28, 2128.87], [1283.57, 2123.71], [1283.52, 2119.87]], 4.92),
    entryWalk: strip([[1284.02, 2124.88], [1274.52, 2125.06], [1274.46, 2119.96]]),
    planting: [...row([.57, .626, .68], 1.73, 1.1, '#50662b', 1.43), bed(.294, 4.8, .85, 4, '#dbb86a')],
  }],
]);

survey('2nd Street', [1258.55, 2230.84], [
  [94412962, [2987, 2985], {
    style: siding('#efe8bf', '#93806a'), fit: base(.24),
    add: [garage(.135, 2.96, white), sash(.326, 1.59, null, .86, 1.11), door(.548, '#312f2c', .34), lamp(.497),
      porch(.465, .633, 1.11, 'shed', 2, { roofRise: .31, postWidth: .11, colour: white, deckColour: '#a5a090' }),
      sash(.794, 1, null, .96, 1.09), drain(.013), drain(.985), ...side('right', .23, .44), ...side('back', .2, .5, .78)],
    planting: [bed(.788, 4.42, .72, 6, '#bd6656'), bush(.928, .71, .39)],
    driveway: strip([[1276.1, 2233.41], [1275.99, 2246.97]], 3.31, 'gravel'),
    entryWalk: strip([[1275.9, 2244.91], [1269.8, 2244.67], [1269.78, 2245.74]]),
    remove: [[1269.5, 2244.5, 3.457, 1.5]],
  }],
]);

// Paul, north of Orchard. The older scan interpreted the overhead distribution
// line as a sequence of narrow, equally high trees. Only remove matching
// returns on the open verge shown in 2910–2917. Keep the shade tree opposite.
survey('Paul Street', [1217.99, 1799.37], [
  // Sage grey-green siding with pale trim under a dark grey roof; the east
  // gable is weathered grey boards over faded red paint (2912, December 21).
  [985526401, [2912, 2913, 2917, 2916], {
    style: { ...siding('#85907b', '#5a5c59', '#d6d5cd'), wall2: { where: 'gables', material: 'wood', colour: '#c4c1b8' } },
    fit: base(.19),
    add: [sash(.185, .85, '#474d45', .76, 1.12), door(.423, '#5d5146', .82), lamp(.486), sash(.729, 1.21, '#535346'),
      drain(.012), drain(.986), ...side('left', .29, .68), ...side('right', .18, .73), ...side('back', .27, .71)],
    driveway: strip([[1216.28, 1818.16], [1204.71, 1818.19], [1190.77, 1818.06]], 3.25, 'gravel'),
    entryWalk: strip([[1211.24, 1818.18], [1211.23, 1811.19], [1209.47, 1811.19]]),
    planting: [bush(.724, 1.96, 1.28, '#536539'), bush(.872, 1.1, .77)],
  }],
  // Narrow white outbuilding with the gable facing Paul. Its long side is
  // almost blank. The square door and high side light show best in 2914.
  [472016888, [2909, 2914], {
    style: siding('#e4e4dc', '#827e73'),
    fit: { ...base(.1), blankFaces: ['left', 'back'] },
    add: [door(.336, '#d5d1c2', .95), door(.72, white, .95), drain(.03), drain(.97),
      sash(.157, .81, null, 1.22, .8, 'right')],
    entryWalk: strip([[1223.86, 1812.85], [1229.11, 1812.85]], 1.44, 'gravel'),
  }],
]);
survey('Paul Street', [1218.52, 1830.55], [
  [184292005, [2915, 2916, 2917, 2910], {
    style: siding('#a9bed3', '#666561'),
    fit: base(.28),
    add: [sash(.1, .8, null, .62, 1.44), sash(.25, .8, null, .62, 1.44), door(.44, '#e0e2db', .89), sash(.65, .8, null, .7, 1.38),
      drain(.012), drain(.982), stack([1204.8, 1829.5], 239.859, 4.85, '#63605d'),
      ...side('left', .29, .74), ...side('right', .37, .79), ...side('back', .22, .59)],
    driveway: strip([[1216.18, 1822.56], [1200.23, 1822.62], [1196.55, 1826.78], [1196.4, 1834.5]], 3.14, 'gravel'),
    entryWalk: strip([[1211.27, 1822.61], [1211.31, 1831.74], [1209.03, 1831.74]]),
    remove: [[1209.5, 1829.5, 4.016, 3]],
  }],
]);

// South of Orchard the low cottage has a road-facing entrance and
// the end gable over a second door and side ramp along the gravel drive.
survey('Paul Street', [1219.99, 1891.73], [
  [892287215, [2922, 2919], {
    style: siding('#ebe5d4', '#937f68'),
    fit: { ...base(.34), parts: [gable([1234.5, 1878], 10.6, 8.7, .022, 2.94, 4.84, .022, 239.14)] },
    add: [sash(.184, .86), door(.438, '#8c483f', .87), lamp(.508), sash(.706, 1.52), drain(.02), drain(.979),
      { ...porch(.445, .938, 1.34, 'none', 0, { railing: true, colour: cedar,
        ramp: { side: 'left', length: 3.6, width: 1.08, deckColour: '#977758' } }), face: 'right' },
      sash(.266, .94, null, 1.08, 1.08, 'right'), door(.748, white, .94, 'right'), ...side('left', .24, .57), ...side('back', .23, .76)],
    driveway: strip([[1222.8, 1886.3], [1233.51, 1886.37], [1246.27, 1886.9]], 3.12, 'gravel'),
    entryWalk: strip([[1227.88, 1886.33], [1227.94, 1877.17], [1230.16, 1877.2]]),
    planting: [bush(.284, 1.54, 1.22), bush(.743, 1.53, 1.43), bed(.856, 1.68, .91, 3, '#ead5bf')],
  }],
]);
survey('Paul Street', [1220.48, 1921.73], [
  [498794346, [2925, 2926, 2927], {
    style: { ...siding('#eceae0', '#78877c'), roofMaterial: 'metal', metalPanelWidth: .43 },
    fit: base(.72, 238.46),
    add: [cladding(0, 1, 'concrete', '#999589', .08, -.72),
      porch(.235, .41, 1.43, 'none', 0, { stepRails: true, colour: '#84684b', deckColour: '#9e8367' }),
      sash(.129, .84, null, .64, 1.03), door(.342, white, .9), lamp(.392), sash(.473, 1.1, null, .63, 1.11),
      sash(.58, 1.1, null, .63, 1.11), sash(.855, 1.18, null, .69, 1.07), drain(.02), drain(.986),
      ...side('left', .517), ...side('back', .17, .43, .78)],
    entryWalk: strip([[1223.5, 1914.1], [1236.52, 1914.29]], .98, 'gravel'),
    driveway: strip([[1223.97, 1920.48], [1237.43, 1920.39]], 3.16, 'gravel'),
  }],
  // Both overhead doors share one weathered header. Keep the lot's original
  // residential classification for save compatibility.
  [549228406, [2926, 2925, 2927], {
    style: siding('#d5d2c4', '#93958b', '#bdb8aa'),
    fit: { ...base(.07), blankFaces: ['left', 'back', 'right'] },
    add: [garage(.263, 3.59, '#d7d5ca'), garage(.738, 3.58, '#c5c4b9'), vent(.5, 2.91), drain(.013), drain(.976)],
    driveway: strip([[1224.57, 1929.18], [1231.65, 1929.37], [1237.47, 1929.5]], 6.82, 'gravel'),
    planting: [bush(.963, 1.48, 1.41, '#506231')],
  }],
]);

// Collier. Two doors on the tall blue workshop flank a narrow service
// entrance. The second bay stood open. The deck belongs on the recessed
// link between wings, with the lower, cross-gabled wing to the right.
survey('Collier Street', [1299.8, 1954.73], [
  [494613366, [2945, 2929], {
    style: { ...siding('#65849a', '#aeb6b4'), wall: 'metal', roofMaterial: 'metal', metalPanelWidth: .31 },
    fit: { ...base(.43), parts: [
      gable([1318.65, 1947.13], 13.1, 12.35, 3.139, 3.54, 5.48, 1.57, 237.584),
      gable([1317.48, 1962.04], 16.8, 8.54, 1.57, 3.04, 4.6, 1.57, 237.584),
      { ...gable([1314.9, 1955.63], 4.91, 4.03, 1.57, 2.91, 3.22, 3.139, 237.584), type: 'hip' },
    ] },
    add: [{ ...garage(.109, 3.19, '#d6d8d5'), h: 2.39 }, door(.248, white, .86),
      { ...garage(.382, 3.43, '#d9dbd9', 'front', 2.8), h: 2.43, shelving: true, wallAt: [1312.4, 1950.35] },
      lamp(.297), drain(.016), drain(.487), door(.554, white), sash(.618, .95),
      porch(.51, .65, 2.28, 'none', 0, { railing: true, stepRails: true, stepAt: .54, colour: '#a18d76', deckColour: '#998064' }),
      sash(.787, 1.09), ...side('right', .19, .48, .752), ...side('back', .17, .38, .81)],
    driveway: { path: [[1302.51, 1951.26], [1308.46, 1951.01], [1312.49, 1950.01]], widths: [3.54, 3.84, 4.8], material: 'gravel' },
    entryWalk: strip([[1308.42, 1951.01], [1310.49, 1955.06], [1312.47, 1955.03]]),
  }],
]);

survey('East Herriman Street', [1332.32, 1979.71], [
  [731652656, [2934, 2935, 2943], {
    style: siding('#bd8565', '#866f5e'), fit: base(.41, 237.63),
    add: [sash(.122, 1.24, '#623d32'), picture(.317, 2.72), door(.531, '#6f4335'), lamp(.567), sash(.751, 1.32),
      sash(.903, .92), porch(.374, .654, 2.11, 'shed', 3, { railing: true, stepRails: true,
        deckColour: '#916548', colour: '#865f46', roofRise: .44, stepAt: .56 }),
      drain(.019), drain(.98), ...side('left', .28, .66), ...side('right', .319, .682), ...side('back', .27, .58, .83)],
    planting: [bed(.74, 2.24, 1.08, 4, '#d29f84'), bush(.809, .99, .61)],
    entryWalk: strip([[1339.39, 1978.82], [1338.82, 1971.65], [1338.53, 1966.84]]),
  }],
]);
survey('East Herriman Street', [1363.12, 1979.32], [
  [46438527, [2944, 2943, 2935], {
    // Entry steps and the bay face Herriman. The side wall runs along Linn.
    front: 3.065,
    style: siding('#4d5f68', '#a7896d'),
    fit: { ...base(.57, 237.58), parts: [
      gable([1356.81, 1960.43], 6.65, 10.08, 1.494, 3.11, 4.8, 3.065, 237.21),
      gable([1363.43, 1959.94], 6.62, 10.08, 1.494, 3.02, 4.48, 1.494, 237.21),
    ] },
    add: [sash(.249, 1.84, null, .85, 1.26), door(.576, '#61443c', .55), lamp(.646), picture(.801, 2.64, .86, 1.24),
      porch(.302, .713, 2.17, 'none', 0, { railing: true, stepRails: true, stepAt: .645,
        deckColour: '#874637', colour: '#783c30' }), drain(.01), drain(.983),
      ...side('left', .47, .76), ...side('right', .21, .663), ...side('back', .26, .72)],
    entryWalk: strip([[1360.85, 1977.92], [1361.67, 1971.65], [1361.55, 1967.2]]),
    planting: [bed(.832, 3.66, .81, 5, '#dabfa8'), bush(.963, 1.08, .61)],
    remove: [[1357.5, 1965.5, 4.53, 3]],
  }],
]);

// The serviceable side of the older Missouri cottage is the porch on
// the east. The narrow cross gable sits above the two paired windows.
survey('Missouri Avenue', [1314.92, 1622.05], [
  [394509558, [2871, 2874, 2875], {
    front: Math.PI / 2 - .024,
    style: { ...siding('#d9d7c6', '#b9baba', '#edead9'), roofMaterial: 'metal', metalPanelWidth: .47 },
    fit: { ...base(.35), parts: [
      gable([1296.55, 1612.4], 7.3, 9.5, 3.117, 3.1, 5.84, 3.117, 242.113),
      gable([1296.44, 1606.5], 4.9, 9.5, 3.117, 3.19, 5.44, 1.546, 242.113),
    ] },
    add: [porch(.03, .596, 2.13, 'shed', 3, { postWidth: .101, postColour: '#897657', deckColour: '#948a79',
        roofRise: .43, stepAt: .42 }),
      sash(.121, .92, null, .57, 1.55), door(.359, '#625348', .84), lamp(.422), sash(.507, .87, null, .56, 1.59),
      sash(.74, .82, null, .59, 1.52), sash(.841, .82, null, .59, 1.52), vent(.794, 4.01, 'front', .63),
      drain(.013), drain(.981), ...side('left', .24, .64), ...side('right', .21, .48, .81), ...side('back', .27, .76)],
    entryWalk: strip([[1312.5, 1612.1], [1306, 1612.1], [1303.51, 1612.64]]),
    planting: [bush(.049, .78, .59, '#6a733a', 2.41)],
    remove: [[1297.5, 1616.5, 6.042, 2], [1297.5, 1603.5, 5.579, 1.5, 1]],
  }],
]);

survey('Chicago Avenue', [1424.76, 1620.82], [
  [293304120, [2893, 2897, 2892], {
    style: siding('#edebe0', '#938677'),
    fit: { ...base(.24), parts: sections(1.5419, 238.99, [1405.22, 1622.8, 8.14, 9.51, 2.65, 3.95, 'gable', 'd']) },
    add: [porch(.056, .653, 1.67, 'gable', 2, { gableFill: true, gableColour: '#edeae3', postWidth: .121,
        deckColour: '#b6b4a6', roofRise: 1.06, stepAt: .38 }),
      sash(.187, .86), door(.441, coal, .66), lamp(.514), sash(.777, .92),
      drain(.013), drain(.981), ...side('left', .35, .74), ...side('right', .41, .71), ...side('back', .28, .72)],
    planting: [bush(.565, 1.92, 1.69, '#4a6528', 2.33), bush(.91, 1.25, .67)],
    driveway: strip([[1421.7, 1630.26], [1410.6, 1630.34], [1399, 1630.27]], 3.11, 'gravel'),
    entryWalk: strip([[1412.2, 1630.3], [1412.1, 1623.44], [1410.86, 1623.44]]),
  }],
]);

// Two neighbouring white houses. From Orchard the tall north gable
// rises behind an enclosed entry. The long ramp belongs to the next
// house, recognizable by its low hip roof and the garage on the south.
survey('Collier Street', [1295.34, 1877.43], [
  [813146142, [2804, 867], {
    front: 1.562,
    style: siding('#eae9e4', '#665f5c'),
    fit: { ...base(.51), wallEaves: 'split', parts: [
      gable([1283.78, 1889.21], 9.4, 7.34, 3.133, 3.29, 5.83, 3.133, 239.428),
      { ...gable([1288.32, 1889.21], 9.39, 1.75, 3.133, 2.74, 3.14, 3.133, 239.428), type: 'hip' },
      { ...gable([1279.04, 1889.29], 9.39, 3.11, 3.133, 2.76, 3.11, 3.133, 239.428), type: 'hip' },
    ] },
    add: [stack([1284.13, 1889.62], 239.428, 6.23, '#775442'), door(.557, '#665345', .77), lamp(.638),
      porch(.461, .665, 1.18, 'none', 0, { stepRails: true, colour: '#67543e', deckColour: '#8c8072' }),
      sash(.249, .86, null, .64, 1.5), drain(.014), drain(.979),
      sash(.263, .82, null, .77, 1.36, 'right'), sash(.867, 1.59, null, 1.22, .74, 'right'),
      ...side('left', .36, .61), ...side('back', .26, .72)],
    driveway: strip([[1295.12, 1896.77], [1282.74, 1896.9], [1272.2, 1896.71]], 3.21, 'gravel'),
    entryWalk: strip([[1291.42, 1896.76], [1291.34, 1888.68], [1290.28, 1888.68]]),
  }],
]);

survey('Collier Street', [1298.07, 1894.16], [
  [619297124, [2805, 2804, 867], {
    style: siding('#ecebe2', '#837a73'),
    fit: { ...base(.62, 239.09), parts: [
      { ...gable([1282.13, 1911.74], 13.62, 10.06, 3.125, 3.33, 5.37, 3.125, 238.523), type: 'hip' },
      { ...gable([1288.13, 1916.01], 4.93, 1.91, 3.125, 2.93, 3.33, 3.125, 238.523), type: 'hip' },
    ] },
    add: [sash(.168, 1.08, null, .79, 1.18), door(.449, '#6b4c36', .69), lamp(.515), sash(.658, .95), sash(.875, .88),
      porch(.37, .841, 1.92, 'shed', 3, { postWidth: .1, postColour: '#756750', colour: '#815940',
        hipped: true, roofRise: .51, deckColour: '#958576',
        ramp: { side: 'front', at: .24, length: 5.28, width: 1.21, deckColour: '#9b7b61' } }),
      drain(.017), drain(.975), ...side('right', .32, .67), ...side('left', .27, .63), ...side('back', .21, .49, .78)],
    entryWalk: strip([[1295.91, 1912.23], [1294.19, 1912.19]], 1.26),
    planting: [bush(.918, 2.59, 1.58, '#496629', 1.66), bed(.762, 2.72, .82, 4, '#d1bfa1', 2.39)],
  }],
]);

// The single bay stands beyond the long ramp. Estimate the unseen back
// from its visible south elevation and keep the measured house separate.
export function collierGarage() {
  const poly = [[1283.45, 1919.39], [1292.23, 1919.39], [1292.23, 1923.76], [1283.45, 1923.76]];
  const parts = [{ ...gable([1287.84, 1921.575], 8.78, 4.37, Math.PI / 2, 2.57, 2.74, Math.PI / 2, 238.3), type: 'hip' }];
  return applyStreetFit({
    id: 810002805, poly, kind: 'garage', name: '', front: Math.PI / 2, height: 2.57, ridge: 2.74, roof: 'hip',
    storeys: 1, src: 'street-reference',
    roofParts: parts,
  }, {
    streetReference: { street: 'Collier Street', camera: [1299.22, 1923.57], views: [867, 868, 2805] },
    style: siding('#e0ded9', '#a4a6a0'), fit: { ...base(.06), parts, blankFaces: ['back'] },
    add: [{ ...garage(.501, 3.15, '#dddbd0', 'front', 2.59), h: 2.16, shelving: true, wallAt: [1292.23, 1921.575] }, door(.36, white, .88, 'right'),
      sash(.183, 1.38, null, 1.41, .52, 'left'), drain(.98),
      shrub([1291.2, 1925.54], 1.68, 1.02, '#4e602d'), shrub([1291.37, 1927.83], 1.97, 1.27, '#455f2c'),
      shrub([1290.78, 1929.22], 1.11, .75, '#6f8640')],
    driveway: strip([[1295.98, 1921.53], [1292.19, 1921.55]], 3.59),
  });
}

export const paulPhotoIds = [...homes.keys()];

export function fitPaulBlocks(b, exclusions) {
  const spec = homes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit || b.door || b.venue || b.style?.source === 'seen') return b;
  const fitted = applyStreetFit(b, spec);
  if (fitted === b) return b;
  if (spec.remove) exclusions?.push(...spec.remove);
  return spec.front == null ? fitted : { ...fitted, front: spec.front };
}

// Keep live trunks at their scan positions. Use the shape of the canopy
// in the photographs to estimate its two radii, bearing and lowest leaves.
// New understory and distant trees are separate from measured returns.
// Keep the four measured 3DEP ellipses by the workshop and along Herriman.
const gardens = new Map([
  [968914711, {
    add: [[1238.3, 2125.1, 5.32, 3.78, 4.1, 3.64, 19, .46],
      [1236.2, 2130.7, 3.38, 2.51, 2.88, 2.32, 11, .31], [1237.9, 2117.1, 12.9, 5.27, 6.1, 5.53, 93, 2.73]],
    shape: [[1240.5, 2131.5, 6.68, 3, 3.76, 3.41, 9, .86]],
  }],
  [1067888292, {
    shape: [[1279.5, 2130.5, 6.79, 3, 3.81, 3.23, 42, .92]],
    species: [[1288.5, 2128.5, 'spruce']],
    add: [[1281.74, 2132.45, 3.54, 2.12, 2.61, 2.12, 121, .38]],
  }],
  [184292005, {
    add: [[1192.2, 1827.4, 8.08, 4.54, 4.72, 4.35, 143, 1.34],
      [1190.12, 1836.73, 0, 0, 5.93, 5.12, 11, 3.3]], // 2915, 2920: a gap there; height 0 keeps the place
  }],
  [892287215, { species: [[1226.5, 1875.5, 'spruce']] }],
  [549228406, {
    add: [[1238.4, 1935.47, 5.82, 3.75, 4.26, 3.82, 92, .78],
      [1247.24, 1924.77, 8.7, 4.26, 4.95, 4.71, 12, 2.2],
      [1256.12, 1938.38, 6.62, 4.12, 4.36, 3.96, 50, 1.84],
      [1244.11, 1934.55, 7.75, 4.39, 4.64, 4.18, 134, 1.39]],
    shape: [[1241.5, 1923.5, 4.01, 2, 2.24, 1.93, 37, .63]],
  }],
  [731652656, {
    shape: [[1342.5, 1970.5, 8.93, 3, 4.51, 4.23, 88, 2.11]],
    add: [[1334.83, 1969.86, 4.47, 2.32, 2.73, 2.19, 97, .57]],
  }],
  [46438527, {
    shape: [[1365.5, 1949.5, 12.5, 6, 6.47, 5.83, 103, 3.33]],
  }],
  // 2805 and 0867 show the ramp and garage where the scan had a sapling (removed in dec21b-trees.js).
  [619297124, {
    add: [[1274.49, 1915.1, 8.62, 4.21, 4.75, 4.06, 32, 2.08],
      [1268.52, 1907.1, 9.41, 4.39, 5.11, 4.34, 48, 1.44]],
  }],
]);

export function applyPaulGardens(course, fitted) {
  const added = [], profiles = [], species = [];
  for (const id of fitted) {
    const garden = gardens.get(id);
    if (!garden) continue;
    for (const [x,z,h,r] of garden.add ?? []) added.push([x,z,h,r,0]);
    profiles.push(...(garden.add ?? []).filter(row => row[2] > 0), ...(garden.shape ?? []));
    species.push(...(garden.species ?? []));
  }
  if (added.length) course.photoTrees = [...(course.photoTrees ?? []), ...added];
  if (profiles.length) course.treeCrownProfiles = [...(course.treeCrownProfiles ?? []), ...profiles];
  if (species.length) course.treeSpecies = [...(course.treeSpecies ?? []), ...species];
}
