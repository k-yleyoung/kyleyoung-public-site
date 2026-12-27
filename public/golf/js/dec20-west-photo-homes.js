// West-side homes (Walnut, Cooper, Monroe, Calhoun, Highland, Grandview and
// the streets between), fitted to Chillicothe Street References in the
// December 20 pass. The first listed view of each building is the principal
// photo it was compared against in a render from the same pano. Measured
// outlines, roof parts and fronts are kept; fit.parts replaces the scanned
// roof only where the photos plainly show another form. u runs from the
// viewer's left while facing each wall (left wall: from the back corner,
// right wall: from the front corner).
import { frontage as dwFrontage, applyStreetFit as dwApplyStreetFit } from './neighborhood-photo-fits.js';
import { porch as kitPorch, three, door as kitDoor, pair, sash as kitSash, stack, lights } from './photo-kit.js';
import { sections } from './photo-kit.js';

const { white: dwWhite, sash: dwSash, door: dwDoor, lamp: dwLamp, drain: dwDrain, porch: dwPorch,
  garage: dwGarage, bed: dwBed, bush: dwBush, picture: dwPicture } = dwFrontage;

const dwSiding = (wallColour, roofColour, trim = dwWhite) => ({ wall: 'siding', wallColour, roofColour, trim });
const dwBrick = (wallColour, roofColour, trim = dwWhite) => ({ wall: 'brick', wallColour, roofColour, trim });
const dwBase = (material, colour, height) => ({ foundation: { height, material, colour } });
const dwPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const dwWalk = path => dwPave(path, path.map(() => 1.0));
const dwDrive = (path, width, material = 'concrete') => dwPave(path, path.map(() => width), material);
const dwShrub = (u, w, h, colour = '#4b6a31', out = .92, face = 'front') => ({ kind: 'shrub', u, w, h, colour, out, face });
const dwArch = (u, w, y, h, face = 'front', rise = .16, frame = '#ebe8de') =>
  ({ kind: 'window', u, w, y, h, face, style: 'arched', archRise: rise, frame, panes: [1, 2] });
const dwSky = (pos, rotation = 0) => ({ kind: 'skylight', pos, w: .75, d: 1.05, rotation });
const dwLights = (face, us, w = .8, y = .95, h = 1.25, shutters = null) => us.map(u => dwSash(u, w, shutters, y, h, face));
const dwVent = (u, y, face = 'front', w = .5, h = .5) => ({ kind: 'gable-vent', face, u, y, w, h, colour: dwWhite });
const dwStack = (pos, aboveRoof, colour = '#8c4a3a', material = 'brick', w = .62, d = .56) => ({ kind: 'chimney', pos,
  aboveRoof, w, d, material, colour, capColour: '#8f8b84' });
// A roof part in world metres: w along compass heading `angle`, d across it.
const dwPart = (type, c, w, d, angle, datum, eave, ridge, ridgeDir = angle) =>
  ({ c, w, d, angle, type, ridgeDir, eave, ridge, datum, continuous: true });

const dwHomes = new Map();
function dwSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (dwHomes.has(id)) throw new Error('dec20 west: ' + id + ' listed twice');
    dwHomes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// ---- Cooper Street, the 1200 block, from the 391-395 position.
dwSurvey('Cooper Street', [-297.21, 1460.63], [
  // Cream lap-sided California bungalow under a terracotta shingle roof,
  // gable end to Cooper: a glazed sun porch across the front under its own
  // bracketed gable (it stands about 3 m ahead of the measured walls), a
  // red brick chimney on the west slope, a cross gable and a gabled side
  // entry on the west side, paired and triple sashes.
  [35206335, [391, 392, 395], {
    style: dwSiding('#efe5c3', '#a85a43', '#f6f3e8'),
    fit: { ...dwBase('concrete', '#b8b2a6', .4), parts: [
      dwPart('gable', [-275.79, 1483.63], 21.74, 10.62, -.12, 238.37, 3.2, 5.95),
      dwPart('gable', [-278.95, 1479.66], 5.2, 5.6, 1.4508, 238.37, 3.2, 5.55)] },
    add: [dwPorch(0, 1, 3.0, 'gable', 4, { colour: '#f6f3e8', postWidth: .2, roofRise: 1.6, gableSiding: true,
        screen: [0, 1], roofColour: '#a85a43', skirtColour: '#efe5c3', concreteColour: '#b8b2a6', stepAt: .88 }),
      dwDoor(.5, '#f2efe4', .45),
      dwSash(.07, .7, null, .95, 1.35, 'right'), dwSash(.115, .7, null, .95, 1.35, 'right'),
      dwSash(.27, .6, null, 1.0, 1.2, 'right'), { ...dwSash(.28, .9, null, 3.45, .55, 'right'), gable: true, panes: [2, 1] },
      dwSash(.41, .6, null, 1.0, 1.2, 'right'), dwDoor(.455, '#f2efe4', .45, 'right'),
      dwPorch(.4, .52, 1.3, 'gable', 2, { face: 'right', colour: '#f6f3e8', postWidth: .14, roofRise: .9, gableSiding: true,
        roofColour: '#a85a43', concreteColour: '#b8b2a6' }),
      dwSash(.665, .55, null, 1.0, 1.3, 'right'), dwSash(.695, .55, null, 1.0, 1.3, 'right'), dwSash(.725, .55, null, 1.0, 1.3, 'right'),
      dwStack([-279.47, 1474.48], 1.0, '#a6463a'), dwDrain(.02, 'right'), dwDrain(.5, 'right'), dwDrain(.75, 'right'),
      ...dwLights('left', [.3, .6, .85], .75, 1.0, 1.25)],
    planting: [dwShrub(.15, 2.2, .9, '#4b6a31', 1.0, 'right'), dwShrub(.62, 1.2, 1.4, '#4b6a31', 1.0, 'right')],
    entryWalk: dwWalk([[-275.8, 1468.5], [-275.8, 1465.5], [-275.8, 1463.0]]),
  }],
  // White lap-sided house under a dark grey shingle roof: a front gable
  // over the west part with a picture window between slate shutters, and a
  // lower roof over the east part sheltering a recessed porch with black
  // metal railings, steps and a white storm door; two sashes on the long
  // west wall and the next one at the back (394, 391).
  [478166884, [394, 391], {
    style: dwSiding('#eeeeea', '#a4a39e'),
    fit: { ...dwBase('block', '#9a968e', .45), parts: [
      dwPart('gable', [-283.0, 1437.975], 10.61, 5.2, 0, 237.98, 2.9, 5.2),
      dwPart('gable', [-277.2, 1437.975], 6.47, 10.61, 1.5708, 237.98, 2.7, 4.7)] },
    add: [{ ...dwSash(.19, 1.25, '#4b5560', .95, 1.3), panes: [2, 2] }, dwVent(.2, 3.95, 'front', .4, .35),
      dwPorch(.41, .78, 1.7, 'shed', 2, { colour: dwWhite, postWidth: .14, railing: [0, .72], railPattern: 'open',
        balusterColour: '#232325', stepRailColour: '#232325', roofRise: .2, roofColour: '#a4a39e', concreteColour: '#a4a098', stepAt: .7 }),
      dwDoor(.52, '#efefea', .5), dwSash(.67, .7, null, 1.0, 1.25),
      dwSash(.35, .75, null, .95, 1.3, 'left'), dwSash(.545, .75, null, .95, 1.3, 'left'), dwSash(.72, .75, null, .95, 1.3, 'left'),
      dwSash(.4, .75, null, .95, 1.3, 'right'), dwDrain(.01), dwDrain(.4)],
    planting: [dwBush(.13, 1.4, .8, '#4f6b33', .8), dwBush(.33, 1.0, .7, '#4f6b33', .8), dwBush(.86, 1.3, .8, '#4f6b33', 1.0)],
    entryWalk: dwWalk([[-278.2, 1446.6], [-278.2, 1450.0], [-278.2, 1453.4]]),
  }],
  // Tan-brown brick ranch under a brown roof, ridge from Cooper: on the
  // west wall a small high window, the meter and, under a cross gable at
  // the Cooper end, a large window, a side door and a small porch on brown
  // posts. The Cooper front is seen edge-on; its windows are estimated.
  [732137510, [394, 391], {
    style: dwBrick('#957055', '#7b6555', '#6b4f3c'),
    fit: { ...dwBase('brick', '#8c5e46', .3), parts: [
      dwPart('gable', [-262.4, 1437.2], 13.0, 10.5, .015, 238.56, 2.8, 5.0),
      dwPart('gable', [-262.4, 1443.7], 10.5, 4.2, 1.5858, 238.56, 2.8, 4.9)] },
    add: [dwSash(.465, .9, null, 1.45, .65, 'left'), dwSash(.84, 1.3, null, .95, 1.25, 'left'), dwDoor(.93, '#efe9de', .5, 'left'),
      dwPorch(.88, .99, 1.4, 'none', 1, { face: 'left', postAt: .9, colour: '#6b4f3c', concreteColour: '#a29d94' }),
      dwSash(.55, 1.0, null, .95, 1.25), dwSash(.82, 1.0, null, .95, 1.25), dwDoor(.25, '#efe9de', .5),
      dwPorch(.12, .4, 1.6, 'gable', 2, { colour: '#6b4f3c', postWidth: .16, roofRise: 1.0, roofColour: '#7d6250', concreteColour: '#a29d94' }),
      dwStack([-262.0, 1442.0], .8, '#8a4c3c'), dwDrain(.01, 'left'), dwDrain(.99, 'left')],
    planting: [dwShrub(.7, 3.0, 1.1, '#4a6a30', 1.0, 'left'), dwShrub(.55, 2.0, .9, '#7a3a3a', 1.2)],
    entryWalk: dwWalk([[-265.0, 1448.6], [-265.0, 1451.5], [-265.0, 1453.4]]),
  }],
]);

// ---- Monroe Street, from the 307-310 position.
dwSurvey('Monroe Street', [-136.04, 1905.42], [
  // Old cream-painted masonry cottage (peeling limewash) under a grey-brown
  // shingle roof, gabled to the west-north-west and hipped at the far end,
  // with three skylights on the north slope and a brick chimney at the
  // ridge. The long north wall has five tall segmental-arched sashes with
  // tan brick heads (an AC unit in the second); the whitewashed west gable
  // has two arched sashes and an arched attic light. Boxwoods along the
  // north wall (308, 307). The south front is not seen.
  [65890730, [308, 307], {
    style: { wall: 'stucco', wallColour: '#ddd4ad', roofColour: '#5b5a55', trim: '#b89a6a',
      wall2: { where: 'gables', material: 'stucco', colour: '#ebe9e0' } },
    fit: { ...dwBase('stone', '#a49a84', .35), useSimplifiedRoof: true, parts: [
      dwPart('hip', [-116.17, 1931.93], 14.255, 10.503, -1.022, 238.58, 4.04, 7.54),
      dwPart('gable', [-118.36, 1930.59], 9.13, 10.503, -1.022, 238.58, 4.04, 7.54)] },
    add: [...[.168, .348, .516, .69, .864].map(u => dwArch(u, .8, 1.0, 1.75, 'back')),
      { kind: 'cladding', face: 'left', u0: 0, u1: 1, material: 'stucco', colour: '#ebe9e0', y0: -.08, y1: 4.1 },
      dwArch(.48, .7, 1.0, 1.8, 'left'), dwArch(.8, .7, 1.0, 1.8, 'left'), { ...dwArch(.61, .55, 4.55, .95, 'left'), gable: true },
      dwSky([-111.82, 1931.33], -1.022), dwSky([-115.57, 1929.04], -1.022), dwSky([-119.38, 1927.42], -1.022),
      dwStack([-119.41, 1929.95], .7, '#8a4c3c'), dwDrain(.02, 'back'), dwDrain(.735, 'back')],
    planting: [...[.42, .52, .62, .76, .88].map(u => dwShrub(u, 1.2, 1.0, '#4d6c2f', .8, 'back'))],
  }],
]);

// ---- Edgewood Drive at the church corner, from the 914/915 position.
dwSurvey('Edgewood Drive', [-715.93, 1235.21], [
  // Pale grey vinyl ranch under a light grey shingle roof, hipped at the
  // east end and gabled to the west, with a stone chimney near the west end.
  // A long screened porch under a low shed roof covers the east part of the
  // north wall to the street, then two sashes; the narrow west gable has two
  // sashes. Chain-link fence along the walk. The gable is about 6.5 m wide,
  // so the south strip of the outline is kept under a lower hip (not seen).
  [374028277, [914, 915], {
    style: dwSiding('#d9dcdb', '#a3a6a7', '#f2f2ee'),
    fit: { ...dwBase('concrete', '#a8a49b', .3), useSimplifiedRoof: true, parts: [
      dwPart('hip', [-699.18, 1250.48], 15.73, 6.5, 1.546, 234.511, 2.75, 4.35),
      dwPart('gable', [-702.09, 1250.55], 9.9, 6.5, 1.546, 234.511, 2.75, 4.35),
      dwPart('hip', [-699.04, 1256.19], 15.73, 4.94, 1.546, 234.511, 2.6, 3.7)] },
    add: [dwPorch(0, .6, 2.4, 'shed', 6, { face: 'left', colour: '#f2f2ee', postWidth: .1, roofRise: .15, screen: [0, 1],
        roofColour: '#c9cbc9', concreteColour: '#a8a49b' }),
      dwSash(.763, .75, null, .9, 1.15, 'left'), dwSash(.955, .75, null, .9, 1.15, 'left'),
      dwSash(.07, .75, null, .9, 1.15), dwSash(.46, .75, null, .9, 1.15),
      dwStack([-704.05, 1250.6], .8, '#b5aea2', 'stone'), dwDrain(.73, 'left'), dwDrain(.01)],
    planting: [dwShrub(.25, 3.6, 1.6, '#4e6e2f', 1.6, 'left'), dwBed(.8, 3.0, .8, 3, '#d98b9a')],
  }],
]);

// ---- Jansen Street, from the 575-578 position.
dwSurvey('Jansen Street', [-1518.58, 1538.48], [
  // White vinyl ranch under a light grey roof, gable ends north and south:
  // three sashes between charcoal shutters (the third a wide one), a
  // recessed entry on a concrete stoop with a white storm door and a white
  // post, a plain white single garage door at the north end, and a sash and
  // attic vent in the north gable (575, 578).
  [2066492777, [575, 578], {
    style: dwSiding('#f0f0ec', '#8e9293'),
    fit: dwBase('concrete', '#a9a59c', .3),
    add: [dwSash(.04, .8, '#474c4f', .9, 1.2), dwSash(.176, .85, '#474c4f', .9, 1.2),
      { ...dwSash(.371, 1.9, '#474c4f', .85, 1.3), panes: [3, 2] },
      dwPorch(.5, .75, 1.5, 'none', 1, { postAt: .06, postWidth: .12, colour: dwWhite, concreteColour: '#b5b0a6', stepAt: .45 }),
      dwDoor(.632, '#f1f1ec', .5), dwLamp(.6), { ...dwGarage(.82, 2.4, '#f2f2ee'), panels: [1, 1] },
      dwSash(.13, .8, null, .95, 1.1, 'right'), { ...dwVent(.5, 3.05, 'right', .4, .35), gable: true },
      dwDrain(.01), dwDrain(.885)],
    planting: [dwShrub(.27, 4.6, .9, '#3f5f2a', .8)],
    driveway: dwDrive([[-1502.2, 1521.6], [-1508, 1521.0], [-1514.6, 1520.2]], 3.2),
  }],
  // Sage-grey vinyl ranch under a grey roof: two sashes and a wide
  // three-part window between dark brown shutters, a shaded entry with a
  // dark brown door, and at the north end a lower garage wing with a white
  // raised-panel door with a row of lights; north gable with a sash (577, 576).
  [1958425414, [577, 576], {
    style: dwSiding('#8e968b', '#56585a', '#e9e8e1'),
    fit: { ...dwBase('concrete', '#a6a297', .3), parts: [
      dwPart('gable', [-1540.66, 1562.86], 13.0, 9.75, .2549, 215.88, 2.75, 4.6),
      dwPart('gable', [-1538.3, 1553.78], 5.76, 9.75, .2549, 215.88, 2.6, 4.1)] },
    add: [dwSash(.12, .8, '#3b3632', .9, 1.2), dwSash(.31, .8, '#3b3632', .9, 1.2),
      { ...dwSash(.54, 2.0, '#3b3632', .85, 1.3), panes: [3, 2] },
      dwDoor(.745, '#4a3a2f', .5), dwPorch(.7, .79, 1.0, 'none', 0, { colour: '#a6a297', concreteColour: '#b2ada3' }),
      { ...dwGarage(.905, 2.6, '#efefea'), panels: [4, 4] },
      dwSash(.45, .8, null, .95, 1.1, 'right'), dwDrain(.01), dwDrain(.69), dwDrain(.995)],
    planting: [dwShrub(.97, 1.6, 1.0, '#4d6a30', .9)],
    driveway: dwDrive([[-1532.9, 1554.0], [-1527, 1555.5], [-1521.5, 1557.0]], 3.4),
  }],
]);

// ---- Hoyt Drive, south side, from the 644-646 position. These houses
// face Hoyt to the north (the scan's front is the south wall), so the
// street wall is the fit's back face.
dwSurvey('Hoyt Drive', [-1427.36, 1476.08], [
  // Beige vinyl ranch under a brown-grey hip roof: a white double garage
  // door at the east end, a leaded window between black shutters behind a
  // natural-wood deck with a flag, a navy door, two more shuttered sashes,
  // and a walk-out west end with small sashes and basement lights (645).
  [1578665875, [645, 644], {
    style: dwSiding('#d8d0b4', '#8a8174'),
    fit: dwBase('concrete', '#aaa497', .35),
    add: [{ ...dwGarage(.3, 4.6, '#f1f1ed', 'back'), panels: [8, 4] },
      { ...dwSash(.53, 1.1, '#1f2022', .95, 1.2, 'back'), panes: [3, 3] },
      dwPorch(.47, .75, 2.2, 'none', 0, { face: 'back', railing: [0, 1], colour: '#a77d52', deckColour: '#a77d52',
        stepRailColour: '#a77d52', stepAt: .5 }),
      dwDoor(.685, '#1f2f55', .5, 'back'), dwSash(.82, .9, '#1f2022', .95, 1.2, 'back'), dwSash(.955, .9, '#1f2022', .95, 1.2, 'back'),
      dwSash(.33, .6, null, 1.4, .6, 'left'), dwSash(.78, .6, null, 1.4, .6, 'left'),
      { kind: 'window', face: 'left', u: .5, w: .6, y: -.3, h: .4, style: 'double-hung', panes: [1, 1] },
      dwDrain(.995, 'back'), dwDrain(.42, 'back')],
    planting: [dwShrub(.9, 1.0, .9, '#6b3f45', .9, 'back'), dwShrub(.6, .9, .5, '#4d6a30', .8, 'back')],
    driveway: dwDrive([[-1386.7, 1495.4], [-1386.7, 1488], [-1386.7, 1480.5]], 5.0),
  }],
]);

// ---- State Street, west side, from the 742-744 position.
dwSurvey('State Street', [-800.6, 1459.2], [
  // White vinyl ranch under a grey hip roof with a brick chimney: a white
  // single garage door with a row of four lights at the east end of the
  // north wall (the drive runs in from State), and sashes along the State
  // Street wall, the two nearer the corner between black shutters; the
  // south part of that wall is behind trees (742, 743).
  [82856151, [742, 743], {
    style: dwSiding('#f1f1ec', '#7c7e7c'),
    fit: { ...dwBase('concrete', '#aaa59b', .3), parts: [
      dwPart('hip', [-823.12, 1491.195], 14.86, 9.545, -.098, 231.33, 2.84, 4.6)] },
    add: [{ ...dwGarage(.18, 2.4, '#f1f1ec', 'right'), panels: [4, 4] },
      dwSash(.39, .85, '#1f2022', .95, 1.25), dwSash(.8, .85, '#1f2022', .95, 1.25), dwSash(.93, .7, null, 1.0, 1.15),
      dwStack([-822.0, 1489.6], .7, '#8c5a45', 'brick'), dwDrain(.45, 'right'), dwDrain(.99, 'right')],
    planting: [dwShrub(.7, 4.5, .9, '#456428', .9, 'right'), dwShrub(.3, 2.5, 1.3, '#3f5a2a', 1.0)],
    driveway: dwDrive([[-820.8, 1482.6], [-818.6, 1478.6], [-812.5, 1477.6], [-806.5, 1477.6]], 3.0),
  }],
  // White ranch whose paint is peeling to grey, on a tall painted block
  // basement, under a grey hip roof with a brick chimney on the ridge: a
  // basement garage door at the south end, the entry with a white storm
  // door up concrete steps with black rails, a triple window and a double
  // window to the north (743).
  [635868934, [743], {
    style: { ...dwSiding('#e4e2da', '#8c8e8b', '#ecebe5') },
    fit: { ...dwBase('block', '#d9d8d2', 1.0), parts: [
      dwPart('hip', [-824.93, 1462.828], 15.389, 9.546, -.107, 232.17, 2.96, 4.9)] },
    add: [{ ...dwGarage(.125, 2.4, '#efeee8', 'left'), panels: [4, 4] },
      dwPorch(.29, .38, 1.3, 'none', 0, { face: 'left', railing: true, colour: '#202020', stepRailColour: '#202020',
        concreteColour: '#b4afa5', stepAt: .5 }),
      { ...dwDoor(.335, '#f3f3ee', .5, 'left'), stormDoor: true },
      { ...dwSash(.56, 2.5, null, 1.5, 1.3, 'left'), panes: [3, 2] }, { ...dwSash(.865, 1.4, null, 1.5, 1.3, 'left'), panes: [2, 2] },
      dwStack([-824.8, 1461.1], .9, '#8f4d3b', 'brick'), dwDrain(.99, 'left')],
    planting: [dwShrub(.32, 1.2, .7, '#47652c', .7, 'left')],
    driveway: dwDrive([[-819.8, 1468.1], [-813, 1468.1], [-806.5, 1468.1]], 3.0),
  }],
  // White clapboard storey-and-a-half cottage under a brown roof with a
  // brick chimney, gabled to the side street: a glazed sun room under the
  // south gable, a wide deck with a white two-rail railing and lattice
  // skirt, sashes on the lower west part, and on the State Street side a
  // pair, a triple and the entry under a small gabled hood (743, 744).
  [563395331, [744, 743, 5638], {
    style: dwSiding('#f2f2ee', '#846a61'),
    fit: { ...dwBase('concrete', '#b5b0a5', .4), parts: sections(1.5422, 233.63, [-824.15, 1422.74, 11, 10.9, 3, 6.6, 'gable', 'd', { continuous: true }], [-826.68, 1428.72, 5.6, 4.7, 3.2, 5.1, 'gable', 'd'], [-821.41, 1429.32, 5.9, 3.2, 2.9, 4.1, 'shed', 'd', { eaves: [4.1, 2.9] }], [-820.6, 1422.89, 4.9, 3.8, 3.3, 5.6, 'gable', 'w', { continuous: true }]), roofOutline: [[-829.81, 1417.45], [-818.81, 1417.14], [-818.42, 1430.83], [-829.42, 1431.15]] },
    add: [// The deck is open to the sky and wraps the glazed corner room (5638); it never stood under a porch roof.
      kitPorch(.42, 1, 2.9, 'none', 0, { railing: true, railPattern: 'open', skirt: 'lattice', skirtColour: '#e9e8e2', colour: '#f2f2ee', deckColour: '#9c9a92', stepAt: .5 }),
      three(.24, 2.4, .85, 1.35), { kind: 'window', u: .635, w: 2.3, y: .3, h: 1.95, style: 'picture', panes: [3, 2], frame: '#f2f2ee' }, { kind: 'window', u: .885, w: 1.9, y: .3, h: 1.95, style: 'picture', panes: [3, 2], frame: '#f2f2ee' },
      { kind: 'window', face: 'right', u: .115, w: 2.1, y: .55, h: 1.75, style: 'picture', panes: [5, 5], frame: '#f2f2ee' }, { ...three(.36, 2.5, .85, 1.35, 'right'), shutters: '#5d2426' }, kitDoor(.565, '#5a2c24', .5, 'right'), kitPorch(.5, .66, 1.3, 'gable', 2, { face: 'right', colour: '#f2f2ee', roofRise: .75, gableSiding: true, postWidth: .12, stepAt: .4, stepRails: true }), kitPorch(0, .23, 1.7, 'none', 0, { face: 'right', railing: true, railPattern: 'open', skirt: 'lattice', skirtColour: '#e9e8e2', colour: '#f2f2ee', deckColour: '#9c9a92' }), kitSash(.625, .55, null, .95, 1.2, 'right'), { ...kitSash(.585, .6, null, 3.6, .7, 'right'), gable: true }, { ...pair(.8, 1.4, .85, 1.3, 'right'), shutters: '#5d2426' }, stack([-825.36, 1425.93], 234.5, 6.5, '#87493a', .7, .6), ...lights('left', [.2, .85]), ...lights('back', [.25, .7])],
    planting: [dwShrub(.92, 2.4, 1.4, '#557a33', 1.2, 'right')],
    outline: [[-829.7, 1417.65], [-818.91, 1417.34], [-818.52, 1430.73], [-829.32, 1431.05]],
  }],
]);

// ---- Highland Avenue, west side, from the 609/610 position.
dwSurvey('Highland Avenue', [-770.9, 1705.0], [
  // Mid-century ranch under a shallow, lopsided front gable: pale yellow
  // siding with a white vertical-board garage end to the south (door open),
  // two pairs of high ribbon windows either side of a white storm door, and
  // a low block planter with shrubs under the north pair (609, 610).
  [700484364, [609, 610], {
    style: dwSiding('#e8e0bb', '#8b867c'),
    fit: { ...dwBase('concrete', '#aaa69c', .25), parts: [
      { ...dwPart('shed', [-796.44, 1689.7], 13.5, 3.37, 1.635, 225.46, 2.73, 3.5), eaves: [2.73, 3.5] },
      { ...dwPart('shed', [-796.8, 1695.32], 13.5, 7.87, 1.635, 225.46, 2.45, 3.5), eaves: [3.5, 2.45] }] },
    add: [{ kind: 'cladding', u0: 0, u1: .43, material: 'siding', colour: '#f4f4f0', y0: -.08, y1: 3.4 },
      dwGarage(.3, 2.4, '#efefea', 'front', 5),
      { ...dwSash(.52, 1.7, null, 1.45, .85), panes: [2, 1] }, { ...dwSash(.825, 1.7, null, 1.45, .85), panes: [2, 1] },
      { ...dwDoor(.695, '#f2f2ee', .5), stormDoor: true },
      dwPorch(.66, .73, 1.1, 'none', 0, { concreteColour: '#b2ada3' })],
    planting: [dwShrub(.79, 1.0, .8, '#3f6128', .9), dwShrub(.9, 1.0, .8, '#3f6128', .9)],
    driveway: dwDrive([[-790.1, 1696.3], [-783, 1696.8], [-776.5, 1697.2]], 3.2),
  }],
  // Long white vinyl ranch under a grey hip roof on an exposed grey block
  // basement, seen from the back and the Highland end: a white door and
  // sashes at the west end, two larger sashes and basement lights along the
  // back, and a pair and two singles on the east end (609, 610).
  [823946100, [609, 610], {
    style: dwSiding('#f1f1ee', '#7f817e'),
    fit: dwBase('block', '#9d9b94', .75),
    add: [dwDoor(.04, '#f0f0ec', .5, 'back'), dwSash(.155, .6, null, 1.1, 1.0, 'back'), dwSash(.24, .7, null, 1.1, 1.0, 'back'),
      dwSash(.46, .9, null, 1.2, 1.0, 'back'), { ...dwSash(.78, 1.3, null, 1.1, 1.1, 'back'), panes: [2, 2] },
      { kind: 'window', face: 'back', u: .405, w: .7, y: .2, h: .35, style: 'double-hung', panes: [2, 1] },
      { kind: 'window', face: 'back', u: .74, w: .8, y: .2, h: .35, style: 'double-hung', panes: [2, 1] },
      { ...dwSash(.18, 1.4, null, 1.1, 1.0, 'left'), panes: [2, 2] }, dwSash(.47, .7, null, 1.1, 1.0, 'left'), dwSash(.8, .8, null, 1.1, 1.0, 'left'),
      dwDrain(.99, 'back'), dwDrain(.97, 'left')],
  }],
]);

// ---- Woodrow Avenue, from the 44 position.
dwSurvey('Woodrow Avenue', [-761.8, 1958.7], [
  // Light grey vinyl ranch under a pale grey hip roof, seen along its south
  // wall past the neighbour's gable: a single sash, a triple sash between
  // black shutters, a white half-glazed door on a low concrete stoop and a
  // shuttered sash at the east end (44; the Woodrow front is not seen).
  [741303807, [44], {
    style: dwSiding('#cac9c1', '#8f908d'),
    fit: dwBase('concrete', '#a9a59b', .3),
    add: [dwSash(.295, .9, null, .95, 1.25, 'left'), { ...dwSash(.6, 2.6, '#1f2022', .95, 1.25, 'left'), panes: [3, 2] },
      { ...dwDoor(.78, '#f2f2ee', .5, 'left'), glazedPanel: { sill: 1.05, tint: .31 } },
      dwPorch(.74, .84, 1.2, 'none', 0, { face: 'left', concreteColour: '#b1aca2' }),
      dwSash(.93, .9, '#1f2022', .95, 1.25, 'left'), dwDrain(.425, 'left'), dwDrain(.995, 'left')],
  }],
]);

// ---- Walnut Street at Springhill, from the 1075 position.
dwSurvey('Walnut Street', [-52.0, 1170.6], [
  // White clapboard storey-and-a-half house under a steep silver
  // standing-seam metal roof, gabled to the north, with a small gabled
  // dormer on the east slope and a small sash near the north end of the
  // east wall; the rest is hidden by the red-roofed hall and a maple (1075).
  [931, [1075], {
    style: { ...dwSiding('#f0efe9', '#b7bbb8'), roofMaterial: 'metal', door: '#ece9e1' },
    fit: dwBase('concrete', '#aaa69c', .35),
    add: [dwSash(.95, .6, null, 1.1, .7, 'left'),
      { kind: 'dormer', face: 'left', pos: [-84.2, 1186.0], w: 1.3, style: 'gable' }, dwDrain(.99, 'left')],
  }],
]);

// ---- Clay Street, west side, from the 429/430 position.
dwSurvey('Clay Street', [-1180.3, 1860.1], [
  // White vinyl ranch under a light grey roof with a street-facing gable at
  // its west end: a shuttered double window, a white storm door up steps
  // with black rails, two more shuttered windows under the gable, and a
  // gabled carport on white posts against the east end (429, 430).
  [1663922458, [429, 430], {
    style: dwSiding('#f1f1ee', '#8b8d8c'),
    fit: { ...dwBase('concrete', '#aaa69c', .4), parts: [
      dwPart('gable', [-1219.075, 1886.035], 19.09, 11.66, 1.47, 223.52, 3.0, 5.49),
      dwPart('gable', [-1225.6, 1886.6], 11.66, 7.3, -.1008, 223.52, 3.0, 5.3)] },
    add: [{ ...dwSash(.385, 1.6, '#1f2022', .95, 1.25), panes: [2, 2] },
      { ...dwDoor(.505, '#f2f2ee', .5), stormDoor: true },
      dwPorch(.47, .54, 1.3, 'none', 0, { railing: true, colour: '#202020', stepRailColour: '#202020', concreteColour: '#b1aca2', stepAt: .5 }),
      { ...dwSash(.7, 1.6, '#1f2022', .95, 1.25), panes: [2, 2] }, dwSash(.93, 1.0, '#1f2022', .95, 1.25),
      dwPorch(.15, .76, 3.4, 'gable', 3, { face: 'left', colour: dwWhite, roofRise: 1.0, gableSiding: true, concreteColour: '#b1aca2' }),
      dwDrain(.01), dwDrain(.6)],
    planting: [dwShrub(.62, 2.2, 1.1, '#41612a', 1.0), dwShrub(.8, 1.4, 1.0, '#41612a', 1.0)],
  }],
]);

// Skipped targets, each checked against its listed views:
// - Walnut row fronts built by walnut-row.js (772384786, 620407968, 137629916,
//   909470855, 329521647, 174180727, 826946724, 132074920).
// - Behind fitted neighbours or trees in every view: Walnut 271276256,
//   876487715, 561521166, 930456218, 757791078, 722192093, 374992057,
//   820227249, 387800908; Monroe 626862532, 986857744, 1039151075; Calhoun
//   253592445, 545932439, 729597331, 841816582, 592415322; Boehner 1643927067,
//   1752690989, 1531150944; Hoyt 1731479171 (deep shade), 1752255951,
//   72299359; Webster 47778174 (porch corner only); Highland 497275019,
//   583071521; Grandview 1718409090, 1514765898, 1643499682, 1734711151;
//   Clay 1651291710; Dickinson, Mansur, Hogan, Polk, Jackson, Directory and
//   Bryan targets; Edgewood 402836991; Westview 791638582, 1675748978.
// - No clear current photo: Walnut 155171048, 349684545 (a lawn in 142),
//   510612339, 188669608, 613373517, 753511875, 104358277; Jennings, Rosewood,
//   Westport and Irvin targets (distant or 2013-only views).
// - Too complex for the one corner view: Walnut 963002211; Westview
//   627783948 (garage, porch awning and two-storey wing merged in one
//   outline under a flat scanned roof); Clay 1583874202 (a stone-front
//   cottage whose 6 x 4.6 m outline is classed as a shed); Cooper 424305496.
// - Garages and outbuildings are left to the generic builder.

export const dec20WestPhotoIds = [...dwHomes.keys()];

export function dec20WestPhotoFit(b) {
  const spec = dwHomes.get(b?.id);
  if (!spec || b.walnutRow || b.fit?.streetReference) return b;
  if (b.kind !== (spec.kind ?? 'house')) return b;
  const revised = dwApplyStreetFit(b, spec);
  return revised === b ? b : revised;
}

export const dec20WestPass = {
  name: 'West-side homes: Walnut, Calhoun, Grandview, Cooper, Bryan, Monroe, Highland',
  fit: dec20WestPhotoFit,
};
