// Round four: midwest buildings (Directory Street to Locust Street, with the west half of downtown) matched to the street photos, one by one.
import { photoPass, siding, steelRoof, base, lights, grid, overhead, man, vent, gableLight, wainscot, box, frame, at, sash, door, drain, porch } from './photo-kit.js';
import { finishMidwestSites } from './dec21b-midwest-sites.js';
import { sections } from './photo-kit.js';
import { brick, boards, glass, triple } from './photo-kit.js';

const seen = (wallColour, roofColour, trim, more) => ({ wall: 'siding', wallColour, roofColour, trim,
  garage: { type: 'none' }, porch: 'none', shutters: null, chimney: 'none', frontGable: false, dormers: { count: 0 }, ...more });
const shedGarage = (wallColour, roofColour, trim, door, more) => seen(wallColour, roofColour, trim, { garage: { type: 'attached', doors: 1, colour: door }, ...more });
const metal = { roofMaterial: 'metal' };

// Frames for the angled or re-fronted houses: section(u0, u1, v0, v1, eave, ridge, type, along).
const bungalow = frame(30.71, 2015.01, 1.7426, 235.88), bungalowAt = at(30.71, 2015.01, 1.7426);
const thirdGable = frame(-115.9, 2133.05, -3.105, 231.203);
const secondHip = frame(30.11, 2227.04, 1.574, 234.96);
const clay = frame(-30.5, 1864.3, -.0136, 240.233), clayAt = at(-30.5, 1864.3, -.0136);
const cherrySteel = frame(26.5, 2373.8, 1.6022, 233.475);

// Rows drawn in metres (27 December): plan() is a house's own frame, u to the viewer's right facing its front, v toward the street.
// drawn() takes the box of its walls [u0, u1, v0, v1], every opening's u in metres from the left end of that box as one faces the wall.
const LEFT = 'left', RIGHT = 'right', BACK = 'back';
const plan = (cx, cz, F, datum) => Object.assign((...a) => ({ ...frame(cx, cz, F, datum)(...a), heading: 'compass', continuous: true }), { F, datum, at: at(cx, cz, F) });
const slope = (part, back, front) => ({ ...part, type: 'shed', eave: Math.min(back, front), ridge: Math.max(back, front), eaves: [back, front] });
const drawn = (house, [u0, u1, v0, v1], street, camera, views, style, fit, add, { extra, corners, planting, ...rest } = {}) => {
  const across = f => ({ ...f, ...Object.fromEntries(['u', 'u0', 'u1'].filter(k => Number.isFinite(f[k]))
    .map(k => [k, +Math.max(0, Math.min(1, f[k] / (f.face === LEFT || f.face === RIGHT ? v1 - v0 : u1 - u0))).toFixed(4)])) });
  return {
  street, camera, views, style, fit: { outlineWalls: false, ...fit },
  add: add.map(across), ...(planting ? { planting: planting.map(across) } : {}),
  outline: (corners ?? [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]).map(([u, v]) => house.at(u, v)),
  extra: { front: house.F, height: Math.max(...fit.parts.map(p => p.eave)), ridge: Math.max(...fit.parts.map(p => p.ridge)), ...extra }, ...rest };
};
const twoLight = (u, w, y, h, face) => grid(sash(u, w, null, y, h, face), [2, 1]);
const shuttered = (u, w, colour, y, h, face) => sash(u, w, colour, y, h, face);
const leaf = (u, w, h, colour, face = 'front') => ({ ...man(u, face, colour, w), h });
const chimney = (house, u, v, height, colour, w = .8, d = .7, options) => ({ kind: 'chimney', pos: house.at(u, v), datum: house.datum, height, w, d, material: 'brick', colour, capColour: '#8f8b84', ...options });
const vines = (us, w, h, face) => us.map(u => ({ kind: 'shrub', u, w, h, face, out: .3, colour: '#48692f' }));
const tudor = plan(21.9, 1861.3, 0, 240.3);
const annSilver = plan(29.6, 1994.9, 1.563, 236.5);
const annTaupe = plan(68.9, 2004.9, 4.705, 235.55);
const walnutAwning = plan(-22.8, 1993.6, 4.708, 236.35);
const washingtonGarage = plan(101, 2062.6, 1.556, 235.35);
const hoganBlue = plan(-248.9, 1949.7, 0, 237.3);
const mansurBlue = plan(-191.6, 2084.8, 1.557, 232.1);
const thirdWhitewash = plan(-101.4, 2176.2, 0, 230.55);
const secondGreenRoof = plan(27.1, 2266.3, 0, 235.55);
const directoryBarn = plan(-379.9, 2020.3, 1.571, 236.33);
const thirdCream = plan(-225.8, 2179.6, -.034, 229.9);
const thirdSteel = plan(-238.05, 2180, -.034, 229.85);
const thirdSlate = plan(-200, 2178.9, -.034, 229.95);
const secondParapet = plan(300.5, 2259.6, 0, 237.4);
const lincare = plan(191.1, 2292.7, -1.6, 237.75);
const thirdBrickHip = plan(-307.3, 2179.1, 0, 230);
const walnutGarage = plan(-11.8, 2295.5, 4.71, 235.85);
const firstCarport = plan(-82.8, 2318, 0, 234.9);
const cherryVines = plan(90.9, 2388.3, 4.722, 233.6);
const hickoryMobile = plan(-184.2, 2394.8, 1.544, 231.85);
const thirdPorchHip = plan(-232.2, 2134.3, 3.108, 230.5);
const directoryTan = plan(-381.98, 1987.45, 1.608, 237.1);
const monroeBlock = plan(-151.4, 1952.8, .02, 237.3);

const homes = [
  // White lap house on the Ann Street corner: a tall gabled block at the west, a lower front-gabled wing with a paired window and a
  // peeling bay sash, and between them a shed-roofed porch with a wood rail over white lattice; a low wing at the back corner (1323, 1326, 1328).
  [385069961, { street: 'Ann Street', camera: [53.27, 2038.27], views: [1323, 1326, 1328], storeys: 1,
    style: siding('#e4e5e2', '#7a7671', '#eeeeea'),
    fit: { ...base(.5, '#dcdad2', 'block'), outlineWalls: false, parts: [
      box([64.2, 2051.6], [76.4, 2057.5], 234.415, 3.9, 6.3, 'gable', 'ew'),
      box([71, 2047], [76.4, 2051.6], 234.415, 3.0, 5.0, 'gable', 'ns'),
      box([76.4, 2049.5], [83.1, 2057.7], 234.415, 2.6, 3.6, 'gable', 'ew')] },
    add: [grid(sash(.47, 1.5, null, .8, 1.35), [2, 1]), sash(.605, .85, null, .75, 1.5), vent(.47, 3.7, 'front', .3, .4),
      door(.705, '#e9e8e2', .45), sash(.66, .7, null, .85, 1.35),
      sash(.7, .85, null, .85, 1.5, 'right'), gableLight(.7, .85, 3.7, 1.35, 'right'),
      man(.1, 'front'), sash(.27, .7, null, 1.1, .85),
      porch(.642, .85, 3.9, 'shed', 3, { roofRise: .35, roofColour: '#8c8a84', postColour: '#5d4a3a', postWidth: .12, railing: true, colour: '#8a7259', balusterColour: '#8a7259', deckColour: '#8d8474', skirt: 'lattice', skirtColour: '#eeeeea', stepAt: .84 })] }],
  // White bungalow with a long grey roof sweeping down over a full porch on square columns, a gabled dormer with a band of three lights,
  // dark shutters, white rails and concrete steps (1321).
  [642687020, { street: 'Ann Street', camera: [53.27, 2038.27], views: [1321], storeys: 1,
    style: { ...siding('#e8e6dd', '#7f8183', '#eeeeea'), porch: 'full' },
    fit: { ...base(.75, '#dad7cd', 'block'), outlineWalls: false, parts: [bungalow(-3.37, 3.37, -6, 6, 2.75, 7.0, 'gable', 'u')] },
    add: [{ kind: 'porch', face: 'front', roof: 'main', u0: 0, u1: 1, depth: 2.4, columns: 4, surveyedSupports: true, postWidth: .24, colour: '#eeeeea',
        eave: 2.75, datum: 235.88, beamHeight: .22, postColour: '#eeeeea', deckColour: '#9a968c', railing: true, balusterColour: '#eeeeea', stepAt: .7, stepRails: true, stepRailColour: '#eeeeea' },
      sash(.22, .8, '#3f3a37', .75, 1.35), door(.5, '#e9e8e2', .45), sash(.77, .8, '#3f3a37', .75, 1.35),
      { kind: 'dormer', face: 'front', pos: bungalowAt(0, 2.6), style: 'gable', w: 2.7, wallHeight: 1.1, windowPanes: [3, 1] },
      gableLight(.5, .8, 3.7, 1.2, 'left'), ...lights('left', [.3, .62], .85, .85, 1.35), ...lights('right', [.35, .7], .85, .85, 1.35)] }],
  // White lap house, its end gable to Third Street: porch across the whole front under the main roof, red-brown brick piers,
  // a white balustrade and centre-right steps (1184). The map faced it west; the photo shows its front to the south.
  [885130797, { street: 'Third Street', camera: [-124.58, 2159.31], views: [1184], storeys: 1, extra: { front: -3.105 },
    style: { ...siding('#ebeae4', '#7b746c', '#eeeeea'), porch: 'full' },
    fit: { ...base(.8, '#8b4a3b', 'brick'), outlineWalls: false, parts: [thirdGable(-4.2, 4.2, -8.9, 8.9, 3.2, 6.3, 'gable', 'v')] },
    add: [{ kind: 'porch', face: 'front', roof: 'main', u0: 0, u1: 1, depth: 2.5, columns: 4, surveyedSupports: true, postWidth: .4, colour: '#eeeeea',
        eave: 3.2, datum: 231.203, beamHeight: .25, postColour: '#8b4a3b', deckColour: '#918b81', railing: true, balusterColour: '#eeeeea', stepAt: .62,
        postBase: { colour: '#8b4a3b', material: 'brick', width: .5, height: 1.0, toGrade: true } },
      sash(.2, .95, null, .85, 1.35), door(.55, '#6a5a4c', .4), sash(.75, .85, null, .85, 1.35),
      ...lights('left', [.25, .5, .75], .85, .9, 1.3), ...lights('right', [.25, .5, .75], .85, .9, 1.3)] }],
  // White board cottage, gable end to Third Street with a louvred vent, a paired window and a dark door (1183).
  [574434648, { street: 'Third Street', camera: [-124.58, 2159.31], views: [1183], storeys: 1, extra: { front: 3.129 },
    style: { ...siding('#e2e1d9', '#5f5d5b', '#eeeeea'), wall: 'wood' },
    fit: { ...base(.35, '#a5a299'), wallEaves: 'nearest', parts: [box([-136.2, 2138.2], [-131.6, 2145.2], 231.143, 2.5, 4.5, 'gable', 'ns'),
      box([-138, 2129.7], [-131.8, 2138.2], 231.143, 2.5, 4.3, 'gable', 'ns')] },
    add: [grid(sash(.42, 1.35, null, .8, 1.15), [2, 1]), door(.63, '#3c3a38', .4), sash(.86, .85, null, .8, 1.15), vent(.64, 3.2, 'front', .35, .5),
      ...lights('right', [.25, .55, .8], .8, .85, 1.15)] }],
  // Two-storey cream foursquare on Clay Street under a red-orange hip roof with hipped dormers, dark red shutters, and a deep white porch
  // on a lattice skirt with its steps at the east end (1139, 1142, 1147, 1151). The map faced it west and read the roof flat.
  [930456218, { street: 'Clay Street', camera: [-43.94, 1838.7], views: [1142, 1139, 1147, 1151], storeys: 2, extra: { front: -.0136, height: 6.8, ridge: 9.7 },
    style: { ...siding('#dcd2b8', '#a85c40', '#eeeeea'), form: 'two-storey' },
    fit: { ...base(.9, '#a9a69d', 'block'), wallEaves: 'nearest', parts: [clay(-4.6, 4.6, -8, 8, 6.8, 9.7, 'hip', 'v')] },
    add: [porch(.01, .99, 2.4, 'shed', 5, { roofRise: .75, postWidth: .15, colour: '#eeeeea', roofColour: '#8d5644', railing: true, balusterColour: '#eeeeea',
        deckColour: '#8f8b83', skirt: 'lattice', skirtColour: '#eeeeea', stepAt: .16, stepRails: true, stepRailColour: '#eeeeea' }),
      door(.26, '#6d2f2c', .5), sash(.6, 1.0, null, .7, 1.5), sash(.84, .9, null, .7, 1.5),
      ...lights('front', [.18, .5, .82], .9, 3.75, 1.4, '#7a322f'),
      { kind: 'dormer', face: 'front', pos: clayAt(0, 4.6), style: 'hip', w: 2.3, wallHeight: .95, windowPanes: [2, 1] },
      ...lights('right', [.2, .5, .72], .9, .7, 1.5), ...lights('right', [.2, .5, .72], .9, 3.75, 1.4, '#7a322f'),
      ...lights('left', [.3, .7], .9, .7, 1.5), ...lights('left', [.3, .7], .9, 3.75, 1.4, '#7a322f'),
      ...lights('back', [.3, .7], .9, 3.75, 1.4, '#7a322f')] }],
  // White lap house with a silver steel roof: a broad gable end to Second Street with odd-sized windows and an attic light, and a lower
  // wing at the right with a glazed entry up a few steps (1199, 1194).
  [212538497, { street: 'Second Street', camera: [-264.7, 2252.47], views: [1199, 1194], storeys: 1, extra: { front: 3.166 },
    style: steelRoof(siding('#e9e8e2', '#b7bbba', '#eeeeea')),
    fit: { ...base(.55, '#85827c', 'block'), outlineWalls: false, parts: [box([-251.65, 2209.9], [-245.3, 2219.6], 228.71, 3.4, 6.3, 'gable', 'ns'),
      box([-245.3, 2209.9], [-241.15, 2216.6], 228.71, 2.8, 4.3, 'gable', 'ew')] },
    add: [sash(.17, .85, null, .7, 1.45), sash(.4, .5, null, 1.55, .85), gableLight(.33, .65, 3.5, .85),
      door(.68, '#e9e8e2', .25), grid(sash(.62, 1.5, null, .85, 1.25, 'right'), [2, 1]), sash(.85, .85, null, .85, 1.25, 'right'),
      ...lights('left', [.3, .7], .8, .85, 1.3)] }],
  // Cream storey-and-a-half on tall walls under steep brown cross gables with dark rakes, tall white windows, an iron-railed porch in
  // front of the door and a low wing at the back (1185, 1182, 1188).
  [265391526, { street: 'Third Street', camera: [-144.96, 2159.39], views: [1185, 1182, 1188], storeys: 1,
    style: { ...siding('#d9d1b5', '#7a5848', '#5b4437'), form: 'one-and-half' },
    fit: { ...base(.4, '#7d776d'), outlineWalls: false, parts: [box([-173.2, 2172.5], [-166.2, 2180], 230.343, 4.7, 8.3, 'gable', 'ew'),
      box([-180.5, 2172.8], [-173.2, 2179.5], 230.343, 4.7, 8.0, 'gable', 'ns'), box([-173.6, 2180], [-166, 2187.6], 230.343, 2.8, 4.6, 'gable', 'ns')] },
    add: [...lights('left', [.59, .83], .85, .6, 1.9), gableLight(.71, .85, 3.75, 1.2, 'left'), sash(.12, .8, null, .6, 1.9), door(.27, '#40352e', .5),
      sash(.42, .85, null, .7, 1.7), ...lights('front', [.63, .86], .85, .6, 1.9), gableLight(.745, .8, 3.75, 1.2),
      porch(.2, .5, 1.8, 'shed', 2, { roofRise: .4, postWidth: .1, colour: '#eeeeea', roofColour: '#7a5848', railing: true, balusterColour: '#26272a', deckColour: '#9a968c', stepAt: .3 })] }],
  // Not a house: a double garage in dark red-brown boards, two white overhead doors in the wide low gable toward Walnut Street (1173, 1179, 1172).
  [939315002, { street: 'Walnut Street', camera: [-43.52, 2121.38], views: [1173, 1179, 1172], from: 'house', kind: 'garage', storeys: 1, extra: { front: 1.546 },
    style: { ...siding('#5d352c', '#806655', '#eeeeea'), wall: 'wood' },
    fit: base(.1, '#a09c93'),
    add: [overhead(.27, 3.1, 2.15, 'front', '#eeeeea'), overhead(.73, 3.1, 2.15, 'front', '#eeeeea')] }],
  // Not a house: a white garage under a dark grey hip roof, one wide white overhead door to the Cherry Street drive (1314, 1316).
  [277459375, { street: 'Cherry Street', camera: [48.89, 2125.65], views: [1314, 1316], from: 'house', kind: 'garage', storeys: 1,
    style: siding('#e8e8e2', '#5f646b', '#eeeeea'),
    fit: base(.1, '#b3aea2'),
    add: [overhead(.52, 5.2, 2.2, 'front', '#eeeeea'), drain(.995)] }],
  // Beige ribbed garage, one wide white overhead door in the gable toward Cherry Street (1316, 1314, 1320).
  [730363201, { street: 'Cherry Street', camera: [47.99, 2095.26], views: [1316, 1314, 1320], storeys: 1,
    style: { ...siding('#c2b9a3', '#6d6e6d', '#dedacd'), wall: 'metal' },
    fit: base(.1, '#b3aea2'),
    add: [overhead(.5, 4.7, 2.2, 'front', '#eeeeea')] }],
  // White lap house under a grey-brown hip roof, a small front gable with an attic light above a full porch toward Cherry Street;
  // three odd-sized windows down the north side (1292, 1294, 1311).
  [433460797, { street: 'Second Street', camera: [49.3, 2244.6], views: [1294, 1292, 1311], storeys: 1, extra: { front: 1.574 },
    style: siding('#e4e5e2', '#7a736c', '#eeeeea'),
    fit: { ...base(.5, '#8e8b85', 'block'), outlineWalls: false, parts: [secondHip(-4.22, 4.22, -8.2, 5.7, 3.2, 6.3, 'hip', 'v'),
      secondHip(-2.3, 2.3, 2.5, 5.7, 3.2, 5.4, 'gable', 'v')] },
    add: [porch(.03, .97, 2.4, 'shed', 4, { roofRise: .4, postWidth: .2, roofColour: '#7a736c', railing: true, colour: '#eeeeea', balusterColour: '#e4e5e2', deckColour: '#8f8b83', stepAt: .5 }),
      sash(.2, .95, null, .8, 1.4), door(.5, '#e9e8e2', .45), sash(.8, .95, null, .8, 1.4), gableLight(.5, .75, 3.35, .75),
      sash(.32, 1.0, null, .8, 1.5, 'right'), sash(.6, .65, null, 1.35, .85, 'right'), sash(.8, .75, null, .95, 1.25, 'right'),
      sash(.45, .85, null, .9, 1.3, 'left'), sash(.72, .85, null, .9, 1.3, 'left')] }],
  // White lap cottage under red-brown shingles: gabled blocks to First Street and to Walnut Street with a porch tucked in the corner
  // between them, a long side wing and an open lean-to carport at its west end (1236, 1234, 1266).
  [722192093, { street: 'First Street', camera: [-44.06, 2343.54], views: [1236, 1234, 1266], storeys: 1,
    style: siding('#e3e2dc', '#6a5d55', '#eeeeea'),
    fit: { ...base(.35, '#a3a097'), outlineWalls: false, parts: [
      box([-63.1, 2353.8], [-58, 2363.8], 234.689, 2.9, 4.5, 'gable', 'ns'),
      box([-58, 2360.3], [-55.75, 2363.8], 234.689, 2.9, 4.2, 'gable', 'ew', { continuous: true }),
      box([-71.5, 2354.1], [-63.1, 2360.9], 234.689, 2.75, 4.3, 'gable', 'ew')] },
    add: [grid(sash(.25, 1.5, null, .75, 1.5), [2, 1]), vent(.25, 3.2, 'front', .35, .4), sash(.5, .85, null, .85, 1.3), sash(.7, .95, null, .85, 1.35),
      grid(sash(.17, 1.3, null, .8, 1.45, 'left'), [2, 1]), door(.45, '#e9e8e2', .45, 'left'), sash(.72, .85, null, .8, 1.4, 'left'),
      porch(.36, .985, 2.1, 'shed', 2, { face: 'left', roofRise: .4, postWidth: .13, colour: '#e3e2dc', roofColour: '#6a5d55', deckColour: '#a5a197' }),
      porch(.06, .69, 3.2, 'shed', 2, { face: 'right', roofRise: .15, postWidth: .1, colour: '#a59d8d', roofColour: '#6a5d55', deckColour: '#b3aea2' })] }],
  // White lap house with a silver steel roof edged in dark blue, slate window frames, dark green skirting, a steep gable end to the
  // north, a lower back wing and a dark latticed deck out front (1248).
  [35145713, { street: 'Cherry Street', camera: [52.14, 2360.38], views: [1248], storeys: 1,
    style: steelRoof(siding('#e6e8e8', '#b7c2ca', '#3b4f70')),
    fit: { ...base(.35, '#4d5b49'), outlineWalls: false, parts: [cherrySteel(-4.5, 4.5, .1, 7.1, 3.0, 5.9, 'gable', 'u'),
      cherrySteel(-3.6, -.4, 3.8, 7.1, 3.0, 4.6, 'gable', 'v'), cherrySteel(-4.5, 4.5, -7.1, .1, 2.6, 4.0, 'gable', 'v')] },
    add: [...[[.22, 1.7, .55, 1.6], [.79, .95, .55, 1.6]].map(([u, w, y, h]) => ({ ...sash(u, w, null, y, h), frame: '#434b56' })),
      ...[[.1, .7, .85, 1.3], [.25, .6, .95, 1.1], [.41, .7, .7, 1.5], [.72, .55, 1.0, 1.0], [.9, .55, 1.0, 1.0]].map(([u, w, y, h]) => ({ ...sash(u, w, null, y, h, 'right'), frame: '#434b56' })),
      { ...gableLight(.25, .5, 3.8, .85, 'right'), frame: '#434b56' }, door(.52, '#434b56', .4),
      wainscot('right', .01, .99, .5, '#4d5b49', 'siding'),
      porch(.02, .6, 2.6, 'none', 0, { railing: true, colour: '#4a3035', balusterColour: '#4a3035', deckColour: '#5b4344', skirt: 'lattice', skirtColour: '#4a3035', stepAt: .3 })] }],
  // Yellow-beige outbuilding behind the big yellow house, its brown gable to Locust Street with a dark louvre and two wide windows (1353, 1350).
  [155038563, { street: 'Locust Street', camera: [247.2, 2307.04], views: [1353, 1350], storeys: 1,
    style: siding('#c8b88c', '#8d6c55', '#e6e2d4'),
    fit: base(.25, '#b9b3a4'),
    add: [grid(sash(.27, 1.8, null, .8, 1.25), [2, 1]), grid(sash(.76, 1.8, null, .85, 1.15), [2, 1]), vent(.5, 3.2, 'front', .4, .6, '#56636d')] }],
  // Not a house: a tan garage at the back of the lane, white overhead door in its west gable (1278, 1276).
  [223136250, { street: 'Second Street', camera: [-100.87, 2246.15], views: [1278, 1276], from: 'house', kind: 'garage', storeys: 1, extra: { front: -1.525 },
    style: siding('#b9b0a0', '#77716b', '#e6e2d8'),
    fit: { ...base(.1, '#a09c93'), parts: [{ c: [-79.92, 2279.91], w: 9, d: 7.5, angle: 1.616, datum: 233.95, eave: 2.4, ridge: 3.8, type: 'gable', ridgeDir: 1.616 }] },
    add: [overhead(.45, 3.4, 2.05, 'front', '#eeeeea'), man(.86, 'front')] }],
  // Not a house: a cream ribbed-steel garage under a tan steel roof, its overhead door at the south end of the east wall and a dark
  // stovepipe up the same side (1309, 1312).
  [835555357, { street: 'Second Street', camera: [16.5, 2245.24], views: [1309, 1312], from: 'house', kind: 'garage', storeys: 1, extra: { front: 1.533 }, roofType: 'gable',
    style: steelRoof({ ...siding('#d9cfb2', '#a48f7b', '#d3c9ad'), wall: 'metal' }),
    fit: base(.1, '#a09c93'),
    add: [overhead(.24, 3.4, 2.6, 'front', '#c9bf9f'), { ...drain(.8), colour: '#4a4643' }] }],
  // Not a house: a two-storey stuccoed shop on Clay Street, white steel gable roof, dark-framed shop window and door in the street end (2166).
  [201420207, { street: 'Clay Street', camera: [339.48, 1836.2], views: [2166], from: 'house', kind: 'commercial', storeys: 2,
    style: steelRoof({ wall: 'stucco', wallColour: '#b5aea2', roofColour: '#d3d6d7', trim: '#eceae4', form: 'commercial' }),
    fit: base(.12, '#a09c93'),
    add: [{ kind: 'window', u: .44, w: 3.9, y: .65, h: 1.75, face: 'front', style: 'picture-group', frame: '#3a3c40' }, { ...door(.87, '#33353a', .3), w: .95 },
      sash(.72, .85, null, 3.9, 1.1), sash(.55, .85, null, 3.8, .85, 'left'), drain(.8, 'left')] }],
  // Not a house: a long white ribbed-steel hall with a low gabled entrance at its Locust Street end, a hipped canopy on white posts
  // round it, a brick panel beside the door and a lower link at the east (1348). The gable board is too small to read.
  [497341217, { street: 'Second Street', camera: [252.26, 2246.2], views: [1348], from: 'house', kind: 'commercial', storeys: 1,
    style: { wall: 'metal', wallColour: '#e9e8e1', roofColour: '#d9d6cc', trim: '#eeeeea', form: 'commercial' },
    fit: { ...base(.15, '#a09c93'), wallEaves: 'nearest', parts: [
      box([260.5, 2217.1], [279.15, 2227.4], 238.616, 4.6, 4.6, 'flat', 'ew'),
      box([266, 2194.7], [289.2, 2217.1], 238.616, 4.6, 4.6, 'flat', 'ew'),
      box([283.3, 2208.4], [291.35, 2225.5], 238.616, 3.2, 3.2, 'flat', 'ns'),
      box([257.4, 2204.6], [266, 2217.1], 238.616, 3.0, 5.1, 'gable', 'ew'),
      box([257.4, 2194.7], [266, 2204.6], 238.616, 3.0, 3.0, 'flat', 'ns')] },
    add: [porch(.31, .69, 1.9, 'shed', 5, { roofRise: .7, colour: '#eeeeea', roofColour: '#8d8174', deckColour: '#a8a49a', postWidth: .13 }),
      { ...door(.5, '#3b4a42', .25), w: 1.8 }, { ...sash(.41, 1.2, null, .7, 1.5), frame: '#2f4038' }, { ...sash(.6, 1.2, null, .7, 1.5), frame: '#2f4038' },
      wainscot('right', .012, .055, 2.3, '#8a4a38'), man(.6, 'right')] }],
  // ---- Rows that were light until the round of 27 December, nearest the square first
  // Long taupe-grey house behind the Ann Street corner: one plain gable of tan-brown shingles, white rakes, two small vents high in the
  // east gable, a paired window in the south wall (1329). The west front stands behind trees and follows the walls seen.
  [203303672, drawn(annTaupe, [-4.35, 4.35, -9.4, 8.2], 'Ann Street', [93.54, 2037.03], [1329, 1322, 1333], siding('#a0968a', '#94816b', '#eeeeea'),
    { ...base(.3), parts: [annTaupe(-4.35, 4.35, -9.4, 8.2, 3.35, 5.3, 'gable', 'v')] },
    [vent(4.05, 3.75, BACK, .22, .3), vent(4.7, 3.75, BACK, .22, .3), man(2.4, BACK), drain(17.45, RIGHT),
      twoLight(15, 1.0, 1.2, 1.4, RIGHT), twoLight(9.4, 1.0, 1.2, 1.4, RIGHT), sash(4, .9, null, 1.2, 1.4, RIGHT), ...[4, 9, 14].map(u => sash(u, .9, null, 1.2, 1.4, LEFT)),
      door(4.1, '#e9e8e2', .45), sash(1.8, .95, null, .95, 1.35), sash(6.8, .95, null, .95, 1.35)])],
  // White lap house under charcoal shingles: a gabled wing to Walnut Street with a paired window, the cross gable behind it with a pale
  // chimney, and a striped metal awning over the brick stoop and its iron rail (1161, 5868, 1156, 1165).
  [876487715, drawn(walnutAwning, [-7.2, 7.1, -6.7, 6.6], 'Walnut Street', [-43.51, 1976.02], [1161, 5868, 1156, 1165], siding('#eceae3', '#5f6366', '#eeeeea'),
    { ...base(.35, '#a5a299'), parts: [walnutAwning(-7.2, 7.1, -6.7, 3.6, 2.9, 6.5, 'gable', 'u'), walnutAwning(-7.2, -.9, 3.6, 6.6, 2.9, 5.45, 'gable', 'v')] },
    [twoLight(1.75, 1.35, .95, 1.5), vent(3.15, 3.55, 'front', .35, .45), sash(4.6, .85, null, .95, 1.5), door(8.2, '#e9e8e2', .45), sash(10.4, 1.0, null, .85, 1.45), sash(12.9, .85, null, .85, 1.45),
      sash(10.9, .85, null, .95, 1.5, LEFT), sash(6.4, .85, null, .95, 1.5, LEFT), sash(2.4, .85, null, .95, 1.5, LEFT), ...[3.5, 9.5].map(u => sash(u, .85, null, .95, 1.4, RIGHT)), sash(4, .85, null, .95, 1.4, BACK), sash(10, .85, null, .95, 1.4, BACK),
      porch(6.5, 11.8, 2.5, 'shed', 3, { roofRise: .35, postWidth: .07, colour: '#eeeeea', roofColour: '#dfe5dd', railing: true, balusterColour: '#3a3c3d', deckColour: '#8b5a48', stepAt: .7 }),
      chimney(walnutAwning, .4, -1.5, 7.4, '#b9ab9a', .7, .7)],
    { corners: [[-7.2, 6.6], [-.9, 6.6], [-.9, 3.6], [7.1, 3.6], [7.1, -6.7], [-7.2, -6.7]] })],
  // Long white house with a blue-grey shingle roof and a band of blue vertical boards round its foot; a small gabled wing and four
  // odd windows on the yard side, a louvre in each gable (5360, 0803). A board fence hides the Hogan Street front, which follows the walls seen.
  [213964204, drawn(hoganBlue, [-11.4, 11.4, -6.4, 4.9], 'Hogan Street', [-203.98, 1933.16], [803, 5360], siding('#e6e8e1', '#6f7c8c', '#eeeeea'),
    { ...base(.2, '#4f7396'), parts: [hoganBlue(-2, 11.4, -4.9, 4.9, 2.8, 4.75, 'gable', 'u'), hoganBlue(-11.4, -2, -4.4, 4.4, 2.75, 4.45, 'gable', 'u'), hoganBlue(-1.6, 3, -6.4, -4.8, 2.7, 3.75, 'gable', 'v')] },
    [boards(BACK, 0, 22.8, -.05, .95, '#4f7396', 'wood', { vertical: true }), boards('front', 0, 22.8, -.05, .95, '#4f7396', 'wood', { vertical: true }),
      boards(LEFT, 0, 11.3, -.05, .95, '#4f7396', 'wood', { vertical: true }), boards(RIGHT, 0, 11.3, -.05, .95, '#4f7396', 'wood', { vertical: true }),
      { ...sash(2.3, .7, null, .95, 1.2, BACK), frame: '#5b6a78' }, sash(5.35, .75, null, 1.4, .8, BACK), sash(7.55, .75, null, 1.4, .8, BACK), sash(10.6, .7, null, 1.2, 1.1, BACK), sash(16.5, .8, null, 1.3, .95, BACK), sash(20.4, .8, null, 1.3, .95, BACK),
      vent(6.2, 3.35, LEFT, .8, .8, '#cfd3cd'), sash(3.8, .8, null, 1.1, 1, LEFT), vent(6.2, 3.5, RIGHT, .4, .6, '#cfd3cd'), sash(2.1, .6, null, 1.05, 1.3, RIGHT), sash(8.6, .6, null, 1.05, 1.3, RIGHT),
      door(10.6, '#e9e8e2', .45), ...[2.4, 6.2, 13, 16.4, 20.2].map(u => sash(u, .85, null, 1.2, 1.05))],
    { corners: [[-11.4, 4.4], [-2, 4.4], [-2, 4.9], [11.4, 4.9], [11.4, -4.9], [3, -4.9], [3, -6.4], [-1.6, -6.4], [-1.6, -4.9], [-2, -4.9], [-2, -4.4], [-11.4, -4.4]] })],
  // Blue lap house under a steep charcoal hip roof with a white cornice; its gabled porch still in raw plywood on dark posts, small
  // white windows down the north side (0681, 4879).
  [753092789, drawn(mansurBlue, [-4.4, 4.4, -6.6, 6.6], 'Mansur Street', [-171.74, 2123.94], [4879, 681], siding('#6d8cab', '#4a4c4e', '#eeeeea'),
    { ...base(.4, '#8b8d8d', 'block'), parts: [mansurBlue(-4.4, 4.4, -6.6, 6.6, 3.45, 6.3, 'hip', 'v')] },
    [porch(1.9, 7.1, 2.6, 'gable', 3, { roofRise: 1.75, postWidth: .15, colour: '#4d4038', roofColour: '#b39465', gableFill: true, gableColour: '#7f98ad', deckColour: '#8d7a63', railing: true, balusterColour: '#4d4038', stepAt: .5 }),
      sash(2.7, .85, null, .8, 1.5), door(4.5, '#3f4348', .45), sash(6.4, .85, null, .8, 1.5),
      sash(1.75, .6, null, 1.2, .95, RIGHT), sash(5.3, .6, null, 1.2, .95, RIGHT), sash(8.2, .7, null, 1.2, .95, RIGHT), sash(11.2, .7, null, 1.2, .95, RIGHT),
      sash(9.3, .95, null, 1.1, 1.05, LEFT), sash(12.3, .55, null, 1.0, 1.3, LEFT), sash(4.5, .85, null, 1.1, 1.05, LEFT), sash(2.4, .8, null, 1.1, 1.05, BACK), man(5.6, BACK), drain(.12)])],
  // A low whitewashed masonry wing under a dark hip roof, one small dark window in its long west wall, behind a taller steep-gabled
  // white house toward Third Street (1186, 1181).
  [698802556, drawn(thirdWhitewash, [-4.2, 4.2, -5.7, 5.7], 'Hickory Street', [-131.21, 2188.71], [1186, 1181], siding('#e4e2d9', '#4b4744', '#eeeeea'),
    { ...base(.25, '#d5d3ca'), parts: [thirdWhitewash(-4.2, 4.2, -5.7, 2.2, 2.75, 5.0, 'hip', 'v'), thirdWhitewash(-4.2, 2.6, 2.2, 5.7, 4.4, 7.6, 'gable', 'v')] },
    [boards(RIGHT, 3.5, 11.4, -.05, 2.7, '#dedcd3', 'stucco'), boards(BACK, 0, 8.4, -.05, 2.7, '#dedcd3', 'stucco'), { ...glass(RIGHT, 8.1, .95, 1.3, .75, '#5a5550', [2, 1]) }, sash(1.8, .8, null, .8, 1.4, RIGHT),
      sash(1.4, .9, null, .8, 1.45), door(3.6, '#e9e8e2', .45), sash(5.6, .9, null, .8, 1.45), gableLight(3.4, .8, 4.3, 1.2), sash(3.5, .8, null, 1.0, 1, LEFT)],
    { corners: [[-4.2, 5.7], [2.6, 5.7], [2.6, 2.2], [4.2, 2.2], [4.2, -5.7], [-4.2, -5.7]] })],
  // Tan lap house with a green steel roof, dark window frames and a square dark vent in the street gable, a brick chimney on the ridge, a wooden
  // deck down its east side and a low flat room at the north-east corner (1312, 1296, 1295).
  [2067447, drawn(secondGreenRoof, [-8.9, 4.7, -8.1, 10.5], 'Second Street', [-14, 2244.73], [1312, 1296, 1295], steelRoof(siding('#c2b9a3', '#6f9c8a', '#4a4138')),
    { ...base(.3, '#a5a299', 'block'), parts: [secondGreenRoof(-4.7, 4.7, -8.1, 8.1, 3.2, 5.6, 'gable', 'v'), slope(secondGreenRoof(-8.9, -4.7, 4.3, 10.5, 2.4, 2.8, 'shed', 'u'), 2.8, 2.4)] },
    [...[[7.4, 'front'], [10.9, 'front'], [3.4, RIGHT], [7.2, RIGHT], [14.6, RIGHT], [2.4, LEFT], [6.6, LEFT], [4.2, BACK], [10, BACK]].map(([u, face]) => ({ ...sash(u, .7, null, .85, 1.45, face), frame: '#4a4138' })),
      vent(9.1, 3.95, 'front', .45, .45, '#3d3631'), { ...door(5, '#4a4138', .45), face: RIGHT }, { ...door(8.4, '#6a4a38', .45), face: LEFT }, drain(2.6, RIGHT), { ...sash(1.9, .9, null, .8, 1.1), frame: '#4a4138' },
      porch(4.6, 11.2, 2.4, 'none', 0, { face: LEFT, railing: true, colour: '#a88f6c', balusterColour: '#a88f6c', deckColour: '#a88f6c', stepAt: .7 }),
      chimney(secondGreenRoof, .3, 3.4, 6.5, '#8b7568', .8, .6)],
    { corners: [[-4.7, 8.1], [4.7, 8.1], [4.7, -8.1], [-4.7, -8.1], [-4.7, 4.3], [-8.9, 4.3], [-8.9, 10.5], [-4.7, 10.5]] })],
  // Cream house under one long grey-brown gable that runs down over the corner porch, wagon wheels in its wooden rail, wooden steps, and
  // two windows with black shutters at the right (5548).
  [794461321, drawn(thirdCream, [-4.6, 4.6, -4.6, 3.6], 'Third Street', [-226.21, 2161.18], [5548, 396], siding('#d3cbb0', '#8d8478', '#eeeeea'),
    { ...base(.65, '#c9c2ac', 'block'), parts: [thirdCream(-4.6, 4.6, -4.6, 3.6, 3.15, 5.2, 'gable', 'u')] },
    [porch(0, 4.1, 1.7, 'shed', 3, { roofRise: .35, postWidth: .12, colour: '#d9d3bf', roofColour: '#8d8478', railing: true, balusterColour: '#6b5644', deckColour: '#7a6552', stepAt: .74, stepRails: true, stepRailColour: '#6b5644' }),
      shuttered(1.9, .75, '#2b2c30', .75, 1.35), { ...door(3.45, '#dcd6c4', .4), w: .85 }, shuttered(5.3, .75, '#2b2c30', .8, 1.2), shuttered(7.45, .75, '#2b2c30', .8, 1.2), drain(9.1),
      ...[2, 5.8].flatMap(u => [sash(u, .8, null, .85, 1.2, LEFT), sash(u, .8, null, .85, 1.2, RIGHT)]), sash(2.4, .8, null, .95, 1.1, BACK), man(4.8, BACK), sash(7, .8, null, .95, 1.1, BACK)])],
  // Cream-white house, its broad low gable of white steel to Third Street, a shallow glazed entry room in the middle of the front and
  // three narrow windows down the east wall (5548, 0396).
  [484988138, drawn(thirdSteel, [-4.6, 4.6, -5.3, 5.3], 'Third Street', [-226.21, 2161.18], [5548, 396, 397], steelRoof(siding('#dfe0d3', '#e2e4e4', '#eeeeea')),
    { ...base(.45, '#c4c3b6', 'block'), parts: [thirdSteel(-4.6, 4.6, -5.3, 4.1, 2.95, 5.1, 'gable', 'v'), slope(thirdSteel(-2.5, 2.2, 4, 5.3, 2.5, 2.9, 'shed', 'u', { annex: true }), 2.9, 2.5)] },
    [sash(1.15, .8, null, .8, 1.35), sash(2.9, .75, null, .85, 1.25), door(4.5, '#e9e8e2', .35), sash(6, .75, null, .85, 1.25), sash(8.1, .8, null, .8, 1.35),
      sash(3.2, .6, null, 1.15, .95, LEFT), sash(4.9, .6, null, 1.15, .95, LEFT), sash(7.9, .8, null, .75, 1.45, LEFT), ...[2.6, 6.2, 8.4].map(u => sash(u, .75, null, .9, 1.3, RIGHT)), sash(2.4, .8, null, .95, 1.1, BACK), man(5.4, BACK)],
    { corners: [[-4.6, 4.1], [4.6, 4.1], [4.6, -5.3], [-4.6, -5.3]] })],
  // Pale grey ribbed shop under a white steel gable: a tall white parapet and a dark hipped canopy to Second Street, two small high windows
  // Charcoal ribbed steel shop with a parapet stepping down toward the back; cedar boards, black glass and wooden posts under a long
  // Brown hip roof with paler caps over walls of three kinds: red-brown brick at the back, bare grey block toward the street and a white
  // boarded front on a brick foot (0398).
  [1037825171, drawn(thirdBrickHip, [-5.5, 5.5, -8.8, 7.6], 'Third Street', [-267.08, 2161.79], [398, 397], brick('#8f4a39', '#8a6654', '#eeeeea'),
    { ...base(.2, '#8a5546', 'brick'), parts: [thirdBrickHip(-5.5, 5.5, -8.8, 7.6, 3.1, 5.9, 'hip', 'v')] },
    [boards(LEFT, 9.3, 16.4, -.1, 3.05, '#a9a596', 'block'), boards(RIGHT, 0, 7.1, -.1, 3.05, '#a9a596', 'block'), boards('front', 0, 11, .45, 3.05, '#ecebe6', 'siding'),
      sash(5.6, 1.2, null, .95, 1.35, LEFT), { ...glass(LEFT, 13, .95, 1.15, .95, '#6b7f8a', [2, 2]) }, sash(2.2, .9, null, .95, 1.35, LEFT), sash(1.7, .55, null, 1.1, .85), sash(3.6, .55, null, 1.1, .85), door(6, '#e9e8e2', .45), sash(8.7, .9, null, .95, 1.2),
      ...[4, 10, 14].map(u => sash(u, .9, null, .95, 1.3, RIGHT)), sash(3, .9, null, .95, 1.3, BACK), man(6.5, BACK), drain(16.2, LEFT),
      chimney(thirdBrickHip, -2.6, 4.6, 5.9, '#4d4b49', .24, .24, { material: 'metal', capColour: '#3c3a39' })])],
  // White lap garage, its weathered blank gable to Walnut Street under dark slate-grey shingles, vines up the south corner (1268, 1240).
  [323425334, drawn(walnutGarage, [-3.1, 3.1, -2.75, 2.75], 'Walnut Street', [-44.76, 2308.93], [1268, 1240], siding('#e3e4e1', '#5c656d', '#eeeeea'),
    { ...base(.1), parts: [walnutGarage(-3.1, 3.1, -2.75, 2.75, 2.45, 4.1, 'gable', 'v')] },
    [overhead(3.1, 2.7, 2.1, BACK, '#e8e8e2'), man(1.4, RIGHT)], { planting: vines([5], 1.6, 2.6, 'front') })],
  // White arched steel carport on thin posts, open all round, with cars under it (1232, 1235).
  [908161689, { street: 'First Street', camera: [-103.56, 2340.79], views: [1232, 1235], from: 'garage', kind: 'carport', storeys: 1,
    style: seen('#eeeeea', '#eceeee', '#d7dadb', { wall: 'metal', ...metal }),
    fit: { ...base(.05), parts: [firstCarport(-3.4, 3.4, -2.85, 2.85, 2.05, 2.75, 'gable', 'u')] }, add: [],
    extra: { front: 0, height: 2.05, ridge: 2.75, coverPostWidth: .08, coverPosts: [-3.25, -1.65, 0, 1.65, 3.25].flatMap(u => [firstCarport.at(u, -2.75), firstCarport.at(u, 2.75)]) } }],
  // Weathered white lap garage under vines: grey-tan shingles, a pale blue-green overhead door with a dark band of glass in the south gable (1252, 1250).
  [669493359, drawn(cherryVines, [-3.35, 3.35, -2.9, 2.9], 'Cherry Street', [52.12, 2380.19], [1250, 1252], { ...siding('#cfcabb', '#97907f', '#d3cfc2'), wall: 'wood' },
    { ...base(.08), parts: [cherryVines(-3.35, 3.35, -2.9, 2.9, 2.55, 4.1, 'gable', 'u')] },
    [overhead(3.3, 2.4, 2.0, RIGHT, '#b9cfd3', { panels: [4, 4] }), { ...boards(RIGHT, 2.25, 4.35, 1.22, 1.62, '#23272a', 'metal', { projection: .15 }) }],
    { planting: [...vines([.7, 1.8, 2.7], 1.4, 2.3), ...vines([4.7, 5.5], 1.2, 2.2), ...vines([.4], 1.2, 2.9, RIGHT)] })],
  // Pale grey-green lap house, long under a grey-brown hip roof: windows down the west wall and a white boarded porch with a closed rail
  // at the street end (0396, 0399).
  [55764000, drawn(thirdPorchHip, [-4.4, 4.4, -9.7, 7.1], 'Third Street', [-267.08, 2161.79], [396, 399], siding('#c6cec4', '#7f7a72', '#eeeeea'),
    { ...base(.45, '#a5a89f', 'block'), parts: [thirdPorchHip(-4.4, 4.4, -9.7, 7.1, 3.05, 6.3, 'hip', 'v')] },
    [porch(.05, 8.75, 2.4, 'shed', 4, { roofRise: .5, postWidth: .24, colour: '#eeeeea', roofColour: '#7f7a72', railing: true, solidRail: true, deckColour: '#a5a197', stepAt: .7 }),
      sash(1.8, .85, null, .75, 1.4), door(4.4, '#e9e8e2', .45), sash(6.9, .85, null, .75, 1.4), ...[2.2, 6.2, 10.4, 13.9].map(u => sash(u, .9, null, .8, 1.35, LEFT)), ...[3.2, 8, 13.4].map(u => sash(u, .9, null, .8, 1.35, RIGHT)), sash(2.4, .85, null, .85, 1.2, BACK), man(5.6, BACK)])],
];

const light = [
  // Weathered white lap outbuilding with a grey door, well back from Monroe Street (0307).
  [1039151075, { street: 'Monroe Street', camera: [-136.01, 1905.39], views: [307], from: 'house', kind: 'shed',
    style: seen('#dcdad0', '#77756f', '#e4e2da', { door: '#8e928f' }) }],
  // Pale lap cottage under grey shingles, dark shutters toward the right end (0829).
  [72606482, { street: 'Directory Street', camera: [-335.15, 2004.38], views: [829],
    style: seen('#dfe0dc', '#7f8283', '#eeeeea', { shutters: '#3a3d40' }) }],
  // Plain white outbuilding with a low gable and a blank wall to the street (1161, 1335).
  [387800908, { street: 'Walnut Street', camera: [-43.51, 1976.02], views: [1161, 1335], from: 'house', kind: 'shed',
    style: seen('#eeeeea', '#d3d4d1', '#eeeeea', { wall: 'metal', ...metal }) }],
  // Cream lap house under a white steel roof, porch at the corner (0681).
  [491358712, { street: 'Mansur Street', camera: [-171.63, 2042.39], views: [681],
    style: seen('#e6e1d2', '#dcdedb', '#eeeeea', { porch: 'portico', chimney: 'brick', ...metal }) }],
  // Two-storey white lap foursquare, black shutters, a gabled porch on white posts over a dark brick base (0398, 0399).
  [240284275, { street: 'Third Street', camera: [-267.08, 2161.79], views: [398, 399], storeys: 2, extra: { front: 3.037 },
    style: seen('#eeeeea', '#8b8d8c', '#eeeeea', { form: 'two-storey', porch: 'portico', shutters: '#26292c' }) }],
  // White lap house, a full front porch with white columns and balusters behind the maples (0398, 0397).
  [950461636, { street: 'Third Street', camera: [-267.08, 2161.79], views: [398, 397], from: 'garage', kind: 'house',
    style: seen('#e6e3d9', '#6d6c68', '#eeeeea', { porch: 'full', shutters: '#33383c' }) }],
  // Grey-blue house under the pine, white window frames, brown-grey roof (0397, 0396).
  [721354112, { street: 'Third Street', camera: [-267.08, 2161.79], views: [397, 396],
    style: seen('#747b80', '#6e675c', '#eeeeea') }],
  // Red-sided house with white windows behind the ornamental grass (1206; the 2008 photos show its older white siding).
  [854015814, { street: 'First Street', camera: [-265.54, 2339.26], views: [1206],
    style: seen('#8c3b32', '#5c4a45', '#eeeeea') }],
  // Cream house with a white steel roof and a small hipped porch (1248, 1256).
  [82281490, { street: 'Cherry Street', camera: [52.14, 2360.38], views: [1248, 1256],
    style: seen('#d8d7c4', '#e6e8e6', '#eeeeea', { porch: 'portico', ...metal }) }],
  // Cream board outbuilding with a shallow white roof, behind the porch house (1150).
  [986857744, { street: 'Walnut Street', camera: [-44.43, 1886.47], views: [1150], from: 'house', kind: 'shed',
    style: seen('#d6cba8', '#d5d4cd', '#e4dfcf', { wall: 'wood' }) }],
  // Pale green steel outbuilding with a white roof (1163, 1164).
  [123712332, { street: 'Walnut Street', camera: [-43.54, 2005.9], views: [1163, 1164], from: 'house', kind: 'shed',
    style: seen('#bccbbd', '#d9dddd', '#e4e8e2', { wall: 'metal', ...metal }) }],
  // White house under brown-grey shingles (0829, 0830).
  [54256772, { street: 'Directory Street', camera: [-335.15, 2004.38], views: [829, 830],
    style: seen('#e6e5de', '#77706a', '#eeeeea') }],
  // Cream garage under a dark slate-coloured roof, behind the board fence (0398, 0399).
  [279007734, { street: 'Third Street', camera: [-267.08, 2161.79], views: [398, 399],
    style: shedGarage('#dcd5c2', '#424b52', '#eeeeea', '#e9e6db') }],
  // White lap storey-and-a-half under a grey-brown gable, a small stoop (1198, 0397).
  [430307032, { street: 'Second Street', camera: [-264.7, 2252.47], views: [1198, 397],
    style: seen('#e7e5dd', '#6f6963', '#eeeeea', { form: 'one-and-half', porch: 'stoop' }) }],
  // ---- Drawn in full from the photo, every opening listed; the camera stood more than 39 m off, past the reach of a home row (27 December)
  // Two-storey red-brown brick Tudor on Clay Street: a steep front gable at the east with a slit louvre, an arched door hood, stepped stair
  // windows under stone lintels, stout chimneys at both ends, a flat-roofed wing with a white coping at the west and a sun room at the east (0139, 1142).
  [728484952, drawn(tudor, [-11.4, 9.7, -5.2, 3.9], 'Cherry Street', [50.6, 1812.73], [139, 1142], { ...brick('#83503f', '#8a8780', '#e4e0d6'), form: 'two-storey' },
    { ...base(.25, '#7d4b3c', 'brick'), parts: [tudor(-9.1, 6.5, -5.2, 3.3, 5.45, 9.3, 'gable', 'u'), tudor(-9.1, -3.7, -1, 3.9, 5.45, 9.25, 'gable', 'v'), tudor(6.5, 9.7, -4.6, 3.2, 3.7, 3.7, 'flat', 'v'), tudor(-11.4, -9.1, -3.6, 1.6, 3.2, 3.2, 'flat', 'v')] },
    [triple(5.2, 1.9, 3.7, 1.35), triple(5.3, 1.7, .75, 1.5), { ...vent(5, 7, 'front', .3, .75, '#4a3029') }, sash(8.55, .8, null, 3.75, 1.2), sash(10.3, .9, null, 2.55, 1.45), sash(11.8, .8, null, 1.75, 1.3), sash(14.6, .9, null, 3.85, 1.2), sash(14.6, .95, null, .85, 1.45),
      ...[[4.1, 6.3, 5.1], [4.3, 6.3, 2.3], [8.05, 9.05, 5.0], [9.75, 10.85, 4.05], [11.3, 12.3, 3.1], [14.05, 15.15, 5.1]].map(([a, b, y]) => boards('front', a, b, y, y + .24, '#c9c2b2', 'weathered-concrete', { projection: .03 })),
      { ...door(9.25, '#6a4a34', .5), style: 'round-arch', archColour: '#8f989b', w: 1.05 },
      boards('front', 17.95, 21.1, 3.42, 3.68, '#e8e6df', 'concrete', { projection: .05 }), boards(RIGHT, .7, 8.5, 3.42, 3.68, '#e8e6df', 'concrete', { projection: .05 }), boards(BACK, 0, 3.1, 3.42, 3.68, '#e8e6df', 'concrete', { projection: .05 }),
      sash(1.75, .95, null, .85, 1.3, RIGHT), sash(3.3, .95, null, .85, 1.3, RIGHT), sash(6.65, .95, null, .85, 1.3, RIGHT), boards(RIGHT, 6, 7.3, 2.22, 2.46, '#c9c2b2', 'weathered-concrete', { projection: .03 }),
      ...[[1.95, .75], [4.3, .55]].map(([u, w]) => ({ ...sash(u, w, null, 4.0, 1.05, RIGHT), wallAt: tudor.at(6.5, 3.9 - u) })), { ...sash(7.4, .95, null, 3.75, 1.25, RIGHT), wallAt: tudor.at(6.5, -3.5), boarded: '#7a4436' },
      ...[2.25, 3.55, 4.85, 6.1].map(u => sash(u, .95, null, .85, 1.4, LEFT)), ...[[2.2, 1], [7.8, .8]].map(([u, w]) => ({ ...sash(u, w, null, 3.85, 1.2, LEFT), wallAt: tudor.at(-9.1, u - 5.2) })),
      ...[5, 9, 13, 17].flatMap(u => [sash(u, .9, null, 3.85, 1.2, BACK), sash(u, .95, null, .85, 1.45, BACK)]),
      chimney(tudor, -9.05, 1.2, 10.1, '#7d4b3c', .8, 1.5, { base: 240.1 }), chimney(tudor, 6.45, -1.4, 10.5, '#83503f', .8, 1.4, { base: 240.1 })],
    { storeys: 2, corners: [[-9.1, 3.9], [-3.7, 3.9], [-3.7, 3.3], [6.5, 3.3], [6.5, 3.2], [9.7, 3.2], [9.7, -4.6], [6.5, -4.6], [6.5, -5.2], [-9.1, -5.2], [-9.1, -3.6], [-11.4, -3.6], [-11.4, 1.6], [-9.1, 1.6]] })],
  // White lap house under a steep silver steel roof in two lengths, the front one a little higher: a pair of dark-shuttered lights in the
  // gable, a hipped porch on dark posts across the front and a red-brown deck along the north side (1321, 5549).
  [1042205064, drawn(annSilver, [-4.9, 4.9, -8.6, 4.6], 'Ann Street', [53.27, 2038.27], [1321, 5549], steelRoof(siding('#eceae3', '#b4babc', '#eeeeea')),
    { ...base(.55, '#8f8b83', 'block'), parts: [annSilver(-4.9, 4.9, -2.4, 4.6, 4.1, 8.6, 'gable', 'v'), annSilver(-4.9, 4.9, -8.6, -2.4, 4.0, 8.1, 'gable', 'v')] },
    [porch(.05, 9.75, 2.4, 'shed', 5, { roofRise: .7, postWidth: .16, colour: '#4a3230', roofColour: '#b4babc', railing: true, balusterColour: '#4a3230', deckColour: '#8b8379', stepAt: .5 }),
      { ...twoLight(4.9, 1.5, 4.35, 1.35), gable: true, shutters: '#2f3a44' }, sash(2.1, .95, null, .75, 1.55), door(4.9, '#4a3230', .45), sash(7.7, .95, null, .75, 1.55),
      ...[3, 7, 11].map(u => sash(u, .85, null, .85, 1.5, LEFT)), ...[2.4, 10.8].map(u => sash(u, .85, null, .85, 1.5, RIGHT)), man(6.6, RIGHT),
      porch(1.2, 12.2, 2.6, 'none', 0, { face: RIGHT, railing: true, colour: '#8a4738', balusterColour: '#8a4738', deckColour: '#8a5a48', railPattern: 'open', stepAt: .2 }), sash(3, .85, null, .85, 1.4, BACK), sash(6.8, .85, null, .85, 1.4, BACK)])],
  // Weathered white two-storey block under a brown hip roof, tall dark windows and a faded purple band round its foot; at the left a lower
  // brown-gabled wing with red corner posts and an orange-yellow door in the nook, and a smaller wing beyond it (0308).
  [540766844, drawn(monroeBlock, [-9.2, 9.2, -5.9, 5.9], 'Monroe Street', [-136.01, 1905.39], [308, 801], { ...siding('#dedbd1', '#76553f', '#e6e3da'), form: 'two-storey' },
    { ...base(.3, '#a39d92', 'block'), parts: [monroeBlock(.7, 9.2, -5.9, 5.9, 5.5, 8.1, 'hip', 'v'), monroeBlock(-6, .7, -5.9, 3.3, 3.0, 5.5, 'gable', 'u'), monroeBlock(-9.2, -6, -5.9, 2.6, 2.7, 4.4, 'gable', 'u')] },
    [...[[11.9, 3.65], [16, 3.65], [11.9, .7], [15.9, .7]].map(([u, y]) => ({ ...sash(u, .8, null, y, 1.6), frame: '#5c5650' })), boards('front', 9.95, 18.35, .1, .5, '#8d7da0', 'siding'),
      ...[9.3, 3.35].map(u => boards('front', u, u + .16, -.05, 2.7, '#b1493c', 'wood', { projection: .06 })), { ...door(8.2, '#d08a35', .45) }, sash(7, .8, null, .8, 1.4), sash(5, .8, null, .75, 1.45), sash(1.6, .8, null, .7, 1.3),
      porch(6.4, 9.4, 1.5, 'shed', 2, { roofRise: .3, postWidth: .12, colour: '#b1493c', roofColour: '#76553f', deckColour: '#a39d92' }),
      ...[3, 8].flatMap(u => [sash(u, .8, null, 3.65, 1.5, RIGHT), sash(u, .8, null, .7, 1.5, RIGHT)]), { ...sash(10.4, .7, null, 3.65, 1.5, LEFT), wallAt: monroeBlock.at(.7, 4.5) }, sash(4, .8, null, .8, 1.2, LEFT), ...[3, 7].flatMap(u => [sash(u, .8, null, 3.65, 1.5, BACK), sash(u, .8, null, .7, 1.5, BACK)]), man(11.6, BACK)],
    { storeys: 2, corners: [[.7, 5.9], [9.2, 5.9], [9.2, -5.9], [-9.2, -5.9], [-9.2, 2.6], [-6, 2.6], [-6, 3.3], [.7, 3.3]] })],
  // Old cream lap garage at the end of the Washington Street drive, one wide cream overhead door in its gable (1339).
  [969937675, drawn(washingtonGarage, [-2.45, 2.45, -4.1, 4.1], 'Washington Street', [155.51, 2060.27], [1339], siding('#e8e3d2', '#a9aaa6', '#eeeae0'),
    { ...base(.08), parts: [washingtonGarage(-2.45, 2.45, -4.1, 4.1, 2.5, 4.3, 'gable', 'v')] },
    [overhead(2.4, 2.85, 2.2, 'front', '#e6e1d0'), sash(4, .7, null, 1.1, .8, LEFT)])],
  // Tan storey-and-a-half: an upper wall with two white windows flush over the porch roof, the porch on thin white posts across the front,
  // a white panelled door at its north end and a tall south gable (0831).
  [772630660, drawn(directoryTan, [-6.4, 4.7, -4.25, 4.25], 'Directory Street', [-335.15, 2004.38], [831], { ...siding('#d6cdbd', '#7a7470', '#eeeeea'), form: 'two-storey' },
    { ...base(.2), parts: [slope(directoryTan(-4.7, 4.7, 0, 4.25, 5.6, 6.95, 'shed', 'u'), 6.95, 5.6), slope(directoryTan(-4.7, 4.7, -4.25, 0, 2.9, 6.95, 'shed', 'u'), 2.9, 6.95), slope(directoryTan(-6.4, -4.7, -3.7, .8, 2.5, 3.0, 'shed', 'v'), 2.5, 3.0)] },
    [sash(5.5, .85, null, 3.75, 1.35), sash(7.45, .85, null, 3.75, 1.35), boards('front', 1.75, 8.6, -.05, 2.6, '#9c8a7a', 'brick'), sash(3.2, .9, null, .8, 1.35), door(4.9, '#e9e8e2', .45), sash(6.9, .9, null, .8, 1.35), leaf(9.8, 1.5, 2.15, '#ecebe6'),
      porch(1.75, 10.4, 2.2, 'shed', 5, { roofRise: .55, postWidth: .11, colour: '#eeeeea', roofColour: '#7a7470', deckColour: '#a5a197' }),
      sash(6.1, .75, null, 3.45, 1.35, LEFT), sash(6.95, .75, null, 3.45, 1.35, LEFT), sash(6.6, .85, null, .85, 1.3, LEFT), man(2.6, LEFT), sash(3, .85, null, .85, 1.3, RIGHT), sash(3, .85, null, .85, 1.2, BACK), man(6.2, BACK)],
    { storeys: 2, corners: [[-4.7, 4.25], [4.7, 4.25], [4.7, -4.25], [-4.7, -4.25], [-4.7, -3.7], [-6.4, -3.7], [-6.4, .8], [-4.7, .8]] })],
  // Two old outbuildings run together: a weathered cream shed, its broad brown gable to the east with tall board doors round the north
  // corner, and a whitish block behind it under a pale grey hip roof (0831).
  [834273711, drawn(directoryBarn, [-6.9, 6.9, -6.6, 6.6], 'Directory Street', [-335.15, 2004.38], [831], { ...siding('#d0c6ad', '#8a7461', '#ddd6c4'), wall: 'wood' },
    { ...base(.08), parts: [directoryBarn(-6.9, 2, -3.5, 6.6, 2.9, 4.9, 'gable', 'v'), directoryBarn(2, 6.9, -6.6, 2.6, 2.95, 5.2, 'hip', 'v', { roofColour: '#a29b9a' })] },
    [leaf(1.6, 1.6, 2.2, '#a59a86', RIGHT), leaf(3.3, 1.5, 2.2, '#b5aa95', RIGHT), man(10.9, 'front', '#d9d6cc'), sash(12.6, .8, null, 1, 1.1), sash(6.4, .8, null, 1, 1.1, RIGHT), sash(10, .8, null, 1, 1.1, RIGHT)],
    { from: 'house', kind: 'shed', storeys: 1, corners: [[-6.9, 6.6], [2, 6.6], [2, 2.6], [6.9, 2.6], [6.9, -6.6], [2, -6.6], [2, -3.5], [-6.9, -3.5]] })],
  // Grey-blue house on a pale block foot under grey-brown shingles, gables to east and west; a white window and a small high one in the back
  // wall, two in the east gable (1195, 1185). A big tree hides the Third Street front, which follows the walls seen.
  [506617548, drawn(thirdSlate, [-4.7, 4.7, -4.3, 4.3], 'Third Street', [-144.96, 2159.39], [1185, 1195, 5788], siding('#93a6a9', '#7a736c', '#eeeeea'),
    { ...base(.55, '#c0c5c1', 'block'), parts: [thirdSlate(-4.7, 4.7, -4.3, 4.3, 3.1, 5.0, 'gable', 'u')] },
    [sash(1.75, .75, null, .75, 1.35, BACK), sash(4.45, .55, null, 1.2, .8, BACK), sash(7.8, .75, null, .75, 1.35, BACK), sash(3.9, .9, null, .8, 1.0, LEFT), sash(7.5, .6, null, .8, 1.2, LEFT), sash(3, .8, null, .8, 1.2, RIGHT), sash(6, .8, null, .8, 1.2, RIGHT),
      sash(1.9, .9, null, .75, 1.35), door(4.7, '#e9e8e2', .45), sash(7.4, .9, null, .75, 1.35)])],
  // Long white mobile home, its gable end to the lane with a black metal eagle, a picture window and black shutters, under a dark grey roof;
  // a grey steel carport stands before it (0438, 1228, July 2023, the newest pictures there are).
  [1054931432, drawn(hickoryMobile, [-2.55, 2.55, -10.5, 10.5], 'Hickory Street', [-131.35, 2387.66], [438, 1228], { ...siding('#e9e9e4', '#53575a', '#eeeeea'), form: 'mobile' },
    { ...base(.55, '#dcdbd5', 'siding'), parts: [hickoryMobile(-2.55, 2.55, -10.5, 10.5, 3.35, 4.45, 'gable', 'v')] },
    [{ ...glass('front', 2.75, 1.5, .8, 1.25, '#eeeeea', [3, 2]), shutters: '#25282b' }, vent(2.55, 3.05, 'front', .7, .16, '#25282b'),
      shuttered(1.6, .75, '#25282b', .75, 1.45, RIGHT), ...[6, 10.6, 15.2, 19].map(u => shuttered(u, .75, '#25282b', .85, 1.2, RIGHT)), man(8.4, RIGHT), ...[3, 8, 13, 18].map(u => sash(u, .75, null, .85, 1.2, LEFT)), sash(2.5, .8, null, .85, 1.2, BACK),
      porch(-.1, 4.3, 5.2, 'shed', 3, { roofRise: .3, postWidth: .08, colour: '#b9bdbe', roofColour: '#9da3a6', deckColour: '#b7afa1' })])],
  // in the east wall, tall doors in the back gable (5768, 1349).
  [184998395, drawn(secondParapet, [-3.65, 3.65, -6.6, 6.4], 'Second Street', [252.26, 2246.2], [1349, 5768], { wall: 'metal', wallColour: '#ccd1d6', roofColour: '#e9ebea', trim: '#eeeeea', form: 'commercial', roofMaterial: 'metal' },
    { ...base(.12), parts: [secondParapet(-3.65, 3.65, -6.6, 5.55, 3.5, 4.9, 'gable', 'v'), secondParapet(-3.65, 3.65, 5.55, 6.4, 5.4, 5.4, 'flat', 'u', { stepWalls: true })] },
    [boards('front', 0, 7.3, -.05, 5.35, '#eceded', 'stucco'), porch(-.1, 7.4, 1.6, 'shed', 2, { roofRise: .55, colour: '#3a4049', postWidth: .12, roofColour: '#3a4049', deckColour: '#b3b0a8' }),
      { ...glass('front', 1.9, 2.3, .6, 1.6, '#3a4049', [2, 1]) }, { ...door(3.9, '#3a4049', .25) }, { ...glass('front', 5.7, 2.0, .6, 1.6, '#3a4049', [2, 1]) },
      glass(LEFT, 4.0, 1.35, 1.35, .6, '#f1f1ee', [2, 1]), glass(LEFT, 7.4, 1.35, 1.35, .6, '#f1f1ee', [2, 1]), leaf(5.1, 1.9, 2.9, '#c3c9d0', BACK)],
    { from: 'house', kind: 'commercial', storeys: 1 })],
  // shingled canopy, and the white Lincare board (1304, 1347).
  [272299831, drawn(lincare, [-11.6, 11.6, -6.4, 2.1], 'Second Street', [179.26, 2242.35], [1347, 1304], { wall: 'metal', wallColour: '#4b4747', roofColour: '#8d6d62', trim: '#4b4747', form: 'commercial', roofMaterial: 'metal' },
    { ...base(.12), parts: [lincare(-11.6, 11.6, -.7, 2.1, 5.6, 5.6, 'flat', 'u', { stepWalls: true }), lincare(-11.6, 11.6, -2.3, -.7, 5.0, 5.0, 'flat', 'u', { stepWalls: true }), lincare(-11.6, 11.6, -6.4, -2.3, 3.8, 3.8, 'flat', 'u')],
      signText: ['LINCARE'], signAt: { face: 'front', u0: .5, u1: .69, y0: 3.95, y1: 5.15, board: '#f1f2f2', ink: '#1f3f77' } },
    [boards('front', 0, 23.2, -.05, 2.95, '#a5653b', 'wood'), porch(0, 23.2, 4.2, 'shed', 9, { roofRise: .75, colour: '#8a5c39', postWidth: .18, roofColour: '#857c72', deckColour: '#b3b0a8' }),
      ...[2.2, 5.2, 8.6, 15.4, 18.4, 21.2].map(u => ({ ...glass('front', u, 1.0, .75, 1.6, '#26282b') })), { ...door(12, '#26282b', .2), w: 1.6, double: true }, man(4.6, BACK, '#4b4747'), man(17, BACK, '#4b4747')],
    { from: 'house', kind: 'commercial', storeys: 1 })],
];

const gone = [
  // Open lawn between the grey Victorian and the porch house, from three sides (1154, 1149, 1158, June 2026).
  [757791078, { views: [1154, 1149, 1158], seen: 'lawn', at: [-68.12, 1903.39] }],
  // Concrete and gravel beside the fuel stop, only the small blue kiosk at its south edge (1307, 1301, May 2026).
  [915922233, { views: [1307, 1301], seen: 'paved lot', at: [104.16, 2281.79] }],
];

const pass = photoPass({ name: 'Midwest homes (round four)', homes, light, gone });
export const dec21bMidwestPass = { ...pass, finish(course) { pass.finish(course); finishMidwestSites(course); } };
