// 10th Street, Easton to Oak, with cross views from Maple and Oak (Desktop
// 2358-2408). Geometry is original and fitted only to measured footprints and
// roof parts; the photos guide opening positions, porches, cladding and yards.
// u is measured from the viewer's left while facing each named face. Several
// mapped "front" faces do not face 10th Street; the visible street face is
// called out per home and the stored front bearing is left untouched.
import { frontage as tenthKit, applyStreetFit as applyTenthFit } from './neighborhood-photo-fits.js';
import { sections, lights } from './photo-kit.js';
const { white, sash, picture, door, lamp, drain, garage, porch, cladding, bed, bush, row, siding, brick } = tenthKit;

const concrete = '#b9b4a8';
const shrub = '#3f5a2c';
const hedge = '#3a5629';
const black = '#2b2e33';
const maroon = '#6e2a34';
const gold = '#e2bb5c';
const rose = '#c4607a';
const walk = (path, width = 1.0) => ({ path, material: 'concrete', widths: path.map(() => width) });
const drive = (path, width) => ({ material: 'concrete', path, widths: path.map(() => width) });
const on = (face, list) => list.map((f) => ({ ...f, face }));
const vent = (face, u, y, w = 0.5, h = 0.42) => ({ kind: 'gable-vent', face, u, y, w, h, colour: white });
const chimney = (pos, datum, height, colour = '#8a4434') => ({
  kind: 'chimney', pos, datum, height, w: 0.75, d: 0.6, material: 'brick', colour, capColour: '#6d6a66',
});
const fence = (a, b, colour, height) => ({ kind: 'board-fence', path: [a, b], colour, height });

const homes = new Map([
  // Red brick two storey on Easton (2408, 2358). West front, three bays: low
  // basement-lit window left, entry with white stoop and rails centre-right,
  // stacked windows over it. Rock-faced stone foundation, slate-grey roof.
  [
    622250311,
    {
      camera: [592.33, 1088.23],
      views: [2408, 2358],
      street: 'Easton Street',
      style: { ...brick('#9b4434', '#4f5c60', white), storeys: 2, roofMaterial: 'shingle' },
      fit: { foundation: { height: 0.62, material: 'stone', colour: '#b8ab94' }, parts: sections(3.1332, 244.41, [623.06, 1084.65, 10.9, 14.3, 6.7, 11.2, 'hip', 'd'], [624.66, 1078.34, 2.3, 9, 3.4, 4.3, 'shed', 'd', { eaves: [3.4, 4.3] }]) },
      add: [
        sash(0.3, 0.95, null, 0.95, 1.6),
        door(0.6, white, 0.6),
        lamp(0.66),
        sash(0.82, 1.05, null, 0.95, 1.7),
        ...[0.3, 0.6, 0.82].map((u) => sash(u, 1, null, 4.2, 1.6)), cladding(.17, .97, 'wood', '#dcd6c4', 6.7, 6.25),
        ...[.12, .4, .75].flatMap(u => [sash(u, 1, null, .95, 1.6, 'right'), sash(u, 1, null, 4.2, 1.6, 'right')]), sash(.8, 1, null, 4.2, 1.6, 'left'),
        { ...sash(0.3, 0.8, null, 0.02, 0.4), panes: [2, 1] },
        porch(0.52, 0.68, 1.4, 'none', 0, { colour: white, deckColour: concrete, railing: true, stepRailColour: white }),
        drain(0.015),
        drain(0.985),
      ],
      entryWalk: walk([[612.6, 1084.7], [607.5, 1084.7], [603.2, 1084.7]]),
      planting: [bush(0.08, 0.9, 0.8, shrub, 0.9)],
      outline: [[630.15, 1077.55], [629.15, 1077.35], [620.15, 1077.23], [620.17, 1079.53], [616.06, 1079.36], [615.85, 1089.77], [629.85, 1090.05]],
    },
  ],
  // Pale sided ranch west of the white ranch (2360, 2363). South front with
  // the west half set back: paired window, entry in the inner corner, then
  // the projecting east half. Drive with parked vehicles on the west side.
  [
    621287347,
    {
      camera: [682.44, 1117.16],
      views: [2360, 2363, 2358],
      street: '10th Street',
      style: { ...siding('#dfe1dc', '#6b6f66'), roofMaterial: 'shingle' },
      fit: { foundation: { height: 0.35, material: 'concrete', colour: '#b7b2a6' } },
      add: [
        { ...sash(0.16, 1.45, null, 0.9, 1.15), panes: [2, 2] },
        door(0.4, white, 0.55),
        lamp(0.315),
        porch(0.31, 0.489, 1.0, 'none', 0, { colour: white, deckColour: concrete, railing: false }),
        sash(0.76, 1.05, null, 0.9, 1.15),
        drain(0.01),
        drain(0.99),
        ...on('right', [door(0.2, white, 0.5), sash(0.55, 0.9, null, 0.95, 1.1), drain(0.01)]),
      ],
      driveway: drive([[651.5, 1114], [651.5, 1102], [651.5, 1094]], 3.2),
      planting: [bush(0.62, 0.8, 0.6, shrub, 0.8), bed(0.88, 1.6, 0.7, 3, rose)],
    },
  ],
  // White ranch with black shutters (2360, 2363). Mapped front is east; the
  // 10th Street face is 'left': small window, shuttered window, broad picture
  // window, entry stoop with black rail, lamp, then a single garage door.
  [
    1050281613,
    {
      camera: [682.44, 1117.16],
      views: [2360, 2363],
      street: '10th Street',
      style: { ...siding('#eceae2', '#707b7d'), shutters: black, roofMaterial: 'shingle' },
      fit: { foundation: { height: 0.3, material: 'concrete', colour: '#b7b2a6' } },
      add: on('left', [
        sash(0.11, 0.8, black, 0.95, 1.05),
        sash(0.205, 0.95, black, 0.76, 1.2),
        { ...picture(0.5, 3.0, 0.65, 1.3), shutters: black },
        door(0.71, white, 0.6),
        lamp(0.75),
        porch(0.66, 0.77, 1.2, 'none', 0, { colour: white, deckColour: concrete, railing: false, stepRailColour: '#2e2e31' }),
        garage(0.9, 2.7, white),
        drain(0.01),
        drain(0.99),
      ]),
      driveway: drive([[684.9, 1113.6], [684.9, 1104.5], [684.9, 1098.6]], 3.2),
      planting: [
        ...on('left', row([0.3, 0.38, 0.46, 0.54, 0.62], 1.0, 0.9, hedge, 0.9)),
        { ...bush(0.03, 1.6, 1.4, shrub, 1.1), face: 'left' },
      ],
    },
  ],
  // Grey sided ranch across 10th (2359), north front. From the east: single
  // garage, shuttered window, glazed storm door, two shuttered windows; a
  // short walk joins the drive. Low shrub by the entry.
  [
    239022237,
    {
      camera: [655.53, 1117.67],
      views: [2359],
      street: '10th Street',
      style: { ...siding('#c9c9c3', '#8f9493'), shutters: black, roofMaterial: 'shingle' },
      fit: { foundation: { height: 0.25, material: 'concrete', colour: '#b7b2a6' } },
      add: [
        garage(0.115, 2.6, white),
        sash(0.37, 0.9, black, 0.95, 1.1),
        door(0.45, white, 0.6),
        lamp(0.415),
        sash(0.65, 0.9, black, 0.95, 1.1),
        sash(0.8, 0.9, black, 0.95, 1.1),
        drain(0.015),
        drain(0.985),
      ],
      driveway: drive([[665.2, 1121.1], [665.2, 1127], [665.2, 1132.7]], 3.0),
      entryWalk: walk([[659.5, 1132.9], [661.5, 1132.0], [663.6, 1132.0]], 0.9),
      planting: [...row([0.48, 0.53], 0.9, 0.5, shrub, 0.7)],
    },
  ],
  // Corner cottage at Maple (2362, 2390). Mapped front is west (Maple side,
  // three maroon-shuttered windows); the 'right' face is 10th Street with the
  // full porch: white posts, rails, lattice skirt and steps east of the door.
  // Painted block foundation, brick chimney near the ridge.
  [
    793258512,
    {
      camera: [705.24, 1116.73],
      views: [2362, 2390],
      street: '10th Street',
      style: { ...siding('#c4c6c4', '#8c877b'), shutters: maroon, roofMaterial: 'shingle' },
      fit: { floor: 243.61, foundation: { height: 0.82, material: 'block', colour: '#e6e4dc' }, parts: sections(3.1362, 243.61, [717.81, 1097.25, 8.9, 9.8, 3.6, 5.8, 'hip'], [717.78, 1092.5, 9.4, 9.8, 3.55, 5.25, 'hip']), roofOutline: [[722.66, 1087.78], [722.73, 1101.68], [712.93, 1101.73], [712.86, 1087.83]] },
      add: [sash(.22, .8, maroon, .9, 1.25), sash(.57, .8, maroon, .9, 1.75), sash(.83, .8, maroon, .9, 1.75), drain(.99), ...lights('left', [.25, .85], .8, 1.1, 1), ...on('right', [sash(.12, .85, maroon, 1, 1.4), door(.42, white, .6), sash(.74, .85, maroon, 1, 1.4), porch(0, 1, 2.2, 'gable', 4, { roofRise: .6, colour: white, concreteColour: '#cfcbc0', railing: true, skirt: 'lattice', stepRails: true, stepRailColour: white, stepAt: .65, postWidth: .18, postBase: { colour: '#e6e4dc', material: 'block', width: .5, height: 1.1, toGrade: true } })]), { kind: 'awning', roofColour: '#a9a59b', trim: '#ecece6', poly: [[728.36, 1088.45], [728.41, 1097.35], [722.11, 1097.38], [722.06, 1088.48]],
        plane: { origin: [725.23, 1092.91], elevation: 246.16, gradient: [-0.206, 0.001] }, supports: [[728.16, 1088.65], [728.18, 1092.95], [728.21, 1097.15]] }, chimney([719.8, 1094.5], 243.17, 6.4)],
      entryWalk: walk([[720.5, 1105.2], [720.6, 1108], [720.6, 1109.55]]),
      planting: [],
      outline: [[722.16, 1088.38], [722.23, 1101.08], [713.43, 1101.13], [713.36, 1088.43]],
    },
  ],
  // Two storey grey-beige fourplex (2365, 2366). South front: stacked
  // shuttered windows at each end, two deep recessed entries either side of
  // a blank centre bay. West gable with a tall lower opening.
  [
    966038661,
    {
      camera: [732.19, 1115.51],
      views: [2365, 2366, 2362],
      street: '10th Street',
      style: { ...siding('#c8c3b2', '#7d7464'), storeys: 2, shutters: black, roofMaterial: 'shingle' },
      fit: { foundation: { height: 0.25, material: 'concrete', colour: '#b7b2a6' } },
      add: [
        ...[0.18, 0.9].flatMap((u) => [sash(u, 0.9, black, 0.95, 1.2), sash(u, 0.9, black, 3.3, 1.1)]),
        cladding(0.34, 0.47, 'siding', '#a39b8a', 4.6),
        cladding(0.62, 0.78, 'siding', '#a39b8a', 4.6),
        door(0.405, white, 0.6),
        door(0.7, white, 0.6),
        lamp(0.44),
        lamp(0.75),
        drain(0.01),
        drain(0.99),
        ...on('left', [sash(0.46, 0.8, null, 0.35, 1.75), sash(0.87, 0.8, null, 0.95, 1.1), sash(0.87, 0.8, null, 3.3, 1.1)]),
      ],
      entryWalk: walk([[750.4,1109.3],[750.4,1105.4],[747.1,1102.4],[747.1,1100.52]]),
      planting: [],
    },
  ],
  // Blue-grey bungalow (2366, 2365, 2367). South front gable: ribbon of two
  // windows, glazed door, single window, raised deck with dark rails and
  // steps; set-back west wing; drive to a carport on the west.
  [
    1054420933,
    {
      camera: [761.57, 1115.28],
      views: [2366, 2365, 2367],
      street: '10th Street',
      style: { ...siding('#6b7d99', '#7a7f78'), roofMaterial: 'shingle' },
      // Twin forward gables over the blue bungalow and its screened porch, 2366.
      fit: { floor: 244.38, parts: [
        { c:[769.4,1095.5], w:14.3, d:8.9, angle:3.124, eave:3.7, ridge:6.3, type:'gable', ridgeDir:3.124, datum:243.581 },
        { c:[762.6,1088.7], w:13.3, d:4.4, angle:3.124, eave:2.38, ridge:3.32, type:'gable', ridgeDir:3.124, datum:243.581 }
      ], foundation: { height: 0.79, material: 'block', colour: '#a9a8a2' } },
      add: [
        // The west bay is open in 2366. Keep the recess behind the surveyed wall.
        { ...garage(.163, 3.72, '#55544f'), h:2.1, wallAt:[762.62,1095.31], openDepth:3.7 },
        sash(0.53, 1.15, null, 0.95, 1.1),
        sash(0.63, 1.15, null, 0.95, 1.1),
        door(0.75, white, 0.6),
        sash(0.87, 0.9, null, 0.95, 1.1),
        porch(.39, .98, 1.76, 'gable', 3, { colour: white, deckColour: '#8a7f72', railing: true,
          screen:[.026,.49], stepAt:.65, stepRails:true, stepRailColour:'#4a3b31', skirt:'lattice', gableSiding:true, gableColour:'#6b7d99',
          roofRise:1.75, roofTieIn:2.65, eaveDrop:.48, postWidth:.14 }),
        vent('front', 0.665, 4.9, 0.45, 0.4),
        drain(0.335),
        drain(0.995),
      ],
      driveway: drive([[762.87, 1111.88], [762.78, 1105.5], [762.62, 1095.31]], 3.06),
      entryWalk: walk([[770.8, 1104.6], [770.6, 1109.1]]),
      planting: [bed(.535, 3.45, .91, 7, rose, 2.37), bush(.47,.83,.81,shrub,2.15),
        bush(.945, .73, .69, shrub, 2.12), bush(.61,.57,.72,'#64813e',2.33)],
    },
  ],
  // White corner bungalow at Oak (2368, 2367, 2366, 2371). Mapped front is
  // east; the 10th Street gable is 'left' with a full-width porch on dark
  // posts, green steps, gable peak vent and an exterior brick chimney west.
  [
    2308349,
    {
      camera: [792.5, 1115.01],
      views: [2368, 2367, 2366, 2371, 2376],
      street: '10th Street',
      style: { ...siding('#efeee8', '#8b8577'), roofMaterial: 'shingle' },
      fit: { foundation: { height: 0.5, material: 'block', colour: '#e3e1d9' } },
      add: [
        ...on('left', [
          sash(0.25, 0.9, null, 0.9, 1.3),
          door(0.45, white, 0.6),
          lamp(0.52),
          sash(0.78, 0.9, black, 0.9, 1.3),
          porch(0.05, 0.79, 2.2, 'shed', 3, { colour: '#ede9d8', deckColour: '#4d7a5a', skirtColour:'#dad9ce', railing: true, stepAt: 0.45, stepRailColour: '#2e2e31' }),
          drain(0.005),
          drain(0.995),
        ]),
        chimney([792.7, 1095.7], 244.22, 6.8),
      ],
      entryWalk: walk([[792.9, 1102.05], [793.3, 1106], [793.3, 1109]]),
      planting: on('left', [bush(0.28, 0.8, 1.1, '#3b5b2e', 2.6), bush(0.62, 1.0, 0.85, shrub, 2.6)]),
    },
  ],
  // Metal-roofed board and batten home on Oak (2374, 2370, 2376). West
  // front: window, two white garage doors with lite strips, window, covered
  // entry, window, then the gabled south wing. Pale lower wainscot, grey
  // privacy screen by the wing, broad concrete apron to Oak.
  [
    885717533,
    {
      camera: [807.14, 1087.45],
      views: [2374, 2370, 2376],
      street: 'Oak Street',
      style: { ...siding('#6f706b', '#c7cccd'), roofMaterial: 'metal', metalPanelWidth: 0.4 },
      fit: { foundation: { height: 0.15, material: 'concrete', colour: '#b7b2a6' } },
      add: [
        ...[[0.002, 0.671, 3.25], [0.675, 0.998, 2.85]].map(([a, b, top]) => ({ ...cladding(a, b, 'siding', '#6f706b', top, 1.0), vertical: true })),
        cladding(0, 1, 'stone', '#c9c6bc', 1.0),
        sash(0.085, 0.9, null, 1.0, 1.1),
        garage(0.21, 2.9, white),
        garage(0.35, 2.9, white),
        sash(0.46, 0.9, null, 1.0, 1.1),
        door(0.54, '#4a4c4e', 0.6),
        porch(0.5, 0.59, 1.6, 'shed', 2, { colour: '#3a3a3a', deckColour: concrete, railing: false }),
        sash(0.63, 0.9, null, 1.0, 1.1),
        sash(0.84, 1.0, null, 1.0, 1.1),
        drain(0.66),
        drain(0.995),
        fence([822.0, 1088.3], [818.6, 1088.3], '#5d6262', 1.9),
      ],
      driveway: drive([[811.9, 1080], [815.5, 1080], [821.6, 1080]], 8),
      planting: [],
    },
  ],
  // White sided house east of Oak (2656, 2370, 2374): a steep gable along 10th Street behind a railed porch on dark posts
  // with wood steps, day lilies at the steps, and a low wing with the garage door to the west. The mapped outline
  // covers the porch; the walls stand 1.9 m behind it.
  [
    982065957,
    {
      camera: [836.49, 1115.42],
      views: [2656, 2370, 2374],
      street: '10th Street',
      outline: [[835.73, 1094.67], [842.06, 1094.84], [841.92, 1100.5], [850.17, 1100.6], [850.55, 1086.71], [845.6, 1086.57],
        [845.51, 1089.68], [840.83, 1089.55], [840.89, 1087.49], [835.93, 1087.36]],
      style: { ...siding('#eeeeea', '#77797c'), roofMaterial: 'shingle' },
      fit: { foundation: { height: 0.6, material: 'stone', colour: '#6f6257' }, parts: sections(-1.5434, 243.95,
        [846.1, 1098.35, 8.25, 4.35, 3.45, 5.2], [846.55, 1093.3, 8.3, 7.6, 3.2, 5, 'gable', 'd'],
        [848.05, 1088.2, 4.95, 3.3, 3.2, 4.9, 'gable', 'd'], [838.95, 1091.1, 6.3, 7.4, 2.75, 3.05]) },
      add: [
        garage(0.163, 2.4, '#e6e5e0'),
        sash(0.383, 0.8, null, 1.45, 1.15),
        sash(0.545, 0.75, null, 0.75, 1.65),
        door(0.712, '#26282b', 0.6),
        sash(0.834, 0.75, null, 0.75, 1.65),
        porch(0.5, 0.985, 2.3, 'shed', 3, { hipped: true, roofRise: 0.75, eave: 2.75, datum: 243.95, colour: white, postColour: '#4d3c31', railing: true,
          deckColour: '#75604f', skirtColour: '#6b5747', stepAt: 0.72, stepWidth: 1.6, stepRailColour: '#6b5747', roofColour: '#77797c' }),
        ...on('left', [sash(0.779, 0.55, null, 0.95, 1.55), vent('left', 0.78, 4.2, 0.4, 0.35)]),
        drain(0.985),
      ],
      driveway: drive([[838.3, 1113], [838.3, 1104], [838.3, 1095.2]], 4.4),
      entryWalk: walk([[848.0, 1105.4], [848.0, 1108.5], [848.0, 1111.5]]),
      planting: [bed(0.6, 2.4, 0.9, 5, '#d98a35', 2.9), bed(0.93, 1.8, 0.9, 4, '#d98a35', 2.9)],
    },
  ],
  // White gabled cottage at 10th and Oak (2369, 2372). West front onto Oak
  // with a small gabled entry porch, steps and foundation shrubs.
  [
    595809687,
    {
      camera: [808.38, 1118.61],
      views: [2369, 2372],
      street: 'Oak Street',
      style: { ...siding('#e6e4dc', '#829395'), roofMaterial: 'shingle' },
      fit: { foundation: { height: 0.45, material: 'block', colour: '#b7b2a6' }, parts: sections(3.1292, 244.25, [831.15, 1141.62, 8.9, 8.7, 3.6, 6.3]), roofOutline: [[835.45, 1137.12], [835.56, 1146.02], [826.81, 1146.13], [826.7, 1137.23]] },
      add: [door(.17, white, 0.6), sash(.5, .85, null, .95, 1.25), sash(.8, .85, null, .95, 1.25),
        porch(0, .34, 1.75, 'gable', 2, { colour: white, deckColour: concrete, railing: false, roofRise: 1 }),
        { ...sash(.5, .7, null, 4.15, 1.0, 'left'), gable: true }, sash(.25, .85, null, .95, 1.25, 'left'), sash(.72, .85, null, .95, 1.25, 'left')],
      entryWalk: walk([[812.4,1143.2], [820.5,1142.7], [824.4,1142.7]]),
      planting: [...row([0.3, 0.9], 0.9, 0.8, shrub, 0.9)],
      outline: [[835.16, 1146.32], [826.86, 1146.03], [826.75, 1136.98], [835.45, 1137.27]],
    },
  ],
]);

export const tenthPhotoIds = [...homes.keys()];

export function tenthPhotoFit(b) {
  const spec = homes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit?.streetReference || !b.poly?.length || b.style?.source === 'seen') return b;
  const { camera, views, street, ...survey } = spec;
  return applyTenthFit(b, { ...survey, streetReference: { camera, views, street } });
}
