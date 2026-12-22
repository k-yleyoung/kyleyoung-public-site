// Calhoun Street between Woodward and Broadway. Chillicothe Street References
// 2528-2543; the first listed view is the principal one. Measured footprints
// and roof parts are retained except where the photos contradict the ridge.
// Faces follow the surveyed `front`; where the entrance is on another face
// (corner lots), it is placed on that physical face rather than re-labelling.
// Not fitted: 987175151 (fully screened by the trees in 2532).
import { frontage as chnFrontage, applyStreetFit as chnApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, porch as kitPorch } from './photo-kit.js';

const { white: chnWhite, sash: chnSash, door: chnDoor, lamp: chnLamp, drain: chnDrain,
  porch: chnPorch, cladding: chnCladding, bed: chnBed, bush: chnBush, siding: chnSiding } = chnFrontage;

const chnPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const chnFootpath = path => chnPave(path, path.map(() => 1.0));
const chnLights = (face, us, w = .9, y = .92, h = 1.22, shutters = null) =>
  us.map(u => chnSash(u, w, shutters, y, h, face));
const chnGableLight = (u, w, y, h, face = 'front') => ({ ...chnSash(u, w, null, y, h, face), gable: true });
const chnVent = (u, y, face = 'front') => ({ kind: 'gable-vent', face, u, y, w: .44, h: .48 });
const chnStack = (pos, datum, height, w = .72) => ({ kind: 'chimney', pos, datum, height, w, d: .6,
  material: 'brick', colour: '#8c4a3a', capColour: '#a39f96' });
const chnMetal = (wall, roof) => ({ ...chnSiding(wall, roof), roofMaterial: 'metal', metalPanelWidth: .4 });
const chnRed = '#8a2c2a';
const chnMaroon = '#74302c';
const chnBrown = '#5c4234';

const chnHomes = new Map();
function chnSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) chnHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// North side of Calhoun, from the Woodward corner (2531/2534/2536).
chnSurvey('Calhoun Street', [846.62, 1546.77], [
  // White two-storey frame house on the Woodward corner, reddish-brown
  // shingles. 2528: tall exterior brick chimney centred on the Woodward
  // (west) wall between red-shuttered bays; one-storey north wing with a
  // ribbon of sashes. 2531: Calhoun (south) face with red-shuttered sashes
  // and a small gabled stoop with white columns and a red door at the east end.
  [747167956, [2531, 2528, 2534, 2538], {
    style: { ...chnSiding('#eeeeea', '#5a4039'), form: 'two-storey', storeys: 2 },
    fit: { foundation: { height: .45, material: 'concrete', colour: '#9d9a92' }, parts: sections(3.1252, 241.91, [860.88, 1523.79, 8.3, 9.8, 5.5, 9.3, 'hip', 'd'], [861.97, 1517.12, 6, 8, 2.6, 5.4, 'hip', 'd']) },
    add: [
      
      
      
      
      
      chnDrain(.99),
      // Calhoun face (viewer's left is west).
      chnPorch(.72, .96, 1.6, 'gable', 2, { face: 'right', roofRise: .7, postWidth: .16, colour: chnWhite,
        postColour: chnWhite, deckColour: '#8f8b84', gableMaterial: 'siding', gableColour: '#eeeeea', gableFill: true }),
      chnDoor(.84, '#9c2b2b', .5, 'right'), chnLamp(.74, 'right'),
      ...chnLights('right', [.3], .9, .95, 1.4, chnRed), chnSash(.56, 1.3, chnRed, .95, 1.4, 'right'),
      ...chnLights('right', [.3, .58], .9, 3.04, 1.1, chnRed), chnDrain(.01, 'right'),
      ...chnLights('back', [.3, .7], .9, .95, 1.3), ...chnLights('left', [.5], .9, .95, 1.2),
      chnSash(.08, .8, chnRed, .95, 1.2), chnSash(.17, .8, null, .95, 1.2), chnSash(.25, .8, null, .95, 1.2), chnSash(.34, .8, chnRed, .95, 1.2), chnSash(.53, .9, chnRed, .95, 1.4), chnSash(.89, .9, chnRed, .95, 1.4), chnSash(.53, .9, chnRed, 3.4, 1.3), chnSash(.89, .9, chnRed, 3.4, 1.3), chnDrain(.43), 
      chnStack([856.68, 1523.91], 241.475, 10.4),
      { kind: 'dormer', face: 'front', pos: [860.07, 1517.15], style: 'hip', w: 1.3, wallHeight: .8, rise: .5 }],
    entryWalk: chnFootpath([[863.3, 1529.7], [863.3, 1534.1], [863.3, 1538.6]]),
    outline: [[865.72, 1514.26], [865.81, 1519.76], [865.61, 1519.76], [865.74, 1527.66], [856.24, 1527.82], [856.11, 1519.92], [858.21, 1519.89], [858.12, 1514.39]],
  }],
]);

chnSurvey('Calhoun Street', [870.35, 1545.03], [
  // Ranch under a pale grey standing-seam roof (2534/2535). Beige vinyl over
  // a red-brick wainscot; paired sash west, half-glazed door with a lantern,
  // triple window, then a paired sash east of a dark post. Stepping-stone
  // walk angling south-east to the sidewalk.
  [1008324865, [2534, 2535, 2538], {
    style: chnMetal('#cfc6ad', '#9aa0a1'),
    fit: { foundation: { height: .22, material: 'concrete', colour: '#9a968c' } },
    add: [chnCladding(0, 1, 'brick', '#8c4b3b', 1.0),
      chnSash(.18, 1.5, null, 1.05, 1.15), chnDoor(.38, '#e9e6dc', .45), chnLamp(.33),
      chnSash(.53, 1.9, null, 1.05, 1.15), chnSash(.86, 1.5, null, 1.05, 1.15),
      chnPorch(.33, .72, 1.4, 'none', 1, { postWidth: .14, colour: '#3b3a38', deckColour: '#9b978e' }),
      chnVent(.5, 3.7, 'left'), chnVent(.5, 3.7, 'right'),
      chnDrain(.01), chnDrain(.99), ...chnLights('left', [.4]), ...chnLights('right', [.35, .7]),
      ...chnLights('back', [.25, .7])],
    planting: [chnBed(.2, 2.6, .6, 4, '#c9b25a', .45)],
    entryWalk: chnPave([[874.4, 1530.6], [875.2, 1534.5], [876.6, 1538.6]], [.8, .8, .8]),
  }],
]);

chnSurvey('Calhoun Street', [900.62, 1544.6], [
  // Cream vinyl hip-roof ranch, brown shingles, maroon shutters, low brick
  // base (2534/2535/2536). Door toward the west beside the concrete drive,
  // shuttered paired window and singles east; big rounded shrub at the
  // east corner and a low clipped hedge.
  [15582259, [2536, 2535, 2534, 2538], {
    style: chnSiding('#e6dcb8', '#6f6152'),
    fit: { foundation: { height: .3, material: 'concrete', colour: '#9b978d' } },
    add: [chnCladding(0, 1, 'brick', '#86584a', .55),
      chnSash(.08, .8, chnMaroon, .95, 1.2), chnDoor(.22, '#5a3a2c', .5), chnLamp(.17),
      chnSash(.42, .9, chnMaroon, .95, 1.25), chnSash(.62, 1.55, chnMaroon, .95, 1.25),
      chnSash(.86, .9, chnMaroon, .95, 1.25),
      chnDrain(.01), chnDrain(.99), ...chnLights('left', [.4]), ...chnLights('right', [.35, .7]),
      ...chnLights('back', [.2, .5, .8])],
    planting: [chnBush(.97, 2.2, 2.0, '#3f5c2c', 1.2), chnBush(.5, 3.2, .8, '#466430', .7),
      chnBed(.75, 2.4, .5, 4, '#d77a8c', .4)],
    driveway: chnPave([[884.1, 1521.5], [884.1, 1530], [884.2, 1539.3]], [3, 3, 3.2]),
  }],
  // Small white gable cottage facing Broadway (east). 2536: Calhoun gable
  // with two brown-shuttered sashes, a striped vent hood and stone base, with
  // the flat carport wing west and a gravel drive. 2540: railed porch under
  // the eave on the Broadway face, awninged sashes, walk east to Broadway.
  [256632049, [2536, 2540, 2543], {
    style: chnSiding('#ecebdf', '#5f6566'),
    fit: { foundation: { height: .5, material: 'stone', colour: '#7f7062' } },
    add: [chnPorch(.06, .62, 1.6, 'shed', 3, { railing: true, roofRise: .3, postWidth: .12, colour: chnWhite,
        postColour: chnWhite, roofColour: '#5f6566', deckColour: '#8d877d' }),
      chnSash(.16, .85, null, .95, 1.2), chnDoor(.42, chnWhite, .45), chnLamp(.36),
      chnSash(.56, .85, null, .95, 1.2), chnSash(.86, .8, null, .95, 1.1),
      // Calhoun (south) gable: viewer's left is west, main block from u .3.
      chnSash(.51, .82, chnBrown, .95, 1.2, 'left'), chnSash(.8, .82, chnBrown, .95, 1.2, 'left'),
      chnVent(.65, 2.74, 'left'),
      chnDrain(.01), chnDrain(.69), ...chnLights('right', [.45]), ...chnLights('back', [.3, .7], .87, .79, 1.08)],
    planting: [chnBush(.62, 1.0, .7, '#557236', 3.4), chnBed(.3, 2.0, .5, 3, '#e3c25a', .4)],
    entryWalk: chnFootpath([[914.3, 1524.3], [919.2, 1524.3], [925.0, 1524.3]]),
    driveway: chnPave([[904.3, 1524.6], [904.3, 1531.4], [904.5, 1539.4]], [2.8, 2.8, 3], 'gravel'),
  }],
  // White outbuilding-like cottage under a blue standing-seam roof (2539/2537).
  // The Calhoun gable is blank apart from the meter and vent; the east front
  // is not in frame, so its door and sashes are inferred and kept plain.
  [718940138, [2539, 2537, 2541], {
    style: chnMetal('#eeeee8', '#5c80a8'),
    fit: { foundation: { height: .28, material: 'concrete', colour: '#a19e95' }, blankFaces: ['right'] },
    add: [chnSash(.22, .9), chnDoor(.5, chnWhite, .45), chnLamp(.44), chnSash(.78, .9),
      chnVent(.5, 3.4, 'right'), chnVent(.5, 3.4, 'left'), chnDoor(.9, chnWhite, .5, 'back'),
      chnDrain(.01), chnDrain(.99), ...chnLights('back', [.3, .6]),
      kitPorch(.36, .64, 1.2, 'gable', 2, { roofRise: .7, colour: '#eeeee8', gableMaterial: 'siding', gableColour: '#eeeee8', roofColour: '#5c80a8' })],
    planting: [chnBush(.04, 1.3, 1.1, '#4d6b33', .9)],
  }],
]);

// South side of Calhoun, north fronts (2533/2530).
chnSurvey('Calhoun Street', [870.35, 1545.03], [
  // White gable-front cottage, brown shingles, maroon awning sashes on both
  // sides. Gabled entry porch with white posts on the east half, brick steps,
  // walk straight to the sidewalk.
  [558740915, [2533, 2530, 2537, 2539], {
    style: chnSiding('#efefe9', '#7b6a58'),
    fit: { foundation: { height: .38, material: 'concrete', colour: '#9a968d' } },
    add: [chnPorch(0, .47, 1.7, 'gable', 2, { roofRise: .8, postWidth: .13, colour: chnWhite,
        postColour: chnWhite, deckColour: '#8a5a48', gableMaterial: 'siding', gableColour: '#efefe9', gableFill: true }),
      chnSash(.11, .8, null, .95, 1.2), chnDoor(.42, chnWhite, .45), chnLamp(.34),
      chnSash(.66, .8, null, .95, 1.2), chnDrain(.01), chnDrain(.99),
      ...chnLights('left', [.3, .68]), ...chnLights('right', [.3, .68]).map(f => ({ ...f, awning: { colour: '#8a7568' } })), ...chnLights('back', [.5])],
    planting: [chnBush(.02, 1.4, 1.2, '#4a6834', .9), chnBed(.8, 1.8, .5, 3, '#d9d36a', .4)],
    entryWalk: chnFootpath([[886.4, 1563.0], [886.4, 1557.2], [886.4, 1551.4]]),
  }],
]);

chnSurvey('Calhoun Street', [846.62, 1546.77], [
  // Beige two-storey foursquare at Woodward, grey-brown shingles and a brick
  // chimney (2530/2533). Its shed-roof entry porch and brown-shuttered sashes
  // face Calhoun (north, viewer's left is east); a tall hedge fills the corner.
  [293335930, [2530, 2533], {
    style: { ...chnSiding('#d6c9a6', '#6e6a62'), form: 'two-storey', roofColour: '#8a7a63' },
    fit: { foundation: { height: .5, material: 'concrete', colour: '#9a968c' }, parts: sections(3.1382, 240.88, [864.47, 1569.24, 11.3, 9.6, 6.5, 9.2, 'hip']) },
    add: [chnPorch(.03, .4, 2.0, 'shed', 3, { face: 'left', roofRise: .35, postWidth: .14, colour: chnWhite,
        postColour: chnWhite, roofColour: '#6e6a62', deckColour: '#8d877d' }),
      chnDoor(.22, '#6a4a38', .45, 'left'), chnLamp(.3, 'left'),
      chnSash(.6, .9, chnBrown, 1.0, 1.35, 'left'), chnSash(.86, .9, chnBrown, 1.0, 1.35, 'left'),
      ...chnLights('left', [.2, .5, .86], .9, 3.6, 1.2, chnBrown),
      chnStack([865.0, 1569.2], 240.521, 9.8),
      ...chnLights('front', [.3, .72], .9, 1.0, 1.35, chnBrown),
      ...chnLights('front', [.3, .72], .9, 3.6, 1.2, chnBrown),
      ...chnLights('right', [.3, .7], .9, 1.0, 1.3), ...chnLights('back', [.4], .9, 3.6, 1.2),
      chnDrain(.01), chnDrain(.99), chnDrain(.01, 'left'),
      chnPorch(.02, .98, 2.6, 'shed', 3, { face: 'right', roofRise: .35, railing: true, postWidth: .12, colour: '#9a7a58', postColour: '#9a7a58',
        roofColour: '#8a7a63', deckColour: '#9a7a58', stepAt: .06 })],
    planting: [chnBush(.1, 2.6, 2.2, '#3f5d2c', 1.3), chnBush(.5, 2.0, 1.6, '#456331', 1.1)],
    outline: [[869.25, 1563.57], [869.29, 1574.87], [859.69, 1574.9], [859.65, 1563.6]],
  }],
  // White two-storey house west of Woodward (2529). The ridge runs north-south
  // with the gable to Calhoun (paired upper sash, attic light), not across
  // as the scan suggested; the east (Woodward) side carries two bays and the
  // inferred side door. Concrete foundation, mulched bed along the gable.
  [947556994, [2529], {
    style: chnSiding('#eeeeea', '#55595c'),
    fit: { foundation: { height: .5, material: 'concrete', colour: '#a6a39a' },
      parts: [{ c: [830.7, 1526.7], w: 10.8, d: 9.7, angle: 3.13, type: 'gable', ridgeDir: 3.13,
        eave: 5.6, ridge: 9, datum: 241.592 }] },
    add: [chnSash(.25, .9, null, 1.0, 1.4), chnSash(.64, 1.4, null, 1.0, 1.4),
      chnSash(.25, .9, null, 3.5, 1.2), chnSash(.64, .9, null, 3.5, 1.2),
      chnDoor(.88, chnWhite, .45), chnLamp(.81),
      chnSash(.46, 1.4, null, 1.0, 1.4, 'left'), chnSash(.46, 1.3, null, 3.5, 1.2, 'left'),
      chnGableLight(.46, .55, 6.6, .7, 'left'), chnGableLight(.5, .55, 6.6, .7, 'right'),
      ...chnLights('right', [.3, .7], .9, 1.0, 1.3), ...chnLights('back', [.3, .7], .9, 3.5, 1.2),
      chnDrain(.01), chnDrain(.99)],
    planting: [chnBed(.3, 3.0, .6, 4, '#e2a04f', .45)],
    entryWalk: chnFootpath([[836.2, 1522.6], [838.8, 1522.6], [841.4, 1522.6]]),
  }],
]);

export const calhounPhotoIds = [...chnHomes.keys()];

export function calhounPhotoFit(b) {
  const spec = chnHomes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit?.streetReference) return b;
  const revised = chnApplyStreetFit(b, spec);
  return revised === b ? b : revised;
}
