// The shopping centre on South Washington Street, drawn whole from the newest street photos: 5687, 6294 and 6295 (Jun 2026) for the fronts,
// 5091, 2064, 4771 and 4772 (May 2026) for the ends and backs. Heights and canopy edges come from the 2020 laser scan. The fronts between the
// auto-parts block and the hardware store (z 3110-3170) stand in no photo: canopy and parapet are the scan's, the glass under them follows the
// neighbours. Same kit as photo-halls.js: metres above the floor, u from the viewer's left.
import { frame, group, glass, shrub } from './corridor-photo-fronts.js';
import { pipe, letters } from './photo-halls.js';

const UP = [0, 1, 0], DOWN = [0, -1, 0], FASCIA = '#c6c5b8', TAN = '#cbb79e', CREAM = '#e2d6bf', FRAME = '#8d8a83', EDGE = '#e6e3da';
/** Letters whose capitals fill the box from its foot to its head, stretched to its width. */
const caps = (g, f, u, y, w, h, d, text, ink, font = '900 PXpx Arial, Helvetica, sans-serif', slant = 0) => g.label(f, u, y, w, h, d, text, ink, { drawLettering(c, W, H) {
  c.font = font.replace('PX', (H * 1.28).toFixed(1)); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = ink;
  c.save(); c.translate(W / 2, H * .97); c.transform(W * .96 / Math.max(1, c.measureText(text).width), 0, slant, 1, 0, 0); c.fillText(text, 0, 0); c.restore();
} });
/** A glazed shopfront from u to u + w: dark glass, frame, mullions; `door` = [u, width] for a pair of doors. */
function shopfront(g, f, u, w, h, base = 0, { door = null, step = 1.35, colour = FRAME, sill = .35 } = {}) {
  g.quad(f, u, base, w, h, .03, glass(.16), 'GLASS').quad(f, u, base + h - .1, w, .12, .06, colour).quad(f, u, base, w, sill, .05, colour);
  for (let k = 0, n = Math.max(1, Math.round(w / step)); k <= n; k++) g.quad(f, u + (w - .08) * k / n, base, .08, h, .06, colour);
  if (!door) return; const [a, b] = door; g.quad(f, a, base, b, 2.3, .07, glass(.1), 'GLASS').quad(f, a - .06, base + 2.25, b + .12, .1, .09, colour);
  for (const k of [a - .06, a + b / 2 - .05, a + b - .04]) g.quad(f, k, base, .1, 2.3, .09, colour);
}
/** A flat canopy from u to u + w standing d out of the wall: white edge, pale underside, roof. */
const canopy = (g, f, u, w, top, d, back = 0) => g.box(f, u, top - .28, w, .28, d, d - back, EDGE, 'PLAIN', { bottom: true });
const post = (g, f, u, d, w, y0, y1, c, m = 'STUCCO') => { const [x, , z] = f.p(u, 0, d); g.post(x, z, w, y0, y1, c, m, false); };
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const kit = () => ({ shell: group(), near: group({ near: true }), far: group({ far: true }) });
const site = (floorAt, { shell, near, far }, outline) => ({ floorAt, step: 0, groups: [shell, near, far].map(g => g.data()), ...(outline ? { outline } : {}) });

/** Green board with yellow and white letters and the arrowed ends. */
function subway(g, f, u, y, w, h, d) {
  g.box(f, u, y, w, h, d, .16, '#2f8a43', 'PLAIN');
  const k = h * .62, b = y + h * .19; caps(g, f, u + w * .07, b, w * .4, k, d + .015, 'SUB', '#f2c230').label(f, u + w * .48, b, w * .44, k, d + .015, 'WAY', '#f6f6f2', { drawLettering(c, W, H) {
    c.font = `900 ${(H * 1.28).toFixed(1)}px Arial, Helvetica, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = '#f6f6f2'; c.save(); c.translate(W / 2, H * .97); c.scale(W * .96 / Math.max(1, c.measureText('WAY').width), 1); c.fillText('WAY', 0, 0); c.restore();
  } });
  g.face([f.p(u + w * .925, y + h * .66, d + .015), f.p(u + w * .965, y + h * .8, d + .015), f.p(u + w * .925, y + h * .94, d + .015)], '#f6f6f2', 'PLAIN', f.n);
}

/** Auto parts, pharmacy and smoke shop (5687): a long parapet over a canopy on tan piers, and the tall tan block with the blue board. */
export function partsStrip() {
  const o = kit(), { shell, near, far } = o, back = '#cfd0cc', brick = '#97543f';
  const E = frame([152.2, 3138.2], [152, 3073.2]), B = frame([155.8, 3108.4], [155.7, 3092.7]), z = v => 3138.2 - v, top = 5.75;
  // The hall, its low back wings, and the block standing 3.6 m out of the front.
  const hall = rect(119.9, 3073.2, 152.1, 3138.2), low = rect(115.9, 3083.4, 119.9, 3100), rear = [[109.7, 3126], [114.6, 3126], [114.6, 3100], [119.9, 3100], [119.9, 3138.4], [109.7, 3138.6]], block = [[152, 3092.7], [155.7, 3092.7], [155.8, 3108.4], [152, 3108.4]];
  shell.slab(hall, 4.75, '#dcdad2', 'MEMBRANE').slab(low, 3.6, '#dfe0dc', 'MEMBRANE').slab(rear, 4.35, '#a9adab', 'METALROOF').slab(block, 6.45, '#c9c7bf', 'MEMBRANE');
  for (const g of [near, far]) {
    const N = frame([152.1, 3073.2], [119.9, 3073.4]);
    g.quad(E, 0, -1, E.L, top + 1, 0, TAN, 'STUCCO').quad(N, 0, -1, N.L, 5.6, 0, brick, 'BRICK').walls(low, -1, 3.6, back, 'METAL').walls(rear, -1, 4.35, back, 'METAL').walls(block, -1, 6.6, TAN, 'STUCCO');
    g.quad(frame([119.9, 3073.4], [119.9, 3083.4]), 0, -1, 10, 5.6, 0, back, 'METAL');
  }
  // The grey fascia over the canopies stops at the block.
  for (const [a, b] of [[3138.2, 3108.4], [3092.7, 3073.2]]) {
    const u = z(a), w = a - b; near.box(E, u, 3.1, w, top - 3.1, .06, .36, FASCIA, 'STUCCO', { back: true }).box(E, u, top, w, .08, .1, .44, '#a9a79c'); far.quad(E, u, 3.1, w, top - 3.1, .06, FASCIA, 'STUCCO').quad(E, u, .1, w, 2.7, .05, '#4d4a45');
    canopy(near, E, u, w, 3.15, 3.55); far.quad(E, u, 2.87, w, .28, 3.55, EDGE).face([E.p(u, 3.15, 3.55), E.p(u + w, 3.15, 3.55), E.p(u + w, 3.15, 0), E.p(u, 3.15, 0)], '#d8d5cb', 'PLAIN', UP);
  }
  for (const v of [3137.7, 3132.8, 3128.2, 3123.6, 3119, 3114.4, 3109.7, 3091.2, 3086.6, 3082, 3077.6, 3073.7]) post(near, E, z(v), 3.2, .55, -.6, 2.9, '#c4b196');
  // South of the block: four glazed shops between tan piers (inferred from the neighbours).
  for (const [a, b] of [[3137.4, 3131.4], [3130, 3124.3], [3122.9, 3117], [3115.6, 3109.4]]) shopfront(near, E, z(a), a - b, 2.6, .1, { door: [z(a) + 1.45, 1.8], step: 1.5 });
  shopfront(near, E, z(3091.6), 6.1, 2.65, .05, { door: [z(3088.6), 1.8], step: 1.4 }); shopfront(near, E, z(3082.2), 8.6, 2.65, -.1, { door: [z(3079.3), 1.8], step: 1.45 });
  { const N = frame([152.1, 3073.2], [119.9, 3073.4]); shopfront(near, N, .25, 5.2, 2.65, -.1, { step: 1.3 }); canopy(near, N, 0, 5.8, 3.15, .35); }
  near.quad(E, z(3080.6), 1.85, .75, .3, .1, '#49b45c', 'PORCH_LAMP').quad(E, z(3074.5), 1.9, .4, .4, .1, '#d0487f', 'PORCH_LAMP');
  letters(near, E, z(3088.6), 4.75, 3.1, .42, .09, 'Chillicothe Family', '#26272a', "700 PXpx Georgia, 'Times New Roman', serif"); letters(near, E, z(3089.2), 4.1, 3.2, .7, .09, 'Pharmacy', '#26272a', "700 PXpx Georgia, 'Times New Roman', serif"); letters(near, E, z(3085.75), 4.1, 1, 1.1, .09, 'Rx', '#26272a', "700 PXpx Georgia, 'Times New Roman', serif");
  caps(near, E, z(3080.8), 4.5, 5.9, .72, .1, 'SMOKE MAVEN', '#eef2f4'); near.quad(E, z(3080.3), 4.18, 4.9, .14, .09, '#a9b8c4');
  // The block: blue board, glazed entrance at its south end, two joints, two red bollards.
  near.walls(block.map(([x, v]) => [x, v]), 6.45, 6.6, '#a99a84', 'PLAIN'); for (const u of [3.4, 14.2]) near.quad(B, u, 3.1, .05, 3.4, .012, '#8b7c69');
  near.box(B, 5, 3.45, 8.2, 2.6, .12, .1, '#2b409a'); far.quad(B, 5, 3.45, 8.2, 2.6, .05, '#2b409a');
  const hex = (r, d, c) => near.face([[-1, 0], [-.52, .98], [.52, .98], [1, 0], [.52, -.98], [-.52, -.98]].map(([a, b]) => B.p(6.4 + a * r, 4.75 + b * r, d)), c, 'PLAIN', B.n);
  hex(1.02, .13, '#f4f2ea'); hex(.93, .14, '#f0b92c'); near.quad(B, 5.5, 4.4, 1.8, .7, .15, '#f4f2ea').quad(B, 5.54, 4.45, 1.72, .6, .155, '#2b409a'); caps(near, B, 5.68, 4.53, 1.44, .44, .165, 'NAPA', '#f7f6f1');
  caps(near, B, 7.65, 4.35, 2.15, .82, .14, 'AUTO', '#f7f6f1', '900 PXpx Arial, Helvetica, sans-serif', -.18); caps(near, B, 9.95, 4.35, 2.85, .82, .14, 'PARTS', '#f0b92c', '900 PXpx Arial, Helvetica, sans-serif', -.18);
  shopfront(near, B, 2.6, 4.1, 3, 0, { door: [3.65, 2], step: 1, colour: '#c9cac6', sill: .15 }); near.quad(B, 2.6, 2.3, 4.1, .3, .1, '#dfe2e0');
  for (const u of [7.6, 8.4]) post(near, B, u, .7, .26, -.2, .85, '#b2392f', 'PLAIN');
  const R = frame([155.7, 3092.7], [152.1, 3092.7]); pipe(near, R, 1.1, 6.4, '#5c554b');
  for (const [x, v] of [[140.5, 3085], [147, 3099], [128, 3104]]) near.post(x, v, 1.6, 4.75, 5.7, '#b9bbb8', 'METAL');
  return site([156.5, 3100], o);
}

/** Hardware store (6295): a dark ribbed front board over a deep walk, white piers, brick behind; two low links with canopies to the north. */
export function hardwareStore() {
  const o = kit(), { shell, near, far } = o, dark = '#3f4247', brick = '#8c4a3c', walk = '#6f4238', metal = '#e0cb95', eave = '#ecebe6';
  const F = frame([160, 3203.3], [159.4, 3170.4]), W = frame([156.8, 3203.2], [156.3, 3170.4]), v = z => 3203.3 - z;
  const hall = [[113.4, 3170.6], [156.3, 3170.4], [156.8, 3203.2], [114.6, 3203.6]], L1 = [[141.3, 3154.5], [157.4, 3154.3], [157.9, 3170.4], [141.6, 3170.5]], L2 = [[146.6, 3139.1], [155.6, 3138.8], [155.9, 3154.4], [146.9, 3154.5]];
  // Low gable over the hall, ridge east-west; the front board stands above it.
  const y = [4.05, 4.65, 3.95], g0 = x => [[x[0], y[0], 3170.3], [x[1], y[0], 3170.3], [x[1], y[1], 3186.6], [x[0], y[1], 3186.6]];
  shell.face(g0([113.2, 159.4]), '#7f8482', 'METALROOF', UP).face([[113.3, y[1], 3186.6], [159.7, y[1], 3186.6], [160, y[2], 3203.7], [114.4, y[2], 3203.7]], '#7f8482', 'METALROOF', UP);
  shell.slab(L1, 3.75, '#a4a8a6', 'METALROOF').slab(L2, 5, '#6d706e', 'MEMBRANE');
  for (const g of [near, far]) {
    g.quad(W, 0, -1, W.L, 5, 0, walk, 'BRICK'); const s = frame([114.6, 3203.6], [156.8, 3203.2]), w = frame([113.4, 3170.6], [114.6, 3203.6]), n = frame([141.6, 3170.5], [113.4, 3170.6]);
    g.quad(s, 0, -1.6, s.L, 5.6, 0, metal, 'METAL').quad(n, 0, -.6, n.L, 4.7, 0, metal, 'METAL').face([w.p(0, -1, 0), w.p(w.L, -1.6, 0), w.p(w.L, y[2], 0), w.p(w.L / 2, y[1], 0), w.p(0, y[0], 0)], metal, 'METAL', w.n);
    g.walls(L1, -.5, 3.75, metal, 'METAL').walls(L2, 0, 5, brick, 'BRICK').quad(F, 0, 3.2, F.L, 2.5, 0, dark, 'METAL');
  }
  near.box(F, 0, 3.2, F.L, 2.5, 0, .5, dark, 'METAL', { back: true, bottom: true }).quad(F, 0, 3.2, F.L, .1, .03, '#d9d8d2').box(F, -.05, 5.66, F.L + .1, .1, .05, .6, '#2d2f33');
  near.face([F.p(0, 3.2, 0), F.p(F.L, 3.2, 0), W.p(W.L, 3.2, 0), W.p(0, 3.2, 0)], '#d3cfc4', 'PLAIN', DOWN); near.face([F.p(0, .06, .9), F.p(F.L, .06, .9), W.p(W.L, .06, 0), W.p(0, .06, 0)], '#b9b5aa', 'CONCRETE', UP).quad(F, 0, -1, F.L, 1.06, .9, '#b9b5aa', 'CONCRETE');
  for (const u of [0, F.L]) near.face([F.p(u, -1, .9), F.p(u, .06, .9), F.p(u, .06, -3.2), F.p(u, -1, -3.2)], '#b9b5aa', 'CONCRETE', F.t.map(v => u ? v : -v));
  for (const e of [[F.p(0, 3.2, 0), W.p(0, 3.2, 0), W.p(0, 4, 0), F.p(0, 5.7, 0)], [F.p(F.L, 3.2, 0), W.p(W.L, 3.2, 0), W.p(W.L, 4, 0), F.p(F.L, 5.7, 0)]]) shell.face(e, dark, 'METAL', e[0][2] > 3190 ? [0, 0, 1] : [0, 0, -1]);
  for (const z of [3201.4, 3184.6, 3171.2]) near.box(F, v(z) - .7, -.4, 1.4, 3.6, -.12, .6, '#e2e0d9', 'STUCCO', { back: true });
  for (const z of [3201.4, 3184.6]) far.quad(F, v(z) - .7, -.4, 1.4, 3.6, -.1, '#e2e0d9');
  // WESTLAKE ACE HARDWARE, the red word taller; the small orange board at the south end.
  const plain = '900 PXpx "Trebuchet MS", Arial, sans-serif'; caps(near, F, v(3193.9), 3.86, 6.8, 1.05, .05, 'Westlake', '#efeeea', plain, -.12); caps(near, F, v(3186.8), 3.86, 3.2, 1.28, .05, 'ACE', '#d3323a', '900 PXpx Arial, Helvetica, sans-serif', -.12); caps(near, F, v(3183.2), 3.86, 7.2, 1.05, .05, 'Hardware', '#efeeea', plain, -.12);
  far.quad(F, v(3193.9), 4.05, 6.6, .55, .04, '#c4c4c1').quad(F, v(3186.7), 3.95, 3, .95, .04, '#d3323a').quad(F, v(3183.1), 4.05, 7, .55, .04, '#c4c4c1');
  near.box(F, v(3199.4), 4, 2.2, .95, .08, .07, '#e2553a').quad(F, v(3199) , 4.5, 1.4, .16, .09, '#f3d9cf').quad(F, v(3199), 4.24, 1.4, .1, .09, '#f3d9cf');
  // Under the board: a pale display window at the south end, brick, and the glazed entrance north of the middle pier (inferred).
  const w0 = z => 3203.2 - z; near.box(W, w0(3202), .5, 2.8, 2.2, .06, .06, '#dcd6c6').quad(W, w0(3201.8), .65, 2.4, 1.9, .07, glass(.3), 'GLASS');
  shopfront(near, W, w0(3182.6), 9.8, 2.75, .06, { door: [w0(3178.9), 2.4], step: 1.4 });
  // Garden goods along the brick: pallets of bags, planters.
  for (const [z, c] of [[3198.2, '#a89a7d'], [3196.4, '#7d6a52'], [3190.4, '#b9ad94'], [3188.4, '#8d5a45']]) near.box(W, w0(z), .06, 1.3, .55, 1.5, 1.1, c, 'PLAIN');
  for (const z of [3194.6, 3193.2, 3191.7, 3187]) { const [x, , q] = W.p(w0(z), 0, 1); shrub(near, [x, q], .5, .9, '#5f7f45'); }
  // Links: parapet and canopy from the scan, glass like the neighbours'.
  for (const [poly, a, b, top, cy, d, base] of [[L1, [157.9, 3170.4], [157.4, 3154.3], 6.1, 3.75, 2, .55], [L2, [155.9, 3154.4], [155.6, 3138.8], 6.4, 4.1, 2.4, 1.05]]) {
    const f = frame(a, b); near.box(f, 0, cy, f.L, top - cy, .06, .35, FASCIA, 'STUCCO', { back: true }).box(f, 0, top, f.L, .08, .1, .42, '#a9a79c'); far.quad(f, 0, cy, f.L, top - cy, .06, FASCIA, 'STUCCO').quad(f, 0, base, f.L, 2.6, .04, '#4d4a45').quad(f, 0, cy - .28, f.L, .28, d, EDGE);
    near.quad(f, 0, base - .6, f.L, cy - base + .6, .02, TAN, 'STUCCO'); canopy(near, f, 0, f.L, cy, d); for (let u = .4; u < f.L; u += (f.L - .8) / 3) post(near, f, u, d - .3, .4, -.2, cy - .2, '#c4b196');
    for (let k = 0; k < 2; k++) shopfront(near, f, .8 + k * f.L / 2, f.L / 2 - 1.6, 2.5, base, { door: [1.9 + k * f.L / 2, 1.8], step: 1.5 });
  }
  // The back (4772): white eave line, a grey door, the two meters.
  const w = frame([113.4, 3170.6], [114.6, 3203.6]); near.box(w, 19.8, -.9, 1.1, 2.2, .06, .06, '#9a9fa6', 'DOOR').quad(w, 0, -1.4, w.L, 1.15, .05, '#a7a39a', 'CONCRETE').face([w.p(0, y[0] - .32, .08), w.p(w.L / 2, y[1] - .32, .08), w.p(w.L / 2, y[1], .08), w.p(0, y[0], .08)], eave, 'PLAIN', w.n).face([w.p(w.L / 2, y[1] - .32, .08), w.p(w.L, y[2] - .32, .08), w.p(w.L, y[2], .08), w.p(w.L / 2, y[1], .08)], eave, 'PLAIN', w.n);
  for (const [u, y, k, c] of [[1.9, 1.05, .34, '#d9dad6'], [2.6, 1, .28, '#5e6163'], [3.3, 1, .28, '#5e6163'], [5.9, 1.1, .4, '#b3b6b4'], [10.4, 2, .5, '#8f8a80']]) near.box(w, u, y, k, k * 1.25, .2, .18, c, 'METAL'); for (const u of [3.05, 6.1, 7.4]) near.box(w, u, .1, .06, 3.6, .09, .06, '#a9a48f', 'METAL');
  near.quad(frame([141.6, 3170.5], [113.4, 3170.6]), 0, 3.8, 28.2, .25, .1, eave); near.walls([[114.4, 3203.6], [117.7, 3203.5], [117.9, 3208.8], [114.8, 3209]], -2, 2.6, metal, 'METAL').slab([[114.4, 3203.6], [117.7, 3203.5], [117.9, 3208.8], [114.8, 3209]], 2.6, '#c9c8c2', 'METALROOF');
  for (const [x, z] of [[117.8, 3178.5], [140.5, 3177.7], [118.5, 3196.5], [132.8, 3196], [145.6, 3195.8]]) near.post(x, z, 1.3, 4, 5.2, '#c3c5c2', 'METAL');
  return site([161.5, 3186], o);
}

/** Clothes shop and sandwich shop (6294, 5687, 5091): cream fronts under a white canopy on posts, brick at Olive Street, tan and cream block round the back. */
export function clothesStrip() {
  const o = kit(), { shell, near, far } = o, brick = '#80594e', pale = '#d9d3c7', side = '#cdbaa3', teal = '#4f9a9c';
  const S = frame([108.3, 3057.4], [165, 3057.2]), E = frame([165, 3057.2], [164.5, 3033.6]), W = frame([108.3, 3046.7], [108.3, 3057.4]), u = x => x - 108.3;
  const west = [[108.3, 3046.7], [133.8, 3046.5], [133.8, 3057.3], [108.3, 3057.4]], mid = rect(133.8, 3034.4, 147, 3057.3), east = [[147, 3034.1], [164.5, 3033.6], [165, 3057.2], [147, 3057.3]];
  const floor = x => x < 140 ? 1.1 - (x - 110) * .7 / 30 : .4 - (x - 140) * .5 / 24; // the walk falls 1.2 m from Olive Street to the east end
  shell.slab(west, 4.4, '#e2e0d9', 'MEMBRANE').slab(mid, 4.7, '#eceae4', 'MEMBRANE').slab(east, 5.75, '#dddbd3', 'MEMBRANE');
  for (const g of [near, far]) {
    g.quad(S, 0, -.6, 25.5, 5.7, 0, CREAM, 'STUCCO').quad(S, 25.5, -.8, S.L - 25.5, 6.9, 0, CREAM, 'STUCCO').quad(E, 0, -1, E.L, 7.1, 0, side, 'STUCCO').quad(W, 0, -.2, W.L, 4.65, 0, brick, 'BRICK').quad(W, W.L - 1.3, 4.4, 1.3, .7, .001, brick, 'BRICK');
    const n = frame([164.5, 3033.6], [147, 3034.1]), m = frame([147, 3034.4], [133.8, 3034.4]), k = frame([133.8, 3034.4], [133.8, 3046.5]), l = frame([133.8, 3046.5], [108.3, 3046.7]);
    g.quad(n, 0, -1, n.L, 7.1, 0, pale, 'STUCCO').quad(m, 0, -1, m.L, 5.8, 0, pale, 'STUCCO').quad(k, 0, -1, k.L, 5.8, 0, pale, 'STUCCO').quad(l, 0, -.4, l.L, 4.85, 0, pale, 'STUCCO');
  }
  // Parapets, their thin metal edge, the canopy and its posts.
  for (const [a, b, top] of [[0, 25.5, 5.1], [25.5, S.L, 6.1]]) near.quad(frame([108.3 + b, 3057], [108.3 + a, 3057]), 0, 4.2, b - a, top - 4.2, 0, pale).box(S, a, top, b - a, .07, .05, .45, '#b9b3a4');
  near.quad(frame([134, 3057], [134, 3057.4]), 0, 4.4, .4, 1.7, 0, CREAM, 'STUCCO'); near.box(E, 0, 6.1, E.L, .07, .05, .3, '#b9a68f'); canopy(near, S, .1, S.L - .3, 3.75, 3.6);
  far.quad(S, 0, 3.47, S.L, .28, 3.6, EDGE).face([S.p(0, 3.75, 3.6), S.p(S.L, 3.75, 3.6), S.p(S.L, 3.75, 0), S.p(0, 3.75, 0)], '#dddad0', 'PLAIN', UP).quad(S, .6, .8, 44, 2.4, .03, '#4d4a45').quad(S, u(158.8), .1, 4.4, 2.9, .03, '#4d4a45');
  for (let k = 0; k < 12; k++) { const x = 109.3 + k * 4.92; post(near, S, u(x), 3.35, .16, floor(x) - .5, 3.5, '#eceae4', 'METAL'); }
  // West of the clothes shop: glazed shops between tan piers.
  for (const [a, b] of [[109.2, 114.2], [115.4, 120.6], [121.8, 127], [128.2, 133.2], [134.6, 139.2], [140.2, 144.6]]) shopfront(near, S, u(a), b - a, 2.45, floor((a + b) / 2), { door: [u(a) + 1.35, 1.7], step: 1.3 });
  for (const [a, b] of [[146.7, 149.8], [152.5, 156.3]]) shopfront(near, S, u(a), b - a, 2.75, floor(b), { step: 1.6, colour: '#6f6a62', sill: .1 }); shopfront(near, S, u(150.1), 2, 2.75, floor(151), { door: [u(150.2), 1.8], step: 2, colour: '#d5d6d3', sill: .1 });
  shopfront(near, S, u(158.8), 4.4, 2.85, .08, { door: [u(161), 1.8], step: 1.1, colour: '#cfcfca' });
  // The arched white panel with the shop's name, the two green boards, a small white board on the west part.
  const [a0, a1] = [u(145.4), u(157.6)], arch = Array.from({ length: 9 }, (_, i) => S.p(a1 - (a1 - a0) * i / 8, 5.35 + .7 * Math.sin(Math.PI * i / 8) ** .8, .12)), foot = 3.8;
  near.face([S.p(a0, foot, .12), S.p(a1, foot, .12), ...arch], '#eef1ea', 'PLAIN', S.n); arch.slice(1).forEach((p, i) => near.face([arch[i], p, [p[0], p[1] + .07, p[2] + .02], [arch[i][0], arch[i][1] + .07, arch[i][2] + .02]], teal, 'PLAIN', S.n)); far.quad(S, a0, foot, a1 - a0, 2, .08, '#eef1ea');
  near.label(S, u(147), 4, 9.2, 1.3, .14, 'maurices', teal, { drawLettering(c, W2, H) { c.font = `600 ${(H * 1.12).toFixed(1)}px "Century Gothic", "Avenir Next", Futura, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = teal; c.save(); c.translate(W2 / 2, H * .9); c.scale(W2 * .97 / Math.max(1, c.measureText('maurices').width), 1); c.fillText('maurices', 0, 0); c.restore(); } });
  subway(near, S, u(158), 4.25, 5.7, 1.5, .16); subway(near, E, 1.05, 4.75, 5.2, 1.2, .16); far.quad(S, u(158), 4.25, 5.7, 1.5, .08, '#2f8a43').quad(E, 1.05, 4.75, 5.2, 1.2, .08, '#2f8a43');
  near.box(S, u(128.6), 4, 2.2, .85, .08, .07, '#eeeeea');
  // East side: the shaded window; roof units; the gas meters and their pipes at the brick end.
  shopfront(near, E, 1.2, 2.6, 1.45, 1.15, { step: 1.3, colour: '#cfcfca', sill: .08 }); near.post(158, 3047, 1.3, 5.75, 6.75, '#a9aaa6', 'METAL'); near.post(159.5, 3041, 1.6, 5.75, 7, '#4b4c4a', 'METAL'); near.post(111.6, 3053.8, 1.7, 4.4, 5.55, '#a5a6a1', 'METAL'); near.post(118, 3049, 1.2, 4.4, 5.1, '#c4bfae', 'METAL');
  for (const [x, h] of [[8.5, 3.6], [9.2, 2.9]]) near.box(W, x, 1.6, .06, h - .2, .1, .06, '#c3bdb4', 'METAL'); near.box(W, 8, 1.9, 2, .06, .12, .06, '#c3bdb4', 'METAL'); for (const x of [8.1, 8.8, 9.5]) near.box(W, x, 1.2, .3, .42, .22, .18, '#a7aaa6', 'METAL');
  return site([160, 3058.6], o);
}

/** Rows as in photo-halls.js. */
export const SOUTHTOWN = [
  [523767340, 'South Washington Street', [203.01, 3028.48], [5687, 4771], 'parts-strip', partsStrip, 75],
  [260776125, 'South Washington Street', [203.47, 3124.21], [6295, 4772], 'hardware-store', hardwareStore, 75],
  [32466272, 'South Washington Street', [203.01, 3028.48], [5687, 6294, 5091], 'clothes-strip', clothesStrip, 75],
];
