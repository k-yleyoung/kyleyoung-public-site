// Fairview Drive, June 2026 views 0955–0958. Wall positions use the registered
// Missouri orthophoto and the existing 3DEP roof measurements. The photo
// projection supplies the openings, exposed finishes and eave extensions.
const FAIRVIEW_YARD_FIXTURES = [
  { type: 'fairview-yard-fixture', kind: 'trampoline', x: -124.1, z: -523.3, radius: 2.22 },
  { type: 'fairview-yard-fixture', kind: 'practice-net', x: -137.65, z: -534.33 },
];

const WEST_SPLIT_LEVEL = {
  style: {
    source: 'seen', form: 'split-level', storeys: 2, wall: 'brick', wallColour: '#947d69',
    wall2: { material: 'siding', colour: '#d6cdb0', where: 'gables' },
    trim: '#574c40', roofColour: '#6c584a', roofMaterial: 'shingle', porch: 'none',
    garage: { type: 'none' }, chimney: 'none', shrubs: 'none', details: [],
  },
  driveway: {
    material: 'concrete', garage: true,
    path: [[-148.65, -532.41], [-151.31, -532.39], [-154.66, -532.28], [-157.40, -532.22]],
    widths: [5.79, 5.66, 5.59, 5.50],
  },
  fit: {
    floor: 237.33,
    partsFromRoof: true,
    surveyedRoofOutline: true,
    brickVariation: true,
    mailbox: false,
    blankFaces: ['front', 'left', 'right'],
    foundation: { material: 'concrete', colour: '#a1967e' },
    features: [
      { kind: 'cladding', face: 'front', u0: .482, u1: .863, y0: 2.75, y1: 5.02,
        material: 'siding', vertical: true, colour: '#d6cdb0' },
      { kind: 'window', face: 'front', u: .582, w: 1.08, h: 1.38, y: 3.37,
        frame: '#484139', style: 'double-hung', projectingCasing: true, casingWidth: .13 },
      { kind: 'window', face: 'front', u: .760, w: 1.05, h: 1.38, y: 3.37,
        frame: '#494239', style: 'double-hung', projectingCasing: true, casingWidth: .13 },
      { kind: 'window', face: 'front', u: .618, w: 1.92, h: 1.08, y: 1,
        frame: '#574c40', style: 'picture', panes: [2, 1], projectingCasing: true, casingWidth: .08 },
      { kind: 'door', face: 'front', u: .447, w: .86, h: 1.96, floorOffset: .1, colour: '#ded6bf',
        glazedPanel: { frame: '#ded6bf', tint: .32, stile: .10, sill: .12 }, coveredByPorch: true },
      { kind: 'garage-door', face: 'front', u: .773, w: 2.57, h: 1.98, sill: 237.33,
        colour: '#29231e', openDepth: 2.65, wallAt: [-157.36, -530.82] },
      { kind: 'garage-door', face: 'front', u: .925, w: 2.55, h: 2.03, sill: 237.29,
        colour: '#d9d1bb', panels: [4, 4], windows: 4 },
      { kind: 'awning', poly: [[-158.83,-525.38],[-156.81,-525.37],[-156.68,-532.95],[-158.83,-532.98]],
        plane: { origin: [-156.81, -525.37], elevation: 242.37, gradient: [-.085, 0] },
        trim: '#514239', roofColour: '#675246' },
      { kind: 'awning', poly: [[-158.45,-521.47],[-156.93,-521.43],[-156.66,-535.65],[-158.45,-535.68]],
        plane: { origin: [-156.93, -521.43], elevation: 239.68, gradient: [-.15, 0] },
        trim: '#53443a', roofColour: '#6b5749' },
      { kind: 'porch', face: 'front', u0: .345, u1: .512, depth: 1.12, floorOffset: .1,
        roof: 'none', concreteColour: '#9c9179', treadWidth: 1.32 },
      { kind: 'chimney', pos: [-161.97, -524.29], w: .98, d: .70, datum: 237.164, height: 7.11,
        material: 'brick', colour: '#806453', capColour: '#8f7d69' },
      { kind: 'site-wall', poly: [[-155.35,-522.16],[-155.33,-521.95],[-158.58,-521.95],[-158.59,-522.16]],
        height: .39, material: 'stone', colour: '#8b8370', nearOnly: true },
    ],
    planting: [
      { kind: 'hedge', face: 'front', u: .252, out: 1.15, w: 3.9, h: .64, colour: '#3c4930' },
      { kind: 'shrub', face: 'front', u: .530, out: .41, w: .62, h: .43, colour: '#445237' },
    ],
  },
};

function withWestRanch(building) {
  return {
    ...building,
    style: {
      ...building.style,
      source: 'seen', wall: 'siding', wallColour: '#cfc6ad', trim: '#d4c7a8',
      roofColour: '#81715e', porch: 'none', shrubs: 'none',
    },
    fit: {
      ...building.fit,
      brickVariation: false,
      features: [
        ...building.fit.features.filter(feature => !['cladding', 'door', 'porch'].includes(feature.kind)),
        { kind: 'cladding', face: 'front', u0: .257, u1: .485, y0: -.34, y1: 3.6,
          material: 'variegated-brick', colour: '#9a7359', fullHeight: true },
        { kind: 'door', face: 'front', u: .342, w: .96, h: 2.04, floorOffset: .22,
          style: 'round-arch', colour: '#483e31', archColour: '#866347' },
        { kind: 'porch', face: 'front', u0: .293, u1: .403, depth: .71,
          roof: 'none', floorOffset: .21, concreteColour: '#a79b87' },
      ],
    },
  };
}

function withEastRaisedRanch(building) {
  return {
    ...building,
    style: {
      ...building.style,
      roofColour: '#434344', trim: '#363534', wallColour: '#e1e1d8',
      wall2: { material: 'brick', colour: '#d5d0c2', where: 'lower' },
    },
    fit: {
      ...building.fit,
      blankFaces: ['front', 'right'],
      features: [
        ...building.fit.features.filter(feature => !['door', 'garage-door', 'porch'].includes(feature.kind)),
        { kind: 'door', face: 'front', u: .438, w: .92, h: 2.04, colour: '#373633', glass: true, coveredByPorch: true },
        { kind: 'garage-door', face: 'front', u: .785, w: 4.76, h: 2.02, colour: '#373733', panel: 'flush' },
        { kind: 'porch', face: 'front', u0: .04, u1: .535, colour: '#2d2c29', depth: 1.52,
          roof: 'none', columns: 2, postWidth: .134, balusterColour: '#333230',
          deckColour: '#3b3733', railing: true, stepAt: .75, stepRails: true, treadWidth: 1.14 },
        { kind: 'window', face: 'right', u: .34, w: .70, h: .83, y: .74, frame: '#383734', style: 'double-hung' },
        { kind: 'window', face: 'right', u: .78, w: .72, h: .83, y: .74, frame: '#383734', style: 'double-hung' },
      ],
    },
  };
}

function withEastDeck(building) {
  return {
    ...building,
    style: {
      ...building.style, source: 'seen', form: 'raised-ranch', storeys: 1, wall: 'siding',
      wallColour: '#d4cfbc', wall2: { material: 'siding', colour: '#a59f90', where: 'lower' },
      trim: '#b1a99b', roofColour: '#787263', porch: 'none', shrubs: 'none',
    },
    fit: {
      ...building.fit, floor: 241.56, outlineWalls: true, partsFromRoof: true,
      blankFaces: ['back', 'left', 'right'],
      foundation: { material: 'concrete', colour: '#918f80' },
      features: [
        ...building.fit.features,
        { kind: 'window', face: 'back', u: .228, y: .83, w: 1.18, h: 1.06, frame: '#e1dbca', style: 'double-hung' },
        { kind: 'window', face: 'back', u: .378, y: .88, w: 1.79, h: 1.05, frame: '#e1dbca',
          style: 'picture', layout: 'double-vertical' },
        { kind: 'door', face: 'back', u: .674, w: 1.28, h: 1.98, floorOffset: .61,
          colour: '#d9d4c3', double: true, glass: true, coveredByPorch: true },
        { kind: 'window', face: 'back', u: .781, y: .74, w: 1.73, h: 1.08,
          style: 'picture', layout: 'double-vertical', frame: '#ded7c8' },
        { kind: 'porch', face: 'back', u0: .512, u1: .954, depth: 3.93, roof: 'none',
          floorOffset: .63, elevation: .10, deckColour: '#817a66', colour: '#9b9381',
          balusterColour: '#857e70', railing: true, stepAt: .88, stepRails: true, treadWidth: 1.10 },
        { kind: 'window', face: 'right', u: .345, y: .73, w: 1.49, h: .97,
          style: 'picture', layout: 'double-vertical', frame: '#d6d0bf' },
      ],
    },
  };
}

const FITS = new Map([
  [196, { anchor: [-115.1, -565.5], apply: withEastRaisedRanch }],
  [198, { anchor: [-174.2, -547.2], apply: withWestRanch }],
  [216, { anchor: [-110.4, -498.4], apply: withEastDeck }],
  [206, { anchor: [-168.1, -515.9], apply: building => ({
    ...building, ...WEST_SPLIT_LEVEL, style: { ...building.style, ...WEST_SPLIT_LEVEL.style },
  }) }],
]);

// Existing LiDAR returns keep their original IDs. The short plum is recognizable
// from the street, with its surveyed crown fitted to the June silhouette.
const FAIRVIEW_CROWNS = [
  [-155.5, -520.5, 6.68, 3, 3.65, 3.22, 34, 1.20, '#4b5735'],
  [-131.5, -512.5, 20.76, 8, 9.26, 7.69, 29, 4.18, '#46503a'],
  [-110.5, -514.5, 19.12, 7, 8.15, 6.54, 121, 4.70, '#465339'],
  [-114.5, -546.5, 11.48, 5, 5.85, 5.33, 25, 1.91, '#465937'],
  [-155.55, -548.1, 3.45, 2.57, 2.92, 2.23, 20, .71, '#433039'],
];

export function withFairviewDrivePhotoFits(course) {
  if (!course.buildings) return course;
  let changed = false;
  const buildings = course.buildings.map(building => {
    const fit = FITS.get(building.id);
    const [x, z] = building.poly?.[0] ?? [];
    if (!fit || building.kind !== 'house' || !(Math.hypot(x - fit.anchor[0], z - fit.anchor[1]) < .15)) return building;
    changed = true;
    return fit.apply(building);
  });
  if (!changed) return course;
  return {
    ...course,
    buildings,
    features: { ...course.features, fairviewYardFixtures: FAIRVIEW_YARD_FIXTURES },
    treeCrownProfiles: [...(course.treeCrownProfiles ?? []), ...FAIRVIEW_CROWNS],
    photoTrees: [...(course.photoTrees ?? []), [-155.55, -548.1, 3.45, 2.57, 0]],
  };
}
