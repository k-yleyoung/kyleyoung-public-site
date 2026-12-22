// Central homes north of z 1695, round two (Jefferson, Webster, Woodward,
// Mechanic, Easton, Trenton and Vine Streets and the blocks between), fitted
// to Chillicothe Street References (December 20 pass; May-June 2026 views,
// with the July 2023 Jefferson Street views where they are the only close
// ones). The first listed view of each building is its principal photo,
// compared against a render from the same pano. Measured outlines and fronts
// are kept; fit.parts (same datum as the scan) is given only where the photos
// plainly show a roof form or eave height the measured part does not. u runs
// from the viewer's left while facing each wall (left wall: from the back
// corner, right wall: from the front).
import { frontage as cbFrontage, applyStreetFit as cbApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, vent, porch as kitPorch, door as kitDoor, glass, sash as kitSash, boards, lights, stack, three, man } from './photo-kit.js';

const { white: cbWhite, sash: cbSash, door: cbDoor, lamp: cbLamp, drain: cbDrain, porch: cbPorch,
  picture: cbPicture, cladding: cbClad } = cbFrontage;

const cbHouse = (wall, roof, trim = cbWhite, extra = {}) => ({ wall: 'siding', wallColour: wall, roofColour: roof, trim, ...extra });
const cbBase = (height, colour = '#9c988f', material = 'concrete') => ({ foundation: { height, material, colour } });
const cbLights = (face, us, w = .85, y = .9, h = 1.25, shutters = null) => us.map(u => cbSash(u, w, shutters, y, h, face));
const cbGableLight = (u, w, y, h, face = 'front', shutters = null) => ({ ...cbSash(u, w, shutters, y, h, face), gable: true });
const cbVent = (u, y, face = 'front', w = .45, h = .45, colour = cbWhite) => ({ kind: 'gable-vent', face, u, y, w, h, colour });
const cbStack = (pos, datum, height, colour = '#8c4a3a', w = .6, d = .55, material = 'brick') =>
  ({ kind: 'chimney', pos, datum, height, w, d, material, colour, capColour: '#8f8b84' });
const cbFlue = (pos, datum, height) =>
  ({ kind: 'chimney', pos, datum, height, w: .2, d: .2, material: 'metal', colour: '#b8b8b4', capColour: '#9b9b97' });
const cbOverhead = (u, w, h, face = 'front', colour = '#efefea', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.round(h / .55)], ...options });
const cbPart = (type, c, w, d, angle, datum, eave, ridge, ridgeDir = angle, extra = {}) =>
  ({ n: 1, c, w, d, angle, datum, eave, ridge, ridgeDir, type, continuous: true, ...extra });
// A shrub on any face (frontage.bush always lands on the front).
const cbShrub = (u, w, h, colour = '#4c6633', out = .9, face = 'front') => ({ kind: 'shrub', u, w, h, colour, out, face });
const cbPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const cbWalk = (path, w = 1.0, material = 'concrete') => cbPave(path, path.map(() => w), material);
const cbDrive = (path, width, material = 'concrete') => cbPave(path, path.map(() => width), material);
const cbHood = (u0, u1, colour = cbWhite, roofColour, options = {}) =>
  cbPorch(u0, u1, .8, 'gable', 0, { roofOnly: true, roofRise: .55, colour, gableMaterial: 'siding', gableColour: colour, gableFill: true,
    ...(roofColour ? { roofColour } : {}), ...options });

const cbHomes = new Map();
function cbSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (cbHomes.has(id)) throw new Error('dec20b central-north: ' + id + ' listed twice');
    cbHomes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// ------------------------------------------------------------ Jefferson Street

// West side between Mechanic and Calhoun, from the 4303-4308 positions (fronts face east; u = 0 at the south end).
cbSurvey('Jefferson Street', [771.2, 1461.97], [
  // Beige vinyl two-storey under brown shingles, side-gabled north-south
  // with a broad front cross gable over an oval attic-floor light between two
  // six-over-six sashes; a hipped porch across most of the front on white
  // posts over red-brick piers, the nine-light white door between two
  // sashes; a one-storey rear wing and a narrow back extension to the
  // south (4303, 4305, 4308).
  [71598742, [4303, 4305, 4308], {
    style: cbHouse('#d6cbae', '#7b5442', '#f2f0e8', { form: 'two-storey', storeys: 2 }),
    fit: { ...cbBase(.5, '#9a948a', 'block'), outlineWalls: false, parts: [
      cbPart('gable', [754.3, 1484.47], 7.4, 9.6, 1.57, 241.42, 5.7, 8.3, 3.14),
      cbPart('gable', [757.0, 1484.4], 2.0, 4.1, 1.57, 241.42, 5.7, 8.0, 1.57),
      cbPart('hip', [748.15, 1484.47], 4.9, 9.6, 1.57, 241.42, 3.0, 4.6),
      cbPart('gable', [742.13, 1487.12], 7.1, 4.35, 1.57, 241.42, 2.8, 4.2, 1.57)] },
    add: [{ ...cbSash(.29, .85, null, 3.75, 1.35), panes: [3, 4] }, { kind: 'window', style: 'round-louvre', u: .51, w: .7, h: .7, y: 4.0, face: 'front' },
      { ...cbSash(.73, .85, null, 3.75, 1.35), panes: [3, 4] },
      cbPorch(.17, 1, 2.4, 'shed', 4, { hipped: true, postWidth: .22, colour: '#f2f0e8', postColour: '#f2f0e8', roofColour: '#7b5442',
        deckColour: '#8f8a80', stepAt: .55, roofRise: .5,
        postBase: { colour: '#9a4436', material: 'brick', width: .5, height: .75, toGrade: true } }),
      cbSash(.27, .85, null, .95, 1.4), { ...cbDoor(.49, '#f2f0e8', .9), panes: [3, 3] }, cbSash(.73, .85, null, .95, 1.4),
      cbSash(.92, .7, null, 3.75, 1.3, 'left'), cbSash(.92, .7, null, .95, 1.35, 'left'),
      cbGableLight(.2, .7, 3.75, 1.3, 'right'), cbSash(.18, .75, null, .95, 1.3, 'right'),
      cbDrain(.01), cbDrain(.99)],
  }],
  // White vinyl story-and-a-half under weathered dark grey shingles,
  // side-gabled north-south: two gabled dormers each with a pair of sashes,
  // a red-brick chimney at the ridge; paired sashes with black shutters
  // either side of a small gabled hood on brackets over the white door,
  // a red-brick stoop and a low brick base (4308, 4305, 4303).
  [336594076, [4308, 4305, 4303], {
    style: cbHouse('#efefeb', '#6f706d', '#f4f4f0'),
    fit: cbBase(.35, '#8a4a3a', 'brick'),
    add: [{ ...cbSash(.23, 1.4, '#232325', .9, 1.3), panes: [2, 2] }, cbHood(.42, .55, '#f4f4f0', '#6f706d'),
      cbDoor(.485, '#eeeeea', .5), cbPorch(.43, .54, .9, 'none', 0, { deckColour: '#8a4a3a', stepAt: .5 }),
      { ...cbSash(.73, 1.4, '#232325', .9, 1.3), panes: [2, 2] },
      { kind: 'dormer', face: 'front', pos: [752.4, 1468.2], style: 'gable', w: 2.5, wallHeight: 1.3, windowWidth: 1.5, windowHeight: 1.0, windowPanes: [2, 2] },
      { kind: 'dormer', face: 'front', pos: [752.4, 1463.3], style: 'gable', w: 2.5, wallHeight: 1.3, windowWidth: 1.5, windowHeight: 1.0, windowPanes: [2, 2] },
      cbStack([748.5, 1465.0], 241.82, 7.6, '#9a4a3a'),
      cbGableLight(.5, .75, 3.4, 1.1, 'left'), ...cbLights('left', [.3, .7], .8, .9, 1.3),
      cbGableLight(.5, .75, 3.4, 1.1, 'right'), ...cbLights('right', [.3, .7], .8, .9, 1.3),
      cbDrain(.01), cbDrain(.99)],
    entryWalk: cbWalk([[770.0, 1466.0], [762.0, 1466.0], [755.6, 1466.0]], 1.0),
  }],
]);

// West side between Clinefelter and Mechanic, from the 4314/4317 position (fronts face east; u = 0 at the south end).
cbSurvey('Jefferson Street', [770.9, 1431.63], [
  // White vinyl story-and-a-half, gable end to Jefferson with a louvred
  // vent; a full-width porch under its own lower front gable trimmed in
  // mauve-pink, on brown-stained posts with a stained baluster rail and a
  // lattice skirt, the white nine-light door and a sash behind; mauve
  // shutters on the north sashes, a metal flue on the north slope and a
  // block base (4317, 4308).
  [498491535, [4317, 4308], {
    style: cbHouse('#eeeeea', '#56585b', '#f4f4f0'),
    fit: { ...cbBase(.55, '#9b978f', 'block'), parts: [
      cbPart('gable', [749.8, 1446.3], 16.5, 8.5, 1.56, 241.75, 3.2, 6.6, 1.56)] },
    add: [cbVent(.5, 5.4, 'front', .45, .55),
      cbPorch(0, 1, 2.2, 'gable', 3, { postWidth: .16, roofRise: 1.3, gableSiding: true, colour: '#b8959a', postColour: '#5f4b3d',
        roofColour: '#56585b', railing: true, balusterColour: '#5f4b3d', deckColour: '#6f5a48', skirt: 'lattice',
        skirtColour: '#5f4b3d', stepAt: .45 }),
      { ...cbDoor(.6, '#f4f4f0', .9), panes: [3, 3] }, cbSash(.86, .8, null, .95, 1.3),
      cbSash(.26, .8, '#9e8296', .95, 1.4, 'right'), cbSash(.38, .55, null, 1.2, .9, 'right'), cbSash(.6, .8, '#3a3a3c', .95, 1.3, 'right'),
      ...cbLights('left', [.35, .65], .8, .95, 1.3),
      cbFlue([755.2, 1443.9], 241.75, 6.0), cbDrain(.99, 'right')],
  }],
]);

// West side between Clinefelter and Polk, from the 4319/4314 positions (fronts face east; u = 0 at the south end).
cbSurvey('Jefferson Street', [770.31, 1401.62], [
  // Blue vinyl two-storey, gable end to Jefferson with white shingles and a
  // vent in the gable, two sashes up and down the front, a hipped porch on
  // white posts at the north end before the door; sashes up and down the
  // south wall and a low rear lean-to (4314, 4319).
  [633080765, [4314, 4319], {
    style: { ...cbHouse('#53629a', '#5f5c58', '#f2f2ee', { form: 'two-storey', storeys: 2 }),
      wall2: { where: 'gables', material: 'shingle', colour: '#eeeeea' } },
    fit: { ...cbBase(.5, '#9b978f', 'block'), parts: [
      cbPart('gable', [745.9, 1411.0], 12.6, 8.5, 1.59, 241.26, 5.6, 8.4, 1.59)] },
    add: [cbSash(.3, .8, null, 3.7, 1.35), cbSash(.7, .8, null, 3.7, 1.35), cbVent(.5, 7.1, 'front', .4, .35),
      cbSash(.3, .8, null, .95, 1.4), cbDoor(.72, '#f2f2ee', .5), cbLamp(.6),
      cbPorch(.5, 1, 2.0, 'shed', 2, { hipped: true, postWidth: .16, colour: '#f2f2ee', roofColour: '#5f5c58', deckColour: '#8c8984', stepAt: .5, roofRise: .35 }),
      ...cbLights('left', [.42, .63, .84], .75, .95, 1.4), ...cbLights('left', [.42, .63, .84], .75, 3.7, 1.35),
      ...cbLights('right', [.3, .6], .75, .95, 1.4), ...cbLights('right', [.3, .6], .75, 3.7, 1.35),
      cbDrain(.01), cbDrain(.99)],
  }],
  // Cream vinyl two-storey under a low green standing-seam hip, brown trim
  // on every sash: a canted two-storey bay at the south end of the front
  // (drawn flush, sashes up and down), two upper sashes, a wide lower
  // window, the door under a small green metal canopy on black iron posts
  // and a sash at the north end; down the south wall a door, a sash and an
  // upper sash (4319, 4314).
  [11778755, [4319, 4314], {
    style: { ...cbHouse('#e0d6ba', '#4f6e59', '#efe9da', { form: 'two-storey', storeys: 2 }), roofMaterial: 'metal', metalPanelWidth: .45 },
    fit: { ...cbBase(.4, '#9b978f', 'block'), parts: [
      cbPart('hip', [752.63, 1395.92], 9.75, 8.25, 1.74, 241.83, 5.7, 7.5, 1.74)] },
    add: [{ ...cbSash(.1, .7, null, 3.7, 1.3), frame: '#6b4a3a' }, { ...cbSash(.2, .7, null, 3.7, 1.3), frame: '#6b4a3a' },
      { ...cbSash(.1, .7, null, .9, 1.4), frame: '#6b4a3a' }, { ...cbSash(.2, .7, null, .9, 1.4), frame: '#6b4a3a' },
      { ...cbSash(.4, .8, null, 3.7, 1.3), frame: '#6b4a3a' }, { ...cbSash(.62, .8, null, 3.7, 1.3), frame: '#6b4a3a' },
      { ...cbSash(.41, 1.0, null, .85, 1.6), frame: '#6b4a3a', panes: [1, 1] }, cbDoor(.64, '#5a4638', .5),
      { ...cbSash(.93, .8, null, .95, 1.4), frame: '#6b4a3a' },
      cbPorch(.57, .78, 1.6, 'shed', 2, { postWidth: .08, colour: '#1f1f1f', postColour: '#1f1f1f', roofColour: '#4f6e59',
        deckColour: '#9c998f', roofRise: .25 }),
      { ...cbDoor(.3, '#efe9da', .9, 'left'), plain: true }, { ...cbSash(.7, 1.0, null, 1.0, 1.1, 'left'), frame: '#6b4a3a' },
      { ...cbSash(.75, .75, null, 3.7, 1.3, 'left'), frame: '#6b4a3a' },
      ...cbLights('right', [.3, .7], .75, .95, 1.4), ...cbLights('right', [.3, .7], .75, 3.7, 1.3),
      cbDrain(.01), cbDrain(.99)],
    planting: [cbShrub(.5, 1.6, 1.1, '#3f5f2c', 1.0)],
  }],
]);

// West side south of Mechanic, from the 4304 position (front faces east; u = 0 at the south end).
cbSurvey('Jefferson Street', [771.37, 1492.79], [
  // Pale blue-grey vinyl ranch under a dark grey shingle hip: a small sash,
  // a porch set in under the eave on dark posts before the white door and a
  // wide three-part window, the white two-car garage door at the north end
  // at the head of a concrete drive (4304).
  [709784144, [4304], {
    style: cbHouse('#a8b3c1', '#5f6265', '#f2f2ee', { roof: 'hip' }),
    fit: { ...cbBase(.35, '#a19d95'), parts: sections(1.5525, 241.44, [749, 1504.76, 11.13, 16.97, 3.23, 5.24, 'hip', 'd']) },
    add: [cbSash(.3, .8, null, .95, 1.2),
      cbPorch(.42, .76, 1.6, 'shed', 3, { postWidth: .12, colour: '#2f3133', postColour: '#2f3133', roofColour: '#5f6265',
        deckColour: '#a19d95', stepAt: .6, roofRise: .2 }),
      cbDoor(.55, '#f2f2ee', .9), cbLamp(.6), { ...cbPicture(.7, 1.6, .85, 1.25), panes: [3, 1] },
      cbOverhead(.87, 4.0, 2.15, 'front', '#f2f2ee'), cbDrain(.01), cbDrain(.99)],
    planting: [cbShrub(.63, .7, .6, '#3f5f2c', .7), cbShrub(.78, .8, .7, '#3f5f2c', .7)],
    driveway: cbDrive([[770.0, 1499.4], [762.0, 1499.4], [755.4, 1499.4]], 5.0),
  }],
]);

// East side, Clinefelter to Mechanic, from the 4307/4310/4316 positions (fronts face west; u = 0 at the north end).
cbSurvey('Jefferson Street', [771.2, 1461.97], [
  // Cream vinyl bungalow under a grey shingle hip with a short ridge: a
  // porch set in at the south-west corner on white columns over red-brick
  // piers with a dark stained rail, a white lattice skirt and wood steps
  // with rails; down the south wall a sash, a triple sash and a sash over a
  // block base; a satellite dish, a gravel drive along the south side
  // (4310, 4307).
  [800633605, [4310, 4307], {
    style: { ...cbHouse('#e3d7b3', '#6b6d6f', '#f4f2ea'), porch: 'full' },
    fit: { ...cbBase(.6, '#9e9a91', 'block'), parts: [
      cbPart('hip', [785.51, 1444.58], 9.01, 11.15, 1.42, 242.84, 3.0, 5.4, 1.42)], roofOutline: [[780.22, 1439.76], [789.11, 1438.39], [790.8, 1449.38], [781.91, 1450.75]] },
    add: [{ kind: 'porch', face: 'front', roof: 'main', u0: 0, u1: 1, depth: 2.4, columns: 3, surveyedSupports: true,
        postWidth: .24, colour: '#f4f2ea', postColour: '#f4f2ea', deckColour: '#6f5c4a', railing: true, balusterColour: '#4c3c31',
        skirt: 'lattice', skirtColour: '#f4f2ea', stepAt: .25, stepRails: true, stepRailColour: '#4c3c31',
        postBase: { colour: '#9a4436', material: 'brick', width: .5, height: 1.0, toGrade: true } },
      cbDoor(.55, '#f4f2ea', .5), cbSash(.3, .8, null, .95, 1.3), cbSash(.8, .8, null, .95, 1.3),
      cbSash(.3, .8, null, .95, 1.3, 'right'), { ...cbSash(.55, 1.6, null, .95, 1.3), face: 'right', layout: 'triple-vertical' },
      cbSash(.85, .8, null, .95, 1.3, 'right'), ...cbLights('left', [.35, .7], .8, .95, 1.3),
      cbDrain(.99, 'right'), cbDrain(.01)],
    driveway: cbDrive([[772.5, 1455.2], [781.0, 1454.0], [791.0, 1452.6]], 3.4, 'gravel'),
    outline: [[782.62, 1439.39], [789.11, 1438.39], [790.8, 1449.38], [784.31, 1450.38]],
  }],
]);

cbSurvey('Jefferson Street', [770.9, 1431.63], [
  // Light grey vinyl bungalow, gable end to Jefferson with a pair of white
  // louvred vents; a full-width porch under a hipped roof on square white
  // columns over dark block piers, white balusters, a white lattice skirt and
  // painted steps with white rails up to the navy door, sashes either side
  // (4316, 4310, 4307).
  [992624643, [4316, 4310, 4307], {
    style: cbHouse('#b4bbbd', '#5d5f61', '#f4f4f0'),
    fit: { ...cbBase(.9, '#4a4c4f', 'block'), parts: [
      cbPart('gable', [788.1, 1427.7], 14.3, 8.9, 1.56, 242.74, 3.3, 6.6, 1.56)] },
    add: [{ ...cbVent(.44, 4.9, 'front', .55, .7), shape: 'rect' }, { ...cbVent(.56, 4.9, 'front', .55, .7), shape: 'rect' },
      cbPorch(0, 1, 2.4, 'shed', 4, { hipped: true, postWidth: .22, colour: '#f4f4f0', postColour: '#f4f4f0', roofColour: '#5d5f61',
        railing: true, balusterColour: '#f4f4f0', skirt: 'lattice', skirtColour: '#f4f4f0', deckColour: '#5d5f61',
        stepAt: .45, stepRails: true, stepRailColour: '#f4f4f0', roofRise: .4,
        postBase: { colour: '#3f4144', material: 'block', width: .5, height: 1.1, toGrade: true } }),
      cbSash(.28, .8, null, .95, 1.4), cbDoor(.6, '#1f2a4a', .5), cbSash(.85, .8, null, .95, 1.4),
      ...cbLights('left', [.3, .6], .8, .95, 1.3), ...cbLights('right', [.3, .6, .85], .8, .95, 1.3),
      cbDrain(.01), cbDrain(.99)],
  }],
  // Blue-grey vinyl cottage under brown shingles, gable end to Jefferson
  // with a small attic sash and a star; a hipped porch on white posts over
  // the north half of the front with white-railed steps up to the door, a
  // sash with dark shutters to the south; a sash in the south wall and a
  // chain-link fence along the yard (4316).
  [116500917, [4316], {
    style: cbHouse('#7f8b95', '#8a6a52', '#f2f2ee'),
    fit: { ...cbBase(.6, '#9b978f', 'block'), parts: [
      cbPart('gable', [786.8, 1412.2], 11.9, 8.5, 1.56, 242.74, 3.1, 6.2, 1.56)] },
    add: [cbGableLight(.5, .6, 3.9, .7),
      cbPorch(0, .55, 2.0, 'shed', 3, { hipped: true, postWidth: .16, colour: '#f2f2ee', roofColour: '#5d5f61', railing: true,
        balusterColour: '#f2f2ee', deckColour: '#8c8984', stepAt: .7, stepRails: true, stepRailColour: '#f2f2ee', roofRise: .35 }),
      cbDoor(.38, '#3f3f42', .5), cbSash(.15, .8, null, .95, 1.3), cbSash(.78, .8, '#2b2d30', .95, 1.3),
      ...cbLights('right', [.3, .7], .8, .95, 1.3), ...cbLights('left', [.35, .7], .8, .95, 1.3),
      cbDrain(.01), cbDrain(.99)],
  }],
]);

// -------------------------------------------------------------- Webster Street

// South side west of Jefferson, from the 4383 position (front faces north; u = 0 at the east end).
cbSurvey('Webster Street', [716.36, 1641.58], [
  // White lap-sided bungalow under a grey shingle hip with a hipped dormer
  // of two lights: the full-width porch sits under the main roof on square
  // white columns over white-painted brick piers, a dark stained rail and
  // dark lattice, white-railed concrete steps up to the door between two
  // dark sashes; a tall sash, a three-part window and a small high light
  // down the west wall over a high painted base, a brick chimney behind the
  // ridge, the concrete drive along the west side (4383, 4386, 4387).
  [1015672080, [4383, 4386, 4387], {
    style: { ...cbHouse('#efefeb', '#8d9093', '#f6f6f2', { roof: 'hip' }), porch: 'full' },
    fit: { ...cbBase(.85, '#ecece8', 'brick'), parts: [
      cbPart('hip', [728.5, 1662.4], 17.6, 9.6, 3.12, 237.43, 4.1, 7.3)], roofOutline: [[733.47, 1671.22], [723.57, 1671.28], [723.46, 1653.58], [733.36, 1653.52]] },
    add: [{ kind: 'porch', face: 'front', roof: 'main', u0: 0, u1: 1, depth: 2.4, columns: 4, surveyedSupports: true,
        postWidth: .3, colour: '#f6f6f2', postColour: '#f6f6f2', deckColour: '#8a8580', railing: true, balusterColour: '#3b302a',
        skirt: 'lattice', skirtColour: '#3b302a', stepAt: .58, stepRails: true, stepRailColour: '#f6f6f2',
        postBase: { colour: '#ecece8', material: 'brick', width: .55, height: 1.05, toGrade: true } },
      cbSash(.45, .85, null, 1.1, 1.5), cbDoor(.65, '#3a3532', .95), cbSash(.83, .8, null, 1.1, 1.5),
      { kind: 'dormer', face: 'front', pos: [728.4, 1656.0], style: 'hip', w: 2.4, wallHeight: .9, windowWidth: 1.3, windowHeight: .65, windowPanes: [2, 1] },
      cbStack([729.6, 1665.2], 237.43, 7.9, '#8c4a3a', .5, .5),
      cbSash(.17, .7, null, 1.15, 1.75, 'right'), { ...cbSash(.47, 1.5, null, 1.15, 1.5, 'right'), layout: 'triple-vertical' },
      cbSash(.66, .6, null, 1.9, .75, 'right'), cbSash(.88, .8, null, 1.15, 1.4, 'right'),
      ...cbLights('left', [.3, .65], .8, 1.15, 1.4), cbDrain(.99), cbDrain(.99, 'right')],
    planting: [cbShrub(.35, .9, .55, '#4c6633', 2.9), cbShrub(.12, .8, .6, '#4c6633', 2.9)],
    driveway: cbDrive([[721.3, 1645.0], [721.3, 1660.0], [721.3, 1672.0]], 3.0),
    entryWalk: cbWalk([[727.5, 1652.9], [727.5, 1646.5]], 1.2),
    outline: [[733.21, 1655.92], [723.53, 1656.08], [723.87, 1671.28], [733.47, 1671.12]],
  }],
]);

// South side west of Jefferson, from the 4386/4387 position (fronts face north; u = 0 at the east end).
cbSurvey('Webster Street', [747.19, 1641.69], [
  // White vinyl story-and-a-half under a green standing-seam roof with dark
  // green rakes, side-gabled east-west with a front cross gable at the east
  // end (a six-light attic sash over a wide window with dark green
  // shutters); the white door under a small gabled entry porch trimmed in
  // green with black iron step rails, a shuttered sash west of it; two sashes
  // down the east wall and a low lean-to wing at the back corner (4387, 4389,
  // 4386).
  [1072739883, [4387, 4389, 4386], {
    style: { ...cbHouse('#efefeb', '#4a6a55', '#f4f4f0'), roofMaterial: 'metal', metalPanelWidth: .45 },
    fit: { ...cbBase(.45, '#9b978f', 'block'), parts: [
      cbPart('gable', [743.4, 1660.3], 9.6, 7.2, 1.55, 237.48, 3.3, 7.3, 1.55, { fasciaColour: '#2f4a3a' }),
      cbPart('gable', [746.35, 1658.45], 3.6, 3.5, 3.12, 237.48, 3.3, 6.0, 3.12, { fasciaColour: '#2f4a3a' }),
      { ...cbPart('shed', [746.57, 1665.38], 3.45, 2.7, 1.55, 237.48, 2.3, 2.9, 1.55), eaves: [2.9, 2.3] }] },
    add: [{ ...cbSash(.17, 1.3, '#2f4a3a', .9, 1.4), panes: [3, 2] }, { ...cbGableLight(.18, .7, 3.05, .8), panes: [2, 3] },
      cbPorch(.35, .53, 1.1, 'gable', 2, { postWidth: .14, colour: '#f4f4f0', postColour: '#f4f4f0', roofColour: '#4a6a55',
        gableFill: true, gableColour: '#f4f4f0', deckColour: '#8f8a80', stepAt: .5, stepRails: true, stepRailColour: '#1f1f1f', roofRise: .9 }),
      cbDoor(.44, '#f4f4f0', .6), cbSash(.74, .85, '#2f4a3a', .95, 1.3),
      cbSash(.77, .8, null, .95, 1.3, 'left'), cbSash(.42, .8, null, .95, 1.3, 'left'),
      { ...cbSash(.13, 1.3, null, .95, 1.0, 'left'), layout: 'triple-vertical' },
      ...cbLights('right', [.25, .55], .8, .95, 1.3), cbDrain(.01), cbDrain(.99)],
    planting: [cbShrub(.6, 1.0, .6, '#4c6633', .8)],
  }],
]);

// South side east of Washington, from the 4368 position (front faces north; u = 0 at the east end).
cbSurvey('Webster Street', [625.09, 1639.28], [
  // White lap-sided raised ranch under a low grey shingle hip: a pair of
  // sashes and the white storm door with a lamp on the upper level, then a
  // red-brick lower wall with a basement light under a sash, and the white
  // tuck-under garage door at the west end (4368).
  [885229610, [4368], {
    style: cbHouse('#ecece8', '#626466', '#f4f4f0', { roof: 'hip' }),
    fit: cbBase(.3, '#9b978f', 'block'),
    add: [{ ...cbSash(.15, 1.5, null, 1.4, 1.35), panes: [2, 2] }, cbLamp(.31), cbDoor(.365, '#f4f4f0', .45),
      cbPorch(.33, .4, .9, 'none', 0, { deckColour: '#9b978f', stepAt: .5 }),
      cbClad(.4, .64, 'brick', '#8a4636', 1.35), cbSash(.535, .75, null, .3, .6), cbSash(.548, .9, null, 1.85, 1.2),
      cbOverhead(.78, 3.6, 2.1, 'front', '#efefea'),
      ...cbLights('left', [.3, .7], .8, 1.3, 1.3), ...cbLights('right', [.4], .8, 1.3, 1.3), cbDrain(.01), cbDrain(.99)],
    planting: [cbShrub(.6, 1.6, 1.0, '#41602e', .8), cbShrub(.05, 1.0, .8, '#4c6633', .7)],
    driveway: cbDrive([[631.9, 1645.0], [631.9, 1656.4]], 3.6),
  }],
]);

// South side east of Washington, from the 4476/4478 position (front faces north; u = 0 at the east end).
cbSurvey('Webster Street', [535.04, 1642.16], [
  // White lap-sided cottage under a weathered grey shingle hip over a dark
  // block base: a blank front wall, then a porch at the west corner on a white
  // post over a block pier before the cream storm door (4476, 4478).
  [343097321, [4476, 4478], {
    style: cbHouse('#e9e9e4', '#77736e', '#f2f2ee', { roof: 'hip' }),
    fit: { ...cbBase(.5, '#5f5f5c', 'block'), parts: [
      cbPart('hip', [533.48, 1663.21], 7.96, 13.26, 1.42, 235.01, 3.28, 5.6, 2.99)] },
    add: [cbPorch(.6, 1, 1.8, 'shed', 2, { hipped: true, postWidth: .16, colour: '#f2f2ee', postColour: '#f2f2ee', roofColour: '#77736e',
        deckColour: '#7f7c76', stepAt: .35, roofRise: .25,
        postBase: { colour: '#6a6a66', material: 'block', width: .45, height: .8, toGrade: true } }),
      cbDoor(.74, '#efe9da', .5), ...cbLights('left', [.3, .65], .8, .95, 1.3), ...cbLights('right', [.3, .65], .8, .95, 1.3),
      cbDrain(.01), cbDrain(.99)],
  }],
]);

// ------------------------------------------------------------- Woodward Street

// East side south of Webster, from the 4289/4290 position (fronts face west; u = 0 at the north end).
cbSurvey('Woodward Street', [847.73, 1579.54], [
  // Grey concrete-block shed under a white standing-seam hip: a pair of
  // white metal sliding doors under a brown board header in the west end, a
  // board man door and a small white-framed light in the north wall (4290,
  // 4289).
  [641133490, [4290, 4289], {
    style: { wall: 'block', wallColour: '#a8a297', roofColour: '#e6e6e2', trim: '#e6e6e2', roofMaterial: 'metal', metalPanelWidth: .45, roof: 'hip' },
    fit: { parts: [cbPart('hip', [858.8, 1587.3], 6.4, 4.8, 1.58, 240.06, 2.75, 3.9)] },
    add: [cbOverhead(.34, 2.6, 2.05, 'front', '#e4e4e0', { panels: [4, 1] }), cbClad(.02, .66, 'wood', '#6b4a32', 2.5, 2.12),
      { ...cbDoor(.22, '#7a6a55', .5, 'left'), plain: true }, cbSash(.56, .55, null, 1.3, .6, 'left')],
  }],
  // White-painted garage under grey shingles, its gable to the alley: a
  // dark brown door and a white overhead door side by side (4290).
  [367369419, [4290], {
    style: cbHouse('#ecebe6', '#6e6a64', '#f2f2ee'),
    add: [cbOverhead(.18, 2.0, 2.0, 'front', '#3d2c24'), cbOverhead(.62, 2.5, 2.0, 'front', '#efefea'), cbDrain(.01), cbDrain(.99)],
  }],
]);

// -------------------------------------------------------- Mechanic and Easton

// North side west of Washington, from the 4423 position (the house is mapped facing west; its porch front faces Mechanic, the right wall, u = 0 at the west end).
cbSurvey('Mechanic Street', [501.03, 1458.82], [
  // Beige vinyl bungalow under brown-grey shingles, a hip with a small front
  // gable over a round louvred vent: a porch across the whole street side on
  // five white posts with white baluster rails and white-railed steps up to
  // the dark door, burgundy shutters on a paired sash and a pair of sashes; a
  // big shrub at the west corner and flower beds along the porch (4423).
  [10566341, [4423], {
    style: cbHouse('#d9ccb0', '#7a6c60', '#f4f4f0', { roof: 'hip' }),
    fit: { ...cbBase(.6, '#9b978f', 'block'), parts: sections(3.0452, 238.4, [509.41, 1440.79, 10.3, 11.4, 3.05, 5.1, 'hip'], [509.35, 1440.15, 6.6, 5, 3.9, 4.95], [508.52, 1432.59, 7, 8.6, 3, 4.75]), roofOutline: [[512.46, 1428.69], [513.09, 1435.26], [514.59, 1435.12], [515.58, 1445.37], [504.23, 1446.47], [503.24, 1436.22], [504.53, 1436.09], [503.9, 1429.52]] },
    add: [cbPorch(0, 1, 2.1, 'main', 5, { face: 'right', surveyedSupports: true, eave: 2.75, datum: 238.4, postWidth: .16, colour: '#f4f4f0', postColour: '#f4f4f0',
        roofColour: '#7a6c60', railing: true, balusterColour: '#f4f4f0', deckColour: '#8c8984', stepAt: .42, stepRails: true,
        stepRailColour: '#f4f4f0', roofRise: .3 }),
      { ...cbSash(.15, 1.5, '#6b2a2e', .95, 1.35, 'right'), panes: [2, 2] }, cbDoor(.33, '#3a2a28', .9, 'right'),
      { ...cbSash(.48, 1.3, '#6b2a2e', .95, 1.35, 'right'), panes: [2, 2] }, cbSash(.78, .85, '#6b2a2e', .95, 1.35, 'right'),
      { ...cbVent(.5, 4.1, 'right', .5, .5), shape: 'round' },
      ...cbLights('front', [.25, .55, .8], .85, .95, 1.35), ...cbLights('left', [.3, .65], .85, .95, 1.35),
      cbDrain(.01, 'right'), cbDrain(.99, 'right')],
    planting: [cbShrub(.93, 2.4, 2, '#8c8b4d', 1.5), cbShrub(.55, 1.4, .6, '#4c6633', 2.9, 'right'),
      cbShrub(.75, 1.4, .6, '#55703a', 2.9, 'right')],
    entryWalk: cbWalk([[508.6, 1448.6], [508.8, 1452.8]], 1.1),
    outline: [[512.09, 1429.03], [512.74, 1435.7], [514.13, 1435.56], [514.85, 1443.03], [504.5, 1444.03], [503.78, 1436.57], [504.97, 1436.45], [504.33, 1429.78]],
  }],
]);

// West side of Easton north of Webster, from the 4357/4358 position.
cbSurvey('Easton Street', [593.8, 1578.21], [
  // Sage vinyl house under brown shingles, side-gabled north-south with a
  // front cross gable over a pair of sashes: a three-light window in the
  // lower south end, another pair, and a porch at the north end on white
  // columns over red-brick piers with a white knee wall and a white lattice
  // skirt; a pale block base (4358; front faces east, u = 0 at the south end).
  [990114122, [4358], {
    style: cbHouse('#c9c6a8', '#8a6f5e', '#f4f4f0'),
    fit: { ...cbBase(.6, '#c9bfa5', 'block'), parts: [
      cbPart('gable', [577.1, 1570.6], 16.9, 9.9, .02, 235.79, 3.4, 6.5, .02),
      cbPart('gable', [580.1, 1570.2], 4.0, 4.06, 1.57, 235.79, 3.4, 6.2, 1.57)] },
    add: [{ ...cbSash(.11, 2.3, null, 1.0, 1.15), panes: [3, 2] }, { ...cbSash(.31, 1.25, null, .95, 1.45), panes: [2, 2] },
      { ...cbSash(.52, 1.25, null, .95, 1.45), panes: [2, 2] }, { ...cbVent(.53, 3.3, 'front', .5, .35), shape: 'rect' },
      cbPorch(.66, 1, 2.2, 'shed', 3, { hipped: true, postWidth: .2, colour: '#f4f4f0', postColour: '#f4f4f0', roofColour: '#8a6f5e',
        railing: true, solidRail: true, skirt: 'lattice', skirtColour: '#f4f4f0', deckColour: '#8c8984', stepAt: .5, roofRise: .3,
        postBase: { colour: '#9a4436', material: 'brick', width: .5, height: 1.0, toGrade: true } }),
      cbDoor(.74, '#f2f2ee', .6), ...cbLights('left', [.35, .7], .85, .95, 1.35), ...cbLights('right', [.3, .65], .85, .95, 1.35),
      cbDrain(.01), cbDrain(.99)],
  }],
  // Yellow vertical-board garage under grey shingles, its gable to the alley
  // with a grey-white roll-up door (4357, 4359; front faces west, u = 0 at the north end).
  [917356727, [4357, 4359], {
    style: { ...cbHouse('#d8c27c', '#6a6966', '#f2f2ee'), wall: 'wood' },
    add: [cbOverhead(.51, 3.0, 2.15, 'front', '#d6d6d1', { panels: [1, 9] }), cbDrain(.01), cbDrain(.99)],
  }],
  // White vinyl garage under grey shingles, gable to the alley: two white
  // overhead doors, the south one with a row of lights (4357, 4359).
  [831593826, [4357, 4359], {
    style: cbHouse('#f0ede2', '#8c8983', '#f4f4f0'),
    add: [cbOverhead(.27, 2.6, 2.05, 'front', '#f2f2ee', { windows: 3 }), cbOverhead(.73, 2.6, 2.05, 'front', '#f2f2ee', { windows: 3 }),
      cbDrain(.01), cbDrain(.99)], fit: { parts: sections(3.1352, 234.79, [621.49, 1603.3, 7.2, 7, 2.45, 3.5, 'gable', 'd']) }, outline: [[624.67, 1599.98], [624.71, 1606.58], [618.31, 1606.62], [618.27, 1600.02]],
  }],
]);

// -------------------------------------------------------- Trenton and Vine

// West side of Trenton north of Webster, from the 4427 position (front faces east; u = 0 at the south end).
cbSurvey('Trenton Street', [498.9, 1519.5], [
  // Cream vinyl cottage under a cream standing-seam gable running north-south
  // with a metal flue: three sashes along the street wall, one in the north
  // gable end, a block base with basement lights (4427).
  [181580951, [4427], {
    style: { ...cbHouse('#e3e3df', '#d9d8d0', '#f4f4f0'), roofMaterial: 'metal', metalPanelWidth: .45 },
    fit: { ...cbBase(.5, '#a19d95', 'block'), parts: sections(-0.0318, 236.98, [488.78, 1529.1, 11.8, 8.2, 3.05, 5.05], [483.56, 1533.22, 4.3, 2.9, 2.4, 2.95, 'shed', 'w', { eaves: [2.35, 2.95] }]) },
    add: [cbSash(.2, .8, null, .95, 1.45), cbSash(.57, .8, null, .95, 1.45), cbSash(.84, .85, null, .95, 1.5),
      cbSash(.2, .8, null, .95, 1.5, 'right'), cbFlue([489.3, 1526.5], 236.7, 6.0), cbDrain(.01), cbDrain(.99),
      three(.09, 1.6, .9, 1.1, 'left'), man(.23, 'left', '#eeeeea'), kitSash(.5, .8, null, .95, 1.45, 'left'), kitSash(.8, .95, null, .95, 1.5, 'left')],
  }],
]);

// West side of Vine south of Webster, from the 4453 position.
cbSurvey('Vine Street', [432.87, 1578.26], [
  // Grey-blue lap-sided two-storey under a brown shingle hip, its porch
  // front to Vine (the mapped left wall, u = 0 at the south end): a gabled
  // porch on dark block piers with white rails and dark lattice, dark
  // block steps at the north end, the white door and a big sash, two upper
  // sashes; sashes down the south side (4453).
  [775587132, [4453], {
    style: cbHouse('#5f6f86', '#86604f', '#f2f2ee', { form: 'two-storey', storeys: 2 }),
    fit: { ...cbBase(.6, '#7a7672', 'block'), parts: [
      cbPart('hip', [408.0, 1567.3], 19.6, 8.0, 1.6, 238.08, 6.0, 8.4, 1.6)] },
    add: [cbPorch(.17, 1, 2.2, 'gable', 3, { face: 'left', postWidth: .45, colour: '#f2f2ee', postColour: '#2f3338', roofColour: '#86604f',
        gableFill: true, gableColour: '#5f6f86', railing: true, balusterColour: '#f2f2ee', railPattern: 'open', skirt: 'lattice',
        skirtColour: '#2f3338', deckColour: '#6d6a66', stepAt: .88, roofRise: 1.2 }),
      cbDoor(.6, '#f2f2ee', .9, 'left'), cbSash(.31, 1.0, null, .95, 1.5, 'left'),
      cbSash(.155, .75, null, 3.5, 1.3, 'left'), cbSash(.6, .75, null, 3.5, 1.3, 'left'),
      cbSash(.55, 1.2, null, .95, 1.4, 'back'), cbSash(.8, .8, null, .95, 1.5, 'back'),
      cbSash(.62, .8, null, 3.5, 1.3, 'back'), cbSash(.83, .8, null, 3.5, 1.3, 'back'),
      ...cbLights('front', [.2, .5, .8], .8, .95, 1.4), ...cbLights('front', [.2, .5, .8], .8, 3.5, 1.3),
      cbDrain(.01, 'left'), cbDrain(.99, 'left')],
  }],
  // Navy lap-sided raised bungalow with white trim under light brown
  // shingles, gable end to Vine with a white louvred vent: a full-width
  // porch on white columns over red-brick piers with white rails, the white
  // door and a three-light window behind; paired sashes down the south side
  // over a high navy base (4453, 4454; front faces east, u = 0 at the south end).
  [931551527, [4453, 4454], {
    style: cbHouse('#2b3553', '#a08a6c', '#f4f4f0'),
    fit: { ...cbBase(1.1, '#2b3553', 'block'), parts: sections(-0.0068, 238.39, [409.84, 1582.83, 9.4, 15.5, 3.9, 6, 'gable', 'd'], [411.91, 1585.67, 5.9, 4, 3.8, 5.1]) },
    add: [vent(.5, 4.9), kitPorch(.12, 1, 2.4, 'shed', 3, { floorOffset: 1.1, hipped: true, postWidth: .3, colour: '#f4f4f0', postColour: '#f4f4f0', roofColour: '#a08a6c', railing: true, balusterColour: '#f4f4f0', railPattern: 'open', skirtColour: '#2b3553', deckColour: '#6d6a66', stepAt: .16, stepRails: true, stepRailColour: '#f4f4f0', roofRise: .3, postBase: { colour: '#8a4a3a', material: 'brick', width: .55, height: 1.0, toGrade: true } }), { ...kitDoor(.6, '#f4f4f0', .9), floorOffset: 1.1 }, glass('front', .27, 2.7, 2.1, 1.5, '#f4f4f0', [3, 2]), { ...kitSash(.84, 1.3, null, 2.1, 1.5), panes: [2, 2] }, glass('left', .638, 3.1, 2.1, 1.5, '#f4f4f0', [4, 2]), glass('left', .9, 1.7, 2.1, 1.5, '#f4f4f0', [2, 2]), ...[.2, .42].map(u => ({ ...kitSash(u, 1.1, null, 2.1, 1.4, 'left'), panes: [2, 2] })), kitSash(.6, .9, null, .1, .8, 'left'), kitDoor(.93, '#f4f4f0', .9, 'left'), boards('left', .515, .762, 1.75, 1.95, '#f4f4f0'), boards('left', .765, .998, 1.75, 1.95, '#f4f4f0'), ...lights('right', [.3, .65], .8, 2.1, 1.3), stack([414.5, 1579.3], 238.07, 7.4, '#8a4a3a', .6, .5)],
    outline: [[402.22, 1587.58], [402.16, 1578.18], [417.36, 1578.08], [417.42, 1587.48], [413.82, 1587.5], [413.83, 1588.5], [410.03, 1588.53], [410.02, 1587.53]],
  }],
]);

// East side of Vine north of Washington, from the 4455 position (front faces west; u = 0 at the north end).
cbSurvey('Vine Street', [432.98, 1607.84], [
  // Weathered white lap-sided two-storey under grey shingles: a hipped
  // block with a front gable at the south end (an attic light over paired
  // sashes up and down), single sashes and the white door under a shed hood
  // to the north, a tall red-brick chimney; the roofless porch frame at the
  // south end is left open (4455).
  [153135443, [4455], {
    style: cbHouse('#ecebe6', '#8a8784', '#f4f4f0', { form: 'two-storey', storeys: 2 }),
    fit: { ...cbBase(.3, '#9b978f', 'block'), outlineWalls: false, parts: [
      cbPart('hip', [451.5, 1613.83], 12.85, 12.15, 1.57, 236.64, 6.1, 9.0, 1.57),
      cbPart('gable', [448.1, 1617.1], 6.0, 5.2, 1.57, 236.64, 6.1, 8.9, 1.57)] },
    add: [cbSash(.184, .75, null, 3.6, 1.3), cbSash(.33, .8, null, 3.6, 1.4), cbSash(.486, .8, null, 3.6, 1.4),
      cbSash(.617, .75, null, 3.6, 1.4), { ...cbSash(.78, 1.3, null, 3.6, 1.4), panes: [2, 2] },
      cbSash(.184, .8, null, .95, 1.4), cbDoor(.325, '#f4f4f0', .9), cbSash(.617, .75, null, .95, 1.5),
      { ...cbSash(.78, 1.3, null, .95, 1.5), panes: [2, 2] }, { ...cbGableLight(.78, .6, 6.1, .8), panes: [1, 2] },
      cbPorch(.235, .415, .9, 'shed', 0, { roofOnly: true, roofRise: .25, colour: '#f4f4f0', roofColour: '#8a8784' }),
      cbPorch(.27, .38, .9, 'none', 0, { deckColour: '#9b978f', stepAt: .5 }),
      cbStack([451.3, 1614.0], 236.64, 10.4, '#9a4a3a', .6, .6), cbDrain(.01)],
  }],
]);

export const dec20bCentralNorthIds = [...cbHomes.keys()];

// Steel and plain man doors stay unglazed.
const cbPlain = f => (f.plain ? { glazedPanel: null } : null);

export const dec20bCentralNorthPass = {
  name: 'central Chillicothe north of the split (round two)',
  fit(b) {
    if (!b || b.style?.source === 'seen' || b.fit?.streetReference) return b;
    const spec = cbHomes.get(b.id);
    if (!spec) return b;
    return cbApplyStreetFit(b, { amend: cbPlain, ...spec });
  },
};
