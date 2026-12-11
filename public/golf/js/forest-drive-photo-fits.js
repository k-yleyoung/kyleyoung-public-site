// Forest Drive at the 0873 camera station. The split roof uses the public 3DEP
// returns, and the driveway edges follow the registered Missouri leaf-off image.
export const FOREST_DRIVE_PHOTO_FITS = new Map([
  [743, {
    geometry: {
      height: 5.0,
      ridge: 6.85,
      roofParts: [
        { c: [-208.37, 872.74], w: 11.49, d: 10.91, angle: .022, ridgeDir: .022,
          type: 'hip', datum: 227.8, eave: 4.91, ridge: 6.85 },
        { c: [-207.72, 882.79], w: 9.20, d: 9.14, angle: .022, ridgeDir: .022,
          type: 'hip', datum: 228.71, eave: 2.86, ridge: 4.44 },
      ],
    },
    facade: {
      form: 'split-level', storeys: 2, wall: 'siding', wallColour: '#dce0db', trim: '#e7e8df',
      wall2: null, roof: 'hip', roofMaterial: 'shingle', roofColour: '#625f56', ridge: 'along-street',
      porch: 'none', chimney: 'none', shutters: '#333936', garage: { type: 'none' }, shrubs: 'none',
      details: [],
    },
    driveway: {
      material: 'asphalt',
      path: [[-234.7,870.55], [-230.6,870.72], [-224.5,870.77], [-219.1,870.67], [-214.05,870.65]],
      widths: [4.7, 4.36, 4.25, 4.05, 3.66],
    },
    fit: {
      partsFromRoof: true,
      floor: 228.13,
      mailbox: false,
      blankFaces: ['front'],
      foundation: { height: .14, material: 'concrete', colour: '#a59d89' },
      features: [
        { kind: 'cladding', face: 'front', u0: 0, u1: .53, y0: -.39, y1: 2.17,
          material: 'variegated-brick', colour: '#976752' },
        { kind: 'garage-door', face: 'front', u: .179, w: 3.55, h: 2.06,
          colour: '#d6dad8', panels: [1, 4], panel: 'horizontal' },
        { kind: 'window', face: 'front', u: .404, w: 1.65, h: .89, y: .81,
          style: 'double-hung', layout: 'double-vertical', frame: '#e0e2d7', shutters: '#383b35' },
        ...[.124, .27, .426].map(u => ({
          kind: 'window', face: 'front', u, w: 1.08, h: 1.12, y: 2.89,
          style: 'double-hung', frame: '#e2e7df', shutters: '#333936',
        })),
        { kind: 'door', face: 'front', u: .623, wallAt: [-212.15, 879.9], w: .89, h: 1.98,
          floorOffset: .29, colour: '#d1d7cf', lites: 3 },
        { kind: 'window', face: 'front', u: .814, w: 3.16, h: 1.20, y: .86,
          style: 'picture', layout: 'triple-vertical', frame: '#e4e7e2', shutters: '#333936' },
        { kind: 'porch', face: 'front', u0: .569, u1: .680, depth: 1.03, roof: 'none',
          material: 'brick', colour: '#866a59', floorOffset: .31, treadWidth: 1.38 },
      ],
    },
  }],
  [719, {
    facade: {
      form: 'ranch', storeys: 1, wall: 'variegated-brick', wallColour: '#8f6b57', wall2: null,
      trim: '#e3ddd1', roof: 'hip', roofMaterial: 'shingle', roofColour: '#77766b', ridge: 'along-street',
      porch: 'none', chimney: 'none', garage: { type: 'none' }, bay: 'none', shrubs: 'row',
    },
    fit: {
      partsFromRoof: true,
      blankFaces: ['front'],
      features: [
        { kind: 'door', face: 'front', u: .51, w: 1.05, h: 2.12, colour: '#ded8cc' },
        { kind: 'window', face: 'front', u: .218, w: 1.20, h: 1.10, y: .91,
          style: 'double-hung', frame: '#e6dfd2' },
        { kind: 'window', face: 'front', u: .37, w: 1.18, h: 1.08, y: .91, style: 'double-hung', frame: '#e6dfd2' },
        { kind: 'window', face: 'front', u: .735, w: 1.25, h: 1.19, y: .82, style: 'double-hung', frame: '#e5ddd1' },
        { kind: 'window', face: 'front', u: .86, w: 1.15, h: 1.17, y: .82, style: 'double-hung', frame: '#e5ddd1' },
      ],
    },
  }],
]);

// LiDAR crown axes around the Forest Drive bend, with the photographed lower branches retained.
export const FOREST_DRIVE_CROWNS = [
  [-235.5, 882.5, 22.99, 7, 12.2, 7.3, 130.6, 5.2],
  [-235.5, 889.5, 20.89, 5.5, 9.2, 5.5, 179.6, 5.3],
  [-214.5, 891.5, 20.92, 9.5, 10.8, 9.7, 57.3, 5.8],
];
