const blankFaces = ['front', 'right', 'back', 'left'];

const sheetMetal = {
  wall: 'metal', roof: 'gable', roofMaterial: 'metal', metalPanelWidth: 0.32,
  porch: 'none', garage: { type: 'none' }, shrubs: 'none', chimney: 'none', details: [],
};

// Roof coordinates use local baselines traced from the existing outlines. The elevations are NAVD88.
function roofRect(origin, heading, datum, [left, right, north, south], eave, ridge, roofColour, ridgeX) {
  const point = (u, v) => [origin[0] + Math.cos(heading) * u - Math.sin(heading) * v,
    origin[1] + Math.sin(heading) * u + Math.cos(heading) * v];
  const mid = (north + south) / 2;
  return {
    c: point((left + right) / 2, mid), w: south - north, d: right - left, angle: heading,
    type: ridgeX == null ? 'flat' : 'gable', continuous: true, datum,
    eave: eave - datum, ridge: ridge - datum, roofColour,
    ...(ridgeX == null ? {} : { ridgeDir: heading, ridgeAt: point(ridgeX, mid) }),
  };
}

const southHeading = -0.02172;
const southRoof = (...shape) => roofRect([1529.35, 3258.71], southHeading, 223.64, ...shape);
const northHeading = -0.01931;
const northRoof = (...shape) => roofRect([1515.44, 3011.25], northHeading, 226.03, ...shape);

const officeWindows = [0.020, 0.055, 0.097, 0.135].flatMap(u => [0.95, 4.56].map(y => ({
  kind: 'window', face: 'front', u, w: 1.68, h: 1.12, y, frame: '#a0acae', style: 'picture',
})));

const SHELLS = new Map([
  // The two long roof levels east of the rail face and the low north office are visible in 0559–0561.
  [199073876, {
    kind: 'industrial', front: southHeading,
    style: { ...sheetMetal, wallColour: '#c4cbce', trim: '#7e8b8d', roofColour: '#c7c9c2' },
    roofParts: [
      southRoof([0, 81, 0, 66.07], 236.86, 237.84, '#e0dfd5', 44.80),
      southRoof([0.025, 89.14, 66.04, 291.27], 236.84, 237.84, '#bfc4c1', 44.80),
      southRoof([89.27, 101.16, 18.01, 65.96], 233.25, 233.25, '#aeb1aa'),
      southRoof([101.30, 119.94, 42.57, 58.95], 233.00, 233.00, '#dce0da'),
      southRoof([89.12, 102.09, 66.05, 159.56], 233.27, 233.27, '#c1c6c0'),
      southRoof([89.11, 116.53, 159.56, 195.95], 233.02, 233.02, '#c0c5c0'),
      southRoof([89.115, 102.87, 195.95, 291.27], 233.16, 233.16, '#bdc2ba'),
    ],
    fit: { outlineWalls: true, surveyedRoofOutline: true, blankFaces, noSign: true,
      foundation: { material: 'concrete', colour: '#969e9d' },
      features: officeWindows,
    },
  }],
  [199073868, {
    kind: 'industrial', front: Math.PI + northHeading,
    style: { ...sheetMetal, wallColour: '#b5b4a4', trim: '#999e9a', roofColour: '#a9b5b8' },
    roofParts: [
      northRoof([0, 78.35, 0.02, 178.73], 233.68, 235.12, '#a8b4b7', 39.15),
      northRoof([0.12, 14.12, 178.79, 186.16], 231.39, 231.39, '#b7bbb3'),
    ],
    fit: { outlineWalls: true, surveyedRoofOutline: true, blankFaces,
      foundation: { material: 'concrete', colour: '#a3a59c' },
    },
  }],
  // Small pale corrugated shed immediately south of the storage tanks (0561–0562).
  [2465030301, {
    front: -0.0298,
    roofParts: [{ c: [1590.16, 3226.54], w: 4.44, d: 8.67, angle: -0.0298, ridgeDir: 1.5410,
      continuous: true, type: 'gable', datum: 224.20, eave: 5.14, ridge: 5.42, ridgeAt: [1590.16, 3226.54] }],
    style: { ...sheetMetal, wallColour: '#b4b3a5', roofColour: '#bdbeb5', trim: '#929791' },
    fit: { outlineWalls: true, blankFaces },
  }],
]);

// Centers and diameters come from the registered leaf-off orthophoto checked against NAIP.
// Absolute eave and rail elevations are separated in the 2020 LiDAR roof returns.
const SILOS = [
  [1592.91, 3193.38, 1.97, 243.27, 245.05, 0.16],
  [1593.00, 3197.87, 1.98, 243.24, 245.07, 0.18],
  [1593.13, 3202.48, 1.96, 243.25, 245.10, 0.12],
  [1588.00, 3212.47, 1.94, 243.14, 244.99, 1.07],
  [1593.13, 3212.51, 1.98, 243.13, 245.03, 0.02],
  [1588.12, 3217.04, 1.96, 243.14, 244.97, 1.11],
  [1593.19, 3217.02, 1.96, 242.14, 244.87, 0.09],
  [1588.22, 3221.43, 1.97, 243.13, 244.98, 1.00],
  [1593.29, 3221.47, 1.98, 243.14, 245.00, 0.47],
].map(([x, z, radius, eave, top, ladder]) => ({ type: 'corporate-drive-fixture', kind: 'silo', x, z, radius, eave, top, ladder }));

const OFFICE_FASCIA = {
  type: 'corporate-drive-fixture', kind: 'office-fascia', x: 1640.87, z: 3298.81,
  elevation: 232.02, width: 18.64, height: 1.93, bearing: southHeading,
};

const WAREHOUSE_SIGN = {
  type: 'corporate-drive-fixture', kind: 'warehouse-sign', x: 1583.00, z: 3257.49,
  elevation: 234.69, width: 9.08, height: 2.53, bearing: southHeading,
};

export function withCorporateDrivePhotoFits(area) {
  if (!area.buildings.some(building => building.id === 199073876)) return area;
  return {
    ...area,
    buildings: area.buildings.map(building => {
      const fit = SHELLS.get(building.id);
      if (!fit) return building;
      return { ...building, ...fit, style: { ...building.style, ...fit.style }, fit: { ...building.fit, ...fit.fit } };
    }),
    features: { ...area.features, corporateDriveFixtures: [...SILOS, OFFICE_FASCIA, WAREHOUSE_SIGN] },
  };
}
