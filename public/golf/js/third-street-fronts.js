// Third Street by the railroad. Use the newer view when the two sides of
// a time gap disagree. All surveyed ground points are metres on the atlas.
// Wall heights and the inaccessible sides of the yards are estimates.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';

const { door, lamp, sash, porch, drain, garage, cladding, siding, picture, row, bed,
  bush, cream, white, coal } = frontage;
const buildings = new Map();
function survey(street, camera, rows) {
  for (const [id, views, spec] of rows) buildings.set(id, { ...spec, streetReference: { camera, street, views } });
}
const base = (height, colour = '#939086') => ({ foundation: { material: 'concrete', height, colour } });
const wing = (c, w, d, angle, eave, ridge, ridgeDir, datum, type = 'gable') =>
  ({ c, w, d, angle, heading: 'compass', type, eave, ridge, ridgeDir, datum, continuous: true });
const walk = (path, width = 1.08, material = 'concrete') => ({ path, widths: path.map(() => width), material });
const paved = (poly, colour = '#bcb6a9', material = 'concrete') => ({ material, poly, colour, driveable: true });
const side = (face, ...us) => us.map(u => sash(u, .9, null, .9, 1.13, face));
const service = (u, face = 'front') => ({ ...door(u, '#443d38', 1, face), plain: true, frame: '#31312d' });
const utility = (u, face = 'front') => ({ kind: 'service-meter', u, face });
const fixed = (u, w, h, y, face = 'front') => ({ kind: 'window', face, u, w, h, y, panes: [1,1], frame: '#393c37' });
const flood = (u, face = 'front', y = 2.93) => ({ kind: 'wall-floodlights', face, u, y });
const fence = (a, b, height, colour, finish) => ({ kind: 'board-fence', path: [a,b], height, colour, finish });
const mesh = (a,b) => fence(a, b, 1.83, '#9a9d96', 'woven-wire');
const shrub = (c, width, height, colour) => ({ kind: 'yard-shrub', c, width, height, colour });

// The 2013 view (3011) still shows the old cottage. In July 2023 the
// tall rear shop and the long, lower office form an L around the apron.
// Face the office strip east and the gable end with the handrail south.
survey('West 3rd Street', [1057.97, 2139.97], [
  [399505852, [3009], {
    kind: 'industrial', front: Math.PI / 2 - .011,
    style: { form: 'commercial', wall: 'metal', wallColour: '#cbccc6', roofMaterial: 'metal',
      metalPanelWidth: .33, roofColour: '#83837d', trim: '#484a44' },
    fit: { ...base(.13), noSign: true, wallEaves: 'split', blankFaces: ['back','right'], parts: [
      wing([1035.35, 2115.01], 31.81, 13.59, 3.131, 3.78, 5.83, 3.131, 234.509),
      wing([1047.64, 2102.53], 11.28, 7.45, 1.56, 5.18, 6.15, 1.56, 234.509),
    ] },
    add: [
      service(.273, 'left'), flood(.273, 'left', 2.79), drain(.531, 'left'),
      porch(.213, .334, 1.42, 'none', 0, { face: 'left', stepRails: true, colour: '#393a35', concreteColour: '#9d9991' }),
      ...[.218, .351, .48, .668].map(u => fixed(u, 1.67, 1.29, .91)),
      service(.573), flood(.094), flood(.477), flood(.669), drain(.012), drain(.512), drain(.754),
      { ...garage(.877, 4.62, '#babcb7'), h: 3.74, panels: [1, 9], wide: true },
      { kind: 'yard-bin', c: [1051.23, 2107.44] },
      { kind: 'yard-grate', c: [1045.37, 2130.63] },
      shrub([1030.41, 2131.8], 1.38, 2.36, '#415833'),
      shrub([1031.97, 2132.27], 2.13, 1.16, '#617042'),
      shrub([1032.39, 2133.37], 1.54, .82, '#94845a'),
    ],
    // Keep the large bay and the aisle between the two rows open.
    parked: [
      [93000, 1046.52, 2126.74, -1.57, 'car', 0xb9b6ad, 'sedan2000'],
      [93001, 1046.62, 2122.85, -1.53, 'pickup', 0x9d3530, 'extcab'],
      [93002, 1046.51, 2115.9, -1.59, 'pickup', 0xe8e8de],
      [93003, 1057.38, 2124.7, -.02, 'pickup', 0x606363, 'crewcab'],
    ],
    // Two aprons share a seam along the concrete under the office windows.
    paving: [
      paved([[1042.03, 2106.2], [1053.34, 2106.2], [1063.69, 2108.4], [1063.82, 2133.79],
        [1060.44, 2139], [1045.97, 2139.4], [1043.39, 2130.78], [1042.21, 2130.78]], '#afa99d'),
      paved([[1028.69, 2130.86], [1043.39, 2130.78], [1043.99, 2132.82], [1028.72, 2132.92]], '#c4bfb3'),
    ],
    entryWalk: walk([[1035.25, 2140.22], [1035.14, 2132.6]], 1.31),
    remove: [[1037.5, 2131.5, 6.013, 3], [1043.5, 2120.5, 4.14, 1.5],
      [1043.5, 2108.5, 5.425, 3], [1043.5, 2115.5, 4.101, 3.646]],
  }],
]);

// The narrow glass panels facing the crossing are not a front door.
// View 3007 shows the service entrance under a small canopy on the west.
// Leave an opening in the wire fence from the drive into the yard.
survey('West 3rd Street', [1068.59, 2139.9], [
  [665729149, [3007, 3006], {
    kind: 'industrial', front: 3 * Math.PI / 2 - .008,
    style: { form: 'commercial', wall: 'block', wallColour: '#e3dfd3', trim: '#776457', roof: 'flat', roofColour: '#6e6256' },
    fit: { ...base(.13), noSign: true, blankFaces: ['back', 'right'] },
    add: [
      ...['front','back','left','right'].map(face => ({ ...cladding(0,1,'metal','#6f5348',3.94,3.69), face })),
      ...[.212, .794].map(u => ({ ...fixed(u, .89, 2.65, .33, 'left'), panes: [1, 3] })),
      utility(.046), utility(.078), fixed(.178, 1.82, 1.21, 1.04), service(.279), lamp(.309),
      porch(.116, .323, 1.19, 'shed', 2, { postWidth: .071, roofRise: .11, colour: '#7d776d', roofColour: '#8a7863' }),
      { ...garage(.481, 3.11, '#a48c73'), h: 2.93, panels: [1, 7] },
      ...[.626, .714, .802].map(u => fixed(u, .95, 2.14, .29)), service(.924),
      { kind: 'yard-floodlight', c: [1065.42, 2157.78] },
      { kind: 'yard-floodlight', c: [1078.72, 2157.65] },
      mesh([1082.35, 2157.79], [1073.35, 2157.85]), mesh([1073.35, 2157.85], [1073.54, 2161.19]),
      mesh([1066.61, 2157.9], [1055.12, 2157.94]), mesh([1066.61, 2157.9], [1066.84, 2161.26]),
    ],
    driveway: { path: [[1069.19, 2145.66], [1069.94, 2152.61], [1069.98, 2158.2]],
      widths: [7.31, 6.43, 6.19], material: 'concrete' },
    parked: [
      [93004, 1061.78, 2163.04, 1.59, 'car', 0x243e66, 'smallcross'],
      [93005, 1058.27, 2168.12, .008, 'suv', 0xc6c8c2],
    ],
    paving: [paved([[1055.07, 2157.83], [1082.48, 2157.78], [1082.61, 2180.54],
      [1065.94, 2180.54], [1055.2, 2176.22]], '#b2aa9b')],
    remove: [[1086.5, 2154.5, 4.014, 1.5], [1093.5, 2166.5, 4.971, 1.5, 1]],
  }],
]);

// 3016 shows three high windows on the end gable. The entry with the
// rail, concrete walk and garage in 3012 faces the side drive instead.
survey('West 3rd Street', [1000.95, 2144.11], [
  [128440831, [3016, 3012, 3013, 3015], {
    front: Math.PI / 2 - .004,
    style: siding('#b5a890', '#756b5f'),
    fit: { ...base(.32), wallEaves: 'split', parts: [
      wing([1006.21, 2120.61], 16.91, 11.43, 3.137, 2.98, 4.97, 3.137, 233.298),
      wing([1002.74, 2106.69], 13.6, 12.46, 1.566, 2.89, 4.46, 3.137, 233.298),
    ] },
    add: [
      sash(.111, 1.14, null, .95, 1.13), door(.254, '#60483b', .57), lamp(.294), sash(.388, 1.55),
      porch(.206, .297, 1.35, 'none', 0, { stepRails: true, colour: '#b69d7c' }),
      sash(.475, .77), sash(.526, .77), garage(.782, 4.92, '#deddd8'), drain(.012), drain(.554),
      ...[.389, .593, .806].map(u => sash(u, .98, null, 1.13, .98, 'left')),
      ...side('back', .32, .62),
      fence([984.1, 2128.89], [998.02, 2128.79], 1.84, '#eeece5', 'panel'),
      fence([998.16, 2128.79], [1000.51, 2128.79], 1.82, '#e3e3df', 'panel'),
    ],
    driveway: { path: [[1018.61, 2140.06], [1018.42, 2128.44], [1018.31, 2114.81], [1017.64, 2106.93]],
      widths: [5.96, 6.11, 6.53, 7.21], material: 'concrete' },
    entryWalk: walk([[1012.49, 2140.1], [1012.41, 2128.57], [1013.37, 2121.77]], 1.14),
    paving: [paved([[1009.47, 2103.28], [1018.83, 2103.29], [1019.34, 2111.76], [1009.54, 2111.79]]),
      paved([[998.19, 2128.71], [999.51, 2128.71], [999.53, 2139.51], [998.15, 2139.58]])],
    remove: [[1012.5, 2113.5, 3.572, 1.5]],
  }],
]);

survey('West 3rd Street', [1029.93, 2144.15], [
  [1065116899, [3010], {
    style: siding('#82909b', '#776e60'),
    fit: { ...base(.38), parts: [wing([1030.795,2163.055], 10.607, 11.669, 1.534, 2.93, 4.17, 1.534, 234.27, 'hip')] },
    add: [cladding(.259, 1, 'brick', '#ac8a71', .89, -.51),
      { ...garage(.155, 2.56, '#a19f91', 'front', 2.51), wallAt: [1034.29, 2157.06], h: 2.04, shelving: true },
      picture(.482, 1.97, .95, 1.15), lamp(.614), door(.686, '#dde2df', .63), sash(.879, 1.07, null, .91, 1.29),
      porch(.621, .746, .97, 'none', 0, { stepRails: true, colour: '#484b49' }),
      drain(.016), drain(.985), ...side('left', .48, .73), ...side('right', .21, .66), ...side('back', .34, .73)],
    driveway: walk([[1034.72, 2146.18], [1034.21, 2157.13]], 3.34),
    entryWalk: walk([[1034.28, 2153.71], [1028.61, 2153.89], [1028.59, 2156.76]]),
    planting: [...row([.793,.874,.95], 1.19, .91, '#495634')],
  }],
]);

// The reverse view of 3017 shows the drive beside the broad picture
// window, on the west side of the little tan house. Retain the scan roof.
survey('West 3rd Street', [939.47, 2145.48], [
  // White siding since the 2013 pictures (4524, July 2023).
  [366739833, [3019,3021,3017], {
    style: siding('#e4e4e1', '#a78b6e'), fit: base(.36),
    add: [picture(.22, 2.82, .6, 1.44), door(.464, white, .69), lamp(.526), sash(.641,.83),
      sash(.853,1.38), drain(.014), drain(.985),
      porch(.392,.537,.93,'none',0,{ concreteColour:'#a19a89', treadWidth:1.41 }),
      shrub([934.31,2128.51],2.93,3.1,'#4a6036'), shrub([935.18,2130.62],2.14,2.17,'#6b733e'),
      ...side('left', .29, .69), ...side('right', .26, .61), ...side('back', .14, .49, .78)],
    parked: [[93008,938.01,2134.42,.012,'pickup',0x953e3b,'extcab']],
    driveway: walk([[937.94,2140.93],[938.08,2127.35],[938.44,2112.63]], 3.08),
    entryWalk: walk([[948.48,2136.37],[947.71,2131.67],[946.54,2126.69]]),
    planting: [bed(.22,3.47,.88,6,'#bc7552'), bush(.696,1.57,.76), bed(.853,2.27,.8,4,'#cf9c58')],
  }],
]);
survey('West 3rd Street', [970.52, 2144.52], [
  [417463002, [3017], {
    style: siding('#b19076', '#b2946f'), fit: base(.29),
    add: [picture(.171, 2.54), door(.37, white, .71), lamp(.431), sash(.563, .81),
      sash(.83, 1.72), drain(.013), drain(.98), ...side('left', .25, .61), ...side('back', .31, .77)],
    entryWalk: walk([[963.09, 2140.89], [963.11, 2133.74], [966.47, 2129.91], [966.47, 2124.94]]),
    planting: [bush(.25, 1.45, .93, '#6a7640')],
  }],
]);
survey('West 3rd Street', [1000.95, 2144.11], [
  [587522872, [3014], {
    style: siding('#e7e5d7', '#766d63'),
    fit: { ...base(.28), parts: [wing([978.43, 2164.52], 18.7, 11.27, 1.56, 2.89, 4.75, 1.56, 232.379)] },
    add: [sash(.074, .91, null, 1, 1.15), picture(.293, 1.98), door(.489, cream, .79), lamp(.534),
      garage(.79, 4.31, '#dfddd0'), drain(.013), drain(.565), drain(.98),
      sash(.217, .72, null, 1.33, .71, 'left'), sash(.654, .83, null, .81, 1.37, 'left'),
      ...side('right', .39, .77), ...side('back', .17, .33, .57, .74)],
    driveway: walk([[972.68, 2147.47], [973.04, 2158.95]], 4.56),
    entryWalk: walk([[973.05, 2155.54], [978.54, 2155.7], [978.55, 2160.41]]),
    planting: [bush(.281, 2.81, 1.32, '#3d512e', 1.16)],
  }],
]);

// Across Ashley the apparent second little house is the detached garage.
// Follow the long white door, high square window and gravel fan in 3005.
survey('East 3rd Street', [1148.61, 2138.47], [
  [121891383, [3005, 3003, 3002], {
    kind: 'garage', style: siding('#ebece6', '#95948d'), front: Math.PI,
    fit: { ...base(.08), blankFaces: ['back'], parts: [
      wing([1136.25, 2115.26], 8.29, 7.13, 1.57, 2.51, 3.62, 1.57, 237.762),
    ] },
    add: [{ ...garage(.363, 5.47, '#e7e8df'), panels: [1, 6] }, sash(.863, 1.22, null, 1.09, .91),
      service(.628, 'right'), drain(.016), drain(.982), sash(.481, .85, null, 1.28, .72, 'left')],
    driveway: { path: [[1135.39, 2138.02], [1135.06, 2124.29], [1135.17, 2118.77]],
      widths: [4.27, 4.51, 5.82], material: 'gravel' },
    parked: [[93006, 1135.21, 2124.97, -.058, 'suv', 0x743734]],
    remove: [[1136.5, 2119.5, 3.03, 1.5]],
  }],
  [225671291, [3005, 3002, 3003, 2964], {
    front: Math.PI + .032, style: siding('#f2f1e9', '#838486'), fit: base(.19),
    add: [porch(.012, .979, .92, 'shed', 0, { roofRise: .46, hipped: true, roofColour: '#737572',
        concreteColour: '#b3b1a5' }),
      picture(.276, 3.29, .09, 2.04), sash(.764, .94, '#353a38', .74, 1.34),
      { kind: 'gable-vent', shape: 'rect', face: 'front', u: .49, w: .65, h: .94, y: 3.86, colour: '#e3e3df' },
      drain(.023), drain(.981), door(.671, '#484d46', .79, 'left'), lamp(.606, 'left'),
      sash(.158, 1.01, '#545a55', .85, 1.29, 'left'), sash(.351, 1, '#545a55', .85, 1.29, 'left'),
      sash(.206, .95, '#505652', .8, 1.26, 'right'), ...side('right', .456, .706), ...side('back', .31, .73)],
    entryWalk: walk([[1137.08, 2121.02], [1145.79, 2120.99], [1145.93, 2113.47], [1148.2, 2113.39]]),
    remove: [[1156.5, 2113.5, 5.572, 2]],
  }],
]);

survey('East 3rd Street', [1128.12, 2138.9], [
  [469573846, [3000, 905, 904], {
    style: siding('#d6d1b6', '#9b836c'), front: 1.5 * Math.PI - .047,
    fit: { ...base(.22), parts: [
      wing([1141.59, 2158.23], 11.04, 8.52, -.047, 2.88, 4.27, -.047, 237.52, 'hip'),
      wing([1143.62, 2167.19], 6.89, 5.56, -.047, 2.74, 3.81, -.047, 237.52, 'hip'),
    ] },
    add: [garage(.138, 2.92, '#e3e0d4'), door(.343, '#635546', .84), lamp(.382), picture(.493, 2.05),
      sash(.775, .82), drain(.013), drain(.59), sash(.724, .93, null, .88, 1.18, 'left'),
      ...side('right', .225, .446), ...side('back', .23, .57, .821),
      fence([1146.47, 2165.79], [1153.45, 2165.56], 1.06, '#98998d', 'woven-wire')],
    driveway: walk([[1130.08, 2155.49], [1137.42, 2155.31]], 3.54),
    entryWalk: walk([[1134.66, 2155.39], [1134.75, 2158.99], [1137.65, 2159.01]]),
    planting: [bush(.599, 1.07, .74)],
  }],
]);
survey('East 3rd Street', [1179.18, 2137], [
  [58172584, [2961, 2971, 3002], {
    style: siding('#a4b1ac', '#b29670'), front: 1.5 * Math.PI + .02, fit: base(.48),
    add: [sash(.182, .89, null, .71, 1.34), door(.442, '#494e4c', .61), lamp(.512), sash(.726, 1.59, null, .73, 1.36),
      porch(.312, .562, 1.16, 'none', 0, { stepRails: true, colour: '#424944', concreteColour: '#989383' }),
      drain(.015), drain(.971), sash(.109, 1.17, null, .78, 1.28, 'right'),
      ...side('right', .592, .73, .898), ...side('left', .247, .473, .831), ...side('back', .33, .677)],
    entryWalk: walk([[1181.52, 2125.13], [1187.27, 2124.97]], 1.15),
    planting: [bush(.889, 1.16, .93), bed(.241, 1.31, .78, 4, '#9e6e5b')],
  }],
]);

// East Second. Low clipped hip, chain-link front yard and a timber play
// tower left of the entry walk. Keep a break at the gate and a clear walk.
survey('East 2nd Street', [1176.36, 2233.48], [
  [885440420, [2996], {
    front: Math.PI - .021,
    style: siding('#d9dcda', '#95836c'), fit: base(.63, '#a8a192'),
    add: [door(.412, '#53473b', .69), lamp(.491), sash(.175, 1.04, null, .81, 1.24), sash(.693, .98, null, .74, 1.33),
      porch(.074, .572, 2.17, 'shed', 3, { railing: true, colour: '#e2e5e2', postWidth: .095, roofRise: .4,
        roofColour: '#708386', deckColour: '#968674', stepRails: true, stepAt: .695 }),
      ...side('right', .26, .62), ...side('left', .37, .73), ...side('back', .36, .71), drain(.015), drain(.981),
      fence([1151.96, 2226.49], [1161.13, 2226.6], 1.13, '#969d93', 'woven-wire'),
      fence([1162.88, 2226.65], [1168.37, 2226.71], 1.13, '#989f95', 'woven-wire'),
      fence([1168.37, 2226.71], [1168.25, 2216.08], 1.14, '#979e92', 'woven-wire'),
      shrub([1153.01,2218.24],1.41,1.19,'#617440'), shrub([1166.28,2219.18],1.82,1.04,'#4c632e'),
      { kind: 'yard-playset', c: [1156.58, 2221.85] }],
    planting: [bed(.744, 2.43, .89, 5, '#dfae74')],
    entryWalk: walk([[1162.06, 2230.68], [1162.01, 2226.64], [1162.12, 2218.78]]),
  }],
]);

survey('Turner Street', [1176.47, 2049.97], [
  [313343327, [2954, 2951, 820], {
    kind: 'garage', front: Math.PI / 2 + .028,
    style: { wall: 'metal', wallColour: '#c3c1b0', trim: '#3f6359', roofColour: '#5b7869',
      roofMaterial: 'metal', metalPanelWidth: .41, gableColour: '#c09c58' },
    fit: { ...base(.08), blankFaces: ['back','left','right'], parts: [
      wing([1163.598,2041.205], 9.754, 6.743, 1.598, 2.87, 3.82, 1.598, 237.54),
    ] },
    add: [{ ...door(.203, '#b49d6a', .93), plain: true }, lamp(.343),
      { ...garage(.677, 3.63, '#a89b89'), panels: [2, 1], h: 2.48 },
      shrub([1168.41,2044.91],1.64,1.21,'#4e6332'), shrub([1169.37,2046.73],2.58,2.83,'#495c2c'),
      shrub([1170.02,2048.57],1.92,1.56,'#67713c'),
      cladding(.015,.985,'wood','#b6945b',2.72,2.5), drain(.015), drain(.977)],
    driveway: walk([[1174.62,2040.12], [1168.41,2040.02]], 4.48, 'asphalt'),
  }],
]);
survey('Clay Street', [1177.98, 1998.45], [
  [149361849, [2948, 2952], {
    style: siding('#e7e8d9', '#787870'), front: 1.5 * Math.PI + .034,
    fit: { ...base(.34), parts: [
      wing([1192.88,2016.86], 14.71, 7.34, 1.605, 2.87, 4.78, 1.605, 237.003),
    ] },
    add: [porch(.053,.949,1.94,'gable',4,{ enclosed: true, gableFill: true, roofRise: 1.37,
        porchWindows: true, doorGlass: true, doorColour: '#e3e3db',
        colour: white, deckColour: '#a59c8a', gableColour: '#edecdf' }),
      sash(.261, 1.07), door(.536, '#827e6b'), lamp(.614), sash(.767,.91), drain(.019), drain(.98),
      shrub([1188.74,2005.19],3.58,3.18,'#56602e'), shrub([1187.11,2004.53],2.19,2.12,'#4f6027'),
      shrub([1189.81,2005.92],2.23,2.43,'#797739'),
      sash(.528,.97,null,.82,1.14,'left'), ...side('left', .248, .811), ...side('right', .26, .75), ...side('back', .34, .7)],
    driveway: walk([[1180.88, 2009.07], [1191.31, 2009.25], [1209.31, 2009.28]], 2.98, 'gravel'),
    entryWalk: walk([[1182.17, 2009.12], [1182.08, 2016.81], [1183.76, 2016.81]]),
  }],
  [73603523, [2949], {
    kind: 'industrial', front: Math.PI - .011,
    style: { wall: 'metal', wallColour: '#d4d1c4', trim: '#9e4938', roofColour: '#8b5144',
      roofMaterial: 'metal', metalPanelWidth: .37 },
    fit: { ...base(.09), blankFaces: ['left','right','back'], noSign: true },
    add: [...['front','left','right','back'].map(face => ({ ...cladding(0,1,'metal','#9c4134',.79,-.09), face })),
      { ...garage(.399, 3.38, '#9d4839'), h: 2.92, panels: [1,1] },
      shrub([1151.67,1975.88],3.45,3.2,'#465e2c'), shrub([1152.47,1977.11],2.53,1.73,'#526931'),
      shrub([1149.33,1976.72],2.96,2.64,'#3f5729'),
      { ...door(.816, '#d9d6c7', .96), plain: true }, lamp(.721), drain(.024), drain(.977)],
    driveway: { path: [[1175.36,1997.24], [1165.81,1988.78], [1160.71,1970.29], [1160.52,1961.58]],
      widths: [8.51,7.49,6.75,5.28], material: 'gravel' },
  }],
]);

// The mobile home is absent from the earlier footprint export. Views
// from both ends of the block locate its gable and the adjoining garage.
// Estimate the back and ends, deferring to any future surveyed footprint.
export function turnerMobile() {
  const poly = [[1164.62, 2013.44], [1169.75, 2013.44], [1169.75,2031.37], [1164.62,2031.37]];
  const parts = [wing([1167.185,2022.405], 17.93, 5.13, 0, 2.94, 3.39, 0, 237.68)];
  return applyStreetFit({
    id: 810002951, kind: 'house', height: 2.94, ridge: 3.39, roof: 'gable', storeys: 1,
    front: Math.PI / 2, name: '', src: 'street-reference', poly, roofParts: parts,
  }, {
    streetReference: { street: 'Turner Street', camera: [1176.28, 2019.06], views: [2951,2954] },
    style: { form: 'mobile', trim: '#535954', wall: 'metal', wallColour: '#edeae4', roofMaterial: 'metal',
      metalPanelWidth: .37, roofColour: '#929790' },
    fit: { ...base(.49), floor: 238.12, parts },
    add: [door(.134, '#dddcd7', .81), lamp(.169), sash(.263, 1.67, coal, .8, 1.08),
      sash(.532, 1.72, coal, .8, 1.08), sash(.8, 1.23, coal, .81, 1.08),
      ...['front','back','left','right'].map(face => ({ ...cladding(0,1,'metal','#777b75',.05,-.5), face })),
      porch(.055,.206,1.33,'shed',2,{ colour: white, roofRise: .26, postWidth: .081, railing: true, stepRails: true }),
      sash(.324, .91, '#555b52', .84, 1.23, 'left'), sash(.685, .91, '#555b52', .84, 1.23, 'left'),
      ...side('back', .16, .43, .752), ...side('right', .37, .718), utility(.935), drain(.014), drain(.983)],
    entryWalk: walk([[1174.11,2028.86],[1170.99,2028.89]]),
  });
}

// The narrow white shelter in 2948 is open at the sides. Only its
// posts participate in collision. Depth and post spacing are estimates.
export function clayCarport() {
  const id = 810002948;
  const poly = [[1200.83,2007.29], [1208.94,2007.29], [1208.94,2011.27], [1200.83,2011.27]];
  const posts = [2007.4,2011.16].flatMap(z => [1200.94,1203.57,1206.2,1208.83].map(x => [x,z]));
  return {
    id, poly, src: 'street-reference', name: '', kind: 'carport', front: 1.5 * Math.PI,
    height: 2.39, ridge: 2.95, roof: 'gable', storeys: 1, closed: true,
    roofParts: [wing([1204.885,2009.28], 8.11, 3.98, Math.PI/2, 2.39, 2.95, Math.PI/2, 236.8)],
    coverPosts: posts, coverPostWidth: .082, coverThickness: .062,
    coverSolids: posts.map(([x,z]) => ({ id, poly: [
      [x-.041,z-.041], [x+.041,z-.041], [x+.041,z+.041], [x-.041,z+.041],
    ] })),
    style: { source: 'seen', form: 'carport', roof: 'gable', roofMaterial: 'metal',
      roofColour: '#e0e0d8', trim: '#c9cac3', metalPanelWidth: .31 },
    fit: { continuousCover: true, streetReference: { street: 'Clay Street', camera: [1177.98,1998.45], views: [2948] } },
  };
}

export const thirdStreetIds = [...buildings.keys()];

export function fitThirdStreet(b, grounds) {
  const spec = buildings.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit || b.door || b.venue || b.style?.source === 'seen') return b;
  const fitted = applyStreetFit(b, spec);
  if (fitted === b) return b;
  if (grounds) {
    if (spec.remove) grounds.exclusions.push(...spec.remove);
    if (spec.parked) grounds.parked?.push(...spec.parked);
    if (spec.paving) grounds.paving.push(...spec.paving);
  }
  return { ...fitted, front: spec.front ?? b.front, kind: spec.kind ?? b.kind };
}
