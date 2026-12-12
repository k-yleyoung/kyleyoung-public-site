// Street views on north Locust and Elm around 11th Street.
// The entrance anchor and collision polygon belong to the original map.
// Side elevations and planting are estimated from more than one angle.
import { frontage, applyStreetFit } from './neighborhood-photo-fits.js';

const { sash, door, porch, picture, lamp, drain, siding, brick, row, bush, bed, white } = frontage;
const references = new Map();
function at(id, camera, views, details) {
  references.set(id, { streetReference: { street: 'Locust Street', camera, views }, ...details });
}

at(811, [239.42, 990.59], [2257, 2259], {
  style: { ...siding('#d8c68e', '#928980', '#f5f0e3'), form: 'ranch', storeys: 1 },
  add: [
    sash(0.282, 1.14, null, 0.86, 1.13, 'right'),
    sash(0.718, 1.14, null, 0.86, 1.13, 'right'),
    drain(0.039, 'right'),
    drain(0.961, 'right'),
    sash(0.123, 1.13),
    sash(0.255, 0.84),
    door(0.334, '#956955'),
    lamp(0.392),
    sash(0.624, 1.28),
    sash(0.848, 1.48),
  ],
  planting: [bush(0.106, 1.12, 0.83, '#53613b'), bush(0.891, 1.37, 0.75, '#3f522e')],
});
at(826, [239.88, 1020.79], [2259, 2260, 2262, 2263], {
  style: { ...brick('#af8064', '#85817f', '#5c493d'), form: 'duplex', storeys: 1 },
  // Twin shallow recesses sit between projecting brick wings. The second
  // entry is behind the south corner, partly screened from the road.
  keep: (f) => f.kind !== 'window',
  amend: (f) =>
    f.kind === 'garage-door'
      ? { colour: '#817060' }
      : f.kind === 'door'
        ? { colour: '#573f31', glazedPanel: { sill: 0.46, tint: 0.32 } }
        : null,
  add: [
    door(0.294, '#533e32'),
    lamp(0.324),
    lamp(0.621),
    lamp(0.455),
    picture(0.076, 1.94, 0.7, 1.52),
    picture(0.202, 1.85, 0.7, 1.52),
    picture(0.762, 1.95, 0.7, 1.52),
    picture(0.899, 1.88, 0.7, 1.52),
    drain(0.013),
    drain(0.973),
    sash(0.234, 1.09, null, 0.82, 1.34, 'right'),
    sash(0.717, 1.06, null, 0.82, 1.34, 'right'),
  ],
  planting: [
    ...row([0.042, 0.121, 0.199], 1.64, 0.84, '#556937', 1.15),
    bush(0.256, 1.03, 1.06, '#496134', 1.21),
    bed(0.132, 5.8, 0.76, 6, '#cdb299', 1.96),
    bush(0.73, 1.4, 0.74, '#52612e'),
    bush(0.935, 1.78, 0.91, '#495e34'),
  ],
});
at(846, [239.79, 1051.58], [2260, 2265, 2267], {
  style: { ...brick('#a0795c', '#918c7e', '#564d3d'), form: 'duplex', storeys: 1 },
  amend: (f) =>
    f.kind === 'garage-door'
      ? { colour: '#786954' }
      : f.kind === 'porch'
        ? { postWidth: 0.112, postColour: '#504239', chairs: [{ at: 0.23, out: 0.86 }] }
        : null,
  add: [lamp(0.374), lamp(0.51), lamp(0.643), drain(0.023), drain(0.98)],
  planting: [
    ...row([0.039, 0.107, 0.163, 0.814, 0.88, 0.943], 1.97, 1.17, '#405132', 1.61),
    bush(0.301, 1.69, 0.81, '#687745', 1.94),
    bush(0.696, 2.25, 1.09, '#5b6c34', 1.87),
    bed(0.304, 3.11, 0.69, 6, '#af604b', 2.36),
    bed(0.858, 3.32, 0.62, 4, '#d5ac75', 2.36),
  ],
});
at(868, [239.79, 1051.58], [2264, 2269, 2276], {
  add: [
    sash(0.69, 1.15, null, 0.91, 1.38, 'right'),
    sash(0.29, 1.15, null, 0.91, 1.38, 'right'),
    { ...sash(0.529, 0.68, null, 3.93, 0.89, 'right'), gable: true },
    drain(0.977),
    lamp(0.495),
  ],
  planting: [bush(0.104, 1.92, 0.86, '#475939'), bush(0.966, 1.55, 0.66, '#5c6a34')],
});
// This cottage's official front faces the shared drive, so the street
// sees the long west wall and two narrow sashes under a second gable.
at(871, [239.84, 1081.9], [2268, 2277, 2278, 2282], {
  style: { ...siding('#efece1', '#a4af94', '#f1efe1'), form: 'bungalow', storeys: 1, roofMaterial: 'metal' },
  fit: { floor: 238.28, foundation: { height: 0.79, colour: '#aaa395', material: 'block' } },
  add: [
    sash(0.176, 1.32, null, 0.74, 1.32),
    door(0.379, '#6e664f'),
    lamp(0.454),
    sash(0.747, 1.16, null, 0.87, 1.22),
    porch(0.035, 0.476, 1.93, 'shed', 3, {
      colour: white,
      postWidth: 0.095,
      railing: true,
      stepRails: true,
      stepRailColour: '#b7b2a3',
    }),
    drain(0.951),
    sash(0.187, 0.83, null, 0.86, 1.16, 'left'),
    sash(0.393, 0.84, null, 0.86, 1.16, 'left'),
    picture(0.662, 1.87, 0.61, 1.57, 'left'),
    drain(0.046, 'left'),
  ],
  planting: [bush(0.088, 1.26, 0.81, '#607343', 2.41), { ...bed(0.658, 3.68, 0.89, 5, '#b06261'), face: 'left' }],
});
at(882, [239.98, 1106.59], [2269, 2276], {
  amend: (f) => (f.kind === 'window' && f.w > 1 ? { shutters: '#3e4141' } : null),
  add: [lamp(0.574), drain(0.041), drain(0.98)],
  planting: [bush(0.18, 2.28, 0.79), bush(0.411, 1.55, 0.84), bed(0.89, 2.65, 0.89, 4, '#dbbc8e')],
});
at(894, [240.8, 1137.35], [2275, 2279, 2282], {
  style: { ...siding('#969b9c', '#706963'), form: 'bungalow', storeys: 1 },
  amend: (f) =>
    f.kind === 'porch'
      ? {
          postBase: { material: 'brick', colour: '#91533b', height: 1.07, width: 0.48 },
          postWidth: 0.197,
          postColour: white,
          stepRails: true,
          railing: true,
          chairs: [{ at: 0.76, out: 1.18 }],
        }
      : null,
  add: [
    lamp(0.681),
    drain(0.03),
    drain(0.977),
    sash(0.394, 1.16, null, 0.86, 1.36, 'right'),
    sash(0.78, 0.97, null, 0.87, 1.32, 'right'),
  ],
  planting: [
    bush(0.168, 1.86, 0.91),
    bed(0.205, 2.47, 1.04, 6, '#be545a', 1.84),
    bed(0.853, 2.13, 0.74, 5, '#d28381', 2.49),
  ],
});

// Lidar peaks over the carriageway on Locust are limbs of the same
// roadside trees, not separate trunks. Match the source returns exactly.
const remove = [
  [239.5, 997.5, 18.33, 4],
  [239.5, 1001.5, 19.14, 5],
  [239.5, 1010.5, 18.89, 5],
  [234.5, 999.5, 17.6, 5],
  [234.5, 1006.5, 19.14, 6],
  [247.5, 1089.5, 19.61, 5],
  [247.5, 1104.5, 21.31, 5],
  [248.5, 1110.5, 21.41, 6],
  [248.5, 1128.5, 17.85, 7],
  [330.5, 957.5, 20.43, 5, 1],
];
// x, z, height, return radius, fitted radii, angle, clear stem, leaf colour.
// 2257–2263 show a row of shade trees, 2268–2282 a fork above the grass.
// 2302–2310 show a broad crown across the west drive by 11th and Elm.
const add = [
  [233.32, 996.93, 17.6, 5, 7.1, 6.72, 8, 3.5, '#526337'],
  [233.63, 1006.78, 19.14, 6, 7.93, 6.93, -12, 4.21, '#63773f'],
  [232.85, 1013.45, 13.7, 4.51, 5.7, 4.82, 14, 3.5, '#576738'],
  [249.72, 1089.42, 19.61, 5, 7.05, 6.24, 29, 3.3, '#546a37'],
  [249.42, 1105.51, 21.31, 5, 8.5, 7.51, 72, 4.3, '#505f30'],
  [250.05, 1128.45, 17.85, 7, 7.36, 6.59, 48, 3.3, '#61703e'],
  [330.11, 959.5, 20.43, 5, 8.7, 7.9, 4, 4.3, '#536c3d'],
  [324.28, 1014.88, 12.42, 4.8, 5.07, 4.61, 18, 2.94, '#526531'],
];
const profiles = [
  [331.5, 1016.5, 19.02, 6, 7.84, 7.04, 28, 3.61, '#596c3b'],
  [235.5, 1074.5, 19.39, 4, 5.93, 4.96, 35, 4.1, '#596d39'],
  [253.5, 1082.5, 16.5, 5.5, 6.72, 5.76, 56, 2.48, '#647338'],
  [231.5, 1096.5, 19.53, 5, 7.1, 6.7, 9, 3.67, '#536638'],
  [253.5, 1127.5, 17.2, 5, 7.54, 6.52, 62, 4.4, '#64773c'],
  [349.5, 1052.5, 20.32, 5, 8.5, 6.72, 28, 3.68, '#495e33'],
  [324.5, 1093.5, 19.99, 8, 9.86, 8.66, 25, 3.29, '#576e36'],
  [328.5, 1098.5, 19.99, 7, 9.5, 8.26, 18, 3.62, '#526439'],
  [326.5, 963.5, 21.43, 5, 8.94, 7.67, 54, 3.83, '#51693e'],
];
const lines = [
  [
    18568646,
    1167.7,
    [
      [235.33, 1015.8],
      [235.58, 1041.28, 'service loops'],
      [235.87, 1071.3],
      [236.37, 1104],
      [236.55, 1135.71],
      [236.66, 1163],
    ],
  ],
  [
    18569729,
    1234.3,
    [
      [344.58, 984.21],
      [344.3, 1017.6],
      [344.2, 1054.56, 'service loops'],
      [344.26, 1086.5],
      [344.39, 1119.22],
      [344.54, 1154.48],
    ],
  ],
];

export function withNorthLocust(course) {
  if (course.version !== 2 || course.origin?.e !== 452450 || course.origin.n !== 4406715) return course;
  let changed = false;
  const buildings = course.buildings.map((b) => {
    const survey = references.get(b.id);
    if (!survey || b.kind !== 'house' || b.fit?.streetReference) return b;
    const parts = b.fit?.partsFromRoof ? b.roofParts : b.fit?.parts;
    const spec =
      b.id === 871 && parts?.length === 3
        ? {
            ...survey,
            fit: {
              ...survey.fit,
              partsFromRoof: false,
              parts: parts.map((p, i) => (i === 0 ? { ...p, eave: 3.23, ridge: 5.68 } : p)),
            },
          }
        : survey;
    const revised = applyStreetFit(b, spec);
    if (revised !== b) changed = true;
    return revised;
  });
  if (!changed) return course;
  const roads = course.roads?.map((r) => {
    const run = lines.find(([id, z]) => r.id === id && r.pts?.[0][1] === z);
    return run && !r.utilityPoles ? { ...r, utilityPoles: run[2] } : r;
  });
  return {
    ...course,
    buildings,
    roads,
    photoTrees: [...(course.photoTrees ?? []), ...add.map(([x, z, h, r]) => [x, z, h, r, 0])],
    treeCrownProfiles: [...(course.treeCrownProfiles ?? []), ...add, ...profiles],
    photoTreeExclusions: [...(course.photoTreeExclusions ?? []), ...remove],
  };
}
