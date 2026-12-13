// Churches, civic buildings, schools and neighbourhood businesses, fitted to
// Chillicothe Street References (December 2026 survey). The first listed view
// of each building is the principal photo it was compared against. Footprints,
// measured roof parts and fronts are kept; steeples and porticoes are extra
// roof parts over the measured outline. u runs from the viewer's left while
// facing each wall; heights are metres above the fitted floor.
//
// Not fitted here (reason in brackets):
// 306905338 First Christian, 625987948, 458498309, 543097480, 55682955,
// 695738044, 964922944, 235620253, 426380081, 428917596, 209164303, 823001743,
// 647178996 Codes Dispensary, 724276401, 924 Bishop Hogan campus, and the
// Washington district facades 472827175, 743911827, 842188272, 275700734,
// 429843175, 932496395 H&R Block, 519184126, 658491041 Images Hair (dedicated
// modules already build them). 277890408 Bank Midwest and the Locust /
// Harvester / Industrial corridor stores (corridor pass). 893 (behind
// Trader Jon's, north-washington pass), 844 N.V. Nails (seen only from North
// Washington Street). 872 school district shop (its only views, 2348 and
// 2343, stand 39.3 m and more from the outline, outside the survey guard). 293071901 Soul's Harbor (hidden by a tree in its only
// view, 816). 956 Hutchinson & Co (at the frame edge of 2225 and 2209).
// 53483598 (behind a bungalow in 2165). 427 (aquatic park bath house behind
// the fence, 2023). 613099366 Anytime Fitness and 234482600 Applebee's (views
// 336/1804 and 1802/291 stand 39.5 m and 41.6 m or more from the outline).
// 961 First Baptist (916 shows a porte-cochere and glazed lobby the measured
// outline does not separate from the sanctuary). 138 Shawnee Drive (a
// sprawling multi-wing brick complex whose pitched wing roofs the single
// measured flat roof part does not carry). The south industrial sheds
// 302052837, 261980550, 152650262, 154577821, 753507150, 86595394, 436338187,
// 220658292, 433114713, 582832985, 417732122, 893066924, 2463374475
// (south-workshops models) and 823000741, 823003667, 823002658, 823003973,
// 823001290 (industrial sheds, not churches, civic buildings, schools or
// shops). 653911667 MAG and 1041371776 O'Reilly are only typed as stores by
// south-workshops, so their seen service sides are fitted here.
import { frontage as lmFrontage, applyStreetFit as lmApplyStreetFit } from './neighborhood-photo-fits.js';

const { white: lmWhite, sash: lmSash, door: lmDoor, lamp: lmLamp, drain: lmDrain,
  porch: lmPorch, cladding: lmCladding, bush: lmBush } = lmFrontage;

const lmTall = (u, w, y, h, face = 'front', panes = [1, 2]) =>
  ({ kind: 'window', u, w, y, h, face, style: 'double-hung', panes });
const lmVent = (u, y, w, h, face = 'front', colour = lmWhite) => ({ kind: 'gable-vent', face, u, y, w, h, colour });
const lmCone = (u, h, w, face = 'front', out = .9, colour = '#3f5a2e') => ({ kind: 'cone', u, w, h, colour, out, face });
// A square steeple base standing on the ridge, measured as a chimney stack.
const lmTower = (pos, datum, top, size, colour = '#efeee8') => ({ kind: 'chimney', pos, datum, height: top - datum,
  w: size, d: size, material: 'siding', colour, capColour: colour });
// The spire over that base. Its ring stays inside the base so the base
// corners clear the spire roof.
const lmSpire = (c, angle, datum, base, peak, size, colour = '#efeee8', crossFinial) => ({
  c, w: size, d: size, angle, ridgeDir: angle, datum, eave: base - datum, ridge: peak - datum, type: 'spire',
  roofColour: colour, ...(crossFinial ? { crossFinial } : {}) });
// Vertical white boards painted up a gable from grade, side by side.
const lmPanel = (centre, width, span, top, face = 'front', colour = '#f1f0ea') => {
  const count = Math.ceil(width / .26), step = width / count / span;
  return Array.from({ length: count }, (_, i) => {
    const u = centre + (i - (count - 1) / 2) * step;
    return { kind: 'wall-trim', face, from: [u, -.05], to: [u, top], w: .3, colour };
  });
};

// Black-framed sash for the old masonry school.
const lmFramed = (u, w, y, h, face = 'front') => ({ kind: 'window', u, w, y, h, face, style: 'double-hung', panes: [1, 2], frame: '#2d2b29' });
// A horizontal stone band across one wall.
const lmBelt = (y, face, w = .22, colour = '#d3c8ad', u0 = .002, u1 = .998) => ({ kind: 'wall-trim', face, from: [u0, y], to: [u1, y], w, colour });
// A vertical corner trim strip.
const lmCorner = (u, face, colour = '#5d4a3e') => ({ kind: 'wall-trim', face, from: [u, -.05], to: [u, 3.6], w: .16, colour });
// A paved lot as a measured pavement strip, joined to the street along its side.
const lmLot = (path, width, material) => ({ path, widths: path.map(() => width), material, streetEntrance: false });

const LANDMARKS = new Map();
function lmSurvey(street, camera, rows) {
  for (const [id, kind, views, spec] of rows) LANDMARKS.set(id, { ...spec, kind, streetReference: { street, camera, views } });
}

// Church of Christ, Elm Street at Herriford, from the 2148-2149 positions east of the lot.
lmSurvey('Elm Street', [340.2, 2093.3], [
  // Red-brick church on a grey concrete base. The east gable wing carries a
  // full-height white panel up into the gable, lettered CHURCH OF CHRIST in
  // grey about two thirds up, a louvred vent above it under the peak, and
  // downspouts at both corners; the lower nave to the south shows two tall
  // white-framed windows and a slim white steeple near its south end. A small
  // brick-pillared entry porch sits in the inside corner. The north wall has
  // six tall windows spaced about 3 m apart. No conifer in front of the gable.
  [196821727, 'civic', [2148, 2149], {
    style: { wall: 'brick', wallColour: '#8a412f', roofColour: '#6b6966', roofMaterial: 'shingle', trim: lmWhite },
    fit: { noSign: true, signText: ['CHURCH', 'OF', 'CHRIST'],
      signAt: { face: 'front', u0: .835, u1: .871, y0: 3.3, y1: 4.55, out: .09, ink: '#5d5e61' } },
    parts: [
      lmSpire([302.6, 2122.6], 3.138, 240.488, 248.6, 251.7, .84),
    ],
    add: [
      lmTower([302.6, 2122.6], 240.488, 248.6, 1.2),
      lmCladding(0, .46, 'block', '#a7a39a', .33), lmCladding(.703, 1, 'block', '#a7a39a', .3),
      lmTall(.097, 1.1, 1.32, 1.57), lmTall(.258, 1.1, 1.32, 1.57),
      ...lmPanel(.853, 1.95, 32.2, 6.1), { ...lmVent(.853, 6.28, 1.0, .45), shape: 'rect' },
      lmDrain(.706), lmDrain(.997), lmDrain(.44),
      lmPorch(.462, .56, 2.4, 'shed', 2, { colour: lmWhite, postColour: '#8a412f', postWidth: .5 }),
      lmDoor(.5, '#e9e8e2', .5),
      ...[.089, .198, .31, .423, .541, .662].map(u => lmTall(u, 1.15, 1.3, 1.6, 'right')),
      lmDrain(.005, 'right'), lmDrain(.369, 'right'),
    ],
    planting: [.03, .075, .12].map(u => ({ ...lmBush(u, 1.8, .55, '#5b7538', 2.0), face: 'right' })),
  }],
]);

// Mount Zion Baptist Church (unnamed in the map data), Waples Street at Asher.
lmSurvey('Waples Street', [343.3, 2656.3], [
  // White lap-sided church under a long grey shingle gable. A white gabled
  // portico in the middle of the south side, open on two white posts (the
  // measured outline takes it in; its part is `open`), carries the steeple
  // (square base, spire and cross). Tall narrow dark windows either side, a white door with a
  // lantern and one window under the portico, a white service door near the
  // east end; clipped arborvitae either side. 552 shows two windows and a
  // round vent in the east gable and a row of windows along the north wall.
  [17212116, 'civic', [2008, 552, 551], {
    style: { wall: 'siding', wallColour: '#f0efe9', roofColour: '#77777a', roofMaterial: 'shingle', trim: lmWhite },
    fit: { noSign: true, foundation: { height: .2, material: 'concrete', colour: '#a29e95' } },
    parts: [
      { c: [354.9, 2635.2], w: 6.6, d: 5.0, angle: 1.552, ridgeDir: 0, datum: 232.892, eave: 2.6, ridge: 4.6, type: 'gable',
        open: { postWidth: .2 } },
      lmSpire([354.9, 2632.0], 1.552, 232.892, 239.15, 241.6, .84, '#f2f1ec', { height: .7, width: .45 }),
    ],
    add: [
      lmTower([354.9, 2632.0], 232.892, 239.15, 1.2, '#f2f1ec'),
      lmTall(.058, .66, .75, 1.42, 'left'), lmTall(.168, .66, .75, 1.42, 'left'),
      lmTall(.704, .56, .78, 1.35, 'left'), lmTall(.78, .56, .78, 1.35, 'left'),
      { ...lmDoor(.912, '#efeee8', .5, 'left'), w: .9 },
      lmLamp(.343, 'left'), { ...lmDoor(.405, '#f2f1ec', .45, 'left'), w: .92 },
      lmTall(.452, .78, 1.0, 1.05, 'left', [2, 1]),
      lmTall(.727, .64, 1.15, 1.3), lmTall(.81, .64, 1.15, 1.3), lmVent(.555, 4.35, .62, .62),
      ...[.057, .213, .284, .362, .441, .502, .58, .66].map((u, i) => lmTall(u, i ? .66 : .9, 1.0, 1.32, 'right')),
    ],
    planting: [lmCone(.265, 2.1, .95, 'left'), lmCone(.6, 2.1, .95, 'left')],
    // Striped asphalt lot between the church and Waples Street.
    driveway: lmLot([[378, 2646.3], [347, 2646.3]], 14, 'asphalt'),
  }],
]);

// House of Prayer, Herriford Street at Violet, from 1888 (south-east) and 516 (east).
lmSurvey('Herriford Street', [715.2, 2686.3], [
  // White vertical-rib metal building with a white standing-seam gable roof on
  // a white-painted block base that rises out of the ground toward the east.
  // Four tall narrow windows high on the south wall. On the east gable a
  // low shed-roofed porch over a grey composite deck with dark railings,
  // steps down to the south, a white door between two lanterns and a louvre
  // under the apex.
  [878723407, 'civic', [1888, 516, 1939], {
    style: { wall: 'metal', wallColour: '#efefeb', roofColour: '#e1e3e1', roofMaterial: 'metal', metalPanelWidth: .4, trim: lmWhite },
    fit: { noSign: true, floor: 231.9, foundation: { height: 1.2, material: 'block', colour: '#eeede8' } },
    add: [
      ...[.163, .361, .489, .619].map(u => lmTall(u, .56, .82, 1.34, 'front', [1, 1])),
      lmDrain(.99), lmDrain(.01),
      lmPorch(.156, .715, 2.4, 'shed', 2, { face: 'right', railing: true, colour: '#4b4e52', postColour: '#5b5e62',
        postWidth: .16, deckColour: '#5f6266', stepSide: 'left', stepRails: true, stepRailColour: '#3e4145',
        balusterColour: '#3e4145' }),
      { ...lmDoor(.541, '#f2f2ee', .5, 'right'), w: 1.0 }, lmLamp(.426, 'right'), lmLamp(.67, 'right'),
      lmVent(.55, 4.3, .75, .4, 'right'), lmDrain(.953, 'right'),
    ],
    // Concrete pad along the south wall to Violet Street, gravel apron to Herriford.
    driveway: { ...lmLot([[704.5, 2678], [686.5, 2678]], 5.2, 'concrete'),
      branches: [lmLot([[714, 2677], [706.5, 2677]], 6, 'gravel')] },
  }],
]);

// Old Bishop Hogan school building, Washington Street at John F Kennedy Avenue (2633, from the south-east).
lmSurvey('John F Kennedy Avenue', [499.8, 1227.2], [
  // 1890s red-brick school on a raised basement under a light grey standing-
  // seam hip roof with a front-gabled dormer. The south front has a projecting
  // centre pavilion with a stone-trimmed pediment and a round-arched entrance,
  // two window bays either side with round-arched upper windows. The long east
  // side has ten window columns: tall main-floor and upper sashes with black
  // frames and stone sills, buff stone belt courses between the floors. The
  // small basement lights are left out to keep the near mesh in budget.
  // The north half of the east side is behind a tree; its columns mirror the
  // visible south half.
  [947, 'school', [2633], {
    style: { wall: 'brick', wallColour: '#9a4431', roofColour: '#b9bcba', roofMaterial: 'metal', metalPanelWidth: .5, trim: '#d8d1bf' },
    fit: { noSign: true },
    parts: [{ c: [465.4, 1213.4], w: 4, d: 5.2, angle: 3.131, ridgeDir: 3.131, eave: 11.3, ridge: 13.7, type: 'gable', roofColour: '#b9bcba' }],
    add: [
      ...[.133, .262, .71, .839].flatMap(u => [
        lmFramed(u, 1.0, 2.95, 2.1),
        { ...lmFramed(u, .95, 6.75, 1.9), style: 'arched', archRise: .48 }]),
      { kind: 'door', u: .486, w: 1.7, h: 3.0, style: 'round-arch', colour: '#5c3a2a', archColour: '#d8d1bf', face: 'front' },
      { ...lmFramed(.486, 1.2, 6.75, 1.9), style: 'arched', archRise: .6 },
      ...[.056, .147, .239, .335, .47, .56, .665, .761, .853, .944].flatMap(u => [
        lmFramed(u, 1.05, 2.95, 2.1, 'right'), lmFramed(u, 1.05, 6.75, 2.3, 'right')]),
      ...['front', 'right'].flatMap(face => [lmBelt(2.6, face), lmBelt(6.4, face), lmBelt(10.4, face, .18)]),
    ],
  }],
]);

// Snow Street warehouse (2 storey-high metal shed north of the rail spur), 1008 from the street.
lmSurvey('Snow Street', [191.0, 743.4], [
  // Weathered beige corrugated-metal wall under a low roof: four small
  // windows low on the wall, two square louvres above, downspouts with teal
  // shoes at the bay lines. No sign on this side.
  [672, 'commercial', [1008], {
    style: { wall: 'metal', wallColour: '#cbc2a8', roofColour: '#a9a79f', roofMaterial: 'metal', trim: '#bdb59d' },
    fit: { noSign: true },
    add: [
      ...[.314, .42, .523, .642].map(u => ({ ...lmSash(u, .95, null, .25, 1.25), panes: [1, 2], frame: '#c8c0a8' })),
      lmVent(.505, 1.95, .55, .5, 'front', '#8a8476'), lmVent(.642, 1.98, .55, .5, 'front', '#8a8476'),
      lmDrain(.398), lmDrain(.669), lmDrain(.16),
    ],
  }],
]);

// Grand River Historical Society Museum, Irving Avenue (1047 from the east).
lmSurvey('Irving Avenue', [-179.0, 974.9], [
  // White vertical-rib metal hall with a white metal roof falling to the
  // long blank east wall; the south gable end sits on a brown brick front
  // with a window and a white door under a small hood at its east end. The
  // roof is a low gable here; it keeps the measured eave with an estimated
  // 1.4 m rise to the north-south ridge.
  [788, 'commercial', [1047], {
    style: { wall: 'metal', wallColour: '#eef0ee', roofColour: '#e9ebe8', roofMaterial: 'metal', metalPanelWidth: .9, trim: '#f2f3f1' },
    fit: { noSign: true, blankFaces: ['right', 'back'] },
    retype: p => ({ ...p, type: 'gable', ridgeDir: 0, ridge: p.eave + 1.4 }),
    add: [
      lmCladding(.78, 1, 'brick', '#7f4a3a', 2.75),
      lmSash(.86, .8, null, .9, 1.35), { ...lmDoor(.95, '#f1f1ec', .5), w: .9 },
      lmDrain(.7, 'right'),
    ],
  }],
]);

// Mid-century school wing, Oak Street (2654 from the street).
lmSurvey('Oak Street', [809.1, 1181.4], [
  // Single-storey orange-tan brick classroom range under a flat roof with a
  // light coping. A continuous band of large steel-sash windows (three rows
  // of lights) fills the upper wall between narrow brick piers with
  // downspouts; small vents low in the brick. A glass entry toward the south.
  [239772032, 'school', [2654], {
    style: { wall: 'brick', wallColour: '#ab7150', roofColour: '#8d8b86', roofMaterial: 'membrane', trim: '#d6d1c4' },
    fit: { noSign: true },
    add: [
      ...[[.152, 6.2], [.26, 6.6], [.3495, 6.4], [.446, 7.4], [.536, 6.2], [.6225, 6.2], [.688, 2.2]].map(([u, w]) =>
        ({ kind: 'window', u, w, y: 1.34, h: 2.1, face: 'front', style: 'picture', panes: [Math.min(8, Math.round(w / 1.1)), 3], frame: '#d9d7cf' })),
      { kind: 'door', u: .735, w: 1.8, h: 2.3, double: true, glass: true, colour: '#7d8288', face: 'front' },
      lmDrain(.305), lmDrain(.395), lmDrain(.579), lmDrain(.666),
      lmBelt(3.88, 'front', .24, '#d6d1c4', .002, .782), lmBelt(1.3, 'front', .1, '#cdc6b6', .002, .782),
    ],
  }],
]);

// Friendly Auto Tire & Muffler, Green Street (1762 from the south-west, 1763).
lmSurvey('Green Street', [206.5, 3390.8], [
  // Red-brick service garage whose upper wall is a blue standing-seam metal
  // band wrapping the west and south sides. West front from the north: an
  // open service bay, a sign board, a glass door in a pale block surround
  // under a green sign, then two wide aluminium shop windows under the NAPA
  // AUTO CARE and FRIENDLY AUTO TIRE & MUFFLER signs.
  [1066146741, 'commercial', [1762, 1763], {
    style: { wall: 'brick', wallColour: '#8e432f', roofColour: '#7d8288', roofMaterial: 'membrane', trim: '#d9d6cc' },
    add: [
      ...['front', 'right'].map(face => ({ ...lmCladding(0, 1, 'metal', '#6c92c2', 5.4, 3.4), face })),
      { kind: 'garage-door', u: .108, w: 3.4, h: 3.0, colour: '#d8d8d4', openDepth: 6, wallAt: [232.95, 3356.55], panels: [6, 5], face: 'front' },
      lmCladding(.46, .55, 'block', '#bdb7aa', 2.6),
      { kind: 'door', u: .5, w: 1.0, h: 2.15, glass: true, colour: '#3b3d40', face: 'front' },
      { kind: 'window', u: .68, w: 5.0, y: .35, h: 2.05, style: 'picture-group', frame: '#2c2c2c', face: 'front' },
      { kind: 'window', u: .87, w: 4.3, y: .35, h: 2.05, style: 'picture-group', frame: '#2c2c2c', face: 'front' },
      lmSash(.06, 1.0, null, .5, 1.8, 'right'), { kind: 'door', u: .125, w: 1.0, h: 2.15, glass: true, colour: '#3b3d40', face: 'right' },
      { kind: 'window', u: .2, w: 1.8, y: .5, h: 1.8, style: 'picture', face: 'right' },
    ],
  }],
]);

lmSurvey('Green Street', [171.3, 3390.6], [
  // LendNation and its brick block, from across Green Street (1759; 1760).
  // The east unit is clad in grey and white ribbed metal with a teal
  // LendNation board (white lettering on teal) over a black-framed shop window. The rest of the north
  // wall is plain red brick: a white steel door, two small windows, two
  // boarded openings, meters and conduit, and a brick chimney behind the
  // parapet.
  [1071969586, 'commercial', [1759, 1760], {
    style: { wall: 'brick', wallColour: '#9b4934', roofColour: '#8e8c87', roofMaterial: 'membrane', trim: '#e4e2dc' },
    fit: { noSign: true, signText: 'LendNation',
      signAt: { face: 'right', u0: .118, u1: .252, y0: 4.4, y1: 5.15, out: .08, board: '#2f9296', ink: '#f6f7f4' } },
    add: [
      lmCladding(0, .305, 'metal', '#6d7174', .95), lmCladding(0, .305, 'metal', '#f1f1ee', 3.75, .95),
      lmCladding(0, .115, 'metal', '#727679', 6.6, 3.75), lmCladding(.255, .305, 'metal', '#727679', 6.6, 3.75),
      lmCladding(.115, .255, 'metal', '#727679', 4.35, 3.75), lmCladding(.115, .255, 'metal', '#727679', 6.6, 5.2),
      lmCladding(.115, .255, 'metal', '#3a3d40', 5.2, 4.35),
      { kind: 'window', u: .173, w: 3.4, y: .95, h: 1.35, style: 'picture-group', frame: '#262626' },
      { ...lmDoor(.354, '#f1f1ec', 1.6), w: .95 },
      lmSash(.51, .85, null, 1.25, .8), lmSash(.572, .85, null, 1.25, .8),
      lmCladding(.749, .8, 'block', '#83857f', 2.75, .95), lmCladding(.873, .923, 'block', '#83857f', 2.75, .95),
      { kind: 'chimney', pos: [165.3, 3407.6], datum: 220.995, height: 7.8, w: .95, d: .95, material: 'brick', colour: '#8f3d2b', capColour: '#6b6b6b' },
    ].map(f => f.kind === 'chimney' ? f : { ...f, face: 'right' }),
  }],
]);

lmSurvey('Green Street', [31.1, 3391.8], [
  // New Life Church (1754 from the north-east): dark red-brown brick hall whose north gable carries a
  // large light-stone cross over a dark painted base. Along the east side a
  // covered porch on white square columns with dark railings and steps down
  // at the north end; the hall door and a window stand behind it. The
  // measured outline includes the porch, so the hall roof is fitted over the
  // walled part only.
  [676049670, 'civic', [1754], {
    style: { wall: 'brick', wallColour: '#6e3326', roofColour: '#57524f', roofMaterial: 'shingle', trim: '#f0efe9' },
    fit: { noSign: true, outlineWalls: false, blankFaces: ['left'] },
    retype: p => ({ ...p, c: [20.5, 3414.7], d: 11.2 }),
    add: [
      { kind: 'wall-trim', face: 'left', from: [.509, 2.6], to: [.509, 5.85], w: .3, colour: '#d9d4c4' },
      { kind: 'wall-trim', face: 'left', from: [.426, 4.95], to: [.592, 4.95], w: .3, colour: '#d9d4c4' },
      { ...lmCladding(0, 1, 'block', '#3b3736', .85), face: 'left' },
      { ...lmCladding(0, 1, 'block', '#3b3736', .85), face: 'back' },
      lmPorch(.02, .98, 5.4, 'shed', 7, { face: 'back', eaveDrop: .12, colour: '#f2f2ee', postColour: '#f2f2ee',
        postWidth: .3, stepSide: 'right', stepRails: true, stepRailColour: '#2a2827',
        deckColour: '#3f3b39', roofColour: '#57524f' }),
      { ...lmDoor(.9, '#e8e6df', .5, 'back'), w: 1.0 },
      lmSash(.82, .9, null, .8, 1.3, 'back'),
    ],
  }],
]);

// Chillicothe Police Department, Jackson Street (1129 from the south-west).
lmSurvey('Jackson Street', [-50.8, 1739.6], [
  // Single-storey red-brick station under a steep brown shingle mansard
  // band (fit.mansard, about 1.65 m tall, sloping back 0.55 m to the flat roof;
  // no dormers in 1129). The west end is blank but for a slit window; the south side has a
  // large square glass-block window under a dark awning, small wall lights and two glass
  // doors toward the east, facing a concrete lot.
  [87529062, 'civic', [1129], {
    style: { wall: 'brick', wallColour: '#8c4a38', roofColour: '#8a8781', roofMaterial: 'membrane', trim: '#d8d2c4' },
    fit: { noSign: true, mansard: { height: 1.65, run: .55, overhang: .2, colour: '#6a5d54', material: 'shingle', fasciaColour: '#5a4f47' } },
    add: [
      { kind: 'window', u: .72, w: .3, y: .8, h: 1.5, style: 'picture', frame: '#3a3a38', face: 'front' },
      { kind: 'window', u: .085, w: 2.1, y: .85, h: 1.45, style: 'picture', panes: [6, 5], frame: '#3a3a38', casingColour: '#c2c2ba', face: 'right',
        awning: { colour: '#3b3b3a', depth: .45, drop: .3, valance: .08 } },
      { kind: 'door', u: .484, w: 1.0, h: 2.15, glass: true, colour: '#3d3f42', face: 'right' },
      { kind: 'door', u: .735, w: 1.4, h: 2.15, glass: true, colour: '#3d3f42', face: 'right' },
      ...[.33, .46, .62].map(u => ({ kind: 'lantern', u, face: 'right', y: 2.1 })),
    ],
    driveway: lmLot([[-32, 1730.8], [-1.5, 1730.8]], 13.6, 'concrete'),
  }],
]);

// O'Reilly Auto Parts, service side on Waples Street (2014 from the north).
lmSurvey('Waples Street', [270.1, 2662.2], [
  // Cream vertical-rib metal building under a white metal roof. The north
  // side has one open overhead service door near its east end and three
  // wall lights high on the wall; an asphalt lot runs to the street. No sign
  // on this side.
  [1041371776, 'commercial', [2014], {
    style: { wall: 'metal', wallColour: '#e6e4dc', roofColour: '#cfd1cf', roofMaterial: 'metal', metalPanelWidth: .9, trim: '#eceae4' },
    fit: { noSign: true },
    add: [
      { kind: 'garage-door', u: .2, w: 2.3, h: 2.7, colour: '#cfcfcb', openDepth: 5, wallAt: [261.75, 2685.97], panels: [4, 6], face: 'front' },
      ...[.275, .458, .698].map(u => ({ kind: 'lantern', u, face: 'front', y: 3.4 })),
    ],
    driveway: { ...lmLot([[270, 2678.5], [236, 2678.5]], 14, 'asphalt'), branches: [lmLot([[270, 2668.4], [236, 2668.4]], 6, 'asphalt')] },
  }],
]);

// MAG Chrysler Dodge Jeep Ram, service side on Jameson Street (2039 from the west).
lmSurvey('Jameson Street', [98.4, 2858.1], [
  // Beige ribbed-metal service building: a white overhead door with a row
  // of lights, a small window and an open glass service entrance; gravel
  // yard to the street. No sign on this side.
  [653911667, 'commercial', [2039], {
    style: { wall: 'metal', wallColour: '#d3cdbd', roofColour: '#b8b6ae', roofMaterial: 'membrane', trim: '#c9c4b4' },
    fit: { noSign: true },
    add: [
      { kind: 'garage-door', u: .4985, w: 3.3, h: 2.95, colour: '#f2f2ef', panels: [4, 5], face: 'front' },
      { kind: 'window', u: .6045, w: 1.3, y: 1.3, h: .95, style: 'picture', frame: '#3a3a3a', face: 'front' },
      { kind: 'door', u: .645, w: 1.9, h: 2.3, double: true, glass: true, colour: '#3c3f42', face: 'front' },
    ],
    driveway: lmLot([[109.3, 2846], [109.3, 2884]], 12.4, 'gravel'),
  }],
]);

const LM_TREE_RETURNS = [
  [325.5, 2097.5, 6.9839324951171875, 2, 1], // conifer return in front of the Church of Christ gable (2148)
  [355.5, 2638.5, 4.677846908569336, 1.5, 0], // portico roof return at Mount Zion (2008)
  [464.5, 1216.5, 13.811935424804688, 2, 0], // cornice returns along the old Bishop Hogan front (2633)
  [458.5, 1216.5, 12.431411743164062, 2, 0],
  [475.5, 1200.5, 11.952178955078125, 2.5, 0], // east wall return; that lawn is open in 2633
  [471.5, 1216.5, 12.384735107421875, 2.5, 0], // tall tree before the school's north bays; 2633 shows lawn
  [232.5, 3373.5, 6.7305908203125, 2.5, 0], // returns off the Friendly Auto front and south corner (1762)
  [244.5, 3384.5, 6.6194915771484375, 2, 0],
  [249.5, 3384.5, 6.6255035400390625, 2.5, 0],
  [232.5, 3383.5, 6.712921142578125, 2.5, 0],
  [27.5, 3400.5, 4.37664794921875, 1.5, 0], // in front of the New Life porch steps (1754)
  [20.5, 3400.5, 7.18170166015625, 1.5, 1], // gable-apex return in front of the New Life cross
  [263.5, 2685.5, 6.4767303466796875, 2.5, 0], // returns along the O'Reilly north wall (2014)
  [245.5, 2685.5, 5.845947265625, 3, 0],
  [241.5, 2685.5, 5.8343658447265625, 2, 0],
  [159.5, 3405.5, 3.843693256378174, 1.5, 0], // at the LendNation north wall (1759)
  [-23.5, 1724.5, 4.8477783203125, 1.5, 0], // at the police station south wall (1129)
];

export const landmarkFrontsPass = {
  name: 'Churches, civic buildings, schools and neighbourhood businesses',
  fit(b) {
    const spec = LANDMARKS.get(b.id);
    if (!spec || b.kind !== spec.kind || b.fit?.streetReference || !b.roofParts?.length) return b;
    const { retype, parts, ...survey } = spec;
    const roof = retype ? b.roofParts.map(retype) : parts ? b.roofParts : null;
    const fit = roof ? { ...spec.fit, parts: [...roof, ...(parts ?? [])] } : spec.fit;
    return lmApplyStreetFit(b, { ...survey, fit });
  },
  finish(course) {
    if (!course.buildings?.some(b => LANDMARKS.has(b.id) && b.fit?.streetReference === LANDMARKS.get(b.id).streetReference)) return;
    const excluded = course.photoTreeExclusions ?? [];
    if (excluded.includes(LM_TREE_RETURNS[0])) return;
    course.photoTreeExclusions = [...excluded, ...LM_TREE_RETURNS];
  },
};
