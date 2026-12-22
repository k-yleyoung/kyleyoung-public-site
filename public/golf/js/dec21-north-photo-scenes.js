// North, central, east, west and town edges, round three: whole scenes fitted to
// Chillicothe Street References (December 21). Each scene is one photo position:
// the game was rendered from that camera and everything in the frame that is
// per-place and did not match was fixed here: unfitted or wrongly drawn
// buildings, wrong kinds (a steel garage drawn as a house), roofs and colours,
// and buildings the photos show are gone. Outbuildings the atlas misses are
// listed in the notes at the end of the file, not drawn.
// Every record names the photos that show it; the first listed view is the
// one the render was compared against. Measured outlines and fronts are kept;
// fit.parts replaces the scanned roof only where the photos plainly show
// another form (same ground datum as the scan). u runs from the viewer's left
// while facing each wall (left wall: from the back corner, right wall: from
// the front corner). Opening positions come from casting the photo's pixel
// rays onto the measured walls.
//
// The pass only touches buildings nothing else has fitted; ids owned by other
// modules are left to them (see the notes at the end of the file).
import { frontage as r3Frontage, applyStreetFit as r3ApplyStreetFit } from './neighborhood-photo-fits.js';
import { officeStair } from './landmark-business-fronts.js';
import { sections, porch as kitPorch, door as kitDoor, sash as kitSash, gableLight, pair, lights, overhead } from './photo-kit.js';

const { white: r3White, sash: r3Sash, door: r3Door, lamp: r3Lamp, drain: r3Drain, porch: r3Porch } = r3Frontage;

const r3Siding = (wallColour, roofColour, trim = r3White, extra) => ({ wall: 'siding', wallColour, roofColour, trim, ...extra });
const r3Brick = (wallColour, roofColour, trim = r3White, extra) => ({ wall: 'brick', wallColour, roofColour, trim, ...extra });
const r3SteelRoof = (style, metalPanelWidth = .42) => ({ ...style, roofMaterial: 'metal', metalPanelWidth });
const r3Base = (height, colour = '#a09c93', material = 'concrete') => ({ foundation: { height, material, colour } });
const r3Lights = (face, us, w = .85, y = .9, h = 1.3, shutters = null) => us.map(u => r3Sash(u, w, shutters, y, h, face));
const r3Grid = (window, panes) => ({ ...window, panes });
const r3Shut = (window, shutters) => ({ ...window, shutters });
// Overhead door: panels across and up from its size.
const r3Overhead = (u, w, h = 2.1, face = 'front', colour = '#f1f0eb', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.max(3, Math.round(h / .53))], ...options });
const r3Man = (u, face = 'front', colour = '#eeeeea', w = .9) => ({ kind: 'door', u, face, colour, w, h: 2.03, glazedPanel: null });
const r3Vent = (u, y, face = 'front', w = .45, h = .45, colour = r3White) => ({ kind: 'gable-vent', face, u, y, w, h, colour, gable: true });
const r3GableLight = (u, w, y, h, face = 'front') => ({ ...r3Sash(u, w, null, y, h, face), gable: true });
const r3Stack = (pos, datum, height, colour = '#8c4f3e', w = .6, d = .56, material = 'brick') =>
  ({ kind: 'chimney', pos, datum, height, w, d, material, colour, capColour: '#8f8b84' });
// A shrub against any wall (frontage.bush always lands on the front).
const r3Shrub = (u, w, h, face = 'front', colour = '#4a6630', out = .8) => ({ kind: 'shrub', u, w, h, colour, out, face });
const r3Wainscot = (face, u0, u1, y1, colour, material = 'brick') => ({ kind: 'cladding', face, u0, u1, y0: -.08, y1, colour, material });
const r3Fence = (path, height, colour, finish) => ({ kind: 'board-fence', path, height, colour, ...(finish ? { finish } : {}) });
// A roof section from world bounds on the north-south grid; w runs along z, d along x.
// run 'ns' puts the ridge along z, 'ew' along x.
function r3Box([x0, z0], [x1, z1], datum, eave, ridge, type = 'gable', run = 'ns', extra = {}) {
  return { c: [+((x0 + x1) / 2).toFixed(2), +((z0 + z1) / 2).toFixed(2)], angle: 0, w: +Math.abs(z1 - z0).toFixed(2),
    d: +Math.abs(x1 - x0).toFixed(2), datum, eave, ridge, type, ridgeDir: run === 'ns' ? 0 : +(Math.PI / 2).toFixed(4), ...extra };
}

// Roof sections in a building's own frame (u to the viewer's right facing
// the front, v toward the street, metres from the outline's box centre):
// r3Frame(cx, cz, front, datum) returns (u0, u1, v0, v1, eave, ridge, type,
// along) where along 'u' runs the ridge across the front, 'v' toward it.
function r3Frame(cx, cz, F, datum) {
  const r = [-Math.cos(F), -Math.sin(F)], f = [Math.sin(F), -Math.cos(F)];
  return (u0, u1, v0, v1, eave, ridge, type = 'gable', along = 'u', extra = {}) => {
    const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
    return { c: [+(cx + u * r[0] + v * f[0]).toFixed(2), +(cz + u * r[1] + v * f[1]).toFixed(2)], angle: +F.toFixed(4),
      w: +(v1 - v0).toFixed(2), d: +(u1 - u0).toFixed(2), datum, eave, ridge, type,
      ridgeDir: +(along === 'v' ? F : F + Math.PI / 2).toFixed(4), ...extra };
  };
}
// A world point in a building's frame.
const r3At = (cx, cz, F) => (u, v) => [+(cx - u * Math.cos(F) + v * Math.sin(F)).toFixed(2), +(cz - u * Math.sin(F) - v * Math.cos(F)).toFixed(2)];

const r3Homes = new Map();
const r3Scenes = [];
// One scene: the photo position, its street and the buildings fixed in its frame.
function r3Scene(photo, street, camera, rows) {
  r3Scenes.push({ photo, street, camera, ids: rows.map(([id]) => id) });
  for (const [id, views, { camera: near, ...spec }] of rows) {
    if (r3Homes.has(id)) throw new Error('dec21 north: ' + id + ' listed twice');
    // A building far back in the frame names a nearer camera that also shows it.
    r3Homes.set(id, { ...spec, streetReference: { street, camera: near ?? camera, views } });
  }
}

// ======================================================= Central: Webster Street

// Scene 4396, Webster west of Gale, looking south-west (May 2026).
r3Scene(4396, 'Webster Street', [818.25, 1641.01], [
  // Long beige vinyl ranch under a brown-grey shingle roof hipped at its west
  // end; the street wall of the west wing has a grouped pair of gridded
  // windows, the white storm door with a lantern beside it and one sash; the
  // middle of the house steps forward under a white front gable (4396, 4394).
  [459758945, [4396, 4394], {
    style: r3Siding('#cbc2b0', '#6f645c', '#efeeea'),
    fit: { ...r3Base(.25, '#a29e95'),
      parts: sections(-1.583, 238.59, [827.34, 1662.1, 24.1, 9.6, 2.3, 4.45], [827.32, 1660.9, 8.1, 12.2, 2.4, 5]) },
    add: [r3Grid(r3Sash(.304, .74, null, .75, 1.5), [2, 3]), r3Grid(r3Sash(.271, .74, null, .75, 1.5), [2, 3]), { ...r3Door(.21, '#f1f1ee', .45), w: .9 }, r3Sash(.06, .9, null, .95, 1.25), r3Grid(r3Sash(.696, .74, null, .75, 1.5), [2, 3]), r3Grid(r3Sash(.729, .74, null, .75, 1.5), [2, 3]),
      { ...r3Door(.777, '#f1f1ee', .45), w: .9 }, { ...r3Lamp(.7515), y: 1.6 },
      r3Sash(.888, .9, null, .95, 1.25), overhead(.415, 2.6, 2.1, 'front', '#d9d2c3'), overhead(.585, 2.6, 2.1, 'front', '#d9d2c3'),
      r3Drain(.995), ...r3Lights('right', [.3, .7], .85, .95, 1.2)],
    outline: [[839.44, 1666.75], [815.35, 1667.14], [815.23, 1657.44], [823.23, 1657.35], [823.2, 1654.75], [831.3, 1654.65], [831.33, 1657.25], [839.33, 1657.15]],
  }],
  // Small detached garage in dark green vertical boards under a green
  // standing-seam gable: its street end has a white overhead door with a row
  // of four lights over the west half, the east side one small window (4396).
  [610000316, [4396], {
    style: r3SteelRoof({ wall: 'wood', wallColour: '#3e5442', roofColour: '#4c6a55', trim: '#3a4d3e' }, .45),
    fit: { ...r3Base(.1, '#9d998f'), blankFaces: ['back', 'right'] },
    add: [r3Overhead(.3, 2.4, 2.0, 'front', '#efeeea', { windows: 4 }),
      r3Grid(r3Sash(.45, .55, null, 1.2, .7, 'left'), [1, 1])],
  }],
  // White lap-sided cottage under a silver standing-seam roof with a red
  // brick chimney: its east gable end faces up the street, a low flat-roofed
  // white wing behind it; the street wall has two sashes and a porch across
  // the forward west half on three dark posts with a dark rail (4396, 4394).
  [447152014, [4396, 4394], {
    style: { ...r3SteelRoof(r3Siding('#efefeb', '#b9bdbe', '#f4f4f1')), roofColour: '#6f9683' },
    fit: { ...r3Base(.35, '#a3a097'),
      parts: sections(-1.583, 237.94, [787.01, 1657.41, 4.7, 10, 3.6, 6.1, 'gable', 'd'], [791.78, 1659.4, 6, 5.7, 3.7, 6], [796.63, 1659.39, 4.3, 5, 3.2, 4.9], [794.53, 1663.52, 8.6, 3, 2.7, 3]) },
    add: [r3Sash(.17, .8, null, 1.0, 1.4), r3Sash(.4, .8, null, 1.0, 1.4),
      { ...r3Door(.62, '#eeeeea', .45), w: .9 }, r3Sash(.82, .8, null, 1.0, 1.4),
      r3Sash(.5, .75, null, 1.0, 1.45, 'left'),
      r3Stack([792.5, 1659.0], 237.692, 6.6, '#9a4e3c')],
    outline: [[798.85, 1664.87], [790.15, 1664.97], [790.11, 1662.17], [784.81, 1662.24], [784.7, 1652.54], [789.2, 1652.48], [789.25, 1656.68], [794.55, 1656.62], [794.55, 1657.12], [798.75, 1657.07]],
  }],
]);

// ====================================================== Central: Mechanic Street

// Scene 4413, Mechanic Street at the bend, looking south-south-west (June 2026).
const r3MechanicRanch = r3Frame(544.02, 1478.63, -.374, 237.47);
r3Scene(4413, 'Mechanic Street', [554.63, 1453.7], [
  // Pale blue vinyl ranch under grey shingles, mapped without a roof: a
  // side-gabled main block and, set back at its west end, a lower gabled
  // garage wing with a white overhead door with four lights and a small side
  // window. The main front has the white storm door over stoop steps with a
  // black rail, then two pairs of windows between brown shutters (4413, 4412).
  [205082292, [4413, 4412], {
    style: { ...r3Siding('#bccad5', '#76787a', '#f1f2f0'), shutters: '#5d4535' },
    fit: { ...r3Base(.35, '#8f8f8c', 'block'),
      parts: [r3MechanicRanch(-1.4, 5.5, -5.0, 6.6, 2.7, 5.2, 'gable', 'u', { continuous: true }),
        r3MechanicRanch(-6.2, -1.4, -5.0, 3.5, 2.45, 4.3, 'gable', 'u')] },
    add: [r3Overhead(.2, 3.0, 2.05, 'front', '#f2f2ef', { windows: 4 }),
      { ...r3Door(.53, '#f2f2ef', .45), w: .9 },
      r3Shut(r3Grid(r3Sash(.665, 1.55, null, .95, 1.25), [2, 1]), '#5d4535'),
      r3Shut(r3Grid(r3Sash(.885, 1.45, null, .95, 1.25), [2, 1]), '#5d4535'),
      r3Porch(.49, .58, .9, 'none', 0, { railing: true, railPattern: 'open', colour: '#262728', deckColour: '#a6a39b', stepAt: .2 }),
      r3Sash(.55, .6, null, 1.2, .9, 'left'), r3Drain(.41), r3Drain(.995)],
  }],
  // White vinyl ranch, its low gable end to the street and its long east side
  // toward the bend: three sashes along that side, a grey block foundation (4413).
  [432269875, [4413], {
    style: r3Siding('#eceeec', '#6e7175', '#f4f4f2'),
    fit: r3Base(.4, '#9a9a96', 'block'),
    add: [...r3Lights('left', [.337, .58, .86], .8, 1.05, 1.05), r3Drain(.99, 'left')],
  }],
  // White lap-sided house behind the trees, drawn in red brick (4413).
  [1053489512, [4413], { style: { ...r3Siding('#ecece7', '#6d6f70', '#f2f2ef'), roofColour: '#8f957f' }, fit: { ...r3Base(.4, '#a3a098'), parts: sections(-0.0088, 236.57, [577.16, 1487.18, 7.4, 9.2, 3, 6.5, 'gable', 'd'], [573.61, 1486.86, 8.1, 3.3, 3.3, 5.5], [569.26, 1487.1, 7.3, 6.6, 2.7, 5, 'gable', 'd']) },
    add: [kitPorch(0, .92, 2.2, 'shed', 3, { hipped: true, postWidth: .24, colour: '#eeeeea', roofRise: .5, roofColour: '#8f957f', railing: true, postBase: { width: .5, height: .9, colour: '#87473a', material: 'brick', toGrade: true }, deckColour: '#8a857c', stepAt: .5 }), kitDoor(.55, '#eeeeea', .5), kitSash(.22, 1, null, .9, 1.45), kitSash(.76, 1, null, .9, 1.45), gableLight(.44, .95, 4.1, 1.35), { kind: 'dormer', face: 'left', pos: [578.18, 1489.72], style: 'gable', w: 2, wallHeight: 1.3, rise: 1 }, { ...pair(.5, 1.7, .9, 1.45, 'left'), shutters: '#7a7463' }, kitSash(.77, 1.05, '#7a7463', .9, 1.45, 'left'), kitSash(.2, .8, null, .9, 1.3, 'left'), ...lights('right', [.15, .55, .8]), ...lights('back', [.35, .7])],
    outline: [[565.99, 1490.88], [565.93, 1483.58], [571.93, 1483.53], [571.92, 1482.83], [575.22, 1482.8], [575.23, 1483.5], [581.73, 1483.44], [581.79, 1490.74]] }],
]);

// ========================================================== Central: Vine Street

// Scene 4177, Vine Street north of Ann, looking east-south-east (June 2026).
const r3VineMint = r3At(458.3, 1935.37, -1.705);
r3Scene(4177, 'Vine Street', [432.3, 1920.5], [
  // Pale mint vinyl cottage with white trim under a low light-grey gable
  // that faces the street, a red brick chimney near its north-west corner:
  // a double window and a high three-light ribbon on the front, the door at
  // the south end under a small shed hood, and a flat-roofed open carport on
  // slim white posts along the north side (4177, 4181).
  [350300327, [4177, 4181], {
    style: r3Siding('#bfe0d6', '#a6abab', '#eef2f0'),
    fit: r3Base(.4, '#9c9a94', 'block'),
    add: [r3Grid(r3Sash(.15, 1.5, null, .9, 1.25), [2, 1]),
      { kind: 'window', u: .46, w: 3.2, y: 1.45, h: .7, face: 'front', panes: [4, 1] },
      { ...r3Door(.9, '#f1f1ee', .45), w: .85 },
      r3Porch(.82, 1.0, 1.3, 'shed', 1, { roofRise: .2, colour: '#eef2f0', roofColour: '#a6abab' }),
      r3Porch(.42, 1.0, 3.6, 'shed', 3, { face: 'left', roofRise: .12, postWidth: .1, colour: '#eef2f0', roofColour: '#b4b8b8',
        deckColour: '#a8a59c' }),
      r3Stack(r3VineMint(-4.5, 4.0), 237.72, 5.4, '#a24b3a'), r3Drain(.995)],
  }],
  // Greige lap-sided bungalow under a dark hip, a front-gabled porch across
  // its south half on white posts with a grey stone pier, white rail and a
  // white gable; one sash north of the porch (4177).
  [543463769, [4177], {
    style: r3Siding('#c2b9a3', '#6c6862', '#f0efea'),
    fit: r3Base(.5, '#9a958b'),
    add: [r3Sash(.12, .9, null, .95, 1.3), { ...r3Door(.62, '#efeee9', .45), w: .9 }, r3Sash(.85, 1.0, null, .95, 1.3),
      r3Porch(.32, 1.0, 2.4, 'gable', 3, { colour: '#f0efea', roofColour: '#6c6862', railing: true, deckColour: '#9d988e', stepAt: .45,
        postBase: { colour: '#8e8a82', material: 'stone', width: .45, height: .9, toGrade: true } })],
  }],
  // Cream lap-sided two-storey (drawn as a brick cottage with a dormer): a
  // shed porch on white posts with a white rail across its street front, one
  // sash upstairs at the south end (4177). The scan's eaves sit at the
  // porch roof; the walls rise to the second floor.
  [349567466, [4177], {
    style: { ...r3Siding('#eceadf', '#7e7a73', '#f4f3ee'), form: 'two-storey', storeys: 2 },
    fit: { ...r3Base(.6, '#a29e95'), parts: sections(3.1372, 237.21, [458.98, 1912.39, 7.8, 9.5, 6.6, 10, 'hip', 'd'], [461.25, 1915.43, 5.9, 4.6, 6.6, 8.7], [456.04, 1914.26, 4.1, 4.8, 6.6, 8.7, 'gable', 'd'], [466.39, 1913.41, 9.9, 5.7, 3.6, 5.8, 'gable', 'd'], [465.46, 1919.36, 2.8, 7.6, 3.2, 3.7, 'gable', 'd']) },
    add: [r3Porch(0, .63, 2.4, 'shed', 4, { colour: '#f4f3ee', roofColour: '#7e7a73', railing: true, deckColour: '#9a8f80', stepAt: .35, hipped: true, roofRise: .9, eave: 2.75, datum: 237.21 }),
      r3Sash(.12, .85, null, .9, 1.4), { ...r3Door(.35, '#efeee9', .45), w: .9 }, r3Sash(.58, .85, null, .9, 1.4),
      r3Porch(.02, .33, 1.9, 'shed', 3, { face: 'right', roofRise: .9, eave: 2.75, datum: 237.21, colour: '#f4f3ee', roofColour: '#7e7a73', deckColour: '#9a8f80' }),
      { ...r3Sash(.425, 1.8, null, .9, 1.45, 'right'), style: 'bay' }, r3Sash(.425, .85, null, 4.0, 1.4, 'right'), r3Sash(.12, .85, null, 4.1, 1.3, 'right'), r3Sash(.27, .75, null, 4.1, 1.3, 'right'),
      r3Sash(.16, .85, null, 4.0, 1.4), r3Sash(.45, .85, null, 4.0, 1.4)],
    outline: [[469.22, 1908.45], [469.27, 1920.75], [461.67, 1920.78], [461.66, 1918.38], [458.96, 1918.39], [458.95, 1916.29], [453.65, 1916.32], [453.64, 1908.51]],
  }],
]);

// Scene 4162, Vine Street south of Ann, looking north-west (June 2026).
r3Scene(4162, 'Vine Street', [432.71, 2005.58], [
  // Cream lap-sided foursquare under a grey-brown hip with a hipped dormer
  // of two louvred lights; one sash upstairs. A hipped porch across the
  // front stands high on a white lattice skirt with brown wooden rails,
  // stone piers under white posts and wooden steps with rails at the north
  // end; a green glazed door with a lantern (4162).
  [464959941, [4162], {
    style: r3Siding('#e8e3cd', '#7c7469', '#f2f0e8'),
    fit: r3Base(1.1, '#9c9a94', 'block'),
    add: [r3Sash(.765, .95, null, 4.3, 1.35), { kind: 'dormer', face: 'front', pos: .47, style: 'hip', w: 2.4, wallHeight: 1.0, windowPanes: [1, 1] },
      { ...r3Door(.78, '#3f7a5e', .55), w: .9 }, { ...r3Lamp(.69), y: 1.9 }, { ...r3Door(.37, '#5a3324', .5), w: .85 },
      r3Sash(.2, .9, null, .9, 1.4), r3Sash(.55, .9, null, .9, 1.4), r3Sash(.3, .9, null, 4.3, 1.35),
      r3Porch(0, 1, 2.8, 'shed', 3, { hipped: true, roofRise: .6, colour: '#f2f0e8', roofColour: '#7c7469', railing: true,
        balusterColour: '#8a5d40', deckColour: '#8b6b50', skirt: 'lattice', skirtColour: '#f2f0e8', stepAt: .86, stepRails: true,
        stepRailColour: '#8a5d40', postBase: { colour: '#8e857a', material: 'stone', width: .5, height: 1.0, toGrade: true } })],
  }],
  // Foursquare in royal-blue siding upstairs and peeling white siding below
  // on a blue-painted base, under a white hip: two sashes a floor on the
  // south side, two upstairs on the front over a shed porch on two thick
  // white square posts with a solid white rail, two doors and a lantern (4162).
  [793489956, [4162], {
    roofType: 'hip',
    style: { ...r3Siding('#3c57ad', '#e2e2de', '#f1f1ee'), form: 'two-storey', storeys: 2,
      wall2: { where: 'lower', material: 'siding', colour: '#e6e6e1' } },
    fit: r3Base(.45, '#46609f', 'block'),
    add: [r3Sash(.27, .85, null, 3.7, 1.3), r3Sash(.66, .85, null, 3.7, 1.3),
      { ...r3Door(.3, '#4b3a30', .5), w: .9 }, { ...r3Door(.69, '#4b3a30', .5), w: .85 }, { ...r3Lamp(.1), y: 1.9 },
      r3Porch(0, 1, 2.5, 'shed', 3, { roofRise: .35, postWidth: .3, colour: '#f1f1ee', roofColour: '#7a6857', railing: true, solidRail: true,
        deckColour: '#9a9a96', stepAt: .97 }),
      r3Sash(.22, .85, null, 3.7, 1.3, 'left'), r3Sash(.7, .85, null, 3.7, 1.3, 'left'),
      r3Sash(.225, .6, null, 1.2, .8, 'left'), r3Sash(.705, .85, null, .9, 1.3, 'left')],
  }],
]);

// ========================================================== Central: Gale Street

// Scene 4512, Gale Street west of Herriman, looking south-east (June 2026).
const r3GaleGable = r3At(795.58, 1918.12, -.02);
r3Scene(4512, 'Gale Street', [790.86, 1899.47], [
  // Weathered cream lap-sided front-gable house with a louvred vent in the
  // gable and a brick chimney behind: a hipped shingle porch across the front
  // on a white square post over a dark brick pier, one big sash under it (4512).
  [45827342, [4512], {
    style: r3Siding('#e6dbbd', '#776d66', '#efeadb'),
    fit: r3Base(.45, '#8e8a83'),
    add: [r3Sash(.53, 1.2, null, .85, 1.45), { ...r3Door(.32, '#ecebe4', .45), w: .9 },
      r3Vent(.5, 4.0, 'front', .5, .45),
      r3Porch(.21, .97, 2.2, 'shed', 2, { hipped: true, roofRise: .5, postWidth: .3, colour: '#efeadb', roofColour: '#776d66',
        deckColour: '#8a7e70', postBase: { colour: '#6f3a2e', material: 'brick', width: .5, height: .85, toGrade: true } }),
      r3Stack(r3GaleGable(2.2, 3.5), 231.875, 6.3, '#8d4a3a'), r3Drain(.99)],
  }],
  // Cream lap-sided bungalow under a grey hip with a front-gabled porch on
  // white posts over dark brick piers, a white lattice skirt and steps with a
  // wooden rail at its west end; the glazed white door and one sash under
  // the porch, a sash on the west side (4512, 4501).
  [961119822, [4512, 4501], {
    style: r3Siding('#e5dcc0', '#8b8c89', '#f0eee6'),
    fit: r3Base(.7, '#8f8b84'),
    add: [{ ...r3Door(.52, '#efeee9', .5), w: .9 }, r3Sash(.85, .9, null, .9, 1.35), r3Sash(.2, .9, null, .9, 1.35),
      r3Porch(.15, .92, 2.4, 'gable', 3, { colour: '#f0eee6', roofColour: '#8b8c89', gableSiding: true, deckColour: '#8a7e70',
        skirt: 'lattice', skirtColour: '#f0eee6', stepAt: .2, stepRails: true, stepRailColour: '#7d6450',
        postBase: { colour: '#6f3a2e', material: 'brick', width: .45, height: .8, toGrade: true } }),
      ...r3Lights('right', [.25, .6], .85, .9, 1.3)],
  }],
]);

// Scene 4493, Gale at Martin, looking south-east (June 2026).
r3Scene(4493, 'Gale Street', [673.07, 1903.94], [
  // Tan vinyl ranch under grey shingles (drawn white with a chimney): its
  // north gable end has one narrow sash; along Gale two sashes, then the
  // glazed door and a sash under a lower shed porch roof on three slim white
  // posts at the south end; a white downspout at the gable corner (4493).
  [841450463, [4493, 4497], {
    style: r3Siding('#b9ae96', '#7b7973', '#f1f0ea'),
    fit: r3Base(.35, '#b3b0a8'),
    add: [r3Sash(.28, .55, null, .9, 1.3, 'left'),
      r3Sash(.2, .85, null, .9, 1.3), r3Sash(.485, .65, null, 1.1, 1.0), { ...r3Door(.615, '#efeee9', .45), w: .85 },
      r3Sash(.73, .8, null, .9, 1.25),
      r3Porch(.58, 1.0, 2.0, 'shed', 3, { roofRise: .3, postWidth: .12, colour: '#f1f0ea', roofColour: '#7b7973', deckColour: '#a9a69e' }),
      r3Drain(.01), r3Drain(.995, 'left')],
  }],
]);

// Scene 4501, Gale Street west of Herriman, looking south-east (June 2026).
r3Scene(4501, 'Gale Street', [702.02, 1902.34], [
  // Pale sage vinyl house under grey shingles, its north end a gable with a
  // round vent: a small front-gabled entry hood over the white door and
  // concrete steps, a sash beside it; along the west side a gridded double
  // window and a small high one (4501).
  [1015792448, [4501], {
    roofType: 'gable',
    style: r3Siding('#c8d2c3', '#7f8180', '#f1f2ee'),
    fit: r3Base(.4, '#a19e96'),
    add: [r3Sash(.3, .6, null, .9, 1.25), { ...r3Door(.5, '#f1f1ee', .45), w: .85 }, r3Sash(.75, .65, null, .9, 1.25),
      { ...r3Vent(.5, 3.9, 'front', .45, .45), shape: 'round' },
      r3Porch(.38, .66, 1.3, 'gable', 0, { roofOnly: true, roofRise: .5, colour: '#f1f2ee', roofColour: '#7f8180' }),
      r3Grid(r3Sash(.26, 1.4, null, .9, 1.2, 'right'), [4, 2]), r3Sash(.55, .5, null, 1.5, .6, 'right'), r3Drain(.99)],
  }],
  // Mapped as a house: a two-door garage in pale grey vertical boards with a
  // bare wood rake under a steep front gable; two wide white overhead doors
  // under a band of bare plywood (4501).
  [572114534, [4501], {
    kind: 'garage', from: 'house',
    parts: [{ c: [709.095, 1920.18], w: 5.305, d: 8.493, angle: .042, type: 'gable', eave: 3.0, ridge: 5.1, ridgeDir: .042, datum: 231.92 }],
    style: { wall: 'wood', wallColour: '#dcdcd2', roofColour: '#6e6b66', trim: '#8f704f' },
    fit: { ...r3Base(.1, '#a3a098'), blankFaces: ['left', 'right', 'back'] },
    add: [r3Overhead(.27, 3.0, 2.3, 'front', '#f2f2ee'), r3Overhead(.73, 3.0, 2.3, 'front', '#f2f2ee'),
      { kind: 'cladding', face: 'front', u0: .1, u1: .9, y0: 2.5, y1: 2.9, colour: '#b8955f', material: 'wood' }],
  }],
]);

// ===================================================== Central: Easton, Jackson, Clay

// Scene 4482, Easton Street north of Webster, looking north-west (June 2026).
r3Scene(4482, 'Easton Street', [594.99, 1681.28], [
  // Tan vinyl cottage on a dark brown base under a pale grey gable, drawn as
  // a brick hip ranch. Its south wall has a sash and a glazed white door
  // behind a wooden deck with dark rails on a white lattice skirt; the east
  // gable end has a louvred vent over three sashes and a grey shed awning on
  // four slim posts over a concrete slab along it (4482).
  [753265175, [4482], {
    roofType: 'gable',
    style: r3Siding('#cdbf99', '#9a958b', '#f0efe9'),
    fit: r3Base(.5, '#5e4b3d'),
    add: [r3Sash(.17, .75, null, .95, 1.3, 'back'), { ...r3Door(.54, '#f1f0ea', .45, 'back'), w: .85 },
      r3Porch(0, .9, 3.2, 'none', 0, { face: 'back', railing: true, balusterColour: '#3a2e27', colour: '#3a2e27',
        deckColour: '#6d5646', skirt: 'lattice', skirtColour: '#f2f2ee', stepAt: .95 }),
      r3Sash(.19, .7, null, 1.2, .9, 'left'), r3Sash(.51, .75, null, .9, 1.4, 'left'), r3Sash(.9, .7, null, 1.0, 1.1, 'left'),
      r3Vent(.5, 3.9, 'left', .35, .55),
      r3Porch(0, .82, 3.6, 'shed', 4, { face: 'left', postWidth: .1, colour: '#6e5a48', roofColour: '#8f8b84',
        deckColour: '#a5a29a', roofRise: .3 })],
  }],
  // Pale lilac vinyl house under a dark grey roof (drawn in tan brick); its
  // south-east wing is an open carport: a low grey metal roof on white posts
  // screened by white lattice on the east side. A gridded pair and a sash on
  // the east wall north of it (4482).
  [949813606, [4482], {
    parts: [
      { c: [563.3, 1662.1], w: 14.7, d: 7.7, angle: 3.12, type: 'hip', eave: 4, ridge: 5.9, ridgeDir: 3.12, datum: 234.404 },
      { c: [569, 1669], w: 7.3, d: 3.4, angle: 3.12, type: 'gable', eave: 2.4, ridge: 2.8, ridgeDir: 3.12, datum: 234.404,
        open: { postWidth: .12, colour: '#efefea' } },
    ],
    style: { ...r3Siding('#cbc6d3', '#4e5358', '#f1f1ee'), wallColour: '#d2d0d6' },
    fit: { ...r3Base(.45, '#a3a098'), outlineWalls: true },
    add: [r3Grid(r3Sash(.46, 1.6, null, .95, 1.25, 'left'), [4, 2]), r3Sash(.77, .85, null, .95, 1.25, 'left'),
      r3Fence([[570.48, 1665.3], [570.62, 1672.45]], 2.0, '#f2f2ee', 'picket')],
    outline: [[567.16, 1669.43], [559.36, 1669.43], [559.36, 1654.73], [567.06, 1654.73]],
  }],
  // Pale grey ribbed-metal shed under a light grey metal roof (4482).
  [321637542, [4482], { style: r3SteelRoof({ wall: 'metal', wallColour: '#d5d8d6', roofColour: '#c9cccb', trim: '#e9eae8' }) }],
]);

// Scene 4194, Jackson Street, looking north (May 2026).
r3Scene(4194, 'Jackson Street', [494.41, 1739.08], [
  // Red brick ranch under a near-black gable, its west gable end in tan
  // grooved plywood with a white storm door; along Jackson a tall sash, the
  // white door behind black iron stair rails, and two more sashes (4194).
  [857246387, [4194, 4199], {
    style: { ...r3Brick('#8b4a3b', '#303437', '#ecebe5'), wall2: { where: 'gables', material: 'wood', colour: '#cbb38b' } },
    fit: r3Base(.4, '#a19d95'),
    add: [r3Sash(.095, .8, null, .7, 1.5), { ...r3Door(.22, '#efeee9', .5), w: .85 }, r3Sash(.34, 1.0, null, .8, 1.3), r3Sash(.52, 1.0, null, .8, 1.3),
      { ...r3Door(.31, '#efeee9', .5, 'left'), w: .85 },
      { kind: 'cladding', face: 'left', u0: 0, u1: .265, y0: -.08, y1: 9, colour: '#cbb38b', material: 'wood', vertical: true },
      { kind: 'cladding', face: 'left', u0: .355, u1: 1, y0: -.08, y1: 9, colour: '#cbb38b', material: 'wood', vertical: true },
      { kind: 'cladding', face: 'left', u0: .265, u1: .355, y0: 2.1, y1: 9, colour: '#cbb38b', material: 'wood', vertical: true }],
  }],
  // White lap-sided garage behind, a basketball hoop on its drive (4194).
  [669339791, [4194], { style: r3Siding('#eeeeea', '#5d6063', '#f2f2ef'), fit: r3Base(.1), add: [r3Overhead(.5, 2.6, 2.1)] }],
]);

// Scene 4201, Jackson Street, looking south (May 2026).
r3Scene(4201, 'Jackson Street', [534.64, 1738.85], [
  // Cream lap-sided bungalow under a brown standing-seam front gable: a
  // front-gabled porch with knee braces across most of the front on square
  // white posts over a solid white rail, a gridded window and the white door
  // under it; two sashes down the west side (4201).
  [765800696, [4201], {
    roofType: 'gable',
    style: r3SteelRoof(r3Siding('#e2d6b0', '#6f5d4c', '#f1efe8')),
    fit: r3Base(.8, '#a8a49b'),
    add: [r3Porch(0, .8, 2.6, 'gable', 3, { colour: '#f1efe8', roofColour: '#6f5d4c', gableSiding: true, braces: true,
        railing: true, solidRail: true, deckColour: '#9b9488' }),
      r3Grid(r3Sash(.33, 1.1, null, .85, 1.4), [2, 2]), { ...r3Door(.66, '#efeee9', .5), w: .9 }, r3Sash(.91, .6, null, .9, 1.4),
      r3Sash(.09, .55, null, .9, 1.4, 'right'), r3Sash(.3, .8, null, .9, 1.3, 'right'), r3Drain(.99)],
  }],
  // Mapped as a house: a white lap-sided garage, its front gable and wide
  // white overhead door facing the alley to the north (4201, 4123).
  [1067332467, [4201, 4123, 3217], {
    kind: 'garage', from: 'house', camera: [529.17, 1837.2],
    style: r3Siding('#e6e8e6', '#8d8f8c', '#f2f2ef'),
    fit: { ...r3Base(.1), blankFaces: ['left', 'right', 'front'] },
    add: [r3Overhead(.5, 4.2, 2.15, 'back')],
  }],
]);

// Scene 4123, Clay Street north of Jackson, looking north (May 2026).
r3Scene(4123, 'Clay Street', [499, 1837.51], [
  // Low cream lap-sided house under grey shingles (4123).
  [163348168, [4123], { style: r3Siding('#e6dcc0', '#6f7173', '#f1f0ea'), fit: r3Base(.35) }],
]);

// ================================================= East: St Louis and Chicago Avenues

// Scene 2833, St Louis Avenue, looking east into the brick court (May 2026).
r3Scene(2833, 'St Louis Avenue', [1533.29, 1802.7], [
  // Single-storey unit in buff brick under a low brown hip with a wide
  // white fascia (drawn in blue siding with a chimney): a wide window and a
  // narrower one on its street end, each under a dark brown panel (2833).
  [2395597137, [2833], {
    parts: [r3Box([1558.19, 1783.74], [1585.07, 1795.59], 233.12, 2.6, 3.9, 'gable', 'ew')],
    style: r3Brick('#b9a68c', '#77695d', '#f2f1ec'),
    fit: r3Base(.2, '#a29d94'),
    add: [{ ...r3Grid(r3Sash(.42, 1.7, null, .35, 2.4), [2, 1]), frame: '#5a4636' }, { ...r3Sash(.76, 1.4, null, .3, 1.9), frame: '#5a4636' },
      { kind: 'cladding', face: 'front', u0: .17, u1: .25, y0: 0, y1: 2.6, colour: '#5d4a3a', material: 'wood' },
      { ...r3Door(.45, '#6b5442', .5, 'right'), w: .9 }, r3Sash(.3, 1.4, null, .8, 1.2, 'right'), r3Sash(.62, 1.4, null, .8, 1.2, 'right')],
  }],
  // Its twin across the walk in red-brown brick (drawn in tan siding with a
  // double garage door): windows under dark panels, the entry on its north
  // side (2833, 2829).
  [2232638049, [2833, 2829], {
    parts: [r3Box([1558.22, 1809.78], [1585.16, 1821.6], 234.57, 2.6, 3.9, 'gable', 'ew')],
    style: r3Brick('#7d6150', '#77695d', '#f2f1ec'),
    fit: r3Base(.2, '#a29d94'),
    add: [{ ...r3Sash(.24, 1.2, null, .15, 1.95), frame: '#4a3a2e' }, { ...r3Sash(.53, 1.5, null, .15, 2.35), frame: '#4a3a2e' }, { ...r3Sash(.8, 1.2, null, .15, 1.95), frame: '#4a3a2e' },
      { ...r3Door(.55, '#6b5442', .5, 'left'), w: .9 }, r3Sash(.3, 1.4, null, .8, 1.2, 'left'), r3Sash(.8, 1.4, null, .8, 1.2, 'left')],
  }],
]);

// Scene 2893, Chicago Avenue at Paul, looking south-west (May 2026).
r3Scene(2893, 'Chicago Avenue', [1424.76, 1620.82], [
  // Mapped as a 5 x 4 m shed: a long, narrow weathered white cottage under
  // a grey gable with dark blue fascias, its outline only the north end.
  // Along the street a small window, the storm door under a gabled hood
  // between dark blue shutters, a low deck with grey iron rails and a
  // shuttered sash; the north gable end has a vent over two windows, one
  // with an air conditioner (2893, 2892). The outline runs on south along
  // the same wall to the photographed length.
  [665864210, [2893, 2892], {
    kind: 'house', from: 'shed',
    extra: { poly: [[1401.39, 1644.23], [1405.73, 1644.47], [1406.39, 1632.89], [1402.05, 1632.65]] },
    parts: [{ c: [1403.89, 1638.56], w: 11.6, d: 4.36, angle: .057, ridgeDir: .057, type: 'gable', eave: 2.7, ridge: 4.3, datum: 238.81 }],
    style: r3Siding('#e6e6e0', '#6e6c69', '#2e3550'),
    fit: r3Base(.35, '#9d998f'),
    add: [r3Sash(.09, .6, null, 1.0, 1.0), { ...r3Door(.58, '#ecebe6', .5), w: .85 }, r3Shut(r3Sash(.81, .95, null, .9, 1.3), '#2c3346'),
      r3Porch(.53, .63, 1.0, 'gable', 0, { roofOnly: true, roofRise: .4, colour: '#ecebe6', roofColour: '#2e3550' }),
      r3Porch(.42, .86, 1.6, 'none', 0, { railing: true, balusterColour: '#8c8f90', colour: '#8c8f90', deckColour: '#8f8a80' }),
      r3Shut(r3Sash(.3, .8, null, .9, 1.3, 'right'), '#2c3346'), r3Sash(.78, .7, null, .9, 1.35, 'right'),
      r3Vent(.52, 3.45, 'right', .3, .45), r3Drain(.99)],
  }],
  // Behind it a plain white lap-sided building under a grey hip, no window
  // on its street side (2893).
  [460522048, [2893], { style: r3Siding('#ecebe6', '#6f6e6b', '#efeeea'), fit: { ...r3Base(.3), blankFaces: ['front', 'right'] } }],
]);

// ================================================================ Central: Woodward

// Scene 4271, Woodward Street east of Easton, looking east (June 2026).
r3Scene(4271, 'Woodward Street', [848.71, 1684.77], [
  // Mapped as a house with a porch and big windows: a pale steel garage,
  // ribbed panels under a low white standing-seam gable, two wide white
  // overhead doors, and a blue band at its corners and the pier between the
  // doors (4271, 4269).
  [734336588, [4271, 4269], {
    kind: 'garage', from: 'house',
    reshape: parts => parts.map(p => ({ ...p, eave: 2.9, ridge: 3.6 })),
    style: r3SteelRoof({ wall: 'metal', wallColour: '#a3c0e4', roofColour: '#eef0ef', trim: '#e9edf0', metalPanelWidth: .9 }, .9),
    fit: { ...r3Base(.1), blankFaces: ['left', 'right', 'back'] },
    add: [r3Overhead(.31, 4.9, 2.3), r3Overhead(.766, 4.9, 2.3),
      ...[[0, .113], [.506, .572], [.96, 1]].map(([u0, u1]) =>
        ({ kind: 'cladding', face: 'front', u0, u1, y0: -.08, y1: .95, colour: '#4f8fd6', material: 'metal' }))],
  }],
]);

// ====================================================================== East: Linn

// Scene 2908, Linn Street, looking south-east (May 2026).
r3Scene(2908, 'Linn Street', [1374.85, 1804.51], [
  // Cream lap-sided house under a dark brown ribbed steel hip (drawn as a
  // tan cottage behind a 4 m grey "shed"): sashes between maroon shutters
  // along the street, a low wooden deck with a white rail across the north
  // part of the front where the shed was mapped (2908).
  [261093934, [2908], {
    style: r3SteelRoof(r3Siding('#e8e1c8', '#4a3a33', '#f1efe8'), .38),
    fit: r3Base(.35, '#a19d95'),
    add: [r3Shut(r3Sash(.4, .9, null, .9, 1.3), '#5e2a30'), r3Shut(r3Sash(.673, .9, null, .9, 1.2), '#5e2a30'),
      r3Shut(r3Sash(.88, .7, null, .95, 1.15), '#5e2a30'), { ...r3Door(.2, '#efeee9', .5), w: .9 },
      r3Porch(0, .62, 2.4, 'none', 0, { railing: true, balusterColour: '#f2f1ec', colour: '#f2f1ec', deckColour: '#8b6f55', stepAt: .5 })],
    planting: [r3Shrub(.75, 1.4, 1.0)],
  }],
]);

// ============================================================ Central: Herriman

// Scene 4169, Herriman Street at Vine, looking south-west (June 2026).
r3Scene(4169, 'Herriman Street', [474.81, 1978.37], [
  // White lap-sided foursquare under a low brown hip with a brick chimney at
  // its peak (drawn as a red brick gable house with a front porch). The
  // north-west side has a black board over the door, a wooden deck on posts
  // with two runs of steps, and sashes on both floors; the north-east front
  // a sash and a gridded window below, two sashes above (4169).
  [801815917, [4169], {
    style: { ...r3Siding('#eeeeea', '#6b5243', '#f3f3f0'), form: 'two-storey', storeys: 2 },
    fit: { ...r3Base(.6, '#8a7f74', 'stone'), parts: sections(-1.5358, 239.02, [455.97, 1989.56, 12, 10.1, 6.4, 9.2, 'hip']) },
    add: [r3Sash(.23, .85, null, 3.6, 1.3, 'left'), r3Sash(.65, .85, null, 3.6, 1.3, 'left'),
      r3Sash(.11, .7, null, 1.1, .9, 'left'), r3Sash(.35, .85, null, .9, 1.3, 'left'), { ...r3Door(.59, '#eeeeea', .5, 'left'), w: .9 },
      { kind: 'cladding', face: 'left', u0: .22, u1: .74, y0: 2.4, y1: 2.65, colour: '#1f1f1f', material: 'wood' },
      r3Porch(0, .66, 2.2, 'none', 0, { face: 'left', railing: true, balusterColour: '#7d6450', colour: '#7d6450', deckColour: '#7d6450', stepAt: .32 }),
      
      
      r3Stack([457.3, 1988.75], 239.02, 10.2, '#8d4a3a'),
      r3Sash(.2, .8, null, .9, 1.3), { ...r3Sash(.62, 2.0, null, .8, 1.45), style: 'bay' }, r3Sash(.2, .85, null, 3.6, 1.3), r3Sash(.8, .8, null, 3.6, 1.3)],
    outline: [[461.79, 1994.82], [449.79, 1994.4], [450.15, 1984.3], [462.14, 1984.72]],
  }],
]);

// Scene 4399, Jefferson Street, looking south-west (May 2026).
r3Scene(4399, 'Jefferson Street', [771.62, 1701.67], [
  // Cream lap-sided house under a grey-green shingle hip (drawn as a red
  // brick ranch with a garage door): a wide window on the street front, and
  // on the north side the white door and a sash under a long metal awning
  // on two angled brackets (4399).
  [897783310, [4399], {
    style: r3Siding('#ecebe2', '#7a8070', '#f3f2ec'),
    fit: r3Base(.4, '#a09c93'),
    add: [r3Grid(r3Sash(.91, 1.9, null, .8, 1.3), [2, 2]), r3Sash(.3, .9, null, .9, 1.3), r3Sash(.6, .9, null, .9, 1.3),
      { ...r3Door(.09, '#efeee9', .5, 'right'), w: .85 }, r3Sash(.45, .7, null, .9, 1.3, 'right'),
      r3Porch(.02, .5, 1.1, 'shed', 0, { face: 'right', roofOnly: true, roofRise: .25, colour: '#e3e3df', roofColour: '#c9cbc8' }),
      r3Sash(.8, .8, null, .9, 1.3, 'right')],
  }],
]);

// Scene 2789, Jackson Street east of Washington, looking north-west (May 2026).
r3Scene(2789, 'Jackson Street', [1170.45, 1741.03], [
  // Mapped as a gabled house: a flat-roofed two-storey office in dark red
  // glazed brick with grey shutters, a white Ferrellgas sign board with blue
  // lettering by the door under a small grey awning, and an outside steel
  // stair up the east side to a lattice-screened landing (2789).
  [978915748, [2789], {
    kind: 'commercial', from: 'house',
    reshape: parts => parts.map(p => ({ ...p, type: 'flat', eave: 7.0, ridge: 7.0, ridgeDir: null })),
    style: { ...r3Brick('#8a3b30', '#55585a', '#d9d9d4'), form: 'two-storey', storeys: 2, roof: 'flat' },
    fit: { ...r3Base(.3, '#c9c7c0'), streetDetails: [officeStair()], signText: 'Ferrellgas', signAt: { face: 'front', u0: .29, u1: .51, y0: 2.25, y1: 2.85, board: '#f4f4f2', ink: '#1f4e9c' } },
    add: [r3Shut(r3Sash(.1, .7, null, .9, 1.2), '#8f9497'), { ...r3Door(.23, '#e9e9e6', .5), w: .9 },
      r3Porch(.18, .29, .9, 'shed', 0, { roofOnly: true, roofRise: .3, colour: '#9a9c9c', roofColour: '#8c8f90' }),
      r3Shut(r3Sash(.48, .85, null, .8, 1.4), '#8f9497'), r3Shut(r3Sash(.73, .85, null, .8, 1.4), '#8f9497'),
      ...[.12, .33, .55, .82].map(u => r3Shut(r3Sash(u, .85, null, 3.9, 1.4), '#8f9497')),
      r3Sash(.07, .85, null, 3.9, 1.4, 'right'), r3Sash(.17, .85, null, 3.9, 1.4, 'right'),
      r3Sash(.21, .85, null, .9, 1.2, 'right')],
  }],
]);

// Scene 4253, Jackson Street east of Easton, looking south-south-west (June 2026).
r3Scene(4253, 'Jackson Street', [847.72, 1738.19], [
  // Dark brown brick bungalow under brown shingles with white bracketed
  // gables (drawn in pale siding). Toward Jackson a big gabled dormer with
  // three sashes over a porch on slim white posts and brick piers, two sashes
  // and the glazed door under it and a pair of gridded sashes beyond; the
  // east end's porch is screened; a white-painted chimney (4253).
  [270474633, [4253], {
    style: { ...r3Brick('#6b4434', '#6e5a4a', '#f0efe9'), wall2: { where: 'gables', material: 'siding', colour: '#f1f0ea' } },
    fit: { ...r3Base(.7, '#5f3e31', 'brick'), parts: sections(-0.0118, 236.39, [833.51, 1765.64, 19.7, 10, 3.75, 8.2, 'gable', 'd'], [838.9, 1760.77, 8.3, 3.1, 3.6, 5.7, 'gable', 'd']) },
    add: [r3Grid(r3Sash(.125, 1.0, null, .9, 1.35, 'right'), [2, 2]), { ...r3Door(.2, '#efeee9', .45, 'right'), w: .9 },
      r3Grid(r3Sash(.28, .9, null, 1.0, 1.2, 'right'), [2, 2]), r3Grid(r3Sash(.535, 1.6, null, .9, 1.35, 'right'), [4, 2]),
      
      r3Porch(0, .62, 2.4, 'shed', 4, { face: 'right', roofRise: 1.05, postWidth: .12, colour: '#f0efe9', roofColour: '#6e5a4a',
        deckColour: '#9a948a', stepAt: .2, postBase: { colour: '#6b4434', material: 'brick', width: .55, height: 1.0, toGrade: true }, eave: 2.65, datum: 236.39 }),
      
      r3Stack([837.0, 1762.5], 236.023, 8.9, '#e3e1db', .7, .6), r3Drain(.66, 'right'),
      { kind: 'dormer', face: 'right', pos: [833.25, 1760.59], style: 'gable', w: 4.6, wallHeight: 1.45, panes: [3, 1], windowWidth: 3.0, windowHeight: .85 },
      r3Porch(.5, 1, 2.2, 'gable', 3, { roofRise: 1.9, gableFill: true, gableColour: '#f1f0ea', gableMaterial: 'siding', postWidth: .12, colour: '#f0efe9', roofColour: '#6e5a4a', screen: true,
        deckColour: '#9a948a', postBase: { colour: '#6b4434', material: 'brick', width: .55, height: 1.0, toGrade: true } })],
  }],
]);

// Scene 4394, Webster Street west of Gale, looking north-east (May 2026).
r3Scene(4394, 'Webster Street', [787.99, 1641.13], [
  // Blue-grey vinyl bungalow under a grey standing-seam roof with a red
  // brick chimney (drawn as a red brick house). Toward Webster an open
  // front-gabled porch on square block piers with bracketed eaves and an
  // arched gable vent shelters the white door and two windows (4394).
  [232989349, [4394], {
    parts: [
      { c: [791.6, 1613.4], w: 17.1, d: 10.7, angle: 1.573, type: 'gable', eave: 3.3, ridge: 6.9, ridgeDir: 1.573, datum: 239.117 },
      { c: [795.5, 1606.1], w: 9.3, d: 3.9, angle: 1.573, type: 'gable', eave: 2.5, ridge: 5.5, ridgeDir: .002, datum: 239.117 },
      { c: [792.3, 1620.5], w: 9.8, d: 3.4, angle: 1.573, type: 'gable', eave: 3.0, ridge: 5.1, ridgeDir: .002, datum: 239.117,
        open: { postWidth: .5, colour: '#b5ad9e' } },
    ],
    style: r3SteelRoof(r3Siding('#9aa7b8', '#8c8e8f', '#eeeeea'), .45),
    fit: r3Base(.6, '#b5ad9e', 'block'),
    add: [{ ...r3Door(.45, '#f1f1ee', .45, 'right'), w: .95 }, r3Sash(.55, .8, null, .8, 1.5, 'right'), r3Sash(.67, .8, null, .8, 1.5, 'right'),
      r3Vent(.555, 4.0, 'right', .95, .5), r3Sash(.92, .85, null, .9, 1.3, 'right'),
      r3Stack([794.3, 1614.5], 239.117, 7.8, '#a4523f'), r3Drain(.84, 'right')],
  }],
]);

// Scene 4273, Webster Street at Woodward, looking north-west (May 2026).
r3Scene(4273, 'Webster Street', [848.91, 1640.74], [
  // White lap-sided two-storey under grey shingles (drawn in red brick):
  // its south gable end has brown-shuttered sashes on both floors under a
  // louvred vent; toward the street an enclosed upstairs sun porch of four
  // lights over an open porch and the door, then a two-storey bay of paired
  // sashes under a front cross gable, and a shuttered sash at the north
  // corner (4273).
  [635255533, [4273], {
    style: { ...r3Siding('#efefea', '#6f6e6a', '#f4f4f1'), form: 'two-storey', storeys: 2 },
    fit: { ...r3Base(.4, '#9d998f'), parts: sections(-0.0018, 239.53, [830.01, 1621.1, 8.8, 3.7, 6, 8.1], [833.76, 1621.54, 6.3, 7.6, 5.8, 8, 'gable', 'd']) },
    add: [r3Shut(r3Sash(.18, 1.0, null, .9, 1.45, 'left'), '#76574a'), r3Shut(r3Sash(.18, 1.0, null, 3.6, 1.45, 'left'), '#76574a'), { ...r3Grid(r3Sash(.63, 1.5, null, 3.6, 1.45), [2, 1]), style: 'bay' }, { ...r3Grid(r3Sash(.63, 1.5, null, .8, 1.6), [2, 1]), style: 'bay' }, r3Shut(r3Sash(.3, .7, null, 3.7, 1.3, 'right'), '#4b4f52'), r3Sash(.3, .7, null, 1.0, 1.3, 'right'), r3Vent(.55, 6.6, 'front', .3, .45),
      r3Grid(r3Sash(.58, 2.4, null, 3.5, 1.3, 'left'), [4, 1]), r3Sash(.85, 1.1, null, 3.5, 1.3, 'left'), { ...r3Door(.52, '#efefea', .5, 'left'), w: .9 }, r3Grid(r3Sash(.78, 1.6, null, .9, 1.4, 'left'), [2, 1]), r3Porch(.41, .98, 1.3, 'none', 0, { face: 'left', railing: true, balusterColour: '#e9e9e4', colour: '#e9e9e4', deckColour: '#8f8a82', stepAt: .2 })],
    outline: [[828.27, 1625.4], [828.26, 1616.9], [831.66, 1616.9], [831.66, 1618.6], [837.46, 1618.59], [837.47, 1624.59], [831.67, 1624.6], [831.67, 1625.4]],
  }],
]);

// Scene 4376, Webster Street west of Easton, looking north-east (May 2026).
r3Scene(4376, 'Webster Street', [686.3, 1638.37], [
  // White lap-sided house under brown shingles with a brick chimney (drawn
  // in grey-green): a big white cross gable on its west side over a row of
  // three sashes and a pair; toward Webster a front gable with a small
  // light over a porch with white rails, the door between two sashes (4376).
  [948032826, [4376], {
    style: r3Siding('#eeeeea', '#8f8379', '#f3f3f0'),
    fit: { ...r3Base(.5, '#a19d95'), parts: sections(1.5642, 238.92, [712.08, 1614.45, 10.4, 5.3, 3, 5.5, 'gable', 'd'], [712.71, 1619.19, 9.8, 4.6, 3.1, 6, 'gable', 'd'], [712.63, 1622.14, 10, 3.9, 3.3, 5.4], [712.35, 1625.7, 7.4, 4.4, 2.8, 5, 'gable', 'd']), roofOutline: [[706.86, 1611.83], [717.26, 1611.76], [717.59, 1616.86], [717.64, 1624.06], [716.04, 1624.07], [716.07, 1627.87], [708.67, 1627.92], [708.64, 1624.12], [707.64, 1624.13], [707.6, 1617.13], [706.9, 1617.13]] },
    add: [r3Sash(.28, .6, null, 1.1, 1.0, 'left'), r3Grid(r3Sash(.475, 2.4, null, 1.3, 1.1, 'left'), [3, 2]), r3Grid(r3Sash(.73, 1.6, null, .9, 1.3, 'left'), [2, 2]),
      
      r3Sash(.3, .85, null, .9, 1.3), { ...r3Door(.5, '#efeee9', .45), w: .9 }, r3Sash(.7, .85, null, .9, 1.3),
      
      r3Porch(.17, .84, 2.1, 'main', 3, { surveyedSupports: true, eave: 2.55, datum: 238.92, colour: '#f3f3f0', railing: true, balusterColour: '#f3f3f0',
        deckColour: '#a9a59c', stepAt: .7 }),
      r3Stack([710.0, 1617.5], 238.595, 6.7, '#8d4a3a')],
    outline: [[707.16, 1612.13], [716.96, 1612.07], [716.99, 1616.86], [717.29, 1616.86], [717.34, 1623.76], [715.74, 1623.77], [715.75, 1625.47], [708.95, 1625.52], [708.94, 1623.82], [707.94, 1623.82], [707.89, 1616.92], [707.19, 1616.93]],
  }],
]);

// Scene 4484, Easton Street, looking west-south-west (June 2026).
r3Scene(4484, 'Easton Street', [595.02, 1710.93], [
  // Small pale yellow vinyl cottage under a brown shingle hip (drawn as a
  // red brick Cape with two dormers): one sash between dark brown shutters
  // on its east wall, a low block base (4484).
  [846771727, [4484], {
    style: { ...r3Siding('#ece3b6', '#86634f', '#f2efe2'), roof: 'hip' },
    fit: r3Base(.35, '#9b968c', 'block'),
    add: [r3Shut(r3Sash(.557, .85, null, .9, 1.35), '#3d2f2a')],
  }],
]);

// Scene 4488, Easton Street, looking west (June 2026).
r3Scene(4488, 'Easton Street', [598.88, 1776.94], [
  // Pale blue-grey lap-sided house under grey shingles, its ridge along the
  // street with a big front cross gable (a pair of sashes and a vent) over a
  // shallow bay; a porch on white posts with a lattice skirt wraps the south
  // corner and another on round white columns the north; a row of sashes
  // between (drawn as a white Cape with dormers) (4488).
  [678331922, [4488], {
    style: r3Siding('#9aa9b8', '#7d7a76', '#f2f2ef'),
    fit: { ...r3Base(.5, '#8f8b84'), parts: sections(-0.0068, 233.42, [579.21, 1771.17, 8.6, 11.2, 3.45, 6.4], [579.18, 1767.52, 9.9, 11.2, 3.45, 6.4, 'hip'], [582, 1767.25, 5.8, 5.65, 3.45, 7.3, 'gable', 'd'], [576.27, 1765.54, 5.9, 5, 3.45, 6.1]), roofOutline: [[573.54, 1775.61], [573.45, 1762.51], [584.95, 1762.43], [585.04, 1775.53]] },
    add: [r3Grid(r3Sash(.12, 1.9, null, .9, 1.25), [4, 2]), r3Sash(.29, .7, null, .9, 1.45), r3Sash(.395, .9, null, 1.5, .6),
      r3Sash(.485, .7, null, .9, 1.45), r3Sash(.6, .8, null, .9, 1.45), r3Sash(.71, .7, null, .9, 1.45), r3Sash(.79, .9, null, .9, 1.45), r3Sash(.87, .7, null, .9, 1.45),
      { ...r3Grid(r3Sash(.645, 1.5, null, 4.2, 1.4), [4, 2]), gable: true }, { kind: 'gable-vent', face: 'front', u: .645, y: 6.1, w: .35, h: .45, shape: 'rect' },
      { ...r3Door(.3, '#f2f2ef', .5), face: 'right', w: .9 }, { ...r3Door(.8, '#f2f2ef', .5), face: 'left', w: .9 },
      r3Sash(.12, 1.1, null, .9, 1.45, 'right'), r3Sash(.7, 1, null, .9, 1.45, 'right'), { ...r3Sash(.755, .9, null, 4.1, 1.1, 'right'), gable: true },
      r3Porch(.62, 1, 1.9, 'shed', 3, { face: 'left', roofRise: .4, colour: '#f2f2ef', roofColour: '#7d7a76', railing: true,
        balusterColour: '#f2f2ef', skirt: 'lattice', skirtColour: '#f2f2ef', deckColour: '#9b9892', stepAt: .5 }),
      r3Porch(0, .55, 2.4, 'shed', 5, { face: 'right', hipped: true, roofRise: .5, colour: '#f2f2ef', roofColour: '#7d7a76', railing: true,
        balusterColour: '#f2f2ef', postShape: 'round', postWidth: .22, deckColour: '#9b9892', stepAt: .3 })],
    outline: [[574.03, 1775.1], [573.95, 1763.1], [584.25, 1763.03], [584.33, 1775.03]],
  }],
]);

// ===================================================================== West: Ann

// Scene 1330, the alley north of Ann Street, looking north (June 2026).
r3Scene(1330, 'Ann Street', [93.54, 2037.03], [
  // Weathered pale grey lap-sided two-car garage under a grey gambrel roof,
  // its gambrel end to the alley with two white overhead doors (drawn as a
  // cream gable garage) (1330).
  [216598264, [1330], {
    reshape: parts => parts.map(p => ({ ...p, type: 'gambrel', eave: 2.4, ridge: 4.6, gambrelBreak: [.6, .7] })),
    style: r3Siding('#d2d2cb', '#8c8b87', '#e9e9e5'),
    fit: { ...r3Base(.12, '#a3a098'), blankFaces: ['left', 'right', 'back'] },
    add: [r3Overhead(.33, 3.0, 2.15), r3Overhead(.745, 2.8, 2.15)],
  }],
]);

// Scene 4257, Woodward Street, looking east (June 2026).
r3Scene(4257, 'Woodward Street', [848.84, 1750.38], [
  // Weathered cream lap-sided house under brown shingles (drawn as a white
  // Cape with a big brick chimney): its west gable end has paired sashes in
  // the gable and brown-framed sashes below; on the north side a gabled
  // dormer with two dark-shuttered sashes over a porch on square posts and
  // brick piers with lattice rails, two sashes and the door under it (4257).
  [1063114347, [4257], {
    style: r3Siding('#ebe6d3', '#6d5a4a', '#e9e3d0'),
    fit: r3Base(.5, '#7a4a3c', 'brick'),
    add: [{ ...r3GableLight(.3, .6, 3.5, 1.0), frame: '#6e4b3a' }, { ...r3GableLight(.37, .6, 3.5, 1.0), frame: '#6e4b3a' },
      r3Vent(.335, 4.9, 'front', .3, .35),
      { ...r3Sash(.19, 1.1, null, .8, 1.4), frame: '#6e4b3a' }, { ...r3Sash(.335, .55, null, .9, 1.3), frame: '#6e4b3a' },
      { ...r3Sash(.5, .5, null, .9, 1.3), frame: '#6e4b3a' },
      r3Sash(.585, .8, null, .9, 1.3, 'left'), { ...r3Door(.77, '#efeee9', .5, 'left'), w: .9 }, r3Sash(.89, .55, null, .9, 1.2, 'left'),
      { kind: 'dormer', face: 'left', pos: [857.7, 1757.8], style: 'gable', w: 4.2, wallHeight: 1.3, windowPanes: [1, 2], shutters: '#2f3036' },
      r3Porch(.24, 1, 2.3, 'shed', 3, { face: 'left', roofRise: .3, postWidth: .25, colour: '#e9e3d0', roofColour: '#6d5a4a',
        railing: true, balusterColour: '#a8a196', deckColour: '#8d857a', stepAt: .5,
        postBase: { colour: '#7a4a3c', material: 'brick', width: .45, height: .9, toGrade: true } })],
  }],
]);

// Scene 4186, Clay Street, looking north (June 2026).
r3Scene(4186, 'Clay Street', [438.65, 1838.08], [
  // White lap-sided ranch under a pale grey shingle hip (drawn as a grey
  // brick ranch): shuttered sashes in sage green at its west end, a picture
  // window under a striped metal awning, the door under a small front gable
  // on black wrought-iron posts, another shuttered sash, a white overhead
  // door at the east end and a red brick chimney (4186).
  [1006917630, [4186], {
    style: r3Siding('#ecebe6', '#a3a5a0', '#f2f2ef'),
    fit: { ...r3Base(.45, '#a19d95'), roofOutline: [[464.8, 1825.21], [465.02, 1815.61], [452.63, 1815.32], [452.67, 1813.27], [445.55, 1813.12], [445.29, 1824.77]] },
    add: [r3Shut(r3Sash(.07, 1.5, null, .9, 1.3), '#6d8366'), r3Shut(r3Sash(.2, 1.3, null, .9, 1.3), '#6d8366'),
      r3Grid(r3Sash(.38, 2.5, null, .7, 1.5), [3, 1]),
      r3Porch(.31, .45, .9, 'shed', 0, { roofOnly: true, roofRise: .35, colour: '#e8e8e4', roofColour: '#d9dad6' }),
      { ...r3Door(.5, '#2b2b2b', .45), w: .9 },
      r3Porch(.44, .66, 1.6, 'gable', 2, { postWidth: .07, colour: '#262626', roofColour: '#a3a5a0', deckColour: '#b0aca3', stepAt: .5 }),
      r3Shut(r3Sash(.65, 1.5, null, .9, 1.3), '#6d8366'), r3Overhead(.92, 2.3, 2.0),
      r3Stack([458.6, 1818.5], 235.801, 5.2, '#8d4a3a'),
      kitPorch(0, .2, 2.4, 'main', 2, { face: 'left', surveyedSupports: true, eave: 2.3, datum: 236.05, colour: '#efefec', postWidth: .1, deckColour: '#b0aca3' }), kitSash(.44, 2.6, '#6d8366', 1.6, .7, 'left'), kitSash(.76, 2.3, '#6d8366', 1.6, .7, 'left')],
    outline: [[464.8, 1825.21], [465.02, 1815.61], [452.63, 1815.32], [452.67, 1813.27], [447.95, 1813.12], [447.9, 1815.54], [445.5, 1815.54], [445.29, 1824.77]],
  }],
]);

// Scene 4428, Calhoun Street, looking north-east (May 2026).
r3Scene(4428, 'Calhoun Street', [497.39, 1547.98], [
  // Two-storey greige lap-sided house under brown-grey shingles behind a
  // white picket fence along Calhoun, mostly hidden by trees (drawn plain
  // grey). Its Calhoun side has a cross gable with a small light over an
  // upstairs sash, above a hipped porch on red brick piers round the door;
  // a white two-storey west wall with tall sashes (4428).
  [247699902, [4428], {
    reshape: parts => [...parts, r3Box([508.6, 1526.4], [513.4, 1532.35], 237.042, 4.4, 7.8, 'gable', 'ns')],
    style: r3Siding('#cfc8bb', '#74685e', '#f1f0eb'),
    fit: r3Base(.5, '#8c8378'),
    add: [r3Sash(.62, .5, null, 2.6, 1.2, 'right'), r3Sash(.3, .75, null, 2.6, 1.2, 'right'), r3Sash(.15, .75, null, .9, 1.4, 'right'),
      r3Sash(.94, .75, null, 2.6, 1.2), r3Sash(.94, .75, null, .9, 1.4), r3Sash(.7, .75, null, .9, 1.4),
      r3GableLight(.585, .55, 5.0, .75, 'right'),
      { ...r3Door(.62, '#efeee9', .5, 'right'), w: .9 },
      r3Porch(.45, .85, 2.2, 'shed', 2, { face: 'right', hipped: true, roofRise: .45, postWidth: .38, colour: '#efeee9', roofColour: '#74685e',
        deckColour: '#8d8a83', stepAt: .5, postBase: { colour: '#8e4234', material: 'brick', width: .45, height: 1.1, toGrade: true } }),
      r3Fence([[501.0, 1535.1], [531.0, 1535.6]], 1.1, '#f1f1ee', 'picket')],
  }],
]);

// Scene 4168, Herriman Street at Vine, looking north-east (June 2026).
r3Scene(4168, 'Herriman Street', [445.67, 1978.68], [
  // Slate blue lap-sided cottage under grey shingles with deep white soffits
  // (drawn dark-roofed and plain): a flat-roofed white porch on square white
  // posts along its west side in front of two white sashes, a hipped dormer
  // (its white boarded window left off) above it, and two
  // tall white sashes on the Herriman side (4168).
  [745067878, [4168], {
    style: r3Siding('#5c6970', '#8d8e8b', '#f1f1ee'),
    fit: { ...r3Base(.4, '#8d8a84'), parts: sections(1.6052, 238.16, [455.11, 1971.15, 14.7, 9.7, 3.6, 6.3, 'hip', 'w', { ridgeEnds: [[452.36, 1971.05], [457.76, 1971.24]] }], [462.47, 1963.7, 9.7, 5.8, 3.2, 5]) },
    add: [r3Sash(.58, .85, null, .8, 1.5, 'left'), r3Sash(.78, .95, null, .8, 1.5, 'left'),
      r3Porch(.36, .94, 2.2, 'shed', 3, { face: 'left', roofRise: .08, postWidth: .2, colour: '#f1f1ee', roofColour: '#d8d8d4', deckColour: '#9a978f' }),
      r3Sash(.2, .85, null, .8, 1.6), r3Sash(.33, .65, null, .8, 1.6), r3Sash(.62, .85, null, .8, 1.5),
      { kind: 'dormer', face: 'left', pos: [449.46, 1970.95], style: 'hip', w: 2.6, wallHeight: .95, rise: .6, windowHeight: .6 }],
  }],
]);

// Scene 4178, Vine Street, looking west (June 2026).
r3Scene(4178, 'Vine Street', [432.3, 1920.5], [
  // Taupe Craftsman bungalow with white trim under grey shingles (drawn as
  // a plain grey hip): a broad front gable over the porch, white columns on
  // red brick piers, brick steps and a brick skirt, a sash either side of
  // the door, and the attached garage set back on the south with a white
  // overhead door (4178).
  [979693070, [4178], {
    style: r3Siding('#9a8571', '#9c9a94', '#f0efe9'),
    fit: { ...r3Base(.7, '#8e4a3a', 'brick'), parts: sections(-0.0038, 239.01, [411.48, 1925.6, 10.6, 16.5, 3.1, 5.7, 'gable', 'd'], [408.26, 1933.57, 9.3, 9.8, 3.4, 5.25]) },
    add: [r3Overhead(.22, 2.6, 2.1), r3Sash(.67, .9, null, .9, 1.4), { ...r3Door(.79, '#f0efe9', .7), w: .9 }, r3Sash(.885, .7, null, .9, 1.4),
      r3Porch(.42, .99, 2.4, 'gable', 3, { roofRise: 1.9, gableFill: true, gableColour: '#9a8571', postWidth: .26, colour: '#f0efe9', roofColour: '#9c9a94', deckColour: '#8e4a3a',
        skirt: 'solid', skirtColour: '#8a7565', stepAt: .66, stepRailColour: '#7f5546',
        postBase: { colour: '#7f5546', material: 'brick', width: .5, height: 1.0, toGrade: true } })],
  }],
  // White lap-sided house to the north, its long side to the camera (4178).
  [694695379, [4178], {
    style: r3Siding('#e7e6e0', '#77736d', '#f3f3ef'),
    fit: r3Base(.4, '#a19d95'),
  }],
]);

// Scene 4497, Gale Street, looking west (June 2026).
r3Scene(4497, 'Gale Street', [673.07, 1903.94], [
  // A long bright blue ribbed-steel bus barn under a low white steel gable
  // with white corner trim, blank toward Gale (drawn as a white-roofed
  // house). A second blue steel barn with white sliding doors stands 60 m
  // back, outside the camera guard (4497).
  [916883634, [4497], {
    kind: 'garage', from: 'house',
    style: r3SteelRoof({ wall: 'metal', wallColour: '#2f64c6', roofColour: '#eef0ee', trim: '#f2f2f0', metalPanelWidth: .9 }, .9),
    fit: { ...r3Base(.1, '#b4b1aa'), blankFaces: ['front', 'left'] },
  }],
]);

// Scene 4141, Wise Street, looking south-east (June 2026).
r3Scene(4141, 'Wise Street', [528.04, 2063.6], [
  // Beige vinyl house with white trim, its north gable end toward Wise:
  // a white sash over a wooden deck with plain wooden rails, and the white
  // door under a small projecting gable (drawn in plain default colours).
  // A wooden gambrel-roofed shed with brown shingles beside it is missing
  // from the map (4141).
  [330120283, [4141], {
    style: r3Siding('#d6c7ad', '#8f8a82', '#f3f2ee'),
    fit: r3Base(.4, '#a3a096'),
    add: [r3Sash(.3, .9, null, 1.0, 1.3, 'right'), { ...r3Door(.56, '#f3f2ee', .4, 'right'), w: .9 },
      r3Porch(.02, .45, 2.0, 'none', 0, { face: 'right', railing: true, colour: '#a08d73', balusterColour: '#a08d73', deckColour: '#8e7c66' }),
      r3Porch(.49, .66, 1.4, 'gable', 0, { face: 'right', roofOnly: true, roofRise: .8, colour: '#f3f2ee', roofColour: '#8f8a82' })],
  }],
]);

// Scene 2510, Woodward Street, looking south-east (June 2026).
r3Scene(2510, 'Woodward Street', [846.91, 1390.99], [
  // White lap-sided one-storey house under a grey roof, mostly behind street
  // trees: a white sash at the north end of its Woodward side and a white
  // lattice-screened deck at the south end. The derelict two-storey of July
  // 2023 (2513) is not on this lot any more, but this house is (2510).
  [73896519, [2510], {
    style: { ...r3Siding('#efefea', '#7d8180', '#f3f3f0'), form: 'two-storey', storeys: 2 },
    fit: { ...r3Base(.45, '#a3a097'), parts: sections(3.1382, 243.72, [863.91, 1426.8, 11.2, 4.9, 5.5, 7], [869.65, 1424.18, 6, 6.6, 2.7, 4.4, 'gable', 'd'], [869.57, 1428.28, 2.2, 6.4, 2.3, 2.9, 'shed', 'd', { eaves: [2.9, 2.3] }], [867.53, 1431.38, 3.6, 2.3, 2.6, 2.7, 'flat']), wallEaves: 'split' },
    add: [
      
      r3Sash(.2, .8, null, 1.0, 1.4), r3Sash(.8, .8, null, 1.0, 1.4), r3Sash(.2, .8, null, 3.7, 1.4), r3Sash(.5, .8, null, 3.7, 1.4), r3Sash(.8, .8, null, 3.7, 1.4), r3Door(.5, '#eeeeea', .5), r3Porch(.3, .75, 1.7, 'shed', 3, { eave: 2.6, datum: 243.72, roofRise: .35, roofColour: '#7d8180', colour: '#f3f3f0' })],
    outline: [[872.74, 1421.37], [872.77, 1429.37], [868.37, 1429.38], [868.38, 1432.98], [866.38, 1432.99], [866.38, 1432.19], [861.68, 1432.2], [861.64, 1421.4]],
  }],
]);

// ======================================================= South residential: Asher Street

// Scene 2000, Asher Street at the T-plan cottage, looking north-west (May
// 2026; fitted here at the coordinator's request, the south modules list it
// as unresolved). The ranches either side are fitted in locust-elm.
const r3AsherCottage = r3Frame(362.6, 2506.64, 1.323, 234.54);
r3Scene(2000, 'Asher Street', [382.48, 2537.41], [
  // Small white vinyl cottage under light grey shingles, drawn as a brown
  // brick hip box. A gabled body runs back from the street with its gable end
  // to the north (2094); a narrower steep gable wing stands forward of it
  // to the south (2000, 2001) with a sash in its gable wall; the open porch
  // in the corner east of that wing faces the street under a shallow shed
  // roof, on posts with a tan wood rail, a lattice skirt and side steps, a
  // door and window behind it; a lower gabled wing at the back. The scanned
  // six-point outline has no step for the south wing, so the walls follow
  // the roof sections (2000, 2001, 2094).
  [553206425, [2000, 2001, 2094], {
    style: r3Siding('#eeeeea', '#8f9190', '#f3f3ef'),
    fit: { ...r3Base(.35, '#a19d95'), outlineWalls: false },
    parts: [r3AsherCottage(-1.5, 4.5, -1.0, 6.6, 2.5, 4.6, 'gable', 'u'),
      r3AsherCottage(-5.0, -1.5, -1.0, 3.6, 2.5, 4.3, 'gable', 'u'),
      r3AsherCottage(-5.0, 4.5, -4.6, -1.0, 2.4, 3.8, 'gable', 'u'),
      r3AsherCottage(.3, 4.5, -6.7, -4.6, 2.3, 3.0, 'hip', 'u')],
    add: [r3Porch(0, .368, 3.0, 'shed', 3, { roofRise: .3, colour: '#e9e4d8', railing: true, balusterColour: '#e2dccd',
        skirt: 'lattice', skirtColour: '#e8e6df', deckColour: '#a39c8f', stepAt: .9 }),
      r3Door(.2, '#ecebe6', .4), r3Sash(.3, .8, null, .9, 1.2), r3Sash(.79, 1.0, null, .9, 1.2),
      r3Sash(.7, .9, null, .9, 1.2, 'left'), ...r3Lights('right', [.3, .62], .8, .9, 1.15), r3Drain(.99)],
  }],
]);

// Steel carports mapped as closed garages: id -> roof on slim posts.
const r3Covers = new Map([
  // White arched steel carport on square posts east of the steel garage,
  // open to the drive on the west (4269, 4271).
  [735964977, { street: 'Woodward Street', camera: [848.71, 1684.77], views: [4269, 4271],
    roofColour: '#eceeed', trim: '#d9dcdc',
    posts: [[876.0, 1698.4], [879.0, 1698.5], [882.0, 1698.6], [876.15, 1692.85], [879.1, 1692.95], [882.15, 1693.05]] }],
]);
function r3Cover(b, { street, camera, views, roofColour, trim, posts }) {
  if (!b.poly?.some(([x, z]) => Math.hypot(x - camera[0], z - camera[1]) < 39)) return b;
  return {
    ...b, kind: 'carport', door: null, closed: true, coverPosts: posts, coverPostWidth: .08, coverThickness: .05,
    style: { ...b.style, source: 'seen', form: 'carport', roof: 'gable', roofMaterial: 'metal', roofColour, trim, metalPanelWidth: .3 },
    fit: { ...b.fit, continuousCover: true, streetReference: { street, camera, views } },
  };
}

// Buildings the photos show are gone or are not buildings at all.
// id -> { views, seen: what the photos show instead, at: outline centre [x, z] }
const r3Gone = new Map([
  // A 5.5 x 2.5 m "shed" 6 m tall standing in front of the blue foursquare:
  // it is that house's open front porch, now drawn on the house (4162).
  [136883500, { views: [4162], seen: 'the blue foursquare\'s front porch', at: [418.31, 1982.48] }],
  // A 13 x 30 m hip-roofed "house" on Clay north of Jackson: an open mown
  // lawn behind a chain-link fence (4123, 4122, 4201).
  [27977133, { views: [4123, 4122, 4201], seen: 'a vacant lawn', at: [510.87, 1813.65] }],
  // A 10 x 2.4 m flat "shed" 4 m tall along the front of the Linn Street
  // house: its open front deck, now drawn on the house (2908).
  [365455697, { views: [2908], seen: 'the Linn Street house\'s front deck', at: [1387.4, 1801.14] }],
  // A 15 x 5 m brick ranch on the south side of East Bridge Street: open
  // lawn under the trees with only a mailbox at the curb (0244; 0245 agrees).
  [29675409, { views: [244, 245], seen: 'an open lawn', at: [1367.28, 1419.26] }],
]);
const r3Centre = poly => poly.reduce(([x, z], [a, c]) => [x + a / poly.length, z + c / poly.length], [0, 0]);
const r3SameSite = (b, at) => b.poly?.length > 2 && Math.hypot(...r3Centre(b.poly).map((v, i) => v - at[i])) < 1.5;
export const dec21NorthGoneIds = [...r3Gone.keys()];

// LiDAR "trees" standing at the kerb that the photos show are utility poles,
// sign posts or street lights, with no tree there: photo -> survey returns
// [x, z, height, radius, kind] exactly as the vegetation layer lists them.
const r3PoleReturns = new Map([
  // Wooden utility pole at the Clay and Easton corner, beside the fire hydrant.
  [3203, [[591.5, 1834.5, 10.1874, 2, 0]]],
  // The guyed pole across Easton from it, with the wires over Clay.
  [3205, [[592.5, 1843.5, 10.1277, 2, 0]]],
  // Cherry Street: the pole by the low grey office at Jackson.
  [1127, [[43.5, 1728.5, 11.5354, 2, 0]]],
  // Polk Street: the tall wooden pole in front of the blue two-storey, and
  // the grey pole beside the white tent carport farther east.
  [2494, [[855.5, 1343.5, 18.0531, 2, 0]]],
  [2713, [[968.5, 1344.5, 20.2598, 2, 0]]],
  // Jackson at Missouri: the pole in front of the white cottage, and the
  // crossarm pole up Missouri at the gravel drive.
  [2855, [[1310.5, 1732.5, 10.1613, 2, 0]]],
  [2861, [[1313.5, 1690.5, 7.9357, 2, 0]]],
  // Clay Street east of Locust: two wooden poles with transformers and
  // service drops at the kerb.
  [3163, [[802.5, 1843.5, 10.2945, 2, 0]]],
  [3170, [[776.5, 1844.5, 10.2838, 2, 0]]],
  // Route 230 north: the wooden pole at the white fence (3730).
  [3730, [[1191.5, -1079.5, 15.7571, 2, 0]]],
]);
export const dec21NorthPoleReturns = [...r3PoleReturns.values()].flat();

export const dec21NorthSceneIds = [...r3Homes.keys(), ...r3Covers.keys()];
export const dec21NorthScenes = r3Scenes;

export function dec21NorthPhotoFit(b) {
  if (!b || b.fit?.streetReference || b.style?.source === 'seen') return b;
  const cover = r3Covers.get(b.id);
  if (cover) return b.kind === 'garage' ? r3Cover(b, cover) : b;
  const spec = r3Homes.get(b.id);
  if (!spec) return b;
  if (spec.from && b.kind !== spec.from) return b;
  const { kind, from, keepFeatures, roofType, reshape, parts: partSpec, extra, ...survey } = spec;
  // roofType re-types the scanned roof sections (eaves, ridges and datum kept);
  // reshape adjusts them; parts (or fit.parts) replace them.
  const parts = partSpec ?? (!b.roofParts?.length ? null : reshape ? reshape(b.roofParts)
    : roofType ? b.roofParts.map(p => ({ ...p, type: roofType })) : null);
  const fitted = r3ApplyStreetFit(b, { keep: keepFeatures ?? (() => false), ...survey,
    ...(parts ? { fit: { ...survey.fit, parts } } : {}) });
  if (fitted === b) return b;
  return { ...fitted, ...(kind ? { kind } : {}), ...extra };
}

export const dec21NorthPass = {
  name: 'North, central, east, west and town edges (round three)',
  fit: dec21NorthPhotoFit,
  finish(course) {
    if (!Array.isArray(course.buildings)) return;
    const removed = [];
    const kept = course.buildings.filter(b => {
      const gone = r3Gone.get(b?.id);
      if (gone && r3SameSite(b, gone.at)) { removed.push(b); return false; }
      return true;
    });
    if (removed.length) {
      course.buildings.splice(0, Infinity, ...kept);
      course.vacatedLots = [...(course.vacatedLots ?? []), ...removed.map(({ id, poly }) => ({ id, poly }))];
    }
    // Pole returns are dropped only in the surveyed city (its buildings carry these scenes).
    if (!course.buildings.some(b => r3Homes.has(b?.id))) return;
    const have = course.photoTreeExclusions ?? [];
    const key = row => row.join(',');
    const listed = new Set(have.map(key));
    const add = dec21NorthPoleReturns.filter(row => !listed.has(key(row)));
    if (add.length) course.photoTreeExclusions = [...have, ...add];
  },
};

// Notes (December 21), for the modules that own these or for a later pass:
// - Missing from the map: a wooden gambrel shed with brown shingles beside
//   330120283 (4141); a teal shed (4413); a red shed with white trim in front
//   of 948032826 (4376); a steel carport in front of the garage part of
//   982065957 (2659, tenth-photo-homes).
// - 834730990, a blue steel bus barn with white sliding doors 60 m behind
//   916883634, is drawn as a house; no photo is within the camera guard (4497).
// - 635255533 (4273): the 8 x 6.75 m outline covers only part of a large white
//   L-plan house; fitted for colour and openings only.
// - 1025194482 (1125 Cherry) is a modern brick and EIFS civic building with a
//   sally port, drawn as a house; its outline is unknown.
// - Fixed in their own modules on December 21: 979181677 (0521), 985526401
//   (2912), 827678029 (2637), 133924603 (2648) and the Hope Haven sign (3121).
// - Also fixed in their own modules (third batch): 830151328 (3203,
//   dec20b-central-south), 540076540 (2000, locust-elm) and 671422655 (4229,
//   dec20-central-south); houses.js gained postShape 'tapered'.
// - Pole returns left alone: 705.5, 1346.5 (2468, a one-way sign post under a
//   tree canopy; the 19.7 m return may be the tree) and 43.5, 1733.5 (1127,
//   the second return near the Cherry Street pole, which lands on open sky).
// - In 3203 the game's own pole stands in the middle of the frame, while the
//   photographed pole is at the left, where the dropped return was (for the
//   utility-lines module).
