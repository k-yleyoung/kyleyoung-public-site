// West-side homes and garages, round two (Walnut, Bryan, Dickinson, Mansur,
// Polk, Directory, Irvin Place, Westport and Woodrow), fitted to Chillicothe
// Street References in the December 20 second pass. The first listed view of
// each building is the photo its render was compared against from the same
// pano. Measured outlines, roof parts and fronts are kept; fit.parts replaces
// the scanned roof only where the photos plainly show another form. u runs
// from the viewer's left while facing each wall (left wall: from the back
// corner, right wall: from the front corner).
import { frontage as w2Frontage, applyStreetFit as w2ApplyStreetFit } from './neighborhood-photo-fits.js';

const { white: w2White, sash: w2Sash, door: w2Door, drain: w2Drain, porch: w2Porch } = w2Frontage;

const w2Siding = (wallColour, roofColour, trim = w2White) => ({ wall: 'siding', wallColour, roofColour, trim });
const w2Base = (material, colour, height) => ({ foundation: { height, material, colour } });
// `face` is honoured here; frontage.bush always plants on the front.
const w2Shrub = (u, w, h, colour = '#4b6a31', out = .92, face = 'front') => ({ kind: 'shrub', u, w, h, colour, out, face });
const w2Vent = (u, y, face = 'front', w = .45, h = .5) => ({ kind: 'gable-vent', face, u, y, w, h, colour: w2White });
const w2Stack = (pos, aboveRoof, colour = '#8c4a3a', material = 'brick', w = .62, d = .56) => ({ kind: 'chimney', pos,
  aboveRoof, w, d, material, colour, capColour: '#8f8b84' });
const w2Shutters = (colour, u, w, y, h, face) => ({ ...w2Sash(u, w, colour, y, h, face), panes: [1, 2] });
// An unglazed door: an open doorway or a steel side door.
const w2Plain = (u, colour, face = 'front', w = .92, h = 2.03) => ({ kind: 'door', u, face, colour, w, h, plain: true });
const w2Unglazed = f => (f.plain ? { glazedPanel: null } : null);
// An open bay whose cavity runs `depth` metres into the outline from `wallAt`.
const w2Bay = (u, w, h, wallAt, depth, colour = '#3b3936') =>
  ({ kind: 'garage-door', u, w, h, face: 'front', colour, wallAt, openDepth: depth, panels: [1, 1] });
// A roof part in world metres: w along compass heading `angle`, d across it.
const w2Part = (type, c, w, d, angle, datum, eave, ridge, ridgeDir = angle) =>
  ({ c, w, d, angle, type, ridgeDir, eave, ridge, datum, continuous: true });

const w2Homes = new Map();
function w2Survey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (w2Homes.has(id)) throw new Error('dec20b west: ' + id + ' listed twice');
    w2Homes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// ---- Dickinson Street, from the 818 Dickinson position (59).
w2Survey('Dickinson Street', [-408.23, 1480.18], [
  // White lap-sided house under light grey shingles: a low front gable to
  // the east and a taller pyramid roof behind it, an open front porch on
  // white posts, a twin pair and two single tall sashes down the north wall
  // behind a low board fence (59; the west half is behind the fitted house
  // next door, and the east front is estimated from the oblique view).
  [288353898, [59], {
    style: w2Siding('#eceeec', '#a2a3a1'),
    fit: { ...w2Base('block', '#9a968e', .45), parts: [
      w2Part('gable', [-419.77, 1514.51], 4.0, 8.26, 1.755, 233.46, 3.53, 5.4),
      w2Part('hip', [-423.02, 1513.90], 8.26, 8.26, 1.755, 233.46, 3.53, 6.45),
      w2Part('gable', [-429.99, 1512.59], 6.7, 8.26, 1.755, 233.46, 3.53, 5.6)] },
    add: [w2Porch(.12, .88, 2.0, 'shed', 3, { colour: w2White, postWidth: .14, roofRise: .5, roofColour: '#a2a3a1',
        deckColour: '#a9a59c', concreteColour: '#a9a59c', stepAt: .5 }),
      w2Door(.5, '#efefea', .45),
      w2Sash(.2, .8, null, .55, 1.6), w2Sash(.8, .8, null, .55, 1.6),
      ...[.03, .068].map(u => ({ ...w2Sash(u, .45, null, .55, 1.7, 'right'), panes: [1, 2] })),
      ...[.265, .53].map(u => ({ ...w2Sash(u, .75, null, .55, 1.7, 'right'), panes: [1, 2] })),
      w2Drain(.005, 'right'),
      { kind: 'board-fence', path: [[-421.26, 1508.51], [-426.5, 1507.5]], height: 1.25, colour: '#6f5f4f' }],
  }],
]);

// ---- Bryan Street, the 1500 block, from the 1532 Bryan position (63).
w2Survey('Bryan Street', [-623.92, 1275.01], [
  // Victorian gable-front cottage in pale grey-blue lap siding with white
  // trim: two tall sashes under the north gable, a porch on white posts at
  // the north-east corner, a tall sash on the west wall and a steep west
  // cross gable with a white double attic window, a brick chimney near the
  // north end of the ridge. Its fish-scale gable shingles are not modelled
  // (63; the lower west wall is behind the fitted house at 1530).
  [612518157, [63], {
    style: w2Siding('#d9e0e2', '#9a9286', '#f4f4ef'),
    fit: { ...w2Base('stone', '#a39d92', .55), parts: [
      w2Part('gable', [-590.16, 1295.28], 11.671, 8.491, -.013, 233.43, 3.97, 6.33),
      w2Part('gable', [-592.3, 1295.54], 4.4, 4.27, 1.5578, 233.43, 3.97, 6.3)] },
    add: [{ ...w2Sash(.41, .72, null, .85, 1.85), panes: [1, 2] }, { ...w2Sash(.59, .72, null, .85, 1.85), panes: [1, 2] },
      w2Vent(.5, 4.8, 'front', .4, .45),
      w2Porch(.72, 1.0, 1.8, 'shed', 2, { face: 'left', colour: '#f4f4ef', postWidth: .14, roofRise: .4,
        roofColour: '#9a9286', deckColour: '#a39d92', concreteColour: '#a39d92', stepAt: .7 }),
      w2Door(.86, '#f2f2ec', .45, 'left'),
      { ...w2Sash(.152, .75, null, .8, 1.7, 'right'), panes: [1, 2] },
      { ...w2Sash(.492, .45, null, 3.75, .95, 'right'), gable: true, panes: [1, 2] },
      { ...w2Sash(.545, .45, null, 3.75, .95, 'right'), gable: true, panes: [1, 2] },
      w2Stack([-590.16, 1291.6], 1.0, '#9c5f4a'), w2Drain(.005, 'right')],
  }],
]);

// ---- Mansur Street, from the 333 Mansur position (682, 683).
w2Survey('Mansur Street', [-171.63, 2042.39], [
  // White lap-sided cottage under light grey shingles: a steep main gable
  // to the south-south-east with a small attic vent and a tall sash, a low
  // enclosed rear porch with windows at the west end, and a lower front wing
  // whose gable faces the street, sheltering a porch on white posts beside
  // the door; brick chimney behind the ridge (683; 682 at the far edge).
  [278392225, [683, 682], {
    style: w2Siding('#eceeee', '#b6b2a8'),
    fit: { ...w2Base('block', '#8e8a84', .3), parts: [
      w2Part('gable', [-191.67, 2009.42], 8.49, 5.24, 2.758, 235.32, 3.05, 5.0),
      w2Part('gable', [-187.07, 2007.58], 4.68, 8.49, 1.187, 235.32, 2.9, 4.15),
      w2Part('flat', [-194.66, 2010.64], 1.23, 8.49, 1.187, 235.32, 2.75, 2.75)] },
    add: [w2Sash(.07, .6, null, .85, 1.1, 'left'), w2Sash(.19, .65, null, .85, 1.1, 'left'),
      { ...w2Sash(.4, .8, null, .8, 1.45, 'left'), panes: [1, 2] }, w2Vent(.37, 3.85, 'left', .35, .45),
      w2Door(.665, '#efefea', .45, 'left'), w2Sash(.745, .6, null, .85, 1.25, 'left'),
      w2Porch(.8, .99, 1.6, 'shed', 2, { face: 'left', colour: w2White, postWidth: .16, roofRise: .35, roofColour: '#b6b2a8',
        deckColour: '#9f9a91', concreteColour: '#9f9a91', stepAt: .5 }),
      w2Stack([-191.4, 2007.7], .9, '#8a4a3a'), w2Drain(.58, 'left')],
    planting: [w2Shrub(.52, 1.2, .8, '#4f6d30', .7, 'left')],
  }],
]);

// ---- Walnut Street garages along the alley, from the Walnut Street panos.
w2Survey('Walnut Street', [-44.43, 1886.47], [
  // Cream vinyl-sided garage under a brown shingle gable, its eave side to
  // the west with one open white-cased doorway; the vehicle door faces the
  // unseen east side (1147, 1148).
  [1042230945, [1147, 1148], {
    kind: 'garage',
    style: w2Siding('#e4e0cd', '#977b62'),
    add: [w2Plain(.605, '#2c2824', 'front', 1.0, 2.05), w2Drain(.02), w2Drain(.98)],
  }],
]);
w2Survey('Walnut Street', [-43.89, 1916.69], [
  // White vinyl-sided garage under a pale grey shingle gable: a blue steel
  // side door and two small high horizontal windows on the west side, a
  // downspout on the south gable end (1151).
  [459288268, [1151], {
    kind: 'garage',
    style: w2Siding('#e8e9e6', '#a3a4a2'),
    add: [w2Plain(.205, '#3f58a0', 'front', .9, 2.0),
      { ...w2Sash(.378, 1.05, null, 1.45, .55), panes: [2, 1] }, { ...w2Sash(.825, 1.0, null, 1.45, .55), panes: [2, 1] },
      w2Drain(.06, 'right')],
  }],
]);
w2Survey('Walnut Street', [-47.32, 1811.12], [
  // Garage with dark slate panelling up to a white header and a pale grey
  // gable above; its west end, the only wall in view past the house in
  // front, holds a white-framed sliding glass door (1139, 1138).
  [889037666, [1139, 1138], {
    kind: 'garage',
    style: { wall: 'siding', wallColour: '#cdd0cd', trim: '#ecece6' },
    add: [{ kind: 'cladding', face: 'left', u0: 0, u1: 1, material: 'siding', colour: '#2e343b', y0: -.08, y1: 2.25 },
      { kind: 'door', u: .3, w: 1.4, h: 2.05, face: 'left', double: true, glass: true, colour: '#ecece6' }],
  }],
]);

// ---- Polk Street, from the 1128 Polk position (180).
w2Survey('Polk Street', [-238.91, 1352.29], [
  // Grey corrugated steel shelter with closed sides, open across its south
  // end (180; the east side is partly behind the fitted house next door).
  [400008718, [180], {
    kind: 'garage',
    style: { wall: 'metal', wallColour: '#8e9396', roofMaterial: 'metal', roofColour: '#8b9093', trim: '#8e9396' },
    fit: { blankFaces: ['left', 'right', 'back'] },
    add: [w2Bay(.5, 5.2, 1.85, [-259.12, 1346.34], 5.0)],
  }],
]);

// ---- Directory Street, from the 1309 Directory position (831, 832).
w2Survey('Directory Street', [-335.15, 2004.38], [
  // Flat-roofed steel carport with a pale sage fascia and dark sage panel
  // sides, open across its south front, behind a chain-link fence and two
  // arborvitae (832, 831).
  [217690178, [832, 831], {
    kind: 'garage',
    style: { wall: 'metal', wallColour: '#4b5a4d', roofMaterial: 'metal', roofColour: '#93a493', trim: '#a4b3a2' },
    fit: { blankFaces: ['left', 'right', 'back'] },
    add: [w2Bay(.5, 7.0, 2.08, [-372.14, 1985.26], 4.6, '#34352f')],
  }],
]);

// ---- Irvin Place, from the Irvin Place position (895).
w2Survey('Irvin Place', [-1017.25, 1910.05], [
  // Cream vinyl ranch under a brown hip roof: on the north side two sashes
  // between black shutters, a dark bronze metal pergola over the concrete
  // patio between them, and one more shuttered sash on the set-back west
  // wing (895).
  [1668263039, [895], {
    style: w2Siding('#ddd4b6', '#6e5d52', '#ece9df'),
    add: [w2Shutters('#2a2a2a', .394, .9, 1.0, 1.45, 'right'), w2Shutters('#2a2a2a', .579, .95, 1.0, 1.4, 'right'),
      w2Shutters('#2a2a2a', .913, .8, 1.05, 1.2, 'right'),
      w2Porch(.43, .69, 2.6, 'none', 2, { face: 'right', surveyedSupports: true, colour: '#4a4038', postColour: '#4a4038',
        postTrim: false, postWidth: .1, archRise: .08, returnArm: { colour: '#4a4038', width: .1, height: .14 },
        floorOffset: -1, concreteColour: '#b4afa6' }),
      w2Drain(.005, 'right')],
  }],
]);

// ---- Westport Road, from the 1904 Westport position (877-880).
w2Survey('Westport Road', [-1245.54, 1245.5], [
  // White vinyl ranch under a dark grey hip roof, seen from behind across a
  // white three-rail fence: a back door on a railed wooden stoop, a raised
  // wooden deck on the west bump-out, a high sash at the south end and two
  // small sashes on the north end (877, 878).
  [78409697, [877, 878], {
    style: w2Siding('#ecebe6', '#6c6b68'),
    add: [w2Door(.13, '#f0efea', .45, 'back'),
      w2Porch(.08, .22, 1.8, 'none', 0, { face: 'back', railing: true, railPattern: 'open', colour: '#6b5a48',
        deckColour: '#7a6650', stepAt: .5 }),
      w2Porch(.5, .6, 2.4, 'none', 0, { face: 'back', railing: true, railPattern: 'open', colour: '#7d5f46',
        deckColour: '#7d5f46', skirt: 'lattice', skirtColour: '#6b5a48', stepAt: .5 }),
      w2Sash(.9, .75, null, 1.2, 1.0, 'back'),
      w2Sash(.62, .6, null, 1.3, .8, 'right'), w2Sash(.7, .6, null, 1.3, .8, 'right')],
  }],
  // Cream lap-sided ranch under a taupe shingle gable: its east gable end
  // holds one sash between dark red shutters and an attic vent; the front is
  // hidden by parked travel trailers and keeps its generated openings (880).
  [70774274, [880, 879], {
    style: w2Siding('#e6deba', '#8a7a6a'),
    add: [w2Shutters('#5a2a1e', .5, .72, .95, 1.15, 'right'), w2Vent(.5, 3.4, 'right', .45, .4)],
  }],
]);

// ---- Woodrow Avenue, from the 372 Woodrow position (43, 44).
w2Survey('Woodrow Avenue', [-761.76, 1958.68], [
  // Red-brown brick ranch under a brown hip roof, mostly behind trees: on
  // the north side a wide sash pair, a narrow sash and a wide sash in white
  // frames (43, 44).
  [263886450, [43, 44], {
    style: { wall: 'brick', wallColour: '#7a4636', roofColour: '#6b5446', trim: '#ece9e0' },
    add: [{ ...w2Sash(.475, 1.8, null, .9, 1.1, 'right'), panes: [2, 2] }, w2Sash(.655, .6, null, .9, 1.1, 'right'),
      { ...w2Sash(.862, 1.6, null, .9, 1.2, 'right'), panes: [2, 2] }],
  }],
]);

// Skipped targets, each checked against its listed views:
// - Hidden by trees in every current view: Walnut 73201669, 780498833 (1093),
//   387063945 (1128); Polk 738140443, 129590376 (804; 66-69 m in 309);
//   Directory 72606482 (829, 832); Irvin 1544231432, 1708315507 (privacy
//   fence and trees, 893-896); Westport 823002800 (purple-leaf tree, 539,
//   540); Jennings 166651734.
// - Behind fitted neighbours: Walnut 544630455 (1145); Mansur 335971465
//   (682, 683); Dickinson 974774379 (57, 58); 97129355 (54, 55; a tree in
//   49); Polk 799501468, 474134463 (180, 181); Dickinson 553603176, behind
//   the yellow awninged cottage 988634452 (residential-photo-fits.js) in 60.
// - Walnut 978: a translucent greenhouse on a block knee wall seen through a
//   maple (1094); roof and footprint fit not readable.
// - Mansur 491358712: the north front is mostly behind a large trunk (681,
//   680) and its roof form (cross gable or the scanned east-west gable)
//   cannot be settled from the slivers in view.
// - Webster 605372570: only half the front at the frame edge behind an
//   ornamental tree (49); 55 sees the back at 62 m.
// - 2013 imagery only: Jennings Place 252589620, Jennings Avenue 1065162055,
//   546982438, 393527020, 1626259057.

export const dec20bWestPhotoIds = [...w2Homes.keys()];

export function dec20bWestPhotoFit(b) {
  const spec = w2Homes.get(b?.id);
  if (!spec || b.walnutRow || b.fit?.streetReference) return b;
  if (b.kind !== (spec.kind ?? 'house')) return b;
  const revised = w2ApplyStreetFit(b, { amend: w2Unglazed, ...spec });
  return revised === b ? b : revised;
}

export const dec20bWestPass = {
  name: 'west-side Chillicothe (round two)',
  fit: dec20bWestPhotoFit,
};
