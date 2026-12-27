// East-side homes, round two: Clay Street, Chicago Avenue, Broadway, 3rd,
// Commercial and St Louis Avenue, fitted to Chillicothe Street References
// (December 20, second pass). The first listed view of each building is the
// principal photo it was compared against in a render from the same pano.
// Clay Street has only October 2013 panos: those fits show the houses as
// they stood then and may be out of date. Measured outlines, roof parts and
// fronts are kept; fit.parts overrides a measured roof only where the photos
// plainly show a form the single LiDAR part does not (same datum). u runs
// from the viewer's left while facing each wall (left wall: from the back
// corner, right wall: from the front corner). Several Clay Street outlines
// carry a west "front"; their Clay walls are then the left or right face.
import { frontage as ebFrontage, applyStreetFit as ebApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white: ebWhite, sash: ebSash, door: ebDoor, lamp: ebLamp, drain: ebDrain, porch: ebPorch, bush: ebBush } = ebFrontage;

const ebSiding = (wallColour, roofColour, trim = ebWhite) => ({ wall: 'siding', wallColour, roofColour, trim });
const ebBrick = (wallColour, roofColour, trim = ebWhite) => ({ wall: 'brick', wallColour, roofColour, trim });
const ebSteel = (wallColour, roofColour, trim = ebWhite, metalPanelWidth = .3) =>
  ({ wall: 'metal', wallColour, roofColour, trim, roofMaterial: 'metal', metalPanelWidth, form: 'ranch' });
const ebBase = (height, colour = '#9c988f', material = 'concrete') => ({ foundation: { height, material, colour } });
const ebLights = (face, us, w = .8, y = .9, h = 1.3, shutters = null) => us.map(u => ebSash(u, w, shutters, y, h, face));
const ebGableLight = (u, w, y, h, face = 'front') => ({ ...ebSash(u, w, null, y, h, face), gable: true });
const ebOverhead = (u, w, h, face = 'front', colour = '#f2f2ee', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.round(h / .55)], ...options });
// Steel man door, no glazing.
const ebMan = (u, face = 'front', colour = '#eeeeea') => ({ kind: 'door', u, face, colour, w: .92, h: 2.03, plain: true });
const ebPlain = f => (f.plain ? { glazedPanel: null } : null);
const ebVent = (u, y, face = 'front', w = .45, h = .45, colour = ebWhite) => ({ kind: 'gable-vent', face, u, y, w, h, colour });
// Chimney at a measured world position; height is above the datum (ground level of the scan).
const ebStack = (pos, datum, height, colour = '#8c4a3a', material = 'brick', w = .62, d = .56) =>
  ({ kind: 'chimney', pos, datum, height, w, d, material, colour, capColour: '#8f8b84' });
// A roof part in the LiDAR convention: angle and ridgeDir are compass headings, w runs along angle.
const ebPart = (type, c, w, d, angle, ridgeDir, eave, ridge, datum, extra) =>
  ({ n: 1, c, w, d, angle, type, ridgeDir, eave, ridge, datum, ...extra });
// Shrub on any face (frontage.bush always lands on the front).
const ebShrub = (u, w, h, face = 'front', colour = '#4a6a31', out = 1.0) => ({ kind: 'shrub', u, w, h, colour, out, face });
const ebHedge = (u, w, h, out = 1.2, colour = '#3f5f2c', face = 'front') => ({ kind: 'hedge', u, w, h, out, colour, face });
const ebPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const ebWalk = (path, w = 1.0, material = 'concrete') => ebPave(path, path.map(() => w), material);
const ebDrive = (path, width, material = 'concrete') => ebPave(path, path.map(() => width), material);

const ebHomes = new Map();
function ebSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (ebHomes.has(id)) throw new Error('dec20b east: ' + id + ' listed twice');
    ebHomes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// ---- Clay Street between Reynard and Woodward, north side (z 1840 centre line), October 2013 panos.

// From the 3154 position, west end.
ebSurvey('Clay Street', [855.0, 1840.24], [
  // 1.5-storey white lap-sided house, steep gable to Clay (its outline's
  // front is the west wall, so the Clay wall is the right face): a pair with
  // red-curtained sashes and an air conditioner in the gable, a small light
  // under each slope and a vent at the peak; a full-width pedimented porch on
  // square white columns over white piers, dark wood rails and a lattice
  // skirt, the red-framed glazed door between two sashes. A two-storey block
  // with a low hipped roof behind (3154, 3157; 2013).
  [410277846, [3154, 3157, 3149], {
    style: { ...ebSiding('#ecebe3', '#77726b', '#f4f4ef'), form: 'one-and-half' },
    fit: { ...ebBase(.55, '#a29e95'), outlineWalls: false, parts: [
      ebPart('gable', [859.55, 1818.8], 10.0, 9.1, 3.112, 3.112, 3.6, 7.6, 233.745),
      ebPart('hip', [859.4, 1812.0], 4.9, 9.1, 3.112, 1.541, 5.4, 6.6, 233.745)] },
    add: [ebPorch(.07, .99, 2.4, 'gable', 4, { face: 'right', roofRise: 1.0, gableSiding: true, colour: '#f4f4ef', postWidth: .28,
        roofColour: '#77726b', railing: true, railPattern: 'open', balusterColour: '#4c3d33', skirt: 'lattice', skirtColour: '#f4f4ef',
        deckColour: '#8a8680', stepAt: .55, postBase: { colour: '#efeee8', material: 'stone', width: .42, height: .9, toGrade: true } }),
      { ...ebSash(.28, 1.05, null, .85, 1.45, 'right'), panes: [2, 2] }, ebDoor(.58, '#a2463c', .9, 'right'),
      ebSash(.79, .85, null, .85, 1.45, 'right'),
      ebGableLight(.475, .55, 3.25, 1.15, 'right'), ebGableLight(.58, .55, 3.25, 1.15, 'right'),
      ebGableLight(.25, .38, 3.6, .6, 'right'), ebGableLight(.785, .38, 3.6, .6, 'right'), ebVent(.52, 5.7, 'right', .5, .35),
      ...ebLights('front', [.25, .55, .8], .75, .9, 1.35), ...ebLights('left', [.3, .7], .75, .9, 1.35),
      ...ebLights('left', [.3, .7], .75, 3.6, 1.2), ...ebLights('back', [.3, .6], .75, .9, 1.35),
      ebDrain(.01, 'right'), ebDrain(.99, 'right')],
    planting: [ebShrub(.4, 2.6, 1.4, 'right', '#4f6b33', 3.0)],
    entryWalk: ebWalk([[860.5, 1826.4], [860.5, 1830.2], [860.5, 1834.0]]),
  }],
]);

// From the 3145 position, middle of the block.
ebSurvey('Clay Street', [909.3, 1839.66], [
  // White lap siding under a red standing-seam hip roof; a porch recessed
  // under the main roof across the front on square white columns over grey
  // block piers, a lattice screen hung with vines at the east end; the east
  // wall has two sashes and a basement light, the west wall a pair with an
  // air conditioner (3145, 3154, 3157; 2013).
  [212754932, [3145, 3154, 3157], {
    style: { ...ebSiding('#eeeee8', '#a8322b', '#f4f4ef'), roofMaterial: 'metal', metalPanelWidth: .42, porch: 'full' },
    fit: { ...ebBase(.5, '#8f8c86', 'block'), outlineWalls: false, parts: [
      ebPart('hip', [874.4, 1822.55], 7.9, 9.8, 3.077, 1.506, 3.3, 5.7, 233.73),
      ebPart('hip', [876.85, 1815.55], 6.4, 3.3, 3.077, 3.077, 3.0, 4.3, 233.73)] },
    add: [{ kind: 'porch', face: 'front', roof: 'main', u0: 0, u1: 1, depth: 2.3, columns: 4, surveyedSupports: true,
        postWidth: .24, colour: '#f4f4ef', postColour: '#f4f4ef', deckColour: '#8d8a84', railing: [0, .3], railPattern: 'lattice',
        balusterColour: '#f4f4ef', stepAt: .18, postBase: { colour: '#8f8c86', material: 'stone', width: .45, height: .85, toGrade: true } },
      ebSash(.3, .85, null, .85, 1.4), ebDoor(.55, '#efeee8', .5), ebSash(.78, .85, null, .85, 1.4),
      { ...ebSash(.68, 1.3, null, .9, 1.35, 'left'), panes: [2, 2] }, ebSash(.48, .8, null, .9, 1.35, 'left'),
      ebSash(.18, .75, null, .9, 1.3, 'left'),
      ebSash(.3, .8, null, .9, 1.35, 'right'), ebSash(.62, .8, null, .9, 1.35, 'right'), ebSash(.45, .6, null, -.35, .35, 'right'),
      ...ebLights('back', [.25, .7], .75, .9, 1.3), ebDrain(.97, 'left'), ebDrain(.03, 'right')],
    entryWalk: ebWalk([[871.5, 1826.8], [871.5, 1830.4], [871.5, 1834.0]]),
  }],
  // White lap siding under a taupe shingle hip roof with a little shingled
  // pediment and louvre over the porch, which is recessed under the main roof
  // on four stained square posts over a stained deck with wide steps at the
  // west end; a sash, the plain grey door and a sash across the front, four
  // sashes and an air conditioner along the east wall (3145, 3148, 3150; 2013).
  [581792349, [3145, 3148, 3150], {
    style: { ...ebSiding('#efeee9', '#7d7468', '#f4f4ef'), porch: 'full' },
    fit: { ...ebBase(.5, '#a39f96'), outlineWalls: false, parts: [
      ebPart('hip', [891.5, 1816.2], 19.0, 8.5, 3.133, 3.133, 3.5, 6.4, 233.497)] },
    add: [{ kind: 'porch', face: 'front', roof: 'main', u0: 0, u1: 1, depth: 2.4, columns: 4, surveyedSupports: true,
        postWidth: .2, colour: '#6e4c34', postColour: '#6e4c34', deckColour: '#7d5a40', stepAt: .12, stepWidth: 2.0,
        stepRailColour: '#6e4c34' },
      ebSash(.2, .85, null, .85, 1.4), ebDoor(.52, '#8f9295', .5), ebSash(.76, .85, null, .85, 1.4),
      { kind: 'dormer', face: 'front', u: .5, style: 'gable', w: 3.0, wallHeight: .6, rise: 1.25, setback: .25, vent: true,
        colour: '#c3b394', roofColour: '#7d7468' },
      ...ebLights('right', [.08, .42, .62, .82], .75, .9, 1.35), ...ebLights('left', [.3, .55, .8], .75, .9, 1.35),
      ...ebLights('back', [.3, .7], .75, .9, 1.3), ebStack([894.6, 1811.0], 233.497, 6.9),
      ebDrain(.97, 'left'), ebDrain(.03, 'right')],
    planting: [ebShrub(.75, 1.8, .6, 'front', '#5e7a3a', 1.4)],
    entryWalk: ebWalk([[888.3, 1826.4], [888.3, 1830.2], [888.3, 1834.0]]),
  }],
  // Bungalow with a golden-brown shingle gable to Clay over a white gable
  // with a two-light window; greige vinyl walls behind a full-width hipped
  // porch on square white columns over black block piers, a weathered lattice
  // rail and lattice skirt, wide steps at the west end; the fan-lit door, an
  // open bay and a big sash under the porch (3145, 3150, 3148, 3147; 2013).
  [585831489, [3145, 3150, 3148, 3147], {
    style: { ...ebSiding('#cfcbc0', '#9a7a55', '#f2f1ec'), wall2: { where: 'gables', material: 'siding', colour: '#f0eee8' } },
    fit: { ...ebBase(.55, '#a19d94'), outlineWalls: false, parts: [
      ebPart('gable', [906.7, 1816.55], 12.7, 8.7, .012, .012, 3.3, 6.3, 233.338)] },
    add: [ebPorch(0, 1, 2.4, 'shed', 3, { hipped: true, roofRise: .55, colour: '#f2f1ec', postWidth: .3, roofColour: '#9a7a55',
        railing: [.3, 1], railPattern: 'lattice', balusterColour: '#8b8174', skirt: 'lattice', skirtColour: '#8b8174',
        deckColour: '#8d8a84', concreteColour: '#a19d94', stepAt: .17, stepWidth: 1.8,
        postBase: { colour: '#2f2e2c', material: 'brick', width: .45, height: .85, toGrade: true } }),
      ebDoor(.2, '#f2f1ec', 1.2), ebSash(.37, 1.0, null, .8, 1.5), { ...ebSash(.755, 1.3, null, .8, 1.5), panes: [2, 2] },
      { ...ebGableLight(.5, 1.0, 3.3, .7), panes: [2, 2] },
      ...ebLights('right', [.2, .45, .7, .88], .75, .9, 1.35), ...ebLights('left', [.25, .5, .75], .75, .9, 1.35),
      ...ebLights('back', [.3, .7], .75, .9, 1.3), ebStack([904.2, 1813.0], 233.338, 6.8),
      ebDrain(.01), ebDrain(.99)],
    entryWalk: ebWalk([[903.7, 1825.6], [903.7, 1829.8], [903.7, 1834.0]]),
  }],
]);

// From the 3143 position, east half.
ebSurvey('Clay Street', [939.22, 1839.31], [
  // White lap-sided house: a narrow two-storey gable to Clay at the west end
  // with one tall upper sash, a storey-and-a-half wing gabled east-west
  // beside it, and a hipped grey porch roof across the front on square white
  // columns with white rails (3143, 3148, 3150; 2013).
  [354353844, [3143, 3148, 3150], {
    style: { ...ebSiding('#efefea', '#7d7f80', '#f4f4ef'), form: 'two-storey' },
    fit: { ...ebBase(.5, '#a19d95'), outlineWalls: false, parts: [
      ebPart('gable', [920.05, 1817.0], 12.2, 5.2, 3.132, 3.132, 5.0, 7.4, 233.166),
      ebPart('gable', [924.15, 1817.0], 12.2, 4.8, 3.132, 1.561, 3.6, 6.2, 233.166)] },
    add: [ebPorch(0, .57, 2.2, 'shed', 3, { hipped: true, roofRise: .45, colour: '#f4f4ef', postWidth: .28, roofColour: '#7d7f80',
        railing: true, railPattern: 'open', deckColour: '#8d8a84', stepAt: .65, concreteColour: '#a19d95' }),
      ebPorch(.57, 1, 2.2, 'shed', 2, { hipped: true, roofRise: .45, colour: '#f4f4ef', postWidth: .28, roofColour: '#7d7f80',
        railing: true, railPattern: 'open', deckColour: '#8d8a84', stepAt: .5, concreteColour: '#a19d95' }),
      ebSash(.15, .75, null, .85, 1.45), ebSash(.32, .75, null, .85, 1.45), ebDoor(.6, '#efeee8', .5), ebSash(.85, .85, null, .85, 1.45),
      ebSash(.29, .6, null, 3.0, 1.3),
      ...ebLights('left', [.25, .55, .8], .75, .9, 1.4), ...ebLights('left', [.4, .75], .7, 2.9, 1.2),
      ...ebLights('right', [.2, .48, .75], .75, .9, 1.35), { ...ebGableLight(.5, .7, 3.1, 1.0, 'right') },
      ...ebLights('back', [.3, .7], .75, .9, 1.3), ebDrain(.01), ebDrain(.99)],
    planting: [ebShrub(.6, 2.2, 1.1, 'front', '#3f5f2c', 3.0)],
    entryWalk: ebWalk([[920.7, 1827.6], [920.7, 1830.8], [920.7, 1834.0]]),
  }],
  // Taupe lap siding with white trim under a blue-grey shingle hip roof: a
  // front-gabled porch on the west half on white posts with white baluster
  // rails and wide wood steps, a red brick chimney up the west wall, a tall
  // sash at the east end of the front; mostly hidden by two maples
  // (3137, 3141, 3136; 2013).
  [930001976, [3137, 3141, 3136, 3139], {
    style: ebSiding('#8a7f72', '#5f666d', '#f2f2ee'),
    fit: ebBase(.6, '#9c978e'),
    add: [ebPorch(.03, .6, 2.1, 'gable', 3, { roofRise: 1.2, gableSiding: true, gableColour: '#7a6450', colour: '#f2f2ee', postWidth: .2,
        roofColour: '#5f666d', railing: true, deckColour: '#7d6a58', stepAt: .55, stepWidth: 1.8, stepRailColour: '#f2f2ee' }),
      ebSash(.15, .8, null, .85, 1.4), ebDoor(.38, '#efeee8', .5), ebSash(.8, .85, null, .85, 1.55),
      ...ebLights('right', [.1, .45, .75], .75, .9, 1.4), ...ebLights('left', [.35, .7], .75, .9, 1.4),
      ...ebLights('back', [.3, .7], .75, .9, 1.3), ebStack([939.45, 1817.5], 233.52, 6.3, '#8a3f33', 'brick', .9, .5),
      ebDrain(.99)],
    planting: [ebShrub(.75, 1.8, 1.2, 'front', '#3f5f2c', 1.2)],
  }],
]);

// From the 3136 position, east end at Reynard.
ebSurvey('Clay Street', [970.5, 1839.53], [
  // White lap-sided bungalow under a grey shingle gable to Clay with a slatted
  // vent at the peak: the front is an enclosed porch, a ribbon of six lights
  // over siding on a tall grey block base with the entry and concrete steps
  // at its west end; sashes along the east wall, a chimney on the east slope;
  // a clipped hedge across the front (3136, 3137, 3138, 3141; 2013).
  [917028552, [3136, 3137, 3138, 3141], {
    style: ebSiding('#efefea', '#6d7074', '#f4f4ef'),
    fit: ebBase(.7, '#8e8c87', 'block'),
    add: [ebDoor(.1, '#efeee8', .5), ...ebLights('front', [.27, .39, .51, .63, .75, .87], .7, 1.05, .85),
      { ...ebVent(.5, 4.0, 'front', .7, .45), gable: true },
      ebPorch(.03, .17, 1.2, 'none', 0, { colour: '#a19d95', deckColour: '#a19d95', stepAt: .5 }),
      ebSash(.05, .7, null, 1.05, .85, 'right'), ebSash(.12, .7, null, 1.05, .85, 'right'),
      ebSash(.33, .55, null, .9, 1.45, 'right'), ebSash(.39, .55, null, .9, 1.45, 'right'),
      ...ebLights('right', [.55, .75, .9], .75, .9, 1.3), ...ebLights('left', [.08, .3, .55, .8], .75, .9, 1.3),
      ...ebLights('back', [.5], .75, .9, 1.3), ebStack([961.2, 1812.4], 233.247, 6.3, '#8c4a3a', 'brick', .55, .5),
      ebDrain(.01), ebDrain(.99)],
    planting: [ebHedge(.68, 3.4, 1.5, 1.0, '#3f5f2c')],
    entryWalk: ebWalk([[955.4, 1826.6], [955.4, 1830.4], [955.4, 1834.0]]),
  }],
]);

// ---- Clay Street, south side, from the 3158 position (October 2013).
ebSurvey('Clay Street', [855.0, 1840.24], [
  // Pale sage lap siding under a grey-green shingle roof gabled east and west
  // with a brick chimney at the ridge; a big pedimented porch on the Clay
  // side (the left face of its west-fronted outline) on square white columns
  // over brick piers, white baluster rails and lattice skirt, brick-cheeked
  // steps in the middle; a pair, the door and a sash under it (3158, 3156; 2013).
  [566806821, [3158, 3156, 3155], {
    style: ebSiding('#dcddd4', '#857a6b', '#f2f3ef'),
    fit: { ...ebBase(.6, '#7b4e3e', 'brick'), outlineWalls: false, parts: [
      ebPart('gable', [859.0, 1862.4], 15.4, 9.9, .024, 1.595, 3.1, 7.0, 233.106)] },
    add: [ebPorch(.03, .78, 2.4, 'gable', 4, { face: 'left', roofRise: 1.7, gableSiding: true, colour: '#f2f3ef', postWidth: .24,
        roofColour: '#857a6b', railing: true, deckColour: '#5f5a55', skirt: 'lattice', skirtColour: '#f2f3ef', stepAt: .45,
        stepWidth: 1.4, postBase: { colour: '#7b4e3e', material: 'brick', width: .45, height: .85, toGrade: true } }),
      { ...ebSash(.17, 1.3, null, .85, 1.4, 'left'), panes: [2, 2] }, ebDoor(.42, '#efeee8', .5, 'left'),
      ebSash(.62, .85, null, .85, 1.4, 'left'), ebSash(.9, .8, null, .85, 1.4, 'left'),
      ...ebLights('front', [.3, .6, .85], .75, .9, 1.35), ebGableLight(.5, .7, 3.6, .9),
      ...ebLights('back', [.25, .6], .75, .9, 1.35), ...ebLights('right', [.3, .7], .75, .9, 1.35),
      ebStack([858.9, 1862.2], 233.106, 7.9, '#7b4e3e'), ebDrain(.01, 'left'), ebDrain(.99, 'left')],
    planting: [ebShrub(.95, 1.4, 2.0, 'left', '#3f5f2c', 1.0)],
    entryWalk: ebWalk([[858.0, 1851.4], [858.0, 1848.0], [858.0, 1845.0]]),
  }],
]);

// ---- 3rd Street at Turner, from the 2968 position (June 2026).
ebSurvey('3rd Street', [1225.66, 2139.79], [
  // Tall greige ribbed-steel shop behind the tan ranch (747518214), mapped as
  // a house: almond roof, white trim, its gable end to 3rd Street with two
  // tall white sectional doors, a white nine-lite man door near the east end
  // of the north wall (2968, 2970).
  [248450548, [2968, 2970], {
    kind: 'garage',
    style: ebSteel('#8e9088', '#ddd8ca', '#f2f1ec', .3),
    add: [ebOverhead(.27, 3.0, 3.0, 'front', '#f2f2ee'), ebOverhead(.68, 3.0, 3.0, 'front', '#f2f2ee'),
      ebDoor(.15, '#f2f2ee', 1.2, 'right')],
  }],
]);

// ---- Commercial Street and Jackson Street (May 2026).
ebSurvey('Commercial Street', [1216.33, 1746.39], [
  // Charcoal-navy lap siding, white trim and a dark grey shingle gable
  // running back from Commercial; across the street (north) gable end a
  // shed-roofed porch on square white posts with the door and two sashes,
  // a white two-light window high in the gable above it; a red brick
  // chimney on the east slope, two tall sashes along the east wall and a
  // row of sashes down the west wall (2791, 2788). Its outline's front is
  // the east wall, so the porch gable is the right face.
  [679599154, [2791, 2788], {
    style: ebSiding('#2f3844', '#4a4e54', '#f2f2ee'),
    fit: ebBase(.45, '#9c988f'),
    add: [ebPorch(0, 1, 2.2, 'shed', 4, { face: 'right', colour: '#f2f2ee', postWidth: .2, roofColour: '#4a4e54',
        deckColour: '#7d8188', stepAt: .72, stepWidth: 1.4 }),
      ebSash(.16, .8, null, .9, 1.35, 'right'), ebSash(.4, .8, null, .9, 1.35, 'right'), ebDoor(.62, '#efeee8', .5, 'right'),
      ebGableLight(.455, .62, 3.55, .95, 'right'), ebGableLight(.545, .62, 3.55, .95, 'right'),
      ...ebLights('front', [.34, .82], .8, .9, 1.45),
      ...ebLights('back', [.1, .24], .75, .9, 1.4), ...ebLights('back', [.42, .48], .75, .9, 1.35), ebSash(.66, .55, null, 1.3, .8, 'back'),
      ...ebLights('left', [.3, .7], .75, .9, 1.3),
      ebStack([1195.6, 1769.2], 239.96, 6.7, '#8a3f33', 'brick', .55, .5),
      ebDrain(.01, 'back'), ebDrain(.99, 'back')],
    planting: [ebShrub(.3, 1.2, .8, 'right', '#3f5f2c', 2.6)],
  }],
]);

ebSurvey('Jackson Street', [1249.01, 1737.59], [
  // Cream-sided garage, gable end to the alley: an open lean-to bay at the
  // west end, its stained boards in shadow, and the main bay with its door
  // rolled up (2792, 2795).
  [397617689, [2792, 2795], {
    style: ebSiding('#dcd2bd', '#4f4d48', '#ece8dc'),
    add: [ebOverhead(.265, 3.0, 1.7, 'front', '#3b3029', { openDepth: 5.2, wallAt: [1244.46, 1711.95] }),
      ebOverhead(.765, 2.7, 1.8, 'front', '#2f2d2a', { openDepth: 5.5, wallAt: [1247.81, 1711.91] })], fit: { parts: sections(1.5582, 241.29, [1247.72, 1708.66, 3.3, 6.5, 2, 2.75, 'gable', 'd'], [1244.42, 1708.7, 3.5, 6.5, 2.05, 2.5, 'shed', 'd', { eaves: [2.05, 2.5] }]) },
  }],
]);

ebSurvey('Jackson Street', [1406.09, 1737.1], [
  // White lap-sided storey-and-a-half under a warm brown shingle gable to
  // Jackson: two sashes with dark shutters in the gable-end front; a porch
  // under the east eave with white posts and rails across the south half of
  // the east wall, the door and a sash behind it (2851, 2853).
  [519528617, [2851, 2853], {
    style: ebSiding('#eeeeea', '#8b5e45', '#f4f4f0'),
    fit: ebBase(.55, '#9c988f'),
    add: [ebPorch(.04, .6, 2.0, 'shed', 3, { face: 'right', roofRise: .3, colour: '#f4f4f0', postWidth: .16, roofColour: '#8b5e45',
        railing: true, railPattern: 'open', deckColour: '#8a8680', stepAt: .5, stepWidth: 1.2 }),
      ebSash(.34, .8, '#4a4d52', .9, 1.4), ebSash(.75, .8, '#4a4d52', .9, 1.4), ebVent(.5, 4.3, 'front', .5, .4),
      ebSash(.15, .8, null, .9, 1.4, 'right'), ebDoor(.38, '#efeee8', .5, 'right'), ebSash(.8, .8, null, .9, 1.4, 'right'),
      ...ebLights('left', [.3, .7], .75, .9, 1.35), ...ebLights('back', [.3, .7], .75, .9, 1.35),
      ebDrain(.01, 'right'), ebDrain(.99, 'right')],
    planting: [ebShrub(.7, 1.4, 1.0, 'front', '#4f6b33', 1.0)],
  }],
]);

// ---- Webster Street, from the 2751 position (May 2026).
ebSurvey('Webster Street', [984.89, 1638.98], [
  // Red ribbed-steel garage with white trim, its gable end to the south
  // (the scan's single part ran the ridge the other way) holding a wide
  // white overhead door; seen at 38-46 m past young maples (2751).
  [823001277, [2751], {
    style: ebSteel('#a8362e', '#b9c3c6', '#f2f2ee', .25),
    fit: { parts: sections(1.5764, 237.28, [980.81, 1596.99, 9.2, 7.8, 3.4, 4.5, 'gable', 'd']) },
    add: [ebOverhead(.29, 3.0, 2.7, 'front', '#efefeb'), ebOverhead(.7, 3.0, 2.7, 'front', '#efefeb')],
  }],
]);

// ---- Chicago Avenue at Montgomery, from the 2889 position (May 2026).
ebSurvey('Chicago Avenue', [1424.44, 1592.72], [
  // Almond steel carport building, regular style: walls and roof of the same
  // ribbed sheet, the Chicago Avenue end open full height (2889, 2884, 370).
  [936154917, [2889, 2884, 370], {
    style: ebSteel('#e6dfcb', '#ddd5bf', '#efeadb', .25),
    add: [ebOverhead(.5, 4.8, 2.1, 'front', '#3a3631', { openDepth: 6.0, wallAt: [1414.94, 1569.95] })],
  }],
]);

// ---- 3rd Street, Broadway, Montgomery: other outbuildings and houses (June/May 2026).
ebSurvey('3rd Street', [1293.0, 2136.68], [
  // White ribbed-steel shop with a wide white sectional door to the drive
  // (2978); mapped as a house.
  [1027892128, [2978], {
    kind: 'garage',
    style: ebSteel('#ecece8', '#d9dbd8', '#f4f4f0', .25),
    add: [ebOverhead(.5, 5.2, 2.8, 'front', '#efefeb')],
  }],
]);

ebSurvey('Broadway Street', [926.62, 1682.81], [
  // Taupe vinyl bungalow under a dark hip roof, in front of the storage
  // units: a gabled porch with white posts and rails over the door and a
  // sash, a shuttered sash to its left (2762).
  [859298706, [2762], {
    style: ebSiding('#a59d8e', '#4d5054', '#f2f2ee'),
    fit: { ...ebBase(.5, '#9c988f'), parts: sections(3.1342, 235.26, [967.14, 1694.91, 8.8, 10.6, 2.95, 4.6, 'gable', 'd'], [975.25, 1695.95, 6.6, 6.2, 2.85, 3.6, 'gable', 'd'], [960.7, 1695.76, 7.2, 3.1, 3, 3.75, 'gable', 'd']), roofOutline: [[978.42, 1692.53], [978.47, 1699.33], [959.07, 1699.47], [959.02, 1692.07], [961.62, 1692.05], [961.61, 1690.45], [972.51, 1690.37], [972.52, 1692.57]] },
    add: [ebPorch(.16, 1, 2.6, 'main', 3, { surveyedSupports: true, eave: 2.85, datum: 235.26, colour: '#f2f2ee', postWidth: .24, postColour: '#f2f2ee', roofColour: '#4d5054',
        railing: true, railPattern: 'open', deckColour: '#8d8a84', stepAt: .56, stepWidth: 1.2 }),
      ebSash(.085, .7, '#5b2c2a', .9, 1.35), ebSash(.3, .9, null, .9, 1.35), ebDoor(.47, '#efeee8', .5), ebSash(.72, .9, '#5b2c2a', .9, 1.35),
      { kind: 'gable-vent', face: 'front', u: .5, y: 3.8, w: .5, h: .4 },
      ...ebLights('left', [.2, .45, .7], .75, .9, 1.3), ...ebLights('right', [.2, .45, .7], .75, .9, 1.3),
      ebDrain(.01), ebDrain(.99)],
    outline: [[977.93, 1692.93], [977.97, 1698.83], [962.17, 1698.95], [962.11, 1690.95], [972.01, 1690.87], [972.03, 1692.97]],
  }],
]);

ebSurvey('Montgomery Street', [1311.21, 1588.21], [
  // Navy-blue sided shed with white trim behind a privacy fence: a lantern
  // and a narrow white light near the east end (2872).
  [420879724, [2872], {
    style: ebSiding('#3f5f97', '#7d8588', '#f2f2ee'),
    add: [ebLamp(.74), { ...ebSash(.93, .45, null, 1.0, 1.1), panes: [1, 2] }],
  }],
]);

export const dec20bEastPhotoIds = [...ebHomes.keys()];

// Open shelters mapped as closed buildings: the outline stays, the walls go
// and posts stand where the photos show them. Each fit checks its own camera.
const ebCovers = new Map([
  // White flat steel carport on thin white posts beside Polk Street (2713, 2714, 2564).
  [823004174, { street: 'Polk Street', camera: [978.54, 1338.1], views: [2713, 2714, 2564], roof: 'flat',
    roofColour: '#ecece7', trim: '#f2f2ee', postWidth: .08,
    posts: [[960.45, 1351.13], [954.33, 1351.31], [954.12, 1344.67], [960.24, 1344.48], [960.35, 1347.8], [954.22, 1347.99]] }],
  // Park picnic shelter: faded red metal gable roof on stained timber posts
  // and fascia over a concrete pad (2812, 2807).
  [943665681, { street: 'Linn Street', camera: [1375.0, 1876.42], views: [2812, 2807], roof: 'gable',
    roofColour: '#b4524b', trim: '#4a3628', postWidth: .2,
    posts: [1890.2, 1892.6, 1895.0].flatMap(z => [[1358.17, z], [1351.0, z]]) }],
  // Open carport, rust-brown metal gable roof on four square timber posts,
  // gable to the street (2890, 2886); mapped as a shed.
  [2221715565, { street: 'Chicago Avenue', camera: [1424.76, 1620.82], views: [2890, 2886], roof: 'gable',
    roofColour: '#7b4b3b', trim: '#7d6650', postWidth: .15,
    parts: [ebPart('gable', [1442.85, 1615.12], 6.08, 5.73, 1.612, 1.612, 2.3, 2.85, 237.07)],
    posts: [[1439.84, 1617.7], [1440.08, 1612.29], [1445.85, 1612.54], [1445.61, 1617.96]] }],
]);

function ebCover(b, { street, camera, views, roof, roofColour, trim, postWidth, posts, parts }) {
  if (!b.poly?.some(([x, z]) => Math.hypot(x - camera[0], z - camera[1]) < 39)) return b;
  return {
    ...b, kind: 'carport', door: null, closed: true, coverPosts: posts, coverPostWidth: postWidth, coverThickness: .08,
    style: { ...b.style, source: 'seen', form: 'carport', roof, roofMaterial: 'metal', roofColour, trim, metalPanelWidth: .3 },
    fit: { ...b.fit, ...(parts ? { parts } : {}), continuousCover: true, streetReference: { street, camera, views } },
  };
}

export const dec20bEastFittedIds = [...dec20bEastPhotoIds, ...ebCovers.keys()];

export const dec20bEastPass = {
  name: 'East-side homes, round two: Clay, Chicago, Broadway, 3rd, Commercial, St Louis',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const cover = ebCovers.get(b.id);
    if (cover) return ebCover(b, cover);
    const spec = ebHomes.get(b.id);
    if (!spec) return b;
    const fitted = ebApplyStreetFit(b, { amend: ebPlain, ...spec });
    // A few outlines are mapped with the wrong use (a small house kinded as a shed, say).
    return spec.kind && fitted !== b ? { ...fitted, kind: spec.kind } : fitted;
  },
};
