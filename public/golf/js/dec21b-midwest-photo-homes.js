// Round four: midwest buildings (Directory Street to Locust Street, with the west half of downtown) matched to the street photos, one by one.
import { photoPass, siding, steelRoof, base, lights, grid, overhead, man, vent, gableLight, wainscot, box, frame, at, sash, door, drain, porch } from './photo-kit.js';
import { finishMidwestSites } from './dec21b-midwest-sites.js';
import { sections } from './photo-kit.js';

const seen = (wallColour, roofColour, trim, more) => ({ wall: 'siding', wallColour, roofColour, trim,
  garage: { type: 'none' }, porch: 'none', shutters: null, chimney: 'none', frontGable: false, dormers: { count: 0 }, ...more });
const shedGarage = (wallColour, roofColour, trim, door, more) => seen(wallColour, roofColour, trim, { garage: { type: 'attached', doors: 1, colour: door }, ...more });
const metal = { roofMaterial: 'metal' };

// Frames for the angled or re-fronted houses: section(u0, u1, v0, v1, eave, ridge, type, along).
const bungalow = frame(30.71, 2015.01, 1.7426, 235.88), bungalowAt = at(30.71, 2015.01, 1.7426);
const thirdGable = frame(-115.9, 2133.05, -3.105, 231.203);
const secondHip = frame(30.11, 2227.04, 1.574, 234.96);
const clay = frame(-30.5, 1864.3, -.0136, 240.233), clayAt = at(-30.5, 1864.3, -.0136);
const monroe = frame(-151.4, 1952.8, .0346, 237.222);
const cherrySteel = frame(26.5, 2373.8, 1.6022, 233.475);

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
    style: siding('#e3e2dc', '#806052', '#eeeeea'),
    fit: { ...base(.35, '#a3a097'), outlineWalls: false, parts: [
      box([-63.1, 2353.8], [-58, 2363.8], 234.689, 2.9, 4.5, 'gable', 'ns'),
      box([-58, 2360.3], [-55.75, 2363.8], 234.689, 2.9, 4.2, 'gable', 'ew', { continuous: true }),
      box([-71.5, 2354.1], [-63.1, 2360.9], 234.689, 2.75, 4.3, 'gable', 'ew')] },
    add: [grid(sash(.25, 1.5, null, .75, 1.5), [2, 1]), vent(.25, 3.2, 'front', .35, .4), sash(.5, .85, null, .85, 1.3), sash(.7, .95, null, .85, 1.35),
      grid(sash(.17, 1.3, null, .8, 1.45, 'left'), [2, 1]), door(.45, '#e9e8e2', .45, 'left'), sash(.72, .85, null, .8, 1.4, 'left'),
      porch(.36, .985, 2.1, 'shed', 2, { face: 'left', roofRise: .4, postWidth: .13, colour: '#e3e2dc', roofColour: '#806052', deckColour: '#a5a197' }),
      porch(.06, .69, 3.2, 'shed', 2, { face: 'right', roofRise: .15, postWidth: .1, colour: '#a59d8d', roofColour: '#806052', deckColour: '#b3aea2' })] }],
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
];

const light = [
  // Weathered white lap outbuilding with a grey door, well back from Monroe Street (0307).
  [1039151075, { street: 'Monroe Street', camera: [-136.01, 1905.39], views: [307], from: 'house', kind: 'shed',
    style: seen('#dcdad0', '#77756f', '#e4e2da', { door: '#8e928f' }) }],
  // Pale lap cottage under grey shingles, dark shutters toward the right end (0829).
  [72606482, { street: 'Directory Street', camera: [-335.15, 2004.38], views: [829],
    style: seen('#dfe0dc', '#7f8283', '#eeeeea', { shutters: '#3a3d40' }) }],
  // White lap house with a grey shingle gable, small awninged stoop and a black rail (1165, 1161, 1166).
  [876487715, { street: 'Walnut Street', camera: [-43.54, 2005.9], views: [1165, 1161, 1166],
    style: seen('#eceae3', '#5f6366', '#eeeeea', { porch: 'stoop', chimney: 'brick' }) }],
  // Plain white outbuilding with a low gable and a blank wall to the street (1161, 1335).
  [387800908, { street: 'Walnut Street', camera: [-43.51, 1976.02], views: [1161, 1335], from: 'house', kind: 'shed',
    style: seen('#eeeeea', '#d3d4d1', '#eeeeea', { wall: 'metal', ...metal }) }],
  // Long grey-taupe house behind the Ann Street corner, tan-brown shingles in one plain gable (1329, 1322, 1333).
  [203303672, { street: 'Ann Street', camera: [93.54, 2037.03], views: [1329, 1322, 1333], roofType: 'gable',
    style: seen('#8f8a83', '#94816b', '#eeeeea') }],
  // Cream lap house under a white steel roof, porch at the corner (0681).
  [491358712, { street: 'Mansur Street', camera: [-171.63, 2042.39], views: [681],
    style: seen('#e6e1d2', '#dcdedb', '#eeeeea', { porch: 'portico', chimney: 'brick', ...metal }) }],
  // Old cream-white lap garage, its overhead door in the gable toward Washington Street (1339).
  [969937675, { street: 'Washington Street', camera: [155.51, 2060.27], views: [1339], extra: { front: 1.556 },
    style: shedGarage('#e8e3d2', '#a9aaa6', '#eeeae0', '#eeeae0') }],
  // Two-storey white lap foursquare, black shutters, a gabled porch on white posts over a dark brick base (0398, 0399).
  [240284275, { street: 'Third Street', camera: [-267.08, 2161.79], views: [398, 399], storeys: 2, extra: { front: 3.037 },
    style: seen('#eeeeea', '#8b8d8c', '#eeeeea', { form: 'two-storey', porch: 'portico', shutters: '#26292c' }) }],
  // White lap house, a full front porch with white columns and balusters behind the maples (0398, 0397).
  [950461636, { street: 'Third Street', camera: [-267.08, 2161.79], views: [398, 397], from: 'garage', kind: 'house',
    style: seen('#e6e3d9', '#6d6c68', '#eeeeea', { porch: 'full', shutters: '#33383c' }) }],
  // Grey-blue house under the pine, white window frames, brown-grey roof (0397, 0396).
  [721354112, { street: 'Third Street', camera: [-267.08, 2161.79], views: [397, 396],
    style: seen('#747b80', '#6e675c', '#eeeeea') }],
  // Cream-white house under a pale steel roof (0396, 0397).
  [484988138, { street: 'Third Street', camera: [-267.08, 2161.79], views: [396, 397],
    style: seen('#dfe0d3', '#d4d3ce', '#eeeeea', metal) }],
  // Pale green-cream house, light brown shingles, a windowed porch at the left (0396).
  [794461321, { street: 'Third Street', camera: [-267.08, 2161.79], views: [396],
    style: seen('#d5d8c3', '#a08f78', '#eeeeea', { porch: 'full' }) }],
  // Whitewashed masonry back wall with one small window under a dark hip roof (1186, 1181).
  [698802556, { street: 'Hickory Street', camera: [-131.21, 2188.71], views: [1186, 1181],
    style: seen('#e4e2d9', '#4b4744', '#eeeeea', { wall: 'stucco' }) }],
  // Red-sided house with white windows behind the ornamental grass (1206; the 2008 photos show its older white siding).
  [854015814, { street: 'First Street', camera: [-265.54, 2339.26], views: [1206],
    style: seen('#8c3b32', '#5c4a45', '#eeeeea') }],
  // White arched steel carport on thin white posts, cars under it (1235, 1232).
  [908161689, { street: 'First Street', camera: [-72.66, 2340.45], views: [1235, 1232], from: 'garage', kind: 'carport',
    style: seen('#eeeeea', '#eceeee', '#eeeeea', { wall: 'metal', ...metal }) }],
  // White lap garage with a dark grey gable, seen across the yards (1268, 1240).
  [323425334, { street: 'Walnut Street', camera: [-44.76, 2308.93], views: [1268, 1240],
    style: shedGarage('#e3e4e1', '#55585c', '#eeeeea', '#e8e8e2') }],
  // Cream house with a white steel roof and a small hipped porch (1248, 1256).
  [82281490, { street: 'Cherry Street', camera: [52.14, 2360.38], views: [1248, 1256],
    style: seen('#d8d7c4', '#e6e8e6', '#eeeeea', { porch: 'portico', ...metal }) }],
  // Cream board outbuilding with a shallow white roof, behind the porch house (1150).
  [986857744, { street: 'Walnut Street', camera: [-44.43, 1886.47], views: [1150], from: 'house', kind: 'shed',
    style: seen('#d6cba8', '#d5d4cd', '#e4dfcf', { wall: 'wood' }) }],
  // Two-storey red-brown brick Tudor, steep front gable at the left, arched door hood, chimneys at the left end and on the ridge (0139).
  [728484952, { street: 'Cherry Street', camera: [50.6, 1812.73], views: [139], storeys: 2,
    style: seen('#7d4b3c', '#6d6b69', '#e4e0d6', { wall: 'brick', form: 'two-storey', frontGable: true, chimney: 'brick', porch: 'portico' }) }],
  // Tan storey-and-a-half under brown-grey shingles, a wide shed dormer, full porch and a white door (0831).
  [772630660, { street: 'Directory Street', camera: [-335.15, 2004.38], views: [831], extra: { front: 1.608, height: 5.9 }, storeys: 2,
    style: { ...seen('#cbbd9f', '#7a7066', '#eeeeea', { form: 'one-and-half', porch: 'full', dormers: { count: 1, style: 'shed' } }), form: 'two-storey', wallColour: '#d6d2c8', dormers: { count: 0 } },
    parts: sections(0.0372, 237.15, [-381.98, 1987.45, 9.4, 8.5, 2.9, 6.95, 'gable', 'w', { eaves: [2.9, 5.6], ridgeAt: [-381.93, 1987.45] }], [-383.44, 1992.9, 1.8, 4.6, 2.9, 3.2, 'flat']),
    outline: [[-386.4, 1991.99], [-386.05, 1982.6], [-377.56, 1982.91], [-377.91, 1992.31], [-381.21, 1992.18], [-381.27, 1993.78], [-385.66, 1993.62], [-385.6, 1992.02]] }],
  // Weathered cream outbuilding, a broad brown gable to the east and old board doors round the corner (0831).
  [834273711, { street: 'Directory Street', camera: [-335.15, 2004.38], views: [831], from: 'house', kind: 'shed', extra: { front: 1.571 },
    parts: [box([-383.4, 2013.45], [-373.3, 2027.25], 236.33, 3.02, 5.47, 'gable', 'ew'), box([-386.55, 2013.45], [-383.4, 2016.6], 236.33, 2.5, 3.0, 'shed', 'ns')],
    style: seen('#d0c6ad', '#8a7461', '#ddd6c4', { wall: 'wood', door: '#8d867b' }) }],
  // Long pale grey-green house, grey gable roof with a vent in the end (0803).
  [213964204, { street: 'Hogan Street', camera: [-203.98, 1933.16], views: [803],
    style: seen('#d3d8d0', '#7f8283', '#eeeeea') }],
  // Weathered white two-storey block with a lower brown-gabled wing at the left, orange-yellow door (0308, 0801).
  [540766844, { street: 'Monroe Street', camera: [-136.01, 1905.39], views: [308, 801], storeys: 2,
    parts: [monroe(.7, 9.2, -5.9, 5.9, 5.4, 8.1, 'hip', 'v'), monroe(-9.2, .7, -5.9, 3.3, 3.0, 5.4, 'gable', 'u')],
    extra: { height: 5.4, ridge: 8.1 }, style: seen('#dedbd1', '#76553f', '#e6e3da', { door: '#d08a35' }) }],
  // Pale green steel outbuilding with a white roof (1163, 1164).
  [123712332, { street: 'Walnut Street', camera: [-43.54, 2005.9], views: [1163, 1164], from: 'house', kind: 'shed',
    style: seen('#bccbbd', '#d9dddd', '#e4e8e2', { wall: 'metal', ...metal }) }],
  // White lap house under a steep silver steel roof, a dark-railed porch at the right (1321).
  [1042205064, { street: 'Ann Street', camera: [53.27, 2038.27], views: [1321],
    style: seen('#eceae3', '#a7adae', '#eeeeea', { porch: 'full', ...metal }) }],
  // White house under brown-grey shingles (0829, 0830).
  [54256772, { street: 'Directory Street', camera: [-335.15, 2004.38], views: [829, 830],
    style: seen('#e6e5de', '#77706a', '#eeeeea') }],
  // Blue lap house under a charcoal hip roof, small white-trimmed windows, gabled porch at the left (0681).
  [753092789, { street: 'Mansur Street', camera: [-171.63, 2042.39], views: [681],
    style: seen('#6d87a3', '#4a4c4e', '#eeeeea', { porch: 'portico' }) }],
  // Two-storey red-brown brick block east of the bank, pale coping, seen end-on across the lawns (2172).
  [737084055, { street: 'Locust Street', camera: [243.8, 1755.6], views: [2172], storeys: 2, style: seen('#8d5a49', '#e7e6e5', '#e4e1d8', { wall: 'brick' }) }],
  // Red-brown brick house under a brown hip roof (0398, 0397).
  [1037825171, { street: 'Third Street', camera: [-267.08, 2161.79], views: [398, 397], roofType: 'hip',
    style: seen('#8a4a39', '#7c6152', '#eeeeea', { wall: 'brick' }) }],
  // Cream garage under a dark slate-coloured roof, behind the board fence (0398, 0399).
  [279007734, { street: 'Third Street', camera: [-267.08, 2161.79], views: [398, 399],
    style: shedGarage('#dcd5c2', '#424b52', '#eeeeea', '#e9e6db') }],
  // Pale grey-green lap house, grey-brown hip roof, a white-railed porch at the right end (0396, 0399).
  [55764000, { street: 'Third Street', camera: [-267.08, 2161.79], views: [396, 399],
    style: seen('#c6cec4', '#77736b', '#eeeeea', { porch: 'portico' }) }],
  // Pale blue-green house under tan-brown shingles (1185).
  [506617548, { street: 'Third Street', camera: [-144.96, 2159.39], views: [1185],
    style: seen('#b6c4c1', '#94826d', '#eeeeea') }],
  // White lap storey-and-a-half under a grey-brown gable, a small stoop (1198, 0397).
  [430307032, { street: 'Second Street', camera: [-264.7, 2252.47], views: [1198, 397],
    style: seen('#e7e5dd', '#6f6963', '#eeeeea', { form: 'one-and-half', porch: 'stoop' }) }],
  // Tan lap house with a green steel roof, dark window trim and a brick chimney, long side to the trees, and a low flat
  // room at its north-east corner (1312, 1295, 1296). The mapped outline ran east-west across its north end; this one
  // follows the roof in the LiDAR and the 2024 tiles.
  [2067447, { street: 'Second Street', camera: [-14, 2244.73], views: [1312, 1295, 1296],
    parts: [box([22.4, 2258.2], [31.8, 2274.4], 235.383, 3.2, 5.4, 'gable', 'ns'), box([31.8, 2255.8], [36, 2262], 235.383, 2.4, 2.8, 'shed', 'ns')],
    extra: { height: 3.2, ridge: 5.4, poly: [[22.4, 2258.2], [31.8, 2258.2], [31.8, 2255.8], [36, 2255.8], [36, 2262], [31.8, 2262], [31.8, 2274.4], [22.4, 2274.4]] },
    style: seen('#b9ae96', '#4c7a66', '#4a4138', { chimney: 'brick', ...metal }) }],
  // Charcoal ribbed steel building with a stepped parapet toward Washington Street (1347).
  [272299831, { street: 'Second Street', camera: [179.26, 2242.35], views: [1347], from: 'house', kind: 'commercial', storeys: 1,
    parts: [box([184.9, 2281.2], [189.2, 2304.2], 237.752, 4.9, 4.9, 'flat', 'ns'), box([189.2, 2281.2], [197.5, 2304.2], 237.752, 3.8, 3.8, 'flat', 'ns')],
    extra: { height: 4.9, ridge: 4.9 },
    style: seen('#4b4747', '#6d6a68', '#4b4747', { form: 'commercial', wall: 'metal', ...metal }) }],
  // White stuccoed shop with a dark awning, beyond the blue restaurant (1349).
  [184998395, { street: 'Second Street', camera: [252.26, 2246.2], views: [1349], from: 'house', kind: 'commercial', storeys: 1,
    style: { ...seen('#e6e5df', '#d8d9d8', '#e6e5df', { form: 'commercial', wall: 'stucco' }), wallColour: '#3a5290', roofColour: '#8b8680', wall: 'siding' },
    parts: sections(-1.579, 237.47, [300.56, 2260.2, 7.3, 11.6, 3.6, 4.9, 'gable', 'd'], [300.5, 2253.75, 7.2, 1.1, 5.5, 5.5, 'flat', 'w', { stepWalls: true }]),  }],
  // Long white mobile home, dark grey roof, dark shutters (0438, 1228).
  [1054931432, { street: 'Hickory Street', camera: [-131.35, 2387.66], views: [438, 1228],
    style: seen('#e7e6df', '#53575a', '#eeeeea', { form: 'mobile', shutters: '#34383c' }) }],
  // Weathered white lap garage under vines, grey-tan shingles, a pale blue-green panelled door (1252, 1250).
  [669493359, { street: 'Cherry Street', camera: [51.67, 2409.87], views: [1252, 1250],
    style: shedGarage('#d9d8cf', '#8d8779', '#dedcd3', '#b9cfca') }],
];

const gone = [
  // Open lawn between the grey Victorian and the porch house, from three sides (1154, 1149, 1158, June 2026).
  [757791078, { views: [1154, 1149, 1158], seen: 'lawn', at: [-68.12, 1903.39] }],
  // Concrete and gravel beside the fuel stop, only the small blue kiosk at its south edge (1307, 1301, May 2026).
  [915922233, { views: [1307, 1301], seen: 'paved lot', at: [104.16, 2281.79] }],
];

const pass = photoPass({ name: 'Midwest homes (round four)', homes, light, gone });
export const dec21bMidwestPass = { ...pass, finish(course) { pass.finish(course); finishMidwestSites(course); } };
