// Small outbuildings the street photos show and the building map lacks: garden sheds, a garage behind its wall and
// open steel carports. Outlines are read from the pictures (the near corners on the ground, then the depth the roof
// shows) and lie square to the lot. Each goes through photoPass like every other photographed building, so it is
// drawn, lit and hit the same way. Flagpoles standing in photographed front yards are plantings of their house.
import { photoPass, siding, steelRoof, sash, pair, man, vent, sections } from './photo-kit.js';
import { PHOTO_SHED_ROWS } from './street-photo-rows.js';

const N = 0, S = Math.PI;
const twin = (u, w, colour, face = 'front') => ({ kind: 'door', u, w, h: 1.85, face, colour, double: true, glazedPanel: null });

// [id, kind, photo, street, camera, [x0, z0, x1, z1], ground, front, eave, ridge, ridge runs 'ns' or 'ew', style, added]
const ROWS = [
  [-2112301, 'shed', 5119, 'Garr Field Avenue', [-977, 2469], [-1019, 2482.4, -1013.2, 2485.6], 220.15, N, 2, 3.2, 'ew',
    siding('#3f6b45', '#85705c', '#c8b98f'), [twin(.45, 1.9, '#2f5a38'), sash(.1, .55, null, 1.1, .6), sash(.87, .55, null, 1.1, .6)]],
  [-2112302, 'garage', 5026, 'Dickinson Street', [-407, 1593], [-395.6, 1597, -391.2, 1604.2], 234.45, N, 2.6, 4.1, 'ns',
    siding('#d9dbd6', '#636565'), [sash(.24, .7, null, 1, .8, 'right'), sash(.52, .7, null, 1, .8, 'right')]],
  [-2112304, 'shed', 4676, '11th Street', [972, 961], [951.2, 980.7, 955.3, 983.9], 242.55, N, 2.2, 3.1, 'ew',
    siding('#6f7b78', '#7b7f80', '#59625f'), [twin(.4, 1.7, '#b06a3a')]],
  [-2112305, 'shed', 5208, 'East Polk Street', [1481, 1330], [1486.2, 1352, 1489.2, 1354.4], 235.9, N, 1.9, 2.3, 'ew',
    { ...steelRoof(siding('#a9b3b6', '#9ea8ab', '#8d979a')), wall: 'metal' }, [twin(.5, 1.4, '#98a2a5')]],
  [-2112306, 'shed', 4228, 'Jackson Street', [718, 1739], [727.2, 1709, 730.4, 1711.6], 235.7, S, 2, 2.5, 'ew',
    siding('#7d5b40', '#6b5b4b', '#5d4330'), []],
  [-2112307, 'shed', 3202, 'Clay St', [599, 1838], [608.5, 1797.5, 611.3, 1800.3], 232.1, S, 2, 2.8, 'ew',
    siding('#dfe5dd', '#8f9a92', '#7fa39a'), [twin(.5, 1.3, '#9fbcb3')]],
  [-2112308, 'shed', 4908, 'East Bridge Street', [1168, 1444], [1171, 1462.6, 1173.8, 1464.8], 240.5, N, 1.9, 2.15, 'ew',
    siding('#8d7961', '#6c5b48', '#4a3b2e'), [twin(.5, 1.7, '#a18a6e')]],
  // Open steel carports: posts under both eaves.
  [-2112309, 'carport', 4655, 'Bryan Street', [-1003, 1240], [-1009.8, 1255.6, -1005, 1261.6], 234.9, N, 2.05, 2.8, 'ns',
    steelRoof(siding('#c9c7bf', '#6a5d52', '#d8d6ce'), .25), []],
  [-2112310, 'carport', 4705, 'Rosewood Lane', [-990, 2065], [-1029.5, 2049.6, -1021.5, 2055.2], 224.2, S, 2.3, 2.75, 'ew',
    steelRoof(siding('#a5563f', '#94503d', '#8a4634'), .25), []],
  [-2112311, 'carport', 5095, 'Normal Street', [-275, 1084], [-284.4, 1089.9, -280.9, 1095.7], 234.9, N, 2, 2.65, 'ns',
    steelRoof(siding('#d6d9d7', '#d3d6d4', '#dfe1df'), .25), []],
  [-2112312, 'carport', 5047, 'Burnam Road', [538, 347], [557.2, 337.6, 563.6, 341.4], 234.4, -Math.PI / 2, 2.1, 2.85, 'ew',
    steelRoof(siding('#c9b89a', '#d8d3c6', '#d9d2c2'), .25), []],
  [-2112313, 'carport', 4704, 'Rosewood Lane', [-990, 2065], [-1004, 2076.4, -1000.2, 2081.2], 227, N, 2.05, 2.7, 'ns',
    steelRoof(siding('#d6d9d7', '#c9cdcc', '#dfe1df'), .25), []],
  // The rest come with the other rows of the street photos.
  ...PHOTO_SHED_ROWS.map(([photo, street, camera, rect, ground, front, eave, ridge, run, wall, roof, door, marks], i) => {
    const carport = marks.includes('c'), wide = 'NS'.includes(front) ? rect[2] - rect[0] : rect[3] - rect[1], style = siding(wall, roof, door ?? wall);
    return [-2113001 - i, carport ? 'carport' : wide > 3.4 || rect[2] - rect[0] > 5 ? 'garage' : 'shed', photo, street, camera, rect, ground, { N: 0, E: Math.PI / 2, S: Math.PI, W: -Math.PI / 2 }[front],
      eave, ridge, run, marks.includes('m') || carport ? { ...steelRoof(style, .25), ...(carport ? {} : { wall: 'metal' }) } : style,
      carport ? [] : [twin(.5, Math.min(2.6, wide * .55), door ?? wall)]];
  }),
];

// Flagpoles in front yards: [house, photo, u along the front from the viewer's left, metres out, height]
export const PHOTO_FLAGPOLES = [
  [669409953, 4729, .585, 4.7, 6], [377137267, 4560, .413, 2.8, 5.2], [322292766, 4631, .865, 2.2, 4.5],
];

// Dug vegetable plots and a stone garden: [house, photo, cover, outline]
export const PHOTO_BEDS = [
  [992097331, 4908, 'mulch', [[1161, 1454], [1169.3, 1452.4], [1173.8, 1452.4], [1176.2, 1456], [1171.6, 1461], [1162.4, 1459.1]]],
  [37766400, 4673, 'stone', [[-560.4, 1636.9], [-560.6, 1632.8], [-557.1, 1632.5], [-556.8, 1637.4]]],
  [823004174, 5643, 'mulch', [[993, 1354.9], [990.2, 1354.6], [989.4, 1362.1], [993, 1364]]],
];

const POST = .14;
function outline([x0, z0, x1, z1], front) {
  const poly = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, nx = Math.round(Math.sin(front)), nz = -Math.round(Math.cos(front));
  const door = [cx + nx * ((x1 - x0) / 2 + .25), cz + nz * ((z1 - z0) / 2 + .25), front > 0 ? front - Math.PI : front + Math.PI];
  return { poly, door };
}
function posts([x0, z0, x1, z1], run) {
  const long = run === 'ns' ? z1 - z0 : x1 - x0, n = Math.max(3, Math.round(long / 2) + 1), at = i => POST + (long - 2 * POST) * i / (n - 1);
  return Array.from({ length: n }, (_, i) => run === 'ns' ? [[x0 + POST, z0 + at(i)], [x1 - POST, z0 + at(i)]]
    : [[x0 + at(i), z0 + POST], [x0 + at(i), z1 - POST]]).flat();
}
const base = ([id, kind, , , , rect, , front, height, ridge, run]) => {
  const { poly, door } = outline(rect, front);
  return { id, kind, name: '', src: 'street-photos', closed: true, poly, front, height, ridge, roof: 'gable', storeys: 1, style: {},
    door: kind === 'carport' ? null : door,
    ...(kind === 'carport' ? { coverPosts: posts(rect, run), coverPostWidth: .08, coverThickness: .05,
      coverSolids: posts(rect, run).map(([x, z]) => ({ id, poly: [[x - .04, z - .04], [x + .04, z - .04], [x + .04, z + .04], [x - .04, z + .04]] })) } : {}) };
};
const parts = ([x0, z0, x1, z1], datum, eave, ridge, run) => [{ c: [(x0 + x1) / 2, (z0 + z1) / 2], angle: 0, w: z1 - z0, d: x1 - x0,
  datum, eave, ridge, type: 'gable', ridgeDir: run === 'ns' ? 0 : Math.PI / 2, heading: 'compass', continuous: true }];

// A whole house the map lacks, south of 2nd Street (1276; the laser survey gives its walls and roofs): rose shingle walls, a
// white steel hip roof with a dormer, a front gable and a long wing under grey shingles, a low white-roofed room at the west end.
const ROSE = {
  id: -2112315, kind: 'house', name: '', src: 'street-photos', closed: true, front: N, height: 3.2, ridge: 6.4, roof: 'gable', storeys: 1, style: {},
  poly: [[-57, 2263.2], [-57, 2271.5], [-66, 2271.5], [-66, 2272.2], [-72, 2272.2], [-72, 2273.2], [-75.5, 2273.2], [-75.5, 2265.3], [-72, 2265.3], [-72, 2263.2],
    [-67.8, 2263.2], [-67.8, 2262.8], [-63.6, 2262.8], [-63.6, 2263.2]], door: [-73.8, 2265, Math.PI],
};
const ROSE_ROW = [ROSE.id, { street: '2nd Street', camera: [-70.6, 2246.1], views: [1276],
  parts: sections(0, 233.85, [-60.3, 2267.35, 8.3, 6.6, 3.1, 5, 'gable', 'd'], [-65.7, 2265.8, 6, 4.2, 3.1, 5.2, 'gable', 'w'],
    [-69, 2267.7, 9, 6, 3.2, 6.4, 'hip', 'w', { roofColour: '#e3e6e6' }], [-73.75, 2269.25, 7.9, 3.5, 2.7, 3.2, 'gable', 'w', { roofColour: '#e3e6e6' }]),
  style: { ...siding('#b4877c', '#77787a', '#e9e8e2'), roof: 'gable' },
  fit: { foundation: { height: .3, material: 'concrete', colour: '#9a968d' } },
  add: [sash(.26, .95, null, .8, 1.6), pair(.45, 1.7, .8, 1.6), vent(.46, 4), sash(.655, .85, null, .85, 1.6), sash(.73, .85, null, .85, 1.6), man(.91, 'front', '#e4e3dd'),
    { kind: 'dormer', face: 'front', pos: [-69, 2263.9], w: 2.4, style: 'gable', wallHeight: 1.3, rise: .95, colour: '#e6e8e6', vent: true, windowWidth: .35, windowHeight: .35 },
    ...[.32, .7, .9].map(u => sash(u, .9, null, .9, 1.4, 'back')), sash(.4, .9, null, .9, 1.4, 'left'), sash(.4, .8, null, .9, 1.1, 'right')] }];

export const PHOTO_SHEDS = ROWS.map(row => ({ id: row[0], kind: row[1], photo: row[2], rect: row[5] }));

const pass = photoPass({ name: 'Sheds and carports from the street photos', homes: ROWS.map(([id, kind, photo, street, camera, rect, datum, , eave, ridge, run, style, add]) => [id, {
    street, camera, views: [photo], parts: parts(rect, datum, eave, ridge, run),
    style: { ...style, roof: 'gable', form: kind === 'carport' ? 'carport' : 'other' },
    fit: { mailbox: false, blankFaces: ['front', 'left', 'right', 'back'], ...(kind === 'carport' ? { continuousCover: true } : { foundation: { height: .08, material: 'concrete', colour: '#a09c93' } }) },
    add,
  }]).concat([ROSE_ROW]) });

/** The buildings with the photographed sheds and carports added. */
export function withPhotoSheds(buildings) {
  if (!buildings.some(b => b?.id === 669409953) || buildings.some(b => b?.id === ROWS[0][0])) return buildings;
  const flags = new Map();
  for (const [id, photo, u, out, h] of PHOTO_FLAGPOLES) flags.set(id, { kind: 'flagpole', face: 'front', u, out, h, photo });
  const next = buildings.map(b => {
    const pole = flags.get(b?.id);
    if (pole && b.fit) return { ...b, fit: { ...b.fit, planting: [...(b.fit.planting ?? []), pole] } };
    return b;
  });
  return [...next, ...ROWS.map(row => pass.fit(base(row))), pass.fit(ROSE)];
}
