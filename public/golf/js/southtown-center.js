// Shop rows on South Washington Street: the loan company's at Green Street (1761, 1759) and the shopping centre, drawn whole from the newest street photos: 5687, 6294 and 6295 (Jun 2026) for the fronts,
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

/** The loan company's board: teal running into lime green, light and heavy lettering, three small figures. */
function loanBoard(g, f, u, y, w, h, d, inset = 0) {
  ['#2f8fa8', '#36988f', '#3fa377', '#52ae5e', '#6fb94c', '#8cc540'].forEach((c, i) => g.quad(f, u + w * i / 6, y, w / 6 + .005, h, d, c));
  const a = u + w * (.02 + inset), k = w * (.73 - inset * .6), b = y + h * .24, t = h * .52;
  caps(g, f, a, b, k * .41, t, d + .02, 'Lend', '#f3f7f5', '500 PXpx "Trebuchet MS", Arial, sans-serif', -.1); caps(g, f, a + k * .41, b, k * .59, t, d + .02, 'Nation', '#f7faf8', '800 PXpx "Trebuchet MS", Arial, sans-serif');
  for (const [i, m] of [[0, .8], [1, 1], [2, .8]]) { const x = a + k + w * (.045 + i * .032), r = h * .05; g.quad(f, x, b + t * .1, w * .013, t * .62 * m, d + .02, '#f3f7f5').quad(f, x - r * .3, b + t * .82 * m, r * 1.6, r * 1.8, d + .02, '#f3f7f5'); }
}
/** Loan company, bolt shop and phone shop at Green Street (1761, 1759, 1760): a grey ribbed band standing 1.3 m out over a white and grey steel
    front, plain brick round the corner with its meters and conduits, and the three-board pole sign. No photo shows the south and west walls. */
export function loanStrip() {
  const o = kit(), { shell, near, far } = o, brick = '#9b4934', grey = '#727679', white = '#f1f1ee', dark = '#262729', block = '#83857f', steel = '#aab0b1';
  const ring = [[154.63, 3406.52], [181.5, 3406.25], [181.75, 3429], [182.2, 3469.65], [157.73, 3469.95], [157.44, 3445.42], [155.08, 3445.45]];
  const N = frame([181.5, 3406.25], [154.63, 3406.52]), E = frame([182.2, 3469.65], [181.5, 3406.25]), z = v => 3469.65 - v, roof = x => 5.95 + (x - 154.63) * .018, out = 1.3, lo = 4.15, hi = 6.75, clad = 6.45;
  shell.face(ring.map(([x, v]) => [x, roof(x), v]), '#8e8c87', 'MEMBRANE', UP);
  for (const g of [near, far]) {
    g.face([N.p(clad, -1, 0), N.p(N.L, -1, 0), N.p(N.L, 6, 0), N.p(17.1, 6.15, 0), N.p(17.1, 6.32, 0), N.p(8.4, 6.42, 0), N.p(8.4, 6.6, 0), N.p(clad, 6.6, 0)], brick, 'BRICK', N.n);
    for (let i = 3; i < ring.length; i++) { const f = frame(ring[i], ring[(i + 1) % ring.length]); g.quad(f, 0, -1, f.L, 7.05, 0, brick, 'BRICK'); }
    for (const [f, u, w] of [[N, -.03, clad + .03], [E, 0, E.L + .03]]) g.quad(f, u, -1, w, 2.1, .03, grey, 'METAL').quad(f, u, 1.1, w, lo - 1.1, .03, white, 'METAL');
    // The band, its tan underside, its back above the roof.
    g.quad(E, 0, lo, E.L, hi - lo, out, grey, 'METAL').quad(N, -out, lo, clad + out, hi - lo, .06, grey, 'METAL');
    const s = frame(E.p(0, 0, 0).filter((_, i) => i !== 1), E.p(0, 0, out).filter((_, i) => i !== 1)); g.quad(s, 0, lo, s.L, hi - lo, 0, grey, 'METAL');
    g.face([E.p(0, lo, 0), E.p(E.L, lo, 0), E.p(E.L, lo, out), E.p(0, lo, out)], '#c9ad84', 'PLAIN', DOWN);
  }
  shell.face([E.p(0, hi, out), E.p(E.L, hi, out), E.p(E.L, hi, .4), E.p(0, hi, .4)], '#8f8d83', 'PLAIN', UP).face([E.p(0, 6, .4), E.p(E.L, 6, .4), E.p(E.L, hi, .4), E.p(0, hi, .4)], '#8b8e90', 'METAL', E.n.map(v => -v));
  near.box(E, 0, hi - .02, E.L, .14, out + .05, .1, '#8f8a79').box(N, -out, hi - .02, clad + out, .14, .11, .1, '#8f8a79').box(N, clad, 6.58, 1.95, .1, .06, .2, '#c9c7bf').box(N, 8.4, 6.34, 8.7, .1, .05, .2, '#d8d7d1').box(N, 17.1, 6.04, N.L - 17.1, .1, .05, .2, '#d8d7d1');
  // Shops along the lot, from Green Street southward.
  const win = (a, b, o2 = {}) => shopfront(near, E, z(b), b - a, 1.7, .82, { step: 1.2, colour: dark, sill: .07, ...o2 }), entry = (a, b) => shopfront(near, E, z(b), b - a, 2.45, .05, { door: [z(b) + (b - a) * .3, (b - a) * .42], step: (b - a) / 2, colour: dark, sill: .1 });
  win(3407.86, 3411.4); win(3412.66, 3416.28); entry(3417.8, 3420.1); win(3428.7, 3432.3); win(3433.9, 3437.85); entry(3440.8, 3443.2); win(3445.5, 3449.5); win(3450.6, 3453.4); entry(3455, 3456.4); entry(3457.5, 3458.8); win(3460, 3463.9); win(3465, 3468.5);
  for (const [a, b] of [[3407.86, 3411.4], [3412.66, 3416.28], [3428.7, 3432.3], [3433.9, 3437.85], [3445.5, 3449.5], [3450.6, 3453.4], [3460, 3463.9], [3465, 3468.5]]) far.quad(E, z(b), .82, b - a, 1.7, .06, '#34383b');
  for (const [a, b] of [[3417.8, 3420.1], [3440.8, 3443.2], [3455, 3458.8]]) far.quad(E, z(b), .05, b - a, 2.45, .06, '#34383b');
  for (const [a, b] of [[3428.7, 3432.3], [3433.9, 3437.85]]) { const w = (b - a) / 3; near.quad(E, z(b) + .1, .92, w - .1, 1.5, .065, '#6d757c').quad(E, z(b) + w, .92, w, 1.5, .065, '#2c55c4').quad(E, z(b) + 2 * w, .92, w - .1, 1.5, .065, '#79705f'); }
  near.quad(E, z(3442.3), .6, .75, 1.7, .1, '#2c55c4').quad(E, z(3448.1), .95, .8, 1.45, .065, '#7fa8cf').quad(E, z(3409.1), 1.05, 1.05, 1.15, .065, '#dfe6e4').quad(E, z(3409), 1.35, .85, .75, .07, '#33454e').quad(E, z(3415), 1.05, 1, 1.25, .065, '#dfe6e4').quad(E, z(3414.9), 1.5, .8, .7, .07, '#33454e');
  loanBoard(near, E, z(3416.8), 4.9, 4.9, 1, out + .06); far.quad(E, z(3416.8), 4.9, 4.9, 1, out + .06, '#4fab66');
  caps(near, E, z(3439), 4.98, 4.35, .92, out + .05, 'FASTENAL', '#35363a', '900 PXpx Arial, Helvetica, sans-serif', -.22);
  // Green Street: framed board, shop window, steel door, two small windows, blocked openings.
  near.box(N, .375, 4.88, 4.15, 1.1, .32, .26, '#8d9091', 'PLAIN', { bottom: true }); loanBoard(near, N, .53, 5.01, 3.85, .84, .335, .06); far.quad(N, .375, 4.88, 4.15, 1.1, .1, '#4aa56f');
  shopfront(near, N, .72, 3.78, 1.78, .83, { step: 1.2, colour: dark, sill: .07 }); far.quad(N, .72, .82, 3.78, 1.8, .06, '#34383b');
  near.quad(N, 7.28, .05, 1.2, 2.24, .04, '#f2f2ef').quad(N, 7.42, .08, .92, 2.08, .055, '#dcd9cb', 'DOOR'); far.quad(N, 7.28, .05, 1.2, 2.24, .05, '#ecebe4');
  near.quad(N, 11.95, 1.5, 1, 1.02, .04, '#ded9cf').quad(N, 12.02, 1.6, .86, .85, .05, '#cfcac0').quad(N, 13.85, 1.55, 1, 1, .04, '#e6e3da').quad(N, 13.93, 1.66, .84, .82, .055, glass(.12), 'GLASS'); for (const u of [11.9, 13.8]) near.box(N, u, 1.45, 1.1, .08, .08, .08, '#a87c6c', 'BRICK');
  for (const u of [19.7, 23.3]) near.quad(N, u, .9, 1.48, 2.1, .02, block, 'BLOCK');
  // Conduits, meters and gas pipes on the brick.
  const bar = (u, y, w, h, c = steel, d = .09) => near.box(N, u, y, w, h, d, .08, c, 'METAL');
  bar(15.94, 1.5, .06, 2.6); bar(15.94, 4.05, 10.8, .06); bar(21.1, 1.27, .08, 4.4); bar(21.1, 1.27, 3.2, .07); bar(22.55, 2.4, .1, 3.2); bar(22.55, 2.35, 3.2, .1); bar(23.1, 4.25, 3.3, .05); bar(26.35, 1.9, .05, 2.4); bar(26.52, 1.9, .05, 2.2);
  for (const [u, y, w, h] of [[16.4, 1.5, .5, .42], [15.3, 1.32, .16, .22], [15.62, 1.32, .16, .22], [16, 1.32, .16, .22], [17.05, 1.36, .16, .22], [15.5, .95, .2, .24], [16.4, .72, .22, .24], [16.8, .72, .22, .24], [24.3, 1.2, .42, .78], [25.7, 2, .42, .5], [25.4, 1.5, .3, .38], [25.72, 1.5, .3, .38], [26.04, 1.5, .3, .38], [26.32, 1.15, .4, .8]]) bar(u, y, w, h, '#b3b8b9', .2);
  bar(17.6, .84, 2, .05, '#8c918f'); for (let i = 0; i < 5; i++) bar(17.65 + i * .42, .36, .28, .4, '#7e8a92', .26);
  near.box(N, 13.05, 1.1, .03, 5, .03, .03, '#2b2624');
  shell.prism(rect(164.8, 3407.2, 165.8, 3408.2), 5.5, 7.9, '#8f3d2b', 'BRICK', { topColour: '#6b6b6b', topMat: 'PLAIN' });
  // Wheel stops on the lot.
  for (let i = 0; i < 13; i++) near.box(E, z(3410 + i * 2.75), -.05, 1.75, .17, 2.6, .15, '#c9c5b8', 'CONCRETE'); for (const u of [.1, 3.3]) near.box(N, u, -.05, 2.1, .17, 1.2, .15, '#c4c0b4', 'CONCRETE');
  // The pole sign at the street: two grey posts, orange, white and green board on both faces.
  for (const x of [193.4, 196.2]) { near.post(x, 3426, .22, -.4, 6.05, '#6f746f', 'METAL'); far.quad(frame([x + .11, 3426], [x - .11, 3426]), 0, 0, .22, 6.05, 0, '#6f746f'); }
  for (const f of [frame([196.05, 3425.85], [193.55, 3425.85]), frame([193.55, 3426.15], [196.05, 3426.15])]) {
    const back = [[5.03, .98, '#d05a31', '#3b3c3d'], [3.92, .88, '#e8e9ee', '#c9cacb'], [2.95, .84, '#43a24c', '#8a8f8c']];
    for (const [y, h, c, e] of back) { near.box(f, 0, y, 2.5, h, 0, .15, e, 'PLAIN', { bottom: true }).quad(f, .06, y + .05, 2.38, h - .1, .012, c); far.quad(f, 0, y, 2.5, h, 0, c); }
    const disc = (r, c, d) => near.face(Array.from({ length: 12 }, (_, i) => f.p(.86 + r * Math.cos(i * Math.PI / 6), 5.53 + r * Math.sin(i * Math.PI / 6), d)), c, 'PLAIN', f.n); disc(.33, '#f1f4f8', .018);
    for (const [y, k, h] of [[-.25, .2, .07], [-.11, .29, .09], [.03, .31, .09], [.16, .26, .07], [.26, .15, .05]]) near.quad(f, .86 - k, 5.53 + y - h / 2, k * 2, h, .024, '#3f74c0');
    letters(near, f, 1.32, 5.28, .72, .42, .02, 'at&t', '#f0dccf', '500 PXpx Arial, Helvetica, sans-serif'); caps(near, f, .32, 4.34, 1.9, .34, .02, 'FASTENAL', '#1b1c1f', '900 PXpx Arial, Helvetica, sans-serif', -.2); near.quad(f, .25, 4.2, 2.02, .06, .02, '#3a56a8').quad(f, .3, 4.09, 1.95, .05, .02, '#8a94b4');
    caps(near, f, .4, 3.2, .62, .24, .02, 'Lend', '#eef5ee', '500 PXpx "Trebuchet MS", Arial, sans-serif', -.1); caps(near, f, 1.02, 3.2, .85, .24, .02, 'Nation', '#eef5ee', '800 PXpx "Trebuchet MS", Arial, sans-serif'); for (const i of [0, 1, 2]) near.quad(f, 1.98 + i * .07, 3.22, .03, .22, .02, '#dff0df');
  }
  return site([188, 3420], o, ring);
}

/** Boot shop (5002, 6612): blended brick front block under a shingled canopy on pine posts, a stepped brick gable behind it, the long hall with
    its low south room, and the three-post sign by the garden centre's fence. */
export function bootShop() {
  const o = kit(), { shell, near, far } = o, red = '#865247', dark = '#66403a', blend = '#94806b', pine = '#bd935d', cope = '#e6e4dc', shingle = '#97877a', wood = '#6b4c37';
  const X = 184, Z0 = 3237.5, Z1 = 3256, E = frame([X, Z1], [X, Z0]), S = frame([160.5, Z1], [X, Z1]), N = frame([X, Z0], [152.6, Z0]), W = frame([152.6, Z0], [152.8, 3262]), L = frame([152.8, 3262], [160.5, 3262]), K = frame([160.5, 3262], [160.5, Z1]);
  const z = v => Z1 - v, s = x => x - 160.5, n = x => X - x, head = 3.5, cap = 4.3;
  // Roofs: flat white front block, shallow white arch over the hall, the low room.
  shell.slab(rect(175.3, Z0, X, Z1), 3.7, '#e8e4da', 'MEMBRANE').slab(rect(152.8, Z1, 160.5, 3262), 4.3, '#e9e8e3', 'MEMBRANE');
  const arch = [[Z0, 5.35], [3240, 5.95], [3243, 6.6], [3247, 6.9], [3250.5, 6.6], [3253, 5.95], [Z1, 5.35]];
  arch.slice(1).forEach(([v, y], i) => shell.face([[152.6, arch[i][1], arch[i][0]], [175, arch[i][1], arch[i][0]], [175, y, v], [152.6, y, v]], '#ecebe6', 'MEMBRANE', [0, 1, (v + arch[i][0]) / 2 < 3247 ? -.3 : .3]));
  // Stepped gables at both ends of the hall.
  const steps = [[Z1 + .1, 6.05], [3254.2, 6.7], [3251.8, 7.3], [3243.3, 6.7], [3240.8, 6.05]], edge = (i) => i < steps.length - 1 ? steps[i + 1][0] : Z0;
  for (const g of [near, far]) {
    for (const [x, d] of g === near ? [[175.2, 1], [152.6, -1]] : [[175.2, 1]]) steps.forEach(([v, y], i) => { const a = frame([x, v], [x, edge(i)]), b = frame([x - .25 * d, edge(i)], [x - .25 * d, v]), front = d > 0 ? a : frame([x, edge(i)], [x, v]), rear = d > 0 ? b : frame([x + .25, v], [x + .25, edge(i)]);
      g.quad(front, 0, d > 0 ? 3.6 : -1, front.L, y - (d > 0 ? 3.6 : -1), 0, red, 'BRICK'); if (g === near) near.quad(rear, 0, 5.2, rear.L, y - 5.2, 0, red, 'BRICK').box(front, -.04, y, front.L + .08, .1, .05, .35, cope); });
    g.quad(S, 0, -1, s(175.2), 6.65, 0, red, 'BRICK').quad(N, n(175.2), -1, N.L - n(175.2), 6.65, 0, red, 'BRICK');
    if (g === far) far.quad(frame([152.6, Z0], [152.6, Z1]), 0, -1, Z1 - Z0, 7.4, 0, red, 'BRICK');
    // Front block and the low room: brick parapets above the canopy, blended brick below it.
    for (const [f, a, b] of [[E, 0, E.L], [S, s(175.2), S.L], [N, 0, n(175.2)]]) g.quad(f, a, 2.4, b - a, cap - 2.4, 0, f === S ? red : dark, 'BRICK').quad(f, a, -1, b - a, 3.4, 0, blend, 'BLENDED_BRICK');
    g.quad(S, 0, -1, s(175.2), 3.4, .02, blend, 'BLENDED_BRICK'); for (const f of [L, K]) g.quad(f, 0, 2.4, f.L, 2.4, 0, f === K ? dark : red, 'BRICK').quad(f, 0, -1, f.L, 3.4, 0, blend, 'BLENDED_BRICK'); g.quad(W, W.L - 6, -1, 6, 5.8, 0, red, 'BRICK');
  }
  for (const [f, a, b] of [[E, -.05, E.L + .05], [S, s(175.2), S.L + .05], [N, -.05, n(175.2)]]) near.box(f, a, cap, b - a, .1, .06, .3, cope).quad(frame(f.p(b, 0, -.24).filter((_, i) => i !== 1), f.p(a, 0, -.24).filter((_, i) => i !== 1)), 0, 3.6, b - a, cap - 3.6, 0, red, 'BRICK');
  for (const f of [L, K]) near.box(f, 0, 4.8, f.L, .1, .06, .3, cope); near.box(S, 0, 5.62, s(175), .1, .06, .3, cope).box(N, n(175), 5.62, N.L - n(175), .1, .06, .3, cope);
  // The canopy: shingles from the brick down to a pine fascia, hipped at the corners; boarded underneath.
  const out = 1.95, eave = 2.42, foot = 2.2, inner = [[176, Z0], [X, Z0], [X, Z1], [160.5, Z1], [160.5, 3262], [152.8, 3262]], outer = [[176, Z0 - out], [X + out, Z0 - out], [X + out, Z1 + 1.5], [162.4, Z1 + 1.5], [162.4, 3263.4], [152.8, 3263.4]];
  for (let i = 0; i < 5; i++) { const [a, b, c, d] = [inner[i], inner[i + 1], outer[i + 1], outer[i]], m = [(c[0] + d[0] - a[0] - b[0]) / 2, 1.6, (c[1] + d[1] - a[1] - b[1]) / 2];
    shell.face([[a[0], head, a[1]], [b[0], head, b[1]], [c[0], eave, c[1]], [d[0], eave, d[1]]], shingle, 'SHINGLE', m);
    const f = frame(d, c), g = f.n[0] * m[0] + f.n[2] * m[2] > 0 ? f : frame(c, d); near.box(g, 0, foot, g.L, eave - foot + .02, .02, .06, pine, 'PLAIN'); far.quad(g, 0, foot, g.L, eave - foot, .02, pine);
    near.face([[a[0], eave - .1, a[1]], [b[0], eave - .1, b[1]], [c[0], eave - .1, c[1]], [d[0], eave - .1, d[1]]], '#b8925f', 'PLAIN', DOWN); }
  near.face([[176, eave - .1, Z0], [176, eave - .1, Z0 - out], [176, head, Z0]], '#8f7a62', 'PLAIN', [-1, 0, 0]);
  const pole = (x, v) => near.post(x, v, .15, -.4, foot, pine, 'PLAIN', false);
  for (const v of [3257.1, 3254.3, 3251.3, 3248.1, 3245.1, 3242.3, 3239.4, 3236.2]) pole(X + 1.6, v); for (const x of [182.4, 179.5, 176.6, 173.3, 170, 166.8, 163.6]) pole(x, Z1 + 1.2); for (const x of [183, 180.2, 176.6]) pole(x, Z0 - 1.6); for (const x of [161.9, 157.6, 153.2]) pole(x, 3263);
  // Windows and door on the street, between the posts: [from z, to z, sill].
  const win = (f, u, w, sill = .65, h = 1.45, c = wood) => near.quad(f, u - .08, sill - .08, w + .16, h + .16, .03, c).quad(f, u, sill, w, h, .045, glass(.12), 'GLASS'), gap = (f, u, w, sill = .65, h = 1.45) => far.quad(f, u, sill, w, h, .04, '#35312e');
  for (const [a, b] of [[3253.9, 3252.3], [3251.55, 3250.1], [3249.2, 3247.65], [3244.9, 3243.3], [3242.55, 3240.9], [3239.6, 3238.4]]) { win(E, z(a), a - b); gap(E, z(a), a - b); }
  win(E, z(3240.35), .5, 1.1, 1); win(E, z(3247.35), .5, 1.05, 1); near.quad(E, z(3246.75), 0, 1.05, 2.15, .035, wood, 'DOOR').quad(E, z(3246.6), .35, .75, 1.6, .05, glass(.1), 'GLASS'); far.quad(E, z(3246.75), 0, 1.05, 2.15, .04, '#4a382d');
  near.quad(E, z(3249.1), 1.5, 1.35, .28, .055, '#b8433b').quad(E, z(3248.9), .8, .95, .62, .055, '#cfd3d2').quad(E, z(3248.85), .85, .4, .2, .06, '#3f62a0'); near.quad(E, z(3239.5), .8, 1, 1.2, .055, '#a8402f'); near.quad(E, z(3238.1), .9, .55, 1.15, .04, '#c9a05a');
  letters(near, E, z(3244.75), 1.55, 1.25, .22, .055, 'TICKETS', '#eceae4', "700 PXpx Georgia, 'Times New Roman', serif"); letters(near, E, z(3244.45), 1.25, .7, .2, .055, 'HERE', '#eceae4', "700 PXpx Georgia, 'Times New Roman', serif");
  // Boards at the corner: the white one on the street, the red one round it.
  near.box(E, .15, 1, 1.45, .95, .06, .05, '#eceae5').quad(S, s(182.35), 1.1, 1, .75, .05, '#8f3630'); letters(near, E, .3, 1.28, 1.15, .42, .065, 'Justin', '#26272a', 'italic 700 PXpx "Brush Script MT", Georgia, serif');
  for (const [x, w] of [[177.5, .85], [174.8, .95], [171, 1], [167.4, .95], [164, .95]]) { win(S, s(x), w, .7, 1.4, '#7d5a3f'); near.quad(S, s(x) + w / 2 - .03, .7, .06, 1.4, .055, '#7d5a3f'); gap(S, s(x), w, .7, 1.4); }
  for (const u of [1.2, 4.6]) win(L, u, .75, .7, 1.4, '#7d5a3f'); near.quad(K, 1.6, 0, 1, 2.1, .03, '#e9e7e0', 'DOOR').quad(K, 1.78, 1.15, .64, .7, .045, glass(.2), 'GLASS'); near.box(S, s(173.7), 3.55, .35, .5, .22, .2, '#e4e3dd', 'PLAIN', { bottom: true });
  win(N, n(177.5), 1, .7, 1.5); near.quad(N, n(176.2), 0, 1, 2.15, .03, '#33302e', 'DOOR'); near.quad(N, n(174.6), 0, 3.2, 2.3, .03, '#dcdad2', 'DOOR'); for (const u of [n(173.6), n(172.5)]) near.quad(N, u, 0, .05, 2.3, .04, '#a9a79f'); pipe(near, N, n(171), 5, '#5a4a42');
  // Boards over the canopy.
  near.box(E, z(3248.85), 3.62, 4.9, .82, .22, .16, '#8e9aa2', 'PLAIN', { bottom: true, back: true }); far.quad(E, z(3248.85), 3.62, 4.9, .82, .12, '#a2abb0'); letters(near, E, z(3248.6), 3.86, 4.4, .52, .235, 'BOOTERY', '#eef0ee', "700 PXpx Georgia, 'Times New Roman', serif", '#5d6970'); near.quad(E, z(3248), 3.7, 3.2, .08, .235, '#d8dcda');
  near.box(S, s(166.9), 4.35, 5.1, .85, .16, .12, '#d9dcd9', 'PLAIN', { bottom: true }).quad(S, s(163.3), 3.66, 3.4, .42, .12, '#ecebe6'); far.quad(S, s(166.9), 4.35, 5.1, .85, .1, '#d9dcd9');
  // Two wagon wheels against the posts, wheel stops, a flag on the corner post.
  for (const v of [3251.6, 3245.4]) { const c = [X + 1.72, .52, v], R = (r, a) => [c[0], c[1] + r * Math.sin(a), c[2] + r * Math.cos(a)]; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, b = a + Math.PI / 5; near.face([R(.43, a), R(.52, a), R(.52, b), R(.43, b)], '#2f2a27', 'PLAIN', [1, 0, 0]); if (i % 2) near.face([R(0, a), R(.45, a - .05), R(.45, a + .05)], '#3a332e', 'PLAIN', [1, 0, 0]); } }
  for (const v of [3254.6, 3250.8, 3246.8, 3243, 3239.4]) near.box(E, z(v), -.05, 1.6, .17, 3.4, .15, '#c3bdb0', 'CONCRETE'); for (const x of [172.4, 175.4, 178.4]) near.box(S, s(x), -.05, 1.7, .17, 3.2, .15, '#c3bdb0', 'CONCRETE');
  const F = frame([X + 1.75, 3237.1], [X + 1.75, 3236.3]); for (let i = 0; i < 7; i++) near.quad(F, 0, 1.05 + i * .13, .8, .13, 0, i % 2 ? '#e9e6df' : '#a93a3a'); near.quad(F, .42, 1.57, .38, .39, .01, '#2f3f6e');
  // The sign: black posts, white boards on both faces.
  const y = .7, V = 3223.7; for (const [x, h] of [[192.6, 3.75], [193.6, 6.6], [194.55, 6.6]]) { near.post(x, V, .22, y - .5, y + h, '#26282b', 'METAL', false); far.quad(frame([x - .11, V], [x + .11, V]), 0, y, .22, h, 0, '#26282b'); }
  for (const f of [frame([192.5, V + .22], [195.25, V + .22]), frame([195.25, V - .22], [192.5, V - .22])]) {
    near.box(f, 0, y + 6.55, 2.75, 1.3, 0, .22, '#6f7d88', 'PLAIN', { bottom: true }).quad(f, .06, y + 6.62, 2.63, 1.16, .012, '#f1f0ea').box(f, 0, y + 3.65, 2.75, .72, 0, .22, '#2b2d30', 'PLAIN', { bottom: true }).quad(f, .06, y + 3.71, 2.63, .6, .012, '#f0f1ee');
    far.quad(f, 0, y + 6.55, 2.75, 1.3, 0, '#f1f0ea').quad(f, 0, y + 3.65, 2.75, .72, 0, '#eeefec');
    const serif = '600 PXpx Optima, "Gill Sans", "Trebuchet MS", sans-serif'; caps(near, f, .98, y + 7.4, 1.4, .24, .02, 'CHILLICOTHE', '#2c2f33', serif); caps(near, f, .85, y + 7.03, 1.72, .29, .02, 'BOOTERY', '#17191c', serif); caps(near, f, .4, y + 6.73, 2.1, .2, .02, 'and SHOE REPAIR', '#2c2f33', serif);
    near.face(Array.from({ length: 10 }, (_, i) => f.p(.47 + .25 * Math.cos(i * Math.PI / 5), y + 7.27 + .27 * Math.sin(i * Math.PI / 5), .018)), '#8d8f8c', 'PLAIN', f.n).quad(f, .33, y + 7.04, .28, .22, .022, '#23262a').quad(f, .4, y + 7.27, .16, .18, .022, '#d9d6cc');
  }
  return site([187.5, 3247], o, [[X, Z1], [X, Z0], [152.6, Z0], [152.8, 3262], [160.5, 3262], [160.5, Z1]]);
}

/** The boot shop's brown gabled annex north of the hall, which the map lacks (6612; roof from the 2020 scan). */
export const BOOT_ANNEX = [[152.6, 3226.7], [165.2, 3226.7], [165.2, 3237.3], [152.6, 3237.3]];
export function bootAnnex() {
  const o = kit(), { shell, near, far } = o, E = frame([165.2, 3237.3], [165.2, 3226.7]), N = frame([165.2, 3226.7], [152.6, 3226.7]), W = frame([152.6, 3226.7], [152.6, 3237.3]), S = frame([152.6, 3237.3], [165.2, 3237.3]), wall = '#64503f', eave = 2.75, top = 4.65, z = v => 3237.3 - v;
  for (const f of [E, W]) shell.quad(f, 0, -.6, f.L, eave + .6, 0, wall, 'SIDING').face([f.p(-.3, eave - .1, .4), f.p(f.L + .3, eave - .1, .4), f.p(f.L + .3, top, -6.3), f.p(-.3, top, -6.3)], '#8d8074', 'SHINGLE', [f.n[0], 3, 0]);
  for (const f of [N, S]) shell.quad(f, 0, -.6, f.L, eave + .6, 0, wall, 'SIDING').face([f.p(0, eave, 0), f.p(f.L, eave, 0), f.p(6.3, top, 0)], wall, 'SIDING', f.n);
  near.box(E, -.3, eave - .24, E.L + .6, .16, .42, .06, '#4c3c30').quad(E, z(3232.2), 0, .95, 2.1, .03, '#efeeea', 'DOOR').quad(E, z(3232.05), 1.2, .65, .7, .045, glass(.2), 'GLASS').quad(E, z(3230.6), 0, 2.3, 2.15, .03, '#8d7763', 'WOOD').quad(E, z(3235.6), 0, 2.4, 2.15, .03, '#77604c', 'WOOD'); far.quad(E, z(3230.6), 0, 2.3, 2.15, .03, '#8d7763');
  return site([166.5, 3231], o);
}

/** Garden centre of the hardware store (6612, 5696): a steel roof on posts behind a brown ribbed band, green shade cloth on the south side, grey
    and white sheeting at the west end, and the fenced plant yard toward the street. */
export function gardenCenter() {
  const o = kit(), { shell, near, far } = o, band = '#6c6054', post2 = '#3f4a47', cloth = '#6d9086', lo = 3.05, hi = 4.35;
  const E = frame([168, 3220.6], [167.9, 3210.6]), S = frame([148.1, 3221], [168, 3220.6]), W = frame([148, 3210.9], [148.1, 3221]), N = frame([167.9, 3210.6], [148, 3210.9]);
  shell.slab([[148.1, 3221], [168, 3220.6], [167.9, 3210.6], [148, 3210.9]], hi - .15, '#98a19d', 'METALROOF').slab([[148.1, 3221], [168, 3220.6], [167.9, 3210.6], [148, 3210.9]], hi - .4, '#6f716c', 'PLAIN', DOWN);
  for (const f of [E, S, W, N]) { shell.quad(f, 0, lo, f.L, hi - lo, .03, band, 'METAL').quad(frame(f.p(f.L, 0, -.03).filter((_, i) => i !== 1), f.p(0, 0, -.03).filter((_, i) => i !== 1)), 0, lo, f.L, hi - lo, 0, '#5d5249', 'METAL'); near.box(f, 0, hi - .02, f.L, .1, .06, .12, '#5b5047'); }
  // South: cloth from the band to the grass; the slope drops half a metre toward the back.
  for (const [f, u, w, y, c] of [[S, 0, S.L, lo, cloth], [W, 3.2, 4.6, lo, '#8f9db0']]) shell.quad(f, u, -1, w, y + 1, 0, c).quad(frame(f.p(u + w, 0, -.02).filter((_, i) => i !== 1), f.p(u, 0, -.02).filter((_, i) => i !== 1)), 0, -1, w, y + 1, 0, c);
  shell.quad(W, 7.8, -1, W.L - 7.8, 3.6, .02, '#eef1f2').quad(W, 6, 2.6, W.L - 6, .45, .03, '#f0f2f2');
  for (let i = 0; i <= 5; i++) near.box(S, (S.L - .12) * i / 5, -.8, .12, lo + .8, .06, .1, post2, 'METAL', { top: false }); for (let i = 0; i <= 3; i++) near.post(168 - .1 - i * .03, 3220.5 - i * 3.28, .13, -.4, lo, post2, 'METAL', false); for (const x of [148.2, 153, 158, 163]) near.post(x, 3211, .13, -.4, lo, post2, 'METAL', false);
  for (const g of [far]) g.post(167.9, 3210.8, .15, -.4, lo, post2, 'METAL', false);
  // The faded store lettering and the banner on the band.
  letters(near, E, 2.2, 3.35, 2.3, .72, .045, 'Garden', '#584d44'); letters(near, E, 5.6, 3.35, 2.2, .72, .045, 'Center', '#584d44'); near.quad(E, 4.2, 3.3, 1.75, .95, .07, '#d5d6d6'); letters(near, E, 4.4, 3.78, 1.35, .32, .08, 'GARDEN', '#55606a'); letters(near, E, 4.5, 3.4, 1.15, .32, .08, 'PLACE', '#55606a');
  // Under the roof: hanging baskets, benches of plants, a tan stack of goods.
  const green = ['#5c7a3f', '#6f8c4a', '#4d6b39', '#83975a']; for (let i = 0; i < 6; i++) near.box(E, .9 + i * 1.6, 2.1 - (i % 3) * .12, .5, .42, -.3, .45, i % 2 ? '#3b3f45' : green[i % 4], 'PLAIN', { bottom: true }).box(E, 1.12 + i * 1.6, 2.5, .03, .55, -.5, .03, '#4a4a48', 'PLAIN', { top: false });
  for (let i = 0; i < 4; i++) near.box(E, .8 + i * 2.3, 0, 1.9, .8, -1.6, .9, '#7d7468', 'WOOD').box(E, .85 + i * 2.3, .8, 1.8, .4, -1.65, .8, green[i], 'PLAIN');
  // The cloth link to the store's corner.
  const G = frame([160, 3210.6], [160, 3203.4]); for (const f of [G, frame([159.95, 3203.4], [159.95, 3210.6])]) shell.quad(f, 0, -.2, f.L, 3.2, 0, cloth).quad(f, 0, 3, f.L, .8, .01, '#a99a7c', 'METAL');
  // Plant tables in the yard and stacks of bags on pallets, as far as the photo shows them.
  for (const [x, v] of [[171.5, 3213], [175.5, 3212], [179.5, 3212], [175.5, 3216], [179.5, 3216]]) { const f = frame([x - 1.5, v + .5], [x + 1.5, v + .5]); near.box(f, 0, 0, 3, .75, 0, 1, '#8b8274', 'WOOD').box(f, .1, .75, 2.8, .35, -.1, .8, green[Math.round(x + v) % 4], 'PLAIN'); }
  for (const [x, v, w, h, c] of [[184.8, 3212.6, 2.4, 1.25, '#8f949c'], [187.5, 3213.2, 1.5, .9, '#8a93a6'], [188.6, 3216.4, 2.6, 1.05, '#8d9296']]) near.box(frame([x - w / 2, v + .6], [x + w / 2, v + .6]), 0, .12, w, h, 0, 1.2, c, 'PLAIN').box(frame([x - w / 2, v + .6], [x + w / 2, v + .6]), 0, 0, w, .12, .02, 1.24, '#8b6f52', 'WOOD');
  // Banners on the street side of the fence.
  const B = frame([192.68, 3216.9], [192.45, 3213.2]), A = frame([192.45, 3213.1], [192.3, 3210.6]); near.quad(B, .15, .55, 3.1, 1.2, .06, '#eef0f0').quad(A, .1, .75, 2.4, 1.25, .06, '#e4e4de'); caps(near, B, .3, 1, 1.05, .5, .075, 'ACE', '#cf2f36'); letters(near, B, 1.5, 1.2, 1.6, .36, .075, 'NOW CARRYING', '#2a2c30'); letters(near, B, 1.6, .75, 1.4, .36, .075, 'APPLIANCES!', '#2a2c30');
  letters(near, A, .55, 1.45, 1.5, .34, .075, 'LAST CALL', '#5b6a66'); letters(near, A, .5, 1.05, 1.6, .34, .075, 'FOR PLANTS', '#5b6a66');
  return site([169.5, 3215.5], o);
}

/** Casey's fuel canopy at Washington and Calhoun (4768): red fascia between dark and grey edges, pale boarded underside, four dark posts, two pumps. */
export function fuelCanopy() {
  const o = kit(), { shell, near, far } = o, ring = [[348.54, 1597.38], [357.49, 1597.14], [356.83, 1573.37], [347.88, 1573.62]], lo = 4.72, hi = 5.62, post3 = '#4c484a';
  shell.slab(ring, hi - .35, '#cfccc3', 'MEMBRANE').slab(ring, lo, '#d8d4c8', 'PLAIN', DOWN);
  for (let i = 0; i < 4; i++) { const f = frame(ring[i], ring[(i + 1) % 4]), g = f.p(f.L / 2, 0, 1), c = f.p(f.L / 2, 0, -1), out = Math.hypot(g[0] - 352.7, g[2] - 1585.4) > Math.hypot(c[0] - 352.7, c[2] - 1585.4) ? f : frame(ring[(i + 1) % 4], ring[i]);
    shell.quad(out, 0, lo, out.L, hi - lo, 0, '#bd3a40'); near.box(out, -.04, hi - .1, out.L + .08, .12, .05, .3, '#4b4d53').box(out, -.03, lo, out.L + .06, .13, .035, .05, '#8d9097', 'PLAIN', { bottom: true });
    if (Math.abs(ring[i][1] - 1573.4) < 1 && Math.abs(ring[(i + 1) % 4][1] - 1573.4) < 1) near.label(out, out.L * .48, lo + .24, 1.5, .5, .02, "Casey's", '#f3f1ec', { drawLettering(c2, W, H) { c2.font = `italic 700 ${(H * .95).toFixed(1)}px 'Brush Script MT', 'Segoe Script', cursive`; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillStyle = '#f3f1ec'; c2.fillText("Casey's", W / 2, H * .53, W); } }); }
  for (const v of [1593.8, 1588, 1583.4, 1577.8]) { near.post(352.7, v, .36, -.4, lo, post3, 'METAL', false); far.quad(frame([352.88, v], [352.52, v]), 0, 0, .36, lo, 0, post3).quad(frame([352.52, v], [352.88, v]), 0, 0, .36, lo, 0, post3); }
  // Islands with a pump, a waste bin and a steel hoop each.
  for (const [a, b, pump, bin, hoop] of [[1590.6, 1597, 1595.4, 1592.4, 1590.2], [1581, 1587.2, 1585.4, 1582.2, 1580.2]]) {
    near.box(frame([352.1, b], [353.3, b]), 0, -.1, 1.2, .24, 0, b - a, '#b9b5ab', 'CONCRETE');
    for (const f of [frame([353, pump + .45], [353, pump - .45]), frame([352.4, pump - .45], [352.4, pump + .45])]) near.quad(f, 0, .14, .9, 1.4, 0, '#d9d9d6').quad(f, 0, 1.54, .9, .3, .01, '#b8363b').quad(f, .12, 1, .66, .42, .012, '#2f3338').quad(f, .06, .2, .3, .6, .012, '#b8363b').quad(f, .7, .5, .12, .8, .05, '#232427');
    for (const f of [frame([352.4, pump + .45], [353, pump + .45]), frame([353, pump - .45], [352.4, pump - .45])]) near.quad(f, 0, .14, .6, 1.7, 0, '#c4c5c3'); near.slab([[352.4, pump - .45], [353, pump - .45], [353, pump + .45], [352.4, pump + .45]], 1.84, '#9f2f34');
    near.box(frame([352.45, bin + .25], [352.95, bin + .25]), 0, .14, .5, .85, 0, .5, '#a93a35', 'PLAIN').box(frame([352.45, bin + .25], [352.95, bin + .25]), .02, .99, .46, .16, -.02, .46, '#e3e1da');
    for (const x of [352.2, 353.2]) near.post(x, hoop, .1, -.2, .95, '#57595b', 'METAL', false); near.box(frame([352.15, hoop + .05], [353.25, hoop + .05]), 0, .9, 1.1, .1, 0, .1, '#57595b', 'METAL', { bottom: true });
  }
  return site([354.5, 1585.4], o);
}

/** Rows as in photo-halls.js. */
export const SOUTHTOWN = [
  [523767340, 'South Washington Street', [203.01, 3028.48], [5687, 4771], 'parts-strip', partsStrip, 75],
  [260776125, 'South Washington Street', [203.47, 3124.21], [6295, 4772], 'hardware-store', hardwareStore, 75],
  [32466272, 'South Washington Street', [203.01, 3028.48], [5687, 6294, 5091], 'clothes-strip', clothesStrip, 75],
  [1071969586, 'Green Street', [206.51, 3390.84], [1761, 1759, 1760], 'loan-strip', loanStrip, 75],
  [827499463, 'South Washington Street', [205.36, 3273.58], [5002, 6612], 'boot-shop', bootShop, 75], [954626126, 'South Washington Street', [204.83, 3230.2], [6612, 5696], 'garden-center', gardenCenter, 75, 'carport'],
  [876255247, 'Calhoun Street', [376.71, 1546.3], [4768], 'fuel-canopy', fuelCanopy, 60, 'carport'],
];
