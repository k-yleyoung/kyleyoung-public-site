// Mack and its side streets. The camera positions and view numbers refer to
// the local street survey. Preserve the original footprints and scan data.
// Rear openings and paths that disappear behind buildings are interpolated.
import { applyStreetFit, frontage } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white, cream, sash, picture, door, lamp, drain, garage, porch,
  cladding, bed, bush, siding, brick } = frontage;
const strip = (path, width = 1.08, material = 'concrete') =>
  ({ path, widths: Array.isArray(width) ? width : path.map(() => width), material });
const base = (height, floor) => ({ floor, foundation: { height, material: 'concrete', colour: '#a49d91' } });
const part = (type, c, w, d, angle, eave, ridge, datum, ridgeDir = angle) =>
  ({ type, c, w, d, angle, heading: 'compass', eave, ridge, datum, ridgeDir, continuous: true });
const pane = (u, w, y, h, face = 'front', frame = '#403f36') =>
  ({ kind: 'window', style: 'picture', u, w, y, h, face, frame, panes: [1, 2] });
const shaded = (u, w) => ({ ...sash(u, w, null, .81, .9),
  awning: { colour: '#eeede5', depth: .72, drop: .35, valance: .13, valanceColour: '#d9dbd8' } });
const homes = new Map();
function survey(id, street, camera, views, spec) {
  homes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// Orchard. The cottage on the west side has red shutters under the south
// gable. Timber steps turn toward the drive beside the large shade tree.
survey(556236692, 'Orchard Street', [1272.6, 1861.98], [2803, 2801, 2798], {
  style: siding('#e3e2d9', '#767970', '#edeae4'),
  fit: base(.55, 241.13),
  add: [sash(.155, .94, null, .72, 1.27), door(.354, '#43413a', .53), lamp(.414),
    porch(.196, .466, 1.6, 'none', 0, { railing: true, colour: '#8f765d', deckColour: '#98785b',
      stepAt: .3, stepRails: true, skirtColour: '#897666' }),
    picture(.584, 1.85, .69, 1.31), sash(.841, 1.02), drain(.018), drain(.98),
    sash(.485, 1.52, '#813f32', .69, 1.35, 'left'), sash(.627, .94, null, .87, 1.21, 'right'),
    sash(.19, 1.08, null, .87, 1.08, 'back'), sash(.71, 1.21, null, .9, 1.03, 'back')],
  driveway: strip([[1270.95, 1838.02], [1266.51, 1837.93], [1253.71, 1838.17]], 3.21, 'gravel'),
  entryWalk: strip([[1265.16, 1837.96], [1265.04, 1831.99], [1264.04, 1831.99]]),
  planting: [bed(.618, 3.26, .81, 5, '#bf6b69'), bush(.813, 1.11, .81, '#6a813d')],
  remove: [[1262.5, 1831.5, 4.692, 1.5]],
});

// The long grey cottage opposite. Its south return shows the small white
// sash and gable vent in 2802. The full cedar porch faces Orchard.
survey(892812594, 'Orchard Street', [1273.49, 1802.63], [842, 2798, 2802, 2803], {
  style: siding('#c3bfb4', '#797971'),
  fit: { ...base(.61, 241.47), parts: [
    part('gable', [1289.43, 1831.43], 12.65, 9.57, 1.54, 3.54, 5.42, 240.97, -.03),
    part('gable', [1301.42, 1829.16], 12, 8.08, 1.54, 3.31, 4.99, 240.97),
    part('gable', [1294.02, 1825.92], 3.5, 7, 1.54, 3.17, 4.21, 240.97, -.03),
  ] },
  add: [porch(.363, .994, 2.15, 'shed', 4, { railing: true, colour: '#a67240', postWidth: .16,
      deckColour: '#b68455', stepAt: .37, roofRise: .36, postTrim: false }),
    sash(.458, 1.12), door(.613, '#835934', .49), lamp(.67), picture(.836, 1.91),
    sash(.254, 1.04, null, .93, 1.31, 'right'), sash(.79, .92, null, .89, 1.1, 'right'),
    { kind: 'gable-vent', shape: 'rect', face: 'right', u: .254, y: 3.63, colour: '#80776c', w: .57, h: .54 },
    sash(.28, 1, null, .85, 1.19, 'left'), sash(.652, .86, null, 1.16, .82, 'back')],
  entryWalk: strip([[1277.27, 1830.57], [1280.42, 1830.55]]),
});

// The raised blue home actually fronts Mack, not the nearest alley. Its
// three white metal window hoods contrast with the exposed end window.
survey(893242729, 'Mack Street', [1316.16, 1877.2], [2809, 2808, 2802], {
  front: Math.PI,
  // Mobile defaults drop the entry to grade. Keep the skirt, door and
  // porch landing together at the photographed raised floor.
  style: { ...siding('#91a9b9', '#d1d3d0'), form: 'mobile', roofMaterial: 'metal', metalPanelWidth: .37,
    wall2: { where: 'lower', material: 'siding', colour: '#ededdf' } },
  fit: { floor: 241.33, foundation: { height: .61, material: 'siding', colour: '#ededdf' }, blankFaces: ['left'] },
  add: [shaded(.117, 1.98), shaded(.393, 1.74), shaded(.548, 1.57),
    { ...door(.716, '#536576', .28), floorOffset: .6 }, lamp(.675), drain(.018), drain(.978),
    porch(.635, .822, 1.19, 'shed', 2, { floorOffset: .6, railing: true, colour: white, postWidth: .1,
      roofRise: .16, eaveDrop: .32, stepAt: .42, deckColour: '#939187', skirtColour: '#c8cbc3' }),
    sash(.518, 1.96, null, .69, 1.26, 'right'), sash(.32, 1.19, null, .92, 1, 'back'),
    sash(.628, .91, null, .96, .88, 'back'), sash(.846, 1.12, null, .85, 1.06, 'back')],
  // 2809 shows grass right across the south lawn. Approach from the alley.
  driveway: strip([[1322.03, 1837.63], [1313.86, 1837.77], [1305.02, 1837.42]], 3.1, 'gravel'),
  remove: [[1308.5, 1842.5, 3.869, 3]],
});

// The survey shows a continuous green shop here. Two older, unequal map
// footprints remain separate for collision. Match the copper eave height,
// vertical ribs and dark openings across the two wings.
const copper = '#bd733e';
const shop = { wall: 'metal', wallColour: '#9db79a', roofMaterial: 'metal', metalPanelWidth: .32,
  roofColour: copper, trim: '#8b5239', roof: 'gable', form: 'two-storey' };
const bay = (u, w, h) => ({ ...garage(u, w, '#3b3c3a'), h, windows: 4, panels: [4, h > 3 ? 7 : 4] });
survey(466588729, 'Mack Street', [1316.16, 1877.2], [2806, 2813, 2802], {
  style: shop,
  fit: { ...base(.11, 240.82), blankFaces: ['left', 'back', 'right'],
    // One straight eave spans the offset doors. Don't break the ridge at
    // each old wall return, or move those walls into the vehicle path.
    roofOutline: [[1326.54, 1851.24], [1340.33, 1851.1], [1340.44, 1863.36], [1326.65, 1863.49]],
    surveyedRoofOutline: true,
    parts: [part('gable', [1333.48, 1857.26], 13.99, 12.25, 1.561, 5.18, 7.07, 240.69)] },
  add: [drain(.014), bay(.171, 3.05, 3.86), bay(.432, 3.1, 3.86),
    bay(.676, 2.53, 2.54), bay(.889, 2.52, 2.54), drain(.988)],
  driveway: { ...strip([[1333.89, 1872.58], [1333.86, 1869.81], [1333.76, 1863.55]],
    [6.25, 10.84, 13.09], 'gravel'),
    branches: [strip([[1330.61, 1863.6], [1330.61, 1861.32]], 6.85, 'gravel')] },
});
survey(871125722, 'Linn Street', [1375, 1876.42], [2813, 593, 594, 2806], {
  style: shop,
  fit: { ...base(.22, 240.78), blankFaces: ['left', 'back'],
    parts: [part('gable', [1352.5, 1860.4], 20.99, 4.72, 1.601, 5.43, 6.3, 240.44)] },
  add: [drain(.01), door(.167, '#4b4035', .28), pane(.351, .79, 1.29, .88),
    pane(.327, 1, 3.56, 1.04), pane(.457, 1, 3.56, 1.04),
    { ...door(.635, '#573728', .62), double: true, w: 1.64, h: 2.18 }, lamp(.561), lamp(.706),
    pane(.88, 1.3, .88, 1.21), drain(.988),
    porch(.03, .967, 2.44, 'shed', 5, { roofColour: copper, colour: '#b8875d', postWidth: .174,
      postTrim: false, datum: 240.78, eave: 2.59, roofRise: .61, concreteColour: '#a49f90', stepAt: .65 }),
    ...[.126, .41, .834].flatMap(u => [pane(u, .71, .93, 1.19, 'right'), pane(u, .71, 3.36, 1.18, 'right')])],
  entryWalk: strip([[1373.97, 1868.14], [1355.31, 1867.98], [1355.42, 1865.62]], 1.24, 'gravel'),
  // The 2020 scan predates the open strip along the canopy in 2813.
  remove: [[1349.5, 1865.5, 16.708, 3.5]],
});

// Collier at Herriman. A shaded, railed porch projects from the short
// southern bay. The lane to its left passes the house, clear of the tree.
survey(20776239, 'Collier Street', [1300.06, 1975.84], [2933], {
  style: { ...siding('#d1cdc2', '#857f71'), wallColour: '#aab1b5', roofColour: '#8b8e91' },
  fit: { ...base(.3, 236.61), parts: sections(1.5412, 236.61, [1283.37, 1963.95, 9.8, 8.4, 3, 5.25, 'gable', 'w', { eaves: [2.7, 3.4], ridgeAt: [1283.4, 1965.05] }], [1273.95, 1963.18, 9.4, 6.3, 2.95, 4.1], [1282.39, 1969.53, 7.5, 3.1, 2.8, 3.4, 'shed', 'w', { eaves: [3.4, 2.8] }]) },
  add: [sash(.131, 1.14, null, .63, 1.07), sash(.392, 1.13, null, .63, 1.07),
    porch(.535, .852, 1.62, 'shed', 3, { colour: '#968773', postWidth: .11, railing: true,
      roofRise: .24, eaveDrop: .21, deckColour: '#817260', skirtColour: '#6a625a', stepAt: .345 }),
    door(.646, '#624739', .54), lamp(.69), sash(.777, 1.05, null, .67, 1.12), drain(.871),
    sash(.193, .8, null, .71, 1.08, 'right'), sash(.606, .84, null, .74, 1.05, 'right'),
    sash(.42, 1, null, .76, 1.1, 'left'), sash(.14, .9, null, .76, 1.07, 'back'),
    sash(.484, .95, null, .69, 1.16, 'back'), sash(.824, .97, null, .77, 1.03, 'back')],
  driveway: strip([[1274.07, 1980.67], [1274.18, 1973.27], [1274.11, 1967.12]], 2.98, 'gravel'),
  entryWalk: strip([[1281.23, 1980.31], [1281.4, 1973.06]]),
  planting: [bed(.772, 1.82, .66, 4, '#c5837b', 2.14)],
});

// Apartments, looking north across the open lawn. Repeating dark panels
// below each window, shaded doors and thin posts along the concrete patios.
// The low hip on the west row gives way to a pale gable on the eastern one.
function patios() {
  return [drain(.015), drain(.982),
    ...[.085, .41, .76].flatMap((u, i) => [
      cladding(u - .043, u + .043, 'brick', '#765644', .87),
      pane(u, 1.61, .88, 1.23),
      door(u + .136, i === 1 ? '#706050' : '#554d43', .32),
      porch(u + .067, u + .21, 1.32, 'shed', 2, { colour: '#6a5845', postWidth: .086,
        postTrim: false, eaveDrop: .32, roofRise: .18, concreteColour: '#a89981',
        chairs: i === 1 ? [{ at: .78, out: .54, angle: -.42, colour: '#774f3f' }] : [] }),
      pane(u + .046, 1.44, .91, 1.21, 'back'),
    ]),
    door(.54, '#765e45', .86, 'back'), pane(.659, 1.29, .84, 1.29, 'back')];
}
survey(2375604574, 'Mack Street', [1468.79, 1875.92], [2821, 2822, 2823], {
  style: brick('#b78862', '#a39781', cream),
  fit: { ...base(.16, 236.5), parts: [part('hip', [1480.72, 1841.69], 20.4, 12.2, 1.562, 2.85, 3.82, 236.34)] },
  add: [...patios(), pane(.465, 1.8, .91, 1.21, 'left'), pane(.51, 1.86, .91, 1.21, 'right')],
  entryWalk: strip([[1530.06, 1831.39], [1479.86, 1831.41], [1479.93, 1835.32]], 1.26),
});
survey(2207207565, 'Mack Street', [1526.29, 1874.97], [2823, 2827, 2830, 2821], {
  front: Math.PI,
  style: brick('#c19773', '#a49783', white),
  fit: { ...base(.15, 236.75), parts: [part('gable', [1508.54, 1847.91], 20.25, 12.13, 1.58, 2.96, 3.98, 236.6)] },
  add: [...patios(), ...['left', 'right'].flatMap(face => [
    pane(.26, 1.03, .94, 1.35, face), pane(.715, .92, .94, 1.35, face)])],
  entryWalk: strip([[1530.1, 1838.03], [1507.77, 1837.89], [1507.74, 1841.44]], 1.26),
  remove: [[1508.5, 1861.5, 20.77, 5.61], [1527.5, 1849.5, 16.39, 1.9]],
});

// Across St Louis the brick service garage has a plain white steel door,
// a single white overhead door and two rounded shrubs on the north end.
survey(2314964443, 'St Louis Avenue', [1533.39, 1833.19], [2829, 2828, 2834], {
  style: brick('#935039', '#a59583', cream),
  fit: { ...base(.12, 235.65), blankFaces: ['left', 'right', 'back'],
    parts: [part('hip', [1551.595, 1829.025], 11.252, 6.751, -3.124, 2.5, 3.28, 235.51)] },
  add: [drain(.016), drain(.98), door(.374, white), garage(.569, 2.65, white)],
  amend: f => f.kind === 'door' ? { glazedPanel: null } : null,
  planting: [bush(.088, 2.4, 1.45, '#597138', 1.6), bush(.235, 2.51, 1.66, '#648232', 1.7)],
  driveway: strip([[1534, 1829.77], [1544.55, 1829.73], [1547.95, 1829.74]], [2.4, 2.38, 2.77]),
});

export const mackPhotoIds = [...homes.keys()];

export function fitMackBlocks(b, exclusions) {
  const spec = homes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit || b.door || b.venue || b.style?.source === 'seen') return b;
  const fitted = applyStreetFit(b, spec);
  if (fitted === b) return b;
  if (spec.remove) exclusions?.push(...spec.remove);
  return spec.front == null ? fitted : { ...fitted, front: spec.front };
}
