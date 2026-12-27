// North and edge homes: 10th, Kennedy, Elm, Harvest, Springhill, Locust, Thompson, fitted to Chillicothe Street References (December 20 pass).
// The first listed view of each building is the principal photo it was compared
// against in a render from the same position. Measured outlines, roof parts and
// front bearings are kept; u runs from the viewer's left while facing each wall
// (left wall: from the back corner, right wall: from the front corner). Opening
// positions were found by casting the photo's pixel rays onto the measured walls.
import { frontage as nFrontage, applyStreetFit as nApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, boards, sash as kitSash, lights, stack } from './photo-kit.js';

const { white: nWhite, sash: nSash, door: nDoor, lamp: nLamp, drain: nDrain, porch: nPorch,
  picture: nPicture, bed: nBed, bush: nBush } = nFrontage;

const nSiding = (wallColour, roofColour, trim = nWhite) => ({ wall: 'siding', wallColour, roofColour, trim });
const nBrick = (wallColour, roofColour, trim = nWhite) => ({ wall: 'brick', wallColour, roofColour, trim });
const nMetal = (wall, wallColour, roofColour, trim = nWhite, metalPanelWidth = .45) =>
  ({ wall, wallColour, roofColour, trim, roofMaterial: 'metal', metalPanelWidth });
const nBase = (height, colour = '#a19d94', material = 'concrete') => ({ foundation: { height, material, colour } });
const nShut = (window, shutters) => ({ ...window, shutters });
const nLights = (face, us, w = .86, y = .9, h = 1.2, shutters = null) => us.map(u => nSash(u, w, shutters, y, h, face));
// Overhead door: panels across and up from its size.
const nOverhead = (u, w, h = 2.1, face = 'front', colour = '#f1f0eb', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.max(3, Math.round(h / .53))], ...options });
const nVent = (u, y, face = 'front', w = .45, h = .45, colour = nWhite) => ({ kind: 'gable-vent', face, u, y, w, h, colour });
const nMeter = (u, face = 'front') => ({ kind: 'service-meter', u, face });
const nFlood = (u, face = 'front', y = 2.3) => ({ kind: 'wall-floodlights', u, face, y });
// Chimney at a measured world position; height above the datum of the scan.
const nStack = (pos, datum, height, w = .62, d = .56, colour = '#8c4a3a', material = 'brick') =>
  ({ kind: 'chimney', pos, datum, height, w, d, material, colour, capColour: '#8f8b84' });
const nPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const nWalk = (path, w = 1.0, material = 'concrete') => nPave(path, path.map(() => w), material);
const nDrive = (path, width, material = 'concrete') => nPave(path, path.map(() => width), material);
const nHedge = (u, w, h, out, colour = '#4a6630', face = 'front') => ({ kind: 'hedge', face, u, w, h, out, colour });
// A fence run as two-point segments (the yard builder draws one panel line per feature).
const nFenceRun = (path, height, colour, finish) => path.slice(1).map((p, i) =>
  ({ kind: 'board-fence', path: [path[i], p], height, colour, ...(finish ? { finish } : {}) }));
const nWainscot = (face, u0, u1, y1, colour, material = 'metal') => ({ kind: 'cladding', face, u0, u1, y0: -.08, y1, colour, material });

const nHomes = new Map();
function nSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (nHomes.has(id)) throw new Error('dec20 north: ' + id + ' listed twice');
    nHomes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// ------------------------------------------------------------- Harvest Drive
// Far-north subdivision; the drive bends here, so fronts face south-south-west.

// From the 3640/3641 position, west end.
nSurvey('Harvest Drive', [590.76, -1616.33], [
  // Tan-orange brick hip-roof ranch under brown shingles with a dark brown
  // fascia. The west wing stands forward: one sash and the electric meter
  // over a white-painted basement wall with a basement light; three narrow
  // sashes down its east return. Behind them a concrete patio, a sash, the
  // white storm door and a second sash, then two white single overhead doors
  // and a lantern on the garage end; a vent cupola on the garage roof (3641, 3638).
  [158632266, [3641, 3638, 3640], {
    style: nBrick('#a8714f', '#7d5a48', '#efefea'),
    fit: { ...nBase(.5, '#e4e2dc'), parts: sections(1.8275, 249.84, [582.91, -1639.92, 11.2, 13.8, 2.8, 4.75, 'hip', 'd'], [596.18, -1639.07, 6.9, 9.1, 2.8, 4.25, 'hip', 'd'], [591.23, -1641.66, 5.2, 5.4, 2.7, 3.6]), roofOutline: [[579.25, -1648.01], [590.08, -1645.17], [589.98, -1644.78], [593.85, -1643.77], [594.0, -1644.35], [600.68, -1642.59], [598.37, -1633.79], [591.69, -1635.54], [592.48, -1638.54], [588.61, -1639.56], [586.58, -1631.82], [575.75, -1634.66]] },
    add: [nMeter(.22), nDrain(.475), nSash(.171, .8, null, 1.0, 1.15), nSash(.374, .8, null, 1.0, 1.15),
      { kind: 'window', u: .3, w: .55, y: -.42, h: .32, face: 'front', style: 'double-hung', panes: [1, 1] },
      nSash(.15, .55, null, 1.0, 1.15, 'right'), nSash(.24, .55, null, 1.0, 1.15, 'right'), nSash(.33, .5, null, 1.0, 1.15, 'right'),
      nSash(.598, .55, null, .95, 1.1), { ...nDoor(.644, '#efefea', .4), w: .82 }, nSash(.689, .5, null, .95, 1.1),
      nDrain(.712), nOverhead(.789, 2.5), nOverhead(.922, 2.5), nLamp(.855), nDrain(.985),
      nStack([593.4, -1638.9], 249.413, 5.1, .42, .42, '#a0714f'),
      stack([580.5, -1644.89], 249.84, 5, '#a0714f', 1.3, .8)],
    driveway: nDrive([[593.6, -1621.5], [593.6, -1627.5], [593.6, -1633.0]], 6.2),
    outline: [[579.61, -1647.4], [589.47, -1644.81], [589.37, -1644.42], [599.91, -1641.66], [598.01, -1634.4], [592.21, -1635.93], [592.99, -1638.93], [588.25, -1640.17], [586.22, -1632.43], [576.36, -1635.02]],
  }],
  // Not a house: a detached cream vinyl two-bay garage under a brown hip
  // roof with red-brown gutters. The street wall has a 3.5 m white overhead
  // door, a floodlight and blank siding; a single white door at the front of
  // the west wall with a narrow window behind it (3640).
  [263384232, [3640, 3641], {
    kind: 'garage', from: 'house',
    style: nSiding('#dcd2b4', '#86604c', '#e6dcc0'),
    fit: { ...nBase(.12, '#a7a398'), blankFaces: ['right', 'back'] },
    add: [nDrain(.12), nFlood(.47), nOverhead(.683, 3.4, 2.15, 'front', '#f2f1ec'), nDrain(.95),
      { ...nSash(.5, .35, null, .9, 1.15, 'left'), panes: [1, 1] }, nOverhead(.82, 2.3, 2.1, 'left', '#f2f1ec'), nDrain(.99, 'left')],
    driveway: nDrive([[602.5, -1620.0], [602.5, -1625.4]], 4.0, 'gravel'),
  }],
]);

// From the 3644 position, opposite the blue-grey ranch.
nSurvey('Harvest Drive', [620.81, -1616.97], [
  // Blue-grey lap-sided ranch, gable end to the drive under dark grey
  // shingles with a louvred vent. A single white raised-panel overhead
  // door with a light over it, the meter and a white-shuttered sash in the
  // gable wall; a shuttered sash at the front of the west wall and a
  // white-railed porch at its back; a stained deck along the east wall (3644, 509).
  [966093582, [3644, 509, 3640], {
    style: nSiding('#7c8ea3', '#5d6163'),
    fit: nBase(.3, '#9e9b94'),
    add: [nOverhead(.296, 2.55, 2.1, 'front', '#f2f2ee'), { ...nLamp(.30), y: 2.35 }, nMeter(.493),
      nShut(nSash(.69, .85, null, .95, 1.2), '#f2f2ee'), nVent(.5, 3.75, 'front', .6, .4, '#8b9094'),
      nShut(nSash(.93, .8, null, .95, 1.2, 'left'), '#f2f2ee'), nDrain(.995, 'left'),
      nPorch(.08, .42, 2.0, 'none', 0, { face: 'left', railing: true, colour: '#f2f2ee', deckColour: '#a39c90' }),
      nSash(.3, .9, null, .95, 1.2, 'right'), nSash(.62, .9, null, .95, 1.2, 'right'),
      nPorch(.4, .75, 2.6, 'none', 0, { face: 'right', railing: true, colour: '#5d4436', deckColour: '#6f5444' })],
    driveway: nDrive([[635.6, -1620.0], [636.0, -1625.0], [636.3, -1629.0]], 3.6, 'gravel'),
  }],
]);

// From the 3650 position, south-west of the house.
nSurvey('Harvest Drive', [710.31, -1619.29], [
  // Dark red-brown brick ranch, charcoal shingle hip roof, white gutters and
  // black shutters. West end: two shuttered sashes over the air conditioner;
  // south wall: two shuttered sashes, a downspout and a wide four-light
  // window with a wreath (the rest is behind the trees and shrubs, the door
  // estimated). East end: three shuttered sashes over a stained deck with
  // steps at the south end; a broad brick chimney on the north slope (3650, 3652, 3654).
  [556320157, [3650, 3652, 3654], {
    style: nBrick('#7a4838', '#545658'),
    fit: nBase(.3, '#9d998f'),
    add: [nShut(nSash(.548, .82, null, .95, 1.2, 'left'), '#1f2328'), nShut(nSash(.908, .82, null, .95, 1.2, 'left'), '#1f2328'),
      nDrain(.995, 'left'), nDrain(.065),
      nShut(nSash(.14, .8, null, .95, 1.2), '#1f2328'), nShut(nSash(.323, .78, null, .95, 1.2), '#1f2328'),
      nDrain(.456), { ...nShut(nSash(.552, 1.9, null, .95, 1.2), '#1f2328'), panes: [4, 1] },
      { ...nDoor(.76, '#efefea', .4), w: .9 }, nSash(.88, .9, null, .95, 1.2),
      nShut(nSash(.185, .85, null, .95, 1.2, 'right'), '#1f2328'), nShut(nSash(.47, .85, null, .95, 1.2, 'right'), '#1f2328'),
      nShut(nSash(.77, .85, null, .95, 1.2, 'right'), '#1f2328'), nDrain(.9, 'right'),
      nPorch(.0, .98, 3.2, 'none', 0, { face: 'right', railing: true, colour: '#6e3e30', deckColour: '#7b4a39', stepAt: .12 }),
      nStack([746.6, -1645.6], 251.867, 6.3, 1.6, .9, '#7b4335')],
    planting: [nBush(.2, 1.2, .9, '#4b6a31', .8), nBush(.43, 1.4, 1.0, '#4b6a31', .9), nBush(.72, 1.0, .8, '#4b6a31', .8)],
  }],
]);

// From the 3666 position, east end of the drive.
nSurvey('Harvest Drive', [878.16, -1691.55], [
  // Tan vinyl ranch under a steep green-grey shingle side gable that runs
  // down over a full-width porch on nine dark brown posts, with a white
  // concrete skirt and steps with brown rails to the white door (sidelight,
  // two lanterns). Tall single sashes, a paired window to the right of the
  // door and a railed landing at the east end; circular concrete drive (3666, 3668, 3671).
  [729234625, [3666, 3668, 3671], {
    style: { ...nSiding('#cdb98f', '#6b7468'), porch: 'full', porchPosts: '#5a3a2c', columns: 8 },
    fit: { ...nBase(.4, '#d8d6cf'), outlineWalls: false, roofOutline: [[874.59, -1717.04], [893.96, -1717.35], [893.73, -1731.87], [874.37, -1731.57]] },
    add: [{ kind: 'porch', face: 'front', roof: 'main', depth: 2.4, u0: .05, u1: 1, columns: 8,
        postWidth: .17, colour: '#5a3a2c', postColour: '#5a3a2c', deckColour: '#bdbab2', stepAt: .53, surveyedSupports: true },
      nSash(.157, .95, null, .55, 1.7), nSash(.351, .95, null, .55, 1.7),
      nDoor(.545, '#f2f2ee', .4), { ...nSash(.577, .32, null, .3, 1.75), panes: [1, 3] }, nLamp(.506), nLamp(.602),
      { ...nSash(.675, 1.8, null, .55, 1.7), panes: [2, 2] }, nSash(.848, .8, null, .55, 1.7),
      nSash(.35, .9, null, .9, 1.3, 'left'), nSash(.7, .9, null, .9, 1.3, 'left'), nVent(.5, 4.9, 'left', .5, .6),
      nSash(.35, .9, null, .9, 1.3, 'right'), nSash(.7, .9, null, .9, 1.3, 'right'), nVent(.5, 4.9, 'right', .5, .6)],
    planting: [nBed(.2, 5.0, .9, 6, '#d65a7a', 1.0), nBed(.68, 5.5, .9, 6, '#e8c33a', 1.0)],
    driveway: nDrive([[868.0, -1696.0], [876.0, -1707.5], [884.2, -1709.3], [892.0, -1707.5], [900.0, -1696.0]], 3.4),
    outline: [[874.59, -1717.04], [875.55, -1717.06], [875.52, -1719.46], [893.92, -1719.75], [893.73, -1731.87], [874.37, -1731.57]],
  }],
]);

// From the 4117/3663 position, looking west across the lawn.
nSurvey('Harvest Drive', [857.75, -1691.17], [
  // White steel pole garage, gable end to the drive under a grey standing-seam
  // roof with a cupola: dark grey wainscot, a dark overhead door between two
  // lanterns; the long east wall has the same wainscot (4117, 3663).
  [981059726, [4117, 3663], {
    style: nMetal('metal', '#e9ebea', '#6d7276', '#e9ebea', .91),
    fit: { ...nBase(.1, '#a3a097'), blankFaces: ['left', 'back'] },
    add: [nWainscot('front', 0, 1, 1.0, '#3e4656'), nWainscot('right', 0, 1, 1.0, '#3e4656'),
      nOverhead(.55, 2.7, 2.4, 'front', '#2d2f33'), { ...nLamp(.33), y: 2.2 }, { ...nLamp(.77), y: 2.2 }],
  }],
]);

// ------------------------------------------------ 239th Street and Liv 230

// From the 3606-3609 positions on 239th.
nSurvey('239th Street', [-138.95, -1743.77], [
  // Not a house: a tan steel pole building under a low tan steel gable.
  // The road side is three blank bays split by downspouts; the south gable
  // has a tall white overhead door with a row of three lights, a white
  // nine-lite man door, a slider window and a light under the peak (3606, 3608, 3609).
  [2, [3608, 3606, 3609, 4056], {
    kind: 'garage', from: 'house',
    style: { ...nMetal('metal', '#a89f90', '#a49b8d', '#d3ccbc', .91), form: 'ranch', storeys: 1, details: ['garage-windows'] },
    fit: { ...nBase(.12, '#a5a198'), blankFaces: ['front', 'left', 'back'] },
    add: [...[.005, .333, .667, .995].map(u => ({ ...nDrain(u), colour: '#d3ccbc' })),
      nOverhead(.53, 3.3, 3.6, 'right', '#f1f0ec', { windows: 3 }), { ...nDoor(.72, '#f2f2ee', .9, 'right'), w: .85 },
      { kind: 'window', face: 'right', u: .9, w: .8, y: 1.2, h: .75, style: 'double-hung', panes: [2, 1] }, nFlood(.6, 'right', 4.3)],
  }],
]);

// From the 3826 position on Liv 230.
nSurvey('Liv 230', [611.72, -1080.45], [
  // Not a house: the pale blue welded-steel water standpipe, a plain
  // cylinder with an arched access door at its foot, inside a chain-link
  // fence with a gravel apron (3826, 3824).
  [328123465, [3826, 3824], {
    style: { ...nMetal('metal', '#aec3cf', '#c8d9e3', '#aec3cf', .6), form: 'ranch', storeys: 1, roofMaterial: 'membrane' },
    fit: { ...nBase(.15, '#b8b9b4'), blankFaces: ['left', 'right', 'back'] },
    add: [{ kind: 'door', face: 'front', u: .155, w: .9, h: 2.1, colour: '#aec3cf', style: 'round-arch', archColour: '#aec3cf', plain: true },
      ...nFenceRun([[603.5, -1116.5], [603.5, -1093.6], [637.5, -1093.6], [637.5, -1116.5]], 1.9, '#a5a8a6', 'woven-wire')],
  }],
]);

// From the 4103 position on North Washington, by the far-north turn.
nSurvey('North Washington Street', [425.09, -1515.77], [
  // Listed as a shop but built as a hip-roof ranch: beige vertical siding
  // with maroon shutters, a red brick middle bay with a white door, a
  // shuttered picture window and a shuttered pair behind a low brick
  // planter, and a plain siding end with one shuttered window (4103, 3634).
  [9, [4103, 3634], {
    style: { ...nSiding('#c9c0aa', '#5c5349', '#efede6'), form: 'ranch', shutters: '#6e2f2c' },
    fit: { ...nBase(.2, '#a19c90'), noSign: true },
    add: [{ kind: 'cladding', face: 'front', u0: .363, u1: .703, y0: -.08, y1: 2.9, material: 'brick', colour: '#86483a' },
      nShut(nSash(.095, .7, null, .8, 1.1), '#6e2f2c'), nShut(nSash(.256, .65, null, .8, 1.1), '#6e2f2c'),
      { ...nDoor(.35, '#f1f0ec', .3), w: .86 },
      nShut({ kind: 'window', u: .487, w: 1.5, y: .7, h: 1.2, face: 'front', style: 'double-hung', panes: [3, 2] }, '#6e2f2c'),
      nShut({ ...nSash(.648, 1.1, null, .8, 1.1), panes: [2, 2] }, '#6e2f2c'),
      nShut({ ...nSash(.87, 1.0, null, .8, 1.05), panes: [2, 2] }, '#6e2f2c'), nDrain(.004), nDrain(.996)],
    planting: [nBed(.5, 6, .6, 3, '#e8c84a', 1.3)],
  }],
]);

// ------------------------------------------------------ North Washington Street

// From the 3865 position on Washington, north-east of the offices.
nSurvey('North Washington Street', [232.41, -382.96], [
  // Brick office strip under a dark grey shingle gable (the scan's hip is
  // a gable at both ends) with cast-stone quoins and window heads. East
  // gable: four tall windows and a round vent; the long south front has a
  // walkway on white square columns under the eave with five white entry
  // pediments, glazed white doors and tall windows; lettered boards left
  // blank (3865, 3867, 3868).
  [251, [3865, 3867, 3868], {
    roofType: 'gable',
    style: { ...nBrick('#874a3c', '#5f6264', '#eeeeea'), form: 'commercial' },
    fit: { ...nBase(.15, '#a9a69e'), noSign: true, blankFaces: ['back'] },
    add: [...[.173, .378, .579, .783].map(u => ({ ...nSash(u, .87, null, .9, 1.55), panes: [1, 1], casingColour: '#cfc8b6' })),
      { ...nVent(.5, 4.7, 'front', .5, .5), shape: 'round' },
      ...[[0, .028], [.972, 1]].map(([u0, u1]) => ({ kind: 'cladding', face: 'front', u0, u1, y0: -.08, y1: 4.1, material: 'stone', colour: '#cfc8b6' })),
      { kind: 'cladding', face: 'left', u0: .992, u1: 1, y0: -.08, y1: 4.1, material: 'stone', colour: '#cfc8b6' },
      { kind: 'cladding', face: 'right', u0: 0, u1: .008, y0: -.08, y1: 4.1, material: 'stone', colour: '#cfc8b6' },
      ...[.02, .08, .155, .23, .305, .38, .455, .53, .605, .68, .755, .83, .905].map(u => ({ ...nSash(u, .7, null, .9, 1.55, 'right'), panes: [1, 1],
        casingColour: '#cfc8b6' })),
      ...[[0, .36], [.36, .655], [.655, 1]].map(([u0, u1]) => nPorch(u0, u1, 2.4, 'shed', 4, { face: 'left', postWidth: .3,
        colour: '#f2f2ee', postColour: '#f2f2ee', roofColour: '#5f6264', concreteColour: '#b9b6ad', roofRise: .2, eaveDrop: .35 })),
      ...[[.093, 5.0], [.30, 5.0], [.493, 5.0], [.69, 5.0], [.897, 6.6]].map(([u, w]) =>
        nPorch(u - w / 119.8, u + w / 119.8, 2.6, 'gable', 0, { face: 'left', roofOnly: true, roofRise: 1.5, colour: '#f2f2ee',
          roofColour: '#5f6264', vent: w > 6 ? .55 : undefined })),
      ...[.337, .525, .713, .91].map(u => ({ ...nDoor(u, '#f2f2ee', .3, 'left'), glazedPanel: { sill: .3, tint: .3 } })),
      ...[.175, .212, .27, .37, .406, .464, .585, .638, .749, .843, .882, .939, .977].map(u => ({ ...nSash(u, .9, null, .8, 1.6, 'left'),
        panes: [1, 1], casingColour: '#cfc8b6' }))],
    planting: [nBush(.1, 1.2, .8, '#3f5a2c', .9), nBush(.3, 1.2, .8, '#3f5a2c', .9), nBush(.55, 1.2, .8, '#3f5a2c', .9),
      nBush(.72, 1.2, .8, '#3f5a2c', .9)],
  }],
]);

// -------------------------------------------------------------- 10th Street

// From the 2673/2677 position on 10th Street, east end.
nSurvey('10th Street', [921.39, 1119.18], [
  // Grey vinyl house with black shutters seen along its street side: a
  // shuttered window at the corner, a shuttered window and a white storm
  // door with diamond lights, another shuttered window and a downspout,
  // then a stained wooden deck with steps and railings at a second door;
  // a shuttered window on the north end (2673).
  [793977723, [2673, 2681], {
    style: { ...nSiding('#a7abae', '#8d9692', '#f0f0ec'), shutters: '#1f2226' },
    fit: nBase(.35, '#b5b2aa'),
    add: [nShut(nSash(.63, 1.0, null, .9, 1.25), '#1f2226'),
      nShut(nSash(.07, .9, null, .9, 1.25, 'right'), '#1f2226'), { ...nDoor(.16, '#f1f0ec', .25, 'right'), w: .86 },
      nShut(nSash(.375, .85, null, .9, 1.25, 'right'), '#1f2226'), nDrain(.45, 'right'),
      nPorch(.49, .70, 2.6, 'none', 0, { face: 'right', elevation: .05, railing: true, railPattern: 'open', stepAt: .2,
        deckColour: '#6e4a36', colour: '#6e4a36', postColour: '#6e4a36' }),
      { ...nDoor(.625, '#a23b33', .45, 'right'), w: .86 }],
    planting: [nBed(.25, 5, .8, 3, '#e8c84a', .7)],
  }],
]);

// From the 2678 position on 10th Street.
nSurvey('10th Street', [941.39, 1115.03], [
  // White vinyl story-and-a-half: a front gable with a small louvred vent
  // over a paired window, then a lower wing with the white entry door and
  // one window, under grey-brown shingles; vines on the west corner (2678, 2677).
  [517114029, [2678, 2677, 2682], {
    style: nSiding('#ecebe6', '#9d9282', '#f4f4f0'),
    fit: nBase(.3, '#b6b3ab'),
    add: [nPorch(.40, .70, .3, 'gable', 0, { roofOnly: true, roofRise: 2.4, gableSiding: true, vent: .4,
        colour: '#f4f4f0', roofColour: '#9d9282' }),
      { ...nSash(.515, 1.15, null, .9, 1.3), panes: [2, 2] }, { ...nDoor(.725, '#f1f0ec', .3), w: .86 },
      nSash(.89, .8, null, .95, 1.1)],
  }],
]);

// From the 2359 position on 10th Street (the house's 10th Street side is
// its scanned right wall; the long west side is its back).
nSurvey('10th Street', [655.53, 1117.67], [
  // Victorian cottage in coral-red lap siding with slate-blue trim on a
  // rough limestone foundation, under a grey pyramidal hip with cross
  // gables. The street side has a hip-roofed porch on coral posts with blue
  // railings and steps, a wood-and-glass door and paired windows, and a
  // gabled bay with one window; the long west side has a
  // paired window, a single, a pair and a narrow window under an attic
  // window in its gable (2359).
  [1007709076, [2359, 2651], {
    style: nSiding('#c06a62', '#a3a8ab', '#4d6a8f'),
    fit: { ...nBase(.7, '#cfc9b8', 'stone'), parts: sections(-0.0208, 242.22, [682.82, 1140.99, 15, 12.3, 2.9, 3.7, 'hip'], [683.36, 1140.58, 10.6, 10.6, 3.4, 8.2, 'hip'], [679.02, 1140.97, 4.8, 5.1, 3.2, 5.7, 'gable', 'd'], [678.27, 1136.08, 5, 3.4, 3.2, 5.4], [684.27, 1135.96, 5, 3.4, 3.2, 5.9], [687.08, 1138.8, 4.4, 4.1, 3.2, 5.9, 'gable', 'd']) },
    add: [nPorch(0, .835, 2.4, 'shed', 3, { face: 'right', colour: '#4d6a8f', postColour: '#c06a62', postWidth: .16,
        roofColour: '#a3a8ab', railing: true, railPattern: 'open', stepAt: .42, deckColour: '#8d6e5c' }),
      { ...nDoor(.79, '#6b4a3a', .55, 'right'), w: .9 }, nSash(.58, .75, null, .8, 1.45, 'right'), nSash(.64, .75, null, .8, 1.45, 'right'),
      { ...nSash(.92, .75, null, .85, 1.3, 'right'), frame: '#4d6a8f' },
      nDrain(.01, 'back'), nDrain(.68, 'back'),
      { ...nSash(.25, 1.7, null, .75, 1.35, 'back'), panes: [2, 2], frame: '#4d6a8f' },
      { ...nSash(.39, .85, null, .85, 1.2, 'back'), frame: '#4d6a8f' },
      { ...nSash(.56, 1.5, null, .8, 1.3, 'back'), panes: [2, 2], frame: '#4d6a8f' },
      { ...nSash(.70, .6, null, .85, 1.2, 'back'), frame: '#4d6a8f' },
      { kind: 'window', face: 'back', u: .49, w: .55, y: 4.0, h: .8, gable: true, style: 'double-hung', panes: [1, 2], frame: '#4d6a8f' }],
  }],
]);

// ------------------------------------------------------------ 15th Terrace

// From the 0737-0740 position on 15th Terrace.
nSurvey('15th Terrace', [750.82, 609.15], [
  // Cream vinyl raised ranch (its grey shingle roof is left as the scan's
  // flat top: the skewed outline takes no simple roof part); its north end shows two dark brown tuck-under overhead doors with a
  // lantern between, two brown-shuttered windows above, and a lower west
  // wing behind the yard maples (0738, 0739).
  [565001791, [738, 739], {
    style: { ...nSiding('#e2d9bd', '#8a8c88', '#f1eee4'), form: 'raised-ranch', storeys: 2, shutters: '#5a3a2c' },
    fit: nBase(.3, '#b2aea4'),
    add: [nOverhead(.495, 2.6, 2.1, 'left', '#4e3a2e'), nOverhead(.755, 2.6, 2.1, 'left', '#4e3a2e'), nLamp(.645, 'left'),
      nShut({ ...nSash(.545, .95, null, .9, 1.1, 'left'), panes: [2, 2] }, '#5a3a2c'),
      nShut({ ...nSash(.86, .95, null, .9, 1.1, 'left'), panes: [2, 2] }, '#5a3a2c')],
  }],
]);

// ------------------------------------------------------- Springhill west end

// From the 2227 position on Springhill Street.
nSurvey('Springhill Street', [207.79, 1166.28], [
  // White lap-sided two-storey (the rule had it brick) behind yard maples:
  // black-shuttered windows on both floors with a paired upper window, a
  // small hood over a lower window by the corner, and a lower east wing
  // with two windows and a small attic window; a wooden ramp runs off to
  // the east (2227, 2224, 2226).
  [902, [2227, 2224, 2226], {
    style: { ...nSiding('#e4e6e3', '#8c918f', '#f2f2ee'), shutters: '#1d1f22' },
    // The street wall runs under all three roof sections; each piece stops at its own eave.
    // The two-storey block's gable reaches the street wall (its scan stops 0.2 m short).
    fit: { ...nBase(.6, '#c4c2bb'), wallEaves: 'split', parts: sections(1.6022, 238.9, [211.08, 1140.15, 8.6, 12.8, 5.5, 8.1, 'gable', 'd', { stepWalls: true }], [218.51, 1140.94, 7.3, 11.9, 3, 6.05], [205.55, 1139.53, 3.9, 9.3, 4, 7.2, 'gable', 'w', { eaves: [4.0, 6.0], ridgeAt: [204.84, 1141.46], stepWalls: true }], [205.23, 1145.12, 3.6, 2.5, 3, 4.3, 'shed', 'w', { eaves: [4.3, 3.0] }]), roofOutline: [[203.75, 1134.82], [206.95, 1134.92], [206.99, 1133.62], [215.58, 1133.89], [215.55, 1134.89], [222.35, 1135.11], [221.97, 1147.0], [203.39, 1146.32]] },
    add: [nSash(.065, .8, null, 1.0, 1.15),
      nShut(nSash(.27, .8, null, 3.9, 1.2), '#1d1f22'), nSash(.345, .75, null, 3.9, 1.2), nSash(.395, .75, null, 3.9, 1.2),
      nShut(nSash(.49, .7, null, 3.9, 1.2), '#1d1f22'),
      nShut(nSash(.27, .8, null, 1.0, 1.25), '#1d1f22'), nShut(nSash(.32, .75, null, 1.0, 1.25), '#1d1f22'),
      nSash(.5, .75, null, 1.0, 1.15), nSash(.7, .8, null, 1.0, 1.2), nSash(.8, 1.1, null, 1.0, 1.2),
      nDrain(.17)],
    outline: [[204.13, 1135.33], [207.23, 1135.43], [207.27, 1134.03], [215.27, 1134.28], [215.24, 1135.28], [221.94, 1135.49], [221.59, 1146.49], [203.8, 1145.93]],
  }],
]);

// ------------------------------------------------------------ Magnolia Street

// From the 0373/0374 position on Magnolia Street.
nSurvey('Magnolia Street', [-2497.93, 1636.56], [
  // Split-level in khaki-cream lap siding and red-brown brick: the siding
  // upper storey overhangs a white double garage door and a recessed dark
  // entry; the brick section has the white storm door, a paired window
  // above a low window, and a brick stoop with steps; two upper windows over
  // the garage (0374, 0373).
  [1832149361, [374, 373], {
    style: nSiding('#c9c2a2', '#7a6858', '#f2f0e8'),
    fit: nBase(.25, '#b1ada4'),
    add: [nOverhead(.315, 4.75, 2.1, 'front', '#efefea'), { ...nDoor(.495, '#3e3a36', .4), w: .9 },
      { kind: 'cladding', face: 'front', u0: .546, u1: .885, y0: -.08, y1: 5.2, colour: '#7a4a3c', material: 'brick' },
      nSash(.265, 1.0, null, 2.9, 1.0), nSash(.42, .9, null, 2.9, 1.0),
      { ...nDoor(.575, '#f1f0ec', .4), w: .9 },
      { ...nSash(.735, 1.5, null, 2.8, 1.0), panes: [2, 2] }, { ...nSash(.735, 1.5, null, .9, .65), style: 'picture' }],
  }],
]);

// ------------------------------------------------------- Summit and Dorney

// From the 0449 position on Summit Drive (photo heading corrected about 2 degrees).
nSurvey('Summit Drive', [-2507.87, 1570.17], [
  // Pale grey vinyl hip ranch under tan shingles on a white-painted base.
  // From the left: a black-shuttered pair, a second shuttered pair, the white
  // storm door under a lantern, a black-shuttered triple and, past a white
  // corner board, a double white overhead door; low shrubs at the walk (0449).
  [1826975602, [449, 452], {
    style: { ...nSiding('#adb2b8', '#a8968a', '#f0f0ec'), shutters: '#2b2f34' },
    fit: nBase(.25, '#d9d8d3'),
    add: [nWainscot('front', 0, .686, .62, '#d9d8d3', 'stucco'),
      nShut({ ...nSash(.047, 1.1, null, .95, 1.15), panes: [2, 2] }, '#2b2f34'),
      nShut({ ...nSash(.227, 1.2, null, .95, 1.15), panes: [2, 2] }, '#2b2f34'),
      { ...nDoor(.37, '#eeeeea', .3), w: .86 }, nLamp(.398),
      nShut({ kind: 'window', u: .53, w: 2.3, y: .95, h: 1.15, face: 'front', style: 'double-hung', panes: [3, 2] }, '#2b2f34'),
      nOverhead(.85, 4.9, 2.1, 'front', '#f2f2ee'), nDrain(.004), nDrain(.996)],
    planting: [nBush(.41, 1.1, .8, '#3f5a2c', .9), nBush(.455, 1.0, .75, '#4a6630', .9),
      nBush(.6, .9, .7, '#3f5a2c', .9), nBush(.65, .9, .7, '#3f5a2c', .9)],
  }],
]);

// From the 0089 position on Dorney Drive, between the two houses.
nSurvey('Dorney Drive', [-426.97, 538.89], [
  // White vinyl hip ranch under grey shingles with black shutters. A
  // projecting front gable holds a shuttered pair and, at its right edge,
  // the white storm door under a small porch on one white post; the main
  // wall behind has a narrow window, a shuttered pair and a shuttered
  // single; two windows and a basement window down the west side (0089).
  [578, [89, 92], {
    style: { ...nSiding('#e9e9e4', '#8f908b', '#f3f3ef'), shutters: '#25282c' },
    fit: nBase(.3, '#c9c7c0'),
    add: [nShut({ ...nSash(.40, 1.15, null, .9, 1.2), panes: [2, 2] }, '#25282c'),
      { ...nDoor(.555, '#efefeb', .35), w: .86 },
      nPorch(.62, .665, 1.2, 'shed', 1, { colour: '#f3f3ef', postColour: '#f3f3ef', roofColour: '#8f908b', postWidth: .14 }),
      nSash(.645, .55, null, .9, 1.2),
      nShut({ ...nSash(.71, 1.2, null, .9, 1.2), panes: [2, 2] }, '#25282c'),
      nShut(nSash(.895, .8, null, .9, 1.2), '#25282c'), nDrain(.995),
      nSash(.40, .8, null, .95, 1.1, 'right'), nSash(.59, .8, null, .95, 1.1, 'right'),
      { kind: 'window', u: .40, w: .8, y: -.35, h: .32, face: 'right', style: 'double-hung', panes: [1, 1] }],
  }],
  // Raised ranch: beige vinyl over a red-brown brick lower storey, under
  // grey-tan shingles. The street wall shows a black-shuttered sash over a
  // wide basement window; the east end is red brick to the eaves; the rest
  // is behind the yard trees (0089, 0090).
  [584, [89, 90], {
    style: { ...nSiding('#cbc3ad', '#a29a8c', '#f0efe9'), shutters: '#2c3035' },
    fit: nBase(.2, '#8a8579'),
    add: [nWainscot('front', 0, 1, 1.05, '#83493a', 'brick'), nWainscot('left', 0, 1, 4.1, '#83493a', 'brick'),
      nShut(nSash(.394, .85, null, 1.45, 1.15), '#2c3035'),
      { kind: 'window', u: .29, w: 1.3, y: .1, h: .55, face: 'front', style: 'double-hung', panes: [2, 1] }],
  }],
]);

// From the 0161 position on Belair Drive.
nSurvey('Belair Drive', [-2400.8, 1495.62], [
  // Brown vertical-board (T1-11) ranch under tan-brown shingles with brown
  // trim. Its west gable end shows a tall narrow window and a wide window
  // over an air-conditioner; the front is behind the yard oak (0161, 0158).
  [1952273832, [161, 158], {
    style: { wall: 'wood', wallColour: '#7a4b33', roofColour: '#9a8170', trim: '#6e4430' },
    fit: nBase(.25, '#a29d93'),
    add: [nSash(.355, .5, null, .55, 1.65, 'left'), { ...nSash(.80, 1.0, null, 1.0, .95, 'left'), panes: [2, 1] }],
  }],
]);

// ------------------------------------------------------- Lakeview Terrace

// From the 0770/0771 position at the Lakeview Terrace bend.
nSurvey('Lakeview Terrace', [1089.91, 126.35], [
  // Brown brick duplex villa under tan shingles facing the terrace (its
  // east side). Each end block has a brick front gable with a round vent over
  // a pair of almond single overhead doors split by a brick pier, a lantern
  // and a downspout; between them, two small brick gables over arched
  // windows behind a clipped boxwood row (0771, 0770).
  [106482103, [771, 770], {
    style: nBrick('#7e6857', '#a39686', '#ece8df'),
    fit: nBase(.15, '#a8a49a'),
    add: [...[[.003, .288], [.712, .997]].map(([u0, u1]) => nPorch(u0, u1, .35, 'gable', 0, { face: 'left', roofOnly: true,
        roofRise: 1.9, gableSiding: true, vent: .55, colour: '#ece8df', roofColour: '#a39686' })),
      nPorch(.30, .47, 1.1, 'gable', 0, { face: 'left', roofOnly: true, roofRise: 1.1, gableSiding: true, colour: '#ece8df', roofColour: '#a39686' }),
      nPorch(.49, .66, .35, 'gable', 0, { face: 'left', roofOnly: true, roofRise: 1.5, gableSiding: true, colour: '#ece8df', roofColour: '#a39686' }),
      ...[.062, .19, .776, .908].map(u => nOverhead(u, 2.75, 2.15, 'left', '#e4dccf')),
      ...[.40, .57].map(u => ({ kind: 'window', face: 'left', u, w: .95, y: .7, h: 1.35, style: 'arched', archRise: .3, panes: [2, 3] })),
      { ...nLamp(.70, 'left') }, nLamp(.97, 'left'), nLamp(.27, 'left'),
      nDrain(.31, 'left'), nDrain(.65, 'left'), nDrain(.985, 'left')],
    planting: [nHedge(.48, 4.0, .8, .7, '#3f6a2c', 'left')],
  }],
]);

// ------------------------------------------------------- Lakeview Village

// Roof sections for the villa row in its own frame: u along the row from
// the scan's roof centre (heading 0.946), v toward the street. Heights are
// metres above the scan datum. The scan's single hip (eave 4.8 m) misses the
// garage gables; the photos show one storey, eaves about 2.8 m.
const nVillaAt = (u, v) => [1220.8 + Math.sin(.946) * u + Math.cos(.946) * v, -882.9 - Math.cos(.946) * u + Math.sin(.946) * v];
const nVillaPart = (u0, u1, v0, v1, eave, ridge, type = 'gable', across = true) => ({
  c: nVillaAt((u0 + u1) / 2, (v0 + v1) / 2), w: u1 - u0, d: v1 - v0, angle: .946, heading: 'compass', continuous: true,
  type, eave, ridge, datum: 236.723, ridgeDir: across ? .946 + Math.PI / 2 : .946,
});
const nVillaRoofs = [
  nVillaPart(-20.35, 20.3, -6.4, 7.1, 2.8, 5.9, 'hip', false),
  ...[[-20.5, -11.6, 17.75], [-8.05, .56, 17.44], [2.4, 10.05, 17.35], [15.2, 22.95, 17.7]].map(([u0, u1, v1]) =>
    nVillaPart(u0, u1, 6.6, v1, 2.8, 5.0)),
  nVillaPart(.62, 2.3, 6.6, 10.4, 2.8, 3.5),
  nVillaPart(-24.58, -20.4, 2.3, 7.7, 2.6, 3.7, 'hip', false),
  ...[[-15.5, -9.7, -9.88], [-5.8, .37, -10.1], [3.96, 10.3, -10.25], [13.87, 20.2, -10.18]].map(([u0, u1, v0]) =>
    nVillaPart(u0, u1, v0, -6.35, 2.5, 3.6, 'hip', false)),
];

// From the 3800 position in the Lakeview Village court (photo headings
// here read about 5 degrees right of the outline; positions corrected).
nSurvey('Lakeview Village', [1230, -850.99], [
  // A row of four attached one-storey brick villas, not a blank block. Each
  // unit has a street-facing brick garage gable with a round medallion vent
  // over an almond double overhead door between two lanterns; between the
  // garages, recessed cream vinyl entries with a window and a white door,
  // under brown-grey shingles (3800, 3806, 3803, 1021).
  [929684237, [3800, 3806, 3803, 1021], {
    style: { ...nBrick('#8a4d3c', '#6f655d', '#efede6'), roof: 'hip', form: 'ranch' },
    fit: { ...nBase(.2, '#a9a59b'), noSign: true, parts: nVillaRoofs, blankFaces: ['back'] },
    add: [...[[.18, .085, .274], [.437, .346, .528], [.646, .565, .727], [.916, .832, 1]].flatMap(([u, u0, u1]) => [
        nOverhead(u, 4.9, 2.15, 'front', '#e8e1cf'), nLamp(u - .062), nLamp(u + .062),
        { ...nVent(u, 3.75, 'front', .62, .62, '#5d4a3e'), shape: 'round' }, nDrain(u0 + .006), nDrain(u1 - .006)]),
      ...[[.274, .346], [.727, .831]].map(([u0, u1]) => ({ kind: 'cladding', face: 'front', u0, u1, y0: -.08, y1: 2.8,
        material: 'siding', colour: '#dbd3bd' })),
      nSash(.293, .9, null, .9, 1.25), { ...nDoor(.327, '#f1f0ec', .35), w: .9 },
      nSash(.752, .9, null, .9, 1.25), { ...nDoor(.79, '#f1f0ec', .35), w: .9 }],
    planting: [nBed(.31, 3.0, .9, 3, '#d8504a'), nBed(.78, 4.2, .9, 3, '#e6b84a'), nBush(.555, .9, .7, '#3f5a2c', .6)],
  }],
]);

// ------------------------------------------- Sunnyview, Springhill, Kennedy

// From the 0488 position on Sunnyview Drive.
nSurvey('Sunnyview Drive', [-2600.07, 1578.11], [
  // Beige vinyl two-storey with a front-gable two-car garage thrust toward
  // the street: red brick piers with lanterns either side of a white double
  // overhead door, a round louvred vent in the siding gable; the lower west
  // wing is in shade behind a clipped hedge (0488).
  [1861030459, [488, 487], {
    style: nSiding('#d8d0b8', '#837466', '#f1efe8'),
    fit: { ...nBase(.2, '#a5a196'), parts: sections(-0.0527, 228.25, [-2621.75, 1589.31, 12, 7.8, 5.2, 6.9, 'gable', 'w', { stepWalls: true }], [-2626.75, 1589.57, 12, 2.6, 2.9, 4.6, 'shed', 'w', { eaves: [2.9, 4.6] }], [-2622.5, 1598.86, 7.4, 9.9, 2.7, 4.95], [-2615.63, 1586.78, 7.8, 7.1, 2.85, 4.5, 'gable', 'd']), wallEaves: 'split' },
    add: [...[[.6, .67], [.94, .998]].map(([u0, u1]) => ({ kind: 'cladding', face: 'front', u0, u1, y0: -.08, y1: 2.45,
        material: 'brick', colour: '#8a4535' })),
      nOverhead(.805, 4.9, 2.1, 'front', '#f2f1ec'), nLamp(.645), nLamp(.973), nDrain(.997),
      { ...nVent(.8, 3.45, 'front', .55, .55), shape: 'round' },
      nSash(.2, 1.0, null, .9, 1.2),
      boards('front', 0, .598, -.1, 2.5, '#8d6d60', 'brick'), kitSash(.55, 1, null, 3.7, 1.2, 'right'), kitSash(.47, 1, null, .9, 1.2), ...lights('back', [.2, .5, .8])],
    planting: [nHedge(.42, 3.6, 1.0, .9, '#3f5a2c')],
    outline: [[-2627.25, 1602.81], [-2628.26, 1583.64], [-2612.38, 1582.8], [-2611.98, 1590.49], [-2617.87, 1590.8], [-2617.36, 1602.29]],
  }],
]);

// From the 1078 position on Springhill Street.
nSurvey('Springhill Street', [-17.92, 1169.77], [
  // Not brick: a detached blue-grey vinyl two-car garage with its gable to
  // the alley, one wide white overhead door, white trim and a plain east
  // side with a downspout (1078, 1079).
  [929, [1078, 1079], {
    style: nSiding('#9aa6b5', '#7d736a', '#f0f0ec'),
    fit: { ...nBase(.12, '#a7a59d'), blankFaces: ['right'] },
    add: [nOverhead(.53, 4.9, 2.1, 'front', '#f1f1ed'), nDrain(.975)],
  }],
]);

// From the 2582 position on John F Kennedy Avenue.
nSurvey('John F Kennedy Avenue', [851.91, 1226.99], [
  // Old one-car garage of weathered white boards under a front gable with
  // a dark brown roof edge; a white overhead door with a row of three lights
  // fills the right of the front, the rest is hidden by trees (2582).
  [172039682, [2582, 2586], {
    style: nSiding('#d6d5cc', '#5c4a42', '#d6d5cc'),
    fit: nBase(.1, '#9c9a92'),
    add: [nOverhead(.635, 3.2, 2.2, 'front', '#e4e3dc', { windows: 3 })],
  }],
]);

// ------------------------------------------------------------- Bradley Lane

// From the 0996/0997 position on Bradley Lane.
nSurvey('Bradley Lane', [-660.31, 812.25], [
  // Not a house: a long white steel-sided storage garage under a pale
  // low-pitch metal roof, two grey-white overhead doors in its east side
  // and plain panels beyond, half hidden by trees (0996, 0997).
  [720, [996, 997], {
    kind: 'garage', from: 'house',
    style: nMetal('metal', '#dcdcd5', '#b9bab5', '#dcdcd5', .9),
    fit: { ...nBase(.12, '#a6a49c'), blankFaces: ['back'] },
    add: [nOverhead(.325, 3.0, 2.3, 'front', '#d4d5d0'), nOverhead(.57, 2.9, 2.3, 'front', '#d4d5d0')],
  }],
]);

export const dec20NorthPhotoIds = [...nHomes.keys()];

export function dec20NorthPhotoFit(b) {
  const spec = nHomes.get(b?.id);
  if (!spec || b.fit?.streetReference || b.style?.source === 'seen') return b;
  if (spec.from && b.kind !== spec.from) return b;
  const { kind, from, keepFeatures, roofType, reshape, ...survey } = spec;
  // roofType re-types the scanned roof sections (eaves, ridges and datum kept);
  // reshape adjusts them where the photos show a section reaching a wall.
  const parts = !b.roofParts?.length ? null : reshape ? reshape(b.roofParts)
    : roofType ? b.roofParts.map(p => ({ ...p, type: roofType })) : null;
  const fitted = nApplyStreetFit(b, { keep: keepFeatures ?? (() => false), ...survey,
    ...(parts ? { fit: { ...survey.fit, parts } } : {}) });
  if (fitted === b) return b;
  return kind ? { ...fitted, kind } : fitted;
}

export const dec20NorthPass = {
  name: 'North and edge homes: 10th, Kennedy, Elm, Harvest, Springhill, Locust, Thompson',
  fit: dec20NorthPhotoFit,
};
