// Lettering and fittings the newest photos add to shops that other modules already fit: near-only groups drawn over the
// fitted walls (fit.streetDetails), heights above each building's floor. landmark-business-fronts.js puts them on last.
import { frame, group } from './corridor-photo-fronts.js';

/** Text stretched to fill its board. */
const stretched = (font, ink, fill = 1) => ({ drawLettering(g, w, h) {
  g.font = font(h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
  const k = w * fill / Math.max(1, g.measureText(this.text).width); g.save(); g.translate(w / 2, h * .53); g.scale(k, 1); g.fillText(this.text, 0, 0); g.restore();
} });
const block = (weight = 900) => h => `${weight} ${h * .98}px Arial, Helvetica, sans-serif`, serif = h => `700 ${h * .98}px Georgia, 'Times New Roman', serif`;
const word = (g, f, u, y, w, h, d, text, ink, font = block(), fill = 1) => g.label(f, u, y, w, h, d, text, ink, stretched(font, ink, fill));
const pane = (g, f, u, y, w, h, frameColour = '#e9eae7', back = 0) => g.quad(f, u, y, w, h, .035 - back, frameColour).quad(f, u + .07, y + .07, w - .14, h - .14, .05 - back, [0, 0, .15], 'GLASS').quad(f, u, y + h / 2 - .025, w, .05, .06 - back, frameColour);

// Urgent care clinic, Curtis Street (2024, May 2026): lit cream board, black pipe rail along the walk, open corner porch.
function clinic(g) {
  const f = frame([228.33, 2744.86], [251.57, 2744.3]);
  g.box(f, 5, 1.84, 3.98, 1.22, .24, .2, '#d8d2b4', 'PLAIN', { bottom: true }).quad(f, 5.07, 1.91, 3.84, 1.08, .25, '#efe9cb');
  word(g, f, 6.25, 2.58, 2.35, .34, .265, 'URGENT CARE', '#c23a34', block(500)); word(g, f, 6.05, 2.2, 2.75, .33, .265, 'FAMILY MEDICINE', '#2f6a4c', block(600)); word(g, f, 6.55, 2, 1.8, .11, .265, 'Complete Family Medicine - Chillicothe', '#4a4a44', block(500));
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .39, p = (r, t) => f.p(5.6 + Math.cos(t) * r, 2.45 + Math.sin(t) * r, .265); g.face([p(.17, a - .3), p(.38, a - .28), p(.38, a + .28), p(.17, a + .3)], '#2f6a4c', 'PLAIN', f.n); }
  for (let u = 4.9; u < 13.9; u += 1.78) g.box(f, u, 0, .06, 1.02, 1.28, .06, '#2c2d2f', 'METAL'); g.box(f, 4.9, .98, 8.96, .06, 1.28, .06, '#2c2d2f', 'METAL').box(f, 4.6, 0, 9.4, .07, 1.35, 1.3, '#b9b4aa', 'CONCRETE');
  g.quad(f, .25, 0, 4.2, 2.72, .02, '#c3c1ba').quad(f, .7, 0, 1, 2.1, .035, '#e6e5e0', 'DOOR').box(f, 4.35, 0, .3, 2.75, .06, .1, '#f1f1ee', 'BLOCK'); g.quad(f, 11.4, 1.35, .42, .14, .06, '#26282a').box(f, 16.4, .6, .36, .8, .18, .16, '#8f9593', 'METAL', { bottom: true }).box(f, 16.95, .75, .3, .5, .15, .14, '#c7c9c4', 'METAL', { bottom: true });
}
// Carr Shoppe, Madison Street (1256): navy serif name over a black strapline, two dealer plates.
function carrShoppe(g) {
  const f = frame([40.98, 2438.39], [38.56, 2410.82]), w = f.L;
  g.quad(f, .7, 2.95, 7.9, 1.6, .1, '#f4f4f0'); word(g, f, .95, 3.62, 7.4, .84, .115, 'Carr Shoppe LLC', '#22314f', serif); word(g, f, 1.05, 3.08, 7.2, .42, .115, 'SALES  SERVICE  RENTAL', '#191a1c');
  word(g, f, w * .32, 3.25, w * .055, .26, .115, 'Cub Cadet', '#1f1f1f', serif); g.quad(f, .75, 2.08, 1.55, .52, .1, '#232427'); word(g, f, .95, 2.24, 1.15, .22, .115, 'WALKER', '#f1f1ee');
}
// CFM Machine Shop, Waples Street (1372): the entrance board's three lines.
function cfm(g) {
  const f = frame([143.16, 2689.38], [105.72, 2690.8]), top = 4.1 - .33;
  word(g, f, 26.95, top - .54, 1.7, .44, .13, 'CFM', '#f4f2ee', serif); word(g, f, 26.65, top - .9, 2.3, .28, .13, 'MACHINE SHOP', '#f4f2ee'); word(g, f, 26.85, top - 1.3, 1.9, .28, .13, 'ENTRANCE', '#f4f2ee');
}
// Four-bay garage, 2nd Street (0239): white steel with a charcoal wainscot and trim, a door and two windows at the street end.
function fourBay(g) {
  const n = frame([409.36, 2255.07], [395.68, 2254.87]), w = frame([395.68, 2254.87], [395.46, 2268.96]), dark = '#454c50';
  for (const f of [n, w]) g.quad(f, 0, -.1, f.L, 1.2, .03, dark, 'METAL').box(f, -.03, -.1, .14, 4.5, .05, .08, dark, 'METAL').box(f, f.L - .11, -.1, .14, 4.5, .05, .08, dark, 'METAL');
  g.box(w, 0, 4.25, w.L, .18, .1, .1, dark, 'METAL'); g.quad(n, .36, 0, 1, 2.1, .06, '#f0f1ef', 'DOOR'); pane(g, n, 3.36, 1.35, 1.1, 1, '#50575b'); pane(g, n, 8.76, 1.35, 1.1, 1, '#50575b'); g.box(n, 6.1, .1, .9, .75, .45, .4, '#c6c8c3', 'METAL').box(n, 6.75, 4.85, .3, .2, .2, .15, '#2f3335', 'METAL');
}
// Brick works west of it (0239): steel sash in both floors, a white coping and a pale overhead door.
function brickWorks(g) {
  const low = frame([384.15, 2260.87], [350.52, 2260.57]), up = frame([384.3, 2267.02], [348.8, 2266.72]), grid = (f, u, y, w, h) => { g.quad(f, u, y, w, h, .05, '#c3c6c1').quad(f, u + .06, y + .06, w - .12, h - .12, .06, [0, 0, .18], 'GLASS'); for (const t of [1, 2]) g.quad(f, u + w * t / 3 - .025, y, .05, h, .07, '#8a908e'); g.quad(f, u, y + h / 2 - .025, w, .05, .07, '#8a908e'); };
  for (const u of [.85, 6.55, 11.95]) grid(low, u, 2.2, 1.55, .9); for (const u of [.1, 3.2, 6.3, 9.3, 12.4, 15.5, 18.5]) grid(up, u, 4.75, 1.4, 1.15);
  g.box(low, 0, 4.1, 16.4, .16, .08, .2, '#d9dad4', 'PLAIN').quad(low, 16.45, 0, 3.85, 3.3, .05, '#ecece6', 'SECTIONAL_GARAGE');
}
// Tyre shop, Leeper Street (1366, May 2026): navy board on the east gable with a cream panel and a red tread mark at its right.
function tireBoard(g) {
  const f = frame([133.89, 2554.27], [133.62, 2533.46]), italic = h => `italic 900 ${h * .98}px Arial, Helvetica, sans-serif`;
  g.box(f, 4.85, 3.72, 4.1, .98, .12, .08, '#c9cbc6', 'PLAIN', { bottom: true }).quad(f, 4.92, 3.78, 3.16, .86, .13, '#17233f').quad(f, 8.1, 3.78, .78, .86, .13, '#e6e2d2');
  word(g, f, 5.2, 4.2, 2.8, .38, .14, 'HERCULES', '#f2f0ea', italic, .9); word(g, f, 5.75, 3.83, 1.7, .34, .14, 'TIRES', '#f2f0ea', italic, .88);
  for (const u of [8.22, 8.52]) g.quad(f, u, 3.88, .25, .66, .14, '#c8412f'); for (let i = 0; i < 4; i++) g.quad(f, 8.16, 4.09 + i * .065, .66, .03, .15, '#2a2a2c');
}
export const SHOP_DETAILS = new Map([
  [783359249, [clinic, { condition: 'excellent' }]], [86595394, [carrShoppe, { condition: 'good' }]], [261980550, [cfm, { condition: 'good' }]],
  [1002702879, [fourBay, { condition: 'excellent' }]], [833098940, [brickWorks, {}]], [753507150, [tireBoard, {}]],
]);
export function shopDetails(b) {
  const row = SHOP_DETAILS.get(b?.id); if (!row || b.industrialSite || b.fit?.streetDetails) return b;
  const g = group({ near: true }); row[0](g);
  return { ...b, style: { ...b.style, ...row[1] }, fit: { ...b.fit, streetDetails: [g.data()] } };
}

/** The tall white steel shed with a blue roof behind Anderson Monuments, open at its east gable (1370, 1373). */
export function blueShed() {
  const both = group(), near = group({ near: true }), far = group({ far: true }), [x0, z0, x1, z1] = [54.2, 2616.6, 85, 2628.7], wall = '#e6e8e7', eave = 4.9, top = 7.1, mid = (z0 + z1) / 2;
  const n = frame([x1, z0], [x0, z0]), so = frame([x0, z1], [x1, z1]), e = frame([x1, z1], [x1, z0]), w = frame([x0, z0], [x0, z1]);
  for (const f of [n, so]) { both.quad(f, 0, -.8, f.L, eave + .8, 0, wall, 'METAL').face([f.p(-.3, eave - .1, .3), f.p(f.L + .3, eave - .1, .3), f.p(f.L + .3, top, -(mid - z0)), f.p(-.3, top, -(mid - z0))], '#4b7fb4', 'METALROOF', [f.n[0], 2.6, f.n[2]]); near.box(f, -.3, eave - .22, f.L + .6, .16, .33, .08, '#d9dcda', 'PLAIN'); }
  for (const f of [e, w]) both.face([f.p(0, eave, 0), f.p(f.L, eave, 0), f.p(f.L / 2, top, 0)], wall, 'METAL', f.n);
  both.quad(w, 0, -.8, w.L, eave + .8, 0, wall, 'METAL'); far.quad(e, 0, -.8, e.L, eave + .8, 0, wall, 'METAL').quad(e, 2.7, 0, 5.4, 4.5, .03, '#3a3633');
  near.quad(e, 0, -.8, 2.7, eave + .8, 0, wall, 'METAL').quad(e, 8.1, -.8, e.L - 8.1, eave + .8, 0, wall, 'METAL').quad(e, 2.7, 4.5, 5.4, .4, 0, wall, 'METAL').quad(e, 2.7, -.1, 5.4, 4.6, -5, '#4a433d', 'WOOD').quad(frame(e.p(2.7, 0, 0).filter((_, i) => i !== 1), e.p(2.7, 0, -5).filter((_, i) => i !== 1)), 0, -.1, 5, 4.6, 0, '#5b524a', 'WOOD').quad(frame(e.p(8.1, 0, -5).filter((_, i) => i !== 1), e.p(8.1, 0, 0).filter((_, i) => i !== 1)), 0, -.1, 5, 4.6, 0, '#5b524a', 'WOOD').slab([[x1 - 5, z0 + 4], [x1, z0 + 4], [x1, z1 - 2.7], [x1 - 5, z1 - 2.7]], .02, '#b7b2a7', 'CONCRETE');
  near.box(e, 2.4, 4.5, 9.4, .14, .09, .09, '#7b8184', 'METAL').quad(e, 8.15, .05, 3.9, 4.45, .06, '#dfe2e1', 'METAL');
  return { floorAt: [87, 2622], step: 0, groups: [both, near, far].map(g => g.data()) };
}

/** Row of brick shops on South Washington (1338, July 2023): ribbed dark-grey band over the walk, broken by a tan-brick
    gabled entrance whose white steel roof runs back over the building. The white lettering at the north end is not legible. */
export function washingtonStrip() {
  const both = group(), near = group({ near: true }), far = group({ far: true });
  const ring = [[113.6, 1994.8], [113.6, 1973.06], [111.85, 1973.06], [111.85, 1968.7], [113.67, 1968.7], [113.67, 1945.68], [99.74, 1945.67], [99.73, 1994.8]];
  const f = frame([113.6, 1994.8], [113.67, 1945.68]), brick = '#8d6a5a', tan = '#b7a48c', grey = '#5c5c5f', dark = '#2a2826', white = '#e4e4df';
  both.walls(ring, -1, 4.3, brick, 'BRICK').slab(ring, 4.3, '#b1b7b7', 'MEMBRANE');
  // The band stands .8 m out on both wings and turns the north corner.
  for (const [u, v] of [[-.1, 21.74], [26.1, f.L + .1]]) both.box(f, u, 3.25, v - u, 1.4, .8, 1.1, grey, 'METAL', { bottom: true });
  for (const [u, v] of [[-.1, 21.74], [26.1, f.L + .1]]) near.quad(f, u, 4.58, v - u, .1, .82, '#4a4a4d', 'METAL');
  // Entrance: two brick piers, a lintel, dark glass between them and in the gable, and the long white roof.
  const a = 21.74, b = 26.1, m = (a + b) / 2, d = -.7, eave = 5.45, top = 6.75, back = -13.9;
  both.face([f.p(a, eave, d), f.p(b, eave, d), f.p(m, top, d)], tan, 'BRICK', f.n).quad(f, a, 4.25, b - a, eave - 4.25, d, tan, 'BRICK');
  for (const u of [a, b - .45]) both.box(f, u, -.2, .45, 4.45, d, .9, tan, 'BRICK', { top: false });
  both.quad(f, a + .45, 2.3, b - a - .9, .35, d, '#cbbfa9', 'BRICK').quad(f, a + .45, 0, b - a - .9, 4.25, d - .3, dark);
  for (const [u, n] of [[a, -1], [b, 1]]) both.face([f.p(u, 4.2, d), f.p(u, 4.2, back), f.p(u, eave, back), f.p(u, eave, d)], white, 'METAL', f.t.map(v => v * n));
  for (const [u, n] of [[a - .2, -1], [b + .2, 1]]) both.face([f.p(u, eave - .1, d + .25), f.p(u, eave - .1, back), f.p(m, top + .05, back), f.p(m, top + .05, d + .25)], '#e9e9e5', 'METALROOF', [f.t[0] * n * .5, 1, f.t[2] * n * .5]);
  both.face([f.p(a, eave, back), f.p(b, eave, back), f.p(m, top, back)], white, 'METAL', f.n.map(v => -v));
  near.face([f.p(a + .5, eave - .35, d + .02), f.p(b - .5, eave - .35, d + .02), f.p(b - .5, eave - .05, d + .02), f.p(m, top - .45, d + .02), f.p(a + .5, eave - .05, d + .02)], [0, 0, .12], 'GLASS', f.n);
  for (const [u, v] of [[a + .5, a + 1.55], [a + 1.6, b - 1.6], [b - 1.55, b - .5]]) near.quad(f, u, .1, v - u, 2.1, d - .25, [0, 0, .15], 'GLASS').quad(f, u, 2.7, v - u, 1.5, d - .25, [0, 0, .12], 'GLASS');
  for (const [u, y, w, h, n = 1] of [[2.6, 1.3, .5, .95], [4.2, 1.3, 1, .95], [6.2, 1.3, .7, .95], [8.6, 1.3, .7, .95], [10.3, .6, 3.4, 1.65, 2], [16.1, .5, 3.4, 1.75, 2], [26.3, .5, 2.7, 1.75, 2], [32, .5, 3.3, 1.75, 2],
    [39, .75, .6, 1.5], [40.4, .75, 1.2, 1.5], [42.2, .75, .6, 1.5], [44.5, .95, .6, 1.3]]) {
    near.quad(f, u, y, w, h, .03, '#2b2725'); for (let i = 0; i < n; i++) near.quad(f, u + .07 + i * (w - .07) / n, y + .07, (w - .07) / n - .07, h - .14, .045, [0, 0, .2], 'GLASS');
    if (n > 1) far.quad(f, u, y, w, h, .04, '#3a3b3c');
  }
  for (const [u, w] of [[14.4, 1], [30.3, 1], [36.4, .8]]) near.quad(f, u, 0, w, 2.25, .04, '#241f1d', 'DOOR').quad(f, u + .16, .25, w - .32, 1.75, .05, [0, 0, .2], 'GLASS');
  near.box(f, 10.7, 2.5, 3, .62, .08, .06, '#ecd27a'); near.label(f, 10.95, 2.6, .55, .38, .09, 'E', '#5a7a3c', stretched(serif, '#5a7a3c')).label(f, 11.7, 2.55, 1.85, .5, .09, 'Nails', '#d8642a', stretched(serif, '#d8642a'));
  for (const u of [37.6, 43.1]) near.quad(f, u, 2.02, 1.15, .22, .05, '#d8d2c2');
  for (const u of [21.5, 26.2]) near.box(f, u, 0, .1, 3.3, .1, .09, '#4c3a33', 'METAL', { top: false });
  return { floorAt: [114.6, 1970], step: 0, groups: [both, near, far].map(g => g.data()) };
}
