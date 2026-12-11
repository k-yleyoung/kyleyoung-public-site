const quietSiding = {
  wall: 'siding',
  wall2: null,
  shutters: null,
  porch: 'none',
  chimney: 'none',
  shrubs: 'none',
  garage: { type: 'none' },
};

// The façade details are registered to the existing parcels in map metres.
export const DOWNTOWN_PHOTO_FITS = new Map([
  // Walnut, the hipped two-storey house with the columned veranda (0144–0145).
  [795010023, {
    // USGS 2020 returns separate the upper hip from the porches visible in the 2023 MSDIS
    // orthophoto. Register the enclosed wall inside the roof edge and keep both porches open.
    geometry: {
      poly: [[-78.58, 1386.48], [-78.55, 1398.07], [-67.79, 1398.04], [-67.82, 1386.45]],
      height: 7.77,
      ridge: 12.19,
      roofParts: [{
        c: [-73.19, 1392.26], w: 10.76, d: 11.59, angle: 1.568, type: 'hip', ridgeDir: 1.568,
        datum: 240.993, eave: 7.77, ridge: 12.19, ridgeEnds: [[-73.87, 1392.24], [-73.21, 1392.24]],
      }],
      entryWalk: {
        material: 'concrete', path: [[-56.35, 1392.40], [-58.4, 1392.42], [-61.22, 1392.45]],
        widths: [1.38, 1.36, 1.33],
      },
      entryWalks: [{
        material: 'concrete', path: [[-55.72, 1398.32], [-55.69, 1392.4], [-55.68, 1386.35]],
        widths: [1.35, 1.36, 1.32],
      }],
    },
    facade: {
      ...quietSiding, form: 'two-storey', storeys: 2, wallColour: '#e3dfcd',
      trim: '#eee9db', roofColour: '#747173', windows: 'tall',
    },
    driveway: {
      material: 'gravel', path: [[-49.8, 1401.4], [-56, 1401.3], [-64.7, 1401.3], [-74, 1401.4], [-84.9, 1401.1]],
      widths: [5.7, 6.1, 6.2, 6.2, 5.4],
    },
    fit: {
      floor: 241.72,
      foundation: { height: 0.76, material: 'stone', colour: '#a39e8f' },
      features: [
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.15, w: 0.91, h: 1.59, y: 4.61, panes: [2, 2] },
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.46, w: 0.88, h: 1.57, y: 4.64, panes: [2, 2] },
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.61, w: 0.86, h: 1.58, y: 4.64, panes: [2, 2] },
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.87, w: 0.91, h: 1.62, y: 4.60, panes: [2, 2] },
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.15, w: 1.02, h: 1.60, y: 1.05, panes: [2, 2] },
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.66, w: 1.02, h: 1.57, y: 1.05, panes: [2, 2] },
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.84, w: 0.99, h: 1.60, y: 1.05, panes: [2, 2] },
        { kind: 'door', face: 'front', u: 0.44, w: 1.12, h: 2.38, colour: '#534239', glass: true },
        { kind: 'window', face: 'left', style: 'double-hung', u: 0.21, w: 0.88, h: 1.60, y: 4.60, panes: [2, 2] },
        { kind: 'window', face: 'left', style: 'picture', u: 0.48, w: 1.42, h: 0.34, y: 5.56 },
        { kind: 'window', face: 'left', style: 'double-hung', u: 0.73, w: 0.83, h: 1.63, y: 4.60, panes: [2, 2] },
        { kind: 'window', face: 'left', style: 'double-hung', u: 0.21, w: 0.93, h: 1.55, y: 1.04, panes: [2, 2] },
        { kind: 'window', face: 'left', style: 'double-hung', u: 0.74, w: 2.52, h: 1.60, y: 1.05, layout: 'triple-vertical' },
        { kind: 'door', face: 'left', u: 0.41, w: 1.06, h: 2.36, colour: '#645546' },
        { kind: 'downspout', face: 'left', u: 0.98, colour: '#4d4b47' },
        {
          kind: 'porch', face: 'front', u0: 0.02, u1: 0.98, depth: 3.12,
          wallSpan: [[-67.82, 1386.68], [-67.79, 1397.81]], datum: 240.993, eave: 4.38,
          roof: 'shed', roofRise: 0.24, columns: 8, postShape: 'round', postWidth: 0.25, colour: '#eee9db',
          roofColour: '#79776e', concreteColour: '#a9a396',
          ramp: { side: 'front', at: 0.485, length: 3.48, width: 1.20, deckColour: '#a59d8c' },
        },
        {
          kind: 'porch', face: 'left', u0: 0.28, u1: 0.54, depth: 0.95,
          roof: 'gable', roofRise: 0.70, roofTieIn: 0.45, gableColour: '#e3dfcd', gableMaterial: 'siding',
          columns: 2, postShape: 'round', postWidth: 0.15, colour: '#eee9db', treadWidth: 1.35,
        },
        {
          kind: 'porch', face: 'back', u0: 0.42, u1: 0.83, depth: 7.20, eaveDrop: 0.25,
          datum: 240.993, eave: 4.27, roof: 'shed', roofRise: 0.66, columns: 4, postWidth: 0.15,
          colour: '#ebe7d7', roofColour: '#777570', deckColour: '#b5a78f', railing: [0.08, 0.72],
          balusterColour: '#e7dfca',
        },
        {
          kind: 'dormer', face: 'front', pos: [-68.48, 1391.69], style: 'arched', w: 2.57,
          wallHeight: 1.02, rise: 0.59, ridgeDepth: 2.15, fascia: true, fasciaDepth: 0.12,
          material: 'siding', layout: 'triple-vertical', windowWidth: 0.42, windowHeight: 0.71,
        },
        {
          kind: 'dormer', face: 'left', pos: [-72.82, 1397.74], style: 'arched', w: 2.44,
          wallHeight: 1.04, rise: 0.68, ridgeDepth: 2.60, fascia: true, fasciaDepth: 0.12,
          material: 'siding', layout: 'triple-vertical', windowWidth: 0.42, windowHeight: 0.71,
        },
      ],
    },
  }],
  // Polk south frontage, from the white ramp on the east to the cream cottage (0178–0180).
  [293421511, {
    facade: { ...quietSiding, wallColour: '#deddd5', trim: '#efeee7', roofColour: '#77736b' },
    driveway: {
      material: 'gravel', path: [[-221.5, 1357.5], [-221.4, 1361.3], [-221.2, 1366.4], [-221, 1371.9]],
      widths: [5.1, 4.8, 4.5, 4.4],
    },
    fit: {
      features: [
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.22, w: 0.82, h: 1.15, y: 0.85 },
        { kind: 'door', face: 'front', u: 0.56, w: 0.91, glass: true, colour: '#d8d7cd' },
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.82, w: 1.49, h: 1.17, y: 0.84, layout: 'double-vertical' },
        { kind: 'window', face: 'right', style: 'double-hung', u: 0.30, w: 0.84, h: 1.07, y: 0.88 },
        { kind: 'window', face: 'right', style: 'double-hung', u: 0.45, w: 0.84, h: 1.07, y: 0.88 },
        {
          kind: 'porch', face: 'front', u0: 0.07, u1: 0.92, depth: 2.17,
          roof: 'gable', roofRise: 1.06, gableSiding: true, roofTieIn: 1.25,
          gableColour: '#deddd5', gableMaterial: 'siding', columns: 5, eaveDrop: 0.38, postWidth: 0.12, colour: '#eceae0',
          floorOffset: 0.36, deckColour: '#a39c8a', balusterColour: '#e9e5db', railing: [0.05, 0.92],
          ramp: { side: 'left', length: 4.45, width: 1.10 },
        },
      ],
    },
  }],
  [655242324, {
    facade: { ...quietSiding, wallColour: '#aca291', trim: '#e2dbca', roofColour: '#7c746b' },
    fit: {
      features: [
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.19, w: 1.43, h: 1.26, y: 0.97, layout: 'double-vertical', shutters: '#5c574f' },
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.81, w: 0.95, h: 1.28, y: 0.94, shutters: '#59554c' },
        { kind: 'door', face: 'front', u: 0.48, w: 0.91, h: 2.03, colour: '#544c3e', glazedPanel: { sill: 0.98 } },
        {
          kind: 'porch', face: 'front', u0: 0.31, u1: 0.65, depth: 0.74,
          roof: 'gable', roofRise: 1.21, roofTieIn: 1.45, gableColour: '#aca291', gableMaterial: 'siding',
          columns: 0, colour: '#a39a88', concreteColour: '#beb6a6', floorOffset: 0.12, treadWidth: 1.30,
        },
      ],
    },
  }],
  [808462872, {
    facade: { ...quietSiding, wallColour: '#515354', trim: '#c7c3b7', roofColour: '#655d59' },
    driveway: {
      material: 'concrete', path: [[-255.5, 1357.4], [-255.4, 1361.4], [-255.35, 1367.7]],
      widths: [4.3, 4.0, 3.6],
    },
    fit: {
      features: [
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.26, w: 1.98, h: 1.23, y: 0.96, layout: 'triple-vertical' },
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.64, w: 0.84, h: 1.10, y: 0.92 },
        { kind: 'door', face: 'front', u: 0.76, w: 0.93, h: 2.05, colour: '#574c42' },
        {
          kind: 'porch', face: 'front', u0: 0.52, u1: 0.91, depth: 1.34,
          roof: 'shed', roofRise: 0.36, archRise: 0.30, archesBetweenPosts: true,
          columns: 3, postWidth: 0.15, colour: '#c7c3b7',
          floorOffset: 0.15, treadWidth: 1.30, stepAt: 0.59,
        },
      ],
    },
  }],
  [352127045, {
    facade: { ...quietSiding, wallColour: '#d1c8ae', trim: '#dfd7c2', roofColour: '#7e6f64' },
    fit: {
      features: [
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.17, w: 0.96, h: 1.25, y: 1.07 },
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.42, w: 0.9, h: 1.22, y: 1.04 },
        { kind: 'door', face: 'front', u: 0.78, w: 0.91, h: 2.09, colour: '#594d43' },
        { kind: 'window', face: 'right', style: 'double-hung', u: 0.51, w: 1.17, h: 1.18, y: 0.91, shutters: '#756b59' },
        { kind: 'chimney', at: 'ridge', u: 0.40, colour: '#7e5c4b' },
        {
          kind: 'porch', face: 'front', u0: 0.66, u1: 0.93, depth: 1.03,
          roof: 'shed', roofRise: 0.34, columns: 2, postWidth: 0.12, colour: '#cebea2', stepAt: 0.45,
        },
      ],
    },
  }],
  // Polk at Locust, the pair of sashes visible beside the single south gable window (0180–0181).
  [507764481, {
    facade: { ...quietSiding, wallColour: '#c4c9c8', trim: '#d8d9d2', roofColour: '#72655e' },
    fit: {
      features: [
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.29, w: 1.89, h: 1.40, y: 1.21, panes: [4, 2] },
        { kind: 'window', face: 'front', style: 'double-hung', u: 0.67, w: 0.87, h: 1.43, y: 1.21, panes: [2, 2] },
        { kind: 'gable-vent', face: 'front', u: 0.66, w: 0.28, h: 0.42, y: 3.75, colour: '#969994' },
        { kind: 'door', face: 'right', u: 0.30, w: 0.91, h: 2.09, colour: '#565249' },
        { kind: 'window', face: 'right', style: 'double-hung', u: 0.56, w: 0.92, h: 1.14, y: 1.03 },
        {
          kind: 'porch', face: 'right', u0: 0.04, u1: 0.63, depth: 1.43,
          roof: 'shed', roofRise: 0.41, columns: 4, postWidth: 0.12, colour: '#d3d4c9',
          roofColour: '#72655e', floorOffset: 0.10, stepAt: 0.42,
        },
      ],
    },
  }],
]);
