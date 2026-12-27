// Round five: buildings along capture route 5, matched to the 2026 street pictures, one by one.
import { group, frame as wall } from './north-washington-fronts.js';
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, stack, shrub, wainscot, frame,
  at, sash, door, drain, porch, bush, bed, fence } from './photo-kit.js';

const homes = [], light = [], gone = [];
const white = '#eeeeea', trim = '#f2f2ee';
const none = { type: 'none', doors: 0 };
// `extra: { workshop: null }` drops the guessed roll-up bays (south-workshops.js) where the picture shows the real walls.
const plain = { condition: 'good', garage: none, shutters: null, chimney: 'none', porch: 'none', dormers: { count: 0, style: 'gable' } };
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
// Paint and siding are clean unless a row says otherwise (`condition`), so no house gets made-up peeling paint.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row, style: { condition: 'good', ...row.style } }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: { ...plain, ...style } }]);
}
// A lot the picture shows empty.
const empty = (id, photo, seen, at) => gone.push([id, { views: [photo], seen, at }]);
const doors = (count, side, colour = trim, extra) => ({ type: 'attached', doors: count, side, faces: 'street', colour, ...extra });
// Several sashes under one casing: wide middle light, or equal lights.
const triple = (u, w, y = .9, h = 1.35, face = 'front') => ({ kind: 'window', u, w, face, y, h, style: 'picture-group' });
const pair = (u, w, y = .9, h = 1.3, face = 'front') => ({ ...sash(u, w, null, y, h, face), layout: 'double-vertical' });
const three = (u, w, y = .9, h = 1.3, face = 'front') => ({ ...sash(u, w, null, y, h, face), layout: 'triple-vertical' });
const glass = (face, u, w, y, h, frame = '#e9e8e2', panes = [1, 1]) => ({ kind: 'window', face, u, w, y, h, style: 'picture', panes, frame });
const shut = (window, colour) => ({ ...window, shutters: colour });
const framed = (window, colour) => ({ ...window, frame: colour });
const on = (face, ...parts) => parts.map(p => ({ ...p, face }));
const boards = (face, u0, u1, y0, y1, colour, material = 'siding', options) =>
  ({ kind: 'cladding', face, u0, u1, y0, y1, colour, material, ...options });
// The front porch under the main roof, a small gable tied into the main eave over the entry, and an open slab with steps.
const under = (u0, u1, depth, columns, options) =>
  ({ kind: 'porch', face: 'front', roof: 'main', u0, u1, depth, columns, surveyedSupports: true, colour: trim, ...options });
const mainPorch = style => ({ ...style, porch: 'full' });
const peak = (u0, u1, roofRise = .9, depth = .35, options) =>
  ({ kind: 'porch', roof: 'gable', roofOnly: true, u0, u1, depth, roofRise, gableSiding: true, ...options });
const stoop = (u0, u1, depth = 1.1, options) => porch(u0, u1, depth, 'none', 0, options);
// Wrought-iron porch: thin posts and open rails in one colour.
const iron = (colour = '#2b2b2e') => ({ postWidth: .1, postTrim: false, postColour: colour, colour, railPattern: 'open', surveyedSupports: true });
// Every opening comes from the row, on whichever wall the street sees.
const shop = { blankFaces: ['front', 'back', 'left', 'right'], wallEaves: 'split' };
// Walls stand under the listed roof sections instead of on the mapped outline.
const inside = fit => ({ ...fit, outlineWalls: false });
// Posts for an open-sided roof section.
const open = (colour = trim, between = 1, postWidth = .13) => ({ open: { postWidth, colour, between, beam: .15 } });
const steel = (wallColour, roofColour, colour = trim, extra) => ({ ...steelRoof(siding(wallColour, roofColour, colour, extra)), wall: 'metal' });
// A building's own frame (photo-kit frame) with its mapped ground level and the road edge in front of it: raise() sets the
// floor above the ground; drive() and gravel() run from the road at u1 straight in to u, v; walk() runs out from the door.
function lot(cx, cz, F, datum, ground, road) {
  const section = frame(cx, cz, F, datum), world = at(cx, cz, F);
  const part = (...args) => ({ ...section(...args), heading: 'compass', continuous: true });
  const strip = (width, material, end, inward) => (u, v, w = width, to = road - end, u1 = u) => {
    const path = [[u, v], [(u + u1) / 2, (v + to) / 2], [u1, to]].map(p => world(...p));
    return { path: inward ? path.reverse() : path, widths: [w, w, w], material };
  };
  return Object.assign(part, { world, raise: (h, colour, material) => ({ ...base(h, colour, material), floor: +(ground + h).toFixed(2) }),
    chimney: (u, v, height, ...rest) => stack(world(u, v), datum, height, ...rest),
    walk: strip(1.1, 'concrete', .3), drive: strip(3.2, 'concrete', 0, true), gravel: strip(3, 'gravel', 0, true) });
}
// A flat disc or sector of a sign on a wall plane.
const disc = (g, f, u, y, r, d, colour, from = 0, to = 2 * Math.PI, n = 20) => {
  const arc = Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n);
  return g.face([...(to - from < 6.2 ? [f.p(u, y, d)] : []), ...arc.slice(0, to - from < 6.2 ? n + 1 : n).map(a => f.p(u + r * Math.cos(a), y + r * Math.sin(a), d))], colour, 'PLAIN', f.n);
};
// A gable triangle faced in another material, on the wall plane v of a lot L; y counts from the ground at its middle.
const pediment = (L, u0, u1, v, y0, y1, colour, mat = 'STONE') => {
  const f = wall(L.world(u0, v), L.world(u1, v)), g = group({ near: true });
  return g.face([f.p(0, y0, .05), f.p(f.L, y0, .05), f.p(f.L / 2, y1, .05)], colour, mat, f.n).data();
};
// The same on an end wall: side 'right' or 'left', the wall at u, from v0 (back) to v1 (front).
const endGable = (L, side, u, v0, v1, y0, y1, colour, mat = 'SIDING') => {
  const [a, b] = side === 'right' ? [v1, v0] : [v0, v1], f = wall(L.world(u, a), L.world(u, b)), g = group({ near: true });
  return g.face([f.p(0, y0, .05), f.p(f.L, y0, .05), f.p(f.L / 2, y1, .05)], colour, mat, f.n).data();
};
let P, Q, S;

// ================================================= Jackson Street, north side of the square's west block

// Axiom Brazilian Jiu-Jitsu: one dark red-brown brick front over two mapped halves. Black-framed shop windows, a ribbed
// blue panel above them, paired glass doors at the middle, a stepped parapet and the round club badge.
const axiomBrick = '#8b4c3d', axiomBlack = '#211f21', axiomBlue = '#3c5899';
const axiomDoor = u => ({ kind: 'door', u, face: 'front', colour: axiomBlack, w: .85, h: 2.15, glass: true, coveredByPorch: true });
const axiomPanel = (u0, u1) => [boards('front', u0, u1, .82, 3.86, axiomBlack, 'stucco'), boards('front', u0 && u0 + .012, u1 === 1 ? 1 : u1 - .012, 2.98, 3.72, axiomBlue, 'metal', { projection: .05 })];
function axiomBadge() {
  const g = group({ near: true }), f = wall([315.2, 1756.76], [302.04, 1756.76]), u = 6.94, y = 5.35, navy = '#1d2d50';
  disc(g, f, u, y, .74, .06, navy); disc(g, f, u, y, .73, .068, '#c5405a', .62, Math.PI - .62, 8);
  for (const [r, c] of [[.45, '#f3f3f1'], [.38, navy], [.31, '#f3f3f1'], [.25, navy], [.17, '#f3f3f1']]) disc(g, f, u, y, r, .1 - r * .05, c, 0, 2 * Math.PI, 16);
  return [g.label(f, u - .3, y + .49, .6, .17, .09, 'AXIOM', '#1d2d50').label(f, u - .42, y - .66, .84, .16, .09, 'BRAZILIAN JIU-JITSU', '#f3f3f1').data()];
}
P = lot(311.78, 1773.47, 0, 239.205, 239.16, 8);
Q = lot(305.19, 1773.47, 0, 239.394, 239.16, 8);
picture(5226, 'Jackson Street', [305.13, 1739.42], [
  [1009731876, {
    extra: { front: 0 }, parts: [P(-3.45, 3.45, -16.7, 15.8, 5.6, 5.6, 'flat', 'u'), P(-3.45, 1.5, 15.72, 16.7, 6.62, 6.66, 'flat', 'u', { stepWalls: true }), P(1.5, 3.45, 15.72, 16.72, 7, 7.04, 'flat', 'u', { stepWalls: true })],
    style: brick(axiomBrick, '#b9b6af', '#a9a296'), fit: { ...base(.05), ...shop, streetDetails: axiomBadge() },
    add: [...axiomPanel(.066, 1), glass('front', .195, 1.42, .95, 1.82, axiomBlack), glass('front', .406, 1.38, .95, 1.82, axiomBlack), glass('front', .618, 1.4, .95, 1.82, axiomBlack), glass('front', .805, .62, .2, 2.55, axiomBlack), axiomDoor(.935)],
  }, 4558],
  [485216769, {
    parts: [Q(-3.15, 3.15, -16.75, 15.8, 5.1, 5.1, 'flat', 'u'), Q(-1.6, 3.15, 15.75, 16.75, 6.43, 6.47, 'flat', 'u', { stepWalls: true }), Q(-3.15, -1.6, 15.75, 16.77, 6.81, 6.85, 'flat', 'u', { stepWalls: true })],
    style: brick(axiomBrick, '#b9b6af', '#a9a296'), fit: { ...base(.05), ...shop },
    add: [...axiomPanel(0, .937), axiomDoor(.09), glass('front', .2, .42, .2, 2.55, axiomBlack), glass('front', .4, 1.3, .95, 1.82, axiomBlack), glass('front', .612, 1.3, .95, 1.82, axiomBlack), glass('front', .817, 1.24, .95, 1.82, axiomBlack)],
  }],
]);

// ================================================= Miller Street

// Mown grass where the map has a long hall (5121, 5247 and 5936, June 2026).
empty(895, 5936, 'mown grass, June 2026', [-504.5, 1126.5]);

export const dec21cRoute5Pass = photoPass({ name: 'Route 5 homes (round five)', homes, light, gone });
