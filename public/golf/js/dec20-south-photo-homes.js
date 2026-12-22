// South homes and industry: Washington, Conn, Williams, Samuel, Green, 3rd,
// Harvester and the south industrial area, fitted to Chillicothe Street
// References (December 20 pass). The first listed view of each building is
// the principal photo it was compared against in a render from the same
// pano. Measured outlines, roof parts and fronts are kept. u runs from the
// viewer's left while facing each wall (left wall: from the back corner,
// right wall: from the front corner); heights are metres above the fitted
// floor. Openings were located by projecting the outline into the photo,
// with the pano offset solved from the photographed wall corners.
// Sign boards are modelled blank in their board colour (no lettering).
//
// Not fitted, with the reason:
// - 161131952, 114964599, 508396856, 774017207, 46805688, 286681717,
//   639680210, 1058533416, 925491789, 202594097, 616722624: Industrial Road
//   and Harvester sites already drawn from the same views by
//   industrial-road.js / harvester-yards.js.
// - 663137639, 422035745 (Secure Space Storage rows): the workshop storage
//   model already matches 414, 1842 and 822.
// - 451152013, 104748739, 133910660 El Toro, 135526207, 206185926: bespoke
//   walls in workshop-walls.js / washington-district.js.
// - 823001743 (green-street.js shop), 647178996 Codes Dispensary (venue),
//   479031918 (locust-victorian frontage), 2465030301 (corporate-drive fit).
// - 984558772, 665806503, 745927202, 1040018100, 676141198, 12480509,
//   131754957, 111608994, 574633199, 163182940, 921210293, 338627988,
//   6066600, 695491910: hidden behind trees, fences or other buildings.
// - 152650262 Country Carpet: the south-workshops dock model from 621 stands;
//   2013 and 621 show only its blank east wall and one man door.
// - 933777003 Big O Tires: the 1-2 storey false front (about 8.5 m in 2021)
//   is far above the measured 5.2 m roof, and the open service bays need
//   interiors. 525247376 (the State Bank with its drive-through) and 748493050
//   (Stow-Away Storage, view 0241) are drawn by the round-three south pass
//   (dec21-south-photo-scenes.js).
// - 586722573 (Vine Street): 2134, 2137 and 2141 disagree on which
//   photographed building stands on the outline.
// - 739875337, 280839823, 1070412482, 553206425, 10714621, 930215928,
//   792850426: stepped or L outlines whose photographed roofs (catslide, front
//   gable bay, tarp lean-to) differ from the measured parts, a car-lot sign
//   hiding the front, or seen only obliquely.
import { frame, group } from './corridor-photo-fronts.js';
import { frontage as dsFrontage, applyStreetFit as dsApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white: dsWhite, door: dsDoor, drain: dsDrain, cladding: dsCladding, bush: dsBush } = dsFrontage;

// Ribbed steel walls under a steel roof.
const dsSteel = (wallColour, roofColour, trim = wallColour, metalPanelWidth = .91) =>
  ({ wall: 'metal', wallColour, roofColour, trim, roofMaterial: 'metal', metalPanelWidth, form: 'commercial' });
const dsBase = (height, colour = '#a19d95', material = 'concrete') => ({ foundation: { height, material, colour } });
const dsAll = ['front', 'right', 'back', 'left'];
// Overhead door: ribbed roll-up or sectional, panels counted across and down.
const dsOverhead = (u, w, h, face = 'front', colour = '#f2f2ee', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.max(2, Math.round(h / .5))], ...options });
// Steel man door, no glazing.
const dsMan = (u, face = 'front', colour = '#f0f0ec', w = .92, h = 2.03) => ({ kind: 'door', u, face, colour, w, h, plain: true });
const dsPlain = f => (f.plain ? { glazedPanel: null } : null);
// A plain window with a single frame colour.
const dsWin = (u, w, y, h, face = 'front', frame = '#f2f2ee', panes = [1, 1]) =>
  ({ kind: 'window', u, w, y, h, face, frame, style: 'double-hung', panes });
const dsLight = (u, y, face = 'front') => ({ kind: 'lantern', u, y, face });
// A blank sign board drawn as stacked bands, so it can rise into a gable.
const dsBoard = (face, u0, u1, y0, y1, colour) => {
  const n = Math.max(1, Math.ceil((y1 - y0) / .26));
  const band = (y1 - y0) / n;
  return Array.from({ length: n }, (_, i) => ({ kind: 'wall-trim', face, from: [u0, y0 + band * (i + .5)], to: [u1, y0 + band * (i + .5)],
    w: Math.min(.3, band + .04), colour }));
};
const dsVent = (u, y, face = 'front', w = .45, h = .45, colour = dsWhite) => ({ kind: 'gable-vent', face, u, y, w, h, colour });

const dsHomes = new Map();
function dsSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (dsHomes.has(id)) throw new Error('dec20 south: ' + id + ' listed twice');
    dsHomes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// ---- Conn Street

// Conn Street at the north end of the shops, from the 1950 position.
dsSurvey('Conn Street', [584.24, 2524.0], [
  // Tow and repair shop in warm grey ribbed steel under a pale galvanised
  // roof. North gable end: a white two-light window, a ribbed white roll-up
  // door and a white sign board running up into the gable; a lean-to on the
  // east with two narrow windows and a low west wing with one window (1950).
  // West side: a glazed double door, a small window and a half-glazed white
  // door in the north wing, then the long blank lean-to wall with a lamp.
  // South gable end: two white windows under a lamp (1953). Pano offsets
  // solved from the corners: 1950 3 m west, 1953 1.5 m west and 1 m north.
  [1026501641, [1950, 1953], {
    kind: 'industrial',
    style: dsSteel('#7e7777', '#c9cbca', '#7e7777'),
    fit: { ...dsBase(.12, '#a8a49c'), blankFaces: dsAll, noSign: true, parts: sections(-1.609, 230.67, [574.13, 2554.42, 8.5, 11.7, 4.7, 5.8, 'gable', 'd', { stepWalls: true }], [573.72, 2543.87, 8.5, 9.6, 3.7, 4.7, 'gable', 'd', { stepWalls: true }], [567.87, 2550.4, 3.9, 19.8, 2, 3, 'shed', 'd', { eaves: [3.0, 2.0] }], [567.47, 2540.06, 4.3, 2.9, 2.2, 3.1, 'gable', 'd']) },
    add: [
      dsWin(.028, .42, 1.25, .65), dsWin(.131, .42, 1.25, .65),
      dsWin(.339, 1.2, .98, 1.33, 'front', '#f2f2ee', [2, 1]),
      dsOverhead(.54, 3.25, 2.85, 'front', '#f1f1ec', { panels: [1, 8] }),
      ...dsBoard('front', .425, .588, 2.95, 4.05, '#f3f2ec'),
      dsWin(.843, .78, .95, .85),
      { kind: 'door', u: .104, w: 1.4, h: 2.1, face: 'right', double: true, glass: true, colour: '#3b3d40' },
      dsWin(.212, .45, 1.16, .78, 'right'),
      { ...dsDoor(.29, '#f2f2ee', 1.0, 'right'), w: .9, h: 2.05 },
      dsWin(.16, .8, .94, .87, 'back'), dsWin(.59, .8, 1.05, .95, 'back'), dsLight(.504, 2.9, 'back')],
    outline: [[578.39, 2559.91], [570.09, 2560.22], [570.08, 2559.92], [566.39, 2560.07], [565.59, 2539.18], [569.29, 2539.04], [569.3, 2539.44], [577.59, 2539.12]],
  }],
]);

// Conn Street south of Liberia, from the 1955/1956 position.
dsSurvey('Conn Street', [542.58, 2588.71], [
  // Green corrugated-steel workshop with red rake and eave trim. East gable
  // end: a dark brown board panel hung with signs, a weathered white panel,
  // and a wide white roll-up door at the north corner; the north wall green
  // at its east end (stop and self-serve signs, left off) and painted black
  // with white stars to the west (1956, 1955). The photographed building
  // stands about 6 m south of the outline; openings are placed by wall.
  [177905283, [1956, 1955, 1957], {
    kind: 'industrial',
    style: { ...dsSteel('#3f6c54', '#8f9690', '#a8322a', .3) },
    fit: { ...dsBase(.08, '#8f8a80'), blankFaces: dsAll, noSign: true },
    add: [
      { ...dsCladding(.011, .188, 'wood', '#3d3430', 2.95, -.4), projection: .03 },
      { ...dsCladding(.19, .543, 'wood', '#e2e0d9', 2.0, -.4), projection: .03 },
      dsOverhead(.8, 4.0, 2.1, 'front', '#efefeb', { panels: [1, 9] }),
      { ...dsCladding(.29, .995, 'metal', '#2a2624', 2.6, -.4), face: 'right' }],
  }],
]);

// Conn Street at Liberia, from the 696 position (south-west).
dsSurvey('Conn Street', [541.47, 2629.23], [
  // White ribbed-steel pole barn under a white steel roof behind a chain-link
  // fence: the west gable end and the south wall are blank (696; the east
  // half is hidden by the skirted mobile home in front).
  [910007212, [696, 693], {
    kind: 'industrial',
    style: { ...dsSteel('#ecedeb', '#eff0ee', '#eff0ee', .3) },
    fit: { ...dsBase(.1, '#a39f95'), blankFaces: dsAll, noSign: true },
  }],
]);

// Violet Street at Henry, from the 657 position (north) and 1938 (north-west).
dsSurvey('Violet Street', [672.65, 2687.78], [
  // White ribbed-steel hall under a pale grey steel roof with grey corner,
  // rake and eave trim. The north gable end is blank but for a meter; the
  // east wall has a white-framed glazed double door under a lamp (657, 1938).
  [823003973, [657, 1938, 1889], {
    style: { ...dsSteel('#eeeeec', '#a9adae', '#7f8283', .3) },
    fit: { ...dsBase(.1, '#a5a29a'), blankFaces: dsAll, noSign: true, outlineWalls: false,
      parts: [{ c: [681.4, 2716.6], w: 16, d: 17, angle: -.046, type: 'gable', ridgeDir: -.046, eave: 4.75, ridge: 6.75, datum: 229.66, continuous: true }] },
    add: [{ kind: 'door', face: 'right', u: .149, w: 1.8, h: 2.1, double: true, glass: true, colour: '#f2f2ee' },
      dsLight(.149, 2.55, 'right')],
  }],
]);

// Liberia Street, from the 1994/1995 position.
dsSurvey('Liberia Street', [466.67, 2530.15], [
  // White ribbed-steel building under a low white steel roof: the long east
  // wall is blank but for meters and conduit, an air conditioner at its foot
  // and a white downspout at the north corner (1994).
  [154577821, [1994], {
    style: { ...dsSteel('#e7e6e0', '#d6d8d5', '#eeeeea', .3) },
    fit: { ...dsBase(.1, '#a29e95'), blankFaces: dsAll, noSign: true },
    add: [dsDrain(.975), { kind: 'yard-ac', c: [457.5, 2529.9] }],
  }],
  // Teal ribbed-steel hall under a white steel roof on a white block base,
  // three small white sliders and a louvre in its west gable (1996). The
  // south lean-to is painted block on that side: a raised dock door, three
  // small high windows, a lamp and downspouts (1995); its west end is pale
  // blue steel with one tall window. Pano offset 3 m south of the index.
  [360287731, [1995, 1996], {
    kind: 'industrial',
    style: { ...dsSteel('#84abb6', '#eceeed', '#eef0ef', .3) },
    fit: { ...dsBase(.72, '#e5e4df', 'block'), blankFaces: dsAll, noSign: true },
    add: [
      ...[.206, .2545, .506].map(u => dsWin(u, .76, 1.41, .5, 'front', '#f2f2ee', [2, 1])),
      dsVent(.255, 3.8, 'front', .5, .45, '#84abb6'),
      { ...dsCladding(.633, 1, 'metal', '#a9c7d3', 4.5, -.4), face: 'front', projection: .02 },
      dsWin(.74, .7, 1.05, 1.4, 'front', '#e8e8e3', [1, 2]),
      { ...dsCladding(0, .488, 'block', '#ebeae5', 4.5, -.6), face: 'right', projection: .03 },
      dsOverhead(.062, 2.65, 2.2, 'right', '#efefeb'),
      ...[.235, .33, .424].map(u => dsWin(u, .9, 2.0, .6, 'right', '#d8d8d2', [2, 1])),
      dsLight(.164, 2.3, 'right'), dsDrain(.29, 'right'), dsDrain(.012, 'right')],
  }],
]);

// ---- Keith Avenue

// Keith Avenue, from the 794 position (north) and 1515 (north-east).
dsSurvey('Keith Avenue', [-370.68, 3486.91], [
  // Tan ribbed-steel shop under a galvanised roof, its north gable end to the
  // street blank but for conduit and a meter, one small window in the west
  // wall (794). East wall: a small window, a white sectional door with a row
  // of lights and a red-painted jamb under a lamp, a tan steel man door and a
  // sliding window (1515). Pano offsets 2.3 m and 1.5 m west.
  [893066924, [794, 1515, 1514], {
    style: { ...dsSteel('#beb293', '#c0c4c3', '#d8d3c0', .3) },
    fit: { ...dsBase(.1, '#a39f95'), blankFaces: dsAll, noSign: true },
    add: [
      dsWin(.124, .5, 1.0, .9, 'left', '#e4e2da'),
      { ...dsCladding(.468, .486, 'wood', '#a83a2c', 2.85, -.3), face: 'left' },
      dsOverhead(.556, 2.6, 2.7, 'left', '#f1f1ee', { panels: [4, 5], windows: 4 }),
      dsLight(.514, 3.05, 'left'),
      dsMan(.798, 'left', '#c4b896', .9, 2.03),
      dsWin(.947, 1.0, .9, 1.0, 'left', '#e4e2da', [2, 1]),
      dsWin(.173, .55, 1.0, .85, 'right', '#e4e2da')],
  }],
]);

// North Washington Street, from the 1778 position (west).
dsSurvey('North Washington Street', [208.92, 3543.6], [
  // Red ribbed-steel shop: the west gable end is squared off as a false front
  // to 5.3 m, with a weathered cedar-shake pent roof across it and three
  // large white-framed windows under it; gas meters at the south end, a
  // white conduit at the south-west corner (1778). The measured low gable
  // runs east behind the false front.
  [570287853, [1778], {
    style: { ...dsSteel('#7d2c27', '#c5c8c6', '#7d2c27', .3) },
    fit: {
      ...dsBase(.3, '#97928a'), blankFaces: dsAll, noSign: true,
      parts: [
        { c: [235.3, 3534.4], w: 1.0, d: 13.9, angle: 1.556, type: 'flat', eave: 4.73, ridge: 4.73, datum: 218.794 },
        { c: [253.2, 3534.4], w: 34.8, d: 13.9, angle: 1.556, eave: 3.5, ridge: 5.2, type: 'gable', ridgeDir: 1.556, datum: 218.794 }],
    },
    add: [
      { kind: 'awning', roofColour: '#8b857b', roofMaterial: 'shingle', trim: '#7d2c27',
        poly: [[234.72, 3527.6], [233.82, 3527.6], [234.02, 3541.7], [234.92, 3541.7]],
        plane: { origin: [234.37, 3534.6], elevation: 222.43, gradient: [1.67, 0] } },
      ...[.1035, .2985, .501].map(u => dsWin(u, 2.2, .86, 1.7, 'front', '#f2f2ee')),
      dsDrain(.985, 'front')],
  }],
]);

// North Washington Street at the animal hospital, from the 1792 position (west).
// The lot falls about 2.7 m from the Washington front to the east wall. Without
// a door the generic floor took the median corner height, 1.9 m below the front
// grade, so only the roof showed; the photographed floor sits at the front walk.
const AH_FLOOR = 220.2, AH_ANGLE = .0154;
// White letters on the brick: "Chillicothe" on an arc over "Animal Hospital" (1790, 1788, June 2026).
const ahLetters = () => {
  const f = frame([242.88, 3633.31], [242.66, 3647.63]), g = group({ near: true });
  return g.label(f, 2.3, 1.3, 3.1, 1.15, .08, 'Chillicothe Animal Hospital', '#e9e8e2', { drawLettering(c, w, h) {
    c.fillStyle = '#e9e8e2'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${h * .3}px Georgia, "Times New Roman", serif`;
    c.fillText('Animal  Hospital', w / 2, h * .82, w * .98);
    const word = 'Chillicothe', r = w * .52;
    for (let i = 0; i < word.length; i++) { const a = (i - 5) * .115; c.save(); c.translate(w / 2 + r * Math.sin(a), h * .2 + r * (1 - Math.cos(a))); c.rotate(a); c.fillText(word[i], 0, 0); c.restore(); }
    c.fillRect(w * .495, h * .38, w * .012, h * .24); c.beginPath(); c.arc(w * .5, h * .43, h * .05, 0, 7); c.fill();
  } }).data();
};
const ahBand = face => ({ kind: 'cladding', face, u0: 0, u1: 1, y0: 2.72, y1: 3.3, material: 'siding', colour: '#e8e4d4', projection: .3 });
const ahWin = (u, w, face = 'front') =>
  ({ kind: 'window', face, u, w, y: 1.22, h: 1.06, style: 'picture', panes: [1, 1], frame: '#ecebe6', casingColour: '#ecebe6' });
dsSurvey('North Washington Street', [212.22, 3641.84], [
  // Red brick single storey under a low white standing-seam hip roof with a
  // deep cream ribbed soffit and fascia all round. Washington front, from
  // the north: the white lettering, a picture window, a white-framed
  // glass door and a second picture window, a low bush bed left of the door
  // and a big bush at the south corner (1792, 1789, 1790). South wall: a
  // window near the front corner and a narrower one further back, the brick
  // running down with the falling ground (1795). North and east walls unseen.
  [951370401, [1792, 1789, 1790, 1795], {
    kind: 'commercial',
    style: { wall: 'brick', wallColour: '#74473a', trim: '#e8e4d4', roof: 'hip', roofColour: '#eceeec', roofMaterial: 'metal',
      form: 'commercial', condition: 'good' },
    fit: {
      noSign: true, floor: AH_FLOOR, blankFaces: ['back', 'left'], streetDetails: [ahLetters()],
      foundation: { height: .25, material: 'brick', colour: '#6c4236' },
      parts: [
        { c: [248.85, 3640.58], w: 14.32, d: 12.15, angle: AH_ANGLE, type: 'hip', ridgeDir: AH_ANGLE, eave: 3.3, ridge: 4.55, datum: AH_FLOOR },
        { c: [257.9, 3636.72], w: 6.36, d: 5.93, angle: AH_ANGLE, type: 'hip', ridgeDir: AH_ANGLE, eave: 3.3, ridge: 4.3, datum: AH_FLOOR }],
    },
    add: [
      ahBand('front'), ahBand('right'), ahBand('back'), ahBand('left'),
      ahWin(.556, 1.4), { kind: 'door', face: 'front', u: .702, w: .95, h: 2.15, glass: true, colour: '#ecebe6' }, ahWin(.856, 1.39),
      ahWin(.06, 1.3, 'right'), ahWin(.33, 1.0, 'right')],
    planting: [dsBush(.42, 1.6, .9, '#3f5a2c', 1.0), dsBush(.53, 1.3, .8, '#4a6a30', 1.0), dsBush(.95, 3.0, 2.4, '#3f5f2c', 1.7)],
  }],
]);

// Smith Street, from the 1734 position (south-east).
dsSurvey('Smith Street', [-3.24, 3261.61], [
  // White ribbed-steel garage behind the mobile home, under a blue steel
  // roof with brown corner and rake trim: its south gable end has a white
  // man door and a white overhead door in a brown jamb (1734, 1738; 848
  // from the street is screened by a tree).
  [72795455, [1734, 1738, 848], {
    kind: 'garage',
    style: { ...dsSteel('#eceeec', '#5f7aa6', '#5a3a2a', .3) },
    fit: { ...dsBase(.1, '#a39f95'), blankFaces: dsAll, noSign: true },
    add: [
      dsMan(.32, 'front', '#eeeeea', .95, 2.03),
      dsOverhead(.73, 2.6, 2.1, 'front', '#eeeeea', { panels: [1, 5] }),
      ...[.565, .895].map(u => ({ kind: 'wall-trim', face: 'front', from: [u, 0], to: [u, 2.2], w: .12, colour: '#5a3a2a' })),
      { kind: 'wall-trim', face: 'front', from: [.565, 2.2], to: [.895, 2.2], w: .12, colour: '#5a3a2a' }],
  }],
]);

// Church Street at Waples, from the 2016 position (north-west).
dsSurvey('Church Street', [296.79, 2690.01], [
  // Grey ribbed-steel RV garage under a white steel roof with white corner
  // and rake trim: its west gable end holds a wide white sectional door,
  // a white man door at the south corner (2016; the lamp high in the gable
  // sits above the measured eave and is left off). The second grey shop in
  // front of it is not this outline. The door is held under the eave.
  [823000741, [2016, 2015], {
    style: { ...dsSteel('#83817c', '#eeeeec', '#f1f1ee', .3) },
    fit: { ...dsBase(.1, '#a39f95'), blankFaces: dsAll, noSign: true },
    add: [
      dsOverhead(.4925, 5.3, 3.5, 'right', '#efefeb', { panels: [1, 7] }),
      dsMan(.8785, 'right', '#f1f1ee', .95, 2.03)],
  }],
]);

// ---- Williams Street

// A row of self-storage units: white roll-up doors between white posts.
const dsUnits = (face, u0, pitch, n, w, h) =>
  Array.from({ length: n }, (_, i) => dsOverhead(u0 + pitch * i, w, h, face, '#f2f2ee', { panels: [1, 9] }));

// The self-storage yard west of Williams Street, from the 1744/1745 position.
dsSurvey('Williams Street', [-1.61, 3327.78], [
  // White ribbed-steel storage row under a white steel roof: ten white roll-up
  // doors between white posts along the south wall, the east gable end blank
  // (1744, 1741, 1742; pano offset 0.5 m east and south).
  [264941344, [1744, 1741, 1742], {
    kind: 'industrial',
    style: dsSteel('#eceeec', '#e4e6e3', '#f2f2ee', .3),
    fit: { ...dsBase(.1, '#aaa69e'), blankFaces: dsAll, noSign: true },
    add: dsUnits('left', .069, .0981, 10, 2.7, 2.2),
  }],
  // The middle row: a large white sign board on the east gable end (lettering
  // left off), the south wall blank (1745, 1744, 1749).
  [10121912, [1745, 1744, 1749], {
    kind: 'industrial',
    style: dsSteel('#eceeec', '#e4e6e3', '#f2f2ee', .3),
    fit: { ...dsBase(.1, '#aaa69e'), blankFaces: dsAll, noSign: true },
    add: [...dsBoard('front', .36, .642, 1.88, 3.37, '#f6f6f2')],
  }],
]);

// The south row, from the 1748 position.
dsSurvey('Williams Street', [-1.42, 3357.45], [
  // White ribbed-steel storage row: ten white roll-up doors along the north
  // wall; the east gable end blank but for a lamp and a white downspout at
  // its north corner (1747, 1748, 1749).
  [478049675, [1747, 1748, 1749], {
    kind: 'industrial',
    style: dsSteel('#eceeec', '#e4e6e3', '#f2f2ee', .3),
    fit: { ...dsBase(.1, '#aaa69e'), blankFaces: dsAll, noSign: true },
    add: [...dsUnits('right', .042, .0945, 10, 2.6, 2.1), dsLight(.456, 2.6), dsDrain(.985)],
  }],
]);

// Williams Street at the Frederick end, from the 1727/1728 position.
dsSurvey('Williams Street', [-2.53, 3201.47], [
  // Tan ribbed-steel shop under a galvanised roof, its east gable end to the
  // street: two white sectional overhead doors, a white man door and a tall
  // galvanised sliding door under a white track cover, a gooseneck lamp
  // under the peak (1727, 1728).
  [677286834, [1727, 1728], {
    kind: 'industrial',
    style: dsSteel('#cbb98f', '#b9bcbb', '#ebe7d8', .3),
    fit: { ...dsBase(.15, '#a9a59c'), blankFaces: dsAll, noSign: true },
    add: [
      dsOverhead(.199, 3.0, 2.95, 'front', '#eff0ee', { panels: [5, 6] }),
      dsOverhead(.447, 3.15, 2.95, 'front', '#eff0ee', { panels: [5, 6] }),
      { ...dsMan(.633, 'front', '#f2f2ee', .9, 2.05) },
      { ...dsCladding(.675, .943, 'metal', '#a9adae', 4.05, -.1), face: 'front', projection: .06 },
      { kind: 'wall-trim', face: 'front', from: [.452, 4.15], to: [.995, 4.15], w: .2, colour: '#f2f2ee' },
      dsLight(.497, 4.05)],
  }],
  // Small gable-front garage behind it in weathered whitewashed boards under
  // a pale steel roof: a grey board door and a white overhead door in the
  // east gable end, one small window in the south wall (1728; the outline
  // reads about 3 m east of the pano's view of it).
  [299054384, [1728, 1724, 1725], {
    style: { wall: 'wood', wallColour: '#cfcdc5', roofColour: '#b6b9ba', trim: '#e4e2dc', roofMaterial: 'metal', metalPanelWidth: .45 },
    fit: { ...dsBase(.1, '#9d9a92'), blankFaces: dsAll },
    add: [
      { ...dsOverhead(.26, 2.6, 2.1, 'front', '#77736b', { panels: [1, 4] }) },
      dsOverhead(.716, 2.45, 2.1, 'front', '#f1f1ee', { panels: [4, 4] }),
      dsWin(.55, .6, 1.1, .8, 'left')],
  }],
]);

// ---- Madison and Henry Streets

// A smooth rendered band: base course, a ledge and the parapet cap.
const dsBands = (face, base, ledge, cap, baseColour, trimColour) => [
  { ...dsCladding(0, 1, 'stucco', baseColour, base, -.5), face },
  { kind: 'wall-trim', face, from: [.003, ledge], to: [.997, ledge], w: .08, colour: trimColour },
  { kind: 'wall-trim', face, from: [.003, cap], to: [.997, cap], w: .16, colour: trimColour }];

// Madison Street north of Henry, from the 401/403 position.
dsSurvey('Madison Street', [553.63, 2471.07], [
  // Flat-roofed storage block in pale grey render with a darker grey base
  // course under a ledge and a grey cap at the parapet; two panel joints on
  // the south wall, otherwise blank but for a meter (403; pano offset
  // 0.3 m west).
  [554564783, [403], {
    kind: 'industrial',
    style: { wall: 'stucco', wallColour: '#c6c8c6', roofColour: '#8d8f8e', trim: '#b5b7b6' },
    fit: { ...dsBase(.05, '#a6a9a8'), blankFaces: dsAll, noSign: true },
    add: [...dsBands('front', .76, .8, 3.3, '#a9acab', '#b3b5b4'), ...dsBands('right', .76, .8, 3.3, '#a9acab', '#b3b5b4'),
      ...[.311, .619].map(u => ({ kind: 'wall-trim', face: 'front', from: [u, .85], to: [u, 3.2], w: .04, colour: '#b4b6b5' }))],
  }],
  // Khaki ribbed-steel pole shed under a brown steel roof, its long north
  // wall blank but for a small security light, with an air conditioner at
  // its foot (401; pano offset 3 m east).
  [823001290, [401], {
    style: { ...dsSteel('#bfb9a3', '#76665f', '#bfb9a3', .45) },
    fit: { ...dsBase(.08, '#a7a399'), blankFaces: dsAll, noSign: true },
    add: [dsLight(.441, 3.3, 'back'), { kind: 'yard-ac', c: [559.8, 2487.5] }],
  }],
]);

// Henry Street at the rail spur, from the 1923 position (pano offset 2.6 m
// west, 1.3 m north).
dsSurvey('Henry Street', [621.86, 2432.11], [
  // Long red-brick factory under a pale roof, its east gable end a blank brick
  // wall (the stepped parapet over it is not modelled). South wall east of the
  // entry: two tall multi-pane steel windows either side of a smaller one; a
  // small flat-roofed brick entry with a door and a boarded opening; the lower
  // brick wing to the west shows a row of windows over small basement lights
  // and a tall brick chimney behind (1923).
  [573014743, [1923], {
    kind: 'industrial',
    style: { wall: 'brick', wallColour: '#9e4c35', roofColour: '#d4d7d6', trim: '#d8d7d1' },
    fit: { ...dsBase(.15, '#8e877c'), blankFaces: dsAll, noSign: true },
    add: [
      ...[[.849, 1.1, .95, 2.65], [.9085, 1.1, .96, 1.0], [.971, 1.1, .99, 2.65]].map(([u, w, y, h]) =>
        ({ kind: 'window', face: 'left', u, w, y, h, frame: '#d9d9d4', style: 'double-hung', panes: [3, 8] })),
      { ...dsMan(.381, 'front', '#d9d7cf', .9, 2.1) },
      { kind: 'window', face: 'front', u: .451, w: .8, y: .9, h: 1.3, frame: '#d8d7d1', boarded: '#c9c4b8' },
      // The wing's windows sit behind the entry in plan, so each is pinned to the wing wall.
      ...[.165, .2855, .413, .47].flatMap(u => [
        { kind: 'window', face: 'front', u, w: .9, y: 1.4, h: 1.45, frame: '#d9d9d4', style: 'double-hung', panes: [2, 4],
          wallAt: [587.2, 2430 - u * 21.3] },
        ...(u < .46 ? [{ kind: 'window', face: 'front', u, w: .9, y: .1, h: .5, frame: '#d9d9d4', style: 'double-hung', panes: [2, 1],
          wallAt: [587.2, 2430 - u * 21.3] }] : [])]),
      { kind: 'chimney', pos: [583.0, 2418.0], datum: 234.433, height: 9.6, w: .9, d: .9, material: 'brick', colour: '#9a4a36', capColour: '#8f8b84' }],
  }],
]);

export const dec20SouthIds = [...dsHomes.keys()];

// Tree returns that the photos show as roofs, eaves, a utility pole or open
// gravel: [x, z, height, radius, kind] as recorded.
export const DEC20_SOUTH_TREE_RETURNS = [
  [-19.5, 3209.5, 6.3803, 2, 0], // 677286834 east gable (1727, 1728)
  [-10.5, 3308.5, 3.8811, 3, 0], // 264941344 east end (1744)
  [-16.5, 3333.5, 4.1703, 3.8766, 0], // 10121912 south eave (1749)
  [607.5, 2413.5, 7.1515, 4.5, 0], // 573014743 east gable (1923)
  [588.5, 2425.5, 4.6212, 2.5, 0], // 573014743 wing roof (1923)
  [-359.5, 3494.5, 4.9423, 1.5, 1], // a conifer against 893066924's east wall (1515)
  [-353.5, 3503.5, 4.3527, 3, 0], // 893066924 east eave (1515)
  [457.5, 2529.5, 4.5492, 3, 0], [457.5, 2537.5, 4.567, 3, 0], // 154577821 east eave (1994)
  [233.5, 3538.5, 6.0416, 2.5, 0], [223.5, 3535.5, 3.6652, 1.5, 0], // the lawn before 570287853 (1778)
];

export const dec20SouthPass = {
  name: 'South homes and industry: Washington, Conn, Williams, Samuel, Green, 3rd, Harvester',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const spec = dsHomes.get(b.id);
    if (!spec) return b;
    const { kind, ...survey } = spec;
    const fitted = dsApplyStreetFit(b, { amend: dsPlain, ...survey });
    if (fitted === b) return b;
    // Mapped with the wrong use (a shop kinded house, say), and the inferred
    // south-workshops bay model is dropped where the photo shows the walls.
    const { workshop, ...rest } = fitted;
    return kind ? { ...rest, kind } : rest;
  },
  finish(course) {
    if (!course?.buildings?.some(b => dsHomes.get(b.id)?.streetReference === b.fit?.streetReference)) return;
    const excluded = course.photoTreeExclusions ?? [];
    if (excluded.includes(DEC20_SOUTH_TREE_RETURNS[0])) return;
    course.photoTreeExclusions = [...excluded, ...DEC20_SOUTH_TREE_RETURNS];
  },
};
