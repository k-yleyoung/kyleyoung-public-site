// Larger sites drawn whole from their newest street photo (numbers at every builder): the care home on Birch Drive, Calvary Baptist, the
// Third Street flats with their playground, the elevator tower, the lumber yard, the truck dealer, the paint shop and the red block.
// Same kit and conventions as photo-halls.js: metres above the floor, u from the viewer's left.
import { frame, grid, group, rectShop, windowOn, doorOn, fpost, site, glass, wallPoly, shrub, disk } from './corridor-photo-fronts.js';
import { hall, pipe, plate, letters, leanTo } from './photo-halls.js';

const UP = [0, 1, 0], xz = ([x, , z]) => [x, z], at = (f, u, d) => xz(f.p(u, 0, d));
/** Hip roof over a plan rectangle, ridge along its longer side. */
export function hipRoof(grp, g, [a0, b0, a1, b1], eave, top, ov, c, mat = 'METALROOF') {
  const P = (a, b, y) => { const [x, z] = g(a, b); return [x, y, z]; }, long = a1 - a0 > b1 - b0, r = (long ? b1 - b0 : a1 - a0) / 2 + ov; a0 -= ov; b0 -= ov; a1 += ov; b1 += ov;
  const [m, n] = long ? [P(a0 + r, b0 + r, top), P(a1 - r, b0 + r, top)] : [P(a0 + r, b0 + r, top), P(a0 + r, b1 - r, top)], [A, B, C, D] = [P(a0, b0, eave), P(a1, b0, eave), P(a1, b1, eave), P(a0, b1, eave)];
  for (const f of long ? [[A, B, n, m], [C, D, m, n], [D, A, m], [B, C, n]] : [[D, A, m, n], [B, C, n, m], [A, B, m], [C, D, n]]) grp.face(f, c, mat, UP);
}
/** A square bar between two points in space. */
export function strut(grp, p, q, w, c, mat = 'METAL') {
  const d = q.map((v, i) => v - p[i]), l = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1, s = h < .01 ? [w / 2, 0, 0] : [-d[2] / h * w / 2, 0, d[0] / h * w / 2], u = [(d[1] * s[2] - d[2] * s[1]) / l, (d[2] * s[0] - d[0] * s[2]) / l, (d[0] * s[1] - d[1] * s[0]) / l];
  const k = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => s.map((v, i) => v * a + u[i] * b)), add = (a, b) => a.map((v, i) => v + b[i]);
  k.forEach((a, i) => { const b = k[(i + 1) % 4]; grp.face([add(p, a), add(q, a), add(q, b), add(p, b)], c, mat, add(a, b)); });
}
const both = (o, f) => { f(o.near); f(o.far); };

/** Care home on Birch Drive (0872, Jun 2026): brick wings under white steel hips, a wide white porte-cochere with gable and cupola. */
export function careHome() {
  const brick = '#a06e60', white = '#eceeed', g = grid([2745.79, 3619.01], .0094), near = group({ near: true }), far = group({ far: true }), shell = group(), n = grid([2742.6, 3574.5], .0094), l = grid([2770.6, 3589.4], .0094);
  for (const [q, r] of [[g, [0, 0, 63.5, 14.7]], [n, [0, 0, 68.4, 14.7]]]) { hipRoof(shell, q, r, 2.5, 4.45, .75, white); for (const grp of [near, far]) grp.walls([q(r[0], r[1]), q(r[2], r[1]), q(r[2], r[3]), q(r[0], r[3])], -.8, 2.55, brick, 'BRICK'); near.walls([q(-.75, -.75), q(r[2] + .75, -.75), q(r[2] + .75, 15.45), q(-.75, 15.45)], 2.33, 2.52, '#f4f5f3'); }
  const link = [l(0, -1), l(14.6, -1), l(14.6, 31), l(0, 31)]; near.walls(link, -.8, 2.55, brick, 'BRICK'); far.walls(link, -.8, 2.55, brick, 'BRICK'); { const P = (a, b, y) => { const [x, z] = l(a, b); return [x, y, z]; }; shell.face([P(-.7, -7, 2.5), P(-.7, 37, 2.5), P(7.3, 37, 4.45), P(7.3, -7, 4.45)], white, 'METALROOF', UP).face([P(15.3, -7, 2.5), P(15.3, 37, 2.5), P(7.3, 37, 4.45), P(7.3, -7, 4.45)], white, 'METALROOF', UP); }
  // White panels with their paired sash, four on either side of the drive, and the same on the wings behind.
  const s = frame(g(0, 14.7), g(63.5, 14.7)), panel = (f, u, w = 2.6) => { near.quad(f, u, .25, w, 1.95, .03, white, 'SIDING'); windowOn(near, f, u + .45, .75, w - .9, 1.25, '#f7f8f6'); near.box(f, u + .8, .3, .9, .4, .12, .12, '#d5d8d5', 'LOUVER').quad(f, u + w / 2 - .03, .8, .06, 1.15, .09, '#f7f8f6'); };
  for (const u of [1.6, 7.2, 12.8, 18.2, 45.9, 49, 54, 58.8]) panel(s, u); for (const u of [44.9, 62.9, .4]) pipe(near, s, u, 2.4, '#f1f2f0'); for (const u of [45, 48.6, 52.7, 57.6]) shrub(near, at(s, u, 1), .65, .95, '#4f7a35');
  for (const f of [frame(n(68.4, 0), n(0, 0)), frame(n(0, 14.7), n(27, 14.7)), frame(n(43.5, 14.7), n(68.4, 14.7))]) for (let u = 2.5; u < f.L - 3; u += 6.2) panel(f, u);
  for (const u of [27.4, 33.7]) { windowOn(near, s, u, .8, 2.1, 1.35, '#f3f4f2'); near.quad(s, u - .5, .75, .42, 1.45, .06, '#f3f4f2').quad(s, u + 2.18, .75, .42, 1.45, .06, '#f3f4f2'); for (const k of [.7, 1.4]) near.quad(s, u + k, .8, .05, 1.35, .075, '#f3f4f2'); near.quad(s, u, 1.45, 2.1, .05, .075, '#f3f4f2'); } windowOn(near, s, 38.3, .8, 1.6, 1.3, '#f3f4f2'); plate(near, s, 30.6, 0, 2.2, 2.25, '#f3f4f2'); near.quad(s, 30.75, .05, .92, 2.1, .06, glass(.2), 'GLASS').quad(s, 31.73, .05, .92, 2.1, .06, glass(.2), 'GLASS');
  // The porte-cochere: posts, deep white fascia, low hip, the wide gable and the cupola behind it.
  const p = frame(g(23.6, 23.9), g(43.4, 23.9)), roof = [23, 13.5, 44, 24.4]; for (const u of [.6, 9.3, 12.6, 15.6, 18.8]) both({ near, far }, k => fpost(k, p, u, -.5, .42, -.3, 2.75, white)); for (const [u, d] of [[3.5, -5], [6.4, -5], [18.9, -4.6]]) fpost(near, p, u, d, .42, -.3, 2.75, white);
  const rim = [g(roof[0], roof[1]), g(roof[2], roof[1]), g(roof[2], roof[3]), g(roof[0], roof[3])]; shell.walls(rim, 2.7, 3.15, white); near.slab(rim, 2.72, '#dfe1df', 'PLAIN', [0, -1, 0]); hipRoof(shell, g, roof, 3.15, 4.5, .1, white);
  shell.face([p.p(4.2, 3.2, .4), p.p(14.6, 3.2, .4), p.p(9.4, 4.95, .4)], '#e3e6e5', 'SIDING', p.n); for (const [u, k] of [[4, 1], [14.8, -1]]) shell.face([p.p(u, 3.12, .75), p.p(9.4, 5.02, .75), p.p(9.4, 5.02, -6), p.p(u + 3 * k, 3.6, -6)], white, 'METALROOF', UP);
  const [cx, cz] = at(p, 13.6, -6.5); shell.post(cx, cz, 1.25, 4, 5.4, white, 'LOUVER'); hipRoof(shell, (a, b) => [cx + a, cz + b], [-.65, -.65, .65, .65], 5.4, 6.05, .15, white);
  const [fx, fz] = at(p, 18.4, 1.6), cloth = frame([fx, fz], [fx + 1.1, fz + .5]); near.post(fx, fz, .1, -.3, 8.5, '#d4d6d6', 'METAL'); for (let i = 0; i < 5; i++) near.quad(cloth, 0, 7.2 + i * .22, cloth.L, .22, 0, i % 2 ? '#efefe9' : '#b8323a'); near.quad(cloth, 0, 7.75, .5, .55, .01, '#2b3a67');
  return { floorAt: at(s, 34, .5), step: .05, groups: [shell, far, near].map(k => k.data()) };
}

/** The elevator's square tower on Industrial Road (5396, Jun 2026): white bolted panels over a grey band, a drive-through and the scale house on red legs. */
export function elevatorTower() {
  const near = group({ near: true }), far = group({ far: true }), shell = group(), white = '#d8d9d4', band = '#8a97a1', rust = '#9a7a62', [x0, z0, x1, z1] = [1058.5, 3644.65, 1066.8, 3653.9], ring = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  shell.walls(ring, 7.2, 13.2, white, 'PLAIN').slab(ring, 13.2, '#b9beba', 'METALROOF').walls(ring, 4.6, 7.2, band, 'METAL'); shell.slab(ring, 4.62, '#4c5255', 'METAL', [0, -1, 0]); shell.prism([[x0, z0], [x1, z0], [x1, 3649.9], [x0, 3649.9]], -.8, 4.62, band, 'METAL', { top: false }); shell.prism([[x0, 3653.55], [x1, 3653.55], [x1, z1], [x0, z1]], -.8, 4.62, band, 'METAL', { top: false });
  const w = frame([x0, z0], [x0, z1]), s = frame([x0, z1], [x1, z1]), n = frame([x1, z0], [x0, z0]), e = frame([x1, z1], [x1, z0]);
  for (const f of [w, s, n, e]) { for (let y = 8.1; y < 13; y += 1.02) near.quad(f, 0, y, f.L, .06, .03, '#a9aba4'); for (const [u, y, h] of [[1.7, 9.6, 3], [4.4, 8.2, 2.4], [6.6, 10.8, 1.9]]) near.quad(f, u, y, .1, h, .025, rust); near.box(f, 0, 7.08, f.L, .16, .06, .06, '#c6c9c5', 'METAL'); }
  for (const f of [w, e]) { near.box(f, f === w ? 5.1 : .1, 4.05, 4.1, .6, .5, .5, '#c3cad0', 'METAL', { bottom: true }); for (const u of f === w ? [5.15, 8.85] : [.15, 3.85]) near.box(f, u, -.4, .3, 4.5, .14, .14, '#5f6466', 'METAL'); }
  // Scale house: white steel on a red frame, one window, a blue-grey shed roof.
  const hut = [[1055.6, 3644.75], [x0, 3644.75], [x0, 3649.8], [1055.6, 3649.8]], h = frame([1055.6, 3644.75], [1055.6, 3649.8]); shell.walls(hut, 1.2, 4.15, '#dfe2e1', 'METAL'); shell.slab(hut, 1.2, '#7c4038', 'METAL', [0, -1, 0]); shell.face([h.p(-.2, 4.1, .25), h.p(5.25, 4.1, .25), h.p(5.25, 4.95, -2.9), h.p(-.2, 4.95, -2.9)], '#7d90a3', 'METALROOF', UP);
  near.quad(h, -.2, 3.92, 5.45, .2, .26, '#e9ebea').box(h, 0, 1.02, 5.05, .2, .03, .06, '#94443a', 'METAL'); windowOn(near, h, 1.75, 2.4, 1, 1.15, '#eceeed'); for (const u of [.1, 1.7, 3.3, 4.8]) near.box(h, u, -.5, .12, 1.6, -.05, .12, '#94443a', 'METAL');
  // The distributor on the roof: a railed head with spouts running to its corners, and the red auger standing before the scale house.
  shell.post(1062.6, 3649.3, .7, 13.2, 18.6, '#a7a39b', 'METAL'); near.prism([[1061.2, 3648], [1064, 3648], [1064, 3650.6], [1061.2, 3650.6]], 17.2, 17.3, '#8f9496', 'METAL', { bottom: true }).prism([[1061.9, 3648.8], [1063.3, 3648.8], [1063.3, 3649.8], [1061.9, 3649.8]], 18.4, 19.2, '#8f8b84', 'METAL', { bottom: true }); for (const [x, z] of [[x0 + 2, z0 + .3], [x1 - 2, z0 + .3], [x0 + 2, z1 - .3], [x1 - .3, 3648], [x0 + .4, z0 + .4], [x1 - .4, z0 + .4], [x1 - .4, z1 - .4], [x0 + .4, z1 - .4], [1062.6, z1 - .3], [x0 + .3, 3649.3]]) strut(near, [1062.6, 16.4, 3649.3], [x, 13.4, z], .26, '#9fa8ae');
  for (const f of [w, s, n, e]) for (const y of [13.75, 14.25]) near.quad(f, 0, y, f.L, .05, -.05, '#8f9496', 'METAL');
  const top = [1056.6, 6.75, 3647.3], foot = [1049.2, .7, 3642.6], up = [1055.2, 5.6, 3646.4]; strut(near, foot, top, .3, '#b4483f'); strut(near, [foot[0], foot[1] + .35, foot[2]], [top[0], top[1] + .3, top[2]], .24, '#b9c2c9'); for (const k of [-.9, .9]) strut(near, [up[0] - 1.2 - k * .4, 0, up[2] - .7 + k], [up[0], up[1], up[2]], .12, '#b4483f'); near.box(frame([1056.2, 3646.7], [1056.9, 3647.9]), 0, 6.5, 1.2, .75, .3, .6, '#a83a35', 'METAL', { back: true, bottom: true });
  return { floorAt: [1055, 3652], step: 0, groups: [shell, far, near].map(k => k.data()) };
}

/** Brick flats on Third Street (2140, May 2026): two storeys under a flat white-edged roof, grey panels and a black gallery, a low brick wing. */
export function thirdStreetFlats() {
  const near = group({ near: true }), far = group({ far: true }), shell = group(), brick = '#ab7466', grey = '#8f9693', bronze = '#55483f', trim = '#eceae4', black = '#2d2e30';
  const a = [[353.79, 2046.95], [366.8, 2046.87], [366.81, 2117.31], [354.28, 2117.4]], b = [[366.8, 2049.5], [374.2, 2049.45], [374.55, 2106.06], [377.4, 2106.04], [377.46, 2114.96], [366.8, 2115.03]], eaves = [[353.2, 2046.3], [367.4, 2046.2], [367.4, 2048.9], [376, 2048.8], [376.2, 2105.4], [378.1, 2105.4], [378.1, 2115.7], [367.4, 2115.8], [367.4, 2118], [353.7, 2118]];
  for (const k of [near, far]) k.walls(a, -.8, 7.2, brick, 'BRICK').walls(b, -.8, 7.2, brick, 'BRICK'); shell.slab(eaves, 7.42, '#dcd9d0', 'MEMBRANE').walls(eaves, 7.14, 7.42, trim); near.slab(eaves, 7.14, '#c9c6bd', 'PLAIN', [0, -1, 0]);
  const sash = (f, u, y, w = 1.1, h = 1.9) => { windowOn(near, f, u, y, w, h, '#f1f2ef', .16); near.quad(f, u, y + h * .5 - .04, w, .08, .07, '#f1f2ef'); }, s = frame(a[3], a[2]), t = frame(b[5], b[4]), e = frame(b[4], b[3]), l = frame(b[2], b[1]);
  near.quad(s, 9, 3.95, 2, 3.15, .03, grey, 'METAL'); sash(s, 9.4, 4.4, 1.15, 2); pipe(near, s, 1.8, 7.1, bronze); near.box(s, 7.4, 2.95, 5, .2, 1.4, 1.4, trim, 'PLAIN', { bottom: true }); fpost(near, s, 7.6, 1.3, .14, 0, 2.95, trim); fpost(near, s, 12.2, 1.3, .14, 0, 2.95, trim); plate(near, s, 9.1, 0, 2.1, 2.55, '#e9eae6'); near.quad(s, 9.3, .15, .8, 2.2, .06, '#f4f4f1', 'DOOR').quad(s, 10.2, .15, .8, 2.2, .06, '#f4f4f1', 'DOOR').quad(s, 9.5, .9, .4, 1.2, .07, glass(.3), 'GLASS').quad(s, 10.4, .9, .4, 1.2, .07, glass(.3), 'GLASS'); near.box(s, 5.2, 3.7, .35, .3, .3, .3, '#d8d8d2', 'METAL');
  // Each floor: a sash, a door and another sash in grey panels; upstairs they open on the gallery. The long east side repeats the visible end.
  const bay = (f, u) => { for (const y of [.35, 3.95]) { near.quad(f, u, y - .3, 8.2, 3.2, .03, grey, 'METAL'); sash(f, u + .7, y + .55, 1.15); plate(near, f, u + 4.1, y - .25, 1, 2.15, '#f1f2ef', 'DOOR'); sash(f, u + 6.4, y + .55, 1.15); } };
  bay(t, 1.8); near.quad(e, 0, .1, 3, 6.95, .03, grey, 'METAL'); for (const u of [1, 10.4, 19.8, 29.2]) bay(l, u); pipe(near, t, 1.3, 7.1, bronze);
  const gallery = (f, u0, u1, d) => { shell.face([f.p(u0, 3.72, 0), f.p(u1, 3.72, 0), f.p(u1, 3.72, d), f.p(u0, 3.72, d)], '#8d8a84', 'CONCRETE', UP); near.box(f, u0, 3.5, u1 - u0, .22, d, .1, black, 'METAL', { bottom: true }).face([f.p(u0, 3.5, 0), f.p(u1, 3.5, 0), f.p(u1, 3.5, d), f.p(u0, 3.5, d)], '#b9b6ae', 'PLAIN', [0, -1, 0]); for (const y of [3.85, 4.75]) near.box(f, u0, y, u1 - u0, .06, d, .05, black, 'METAL'); for (let u = u0; u <= u1; u += 1.1) near.quad(f, u, 3.85, .035, .9, d, black, 'METAL'); for (let u = u0 + .1; u <= u1; u += (u1 - u0 - .2) / Math.max(1, Math.round((u1 - u0) / 4.5))) fpost(near, f, u, d - .1, .12, -.2, 3.5, black, 'METAL'); };
  gallery(t, .6, 12.1, 1.5); gallery(e, -1.5, 8.9, 1.5); gallery(l, 0, 37.9, 1.5);
  for (let i = 0; i < 13; i++) near.box(e, 9 + i * .3, 3.45 - i * .28, .34, .06, 1.45, 1.2, black, 'METAL', { bottom: true }); for (const d of [.25, 1.45]) strut(near, e.p(8.9, 4.7, d), e.p(12.9, 1, d), .07, black);
  // The one-storey wing: brick between bronze downpipes under a dark metal edge.
  const c = [[374.4, 2068.09], [382.55, 2068.03], [382.58, 2071.59], [385.1, 2071.58], [385.18, 2083.71], [398.74, 2083.61], [398.69, 2076.61], [404.2, 2076.58], [404.09, 2060.34], [401.1, 2060.35], [401.01, 2047.32], [392.6, 2047.38], [392.61, 2049.35], [374.2, 2049.5]];
  for (const k of [near, far]) k.walls(c, -.8, 4.15, brick, 'BRICK'); shell.slab(c, 4.1, '#cfccc4', 'MEMBRANE'); near.walls(c, 3.95, 4.22, bronze);
  const v = frame([385.18, 2083.71], [398.74, 2083.61]), r = frame([398.69, 2076.61], [404.2, 2076.58]), q = frame([374.4, 2068.09], [382.55, 2068.03]); for (const u of [1.8, 7.2, 12.7]) pipe(near, v, u, 4, bronze, '#dedcd4'); near.box(v, 2.7, 3.3, .35, .3, .3, .3, '#d8d8d2', 'METAL').box(v, .2, 4.1, 1.6, 1, -1.5, 1.4, '#c5c7c3', 'METAL', { back: true }); plate(near, r, 1.9, 0, 1.3, 2.55, '#3c3b39', 'DOOR'); near.box(r, 2.4, 3.3, .35, .3, .3, .3, '#d8d8d2', 'METAL'); plate(near, q, 2.5, 0, 1.9, 2.3, '#4a3f3a', 'DOOR'); near.quad(q, 2.1, 2.4, 2.9, .85, .04, '#d6d0c2');
  // The playground before it: wood chips inside a black picket fence, green posts, coral climbers and a yellow slide.
  const yard = [[352, 2121.5], [371.5, 2121.5], [377.6, 2126], [377.6, 2137.5], [352, 2137.5]], coral = '#c0705c', green = '#2f6a55', play = group({ near: true, at: [365, 2129] }); play.slab(yard, .06, '#5a4a3f', 'MULCH');
  yard.slice(1).forEach((p, i) => { const f = frame(p, yard[(i + 2) % yard.length]); if (i > 3) return; for (const y of [.12, .98]) play.box(f, 0, y, f.L, .05, .02, .04, black, 'METAL'); for (let u = 0; u <= f.L; u += 1) play.quad(f, u, .1, .035, 1.1, 0, black, 'METAL'); });
  const deck = frame([360.5, 2129.5], [368.5, 2129.5]); for (const [u, d, k] of [[0, 0, 2.6], [0, -1.6, 2.6], [2, 0, 3.1], [2, -1.6, 3.1], [4.2, 0, 3.1], [4.2, -1.6, 3.1], [6.4, 0, 2.7], [8, 0, 2.7], [8, -1.8, 2.7]]) fpost(play, deck, u, d, .13, 0, k, green, 'METAL');
  play.box(deck, 0, 1.2, 4.2, .1, 0, 1.6, '#7d5247', 'METAL', { bottom: true, back: true }); for (const u of [.4, .9, 1.4, 1.9]) strut(play, deck.p(u, 1.2, 0), deck.p(u - .2, .1, 1.6), .05, coral); for (const y of [1.55, 1.95, 2.35]) play.box(deck, 0, y, 4.2, .05, -1.6, .05, coral, 'METAL', { back: true });
  strut(play, deck.p(3.3, 1.35, 0), deck.p(4.3, .35, 2.2), .62, '#d9a93a', 'PLAIN'); strut(play, deck.p(4.2, 2.6, -.8), deck.p(8, 2.6, -.9), .07, coral); for (const u of [4.9, 5.6, 6.3, 7]) strut(play, deck.p(u, 2.6, -.4), deck.p(u, 2.6, -1.3), .05, coral); strut(play, deck.p(-.2, 1.8, -.8), deck.p(-3.4, .2, -.8), .07, coral); strut(play, deck.p(-.2, 1.8, -1.5), deck.p(-3.4, .2, -1.5), .07, coral);
  return { floorAt: at(t, 5, 2), step: .05, groups: [shell, far, near, play].map(k => k.data()) };
}

/** Calvary Baptist Church, Second and Locust (5180, Jun 2026): brick gable with pale strips round tall windows, flat brick wing, white gym behind. */
export function calvaryBaptist() {
  const brick = '#9b6757', pale = '#bdb7a9', navy = '#33435a', roof = '#56636f', white = '#e4e7e8', near = group({ near: true }), far = group({ far: true }), shell = group(), n = frame([228.66, 2166.17], [213.34, 2166.3]), L = n.L, mid = L / 2;
  const e = frame([228.84, 2189], [228.66, 2166.17]), w = frame([213.34, 2166.3], [213.55, 2189.2]), side = 5.45;
  both({ near, far }, k => { wallPoly(k, n, [[0, -.8], [L, -.8], [L, 5.95], [mid, 9.5], [0, 5.95]], brick, 'BRICK'); k.quad(e, 0, -.8, e.L, side + .8, 0, brick, 'BRICK').quad(w, 0, -.8, w.L, side + .8, 0, brick, 'BRICK'); });
  const apex = [n.p(mid, 9.45, .25), n.p(mid, 9.45, -23.2)]; for (const [f, k] of [[e, 1], [w, 0]]) shell.face([f.p(-.3, side, .6), f.p(f.L + .25, side, .6), ...(k ? apex : [apex[1], apex[0]])], roof, 'SHINGLE', UP); wallPoly(shell, frame(w.b, e.a), [[0, 5], [L, 5], [mid, 9.3]], brick, 'BRICK');
  for (const [u0, y0, u1, y1] of [[-.35, 5.75, mid, 9.5], [mid, 9.5, L + .35, 5.75]]) near.face([n.p(u0, y0 - .05, .3), n.p(u1, y1 - .05, .3), n.p(u1, y1 + .3, .3), n.p(u0, y0 + .3, .3)], navy, 'PLAIN', n.n);
  near.box(n, mid - .82, 0, 1.64, 9.85, .28, .5, brick, 'BRICK', { back: true }).box(n, mid - .9, 9.8, 1.8, .14, .34, .62, '#6f6a66', 'CONCRETE', { back: true }); far.box(n, mid - .82, 6, 1.64, 3.85, .2, .4, brick, 'BRICK');
  for (const [u, low, high] of [[3.85, 1.5, 6], [5.6, 3.4, 6.95], [9.1, 3.4, 6.95], [10.95, 1.5, 6]]) { const c = u + .43, top = 5.9 + (9.45 - 5.9) * (1 - Math.abs(c - mid) / mid) - .15; both({ near, far }, k => k.quad(n, u, low, .86, top - low, .03, pale, 'STUCCO')); windowOn(near, n, u, 4.1, .86, high - 4.1, '#2b3138', .12); far.quad(n, u, 4.1, .86, high - 4.1, .05, '#2b3540'); if (low < 2) windowOn(near, n, u, 1.5, .86, 1.2, '#2b3138', .2); }
  near.box(n, 5.65, 3.15, 5, .3, 2, 2, '#e2e1db', 'PLAIN', { bottom: true }); for (const u of [5.8, 10.3]) fpost(near, n, u, 1.85, .16, 0, 3.15, '#e9e8e3'); for (const u of [6.45, 9.05]) near.box(n, u, .3, .42, 2.85, .1, .1, '#d6d3c9', 'STUCCO'); plate(near, n, 6.87, .3, 2.18, 2.85, '#33373b'); for (const u of [6.98, 8]) near.quad(n, u, .42, .94, 2.1, .06, glass(.18), 'GLASS').quad(n, u, 2.62, .94, .45, .06, glass(.3), 'GLASS');
  near.box(n, 5.7, -.6, 5, .9, 2.1, 2.1, '#cfcbc1', 'CONCRETE').box(n, 7.8, -.6, 3.9, .6, 2.6, 2.6, '#c9c5bb', 'CONCRETE').box(n, 7.8, -.6, 3.9, .3, 3, 3, '#c9c5bb', 'CONCRETE'); for (const u of [7.8, 11.6]) { strut(near, n.p(u, 1.15, 2), n.p(u, .85, 3), .05, '#26282a'); fpost(near, n, u, 3, .05, -.3, .85, '#26282a', 'METAL'); } for (const y of [.5, 1.15]) near.box(n, 11.7, y, 3.6, .04, 1.9, .04, '#26282a', 'METAL');
  // East side: white fascia, tall dark windows, the white screen round the plant.
  near.box(e, -.3, 5.12, e.L + .5, .34, .62, .2, '#e6e6e1'); for (const u of [6.2, 12.6, 17.8]) { plate(near, e, u, 1.9, 1.6, 2.9, '#2b3138'); near.quad(e, u + .1, 2, .65, 2.7, .06, glass(.15), 'GLASS').quad(e, u + .85, 2, .65, 2.7, .06, glass(.15), 'GLASS'); } near.box(e, 11, 0, 9.6, 2, 2.4, 2.3, '#d9dad6', 'PLAIN'); for (const u of [11, 13.4, 15.8, 18.2, 20.5]) near.quad(e, u, 0, .09, 2, 2.42, '#2f3132'); for (const y of [0, 1, 1.93]) near.quad(e, 11, y, 9.6, .08, 2.42, '#2f3132');
  // The flat brick wing to the south and its glazed entry under a white canopy.
  const wing = [[205.05, 2190.6], [229, 2189.5], [228.9, 2185.77], [235.85, 2185.7], [236.01, 2202.76], [205.05, 2203.04]]; both({ near, far }, k => k.walls(wing, -.8, 7.05, brick, 'BRICK')); shell.slab(wing, 7, '#cfcdc6', 'MEMBRANE'); near.walls(wing, 6.95, 7.15, '#8f959a');
  const d = frame([235.85, 2185.7], [228.9, 2185.77]); near.box(d, 2.9, 3.55, 4.4, .5, 1.6, 1.6, '#dcdbd4', 'PLAIN', { bottom: true }); plate(near, d, 3.6, .2, 2.9, 2.75, '#2f3438'); for (const u of [3.7, 4.42, 5.14, 5.86]) near.quad(d, u, .3, .6, 2.5, .06, glass(.14), 'GLASS'); for (const [u, y] of [[1, 1], [1, 4.2], [12, 1], [12, 4.2]]) windowOn(near, frame([236.01, 2202.76], [235.85, 2185.7]), u, y, 1.3, 1.6, '#2b3138', .15);
  // The low brick wing along Second Street with its white roof band, open at the near end for cars, and the white gym over it.
  const low = frame([206.83, 2179.71], [169, 2180.05]), east = frame([206.9, 2192], [206.83, 2179.71]), west = frame([169, 2180.05], [169.4, 2218.4]); both({ near, far }, k => { k.quad(low, 10, -.8, low.L - 10, 3.8, 0, brick, 'BRICK').quad(west, 0, -.8, west.L, 3.8, 0, brick, 'BRICK').quad(low, 0, -.8, 10, 3.8, -7, brick, 'BRICK').quad(east, 0, -.8, 5, 3.8, 0, brick, 'BRICK'); });
  shell.face([low.p(-.4, 3.25, .5), low.p(low.L + .4, 3.25, .5), low.p(low.L + .4, 4.4, -12), low.p(-.4, 4.4, -12)], white, 'METALROOF', UP); shell.face([low.p(26, 4.4, -12), low.p(low.L + .4, 4.4, -12), low.p(low.L + .4, 3.4, -38.6), low.p(26, 3.4, -38.6)], white, 'METALROOF', UP); shell.box(low, -.4, 2.85, low.L + .8, .42, .5, .3, white, 'METAL'); near.slab([at(low, 0, 0), at(low, 10, 0), at(low, 10, -7), at(low, 0, -7)], 2.86, '#c9c6bd', 'PLAIN', [0, -1, 0]);
  near.face([low.p(10, -.8, 0), low.p(10, -.8, -7), low.p(10, 3, -7), low.p(10, 3, 0)], brick, 'BRICK', low.t.map(v => -v)); for (const u of [.1, 4.9]) near.box(low, u, -.8, .45, 3.7, 0, .45, brick, 'BRICK', { back: true });
  for (const u of [11.3, 13.4, 15.8, 18.1, 20.4, 23.6, 25.8, 28.2, 31.3, 35.2]) windowOn(near, low, u, .75, .5, 1.25, '#3a3f45', .16); for (const u of [22.4, 37.4]) pipe(near, low, u, 2.9, '#e3e4e0');
  const gym = hall([169.6, 2192.2], [195.2, 2192], 26, { eave: 6.75, wall: '#dbe1e6', roofColour: '#d5dadd', fascia: '#e9ecec', ov: .4, below: 0, roof: { type: 'gable', along: 'b', top: 10.1 } }); near.box(gym.faces.n, 0, 4.3, 25.6, .22, .1, .1, navy, 'PLAIN');
  // The church's letter board on the lawn.
  const sign = frame([210.6, 2163.4], [207.6, 2162.4]); for (const u of [.5, 2.5]) near.post(...at(sign, u, -.1), .14, -.4, 2.2, '#8f9294', 'METAL'); near.box(sign, 0, 1.9, 3.1, 1.9, .06, .3, '#e8e6de', 'PLAIN', { back: true, bottom: true }).quad(sign, 0, 3.2, 3.1, .6, .07, '#27384f').quad(sign, .15, 2, 2.1, 1.1, .07, '#f5f3ea').quad(sign, 2.35, 2, .6, 1.1, .07, '#3b444c'); letters(near, sign, .15, 3.32, 2.8, .34, .08, 'CALVARY BAPTIST CHURCH', '#f3f3ef');
  return { floorAt: at(n, mid, 1), step: .3, groups: [shell, far, near, gym.shell, gym.far, gym.near].map(k => k.data()) };
}

/** R.P. Lumber on Ryan Lane (5488, May 2026): a broad white steel store under a low gable, its blue box sign on the entry roof. */
export function lumberYard() {
  const white = '#d5d9d8', o = hall([528.78, 3003.31], [577, 3002.69], 31.3, { eave: 4.9, wall: white, roofColour: '#dfe0dc', fascia: '#eceeec', roof: { type: 'gable', along: 'a', top: 6.6 } }), { near, far, shell, faces: { n, e, s } } = o, blue = '#2b4480', gold = '#e0b43f';
  for (const [f, u, w] of [[e, 25.4, 5.9], [n, 0, 30.4]]) { near.quad(f, u, 3, w, 1.4, .03, f === e ? '#eceeed' : '#c4c9c9'); for (const y of [2.95, 4.36]) near.box(f, u, y, w, .07, .05, .05, '#50555a', 'METAL'); } pipe(near, e, 31, 4.8, '#c6cbca'); near.box(e, 29.6, 0, .18, 1.2, .6, .18, '#7d4a37', 'METAL');
  const door = leanTo(o, n, 32, 7.4, 3, 4.7, 4.2, white, '#d9dbd7'); plate(near, door, 2.3, 0, 2.6, 2.4, '#3a3e41'); near.quad(door, 2.42, .1, 1.15, 2.2, .06, glass(.2), 'GLASS').quad(door, 3.64, .1, 1.15, 2.2, .06, glass(.2), 'GLASS'); windowOn(near, door, .5, .9, 1.4, 1.3, '#eceeec'); windowOn(near, door, 5.4, .9, 1.4, 1.3, '#eceeec');
  const box = frame(at(n, 31.4, 1.4), at(n, 37.4, 1.4)); both({ near, far }, k => k.box(box, 0, 4.55, 6, 2.45, 0, 3.9, blue, 'METAL', { back: true })); near.quad(box, 0, 4.55, 6, 2.45, .02, blue); letters(near, box, 1.4, 5.75, 3.2, 1.05, .04, 'R.P.', gold, "900 PXpx Georgia, 'Times New Roman', serif", '#1c2747'); letters(near, box, .45, 4.72, 5.1, .95, .04, 'LUMBER', gold, "900 PXpx Georgia, 'Times New Roman', serif", '#1c2747');
  for (const u of [6, 20]) { plate(near, s, u, 0, 4.4, 4, '#c3c8c7', 'SECTIONAL_GARAGE'); }
  return site([578.5, 3006], o);
}

/** Truck dealer on US 65 (5317, Oct 2025): a white barn with two open bays and a cupola, a long shop with a cross gable, the show hall. */
export function truckDealer() {
  const white = '#e6e8e8', roof = '#eef0ef', dark = '#2a2b2c', shade = '#b9bdbe', g = grid([1062.79, -2643.63], .564), base = { wall: white, roofColour: roof, fascia: '#cfd2d2', ov: .3, below: -1.6 };
  const barn = rectShop(g, [-19, -24.1, -2.9, .9], { ...base, eave: 4.8, roof: { type: 'gable', along: 'b', top: 7.75 } }), shop = rectShop(g, [-2.9, -27.4, 28.8, 0], { ...base, eave: 2.9, roof: { type: 'gable', along: 'a', top: 6.3 } }), bay = rectShop(g, [28.8, -4.6, 35.2, 0], { ...base, eave: 2.9, roof: { type: 'shed', high: 'n', top: 4 } }), show = rectShop(g, [28.8, -22.2, 39.8, -4.6], { ...base, eave: 3.4, roof: { type: 'gable', along: 'b', top: 6.2 } }), { near, far, faces: { s } } = barn;
  // The barn front: two dark bays under a deep gable hood.
  both({ near, far }, k => { for (const u of [1.6, 8.9]) k.quad(s, u, 0, 5.6, 4.35, .05, dark); }); for (const u of [.4, 7.6, 14.9]) near.box(s, u, -.5, .8, 5, 1.5, .5, white, 'METAL', { back: true });
  for (const [u0, y0, u1, y1] of [[-.4, 4.72, 8.05, 7.8], [8.05, 7.8, 16.5, 4.72]]) { barn.shell.face([s.p(u0, y0, 1.7), s.p(u1, y1, 1.7), s.p(u1, y1, .2), s.p(u0, y0, .2)], roof, 'METALROOF', UP); near.face([s.p(u0, y0 - .1, 1.68), s.p(u1, y1 - .1, 1.68), s.p(u1, y1 - .1, .1), s.p(u0, y0 - .1, .1)], shade, 'PLAIN', [0, -1, 0]).face([s.p(u0, y0 - .28, 1.72), s.p(u1, y1 - .28, 1.72), s.p(u1, y1, 1.72), s.p(u0, y0, 1.72)], '#c9cdcd', 'PLAIN', s.n); }
  const [cx, cz] = g(-10.95, -11); barn.shell.post(cx, cz, 1.3, 7.3, 8.7, white, 'LOUVER'); hipRoof(barn.shell, (a, b) => [cx + a, cz + b], [-.7, -.7, .7, .7], 8.7, 9.5, .15, roof);
  // The shop's cross gable with its tall door, the shaded band under the eave and the show hall's openings.
  const f = shop.faces.s, c = [2.6, 14.4], m = 8.5; both(shop, k => wallPoly(k, f, [[c[0], -1.6], [c[1], -1.6], [c[1], 4], [m, 5.95], [c[0], 4]], white, 'SIDING', .35)); for (const [u, k] of [[c[0] - .4, 0], [c[1] + .4, 1]]) shop.shell.face([f.p(u, 3.85, .7), f.p(m, 6.05, .7), f.p(m, 6.05, -12), f.p(u, 3.85, k ? -4.4 : -4.4)], roof, 'METALROOF', UP);
  both(shop, k => k.quad(f, 5.6, 0, 5.6, 4.3, .4, dark)); shop.near.quad(f, 11.6, 2.4, 1.6, .75, .4, '#d9c48c').quad(f, 12.3, 2.4, .4, .75, .41, '#b0583f').quad(f, c[1], 2.3, 31.7 - c[1], .55, .03, shade); for (const u of [17, 22, 27]) shop.near.quad(f, u, 0, 3.4, 2.25, .05, u === 22 ? '#cfd3d3' : '#5d6467', u === 22 ? 'SECTIONAL_GARAGE' : 'PLAIN');
  const h = show.faces.e; show.near.quad(h, 0, 2.7, h.L, .65, .03, shade); for (const u of [1.5, 6.6, 11.7]) { show.near.quad(h, u, 0, 4, 2.6, .05, '#41484c').quad(h, u + .1, .4, 3.8, 2.1, .06, glass(.2), 'GLASS'); } windowOn(show.near, show.faces.s, 5.6, .8, 3, 1.5, '#d9dcdc');
  return site(g(18, 1.5), barn, shop, bay, show);
}

/** Paint and decorating centre on Graves Street (4771, May 2026): white block with a grey cap band, a green barrel hood over its board, a domed awning at the side. */
export function paintCentre() {
  const white = '#e2dfd8', cap = '#a9aba7', green = '#63c98a', o = hall([114.8, 3140.29], [139.26, 3139.95], 9.5, { eave: 4.95, wall: white, wallMat: 'BLOCK', roofColour: '#c6c6c2', roofMat: 'MEMBRANE', fascia: '#c9cac6', ov: .06 }), { near, far, faces: { w, s } } = o, hood = (f, u, y, W, H, D, c, end) => { const arc = Array.from({ length: 6 }, (_, i) => { const t = i * Math.PI / 10; return [D * Math.cos(t), H * Math.sin(t)]; }); arc.slice(1).forEach(([d, h], i) => near.face([f.p(u, y + arc[i][1], arc[i][0]), f.p(u + W, y + arc[i][1], arc[i][0]), f.p(u + W, y + h, d), f.p(u, y + h, d)], c(i), 'PLAIN', [f.n[0], .6, f.n[2]])); for (const [x, k] of [[u, -1], [u + W, 1]]) near.face([f.p(x, y, 0), ...arc.map(([d, h]) => f.p(x, y + h, d))], end, 'PLAIN', f.t.map(v => v * k)); };
  near.quad(w, 0, 4.2, w.L, .7, .02, cap).quad(s, 0, 4.65, s.L, .28, .02, cap);
  // Street front: the hood with its framed board, shuttered windows and a glass door.
  near.box(w, -.05, 2.35, 9.6, .16, .95, .95, green, 'PLAIN', { bottom: true }); hood(w, -.05, 2.5, 9.6, 1.15, .95, () => green, green); near.box(w, .1, 2.45, 8.75, .92, 1, .06, '#dcd8cd', 'PLAIN'); far.quad(w, 0, 2.4, 9.5, 1.2, .3, green);
  letters(near, w, 4.9, 2.95, 3, .33, 1.02, 'PAINT AND', '#4c4a47', "500 PXpx Georgia, 'Times New Roman', serif"); letters(near, w, 4.2, 2.53, 4.4, .33, 1.02, 'DECORATING CENTER', '#4c4a47', "500 PXpx Georgia, 'Times New Roman', serif"); near.quad(w, .25, 2.55, 3.7, .7, 1.015, '#cfcfca'); letters(near, w, .4, 2.75, 2.3, .34, 1.025, 'Diamond Vogel', '#3f6a9a', "italic 700 PXpx Georgia, serif"); disk(near, w, 3.35, 2.9, .24, '#c65450', 1.02, 8);
  windowOn(near, w, .75, .6, 1.8, 1.25, '#e9e7e0', .3); for (const u of [.3, 2.6]) near.box(w, u, .6, .4, 1.25, .06, .06, '#56555a', 'LOUVER'); plate(near, w, 3.6, 0, 1.2, 2.05, '#3b3a3c'); near.quad(w, 3.75, .15, .9, 1.8, .06, glass(.3), 'GLASS'); windowOn(near, w, 8, 1.15, .85, .95, '#e9e7e0'); for (const u of [7.6, 8.9]) near.box(w, u, 1.15, .36, .95, .06, .06, '#56555a', 'LOUVER'); near.box(w, 5.75, 1.05, .5, .1, .1, .1, '#3b3a3c');
  // Long side: a sash pair, the cream awning over the door, a barred window, flues and the raised loading door.
  windowOn(near, s, 1, 1.15, .95, 1, '#efeee8'); near.quad(s, 1.45, 1.15, .05, 1, .07, '#efeee8').quad(s, 1, 1.63, .95, .05, .07, '#efeee8'); doorOn(near, s, 2.75, .95, 2.05, '#d3d6d6'); windowOn(near, s, 4.3, .95, .85, 1.1, '#efeee8'); hood(s, 2.15, 2.3, 2, 1, .95, i => i % 2 ? '#efe4b6' : '#e6d79c', '#efe4b6'); near.box(s, 2.15, 2.26, 2, .1, .97, .97, green, 'PLAIN', { bottom: true }); windowOn(near, s, 9, 1.95, .75, .75, '#efeee8'); near.box(s, 9.2, .1, 1.1, 1.3, 1, .8, '#a8a59c', 'METAL');
  plate(near, s, 18.9, .8, 3, 3.1, '#cfcdc6'); near.quad(s, 19.1, .85, 2.6, 2.9, .06, '#e4e2dc', 'SECTIONAL_GARAGE'); far.quad(s, 19.1, .85, 2.6, 2.9, .04, '#dcdad3'); near.box(s, 20.4, 4.3, 1.1, .1, .6, .6, '#8e8f8c', 'METAL').box(s, 14.9, 3.3, .22, 2.8, .25, .22, '#8b8d8b', 'METAL', { back: true }).box(s, 8.7, 0, .07, 3.4, .1, .07, '#77797a', 'METAL'); near.post(...at(s, 6, -2.5), .35, 4.9, 6.1, '#9a9c9a', 'METAL'); near.box(s, 18.3, -1, 11, 1.65, 1.6, 1.6, '#b2aca1', 'CONCRETE');
  return site([113.5, 3145], o);
}

/** The red block behind Locust Street (5181, Jun 2026): bare walls and two rows of little white windows, a lower north end. */
export function redBlock() {
  const red = '#985f4e', o = hall([228.4, 2052.9], [237.17, 2052.8], 29, { eave: 5.75, wall: red, wallMat: 'BRICK', roofColour: '#d9d6cf', roofMat: 'MEMBRANE', fascia: '#5a4038', ov: .05 }), low = hall([228.27, 2042.12], [237.04, 2042.02], 10.8, { eave: 4.5, wall: red, wallMat: 'BRICK', roofColour: '#d9d6cf', roofMat: 'MEMBRANE', fascia: '#5a4038', ov: .05 }), e = o.faces.e, k = low.faces.e;
  for (let i = 0; i < 8; i++) for (const y of [1.5, 4.1]) plate(o.near, e, 1.35 + 3.6 * i, y, .5, .62, '#e4e2da'); plate(low.near, k, .9, .6, .95, 1.9, '#d9dad6', 'DOOR'); low.near.box(k, .4, .4, .09, 5, .1, .09, '#8b8d8c', 'METAL'); for (const u of [3.2, 6.4]) plate(low.near, k, u, 2.05, .6, .75, '#e4e2da');
  return site([238.6, 2065], o, low);
}

/** Rows as in photo-halls.js. */
export const PHOTO_YARDS = [
  [2287751659, 'Birch Drive', [2800.15, 3671.04], [872], 'care-home', careHome, 75],
  [352521364, 'Industrial Road', [1010.55, 3659.11], [5396], 'elevator-tower', elevatorTower, 75],
  [225278338, 'Third Street', [385.97, 2149.3], [2140], 'brick-flats', thirdStreetFlats, 75, 'apartments'],
  [418936353, 'Locust Street', [244.35, 2118.02], [5180], 'calvary-baptist', calvaryBaptist, 75],
  [240886953, 'Ryan Lane', [604.01, 2964.74], [5488], 'lumber-yard', lumberYard, 75],
  [89261869, 'US 65', [1111.61, -2576.55], [5317], 'truck-dealer', truckDealer, 75, 'commercial'],
  [674446778, 'Graves Street', [101.74, 3171.11], [4771], 'paint-centre', paintCentre, 75, 'commercial'],
  [38482372, 'Locust Street', [244.35, 2118.02], [5181], 'red-block', redBlock, 75],
];
