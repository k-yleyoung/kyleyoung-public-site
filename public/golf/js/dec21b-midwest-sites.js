// Round four, midwest: buildings the map lacks, paved ground drawn as lawn, and false tree returns.
//
// Outlines come from the NAIP 2024 tiles, the LiDAR and pixel rays from the photos named on each row; anything built
// after the scan (the black steel shop, the gambrel garage, the fuel kiosk) from two or more photos. Buildings are data
// for the street-view site renderer (faces in world metres, y above the site floor). Real signs are lettered in code,
// without phone or house numbers.
import { group, frame } from './north-washington-fronts.js';
import { SALON_OUTLINE } from './washington-photo-fronts.js';

const SOURCE = 'dec21b-midwest-sites';
const UP = [0, 1, 0], glass = [0, 0, .22];

// ---------------------------------------------------------------------------
// Helpers. Walls of a plan rectangle by compass side; u runs to the viewer's right.
const sides = ([x0, z0], [x1, z1]) => ({
  s: frame([x0, z1], [x1, z1]), e: frame([x1, z1], [x1, z0]), n: frame([x1, z0], [x0, z0]), w: frame([x0, z0], [x0, z1]) });

/** One wall with rectangular holes [u0, u1, y0, y1]. */
function cut(g, f, y0, y1, holes, c, m) {
  let u = 0;
  for (const [a, b, lo, hi] of holes) {
    if (a > u) g.quad(f, u, y0, a - u, y1 - y0, 0, c, m);
    if (lo > y0) g.quad(f, a, y0, b - a, lo - y0, 0, c, m);
    if (hi < y1) g.quad(f, a, hi, b - a, y1 - hi, 0, c, m);
    u = b;
  }
  if (u < f.L) g.quad(f, u, y0, f.L - u, y1 - y0, 0, c, m);
}

/** Gable roof over a rectangle, ridge along 'x' or 'z', with its two wall triangles; `ends` picks which are walls. */
function gable(g, [x0, z0], [x1, z1], eave, ridge, run, { roof, roofMat = 'SHINGLE', wall, wallMat = 'SIDING', ov = .35, ends = [0, 1] }) {
  const alongX = run === 'x', mid = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
  const half = alongX ? (z1 - z0) / 2 : (x1 - x0) / 2, drop = (ridge - eave) * ov / half;
  const [a, b] = alongX ? [x0, x1] : [z0, z1], [lo, hi] = alongX ? [z0, z1] : [x0, x1];
  const pt = (t, s, y) => alongX ? [t, y, s] : [s, y, t];
  const a1 = a - (ends.includes(0) ? ov : 0), b1 = b + (ends.includes(1) ? ov : 0);
  for (const s of [lo - ov, hi + ov]) g.face([pt(a1, s, eave - drop), pt(b1, s, eave - drop), pt(b1, mid, ridge), pt(a1, mid, ridge)], roof, roofMat, UP);
  for (const i of ends) {
    const t = i ? b : a, n = alongX ? [i ? 1 : -1, 0, 0] : [0, 0, i ? 1 : -1];
    g.face([pt(t, lo, eave), pt(t, hi, eave), pt(t, mid, ridge)], wall, wallMat, n);
  }
}
/** Barge boards on one gable end. */
function barge(g, f, eave, ridge, c, ov = .35, h = .2) {
  const drop = (ridge - eave) * ov / (f.L / 2);
  for (const [a, b, p, q] of [[-ov, f.L / 2, eave - drop, ridge], [f.L / 2, f.L + ov, ridge, eave - drop]])
    g.face([f.p(a, p - h, ov), f.p(b, q - h, ov), f.p(b, q + .02, ov), f.p(a, p + .02, ov)], c);
}
function sash(g, f, u, y, w, h, { trim = '#f0f0ec', d = 0, rail = true, t = .08 } = {}) {
  g.quad(f, u - t, y - t, w + 2 * t, h + 2 * t, d + .02, trim);
  g.quad(f, u, y, w, h, d + .035, glass, 'GLASS');
  if (rail) g.quad(f, u, y + h / 2 - .03, w, .06, d + .05, trim);
}
const three = () => ({ both: group(), far: group({ far: true }), near: group({ near: true }) });
const site = (floorAt, step, { both, far, near }) => ({ floorAt, step, groups: [both.data(), far.data(), near.data()] });

// ---------------------------------------------------------------------------
// Cherry Street, south of First Christian Church (0140): a white two-storey house under a hip roof with cross gables,
// and the one-storey white block across its front, a wide low gable with two broad shuttered windows, a small vent and
// a flat-roofed side porch.
function cherryHouse() {
  const g = three(), { both, far, near } = g;
  const white = '#e9e9e3', roof = '#85817b', trim = '#f0f0ec', slate = '#5c6872';
  const front = [[33.3, 1815], [38.6, 1826.3]], main = [[17.7, 1815], [33.3, 1826]], rear = [[4.7, 1816.4], [17.7, 1826]];
  const walls = (box, y, holes = '') => { for (const [k, f] of Object.entries(sides(...box))) if (!holes.includes(k)) both.quad(f, 0, -.9, f.L, y + .9, 0, white, 'SIDING'); };
  walls(front, 3.4, 'w'); walls(main, 7); walls(rear, 3.3, 'e');
  gable(both, ...front, 3.4, 4.8, 'x', { roof, wall: white, ov: .25, ends: [1] });
  gable(both, ...rear, 3.3, 5.5, 'x', { roof, wall: white, ends: [0] });
  both.hip(17.3, 1814.6, 33.7, 1826.4, 6.9, 10.8, roof, 'SHINGLE');
  // Cross gables: north and south at the middle, the street gable over its bay.
  gable(both, [20.3, 1814], [26.6, 1820], 7.2, 10.1, 'z', { roof, wall: white, ends: [0] });
  gable(both, [20.5, 1821], [26.7, 1826.7], 7.2, 9.6, 'z', { roof, wall: white, ends: [1] });
  gable(both, [27, 1818.2], [34, 1824.2], 6.9, 9.2, 'x', { roof, wall: white, ov: .5, ends: [1] });
  far.quad(sides(...front).e, 2.4, 1.35, 6.3, 1.3, .02, '#6d7274');
  const F = sides(...front), M = sides(...main), peak = frame([34, 1824.2], [34, 1818.2]);
  near.quad(peak, -.5, 6.65, 7, .28, .02, trim);
  barge(near, peak, 6.9, 9.2, trim, .5, .18); barge(near, F.e, 3.4, 4.8, trim, .25, .22);
  near.quad(F.e, 0, 3.2, F.e.L, .08, .02, '#d5d5ce');
  for (const [u, w] of [[2.5, 2], [6.4, 2.4]]) {
    sash(near, F.e, u, 1.35, w, 1.3, { rail: false });
    near.quad(F.e, u + w / 2 - .03, 1.35, .06, 1.3, .05, trim);
    for (const x of [u - .42, u + w + .1]) near.quad(F.e, x, 1.25, .32, 1.5, .03, slate);
  }
  near.quad(F.e, 5.42, 3.7, .45, .42, .02, '#c9c9c2').quad(F.e, 5.5, 3.78, .29, .26, .03, '#77797a');
  // Concrete footing walk and the side porch with its black roof rail.
  near.box(F.e, -.2, -.9, F.e.L + .4, .98, .5, .5, '#a39d92', 'CONCRETE');
  both.prism([[34, 1813], [38.4, 1813], [38.4, 1815], [34, 1815]], 2.5, 2.75, trim, 'PLAIN', { bottom: true });
  both.prism([[33.8, 1813], [38.4, 1813], [38.4, 1815], [33.8, 1815]], -.9, -.02, '#a39d92', 'CONCRETE');
  for (let i = 0; i < 4; i++) near.prism([[38.4, 1813.1], [38.75 + i * .3, 1813.1], [38.75 + i * .3, 1814.9], [38.4, 1814.9]], -.9, -.2 - i * .18, '#6b4238', 'BRICK');
  near.post(38.2, 1813.2, .16, 0, 2.5, trim);
  for (const y of [3.05, 3.35]) near.box(frame([38.35, 1815], [38.35, 1813.05]), 0, y, 1.95, .04, 0, .04, '#26282a');
  for (const x of [34.1, 36.2, 38.3]) near.post(x, 1813.08, .05, 2.75, 3.4, '#26282a');
  near.box(frame([38.35, 1813.05], [34, 1813.05]), 0, 3.35, 4.35, .04, 0, .04, '#26282a');
  near.quad(F.n, 1.6, 0, .95, 2.1, .03, '#d9d5c8');
  // Second-floor bay, side windows and the attic light.
  near.box(M.e, 2.6, 3, 5.4, 3.9, .7, .7, white, 'SIDING');
  const bay = frame([34, 1823.4], [34, 1818]);
  for (const [u, w] of [[.35, .8], [1.8, 1.5], [4.1, .8]]) sash(near, bay, u, 4.75, w, 1.5);
  sash(near, M.e, 8.6, 4.75, .85, 1.5);
  sash(near, peak, 2.72, 7.3, .56, .6, { rail: false });
  for (const [u, y] of [[2, 4.6], [6.4, 4.6], [11, 4.6], [1.8, 1.2], [5.2, 1.2]]) sash(near, M.n, u, y, .85, 1.5);
  for (const [u, y] of [[2.4, 4.6], [7.6, 4.6], [12.4, 4.6], [3.4, 1.2], [9.6, 1.2]]) sash(near, M.s, u, y, .85, 1.5);
  near.box(M.s, 0, 6.72, M.s.L, .24, .4, .4, trim, 'PLAIN', { top: false, bottom: true }).box(M.n, 0, 6.72, M.n.L, .24, .4, .4, trim, 'PLAIN', { top: false, bottom: true });
  near.post(17.75, 1814.95, .12, -.9, 6.9, trim).post(33.32, 1814.95, .12, 3, 6.9, trim);
  return site([29, 1829.5], 0, g);
}

// Hogan Street, east of the porch bungalow (0804, May 2026; bare ground in the scan): a beige barn-roofed garage,
// grey-brown boards in the gable over one white panelled door, and the lattice-topped fence beside it.
function gambrelGarage() {
  const g = three(), { both, near } = g;
  const beige = '#b3aa9b', roof = '#6d5c52', white = '#eeeeea', a = [-199.6, 1908.2], b = [-195.3, 1916.3];
  const W = sides(a, b);
  for (const f of Object.values(W)) both.quad(f, 0, -.5, f.L, 2.4, 0, beige, 'SIDING');
  const xc = (a[0] + b[0]) / 2, z0 = a[1] - .2, z1 = b[1] + .25;
  // Profile from the wall head outward: steep lower slope, then the shallow upper one.
  for (const s of [-1, 1]) {
    const edge = xc + s * 2.32, knee = xc + s * 1.78;
    both.face([[edge, 1.72, z0], [edge, 1.72, z1], [knee, 2.52, z1], [knee, 2.52, z0]], roof, 'SHINGLE', [s, .7, 0]);
    both.face([[knee, 2.52, z0], [knee, 2.52, z1], [xc, 3.38, z1], [xc, 3.38, z0]], roof, 'SHINGLE', UP);
  }
  for (const [f, sign] of [[W.s, 1], [W.n, -1]]) {
    const u = v => f.L / 2 + v;
    both.face([f.p(0, 1.9), f.p(f.L, 1.9), f.p(u(1.78), 2.5), f.p(u(-1.78), 2.5)], beige, 'SIDING', [0, 0, sign]);
    both.face([f.p(u(-1.78), 2.5), f.p(u(1.78), 2.5), f.p(u(0), 3.36)], '#857a6c', 'SIDING', [0, 0, sign]);
  }
  const f = W.s;
  both.quad(f, .62, 0, 3.05, 2.32, .03, white).quad(f, .72, 0, 2.85, 2.2, .045, '#e6e6e1', 'GARAGE');
  near.quad(f, .37, 2.42, 3.56, .12, .04, white);
  near.quad(f, 1.92, 2.95, .46, .2, .03, white);
  for (const [p, q, r, s] of [[-.17, 1.72, .37, 2.52], [.37, 2.52, 2.15, 3.38], [2.15, 3.38, 3.93, 2.52], [3.93, 2.52, 4.47, 1.72]])
    near.face([f.p(p, q - .14, .26), f.p(r, s - .14, .26), f.p(r, s + .02, .26), f.p(p, q + .02, .26)], '#4d4039');
  // Fence: grey boards, cedar posts and rail, a lattice band on top.
  const run = frame([-195.3, 1915.9], [-182.6, 1915.9]);
  near.box(run, 0, -.3, run.L, 1.75, 0, .05, '#6f6154', 'WOOD', { back: true });
  near.box(run, 0, 1.45, run.L, .33, 0, .04, '#a5714c', 'LATTICE', { back: true });
  for (let u = 0; u <= run.L; u += 2.1) near.box(run, u, -.3, .14, 2.2, .06, .14, '#a06f4a', 'WOOD', { back: true });
  return site([-197.4, 1917], .02, g);
}

// Fuel stop on Washington Street (1301, 1307; built after the scan): a dark blue shed with white corners and door under
// a white roof that falls to the back, and the white tank vents beside it.
function fuelKiosk() {
  const g = three(), { both, near } = g;
  const blue = '#34466f', white = '#eceeec', a = [99.5, 2271.4], b = [102.6, 2274.3], W = sides(a, b);
  const top = x => 2.35 + (x - a[0]) * .19;
  for (const [k, f] of Object.entries(W)) {
    const [p, q] = { s: [top(a[0]), top(b[0])], e: [top(b[0]), top(b[0])], n: [top(b[0]), top(a[0])], w: [top(a[0]), top(a[0])] }[k];
    both.face([f.p(0, -.3), f.p(f.L, -.3), f.p(f.L, q), f.p(0, p)], blue, 'SIDING');
    for (const u of [0, f.L - .14]) near.quad(f, u, -.1, .14, Math.min(p, q) + .1, .02, white);
  }
  const r = [[a[0] - .3, a[1] - .4], [b[0] + .6, a[1] - .4], [b[0] + .6, b[1] + .4], [a[0] - .3, b[1] + .4]];
  both.face(r.map(([x, z]) => [x, top(x) + .16, z]), white, 'PLAIN', UP).face(r.map(([x, z]) => [x, top(x), z]), '#d6d9d8', 'PLAIN', [0, -1, 0]);
  r.forEach((p, i) => { const q = r[(i + 1) % 4], m = [(p[0] + q[0]) / 2 - 101.05, 0, (p[1] + q[1]) / 2 - 2272.85];
    both.face([[p[0], top(p[0]), p[1]], [q[0], top(q[0]), q[1]], [q[0], top(q[0]) + .16, q[1]], [p[0], top(p[0]) + .16, p[1]]], white, 'PLAIN', m); });
  both.quad(W.e, .85, 0, 1.15, 2.15, .03, '#dfe0dc');
  near.quad(W.e, 2.3, 1.45, .32, .22, .03, '#dcd8d0').quad(W.e, 2.36, 1.15, .2, .2, .03, '#d9742f');
  for (const x of [99.9, 100.5, 101.1]) near.post(x, 2270.6, .08, 0, 3.6, white);
  for (const y of [1.9, 2.15]) near.box(frame([101.8, 2270.5], [99.3, 2270.5]), 0, y, 2.5, .06, 0, .06, white);
  for (const x of [99.35, 101.75]) near.post(x, 2270.5, .12, 0, 2.25, white);
  return site([104, 2272.8], .02, g);
}

// First Street between Walnut and Cherry (1242, 1241, 1248, 1239, 1300; May 2026, bare ground in the scan): a black
// ribbed-steel shop still being finished, silver roof, three open bays with bare framing inside, two pairs of openings
// between them.
function blackShop() {
  const g = three(), { both, far, near } = g;
  const black = '#33383d', roof = '#c2c6c9', dark = '#24282c', wood = '#a9835a', a = [8, 2351.7], b = [36.3, 2364], eave = 5, ridge = 7.1;
  const W = sides(a, b), bays = [[1.5, 4.8], [11.1, 14.6], [24.2, 27.5]];
  for (const k of ['s', 'e', 'w']) both.quad(W[k], 0, -.9, W[k].L, eave + .9, 0, black, 'METAL');
  gable(both, a, b, eave, ridge, 'x', { roof, roofMat: 'METALROOF', wall: black, wallMat: 'METAL', ov: .3 });
  far.quad(W.n, 0, -.9, W.n.L, eave + .9, 0, black, 'METAL');
  cut(near, W.n, -.9, eave, bays.map(([u, v]) => [u, v, 0, 4.35]), black, 'METAL');
  for (const [u, v] of bays) {
    far.quad(W.n, u, 0, v - u, 4.35, .02, '#5d6163');
    near.bay(W.n, u, v - u, 4.35, 3.2, '#8d9294', 'METAL', { back: '#9aa0a2', ceiling: '#6a6e70' });
    for (const y of [.8, 1.7, 2.6, 3.5]) near.quad(W.n, u, y, v - u, .13, -3.15, wood, 'WOOD');
    near.box(W.n, (u + v) / 2 - .07, 0, .14, 4.35, -2.95, .14, wood, 'WOOD', { top: false });
    near.box(W.n, u - .1, 0, .1, 4.4, .05, .05, dark).box(W.n, v, 0, .1, 4.4, .05, .05, dark).box(W.n, u - .1, 4.35, v - u + .2, .1, .05, .05, dark);
  }
  for (const u of [7.7, 17.8, 21.7]) sash(near, W.n, u, .85, .82, 1.35, { trim: dark });
  for (const u of [8.9, 19, 20.3]) near.quad(W.n, u - .07, 0, 1.04, 2.27, .02, dark).quad(W.n, u, 0, .9, 2.2, .035, '#43494d');
  for (const f of [W.n, W.s]) near.box(f, -.3, eave - .22, f.L + .6, .2, .32, .32, dark, 'PLAIN', { bottom: true });
  for (const f of [W.e, W.w]) { barge(near, f, eave, ridge, dark, .3, .24); near.quad(f, 0, -.05, f.L, .2, .02, '#8c7a62'); }
  return site([20, 2350.6], .05, g);
}

// Ann Street auction house beside the alley (0419, 0418): red brick with a stepped parapet over a concrete base, two
// steel windows, a white panel, a shingled hood over the door and a white overhead door; the white painted block west of
// it with a blue mansard to the street. The hearing clinic closes the Washington Street end (5847): brown brick under a blue
// mansard, arched windows, and a brick tower with crossed gables in the inner corner, whose outline comes from the laser scan.
function auctionHouse() {
  const g = three(), { both, far, near } = g;
  const brick = '#985b49', white = '#dfddd6', cap = '#5f4b3f', concrete = '#aca392';
  const hall = sides([181, 2003.8], [197, 2026.3]);
  for (const k of ['n', 'e', 'w']) both.quad(hall[k], 0, -1.6, hall[k].L, 6.8, 0, brick, 'BRICK');
  gable(both, [181, 2003.8], [197, 2026.2], 5.2, 6.1, 'z', { roof: '#aeb3b6', roofMat: 'METALROOF', wall: brick, wallMat: 'BRICK', ov: 0, ends: [0] });
  const f = hall.s;
  both.quad(f, 0, .5, f.L, 5.4, 0, brick, 'BRICK').quad(f, 3.3, 5.9, 9.5, .65, 0, brick, 'BRICK').quad(f, 0, -1.6, f.L, 2.1, .02, concrete, 'CONCRETE');
  const back = frame([197, 2026], [181, 2026]);
  both.quad(back, 0, 4.8, f.L, 1.1, 0, brick, 'BRICK').quad(back, 3.2, 5.9, 9.5, .65, 0, brick, 'BRICK');
  for (const [u, w, y] of [[-.05, 3.4, 5.9], [3.25, 9.6, 6.55], [12.75, 3.3, 5.9]]) both.box(f, u, y, w, .09, .06, .42, cap, 'TILE');
  both.quad(f, 11.85, -.05, 3.5, 3.5, .04, '#e9e9e6', 'ROLL_UP');
  both.quad(f, 6, -.05, 1, 2.15, .04, '#eceae5').quad(f, 9.15, -.05, 1.05, 2.1, .04, '#eceae5');
  for (const u of [1.2, 3.65]) {
    both.quad(f, u, 1.25, 1.1, 1.55, .03, '#3d4448');
    for (let i = 0; i < 4; i++) near.quad(f, u + .06, 1.31 + i * .37, .98, .31, .045, glass, 'GLASS');
    near.box(f, u - .06, 1.14, 1.22, .11, .06, .06, '#7d4335', 'BRICK');
  }
  // Shingled hood: a small hipped mansard.
  const hood = [[7.75, 2.2, .95], [10.85, 2.2, .95], [10.3, 3.35, .12], [8.3, 3.35, .12]].map(p => f.p(...p));
  both.face(hood, '#a98763', 'SHINGLE');
  both.face([f.p(7.75, 2.2, 0), f.p(7.75, 2.2, .95), f.p(8.3, 3.35, .12)], '#94744f', 'SHINGLE', [-1, 0, 0]).face([f.p(10.85, 2.2, .95), f.p(10.85, 2.2, 0), f.p(10.3, 3.35, .12)], '#94744f', 'SHINGLE', [1, 0, 0]);
  near.quad(f, 13.35, .85, .32, .24, .06, '#3b4a57');
  // Sign with its gavel, and the gooseneck lamp.
  both.box(f, 3.42, 5.15, 2.36, 1.17, .05, .05, '#f1f1ee');
  near.box(f, 3.62, 5.98, .42, .08, .07, .02, '#23282d').box(f, 3.66, 5.86, .3, .06, .07, .02, '#23282d');
  near.label(f, 3.46, 5.42, 2.28, .5, .065, 'Chillicothe Online', '#22262b').label(f, 3.46, 5.12, 2.28, .46, .065, 'Auction LLC', '#22262b');
  near.box(f, 6.75, 5.75, .3, .3, 1.15, .3, '#cfcfca', 'PLAIN', { bottom: true });
  // White block, the higher rear part and the blue mansard on Ann Street. The insurance office covers the north ends.
  const L = [[171.5, 1991.9], [181, 1991.9], [181, 2031], [171.5, 2031]], blue = '#2f5595', dark = '#284a84', clinic = '#7c4a3c', rear = sides(L[0], L[2]);
  for (const k of ['e', 's', 'w']) both.quad(rear[k], 0, -1.8, rear[k].L, 5.8, 0, white, 'STUCCO');
  both.slab(L, 3.9, '#d9d8d2', 'MEMBRANE');
  near.coping(L, 4.06, .16, '#f2f1ec');
  // Hearing clinic: arched windows under the mansard, and the tower behind it.
  const front = sides([163.8, 1991.9], [171.5, 2003.8]), w = front.w;
  for (const k of ['w', 's']) both.quad(front[k], 0, -1.8, front[k].L, 5.9, 0, clinic, 'BRICK');
  both.slab([[163.8, 1991.9], [171.5, 1991.9], [171.5, 2003.8], [163.8, 2003.8]], 4.1, '#d9d8d2', 'MEMBRANE');
  both.face([w.p(-.05, 2.5, .5), w.p(w.L + .05, 2.5, .5), w.p(w.L + .05, 4.2, .05), w.p(-.05, 4.2, .05)], blue, 'METALROOF');
  near.face([w.p(w.L + .05, 2.5, .5), w.p(w.L + .05, 2.5, 0), w.p(w.L + .05, 4.2, .05)], dark, 'PLAIN', [0, 0, 1]);
  for (const u of [.7, 6.45]) {
    sash(near, w, u + .08, .43, .92, 1.5, { trim: '#f0f0ec' });
    near.face([w.p(u, 1.93, .04), w.p(u + 1.08, 1.93, .04), w.p(u + .86, 2.17, .04), w.p(u + .22, 2.17, .04)], '#f0f0ec');
  }
  near.box(w, 3.05, .65, 2.3, .9, .06, .05, '#f1f1ee').label(w, 3.1, 1.07, 2.2, .44, .075, 'WHCP', '#1f3f73').label(w, 3.1, .71, 2.2, .3, .075, 'HEARING CARE PARTNERS', '#2b8089');
  both.prism([[169, 2001.5], [172.8, 2001.5], [172.8, 2005.1], [169, 2005.1]], 3.4, 6.65, clinic, 'BRICK', { top: false });
  for (const [a, b] of [[[169, 2003.8], [169, 2005.1]], [[169, 2005.1], [171.5, 2005.1]]]) { const f = frame(a, b); near.quad(f, 0, -1.8, f.L, 5.3, 0, clinic, 'BRICK'); }
  for (const run of ['x', 'z']) gable(both, [169, 2001.5], [172.8, 2005.1], 6.65, 8.28, run, { roof: blue, roofMat: 'METALROOF', wall: clinic, wallMat: 'BRICK', ov: .3 });
  const tower = frame([169, 2001.5], [169, 2005.1]);
  near.box(tower, .7, 5.65, 1.95, 1.25, .06, .05, '#f1f1ee').label(tower, .75, 6.2, 1.85, .62, .075, 'WHCP', '#1f3f73').label(tower, .75, 5.75, 1.85, .34, .075, 'HEARING CARE PARTNERS', '#2b8089');
  both.prism([[181, 1991.9], [198, 1991.9], [198, 1999.8], [181, 1999.8]], -1, 5.9, '#cbc6ba', 'BLOCK', { topColour: '#dcdbd5', topMat: 'MEMBRANE' });
  const s = frame([171.5, 2031], [181, 2031]);
  both.quad(s, 0, -1.8, s.L, 3.9, .03, '#7c4334', 'BRICK');
  both.face([s.p(-.1, 2.1, .9), s.p(s.L + .05, 2.1, .9), s.p(s.L + .05, 3.9, .1), s.p(-.1, 3.9, .1)], '#2f5595', 'METALROOF');
  both.face([s.p(s.L + .05, 2.1, .9), s.p(s.L + .05, 2.1, 0), s.p(s.L + .05, 3.9, .1)], '#284a84', 'PLAIN', [1, 0, 0]);
  const e = frame([181, 2031], [181, 2026.3]);
  near.box(e, 3.25, .2, .07, 2.3, .1, .06, '#4a4d4f').box(e, 1.6, .1, .7, .4, .25, .2, '#6b6d6c').box(e, 2.2, .25, 1.05, .07, .1, .06, '#4a4d4f').box(e, 4, 1.7, .22, .55, .1, .1, '#d6d6d1');
  far.quad(e, 0, 3.3, e.L, .2, .02, '#f2f1ec');
  return site([191, 2027.6], .02, g);
}

const ADDED = [
  { id: -2112120, kind: 'house', name: '', height: 7, ridge: 10.8, roof: 'hip', storeys: 2, front: Math.PI / 2, build: cherryHouse,
    poly: [[4.7, 1816.4], [17.7, 1816.4], [17.7, 1815], [38.6, 1815], [38.6, 1826.3], [4.7, 1826.3]],
    street: 'Cherry Street', camera: [50.6, 1812.73], views: [140] },
  { id: -2112121, kind: 'garage', name: '', height: 1.9, ridge: 3.4, roof: 'gable', storeys: 1, front: Math.PI, build: gambrelGarage,
    poly: [[-199.6, 1908.2], [-195.3, 1908.2], [-195.3, 1916.3], [-199.6, 1916.3]],
    street: 'Hogan Street', camera: [-203.98, 1933.16], views: [804] },
  { id: -2112122, kind: 'shed', name: '', height: 2.4, ridge: 3, roof: 'shed', storeys: 1, front: Math.PI / 2, build: fuelKiosk,
    poly: [[99.5, 2271.4], [102.6, 2271.4], [102.6, 2274.3], [99.5, 2274.3]],
    street: 'Second Street', camera: [107.66, 2243.82], views: [1307, 1301, 1302] },
  { id: -2112123, kind: 'industrial', name: '', height: 5, ridge: 7.1, roof: 'gable', storeys: 1, front: 0, build: blackShop,
    poly: [[8, 2351.7], [36.3, 2351.7], [36.3, 2364], [8, 2364]],
    street: 'First Street', camera: [18.7, 2340.4], views: [1242, 1241, 1248, 1239, 1300] },
  { id: -2112124, kind: 'commercial', name: 'Chillicothe Online Auction', height: 5.2, ridge: 6.5, roof: 'flat', storeys: 1, front: Math.PI, build: auctionHouse,
    poly: [[163.8, 1991.9], [198, 1991.9], [198, 1999.8], [181, 1999.8], [181, 2003.8], [197, 2003.8], [197, 2026.3], [181, 2026.3], [181, 2031], [171.5, 2031], [171.5, 2005.1], [169, 2005.1], [169, 2003.8], [163.8, 2003.8]],
    street: 'Ann Street', camera: [196.1, 2037.86], views: [419, 418] },
];
export const MIDWEST_ADDED = ADDED.map(b => b.id);

const addedBuilding = ({ build, street, camera, views, ...b }) => ({ ...b,
  industrialSite: { district: 'street-view', model: SOURCE + b.id, ...build() },
  style: { source: 'seen' }, fit: { streetReference: { street, camera, views } } });

// ---------------------------------------------------------------------------
// Paved ground. Colours follow the photos; outlines the 2024 tiles.
const slab = (poly, colour = '#c6bba8', material = 'concrete') => ({ poly, material, colour, driveable: true, source: SOURCE });
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
function line([x0, z0], [x1, z1], w = .11) {
  const l = Math.hypot(x1 - x0, z1 - z0), u = (z1 - z0) * w / 2 / l, v = (x0 - x1) * w / 2 / l;
  return { poly: [[x0 + u, z0 + v], [x1 + u, z1 + v], [x1 - u, z1 - v], [x0 - u, z0 - v]].map(p => p.map(q => +q.toFixed(3))), material: 'stall-paint', source: SOURCE };
}
export const MIDWEST_PAVING = [
  // Lot east of the alley at Ann and Locust: asphalt with slanted stalls, a concrete apron and the Locust Street walk (0419).
  slab(rect(203.7, 1992.2, 238.2, 2026), '#6f6e6d', 'asphalt'), slab([[203.7, 2026], [238.2, 2026], [238.2, 2032.4], [202.6, 2032.4]]), slab(rect(238.2, 1991.6, 240.5, 2032.4)),
  ...Array.from({ length: 9 }, (_, i) => 1997.4 + i * 3.35).flatMap(z => [line([204, z], [208.8, z - 3.1]), line([217.4, z], [226.8, z - 6.1]), line([233.2, z], [238, z - 3.1])]),
  // Auction house forecourt and the lot west of the white block.
  slab([[181.1, 2026.4], [202.6, 2026.4], [202.6, 2032.4], [165.5, 2032.4], [165.5, 2031.1], [181.1, 2031.1]], '#c4b59d'), slab(rect(164, 2003.9, 171.4, 2031.1), '#7d7b78', 'asphalt'),
  // Fuel stop: the concrete runs west past the kiosk, loose stone along the restaurant (1307, 1301).
  slab(rect(95.8, 2249, 108, 2286), '#bdb6a9'), slab(rect(96.6, 2286, 108, 2294.2), '#c2bcae', 'gravel'),
  // Clay Street behind the brick block: walk and drive (2166).
  slab(rect(256, 1844.9, 331, 1849.5)), slab([[304.5, 1849.5], [313.6, 1849.5], [313.6, 1866], [304.5, 1867.6]]),
  // Walk along the Fire Department wing (1351), the wash's tunnel exit (1344), and the gravel round Images salon (1298, 0233).
  slab(rect(232.6, 2261, 237, 2296)), slab([[97, 2134], [103.2, 2134], [103.2, 2136.6], [109.3, 2141.4], [113.6, 2141.4], [113.6, 2149.5], [97, 2149.5]], '#bdb6a9'),
  slab([[72, 2314], [83, 2314], [83, 2331.8], [94.2, 2331.8], [94.2, 2328.7], [94.2, 2318.6], [98.8, 2318.6], [98.8, 2335.5], [72, 2335.5]], '#bfb8aa', 'gravel'),
  // Gravel to the barn-roofed garage (0804) and beside the black shop (1241, 1242).
  slab([[-199.2, 1916.4], [-195.6, 1916.4], [-194.4, 1923], [-192.6, 1929.8], [-198.6, 1929.8], [-198.8, 1923]], '#cdc9c0', 'gravel'),
  slab([[.8, 2343.7], [11, 2343.7], [9, 2347], [7.9, 2351.7], [7.9, 2362], [1.4, 2362]], '#cfcabe', 'gravel'), slab([[21.6, 2343.7], [26, 2343.7], [25.3, 2351.6], [21.6, 2351.6]], '#cfcabe', 'gravel'),
];

// Tree returns the photos show as walls, roofs, wires and poles: [x, z, height, radius, kind], by the building they belong to.
export const MIDWEST_TREE_RETURNS = new Map([
  // Brick block at Clay and Locust: its own walls and parapets, bare of trees in 2166 and 2172.
  [104326408, [[286.5, 1848.5, 13.6026, 1.5, 1], [280.5, 1848.5, 13.6184, 1.5, 1], [275.5, 1848.5, 13.7107, 1.5, 1], [291.5, 1861.5, 13.8228, 3.5, 1],
    [291.5, 1866.5, 11.4674, 3, 0], [290.5, 1889.5, 12.2893, 2, 1], [257.5, 1859.5, 14.4611, 4.5, 1], [257.5, 1868.5, 14.4624, 3.5, 0],
    [257.5, 1874.5, 8.8234, 4, 0], [257.5, 1885.5, 10.2094, 3.5, 0], [256.5, 1907.5, 6.6739, 2.5, 0], [256.5, 1898.5, 8.541, 2.5, 0]]],
  // The Gilt's brick front on Locust: its own parapet read as two 17 m trees; 5839 and 5257 (June 2026) show an open walk there.
  [754552199, [[236.5, 1897.5, 16.7684, 4, 1], [236.5, 1907.5, 16.7097, 3.5, 1]]],
  // Library: the east wall (2166).
  [855101782, [[233.5, 1853.5, 14.5724, 2.5, 1], [233.5, 1859.5, 14.4573, 3.5, 1]]],
  // Ann and Cherry corner (1323): a wire over open lawn, the white house's roof, and the pole line down Cherry Street.
  [385069961, [[57.5, 2040.5, 20.5639, 2, 0], [69.5, 2058.5, 6.7623, 2, 0], [45.5, 2146.5, 11.4605, 2, 0], [44.5, 2163.5, 11.889, 2, 0], [43.5, 2185.5, 11.8279, 2, 0]]],
  // El Toro's roof edge and a shrub-sized return on the Fire Department's roof (1300, 1351).
  [133910660, [[105.5, 2309.5, 6.5318, 2.5, 0]]],
  [104748739, [[229.5, 2259.5, 3.2726, 1.5, 0]]],
  // Roofs of the added buildings and of the outbuilding behind the Cherry Street house; the pole in front of the black shop.
  [-2112120, [[25.5, 1819.5, 11.1672, 6.787, 0], [7.5, 1800.5, 5.9332, 4.6548, 0], [7.5, 1821.5, 5.8197, 4.4346, 0]]],
  [-2112123, [[14.5, 2345.5, 11.4015, 2, 0]]],
  [-2112124, [[171.5, 2003.5, 8.7166, 3, 0], [188.5, 2024.5, 6.8359, 5.0084, 0], [189.5, 2014.5, 7.0074, 4.9682, 0], [183.5, 1996.5, 5.7285, 3, 0],
    [196.5, 1995.5, 5.4586, 3, 0], [180.5, 1992.5, 4.9742, 3, 0], [164.5, 1992.5, 4.6589, 2.5, 0]]],
]);

/** Course-wide part of the midwest pass; skipped on a map without this part of town. */
export function finishMidwestSites(course) {
  if (!Array.isArray(course?.buildings) || !course.buildings.some(b => b?.id === 385069961)) return;
  const ids = new Set(course.buildings.map(b => b?.id));
  course.buildings.push(...ADDED.filter(b => !ids.has(b.id)).map(addedBuilding));
  for (const b of ADDED) ids.add(b.id);
  // Images salon stands 2 m east of its mapped outline (LiDAR, 0233).
  const salon = course.buildings.findIndex(b => b?.id === 658491041);
  if (salon >= 0) course.buildings[salon] = { ...course.buildings[salon], poly: SALON_OUTLINE };
  if (!course.features?.surveyedPavement?.some(row => row.source === SOURCE))
    course.features = { ...course.features, surveyedPavement: [...(course.features?.surveyedPavement ?? []), ...MIDWEST_PAVING] };
  const have = course.photoTreeExclusions ?? [], seen = new Set(have.map(String));
  const add = [...MIDWEST_TREE_RETURNS].filter(([id]) => ids.has(id)).flatMap(([, rows]) => rows).filter(r => !seen.has(String(r)));
  if (add.length) course.photoTreeExclusions = [...have, ...add];
}
