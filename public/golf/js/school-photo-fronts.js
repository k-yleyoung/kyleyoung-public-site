// The old school blocks west of downtown, May and June 2026: the gymnasium and shop wing on Third Street (0741, 0742,
// 4873), the two-storey classroom block east of it (4550, 4873) and the Dickinson Street school (4951, 0057, 0058).
// Site kit; ids are listed in landmark-business-fronts.js. Heights are metres above the ground at `floorAt`.
import { frame, group, glass } from './corridor-photo-fronts.js';

const ring = ([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const kit = () => ({ both: group(), near: group({ near: true }), far: group({ far: true }) });
/** Flat-roofed brick block with a metal edge; `sides` leaves out walls that stand against a neighbour. */
function block({ both, near }, r, y0, top, colour, { edge = '#d9d8d2', roof = '#b9b7af', plinth = null, skip = '' } = {}) {
  const [x0, z0, x1, z1] = r, f = { s: frame([x0, z1], [x1, z1]), n: frame([x1, z0], [x0, z0]), w: frame([x0, z0], [x0, z1]), e: frame([x1, z1], [x1, z0]) };
  both.slab(ring(r), top, roof, 'MEMBRANE');
  for (const k in f) if (!skip.includes(k)) {
    both.quad(f[k], 0, y0, f[k].L, top - y0, 0, colour, 'BRICK');
    near.box(f[k], -.04, top - .16, f[k].L + .08, .22, .05, .25, edge, 'PLAIN');
    if (plinth) near.quad(f[k], 0, y0, f[k].L, plinth - y0, .02, '#b9b3a6', 'CONCRETE');
  }
  return f;
}
const close = ({ both, near, far }, floorAt) => ({ floorAt, step: 0, groups: [both, near, far].map(g => g.data()) });
/** A band of tall classroom sashes: pale blinds behind dark panes in white frames. */
function ribbon(g, f, u, y, w, h, panes, { back = '#e6e5df', pane = [0, 0, .2] } = {}) {
  g.quad(f, u, y, w, h, .03, back);
  const each = (w - .1) / panes; for (let i = 0; i < panes; i++) g.quad(f, u + .1 + i * each, y + .1, each - .1, h - .2, .045, pane, 'GLASS');
}

export function thirdStreetGym() {
  const k = kit(), { both, near, far } = k, tan = '#b98a68', brown = '#8f5641', rust = '#a06a55', board = '#96705a';
  // Gymnasium: rust-painted ribbed panels to 9 m, a dark joint at 3 m, brown downpipes and two pairs of red doors.
  const gym = [-780.7, 1489.4, -744.8, 1539], G = { s: frame([gym[0], gym[3]], [gym[2], gym[3]]), n: frame([gym[2], gym[1]], [gym[0], gym[1]]), w: frame([gym[0], gym[1]], [gym[0], gym[3]]), e: frame([gym[2], gym[3]], [gym[2], gym[1]]) };
  both.slab(ring(gym), 9.05, '#a9a59d', 'MEMBRANE');
  for (const q in G) {
    const f = G[q]; both.quad(f, 0, -.7, f.L, 9.75, 0, q === 'n' ? '#7d5c50' : rust, 'METAL');
    near.box(f, -.05, 8.9, f.L + .1, .2, .06, .2, '#7a5546', 'PLAIN').quad(f, 0, 2.95, f.L, .14, .03, '#5d3527');
    for (let u = 6; u < f.L - 2; u += 6.05) near.quad(f, u, -.6, .06, 9.5, .02, '#8d4d38');
  }
  for (const z of [1500, 1514, 1528, 1538.3]) near.box(G.w, z - gym[1], -.2, .16, 9, .16, .16, '#5e4335', 'PLAIN');
  for (const [z, n] of [[1499.1, 3.2], [1528.4, 2.9]]) { const u = z - gym[1]; near.quad(G.w, u - .1, -.1, n + .2, 2.85, .03, '#7d2f2b').quad(G.w, u, -.1, n / 2 - .03, 2.75, .05, '#c0474b', 'DOOR').quad(G.w, u + n / 2 + .03, -.1, n / 2 - .03, 2.75, .05, '#c0474b', 'DOOR'); far.quad(G.w, u, -.1, n, 2.75, .05, '#c0474b'); }
  for (let i = 0; i < 9; i++) near.quad(G.w, 13.4 + i * 2.6, .1, .05, .95, 1.6, '#c0474b'); near.quad(G.w, 13.4, 1, 21, .06, 1.6, '#c0474b').quad(G.w, 13.4, .5, 21, .05, 1.6, '#c0474b');
  // Shop wing: tan painted brick with a stepped parapet, boarded lights and a low lavatory block in front.
  const shop = block(k, [-784.6, 1467.6, -757.5, 1489.4], -.5, 4.3, tan, { edge: '#8b7a6c', skip: 'nse' }), w = shop.w, at = z => z - 1467.6;
  both.quad(frame([-757.5, 1467.6], [-784.6, 1467.6]), 0, -.5, 27.1, 4.8, 0, brown, 'BRICK').quad(frame([-784.6, 1489.4], [-780.7, 1489.4]), 0, -.5, 3.9, 4.8, 0, tan, 'BRICK').box(w, at(1469.2), 4.3, 14.8, .42, .01, .3, tan, 'BRICK', { back: true });
  near.box(w, at(1469.2) - .04, 4.7, 14.9, .09, .05, .4, '#7f6d60', 'PLAIN');
  near.quad(w, at(1468.6), .75, 1, 2.1, .03, board, 'WOOD').quad(w, at(1470.5), .2, 2.6, 2.1, .02, '#c49a78').quad(w, at(1474), 0, 1.2, 2.05, .04, board, 'WOOD').quad(w, at(1474), 2.12, 1.2, 1.05, .03, board, 'WOOD').quad(w, at(1475.8), .2, 1.4, 2.1, .02, '#c49a78').quad(w, at(1477.3), 0, .95, 2.05, .04, '#e6e6e2', 'DOOR');
  const low = [-787.2, 1478.6, -784.6, 1484.2]; both.walls(ring(low), -.6, 2.6, tan, 'BRICK').slab(ring([low[0] - .25, low[1] - .25, low[2], low[3] + .25]), 2.72, '#6b625b', 'MEMBRANE'); const lf = frame([low[0], low[1]], [low[0], low[3]]);
  near.box(lf, -.25, 2.56, lf.L + .5, .17, .26, .3, '#5a514a', 'PLAIN'); for (const [u, vent] of [[.45, 0], [1.4, 1], [2.1, 0], [3.35, 0], [4.15, 1], [4.75, 0]]) near.quad(lf, u, 2.02, .5, vent ? .46 : .3, .03, vent ? '#a08468' : '#47625e', vent ? 'LOUVER' : 'PLAIN');
  // Long low range along Third Street, its windows bricked up under a metal edge, and the plain rooms behind it.
  block(k, [-757.5, 1464.4, -726.4, 1525.4], -.5, 4, brown, { edge: '#a9aca8', roof: '#d5d5cf', skip: 'w' }); block(k, [-726.4, 1460, -720.4, 1508.2], -.5, 4.2, brown, { edge: '#a9aca8', roof: '#d5d5cf' });
  for (const [q, from, to] of [[frame([-757.5, 1467.6], [-784.6, 1467.6]), 2.4, 26], [frame([-726.4, 1464.4], [-757.5, 1464.4]), 3, 30], [frame([-720.4, 1508.2], [-720.4, 1460]), 3, 46]]) for (let u = from; u < to; u += 4.7) near.quad(q, u, .75, 1.25, 2, .03, '#6f4a3c').quad(q, u - .08, .66, 1.41, .1, .05, '#a08c7c', 'CONCRETE');
  return close(k, [-792, 1490]);
}

export function classroomBlock() {
  const k = kit(), { both, near, far } = k, brick = '#8f5847', white = '#e9eae6', dark = '#3d4a57';
  // Two floors: brick ends and east wall, a west front of white panels and dark ribbons.
  const e = block(k, [-615.6, 1476.4, -595.6, 1534.2], -.6, 6.7, brick, { edge: '#8d8982', plinth: .15 });
  for (let u = 1.2; u < 54; u += 8.1) { ribbon(near, e.e, u, .3, 7.2, 1.85, 5); ribbon(near, e.e, u, 3.6, 7.2, 2.1, 5); }
  far.quad(e.e, 1.2, .3, 55, 1.85, .03, '#6e7a84').quad(e.e, 1.2, 3.6, 55, 2.1, .03, '#6e7a84');
  // Stair wall at the north end: a tall white grid of patterned lights (4550).
  const nu = -595.6 + 611, nw = 13.2; both.quad(e.n, nu - nw, 3.1, nw, 3.2, .03, white);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) near.quad(e.n, nu - nw + .12 + i * 1.46, 3.2 + j * .77, 1.32, .65, .045, (i + j) % 3 ? ['#7c93a6', '#b7a6a4', '#54708a'][(i * 2 + j) % 3] : '#c9b1ae');
  both.quad(e.w, 0, -.6, e.w.L, 7.3, .02, white); for (const y of [.75, 4]) { far.quad(e.w, 1, y, 53, 1.7, .04, dark); near.quad(e.w, 1, y, 53, 1.7, .035, dark); for (let u = 1; u < 53.5; u += 1.77) near.quad(e.w, u + .06, y + .08, 1.63, 1.54, .05, [0, 0, .16], 'GLASS'); }
  near.quad(e.w, 54.8, -.3, 2.4, 2.7, .04, '#33383b').quad(e.w, 55, -.2, .95, 2.35, .06, glass(.15), 'GLASS').quad(e.w, 56.05, -.2, .95, 2.35, .06, glass(.15), 'GLASS'); for (const z of [1486, 1500, 1514, 1526]) near.prism(ring([-608, z, -604, z + 3]), 6.7, 7.7, '#d9dbd9', 'METAL');
  // Assembly room and offices to the west, brick under a white canopy line.
  const m = block(k, [-643.2, 1464.2, -621, 1497.4], -.6, 5.6, brick, { edge: '#8d8982', skip: 's' }); both.box(m.e, 24, 5.6, 9.2, .65, .01, .4, brick, 'BRICK', { back: true });
  near.box(m.e, 14, 2.75, 19.2, .5, .5, .5, '#dedfda', 'PLAIN', { bottom: true }).quad(m.e, 26, 0, 1.3, 2.15, .03, '#ecece8', 'DOOR').quad(m.e, 28.2, .1, 2.2, 1.4, .03, '#ecece8').quad(m.e, 28.3, .2, .95, 1.2, .045, [0, 0, .16], 'GLASS').quad(m.e, 29.35, .2, .95, 1.2, .045, [0, 0, .16], 'GLASS');
  const o = block(k, [-659, 1463.2, -643.2, 1516.8], -.6, 4.4, brick, { edge: '#c9c8c1', skip: 'e' }), q = block(k, [-643.2, 1497.4, -620.9, 1516.2], -.6, 4.4, brick, { edge: '#c9c8c1', skip: 'wn' });
  for (const [f, us] of [[o.w, [4, 11, 18, 25, 32, 39, 46]], [o.s, [3, 8.5]], [q.s, [3, 8.5, 14]], [o.n, [4, 10]], [m.n, [3, 9, 15]]]) for (const u of us) ribbon(near, f, u, 1, 2.2, 1.7, 2);
  return close(k, [-590, 1476]);
}

export function dickinsonSchool() {
  const k = kit(), { both, near, far } = k, brick = '#8d5140', red = '#a35a41', coal = '#565a61', white = '#e8e8e2';
  // Two-storey classroom wing: six bays of tall sashes between brick piers; the end wall is painted charcoal.
  const a = block(k, [-389.4, 1373.4, -367.1, 1427], -.5, 6.4, brick, { edge: '#8b847c', plinth: .35 });
  both.quad(a.n, 9.6, -.5, 11.2, 6.9, .02, coal, 'BRICK'); near.quad(a.n, 11.2, 4.2, .9, 1.7, .04, '#2b2e33');
  for (let i = 0; i < 6; i++) {
    const u = 1.1 + i * 8.75; for (const y of [1.3, 4.15]) { ribbon(near, a.w, u, y, 7.4, 1.72, 6); for (let j = 0; j < 6; j++) if ((i * 5 + j * 3 + (y > 2)) % 7) near.quad(a.w, u + .12 + j * 1.217, y + .5, 1.09, 1.1, .055, '#bfc3bb'); } // drawn blinds
    near.box(a.w, u + 7.65, .3, .85, 5.6, .06, .06, '#d8d4cc', 'BRICK').box(a.w, u - .2, 3.42, 7.8, .16, .35, .35, '#c9c5bb', 'CONCRETE', { bottom: true });
    if (i > 1) for (const y of [1.3, 4.15]) ribbon(near, a.e, a.e.L - 8 - i * 8.3, y, 7.2, 1.72, 6);
  }
  for (const f of [a.w, a.e]) for (const y of [1.3, 4.15]) far.quad(f, f === a.e ? 1 : 1.1, y, f === a.e ? 40 : 51.5, 1.72, .03, '#a9aba5');
  // Hall at the back and the one-storey room on the south corner (0057, 0058).
  block(k, [-384.8, 1427, -361.2, 1441], -.5, 6.5, brick, { edge: '#b9b4aa', skip: 'n' });
  const c = block(k, [-388.8, 1439.6, -368.4, 1450.4], -.6, 4.15, red, { edge: '#e4e2da', plinth: .75 }); ribbon(near, c.w, 4.8, 1.7, 4.9, 2.05, 4, { pane: [0, 0, .1] }); near.box(c.s, .1, .7, .12, 3.4, .14, .14, '#d9d7d0', 'PLAIN').box(c.s, c.s.L - .2, .7, .12, 3.4, .14, .14, '#d9d7d0', 'PLAIN').prism(ring([-376, 1444, -372.5, 1447]), 4.15, 5, '#cfcdc6', 'METAL');
  // Glazed lobby on the corner under a thin white canopy, a low charcoal gable behind it.
  const hall = [-374.6, 1365.9, -351.2, 1378.9], H = { w: frame([hall[0], hall[1]], [hall[0], hall[3]]), e: frame([hall[2], hall[3]], [hall[2], hall[1]]), n: frame([hall[2], hall[1]], [hall[0], hall[1]]), s: frame([hall[0], hall[3]], [hall[2], hall[3]]) };
  for (const f of [H.n, H.s]) { both.quad(f, 0, -.5, f.L, 4.6, 0, f === H.n ? coal : brick, 'BRICK').face([f.p(-.5, 4, .6), f.p(f.L + .5, 4, .6), f.p(f.L + .5, 5.5, -6.5), f.p(-.5, 5.5, -6.5)], '#c4c3bc', 'MEMBRANE', [0, 1, 0]); near.box(f, -.5, 3.9, f.L + 1, .2, .62, .1, white, 'PLAIN'); }
  for (const f of [H.w, H.e]) { both.quad(f, 0, -.5, f.L, 4.6, 0, coal, 'BRICK').face([f.p(0, 4.1, 0), f.p(f.L, 4.1, 0), f.p(f.L / 2, 5.45, 0)], coal, 'BRICK', f.n); for (const [u, v, y, t] of [[-.6, f.L / 2, 3.98, 5.5], [f.L / 2, f.L + .6, 5.5, 3.98]]) near.face([f.p(u, y - .2, .5), f.p(v, t - .2, .5), f.p(v, t, .5), f.p(u, y, .5)], white, 'PLAIN', f.n); }
  const g = frame([-376.7, 1366], [-376.7, 1373.4]); both.prism(ring([-376.7, 1366, -374.6, 1373.4]), -.5, 3.3, '#3b4148', 'PLAIN'); near.box(g, -.6, 3.3, g.L + .7, .3, .8, 3.2, white, 'PLAIN', { bottom: true }).quad(g, 0, -.4, g.L, 3.75, .02, white);
  for (let i = 0; i < 5; i++) { const u = .1 + i * 1.46, door = i > 0 && i < 4; near.quad(g, u, 2.2, 1.36, 1, .04, [0, 0, .1], 'GLASS').quad(g, u, door ? 0 : .5, 1.36, door ? 2.1 : 1.6, .04, i === 2 ? '#8f2f37' : [0, 0, .08], i === 2 ? 'DOOR' : 'GLASS'); }
  const b = block(k, [-363, 1378.9, -348.8, 1387.7], -.5, 4, brick, { edge: '#e4e2da', skip: 'n' }); ribbon(near, b.e, 1.5, 1, 5.5, 1.8, 4); ribbon(near, b.s, 3, 1, 6, 1.8, 4);
  return close(k, [-392, 1388]);
}

/** Field School on Tenth Street: a gabled brick hall with its name in white letters, and the long classroom range south of it (2373, 0132, 0133, 2654). */
export function fieldSchool() {
  const k = kit(), { both, near, far } = k, brick = '#94634b', roof = '#9a8371', white = '#e6e6e0';
  const hall = [757.5, 1132.9, 793.9, 1145.9], H = { e: frame([hall[2], hall[3]], [hall[2], hall[1]]), w: frame([hall[0], hall[1]], [hall[0], hall[3]]), n: frame([hall[2], hall[1]], [hall[0], hall[1]]), s: frame([hall[0], hall[3]], [hall[2], hall[3]]) };
  for (const f of [H.n, H.s]) {
    both.quad(f, 0, -.6, f.L, 4.4, 0, brick, 'BRICK').face([f.p(-.35, 3.65, .45), f.p(f.L + .35, 3.65, .45), f.p(f.L + .35, 5.4, -6.5), f.p(-.35, 5.4, -6.5)], roof, 'SHINGLE', [f.n[0], 3.5, f.n[2]]);
    near.box(f, -.35, 3.48, f.L + .7, .2, .48, .1, white, 'PLAIN');
  }
  for (const f of [H.e, H.w]) {
    both.quad(f, 0, -.6, f.L, 4.4, 0, brick, 'BRICK').face([f.p(0, 3.8, 0), f.p(f.L, 3.8, 0), f.p(f.L / 2, 5.4, 0)], brick, 'BRICK', f.n);
    for (const [u, v, y, t] of [[-.45, f.L / 2, 3.68, 5.42], [f.L / 2, f.L + .45, 5.42, 3.68]]) near.face([f.p(u, y - .2, .36), f.p(v, t - .2, .36), f.p(v, t, .36), f.p(u, y, .36)], white, 'PLAIN', f.n);
  }
  near.label(H.e, 5.1, 3.1, 3.4, .46, .05, 'FIELD SCHOOL', '#f3f2ec', { drawLettering(g, w, h) {
    g.font = `800 ${h}px Arial, Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f3f2ec'; const k = w / Math.max(1, g.measureText('FIELD SCHOOL').width);
    g.save(); g.translate(w / 2, h * .54); g.scale(k, 1); g.fillText('FIELD SCHOOL', 0, 0); g.restore();
  } }).quad(H.e, 10.1, 2.8, 1.75, .75, .03, '#74342c');
  near.box(H.n, .05, -.3, .1, 4, .12, .12, white, 'PLAIN').box(H.n, 23.2, -.3, .12, 4, .13, .13, white, 'PLAIN');
  for (const u of [6.1, 12.2, 18.3, 24.4, 30.5]) ribbon(near, H.n, u, 2.05, 2.7, 1.2, 4, { pane: [0, 0, .1] });
  // Classrooms: nearly all sash above a low brick wall, one white-edged flat roof.
  const rooms = block(k, [764.2, 1149.9, 789.3, 1213.1], -.5, 3.6, brick, { edge: white, roof: '#8d8b86' }), east = rooms.e, at = z => 1213.1 - z;
  for (const z of [1211, 1203.5, 1196, 1188.6, 1181.2, 1173.8, 1166.6]) { near.quad(east, at(z), 1.25, 6.8, 2.15, .03, white); for (let i = 0; i < 6; i++) near.quad(east, at(z) + .1 + i * 1.12, 1.33, 1, 1.98, .045, [0, 0, .12], 'GLASS').quad(east, at(z) + .1 + i * 1.12, 2, 1, .06, .055, white).quad(east, at(z) + .1 + i * 1.12, 2.68, 1, .06, .055, white); }
  far.quad(east, at(1211), 1.25, 51, 2.15, .03, '#8f9893');
  for (const z of [1196.45, 1181.6, 1166.9]) near.box(east, at(z), -.3, .1, 3.8, .16, .16, '#dadbd6', 'PLAIN');
  for (let u = 3; u < 60; u += 7.4) ribbon(near, rooms.w, u, 1.25, 6.2, 2.1, 5); near.quad(east, at(1159.8), 1.2, 1.9, 1.5, .03, white).quad(east, at(1159.7), 1.3, 1.7, 1.3, .045, [0, 0, .12], 'GLASS');
  // Entry between the two under a white canopy, and the west rooms.
  both.walls(ring([757, 1145.9, 789.3, 1150.1]), -.5, 3.3, brick, 'BRICK').slab(ring([757, 1145.9, 789.3, 1150.1]), 3.3, '#8d8b86', 'MEMBRANE'); const e = frame([789.35, 1156.6], [789.35, 1146]);
  near.box(frame([793.6, 1157.4], [793.6, 1146]), 0, 2.75, 11.4, .3, 0, 4.3, white, 'PLAIN', { bottom: true }).quad(e, .1, 0, 10.2, 2.7, .03, '#b9b5ab').box(e, 6.4, 0, .5, 2.75, 4, .5, '#b23a34', 'PLAIN'); for (let i = 0; i < 6; i++) near.quad(e, .25 + i * 1.65, .1, 1.5, 2.5, .05, i === 2 || i === 3 ? '#7f3230' : [0, 0, .1], i === 2 || i === 3 ? 'DOOR' : 'GLASS');
  for (const z of [1147.2, 1156.6]) near.post(793.2, z, .12, 0, 2.75, white);
  const wing = block(k, [728.2, 1136, 757.5, 1160.2], -.5, 3.6, brick, { edge: white, roof: '#8d8b86', skip: 'e' }); for (const [f, n] of [[wing.n, 4], [wing.s, 4], [wing.w, 3]]) for (let i = 0; i < n; i++) ribbon(near, f, 1 + i * 7.2, 1.25, 6, 2.1, 5);
  // Flagpole and the low board by the walk.
  near.post(798.2, 1141.6, .1, -.4, 9.6, '#c9ccc9', 'METAL'); const b = frame([798.6, 1147], [797.2, 1144.6]); near.box(b, 0, .55, b.L, 1.25, .06, .12, '#e4e3dc', 'PLAIN', { back: true }).quad(b, .15, .7, b.L - .3, .95, .075, '#b9bdb2'); for (const u of [.1, b.L - .2]) near.box(b, u, -.4, .1, 1, .04, .08, '#77756e', 'METAL', { back: true });
  return close(k, [796, 1139]);
}
