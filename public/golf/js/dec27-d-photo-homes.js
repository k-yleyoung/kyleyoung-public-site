// Round six, batch D: buildings photographed at capture stops 640 to 719 that no earlier round matched to their pictures, one by one.
import { photoPass, siding, steelRoof, base, overhead, sash, door } from './photo-kit.js';
import { trim, plain, inside, open, shop, steel, lot } from './dec21c-route6-photo-homes.js';
import { line } from './dec21c-route15-photo-homes.js';

const homes = [], light = [], gone = [];
const near = { at: null };
// Light rows: these stand farther from its camera than a full row allows, or partly behind something.
function picture(photo, street, camera, far = []) {
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: { ...plain, ...style } }]);
}
// The mapped outlines of these three are a metre to three off the laser scan and the pictures: the corners come from the scan.
const ring = (P, u0, u1, v0, v1) => [[u0, v1], [u1, v1], [u1, v0], [u0, v0]].map(p => P.world(...p));
let P;


// ================================================= Webster Street

P = lot(-291.6, 1685.6, 6.281, 232.2, 231.75, 40);
picture(4713, 'Webster Street', [-271.24, 1645.06], [
  // Garage behind the two-storey tan house: beige walls and a low, very pale blue steel roof, seen past the carport next door. The picture shows its
  // south-east corner; the overhead door is on the end where the drive arrives.
  [795891199, steel('#b7ae9d', '#b4c8d6'), {
    outline: ring(P, -2.15, 2.15, -3.8, 3.8), parts: [P(-2.15, 2.15, -3.8, 3.8, 3.15, 3.85, 'gable', 'v')], fit: base(.1),
    add: [overhead(.5, 2.7, 2.1, 'front', '#e9e6dc')],
  }, 5797],
]);

P = lot(-612.1, 1628.15, Math.PI, 228.67, 228.45, 14);
picture(4673, 'Webster Street', [-554.55, 1645.9], [
  // Old yellow house in the trees: a hipped green steel roof with a small gable at the end of its ridge, a front wing to the west, tall white-cased windows
  // in the east wall and a porch under its own low roof in the corner beside the wing.
  [356262443, steelRoof(siding('#cbb778', '#39533f')), {
    outline: [[-4.5, 5.65], [.2, 5.65], [.2, 3.5], [4.5, 3.5], [4.5, -3.5], [.2, -3.5], [.2, -6.2], [-4.5, -6.2]].map(p => P.world(...p)),
    parts: [P(-4.5, 4.5, -3.5, 3.5, 3.85, 6.1, 'hip', 'u'), P(-1, 2.2, -.6, .6, 5.6, 6.1, 'gable', 'u'), P(-4.5, .2, 0, 5.65, 3.7, 5.3, 'gable', 'v'),
      P(.2, 4.5, 3.5, 5.3, 2.9, 3.6, 'shed', 'u', { eaves: [3.6, 2.9], ...open(trim, 1) }), P(-4.5, .2, -6.2, -3.5, 2.5, 3.3, 'shed', 'u', { eaves: [2.5, 3.3] })],
    fit: inside(base(.5)),
    add: [...[1.75, -1.1].map(v => ({ ...sash((5.65 - v) / 11.85, .9, null, .6, 2, 'right'), wallAt: P.world(4.5, v) })), { ...sash(.26, 1, null, .7, 1.9), wallAt: P.world(-2.15, 5.65) },
      { ...door(.667, '#e9e6dc', .1), wallAt: P.world(1.5, 3.5) }, { ...sash(.867, .9, null, .7, 1.9), wallAt: P.world(3.3, 3.5) }],
  }, 5875],
]);


// ================================================= West Calhoun Street

P = lot(-1047.5, 1534, 3.119, 228.12, 228.15, 30);
// Two-car garage beside the grey dormered house (6509, May 2008, the newest picture that shows it): dark grey-green lap walls under a tall, steep red-brown
// shingle roof, two cream doors in cream frames with a lamp between them, and a vent pipe at the eave on the left.
homes.push([1587612384, { street: 'West Calhoun Street', camera: [-1052.77, 1565.91], views: [6509, 5796, 4778], kind: 'garage', from: 'shed',
  outline: ring(P, -4.2, 3.8, -3.5, 3.5), parts: [P(-4.2, 3.8, -3.5, 3.5, 2.85, 6.7, 'gable', 'u')], style: { ...plain, ...siding('#7f8575', '#6b4038', '#8b8f80') },
  fit: { ...inside(base(.1)), ...shop, streetDetails: [
    line(P.world(-4.2, 3.52), P.world(3.8, 3.52), (g, f) => {
      for (const u of [2.1, 5.85]) { g.quad(f, u - 1.52, 0, 3.04, 2.3, .03, '#e6dcbc').quad(f, u - 1.36, 0, 2.72, 2.14, .05, '#ddd0a8', 'SIDING'); for (const y of [.53, 1.06, 1.6]) g.quad(f, u - 1.36, y, 2.72, .03, .06, '#b9ad88'); }
      g.box(f, 3.87, 2.2, .2, .3, .2, .2, '#3b3a36', 'METAL', { bottom: true }).box(f, .75, 2.4, .1, 1, .3, .1, '#c9ccca', 'METAL', { back: true });
    }, near),
  ] }, add: [] }]);

// ================================================= County road 256

P = lot(-1593.69, 2171.4, 3.0991, 212.6, 212.6, 24);
picture(6514, 'Liv 256', [-1582.79, 2194.63], [
  // Shed swallowed by the trees behind a fallen gate: only its ribbed pale steel roof shows, over dark weathered boards.
  [2014522050, { ...steelRoof(siding('#6a6055', '#aab6c4', '#7d776d')), wall: 'wood', condition: .4 }, {
    parts: [P(-3.85, 3.85, -3.2, 3.2, 2.05, 3.25, 'gable', 'u')], fit: base(.1), add: [door(.5, '#5a5148', .05)],
  }, 5785],
]);

export const dec27DPass = photoPass({ name: 'Batch D buildings (round six)', homes, light, gone });
