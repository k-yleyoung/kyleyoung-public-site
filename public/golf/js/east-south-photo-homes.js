// Southeast homes (Reynard, Herriman, St Paul, Orchard, Turner, Milwaukee,
// Brunswick, Lily, Cherry and neighbouring streets), fitted to Chillicothe
// Street References. The first listed view of each house is the principal one,
// compared against a render from the same camera. Houses keep their measured
// footprints; where the photos show cross gables or wings that the scan merged
// into one roof, fit.parts gives the revised sections (the measured roofParts
// stay on the building). u runs from the viewer's left facing each wall
// (left wall: from the back corner, right wall: from the front corner).
// Several "houses" in this part of town are steel shops or garages; they get
// metal walls, metal roofs and blank faces where the photos show none.
//
// Not fitted (evidence in local/streetview-dec12/east-south):
//  533443682 Reynard - 0790 is cropped at the eaves; only the ridge shows.
//  1042226868 Herriman - corrected to a mobile home by herriman-bungalows.
//  348810989 Orchard - a 33 x 28 m two-part hall (blue block, red metal roof,
//    taller brick and red steel block behind); needs a commercial fit.
//  892812594 Orchard - long multi-part house only seen obliquely at 22-34 m.
//  619297124 Collier - the footprint does not match the garage and wing the
//    photos show (open garage across the end, long low side).
//  494613366, 813146142 Collier; 895627684 Gale; 516958877 Edgerton;
//    373537229, 80654899 Hill/Wise - 22-34 m away, behind trees or seen
//    only in a sliver; not attempted in this pass.
//  The remaining Mechanic/Easton, Linn/Mack, Chicago, Martin, Henry,
//    Waples/Liberia, Slack, Shagbark and single-view targets were not
//    reached in this pass (time), not because they are unclear.
//  Outbuildings in targets.json (garages, sheds, carport) are left to the
//    generator; this pass only takes kind 'house'.
import { frontage as esFrontage, applyStreetFit as esApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, porch as kitPorch, sash as kitSash, gableLight, door as kitDoor, overhead, boards } from './photo-kit.js';

const { white: esWhite, sash: esSash, door: esDoor, lamp: esLamp, drain: esDrain, porch: esPorch,
  picture: esPicture, garage: esGarage, cladding: esCladding, siding: esSiding } = esFrontage;

const esMetal = (wall, roof, trim = esWhite, panel = .42) => ({ ...esSiding(wall, roof, trim), roofMaterial: 'metal', metalPanelWidth: panel });
const esBase = (height, colour = '#9c988f', material = 'concrete') => ({ foundation: { height, material, colour } });
const esPave = (path, width, material = 'concrete') => ({ path, widths: path.map(() => width), material });
const esVent = (u, y, face = 'front', w = .42, h = .46) => ({ kind: 'gable-vent', face, u, y, w, h, colour: esWhite });
const esGableLight = (u, w, y, h, face = 'front') => ({ ...esSash(u, w, null, y, h, face), gable: true });
const esFramed = (u, w, y, h, face = 'front', shutters = null, frame = esWhite) => ({ ...esSash(u, w, shutters, y, h, face), frame });
// A pent roof or hood on no posts: a world outline and a plane through
// [x, z] at an absolute elevation, rising by gradient per metre east and south.
const esPent = (poly, origin, elevation, gradient, roofColour, trim = esWhite, roofMaterial) =>
  ({ kind: 'awning', poly, plane: { origin, elevation, gradient }, roofColour, trim, ...(roofMaterial ? { roofMaterial } : {}) });
const esStack = (pos, datum, height, w = .6, colour = '#8c4f3e') => ({ kind: 'chimney', pos, datum, height, w, d: .56,
  material: 'brick', colour, capColour: '#8f8b84' });
// A roof section from world bounds on a nearly north-south / east-west grid. `angle` is the
// scan heading of the building; w runs along it (north-south), d across it.
// ridge: 'ns' runs the ridge along w, 'ew' across it.
function esBox([x0, z0], [x1, z1], datum, eave, ridge, type = 'gable', run = 'ns', angle = 0) {
  return { c: [+((x0 + x1) / 2).toFixed(2), +((z0 + z1) / 2).toFixed(2)], angle, w: +Math.abs(z1 - z0).toFixed(2),
    d: +Math.abs(x1 - x0).toFixed(2), datum, eave, ridge, type, ridgeDir: run === 'ns' ? angle : +(angle + Math.PI / 2).toFixed(3) };
}

const esHomes = new Map();
function esSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) esHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// Reynard Street, the 400 block, from the 0789-0792 position (July 2023 imagery).
esSurvey('Reynard Street', [973.08, 1915.77], [
  // Weathered white lap-sided T-cottage on a grey block foundation, grey-brown
  // shingles. A west gable to the street with one shuttered window; an enclosed
  // porch in the south-west corner (bare wood door, a pair of sash, one more
  // sash round the corner); a tall south cross gable with a window over an AC
  // unit, and a lower lean-to wing at the back with one small window.
  [971255622, [789, 792], {
    style: esSiding('#e6e6e1', '#6c6964', '#efefea'),
    fit: { ...esBase(.55, '#8a857b', 'block'), outlineWalls: false, parts: [
      esBox([983.6, 1895.2], [990.4, 1899.9], 233.79, 3.1, 5.2, 'gable', 'ew', .029),
      esBox([986.0, 1895.2], [990.4, 1902.95], 233.79, 3.1, 5.2, 'gable', 'ns', .029),
      esBox([983.6, 1899.9], [986.0, 1902.95], 233.79, 2.55, 3.0, 'hip', 'ns', .029),
      esBox([990.4, 1890.4], [995.6, 1903.05], 233.79, 2.7, 4.2, 'gable', 'ew', .029),
      esBox([986.8, 1890.4], [990.4, 1895.2], 233.79, 2.7, 4.0, 'gable', 'ew', .029),
    ] },
    add: [esSash(.595, .98, '#4c5660', .8, 1.5), { ...esDoor(.861, '#6a5643', 1.6), w: .82 },
      esFramed(.932, .52, .75, 1.35, 'front', null, '#6f767a'), esFramed(.978, .5, .75, 1.35, 'front', null, '#6f767a'),
      esSash(.146, .8, null, .8, 1.35, 'right'), esSash(.402, .75, null, 1.25, 1.3, 'right'),
      esSash(.613, .45, null, 1.05, 1.25, 'right'), esDrain(.39), esDrain(.01, 'right')],
  }],
  // White lap-sided cottage under green shingles: the scanned north-south
  // gable with a west cross gable at the south end, whose tall sash sits under
  // a green pent hood with a small attic light above; an enclosed porch under
  // a low shed roof on the north half: one sash, a wide pair, a white storm
  // door; a red board and one sash on the north wall.
  [345232009, [789, 790], {
    style: esSiding('#e9e9e4', '#6f7d6a', '#eeeeea'),
    fit: { ...esBase(.55, '#8f5544', 'brick'), parts: sections(-3.139, 234.0, [988.24, 1924.53, 5.4, 8.2, 3, 4.7, 'gable', 'w', { roofColour: '#6f7d6a' }], [988.03, 1927.88, 3.9, 8.6, 3.05, 4.95, 'gable', 'd', { roofColour: '#5d5b57' }], [983.34, 1924.27, 3.9, 1.6, 2.3, 2.8, 'shed', 'w', { eaves: [2.8, 2.3], roofColour: '#83705f' }]), wallEaves: 'split', roofOutline: [[992.35, 1921.84], [992.33, 1929.84], [983.73, 1929.82], [983.74, 1926.22], [982.54, 1926.22], [982.55, 1922.32], [984.15, 1922.32], [984.15, 1921.82]] },
    add: [esSash(.114, .5, null, .5, 1.4), esFramed(.301, 1.6, .38, 1.5, 'front', null, '#eeeeea'),
      { ...esDoor(.47, '#f0f0ec', .55), w: .8 },
      
      esSash(.894, .98, null, .55, 1.65), esGableLight(.8, .3, 3.2, .5),
      esPent([[984.06, 1927.0], [984.0, 1929.6], [983.5, 1929.6], [983.56, 1927.0]], [984.03, 1928.3], 237.05, [.5, 0], '#566b4d'),
      esSash(.41, .45, null, .7, 1.2, 'left'), { ...esCladding(.76, .8, 'wood', '#9c2f2c', 2.2, .4), face: 'left' }],
    outline: [[992.15, 1922.04], [992.13, 1929.64], [983.93, 1929.62], [983.94, 1926.12], [982.74, 1926.12], [982.75, 1922.42], [984.15, 1922.42], [984.15, 1922.02]],
  }],
]);

// Reynard Street, north of 415, seen past the big elm in 0792.
esSurvey('Reynard Street', [973.08, 1915.77], [
  // Dark red-brown sided house under a light green standing-seam gable with
  // the ridge east-west; a long porch across the south side on dark posts
  // with a white lattice skirt and white steps at the east end (0792; the
  // west half is behind the elm).
  [390474417, [792], {
    style: esMetal('#5d3d34', '#8db08a', '#ecece6', .45),
    fit: esBase(.5, '#8d8a83'),
    add: [esPorch(.03, .99, 2.4, 'shed', 5, { face: 'left', postColour: '#4a3a33', colour: '#4a3a33', postWidth: .14,
        roofColour: '#8db08a', roofRise: .4, skirt: 'lattice', skirtColour: '#efefea', deckColour: '#8f8a82', stepAt: .06 }),
      esSash(.757, .8, null, .95, 1.1, 'left'), { ...esDoor(.93, '#efefea', .5, 'left'), w: .85 },
      esSash(.35, .9, null, .95, 1.2, 'left'), esSash(.55, .9, null, .95, 1.2, 'left')],
  }],
]);

// Herriman Street at the 211 corner, from the 0294-0298 position.
esSurvey('Herriman Street', [814.81, 1986.1], [
  // White lap-sided cottage, dark grey shingles. A front gable to Herriman
  // with a louvred vent over a large black-shuttered window; the side-gabled
  // body beside it is cut back for an inset porch on square white posts: a
  // black door behind a white storm door, a lantern, a black-shuttered pair;
  // dark stained steps with rails; a low lean-to at the east end; black base.
  [408699711, [297, 3101, 3103, 3106], {
    entryWalk:esPave([[820.8,1980.17],[820.62,1978.59],[817.27,1975.43],[817.23,1973.21]],.96),
    style: esSiding('#efefeb', '#4c4e51', '#f3f3ef'),
    fit: { ...esBase(.45, '#3d3d3d'), outlineWalls: false, parts: sections(1.5462, 231.58, [817.38, 1967.96, 11.9, 6.7, 2.5, 4.5], [813.93, 1970.35, 4.7, 5.9, 2.45, 4.15, 'gable', 'd']) },
    add: [
      
      
      
      
      esDrain(.995),
      esSash(.2, .9, '#1f2022', .65, 1.35), esVent(.2, 3.05, 'front', .32, .48), { ...esDoor(.49, '#1f2022', 1.05), w: .86 }, { ...esLamp(.55), y: 1.85 }, { ...esSash(.71, 1.7, '#1f2022', .62, 1.25), panes: [2, 2] },
      esPorch(.4, 1, 1.85, 'shed', 3, { postColour: '#f3f3ef', colour: '#f3f3ef', postWidth: .13, roofColour: '#4c4e51', roofRise: .55, eave: 2.05, datum: 231.58, railing: true, balusterColour: '#1f2022',
        postFlags: [{ at: .957 }], deckColour: '#4b4038', stepAt: .94, stepRails: true, stepRailColour: '#f3f3ef' }),
      esSash(.22, .94, '#1f2022', .63, 1.18, 'left'), esSash(.46, .81, '#1f2022', .98, .78, 'left'), esSash(.805, .92, '#1f2022', .66, 1.2, 'left')],
    outline: [[811.45, 1964.86], [823.14, 1964.57], [823.31, 1971.17], [816.21, 1971.34], [816.25, 1973.14], [811.65, 1973.26]],
  }],
  // Periwinkle lap-sided house under a white standing-seam hip, with a lower,
  // nearly flat hipped wing at the north end. West wall: a low slider, a white
  // half-glazed door, a white entry box with its own window, a small window
  // and a tall sash. South wall: a white panel, a high small window, the door
  // under a white metal hood on two thin posts, and a sash (0294, 0297).
  [618996035, [294, 297, 298, 3110, 3111], {
    entryWalk:esPave([[850.08,1966.32],[845.6,1965.68],[840.17,1965.53]],.81),
    style: esMetal('#a7c1e6', '#e0e3e2', '#f2f2ee', .45),
    fit: { ...esBase(.2, '#a3a098'), outlineWalls: false, parts: [
      esBox([829.85, 1964.5], [838.95, 1971.55], 231.289, 3.0, 5.5, 'hip', 'ns', .017),
      esBox([829.8, 1959.8], [838.85, 1964.5], 231.289, 2.85, 3.35, 'hip', 'ew', .017),
    ] },
    add: [{ ...esSash(.1, .8, null, 1.05, .5, 'back'), panes: [2, 1] }, { ...esDoor(.19, '#f2f2ee', 1.0, 'back'), w: .85 },
      { ...esCladding(.248, .352, 'siding', '#f4f4f0', 2.25), face: 'back' }, esSash(.3, .62, null, 1.15, .5, 'back'),
      esSash(.61, .62, null, 1.1, .82, 'back'), esSash(.85, .72, null, .6, 1.45, 'back'), esDrain(.985, 'back'),
      { ...esCladding(.11, .3, 'siding', '#f4f4f0', 1.35), face: 'left' }, esSash(.33, .5, null, 1.5, .42, 'left'),
      { ...esDoor(.49, '#eeeeea', .9, 'left'), w: .85 },
      esPorch(.38, .79, 1.3, 'shed', 2, { face: 'left', postColour: '#f2f2ee', colour: '#f2f2ee', postWidth: .08,
        roofColour: '#e0e3e2', roofRise: .3, deckColour: '#a9a49a' }),
      esSash(.75, .6, null, 1.0, 1.0, 'left'),
      // 3110 and 3111 show a second, smaller hood on the Woodward side.
      esSash(.177,.71,null,.62,1.43),esSash(.337,.72,null,.66,1.4),
      {...esDoor(.493,'#d4dbdc',.87),w:.86},esLamp(.578),
      esPorch(.411,.594,1.24,'gable',2,{colour:esWhite,postWidth:.075,roofRise:.38,
        stepAt:.48,deckColour:'#90867e',roofColour:'#dddede',stepRails:true}),
      esSash(.733,1.02,null,.94,.95),esSash(.866,.83,null,.83,1.11),esDrain(.943),
      {kind:'yard-bin',c:[842.36,1963.14]},
      {kind:'yard-shrub',c:[843.89,1963.12],width:1.08,height:.75,colour:'#586e38'}],
  }],
  // White double-wide. The street gable is blank (0295, 3100). The west
  // side has dark shutters (3098), the east a raised lattice deck (3105).
  [282559732, [295, 296, 3098, 3100, 3104, 3105], {
    style: { ...esSiding('#edece7', '#777675', '#f3f3ef'), form: 'mobile', storeys: 1, roofMaterial: 'shingle' },
    fit: { floor: 230.99, blankFaces: ['front'], foundation: { material: 'metal', colour: '#e7e7e2', height: .6 } },
    add: [esDrain(.02), esDrain(.98), esSash(.164, 1.04, '#39443c', .93, 1.07, 'right'),
      esSash(.509, 1.76, '#39443c', .9, 1.1, 'right'), esSash(.83, 1.01, '#39443c', .89, 1.15, 'right'),
      esPorch(.359, .646, .38, 'gable', 0, { face: 'right', roofOnly: true, gableSiding: true, roofRise: .54 }),
      esSash(.807, .78, null, .67, 1.38, 'left'), esSash(.599, .69, null, 1.23, .66, 'left'),
      { ...esDoor(.293, '#e9e7dc', .74, 'left'), floorOffset: .6 }, esLamp(.22, 'left'),
      esPorch(.154, .434, 1.94, 'none', 0, { face: 'left', floorOffset: .6, colour: '#66432f', railing: true,
        railPattern: 'lattice', deckColour: '#75503c', skirt: 'lattice', stepAt: .514, stepRailColour: '#5e412d' }),
      { kind: 'yard-bin', c: [815.31, 2009.41] }],
  }],
  // Grey-green lap-sided hip-roofed house with brown-grey shingles, in the
  // shade of two big maples: a tall white-trimmed window and a smaller one
  // on the long west side (0295).
  [465893242, [295, 294], {
    style: esSiding('#7f8f8f', '#6e665d', '#eeeeea'),
    fit: esBase(.35, '#8e8a83'),
    add: [esSash(.131, .8, null, .4, 1.6, 'right'), esSash(.487, .72, null, 1.05, 1.0, 'right')],
  }],
]);

// St Paul Street at Second, from the 0624-0626 position.
esSurvey('St Paul Street', [1232.37, 2222.04], [
  // Pale cream single-wide with a white standing-seam gable and dark green
  // fascia; a full porch along the St Paul side on grey posts under a white
  // metal roof: a narrow window, a dark window, the white door, two more
  // windows; the yard is crowded with toys and furniture (0625).
  [143374682, [625, 626], {
    style: { ...esMetal('#e8e0c2', '#e3e4e0', '#3e6b4a', .4), form: 'mobile', storeys: 1 },
    fit: { foundation: { material: 'metal', colour: '#cfcabb', height: .55 } },
    add: [esSash(.27, .35, null, .9, 1.0, 'right'), esFramed(.427, .62, .55, 1.1, 'right', null, '#3d3a35'),
      { ...esDoor(.534, '#efefea', .9, 'right'), w: .8 }, esSash(.655, 1.0, null, .78, .85, 'right'),
      esSash(.825, .95, null, .72, .9, 'right'),
      esPorch(.38, .98, 2.0, 'shed', 6, { face: 'right', postColour: '#9b9b95', colour: '#9b9b95', postWidth: .1,
        roofColour: '#e3e4e0', roofRise: .25, deckColour: '#8e8a82' })],
  }],
  // Greige vinyl single-wide under a low white roof, its long side to
  // St Paul with three windows and one more in the north end (0624).
  [1067252257, [624], {
    style: { ...esMetal('#a7a294', '#e6e6e2', '#ecece8', .4), form: 'mobile', storeys: 1 },
    fit: { foundation: { material: 'metal', colour: '#d7d4cb', height: .75 }, parts: [
      { c: [1215.1, 2255.9], w: 20.9, d: 4.6, angle: 2.84, eave: 3.2, ridge: 3.6, type: 'gable', ridgeDir: 2.84, datum: 233.823 },
    ] },
    add: [esSash(.274, .75, null, .95, 1.0), esSash(.504, 1.2, null, .95, 1.0), esSash(.667, 1.2, null, .95, 1.0),
      esSash(.33, .6, null, .95, .8, 'right')],
  }],
  // White vinyl house with its gable end to the north; a stained wood deck
  // with rails on the west side before the door (0624, past a street tree).
  [540645042, [624], {
    style: esSiding('#f0f0ec', '#8d8e8c', '#f3f3ef'),
    fit: esBase(.4, '#a3a098'),
    add: [{ ...esDoor(.2, '#f0f0ec', .9), w: .85 },
      esPorch(.08, .34, 2.4, 'none', 0, { railing: true, railPattern: 'open', colour: '#7a5a3e', deckColour: '#7a5a3e',
        stepAt: .85, stepRails: true }),
      esDrain(.99, 'left')],
  }],
]);

// Orchard Street, 500 block, from the 514 Orchard position (0841-0844).
esSurvey('Orchard Street', [1273.49, 1802.63], [
  // White-painted cottage under dark brown-grey shingles: the side-gabled
  // body holds an enclosed porch (a band of windows, the open door over a
  // stoop with black iron rails); a front gable at the south end with mint
  // green gable siding, a louvred vent and a pair of sashes (0843).
  [63270349, [843], {
    style: { ...esSiding('#e9e8e2', '#7a736c', '#f1f1ed'), wall2: { material: 'siding', colour: '#a9cbb8', where: 'gables' } },
    fit: { ...esBase(.2, '#a19d95'), parts: sections(0.0132, 241.05, [1257.03, 1805.83, 12.6, 9.1, 2.65, 4.15], [1260.98, 1802.48, 5.8, 5.1, 2.75, 3.75, 'gable', 'd']), roofOutline: [[1252.4, 1812.07], [1252.57, 1799.47], [1263.57, 1799.61], [1263.49, 1805.41], [1261.59, 1805.39], [1261.5, 1812.19]] },
    add: [{ ...esPicture(.29, 1.95, 1.05, 1.2), panes: [3, 1] }, { ...esDoor(.49, '#3a3733', .45), w: .85 },
      esPorch(.38, .55, 1.1, 'none', 0, { railing: true, colour: '#1f1f1f', deckColour: '#9a968e', stepAt: .5,
        stepRails: true, stepRailColour: '#1f1f1f' }),
      esSash(.726, .82, null, .95, 1.3), esSash(.8, .82, null, .95, 1.3), esVent(.76, 3.1, 'front', .34, .44),
      esDrain(.01)],
    outline: [[1252.6, 1811.77], [1252.76, 1799.77], [1263.26, 1799.91], [1263.19, 1805.11], [1261.19, 1805.08], [1261.1, 1811.88]],
  }],
  // Tan vinyl single-storey house with light brown shingles, its gable end
  // to the south: a window in the gable end, the door near the south corner
  // and two windows along the east side, a small wood deck at the far end
  // (0844, past the neighbour's pickup).
  [862721754, [844], {
    style: esSiding('#bdb49f', '#a48a6c', '#efefea'),
    fit: esBase(.5, '#a39d92'),
    add: [esSash(.5, .9, null, 1.0, 1.0, 'left'), { ...esDoor(.09, '#efefea', .3), w: .85 },
      esSash(.46, .9, null, .85, 1.05), esSash(.72, .9, null, .85, 1.05),
      esPorch(.78, .97, 1.8, 'none', 0, { railing: true, colour: '#8a6c4c', deckColour: '#8a6c4c', stepAt: .1 })],
  }],
]);

// Turner Street at the 225 corner (0817-0820). The 790061950 footprint sits
// about 1.8 m north-west of the cottage in both views; openings are placed
// on the footprint's own faces.
esSurvey('Turner Street', [1176.42, 2070.28], [
  // White lap-sided front-gable cottage under a sage green standing-seam
  // roof with a brick chimney just behind the front gable; a full-width
  // porch on square white posts under a low green shed roof; two sashes
  // behind it; on the south side a sash under a little wood frame hood and
  // a second sash further back (0817, 0820).
  [790061950, [817, 820], {
    style: esMetal('#ecebe6', '#87a68d', '#f2f2ee', .45),
    fit: { ...esBase(.45, '#9b978f'), outlineWalls: false, parts: [
      esBox([1189.1, 2047.45], [1199.45, 2055.1], 236.77, 3.0, 4.75, 'gable', 'ew', .035),
    ] },
    add: [{ ...esDoor(.45, '#f0f0ec', .9), w: .86 }, esSash(.68, .7, null, .6, 1.35), esSash(.83, .7, null, .6, 1.35),
      esPorch(.0, 1.0, 2.0, 'shed', 5, { postColour: '#f2f2ee', colour: '#f2f2ee', postWidth: .14, roofColour: '#87a68d',
        roofRise: .45, deckColour: '#8d8679', stepAt: .45 }),
      esSash(.1, .7, null, .75, 1.2, 'right'), esPent([[1190.1, 2055.2], [1191.0, 2055.2], [1191.0, 2055.75], [1190.1, 2055.75]],
        [1190.5, 2055.2], 239.0, [0, -.4], '#8a6a4c', '#8a6a4c'),
      esSash(.5, .7, null, .8, 1.15, 'right'), esStack([1189.7, 2051.3], 236.77, 5.1, .55, '#9a4a3c')],
  }],
  // White board-and-batten hip-roofed house with weathered grey-brown
  // shingles: a sash, a white panel door and a wide four-light-wide grid
  // window across the Turner front (0819, 0818).
  [271772298, [819, 818], {
    style: { ...esSiding('#e6e5df', '#6f6a63', '#ecebe6'), wall: 'wood' },
    fit: { ...esBase(.35, '#a19c93'), parts: [
      { c: [1159.6, 2080.4], w: 9.5, d: 8.8, angle: 3.128, eave: 2.75, ridge: 4.6, type: 'hip', ridgeDir: 3.128, datum: 237.645 },
    ] },
    add: [esSash(.215, .65, null, .75, 1.3), { ...esDoor(.473, '#ebeae4', 2.1), w: .9 },
      { ...esPicture(.75, 2.4, .5, 1.55), panes: [4, 3] }],
  }],
  // Long white lap-sided house under a light green standing-seam gable, its
  // gable end to Turner with one window; two sashes along the north wall
  // (0818; the west half is behind 271772298).
  [600345186, [818], {
    style: esMetal('#dddcd5', '#8ea996', '#ecebe6', .45),
    fit: esBase(.5, '#a6a39b'),
    add: [esSash(.33, .7, null, .9, 1.3), esSash(.223, .7, null, .9, 1.3, 'right'), esSash(.322, .7, null, .9, 1.3, 'right')],
  }],
]);

// Milwaukee Street at the 200 corner (0886-0888).
esSurvey('Milwaukee Street', [1278.21, 2327.7], [
  // Not a house: a white ribbed-steel shop building on a rust-streaked
  // concrete block base about 1.3 m high, flat-roofed with a white metal
  // edge; the Milwaukee side and the west end are blank (0886, 0887).
  [787626300, [886, 887], {
    style: { wall: 'metal', wallColour: '#e1e3de', trim: '#e9ebe6', roofColour: '#e4e6e2', roofMaterial: 'metal', form: 'other', storeys: 1 },
    fit: { foundation: { height: .1, material: 'concrete', colour: '#a9a8a0' }, blankFaces: ['front', 'right'] },
    add: [{ ...esCladding(0, 1, 'block', '#b2b1a9', 1.3), face: 'front' }, { ...esCladding(0, 1, 'block', '#b2b1a9', 1.3), face: 'right' },
      esDrain(.03), esDrain(.78)],
  }],
  // Not a house either: a sage grey-green ribbed-steel building under a
  // white low-pitched metal roof, blank to the street and to the east
  // (0886, 0887).
  [642380911, [886, 887], {
    style: { wall: 'metal', wallColour: '#8d9c95', trim: '#e6e8e4', roofColour: '#e6e8e4', roofMaterial: 'metal', form: 'other', storeys: 1 },
    fit: { foundation: { height: .1, material: 'concrete', colour: '#a9a8a0' }, blankFaces: ['front', 'left'] },
  }],
  // Pale grey vinyl ranch with grey shingles: a recessed two-car garage wing
  // to the west under a lower ridge, a front-gabled porch on three square
  // white posts at the main door, sashes either side (0888).
  [61615313, [888], {
    style: esSiding('#dadddd', '#7a7c7c', '#f3f3f1'),
    fit: { ...esBase(.3, '#a3a19b'), outlineWalls: false, parts: [
      esBox([1271.2, 2300.0], [1280.6, 2309.65], 233.005, 2.55, 4.55, 'gable', 'ew', .015),
      esBox([1280.6, 2300.1], [1291.0, 2311.75], 233.005, 2.6, 5.05, 'gable', 'ew', .015),
    ] },
    add: [esGarage(.167, 4.2, '#f3f3f1'), esSash(.43, .7, null, .85, 1.3), { ...esDoor(.563, '#f3f3f1', .5), w: .9 },
      esSash(.685, .7, null, .85, 1.3), esSash(.83, .75, null, .85, 1.3), { ...esLamp(.6), y: 1.8 },
      esPorch(.48, .83, 1.9, 'gable', 3, { postColour: '#f3f3f1', colour: '#f3f3f1', postWidth: .14, roofColour: '#7a7c7c',
        roofRise: 1.35, deckColour: '#a8a59e', gableSiding: true, railing: false }),
      esDrain(.005), esDrain(.995)],
  }],
  // White vinyl multi-unit row under a red-brown shingle hip: along the
  // east side two white doors between sashes and a pair of meters at the
  // south end (0888, far side of the lot).
  [837687378, [888, 887], {
    style: esSiding('#ebebe7', '#8f4b3f', '#f2f2ee'),
    fit: { ...esBase(.35, '#a5a29b'), blankFaces: ['right'] },
    add: [{ ...esDoor(.175, '#f2f2ee', 1.0, 'back'), w: .85 }, esSash(.365, .7, null, .85, 1.25, 'back'),
      { ...esDoor(.53, '#f2f2ee', 1.0, 'back'), w: .85 }, esSash(.605, .7, null, .85, 1.25, 'back'), esSash(.765, .7, null, .85, 1.25, 'back')],
  }],
]);

// Brunswick Street, south of the substation: three panoramas.
esSurvey('South Brunswick Street', [807.31, 2930.79], [
  // Not a house: a tan ribbed-steel building with a cream metal roof edge,
  // blank to Brunswick; the steel door near the north-east corner sits under
  // a deep cream canopy along the north side (0866 close up, 0279).
  [309873372, [1866, 279], {
    style: { wall: 'metal', wallColour: '#d6c9a6', trim: '#ebe6d6', roofColour: '#e4e0d4', roofMaterial: 'metal', form: 'other', storeys: 1 },
    fit: { foundation: { height: .12, material: 'concrete', colour: '#a9a69d' }, blankFaces: ['front'] },
    add: [{ ...esDoor(.09, '#d9d1b8', 3, 'right'), w: .95 }, { ...esLamp(.06, 'right'), y: 2.4 },
      esPent([[801.75, 2933.0], [794.6, 2933.05], [794.6, 2931.85], [801.75, 2931.8]], [798.2, 2933.0], 234.95, [0, .12], '#e4e0d4', '#ebe6d6', 'metal'),
      esDrain(.98), esDrain(.6, 'right')],
  }],
]);
esSurvey('South Brunswick Street', [810.37, 2726.34], [
  // Not a house: a tan ribbed-steel warehouse with a low gable end to
  // Brunswick trimmed in brown, a grey steel door, a white steel door with a
  // wall light, chain-link round the yard (0894).
  [988724191, [1894], {
    style: { wall: 'metal', wallColour: '#d4c8a6', trim: '#6f4c3c', roofColour: '#cfc5a6', roofMaterial: 'metal', metalPanelWidth: .9, form: 'other', storeys: 1 },
    fit: { foundation: { height: .12, material: 'concrete', colour: '#a9a69d' }, outlineWalls: false, parts: [
      esBox([775.15, 2734.25], [794.15, 2749.95], 233.496, 5.4, 6.1, 'gable', 'ew', .012),
    ] },
    add: [{ ...esDoor(.426, '#8e8d88', 3), w: 1.0 }, { ...esDoor(.666, '#efefea', 3), w: .95 }, { ...esLamp(.69), y: 2.75 }],
  }],
]);
esSurvey('South Brunswick Street', [810.26, 2595.07], [
  // White cottage with its gable to Brunswick under dark grey shingles: two
  // big grey-framed windows, and a little gabled entry porch with a dark
  // star in its board gable, square posts, white rails on a raised deck and
  // wood steps down the south side; a low shed-roofed wing behind (0904; the
  // north side through brush in 0906-0907).
  [375009508, [1904, 1906, 1907], {
    style: esSiding('#ebe9e3', '#56575a', '#eeede8'),
    fit: esBase(.55, '#8f8b84'),
    add: [{ ...esPicture(.28, 2.3, .45, 1.35), panes: [2, 1] }, { ...esDoor(.8, '#ebe9e3', 3), w: .85 },
      esPorch(.58, .98, 1.8, 'gable', 3, { postColour: '#e8e7e2', colour: '#e8e7e2', postWidth: .12, roofColour: '#56575a',
        roofRise: 1.2, railing: true, deckColour: '#7f766a', stepSide: 'right', stepRails: true, stepRailColour: '#d9d6cf', gableSiding: true })],
  }],
]);

// Lily Street at Brunswick: three panoramas.
esSurvey('Lily Street', [780.29, 2846.68], [
  // New charcoal vinyl single-wide under a white metal roof, on a white
  // metal skirt: the gable end to Lily in lighter grey lap siding with a
  // white-framed window and a green-grey lap band low down; a small high
  // window in the long west side (0873, 0871).
  [62962718, [1873, 1871], {
    style: { ...esMetal('#a89f8e', '#e8e9e6', '#f2f2ef', .4), wall2: { material: 'siding', colour: '#a89f8e', where: 'gables' }, form: 'mobile', storeys: 1 },
    fit: { foundation: { material: 'metal', colour: '#ecebe6', height: .72 } },
    add: [esFramed(.5, 1.25, .7, 1.1, 'right'), 
      esSash(.135, .7, null, 1.5, .55, 'back')],
  }],
]);
esSurvey('Lily Street', [806.98, 2847.06], [
  // Cream lap-sided cottage under grey shingles behind chain-link and two
  // big trees: navy-framed sashes on the south and east walls, a small
  // shed-roofed entry with a white metal roof at the north-east end, and a
  // low metal-roofed lean-to at the south-west corner (0868, 0870).
  [1031506156, [1868, 1870, 1872], {
    style: esSiding('#e8e6dc', '#5f6266', '#f1f0ea'),
    fit: esBase(.3, '#9b978f'),
    add: [esFramed(.845, .8, .55, 1.5, 'front', null, '#3b4a5e'), esFramed(.626, .75, .6, 1.3, 'right', null, '#3b4a5e'),
      esFramed(.85, .7, .6, 1.2, 'right', null, '#3b4a5e'),
      esPorch(.72, 1.0, 1.6, 'shed', 2, { face: 'right', postColour: '#efefea', colour: '#efefea', postWidth: .1,
        roofColour: '#d8d8d3', roofRise: .3, deckColour: '#9a968d' })],
  }],
]);
esSurvey('Lily Street', [750.16, 2846.27], [
  // Not a house: a beige ribbed-steel garage under a green standing-seam
  // gable with green corner trim, a white overhead door in the gable end to
  // the south; the long west side is blank (0876, 0874).
  [21921965, [1876, 1874], {
    style: { wall: 'metal', wallColour: '#cfcbb7', trim: '#4f7650', roofColour: '#7d9e70', roofMaterial: 'metal', metalPanelWidth: .9, form: 'other', storeys: 1 },
    fit: { foundation: { height: .1, material: 'concrete', colour: '#a9a69d' }, blankFaces: ['left'] },
    add: [{ ...esGarage(.49, 3.3, '#f1f1ed'), h: 2.7, panels: [4, 5] }, esVent(.5, 3.1, 'front', .3, .3)],
  }],
]);

// Gale Street at 224 (0632, 0633).
esSurvey('Gale Street', [760.87, 1900.15], [
  // Light blue vinyl bungalow with white trim and grey shingles: a front
  // gable with a louvred vent over a wide, lower porch gable in matching
  // siding on three dark brown posts and a brown beam; two white sashes and
  // the door behind the porch; a side-gabled wing to the west with one sash.
  [696707155, [632, 633], {
    style: esSiding('#a1b4c8', '#7a7975', '#f4f4f1'),
    fit: { ...esBase(.35, '#9d998f'), outlineWalls: false, parts: [
      esBox([761.3, 1910.8], [768.1, 1923.0], 231.124, 3.1, 5.3, 'gable', 'ns', -.016),
      esBox([753.85, 1910.8], [761.3, 1920.2], 231.124, 3.1, 4.6, 'gable', 'ew', -.016),
    ] },
    add: [esSash(.08, .9, null, .7, 1.4), { ...esDoor(.22, '#f4f4f1', .55), w: .9 }, esSash(.4, .9, null, .7, 1.4),
      esVent(.235, 3.45, 'front', .4, .55),
      esPorch(.0, .475, 2.2, 'gable', 3, { postColour: '#6c4b3b', colour: '#6c4b3b', postWidth: .2, roofColour: '#7a7975',
        roofRise: 1.35, gableSiding: true, railing: true, deckColour: '#7d6553', stepAt: .4 }),
      esSash(.72, .85, null, .7, 1.35), esDrain(.995)],
  }],
  // White vinyl two-storey foursquare under a pale grey hip with wide
  // eaves; a full-width front porch under its own darker shingled roof on
  // square white posts over stone piers; sashes up and down the east side
  // (0632, past the street tree).
  [904651729, [632, 633], {
    style: { ...esSiding('#eceeee', '#8f8d89', '#f4f4f2'), form: 'two-storey', storeys: 2 },
    fit: esBase(.5, '#97928a'),
    add: [{ ...esSash(.24, .65, null, .9, 1.15), storey: 1 }, { ...esSash(.7, .65, null, .9, 1.15), storey: 1 },
      esSash(.25, .8, null, .75, 1.4), { ...esDoor(.55, '#f4f4f2', .6), w: .9 },
      esPorch(.0, 1.0, 2.4, 'shed', 4, { postColour: '#f4f4f2', colour: '#f4f4f2', postWidth: .2, roofColour: '#5c5a57', roofRise: .55,
        railing: true, deckColour: '#8f8a80', stepAt: .55, postBase: { colour: '#8b8378', material: 'stone', width: .45, height: .9, toGrade: true } }),
      { ...esSash(.385, .55, null, .95, 1.1, 'left'), storey: 1 }, { ...esSash(.57, .55, null, .95, 1.1, 'left'), storey: 1 },
      { ...esSash(.735, .55, null, .95, 1.1, 'left'), storey: 1 }, esSash(.73, .6, null, .75, 1.4, 'left')],
  }],
]);

// Edgerton Street at 314 (0662, July 2023).
esSurvey('Edgerton Street', [903.08, 2063.55], [
  // Narrow white vinyl cottage with its gable end to Edgerton under grey
  // brown shingles: one sash in the gable end, one near the front of the
  // long north side (0662).
  [517150455, [662, 339], {
    style: esSiding('#ecebe4', '#86827c', '#f1f0ea'),
    fit: esBase(.3, '#a29e96'),
    add: [esSash(.38, .7, null, 1.2, .8), esSash(.045, .7, null, 1.1, 1.0, 'right'), esDrain(.99)],
  }],
  // Narrow white board-and-batten building under a low grey shingle gable,
  // the gable end to Edgerton with its doorway boarded over in plywood
  // (0662).
  [899363300, [662, 339], {
    style: { ...esSiding('#e8e5db', '#77756f', '#efede6'), wall: 'wood' },
    fit: { ...esBase(.25, '#a29e96'), parts: [
      { c: [882.3, 2058.1], w: 17.7, d: 4.2, angle: 1.557, eave: 2.9, ridge: 3.7, type: 'gable', ridgeDir: 1.557, datum: 229.73 },
    ] },
    add: [{ ...esSash(.5, .75, null, 1.35, .95), boarded: '#a56f3c' }, kitDoor(.93, '#e4e2da', .4, 'left')],
  }],
]);

// Hill Street at 411 (0669-0671).
esSurvey('Hill Street', [587.48, 2071.32], [
  // Tall white lap-sided house under pale grey shingles, its long side to
  // Hill: tall grey-blue framed sashes either side of a box bay with two
  // sashes; the main gable ends short of the north end, where a low wing
  // carries a pair of sashes (0670, 0669). The reverse view (3071)
  // shows the shed roof, glazed north porch and tall attic window.
  [451958111, [670, 669, 3071, 3065], {
    style: esSiding('#eceeeb', '#9c9a95', '#f3f3f1'),
    fit: { ...esBase(.35, '#a19d95'), outlineWalls: false, parts: [
      esBox([564.3, 2077.1], [572.7, 2092.85], 237.006, 4.0, 6.7, 'gable', 'ns', -.011),
      { ...esBox([564.3, 2074.5], [572.6, 2077.1], 237.006, 2.65, 3.37, 'shed', 'ew', -.011),
        continuous: true, eaves: [3.37, 2.65] },
    ] },
    add: [esFramed(.243, 1.0, 1.1, 1.75, 'front', null, '#7d8b99'),
      { kind: 'window', u: .45, w: 2.4, face: 'front', y: .95, h: 1.65, style: 'bay', frame: '#7d8b99' },
      esFramed(.725, 1.0, 1.1, 1.75, 'front', null, '#7d8b99'), { ...esFramed(.907, 1.1, .55, 1.3, 'front', null, '#7d8b99'), panes: [2, 2] },
      esDrain(.86), esDrain(.027), esDrain(.988),
      esFramed(.183, 1.47, .71, 1.39, 'right', null, '#81929b'),
      esFramed(.334, .77, .71, 1.39, 'right', null, '#81929b'),
      esDoor(.496, '#545f61', .65, 'right'),
      esFramed(.7, 1.78, .71, 1.39, 'right', null, '#81929b'),
      esFramed(.877, .8, .71, 1.39, 'right', null, '#81929b'),
      { ...esGableLight(.5, .84, 3.62, 1.57, 'right'), wallAt: [568.45,2077.13], frame: '#83929d' },
      esPorch(.387, .606, .78, 'none', 0, { face: 'right' }),
      esFramed(.37, 1.13, .93, 1.33, 'left'), esFramed(.681, .94, .93, 1.33, 'left')],
    planting: [.135,.302,.72,.894].map((u,i) => ({ ...esFrontage.bush(u, 1.46, i%2 ? 1.21 : 1.47, '#42612e'), face:'right' })),
    entryWalk: esPave([[568.48,2065.84],[568.44,2068.63],[568.46,2073.64]], 1.05),
  }],
]);

// Jefferson Street at 800 (0494-0496, July 2023).
const esJeffersonPorch = { postColour: '#f4f4f1', colour: '#f4f4f1', postWidth: .24, roofColour: '#5c4b43', roofRise: .55,
  deckColour: '#8f8a80', postBase: { colour: '#b2a58c', material: 'stone', width: .5, height: .95, toGrade: true } };
esSurvey('Jefferson Street', [771.73, 1535.86], [
  // White lap-sided house: a two-storey front gable at the south end with a
  // pair of sashes upstairs, a one-storey wing to the north, brown shingles
  // and a brick chimney; a deep front porch across the whole front on white
  // columns over cut-stone piers, white balustrade, red-painted steps with
  // white handrails near the south end (0494).
  [839161962, [494], {
    style: { ...esSiding('#eeeeea', '#5c4b43', '#f4f4f1'), form: 'two-storey', storeys: 2 },
    fit: { ...esBase(.6, '#b2a58c', 'stone'), parts: sections(-3.124, 241.89, [791.28, 1526.8, 9.6, 9.9, 5.6, 10.2, 'hip'], [788.49, 1528.9, 5.3, 4.6, 5.6, 8.4, 'gable', 'd'], [792.98, 1529.38, 4.9, 4.6, 5.6, 8.5], [793.07, 1524.43, 5.2, 4.6, 5.6, 8.5], [798.09, 1525.92, 7.6, 4.7, 3.7, 7, 'gable', 'd']) },
    add: [esSash(.235, 1.0, null, .6, 1.5), esSash(.417, .6, null, .6, 1.5), { ...esDoor(.64, '#f4f4f1', .55), w: .9 },
      esSash(.84, .8, null, .6, 1.5), { ...esSash(.685, .55, null, .9, 1.2), storey: 1 }, { ...esSash(.745, .55, null, .9, 1.2), storey: 1 },
      esPorch(.0, .5, 2.8, 'shed', 3, { ...esJeffersonPorch, railing: true }),
      esPorch(.5, 1.0, 2.8, 'shed', 3, { ...esJeffersonPorch, railing: true, stepAt: .8, stepRails: true, stepRailColour: '#f4f4f1' }),
      esStack([792.22, 1527.42], 241.443, 11.2, .7, '#8a4a3c'),
      kitPorch(0, .5, 2.2, 'shed', 3, { ...esJeffersonPorch, face: 'right', steps: 0 }), { ...kitSash(.13, .7, null, .9, 1.2, 'right'), storey: 1 }, { ...kitSash(.47, .7, null, .9, 1.2, 'right'), storey: 1 }, { ...kitSash(.25, .7, null, .9, 1.2), storey: 1 }, gableLight(.725, .5, 6.7, .7), kitDoor(.3, '#f4f4f1', .55, 'right'), kitSash(.14, .8, null, .7, 1.4, 'right'), kitSash(.5, .8, null, .7, 1.4, 'right'), ...[.35, .7].map(u => kitSash(u, .8, null, .7, 1.4, 'left')), ...[.5, .8].map(u => ({ ...kitSash(u, .7, null, .9, 1.2, 'left'), storey: 1 }))],
    outline: [[800.31, 1522.16], [800.18, 1529.66], [796.08, 1529.58], [796.04, 1531.58], [786.24, 1531.41], [786.41, 1521.91]],
  }],
  // Taupe lap-sided hip-roofed ranch under grey shingles, a red brick
  // wainscot along the Jefferson front with the door between two white
  // sashes; two big white sashes on the east side (0496).
  [671526052, [496], {
    style: esSiding('#7c7466', '#606164', '#f1f0ec'),
    fit: esBase(.3, '#9c978e'),
    add: [{ ...esCladding(.29, 1, 'brick', '#8d4b3b', .9), face: 'front' }, esSash(.66, .8, null, .8, 1.2),
      { ...esDoor(.745, '#f1f0ec', .6), w: .9 }, esSash(.875, 1.0, null, .8, 1.2),
      esSash(.212, 1.1, null, .8, 1.24, 'right'), esSash(.427, 1.0, null, .8, 1.24, 'right'), esDrain(.02, 'right')],
  }],
]);

// Linn Street, from the 401 Linn position (0594; the pano sits about a metre
// north of the footprint, so readings were taken with that offset).
esSurvey('Linn Street', [1374.3, 1854.63], [
  // Small charcoal cottage in vertical boards with white trim under dark
  // grey shingles, its ridge running north-south: two white one-over-one
  // sashes in the south gable end, and on the Linn side a white-framed door
  // on a concrete step and a sash by the corner downspout (0594, 25 m off).
  [107866250, [594], {
    style: { ...esSiding('#56595c', '#424447', '#f1f1ee'), wall: 'wood' },
    fit: { ...esBase(.3, '#8f8b83'), outlineWalls: false, parts: [
      { c: [1389.5, 1823.6], w: 14.1, d: 7.7, angle: .034, eave: 2.55, ridge: 4.45, type: 'gable', ridgeDir: .034, datum: 238.961 },
    ] },
    add: [esSash(.25, 1.0, null, .33, 1.6, 'right'), esSash(.735, .95, null, .33, 1.6, 'right'),
      { ...esDoor(.6, '#f1f1ee', .6), w: .86 }, esSash(.83, .95, null, .45, 1.4), esDrain(.985)],
  }],
]);
// Mack Street, from the Mack and Linn corner (0447, 0591).
esSurvey('Mack Street', [1396.89, 1875.83], [
  // Not a house: a cream ribbed-steel shop with red corner, rake and base
  // trim under a pale steel roof of low pitch. The blank south gable end has
  // a red wainscot band behind a board fence; the west side carries a tall
  // roll-up door at its south end, a lower one, a red-framed walk door with
  // two small windows and a lamp (0447, 24-42 m off).
  [726218712, [447, 591], {
    style: { wall: 'metal', wallColour: '#d8cfb4', trim: '#b23a2e', roofColour: '#d6d3ca', roofMaterial: 'metal', metalPanelWidth: .9, form: 'other', storeys: 1 },
    fit: { foundation: { height: .1, material: 'concrete', colour: '#a9a69d' }, blankFaces: ['front'], outlineWalls: false, parts: [
      { c: [1414.1, 1842.9], w: 18.3, d: 13, angle: 3.134, eave: 4.9, ridge: 6.2, type: 'gable', ridgeDir: 3.134, datum: 238.915 },
    ] },
    add: [{ ...esGarage(.86, 3.6, '#f1efe9', 'left'), h: 4.0, panel: 'flush', panels: [1, 12] },
      { ...esGarage(.62, 2.6, '#f1efe9', 'left'), h: 2.5, panel: 'flush', panels: [1, 8] },
      { ...esDoor(.3, '#f1efe9', 3, 'left'), w: .9 }, esFramed(.13, .6, 1.4, .6, 'left', null, '#b23a2e'),
      esFramed(.45, .6, 1.4, .6, 'left', null, '#b23a2e'), { ...esLamp(.45, 'left'), y: 3.3 },
      { ...esCladding(0, 1, 'metal', '#b23a2e', .75), face: 'front' },
      ...[[0, .016], [.984, 1]].map(([a, b]) => ({ ...esCladding(a, b, 'metal', '#b23a2e', 4.85), face: 'front' })),
      { ...esCladding(.99, 1, 'metal', '#b23a2e', 4.85), face: 'left' }],
  }],
]);

// Chicago Avenue, the 1400 block, from the 0697 and 0483 positions (May 2026).
esSurvey('Chicago Avenue', [1423.38, 1508.55], [
  // White single-wide with maroon fascia and corner trim under a dark roof,
  // white metal skirting. Its west end is an enclosed porch: maroon lower
  // panels under a band of white-framed windows. One maroon-shuttered window
  // on the long south side (0697, 14-34 m off).
  [2239117320, [697], {
    style: { ...esSiding('#ecebe6', '#3f3d3c', '#7a2f2b'), form: 'mobile', storeys: 1 },
    fit: { foundation: { material: 'metal', colour: '#dcdbd5', height: .55 } },
    add: [{ ...esCladding(0, 1, 'siding', '#7a2f2b', .78, -.08), face: 'right' },
      esPicture(.26, 1.5, .76, .88, 'right'), esPicture(.56, .7, .76, .88, 'right'),
      esSash(.3, 1.2, '#6e2a27', .9, 1.05, 'back')],
  }],
]);
esSurvey('Chicago Avenue', [1424.44, 1592.72], [
  // Cream vinyl ranch on a grey block crawlspace under a dark green metal
  // roof of low pitch: two tall narrow sashes in the east gable end, green
  // shuttered sashes along the south front, the door near the middle behind
  // a wood deck with side steps (0483, 22-40 m off).
  [1044458657, [483], {
    style: { ...esMetal('#dad5c2', '#2f4a3a', '#f2f2ee', .4), shutters: '#3a4a40' },
    fit: { ...esBase(.5, '#8f8c86', 'block'), outlineWalls: false, parts: [
      esBox([1383.0, 1567.4], [1402.05, 1575.45], 237.812, 2.95, 4.05, 'gable', 'ew', -.015),
    ] },
    add: [esSash(.364, .7, null, .6, 1.5, 'right'), esSash(.54, .7, null, .6, 1.5, 'right'),
      esSash(.705, .8, '#3a4a40', .6, 1.4), esSash(.9, .8, '#3a4a40', .6, 1.4), { ...esDoor(.5, '#efefea', 1.2), w: .9 },
      { kind: 'porch', face: 'front', u0: .36, u1: .56, depth: 1.8, roof: 'none', columns: 2, postWidth: .1,
        colour: '#8a6a4c', deckColour: '#8a6a4c', balusterColour: '#8a6a4c', railing: true, stepAt: .08, stepRails: true, treadWidth: 1.0 }],
  }],
]);

// Wise Street, from the Martin and Wise corner (0527, June 2026).
esSurvey('Wise Street', [670.06, 2038.68], [
  // White lap-sided cottage under grey-brown shingles: a tall blank north
  // gable end with only a meter mast, and one black-shuttered sash at its
  // west corner and another round on the west side (0527, 32 m off).
  [552344454, [527], {
    style: esSiding('#f0f0ec', '#8a8279', '#f3f3ef'),
    fit: esBase(.12, '#a5a198'),
    add: [esSash(.925, .62, '#232425', .72, 1.1, 'left'), esSash(.36, .7, '#232425', .72, 1.1)],
  }],
]);
// Shagbark Drive, from the 0595/0597 position (June 2026; the pano sits about
// 1.4 m north-east of the mapped footprints, readings use that offset).
esSurvey('Shagbark Drive', [2624.22, 3414.12], [
  // White vinyl ranch under a grey shingled hip roof, black shutters on
  // every window: a single, a pair of shuttered windows, the white glazed
  // door with a lantern, a wide sash, then the attached garage with one wide
  // white door and a lamp over it; one more shuttered sash in the south-west
  // end (0595, 16-31 m off).
  [2278021308, [595], {
    style: { ...esSiding('#f1f1ed', '#6d6e6e', '#f4f4f0'), shutters: '#1f2021' },
    fit: { ...esBase(.15, '#a29e96'), outlineWalls: false, parts: [
      { c: [2651.33, 3417.55], w: 20.64, d: 8.56, angle: .778, eave: 2.85, ridge: 4.45, type: 'hip', ridgeDir: .778, datum: 222.7 },
    ] },
    add: [esSash(.065, .95, '#1f2021', .85, 1.35), esSash(.244, .95, '#1f2021', .85, 1.35), esSash(.326, 1.35, '#1f2021', .85, 1.35),
      { ...esDoor(.41, '#f4f4f0', 1.0), w: .9 }, { ...esLamp(.445), y: 1.6 }, esSash(.553, 1.3, '#1f2021', .85, 1.35),
      esGarage(.854, 4.4, '#f4f4f0'), { ...esLamp(.85), y: 2.45 }, esSash(.35, .9, '#1f2021', .85, 1.35, 'right')],
  }],
  // Slate-blue ranch with white trim under a grey shingled hip roof behind a big oak:
  // a wide white-framed picture window, the dark storm door, two more sashes
  // and a grey chimney through the ridge (0597, 25 m off).
  [2409863137, [597], {
    style: esSiding('#4b6284', '#6c6f70', '#f2f2ee'),
    fit: { ...esBase(.15, '#8f8c86'), outlineWalls: false, parts: [
      { c: [2593.8, 3391.95], w: 15.79, d: 9.75, angle: 3.129, eave: 2.8, ridge: 4.5, type: 'hip', ridgeDir: 3.129, datum: 221.71 },
    ] },
    add: [esPicture(.149, 2.2, .8, 1.25), { ...esDoor(.33, '#6b3a2e', 1.4), w: .95 }, esSash(.497, 1.0, null, .85, 1.2),
      esSash(.672, .85, null, .85, 1.2), esStack([2593.8, 3390.6], 221.71, 5.3, .75, '#8c8780')],
  }],
]);

// Slack Street, from the Slack and Spring corner (2107; also 2109, 2111, 2113, May 2026).
esSurvey('Slack Street', [527.26, 2209.7], [
  // Light grey vinyl house with white trim under a dark green ribbed-steel
  // roof on a grey block crawlspace: a small front gable bay at the north
  // end with a slate-shuttered sash, a white porch with turned-in steps,
  // white rails and a lattice skirt before the glazed door, two more sashes
  // on the south side, and the south wing with one white garage door under
  // its own gable (2107, 20-27 m off).
  [1020150939, [2107, 2109, 2111], {
    style: { ...esMetal('#c7cacd', '#2f5640', '#f3f3ef', .42), shutters: '#525a6b' },
    fit: { ...esBase(.55, '#8f8d88', 'block'), outlineWalls: false, parts: [
      { c: [552, 2192.1], w: 17.5, d: 8.7, angle: 1.554, eave: 3.2, ridge: 4.9, type: 'gable', ridgeDir: 1.554, datum: 237.481 },
      { c: [552.1, 2198.7], w: 8.5, d: 4.3, angle: 1.554, eave: 3.2, ridge: 4.6, type: 'gable', ridgeDir: 3.124, datum: 237.481 },
      esBox([542.8, 2187.75], [546.5, 2191.6], 237.481, 3.15, 4.4, 'gable', 'ew', -.017),
    ] },
    add: [esSash(.197, .8, '#525a6b', .8, 1.4), { ...esDoor(.583, '#f2f2ee', 1.0), w: .9 },
      esPorch(.33, .66, 2.0, 'shed', 3, { postColour: '#f4f4f0', colour: '#f4f4f0', postWidth: .13, roofColour: '#2f5640',
        roofRise: .35, deckColour: '#9a9a96', railing: true, skirt: 'lattice', stepAt: .12, stepRails: true }),
      esSash(.076, .85, null, .8, 1.35, 'right'), esSash(.214, .75, '#525a6b', .8, 1.35, 'right'),
      { ...esGarage(.85, 2.75, '#f2f2ee'), h: 2.1 }, esDrain(.31), esDrain(.995)],
  }],
]);

// Ryan Lane, from the 0205 position (May 2026).
esSurvey('Ryan Lane', [716.71, 2964.2], [
  // Post-frame house in greige ribbed steel with a dark brown wainscot, trim
  // and fascia under a brown steel roof. The left two thirds are an inset
  // porch under the main roof on one cedar post: two sashes with dark
  // shutters and a white glazed door with a lantern. The garage end sits
  // flush with one white carriage door with a top row of lights and black
  // strap hinges (0205, 26 m off).
  [881098611, [205], {
    style: { wall: 'metal', wallColour: '#bdb5a5', trim: '#4a3b30', roofColour: '#6a5a4c', roofMaterial: 'metal', metalPanelWidth: .9,
      shutters: '#3c3029', storeys: 1 },
    fit: { foundation: { height: .1, material: 'concrete', colour: '#a5a199' }, roofOutline: [[718.99, 2928.03], [704.06, 2927.79], [703.89, 2938.07], [718.81, 2938.33]] },
    add: [{ kind: 'porch', face: 'front', roof: 'main', depth: 1.8, u0: 0, u1: .64, columns: 2, surveyedSupports: true,
        postWidth: .2, postColour: '#7a5a3e', colour: '#7a5a3e', concreteColour: '#a5a199' },
      { ...esCladding(0, 1, 'metal', '#4d3d33', .7, 0), face: 'front' },
      esSash(.304, .8, '#3c3029', .62, 1.26), esSash(.473, .8, '#3c3029', .62, 1.26),
      { ...esDoor(.602, '#f2f1ec', 1.0), w: .86 }, { ...esLamp(.554), y: 1.7 },
      { ...esGarage(.826, 2.9, '#dedcd6'), h: 2.05, windows: 5, straps: true }],
    outline: [[718.99, 2928.03], [704.06, 2927.79], [703.88, 2936.27], [713.58, 2936.44], [713.59, 2938.24], [718.81, 2938.33]],
  }],
]);

// 1st Street, from the 0150 position (June 2026): a steel shop, not a house.
esSurvey('1st Street', [153.56, 2345.72], [
  // Light grey ribbed-steel shop with a charcoal steel wainscot and white
  // trim under a pale grey steel roof, its higher south section stepping up
  // a little. The west side has a tall white roll-up door and four small
  // white-framed windows; downspouts at the step and the corner (0150, 30 m
  // off; the north end is out of frame).
  [991275508, [150], {
    style: { wall: 'metal', wallColour: '#b8bbbd', trim: '#eeeeea', roofColour: '#c3c5c5', roofMaterial: 'metal', metalPanelWidth: .9, form: 'other', storeys: 1 },
    fit: { foundation: { height: .1, material: 'concrete', colour: '#a5a39e' } },
    add: [{ ...esCladding(0, 1, 'metal', '#55585c', .9, 0), face: 'back' },
      { ...esGarage(.396, 3.4, '#f1f1ee', 'back'), h: 3.45, panel: 'flush', panels: [1, 12] },
      ...[.27, .576, .752, .923].map(u => esFramed(u, 1.3, 1.0, .85, 'back', null, '#f1f1ee')),
      esDrain(.64, 'back'), esDrain(.97, 'back')],
  }],
]);
// Stewart Avenue, from the 0906 position (July 2023): a steel shop.
esSurvey('Stewart Avenue', [886.74, 2648.04], [
  // Barn-red ribbed-steel shop with white corner and rake trim under a pale
  // steel roof: one white-framed window in the west gable end beside a black
  // sign board, and down the south side a white-framed window, a dark door
  // and two more windows (0906, 13-25 m off; the pano sits about a metre
  // west of the footprint and readings use that offset).
  [589779843, [906], {
    style: { wall: 'metal', wallColour: '#a8342c', trim: '#f2f2ee', roofColour: '#d9d9d4', roofMaterial: 'metal', metalPanelWidth: .9, form: 'other', storeys: 1 },
    fit: { foundation: { height: .1, material: 'concrete', colour: '#a5a199' }, outlineWalls: false, parts: [
      { c: [910.1, 2633], w: 22.4, d: 12, angle: 1.557, eave: 3.9, ridge: 5.3, type: 'gable', ridgeDir: 1.557, datum: 235.853 },
    ] },
    add: [esFramed(.645, 1.25, .97, .95), esFramed(.151, 1.25, .9, 1.0, 'right'), { ...esDoor(.256, '#3a2e2a', 3, 'right'), w: .9 },
      esFramed(.405, 1.2, 1.0, .85, 'right'), esFramed(.52, 1.2, 1.0, .85, 'right'),
      ...[[0, .015], [.985, 1]].map(([a, b]) => ({ ...esCladding(a, b, 'metal', '#f2f2ee', 3.85, 0), face: 'front' }))],
  }],
]);

// McCormick Street, from the 1827 position (May 2026; readings use a 1.5 m
// northward pano offset).
esSurvey('McCormick Street', [695.44, 3459.14], [
  // Low white house in horizontal aluminium siding under a white steel roof
  // with brown fascia: one sash in the east gable end; along the north side a
  // corner sash, a three-part window, an inset entry and one more sash; a
  // brown downspout at the far corner (1827, 34-39 m off).
  [318947462, [1827], {
    style: { ...esMetal('#ecebe6', '#e6e6e1', '#5a3e30', .42), trim: '#5a3e30' },
    fit: esBase(.15, '#a7a39b'),
    add: [esFramed(.06, .65, 1.0, .9, 'front', null, '#f2f2ee'), { ...esPicture(.37, 2.1, 1.0, .95), frame: '#f2f2ee' },
      { ...esDoor(.588, '#e8e6e0', 1.2), w: .9 }, esFramed(.78, .7, 1.05, .95, 'front', null, '#f2f2ee'),
      esFramed(.83, .7, .95, .95, 'left', null, '#f2f2ee'), esDrain(.99)],
  }],
]);
// LIV 247, from the 0939 position (June 2026): a small white steel office.
esSurvey('LIV 247', [2993.55, 3572.66], [
  // White vertical-ribbed steel office under a white steel roof, its west
  // gable end to the road under a flat white entrance canopy on three posts:
  // a glazed door, a sign board and a tall dark window, a lamp near the south
  // corner, and two small windows down the south side past the oak (0939,
  // 31-39 m off).
  [2249409622, [939], {
    style: { wall: 'metal', wallColour: '#eeeeea', trim: '#f4f4f0', roofColour: '#e2e2de', roofMaterial: 'metal', metalPanelWidth: .45, form: 'other', storeys: 1 },
    fit: { foundation: { height: .12, material: 'concrete', colour: '#a5a39e' } },
    add: [esPorch(0, .6, 2.2, 'shed', 3, { postColour: '#f4f4f0', colour: '#f4f4f0', postWidth: .14, roofColour: '#ecece8', roofRise: .12,
        deckColour: '#a5a39e' }),
      { ...esDoor(.135, '#f2f2ee', .3), w: .85 }, esFramed(.614, .75, .5, 1.6, 'front', null, '#f2f2ee'), { ...esLamp(.93), y: 2.1 },
      esFramed(.3, .7, 1.0, .9, 'right', null, '#f2f2ee'), esFramed(.75, .7, 1.0, .9, 'right', null, '#f2f2ee')],
  }],
]);

// Jackson Street, from the December capture (2724-2965 run, May 2026 imagery).
esSurvey('Jackson Street', [1025.76, 1609.47], [
  // Not a house: a white ribbed-steel pole barn with a charcoal steel
  // wainscot and trim under a charcoal steel roof, a little square cupola on
  // the ridge; blank on the east gable end and the south side (2743, 10-16 m).
  [218990218, [2743, 2748], {
    style: { wall: 'metal', wallColour: '#efefeb', trim: '#5d6166', roofColour: '#9da1a3', roofMaterial: 'metal', metalPanelWidth: .9, form: 'other', storeys: 1 },
    fit: { foundation: { height: .1, material: 'concrete', colour: '#a5a39e' }, blankFaces: ['front', 'right'] },
    add: [{ ...esCladding(0, 1, 'metal', '#4a4d52', 1.05, 0), face: 'front' }, { ...esCladding(0, 1, 'metal', '#4a4d52', 1.05, 0), face: 'right' },
      { kind: 'chimney', pos: [1010.06, 1620.61], datum: 236.989, height: 5.75, w: .9, d: .9, material: 'metal', colour: '#f1f1ed', capColour: '#5d6166' },
      overhead(.37, 2.5, 2.0, 'left', '#eeeeea', { frame: '#4a4d52' }), overhead(.71, 4.7, 2.15, 'left', '#eeeeea', { frame: '#4a4d52' }), boards('left', 0, .28, 0, 1.0, '#4a4d52', 'metal'), boards('left', .46, .545, 0, 1.0, '#4a4d52', 'metal'), boards('left', .875, 1, 0, 1.0, '#4a4d52', 'metal')],
  }],
]);
esSurvey('Jackson Street', [1249.01, 1737.59], [
  // Cream lap-sided bungalow under a tan shingled hip roof with a chimney on
  // its west slope. The full-width front porch is inset under the main roof:
  // tapered cream columns on rusticated block piers, grey wood rails, centre
  // steps and side steps; a wide sash with brown shutters, the storm door and
  // a tall window behind; two shuttered sashes down the west side (2792, 10 m).
  [808969518, [2792, 2795], {
    style: { ...esSiding('#e3d9bb', '#9a7a5e', '#f3f1ea'), shutters: '#5b4a3c' },
    fit: { ...esBase(.9, '#a39d90', 'block'), parts: sections(1.5582, 241.17, [1256.6, 1719.98, 9.7, 15.8, 3.1, 5.8, 'hip', 'd']), roofOutline: [[1251.85, 1727.65], [1261.49, 1727.6], [1261.41, 1710.9], [1251.77, 1710.94]] },
    add: [{ kind: 'porch', face: 'front', roof: 'main', depth: 2.0, u0: 0, u1: 1, columns: 4, surveyedSupports: true,
        postWidth: .24, postColour: '#ece3c8', colour: '#8e8578', railing: true, deckColour: '#9a958c', stepAt: .47,
        postBase: { colour: '#a39d90', material: 'stone', width: .5, height: 1.0, toGrade: true } },
      esSash(.223, 1.0, '#5b4a3c', .8, 1.45), { ...esDoor(.377, '#f1eee6', .9), w: .85 }, esSash(.697, .9, null, .6, 1.65),
      esSash(.53, .9, '#5b4a3c', .8, 1.4, 'left'), esSash(.79, .9, '#5b4a3c', .8, 1.4, 'left'),
      esStack([1254.3, 1722.0], 240.974, 6.5, .55, '#9b5a45')],
    outline: [[1251.82, 1725.65], [1261.46, 1725.6], [1261.41, 1710.9], [1251.77, 1710.94]],
  }],
]);
esSurvey('Jackson Street', [992.86, 1741.02], [
  // Slate-blue board-sided ranch under light brown shingles, low pitched: a
  // white-trimmed sash at the east end, an inset porch on three slim posts
  // before a paired sash and the white storm door, one more sash, and a
  // blank west gable end (2778, 14-21 m).
  [711829670, [2778, 2782, 2783], {
    style: esSiding('#4c5a6e', '#a08468', '#f1f1ee'),
    fit: { ...esBase(.2, '#8f8c86'), outlineWalls: false, blankFaces: ['right'], parts: [
      { c: [1006.6, 1757.7], w: 13.1, d: 9.4, angle: 1.6, eave: 2.45, ridge: 3.6, type: 'gable', ridgeDir: 1.6, datum: 235.268 },
    ], roofOutline: [[1013.25, 1753.17], [1000.17, 1752.81], [999.9, 1762.17], [1012.98, 1762.55]] },
    add: [{ kind: 'porch', face: 'front', roof: 'main', depth: 1.2, u0: .29, u1: .71, columns: 3, surveyedSupports: true,
        postWidth: .12, postColour: '#4c5a6e', colour: '#4c5a6e', concreteColour: '#a4a19a' },
      esSash(.17, 1.1, null, .4, 1.3), esSash(.35, 1.4, null, .4, 1.3), { ...esDoor(.56, '#f2f2ee', 1.0), w: .85 },
      esSash(.84, 1.1, null, .4, 1.3)],
    outline: [[1013.25, 1753.17], [1009.34, 1753.06], [1009.36, 1754.26], [1003.7, 1754.11], [1003.68, 1752.91], [1000.17, 1752.81], [999.9, 1762.17], [1012.98, 1762.55]],
  }],
]);

esSurvey('Jackson Street', [961.9, 1740.49], [
  // Pale blue-grey vertical-sided mid-century house: a shallow front gable
  // over the west two thirds with a wide overhang and clerestory panes under
  // it, a tall window wall in two bays over low sashes beside the glazed
  // door, a boarded sash; a lower brown-shingled wing to the east with one
  // sash (2774, 9-21 m).
  [232242204, [2774, 2779, 2780], {
    style: esSiding('#b9c3cc', '#6a5b4e', '#f2f2ee'),
    fit: { ...esBase(.2, '#9a968e'), outlineWalls: false, parts: [
      esBox([964.8, 1752.95], [973.4, 1765.0], 234.844, 2.4, 3.6, 'gable', 'ns', -.01),
      esBox([970.0, 1752.85], [979.35, 1761.5], 234.844, 2.3, 3.25, 'gable', 'ew', -.01),
    ] },
    add: [esSash(.2, 1.0, null, .7, 1.0), esSash(.53, .75, null, .7, 1.0), { ...esDoor(.648, '#eeeeea', 1.0), w: .85 },
      { ...esPicture(.732, 1.05, .25, 1.8), frame: '#f2f2ee' }, { ...esPicture(.81, 1.0, .25, 1.8), frame: '#f2f2ee' },
      esGableLight(.66, .9, 2.25, .4), esGableLight(.75, .9, 2.25, .4)],
  }],
]);
esSurvey('Jackson Street', [992.86, 1741.02], [
  // Detached two-car garage in grey vertical siding with white trim under
  // dark shingles, its gable to the street: two white sectional doors with
  // slit lights and an octagonal louvred vent over them; a strip of old
  // white lap siding at the east corner (2779, 9-14 m).
  [504111994, [2779, 2774], {
    style: { ...esSiding('#b3b8bc', '#3f3f40', '#f2f2ee'), form: 'other', storeys: 1 },
    fit: { ...esBase(.1, '#a5a39e'), outlineWalls: false, parts: sections(-1.5449, 235.25, [988.74, 1758.55, 7.94, 9.26, 2.97, 4.03, 'gable', 'd']) },
    add: [{ ...esGarage(.263, 2.7, '#f2f2ee'), h: 2.0, windows: 2 }, { ...esGarage(.664, 2.65, '#f2f2ee'), h: 2.0, windows: 2 },
      esVent(.465, 2.6, 'front', .55, .55), { ...esCladding(0, .07, 'siding', '#e9e9e5', 2.15), face: 'front' }],
  }],
]);
esSurvey('Jackson Street', [1315.16, 1737.92], [
  // Pale blue lap-sided bungalow under a grey shingled hip roof on a grey
  // block foundation: a corner porch inset under the main roof on two white
  // columns over block piers, white lattice rails and side steps, before a
  // grey door, a lantern and the white door with an oval light; a tall sash
  // and a small one down the east side (2855, 13-20 m).
  [884447763, [2855, 2856], {
    style: esSiding('#b9c6d0', '#77797b', '#f4f4f0'),
    fit: { ...esBase(.5, '#9a968e', 'block'), roofOutline: [[1297.55, 1713.01], [1297.35, 1727.19], [1306.07, 1727.32], [1306.28, 1713.14]] },
    add: [{ kind: 'porch', face: 'left', roof: 'main', depth: 1.8, u0: .05, u1: 1, columns: 2, surveyedSupports: true,
        postWidth: .26, postColour: '#f4f4f0', colour: '#f4f4f0', railing: true, railPattern: 'lattice', deckColour: '#8f8a80', stepAt: .25,
        postBase: { colour: '#8f8a80', material: 'stone', width: .45, height: .9, toGrade: true } },
      { ...esDoor(.277, '#5a5f63', 2.1, 'left'), w: .75 }, { ...esLamp(.43, 'left') }, { ...esDoor(.535, '#f4f4f0', .9, 'left'), w: .8 },
      esSash(.247, .82, null, .45, 1.5), esSash(.594, .62, null, 1.05, .9)],
    outline: [[1297.55, 1713.01], [1297.35, 1727.19], [1297.8, 1727.2], [1297.79, 1725.4], [1306.05, 1725.52], [1306.28, 1713.14]],
  }],
]);

esSurvey('Jackson Street', [1025.76, 1609.47], [
  // Not a house: a pale blue-grey ribbed-steel railroad building with white
  // trim under a grey steel roof, blank in the north gable end; a grey steel
  // door by the corner and a window unit with an air conditioner down the
  // west side (2741, 19-24 m).
  [669867720, [2741, 2742], {
    style: { wall: 'metal', wallColour: '#b6c3cc', trim: '#f2f2ee', roofColour: '#8a8f93', roofMaterial: 'metal', metalPanelWidth: .45, form: 'other', storeys: 1 },
    fit: { foundation: { height: .15, material: 'concrete', colour: '#a5a39e' }, blankFaces: ['left'], outlineWalls: false, parts: [
      { c: [1036.9, 1635.2], w: 12.4, d: 6.4, angle: 3.137, eave: 3.5, ridge: 4.55, type: 'gable', ridgeDir: 3.137, datum: 237.64 },
    ] },
    add: [{ ...esDoor(.065, '#707478', 3), w: .9 }, esFramed(.78, .7, 1.1, .6, 'front', null, '#f2f2ee')],
  }],
]);
esSurvey('Jackson Street', [961.9, 1740.49], [
  // Taupe vinyl storey-and-a-half house with its steep gable to the street
  // under blue-grey shingles: a louvred vent at the peak, a blue-shuttered
  // sash in the half storey and two shuttered sashes below (2772, 17 m).
  [106187736, [2772, 2773], {
    style: { ...esSiding('#b9ae98', '#4c5560', '#f4f4f0'), shutters: '#4f7391' },
    fit: esBase(.3, '#9a968e'),
    add: [esVent(.522, 5.55, 'front', .3, .35), { ...esSash(.527, .75, '#4f7391', 3.26, 1.2), gable: true },
      esSash(.35, .75, '#4f7391', .85, 1.18), esSash(.715, .75, '#4f7391', .85, 1.18)],
  }],
]);

esSurvey('Jackson Street', [1023.15, 1741.2], [
  // Not a house: a long white ribbed-steel shed under a single-pitch white
  // steel roof, its south end blank but for a downspout (2784, 13-16 m).
  [352866771, [2784], {
    style: { wall: 'metal', wallColour: '#c9d0da', trim: '#d5dae2', roofColour: '#e4e4e0', roofMaterial: 'metal', metalPanelWidth: .45, form: 'other', storeys: 1 },
    fit: { foundation: { height: .1, material: 'concrete', colour: '#a5a39e' }, blankFaces: ['front'], parts: sections(1.5572, 236.6, [1023.19, 1708.02, 5.3, 30.7, 2.75, 3.5, 'shed', 'd', { eaves: [2.75, 3.5] }]) },
    add: [esDrain(.03),
      ...Array.from({ length: 10 }, (_, i) => ({ kind: 'garage-door', face: 'right', u: +(.05 + i * .1).toFixed(3), w: 2.35, h: 2.2, colour: '#b9c1cc', panel: 'roll-up' }))],
  }],
]);
esSurvey('Jackson Street', [1170.45, 1741.03], [
  // Navy board-and-batten garage with white trim under a low dark roof,
  // its eave side to the street: a white entry door at the west corner and
  // two white sectional doors with a row of lights (2788, 21-26 m).
  [627959457, [2788], {
    style: { ...esSiding('#2d3747', '#3f4246', '#f2f2ee'), wall: 'wood', form: 'other', storeys: 1 },
    fit: { ...esBase(.1, '#a5a39e'), outlineWalls: false, parts: [
      { c: [1176.5, 1770.4], w: 10, d: 8.7, angle: 1.604, eave: 2.6, ridge: 3.6, type: 'gable', ridgeDir: 1.604, datum: 239.333 },
    ] },
    add: [{ ...esDoor(.045, '#f2f2ee', 1.2), w: .8 }, { ...esGarage(.254, 2.9, '#f2f2ee'), h: 1.95, windows: 2 },
      { ...esGarage(.679, 2.85, '#f2f2ee'), h: 2.05, windows: 2 }],
  }],
  // Not a house: a red ribbed-steel shop, a lean-to at its west end sloping
  // down from the main eave, a black steel door with a lamp over it and a
  // small vent beside (2789, 13-23 m).
  [1000886777, [2789], {
    style: { wall: 'metal', wallColour: '#b8262c', trim: '#b8262c', roofColour: '#5b5d60', roofMaterial: 'metal', metalPanelWidth: .9, form: 'other', storeys: 1 },
    fit: { foundation: { height: .1, material: 'concrete', colour: '#a5a39e' }, outlineWalls: false, parts: [
      esBox([1161.1, 1713.8], [1174.6, 1723.45], 239.326, 3.5, 4.2, 'gable', 'ew', -.012),
      { c: [1158.2, 1718.6], w: 9.65, d: 5.8, angle: 3.13, eave: 3.45, ridge: 3.45, type: 'shed', ridgeDir: 3.13, eaves: [3.45, 2.1], datum: 239.326 },
    ] },
    add: [{ ...esDoor(.81, '#2b2b2d', 3), w: .9 }, { ...esLamp(.81), y: 2.85 }],
  }],
]);

export const eastSouthIds = [...esHomes.keys()];

export const eastSouthPass = {
  name: 'Southeast homes (Reynard, Herriman, St Paul, Orchard, Turner, Milwaukee, Brunswick, Lily, Gale, Edgerton, Hill, Jefferson)',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const spec = esHomes.get(b.id);
    if (!spec || b.kind !== 'house') return b;
    return esApplyStreetFit(b, spec);
  },
  finish(course) {
    // The closer of the two 2020 returns sits inside the second porch
    // in both Woodward views. Keep the larger crown north of the steps.
    const blue = course.buildings.find(b => b.id === 618996035);
    if (blue?.fit?.streetReference?.views?.includes(3110) &&
        !course.photoTreeExclusions?.some(([x,z]) => x === 839.5 && z === 1965.5)) {
      course.photoTreeExclusions = [...(course.photoTreeExclusions ?? []),[839.5,1965.5,7.654,3.5]];
    }
    // 3071 shows open lawn immediately below the Hill Street bay. Both
    // short returns are on the roof or against the wall, unlike the maple
    // at the south end which appears in both directions.
    const home = course.buildings.find(b => b.id === 451958111);
    if (!home?.fit?.streetReference?.views?.includes(3071)) return;
    const excluded = course.photoTreeExclusions ?? [];
    if (excluded.some(([x,z]) => x === 573.5 && z === 2081.5)) return;
    course.photoTreeExclusions = [...excluded, [573.5,2081.5,6.214,2.5], [570.5,2079.5,6.549,4]];
  },
};
