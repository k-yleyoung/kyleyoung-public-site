// Round four: south buildings matched to the street photos, one by one.
// Every row names the photos that show the building; the first listed photo is
// the camera it was compared from. homes are full fits (openings, porches and
// signs from the photo), light rows only set what a farther or partly hidden
// view shows, gone rows are outlines where the photo shows open ground.
import { photoPass, siding, brick, base, lights, overhead, man, vent, stack, box, frame, sash, door, lamp, drain, porch } from './photo-kit.js';

import { group, frame as wall } from './north-washington-fronts.js';
import { roundCarport } from './landmark-business-fronts.js';
import { sections } from './photo-kit.js';
import { lot } from './dec21c-route11-photo-homes.js';
import { front, inside } from './dec21c-route6-photo-homes.js';

// ---------------------------------------------------------------------------
// Shops and quonsets the house builder cannot draw (canopies, mansards, service
// bays, barrel roofs) are drawn face by face as street-view sites. Plans are in
// the building's own axes: x east and z south from the outline's box centre,
// turned with its walls. Heights are metres over the ground at the site's floor.
const GLASS = [0, 0, .3];
const turned = (cx, cz, a) => (x, z) => [cx + x * Math.cos(a) - z * Math.sin(a), cz + x * Math.sin(a) + z * Math.cos(a)];
const layers = () => ({ both: group(), far: group({ far: true }), near: group({ near: true }) });
/** The plan ring and the four elevations (u from the viewer's left) of a rectangle. */
const block = (at, x0, z0, x1, z1) => ({ ring: [at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1)],
  s: wall(at(x0, z1), at(x1, z1)), n: wall(at(x1, z0), at(x0, z0)), e: wall(at(x1, z1), at(x1, z0)), w: wall(at(x0, z0), at(x0, z1)) });
const site = (id, floorAt, step, groups, height, ridge = height) => ({ height, ridge,
  industrialSite: { district: 'street-view', model: 'dec21b-south-' + id, floorAt, step, groups: groups.map(g => g.data()) } });
/** Glass with a frame and glazing bars. */
function glazed(g, f, u, y, w, h, cols = 1, rows = 1, colour = '#e9e9e5', d = .03, bar = .06) {
  g.quad(f, u, y, w, h, d, GLASS, 'GLASS');
  for (let i = 0; i <= cols; i++) g.quad(f, u + (w - bar) * i / cols, y, bar, h, d + .02, colour);
  for (let i = 0; i <= rows; i++) g.quad(f, u, y + (h - bar) * i / rows, w, bar, d + .022, colour);
  return g;
}
/** A leaf in its frame, with a glass light when given its size [w, h, y]. */
function leaf(g, f, u, w, h, colour, trim, light, y = 0) {
  g.quad(f, u - .08, y, w + .16, h + .08, .025, trim).quad(f, u, y, w, h, .04, colour);
  if (light) g.quad(f, u + (w - light[0]) / 2, y + light[2], light[0], light[1], .05, GLASS, 'GLASS');
  return g;
}
/** Barrel vault over a rectangle, its axis along x or z, with closed ends. */
function vault(g, at, x0, z0, x1, z1, axis, spring, crown, n, skin, end) {
  const across = axis === 'x' ? [z0, z1] : [x0, x1], along = axis === 'x' ? [x0, x1] : [z0, z1];
  const mid = (across[0] + across[1]) / 2, half = (across[1] - across[0]) / 2;
  const P = (l, t, y) => { const [x, z] = axis === 'x' ? at(l, t) : at(t, l); return [x, y, z]; };
  const arc = [[across[0], -.6], ...Array.from({ length: n + 1 }, (_, i) => [mid - half * Math.cos(Math.PI * i / n), spring + (crown - spring) * Math.sin(Math.PI * i / n)]), [across[1], -.6]];
  const centre = P((along[0] + along[1]) / 2, mid, spring), away = p => p.map((v, k) => v - centre[k]);
  for (let i = 0; i + 1 < arc.length; i++) {
    const [ta, ya] = arc[i], [tb, yb] = arc[i + 1];
    g.face([P(along[0], ta, ya), P(along[1], ta, ya), P(along[1], tb, yb), P(along[0], tb, yb)], skin, 'ROLL_UP', away(P((along[0] + along[1]) / 2, (ta + tb) / 2, (ya + yb) / 2)));
  }
  for (const l of along) g.face(arc.map(([t, y]) => P(l, t, y)), end, 'METAL', away(P(l, mid, spring)));
}

// Old filling station turned shop: a low white block office with glazed south-east
// corner under a flat canopy with a slate-blue fascia, a grey steel parapet behind
// it, and three service bays under a shake mansard on the east side.
function fillingStation() {
  const g = layers(), { both, near, far } = g, at = turned(164.54, 2736.51, -.0104);
  const white = '#dcdad3', slate = '#5a6164', steel = '#8b969b', drapes = '#a9aca6';
  const office = block(at, -4.2, 3.6, 2.9, 9.3), bays = block(at, -4.25, -9.75, 4.0, 3.6), roof = block(at, -4.35, 3.4, 4.35, 9.9);
  both.walls(office.ring, -.5, 2.8, white, 'BLOCK').walls(bays.ring, -.5, 3.4, white, 'BLOCK');
  both.slab(bays.ring, 3.4, '#8f9190', 'MEMBRANE').walls(roof.ring, 2.75, 3.1, slate, 'METAL').slab(roof.ring, 3.1, '#8d9194', 'MEMBRANE');
  near.slab(roof.ring, 2.75, '#c9cac6', 'PLAIN', [0, -1, 0]);
  both.quad(bays.s, 0, 3.05, 7.6, 1.25, .05, steel, 'METAL').quad(bays.w, bays.w.L - 4, 3.0, 4, 1.3, .02, steel, 'METAL').quad(bays.n, .5, 3.0, 3.6, 1.2, -9.5, steel, 'METAL');
  // Shake mansard over the bays.
  const E = bays.e, eave = d => [E.p(-.2, 2.75, .65), E.p(E.L + .2, 2.75, .65), E.p(E.L + .2, 4.2, -.4), E.p(-.2, 4.2, -.4)];
  both.face(eave(), '#8d877c', 'SHINGLE', E.n);
  near.face([E.p(-.2, 2.75, .65), E.p(-.2, 4.2, -.4), E.p(-.2, 2.75, 0)], slate, 'PLAIN', [-E.t[0], 0, -E.t[2]]);
  near.face([E.p(-.2, 2.75, 0), E.p(E.L + .2, 2.75, 0), E.p(E.L + .2, 2.75, .65), E.p(-.2, 2.75, .65)], '#6b6a66', 'PLAIN', [0, -1, 0]);
  far.quad(E, .9, 0, 10.5, 2.4, .03, '#3d4449');
  for (const [u, w, open] of [[.9, 2.5, 1], [4.3, 2.6, 1], [8.1, 3.0, 0]]) {
    near.quad(E, u - .3, 0, w + .6, 2.7, .02, slate, 'METAL').quad(E, u, 0, w, 2.35, .035, open ? '#23272a' : '#6f7a80', open ? 'PLAIN' : 'ROLL_UP');
    if (!open) glazed(near, E, u + .1, 1.15, w - .2, .5, 4, 1, '#6f7a80', .045, .05);
    else near.quad(E, u + .05, 2.0, w - .1, .3, .045, '#4a5358');
  }
  // Office glazing round the corner, the glass door on the east, the plain door at the south-west.
  const W = office.s, C = office.e;
  far.quad(W, 4.4, .5, 2.6, 2.1, .03, GLASS, 'GLASS').quad(C, .1, .5, 5.4, 2.1, .03, GLASS, 'GLASS');
  near.quad(W, 4.45, .5, 2.6, 2.15, .02, drapes);
  for (const [u, w] of [[4.45, 1.3], [5.8, 1.25]]) glazed(near, W, u, .5, w, 2.15, 1, 1, '#3f474d', .04, .09);
  for (const [u, w] of [[.05, 1.05], [1.15, 1.0], [2.2, 1.0]]) glazed(near, C, u, .5, w, 2.15, 1, 1, '#3f474d', .04, .09);
  leaf(near, C, 3.5, .95, 2.15, '#3f474d', '#3f474d', [.7, 1.8, .2]);
  glazed(near, C, 4.6, .5, .85, 2.15, 1, 1, '#3f474d', .04, .09);
  near.quad(W, .15, 0, 1.2, 2.75, .02, slate, 'METAL');
  leaf(near, W, .35, .75, 2.05, '#e1e1dc', slate);
  near.quad(W, 2.6, 1.75, .35, .35, .03, '#b9b7ae');
  near.post(...at(-3.7, 2.2), .14, 3.4, 5.6, '#7b5e4b', 'METAL').post(...at(3.0, 9.4), .3, 3.1, 3.35, '#77716a', 'METAL');
  return site(378810876, [165, 2744], .1, [both, far, near], 3.4, 3.9);
}

// MAG used-car office, a former fuel stop: white ribbed steel panels, a black band
// and a high white parapet round the north-east front, a lower white rear, the
// painted house panel over the entrance and the tall MAG pylon at the south-east.
function magOffice() {
  const { both, near, far } = layers(), white = '#e4e3de', black = '#454341';
  const [NW, N1, N2, SE, SW] = [[159.7, 2799.6], [173.78, 2799.27], [183.79, 2802.49], [184.0, 2812.8], [159.9, 2813.3]];
  const s1 = [178.6, 2812.95], n0 = [160.6, 2799.58];
  const front = [n0, N1, N2, SE, s1, [178.3, 2803.6], [172.6, 2801.8], [160.7, 2802.1]];
  both.walls([NW, N1, N2, SE, SW], -.6, 3.9, white, 'METAL').slab([NW, N1, N2, SE, SW], 3.9, '#c9cac7', 'MEMBRANE');
  both.walls(front, 3.75, 4.95, '#e8e7e2', 'METAL').slab(front, 4.95, '#d6d6d2', 'METAL');
  const walls = [wall(N1, n0), wall(N2, N1), wall(SE, N2), wall(s1, SE)], [north, corner, east, south] = walls;
  for (const f of walls) { both.quad(f, -.05, 3.1, f.L + .1, .68, .12, black, 'METAL'); near.quad(f, -.05, 4.86, f.L + .1, .12, .06, '#54575a'); }
  // Openings along the north side and the angled corner.
  for (const [f, u, w, y, h] of [[corner, 1.6, 1.4, .95, 1.25], [corner, 4.4, 1.7, .95, 1.25], [corner, 7.0, 2.6, .9, 1.35], [north, .7, 1.2, .9, 1.35]]) glazed(near, f, u, y, w, h, w > 2 ? 2 : 1, 1, '#d3d2cc');
  leaf(near, east, 8.7, .9, 2.1, '#2f3133', '#d3d2cc', [.65, 1.7, .25]);
  leaf(near, north, 2.8, .95, 2.15, '#8f9496', '#d3d2cc', [.75, 1.9, .15]); leaf(near, north, 3.8, .95, 2.15, '#8f9496', '#d3d2cc', [.75, 1.9, .15]);
  near.quad(north, 6.7, 0, 3.1, 2.35, .03, '#2b2d2f').quad(north, 6.6, 0, .1, 2.45, .04, '#d3d2cc').quad(north, 9.8, 0, .1, 2.45, .04, '#d3d2cc');
  far.quad(corner, 1.6, .9, 8, 1.3, .03, GLASS, 'GLASS').quad(north, .7, .4, 9, 1.8, .03, GLASS, 'GLASS');
  // The painted panel: a bungalow with a porch and a red truck on its lawn.
  const M = wall([178.6, 2800.7], [173.2, 2799.0]), m = (u, y, w, h, d, c) => near.quad(M, u, y, w, h, d, c);
  near.box(M, 0, 3.78, M.L, 1.75, .3, .1, '#7f9a7a', 'PLAIN');
  m(0, 3.78, M.L, .5, .31, '#5d8a45'); m(.7, 4.1, 4.3, 1.35, .315, '#66705f');
  near.face([M.p(.3, 5.3, .3), M.p(5.4, 5.3, .3), M.p(4.6, 6.3, .3), M.p(1.1, 6.3, .3)], '#6a5646', 'SHINGLE', M.n);
  near.face([M.p(1.5, 5.45, .32), M.p(3.5, 5.45, .32), M.p(2.5, 6.15, .32)], '#dfe0d8', 'PLAIN', M.n);
  for (const u of [.95, 1.75, 2.55, 3.15]) m(u, 4.2, .12, 1.15, .33, '#eceae2');
  m(1.2, 4.2, 1.8, 1.0, .322, '#3b4038'); m(3.6, 4.2, 1.2, .95, .322, '#2c2f2c'); m(3.75, 4.05, .85, .5, .335, '#a3392f');
  // Pylon, black frame on concrete footings, faces north and south.
  const p = group({ near: true, at: [187.8, 2813.2] }), A = [186.6, 2813.2], B = [189.0, 2813.2], ink = '#2a2826';
  p.post(186.8, 2813.2, .9, -.3, .55, '#a7a39a', 'CONCRETE').post(188.8, 2813.2, .9, -.3, .55, '#a7a39a', 'CONCRETE');
  p.box(wall(A, B), 0, .5, 2.4, 8.7, .14, .28, ink, 'METAL', { back: true });
  for (const f of [wall(A, B), wall(B, A)]) {
    p.quad(f, .12, 2.0, 2.16, 5.6, .15, '#f1f1ee').quad(f, .12, 7.6, 2.16, 1.45, .15, '#2b2f33').quad(f, .12, .7, 2.16, 1.3, .15, '#47474a');
    p.face([f.p(.12, 7.3, .152), f.p(2.28, 7.3, .152), f.p(2.28, 7.75, .152), f.p(.12, 7.5, .152)], '#7db6e0', 'PLAIN', f.n);
    p.label(f, .3, 8.2, 1.8, .75, .16, 'MAG', '#8cc4ec').label(f, .25, 7.85, 1.9, .24, .16, 'Chrysler Dodge Jeep Ram', '#f1f1ee');
    p.label(f, .3, 6.75, 1.8, .34, .16, 'GUARANTEED', '#3a3d40').label(f, .3, 6.25, 1.8, .46, .16, 'CREDIT', '#3f86c4');
    p.quad(f, .35, 5.75, 1.7, .38, .155, '#5fb345').label(f, .6, 5.8, 1.35, .28, .16, 'APPROVAL', '#ffffff');
    ['Your Car', 'Your Decision', 'Your Drive', 'Your Freedom', 'Your Future'].forEach((t, i) => p.label(f, .4, 5.25 - i * .3, 1.6, .22, .16, t, '#3a3d40'));
    p.label(f, .3, 3.35, 1.8, .28, .16, 'WE SAY YES!', '#3a3d40');
  }
  return site(10714621, [180, 2800], .1, [both, far, near, p], 4.4, 4.95);
}

// James Carpets & Design: a white shopfront between brick piers under a grey shingle
// mansard with the blue sign on it, a blue door set back between angled lights, and
// a long pale green steel store behind.
function jamesCarpets() {
  const { both, near, far } = layers(), at = turned(249.92, 2863.43, -.0189);
  const body = block(at, -20.0, -4.35, 20.4, 4.35), white = '#ecebe6', brickRed = '#8c4433', roof = '#77736c';
  for (const k of ['n', 's', 'e']) both.quad(body[k], 0, -2.6, body[k].L, 7.1, 0, '#b9c8bf', 'METAL');
  both.quad(body.w, 0, -.6, 8.7, 4.2, 0, white, 'SIDING').slab(body.ring, 4.45, '#a5a7a4', 'MEMBRANE');
  // Mansard: front slope with a hipped return at each corner.
  const W = body.w, L = 8.7, lo = 3.05, hi = 4.5;
  both.face([W.p(-.55, lo, .75), W.p(L + .55, lo, .75), W.p(L - .15, hi, -.25), W.p(.15, hi, -.25)], roof, 'SHINGLE', W.n);
  both.face([W.p(-.55, lo, -1.6), W.p(-.55, lo, .75), W.p(.15, hi, -.25), W.p(.15, hi, -1.6)], roof, 'SHINGLE', [-W.t[0], 0, -W.t[2]]);
  both.face([W.p(L + .55, lo, .75), W.p(L + .55, lo, -1.6), W.p(L - .15, hi, -1.6), W.p(L - .15, hi, -.25)], roof, 'SHINGLE', W.t);
  near.face([W.p(-.55, lo, -1.6), W.p(L + .55, lo, -1.6), W.p(L + .55, lo, .75), W.p(-.55, lo, .75)], '#e3e2dc', 'PLAIN', [0, -1, 0]);
  near.quad(W, -.55, lo - .12, L + 1.1, .16, .76, '#f1f0ec').face([W.p(.15, hi, -.25), W.p(L - .15, hi, -.25), W.p(L - .15, hi, -1.6), W.p(.15, hi, -1.6)], '#8d8f8c', 'PLAIN', [0, 1, 0]);
  for (const u of [.45, 7.75]) near.box(W, u, 0, .52, lo, .12, .12, brickRed, 'BRICK');
  near.quad(W, 1.0, 0, 2.3, .5, .03, brickRed, 'BRICK').quad(W, 5.4, 0, 2.3, .5, .03, brickRed, 'BRICK');
  glazed(near, W, 1.25, .75, 1.7, 1.7, 5, 4, '#f1f0ec', .04, .04); glazed(near, W, 5.85, .75, 1.7, 1.7, 5, 4, '#f1f0ec', .04, .04);
  glazed(near, W, 3.2, .75, .35, 1.7, 2, 5, '#f1f0ec', .04, .035); glazed(near, W, 5.05, .75, .45, 1.7, 2, 5, '#f1f0ec', .04, .035);
  leaf(near, W, 3.7, 1.1, 2.2, '#2c4fa3', '#f1f0ec', [.7, 1.3, .65]);
  glazed(near, W, 3.85, 2.45, .8, .35, 1, 1, '#f1f0ec', .04);
  far.quad(W, 1.25, .75, 1.7, 1.7, .03, GLASS, 'GLASS').quad(W, 5.85, .75, 1.7, 1.7, .03, GLASS, 'GLASS').quad(W, 3.7, 0, 1.1, 2.2, .03, '#2c4fa3');
  for (const u of [5.75, 6.8]) { const [x, , z] = W.p(u, 0, .65); near.prism([[x - .4, z - .45], [x + .35, z - .45], [x + .35, z + .45], [x - .4, z + .45]], -.2, .72, '#486433', 'LEAF', { topColour: '#58763d' }); }
  // Sign board standing on the mansard.
  both.box(W, 1.75, 4.25, 5.1, 1.0, .25, .16, '#eeeeea', 'PLAIN', { back: true });
  near.quad(W, 1.83, 4.33, 4.94, .84, .26, '#3558a6').label(W, 2.8, 4.68, 3.85, .42, .27, 'JAMES CARPETS', '#f4f4f1').label(W, 4.0, 4.38, 1.5, .24, .27, '& DESIGN', '#f4f4f1');
  near.face([W.p(1.95, 5.1, .27), W.p(2.65, 5.1, .27), W.p(2.65, 4.75, .27), W.p(2.3, 4.38, .27), W.p(1.95, 4.75, .27)], '#f1f1ee', 'PLAIN', W.n);
  near.face([W.p(2.02, 5.05, .28), W.p(2.58, 5.05, .28), W.p(2.3, 4.46, .28)], '#22397d', 'PLAIN', W.n);
  return site(516352414, [228, 2864], .1, [both, far, near], 4.5, 5.25);
}

// Big O Tires: a long white-panelled service wing with seven open bays between
// brick piers, and a taller shop and office block at the west end with brick
// corner piers, a glazed storefront, a red canopy and the red Big O letters.
function bigO() {
  const { both, near, far } = layers(), at = turned(269.88, 2800.39, -.0127), office = group({ at: [243, 2798] }), sign = group({ near: true, at: [243, 2798] });
  const panel = '#e0e0dc', brickGrey = '#6f635c', red = '#b8262d', edge = '#eceae2', dark = '#2a2b2c';
  const wing = block(at, -13.4, -7.7, 22.9, 8.0), N = wing.n, top = 6.9;
  for (const k of ['s', 'e']) both.quad(wing[k], 0, -2.6, wing[k].L, 2.6 + 3.1, 0, brickGrey, 'BRICK').quad(wing[k], 0, 3.1, wing[k].L, top - 3.1, 0, panel, 'PLAIN');
  both.slab(wing.ring, top - .25, '#d2d3d0', 'MEMBRANE');
  const bays = Array.from({ length: 7 }, (_, i) => [2.5 + i * 4.72, 3.75, 3.35]);
  far.quad(N, 0, -2.2, N.L, 5.6, 0, brickGrey, 'BRICK').quad(N, 0, 3.4, N.L, top - 3.4, 0, panel, 'PLAIN');
  for (const [u, w, h] of bays) far.quad(N, u, 0, w, h, .03, dark);
  near.facade(N, -2.2, 3.4, brickGrey, 'BRICK', bays).quad(N, 0, 3.4, N.L, top - 3.4, 0, panel, 'PLAIN');
  near.quad(N, 0, top - .2, N.L, .28, .12, edge).quad(N, 2.2, 3.34, 32.6, .1, .03, '#d3d2cc');
  const jobs = ['A/C SERVICE', 'BRAKES', 'SHOCKS & STRUTS', 'ALIGNMENT', 'LIFT KITS', 'TIRES', 'OIL CHANGE'];
  bays.forEach(([u, w, h], i) => {
    near.bay(N, u, w, h, 5.5, '#8d8f8e', 'PLAIN', { back: '#3a3d3f', ceiling: '#55585a' }).quad(N, u, -.02, w, .03, -.01, '#a19f99', 'CONCRETE');
    near.face([N.p(u, 0, 0), N.p(u + w, 0, 0), N.p(u + w, 0, -5.5), N.p(u, 0, -5.5)], '#8b8983', 'CONCRETE', [0, 1, 0]);
    for (const e of [u - .1, u + w]) near.quad(N, e, 0, .1, h, .03, red);
    near.quad(N, u + w * .22, .9, w * .56, .5, -3.6, '#a3302f').quad(N, u + w * .3, 1.4, w * .4, .35, -3.7, '#51595f');
    near.quad(N, u + .75, 3.62, 2.3, .55, .05, '#f3f3f0').quad(N, u + .75, 3.62, 2.3, .14, .055, dark).label(N, u + .9, 3.8, 2.0, .3, .065, jobs[i], red);
  });
  // Concrete apron from the bay sills down to the lot.
  const lot = [-1.75, -1.65, -1.5, -1.45, -1.3, -1.05, -.6, .05];
  lot.forEach((y, i) => { if (i < 7) near.face([N.p(i * 5.18, -.03, 0), N.p((i + 1) * 5.18, -.03, 0), N.p((i + 1) * 5.18, lot[i + 1], 5), N.p(i * 5.18, y, 5)], '#b9b6ad', 'CONCRETE', [0, 1, 0]); });
  near.face([N.p(0, -.03, 0), N.p(0, lot[0], 5), N.p(0, -2.4, 0)], '#a8a59c', 'CONCRETE', [-N.t[0], 0, -N.t[2]]);
  // Shop and office block.
  const shop = block(at, -22.95, -8.1, -13.4, 8.1), T = 7.3;
  office.walls(shop.ring, -1.4, T, brickGrey, 'BRICK').slab(shop.ring, T - .2, '#d2d3d0', 'MEMBRANE');
  sign.coping(shop.ring, T + .05, .22, edge, .14);
  for (const [f, u, w, glass, name] of [[shop.w, 1.35, 8.1, [[4.35, 4.7, 4]], [1.9, 6.6]], [shop.n, 1.6, 6.3, [[1.8, 5.9, 5]], [2.0, 5.5]]]) {
    office.quad(f, u, 3.35, w, T - 3.35, .03, panel, 'PLAIN');
    for (const [a, b, n] of glass) glazed(sign, f, a, .55, b, 2.6, n, 2, '#cfd0ce', .04);
    sign.face([f.p(u, 3.3, 1.1), f.p(u + w, 3.3, 1.1), f.p(u + w, 3.42, .05), f.p(u, 3.42, .05)], red, 'METAL', [0, 1, 0]).quad(f, u, 3.16, w, .16, 1.1, red, 'METAL');
    for (let i = 0; i < 5; i++) { const a = u + .45 + i * (w - .9) / 4; sign.face([f.p(a, 3.32, 1.05), f.p(a + .07, 3.32, 1.05), f.p(a + .07, 4.4, .05), f.p(a, 4.4, .05)], '#d9d9d6', 'PLAIN', f.n); }
    // BIG O TIRES, the O drawn as the ring mark.
    const [a, l] = name, h = .82, y = 4.95, cap = l * .30, o = l * .13;
    sign.label(f, a, y, cap, h, .06, 'BIG', red).label(f, a + cap + o + .12, y, l - cap - o - .12, h, .06, 'TIRES', red);
    const c = a + cap + o / 2 + .06, ring = (r, d) => Array.from({ length: 12 }, (_, i) => f.p(c + r * Math.cos(i * Math.PI / 6), y + h / 2 + r * Math.sin(i * Math.PI / 6), d));
    sign.face(ring(.5, .06), red, 'PLAIN', f.n).face(ring(.24, .07), panel, 'PLAIN', f.n);
  }
  leaf(sign, shop.w, 1.75, .95, 2.2, '#cfd0ce', '#cfd0ce', [.75, 1.9, .2], .02); leaf(sign, shop.w, 2.75, .95, 2.2, '#cfd0ce', '#cfd0ce', [.75, 1.9, .2], .02);
  glazed(sign, shop.w, 1.75, 2.35, 1.95, .8, 1, 1, '#cfd0ce', .04);
  office.quad(shop.w, 10.8, 3.35, 5.1, T - 3.35, .03, panel, 'PLAIN');
  return site(933777003, [257, 2787], .1, [both, far, near, office, sign], 7.3);
}

// Century 21: red-brown brick office with shallow piers, slit windows and a brown
// standing-seam mansard all round, and the black sign by the street.
function century21() {
  const { both, near, far } = layers(), at = turned(242.06, 2828.86, -.022), b = block(at, -9.3, -4.54, 9.3, 4.54), red = '#a86548', brown = '#4d443a';
  both.walls(b.ring, -.6, 3.2, red, 'BRICK').slab(b.ring, 3.9, '#c4c4bf', 'MEMBRANE');
  for (const k of ['n', 's', 'e', 'w']) {
    const f = b[k], L = f.L;
    both.face([f.p(-.6, 3.0, .6), f.p(L + .6, 3.0, .6), f.p(L + .35, 4.35, .35), f.p(-.35, 4.35, .35)], brown, 'METALROOF', f.n);
    near.face([f.p(-.6, 3.0, .6), f.p(L + .6, 3.0, .6), f.p(L, 3.0, 0), f.p(0, 3.0, 0)], '#3e372f', 'PLAIN', [0, -1, 0]).quad(f, -.36, 4.27, L + .72, .1, .37, '#8b4a3c');
    near.face([f.p(-.35, 4.35, .35), f.p(L + .35, 4.35, .35), f.p(L, 3.9, 0), f.p(0, 3.9, 0)], brown, 'METAL', f.n.map(v => -v));
  }
  for (const f of [b.s, b.n]) for (const u of [2.75, 5.6, 8.35, 11.55, 14.4]) near.box(f, u, -.4, .4, 3.4, .1, .1, red, 'BRICK', { top: false });
  for (const u of [1.65, 4.6, 7.0, 13.2, 15.9]) glazed(near, b.s, u, .75, .5, 1.65, 1, 1, '#2f2823', .03);
  leaf(near, b.s, 9.7, 1.0, 2.15, '#2f2823', '#2f2823', [.75, 1.8, .2]);
  near.quad(b.s, 8.95, 1.55, .3, .4, .04, '#2a2623');
  far.quad(b.s, 9.7, 0, 1.0, 2.15, .03, '#2f2823');
  for (const u of [3.5, 9.0, 14.5]) glazed(near, b.n, u, .75, .5, 1.65, 1, 1, '#2f2823', .03);
  const sign = group({ near: true, at: [227, 2825.8] }), A = [225.4, 2825.8], B = [228.5, 2825.8];
  for (const x of [225.5, 228.4]) sign.post(x, 2825.8, .14, -.2, 3.9, '#1f1f20', 'METAL');
  sign.box(wall(A, B), .1, 1.35, 2.9, 2.35, .08, .16, '#242324', 'PLAIN', { back: true, bottom: true });
  for (const f of [wall(A, B), wall(B, A)]) sign.label(f, .3, 2.05, 2.0, .42, .09, 'CENTURY 21', '#c9b27c').label(f, .3, 1.7, 1.6, .26, .09, 'Farm and Home', '#e4e1d8').label(f, 2.1, 2.8, .7, .6, .09, '21', '#c9b27c');
  return site(700700936, [238, 2834], .1, [both, far, near, sign], 3.9, 4.35);
}

// China Garden: a plain beige stucco box with a round logo and two dark steel awnings.
function chinaGarden() {
  const { both, near, far } = layers(), at = turned(263.34, 3691.76, .0128), b = block(at, -18.8, -5.95, 18.8, 5.95), beige = '#cbc0ae', black = '#2c2c34';
  both.walls(b.ring, -1.2, 5.0, beige, 'STUCCO').slab(b.ring, 4.7, '#c9c8c3', 'MEMBRANE');
  near.coping(b.ring, 5.04, .1, '#5b5650', .05);
  for (const [x, z, w] of [[-14.5, -1.6, 1.8], [-11.5, .6, 2.6]]) { const u = block(at, x - w / 2, z - .9, x + w / 2, z + .9); both.prism(u.ring, 4.7, 5.75, '#c4bba8', 'METAL'); }
  const W = b.w;
  for (const u of [2.7, 7.3]) {
    glazed(near, W, u, .8, 2.5, 2.1, 2, 1, black, .03);
    both.face([W.p(u - .2, 2.15, 1.0), W.p(u + 2.8, 2.15, 1.0), W.p(u + 2.8, 3.55, .08), W.p(u - .2, 3.55, .08)], black, 'METALROOF', W.n);
    for (const [e, s] of [[u - .2, -1], [u + 2.8, 1]]) near.face([W.p(e, 2.15, 1.0), W.p(e, 3.55, .08), W.p(e, 2.15, .08)], '#24242b', 'PLAIN', W.t.map(v => v * s));
  }
  far.quad(W, 2.7, .8, 2.5, 1.4, .03, GLASS, 'GLASS').quad(W, 7.3, .8, 2.5, 1.4, .03, GLASS, 'GLASS');
  const disc = (r, d) => Array.from({ length: 16 }, (_, i) => W.p(6.25 + r * Math.cos(i * Math.PI / 8), 4.2 + r * Math.sin(i * Math.PI / 8), d));
  near.face(disc(.68, .08), '#8f8a80', 'PLAIN', W.n).face(disc(.64, .09), '#f3f2ee', 'PLAIN', W.n);
  near.face([W.p(6.0, 4.15, .1), W.p(6.3, 4.1, .1), W.p(6.62, 4.5, .1), W.p(6.35, 4.55, .1)], '#3f7f4b', 'PLAIN', W.n).face([W.p(5.92, 4.3, .1), W.p(6.18, 4.15, .1), W.p(6.2, 4.62, .1)], '#b23a2c', 'PLAIN', W.n);
  near.label(W, 5.85, 3.88, .8, .17, .1, 'China', '#3a3a38').label(W, 5.8, 3.7, .9, .17, .1, 'Garden', '#3a3a38');
  for (const u of [1.35, 10.9]) near.box(W, u, 3.0, .22, .35, .15, .15, '#55524d', 'METAL');
  leaf(near, b.n, 35.4, 1.0, 2.15, '#26262b', '#3a3835', [.7, 1.6, .35]);
  near.quad(b.n, 24, 2.9, 1.1, .12, .06, '#77736b').quad(b.n, 24, -.3, .12, 3.3, .06, '#77736b').quad(b.n, 28, 2.6, .14, 2.2, .06, '#77736b');
  return site(57214533, [246, 3691], .1, [both, far, near], 5.0);
}

// White quonset with the MFA Oil board over the big sliding door of its west end
// and a timber-edged loading dock across it.
function oilQuonset() {
  const { both, near, far } = layers(), at = turned(883.48, 3476.3, -.019), skin = '#dcdfe0', end = '#e6e8e9';
  vault(far, at, -11.86, -6.07, 11.86, 6.07, 'x', .6, 6.6, 6, skin, end);
  vault(near, at, -11.86, -6.07, 11.86, 6.07, 'x', .6, 6.6, 16, skin, end);
  const E = block(at, -11.86, -6.07, 11.86, 6.07).w;
  near.quad(E, 1.2, 4.55, 9.3, .06, .03, '#a9adae').quad(E, 4.25, 1.2, .05, 3.35, .03, '#a9adae').quad(E, 10.1, 1.2, .05, 3.35, .03, '#b5b8b9').quad(E, 6.4, 2.6, .12, .16, .05, '#55585a');
  near.quad(E, 4.55, 4.62, 2.95, 1.75, .02, '#d3cfc2').quad(E, 5.4, 4.68, 1.35, 1.1, .05, '#26282b');
  near.label(E, 5.5, 5.35, 1.15, .34, .06, 'MFA OIL', '#d8483a').label(E, 5.5, 5.12, 1.15, .18, .06, 'Premium Lubricants', '#ececE8').label(E, 5.5, 4.8, 1.15, .24, .06, 'SOLD HERE', '#ececE8');
  near.box(E, 5.75, 5.95, .35, .25, .25, .25, '#5b5e60', 'METAL');
  // Loading dock.
  const dock = block(at, -13.7, -6.4, -11.9, 6.6);
  both.prism(dock.ring, -.4, .95, '#3f3d3a', 'WOOD', { topColour: '#b5a88c', topMat: 'WOOD' });
  near.box(dock.w, 0, .95, dock.w.L, .28, .08, .22, '#b39a62', 'WOOD').box(dock.n, 0, .75, dock.n.L, .4, .05, .1, '#4c5b66', 'WOOD');
  for (const u of [.1, 2.7, 5.3, 7.9, 10.5, 12.6]) near.box(dock.w, u, -.3, .3, 1.25, .06, .1, '#8d8878', 'CONCRETE');
  for (const [u, c] of [[1.7, '#4b7f73'], [3.6, '#5f86a5'], [4.5, '#c9ccc9'], [6.6, '#5f86a5'], [9.2, '#a5695b']]) near.quad(dock.w, u, .1, .62, .62, .03, c);
  // Seam patches over the crown.
  for (const x of [-7.2, -2.4, .8]) near.face([[-2.2, 6.22], [0, 6.63], [2.2, 6.22]].flatMap(([z, y], i) => i ? [] : [[x, z, y]]).concat([[x + .22, -2.2, 6.22], [x + .22, 0, 6.66], [x, 0, 6.66]]).map(([a, z, y]) => { const [p, q] = at(a, z); return [p, y + .02, q]; }), '#6f7375', 'PLAIN', [0, 1, 0]);
  return site(809969236, [872, 3476], .05, [both, far, near], 4.4, 6.6);
}

// Bare galvanised quonset, its north end closed by two tall ribbed sliding doors on
// an outside track, standing open in the middle.
function steelQuonset() {
  const { both, near, far } = layers(), at = turned(28.13, 2481.97, -.1005), skin = '#bcc1c3', end = '#aeb4b7';
  vault(far, at, -7.08, -15.24, 7.08, 15.24, 'z', .6, 6.2, 6, skin, end);
  vault(near, at, -7.08, -15.24, 7.08, 15.24, 'z', .6, 6.2, 18, skin, end);
  const N = block(at, -7.08, -15.24, 7.08, 15.24).n;
  far.quad(N, 5.4, 0, 2.4, 4.4, .06, '#222528');
  near.quad(N, 5.4, 0, 2.5, 4.55, .06, '#222528').box(N, .6, 0, 4.8, 4.5, .24, .1, '#c3c8ca', 'ROLL_UP', { back: true }).box(N, 7.9, 0, 3.7, 4.5, .24, .1, '#c3c8ca', 'ROLL_UP', { back: true });
  for (let i = 0; i < 8; i++) for (const [u, w] of [[.6, 4.8], [7.9, 3.7]]) near.quad(N, u, .3 + i * .54, w, .16, .25, '#98a2a9', 'METAL');
  near.box(N, -1.1, 4.5, 16.2, .22, .32, .22, '#d9dcdc', 'METAL', { bottom: true });
  for (const u of [-1.0, 14.9]) { const [x, , z] = N.p(u, 0, .2); near.post(x, z, .2, -.3, 4.75, '#8f8a80', 'METAL'); }
  near.quad(N, 6.0, 5.95, 1.6, .12, .05, '#8d9396');
  near.box(N, 5.6, .35, 1.5, .75, .12, .05, '#2f62ad', 'METAL');
  return site(541864515, [27, 2466], .05, [both, far, near], 4.2, 6.2);
}

const none = { garage: { type: 'none', doors: 0 } };
const metal = (wallColour, roofColour, trim, extra) => ({ wall: 'metal', wallColour, roofColour, trim, roofMaterial: 'metal', metalPanelWidth: .42, ...extra });

// Lumber-yard names printed on the house wrap of the cottage being rebuilt.
function lumberWrap(faces) {
  const g = group({ near: true });
  for (const [a, b, us, y] of faces) { const f = wall(a, b); for (const u of us) g.label(f, u, y + .32, 1.0, .5, .04, 'R.P.', '#2f4fa0').label(f, u, y, 1.0, .32, .04, 'LUMBER', '#2f4fa0'); }
  return [g.data()];
}

// The old motel court on the highway: small gabled bays with black shutters, dark
// boarded doors under the long eave, the louvred gable and the rusty awning at the
// east end. Openings are placed on the south wall by their east coordinate.
function motelFront() {
  const g = group({ near: true }), S = wall([775.5, 3716.2], [829, 3715.95]), white = '#e9e9e4', dark = '#33312f';
  const u = x => x - 775.5;
  for (const x of [780.5, 791.5, 813, 822]) {
    g.quad(S, u(x) - .45, .95, .9, 1.25, .04, white).quad(S, u(x) - .37, 1.03, .74, 1.09, .05, GLASS, 'GLASS').quad(S, u(x) - .37, 1.55, .74, .05, .06, white);
    for (const s of [-.87, .47]) g.quad(S, u(x) + s, .95, .4, 1.25, .05, '#2b2b2d');
  }
  for (const x of [777.6, 783.8, 787.2, 795.2, 809.6, 816.6, 819.4, 825.6]) g.quad(S, u(x) - .53, 0, 1.06, 2.15, .03, white).quad(S, u(x) - .45, 0, .9, 2.07, .04, dark);
  // North side: a row of small windows, some boarded, along the stepped wall.
  for (const [a, b, us] of [[[829.7, 3709.02], [811.95, 3709.97], [1.6, 4.4, 7.6, 10.4, 13.6, 16.2]], [[811.97, 3706.95], [790.15, 3707.41], [2, 5.6, 9.4, 13.2, 17, 20]], [[790.13, 3710.13], [782.39, 3710.54], [2, 5.6]], [[782.57, 3707.07], [774.69, 3707.32], [2.2, 5.6]]]) {
    const f = wall(a, b);
    us.forEach((u, i) => { g.quad(f, u - .45, .95, .9, 1.15, .04, white); if (i % 4 === 2) g.quad(f, u - .4, 1.0, .8, 1.05, .05, '#a08c6c', 'WOOD'); else g.quad(f, u - .37, 1.03, .74, .99, .05, GLASS, 'GLASS').quad(f, u - .37, 1.5, .74, .05, .06, white); });
  }
  // East end of the turned wing: louvred gable light, awning over a wide window.
  const E = wall([836.13, 3721.13], [841.01, 3716.64]);
  g.quad(E, 2.55, 3.35, 1.5, 1.0, .04, '#d9d8d2').quad(E, 2.63, 3.43, 1.34, .84, .05, '#b9b8b0', 'LOUVER');
  glazed(g, E, 2.4, .8, 2.0, 1.1, 2, 1, white, .04);
  g.face([E.p(2.25, 1.75, .75), E.p(4.55, 1.75, .75), E.p(4.55, 2.35, .04), E.p(2.25, 2.35, .04)], '#cbbfb2', 'METAL', E.n);
  const B = wall([841.01, 3716.64], [834.28, 3710.45]);
  for (const u of [1.6, 4.1, 6.9]) g.quad(B, u - .45, .95, .9, 1.15, .04, white).quad(B, u - .37, 1.03, .74, .99, .05, GLASS, 'GLASS');
  return [g.data()];
}

// Blank north wall of the brick hall: painted plaque, louvre and two coolers in a mesh cage.
function hallNorth() {
  const g = group({ near: true }), f = wall([661.34, 2706.65], [646.88, 2707.01]);
  g.quad(f, .6, .75, 1.55, 1.5, .05, '#efeeea').quad(f, 1.15, 1.75, .4, .4, .06, '#3f4f63').quad(f, 1.22, 1.82, .26, .26, .07, '#efeeea');
  // Deep white roof edge round the low blocks and along the higher one.
  for (const [a, b, y] of [[[661.34, 2706.65], [646.88, 2707.01], 3.38], [[646.88, 2707.01], [647.29, 2723.24], 3.38], [[661.48, 2712.37], [661.34, 2706.65], 3.38], [[668.83, 2712.18], [661.48, 2712.37], 3.6], [[669.35, 2733.2], [668.83, 2712.18], 3.6], [[671.06, 2733.18], [644.49, 2734.0], 5.82], [[671.06, 2746.44], [670.73, 2733.18], 5.82], [[644.49, 2734.29], [644.81, 2747.09], 5.82]]) {
    const e = wall(a, b), top = y + .4, d = .42;
    g.quad(e, -.3, y, e.L + .6, .4, d, '#e9e7e0').face([e.p(-.3, top, 0), e.p(e.L + .3, top, 0), e.p(e.L + .3, top, d), e.p(-.3, top, d)], '#d9d8d2', 'PLAIN', [0, 1, 0]).face([e.p(-.3, y, 0), e.p(e.L + .3, y, 0), e.p(e.L + .3, y, d), e.p(-.3, y, d)], '#c9c6be', 'PLAIN', [0, -1, 0]);
  }
  for (const y of [1.5, 1.35, 1.2, 1.05]) g.quad(f, .85, y, 1.05, .05, .06, '#8d8f90');
  g.quad(f, 2.7, 2.15, .95, .55, .05, '#e6e4de').quad(f, 2.78, 2.22, .79, .41, .06, '#8f8f89', 'LOUVER');
  for (const u of [3.9, 5.9]) g.box(f, u, 0, 1.0, .95, 1.5, .9, '#b9bab4', 'LOUVER');
  for (const u of [3.2, 5.3, 7.5]) { const [x, , z] = f.p(u, 0, 1.9); g.post(x, z, .06, -.2, 1.7, '#a9adad', 'METAL'); }
  g.quad(f, 3.2, 1.62, 4.3, .06, 1.92, '#a9adad').quad(f, 3.2, .8, 4.3, .04, 1.92, '#a9adad');
  return [g.data()];
}

// The cell mast standing at the green shop's east side.
function cellMast() {
  const g = group({ at: [887.5, 2705.5] }), top = group({ near: true, at: [887.5, 2705.5] }), c = '#a3a8ab';
  g.post(887.5, 2705.5, 1.0, -.4, 14, c, 'METAL').post(887.5, 2705.5, .8, 14, 27, c, 'METAL').post(887.5, 2705.5, .6, 27, 40, c, 'METAL');
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = 887.5 + 1.5 * Math.cos(a), z = 2705.5 + 1.5 * Math.sin(a); top.post(x, z, .3, 37.2, 39.4, '#c9cccc', 'PLAIN'); }
  top.box(wall([885.9, 2705.5], [889.1, 2705.5]), 0, 38.1, 3.2, .12, .06, .12, c, 'METAL', { back: true }).box(wall([887.5, 2707.1], [887.5, 2703.9]), 0, 38.1, 3.2, .12, .06, .12, c, 'METAL', { back: true });
  return [g.data(), top.data()];
}

// Dark green ribbed steel carport: long sides and rounded roof, both ends open with white edging.
function greenCarport() {
  const { both, near } = layers(), at = turned(-50.35, 2761.37, .019), green = '#3f5c4d', b = block(at, -4.7, -3.1, 4.7, 3.1);
  const arc = [[-3.1, -.3], [-3.1, 1.95], [-2.75, 2.35], [0, 2.95], [2.75, 2.35], [3.1, 1.95], [3.1, -.3]], P = (x, [z, y], k = 1) => { const [p, q] = at(x, z * k); return [p, y * (y > 0 ? k : 1), q]; };
  for (let i = 0; i + 1 < arc.length; i++) {
    const A = arc[i], B = arc[i + 1], n = [0, B[0] - A[0], -(B[1] - A[1])];
    both.face([P(-4.7, A), P(4.7, A), P(4.7, B), P(-4.7, B)], green, 'ROLL_UP', n);
    both.face([P(-4.7, A, .985), P(4.7, A, .985), P(4.7, B, .985), P(-4.7, B, .985)], '#59675f', 'PLAIN', n.map(v => -v));
    for (const [x, s] of [[4.72, 1], [-4.72, -1]]) near.face([P(x, A), P(x, B), P(x, B, .955), P(x, A, .955)], '#e9e9e5', 'PLAIN', [s, 0, 0]);
  }
  both.slab(b.ring, .03, '#a9a69c', 'CONCRETE');
  return site(826912985, [-45, 2761.4], .02, [both, near], 2.4, 2.95);
}

// 570307482 stands on a low storey: a red-brown timber deck runs along its front at floor level, wide enough at the left end to park
// under, with a stair down beside it (1506).
const deckHouse = lot(-563.68, 3522.38, 1.5249, 213, 211.1, 20);
function carDeck(g, f) {
  const wood = '#7d4132', top = 1.86, box = (u, y, w, h, d, deep, c = wood) => g.box(f, u, y, w, h, d, deep, c, 'WOOD', { back: true, bottom: true });
  g.box(f, .2, -.4, 5.2, .42, 6.4, 6.2, '#45464a', 'ASPHALT');
  box(0, top - .22, 5.6, .22, 5.5, 5.45); box(5.6, top - .22, 10.5, .22, 1.5, 1.45);
  for (const [u, d] of [[0, 5.5], [2.75, 5.5], [5.46, 5.5], [0, 2.9], [5.46, 2.9], [8.6, 1.5], [11.6, 1.5], [15.96, 1.5]]) box(u, -.3, .14, top + 1.2, d, .14);
  const rail = (u, w, d, deep) => { for (const y of [.12, .5, .88]) box(u, top + y, w, .13, d, deep); };
  rail(0, 5.6, 5.5, .06); rail(0, .06, 5.5, 5.4); rail(5.54, .06, 5.5, 3.9); rail(6.9, 9.2, 1.5, .06); rail(16.04, .06, 1.5, 1.4);
  for (let i = 0; i < 8; i++) box(5.66, top - .23 * (i + 1), 1.12, .06, 1.78 + i * .27, .28);
  for (const u of [5.62, 6.76]) for (const [y, h] of [[-.3, .24], [.75, .1]]) {
    const a = [f.p(u, top + y, 1.5), f.p(u, .06 + y, 3.75), f.p(u, .06 + y + h, 3.75), f.p(u, top + y + h, 1.5)], n = [f.n[2], 0, -f.n[0]];
    g.face(a, wood, 'WOOD', n); g.face([...a].reverse(), wood, 'WOOD', n.map(v => -v));
  }
}

const homes = [
  // Old filling station, white block with a slate-blue canopy and a shake mansard over the bays (2028, 2027).
  [378810876, { street: 'Curtis Street', camera: [156.91, 2760.41], views: [2028, 2027], from: 'house', kind: 'commercial', style: { ...siding('#dcdad3', '#8f9190', '#5a6164'), wall: 'block', form: 'commercial', roof: 'flat' }, extra: fillingStation() }],
  // MAG used-car office in a former fuel stop, white steel and a black band (2076, 2026).
  [10714621, { street: 'North Washington Street', camera: [199.76, 2825.81], views: [2076, 2026], from: 'house', kind: 'commercial', style: { ...siding('#e4e3de', '#c9cac7', '#3b3c3f'), wall: 'metal', form: 'commercial', roof: 'flat' }, extra: magOffice() }],
  // James Carpets & Design (2073, 2074, 2075).
  [516352414, { street: 'North Washington Street', camera: [200.2, 2855.91], views: [2073, 2074, 2075], from: 'house', kind: 'commercial', style: { ...siding('#ecebe6', '#77736c', '#f1f0ec'), form: 'commercial', roof: 'flat' }, extra: jamesCarpets() }],
  // Big O Tires (2021, 2023, 2079).
  [933777003, { street: 'Curtis Street', camera: [239.19, 2759.72], views: [2023, 2021, 2079], from: 'house', kind: 'commercial', style: { ...brick('#6f635c', '#d2d3d0', '#eceae2'), form: 'commercial', roof: 'flat' }, extra: bigO() }],
  // Century 21 office (2075, 2073, 2079).
  [700700936, { street: 'North Washington Street', camera: [200.2, 2855.91], views: [2075, 2073, 2079], maxDistance: 45, kind: 'commercial', style: { ...brick('#a86548', '#4d443a', '#4d443a'), form: 'commercial', roof: 'flat' }, extra: century21() }],
  // China Garden (1797, 1796).
  [57214533, { street: 'North Washington Street', camera: [213.68, 3669.99], views: [1797, 1796], style: { ...siding('#cbc0ae', '#c9c8c3', '#5b5650'), wall: 'stucco', form: 'commercial', roof: 'flat' }, extra: chinaGarden() }],
  // MFA Oil's white quonset (1816).
  [809969236, { street: 'McCormick Street', camera: [852.12, 3455.58], views: [1816], from: 'house', kind: 'industrial', style: { ...siding('#e6e8e9', '#dcdfe0', '#dcdfe0'), wall: 'metal', form: 'commercial', roof: 'gable' }, extra: oilQuonset() }],
  // Galvanised quonset behind the tractor yard (1255).
  [541864515, { street: 'Madison Street', camera: [49.93, 2441.4], views: [1255], from: 'house', kind: 'industrial', style: { ...siding('#aeb4b7', '#bcc1c3', '#d9dcdc'), wall: 'metal', form: 'commercial', roof: 'gable' }, extra: steelQuonset() }],
  // Weathered white clapboard former shop, grey shingles, a low lean-to on its east side (2057, 2058, 2050).
  [260294624, { street: 'East Street', camera: [65.29, 2958.6], views: [2057, 2058, 2050], style: siding('#e2e1da', '#a3a19b', '#e9e8e3', { ...none, gableTrim: true }),
    parts: [[-4.24, .4, -3.71, 3.71, 2.75, 5.0, 'gable', 'v'], [.4, 4.24, -3.71, 3.71, 2.62, 2.62, 'flat', 'u']].map(p => frame(57.17, 2945.39, 3.1146, 232.5)(...p)),
    fit: { ...base(.18, '#8d887d', 'stone'), wallEaves: 'split' },
    add: [{ ...sash(.25, 1.0, null, 1.2, .72), panes: [2, 1] }, sash(.63, .85, null, 1.1, .95), sash(.84, .65, null, 1.4, .65),
      ...lights('right', [.1, .48, .82], .5, 1.4, .62), ...lights('left', [.12, .46], .6, 1.25, 1.05), man(.78, 'left', '#dddcd5', 1.05)] }],
  // Slate-blue board-and-batten cottage with white trim: grey shingles, a low flat wing to the south, a big sliding panel and an open bay on the east (1517, 1518).
  [280839823, { street: 'Keith Avenue', camera: [-349.72, 3486.74], views: [1517, 1518, 793], style: { ...siding('#8597a8', '#8d8b88', '#eeeeea', none), wall: 'wood' },
    parts: [[-6.9, 6.9, -7.1, -1.05, 2.65, 4.5, 'gable', 'u'], [-2.6, 6.9, -1.05, 7.15, 2.5, 2.5, 'flat', 'u']].map(p => frame(-338.3, 3473.22, 3.0984, 216.2)(...p)), fit: { wallEaves: 'split' },
    add: [sash(.21, .95, null, .85, 1.2), sash(.45, .6, null, 1.3, .55), sash(.74, .6, null, 1.3, .55), sash(.1, .7, null, .85, 1.25, 'left'), sash(.3, .7, null, .85, 1.25, 'left'),
      door(.62, '#eeeeea', .4, 'left'), sash(.85, .6, null, 1.3, .55, 'left'), overhead(.4, 1.9, 2.05, 'right', '#c3ccd4', { panels: [1, 1] }), overhead(.78, 3.4, 2.05, 'right', '#33383d', { panels: [1, 1] })] }],
  // Cream panelled garage under brown-red shingles, a wide sliding door and an open lean-to at each end (1741, 1739).
  [930215928, { street: 'Williams Street', camera: [-1.75, 3297.89], views: [1741, 1739], from: 'house', kind: 'garage', style: { ...siding('#dcc9a4', '#8c7466', '#6a4a3f', none), wall: 'wood' },
    parts: [[-3.3, 3.75, -3.55, 3.55, 2.3, 4.2, 'gable', 'u'], [-5.5, -3.3, -3.55, 3.55, 2.1, 2.1, 'flat', 'u', { open: { postWidth: .12, colour: '#4b4038' } }],
      [3.75, 5.5, -3.55, 3.55, 2.1, 2.1, 'flat', 'u', { open: { postWidth: .12, colour: '#4b4038' } }]].map(p => frame(-27.23, 3294.4, 1.5476, 227.06)(...p)),
    extra: { poly: [[-30.66, 3299.94], [-23.55, 3299.78], [-23.6, 3297.7], [-23.76, 3290.65], [-23.8, 3288.81], [-30.92, 3288.98], [-30.88, 3290.65], [-30.71, 3297.7]] },
    add: [overhead(.52, 3.4, 2.1, 'front', '#d8c49d', { panels: [3, 1] })] }],
  // Cottage being rebuilt in white RP Lumber house wrap, brown shingles giving way to white underlayment over the porch end (1437, 1441, 1446).
  [263695230, { street: 'Cowgill Street', camera: [-100.98, 3131.14], views: [1437, 1441, 1446], style: siding('#dfe4ea', '#a3917f', '#e6e9ec', { ...none, wall: 'stucco' }),
    parts: [[-7.2, -2.1, -4.9, 5.05, 2.95, 4.8, 'gable', 'v'], [-2.1, 2.7, -4.9, 5.05, 2.75, 4.35, 'gable', 'u'], [2.7, 7.2, -4.9, 2.05, 2.75, 4.35, 'gable', 'u', { roofColour: '#d8d9d8' }]].map(p => frame(-119.16, 3139.86, 1.5954, 231.2)(...p)),
    fit: { wallEaves: 'split', streetDetails: lumberWrap([[[-124.1, 3146.93], [-114.45, 3147.16], [.3, 2.3, 4.0, 5.7, 8.4], 1.0], [[-114.4, 3147.1], [-114.16, 3137.36], [1.6, 3.2, 5.1, 7.4, 8.6], 1.0], [[-117.16, 3137.28], [-117.05, 3132.78], [2.0, 3.5], .55]]) },
    add: [sash(.07, .75, null, .75, 1.55), { ...sash(.42, 1.25, null, .75, 1.45), panes: [2, 2] }, door(.75, '#3a3632', .4), sash(.86, .7, null, 1.0, 1.2), porch(.69, .985, 2.7, 'shed', 2, { colour: '#b9966a', roofColour: '#d8d9d8', postWidth: .1 }), sash(.15, .75, null, .75, 1.55, 'left'), sash(.78, .75, null, .75, 1.55, 'left'), vent(.175, 3.75, 'front', .4, .6)] }],
  // White two-storey house under light grey shingles, a low front wing, two gabled rear wings and a covered east porch (1696, 1688, 361).
  [606308432, { street: 'Cowgill Street', camera: [-102.19, 2999.8], views: [1696, 1688, 361], storeys: 2, style: siding('#eeeeea', '#b1aea6', '#f1f1ed', none),
    parts: [box([-130.1, 2977.7], [-118.3, 2987.7], 231.9, 5.0, 6.5, 'gable', 'ew', { stepWalls: true, continuous: true, wallBase: 234.3 }), box([-130.3, 2970.4], [-115.7, 2977.75], 231.9, 2.5, 3.7, 'gable', 'ew'),
      box([-122, 2987.7], [-115.75, 2993.75], 231.9, 2.6, 4.0, 'gable', 'ns'), box([-130.1, 2987.7], [-122, 2993.75], 231.9, 2.45, 3.6, 'gable', 'ns')],
    extra: { poly: [[-130.28, 2970.56], [-115.97, 2970.39], [-115.88, 2977.7], [-118.3, 2977.7], [-118.3, 2987.7], [-115.76, 2987.7], [-115.68, 2993.72], [-134.24, 2993.95], [-134.27, 2991.82], [-130.02, 2991.77]] },
    fit: { wallEaves: 'split', blankFaces: ['front'] },
    add: [porch(.275, .68, 2.4, 'shed', 4, { face: 'left', roofColour: '#b1aea6', colour: '#eeeeea' }), man(.4, 'left', '#6b5a4c'), sash(.085, .85, null, .85, 1.15, 'left'), sash(.125, .85, null, .85, 1.15, 'left'), sash(.36, .8, null, .9, 1.2, 'left'), { ...sash(.7, .7, null, 3.4, .9, 'back'), wallAt: [-121, 2987.7] }, { ...sash(.2, .8, null, 3.35, 1.0), wallAt: [-119.8, 2977.7] }, sash(.82, .8, null, .8, 1.3, 'back'), sash(.42, .8, null, .8, 1.2, 'back'), { ...sash(.55, 1.3, null, 3.3, 1.0, 'right'), panes: [2, 2] }, sash(.62, .8, null, .9, 1.2, 'right')] }],
  // Small beige lap cottage, tan shingles, a rustic board porch across half the front (1952, 1954, 1955).
  [170452239, { street: 'Conn Street', camera: [542.76, 2568.04], views: [1952, 1954, 1955], from: 'garage', kind: 'house', style: siding('#cdc1ab', '#a99a84', '#d8cfbd', none), fit: base(.15),
    add: [{ kind: 'cladding', face: 'front', u0: .02, u1: .22, y0: 0, y1: 2.45, colour: '#9d9384', material: 'siding' }, sash(.42, 1.1, null, .95, 1.1), door(.64, '#d9d2c2', .4), lamp(.93), drain(.975), { ...sash(.5, .8, null, .95, 1.1, 'right'), trim: '#4f6f68' },
      porch(.23, .77, 1.7, 'shed', 3, { eaveDrop: .3, colour: '#6f5541', postWidth: .13, roofColour: '#858478', railing: true, skirt: 'boards', skirtColour: '#7b4f3a', deckColour: '#7a644f' })] }],
  // White weathered board shed under dark shingles, one doorway and a pair of small windows (2043, 2044).
  [653864630, { street: 'Jameson Street', camera: [55.37, 2857.43], views: [2043, 2044], from: 'house', kind: 'shed', style: { ...siding('#e4e3de', '#43403e', '#e4e3de', none), wall: 'wood' },
    add: [man(.1, 'front', '#3a3733', .8), sash(.52, .75, null, 1.25, .7), sash(.67, .75, null, 1.25, .7)] }],
  // White steel mobile home, grey panels beside the front window, a striped awning, open carport at the left (1609, 1607, 1610).
  [851705355, { street: 'East Street', camera: [-211.89, 2962.61], views: [1609, 1607, 1610], style: metal('#e3e4e2', '#d5d6d4', '#eeeeea', { ...none, form: 'mobile' }),
    parts: [[-2.19, 2.05, -10.25, 10.4, 2.95, 3.25, 'gable', 'v'], [-5.95, -1.1, -2.85, 7.35, 2.5, 2.5, 'flat', 'v', { open: { postWidth: .12, colour: '#eeeeea' } }]].map(p => frame(-235.45, 2943.6, 2.4885, 230.85)(...p)),
    fit: { ...base(.45, '#d9d9d5', 'metal'), wallEaves: 'split' },
    add: [{ ...sash(.63, 1.35, null, .75, 1.0), panes: [3, 1], awning: { colour: '#c9ccca', stripe: '#8c9294', depth: .5, drop: .35 } }, ...[.33, .925].map(u => ({ kind: 'cladding', face: 'front', u0: u - .055, u1: u + .055, y0: 0, y1: 2.85, colour: '#5a6066', material: 'metal' })),
      man(.36, 'right', '#eeeeea'), ...lights('left', [.1, .24], .75, 1.2, 1.0, '#6f767b')] }],
  // Split-entry house: brown brick front with two rows of windows, grey lap sides, grey shingles (514, 1887, 1891).
  [676141198, { street: 'Herriford Street', camera: [717.46, 2659.15], views: [514, 1887, 1891], storeys: 2, style: brick('#93796a', '#7d7b78', '#eeeeea', { ...none, wall2: { material: 'siding', colour: '#b3b5b5', where: 'sides' } }),
    parts: [[-6.84, 4.84, -3.05, 5.97, 4.8, 6.6, 'gable', 'u'], [-3.12, 4.84, -7.83, -3.05, 2.6, 2.6, 'flat', 'u']].map(p => frame(744.64, 2657.95, -2.3195, 232.15)(...p)), fit: { wallEaves: 'split', blankFaces: ['left'] },
    add: [...lights('front', [.17, .37, .72, .88], .95, .45, .85), ...lights('front', [.17, .37, .72, .88], .95, 2.75, 1.1), door(.55, '#eeeeea', .5), lamp(.6),
      { kind: 'cladding', face: 'left', u0: .02, u1: .98, y0: 0, y1: 4.7, colour: '#b3b5b5', material: 'siding' }] }],
  // Beige lap trailer-type house, white gable, brown-cased window with a cooler in the end, a small entry addition at the left (1459, 1462).
  [145683280, { street: 'Cowgill Street', camera: [-100, 3303.72], views: [1459, 1462], style: siding('#e3ddcf', '#8f8e8d', '#eeeeea', { ...none, wall2: { material: 'metal', colour: '#eeeeea', where: 'gables' } }),
    parts: [[-1.05, 3.2, -7.05, 7.05, 2.55, 3.8, 'gable', 'v'], [-3.2, -1.05, 1.1, 7.0, 2.35, 2.35, 'flat', 'v']].map(p => frame(-130.17, 3301.15, 1.552, 230.0)(...p)), fit: { wallEaves: 'split' },
    add: [{ kind: 'cladding', face: 'front', u0: .49, u1: .8, y0: 1.25, y1: 2.2, colour: '#6d4e3d', material: 'wood' }, { ...sash(.645, .85, null, 1.35, .75), casing: '#6d4e3d' }, vent(.665, 2.95, 'front', .4, .4, '#8c8a84'),
      { kind: 'cladding', face: 'front', u0: .02, u1: .31, y0: 0, y1: 2.3, colour: '#eceae5', material: 'metal' }, man(.17, 'front', '#dcdad4'), ...lights('left', [.2, .4], .75, 1.1, 1.0)] }],
  // White house behind a big flat carport with a weathered fascia (1461, 1463).
  [439719308, { street: 'Cowgill Street', camera: [-99.92, 3334.58], views: [1461, 1463], style: siding('#ecebe7', '#b0ada7', '#eeeeea', none),
    parts: [[-4.12, 4.12, -8.75, -.6, 2.9, 4.6, 'gable', 'v'], [-4.12, 4.12, -.6, 8.75, 2.55, 2.55, 'flat', 'v', { open: { postWidth: .14, colour: '#a9a194', between: 2 }, fasciaColour: '#a39a8b' }]].map(p => frame(-121.3, 3344.48, 1.5574, 229.6)(...p)),
    extra: { poly: [[-130.08, 3340.48], [-129.97, 3348.72], [-121.9, 3348.61], [-112.52, 3348.48], [-112.63, 3340.25], [-121.9, 3340.37]] },
    add: [door(.62, '#e4e3dd', .4), sash(.3, 1.1, null, .8, 1.2), ...lights('left', [.13], .8, 1.0, 1.25), man(.36, 'left', '#e4e3dd')] }],
  // Raised taupe house with maroon shutters behind a big red-brown wood deck (1506, 1505).
  [570307482, { street: '5th Avenue', camera: [-543.49, 3516.5], views: [1506, 1505], style: siding('#968b81', '#9a8874', '#eeeeea', { ...none, porch: 'none' }),
    parts: [deckHouse(-7.95, 7.95, -4.24, 4.24, 2.72, 4, 'gable', 'u')],
    fit: { ...inside({ foundation: { height: 1.9, material: 'concrete', colour: '#83857d', parkingBelow: true }, floor: 213 }), streetDetails: [front(deckHouse, -8.1, 8, 4.24, carDeck)] },
    add: [{ ...door(.13, '#eeeeea', .8), w: 1.6, double: true, coveredByPorch: true }, { ...door(.355, '#eeeeea', .7), coveredByPorch: true }, { ...sash(.535, 1.5, '#6b2f33', .85, 1.2), layout: 'double-vertical' }, sash(.73, .95, '#6b2f33', .85, 1.2), sash(.9, .95, '#6b2f33', .85, 1.2), sash(.25, .95, '#6b2f33', .85, 1.2, 'right'), sash(.7, .95, '#6b2f33', .85, 1.2, 'right')] }],
  // White lap cottage with tan trim, light grey shingles, a small wood-railed porch and an awning on the left window (1997, 2094, 2000).
  // Two-storey farmhouse in grey-blue lap: dark green-grey roof, a porch in the south-east nook on white posts (1217, 751).
  [704937732, { street: 'Page Street', camera: [-263.02, 2463.43], views: [1217, 751], storeys: 2, style: siding('#8d949b', '#4f5852', '#e3e4e0', none), fit: { ...base(.4), wallEaves: 'split' },
    parts: [[-4.6, 4.6, -5.5, 3.4, 5.2, 7.7, 'hip', 'u'], [.35, 4.6, 0, 5.5, 5.2, 7.2, 'gable', 'v']].map(p => frame(-290.15, 2450.51, 1.5622, 228.1)(...p)),
    add: [sash(.33, .8, null, 3.35, 1.35), sash(.77, .85, null, 3.35, 1.35), sash(.77, .85, null, .85, 1.45), door(.38, '#5c5148', .5), sash(.17, .85, null, .85, 1.45), ...lights('left', [.3, .7], .85, .85, 1.45), ...lights('left', [.3, .7], .85, 3.35, 1.35),
      porch(.05, .5, 1.9, 'shed', 3, { colour: '#e6e6e2', roofColour: '#4f5852' })] }],
  // Not a house: the long cream block shop at the salvage lot, red-brown shingles, white overhead doors down the south side (1524, 1526).
  [799003552, { street: 'Gilbert Street', camera: [-318.97, 3688.52], views: [1524, 1526], from: 'house', kind: 'industrial', style: { ...siding('#d8d0b8', '#86594c', '#86594c', none), wall: 'block', form: 'commercial', roof: 'gable' },
    parts: [frame(-267.16, 3695.6, -1.5801, 213)(-5.83, 5.83, -16.7, 16.7, 3.6, 6.3, 'gable', 'v')],
    add: [overhead(.64, 4.1, 3.1, 'front', '#ecebe6', { lites: 'row' }), { ...sash(.34, 2.0, null, 1.45, .75), panes: [4, 1] }, { ...vent(.1, 2.3, 'front', .5, .5, '#8b8778'), gable: false, shape: 'round' },
      ...[.1, .26, .42, .58, .74, .9].map(u => overhead(u, 3.0, 3.1, 'right', '#ecebe6'))] }],
  // Not a house: a pinkish-tan steel shop under a grey-green steel roof, one big white overhead door in the east gable (1525, 1527).
  [790474853, { street: 'Gilbert Street', camera: [-319.22, 3719.5], views: [1525, 1527], from: 'house', kind: 'industrial', style: metal('#a58e80', '#9fa9a3', '#cfc8bd', { ...none, form: 'commercial', roof: 'gable' }),
    parts: [frame(-364.25, 3733.15, 1.5767, 213)(-6.89, 6.89, -9.54, 9.54, 3.5, 5.6, 'gable', 'v')],
    add: [overhead(.49, 5.4, 3.35, 'front', '#ecebe6')] }],
  // Not a house: a dark green steel shop with white trim and a white steel roof on a concrete base; two overhead doors on its west side (862, 907).
  [225767466, { street: 'Meyers Street', camera: [848.33, 2656.89], views: [862, 907], from: 'house', kind: 'industrial', maxDistance: 74, style: metal('#43604f', '#dfe1e0', '#eceded', { ...none, form: 'commercial', roof: 'gable' }), fit: { ...base(.9, '#b3b0a8'), streetDetails: cellMast() },
    add: [overhead(.3, 4.2, 3.9, 'back', '#ecebe6'), overhead(.75, 4.2, 3.9, 'back', '#ecebe6'), man(.52, 'back', '#ecebe6'), man(.5, 'front', '#ecebe6')] }],
  // TP's Barber Shop: long brown-brick building under brown hipped roofs, sign board by the west end, draped windows, a wing at the east (1531, 1535).
  [68583614, { street: 'US Highway 36 Bus', camera: [-128.95, 3802.9], views: [1531, 1535], maxDistance: 45, kind: 'commercial', style: { ...brick('#b07c5c', '#94735f', '#c9b49a', none), form: 'commercial', roof: 'hip' },
    parts: [box([-135.7, 3741.9], [-108.3, 3754.1], 213.9, 2.9, 5.6, 'hip', 'ew'), box([-120.95, 3752], [-108.2, 3763.2], 213.9, 3.2, 5.4, 'hip', 'ew')],
    fit: { signText: ['TP’s', 'Barber Shop'], signAt: { face: 'front', u0: .09, u1: .17, y0: 1.6, y1: 2.6, board: '#efeee8', ink: '#8a2f2a' } },
    add: [...[.24, .45, .69, .9].map(u => ({ ...sash(u, 1.15, null, .9, 1.4), panes: [2, 1] })), door(.35, '#4a3a31', .3), { ...sash(.3, .6, null, 1.3, .7, 'right') }, { ...sash(.62, .6, null, 1.3, .7, 'right') }] }],
  // Not a house: a red-brick hall with deep white roof edges: low north and middle blocks, a higher south block, two brick chimneys, a white plaque and a caged pair of coolers on the blank north wall (1938, 440, 657).
  [739875337, { street: 'Violet Street', camera: [651.86, 2687.87], views: [1938, 440, 657], from: 'house', kind: 'civic', style: { ...brick('#ad6450', '#cfcfca', '#eceae4', none), form: 'commercial', roof: 'flat' },
    parts: [box([646.8, 2706.6], [661.5, 2723.3], 228.8, 3.1, 3.1, 'flat', 'ns', { fasciaColour: '#eceae4' }), box([653.1, 2712.1], [669.4, 2733.3], 228.8, 3.4, 3.4, 'flat', 'ns', { fasciaColour: '#eceae4' }), box([644.4, 2733.1], [671.1, 2747.2], 228.8, 5.5, 5.5, 'flat', 'ew')],
    fit: { wallEaves: 'split', streetDetails: hallNorth() },
    add: [stack([657.7, 2714.5], 228.8, 6.3, '#a5553f', .95, .85), stack([665, 2720], 228.8, 5.9, '#a5553f', .65, .6), sash(.99, .5, null, 1.2, .5, 'left'),
      ...[.07, .17, .27, .36, .72, .83, .94].map(u => ({ ...sash(u, 1.7, null, .9, 1.9), panes: [2, 3] })), ...[.47, .66].map(u => ({ ...sash(u, 3.0, null, .7, 2.3, 'back'), panes: [4, 4] })), man(.57, 'back', '#5a5f63')] }],
  // Not a house: the long-empty motel court by the highway, white lap under black shingles, brick-pillared portico, end wings turned forty-five degrees (1805, 1807).
  [989912126, { street: 'International Road', camera: [847.2, 3736.46], views: [1805, 1807], from: 'house', kind: 'commercial', maxDistance: 60, style: { ...siding('#e9e9e4', '#4a4745', '#e9e9e4', none), form: 'commercial', roof: 'gable' },
    parts: [box([774.6, 3709.4], [829.7, 3716.3], 227.2, 2.75, 5.3, 'gable', 'ew'), box([774.6, 3707], [782.6, 3712.9], 227.2, 2.75, 4.7, 'gable', 'ns'), box([790.1, 3706.9], [812, 3712.9], 227.2, 2.75, 4.7, 'gable', 'ew'),
      ...[780.5, 791.5, 813, 822].map(x => box([x - 1.7, 3713.6], [x + 1.7, 3716.35], 227.2, 2.75, 4.2, 'gable', 'ns')),
      box([797.3, 3713], [807.7, 3724.4], 227.2, 2.7, 4.9, 'gable', 'ns', { open: { postWidth: .45, colour: '#8f4f3e' } }),
      { c: [834.9, 3715.8], angle: 2.205, w: 9.6, d: 6.5, datum: 227.2, eave: 2.75, ridge: 5.7, type: 'gable', ridgeDir: 2.205, turned: true }, { c: [770.4, 3717.8], angle: -2.454, w: 10.6, d: 6.2, datum: 227.2, eave: 2.75, ridge: 5.0, type: 'gable', ridgeDir: -2.454, turned: true }],
    fit: { wallEaves: 'split', streetDetails: motelFront() }, add: [stack([803, 3711.5], 227.2, 6.6, '#8c5a48', .9, .7)] }],
  // Weathered white lap garage under light grey shingles, one white overhead door in the street gable (1214, 749).
  [816144728, { street: 'Page Street', camera: [-263.02, 2463.43], views: [1214, 749], style: siding('#e4e2dc', '#a3a09a', '#efeeea'),
    add: [overhead(.5, 2.7, 1.95, 'front', '#eceae4')] }],
  // White lap house, brown shingles, brick chimney between two awninged windows on the south, a sunroom to the street and a white steel carport at the north end (2087, 2085, 2089).
  [80176785, { street: 'Church Street', camera: [296.38, 2515.18], views: [2087, 2085, 2089], style: siding('#ecebe7', '#8f8274', '#f1f0ec', none),
    parts: [box([306.3, 2517], [320.9, 2526.4], 236.09, 2.5, 5.4, 'hip', 'ew'), box([303.7, 2508.8], [311.85, 2517.7], 236.09, 2.3, 2.7, 'gable', 'ns', { roofColour: '#e3e6e7', open: { postWidth: .1, colour: '#eef0f0', beam: .5 } }), box([311.8, 2509], [317.95, 2513.6], 236.09, 2.3, 3.5, 'hip', 'ew')],
    extra: { poly: [[303.78, 2517.61], [306.53, 2517.65], [306.43, 2526.11], [320.66, 2526.29], [320.78, 2517.14], [311.82, 2517.03], [311.87, 2513.37], [317.84, 2513.44], [317.89, 2509.1], [311.85, 2509.03], [303.88, 2508.93]] },
    fit: { wallEaves: 'split', streetDetails: [roundCarport([303.55, 2508.7], [303.55, 2517.8], 8.4, 2.45, 4.05)] },
    add: [...[.6, .71, .82, .93].map(u => sash(u, 1.2, null, .8, 1.35)), ...[.5, .74].map(u => ({ ...sash(u, .9, null, .75, 1.1, 'right'), awning: { colour: '#eeeeea', stripe: '#dcdcd6', depth: .5, drop: .35 } })), { ...stack([313.6, 2526.3], 236.09, 5.2, '#a06a50', .75, .45), base: 235.9 }, porch(.53, .62, .9, 'none', 0)] }],
  // New tan lap house where the old outline ran: tan-grey shingles, the whole east end an open porch under the main gable on white posts (442, 443).
  [156694076, { street: 'Henry Street', camera: [627.61, 2697.97], views: [442, 443], style: siding('#cfc4ad', '#a0968a', '#f2f1ec', none),
    parts: [box([591, 2661.8], [606.5, 2671.1], 228.7, 2.85, 5.0, 'gable', 'ew'), box([606.5, 2661.8], [609.1, 2671.1], 228.7, 2.85, 5.0, 'gable', 'ew', { open: { postWidth: .16, colour: '#f2f1ec', between: 2 } })],
    extra: { poly: [[591, 2671], [606.5, 2671.05], [609, 2671.06], [609.07, 2661.9], [606.5, 2661.88], [591.03, 2661.8]] }, fit: { ...base(.35, '#bdb9ae'), wallEaves: 'split' },
    add: [{ ...sash(.55, 1.5, null, .85, 1.25), panes: [2, 2] }, { ...sash(.22, 1.6, null, .6, 1.5, 'right'), panes: [2, 2] }, door(.5, '#eeeeea', .3, 'right'), { ...sash(.8, 1.6, null, .6, 1.5, 'right'), panes: [2, 2] }] }],
  // Pale blue house with a steep gable front to back and a shed dormer on each slope, brown roof (0847, 1453).
  [111608994, { street: 'Cowgill Street', camera: [-46.52, 3260.88], views: [847, 1453, 1449], storeys: 1.5,
    outline: [[-76.59, 3236.51], [-76.5, 3244.61], [-86.8, 3244.72], [-86.89, 3236.62]],
    style: siding('#9fb0c6', '#75614f', '#f1f1ee', { form: 'one-and-half', garage: { type: 'none' }, porch: 'none', shutters: null, chimney: 'none', dormers: { count: 0 } }),
    fit: { ...base(.4), parts: sections(3.1302, 229.72, [-81.65, 3240.62, 8.7, 11, 2.7, 5.6, 'gable', 'd']) },
    add: [{ kind: 'dormer', face: 'right', pos: [-80.31, 3243.95], style: 'shed', w: 3.4, wallHeight: 1.7, rise: .3, windows: 1 },
      { kind: 'dormer', face: 'left', pos: [-80.38, 3237.25], style: 'shed', w: 3.4, wallHeight: 1.7, rise: .3, windows: 1 },
      { ...sash(.46, .8, null, 3.4, 1.05, 'back'), gable: true }, sash(.18, .9, null, 1, 1.15, 'back'), sash(.78, .9, null, 1, 1.15, 'back'),
      sash(.8, .9, null, .8, 1.3, 'right'), man(.55, 'right'), sash(.25, .9, null, .8, 1.3, 'right'), sash(.3, .9, null, .8, 1.3, 'left'), sash(.7, .9, null, .8, 1.3, 'left'),
      { ...sash(.5, .8, null, 3.4, 1.05), gable: true }, sash(.25, 1, null, .8, 1.3), sash(.75, 1, null, .8, 1.3)] }],
  // White lap ranch under a white metal roof with an attached garage wing (1409, 1410, 1411).
  [723161206, { street: 'Williams Street', camera: [-1.73, 2962.62], views: [1409, 1410, 1411],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#d3d5d5', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#f3f2ee', garage: { type: 'attached', doors: 1, colour: '#f1f0ec' }, porch: 'none', form: 'ranch', shutters: null, chimney: 'none' },
    fit: base(.2), add: [sash(.13, 1.3, null, .7, 1.3), sash(.4, 1.3, null, .7, 1.3), overhead(.8, 2.6), ...[.3, .55, .8].map(u => sash(u, .9, null, 1, .9, 'right')), man(.12, 'right'), ...[.2, .5, .8].map(u => sash(u, .9, null, 1, 1, 'left'))] }],
];

const light = [
  // White lap house, grey shingles, brick chimneys (1949, 1946, 1911).
  [745927202, { street: 'Herriford Street', camera: [715.42, 2558.16], views: [1949, 1946, 1911],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#85837e', trim: '#f2f1ed', garage: { type: 'none' }, chimney: 'brick', shutters: null, dormers: { count: 0 } } }],
  // Small house in tan vertical panels with white trim, grey shingles, open steps to the door (1927, 1928, 1930).
  [984558772, { street: 'Henry Street', camera: [623.31, 2564.19], views: [1927, 1928, 1930],
    style: { wall: 'siding', wallColour: '#c3b091', roofColour: '#87857f', trim: '#f0efea', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none' }, outline: [[651.67, 2574.18], [651.72, 2583.38], [645.12, 2583.42], [645.07, 2574.22]], parts: sections(3.1362, 231.92, [648.4, 2578.8, 9.2, 6.6, 2.75, 4.15]) }],
  // Sage-grey lap ranch, light grey roof, white trim, a dark screened recess and a bay window at the right (516, 1944).
  [131754957, { street: 'Herriford Street', camera: [717.46, 2659.15], views: [516, 1944], parts: [{ c: [687.12, 2643.41], w: 20.16, d: 8.49, angle: 0.04, eave: 2.5, ridge: 3.6, type: 'gable', ridgeDir: 0.04, datum: 231.4 }, { c: [692.8, 2644.96], w: 4.9, d: 3.6, angle: 0.04, eave: 2.4, ridge: 3.1, type: 'gable', ridgeDir: 1.61, datum: 231.4 }], extra: { height: 2.5, ridge: 3.6 },
    style: { wall: 'siding', wallColour: '#a9aca0', roofColour: '#a7a5a0', trim: '#f2f1ed', garage: { type: 'none' }, porch: 'recessed', bay: 'right', shutters: null, chimney: 'none' } }],
  // Collapsing grey board house, rusty light metal roof (1965).
  [338627988, { street: 'Curtis Street', camera: [441.16, 2759.33], views: [1965],
    style: { wall: 'wood', wallColour: '#8d8a83', roofColour: '#a8988a', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#8d8a83', garage: { type: 'none' }, porch: 'none', shutters: null, chimney: 'none' } }],
  // White lap house, tan-brown shingles, street gable with the door at the left and a window at the right (693, 694).
  [6066600, { street: 'Conn Street', camera: [541.47, 2629.23], views: [693, 694],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#8c7b69', trim: '#f2f1ed', garage: { type: 'none' }, porch: 'stoop', doorPos: 'left', frontWindows: 1, shutters: null, chimney: 'none' } }],
  // White block garage, rust-brown shingles, grey block chimney (1672, 1674).
  [548871537, { street: 'Cowgill Street', camera: [-105.61, 2771.19], views: [1672, 1674],
    style: { wall: 'block', wallColour: '#e6e4de', roofColour: '#8a5f49', trim: '#eceae4', chimney: 'none' } }],
  // White lap garage behind the trees (1670, 1673).
  [764191716, { street: 'Cowgill Street', camera: [-105.61, 2771.19], views: [1670, 1673], parts: [{ c: [-75.7, 2761.85], w: 12.5, d: 4.3, angle: 1.552, eave: 3, ridge: 3.7, type: 'gable', ridgeDir: 1.552, datum: 233.7 }], extra: { height: 3, ridge: 3.7 },
    style: { wall: 'siding', wallColour: '#eeeeea', trim: '#f2f1ed', chimney: 'none' } }],
  // White lap house, tan-brown shingles, gable roof, no garage (1896, 1868, 1870).
  [12480509, { street: 'Brunswick Street', camera: [806.61, 2787.42], views: [1896, 1868, 1870], parts: [{ c: [793.35, 2814.58], w: 10.6, d: 8.49, angle: 1.592, eave: 2.9, ridge: 4.9, type: 'gable', ridgeDir: 1.592, datum: 233.89 }], extra: { height: 2.9, ridge: 4.9 },
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#8f7d68', roof: 'gable', trim: '#f2f1ed', garage: { type: 'none' }, shutters: null, chimney: 'none' } }],
  // White garage, grey-brown shingles, white overhead door in the street gable (1681, 1682, 1631).
  [687251186, { street: 'Jameson Street', camera: [-147.98, 2857.66], views: [1681, 1682, 1631],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#857a6f', trim: '#f2f1ed', garage: { type: 'attached', doors: 1, colour: '#f1f0ec' }, chimney: 'none' } }],
  // White lap house in the trees, a porch and a striped awning at the front (1608, 1602).
  [672181935, { street: 'East Street', camera: [-205.09, 2959.39], views: [1608, 1602],
    style: { wall: 'siding', wallColour: '#ecebe6', trim: '#f2f1ed', garage: { type: 'none' }, porch: 'stoop', shutters: null } }],
  // Dark red-brown brick house with dark trim, tall under the trees (322).
  [993148180, { street: 'South Street', camera: [-81.39, 2956.51], views: [322],
    style: { wall: 'brick', wallColour: '#6f463b', trim: '#4a3f39', garage: { type: 'none' }, shutters: null } }],
  // White lap house, light metal roof, wood steps to the door (2054, 1407, 2057).
  [438779736, { street: 'East Street', camera: [30.78, 2956.34], views: [2054, 1407, 2057],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#b9bcbc', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#f2f1ed', garage: { type: 'none' }, porch: 'stoop', porchPosts: '#8f7458', shutters: null, chimney: 'none' } }],
  // White steel garage with red trim under a white steel roof (1416, 1408, 274).
  [749788184, { street: 'Williams Street', camera: [-3.88, 3028.43], views: [1416, 1408, 274],
    style: { wall: 'metal', wallColour: '#e9eae8', roofColour: '#dcdedd', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#a04a3a', chimney: 'none' } }],
  // Pale blue-white lap ranch under a flat roof with a red-brown fascia, carport at the side (1599, 1595).
  [160299913, { street: 'Samuel Street', camera: [-203.96, 3032.53], views: [1599, 1595],
    style: { wall: 'siding', wallColour: '#dfe5e8', roof: 'flat', trim: '#7a5a48', garage: { type: 'carport', colour: '#7a5a48' }, porch: 'none', shutters: null, chimney: 'none' } }],
  // Beige lap ranch, brown-red shingles, white trim, dark brown shutters, a cross gable at the right (1576).
  [304511556, { street: 'Samuel Street', camera: [-200.66, 3169.42], views: [1576],
    style: { wall: 'siding', wallColour: '#cfc3a9', roofColour: '#7d5b4c', trim: '#f1f0ea', garage: { type: 'none' }, porch: 'none', shutters: '#46352c', chimney: 'none' } }],
  // Not a house: a dark green steel shed with an open bay (1585).
  [932522546, { street: 'Frederick Street', camera: [-136.4, 3158.2], views: [1585], from: 'house', kind: 'shed',
    style: { wall: 'metal', wallColour: '#2f5a45', roofColour: '#7f8a82', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#2f5a45', garage: { type: 'none' }, porch: 'none', chimney: 'none' } }],
  // White lap house, light metal roof, brick chimney, wood-railed porch toward the right end (1718, 1722).
  [115009470, { street: 'Frederick Street', camera: [2.33, 3156.63], views: [1718, 1722],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#c3c4c2', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#f2f1ed', garage: { type: 'none' }, porch: 'stoop', porchPosts: '#7b5f49', chimney: 'brick', chimneySide: 'right', shutters: null, dormers: { count: 0 } } }],
  // Charcoal vertical steel siding, white trim, silver-white steel roof (1572).
  [574633199, { street: 'Samuel Street', camera: [-201.74, 3201.45], views: [1572],
    style: { wall: 'metal', wallColour: '#4c5054', roofColour: '#d0d3d3', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#f1f1ee', garage: { type: 'none' }, porch: 'none', shutters: null, chimney: 'none' } }],
  // Tan lap house with a cream gable, white steel roof, gabled porch over a brown wood deck (845, 848, 1734).
  [695491910, { street: 'Smith Street', camera: [-46.52, 3260.88], views: [845, 848, 1734],
    style: { wall: 'siding', wallColour: '#c5b593', wall2: { material: 'siding', colour: '#e6ddc4', where: 'gables' }, roofColour: '#d9dad7', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#f1f0ea', garage: { type: 'none' }, porch: 'portico', porchPosts: '#6d4b38', shutters: null, chimney: 'none' } }],
  // Pale grey-green lap house, dark shutters, light grey-tan steel roof, four windows on the long wall (1733).
  [897466195, { street: 'Smith Street', camera: [-3.24, 3261.61], views: [1733],
    style: { wall: 'siding', wallColour: '#dfe3dc', roof: 'gable', roofColour: '#b7b3a8', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#f2f2ee', garage: { type: 'none' }, shutters: '#33373a', frontWindows: 4, chimney: 'none' } }],
  // Not a garage: the cream end of a mobile home with a porch addition (1556).
  [823001186, { street: 'Samuel Street', camera: [-202.21, 3308.45], views: [1556], from: 'garage', kind: 'house',
    style: { wall: 'metal', wallColour: '#e3ddcd', roof: 'gable', form: 'mobile', trim: '#eeeae0', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none', roofColour: '#cfcac0' },
    parts: sections(3.1314, 228.4, [-171.22, 3323.01, 4.5, 8.3, 2.7, 3.1, 'gable', 'd'], [-170.5, 3319.85, 2.4, 5.8, 2.25, 2.5, 'gable', 'd']),  }],
  // White vertical ribbed siding, light grey shingles, behind the trees (1460, 1464).
  [594689172, { street: 'Cowgill Street', camera: [-99.92, 3334.58], views: [1460, 1464],
    style: { wall: 'metal', wallColour: '#e8e8e4', roofColour: '#a7a59f', roofMaterial: 'shingle', trim: '#f0efeb', garage: { type: 'none' }, porch: 'none', door: '#e8e8e4', shutters: null, chimney: 'none' } }],
  // Tan brick-pattern siding, light grey-tan steel roof, a carport and porch at the front (1751, 1746).
  [324735702, { street: 'Green Street', camera: [-0.49, 3392.56], views: [1751, 1746],
    style: { wall: 'siding', wallColour: '#a98f74', roofColour: '#b9b4a9', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#ece7dc', garage: { type: 'carport', colour: '#cfc9bd' }, porch: 'stoop', shutters: null, chimney: 'none', dormers: { count: 0 } } }],
  // White lap house with maroon doors and panels, a full porch on white posts, steep dark grey roof (1542).
  [1057860507, { street: 'Keith Avenue', camera: [-201.88, 3484.1], views: [1542, 1476],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#55575a', trim: '#f2f1ed', door: '#6b2329', garage: { type: 'none' }, porch: 'full', porchPosts: '#f2f1ed', shutters: null, chimney: 'none', dormers: { count: 0 } } }],
  // Not a house: a blue steel building, light blue trim, white steel roof (1261).
  [854345870, { street: 'Walnut Street', camera: [-43.2, 2394.94], views: [1261], from: 'house', kind: 'industrial',
    style: { wall: 'metal', wallColour: '#7389ab', roofColour: '#dfe1e0', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#a9bdd6', door: '#e9e9e5', garage: { type: 'none' }, chimney: 'none' } }],
  // Not a house: a dark blue-grey steel shop with a wide door in the same colour and a white man door, white steel roof (1216, 750, 751).
  [995114208, { street: 'Page Street', camera: [-263.02, 2463.43], views: [1216, 750, 751], from: 'house', kind: 'industrial',
    style: { wall: 'metal', wallColour: '#5c6f85', roofColour: '#dcdedd', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#5c6f85', door: '#ecebe7', garage: { type: 'attached', doors: 1, wide: true, colour: '#5c6f85' }, chimney: 'none' } }],
  // Mobile home in pale green-beige siding with a dark brown band and porch (1955).
  [1023442882, { street: 'Conn Street', camera: [542.58, 2588.71], views: [1955],
    style: { wall: 'metal', wallColour: '#cdcdb9', form: 'mobile', trim: '#5a4538', garage: { type: 'none' }, porch: 'stoop', porchPosts: '#5a4538', shutters: null, chimney: 'none' } }],
  // Dark green gabled shed (1992, 1993).
  [572929697, { street: 'Liberia Street', camera: [468.17, 2591.01], views: [1992, 1993],
    style: { wall: 'siding', wallColour: '#3f5647', trim: '#4a6151', garage: { type: 'none' }, chimney: 'none' } }],
  // Taupe lap house, white trim, grey-brown shingles (1956).
  [1040018100, { street: 'Conn Street', camera: [542.58, 2588.71], views: [1956],
    style: { wall: 'siding', wallColour: '#a3988a', roofColour: '#7d746b', trim: '#f0efea', shutters: null, chimney: 'none' } }],
  // White lap house with blue-grey gables, grey-brown shingles, wood steps to the door (1937, 1943, 1944).
  [969550354, { street: 'Henry Street', camera: [624.15, 2654.63], views: [1937, 1943, 1944],
    style: { wall: 'siding', wallColour: '#eeeeea', wall2: { material: 'siding', colour: '#7488a0', where: 'gables' }, roofColour: '#7f766c', trim: '#f2f1ed', garage: { type: 'none' }, porch: 'stoop', porchPosts: '#8f7458', shutters: null, chimney: 'none', dormers: { count: 0 } } }],
  // Taupe lap house with white trim (1655).
  [682038288, { street: 'Waples Street', camera: [-158.59, 2666.74], views: [1655],
    style: { wall: 'siding', wallColour: '#b0a89c', trim: '#f1f0ec', shutters: null } }],
  // Not a house: a white steel building with a white steel roof (2028).
  [949899536, { street: 'Curtis Street', camera: [156.91, 2760.41], views: [2028], from: 'house', kind: 'industrial',
    style: { wall: 'metal', wallColour: '#e6e7e5', roofColour: '#dfe0de', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#d5d7d6', chimney: 'none' } }],
  // Not a house: an open dark green steel carport with white trim (1392).
  [826912985, { street: 'Williams Street', camera: [-4.36, 2791.37], views: [1392], from: 'house', kind: 'industrial', extra: greenCarport(),
    style: { wall: 'metal', wallColour: '#2f4d3e', roofColour: '#2f4d3e', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#e9e9e5', porchPosts: '#e9e9e5' } }],
  // Open lean-to in dark boards, dark roof (1394).
  [916501925, { street: 'Williams Street', camera: [-4.96, 2822.01], views: [1394],
    style: { wall: 'wood', wallColour: '#5b4a3d', roofColour: '#4a4643', trim: '#5b4a3d', garage: { type: 'none' }, chimney: 'none' } }],
  // White vertical siding, grey shingles, a dark door in the gable end (1394, 1391).
  [118126214, { street: 'Williams Street', camera: [-4.96, 2822.01], views: [1394, 1391],
    style: { wall: 'siding', wallColour: '#e9e8e3', roofColour: '#84827d', trim: '#efeeea', door: '#4a4038', garage: { type: 'none' }, chimney: 'none' } }],
  // White lap house behind the trees (2034, 2035, 2036).
  [1011254799, { street: 'Curtis Street', camera: [103.22, 2761.06], views: [2034, 2035, 2036],
    style: { wall: 'siding', wallColour: '#eeeeea', trim: '#f2f1ed', shutters: null } }],
  // Charcoal lap house, white trim, red-brown shingles (2040, 2035).
  [800227586, { street: 'Jameson Street', camera: [98.44, 2858.06], views: [2040, 2035],
    style: { wall: 'siding', wallColour: '#4f565a', roofColour: '#8a6a5a', trim: '#f1f0ec', shutters: null, dormers: { count: 0 } } }],
  // Cream board siding, grey-brown shingles, a steel carport beside it (1679).
  [286155658, { street: 'Cowgill Street', camera: [-104.26, 2822.17], views: [1679],
    style: { wall: 'siding', wallColour: '#dcd3bb', roofColour: '#857a6e', trim: '#ece8dc', garage: { type: 'carport', colour: '#d9d9d5' }, shutters: null, chimney: 'none' } }],
  // White lap garage, near-black shingles, overhead door in the street gable and a side window (1397, 1398, 1406).
  [27897367, { street: 'Jameson Street', camera: [-5.83, 2852.01], views: [1397, 1398, 1406],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#3f4043', trim: '#f2f1ed', garage: { type: 'attached', doors: 1, colour: '#f1f0ec' }, chimney: 'none' } }],
  // Weathered corrugated steel garage and roof (1406, 1402).
  [542651289, { street: 'Williams Street', camera: [-2.9, 2924.22], views: [1406, 1402],
    style: { wall: 'metal', wallColour: '#b9bcc0', roofColour: '#b1b2b1', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#b9bcc0', chimney: 'none' } }],
  // Pale blue-white lap ranch, light grey steel roof (1598, 1608).
  [926565247, { street: 'Olive Street', camera: [-200.37, 3055.39], views: [1598, 1608],
    style: { wall: 'siding', wallColour: '#e2e8ea', roofColour: '#bfc3c4', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#f2f2ef', shutters: null, chimney: 'none' } }],
  // Not a house: a light grey steel garage with red trim, white steel roof and a small covered porch at the right (274, 277, 1413).
  [340802462, { street: 'Williams Street', camera: [-3.4, 3048.76], views: [274, 277, 1413], from: 'house', kind: 'garage',
    style: { wall: 'metal', wallColour: '#dfe0de', roofColour: '#dddfde', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#9c4436', chimney: 'none' } }],
  // White lap ranch, light grey shingles (1712, 724, 1424).
  [171502545, { street: 'Frederick Street', camera: [-39.99, 3156.74], views: [1712, 724, 1424],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#a5a5a2', trim: '#f2f1ed', shutters: null, chimney: 'none' } }],
  // White garage, tan steel roof, white overhead door at the front (1718, 1722).
  [1029065454, { street: 'Frederick Street', camera: [2.33, 3156.63], views: [1718, 1722],
    style: { wall: 'siding', wallColour: '#eeeeea', roofColour: '#b7a98f', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#f2f1ed', garage: { type: 'attached', doors: 1, colour: '#f1f0ec' }, chimney: 'none' } }],
  // Not a garage: a white ribbed steel mobile home (1558, 377).
  [95740926, { street: 'Samuel Street', camera: [-202.17, 3267.81], views: [1558, 377], from: 'garage', kind: 'house',
    style: { wall: 'metal', wallColour: '#e9e9e5', roof: 'flat', form: 'mobile', trim: '#efeeea', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none' } }],
  // Taupe garage, blue-grey roof, white overhead door (1450).
  [714025857, { street: 'Cowgill Street', camera: [-100.74, 3201.97], views: [1450],
    style: { wall: 'siding', wallColour: '#a59c91', roofColour: '#7e8890', trim: '#efeeea', garage: { type: 'attached', doors: 1, colour: '#f1f0ec' }, chimney: 'none' } }],
  // Not a garage: a taupe-grey mobile home on piers, dark shingles, dark shutters, white door and trim (1478).
  [387943251, { street: 'Green Street', camera: [-258.82, 3397.04], views: [1478], from: 'garage', kind: 'house', roofType: 'gable', extra: { height: 2.9, ridge: 3.7, roof: 'gable' },
    style: { wall: 'siding', wallColour: '#a39b93', roof: 'gable', roofColour: '#4d4f55', roofMaterial: 'shingle', form: 'mobile', trim: '#f1f0ec', door: '#f1f0ec', garage: { type: 'none' }, porch: 'stoop', shutters: '#35363a', chimney: 'none' } }],
  // Mobile home in pale grey-green steel, dark grey roof, an orange awning (1556).
  [62996605, { street: 'Samuel Street', camera: [-202.21, 3308.45], views: [1556, 1458],
    style: { wall: 'metal', wallColour: '#c3ccc4', roofColour: '#5a5c5d', form: 'mobile', trim: '#e6e7e2', garage: { type: 'none' }, porch: 'stoop', shutters: null, chimney: 'none' } }],
  // White steel mobile home, dark shutters, dark grey roof (1458).
  [908203159, { street: 'Cowgill Street', camera: [-100, 3303.72], views: [1458],
    style: { wall: 'metal', wallColour: '#eeeeea', roofColour: '#55575a', roofMaterial: 'shingle', form: 'mobile', trim: '#f2f1ed', garage: { type: 'none' }, porch: 'stoop', shutters: '#2f3136', chimney: 'none' } }],
  // Light grey board-siding house under a bronze steel roof with a brick chimney: charcoal eaves and dark shutters (1981, 1982, 1983).
  [783364287, { street: 'Liberia Street', camera: [467.51, 2669.05], views: [1981, 1982, 1983],
    style: { wall: 'wood', wallColour: '#b7bbbd', roofColour: '#8d8279', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#3f3f41', garage: { type: 'none' }, porch: 'stoop', shutters: '#46474a', chimney: 'brick', dormers: { count: 0 } } }],
  // White garage with two white overhead doors under a tan-brown hip roof (1735, 1737, 1729).
  [316763717, { street: 'Smith Street', camera: [-3.24, 3261.61], views: [1735, 1737, 1729],
    style: { wall: 'siding', wallColour: '#ecebe6', roofColour: '#93816d', trim: '#f1f0ec', garage: { type: 'attached', doors: 2, colour: '#f1f0ec' }, chimney: 'none' } }],
  // Cream mobile home behind the grey one, white skirting, a dark wood deck on its west side (1657, 1659, 1662).
  [795333314, { street: 'Cowgill Street', camera: [-101.45, 2671.89], views: [1657, 1659, 1662],
    style: { wall: 'metal', wallColour: '#ddd8c8', form: 'mobile', trim: '#eceae3', garage: { type: 'none' }, porch: 'stoop', porchPosts: '#6f675f', shutters: null, chimney: 'none' } }],
  // Not a house: beige steel mini-storage with a brown edge to its flat roof (1857, 1852).
  [781263322, { street: 'Liv 238', camera: [875.38, 2964.03], views: [1857, 1852], from: 'house', kind: 'industrial',
    style: { wall: 'metal', wallColour: '#cdc2a6', roofColour: '#6a4a3c', roofMaterial: 'metal', metalPanelWidth: 0.42, trim: '#6a4a3c', garage: { type: 'none' }, chimney: 'none' } }],
];

const gone = [
  [34372654, { views: [2010, 2015], seen: 'gravel yard with parked trailers, nothing standing on the outline 18 m from the camera, May 2026', at: [309.83, 2670.51] }],
  [200248753, { views: [2079, 2023], seen: 'the car park of the tyre shop covers the outline, June 2026', at: [229.79, 2792.32] }],
  [484000094, { views: [2023, 2079], seen: 'car park and grass strip of the tyre shop on the outline, June 2026', at: [230.84, 2776.57] }],
  [150553221, { views: [442, 443], seen: 'open lawn in front of the new house on the shed outline, June 2026', at: [613.64, 2666.63] }],
  [141939674, { views: [1807], seen: 'cleared lot with brush piles and a bare slab 10 m from the camera, June 2026', at: [827.63, 3679.06] }],
  [823003137, { views: [1253, 1250], seen: 'mowers and tractors for sale on open grass, June 2026', at: [87.93, 2427.75] }],
  [107060255, { views: [204], seen: 'open lawn beside a tree, May 2026', at: [675.17, 2945.68] }],
  [151938773, { views: [1527], seen: 'grass and bare dirt, May 2026', at: [-374.32, 3771.7] }],
  [92166170, { views: [293, 290], seen: 'open grass up to the field fence, June 2026', at: [599.62, 3740.1] }],
  [1014987965, { views: [622, 2011], seen: 'the dark steel shop and its gravel car park take up the outline, May 2026', at: [311.45, 2596.73] }],
  [690498797, { views: [278, 281], seen: 'gravel yard with a mower and trucks where the outline is, June 2026', at: [837.64, 2877.1] }],
];

// LiDAR returns the photos show as walls, roofs, poles or open car park, by the
// building whose photos show them: [x, z, height, radius, kind].
const TREE_RETURNS = new Map([
  // Big O Tires: crowns from before the shop was built (2021, 2023, 2079).
  [933777003, [[272.5, 2767.5, 11.1303, 5, 0], [280.5, 2769.5, 11.1242, 5, 0], [278.5, 2765.5, 12.0491, 4, 0],
    [253.5, 2789.5, 11.6643, 5, 0], [243.5, 2794.5, 12.4101, 3, 0], [243.5, 2798.5, 11.9582, 3, 0]]],
  // Filling station: the mansard's edge along the bays (2027).
  [378810876, [[169.5, 2728.5, 4.3052, 3, 0], [169.5, 2737.5, 4.4141, 3, 0], [169.5, 2733.5, 4.3688, 3, 0]]],
  // China Garden: a utility pole by the street and the north parapet (1797, 1796).
  [57214533, [[235.5, 3679.5, 11.8164, 2, 0], [267.5, 3685.5, 4.9087, 4, 0], [249.5, 3685.5, 3.4207, 1.5, 0]]],
  // White quonset: two returns off its north flank (1816).
  [809969236, [[889.5, 3469.5, 4.9022, 1.5, 1], [876.5, 3469.5, 4.9103, 1.5, 1]]],
  // Motel court: vents, chimneys and porch ends along its roof, a pole, and trees cleared from its lot (1805, 1807).
  [989912126, [[791.5, 3741.5, 11.5535, 2, 0], [802.5, 3724.5, 7.3451, 4, 0], [773.5, 3720.5, 5.2667, 2, 0], [785.5, 3717.5, 5.0498, 1.5, 0], [792.5, 3717.5, 5.3508, 2, 0], [796.5, 3717.5, 5.2352, 2, 0], [783.5, 3709.5, 5.2744, 1.5, 1], [809.5, 3716.5, 5.0929, 2, 0], [807.5, 3716.5, 5.1327, 2, 0], [820.5, 3716.5, 4.7611, 1.5, 0], [831.5, 3709.5, 4.86, 1.5, 1], [839.5, 3719.5, 5.2009, 2.5, 0], [824.5, 3716.5, 4.9559, 1.5, 0], [819.5, 3695.5, 12.238, 5, 0], [816.5, 3677.5, 10.1709, 6.241, 0], [836.5, 3680.5, 14.1359, 2.5, 1], [841.5, 3701.5, 11.5013, 2, 0], [787.5, 3687.5, 13.9064, 5, 0]]],
  // Green steel shop: the cell mast beside it and a utility pole (862, 907).
  [225767466, [[887.5, 2705.5, 40, 2.5, 0], [836.5, 2665.5, 8.4852, 2, 0]]],
  // Brick hall: a utility pole (1938).
  [739875337, [[675.5, 2692.5, 10.1462, 2, 0]]],
  // Board shed and the garage before it: open lawn in front of both (2043, 2044).
  [653864630, [[37.5, 2830.5, 3.2238, 2, 0], [35.5, 2839.5, 3.3925, 3.527, 0]]],
  // New house: crowns from before it was built (442).
  [156694076, [[603.5, 2680.5, 14.4238, 6.5, 0], [599.5, 2674.5, 14.0358, 5, 0], [602.5, 2684.5, 13.7738, 1.5, 0]]],
  // Open lawn in front of the trailer house by the garage (1450).
  [714025857, [[-115.5, 3216.5, 3.9252, 3, 0]]],
]);

// Offices mapped as houses whose photo stands 39-45 m off: a fit reaches that far
// only for their real kind.
const REAL_KIND = new Map([[700700936, 'commercial'], [68583614, 'commercial']]);

// Roof parts here are measured on the compass, so none is turned to suit the outline.
const measured = ([id, row]) => [id, row.parts ? { ...row, parts: row.parts.map(p => ({ ...p, heading: 'compass' })) } : row];
const pass = photoPass({ name: 'South homes (round four)', homes: homes.map(measured), light, gone });

export const dec21bSouthPass = {
  ...pass,
  fit(b) {
    const kind = REAL_KIND.get(b?.id);
    if (!kind || b.kind === kind) return pass.fit(b);
    const real = { ...b, kind }, fitted = pass.fit(real);
    return fitted === real ? b : fitted;
  },
  finish(course) {
    pass.finish(course);
    if (!Array.isArray(course?.buildings)) return;
    const fitted = new Set(course.buildings.filter(b => TREE_RETURNS.has(b?.id) && (b.fit?.streetReference || b.style?.photoReference)).map(b => b.id));
    const have = course.photoTreeExclusions ?? [], seen = new Set(have.map(String));
    const add = [...TREE_RETURNS].filter(([id]) => fitted.has(id)).flatMap(([, rows]) => rows).filter(r => !seen.has(String(r)));
    if (add.length) course.photoTreeExclusions = [...have, ...add];
  },
};
