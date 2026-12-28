// Central homes south of z 1695: Clay, Jackson, Herriman, Ann, Vine, Wise and
// Gale Streets, fitted to Chillicothe Street References (December 20 pass).
// The first listed view of each building is the principal photo it was
// compared against in a render from the same pano. Measured outlines, roof
// parts and fronts are kept; fit.parts replaces the scan's roof only where the
// photos plainly show another form (same datum). u runs from the viewer's
// left while facing each wall (left wall: from the back corner, right wall:
// from the front corner).
import { frontage as csFrontage, applyStreetFit as csApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, porch as kitPorch, three } from './photo-kit.js';

const { white: csWhite, sash: csSash, door: csDoor, drain: csDrain, porch: csPorch,
  garage: csGarage, cladding: csCladding, bed: csBed, bush: csBush } = csFrontage;

const csSiding = (wallColour, roofColour, trim = csWhite) => ({ wall: 'siding', wallColour, roofColour, trim });
const csMetal = (wallColour, roofColour, trim = csWhite, metalPanelWidth = .42) =>
  ({ wall: 'siding', wallColour, roofColour, trim, roofMaterial: 'metal', metalPanelWidth });
const csBase = (height, colour = '#9c988f', material = 'concrete') => ({ foundation: { height, material, colour } });
const csLights = (face, us, w = .85, y = .9, h = 1.4, shutters = null) => us.map(u => csSash(u, w, shutters, y, h, face));
const csGableLight = (u, w, y, h, face = 'front') => ({ ...csSash(u, w, null, y, h, face), gable: true });
const csVent = (u, y, face = 'front', w = .45, h = .45, colour = csWhite) => ({ kind: 'gable-vent', face, u, y, w, h, colour, gable: true });
// Chimney at a measured world position; height is above the datum (ground level of the scan).
const csStack = (pos, datum, height, colour = '#8c4a3a', w = .6, d = .56) =>
  ({ kind: 'chimney', pos, datum, height, w, d, material: 'brick', colour, capColour: '#8f8b84' });
const csDormer = (pos, w, style = 'hip', face = 'front', options = {}) =>
  ({ kind: 'dormer', face, pos, style, w, wallHeight: 1.1, windowPanes: [2, 1], ...options });
// Board or steel doors stay unglazed.
const csPlain = f => (f.plain ? { glazedPanel: null } : null);
// An X-braced board door: a plain door with two diagonal battens.
const csBoardDoor = (u, w, h, colour, face = 'front', faceLength = 10) => {
  const half = w / 2 / faceLength;
  return [{ kind: 'door', u, face, colour, w, h, plain: true },
    { kind: 'wall-trim', face, from: [u - half * .85, .1], to: [u + half * .85, h - .1], w: .1, colour },
    { kind: 'wall-trim', face, from: [u + half * .85, .1], to: [u - half * .85, h - .1], w: .1, colour }];
};
const csPave = (path, width, material = 'concrete') => ({ path, widths: path.map(() => width), material });
const csWalk = (path, width = 1.0) => csPave(path, width);
// A roof section from world bounds on the north-south grid; w runs along z, d along x.
// run 'ns' puts the ridge along z (a street gable on Clay and Jackson), 'ew' along x.
function csBox([x0, z0], [x1, z1], datum, eave, ridge, type = 'gable', run = 'ns', extra = {}) {
  return { n: 1, c: [+((x0 + x1) / 2).toFixed(2), +((z0 + z1) / 2).toFixed(2)], angle: 0, w: +Math.abs(z1 - z0).toFixed(2),
    d: +Math.abs(x1 - x0).toFixed(2), datum, eave, ridge, type, ridgeDir: run === 'ns' ? 0 : +(Math.PI / 2).toFixed(4), ...extra };
}

// A Dutch-colonial gambrel to the street; gambrelBreak is [run, knee] as fractions.
const csGambrel = (x0, z0, x1, z1, datum, eave, ridge, gambrelBreak = [.22, .7]) =>
  ({ ...csBox([x0, z0], [x1, z1], datum, eave, ridge, 'gambrel'), gambrelBreak });

const csHomes = new Map();
function csSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (csHomes.has(id)) throw new Error('central-south: ' + id + ' listed twice');
    csHomes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// ---- Clay Street, north side between Martin and Woodward (front to the south).
// The sidewalk runs about 5 m north of the Clay centreline (z 1840 at Martin, 1838.2 at Woodward).
csSurvey('Clay Street', [660.1, 1839.4], [
  // Off-white lap-sided bungalow under a grey side-gable roof that sweeps
  // down over a full-width porch on red-brick piers with square white posts
  // and a dark rail; a shed dormer in the front slope, brick chimney behind
  // (3197, 3193, 3200).
  [676129037, [3197, 3193, 3200], {
    style: csSiding('#e4dfcf', '#77756f'),
    fit: { ...csBase(.7, '#9b968b'),
      parts: [csBox([640.4, 1809.36], [649.15, 1826.95], 232.48, 3.3, 6.6, 'gable', 'ew', { continuous: true })] },
    add: [csPorch(.02, .98, 2.2, 'shed', 4, { postWidth: .2, roofRise: .25, colour: csWhite, railing: [0, .52], deckColour: '#8d8a83',
        balusterColour: '#4d4038', postBase: { colour: '#8d4a3a', material: 'brick', width: .5, height: .9, toGrade: true }, stepAt: .62 }),
      csSash(.22, .95, null, .85, 1.45), csDoor(.46, '#f0eee8', .5), csSash(.8, .95, null, .85, 1.45),
      csDormer([644.8, 1823.3], 3.0, 'shed', 'front', { windowPanes: [2, 1] }),
      csStack([646.6, 1817.0], 232.48, 6.9), csDrain(.01), csDrain(.99),
      ...csLights('left', [.3, .6]), ...csLights('right', [.35, .7])],
    driveway: csPave([[652.0, 1810.0], [652.0, 1825.0], [652.0, 1834.8]], 3.0, 'gravel'),
    entryWalk: csWalk([[645.6, 1829.4], [645.6, 1832.0], [645.6, 1834.8]]),
  }],
  // Slate-blue vinyl house on a tall foundation: hip roof behind a front
  // gable over the porch, white bracketed posts, white balusters and lattice,
  // centre steps with white rails and red-brick corner piers; brick chimney on
  // the west slope (3193, 3197).
  [158185872, [3193, 3197, 3195], {
    style: csSiding('#7f91a1', '#a3a39e'),
    fit: csBase(1.0, '#8f4c3c', 'brick'),
    add: [csPorch(.02, .72, 2.3, 'gable', 3, { postWidth: .15, roofRise: 1.5, gableSiding: true, colour: csWhite, braces: true,
        railing: true, skirt: 'lattice', skirtColour: csWhite, deckColour: '#8f8a80', stepAt: .5, stepRails: true, stepRailColour: csWhite }),
      csSash(.16, .9, null, .8, 1.4), csDoor(.4, '#eeeeea', .5), csSash(.6, .95, null, .8, 1.4), csSash(.86, .8, null, .9, 1.3),
      csStack([654.9, 1817.0], 233.118, 7.6), csDrain(.01), csDrain(.99),
      ...csLights('left', [.35, .65, .85]), ...csLights('right', [.3, .55, .8])],
    entryWalk: csWalk([[657.8, 1829.0], [657.8, 1832.0], [657.8, 1834.8]]),
  }],
]);

csSurvey('Clay Street', [670.1, 1842.6], [
  // Corner house at Martin: weathered white lap siding under a broad grey
  // street gable with a small vent; a deep porch across the front with white
  // posts on white brick piers capped in red, white balusters and red steps
  // right of centre (3190, 3193).
  [248725479, [3190, 3193], {
    style: csSiding('#e7e4db', '#6d6c68', '#f2f1ec'),
    // The porch is inset under the street gable: the walls stand 2.6 m behind
    // the measured front and the porch gable carries the roof out to it.
    fit: { ...csBase(.75, '#d9d6cf', 'brick'), outlineWalls: false,
      parts: [csBox([669.64, 1813.2], [680.73, 1825.2], 233.335, 3.4, 6.6, 'gable'),
        csBox([667.5, 1813.2], [669.64, 1821.7], 233.335, 3.0, 3.9, 'gable', 'ew')] },
    add: [csPorch(.162, 1, 2.6, 'gable', 4, { postWidth: .2, roofRise: 3.2, gableSiding: true, vent: .5, colour: csWhite,
        railing: [0, .62], deckColour: '#8f8a80', stepAt: .7, stepMaterial: 'brick', concreteColour: '#9c4436',
        postBase: { colour: '#e3e0d8', material: 'brick', width: .55, height: .95, toGrade: true } }),
      csSash(.35, 1.4, null, .75, 1.5), csDoor(.58, '#e9e6dc', .5), csSash(.88, .9, null, .8, 1.45),
      csDrain(.162), csDrain(.99),
      csSash(.3, .8, null, .6, 1.1, 'left'), csSash(.78, .85, null, .8, 1.4, 'left'), ...csLights('right', [.3, .6])],
    entryWalk: csWalk([[677.6, 1831.0], [677.6, 1833.0], [677.6, 1835.0]]),
  }],
]);

csSurvey('Clay Street', [705.8, 1840.0], [
  // Light slate vinyl bungalow: a street gable wrapped in white house-wrap
  // with a paired sash, a gabled porch on white posts over ledgestone piers,
  // a brown door, white balusters on the west half and steps with stone
  // planters east of centre; a gable dormer on the east slope (3187, 3184, 3190).
  [438705526, [3187, 3184, 3190], {
    style: { ...csSiding('#9a9385', '#55585b'), wall2: { where: 'gables', material: 'siding', colour: '#ecebe6' } },
    fit: { ...csBase(.7, '#9c9285', 'stone'), outlineWalls: false,
      parts: [csBox([687.07, 1811.87], [695.55, 1825.8], 233.57, 3.39, 6.5, 'gable')] },
    add: [csPorch(0, 1, 2.4, 'gable', 4, { postWidth: .2, roofRise: 1.3, gableSiding: true, colour: csWhite, railing: [0, .55],
        deckColour: '#8f8a80', stepAt: .83, postBase: { colour: '#9a8f7e', material: 'stone', width: .5, height: .9, toGrade: true } }),
      csGableLight(.5, 1.3, 3.9, 1.1),
      csSash(.17, .85, null, .85, 1.4), csDoor(.46, '#6e3b2b', .5), csSash(.66, .85, null, .85, 1.4),
      csDormer([695.0, 1819.5], 1.6, 'gable', 'right', { windowPanes: [1, 1] }),
      csDrain(.01), csDrain(.99), ...csLights('right', [.3, .48], .8), csSash(.65, .6, null, 1.2, .8, 'right'),
      ...csLights('left', [.35, .65])],
    planting: [csBush(.88, .7, .6, '#4f6b33', .6)],
    entryWalk: csWalk([[693.9, 1830.2], [693.9, 1832.5], [693.9, 1834.8]]),
  }],
  // Cream vinyl cottage: a street gable over the west half with one sash and
  // a square vent, the east half under the hip with the white storm door
  // and a pair of sashes; tall grey foundation, concrete steps with a black
  // rail and a gravel drive on the east side (3186, 3185).
  [1071439756, [3186, 3185], {
    style: csSiding('#e9e6dc', '#707170'),
    fit: { ...csBase(.75, '#a6a39b'),
      parts: [csBox([700.6, 1812.4], [710.3, 1825.85], 233.394, 3.4, 6.0, 'hip'),
        csBox([700.6, 1816.0], [705.9, 1825.9], 233.394, 3.4, 6.0, 'gable')] },
    add: [csSash(.27, .95, null, .7, 1.45), csVent(.27, 4.6, 'front', .3, .3), csDoor(.6, '#f1f0ea', .5),
      { ...csSash(.8, 1.35, null, .8, 1.1), panes: [2, 1] },
      csPorch(.53, .67, 1.2, 'none', 0, { railing: [0, .1], railPattern: 'open', colour: '#2b2826', concreteColour: '#a19e96' }),
      csDrain(.01), csDrain(.99), ...csLights('left', [.4, .75]), ...csLights('right', [.3, .7])],
    planting: [csBush(.75, 1.6, .7, '#4d6a2f', .6)],
    driveway: csPave([[712.0, 1808.0], [712.0, 1825.0], [712.0, 1834.8]], 2.6, 'gravel'),
    entryWalk: csWalk([[706.5, 1828.0], [706.5, 1831.5], [706.5, 1834.8]]),
  }],
]);

csSurvey('Clay Street', [736.3, 1839.3], [
  // Mobile home under a low white metal roof: white and red-brown siding,
  // dark sashes; a metal-roofed front porch on white posts with a red-brown
  // fascia, wood picket rail and steps (3186, 3179).
  [150206933, [3186, 3179, 3185], {
    style: { ...csMetal('#e8e6df', '#cfd2d0', '#e8e6df', .3) },
    fit: csBase(.55, '#d8d6cf', 'block'),
    add: [csCladding(.42, 1, 'siding', '#8a4b3a', 2.4, .9),
      { ...csSash(.15, 1.1, null, .9, 1.0), frame: '#3a3634' }, { ...csSash(.62, 1.2, null, .95, .95), frame: '#3a3634' },
      { ...csSash(.86, 1.2, null, .95, .95), frame: '#3a3634' }, csDoor(.48, '#8a4b3a', .5),
      csPorch(.3, .78, 2.4, 'flat', 3, { postWidth: .12, colour: '#efeee9', railing: [0, .7], railPattern: 'open',
        roofColour: '#d4d6d3', deckColour: '#8a7a68', concreteColour: '#a19e96' })],
    driveway: csPave([[728.4, 1812.0], [728.4, 1826.0], [728.4, 1834.7]], 3.0),
  }],
  // White lap-sided bungalow under a charcoal hip roof with a hipped front
  // dormer of three sashes; a shed-roofed porch across the front on four
  // brown posts with a brown rail, centre steps, a sash either side of the
  // wreathed storm door (3179, 3176).
  [106251454, [3179, 3176, 3180], {
    style: csSiding('#eeeeea', '#4f5153'),
    fit: { ...csBase(.55, '#a19e96'), parts: [csBox([729.54, 1809.06], [739.18, 1824.39], 233.068, 3.75, 6.3, 'hip')] },
    add: [csPorch(.12, .88, 2.2, 'shed', 4, { postWidth: .13, roofRise: .7, eaveDrop: .75, colour: '#6b5646', railing: true, deckColour: '#6b5646',
        balusterColour: '#6b5646', stepAt: .5, stepRailColour: '#6b5646' }),
      csSash(.28, .95, null, .85, 1.4), csDoor(.51, '#eeeeea', .5), csSash(.72, .95, null, .85, 1.4),
      csDormer([734.4, 1821.4], 3.0, 'hip', 'front', { wallHeight: .85, windowPanes: [3, 1] }), csDrain(.01), csDrain(.99),
      ...csLights('left', [.4, .7]), ...csLights('right', [.35, .7])],
    driveway: csPave([[741.0, 1806.0], [741.0, 1825.0], [741.0, 1834.6]], 3.0, 'gravel'),
    entryWalk: csWalk([[734.4, 1826.6], [734.4, 1830.5], [734.4, 1834.6]]),
  }],
  // White lap-sided cottage under a cream metal roof: a street gable over the
  // entry and the east room's triple window, a low west wing with an
  // X-braced board door and a side sash; a wood stoop with steps on a red
  // brick base (3176, 3172).
  [311626602, [3176, 3172], {
    style: csMetal('#eeeeea', '#d9d1bd', csWhite, .45),
    fit: { ...csBase(.4, '#8c4a3a', 'brick'),
      parts: [csBox([747.02, 1815.95], [752.3, 1825.2], 233.249, 2.9, 5.4, 'gable'),
        csBox([752.3, 1815.95], [756.66, 1825.2], 233.249, 2.8, 4.6, 'gable'),
        csBox([743.55, 1815.98], [747.02, 1822.29], 233.249, 2.6, 3.7, 'gable', 'ew')] },
    add: [...csBoardDoor(.13, 1.45, 2.0, '#f2f1ec', 'front', 13.1),
      csSash(.34, .75, null, .9, 1.25), csDoor(.46, '#f2f1ec', .5),
      csPorch(.3, .42, 1.2, 'none', 0, { railing: [0, 1], colour: '#7b5040', deckColour: '#7b5040', skirt: 'lattice', skirtColour: '#6b4636' }),
      { kind: 'window', u: .83, w: 1.7, y: .8, h: 1.25, face: 'front', style: 'picture-group' },
      csVent(.83, 3.7, 'front', .35, .3), csDrain(.29), csDrain(.62),
      csSash(.5, .55, null, .95, 1.2, 'left'), ...csLights('right', [.25, .6, .8], .75)],
    // Photo 3176. Keep the cottage approach unless the neighbouring tracks are resolved.
    driveway: {
      ...csPave([[742.0, 1813.0], [742.0, 1826.0], [742.0, 1834.6]], 3.0, 'gravel'),
      overlapsDrive: 106251454,
    },
    entryWalk: csWalk([[749.4, 1826.6], [749.4, 1830.5], [749.4, 1834.6]]),
  }],
]);

csSurvey('Clay Street', [767.0, 1838.7], [
  // White story-and-a-half under a grey side gable whose broad west gable
  // flares at the eaves; a two-storey front bay with a triple sash and a
  // green fish-scale gable, a tan shed dormer beside it, and a porch on
  // rock-faced block piers with white posts and railed steps (3176, 3172, 3175).
  [365728566, [3176, 3172, 3175], {
    style: csSiding('#eeeeea', '#7a7772'),
    fit: csBase(.6, '#a0978a', 'block'),
    add: [csPorch(0, .78, 2.2, 'shed', 3, { postWidth: .2, roofRise: .3, colour: csWhite, railing: [0, .35], deckColour: '#8f8a80',
        postBase: { colour: '#a39a8b', material: 'block', width: .5, height: .95, toGrade: true }, stepAt: .5,
        stepRails: true, stepRailColour: csWhite }),
      csDoor(.22, '#efeee8', .5), csSash(.62, .9, null, .85, 1.45),
      csDormer([768.6, 1826.0], 2.6, 'gable', 'front', { wallHeight: 1.7, windowPanes: [3, 1], colour: '#6f7f78' }),
      csDormer([764.6, 1825.6], 1.5, 'shed', 'front', { colour: '#d5c8a9', windowPanes: [1, 1] }),
      csGableLight(.42, 1.5, 3.4, 1.2, 'left'), ...csLights('left', [.62, .8]), csDrain(.01), csDrain(.99),
      ...csLights('right', [.4, .7])],
    driveway: csPave([[773.6, 1811.0], [773.6, 1826.0], [773.6, 1834.4]], 2.8, 'gravel'),
    entryWalk: csWalk([[766.9, 1830.0], [766.9, 1832.2], [766.9, 1834.4]]),
  }],
  // White lap-sided bungalow on a rock-faced block basement under a grey hip
  // roof with a hipped front dormer and a brick chimney behind; a porch with
  // a red-trimmed roof on round white columns over block piers, white rails,
  // red-framed lattice and steps at the east end (3175, 3166).
  [685502004, [3175, 3166], {
    style: csSiding('#efefeb', '#6f7274'),
    fit: { ...csBase(1.0, '#8f8370', 'block'),
      parts: [csBox([780.28, 1811.37], [789.47, 1826.72], 234.312, 4.2, 7.3, 'hip'),
        csBox([780.16, 1807.3], [785.68, 1811.38], 234.312, 3.6, 4.6, 'hip')] },
    add: [csPorch(.05, 1, 2.3, 'shed', 3, { postWidth: .24, postShape: 'round', roofRise: 0.37, colour: csWhite, roofColour: '#6f7274',
        railing: [0, .78], deckColour: '#8f8a80', skirt: 'lattice', skirtColour: csWhite, stepAt: .9, stepRails: true,
        stepRailColour: csWhite, postBase: { colour: '#8f8370', material: 'block', width: .5, height: .95, toGrade: true }, eave: 2.45, datum: 235.31 }),
      csSash(.25, .9, null, .85, 1.45), csDoor(.52, '#f0eee8', .5), csSash(.72, .9, null, .85, 1.45),
      csDormer([784.8, 1824.0], 2.0, 'hip', 'front', { windowPanes: [2, 1] }),
      csStack([782.0, 1812.0], 234.312, 8.3), csDrain(.01), csDrain(.99),
      ...csLights('left', [.24, .46, .82]), ...csLights('right', [.3, .55])],
    driveway: csPave([[791.0, 1808.0], [791.0, 1826.0], [791.0, 1834.0]], 3.2, 'gravel'),
    entryWalk: csWalk([[788.4, 1830.0], [788.4, 1832.2], [788.4, 1834.0]]),
  }],
]);

csSurvey('Clay Street', [797.5, 1838.5], [
  // White lap-sided bungalow under a grey hip roof with a louvred hipped
  // front dormer and brick chimney; the roof runs down over a full porch on
  // white rock-faced block piers with a dark wood rail, lattice skirt and
  // centre wood steps (3168, 3164).
  [639984908, [3168, 3164, 3175], {
    style: csSiding('#eeeeea', '#6c6e70'),
    fit: { ...csBase(.9, '#a8a196', 'block'),
      parts: [csBox([797.3, 1809.65], [807.4, 1826.35], 234.509, 4.1, 7.4, 'hip')] },
    add: [csPorch(.04, .96, 2.3, 'shed', 4, { postWidth: .14, roofRise: .5, eaveDrop: .35, colour: csWhite, railing: true,
        postBase: { colour: '#e6e3dc', material: 'block', width: .45, height: 1.0, toGrade: true },
        balusterColour: '#6a5341', deckColour: '#6a5341', skirt: 'lattice', skirtColour: csWhite, stepAt: .5,
        stepRailColour: '#6a5341' }),
      csSash(.26, 1.2, null, .85, 1.35), csDoor(.48, '#6a3a2e', .5), csSash(.67, 1.0, null, .85, 1.35),
      csDormer([802.3, 1823.2], 2.6, 'hip', 'front', { wallHeight: .8, windowPanes: [1, 1], vent: true }),
      csStack([800.3, 1814.0], 234.509, 8.2), csDrain(.01), csDrain(.99),
      ...csLights('left', [.35, .7]), ...csLights('right', [.35, .7])],
    driveway: csPave([[809.5, 1810.0], [809.5, 1826.0], [809.5, 1833.9]], 3.0),
    entryWalk: csWalk([[802.3, 1829.0], [802.3, 1831.5], [802.3, 1833.9]]),
  }],
  // White lap-sided cottage under a weathered grey street gable with a sash
  // in the gable and a chimney behind; a shed-roofed porch across the front
  // on slim dark posts with a black rail and steps at the east end (3164, 3168).
  [727301480, [3164, 3168], {
    style: csSiding('#ecebe6', '#7d7f7c'),
    fit: csBase(.7, '#a19e96'),
    add: [csPorch(.235, .96, 2.0, 'shed', 3, { postWidth: .12, roofRise: .35, colour: '#2f2d2c', railing: [0, .78], railPattern: 'open',
        deckColour: '#8d8a83', stepAt: .88, stepRailColour: '#2f2d2c' }),
      csSash(.33, .9, null, .85, 1.4), csDoor(.56, '#efeee8', .5), csSash(.82, .9, null, .85, 1.4),
      csGableLight(.6, .7, 3.7, 1.0), csStack([817.9, 1811.0], 234.662, 7.9), csDrain(.235), csDrain(.96),
      ...csLights('left', [.75]), ...csLights('right', [.4, .7])],
    entryWalk: csWalk([[820.5, 1827.0], [820.5, 1830.5], [820.5, 1833.8]]),
  }],
]);

// ---- Jackson Street, north side between Easton and Jefferson (front to the south).
// The sidewalk runs about 5.2 m north of the Jackson centreline (z 1741.5).
csSurvey('Jackson Street', [656.2, 1738.4], [
  // White two-storey street-gable house: a full-width hipped porch on square
  // white columns with a white rail and lattice skirt, the door at the east
  // end; a paired sash with black shutters upstairs and a small sash in the
  // gable (4215, 4212, 4214).
  [983562823, [4215, 4212, 4214], {
    style: csSiding('#eeeeea', '#6f6a63'),
    fit: { ...csBase(.6, '#a6a39b'),
      parts: [csBox([648.95, 1705.9], [659.1, 1722.03], 235.385, 5.7, 8.4, 'gable', 'ns', { continuous: true })] },
    add: [csPorch(.14, 1, 2.4, 'shed', 4, { hipped: true, postWidth: .22, roofRise: .5, colour: csWhite, railing: [0, .78],
        skirt: 'lattice', skirtColour: csWhite, deckColour: '#9a968e', stepAt: .88 }),
      csSash(.38, 1.5, null, .8, 1.5), csDoor(.8, '#efeee8', .5),
      { ...csSash(.56, 1.4, '#2b2b2d', 3.6, 1.3), panes: [2, 2] }, csGableLight(.56, .55, 6.1, .75),
      csDrain(.14), csDrain(.99), ...csLights('right', [.3, .6], .8, 3.6, 1.25), ...csLights('left', [.4, .75])],
    planting: [csBush(.3, 1.6, .6, '#4d6a2f', .5)],
    entryWalk: csWalk([[657.4, 1724.6], [657.4, 1730.0], [657.4, 1736.3]]),
  }],
  // Cream craftsman bungalow: a low street gable with knee braces over the
  // porch, tapered dark-brick piers, a white rail west of the door and
  // steps right of centre; the main hip roof rises behind (4214, 4215).
  [630971253, [4214, 4215], {
    style: csSiding('#e6dfc9', '#7e7a72'),
    fit: { ...csBase(.9, '#7a4a3c', 'brick'), outlineWalls: false,
      parts: [csBox([664.35, 1706.25], [674.8, 1721.5], 235.718, 4.2, 7.6, 'hip')] },
    add: [csPorch(0, 1, 2.45, 'gable', 4, { postWidth: .26, roofRise: 1.9, gableSiding: true, braces: true,
        colour: '#ece6d2', railing: [0, .45], deckColour: '#8f8a80', stepAt: .62,
        postBase: { colour: '#6e4234', material: 'brick', width: .62, height: 1.2, toGrade: true } }),
      csSash(.22, 1.2, null, .8, 1.45), csDoor(.45, '#7b5a40', .6), csSash(.78, 1.0, null, .8, 1.45),
      csDrain(.01), csDrain(.99), ...csLights('left', [.3, .6]), ...csLights('right', [.3, .6])],
    entryWalk: csWalk([[671.0, 1724.5], [671.0, 1730.0], [671.0, 1736.3]]),
  }],
]);

csSurvey('Jackson Street', [687.2, 1738.4], [
  // Slate-blue craftsman bungalow: a low street gable with knee braces over
  // the porch, red-brick piers and a white rail, the red door left of
  // centre and steps before it; the hip roof behind with a brick chimney on
  // the west slope (4221, 4218, 4230).
  [846259200, [4221, 4218, 4230], {
    style: csSiding('#8798a2', '#8c8e8c'),
    fit: { ...csBase(1.0, '#8a4a3a', 'brick'), outlineWalls: false,
      parts: [csBox([678.9, 1706.2], [689.25, 1721.4], 235.83, 4.3, 7.6, 'hip')] },
    add: [csPorch(0, 1, 2.4, 'gable', 3, { postWidth: .24, roofRise: 1.9, gableSiding: true, braces: true,
        colour: csWhite, railing: [.58, 1], deckColour: '#8f8a80', stepAt: .42,
        postBase: { colour: '#8a4a3a', material: 'brick', width: .6, height: 1.1, toGrade: true } }),
      { ...csSash(.2, 1.1, null, .8, 1.45), panes: [2, 1] }, csDoor(.45, '#9c2f2a', .6), csSash(.75, 1.1, null, .8, 1.45),
      csStack([679.4, 1713.0], 235.83, 8.3), csDrain(.01), csDrain(.99),
      ...csLights('left', [.35, .6]), ...csLights('right', [.3, .6])],
    planting: [csBed(.2, 2.0, .8, 3, '#c2455a'), csBush(.08, .9, 1.4, '#3f5a2c', .6), csBush(.62, 1.2, 1.0, '#4a6a31', 3.2)],
    entryWalk: csWalk([[683.7, 1726.2], [683.7, 1731.0], [683.7, 1736.3]]),
    driveway: csPave([[691.5, 1700.0], [691.5, 1720.0], [691.5, 1736.3]], 3.0, 'gravel'),
  }],
]);

csSurvey('Jackson Street', [718.3, 1738.8], [
  // White cottage under a steep charcoal side gable: an open corner porch
  // under a front gable on thick tapered columns at the west end, a steep
  // wall gable over the paired sash in the middle, and a gabled entry on
  // tapered columns with steps at the east end, so three steep front gables
  // in a row; two sashes down the east wall (4230, 4227, 4232). December 21:
  // 4229 shows the entry gable at the east end (it was drawn in the middle),
  // the middle gable as a full wall gable rather than a dormer, the main roof
  // steeper and every porch column tapered.
  [671422655, [4230, 4227, 4232, 4229], {
    style: csSiding('#efefeb', '#3d3f42'),
    fit: { ...csBase(.5, '#a6a39b'),
      parts: [csBox([696.75, 1708.3], [709.6, 1721.49], 235.847, 3.3, 8.2, 'gable', 'ew', { continuous: true }),
        csBox([702.65, 1717.0], [705.43, 1721.49], 235.847, 3.3, 6.0, 'gable', 'ns')] },
    add: [csPorch(.01, .21, 1.6, 'gable', 2, { postWidth: .4, postTrim: false, postShape: 'tapered', roofRise: 1.6, gableSiding: true,
        colour: csWhite, deckColour: '#9a968e', stepAt: .5 }),
      csPorch(.72, .98, 1.8, 'gable', 2, { postWidth: .46, postTrim: false, postShape: 'tapered', roofRise: 1.9, gableSiding: true,
        colour: csWhite, deckColour: '#9a968e', stepAt: .3 }),
      csSash(.11, .85, null, .85, 1.35), csSash(.4, .85, null, .85, 1.35), { ...csSash(.585, 1.5, null, .85, 1.35), panes: [2, 1] },
      csDoor(.77, '#efefeb', .5), csSash(.86, .85, null, .85, 1.35),
      csDrain(.01), csDrain(.99), ...csLights('right', [.35, .65]), ...csLights('left', [.4, .7])],
    planting: [csBush(.3, 1.0, .9, '#4a6a31', .6)],
    entryWalk: csWalk([[706.9, 1723.4], [706.9, 1730.0], [706.9, 1736.3]]),
    driveway: csPave([[711.8, 1705.0], [711.8, 1722.0], [711.8, 1736.3]], 3.0),
  }],
  // White foursquare under a grey hip roof with a hipped dormer of two
  // sashes; dark green-shuttered sashes upstairs, a full hipped porch with white
  // posts, white balusters, a board skirt and wood steps at the east end
  // (4232, 4228, 4239).
  [299046057, [4232, 4228, 4239], {
    style: csSiding('#eeeeea', '#6e6c68'),
    fit: { ...csBase(.8, '#8a6f55', 'wood'),
      parts: [csBox([714.4, 1709.53], [723.6, 1723.93], 235.754, 6.2, 8.6, 'hip')] },
    add: [csPorch(0, 1, 2.4, 'shed', 4, { hipped: true, postWidth: .16, roofRise: .55, colour: csWhite, railing: [0, .8],
        deckColour: '#8a6f55', skirtColour: '#8a6f55', stepAt: .9, stepRailColour: csWhite }),
      csSash(.25, 1.3, null, .8, 1.5), csDoor(.72, '#e9e9e5', .5),
      csSash(.3, .9, '#34443f', 3.6, 1.4), csSash(.7, .9, '#34443f', 3.6, 1.4),
      csDormer([719.0, 1721.0], 2.2, 'hip', 'front', { wallHeight: .9, windowPanes: [2, 1] }),
      csDrain(.01), csDrain(.99), ...csLights('left', [.3, .65], .8, 3.6, 1.3), ...csLights('left', [.4, .75]),
      ...csLights('right', [.3, .7], .8, 3.6, 1.3), ...csLights('right', [.35, .7])],
    entryWalk: csWalk([[722.6, 1726.5], [722.6, 1731.0], [722.6, 1736.3]]),
  }],
]);

csSurvey('Jackson Street', [739.4, 1738.9], [
  // White foursquare under a silver standing-seam hip roof with a hipped
  // dormer; a metal-roofed porch on white posts with a stained wood rail and
  // wood steps at the west end before the door, a wide sash to the east and
  // one sash upstairs (4239, 4238, 4242).
  [995182755, [4239, 4238, 4242], {
    style: csMetal('#efefeb', '#c3c7c8', csWhite, .45),
    fit: csBase(.7, '#a6a39b'),
    add: [csPorch(.04, .94, 2.3, 'shed', 3, { hipped: true, postWidth: .16, roofRise: .5, colour: '#9a6a44', postColour: csWhite,
        railing: [.3, 1], balusterColour: '#9a6a44', roofColour: '#c3c7c8', deckColour: '#9a6a44', skirtColour: '#9a6a44', stepAt: .22, stepRailColour: '#9a6a44' }),
      csDoor(.2, '#efefeb', .5), { ...csSash(.62, 1.3, null, .8, 1.45), panes: [2, 1] },
      csSash(.62, .85, null, 3.5, 1.35),
      csDormer([737.6, 1721.2], 2.4, 'hip', 'front', { wallHeight: .9, windowPanes: [2, 1], roofColour: '#c3c7c8' }),
      csDrain(.01), csDrain(.99), ...csLights('left', [.3, .65], .8, 3.5, 1.3), ...csLights('left', [.4, .75]),
      ...csLights('right', [.3, .7], .8, 3.5, 1.3), ...csLights('right', [.35, .7])],
    driveway: csPave([[745.5, 1705.0], [745.5, 1722.0], [745.5, 1736.3]], 3.4, 'gravel'),
    entryWalk: csWalk([[734.8, 1726.2], [734.8, 1731.0], [734.8, 1736.3]]),
  }],
]);

// ---- Jackson Street, south side between Easton and Woodward (front to the north;
// u = 0 at the east corner). The sidewalk runs about 5.2 m south of the centreline.
csSurvey('Jackson Street', [718.3, 1738.8], [
  // White vinyl Dutch colonial with its gambrel to the street: two sashes
  // and a vent upstairs, a hipped porch on square white posts with a stained
  // deck rail and lattice, a wide sash and the door, steps at the west end
  // (4233, 4241, 4240).
  [507040526, [4233, 4241, 4240], {
    style: csSiding('#eeeeea', '#4f5052'),
    fit: { ...csBase(.6, '#a6a39b', 'block'), parts: [csGambrel(714.95, 1757.11, 724.07, 1770.79, 235.104, 3.8, 8.7),
      csBox([720.6, 1758.9], [724.07, 1761.5], 235.104, 3.8, 5.9, 'gable', 'ew')] },
    add: [csPorch(0, 1, 2.3, 'shed', 3, { hipped: true, postWidth: .18, roofRise: .45, colour: csWhite, railing: [0, .7],
        balusterColour: '#7b5a44', deckColour: '#7b5a44', skirt: 'lattice', skirtColour: csWhite, stepAt: .8, stepRailColour: '#7b5a44' }),
      { ...csSash(.33, 1.4, null, .8, 1.4), panes: [2, 1] }, csDoor(.66, '#efeee8', .5),
      csGableLight(.42, .8, 3.3, 1.2), csGableLight(.64, .8, 3.3, 1.2), csVent(.53, 6.3, 'front', .5, .4),
      csGableLight(.78, .7, 3.25, 1.0, 'left'),
      csStack([719.5, 1766.0], 235.104, 9.6), csDrain(.01), csDrain(.99)],
    entryWalk: csWalk([[717.2, 1754.6], [717.2, 1750.0], [717.2, 1746.7]]),
  }],
  // Dutch colonial in dark-stained cedar shingles under a charcoal gambrel
  // to the street with a half-round vent and a paired sash, a two-sash
  // dormer on the east slope and a chimney behind it; a dark shed-roofed
  // porch on brown posts over a brick base, steps at the west end (4231, 4233, 4222).
  [982705588, [4231, 4233, 4222], {
    style: { ...csSiding('#545050', '#424446', '#e9e5da'), wall: 'wood' },
    fit: { ...csBase(.7, '#6d3f33', 'brick'), parts: [csGambrel(699.65, 1758.45, 708.71, 1771.01, 235.06, 3.8, 8.9)] },
    add: [csPorch(0, 1, 2.3, 'shed', 4, { postWidth: .22, roofRise: .4, colour: '#4a392f', railing: [0, .8], deckColour: '#5a4a3e',
        roofColour: '#424446', skirtColour: '#6d3f33', stepAt: .9, stepRailColour: '#2f2a27' }),
      csSash(.2, .9, null, .8, 1.4), csDoor(.48, '#3f3029', .5), csSash(.7, .9, null, .8, 1.4),
      csGableLight(.42, .8, 3.3, 1.25), csGableLight(.6, .8, 3.3, 1.25), csVent(.51, 6.5, 'front', .6, .35),
      csStack([707.0, 1767.5], 235.06, 9.8), csDrain(.01), csDrain(.99)],
    entryWalk: csWalk([[700.6, 1756.0], [700.6, 1751.0], [700.6, 1746.7]]),
    driveway: csPave([[697.5, 1746.7], [697.5, 1758.0], [697.5, 1770.0]], 3.0, 'gravel'),
  }],
]);

csSurvey('Jackson Street', [739.4, 1738.9], [
  // White vinyl Dutch colonial with its gambrel to the street: two sashes
  // and a vent upstairs; a hipped porch across the front on square white
  // posts with white balusters and lattice, the door with a sash beside it,
  // a red-framed pair to the west and wood steps near the east end (4240, 4241).
  [580557655, [4240, 4241], {
    style: csSiding('#efefeb', '#4c4d50'),
    fit: { ...csBase(.6, '#a6a39b', 'block'), parts: [csGambrel(732.52, 1756.97, 740.9, 1774.54, 235.027, 3.4, 8.4)] },
    add: [csPorch(0, 1, 2.2, 'shed', 3, { hipped: true, postWidth: .16, roofRise: .45, colour: csWhite, railing: [.3, 1],
        skirt: 'lattice', skirtColour: csWhite, deckColour: '#8f8a80', stepAt: .2, stepRailColour: csWhite }),
      csDoor(.29, '#f0eee8', .6), { ...csSash(.66, 1.2, null, .8, 1.35), panes: [2, 1], frame: '#7a2a2a' },
      csGableLight(.37, .75, 3.2, 1.2), csGableLight(.55, .75, 3.2, 1.2), csVent(.46, 6.1, 'front', .45, .3),
      csDrain(.01), csDrain(.99)],
    entryWalk: csWalk([[739.2, 1754.5], [739.2, 1750.0], [739.2, 1746.7]]),
    driveway: csPave([[743.5, 1746.7], [743.5, 1758.0], [743.5, 1770.0]], 3.0, 'gravel'),
  }],
]);

csSurvey('Jackson Street', [687.2, 1738.4], [
  // White two-storey house under a blue standing-seam hip roof: navy
  // shutters, a blue-roofed porch on white posts with a white rail, a
  // blue-framed lattice skirt and blue steps at the west end (4220, 4222, 4231).
  [889407119, [4220, 4222, 4231], {
    style: csMetal('#efefeb', '#4b6a98', csWhite, .45),
    fit: { ...csBase(.7, '#a6a39b'), parts: sections(-1.5708, 235.7, [689.28, 1765.21, 7.1, 10.6, 6.9, 9.75, 'hip', 'd']) },
    add: [csPorch(0, 1, 2.3, 'shed', 4, { hipped: true, postWidth: .16, roofRise: .8, colour: csWhite, railing: [0, .88],
        roofColour: '#3f62a3', skirt: 'lattice', skirtColour: '#e9e9e4', deckColour: '#8f8a80', stepAt: .94, stepRailColour: '#e9e9e4', eave: 2.75, datum: 235.7 }),
      csSash(.16, .85, '#2a3a5e', .8, 1.4), csDoor(.45, '#efefeb', .6), csSash(.74, .85, '#2a3a5e', .8, 1.4),
      csSash(.3, .85, '#2a3a5e', 3.2, 1.25), csSash(.75, .85, '#2a3a5e', 3.2, 1.25),
      csDrain(.01), csDrain(.99), ...csLights('left', [.3, .65], .8, 3.2, 1.25), ...csLights('right', [.3, .65], .8, 3.2, 1.25)],
    planting: [csBush(.6, 1.2, .9, '#4d6a2f', .5)],
    entryWalk: csWalk([[682.9, 1754.0], [682.9, 1750.0], [682.9, 1746.6]]),
    outline: [[692.83, 1770.51], [685.73, 1770.51], [685.73, 1759.91], [692.83, 1759.91]],
  }],
]);

csSurvey('Jackson Street', [817.5, 1738.0], [
  // White two-storey house under a charcoal hip roof with a small front
  // pediment; a hipped porch across the front with a gable over the centre
  // steps, white posts and rails; dish and lean-to steps on the east wall
  // (4252, 4251, 4245).
  [854158092, [4252, 4251, 4245], {
    style: csSiding('#efefeb', '#56585b'),
    fit: csBase(.7, '#8f8a80', 'block'),
    add: [csPorch(0, 1, 2.3, 'shed', 4, { hipped: true, postWidth: .18, roofRise: .45, colour: csWhite, railing: [0, .38],
        deckColour: '#8f8a80', stepAt: .45, stepRailColour: '#2f2d2c' }),
      csPorch(.33, .57, 2.3, 'gable', 0, { roofOnly: true, roofRise: 1.0, gableSiding: true }),
      csSash(.15, .85, null, .8, 1.4), csDoor(.45, '#efefeb', .5), csSash(.72, .9, null, .8, 1.4),
      csSash(.3, .85, null, 3.6, 1.35), csSash(.65, .85, null, 3.6, 1.35),
      { kind: 'dormer', face: 'front', u: .47, style: 'gable', w: 2.6, wallHeight: .6, windowPanes: [1, 1], vent: true },
      csDrain(.01), csDrain(.99), ...csLights('left', [.3, .65], .8, 3.6, 1.3), ...csLights('left', [.3, .65]),
      ...csLights('right', [.3, .65], .8, 3.6, 1.3)],
    entryWalk: csWalk([[802.3, 1754.0], [802.3, 1750.0], [802.3, 1746.6]]),
    driveway: csPave([[795.0, 1746.6], [795.0, 1758.0], [795.0, 1768.0]], 3.0),
  }],
  // Navy-sided two-storey house under a tan standing-seam street gable: two
  // sashes upstairs, a full porch under a tan metal gable on natural wood
  // posts with a wood rail, the door and steps at the west end (4252, 4253, 4255).
  [148319115, [4252, 4253, 4255], {
    style: csMetal('#3e4f6c', '#a58e6d', '#e8e4da', .45),
    fit: { ...csBase(.6, '#8f8a80', 'block'),
      parts: [csBox([812.17, 1755.97], [821.12, 1769.98], 235.901, 5.9, 7.5, 'gable')] },
    add: [csPorch(0, 1, 2.3, 'gable', 3, { postWidth: .18, roofRise: 1.1, colour: '#b48a58', railing: [0, .72],
        roofColour: '#a58e6d', gableColour: '#3e4f6c', gableFill: true, deckColour: '#8f8a80', stepAt: .84, stepRailColour: '#b48a58' }),
      { ...csSash(.33, 1.1, null, .8, 1.4), panes: [2, 1] }, csDoor(.76, '#efefeb', .5),
      csSash(.38, .75, null, 3.5, 1.3), csSash(.68, .75, null, 3.5, 1.3),
      csDrain(.01), csDrain(.99), ...csLights('left', [.3, .65], .8, 3.5, 1.3), ...csLights('right', [.3, .65], .8, 3.5, 1.3)],
    planting: [csBush(.2, 3.2, .6, '#4d6a2f', .5)],
    entryWalk: csWalk([[814.2, 1753.6], [814.2, 1750.0], [814.2, 1746.6]]),
  }],
]);

// ---- Clay Street, south side between Martin and Woodward (front to the north;
// u = 0 at the east corner). The sidewalk runs about 5 m south of the centreline.
csSurvey('Clay Street', [670.1, 1842.6], [
  // Corner house at Martin, mapped facing Martin: a gabled-ell cottage in
  // medium blue siding with white trim under a brown-grey roof. The Martin
  // gable carries a white two-sided bay; a second gable faces Clay over the
  // west half, and a porch on white posts wraps the corner between them,
  // lattice-railed on the Clay side with steps down toward Clay, a white
  // rail and the door on the Martin side; a lower hipped wing runs east
  // (3191, 3194).
  [31871567, [3191, 3194], {
    style: { ...csSiding('#4f6896', '#6b655d', '#f2f2ee'), wall2: { where: 'gables', material: 'wood', colour: '#8f97a3' } },
    fit: { ...csBase(.7, '#9a968e'),
      parts: [csBox([684.9, 1853.9], [694.0, 1863.2], 232.615, 3.6, 6.3, 'gable', 'ew'),
        csBox([687.0, 1853.95], [694.0, 1860.0], 232.615, 3.6, 6.1, 'gable'),
        csBox([694.0, 1854.3], [702.35, 1863.2], 232.615, 3.3, 5.3, 'hip', 'ew')] },
    add: [csPorch(.76, 1, 2.2, 'shed', 2, { face: 'left', postWidth: .16, roofRise: .35, colour: csWhite, railing: true,
        railPattern: 'lattice', deckColour: '#8f8a80', stepAt: .9, stepRailColour: csWhite }),
      csPorch(0, .3, 2.2, 'shed', 2, { postWidth: .16, roofRise: .35, colour: csWhite, railing: [.45, 1], deckColour: '#8f8a80' }),
      csDoor(.15, '#efefeb', .55), { kind: 'window', style: 'bay', u: .55, w: 2.2, y: .6, h: 1.6, face: 'front' },
      csGableLight(.55, .6, 3.4, .8), csGableLight(.72, .6, 3.4, .8, 'left'), csSash(.88, .8, null, .8, 1.4, 'left'),
      csSash(.3, .8, null, .9, 1.35, 'left'), csDrain(.01, 'left'), csDrain(.99), ...csLights('right', [.3, .7])],
    entryWalk: csWalk([[686.4, 1851.6], [686.4, 1848.5], [686.4, 1845.4]]),
  }],
]);

csSurvey('Clay Street', [767.0, 1838.7], [
  // White vinyl house under a grey hip roof with a north gable over the east
  // half (a sash and a vent in it); a porch across the front behind a
  // pierced white concrete-block wall under a flat white metal roof (3171, 3177, 3182).
  [830116036, [3171, 3177, 3182], {
    style: csSiding('#eeeeea', '#77746c'),
    fit: { ...csBase(.5, '#a6a39b'),
      parts: sections(-1.581, 232.99, [739.6, 1858.92, 5.6, 7.8, 3.6, 6.8], [736.76, 1860.15, 5.5, 13.2, 3.3, 5.7, 'gable', 'd'], [738.21, 1860.08, 8.4, 12.5, 3.2, 4.2, 'hip']) },
    add: [
      csDoor(.62, '#efefeb', .5), csSash(.3, .9, null, .8, 1.4), csSash(.86, .9, null, .8, 1.4), csDrain(.01), csDrain(.97),
      ...csLights('left', [.3, .6]), ...csLights('right', [.3, .6]),
      kitPorch(.02, 1, 2.9, 'flat', 3, { postWidth: .16, colour: '#eeeeea', solidRail: true, railing: [0, .62], roofColour: '#d9dbd8', deckColour: '#9a968e', stepAt: .78 })],
    driveway: csPave([[730.8, 1845.4], [730.8, 1856.0], [730.8, 1866.0]], 3.0),
    entryWalk: csWalk([[734.2, 1848.8], [734.2, 1847.0], [734.2, 1845.4]]),
    outline: [[742.48, 1866.29], [734.08, 1866.38], [733.95, 1853.58], [742.35, 1853.49]],
  }],
  // Sage vinyl cottage under a grey side gable with a brick chimney on the
  // ridge; a gabled entry vestibule with a white storm door between two
  // black-shuttered sashes, concrete steps (3171, 3170).
  [359874307, [3171, 3170], {
    style: csSiding('#a5ab9d', '#6c6c69', '#eeeeea'),
    fit: csBase(.45, '#a6a39b'),
    add: [csPorch(.36, .62, 1.3, 'gable', 0, { enclosed: true, roofRise: 1.3, stepAt: .5, doorColour: '#efefeb', doorGlass: true }),
      csSash(.18, .85, '#26282a', .8, 1.35), csSash(.8, .85, '#26282a', .8, 1.35),
      csStack([751.6, 1859.5], 232.947, 6.6), csDrain(.01), csDrain(.99),
      ...csLights('left', [.4]), ...csLights('right', [.4])],
    planting: [csBush(.15, 2.6, 2.2, '#5a7a38', 1.4)],
    entryWalk: csWalk([[753.5, 1852.6], [753.5, 1849.0], [753.5, 1845.4]]),
  }],
]);

csSurvey('Clay Street', [797.5, 1838.5], [
  // White vinyl two-storey street gable at the west end with paired sashes
  // up and down, and a lower east wing under a side gable with a white
  // low-roofed enclosed porch and its door (3173, 3165, 3170).
  [157494382, [3173, 3165, 3170], {
    style: { ...csSiding('#efefeb', '#5f5d5a'), form: 'two-storey', storeys: 2 },
    fit: { ...csBase(.5, '#a6a39b'),
      parts: sections(-1.581, 233.5, [783.62, 1860.83, 5.5, 4.7, 5.1, 7, 'gable', 'w', { stepWalls: true }], [779.55, 1859.17, 4.4, 8.1, 5.1, 7.1, 'gable', 'd'], [783.98, 1857.02, 4.7, 2.9, 2.5, 3.1, 'shed', 'w', { eaves: [3.1, 2.5] }]), wallEaves: 'split' },
    add: [
      
      csDrain(.01), csDrain(.99),
      { ...csSash(.76, 1.3, null, .8, 1.5), panes: [2, 2] }, { ...csSash(.76, 1.3, null, 3.4, 1.4), panes: [2, 2] }, ...csLights('right', [.3, .75]), ...csLights('right', [.3, .75], .8, 3.4, 1.3), csSash(.3, .75, null, 1.0, 1.4, 'left'), csSash(.3, .75, null, 3.5, 1.4, 'left'), csDoor(.8, '#8a4a3a', .3, 'left')],
    driveway: csPave([[788.5, 1845.2], [788.5, 1856.0], [788.5, 1866.0]], 3.2),
    entryWalk: csWalk([[784.0, 1852.8], [784.0, 1849.0], [784.0, 1845.2]]),
    outline: [[786.39, 1863.15], [777.39, 1863.24], [777.31, 1855.14], [781.61, 1855.1], [781.61, 1855.6], [786.31, 1855.55]],
  }],
  // Grey-green vinyl cottage under a brown-grey side gable: a paired sash
  // toward the east, a white storm door over a low concrete stoop and a sash
  // toward the west (3165; the east half is behind a street tree).
  [689299225, [3165], {
    style: csSiding('#bcc2bf', '#746f68'),
    fit: csBase(.3, '#a6a39b'),
    add: [three(.45, 2.6, .95, 1.15), csDoor(.7, '#efefeb', .3), csSash(.93, .85, null, .85, 1.3),
      csPorch(.6, .8, 1.4, 'none', 0, { concreteColour: '#a19e96' }), csDrain(.01), csDrain(.99),
      ...csLights('left', [.5]), ...csLights('right', [.5])],
    driveway: csPave([[792.6, 1844.9], [792.6, 1852.0], [792.6, 1858.0]], 3.0),
  }],
]);

csSurvey('Clay Street', [821.5, 1839.3], [
  // Cream vinyl ranch under a grey hip roof: three paired sashes and a small
  // one, the door under a little shed roof on two posts and a white
  // single garage door at the west end; a long hedge across the front (3159, 3160).
  [193300267, [3159, 3160], {
    style: { ...csSiding('#ebe5d2', '#77797a'), roof: 'hip', form: 'ranch' },
    fit: { ...csBase(.3, '#a6a39b'), parts: sections(-1.436, 233.66, [817.95, 1859.69, 16.5, 7.5, 3.04, 4.19]) },
    add: [{ ...csSash(.12, 1.3, null, .8, 1.25), panes: [2, 1] }, { ...csSash(.3, 1.3, null, .8, 1.25), panes: [2, 1] },
      { ...csSash(.5, 1.3, null, .8, 1.25), panes: [2, 1] }, csSash(.58, .55, null, .9, 1.15), csDoor(.67, '#efefeb', .5),
      csPorch(.61, .74, 1.4, 'shed', 2, { postWidth: .1, roofRise: .25, colour: csWhite, deckColour: '#9a968e' }),
      { ...csGarage(.87, 2.6, '#f3f3f0'), h: 2.05 }, csDrain(.01), csDrain(.99)],
    planting: [csBush(.15, 3.0, 1.4, '#4d6a2f', .9), csBush(.35, 3.0, 1.5, '#4a6731', .9), csBush(.53, 2.6, 1.3, '#557236', .9)],
    driveway: csPave([[812.0, 1845.2], [812.0, 1853.0], [812.0, 1858.0]], 3.4),
  }],
  // White vinyl house under a pale grey metal roof facing Woodward; its Clay
  // side (the right face) shows the wreathed door at the east end and three
  // sashes, two with black shutters (3159).
  [906994637, [3159, 3160], {
    style: csMetal('#eeeeea', '#c7cacb', csWhite, .42),
    fit: csBase(.35, '#a6a39b'),
    add: [csDoor(.07, '#26282a', .5, 'right'), csSash(.28, .85, '#26282a', .8, 1.4, 'right'),
      csSash(.55, .85, '#26282a', .8, 1.4, 'right'), csSash(.68, .8, null, .8, 1.4, 'right'),
      csPorch(.0, .14, 1.2, 'none', 0, { face: 'right', concreteColour: '#a19e96' }),
      csDrain(.01, 'right'), csDrain(.99, 'right'), ...csLights('front', [.25, .5, .75], .85, .8, 1.2)],
  }],
]);

// Not fitted (seen in the central-south library, left to the scan or a later pass):
// 928198224 and 137948560 (Jackson, behind street trees in 4223 and 4225);
// 969810111 and 811147870 (Jackson south, behind a spruce and a maple in 4237
// and 4245; 811147870 is only seen at about 45 m in 4251); 844735086 (teal
// Queen Anne with a corner turret, too intricate to fit honestly from the
// views); 43904798 (white steel garage behind 846259200, 40 m from the nearest
// camera, past the street-fit guard); 955416027 (behind trees in 3197 and
// 3200); 111525510 (hidden by a large tree in 3164); 689299225 (Clay south,
// screened by the tree in 3163); 536069483 (Jackson south, only at an angle in
// 4209 to 4211); the remaining garages and sheds sit behind houses or trees.

export const dec20CentralSouthIds = [...csHomes.keys()];

export const dec20CentralSouthPass = {
  name: 'Central homes south of z 1695: Clay, Jackson, Herriman, Ann, Vine, Wise, Gale',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const spec = csHomes.get(b.id);
    if (!spec) return b;
    const height = spec.fit?.foundation?.height;
    const datum = b.roofParts?.[0]?.datum;
    const floor = spec.fit?.floor ?? (Number.isFinite(height) && Number.isFinite(datum) ? +(datum + height).toFixed(2) : undefined);
    const fitted = csApplyStreetFit(b, { amend: csPlain, ...spec, ...(floor !== undefined ? { fit: { ...spec.fit, floor } } : {}) });
    return spec.kind && fitted !== b ? { ...fitted, kind: spec.kind } : fitted;
  },
};
