// Round four: east buildings matched to the street photos, one by one.
// Full fits stand within 39 m of the camera; light rows are farther off or partly hidden, so they carry
// only what the photo shows. 2465030301 and 2463374475 belong to corporate-drive-photo-fits and south-workshops.
import { photoPass, sash, door, drain, porch, bush, siding, brick, base, steelRoof, overhead, man, vent,
  wainscot, frame } from './photo-kit.js';

const WHITE = '#eeeeea', TRIM = '#f1f0eb';
// Roof sections in the building's own frame (metres from its box centre, u to the viewer's right, v to the front).
const roofs = (cx, cz, F, datum, rows) => { const part = frame(cx, cz, F, datum); return rows.map(r => part(...r)); };
const wall = (face, u0, u1, y0, y1, colour, material = 'siding') => ({ kind: 'cladding', face, u0, u1, y0, y1, colour, material });
const dark = (u, w, y, h, face = 'front', panes = [1, 1], frameColour = '#3b3532') =>
  ({ kind: 'window', u, w, y, h, face, panes, frame: frameColour });
const steel = (wallColour, roofColour, trim, extra) => steelRoof({ wall: 'metal', wallColour, roofColour, trim, porch: 'none', chimney: 'none', ...extra });
// What the photo shows of upkeep; without it the wear is picked from the id.
const seen = (style, condition = 'good') => ({ ...style, condition });
// applyStreetFit glazes every door without a panel of its own; `man` asks for a plain steel leaf (glazedPanel: null).
const solidDoors = ([id, row]) => [id, { amend: f => f.kind === 'door' && f.glazedPanel === null ? { glazedPanel: null } : null, ...row }];

const homes = [
  // Grey ribbed steel garage, gable to the street, one wide overhead door (0284).
  [1056216087, { street: 'Missouri Ave', camera: [1314.99, 1536.17], views: [284], from: 'shed', kind: 'garage',
    style: seen(steel('#a9b2b4', '#a4adae', '#7b8587')), fit: { ...base(.08), blankFaces: ['left', 'right', 'back'] },
    add: [overhead(.5, 3, 2.05, 'front', '#c3c9c9')] }],
  // Tan lap cottage facing Jackson: brown steel roof, a front gable wing at the right, lattice-railed entry beside it (2790).
  [26080846, { street: 'Commercial St', camera: [1216.33, 1746.39], views: [2790], extra: { front: -.0155 },
    style: seen(steelRoof(siding('#b9aa94', '#7a5e50', TRIM, { porch: 'none' }))),
    fit: { ...base(.35), parts: roofs(1237.53, 1765.17, -.0155, 240.94, [
      [-7.95, 7.95, -3.2, 3.2, 3.05, 5.2, 'gable', 'u'], [3, 7.95, 0, 3.2, 3.05, 4.75, 'gable', 'v']]) },
    add: [sash(.12, 1, null, .75, 1.35), sash(.835, 1, null, .75, 1.35), vent(.845, 3.05, 'front', .36, .42),
      door(.6, '#4c4440', .3), dark(.5, 1.1, .7, 1.35), porch(.43, .67, 1.2, 'shed', 2, { colour: TRIM, postWidth: .11, railing: true, railPattern: 'lattice', deckColour: '#a9a59c', roofColour: '#7a5e50' }),
      sash(.26, .95, null, .75, 1.35, 'right'), sash(.55, .7, null, 1.1, .95, 'right'), sash(.84, .85, null, .75, 1.35, 'right'), drain(.985)] }],
  // A painted-block hall, not a house: low blue block with a coral steel roof, and an older brick and red steel building
  // with a white bowed roof behind its north end (0841, 0844).
  [348810989, { street: 'Orchard St', camera: [1273.49, 1802.63], views: [841, 844], from: 'house', kind: 'commercial', storeys: 1,
    style: seen(steel('#a8443a', '#c96a62', TRIM, { form: 'commercial', roof: 'gable', wall2: { material: 'siding', colour: '#e6e8ea', where: 'gables' } })),
    fit: { noSign: true, wallEaves: 'split', ...base(.1), parts: roofs(1301.14, 1776.45, -1.5788, 240.4, [
      [-5.3, 16.4, -8, 13.8, 2.5, 4.7, 'gable', 'u'], [-16.5, -5.3, -8, 10.4, 5.1, 6.5, 'hip', 'v', { roofColour: '#dcdcd8', stepWalls: true }]]) },
    add: [wall('front', .341, 1, -.08, 2.5, '#4f7ecb', 'block'), wall('right', 0, 1, -.08, 2.5, '#5f8dd2', 'block'),
      wall('front', 0, .34, -.08, 5, '#8d6a5a', 'brick'), dark(.1, 1.3, 1.6, 1.2), dark(.24, 1.3, 1.6, 1.2),
      dark(.46, .75, 1.5, .4), man(.76, 'front', TRIM, 1), man(.3, 'right', '#dfe4e8', 1), dark(.2, .6, 1.4, .5, 'right'), drain(.985)] }],
  // Brown-brick apartments: low gables with deep cream fascias, dark window groups under brown panels (2829, 2833).
  [2351242602, { street: 'St Louis Ave', camera: [1533.39, 1833.19], views: [2829, 2825, 2833],
    style: seen(brick('#9c825f', '#8b8078', '#ddd8c9', { porch: 'none' })),
    fit: { ...base(.1), parts: roofs(1573.41, 1841.93, -3.1384, 235.6, [
      [-13.5, 13.5, -5.8, 5.8, 2.6, 4.1, 'gable', 'u']]) },
    add: [...[.15, .45].map(u => dark(u, 1.25, .75, 1.2, 'left', [2, 1])), dark(.83, 1.1, .75, 1.2, 'left', [2, 1]),
      ...[[.096, .204], [.396, .504], [.783, .877]].map(([a, b]) => wall('left', a, b, 1.99, 2.55, '#4a3c34', 'wood')),
      dark(.2, 1.1, .75, 1.2, 'back', [2, 1]), dark(.42, 1.1, .75, 1.2, 'back', [2, 1]), drain(.6, 'back')] }],
  // Blue-grey steel garage with brown corner trim, a small slider in the gable end and a white side door (2985, 2983).
  [49705527, { street: '2nd St', camera: [1288.52, 2230.58], views: [2985, 2983], from: 'house', kind: 'garage',
    style: seen(steel('#95a2ac', '#8b8d8e', '#5a4a42')),
    fit: { ...base(.08), blankFaces: ['right'], parts: roofs(1291.83, 2260.93, -.0198, 233.75, [[-4.25, 4.25, -5, 5, 2.55, 3.85, 'gable', 'v']]) },
    add: [{ ...sash(.51, 1.25, null, 1.1, .55), panes: [2, 1] }, man(.74, 'left', '#e8e8e4'), overhead(.5, 3, 2.1, 'back', '#d5d8d8')] }],
  // Tan steel garage under a white steel roof, overhead door in the side wall (0597).
  [2333236842, { street: 'Shagbark Dr', camera: [2624.22, 3414.12], views: [597], from: 'house', kind: 'garage',
    style: seen(steel('#c9c2ab', '#e3e4e1', '#8c8674')),
    fit: { ...base(.08), blankFaces: ['front', 'left'], parts: roofs(2596.96, 3432.24, 1.6719, 219.4, [
      [-5.8, 2.5, -6.1, 6.5, 2.45, 3.9, 'gable', 'v'], [2.3, 6.5, -.4, 2.4, 2.2, 2.6, 'gable', 'u']]) },
    add: [overhead(.18, 2.7, 2.1, 'right', '#d3d6d3')] }],
  // Blue lap ranch under a pale roof: two garage bays at the left, a white-post porch, white shutters (1006, 1005).
  [2223980005, { street: 'Liv 2384', camera: [3259.79, 3704.42], views: [1006, 1005],
    style: seen(siding('#6f8ec2', '#d9dbda', TRIM, { porch: 'none' })),
    fit: { ...base(.15), parts: roofs(3235.55, 3677.08, 3.1073, 232.75, [
      [-12.25, 12.3, -5.8, 3.8, 2.7, 5.1, 'gable', 'u'],
      [-4, 4.5, 3.8, 6.1, 2.35, 2.7, 'shed', 'u', { open: { postWidth: .16, colour: TRIM, between: 2 } }]]) },
    add: [overhead(.09, 2.7, 2.1, 'front', '#4a4e55'), overhead(.225, 2.7, 2.1, 'front', '#a9bbdc'),
      { ...sash(.455, 2.1, null, .75, 1.3), panes: [3, 1] }, door(.6, TRIM, .5),
      { ...sash(.735, 2.1, TRIM, 1.05, .95), panes: [3, 1] }, { ...sash(.88, 1.5, TRIM, 1.05, .95), panes: [2, 1] }, drain(.985)],
    planting: [bush(.36, 1.4, .8, '#5d7d3c', 3.4), bush(.72, .9, .4), bush(.82, .9, .4)] }],
  // White steel garage behind a stained board fence: white roof with one grey-blue sheet section, dark green trim (2815).
  [244936424, { street: 'Mack St', camera: [1407.39, 1875.96], views: [2815],
    style: seen(steel('#eceded', '#e6e8e8', '#33493f')),
    fit: { ...base(.08), parts: roofs(1413.18, 1900.06, -.0923, 237.95, [
      [-4.8, 2.6, -2.7, 2.7, 2.5, 3.75, 'gable', 'u'], [2.6, 4.8, -2.7, 2.7, 2.5, 3.75, 'gable', 'u', { roofColour: '#8d9bb0' }]]) },
    add: [dark(.5, .9, 1.25, .9, 'front', [1, 2], '#33493f'), dark(.83, 1.4, 1.35, .75, 'front', [2, 1], '#33493f')] }],
  // White lap ranch with a pale blue steel roof and blue-green shutters behind a big sweetgum (2846, 2894).
  [2361926984, { street: 'Chicago Ave', camera: [1426.48, 1736.96], views: [2846, 2894],
    style: seen(steelRoof(siding(WHITE, '#7fa6c8', TRIM, { porch: 'none' }))),
    fit: { ...base(.2), parts: roofs(1452.53, 1706.12, 3.1251, 235, [
      [-9.9, 9.9, -3.9, 6.4, 2.65, 4.4, 'gable', 'u'], [-9.9, -1.8, -6.6, -3, 2.45, 2.75, 'flat', 'u', { roofColour: '#d9dcdc' }]]) },
    add: [sash(.07, .95, '#6f8c94', .85, 1.2), sash(.24, .95, '#6f8c94', .85, 1.2), door(.43, TRIM, .4), sash(.605, .95, '#6f8c94', .85, 1.2), sash(.77, .95, '#6f8c94', .85, 1.2),
      sash(.92, .95, '#6f8c94', .85, 1.2)],
    planting: [bush(.15, 1.1, .5), bush(.32, 1, .5), bush(.95, 1.6, 1.1)] }],
  // Grey lap ranch under a white steel roof, plain gable end toward the crossing street (0758, 0759).
  [2407461695, { street: 'Milwaukee Ave', camera: [1631.02, 1513.33], views: [758, 759],
    style: seen(steelRoof(siding('#938e86', '#e0e1df', TRIM, { porch: 'none' }))),
    fit: { ...base(.2), blankFaces: ['right'], parts: roofs(1601.72, 1542.29, 1.5523, 230.05, [[-10.3, 10.3, -4.5, 4.5, 2.6, 3.6, 'gable', 'u']]) },
    add: [sash(.88, .95, '#4b3a44', .85, 1.25), sash(.66, .95, '#4b3a44', .85, 1.25), door(.48, TRIM, .4), sash(.3, 1.4, '#4b3a44', .85, 1.25), sash(.1, .95, '#4b3a44', .85, 1.25), drain(.988)],
    planting: [bush(.92, 1, .6), bush(.75, 1.2, .7)] }],
  // A white lap garage, not a house: two single overhead doors in dark green-grey trim, pale steel roof, grey side door (2993).
  [334061671, { street: 'St Paul St', camera: [1232.24, 2239.49], views: [2993], from: 'house', kind: 'garage',
    style: seen(steelRoof(siding('#ecedea', '#cfd8d2', '#5d6a62'))),
    fit: { ...base(.1), blankFaces: ['left', 'back'] },
    add: [overhead(.185, 2.3, 2.05, 'front', TRIM), overhead(.485, 2.3, 2.05, 'front', TRIM), man(.17, 'right', '#8b918f')] }],
  // White lap ranch, olive-brown hip roof: its long west side with small sash and a nine-light door (0885, 0888).
  [673026326, { street: 'Milwaukee St', camera: [1278.21, 2327.70], views: [885, 888],
    style: seen(siding('#ecebe5', '#7f7d66', TRIM, { porch: 'none', windows: 'small' })), fit: { ...base(.3) },
    add: [sash(.35, .85, null, 1.05, .95, 'back'), { ...man(.525, 'back', TRIM), glazedPanel: { sill: .95, tint: .26 } }, sash(.61, .85, null, 1.05, .95, 'back'),
      sash(.73, .85, null, 1.05, .95, 'back'), sash(.83, 1, null, .75, 1.35, 'back'), sash(.42, .85, null, .85, 1.35, 'left'), drain(.985, 'back')] }],
  // White lap house, low garage-end wing with a dark-green-shuttered window, long clipped hedge before the shaded front (0762).
  [2460271664, { street: 'Hawthorne Ave', camera: [2745.10, 3480.54], views: [762],
    style: seen(siding('#ecedea', '#bdbab4', TRIM, { porch: 'none' })), fit: { ...base(.2) },
    add: [{ ...sash(.185, 1.6, '#2f4a3c', .95, 1.1), panes: [2, 2] }, door(.42, '#3c4a40', .4), sash(.52, 1, null, .8, 1.35), sash(.64, 1, null, .8, 1.35),
      sash(.86, 1.1, '#2f4a3c', .8, 1.35), drain(.3)],
    planting: [bush(.38, 2.6, 1.6, '#4f6b34'), bush(.5, 2.8, 1.65, '#4f6b34'), bush(.62, 2.6, 1.6, '#4f6b34')] }],
  // Tan mixed-brick apartments facing their parking: a shaded recessed middle between end bays with tall dark lights (2831, 2837).
  [2285387641, { street: 'St Louis Ave', camera: [1533.39, 1833.19], views: [2831, 2837], extra: { front: 3.1388 },
    style: seen(brick('#aa9a7c', '#a3978a', '#d9cfbd', { porch: 'none' })),
    fit: { ...base(.1), brickVariation: true, parts: roofs(1493.35, 1801.88, 1.568, 235, [[-5.9, 5.9, -13.7, 13.7, 2.75, 3.95, 'gable', 'v']]) },
    add: [wall('front', .33, .79, 0, 2.7, '#6f5f50', 'brick'), dark(.07, .9, .7, 1.6), dark(.885, .95, .7, 1.6), man(.44, 'front', '#4a3f38'), man(.68, 'front', '#4a3f38'),
      dark(.38, 1.1, .75, 1.45, 'front', [2, 1]), dark(.53, 1.4, .75, 1.45, 'front', [2, 1]), dark(.6, 1.1, .75, 1.45, 'front', [2, 1]), dark(.75, 1, .75, 1.45, 'front', [2, 1]),
      dark(.25, .95, .7, 1.6, 'right'), dark(.72, .95, .7, 1.6, 'right')] }],
  // White lap house, gable to the side yard, shaded full front porch on white posts, dark shutters (2986).
  [103418155, { street: '2nd St', camera: [1288.52, 2230.58], views: [2986],
    style: seen(siding(WHITE, '#8b8885', TRIM, { porch: 'none' })),
    fit: { ...base(.35), parts: roofs(1265.49, 2209.47, 2.976, 234.88, [[-2.9, 2.9, -6.9, 6.9, 2.9, 5.5, 'gable', 'u']]) },
    add: [sash(.22, .95, '#3b4540', .7, 1.45), door(.52, '#50413a', .4), sash(.8, .95, '#3b4540', .7, 1.45), sash(.62, .95, '#33383a', .9, 1.3, 'right'),
      porch(.02, .98, 1.8, 'shed', 3, { colour: TRIM, postWidth: .2, deckColour: '#8f8b83', roofColour: '#8b8885' })],
    planting: [bush(.12, 1.2, .8, '#5d7d3c', 2.6), bush(.85, 1.3, .8, '#5d7d3c', 2.6)] }],
];
const light = [
  // White siding garage, dark grey roof.
  [906203708, { street: 'Collier St', camera: [1295.34, 1877.43], views: [2804],
    style: { wall: 'siding', wallColour: '#ecedeb', roofColour: '#6f6c6c', trim: '#f0efea', shutters: null, condition: 'good' } }],
  // Brown brick housing unit, low gable roof.
  [2270514302, { street: 'Mack St', camera: [1531.78, 1865.39], views: [2826, 2824],
    style: { wall: 'brick', wallColour: '#88734e', roofColour: '#8b8078', trim: '#e4dcc8', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Pale blue-grey garage under a green metal roof.
  [91607772, { street: 'Turner St', camera: [1176.47, 2049.97], views: [2952, 820],
    style: { wall: 'siding', wallColour: '#d5dde3', roofColour: '#6f9a80', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#f0efea', shutters: null, condition: 'good' } }],
  // Cream garage, low grey roof.
  [777041288, { street: 'St Paul St', camera: [1232.37, 2222.04], views: [626, 2988],
    style: { wall: 'siding', wallColour: '#d6cdb9', roofColour: '#8c8984', trim: '#f0efea', shutters: null, condition: 'good' } }],
  // Sage siding, pale metal roof.
  [104268877, { street: 'E Bridge St', camera: [1385.83, 1437.77], views: [244],
    style: { wall: 'siding', wallColour: '#a9b3a4', roofColour: '#b9bcbb', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Cream siding, grey-brown roof.
  [682236627, { street: 'E Bridge St', camera: [1385.83, 1437.77], views: [242, 245],
    style: { wall: 'siding', wallColour: '#d8cfae', roofColour: '#8b8078', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Cream mobile home, white roof, small porch at the left.
  [312324505, { street: 'E Bridge St', camera: [1385.83, 1437.77], views: [242, 700],
    style: { wall: 'siding', wallColour: '#e9e4da', roofColour: '#e2e3e1', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#f0efea', form: 'mobile', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Orange-brown brick bungalow.
  [869557517, { street: 'Montgomery St', camera: [1216.78, 1592.67], views: [521],
    style: { wall: 'brick', wallColour: '#986e46', roofColour: '#7f7770', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Pale green-grey metal shed, pale metal roof.
  [1069009051, { street: 'E Bridge St', camera: [1385.83, 1437.77], views: [243, 244], from: 'house', kind: 'garage',
    style: { wall: 'metal', wallColour: '#b5c0bd', roofColour: '#b9c4c2', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#f0efea', condition: 'good' } }],
  // Cream-white siding, low dark grey roof.
  [2467027576, { street: 'Chicago Ave', camera: [1423.38, 1508.55], views: [698],
    style: { wall: 'siding', wallColour: '#e3ddcf', roofColour: '#76777a', trim: '#f0efea', form: 'ranch', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, pale low roof, small deck at the left.
  [2324974572, { street: 'St Louis Ave', camera: [1530.60, 1534.75], views: [330],
    style: { wall: 'siding', wallColour: '#ecebe4', roofColour: '#c3c2bd', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Grey siding.
  [2269794016, { street: 'St Louis Ave', camera: [1530.60, 1534.75], views: [330],
    style: { wall: 'siding', wallColour: '#9aa0a2', roofColour: '#8b8b89', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, brown roof, small windows.
  [2401024298, { street: 'St Louis Ave', camera: [1530.60, 1534.75], views: [327, 328],
    style: { wall: 'siding', wallColour: '#e8e9ea', roofColour: '#7a6257', trim: '#f0efea', form: 'ranch', windows: 'small', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, grey gabled roof.
  [2302460595, { street: 'Milwaukee Ave', camera: [1631.02, 1513.33], views: [758],
    style: { wall: 'siding', wallColour: '#ecebe7', roofColour: '#8f8f8e', trim: '#f0efea', form: 'ranch', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Grey siding, low grey roof, small white-railed porch facing west.
  [2269062280, { street: 'Milwaukee Ave', camera: [1631.02, 1513.33], views: [758], extra: { front: -1.5865 },
    style: { wall: 'siding', wallColour: '#9a948c', roofColour: '#97958f', trim: '#f1f0eb', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', porchPosts: '#f1f0eb', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Tan siding garage with three white overhead doors.
  [2325039539, { street: 'Chicago Ave', camera: [1424.93, 1682.51], views: [2899, 2900, 2894], from: 'house', kind: 'garage', extra: { front: -1.7735 },
    style: { wall: 'siding', wallColour: '#c9b99c', roofColour: '#8a6a5a', trim: '#f1f0eb', garage: { type: 'attached', doors: 3, side: 'centre', faces: 'street', colour: '#f1f0eb' }, condition: 'good' } }],
  // Tan siding, mostly behind trees.
  [69157331, { street: 'Missouri Ave', camera: [1315.75, 1652.99], views: [2866],
    style: { wall: 'siding', wallColour: '#cfc4ad', roofColour: '#9b978f', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Slate-blue siding, tan roof, small centre portico.
  [2277428887, { street: 'Jackson St', camera: [1531.36, 1740.48], views: [2840],
    style: { wall: 'siding', wallColour: '#6f8494', roofColour: '#a79d93', trim: '#f1f0eb', form: 'ranch', doorPos: 'centre', garage: { type: 'none' }, porch: 'portico', porchPosts: '#f1f0eb', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Red-brown brick, grey-brown roof.
  [2204009985, { street: 'Jackson St', camera: [1531.36, 1740.48], views: [2838],
    style: { wall: 'brick', wallColour: '#897354', roofColour: '#8b8078', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Tan brick, low brown hip roof, few windows.
  [2433794845, { street: 'Mack St', camera: [1468.79, 1875.92], views: [2821],
    style: { wall: 'brick', wallColour: '#b5a16e', roofColour: '#9c8b7c', roof: 'hip', trim: '#f0efea', form: 'ranch', frontWindows: 2, garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Blue-grey steel building, white trim.
  [991707092, { street: 'Milwaukee St', camera: [1278.21, 2327.70], views: [886], from: 'house', kind: 'industrial',
    style: { wall: 'metal', wallColour: '#8fa6bd', roofColour: '#c3c6c6', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#f1f0eb', condition: 'good' } }],
  // Pale blue siding with white trim, light hip roof.
  [2312116652, { street: 'Lowe\'s Acres', camera: [2775.64, 3452.73], views: [986],
    style: { wall: 'siding', wallColour: '#b7c8d2', roofColour: '#b5b3ae', roof: 'hip', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, straw-coloured roof, open garage bay at the left.
  [2269617887, { street: 'Lowe\'s Acres', camera: [2775.64, 3452.73], views: [983, 986],
    style: { wall: 'siding', wallColour: '#ecebe6', roofColour: '#c9b48f', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'left', faces: 'street', colour: '#45474a' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Worn white siding, patched grey-brown roof.
  [212952163, { street: 'Missouri Ave', camera: [1314.99, 1536.17], views: [285],
    style: { wall: 'siding', wallColour: '#dddcd6', roofColour: '#8f8b86', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'worn' } }],
  // A white roadside workshop, not a house: garage bay at the left under a blue steel mansard band, drawn as a low hip (46 m off).
  [2408179758, { street: 'Birch Dr', camera: [2974.38, 3649.64], views: [991, 939], from: 'house', kind: 'industrial', storeys: 1,
    parts: roofs(3024.14, 3629.53, -1.5396, 234.75, [[-10.9, 10.9, -4.8, 4.8, 4.2, 4.2, 'flat', 'u']]),
    style: { wall: 'stucco', wallColour: '#ecece8', roofColour: '#c9ccca', roofMaterial: 'membrane', metalPanelWidth: 0.42, roof: 'flat', trim: '#f1f0eb', form: 'commercial', storeys: 1, garage: { type: 'none' }, porch: 'none', shutters: null, chimney: 'none', condition: 'good', wall2: { where: 'upper', material: 'metal', colour: '#7f9fbd' } } }],
  // A white ribbed-steel shop, not a house: steep gable to Jackson over a navy steel wainscot (43 m off; its red board cannot be read).
  [165321126, { street: 'Jackson St', camera: [1269.15, 1742.10], views: [2795], from: 'house', kind: 'commercial', storeys: 1,
    parts: roofs(1225.28, 1710.24, -1.581, 240.8, [[-15.7, 15.7, -4.4, 4.4, 3.95, 6.7, 'gable', 'u']]), extra: { front: 3.1314 },
    style: { wall: 'metal', wallColour: '#e8ebea', wall2: { material: 'metal', colour: '#4b678c', where: 'lower' }, roofColour: '#8a93a5', roofMaterial: 'metal', metalPanelWidth: 0.42, roof: 'gable', trim: '#f1f0eb', form: 'commercial', storeys: 1, garage: { type: 'none' }, porch: 'none', shutters: null, chimney: 'none', condition: 'good' } }],
];
const gone = [
  // Open meadow in both June 2026 photos, nothing in the way; the round-roofed steel hut stands about 8 m east of the outline.
  [2403286269, { views: [939, 991], seen: 'uncut grass and gravel', at: [3042.76, 3594.88] }],
];

export const dec21bEastPass = photoPass({ name: 'East homes (round four)', homes: homes.map(solidDoors), light, gone });
