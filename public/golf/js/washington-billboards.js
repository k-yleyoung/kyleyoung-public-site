// The two big billboards on the west side of Washington Street south of 1st (1299, 1358, 1359 and 0151, May and June
// 2026): a two-deck V open to the west, and Century 21 on tall braced posts between the storage rows. Corners are crossed
// from two photographs, heights read from 1299. A third, on one post beside Community Press (6216, 6083, June 2026; its top
// edge is in the 2020 scan), stands between Polk and Bryan. A pair on dark posts stands behind Woody's (5949, June 2026; 5950). Phone numbers are left off. All artwork is drawn from polygons and type.
import { frame, group } from './corridor-photo-fronts.js';

const APEX = [134.45, 2383.6], NORTH_END = [127.4, 2381.4], SOUTH_END = [127.6, 2386.6], TALL = [[135.6, 2435.8], [128.3, 2437.6]];
const steel = '#8b8d89';
const fit = (font, ink, slant = 0) => ({ drawLettering(g, w, h) {
  g.font = `${font.replace('$', h * .98)}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
  const k = w / Math.max(1, g.measureText(this.text).width); g.save(); g.translate(w / 2, h * .53); g.transform(k, 0, -slant, 1, 0, 0); g.fillText(this.text, 0, 0); g.restore();
} });
const BOLD = "900 $px Arial, Helvetica, sans-serif", PLAIN_FACE = "600 $px Arial, Helvetica, sans-serif", SERIF = "700 $px Georgia, 'Times New Roman', serif";
const word = (g, f, u, y, w, h, text, ink, font = BOLD, slant = 0) => g.label(f, u, y, w, h, .1, text, ink, fit(font, ink, slant));

/** One deck: a framed panel with a plain back, in both detail levels. */
function deck(both, f, y, h, colour) { both.box(f, 0, y, f.L, h, .06, .16, '#77797a', 'METAL', { back: true, bottom: true }).quad(f, .05, y + .05, f.L - .1, h - .1, .07, colour); }
function posts(both, f, us, y, top, w = .24) { for (const u of us) both.box(f, u - w / 2, -.6 + y, w, top + .6 - y, -.12, w, steel, 'METAL', { back: true, top: false }); }
/** Agents in a row above a blue band: plain silhouettes, no likeness. */
function lineup(near, f, y) {
  const coats = ['#26282d', '#8d9095', '#24262b', '#2c2e34', '#2f49a0', '#33353b', '#80858a', '#2a2c31', '#1f2126'], step = (f.L - .5) / coats.length;
  coats.forEach((c, i) => {
    const u = .25 + step * (i + .5), t = 1.12 - (i % 3) * .07, p = (a, b) => f.p(u + a, y + b, .085), ring = Array.from({ length: 6 }, (_, k) => k * Math.PI / 3);
    near.face([p(-.36, 0), p(.36, 0), p(.32, t - .3), p(.12, t - .12), p(-.12, t - .12), p(-.32, t - .3)], c, 'PLAIN', f.n);
    near.face(ring.map(a => f.p(u + Math.cos(a) * .15, y + t + .08 + Math.sin(a) * .19, .09)), ['#c99f86', '#b98a70', '#d6b09a'][i % 3], 'PLAIN', f.n);
  });
}
const listed = g => ({ floorAt: [131, 2384], step: 0, groups: g.map(x => x.data()) });

export const V_PLAN = [APEX, NORTH_END, SOUTH_END].map(([x, z]) => [x, z]);
export function vBillboard() {
  const both = group(), near = group({ near: true }), n = frame(APEX, NORTH_END), s = frame(SOUTH_END, APEX);
  for (const f of [n, s]) { posts(both, f, [.9, 3, 5.1, f.L - .8], 0, 9.8); near.box(f, .4, 5.85, f.L - .8, .12, .55, .5, '#b9bab5', 'METAL', { bottom: true }); }
  deck(both, n, 6.3, 3.75, '#f1f2f3'); deck(both, n, 2.05, 3.55, '#1e2523'); deck(both, s, 6.3, 3.75, '#f1f0ec'); deck(both, s, 2.05, 3.55, '#ece6dc');
  both.quad(n, .05, 8, n.L - .1, .3, .08, '#2b45a6'); lineup(near, n, 8.3);
  near.face([n.p(.45, 7.35, .1), n.p(.85, 7.35, .1), n.p(.85, 7.6, .1), n.p(.65, 7.82, .1), n.p(.45, 7.6, .1)], '#23262c', 'PLAIN', n.n);
  word(near, n, 1.05, 7.35, 2.9, .45, 'List with our', '#2a2e38', PLAIN_FACE, .18); word(near, n, .45, 6.5, 3.6, .72, 'LINEUP!', '#2b45a6', BOLD, .18); word(near, n, 4.7, 7.25, 2.1, .34, 'Real Estate', '#2a2e38', PLAIN_FACE);
  const green = '#6dbb86'; near.face([n.p(.75, 4.55, .1), n.p(1.2, 4.55, .1), n.p(2.3, 5.1, .1), n.p(3.4, 4.55, .1), n.p(3.85, 4.55, .1), n.p(2.3, 5.35, .1)], green, 'PLAIN', n.n);
  word(near, n, .3, 3.85, 4, .55, 'FATHER AND SON', green); word(near, n, .55, 3.45, 3.5, .3, 'CONSTRUCTION', green, PLAIN_FACE); word(near, n, .95, 3, 2.7, .22, 'FREE ESTIMATES', green, PLAIN_FACE); word(near, n, .75, 2.68, 3.1, .22, 'LICENSED & INSURED', green, PLAIN_FACE);
  ['NEW CONSTRUCTION', 'REMODELS', 'ROOFING', 'PAINTING', 'DRYWALL', 'DECKS'].forEach((t, i) => word(near, n, 4.75, 5.0 - i * .46, Math.min(2.35, .16 * t.length), .24, t, green, PLAIN_FACE));
  near.quad(s, .28, 7.75, s.L - .56, 1.85, .085, '#d98f8f'); near.quad(s, .34, 7.81, s.L - .68, 1.73, .09, '#f4f1ee');
  word(near, s, .45, 7.95, s.L - .9, 1.5, "CHUCK'S", '#1f2023', "900 $px Rockwell, 'Roboto Slab', Georgia, serif"); word(near, s, .8, 6.95, s.L - 1.6, .62, 'PEST CONTROL', '#cf4a4a');
  word(near, s, .5, 3.35, s.L - 1, .95, 'Birthright can help!', '#26272b', SERIF);
  return listed([both, near]);
}

export const TALL_PLAN = (([a, b]) => { const f = frame(a, b), at = (u, d) => { const [x, , z] = f.p(u, 0, d); return [x, z]; }; return [at(.6, .2), at(f.L - .6, .2), at(f.L - .6, -.3), at(.6, -.3)]; })(TALL);
export function century21() {
  const both = group(), near = group({ near: true }), f = frame(...TALL);
  posts(both, f, [.9, 3.7, f.L - .9], 0, 9.7, .28); deck(both, f, 6.4, 3.65, '#474c55'); both.quad(f, .05, 6.45, f.L - .1, .5, .08, '#dfe1e0');
  near.face([f.p(f.L - 2.7, 6.95, .085), f.p(f.L - .05, 6.95, .085), f.p(f.L - .05, 9.9, .085), f.p(f.L - .75, 8.9, .085), f.p(f.L - 1.4, 8, .085)], '#a9bccb', 'PLAIN', f.n).face([f.p(f.L - 2.7, 6.95, .09), f.p(f.L - .05, 6.95, .09), f.p(f.L - .05, 7.75, .09), f.p(f.L - 1.55, 7.8, .09)], '#6f8a55', 'PLAIN', f.n);
  word(near, f, .45, 9, 4.7, .75, 'CENTURY 21', '#c8b88a'); word(near, f, 1.1, 8.55, 3.3, .3, 'Farm and Home', '#c8b88a', PLAIN_FACE); word(near, f, .6, 7.85, 4.1, .4, 'Land - Farms - Homes', '#f0f0ec', PLAIN_FACE);
  near.box(f, .1, 6.2, f.L - .2, .14, .1, .5, '#6b6e6c', 'METAL', { bottom: true, back: true });
  for (const u of [.9, 3.7, f.L - .9]) for (const k of [-1, 1]) near.face([f.p(u, 4.6, .02), f.p(u + .1 * k, 4.6, .02), f.p(u + 1.3 * k, 6.2, .02), f.p(u + 1.18 * k, 6.2, .02)], steel, 'METAL', f.n);
  return { floorAt: [132, 2437], step: 0, groups: [both, near].map(g => g.data()) };
}

const PRESS = [[122.3, 1314.3], [128.3, 1314.1]];
export const PRESS_PLAN = [[125.4, 1313.5], [126.2, 1313.5], [126.2, 1314.3], [125.4, 1314.3]];
export function pressBillboard() {
  const both = group(), near = group({ near: true }), s = frame(...PRESS), n = frame([PRESS[1][0] + .4, 1313.4], [PRESS[0][0] + .4, 1313.6]);
  both.post(125.8, 1313.9, .26, -.6, 7.2, '#2b2d30', 'METAL'); deck(both, s, 7.1, 3, '#f3f5f6'); deck(both, n, 7.1, 3, '#1c1d20');
  near.box(s, .3, 6.85, s.L - .6, .12, .5, 1.6, '#2b2d30', 'METAL', { bottom: true, back: true });
  // South: the public health board. North: the board's own offer of space.
  near.face([s.p(.08, 7.18, .09), s.p(1.15, 7.18, .09), s.p(1.05, 7.7, .09), s.p(1.5, 7.95, .09), s.p(1.15, 8.4, .09), s.p(1.6, 8.75, .09), s.p(1.1, 9.1, .09), s.p(1.35, 9.6, .09), s.p(.9, 10.02, .09), s.p(.08, 10.02, .09)], '#3d8fd0', 'PLAIN', s.n);
  word(near, s, 1.75, 9.6, 2, .22, 'BEHAVIORAL HEALTH', '#3a4a5c', PLAIN_FACE); word(near, s, 1.75, 9.05, 3.75, .5, 'CRISIS CENTER', '#20242c'); word(near, s, 3.95, 8.75, 1.5, .22, 'TRENTON, MO', '#3a4a5c', PLAIN_FACE);
  word(near, s, 1.75, 7.6, 2.4, .24, 'WE ARE HERE FOR YOU', '#2f6fae');
  near.face(Array.from({ length: 8 }, (_, i) => n.p(3.9 + .75 * Math.cos(i * Math.PI / 4), 9.3 + .55 * Math.sin(i * Math.PI / 4), .09)), '#c23a2c', 'PLAIN', n.n);
  word(near, n, .5, 8, 5, .55, 'ADVERTISE HERE', '#f1efe9');
  return { floorAt: [125.8, 1313.9], step: 0, groups: [both, near].map(g => g.data()) };
}

// Ends crossed from 5949 and 5950, sizes from 5949 with the face of a standard board.
const LOT = [[[213.7, 2487.1], [226, 2484.5]], [[222.3, 2490.8], [231.9, 2490.3]]];
const strip = ([a, b]) => { const f = frame(a, b), at = (u, d) => { const [x, , z] = f.p(u, 0, d); return [x, z]; }; return [at(.6, .15), at(f.L - .6, .15), at(f.L - .6, -.4), at(.6, -.4)]; };
export const LOT_PLANS = LOT.map(strip);
/** A face on five dark posts with a brown walkway under it, a plain board on the back. */
function onPosts(ends, foot, y, h, face, back) {
  const both = group(), near = group({ near: true }), f = frame(...ends), r = frame(ends[1], ends[0]), timber = '#5b5048';
  for (const t of [.08, .29, .5, .71, .92]) both.box(f, f.L * t - .16, foot, .32, y + .4 - foot, -.14, .32, timber, 'WOOD', { back: true, top: false });
  deck(both, f, y, h, face); both.quad(r, .05, y + .05, f.L - .1, h - .1, .13, back);
  near.box(f, 0, y - .62, f.L, .5, .5, .6, '#6b6058', 'WOOD', { bottom: true, back: true });
  return { both, near, f, r };
}
export function powerBillboard() {
  const { both, near, f, r } = onPosts(LOT[0], -1.6, 9.9, 4.4, '#f2f3f2', '#2f4672'), L = f.L, y = 9.9;
  both.quad(f, .05, y + .05, L - .1, 1.25, .08, '#23262b');
  near.quad(f, L * .5, y + 1.32, L * .42, 2.95, .085, '#b9c6cf').quad(f, L * .5, y + 3.95, L * .42, .32, .09, '#d2524a').quad(f, L * .5, y + 1.32, L * .42, .95, .09, '#5e7a3f').quad(f, L * .5, y + 1.2, L * .42, .14, .095, '#e0a23c');
  // The side-by-side: cage, body and wheels as plain shapes.
  near.quad(f, L * .59, y + 2.1, L * .22, .55, .1, '#2c2f33').quad(f, L * .62, y + 2.65, L * .13, .1, .1, '#2c2f33').quad(f, L * .61, y + 3.3, L * .16, .1, .1, '#2c2f33'); for (const t of [.62, .69, .76]) near.quad(f, L * t, y + 2.6, .1, .75, .1, '#2c2f33');
  for (const t of [.61, .79]) near.face(Array.from({ length: 8 }, (_, i) => f.p(L * t + .42 * Math.cos(i * Math.PI / 4), y + 2.02 + .42 * Math.sin(i * Math.PI / 4), .11)), '#17181a', 'PLAIN', f.n);
  ['THE DEFENDER HD11', 'ENGINEERED TO', 'PERFORM'].forEach((t, i) => word(near, f, .45, y + 3.45 - i * .66, [5.2, 3.9, 2.6][i], .5, t, '#26292e'));
  word(near, f, L * .3, y + .62, L * .66, .58, "WOODY'S OUTDOOR POWER", '#f3f4f3'); word(near, f, L * .55, y + .2, 2.6, .3, 'WOODYS1.COM', '#dfe2df', PLAIN_FACE);
  const ring = (R, c, d) => near.face(Array.from({ length: 10 }, (_, i) => f.p(L * .155 + R * Math.cos(i * Math.PI / 5), y + 1.15 + R * .85 * Math.sin(i * Math.PI / 5), d)), c, 'PLAIN', f.n); ring(1.15, '#23262b', .1); ring(.98, '#f2f3f2', .105); ring(.8, '#7fae6a', .11);
  near.quad(r, .5, y + 1.7, L * .55, .4, .15, '#dfe5ee').quad(r, .5, y + 2.6, L * .6, .45, .15, '#dfe5ee').quad(r, L - 1.3, y + .05, 1.25, 4.3, .15, '#5f93cf');
  return { floorAt: [219.8, 2485.8], step: 0, groups: [both, near].map(g => g.data()) };
}
export function homesBillboard() {
  const { both, near, f, r } = onPosts(LOT[1], -1.4, 8, 4.3, '#cfcbb4', '#e9e6e2'), L = f.L, y = 8;
  both.quad(f, .05, y + .05, L - .1, .85, .08, '#26282c');
  word(near, f, .3, y + 3.55, L * .54, .42, 'BUY with Confidence', '#4a4c4a', PLAIN_FACE); word(near, f, .75, y + 3.02, L * .46, .42, 'SELL with Success', '#4a4c4a', PLAIN_FACE); word(near, f, .45, y + 2.05, L * .48, .62, 'CENTURY 21', '#3c3e3f'); word(near, f, 1.5, y + 1.65, L * .24, .24, 'Farm & Home', '#4a4c4a', PLAIN_FACE);
  const ring = (R, c, d) => near.face(Array.from({ length: 12 }, (_, i) => f.p(L * .885 + R * .78 * Math.cos(i * Math.PI / 6), y + 3.1 + R * Math.sin(i * Math.PI / 6), d)), c, 'PLAIN', f.n); ring(1.02, '#33363a', .1); ring(.88, '#cfcbb4', .105); word(near, f, L * .885 - .55, y + 2.72, 1.1, .78, '21', '#33363a');
  near.quad(r, .1, y + .1, L * .42, 2.9, .15, '#c0453f').quad(r, L * .5, y + .4, L * .4, .5, .15, '#3a3b3e');
  return { floorAt: [227.1, 2490.5], step: 0, groups: [both, near].map(g => g.data()) };
}
