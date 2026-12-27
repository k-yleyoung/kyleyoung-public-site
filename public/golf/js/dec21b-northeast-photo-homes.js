// Round four: northeast buildings matched to the street photos, one by one.
// Photo numbers are in the rows; u runs from the viewer's left while facing each wall.
import { photoPass, siding, brick, steelRoof, sash, door, lamp, drain, porch, bush, base, lights, shut, overhead, man, vent, gableLight, stack, shrub, wainscot, box, frame, at, pair, boards, triple } from './photo-kit.js';
import { churchYard } from './landmark-business-fronts.js';
import { sections } from './photo-kit.js';

const seen = (street, camera, views, style, rest) => ({ street, camera, views, style, ...rest });
// Nothing but walls, windows and a door until the photo shows more.
const bare = { wall2: null, garage: { type: 'none' }, porch: 'none', shutters: null, chimney: 'none', bay: 'none', dormers: { count: 0 } };
const attached = (side, doors, colour, rest) => ({ type: 'attached', side, doors, wide: false, faces: 'street', colour, ...rest });
const own = colour => ({ garage: { type: 'none', colour } });
const metal = (wallColour, roofColour, trim, rest) => ({ wall: 'metal', wallColour, roofColour, trim, roofMaterial: 'metal', ...rest });

const panel = (face, u0, u1, colour, y1 = 3.4, material = 'siding', y0 = -.08) => ({ kind: 'cladding', face, u0, u1, y0, y1, colour, material });
// A flush door with one small light at the top.
const slab = (u, face, colour, w = .95) => ({ ...man(u, face, colour, w), lites: 1 });
const plain = (u, w, y, h, face) => ({ ...sash(u, w, null, y, h, face), panes: [1, 1] });

const wn = frame(1080, 60.7, 2.751, 235.51);   // 827080442
const tw = frame(1085.5, 913.4, .26, 236.6);   // 837400409
const vi = frame(802.6, 763.4, 2.87, 246.65);  // 600596650

// N Washington church roofs as scanned: nave, south wing, east wing.
const nave = [{ c: [674.5, -1825.4], w: 38.5, d: 13.5, eave: 2.8, ridge: 6.5, ridgeDir: 2.79, ridgeAt: [672.88, -1824.86] }, { c: [667.8, -1811.5], w: 16.8, d: 8.5, eave: 3, ridge: 6.3, ridgeDir: 1.22 },
  { c: [688.6, -1818.7], w: 16.3, d: 8.5, eave: 3.2, ridge: 6.3, ridgeDir: 1.22 }].map(p => ({ ...p, angle: 2.79, datum: 245.36, type: 'gable' }));

const mp = frame(304.4, 953.6, .035, 235.8);   // 784
const we = frame(1020, -90, 2.003, 234.87);    // 744659142

const homes = [
  // Long brick ranch under a brown hip roof: two white doors between brick piers at the left, a deep white-post porch with a
  // shuttered window, clipped shrubs along the right end (388, 389).
  [787306155, seen('Hickory Dr', [627.73, 450.98], [388, 389], { ...brick('#94614f', '#83766a', '#efeee8'), roof: 'hip' }, {
    fit: { ...base(.12) },
    add: [overhead(.17, 2.75, 2.1, 'front', '#f0efe9'), overhead(.31, 2.75, 2.1, 'front', '#f0efe9'), porch(.39, .715, 1.9, 'none', 3, { colour: '#efeee8', postWidth: .2 }),
      { ...door(.51, '#6d4a3b', .5), w: .95 }, { ...shut(sash(.655, 1.1, null, .7, 1.3), '#e4e0d4'), panes: [2, 2] }, drain(.722),
      { ...sash(.81, 1.4, null, .8, 1.15), panes: [2, 2] }, { ...sash(.93, 1.1, null, .8, 1.15), panes: [2, 2] }, sash(.35, .9, null, .8, 1.15, 'right'), sash(.7, .9, null, .8, 1.15, 'right')],
    planting: [bush(.735, 1.7, 1.5, '#33472a'), bush(.81, 2, 1.7, '#33472a'), bush(.89, 1.9, 1.6, '#3b5030'), bush(.96, 1.9, 1.9, '#4a6236'), shrub(.12, 2, 1.8, 'right', '#4a6236')],
  })],
  // Raised cottage, sage lap on the gable end over a grey block base, white across the front: glazed door on a small wooden
  // deck, white sashes, black downspout at the corner (765, 766).
  [837400409, seen('12th St', [1059.87, 891.86], [765, 766], siding('#ebeaea', '#a9a6ae', '#f1f1ee'), {
    extra: { front: .26 }, parts: [tw(-5.43, 2.75, -3.62, 3.1, 3.3, 5.2, 'gable', 'u', { continuous: true, ridgeAt: at(1085.5, 913.4, .26)(-1.3, -.26) }),
      tw(2.7, 7.23, .06, 3.1, 3.3, 4.6, 'gable', 'u', { continuous: true, ridgeAt: at(1085.5, 913.4, .26)(5, 1.58) })], fit: { ...base(.9, '#a3a7a6', 'block') },
    add: [panel('right', 0, 1, '#c3d3c4', 4), panel('left', 0, 1, '#c3d3c4', 4), sash(.25, .95, null, .75, 1.45, 'right'), { ...door(.1, '#eeeeea', .3), w: .95 },
      porch(.02, .3, 1.7, 'none', 0, { deckColour: '#b79c78', railing: true, colour: '#b79c78' }), sash(.22, .8, null, .8, 1.2), sash(.55, .9, null, .8, 1.25), sash(.91, .8, null, .8, 1.25),
      { ...drain(.992), colour: '#2b2c2e' }, sash(.5, .9, null, .8, 1.25, 'left')],
  })],
  // Grey-green lap garage on a tall concrete base, one small multi-light sash in the side, white overhead door (2681).
  [727813038, seen('10th St', [972.43, 1114.54], [2681], siding('#83847a', '#55565a', '#d5d8d6'), {
    fit: { ...base(.45, '#8d8a82') },
    add: [overhead(.5, 5, 1.98, 'front', '#eceef0'), { ...sash(.54, .75, null, .15, .85, 'left'), panes: [2, 3] }],
  })],
  // Brick church on N Washington: long nave under a brown standing-seam roof, a tall dark cross-shaped window in the north
  // gable, white side door up its own steps, narrow white windows between white downspouts, two-tier white steeple at the north
  // end of the ridge, a lower wing at the south with dark doors under a flat canopy (3684, 3685, 3686).
  [634868715, seen('N Washington St', [627.9, -1849.41], [3684, 3685, 3686], steelRoof(brick('#9e5a44', '#7d766c', '#efeee9')), {
    kind: 'church', from: 'house', extra: { front: 4.36 },
    parts: [...nave, { c: [669.4, -1839.3], w: 1.1, d: 1.1, angle: 2.79, ridgeDir: 2.79, datum: 245.36, eave: 8.9, ridge: 13, type: 'spire', roofColour: '#f1f1ed' }],
    fit: { noSign: true, floor: 245.5, ...base(.5, '#9e5a44', 'brick'), streetDetails: churchYard() },
    add: [{ ...plain(.554, .75, .3, 5.2, 'left'), panes: [1, 4], frame: '#1f2022', gable: true }, { ...plain(.505, .95, 2.95, .85, 'left'), frame: '#1f2022', gable: true }, { ...plain(.603, .95, 2.95, .85, 'left'), frame: '#1f2022', gable: true },
      slab(.036, 'front', '#f1f1ee'), ...lights('front', [.173, .269, .367, .463], .65, .85, 1.55), drain(.012), drain(.236), drain(.436),
      ...lights('left', [.847, .95], .55, 1.05, .8),
      ...lights('front', [.653, .733], .7, 1.1, 1.35), { ...door(.808, '#26272a', .2), w: 1.8 }, sash(.9, .6, null, 1.1, 1.35),
      porch(.755, .985, 4.6, 'flat', 3, { colour: '#e6e3da', postWidth: .4 }),
      { kind: 'chimney', pos: [669.4, -1839.3], datum: 245.36, height: 7.5, w: 2.5, d: 2.5, material: 'siding', colour: '#eeeeea', capColour: '#eeeeea' },
      { kind: 'chimney', pos: [669.4, -1839.3], datum: 245.36, height: 8.9, w: 1.5, d: 1.5, material: 'siding', colour: '#f1f1ed', capColour: '#f1f1ed' }],
    planting: [shrub(.3, 1.4, .7, 'left', '#5d7534')],
  })],
  // Brick house on Harvest Drive under steep charcoal roofs: the garage end faces the street with an open double bay and a white
  // single door, a small railed porch at its left, three slate-shuttered sashes with white heads in the brick gable (3657).
  [895724688, seen('Harvest Dr', [837.6, -1690.68], [3657], brick('#94705f', '#494b50', '#efeee9'), {
    extra: { front: 4.04 }, fit: { ...base(.15) },
    add: [overhead(.625, 4.8, 2.2, 'back', '#6a6763'), overhead(.868, 2.75, 2.2, 'back', '#f1f1ee'), { ...sash(.425, 1.25, null, .55, 1.6, 'back'), panes: [2, 2] },
      porch(.375, .47, 1.3, 'none', 0, { face: 'back', railing: true, colour: '#f1f1ee' }), lamp(.478, 'back'), drain(.468, 'back'), drain(.962, 'back'),
      ...lights('left', [.12, .24, .35], .75, .75, 1.5, '#4a5560'), { ...door(.5, '#5b3a30', .5), w: 1 }, ...lights('front', [.12, .28, .72, .88], 1, .8, 1.5), sash(.12, 1, null, .8, 1.4, 'back'), sash(.24, 1, null, .8, 1.4, 'back')],
    planting: [shrub(.06, 1.3, .9, 'left', '#7a5b3c'), shrub(.18, 1, .6, 'left', '#8a8a3a'), shrub(.3, 1.2, .7, 'left', '#4a6630')],
  })],
  // Cream siding down the long side with one high window and a white half-glazed door; brick garage gable toward Lakeview
  // Drive with an open bay under a pale lintel, dark hip roof (262, 265).
  [827080442, seen('Lakeview Dr', [1051.46, 102.03], [262, 265], { ...brick('#9c6655', '#5b5c60', '#efeee8') }, {
    extra: { front: 2.751 }, parts: [wn(-9.6, 9.6, -8.9, 5.4, 3.5, 6.5, 'hip', 'u'), wn(-9.6, -.75, 1, 9.2, 3.2, 5.6, 'gable', 'v')],
    fit: { ...base(.15) },
    add: [panel('left', 0, 1, '#ddd3b8', 3.6), { ...plain(.414, 1.2, 1.5, .9, 'left'), panes: [4, 3] }, { ...door(.664, '#efeeea', 1.0, 'left'), w: .95 }, { ...lamp(.7, 'left'), y: 2 },
      drain(.99, 'left'), overhead(.215, 4.2, 2.15, 'front', '#5f5b57'), { kind: 'wall-trim', face: 'front', from: [.1, 2.62], to: [.33, 2.62], w: .26, colour: '#ddd2ba' }, lamp(.05), { ...door(.53, '#6b4a3c', .5), w: .95 }, ...lights('front', [.65, .84], 1.3, .8, 1.3)],
    planting: [shrub(.38, 2, 1.7, 'left', '#a9a83c')],
  })],
  // Grey-blue siding with black-green shutters: open double garage under a small front gable at the left, white bow of
  // windows beyond the pickup, grey roof (389, 390).
  [45523234, seen('Hickory Dr', [627.73, 450.98], [389, 390], siding('#7b828c', '#8b8f96', '#eff0ee'), {
    parts: [box([596.9, 402.7], [609.8, 424.6], 236.85, 3, 5, 'gable', 'ns'), box([602.5, 418.9], [610, 424.4], 236.85, 3, 4.6, 'gable', 'ew')],
    fit: { ...base(.2) },
    add: [overhead(.115, 4.1, 2.15, 'front', '#5a5c5f'), { ...shut(sash(.385, 2.4, null, .75, 1.45), '#2f3a3a'), panes: [4, 1] }, { ...door(.52, '#efefec', .5), w: .95 },
      { ...shut(sash(.68, 1.3, null, .8, 1.3), '#2f3a3a'), panes: [2, 2] }, { ...shut(sash(.87, 1.3, null, .8, 1.3), '#2f3a3a'), panes: [2, 2] }, drain(.255), sash(.6, .9, null, .8, 1.2, 'left')],
  })],
  // Brown brick under a big pink-brown gambrel: two roof dormers with paired lights, recessed entry behind yews, two cream
  // overhead doors at the right, timber bands across the brick gable over two white sashes (387, 390).
  [516770784, seen('Hickory Dr', [627.73, 450.98], [387, 390], brick('#8a7361', '#8c786d', '#e9e3d4'), {
    parts: [{ ...box([650, 399.6], [659.3, 421.7], 235.34, 2.9, 6.8, 'gambrel', 'ns'), gambrelBreak: [.42, .78], continuous: true }, box([648.7, 399.6], [650.6, 414.3], 235.34, 2.7, 3.1, 'gable', 'ns')], fit: { ...base(.15) },
    add: [...lights('front', [.045, .13], 1, .7, 1.4), panel('front', .3, .43, '#5c473b', 2.6), { ...door(.385, '#33302c', .5), w: .95 }, sash(.535, 1, null, .7, 1.45), sash(.63, .9, null, .7, 1.45),
      overhead(.752, 2.7, 2.15, 'front', '#ded4bd'), overhead(.902, 2.7, 2.15, 'front', '#ded4bd'),
      sash(.35, 1.1, null, .7, 1.4, 'right'), sash(.88, 1.1, null, .7, 1.4, 'right'),
      { kind: 'wall-trim', face: 'right', from: [.22, 2.5], to: [.98, 2.5], w: .16, colour: '#93694c' },
      { kind: 'dormer', face: 'front', pos: [651.6, 410.9], style: 'gable', w: 1.5, wallHeight: 1.2, windowPanes: [2, 2] }, { kind: 'dormer', face: 'front', pos: [651.6, 406.6], style: 'gable', w: 1.5, wallHeight: 1.2, windowPanes: [2, 2] }],
    planting: [bush(.02, 1.8, 1, '#4a6630'), bush(.1, 1.8, .9, '#4a6630'), bush(.24, 1.4, .9, '#3f5a2c'), bush(.46, 1.2, .8, '#5d7534'), bush(.57, 1.3, .7, '#3f5a2c')],
  })],
  // Charcoal board-and-batten with white-trimmed sashes, grey roof, white corner post at the recessed entry, tan garage door
  // at the far right (424).
  [11022, seen('15th St', [524.5, 729.96], [424], siding('#45484c', '#8f9296', '#eff0ee'), {
    fit: { ...base(.2), vertical: true }, roofType: 'gable',
    add: [panel('front', 0, 1, '#45484c', 3.2, 'wood'), panel('left', 0, 1, '#45484c', 3.2, 'wood'), panel('right', 0, 1, '#45484c', 3.2, 'wood'), panel('back', 0, 1, '#45484c', 3.2, 'wood'),
      sash(.27, 1.05, null, .75, 1.4, 'left'), sash(.767, 1.05, null, .75, 1.4, 'left'), sash(.14, .9, null, .8, 1.35), sash(.5, 1.1, null, .8, 1.35),
      { ...door(.735, '#2f3134', .4), w: .92 }, overhead(.885, 2.7, 2.05, 'front', '#cdb896'), drain(.008)],
    planting: [bush(.3, 1, .5, '#5d7534'), bush(.6, 1, .5, '#6b8238')],
  })],
  // Taupe vertical siding and brown brick under an orange-tan roof: double garage in the gable at the left, porch and white
  // windows in the brick, brick chimney at the right end; side door and one small window in the long west wall (712, 987).
  [600596650, seen('Villa St', [760.29, 776.76], [712, 987], { ...brick('#94705f', '#c09a78', '#efede6'), wall2: { material: 'siding', colour: '#8a8b84', where: 'gables' } }, {
    extra: { front: 2.87 }, parts: sections(1.2992, 246.87, [801.92, 763.09, 15.8, 10.1, 3.2, 5.35], [798.94, 768.23, 7.3, 6.8, 3.2, 4.4, 'gable', 'd']),
    fit: { ...base(.15) },
    add: [panel('front', 0, .72, '#8a8b84', 3.4, 'wood'), panel('left', 0, 1, '#8a8b84', 3.4, 'wood'), overhead(.215, 5.2, 2.15, 'front', '#57504c'), { ...door(.53, '#efeeea', .35), w: .95 },
      { ...sash(.62, 1.3, null, .7, 1.4), panes: [2, 2] }, { ...sash(.85, 1.5, null, .7, 1.4), panes: [2, 2] }, porch(.475, .72, 1.4, 'none', 2, { colour: '#efede6' }),
      { ...man(.49, 'left', '#3b2f2b'), w: .95 }, plain(.735, .55, 1.45, .95, 'left'), sash(.1, .9, null, .9, 1.25, 'left'), drain(.985, 'left'), { ...stack([809.86, 764.36], 246.65, 6.3, '#8a4f3f', 1.5, .7), base: 246.6 }],
    planting: [shrub(.38, 3.2, 1.3, 'left', '#33472a'), { kind: 'cone', face: 'left', u: .69, w: 1.2, h: 1.8, colour: '#5f7a72', out: 1.6 }, bush(.45, 1.2, .8, '#6b8238'), bush(.74, 1.4, .7, '#5d7534')],
    outline: [[800.18, 758.33], [808.18, 756.11], [810.89, 765.84], [802.7, 768.12], [803.37, 770.53], [796.34, 772.48], [793.93, 763.81], [801.15, 761.8]],
  })],
  // Low white house under a near-white hip roof: dark shutters on every window, storm door in the corner,
  // garage door with two small lights in the right wing (2672, 2674).
  [1034856987, seen('10th St', [897.24, 1114.96], [2672, 2674], siding('#eceded', '#e3e4e4', '#f2f2f0'), {
    fit: { ...base(.45, '#c9c8c4', 'block') },
    add: [...lights('left', [.24, .74], 1, .8, 1.4, '#2f3437'), { ...shut(sash(.09, 1.6, null, .8, 1.4), '#2f3437'), panes: [2, 2] }, { ...shut(sash(.365, 2.1, null, .8, 1.4), '#2f3437'), panes: [3, 1] },
      slab(.56, 'front', '#f1f1ef', .9), sash(.485, .6, null, 1.1, 1), overhead(.82, 2.7, 2.15, 'front', '#f1f1ef', { windows: 2 }), drain(.004)],
  })],
  // Red steel shop with a dark-brown lower band and corners, brown overhead door in the gable end, white side door (2348).
  [872, seen('10th St', [498.03, 1111.16], [2348], { ...steelRoof({ wall: 'metal', wallColour: '#a0453c', roofColour: '#8d8580', trim: '#4a3c34' }) }, {
    kind: 'industrial', from: 'school', maxDistance: 45, fit: { noSign: true },
    add: [wainscot('front', 0, 1, 1.1, '#6b5f55', 'wood'), wainscot('left', 0, 1, 1.1, '#6b5f55', 'wood'), wainscot('right', 0, 1, 1.1, '#6b5f55', 'wood'), wainscot('back', 0, 1, 1.1, '#6b5f55', 'wood'),
      overhead(.375, 3.8, 3.3, 'front', '#6b564c'), slab(.84, 'left', '#eeeeea')],
  })],
  // White two-storey house on Snow Street under a low dark gable roof: tall brick chimney against the south gable, small
  // canopied side porch, one-storey garage wing at the right with a dark-framed white door (1007, 1010).
  [650, seen('Snow St', [190.97, 743.36], [1007, 1010], siding('#eceeee', '#55565a', '#f1f1ee'), {
    storeys: 2, extra: { front: 4.7 },
    parts: [box([214.6, 704.4], [225.8, 711.6], 234.25, 5.7, 8.2, 'gable', 'ns', { stepWalls: true }), box([214.7, 711], [225.8, 716.1], 234.25, 3.2, 4.7, 'hip', 'ew'), box([218.4, 700.9], [225.8, 704.6], 234.25, 3.2, 3.2, 'flat', 'ns')],
    fit: { ...base(.35) },
    add: [sash(.33, .95, null, .8, 1.4), sash(.33, .95, null, 3.65, 1.4), sash(.6, .9, null, 3.65, 1.4), { ...door(.655, '#efefec', .4), w: .9 }, porch(.58, .72, 1.5, 'shed', 2, { railing: true, colour: '#eceae4' }),
      slab(.93, 'front', '#efefec', .85), overhead(.24, 2.7, 2.15, 'right', '#f1f1ee'), plain(.75, .8, .9, 1.1, 'right'), stack([219.6, 711.9], 234.25, 9.1, '#8a4a3c', .9, .7), sash(.5, 1, null, .8, 1.3, 'left')],
  })],
];

const light = [
  // Red-brown brick under several steep brown roofs, cream lap in the gables, cream garage door at the left.
  [7400347, seen('Litton Rd', [1302.93, -904.74], [3747, 3749, 1022], { ...brick('#8f5c4b', '#75685f', '#e8e4d6'), ...bare, 
    frontGable: true, garage: { type: 'none' }, porch: 'none' },
    { extra: { h: 3.3 }, parts: sections(1.0362, 240.36, [1263.22, -911.08, 32, 16.5, 3, 6.9, 'hip'], [1271.99, -918.25, 10.4, 9.7, 3.3, 7.7, 'gable', 'w', { gableMaterial: 'siding', gableColour: '#e4e0cf' }], [1258.51, -895.57, 10.1, 14.4, 3, 5.9, 'gable', 'd'], [1265.8, -907.5, 10, 19.3, 3, 5.9, 'gable', 'd'], [1278.87, -909.37, 8.6, 15.4, 3, 5.7, 'gable', 'd'], [1252.35, -899.59, 6.4, 5, 2.9, 4.3], [1279.22, -916.43, 7, 4.8, 2.9, 4.3, 'gable', 'w', { gableMaterial: 'siding', gableColour: '#e4e0cf' }], [1258.2, -917.58, 23, 6.8, 2.9, 4.6, 'hip']), add: [overhead(.168, 4.9, 2.2, 'front', '#e6e1d2'), overhead(.815, 4.9, 2.2, 'front', '#e6e1d2'), ...lights('front', [.42, .54], 1.2, .8, 1.4), ...lights('right', [.12, .3], 1, .9, 1.3), { ...sash(.48, 1.6, null, .5, 1.9, 'right'), panes: [2, 3] },
      ...lights('right', [.62, .72], 1.1, 1.2, 1.4), boards('right', .4, .85, 0, 2.9, '#e4e0cf'), ...lights('left', [.3, .8], 1, .9, 1.3), ...lights('back', [.42, .6], 1.3, .9, 1.3), man(.66)] })],
  // ---- Hickory, 15th, 16th, Burnam
  // Long beige two-level house under a brown hip roof, white overhead door in a brick-piered garage end (0388, 0463).
  [148874433, { street: 'Hickory Drive', camera: [627.73, 450.98], views: [388, 463],
    style: { wall: 'siding', wallColour: '#cfc6ae', roofColour: '#8d8175', trim: '#f1efe8', garage: { type: 'attached', doors: 1, side: 'right', colour: '#f3f1ea' }, porch: 'recessed', shutters: null, chimney: 'none' } }],
  // Tan siding, brown-red roof, white garage door at the left, brown side door, entry in a brick recess at the right.
  [48184675, seen('15th Terrace', [750.82, 609.15], [737, 740], { ...siding('#b8a88c', '#7f655b'), ...bare, garage: attached('left', 1, '#f0efe9'), porch: 'recessed', doorPos: 'right', door: '#5d4434' })],
  // Pale blue-grey siding with cream trim, red-brown hip roof, garage opening in the long east side.
  [451455909, seen('16th St', [656.7, 522.92], [463], { ...siding('#bcc3c8', '#7f675e', '#e6dfc4'), ...bare, roof: 'hip', garage: attached('right', 1, '#5c5046') }, { extra: { front: 1.57 } })],
  // Tan siding under a tan-brown hip roof, seen past the brick house next door.
  [11014, seen('Burnam Rd', [539.11, 592.3], [217], { ...siding('#d9c19c', '#b09a84'), ...bare, roof: 'hip', doorPos: 'centre', porch: 'stoop' })],
  // White steel carport.
  [562, seen('Burnam Rd', [539.11, 592.3], [217], metal('#e6e9ea', '#eceeee', '#e9ebeb'))],
  // Orange-brown brick ranch, brown hip roof, wide brick chimney at the left, garage door in the wall colour.
  [11018, seen('Burnam Rd', [539.11, 592.3], [214, 215], { ...brick('#a27152', '#8a6d62', '#a58468'), ...bare, roof: 'hip', chimney: 'brick', chimneySide: 'left', garage: attached('left', 1, '#a86c45'), porch: 'recessed' })],
  // White siding behind the trees, grey roof, small dark windows.
  [628, seen('Burnam Rd', [539.11, 592.3], [215], { ...siding('#e6e8ea', '#9b9b98'), ...bare, windows: 'small', porch: 'stoop' })],
  // Low red-brown brick under a tan-brown roof behind the fence.
  [651, seen('15th St', [524.5, 729.96], [426], { ...brick('#8a4f3c', '#9c8878'), ...bare, roof: 'hip' })],
  // Cream steel shop with blue-grey corners and a light steel roof.
  [669, seen('15th St', [524.5, 729.96], [426], metal('#d8cdb2', '#c3ccd0', '#74838d', own('#d8cdb2')), { extra: { front: 3.12 } })],
  // Cream siding, dark shutters, tan-brown hip roof.
  [11021, seen('15th St', [524.5, 729.96], [424, 427], { ...siding('#ece9da', '#a08f82'), ...bare, roof: 'hip', shutters: '#3a4148', frontWindows: 5, porch: 'stoop' })],

  // ---- Villa, Central, McVey, 12th
  // White vertical steel garage, white overhead door.
  [823003034, seen('Villa St', [760.29, 776.76], [990], metal('#e9ebea', '#dfe2e2', '#f1f1ed', own('#f3f3ef')))],
  // White siding gable and a cream addition under a silver steel roof, behind the deck house.
  [941440158, seen('McVey St', [1022.62, 849.16], [849, 852], { ...siding('#eaebe7', '#d5d8da'), roofMaterial: 'metal', ...bare, windows: 'small' })],
  // White siding under a dark hip roof behind the maple.
  [207822302, seen('Villa St', [760.29, 776.76], [989], { ...siding('#e9ebec', '#57565a'), ...bare, roof: 'hip', windows: 'small' })],
  // Weathered white lap siding, grey roof, dark-framed windows.
  [244000044, seen('Central St', [764.82, 847.69], [953], { ...siding('#dfe2e0', '#aaa59c', '#5a5c5b'), ...bare, windows: 'small' })],
  // White lap siding behind the trees.
  [431571026, seen('Central St', [764.82, 847.69], [953], { wall: 'siding', wallColour: '#e6e9ea', trim: '#efefea', wall2: null, shutters: null })],
  // Pale cream cottage behind the slate-blue house.
  [848225714, seen('Villa St', [760.29, 776.76], [988, 989], { ...siding('#dcd8b4', '#8a8078'), ...bare, windows: 'small' })],
  // Long plain beige building with a low pale roof and a white overhead door in the end; drawn as a house.
  [661164238, seen('McVey St', [1022.62, 849.16], [851, 852], { ...siding('#cfc6b6', '#cfc9be'), ...own('#eeeeea') }, { kind: 'garage', from: 'house' })],
  // Blue-grey ribbed-steel garage, light steel roof; drawn as a house.
  [244960185, seen('McVey St', [1022.62, 849.16], [851], metal('#7d8f9b', '#b9bfc0', '#93a2ab', own('#d5dbdc')), { kind: 'garage', from: 'house' })],
  // Pale siding and a brown-grey roof with a metal flue over the fence.
  [1006896577, seen('McVey St', [1022.62, 849.16], [850, 851], { ...siding('#c9d6d6', '#857d76'), ...bare, windows: 'small' })],
  // White board-and-batten, low red-brown roof with open rafter ends.
  [1063593641, seen('12th St', [1059.87, 891.86], [766], { ...siding('#eaebec', '#9a6f62'), ...bare, roof: 'gable', windows: 'small' }, { extra: { ridge: 4.5 } })],
  // Plain white garage.
  [383719642, seen('12th St', [1059.87, 891.86], [768], { ...siding('#ecebea', '#cfcfcb'), ...own('#f1f1ed') })],

  // ---- Sioux and Jackson townships: North Washington, Harvest, 230, Waters Edge
  // Pale grey steel shop: overhead door, two white doors, light steel roof, its long side toward the drive. Drawn as a house.
  [88213222, seen('Sioux 2284 County Rd', [975.16, -2292.61], [860], metal('#c9d0d4', '#c4c8c8', '#eceeec', { ...bare, windows: 'small' }),
    { kind: 'industrial', from: 'house', extra: { front: 3.14, fit: { features: [
      porch(.004, .112, 2.2, 'shed', 2, { colour: '#a98f6c', roofColour: '#66806f', railing: true }), overhead(.21, 3.2, 2.7, 'front', '#eef0ee'),
      { kind: 'cladding', face: 'front', u0: .485, u1: .615, y0: -.05, y1: 2.6, material: 'metal', colour: '#b9ac96' }, man(.552, 'front', '#f1f1ee'),
      porch(.675, .86, 1.3, 'shed', 0, { colour: '#dfe3e2', roofColour: '#66806f', roofOnly: true }), man(.718, 'front', '#f1f1ee'), sash(.797, 1.3, null, .95, 1)] } } })],
  // Dark blue-grey siding, pale steel roof.
  [82996504, seen('N Washington St', [716.97, -1980.66], [3697], { ...siding('#4f5668', '#d8dadc'), roofMaterial: 'metal', ...bare })],
  // White siding and dark shutters behind the trees.
  [445986018, seen('N Washington St', [535.56, -1696.7], [3693], { ...siding('#e9eae7', '#83817d'), ...bare, shutters: '#33373b' }, { add: [overhead(.66, 4.9, 2.1, 'left', '#f1f1ed'), sash(.12, .9, '#33373b', .9, 1.3, 'left'), sash(.32, .9, '#33373b', .9, 1.3, 'left'), { ...stack([589.02, -1667.42], 248.52, 5.7, '#8a4f42', 1.0, .7) }, door(.4, '#eeeeea', .5), sash(.18, 1.1, '#33373b', .9, 1.3), sash(.75, 1.1, '#33373b', .9, 1.3), ...lights('right', [.15, .4, .65, .88], .9, .9, 1.3), ...lights('back', [.3, .7], .9, .9, 1.3)] })],
  // Cream siding, black shutters, brick chimney on the ridge, long front porch on white posts over a brick base, garage under the left end.
  [529392809, seen('N Washington St', [566.98, -1749.04], [3691, 3693], { ...siding('#ece8d6', '#77777a'), ...bare, shutters: '#26282c', chimney: 'none', porch: 'none', garage: { type: 'none' }, windows: 'small' }, { extra: { front: 4.826 }, parts: sections(-3.028, 246.84, [589.3, -1707.53, 6, 10.9, 2.8, 4.5], [589.96, -1698.75, 11.7, 9.8, 2.8, 4.45, 'gable', 'w', { eaves: [2.8, 3.2], ridgeAt: [589.79, -1699.02] }], [583.55, -1699.48, 11.7, 3.5, 2.6, 3.25, 'shed', 'w', { eaves: [3.25, 2.6] }]), add: [sash(.12, .8, '#26282c', 1, 1.2), sash(.26, .8, '#26282c', 1, 1.2), boards('front', 0, .325, -2.2, .1, '#ece8d6'), boards('front', .335, 1, -.1, 3.1, '#7d5a48', 'brick'), door(.5, '#f2f2ee', .5), triple(.68, 2.4, .8, 1.35), sash(.89, .9, null, 1, 1.2), porch(.33, 1, 2.5, 'main', 5, { surveyedSupports: true, eave: 2.45, datum: 246.84, postWidth: .14, colour: '#f2f2ee', postColour: '#f2f2ee', railing: [0, .28], stepAt: .06, deckColour: '#b9b4a9', skirt: 'solid', skirtColour: '#7d5a48' }), ...lights('left', [.24, .8], .95, 1, 1.25, '#26282c'), stack([589.96, -1700.51], 246.84, 5.4, '#7d5a48', 1.2, .8)], outline: [[594.5, -1709.45], [593.89, -1704.09], [594.98, -1703.96], [593.73, -1692.93], [584.09, -1694.03], [585.35, -1705.06], [584.05, -1705.21], [584.67, -1710.57]], fit: { roofOutline: [[595.06, -1709.89], [594.4, -1704.13], [595.49, -1704.0], [594.17, -1692.38], [581.15, -1693.86], [582.45, -1705.29], [583.55, -1705.17], [584.23, -1711.13]] } })],
  // White garage, grey roof.
  [364863167, seen('Harvest Dr', [680.4, -1618.49], [3649], { ...siding('#eaebe8', '#8c8a92'), ...own('#f1f1ed') }, { add: [overhead(.47, 2.3, 2.1, 'right', '#f1f1ed'), overhead(.86, 2.1, 2.1, 'right', '#f1f1ed'), { ...sash(.06, .7, null, 1, .7, 'right') }, man(.22, 'right', '#f1f1ed')] })],
  // Tan siding with two brick front gables, arched entry between them, two white garage doors at the left.
  [235008601, seen('Harvest Dr', [949.59, -1696.66], [3676], { ...siding('#cbb795', '#857565'), ...bare, frontGable: true,
    garage: { type: 'none' }, porch: 'none', door: '#6b2f2a', doorPos: 'centre', shutters: '#6d675d' }, { parts: sections(2.2312, 247.89, [986.54, -1733.12, 28.4, 9.6, 2.9, 5.5], [977.62, -1737.46, 8.6, 8.5, 2.9, 5.5, 'gable', 'd'], [993.58, -1725.56, 8, 7.7, 2.9, 5.7, 'gable', 'd'], [985.42, -1729.56, 5, 5.4, 2.9, 4.9, 'gable', 'd'], [990.83, -1724.72, 4.5, 4.4, 2.9, 4.7, 'gable', 'd']),
    add: [overhead(.09, 2.6, 2.2, 'front', '#e6ddc8'), overhead(.215, 2.6, 2.2, 'front', '#e6ddc8'), pair(.385, 1.7, .9, 1.4), boards('front', .4545, .629, -.1, 4.9, '#7d5249', 'brick'), { ...triple(.542, 2.6, .6, 2.1), style: 'fixed' }, door(.67, '#6b2f2a', .5), boards('front', .7165, .874, -.1, 4.7, '#7d5249', 'brick'), pair(.795, 1.8, .8, 1.5), pair(.937, 1.8, .8, 1.5), vent(.158, 4.2), ...lights('left', [.4, .7]), ...lights('right', [.3, .6]), ...lights('back', [.2, .5, .8])],
    outline: [[978.3, -1745.35], [991.61, -1735.26], [992.9, -1736.92], [1002.09, -1730.16], [994.38, -1720.07], [991.69, -1722.16], [991.26, -1721.6], [987.71, -1724.36], [988.63, -1725.55], [986.65, -1727.08], [985.73, -1725.9], [981.78, -1728.96], [982.7, -1730.15], [979.39, -1732.73], [978.41, -1731.46], [971.61, -1736.74]] })],
  // Barn-red steel shed with pale grey door bays, light steel roof; drawn as a house.
  [879501995, seen('Harvest Dr', [680.4, -1618.49], [3647, 506, 507], metal('#8a3a34', '#b4bcc4', '#b9bfc4', { ...bare }),
    { kind: 'industrial', from: 'house', extra: { fit: { features: [
      { kind: 'cladding', face: 'front', u0: .1, u1: .2, y0: -.05, y1: 3.6, material: 'metal', colour: '#b9bfc4' },
      overhead(.52, 5.2, 3.1, 'front', '#b9bfc4', { panel: 'flush' }),
      { kind: 'cladding', face: 'right', u0: .085, u1: .145, y0: -.05, y1: 3.6, material: 'metal', colour: '#b9bfc4' },
      { kind: 'cladding', face: 'right', u0: .655, u1: .72, y0: -.05, y1: 3.6, material: 'metal', colour: '#b9bfc4' }] } } })],
  // Tan stucco with quoins under a big brown-grey hip roof, two tan garage doors right of a recessed entry.
  [539624728, seen('Harvest Dr', [857.75, -1691.17], [3662], { wall: 'stucco', wallColour: '#cdbda0', roofColour: '#6f675e', trim: '#e0d6c0', ...bare, roof: 'hip', garage: attached('right', 2, '#cbbb9e'), porch: 'recessed', doorPos: 'centre' })],
  // Grey board-and-batten two-storey, dark roof, arched entry porch at the left, garage wing at the right.
  [135647130, seen('Harvest Dr', [949.59, -1696.66], [3677], { ...siding('#77746f', '#4d5058'), ...bare, garage: { type: 'none' }, porch: 'portico', doorPos: 'left', windows: 'tall' }, { parts: sections(-1.3283, 248.96, [959.34, -1636.66, 14.5, 12.4, 5.4, 9.3], [959.36, -1646.34, 9.9, 7.8, 2.9, 6.9, 'gable', 'd'], [953.24, -1629.31, 6.2, 5.6, 3.1, 4.8, 'gable', 'd']),
    add: [overhead(.075, 2.6, 2.2, 'right', '#e4e2dc'), overhead(.19, 2.6, 2.2, 'right', '#e4e2dc'), man(.268, 'right', '#e4e2dc'), boards('right', 0, .29, 0, .9, '#a39a8c', 'stone'), { kind: 'dormer', face: 'right', pos: [956.42, -1647.16], style: 'gable', w: 2.3, wallHeight: 1.35, rise: .8, windowPanes: [1, 2] },
      triple(.5, 1.5, 3.7, 1.2, 'right'), triple(.38, 1.4, .8, 1.2, 'right'), sash(.7, .9, null, 3.7, 1.2, 'right'), sash(.62, 1.1, null, .8, 1.4, 'right'), door(.7, '#4a3d33', .5), sash(.8, .8, null, .8, 1.3), sash(.2, .9, null, .8, 1.3), gableLight(.8, 1.1, 3.4, 1.2), ...lights('left', [.3, .5, .7], .9, .8, 1.3), ...lights('left', [.35, .6], .9, 3.5, 1.2), ...lights('back', [.2, .5, .8], 1.1, .8, 1.3)] })],
  // Taupe Cape with two gable dormers, full porch on white posts, dark red shutters and door, brick chimney.
  [157445914, seen('Liv 230', [1099.74, -1086.74], [3723, 3721], { ...siding('#b3a796', '#6f6156'), ...bare, form: 'one-and-half', dormers: { count: 2, style: 'gable' }, porch: 'full', porchPosts: '#f2f2ee',
    shutters: '#5c2529', door: '#5e2228', doorPos: 'centre', chimney: 'brick', chimneySide: 'left' })],
  // Dark brown-green siding, tan trim, stone along the bottom, full porch at the left, two open garages at the right.
  [744659142, seen('Waters Edge Dr', [1072.16, -108.55], [500], { ...siding('#6a6a5c', '#a08470', '#cdbb98'), ...bare, wall2: { material: 'stone', colour: '#8f7a62', where: 'lower' },
    garage: attached('right', 2, '#57524a') },
    { parts: [{ ...we(-12.4, 1.6, -2.3, 8, 6.2, 9, 'gable', 'u'), stepWalls: true }, we(1.4, 8.8, -2.4, 7.5, 3.1, 6, 'gable', 'u'), we(4.8, 8.8, 2, 7.6, 3.1, 5.2, 'gable', 'v'),
      we(8.5, 16.8, -7.2, 2.9, 3.1, 5.9, 'gable', 'u'), we(-2.7, 9, -12.4, -2.2, 3.1, 6.1, 'gable', 'u'),
      we(-12.2, 1.7, 7.9, 11.5, 2.9, 3.8, 'gable', 'u', { open: { postWidth: .3, colour: '#cdbb98' } })] })],

  // ---- Red Bud, Lakeview, Park, Parkview
  // White garage behind the fence, light brown roof.
  [335, seen('Red Bud Ln', [439.5, 47.24], [182, 185], { ...siding('#ebebe6', '#a89a8b'), ...own('#f1f1ed') })],
  // Dark grey-brown brick, brown hip roof.
  [30484873, seen('Park Ln', [524.41, 184.4], [174], { ...brick('#6b5f57', '#7f7364'), ...bare, roof: 'hip' })],
  // Tan brick and a grey-brown roof over the hedge.
  [384697998, seen('Parkview Cir', [1009.32, 255.68], [643], { ...brick('#a08468', '#8d8372') })],
  // Brown brick, dark grey roof, white gabled entry porch in the middle, garage at the right.
  [627916563, seen('Lakeview Dr', [1051.46, 102.03], [263, 264], { ...brick('#8a6a58', '#54565c'), ...bare, garage: attached('right', 1, '#e9e8e2', { wide: true }), porch: 'portico', porchPosts: '#f2f2ee', doorPos: 'centre' })],
  // Beige two-storey, brown roof, garage at the left between brick piers.
  [821821304, seen('Parkview Cir', [1009.32, 255.68], [640, 641], { ...siding('#c4b9a4', '#7f7060'), ...bare, wall2: { material: 'brick', colour: '#8f4a38', where: 'garage' }, garage: attached('left', 1, '#d8cfbd', { wide: true }), porch: 'stoop' })],

  // ---- Park, Elmdale, Locust, Elm, Maple
  // White overhead door between brick piers under the ash.
  [614, seen('Park Ave', [338.86, 583.35], [603, 604], { ...brick('#a0806c', '#8f8a82'), ...own('#f3f3ef') })],
  // Brown brick ranch, light grey roof, white porch posts, dark shutters.
  [612, seen('Park Ave', [338.86, 583.35], [603], { ...brick('#a88a72', '#b9b7b0'), ...bare, shutters: '#33383b', garage: attached('left', 1, '#efeee8'), porch: 'recessed', porchPosts: '#f2f2ee' })],
  // Tall cream-stone garage in the trees, white overhead door.
  [738, seen('Elmdale Rd', [367.21, 917.74], [2312, 2314], { wall: 'stone', wallColour: '#d9c7a2', roofColour: '#99948b', trim: '#e6dcc4', ...own('#f3f3ef') })],
  // Red brick under a long brown roof with a brick chimney, behind the oaks.
  [744, seen('Elmdale Rd', [397.04, 925.25], [2318, 2323], { ...brick('#7d4534', '#a08f7c'), ...bare, chimney: 'brick', chimneySide: 'centre', shrubs: 'row' })],
  // Weathered brown garage, white overhead door with cream trim.
  [803, seen('Locust St', [239.42, 990.59], [2257], { wall: 'wood', wallColour: '#7b756a', roofColour: '#a38d7d', trim: '#ddd5b9', ...own('#dfe2dc') }, { parts: sections(0.0392, 235.83, [200.25, 980.12, 5.3, 6.7, 2.35, 3.6, 'hip', 'd']) })],
  // Beige lap-sided garage under a light hip roof, overhead door toward Elm.
  [796, seen('Elm St', [338.74, 955.26], [2310, 2253], { ...siding('#c7beb0', '#c9c4bc'), roof: 'hip', ...own('#f1f1ed') }, { roofType: 'hip', extra: { front: 1.57, fit: { features: [overhead(.5, 3.6, 2.1, 'front', '#f1f1ed')] } } })],
  // Taupe siding with steep gables, tall brick chimney beside a brick entry gable, a band of windows at the left end.
  [784, seen('Elmdale Rd', [336.96, 917.94], [2311, 911], { ...siding('#8b8272', '#8d8078'), ...bare, roof: 'gable', chimney: 'brick', chimneySide: 'centre' },
    { extra: { h: 3.3 }, parts: [mp(-6.45, 6.5, -1.6, 5.4, 3.3, 7, 'gable', 'u'), mp(-.38, 6.45, -6.9, 6.93, 3.3, 6.7, 'gable', 'v', { continuous: true, ridgeAt: at(304.4, 953.6, .035)(3.03, 0) }),
      mp(-6.45, 0, -6.95, -1.4, 3, 4.8, 'hip', 'u')] })],
  // White siding, red-brown roof, carport door and porch toward Maple.
  [801982790, seen('Maple St', [700.63, 995.38], [172, 173], { ...siding('#e4e2d6', '#8f7065'), ...bare, garage: attached('left', 1, '#d9dad6'), porch: 'recessed', windows: 'small' })],

  // ---- Alexander, 10th, 11th, Easton, Kennedy
  // White siding, dark shutters, recessed porch, garage at the right.
  [291318647, seen('Alexander St', [1109.86, 991.49], [570], { ...siding('#e8ecee', '#a89886'), ...bare, shutters: '#33383c', porch: 'recessed', porchPosts: '#f0f0ec', garage: attached('right', 1, '#e6e8e6') })],
  // Grey siding, grey roof, small deck at the door, wide white garage door with arched lights at the right.
  [869962131, seen('Alexander St', [1109.86, 991.49], [568], { ...siding('#a8adb2', '#8b8a8f'), ...bare, frontWindows: 3, porch: 'stoop', doorPos: 'centre', garage: attached('right', 1, '#f3f3ef', { wide: true }) })],
  // White siding, dark shutters, white steel over the garage end.
  [1020034072, seen('Alexander St', [1109.86, 991.49], [567, 570], { ...siding('#e4e9ec', '#dcdfdf'), roofMaterial: 'metal', ...bare, frontGable: true, shutters: '#3c4340', garage: attached('right', 1, '#eceeec'), windows: 'small' })],
  // Slate-blue siding, orange-brown shutters and porch posts, white garage door with small lights at the right.
  [316171447, seen('Alexander St', [1109.86, 991.49], [567], { ...siding('#6b7480', '#857a70'), ...bare, shutters: '#8f6446', door: '#efeeea', porch: 'recessed', porchPosts: '#8f6446', garage: attached('right', 1, '#f2f2ee', { wide: true }), windows: 'picture' })],
  // White siding, black shutters, tan-brown hip roof, entry beside a wide white garage end; faces Alexander's north side.
  [630040994, seen('Alexander St', [1109.86, 991.49], [568], { ...siding('#eaecea', '#a48f80'), ...bare, roof: 'hip', shutters: '#26282b', garage: attached('right', 1, '#eceeec', { wide: true }), porch: 'recessed', frontWindows: 4 }, { extra: { front: .1 } })],
  // White garage under a green steel roof.
  [869, seen('Locust St', [239.98, 1106.59], [2277, 2278], { ...siding('#ecebe6', '#6f8f7c', '#e9e6da'), roofMaterial: 'metal', ...own('#e3e1d8') })],
  // Only the grey roof clears the board fence.
  [853, seen('10th St', [498.03, 1111.16], [2348], { roofColour: '#8d8f92' })],
  // Old white house with peeling paint, steep brown-grey roof, tall window in the gable.
  [357217706, seen('Easton St', [593.19, 1026.58], [2403, 259], { ...siding('#dcdcd6', '#77716a'), ...bare, form: 'one-and-half', windows: 'tall' })],
  // Slate-blue siding, tan brick front gable, brown-grey roof.
  [637902153, seen('10th St', [1012.52, 1113.1], [2689], { ...siding('#66727f', '#77706a'), ...bare, wall2: { material: 'brick', colour: '#a98a6e', where: 'gables' }, frontGable: true, porch: 'stoop' })],
  // Tan siding and a pale roof seen between two houses.
  [559422198, seen('John F Kennedy Terrace', [1049.95, 1168.66], [1018], { ...siding('#c2a07a', '#d8d4c8'), shutters: null, fit: { parts: sections(1.4172, 239.88, [1076.79, 1122.43, 15.38, 8.48, 2.53, 4.58]) } })],
  // Pale siding, tan-brown roof over the fence.
  [597767795, seen('John F Kennedy Ave', [672.1, 1231.52], [2645, 2646], { ...siding('#dfe3e0', '#a58f80'), ...bare, windows: 'small' })],
  // Open-sided silver corrugated steel shed; drawn as a house.
  [28093539, seen('10th St', [921.39, 1119.18], [2675], metal('#c2c7c9', '#c6cacb', '#d3d6d6', own('#3f4342')), { kind: 'garage', from: 'house' })],
  // White-painted garage with a grey base and a wooden door.
  [406094411, seen('John F Kennedy Ave', [623.52, 1228.91], [302], { wall: 'block', wallColour: '#e2e3e4', roofColour: '#b7b8b6', trim: '#d9d9d5', ...own('#8a6f52') })],
  // Grey garage behind the board fence.
  [496783208, seen('10th St', [655.53, 1117.67], [2359], { ...siding('#8b8c8c', '#77746f', '#9a9a97'), ...own('#8b8c8c') })],
];

const gone = [
  // Open mown lawn across the whole outline, June 2026 (2375, 2377, 2380).
  [609666901, { views: [2375, 2377, 2380], seen: 'lawn', at: [762.5, 1030.3] }],
  // Paved lot with a parked truck and car, the houses of the next street in full view behind it, June 2026 (709).
  [623749428, { views: [709], seen: 'paved lot', at: [850.67, 806.39] }],
];

export const dec21bNortheastPass = photoPass({ name: 'Northeast homes (round four)', homes, light, gone });
