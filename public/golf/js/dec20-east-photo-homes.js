// East-side homes: Broadway, Clay, Webster, Jackson, Edgerton, Bridge, 2nd,
// fitted to Chillicothe Street References (December 20 pass). The first
// listed view of each building is the principal photo it was compared
// against in a render from the same pano. Measured outlines, roof parts and
// fronts are kept; a fit.parts override is used only where the photos plainly
// show a roof form the measured part does not (same datum, heights from the
// scan). u runs from the viewer's left while facing each wall (left wall:
// from the back corner, right wall: from the front corner).
import { frontage as e20Frontage, applyStreetFit as e20ApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, porch as kitPorch, door as kitDoor, sash as kitSash } from './photo-kit.js';

const { white: e20White, sash: e20Sash, door: e20Door, lamp: e20Lamp, drain: e20Drain, porch: e20Porch,
  picture: e20Picture, garage: e20Garage, bed: e20Bed, bush: e20Bush } = e20Frontage;

const e20Siding = (wallColour, roofColour, trim = e20White) => ({ wall: 'siding', wallColour, roofColour, trim });
const e20Brick = (wallColour, roofColour, trim = e20White) => ({ wall: 'brick', wallColour, roofColour, trim });
const e20Steel = (wallColour, roofColour, trim = e20White, metalPanelWidth = .9) =>
  ({ wall: 'metal', wallColour, roofColour, trim, roofMaterial: 'metal', metalPanelWidth });
const e20Base = (height, colour = '#9c988f', material = 'concrete') => ({ foundation: { height, material, colour } });
const e20Lights = (face, us, w = .86, y = .9, h = 1.2, shutters = null) => us.map(u => e20Sash(u, w, shutters, y, h, face));
const e20Overhead = (u, w, h, face = 'front', colour = '#f3f3f0', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.round(h / .55)], ...options });
// Steel man door, no glazing.
const e20Man = (u, face = 'front', colour = '#eeeeea') => ({ kind: 'door', u, face, colour, w: .92, h: 2.03, plain: true });
const e20Plain = f => (f.plain ? { glazedPanel: null } : null);
const e20Vent = (u, y, face = 'front', w = .45, h = .45, colour = e20White) => ({ kind: 'gable-vent', face, u, y, w, h, colour });
const e20Clad = (face, u0, u1, material, colour, y1, y0 = -.08) => ({ kind: 'cladding', face, u0, u1, material, colour, y0, y1 });
// Chimney at a measured world position; height is above the datum (ground level of the scan).
const e20Stack = (pos, datum, height, colour = '#8c4a3a', material = 'brick', w = .62, d = .56) =>
  ({ kind: 'chimney', pos, datum, height, w, d, material, colour, capColour: '#8f8b84' });
const e20Pave = (path, widths, material = 'concrete') => ({ path, widths, material });
const e20Walk = (path, w = 1.0, material = 'concrete') => e20Pave(path, path.map(() => w), material);
const e20Drive = (path, width, material = 'concrete') => e20Pave(path, path.map(() => width), material);

const e20Homes = new Map();
function e20Survey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (e20Homes.has(id)) throw new Error('dec20 east: ' + id + ' listed twice');
    e20Homes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// ---- Broadway north of Polk (x 919 centre line), June 2026 panos.

// At John F Kennedy Avenue, from the 137 position.
e20Survey('Broadway Street', [918.17, 1239.63], [
  // Square white steel building on the north-east corner of JFK: ribbed white
  // walls over a red steel wainscot, dark grey steel roof gabled to JFK with two
  // white overhead doors and a lantern either side; the Broadway wall has two
  // black-shuttered windows and a lantern between them (137, 2576, 134).
  [587881334, [137, 2576, 134], {
    style: { ...e20Steel('#eeeeea', '#3e4246', '#f2f2ee'), form: 'ranch' },
    fit: e20Base(.12, '#a8a59d'),
    add: [...['front', 'left', 'right', 'back'].map(face => e20Clad(face, 0, 1, 'metal', '#9a3a30', 1.05)),
      e20Overhead(.27, 2.7, 2.4, 'front', '#f1f1ee'), e20Overhead(.71, 2.7, 2.4, 'front', '#f1f1ee'),
      { ...e20Lamp(.05), y: 2.3 }, { ...e20Lamp(.95), y: 2.3 },
      e20Sash(.2, .85, '#1f2022', 1.3, 1.0, 'left'), { ...e20Lamp(.44, 'left'), y: 2.2 }, e20Sash(.65, .85, '#1f2022', 1.3, 1.0, 'left')],
    driveway: e20Drive([[949.0, 1216.2], [949.0, 1220.5], [949.0, 1225.0]], 6.6),
  }],
]);

// West side at the gravel lane, from the 2571 position.
e20Survey('Broadway Street', [919.08, 1280.18], [
  // White Victorian under a dark grey shingle roof, the main block gabled
  // north and south with an upper sash in the south gable and a pair under an
  // attic light in the north one, a cross gable with an upper sash toward
  // Broadway and a low hipped rear wing. A wraparound
  // porch on white turned posts with bracketed (gingerbread) heads and a dark
  // roof runs along the Broadway front (the scanned outline's projection) and
  // the south side; a canted bay at the south-west (2571, 135, 2574; the big
  // maple hides most of the front).
  [249774141, [2571, 135, 2574, 2572], {
    style: e20Siding('#eeeeea', '#55575b', '#f4f4f0'),
    fit: { ...e20Base(.55, '#a19d95'), parts: sections(-0.0098, 245.05, [888.49, 1268.12, 7.6, 15.9, 3.4, 6.35, 'gable', 'd'], [889.05, 1269.02, 11, 5.2, 3.5, 6.3], [883.84, 1273.17, 2.8, 5.7, 2.6, 3.4, 'shed', 'd'], [883.74, 1263.62, 1.9, 5.7, 2.6, 3.4, 'shed', 'd']) },
    add: [kitPorch(.23, .85, 2.3, 'shed', 4, { hipped: true, roofRise: .45, postShape: 'round', postWidth: .16, braces: true, colour: '#f4f4f0', roofColour: '#3b3d41', deckColour: '#8d8a84', stepAt: .8 }), kitPorch(.69, 1, 2.2, 'shed', 3, { face: 'left', hipped: true, roofRise: .45, postShape: 'round', postWidth: .16, braces: true, steps: 0, colour: '#f4f4f0', roofColour: '#3b3d41', deckColour: '#8d8a84' }), kitPorch(0, .31, 2, 'shed', 3, { face: 'right', hipped: true, roofRise: .45, postShape: 'round', postWidth: .16, braces: true, steps: 0, colour: '#f4f4f0', roofColour: '#3b3d41', deckColour: '#8d8a84' }), kitDoor(.33, '#efeee8', .6), kitSash(.5, .8, null, .7, 1.75), kitSash(.72, .8, null, .7, 1.75), { ...kitSash(.538, .7, null, 4.2, 1), gable: true }, { kind: 'window', style: 'bay', u: .53, w: 2.4, y: .55, h: 1.7, face: 'left' }, kitSash(.2, .8, null, .8, 1.3, 'left'), kitSash(.85, .8, null, .7, 1.75, 'left'), { ...kitSash(.52, .6, null, 4.2, .9), face: 'left', gable: true }, kitSash(.44, .7, null, .7, 1.7, 'right'), kitSash(.51, .7, null, .7, 1.7, 'right'), { ...kitSash(.475, .6, null, 4.2, .9), face: 'right', gable: true }, kitSash(.8, .8, null, .9, 1.2, 'right'), ...[.3, .7].map(u => kitSash(u, .8, null, .9, 1.3, 'back'))],
    planting: [e20Bush(.15, 1.4, 1.0, '#4a6a31', 2.6), e20Bush(.5, 1.8, 1.1, '#3f5f2c', 2.6), e20Bush(.98, 2.4, 1.6, '#4b6a31', 1.4)],
    entryWalk: e20Walk([[897.4, 1273.4], [906, 1273.4], [914.6, 1273.4]]),
    outline: [[881.0, 1274.6], [880.88, 1262.7], [886.48, 1262.64], [886.49, 1263.54], [891.49, 1263.49], [891.5, 1264.39], [896.3, 1264.35], [896.37, 1271.75], [891.57, 1271.79], [891.6, 1274.49]],
  }],
]);

// East side north of Polk, from the 2573 position.
e20Survey('Broadway Street', [918.09, 1249.72], [
  // Cream lap-sided house under a dark grey shingle roof, ridge east-west with
  // a cross gable to the north at the east end and one to the south at the
  // Broadway end; a shed porch on posts across the middle of the Broadway
  // front and a low south-east wing with its own porch (2573, 2568; trees
  // hide most of the walls).
  [423268321, [2573, 2568], {
    style: e20Siding('#e2dcc2', '#4a4b4e', '#f2f0e8'),
    fit: { ...e20Base(.45, '#9a968d'), parts: [
      { n: 1, c: [939.6, 1274.7], w: 15.0, d: 10.6, angle: 1.562, type: 'gable', ridgeDir: 1.562, eave: 3.4, ridge: 6.6, datum: 244.409 },
      { n: 1, c: [944.9, 1272.0], w: 5.4, d: 5.0, angle: -.009, type: 'gable', ridgeDir: -.009, eave: 3.4, ridge: 6.1, datum: 244.409 },
      { n: 1, c: [936.2, 1277.4], w: 5.4, d: 5.2, angle: -.009, type: 'gable', ridgeDir: -.009, eave: 3.4, ridge: 6.1, datum: 244.409 },
      { n: 1, c: [946.2, 1280.0], w: 5.8, d: 4.6, angle: 1.562, type: 'hip', ridgeDir: 1.562, eave: 2.8, ridge: 3.7, datum: 244.409 }] },
    add: [e20Sash(.2, .8, null, .9, 1.3), e20Porch(.36, .74, 1.9, 'shed', 3, { colour: '#efede6', postWidth: .14, roofRise: .3,
        roofColour: '#4a4b4e', deckColour: '#8f8b84' }),
      e20Door(.5, '#efeee8', .5), e20Sash(.64, .8, null, .9, 1.3), e20Sash(.88, .8, null, .9, 1.3),
      e20Sash(.38, .6, null, 1.4, .8, 'left'), e20Sash(.6, .8, null, .9, 1.3, 'left'), e20Door(.74, '#5b4a3d', .5, 'left'),
      e20Sash(.92, .8, null, .9, 1.3, 'left'),
      { ...e20Sash(.25, .6, null, 3.8, .9), face: 'right', gable: true }, e20Sash(.25, .9, null, .9, 1.3, 'right'),
      e20Porch(.47, .66, 1.8, 'shed', 2, { face: 'right', colour: '#efede6', postWidth: .14, roofRise: .25, roofColour: '#4a4b4e' }),
      e20Drain(.01), e20Drain(.99)],
    planting: [e20Bush(.5, 3.0, 1.3, '#3f5f2c', 1.4)],
    entryWalk: e20Walk([[930.9, 1275.2], [927, 1275.2], [923.6, 1275.2]]),
  }],
]);

// ---- Jackson Street between Woodward and Broadway (z 1739 centre line), May-June 2026 panos.

// North side, from the 4260 position.
e20Survey('Jackson Street', [867.8, 1738.2], [
  // Cream vinyl bungalow under a dark grey shingle front gable with knee
  // braces and a gable vent; a gabled porch roof over a raised stained-wood
  // deck with rails, centred stairs and a white lattice skirt; paired sashes
  // either side of the door (4260, 4261, 4265).
  [425693561, [4260, 4261, 4265], {
    style: e20Siding('#e9e7dc', '#5f5e5b', '#f2f1ea'),
    fit: e20Base(.95, '#a19d94'),
    add: [e20Porch(.04, .96, 2.4, 'gable', 3, { roofRise: 1.5, gableSiding: true, braces: true, colour: '#6e4a33',
        postColour: '#6e4a33', postWidth: .18, deckColour: '#6e4a33', railing: true, stepAt: .5, skirt: 'lattice',
        skirtColour: '#f2f1ea', stepRailColour: '#6e4a33', roofColour: '#5f5e5b' }),
      e20Sash(.2, .75, null, 1.0, 1.35), e20Sash(.29, .75, null, 1.0, 1.35), e20Door(.5, '#efeee8', .5), e20Lamp(.56),
      e20Sash(.72, .75, null, 1.0, 1.35), e20Sash(.81, .75, null, 1.0, 1.35), e20Vent(.5, 5.6, 'front', .45, .35),
      ...e20Lights('left', [.2, .45, .7], .8, 1.0, 1.3), ...e20Lights('right', [.25, .55, .8], .8, 1.0, 1.3),
      e20Drain(.01), e20Drain(.99)],
    entryWalk: e20Walk([[875.0, 1728.6], [875.0, 1731.6], [875.0, 1734.6]]),
  }],
  // White vinyl upright-and-wing, two storeys, pale sage standing-seam roof:
  // the west part gabled to Jackson with a pair (air conditioner) and a vent,
  // the east wing's eave toward the street; a full-width hipped porch roof on
  // white square posts over rock-faced block piers, wooden rails, centred
  // steps and two doors (4265, 4260, 4263).
  [211937646, [4265, 4260, 4263], {
    style: { ...e20Siding('#efefeb', '#a3ab97', '#f4f4f0'), roofMaterial: 'metal', metalPanelWidth: .45, form: 'two-storey' },
    fit: { ...e20Base(.5, '#9c978d', 'block'), parts: [
      { n: 1, c: [887.7, 1718.4], w: 15.0, d: 5.8, angle: .021, type: 'gable', ridgeDir: .021, eave: 5.0, ridge: 7.9, datum: 236.88 },
      { n: 1, c: [892.95, 1720.9], w: 4.7, d: 10.0, angle: 1.592, type: 'gable', ridgeDir: 1.592, eave: 5.0, ridge: 7.2, datum: 236.88 }] },
    add: [e20Porch(0, 1, 2.4, 'shed', 4, { hipped: true, roofRise: .35, colour: '#f2f2ee', postWidth: .2, roofColour: '#a3ab97',
        railing: true, stepAt: .45, deckColour: '#9b8f80', concreteColour: '#a7a39a',
        postBase: { colour: '#a8a294', material: 'stone', width: .5, height: .95, toGrade: true } }),
      e20Sash(.22, .95, null, .85, 1.45), e20Door(.56, '#efeee8', .5), e20Sash(.82, 1.0, null, .85, 1.45),
      e20Sash(.24, .7, null, 3.3, 1.2), e20Sash(.31, .7, null, 3.3, 1.2), e20Vent(.275, 6.3, 'front', .35, .45),
      e20Sash(.42, .7, null, .9, 1.3, 'left'), e20Sash(.72, .7, null, .9, 1.3, 'left'), e20Sash(.71, .7, null, 3.4, 1.25, 'left'),
      e20Sash(.4, .7, null, 3.4, 1.25, 'right'), e20Sash(.75, .7, null, .9, 1.3, 'right'),
      e20Drain(.01), e20Drain(.99)],
    entryWalk: e20Walk([[889.9, 1726.4], [889.9, 1730.6], [889.9, 1734.6]]),
  }],
]);

// The Broadway corner, from the 2770 position.
e20Survey('Broadway Street', [930.2, 1735.2], [
  // Slate blue-grey lap siding with white trim on a rubble limestone base,
  // brown shingle roof: the Jackson gable and a cross gable toward Broadway
  // are filled with red fish-scale shingles, each with a sash and a louvred
  // shutter; a glazed sun porch with red posts and a lattice skirt at the
  // south-east corner (2770, 4263, 2771).
  [638080395, [2770, 4263, 2771], {
    style: { ...e20Siding('#5e6a79', '#6e5444', '#f2f2ee'), wall2: { where: 'gables', material: 'siding', colour: '#9c4640' } },
    fit: { ...e20Base(.45, '#b4ab98', 'stone'), parts: [
      { n: 1, c: [905.3, 1714.3], w: 16.4, d: 8.8, angle: 3.125, type: 'hip', ridgeDir: 3.125, eave: 4.2, ridge: 7.6,
        datum: 236.425, continuous: true },
      { n: 1, c: [903.6, 1720.3], w: 7.9, d: 5.0, angle: 3.125, type: 'gable', ridgeDir: 3.125, eave: 4.2, ridge: 7.0, datum: 236.425 },
      { n: 1, c: [908.0, 1713.6], w: 4.6, d: 4.2, angle: 1.563, type: 'gable', ridgeDir: 1.563, eave: 4.2, ridge: 6.8, datum: 236.425 },
      { n: 1, c: [908.1, 1723.6], w: 5.2, d: 3.9, angle: 3.125, type: 'gable', ridgeDir: 3.125, eave: 2.9, ridge: 4.0, datum: 236.425 }] },
    add: [...e20Lights('front', [.04, .1, .16, .22], .6, .45, 1.6),
      { kind: 'cladding', face: 'front', u0: .005, u1: .255, material: 'siding', colour: '#f2f2ee', y0: -.1, y1: .4 },
      e20Sash(.63, .95, null, .9, 1.55), e20Sash(.82, .8, null, .9, 1.5),
      { ...e20Sash(.63, .6, null, 4.6, .8), gable: true },
      ...e20Lights('left', [.6, .67, .74], .6, .45, 1.6), e20Door(.88, '#f2f2ee', .45, 'left'),
      { kind: 'cladding', face: 'left', u0: .56, u1: .99, material: 'siding', colour: '#f2f2ee', y0: -.1, y1: .4 },
      e20Sash(.28, .95, null, .9, 1.6, 'left'),
      { ...e20Sash(.28, .6, null, 4.4, .85), face: 'left', gable: true }, e20Vent(.34, 4.55, 'left', .3, .55),
      ...e20Lights('back', [.3, .45, .72, .86], .75, .9, 1.55), ...e20Lights('right', [.3, .65], .8, .9, 1.5),
      e20Drain(.01), e20Drain(.99)],
    planting: [e20Bush(.3, 1.6, 1.4, '#3f5f2c', 1.0, 'left'), e20Bush(.95, 1.4, 1.1, '#4b6a31', 1.0, 'left')],
    entryWalk: e20Walk([[909.2, 1727.0], [909.2, 1730.5], [909.2, 1734.0]]),
  }],
]);

// South side, from the 4262 position.
e20Survey('Jackson Street', [897.2, 1739.2], [
  // No. 104: white vinyl, two storeys under a grey-brown shingle front gable
  // with a pair (air conditioner) upstairs; a full-width hipped porch on square
  // tapered white columns over rock-faced block piers, white rails, a lattice
  // skirt and centred steps (4264, 4262, 2769).
  [119067928, [4264, 4262, 2769], {
    style: { ...e20Siding('#efefea', '#78736b', '#f4f4f0'), form: 'two-storey' },
    fit: { ...e20Base(.7, '#9d988e', 'block'), parts: [
      { n: 1, c: [902.6, 1758.6], w: 14.4, d: 9.0, angle: .028, type: 'gable', ridgeDir: .028, eave: 3.8, ridge: 8.1, datum: 235.329 }] },
    add: [e20Porch(0, 1, 2.4, 'shed', 4, { hipped: true, roofRise: .4, colour: '#f2f2ee', postWidth: .3, roofColour: '#78736b',
        railing: true, stepAt: .55, skirt: 'lattice', skirtColour: '#f2f2ee', deckColour: '#8f8a82', concreteColour: '#9d988e',
        postBase: { colour: '#7d7a72', material: 'stone', width: .55, height: .95, toGrade: true } }),
      e20Sash(.3, 1.0, null, .8, 1.5), e20Door(.6, '#efeee8', .5), e20Sash(.86, .8, null, .8, 1.5),
      { ...e20Sash(.45, .7, null, 3.4, 1.25), gable: true }, { ...e20Sash(.55, .7, null, 3.4, 1.25), gable: true }, e20Vent(.5, 6.3, 'front', .35, .4),
      ...e20Lights('left', [.2, .45, .7], .8, .9, 1.4), ...e20Lights('right', [.25, .5, .75], .8, .9, 1.4),
      ...[['right', [899.4, 1760.2]], ['left', [905.8, 1760.2]]].map(([face, pos]) => ({ kind: 'dormer', face, pos, style: 'shed', w: 8.6, wallHeight: 1.7, windows: 3, roofColour: '#78736b' })),
      e20Drain(.01), e20Drain(.99)],
    entryWalk: e20Walk([[902.0, 1748.6], [902.0, 1746.0], [902.0, 1743.6]]),
  }],
  // Pale blue-grey vinyl cottage under a grey shingle front gable: a pair at
  // the east end, then a gabled porch on two dark-stained posts over a low
  // wood deck with the storm-doored entry and a sash; four sashes along the
  // east wall; concrete drive on the west side (4262, 4258, 4259).
  [111637062, [4262, 4258, 4259], {
    style: e20Siding('#b4bdc6', '#6b6c6e', '#f2f3f2'),
    fit: e20Base(.45, '#a4a097'),
    add: [e20Sash(.18, 1.5, null, .9, 1.3), e20Porch(.42, .96, 2.0, 'gable', 2, { roofRise: 1.1, gableSiding: true, colour: '#f2f3f2',
        postColour: '#5a4636', postWidth: .16, deckColour: '#6d5240', stepAt: .45, roofColour: '#6b6c6e' }),
      e20Door(.6, '#eef0ee', .5), e20Lamp(.69), e20Sash(.84, .85, null, .9, 1.3), e20Vent(.5, 3.6, 'front', .3, .3),
      ...e20Lights('left', [.2, .4, .6, .8], .7, 1.0, 1.1), ...e20Lights('right', [.25, .5, .75], .75, 1.0, 1.1),
      e20Drain(.01), e20Drain(.99)],
    driveway: e20Drive([[879.3, 1763.0], [879.3, 1753.0], [879.3, 1745.0]], 3.2),
    entryWalk: e20Walk([[887.6, 1753.4], [887.6, 1749.0], [887.6, 1745.0]]),
  }],
]);

// South side east of Broadway, from the 2768 position.
e20Survey('Jackson Street', [930.2, 1735.2], [
  // White vinyl front-gabled cottage, grey shingle roof with a steel-capped
  // chimney, a gable sash between two louvres. An inset entry at the east
  // end (door and shuttered sash), a triple window with charcoal shutters, a
  // stained-wood deck with sunburst rails and a long ramp across the front;
  // flat-roofed carport room on the west side (2768, 4264, 2769).
  [447099922, [2768, 4264, 2769], {
    style: e20Siding('#f0f0ec', '#6d6965', '#f4f4f0'),
    fit: { ...e20Base(.4, '#a4a097'), parts: [
      { n: 1, c: [922.7, 1764.2], w: 17.2, d: 9.8, angle: .014, type: 'gable', ridgeDir: .014, eave: 2.9, ridge: 5.7, datum: 235.01 },
      { n: 1, c: [915.9, 1765.9], w: 9.0, d: 3.9, angle: .014, type: 'flat', eave: 2.7, ridge: 2.7, datum: 235.01 }] },
    add: [e20Porch(.01, .72, 2.2, 'none', 0, { colour: '#8a6a4d', deckColour: '#8a6a4d', railing: [0, 1], stepAt: .08,
        stepRailColour: '#8a6a4d' }),
      e20Sash(.08, .7, '#55585d', .9, 1.2), e20Door(.22, '#eef0ee', .5), e20Lamp(.27),
      { ...e20Sash(.55, 2.3, '#55585d', .85, 1.25), panes: [3, 2] },
      { ...e20Sash(.365, .7, null, 3.0, .7), gable: true }, e20Vent(.3, 3.2, 'front', .3, .35), e20Vent(.43, 3.2, 'front', .3, .35),
      e20Stack([922.6, 1758.2], 235.01, 6.5, '#55524e', 'block'),
      ...e20Lights('right', [.25, .45, .7], .8, .9, 1.2, '#55585d'), ...e20Lights('left', [.3, .6], .8, .9, 1.2),
      e20Drain(.01), e20Drain(.99)],
    entryWalk: e20Walk([[918.6, 1753.0], [918.6, 1749.0], [918.6, 1745.2]]),
  }],
  // White vinyl house under a white standing-seam roof, front gable with a
  // louvred vent over a full-width shed porch on white square posts with
  // white rails, a round mirror by the door and concrete steps left of centre
  // (2768, 2775, 2767).
  [928806961, [2768, 2775, 2767], {
    style: { ...e20Siding('#efefea', '#e4e6e4', '#f4f4f0'), roofMaterial: 'metal', metalPanelWidth: .42 },
    fit: { ...e20Base(.55, '#a4a097'), parts: sections(1.5683, 235.12, [939.2, 1761.21, 10.2, 16.35, 2.62, 6.11], [939.95, 1761.21, 8.5, 16.35, 3.62, 5.41, 'gable', 'd']) },
    add: [e20Porch(.02, .9, 2.2, 'shed', 3, { colour: '#f2f2ee', postWidth: .2, roofRise: .3, railing: true, stepAt: .42,
        roofColour: '#e4e6e4', deckColour: '#8f8a82', concreteColour: '#a19d95', stepRailColour: '#f2f2ee' }),
      e20Sash(.2, 1.1, null, .9, 1.4), e20Door(.5, '#efeee8', .5), e20Lamp(.44), e20Lamp(.57), e20Sash(.72, .9, null, .9, 1.4),
      e20Vent(.5, 4.2, 'front', .45, .5),
      ...e20Lights('right', [.2, .45, .75], .75, .9, 1.3), ...e20Lights('left', [.3, .65], .75, .9, 1.3),
      e20Drain(.01), e20Drain(.99)],
    planting: [e20Bed(.2, 3.0, .8, 4, '#d8414b'), e20Bush(.06, 1.2, 1.1, '#4b6a31', 2.8)],
    entryWalk: e20Walk([[937.9, 1751.6], [937.9, 1748.0], [937.9, 1744.6]]),
  }],
  // Greige lap-sided cottage under a grey shingle front gable: a pair and a
  // sash on the Jackson end; an inset porch at the north-east corner under
  // the main roof on white posts with steps and a rail (2775, 2768, 2776).
  [1012434056, [2775, 2768, 2776], {
    style: e20Siding('#a59d8d', '#5f6061', '#f2f2ee'),
    fit: { ...e20Base(.5, '#9e9a91'), outlineWalls: false, parts: [
      { n: 1, c: [953.3, 1761.75], w: 12.5, d: 5.9, angle: 3.118, type: 'gable', ridgeDir: 3.118, eave: 3.1, ridge: 5.6, datum: 234.939 },
      { n: 1, c: [957.85, 1762.5], w: 11.0, d: 3.3, angle: 3.118, type: 'hip', ridgeDir: 3.118, eave: 2.6, ridge: 4.0, datum: 234.939 }] },
    add: [e20Porch(.02, .34, 1.5, 'shed', 2, { colour: '#f2f2ee', postWidth: .14, roofRise: .2, roofColour: '#5f6061',
        railing: [0, .45], stepAt: .7, deckColour: '#8f8a82', stepRailColour: '#2b2b2d' }),
      e20Door(.22, '#efeee8', .5), e20Sash(.1, .7, null, .9, 1.3),
      e20Sash(.66, 1.5, null, .9, 1.4), e20Vent(.66, 4.1, 'front', .35, .35), e20Sash(.9, .6, null, .9, 1.4),
      ...e20Lights('right', [.3, .6, .85], .75, .9, 1.3), e20Drain(.01), e20Drain(.99)],
    entryWalk: e20Walk([[960.4, 1764.0], [962.5, 1755.0], [962.5, 1745.0]]),
  }],
]);

// ---- Webster Street between Woodward and Broadway (z 1640 centre line), May 2026 panos.
e20Survey('Webster Street', [898.63, 1640.83], [
  // No. 113: slate-blue asbestos shingle siding and a brown shingle roof. A
  // two-storey front gable (pair upstairs with an air conditioner, a wide
  // window and the door below) on a cross-gabled rear block with a chimney
  // and a low hipped bay to the east; a hipped porch on tapered white posts
  // over brick piers with stained rails and a lattice skirt (4279, 4282).
  [808980431, [4279, 4282], {
    style: { ...e20Siding('#66717d', '#6b5547', '#f2f2ee'), form: 'two-storey' },
    fit: { ...e20Base(.45, '#9c978e'), outlineWalls: false, parts: [
      { n: 1, c: [876.55, 1617.6], w: 10.1, d: 6.5, angle: .031, type: 'gable', ridgeDir: .031, eave: 5.4, ridge: 8.0, datum: 239.106 },
      { n: 1, c: [877.55, 1611.8], w: 6.0, d: 8.5, angle: .031, type: 'gable', ridgeDir: 1.602, eave: 5.4, ridge: 7.8, datum: 239.106 },
      { n: 1, c: [880.7, 1617.3], w: 5.4, d: 2.2, angle: .031, type: 'hip', ridgeDir: .031, eave: 3.0, ridge: 3.8, datum: 239.106 }] },
    add: [e20Porch(.01, .76, 2.3, 'shed', 3, { hipped: true, roofRise: .35, colour: '#f2f2ee', postWidth: .28, roofColour: '#6b5547',
        railing: true, stepAt: .72, skirt: 'lattice', skirtColour: '#f2f2ee', deckColour: '#8a6a52',
        postBase: { colour: '#8a3e32', material: 'brick', width: .5, height: .95, toGrade: true } }),
      e20Porch(.76, .99, 4.6, 'shed', 1, { hipped: true, roofRise: .35, colour: '#f2f2ee', postWidth: .28, roofColour: '#6b5547',
        railing: true, railPattern: 'open', skirt: 'lattice', skirtColour: '#f2f2ee', deckColour: '#8a6a52', stepAt: .2,
        postBase: { colour: '#8a3e32', material: 'brick', width: .5, height: .95, toGrade: true } }),
      { ...e20Sash(.38, 1.9, null, .85, 1.45), panes: [3, 2] }, e20Door(.66, '#efeee8', .45),
      e20Sash(.45, .75, null, 3.4, 1.25), e20Sash(.57, .75, null, 3.4, 1.25),
      e20Sash(.18, .7, null, .9, 1.4, 'left'), e20Sash(.18, .7, null, 3.4, 1.25, 'left'),
      e20Sash(.8, .7, null, .9, 1.4, 'left'), e20Sash(.8, .7, null, 3.4, 1.25, 'left'),
      e20Sash(.62, .8, null, .9, 1.3, 'right'), e20Sash(.86, .7, null, 3.4, 1.2, 'right'),
      e20Stack([878.6, 1611.8], 239.106, 8.5, '#7c4a3c'), e20Drain(.01), e20Drain(.99)],
    entryWalk: e20Walk([[877.6, 1625.6], [877.6, 1630.0], [877.6, 1634.4]]),
  }],
  // Beige vinyl cottage under a green standing-seam side gable, a lower green
  // shed porch roof across the front over a stained-wood deck with rails and
  // steps at the west end; sashes in white trim, one in each gable (4282, 4279).
  [1023012249, [4282, 4279, 2758], {
    style: { ...e20Siding('#cfc6ae', '#3f6a50', '#f2f2ee'), roofMaterial: 'metal', metalPanelWidth: .42 },
    fit: { ...e20Base(.5, '#a19c92'), parts: [
      { n: 1, c: [893.755, 1623.34], w: 9.5, d: 7.4, angle: -1.537, type: 'gable', ridgeDir: -1.537, eave: 2.75, ridge: 4.57, datum: 238.99 }] },
    add: [e20Porch(.01, .99, 2.2, 'shed', 4, { roofRise: .25, colour: '#7a4f3a', postColour: '#efefea', postWidth: .14,
        roofColour: '#3f6a50', railing: true, railPattern: 'open', stepAt: .1, deckColour: '#7a4f3a', stepRailColour: '#7a4f3a' }),
      e20Sash(.24, .85, null, .9, 1.3), e20Door(.42, '#eef0ee', .5), e20Sash(.62, .85, null, .9, 1.3), e20Sash(.82, .85, null, .9, 1.3),
      e20Sash(.5, .8, null, .9, 1.2, 'left'), e20Sash(.45, .8, null, .9, 1.2, 'right'), e20Drain(.01), e20Drain(.99)],
  }],
  // Grey-lavender vinyl, dark shingles: a two-storey front gable (three upper
  // sashes, one boarded) set into a lower hipped roof, a bay on the east
  // side; the hipped porch on square white columns over brick piers, white
  // spindle rails, two doors and a wide window (4283, 2763, 2757).
  [272275816, [4283, 2763, 2757], {
    style: { ...e20Siding('#8e8e9e', '#4b4b4f', '#f2f2ee'), form: 'two-storey' },
    fit: { ...e20Base(.55, '#9c978e'), outlineWalls: false, parts: [
      { n: 1, c: [889.6, 1659.0], w: 6.2, d: 8.2, angle: 3.126, type: 'gable', ridgeDir: 3.126, eave: 5.6, ridge: 8.4, datum: 237.663 },
      { n: 1, c: [889.6, 1664.4], w: 12.6, d: 10.2, angle: 3.126, type: 'hip', ridgeDir: 3.126, eave: 3.8, ridge: 8.6, datum: 237.663 }] },
    add: [e20Porch(.1, .89, 2.4, 'shed', 3, { hipped: true, roofRise: .35, colour: '#f2f2ee', postWidth: .3, roofColour: '#4b4b4f',
        railing: true, railPattern: 'open', stepAt: .38, deckColour: '#8f8a82',
        postBase: { colour: '#8a3e32', material: 'brick', width: .55, height: .95, toGrade: true } }),
      e20Door(.2, '#efeee8', .5), e20Door(.36, '#efeee8', .5), e20Sash(.6, 1.2, null, .85, 1.45),
      e20Sash(.35, .8, null, 3.5, 1.3), e20Sash(.52, .8, null, 3.5, 1.3), e20Sash(.72, .8, null, 3.5, 1.3),
      { kind: 'window', face: 'left', u: .78, style: 'bay', w: 2.2, y: .8, h: 1.5 }, ...e20Lights('left', [.2, .4], .8, .9, 1.4),
      ...e20Lights('right', [.3, .55, .8], .8, .9, 1.4), e20Drain(.1), e20Drain(.88)],
    entryWalk: e20Walk([[890.8, 1655.0], [890.8, 1651.0], [890.8, 1646.6]]),
  }],
  // Cream lap siding with maroon window trim under a red standing-seam roof:
  // two storeys with gables east and west (two pairs of sashes in the east
  // gable wall), a red metal shed porch across the front and a one-storey
  // rear wing (4283, 4268).
  [871788669, [4283, 4268, 4271], {
    style: { ...e20Siding('#ece2c3', '#a4372f', '#8a3530'), roofMaterial: 'metal', metalPanelWidth: .45, form: 'two-storey' },
    fit: { ...e20Base(.45, '#a19c92'), parts: sections(-1.58, 238.27, [873.28, 1661.23, 5, 9.1, 5, 7.3, 'gable', 'd'], [876.38, 1661.65, 6.2, 5.8, 5.1, 7.25], [873.73, 1666.97, 4.2, 2.8, 2.2, 2.9, 'shed', 'w', { eaves: [2.2, 2.9] }]) },
    add: [
      e20Sash(.12, .75, null, .9, 1.4), 
      e20Sash(.12, .75, null, 3.4, 1.3), 
      
      
      e20Drain(.01), e20Drain(.99),
      e20Porch(0, .44, 3.0, 'shed', 3, { hipped: true, roofRise: .4, eave: 2.55, datum: 238.27, railing: true, colour: '#f2efe6', postColour: '#4e3a30', postWidth: .14, roofColour: '#a4372f', stepAt: .75, deckColour: '#8f8a82' }), e20Door(.33, '#efeee8', .5), e20Sash(.33, .75, null, 3.4, 1.3), e20Sash(.6, .75, null, .9, 1.4), e20Sash(.84, .75, null, .9, 1.4), e20Sash(.6, .75, null, 3.4, 1.3), e20Sash(.84, .75, null, 3.4, 1.3), e20Sash(.5, .75, null, .9, 1.4, 'left'), e20Sash(.62, .75, null, 3.4, 1.3, 'left'), e20Sash(.5, .75, null, 3.4, 1.3, 'left'), ...e20Lights('right', [.15, .4, .65], .75, .9, 1.4), ...e20Lights('right', [.15, .4, .65], .75, 3.4, 1.3)],
    entryWalk: e20Walk([[874.4, 1655.0], [874.4, 1651.0], [874.4, 1646.6]]),
    outline: [[875.64, 1668.16], [871.84, 1668.19], [871.82, 1665.59], [871.12, 1665.6], [871.04, 1657.0], [875.54, 1656.96], [875.56, 1659.06], [879.16, 1659.02], [879.21, 1664.22], [875.61, 1664.26]],
  }],
]);

e20Survey('Broadway Street', [932.8, 1638.19], [
  // White vinyl two-storey with a dark shingle roof and a brick chimney: the
  // Broadway end is a cross gable (two sashes up, a sash and a door below),
  // the south end a gable, and a small hipped porch on white posts over a
  // deck in the south-east corner (2758).
  [1015718968, [2758, 4279], {
    style: { ...e20Siding('#efefea', '#3f3f42', '#f4f4f0'), form: 'two-storey' },
    fit: { ...e20Base(.55, '#9c978e'), parts: [
      { n: 1, c: [911.0, 1619.0], w: 8.6, d: 7.4, angle: .031, type: 'gable', ridgeDir: .031, eave: 5.2, ridge: 7.4, datum: 238.087 },
      { n: 1, c: [913.0, 1617.0], w: 4.0, d: 3.6, angle: .031, type: 'gable', ridgeDir: 1.602, eave: 5.2, ridge: 7.1, datum: 238.087 }] },
    add: [e20Porch(.02, .42, 2.0, 'shed', 2, { hipped: true, roofRise: .3, colour: '#f2f2ee', postWidth: .16, roofColour: '#3f3f42',
        railing: [0, .6], railPattern: 'open', stepAt: .75, deckColour: '#8f8a82' }),
      e20Door(.24, '#efeee8', .5), e20Sash(.68, .75, null, .9, 1.4), e20Door(.9, '#efeee8', .5),
      e20Sash(.66, .75, null, 3.4, 1.3), e20Sash(.88, .75, null, 3.4, 1.3), e20Sash(.25, .75, null, 3.4, 1.3),
      e20Sash(.15, .75, null, .9, 1.4, 'left'), e20Sash(.15, .75, null, 3.4, 1.3, 'left'), e20Sash(.4, .75, null, 3.4, 1.3, 'left'),
      e20Sash(.7, .75, null, .9, 1.4, 'left'), ...e20Lights('right', [.3, .7], .75, .9, 1.4),
      e20Stack([910.9, 1617.4], 238.087, 8.2, '#8c4a3a'), e20Drain(.01), e20Drain(.99)],
    entryWalk: e20Walk([[915.6, 1621.6], [918.6, 1621.6], [921.4, 1621.6]]),
  }],
]);

e20Survey('Broadway Street', [930.16, 1654.42], [
  // White lap-sided upright and wing, brown shingles: the two-storey gable
  // faces Broadway (a sash up, a sash down, an attic vent) beside a hipped
  // two-storey front section with a long hipped porch on white posts over a
  // wood deck with rails and steps (2760, 2757, 2763).
  [9631938, [2760, 2757, 2763], {
    style: { ...e20Siding('#efefea', '#4f3f36', '#f2f2ee'), form: 'two-storey' },
    fit: { ...e20Base(.6, '#a8a194', 'stone'), outlineWalls: false, parts: [
      { n: 1, c: [906.35, 1664.0], w: 7.1, d: 10.0, angle: 3.132, type: 'gable', ridgeDir: 1.561, eave: 5.6, ridge: 7.6, datum: 237.368 },
      { n: 1, c: [906.3, 1658.55], w: 4.0, d: 10.0, angle: 3.132, type: 'hip', ridgeDir: 1.561, eave: 5.6, ridge: 7.0, datum: 237.368 }] },
    add: [e20Porch(.02, .78, 2.2, 'shed', 3, { hipped: true, roofRise: .35, colour: '#f2f2ee', postWidth: .18, roofColour: '#4f3f36',
        railing: true, railPattern: 'open', stepAt: .35, deckColour: '#b08a62', skirtColour: '#b08a62', stepRailColour: '#b08a62' }),
      e20Door(.4, '#efeee8', .55), e20Sash(.2, .75, null, 1.0, 1.4), e20Sash(.62, .75, null, 1.0, 1.4),
      e20Sash(.3, .75, null, 3.5, 1.3), e20Sash(.65, .75, null, 3.5, 1.3),
      e20Sash(.32, .75, null, 1.0, 1.5, 'left'), e20Sash(.32, .75, null, 3.5, 1.4, 'left'), e20Vent(.32, 6.4, 'left', .3, .3),
      e20Sash(.82, .7, null, 3.5, 1.3, 'left'), ...e20Lights('right', [.3, .7], .75, 1.0, 1.4),
      ...e20Lights('back', [.3, .7], .75, 1.0, 1.4), e20Drain(.01), e20Drain(.99)],
    entryWalk: e20Walk([[907.4, 1655.6], [907.4, 1652.0], [907.4, 1648.4]]),
  }],
]);

// ---- Webster Street east of Broadway, May 2026 panos.
e20Survey('Webster Street', [984.89, 1638.98], [
  // White vertical-board hall under a pale grey metal gable roof to Webster:
  // a steel door, one window and a louvre in the gable (the round emblem is
  // left blank), a metal lean-to along the east wall over a ramp with pipe
  // rails (2750, 2755).
  [164318065, [2750, 2755], {
    style: { ...e20Steel('#efefea', '#c6c8c5', '#f2f2ee', .3), form: 'ranch' },
    fit: e20Base(.2, '#a19d95'),
    add: [e20Man(.56, 'front', '#d9d4c3'), e20Sash(.7, 1.0, null, 1.0, .8), e20Vent(.56, 4.3, 'front', .35, .45),
      e20Porch(.55, .98, 2.0, 'shed', 3, { face: 'left', roofRise: .2, colour: '#efefea', postWidth: .12, roofColour: '#c6c8c5',
        railing: true, railPattern: 'horizontal', stepAt: .9, deckColour: '#9c8a70', ramp: true }),
      e20Man(.8, 'left', '#d9d4c3'), ...e20Lights('right', [.3, .6], .8, 1.1, 1.0), { kind: 'cladding', face: 'back', u0: .4, u1: .6,
        material: 'metal', colour: '#efefea', y0: -.08, y1: .2 }],
    driveway: e20Drive([[970.5, 1662.4], [970.5, 1652.0], [970.5, 1642.4]], 8.0, 'gravel'),
  }],
]);

e20Survey('Webster Street', [1017.95, 1637.94], [
  // White vinyl house with black shutters and a grey shingle roof: the long
  // wing gabled north and south, a cross gable to the east at the front with
  // a louvre, a brick chimney on the ridge; side door on the east (2748, 2743).
  [911670222, [2748, 2743, 2744], {
    style: e20Siding('#efefea', '#6e7073', '#f2f2ee'),
    fit: { ...e20Base(.4, '#a19d95'), outlineWalls: false, parts: [
      { n: 1, c: [995.2, 1614.7], w: 12.2, d: 12.4, angle: .028, type: 'gable', ridgeDir: .028, eave: 2.9, ridge: 4.8, datum: 236.863 },
      { n: 1, c: [996.75, 1619.5], w: 8.4, d: 9.1, angle: .028, type: 'gable', ridgeDir: 1.599, eave: 2.9, ridge: 4.6, datum: 236.863 }] },
    add: [e20Sash(.55, .8, '#24262a', .9, 1.3), e20Sash(.8, .8, '#24262a', .9, 1.3),
      e20Door(.38, '#efeee8', .4), e20Sash(.32, .8, '#24262a', .9, 1.3, 'right'),
      e20Sash(.7, .8, null, .9, 1.3, 'right'), e20Door(.9, '#efeee8', .4, 'right'),
      ...e20Lights('left', [.3, .6], .8, .9, 1.3), e20Stack([995.2, 1617.2], 236.863, 5.6, '#8c4a3a'),
      e20Drain(.29), e20Drain(.99)],
    planting: [e20Bush(.55, 2.6, .9, '#7b9a3a', .9)],
  }],
]);

e20Survey('Webster Street', [1017.95, 1637.94], [
  // White steel storage building, gable end to Webster with one tall
  // overhead door, white metal roof (2747, 2749).
  [1050285738, [2747, 2749], {
    style: { ...e20Steel('#efefea', '#e1e2df', '#f2f2ee', .3), form: 'ranch' },
    fit: e20Base(.15, '#a8a59d'),
    add: [e20Overhead(.5, 3.0, 3.6, 'front', '#efefea'), e20Man(.5, 'left', '#efefea')],
    driveway: e20Drive([[1017.2, 1670.4], [1017.2, 1660.0], [1017.2, 1648.0]], 3.6, 'gravel'),
  }],
]);

// ---- Reynard and Herriman Streets, May-June 2026 (Jul 2023 for the backs).
e20Survey('Reynard Street', [973.47, 1952.23], [
  // Long one-storey house in red-brown vertical boards under a tan
  // standing-seam gable roof, two gabled wings to the back; a white metal
  // shed roof over the porch at the south end with white rails and a lattice
  // privacy screen, a big sash, a small bathroom light and the entry (3126).
  [533443682, [3126, 3124], {
    style: { wall: 'wood', wallColour: '#8a3c31', roofColour: '#c8b48c', trim: '#f2f2ee', roofMaterial: 'metal', metalPanelWidth: .45 },
    fit: { ...e20Base(.4, '#8f8a80', 'block'), outlineWalls: false, parts: [
      { n: 1, c: [961.3, 1943.9], w: 18.3, d: 5.8, angle: .025, type: 'gable', ridgeDir: .025, eave: 3.0, ridge: 4.0, datum: 232.927 },
      { n: 1, c: [956.1, 1949.2], w: 7.4, d: 4.4, angle: .025, type: 'gable', ridgeDir: 1.596, eave: 2.9, ridge: 3.9, datum: 232.927 },
      { n: 1, c: [956.4, 1938.1], w: 6.9, d: 4.4, angle: .025, type: 'gable', ridgeDir: 1.596, eave: 2.9, ridge: 3.9, datum: 232.927 }] },
    add: [e20Porch(.54, .98, 2.6, 'shed', 3, { roofRise: .15, colour: '#f2f2ee', postWidth: .12, roofColour: '#e9e9e4',
        railing: true, railPattern: 'open', stepAt: .45, deckColour: '#8f8579' }),
      e20Sash(.13, 1.05, null, .75, 1.55), e20Sash(.32, .45, null, 1.55, .5), e20Sash(.43, .75, null, .9, 1.3),
      e20Sash(.56, .75, null, .9, 1.25), e20Door(.62, '#efeee8', .4), e20Sash(.72, .8, null, .9, 1.25),
      ...e20Lights('left', [.2, .75], .8, .9, 1.2), ...e20Lights('right', [.3, .7], .8, .9, 1.2),
      ...e20Lights('back', [.15, .85], .8, .9, 1.2), e20Drain(.01), e20Drain(.99)],
  }],
  // White asbestos-shingle cottage under a brown shingle gable to Reynard: a
  // sash with a fabric awning, the door under a little gabled hood with a
  // wooden stoop, a louvre in the gable; a brick chimney on the south slope
  // (3124, 3123, 3127).
  [828733634, [3124, 3123, 3127], {
    style: e20Siding('#ecebe4', '#6e5446', '#f2f2ee'),
    fit: { ...e20Base(.45, '#9a958c'), parts: [
      { n: 1, c: [990.6, 1953.4], w: 10.3, d: 7.6, angle: 1.56, type: 'gable', ridgeDir: 1.56, eave: 2.7, ridge: 5.0, datum: 234.195 }] },
    add: [{ ...e20Sash(.25, .85, null, .9, 1.25), awning: { colour: '#e9e7df' } }, e20Door(.55, '#efeee8', .5),
      e20Porch(.45, .65, 1.0, 'gable', 0, { roofRise: .6, colour: '#f2f2ee', roofColour: '#6e5446', deckColour: '#8a6a50', stepAt: .5 }),
      e20Sash(.8, .75, null, .9, 1.25), e20Vent(.5, 3.6, 'front', .35, .45),
      e20Sash(.35, .8, null, .9, 1.25, 'right'), e20Sash(.7, .8, null, .9, 1.25, 'right'), ...e20Lights('left', [.3, .7], .8, .9, 1.2),
      e20Stack([990.2, 1955.4], 234.195, 5.4, '#8a4b3a'), e20Drain(.01), e20Drain(.99)],
  }],
  // Small beige vinyl house (sided like the cottages, though mapped as a
  // shed) with a dark shingle gable toward the street: the door with a storm
  // door and concrete steps, a sash beside it, a sash on the north wall; now
  // patched with plywood (3124, 3125, 3127).
  [411212312, [3124, 3125, 3127], {
    style: e20Siding('#d3cab3', '#55565a', '#f0eee6'),
    fit: { ...e20Base(.5, '#a19c92'), parts: [
      { n: 1, c: [988.0, 1942.0], w: 7.8, d: 3.7, angle: 1.602, type: 'gable', ridgeDir: 1.602, eave: 2.9, ridge: 4.5, datum: 233.914 }] },
    add: [e20Door(.3, '#f2f0e8', .5), e20Sash(.7, .9, null, .95, 1.1), e20Clad('front', .5, .99, 'siding', '#e4e2da', .9),
      e20Sash(.3, .8, null, 1.0, 1.1, 'left'), e20Sash(.6, .7, null, 1.0, 1.1, 'right'), e20Vent(.5, 3.5, 'front', .3, .3)],
  }],
]);

e20Survey('Herriman Street', [967.32, 1984.72], [
  // White single-wide mobile home on a block skirt under a low silver metal
  // gable roof: a sash in the west end, a sash and the storm-doored entry on
  // the long side with a wooden stoop, more sashes along the side (3123).
  [795502762, [3123], {
    style: { ...e20Siding('#ecece6', '#b9bcbd', '#f2f2ee'), roofMaterial: 'metal', metalPanelWidth: .6, form: 'mobile' },
    fit: { ...e20Base(.6, '#d9d8d2', 'metal'), parts: [
      { n: 1, c: [988.723, 1972.78], w: 10.6, d: 6.37, angle: 1.456, type: 'gable', ridgeDir: 1.456, eave: 2.9, ridge: 3.3, datum: 234.74 }] },
    add: [e20Sash(.12, .75, null, 1.0, 1.0), e20Door(.32, '#efeee8', .6), e20Sash(.55, .8, null, 1.0, 1.0), e20Sash(.82, .8, null, 1.0, 1.0),
      e20Porch(.24, .4, 1.4, 'none', 0, { colour: '#8a6a50', deckColour: '#8a6a50', railing: [0, .5], stepAt: .5 }),
      e20Sash(.5, .75, null, 1.0, 1.0, 'left'), ...e20Lights('back', [.3, .7], .75, 1.0, 1.0), e20Sash(.5, .75, null, 1.0, 1.0, 'right')],
  }],
]);

// ---- Edgerton, 2nd and East Bridge Streets.
e20Survey('Edgerton Street', [902.73, 2053.51], [
  // Cream-sided cottage under a dark, mossy shingle roof, gable to Edgerton
  // with a gabled hood over the entry and a sash, two sashes along the south
  // wall; mostly hidden by trees (4520, 4519).
  [516958877, [4520, 4519, 662], {
    style: e20Siding('#e6dcae', '#57574f', '#f0eee4'),
    fit: e20Base(.45, '#9e998e'),
    add: [e20Door(.7, '#efeee8', .45), e20Porch(.6, .8, 1.0, 'gable', 0, { roofRise: .6, colour: '#f0eee4', roofColour: '#57574f', stepAt: .5 }),
      e20Sash(.9, .75, null, .9, 1.25), e20Sash(.3, .75, null, .9, 1.25), e20Vent(.5, 3.9, 'front', .3, .4),
      ...e20Lights('left', [.3, .75], .8, .9, 1.25), ...e20Lights('right', [.35, .7], .8, .9, 1.25)],
  }],
]);

e20Survey('2nd Street', [990.47, 2236.35], [
  // Blue corrugated-steel shop under a low blue-grey metal gable to 2nd
  // Street, a cream steel west wall; behind a clipped hedge (4533, 4534).
  [611167468, [4533, 4534, 4537], {
    style: { ...e20Steel('#8ea8ca', '#94a1b0', '#e7e5dc', .25), form: 'ranch' },
    fit: { ...e20Base(.1, '#a8a59d'), blankFaces: ['front'], parts: sections(1.5612, 231.75, [995.41, 2214.66, 7.3, 12.1, 2.8, 4, 'gable', 'd', { gableColour: '#a9b5c2', gableMaterial: 'metal' }]) },
    add: [e20Clad('left', 0, 1, 'metal', '#d8d1bd', 2.75), e20Man(.25, 'right', '#e7e5dc')],
    planting: [{ kind: 'hedge', u: .75, w: 11.0, h: 1.7, out: 1.8, colour: '#4d6a2e' }],
  }],
]);

e20Survey('East Bridge Street', [1385.83, 1437.77], [
  // Blue-grey vinyl ranch under a charcoal shingle gable roof with black
  // gutters: a pair and a sash with black shutters either side of the
  // storm-doored entry, a wood stoop deck with rails and steps; a sash and a
  // vent in the west gable (0245, 0242).
  [106196594, [245, 242], {
    style: e20Siding('#a4aeb9', '#2f3236', '#f2f2ee'),
    fit: e20Base(.35, '#9e9a91'),
    add: [{ ...e20Sash(.25, 1.4, '#202226', .95, 1.25), panes: [2, 2] }, e20Door(.5, '#efeee8', .45),
      e20Sash(.8, .75, '#202226', .95, 1.25),
      e20Porch(.38, .9, 1.8, 'none', 0, { colour: '#8b6d52', deckColour: '#8b6d52', railing: [0, 1], stepAt: .25 }),
      e20Sash(.75, .7, null, 1.0, 1.1, 'left'), e20Vent(.5, 3.9, 'left', .3, .3),
      ...e20Lights('right', [.4], .75, 1.0, 1.1), ...e20Lights('back', [.3, .7], .8, 1.0, 1.1)],
  }],
  // Its detached garage: blue-grey siding to match, gable to the street with
  // one overhead door (0245, 0242).
  [604219732, [245, 242], {
    style: e20Siding('#8f9cb0', '#57606c', '#e9ecef'),
    fit: e20Base(.12, '#a8a59d'),
    add: [e20Overhead(.5, 2.5, 2.1, 'front', '#c3ccd6')],
  }],
]);

e20Survey('2nd Street', [1206.2, 2233.16], [
  // Cream ribbed-steel building with a dark green wainscot under a white
  // metal gable roof; one sash in the long south wall, the rest hidden
  // behind the neighbouring mobile home (2995, 2988).
  [706990542, [2995, 2988, 2992], {
    style: { ...e20Steel('#e6e1cf', '#ecece8', '#f2f2ee', .3), form: 'ranch' },
    fit: e20Base(.15, '#a8a59d'),
    add: [...['front', 'back', 'left', 'right'].map(face => e20Clad(face, 0, 1, 'metal', '#3f5a45', .95)),
      e20Sash(.25, .9, null, 1.1, 1.0, 'left'), e20Man(.5, 'front', '#e6e1cf'), e20Sash(.6, .9, null, 1.1, 1.0, 'right')],
  }],
]);

export const dec20EastPhotoIds = [...e20Homes.keys()];

export const dec20EastPass = {
  name: 'East-side homes: Broadway, Clay, Webster, Jackson, Edgerton, Bridge, 2nd',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const spec = e20Homes.get(b.id);
    if (!spec) return b;
    const fitted = e20ApplyStreetFit(b, { amend: e20Plain, ...spec });
    // A few outlines are mapped with the wrong use (a garage kinded house, say).
    return spec.kind && fitted !== b ? { ...fitted, kind: spec.kind } : fitted;
  },
};
