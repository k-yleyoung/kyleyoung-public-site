// Shops and halls in town whose first match kept only the outline, each drawn whole from its newest street photo (the number stands at every
// builder) with roof heights from the 2020 laser scan. Site kit of corridor-photo-fronts.js, registered in landmark-business-fronts.js.
// Heights are metres above the building's floor; u runs from the viewer's left along a wall.
import { greetings, pressFront } from './locust-murals.js';
import { bayRecess, boardOn, frame, grid, rectShop, windowOn, doorOn, rollUpOn, freeBoard, shrub, site, glass } from './corridor-photo-fronts.js';
import { hall, pipe, plate, letters } from './photo-halls.js';

const UP = [0, 1, 0];
const ridgeEast = (top, more) => ({ type: 'gable', along: 'a', top, ...more }), ridgeSouth = (top, more) => ({ type: 'gable', along: 'b', top, ...more });

/** The drive-in shop at Polk and Washington (1103, May 2026): grey-tan walls under a lattice-pressed band, the kitchen's great bent duct,
 *  and an arched white canopy on dark posts at the east end. */
export function polkDriveIn() {
  const wall = '#b3aba0', band = '#aaa295', g = grid([104, 1315.56], Math.atan2(1323.73 - 1315.56, 115.67 - 104));
  const o = rectShop(g, [0, 0, 14.25, 7.5], { eave: 3.2, wall, wallMat: 'STUCCO', roofColour: '#d5d4cd', roofMat: 'MEMBRANE', ov: 0, below: -1 }), { shell, near, far, faces } = o, s = faces.s;
  for (const f of Object.values(faces)) { near.box(f, -.1, 2.7, f.L + .2, 1.15, .1, .25, band, 'STUCCO', { bottom: true, back: true }); far.quad(f, 0, 2.7, f.L, 1.15, .1, band, 'STUCCO'); near.box(f, -.12, 3.8, f.L + .24, .09, .14, .32, '#8f897e'); }
  for (let u = .2; u < 13.6; u += 1.05) for (const [a, b] of [[2.78, 3.72], [3.72, 2.78]]) near.face([s.p(u, a, .115), s.p(u + .05, a, .115), s.p(u + 1.05, b, .115), s.p(u + 1, b, .115)], '#bdb6aa', 'PLAIN', s.n);
  // Raised kitchen block with the duct that turns over and opens to the west.
  shell.box(s, 9, 3.2, 4.7, 1.8, .06, 3.4, wall, 'STUCCO'); near.box(s, 8.95, 4.9, 4.8, .12, .1, 3.5, '#8f897e');
  const arc = Array.from({ length: 7 }, (_, i) => { const t = Math.PI * (1 - i / 6); return [11.9 + 1.3 * Math.cos(t), 5.75 + 1.05 * Math.sin(t)]; }), silver = '#b9bec1';
  for (const d of [-.9, -2.3]) shell.face([s.p(11.05, 5, d), s.p(13.2, 5, d), ...arc.slice().reverse().map(([u, y]) => s.p(u, y, d))], silver, 'METAL', d > -1 ? s.n : s.n.map(v => -v));
  arc.slice(1).forEach(([u, y], i) => shell.face([s.p(arc[i][0], arc[i][1], -.9), s.p(u, y, -.9), s.p(u, y, -2.3), s.p(arc[i][0], arc[i][1], -2.3)], silver, 'METAL', UP));
  near.quad(s, 10.62, 5.1, .4, .95, -.88, '#3a3b3c'); shell.face([s.p(13.2, 5, -.9), s.p(13.2, 5.75, -.9), s.p(13.2, 5.75, -2.3), s.p(13.2, 5, -2.3)], silver, 'METAL', s.t);
  near.box(s, 4.6, 3.85, 1, .7, -2, .9, '#c7c9c7', 'METAL');
  for (const u of [9.4, 11.1]) windowOn(near, s, u, .7, 1.6, 1.4, '#35302d', .16);
  for (const u of [4, 8.5]) near.box(s, u, 2.35, .3, .18, .28, .28, '#4a4641', 'PLAIN', { bottom: true });
  plate(near, s, 0, -.2, 13.6, .3, '#8f897e'); doorOn(near, faces.n, 6.4, 1, 2.1, '#6d655b'); near.box(faces.n, 1.5, 0, 2, 1.7, .8, .8, '#8f9290', 'METAL');
  // Canopy: 8.6 m by 9 m (it ends short of the mapped corner in the photo and in the scan), a shallow arch across, white edge, six posts.
  const c = grid([117.15, 1322.93], Math.atan2(1328.95 - 1322.93, 125.75 - 117.15)), W = 8.6, D = 9, h = [3.95, 4.8, 5.15, 4.8, 3.95], p = (a, y, b) => { const [x, z] = c(a, b); return [x, y, z]; };
  for (let i = 0; i < 4; i++) shell.face([p(0, h[i], i * D / 4), p(W, h[i], i * D / 4), p(W, h[i + 1], (i + 1) * D / 4), p(0, h[i + 1], (i + 1) * D / 4)], '#eceeec', 'METALROOF', UP);
  shell.face([p(0, 3.7, 0), p(W, 3.7, 0), p(W, 3.7, D), p(0, 3.7, D)], '#8d8c88', 'PLAIN', [0, -1, 0]);
  for (const a of [0, W]) shell.face([p(a, 3.62, 0), p(a, 3.62, D), ...h.map((y, i) => p(a, y, i * D / 4)).reverse()], '#e3e4e0', 'PLAIN', [a ? 1 : -1, 0, 0]);
  for (const b of [0, D]) shell.face([p(0, 3.62, b), p(W, 3.62, b), p(W, 3.97, b), p(0, 3.97, b)], '#e9eae6', 'PLAIN', [0, 0, b ? 1 : -1]);
  for (const a of [.5, 4.3, 8.1]) for (const b of [.6, 8.4]) { const [x, z] = c(a, b); near.post(x, z, .13, -.4, 3.7, '#3f3a36', 'METAL'); near.post(x, z, .22, -.4, .5, '#5b5650', 'CONCRETE'); }
  return site([109, 1322.5], o);
}

/** Lee Machine Shop, Graves Street (5188, May 2026): a tan ribbed hall with two overhead doors, a second gable behind the long low white-roofed
 *  office wing, and the grey steel end put on after the 2020 scan. */
export function leeMachineShop() {
  const tan = '#d3ac6f', brown = '#8a6a45', white = '#e6e6e2', steel = { wall: tan, roofColour: '#c9b48c', fascia: '#b08f5c', ov: .2 };
  const main = hall([55, 3306.78], [68.75, 3306.63], 20.3, { ...steel, eave: 4.6, roof: ridgeEast(5.75, { at: 13.3, eave0: 4.6, eave1: 5.4 }), holes: { e: [[13.05, 16.6, 0, 3]] } });
  const back = hall([57.5, 3327.1], [68.95, 3326.99], 13, { ...steel, eave: 4.5, roof: ridgeEast(5.35) });
  const lean = hall([50.95, 3327.2], [57.5, 3327.15], 13, { ...steel, eave: 3.25, roof: { type: 'shed', high: 'e', top: 3.75 } });
  const wing = hall([69, 3326.98], [84.45, 3326.75], 13.1, { ...steel, eave: 2.4, roofColour: white, fascia: white, ov: .35, roof: ridgeEast(4.2) });
  const end = hall([84.5, 3331], [87.9, 3330.95], 8.9, { ...steel, eave: 3.4, roofColour: '#d8d6cf', fascia: brown, ov: .05 });
  const grey = hall([56.3, 3302.05], [68.7, 3301.9], 4.85, { eave: 4.2, wall: '#b5b8b5', roofColour: '#dcdedb', fascia: '#eceeea', ov: .12, roof: { type: 'shed', high: 's', top: 4.5 }, holes: { e: [[1.25, 4.35, 0, 3]] } });
  const { near, faces: { e } } = main, n = grey.near, ge = grey.faces.e, we = wing.faces.n;
  // East front, u from the south corner (z 3327): man door, two overhead doors, the lamp, a small unit, white panel and grey door.
  doorOn(near, e, .3, 1, 2.05, brown); rollUpOn(near, e, 2.7, 6, 4, '#c2b28f', '#a88a5a'); rollUpOn(near, e, 12.6, 3.6, 4.2, '#a9aeac', '#8d918f');
  near.box(e, 10.2, 3.75, .5, .5, .16, .16, '#4b463f', 'METAL', { bottom: true }); plate(near, e, 9.9, 1.1, 1, .9, '#4d4a45', 'LOUVER', .12);
  plate(near, e, 17.1, 2.2, 1.2, 1, '#eceee9'); doorOn(near, e, 17.4, 1, 2, '#8f9492');
  // The open bay of the grey end: dark inside, a rusty stair leaning in it.
  n.box(ge, 1.25, 0, 3.1, 3, -2.6, .05, '#2d2a28'); n.face([ge.p(1.25, 3, 0), ge.p(4.35, 3, 0), ge.p(4.35, 3, -2.6), ge.p(1.25, 3, -2.6)], '#2d2a28', 'PLAIN', [0, -1, 0]);
  for (const u of [1.25, 4.35]) n.face([ge.p(u, 0, 0), ge.p(u, 3, 0), ge.p(u, 3, -2.6), ge.p(u, 0, -2.6)], '#37322e', 'PLAIN', ge.t);
  const rail = '#7a4632', q = (t, d) => ge.p(2 + 1.9 * t, 3.4 * t, d);
  for (const d of [.25, .95]) n.face([q(0, d), q(.06, d), q(1.06, d), q(1, d)], rail, 'METAL', ge.n); for (let i = 1; i < 11; i++) n.face([q(i / 11, .25), q(i / 11 + .05, .25), q(i / 11 + .05, .95), q(i / 11, .95)], rail, 'METAL', UP);
  // Office wing: brown windows under the white roof, seen from the north; taller east block with its yellow awning and red sign.
  for (const u of [2.3, 4, 5.9, 7.7, 9.6, 14]) windowOn(wing.near, we, u, 1.25, .95, .8, brown, .2);
  doorOn(wing.near, we, 12, .95, 2, '#7b5f40');
  const eb = end.faces.e, en = end.faces.n; doorOn(end.near, eb, 5.4, 1, 2.1, '#6e553a'); windowOn(end.near, eb, 2, 1, 1.6, 1.1, brown, .2);
  end.near.face([eb.p(1, 2.25, 1.5), eb.p(8.4, 2.25, 1.5), eb.p(8.4, 2.95, .02), eb.p(1, 2.95, .02)], '#cda45a', 'METALROOF', UP).quad(eb, 1, 2.05, 7.4, .2, 1.5, '#b98f48');
  plate(end.near, en, 1, 2.45, 1, .75, '#a2342b', 'PLAIN', .1);
  // The black board on its two posts at the road (the number under the name is left off).
  const b = frame([91.75, 3302.6], [89.85, 3302.4]); near.box(b, 0, 1.75, 1.9, 1.9, .06, .12, '#1f1f20', 'PLAIN', { bottom: true, back: true });
  ['LEE', 'MACHINE', 'SHOP'].forEach((t, i) => { const w = [.75, 1.6, 1][i]; letters(near, b, (1.9 - w) / 2, 3.08 - i * .52, w, .42, .075, t, '#c2362d', '900 PXpx Georgia, serif'); });
  for (const u of [.12, 1.78]) near.box(b, u - .05, -.3, .1, 2.1, .04, .1, '#2a2a2a', 'METAL');
  return site([72, 3318], main, back, lean, wing, end, grey);
}

/** Secure Space Storage, McCormick Street (1815, May 2026): white ribbed steel over a dark green wainscot, green trim and roof. */
export function secureStorage() {
  const white = '#e2e3dc', green = '#3f6552', roof = '#6f9682', o = hall([870.85, 3376.95], [884.64, 3377.12], 62.04, { eave: 3.4, wall: white, roofColour: roof, fascia: green, rake: green, trim: green, ov: .3, roof: ridgeSouth(5.25), holes: { s: [[.35, 1.3, 0, 2.4]] } });
  const { near, far, faces: { s, w, e, n } } = o, doors = [];
  const base = (f, gaps) => { let u = 0; for (const [a, b] of [...gaps, [f.L, f.L]]) { if (a - u > .05) near.quad(f, u, -.2, a - u, 1.4, .03, green, 'METAL'); u = b; } };
  // West side from the north: five wide doors, nine narrow ones, two wide ones, then the blank office end with the board.
  for (const u of [1.2, 6.2, 11.2, 16.2, 21.2]) doors.push([u, 3, 2.9]); for (let i = 0; i < 9; i++) doors.push([26.5 + i * 2.12, 1.25, 2.3]); doors.push([46.3, 3.2, 2.9], [50.4, 3.2, 2.9]);
  for (const f of [w, e]) { const list = f === w ? doors : doors.map(([u, k, h]) => [f.L - u - k, k, h]).reverse(); for (const [u, k, h] of list) { near.quad(f, u, 0, k, h, .035, '#e9e9e3', 'ROLL_UP'); near.box(f, u - .08, h, k + .16, .1, .06, .06, green, 'PLAIN', { bottom: true }); } base(f, list.map(([u, k]) => [u, u + k])); far.quad(f, 0, -.2, f.L, 1.4, .03, green, 'METAL'); }
  freeBoard(near, w, 55.6, 1.05, 3, 1.5, .08, '#f1f3ef', ['SECURE SPACE', 'STORAGE'], '#2f6b52', { edge: '#8fa79a' });
  // South end: open man door, green overhead door, barred window, white glazed door under a small board, lamp in the gable.
  base(s, [[.35, 1.3], [2.7, 6.1], [12.1, 13.2]]); bayRecess(near, s, .35, .95, 2.4, 1.2, '#26282a', '#303234');
  near.quad(s, 2.7, 0, 3.4, 3.6, .04, green, 'SECTIONAL_GARAGE').box(s, 2.6, 3.6, 3.6, .1, .06, .06, '#345445', 'PLAIN', { bottom: true });
  windowOn(near, s, 8.2, 1.75, 1.8, .7, '#f3f3ee', .55); for (let i = 1; i < 5; i++) near.box(s, 8.2 + i * .36, 1.75, .03, .7, .06, .03, '#f3f3ee');
  plate(near, s, 12.1, 0, 1.1, 2.3, '#f2f3ef', 'DOOR'); near.quad(s, 12.25, .95, .8, 1.15, .07, glass(.3), 'GLASS'); plate(near, s, 12, 2.5, 1.3, .5, '#eff1ec');
  near.box(s, 6.75, 4.35, .28, .5, .28, .28, '#d9dbd6', 'METAL', { bottom: true }); near.box(s, 10.9, 2.6, .22, .22, .3, .3, '#d9dbd6', 'METAL', { bottom: true });
  base(n, []); far.quad(s, 0, -.2, s.L, 1.4, .03, green, 'METAL').quad(s, 2.7, 0, 3.4, 3.6, .04, green, 'METAL');
  return site([868, 3410], o);
}

/** Friendly Auto Tire & Muffler, Green Street (1762, 1763, Jun 2026): brick front block under a steep blue steel band on its two street sides,
 *  a second, plain brick block behind it from x 255.7 (laser). */
export function friendlyAuto() {
  const brick = '#8e432f', blue = '#6c92c2', cream = '#d9cfb8', dark = '#2c2c2c', g = grid([232.91, 3353.21], Math.atan2(3352.14 - 3353.21, 281.52 - 232.91));
  const o = rectShop(g, [0, 0, 22.7, 31], { eave: 4.6, wall: brick, wallMat: 'BRICK', roofColour: '#9b9d9c', roofMat: 'MEMBRANE', ov: 0, fascia: cream, holes: { w: [[.5, 4.3, 0, 3.35]], s: [[16.3, 18.5, 0, 3.1]] } });
  const rear = rectShop(g, [22.75, 0, 48.6, 31], { eave: 5.1, wall: brick, wallMat: 'BRICK', roofColour: '#a7a8a6', roofMat: 'MEMBRANE', ov: 0, fascia: '#6e3a2b', roof: { type: 'shed', high: 'w', top: 5.5 }, holes: { s: [[3.7, 6.7, 0, 3.4]] } });
  const { shell, near, faces: { w, s } } = o, n = rear.near, rs = rear.faces.s;
  // The band: from the wall head at 3.95 out over the walk, up to 6.5, mitred at the corner.
  shell.face([w.p(0, 3.95, .45), w.p(31.45, 3.95, .45), w.p(30, 6.5, -1), w.p(0, 6.5, -1)], blue, 'METALROOF', w.n).face([s.p(-.45, 3.95, .45), s.p(22.7, 3.95, .45), s.p(22.7, 6.5, -1), s.p(1, 6.5, -1)], blue, 'METALROOF', s.n);
  shell.face([w.p(0, 3.95, .45), w.p(0, 6.5, -1), w.p(0, 3.95, -1)], blue, 'METAL', w.t.map(v => -v)).face([s.p(22.7, 3.95, .45), s.p(22.7, 3.95, -1), s.p(22.7, 6.5, -1)], blue, 'METAL', s.t);
  near.box(w, 0, 3.8, 31.45, .16, .46, .46, cream, 'PLAIN', { bottom: true }).box(s, -.45, 3.8, 23.15, .16, .46, .46, cream, 'PLAIN', { bottom: true });
  near.box(w, 0, 6.44, 30, .1, -.96, .12, '#4f76a6').box(s, 1, 6.44, 21.7, .1, -.96, .12, '#4f76a6');
  near.face([w.p(31.45, 3.97, .47), w.p(31.25, 3.97, .47), w.p(29.85, 6.52, -.97), w.p(30, 6.52, -.97)], '#4f76a6', 'PLAIN', w.n);
  for (const [f, L] of [[w, 31], [s, 22.7]]) { let u = 0; for (const [a, b] of f === w ? [[.5, 4.3], [14.2, 15.5], [L, L]] : [[6, 7.3], [16.3, 18.5], [L, L]]) { near.quad(f, u, -.4, a - u, .72, .03, '#26334f'); u = b; } }
  // West front from the north: open bay, painted window, pale block entry under the green board, the two shop windows and their boards.
  bayRecess(near, w, .5, 3.8, 3.35, 6, '#37332f', '#8d8a80'); near.quad(w, .5, 2.95, 3.8, .4, -.12, '#d8d8d4', 'SECTIONAL_GARAGE');
  windowOn(near, w, 5.7, .3, 5.2, 2.05, dark, .16); letters(near, w, 6.2, 1.35, 2.2, .42, .08, 'FRIENDLY', '#e9e7df', 'italic 900 PXpx Georgia, serif'); letters(near, w, 6.2, .85, 1.6, .42, .08, 'AUTO', '#d9672f', 'italic 900 PXpx Georgia, serif');
  near.quad(w, 13, 0, 1.2, 2.6, .035, '#bdb7aa', 'BLOCK').quad(w, 15.5, 0, 1.1, 2.6, .035, '#bdb7aa', 'BLOCK').quad(w, 14.2, 2.15, 1.3, .45, .035, '#bdb7aa', 'BLOCK');
  plate(near, w, 14.2, 0, 1.3, 2.15, '#3b3d40', 'DOOR'); near.quad(w, 14.35, .2, 1, 1.8, .07, glass(.25), 'GLASS');
  boardOn(near, w, 12.4, 2.6, 4.1, 1.2, '#2f6d3c', ['FRIENDLY', 'AUTO TIRE', '& MUFFLER'], '#f0e6b8', .06, '#d8c98a'); // the number below the name is left off
  boardOn(near, w, 22, 2.72, 2.5, .95, '#1f45a0', [], '#f4f5f1', .06, '#16306f'); near.quad(w, 22.1, 2.95, .5, .5, .075, '#f2c12e'); letters(near, w, 22.72, 2.98, 1.68, .42, .075, 'AUTO CARE', '#f4f5f1');
  boardOn(near, w, 24.5, 2.72, 3.4, .95, '#e3a63a', ['FRIENDLY AUTO TIRE', '& MUFFLER'], '#26345c', .06, '#26345c');
  for (const [u, k] of [[19.2, 5], [25.7, 4.2]]) { windowOn(near, w, u, .32, k, 2.1, '#c9c9c4', .16); near.box(w, u + k / 2 - .04, .34, .08, 2.06, .085, .04, '#c9c9c4'); }
  // South side: the long faded board, notices, glass door, a second open bay.
  boardOn(near, s, 1.2, 2.75, 14.2, 1, '#6d8a5c', [], '#efeccb', .06, '#8b9a72'); letters(near, s, 1.5, 2.9, 13.6, .7, .075, 'FRIENDLY AUTO TIRE & MUFFLER', '#efeccb');
  for (const [u, y, k, h, c] of [[2.1, .95, 1.2, 1.7, '#7f8f6b'], [3.7, 1.65, 2.1, .85, '#7fb09a'], [9, .95, 1.4, 1.7, '#8c8d88'], [11.6, 1, 1.3, 1.6, '#a9b2b8'], [13.4, .8, 1.6, 1.8, '#7fa6d0']]) near.box(s, u, y, k, h, .05, .05, c).quad(s, u + .12, y + .12, k - .24, h - .24, .06, '#e6e7e1');
  plate(near, s, 6, 0, 1.3, 2.25, '#c9cbc8', 'DOOR'); near.quad(s, 6.15, .25, 1, 1.85, .07, glass(.25), 'GLASS');
  bayRecess(near, s, 16.3, 2.2, 3.1, 5, '#2b2926', '#5c4038'); near.box(s, 19.2, 0, 2, 1.35, 1.5, 1.1, '#3f4040', 'METAL');
  bayRecess(n, rs, 3.7, 3, 3.4, 5, '#2b2926', '#5c4038'); for (const u of [10, 15, 20]) windowOn(n, rs, u, 1.2, .8, 1.6, '#4b3a33', .2);
  return site([229.5, 3370], o, rear);
}

/** Community Press, Washington at Bryan (6083, 5173, 6216, Jun 2026; the metal hall from 1095, Jul 2023): painted block with the "Greetings from
 *  Chillicothe" wall to the north, a stepped and painted front to the east, brick to the south, and the grey steel hall down the slope behind. */
export function communityPress() {
  const buff = '#dcc6a2', cap = '#eee6d6', brick = '#9b4a35', steel = '#c9c6b9', bronze = '#3d3833', shopRoof = { roofColour: '#d3d2cb', roofMat: 'MEMBRANE', ov: 0, wall: buff, wallMat: 'BLOCK', fascia: cap };
  const main = hall([94.2, 1291.1], [126.7, 1291], 14.4, { ...shopRoof, eave: 5.35, roof: ridgeEast(6) });
  const wing = hall([96.2, 1281.2], [118.45, 1281.1], 9.95, { ...shopRoof, eave: 4.1, roof: { type: 'shed', high: 'e', top: 4.5 } });
  const link = hall([92.1, 1285], [96.25, 1284.95], 11.9, { ...shopRoof, eave: 3.3 });
  const shed = { wall: steel, roofColour: '#c7c8c3', fascia: bronze, rake: bronze, trim: bronze, ov: .12 };
  const back = hall([56.95, 1288.5], [86.05, 1288.3], 17.4, { ...shed, eave: 4, roof: ridgeEast(4.75) });
  const tail = hall([86.1, 1296.85], [94.2, 1296.8], 8.8, { ...shed, eave: 4.05, roof: { type: 'shed', high: 'n', top: 4.7 } });
  const { shell, near, far, faces: { s, e, n } } = main, g = wing.near, wn = wing.faces.n, we = wing.faces.e;
  // Stepped front with its painted lettering and streaks.
  shell.box(e, 0, -1, 14.4, 6.7, .06, .35, buff, 'BLOCK', { back: true }).box(e, 1.6, 5.7, 11.2, .45, .06, .35, buff, 'BLOCK', { back: true }).box(e, 3.2, 6.15, 8, .45, .06, .35, buff, 'BLOCK', { back: true });
  for (const [u, y, k] of [[0, 5.68, 1.6], [12.8, 5.68, 1.6], [1.6, 6.13, 1.6], [11.2, 6.13, 1.6], [3.2, 6.58, 8]]) near.box(e, u, y, k, .08, .1, .43, cap, 'PLAIN', { back: true });
  near.label(e, .05, -.35, 14.3, 5.95, .08, 'Community Press front', '#ffffff', { mural: true, drawLettering: pressFront });
  // South side: red brick over a pale coping, a row of small glass-block windows, downpipes; coolers on the roof.
  for (const q of [near, far]) q.quad(s, 0, -1, s.L, 6.3, .03, brick, 'BRICK'); near.box(s, 0, 5.22, s.L, .16, .1, .1, cap);
  for (const x of [99, 104, 109, 114, 119, 124]) { const u = x - 94.7; windowOn(near, s, u, 2.65, 1, .72, '#e9e8e2', .6); near.box(s, u + .47, 2.68, .06, .66, .09, .03, '#e9e8e2').box(s, u + .03, 2.98, .94, .06, .09, .03, '#e9e8e2'); }
  for (const u of [7.4, 13.2, 28.6]) pipe(near, s, u, 5.2, '#7a3b2c'); for (const [u, k] of [[9.6, 1.9], [16.6, 2.1], [27, .9]]) near.box(s, u, 5.35, k, 1.05, -2.6, 1.2, '#b4b2a8', 'METAL');
  for (const u of [1.3, 5.7]) windowOn(near, n, u, 2.6, .9, .7, '#8d8a80', .2);
  // Entrance side of the lower wing, u from the inner corner: shop window over a stoop with a rail, small window, glass door, the shop's board over a planter.
  windowOn(g, we, 1.5, 1.5, 2.1, 1.85, '#33363a', .14); windowOn(g, we, 4.9, 1.35, .65, .95, '#4a4c4d', .16); plate(g, we, 6.4, .1, .98, 2.15, '#5b5e60', 'DOOR'); g.quad(we, 6.52, .25, .74, 1.85, .07, glass(.2), 'GLASS'); plate(g, we, 6.4, 2.3, .98, .38, '#a9a08c');
  g.box(we, .1, -.6, 3.9, 1.2, 1.3, 1.3, '#cfcac0', 'CONCRETE'); for (const u of [.2, 1.5, 2.8, 4]) g.box(we, u, .6, .05, .95, 1.25, .05, '#2b2c2e', 'METAL'); g.box(we, .2, 1.5, 3.85, .05, 1.25, .05, '#2b2c2e', 'METAL');
  for (const [f, u, y, k, h] of [[we, 7.85, .95, 1.7, 1.75], [wn, .85, .75, 2.05, 1.75]]) {
    plate(g, f, u, y, k, h, '#f1f2ef'); letters(g, f, u + .08, y + h - .3, k - .16, .22, .07, 'COMMUNITY PRESS, INC.', '#2a2d33');
    const at = [u + k * .24, y + h * .48], ring = r => Array.from({ length: 12 }, (_, i) => f.p(at[0] + r * Math.cos(i * Math.PI / 6), at[1] + r * Math.sin(i * Math.PI / 6), .07 + (.45 - r) * .02));
    g.face(ring(.36), '#22252b', 'PLAIN', f.n).face(ring(.27), '#f1f2ef', 'PLAIN', f.n);
    for (const [i, c] of [[0, '#d23b7c'], [1, '#e8c832'], [2, '#3a9fd6'], [3, '#2d3f9a']]) g.quad(f, at[0] - .13 + (i % 2) * .13, at[1] - .13 + (i > 1) * .13, .12, .12, .08, c);
    ['#4a9fd8', '#8f5fb0', '#d9508c', '#e2a13a', '#7ab04c', '#38557f'].forEach((c, i) => g.quad(f, u + k * .5, y + h - .52 - i * .19, k * .46, .13, .07, c));
    g.box(f, u - .05, y - .3, k + .1, .26, .3, .3, '#a9774a', 'WOOD').box(f, u, y - .06, k, .16, .26, .22, '#5d8a45', 'LEAF');
  }
  // The postcard wall: 17.6 m of teal, the word starting out on the bare block.
  g.label(wn, 3.45, .05, 18.45, 4, .05, 'Greetings from Chillicothe', '#ffffff', { mural: true, drawLettering: greetings }); wing.far.quad(wn, 4.3, .05, 17.6, 4, .03, '#3a8775').quad(wn, 3.6, .5, 15.5, 2.6, .05, '#8a8478');
  for (const u of [5.3, 13.2]) g.box(wn, u, 4.12, .25, .2, .2, .2, '#3a3a38', 'METAL', { bottom: true });
  // The hall's tan skirt; at the west end the block retaining wall with its bed of shrubs.
  for (const f of [back.faces.w, back.faces.n, tail.faces.s, back.faces.s]) for (const q of [back.near, back.far]) q.quad(f, 0, -1.2, f.L, 2, .03, '#b9a58a', 'METAL');
  const y = back.near, stone = ['#8d7f73', '#9b8d7f']; y.prism([[50.6, 1287], [54, 1287], [54, 1311], [50.6, 1311]], -2.2, -.12, stone[0], 'BLOCK').prism([[50.45, 1286.9], [50.95, 1286.9], [50.95, 1311.1], [50.45, 1311.1]], -.12, -.02, stone[1], 'BLOCK');
  [[52.6, 1289.4, 1.2, 1], [54.6, 1289.8, 1, 1.3], [54.6, 1293, .95, 1.2], [52.8, 1295, 1.25, .95], [54.7, 1298, 1.1, 1.7], [52.7, 1300.6, 1.2, 1.1], [54.6, 1303.2, 1.2, 1.5], [52.7, 1306.4, 1.3, 1], [54.2, 1309, 1.1, 1.1]].forEach(([x, z, r, h], i) => shrub(y, [x, z], r, h, ['#4f6b38', '#3f5a33', '#5d7340'][i % 3]));
  return site([121.5, 1289.6], main, wing, link, back, tail);
}

/** The small storage hall behind the blue rows on Washington Street (5950, Jul 2023): cream steel, blue roof, skirt and corners; doors to the north. */
export function blueStorage() {
  const cream = '#e4dcc6', blue = '#26477f', o = hall([62.55, 2494.08], [94.12, 2490.09], 8.49, { eave: 2.85, wall: cream, roofColour: '#5276a1', fascia: blue, rake: blue, trim: blue, ov: .15, below: -2, roof: ridgeEast(4.2) }), { near, far, faces: { n, s, e, w } } = o;
  for (const f of [e, w, s]) for (const g of [near, far]) g.quad(f, 0, -2, f.L, 2.95, .03, blue, 'METAL'); for (const g of [near, far]) g.quad(n, 0, -2, n.L, 2.05, .03, blue, 'METAL');
  const step = (n.L - .5) / 10; for (let i = 0; i < 10; i++) { near.quad(n, .35 + i * step, .05, step - .2, 2.3, .06, '#eceae4', 'ROLL_UP'); near.box(n, .3 + i * step, 2.35, step - .1, .08, .08, .08, cream); near.box(n, .25 + i * step, .05, .1, 2.35, .09, .09, cream); }
  for (const f of [e, w]) for (const u of [.2, 4.2, 8.1]) near.box(f, u, -1, .14, 1.9, .9, .14, '#d5a042', 'METAL');
  return site([92, 2492], o);
}

/** Rows as in photo-halls.js. */
export const PHOTO_SHOPS = [
  [378208713, 'Polk Street', [60.22, 1348.13], [1103, 1101], 'polk-drive-in', polkDriveIn, 75, 'commercial'],
  [543097480, 'Washington Street', [137.5, 1239.6], [6083, 5173, 6216, 1095], 'community-press', communityPress, 75, 'commercial'],
  [615239977, 'Graves Street', [102.19, 3272.8], [5188], 'lee-machine-shop', leeMachineShop, 75, 'industrial'],
  [1066146741, 'Green Street', [206.51, 3390.84], [1762, 1763], 'friendly-auto', friendlyAuto, 75, 'commercial'],
  [823001474, 'Madison Street', [43.5, 2449.73], [5950], 'blue-storage', blueStorage, 75, 'industrial'],
  [810000032, 'McCormick Street', [852.12, 3455.58], [1815], 'secure-storage', secureStorage, 75, 'industrial'],
];
