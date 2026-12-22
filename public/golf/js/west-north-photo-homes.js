// Northwest homes (Walnut, Fairchild, Boyd, Borden, Normal, Broken Arrow,
// Oak, Miller and their neighbours), fitted to Chillicothe Street References
// (June 2026; 875 is July 2023). The first listed view is the principal photo
// each building was compared against in a render from the same camera.
// Footprints, LiDAR roof parts and fronts are kept; u runs from the viewer's
// left while facing each wall (left wall: from the back corner, right wall:
// from the front corner). Where a photo shows a wall shorter than its
// outline, u is read proportionally between the photographed corners.
// Not fitted, with the reason:
//   already photo-fitted by earlier surveys (style.source 'seen', so the hook
//     skips them): 104 of the 121 candidates, among them the Comanche and
//     Blackhawk duplexes, Cedar Crest, Arcadia, Adam, Doniphan, Miller, Oak,
//     Atkins, Bradley, Broken Arrow, Thompson, Oaklawn, Lambert, Woodcrest,
//     Ridgecrest, Meadowlane and Timberlane homes;
//   hidden: 917 (a large bush covers it, 532), 72606138 (shed behind a
//     juniper, 637), 90010000 (carport behind house 737, 1023);
//   too little seen: 150510 (only the top of a pale steel carport roof at
//     40 m in the cropped frame, 80), 502 (half behind a tree in 77 and 80,
//     and its maroon north gable sits 2-3 m west of the LiDAR ridge), 584 (at
//     the frame edge of 89 behind a tree; its brick east gable, raised
//     siding block and upper gable cannot be placed from one oblique view).
import { frontage as wnFrontage, applyStreetFit as wnApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, door as kitDoor, sash, three } from './photo-kit.js';

const { white: wnWhite, door: wnDoor, lamp: wnLamp, bed: wnBed } = wnFrontage;

const wnSash = (u, w, y, h, face = 'front', options) =>
  ({ kind: 'window', u, w, face, y, h, style: 'double-hung', panes: [w > 1.44 ? 2 : 1, 2], ...options });
const wnDrain = (u, face = 'front', colour) => ({ kind: 'downspout', u, face, ...(colour ? { colour } : {}) });
const wnClad = (face, u0, u1, material, colour, y1, y0 = -.08) =>
  ({ kind: 'cladding', face, u0, u1, material, colour, y0, y1 });
const wnOverhead = (u, w, h, colour, panels, options) =>
  ({ kind: 'garage-door', u, w, h, face: 'front', colour, panels, ...options });
const wnPorch = (u0, u1, depth, roof, columns, options) =>
  ({ kind: 'porch', u0, u1, depth, roof, columns, postWidth: .138, colour: wnWhite, soffit: true, ...options });
const wnBase = (height, colour, material = 'concrete') => ({ foundation: { height, material, colour } });
// Panel doors have no light; the street-fit default would glaze them.
const wnPlain = f => (f.plain ? { glazedPanel: null } : null);

const wnHomes = new Map();
function wnSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) wnHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// Irving Avenue, from the 828 position.
wnSurvey('Irving Avenue', [-179.03, 974.92], [
  // White steel pole garage, its gable to the street: red metal roof and red
  // rakes, a red brick wainscot all round, one wide white raised-panel
  // overhead door in a red surround, a six-light window with maroon shutters
  // either side and white downspouts at the corners; the east eave wall is
  // plain above the brick (1049). Gooseneck lamp and weathervane not drawn.
  [791, [828, 1049], {
    style: { wall: 'metal', wallColour: '#efefeb', roof: 'gable', roofColour: '#b9636a', roofMaterial: 'metal',
      metalPanelWidth: .91, trim: '#a3322b' },
    fit: { ...wnBase(.1, '#b1ada5'), blankFaces: ['left', 'right', 'back'] },
    add: [...['front', 'left', 'right', 'back'].map(face => wnClad(face, 0, 1, 'brick', '#8f4a3d', .9)),
      wnOverhead(.5, 5.9, 2.85, '#f3f3ef', [8, 5]),
      wnSash(.133, 1.2, 1.2, .85, 'front', { panes: [3, 2], shutters: '#7b3b40', frame: '#f5f5f1' }),
      wnSash(.867, 1.2, 1.2, .85, 'front', { panes: [3, 2], shutters: '#7b3b40', frame: '#f5f5f1' }),
      ...[.02, .98].flatMap(u => [wnDrain(u, 'right', '#f1f1ed'), wnDrain(u, 'left', '#f1f1ed')])],
  }],
]);

// Hillside Drive, from the 797-800 position in front of number 1115. All
// four views share one camera; its frames sit 1-2 m west of the outlines.
wnSurvey('Hillside Drive', [-973.86, 1119.01], [
  // Red board barn-garage with a charcoal shingled gambrel roof, its gambrel
  // end to the drive: two white overhead doors, each with a row of four
  // lights, a red pier between, white trim and a white square vent under the
  // peak (797, 800). The photographed end is about 6 m wide against the
  // 4.7 m outline; the doors keep the photo's proportions.
  [875, [797, 800], {
    style: { wall: 'metal', wallColour: '#b5322c', roof: 'gambrel', roofColour: '#4b4e51', trim: '#f2f2ee' },
    fit: { floor: 229.55, ...wnBase(.15, '#a8a49c'),
      parts: [{ c: [-941.45, 1098.6], w: 8.56, d: 4.67, angle: .777, ridgeDir: .777, type: 'gambrel',
        datum: 229.55, eave: 2.85, ridge: 6.45, gambrelBreak: [.39, .69] }] },
    add: [wnOverhead(.27, 1.9, 2.1, '#f4f4f0', [4, 4], { windows: 4 }),
      wnOverhead(.73, 1.9, 2.1, '#f4f4f0', [4, 4], { windows: 4 }),
      { kind: 'gable-vent', face: 'front', u: .5, y: 5.15, w: .5, h: .5, colour: '#f4f4f0' }],
  }],
  // Number 1115: white vinyl ranch under a light grey shingled low gable.
  // A pair of sash and a triple window with black shutters, a white storm
  // door with the lamp beside it on a concrete stoop with black rails, a
  // single shuttered sash at the east end, white downspouts and a long pink
  // flower bed (800). The ends of the ridge stand in from the eaves only as far as perspective puts them.
  [77037668, [800], {
    style: { wall: 'siding', wallColour: '#f0f0ec', roof: 'gable', roofColour: '#acadab', trim: wnWhite,
      form: 'ranch', storeys: 1 },
    fit: { ...wnBase(.3, '#cfccc4', 'block'),
      parts: sections(1.9882, 230.96, [-972.12, 1102.09, 15.1, 7.3, 3.1, 4.4]) },
    add: [wnSash(.127, 1.7, 1.05, .95, 'front', { shutters: '#1f2124' }),
      wnDoor(.423, '#f2f2ee', .45), wnLamp(.467),
      wnPorch(.36, .48, 1.25, 'none', 0, { concreteColour: '#bbb8b0', stepRailColour: '#1e1e1e', stepWidth: 1.1 }),
      { kind: 'window', face: 'front', u: .589, w: 2.45, y: .85, h: 1.3, style: 'picture-group', shutters: '#1f2124' },
      wnSash(.86, .95, .85, 1.3, 'front', { shutters: '#1f2124' }),
      wnDrain(.008), wnDrain(.992)],
    planting: [wnBed(.71, 8.6, .9, 9, '#e3a6c4')],
    outline: [[-977.44, 1095.95], [-964.0, 1101.91], [-966.8, 1108.22], [-980.24, 1102.26]],
  }],
  // White vinyl house west of 1115 with a light grey gable roof: a deck with
  // black baluster rails across the west half, a screened porch on white
  // posts, a black door, a gridded sash and a lamp, then a single white
  // overhead door at the east end (800, 799). The east gable end has one
  // sash under a narrow vent (799).
  [76520238, [800, 799], {
    style: { wall: 'siding', wallColour: '#f1f1ed', roof: 'gable', roofColour: '#a9aaa8', trim: wnWhite,
      form: 'ranch', storeys: 1 },
    fit: wnBase(.35, '#c9c6bf', 'block'),
    add: [wnPorch(.16, .66, 2.2, 'none', 0, { railing: [0, .8], colour: '#262626', deckColour: '#8f8579', stepAt: .88 }),
      wnPorch(.34, .54, .55, 'none', 4, { surveyedSupports: true, floorOffset: .03, screen: [0, 1], postWidth: .12,
        deckColour: '#8f8579' }),
      wnDoor(.55, '#1d1d1f', .5), wnSash(.623, .85, .9, 1.2, 'front', { panes: [2, 3] }), wnLamp(.689),
      wnOverhead(.89, 2.75, 2.1, '#f2f2ee', [4, 4]),
      wnSash(.516, .95, .9, 1.2, 'right'),
      { kind: 'gable-vent', face: 'right', u: .512, y: 3.45, w: .3, h: .7, colour: wnWhite },
      wnDrain(.008), wnDrain(.992)],
  }],
  // Sage-grey vinyl ranch under grey shingles, a lower hipped east wing with
  // a satellite dish. Its north wall, half behind a tree: a white sash, an
  // entry recessed under the eave with a white storm door, two white posts
  // and lattice, a wide double window and two more sash (798).
  [73834747, [798], {
    style: { wall: 'siding', wallColour: '#9ea38c', roof: 'gable', roofColour: '#707274', trim: wnWhite,
      form: 'ranch', storeys: 1 },
    fit: wnBase(.25, '#a19e95'),
    add: [wnSash(.269, .95, .9, 1.2, 'right'), wnSash(.427, .8, .9, 1.2, 'right'),
      wnDoor(.493, '#efefeb', .45, 'right'),
      wnPorch(.42, .56, .7, 'none', 2, { face: 'right', surveyedSupports: true, postWidth: .1, skirt: 'lattice',
        skirtColour: wnWhite }),
      wnSash(.629, 2.3, .9, 1.2, 'right'), wnSash(.786, 1.0, .9, 1.2, 'right'), wnSash(.927, 1.0, .9, 1.2, 'right'),
      wnDrain(.21, 'right'), wnDrain(.995, 'right')],
  }],
]);

// Dorney Drive, from the 89/91 position.
wnSurvey('Dorney Drive', [-426.97, 538.89], [
  // Greige vinyl raised ranch with a brown shingled hip: two white raised-
  // panel overhead doors under the living floor, a white panel door between
  // them below a lamp, two upper sash with plum shutters and a downspout at
  // the garage corner (91). The deck behind lattice at the west end is set
  // back and not drawn; the side walls keep their earlier features.
  [553, [91], {
    style: { wall: 'siding', wallColour: '#bcb3a2', roofColour: '#8a6f5a', trim: wnWhite },
    keep: f => f.face === 'left' || f.face === 'right',
    add: [wnOverhead(.49, 2.15, 2.0, '#f2f2ee', [4, 4]), wnOverhead(.868, 2.45, 2.0, '#f2f2ee', [4, 4]),
      { kind: 'door', u: .68, face: 'front', colour: '#f2f2ee', w: .75, h: 1.95, plain: true, floorOffset: -.27 },
      { kind: 'lantern', u: .624, face: 'front', y: 2.05 },
      wnSash(.473, .78, 3.0, .95, 'front', { shutters: '#4b3844' }),
      wnSash(.877, .75, 3.0, .95, 'front', { shutters: '#4b3844' }),
      wnDrain(.29), wnDrain(.995)],
  }],
  // Cream vinyl ranch under brown-grey shingles with a centred front cross
  // gable: one sash, a double sash, a white storm door, a teal accent wall
  // with a double window behind a cedar pergola on braced posts over the
  // patio, then one more sash (89).
  [586, [89], {
    style: { wall: 'siding', wallColour: '#e2d4b0', roofColour: '#8a7b6a', trim: wnWhite },
    keep: f => f.face === 'back',
    add: [wnSash(.139, 1.0, .85, 1.35), wnSash(.344, 2.0, .85, 1.35), wnDoor(.463, '#f2f2ee', .45),
      wnClad('front', .495, .741, 'siding', '#4b7d89', 2.74),
      wnSash(.646, 2.1, .85, 1.35), wnSash(.862, 1.0, .85, 1.35),
      wnPorch(.455, .735, 2.6, 'none', 2, { surveyedSupports: true, braces: true, colour: '#8a6a4a',
        postColour: '#8a6a4a', postTrim: false, concreteColour: '#aaa69d' }),
      wnDrain(.01), wnDrain(.99)],
  }],
]);

// Forest Drive, from the 875 position (July 2023).
wnSurvey('Forest Drive', [-237.63, 875.95], [
  // Red brick ranch under a light grey shingled hip. Two white sash at the
  // south end, then a long porch recessed under the eave: tan siding behind
  // white posts, a glazed white door and a triple sash on a low concrete
  // deck; a sash shows through the tree at the north end (875).
  [742, [875], {
    style: { wall: 'brick', wallColour: '#9b4d3d', roof: 'hip', roofColour: '#8b8e8c', trim: wnWhite },
    add: [wnSash(.117, 1.1, .9, 1.05), wnSash(.257, .95, .7, 1.25),
      wnClad('front', .39, .70, 'siding', '#c4b08c', 2.1),
      { kind: 'door', u: .415, face: 'front', colour: '#f0f0ec', w: .9, h: 1.95, glazedPanel: { sill: .95, tint: .3 } },
      wnSash(.566, 2.6, .55, 1.4, 'front', { panes: [3, 2] }),
      wnPorch(.39, .70, .75, 'none', 4, { surveyedSupports: true, postWidth: .14, concreteColour: '#b4b0a6' }),
      wnSash(.87, 1.6, .7, 1.25), wnDrain(.005), wnDrain(.995)],
  }],
]);

// Normal Street, from the 1065 position.
wnSurvey('Normal Street', [-48.29, 1080.53], [
  // Plain white steel building: a blank low-pitched gable end to the west
  // with white rakes, the north wall equally blank with a white downspout
  // at the corner (1065; hidden behind 873 in 1068).
  [870, [1065], {
    style: { wall: 'metal', wallColour: '#f1f1ee', roof: 'gable', roofColour: '#d2d4d1', roofMaterial: 'metal',
      metalPanelWidth: .91, trim: '#f4f4f1' },
    fit: { ...wnBase(.15, '#bdb9b1'), blankFaces: ['front', 'left'] },
    add: [wnDrain(.99, 'left')],
  }],
]);

// West Mohawk Road, from the 470 position.
wnSurvey('West Mohawk Road', [-109.06, -1069.58], [
  // Orange-red brick ranch under a low grey-brown shingled hip with white
  // fascia. Its north wall, partly behind a tree: a tall white sash near the
  // east end, a smaller sash near the west end and white downspouts at both
  // corners (470).
  [40, [470], {
    style: { wall: 'brick', wallColour: '#b0603f', roofColour: '#8d8a84', trim: wnWhite },
    keep: f => f.face !== 'left',
    fit: wnBase(.12, '#a8a59d'),
    add: [wnSash(.218, 1.0, 1.0, 1.55, 'left'), wnSash(.773, .9, .95, 1.05, 'left'),
      wnDrain(.01, 'left'), wnDrain(.99, 'left')],
  }],
]);

// Open carports mapped with their measured cover: the outline and roof stay,
// and the posts stand where the photo shows them.
const wnCovers = new Map([
  // Brown ribbed-steel gable carport on galvanised posts, open on all sides,
  // its gable end to the street beside the brown steel roof of 496 (79, 80).
  [150495, { street: 'Fairchild Street', camera: [-499.1, 393.68], views: [79, 80],
    roofColour: '#7b5448', trim: '#b5b8b4',
    posts: [0, .25, .5, .75, 1].flatMap(t => [
      [-481.836 - 6.696 * t, 405.64 - .219 * t], [-481.995 - 6.697 * t, 410.537 - .218 * t]]) }],
]);

// A cover may override the roof form, post width, deck thickness, roof
// material and panel width, or carry a measured flat plane (gas canopies).
function wnCover(b, { street, camera, views, roofColour, trim, posts, roof = 'gable', postWidth = .08,
  thickness = .05, material = 'metal', panel = .25, plane }) {
  if (!b.poly?.some(([x, z]) => Math.hypot(x - camera[0], z - camera[1]) < 39)) return b;
  return {
    ...b, kind: 'carport', door: null, closed: true, coverPosts: posts, coverPostWidth: postWidth,
    coverThickness: thickness, ...(plane ? { coverPlane: plane } : {}),
    style: { ...b.style, source: 'seen', form: 'carport', roof, roofMaterial: material,
      roofColour, trim, metalPanelWidth: panel },
    fit: { ...b.fit, continuousCover: true, streetReference: { street, camera, views } },
  };
}

// Western third of town (second candidate list, December 2026). Each block
// below is one survey group; wnSurvey adds homes and wnCovers.set adds open
// covers.
// <<wn-group A>>
// Group A: north-west and Bryan/Springhill/Cooper/State/Jansen/Calhoun/Summit/Magnolia/Highland.

// Springhill Street, from the 343/344 position.
wnSurvey('Springhill Street', [-184.04, 1175.03], [
  // Sage vinyl ranch under brown-grey shingles, its gable end to the west:
  // a small front-gabled entry porch on white posts at the east end over a
  // double window and a white storm door, a paired sash, a single overhead
  // door standing open between two lamps, a white downspout at the corner
  // and a paired sash beside the meter on the west gable end (343, 344).
  [933, [343, 344], {
    style: { wall: 'siding', wallColour: '#a9b090', roof: 'gable', roofColour: '#9a8e80', trim: wnWhite,
      form: 'ranch', storeys: 1 },
    fit: wnBase(.15, '#aba79f'),
    add: [wnSash(.079, 1.1, .9, 1.25), wnSash(.269, 1.4, .9, 1.25), wnDoor(.416, '#f2f2ee', .45),
      wnSash(.552, 1.6, .9, 1.25), wnLamp(.759),
      wnOverhead(.865, 2.75, 2.1, '#f2f2ee', [4, 4], { openDepth: 2.5 }), wnLamp(.961),
      wnPorch(.09, .47, 1.8, 'gable', 3, { concreteColour: '#b9b6ae' }), wnDrain(.995),
      wnSash(.49, 1.75, .9, 1.2, 'right')],
  }],
]);

// Springhill Street, from the 530/531 position.
wnSurvey('Springhill Street', [-230.47, 1162.62], [
  // Grey-sage vinyl one-and-a-half-storey house under a brown shingled hip
  // with a hipped dormer of two lights on the street slope and a brick
  // chimney behind it, on a rock-faced block foundation: a single sash and a
  // double window, then a porch in the north-west corner on square cream
  // columns over brick piers with the entry door and steps to the west
  // (530, 531). The second hipped dormer on the west slope is not drawn.
  [937, [530, 531], {
    style: { wall: 'siding', wallColour: '#a3a898', roof: 'hip', roofColour: '#a5836a', trim: '#e9e5d4' },
    fit: wnBase(.55, '#b6af9e', 'stone'),
    add: [wnSash(.124, 1.0, .95, 1.3), wnSash(.468, 1.9, .95, 1.3),
      { kind: 'dormer', face: 'front', u: .47, w: 2.6, style: 'hip' },
      { kind: 'chimney', u: .72, colour: '#8b5546' },
      wnDoor(.915, '#e9e5d4', .45),
      wnPorch(.80, 1, 2.4, 'shed', 2, { postWidth: .3, colour: '#e9e5d4', concreteColour: '#a89f92', stepAt: 1 })],
  }],
]);

// Bryan Street, from the 61/62/64 position.
wnSurvey('Bryan Street', [-623.92, 1275.01], [
  // Pale grey steel-panel house with a dark grey metal gable roof, its gable
  // to the street, a charcoal steel wainscot and charcoal trim: a porch the
  // full width of the gable under a lower metal shed roof on five grey wood
  // posts, a sash, a meter, a white panel door and a wide double window
  // (61, 62).
  [24189847, [61, 62], {
    style: { wall: 'metal', wallColour: '#c9ccca', roof: 'gable', roofColour: '#6b7074', roofMaterial: 'metal',
      metalPanelWidth: .91, trim: '#5b5f62' },
    fit: { ...wnBase(.1, '#aeaaa2'), parts: sections(1.5532, 235.22, [-636.56, 1245.98, 8.7, 11.6, 2.6, 4.3, 'gable', 'd', { gableColour: '#a3adb2', gableMaterial: 'metal' }]) },
    add: [wnClad('front', 0, 1, 'metal', '#5d6265', .9), wnClad('right', 0, 1, 'metal', '#5d6265', .9),
      wnSash(.24, .8, .75, 1.1), { kind: 'door', u: .5, face: 'front', colour: '#f2f2ee', w: .9, h: 2.0, plain: true },
      three(.77, 2.3, .75, 1.15), wnPorch(0, 1, 2.2, 'shed', 5, { postWidth: .14, colour: '#7d8183', concreteColour: '#b8b4ab' }),
      wnDrain(.03, 'right', '#5b5f62'),
      sash(.8, .8, null, .85, 1.1, 'right')],
    outline: [[-640.81, 1240.35], [-632.51, 1240.21], [-632.31, 1251.61], [-640.61, 1251.75]],
  }],
  // Cream clapboard bungalow under a brown-grey shingled hip with a hipped
  // three-light dormer: a full-width porch under the main roof on three
  // square cream columns over grey block piers, white baluster rails, grey
  // block steps, lattice under the deck, a glazed door between two sash, and
  // a pair of sash on the east wall (64).
  [764281645, [64], {
    style: { wall: 'siding', wallColour: '#e6e1cc', roof: 'hip', roofColour: '#8b8076', trim: '#f1efe6', porch: 'full' },
    fit: { ...wnBase(.8, '#9c978e', 'block'), roofOutline: [[-635.12, 1302.27], [-641.42, 1302.38], [-641.66, 1288.58], [-635.36, 1288.47]], parts: sections(-1.588, 233.89, [-638.34, 1295.47, 7, 14.5, 3.3, 5.25, 'hip', 'd']) },
    add: [wnSash(.095, .8, .9, 1.4), wnDoor(.27, '#f1efe6', .45), wnSash(.49, .85, .9, 1.4),
      
      wnPorch(0, 1, 2.4, 'main', 3, { postWidth: .32, colour: '#ece8d8', railing: [0, 1], stepAt: .58,
        skirt: 'lattice', skirtColour: '#f1efe6', concreteColour: '#9c978e', surveyedSupports: true }),
      wnSash(.77, .75, .9, 1.4, 'left'), wnSash(.84, .75, .9, 1.4, 'left'),
      { kind: 'dormer', face: 'front', pos: [-638.43, 1290.22], style: 'hip', w: 2.0, wallHeight: .6, rise: .3, windowPanes: [1, 1], windowWidth: 1.2, windowHeight: .35 }],
    outline: [[-635.12, 1302.27], [-641.42, 1302.38], [-641.62, 1290.98], [-635.32, 1290.87]],
  }],
]);
// <</wn-group A>>
// <<wn-group B>>
// Group B: Woodrow, Hogan, Clay, Monroe, Walnut, Directory, Mansur and 3rd.

// Woodrow Avenue, from the 41-44 position (its frame sits about 1.1 m east
// and 1.4 m south of the recorded camera).
wnSurvey('Woodrow Avenue', [-761.76, 1958.68], [
  // Blue-grey vinyl ranch under a weathered grey gable roof: its east gable
  // end has two white sash under a rectangular louvre and white downspouts
  // at both corners; along the south front two sash with maroon shutters, a
  // glazed storm door under a small entry gable and a shuttered sash at the
  // west end, behind a bed of shrubs and pink roses (44).
  [457420177, [44], {
    style: { wall: 'siding', wallColour: '#aab3bd', roof: 'gable', roofColour: '#8f8f88', trim: wnWhite,
      form: 'ranch', storeys: 1 },
    fit: wnBase(.15, '#bdb9b0'),
    add: [wnSash(.06, .9, .95, 1.3, 'front', { shutters: '#7a2e3c' }),
      wnDoor(.575, '#efefeb', .45),
      wnPorch(.53, .62, .9, 'gable', 0, { roofOnly: true, roofRise: .5 }),
      wnSash(.753, .95, .95, 1.3, 'front', { shutters: '#7a2e3c' }),
      wnSash(.891, .95, .95, 1.3, 'front', { shutters: '#7a2e3c' }),
      wnSash(.383, 1.0, .95, 1.25, 'right'), wnSash(.717, 1.0, .95, 1.25, 'right'),
      { kind: 'gable-vent', face: 'right', u: .508, y: 3.7, w: .45, h: .55, shape: 'rect', colour: wnWhite },
      wnDrain(.99), wnDrain(.99, 'right')],
    planting: [wnBed(.8, 7.5, 1.2, 7, '#e0708f')],
  }],
]);

// Hogan Street, from the 801-804 position (frames about 2 m south of the
// recorded camera).
wnSurvey('Hogan Street', [-203.98, 1933.16], [
  // Grey vinyl house streaked with mildew, its gable end to Hogan Street:
  // two white sash under a small louvre, a pale siding-clad chimney chase
  // on the west slope behind the gable, two narrow sash down the west side
  // and a low concrete base (802).
  [498399556, [802], {
    style: { wall: 'siding', wallColour: '#b9bdbb', roof: 'gable', roofColour: '#46494b', trim: wnWhite,
      form: 'ranch', storeys: 1 },
    fit: wnBase(.2, '#a9a69f'),
    add: [wnSash(.378, 1.0, .8, 1.35), wnSash(.736, 1.0, .8, 1.35),
      { kind: 'gable-vent', face: 'front', u: .485, y: 3.7, w: .4, h: .45, shape: 'rect', colour: wnWhite },
      wnSash(.17, .8, 1.0, 1.1, 'right'), wnSash(.44, .8, 1.0, 1.1, 'right'),
      { kind: 'chimney', pos: [-200.3, 1948.6], w: .6, d: .6, aboveRoof: .9, colour: '#c9cbcb', material: 'siding' }],
  }],
  // White vinyl ranch under a grey shingled gable: a single white overhead
  // door at the west end, a three-light picture window, a white door with a
  // storm door on a long low concrete stoop and a double sash; one small high
  // sash under the vent in the west gable end; a board-and-lattice fence runs
  // west from it (804, 801).
  [409087958, [804, 801], {
    style: { wall: 'siding', wallColour: '#e4e4de', roof: 'gable', roofColour: '#8e8f8b', trim: wnWhite,
      form: 'ranch', storeys: 1 },
    fit: wnBase(.2, '#b3afa6'),
    add: [wnOverhead(.095, 2.35, 2.1, '#f2f2ee', [4, 4]),
      { kind: 'window', face: 'front', u: .42, w: 2.7, y: .85, h: 1.3, style: 'picture-group' },
      wnDoor(.602, '#efefeb', .45),
      wnPorch(.53, .77, 1.3, 'none', 0, { concreteColour: '#b9b5ac' }),
      wnSash(.871, 1.8, .85, 1.3),
      wnSash(.486, .85, 1.75, .7, 'left'),
      { kind: 'gable-vent', face: 'left', u: .48, y: 3.5, w: .45, h: .35, shape: 'rect', colour: wnWhite },
      wnDrain(.005)],
  }],
]);

// Clay Street, from the 428-431 position.
wnSurvey('Clay Street', [-1180.26, 1860.07], [
  // White vinyl house under a pale grey shingled gable, its gable end to
  // the south: one sash with grey shutters beside a satellite dish and the
  // meter; a lower-roofed porch on white posts runs along the west front
  // toward Clay Street (431).
  [1697978511, [431], {
    style: { wall: 'siding', wallColour: '#efefeb', roof: 'gable', roofColour: '#a7a9a3', trim: wnWhite,
      form: 'ranch', storeys: 1 },
    fit: wnBase(.3, '#b0aca3'),
    add: [wnSash(.5, .85, .8, 1.35, 'right', { shutters: '#8a9195' }),
      wnPorch(.55, .98, 1.8, 'shed', 3, { concreteColour: '#b8b4ab' }),
      wnDrain(.02, 'right'), wnDrain(.98, 'right')],
  }],
  // White vinyl house under a pale grey ribbed-metal gable, its gable end
  // to the north: two narrow sash and a white storm door under a small
  // metal-roofed hood on a concrete stoop; down the west side a double sash,
  // a paired sash and a small bathroom sash, then a white overhead door in
  // a lower garage bay at the south end (429).
  [1520369225, [429], {
    style: { wall: 'siding', wallColour: '#eeeeea', roof: 'gable', roofColour: '#b4b6b5', roofMaterial: 'metal',
      metalPanelWidth: .45, trim: wnWhite, form: 'ranch', storeys: 1 },
    fit: { ...wnBase(.35, '#a9a59c'),
      parts: [{ c: [-1157.95, 1883.83], w: 15.0, d: 8.27, angle: 3.127, ridgeDir: 3.127, heading: 'compass',
        type: 'gable', datum: 220.894, eave: 3.3, ridge: 5.1 },
      { c: [-1157.76, 1893.2], w: 3.75, d: 8.27, angle: 3.127, ridgeDir: 3.127, heading: 'compass',
        type: 'gable', datum: 220.894, eave: 2.7, ridge: 3.9, roofColour: '#8d8f8e' }] },
    add: [wnSash(.255, .75, .9, 1.3, 'left'), wnDoor(.65, '#efefeb', .45, 'left'),
      wnPorch(.55, .76, 1.0, 'gable', 0, { face: 'left', concreteColour: '#b5b1a8' }),
      wnSash(.832, .75, .9, 1.3, 'left'),
      wnSash(.122, 2.0, .9, 1.3), wnSash(.388, 1.2, .9, 1.3), wnSash(.594, .6, 1.4, .7),
      { kind: 'garage-door', face: 'front', u: .865, w: 2.5, h: 2.1, colour: '#f2f2ee', panels: [4, 4] },
      wnDrain(.01, 'left'), wnDrain(.99, 'left')],
  }],
  // White vinyl house under weathered dark grey shingles, seen from the
  // south-east: the east wing's tall front gable carries an attic window
  // (drawn as a vent) over a window closed with a grey panel; a lower gable over the south
  // end of the main block shelters a shed-roofed porch on four white posts
  // with the door beneath it, and one small sash sits in the wing's south
  // wall (430). The main block's east wall north of the wing is edge-on.
  [1626248774, [430], {
    style: { wall: 'siding', wallColour: '#e3e5e2', roof: 'gable', roofColour: '#5e6670', trim: wnWhite,
      form: 'ranch', storeys: 1 },
    fit: { ...wnBase(.35, '#a9a59c'),
      parts: [{ c: [-1206.3, 1832.2], w: 22.3, d: 7.9, angle: 3.127, ridgeDir: 3.127, heading: 'compass',
        type: 'gable', datum: 224.167, eave: 2.9, ridge: 5.3 },
      { c: [-1199.2, 1839.3], w: 7.9, d: 5.9, angle: 3.127, ridgeDir: 1.556, heading: 'compass',
        type: 'gable', datum: 224.167, eave: 2.9, ridge: 5.5 }] },
    add: [wnSash(.123, 1.15, 1.0, 1.45, 'front', { panes: [1, 1], glassTint: '#9aa3a8' }),
      { kind: 'gable-vent', face: 'front', u: .149, y: 3.85, w: .6, h: .7, shape: 'rect', colour: wnWhite },
      wnPorch(.02, .56, 2.0, 'shed', 4, { face: 'left', concreteColour: '#b3afa6' }),
      wnDoor(.47, '#efefeb', .45, 'left'),
      { kind: 'gable-vent', face: 'left', u: .316, y: 3.6, w: .55, h: .65, shape: 'rect', colour: wnWhite },
      wnSash(.854, .75, 1.0, 1.0, 'left')],
  }],
]);

// Jennings Place, from the 467 position (September 2013).
wnSurvey('Jennings Place', [-926.75, 1972.1], [
  // Pale grey vinyl ranch under a brown shingled hip with a chimney behind
  // the ridge: a pair of sash, a sash and a glazed storm door each between
  // maroon shutters, a shuttered sash at the north end and a small porch on
  // white posts under the roof at the north-east corner; shrubs along the
  // front behind a brick edging (467).
  [761109167, [467], {
    style: { wall: 'siding', wallColour: '#b8b6b4', roof: 'hip', roofColour: '#6f625a', trim: wnWhite,
      form: 'ranch', storeys: 1 },
    fit: { ...wnBase(.2, '#aaa69e'),
      parts: [{ c: [-944.375, 1973.825], w: 12.754, d: 9.75, angle: -1.42, ridgeDir: -1.42, heading: 'compass',
        type: 'hip', datum: 225.94, eave: 2.58, ridge: 4.5 }] },
    add: [wnSash(.154, 2.0, .75, 1.3, 'front', { panes: [2, 2] }),
      wnSash(.392, .9, .75, 1.3, 'front', { shutters: '#5a2633' }),
      wnDoor(.655, '#6b4a3a', .45),
      wnSash(.939, .85, .75, 1.3, 'front', { shutters: '#5a2633' }),
      wnPorch(0, .32, 1.9, 'shed', 2, { face: 'right', concreteColour: '#b8b4ab' }),
      { kind: 'chimney', pos: [-944.0, 1973.2], w: .7, d: .6, aboveRoof: .8, colour: '#8a6a5c' },
      wnDrain(.01), wnDrain(.99)],
    planting: [wnBed(.5, 8.5, 1.0, 9, '#c94f6a')],
  }],
]);

// Directory Street, from the 831-832 position (its frame sits about 1.5 m
// east and 2 m south of the recorded camera).
wnSurvey('Directory Street', [-335.15, 2004.38], [
  // White vinyl ranch under a grey shingled side gable: a lower-roofed
  // garage bay at the west end with one wide white overhead door, then a
  // pair of sash, a white storm door and two single sash, each between
  // dark green shutters, and a broad low concrete stoop before the door
  // (832). The shutters beside the door are not drawn.
  [339109759, [832], {
    style: { wall: 'siding', wallColour: '#e9eae5', roof: 'gable', roofColour: '#9a9a9c', trim: wnWhite,
      form: 'ranch', storeys: 1 },
    fit: { ...wnBase(.3, '#a9a59c'),
      parts: [{ c: [-339.05, 1988.51], w: 15.46, d: 9.01, angle: -1.534, ridgeDir: -1.534, heading: 'compass',
        type: 'gable', datum: 237.09, eave: 2.84, ridge: 5.06 },
      { c: [-349.92, 1988.11], w: 6.29, d: 9.01, angle: -1.534, ridgeDir: -1.534, heading: 'compass',
        type: 'gable', datum: 237.09, eave: 2.55, ridge: 4.6 }] },
    add: [wnOverhead(.171, 4.8, 2.1, '#f2f2ee', [4, 4]),
      wnSash(.407, 2.2, .95, 1.2, 'front', { shutters: '#353d2c' }),
      wnDoor(.558, '#f2f2ee', .45),
      wnPorch(.385, .644, 1.7, 'none', 0, { concreteColour: '#b3afa6' }),
      wnSash(.74, 1.0, .95, 1.2, 'front', { shutters: '#353d2c' }),
      wnSash(.915, 1.05, .95, 1.2, 'front', { shutters: '#353d2c' }),
      wnDrain(.995)],
  }],
]);

// Mansur Street, from the 680-683 position (its frame sits about half a
// degree to the right of the recorded heading).
wnSurvey('Mansur Street', [-171.63, 2042.39], [
  // White vinyl house under a pale grey shingled side gable facing west: a
  // lower north wing with one sash, a projecting front-gabled porch with a
  // star in its gable on white posts with the door at its south end, a
  // double sash under an aluminium awning, then a smooth white panel wall
  // with one small dark window where a garage opening was closed in; the
  // south gable end has one narrow sash, and a lower rear addition and a
  // low shed step down behind it (680, 683). Awning, ramp and railings
  // not drawn.
  [886371522, [680, 683], {
    style: { wall: 'siding', wallColour: '#ededea', roof: 'gable', roofColour: '#b9bab6', trim: wnWhite,
      form: 'ranch', storeys: 1 },
    fit: { ...wnBase(.25, '#aaa69d'),
      parts: [{ c: [-156.05, 2030.15], w: 12.25, d: 5.9, angle: 3.129, ridgeDir: 3.129, heading: 'compass',
        type: 'gable', eave: 2.65, ridge: 4.2 },
      { c: [-150.45, 2030.08], w: 12.25, d: 5.3, angle: 3.129, ridgeDir: 3.129, heading: 'compass',
        type: 'gable', eave: 2.55, ridge: 3.5 },
      { c: [-146.45, 2032.9], w: 6.4, d: 2.7, angle: 3.129, ridgeDir: 3.129, heading: 'compass',
        type: 'gable', eave: 2.55, ridge: 3.1 }] },
    add: [wnSash(.069, .75, .9, 1.2),
      wnPorch(.1, .42, 2.0, 'gable', 3, { concreteColour: '#b4b0a7' }),
      wnDoor(.37, '#efefeb', .45),
      wnSash(.579, 1.7, .9, 1.2),
      wnClad('front', .655, 1, 'stucco', '#f4f4f1', 2.6),
      wnSash(.938, .55, .6, .95),
      wnSash(.19, .55, 1.0, .9, 'right'), wnSash(.65, .7, .95, 1.1, 'right')],
  }],
]);

// Boehner Place, from the 773 position (its frame sits about 4 m east of
// the recorded camera; the wall heights and the frontage width agree).
wnSurvey('Boehner Place', [-1389.3, 1774.43], [
  // Khaki-brown sided ranch under a low dark hip: two high bedroom sash, a
  // ribbon of four sash, a shaded recessed entry behind a white rail, then
  // a white garage bay at the south end with its own lower hip, one white
  // overhead door and the house number 601 (773).
  [1733620710, [773], {
    style: { wall: 'siding', wallColour: '#8c7d5e', roof: 'hip', roofColour: '#5a5c55', trim: wnWhite,
      form: 'ranch', storeys: 1 },
    fit: { ...wnBase(.25, '#a8a49b'),
      parts: [{ c: [-1365.2, 1761.55], w: 16.1, d: 6.4, angle: 3.105, ridgeDir: 3.105, heading: 'compass',
        type: 'hip', datum: 224.0, eave: 2.6, ridge: 3.9 },
      { c: [-1362.85, 1770.72], w: 10.1, d: 6.25, angle: 1.533, ridgeDir: 1.533, heading: 'compass',
        type: 'hip', datum: 224.0, eave: 2.55, ridge: 3.4 }] },
    add: [wnSash(.11, 1.15, 1.4, .75, 'front', { panes: [2, 1] }),
      wnSash(.229, 1.15, 1.4, .75, 'front', { panes: [2, 1] }),
      wnSash(.463, 4.5, .95, 1.2, 'front', { panes: [4, 2] }),
      wnDoor(.665, '#5f5244', .45),
      wnPorch(.6, .74, 1.2, 'none', 0, { concreteColour: '#b3afa6' }),
      wnClad('front', .79, 1, 'siding', '#f0f0ec', 2.6),
      wnOverhead(.885, 2.1, 2.0, '#f6f6f3', [4, 4]),
      wnDrain(.005), wnDrain(.785)],
  }],
]);

// Third Street, from the 190-193 position.
wnSurvey('Third Street', [-480.61, 2166.6], [
  // Red brick house under a low dark grey gable, its blank brick gable end
  // to Third Street behind shrubs; an exterior brick chimney stands at the
  // east eave and one narrow sash sits just behind the front corner of the
  // long east wall (193). The rest of the east wall is too oblique to place.
  [803408716, [193], {
    style: { wall: 'brick', wallColour: '#9a5a48', roof: 'gable', roofColour: '#5d5f60', trim: wnWhite,
      form: 'ranch', storeys: 1 },
    fit: { ...wnBase(.15, '#a9a59c'), blankFaces: ['front'] },
    add: [wnSash(.045, .6, 1.0, 1.1, 'right'),
      { kind: 'chimney', pos: [-486.75, 2140.0], w: .9, d: .6, aboveRoof: .8, colour: '#8e5444', material: 'brick' }],
  }],
]);
// <</wn-group B>>
// <<wn-group C>>
// Group C: 2nd, Wilson, Clark, Southwest, Crescent, Page and Jameson.
const wnCWall = (face, u, w, h, colour, options) =>
  ({ kind: 'garage-door', face, u, w, h, colour, ...options });

// 2nd Street, from the 1197-1199 position at Wilson Street.
wnSurvey('2nd Street', [-264.7, 2252.47], [
  // Sargent's Glass Co.: grey T1-11 board shop under a very low front gable
  // with white fascia, its gable end to Wilson Street. A glazed white door with
  // a lamp, four tall white-framed show windows and a dark shingled pent roof
  // with a white fascia across door and windows (1197, 1198).
  [120810302, [1197, 1198], {
    style: { wall: 'wood', wallColour: '#b9b5a9', roof: 'gable', roofColour: '#5f625f', trim: '#ecebe6',
      storeys: 1 },
    fit: { ...wnBase(.12, '#a9a59c'),
      parts: [{ c: [-290.08, 2257.2], w: 12.15, d: 8.25, angle: 1.623, ridgeDir: 1.623, type: 'gable', heading: 'compass',
        datum: 227.44, eave: 2.75, ridge: 3.35 },
      { c: [-300.15, 2255.0], w: 8.1, d: 5.25, angle: 1.623, ridgeDir: 1.623, type: 'gable', heading: 'compass',
        datum: 227.44, eave: 2.75, ridge: 3.15 }] },
    add: [{ kind: 'door', u: .321, face: 'front', w: .9, h: 2.1, colour: '#efefea', glass: true },
      { kind: 'lantern', u: .218, face: 'front', y: 1.95 },
      ...[.568, .668, .769, .87].map(u => ({ kind: 'window', u, face: 'front', w: .76, y: .55, h: 1.6,
        style: 'picture', frame: '#f0f0eb' })),
      { kind: 'awning', poly: [[-284.169, 2260.27], [-283.837, 2253.909], [-283.138, 2253.945], [-283.47, 2260.306]],
        plane: { origin: [-284.169, 2260.27], gradient: [-.4, -.02], elevation: 230.0 },
        roofColour: '#4e504f', trim: '#efefea' },
      wnDrain(.01), wnDrain(.99)],
  }],
  // White painted block garage under a flat roof: two white single overhead
  // doors and two large flush panels in its west wall, plain white lap
  // siding on the south end (1199; the north and east walls in 1194).
  [307131283, [1199, 1194], {
    style: { wall: 'block', wallColour: '#e6e5df', roof: 'flat', roofColour: '#9c9c98', roofMaterial: 'membrane',
      trim: '#d9d8d2' },
    fit: { ...wnBase(.08, '#a8a59e'), blankFaces: ['front', 'back', 'right'] },
    add: [wnCWall('left', .186, 2.3, 2.0, '#f1f1ec', { panels: [3, 4] }),
      wnCWall('left', .402, 2.1, 2.0, '#f1f1ec', { panels: [3, 4] }),
      wnCWall('left', .625, 2.1, 2.4, '#dddcd6', { panel: 'flush' }),
      wnCWall('left', .848, 2.6, 2.4, '#dddcd6', { panel: 'flush' }),
      wnClad('front', 0, 1, 'siding', '#eceee2', 2.9)],
  }],
]);

// Wilson Street, from the 1200/1201/1336 position.
wnSurvey('Wilson Street', [-266.75, 2284.01], [
  // Cream vinyl cottage under a steep dark shingled pyramid hip with a brick
  // chimney at the peak and a second on the south slope: a black door between
  // two lamps and a wide black-framed slider open onto a raised wood deck with
  // lattice skirt and side steps; a pair of sash and a lamp on the south wall
  // over a grey block base (1336, 1201).
  [760580501, [1336, 1201], {
    style: { wall: 'siding', wallColour: '#ecebe3', roof: 'hip', roofColour: '#a3a19a', trim: wnWhite, storeys: 1 },
    fit: { floor: 228.05, ...wnBase(.7, '#a7a39a', 'block'),
      parts: [{ c: [-295.2, 2269.2], w: 14.8, d: 9.4, angle: 1.613, ridgeDir: 1.613, type: 'hip', heading: 'compass',
        datum: 227.184, eave: 3.8, ridge: 7.1 }] },
    add: [{ kind: 'door', u: .224, face: 'front', w: .9, h: 2.05, colour: '#1c1c1e', plain: true },
      { kind: 'lantern', u: .085, face: 'front', y: 1.95 }, { kind: 'lantern', u: .362, face: 'front', y: 1.95 },
      { kind: 'window', u: .632, face: 'front', w: 3.4, y: .05, h: 2.05, frame: '#1f1f21', panes: [3, 1] },
      wnPorch(0, .975, 2.4, 'none', 0, { railing: [0, 1], colour: '#9a8a74', postColour: '#9a8a74',
        deckColour: '#8d7a64', stepAt: .04, skirt: 'lattice', skirtColour: '#8d7a64', soffit: false }),
      wnSash(.1, .55, 1.0, 1.0, 'left'), wnSash(.25, 1.25, .9, 1.1, 'left', { panes: [2, 2] }),
      { kind: 'lantern', u: .82, face: 'left', y: 1.95 }, wnDrain(.97, 'left'), wnDrain(.99),
      { kind: 'chimney', pos: [-293.0, 2269.0], aboveRoof: .7, w: .6, d: .6, colour: '#9b4b3b' },
      { kind: 'chimney', pos: [-299.5, 2272.0], aboveRoof: .8, w: .5, d: .5, colour: '#8f4636' }],
  }],
  // White board-and-batten garage, its asymmetric gable to the street: one
  // wide white raised-panel overhead door between two black lamps, a dark
  // hexagon emblem in the gable and the roof run on over an open carport on
  // white posts along the north side (1200, 1201, 1336).
  [395164142, [1200, 1201, 1336], {
    style: { wall: 'metal', wallColour: '#eeeeea', metalPanelWidth: .4, roof: 'gable', roofColour: '#56595b',
      trim: '#f1f1ed' },
    fit: { ...wnBase(.1, '#b3afa6'), blankFaces: ['left', 'back', 'right'],
      parts: [{ c: [-294.2, 2284], w: 14.4, d: 8.5, angle: 1.604, ridgeDir: 1.604, type: 'gable', heading: 'compass',
        datum: 226.953, eave: 3.6, ridge: 5, ridgeAt: [-294.25, 2285.69], fasciaColour: '#45484a' }] },
    add: [wnOverhead(.457, 5.45, 2.15, '#f3f3ef', [8, 4]),
      { kind: 'lantern', u: .055, face: 'front', y: 1.85 }, { kind: 'lantern', u: .862, face: 'front', y: 1.85 },
      { kind: 'gable-vent', face: 'front', u: .461, y: 3.4, w: .5, h: .42, colour: '#3a3d40' },
      { kind: 'awning', poly: [[-286.6, 2280.0], [-286.68, 2277.35], [-296.68, 2277.0], [-296.6, 2279.7]],
        plane: { origin: [-286.9, 2280.0], gradient: [0, .246], elevation: 230.45 },
        roofColour: '#56595b', trim: '#f1f1ed',
        supports: [[-286.8, 2277.55], [-291.7, 2277.4], [-296.5, 2277.2]] }],
  }],
]);

// Clark Street, from the 781-784 position at number 244 (imagery 2022).
wnSurvey('Clark Street', [-806.54, 2282.59], [
  // Split-foyer in buff brick: a front cross gable faced in grey-taupe siding
  // over two tall narrow white windows, a single white overhead door with a
  // row of four lights in the lower wing at the south end, the entry beside
  // the gable and one window further north behind a tree (783).
  [166067368, [783], {
    style: { wall: 'brick', wallColour: '#b7a78a', roof: 'gable', roofColour: '#77797a', trim: wnWhite, storeys: 1 },
    fit: { ...wnBase(.25, '#a29d92'),
      parts: [{ c: [-824.87, 2284.835], w: 17.505, d: 9.556, angle: 3.034, ridgeDir: 3.034, type: 'gable', heading: 'compass',
        datum: 229.43, eave: 2.94, ridge: 4.73 },
      { c: [-822.75, 2289.16], w: 5.2, d: 4.2, angle: 1.4636, ridgeDir: 1.4636, type: 'gable', heading: 'compass',
        datum: 229.43, eave: 2.94, ridge: 4.85 }] },
    add: [wnClad('front', .116, .355, 'siding', '#a8a596', 4.9, 2.4),
      wnOverhead(.083, 2.3, 2.0, '#f2f2ee', [4, 4], { windows: 4 }),
      wnSash(.207, .7, .75, 1.65, 'front', { panes: [1, 2] }), wnSash(.293, .7, .75, 1.65, 'front', { panes: [1, 2] }),
      { kind: 'door', u: .39, face: 'front', w: .85, h: 2.0, colour: '#f1f1ec', floorOffset: .15 },
      wnPorch(.36, .42, .9, 'none', 0, { concreteColour: '#b5b1a7' }),
      wnSash(.665, 1.0, .9, 1.2), wnDrain(.005), wnDrain(.995)],
  }],
  // Greige-brown vinyl ranch under a low taupe shingled hip: a picture
  // window between narrow sash with white shutters, a white storm door, then
  // two shuttered sash at the south end; the lot falls away behind (781).
  [973004916, [781], {
    style: { wall: 'siding', wallColour: '#7d7867', roof: 'hip', roofColour: '#7f766b', trim: wnWhite, storeys: 1 },
    fit: { floor: 228.95, ...wnBase(.3, '#a39f95'),
      parts: [{ c: [-786.93, 2284.796], w: 13.797, d: 9.554, angle: .031, ridgeDir: .031, type: 'hip', heading: 'compass',
        datum: 227.4, eave: 4.25, ridge: 5.68 }] },
    add: [{ kind: 'window', u: .228, face: 'front', w: 2.6, y: .75, h: 1.35, style: 'picture-group', shutters: '#e9e9e4' },
      { kind: 'door', u: .435, face: 'front', w: .9, h: 2.0, colour: '#efefea' },
      wnPorch(.4, .47, .8, 'none', 0, { concreteColour: '#b2aea4' }),
      wnSash(.636, 1.0, .85, 1.25, 'front', { shutters: '#e9e9e4' }),
      wnSash(.856, 1.15, .85, 1.25, 'front', { shutters: '#e9e9e4' }), wnDrain(.005), wnDrain(.995)],
  }],
]);

// Southwest Drive, from the 510-513 position at number 248.
wnSurvey('Southwest Drive', [-882.69, 2353.98], [
  // White vinyl ranch under a navy standing-seam metal hip: a white overhead
  // door at the north end, a triple window and four sash with black shutters,
  // the storm door in a recessed entry, two small sash near the south end and
  // white downspouts (510, 513).
  [957329461, [510, 513], {
    style: { wall: 'siding', wallColour: '#f0f0ec', roof: 'hip', roofColour: '#2e3446', roofMaterial: 'metal',
      metalPanelWidth: .4, trim: wnWhite, storeys: 1 },
    fit: wnBase(.25, '#c7c4bc'),
    add: [wnOverhead(.104, 2.5, 2.05, '#f3f3ef', [4, 4]),
      { kind: 'window', u: .298, face: 'front', w: 2.3, y: .9, h: 1.2, style: 'picture-group', shutters: '#1d1f22' },
      { kind: 'door', u: .475, face: 'front', w: .85, h: 2.0, colour: '#f2f2ee' },
      wnPorch(.405, .495, .6, 'none', 0, { concreteColour: '#bcb8ae' }),
      wnSash(.613, .95, .9, 1.25, 'front', { shutters: '#1d1f22' }),
      wnSash(.763, .95, .9, 1.25, 'front', { shutters: '#1d1f22' }),
      wnSash(.893, .6, 1.25, .85, 'front', { shutters: '#1d1f22' }), wnSash(.979, .35, 1.3, .7),
      wnDrain(.005), wnDrain(.835), wnDrain(.995)],
  }],
  // Pale sage vinyl ranch behind a tree: a front-gabled two-car garage at the
  // north end with its door open and a lamp beside it, a deck with black metal
  // rails along the middle and a sash with dark shutters near the south end (510).
  [292055524, [510], {
    style: { wall: 'siding', wallColour: '#dcdfd0', roof: 'gable', roofColour: '#6b6e6e', trim: wnWhite, storeys: 1 },
    fit: { ...wnBase(.3, '#bcb9b0'),
      parts: [{ c: [-859.154, 2364.345], w: 14.48, d: 7.96, angle: 3.04, ridgeDir: 3.04, type: 'gable', heading: 'compass',
        datum: 228.74, eave: 3.01, ridge: 4.27 },
      { c: [-860.185, 2354.258], w: 7.96, d: 6.6, angle: 1.4691, ridgeDir: 1.4691, type: 'gable', heading: 'compass',
        datum: 228.74, eave: 2.75, ridge: 4.15 }] },
    add: [wnClad('front', 0, .3, 'siding', '#c3cbab', 2.75),
      wnOverhead(.15, 4.6, 2.1, '#f0f0ec', [4, 4], { openDepth: 4 }),
      { kind: 'lantern', u: .01, face: 'front', y: 1.9 },
      wnPorch(.35, .68, 1.8, 'none', 0, { railing: [0, 1], colour: '#1f2022', postColour: '#1f2022',
        deckColour: '#55534f', railPattern: 'open', stepAt: .5 }),
      { kind: 'door', u: .5, face: 'front', w: .85, h: 2.0, colour: '#efefea' },
      wnSash(.85, .95, .9, 1.25, 'front', { shutters: '#3a3c40' }), wnDrain(.995)],
  }],
  // Number 247, being re-sided: a two-storey north end in white house wrap
  // printed with blue Lowe's and HomeWrap logos, a brown door in a white
  // siding panel, a white nine-light door and a wood-grain overhead door with
  // a row of lights, two upper sash; the one-storey white south wing has a
  // three-part window between black panels (512).
  [331249182, [512], {
    style: { wall: 'stucco', wallColour: '#dfe2e3', roof: 'gable', roofColour: '#6f7273', trim: wnWhite },
    fit: { ...wnBase(.15, '#b4b0a7'), outlineWalls: false,
      parts: [{ c: [-902.859, 2354.39], w: 9.4, d: 8.4, angle: 3.0159, ridgeDir: 3.0159, type: 'gable', heading: 'compass',
        datum: 227.35, eave: 5.5, ridge: 6.6 },
      { c: [-902.52, 2365.04], w: 11.84, d: 10.4, angle: 3.0159, ridgeDir: 3.0159, type: 'gable', heading: 'compass',
        datum: 227.35, eave: 2.75, ridge: 4.3 }] },
    add: [wnClad('front', 0, .558, 'siding', '#efefeb', 2.75), wnClad('front', .61, .69, 'siding', '#efefeb', 2.6),
      { kind: 'window', u: .497, face: 'front', w: 2.3, y: .8, h: 1.25, style: 'picture-group', shutters: '#1e1f21' },
      { kind: 'door', u: .648, face: 'front', w: .85, h: 2.05, colour: '#3d2420', plain: true },
      { kind: 'door', u: .716, face: 'front', w: .85, h: 2.05, colour: '#f2f2ee', glazedPanel: { sill: 1.05 } },
      wnPorch(.62, .75, 1.0, 'none', 0, { concreteColour: '#b3afa6' }),
      wnOverhead(.872, 2.9, 2.15, '#7a5236', [1, 4], { windows: 2 }),
      wnSash(.719, .85, 3.55, 1.2), wnSash(.889, .85, 3.55, 1.2), wnDrain(.995)],
  }],
  // Number 249 behind a tree: pale blue shingle-pattern vinyl over a red-brown
  // brick wainscot, grey shingled gable; the north gable end has two small sash
  // and the north part of the east front two sash and a downspout. The rest of
  // the front is hidden by the tree in 512 and 513, so it is left plain.
  [1006533515, [512, 513], {
    style: { wall: 'siding', wallColour: '#a9bccb', roof: 'gable', roofColour: '#76787a', trim: wnWhite, storeys: 1 },
    fit: { ...wnBase(.15, '#9c978d') },
    add: [wnClad('front', 0, .3, 'brick', '#7d5a44', .95),
      wnSash(.087, .75, 1.1, 1.0), wnSash(.202, .75, 1.1, 1.0), wnDrain(.301),
      wnSash(.25, .5, 1.0, 1.1, 'left'), wnSash(.7, .5, 1.0, 1.1, 'left'),
      { kind: 'gable-vent', u: .5, face: 'left', y: 3.6, w: .35, h: .45, colour: '#f0f0ec' }],
  }],
]);

// Garr Field Avenue, from the 31-40 position at number 230 (heading 90 view).
wnSurvey('Garr Field Avenue', [-975.81, 2336.59], [
  // Pale grey vinyl house facing west across the lawn (its outline's back
  // face): a porch on white columns along the north block with a dark door
  // and two windows with black shutters, then a two-car garage with two plain
  // white overhead doors and a lamp; dark grey shingled gables (39).
  [642917903, [39], {
    style: { wall: 'siding', wallColour: '#cfd0cf', roof: 'gable', roofColour: '#5e6064', trim: wnWhite, storeys: 1 },
    fit: { ...wnBase(.2, '#b4b1a9'), parts: sections(-0.0108, 225.52, [-948.53, 2307.57, 12.4, 10.4, 2.9, 5.1], [-948.27, 2317.47, 7.8, 9.9, 2.8, 4.4], [-940.57, 2317.28, 8, 6.1, 2.8, 4.7, 'gable', 'd']) },
    add: [wnPorch(.15, .64, 1.6, 'shed', 3, { face: 'back', roofColour: '#5e6064', deckColour: '#b4b1a9' }),
      { kind: 'door', u: .286, face: 'back', w: .9, h: 2.05, colour: '#2d2f33', plain: true },
      wnSash(.398, 1.2, .8, 1.3, 'back', { shutters: '#232426' }), wnSash(.527, 1.2, .8, 1.3, 'back', { shutters: '#232426' }),
      wnCWall('back', .735, 2.6, 2.2, '#f2f2ef', { panels: [4, 4] }), wnCWall('back', .885, 2.6, 2.2, '#f2f2ef', { panels: [4, 4] }),
      { kind: 'lantern', u: .975, face: 'back', y: 2.0 }, wnDrain(.995, 'back')],
  }],
]);

// 1st Street, from the 1234 position (looking south-west).
wnSurvey('1st Street', [-72.66, 2340.45], [
  // Old garage in cream painted wide boards under a low front gable of worn
  // grey shingles: a plain white overhead door at the east side, an open
  // dark doorway with a lamp over it to the west (1234). A low lean-to on the
  // east side lies outside the outline and is not drawn.
  [140907003, [1234, 1233], {
    style: { wall: 'wood', wallColour: '#e9e4d0', roof: 'gable', roofColour: '#8b8b85', trim: '#e9e4d0' },
    fit: { ...wnBase(.08, '#9a958b'), blankFaces: ['left', 'right', 'back'],
      parts: [{ c: [-83.77, 2362.475], w: 7.958, d: 5.305, angle: .045, ridgeDir: .045, type: 'gable', heading: 'compass',
        datum: 234.59, eave: 2.45, ridge: 3.6 }] },
    add: [wnOverhead(.235, 2.3, 2.05, '#f2f1ec', [1, 1], { panel: 'flush' }),
      { kind: 'door', u: .72, face: 'front', w: .75, h: 1.9, colour: '#1e1c1a', plain: true },
      { kind: 'lantern', u: .615, face: 'front', y: 1.75 }],
  }],
]);

// 1st Street, from the 1221 position (2013) and 1222 (2023).
wnSurvey('1st Street', [-207.39, 2339.78], [
  // Steel shop building under a green ribbed metal gable with green corner
  // trim, tan walls in 2023 (1222; white in 2013): a wide overhead door in
  // the south front, a stove pipe through the roof (1221). The 2013 walk
  // door near the east end is not seen in 2023 and is left out.
  [157723555, [1221, 1222], {
    style: { wall: 'metal', wallColour: '#e6e6e1', metalPanelWidth: .3, roof: 'gable', roofColour: '#5d876c',
      roofMaterial: 'metal', trim: '#2f6b4f' },
    fit: { ...wnBase(.1, '#aaa59b'), blankFaces: ['back'] },
    add: [wnOverhead(.3, 4.6, 2.5, '#f0f0ec', [1, 6], { panel: 'flush' }),
      { kind: 'chimney', pos: [-186.7, 2306.0], aboveRoof: 1.2, w: .25, d: .25, colour: '#55585a' },
      kitDoor(.62, '#eeeeea', 1)],
  }],
]);

// Crescent Drive, from the 615-618 position at number 1105.
wnSurvey('Crescent Drive', [-795.75, 2446.96], [
  // Cream vinyl ranch under grey shingles: two sash with slate shutters, a
  // dark stoop with stairs and railings up to a dark green door, a picture
  // window between shutters, then a two-car white overhead door at the north
  // end and a black flue pipe through the roof (617).
  [984635455, [617], {
    style: { wall: 'siding', wallColour: '#e6e1cd', roof: 'gable', roofColour: '#77787a', trim: wnWhite, storeys: 1 },
    fit: { floor: 226.8, ...wnBase(.45, '#b0aca2') },
    add: [wnSash(.076, .8, .55, 1.2, 'front', { shutters: '#4a4f55' }), wnSash(.235, .8, .55, 1.2, 'front', { shutters: '#4a4f55' }),
      { kind: 'door', u: .361, face: 'front', w: .9, h: 2.05, colour: '#4c5350', plain: true },
      { kind: 'lantern', u: .395, face: 'front', y: 1.75 },
      wnPorch(.31, .41, 1.3, 'none', 0, { railing: [0, 1], colour: '#3e4246', postColour: '#3e4246', deckColour: '#4a4d50', stepAt: .1 }),
      { kind: 'window', u: .516, face: 'front', w: 2.1, y: .5, h: 1.25, style: 'picture-group', shutters: '#4a4f55' },
      wnOverhead(.821, 4.9, 2.1, '#f2f2ee', [4, 4]), wnDrain(.005), wnDrain(.977),
      { kind: 'chimney', pos: [-813.0, 2456.6], aboveRoof: 1.0, w: .3, d: .3, colour: '#2f3032' }],
  }],
  // Ranch under a navy standing-seam metal hip: the south end in white vinyl
  // with one sash, the south part of the east front in charcoal siding with
  // tall white-framed windows between black shutters, a white storm door
  // under a lamp and a wide window; the north part, behind a tree in 618, is
  // white and left plain.
  [933769934, [618], {
    style: { wall: 'siding', wallColour: '#ecedea', roof: 'hip', roofColour: '#2e3a5c', roofMaterial: 'metal',
      metalPanelWidth: .4, trim: wnWhite, storeys: 1 },
    fit: wnBase(.25, '#9f9c94'),
    add: [wnClad('front', 0, .35, 'siding', '#4a4c4e', 2.9),
      wnSash(.055, .6, .45, 1.6, 'front', { shutters: '#1e1f22' }), wnSash(.163, .6, .45, 1.6, 'front', { shutters: '#1e1f22' }),
      { kind: 'door', u: .234, face: 'front', w: .85, h: 2.0, colour: '#f1f1ee' },
      { kind: 'lantern', u: .208, face: 'front', y: 1.9 },
      { kind: 'window', u: .304, face: 'front', w: 1.4, y: .7, h: 1.35, style: 'picture-group' },
      wnSash(.597, 1.0, .9, 1.1, 'left'), wnDrain(.005), wnDrain(.995, 'left')],
  }],
]);

// Samuel Street, from the 1646 position (looking north-east).
wnSurvey('Samuel Street', [-204.86, 2773.4], [
  // Beige vinyl house under brown shingles: a west-facing front gable over
  // the projecting south wing, where a wooden-railed porch sits in front of
  // two sash; the long south eave wall has two sash with red shutters and a
  // white downspout. Trees hide most of the north part (1646, 1650).
  [665620019, [1646, 1650], {
    style: { wall: 'siding', wallColour: '#c3bba9', roof: 'gable', roofColour: '#8b8077', trim: wnWhite, storeys: 1 },
    fit: { ...wnBase(.35, '#a9a398'),
      parts: sections(3.1322, 230.98, [-185.04, 2748.59, 13.7, 12.4, 2.8, 4.15], [-190.11, 2751.99, 7, 7.4, 2.75, 3.95, 'gable', 'd']) },
    add: [wnSash(.643, .8, .8, 1.25), wnSash(.854, .8, .8, 1.25),
      { kind: 'door', u: .75, face: 'front', w: .9, h: 2.05, colour: '#f1efe8' },
      wnPorch(.48, 1, 1.3, 'none', 0, { railing: [0, 1], colour: '#7a5a44', postColour: '#7a5a44', deckColour: '#86674f', stepAt: .55 }),
      wnSash(.322, .85, .85, 1.3, 'right', { shutters: '#9b2f2c' }), wnSash(.562, .85, .85, 1.3, 'right', { shutters: '#9b2f2c' }),
      wnDrain(.188, 'right'),
      ...[.12, .34, .6, .78].map(u => sash(u, .85, '#7a3b36', .85, 1.2, 'left'))],
  }],
]);

// Jameson Street, from the 1619-1620 position (July 2023).
wnSurvey('Jameson Street', [-266.04, 2860.14], [
  // White steel garage, its gable to the street, under a white ribbed metal
  // roof with brown rakes, eaves and corner trim: one wide white ribbed
  // overhead door in a brown surround; on the east wall a small sash, an air
  // conditioner, a lamp and a white walk door in brown trim (1619).
  [543337344, [1619], {
    style: { wall: 'metal', wallColour: '#f1f1ee', metalPanelWidth: .3, roof: 'gable', roofColour: '#e6e7e4',
      roofMaterial: 'metal', trim: '#5a3a2a' },
    fit: { ...wnBase(.1, '#aaa69c'), blankFaces: ['back', 'right'] },
    add: [wnOverhead(.49, 5.2, 2.3, '#f0f0ec', [1, 8], { panel: 'flush' }),
      wnSash(.514, .65, 1.2, .6, 'left'),
      { kind: 'door', u: .905, face: 'left', w: .9, h: 2.05, colour: '#f1f1ee', plain: true },
      { kind: 'lantern', u: .8, face: 'left', y: 1.9 }],
  }],
  // White vinyl ranch under a dark grey metal gable: on the west part of the
  // north front a sash with black shutters, a dark door with a shutter beside
  // it and a porch on white posts with white railings under a shed roof in
  // front of a shuttered window; the east part is hidden by a tree (1620).
  [566036878, [1620], {
    style: { wall: 'siding', wallColour: '#eeeeea', roof: 'gable', roofColour: '#4d4f4f', roofMaterial: 'metal',
      metalPanelWidth: .4, trim: wnWhite, storeys: 1 },
    fit: { floor: 229.0, ...wnBase(.4, '#a8a49b') },
    add: [wnSash(.616, .75, .7, 1.25, 'front', { shutters: '#1e2022' }),
      { kind: 'door', u: .74, face: 'front', w: .85, h: 2.0, colour: '#2a2c2e', plain: true },
      wnPorch(.70, .995, 1.8, 'shed', 2, { roofColour: '#4d4f4f', railing: [0, 1], stepAt: .1 }),
      wnSash(.871, .85, .7, 1.25, 'front', { shutters: '#1e2022' }), wnDrain(.995)],
  }],
]);
// <</wn-group C>>
// <<wn-group D>>
// Group D: south-west blocks (South, Cowgill, Olive, Smith, Green, Samuel,
// Gilbert and Keith), May 2026 views unless noted.
const wnDPanelDoor = (u, face, colour, w = .85, h = 1.95) => ({ kind: 'door', u, face, colour, w, h, plain: true });
const wnDPart = (c, w, d, angle, type, ridgeDir, eave, ridge, datum) =>
  ({ c, w, d, angle, type, ridgeDir, eave, ridge, datum, continuous: true });

// South Street, from the 320 position (July 2023; unchanged in 1040, May 2026).
wnSurvey('South Street', [-81.39, 2956.51], [
  // Long weathered-white lap-sided garage under a green ribbed-steel gable,
  // its north gable end an open bay (a dark tarp hangs in its east half),
  // a brown-framed door along the west wall and a weathered board door at
  // its south end; a small window high in the south gable (320, 1040).
  [546885495, [320, 1040], {
    style: { wall: 'siding', wallColour: '#e7e5dd', roof: 'gable', roofColour: '#5f7a5c', roofMaterial: 'metal',
      metalPanelWidth: .3, trim: '#efefea' },
    fit: { ...wnBase(.12, '#a9a69e'), blankFaces: ['left'] },
    add: [{ kind: 'garage-door', face: 'front', u: .48, w: 3.9, h: 1.9, openDepth: 5.5, wallAt: [-71.79, 2970.26],
      colour: '#e7e5dd' },
      wnDPanelDoor(.43, 'right', '#5e4433', .9), wnDPanelDoor(.92, 'right', '#8a7158', .85, 1.9),
      wnSash(.38, .6, 1.25, .6, 'back', { panes: [1, 1] })],
  }],
]);

// Cowgill Street, from the 1695 position.
wnSurvey('Cowgill Street', [-102.19, 2999.8], [
  // White steel shelter with a rounded-eave gable roof: horizontal white
  // panels down both sides and the back, its east gable end open behind
  // chain-link gates (1695, 1700; the gates and the bell post are not drawn).
  [644443268, [1695, 1700], {
    style: { wall: 'siding', wallColour: '#f0f0ed', roof: 'gable', roofColour: '#d6d8d5', roofMaterial: 'metal',
      metalPanelWidth: .23, trim: '#e4e5e2' },
    fit: { ...wnBase(.08, '#b9b6ae'), blankFaces: ['left', 'right', 'back'] },
    add: [{ kind: 'garage-door', face: 'front', u: .5, w: 6.9, h: 2.8, openDepth: 6.5, wallAt: [-120.745, 3002.87],
      colour: '#f0f0ed' }],
  }],
]);

// Olive Street, from the 655 position at the Cowgill corner.
wnSurvey('Olive Street', [-68.18, 3060.07], [
  // Pale blue-grey vinyl ranch under a charcoal ribbed-steel gable: a tall
  // sash, a small slider, a white half-glazed door with its lamp on a brown
  // deck with railed steps down to the west, a sash in the east gable end and
  // a shed-roofed carport on white posts against the west end (655, 654).
  [421266971, [655, 654], {
    style: { wall: 'siding', wallColour: '#b5bfc7', roof: 'gable', roofColour: '#a3aab2', roofMaterial: 'metal',
      metalPanelWidth: .3, trim: '#f1f1ee' },
    fit: wnBase(.45, '#8f8c86', 'block'),
    add: [wnSash(.196, .75, .85, 1.3), wnSash(.566, .95, 1.35, .7, 'front', { panes: [2, 1] }),
      { kind: 'door', u: .788, face: 'front', colour: '#f2f2ee', w: .9, h: 2.0, glazedPanel: { sill: 1.0, tint: .3 } },
      wnLamp(.846),
      wnPorch(.477, .977, 2.4, 'none', 0, { railing: [0, 1], colour: '#4a3a2f', deckColour: '#6f5a48', stepAt: .04 }),
      wnDrain(.995), wnSash(.73, .9, .9, 1.2, 'right'),
      wnPorch(0, 1, 3.0, 'shed', 2, { face: 'left', postWidth: .12, colour: '#efefec', concreteColour: '#b3b0a8' })],
  }],
]);

// Olive Street, from the 1704 position on the Samuel side.
wnSurvey('Olive Street', [-139.63, 3060.51], [
  // White ribbed-steel building under a silver steel gable with slate-blue
  // corner and eave trim: a blank north wall with a meter box, and in the
  // west gable end two broad white ribbed overhead doors under a small vent
  // (1704, 1708).
  [780096023, [1704, 1708], {
    style: { wall: 'metal', wallColour: '#e9ebe9', roof: 'gable', roofColour: '#dfe2e3', roofMaterial: 'metal',
      metalPanelWidth: .91, trim: '#5b6f82' },
    fit: { ...wnBase(.1, '#a7a49d'), blankFaces: ['front', 'left', 'right'] },
    add: [wnOverhead(.27, 3.6, 2.9, '#f1f1ef', [1, 6], { face: 'back' }),
      wnOverhead(.74, 3.6, 2.9, '#f1f1ef', [1, 6], { face: 'back' }),
      { kind: 'gable-vent', face: 'back', u: .55, y: 4.1, w: .45, h: .45, colour: '#f1f1ef' }],
  }],
]);

// Olive Street, from the 1708 position.
wnSurvey('Olive Street', [-170.55, 3060.3], [
  // Sky-blue ribbed-steel building with a pale grey gable and a silver roof:
  // a pair of full-width flush sliding doors in the north gable end under a
  // small vent, blank blue side walls (1708, 1704).
  [1058940106, [1708, 1704], {
    style: { wall: 'metal', wallColour: '#709bd2', roof: 'gable', roofColour: '#dfe2e4', roofMaterial: 'metal',
      metalPanelWidth: .91, trim: '#56677a', wall2: { material: 'metal', colour: '#c3c6c8', where: 'gables' } },
    fit: { ...wnBase(.1, '#a7a49d'), blankFaces: ['front', 'right', 'back'] },
    add: [wnOverhead(.5, 7.4, 2.3, '#6d97cf', [2, 1], { face: 'left', panel: 'flush' }),
      { kind: 'gable-vent', face: 'left', u: .52, y: 3.45, w: .35, h: .22, colour: '#e8e8e6' }],
  }],
]);

// Cowgill Street, from the 1452 position at Smith.
wnSurvey('Cowgill Street', [-100.74, 3232.37], [
  // White vinyl house in two parts: a one-storey north part under grey
  // shingles with a north gable and vent, two shuttered windows and a lamp
  // by a dark door; a low-pitched two-storey garage block on the south with
  // its gable to Cowgill (vent, a shuttered window pair over a dark overhead
  // door) and a sash and a small window on its south side (1452, 1449, 1453).
  [752068510, [1452, 1449, 1453], {
    style: { wall: 'siding', wallColour: '#eef0ee', roof: 'gable', roofColour: '#9a9da0', trim: wnWhite },
    fit: { ...wnBase(.3, '#a5a39d'), outlineWalls: false,
      parts: [wnDPart([-80.89, 3229.36], 8.05, 12.75, -3.083, 'gable', 1.629, 4.85, 5.6, 229.41),
        wnDPart([-83.86, 3222.43], 5.45, 6.0, -3.083, 'gable', -3.083, 2.75, 4.45, 229.41),
        wnDPart([-77.5, 3222.8], 5.45, 6.75, -3.083, 'gable', -3.083, 2.75, 4.45, 229.41)] },
    add: [wnSash(.067, .75, .85, 1.2, 'front', { shutters: '#2b3036' }),
      wnSash(.28, 1.3, .85, 1.2, 'front', { panes: [2, 2], shutters: '#2b3036' }), wnLamp(.34),
      wnDPanelDoor(.376, 'front', '#3a3d42', .6, 1.95),
      wnSash(.74, 1.75, 3.1, 1.25, 'front', { panes: [2, 2], shutters: '#2b3036' }),
      wnOverhead(.795, 2.65, 2.0, '#45494b', [1, 4]),
      { kind: 'gable-vent', face: 'front', u: .697, y: 4.62, w: .35, h: .45, shape: 'rect', colour: wnWhite },
      wnDrain(.405), wnDrain(.99),
      { kind: 'gable-vent', face: 'left', u: .78, y: 3.1, w: .3, h: .35, shape: 'rect', colour: wnWhite },
      wnSash(.12, .75, 3.1, 1.0, 'right'), wnSash(.183, .55, 1.2, .55, 'right', { panes: [1, 1] })],
  }],
]);

// Smith Street, from the 1456 position.
wnSurvey('Smith Street', [-109.8, 3261.11], [
  // Tan vinyl cottage under brown-grey shingles: a hipped roof crossed by a
  // steep gable over the east half, gable ends to Smith and to the south.
  // North wall: a sash and a vent in the gable, a pair of sash and a single
  // sash; south wall: white doors at the west corner and mid-wall, two sash
  // and a vent in the gable; east wall: a white door and a double window under an
  // aluminium awning on two posts over a low deck (1456, 1459, 1457).
  [714803796, [1456, 1459, 1457], {
    style: { wall: 'siding', wallColour: '#c4bb9f', roof: 'hip', roofColour: '#9a9184', trim: wnWhite },
    fit: { ...wnBase(.3, '#9d9a93'),
      parts: [wnDPart([-122.85, 3280.43], 11.66, 8.48, 1.599, 'hip', 1.599, 2.85, 5.5, 230.33),
        wnDPart([-119.5, 3280.52], 8.48, 5.0, .028, 'gable', .028, 2.85, 5.5, 230.33)] },
    add: [wnSash(.2, .9, .95, 1.25), wnSash(.564, .8, .95, 1.1), wnSash(.636, .8, .95, 1.1), wnSash(.865, .95, .95, 1.1),
      { kind: 'gable-vent', face: 'front', u: .227, y: 3.55, w: .35, h: .45, shape: 'rect', colour: wnWhite },
      wnDoor(.065, '#f2f2ee', 1.0, 'back'), wnDoor(.406, '#f2f2ee', 1.45, 'back'), wnSash(.551, .8, .95, 1.25, 'back'),
      wnSash(.817, .75, .95, 1.2, 'back'),
      { kind: 'gable-vent', face: 'back', u: .8, y: 3.55, w: .35, h: .45, shape: 'rect', colour: wnWhite },
      wnDoor(.514, '#f2f2ee', .45, 'left'), wnSash(.753, 1.2, .9, 1.2, 'left', { panes: [2, 2] }),
      wnPorch(.43, .97, 1.5, 'shed', 2, { face: 'left', postWidth: .07, colour: '#f1f1ee', deckColour: '#8b7b69' })],
  }],
]);

// Samuel Street, from the 1553 position.
// Open steel carport, red ribbed roof with rounded eaves and a deep red side
// band, galvanised posts seven to a side, open at both gable ends (1553, 1550).
wnCovers.set(111851019, { street: 'Samuel Street', camera: [-202.21, 3308.45], views: [1553, 1550],
  roofColour: '#a5452f', trim: '#a5452f', thickness: .3, postWidth: .08, panel: .23,
  posts: [[-220.45, 3314.3], [-222.33, 3314.51], [-224.22, 3314.72], [-226.1, 3314.93], [-227.99, 3315.14],
    [-229.87, 3315.35], [-231.76, 3315.56], [-221.34, 3306.16], [-223.23, 3306.37], [-225.12, 3306.58],
    [-227.0, 3306.79], [-228.89, 3307.0], [-230.78, 3307.21], [-232.66, 3307.41]] });

// Green Street, from the 456 position.
wnSurvey('Green Street', [-216.22, 3396.97], [
  // Old single-wide trailer in grey ribbed aluminium under a white steel
  // roof on a dark skirt: five white-framed windows (three with window air
  // conditioners) and a door near the north end of its east side (456, 1477).
  [41509119, [456, 1477], {
    style: { form: 'mobile', wall: 'metal', wallColour: '#b9bab3', roof: 'gable', roofColour: '#d9d9d4',
      roofMaterial: 'metal', metalPanelWidth: .3, trim: '#e6e6e1' },
    fit: { ...wnBase(.5, '#767a78', 'metal'), blankFaces: ['front', 'back', 'left'] },
    add: [wnSash(.131, .72, .95, .85, 'right'), wnSash(.293, .4, .95, .85, 'right', { panes: [1, 2] }),
      wnSash(.378, .75, .95, .85, 'right'), wnSash(.478, .68, .95, .85, 'right'), wnSash(.656, .73, .95, .85, 'right'),
      wnDPanelDoor(.818, 'right', '#e8e8e3', .8, 1.9)],
  }],
  // Flat-roofed building in cream corrugated steel with a brown fascia: two
  // small brown-framed sliders in its north wall, red brick along the east
  // side with a dark door under a small awning (454, 1472).
  [106979106, [454, 1472], {
    style: { wall: 'metal', wallColour: '#e6e1c9', roof: 'flat', roofColour: '#7c7a74', metalPanelWidth: .45,
      trim: '#6b4a32' },
    fit: { ...wnBase(.15, '#a29d90'), blankFaces: ['right', 'back'] },
    add: [wnSash(.164, 1.0, 1.35, .6, 'front', { panes: [2, 1], frame: '#6b4a32' }),
      wnSash(.517, .86, 1.35, .6, 'front', { panes: [2, 1], frame: '#6b4a32' }),
      wnClad('left', .5, 1, 'brick', '#8b4b3b', 3.42),
      wnClad('front', 0, 1, 'wood', '#6b4a32', 3.64, 3.42), wnClad('left', 0, 1, 'wood', '#6b4a32', 3.64, 3.42),
      wnDPanelDoor(.74, 'left', '#3a3530', .9, 2.0)],
  }],
]);

// Gilbert Street, from the 1519 position.
wnSurvey('Gilbert Street', [-318.63, 3490.72], [
  // Pale grey-green office trailer with a flat roof and dark top trim: an air
  // conditioner window, a flush panel door and a small window near the south
  // end of its west side, skirted to the ground (1519, 1546).
  [734945542, [1519, 1546], {
    style: { wall: 'metal', wallColour: '#cdd3cf', roof: 'flat', roofColour: '#9a9e9a', metalPanelWidth: 1.2,
      trim: '#56605a' },
    fit: { ...wnBase(.5, '#b9bdb8', 'metal'), blankFaces: ['front', 'left', 'back'] },
    add: [wnSash(.425, .8, 1.3, .55, 'right', { panes: [1, 1] }), wnDPanelDoor(.806, 'right', '#d3d8d4', .9, 2.0),
      wnSash(.913, .65, 1.3, .65, 'right', { panes: [2, 1] })],
  }],
]);

// Keith Avenue, from the 1512 position.
wnSurvey('Keith Avenue', [-412.16, 3487.19], [
  // White board-and-batten house with its gable to Keith: a boarded garage
  // opening with a small window in it, a narrow sash, a white door with an
  // oval light and a cross beside it, then a low flat-roofed white stucco
  // annex on the west with a square quilt-block window (1512, 1511).
  [815487751, [1512, 1511], {
    style: { wall: 'metal', wallColour: '#efefeb', roof: 'gable', roofColour: '#8e9194', metalPanelWidth: .4,
      trim: wnWhite },
    fit: { ...wnBase(.15, '#a6a39b'), outlineWalls: false,
      parts: [wnDPart([-410.62, 3504.48], 7.42, 7.75, .0218, 'gable', .0218, 2.7, 4.4, 213.47),
        wnDPart([-415.65, 3504.37], 7.42, 2.32, .0218, 'flat', .0218, 2.35, 2.35, 213.47)] },
    add: [wnClad('front', .07, .37, 'wood', '#e4e3dd', 2.1),
      wnSash(.25, .7, .8, .6, 'front', { panes: [2, 1] }), wnSash(.434, .4, .85, .7, 'front', { panes: [1, 2] }),
      wnDoor(.552, '#f1f1ee', .9), wnClad('front', .77, 1, 'stucco', '#ececea', 2.3),
      wnSash(.88, .7, .9, .7, 'front', { panes: [1, 1], frame: '#3a3a3a' })],
  }],
]);
// <</wn-group D>>

export const westNorthCoverIds = [...wnCovers.keys()];
export const westNorthPhotoIds = [...wnHomes.keys(), ...westNorthCoverIds];

export const westNorthPass = {
  name: 'Northwest and west homes (Walnut, Fairchild, Hillside, 3rd, Clark, Southwest, Green and neighbours)',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const cover = wnCovers.get(b.id);
    if (cover) return wnCover(b, cover);
    const spec = wnHomes.get(b.id);
    return spec ? wnApplyStreetFit(b, { amend: wnPlain, ...spec }) : b;
  },
};
