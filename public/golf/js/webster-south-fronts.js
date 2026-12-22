// Five brick shops on Webster Street's north side west of Elm, and the false-fronted shop on Elm: the wall drawings of
// their rows in dec21c-route1-photo-homes.js. Measured on straightened pictures 5588 and 4556 (May and June 2026) and
// 5227 (June 2026); parapets from the LiDAR. u is metres along the picture from the row's west end, y above the floor.
import { frame, group } from './north-washington-fronts.js';

const WHITE = '#efeee9', PLUM = '#54333f', GLASS = [0, 0, .15], DARK = '#26282b';
// A picture's stretch a..b laid on wall metres c..d; `up` lifts the picture's heights to this shop's own floor.
const on = (wall, a, b, c, d, up = 0) => ({ a, b, t: wall.t, n: wall.n, p: (u, y, o = 0) => wall.p(c + (u - a) * (d - c) / (b - a), y + up, o) });
const across = (f, u, out0, out1) => frame([0, 2].map(i => f.p(u, 0, out0)[i]), [0, 2].map(i => f.p(u, 0, out1)[i]));

const arc = (f, u, w, y, h, rise, d, n = 6) => {
  const top = y + h - rise, pts = [f.p(u - w / 2, y, d), f.p(u + w / 2, y, d)];
  for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; pts.push(f.p(u + Math.cos(a) * w / 2, top + Math.sin(a) * rise, d)); }
  return pts;
};
/** A sash under a rounded head: frame, two panes and a sill. */
function arched(g, f, u, w, y, h, { frame: c = WHITE, boarded = null, sill = WHITE, rise = .26 } = {}) {
  g.face(arc(f, u, w, y, h, rise, .04), c, 'PLAIN', f.n);
  if (boarded) for (let i = 1; i < 8; i++) g.quad(f, u - w / 2 + .03, y + i * (h - .3) / 8, w - .06, .03, .05, boarded);
  else {
    g.quad(f, u - w / 2 + .1, y + .08, w - .2, h * .34, .055, GLASS, 'GLASS').quad(f, u - w / 2 + .1, y + h * .34 + .16, w - .2, h * .3, .055, GLASS, 'GLASS');
    g.face(arc(f, u, w - .2, y + h * .64 + .24, h * .36 - .33, rise * .8, .055, 4), GLASS, 'GLASS', f.n);
  }
  if (sill) g.box(f, u - w / 2 - .18, y - .16, w + .36, .16, .14, .14, sill, 'PLAIN', { bottom: true });
}
/** A raised arch of brick over an opening. */
function hood(g, f, u, w, y, rise, t, d, c, m = 'BRICK', n = 6) {
  const q = (i, k) => { const a = Math.PI * (.08 + .84 * i / n); return f.p(u + Math.cos(a) * (w / 2 + k), y + Math.sin(a) * (rise + k), d); };
  for (let i = 0; i < n; i++) g.face([q(i, 0), q(i, t), q(i + 1, t), q(i + 1, 0)], c, m, f.n);
}
function sash(g, f, u, y, w, h, { frame: c = WHITE, d = .04, rail = .5, posts = [] } = {}) {
  g.quad(f, u, y, w, h, d, c).quad(f, u + .08, y + .08, w - .16, h - .16, d + .015, GLASS, 'GLASS');
  if (rail) g.quad(f, u, y + h * rail - .03, w, .06, d + .03, c);
  for (const k of posts) g.quad(f, u + w * k - .03, y, .06, h, d + .03, c);
}
const paint = (lines, back) => ({ drawLettering(c, w, h) {
  if (back) { c.fillStyle = back; c.fillRect(0, 0, w, h); }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const [text, y, size, width, ink, font = '700', family = 'Arial, Helvetica, sans-serif', x = .5] of lines) {
    c.font = `${font} ${size * h}px ${family}`; c.fillStyle = ink; const k = width * w / Math.max(1, c.measureText(text).width);
    c.save(); c.translate(x * w, y * h); c.scale(k, 1); c.fillText(text, 0, 0); c.restore();
  }
} });
const words = (g, f, u, y, w, h, d, text, lines, back) => g.label(f, u, y, w, h, d, text, '#ffffff', paint(lines, back));
/** Corbelled frieze: a toothed course with a row of brick diamonds over it. */
function frieze(g, f, u0, u1, y, brick, dark) {
  g.box(f, u0, y, u1 - u0, .1, .06, .06, brick, 'BRICK', { bottom: true }).box(f, u0, y + .82, u1 - u0, .12, .12, .12, brick, 'BRICK', { bottom: true });
  const n = Math.round((u1 - u0) / .36), s = (u1 - u0) / n;
  for (let i = 0; i < n; i++) {
    const u = u0 + s * (i + .5);
    g.quad(f, u - .07, y - .14, .14, .14, .05, dark, 'BRICK');
    if (i % 2) g.face([f.p(u - .17, y + .44, .03), f.p(u, y + .28, .03), f.p(u + .17, y + .44, .03), f.p(u, y + .6, .03)], dark, 'BRICK', f.n);
  }
}
/** Pressed-metal cornice with brackets, y0..y1. */
function cornice(g, f, u0, u1, y0, y1) {
  const h = y1 - y0;
  g.box(f, u0, y0, u1 - u0, h * .62, .1, .3, PLUM).box(f, u0, y0 + h * .62, u1 - u0, h * .2, .3, .5, '#67404d', 'PLAIN', { bottom: true }).box(f, u0 - .03, y0 + h * .82, u1 - u0 + .06, h * .18, .46, .7, PLUM, 'PLAIN', { bottom: true });
  const n = Math.round((u1 - u0) / .62), s = (u1 - u0 - .16) / n;
  for (let i = 0; i <= n; i++) g.box(f, u0 + s * i, y0 + h * .2, .16, h * .42, .26, .16, '#6b4552', 'PLAIN', { top: false, bottom: true });
  g.quad(f, u0, y0 + h * .08, u1 - u0, .06, .115, '#7a5361');
}
const parapet = (g, f, u0, u1, y0, y1, c) => g.box(f, u0, y0, u1 - u0, y1 - y0, 0, .35, c, 'BRICK', { back: true }).box(f, u0, y1, u1 - u0, .1, .06, .45, '#b9b2a6', 'PLAIN', { back: true });
const pilaster = (g, f, u, w, y0, y1, c, cap = c) => g.box(f, u, y0, w, y1 - y0, .1, .1, c).box(f, u - .04, y1 - .28, w + .08, .28, .16, .16, cap, 'PLAIN', { bottom: true }).box(f, u - .03, y0, w + .06, .3, .14, .14, c);

const row = frame([294.3, 1632.31], [328.3, 1632.31]), elm = frame([304.9, 1725.72], [311.32, 1725.72]);
const hallFront = frame([303.62, 1652.82], [294.8, 1652.88]), hallSide = frame([303.66, 1671.3], [303.62, 1652.82]);
const FRONTS = {
  // Plum cornices above and below two square-headed sashes; white clapboard at the street.
  corbels: [on(row, 0, 6, 0, 6), (g, f, far) => {
    g.quad(f, 0, -.4, 6, 4.4, .03, WHITE, 'SIDING').box(f, 0, 4, 6, .72, .22, .22, PLUM, 'PLAIN', { bottom: true });
    g.box(f, 0, 8.45, 6, 1.25, .1, .4, PLUM);
    if (far) return void g.quad(f, 2.1, 4.9, 1.2, 2, .05, WHITE).quad(f, 4.25, 4.9, 1.2, 2, .05, WHITE);
    for (const u of [.55, 2.7, 4.85]) {
      sash(g, f, u - .58, 4.9, 1.16, 2, { rail: .56 }); g.box(f, u - .7, 4.74, 1.4, .16, .16, .16, WHITE, 'PLAIN', { bottom: true }).box(f, u - .72, 6.95, 1.44, .4, .06, .06, '#b8a294', 'STONE');
    }
    for (let i = 0; i < 15; i++) g.box(f, .06 + i * .4, 8.1, .2, .35, .12, .12, '#7b4337', 'BRICK', { top: false, bottom: true });
    cornice(g, f, 0, 6, 8.45, 9.75);
    for (const [u, h] of [[2.98, 3.2], [5.72, 4], [0, 4]]) g.box(f, u, -.2, .24, h + .2, .09, .06, '#e2e0d9').box(f, u - .03, h - .25, .3, .25, .14, .1, '#e2e0d9', 'PLAIN', { bottom: true });
    g.quad(f, 2.35, 0, .65, 2.15, .045, '#dfe1e0').quad(f, 2.43, .75, .49, 1.3, .06, GLASS, 'GLASS'); sash(g, f, 3.35, .85, 1.25, 1.45, { d: .045 });
    g.quad(f, 4.85, -.1, .78, 2, .045, '#2b2523').quad(f, .7, 0, .9, 2.1, .045, '#d5d6d3', 'DOOR'); sash(g, f, 1.75, .85, .5, 1.45, { d: .045 });
  }],
  // Four round-headed sashes under a corbelled frieze; clapboard with a recessed middle door.
  arches: [on(row, 6, 13.35, 5.95, 13.05), (g, f, far) => {
    g.quad(f, 6, -.5, 7.35, 4.4, .03, WHITE, 'SIDING').quad(f, 6, 3.9, 7.35, .5, .1, PLUM); parapet(g, f, 6, 13.35, 8.4, 9.55, '#8f4c3c');
    if (far) { for (const u of [7, 9.05, 11.1, 12.75]) g.quad(f, u - .37, 4.7, .75, 2.2, .05, '#c9d2d6'); return; }
    for (const u of [7, 9.05, 11.1, 12.75]) { arched(g, f, u, .78, 4.7, 2.3); hood(g, f, u, .95, 6.85, .22, .22, .06, '#7b3f33'); }
    g.box(f, 11.75, 4.4, .26, 4.1, .07, .07, '#8f4c3c', 'BRICK'); frieze(g, f, 6.3, 11.6, 7.6, '#8f4c3c', '#6d382d'); frieze(g, f, 12.1, 13.1, 7.6, '#8f4c3c', '#6d382d');
    g.box(f, 6, 4.28, 7.35, .1, .2, .2, PLUM, 'PLAIN', { bottom: true }); for (let i = 0; i < 34; i++) g.quad(f, 6.1 + i * .214, 4.02, .09, .24, .115, '#d8d2cc');
    sash(g, f, 6.42, .4, 1.2, 1.72, { d: .05 }); sash(g, f, 10.42, .4, 1.2, 1.75, { d: .05 });
    g.quad(f, 8, -.3, 2, 4.15, .045, '#dddcd6', 'SIDING').box(f, 7.94, -.3, .14, 4.2, .08, .05, WHITE).box(f, 9.96, -.3, .14, 4.2, .08, .05, WHITE);
    g.quad(f, 8.5, -.2, 1.3, 2.15, .06, '#c9ccca').quad(f, 8.64, -.05, .85, 1.85, .075, GLASS, 'GLASS').quad(f, 9.62, -.2, .16, 2.05, .075, '#3a3531').box(f, 8.85, 2, .5, .36, .3, .26, '#d3d2cb', 'METAL', { bottom: true });
    g.box(f, 12, -.4, .22, 4.3, .1, .07, '#e2e0d9').quad(f, 12.27, -.35, .9, 2.05, .05, '#f6f6f3', 'DOOR').quad(f, 6.98, -.3, .3, .24, .5, '#8a5a40');
  }],
  // The tavern: varnished pine under a slate awning, black posts, three boarded arches.
  tavern: [on(row, 13.4, 19.5, 13.05, 19.75, .2), (g, f, far) => {
    g.quad(f, 13.4, -.7, 6.1, 3.1, .03, '#b9803f', 'WOOD').quad(f, 13.4, 2.7, 6.1, .75, .06, '#24262a'); parapet(g, f, 13.4, 19.5, 8.3, 9.55, '#8a4a3a');
    g.face([f.p(13.4, 2.3, .75), f.p(19.5, 2.3, .75), f.p(19.5, 2.72, .06), f.p(13.4, 2.72, .06)], '#4b525b', 'METAL', [f.n[0], 1, f.n[2]]);
    if (far) { for (const u of [14.45, 16.45, 18.05]) g.quad(f, u - .4, 4.6, .8, 2.3, .05, '#d9cda2'); return; }
    for (const u of [14.45, 16.45, 18.05]) { arched(g, f, u, .84, 4.6, 2.4, { frame: '#d9cda2', boarded: '#b3a67d', sill: '#c9b9a0' }); hood(g, f, u, 1, 6.86, .22, .22, .06, '#753c30'); }
    frieze(g, f, 13.7, 19.3, 7.7, '#8a4a3a', '#6a352b');
    g.quad(f, 13.4, 2.18, 6.1, .12, .75, '#363b42', 'METAL').face([f.p(13.4, 2.18, 0), f.p(19.5, 2.18, 0), f.p(19.5, 2.18, .75), f.p(13.4, 2.18, .75)], '#2c2f34', 'PLAIN', [0, -1, 0]);
    for (const u of [13.4, 19.22]) g.box(f, u, -.6, .26, 4.5, .13, .13, '#1c1d20').box(f, u - .04, 3.35, .34, .55, .24, .24, '#292b2f', 'PLAIN', { bottom: true });
    for (let i = 0; i < 5; i++) g.quad(f, 13.85 + i * 1.08, 2.85, .9, .45, .075, '#33363b');
    for (const [u, w, y, h] of [[13.75, .85, .92, .68], [16.45, 1.15, 1.02, .62], [18.05, .9, .97, .62]]) g.quad(f, u, y, w, h, .05, '#17181a').quad(f, u + .07, y + .07, w - .14, h - .14, .065, GLASS, 'GLASS');
    words(g, f, 13.88, 1.02, .6, .48, .075, 'BUD LIGHT', [['BUD', .3, .42, .7, '#ef4d43'], ['LIGHT', .74, .42, .85, '#5aa7ea']]);
    g.quad(f, 15.1, -.6, 1.2, 2.32, .055, '#120f0e').face([f.p(15.1, -.55, .06), f.p(15.24, -.55, .75), f.p(15.24, 1.68, .75), f.p(15.1, 1.68, .06)], '#7a2028', 'DOOR', f.t).face([f.p(15.24, -.55, .75), f.p(15.1, -.55, .06), f.p(15.1, 1.68, .06), f.p(15.24, 1.68, .75)], '#6a1c23', 'DOOR', [-f.t[0], 0, -f.t[2]]);
    g.quad(f, 13.66, -.7, 1.4, .35, .06, '#1f1d1c').quad(f, 16.35, -.7, 2.85, .35, .06, '#1f1d1c');
    g.face(Array.from({ length: 12 }, (_, i) => f.p(15.8 + .36 * Math.cos(i * Math.PI / 6), 2.02 + .24 * Math.sin(i * Math.PI / 6), .78)), '#17181a', 'PLAIN', f.n);
    words(g, f, 15.52, 1.86, .56, .32, .795, 'Lite', [['Lite', .5, .8, .9, '#efe9d6', 'italic 700', 'Georgia, serif']]);
    // The lit box hangs out over the walk and reads from both ends of the street.
    g.box(f, 17.32, 3.08, .24, 1.45, 1.25, 1.05, '#e9e6d8', 'PLAIN', { bottom: true, back: true }).quad(f, 17.4, 4.6, .06, .05, 1.3, '#2b2d30');
    for (const [u, a, b] of [[17.3, .24, 1.21], [17.58, 1.21, .24]]) words(g, across(f, u, a, b), .04, 3.15 + .2, .9, 1.3, 0, 'BUD LIGHT', [['BUD', .33, .32, .66, '#f1f0ea', '900'], ['LIGHT', .64, .32, .78, '#f1f0ea', '900']], '#191a1d');
  }],
  // Exercise shop: plum bracketed cornice and hoods, red board, deep brick entry at the west end.
  weights: [on(row, 19.5, 26, 19.78, 26.92, -.28), (g, f, far) => {
    g.box(f, 19.5, 8.25, 6.5, 1.45, .1, .4, PLUM).quad(f, 20.1, -.1, 1.7, 3.05, .03, '#4f2c25', 'BRICK').box(f, 22.2, 2.55, 3, .98, .1, .1, '#c5373c');
    if (far) { for (const u of [20.95, 23, 25.05]) g.quad(f, u - .37, 5.1, .75, 2.3, .05, WHITE); g.quad(f, 22.6, 1.2, 2.2, 1.2, .05, DARK); return; }
    cornice(g, f, 19.5, 26, 8.25, 9.85);
    for (const u of [20.95, 23, 25.05]) {
      arched(g, f, u, .8, 5.1, 2.45); hood(g, f, u, .94, 7.3, .26, .26, .1, PLUM, 'PLAIN'); g.box(f, u - .72, 7.55, 1.44, .28, .24, .24, PLUM, 'PLAIN', { bottom: true });
      for (const s of [-.62, .5]) g.box(f, u + s, 7.15, .12, .42, .16, .16, PLUM, 'PLAIN', { bottom: true });
    }
    g.box(f, 19.5, 3.93, 6.5, .12, .05, .05, '#b98672', 'BRICK', { bottom: true }).quad(f, 19.8, 7.95, 6, .3, .02, '#7c4035', 'BRICK');
    g.quad(f, 20.5, -.05, .95, 2.15, .045, '#2d2220', 'DOOR').quad(f, 20.62, .95, .7, 1, .06, GLASS, 'GLASS').box(f, 20.0, 2.95, 1.9, .16, .05, .05, '#8e4b3b', 'BRICK', { bottom: true });
    words(g, f, 22.24, 2.58, 2.92, .92, .115, 'EXERCISE EQUIPMENT', [['EXERCISE', .2, .3, .74, '#2a1417', '900'], ['EQUIPMENT', .47, .3, .86, '#2a1417', '900'], ['WEIGHT MACHINES - TREADMILLS', .73, .15, .96, '#f3e9e4'], ['AND MUCH MORE', .9, .13, .46, '#f3e9e4']]);
    sash(g, f, 22.6, 1.2, 2.2, 1.18, { rail: 0, posts: [.5] }); g.box(f, 22.5, 1.06, 2.4, .13, .1, .1, '#b98672', 'BRICK', { bottom: true });
  }],
  // Furniture outlet at the corner: white iron pilasters, thin posts, blue board, boxed oriel.
  outlet: [on(row, 26, 33.4, 26.92, 34, 0), (g, f, far) => {
    g.box(f, 29.62, 4.4, 2.95, 3.62, .85, .85, '#eeefee', 'PLAIN', { bottom: true }).box(f, 29.5, 8.02, 3.2, .14, .98, .98, WHITE, 'PLAIN', { bottom: true }).quad(f, 27.9, 2.4, 4.7, 1.2, .08, '#7d97b6');
    parapet(g, f, 26, 33.4, 8.6, 9.15, '#8c4b3a');
    if (far) { g.quad(f, 26.2, 0, .85, 4.05, .05, WHITE); for (const u of [27.9, 29.8, 31.6]) g.quad(f, u, .5, 1, 1.65, .05, DARK); for (const u of [26.85, 28.7]) g.quad(f, u - .4, 4.9, .8, 2.2, .05, '#4a4543'); return; }
    for (const u of [26.85, 28.7]) { arched(g, f, u, .82, 4.9, 2.3, { frame: '#5a4a45' }); hood(g, f, u, .98, 7.02, .24, .24, .06, '#753c30'); }
    frieze(g, f, 26.2, 33.2, 7.75, '#8c4b3a', '#6d382d'); g.quad(f, 31.08, 4.45, .05, 3.5, .865, '#cfd0ce');
    for (const u of [25.98, 27.22, 33.08]) pilaster(g, f, u, .3, -.1, 4.1, '#e6e5df');
    g.quad(f, 26.3, 2.35, .9, 1.7, .05, WHITE, 'SIDING').quad(f, 26.28, -.05, .94, 2.3, .045, '#cfcdc6').quad(f, 26.38, -.05, .74, 2.12, .06, '#2a2c2f', 'DOOR').quad(f, 26.48, .7, .54, 1.2, .07, GLASS, 'GLASS');
    for (const u of [29.27, 31.15]) g.box(f, u, 0, .11, 2.35, .12, .1, WHITE).box(f, u - .05, 0, .21, .3, .16, .16, WHITE).box(f, u, 3.62, .11, .45, .12, .1, WHITE);
    g.box(f, 27.55, 4.02, 5.5, .1, .05, .05, '#b98672', 'BRICK', { bottom: true });
    for (const u of [27.9, 31.62]) { sash(g, f, u, 1.05, 1.05, 1.15, { frame: '#3b3734', rail: 0 }); g.box(f, u - .08, .92, 1.2, .13, .09, .09, '#b98672', 'BRICK', { bottom: true }); }
    g.quad(f, 29.78, 0, .85, 2.1, .05, '#d9d7ce').quad(f, 29.88, .08, .65, 1.92, .065, GLASS, 'GLASS');
    words(g, f, 27.95, 2.43, 4.6, 1.14, .095, 'FURNITURE OUTLET', [['MIDWEST SUPPLIERS', .15, .16, .58, '#a9bccf', '700', 'Georgia, serif'], ['FURNITURE OUTLET', .41, .3, .93, '#eef1f2'], ['GARAGE SALE', .72, .3, .36, '#d9a728', '900']]);
  }],
  // The brick hall across the street (4554): capped corner piers and merlons on the parapet, iron tie plates down its east wall.
  hall: [hallFront, (g, f, far) => {
    for (const [u, w, y] of [[-.02, .55, 10.1], [2.85, .5, 9.85], [5.5, .5, 9.85], [f.L - .53, .55, 10.1]]) g.box(f, u, 9.4, w, y - 9.4, .12, .5, '#94533f', 'BRICK', { back: true }).box(f, u - .05, y, w + .1, .12, .18, .6, '#b0a294', 'PLAIN', { back: true });
    if (far) return;
    for (const [z, y] of [[1663.3, 7.7], [1657.8, 7.7], [1653.6, 7.7], [1663, 3.8], [1657.8, 3.8], [1653.6, 3.8]]) {
      const u = 1671.3 - z; g.face([hallSide.p(u - .2, y, .05), hallSide.p(u, y - .27, .05), hallSide.p(u + .2, y, .05), hallSide.p(u, y + .27, .05)], '#3a2826', 'PLAIN', hallSide.n);
    }
  }],
  // Elm Street: tan ribbed false front over red brick, slatted shutters, a thin canopy on rods, the hanging cola sign.
  ribbed: [on(elm, -.5, 6.15, 0, 6.42), (g, f, far) => {
    g.quad(f, -.5, 4.75, 6.65, 5.4, .08, '#d9ba92', 'METAL').quad(f, -.5, -.2, 6.65, 4.95, .04, '#a34c3b', 'BRICK').box(f, -.45, 2.52, 6.55, .16, 1.1, 1.1, '#dcd9cf', 'METAL', { bottom: true });
    if (far) { for (const u of [.35, 2.3, 4.35]) g.quad(f, u, 3.2, 1, 1.5, .055, '#8e2f2c'); g.quad(f, .85, .2, 1.45, 2.2, .055, DARK).quad(f, 2.35, .1, 1.45, 2.35, .055, '#d3b68f').quad(f, 3.8, 0, 1.05, 2.35, .055, DARK); return; }
    for (const u of [.35, 2.3, 4.35]) {
      g.quad(f, u, 3.2, 1, 1.5, .055, '#93302d'); for (let i = 1; i < 8; i++) g.quad(f, u + .03, 3.2 + i * .185, .94, .035, .065, '#6b201f');
      g.box(f, u - .06, 3.05, 1.12, .13, .1, .08, '#8a3f31', 'BRICK', { bottom: true });
    }
    g.box(f, 2.85, 3.2, .62, .5, .34, .3, '#cfcdc4', 'METAL', { bottom: true }).quad(f, 2.33, 3.72, .95, .05, .07, '#2b2523');
    for (const u of [.05, 1.6, 3.7, 5.8]) g.face([f.p(u, 2.68, 1.05), f.p(u + .035, 2.68, 1.05), f.p(u + .035, 4.1, .08), f.p(u, 4.1, .08)], '#6e6a64', 'METAL', [f.n[0], 1, f.n[2]]);
    g.quad(f, .8, .17, 1.52, 2.27, .055, '#d8d2c2').quad(f, .88, .25, 1.36, 2.1, .07, GLASS, 'GLASS').quad(f, 2.34, .1, 1.46, 2.34, .055, '#d3b68f', 'METAL');
    g.quad(f, 3.8, 0, 1.05, 2.4, .055, '#b9bcba').quad(f, 3.9, 2.08, .85, .26, .07, GLASS, 'GLASS').quad(f, 3.94, .12, .77, 1.8, .07, GLASS, 'GLASS').quad(f, 3.94, 1, .77, .06, .085, '#b9bcba').box(f, 5.2, 1.02, .4, .2, .16, .1, '#26272a', 'METAL', { bottom: true });
    g.box(f, 4.32, 5.35, .24, 1.8, 1.25, 1.05, '#ecebe5', 'PLAIN', { bottom: true, back: true }).box(f, 4.4, 7.2, .07, .07, 1.35, 1.3, '#4b4a48', 'METAL');
    for (const [u, a, b] of [[4.3, .24, 1.21], [4.58, 1.21, .24]]) { const s = across(f, u, a, b); g.quad(s, .05, 5.4, .87, 1.12, .004, '#c2232b'); words(g, s, .1, 5.55, .77, .8, .012, 'Coca-Cola', [['Coca-', .32, .4, .9, '#f6efe9', 'italic 700', '"Snell Roundhand", "Brush Script MT", cursive'], ['Cola', .72, .4, .8, '#f6efe9', 'italic 700', '"Snell Roundhand", "Brush Script MT", cursive']]); }
  }],
};
/** `fit.streetDetails` of one front: the near drawing and a plain far one. */
export function shopWall(key) {
  const [f, draw] = FRONTS[key], near = group({ near: true }), far = group({ far: true });
  draw(near, f, false); draw(far, f, true);
  return [near.data(), far.data()];
}
