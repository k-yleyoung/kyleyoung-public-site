// 11th from Elm to the next corner, Desktop 2329–2336. Reuse the surveyed
// roof planes, patios, entrance coordinates and drives. Apertures and planted
// borders are estimated from the public facing views.
import { frontage, applyStreetFit } from './neighborhood-photo-fits.js';
const { white, coal, sash, picture, door, lamp, drain, garage, porch, bed, bush, row, siding, brick } = frontage;
const steel = '#4c4941',
  slate = '#756e64',
  cedar = '#806856';
const windowRow = (face, us, w, y, h = 1.16) => us.map((u) => sash(u, w, null, y, h, face));
const lowPlants = (us) => row(us, 1.29, 0.56, '#536a33', 0.88);
const entryRails = { stepRails: true, stepRailColour: steel };
const steps = (u0, u1, depth, fields) => porch(u0, u1, depth, 'none', 0, { ...entryRails, ...fields });
const homes = new Map([
  // Low white house, left hand garage and shallow deck with a broad, open
  // rail. Its separate approach runs down the east side of the lot.
  [
    838,
    [
      [377.12, 1003.94],
      [2333, 2332, 2331],
      {
        style: siding('#e0e1df', '#847e73'),
        fit: { floor: 240.86, foundation: { height: 0.9, colour: '#aaa69f', material: 'concrete' } },
        amend: (f) =>
          f.kind === 'porch'
            ? {
                u0: 0.363,
                u1: 0.815,
                depth: 2.34,
                railing: [0.308, 1],
                ...entryRails,
                stepRailColour: cedar,
                colour: '#b1a28c',
                balusterColour: '#c3b499',
                deckColour: '#96846c',
                skirtColour: '#e8e3d9',
              }
            : null,
        add: [
          garage(0.138, 3.89, white),
          door(0.435, white, 0.87),
          lamp(0.483),
          picture(0.603, 2.48, 0.773, 1.29),
          sash(0.855, 1.04, coal, 0.884, 1.236),
          drain(0.278),
          drain(0.978),
          ...windowRow('right', [0.19, 0.61], 0.86, 1.09),
          {
            kind: 'awning',
            poly: [
              [400.61, 1034.78],
              [404.81, 1034.68],
              [404.74, 1029.14],
              [400.58, 1029.22],
            ],
            plane: { origin: [402.65, 1034.71], elevation: 242.78, gradient: [0, 0.051] },
            trim: '#b5ada1',
            roofColour: '#d2cbbd',
          },
        ],
        planting: [bush(0.324, 0.741, 0.58, '#415726', 1.012), bed(0.846, 1.61, 0.74, 5, '#b6648d', 0.645)],
      },
    ],
  ],
  // White Cape with shed dormers, dark shutters and a side-loaded double
  // garage below the paired gable windows visible behind the smaller house.
  [
    839,
    [
      [406.48, 1004.53],
      [2331, 2329, 2332, 2333],
      {
        style: siding('#e6e4d9', '#aaa49a'),
        fit: { floor: 241.176, foundation: { height: 0.57, material: 'brick', colour: '#9a715e' } },
        amend: (f) => (f.kind === 'dormer' ? { colour: '#e7e2d6', roofColour: '#837869', projectingCasing: true } : null),
        add: [
          sash(0.237, 1.385, '#404a3e', 0.906, 1.455),
          door(0.498, white, 0.888),
          lamp(0.548),
          picture(0.675, 3.18, 0.662, 1.794),
          sash(0.88, 1.667, coal, 0.85, 1.428),
          steps(0.431, 0.568, 1.295, { colour: steel, deckColour: '#a17761', skirtColour: '#965c45', railing: true }),
          drain(0.016),
          drain(0.986),
          { ...garage(0.528, 5.28, white, 'right'), sill: 240.628 },
          { ...sash(0.525, 1.56, steel, 3.701, 1.256, 'right'), gable: true },
          ...windowRow('left', [0.152, 0.674], 0.97, 1.096),
          {
            kind: 'chimney',
            pos: [425.71, 1036.19],
            datum: 240.713,
            height: 7.89,
            w: 0.84,
            d: 0.61,
            material: 'brick',
            colour: '#b7aa94',
            capColour: '#78796f',
          },
        ],
        driveway: {
          material: 'concrete',
          path: [
            [409.05, 1012.55],
            [409.15, 1017.26],
            [409.42, 1027.71],
            [412.29, 1034.96],
            [416.422, 1034.98],
          ],
          widths: [4.45, 3.59, 3.56, 5.56, 5.52],
        },
        entryWalk: {
          material: 'concrete',
          path: [
            [426.28, 1012.12],
            [426.55, 1020.88],
            [426.55, 1028.841],
          ],
          widths: [1.07, 1.01, 1.02],
        },
        planting: [bed(0.412, 1.6, 0.816, 6, '#b84558', 0.663), bush(0.578, 0.706, 0.763, '#405732', 0.559)],
      },
    ],
  ],
  // Low dark brick, a recessed carport and two clipped hedges broken at
  // the entrance. The roof survey already includes its projecting cover.
  [
    837,
    [
      [436.65, 1004.02],
      [2330, 2336, 2329],
      {
        style: brick('#9b603e', '#978776', '#e8dcc6'),
        fit: { floor: 241.199 },
        add: [
          { ...garage(0.1, 4.12, '#af9b81'), wallAt: [465.85, 1024.956], openDepth: 4.16, soffitDepth: 0.59, sill: 241.07 },
          sash(0.291, 1.177, coal, 0.812, 1.095),
          picture(0.436, 2.241, 0.646, 1.36),
          door(0.596, '#564129', 0.24),
          lamp(0.548),
          picture(0.732, 1.74, 0.784, 1.29),
          picture(0.91, 1.746, 0.769, 1.282),
          ...windowRow('right', [0.381, 0.587, 0.731], 1.24, 0.839),
          drain(0.204),
          drain(0.702),
          drain(0.987),
          {
            kind: 'chimney',
            pos: [458.59, 1033.08],
            datum: 240.973,
            height: 5.068,
            w: 1.13,
            d: 0.83,
            material: 'brick',
            colour: '#854732',
            capColour: '#b4a596',
          },
          {
            kind: 'site-wall',
            nearOnly: true,
            material: 'brick',
            height: 0.46,
            colour: '#a26a51',
            poly: [
              [467.82, 1016.26],
              [468.09, 1016.29],
              [468.33, 1024.59],
              [468.06, 1024.65],
            ],
          },
        ],
        planting: lowPlants([
          0.254, 0.303, 0.352, 0.401, 0.45, 0.499, 0.548, 0.655, 0.704, 0.753, 0.802, 0.851, 0.9, 0.949,
        ]),
        entryWalk: {
          material: 'concrete',
          path: [
            [453.63, 1011.69],
            [453.54, 1020.51],
            [453.54, 1029.4],
          ],
          widths: [1.24, 1.17, 1.16],
        },
      },
    ],
  ],
  [
    829,
    [
      [488.6, 1007.67],
      [2335],
      {
        style: siding('#b1a995', '#aa9f8c'),
        fit: { floor: 244.16, foundation: { height: 0.64, material: 'block', colour: '#aaa498' } },
        amend: (f) =>
          f.kind === 'porch'
            ? {
                u0: 0.424,
                u1: 0.673,
                depth: 1.26,
                railing: true,
                colour: coal,
                balusterColour: coal,
                deckColour: cedar,
                ...entryRails,
              }
            : null,
        add: [
          { ...sash(0.301, 2.395, coal, 0.788, 1.465), layout: 'triple-vertical' },
          door(0.546, white, 0.714),
          lamp(0.494),
          sash(0.681, 1.071, coal, 0.831, 1.266),
          sash(0.893, 1.085, coal, 0.836, 1.257),
          drain(0.201),
          drain(0.984),
          ...windowRow('right', [0.21, 0.742], 0.974, 0.879),
        ],
        planting: [
          bush(0.024, 1.04, 0.682),
          bush(0.402, 0.671, 0.615),
          bed(0.657, 1.21, 0.603, 6, '#cd5b4d', 1.699),
          bush(0.896, 0.747, 0.639),
        ],
      },
    ],
  ],
  [
    806,
    [
      [488.6, 1007.67],
      [2334],
      {
        style: siding('#dddfd8', '#978772'),
        fit: { floor: 243.505, foundation: { height: 0.68, material: 'block', colour: '#b7b5ad' } },
        add: [
          ...windowRow('front', [0.249, 0.711], 1.054, 0.758, 1.41),
          ...windowRow('left', [0.137, 0.343, 0.557, 0.777], 1.021, 0.77, 1.33),
          door(0.25, white, 0.575, 'right'),
          lamp(0.352, 'right'),
          sash(0.497, 0.91, null, 0.764, 1.334, 'right'),
          drain(0.024),
          drain(0.974),
        ],
        planting: [bush(0.031, 1.566, 1.211, '#546943', 1.415), bush(0.152, 1.3, 0.68)],
      },
    ],
  ],
]);

export function eleventhStreetFit(b) {
  const row = homes.get(b.id);
  if (!row || b.kind !== 'house' || b.fit?.streetReference || !b.roofParts?.length || b.style?.source !== 'rule') return b;
  const [camera, views, spec] = row;
  return applyStreetFit(b, { ...spec, streetReference: { camera, views, street: '11th Street' } });
}
