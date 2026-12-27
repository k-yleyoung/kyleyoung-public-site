// Jackson Street between Locust and Elm, measured from the two head-on pictures of June 2026 (5226 south side, 5227
// north side) and the corner views 4558 and 4559. Same site kit as landmark-business-fronts.js, which lists the ids.
import { frame, group, windowOn, wallPoly, glass } from './corridor-photo-fronts.js';

const UP = [0, 1, 0];
const arc = (n, a, b, fn) => Array.from({ length: n + 1 }, (_, i) => fn(a + (b - a) * i / n));
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** Walls and flat roof of a plan, with the parapet standing a little above the roof. */
const block = (plan, y0, y1, wall, roof = '#b9b6af') => { const g = group(); g.walls(plan, y0, y1 + .25, wall, 'BRICK').slab(plan, y1, roof, 'MEMBRANE'); return g; };
/** Letters set round a circle, reading clockwise over the top or anticlockwise along the foot. */
function ringText(g, text, r, mid, step, under = false) {
  [...text].forEach((ch, i) => { const a = mid + (under ? -1 : 1) * (i - (text.length - 1) / 2) * step; g.save(); g.rotate(a); g.fillText(ch, 0, under ? r : -r); g.restore(); });
}
/** A stepped brick parapet: runs of [u0, u1, top], with a coping on each and a back so it is solid from the roof. */
function parapet(shell, near, f, runs, from, brick, cope) {
  for (const [u, v, top] of runs) {
    wallPoly(shell, f, [[u, from], [v, from], [v, top], [u, top]], brick, 'BRICK', .02);
    shell.face([f.p(v, from, -.3), f.p(u, from, -.3), f.p(u, top, -.3), f.p(v, top, -.3)], brick, 'BRICK', f.n.map(x => -x))
      .face([f.p(u, top, .06), f.p(v, top, .06), f.p(v, top, -.34), f.p(u, top, -.34)], cope, 'STONE', UP);
    near.box(f, u, top - .1, v - u, .12, .07, .4, cope, 'STONE', { bottom: true });
  }
}

// 485216769 and 1009731876: one red-brown brick shopfront across two outlines, with the Axiom roundel, a ribbed blue
// steel band in a black frame, and wide black-framed show windows either side of a recessed pair of doors.
const AXIOM = { a: [315.2, 1756.72], b: [302.03, 1756.72] };
export function axiomFront() {
  const f = frame(AXIOM.a, AXIOM.b), L = f.L, brick = '#7a4035', frameColour = '#1f2024', near = group({ near: true }), far = group({ far: true }), shell = block(rect(302.03, 1757, 308.33, 1790.2), -.6, 4.9, brick);
  parapet(shell, near, f, [[0, 5, 6.65], [5, 8.5, 6.95], [8.5, L, 6.65]], 3.9, brick, '#a8a097');
  shell.quad(f, 0, -.6, .45, 4.5, .02, brick, 'BRICK').quad(f, L - .45, -.6, .45, 4.5, .02, brick, 'BRICK').quad(f, .45, 2.9, L - .9, 1, .02, frameColour);
  far.quad(f, .45, -.6, L - .9, 3.5, .02, '#383a3f').quad(f, .7, 3, L - 1.4, .78, .05, '#34508c', 'METAL');
  for (const [u, top] of [[0, 6.7], [L - .5, 6.7]]) near.box(f, u, 5.9, .5, .85, .12, .1, '#b3aca1', 'STONE'); near.box(f, 6.55, 6.95, .4, .2, .02, .3, '#a8a097', 'STONE');
  near.box(f, .55, 2.85, L - 1.1, 1.05, .16, .16, frameColour, 'PLAIN', { bottom: true }).quad(f, .7, 3, L - 1.4, .78, .175, '#34508c', 'METAL');
  for (let u = 1.15; u < L - .8; u += .42) near.quad(f, u, 3, .035, .78, .185, '#2a4070');
  near.quad(f, .1, 4.02, L - .2, .05, .04, '#94685c').quad(f, .1, 4.22, L - .2, .05, .04, '#94685c');
  for (const [u, w, bays] of [[.45, 4.75, 3], [8.45, L - 8.9, 3]]) {
    near.box(f, u, -.6, w, 1.45, .03, .3, brick, 'BRICK').quad(f, u, .85, w, 2.05, -.02, frameColour);
    for (let i = 0; i < bays; i++) near.quad(f, u + .06 + i * w / bays, .92, w / bays - .12, 1.92, 0, glass(.16), 'GLASS');
  }
  // The doors stand just in front of the building's own wall, 0.28 m behind the shop front.
  near.quad(f, 5.2, -.6, 3.25, 3.5, -.26, '#26262a').quad(f, 5.2, -.02, 3.25, .02, 0, '#8d8a83');
  near.face([f.p(5.2, .02, 0), f.p(8.45, .02, 0), f.p(8.45, .02, -.26), f.p(5.2, .02, -.26)], '#8f8b83', 'CONCRETE', UP).face([f.p(5.2, 2.88, 0), f.p(8.45, 2.88, 0), f.p(8.45, 2.88, -.26), f.p(5.2, 2.88, -.26)], '#2f3034', 'PLAIN', [0, -1, 0]);
  for (const u of [5.85, 6.95]) near.quad(f, u, .05, .95, 2.15, -.22, frameColour, 'DOOR').quad(f, u + .1, .25, .75, 1.8, -.2, glass(.2), 'GLASS').quad(f, u + .1, 2.3, .75, .45, -.2, glass(.24), 'GLASS');
  for (const [u, s] of [[5.2, 1], [8.45, -1]]) near.face([f.p(u, -.02, 0), f.p(u, -.02, -.26), f.p(u, 2.9, -.26), f.p(u, 2.9, 0)], frameColour, 'PLAIN', f.t.map(x => x * s));
  near.label(f, 6.2, 4.62, 1.46, 1.46, .06, 'AXIOM BRAZILIAN JIU-JITSU', '#f1f2f3', { drawLettering(g, w, h) {
    g.save(); g.translate(w / 2, h / 2); g.scale(w / 200, h / 200); const disc = (r, c, a = 0, b = 2 * Math.PI) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, a, b); g.fill(); };
    disc(98, '#1f2c4b'); disc(98, '#b8354a', -2.55, -.59); disc(62, '#eef0f2'); disc(50, '#1f2c4b'); disc(40, '#eef0f2');
    g.strokeStyle = '#1f2c4b'; g.lineWidth = 7; for (const r of [28, 15]) { g.beginPath(); g.arc(0, 0, r, 0, 2 * Math.PI); g.stroke(); }
    for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2 + Math.PI / 4); g.fillRect(-3, 8, 6, 44); g.restore(); }
    g.fillStyle = '#f1f2f3'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 27px Arial'; ringText(g, 'AXIOM', 79, 0, .32); g.font = '700 20px Arial'; ringText(g, 'BRAZILIAN JIU-JITSU', 79, 0, .205, true); g.restore();
  } });
  return { floorAt: [308, 1755.2], step: .12, groups: [shell, far, near].map(g => g.data()) };
}
/** The eastern half stands behind the shared front. */
export const axiomEast = () => ({ floorAt: [308, 1755.2], step: .12, groups: [block([[308.33, 1757], [315.2, 1757], [315.2, 1790.2], [308.4, 1790.2]], -.6, 5.3, '#7a4035').data()] });

// 737084055: two-storey red brick with a great arched window of blue and red glass over a plain ground floor.
const ARCH = { a: [302.03, 1756.7], b: [295.46, 1756.68] };
export function archedBrick() {
  const f = frame(ARCH.a, ARCH.b), L = f.L, brick = '#8a4a39', stone = '#c4bcad', dark = '#34353a', shell = block([[295.46, 1756.68], [302.03, 1756.7], [302.06, 1790.23], [295.51, 1790.27]], -.8, 8.4, brick), near = group({ near: true }), far = group({ far: true });
  const cu = 3.25, r = 1.62, y0 = 4.85, ys = 6.55, half = (R, d, c, m) => [arc(12, 0, Math.PI, t => f.p(cu + R * Math.cos(t), ys + R * Math.sin(t), d)), c, m];
  shell.quad(f, 0, 0, L, 4.6, .015, '#97543f', 'BRICK').box(f, -.05, 8.55, L + .1, .16, .08, .3, '#5b4a42', 'STONE');
  far.quad(f, cu - r, y0, 2 * r, ys - y0, .03, '#27345f').face(...half(r, .03, '#27345f', 'PLAIN'), f.n); far.quad(f, 2.85, 0, .95, 2.1, .03, '#9b5527');
  near.face(...half(r + .36, .03, '#6d392d', 'BRICK'), f.n).face(...half(r, .05, dark, 'PLAIN'), f.n).quad(f, cu - r, y0, 2 * r, ys - y0, .05, dark);
  // Red fan light, blue shoulders, and the three tall panes below.
  near.face([f.p(cu - .5, ys + .2, .065), f.p(cu + .5, ys + .2, .065), f.p(cu + .5, ys + 1.42, .065), f.p(cu, ys + 1.53, .065), f.p(cu - .5, ys + 1.42, .065)], '#93392a', 'PLAIN', f.n);
  for (const s of [-1, 1]) {
    near.face([f.p(cu + s * .62, ys + .06, .065), f.p(cu + s * 1.5, ys + .06, .065), f.p(cu + s * 1.33, ys + .72, .065), f.p(cu + s * .95, ys + 1.18, .065), f.p(cu + s * .62, ys + 1.38, .065)], '#22389a', 'PLAIN', f.n);
    near.quad(f, cu + (s < 0 ? -1.52 : .62), y0 + .1, .9, 1.55, .065, [.02, .04, .2], 'GLASS');
    for (const y of [y0, ys - .1]) near.box(f, cu + (s < 0 ? -r - .3 : r), y, .3, .42, .1, .1, stone, 'STONE');
  }
  near.quad(f, cu - .5, y0 + .1, 1, ys + .08 - y0, .065, [.02, .04, .16], 'GLASS').box(f, .3, 4.66, L - .6, .14, .14, .14, '#8d877e', 'STONE');
  for (const u of [.9, 4.75]) { near.quad(f, u - .07, .73, 1.2, 1.44, .03, dark).quad(f, u, .8, 1.06, 1.3, .045, '#cfcdc4'); for (let i = 1; i < 7; i++) near.quad(f, u + i * .152, .8, .02, 1.3, .055, '#7f8280'); near.quad(f, u, 1.42, 1.06, .02, .055, '#7f8280'); }
  near.quad(f, 2.75, -.05, 1.15, 2.25, .03, dark).quad(f, 2.87, 0, .92, 2.1, .05, '#a2592a', 'DOOR'); near.box(f, 2.2, -.8, 2.3, .82, .75, .75, '#a19c92', 'CONCRETE');
  for (const u of [2.1, 4.1]) near.box(f, u, -.2, .5, .72, .95, .5, '#a4957f', 'STONE', { back: true }).box(f, u + .06, .52, .38, .34, .9, .38, '#50703f', 'PLAIN', { back: true });
  return { floorAt: [298.7, 1755.2], step: .12, groups: [shell, far, near].map(g => g.data()) };
}

// 6309284: P.C.'s Elkhorn Steakhouse. Stepped red brick parapet with the lodge board, cream plaster below, a red
// plinth, the domed red awning over a red door, two sashes and an arched window.
const ELK = { a: [294.99, 1725.67], b: [304.88, 1725.69] };
export function elkhorn() {
  const f = frame(ELK.a, ELK.b), L = f.L, brick = '#813d36', cream = '#e9dfc6', white = '#f1ece0', plinth = '#b4543f', red = '#a02c3b', near = group({ near: true }), far = group({ far: true }), shell = block([[294.99, 1725.67], [304.88, 1725.69], [304.93, 1702.71], [295.04, 1702.7]], -1, 5.1, brick);
  parapet(shell, near, f, [[0, 1.1, 6.1], [1.1, 8.65, 6.65], [8.65, L, 6.2]], 4.3, brick, '#6a4a42');
  shell.quad(f, 0, .85, L, 3.45, .03, cream, 'STUCCO').quad(f, 0, -1, L, 1.85, .035, plinth, 'BRICK');
  far.quad(f, 1.7, 4.85, 6.2, .8, .05, '#a8543a').quad(f, 1.6, 0, 1.9, 3.2, .06, red).quad(f, 6.65, 1.45, 1.95, 2.1, .06, '#4a5560');
  near.box(f, 0, 4.2, L, .2, .1, .1, white, 'PLAIN', { bottom: true }).box(f, 0, .78, L, .12, .08, .08, white, 'PLAIN'); for (const u of [0, L - .4]) near.quad(f, u, -.9, .12, 5.1, .05, white);
  near.box(f, 1.1, 4.5, 7.5, 1.4, .06, .06, '#9a9a72', 'BRICK').quad(f, 1.3, 4.68, 7.1, 1.04, .07, '#40594a', 'BRICK').box(f, 1.7, 4.82, 6.2, .8, .14, .07, '#ad5539', 'WOOD', { bottom: true });
  for (const y of [5.02, 5.22, 5.42]) near.quad(f, 1.72, y, 6.16, .02, .145, '#8a3f2a');
  near.label(f, 1.75, 4.84, 6.1, .76, .15, 'pines', '#2f6b60', { drawLettering(g, w, h) {
    g.fillStyle = '#2f6b60'; for (const [u, s] of [[1.0, .5], [1.25, .8], [1.55, .7], [1.85, .9], [4.0, .85], [4.35, .65], [4.65, .85], [4.92, .5]]) { const x = u / 6.1 * w, t = s * h * .8, b = h * .9; for (let k = 0; k < 3; k++) { const y = b - t * (.12 + k * .27), q = t * (.36 - k * .09); g.beginPath(); g.moveTo(x - q, y); g.lineTo(x + q, y); g.lineTo(x, y - t * .4); g.fill(); } g.fillRect(x - 1, b - t * .14, 2, t * .14); }
  } });
  near.label(f, 3.72, 4.62, 1.82, 1.18, .19, "P.C.'s Elkhorn Steakhouse, LLC", '#f5f1ea', { drawLettering(g, w, h) {
    g.save(); g.translate(w / 2, h / 2); g.scale(w / 220, h / 143); const oval = (a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, a, b, 0, 0, 2 * Math.PI); g.fill(); };
    oval(109, 70, '#f3ecdf'); oval(106, 67, '#8f2632'); oval(68, 38, '#f5f1ea'); g.fillStyle = '#17181a';
    g.beginPath(); g.ellipse(6, 4, 27, 12, 0, 0, 2 * Math.PI); g.fill(); g.beginPath(); g.ellipse(-24, -7, 12, 6, -.5, 0, 2 * Math.PI); g.fill(); g.beginPath(); g.moveTo(-26, -8); g.lineTo(-14, -9); g.lineTo(-8, 10); g.lineTo(-18, 8); g.fill();
    for (const x of [-14, -8, 22, 28]) g.fillRect(x, 8, 4, 22); g.strokeStyle = '#17181a'; g.lineWidth = 3; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(-24, -12); g.quadraticCurveTo(-24 + d * 6, -26, -24 + d * 20, -30); g.moveTo(-24 + d * 6, -22); g.lineTo(-24 + d * 6, -33); g.moveTo(-24 + d * 13, -27); g.lineTo(-24 + d * 14, -35); g.stroke(); }
    g.fillStyle = '#f5f1ea'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 21px Georgia'; g.fillText("P.C.'s Elkhorn", 0, -50); g.font = 'bold 18px Georgia'; g.fillText('Steakhouse, LLC', 0, 50); g.restore();
  } });
  // Sashes behind white surrounds, the arched window over three lights.
  for (const u of [.8, 3.7]) { near.box(f, u - .12, 1.33, 1.08, 1.98, .09, .06, white); windowOn(near, f, u, 1.45, .84, 1.74, white, .3); }
  const cu = 7.62, r = .97; near.face([f.p(cu + r + .14, 1.3, .06), ...arc(12, 0, Math.PI, t => f.p(cu + (r + .14) * Math.cos(t), 2.8 + (r + .14) * Math.sin(t), .06)), f.p(cu - r - .14, 1.3, .06)], white, 'PLAIN', f.n);
  near.face(arc(12, 0, Math.PI, t => f.p(cu + (r - .03) * Math.cos(t), 2.84 + (r - .03) * Math.sin(t), .075)), glass(.12), 'GLASS', f.n); for (let i = 0; i < 3; i++) near.quad(f, cu - r + .04 + i * .64, 1.47, .58, 1.25, .075, glass(.14), 'GLASS'); near.box(f, cu - r - .25, 1.2, 2 * r + .5, .12, .14, .12, white, 'STONE');
  // Door and the ribbed dome awning.
  near.quad(f, 2.12, 0, 1.05, 2.15, .05, white).quad(f, 2.2, 0, .89, 2.06, .065, '#8d2f40', 'DOOR').quad(f, 2.36, .95, .57, .9, .08, '#9fa598', 'GLASS').quad(f, 3.35, 1.5, .18, .32, .06, '#4a4d50');
  const du = 2.62, R = 1.02, D = .95, base = 2.12, lat = [0, .42, .8, 1.16, Math.PI / 2], lon = 9, P = (a, t) => f.p(du - R * Math.cos(t) * Math.cos(a), base + .22 + 1.05 * Math.sin(a), .05 + D * Math.sin(t) * Math.cos(a));
  for (let j = 0; j < lon; j++) {
    const s = j * Math.PI / lon, e = (j + 1) * Math.PI / lon, m = (s + e) / 2, n = k => [f.t[0] * -Math.cos(m) + f.n[0] * Math.sin(m), k, f.t[2] * -Math.cos(m) + f.n[2] * Math.sin(m)], c = j % 2 ? '#a3303f' : '#982a39';
    for (let i = 0; i < 4; i++) near.face(i < 3 ? [P(lat[i], s), P(lat[i], e), P(lat[i + 1], e), P(lat[i + 1], s)] : [P(lat[i], s), P(lat[i], e), P(lat[4], s)], c, 'PLAIN', n(.4 + i * .8));
    const drop = q => [q[0], q[1] - .22, q[2]]; near.face([drop(P(0, s)), drop(P(0, e)), P(0, e), P(0, s)], c, 'PLAIN', n(0));
  }
  return { floorAt: [297.6, 1727.2], step: .06, groups: [shell, far, near].map(g => g.data()) };
}
