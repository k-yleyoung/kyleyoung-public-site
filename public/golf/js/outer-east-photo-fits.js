const transmissionArms = [
  { offset: -0.56, width: 2.85, braces: [0.72], hanging: [-0.94] },
  { offset: -2.88, width: 4.20, braces: [-0.57, 0.57], hanging: [-0.94, 0.94] },
];

const transmissionSupports = [
  { x: 2659.50, z: 1067.50, height: 12.29 },
  { x: 2712.50, z: 1211.50, height: 14.19 },
  { x: 2757.28, z: 1332.40, height: 17.14, topBracket: { width: 0.38, rise: 0.81 } },
].map(pole => ({
  ...pole, type: 'outer-east-landmark', kind: 'utility-pole', armHeading: 1.23, arms: transmissionArms,
}));

const surveyedWireSpans = transmissionSupports.slice(1).map((end, index) => {
  const start = transmissionSupports[index];
  return {
    type: 'outer-east-landmark', kind: 'wire-span', start, end, sag: 2.40,
    x: (start.x + end.x) / 2, z: (start.z + end.z) / 2,
  };
});

const EAST_STREET_LANDMARKS = [
  { type: 'outer-east-landmark', kind: 'snag', x: 1744.10, z: 1434.75 },
  { type: 'outer-east-landmark', kind: 'culvert', x: 1735.06, z: 1427.85 },
  {
    type: 'outer-east-landmark', kind: 'utility-pole', x: 1723.52, z: 1437.54,
    height: 9.36, radius: 0.205, tone: 'weathered', arms: [], roadsideMarker: true,
  },
  { type: 'outer-east-landmark', kind: 'utility-pole', x: 2994.80, z: 3029.72 },
  {
    type: 'outer-east-landmark', kind: 'utility-pole', x: 2734.20, z: 1321.30, height: 10.17, armHeading: 2.28,
    arms: [{ offset: -0.61, width: 3.45, braces: [-0.74, 0.74], pins: [-0.90, -0.76, -0.58, 0.31, 0.52, 0.76, 0.91] }],
  },
  ...transmissionSupports,
  ...surveyedWireSpans,
];

const plainFront = {
  porch: 'none',
  garage: { type: 'none' },
  chimney: 'none',
  shrubs: 'none',
};

const plainFaces = ['front', 'right', 'back', 'left'];

// These parcels use the November 2026 Overture IDs assigned by the east atlas.
// The registered MSDIS ortho supplies approaches and deck outlines, and 3DEP returns set the roof planes.
const EAST_EXTERIORS = new Map([
  // State Route V, the white machine shed and its rust-red sliding door (0154, 0157).
  [2321116345, {
    geometry: {
      kind: 'industrial', front: 3.126, height: 4.62, ridge: 7.26,
      roofParts: [{
        c: [2811.44, 1240.41], w: 33.2, d: 17.2, angle: 3.126, ridgeDir: 3.126, type: 'gable',
        continuous: true, eave: 4.62, eaves: [4.71, 4.62], ridge: 7.26, ridgeAt: [2811.24, 1240.40], datum: 235.946,
      }],
    },
    style: {
      ...plainFront, wall: 'metal', wallColour: '#e6e7e2', metalPanelWidth: 0.31, trim: '#92564a',
      roof: 'gable', roofMaterial: 'metal', roofColour: '#e3e8e5', ridge: 'toward-street',
    },
    fit: {
      blankFaces: plainFaces,
      features: [
        { kind: 'cladding', face: 'front', u0: 0.24, u1: 0.78, y0: -0.11, material: 'metal', colour: '#a05a4f' },
        { kind: 'wall-trim', face: 'front', from: [0.51, 0.05], to: [0.51, 4.59], w: 0.045, colour: '#895147' },
        { kind: 'window', face: 'front', u: 0.88, w: 0.89, h: 0.66, y: 0.94,
          style: 'picture', layout: 'double-vertical', frame: '#d5d7ce' },
        { kind: 'gable-vent', face: 'front', u: 0.53, w: 0.29, h: 0.35, y: 5.58, colour: '#848079' },
        ...[1234.9, 1239.3, 1243.9, 1248.5, 1253.1].flatMap(z => [2812.3, 2814.0].map(x => ({
          kind: 'skylight', pos: [x, z], w: 1.4, d: 0.86,
        }))),
      ],
    },
  }],
  [2214819068, {
    geometry: {
      kind: 'garage', front: 3.131, height: 3.10, ridge: 5.53,
      roofParts: [{
        c: [2850.78, 1234.80], w: 24.8, d: 12.1, angle: 1.560, ridgeDir: 1.560, type: 'gable',
        continuous: true, eave: 3.10, eaves: [3.10, 3.72], ridge: 5.53, ridgeAt: [2850.81, 1235.67], datum: 237.110,
      }],
    },
    style: { ...plainFront, wall: 'siding', wallColour: '#827e71', trim: '#c3c2b8',
      roof: 'gable', roofMaterial: 'shingle', roofColour: '#6b6c66', ridge: 'along-street' },
    fit: { blankFaces: plainFaces, features: [
      { kind: 'window', face: 'front', u: 0.38, w: 0.68, h: 0.62, y: 1.14, style: 'picture' },
      { kind: 'garage-door', face: 'front', u: 0.65, w: 4.70, h: 2.39, colour: '#cac9bf', windows: 5, panels: [5, 5] },
      { kind: 'garage-door', face: 'front', u: 0.88, w: 3.55, h: 2.39, colour: '#d0cfc6', windows: 4, panels: [4, 5] },
    ] },
  }],
  // St Louis Avenue, the raised white home and its timber deck facing the lawn (0327–0328).
  [2458168136, {
    geometry: {
      kind: 'house', front: -0.015, height: 3.06, ridge: 4.23,
      roofParts: [{
        c: [1549.81, 1564.64], w: 15.4, d: 8.55, angle: 1.556, ridgeDir: 1.556, type: 'gable',
        continuous: true, eave: 3.06, eaves: [3.39, 3.06], ridge: 4.23, ridgeAt: [1549.81, 1565.18], datum: 232.143,
      }],
      entryWalk: { material: 'concrete', path: [[1551.9, 1578.4], [1551.8, 1574.6], [1551.7, 1569.65]],
        widths: [0.94, 0.96, 1.04] },
    },
    style: {
      ...plainFront, form: 'mobile', wall: 'siding', wallColour: '#e0e1d8', trim: '#d3d5cd',
      roof: 'gable', roofColour: '#78695d', roofMaterial: 'shingle', ridge: 'along-street',
    },
    fit: {
      foundation: { height: 0.94, material: 'concrete', colour: '#c9cbc0' },
      features: [
        { kind: 'window', face: 'front', u: 0.13, w: 1.59, h: 0.62, y: 1.11, style: 'picture', layout: 'double-vertical' },
        { kind: 'window', face: 'front', u: 0.40, w: 0.96, h: 0.61, y: 1.11, style: 'picture', layout: 'double-vertical' },
        { kind: 'door', face: 'front', u: 0.51, w: 0.88, h: 1.91, floorOffset: 0.49, colour: '#d4d5cf' },
        { kind: 'window', face: 'front', u: 0.64, w: 0.56, h: 0.68, y: 1.05, style: 'picture' },
        { kind: 'window', face: 'front', u: 0.88, w: 1.53, h: 0.63, y: 1.11, style: 'picture', layout: 'double-vertical' },
        { kind: 'window', face: 'right', u: 0.28, w: 0.87, h: 0.59, y: 1.12, style: 'picture', layout: 'double-vertical' },
        { kind: 'window', face: 'right', u: 0.62, w: 0.80, h: 0.58, y: 1.12, style: 'picture' },
        {
          kind: 'porch', face: 'front', u0: 0.25, u1: 0.79, depth: 3.12, roof: 'none', columns: 0,
          colour: '#8c826d', deckColour: '#857665', balusterColour: '#8d816a', railing: true,
          floorOffset: 0.55, treadWidth: 1.58, stepAt: 0.48, stepRailColour: '#9e947d',
        },
      ],
    },
  }],
  // The red-roofed home across St Louis Avenue and the gravel opening north of it (0328–0329).
  [2311728243, {
    geometry: {
      front: -0.026, height: 2.88, ridge: 4.67,
      roofParts: [
        {
          c: [1495.79, 1571.00], w: 23.79, d: 9.30, angle: 1.545, ridgeDir: 1.545, type: 'gable',
          continuous: true, eave: 2.84, eaves: [2.99, 2.84], ridge: 4.67, ridgeAt: [1495.80, 1571.28], datum: 233.816,
        },
        {
          c: [1511.35, 1569.97], w: 7.25, d: 10.05, angle: 1.545, ridgeDir: 1.545, type: 'gable',
          continuous: true, eave: 2.37, eaves: [2.66, 2.37], ridge: 4.18, ridgeAt: [1511.32, 1570.57], datum: 233.816,
        },
        {
          c: [1500.90, 1563.31], w: 13.42, d: 5.81, angle: 1.545, ridgeDir: 1.545, type: 'shed',
          continuous: true, eave: 2.38, eaves: [2.99, 2.38], datum: 233.816,
        },
        {
          c: [1501.37, 1576.38], w: 13.53, d: 1.88, angle: 1.545, ridgeDir: 1.545, type: 'shed',
          continuous: true, eave: 2.85, eaves: [2.85, 3.05], datum: 233.816,
        },
      ],
    },
    style: {
      ...plainFront, form: 'ranch', wall: 'siding', wallColour: '#a39d8f', trim: '#e0ddd2',
      roof: 'gable', roofMaterial: 'metal', roofColour: '#895653', ridge: 'along-street',
    },
    driveway: {
      material: 'gravel', path: [[1528.4, 1555.8], [1524.1, 1555.8], [1518.5, 1555.0], [1512.1, 1555.9]],
      widths: [10.40, 9.85, 8.42, 7.22],
    },
    fit: { surveyedRoofOutline: true, features: [
      { kind: 'window', face: 'left', u: 0.45, w: 0.94, h: 1.01, y: 0.90, style: 'double-hung' },
      {
        kind: 'porch', face: 'front', u0: 0.23, u1: 0.59, depth: 3.9, roof: 'none',
        colour: '#9d896f', deckColour: '#8a7160', balusterColour: '#9c866a',
        floorOffset: 0.51, railing: [0.08, 0.79], stepRailColour: '#a09176',
      },
    ] },
  }],
  // East Street, dark field shed with its white end door and three side doors (0404–0405).
  [2434545558, {
    geometry: {
      kind: 'industrial', front: -0.036, height: 3.39, ridge: 4.77,
      roofParts: [{
        c: [1788.82, 1510.35], w: 16.70, d: 9.88, angle: 3.106, ridgeDir: 3.106, type: 'gable',
        continuous: true, eave: 3.39, eaves: [3.71, 3.39], ridge: 4.77, ridgeAt: [1789.45, 1510.38], datum: 225.169,
      }],
    },
    style: { ...plainFront, wall: 'metal', wallColour: '#57605f', trim: '#b0b2a8',
      roof: 'gable', roofMaterial: 'metal', roofColour: '#b5b7ae', ridge: 'toward-street' },
    fit: { blankFaces: plainFaces, features: [
      { kind: 'garage-door', face: 'front', u: 0.36, w: 3.93, h: 2.43, colour: '#d4d4cb', panel: 'flush' },
      { kind: 'garage-door', face: 'right', u: 0.13, w: 2.52, h: 2.23, colour: '#d8d7cd', panel: 'flush' },
      { kind: 'garage-door', face: 'right', u: 0.33, w: 2.52, h: 2.23, colour: '#dcdbd2', panel: 'flush' },
      { kind: 'garage-door', face: 'right', u: 0.53, w: 2.52, h: 2.23, colour: '#d8d8d1', panel: 'flush' },
    ] },
  }],
  // East Bridge Street, the light-metal hall beyond the gravel lot (0405–0406).
  [2428174752, {
    geometry: {
      kind: 'industrial', front: -0.029, height: 3.98, ridge: 9.04,
      roofParts: [
        {
          c: [1662.34, 1512.50], w: 33.16, d: 22.72, angle: 1.542, ridgeDir: 1.542, type: 'gable',
          continuous: true, eave: 3.98, eaves: [3.98, 6.55], ridge: 9.04, ridgeAt: [1662.28, 1509.70], datum: 228.064,
        },
        {
          c: [1669.24, 1491.95], w: 18.05, d: 18.14, angle: 3.113, ridgeDir: 3.113, type: 'gable',
          continuous: true, eave: 3.67, eaves: [4.00, 3.67], ridge: 6.54, ridgeAt: [1669.86, 1492.27],
          openEnd: [1670.10, 1500.95], datum: 228.064,
        },
        {
          c: [1652.84, 1497.47], w: 15.02, d: 7.83, angle: 1.542, ridgeDir: 1.542, type: 'shed',
          continuous: true, eave: 3.60, eaves: [5.91, 3.60], datum: 228.064,
        },
      ],
    },
    style: { ...plainFront, wall: 'metal', wallColour: '#d4d5d0', trim: '#9b8a83',
      metalPanelWidth: 0.36, roof: 'gable', roofMaterial: 'metal', roofColour: '#866b69' },
    fit: {
      blankFaces: plainFaces, surveyedRoofOutline: true,
      foundation: { material: 'concrete', colour: '#83847a' },
      features: [
        { kind: 'cladding', face: 'front', u0: 0.02, u1: 0.53, y0: -0.04, y1: 1.11, material: 'concrete', colour: '#84857d' },
        { kind: 'cladding', face: 'front', u0: 0.02, u1: 0.53, y0: 1.11, y1: 1.70, material: 'metal', colour: '#a28777' },
        { kind: 'cladding', face: 'left', u0: 0.02, u1: 0.97, y0: -0.04, y1: 0.58, material: 'concrete', colour: '#888981' },
        { kind: 'door', face: 'left', u: 0.53, wallAt: [1678.55, 1501.86], w: 1.26, h: 2.03, floorOffset: 0.43, colour: '#bbbcb5' },
        { kind: 'porch', face: 'left', u0: 0.48, u1: 0.60, depth: 1.21, roof: 'none', floorOffset: 0.39,
          colour: '#a39a8a', concreteColour: '#a6a398', railing: true, treadWidth: 1.61, stepRails: true },
      ],
    },
  }],
]);

const EAST_BRIDGE_GRAVEL = [
  [1681.2, 1496.7], [1684.3, 1483.1], [1684.5, 1450.1], [1685.2, 1440.3],
  [1695.9, 1438.7], [1719.2, 1438.1], [1723.5, 1437.8], [1726.4, 1440.1],
  [1727.3, 1456.2], [1727.7, 1478.4], [1728.6, 1487.4], [1726.4, 1494.2],
  [1715.3, 1496.1], [1702.6, 1496.1], [1690.8, 1499.3],
];

export function withOuterEastPhotoFits(area) {
  if (!area?.buildings) return area;
  const buildings = area.buildings.map(building => {
    const survey = EAST_EXTERIORS.get(building.id);
    if (!survey) return building;
    return {
      ...building,
      ...survey.geometry,
      style: { ...building.style, ...survey.style, source: 'seen' },
      ...(survey.driveway ? { driveway: survey.driveway } : {}),
      ...(survey.fit ? { fit: survey.fit } : {}),
    };
  });
  return {
    ...area,
    buildings,
    terrainCorrections: [
      ...(area.terrainCorrections ?? []),
      [1734, 1428, -0.31], [1736, 1428, -0.28], [1734, 1426, -0.15], [1736, 1426, -0.12],
    ],
    features: {
      ...area.features,
      surveyedPavement: [
        ...(area.features?.surveyedPavement ?? []),
        { material: 'gravel', poly: EAST_BRIDGE_GRAVEL, colour: '#c5c0ad', lift: 0.047 },
      ],
      outerEastLandmarks: [
        ...(area.features?.outerEastLandmarks ?? []),
        ...EAST_STREET_LANDMARKS.filter(item => item.z >= (area.minZ ?? -Infinity) && item.z < (area.maxZ ?? Infinity)),
      ],
    },
  };
}
