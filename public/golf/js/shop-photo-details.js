// Lettering and fittings the newest photos add to shops that other modules already fit: near-only groups drawn over the
// fitted walls (fit.streetDetails), heights above each building's floor. landmark-business-fronts.js puts them on last.
import { frame, group } from './corridor-photo-fronts.js';
import { blackwaterLettering } from './blackwater-lettering.js';
import { downtownRow, ridersWall, snapshotWall, snowEnd } from './locust-murals.js';

/** Text stretched to fill its board. */
const stretched = (font, ink, fill = 1) => ({ drawLettering(g, w, h) {
  g.font = font(h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
  const k = w * fill / Math.max(1, g.measureText(this.text).width); g.save(); g.translate(w / 2, h * .53); g.scale(k, 1); g.fillText(this.text, 0, 0); g.restore();
} });
const block = (weight = 900) => h => `${weight} ${h * .98}px Arial, Helvetica, sans-serif`, serif = h => `700 ${h * .98}px Georgia, 'Times New Roman', serif`;
export const word = (g, f, u, y, w, h, d, text, ink, font = block(), fill = 1) => g.label(f, u, y, w, h, d, text, ink, stretched(font, ink, fill));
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
  for (const f of [n, w]) g.quad(f, 0, -.1, f.L, 1.2, .03, dark, 'METAL').box(f, -.03, -.1, .14, 4.9, .05, .08, dark, 'METAL').box(f, f.L - .11, -.1, .14, 4.9, .05, .08, dark, 'METAL');
  // Vine Street side (1043, 1042): dark foot on the posts between the four white doors, a lamp over the first and third post.
  const e = frame([409.13, 2269.18], [409.36, 2255.07]);
  for (let i = 0; i < 5; i++) { const u = Math.min(e.L - .22, Math.max(0, e.L * i / 4 - .2)), k = i % 4 ? .4 : .22; g.quad(e, u, -.1, k, 1.05, .05, dark, 'METAL'); }
  for (let i = 0; i < 4; i++) { const c = e.L * (i + .5) / 4; g.quad(e, c - 1.6, 0, .06, 3.42, .06, dark).quad(e, c + 1.54, 0, .06, 3.42, .06, dark).quad(e, c - 1.6, 3.4, 3.2, .06, .06, dark); }
  for (const i of [1, 3]) g.box(e, e.L * i / 4 - .25, 4.1, .5, .14, .2, .2, '#4a4f50', 'METAL', { bottom: true });
  g.box(w, 0, 4.65, w.L, .18, .1, .1, dark, 'METAL'); g.quad(n, .36, 0, 1, 2.1, .06, '#f0f1ef', 'DOOR'); pane(g, n, 3.36, 1.15, 1.1, 1, '#50575b'); pane(g, n, 8.76, 1.15, 1.1, 1, '#50575b'); g.box(n, 6.1, .1, .9, .75, .45, .4, '#c6c8c3', 'METAL').box(n, 6.75, 6.05, .3, .2, .2, .15, '#2f3335', 'METAL');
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
// Electric supply shop, Locust and Ann Street (5770, 6203, 4855, Jun 2026): one brown ribbed-steel mansard round both buildings over white split
// stone. The word before ELECTRIC SUPPLY stands behind a pole in every photo, so only the legible part is lettered.
const RIBS = '#97796a', SPLIT = '#cfcbc0', PANEL = '#cbbd97';
function mansard(g, f, u0, u1, lo, hi, d = .9) {
  g.face([f.p(u0, lo, d), f.p(u1, lo, d), f.p(u1, hi, .3), f.p(u0, hi, .3)], RIBS, 'METALROOF', [f.n[0], .3, f.n[2]]).face([f.p(u0, lo, .02), f.p(u1, lo, .02), f.p(u1, lo, d), f.p(u0, lo, d)], '#d5d1c8', 'PLAIN', [0, -1, 0]).face([f.p(u0, hi, .3), f.p(u1, hi, .3), f.p(u1, hi, -.3), f.p(u0, hi, -.3)], '#7f6558', 'METAL', [0, 1, 0]);
  for (const [u, k] of [[u0, -1], [u1, 1]]) g.face([f.p(u, lo, -.02), f.p(u, lo, d), f.p(u, hi, .3), f.p(u, hi, -.3)], RIBS, 'METAL', f.t.map(v => v * k)); g.box(f, u0, lo - .12, u1 - u0, .14, d + .03, .06, '#7f6558', 'METAL', { bottom: true });
}
/** Window under a cream panel with canted upper corners. */
function canted(g, f, u, w, sill, head, top) {
  g.face([f.p(u - .15, sill - .7, .06), f.p(u + w + .15, sill - .7, .06), f.p(u + w + .15, top - .5, .06), f.p(u + w - .35, top, .06), f.p(u + .35, top, .06), f.p(u - .15, top - .5, .06)], PANEL, 'STUCCO', f.n).quad(f, u, sill, w, head - sill, .075, '#3a3a3a');
  const n = Math.max(1, Math.round(w / 1.4)); for (let i = 0; i < n; i++) g.quad(f, u + .06 + i * (w - .06) / n, sill + .06, (w - .06) / n - .06, head - sill - .12, .09, [0, 0, .18], 'GLASS');
}
function supplyCorner(g, all) {
  const w = frame([257.1, 2042.13], [257.19, 2051.62]), n = frame([280.52, 2041.91], [257.1, 2042.13]), a = n.L - 7.4;
  g.quad(w, 0, -1, w.L, 4.95, .04, SPLIT, 'STONE').quad(n, a, -1, n.L - a, 4.95, .04, SPLIT, 'STONE'); mansard(g, w, -.9, w.L, 3.95, 7.25); mansard(g, n, a, n.L + .9, 3.95, 7.25);
  canted(g, n, n.L - 3.6, 2.6, 1, 2.6, 3.6); for (const u of [1.2, 3.9, 6.7]) canted(g, w, u, 1.3, .5, 2.6, 3.4);
  // The back toward the lane (4855): side walls climbing over a black eave strip, a chimney, a white downspout, the upper sash, timber brackets
  // under the lean-to and the steel bin.
  const e = frame([280.53, 2051.6], [280.52, 2041.91]), s = frame([257.19, 2051.62], [280.53, 2051.6]), back = '#97503f', up = [0, 1, 0];
  for (const [f, u0, top, flip] of [[n, 0, 7.65, 1], [s, s.L, 7.2, -1]]) for (const [o, k] of [[.02, 1], [-.28, -1]]) {
    g.face([f.p(u0, 6.6, o), f.p(u0 + flip * 7, 6.6, o), f.p(u0 + flip * 7, 6.95, o), f.p(u0 + flip * .6, top, o), f.p(u0, top, o)], back, 'BRICK', f.n.map(v => v * k));
    if (k > 0) g.face([f.p(u0, top, .06), f.p(u0 + flip * .6, top, .06), f.p(u0 + flip * .6, top, -.32), f.p(u0, top, -.32)], '#6d625a', 'STONE', up).face([f.p(u0 + flip * .6, top, .06), f.p(u0 + flip * 7, 6.95, .06), f.p(u0 + flip * 7, 6.95, -.32), f.p(u0 + flip * .6, top, -.32)], '#6d625a', 'STONE', up).face([f.p(u0, 6.6, .02), f.p(u0, 6.6, -.28), f.p(u0, top, -.28), f.p(u0, top, .02)], back, 'BRICK', f.t.map(v => -v * flip));
  }
  all.quad(e, 0, 3.9, 5.95, 2.8, .01, back, 'BRICK');
  g.box(e, .2, 6.58, e.L - .4, .16, .12, .3, '#34322f', 'METAL', { bottom: true }); g.post(277.9, 2042.5, .55, 6.6, 8.1, back, 'BRICK'); g.box(e, e.L - .22, .2, .11, 6.4, .12, .1, '#dfe0dc', 'METAL');
  pane(g, e, 1, 4.2, .95, 1.7, '#cfccc0'); g.quad(e, 6.2, 4.05, 3.3, .1, .03, '#7c3f33', 'BRICK');
  const lane = frame([286.47, 2051.38], [286.45, 2045.7]); for (const u of [1.3, 4.6]) g.face([lane.p(u, 2.5, 1.62), lane.p(u + .1, 2.5, 1.62), lane.p(u + .1, 3.5, 2.7), lane.p(u, 3.5, 2.7)], '#cfc6b2', 'WOOD', [1, -.6, 0]);
  const bin = frame([290.7, 2051.4], [290.7, 2049.7]); g.box(bin, 0, .75, bin.L, 1.05, .1, 1.1, '#5a4236', 'METAL', { back: true }).box(bin, -.06, 1.8, bin.L + .12, .08, .16, 1.22, '#3d3029', 'METAL', { back: true });
}
function supplyFront(g) {
  const f = frame([257.19, 2051.62], [257.45, 2069.16]); g.quad(f, 0, -1, f.L, 4.05, .05, SPLIT, 'STONE'); mansard(g, f, 0, f.L, 3, 6);
  canted(g, f, 7.4, 2.3, .7, 1.9, 3.0); g.quad(f, 7.4, -.6, 2.3, 2.5, .09, '#35302c'); for (const u of [7.5, 8.58]) g.quad(f, u, -.45, 1.02, 2.25, .1, [0, 0, .14], 'GLASS'); canted(g, f, 12.3, 4.5, .6, 1.9, 2.5);
  for (const u of [6.7, 10.2]) g.box(f, u, 1.5, .18, .4, .2, .15, '#2b2b2a', 'METAL', { bottom: true });
  const at = { ...f, p: (u, y, d = 0) => f.p(u, y, d + .9 - .6 * (y - 3) / 3) }; word(g, at, 7.15, 4.45, 6.1, .74, .05, 'ELECTRIC SUPPLY', '#f0eee8');
}
/** The painted south wall of the Cultural Corner (0419, Jun 2026) with its real glass door. */
function paintedCorner(g) {
  const f = frame([203.01, 1991.26], [237.12, 1990.97]);
  g.label(f, 0, -.02, f.L, 5.5, .05, 'Downtown mural', '#ffffff', { mural: true, drawLettering: downtownRow });
  g.quad(f, 13.45, 0, 1, 2.35, .07, '#1f2224', 'DOOR').quad(f, 13.57, 1.15, .76, 1.05, .085, [0, 0, .14], 'GLASS').quad(f, 13.57, .15, .76, .85, .085, [0, 0, .14], 'GLASS').box(f, 13.3, -.25, 1.3, .24, .5, .45, '#b4b1a8', 'CONCRETE');
  // The street door's grey flower pot and the lamp over it (6202).
  const e = frame([237.12, 1990.97], [237.01, 1977.36]); g.prism([[237.75, 1978.95], [238.2, 1978.95], [238.2, 1979.4], [237.75, 1979.4]], .1, .55, '#8d8c86', 'STONE').prism([[237.7, 1978.9], [238.25, 1978.9], [238.25, 1979.45], [237.7, 1979.45]], .55, .85, '#6f8a5a', 'LEAF', { topColour: '#d9c8d6' });
  g.box(e, e.L - 1.25, 2.72, .55, .1, .42, .34, '#2b2c2e', 'METAL', { bottom: true });
}
/** The alley wall on Ann Street (0416, 0417, Jun 2026): painted snapshots on green, tan base, white gutter, three lamps on arms. */
function snapshots(g) {
  const f = frame([203.41, 2042.47], [203.66, 2087.83]);
  g.label(f, .4, -.25, 18.8, 4.4, .06, 'Snapshot mural', '#ffffff', { mural: true, drawLettering: snapshotWall });
  g.box(f, .4, -1, 27, .75, .09, .08, '#b9ab93', 'CONCRETE'); g.box(f, 27.1, -.6, .6, 4.8, .12, .12, '#b8b4aa', 'CONCRETE'); for (const u of [4.4, 11.6, 18.6]) g.box(f, u, 4.35, .06, .06, 1, 1, '#4a4a48', 'METAL', { bottom: true }).box(f, u - .25, 4.3, .55, .1, 1.15, .3, '#3b3b3a', 'METAL', { bottom: true });
}
/** The painted shop on West Calhoun Street (4770, 6223, May 2026): scenes on two walls, a dark timber canopy at the corner door, a green board on
 *  posts over the roof (its lettering is too small to read) and the mustard end's leaning gutter. */
function paintedShop(g) {
  const s = frame([349.79, 1530.28], [371.03, 1530.13]), w = frame([349.76, 1525.14], [349.79, 1530.28]), e = frame([371.03, 1530.13], [370.99, 1524.99]), wood = '#5a4c3f';
  g.label(s, 0, 0, s.L, 3.55, .07, 'Riders in the hills', '#ffffff', { mural: true, drawLettering: ridersWall }).label(w, 0, 0, w.L, 3.6, .06, 'Snow scene', '#ffffff', { mural: true, drawLettering: snowEnd });
  g.quad(s, .25, 0, .95, 2.15, .09, '#25231f', 'DOOR').quad(w, 4.05, 0, .95, 2.15, .08, '#25231f', 'DOOR');
  g.box(s, -1.5, 2.42, 2.9, .2, 1.4, 1.8, wood, 'WOOD', { bottom: true, back: true }); for (const [u, d] of [[-1.4, 1.35], [1.3, 1.35], [-1.4, -.25]]) g.box(s, u - .07, -.2, .14, 2.65, d, .14, wood, 'WOOD', { top: false, back: true });
  for (const u of [-.4, .3, 1, 1.6]) g.box(s, u, 3.4, .1, .75, -.1, .1, '#3f5a4c', 'WOOD', { back: true }); g.box(s, -.6, 3.75, 2.5, .62, 0, .09, '#3f7a5a', 'PLAIN', { bottom: true, back: true }); for (const y of [4.12, 3.86]) g.quad(s, -.4, y, 2.1, .12, .015, '#b9cdbd');
  g.box(s, 11.5, 1.55, .3, .35, .16, .1, '#7f8a8c', 'METAL', { bottom: true }).box(s, 11.6, 1.9, .06, 3.1, .12, .06, '#6f787a', 'METAL', { back: true }).box(e, .2, -.2, .12, 3.6, .14, .12, '#3f5a4c', 'METAL');
}
/** Entrance end of a Chillicothe Plaza block (6138, Jun 2026): white clapboard gable over brick wings, white recess with a door, a window and a
 *  post on a low brick wall. a, b bound the recess; the roof runs from `eave` to `ridge` at m. */
function plazaEnd(g, f, a, b, eave, ridge, m) {
  const lo = Math.min(1.95, eave - .1), white = '#eceeea'; g.face([f.p(0, lo, .04), f.p(f.L, lo, .04), f.p(f.L, eave, .04), f.p(m, ridge - .05, .04), f.p(0, eave, .04)], white, 'SIDING', f.n);
  g.quad(f, a, 0, b - a, lo, .04, '#d3d6d1', 'SIDING').quad(f, a, 0, .35, lo, .055, '#5c342a', 'BRICK').box(f, a, lo - .02, b - a, .14, .1, .08, '#f4f4f1', 'PLAIN', { bottom: true });
  const n = (a + b) / 2; g.quad(f, a + .7, 0, .95, 1.9, .06, '#f4f4f1', 'DOOR'); pane(g, f, a + 1.9, .6, .8, 1.2, '#f4f4f1', -.03); g.quad(f, b - 1.75, 0, .95, 1.9, .06, '#f4f4f1', 'DOOR').box(f, n + .35, 0, 1.3, .48, .22, .2, '#96503f', 'BRICK').box(f, n + .5, .48, .2, lo - .48, .2, .16, '#f4f4f1', 'PLAIN', { top: false });
}
const plazaWest = g => plazaEnd(g, frame([1164.27, 744.52], [1147.95, 744.94]), 5.8, 10.7, 2.1, 5.45, 8.9), plazaMiddle = g => plazaEnd(g, frame([1170.83, 741.31], [1171.01, 756.75]), 5.5, 9.9, 2.25, 5.4, 8.75);
/** Cricket (4999, 2026): charcoal letters edged in white with a green k, over the doors; Smart Fix over the shop beside it. */
function cricket(g) {
  const f = frame([259.36, 3262.35], [259.36, 3292.84]);
  g.label(f, 15.45, 4, 4.9, 1.35, .22, 'cricket', '#3f4347', { drawLettering(c, w, h) {
    const size = h * 1.02; c.font = `900 ${size}px Arial, Helvetica, sans-serif`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const all = Math.max(1, c.measureText('cricket').width), k = w * .94 / all; c.save(); c.translate(w * .03, h * .5); c.scale(k, 1);
    c.strokeStyle = '#f6f7f5'; c.lineWidth = h * .2; c.strokeText('cricket', 0, 0); c.fillStyle = '#3f4347'; c.fillText('cricket', 0, 0);
    c.fillStyle = '#6cc04a'; c.fillText('k', c.measureText('cric').width, 0); c.restore();
  } });
  word(g, f, 25.25, 3.28, 3.35, .46, .12, 'SMART FIX', '#3c4147'); g.quad(f, 24.6, 3.25, .42, .52, .12, '#3c4147').quad(f, 24.68, 3.33, .2, .36, .13, '#c9cccd');
  for (const [u, w, y, h] of [[16.55, .62, .75, 1.6], [17.3, .62, .75, 1.1], [20.9, .6, .7, 1.2], [21.6, .6, .7, 1.2]]) g.quad(f, u, y, w, h, .1, '#64bb45').quad(f, u + .1, y + h * .55, w - .2, h * .25, .11, '#f2f6ee');
}
/** Middle storage row (1745): the painted board on the east gable; its third line is a phone number and is left out. */
function storageBoard(g) {
  const f = frame([-10.76, 3332.74], [-10.87, 3324.4]);
  word(g, f, 3.15, 2.82, 2.05, .26, .12, 'SELF SERVICE', '#23262a', serif); word(g, f, 3.3, 2.38, 1.75, .36, .12, 'STORAGE', '#23262a', serif);
  for (const u of [3.35, 4.65]) g.quad(f, u, 2.14, .35, .03, .12, '#4a4e52');
}
/** Front storage row (1744): black corner trim under its black roof edge, three timber posts by the doors. */
function blackTrim(g) {
  const s = frame([-42.93, 3313.16], [-11.12, 3312.91]), e = frame([-11.12, 3312.91], [-11.19, 3305.13]), ink = '#2b2d2e';
  g.box(s, s.L - .14, -.1, .14, 3.15, .05, .05, ink, 'METAL').box(e, 0, -.1, .14, 3.15, .05, .05, ink, 'METAL').box(e, e.L - .14, -.1, .14, 3.15, .05, .05, ink, 'METAL');
  for (const u of [9.2, 21.9, 31.4]) { const [x, , z] = s.p(u, 0, 1.1); g.post(x, z, .16, -.4, 1.35, '#8a6238', 'WOOD'); }
}
/** Brick works on Henry Street (1923): the east gable is a parapet stepping up to a flat top, each step under a dark coping. */
function steppedGable(g) {
  const f = frame([606.57, 2419.31], [606.42, 2408.78]), L = f.L, brick = '#9e4c35';
  g.box(f, 0, -.8, L, 7.3, .32, .55, brick, 'BRICK', { back: true });
  [[0, 6.67], [.5, 7.03], [1.05, 7.33], [1.9, 7.57], [2.6, 7.77], [3.5, 7.9]].forEach(([a, y], i, all) => {
    const low = i ? all[i - 1][1] : 6.5; g.box(f, a, low, L - 2 * a, y - low, .32, .55, brick, 'BRICK', { back: true });
    const b = all[i + 1]?.[0] ?? L / 2; for (const [u, w] of [[a - .05, b - a + .05], [L - b, b - a + .05]]) g.box(f, u, y, w, .08, .38, .67, '#4d443e', 'STONE', { back: true });
  });
}
/** White steel hall on Samuel Street (1543): a door and a grey sash by the west end of the south wall, then an overhead door with two slim panes. */
function southDoors(g) {
  const f = frame([-182.75, 3453.58], [-155.41, 3454.14]), white = '#f1f2f0', edge = '#c9ccca';
  g.quad(f, .2, 0, 1.05, 2.08, .04, edge).quad(f, .27, 0, .91, 2.02, .05, white, 'DOOR').quad(f, .45, 1.2, .55, .62, .065, [0, 0, .15], 'GLASS'); g.quad(f, 1.42, .75, 1.6, .85, .04, '#9ba0a0').quad(f, 1.5, .82, .7, .71, .055, [0, 0, .15], 'GLASS').quad(f, 2.24, .82, .7, .71, .055, [0, 0, .15], 'GLASS');
  g.quad(f, 6.25, 0, 2.85, 3.05, .04, edge).quad(f, 6.4, 0, 2.55, 2.92, .055, white, 'SECTIONAL_GARAGE'); for (const u of [6.65, 8]) g.quad(f, u, 1.42, .5, .1, .07, '#3a3e40', 'GLASS');
  g.box(f, 12.6, 3.02, .18, .2, .16, .16, '#7a7e7e', 'METAL', { bottom: true }).box(f, 12.6, 1, .16, .24, .1, .1, '#a7abab', 'METAL', { bottom: true });
}
// Casey's pole sign, West Calhoun Street (4769 and 4556, May 2026): a red house-shaped board on two dark posts over the price board, a rooster on top.
function caseysPole(g) {
  const z = 1562.95, [x0, x1] = [349.3, 352.25], n = frame([x1, z - .15], [x0, z - .15]), s = frame([x0, z + .15], [x1, z + .15]), red = '#b3353a', dark = '#4a4b4a', L = n.L, m = L / 2;
  for (const x of [350.35, 351.5]) g.post(x, z, .24, -.4, 3.95, dark, 'METAL', false);
  for (const f of [n, s]) {
    g.face([f.p(0, 3.87), f.p(L, 3.87), f.p(L, 4.75), f.p(m, 5.68), f.p(0, 4.75)], red, 'PLAIN', f.n);
    word(g, f, .22, 4.05, L - .44, .82, .015, "Casey's", '#f3f1ec', h => `italic 700 ${h}px 'Brush Script MT', 'Segoe Script', cursive`);
    g.quad(f, .76, 2, 1.16, 1.6, -.09, '#3b3c3c').quad(f, .86, 3, .96, .38, -.075, '#c9473c').quad(f, .86, 2.5, .96, .3, -.075, '#3f7a55');
  }
  const top = [[x0 - .2, 4.68], [(x0 + x1) / 2, 5.78], [x1 + .2, 4.68]];
  for (const [a, b] of [[top[0], top[1]], [top[1], top[2]]]) for (const [y, up] of [[.06, 1], [-.04, -1]])
    g.face([[a[0], a[1] + y, z - .3], [b[0], b[1] + y, z - .3], [b[0], b[1] + y, z + .3], [a[0], a[1] + y, z + .3]], '#3a3b3c', 'PLAIN', [0, up, 0]);
  for (const f of [n, s]) for (const [a, b] of [[-.2, m], [L + .2, m]]) g.face([f.p(a, 4.64, .15), f.p(b, 5.74, .15), f.p(b, 5.86, .15), f.p(a, 4.76, .15)], '#3a3b3c', 'PLAIN', f.n);
  for (const [x, nx] of [[x0, -1], [x1, 1]]) g.face([[x, 3.87, z - .15], [x, 3.87, z + .15], [x, 4.75, z + .15], [x, 4.75, z - .15]], '#5a3033', 'PLAIN', [nx, 0, 0]);
  g.slab([[x0, z - .15], [x1, z - .15], [x1, z + .15], [x0, z + .15]], 3.87, '#5a3033', 'PLAIN', [0, -1, 0]);
  for (const f of [n, s]) { const bird = '#54474c', o = -.14; g.quad(f, m - .02, 5.8, .04, .35, o, bird).quad(f, m - .35, 5.95, .7, .04, o, bird)
    .face([[-.3, 6.62], [-.12, 6.3], [.05, 6.32], [.12, 6.6], [.26, 6.52], [.18, 6.24], [.05, 6.08], [-.1, 6.08], [-.24, 6.26]].map(([u, y]) => f.p(m + u, y, o)), bird, 'PLAIN', f.n); }
  g.box(frame([353.6, z - .6], [348.6, z - .6]), 0, -.45, 5, .35, 0, 1.2, '#6d6a66', 'STONE');
}
// White block on Ann Street (0417): the shingled hood that wraps its far corner, on dark posts.
function cornerHood(g) {
  const f = frame([198.38, 2062.56], [164.97, 2062.87]), u0 = 31.7, u1 = 34.9, lo = 2.62, hi = 4.15, d = 1.6, peak = f.p(f.L - .1, hi, .02), shingle = '#a59d91', dark = '#3a3a3b';
  g.face([f.p(u0, lo, d), f.p(u1, lo, d), peak], shingle, 'SHINGLE', [f.n[0], .8, f.n[2]]).face([f.p(u0, lo, .02), f.p(u0, lo, d), peak], shingle, 'SHINGLE', [-f.t[0], .8, -f.t[2]])
    .face([f.p(u1, lo, d), f.p(u1, lo, -2.6), f.p(f.L, hi, -2.6), peak], shingle, 'SHINGLE', [f.t[0], .8, f.t[2]]);
  g.box(f, u0, lo - .2, u1 - u0, .2, d, d + .02, dark, 'PLAIN', { bottom: true }).box(f, f.L, lo - .2, u1 - f.L, .2, -.02, 2.6, dark, 'PLAIN', { bottom: true, back: true });
  for (const u of [u0 + .15, u1 - .15]) { const [x, , z] = f.p(u, 0, d - .15); g.post(x, z, .13, -.3, lo - .2, dark, 'WOOD', false); }
}
// Blue restaurant, 2nd Street (1349, 5768): false front with a black awning, and the fenced patio with shade sails along the west wall.
function bluePatio(g) {
  const n = frame([292.48, 2252.75], [285.06, 2252.84]), w = frame([285.06, 2253.24], [285.25, 2269.15]), blue = '#3f5fae', white = '#eef0ee', black = '#26272a', wood = '#8b8175';
  g.box(n, -.05, -.2, n.L + .1, 4.9, .14, .7, blue, 'SIDING', { back: true }); for (const u of [-.07, n.L - .1]) g.quad(n, u, -.2, .17, 4.9, .155, white); g.quad(w, 0, -.2, .16, 4.9, .02, white);
  g.quad(n, .9, 0, 1.05, 2.15, .17, white, 'DOOR'); for (const [u, k] of [[2.5, 2.1], [4.9, 1.7]]) g.quad(n, u, .7, k, 1.45, .17, white).quad(n, u + .08, .78, k / 2 - .12, 1.29, .185, [0, 0, .15], 'GLASS').quad(n, u + k / 2 + .04, .78, k / 2 - .12, 1.29, .185, [0, 0, .15], 'GLASS');
  const arc = Array.from({ length: 6 }, (_, i) => { const a = i / 5 * Math.PI / 2; return [.14 + 2.3 * Math.sin(a), 2.3 + 1.3 * Math.cos(a)]; });
  arc.slice(1).forEach(([d1, y1], i) => { const [d0, y0] = arc[i]; g.face([n.p(.2, y0, d0), n.p(7.2, y0, d0), n.p(7.2, y1, d1), n.p(.2, y1, d1)], black, 'FABRIC', [n.n[0], 1, n.n[2]]); });
  for (const [u, k] of [[.2, -1], [7.2, 1]]) g.face([n.p(u, 2.3, .14), ...arc.map(([d, y]) => n.p(u, y, d))], black, 'FABRIC', n.t.map(v => v * k)); g.quad(n, .2, 2.1, 7, .2, 2.44, black, 'FABRIC');
  for (const u of [.3, 7.1]) { const [x, , z] = n.p(u, 0, 2.36); g.post(x, z, .09, -.2, 2.2, black, 'METAL', false); }
  g.quad(w, 13.9, 0, 1.05, 2.1, .03, '#d9d3c4', 'DOOR');
  // Board fence on three sides, dark poles with a string of lights, two grey sails, two closed umbrellas.
  const D = 4.6, a = w.p(2.2, 0, 0), b = w.p(2.2, 0, D), c = w.p(14.5, 0, D), e = w.p(14.5, 0, 0), at = ([x, , z]) => [x, z];
  for (const [p, q] of [[a, b], [b, c], [c, e]]) { const k = frame(at(p), at(q)); g.box(k, 0, -.1, k.L, 1.25, .03, .06, wood, 'WOOD', { back: true }); for (let u = 0; u <= k.L + .01; u += k.L / Math.max(2, Math.round(k.L / 2.4))) { const [x, , z] = k.p(u); g.post(x, z, .12, -.15, 1.3, '#756b60', 'WOOD'); } }
  for (const u of [2.3, 6.4, 10.4, 14.4]) { const [x, , z] = w.p(u, 0, D - .1); g.post(x, z, .07, 0, 3.5, black, 'METAL'); }
  const hi = [2.3, 6.4, 10.4, 14.4]; hi.slice(1).forEach((u, i) => g.quad(w, hi[i], 3.36, u - hi[i], .03, D - .1, black).quad(w, hi[i] + .9, 3.24, .08, .12, D - .1, '#f2e6bd').quad(w, hi[i] + 2.2, 3.2, .08, .12, D - .1, '#f2e6bd'));
  for (const [u0, u1] of [[2.6, 8], [8.4, 14]]) for (const [o, up] of [[0, 1], [-.02, -1]]) g.face([w.p(u0, 2.75 + o, .15), w.p(u1, 3.3 + o, .15), w.p(u1 - .4, 2.8 + o, D - .4)], '#9a9d9f', 'FABRIC', [0, up, 0]).face([w.p(u0, 2.75 + o, .15), w.p(u1 - .4, 2.8 + o, D - .4), w.p(u0 + .4, 3.35 + o, D - .4)], '#9a9d9f', 'FABRIC', [0, up, 0]);
  for (const u of [4.7, 7.6]) { const [x, , z] = w.p(u, 0, 2.6); g.post(x, z, .05, 0, 2.5, black, 'METAL', false).hipBand([[x - .17, z - .17], [x + .17, z - .17], [x + .17, z + .17], [x - .17, z + .17]], 1.25, [[x - .03, z - .03], [x + .03, z - .03], [x + .03, z + .03], [x - .03, z + .03]], 2.55, '#7d2c33', 'FABRIC'); }
}
// White shop beside it (1349): dark shed awning across the street front, a door and two windows under it.
function darkAwning(g) {
  const f = frame([303.3, 2252.95], [295.72, 2253.05]), dark = '#2d3442';
  g.face([f.p(.15, 3.4, .06), f.p(f.L - .15, 3.4, .06), f.p(f.L - .15, 2.6, 1.35), f.p(.15, 2.6, 1.35)], dark, 'FABRIC', [f.n[0], 1, f.n[2]]).quad(f, .15, 2.4, f.L - .3, .2, 1.35, dark, 'FABRIC');
  for (const [u, k] of [[.15, -1], [f.L - .15, 1]]) g.face([f.p(u, 2.6, .06), f.p(u, 2.6, 1.35), f.p(u, 3.4, .06)], dark, 'FABRIC', f.t.map(v => v * k));
}
// S&T Auto Sales, Washington Street (2232): the lettering of the orange lot board.
function autoSales(g) {
  const f = frame([178.31, 1075.55], [178.6, 1090.85]), u = 3.72, w = 2.36, d = .1;
  g.face([f.p(u + w * .45, 1.98, d), f.p(u + w, 1.98, d), f.p(u + w, 1.42, d)], '#232326', 'PLAIN', f.n); word(g, f, u + .25, 1.36, 1.5, .55, d + .015, 'S&T', '#8a1f1f', block()); word(g, f, u + .12, .9, w - .24, .36, d + .015, 'AUTO SALES', '#f4efe4', block());
}
// Painted block building behind the brick works on Washington Street (5630): one small dark window in the south wall, a vent and a meter.
function paintedBlock(g) {
  const f = frame([86.42, 812.3], [100.02, 812.1]); g.quad(f, 11.4, 1.7, .8, .8, .02, '#31353b').quad(f, 11.35, 1.6, .9, .1, .05, '#8b94a1'); g.box(f, 10.9, 2.75, .32, .5, .2, .18, '#3c4046', 'METAL', { bottom: true }).box(f, 4.1, 2.9, .4, .5, .2, .18, '#7a5347', 'METAL', { bottom: true });
}
// Dark red steel shed west of Miller Street (5121): a grey foot band and a small cupola.
function redShed(g) {
  const at = [[-507.1, 1091.8], [-499.8, 1091.7], [-500.1, 1075], [-507.3, 1075.1]]; at.forEach((a, i) => { const f = frame(a, at[(i + 1) % 4]); g.quad(f, 0, -.1, f.L, 1, .03, '#53565a', 'METAL'); });
  g.prism([[-503.95, 1083], [-503.2, 1083], [-503.2, 1083.8], [-503.95, 1083.8]], 4, 4.75, '#e4e2dc', 'PLAIN', { top: false }).hipBand([[-504.15, 1082.8], [-503, 1082.8], [-503, 1084], [-504.15, 1084]], 4.75, [[-503.6, 1083.38], [-503.55, 1083.38], [-503.55, 1083.42], [-503.6, 1083.42]], 5.25, '#7c3a35', 'METALROOF');
}

// Blackwater from the west (5302 May 2026, 6233): dark steel foot, two sign windows, the back wing's flatter roof with its open porch, cookers' vents, white
// lettering under the ridge and the board on the wing. The east and north fronts are blackwater-frontage.js.
const BW_FLOOR = 236.52, bwMain = x => 3.93 + (x - 266) * .358, bwWest = x => 3.8 + (x - 262) * .25, bwEast = x => 3.8 + (290.7 - x) * .25;
function blackwaterWest(g, all) {
  const w = frame([265.51, 2347.41], [265.83, 2366.91]), wing = frame([261.92, 2366.97], [262.15, 2380.86]), foot = '#5e3f40', roof = '#704349', trim = '#4c3236', cream = '#d3c8b2';
  // The wing's roof lies flatter than the main one and dies into it (laser scan).
  all.face([[261.4, bwWest(261.4) + .1, 2381.1], [274.4, bwWest(274.4) + .1, 2381.1], [274.4, bwWest(274.4) + .1, 2366.6], [261.4, bwWest(261.4) + .1, 2366.6]], roof, 'METALROOF', [-.25, 1, 0]);
  all.face([[282.8, bwEast(282.8) + .1, 2381.1], [291.2, bwEast(291.2) + .1, 2381.1], [291.2, bwEast(291.2) + .1, 2367.6], [282.8, bwEast(282.8) + .1, 2367.6]], roof, 'METALROOF', [.25, 1, 0]);
  for (const [z, n] of [[2367, -1], [2380.88, 1]]) {
    all.face([[262, 3.78, z], [265.8, 3.78, z], [274.4, bwWest(274.4), z]], cream, 'METAL', [0, 0, n]);
    all.face([[290.7, 3.78, z], [287, 3.78, z], [282.8, bwEast(282.8), z]], cream, 'METAL', [0, 0, n]);
  }
  for (const [z, x0, x1] of [[2366.6, 261.4, 274.4]]) g.face([[x0, bwWest(x0) - .12, z], [x1, bwWest(x1) - .12, z], [x1, bwWest(x1) + .12, z], [x0, bwWest(x0) + .12, z]], trim, 'PLAIN', [0, 0, -1]);
  g.face([[261.4, bwWest(261.4) - .14, 2366.6], [261.4, bwWest(261.4) - .14, 2381.1], [261.4, bwWest(261.4) + .12, 2381.1], [261.4, bwWest(261.4) + .12, 2366.6]], trim, 'PLAIN', [-1, 0, 0]);
  all.quad(w, 0, -.1, 11.75, 1.46, .04, foot, 'METAL').quad(wing, 6.7, 0, 6.9, 2.95, .03, '#6d655a');
  for (const u of [6.6, 9.4, 12.3]) g.box(wing, u, 0, .16, 3.5, .12, .1, trim, 'PLAIN', { top: false });
  g.box(w, 11.55, 1.3, .14, 2.5, .14, .12, trim, 'METAL').box(wing, .05, 0, .14, 3.5, .12, .1, trim, 'METAL').box(wing, 3.6, 3.15, .3, .16, .2, .18, '#e9e9e4', 'PLAIN', { bottom: true });
  for (const [u, y, width, h] of [[6.05, 1.42, 1.5, 1.15], [9.75, 1.42, 1.5, 1.15], [17.35, 2.08, 1.4, .56]]) pane(g, w, u, y, width, h, '#33291f'); // dark frames
  g.quad(w, 6.12, 1.98, 1.36, .05, .064, '#33291f'); word(g, w, 6.35, 1.98, .92, .3, .075, 'OPEN', '#e2553c', block(700)); g.quad(w, 6.3, 1.92, 1.02, .03, .075, '#3f6fd0').quad(w, 6.3, 2.31, 1.02, .03, .075, '#3f6fd0');
  g.quad(w, 4.75, 1.45, .3, .38, .055, '#2f5fa8').quad(w, 8.5, 1.45, .28, .38, .055, '#2f5fa8').box(w, 8.6, 3.35, .24, .14, .2, .2, '#26272a', 'PLAIN', { bottom: true });
  // White letters across the west slope, tops to the ridge.
  blackwaterLettering('BLACKWATER', 14.6, 1.15, ([a, b], [c, d]) => {
    const k = Math.hypot(c - a, d - b), m = .085, p = (d - b) * m / k, q = -(c - a) * m / k, at = (u, v) => [275.7 + v * .94, bwMain(275.7 + v * .94) + .12, 2367.2 + u];
    g.face([at(a - p, b - q), at(c - p, d - q), at(c + p, d + q), at(a + p, b + q)], '#f1efe9', 'PLAIN', [-.358, 1, 0]);
  });
  for (const [x, z] of [[267.5, 2367.9], [267.7, 2370.1], [267.8, 2372.6]]) {
    const y = bwWest(x) - .15, f = frame([x - .45, z - .45], [x - .45, z + .45]);
    g.box(f, 0, y, .9, 1.05, 0, .9, '#2b2a2b', 'METAL').prism([[x - .3, z - .3], [x + .3, z - .3], [x + .3, z + .3], [x - .3, z + .3]], y + 1.05, y + 1.5, '#c3c6c8', 'METAL').prism([[x - .42, z - .42], [x + .42, z - .42], [x + .42, z + .42], [x - .42, z + .42]], y + 1.5, y + 1.62, '#d8dadb', 'METAL');
  }
  const b = frame([273.6, 2375], [273.6, 2378.5]);
  g.box(b, 0, 7.35, 3.5, 1.4, .05, .1, '#1f1f21', 'PLAIN', { back: true, bottom: true });
  word(g, b, .15, 8.25, 3.2, .42, .06, 'RESTAURANT', '#ecebe6'); word(g, b, 1.6, 7.98, .3, .24, .06, '&', '#ecebe6'); word(g, b, .75, 7.46, 2, .42, .06, 'LOUNGE', '#ecebe6');
  for (const u of [.6, 2.8]) g.box(b, u, 6.9, .08, .5, 0, .06, '#1f1f21', 'METAL');
}
/** The long steel hall against Blackwater's back (6233, 5302, 5818; plan and heights from the laser scan, which the map leaves out). */
export const BLACKWATER_HALL = [[259.5, 2382.4], [290.2, 2382.1], [290.35, 2395], [259.65, 2395.3]];
export function blackwaterHall() {
  const both = group(), g = group({ near: true }), far = group({ far: true }), [nw, ne, se, sw] = BLACKWATER_HALL, wall = '#d5d8d3', eave = 4.95, top = 5.2, trim = '#4a3f3c';
  const w = frame(nw, sw), s = frame(sw, se), e = frame(se, ne), n = frame(ne, nw), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], a = mid(nw, sw), b = mid(ne, se);
  for (const f of [w, s, e, n]) both.quad(f, 0, -1, f.L, eave + 1, 0, wall, 'METAL');
  for (const f of [w, e]) both.face([f.p(0, eave, 0), f.p(f.L, eave, 0), f.p(f.L / 2, top, 0)], wall, 'METAL', f.n);
  both.face([[nw[0] - .1, eave, nw[1] - .12], [ne[0] + .1, eave, ne[1] - .12], [b[0] + .1, top, b[1]], [a[0] - .1, top, a[1]]], '#dfe2e3', 'METALROOF', [0, 1, -.04]).face([[a[0] - .1, top, a[1]], [b[0] + .1, top, b[1]], [se[0] + .1, eave, se[1] + .12], [sw[0] - .1, eave, sw[1] + .12]], '#dfe2e3', 'METALROOF', [0, 1, .04]);
  for (const f of [w, e]) for (const [u, v, y, z] of [[-.1, f.L / 2, eave, top], [f.L / 2, f.L + .1, top, eave]]) g.face([f.p(u, y - .14, .12), f.p(v, z - .14, .12), f.p(v, z + .02, .12), f.p(u, y + .02, .12)], trim, 'PLAIN', f.n);
  for (const f of [s, n]) g.box(f, -.1, eave - .14, f.L + .2, .16, .14, .12, trim, 'METAL', { bottom: true });
  // Truck door: two plain courses, two of four panes, three more plain ones, the lowest stained.
  g.box(w, 4.15, -.1, .15, 4.45, .06, .05, '#8b8d88', 'METAL').box(w, 7.9, -.1, .15, 4.45, .06, .05, '#8b8d88', 'METAL').box(w, 4.15, 4.35, 3.9, .14, .06, .05, '#8b8d88', 'METAL');
  g.quad(w, 4.3, 0, 3.6, 4.35, .03, '#e6e8e4', 'SECTIONAL_GARAGE').quad(w, 4.3, 0, 3.6, .55, .036, '#a79f90'); far.quad(w, 4.3, 0, 3.6, 4.35, .03, '#e6e8e4').quad(w, 4.3, 1.95, 3.6, 1.2, .04, '#3f4648');
  for (let i = 0; i < 4; i++) for (const y of [1.98, 2.6]) g.quad(w, 4.38 + i * .88, y, .8, .54, .045, [0, 0, .16], 'GLASS');
  for (const y of [.62, 1.24, 1.92, 3.17, 3.76]) g.quad(w, 4.3, y, 3.6, .025, .05, '#a9aca7');
  pane(g, w, .7, 1.2, 1.15, .95, '#7f756a'); g.quad(w, 2.3, -.05, 1, 2.1, .04, '#eceeea', 'DOOR').quad(w, 2.45, 1.2, .55, .6, .05, '#c9cdca'); g.quad(w, 1.35, -.1, .85, 1.1, .09, '#8a6a4a', 'WOOD');
  return { floorAt: [258, 2388.8], step: 0, groups: [both, g, far].map(v => v.data()) };
}
/** Two steel shipping boxes in the yard south of the hall (6233): plain, without the line's name. */
export const YARD_BOXES = [[[261.1, 2396.1], [267.2, 2396], [267.25, 2398.45], [261.15, 2398.55]], [[258.6, 2399.1], [270.75, 2398.9], [270.8, 2401.35], [258.65, 2401.55]]];
export function yardBox(i) {
  const both = group(), g = group({ near: true }), c = ['#3d4b66', '#c39a4a'][i], ring = YARD_BOXES[i], w = frame(ring[0], ring[3]);
  both.walls([...ring].reverse(), -.4, 2.6, c, 'METAL').slab([...ring].reverse(), 2.6, c, 'METAL');
  for (const u of [.4, .85, 1.55, 2]) g.quad(w, u, .12, .05, 2.35, .05, '#b9bcbd'); g.quad(w, w.L / 2 - .02, .05, .04, 2.5, .04, '#26282c'); for (const y of [.02, 2.46]) g.quad(w, 0, y, w.L, .12, .035, i ? '#a5813c' : '#313d55');
  return { floorAt: [ring[0][0], ring[0][1]], step: 0, groups: [both, g].map(v => v.data()) };
}

// Storage yard on 2nd Street (4536, 4539, 4531, Jul 2023): white ribbed halls under sage-green roofs, five truck doors in the first one, a row of low
// unit doors in the two behind it (the first and last of the middle hall's show, the others are spaced as in the last hall's).
const SAGE = '#83a184', unitDoors = (a, b, edges, h) => (g, all) => {
  const f = frame(a, b);
  for (const [u, v] of edges) { all.quad(f, u, -.05, v - u, h, .03, '#f1f2ee', 'SECTIONAL_GARAGE'); g.box(f, u - .07, 0, .07, h, .06, .05, '#c3c8c0', 'METAL', { top: false }).box(f, v, 0, .07, h, .06, .05, '#c3c8c0', 'METAL', { top: false }).box(f, u - .07, h - .05, v - u + .14, .08, .06, .05, '#c3c8c0', 'METAL', { bottom: true }); }
};
const eight = L => Array.from({ length: 8 }, (_, i) => [L * (i + .5) / 8 - 1.3, L * (i + .5) / 8 + 1.3]);
const STORAGE_LOOK = [{ wall: 'metal', wallColour: '#e9eae5', trim: '#5c7a60', roofColour: SAGE }, { blankFaces: ['front', 'back', 'left', 'right'], noSign: true, eaveOverhang: .12, foundation: { height: .1, colour: '#d9dbd4' } }, { colour: SAGE }];
/** The low hall by the garden: bare to the street but for its meter. Its door is on the gravel side, which no photo shows. */
function gardenHall(g, all) {
  g.box(frame([1053.34, 2259.64], [1053.56, 2275.08]), 1.05, 1.1, .35, .5, .16, .14, '#a9aeab', 'METAL', { bottom: true });
  unitDoors([1061.14, 2274.97], [1060.91, 2259.53], [[6.1, 9.1]], 2.6)(g, all);
}
/** Green-roofed carport with closed sides, and before it the yard's board, a heap of gravel, a stack of culvert pipe and the floodlights. */
export const STORAGE_SHED = [[1054.2, 2247.4], [1059.8, 2247.4], [1059.8, 2253.5], [1054.2, 2253.5]];
export function storageShed() {
  const both = group(), g = group({ near: true }), [nw, ne, se, sw] = STORAGE_SHED, line = [[0, 1.75], [.35, 2.08], [2.8, 2.45], [5.25, 2.08], [5.6, 1.75]], white = '#e6e8e0', roof = '#7b957c', at = ([x, y], z) => [nw[0] + x, y, z];
  both.quad(frame(nw, sw), 0, -.4, 6.1, 2.15, 0, white, 'SIDING').quad(frame(se, ne), 0, -.4, 6.1, 2.15, 0, white, 'SIDING');
  for (const [z, n] of [[nw[1], -1], [sw[1], 1]]) both.face([[nw[0], -.4, z], [ne[0], -.4, z], ...[...line].reverse().map(p => at(p, z))], white, 'METAL', [0, 0, n]);
  for (let i = 0; i < 4; i++) both.face([at(line[i], nw[1] - .1), at(line[i + 1], nw[1] - .1), at(line[i + 1], sw[1] + .1), at(line[i], sw[1] + .1)], roof, 'METALROOF', [[-1, 1, 0], [-.15, 1, 0], [.15, 1, 0], [1, 1, 0]][i]);
  const b = frame([1051.2, 2238.3], [1051.2, 2240.74]), text = '#23231f', red = '#b5332c';
  both.box(b, 0, .85, 2.44, 1.22, .05, .1, '#e9ead9', 'PLAIN', { back: true, bottom: true }); for (const u of [.1, 2.14]) both.box(b, u, -.7, .18, 1.6, -.05, .14, '#5d5346', 'WOOD', { back: true });
  word(g, b, .1, 1.62, .27, .33, .06, 'P', red); word(g, b, .33, 1.46, .2, .5, .06, '/', text, block(500)); word(g, b, .46, 1.42, .3, .32, .06, 'M', red); word(g, b, .8, 1.5, 1.56, .36, .06, 'STORAGE', text);
  word(g, b, .32, 1.17, .83, .2, .06, 'Indoor', text, block(600)); word(g, b, 1.15, 1.17, 1, .2, .06, '/Outdoor', red, block(600));
  for (const [u, y, w, h] of [[0, .85, 2.44, .035], [0, 2.035, 2.44, .035], [0, .85, .035, 1.22], [2.405, .85, .035, 1.22]]) g.quad(b, u, y, w, h, .06, '#6f8f74');
  const cone = (x, z, r, h, c) => { for (let i = 0; i < 9; i++) { const p = i * Math.PI * 2 / 9, q = (i + 1) * Math.PI * 2 / 9; g.face([[x + Math.cos(q) * r, -.45, z + Math.sin(q) * r], [x + Math.cos(p) * r, -.45, z + Math.sin(p) * r], [x, h, z]], c, 'CONCRETE', [Math.cos((p + q) / 2), 1.6, Math.sin((p + q) / 2)]); } };
  cone(1055.6, 2238.6, 2.6, .75, '#b9b2a6');
  for (let row = 0; row < 4; row++) for (let i = 0; i < 5 - row; i++) {
    const z = 2242.6 + (i + row / 2) * .58, y = .1 + row * .5, ring = Array.from({ length: 7 }, (_, k) => [Math.cos(k * Math.PI * 2 / 7 + .2) * .28, Math.sin(k * Math.PI * 2 / 7 + .2) * .28]);
    ring.forEach(([c, s], k) => { const [e, t] = ring[(k + 1) % 7]; if (s + t > -.3) g.face([[1053.9, y + s, z + c], [1053.9, y + t, z + e], [1058.2, y + t, z + e], [1058.2, y + s, z + c]], '#c3c8ca', 'METAL', [0, s + t, c + e]); });
    g.face(ring.map(([c, s]) => [1053.88, y + s, z + c]), '#b9bec0', 'METAL', [-1, 0, 0]).face(ring.map(([c, s]) => [1053.86, y + s * .8, z + c * .8]), '#2d2f31', 'PLAIN', [-1, 0, 0]);
  }
  g.post(1080.4, 2234.7, .12, .4, 6, '#6b6860', 'WOOD', '#6b6860'); const l = frame([1079.9, 2234.6], [1080.9, 2234.6]); for (const u of [0, .6]) g.box(l, u, 5.7 - u * .5, .42, .42, .2, .16, '#3a3c3e', 'METAL', { bottom: true });
  return { floorAt: [1057, 2250.4], step: 0, groups: [both, g].map(v => v.data()) };
}

// Phone shop on South Washington (5001, June 2026): the charcoal panel on the north entry with the name low on it, a chiller on the roof, and the pole
// sign at the corner: a charcoal board on two square posts over a cream reader board.
function phoneShop(g, all) {
  const n = frame([194.08, 3294.35], [166.84, 3295.14]), slate = '#59636c', ink = '#eef0f0';
  all.box(n, 13.45, 2.55, 2.1, 2.35, .14, .1, '#4d545f'); word(g, n, 13.65, 2.8, 1.7, .5, .15, 'verizon', ink, block(700));
  all.box(frame([186.4, 3298.6], [184.1, 3298.67]), 0, 3.6, 2.3, 1.35, 0, 1.5, '#b3b4b1', 'METAL'); g.quad(frame([186.4, 3298.6], [184.1, 3298.67]), .15, 3.9, .9, .85, .02, '#8d908e', 'LOUVER');
  for (const x of [196.45, 194.75]) { const p = frame([x + .13, 3293.97], [x - .13, 3293.97]); all.box(p, 0, -.4, .26, 6.2, 0, .26, '#747f88', 'METAL', { back: true }); g.box(p, -.05, -.4, .36, 2.7, .05, .36, '#66717a', 'METAL', { back: true }); }
  const north = frame([197.08, 3293.93], [194.12, 3293.93]), south = frame([194.12, 3294.27], [197.08, 3294.27]);
  all.box(north, 0, 5.75, 2.96, 1.9, 0, .34, slate, 'PLAIN', { back: true, bottom: true }).box(north, .78, 3.25, 1.42, 1.35, -.02, .3, '#dedccb', 'PLAIN', { back: true, bottom: true });
  for (const f of [north, south]) {
    word(g, f, .3, 6.35, 2.25, .68, .015, 'verizon', ink, block(700)); const q = (u, y) => f.p(u, y, .016); // the red tick
    g.face([q(2.6, 6.78), q(2.68, 6.72), q(2.72, 6.82), q(2.68, 6.88)], '#d8372f', 'PLAIN', f.n).face([q(2.68, 6.72), q(2.86, 7.06), q(2.79, 7.06), q(2.68, 6.86)], '#d8372f', 'PLAIN', f.n);
    ['BUSINESS', 'WIFI', 'WE GOT YOU'].forEach((t, i) => { const w = [.95, .45, 1.25][i], u = f === north ? 1.49 : 1.47; word(g, f, u - w / 2, 4.07 - i * .3, w, .23, -.004, t, '#26272a', block(700)); });
  }
}

// Brick warehouse, Locust and Calhoun (2185, 2181, 6223): the north hall is pale ribbed steel with red panels let in, the low brick wing beside it
// has its windows boarded with ribbed sheets, and two stepped gables face Calhoun Street. Heights above the floor at 241.33.
function warehouseBack(g, all) {
  const W = frame([294.18, 1483.83], [294.48, 1539.12]), N = frame([328.11, 1483.64], [294.18, 1483.83]), S = frame([294.48, 1539.12], [328.41, 1538.93]), brick = '#7f5147', x = v => v - 294.48, z = v => v - 1483.83, pale = '#d8d3c3', rust = '#a04340', top = 6.8;
  all.quad(W, -.03, -1.5, 18.78, top + 1.5, .05, pale, 'METAL').quad(N, 0, -1.5, N.L + .03, top + 1.5, .05, pale, 'METAL').quad(frame([294.3, 1502.62], [311, 1502.52]), 0, 4.6, 16.7, top - 4.6, 0, pale, 'METAL');
  for (const [a, b, y0, y1] of [[1484.9, 1485.85, -.6, 6.6], [1487.6, 1488.55, -.6, 6.65], [1498.5, 1499.45, 6.15, 6.7]]) all.quad(W, z(a), y0, b - a, y1 - y0, .06, rust, 'METAL');
  for (const [f, u, w] of [[W, -.05, 18.8], [N, 0, N.L]]) g.box(f, u, top, w, .12, .14, .3, '#e4e2da', 'METAL', { bottom: true });
  for (const [a, b] of [[1503.6, 1505.5], [1506.3, 1508.2], [1509.6, 1511.3], [1512, 1513.9], [1515.6, 1517.3], [1518, 1519.8], [1521.7, 1523.6], [1524.3, 1526.1], [1527.8, 1529.6], [1530.3, 1532.2], [1534, 1535.7], [1536.4, 1538.3]]) {
    all.quad(W, z(a), .75, b - a, 2.55, .04, '#b0ac94', 'METAL'); g.box(W, z(a) - .06, .64, b - a + .12, .11, .1, .1, '#8f7f72', 'CONCRETE', { bottom: true }).quad(W, z(a), 3.3, b - a, .05, .05, '#5e5149'); }
  g.box(W, 18.8, 4.94, W.L - 19.3, .14, .42, .42, '#e1e4e4', 'METAL', { bottom: true }).quad(W, 18.8, 4.3, W.L - 18.8, .72, .02, '#5d3b34', 'BRICK').box(W, W.L - .55, -.8, .13, 5.6, .14, .13, '#e6e6e2', 'METAL', { top: false });
  // Calhoun Street: [from x, to x, top] of the steps.
  for (const [a, b, y] of [[294.48, 297, 5.05], [297, 298, 5.3], [298, 299.1, 5.62], [299.1, 300.5, 5.98], [300.5, 306.4, 6.38], [306.4, 307.5, 5.98], [307.5, 308.6, 5.62], [308.6, 309.8, 5.3], [309.8, 313.5, 5.02], [313.5, 315.2, 5.3], [315.2, 324, 7.1], [324, 326.4, 5.3], [326.4, 328.41, 4.98]]) {
    all.quad(S, x(a), 4.2, b - a, y - 4.2, .06, brick, 'BRICK'); g.box(S, x(a), 4.2, b - a, y - 4.2, .06, .38, brick, 'BRICK', { back: true }).box(S, x(a) - .04, y, b - a + .08, .08, .1, .46, '#a8968c', 'CONCRETE', { bottom: true }); }
  const boarded = (a, b, y0, y1, c = '#e6e2d8') => { all.quad(S, x(a), y0, b - a, y1 - y0, .04, c); g.box(S, x(a) - .06, y0 - .1, b - a + .12, .1, .1, .1, '#a08c80', 'CONCRETE', { bottom: true }); };
  for (const [a, b] of [[297, 298.5], [299.7, 301.2]]) { boarded(a, b, .72, 2.97, '#91827a'); g.quad(S, x(a), 2.45, b - a, .52, .05, '#2b2727'); }
  for (const [a, b] of [[306.9, 308.7], [309.4, 311]]) boarded(a, b, .78, 2.9); for (const [a, b] of [[318.1, 319.3], [320.5, 321.7]]) { boarded(a, b, 3.68, 5.5); boarded(a, b, .05, 2.03); }
  all.quad(S, x(301.9), -1, 3.9, 4.2, .03, '#2d2826'); g.quad(S, x(302), -.6, 1.6, 2.8, .05, '#e9e7e1', 'DOOR').quad(S, x(304), -.6, 1.75, 3.75, .05, '#f0efeb', 'DOOR').quad(S, x(314.7), -.9, 1.35, 1.25, .04, '#e4e1da');
  g.face([S.p(x(301), 4.75, .075), S.p(x(306.3), 4.75, .075), S.p(x(305.2), 5.65, .075), S.p(x(302.1), 5.65, .075)], '#95695d', 'BLENDED_BRICK', S.n).quad(S, x(317.9), 2.2, 4, 1.35, .05, '#97776b', 'BLENDED_BRICK');
  for (const v of [302.6, 304.9]) g.box(S, x(v), 3.5, .28, .6, .32, .28, '#ece9e2', 'PLAIN', { bottom: true }).box(S, x(v) + .09, 4.1, .1, .8, .16, .1, '#3a3330', 'METAL');
  { const u = x(325.6); g.quad(S, u, .42, 1.16, 2.5, .05, '#eceae5').quad(S, u + .13, .55, .9, 1.02, .065, [0, 0, .12], 'GLASS').quad(S, u + .13, 1.66, .9, .98, .065, [0, 0, .12], 'GLASS').box(S, u - .07, .34, 1.3, .09, .12, .12, '#dedbd3', 'CONCRETE', { bottom: true }); all.quad(S, u, .42, 1.16, 2.5, .03, '#3d4043'); }
}

export const SHOP_DETAILS = new Map([
  [317086958, [warehouseBack, {}, fit => ({ streetDetails: fit.streetDetails.slice(0, 1), parts: fit.parts.map(p => p.w === 34 ? { ...p, eave: 6.72, ridge: 6.78 } : p.w === 17.2 ? { ...p, eave: 5.05, ridge: 5.95 } : p) })]],
  [954783660, [phoneShop, { wallColour: '#b4b3b1' }]],
  [147519094, [unitDoors([1080.32, 2235.57], [1080.48, 2260.27], [[.39, 3.95], [4.94, 8.5], [9.38, 12.94], [13.85, 17.41], [18.38, 21.94]], 3.65), ...STORAGE_LOOK]], [986051914, [gardenHall, ...STORAGE_LOOK]],
  [234574389, [unitDoors([1078.92, 2267.86], [1079.13, 2292.79], eight(24.9), 2.6), ...STORAGE_LOOK]], [659292343, [unitDoors([1079.33, 2306.24], [1079.3, 2330.93], eight(24.7), 2.7), ...STORAGE_LOOK]],
  [481137907, [blackwaterWest, {}]],
  [266463290, [cricket, {}]], [10121912, [storageBoard, {}, { eaveOverhang: .1 }]], [264941344, [blackTrim, {}, { eaveOverhang: .1 }, { fasciaColour: '#2b2d2e' }]],
  [573014743, [steppedGable, {}, { eaveOverhang: .2 }]], [1060487875, [southDoors, {}, { eaveOverhang: .12 }]],
  [773644965, [paintedShop, {}]], [314595090, [plazaWest, {}, { blankFaces: ['left'] }]], [307007300, [plazaMiddle, {}, { blankFaces: ['right'] }]],
  [691161548, [supplyCorner, {}]], [507083354, [supplyFront, {}]], [724276401, [paintedCorner, {}]], [894444114, [snapshots, {}]],
  [783359249, [clinic, { condition: 'excellent' }]], [86595394, [carrShoppe, { condition: 'good' }]], [261980550, [cfm, { condition: 'good' }]],
  [421393203, [caseysPole, {}]], [812593149, [cornerHood, {}]], [1020800267, [bluePatio, { wallColour: '#3f5fae', roofColour: '#75665a' }]], [184998395, [darkAwning, {}]], [866, [autoSales, {}]],
  [707, [paintedBlock, { wall: 'block', wallColour: '#838d9c', trim: '#838d9c', roofColour: '#d9d2bf' }, { blankFaces: ['front', 'back', 'left', 'right'], noSign: true }, { type: 'gable', eave: 4.3, ridge: 5.1 }]], [867, [redShed, { wall: 'metal', wallColour: '#7d3532', trim: '#6d302d', roofColour: '#87413a' }, { blankFaces: ['front', 'back', 'left', 'right'], noSign: true }, { colour: '#87413a' }]],
  [1002702879, [fourBay, { condition: 'excellent' }, { eaveOverhang: .15 }]], [833098940, [brickWorks, {}]], [753507150, [tireBoard, {}]],
]);
export function shopDetails(b) {
  const row = SHOP_DETAILS.get(b?.id); if (!row || b.industrialSite || b.fit?.shopDetails) return b; // drawn once; pieces a building already has stay
  const g = group({ near: true }), all = group(); row[0](g, all); // `all`: walls that must also stand in the far picture
  const fit = { ...b.fit, ...(typeof row[2] === 'function' ? row[2](b.fit) : row[2]) };
  return { ...b, ...(row[3] && b.roofParts ? { roofParts: b.roofParts.map(p => ({ ...p, ...row[3] })) } : {}), style: { ...b.style, ...row[1] }, fit: { ...fit, shopDetails: true, streetDetails: [...(fit.streetDetails ?? []), g.data(), ...(all.faces.length ? [all.data()] : [])] } };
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

/** The two box trailers behind the tyre shop, roll-up doors toward the street (2185; places from the aerial). `i`: 0 north, 1 south. */
export const TRAILERS = [[[270.9, 1489.6], [286.1, 1489.4], [286.1, 1492], [270.9, 1492.2]], [[273.6, 1494], [287.6, 1493.6], [287.6, 1496.2], [273.6, 1496.6]]];
export function boxTrailer(i) {
  const both = group(), near = group({ near: true }), ring = TRAILERS[i], [a, b, c, d] = ring, y0 = 1.05, y1 = 3.95, side = i ? '#dfe1e2' : '#a9abb0';
  both.walls([d, c, b, a], y0, y1, side, 'METAL').walls(ring, y0, y1, side, 'METAL').slab(ring, y1, '#e6e6e2', 'METALROOF').slab(ring, y0, '#4a4644', 'PLAIN', [0, -1, 0]);
  const W = frame(a, d), n = frame(b, a), s = frame(d, c);
  both.quad(W, .2, y0 + .02, W.L - .4, 2.45, .05, '#eceded', 'ROLL_UP'); if (i) for (const f of [n, s]) both.quad(f, 0, y0 + .35, f.L, .34, .02, '#c85a45').quad(f, 0, y0 + .18, f.L, .08, .02, '#c85a45');
  for (const u of [0, W.L - .2]) near.box(W, u, y0 - .05, .2, y1 - y0 + .05, .1, .1, i ? '#8a4a32' : '#5a4338', 'METAL'); near.box(W, 0, y1 - (i ? .2 : .42), W.L, i ? .24 : .44, .12, .1, i ? '#e8e6e0' : '#8f857b', i ? 'METAL' : 'WOOD', { bottom: true }).box(W, 0, y0 - .22, W.L, .2, .1, .3, i ? '#8a4a32' : '#6b4a3c', 'METAL', { bottom: true });
  for (const u of [1.2, 2.5]) for (const f of [n, s]) near.box(f, u, 0, .95, .95, -.05, .35, '#2a2b2d', 'PLAIN'); near.box(W, .5, 0, W.L - 1, .8, -.6, .8, '#b4afa6', 'CONCRETE').box(W, .3, 0, .2, 1, -.4, .2, '#6b4a3c', 'METAL').box(W, W.L - .5, 0, .2, 1, -.4, .2, '#6b4a3c', 'METAL');
  if (i) { const D = frame([277.6, 1498.6], [277.6, 1500.6]); near.box(D, 0, .15, 2, 1.25, 0, 1.6, '#3d4144', 'METAL').box(D, -.06, 1.34, 2.12, .1, .06, 1.72, '#2c2f31', 'METAL'); }
  return { floorAt: i ? [272.6, 1495.2] : [269.8, 1491], step: 0, groups: [both, near].map(g => g.data()) };
}
