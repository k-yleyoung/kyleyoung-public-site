// Walnut, Irving to south of Springhill. The view IDs refer to the local
// Chillicothe Street References collection. Several views share a panorama.
// Store the primary camera with each fit, in the same metres as the footprint.
// Measurements along a wall run from the viewer's left to right. Entrances,
// street paths and roof measurements stay with the underlying map.
import { pair, porch as kitPorch, door, sash as kitSash, gableLight, lights, stack, lamp as kitLamp } from './photo-kit.js';
import { sections } from './photo-kit.js';

const irving = [-54.08, 970.09];
const north = [-49.38, 990.35];
const barnabas = [-49.24, 1020.00];
const middle = [-48.93, 1050.12];
const normal = [-48.29, 1080.53];
const hill = [-48.16, 1110.19];
const south = [-48.33, 1140.31];
const springhill = [-52.01, 1170.57];
const laundry = [-50.05, 1200.98];
const lower = [-49.84, 1231.36];
const white = '#e8e8df';
const black = '#292c2d';
const iron = '#474441';
const brick = '#874533';

const sash = (u, w, y, h, shutters, face = 'front', panes = [1, 2]) =>
  ({ kind: 'window', u, w, y, h, shutters, face, panes, style: 'double-hung' });
const bay = (u, w, y, h, face = 'front') => ({ kind: 'window', u, w, y, h, face, style: 'bay' });
const entry = (u, colour, sill = .45, face = 'front') =>
  ({ kind: 'door', u, w: .94, h: 2.03, face, colour, glazedPanel: { sill, tint: .34 } });
const spout = (u, face = 'front') => ({ kind: 'downspout', u, face });
const lamp = (u, face = 'front') => ({ kind: 'lantern', u, y: 1.77, face });
const porch = (u0, u1, depth, roof, columns, spec = {}) => ({
  kind: 'porch', u0, u1, depth, roof, columns, colour: white, postWidth: .134, ...spec,
});
const bed = (u, w, depth, clumps, bloom, out = depth * .5 + .08) =>
  ({ kind: 'flower-bed', u, w, depth, out, clumps, bloom });
const shrub = (u, w, h, colour, out = .8) => ({ kind: 'shrub', u, w, h, colour, out });
const cover = (x, z, depth, width, elevation, gradient, roofColour) => ({
  kind: 'awning', roofColour, trim: white,
  poly: [[x, z], [x + depth, z], [x + depth, z + width], [x, z + width]],
  plane: { origin: [x, z], elevation, gradient: [gradient, 0] },
  supports: [[x + depth - .17, z + .14], [x + depth - .17, z + width - .14]],
});
const stairs = (foot, landing, width) => ({ kind: 'site-stairs', foot, landing, width, handrail: iron });
const stormDoor = f => f.kind === 'door' ? { glazedPanel: { sill: .77, tint: .34 } } : {};

const homes = new Map([
  // June 2026. A taller north corner with dark shutter pairs and a small
  // cross-gable over the picture window. Garage pair below the tan house
  // across Irving, not on its long elevation.
  [789, { fit: { outlineWalls: false }, camera: irving, views: [1054, 1055],
    amend: f => f.kind === 'porch' && f.roofOnly ? { vent: .46 }
      : f.kind === 'window' ? { shutters: black } : stormDoor(f),
    add: [lamp(.70), spout(.018), spout(.983), sash(.27, .82, .83, 1.15, black, 'right'),
      sash(.27, .82, 3.21, 1.13, black, 'right'), sash(.72, .82, 3.21, 1.13, black, 'right')],
    planting: [bed(.385, 5.31, 1.18, 4, '#b94c5a'), shrub(.563, 1.04, .84, '#516735'),
      shrub(.768, 1.05, .92, '#456430'), shrub(.898, 1.58, .74, '#4c5b29')],
  }],
  [807, { camera: irving, views: [1056, 1081],
    style: { wallColour: '#d6c5a2', roofColour: '#9c8c7b', shutters: '#878f6b', form: 'ranch' },
    add: [entry(.168, white), lamp(.09), porch(.102, .234, .8, 'none', 0, { treadWidth: .98 }),
      ...[.428, .789].map(u => ({ kind: 'garage-door', u, w: 2.66, h: 1.99, colour: white, panels: [4, 4] })),
      ...[.37, .72].map(u => sash(u, .94, 1.83, 1.19, '#818f69')),
      ...[.106, .368, .678, .873].map(u => sash(u, 1.02, 1.8, 1.25, '#818f69', 'right')),
      { kind: 'cladding', face: 'right', y0: -.95, y1: 1.37, colour: '#d8d5cd', material: 'stucco' },
      spout(.978), spout(.968, 'right')],
  }],
  [809, { camera: north, views: [1055, 1057, 1058],
    style: { wallColour: '#d4d9d9', roofColour: '#b9b8ac', metalPanelWidth: .31 },
    amend: f => f.kind === 'window' && f.w > 2 ? { style: 'picture-group', shutters: black }
      : f.kind === 'garage-door' ? { panel: 'flush' } : stormDoor(f),
    add: [lamp(.627), spout(.78), spout(.025), porch(.518, .64, 1.04, 'none', 0)],
    planting: [bed(.35, 4.88, .67, 3, '#cf983b')], fit: { parts: sections(-3.126, 229.83, [-22.88, 987.01, 10.9, 8.8, 2.55, 4.35], [-23.78, 993.5, 2.7, 6.8, 2.4, 3.1], [-23.08, 996.51, 3.9, 8.7, 2.35, 3.35, 'gable', 'd']), partsFromRoof: false, roofOutline: [[-18.29, 981.53], [-18.56, 998.63], [-27.56, 998.49], [-27.29, 981.39]] }, outline: [[-27, 994.9], [-27.05, 998], [-19, 998.1], [-18.7, 982], [-26.8, 981.8]], driveway: { widths: [4.24, 3.7, 3.55, 3.2, 3.1], material: 'concrete', path: [[-42.687, 996.61], [-40.143, 996.378], [-37.08, 996.245], [-32.641, 996.3], [-27.1, 996.4]] },
  }],
  [820, { camera: barnabas, views: [1057, 1058, 1083],
    style: { wallColour: '#eeebdf', roofColour: '#938877' },
    amend: f => f.kind === 'porch' ? { depth: 1.21, eaveDrop: .92, roofRise: .44, concreteColour: '#a28771' }
      : f.kind === 'window' && f.w > 1.5 ? { panes: [2, 1] } : stormDoor(f),
    add: [spout(.987), spout(.013), lamp(.572), sash(.174, .88, .93, 1.35, null, 'right'),
      sash(.294, .9, .94, 1.34, null, 'left'), sash(.57, .61, 1.38, .86, null, 'left'),
      sash(.793, .92, .94, 1.34, null, 'left')],
    planting: [bed(.849, 2.77, .79, 3, '#dd667a')],
  }],
  // The two prior Barnabas fits (green metal roof and star on a red porch)
  // stay in barnabas-walnut.js. These houses sit across from them.
  [836, { camera: barnabas, views: [1059, 1062, 1083],
    style: { wallColour: '#deded9', roofColour: '#51565b' },
    amend: f => f.kind === 'porch' ? { u0: .562, u1: .85, depth: 1.64, railing: [.43, .99],
      deckColour: '#a78459', colour: '#ba9462', stepRailColour: '#9a724b' }
      : f.kind === 'window' && f.u < .5 ? { panes: [4, 3] } : stormDoor(f),
    add: [lamp(.70), spout(.016), sash(.739, .69, 1.14, .95, null, 'left')],
  }],
  [845, { camera: middle, views: [1062, 1063],
    style: { wallColour: '#99abb3', roofColour: '#60605f' },
    amend: f => f.kind === 'porch' ? { u0: .501, u1: .635, depth: 1.26, stepRailColour: '#918472' }
      : f.kind === 'window' && f.u > .5 ? { w: 1.23, shutters: null }
      : f.kind === 'garage-door' ? { panels: [4, 4] } : stormDoor(f),
    add: [lamp(.521), spout(.483), spout(.985), sash(.28, .96, .87, 1.25, null, 'left')],
    planting: [shrub(.105, 1.42, .36, '#647731')],
  }],
  [861, { camera: normal, views: [1063, 1064, 1065],
    style: { wallColour: '#e4e4db', roofColour: '#96978e' },
    amend: f => f.kind === 'porch' ? { railing: true, colour: '#705344', stepRailColour: '#715346' } : {},
    add: [lamp(.442), spout(.945), sash(.19, .81, 1.69, .62, null, 'right'),
      stairs([-38.64, 1077.88], [-35.27, 1077.82], 1.19)],
  }],

  // Both sides of Normal. The cottage has a green metal cross-gable over
  // the left sash. The ranch opposite has separate high strip windows.
  [873, { camera: hill, views: [1065, 1068],
    style: { wallColour: '#e5e5da', roofColour: '#9cb9a8', roofMaterial: 'metal', metalPanelWidth: .34 },
    add: [sash(.193, .97, .64, 1.84), entry(.537, '#688270', .57), sash(.779, .93, .79, 1.6),
      porch(.008, .392, .60, 'gable', 0, { roofOnly: true, roofRise: 2.16, vent: .58, gableSiding: true, apron: .47 }),
      porch(.408, .993, 1.94, 'shed', 3, { eaveDrop: .78, roofRise: .41, postWidth: .115,
        postColour: '#7893a4', postTrim: false, stepAt: .224, stepRailColour: iron, treadWidth: 1.95 }),
      { kind: 'cladding', material: 'stone', colour: '#988d7d', y0: -.88, y1: .14 },
      ...[.16, .415, .775].map(u => sash(u, .85, .75, 1.72, null, 'left')),
      ...[.18, .606, .77].map(u => sash(u, .89, .74, 1.74, null, 'right')),
      stairs([-38.5, 1095.61], [-35.27, 1095.6], 1.53), lamp(.624), spout(.382)],
  }],
  [876, { camera: normal, views: [926, 927, 1066, 1070],
    // The back gable is carried above the ranch eave on a short upper wall.
    geometry: parts => [parts[0], { ...parts[1], wallBase: 235.70 }],
    style: { wallColour: '#e8e6dc', roofColour: '#a9a89e' },
    add: [entry(.549, white), sash(.203, .73, .65, 1.23), sash(.332, .79, .64, 1.24),
      ...[.702, .851].map(u => ({ ...sash(u, 1.42, 2.31, 1.04, null, 'front', [2, 2]), gable: true })),
      sash(.676, .92, .71, 1.24, black, 'left'), sash(.827, .92, .71, 1.24, black, 'left'),
      sash(.24, 1.81, .65, 1.18, null, 'left', [2, 2]), spout(.973, 'left'), lamp(.502),
      cover(-61.2, 1100.26, 3.67, 6.77, 236.06, -.081, '#bab9b1')],
    planting: [shrub(.702, 2.22, .79, '#4b5a29'), shrub(.814, 2.33, .78, '#41542c')],
  }],
  [885, { camera: hill, views: [1068, 1069, 1072],
    style: { wallColour: '#e5e3db', roofColour: '#989282', trim: '#d1c4ad' },
    amend: f => f.kind === 'door' ? { colour: '#a7957b', glazedPanel: { sill: .34 } } : {},
    add: [bay(.238, 3.59, .49, 2.12), sash(.238, .94, 3.18, 1.13),
      sash(.548, .87, .85, 1.41), sash(.766, .92, .87, 1.42), lamp(.625), spout(.47),
      porch(.48, .808, 2.14, 'shed', 3, { roofRise: .49, eaveDrop: .32,
        colour: '#75372c', stepAt: .58, deckColour: '#897e6d', stepRailColour: iron, postShape: 'round' }),
      sash(.052, .96, .78, 1.59, null, 'right'), sash(.056, .96, 2.94, 1.26, null, 'right')],
    planting: [bed(.248, 5.18, .79, 4, '#906695')],
  }],
  [890, { camera: hill, views: [1066, 1070, 1071],
    // Continue the same hip over the setback on the left, up to the
    // carport roof. The footprint itself is still recessed on the right.
    fit: { surveyedRoofOutline: true },
    geometry: parts => [{ ...parts[0], c: [-69.33, 1119.7], d: 14.44 }, parts[1]],
    style: { wallColour: '#e4e5e2', roofColour: '#87827b', shutters: black },
    add: [entry(.231, '#8e907f', .66), sash(.353, 1.63, .66, 1.34, null, 'front', [2, 2]),
      sash(.588, 1.21, .77, 1.32, black), sash(.847, 1.21, .76, 1.32, black), lamp(.504), spout(.978),
      porch(.188, .45, 2.19, 'shed', 3, { railing: [.35, .98], eaveDrop: .19, roofRise: .29, postTrim: false }),
      cover(-62.21, 1124.88, 4.98, 3.8, 237.16, -.065, '#858277')],
    planting: [bed(.751, 5.73, 1.41, 5, '#c55969', 4.1), bed(.758, 6.72, 1.11, 4, '#9b7789')],
  }],
  [897, { camera: south, views: [1069, 1072, 1073],
    style: { wallColour: '#acb1b5', roofColour: '#959693', shutters: black, form: 'two-storey' },
    amend: stormDoor,
    add: [...[.196, .489, .806].flatMap(u => [sash(u, .94, .79, 1.52, black), sash(u, .91, 3.37, 1.48, black)]),
      sash(.23, .87, 3.47, 1.29, null, 'right'), sash(.443, .87, 3.47, 1.29, null, 'right'),
      porch(.034, .649, 2.28, 'shed', 4, { face: 'right', roofRise: .46, railing: [.5, .98], colour: '#e0dbcb' }),
      lamp(.297, 'right'), spout(.985)],
    planting: [shrub(.248, 2.42, 1.16, '#495627'), shrub(.48, 2.48, 1.19, '#475421'),
      shrub(.714, 2.41, 1.11, '#576629'), shrub(.906, 1.56, 1.04, '#687931')],
  }],
  // East elevation of the white house, under the three brick piers.
  // Preserve the registered south entrance as well as the porch door.
  [900, { camera: south, views: [1070, 1071, 1076],
    style: { wallColour: '#e8e9e6', roofColour: '#786b68', shutters: black },
    add: [entry(.86, white, .24), sash(.595, 1.08, .74, 1.14, black),
      sash(.151, 1.05, .73, 1.31, null, 'right'), sash(.305, 1.05, .73, 1.31, null, 'right'),
      entry(.412, white, .36, 'right'), sash(.77, 1.15, .75, 1.55, black, 'right'),
      { kind: 'gable-vent', face: 'right', u: .781, y: 4, w: .48, h: .48 },
      porch(.013, .482, 1.68, 'shed', 3, { face: 'right', postWidth: .13, postTrim: false, skirtColour: '#756356', eaveDrop: .5,
        postBase: { width: .51, height: .86, colour: brick, toGrade: true }, roofRise: .45,
        stepAt: .824, treadWidth: 1.03, deckColour: '#827264', screen: [0, .606] }),
      spout(.99, 'right'), lamp(.486, 'right')], fit: { parts: sections(1.6084, 235.26, [-69.13, 1135.01, 17.6, 5.5, 2.95, 5.35], [-67.18, 1140.44, 9.6, 6.9, 2.95, 4.75, 'gable', 'd'], [-74.61, 1138.21, 6.1, 2.4, 2.5, 3.1, 'shed', 'w', { eaves: [3.1, 2.5] }]), roofOutline: [[-78, 1131.6], [-59.9, 1131.8], [-59.9, 1138.6], [-62.2, 1138.6], [-62.4, 1143.9], [-72.3, 1143.55], [-72.1, 1139.9], [-78.2, 1139.7]] }, outline: [[-77.7, 1139.3], [-71.8, 1139.5], [-71.9, 1143.1], [-62.55, 1143.45], [-62.4, 1137.55], [-60.85, 1137.6], [-60.7, 1133.1], [-77.4, 1132.4]],
  }],
  [911, { camera: springhill, views: [1072, 1073, 1080],
    // The west edge of the entrance extends two metres beyond the main
    // ridge survey. Carry the low roof back over this corner to the eave.
    geometry: parts => [{ c: [-29.94, 1156.39], w: 3.84, d: 2.29, angle: .0348, ridgeDir: .0348,
      datum: 236.283, type: 'shed', eave: 3.78, continuous: true, eaves: [3.96, 3.78], wallBase: 238.95 }, ...parts],
    style: { wallColour: '#b4b8af', roofColour: '#89837a', trim: '#eee9da' },
    add: [bay(.495, 2.67, .53, 2.06), entry(.862, '#655443', .5), lamp(.802),
      { kind: 'dormer', pos: [-28.34, 1156.44], w: 1.46, wallHeight: 1.27, windowPanes: [1, 2] },
      porch(.674, .99, 2.12, 'shed', 2, { eaveDrop: .20, roofRise: .7, stepAt: .58, stepRailColour: iron }),
      bay(.495, 2.67, .53, 2.61, 'right'), sash(.173, .89, .75, 1.75, null, 'right'),
      spout(.316), spout(.971, 'right')],
    planting: [bed(.476, 4.91, 1.38, 5, '#ba6d87', 1.71), shrub(.405, 1.72, 1.14, '#566437', 1.27),
      shrub(.609, 1.22, .85, '#657245', 1.39)],
  }],
  [915, { camera: springhill, views: [1071, 1076],
    fit: { parts: sections(1.6042, 236.16, [-68.88, 1155.77, 5.8, 9.5, 3.6, 6.2, 'gable', 'd', { continuous: true }], [-64.68, 1152.81, 8.2, 6.4, 3.65, 6.1, 'gable', 'w', { continuous: true }], [-73.72, 1156.91, 4, 6.1, 2.9, 6, 'gable', 'w', { eaves: [4.2, 2.9], ridgeAt: [-73.73, 1157.01], continuous: true }], [-73.61, 1151.96, 6.7, 4.9, 3.4, 4.3, 'shed', 'w', { eaves: [3.4, 4.3] }], [-77.81, 1156.43, 5, 7.1, 2.9, 3, 'flat'], [-64.65, 1157.97, 3.4, 5.3, 3, 3.9, 'shed', 'd', { eaves: [3.9, 3.0] }]), partsFromRoof: false, foundation: { height: .85, material: 'block', colour: '#62768c' }, roofOutline: [[-80.19, 1152.8], [-76.99, 1152.9], [-76.87, 1149.2], [-60.48, 1149.75], [-60.69, 1156.15], [-62.89, 1156.07], [-63.04, 1160.67], [-80.43, 1160.09]] },
    style: { wallColour: '#e5e5dc', roofColour: '#736d64' },
    amend: f => f.kind === 'porch' ? { u0: .29, u1: .43, roof: 'shed', columns: 2, postWidth: .1, eaveDrop: .25,
      postBase: { width: .43, height: .64, colour: '#8b8d84', toGrade: true }, postColour: white,
      deckColour: '#827460', stepRailColour: '#695443', railing: [.48, .99] } : f.kind === 'door' ? { ...stormDoor(f), u: .36 }
      : f.kind === 'window' && f.face !== 'left' ? { u: f.u < .5 ? .235 : .52 } : {},
    add: [spout(.725), lamp(.315), entry(.41, white, .62, 'right'), sash(.13, 1, .8, 1.4, null, 'right'), sash(.795, .96, .77, 1.42, null, 'right'),
      kitPorch(0, .485, 2.7, 'main', 2, { face: 'right', surveyedSupports: true, eave: 2.85, datum: 236.1, colour: '#4a3a30', postColour: white, postWidth: .34, railing: true, stepAt: .92, skirt: 'lattice', skirtColour: white, postBase: { colour: '#62768c', material: 'block', width: .6, height: 1, toGrade: true } })],
    outline: [[-79.8, 1153.1], [-80, 1160], [-66.4, 1160.5], [-66.25, 1155.5], [-61.4, 1155.5], [-61.2, 1150.3], [-77, 1149.7], [-77.1, 1153.2]],
  }],

  // Springhill toward Bryan. July 2023 and older southern panoramas supplement
  // the June 2026 corner view. Keep the mapped doors on oblique side streets.
  [936, { camera: springhill, views: [1074, 1078, 1087, 1102],
    style: { wallColour: '#8b999e', roofColour: '#938374' },
    amend: stormDoor,
    add: [sash(.549, .91, .91, 1.47), sash(.726, .91, .91, 1.47), spout(.971), lamp(.904),
      entry(.48, '#544f43', .52, 'right'), sash(.27, 1.04, .75, 1.53, null, 'right'),
      sash(.68, 1.06, .76, 1.52, null, 'right'),
      porch(.118, .901, 2.41, 'gable', 4, { face: 'right', gableSiding: true, roofRise: 1.37, eaveDrop: .84,
        stepAt: .48, railing: true, balusterColour: white, skirt: 'lattice', deckColour: '#907664' }),
      lamp(.548, 'right'), spout(.944, 'right')],
  }],
  [950, { camera: laundry, views: [1074, 1085, 1087, 1102],
    style: { wallColour: '#e4e4da', roofColour: '#807971' },
    add: [sash(.142, 1.13, .78, 1.61), entry(.425, white, .61), sash(.602, 1.23, .78, 1.6),
      porch(.238, .812, 2.23, 'gable', 3, { roofRise: 1.82, gableSiding: true, railing: [.468, .973],
        stepRailColour: white, deckColour: '#787368', skirt: 'lattice', eaveDrop: .66, vent: .65 }),
      spout(.022), lamp(.354), sash(.176, .86, .84, 1.47, null, 'right')],
  }],
  [952, { camera: laundry, views: [1086, 1088],
    style: { wall: 'brick', wallColour: '#915644', roofColour: '#858481' }, fit: { brickVariation: true },
    add: [sash(.065, 1.45, .74, 1.21, null, 'front', [2, 1]), entry(.137, '#6f5a4f', .51),
      sash(.342, 1.09, .94, 1.02), sash(.571, 1.12, .94, 1.02), lamp(.192), spout(.793),
      porch(.029, .202, 1.28, 'none', 0, { stepRailColour: iron, concreteColour: '#938579', stepAt: .716 }),
      cover(-62.01, 1214.27, 4.65, 4.12, 240.12, -.076, '#76756e')],
  }],
  [962, { camera: lower, views: [1085, 1089],
    style: { wallColour: '#ebebe1', roofColour: '#797e7a', roofMaterial: 'shingle' },
    add: [{ ...pair(.25, 2, .8, 1.5), awning: { colour: '#d8d5c9' } }, kitPorch(.49, 1, 2.5, 'main', 3, { surveyedSupports: true, eave: 2.6, datum: 238.54, colour: '#ebebe1', postWidth: .22, railing: [.4, 1], deckColour: '#ac9d84', stepAt: .2 }), door(.58, '#555043', .6), kitSash(.8, 1.4, null, .8, 1.5), ...lights('left', [.2, .5, .8]), ...lights('right', [.3, .7]), ...lights('back', [.3, .7]), stack([-22.66, 1225.99], 238.54, 7, '#6d6a66', .3, .3),
      kitLamp(.65)], fit: { parts: sections(-3.1294, 238.54, [-22.91, 1225.73, 7.3, 13.7, 2.6, 6.2], [-23.2, 1222.08, 5.6, 16.2, 3.5, 5.9, 'gable', 'd']), roofOutline: [[-15.48, 1219.77], [-15.51, 1222.17], [-16.11, 1222.16], [-16.2, 1229.46], [-31.4, 1229.29], [-31.4, 1219.1], [-15.48, 1219.1]] }, outline: [[-15.48, 1219.77], [-30.9, 1219.7], [-30.88, 1224.42], [-28.2, 1224.43], [-28.2, 1229.35], [-16.2, 1229.4], [-16.11, 1222.16], [-15.51, 1222.17]],
  }],
  [965, { camera: lower, views: [1086, 1088],
    style: { wallColour: '#ebe4c9', roofColour: '#85837a' },
    add: [sash(.459, 1.01, .83, 1.27), entry(.678, '#575d5e', .53), sash(.863, 1.46, .79, 1.34, null, 'front', [2, 2]),
      porch(.544, .816, 1.85, 'gable', 2, { roofRise: 1.07, eaveDrop: .67, roofColour: '#767469',
        gableSiding: true, postTrim: false, stepRailColour: iron, railing: [.056, .31], railPattern: 'open' }),
      spout(.333), lamp(.604)], fit: { parts: sections(-0.0172, 238.0, [-67.86, 1226.15, 10.5, 8.3, 3, 5.1], [-64.79, 1223.99, 6.3, 6.3, 2.9, 4.3, 'gable', 'd'], [-71.32, 1234.36, 3.4, 6.9, 3.1, 3.1, 'flat', 'd']) },
  }],
]);

export function walnutPhotoFit(b) {
  const spec = homes.get(b.id);
  if (!spec || b.fit?.streetReference || !b.roofParts?.length) return b;
  const [x, z] = spec.camera;
  if (!b.poly.some(([a, c]) => Math.hypot(x - a, z - c) < 39)) return b;
  const existing = b.fit?.features ?? [];
  const parts = b.fit?.parts ?? b.roofParts;
  if (spec.geometry && parts.length !== (b.id === 915 ? 3 : 2)) return b;
  const features = [...existing.map(f => ({ ...f, ...spec.amend?.(f) })), ...spec.add].map(f =>
    f.kind === 'window' ? { ...f, projectingCasing: true, casingWidth: .069 }
      : f.kind === 'porch' && f.roof === 'shed' ? { ...f, soffit: true } : f);
  const style = { ...b.style, wall: 'siding', wall2: null, shutters: null, trim: white, details: [],
    porch: 'none', shrubs: 'none', chimney: 'none', bay: 'none', frontGable: false,
    dormers: { count: 0 }, ...spec.style, source: 'seen' };
  return {
    ...b, style, ...(spec.outline ? { poly: spec.outline } : {}), ...(spec.driveway ? { driveway: spec.driveway } : {}),
    fit: { ...b.fit, outlineWalls: true, closeHipSoffits: true, openings: 'full', features, planting: spec.planting,
      ...spec.fit, ...(spec.geometry ? { parts: spec.geometry(parts), partsFromRoof: false } : {}),
      streetReference: { street: 'Walnut', camera: spec.camera, views: spec.views } },
  };
}

// Additional utility-wire returns beyond the existing Barnabas survey, plus
// split crowns on the opposite sidewalk. Remove only these exact 2020 points.
// Views 1064–1065 show bare grass on either side of the climb from Normal.
export function walnutYards(course) {
  return {
    ...course,
    photoTreeExclusions: [...(course.photoTreeExclusions ?? []),
      [-53.5, 984.5, 11.622, 2], [-53.5, 1106.5, 11.529, 2], [-53.5, 1115.5, 11.701, 2],
      [-53.5, 1120.5, 9.210, 2], [-53.5, 1126.5, 11.420, 2], [-53.5, 1131.5, 11.484, 2.5],
      [-53.5, 1135.5, 11.521, 2], [-53.5, 1147.5, 11.679, 2], [-53.5, 1165.5, 11.145, 2],
      [-53.5, 1178.5, 11.897, 2], [-52.5, 1207.5, 11.634, 2], [-52.5, 1220.5, 11.539, 2],
      [-53.5, 1229.5, 11.737, 2], [-52.5, 1240.5, 11.449, 2],
      [-3.5, 1178.5, 10.358, 2], // 1078: wooden pole alongside the detached garage
      [-31.5, 991.5, 5.414, 2], [-34.5, 999.5, 8.680, 3], [-27.5, 1022.5, 14.126, 6],
      [-31.5, 1019.5, 13.551, 5], [-36.5, 1027.5, 17.183, 5], [-31.5, 1080.5, 12.131, 6],
      [-26.5, 1077.5, 11.693, 3], [-42.5, 1114.5, 14.145, 6.5], [-38.5, 1194.5, 13.09, 5.5],
      [-42.5, 1190.5, 12.368, 5], [-42.5, 1209.5, 16.489, 4], [-36.5, 1216.5, 17.493, 3]],
    treeCrownProfiles: [...(course.treeCrownProfiles ?? []),
      [-37.5, 1053.5, 21.574, 8.5, 9.71, 7.53, 21, 4.28, '#415e31'],
      [-38.5, 1116.5, 13.699, 7, 7.4, 6.3, 45, 3.05, '#4e662f'],
      [-42.5, 1197.5, 14.983, 7.874, 8.27, 6.54, 67, 3.1, '#425130'],
      [-37.5, 1209.5, 17.181, 4, 6.32, 5.53, 23, 2.75, '#486034']],
    mownLawns: [...(course.mownLawns ?? []),
      // Walnut and the two T junctions. Sidewalks, steps and driveways
      // are independent meshes over these lawns. Stop at the gutter.
      { bounds: [-43.55, 977.8, -26, 1059], spacing: 1.25 },
      { bounds: [-43.5, 1058.5, -20, 1107.5], spacing: 1.36 },
      { bounds: [-43.27, 1107, -26, 1143], spacing: 1.13 },
      { bounds: [-43.13, 1142.4, -18.5, 1168.7], spacing: 1.43 },
      { bounds: [-43, 1175.78, -28, 1235.2], spacing: 1.19 },
      { bounds: [-68, 978.2, -50.9, 1076.2], spacing: 1.09 },
      { bounds: [-69, 1084.4, -50.6, 1129.5], spacing: 1.24 },
      { bounds: [-64, 1129, -50.4, 1168.6], spacing: 1.31 },
      { bounds: [-62.2, 1202.4, -50.38, 1238.3], spacing: 1.23 }],
  };
}
