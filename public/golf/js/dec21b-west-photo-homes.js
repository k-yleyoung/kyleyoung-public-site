// Round four: west buildings matched to the street photos, one by one.
// Full fits stand within 39 m of the camera; light rows are seen from farther off or partly hidden, so they carry
// only what the photo shows. Ids fitted or listed by earlier modules (1606882406, 428684132) are left to them.
import { photoPass, sash, door, drain, porch, bush, siding, brick, base, overhead, man, vent, gableLight, stack,
  wainscot, frame, at } from './photo-kit.js';
import { sections } from './photo-kit.js';

const WHITE = '#eeeeea', TRIM = '#f1f0eb';
// Roof sections in the building's own frame (metres from its box centre, u to the viewer's right, v to the front).
const roofs = (cx, cz, F, datum, rows) => { const part = frame(cx, cz, F, datum); return rows.map(r => part(...r)); };
const wall = (face, u0, u1, y0, y1, colour, material = 'siding') => ({ kind: 'cladding', face, u0, u1, y0, y1, colour, material });
const glass = (u, w, y, h, face = 'front', panes = [1, 1], frameColour = '#3b3532') =>
  ({ kind: 'window', u, w, y, h, face, panes, frame: frameColour });
// What the photo shows of upkeep; without it the wear is picked from the id.
const seen = (style, condition = 'good') => ({ ...style, condition });
// applyStreetFit glazes every door without a panel of its own; `man` asks for a plain steel leaf (glazedPanel: null).
const solidDoors = ([id, row]) => [id, { amend: f => f.kind === 'door' && f.glazedPanel === null ? { glazedPanel: null } : null, ...row }];

const homes = [
  // First Baptist Church: long two-storey brown-brick wing with a deep flat-looking eave, a gabled brick pier with a diamond
  // light, a band of upper windows over white panels, brick fins between dark lights, and a canopy on brick piers (0916).
  [961, { street: 'Edgewood Dr', camera: [-715.92, 1235.17], views: [916],
    style: seen(brick('#86705a', '#8a7a6c', '#6b564b', { windows: 'mixed', roof: 'hip', porch: 'none', garage: { type: 'none' }, chimney: 'none', shutters: null })),
    fit: { noSign: true, parts: roofs(-777.3, 1226.5, Math.PI / 2, 235.5, [
      [4.4, 22.2, -47.5, 39.6, 6.6, 8.1, 'hip', 'v'], [20.4, 26.5, -31.6, -8.8, 5.6, 5.6, 'flat', 'v'],
      [-26.6, 5, 18.9, 40.9, 6.5, 10.8, 'gable', 'u'], [-17.8, 4.5, -9.9, 7.4, 6.2, 8.8, 'hip', 'u'],
      [.2, 5, 34, 40.9, 6.5, 9.2, 'gable', 'v'],
      [6, 11.3, 39.4, 47.6, 3.3, 3.5, 'flat', 'v', { roofColour: '#7d6a5d', open: { postWidth: .85, colour: '#86705a' } }]]) },
    add: [glass(.47, 1.7, .5, 2.3, 'front', [2, 1]), glass(.47, 1.7, 3.5, 2.3, 'front', [2, 1]), wall('front', .453, .487, 2.85, 3.45, WHITE),
      glass(.33, 1.7, .5, 2.3, 'front', [2, 1]), glass(.33, 1.7, 3.5, 2.3, 'front', [2, 1]), wall('front', .313, .347, 2.85, 3.45, WHITE),
      glass(.19, 1.7, .5, 2.3, 'front', [2, 1]), glass(.19, 1.7, 3.5, 2.3, 'front', [2, 1]), wall('front', .173, .207, 2.85, 3.45, WHITE),
      ...[0, 1, 2, 3, 4, 5].map(i => glass(.629 + .0144 * i, .68, 3.75, 1.45)), wall('front', .622, .708, 2.65, 3.7, WHITE),
      { ...door(.655, '#4a4340', .3), w: 1.7 }, glass(.63, .9, .3, 2),
      ...[.735, .764, .793, .822, .851, .88].map(u => glass(u, .75, 3.55, 2.5)),
      ...[.75, .793, .836, .88].map(u => glass(u, .75, .35, 1.9))] }],
  // Red-brick house whose garage end faces Westview: white-sided gable with three small lights over a brick base,
  // white overhead door, long white awning on red posts, and a taller east wing (0717, 0720).
  [627783948, { street: 'Westview', camera: [-946.54, 1703.96], views: [717, 720],
    style: seen(brick('#90664f', '#8b7d74', TRIM, { wall2: { material: 'siding', colour: '#a33f31', where: 'gables' }, porch: 'none' })),
    fit: { ...base(.12), parts: roofs(-922.09, 1678.51, -.0057, 225.9, [
      [-3.2, 11.2, -4.4, 5, 2.65, 4.1, 'gable', 'u'], [-11.2, -3.2, -4.2, 7.6, 3.6, 5.1, 'gable', 'u'],
      [-3.7, 5, -7.6, -4.4, 2.35, 2.5, 'flat', 'u', { roofColour: '#e9e9e4', open: { postWidth: .13, colour: '#e9e9e4', between: 2 } }]]) },
    add: [wall('right', .17, .79, .85, 2.6, WHITE), ...[.35, .49, .63].map(u => sash(u, .75, null, 1.2, .85, 'right')),
      { ...overhead(.13, 3.7, 2.1, 'back', TRIM), windows: 5 }, drain(.02, 'back'),
      { ...sash(.36, .95, null, .85, 1.25, 'back') }, { ...man(.45, 'back', '#e6e3da') },
      { ...sash(.55, .95, null, .85, 1.25, 'back') },
      stack(at(-922.09, 1678.51, -.0057)(7.2, .4), 225.9, 4.75, '#90664f', 1.1, .6)] }],
  // A garage, not a house: pale grey lap, two wide overhead doors, a white side door and one shuttered window (0467, 0934).
  [252589620, { street: 'Jennings Pl', camera: [-926.75, 1972.10], views: [467, 934, 466], from: 'house', kind: 'garage',
    style: seen(siding('#d6d7d3', '#8a837c', TRIM)),
    fit: { ...base(.1), blankFaces: ['back'] },
    add: [{ ...overhead(.27, 3.3, 2.05, 'front', '#cfd0cb'), straps: true }, { ...overhead(.72, 4.7, 2.05, 'front', '#cfd0cb'), straps: true }, drain(.985),
      man(.84, 'left', TRIM), sash(.43, 1.25, '#6b5a58', .95, 1.05, 'left'),
      man(.25, 'right', '#7d6f62'), sash(.62, .85, '#6b5a58', .95, 1.05, 'right')] }],
  // Raised ranch in grey-tan siding: two white tuck-under garage doors with brick between, windows above, broad brick chimney,
  // white stair rail at the left (0473, 0476).
  [1759821084, { street: 'Hillcrest St', camera: [-1079.80, 2292.37], views: [473, 476],
    style: seen(siding('#93948b', '#7d6a5e', '#ddd9cd', { form: 'ranch', porch: 'none' })),
    fit: { ...base(.1), blankFaces: ['right'] },
    add: [overhead(.63, 2.75, 2.05, 'front', TRIM), overhead(.865, 2.75, 2.05, 'front', TRIM), wainscot('front', .54, .995, 2.05, '#83594a'),
      { ...sash(.865, 1.5, null, 2.55, 1.2), panes: [2, 1] }, { ...sash(.63, 1.5, null, 2.55, 1.2), panes: [2, 1] },
      sash(.4, 1.1, null, 2.55, 1.2), sash(.4, .9, null, .95, .9), door(.17, '#6d4a3a'), sash(.07, .9, null, 2.55, 1.2),
      porch(.08, .26, 1.5, 'none', 0, { railing: true, railPattern: 'picket', colour: TRIM, deckColour: '#a9a59c' }), drain(.985),
      stack(at(-1055.24, 2271.52, -Math.PI / 2)(-.6, .3), 224.5, 7.75, '#8a5a48', 1.7, .7)] }],
  // Tan-yellow brick ranch, red-brown hip roof, a white garage door right of centre and a tall picture window (0782, 0783).
  [123306282, { street: 'Clark St', camera: [-806.54, 2282.59], views: [782, 783],
    style: seen(brick('#bda47a', '#7c685c', '#e0d2b4', { porch: 'none' })), fit: { ...base(.12) },
    add: [{ ...sash(.445, 2.6, null, .45, 1.6), panes: [5, 1] }, overhead(.79, 2.5, 2.05, 'front', TRIM), door(.235, TRIM, .5),
      wainscot('front', .172, .36, .75, '#8d6148'), sash(.2, .85, null, .95, 1.05, 'right'), sash(.6, .85, null, .95, 1.05, 'right')],
    planting: [bush(.45, 1.4, .35), bush(.62, .8, .4)] }],
  // Cream lap ranch on a high concrete base: brown hip roof, garage door at the far end, dark shutters (0374, 0450).
  [1960233433, { street: 'Magnolia St', camera: [-2497.93, 1636.56], views: [374, 450],
    style: seen(siding('#ece5cf', '#85694f', TRIM, { porch: 'none' })),
    fit: { ...base(.55, '#a7a29a'), parts: roofs(-2483.89, 1612.7, -1.8282, 229.04, [[-6.65, 6.65, -5.55, 5.55, 2.95, 4.85, 'hip', 'u']]) },
    add: [overhead(.105, 2.4, 2.05, 'front', TRIM), door(.27, '#5d4636'), { ...sash(.49, 1.8, '#4a4038', .45, 1.55), panes: [3, 1] },
      sash(.69, .85, '#4a4038', .95, 1.05), sash(.865, .95, '#4a4038', .95, 1.05), drain(.985),
      sash(.41, 1, null, .95, 1.1, 'right'), { ...sash(.81, 1.7, null, .85, 1.25, 'right'), panes: [2, 1] }],
    planting: [bush(.55, 1.3, .5), bush(.78, 1.6, .5)] }],
  // White lap house with crossing low gables, dark red-brown shutters and a broad brick chimney at the inside corner (0932, 0504).
  [1065162055, { street: 'Jennings Ave', camera: [-926.43, 2019.68], views: [932, 504],
    style: seen(siding('#ecebe6', '#aaacad', TRIM, { porch: 'none' })),
    fit: { ...base(.3), parts: roofs(-940.5, 2040.33, 1.5456, 226.9, [
      [-6.25, 2.3, -7.2, 7.2, 3.25, 4.5, 'gable', 'v'], [2.3, 6.4, -7.2, 1.5, 3.25, 4.2, 'gable', 'u']]) },
    add: [sash(.13, .95, '#4a3434', .8, 1.3), sash(.56, 1.4, '#4a3434', .8, 1.3), man(.79, 'front', TRIM), { ...sash(.91, .95, null, 1.6, .45), panes: [2, 1] },
      sash(.145, 1.35, '#4a3434', .8, 1.25, 'right'), sash(.77, 1.6, '#4a3434', .8, 1.25, 'right'),
      sash(.3, .9, '#4a3434', .8, 1.25, 'left'), sash(.58, .9, '#4a3434', .8, 1.25, 'left'), sash(.84, .9, '#4a3434', .8, 1.25, 'left'),
      stack(at(-940.5, 2040.33, 1.5456)(1.1, .2), 226.9, 5.35, '#8c4f3e', 1.35, .8)] }],
  // Tan garage end, a long shaded brick entry front and a cream-sided right wing with one window, red-brown hip roof (0615).
  [559710256, { street: 'Crescent Dr', camera: [-795.75, 2446.96], views: [615],
    style: seen(siding('#ddd0b4', '#93735e', '#e8dfcd', { porch: 'none' })), fit: { ...base(.15) },
    add: [wall('front', 0, .72, 0, 3.4, '#c0a078', 'brick'), overhead(.165, 4.5, 2.1, 'front', '#e3d8c1'),
      { ...sash(.4, 1.8, null, .7, 1.45), panes: [2, 2] }, sash(.55, 1, null, .85, 1.25), door(.69, TRIM, .3), sash(.86, .95, null, 1.15, 1), drain(.985)],
    planting: [bush(.8, 1.7, .5, '#6f8a3c')] }],
  // Red-brick house, one and a half storeys: crossing steep gables with white-shuttered lights and a lower north wing (0776).
  [1531150944, { street: 'Boehner Pl', camera: [-1389.30, 1774.43], views: [776], storeys: 1.5,
    style: seen(brick('#977058', '#b9b7b2', TRIM, { storeys: 1.5, porch: 'none' })),
    fit: { ...base(.2), parts: roofs(-1409.16, 1735.74, 1.5465, 221.9, [
      [-10, 0, -4.95, 4.95, 3.6, 6.5, 'gable', 'v'], [-10, -5, -4.95, 1, 3.6, 6.45, 'gable', 'u'], [0, 10, -4.95, 4.95, 2.9, 5, 'gable', 'u']]) },
    add: [{ ...gableLight(.3, 1, 3.7, 1, 'left'), shutters: '#efeee9' }, sash(.13, .95, '#efeee9', 1.2, 1, 'left'), sash(.72, .95, '#efeee9', 1.2, 1, 'left'),
      { ...gableLight(.25, 1, 3.75, 1), shutters: '#efeee9' }, sash(.15, 1.1, '#efeee9', .8, 1.35), sash(.36, 1.1, '#efeee9', .8, 1.35),
      sash(.58, 1.1, null, .8, 1.35), door(.72, '#f0efe9', .4), sash(.88, 1.6, null, .7, 1.4),
      porch(.67, .77, 1.3, 'gable', 2, { colour: TRIM, postWidth: .13 })],
    planting: [bush(.2, 1.7, .9), bush(.45, 1.5, .9), bush(.86, 1.6, .8)] }],
  // Two-storey grey lap gable with white shutters, a low white garage at the left and a white-railed ramp (0540, 0539).
  [1718409090, { street: 'Grandview Ave', camera: [-1289.05, 1966.93], views: [540, 539], storeys: 2,
    style: seen(siding('#9b9fa3', '#8d8f92', TRIM, { storeys: 2, form: 'two-storey', porch: 'none' })),
    fit: { ...base(.2), parts: roofs(-1303.11, 1982.58, 1.602, 217.84, [
      [-3, 4.3, -4.7, 4.6, 5, 6.4, 'gable', 'v'], [-7.8, -3, -2.3, 4.6, 2.9, 3.7, 'gable', 'u'], [4.3, 7.8, -4.7, 4.6, 4.6, 5.8, 'gable', 'u']]) },
    add: [wall('front', 0, .305, 0, 2.9, '#e9e8e3'), overhead(.16, 2.9, 2.05, 'front', TRIM), sash(.44, .95, '#f0f0ec', 3.05, 1.2), sash(.67, .95, '#f0f0ec', 3.05, 1.2),
      vent(.542, 5.1), door(.42, '#7a3b34', .4), sash(.64, 1.1, null, .7, 1.2), sash(.88, 1, '#f0f0ec', 2.9, 1.2),
      sash(.25, .95, '#f0f0ec', 2.9, 1.2, 'right'), sash(.7, .95, '#f0f0ec', 2.9, 1.2, 'right'),
      porch(.33, .76, 1.7, 'none', 0, { railing: true, railPattern: 'picket', colour: TRIM, deckColour: '#b9b5ac' })],
    planting: [bush(.35, 1.1, .45, '#b45d6b', 2.4), bush(.85, 1.6, .9)] }],
];
const light = [
  // Tan metal outbuilding with a low gable, white trim.
  [73465578, { street: 'Northwood Terrace', camera: [-1191.30, 1218.69], views: [735, 880, 877], from: 'house', kind: 'garage',
    style: { wall: 'metal', wallColour: '#d3cdbd', roofColour: '#8a8178', trim: '#f1f0eb', condition: 'good' } }],
  // White siding under a grey gable, seen from the yard side.
  [402836991, { street: 'Edgewood Dr', camera: [-715.92, 1235.17], views: [914],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#7d7a76', trim: '#f0efea', form: 'ranch', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Pale grey-white siding side wall under a charcoal hip roof.
  [1958985733, { street: 'Shy Dr', camera: [-2219.14, 1569.54], views: [411], roofType: 'hip',
    style: { wall: 'siding', wallColour: '#e9e9e5', roofColour: '#5f6067', roof: 'hip', trim: '#f0efea', form: 'ranch', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Tan siding, grey-brown roof, small white-post porch at the left.
  [47778174, { street: 'Webster St', camera: [-656.61, 1646.79], views: [56],
    style: { wall: 'siding', wallColour: '#c4bab0', roofColour: '#8a837b', trim: '#f1f0eb', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', porchPosts: '#f1f0eb', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Slate siding with white trim, crossing grey-brown gables, a vented blank gable end, brick chimney.
  [1675748978, { street: 'Westview', camera: [-946.54, 1703.96], views: [718],
    parts: roofs(-962.98, 1735.79, 2.8469, 223.7, [[-6.5, 5.7, -3.3, 6.2, 2.75, 4.3, 'gable', 'u'], [.4, 5.7, -6.5, 0, 2.75, 4, 'gable', 'v']]),
    style: { wall: 'siding', wallColour: '#6d7678', roofColour: '#8e8a86', roof: 'gable', trim: '#f0efea', form: 'ranch', shutters: null, chimney: 'brick', chimneySide: 'centre', dormers: { count: 0 }, condition: 'good' } }],
  // Red-brown brick corner house under a grey-brown hip roof.
  [583071521, { street: 'Highland Ave', camera: [-770.89, 1705.04], views: [610],
    style: { wall: 'brick', wallColour: '#91694a', roofColour: '#8d8378', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, low gable over a recessed entry at the left.
  [605372570, { street: 'Jackson St', camera: [-640.49, 1747.49], views: [49],
    style: { wall: 'siding', wallColour: '#ebe9e1', roofColour: '#8f8a83', trim: '#f0efea', form: 'ranch', doorPos: 'left', garage: { type: 'none' }, porch: 'recessed', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Tan house, brown hip roof with a broad brick chimney; two tan garage doors at the right end.
  [1708315507, { street: 'Irvin Pl', camera: [-1017.25, 1910.05], views: [895, 896, 48],
    style: { wall: 'siding', wallColour: '#aea292', roofColour: '#a08f83', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 2, side: 'right', faces: 'street', colour: '#cdbfae' }, porch: 'stoop', shutters: null, chimney: 'brick', dormers: { count: 0 }, condition: 'good' } }],
  // Pale blue-grey siding, grey gable roof, behind a board fence.
  [1544231432, { street: 'Irvin Pl', camera: [-1017.25, 1910.05], views: [893, 894],
    style: { wall: 'siding', wallColour: '#dde3e2', roofColour: '#8f8f8c', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Tan siding wing and red-brown brick front, tan garage door at the right.
  [1559213780, { street: 'Hillcrest St', camera: [-1079.80, 2292.37], views: [475, 476],
    style: { wall: 'siding', wallColour: '#b3a68e', wall2: { material: 'brick', colour: '#836248', where: 'accent' }, roofColour: '#7a6a5c', trim: '#d9cfbb', form: 'bungalow', garage: { type: 'attached', doors: 1, side: 'right', faces: 'street', colour: '#cbbda2', wide: true }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, pale roof, garage with a row of lights at the left, dark green shutters.
  [607948727, { street: 'Clark St', camera: [-806.54, 2282.59], views: [783, 784],
    style: { wall: 'siding', wallColour: '#e9e7dd', roofColour: '#c9cac6', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'left', faces: 'street', colour: '#eceadf', wide: true }, porch: 'stoop', shutters: '#55665c', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Brown brick, grey hip roof, tan double garage door with arched lights at the right.
  [964338902, { street: 'Clark St', camera: [-806.54, 2282.59], views: [784],
    style: { wall: 'brick', wallColour: '#796249', roofColour: '#8a8782', trim: '#ddd3bd', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'right', faces: 'street', colour: '#cdbd98', wide: true }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, grey hip roof, white garage doors with arched lights in the right side wall, dark shutters.
  [1061500244, { street: 'Southwest Dr', camera: [-882.69, 2353.98], views: [511, 512],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#9b9a98', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 2, side: 'right', faces: 'side', colour: '#f1f0eb' }, porch: 'stoop', shutters: '#3a4340', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Cream siding over a lower level, dark green shutters, grey gable roof.
  [810379664, { street: 'Clark St', camera: [-806.54, 2282.59], views: [782, 781],
    style: { wall: 'siding', wallColour: '#e6e4dc', roofColour: '#8c8a86', trim: '#f0efea', form: 'raised-ranch', garage: { type: 'none' }, porch: 'stoop', shutters: '#2f4a3a', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Pale blue-grey siding, grey gable roof, white garage at the left end.
  [552023762, { street: 'Crescent Dr', camera: [-795.75, 2446.96], views: [618, 615],
    style: { wall: 'siding', wallColour: '#dfe4e6', roofColour: '#8a8e90', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'left', faces: 'street', colour: '#f1f0eb' }, porch: 'stoop', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Grey siding, white trim, dark grey gable roof with a round gable vent.
  [77046945, { street: 'Northwood Terrace', camera: [-1191.30, 1218.69], views: [734],
    style: { wall: 'siding', wallColour: '#8f9296', roofColour: '#6c6d70', trim: '#f1f0eb', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: '#e9e9e5', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White one-and-a-half storey house, shed dormer, brick chimney on the right.
  [755342059, { street: 'Edgewood Dr', camera: [-715.92, 1235.17], views: [915], storeys: 1.5,
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#77736e', trim: '#f0efea', storeys: 1.5, garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'brick', chimneySide: 'right', dormers: { count: 1, style: 'shed' }, condition: 'good' } }],
  // Long pale brick house, pinkish-brown roof, stone chimney.
  [72884685, { street: 'Sunset Ave', camera: [-1092.43, 1386.09], views: [354, 353], roofType: 'hip', extra: { front: 2.7464 },
    style: { wall: 'brick', wallColour: '#a29a75', roofColour: '#9c8b7c', roof: 'hip', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'stone', dormers: { count: 0 }, condition: 'good' } }],
  // Brown brick, grey hip roof, white-railed porch.
  [1808837827, { street: 'Belair Dr', camera: [-2400.80, 1495.62], views: [160], roofType: 'hip',
    style: { wall: 'brick', wallColour: '#897458', roofColour: '#85817c', roof: 'hip', trim: '#f1f0eb', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', porchPosts: '#f1f0eb', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Pale yellow siding with brick, dark grey hip roof, tan stone chimney.
  [72299359, { street: 'Hoyt Dr', camera: [-1427.37, 1476.08], views: [644, 647],
    style: { wall: 'siding', wallColour: '#e3d9b0', wall2: { material: 'brick', colour: '#997c56', where: 'lower' }, roofColour: '#6f7175', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', chimney: 'stone', dormers: { count: 0 }, condition: 'good' } }],
  // Grey-tan siding, grey roof, white-railed recessed porch; garage door at the left.
  [73037122, { street: 'Sunset Ave', camera: [-1092.43, 1386.09], views: [353], extra: { front: 1.5743 },
    style: { wall: 'siding', wallColour: '#b3aea1', roofColour: '#77736f', trim: '#f1f0eb', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'left', faces: 'street', colour: '#e9e6dc' }, porch: 'recessed', porchPosts: '#f1f0eb', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Long red brick ranch, brown hip-ended roof, broad picture windows, low planting.
  [79511447, { street: 'Sunset Ave', camera: [-1092.43, 1386.09], views: [351, 352], roofType: 'hip', extra: { front: -0.4394 },
    style: { wall: 'brick', wallColour: '#a66d46', roofColour: '#8f7b70', roof: 'hip', trim: '#d8cdbd', form: 'ranch', windows: 'picture', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding with white overhead doors behind the front house.
  [223085462, { street: 'State St', camera: [-800.61, 1459.21], views: [743, 744],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#8a8885', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 2, side: 'left', faces: 'street', colour: '#f1f0eb' }, porch: 'stoop', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Grey-tan vertical boards, brown hip roof, brick chimney, white garage door at the right.
  [2042194675, { street: 'Sunnyview Dr', camera: [-2600.07, 1578.11], views: [489, 249], roofType: 'hip', extra: { front: 1.5363 },
    style: { wall: 'wood', wallColour: '#8f8d80', roofColour: '#87807a', roof: 'hip', trim: '#dcd6c8', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'right', faces: 'street', colour: '#f1f0eb', wide: true }, porch: 'stoop', shutters: null, chimney: 'brick', dormers: { count: 0 }, condition: 'good' } }],
  // Brown brick, grey-brown roof, white garage doors at the left.
  [1946110784, { street: 'Sunnyview Dr', camera: [-2600.07, 1578.11], views: [489, 486],
    style: { wall: 'brick', wallColour: '#7e6a4d', roofColour: '#9a8674', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'left', faces: 'street', colour: '#f1f0eb', wide: true }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Cream board siding and red brick front, grey gable roof with a small cupola.
  [2011781359, { street: 'Summit Dr', camera: [-2507.87, 1570.17], views: [452, 451], extra: { front: 1.5500 },
    style: { wall: 'siding', wallColour: '#ece3cd', wall2: { material: 'brick', colour: '#966449', where: 'lower' }, roofColour: '#8d8e90', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: '#5c4a42', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Orange-red brick, brown hip roof, white garage door at the right of the driveway end.
  [1931403806, { street: 'Summit Dr', camera: [-2507.87, 1570.17], views: [452],
    style: { wall: 'brick', wallColour: '#a66e46', roofColour: '#9a7a68', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'right', faces: 'street', colour: '#f1f0eb' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Grey-tan siding, brown hip roof, long low front behind trees.
  [1963248242, { street: 'Belair Dr', camera: [-2400.80, 1495.62], views: [160, 159], extra: { front: 1.4357 },
    style: { wall: 'siding', wallColour: '#a19a8e', roofColour: '#948577', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'recessed', shutters: '#4c4640', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding on two levels, dark shutters, brown hip roof.
  [1969428180, { street: 'Fairlane Dr', camera: [-2421.12, 1597.54], views: [209], roofType: 'hip',
    style: { wall: 'siding', wallColour: '#ecebe7', roofColour: '#837568', roof: 'hip', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: '#35322f', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Brick front with tan siding ends, warm brown hip roof.
  [1976836312, { street: 'Fairlane Dr', camera: [-2421.12, 1597.54], views: [209], roofType: 'hip',
    style: { wall: 'siding', wallColour: '#a8a390', roofColour: '#93755e', roof: 'hip', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Brown brick, charcoal roof, front porch.
  [1858269187, { street: 'Belair Dr', camera: [-2400.80, 1495.62], views: [158], roofType: 'hip',
    style: { wall: 'brick', wallColour: '#7c6e51', roofColour: '#6a6c70', roof: 'hip', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'recessed', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Mid-blue siding, white trim, dark shutters, grey-brown roof.
  [1937608537, { street: 'Jansen St', camera: [-1518.61, 1538.53], views: [578], roofType: 'hip',
    style: { wall: 'siding', wallColour: '#7f97b2', roofColour: '#8f8a84', roof: 'hip', trim: '#f1f0eb', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: '#2f2f33', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Tan siding, small gable-front garage with a tan door at the left, brick chimney.
  [1875138719, { street: 'Jansen St', camera: [-1518.61, 1538.53], views: [578],
    style: { wall: 'siding', wallColour: '#a39a8a', roofColour: '#8a7a6c', trim: '#cfc6b4', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'left', faces: 'street', colour: '#8f8069' }, porch: 'stoop', shutters: null, chimney: 'brick', dormers: { count: 0 }, condition: 'good' } }],
  // Dark tan siding under a low grey roof, facing Hoyt.
  [1731479171, { street: 'Hoyt Dr', camera: [-1427.37, 1476.08], views: [645, 646], roofType: 'hip', extra: { front: -0.0063 },
    style: { wall: 'siding', wallColour: '#837c72', roofColour: '#9a958f', roof: 'hip', trim: '#b4aca0', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Brown brick, grey-brown roof, white porch posts.
  [1930314063, { street: 'Sunnyview Dr', camera: [-2600.07, 1578.11], views: [486, 487],
    style: { wall: 'brick', wallColour: '#917a58', roofColour: '#8a7f78', trim: '#f1f0eb', form: 'ranch', garage: { type: 'none' }, porch: 'recessed', porchPosts: '#f1f0eb', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Grey-tan brick, wide grey hip roof.
  [1902553804, { street: 'Magnolia St', camera: [-2497.93, 1636.56], views: [372, 373], roofType: 'hip',
    style: { wall: 'brick', wallColour: '#9ca07f', roofColour: '#8f8d8a', roof: 'hip', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'right', faces: 'street', colour: '#cfc6b4', wide: true }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Tan siding, brown roof; the tall garage bay beside it belongs to the neighbour.
  [1922945342, { street: 'Glenwood Dr', camera: [-2288.62, 1627.18], views: [288],
    style: { wall: 'siding', wallColour: '#b5ab98', roofColour: '#8f8075', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Blue-grey siding, mostly behind trees.
  [1643927067, { street: 'Boehner Pl', camera: [-1389.30, 1774.43], views: [776],
    style: { wall: 'siding', wallColour: '#93a2a8', roofColour: '#8d8a86', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Cream siding, brown gable roof.
  [1687481369, { street: 'Westview', camera: [-946.54, 1703.96], views: [719, 718],
    style: { wall: 'siding', wallColour: '#e6e1d4', roofColour: '#9c8c82', trim: '#f0efea', form: 'ranch', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, pale grey hip roof.
  [207453797, { street: 'Westview', camera: [-946.54, 1703.96], views: [717],
    style: { wall: 'siding', wallColour: '#ecedec', roofColour: '#a8abad', trim: '#f0efea', form: 'ranch', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, black shutters, grey-tan gable roof.
  [497275019, { street: 'Highland Ave', camera: [-770.89, 1705.04], views: [607],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#a09c98', trim: '#f0efea', form: 'ranch', shutters: '#26282b', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Pale yellow siding, one and a half storeys, dark green shutters, brown roof.
  [535684499, { street: 'Webster St', camera: [-656.61, 1646.79], views: [56], storeys: 1.5,
    style: { wall: 'siding', wallColour: '#ddd0a8', roofColour: '#8a7a70', trim: '#f0efea', storeys: 1.5, garage: { type: 'none' }, porch: 'stoop', shutters: '#2b3530', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, low roof, garage opening at the right.
  [1038534527, { street: 'Jackson St', camera: [-640.49, 1747.49], views: [52],
    style: { wall: 'siding', wallColour: '#e8e8e4', roofColour: '#8c8a88', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'right', faces: 'street', colour: '#e6e6e2' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Pale sage siding, brown trim, low gable roof.
  [1752690989, { street: 'Boehner Pl', camera: [-1389.30, 1774.43], views: [774, 773],
    style: { wall: 'siding', wallColour: '#dfe3da', roofColour: '#8a8580', trim: '#7d6c5c', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, brown-grey hip roof, single white garage door, wooden steps.
  [1559170446, { street: 'Clay St', camera: [-1180.26, 1860.07], views: [430],
    style: { wall: 'siding', wallColour: '#ebeae5', roofColour: '#8d837c', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'right', faces: 'street', colour: '#f1f0eb' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, garage at the left of the front, white-post porch on the right.
  [1586661575, { street: 'Clay St', camera: [-1180.26, 1860.07], views: [428],
    style: { wall: 'siding', wallColour: '#f0f0ec', roofColour: '#8f8e8c', trim: '#f1f0eb', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'left', faces: 'street', colour: '#f1f0eb' }, porch: 'portico', porchPosts: '#f1f0eb', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, grey roof, railed porch on the right.
  [466359308, { street: 'Jackson St', camera: [-640.49, 1747.49], views: [51, 52],
    style: { wall: 'siding', wallColour: '#ecebe7', roofColour: '#9a9a9a', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Grey siding, brown roof.
  [1571452662, { street: 'Grandview Ave', camera: [-1289.05, 1966.93], views: [541],
    style: { wall: 'siding', wallColour: '#a9a7a2', roofColour: '#8a7462', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding with a steep front gable and brick wainscot, white garage door at the left.
  [1514765898, { street: 'Grandview Ave', camera: [-1289.05, 1966.93], views: [538, 541],
    style: { wall: 'siding', wallColour: '#eeeeea', wall2: { material: 'brick', colour: '#997e5d', where: 'lower' }, roofColour: '#8d8178', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'left', faces: 'street', colour: '#f1f0eb' }, porch: 'stoop', shutters: null, chimney: 'none', frontGable: true, dormers: { count: 0 }, condition: 'good' } }],
  // White siding, black shutters, grey gable roof, small brick chimney.
  [1651291710, { street: 'Clay St', camera: [-1180.26, 1860.07], views: [428],
    style: { wall: 'siding', wallColour: '#eceded', roofColour: '#7f8285', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: '#26272a', chimney: 'brick', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, very pale roof, brick chimney.
  [1710341933, { street: 'Irvin Pl', camera: [-1017.25, 1910.05], views: [895],
    style: { wall: 'siding', wallColour: '#ecedea', roofColour: '#d5d6d6', trim: '#f0efea', form: 'ranch', chimney: 'brick', dormers: { count: 0 }, condition: 'good' } }],
  // Cream siding, one and a half storeys, small dormer, pale tan roof.
  [1587191372, { street: 'Grandview Ave', camera: [-1289.05, 1966.93], views: [539], storeys: 1.5,
    style: { wall: 'siding', wallColour: '#e6e4dc', roofColour: '#b5b0a8', trim: '#f0efea', storeys: 1.5, garage: { type: 'none' }, porch: 'stoop', chimney: 'none', dormers: { count: 1, style: 'gable' }, condition: 'good' } }],
  // Brown brick, red-brown hip roof, long white-post porch, white garage at the right.
  [1577010822, { street: 'Grandview Ave', camera: [-1289.05, 1966.93], views: [539, 538],
    style: { wall: 'brick', wallColour: '#7c684e', roofColour: '#8a6a5e', trim: '#f1f0eb', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'right', faces: 'street', colour: '#f1f0eb' }, porch: 'full', porchPosts: '#f1f0eb', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Tan siding, grey-brown gable roof, seen from the rear.
  [1766314601, { street: 'Irvin Pl', camera: [-1017.25, 1910.05], views: [895],
    style: { wall: 'siding', wallColour: '#b3aa97', roofColour: '#8d8880', trim: '#f0efea', form: 'ranch', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, small gabled entry, white garage door at the left.
  [1567403041, { street: 'Jennings Pl', camera: [-926.75, 1972.10], views: [467],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#8e8c89', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'left', faces: 'street', colour: '#f1f0eb' }, porch: 'portico', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Tan siding, red-brown roof, brick chimney.
  [1626259057, { street: 'Jennings Ave', camera: [-926.43, 2019.68], views: [934, 933],
    style: { wall: 'siding', wallColour: '#cfc293', roofColour: '#97796a', trim: '#f0efea', form: 'ranch', chimney: 'brick', dormers: { count: 0 }, condition: 'good' },
    parts: sections(-1.6418, 225.26, [-964.75, 1973.18, 16.4, 8.2, 2.8, 4.7], [-967.39, 1977.63, 10.5, 6.3, 2.8, 4.3, 'gable', 'd'], [-967.02, 1970.09, 2.9, 2.7, 2.8, 3.7, 'gable', 'd']),  }],
  // Pale green-white siding, dark green shutters, grey roof.
  [301927336, { street: 'Woodrow Ave', camera: [-761.76, 1958.68], views: [44],
    style: { wall: 'siding', wallColour: '#dfe3dc', roofColour: '#8d8c8a', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: '#2f5a48', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Tan siding, grey-brown hip roof, dark shutters beside a central door.
  [1598304842, { street: 'Rinehart Dr', camera: [-1223.82, 2077.88], views: [855],
    style: { wall: 'siding', wallColour: '#bfb4a3', roofColour: '#8f8880', trim: '#f0efea', form: 'ranch', doorPos: 'centre', garage: { type: 'none' }, porch: 'stoop', shutters: '#3c3a38', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Tan siding, brown hip roof with a white gablet.
  [1679541689, { street: 'Rinehart Dr', camera: [-1223.82, 2077.88], views: [853, 856],
    style: { wall: 'siding', wallColour: '#a89c86', roofColour: '#a39686', trim: '#f0efea', form: 'ranch', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, green shutters, grey hip roof.
  [1722232321, { street: 'Rinehart Dr', camera: [-1223.82, 2077.88], views: [853],
    style: { wall: 'siding', wallColour: '#ecedea', roofColour: '#8f8f8c', trim: '#f0efea', form: 'ranch', frontWindows: 4, garage: { type: 'none' }, porch: 'recessed', shutters: '#3f6a58', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, grey gable roof, front porch and garage facing Rosewood.
  [470808876, { street: 'Rosewood Ln', camera: [-912.84, 2062.84], views: [504], extra: { front: 0.0078 },
    style: { wall: 'siding', wallColour: '#e9e8e4', roofColour: '#8f8e90', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, dark grey roof.
  [393527020, { street: 'Rosewood Ln', camera: [-912.84, 2062.84], views: [502],
    style: { wall: 'siding', wallColour: '#ecedeb', roofColour: '#5b5d62', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Pale sage siding, facing Rosewood.
  [182558651, { street: 'Rosewood Ln', camera: [-912.84, 2062.84], views: [502], extra: { front: -0.0290 },
    style: { wall: 'siding', wallColour: '#b9c4b4', roofColour: '#8b8984', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Tan siding, grey-brown roof, brick chimney.
  [1586535320, { street: 'Hillcrest St', camera: [-1079.80, 2292.37], views: [476],
    style: { wall: 'siding', wallColour: '#c4b8a5', roofColour: '#8b8078', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', chimney: 'brick', dormers: { count: 0 }, condition: 'good' } }],
  // Pale tan siding, brown hip roof, small windows.
  [1728808719, { street: 'Hillcrest St', camera: [-1079.80, 2292.37], views: [476],
    style: { wall: 'siding', wallColour: '#cdbfa6', roofColour: '#8a6a5a', trim: '#f0efea', form: 'ranch', windows: 'small', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Tan siding, grey-tan hip roof, tan garage door.
  [1514645224, { street: 'Garr Field Ave', camera: [-975.81, 2336.59], views: [31, 38],
    style: { wall: 'siding', wallColour: '#b9a58a', roofColour: '#a39a90', trim: '#e4dac6', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'left', faces: 'street', colour: '#d6c7a9', wide: true }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, grey hip roof, brick chimney.
  [607681653, { street: 'Clark St', camera: [-806.54, 2282.59], views: [784],
    style: { wall: 'siding', wallColour: '#ecebe6', roofColour: '#8f8d8b', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', chimney: 'brick', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, brown roof, garage doors at the left, front gable with an arched window and dark shutters.
  [1666982950, { street: 'Virginia Ave', camera: [-1171.00, 2345.30], views: [692, 691],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#8a7468', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 2, side: 'left', faces: 'street', colour: '#e8e4da' }, porch: 'stoop', shutters: '#3a3330', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Pale green-grey siding, wide dark brick chimney.
  [1559828019, { street: 'Hillcrest St', camera: [-1079.80, 2292.37], views: [473, 474],
    style: { wall: 'siding', wallColour: '#c3cdc5', roofColour: '#8b8a86', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'brick', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, brick wainscot, black shutters, brown gable roof.
  [1842449, { street: 'Southwest Dr', camera: [-882.69, 2353.98], views: [513],
    style: { wall: 'siding', wallColour: '#eeeeea', wall2: { material: 'brick', colour: '#746149', where: 'lower' }, roofColour: '#8a7060', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: '#26272a', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Two-storey taupe siding behind evergreens.
  [1545307632, { street: 'Virginia Ave', camera: [-1171.00, 2345.30], views: [690], storeys: 2,
    style: { wall: 'siding', wallColour: '#8a8480', roofColour: '#7a7672', trim: '#f0efea', storeys: 2, garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // White siding, grey roof, dark shutters.
  [648717705, { street: 'Southwest Dr', camera: [-882.69, 2353.98], views: [511],
    style: { wall: 'siding', wallColour: '#ecedea', roofColour: '#8c8c8e', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'stoop', shutters: '#3b4340', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Tan-brown brick, brown hip roof, dark shutters, covered entry.
  [631060476, { street: 'Southwest Dr', camera: [-882.69, 2353.98], views: [510, 511],
    style: { wall: 'brick', wallColour: '#9e936f', roofColour: '#8a7a70', trim: '#f0efea', form: 'ranch', garage: { type: 'none' }, porch: 'recessed', shutters: '#4a433e', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Cream siding, grey-tan hip roof, tan garage at the left, dark shutters.
  [706408272, { street: 'Crescent Dr', camera: [-795.75, 2446.96], views: [616, 617],
    style: { wall: 'siding', wallColour: '#d6cab0', roofColour: '#a69a8c', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'left', faces: 'street', colour: '#d2c4a6' }, porch: 'stoop', shutters: '#3a3a3a', chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
  // Grey siding, low brown roof, single white garage door at the left.
  [229338130, { street: 'Crescent Dr', camera: [-795.75, 2446.96], views: [615, 616],
    parts: roofs(-772.7, 2483.07, -1.5186, 223.9, [[-9.1, 8.9, -6.4, 2.6, 2.8, 4.5, 'gable', 'u'], [-2.3, 8.9, -1, 6.4, 2.8, 4.4, 'gable', 'v']]),
    style: { wall: 'siding', wallColour: '#a9a6a0', roofColour: '#a79f95', roof: 'gable', trim: '#f0efea', form: 'ranch', garage: { type: 'attached', doors: 1, side: 'left', faces: 'street', colour: '#f1f0eb' }, porch: 'recessed', shutters: null, chimney: 'none', dormers: { count: 0 }, condition: 'good' } }],
];
const gone = [];

export const dec21bWestPass = photoPass({ name: 'West homes (round four)', homes: homes.map(solidDoors), light, gone });
