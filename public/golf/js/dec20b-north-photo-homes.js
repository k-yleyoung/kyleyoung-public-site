// North Chillicothe and its edges, round two: Elm, Kennedy, 10th, Comstock, Deringer, Fairchild, Villa, 12th, Jennifer,
// Trenton, Magnolia, fitted to Chillicothe Street References (December 20, second pass).
// The first listed view of each building is the principal photo it was compared
// against in a render from the same position. Measured outlines, roof parts and
// front bearings are kept; u runs from the viewer's left while facing each wall
// (left wall: from the back corner, right wall: from the front corner). Opening
// positions were found by casting the photo's pixel rays onto the measured walls.
import { frontage as nbFrontage, applyStreetFit as nbApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections } from './photo-kit.js';

const { white: nbWhite, sash: nbSash, door: nbDoor, lamp: nbLamp, drain: nbDrain, porch: nbPorch, bed: nbBed } = nbFrontage;

const nbSiding = (wallColour, roofColour, trim = nbWhite) => ({ wall: 'siding', wallColour, roofColour, trim });
const nbBrick = (wallColour, roofColour, trim = nbWhite) => ({ wall: 'brick', wallColour, roofColour, trim });
const nbBase = (height, colour = '#a19d94', material = 'concrete') => ({ foundation: { height, material, colour } });
const nbShut = (window, shutters) => ({ ...window, shutters });
// Overhead door: panels across and up from its size.
const nbOverhead = (u, w, h = 2.1, face = 'front', colour = '#f1f0eb', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.max(3, Math.round(h / .53))], ...options });
const nbVent = (u, y, face = 'front', w = .45, h = .45, colour = nbWhite) => ({ kind: 'gable-vent', face, u, y, w, h, colour });
const nbMeter = (u, face = 'front') => ({ kind: 'service-meter', u, face });
// A shrub against any wall (frontage.bush always lands on the front).
const nbShrub = (u, w, h, colour = '#46612f', out = .9, face = 'front') => ({ kind: 'shrub', u, w, h, colour, out, face });
const nbWainscot = (face, u0, u1, y1, colour, material = 'brick') => ({ kind: 'cladding', face, u0, u1, y0: -.08, y1, colour, material });

const nbHomes = new Map();
function nbSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) {
    if (nbHomes.has(id)) throw new Error('dec20b north: ' + id + ' listed twice');
    nbHomes.set(id, { ...spec, streetReference: { street, camera, views } });
  }
}

// ------------------------------------------------------- John F Kennedy Avenue

// From the 2598 position on Kennedy, north-west of the garage.
nbSurvey('John F Kennedy Avenue', [707.35, 1228.14], [
  // Detached one-car garage between the cream house and the white
  // foursquare: pale cream-green vinyl, white corner boards and gable
  // returns, brown-grey shingles; its gable end to the avenue holds one
  // plain white overhead door; the east side is blank siding (2598, 2594).
  [661262011, [2598, 2594], {
    style: nbSiding('#dcdccb', '#857a6d', '#f2f2ee'),
    fit: { ...nbBase(.12, '#a9a69d'), blankFaces: ['front', 'back', 'right'] },
    add: [nbOverhead(.5, 3.0, 2.15, 'left', '#f1f1ec')],
  }],
]);

// ------------------------------------------------------------ Comstock Street

// From the 2699 position on Comstock, south-east of the house.
nbSurvey('Comstock Street', [1003.36, 1228.56], [
  // Pale butter-yellow lap-sided cottage with white trim and dark brown
  // shutters under a grey-tan shingle hip. South front: a railed porch
  // across the west half before a shuttered window, then a white
  // aluminium-awninged picture window; the east side has a shuttered
  // pair and a single shuttered window (2699, 891).
  [128806942, [2699, 891], {
    style: { ...nbSiding('#e3dca2', '#8d8273', '#f2f1ea'), shutters: '#4a3328' },
    fit: nbBase(.4, '#b4b0a6'),
    add: [nbShut(nbSash(.37, .8, null, .75, 1.35), '#4a3328'),
      { ...nbSash(.76, 1.6, null, .75, 1.3), panes: [3, 1] },
      nbPorch(.02, .5, 1.8, 'none', 0, { railing: true, railPattern: 'open', colour: '#f2f1ea', deckColour: '#9d978c', stepAt: .5 }),
      nbPorch(.64, .9, .7, 'shed', 0, { roofOnly: true, roofRise: .35, colour: '#f2f1ea', roofColour: '#eeeeea' }),
      nbShut({ ...nbSash(.29, 1.7, null, .75, 1.35, 'right'), panes: [2, 2] }, '#4a3328'),
      nbShut(nbSash(.80, .8, null, .75, 1.35, 'right'), '#4a3328'), nbDrain(.995)],
  }],
]);

// ---------------------------------------------------------------- 10th Street

// From the 2688 position on 10th Street, north-west of the building.
nbSurvey('10th Street', [1012.52, 1113.1], [
  // Sage-green board-and-batten outbuilding-style house under a pale
  // grey-tan shingle hip. Its street (north) side has a single tan
  // overhead door near the west corner and, to the east, two white
  // six-lite windows; the west end has a white six-lite window between
  // rustic dark-stained board shutters (2688, 2690).
  [151055554, [2688, 2690], {
    style: { wall: 'wood', wallColour: '#9fae94', roofColour: '#b3aa98', trim: '#a7b59c', roof: 'hip' },
    fit: nbBase(.15, '#a29e95'),
    add: [nbOverhead(.87, 2.6, 2.1, 'front', '#d8cbb1'),
      { ...nbSash(.035, .7, null, 1.0, 1.1), panes: [2, 3], frame: '#f2f2ee' },
      { ...nbSash(.31, .75, null, 1.0, 1.1), panes: [2, 3], frame: '#f2f2ee' },
      nbShut({ ...nbSash(.49, .8, null, .95, 1.1, 'right'), panes: [2, 3], frame: '#f2f2ee' }, '#5b4432')],
  }],
]);

// ------------------------------------------------------------------ Elm Street

// From the 2301 position on Elm, south-east of the garage.
nbSurvey('Elm Street', [338.85, 1023.16], [
  // Not a house: a detached orange-red brick two-car garage under a brown
  // shingle hip roof with cream fascia and soffits. Its street front is one
  // wide plain white overhead door with a light over it; brick piers either
  // side and a plain brick band above (2301, 2299).
  [824, [2301, 2299], {
    kind: 'garage', from: 'house',
    style: nbBrick('#b0603f', '#87735f', '#e8e2d2'),
    fit: { ...nbBase(.1, '#a8a59c'), blankFaces: ['left', 'right', 'back'] },
    add: [nbOverhead(.495, 4.7, 2.0, 'front', '#f2f2ee'), { ...nbLamp(.51), y: 2.25 }],
  }],
]);

// The cottage north of the carport has no scanned roof. Its sections in its
// own frame: e east along the outline (heading 1.95), n north (heading .379),
// metres from the outline's centre.
const nbCottageAt = (e, n) => [311.15 + .92896 * e + .36998 * n, 1087.4 + .37018 * e - .92904 * n];
const nbCottagePart = (n0, n1, ridgeDir, eave, ridge) => ({
  c: nbCottageAt(0, (n0 + n1) / 2), w: 7.54, d: n1 - n0, angle: 1.95, heading: 'compass', continuous: true,
  type: 'gable', eave, ridge, ridgeDir,
});

// From the 2291/2293 position on Elm, east of the cottage (July 2023; the
// carport's enclosed north side is from the June 2026 view 2295).
nbSurvey('Elm Street', [338.23, 1088.86], [
  // Mapped as a garage, built as a white lap-sided cottage under dark
  // brown shingles. Toward Elm: a white enclosed porch across the south
  // half (white storm door, two jalousie windows over a panelled base)
  // and, at the north half, a front gable with a big white window between
  // brown shutters under a small vent; a south gable with a door between
  // two windows, two shuttered windows on the north side (2291, 2288, 2295).
  [71169130, [2291, 2293, 2288, 2295], {
    kind: 'house', from: 'garage',
    style: { ...nbSiding('#ebebe5', '#6e5446', '#f4f4f0'), form: 'cottage', storeys: 1, shutters: '#6b4a34' },
    fit: nbBase(.3, '#b9b6ae'),
    parts: [nbCottagePart(-.3, 5.28, 1.95, 2.9, 5.2), nbCottagePart(-5.28, -.3, .379, 2.75, 4.9)],
    add: [{ ...nbDoor(.2, '#f2f2ee', .4, 'back'), w: .9 }, nbSash(.325, .75, null, .95, 1.15, 'back'), nbSash(.405, .75, null, .95, 1.15, 'back'),
      nbShut({ ...nbSash(.737, 1.25, null, .35, 1.75, 'back'), panes: [1, 1] }, '#6b4a34'),
      { ...nbVent(.737, 3.7, 'back', .4, .35), gable: true },
      nbSash(.1, .55, null, .9, 1.25, 'right'), { ...nbDoor(.42, '#efefea', .4, 'right'), w: .85 }, nbSash(.78, 1.0, null, .9, 1.25, 'right'),
      nbShut(nbSash(.5, .75, null, .9, 1.25, 'left'), '#6b4a34'), nbShut(nbSash(.73, .75, null, .9, 1.25, 'left'), '#6b4a34'),
      nbDrain(.012, 'back'), nbMeter(.6, 'right')],
  }],
]);

// From the 0168 position on Elm, north-east of the building.
nbSurvey('Elm Street', [352.87, 702.87], [
  // Pale grey-white ribbed steel building with charcoal corner trims under
  // a low white steel gable. The long side to the road is blank; the east
  // end has a white walk door toward its north corner (0168, 167).
  [662, [168, 167], {
    style: { wall: 'metal', wallColour: '#e1e4e3', roofColour: '#dcdfdf', trim: '#4a4d50', roofMaterial: 'metal', metalPanelWidth: .91 },
    fit: { ...nbBase(.1, '#a6a49c'), blankFaces: ['front', 'left', 'right'] },
    add: [{ ...nbDoor(.25, '#eeefec', .9, 'back'), w: .95, glazedPanel: undefined }],
  }],
]);

// ------------------------------------------------------------- Parkview Circle

// The Parkview house in its own frame: e east along the south wall (heading
// 1.83), n north (heading .261), metres from the outline's south-west corner.
const nbParkAt = (e, n) => [978.48 + .9662 * e + .2582 * n, 226.03 + .2576 * e - .9657 * n];
const nbParkPart = (e0, e1, n0, n1, ridgeDir, eave, ridge) => ({
  c: nbParkAt((e0 + e1) / 2, (n0 + n1) / 2), w: e1 - e0, d: n1 - n0, angle: 1.83, heading: 'compass',
  continuous: true, type: 'gable', eave, ridge, ridgeDir, datum: 233.09,
});

// From the 0643 position on Parkview Circle, south-east of the house.
nbSurvey('Parkview Circle', [1009.32, 255.68], [
  // Pale grey-blue vinyl two-storey under charcoal shingles, its east gable
  // to the circle with a round louvred vent and a pair of windows low at
  // the north end. A one-storey wing steps forward to the south: a small
  // gable over a white bay window, a tan stone pier, a white raised-panel
  // overhead door under a second gable and a stone corner pier, a big
  // rounded shrub at the corner. The entry and windows of the set-back
  // south wall are behind the tree and are estimated (0643).
  [315318048, [643], {
    style: { ...nbSiding('#c6cacb', '#75736f', '#f3f3ef'), form: 'two-storey', storeys: 2 },
    fit: { ...nbBase(.25, '#a29e95'), wallEaves: 'split' },
    parts: sections(1.8602, 233.21, [989.47, 221.76, 11.3, 10.4, 5.2, 8.1, 'gable', 'w', { stepWalls: true }], [989.07, 224.67, 5.6, 5.2, 5.4, 7.3, 'gable', 'd', { stepWalls: true }], [981.87, 221.53, 4.2, 10.1, 3.2, 6], [994.81, 226.07, 1.6, 14.8, 3.2, 3.9, 'shed', 'd', { eaves: [3.9, 3.2] }], [990.59, 230.08, 7.4, 5.5, 3.1, 5, 'gable', 'd'], [985.04, 226.81, 5.5, 2.2, 3.2, 3.9, 'shed', 'w', { eaves: [3.9, 3.2] }], [987.45, 230.29, 2.5, 3.5, 2.6, 3.9, 'gable', 'd']),
    add: [{ ...nbSash(.585, 1.5, null, .55, 1.45), panes: [3, 2] },
      nbOverhead(.835, 3.5, 2.15, 'front', '#f1f1ec'),
      nbWainscot('front', .536, .556, 2.55, '#8f735b', 'stone'), nbWainscot('front', .655, .69, 2.55, '#8f735b', 'stone'),
      nbWainscot('front', .955, 1, 2.6, '#8f735b', 'stone'),
      { ...nbDoor(.49, '#f2f2ee', .45), w: .95 }, nbSash(.32, 1.0, null, .85, 1.35), nbSash(.1, 1.0, null, .85, 1.35),
      
      nbSash(.72, 1.5, null, 1.1, 1.1, 'right'), nbSash(.9, .7, null, 1.0, 1.2, 'right'),
      nbDrain(.995, 'right'),
      { kind: 'gable-vent', shape: 'round', face: 'right', u: .682, y: 6.7, w: .4, h: .4, wallAt: [994.36, 223.22] }],
    planting: [nbShrub(.12, 3.2, 2.0, '#3f5a2c', 1.4, 'right')],
  }],
]);

// -------------------------------------------------------------- Jennifer Lane

// From the 0967 position on Jennifer Lane, west of the home.
nbSurvey('Jennifer Lane', [1244, 1167.05], [
  // A single-wide mobile home, its long west side to the lane: white
  // siding with a maroon fascia band, maroon-framed windows (a wide one
  // with maroon side panels toward the south end), a maroon lower band
  // along the south half and a dark skirting; flat roof (0967).
  [594148306, [967], {
    style: { ...nbSiding('#eceae4', '#c8c8c2', '#7c2d2c'), form: 'ranch', storeys: 1 },
    fit: nbBase(.65, '#4a4a48'),
    add: [nbShut({ ...nbSash(.13, 1.0, null, .85, 1.0, 'left'), panes: [2, 1] }, '#7c2d2c'),
      nbSash(.30, .6, null, 1.0, .8, 'left'), nbSash(.41, .45, null, 1.0, .8, 'left'),
      nbShut({ ...nbSash(.745, 1.4, null, .8, 1.05, 'left'), panes: [2, 1] }, '#7c2d2c'),
      nbSash(.963, .4, null, 1.0, .8, 'left'),
      nbWainscot('left', .59, 1, .75, '#7c2d2c', 'siding')],
  }],
]);

// ------------------------------------------------------------- Deringer Drive

// From the 0082/0083 position on Deringer, south-west of the house.
nbSurvey('Deringer Drive', [-670.24, 334.87], [
  // Pale blue-grey vinyl raised ranch under a charcoal shingle gable, its
  // gable end to the south over a dark grey foundation with two dark-framed
  // windows. The street (west) wall: a window, the white storm door at the
  // head of concrete steps with a black pipe rail, then two dark-shuttered
  // windows; the lower level shows a dark opening under the south end (0082, 0083).
  [438, [82, 83], {
    style: { ...nbSiding('#bcc6cb', '#4b5055', '#eef0ee'), form: 'ranch', storeys: 1, shutters: '#3c4246' },
    fit: nbBase(.45, '#5e6264'),
    add: [{ ...nbSash(.40, 1.0, null, 1.0, 1.25, 'right'), frame: '#4f5652' }, { ...nbSash(.60, 1.0, null, 1.0, 1.25, 'right'), frame: '#4f5652' },
      nbSash(.19, .85, null, .95, 1.25), { ...nbDoor(.385, '#eeefec', .4), w: .9 },
      nbShut(nbSash(.53, .9, null, .95, 1.25), '#3c4246'), nbShut(nbSash(.835, .95, null, .95, 1.25), '#3c4246'),
      nbPorch(.33, .45, 1.3, 'none', 0, { railing: true, railPattern: 'open', colour: '#2b2d2f', deckColour: '#a9a69e', stepAt: .2 }),
      nbWainscot('front', .70, .99, .4, '#2f3133', 'concrete'), nbDrain(.995), nbDrain(.012, 'right')],
  }],
]);

// Open steel carports mapped as closed garages: the measured outline and
// roof stay, the walls go and posts stand where the photo shows them.
const nbCovers = new Map([
  // Pale steel carport beside the Elm cottage, open to the street and along
  // its south side on slim square posts under a low gable whose ridge runs
  // east-west; grey ribbed panels close its north and west sides, which the
  // open cover cannot draw (2291, 2288, 2295).
  [865, { street: 'Elm Street', camera: [338.23, 1088.86], views: [2291, 2288, 2295],
    roofColour: '#d9dbd9', trim: '#c9cccb',
    posts: [[323.05, 1082.8], [320, 1082.72], [317, 1082.62], [323.1, 1078.9], [320.1, 1078.78], [317.1, 1078.7]] }],
]);

function nbCover(b, { street, camera, views, roofColour, trim, posts }) {
  if (!b.poly?.some(([x, z]) => Math.hypot(x - camera[0], z - camera[1]) < 39)) return b;
  return {
    ...b, kind: 'carport', door: null, closed: true, coverPosts: posts, coverPostWidth: .08, coverThickness: .05,
    style: { ...b.style, source: 'seen', form: 'carport', roof: 'gable', roofMaterial: 'metal',
      roofColour, trim, metalPanelWidth: .3 },
    fit: { ...b.fit, continuousCover: true, streetReference: { street, camera, views } },
  };
}

export const dec20bNorthPhotoIds = [...nbHomes.keys(), ...nbCovers.keys()];

export function dec20bNorthPhotoFit(b) {
  if (!b || b.fit?.streetReference || b.style?.source === 'seen') return b;
  const cover = nbCovers.get(b.id);
  if (cover) return b.kind === 'garage' ? nbCover(b, cover) : b;
  const spec = nbHomes.get(b.id);
  if (!spec) return b;
  if (spec.from && b.kind !== spec.from) return b;
  const { kind, from, keepFeatures, roofType, reshape, parts: partSpec, ...survey } = spec;
  // roofType re-types the scanned roof sections (eaves, ridges and datum kept);
  // reshape adjusts them; parts replaces them where the scan has none or misses the photographed gables.
  const parts = partSpec ?? (!b.roofParts?.length ? null : reshape ? reshape(b.roofParts)
    : roofType ? b.roofParts.map(p => ({ ...p, type: roofType })) : null);
  const fitted = nbApplyStreetFit(b, { keep: keepFeatures ?? (() => false), ...survey,
    ...(parts ? { fit: { ...survey.fit, parts } } : {}) });
  if (fitted === b) return b;
  return kind ? { ...fitted, kind } : fitted;
}

export const dec20bNorthPass = {
  name: 'north Chillicothe and its edges (round two)',
  fit: dec20bNorthPhotoFit,
};
