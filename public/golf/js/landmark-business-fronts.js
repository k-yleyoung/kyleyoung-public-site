// Businesses, halls and huts that had no fit of their own, drawn whole from the newest street photo of each with the
// site kit of corridor-photo-fronts.js (industrialSite, district 'street-view'). Photo numbers are on every site.
// The measured outline, front, door and venue fields stay, so collision, jobs and ownership are untouched.
import { frame, group, windowOn, doorOn, overheadOn, fpost, site, glass, wallPoly } from './corridor-photo-fronts.js';

const UP = [0, 1, 0];
/** Lettering stretched to fill its board, as the wide block capitals on the photographed boards are. */
const wide = (weight = '900', family = 'Arial, Helvetica, sans-serif') => ({ drawLettering(g, w, h, text = this.text) {
  g.font = `${weight} ${h * .98}px ${family}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = this.ink;
  const k = w / Math.max(1, g.measureText(text).width); g.save(); g.translate(w / 2, h * .54); g.scale(k, 1); g.fillText(text, 0, 0); g.restore();
} });
/** Ribbed steel half-cylinder over the outline's long axis, with flat end walls. */
function quonset(poly, rise, { wall = '#c9cccb', ribs = '#aeb3b3', end = '#bfc3c2', door = '#8e9494' } = {}) {
  const long = Math.hypot(poly[1][0] - poly[0][0], poly[1][1] - poly[0][1]) >= Math.hypot(poly[2][0] - poly[1][0], poly[2][1] - poly[1][1]);
  const [a, b, c, d] = long ? poly : [poly[1], poly[2], poly[3], poly[0]];
  const shell = group(), near = group({ near: true }), far = group({ far: true });
  const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const cross = (s, k, n) => { const t = (k * Math.PI) / n, [x, z] = mix(mix(a, b, s), mix(d, c, s), .5 - .5 * Math.cos(t)); return [x, rise * Math.sin(t) - (k % n ? 0 : .6), z]; };
  const mid = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
  const skin = (grp, bays, n) => {
    for (let i = 0; i < bays; i++) for (let k = 0; k < n; k++) {
      const q = [cross(i / bays, k, n), cross((i + 1) / bays, k, n), cross((i + 1) / bays, k + 1, n), cross(i / bays, k + 1, n)];
      const m = q.reduce((s, p) => [s[0] + p[0] / 4, s[1] + p[1] / 4, s[2] + p[2] / 4], [0, 0, 0]);
      grp.face(q, i % 2 ? ribs : wall, 'METALROOF', [m[0] - mid[0], Math.max(.2, m[1]), m[2] - mid[1]]);
    }
  };
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  skin(near, Math.min(24, Math.round(L / 1.2)), 8); skin(far, 1, 5);
  for (const s of [0, 1]) {
    const out = s ? [b[0] - a[0], 0, b[1] - a[1]] : [a[0] - b[0], 0, a[1] - b[1]];
    shell.face(Array.from({ length: 9 }, (_, k) => cross(s, k, 8)), end, 'METAL', out);
    const f = s ? frame(c, b) : frame(a, d), w = Math.min(3, f.L * .4);
    const g = f.n[0] * out[0] + f.n[2] * out[2] > 0 ? f : frame(f.b, f.a);
    near.quad(g, g.L / 2 - w / 2, 0, w, rise * .62, .05, door, 'METAL');
  }
  return { shell, far, near };
}

/** Walls and flat roof of an outline: whole from afar, the same box up close. */
function block(poly, y0, y1, wall, mat, roof, lip = .25) {
  const shell = group();
  shell.walls(poly, y0, y1 + lip, wall, mat); shell.slab(poly, y1, roof, 'MEMBRANE');
  return shell;
}

// Jackson Street west of Elm (4558): one shopfront across two outlines (485216769 and 1009731876). Red-brown brick under
// a shallow arched parapet with a white-edged coping, a white oval, a navy board between white mouldings, and two
// three-light show windows either side of a deep dark doorway. The body behind each outline keeps its own height.
const JACKSON = { a: [315.2, 1756.72], b: [302.03, 1756.72] };
function jacksonArch() {
  const f = frame(JACKSON.a, JACKSON.b), L = f.L, brick = '#7d4336', shell = group(), near = group({ near: true }), far = group({ far: true });
  const body = block([[302.03, 1757.0], [308.33, 1757.0], [308.35, 1790.18], [302.06, 1790.23]], -.6, 4.9, brick, 'BRICK', '#b9b6af');
  const top = (u) => 6.75 + 1.05 * Math.max(0, 1 - ((u - L / 2) / (L * .4)) ** 2), n = 14;
  for (let i = 0; i < n; i++) {
    const u = (i * L) / n, v = ((i + 1) * L) / n;
    wallPoly(shell, f, [[u, 4.3], [v, 4.3], [v, top(v)], [u, top(u)]], brick, 'BRICK', .02);
    const back = [[v, 4.3], [u, 4.3], [u, top(u)], [v, top(v)]].map(([x, y]) => f.p(x, y, -.32));
    shell.face(back, brick, 'BRICK', f.n.map(x => -x));
    shell.face([f.p(u, top(u), .06), f.p(v, top(v), .06), f.p(v, top(v), -.34), f.p(u, top(u), -.34)], '#d8d3c6', 'STONE', UP);
    near.face([f.p(u, top(u) - .14, .06), f.p(v, top(v) - .14, .06), f.p(v, top(v), .06), f.p(u, top(u), .06)], '#d8d3c6', 'STONE');
  }
  far.quad(f, 0, -.6, L, 4.95, .02, '#4a3a38', 'PLAIN');
  shell.quad(f, .15, 3.12, L - .3, 1.12, .1, '#27375c');
  shell.face(Array.from({ length: 16 }, (_, i) => f.p(L / 2 + .95 * Math.cos((i * Math.PI) / 8), 5.7 + .95 * Math.sin((i * Math.PI) / 8), .06)), '#e6ebf0', 'PLAIN', f.n);
  near.box(f, .08, 4.18, L - .16, .16, .2, .2, '#e3e4e2'); near.box(f, .08, 3.02, L - .16, .14, .2, .2, '#e3e4e2', 'PLAIN', { bottom: true });
  // Ground floor: brick piers and bulkheads, dark frames, the recessed doorway in shadow.
  for (const [u, w] of [[0, .3], [4.35, .3], [7.4, .3], [L - .75, .75]]) near.quad(f, u, -.6, w, 3.7, .02, brick, 'BRICK');
  for (const [u, w, bays] of [[.3, 4.05, 3], [7.7, L - 8.45, 3]]) {
    near.box(f, u, -.6, w, 1.35, .04, .3, brick, 'BRICK'); near.box(f, u, .72, w, .1, .1, .3, '#cfc8ba', 'STONE');
    near.quad(f, u, .82, w, 2.28, -.02, '#26282c');
    for (let i = 0; i < bays; i++) near.quad(f, u + .1 + (i * (w - .1)) / bays, .92, (w - .1) / bays - .1, 2.08, 0, glass(.16), 'GLASS');
  }
  near.quad(f, 4.65, -.6, 2.75, 3.7, -1.3, '#2b2523'); near.quad(f, 5.4, 0, 1.15, 2.3, -1.25, '#4c3a33', 'DOOR'); near.quad(f, 5.55, .9, .85, 1.25, -1.22, glass(.2), 'GLASS');
  for (const [u, s] of [[4.65, 1], [7.4, -1]]) near.face([f.p(u, -.6, 0), f.p(u, -.6, -1.3), f.p(u, 3.1, -1.3), f.p(u, 3.1, 0)], '#5b3a32', 'BRICK', f.t.map(x => x * s));
  return { floorAt: [308, 1755.2], step: .12, groups: [body, shell, far, near].map(g => g.data()) };
}
// The eastern half stands behind the shared front.
const jacksonEast = () => ({ floorAt: [308, 1755.2], step: .12,
  groups: [block([[308.35, 1757.0], [315.2, 1757.0], [315.2, 1790.2], [308.4, 1790.2]], -.6, 5.3, '#7d4336', 'BRICK', '#b9b6af').data()] });

// Woody's on South Washington (0753, 1362; June 2026). White ribbed steel; the south front carries a long black board
// edged in green that steps up in the middle for the name, three black lozenges below it, a white fascia over a
// shallow walk canopy, dark show windows and a dark door. The Collision Center board hangs on the road side.
const WOODY = [[244.67, 2497.74], [229.93, 2492.77], [224.06, 2510.04], [219.07, 2508.36], [212.62, 2527.37], [232.36, 2534.02]];
function woodys() {
  const white = '#e9eae7', black = '#1b1f22', green = '#58b947', f = frame(WOODY[4], WOODY[5]), w = frame(WOODY[3], WOODY[4]), L = f.L;
  const shell = block(WOODY, -1, 3.6, white, 'METAL', '#d5d7d6', .2), near = group({ near: true }), far = group({ far: true });
  const board = [[.2, 7.9, 4.62, 1.2], [7.9, 5.6, 4.62, 2.05], [13.5, L - 13.7, 4.62, 1.2]];
  for (const [u, wd, y, h] of board) {
    shell.box(f, u, y, wd, h, .42, .3, black, 'PLAIN', { back: true, bottom: true });
    for (const [a, b, c, d] of [[u, y, wd, .07], [u, y + h - .07, wd, .07]]) near.quad(f, a, b, c, d, .43, green);
  }
  near.quad(f, .2, 4.62, .07, 1.2, .43, green); near.quad(f, L - .27, 4.62, .07, 1.2, .43, green);
  for (const u of [7.9, 13.43]) near.quad(f, u, 5.75, .07, .92, .43, green);
  near.label(f, 1.3, 4.84, 6.2, .76, .44, 'OUTDOOR', '#f4f5f3', wide()).label(f, 8.7, 5.74, 4.1, .74, .44, "WOODY'S", '#f4f5f3', wide())
    .label(f, 8.9, 4.84, 3.7, .74, .44, 'POWER', '#f4f5f3', wide()).label(f, 13.75, 4.84, L - 14.25, .7, .44, 'EQUIPMENT', '#f4f5f3', wide());
  shell.box(f, -.2, 3.4, L + .4, 1.22, .3, .3, white, 'METAL'); shell.box(f, -.2, 3.2, L + .4, .2, 1.6, 1.6, '#3c4043', 'PLAIN', { bottom: true });
  for (const [u, wd, text] of [[2.6, 5.4, 'COLLISION CENTER'], [8.9, 3.9, 'woodys1.com'], [13.9, L - 14.9, 'SALES · PARTS · SERVICE']]) {
    near.box(f, u, 3.78, wd, .56, .36, .06, black).label(f, u + .25, 3.84, wd - .5, .44, .37, text, '#eef0ee');
  }
  for (const [u, wd] of [[1.6, 3.6], [6.6, 3.6], [14, 2.9], [17.4, 2.7]]) windowOn(near, f, u, .75, wd, 1.95, '#2b2e30', .14);
  far.quad(f, 1.6, .75, L - 2.4, 1.9, .03, '#3b4145');
  doorOn(near, f, 11.5, 1.05, 2.2, '#2b2e30'); near.quad(f, 11.65, .3, .75, 1.75, .06, glass(.16), 'GLASS'); near.box(f, 11, 2.42, 2, .3, .14, .08, black);
  for (const u of [.1, 5.6, 10.8, 13.4, L - .25]) fpost(near, f, u + .1, 1.45, .12, -.6, 3.22, '#d8d9d6');
  // Road side: grey-white steel, one overhead door and the body-shop board under the eave.
  near.box(w, 2.2, 2.75, 9.4, 1.0, .14, .1, black).label(w, 2.6, 3.2, 8.6, .48, .15, 'COLLISION CENTER', '#f4f5f3').label(w, 4.2, 2.83, 5.4, .3, .15, 'woodys1.com', '#c9cdca');
  overheadOn(near, w, 13.2, 3.4, 3, '#dfe0dd', '#8c9092'); windowOn(near, w, 3.4, .9, 2.6, 1.3, '#2b2e30', .16);
  const p2 = frame(WOODY[1], WOODY[2]); overheadOn(near, p2, 3, 3.6, 3.1, '#dfe0dd', '#8c9092'); overheadOn(near, p2, 9.4, 3.6, 3.1, '#dfe0dd', '#8c9092');
  // The pole sign's two dark boards at the south-west corner, and orange mowers lined up on the display strip.
  const pole = group({ at: [209.4, 2526.3] }), pf = frame([208.3, 2525.9], [210.4, 2526.6]);
  pole.post(209.4, 2526.3, .16, -.4, 6.7, '#3c4043', 'METAL');
  pole.box(pf, 0, 5.75, pf.L, .85, .12, .24, black, 'PLAIN', { back: true, bottom: true }); pole.box(pf, 0, 3.7, pf.L, 1.5, .12, .24, '#26292c', 'PLAIN', { back: true, bottom: true });
  for (const q of [pf, frame(pf.b, pf.a)]) pole.quad(q, .12, 3.8, pf.L - .24, .42, .13, '#d9a233');
  const rows = group({ near: true });
  for (let i = 0; i < 11; i++) {
    const u = .6 + i * 1.5, c = i % 4 === 3 ? '#3a3d3f' : '#c5442b';
    rows.box(f, u, .22, .95, .34, 3.6, 1.35, c, 'PLAIN', { back: true }); rows.box(f, u + .22, .56, .5, .42, 2.9, .5, '#26282a', 'PLAIN', { back: true });
    for (const du of [-.06, .84]) rows.box(f, u + du, 0, .18, .46, 2.75, .46, '#1c1d1e', 'PLAIN', { back: true });
  }
  return { floorAt: [222.4, 2532], step: .05, groups: [shell, far, near, pole, rows].map(g => g.data()) };
}

// Hall behind Turning Point Church (3685, 3686; June 2026). Cream ribbed steel with dark brown panels between, a
// near-flat roof with a brown edge, and a drive-through canopy with a brown fascia on cream posts set in brick.
const HALL = [[694.21, -1845.96], [726.23, -1857.23], [736.74, -1828.5], [718.15, -1821.75], [704.65, -1817.42]];
const CANOPY = [[700.28, -1848.17], [698.19, -1853.88], [712.55, -1859.08], [714.75, -1853.06]];
function churchHall() {
  const cream = '#d3cdb9', brown = '#5e554d', shell = group(), near = group({ near: true });
  shell.walls(HALL, -1.6, 5.3, cream, 'METAL'); shell.slab(HALL, 5.3, '#a9a59c', 'METALROOF');
  const ring = [...HALL].reverse(), walls = ring.map((a, i) => frame(a, ring[(i + 1) % ring.length]));
  const inside = [718, -1838], out = walls.map(f => ((f.a[0] + f.b[0]) / 2 - inside[0]) * f.n[0] + ((f.a[1] + f.b[1]) / 2 - inside[1]) * f.n[2] > 0 ? f : frame(f.b, f.a));
  for (const f of out) {
    near.box(f, -.1, 5, f.L + .2, .45, .12, .12, brown, 'METAL');
    for (let u = 2.6; u < f.L - 1.4; u += 5.4) near.quad(f, u, -1.6, 1.1, 6.6, .05, brown, 'METAL');
  }
  shell.prism(CANOPY, 3.1, 4.25, brown, 'METAL', { bottom: true, topColour: '#a9a59c' });
  for (const [i, t] of [[0, .12], [0, .92], [1, .04], [1, .34], [1, .66], [1, .96], [2, .08], [2, .88]]) {
    const a = CANOPY[i], b = CANOPY[(i + 1) % 4], x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    const k = .3 / Math.hypot(706.4 - x, -1853.3 - z), q = [x + (706.4 - x) * k, z + (-1853.3 - z) * k];
    near.post(q[0], q[1], .34, -.6, 3.12, cream); near.post(q[0], q[1], .62, -1.6, -.55, '#8a5645', 'BRICK');
  }
  const north = out.find(f => Math.hypot(f.a[0] - 726.23, f.a[1] + 1857.23) < .1 && Math.hypot(f.b[0] - 694.21, f.b[1] + 1845.96) < .1);
  doorOn(near, north, 17.6, 1.9, 1.1, '#26282a'); near.box(north, 17.2, 1.35, 2.7, 1.25, .1, .06, '#e6e3d8');
  return { floorAt: [704, -1852], step: 1.25, groups: [shell, near].map(g => g.data()) };
}

/** In front of Turning Point Church (3684-3686, triangulated from two positions): a six-metre white cross hung with a
 *  wreath of thorns, and the brick pier with the church's white board leaning on it. */
export function churchYard() {
  const cross = group({ at: [646.4, -1830.1] }), white = '#eef0ee', thorn = group({ near: true, at: [646.4, -1830.1] });
  // The arms run along the lot's row, so the cross faces the street to the west-southwest.
  const g = frame([646.4 + .4, -1830.1 + .96], [646.4 - .4, -1830.1 - .96]), m = g.L / 2;
  cross.box(g, m - .3, -.3, .6, 6.15, .3, .6, white, 'PLAIN', { back: true }).box(g, m - 1.05, 4.2, 2.1, .52, .24, .48, white, 'PLAIN', { back: true, bottom: true });
  for (let i = 0; i < 14; i++) {
    const at = (k, r) => { const t = (k * Math.PI) / 7; return [m + r * Math.cos(t), 3.95 + r * Math.sin(t)]; };
    const [u, y] = at(i, .84), [v, z] = at(i + 1, .84), [v2, z2] = at(i + 1, .98), [u2, y2] = at(i, .98), d = .38 + .04 * (i % 2);
    for (const flip of [false, true]) { const q = [g.p(u, y, d), g.p(v, z, d), g.p(v2, z2, d), g.p(u2, y2, d)]; thorn.face(flip ? q.reverse() : q, '#4b3a30', 'BARK'); }
  }
  const sign = group({ near: true, at: [639.2, -1840] });
  sign.post(640.15, -1839.4, .56, -.3, 1.92, '#8a5340', 'BRICK').post(640.15, -1839.4, .68, 1.92, 2.04, '#a49784', 'STONE').post(638.35, -1840.5, .14, -.3, 1.0, '#6b4436', 'WOOD');
  for (const h of [frame([639.85, -1839.6], [638.25, -1840.55]), frame([638.25, -1840.55], [639.85, -1839.6])]) {
    sign.box(h, 0, .45, h.L, 1.1, .12, .12, '#e4e6dc'); sign.label(h, .15, 1.08, h.L - .3, .28, .13, 'TURNING POINT', '#8d3a33').label(h, .5, .72, h.L - .8, .28, .13, 'CHURCH', '#3a3f3a');
  }
  // Stacked-stone cross and day lilies at the north gable.
  const bed = group({ near: true, at: [660.5, -1846] }), b = frame([659.2, -1846.6], [661.6, -1845.8]);
  bed.box(b, 0, -.2, 2.4, .75, .2, .45, '#75706a', 'STONE', { back: true }).box(b, .9, .55, .5, .45, .15, .35, '#75706a', 'STONE', { back: true });
  for (let i = 0; i < 9; i++) { const u = -.7 + i * .28; bed.face([b.p(u - .2, 0, .5), b.p(u + .2, 0, .5), b.p(u, .5, .45)], i % 3 ? '#5d7534' : '#c98a2e', 'LEAF', b.n); }
  // Openwork brick parapet round the entrance canopy, whose outer posts stand on brick plinths (heights from the floor).
  const at = (r, f) => [+(.345 * r - .938 * f).toFixed(2), +(.938 * r + .345 * f).toFixed(2)], canopy = group();
  canopy.prism([at(-1469.4, -1246.9), at(-1461.2, -1246.9), at(-1461.2, -1243), at(-1469.4, -1243)], 3.12, 4.3, '#8a5340', 'BRICK', { topColour: '#77706a', topMat: 'MEMBRANE' });
  for (const r of [-1469.2, -1461.4]) canopy.prism([at(r - .5, -1243.35), at(r + .5, -1243.35), at(r + .5, -1242.45), at(r - .5, -1242.45)], -1, .75, '#8a5340', 'BRICK', { topColour: '#b5aa9a', topMat: 'STONE' });
  return [cross, thorn, sign, bed, canopy].map(q => q.data());
}

const SITES = new Map();
/** reach: how far the principal photo stood off (39 m by default; the round roofs read clearly from farther). */
const add = (id, street, camera, views, model, build, reach = 39) => SITES.set(id, { street, camera, views, model, build, reach });
add(485216769, 'Elm Street', [340.1, 1752.8], [4558], 'storefront', jacksonArch);
add(1009731876, 'Elm Street', [340.1, 1752.8], [4558], 'storefront', jacksonEast);
add(849606175, 'US 65', [189.1, 2563.1], [753, 1362], 'equipment-store', woodys, 75);
add(582586354, 'N Washington Street', [627.9, -1849.4], [3685, 3686], 'steel-hall', churchHall, 75);
const HUTS = [
  [2201991693, 3.65, [991, 939], [2993.6, 3572.7], [[3053.3, 3585.5], [3059.6, 3585.7], [3059.4, 3594.1], [3053.05, 3593.9]]], [2261643583, 5.1, [991, 939], [2993.6, 3572.7]], [2304844490, 5.1, [991, 939], [2993.6, 3572.7]],
];
export const HUT_IDS = HUTS.map(([id]) => id);
const HUT = new Map(HUTS.map(([id, rise, views, camera, plan]) => [id, { rise, views, camera, plan }]));

export const landmarkBusinessIds = [...SITES.keys(), ...HUT_IDS];
const built = new Map();
const within = (b, [x, z], reach) => b.poly?.some(([a, c]) => Math.hypot(a - x, c - z) < reach);

export function landmarkBusinessFit(b) {
  if (!b || b.fit?.streetReference || b.style?.source === 'seen' || b.industrialSite || !Array.isArray(b.poly)) return b;
  const s = SITES.get(b.id), hut = HUT.get(b.id);
  if (!(s ? within(b, s.camera, s.reach) : hut && (hut.plan || b.poly.length === 4) && within(b, hut.camera, 110))) return b;
  if (!built.has(b.id)) {
    if (s) built.set(b.id, { district: 'street-view', model: s.model, ...s.build() });
    else {
      const plan = hut.plan ?? b.poly, [x, z] = plan.reduce(([p, q], [a, c]) => [p + a / 4, q + c / 4], [0, 0]);
      built.set(b.id, { district: 'street-view', model: 'quonset', ...site([+x.toFixed(2), +z.toFixed(2)], quonset(plan, hut.rise)) });
    }
  }
  const { workshop, ...rest } = b, { camera, views } = s ?? hut, street = s?.street ?? 'Birch Drive';
  return { ...rest, industrialSite: built.get(b.id), style: { ...b.style, source: 'seen' },
    fit: { ...b.fit, streetReference: { street, camera, views, ...((s?.reach ?? 75) > 39 ? { maxDistance: Math.min(75, s?.reach ?? 75) } : {}) } } };
}

export const landmarkBusinessPass = { name: 'Businesses, halls and huts matched to their newest photo', fit: landmarkBusinessFit };
