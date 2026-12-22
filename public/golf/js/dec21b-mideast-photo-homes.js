// Round four: mideast buildings matched to the street photos, one by one.
import { photoPass, siding, brick, steelRoof, base, sash, door, man, overhead, lamp, drain, porch, bush, vent, stack, box, frame } from './photo-kit.js';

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
];


const light = [
  // Clay Street, from the Vine Street end eastward.
  [915356040, { street: 'Clay Street', camera: [312.04, 1836.86], views: [2168], from: 'house', kind: 'garage',
    style: seen('metal', '#dcd9cc', '#7f9c83', '#4c6b53', metal(.3)) }],
  // The red-brick office across the lot, white fascia band; its corner shows in 2168 beyond the stop sign.
  [53483598, { street: 'Clay Street', camera: [312.04, 1836.86], views: [2168, 2165],
    style: seen('brick', '#9a5440', '#dfdfdb', '#f1f0ec', { garage: none, chimney: 'none' }) }],
  [403129592, { street: 'Clay Street', camera: [559.06, 1837.85], views: [3211, 4190],
    style: seen('siding', '#eeeeea', '#8a8d8c', white, { form: 'two-storey', garage: none, porch: 'full', columns: 4, chimney: 'brick' }) }],
  [955416027, { street: 'Clay Street', camera: [660.13, 1839.43], views: [3197],
    style: seen('siding', '#cfd6c6', '#4a4d4c', white, { garage: none }) }],
  [693524513, { street: 'Clay Street', camera: [670.07, 1842.61], views: [3191, 3194],
    style: seen('siding', '#eeeeea', '#74797a', white, { garage: none, porch: 'full' }) }],
  [656931509, { street: 'Clay Street', camera: [797.55, 1838.51], views: [3168, 3169],
    style: seen('siding', '#eeeeea', '#7b7f7c', white) }],
  // The lean-to on braced wood posts beside the long shed.
  [960957520, { street: 'Clay Street', camera: [797.55, 1838.51], views: [3164, 3168], from: 'shed', kind: 'carport',
    extra: cover([[808.1, 1814.5], [808, 1817.9], [807.9, 1821.2], [807.8, 1824.4], [810.7, 1814.6], [810.4, 1824.5]]),
    style: { form: 'carport', roof: 'gable', roofColour: '#8b8f8c', trim: '#8d7a63', ...metal(.3) } }],
  // Paul Street back lots: weathered board garages.
  [977091772, { street: 'Paul Street', camera: [1217.99, 1799.37], views: [2911, 2912, 2913],
    style: seen('wood', '#a39c8f', '#83878a', '#99907f', plain('#99917f')) }],
  [611314170, { street: 'Paul Street', camera: [1219.16, 1861.49], views: [2920, 2921],
    style: seen('wood', '#a0988a', '#77695b', '#8f8776', plain('#958c7c')) }],
  // Vine Street.
  [398366833, { street: 'Vine Street', camera: [432.3, 1920.5], views: [4181],
    style: seen('siding', '#eeeeea', '#77756f', white, { garage: none, porch: 'full', columns: 4 }) }],
  [714457759, { street: 'Vine Street', camera: [432.3, 1920.5], views: [4178],
    style: seen('wood', '#aab0b2', '#7b7873', '#e4e4de', plain('#b4babb')) }],
  // Martin Street: the white steel cover behind the corner porch.
  [356414530, { street: 'Martin Street', camera: [673.07, 1903.94], views: [4493], from: 'garage', kind: 'carport',
    extra: cover([[685.7, 1932.7], [688.4, 1932.7], [691.1, 1932.6], [685.6, 1926.5], [688.3, 1926.4], [691, 1926.4]]),
    style: { form: 'carport', roof: 'gable', roofColour: '#eceeed', trim: '#e9e9e4', ...metal(.25) } }],
  // Reynard Street: corrugated metal behind the yard tree.
  [591530587, { street: 'Reynard Street', camera: [973.47, 1952.23], views: [3124],
    style: seen('metal', '#d3d6d4', '#5c6163', '#e6e6e1', { garage: none, porch: 'none', chimney: 'none', ...metal(.2) }) }],
  // Ann Street: grey-blue garage under a dark hip roof.
  [1024076525, { street: 'Ann Street', camera: [431.87, 2036.51], views: [4157, 4159], from: 'house', kind: 'garage',
    style: seen('siding', '#98a5af', '#565b5c', white, { garage: { type: 'detached', doors: 1, colour: '#f1f1ed' }, door: '#33363a' }) }],
  // Wise Street.
  [890832679, { street: 'Wise Street', camera: [665.98, 2061.56], views: [1035, 1036], from: 'garage', kind: 'carport',
    extra: cover([[646.9, 2109.7], [651.1, 2109.8], [655.4, 2109.8], [646.9, 2105.1], [651.2, 2105.1], [655.5, 2105.2]]),
    style: { form: 'carport', roof: 'gable', roofColour: '#e9ebea', trim: '#efefea', ...metal(.25) } }],
  [31802535, { street: 'Wise Street', camera: [637.87, 2062.38], views: [457, 458],
    style: seen('siding', '#e3dcc6', '#75685a', '#efece2', { door: '#f0efea' }) }],
  // Edgerton and Turner Streets.
  [598658774, { street: 'Edgerton Street', camera: [905.12, 2112.58], views: [4524],
    style: seen('siding', '#bcb8ae', '#8d9294', white, { garage: { type: 'detached', doors: 1, colour: '#f3f2ee' }, ...metal(.4) }) }],
  [658238474, { street: 'Turner Street', camera: [1176.42, 2070.28], views: [818, 2961],
    style: seen('metal', '#d2d3ce', '#94725f', '#cfcbc0', metal(.6)) }],
  // 3rd Street.
  [65134300, { street: '3rd Street', camera: [1128.12, 2138.9], views: [3002, 3005, 2958],
    style: seen('wood', '#bdbab0', '#7d7a70', '#a8a498', plain('#b5b2a7')) }],
  [600437424, { street: '3rd Street', camera: [534.25, 2150.61], views: [2115],
    style: seen('siding', '#eeeeea', '#41453f', white, { garage: none }) }],
  [724466856, { street: '3rd Street', camera: [436.94, 2152.53], views: [2131],
    style: seen('metal', '#eceeec', '#e4e8e8', white, metal(.3)) }],
  [484841884, { street: '3rd Street', camera: [342.63, 2160.62], views: [2145, 2146],
    style: seen('siding', '#eeeeea', '#6a5a50', white, { garage: none, porch: 'stoop' }) }],
  // The long low beige row, dark paired windows.
  [823556137, { street: '3rd Street', camera: [342.63, 2160.62], views: [2145, 2146],
    style: seen('siding', '#d8cfbd', '#97897a', '#f0eee6', { form: 'ranch' }) }],
  // The foursquare's garage on Wise Street.
  [668357042, { street: 'Wise Street', camera: [442.01, 2063.97], views: [4153, 4156],
    style: seen('siding', '#b4cdb6', '#a5a39b', white, { roof: 'hip' }) }],
  // 2nd Street.
  [195817852, { street: '2nd Street', camera: [527.26, 2238.55], views: [725, 726], from: 'house', kind: 'shed',
    style: seen('wood', '#6d5c4e', '#b3cdbf', '#7b6a5a', metal(.4)) }],
  [823001596, { street: '2nd Street', camera: [990.47, 2236.35], views: [4533],
    style: seen('metal', '#eceeec', '#e6eae9', white, metal(.3)) }],
  [986051914, { street: '2nd Street', camera: [1021.28, 2234.72], views: [4536, 4539], from: 'house', kind: 'garage',
    style: seen('metal', '#eceeea', '#6d8f77', '#4d6b56', { ...metal(.3), ...plain('#eceeea') }) }],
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
