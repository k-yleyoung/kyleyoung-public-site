// Round four: mideast buildings matched to the street photos, one by one.
import { photoPass, siding, brick, steelRoof, base, sash, door, man, overhead, lamp, drain, porch, bush, vent, stack, box, frame } from './photo-kit.js';
import { at as spot, pair } from './photo-kit.js';

const none = { type: 'none', doors: 0 };
const white = '#f2f1ec';
// A wall and roof seen past something: what the photo shows, and nothing the generator would add on top.
const seen = (wall, wallColour, roofColour, trim, extra) => ({ wall, wallColour, roofColour, trim, shutters: null, ...extra });
const metal = metalPanelWidth => ({ roofMaterial: 'metal', metalPanelWidth });
// A back-lot garage whose door is no brighter than its walls.
const plain = colour => ({ garage: { type: 'detached', doors: 1, colour } });
// Open steel covers and lean-tos: a roof on posts.
const cover = coverPosts => ({ door: null, closed: true, coverPosts, coverPostWidth: .08, coverThickness: .05 });

const front = 'front', back = 'back', left = 'left', right = 'right';
const clad = (face, u0, u1, y0, y1, colour, material) => ({ kind: 'cladding', face, u0, u1, y0, y1, colour, material });
const up = (window, y, h) => ({ ...window, y, h });
const at = (feature, x, z) => ({ ...feature, wallAt: [x, z] });
const picture = (u, w, y, h, face = front) => ({ kind: 'window', u, w, face, y, h, style: 'picture-group' });
// A flat or sloped metal cover hung off the wall or standing on posts (world metres, true elevation).
const shade = (poly, origin, elevation, gradient, roofColour, trim, supports) => ({ kind: 'awning', poly, roofColour, trim,
  roofMaterial: 'metal', plane: { origin, elevation, gradient }, ...(supports ? { supports } : {}) });
// A free-standing steel carport: two slopes off a ridge from a to b, half a span wide.
function arch(a, b, half, eave, ridge, roofColour, trim) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]), p = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], fall = (ridge - eave) / half;
  const r = v => +v.toFixed(2), off = (q, s, d = half) => [r(q[0] + p[0] * s * d), r(q[1] + p[1] * s * d)];
  const mid = [r((a[0] + b[0]) / 2), r((a[1] + b[1]) / 2)];
  return [1, -1].map(s => shade([a, b, off(b, s), off(a, s)], a, ridge, [-p[0] * s * fall, -p[1] * s * fall], roofColour, trim,
    [off(a, s, half - .12), off(mid, s, half - .12), off(b, s, half - .12)].map(([x, z], i) =>
      [r(x + (i - 1) * -.12 * (b[0] - a[0]) / l), r(z + (i - 1) * -.12 * (b[1] - a[1]) / l)])));
}

// A roof section on the grid that keeps its own rectangle and heading.
const part = (a, b, datum, eave, ridge, type = 'gable', run = 'ns', extra = {}) => box(a, b, datum, eave, ridge, type, run, { heading: 'compass', ...extra });
// Roof sections in two turned houses' own frames.
const mobile = frame(455.15, 2082.09, -1.482, 240.05), corner = frame(603.61, 1862.75, -.236, 232.1),
  cross = frame(831.7, 1816.54, 1.603, 234.39);
const plant = (a, b, eave, ridge = eave, type = 'flat', extra = {}) => part(a, b, 235.69, eave, ridge, type, 'ns', { angle: .0138, ridgeDir: .0138, ...(type === 'flat' ? { annex: true } : {}), ...extra });

// The frames of the rows redone in full from the street photos (27 Dec 2026).
const facing = (...at) => (...part) => ({ ...frame(...at)(...part), heading: 'compass' });
const office = facing(367.17, 1877.36, 4.712, 239.14), hipped = facing(411.36, 1899.24, 1.583, 238.202),
  gabled = facing(511.84, 1860.82, 6.281, 234.058), sage = facing(629.92, 1816.93, 3.16, 232.23),
  square = facing(316.27, 2168.76, 6.268, 239.813), row = facing(312.52, 2205.97, 1.564, 238.909),
  tall = facing(691, 1886.75, 3.109, 232.144), rusty = facing(1189.37, 2098.27, 4.704, 237.134),
  board = facing(1133.79, 2091.2, 1.563, 237.521);
const gabledAt = spot(511.84, 1860.82, 6.281), rowAt = spot(312.52, 2205.97, 1.564), sageAt = spot(629.92, 1816.93, 3.16),
  hippedAt = spot(411.36, 1899.24, 1.583), squareAt = spot(316.27, 2168.76, 6.268);

const homes = [
  // ---- Vine Street ----
  // The brick plant south of 2nd Street, built up over the years: a low office with white window
  // awnings on Vine, taller blocks behind, the tower, and a loading wing with a white monoslope end.
  [664921188, { street: 'Vine Street', camera: [436.3, 2290.24], views: [563, 726, 2095, 2098, 2136], from: 'house', kind: 'industrial',
    extra: { front: -1.557 },
    style: { ...brick('#8f6550', '#d8d5cb', '#c9c6bd'), roof: 'flat', wall2: { material: 'metal', colour: '#e6e6e1', where: 'gables' } },
    fit: { floor: 235.85, noSign: true, outlineWalls: false, foundation: { material: 'brick', colour: '#8f6550' } },
    parts: [plant([492.3, 2274.8], [517.1, 2311], 5.4, 5.4, 'flat', { annex: false }),
      plant([492.2, 2256.2], [505.2, 2275], 5.8),
      plant([505.2, 2256.2], [517.4, 2275], 5.4, 8.4, 'gable', { ridgeAt: [505.75, 2265.6], roofColour: '#9fb0bd' }),
      plant([490.7, 2311], [517.3, 2321], 10.8),
      plant([517.1, 2297.2], [548, 2322.4], 4.6),
      plant([486.5, 2295], [492.2, 2315.9], 4),
      plant([474.5, 2294.8], [486.7, 2318.5], 4.9),
      plant([474.5, 2318.4], [486.8, 2324.6], 3.7),
      plant([455.3, 2292.4], [474.8, 2318.6], 5.5),
      plant([450.1, 2292.4], [455.3, 2305.5], 4.45),
      plant([445.8, 2305.5], [455.3, 2318.5], 6)],
    add: [
      { ...sash(.564, 1.2, null, 2, 1.3), frame: '#efeee8', awning: { colour: '#f1f1ee', depth: .75, drop: .85, valance: .05 } },
      { ...picture(.629, 3.4, 2, 1.25), frame: '#d9dad2', awning: { colour: '#f1f1ee', depth: .75, drop: .85, valance: .05 } },
      { kind: 'service-meter', face: front, u: .545 }, drain(.722),
      ...[.752, .828].map(u => ({ ...picture(u, 1.25, 4.4, 1.1), frame: '#4a443f' })),
      // The court side of the loading wing: glass block, one dock door.
      ...[[.077, 2], [.138, 2.2], [.484, 2]].map(([u, w]) => ({ ...picture(u, w, 2.3, 1.45), frame: '#c9cbc0' })),
      overhead(.351, 2.5, 2.6, front, '#eeeeea'),
      // 2nd Street end: two white overheads and the boarded man door.
      overhead(.44, 3.1, 3.3, left, '#ecedea'), overhead(.494, 4.8, 3.3, left, '#ecedea'), man(.39, left, '#b8a58e'),
      // The dock behind the office, and the grey block wing across the drive.
      ...[.877, .833, .789].map(u => overhead(u, 2.6, 2.9, left, '#ebebe6')),
      clad(left, .004, .298, -.08, 5, '#94968f', 'block'), overhead(.2, 3.2, 2.9, left, '#dcdcd5'),
      overhead(.864, 2.3, 2.6, back, '#efefeb'),
      // 1st Street side: upper windows, dock doors, the white-painted lean-to and the tower's tall boarded lights.
      ...[.035, .07].map(u => ({ ...sash(u, 1, null, 4.4, 1.4, right), frame: '#4a443f' })),
      man(.13, right, '#7d7366'), man(.18, right, '#eeeeea', 1.5), man(.24, right, '#7d7366'),
      clad(right, .284, .401, -.08, 4, '#e4e4df', 'brick'),
      ...[.51, .55, .59, .63].map(u => ({ ...picture(u, 1.7, 5.8, 2.3, right), boarded: '#efefea' }))] }],

  // Three floors of brick flats, dark steel galleries along the parking side under a tan metal skirt roof.
  [509955857, { street: 'Vine Street', camera: [431.02, 1781.97], views: [211, 212], from: 'house', kind: 'apartments',
    style: { ...brick('#99684f', '#e0dfdc', '#eae9e3'), roof: 'flat', form: 'two-storey', storeys: 2 },
    fit: { floor: 237.15, noSign: true, outlineWalls: false },
    parts: [part([389.03, 1793.74], [400.35, 1827], 237.671, 7.75, 7.75, 'flat')],
    add: [
      ...[.371, .528, .684].flatMap(u => [0, 2.35, 5.25].map(y => ({ ...man(u, right, '#eceae4', .92), ...(y ? { elevation: y } : {}) }))),
      { ...man(.3, right, '#eceae4', .92), elevation: 5.25 },
      ...[.439, .594, .75].flatMap(u => [.85, 3.2, 6.1].map(y => sash(u, 1.5, null, y, 1.15, right))),
      ...[[.265, .82, 2.3], [.165, .845, 5.2]].map(([u0, u1, y]) => ({ kind: 'balcony', face: right, u0, u1, depth: 1.85, y, roof: 'none', columns: 0,
        railing: [.01, .99], railPattern: 'horizontal', colour: '#43433f', deckColour: '#55544f' })),
      shade([[400.3, 1797], [400.3, 1821.4], [402.6, 1821.4], [402.6, 1797]], [400.3, 1809], 246.05, [-.62, 0], '#a69c8e', '#55544f',
        [1797.5, 1802.3, 1807.1, 1811.9, 1816.7, 1820.9].map(z => [402.15, z])),
      ...[[.62, 5.9], [.8, 5.9], [.62, 3], [.8, 3]].map(([u, y]) => sash(u, .75, null, y, 1.2, back)),
      stack([399.5, 1794.5], 237.02, 9.9, '#9a5a44', .9, .7)] }],

  // White steel storage units: a row of overhead doors down the south side, one more in the Vine Street gable.
  [586722573, { street: 'Vine Street', camera: [435.94, 2213.42], views: [241, 2131, 2137], from: 'house', kind: 'garage',
    style: steelRoof({ wall: 'metal', wallColour: '#e9eae8', roofColour: '#eff1f0', trim: '#3a3d42' }, .3),
    add: [overhead(.79, 2.75, 2.5, front, '#f0f0ec'), vent(.5, 3.35, front, .5, .7, '#d9dad6'),
      ...Array.from({ length: 8 }, (_, i) => overhead(+(.077 + i * .1215).toFixed(3), 2.65, 2.45, left, '#f0f0ec'))] }],

  // Tan vinyl double-wide on a stone skirt, the ramp up to its cross-gabled entry.
  [693825219, { street: 'Vine Street', camera: [433.55, 2059.53], views: [4151, 4153, 4154, 4163],
    style: { ...siding('#c9bda3', '#8f7767', '#efeee8'), roof: 'gable', form: 'ranch', storeys: 1 },
    fit: { floor: 241, ...base(.95, '#76614f', 'stone'), surveyedRoofOutline: true },
    parts: [mobile(-9.1, 9.1, -5.3, 5.3, 3.4, 4.95, 'gable', 'u', { ridgeAt: [455.15, 2082.09] }), mobile(-4.3, .4, .5, 5.4, 3.38, 4.7, 'gable', 'v')],
    add: [sash(.127, 1, '#5d6b59', .55, 1.3), { ...picture(.318, 1.35, .6, 1.25), shutters: '#5d6b59' },
      { ...sash(.555, .8, null, .6, 1.2) }, door(.43, '#e9e6dc', .3), { ...vent(.39, 3.05, front, .55, .55), shape: 'round' },
      porch(.36, .66, 2.2, 'shed', 3, { roofRise: .25, roofColour: '#e9eae7', railing: true, colour: '#6d5546', deckColour: '#75604f',
        postWidth: .12, skirt: 'lattice', skirtColour: '#5b4a3e', stepAt: .1 }),
      drain(.012), sash(.45, .75, '#5d6b59', .6, 1.3, left), man(.79, back, '#eceae3'),
      porch(.7, .88, 1.3, 'none', 0, { face: back, railing: true, colour: '#8a3f34', deckColour: '#8d7a63' }),
      ...arch([464.15, 2072.8], [467.05, 2076.3], 3.2, 242, 242.75, '#e3e6e4', '#567060')] }],

  // Pale green foursquare: metal hip roof, brick-piered porch across the Vine Street end.
  [646315673, { street: 'Wise Street', camera: [442.01, 2063.97], views: [4153, 4161],
    style: steelRoof({ ...siding('#b4cdb6', '#a3a9a6', '#ece9dd'), roof: 'hip', form: 'two-storey', storeys: 2 }, .4),
    fit: { ...base(.75, '#bab8ae', 'stone'), outlineWalls: false },
    parts: [part([450.7, 2040.8], [462.9, 2050.4], 239.758, 7.3, 10, 'hip', 'ew')],
    add: [...[.13, .38, .82].map(u => sash(u, .85, null, 4.35, 1.5)), ...[.2, .55, .84].map(u => sash(u, .9, null, .95, 1.5)),
      ...[.12, .46, .8].map(u => sash(u, .9, null, 4.35, 1.5, back)), sash(.45, 1, null, .95, 1.45, back), sash(.8, 1.05, null, .95, 1.45, back),
      ...[.25, .75].map(u => sash(u, .85, null, 4.5, 1.4, left)), door(.62, '#5b4338', .3, left), sash(.25, 1.1, null, .9, 1.45, left),
      porch(.02, .98, 2.9, 'shed', 3, { face: left, postWidth: .5, colour: '#8b6250', roofColour: '#6b4a40', roofRise: .95,
        deckColour: '#a39c90', skirt: 'lattice', skirtColour: '#6d3f33' })] }],

  // ---- 2nd Street ----
  // The auto shop: white steel gable, brown posts between the overhead doors, a tin awning across the front.
  [944463833, { street: '2nd Street', camera: [1021.28, 2234.72], views: [4533, 4534, 4537], from: 'house', kind: 'garage',
    style: steelRoof({ wall: 'metal', wallColour: '#eceee9', roofColour: '#c4d0b2', trim: '#ddd8ca' }, .3),
    add: [clad(front, 0, 1, -.08, 2.72, '#735849', 'wood'), overhead(.207, 2.45, 2.3, front, '#f2f2ee'), overhead(.5, 2.5, 2.3, front, '#f2f2ee'),
      shade([[1003.3, 2201.45], [1014.4, 2201.5], [1014.4, 2203], [1003.3, 2202.95]], [1009, 2201.5], 236.2, [0, -.32], '#d3d8d6', '#8a8d88'),
      { ...picture(.485, 1.28, 3.42, .68), gable: true, boarded: '#59626b', frame: '#6d2f2b' },
      stack([1012.5, 2196.6], 233.07, 5.05, '#4b4845', .2, .2, 'metal')] }],

  // Dark blue garage: two overheads and a man door in the gable, the steel cover out front.
  [903434061, { street: '2nd Street', camera: [495.81, 2239.08], views: [2103],
    style: { ...siding('#435a80', '#a8a69c', '#ece9df'), roof: 'gable' },
    parts: [part([484, 2208.4], [492.4, 2216.4], 237.609, 2.35, 4.9, 'gable', 'ns', { ridgeAt: [488.2, 2212.4] })],
    fit: { surveyedRoofOutline: true },
    add: [man(.06, front, '#5a6f92', .8), overhead(.285, 2.05, 2, front, '#6a7f9f'), man(.475, front, '#eeece4'), overhead(.76, 2.4, 2.05, front, '#d9d4c5'),
      { ...sash(.5, .7, null, 3.1, .45), gable: true, boarded: '#e8e6dd' },
      ...arch([489.9, 2216.7], [489.9, 2221.2], 2.35, 239.85, 240.55, '#d5d7d3', '#c3c5c0')] }],

  // Red barn with a patched tin roof, overhead door at the west end.
  [795648429, { street: '2nd Street', camera: [990.47, 2236.35], views: [4533], from: 'shed', kind: 'garage',
    style: steelRoof({ wall: 'metal', wallColour: '#a23f39', roofColour: '#9a7d66', trim: '#d8d2c4' }, .3),
    parts: [part([976.1, 2192.7], [983.6, 2198.9], 231.542, 2.95, 4.75, 'gable', 'ew', { ridgeAt: [979.8, 2195.8] })],
    fit: { surveyedRoofOutline: true },
    add: [overhead(.42, 2.7, 2.35, front, '#eeeeea'), clad(front, .66, .99, .1, 2.6, '#a8423b', 'metal')] }],

  // ---- 3rd Street ----
  // Tan block garage lettered by hand over its overhead door.
  [806039236, { street: '3rd Street', camera: [1179.18, 2137], views: [2962, 2963], from: 'house', kind: 'garage',
    style: { wall: 'siding', wallColour: '#cfbf9f', roofColour: '#96695b', trim: '#a9806a', roof: 'gable' },
    parts: [part([1165.4, 2170.9], [1173.6, 2180.95], 237.064, 2.75, 3.75, 'gable', 'ns', { ridgeAt: [1169.5, 2175.9] })],
    fit: { surveyedRoofOutline: true, signText: 'DJ’ AUTO', signAt: { face: front, u0: .4, u1: .67, y0: 2.68, y1: 3.2, ink: '#3a2c26' } },
    add: [overhead(.45, 3.9, 2.3, front, '#cbb892')] }],

  // ---- Clay Street ----
  // Grey cross-gabled two-storey, white bay under the south gable, porch in the angle (2013).
  [111525510, { street: 'Clay Street', camera: [855, 1840.24], views: [3152, 3153],
    style: { ...siding('#a7aba9', '#7e8182', '#f0f0ec'), roof: 'gable', form: 'two-storey', storeys: 2 },
    fit: { ...base(.7, '#a39d92', 'stone'), outlineWalls: false },
    parts: [cross(-6.3, .2, -3.3, 2.6, 5.9, 8.4, 'gable', 'u'), cross(-1.5, 3.2, -3.3, 4.82, 5.9, 8.2, 'gable', 'v'),
      cross(3.2, 6.3, -4.82, 4.82, 2.7, 3.9, 'shed', 'v', { eaves: [3.9, 2.7], continuous: true }),
      cross(-6.3, 3.2, -4.82, -3.3, 2.7, 3.6, 'shed', 'u', { eaves: [2.7, 3.6], continuous: true })],
    add: [{ ...picture(.5, 2, .55, 1.9, left), style: 'bay' }, sash(.5, .9, null, 3.75, 1.7, left),
      sash(.56, .95, null, 3.75, 1.75), sash(.56, 1.05, null, .7, 1.8),
      ...[.1, .28].map(u => sash(u, .85, null, 3.9, 1.6)), door(.27, '#4c4a47', .3), sash(.1, 1, null, .8, 1.5),
      porch(.005, .37, 2.3, 'shed', 3, { roofRise: .7, postWidth: .13, colour: '#f0f0ec', railing: true, solidRail: true, deckColour: '#a39d92' }),
      door(.8, '#d9dad6', .3), sash(.92, .8, null, .75, 1.1)] }],

  // Brick front under the long eave, blue door, the lean-to garage on the west (2013).
  [1059354194, { street: 'Clay Street', camera: [879.07, 1839.84], views: [3144, 3151, 3156, 3158],
    style: { ...siding('#d3d8dc', '#8f8577', '#ecebe5'), roof: 'gable', form: 'bungalow', storeys: 1 },
    fit: { outlineWalls: false },
    parts: [part([882.2, 1852.5], [892.4, 1869.7], 232.604, 2.65, 5.7, 'gable', 'ew'),
      part([878.8, 1859.7], [882.2, 1869.7], 232.604, 2.1, 2.95, 'shed', 'ns', { eaves: [2.1, 2.95], continuous: true, roofColour: '#c9c9c2' })],
    add: [clad(front, .005, .42, -.08, 2.5, '#93614f', 'brick'), clad(front, .42, .745, -.08, 2.5, '#948177', 'wood'), { ...sash(.1, 1.3, null, .95, 1.1), boarded: '#d8d3c6' }, sash(.265, .8, null, .8, 1.35),
      door(.345, '#33519a', .3), porch(.2, .745, 1.15, 'shed', 3, { roofRise: .42, postWidth: .24, colour: '#e8e6de', roofColour: '#8f8577' }),
      overhead(.88, 2.4, 2, front, '#efeee8'), sash(.2, .95, '#f0f0ec', .85, 1.35, right),
      at(sash(.63, .7, null, .75, 1, right), 878.9, 1863.2), at(sash(.86, .7, null, .75, 1, right), 878.9, 1867.1), sash(.3, .9, null, .85, 1.3, left), sash(.7, .9, null, .85, 1.3, left)] }],

  // White cottage end-on to Martin Street: red door, small hipped porch and a black ramp rail.
  [492263223, { street: 'Clay Street', camera: [670.07, 1842.61], views: [3191, 3194],
    style: { ...siding('#eeeeea', '#74777a', '#f1f1ed'), roof: 'gable', form: 'bungalow', storeys: 1 }, roofType: 'gable',
    add: [sash(.47, 1.15, '#2f3034', .9, 1.45), door(.85, '#7c2f33', .5, left), lamp(.885, left),
      porch(.82, .985, 1.9, 'gable', 2, { face: left, roofRise: .55, postWidth: .11, colour: '#33322f', deckColour: '#3d3a36', railing: true, stepAt: .9 }),
      sash(.68, .8, null, .9, 1.35, left), sash(.3, .85, null, .9, 1.35, left), drain(.99, left)] }],

  // White wing with dark shutters end-on to Clay, east cross gable, the pyramid roof behind,
  // a lean-to entry in the corner between them.
  [1029654462, { street: 'Clay Street', camera: [599.3, 1837.93], views: [3201, 3204, 3206],
    style: { ...siding('#ebebe6', '#94776a', '#f0efe9'), roof: 'hip', form: 'bungalow', storeys: 1 },
    fit: { ...base(.45, '#9b958a', 'stone'), outlineWalls: false },
    parts: [corner(-3.72, 3.72, -8.25, 2.4, 3.6, 6.7, 'hip', 'v'), corner(-4.3, .2, 2.4, 8.25, 3.55, 5.9, 'gable', 'v', { annex: true }),
      corner(-4.75, -.4, -1.9, 2.4, 3.55, 5.6, 'gable', 'u', { annex: true })],
    add: [sash(.21, 1.05, '#4c4d4f', .7, 1.7), door(.71, '#5d4636', .25),
      porch(.585, .97, 1.9, 'shed', 2, { roofRise: .7, postWidth: .12, colour: '#ebebe6', deckColour: '#7d756a' }),
      sash(.52, 1, '#4c4d4f', .7, 1.7, left), sash(.78, 1, '#4c4d4f', .7, 1.7, left)] }],

  // ---- Herriman, Gale, Easton, Hill and Martin Streets ----
  [317673055, { street: 'Herriman Street', camera: [581.95, 1989.78], views: [3076, 3078, 4129],
    style: { ...siding('#a5afac', '#90959b', '#f1f1ed'), roof: 'gable', form: 'ranch', storeys: 1 },
    add: [sash(.32, .9, null, 1, 1.2, right), picture(.09, 1.8, .15, 1.95, right), sash(.6, .9, null, 1, 1.2, right), sash(.83, .9, null, 1, 1.2, right),
      porch(.02, .17, 2, 'none', 0, { face: right, railing: true, colour: '#7b6a58', deckColour: '#87745f' }), drain(.01, right), sash(.3, .9, null, 1, 1.2, left), sash(.7, .9, null, 1, 1.2, left)] }],

  // Cream cottage under a red-brown roof; dark window casings and a little black hood over the door.
  [895627684, { street: 'Gale Street', camera: [760.87, 1900.15], views: [633, 4507],
    style: { ...siding('#e4ddc8', '#94735f', '#6f5a49'), roof: 'gable', form: 'bungalow', storeys: 1 },
    add: [sash(.38, .75, null, .95, 1.35), man(.6, front, '#c8c7bf'),
      shade([[721.95, 1890.75], [723.75, 1890.85], [723.75, 1891.75], [721.95, 1891.65]], [722.9, 1890.8], 233.98, [0, -.3], '#2f2e2d', '#2f2e2d'),
      sash(.85, .8, null, .95, 1.35), drain(.985), sash(.55, .8, null, .95, 1.3, right)] }],

  // Sage lap garage, its overhead door in the north gable.
  [613761563, { street: 'Easton Street', camera: [598.88, 1776.94], views: [4487],
    style: { ...siding('#a5b79a', '#a79d8d', '#eeeee8'), roof: 'gable' },
    fit: { blankFaces: [front] },
    add: [overhead(.5, 2.15, 2.15, left, '#b5c3a9')] }],

  // White garage, vines over the overhead door in its Hill Street gable.
  [448808498, { street: 'Hill Street', camera: [586.19, 2120.1], views: [3065, 4143],
    style: { ...siding('#eeeeea', '#a3a29d', '#f3f3ef'), roof: 'gable' },
    add: [overhead(.47, 4.6, 2, front, '#d7dde2'), sash(.41, .6, null, 1.05, .95, left), sash(.73, .6, null, 1.05, .95, left)],
    planting: [bush(.06, 1.3, 1.7, '#5a7a3a', .8), bush(.95, 1.5, 1.9, '#5a7a3a', .8)] }],

  // Weathered tin garage under a rusted roof, growing over.
  [407560656, { street: 'Martin Street', camera: [670.06, 2038.68], views: [526, 529], from: 'house', kind: 'garage',
    style: steelRoof({ wall: 'metal', wallColour: '#85837d', roofColour: '#a87556', trim: '#8f8779' }, .3),
    add: [overhead(.68, 2.5, 2.05, front, '#a9a69c')],
    planting: [bush(.9, 2.2, 1.9, '#55753a', 1.1), bush(.15, 2.4, 1.8, '#4f6e35', 1.2)] }],

  // ---- Elm Street ----
  // Pale blue-grey steel shop, gable to the street, a lighter band at the foot and a white cupola.
  [928548269, { street: 'Elm Street', camera: [341.16, 2064.36], views: [2149], from: 'house', kind: 'garage',
    style: steelRoof({ wall: 'metal', wallColour: '#b3bdc1', roofColour: '#d3d7d6', trim: '#e3e6e4' }, .3),
    add: [{ ...picture(.47, 1.2, 1.55, .95, left), layout: 'double-vertical' }, clad(left, .01, .99, -.08, 1.25, '#ccd6e0', 'metal'),
      { ...lamp(.27, left), y: 2.35 }, stack([306.6, 2062.7], 240.063, 4.75, '#f0f0ec', .55, .55, 'siding'),
      overhead(.5, 2.7, 2.3, front, '#e4e6e3')] }],

  // ---- Paul Street ----
  // Two of the weathered board-and-batten garages behind the houses.
  [1025788548, { street: 'Paul Street', camera: [1217.99, 1799.37], views: [2911, 2912, 2913],
    style: { wall: 'wood', wallColour: '#a19c92', roofColour: '#997a67', trim: '#8f897d', roof: 'gable' },
    add: [sash(.87, .55, null, 1.05, .95, right), sash(.35, .55, null, 1.3, .6, right), man(.5, front, '#a8a58f')] }],
  [287109996, { street: 'Paul Street', camera: [1219.16, 1861.49], views: [2920, 2921],
    style: { wall: 'wood', wallColour: '#aaa498', roofColour: '#8b9196', trim: '#a3b1aa', roof: 'gable' },
    add: [...[.22, .59, .9].map(u => sash(u, .72, null, 1.15, .95, left)), sash(.76, .7, null, 1.1, 1, front),
      { ...vent(.5, 2.72, front, .4, .3, '#a39d90'), shape: 'rect' }, stack([1195.9, 1833.6], 239.64, 3.55, '#5a5753', .14, .14, 'metal')] }],

  // ---- Redone in full, 27 Dec 2026 ----
  // White cottage under a green steel hip roof, a screened porch on rock-faced block across the Vine Street end.
  [398366833, { street: 'Vine Street', camera: [432.3, 1920.5], views: [4181],
    style: steelRoof({ ...siding('#eeeeea', '#3f7d68', white), roof: 'hip', form: 'bungalow', storeys: 1 }, .4),
    fit: { ...base(.4, '#b9b2a2', 'stone'), outlineWalls: false },
    parts: [hipped(-4.37, 4.37, -6.98, 2.5, 3.3, 5.7, 'gable', 'v', { ridgeAt: hippedAt(-1.2, 0) }),
      hipped(-4.37, 4.37, 2.45, 6.98, 2.6, 3.5, 'shed', 'u', { eaves: [3.5, 2.6], continuous: true })],
    add: [clad(front, .002, .998, -.08, .75, '#b9b2a2', 'stone'), clad(front, .002, .07, .75, 2.3, '#b9b2a2', 'stone'),
      ...[.21, .46].map(u => ({ ...picture(u, 1.9, .8, 1.4), frame: '#8d8a80' })), door(.69, '#6b665c', .2), { ...picture(.87, 1.3, .8, 1.4), frame: '#8d8a80' },
      { ...picture(.84, 2.6, .85, 1.35, left), frame: '#d9d8d0' }, sash(.52, .8, null, .8, 1.35, left), sash(.2, .8, null, .8, 1.35, left),
      ...[.25, .55].map(u => sash(u, .8, null, .8, 1.35, right)), { ...at(vent(.36, 4.05, front, .55, .55), ...hippedAt(-1.2, 2.5)), shape: 'rect' },
      porch(.6, .79, 1.1, 'none', 0, { deckColour: '#a39c90' })] }],

  // Blue-grey hip-roofed garage behind the house on Ann Street, white overhead and a dark man door beside it.
  [1024076525, { street: 'Ann Street', camera: [431.87, 2036.51], views: [4157, 4159], from: 'house', kind: 'garage',
    style: { ...siding('#7f8d9a', '#5f6163', '#dfe2e2'), roof: 'hip' },
    add: [overhead(.63, 2.5, 2.05, front, '#e9ebea'), man(.915, front, '#24272b', .8)] }],

  // Pale sage cottage: a street gable at the right of a tall hip roof, white-railed porch in the angle.
  [955416027, { street: 'Clay Street', camera: [660.13, 1839.43], views: [3197, 3192, 3193],
    outline: [[4.83, 7.21], [-.2, 7.21], [-.2, 5], [-4.83, 5], [-4.83, -7.21], [4.83, -7.21]].map(p => sageAt(...p)),
    style: { ...siding('#cdd8c4', '#857a6c', white), roof: 'hip', form: 'bungalow', storeys: 1 },
    fit: { ...base(.6, '#a7a297', 'stone'), outlineWalls: false },
    parts: [sage(-4.83, 4.83, -7.21, 5, 3.9, 7.2, 'hip', 'v'), sage(-.2, 4.83, .5, 5, 3.9, 6.2, 'gable', 'v'),
      sage(-.2, 4.83, 4.95, 7.21, 3.9, 6.2, 'gable', 'v'), sage(-4.83, -.15, 2.5, 5, 3.88, 4.2, 'hip', 'u')],
    add: [sash(.72, 1, null, .95, 1.6), at(door(.4, '#e4e2da', .3), ...sageAt(-.97, 5)), at(sash(.16, .95, null, .85, 1.55), ...sageAt(-3.28, 5)),
      porch(.01, .47, 2, 'shed', 3, { roofRise: .6, postWidth: .12, railing: true, stepAt: .75, deckColour: '#8d8778' }),
      sash(.195, .7, null, .9, 1.05, right), sash(.45, .85, null, .85, 1.5, right), sash(.75, .85, null, .85, 1.5, right),
      sash(.3, .85, null, .85, 1.5, left), sash(.7, .85, null, .85, 1.5, left), drain(.985, right)] }],

  // The foursquare's tall green garage: hip roof, a lamp and a small high light on the pool side.
  [668357042, { street: 'Wise Street', camera: [442.01, 2063.97], views: [4153, 4156],
    style: { ...siding('#a9c9b0', '#a5a39b', white), roof: 'hip' },
    add: [overhead(.5, 3.4, 2.3, front, '#e4e6df'), { ...lamp(.78, left), y: 2.95 }, sash(.7, .45, null, 2.2, .5, left)] }],

  // White two-storey under a brown hip roof, brick stack, a low hipped wing with the back door on the west.
  [484841884, { street: '3rd Street', camera: [303.48, 2150.15], views: [5565, 2145, 2146],
    style: { ...siding('#eeeeeb', '#7d5a4b', '#e9e6db'), roof: 'hip', form: 'two-storey', storeys: 2 },
    fit: { ...base(.5, '#a7a297'), outlineWalls: false },
    parts: [square(-7.94, 4.7, -4.63, 4.63, 6.5, 8.6, 'hip', 'u'), square(4.6, 7.94, -2.9, 3.6, 3.3, 4.5, 'hip', 'v')],
    add: [...[[.23, 2.5], [.49, .1]].map(([u, v]) => at(sash(u, .75, null, 3.95, 1.45, right), ...squareAt(4.7, v))),
      { ...pair(.29, .95, .95, 1.75, right), frame: '#7f8784' }, { ...pair(.885, .85, .95, 1.3), frame: '#d5d7d4' }, { ...man(.823, front, '#eeeeea', .85), glazedPanel: { sill: .3, tint: .2 } },
      sash(.7, .9, null, .95, 1.5), sash(.12, .9, null, .95, 1.5), sash(.27, .9, null, .95, 1.5), door(.44, '#d9d6cc', .3),
      ...[.12, .3, .47, .68].map(u => sash(u, .8, null, 3.95, 1.45)),
      porch(.33, .55, 1.9, 'shed', 2, { roofRise: .5, postWidth: .13, railing: true, deckColour: '#7a5a44' }),
      ...[.3, .7].flatMap(u => [.95, 3.95].map(y => sash(u, .8, null, y, 1.45, left))),
      stack(squareAt(1.6, .3), 239.813, 9.5, '#7c5a49', .75, .6)] }],

  // The long low row of flats on Elm Street: tan siding, brown roof, two sections standing forward with the garages.
  [823556137, { street: '3rd Street', camera: [342.63, 2160.62], views: [2139, 2143, 2145, 240, 1348],
    outline: [[-22.7, -7.7], [22.7, -7.7], [22.7, 7.7], [15.4, 7.7], [15.4, 9.6], [2.9, 9.6], [2.9, 7.7], [-9.7, 7.7], [-9.7, 9.6], [-22.7, 9.6]].map(p => rowAt(...p)),
    style: { ...siding('#dcd4c0', '#a27d68', '#efece3'), roof: 'gable', form: 'ranch', storeys: 1 },
    fit: { outlineWalls: false },
    parts: [row(-22.7, 22.7, -7.7, 7.7, 2.7, 5.55, 'gable', 'u', { ridgeAt: rowAt(0, 0) }),
      ...[[-22.7, -9.7], [2.9, 15.4]].flatMap(([a, b]) => [row(a, b, 0, 5.9, 3.75, 5.75, 'shed', 'u', { eaves: [5.75, 3.75], continuous: true }),
        row(a, b, 5.85, 9.6, 2.5, 3.77, 'shed', 'u', { eaves: [3.77, 2.5], continuous: true })])],
    add: [...[.115, .205, .655, .745].map(u => overhead(u, 3, 2.1, front, '#ebe6d9')), { ...picture(.04, 1.7, .9, 1.25), layout: 'double-vertical' },
      ...[.355, .47, .82, .9].map(u => pair(u, 1.7, .9, 1.25)), door(.31, '#e4dfd2', .3), door(.525, '#e4dfd2', .3), door(.955, '#e4dfd2', .3)] }],

  // Martin Street: the white steel carport behind the corner house, its gable ends edged in red.
  [356414530, { street: 'Martin Street', camera: [673.07, 1903.94], views: [4493, 3085], from: 'garage', kind: 'carport',
    extra: { ...cover([[685.75, 1932.6], [688.4, 1932.6], [691, 1932.5], [685.7, 1929.5], [691, 1929.4], [685.6, 1926.5], [691, 1926.4]]), coverPostColour: '#e4e5e1' },
    style: { form: 'carport', roof: 'gable', roofColour: '#eceeed', trim: '#a5523f', ...metal(.25) },
    fit: { surveyedRoofOutline: true }, add: [] }],

  // The lean-to down the side of the house on Clay Street, falling away from it onto weathered posts.
  [960957520, { street: 'Clay Street', camera: [797.55, 1838.51], views: [3164, 3168], from: 'shed', kind: 'carport',
    extra: { ...cover([[810.75, 1814.7], [810.65, 1817.9], [810.55, 1821.2], [810.45, 1824.45]]), coverPostWidth: .13, coverPostColour: '#a9a497',
      coverPlane: { origin: [807.8, 1819.5], elevation: 237.75, gradient: [-.24, 0] } },
    style: { form: 'carport', roof: 'shed', roofColour: '#8b8f8c', trim: '#dcdad2', ...metal(.3) }, add: [] }],

  // Paul Street back lots: weathered board garages.
  [977091772, { street: 'Paul Street', camera: [1217.99, 1799.37], views: [2911, 2912, 2913, 2915, 2916, 2917, 2918],
    style: { wall: 'wood', wallColour: '#a08f78', roofColour: '#83878a', trim: '#99907f', roof: 'gable' },
    add: [{ ...sash(.62, .75, null, 1.05, 1.15, left), frame: '#e0e0da' }, man(.76, left, '#e6e8e4', .85), overhead(.5, 2.5, 2, front, '#99917f'),
      stack([1180.2, 1806.9], 239.326, 3.75, '#7d7f80', .16, .16, 'metal'), stack([1178.1, 1805.5], 239.326, 3.5, '#4f4f50', .14, .14, 'metal')] }],

  // Turner Street: grey tin garage under one rusted roof, tan boards across the overhead door, the lean-to down its south side.
  [658238474, { street: 'Turner Street', camera: [1176.42, 2070.28], views: [818, 2961, 3002],
    style: steelRoof({ wall: 'metal', wallColour: '#a5abab', roofColour: '#8f5d48', trim: '#b9b5aa', roof: 'gable' }, .5),
    fit: { outlineWalls: false },
    parts: [rusty(-3.16, 1, -3.93, 3.93, 3, 4.15, 'gable', 'v'),
      rusty(1, 3.16, -3.93, 3.93, 2.05, 3, 'shed', 'v', { eaves: [3, 2.05], continuous: true })],
    add: [overhead(.36, 2.75, 2.2, front, '#b7a78d')] }],

  // White gabled block with the red-brick office built out toward the lot, posters between its two windows.
  [53483598, { street: 'Clay Street', camera: [312.04, 1836.86], views: [2168], maxDistance: 60,
    style: { ...brick('#94503c', '#efefeb', '#f1f1ec'), roof: 'gable' },
    fit: { noSign: true, outlineWalls: false },
    parts: [office(-7.84, 7.84, -11.66, 6.05, 2.9, 4.3, 'gable', 'v', { roofColour: '#808381', gableColour: '#f1f1ec', gableMaterial: 'metal' }),
      office(-.78, 7.84, 6, 11.66, 2.95, 3.15, 'hip', 'u'), office(-7.84, -.7, 6, 7.9, 2.85, 3, 'hip', 'u', { annex: true })],
    add: [clad(left, .002, .835, -.08, 2.8, '#b4b8b4', 'metal'), clad(front, .002, .448, -.08, 2.8, '#ededea', 'metal'),
      overhead(.24, 4.6, 2.35, front, '#f1f1ee'), ...[.505, .885].map(u => sash(u, .95, null, 1.05, 1.5)),
      ...[.63, .76].map(u => ({ ...picture(u, 1.25, 1.2, 1.3), boarded: '#1f2620' })), drain(.455),
      sash(.55, .9, null, 1.05, 1.4, right), man(.75, right, '#dcdcd6')] }],
];


const light = [
  // Clay Street, from the Vine Street end eastward.
  [656931509, { street: 'Clay Street', camera: [797.55, 1838.51], views: [3168, 3169],
    style: seen('siding', '#eeeeea', '#7b7f7c', white) }],
  // Paul Street back lots: weathered board garages.
  // Vine Street.
  // Martin Street: the white steel cover behind the corner porch.
  // Reynard Street: corrugated metal behind the yard tree.
  [591530587, { street: 'Reynard Street', camera: [973.47, 1952.23], views: [3124],
    style: seen('metal', '#d3d6d4', '#5c6163', '#e6e6e1', { garage: none, porch: 'none', chimney: 'none', ...metal(.2) }) }],
  // Ann Street: grey-blue garage under a dark hip roof.
  // Wise Street.
  // Edgerton and Turner Streets.
  [598658774, { street: 'Edgerton Street', camera: [905.12, 2112.58], views: [4524],
    style: seen('siding', '#bcb8ae', '#8d9294', white, { garage: { type: 'detached', doors: 1, colour: '#f3f2ee' }, ...metal(.4) }) }],
  // 3rd Street.
  [600437424, { street: '3rd Street', camera: [534.25, 2150.61], views: [2115],
    style: seen('siding', '#eeeeea', '#41453f', white, { garage: none }) }],
  [724466856, { street: '3rd Street', camera: [436.94, 2152.53], views: [2131],
    style: seen('metal', '#eceeec', '#e4e8e8', white, metal(.3)) }],
  // 2nd Street.
  [195817852, { street: '2nd Street', camera: [527.26, 2238.55], views: [725, 726], from: 'house', kind: 'shed',
    style: seen('wood', '#6d5c4e', '#b3cdbf', '#7b6a5a', metal(.4)) }],
  // ---- Redone in full, 27 Dec 2026, from cameras past the 39 m reach of `homes` ----
  // Cream steel shed behind the shop: pale green roof, dark green corners, a glazed door in the north side.
  [915356040, { street: 'Clay Street', camera: [312.04, 1836.86], views: [2168], from: 'house', kind: 'garage',
    style: steelRoof({ wall: 'metal', wallColour: '#cfccc0', roofColour: '#93ab95', trim: '#46614e', roof: 'gable' }, .3),
    add: [{ ...door(.235, '#b9b3a4', .25, right), frame: '#5a4a3c' }, overhead(.5, 3, 2.5, front, '#d8d6cb')] }],
  // Blue-grey board garage at the back of the lawn, one white window toward the south drive.
  [714457759, { street: 'Vine Street', camera: [432.3, 1920.5], views: [4178],
    style: { wall: 'wood', wallColour: '#8796a0', roofColour: '#7b7873', trim: '#a9aca9', roof: 'gable' },
    add: [{ ...sash(.68, .95, null, 1.1, 1.05, right), frame: '#eceee8' }, overhead(.5, 2.4, 2, front, '#98a5ac')] }],
  // White two-storey, tall front gable and an east cross gable, the porch running round the corner on brick piers.
  [403129592, { street: 'Clay Street', camera: [468.82, 1837.91], views: [3211, 4190],
    style: { ...siding('#eeeeea', '#8a8a86', white), roof: 'gable', form: 'two-storey', storeys: 2 },
    fit: { ...base(.6, '#a39d92', 'stone'), outlineWalls: false },
    parts: [gabled(-3.6, 4.6, -1.2, 5.6, 6.2, 9, 'gable', 'v'), gabled(-5.4, 2.6, -5.3, -1, 6.1, 8.5, 'gable', 'u'),
      gabled(-5.4, 4.6, -8.37, -5.2, 2.9, 3.9, 'shed', 'u', { eaves: [2.9, 3.9], continuous: true }),
      gabled(2.5, 4.6, -5.25, -1.15, 3, 3.8, 'shed', 'v', { eaves: [3.8, 3], continuous: true })],
    add: [...[[front, .18, .995, 2.6, 4, { stepAt: .7 }], [left, .53, .998, 1.9, 3, {}]].map(([face, u0, u1, depth, posts, more]) =>
        porch(u0, u1, depth, 'shed', posts, { face, eave: 3.1, datum: 234.058, roofRise: .8, roofColour: '#7f817f', postWidth: .34, postShape: 'tapered', postTrim: false,
          postBase: { colour: '#7a4a3b', width: .5, height: .85, toGrade: true }, colour: white, railing: true, deckColour: '#8d8778', ...more })),
      // The hip where the two porch roofs meet, on the corner pier.
      shade([[-3.5, 5.5], [-3.5, 8.35], [-5.65, 8.35]].map(p => gabledAt(...p)), gabledAt(0, 5.6), 238, [0, .31], '#7f817f', white, [gabledAt(-5.2, 8.1)]),
      shade([[-3.5, 5.5], [-5.65, 8.35], [-5.65, 5.5]].map(p => gabledAt(...p)), gabledAt(-3.6, 0), 238, [-.42, 0], '#7f817f', white),
      sash(.6, .9, null, 3.75, 1.5), sash(.32, .9, null, .7, 1.6), door(.62, '#6a5546', .3), sash(.85, .9, null, .7, 1.6),
      sash(.78, .9, null, 3.75, 1.4, left), sash(.68, .9, null, .7, 1.6, left), sash(.36, .9, null, 3.75, 1.4, left), sash(.36, .9, null, .7, 1.5, left),
      ...[.25].flatMap(u => [.75, 3.9].map(y => sash(u, .85, null, y, 1.35, right))), { ...pair(.62, 1.5, .8, 1.4, right) },
      stack(gabledAt(.5, 1.5), 234.058, 9.9, '#8b6a59', .6, .6)] }],
  // White two-storey end-on to Martin Street: hooded west light, porch under it, three vents along the ridge.
  [693524513, { street: 'Clay Street', camera: [670.07, 1842.61], views: [3191, 3194],
    style: { ...siding('#eeeeeb', '#74777a', white), roof: 'gable', form: 'two-storey', storeys: 2 },
    fit: { ...base(.5, '#a7a297', 'stone'), outlineWalls: false },
    parts: [tall(-5.3, 2.6, -4.8, 3.2, 5.1, 8, 'gable', 'u'), tall(2.55, 7.62, -4.6, 4.6, 3, 5.4, 'gable', 'u')],
    add: [{ ...sash(.45, .85, '#e4e5e1', 3.2, 1.55, left) }, sash(.86, .75, null, 3.4, .95, back), sash(.6, .85, null, .85, 1.45, back), sash(.2, .85, null, .85, 1.3, back),
      door(.35, '#8b8f8c', .3, left), sash(.68, 1.1, null, .8, 1.5, left),
      porch(.03, .84, 2.3, 'shed', 4, { face: left, roofRise: .65, postWidth: .13, railing: true, railPattern: 'lattice', deckColour: '#a39d92' }),
      ...[.25, .45].map(u => sash(u, .85, null, 3.4, 1.1)), sash(.25, .85, null, .85, 1.45), door(.47, '#d9d8d1', .3), sash(.82, .85, null, .85, 1.3), sash(.5, .85, null, .85, 1.3, right)] }],
  // Wise Street: the white steel cover behind its weathered board fence.
  [890832679, { street: 'Wise Street', camera: [665.98, 2061.56], views: [1035, 1036, 458], from: 'garage', kind: 'carport',
    extra: cover([[646.9, 2109.7], [651.1, 2109.8], [655.4, 2109.8], [646.9, 2105.1], [651.2, 2105.1], [655.5, 2105.2]]),
    style: { form: 'carport', roof: 'gable', roofColour: '#e4e2dc', trim: '#efefea', ...metal(.25) },
    add: [{ kind: 'board-fence', path: [[658, 2104.6], [646.2, 2104.5], [642.6, 2104.5]], height: 1.75, colour: '#8f8675' }] }],
  // Tan shed under a pinkish-brown roof: white door at the north corner, one small high light.
  [31802535, { street: 'Wise Street', camera: [637.87, 2062.38], views: [457, 458],
    style: { ...siding('#cbbfa9', '#8f7468', '#efece2'), roof: 'gable' },
    add: [man(.14, front, '#f0efea', .85), { ...picture(.55, 1.15, 1.35, .5), frame: '#dedbd0' }] }],
  // Paul Street: long board garage, three lights to the south, the last one boarded.
  [611314170, { street: 'Paul Street', camera: [1219.16, 1861.49], views: [2920, 2921],
    style: { wall: 'wood', wallColour: '#a3957d', roofColour: '#87694f', trim: '#8f8776', roof: 'gable' },
    add: [...[.19, .55].map(u => ({ ...sash(u, .75, null, .95, 1.2, left), frame: '#77705f' })), { ...sash(.84, .75, null, 1, 1.1, left), boarded: '#aaa08a' },
      overhead(.68, 2.1, 2, front, '#958c7c'), stack([1181.2, 1833.6], 239.292, 3.65, '#d5d3cb', .2, .2, 'metal')] }],
  // Low plywood shed with battened joints under a single-slope roof, a stove pipe through it.
  [65134300, { street: '3rd Street', camera: [1128.12, 2138.9], views: [3002, 3005, 2958],
    outline: [[1129.9, 2094.28], [1137.47, 2094.53], [1137.68, 2088.12], [1130.11, 2087.88]],
    style: { wall: 'wood', wallColour: '#b9b8ae', roofColour: '#7d7a70', trim: '#a8a498', roof: 'shed' },
    fit: { outlineWalls: false },
    parts: [board(-3.35, 3.35, -3.91, 3.91, 2.3, 3.05, 'shed', 'v', { eaves: [3.05, 2.3], continuous: true })],
    add: [clad(left, .002, .998, 1.6, 1.8, '#8f8d84', 'wood'), overhead(.5, 2.5, 2, front, '#b5b2a7'),
      stack([1134.4, 2093.4], 237.521, 3.7, '#6d6c68', .2, .2, 'metal')] }],
  // The hedge hides the foot of this white ribbed steel shed; brown edge trim, no opening on the street side.
  [823001596, { street: '2nd Street', camera: [990.47, 2236.35], views: [4533],
    style: steelRoof({ wall: 'metal', wallColour: '#eceeec', roofColour: '#eef0ef', trim: '#9a7f68', roof: 'gable' }, .3),
    add: [overhead(.5, 2.6, 2.05, right, '#e9e9e4')] }],
  // White steel storage building, green roof and corner trim, a meter by the north corner; blank to 2nd Street.
  [986051914, { street: '2nd Street', camera: [1021.28, 2234.72], views: [4536, 4539, 4531], from: 'house', kind: 'garage', extra: { front: 4.698 }, fit: { blankFaces: [front] },
    style: steelRoof({ wall: 'metal', wallColour: '#e9e9e5', roofColour: '#7ba084', trim: '#3f5f4b', roof: 'gable' }, .3),
    add: [{ kind: 'service-meter', face: front, u: .055 }, { ...lamp(.62, left), y: 2.6 }, overhead(.5, 3.2, 2.6, right, '#eeeeea')] }],
];

const gone = [
  // Wise Street: trucks, a trailer and lawn stand on the outline, seen from 10 m; the aerial has grass too.
  [489038677, { views: [4138, 4146, 4149], seen: 'parked trucks, a trailer and lawn', at: [513.62, 2080.31] }],
  // 2nd Street: gravel, posts and grass, with the green-roofed house on 3rd in plain view through the lot.
  [482820422, { views: [727, 728, 2101], seen: 'gravel drive, fence posts and grass', at: [507.04, 2216.52] }],
  // Hill Street: open lawn and a yard tree, the far side of 2nd Street visible across the outline.
  [317062035, { views: [669, 2115, 3071], seen: 'corner lawn, tree and shrubs', at: [569.79, 2128.20] }],
  // Clay Street: the pavement runs on through the outline in 3206 and 3196 (May 2026).
  [968814760, { views: [3196, 3206], seen: 'open pavement behind the Clay Street houses', at: [620.78, 1891.50] }],
];

export const dec21bMideastPass = photoPass({ name: 'Mideast homes (round four)', homes, light, gone });
