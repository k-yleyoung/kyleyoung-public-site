// Public buildings that were still drawn from their map outlines alone, matched to June and May 2026 photos: the
// single-storey link between the two halves of the medical centre (3841), the technical school (5371, 5372, 5095, 5132),
// the airfield office and shed on Liv 247 (0939, 0942, 5079), the Free Methodist church (4754) and
// the youth hall and metal shed behind Cornerstone Church (3417). Site kit.
import { frame, group, glass } from './corridor-photo-fronts.js';
import { sides, ring, wing } from './church-care-fronts.js';

const sash = (g, f, u, y, w, h, trim = '#e8e8e4') => g.quad(f, u, y, w, h, .045, trim).quad(f, u + .07, y + .07, w - .14, h - .14, .06, [0, 0, .13], 'GLASS').quad(f, u, y + h / 2 - .025, w, .05, .07, trim);

export function hospitalLink() {
  const both = group(), near = group({ near: true }), plan = [[352.7, -834.2], [354.9, -849.3], [351.2, -851.2], [349, -833.6]], panel = '#d2c6ac', stone = '#b5a88f';
  both.prism(plan, -1.6, 4.7, panel, 'STUCCO', { topColour: '#968f84', topMat: 'MEMBRANE' });
  for (const f of [frame(plan[2], plan[3]), frame(plan[0], plan[1])]) {
    near.quad(f, 0, -1.6, f.L, 2.5, .03, stone, 'BLOCK').box(f, -.05, 4.48, f.L + .1, .27, .18, .2, '#827b6e', 'METAL', { bottom: true });
    for (let u = 1.1; u < f.L - 1.4; u += 2.9) near.quad(f, u, .55, 1.05, 2.15, .05, '#5f6763').quad(f, u + .07, .62, .91, 2.01, .06, glass(.3), 'GLASS').quad(f, u + 1.75, -1.6, .5, 6.1, .045, stone, 'BLOCK');
  }
  return { floorAt: [350, -842], step: .04, groups: [both, near].map(g => g.data()) };
}

/** Long flat-roofed brown-brick shop building; its only openings toward Fair and Springhill are three pairs of dark slots in the southern half (5371,
 * 5372, 5095); the northern half has a vent hood and a boarded service pen (6103). The south-west wing is grey ribbed steel with open bays (6118). */
export function technicalSchool(b) {
  const both = group(), near = group({ near: true }), brick = '#7b5f50', steel = '#aaa69b', p = b.poly, cap = '#a9b3b8';
  both.prism(p, -2.6, 4.4, brick, 'BRICK', { topColour: '#d5d5cf', topMat: 'MEMBRANE' });
  const wall = (i, j) => frame(p[i], p[j]);
  p.forEach((_, i) => { const f = wall((i + 1) % p.length, i); near.box(f, -.05, 4.22, f.L + .1, .24, .1, .14, cap, 'METAL', { bottom: true }); });
  const slot = (f, u, w) => { near.box(f, u - .07, -.05, w + .14, 2.8, .05, .05, '#4a4541', 'METAL', { top: false }).quad(f, u, .02, w, 2.66, .06, glass(.12), 'GLASS'); };
  const east = wall(2, 1), north = wall(1, 0), south = wall(4, 3), west = wall(0, 9);
  for (const u of [7.5, 29.9, 52.1]) { slot(east, u, 1.25); slot(east, u + 1.6, 1.25); }
  // The coping steps at a pale panel over the boarded pen; further north a conduit box and a white vent hood.
  near.quad(east, 63.3, 2.9, 1.9, 1.3, .04, '#d3d6d6', 'METAL').box(east, 62.6, -.3, 4.3, 2.3, 3, 3, '#8f8576', 'WOOD', { top: false }).quad(east, 62.75, .5, 1.7, 1.2, 3.03, '#dcdcd6');
  near.box(east, 71.5, 3.2, .75, .5, .2, .2, '#3c3a38').box(east, 71.85, 1.1, .06, 2.1, .05, .05, '#8d9091', 'PLAIN', { top: false }).box(east, 71.75, .85, .26, .35, .1, .1, '#8d9091').box(east, 81.9, 2.75, 1.9, .95, .7, .7, '#d9dbd8', 'METAL', { bottom: true });
  // Yard side: a roll-up shop door and a man door (5132); service court to the south.
  near.quad(north, 32, -.1, 4.6, 3.5, .05, '#4d5153', 'ROLL_UP').quad(north, 39.4, 0, 1.05, 2.15, .05, '#dfe2df', 'DOOR').box(north, 12, 4.4, 2.4, 1.05, -2, 2, '#b9bcb8', 'METAL', { back: true }).quad(south, 3, -.1, 3.6, 3.2, .05, '#c9ccc8', 'ROLL_UP');
  // Street entry at the mapped door: glazed doors under a flat canopy, the school's name beside them.
  const u = Math.hypot(b.door[0] - p[0][0], b.door[1] - p[0][1]);
  near.box(west, u - 2.2, 2.75, 4.4, .3, 1.9, 1.95, cap, 'METAL', { bottom: true }); for (const s of [-2, 1.85]) near.box(west, u + s, -.3, .15, 3.05, 1.8, .15, '#8d9396', 'METAL', { back: true });
  near.quad(west, u - 1.35, 0, 2.7, 2.6, .05, '#d9dcda').quad(west, u - 1.25, .06, 1.2, 2.45, .065, glass(.25), 'GLASS').quad(west, u + .05, .06, 1.2, 2.45, .065, glass(.25), 'GLASS');
  near.label(west, u + 3.2, 3.05, 10.4, .55, .05, 'GRAND RIVER TECHNICAL SCHOOL', '#ece9e1');
  for (let v = 5; v < 36; v += 11.5) { slot(west, v, 1.25); slot(west, v + 1.9, 1.25); }
  // The steel wing, a little higher than the brick, with three open bays on its yard side.
  const end = wall(9, 8), court = wall(7, 6), lobby = wall(5, 4);
  both.quad(west, 38, -2.6, west.L - 38, 7.7, .03, steel, 'METAL').quad(end, 0, -2.6, end.L, 7.7, .03, steel, 'METAL').box(west, 38, 5.02, west.L - 38, .16, .12, .2, '#d9dad6', 'METAL').box(end, 0, 5.02, end.L, .16, .12, .2, '#d9dad6', 'METAL');
  for (const [a, w] of [[48.2, 4], [64.8, 4.3], [80, 3.4]]) near.box(west, a - .15, -2.5, w + .3, 5.95, .06, .06, '#6f6c65', 'METAL', { top: false }).quad(west, a, -2.5, w, 5.8, .07, '#26282a');
  // The court on the south side: glass doors under a white canopy, one window, and the lobby's deep white canopy over a pale wall.
  near.box(court, 5.4, 2.6, 4.3, 1.3, 1.2, 1.2, '#dfe0dc', 'METAL', { bottom: true }).quad(court, 6.2, -.3, 2, 2.75, .05, '#d5d8d6').quad(court, 6.3, -.2, .85, 2.55, .06, glass(.28), 'GLASS').quad(court, 7.25, -.2, .85, 2.55, .06, glass(.34), 'GLASS').box(court, 15.3, .75, 1.3, 1.9, .05, .05, '#5d4a40', 'PLAIN', { top: false }).quad(court, 15.38, .83, 1.14, 1.74, .06, glass(.3), 'GLASS');
  near.box(lobby, -2.4, 2.95, 11, .9, 1.5, 1.5, '#e4e5e1', 'METAL', { bottom: true }).quad(lobby, .4, -.4, 8, 3.35, .05, '#c9c5bb', 'METAL');
  return { floorAt: [b.door[0], b.door[1]], step: .1, groups: [both, near].map(g => g.data()) };
}

export function airfieldOffice() {
  const both = group(), near = group({ near: true }), far = group({ far: true }), cream = '#ddd9c6', roof = '#d3d4cf', trim = '#eceae2';
  // Tall steel shed with sliding doors in its south gable, the low office along its west side.
  const S = wing(both, near, far, [3038.7, 3503.6, 3060, 3526.3], 'z', -.8, 4.4, 6.5, { wall: cream, mat: 'METAL', roof, roofMat: 'METALROOF', trim, out: .3 }).south;
  near.box(S, 5.2, 0, 11.2, 4.25, .06, .06, '#c9c4b2', 'METAL', { top: false }).quad(S, 5.3, .05, 5.45, 4.1, .08, '#c3b9a4', 'METAL').quad(S, 10.85, .05, 5.45, 4.1, .09, '#bfb49e', 'METAL').box(S, 4.6, 4.3, 12.4, .16, .14, .12, '#8b8d88', 'METAL', { bottom: true }).quad(S, 17.8, 0, 1, 2.1, .05, '#e6e4da', 'DOOR'); far.quad(S, 5.3, 0, 11, 4.2, .04, '#c0b6a1');
  const O = wing(both, near, far, [3031.2, 3509.6, 3042.8, 3528.5], 'z', -.7, 2.75, 4.65, { wall: '#d8d8c2', mat: 'SIDING', roof, roofMat: 'METALROOF', trim, out: .55 });
  for (const u of [1.6, 4.9, 8.2, 15.6]) sash(near, O.west, u, .95, 1.5, 1.15); for (const u of [2, 7.6]) sash(near, O.south, u, .95, 1.5, 1.15);
  near.quad(O.west, 12.3, 0, 1, 2.1, .05, '#f0efe9', 'DOOR').quad(O.west, 12.45, 1.1, .7, .8, .06, glass(.3), 'GLASS');
  // Gabled entry porch on posts.
  wing(near, near, group(), [3028.6, 3519.6, 3031.3, 3525.2], 'x', 0, 2.55, 3.95, { wall: trim, mat: 'SIDING', roof, roofMat: 'METALROOF', trim, out: .3, hidden: () => true });
  const w = frame([3028.6, 3519.6], [3028.6, 3525.2]); near.face([w.p(0, 2.5, 0), w.p(w.L, 2.5, 0), w.p(w.L / 2, 3.92, 0)], '#d8d8c2', 'SIDING', w.n); for (const u of [.05, w.L - .2]) near.box(w, u, -.3, .15, 2.85, 0, .15, trim, 'WOOD', { back: true }); near.slab(ring([3028.4, 3519.4, 3031.2, 3525.4]), .03, '#b9b5ab', 'CONCRETE');
  return { floorAt: [3030.6, 3520], step: .1, groups: [both, near, far].map(g => g.data()) };
}

export function freeMethodist() {
  const both = group(), near = group({ near: true }), far = group({ far: true }), brick = '#935445', roof = '#86624f', white = '#eceae4';
  const o = { wall: brick, mat: 'BRICK', roof, trim: white, out: .45, foot: { top: .85, colour: '#b7b2a7' } };
  const south = sides([-537.9, 1707.3, -526.9, 1720.9]), hall = [-554.5, 1697.8, -510.6, 1708.6];
  const H = wing(both, near, far, hall, 'x', -1.2, 3.4, 5.5, o), W = wing(both, near, far, [-537.9, 1703.2, -526.9, 1720.9], 'z', -1.2, 3.4, 5.5, { ...o, gable: white, gableMat: 'SIDING', hidden: f => f.n[2] < -.5 });
  wing(both, near, far, [-510.7, 1700.3, -505.4, 1703.6], 'x', -1.2, 3.1, 4.1, { ...o, out: .3, hidden: f => f.n[0] < -.5 });
  // Street gable: white porch on two posts at the head of the steps, with a tall white cross panel.
  const porch = [-536.4, 1720.9, -528.4, 1723.6], P = sides(porch).south, base = .8;
  wing(near, near, group(), porch, 'z', 0, 3.15, 4.75, { ...o, foot: null, out: .35, hidden: () => true }); near.face([P.p(0, 3.1, 0), P.p(P.L, 3.1, 0), P.p(P.L / 2, 4.7, 0)], white, 'SIDING', P.n);
  for (const u of [.1, P.L - .3]) near.box(P, u, base - .1, .2, 3.15 - base, 0, .2, white, 'WOOD', { back: true });
  near.prism(ring([-536.4, 1720.8, -528.4, 1723.6]), -1, base, '#b7b2a7', 'CONCRETE'); for (let i = 0; i < 4; i++) near.prism(ring([-534.2, 1723.5, -530.6, 1723.8 + .3 * (3 - i)]), -1, .18 * i, '#c2bdb2', 'CONCRETE');
  const g = south.south, c = g.L / 2; near.quad(g, c - 1, base, 2, 2.2, .05, white).quad(g, c - .9, base + .05, .85, 2.05, .065, '#5c4636', 'DOOR').quad(g, c + .05, base + .05, .85, 2.05, .065, '#5c4636', 'DOOR'); near.box(P, P.L - 1.9, base, .5, 3.1, .02, .12, white, 'WOOD', { back: true }).box(P, P.L - 2.25, 2.7, 1.2, .3, .03, .1, '#c9ccd0', 'WOOD', { back: true });
  // East side: a door with its own steps, sashes above low basement lights.
  const e = W.east, at = z => 1720.9 - z; near.quad(e, at(1719.6), .75, 1.05, 2.15, .05, '#4b4440', 'DOOR').prism(ring([-527, 1718.2, -525.4, 1720]), -1, .72, '#b7b2a7', 'CONCRETE').prism(ring([-525.5, 1718.2, -524.8, 1720]), -1, .35, '#c2bdb2', 'CONCRETE'); sash(near, e, at(1717.9), 1.55, 1.15, 1.35); sash(near, e, at(1713.6), 1.55, 1.15, 1.35); sash(near, e, at(1709.8), 1.55, 1.15, 1.35);
  for (const z of [1715.6, 1711.4]) near.quad(e, at(z), .1, .8, .5, .05, '#5a6468');
  for (const u of [29.4, 33.6, 38.2]) sash(near, H.south, u, 1.55, 1.1, 1.35); for (const u of [3, 8.6]) sash(near, H.south, u, 1.55, 1.1, 1.35); for (let u = 3; u < H.north.L - 2; u += 5.2) sash(near, H.north, u, 1.55, 1.1, 1.35);
  // Name board on the lawn by Jackson Street.
  const s = frame([-544.2, 1730.2], [-541.3, 1729.2]); for (const u of [.1, s.L - .2]) near.box(s, u, -.4, .1, 2, -.05, .1, white, 'WOOD', { back: true });
  near.box(s, 0, .75, s.L, 1.1, .02, .1, white, 'PLAIN', { back: true, bottom: true }).label(s, .2, 1.35, s.L - .4, .34, .035, 'FREE METHODIST', '#2f3a4a').label(s, .6, .92, s.L - 1.2, .32, .035, 'CHURCH', '#2f3a4a');
  return { floorAt: [-525.6, 1714], step: 0, groups: [both, near, far].map(g => g.data()) };
}

/** Cornerstone's youth hall: white siding over a brick base, and a small gabled entry on two brick piers (3417). */
export function youthHall() {
  const both = group(), near = group({ near: true }), far = group({ far: true }), white = '#eeeeea', brick = '#7b5142', roof = '#6c6d6e';
  const o = { wall: white, mat: 'SIDING', roof, trim: white, out: .35, foot: { top: .62, colour: brick, mat: 'BRICK' } };
  const hall = wing(both, near, far, [126.2, -866.2, 156.25, -853.4], 'x', -1.6, 2.75, 4.15, o).north;
  wing(both, near, far, [110.4, -868.6, 126.9, -846.8], 'z', -1.6, 2.75, 4.6, { ...o });
  // Entry 14.9 to 18.4 m from the east corner.
  const porch = [137.8, -868, 141.3, -866.2], P = sides(porch).north;
  wing(near, near, group(), porch, 'z', 0, 2.65, 3.75, { ...o, foot: null, out: .3, hidden: () => true });
  near.face([P.p(-.1, 2.6, 0), P.p(P.L + .1, 2.6, 0), P.p(P.L / 2, 3.68, 0)], white, 'SIDING', P.n).box(P, .85, 2.72, 1.8, .42, .02, .06, '#2c2f33', 'PLAIN');
  for (const u of [0, P.L - .5]) near.box(P, u, -.4, .5, 3.05, 0, .5, brick, 'BRICK', { back: true });
  const c = 16.7; near.quad(hall, c - .95, -.05, 1.9, 2.25, .05, white).quad(hall, c - .84, .02, .8, 2.08, .065, [0, 0, .12], 'GLASS').quad(hall, c + .04, .02, .8, 2.08, .065, [0, 0, .12], 'GLASS');
  near.quad(hall, 3.1, -.3, 1.05, 2.2, .05, white).quad(hall, 3.2, -.2, .85, 2.02, .065, [0, 0, .12], 'GLASS').box(hall, .05, -.3, .1, 2.9, .03, .08, white, 'METAL').box(hall, 6.1, 2.25, .4, .2, .02, .2, '#55585a', 'METAL');
  return { floorAt: [141, -867], step: .02, groups: [both, near, far].map(g => g.data()) };
}

/** Long white metal building behind the youth hall; its pale roof shows over the hall's (3417). */
export function whiteShed() {
  const both = group(), near = group({ near: true }), far = group({ far: true });
  wing(both, near, far, [113, -843.5, 155.4, -821.7], 'x', -2.6, 4.9, 7.4, { wall: '#e9ebe9', mat: 'METAL', roof: '#c4bfb6', roofMat: 'METALROOF', trim: '#e9ebe9', out: .25 });
  return { floorAt: [154, -832], step: 0, groups: [both, near, far].map(g => g.data()) };
}
