// 11th Street from Maple west to Easton, and the north end of Easton.
// Chillicothe Street References, 2382-2410. The first view listed is the
// principal one. Measured outlines and roof fits are kept. Only roofs that
// the photos show plainly are corrected (the duplex cross gable and the
// gable on the small Easton porch house). 708289095 is not fitted: frame
// 2386 shows a cleared lot with only a slab. 357217706 is seen only past
// 45 m, outside the street fit's distance guard.
import { frontage as nmFrontage, applyStreetFit as nmApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white: nmWhite, coal: nmCoal, sash: nmSash, door: nmDoor, lamp: nmLamp,
  drain: nmDrain, garage: nmGarage, porch: nmPorch, cladding: nmCladding, bed: nmBed,
  bush: nmBush, row: nmRow, siding: nmSiding, brick: nmBrick } = nmFrontage;

const SOUTH = Math.PI;
const umber = '#7a5638';
const deckWood = '#7c5f45';
const pave = (path, widths, material = 'concrete') => ({ path, widths, material });
const footpath = path => pave(path, path.map(() => 1.05));
const lights = (face, us, w = .92, y = .92, h = 1.24) => us.map(u => nmSash(u, w, null, y, h, face));
const gableLight = (u, w, y, h, shutters = null, face = 'front') => ({ ...nmSash(u, w, shutters, y, h, face), gable: true });
const gableVent = (u, y, face = 'front') => ({ kind: 'gable-vent', face, u, y, w: .46, h: .5 });
const stack = (pos, datum, height, w = .72) => ({ kind: 'chimney', pos, datum, height, w, d: .6,
  material: 'brick', colour: '#94503d', capColour: '#a9a69c' });
const part = (c, w, d, angle, datum, eave, ridge, ridgeDir, type = 'gable') =>
  ({ c, w, d, angle, datum, eave, ridge, ridgeDir, type, continuous: true });
const metal = (wall, roof) => ({ ...nmSiding(wall, roof), roofMaterial: 'metal' });

const nmHomes = new Map();
function nmSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) nmHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// Maple at 11th. 1.5-storey vinyl house under a grey standing-seam roof.
// Brown board shutters on both gable levels. West front behind the oak.
nmSurvey('11th Street', [812.31, 1006.69], [
  [449954380, [2382], {
    style: metal('#a9aba4', '#6a7073'),
    fit: { foundation: { height: .46, material: 'concrete', colour: '#8f8c84' }, parts: sections(-3.14, 245.01, [830.64, 1025.72, 10, 5.9, 2.6, 5.6, 'gable', 'd', { eaves: [2.6, 2.9], ridgeAt: [830.79, 1026.02], continuous: true }], [824.84, 1024.71, 8, 6.1, 3.7, 5.95, 'gable', 'w', { stepWalls: true }], [829.09, 1024.72, 3.2, 2.6, 4.3, 5.65, 'gable', 'w', { stepWalls: true }], [826.33, 1029.61, 2.2, 3.1, 2.9, 4.1, 'shed', 'd', { eaves: [4.1, 2.9] }]), wallEaves: 'split' },
    add: [nmSash(.36, .84, umber, .86, 1.31), { ...nmSash(.77, .95, umber, 3.55, 1.3, 'left'), gable: true }, nmSash(.77, .95, umber, .8, 1.45, 'left'), { ...nmSash(.45, .85, umber, 3.35, 1.2, 'left'), gable: true, wallAt: [829.09, 1023.12] },
      nmDoor(.66, nmWhite, .42), nmLamp(.72), nmPorch(.58, .76, 1.25, 'none', 0, { deckColour: '#9a978e' }),
      nmSash(.88, .84, umber, .86, 1.31), nmDrain(.015), nmDrain(.985),
      ...lights('right', [.32, .7], .86, .98, 1.3), ...lights('left', [.2], .86, .7, 1.15)],
    planting: [nmBush(.12, 1.7, 1.4, '#3f5a2f', 1.1), nmBush(.94, 1.3, 1.1, '#4a6334', 1.0)],
  }],
]);

// Maple Street. East front: double garage on the south, a board-and-batten
// front gable, then the main block. Stone pilaster at the garage jamb.
nmSurvey('Maple Street', [698.93, 1035.13], [
  [56405436, [2389, 2387, 2393], {
    style: nmSiding('#d5c8b1', '#9b9b95'),
    fit: { foundation: { height: .34, material: 'concrete', colour: '#a8a294' }, parts: sections(-0.0108, 244.67, [673.78, 1029.12, 9.9, 14.1, 2.35, 5.7, 'gable', 'd', { continuous: true }], [672.66, 1031.78, 5.4, 8.6, 4.3, 5.6, 'shed', 'd', { eaves: [4.3, 5.65], stepWalls: true }], [679.8, 1030.76, 3.9, 6.1, 2.3, 4.3, 'gable', 'd'], [677.41, 1036.33, 7.6, 11, 2.75, 2.95, 'flat']), wallEaves: 'split' },
    add: [{ ...nmGarage(.265, 5.2, '#bcae98'), h: 2.15 }, nmLamp(.075), nmLamp(.44),
      { ...nmCladding(.45, .475, 'brick', '#8c6f58', 2.1), face: 'front' },
      { ...nmCladding(.48, .7, 'siding', '#d9ccb5', 2.2), vertical: true, face: 'front' },
      nmDoor(.585, '#8b7760', .32), nmSash(.8, .72, null, .78, 1.24),
      nmSash(.905, .86, null, .78, 1.24), nmDrain(.792), nmDrain(.985),
      ...lights('left', [.4, .62], .9, .8, 1.22), ...lights('right', [.4, .75], .9, .8, 1.22)],
    planting: [nmBush(.6, .8, 2.2, '#2f4a2a', 1.0), nmBed(.83, 4.6, 1.5, 7, '#e2b5c4', 1.1)],
    driveway: pave([[696.3, 1037.1], [690.2, 1037.1], [683.6, 1037.1]], [5.6, 5.4, 5.3]),
  }],
]);

// North side of 11th, west of Maple. White ranch with a red brick chimney,
// west garage, wooden entry deck and a painted block foundation.
nmSurvey('11th Street', [642.68, 1006.14], [
  [481134152, [2396, 2388, 2394], {
    style: nmSiding('#eef0ec', '#8d9296'),
    fit: { foundation: { height: .55, material: 'concrete', colour: '#7f8c9b' }, parts: sections(1.5662, 244.91, [668.79, 980.32, 8.9, 11.7, 3, 4.95, 'gable', 'd'], [663.98, 979.09, 8.1, 8.4, 3, 5], [657.08, 979.32, 6.1, 8, 2.3, 4.3]) },
    add: [{ ...nmGarage(.16, 4.6, nmWhite), h: 2.1 }, nmSash(.42, 1.5, null, 1.1, 1.1),
      nmDoor(.505, nmWhite, .55),
      nmPorch(.44, .53, 1.85, 'none', 0, { railing: true, stepRails: true, stepRailColour: deckWood,
        colour: deckWood, deckColour: deckWood }),
      nmSash(.62, 1.0, null, .98, 1.12), nmSash(.93, 1.0, null, .98, 1.12),
      stack([664.03, 978.79], 244.68, 6.75),
      nmDrain(.012), nmDrain(.535), nmDrain(.99),
      ...lights('left', [.3, .7]), ...lights('right', [.35, .75])],
    planting: [nmBush(.985, 1.6, 1.7, '#466a35', 1.4)],
    driveway: pave([[658.6, 1002.48], [658.6, 994.8], [658.7, 984.2]], [4.4, 4.2, 4.2]),
    outline: [[654.01, 975.44], [660.01, 975.41], [660.01, 974.91], [673.11, 974.45], [673.26, 986.15], [664.36, 986.19], [664.35, 983.19], [654.05, 983.34]],
  }],
  // South side. Grey duplex with the vertical-siding centre gable, black
  // shutters, two wood ramps, and the east unit's recessed carport bay.
  [585479337, [2395, 2401, 2403], {
    style: nmSiding('#d4d7d5', '#7f7b71'),
    fit: { partsFromRoof: false, foundation: { height: .3, material: 'concrete', colour: '#a19f97' }, parts: [
      part([645.9, 1030.6], 23.4, 11.2, 1.59, 244.439, 2.8, 5.4, 1.59),
      part([647.3, 1030.4], 10.4, 11.2, 1.59, 244.439, 2.8, 5.45, .019)] },
    add: [nmDoor(.07, '#3c3b3d', .3), nmPorch(.012, .125, 1.35, 'none', 0, { colour: '#3e3d3f' }),
      nmPorch(.125, .215, 1.6, 'none', 0, { railing: true, colour: deckWood, deckColour: deckWood }),
      nmSash(.19, .9, null, 1.0, 1.0),
      { ...nmCladding(.222, .662, 'siding', '#dadddb', 2.6), vertical: true, face: 'front' },
      nmSash(.32, 2.29, nmCoal, .87, 1.21), nmSash(.535, 2.29, nmCoal, .87, 1.21),
      gableLight(.44, .5, 3.45, .5), nmDoor(.675, nmWhite, .32), nmLamp(.72),
      nmPorch(.665, .77, 1.5, 'none', 0, { railing: true, colour: deckWood, deckColour: deckWood }),
      nmPorch(.805, .992, 2.95, 'shed', 2, { postWidth: .14, roofRise: .25, colour: nmWhite, concreteColour:'#aaa79c' }),
      nmDoor(.86, nmWhite, .3), nmDrain(.222), nmDrain(.662), nmDrain(.995),
      ...lights('left', [.5], .9, 1.0, 1.0), ...lights('right', [.5], .9, 1.0, 1.0)],
    planting: [nmBush(.97, 2.2, 1.5, '#4f6b35', 1.6), nmBed(.4, 1.2, .6, 3, '#e6c64e', .6),
      nmBed(.765, 1.4, .8, 4, '#d9665f', 2.1)],
    driveway: pave([[636.32, 1010.42], [636.24, 1015.6], [636.5, 1022.05]], [3.4, 3.22, 3.2]),
    entryWalk: footpath([[638,1021.4],[641.9,1021.7],[641.9,1023.42]]),
  }],
]);

// 11th at Easton, north side. 2397 sees both fronts; 2402 the brick corner.
nmSurvey('11th Street', [613.44, 1006.21], [
  [78180668, [2397, 2402, 2394], {
    style: nmSiding('#e6dfca', '#867c72'),
    fit: { foundation: { height: .38, material: 'concrete', colour: '#a29d90' }, parts: sections(1.5662, 244.6, [634.23, 981.55, 12.6, 9.4, 2.9, 5.25], [625.68, 981.59, 4.9, 9.4, 2.6, 4.9], [638.94, 984.73, 3.2, 3.8, 2.9, 4.25, 'gable', 'd']) },
    add: [{ ...nmGarage(.13, 2.6, nmWhite), h: 2.05 }, nmLamp(.215),
      nmSash(.43, 2.05, '#5d636b', .88, 1.2), nmDoor(.6, nmWhite, .4), nmLamp(.635),
      nmSash(.885, .92, '#5d636b', .92, 1.28),
      stack([627.0, 981.3], 244.334, 6.6), nmDrain(.006), nmDrain(.735), nmDrain(.994),
      ...lights('left', [.35, .7]), ...lights('right', [.4])],
    planting: [nmBush(.97, 1.2, 1.0, '#4d6a36', 1.0)],
    driveway: pave([[625.6, 1002.46], [625.6, 996.2], [625.6, 986.9]], [3.3, 3.1, 3.1]),
    entryWalk: footpath([[633.9, 1002.5], [633.8, 996.5], [633.7, 987.0]]),
    outline: [[623.21, 976.9], [640.51, 976.82], [640.55, 986.62], [637.35, 986.63], [637.35, 986.23], [623.25, 986.3]],
  }],
  // The source puts the front on Easton. The photos show the south-facing
  // red gable, entry and flat-roofed garage on 11th.
  [417848899, [2402, 2397], {
    front: SOUTH,
    style: nmBrick('#9b4b3b', '#aab0ae'),
    fit: { foundation: { height: .3, material: 'concrete', colour: '#a09c92' } },
    add: [{ ...nmCladding(0, .4, 'siding', '#a8443a', 2.46, 1.98), face: 'front' },
      { ...nmCladding(.4, 1, 'siding', '#e4dccb', 3.11), face: 'front' },
      nmSash(.12, 1.3, null, .9, 1.02), nmSash(.27, 1.3, null, .9, 1.02),
      nmDoor(.47, '#5b3d2d', .42), nmLamp(.505), nmSash(.6, 1.5, null, .95, 1.05),
      { ...nmGarage(.865, 2.6, nmWhite), h: 2.1 }, nmDrain(.005), nmDrain(.4), nmDrain(.995),
      ...lights('left', [.45], .95, .95, 1.15), ...lights('right', [.5], .95, .95, 1.15)],
    planting: [nmBush(.02, 1.6, 1.3, '#4f7036', 1.2), nmBed(.2, 2.6, .8, 5, '#e3a352', .7),
      ...nmRow([.68, .72], .9, 1.1, '#7d8a4a', .7)],
    driveway: pave([[618.6, 1002.51], [618.6, 996.6], [618.5, 987.9]], [3.2, 3.0, 3.0]),
  }],
]);

// Easton Street from the 11th corner, frames 2403/2404.
nmSurvey('Easton Street', [593.19, 1026.58], [
  // Low mid-century gable to Easton with the clerestory band under the rake
  // and the open carport along the south wall.
  [845271306, [2403, 2401, 2395], {
    style: nmSiding('#e5e4d9', '#3e4548'),
    fit: { foundation: { height: .28, material: 'concrete', colour: '#a3a198' } },
    add: [...[.29, .43, .57, .71].map(u => gableLight(u, 1.15, 2.33, .36)),
      nmSash(.62, .95, null, 1.3, .68), nmSash(.79, .95, null, 1.3, .68),
      nmPorch(.02, .55, 3.2, 'shed', 4, { face: 'right', postWidth: .12, roofRise: .15, colour: '#e4e3d8',
        roofColour: '#3e4548', soffit: true }),
      nmDoor(.3, nmWhite, .3, 'right'), nmLamp(.34, 'right'), nmDrain(.01), nmDrain(.99),
      ...lights('left', [.3, .65], 1.1, 1.3, .7)],
    planting: [nmBush(.2, 1.7, 1.15, '#4b6838', 1.0), nmBush(.42, 1.9, 1.2, '#46612f', 1.05),
      nmBed(.08, 1.6, .75, 4, '#e8ecf0', .6)],
    driveway: pave([[596.98, 1040.4], [600.6, 1040.3], [606.6, 1040.2]], [3.1, 3.0, 3.0]),
  }],
  // Two-storey white frame block with a low grey metal roof on block footings.
  [1066043372, [2404], {
    style: metal('#ebe9e4', '#a5a8a5'),
    fit: { foundation: { height: .52, material: 'concrete', colour: '#bdb9ae' } },
    add: [nmSash(.13, .72, null, 3.72, 1.0), nmSash(.13, .72, null, .98, 1.25),
      nmSash(.58, .76, null, .98, 1.25), nmSash(.58, .76, null, 3.72, 1.0),
      nmDoor(.84, nmWhite, .52), nmLamp(.9), nmPorch(.77, .92, 1.25, 'none', 0, { deckColour: '#a8a59c' }),
      nmDrain(.01), nmDrain(.99), ...lights('left', [.3, .7], .78, 3.72, 1.0),
      ...lights('left', [.5], .78, .98, 1.2), ...lights('right', [.35, .7], .78, .98, 1.2)],
  }],
  // Small white gable cottage. Gabled entry porch at the south end with
  // stained railings and a black-shuttered window north of it.
  [955589448, [2404, 2410], {
    style: nmSiding('#f0efea', '#606366'),
    fit: { partsFromRoof: false, foundation: { height: .42, material: 'concrete', colour: '#9f9c94' },
      parts: [part([565.6, 1053.9], 8.7, 8.2, 1.618, 244.752, 2.3, 5.4, 1.618)] },
    add: [nmPorch(.02, .42, 1.9, 'gable', 2, { roofRise: 1.0, railing: true, colour: deckWood,
      deckColour: '#6d5440', postColour: deckWood, gableMaterial: 'siding', gableColour: nmWhite }),
      nmDoor(.22, '#7a5a3f', .45), nmSash(.72, .86, nmCoal, .8, 1.2), gableVent(.5, 3.7),
      nmDrain(.985), ...lights('left', [.5], .86, .92, 1.2), ...lights('right', [.4], .86, .92, 1.2)],
    planting: [nmBush(.92, 1.1, .9, '#4b6635', .9)],
    entryWalk: footpath([[590.0, 1056.6], [581.4, 1056.5], [572.3, 1056.4]]),
  }],
]);

// Easton north of 11th, west side. Grey siding behind the street trees.
nmSurvey('Easton Street', [593.62, 1006.61], [
  [655153298, [2399, 2404], {
    style: nmSiding('#afb4b2', '#565e57'),
    fit: { foundation: { height: .4, material: 'concrete', colour: '#9d9a92' } },
    add: [nmDoor(.12, nmWhite, .45), nmLamp(.18), nmPorch(.05, .2, 1.2, 'none', 0, { deckColour: '#a5a29a' }),
      nmSash(.34, 1.25, null, .92, 1.18), nmSash(.75, 1.0, null, .92, 1.18), nmDrain(.015), nmDrain(.985),
      ...lights('left', [.35, .7]), ...lights('right', [.5])],
    planting: [nmBush(.5, 1.4, 1.2, '#4a6634', 1.0)],
  }],
]);

export const northmaplePhotoIds = [...nmHomes.keys()];

export function northmaplePhotoFit(b) {
  const spec = nmHomes.get(b?.id);
  if (!spec || b.kind !== 'house' || b.fit?.streetReference || !b.roofParts?.length) return b;
  const base = Number.isFinite(spec.front) ? { ...b, front: spec.front } : b;
  const revised = nmApplyStreetFit(base, spec);
  return revised === base ? b : revised;
}
