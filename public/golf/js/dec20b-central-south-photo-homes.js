// Central homes south of z 1695, round two: the west end of Clay Street
// (Vine to Easton), Herriman, Wise and Vine Streets, fitted to Chillicothe
// Street References (December 20, second pass; May-June 2026 views). The first
// listed view of each building is the principal photo it was compared against
// in a render from the same pano. Measured outlines, roof parts and fronts are
// kept; fit.parts replaces the scan's roof only where the photos plainly show
// another form (same datum as the scan). u runs from the viewer's left while
// facing each wall (left wall: from the back corner, right wall: from the
// front corner).
import { frontage as cbFrontage, applyStreetFit as cbApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white: cbWhite, sash: cbSash, door: cbDoor, drain: cbDrain, porch: cbPorch, garage: cbGarage } = cbFrontage;

const cbSiding = (wallColour, roofColour, trim = cbWhite, extra = {}) => ({ wall: 'siding', wallColour, roofColour, trim, ...extra });
const cbMetal = (wallColour, roofColour, trim = cbWhite, metalPanelWidth = .42) =>
  ({ wall: 'siding', wallColour, roofColour, trim, roofMaterial: 'metal', metalPanelWidth });
const cbBase = (height, colour = '#9c988f', material = 'concrete') => ({ foundation: { height, material, colour } });
const cbLights = (face, us, w = .85, y = .9, h = 1.35, shutters = null) => us.map(u => cbSash(u, w, shutters, y, h, face));
const cbGableLight = (u, w, y, h, face = 'front', shutters = null) => ({ ...cbSash(u, w, shutters, y, h, face), gable: true });
const cbVent = (u, y, face = 'front', w = .45, h = .45, colour = cbWhite) => ({ kind: 'gable-vent', face, u, y, w, h, colour, gable: true });
const cbStack = (pos, datum, height, colour = '#8c4a3a', w = .6, d = .56) =>
  ({ kind: 'chimney', pos, datum, height, w, d, material: 'brick', colour, capColour: '#8f8b84' });
const cbDormer = (pos, w, style = 'hip', face = 'front', options = {}) =>
  ({ kind: 'dormer', face, pos, style, w, wallHeight: 1.1, windowPanes: [2, 1], ...options });
const cbLamp = (u, face = 'front', y = 1.9) => ({ kind: 'lantern', u, face, y });
// A shrub on any face (frontage.bush always lands on the front).
const cbShrub = (u, w, h, face = 'front', colour = '#4d6a2f', out = .8) => ({ kind: 'shrub', u, w, h, colour, out, face });
const cbPave = (path, width, material = 'concrete') => ({ path, widths: path.map(() => width), material });
const cbWalk = (path, width = 1.0) => cbPave(path, width);
// A roof section from world bounds on the north-south grid; w runs along z, d along x.
// run 'ns' puts the ridge along z, 'ew' along x.
function cbBox([x0, z0], [x1, z1], datum, eave, ridge, type = 'gable', run = 'ns', extra = {}) {
  return { n: 1, c: [+((x0 + x1) / 2).toFixed(2), +((z0 + z1) / 2).toFixed(2)], angle: 0, w: +Math.abs(z1 - z0).toFixed(2),
    d: +Math.abs(x1 - x0).toFixed(2), datum, eave, ridge, type, ridgeDir: run === 'ns' ? 0 : +(Math.PI / 2).toFixed(4), ...extra };
}

const cbHomes = new Map();
function cbSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (cbHomes.has(id)) throw new Error('central-south round two: ' + id + ' listed twice');
    cbHomes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// ---- Clay Street, north side between Vine and Easton (front to the south,
// u = 0 at the west end). The sidewalk runs about 5 m north of the centreline.
cbSurvey('Clay Street', [559.06, 1837.85], [
  // Grey vinyl cottage whose narrow street gable carries a black-shuttered
  // sash under a pent hood; a white-railed deck wraps the south-east corner
  // with steps toward the street, the door and a two-light bay along the
  // east wall, then a lower rear wing with a second door (3214, 3212, 3218).
  [652379283, [3214, 3212, 3218], {
    style: cbSiding('#b3b8bb', '#8a8d90'),
    fit: { ...cbBase(1.0, '#8c9093'),
      parts: [cbBox([539.94, 1811.0], [546.6, 1822.17], 232.934, 3.9, 5.7, 'gable', 'ns', { continuous: true }),
        cbBox([539.94, 1811.0], [546.6, 1815.0], 232.934, 3.9, 5.5, 'gable', 'ew'),
        cbBox([536.53, 1803.56], [546.6, 1811.0], 232.934, 3.3, 4.8, 'gable', 'ew'),
        cbBox([536.53, 1811.0], [539.94, 1813.96], 232.934, 3.3, 4.4, 'gable', 'ew')] },
    add: [cbSash(.64, .95, '#2f3236', .9, 1.45),
      cbPorch(.35, .93, 1.6, 'none', 0, { railing: true, colour: cbWhite, deckColour: '#8d9093', skirtColour: '#7d8386',
        stepAt: .42, stepRails: true, stepRailColour: cbWhite }),
      cbPorch(.36, .92, .45, 'shed', 0, { roofOnly: true, roofRise: .2 }),
      cbPorch(0, .46, 1.9, 'none', 0, { face: 'right', railing: [0, 1], colour: cbWhite,
        deckColour: '#8d9093', skirtColour: '#7d8386' }),
      cbDoor(.27, '#e9e9e5', .5, 'right'), cbLamp(.33, 'right'),
      { kind: 'window', style: 'bay', u: .52, w: 2.3, y: .8, h: 1.5, face: 'right' },
      cbDoor(.78, '#e9e9e5', .5, 'right'), cbSash(.9, .7, null, 1.0, 1.0, 'right'),
      cbDrain(.36), cbDrain(.94), ...cbLights('left', [.3, .62])],
    planting: [cbShrub(.45, 1.6, .9), { kind: 'shrub', u: .62, w: 1.2, h: 1.0, colour: '#4a6731', out: .6, face: 'right' }],
  }],
  // White painted lap-sided house under a grey standing-seam roof: a street
  // gable in grey fish-scale shingles with a louvred vent over a shed porch on
  // a red-brick pier and white post with a tan picket rail; a three-part
  // window on the porch and a set-back west wing with one sash (3212, 3218, 3203).
  [58934027, [3212, 3218, 3203, 3209], {
    style: { ...cbMetal('#ecebe5', '#8f969a', '#f1f0eb', .42), wall2: { where: 'gables', material: 'wood', colour: '#a7aaa9' } },
    fit: { ...cbBase(.85, '#5f5a55'),
      parts: sections(1.5692, 233.56, [562.72, 1819.43, 6.9, 8.7, 3.1, 5.05, 'gable', 'd'], [562.11, 1817.58, 8.5, 4.8, 3.1, 5], [561.6, 1809.33, 7.3, 12.5, 2.9, 4.8, 'gable', 'd']) },
    add: [cbPorch(.19, .985, 2.3, 'shed', 3, { postWidth: .24, roofRise: .3, colour: '#e7e4dc', roofColour: '#8f969a', railing: [0, .38],
        balusterColour: '#c9a77c', deckColour: '#7d6a55', skirtColour: '#4a403a', stepAt: .45,
        postBase: { colour: '#8c4a3a', material: 'brick', width: .5, height: 1.05, toGrade: true } }),
      { kind: 'window', u: .4, w: 2.2, y: .8, h: 1.45, face: 'front', style: 'picture-group' }, cbDoor(.7, '#efeee8', .5),
      cbVent(.585, 3.8, 'front', .45, .55), cbSash(.09, .7, null, .9, 1.2),
      cbDrain(.97), ...cbLights('left', [.2, .45, .7, .86, .93]), ...cbLights('right', [.35, .7])],
    outline: [[557.94, 1803.09], [565.24, 1803.08], [565.26, 1815.18], [566.26, 1815.18], [566.27, 1819.98], [566.17, 1819.98], [566.17, 1823.68], [559.37, 1823.69], [559.37, 1819.89], [557.87, 1819.89], [557.86, 1815.19], [557.96, 1815.19]],
  }],
]);

cbSurvey('Clay Street', [589.31, 1837.85], [
  // Corner house at Easton, mapped facing Easton: white vinyl under a large
  // grey hip with a steep front gable toward Clay and a cross gable toward
  // Easton over a small gabled entry hood. The measured outline takes in the
  // deep Clay porch, so the front wall stands 2.4 m behind it: a hipped porch
  // the width of the front on white tapered columns over red-brick piers with
  // white caps, white balusters on the west run, a lattice skirt and
  // brick-cheeked concrete steps; a covered window and the teal fan-light
  // door at the east end (3209, 3203). December 21: refitted to 3203, which
  // showed a long side-gabled box; the porch posts sit on the outline's
  // corners there and the gable's eaves land over x 577-582.
  [830151328, [3209, 3203], {
    style: cbSiding('#ecedea', '#6d6e6e'),
    // Walls follow these sections (the outline's south edge is the porch front).
    fit: { ...cbBase(.7, '#9c988f'), outlineWalls: false,
      parts: [cbBox([574.36, 1806.14], [584.67, 1821.0], 232.499, 3.3, 6.6, 'hip', 'ns'),
        cbBox([571.17, 1801.4], [575.58, 1814.3], 232.499, 3.0, 4.9, 'hip', 'ns'),
        cbBox([576.94, 1821.0], [584.33, 1823.5], 232.499, 3.3, 3.9, 'hip', 'ew'),
        cbBox([576.94, 1816.5], [581.9, 1823.5], 232.499, 3.3, 6.2, 'gable', 'ns', { open: true }),
        cbBox([579.5, 1814.0], [584.6, 1820.6], 232.499, 3.3, 6.2, 'gable', 'ew')] },
    add: [cbPorch(.43, .975, 2.4, 'shed', 2, { face: 'left', hipped: true, postWidth: .32, postShape: 'tapered', roofRise: .5,
        colour: cbWhite, railing: [0, .42], skirt: 'lattice', skirtColour: cbWhite, deckColour: '#8f8a80', stepAt: .55,
        stepMaterial: 'brick', concreteColour: '#a09d96',
        postBase: { colour: '#7a3b2e', material: 'brick', width: .6, height: 1.0, toGrade: true } }),
      { ...cbSash(.685, 1.05, null, .85, 1.45, 'left'), panes: [1, 1] }, cbDoor(.9, '#2f7f7a', .6, 'left'),
      cbDrain(.99, 'left'),
      cbPorch(.405, .495, .6, 'gable', 0, { roofOnly: true, roofRise: .7, colour: cbWhite }), cbDoor(.45, '#ecedea', .5),
      ...cbLights('front', [.29, .58, .74]), ...cbLights('right', [.3, .5])],
    planting: [cbShrub(.99, 1.4, 1.1, 'left')],
  }],
]);

// ---- Clay Street, south side between Vine and Easton (front to the north;
// u = 0 at the east end). The sidewalk runs about 5 m south of the centreline.
cbSurvey('Clay Street', [559.06, 1837.85], [
  // Weathered white story-and-a-half under a tan standing-seam roof: the
  // street gable over the west two thirds with a small sash, a full porch
  // under a tan metal shed on red-brick piers and white posts, the cream
  // oval-glass door at the east end, a paired sash and a boarded one (3215, 3213).
  [93061586, [3215, 3213], {
    style: cbMetal('#d8d8d1', '#c2ae88', '#e4e2dc', .42),
    fit: { ...cbBase(.6, '#8c4a3a', 'brick'),
      parts: [cbBox([561.72, 1855.06], [568.6, 1867.14], 232.713, 4.9, 7.3, 'gable', 'ns'),
        cbBox([568.6, 1855.06], [572.24, 1871.6], 232.713, 3.0, 4.6, 'gable', 'ns'),
        cbBox([565.07, 1867.14], [568.6, 1871.6], 232.713, 3.0, 4.2, 'gable', 'ew')] },
    add: [cbPorch(0, 1, 2.2, 'shed', 4, { postWidth: .2, roofRise: .3, colour: '#dedcd5', roofColour: '#c2ae88', deckColour: '#7f776c',
        skirt: 'lattice', skirtColour: '#d8d6cf', stepAt: .7,
        postBase: { colour: '#8c4a3a', material: 'brick', width: .5, height: .9, toGrade: true } }),
      { ...cbDoor(.2, '#e3d4b0', .5), w: .9 }, { ...cbSash(.48, 1.2, null, .85, 1.3), panes: [2, 1] },
      { ...cbSash(.8, .7, null, .85, 1.4), colour: '#8a5a3a' },
      cbGableLight(.66, .6, 3.4, 1.0), cbDrain(.01), cbDrain(.99),
      ...cbLights('right', [.35, .6]), ...cbLights('right', [.3, .55], .7, 3.0, 1.0), ...cbLights('left', [.4, .7])],
  }],
  // Cream vinyl house under brown shingles: a hip with a small street gable
  // over a hipped porch across the front on white posts over red-brick
  // piers, brick steps at the east end, and a broad cross gable to the west
  // over two sashes with brown metal awnings (3213, 3204, 3215).
  [229255913, [3213, 3204, 3215], {
    style: cbSiding('#e4d9bd', '#6b4a3a'),
    fit: { ...cbBase(.6, '#8c4a3a', 'brick'),
      parts: [cbBox([579.95, 1851.11], [590.01, 1867.54], 232.326, 3.4, 6.7, 'hip', 'ns'),
        cbBox([579.95, 1851.6], [585.0, 1859.2], 232.326, 3.4, 6.5, 'gable', 'ew'),
        cbBox([583.6, 1851.11], [588.4, 1856.5], 232.326, 3.4, 5.7, 'gable', 'ns')] },
    add: [cbPorch(.02, .98, 2.2, 'shed', 4, { hipped: true, postWidth: .26, roofRise: .4, colour: cbWhite, roofColour: '#6b4a3a',
        deckColour: '#8a8378', stepAt: .1, stepMaterial: 'brick',
        postBase: { colour: '#8c4a3a', material: 'brick', width: .55, height: .9, toGrade: true } }),
      cbSash(.25, .85, null, .85, 1.4), cbDoor(.47, '#efeee8', .5), cbSash(.72, .85, null, .85, 1.4),
      cbDrain(.01), cbDrain(.99),
      { ...cbSash(.14, .8, null, .9, 1.35, 'right'), awning: { colour: '#7a4a35' } },
      { ...cbSash(.32, .8, null, .9, 1.35, 'right'), awning: { colour: '#7a4a35' } }, cbVent(.23, 3.8, 'right', .5, .4),
      cbSash(.6, .8, null, .9, 1.35, 'right'), { ...cbSash(.82, .8, null, .9, 1.35, 'right'), awning: { colour: '#7a4a35' } },
      ...cbLights('left', [.35, .7])],
    planting: [cbShrub(.12, 1.8, .9), cbShrub(.38, 1.4, .8)],
  }],
]);

cbSurvey('Clay Street', [529.17, 1837.2], [
  // White vinyl two-storey gabled ell: the street gable on the west with a
  // paired sash upstairs, a two-storey hipped wing to the east, and a hipped
  // porch across the whole front on white posts over red-brick piers, white
  // balusters, lattice and railed steps (3216, 3211).
  [60280734, [3216, 3211], {
    style: cbSiding('#efefeb', '#6e6f70'),
    fit: { ...cbBase(.7, '#9c988f'),
      parts: [cbBox([541.7, 1855.84], [547.2, 1873.23], 233.26, 5.7, 8.8, 'gable', 'ns'),
        cbBox([547.2, 1855.84], [553.12, 1873.23], 233.26, 5.7, 7.8, 'hip', 'ns')] },
    add: [cbPorch(0, 1, 2.3, 'shed', 4, { hipped: true, postWidth: .2, roofRise: .4, colour: cbWhite, railing: [0, 1], skirt: 'lattice',
        skirtColour: cbWhite, deckColour: '#8f8a80', stepAt: .55, stepRails: true, stepRailColour: cbWhite,
        postBase: { colour: '#8c4a3a', material: 'brick', width: .5, height: .8, toGrade: true } }),
      cbSash(.18, .85, null, .85, 1.4), cbSash(.4, .85, null, .85, 1.4), cbDoor(.62, '#efeee8', .5), cbSash(.84, .85, null, .85, 1.4),
      cbSash(.25, .85, null, 3.6, 1.35), cbSash(.73, .8, null, 3.6, 1.35), cbSash(.84, .8, null, 3.6, 1.35),
      cbDrain(.01), cbDrain(.99), ...cbLights('right', [.3, .6, .85]), ...cbLights('right', [.3, .6, .85], .8, 3.6, 1.3),
      ...cbLights('left', [.35, .7]), ...cbLights('left', [.35, .7], .8, 3.6, 1.3)],
    planting: [cbShrub(.3, 1.6, 1.0, 'front', '#4a6a31'), cbShrub(.58, .9, 1.2, 'front', '#6b3a3e')],
  }],
  // Pale cream two-storey under a brown hip with a street gable in grey
  // shingles over a paired grey-shuttered sash; a full porch with a pink
  // fascia on white posts, white balusters, a navy lattice skirt and broad
  // grey steps under a small gable, the glazed door left of a sash (3216, 3211).
  [391731878, [3216, 3211], {
    style: cbSiding('#e8e2cc', '#5f514a', '#e9e4dc', { wall2: { where: 'gables', material: 'wood', colour: '#aeb3b4' } }),
    fit: { ...cbBase(.9, '#8f9396'),
      parts: [cbBox([522.75, 1854.18], [534.51, 1872.88], 233.706, 5.6, 9.3, 'hip', 'ns'),
        cbBox([523.0, 1854.18], [530.5, 1862.0], 233.706, 5.6, 8.6, 'gable', 'ns')] },
    add: [cbPorch(0, 1, 2.4, 'shed', 4, { postWidth: .18, roofRise: .4, colour: '#f0eeea', postColour: cbWhite,
        roofColour: '#5f514a',
        railing: true, skirt: 'lattice', skirtColour: '#2c3550', deckColour: '#9aa0a3', stepAt: .42, stepRails: true,
        stepRailColour: cbWhite, concreteColour: '#9aa0a3' }),
      cbPorch(.3, .54, 2.4, 'gable', 0, { roofOnly: true, roofRise: .9, gableSiding: true }),
      cbDoor(.42, '#efe9e0', .6), cbSash(.66, .9, '#8a8f93', .85, 1.4), cbSash(.15, .85, null, .85, 1.4),
      cbSash(.6, .8, '#8a8f93', 3.3, 1.3), cbSash(.72, .8, '#8a8f93', 3.3, 1.3), cbGableLight(.66, .6, 5.5, .8),
      cbSash(.2, .8, null, 3.3, 1.3), cbDrain(.01), cbDrain(.99),
      ...cbLights('left', [.35, .7]), ...cbLights('left', [.35, .7], .8, 3.3, 1.3),
      ...cbLights('right', [.35, .7]), ...cbLights('right', [.35, .7], .8, 3.3, 1.3)],
    planting: [cbShrub(.62, 1.6, 1.0, 'front', '#4e6d32'), cbShrub(.8, 1.2, .9)],
  }],
]);

cbSurvey('Clay Street', [629.71, 1838.52], [
  // White stucco bungalow under a brown shingle side gable that sweeps down
  // over an inset full-width porch on thick round white columns with a short
  // rail at the west end; a broad gable dormer with a ribbon of lights, a
  // glazed door, a sash and a wide sash under the porch, and two sashes with
  // an attic light in each gable end (3201, 3206).
  [634862314, [3201, 3206], {
    style: { ...cbSiding('#e9e7e1', '#7b6a58'), wall: 'stucco', porch: 'full' },
    fit: { ...cbBase(.6, '#9c988f'), outlineWalls: false },
    add: [{ kind: 'porch', face: 'front', roof: 'main', u0: 0, u1: 1, depth: 2.3, columns: 4, surveyedSupports: true,
        postWidth: .34, postShape: 'round', colour: cbWhite, deckColour: '#8a857c', railing: [.82, 1], stepAt: .28 },
      cbDoor(.2, '#efeee8', .5), cbSash(.42, .85, null, .85, 1.4), { ...cbSash(.66, 1.1, null, .85, 1.4), panes: [1, 1] },
      cbDormer([623.0, 1854.6], 2.6, 'gable', 'front', { windowPanes: [4, 1], windowWidth: 1.9 }),
      { ...cbSash(.35, .75, null, .85, 1.3, 'left'), gable: true },
      { ...cbSash(.7, .75, null, .85, 1.3, 'left'), gable: true }, cbGableLight(.5, .6, 3.2, .9, 'left'), { ...cbSash(.5, 1.5, null, 3.25, 1.15, 'right'), panes: [2, 1], gable: true },
      { ...cbSash(.35, .75, null, .85, 1.3, 'right'), gable: true }, { ...cbSash(.7, .75, null, .85, 1.3, 'right'), gable: true }]
  }],
]);

// ---- Clay Street, west of Jackson: the 4118-4124 and 4190 positions.
cbSurvey('Clay Street', [468.82, 1837.91], [
  // Cream vinyl foursquare under a dark grey hip with a one-light hipped
  // dormer; a gabled porch with a round vent on white posts, white balusters
  // and red-brick steps covers the west of the front, two sashes upstairs
  // (4190, 4121, 4124).
  [99562631, [4190, 4121, 4124], {
    style: cbSiding('#e5dcc2', '#5a5c5e'),
    fit: { ...cbBase(.7, '#9a8f80', 'block'),
      parts: [cbBox([468.67, 1851.26], [477.35, 1863.05], 235.078, 5.8, 8.6, 'hip', 'ns')] },
    add: [cbPorch(.12, .96, 2.3, 'gable', 3, { postWidth: .18, roofRise: 1.3, gableSiding: true, vent: .5, colour: cbWhite,
        railing: true, deckColour: '#8f8a80', stepAt: .5, concreteColour: '#9c3b32', stepRails: true,
        stepRailColour: cbWhite }),
      cbSash(.3, .85, null, .85, 1.4), cbDoor(.72, '#3a302a', .5), cbSash(.28, .8, null, 3.6, 1.35), cbSash(.7, .8, null, 3.6, 1.35),
      cbDormer([473.0, 1852.8], 1.5, 'hip', 'front', { windowPanes: [1, 1], wallHeight: .9, roofColour: '#5a5c5e' }),
      cbDrain(.01), cbDrain(.99), ...cbLights('left', [.4, .75], .8, 3.6, 1.3), ...cbLights('left', [.25, .6]),
      ...cbLights('right', [.35, .7], .8, 3.6, 1.3), ...cbLights('right', [.35, .7])],
    planting: [cbShrub(.35, 3.2, 1.2, 'front', '#4a6a31', 1.2), cbShrub(.82, 1.4, 1.1, 'front', '#4d6a2f', 1.0)],
  }],
  // Cream vinyl outbuilding-style cottage under a grey side gable: a white
  // overhead door in the east gable end, a sash and a small sash along the
  // street wall (4121, 4190, 4124).
  [975903577, [4121, 4190, 4124], {
    style: cbSiding('#e8dfc3', '#6a6a67'),
    fit: cbBase(.25, '#a19e96'),
    add: [{ ...cbGarage(.5, 2.5, '#efeee8', 'left'), h: 2.05 }, cbVent(.5, 3.1, 'left', .4, .3),
      { ...cbSash(.4, 1.1, null, 1.0, 1.0), panes: [2, 1] }, cbSash(.9, .5, null, 1.2, .8), cbDrain(.01), cbDrain(.99),
      ...cbLights('right', [.5])],
    planting: [cbShrub(.25, 2.4, .9, 'front', '#4a6a31', .6), cbShrub(.75, 3.0, .7, 'front', '#3f5a2c', .6)],
  }],
]);

cbSurvey('Clay Street', [499.0, 1837.51], [
  // White asbestos-shingle cape under a grey side gable with a brick chimney
  // on the ridge: the door at the west end over a stoop with black iron
  // rails, a black-shuttered sash, and an enclosed sun porch on the east end
  // with a ribbon of sashes and its own railed steps (4118).
  [157255636, [4118], {
    style: cbSiding('#ecebe6', '#5b6064'),
    fit: cbBase(.75, '#a19e96'),
    add: [cbDoor(.36, '#efeee8', .5), cbSash(.62, .9, '#2a2a2a', .85, 1.4),
      cbPorch(.29, .44, 1.2, 'none', 0, { railing: [0, 1], railPattern: 'open', colour: '#2b2826', concreteColour: '#a19e96' }),
      cbDoor(.9, '#efeee8', .5), cbPorch(.84, .98, 1.1, 'none', 0, { railing: [0, 1], railPattern: 'open', colour: '#2b2826',
        concreteColour: '#a19e96' }),
      { kind: 'window', u: .3, w: 1.8, y: 1.1, h: .8, face: 'right', style: 'picture-group' }, cbSash(.75, .6, null, 1.0, 1.0, 'right'),
      cbVent(.5, 4.4, 'left', .35, .3), cbStack([479.4, 1820.1], 235.054, 8.0),
      ...cbLights('left', [.35, .7]), cbDrain(.01), cbDrain(.78)],
  }],
]);

// ---- Herriman Street, north side west of the cottages (front to the south).
cbSurvey('Herriman Street', [503.83, 1985.8], [
  // White vinyl house under a tan-brown shingle hip: a corner porch at the
  // south-west under the main roof on a dark-stained post and beam, the white
  // storm door and a sash in the recess, a paired sash to the east and two
  // small sashes down the west wall (4126, 4125).
  [721139347, [4126, 4125, 4131], {
    style: cbSiding('#eeeeea', '#9c8267'),
    fit: cbBase(.45, '#a19e96'),
    add: [cbPorch(0, .52, 1.3, 'flat', 1, { postWidth: .22, colour: '#5b3f2e', roofColour: '#eeeeea', postAt: .03,
        deckColour: '#a19e96', concreteColour: '#a19e96' }),
      cbDoor(.45, '#efeee8', .5), cbSash(.27, .75, null, .9, 1.25), { ...cbSash(.83, 1.0, null, .9, 1.25), panes: [2, 2] },
      cbSash(.12, .55, null, 1.1, 1.0, 'left'), cbSash(.42, .55, null, 1.1, 1.0, 'left'), cbDrain(.01), cbDrain(.99),
      ...cbLights('right', [.35, .7])],
    planting: [cbShrub(.95, 1.3, 1.6, 'right', '#3f5a2c', .9)],
  }],
  // Light blue-grey vinyl house under a grey side gable with a small street
  // gable over the entry at the east end, a white picket rail before the
  // stoop and a wide sash to the west (4129, 4125).
  [115133871, [4129, 4125], {
    style: cbSiding('#a9b4bb', '#9a9c9c'),
    fit: { ...cbBase(.4, '#a19e96'),
      parts: [cbBox([524.44, 1964.48], [536.72, 1976.72], 236.447, 3.1, 5.5, 'gable', 'ew'),
        cbBox([531.6, 1969.0], [536.72, 1976.72], 236.447, 3.1, 5.0, 'gable', 'ns')] },
    add: [{ ...cbSash(.16, 1.2, null, .85, 1.3), panes: [2, 2] }, cbDoor(.64, '#efeee8', .5), cbSash(.9, .8, null, .85, 1.3),
      cbPorch(.58, .96, 1.6, 'none', 0, { railing: [0, .62], colour: cbWhite, deckColour: '#9a968e' }), cbLamp(.7),
      cbDrain(.01), cbDrain(.99), ...cbLights('left', [.35, .7]), ...cbLights('right', [.4])],
    planting: [cbShrub(.3, 1.4, 1.0, 'front', '#4a6a31', .7)],
  }],
]);

// ---- Wise Street west of Hill (cameras 4140-4146).
cbSurvey('Wise Street', [528.04, 2063.6], [
  // Grey cement-shingle story-and-a-half with its gable to the street: a
  // paired sash in the gable, a dark shingled pent roof across the front, a
  // wide sash, the white storm door between black iron stair rails and a
  // sash at the east end (4140, 4142, 4145).
  [747456903, [4140, 4142, 4145], {
    style: cbSiding('#8f8e88', '#4a4b4d', '#eeeeea'),
    fit: { ...cbBase(.8, '#8f8b84'),
      parts: [cbBox([529.67, 2038.8], [538.67, 2051.17], 238.093, 3.4, 7.0, 'gable', 'ns'),
        cbBox([533.26, 2034.89], [538.3, 2038.8], 238.093, 2.8, 4.2, 'gable', 'ew')] },
    add: [cbPorch(0, 1, .8, 'shed', 0, { roofOnly: true, roofRise: .3, roofColour: '#4a4b4d' }),
      { ...cbSash(.2, 1.35, null, 1.15, .75), panes: [2, 1] }, cbDoor(.47, '#efeee8', .5),
      { ...cbSash(.78, 1.05, null, 1.15, .75), panes: [2, 1] },
      cbPorch(.38, .57, 1.2, 'none', 0, { railing: [0, 1], railPattern: 'open', colour: '#222222', concreteColour: '#a19e96' }),
      { ...cbSash(.43, 1.25, null, 3.5, 1.1), panes: [2, 1], gable: true }, cbDrain(.01), cbDrain(.99),
      ...cbLights('left', [.3, .65]), ...cbLights('right', [.3, .65])],
  }],
]);

cbSurvey('Wise Street', [557.67, 2063.37], [
  // Blue-grey craftsman bungalow: the shingled street gable with knee braces
  // and exposed rafters carries on over an inset porch on square white posts
  // with a white rail and railed steps; the door at the east end, two sashes
  // under the porch and three down the east wall (4146, 4143, 4141).
  [913094012, [4146, 4143, 4141], {
    style: cbSiding('#8d9aa8', '#5d6266', '#eeeeea', { porch: 'full' }),
    fit: { ...cbBase(.9, '#8f8b84'), outlineWalls: false },
    add: [{ kind: 'porch', face: 'front', roof: 'main', u0: 0, u1: 1, depth: 2.2, columns: 4, surveyedSupports: true,
        postWidth: .16, colour: cbWhite, deckColour: '#8a857c', railing: true, stepAt: .32, stepRails: true, stepRailColour: cbWhite,
        braces: true },
      cbDoor(.27, '#efeee8', .5), cbSash(.62, .85, null, .85, 1.4), cbSash(.84, .85, null, .85, 1.4),
      cbGableLight(.5, .7, 3.4, .5),
      ...cbLights('left', [.35, .6, .85]), ...cbLights('right', [.35, .7])],
  }],
]);

// ---- Vine Street, east side north of Ann (front to the west, u = 0 at the north end).
cbSurvey('Vine Street', [431.87, 2036.51], [
  // White vinyl ranch under a light grey side gable: sashes either side of
  // the door, which has a black iron rail on its steps, a paired sash, and a
  // row of rounded clipped shrubs along the front (4158, 4156, 4163).
  [444443173, [4158, 4156, 4163, 4161], {
    style: cbSiding('#eeeeea', '#6f7677'),
    fit: cbBase(.5, '#a19e96'),
    add: [cbSash(.16, .85, null, .85, 1.35), cbDoor(.4, '#efeee8', .5),
      cbPorch(.33, .47, 1.2, 'none', 0, { railing: [0, 1], railPattern: 'open', colour: '#222222', concreteColour: '#a19e96' }),
      { ...cbSash(.62, 1.5, null, .85, 1.35), panes: [2, 1] }, cbSash(.86, .85, null, .85, 1.35), cbDrain(.01), cbDrain(.99),
      ...cbLights('left', [.5]), cbSash(.45, .85, null, .85, 1.35, 'right')],
    planting: [cbShrub(.08, 1.2, 1.0, 'front', '#3f6a2c', .8), cbShrub(.26, 1.0, .9, 'front', '#466f30', .8),
      cbShrub(.62, 2.6, 1.1, 'front', '#3f6a2c', .9), cbShrub(.92, 1.6, 1.1, 'front', '#3f6a2c', .9)],
  }],
  // Pale yellow vinyl cottage under a brown shingle side gable: two sashes on
  // the street wall and a stained wood stoop with steps at the north end; a
  // small sash in the north gable (4158, 4161, 4163).
  [1002726996, [4158, 4161, 4163], {
    style: cbSiding('#ebe3bf', '#94897d'),
    fit: cbBase(.5, '#a19e96'),
    add: [cbDoor(.12, '#efeee8', .5), cbPorch(.02, .24, 1.6, 'none', 0, { railing: [0, 1], colour: '#6b4a35', deckColour: '#6b4a35',
        balusterColour: '#6b4a35', stepAt: .5 }),
      cbSash(.42, .85, null, .9, 1.3), cbSash(.66, .85, null, .9, 1.3), cbSash(.88, .85, null, .9, 1.3),
      cbSash(.5, .6, null, 1.1, .9, 'left'), ...cbLights('right', [.5]), cbDrain(.01), cbDrain(.99)],
  }],
]);

// ---- Jackson Street west of Easton (the 4191-4194 position, x 494).
// South side (front to the north, u = 0 at the east end).
cbSurvey('Jackson Street', [494.41, 1739.08], [
  // Slate-blue lap-sided two-storey under a low dark grey hip: three sashes
  // with white pediment heads upstairs, a full hipped porch on tapered
  // blue-grey columns over grey block piers with white balusters, the door in
  // the middle and railed steps to its east (4191, 4195, 4193).
  [628175089, [4191, 4195, 4193], {
    style: cbSiding('#7c889b', '#4a4d50'),
    fit: { ...cbBase(.8, '#8a8f94', 'block'),
      parts: [cbBox([503.06, 1755.45], [513.26, 1769.18], 234.14, 5.7, 7.4, 'hip', 'ns')] },
    add: [cbPorch(0, 1, 2.3, 'shed', 4, { hipped: true, postWidth: .3, roofRise: .6, colour: '#8a95a6', balusterColour: cbWhite,
        roofColour: '#5a5d60', railing: true, deckColour: '#7d7f80', stepAt: .3, stepRails: true, stepRailColour: '#2b2826',
        postBase: { colour: '#8a8f94', material: 'block', width: .5, height: .9, toGrade: true } }),
      cbSash(.2, .8, null, .9, 1.4), cbDoor(.47, '#e9e6dc', .5), cbSash(.75, .8, null, .9, 1.4),
      cbSash(.2, .8, null, 3.4, 1.4), cbSash(.47, .8, null, 3.5, 1.1), cbSash(.75, .8, null, 3.4, 1.4),
      cbDrain(.01), cbDrain(.99), ...cbLights('right', [.3, .65]), ...cbLights('right', [.3, .65], .75, 3.4, 1.4),
      ...cbLights('left', [.35, .7]), ...cbLights('left', [.35, .7], .75, 3.4, 1.4)],
  }],
  // Painted cream-brick two-storey double house: twin street gables either
  // side of a short recessed bay with the door, segmental-arched sashes up and
  // down and a long dark shed porch on slim posts across the front; its two
  // chimneys are left off to keep the far mesh in budget (4193, 4191).
  [324782170, [4193, 4191], {
    style: { wall: 'brick', wallColour: '#c2b597', roofColour: '#55585b', trim: '#e6dcc4' },
    fit: { ...cbBase(.4, '#9c988f'),
      parts: [cbBox([480.18, 1756.05], [493.38, 1775.17], 234.454, 5.6, 7.8, 'gable', 'ew'),
        cbBox([488.4, 1756.05], [493.38, 1762.0], 234.454, 5.6, 7.1, 'gable', 'ns'),
        cbBox([482.02, 1756.05], [486.8, 1762.0], 234.454, 5.6, 7.1, 'gable', 'ns')] },
    add: [cbPorch(.02, .86, 2.4, 'shed', 5, { postWidth: .14, roofRise: .6, colour: '#e6dcc4', roofColour: '#55585b',
        deckColour: '#8f8a80', stepAt: .45 }),
      ...[.11, .28, .58, .76].flatMap(u => [cbSash(u, .8, null, .9, 1.5), cbSash(u, .8, null, 3.5, 1.4)]),
      cbDoor(.44, '#d9cfb6', .6), cbSash(.44, .7, null, 3.5, 1.3),
      cbDrain(.01),
      ...cbLights('left', [.3, .65]), ...cbLights('left', [.3, .65], .75, 3.5, 1.3)],
  }],
]);

// North side (front to the south, u = 0 at the west end).
cbSurvey('Jackson Street', [494.41, 1739.08], [
  // White vinyl two-storey under a dark grey side gable: a shed porch on
  // three white posts over the middle with the door, a sash either side and
  // two upstairs; a one-storey rear wing stepping out to the east (4194, 4192).
  [883558720, [4194, 4192], {
    style: cbSiding('#efefeb', '#4a4d50'),
    fit: { ...cbBase(.5, '#9c988f'),
      parts: [cbBox([483.17, 1713.6], [492.77, 1722.82], null, 5.6, 7.7, 'gable', 'ew'),
        cbBox([483.17, 1706.35], [494.86, 1713.6], null, 3.0, 4.4, 'gable', 'ew')] },
    add: [cbPorch(.22, .72, 1.9, 'shed', 3, { postWidth: .15, roofRise: .8, colour: cbWhite, roofColour: '#4a4d50', deckColour: '#9a968e',
        stepAt: .5 }),
      cbSash(.12, .85, null, .9, 1.4), cbDoor(.47, '#efefeb', .5), cbSash(.66, .85, null, .9, 1.4),
      cbSash(.2, .85, null, 3.5, 1.3), cbSash(.66, .85, null, 3.5, 1.3), cbDrain(.01), cbDrain(.81),
      ...cbLights('left', [.35, .7]), ...cbLights('left', [.35, .7], .8, 3.5, 1.3), ...cbLights('right', [.6])],
    planting: [cbShrub(.3, 1.4, .9), cbShrub(.6, 1.0, .7)],
  }],
]);

// ---- Wise Street, north side west of 747456903 (front to the south).
cbSurvey('Wise Street', [507.84, 2063.42], [
  // Cream vinyl street-gable cottage: a small gabled entry porch on two white
  // posts with wood steps and a planted bed, a horizontal sash west of it and
  // sashes down the west wall (4137, 4142, 4145).
  [970409190, [4137, 4142, 4145], {
    style: cbSiding('#e8e1c8', '#7b7f80'),
    fit: cbBase(.5, '#9c988f'),
    add: [cbPorch(.52, .88, 1.6, 'gable', 2, { postWidth: .14, roofRise: 1.0, gableSiding: true, colour: cbWhite, deckColour: '#8a6a4f',
        stepAt: .5 }),
      { ...cbSash(.28, 1.2, null, 1.1, .9), panes: [2, 1] }, cbDoor(.7, '#efeee8', .5), cbSash(.9, .55, null, 1.2, .8),
      cbVent(.5, 3.6, 'front', .4, .35), cbDrain(.01), cbDrain(.99),
      ...cbLights('left', [.2, .45, .7], .8, 1.0, 1.1), ...cbLights('right', [.3, .65], .8, 1.0, 1.1)],
    planting: [cbShrub(.35, 2.4, .5, 'front', '#5a7a38', .6), cbShrub(.12, 1.0, .9, 'left', '#4a6a31', .7)],
  }],
]);

// ---- Ann Street at Vine: the corner house north of Ann (front to the south).
cbSurvey('Ann Street', [408.81, 2037.2], [
  // Pale blue-grey two-storey Queen Anne under light grey shingles: a hip
  // with a street gable on the east carrying an arched attic light over a
  // paired sash, a lower set-back west block, and a hipped porch wrapping the
  // south-east corner on white columns over grey piers, with white
  // balusters, a lattice skirt and railed centre steps (4160, 4157, 4159).
  [772581491, [4160, 4157, 4159], {
    style: cbSiding('#a9b6c6', '#9ea2a4'),
    fit: { ...cbBase(.8, '#8f9396', 'block'),
      parts: sections(1.5642, 240.25, [415.48, 2018.63, 10.5, 11.3, 6.2, 10.4, 'hip', 'd'], [408.62, 2016.32, 6, 6.6, 6.2, 8.7, 'hip'], [416.45, 2021.52, 5, 5.7, 6.2, 9.2, 'gable', 'd']) },
    add: [cbPorch(.33, 1, 2.6, 'shed', 4, { hipped: true, postWidth: .28, roofRise: .7, colour: cbWhite, roofColour: '#9ea2a4',
        railing: true, deckColour: '#8f9396', skirt: 'lattice', skirtColour: cbWhite, stepAt: .58, stepRails: true,
        stepRailColour: cbWhite, postBase: { colour: '#8f9396', material: 'block', width: .5, height: .9, toGrade: true } }),
      cbPorch(0, .5, 2.4, 'shed', 2, { face: 'right', hipped: true, postWidth: .28, roofRise: .7, colour: cbWhite, roofColour: '#9ea2a4',
        deckColour: '#8f9396', skirt: 'lattice', skirtColour: cbWhite }),
      cbSash(.165, 1.3, null, .9, 1.2), cbSash(.44, .8, null, 3.7, 1.3),
      cbSash(.48, .85, null, .9, 1.4), cbDoor(.66, '#efeee8', .5), cbSash(.88, .85, null, .9, 1.4),
      cbSash(.675, .8, null, 3.6, 1.35), cbSash(.785, .8, null, 3.6, 1.35),
      { ...cbGableLight(.727, .8, 6.25, 1.2), arched: true }, cbDrain(.01), cbDrain(.99),
      ...cbLights('right', [.3, .65], .8, 3.6, 1.3), ...cbLights('left', [.35, .7], .8, 3.6, 1.3)],
    outline: [[405.8, 2013.24], [420.5, 2013.14], [420.57, 2024.04], [410.47, 2024.11], [410.44, 2019.51], [405.84, 2019.54]],
  }],
]);

// Not fitted (seen in the round-two library, left to the scan or a later pass):
// 27977133 (Clay north, a vacant lawn in 4122 and 4123); 823000607 and
// 823003121 (behind the Herriman cottages, not visible in 3076 to 3081);
// 779172519 and 370373469 (washington-south.js models them); 88011048
// (cherry-first-christian.js forecourt wing); 646315673 and 317673055 (behind trees in
// 4153 and 4163); 693825219 (only its carport end in 4151 and 4154).

export const dec20bCentralSouthIds = [...cbHomes.keys()];

export const dec20bCentralSouthPass = {
  name: 'central Chillicothe south of the split (round two)',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const spec = cbHomes.get(b.id);
    if (!spec) return b;
    const height = spec.fit?.foundation?.height;
    const datum = b.roofParts?.[0]?.datum;
    const floor = spec.fit?.floor ?? (Number.isFinite(height) && Number.isFinite(datum) ? +(datum + height).toFixed(2) : undefined);
    return cbApplyStreetFit(b, { ...spec, ...(floor !== undefined ? { fit: { ...spec.fit, floor } } : {}) });
  },
};
