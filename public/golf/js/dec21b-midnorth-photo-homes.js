// Round four: midnorth buildings matched to the street photos, one by one.
import { photoPass, siding, steelRoof, base, sash, grid, door, man, overhead, drain, porch, vent, wainscot, box } from './photo-kit.js';
import { sections } from './photo-kit.js';

const green = '#2f3d35';
const maroon = '#4f2b2c';
const slab = (face, u0, u1, y0, y1, material, colour, extra) => ({ kind: 'cladding', face, u0, u1, y0, y1, material, colour, ...extra });
// Roof sections keep their rectangle: headings are compass headings and a section is never cut to the outline's cells.
const part = (a, b, datum, eave, ridge, type, run, extra) => box(a, b, datum, eave, ridge, type, run, { heading: 'compass', continuous: true, ...extra });
const behind = (feature, x, z) => ({ ...feature, wallAt: [x, z] });
// The police station: buff stucco over red brick over limestone, dark metal bands.
const buff = '#b9ae9b', policeBrick = '#8a4a3e', limestone = '#cbc4b3', charcoal = '#47474b', louvre = '#222427';
// The dark metal band that caps the walls, drawn over the parapet above the eave.
const fascia = (face, u0, u1, y, colour = '#3d4249') => [0, .27, .54].map(d => ({ kind: 'wall-trim', face, from: [u0 + .0005, y + d], to: [u1 - .0005, y + d], w: .29, colour }));
const station = (roofColour = '#b9b8b2') => ({ wall: 'stucco', wallColour: buff, roof: 'flat', roofMaterial: 'membrane', roofColour,
  trim: '#3d4249', form: 'commercial' });
const courses = (face, u0, u1) => [slab(face, u0, u1, -.3, .85, 'stone', limestone), slab(face, u0, u1, .85, 3.2, 'brick', policeBrick)];

const homes = [
  // Pale green lap-sided garage, brown gable to the street, one wide white door and a sash left of it.
  [410869824, { street: 'Cherry Street', camera: [46.04, 1319.55], views: [1097, 1096, 1100], from: 'house', kind: 'garage',
    parts: [part([17.5, 1318.2], [25.9, 1327.5], 239.397, 2.45, 4.35, 'gable', 'ew')],
    style: siding('#bccab8', '#6f5443', '#f3f3ef'), fit: { ...base(.12), blankFaces: ['right', 'left', 'back'] },
    add: [overhead(.605, 5.4, 2.3), sash(.11, .95, null, 1.15, 1.1), drain(.985)],
    driveway: { material: 'concrete', path: [[26.1, 1321.9], [33, 1322], [41.6, 1322.2]], widths: [5.8, 6.2, 7] } }],
  // Orange-tan house, gable to Walnut, a white awning over a wood deck across the front.
  [349684545, { street: 'Walnut Street', camera: [-48.18, 1421.31], views: [142, 143], roofType: 'gable',
    style: siding('#ad8661', '#96745f', '#efe9dc'), fit: { ...base(.45, '#8f8a80'), blankFaces: ['back'] },
    add: [grid(sash(.2, 1.35, null, 1.35, .7), [2, 1]), door(.45, '#e8e4da'), sash(.72, 1.4, null, .95, 1.2),
      porch(.03, .98, 2.4, 'shed', 4, { postWidth: .1, colour: '#b9a183', railing: true, deckColour: '#a88f70', roofColour: '#eeeeea', roofRise: .3, stepAt: .8 }),
      sash(.7, .9, null, 1.0, 1.15, 'left')] }],
  // White two-storey, dark hip roof with a small dormer, hip-roofed front porch, few windows on the west side.
  // The scan's flat roof and square outline miss the set-back east wing.
  [841816582, { street: 'Calhoun Street', camera: [-252.42, 1550.34], views: [219, 220], storeys: 2,
    extra: { height: 6.5, ridge: 9, poly: [[-219.6, 1563], [-226.14, 1562.76], [-226.59, 1574.87], [-221.31, 1575.06], [-221.44, 1578.58],
      [-216.17, 1578.78], [-215.72, 1566.6], [-219.72, 1566.45]] },
    parts: [part([-226.4, 1562.9], [-219.6, 1575], 235.598, 6.5, 9, 'hip', 'ns'), part([-219.8, 1566.5], [-215.9, 1578.7], 235.598, 6.1, 7.6, 'hip', 'ns')],
    style: siding('#eeeeea', '#4d4f52', '#f1f1ec', { form: 'two-storey' }), fit: { ...base(.5, '#a8a49b'), blankFaces: ['back', 'left'] },
    add: [sash(.63, .75, null, 3.9, 1.35), sash(.86, .75, null, 3.9, 1.35), sash(.55, .9, null, .8, 1.5), door(.85, '#4b3a30'),
      porch(.38, .95, 2.1, 'shed', 3, { postWidth: .14, colour: '#f1f1ec', railing: true, roofRise: .7, stepAt: .5 }),
      { kind: 'dormer', face: 'front', u: .6, w: 1.7, style: 'hip' },
      grid(sash(.1, .85, null, 1.6, .8, 'right'), [1, 1]), sash(.33, .75, null, 3.9, 1.2, 'right')] }],
  // White lap cottage, front gable under pale standing-seam steel, a hipped porch on square block piers.
  [729126613, { street: 'Cherry Street', camera: [50.01, 1610.53], views: [1141, 1121],
    extra: { poly: [[59.8, 1595.64], [62.2, 1595.69], [70.64, 1595.88], [70.83, 1586.96], [62.25, 1586.78], [62.2, 1588.95], [59.95, 1588.9]] },
    parts: [part([62.2, 1586.9], [70.75, 1595.75], 239.266, 3.2, 5.9, 'gable', 'ew'),
      part([59.9, 1588.95], [62.2, 1595.7], 239.266, 2.65, 3.5, 'shed', 'ns', { eaves: [3.5, 2.65],
        open: { postWidth: .42, colour: '#f0f0ec', between: 1, beam: .22 } })],
    style: steelRoof(siding('#efefeb', '#b9bdbf', '#f3f3ef'), .4), fit: base(.5, '#8d5445', 'brick'),
    add: [behind(sash(.33, .8, null, .95, 1.1), 62.2, 1589.8), behind(door(.56, '#efefeb'), 62.2, 1591.8), behind(sash(.8, .85, null, .85, 1.35), 62.2, 1594),
      vent(.55, 4, 'front', .4, .6, '#c9cbc8')] }],
  // Long grey stucco office, grey-green hip roof, white-hooded windows along the lot, a cross-relief block wall on Cherry.
  [474015004, { street: 'Cherry Street', camera: [51.42, 1714.35], views: [1126, 1125, 1127], from: 'house', kind: 'commercial', storeys: 1,
    parts: [part([4.2, 1708.75], [38.4, 1718.6], 239.885, 3.3, 6.6, 'hip', 'ew')], extra: { height: 3.3 },
    style: { wall: 'stucco', wallColour: '#a9a8a4', roof: 'hip', roofMaterial: 'shingle', roofColour: '#7c8078', trim: '#ecece6', form: 'commercial' },
    fit: { ...base(.1, '#bdb8ac'), noSign: true, blankFaces: ['back', 'front'] },
    add: [slab('front', 0, 1, 0, 2.7, 'block', '#cfccbe'), slab('front', 0, 1, 2.7, 2.95, 'stucco', '#dedbd0', { projection: .1 }), slab('right', 0, 1, 0, 3.1, 'stucco', '#cfc8b6'),
      ...[.1, .345, .49, .735, .885].map(u => grid(sash(u, .95, null, .8, 1.5, 'left'), [2, 4])),
      man(.225, 'left', '#b9b9b8'), man(.81, 'left', '#b9b9b8'),
      { kind: 'door', u: .615, face: 'left', colour: '#4a4c50', w: 1.75, h: 2.15, double: true, glazedPanel: { sill: .3, tint: .3 } },
      grid({ ...sash(.075, 1.35, null, 1.05, 1.2, 'right'), style: 'picture' }, [4, 4]), grid(sash(.21, 1.4, null, 1.8, .45, 'right'), [2, 1]),
      grid(sash(.33, 1.2, null, 1.8, .45, 'right'), [2, 1])] }],
  // Police station, south half: a black roll-up sally port and a steel door in the recessed wing, brick street wall.
  [1025194482, { street: 'Cherry Street', camera: [51.06, 1684.69], views: [1125, 1126, 1119], from: 'house', kind: 'civic', storeys: 1,
    extra: { front: 1.5708, height: 5.3, ridge: 5.3, name: null, poly: [[37, 1687], [37, 1696.9], [32.1, 1696.9], [32.1, 1704.9], [18.5, 1704.9], [18.5, 1687]] },
    parts: [part([18.5, 1687], [37, 1696.9], 239.4, 4.7, 4.7, 'flat', 'ns'), part([18.5, 1696.9], [32.1, 1704.9], 239.4, 4.6, 4.6, 'flat', 'ns')],
    style: station(), fit: { ...base(.1, limestone), floor: 239.5, noSign: true, blankFaces: ['front', 'left', 'right', 'back'] },
    add: [...courses('front', 0, 1), ...courses('left', 0, 1), ...courses('back', 0, 1),
      overhead(.19, 4.4, 3.1, 'front', '#232427', { panels: [1, 16] }), man(.395, 'front', '#6f6f6e', .95),
      ...fascia('front', .7, 1, 4.6),
      { kind: 'lantern', u: .03, face: 'front', y: 2.6 }, { kind: 'lantern', u: .35, face: 'front', y: 2.6 }] }],
  // Police station, north half: louvred court, the tall glazed lobby, the dark sign wall, and grey panels on the north side.
  [63100898, { street: 'Cherry Street', camera: [51.06, 1684.69], views: [1125, 1126, 1119, 1118], from: 'house', kind: 'civic', storeys: 1,
    extra: { front: 1.5708, height: 5, ridge: 7.5, name: 'Chillicothe Police Department',
      poly: [[37, 1657.5], [37, 1671.1], [37, 1677.2], [37, 1687], [18.5, 1687], [18.5, 1653.8], [28.6, 1653.8], [28.6, 1657.5]] },
    parts: [part([18.5, 1677.2], [37, 1687], 239.4, 4.75, 4.75, 'flat', 'ns'), part([18.5, 1657.5], [37, 1671.1], 239.4, 4.75, 4.75, 'flat', 'ns'),
      part([18.5, 1653.8], [28.6, 1657.5], 239.4, 4.85, 4.85, 'flat', 'ns'),
      part([22, 1671.1], [37, 1677.2], 239.4, 6.7, 6.7, 'flat', 'ew', { stepWalls: true })],
    style: station(), fit: { ...base(.1, limestone), floor: 239.5, noSign: true, blankFaces: ['front', 'left', 'right', 'back'],
      signText: ['CHILLICOTHE', 'POLICE DEPARTMENT'], signAt: { face: 'front', u0: .655, u1: .79, y0: 3.55, y1: 4.25, out: .08, board: charcoal, ink: '#f2f2ee' } },
    add: [
      slab('front', 0, .295, -.3, .85, 'stone', limestone), slab('front', 0, .178, .85, 3.2, 'metal', louvre), slab('front', 0, .178, 3.2, 5.1, 'metal', charcoal),
      slab('front', .178, .295, .85, 3.2, 'brick', policeBrick), ...courses('front', .479, .606),
      slab('front', .606, .889, -.3, .85, 'stone', limestone), slab('front', .606, .889, .85, 3.2, 'metal', '#2b2b2e'), slab('front', .606, .889, 3.2, 5.1, 'metal', charcoal),
      ...[.025, .085, .155].map(u => grid({ ...sash(u, .95, null, .95, 2.15), style: 'picture', frame: '#222427' }, [5, 1])),
      slab('front', .297, .477, 0, 2.65, 'metal', '#33363b'), slab('front', .297, .477, 3.2, 6.6, 'metal', '#3a3d43'), slab('front', .889, 1, .4, 5.4, 'metal', charcoal),
      { kind: 'door', u: .387, face: 'front', colour: '#3a3c40', w: 2, h: 2.4, double: true, sidelights: true, glass: true },
      slab('front', .297, .477, 2.65, 3.2, 'metal', '#8b7a67', { projection: .15 }),
      grid({ ...sash(.387, 5.3, null, 3.3, 2.9), style: 'picture', frame: '#3a3c40' }, [6, 2]),
      slab('right', 0, .454, -.6, 1.1, 'stone', limestone), slab('right', 0, .454, 1.1, 2.8, 'brick', policeBrick), slab('right', 0, .454, 3.5, 5.1, 'metal', charcoal),
      grid({ ...sash(.227, 7.6, null, 2.85, .62, 'right'), style: 'picture', frame: '#33353a' }, [8, 1]),
      slab('right', .454, 1, -.6, .4, 'stone', limestone), slab('right', .454, 1, .4, 5.4, 'metal', '#bcc1c9'),
      ...[.558, .665, .77, .873].map(u => grid({ ...sash(u, .75, null, .5, 3, 'right'), style: 'picture', frame: '#2a2c30' }, [1, 3])),
      ...fascia('front', 0, .295, 4.65), ...fascia('front', .479, .889, 4.65), ...fascia('front', .295, .479, 6.6), ...fascia('right', 0, .454, 4.65),
      grid({ ...sash(.62, 11, null, 5.5, .8, 'left'), style: 'picture', frame: '#3a3c40', wallAt: [30, 1677.2] }, [8, 1]),
      ...courses('back', 0, 1)],
    planting: [{ kind: 'flagpole', u: .081, out: 4.3, h: 8 }, { kind: 'flagpole', u: .142, out: 4.3, h: 8 }, { kind: 'flagpole', u: .2, out: 4.3, h: 8 },
      { kind: 'hedge', u: .117, w: 7.3, h: 1.2, out: .85 }, { kind: 'hedge', u: .738, w: 6.8, h: 1.2, out: .85 }] }],
  // Grey vinyl house on the Walnut and Jackson corner: a two-storey gabled block to Walnut, a steep story-and-a-half cross gable
  // sweeping down over the side porch, and a low south wing with a big brick chimney.
  [963002211, { street: 'Walnut Street', camera: [-47.41, 1781.72], views: [1134, 1132, 1137, 1131], storeys: 2,
    extra: { height: 6, ridge: 8.5, poly: [[-59.74, 1757.25], [-72.13, 1756.85], [-72.63, 1770.52], [-62.05, 1770.9], [-61.95, 1766.4], [-65.5, 1766.45], [-65.55, 1762.74], [-59.74, 1762.74]] },
    parts: [part([-72.2, 1757.1], [-59.74, 1762.74], 237.719, 6, 8.5, 'gable', 'ew'),
      part([-71.8, 1762.74], [-59.95, 1766.4], 237.719, 3.75, 7.6, 'gable', 'ns', { stepWalls: true, wallBase: 241.17 }),
      part([-72.5, 1766.4], [-62.05, 1770.85], 237.719, 3.4, 4.9, 'gable', 'ns')],
    style: siding('#9d9a9c', '#54575d', '#f1f1ee', { form: 'two-storey' }), fit: { ...base(.55, '#8f9298', 'block'), floor: 238.75, wallEaves: 'split', blankFaces: ['right'],
      roofOutline: [[-59.7, 1757], [-72.6, 1757], [-72.6, 1770.95], [-62, 1770.95], [-62, 1766.45], [-59.7, 1766.45]] },
    add: [{ ...sash(.766, 2.3, null, .7, 1.8, 'left'), style: 'bay' }, sash(.773, .8, null, 3.8, .97, 'left'), sash(.166, .75, null, .65, 1.55, 'left'),
      behind(door(.803, '#efefeb', .45, 'back'), -62.28, 1762.74), behind(sash(.92, .8, null, .75, 1.65, 'back'), -60.8, 1762.74),
      { ...behind(sash(.53, .85, null, 3.9, 1.45, 'back'), -65.85, 1766.4), gable: true },
      porch(.335, .585, 5.5, 'none', 2, { face: 'left', postWidth: .13, colour: '#efefeb', railing: true, balusterColour: '#3a2c29', deckColour: '#4a3a35', skirt: 'lattice', skirtColour: '#e9e9e4', stepAt: .8 }),
      { ...sash(.1, 1.9, null, .7, 1.8), style: 'bay' }, door(.26, '#d8b53c'), sash(.49, 1.5, null, .7, 1.65), sash(.3, .8, null, 3.8, .97), sash(.7, .8, null, 3.8, .97),
      porch(.18, .68, 2.4, 'shed', 4, { postWidth: .13, colour: '#efefeb', railing: true, balusterColour: '#3a2c29', skirt: 'lattice', skirtColour: '#e9e9e4',
        deckColour: '#4a3a35', roofRise: .4, stepAt: .84 }),
      { kind: 'chimney', at: 'back', u: .59, w: 1.6, d: .75, material: 'brick', colour: '#5d4038', height: 7.7, datum: 237.719 }] }],
  // Greenhouse: a tan board entry at the west end, then a block knee wall, a glass band and ridged translucent roof panels.
  [978, { street: 'Bryan Street', camera: [-8.31, 1260.91], views: [1094, 1123, 1079], from: 'house', kind: 'shed',
    parts: [{ c: [-13, 1238.15], w: 5.6, d: 7, angle: 1.615, datum: 238.6, eave: 2.1, ridge: 3.7, type: 'gable', ridgeDir: 1.615, continuous: true, roofColour: '#9a9283' },
      { c: [-7.3, 1238.5], w: 5.8, d: 7, angle: 1.615, datum: 238.6, eave: 2, ridge: 3.6, type: 'gable', ridgeDir: 1.615, continuous: true, roofColour: '#d3d8d4' }],
    style: steelRoof({ wall: 'wood', wallColour: '#a59a80', roofColour: '#c9cdc8', trim: '#eceae2' }, .3), fit: { ...base(.1), blankFaces: ['front', 'left', 'back'] },
    add: [wainscot('right', .52, 1, .85, '#a9a69d', 'block'), slab('left', 0, 1, 0, 2, 'siding', '#e9e8e2'), slab('back', 0, 1, 0, 2, 'siding', '#e9e8e2'),
      grid({ ...sash(.765, 4.9, null, .9, .85, 'right'), style: 'picture', frame: '#e6e6e0' }, [6, 1]),
      sash(.3, .7, '#5a3a33', .8, .95, 'right'), { ...door(.455, '#e2e0d6', .9, 'right'), w: .85, h: 1.9 }] }],
  // Blue shingle farmhouse: a two-storey block gabled to the south, a lower gabled wing with a corner porch on a stone pier.
  [1071967314, { street: 'Cherry Street', camera: [49.17, 1349.27], views: [1100, 1097], storeys: 2,
    extra: { height: 5.1, ridge: 7.4, poly: [[10.4, 1338.75], [5.02, 1339.23], [3.7, 1324.97], [10.04, 1324.39], [10.72, 1331.78], [14.42, 1331.44], [14.8, 1334.95], [10.4, 1335.2]] },
    parts: [part([4.4, 1324.6], [10.4, 1339], 239.57, 5.1, 7.4, 'gable', 'ns'),
      part([10.3, 1331.5], [14.9, 1338.6], 239.57, 2.8, 4.9, 'gable', 'ew')],
    style: siding('#8498b6', '#62656a', '#f1f1ee', { form: 'two-storey' }), fit: { ...base(.35, '#a3a097'), blankFaces: ['back', 'left'],
      roofOutline: [[14.95, 1338.65], [4.35, 1339.1], [4.35, 1324.5], [10.4, 1324.5], [10.4, 1331.45], [14.95, 1331.45]] },
    add: [grid(sash(.27, 1.35, null, .55, 1.65), [2, 2]), grid(sash(.27, 1.35, null, 3.05, 1.5), [2, 2]), sash(.14, .95, null, 3.05, 1.5, 'right'),
      door(.7, '#e9e9e4'), sash(.88, .7, null, .6, 1.55),
      porch(.545, .99, 3.4, 'none', 2, { postWidth: .4, colour: '#c5ccd2' })] }],
  // White lap siding on a dark red brick foundation, dark green window frames, grey hip roof.
  [271276256, { street: 'Walnut Street', camera: [-47.41, 1781.72], views: [1135, 1138, 1130],
    extra: { poly: [[-36.72, 1756.44], [-36.47, 1770.61], [-29.48, 1770.49], [-29.44, 1772.67], [-24.85, 1772.58], [-24.88, 1770.45], [-25.14, 1756.23]] },
    parts: [part([-36.6, 1756.35], [-25, 1763], 238.558, 3.6, 6.2, 'hip', 'ew'), part([-36.6, 1763], [-25, 1770.5], 238.558, 3.6, 7, 'gable', 'ew'),
      part([-29.5, 1770.5], [-24.85, 1772.65], 238.558, 2.9, 3.7, 'shed', 'ew', { open: { postWidth: .14, colour: '#e6e7e0', between: 1 } })],
    style: siding('#ecece6', '#83858a', '#e6e7e0'), fit: { ...base(.75, '#5d3733', 'brick'), blankFaces: ['back', 'left'] },
    add: [...[[.12, 1.2], [.415, 1.2], [.66, 1.5], [.93, .85]].map(([u, w]) => ({ ...grid(sash(u, w, null, .6, 1.45), [w > 1 ? 2 : 1, 2]), frame: green, casingColour: green })),
      { ...sash(.4, .95, null, .85, 1.35, 'right'), frame: green, casingColour: green }, behind(door(.75, '#7c3028', .45, 'right'), -28, 1770.5)] }],
  // Tan ranch, charcoal hip roof, maroon shutters, a porch on white posts along the south half of the Walnut side.
  [510612339, { street: 'Bryan Street', camera: [-49.3, 1266.62], views: [1090], storeys: 1,
    extra: { poly: [[-69.61, 1289.56], [-69.77, 1280.31], [-79.41, 1280.5], [-79.06, 1300.02], [-69.6, 1299.86], [-67.93, 1299.83], [-68.13, 1289.54]] },
    parts: [part([-79.35, 1280.4], [-69.65, 1299.95], 239.946, 2.4, 4.7, 'hip', 'ns'),
      part([-69.65, 1289.6], [-68, 1299.85], 239.946, 2.35, 2.85, 'shed', 'ns', { eaves: [2.35, 2.85], open: { postWidth: .14, colour: '#ecece6', between: 2, beam: .2 } })],
    style: siding('#bfae98', '#54555a', '#ecece6', { form: 'ranch' }), fit: { ...base(.25), blankFaces: ['back'] },
    add: [sash(.345, .8, maroon, .7, 1.35), sash(.78, .8, maroon, .7, 1.35), sash(.86, .8, maroon, .7, 1.35, 'left'), sash(.585, .8, maroon, .7, 1.35, 'left'),
      behind(door(.39, '#e6e3da', .45, 'left'), -69.65, 1292.3), behind(sash(.2, 1.5, maroon, .7, 1.35, 'left'), -69.65, 1296)] }],
  // Grey ranch: twin garage doors under a long gable eave, grey ledgestone on the walls either side.
  [729597331, { street: 'Calhoun Street', camera: [-252.42, 1550.34], views: [218], storeys: 1,
    style: siding('#b9bab8', '#75787d', '#e9e9e5', { form: 'ranch' }), fit: { ...base(.2), blankFaces: ['back'] },
    add: [slab('front', 0, .28, -.08, 2.8, 'stone', '#8f8c85'), slab('front', .665, 1, -.08, 2.8, 'stone', '#8f8c85'),
      overhead(.42, 2.45, 2.1, 'front', '#e3e4e2'), overhead(.585, 2.45, 2.1, 'front', '#e3e4e2'), grid(sash(.305, .4, null, 1, 1.05), [1, 1]),
      grid(sash(.13, 1.4, null, .9, 1.2), [2, 2]), grid(sash(.82, 1.8, null, .8, 1.3), [2, 2]), sash(.35, .9, null, .95, 1.15, 'right')],
    driveway: { material: 'concrete', path: [[-261, 1533.2], [-261.6, 1539.5], [-262.6, 1546]], widths: [6, 6.4, 7.4] } }],
  // The mapped garage is a parked white box trailer beside the tire shop.
  [755915282, { street: 'Locust Street', camera: [242.3, 1487.5], views: [2185, 2187, 146, 147], from: 'garage', kind: 'shed', extra: { height: 3.6, ridge: 3.6 },
    parts: [{ c: [270.81, 1474.86], w: 13.4, d: 2.7, angle: .057, datum: 242.45, eave: 3.6, ridge: 3.6, type: 'flat', ridgeDir: .057 }],
    style: { wall: 'metal', wallColour: '#e6e8e7', roof: 'flat', roofMaterial: 'metal', roofColour: '#d9dbd9', trim: '#a99a90' },
    fit: { ...base(1, '#2d2d2e'), blankFaces: ['front', 'left', 'right', 'back'] }, add: [] }],
  // Two garages under one mapped outline: a small white gable, and the wide blue-grey one with two white doors (4910).
  [676932588, { street: 'Cherry Street', camera: [-48.22, 1498.5], views: [4910, 1111, 1112], kind: 'garage', from: 'house', storeys: 1,
    outline: [[-4.11, 1498.89], [-4.06, 1511.59], [-12.66, 1511.62], [-12.69, 1503.22], [-5.09, 1503.19], [-5.09, 1502.59], [-12.09, 1502.62], [-12.11, 1498.92]],
    style: siding('#e4e4df', '#77797d', '#f1f1ec', { form: 'commercial', garage: { type: 'none' }, porch: 'none', shutters: null, chimney: 'none' }),
    fit: { ...base(.1), parts: sections(3.1382, 238.83, [-8.1, 1500.75, 4.1, 8.6, 2.6, 3.6, 'gable', 'd'], [-8.38, 1507.4, 8.8, 9.2, 2.8, 4.1]) },
    add: [...[[.345, .415, 0], [.625, .71, 0], [.92, 1, 0], [.415, .625, 2.14], [.71, .92, 2.14]].map(([u0, u1, y]) => slab('front', u0, u1, y, 2.75, 'siding', '#6d85a3')), slab('right', 0, 1, 0, 2.75, 'siding', '#6d85a3'), slab('back', 0, .655, 0, 2.75, 'siding', '#6d85a3'),
      overhead(.16, 2.4), overhead(.52, 2.7), overhead(.815, 2.7), man(.45, 'back')] }],
];

const none = { type: 'none' };
const light = [
  // Open white steel carport on thin posts behind the Locust Street houses.
  [2278438, { street: 'Locust Street', camera: [241.06, 1318.91], views: [2196, 2197], from: 'garage', kind: 'carport',
    extra: { door: null, closed: true, coverPosts: [[276.4, 1291.5], [282.2, 1291.4], [276.5, 1296.6], [282.3, 1296.5]], coverPostWidth: .08, coverThickness: .05 },
    style: { form: 'carport', roof: 'gable', roofMaterial: 'metal', metalPanelWidth: .25, roofColour: '#e9eae6', trim: '#efefea' } }],
  // Beige two-storey siding under a tan-brown roof, seen over the house in front.
  [799501468, { street: 'Polk Street', camera: [-276.28, 1267.38], views: [4792, 181], storeys: 2,
    parts: sections(-0.0068, 238.83, [-243.62, 1317.48, 8.7, 7.2, 6.2, 8, 'hip'], [-248.56, 1318.91, 5.5, 4.1, 5.6, 6.1], [-252.62, 1316.94, 9.7, 5, 3.2, 4.3], [-243.52, 1323.88, 5.5, 6.3, 2.9, 3.4]),
    style: { wall: 'siding', wallColour: '#dedab8', roofColour: '#8f7f6e', trim: '#efede5', form: 'two-storey', porch: 'none', chimney: 'none', shutters: null, garage: none } }],
  // Cream house behind a broad flat-roofed porch on brick piers with white caps.
  [509643187, { street: 'Locust Street', camera: [240.84, 1289.99], views: [2198], style: { wall: 'siding', wallColour: '#e3ddcb',
    trim: '#f1f0ea', porch: 'full', porchPosts: '#8d5a47', shutters: null, garage: none } }],
  // Olive-grey siding, dark grey hip roof.
  [974774379, { street: 'Cooper Street', camera: [-297.21, 1460.63], views: [393], style: { wall: 'siding', wallColour: '#a3a294',
    roofColour: '#6d6e70', trim: '#efeee8', shutters: null, garage: none } }],
  // White two-storey, black shutters, white porch at the left, tan foundation.
  [155171048, { street: 'Walnut Street', camera: [-48.18, 1421.31], views: [145, 142], storeys: 2, style: { wall: 'siding', wallColour: '#eeeeea',
    trim: '#f3f2ed', shutters: '#2b2c2f', porch: 'portico', porchPosts: '#f3f2ed', doorPos: 'left', garage: none } }],
  // Low white siding with a brick chimney.
  [545932439, { street: 'Calhoun Street', camera: [-252.42, 1550.34], views: [221, 218, 392], style: { wall: 'siding', wallColour: '#ecece6',
    trim: '#f3f2ed', shutters: null, chimney: 'brick', garage: none } }],
  // Grey siding and a darker grey roof behind a board fence.
  [592415322, { street: 'Calhoun Street', camera: [-252.42, 1550.34], views: [220], style: { wall: 'siding', wallColour: '#8f9397',
    roofColour: '#6f7276', trim: '#dedfda', shutters: null, porch: 'stoop', garage: none } }],
  // White two-storey, black shutters, grey hip roof and a red brick chimney. The scan's eave is a storey low.
  [412855476, { street: 'Calhoun Street', camera: [-252.42, 1550.34], views: [219], storeys: 2, extra: { height: 5.3, ridge: 7.9 },
    parts: [{ c: [-201.16, 1573.835], w: 16.977, d: 7.426, angle: 2.963, datum: 235.46, eave: 5.3, ridge: 7.9, type: 'hip', ridgeDir: 2.963 }],
    style: { form: 'two-storey', wall: 'siding', wallColour: '#eeeeea', roof: 'hip', roofColour: '#85878a', trim: '#f3f2ed', shutters: '#2b2c2f',
      chimney: 'brick', garage: none } }],
  // Blue-grey ranch, brown-grey gable roof, white-edged awning porch on posts.
  [783662887, { street: 'Polk Street', camera: [-238.91, 1352.29], views: [181, 178], storeys: 1, style: { form: 'ranch', wall: 'siding', wallColour: '#9fabae',
    roofColour: '#8b8178', trim: '#f1f1ec', porch: 'portico', porchPosts: '#efefea', shutters: null, garage: none } }],
  // Blue-grey siding, cream trim, an ochre gable band, white block basement.
  [196562087, { street: 'Bryan Street', camera: [241.1, 1260.78], views: [2203, 2219], style: { wall: 'siding', wallColour: '#8c9db0',
    wall2: { material: 'siding', colour: '#c0a468', where: 'gables' }, roofColour: '#a39a90', trim: '#ebe4d2', shutters: null, garage: none } }],
  // Tall garage: near-black upper storey over tan boards.
  [376420532, { street: 'Polk Street', camera: [-238.91, 1352.29], views: [180], storeys: 2, style: { wall: 'siding', wallColour: '#2f3032',
    wall2: { material: 'wood', colour: '#b1926d', where: 'lower' }, roofColour: '#7d756c', trim: '#3a3a3b', shutters: null, chimney: 'none' } }],
  // Pale sage siding, silver standing-seam hip roof, two dormers, full porch.
  [1068638504, { street: 'Polk Street', camera: [-238.91, 1352.29], views: [180], style: { wall: 'siding', wallColour: '#d9dccb', roof: 'hip',
    roofMaterial: 'metal', metalPanelWidth: .42, roofColour: '#b4b9bc', trim: '#f1f1ec', dormers: { count: 2, style: 'gable' }, porch: 'full',
    porchPosts: '#f1f1ec', shutters: null, garage: none } }],
  // Pale grey-white gable walls, brown roof, dark brick chimney.
  [859596565, { street: 'Polk Street', camera: [-238.91, 1352.29], views: [178], style: { wall: 'siding', wallColour: '#dcdedb',
    roofColour: '#9c8074', trim: '#f0efe9', chimney: 'brick', shutters: null, garage: none } }],
  // Sage green two-storey, white trim, grey roof.
  [645812036, { street: 'Walnut Street', camera: [-48.18, 1421.31], views: [145], storeys: 2, style: { form: 'two-storey', wall: 'siding', wallColour: '#a9b79c',
    roofColour: '#7f8386', trim: '#f1f1ec', porch: 'full', porchPosts: '#f1f1ec', shutters: null, garage: none } }],
  // White two-storey behind a broad white porch and stone garden walls.
  [753511875, { street: 'Walnut Street', camera: [-48.18, 1421.31], views: [145], storeys: 2, style: { wall: 'siding', wallColour: '#eeeeea',
    roofColour: '#8f8c86', trim: '#f3f2ed', porch: 'full', porchPosts: '#f3f2ed', shutters: null, garage: none } }],
  // Not a house: a flat-roofed stucco drive-in shop with a white canopy on dark posts at its Polk Street end.
  [378208713, { street: 'Polk Street', camera: [60.22, 1348.13], views: [1103, 1101], from: 'house', kind: 'commercial', storeys: 1,
    parts: [{ c: [107.99, 1322.94], w: 7.5, d: 15, angle: 2.532, datum: 239.79, eave: 3.5, ridge: 3.5, type: 'flat', ridgeDir: .961 },
      { c: [118.86, 1329.62], w: 9, d: 10.5, angle: 2.532, datum: 239.79, eave: 2.9, ridge: 3.1, type: 'flat', ridgeDir: .961,
        open: { postWidth: .16, colour: '#3b3b3a' } }],
    extra: { height: 3.5, ridge: 3.5 }, style: { form: 'commercial', wall: 'stucco', wallColour: '#c9c0ac', roof: 'flat', roofMaterial: 'membrane',
      roofColour: '#d9d9d3', trim: '#dedbd0', garage: none, porch: 'none', shutters: null, chimney: 'none' } }],
  // Salmon double garage with two wide white doors facing Locust.
  [937772650, { street: 'Locust Street', camera: [241.06, 1318.91], views: [2197, 2196, 2211], from: 'house', kind: 'garage', extra: { front: 4.7 },
    style: { wall: 'siding', wallColour: '#cf9c85', roofColour: '#a5805f', trim: '#e9d9cc', garage: { type: 'detached', doors: 2, colour: '#f3f3ef' },
      porch: 'none', shutters: null, chimney: 'none' } }],
  // Pale blue-green cottage, grey-brown roof, tan masonry chimney, corner porch with steps.
  [1014482963, { street: 'Cooper Street', camera: [-297.21, 1460.63], views: [393], storeys: 1, style: { form: 'bungalow', wall: 'siding', wallColour: '#bcd3cf',
    roofColour: '#9c948b', trim: '#f3f2ed', porch: 'recessed', porchPosts: '#f3f2ed', chimney: 'stone', chimneySide: 'left', shutters: null, garage: none } }],
  // Red-brown brick ranch, brown gable roof, chimney at the far end.
  [424305496, { street: 'Cooper Street', camera: [-297.21, 1460.63], views: [391, 395], storeys: 1, style: { form: 'ranch', wall: 'brick', wallColour: '#a56a52',
    roofColour: '#8a5a4e', trim: '#d9d3c8', chimney: 'brick', chimneySide: 'left', shutters: null, garage: none } }],
  // White cross-gable, light grey roof, brick chimney, white-roofed side porch.
  [509026972, { street: 'Cooper Street', camera: [-297.21, 1460.63], views: [391, 395], style: { wall: 'siding', wallColour: '#efefea', roof: 'gable',
    roofColour: '#9d9d98', trim: '#f3f2ed', frontGable: true, chimney: 'brick', porch: 'portico', porchPosts: '#f3f2ed', shutters: null, garage: none } }],
  // Light blue-grey siding, tan-grey gable roof.
  [986899287, { street: 'Walnut Street', camera: [-48.18, 1421.31], views: [144], storeys: 1, style: { wall: 'siding', wallColour: '#b9c4cd',
    roofColour: '#a89f90', trim: '#f1f1ec', shutters: null, chimney: 'none', garage: none } }],
  // Only the reddish-brown roof clears the hedge.
  [950503349, { street: 'Walnut Street', camera: [-48.18, 1421.31], views: [144], style: { roofColour: '#7d6264' } }],
  // Low white board shed with a pale roof, overgrown.
  [96175805, { street: 'Locust Street', camera: [241.7, 1427.41], views: [2188, 146], from: 'house', kind: 'shed', style: { wall: 'wood', wallColour: '#dfdfda',
    roofColour: '#b3b1aa', trim: '#e6e6e0', windows: 'small', garage: none, porch: 'none', shutters: null, chimney: 'none' } }],
  // Brown-grey hip roof above a fence.
  [751525549, { street: 'Locust Street', camera: [241.7, 1427.41], views: [146], style: { roof: 'hip', roofColour: '#9a8577' } }],
  // White two-storey, dark grey hip roof, bay.
  [411253611, { street: 'Dickinson Street', camera: [-408.23, 1480.18], views: [59], storeys: 2, style: { form: 'two-storey', wall: 'siding', wallColour: '#eeeeea',
    roof: 'hip', roofColour: '#5f6265', trim: '#f3f2ed', bay: 'left', shutters: null, garage: none } }],
  // Low white siding, grey-green roof with open rafter tails.
  [521071987, { street: 'Dickinson Street', camera: [-408.23, 1480.18], views: [59], storeys: 1, style: { wall: 'siding', wallColour: '#ecece6',
    roofColour: '#8d9890', trim: '#f1f1ec', shutters: null, garage: none } }],
  // White foursquare, grey hip roof with a hipped dormer, dark shutters, hip-roofed porch with a white rail.
  [632527495, { street: 'Calhoun Street', camera: [-252.42, 1550.34], views: [221, 392], storeys: 2, style: { form: 'two-storey', wall: 'siding', wallColour: '#efefea',
    roof: 'hip', roofColour: '#8b8d90', trim: '#f3f2ed', dormers: { count: 1, style: 'hip' }, shutters: '#2c342f', porch: 'full', porchPosts: '#f3f2ed', garage: none } }],
  // Grey-tan siding, low front gable, white window trim.
  [568754222, { street: 'Calhoun Street', camera: [-252.42, 1550.34], views: [221, 220], storeys: 1, style: { wall: 'siding', wallColour: '#a5a195',
    roofColour: '#8b8983', trim: '#efeee8', frontGable: true, shutters: null, garage: none } }],
  // White siding, grey roof, black shutters, small porch on a white post.
  [89747917, { street: 'Calhoun Street', camera: [-252.42, 1550.34], views: [219], storeys: 1, style: { wall: 'siding', wallColour: '#eeeeea',
    roofColour: '#8e8c88', trim: '#f3f2ed', shutters: '#2b2c2f', porch: 'portico', porchPosts: '#f3f2ed', garage: none } }],
  // White painted brick garage, peeling, with a tan door and a grey hip roof.
  [1005603237, { street: 'Calhoun Street', camera: [48.74, 1557.41], views: [1116], style: { wall: 'brick', wallColour: '#dddbd3', roof: 'hip',
    roofColour: '#8b8d8e', trim: '#efeee8', garage: { type: 'detached', doors: 1, colour: '#c5b08e' }, porch: 'none', shutters: '#3a3d40', chimney: 'none' } }],
  // White ranch, grey roof, black shutters, gabled garage wing at the right.
  [1505737, { street: 'Jackson Street', camera: [-640.49, 1747.49], views: [50], storeys: 1, style: { form: 'ranch', wall: 'siding', wallColour: '#efefea',
    roofColour: '#7d8288', trim: '#f3f2ed', shutters: '#2b2c2f', garage: { type: 'attached', doors: 1, wide: true, side: 'right', faces: 'street', colour: '#f1f1ec' } } }],
  // White lap siding with a masonry porch and steps.
  [923852312, { street: 'Jackson Street', camera: [-50.83, 1739.61], views: [1131], style: { wall: 'siding', wallColour: '#e9eae6', trim: '#f1f1ec',
    porch: 'stoop', shutters: null, garage: none } }],
];

const gone = [
  // Open lawn 22 m from the camera, July 2023.
  [643818372, { views: [1098, 1097], seen: 'lawn', at: [27.7, 1307.9] }],
  // Lawn with a parked trailer, June 2026.
  [311094684, { views: [1117], seen: 'lawn', at: [62.3, 1529.3] }],
  // Lawn with trees behind, May 2026.
  [253592445, { views: [220, 221], seen: 'lawn', at: [-274.1, 1570.7] }],
  // Open lawn beside the greenhouse, June 2026.
  [959, { views: [1079], seen: 'lawn', at: [5, 1221.2] }],
];

// Scan returns that are not trees: the June 2026 Cherry Street views (1125-1127) show the police station, its flagpoles
// and a utility pole there, and bare lawn between.
const NOT_TREES = [[22.5, 1670.5, 16.64, 6, 0], [42.5, 1693.5, 11.63, 2, 0], [34.5, 1695.5, 7.22, 3, 0], [43.5, 1671.5, 11.37, 2, 0],
  [36.5, 1658.5, 6.33, 2.5, 0], [36.5, 1663.5, 6.36, 2.5, 0], [41.5, 1654.5, 11.7, 2, 0], [43.5, 1728.5, 11.54, 2, 0]];
// The big tree at Walnut and Jackson is a broadleaf north of the corner house (1131, 1134), not a spruce on its bay window.
const CORNER_SPRUCE = [-57.5, 1756.5, 18.23, 5, 1], CORNER_TREE = [-60.45, 1753.3, 18.2, 5, 0];

const pass = photoPass({ name: 'Midnorth homes (round four)', homes, light, gone });

export const dec21bMidnorthPass = {
  ...pass,
  finish(course) {
    pass.finish(course);
    if (!course?.buildings?.some(b => b.id === 63100898 && b.kind === 'civic')) return;
    const have = course.photoTreeExclusions ?? [], seen = new Set(have.map(String));
    const add = [...NOT_TREES, CORNER_SPRUCE].filter(row => !seen.has(String(row)));
    if (!add.length) return;
    course.photoTreeExclusions = [...have, ...add];
    course.photoTrees = [...(course.photoTrees ?? []), CORNER_TREE];
  },
};
