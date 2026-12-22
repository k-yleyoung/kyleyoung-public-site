// East town and its neighbours: McVey, 12th, 15th Terrace, Burnam, Hickory,
// 10th, Kennedy, Comstock, Maple, Broadway, the east side (Bridge, Chicago,
// Missouri, Montgomery, Orchard), the south-west grid (Gale to Ryan) and the
// far south (Herriford, Henry, Conn, Liberia, Brunswick), fitted to
// Chillicothe Street References (May-June 2026). The first listed view of
// each building is its principal photo, compared against a render from the
// same pano. Measured outlines, roof parts and fronts are kept; a fit.parts
// override (same datum) is used only where the photos plainly show a roof
// form the scanned part does not. u runs from the viewer's left while facing
// each wall (left wall: from the back corner, right wall: from the front).
import { frontage as etFrontage, applyStreetFit as etApplyStreetFit } from './neighborhood-photo-fits.js';
import { sections, boards } from './photo-kit.js';

const { white: etWhite, sash: etSash, door: etDoor, lamp: etLamp, drain: etDrain, porch: etPorch,
  picture: etPicture, garage: etGarage, bed: etBed, bush: etBush, row: etRow, siding: etSiding,
  brick: etBrick, cladding: etClad } = etFrontage;

const etPave = (path, widths, material = 'concrete') => ({ path, widths, material });
const etWalk = (path, w = 1.0) => etPave(path, path.map(() => w));
const etDrive = (path, width, material = 'concrete') => etPave(path, path.map(() => width), material);
const etVent = (u, y, face = 'front', w = .42, h = .46, colour = etWhite, shape) =>
  ({ kind: 'gable-vent', face, u, y, w, h, colour, ...(shape ? { shape } : {}) });
const etShut = (window, shutters) => ({ ...window, shutters });
const etGableWin = window => ({ ...window, gable: true });
const etLights = (face, us, w = .86, y = .9, h = 1.2, shutters = null) => us.map(u => etSash(u, w, shutters, y, h, face));
const etHedge = (u, w, h, out, colour = '#4a6630', face = 'front') => ({ kind: 'hedge', face, u, w, h, out, colour });
const etStack = (pos, datum, height, w = .55, colour = '#8a4a3a') => ({ kind: 'chimney', pos, datum, height, w, d: .5,
  material: 'brick', colour, capColour: '#8f8b84' });
const etBase = (height, colour = '#9c9990', material = 'concrete') => ({ foundation: { height, material, colour } });
const etEntryGable = (u0, u1, rise, extra = {}) => etPorch(u0, u1, .3, 'gable', 0,
  { roofOnly: true, gableSiding: true, roofRise: rise, ...extra });
const etOverhead = (u, w, h, face = 'front', colour = '#f1f1ee', options) =>
  ({ kind: 'garage-door', u, w, h, face, colour, panels: [Math.max(2, Math.round(w / .6)), Math.round(h / .55)], ...options });
const etFence = (path, height, colour, finish) => ({ kind: 'board-fence', path, height, colour, ...(finish ? { finish } : {}) });
const etHouse = (wall, roof, trim = etWhite) => ({ ...etSiding(wall, roof, trim), form: 'ranch', storeys: 1 });
const etMetal = (wall, roof, trim = etWhite, metalPanelWidth = .42) =>
  ({ ...etHouse(wall, roof, trim), roofMaterial: 'metal', metalPanelWidth });
const etPart = (type, c, w, d, angle, datum, eave, ridge, ridgeDir = angle) =>
  ({ n: 1, c, w, d, angle, datum, eave, ridge, ridgeDir, type });

const etHomes = new Map();
function etSurvey(street, camera, rows) {
  for (const [id, views, spec] of rows) etHomes.set(id, { ...spec, streetReference: { street, camera, views } });
}

// ==== A north (McVey, 12th, 15th Terrace, Burnam, Hickory, Morningside, Villa, Central) BEGIN
// McVey Street fronts face west (east side, u from the north) or east (west
// side, u from the south); 12th Street fronts face south (u from the west).
const etAPair = (u, w, y, h, face = 'front') => ({ ...etSash(u, w, null, y, h, face), panes: [2, 1] });

// From the 1039 position (McVey north of Calhoun, looking south-east).
etSurvey('McVey Street', [1022.87, 828.76], [
  // Grey vinyl hip-roof ranch, brown-grey shingles, white trim, block base.
  // A tall single sash at the north end, the white door with a half-moon
  // light, mailbox and a wide two-light slider; a natural cedar deck with
  // spindle rails runs from the sash to the door, its steps down the south
  // end. The scanned eave is a storey too high for the door head in 849.
  [1002417894, [1039, 849, 852], {
    style: etHouse('#878780', '#6d665e'),
    fit: { ...etBase(.45, '#a19e97', 'block'), floor: 238.65, parts: [
      etPart('hip', [1041.2, 833.3], 10.8, 9.6, .03, 238.162, 2.95, 4.8)] },
    add: [etSash(.26, .85, null, .8, 1.4), etDoor(.49, etWhite, 1.6), etAPair(.73, 1.65, 1.0, 1.15),
      etPorch(.17, .6, 2.1, 'none', 0, { railing: true, stepAt: .84, stepRails: true, colour: '#9a7552',
        deckColour: '#9c7a55' }),
      etDrain(.995), etSash(.85, .55, null, 1.3, .6, 'right'), etSash(.45, .7, null, 1.2, .5, 'right')],
  }],
]);

// From the 849 position (McVey at 1413, looking east).
etSurvey('McVey Street', [1022.62, 849.16], [
  // Sage-green stucco cottage with tan block quoins at the corners, white
  // window casings and a steep grey shingle hip along McVey. A tall
  // front gable over the centre carries the recessed entry porch: stucco
  // half walls either side of the steps, two white posts, the white door
  // set right of centre; one sash either side. For-sale sign, AC unit.
  [151011306, [849, 1039], {
    style: { ...etHouse('#a5ae8d', '#9a9b97', '#e9e6dc'), wall: 'stucco' },
    fit: { ...etBase(.45, '#9c9a92'), floor: 238.55, parts: sections(-1.5159, 238.55, [1042.13, 850.37, 11.25, 8.25, 3.12, 4.47]) },
    add: [etSash(.26, .77, null, .95, 1.3), etSash(.845, .7, null, .95, 1.3), etDoor(.6, etWhite, .55),
      etPorch(.33, .82, 1.5, 'gable', 2, { roofRise: 2.1, postWidth: .16, colour: '#a5ae8d', postColour: '#ece9df',
        gableSiding: true, railing: true, solidRail: true, stepAt: .55, concreteColour: '#b3b0a7' }),
      etClad(.002, .03, 'stone', '#c3a77a', 3.0), etClad(.97, .998, 'stone', '#c3a77a', 3.0),
      etSash(.45, .85, null, .95, 1.3, 'left'), etSash(.9, .75, null, .95, 1.3, 'left'), etDrain(.95, 'left')],
  }],
  // Cream vinyl ranch under a grey shingle gable along McVey. A pair of
  // sashes, the white storm door behind a white-railed wood stoop with
  // steps at its south end, one sash to the north; downspouts at both
  // corners. The photographed front ends about 1 m short of the outline.
  [624666691, [851, 852], {
    style: etHouse('#e6dcab', '#8e8b86'),
    fit: { ...etBase(.45, '#a5a299'), floor: 240.05 },
    add: [etSash(.15, .78, null, .95, 1.15), etSash(.255, .78, null, .95, 1.15), etDoor(.42, etWhite, .5),
      etPorch(.37, .63, 1.4, 'none', 0, { railing: true, stepAt: .16, stepRails: true, colour: '#f1f1ec',
        deckColour: '#cfcbc2' }),
      etSash(.76, .7, null, .95, 1.15), etDrain(.025), etDrain(.89)],
  }],
  // White clapboard two-storey on a rubble-stone base, low grey hip roof
  // (scanned eave a storey low). Black-shuttered sashes over black-shuttered
  // sashes; a one-storey shed-roofed porch on white posts with white rails
  // and centre steps covers only the blue-grey door between the lower
  // windows. A big maple stands in front of the south half.
  [36463777, [851], {
    style: { ...etSiding('#eeede8', '#6f6e6a'), form: 'two-storey' },
    fit: { ...etBase(.7, '#8d8579', 'stone'), floor: 239.9, parts: [
      etPart('hip', [998.65, 850.55], 10.5, 9.6, .03, 239.38, 5.3, 6.5)] },
    add: [etShut(etSash(.245, .85, null, .8, 1.45), '#1d1e20'), etShut(etSash(.25, .8, null, 3.35, 1.3), '#1d1e20'),
      etDoor(.52, '#6e8595', 1.2), etShut(etSash(.75, .85, null, .8, 1.45), '#1d1e20'),
      etShut(etSash(.74, .8, null, 3.35, 1.3), '#1d1e20'),
      etPorch(.295, .72, 1.9, 'shed', 4, { railing: true, stepAt: .5, stepRails: true, roofRise: .35, postWidth: .14,
        colour: etWhite, postColour: etWhite, roofColour: '#5f5e5a', deckColour: '#9a958c', datum: 239.9, eave: 2.55 }),
      etDrain(.01)],
  }],
  // Blue-grey vinyl house behind a weathered board fence (850, 851): a
  // taller hipped east block with small sashes set high (one on the McVey
  // wall by its south corner, two on the north wall) and a lower hipped
  // west wing with two more north sashes; grey shingles, white trim. Its
  // entry is on the hidden south or west side.
  [144087482, [850, 851], {
    style: etHouse('#8c9dab', '#6e6c69'),
    fit: { ...etBase(.5, '#a3a097'), parts: [
      etPart('hip', [1006.36, 872.46], 9.36, 6.5, .024, 238.892, 3.4, 5.0),
      etPart('hip', [999.48, 872.46], 9.36, 7.25, .024, 238.892, 2.6, 3.8)] },
    add: [etSash(.275, .9, null, 1.2, 1.0), etDrain(.886),
      etSash(.125, .95, null, 1.0, .95, 'right'), etSash(.365, .8, null, 1.0, .95, 'right'),
      etSash(.57, .75, null, .8, .95, 'right'), etSash(.83, .9, null, .8, .95, 'right'),
      etFence([[1011.5, 865.3], [994.5, 865.3]], 1.8, '#8a7a64')],
  }],
]);

// From the 1038 position (McVey north of 12th, looking north-east).
etSurvey('McVey Street', [1021.67, 880.14], [
  // Greige vinyl ranch, brown shingle gable along McVey (scanned flat).
  // White-shuttered sash, the white nine-lite door under a bracketed gable
  // hood with a little railed wood stoop, a white-shuttered six-over-six,
  // meter, then a second white door (wreath, lantern) at the south end.
  // The south gable end has one tall shuttered sash.
  [352780581, [1038, 849], {
    style: etHouse('#bcae98', '#7b6656'),
    fit: { ...etBase(.35, '#a09c93'), floor: 238.2, parts: [
      etPart('gable', [1042.65, 865.45], 12.0, 11.3, 0, 237.896, 2.75, 4.4),
      etPart('hip', [1049.85, 862.35], 5.9, 3.1, 0, 237.896, 2.5, 3.3)] },
    add: [etShut(etSash(.257, .78, null, .95, 1.2), '#eeeee8'), { ...etDoor(.455, etWhite, .95), gableHood: true },
      etPorch(.13, .5, 1.4, 'none', 0, { railing: true, stepAt: .4, colour: '#a58866', deckColour: '#a0835f' }),
      etShut(etSash(.70, .8, null, .95, 1.2), '#eeeee8'), etDoor(.92, etWhite, .9), etLamp(.977),
      etShut(etSash(.105, .75, null, .8, 1.45, 'right'), '#eeeee8'), etDrain(.998), etDrain(.02, 'right')],
    planting: [etBush(.1, .9, .6, '#4f6d32', .6)],
  }],
]);

// From the 768 position (12th Street at McVey, looking north).
etSurvey('12th Street', [1059.87, 891.86], [
  // Periwinkle vinyl ranch under a pale ribbed-metal gable (scanned as a
  // low hip), gable ends east and west with white soffits and a small
  // rectangular vent. Front: storm door at the west end, a three-part
  // window, a sash, and a six-over-six sash by the south-east corner; the
  // east gable wall has a white storm door over concrete steps and a sash.
  [480736577, [768, 767, 1038], {
    style: etMetal('#97a2bd', '#b9bcbb', '#f1f1ec', .45),
    fit: { ...etBase(.3, '#a3a19a'), parts: [
      etPart('gable', [1046.2, 880.2], 12.05, 6.6, 1.54, 237.634, 2.65, 3.7),
      etPart('gable', [1043.5, 875.3], 7.2, 3.4, 1.54, 237.634, 2.5, 3.3)] },
    add: [etDoor(.205, etWhite, .3), etPicture(.364, 2.15, .9, 1.25), etSash(.549, .82, null, .95, 1.2),
      { ...etSash(.917, .8, null, .95, 1.2), panes: [2, 3] }, etDrain(.995),
      etDoor(.2, etWhite, .3, 'right'), etSash(.44, .72, null, .95, 1.2, 'right'),
      etVent(.335, 2.72, 'right', .45, .28, etWhite, 'rect')],
  }],
]);
// From the 214 position (1524 Burnam Road, looking east; 215 south, 217
// north). Burnam fronts face west, u from the north.
etSurvey('Burnam Road', [539.11, 592.3], [
  // White vinyl side-gable ranch, tan-grey shingles, south gable end to
  // the street corner with two sashes and a rectangular vent. Concrete
  // stoop and steps up to a white door at the north end (behind a maple),
  // then a red-brick bay with a charcoal-shuttered double window, then
  // two charcoal-shuttered sashes in the siding behind a big shrub. The
  // photographed front runs about 1 m past the outline at the south end,
  // so photo positions are scaled by .935.
  [11015, [214, 217], {
    style: etHouse('#eeede7', '#8b8174'),
    fit: { ...etBase(.5, '#b4b0a6'), floor: 241.25 },
    add: [etDoor(.345, '#f2f1ec', .5),
      etPorch(.14, .41, 1.3, 'none', 0, { stepAt: .16, deckColour: '#c3bfb6', colour: '#c3bfb6' }),
      etClad(.368, .608, 'brick', '#8d4a3b', 2.7),
      etShut(etSash(.492, 1.45, null, .9, 1.25), '#4b4d4e'),
      etShut(etSash(.713, .9, null, .9, 1.25), '#4b4d4e'), etShut(etSash(.89, .75, null, .9, 1.25), '#4b4d4e'),
      etDrain(.61), etDrain(.995),
      etSash(.3, .75, null, .95, 1.1, 'right'), etSash(.68, .75, null, .95, 1.1, 'right'),
      etVent(.5, 3.55, 'right', .5, .4, etWhite, 'rect')],
    planting: [etBush(.77, 2.6, 1.6, '#4a6a2e', 1.0)],
  }],
  // White vinyl ranch under a raspberry ribbed-metal roof, hipped at both
  // ends: a lower hipped two-car garage wing at the north end with a wide
  // white door, then the main block: white storm door (wreath, lantern),
  // a paired sash, two burgundy-shuttered sashes. A stained wood stoop
  // deck with steps at its north end, potted flowers and a bed along the
  // front. The photographed front is about 2 m shorter than the outline,
  // so positions are scaled to the photo's corners.
  [11016, [214], {
    style: etMetal('#eeede8', '#874257', etWhite, .45),
    fit: { ...etBase(.35, '#b3afa6'), parts: sections(1.5602, 241.14, [564.45, 587.78, 11.37, 18.74, 2.32, 3.81, 'gable', 'd']) },
    add: [etGarage(.184, 4.7, '#f0efea'), etLamp(.36), etDoor(.405, etWhite, .55),
      etSash(.512, 1.87, null, .9, 1.25),
      etShut(etSash(.692, .85, null, .9, 1.25), '#6b2c34'), etShut(etSash(.85, .8, null, .9, 1.25), '#6b2c34'),
      etPorch(.33, .57, 1.6, 'none', 0, { stepAt: .16, deckColour: '#7b4a36', colour: '#7b4a36' }), etDrain(.995)],
    planting: [etBed(.76, 5, .6, 6, '#d6453c')],
  }],
  // White aluminium-sided hip ranch, grey shingles, high painted base. A
  // single white garage door at the north end, then a raised stoop under
  // a white striped aluminium awning on black iron posts, black iron
  // railing and steps down to the south; white storm door, two banks of
  // three-light awning windows, then two plain sashes. Two sashes on the
  // north end wall; white hydrangeas at the north-west corner.
  [11017, [214, 215], {
    style: etHouse('#efeee9', '#8e8c87'),
    fit: { ...etBase(.85, '#d3d0c8'), floor: 241.55 },
    add: [etGarage(.115, 2.3, '#f2f1ec'), etDoor(.247, etWhite, .55),
      etPorch(.195, .36, 1.5, 'shed', 2, { roofRise: .25, postWidth: .07, colour: '#2b2b2b', postColour: '#2b2b2b',
        roofColour: '#efefea', railing: [0, .5], deckColour: '#c4c0b7' }),
      { ...etSash(.332, 1.0, null, .75, 1.4), panes: [1, 3] }, { ...etSash(.443, .8, null, .75, 1.4), panes: [1, 3] },
      etSash(.545, .7, null, .95, 1.2), etSash(.733, .6, null, 1.0, 1.1), etDrain(.01),
      etSash(.35, .6, null, 1.0, 1.0, 'left'), etSash(.88, .6, null, 1.0, 1.0, 'left')],
    planting: [etBush(.03, 1.8, 1.0, '#47693a')],
  }],
]);

// From the 387 position (1609 Hickory Drive, looking east). Hickory
// fronts here face west, u from the north.
etSurvey('Hickory Drive', [627.73, 450.98], [
  // Long dark red-brown brick ranch, brown-grey shingle hip. A pair of
  // small sashes at the north end, two navy-shuttered sashes, a shuttered
  // three-light picture window, a brick pier and a recessed entry with a
  // brown door, then a white garage door and a screened porch beyond.
  // Two small sashes on the north end wall. Clipped round yews and
  // conical arborvitae along the front.
  [475425996, [387], {
    style: { ...etBrick('#6c3f35', '#6f675f'), form: 'ranch', storeys: 1 },
    fit: { ...etBase(.3, '#6c3f35', 'brick'), floor: 239.25 },
    add: [etDrain(.01), etShut(etSash(.065, 1.05, null, .9, 1.2), '#3d4552'),
      etShut(etSash(.234, .95, null, .9, 1.2), '#3d4552'), etShut(etPicture(.458, 2.3, .8, 1.35), '#3d4552'),
      etDoor(.72, '#5b4636', .6), etGarage(.84, 2.4, '#ecebe6'),
      etSash(.4, .8, null, 1.0, 1.0, 'left'), etSash(.78, .8, null, 1.0, 1.0, 'left')],
    planting: [etBush(.04, 2.5, 1.5, '#3f5f2c'), etBush(.40, 2.2, 2.0, '#3f5f2c'), etBush(.625, 2.0, 2.1, '#3f5f2c'),
      etBed(.8, 3.0, .7, 4, '#e2a541')],
  }],
  // Red-brown brick ranch, dark grey shingle hip, white shutters. Three
  // shuttered sashes on the north block (the third behind the oak), a
  // stepped-back patio with chairs, then the projecting garage wing: a
  // shuttered sash, a shuttered pair, and two white garage doors with a
  // lantern on the pier between. Arborvitae along the wing.
  [118751073, [387], {
    style: { ...etBrick('#7a4133', '#5e5b58'), form: 'ranch', storeys: 1 },
    add: [etShut(etSash(.09, .95, null, .9, 1.2), '#f1f0eb'), etShut(etSash(.245, .95, null, .9, 1.2), '#f1f0eb'),
      etShut(etSash(.335, .8, null, .9, 1.2), '#f1f0eb'), etShut(etSash(.465, .9, null, .9, 1.2), '#f1f0eb'),
      etShut(etSash(.625, 1.9, null, .9, 1.2), '#f1f0eb'), etGarage(.77, 2.75, '#f1f0eb'), etLamp(.843),
      etGarage(.925, 2.6, '#f1f0eb')],
    planting: [etBush(.44, .8, 1.2, '#3d5a2b'), etBush(.53, .8, 1.0, '#3d5a2b'), etBush(.6, 1.2, .9, '#3d5a2b')],
  }],
]);

// From the 347 position (1603 Morningside Drive, looking east).
etSurvey('Morningside Drive', [846.61, 493.63], [
  // Tan board-sided hip ranch, grey shingles, brown-brick south end wall,
  // red-brick chimney with a weathervane behind the ridge. A three-light
  // window, a white paired sash, then two white garage doors at the south
  // end of the front; a white door in the brick wall. Flower bed in front.
  [360137416, [347, 350], {
    style: etHouse('#bba78a', '#8a8580'),
    fit: { ...etBase(.3, '#9a9488'), floor: 240.95 },
    add: [etPicture(.384, 2.4, .45, 1.65), etSash(.596, 1.9, null, .85, 1.4),
      etGarage(.75, 2.9, '#f1efe8'), etGarage(.885, 2.9, '#f1efe8'), etDrain(.96),
      { ...etClad(0, 1, 'brick', '#8f6b55', 2.9), face: 'right' }, etDoor(.28, etWhite, .5, 'right'),
      etStack([868.0, 459.5], 240.49, 5.8, .8, '#7f4f3e')],
    planting: [etBed(.4, 3, .6, 4, '#c94f6d')],
  }],
]);

// From the 738 position (220 15th Terrace, looking south; Jul 2023).
etSurvey('15th Terrace', [750.82, 609.15], [
  // Split-foyer: cream lap siding upstairs over a red-brick lower level,
  // brown shingle side gable. A brick centre bay holds the white storm
  // door at mid level over concrete steps, between two lanterns; a tall
  // burgundy-shuttered pair to the east, two burgundy-shuttered sashes to
  // the west over two white garage doors in the brick; a low window
  // behind shrubs below the pair.
  [407549252, [738, 737], {
    style: { ...etHouse('#e5d6ad', '#5a4b42'), form: 'raised-ranch', storeys: 2,
      wall2: { material: 'brick', colour: '#8c4537', where: 'lower' } },
    fit: { floor: 243.7, foundation: { height: 1.2, material: 'brick', colour: '#8c4537' } },
    add: [etShut(etSash(.221, 1.55, null, .6, 1.75), '#6e2b30'), { ...etLamp(.33), y: .95 }, etDoor(.44, '#efeee8', .45),
      etClad(.376, .49, 'brick', '#8c4537', 2.75, -2.2), { ...etLamp(.52), y: .95 },
      etShut(etSash(.58, .85, null, 1.2, 1.15), '#6e2b30'), etShut(etSash(.88, .85, null, 1.2, 1.15), '#6e2b30'),
      etSash(.22, 1.5, null, -1.0, .75), etOverhead(.671, 2.55, 1.9, 'front', '#efeee8'),
      etOverhead(.877, 2.55, 1.9, 'front', '#efeee8'), etDrain(.08), etDrain(.995)],
    planting: [etBush(.15, 2.5, .9, '#4d6a35')],
  }],
]);

// From the 988 position (2 Villa Street, looking south).
etSurvey('Villa Street', [760.29, 776.76], [
  // Blue-grey vinyl side-gable house, brown shingles, burgundy shutters.
  // A lower gabled one-car garage at the east end (white door, a small
  // sash in its east wall) with a brick chimney at the junction; a
  // recessed side entry, a shuttered sash, the white front door with a
  // lantern over two steps, and a shuttered pair at the west end, behind
  // clipped yews.
  [220908287, [988], {
    style: etHouse('#8e98a2', '#6c645c'),
    fit: { ...etBase(.3, '#a29e95'), floor: 246.8, parts: [
      etPart('gable', [745.55, 799.5], 8.6, 7.42, 1.605, 246.51, 2.75, 4.89),
      etPart('gable', [752.53, 799.73], 5.35, 7.42, 1.605, 246.51, 2.6, 4.1)] },
    add: [etGarage(.19, 2.5, '#efeee9'), etDoor(.40, '#3f3a35', .45),
      etShut(etSash(.61, .85, null, .85, 1.2), '#6b2f36'), etDoor(.81, etWhite, .55), etLamp(.855),
      etShut(etSash(.935, 1.5, null, .85, 1.2), '#6b2f36'), etSash(.75, .6, null, 1.0, .9, 'left'),
      etStack([749.6, 799.65], 246.51, 5.1, .7, '#8a4a3a')],
    planting: [etBush(.66, 4.0, 1.4, '#3f6128'), etBush(.93, 3.4, 1.3, '#3f6128')],
  }],
]);

// From the 954 position (235 Central Street, looking north).
etSurvey('Central Street', [764.82, 847.69], [
  // Small white vinyl side-gable cottage, tan-brown shingles, pale
  // green-grey south-west gable end. A sash by the corner, a burgundy-
  // shuttered sash, a white pair, the red door, all but the first under a
  // low shed porch roof on white posts that runs to the east corner. The
  // photographed front is about 2 m shorter than the outline, so its
  // positions are scaled to the photo's corners; the gable end is blank.
  [643434838, [954], {
    style: etHouse('#cdd3c3', '#9a8062'),
    fit: { blankFaces: ['left'] },
    add: [etClad(0, 1, 'siding', '#ecece6', 3.0), etSash(.047, .7, null, .9, 1.2), etDrain(.08),
      etShut(etSash(.29, 1.0, null, .9, 1.2), '#6b2a2f'),
      { ...etSash(.54, 1.3, null, .9, 1.2), panes: [2, 2] }, etDoor(.66, '#7a2f2a', .5),
      etPorch(.46, .99, 2.2, 'shed', 3, { roofRise: .3, colour: etWhite, postColour: etWhite, roofColour: '#9a8062' })],
    planting: [etBed(.6, 1.2, .5, 2, '#d9567a')],
  }],
]);

// Not fitted:
// 941440158 [849 852] front hidden by foliage; only the white south gable
//   (rectangular vent), silver metal roof and a cream shed addition show.
// 837400409 [765 766] behind heavy foliage at 26 m; only the sage west
//   gable end and a white north wing with a deck glimpsed.
// 2015129 [739 740] hidden by shrubs and trees (Jul 2023 imagery).
// 565001791 [738] split-level seen through a tree; its garage wall is the
//   outline's north side (outline front west, scanned flat) and the wing
//   and roof layout cannot be measured from the one occluded view.
// 48184675 [737 740] behind a tree; the photographed garage and porch fall
//   about 3 m from the outline's corners, so they cannot be placed.
// 787306155 [389 388] front mostly behind an oak and a large shrub; only
//   the garage door, a white patio wall and porch posts show.

// ==== A END

// ==== B central (10th, Jennifer, Kennedy Ave/Terrace, Maple, Comstock, Broadway, Polk, Trenton, Woodward) BEGIN
// Group B: homes the earlier passes left unfitted (north-central, kennedy,
// polk notes) where a 2026 or 2023 capture shows enough to fit. Roof parts
// are boxed inside the measured outline (a part that overhangs it is cut
// into separate roofs by the footprint), on the scanned datum where there is
// one. etBWhole keeps a part whole on an L-shaped outline (without it the
// footprint's rectangles cut it into separate roofs).
const etBWhole = part => ({ ...part, continuous: true });

// ------------------------------------------------------- Jennifer Lane
// Mobile-home court north of the lane; the homes stand end-on to it (front
// south, u from the west).
etSurvey('Jennifer Lane', [1244, 1167.05], [
  // New light grey vinyl single-wide (970): one tall white-cased sash with
  // blinds centred in the street end under a shallow gable with white rakes,
  // white ribbed metal skirting, gravel drive down the west side.
  [524371503, [970], {
    style: { ...etHouse('#b3b6b2', '#b9bbb8', '#f3f3ef'), form: 'mobile' },
    fit: { ...etBase(.85, '#ecece8', 'metal'),
      parts: [etPart('gable', [1243.87, 1147.78], 19.0, 4.7, 3.142, 233.94, 3.8, 4.5)] },
    add: [etSash(.5, .88, null, .68, 1.85)],
    driveway: etDrive([[1239.1, 1157.5], [1239.1, 1161.5], [1239.1, 1165.5]], 3.6, 'gravel'),
  }],
  // Beige ribbed-metal single-wide at the back of the court, seen end-on past
  // the parked cars (969): a narrow sash in the street end, one sash on the
  // east side, a pale low metal roof and pale skirting.
  [691076271, [969], {
    style: { ...etMetal('#c9b48f', '#c9c5b9', '#d8ccb2'), wall: 'metal', form: 'mobile' },
    fit: etBase(.45, '#dcdcd6', 'metal'),
    add: [etSash(.45, .7, null, .8, 1.35), etSash(.33, .85, null, .8, 1.4, 'right')],
  }],
]);

// --------------------------------------------- John F Kennedy Terrace
// From the 1018/1015 position at the bend (front south, u from the west).
etSurvey('John F Kennedy Terrace', [1049.95, 1168.66], [
  // Pale grey-white vinyl ranch under light grey shingles, a plain sash in
  // the west gable end. Front: a tall shuttered pair behind a big shrub, the
  // white door with an arched fan light and a lantern, a timber stoop with
  // rails stepping down to the east, two shuttered sashes, and a white
  // garage door at the east end; chain-link along the west yard.
  [898635389, [1018, 1015], {
    style: etHouse('#e6e8e5', '#a4a5a0'),
    fit: etBase(.35, '#a19e97'),
    add: [etShut({ ...etSash(.13, 1.75, null, .3, 1.95), panes: [2, 3] }, '#38322f'),
      etDoor(.285, etWhite, 1.25), etLamp(.232),
      etPorch(.25, .52, 1.5, 'none', 0, { railing: true, stepAt: .85, stepRails: true, colour: '#9a7d5e',
        deckColour: '#8f7458', elevation: .3 }),
      etShut(etSash(.395, 1.15, null, 1.0, 1.15), '#38322f'), etShut(etSash(.59, 1.15, null, 1.0, 1.15), '#38322f'),
      etGarage(.845, 3.9, '#f1f1ee'), etDrain(.005), etDrain(.69),
      etSash(.76, 1.2, null, 1.0, 1.05, 'left')],
    planting: [etBush(.03, 3.0, 1.8, '#4f6d32', 1.5)],
  }],
]);

// ------------------------------------------------------------ 10th Street
// South side of 10th, fronts north (u from the east), from the shared
// 2662/2663 camera; 2657 looks along the west walls. The houses read
// smaller in these photos than the camera's place on the map implies, so
// openings are placed by their share of each wall, not by ray.
etSurvey('10th Street', [866.46, 1116], [
  // Craftsman bungalow (2663): beige vinyl gable end to 10th under a green
  // standing-seam roof with green rakes and a round louvred vent; the gable
  // carries over a full-width porch on white posts set on red-brick piers,
  // a white rail on the west half, a narrow sash left of the middle pier and
  // a door behind a dark security door right of it. A big sumac stands at
  // the west corner.
  [350240775, [2663, 2670, 2657], {
    style: etMetal('#ddd5b9', '#5f7b5c', '#f1f0ea'),
    fit: { ...etBase(.6, '#8f8a80'), parts: [
      { ...etBWhole(etPart('gable', [874.94, 1136.64], 11.04, 7.96, -0.024, 244.057, 3.1, 5.1)), fasciaColour: '#4e6b4c' },
      { ...etBWhole(etPart('gable', [875.81, 1143.98], 3.67, 6.58, -0.024, 244.057, 3.0, 4.7)), fasciaColour: '#4e6b4c' }] },
    add: [etPorch(0, 1, 2.1, 'gable', 3, { postWidth: .2, colour: '#efefe9', postColour: '#efefe9',
        roofRise: 1.95, roofColour: '#5f7b5c', gableSiding: true, vent: .6, railing: [.5, .99], stepAt: .3,
        deckColour: '#9a958c', postBase: { colour: '#8d3f33', material: 'brick', width: .5, height: .85, toGrade: true } }),
      etSash(.44, .55, null, .55, 1.5), etDoor(.6, '#3b3a37', .9), etDrain(.995)],
    planting: [etBush(.82, 3.2, 3.0, '#4d6e2f', 1.6)],
  }],
  // White bungalow (2657, 2663): front gable with knee brackets and a louvred
  // vent over a full-width porch under a dark shingle shed roof, overgrown;
  // dark grey shingles. Down the west wall a grey block flue and a red-brick
  // chimney rise past the eave between three sashes.
  [374417623, [2657, 2663, 2670], {
    style: etHouse('#f0f0ec', '#555755'),
    fit: etBase(.5, '#8f8b84'),
    add: [etVent(.5, 5.0, 'front', .55, .5, etWhite, 'rect'),
      etPorch(0, 1, 2.2, 'shed', 3, { postWidth: .18, colour: etWhite, postColour: etWhite, roofColour: '#3f403e',
        roofRise: .45, deckColour: '#8d8a83', stepAt: .5 }),
      etDoor(.5, etWhite, .5), etSash(.22, .9, null, .9, 1.3),
      etSash(.08, .75, null, .95, 1.2, 'right'), etSash(.32, .75, null, .95, 1.2, 'right'), etSash(.78, .75, null, .95, 1.2, 'right'),
      { kind: 'chimney', at: 'right-end', u: .23, w: .55, d: .45, datum: 244.068, height: 6.4, colour: '#8d8a84', material: 'block' },
      { kind: 'chimney', at: 'right-end', u: .55, w: .85, d: .55, datum: 244.068, height: 6.3, colour: '#7b4535' }],
    planting: [etBush(.2, 2.6, 2.4, '#4f7030', 1.5), etBush(.85, 3.0, 2.8, '#4a6a2e', 1.5)],
  }],
]);

// North side of 10th, fronts south (u from the west), same camera.
etSurvey('10th Street', [866.46, 1116], [
  // Side-gabled cottage (2662, 2669): cream vinyl under pale grey shingles
  // with two satellite dishes, the roof running down over a porch on white
  // square posts with a rust-brown fascia across the west part; a dark door
  // and a sash in the porch, the east part enclosed and grown over with
  // vines. A weathered timber ramp with rails climbs to the porch. The west
  // end is behind a young tree.
  [362167201, [2662, 2669, 2668], {
    style: etHouse('#e9e6d9', '#a8a9a5'),
    fit: { ...etBase(.55, '#9c988f'), parts: [
      etBWhole(etPart('gable', [858.50, 1098.08], 8.66, 8.3, 1.563, 243.387, 2.9, 5.0)),
      etBWhole(etPart('gable', [859.36, 1090.32], 7.2, 6.83, 3.134, 243.387, 2.9, 4.6))] },
    add: [etPorch(.02, .62, 2.0, 'shed', 2, { postWidth: .2, colour: '#8c8172', postColour: etWhite, roofColour: '#7a4c34',
        roofRise: .3, deckColour: '#7d6f5e',
        ramp: { side: 'front', length: 3.6, width: 1.1, at: .9, deckColour: '#8c8172' } }),
      etDoor(.31, '#3a2f29', 1.2), etSash(.47, .8, null, .95, 1.2), etSash(.85, .8, null, .95, 1.25),
      etSash(.4, .8, null, .95, 1.2, 'right')],
    planting: [etBush(.05, 2.6, 4.2, '#557a36', 1.6), etBush(.92, 2.6, 2.8, '#4d6e30', 1.0)],
  }],
]);

// --------------------------------------------- John F Kennedy Avenue
// From the 302 position (July 2023, looking north) with 2643-2646 (2026).
etSurvey('John F Kennedy Avenue', [623.52, 1228.91], [
  // No. 325: pale yellow vinyl two-storey, its gable end to Kennedy: one
  // upper sash and a lower sash in a shallow bay under a pent roof; a small
  // porch at the south-west corner on a white post and brick pier with
  // white rails and steps; grey-brown shingles. A lower rear block steps in
  // on the east; two storeys of sashes and a window AC down the east wall.
  [614918965, [302, 2643, 2644], {
    style: { ...etSiding('#eadfb2', '#6f665d'), form: 'two-storey' },
    fit: { ...etBase(.4, '#9a958c'), parts: [
      etBWhole(etPart('gable', [614.58, 1209.07], 8.96, 5.77, 2.899, 240.7, 5.45, 7.9)),
      etBWhole(etPart('hip', [611.65, 1201.63], 6.89, 3.66, 2.899, 240.7, 3.3, 4.8))] },
    add: [etSash(.5, .8, null, 3.45, 1.3, 'right'), { ...etSash(.46, 1.5, null, .75, 1.5, 'right'), style: 'bay' },
      etPorch(.82, .995, 1.8, 'shed', 1, { postWidth: .22, colour: etWhite, postColour: etWhite, roofColour: '#6f665d',
        roofRise: .25, railing: true, stepAt: .5, stepRails: true, deckColour: '#9a958c', postAt: .1,
        postBase: { colour: '#8d4a3a', material: 'brick', width: .45, height: .9, toGrade: true } }),
      etDoor(.9, etWhite, .5),
      etSash(.12, .7, null, .9, 1.4, 'back'), etSash(.33, .7, null, 3.45, 1.2, 'back'), etSash(.48, .7, null, 3.45, 1.2, 'back'),
      etSash(.4, .7, null, .95, 1.3, 'back'), etDrain(.99, 'right')],
    planting: [{ ...etBush(.5, 2.4, 1.6, '#4c6a30', 1.0), face: 'right' }],
  }],
  // White painted-board cottage on a block base: a ribbed grey metal hip roof
  // with a wide front gable over the west part (a paired sash and two singles
  // in its wall), and a porch on the east under a black shingle roof on three
  // white columns with a rail; two sashes down the west wall. In 2026 a
  // timber ramp runs west along the front from the porch (2645, 2646).
  [911364552, [302, 2645, 2646], {
    style: etMetal('#ecedea', '#8e9293'),
    fit: { ...etBase(.45, '#9e9a91', 'block'), parts: [
      etBWhole(etPart('hip', [644.56, 1210.10], 14.6, 7.58, 1.598, 240.223, 3.0, 4.9)),
      etBWhole(etPart('hip', [646.65, 1205.10], 10.7, 2.5, 1.598, 240.223, 3.0, 3.9)),
      etBWhole(etPart('gable', [642.37, 1211.33], 5.0, 7.7, -3.114, 240.223, 3.0, 5.1))] },
    add: [etSash(.21, 1.45, null, 1.0, 1.25), etSash(.41, .75, null, 1.0, 1.25), etSash(.515, .75, null, 1.0, 1.25),
      etDoor(.7, etWhite, .5), etSash(.84, .8, null, 1.0, 1.25),
      etPorch(.62, .995, 2.0, 'shed', 3, { postWidth: .24, colour: etWhite, postColour: etWhite, roofColour: '#2f3032',
        roofRise: .35, railing: true, stepAt: .25, deckColour: '#9e9a91',
        ramp: { side: 'left', length: 6, width: 1.1, deckColour: '#8f7a60' } }),
      etSash(.66, .75, null, 1.0, 1.25, 'left'), etSash(.9, .75, null, 1.0, 1.25, 'left'), etDrain(.005)],
  }],
]);

// From the 2646 position (looking north up Maple): the long white ranch
// whose front faces Maple Street (east; u from the south).
etSurvey('John F Kennedy Avenue', [672.1, 1231.52], [
  // White vinyl hipped ranch on a tall concrete base, tan-brown shingles and
  // a brick chimney. Kennedy end (2646): a paired six-light sash between
  // brown shutters; four shuttered sashes down the back; a weathered board
  // fence across the side yard. Maple front (2648, July 2023): two shuttered
  // sashes, a timber deck with lattice and steps, a red door and a white
  // two-car door; two sashes on the north end.
  [121263908, [2646, 2648], {
    style: etHouse('#eceeec', '#a08670'),
    fit: etBase(.9, '#aaa79f'),
    add: [etShut({ ...etSash(.2, 1.3, null, 1.35, 1.0, 'left'), panes: [3, 2] }, '#45322a'),
      ...[.12, .35, .6, .85].map(u => etShut(etSash(u, .85, null, 1.3, 1.05, 'back'), '#45322a')),
      etShut(etSash(.12, .85, null, .95, 1.1), '#2b2826'), etShut(etSash(.31, .85, null, .95, 1.1), '#2b2826'),
      etDoor(.57, '#8c2f2a', .5),
      etPorch(.17, .47, 2.2, 'none', 0, { railing: true, stepAt: .75, stepRails: true, colour: '#8b6f52',
        deckColour: '#8b6f52', elevation: .8, skirt: 'lattice', skirtColour: '#8b6f52' }),
      etGarage(.83, 4.9, '#e9e9e5'),
      etShut(etSash(.19, 1.0, null, .95, 1.1, 'right'), '#2b2826'), etSash(.48, .8, null, .95, 1.1, 'right'),
      etStack([680.2, 1202.0], 241.064, 6.4, .7, '#8a4a3a'), etDrain(.01, 'left'), etDrain(.99, 'left'),
      etFence([[666.0, 1217.3], [676.2, 1216.5]], 1.8, '#8c806e')],
  }],
]);

// Kennedy Avenue east of Maple, from the 2642 position (July 2023, looking
// south-east). The outline's data front is east, but the porch faces north
// to the avenue ('right' face, u from the east end). The porch stands inside
// the measured outline, so the walls follow the roof parts, set back from the
// outline's north edge by the porch depth.
etSurvey('John F Kennedy Avenue', [643.63, 1229.38], [
  // White vinyl bungalow under a sage-green standing-seam roof on a dark
  // green painted base. The main gable faces west (a rect vent at its peak,
  // a tall sash, a paired sash and a narrow one), a lower hipped block runs
  // on to the south. On the avenue side a cross gable covers the porch:
  // white square posts on green brick piers, white rails and lattice
  // skirting, a sash and a door behind a storm door; a big shrub at the
  // north-west corner.
  [1050453903, [2642], {
    style: etMetal('#eeeee9', '#6f8a7c'),
    fit: { ...etBase(.65, '#41594a'), outlineWalls: false, parts: [
      etPart('gable', [659.24, 1248.09], 10.06, 6.72, 1.557, 240.35, 3.1, 5.6),
      etPart('hip', [659.34, 1255.16], 7.43, 10.06, -0.014, 240.35, 3.0, 5.0, 1.557)] },
    add: [etVent(.24, 4.4, 'back', .3, .55, etWhite, 'rect'),
      etSash(.08, .85, null, .8, 1.55, 'back'), { ...etSash(.3, 1.45, null, .8, 1.55, 'back'), panes: [2, 2] },
      etSash(.43, .65, null, .8, 1.3, 'back'), etSash(.57, .65, null, .8, 1.3, 'back'),
      etPorch(.18, .86, 2.4, 'gable', 3, { face: 'right', postWidth: .2, colour: '#f2f2ee', postColour: '#f2f2ee',
        roofRise: 2.0, roofColour: '#6f8a7c', gableSiding: true, railing: true, stepAt: .15,
        skirt: 'lattice', skirtColour: '#f2f2ee', deckColour: '#9a958c',
        postBase: { colour: '#3f6a4c', material: 'brick', width: .5, height: 1.0, toGrade: true } }),
      etSash(.535, .75, null, .8, 1.35, 'right'), etDoor(.72, '#e8e8e2', .4, 'right'), etSash(.93, .7, null, .85, 1.3, 'right'),
      etDrain(.99, 'back')],
    planting: [{ ...etBush(.86, 2.8, 2.0, '#4b6a30', 1.4), face: 'right' }],
  }],
]);

// ------------------------------------------------------------ Maple Street
// From the 2603 position (looking west-south-west up the drive).
etSurvey('Maple Street', [700.24, 1282.98], [
  // White vinyl ranch whose east gable end is its two-car garage: two white
  // panel doors under a dark shingle gable. Down the north side (2601) a
  // white storm door with a lantern and a double sash between black
  // shutters.
  [777885536, [2603, 2601], {
    style: etHouse('#eeeeea', '#5e5c57'),
    fit: etBase(.2, '#a3a099'),
    add: [etGarage(.27, 2.6, '#f2f2ee'), etGarage(.73, 2.6, '#f2f2ee'),
      etDoor(.19, '#efefea', .3, 'right'), etLamp(.255, 'right'),
      etShut({ ...etSash(.5, 1.5, null, .95, 1.15, 'right'), panes: [2, 2] }, '#33363a'), etDrain(.02, 'right')],
  }],
]);

// -------------------------------------------------------- Comstock Street
// From the 2704 position (looking south-west). Data front east (u from the
// south).
etSurvey('Comstock Street', [1007.31, 1265.86], [
  // Split-level: a two-storey south end with sage siding above a stone
  // lower floor (two small half-sunk windows in the stone, two sashes
  // above) under a low hip; the entry in a stone-clad recess at the join
  // (white storm door, lantern, concrete step); a tan one-storey wing under
  // brown shingles with a paired and a single sash, its north gable end
  // carrying a white glazed door and a sash. Brown gutters and downspouts.
  [414096345, [2704, 2710], {
    style: { ...etSiding('#bcc3c2', '#86684d'), form: 'split-level' },
    fit: { ...etBase(.3, '#a29d93'), outlineWalls: false, parts: [
      { ...etPart('hip', [990.20, 1284.12], 6.37, 8.44, -0.010, 242.508, 3.9, 4.8), fasciaColour: '#6b4e38' },
      { ...etPart('gable', [990.12, 1276.15], 9.57, 8.44, -0.010, 242.508, 2.75, 4.4), fasciaColour: '#6b4e38' }] },
    add: [etClad(.03, .41, 'stone', '#8d7865', .85), etClad(.41, .56, 'stone', '#8d7865', 2.4),
      etClad(.03, .41, 'siding', '#bcc3c2', 3.6, .85),
      etSash(.115, .62, null, 2.05, 1.1), etSash(.285, .62, null, 2.05, 1.1),
      etSash(.15, .6, null, .05, .6), etSash(.32, .6, null, .05, .6),
      etDoor(.485, '#f3f3ef', .35), etLamp(.53),
      { ...etSash(.655, 1.6, null, .85, 1.2), panes: [2, 2] }, etSash(.88, .95, null, .85, 1.2),
      etDoor(.12, '#f3f3ef', .35, 'right'), etSash(.5, .6, null, .95, 1.0, 'right'),
      etDrain(.59), etDrain(.99),
      boards('front', .56, 1, -.1, 2.7, '#cdc0a6'), boards('left', 0, 1, -.1, 1.85, '#e6e6e0'), boards('right', 0, 1, -.1, 2.7, '#cdc0a6')],
    planting: [etBush(.63, 1.4, .8, '#5d7d3c', .8), etBush(.74, 1.0, 1.0, '#4f6f2e', .6),
      { ...etBush(.05, 1.4, 1.9, '#3f5f2c', 1.6), face: 'right' }],
  }],
]);

// Not fitted:
// - 821104371 [2602] fence and oak hide the lower walls; the gable the photo
//   shows to the north contradicts the scanned east-west ridge.
// - 822557099 [2466, 2468, 2463] steep Victorian gable under vines; the
//   photos sit far from where the map's camera puts the house, so nothing
//   can be placed.
// - 569731066 [2627] 6 m away with the same camera offset; hip with gablets
//   and a lower rear wing the single scanned part cannot hold.
// - 517114029 [2677, 2678] L-shaped farmhouse (west gable, steep front
//   gable, low east wing, SW porch): needs a three-part massing the photos
//   only half show.
// - 342140856 [2622] July 2023 only, half behind shrubs; 432037148 [2628]
//   low outbuilding mostly behind a fence.
// - 249774141 [2571], 423268321 [2573], 186054660 [2587], 622702815 [2593]:
//   street trees cover most of the walls.
// - 893622560, 1007709076 [2651, 2359]: July 2023 crops, tree-hidden.
// - 151055554 [2688] strip crop, behind 699644423 in 1018; 793977723 [2673,
//   2681] tiny crop and a tree; 275611997 [2489] behind 841527944; 128806942
//   [891, 2699] behind 838184744; 494931799 [2712] behind mobile 4950715;
//   580910100 [2571] behind an RV and a tree; 1018580715 [2520] detached
//   garage with an arched carport, behind 1055776895 from the street.
// - Ghosts: 597015750 [2709, 2711] (trampoline yard) and 973534127 [2711]
//   (empty lot by the overpass) are not there.
// - Not demolished: 73896519, a derelict two-storey in July 2023 [2513], is a
//   white one-storey house with a lattice porch in June 2026 [2510] (2507 only
//   shows trees in front of it); it is drawn, fitted in dec21-north-photo-scenes.js.
// - Map mismatch: 133924603 [2648] is a white metal shop with three overhead
//   doors, drawn as a house.
// ==== B END

// ==== C east (Bridge, Chicago, Missouri, Montgomery, Orchard, Turner, Ashley, St Paul) BEGIN
// u on the front runs from the viewer's left; left walls from the back
// corner, right walls from the front corner (see the header).
const etCBlack = '#1d1e21';
const etCTrim = (face, y, w, colour, u0 = .02, u1 = .98) => ({ kind: 'wall-trim', face, from: [u0, y], to: [u1, y], w, colour });

// ------------------------------------------------------------ East Bridge
// From the 245 position (Bridge at Chicago, looking north).
etSurvey('East Bridge Street', [1385.83, 1437.77], [
  // White vinyl two-storey box, about 6 m to the top of a deep flat fascia
  // band, under a flat roof. A single white garage door at the west end, a
  // black-shuttered pair of sashes below and a black-shuttered three-part
  // window above; at the east end a narrow one-storey entry wing whose roof
  // falls away from the main wall, white storm door. Red roses either side
  // of the pair, a wide concrete drive banded in red brick (245).
  [805069073, [245], {
    style: { ...etSiding('#eeeeea', '#8c8c88', '#f4f4f0'), form: 'two-storey', roof: 'flat' },
    fit: { ...etBase(.15, '#a7a49c'), outlineWalls: false, parts: [
      etPart('flat', [1384.179, 1417.371], 8.425, 6.009, 1.651, 239.32, 6.1, 6.1),
      { ...etPart('shed', [1389.039, 1417.761], 1.326, 6.009, 1.651, 239.32, 2.8, 4.75, .08), continuous: true,
        eaves: [4.75, 2.8] }] },
    add: [etGarage(.276, 2.56, '#f2f2ee'), { ...etShut(etSash(.583, 1.7, null, .85, 1.25), etCBlack), panes: [2, 2] },
      { ...etShut(etPicture(.43, 3.1, 3.45, 1.33), etCBlack), panes: [3, 2] },
      etCTrim('front', 4.95, .1, '#c9c9c3', .02, .85), etDoor(.932, '#f4f4f0', .35)],
    planting: [etBush(.466, .6, .7, '#a8404f', .45), etBush(.65, .6, .7, '#a8404f', .45)],
    driveway: etDrive([[1384.84, 1421.2], [1384.84, 1427], [1384.84, 1433]], 8.5),
  }],
  // Corner house at Bridge and Chicago (243, 242): blue-grey lap siding
  // under brown-grey shingles. A steep gable faces Bridge Street over the
  // west part (tall lace-curtained sash below, a small attic sash, a
  // downspout by the meter); the roof sweeps low over the east part, whose
  // north end is an open porch under a white metal shed roof on black
  // posts. Three sashes down the west wall behind a tall board fence that
  // runs west from the north-west corner.
  [702618982, [243, 242], {
    style: { ...etHouse('#8e98a4', '#7a7068', '#efefea'), chimney: 'none' },
    fit: { ...etBase(.35, '#8a8680'), outlineWalls: false, parts: [
      etPart('gable', [1399.938, 1463.354], 18.757, 4.4, -3.037, 237.96, 3.7, 5.79),
      { ...etPart('shed', [1403.668, 1463.744], 18.757, 3.1, -3.037, 237.96, 2.35, 3.7), continuous: true,
        eaves: [3.7, 2.35] }] },
    add: [etPorch(.0, .42, 1.5, 'shed', 2, { face: 'right', roofColour: '#dfe1de', colour: '#efefea', postColour: '#2b2b2b',
        postWidth: .1, roofRise: .25, deckColour: '#8a8780' }),
      etDoor(.22, '#e9e6dc', .5, 'right'), etSash(.725, .9, null, .55, 1.95, 'right'),
      etGableWin(etSash(.725, .75, null, 3.35, .7, 'right')), etDrain(.9, 'right'),
      etSash(.155, .8, null, .9, 1.2, 'back'), etSash(.29, .8, null, 1.4, .6, 'back'), etSash(.425, .8, null, .9, 1.2, 'back'),
      etFence([[1398.4, 1455.0], [1381.0, 1455.0]], 1.85, '#8b7b67')],
  }],
]);

// ---------------------------------------------------------- Chicago Avenue
// From the 482/483 position (Chicago at Montgomery).
etSurvey('Chicago Avenue', [1424.44, 1592.72], [
  // Pale lavender-grey vinyl double-wide under a low light grey gable, on a
  // low grey block skirting. One plain sash in the east gable end, right of
  // centre; black-shuttered sashes along the Montgomery (north) side, a
  // downspout at its east corner (483, 482, 368).
  [651273181, [483, 482, 368], {
    style: { ...etHouse('#c7c6d0', '#8e908c', '#f2f2ee'), chimney: 'none' },
    fit: etBase(.35, '#8d8b85', 'block'),
    add: [...[.14, .4, .64].map(u => etShut(etSash(u, .8, null, .7, 1.15), etCBlack)), etSash(.92, .8, null, .7, 1.15),
      etDrain(.008), etSash(.72, .62, null, .6, 1.15, 'left')],
  }],
]);

// ---------------------------------------------------------- Missouri Avenue
// From the 729/732 position (Missouri south of Montgomery).
etSurvey('Missouri Avenue', [1316, 1663.18], [
  // Red-brick bungalow under green shingles with white vinyl in the south
  // gable and a pale flue at the ridge. Two sashes in the south gable wall,
  // a green-shuttered sash and a white door on the Missouri front; a white
  // three-rail fence along the south yard, drawn as the light wire fence
  // (732, 729).
  [167614366, [732, 729], {
    style: { wall: 'brick', wallColour: '#6e463c', roofColour: '#6a8678', trim: '#f0f0ec',
      wall2: { material: 'siding', colour: '#e6e6e0', where: 'gables' } },
    fit: etBase(.3, '#9a958c'),
    add: [etSash(.22, .8, null, .8, 1.3, 'right'), etSash(.74, .75, null, 1.0, 1.1, 'right'),
      etDoor(.16, '#f0f0ec', .5), etShut(etSash(.72, 1.1, null, .85, 1.2), '#3f5a46'), etDrain(.97),
      etStack([1338.25, 1633.23], 241.43, 5.95, .6, '#a59585'),
      etFence([[1329.5, 1639.3], [1345, 1639.3]], 1.05, '#f2f2ee', 'woven-wire')],
    planting: [etBush(.55, 1.2, .8, '#4f6a33', .7), etBush(.85, 1.0, .7, '#4f6a33', .6)],
  }],
  // White 1950s cottage, its low gable end to Missouri with red-painted
  // rake boards over grey shingles and a gable filled with grey panels
  // between white studs. The roof runs on over an open carport bay at the
  // north end; then white vertical boards with the house number and
  // mailbox, a white storm door and a screened porch front reaching the
  // south corner; a small sash in the south side near the front (729, 732).
  [158079810, [729, 732], {
    style: { ...etHouse('#f0f0eb', '#8d8f8c', '#f2f2ee'), chimney: 'none' },
    fit: { ...etBase(.15, '#a8a59d'), parts: [
      { ...etPart('gable', [1337.33, 1651.355], 15.008, 8.999, -1.491, 240.96, 2.58, 3.37), fasciaColour: '#a8473b' }] },
    add: [{ ...etGarage(.118, 1.8, '#3a3a3a', 'front', 6.0), h: 2.0, wallAt: [1330.126, 1647.328] },
      etDoor(.71, '#f2f2ee', .85), { ...etPicture(.885, 1.85, .15, 1.95), panes: [2, 1], frame: '#efefea' },
      etSash(.1, .5, null, 1.2, .6, 'right'),
      etGableWin({ ...etPicture(.5, 4.0, 2.48, .3), panes: [7, 1], frame: '#efefea' })],
  }],
]);

// --------------------------------------------------------- Montgomery Street
// From the 518/521 position (Montgomery west of Missouri).
etSurvey('Montgomery Street', [1216.78, 1592.67], [
  // White single-wide on metal skirting with a dark band at the roof edge;
  // two black-shuttered sashes along the Montgomery side of the main body
  // and a black-shuttered pair in its west end. East of that a railed porch
  // under a flat roof with the door behind, and a lower white addition at
  // the east end with two plain sashes (518).
  [820994131, [518], {
    style: { ...etSiding('#eeeeea', '#d2d6d8', '#f2f2ee'), form: 'mobile' },
    fit: etBase(.6, '#b9b7b0', 'metal'),
    add: [etPorch(.42, .66, 1.0, 'flat', 3, { colour: '#efefea', postColour: '#efefea', railing: true, deckColour: '#9a8a72',
        stepAt: .15, roofColour: '#d7d9d6' }),
      etDoor(.5, '#efefea', .5), etSash(.06, .7, null, .95, 1.0), etSash(.25, .7, null, .95, 1.0),
      etShut(etSash(.74, .7, null, .95, 1.0), etCBlack), etShut(etSash(.9, .7, null, .95, 1.0), etCBlack),
      etShut({ ...etSash(.25, 1.25, null, .95, .9, 'right'), panes: [2, 2] }, etCBlack),
      etCTrim('front', 2.35, .18, '#3b3632', .67, .98), etCTrim('right', 2.35, .18, '#3b3632', .02, .51)],
  }],
  // Cream-white vinyl house, its low grey-shingle gable end to the south
  // with a round vent under the peak and one sash near the middle; a small
  // hipped porch on white posts at the south end of the west side with the
  // door beside it (521, 27-35 m).
  [274137520, [521], {
    style: { ...etHouse('#ecebe4', '#6f716b', '#f2f2ee'), chimney: 'none' },
    fit: { ...etBase(.35, '#a19e96'), parts: [
      etPart('gable', [1227.7, 1560.3], 12.7, 10.3, .024, 240.83, 3, 4.9),
      etPart('flat', [1235, 1560], 4.9, 4.4, .024, 240.83, 2.9, 2.9)] },
    add: [etSash(.37, .8, null, .9, 1.15, 'right'), etVent(.37, 3.45, 'right', .35, .35),
      etPorch(.68, .97, 1.8, 'shed', 3, { colour: '#efefea', postColour: '#efefea', roofColour: '#6f716b', hipped: true }),
      etDoor(.9, '#f2f2ee', .4), etSash(.77, .8, null, .9, 1.1)],
  }],
]);

// ------------------------------------------------------------ Orchard Street
// From the 843/844 position.
etSurvey('Orchard Street', [1273.49, 1802.63], [
  // Pale blue-grey vinyl single-wide under a dark brown ribbed metal gable,
  // brown panel skirting. One wide sash in the east gable end; along the
  // south side a sash either side of a white door with a narrow light,
  // reached by unpainted timber steps with a rail (843, 844).
  [763988104, [843, 844], {
    style: { ...etMetal('#bcc6cf', '#56493f', '#f2f2ee'), form: 'mobile' },
    fit: etBase(.6, '#5a4a3c', 'metal'),
    add: [etSash(.43, 1.15, null, 1.0, 1.05),
      etSash(.68, .85, null, 1.15, .82, 'left'),
      { ...etDoor(.79, '#f2f2ee', 1.05, 'left'), glazedPanel: { sill: 1.05, head: .25, stile: .28, tint: .4 } },
      etSash(.935, .85, null, 1.15, .82, 'left'),
      etPorch(.755, .825, 1.1, 'none', 0, { face: 'left', deckColour: '#a8916f', colour: '#b49d7a', stepRails: true })],
  }],
]);

// Not fitted:
//   29675409 [244 245]: demolished; both views show open lawn (a mailbox only) where the map still has a
//     brick ranch, which the render keeps.
//   761080279 [699 700]: behind a tree clump and overgrowth; only scraps of wall show.
//   212952163 [285]: 38 m off behind parked vehicles and junk; a patched gable and lean-to only.
//   2467027576 [370]: behind 2269649895 (fitted) in 368/370.
//   472016888 [843]: behind 63270349 (fitted) and a fence.
//   556236692 [842]: behind the street tree's trunk and crown; only scraps of white siding.
//   469573846 [901 904 905]: cream vinyl over a brick base, behind a big tree and a gambrel shed in every view.
//   313343327 [820], 103418155 [623]: hidden by trees.
// ==== C END

// ==== D south-west (Gale, Herriman, Wise, Martin, Hill, Edgerton, 3rd, Vine, Slack, 2nd, Ryan) BEGIN
// From the 633/634 position on Gale Street (the house lies north-west).
etSurvey('Gale Street', [760.87, 1900.15], [
  // White vinyl house, dark charcoal shingles, its main gable end to the
  // east with three sashes and a small vent. On the Gale Street (south)
  // wall: a front-gabled wing at the east end with a paired sash over a
  // rose bed, then the entry (dark storm door, lantern, two-light sash)
  // behind a stained wood deck with rails and side steps; brick chimney.
  // (The photo places the house about 1.8 m nearer Gale Street than the
  // outline; features follow the photo's proportions.)
  [37042893, [633, 634], {
    style: etHouse('#eeeee8', '#4b4f51'),
    // The photographed walls stand about 2.35 m above grade under the
    // scanned 5.36 m ridge: a steep 37 degree roof (the scan's 3.56 m eave
    // is too high).
    fit: { ...etBase(.3, '#9d9a92'), parts: [etPart('gable', [740.858, 1887.62], 13.79, 7.42, -1.67, 231.74, 2.56, 5.36)] },
    add: [etEntryGable(.765, .98, 1.7), etSash(.875, 1.3, null, 1.0, 1.2),
      etSash(.63, 1.1, null, 1.05, 1.0), etDoor(.735, '#3b3a38', .85), etLamp(.69),
      etPorch(.47, .76, 2.4, 'none', 0, { railing: true, stepSide: 'left', colour: '#8a6a4c', deckColour: '#8a6a4c' }),
      etSash(.28, 1.05, null, .97, 1.3, 'right'), etSash(.527, .8, null, 1.3, 1.0, 'right'),
      etSash(.73, .75, null, .95, 1.33, 'right'), etVent(.53, 3.25, 'right', .3, .3, '#6d6d68', 'rect'),
      etDrain(.995), etDrain(.01, 'right'), etDrain(.99, 'right'),
      etStack([739.0, 1887.5], 231.74, 6.3, .6, '#9a4a3a'),
      { kind: 'garage-door', face: 'front', u: .13, w: 2.6, h: 2.05, sill: -.55, colour: '#e9e9e6' }],
    planting: [etBed(.875, 3.0, .8, 6, '#d24a6a')],
  }],
  // Behind it to the north-east: a long low white vinyl building whose
  // Gale Street wall is blank, under a light grey gable roof with its
  // gable to the east (scanned as a hip), and a lower east bay under a
  // flatter roof.
  [1047973980, [634], {
    style: etHouse('#efefea', '#8e908c'),
    fit: { ...etBase(.2, '#a19e96'), blankFaces: ['front', 'right'], parts: [
      etPart('gable', [751.97, 1874.28], 10.2, 6.75, 1.912, 232.28, 2.62, 3.76),
      etPart('gable', [757.98, 1876.41], 2.55, 6.75, 1.912, 232.28, 2.3, 2.75)] },
    add: [etDrain(.01), etDrain(.79)],
  }],
]);

// From the 297/296 position on Herriman Street (house to the west).
etSurvey('Herriman Street', [814.81, 1986.1], [
  // Blue-grey vinyl ranch, light grey shingles. The main gable runs out
  // over a full-width porch on the south end (the wall set back under it):
  // four brown posts, a stained wood deck with brown rails, railed steps
  // down toward the street left of centre, flags. Three small sashes high
  // on the Herriman (east) wall, meters and a downspout. (The small pent
  // roof over the door inside the porch is left out.)
  [300504838, [297, 296, 3101, 3103, 3106], {
    entryWalk:{path:[[800.78,1980.08],[800.36,1977.69],[800.36,1975.9]],widths:[1.11,1.11,1.08],material:'concrete'},
    planting:[{kind:'flower-bed',u:.25,w:3.12,out:2.77,depth:.6,clumps:6,bloom:'#a678b6'},
      {kind:'shrub',u:.39,w:.81,h:.94,colour:'#4d782b',out:2.78}],
    style: { ...etHouse('#8f9cab', '#8f918d'), porch: 'full', porchPosts: '#6e4c36' },
    fit: { ...etBase(.55, '#8f8c86'), outlineWalls: false, floor: 231.8 },
    add: [{ kind: 'porch', face: 'front', roof: 'main', u0: 0, u1: 1, depth: 2.2, columns: 4, surveyedSupports: true,
        railing: true, stepAt: .55, stepWidth: 1.5, stepRails: true, colour: '#6e4c36', postColour: '#6e4c36',
        deckColour: '#7a5a42', postWidth: .16, postFlags:[{at:.335,dark:true},{at:.665}],
        chairs:[{at:.135,out:1.02,angle:.2,colour:'#918573'}] },
      etDoor(.45, '#5a3a2e', .9), etSash(.78, .95, null, .9, 1.3),
      ...etLights('right', [.265, .4, .585], .66, 1.35, .85), etDrain(.01, 'right')],
  }],
]);

// From the 459/460 position on Wise Street (house to the north-west).
etSurvey('Wise Street', [637.87, 2062.38], [
  // Off-white vinyl ranch, tan-brown shingles, gable end to Wise Street with
  // one wide three-light window. Down the east wall: white storm door with
  // a lantern behind a low wood deck and picnic table, two small sashes.
  // (The photos show a narrower, deeper house than the 9.0 x 7.4 m outline.)
  [689388705, [459, 460], {
    style: etHouse('#e6e3d8', '#8e7a66'),
    fit: etBase(.3, '#a29f97'),
    add: [etPicture(.52, 1.9, .95, 1.2),
      etDoor(.21, etWhite, .55, 'right'), etLamp(.115, 'right'), ...etLights('right', [.42, .74], .7, 1.05, 1.0),
      etPorch(.03, .25, 2.0, 'none', 0, { face: 'right', railing: true, colour: '#7d6248', deckColour: '#7d6248' }),
      etDrain(.995), etDrain(.01, 'right'), etDrain(.99, 'right')],
  }],
]);

// From the 668 position on Hill Street (looking east at the house).
etSurvey('Hill Street', [587.48, 2071.32], [
  // No. 350: cream vinyl, tan-brown shingles. A steep front gable over the
  // north part of the Hill Street (west) front with one tall narrow sash;
  // the south part is a porch recessed under a low hipped roof, carried on
  // white tapered square posts over red-brick piers, a brick skirt below
  // the porch floor, a tall sash and a white half-glazed door behind it.
  // On the north side, toward the street, a raised wood deck under its own
  // sloping roof. The side elevations and fenced yard show in 3066 and 3072.
  [570801968, [668, 3066, 3072], {
    style: { ...etHouse('#e8e2c4', '#9a7f6a'), porch: 'full', porchPosts: '#f0eee6' },
    // Parts: the 4.4 m gable wing (its peak at the scanned 4.6 m ridge) and
    // the lower hip over the porch half.
    fit: { ...etBase(.7, '#a29e95'), outlineWalls: false, floor: 237.15, parts: [
      etPart('gable', [597.78, 2072.53], 4.39, 11.13, 3.096, 236.57, 3.0, 4.65, 4.667),
      etPart('hip', [598.04, 2078.2], 6.95, 11.13, 3.096, 236.57, 2.92, 4.05, 4.667)] },
    add: [etSash(.24, .56, null, 1.05, 1.22),
      { kind: 'porch', face: 'front', roof: 'main', u0: .5, u1: 1, depth: 2.0, columns: 2, surveyedSupports: true,
        postWidth: .26, postColour: '#f0eee6', colour: '#f0eee6', concreteColour: '#bdb8ac', stepAt: .5,
        postBase: { colour: '#8e4c3e', material: 'brick', width: .56, height: .95, toGrade: true } },
      etSash(.63, .66, null, .7, 1.45), etDoor(.76, '#f2f0ea', .95),
      etSash(.19, 1.02, null, .74, 1.23, 'left'), etDoor(.395, '#f6f1e7', .82, 'left'),
      etSash(.556, .92, null, .74, 1.23, 'left'), etSash(.85, .7, null, 1.13, .98, 'left'),
      etPorch(.071, .705, 2.07, 'shed', 3, { face: 'left', railing: true, colour: '#875137',
        postColour: '#875137', deckColour: '#865537', skirtColour: '#774331', roofRise: .37,
        eaveDrop: .25, stepAt: .51, stepRails: true, treadWidth: 1.21 }),
      ...etLights('right', [.214,.422], .92, .67, 1.32),
      etSash(.707, 1.56, null, .56, 1.46, 'right'), etSash(.877, .57, null, 1.13, .72, 'right'),
      etFence([[594.91,2082.09],[611.84,2081.66]], 1.72, '#865a43'),
      etDrain(.021), etDrain(.98)],
    entryWalk: etWalk([[598.84,2065.21],[598.82,2066.02],[598.8,2067.16]]),
    driveway: etDrive([[589.84,2084.37],[594.33,2084.25],[601.42,2083.92]], 3.27, 'gravel'),
  }],
]);

// From the 2110/2109 position on Slack Street (house to the east).
etSurvey('Slack Street', [527.26, 2209.7], [
  // No. 207: small hip-roofed cottage of weathered white vertical boards,
  // grey shingles and a metal flue. Sash, the white nine-lite door under a
  // rust-brown shed hood on two brown posts over a concrete stoop, then a
  // smaller sash; mailbox and house number by the door.
  [862354473, [2110, 2109], {
    style: { ...etSiding('#d9dbd5', '#767a74', '#e8e8e2'), wall: 'wood', form: 'ranch', storeys: 1 },
    fit: etBase(.3, '#a7a49c'),
    add: [etSash(.18, .82, null, 1.2, .95), etDoor(.48, '#eeeee8', .95), etSash(.84, .62, null, 1.3, .85),
      etPorch(.25, .65, 1.1, 'shed', 2, { roofRise: .2, postWidth: .12, colour: '#e8e8e2', postColour: '#6b4a35',
        roofColour: '#8a6a55', concreteColour: '#a8a49a' }),
      etDrain(.01), { kind: 'chimney', pos: [548.3, 2208.9], datum: 237.6, height: 4.35, w: .24, d: .24,
        material: 'metal', colour: '#a2a29e' }],
  }],
]);

// From the 2112 position on Slack Street (looking east-north-east).
etSurvey('Slack Street', [527.81, 2179.19], [
  // A double-wide manufactured home seen side-on: white vinyl, white metal
  // skirting, a low grey shingle gable running north-south. Along the west
  // wall from the north: a porch under a flat white metal roof on white
  // posts with a railed wood deck (a sash and a door behind it, steps at
  // its south end), a sash, a white door up wood steps, and a short high
  // window. The stepped scanned outline has no roof part, so one gabled
  // block is fitted to it.
  [6081779, [2112,3064], {
    style: { ...etHouse('#ecece8', '#6e716d'), form: 'mobile' },
    fit: { ...etBase(.75, '#e4e4e0', 'metal'), outlineWalls: false, parts: [
      { ...etPart('gable', [565.83, 2171.84], 7.6, 13.9, 1.6749, 236.9, 3.35, 4.05, 3.2457), continuous: true }] },
    // The reverse side is visible from Hill. Timber steps rise to
    // the white metal canopy across the gravel from the church lot.
    add: [etSash(.14,.91,'#303434',.82,1.17,'left'),etSash(.329,1.03,null,.83,1.16,'left'),
      etDoor(.57,'#c3c3bc',.82,'left'),etSash(.819,.93,'#3e403e',.81,1.16,'left'),
      etPorch(.432,.699,1.95,'shed',3,{face:'left',railing:[0,1],stepSide:'right',stepRails:true,
        postWidth:.081,deckColour:'#8c7b6a',colour:'#bfb6a9',roofColour:'#e6e3dc',roofRise:.32}),
      etSash(.11, .62, null, .9, .95, 'right'), etDoor(.37, '#e8e8e4', .9, 'right'),
      etPorch(.125, .49, 2.8, 'flat', 3, { face: 'right', railing: true, stepSide: 'right', colour: '#ecebe6',
        postColour: '#ecebe6', deckColour: '#8f8678', roofColour: '#eeeeea' }),
      etSash(.525, .72, null, 1.0, .75, 'right'), etDoor(.765, '#efefeb', 1.0, 'right'),
      etSash(.92, 1.1, null, 1.65, .35, 'right')],
  }],
]);

// From the 2138 position on Vine Street (looking north-north-east).
etSurvey('Vine Street', [435.94, 2213.42], [
  // Not a house: a long white lap-sided outbuilding under a low
  // brown-grey shingle gable, two small square windows and a small
  // white overhead door on its south wall.
  [517004320, [2138], {
    kind: 'garage', from: 'house',
    style: etSiding('#efefe9', '#6d665d'),
    fit: etBase(.12, '#a29f97'),
    add: [etSash(.245, .72, null, 1.0, 1.0, 'right'), etSash(.6, .64, null, 1.05, .9, 'right'),
      etOverhead(.84, 1.4, 1.8, 'right', '#efefe9'), etDrain(.995, 'right')],
  }],
  // Small white house under a steep brown shingled pyramid hip, two small
  // high windows on the south wall, a tall cedar board fence joining it
  // to the long outbuilding to the west.
  [661454033, [2138], {
    style: etHouse('#dcdcd6', '#86624f'),
    fit: etBase(.2, '#a29f97'),
    add: [etSash(.4, .65, null, 1.1, .95, 'right'), etSash(.6, .65, null, 1.1, .95, 'right'),
      etDrain(.01, 'right'), etDrain(.99, 'right'),
      etFence([[459.2, 2194.0], [465.3, 2193.75]], 1.85, '#a8734a')],
  }],
]);

// From the 662 position on Edgerton Street (July 2023, looking west).
etSurvey('Edgerton Street', [903.08, 2063.55], [
  // Single-wide mobile home end-on to Edgerton: low gable of tan ribbed
  // metal, a white end wall with one window and a mailbox, a blank beige
  // north side, skirting. (Scanned as a flat slab.)
  [298980887, [662], {
    style: { ...etMetal('#e2dccb', '#b5aa92'), form: 'mobile' },
    fit: { ...etBase(.5, '#e2e2dc', 'metal'), blankFaces: ['right'], parts: [
      etPart('gable', [884.538, 2085.47], 17.26, 3.0, -1.51, 229.88, 2.75, 3.2)] },
    add: [etSash(.57, .85, null, .95, .75)],
  }],
]);
// Not fitted:
//   871949907 [526] Martin Street: a dense thicket and trees stand on the
//     outline; no house is visible (it may be gone).
//   913094012 [670] Hill Street: hidden behind 451958111 and a tree.
//   983715809 [815] Ryan Street: demolished. The May 2026 photo shows an
//     empty lawn with an old concrete slab.
//   841739217 [2136, 2100] Vine Street / 2nd Street: demolished. An empty
//     lawn with a bush (the render shows a red-brick house).
//   600437424 [2115] 3rd Street: behind a tree and overgrowth.
//   487811925 [2116, 2121] 3rd Street: a two-storey painted-brick
//     storefront (grey side wall, arched upper windows with awnings, red
//     front); commercial, left for the commercial pass.
//   441080311 [2110, 728] Slack Street: Hess Heating & Cooling, a white
//     block building with overhead doors; commercial.
//   482820422 [727, 728] 2nd Street: behind a large tree; only a low dark
//     roof shows under the canopy.
// No new building missing from the outlines was seen in these views.
// ==== D END

// ==== E south (Henry, Madison, Herriford, Conn, Arthaud, Liberia, Brunswick, Violet) BEGIN
// Group E: the far south (Liberia, Brunswick, Arthaud, Herriford, Henry, Madison, Conn, Violet).
const etEBrown = '#6b4a3a';
const etEPair = (u, gap, w, y, h, face = 'front', frame) =>
  [-1, 1].map(s => ({ ...etSash(u + s * gap / 2, w, null, y, h, face), ...(frame ? { frame } : {}) }));
// A mulled pair of sashes in one casing.
const etEDouble = (u, w, y, h, face = 'front', frame) =>
  ({ ...etSash(u, w, null, y, h, face), panes: [2, 2], ...(frame ? { frame } : {}) });

// ------------------------------------------------------------ Liberia Street
// Liberia runs north-south at x 467; the houses on its east side front west.

// From the 587 position (122 Liberia, looking east). Long cream vinyl ranch
// under a dark brown-grey shingle gable running along the street. North end:
// brown-framed double window, then the white door with a fan light under a
// small sided entry gable; a second brown-framed double, then four plain
// white-trimmed sashes, the last two close together at the south end. The
// north gable end (1991) has one brown-framed double window.
etSurvey('Liberia Street', [468.43, 2611.94], [
  [178632838, [587, 1991, 1987], {
    style: etHouse('#e9e3c9', '#68635c'),
    fit: etBase(.25, '#a39f96'),
    add: [etEDouble(.096, 1.25, .95, 1.15, 'front', etEBrown), etEntryGable(.135, .245, .65),
      etDoor(.19, '#f2f2ee', 1.62), etLamp(.235), etEDouble(.38, 1.25, .95, 1.15, 'front', etEBrown),
      ...[.521, .668, .841, .933].map(u => etSash(u, .62, null, 1.0, 1.0)),
      etEDouble(.5, 1.3, .95, 1.15, 'left', etEBrown), etDrain(.005), etDrain(.995)],
  }],
]);

// From the 1985 position (looking south-east) and 1986 (north-east). Small
// pale grey vinyl cottage, its gable end to Liberia under weathered grey-green
// shingles with two box vents and a flue. West gable: a pair of sashes, a
// lantern, the white door and a single sash, a small vent at the apex. North
// wall: three sashes and a high bathroom window; south wall: three tall sashes.
etSurvey('Liberia Street', [467.39, 2700.79], [
  [851911339, [1985, 1986], {
    roofType: 'gable',
    style: etHouse('#c6cfd5', '#6f756b'),
    fit: etBase(.3, '#a8a59c'),
    add: [etEDouble(.24, 1.25, .95, 1.15), etLamp(.385), etDoor(.5, '#f1f1ee', 1.55), etSash(.745, .6, null, .95, 1.15),
      etVent(.5, 3.55, 'front', .34, .3, etWhite, 'rect'),
      ...[.184, .366, .506].map(u => etSash(u, .55, null, .95, 1.0, 'left')), etSash(.74, .8, null, 1.45, .55, 'left'),
      ...[.32, .56, .85].map(u => etSash(u, .55, null, .85, 1.2, 'right')),
      etDrain(.01), etDrain(.99)],
    planting: [etBush(.12, 1.0, .8, '#4d6b32', .6), { ...etBush(.4, 1.0, .7, '#4f6d33', .6), face: 'right' }],
  }],
]);

// From the 1979 position (looking south-west, 7 m), 1981 (west) and 1982
// (north-west, 29 m). An empty front-gabled bungalow facing Liberia: pale
// blue-grey clapboard, a worn brown-grey shingle roof with holes, an open
// attic window high in the gable (drawn as a dark vent on the porch gable).
// A porch is set in under the main roof across the whole gable end on four dark square posts, two of them on block piers,
// with a dark rail, white lattice under the deck and block steps; behind it a
// window, a dark door and a window. North wall: three tall dark-framed sashes
// (one boarded); south wall: a boarded window. The outline sits about 2 m east
// of where these photos put the walls; openings are placed between the
// photographed corners.
etSurvey('Liberia Street', [466.22, 2658.25], [
  [197117837, [1979, 1981, 1982], {
    style: { ...etHouse('#b1bac0', '#504b45', '#e9e7e0'), porch: 'full' },
    // The roof carries on over the porch as a gable of the same pitch on the posts.
    fit: { ...etBase(.55, '#8f8b82', 'block'), outlineWalls: false,
      parts: [etPart('gable', [452.72, 2668.16], 12.8, 9.02, -1.58, 230.57, 3.3, 5.6)] },
    add: [{ kind: 'porch', face: 'left', roof: 'gable', depth: 2.1, u0: 0, u1: 1, columns: 4, eave: 3.3, datum: 230.57,
        roofRise: 2.3, gableSiding: true, vent: .75, postWidth: .24, postColour: '#4d4a45', colour: '#4d4a45',
        deckColour: '#8a857c', railing: [.04, .96], railPattern: 'open', skirt: 'lattice', skirtColour: '#e4e2dc',
        stepAt: .42, concreteColour: '#9a968d', postBase: { colour: '#8f8b82', material: 'block', width: .5, height: .8 } },
      { ...etSash(.37, .8, null, .8, 1.55, 'left'), frame: '#4d4a45' }, { ...etDoor(.53, '#5a4636', 1.55, 'left'), w: .9 },
      { ...etSash(.74, .8, null, .8, 1.55, 'left'), frame: '#4d4a45' },
      ...[.17, .494, .837].map(u => ({ ...etSash(u, .75, null, .8, 1.6), frame: '#4d4a45' })),
      { ...etSash(.57, .8, null, .85, 1.45, 'back'), frame: '#7d5f44' }, { ...etClad(.539, .601, 'wood', '#8b6a4c', 2.32, .83), face: 'back' },
      etDrain(.995, 'back')],
    planting: [{ ...etBush(.25, 2.6, 2.4, '#4f7232', 1.4), face: 'left' }, { ...etBush(.9, 1.6, 1.8, '#557a36', .9), face: 'left' },
      etBush(.2, 1.4, 1.3, '#557a36', .8)],
  }],
]);

// ----------------------------------------------------------- Herriford Street

// From the 1914 position (looking south-west over the yard). An old single-wide
// mobile home end-on to Herriford: grimy white metal walls under a brown band
// and a pale flat roof. The east end has a wide two-light window; the north
// side a small window, a projecting picture window over an air conditioner and
// a small high window. Junk piles cover the south side (1912).
etSurvey('Herriford Street', [716.9, 2476.27], [
  [413032568, [1914, 1912], {
    style: { ...etMetal('#e4e1d6', '#d9d6cc', '#ecebe4'), wall: 'metal', form: 'mobile' },
    fit: etBase(.5, '#57564f', 'metal'),
    add: [{ ...etSash(.55, 2.2, null, .85, 1.0), panes: [2, 1] },
      etSash(.253, .55, null, 1.4, .35, 'right'), { ...etPicture(.47, 2.0, .75, 1.15, 'right'), panes: [3, 1] },
      etSash(.819, .4, null, 1.55, .45, 'right'),
      ...['front', 'right'].map(face => ({ kind: 'wall-trim', face, from: [.002, 2.2], to: [.998, 2.2], w: .25,
        colour: '#7a5a40' }))],
  }],
]);

// ---------------------------------------------------------- Brunswick Street
// Brunswick runs north-south at x 810; these houses stand on its west side.

// From the 1899 position (looking south-west) and 1893 (north-west). Small
// tan-brown aluminium-sided cottage under a red-brown shingle gable whose
// ridge runs north-south, a brick flue on the ridge and rectangular vents in
// both gables. A lean-to with a white metal roof runs down the east side: a
// wide window in each end and a small one in its east wall. South gable: a
// four-light window and a tall sash; north gable: two sashes (one with an air
// conditioner).
etSurvey('Brunswick Street', [810.35, 2655.15], [
  [912537589, [1899, 1893], {
    style: etHouse('#9a7c60', '#a87d5e'),
    fit: { ...etBase(.55, '#9d988e'), outlineWalls: false, parts: [
      etPart('gable', [792.81, 2667.33], 7.42, 5.6, -.15, 233.12, 2.95, 4.3),
      { ...etPart('shed', [797.01, 2666.69], 7.42, 2.9, -.15, 233.12, 2.45, 2.85), continuous: true, eaves: [2.85, 2.45],
        roofColour: '#e6e6e1' }] },
    add: [{ ...etSash(.1, .6, null, 1.1, .7), panes: [2, 2] }, etSash(.47, .65, null, .8, 1.4),
      etVent(.31, 3.35, 'front', .32, .4, etWhite, 'rect'), etSash(.82, 1.9, null, 1.25, .6),
      etSash(.12, .5, null, 1.1, .7, 'right'),
      etSash(.17, 1.6, null, 1.2, .75, 'back'), etSash(.52, .55, null, .85, 1.25, 'back'), etSash(.76, .5, null, .85, 1.25, 'back'),
      etVent(.65, 3.35, 'back', .32, .4, etWhite, 'rect'),
      etStack([792.81, 2667.0], 233.12, 4.95, .5, '#8a4a3a'), etDrain(.995)],
    planting: [{ ...etBush(.4, 3.0, 2.2, '#56732f', 1.2), face: 'right' }, etBush(.85, 1.2, 1.0, '#5a7a35', .7)],
  }],
]);

// From the 1892 position (looking south-west) and 1895 (north-west). A white
// steel post-frame house: a two-storey block under a sage-green metal gable
// running east-west, with a one-storey wing of the same width and pitch on its
// Brunswick (east) end. Dark green wainscot, fascias and corner trims, a brick
// flue with a black cap on the block's ridge. The wing's gable end has white
// French doors, a wide window and a sash; its south wall two sashes. The long
// north wall carries two sashes on the wing, two small round lights at the
// junction, three high sashes and two upper windows on the block.
etSurvey('Brunswick Street', [810.45, 2685.2], [
  [624606969, [1892, 1895], {
    style: { ...etMetal('#efefeb', '#929e81', '#2f5040', .9), wall: 'metal' },
    fit: { ...etBase(.08, '#3d5e45', 'metal'), outlineWalls: false, parts: [
      etPart('gable', [786.56, 2700.63], 10.6, 9.54, -1.602, 232.76, 5.5, 7.1),
      etPart('gable', [794.78, 2700.37], 5.84, 9.54, -1.602, 232.76, 3.1, 4.6)] },
    amend: f => (f.kind === 'window' ? { frame: '#f4f4f0' } : null),
    add: [...['front', 'left', 'back'].map(face => ({ ...etClad(.002, .998, 'metal', '#3d5e45', 1.15), face })),
      { kind: 'door', u: .335, face: 'left', colour: '#f2f2ee', w: 1.5, h: 2.05, double: true, glazedPanel: { sill: .3, tint: .3 } },
      etPicture(.58, 1.6, 1.15, 1.2, 'left'), etSash(.86, .6, null, 1.25, 1.0, 'left'),
      etSash(.074, .65, null, 1.25, 1.1), etSash(.245, .65, null, 1.25, 1.1),
      etSash(.372, .36, null, 2.25, .36), etSash(.456, .36, null, 3.25, .36),
      ...[.558, .706, .899].map(u => etSash(u, .6, null, 1.25, 1.1)), ...[.72, .9].map(u => etSash(u, .6, null, 4.3, .9)),
      etSash(.55, .6, null, 1.25, 1.0, 'back'), etSash(.72, .65, null, 1.25, 1.05, 'back'), etSash(.905, .65, null, 1.25, 1.05, 'back'),
      { kind: 'wall-trim', face: 'front', from: [.356, -.05], to: [.356, 3.05], w: .14, colour: '#2f5040' },
      { kind: 'wall-trim', face: 'back', from: [.644, -.05], to: [.644, 3.05], w: .14, colour: '#2f5040' },
      etStack([790.5, 2700.5], 232.76, 7.75, .6, '#6b5747'), etDrain(.34), etDrain(.98, 'back')],
    planting: [{ ...etBush(.5, 1.0, .5, '#5e7a3a', .5), face: 'left' }],
  }],
]);

// ------------------------------------------------------------ Arthaud Street

// From the 1902 position (Brunswick, looking north-west) and 1908 (Arthaud,
// south-west). A light grey ribbed-steel building under a grey metal gable
// running east-west: a white overhead door and two sashes in the south wall,
// one sash over a window air conditioner in the north wall. Its east end is a
// timber carport under a white metal lean-to roof, open to the east with
// firewood stacked along its sides, behind a board-railed deck.
etSurvey('Arthaud Street', [810.26, 2595.07], [
  [114384493, [1902, 1908], {
    style: { ...etMetal('#bdbcb3', '#a9aaa5', '#ecebe6', .9), wall: 'metal' },
    fit: { ...etBase(.1, '#9a978f'), outlineWalls: false, parts: [
      etPart('gable', [784.7, 2570.7], 14.32, 10.1, -1.58, 234.87, 3.05, 4.35),
      { ...etPart('shed', [794.27, 2571.91], 7.42, 4.8, 0, 234.87, 2.45, 2.85), continuous: true, eaves: [2.85, 2.45],
        roofColour: '#ecebe6' }] },
    add: [{ ...etOverhead(.368, 6.9, 2.15, 'front', '#5a4634'), openDepth: 4.6, wallAt: [796.68, 2571.9] },
      { ...etClad(.002, .248, 'wood', '#6b4e36', 2.4), face: 'right' }, { ...etClad(.752, .998, 'wood', '#6b4e36', 2.4), face: 'left' },
      etOverhead(.315, 2.3, 2.3, 'left', '#f1f1ee'), etSash(.451, .75, null, 1.0, 1.1, 'left'),
      etSash(.578, .75, null, 1.0, 1.1, 'left'), etSash(.56, .75, null, 1.0, 1.1, 'right'),
            etPorch(.7, .995, 2.4, 'none', 0, { face: 'left', railing: true, colour: '#9a7a58', deckColour: '#8a6c4e', stepAt: .2 })],
  }],
]);


// From the 1901 position (looking east, 17 m), 1900 (north-east) and 1903
// (south-east). A weathered cream board-sided cottage, its front gable to
// Brunswick under brown shingles with a louvred vent and a brick flue on the
// ridge. A low hipped porch across the front on plain timber posts, a timber
// deck and rail, open steps with a rail at the south end; behind it a white
// sash, a dark door with a lited storm door and a white sash. Three sashes
// down the south wall, then a cream front-gabled garage set back with its
// door open. The outline is an L turned about 29 degrees off the street and
// sits a few metres south of the house the photos show, so the renderer's
// square-cut roofs and the low pitch it allows an unsurveyed roof are kept.
etSurvey('Brunswick Street', [810.4, 2625.18], [
  [267392905, [1901, 1900, 1903], {
    style: { ...etHouse('#ddd6c1', '#6f5e4e'), roof: 'gable', ridge: 'toward-street' },
    fit: etBase(.35, '#9d998f'),
    add: [etPorch(0, .37, 2.1, 'shed', 4, { colour: '#8f7458', postWidth: .14, railing: true, deckColour: '#86735d',
        stepAt: .78, stepRails: true, roofColour: '#6f5e4e' }),
      { ...etDoor(.2, '#5c4636', 1.05), lites: true }, etSash(.07, .75, null, .9, 1.3), etSash(.31, .9, null, .9, 1.25),
      etVent(.185, 3.3, 'front', .3, .3, '#ece8dc', 'rect'),
      { ...etOverhead(.78, 2.8, 2.2), colour: '#2e2b28' },
      ...[.17, .33].map(u => etSash(u, .7, null, 1.0, 1.15, 'right')), etSash(.44, .55, null, 1.1, 1.0, 'right'),
      etStack([829.4, 2616.5], 234.33, 4.95, .5, '#8c7a6a'), etDrain(.36)],
    planting: [{ ...etBush(.6, 2.2, 1.4, '#58772f', .9), face: 'right' }],
  }],
]);

// Not fitted:
//   Demolished (the lot is empty in its photos):
//   1024106295 [1929 1932] lawn behind a chain-link fence.
//   805256559 [442] vacant lot with an old slab.
//   964934965 [1948 1945 1909] bare dirt lot.
//   370762294 [1940 1943 1947], 769966697 [1940 1943] open lawn.
//   272394301, 151046063 [1883 1884 1879] open lawn.
//   44078449 [1880 1878] open lawn.
//   Hidden:
//   984558772 [1927 1928 1930] behind a big cedar and bushes.
//   665806503 [1910 1913] behind trees and a parked truck.
//   745927202 [1949 1946 1911] only a roof shows over a tall hedge.
//   1040018100 [695] behind the white shed 401903065 (which has no doors on
//     that side, though it renders with a double garage door).
//   676141198 [514] behind a tree trunk.
//   12480509 [1896 1868 1870 1872] a white cross-gabled house mostly behind a
//     pine and shrubs, and only at the frame edge behind a pole at 29 m.
//   131754957 [1944 516] a pale grey-sage ranch with a front-gabled wing, a
//     screened porch and a flat carport, seen at 29 m behind a tree and a
//     pickup; the 8-point outline does not carry that massing.
//   Not houses (for the commercial and industrial passes):
//   573014743 [1923] red-brick industrial building with a stepped parapet.
//   554564783 [403] white block storage building.
//   823001290 [401] tan steel pole shed.
//   1026501641 [1950 1953] grey steel tow and auto shop.
//   177905283 [1956 1957 1958 1952 1954 696] green steel workshop with signs.
//   910007212 [693 696] white steel pole barn.
//   823003973 [657] white steel building (white walls and roof; it renders
//     with blue-grey trim).

// ==== E END

export const eastTownIds = [...etHomes.keys()];

// `kind`/`from` re-kind a building the map types wrongly (a garage mapped as
// a house); `roofType` re-types every scanned roof part (eaves, ridges and
// datum kept) where the photos show a gable the scan reads as a hip, or the
// reverse.
export function eastTownPhotoFit(b) {
  const spec = etHomes.get(b?.id);
  if (!spec || b.fit?.streetReference || b.style?.source === 'seen') return b;
  if (spec.kind ? b.kind !== spec.from : b.kind !== 'house') return b;
  const { roofType, kind, from, ...survey } = spec;
  // The scanned angle is a LiDAR compass heading: say so, or houses.js may
  // turn a re-typed part 90 degrees to suit the outline.
  const parts = roofType && b.roofParts?.length && !survey.fit?.parts
    ? b.roofParts.map(p => ({ ...p, type: roofType, heading: 'compass' })) : null;
  const revised = etApplyStreetFit(b, parts ? { ...survey, fit: { ...survey.fit, parts } } : survey);
  if (revised === b) return b;
  return kind ? { ...revised, kind } : revised;
}

export const eastTownPass = {
  name: 'East-town homes (Herriford, McVey, 10th, Kennedy, Comstock, 15th Terrace, Maple)',
  fit: eastTownPhotoFit,
};
