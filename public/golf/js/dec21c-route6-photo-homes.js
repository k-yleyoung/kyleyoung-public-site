// Round five: buildings along capture route 6, matched to the 2026 street pictures, one by one.
import { group, frame as wall } from './north-washington-fronts.js';
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, stack, shrub, wainscot, frame,
  at, sash, door, drain, porch, bush, bed, fence } from './photo-kit.js';
import { sections } from './photo-kit.js';

const homes = [], light = [], gone = [];
const white = '#eeeeea', trim = '#f2f2ee';
const none = { type: 'none', doors: 0 };
const plain = { condition: 'good', garage: none, shutters: null, chimney: 'none', porch: 'none', dormers: { count: 0, style: 'gable' } };
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
// Paint and siding are clean unless a row says otherwise (`condition`), so no house gets made-up peeling paint.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row, style: { condition: 'good', garage: none, ...row.style } }]);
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
// A front wall that steps back for only part of its length: the roof sections stand open and these rooms, flat-topped just below the
// eave, carry the walls ([u0, u1, v0, v1] each).
const rooms = (L, eave, ...spans) => spans.map(([u0, u1, v0, v1]) => L(u0, u1, v0, v1, eave - .27, eave - .27, 'flat', 'u'));
const roofed = { open: true };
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
// Extra flat pieces standing d metres off the plane at v (front), measured in metres from u0 and up from the ground at that
// line's middle; `fill` adds boxes, panels and lettering to the drawing group.
const front = (L, u0, u1, v, fill, options) => {
  const f = wall(L.world(u0, v), L.world(u1, v)), g = group({ near: true, at: L.world((u0 + u1) / 2, v), ...options });
  fill(g, f);
  return g.data();
};
// The same along an end wall: side 'right' or 'left', the wall at u, from v0 (back) to v1 (front).
const side = (L, which, u, v0, v1, fill, options) => {
  const [a, b] = which === 'right' ? [v1, v0] : [v0, v1], f = wall(L.world(u, a), L.world(u, b)), g = group({ near: true, at: L.world(u, (v0 + v1) / 2), ...options });
  fill(g, f);
  return g.data();
};
// A flat disc or sector of a sign on a wall plane.
const disc = (g, f, u, y, r, d, colour, from = 0, to = 2 * Math.PI, n = 20) => {
  const arc = Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n);
  return g.face([...(to - from < 6.2 ? [f.p(u, y, d)] : []), ...arc.slice(0, to - from < 6.2 ? n + 1 : n).map(a => f.p(u + r * Math.cos(a), y + r * Math.sin(a), d))], colour, 'PLAIN', f.n);
};
// A gable triangle in another material on either of those walls, heights above the ground there.
const peakFace = (y0, y1, colour, mat = 'SIDING') => (g, f) => g.face([f.p(0, y0, .05), f.p(f.L, y0, .05), f.p(f.L / 2, y1, .05)], colour, mat, f.n);
// A chimney drawn close up only, for roofs whose far mesh has no triangles to spare: from y0 up to y1 under a cap.
const stackOf = (colour, y0, y1) => (g, f) => g.box(f, 0, y0, f.L, y1 - y0, 0, .75, colour, 'BRICK').box(f, -.04, y1, f.L + .08, .1, .04, .83, '#8f8b84');
// Route 7 is written with the same helpers.
export { white, trim, none, plain, doors, triple, pair, three, glass, shut, framed, on, boards, under, mainPorch, peak, stoop, iron, shop, inside, open, rooms, roofed, steel, lot, front, side, disc, peakFace, stackOf };
let P, Q, S;

// ================================================= Easton Street at Tenth

P = lot(609.42, 1140.41, 4.705, 243.093, 243.16, 12);
picture(5229, '10th Street', [615.07, 1118.11], [
  // Low white-sided cottage on a brick wainscot, two grey hips: clipped boxwood on Tenth Street, a corner porch on white posts.
  [889732150, {
    parts: [P(-5.4, 7.4, -5, 3.5, 2.95, 4.8, 'hip', 'u'), P(-7.5, -3.4, -2.2, 3.5, 2.85, 4.4, 'hip', 'v')], style: siding('#efede4', '#9d9893', trim), fit: inside(P.raise(.25)), entryWalk: P.walk(-5.2, 5, 1.1, 11.7),
    add: [...['front', 'left'].map(f => wainscot(f, 0, 1, 1.05, '#8f4d3c')),  pair(.68, 1.3, 1.2, 1.1, 'left'), door(.17, white, .5), pair(.5, 1.7, 1.2, 1.1), pair(.82, 1.5, 1.2, 1.1), porch(.015, .265, 1.5, 'shed', 2, { colour: trim, roofRise: .25, braces: true })],
    planting: [{ ...bush(.5, 1.4, .9, '#4c6a34', .9), face: 'left' }, { ...bush(.67, 1.7, .9, '#4c6a34', .9), face: 'left' }],
  }],
]);

// ================================================= Webster and Clay streets, west side

P = lot(-721.12, 1625.76, 3.136, 225.75, 225.75, 17.5); Q = lot(-740.46, 1622.71, 3.136, 226.49, 226.5, 20.5); S = lot(-750.68, 1622.05, 4.726, 226.564, 226.65, 17.25);
picture(5230, 'Webster Street', [-738.38, 1647.23], [
  // Grey vinyl ranch under a pale steel roof: a gabled wing with a strip of four small lights over a charcoal board screen.
  [23556116, {
    parts: [P(-8.5, 8.5, -6.1, 2.9, 2.75, 4.2, 'gable', 'u'), P(.5, 8.5, .2, 6.1, 2.75, 4.5, 'gable', 'v')], style: steelRoof(siding('#94969a', '#e2e5e7', '#5b5f64')), fit: inside(P.raise(.3, '#8f8f8d')), driveway: P.drive(-3.6, 3, 3.4),
    add: [framed(pair(.2, 1.7, .6, 1.6), white), framed(pair(.36, 1.7, .6, 1.6), white), door(.575, '#e4e6e6', .5), shut(framed({ ...sash(.8, 2.6, null, 1.75, .7), panes: [4, 1] }, white), '#33353a'), boards('front', .645, .965, -.3, 1.6, '#3b3c41', 'wood', { projection: .5 }), vent(.765, 3.4, 'front', .5, .5),
      framed({ ...sash(.35, 2.2, null, 1.5, .5, 'left'), panes: [4, 1] }, white), stoop(.53, .62, 1.6)],
    planting: [bush(.7, 1, .4, '#a9b45c', .9), bush(.86, 1.2, .4, '#c97a86', .9)],
  }],
]);
picture(5231, 'Webster Street', [-738.38, 1647.23], [
  // Its neighbour's sage garage, wide door standing open under a low charcoal gable.
  [422553866, {
    kind: 'garage', from: 'house', style: siding('#a9a88b', '#6a686b', trim), fit: { ...base(.06), ...shop }, driveway: Q.gravel(.2, 3.9, 6),
    add: [overhead(.5, 4.9, 2.15, 'front', '#39363a', { openDepth: 5.5 }), { kind: 'lantern', face: 'front', u: .1 }],
  }, 5230],
  // Sage vinyl cottage: a smaller gable stepping out of the south end, a back door and a sash beside the gravel drive.
  [84266586, {
    parts: [S(-5.3, 4.2, -4.1, 4.2, 3.1, 5.2, 'gable', 'u'), S(3.4, 5.3, -4.1, 1.4, 3, 4.75, 'gable', 'u')], style: siding('#a9a88b', '#77767b', trim), fit: inside(S.raise(.45, '#55504d')),
    add: [vent(.66, 3.3, 'right', .4, .4), sash(.22, .8, null, .95, 1.4, 'back'), door(.42, white, .9, 'back'), sash(.68, .8, null, 1.1, 1.2, 'back'), pair(.22, 1.5, .8, 1.4), door(.5, white, .5), sash(.8, .9, null, .8, 1.4), porch(.34, .66, 1.6, 'gable', 2, { roofRise: .8, gableSiding: true, colour: '#a58d72' })],
  }],
]);

P = lot(-696.73, 1826.55, 3.119, 230.62, 230.47, 17.25); Q = lot(-673.93, 1824.28, 3.119, 230.1, 230.1, 19);
picture(5232, 'Clay Street', [-698.45, 1845.88], [
  // Teal vertical-boarded bungalow on whitewashed stone: brick piers, a screened porch over white lattice, concrete steps.
  [261534008, {
    parts: [P(-6.4, 6.4, -8.2, 5.1, 3.9, 5.5, 'gable', 'v')], style: siding('#24667a', '#9b8a78', '#ece9e2'), fit: { ...inside(P.raise(1, '#dcdad4', 'stone')), streetDetails: [front(P, 1.5, 6, 8.1, (g, f) => { g.quad(f, 0, .8, f.L, .8, .06, '#24667a', 'WOOD'); for (const u of [0, 1.45, 2.95, 4.42]) g.quad(f, u, 1.6, .08, 1.75, .06, '#e4e2da'); })] }, entryWalk: P.walk(-1, 9.6, 1.4),
    add: [boards('front', 0, .33, 0, 2.9, '#24667a', 'siding', { vertical: true }), pair(.16, 2, .9, 1.35), sash(.4, .95, null, .8, 1.4), door(.52, '#3d3a38', .9), three(.77, 2.8, .8, 1.4), sash(.3, .9, null, .8, 1.3, 'left'), sash(.65, .9, null, .8, 1.3, 'left'),
      porch(.32, .97, 3.1, 'shed', 3, { roofRise: 1.15, colour: '#ece9e2', postWidth: .3, postTrim: false, postBase: { colour: '#8c3f33', material: 'brick', width: .6, height: .95, toGrade: true }, skirt: 'lattice', skirtColour: '#eeeeea', stepAt: .16, treadWidth: 1.7, stepRails: true, stepRailColour: trim, deckColour: '#7d7a76' })],
  }],
  // Long grey hip-roofed ranch: brown brick front, blue-grey vinyl end, taupe garage door, white posts at the shaded porch.
  [241932230, {
    parts: [Q(-9.9, 9.8, -4.4, 8.9, 2.9, 5.2, 'hip', 'u'), Q(-2, 3.8, -9.1, -3.5, 2.8, 4.4, 'hip', 'v')], style: brick('#87705f', '#7d7b7e', '#d5d3ce'), fit: inside(Q.raise(.35)), driveway: Q.drive(-5.6, 8.9, 5.6),
    add: [boards('left', 0, 1, -.1, 2.7, '#949ba2'), overhead(.185, 4.9, 2.1, 'front', '#a39a94'), framed(three(.45, 2.6, .55, 1.55), trim), door(.6, '#4a4744', .8), framed(pair(.74, 1.8, .7, 1.4), trim), framed(pair(.9, 1.6, .9, 1.2), trim), framed(sash(.35, .8, null, 1.1, 1, 'left'), '#d8dadb'), porch(.385, .8, 1.4, 'none', 3, { surveyedSupports: true, colour: '#cfcdc8', postWidth: .24, steps: 0 }), Q.chimney(-1.5, 3.2, 6, '#a05c45', 1.2, .8)],
  }],
]);
P = lot(-720.20, 1824.79, 3.119, 229.69, 229.69, 19.5);
picture(5233, 'Clay Street', [-698.45, 1845.88], [
  // Beige vinyl ranch, taupe roof: a white-posted porch in front of a grilled window, two white garage doors, side door at the corner.
  [1046274585, {
    parts: sections(1.5482, 230.24, [-720.21, 1826.65, 17.1, 13.7, 2.8, 5.9], [-723.47, 1819.97, 10.7, 8, 2.8, 5.3, 'gable', 'd']), style: siding('#cfc6bb', '#918279', trim), fit: inside(P.raise(.55)), driveway: P.drive(3.8, 8.7, 6),
    add: [grid(sash(.4, 1.7, null, .75, 1.4), [4, 3]), door(.53, white, .6), overhead(.69, 2.7, 2.1), overhead(.875, 2.7, 2.1), porch(.02, .57, 1.7, 'shed', 4, { roofRise: .3, colour: trim, railing: [0, .3], stepAt: .84 }), man(.2, 'right'), pair(.6, 1.5, .9, 1.2, 'right')],
  }, 5052],
]);

// ================================================= South Woodrow Street

P = lot(-725.55, 2459.00, 1.565, 221.564, 221.57, 21); Q = lot(-723.84, 2435.80, 1.4897, 222.43, 222.66, 19); S = lot(-723.58, 2413.38, 1.6072, 223.24, 223.26, 18.75);
picture(5234, 'South Woodrow Street', [-701.82, 2429.6], [
  // Low pale grey ranch, salmon shingles, white doors in a row and a timber rail along the drive.
  [781889756, {
    style: siding('#b9bbba', '#bd8a6e', trim), fit: P.raise(.3), driveway: P.drive(-3.6, 5.6, 5.6),
    add: [man(.11), sash(.2, .8, null, 1, 1.1), overhead(.33, 2.8, 2.1), overhead(.49, 2.8, 2.1), door(.64, white, .7), pair(.815, 1.8, .85, 1.2), drain(.93), sash(.5, .8, null, 1, 1, 'right'), man(.66, 'right'), { ...porch(.42, .74, 1, 'shed', 0, { roofRise: .3, colour: trim, steps: 0 }), face: 'right' }],
    planting: [bush(.96, 1.2, .5, '#5d7a3a', .8)],
  }],
  // Raised ranch: taupe vinyl jutting over the garage at the left, clinker brick at the right, black double doors on a stone-walled stoop.
  [167099796, {
    extra: { front: 1.4897 }, parts: [Q(-8, 8, -5.8, 5.8, 3.6, 5.7, 'gable', 'u')], style: { ...brick('#91684f', '#a3978d', '#b9b0a4'), wall: 'variegated-brick' }, fit: { ...Q.raise(.2, '#8f7b6c', 'brick') }, driveway: Q.drive(-4.4, 5.8, 5.6),
    add: [boards('front', 0, .495, 1.5, 3.2, '#a79e92', 'siding'), boards('front', -.005, .5, 1.36, 1.5, '#6d6560', 'plain', { projection: .55 }), sash(.14, .85, null, 1.85, 1.15), sash(.38, .85, null, 1.85, 1.15), overhead(.25, 4.9, 2.05, 'front', '#b5aca0', { floorOffset: -.72 }), { ...man(.575, 'front', '#26262a', 1.7), double: true }, pair(.815, 1.7, 1.55, 1.25), pair(.815, 1.7, .05, .65),
      stoop(.5, .66, 1.5, { concreteColour: '#8d8a88' }), ...['left', 'right'].map(f => boards(f, 0, 1, -.1, 3.2, '#a79e92', 'siding'))],
    planting: [bush(.72, 1.5, .4, '#7c8a4a', .8), bush(.93, 1.5, .4, '#7c8a4a', .8)],
  }],
]);
picture(5235, 'South Woodrow Street', [-701.82, 2429.6], [
  // Red brick house on the bank, white lap gables: garage door at grade, a pedimented porch on four white columns behind a clipped
  // hedge and brick terrace.
  [728918679, {
    extra: { front: 1.6072 }, parts: [S(-7.1, 7.1, -4.9, 4.9, 3.95, 6.3, 'gable', 'u')], style: { ...brick('#a96349', '#c3ab99', trim), wall2: { where: 'gables', material: 'siding', colour: white } }, fit: S.raise(.75, '#a96349', 'brick'), driveway: S.drive(-3.8, 4.9, 4.4),
    add: [overhead(.24, 4.1, 2.1, 'front', '#e9e4da', { floorOffset: -1.42 }), sash(.24, .85, null, 1, 1.25), sash(.45, .9, null, .8, 1.35), door(.64, '#5d5550', .9), sash(.76, .6, null, .6, 1.5), porch(.53, .86, 1.5, 'gable', 4, { roofRise: 1.35, gableSiding: true, postWidth: .36, postTrim: false, colour: trim, stepAt: .84, treadWidth: 1.3, skirtColour: '#9f5842', concreteColour: '#b98a72', deckColour: '#b7806a' }), drain(.02), fence([S.world(-7.2, 2), S.world(-11.6, 2)], 1.6, '#8d8272')],
    planting: [bush(.6, 2.6, .9, '#7d9a3c', 2.2), bush(.74, 2.2, .9, '#6d8a34', 2.2), bush(.95, 1.8, 1.1, '#4c6a34', 1.3)],
  }, 4914],
]);

// ================================================= North Washington Street at Clay

P = lot(179.57, 2099.30, 4.708, 236.928, 237.0, 20.25); Q = lot(181.96, 2120.74, 4.708, 237.338, 237.47, 22.5); S = lot(165.99, 2128.21, 4.708, 236.982, 236.93, 6.5);
// The smoke shop's canopy fascia: white lettering panel inside grey edges, heights from the ground under it.
const rudysFascia = (g, f) => {
  const w = Math.min(f.L - .2, 11), y = 4.62, k = w / 11;
  g.quad(f, .1, y - .1, f.L - .2, .72, .04, '#e9ebeb').label(f, .4 + 1.2 * k, y, 2.3 * k, .55, .06, "RUDY'S", '#27272a').label(f, .4 + 3.6 * k, y, 2.3 * k, .5, .06, 'DISCOUNT', '#c79a93').label(f, .4 + 6 * k, y, 4.6 * k, .5, .06, 'SMOKE SHOP & LIQUOR', '#27272a');
};
// Meneely's street front: a green shingled mansard over an orange line, a stepped side parapet with green tile on the end pier,
// and the round painted mark on the south wall.
function meneelyParapets(L) {
  const green = '#9acb82', paint = '#f1f1ee';
  return [front(L, -8.4, 7.6, 11.15, (g, f) => {
    g.face([f.p(0, 4.3, .75), f.p(f.L, 4.3, .75), f.p(f.L, 6.2, .1), f.p(0, 6.2, .1)], green, 'SHINGLE', [0, .3, 1]).box(f, 0, 4.12, f.L, .18, .78, .78, '#c5713f', 'PLAIN');
    g.quad(f, 0, 6.2, f.L, .12, .1, green).box(f, f.L, 4.6, .85, 2.2, .08, .9, paint, 'BRICK').box(f, f.L - .05, 6.8, .95, .32, .14, 1, green, 'SHINGLE').box(f, f.L + .3, 4.9, .08, 1.1, .16, .1, '#2c2c30');
  }), side(L, 'right', 8.45, -11.2, 11.1, (g, f) => {
    for (const [a, b, y] of [[0, .9, 6.8], [.9, 5.2, 6.1], [5.2, 9.6, 5.7], [9.6, 14.5, 5.4]]) g.box(f, a, 4.6, b - a, y - 4.6, .04, .3, paint, 'BRICK').box(f, a, y, b - a, .1, .08, .38, green, 'SHINGLE');
    for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, b = a + Math.PI / 12, q = (r, t) => f.p(3.1 + r * Math.cos(t), 4.2 + r * Math.sin(t), .07); if (i % 12 < 1 || i % 12 > 10) continue; g.face([q(1.08, a), q(1.08, b), q(1.16, b), q(1.16, a)], '#3a3a3d', 'PLAIN', f.n); }
    g.label(f, 1.95, 3.85, 2.3, .72, .08, 'Meneely', '#2f2f33', { drawLettering: (c, w, h) => { c.font = `italic bold ${h * .8}px Georgia, serif`; c.fillText('Meneely', w / 2, h / 2, w * .96); } }).label(f, 2.05, 3.55, 2.1, .2, .08, 'CONSTRUCTION & INSPECTION CO.', '#2f2f33');
  })];
}
// The smoke shop's flat fascia band and the stained signboard beside the window.
const rudysBand = f => [boards(f, 0, 1, 2.45, 3.5, '#3d4046', 'plain', { projection: .5 }), boards(f, 0, 1, 2.85, 3.2, '#a9aaa6', 'plain', { projection: .54 })];
picture(5236, 'North Washington Street', [155.9, 2120.01], [
  // Meneely Construction: whitewashed brick shop, black overhead door with small lights, bricked-in side openings.
  [1023041081, {
    kind: 'commercial', from: 'house', parts: [P(-8.4, 8.45, -11.2, 11.1, 5, 5, 'flat', 'u')], style: { ...brick('#f1f1ee', '#c9c8c3', '#e4e4df'), form: 'commercial', details: ['garage-windows'] }, fit: { ...base(.1), ...shop, streetDetails: meneelyParapets(P) }, driveway: P.drive(3.4, 11.1, 4.4),
    add: [overhead(.7, 3.5, 3.6, 'front', '#55565b'), glass('front', .46, 1.3, .2, 2.7, '#3a3a3c'), glass('front', .2, 3, .4, 2.5, '#3a3a3c', [2, 1]), ...[.22, .42, .62].map(u => boards('right', u - .035, u + .035, .9, 2.8, '#e9e9e5', 'brick', { projection: .03 }))],
    planting: [bush(.86, .8, .7, '#c97a4a', .7)],
  }],
]);
picture(5237, 'North Washington Street', [155.9, 2120.01], [
  // Rudy's smoke shop: white ribbed steel under a charcoal band with a grey stripe, ice chest, dark glass doors.
  [6511563, {
    kind: 'commercial', from: 'house', parts: [Q(-8.3, 1.8, -9.3, 9.3, 3.5, 3.5, 'flat', 'u'), Q(1.8, 8.2, -.7, 9.3, 3.5, 3.5, 'flat', 'v')], style: { wall: 'metal', wallColour: '#eceae4', roofColour: '#b9b8b2', trim: '#3d4046', form: 'commercial' },
    fit: { ...base(.1), ...shop, streetDetails: [front(Q, -8.3, 8.2, 9.3, (g, f) => {
      g.box(f, 1, 0, 2.3, 1.65, .85, .8, '#e6e8e8').quad(f, 1.12, .3, .8, 1.1, .87, '#55585c').quad(f, 2.35, .3, .8, 1.1, .87, '#55585c');
      ['E', 'C', 'I'].forEach((t, i) => g.label(f, 1.95, .2 + .42 * i, .4, .42, .88, t, '#2f78b8'));
      g.box(f, 3.5, 1, 1.75, 1.25, .08, .08, '#d6d2c1').label(f, 3.6, 1.82, 1.55, .32, .1, "RUDY'S", '#2f2f2f').label(f, 3.7, 1.58, 1.35, .18, .1, 'DISCOUNT', '#b06a5e').label(f, 3.6, 1.12, 1.55, .4, .1, 'SMOKE SHOP & LIQUOR', '#2f2f2f');
    })] },
    add: [...['front', 'left', 'right', 'back'].flatMap(rudysBand), glass('front', .45, 2.5, .95, 1.15, '#3a3a3c', [2, 1]), glass('front', .84, 2.8, .1, 2.1, '#3a3a3c', [3, 1]), { ...man(.69, 'front', '#2c2c2e', 1.7), double: true, glazedPanel: .15 }],
  }, 5236],
], [
  // The pump canopy in front: white soffit, grey frame, lettered fascia on two blue-grey posts.
  [947716864, { roof: 'flat', wall: 'metal', form: 'carport', wallColour: '#eeeeea', roofColour: '#7f838a', trim: '#7f838a' },
    { kind: 'carport', from: 'house', extra: { door: null, coverThickness: 1.05, coverPostWidth: .32, coverPosts: [[-4.4, 0], [3.4, 0]].map(q => S.world(...q)), fit: { streetDetails: [front(S, -6.4, 6.4, 3.24, rudysFascia), side(S, 'left', -6.4, -3.1, 3.1, rudysFascia)] } } }],
]);

// ================================================= Webster Street at Boehner Place

P = lot(-1384.26, 1659.01, 3.119, 223.024, 223.48, 18.5); Q = lot(-1411.92, 1703.16, 1.531, 222.514, 222.65, 18); S = lot(-1421.85, 1658.57, 3.125, 220.292, 220.59, 19.75);
const olive = '#82806f';
picture(5238, 'Webster Street', [-1406.25, 1681.83], [
  // Olive split-level with white casings: two storeys on a brick base at the left with a tall brick stack, a low wing with three
  // tall lights and a white garage door, red barberries and clipped box.
  [1577986973, {
    storeys: 2, parts: [P(-11.6, -2.7, -5.9, 5.8, 4.95, 7.4, 'hip', 'u'), P(-3.2, 11.6, -5.7, 3.1, 3.75, 5.6, 'hip', 'u')], style: siding(olive, '#a59387', trim), fit: inside(P.raise(.85, '#96523f', 'brick')),
    add: [...['front', 'left'].map(f => boards(f, 0, f === 'front' ? .383 : 1, -1, 1.65, '#96523f', 'brick')), boards('front', 0, .383, 1.62, 1.74, trim, 'plain', { projection: .05 }), pair(.11, 2, 2.1, 1.25), pair(.31, 1.7, 2.1, 1.25), pair(.12, 1.7, .25, .8), pair(.31, 1.7, .25, .8), pair(.62, 1.4, 2.1, 1.2, 'left'), three(.6, 1.9, .3, 1.75), door(.5, '#5b4a3f', .5),
      ...[[.68, .735], [.955, 1]].map(([a, b]) => boards('front', a, b, -.6, 2.5, '#96523f', 'brick')), overhead(.845, 4.9, 2.1, 'front', trim, { floorOffset: -.15 }), P.chimney(-10.9, -2.6, 8.1, '#a3543f', 1, .9)],
    planting: [{ ...shrub(.53, 1.5, 2.3, 'front', '#6d8038', 1.3), kind: 'cone' }, bush(.62, 2.2, 1, '#a8485c', 1.4), bush(.7, 3, .7, '#86a03c', 1.9), { ...shrub(.985, 1.5, 2.2, 'front', '#5f7a38', 2.2), kind: 'cone' }, bush(.43, 3.4, .5, '#7f9660', 1.4), { ...bush(.7, 2.6, 1.6, '#4f6a34', 1.4), face: 'left' }],
  }, 4938],
]);
picture(5239, 'Webster Street', [-1406.25, 1681.83], [
  // Rose brick ranch, taupe hips: garage door beside a deep brick entry, one white-cased pair in the long north wall, slate-blue shingled room behind.
  [1545001913, {
    parts: [Q(-11.5, 7.6, -3.4, 5.2, 2.75, 4.7, 'hip', 'u'), Q(4.3, 11.3, -3.4, 6.9, 2.85, 4.6, 'hip', 'v'), Q(-3.4, 7.6, -6.8, -3.4, 2.6, 3.2, 'flat', 'u')], style: brick('#ad735d', '#94837a', trim), fit: inside(Q.raise(.3, '#a86e59', 'brick')), driveway: Q.drive(7.8, 6.9, 5.4),
    add: [overhead(.845, 4.9, 2.1), door(.62, '#6d3a30', .5), sash(.55, .8, null, .8, 1.4), pair(.38, 1.8, .8, 1.35), pair(.13, 1.8, .95, 1.2), framed(pair(.43, 1.6, 1, 1.15, 'right'), trim), Q.chimney(-8.6, .6, 5.6, '#9c5f4a', 1, .7), boards('back', .13, .66, -.1, 2.5, '#7c7f8c', 'shingle')],
    planting: [bush(.56, 2.4, 1.3, '#3f5a2c', 2), { ...bush(.45, 1.5, .8, '#5d7a3a', .8), face: 'right' }],
  }],
]);
picture(5240, 'Webster Street', [-1406.25, 1681.83], [
  // Ink-blue split-level, white small-paned sashes: two storeys at the left, a gabled wing with a wide window at the right and big yews.
  [1601738505, {
    storeys: 2, parts: [S(-8.5, -.7, -5.9, 5.8, 4.85, 6.4, 'hip', 'u'), S(-1, 8.6, -5.7, 4.9, 3.5, 5.2, 'gable', 'u')], style: siding('#434653', '#6f7076', '#4a4d59'), fit: inside(S.raise(.3, '#3d404c', 'block')),
    add: [...[.05, .19, .35].map(u => framed(grid(pair(u, 1.2, 3.05, .95), [4, 2]), white)), ...[.05, .17].map(u => framed(grid(pair(u, 1.1, .75, .75), [4, 2]), white)), { ...door(.33, white, .4), casing: white }, framed(sash(.39, .4, null, .4, 1.6), white), framed(triple(.71, 2.4, 1.6, 1.05), white), framed(sash(.38, .6, null, 1.7, .95, 'right'), white), framed(sash(.72, .6, null, 1.7, .95, 'right'), white), drain(.97)],
    planting: [bush(.52, 4.6, 1.3, '#4a5c34', 1.6), bush(.8, 3.8, 1.9, '#5b7238', 2.2)],
  }],
]);

// ================================================= Sunset Avenue at Grandview

P = lot(-1150.71, 1042.85, 3.5074, 221.052, 221.35, 20.75); Q = lot(-1184.41, 1035.11, 3.2411, 219.712, 220.0, 18.75);
picture(5241, 'Sunset Avenue', [-1177.32, 1056.81], [
  // White lap ranch, grey shingles: twin garage doors under a wide gable with a louvred peak, brick planter and a slanted post at the entry.
  [79371094, {
    extra: { front: 3.5074, driveways: [P.drive(-6, 6.7, 6.2, undefined, -1.5)] }, parts: [P(-9.8, -2.5, -5.5, 6.7, 3.08, 5, 'gable', 'v'), P(-9.9, -5, -5.4, 4, 3, 4.6, 'gable', 'u'), P(-4, 10.9, -4.1, 5.1, 3, 4.8, 'hip', 'u')], style: siding('#efefeb', '#a5a59d', trim), fit: inside(P.raise(.25)), 
    add: [overhead(.095, 2.7, 2.1), overhead(.25, 2.7, 2.1), vent(.175, 3.7, 'front', 1.7, .55), framed(glass('front', .415, 1.6, .7, 1.45), trim), sash(.495, .9, null, .75, 1.4), boards('front', .57, .625, -.1, 1.25, '#a9604a', 'brick', { projection: .35 }), door(.655, white, .7), pair(.82, 2.1, .95, 1), stoop(.6, .78, 1.6, { concreteColour: '#c9c2b4' }),
      sash(.33, .65, null, 1.2, .9, 'left'), man(.55, 'left'), sash(.78, .65, null, 1.2, .9, 'left')],
    planting: [bush(.73, 1.6, .9, '#4c6a34', .9), bush(.55, 1.3, .4, '#9aa85a', .8), bush(.93, 2.6, .4, '#7f9a5c', .8)],
  }],
]);
picture(5242, 'Sunset Avenue', [-1177.32, 1056.81], [
  // Sand-coloured ranch, grey hip roof, dark brown shutters either side of a broad multi-light window.
  [73714333, {
    style: siding('#d6cab4', '#918c8d', trim), fit: base(.35, '#a8705a', 'brick'),
    add: [...[[.06, .8], [.16, 1]].map(([u, w]) => shut(sash(u, w, null, .95, 1.15), '#5b4646')), door(.385, white, .8), shut(grid(triple(.515, 2.4, .85, 1.3), [3, 3]), '#5b4646'), shut(sash(.67, .85, null, 1.05, 1.05), '#5b4646'), shut(sash(.86, .9, null, 1.05, 1.05), '#5b4646'), shut(sash(.4, .9, null, 1.05, 1.05, 'right'), '#5b4646'), drain(.94)],
    planting: [bush(.2, 3.8, 1.9, '#8a9a4a', 3.2)],
  }],
  // Cream lap ranch under a long brown steel roof: brick-fronted porch on iron posts, turquoise door, maroon shutters, round box and flowering shrubs.
  [77134800, {
    extra: { front: 3.2411 }, style: steelRoof(siding('#e6decb', '#94867f', trim), .4), fit: base(.3, '#8f5444', 'brick'), driveway: Q.drive(-7.8, 5.6, 5),
    add: [overhead(.16, 4.8, 2.1, 'front', '#e6decb'), shut(triple(.485, 2.6, .8, 1.4), '#7c4a46'), wainscot('front', .32, .63, .85, '#8f5444'), door(.62, '#3f8e96', .5), shut(pair(.72, 1.9, .95, 1.05), '#7c4a46'), shut(pair(.87, 1.9, .95, 1.05), '#7c4a46'), sash(.4, .9, null, 1, 1.1, 'right'),
      porch(.315, .645, 1.4, 'shed', 3, { roofRise: .2, ...iron('#8b6a5c'), concreteColour: '#9b6654', railing: [.76, 1], stepAt: .7 })],
    planting: [...[.69, .725, .76].map((u, i) => bush(u, 1.15, 1, '#4d7a30', 1 + (i % 2) * .2)), bush(.64, 1.4, .6, '#7d9a3c', 1.9), bush(.905, 1.9, 2.1, '#5f7d38', 1.6), bush(.25, 2.8, 2, '#5b7a34', 2.6), bush(.05, 3, 2.2, '#5b7a34', 2.6)],
  }],
]);

// ================================================= Webster Street at Highland Avenue

P = lot(-795.72, 1613.79, 1.584, 227.76, 227.76, 21.25); Q = lot(-825.77, 1622.13, 3.114, 227.939, 228.07, 26.75); S = lot(-819.37, 1677.78, 6.255, 226.79, 226.81, 22.25);
picture(5243, 'Webster Street', [-814.16, 1649.99], [
  // White lap cottage, south gable to the lawn: small-paned sashes with sand-coloured board shutters, brick stack at the ridge.
  [171863302, {
    maxDistance: 46, parts: [P(-5.7, 5.7, -4.6, 4.6, 3.1, 5.4, 'gable', 'u')], extra: { poly: [P.world(-5.7, -4.6), P.world(5.7, -4.6), P.world(5.7, 4.6), P.world(-5.7, 4.6)] },
    style: siding('#efefec', '#605f63', trim), fit: base(.3, '#6e6a66', 'block'),
    add: [...[.21, .73].map(u => shut(grid(sash(u, 1.05, null, .9, 1.35, 'left'), [3, 4]), '#cdbd9d')), vent(.5, 3.6, 'left', .5, .5), sash(.2, .75, null, 1.05, 1.1, 'back'), sash(.45, .75, null, 1.05, 1.1, 'back'), sash(.74, .75, null, 1.05, 1.1, 'back'), pair(.45, 1.6, .85, 1.3), door(.66, white, .7), sash(.85, .9, null, .9, 1.3), stoop(.6, .72, 1.3), P.chimney(-1.6, -.2, 6.3, '#6d3a34', .9, .8)],
  }, 4874],
  // White ranch under a steep umber roof, one hipped end: grey shutters, a railed step at the door, lilacs across the front.
  [107659037, {
    parts: [Q(-6.4, 6.4, -4.4, 7.6, 3.4, 6.3, 'gable', 'u'), Q(-6.4, .4, -7.9, -4.4, 3.1, 4.2, 'gable', 'v')], style: siding('#e9e7dd', '#6b6462', trim), fit: inside(Q.raise(.5, '#c9c6bc', 'block')),
    add: [shut(sash(.14, 1.05, null, .7, 1.45), '#8e898b'), shut(sash(.34, .95, null, .7, 1.45), '#8e898b'), door(.5, white, .6), shut(sash(.68, .95, null, .7, 1.45), '#8e898b'), shut(sash(.885, 1.1, null, .7, 1.45), '#8e898b'), porch(.41, .59, 1.5, 'none', 0, { railing: true, colour: '#a19a90', deckColour: '#a19a90' }), stack(Q.world(-.6, 1.6), 227.939, 7, '#6d4238', .8, .7), sash(.4, .8, null, .9, 1.2, 'right')],
    planting: [bush(.72, 2.4, 2.3, '#4b3a42', 2.6), bush(.93, 3.4, 1.9, '#5d8a34', 3.6), bush(.2, 3.6, 1.6, '#6d8a4a', 4), bush(.5, 3, 1.3, '#6d8a4a', 4.8)],
  }, 4875, 4836],
]);
picture(5244, 'Webster Street', [-814.16, 1649.99], [
  // Buff brick ranch: a broad ribbed-panel gable over the open garage and brick pier, glazed entry set back beside a corner window, a big flat-capped stack.
  [493593202, {
    parts: [S(-5, 2.5, 3, 10.1, 2.75, 4.3, 'gable', 'v'), S(-5, 5.1, -10, 6.4, 2.85, 4.7, 'gable', 'u')], style: { ...brick('#b98f78', '#8d6c5b', trim), wall2: { where: 'gables', material: 'metal', colour: '#d3d8dd' } }, fit: inside(S.raise(.15, '#a98570', 'brick')), driveway: S.drive(-2, 10.1, 6),
    add: [overhead(.29, 3.2, 2.1, 'front', '#3c383a', { openDepth: 5 }), { ...man(.79, 'front', '#d9d9d5', 1), glazedPanel: .12 }, glass('front', .92, 1.2, .3, 1.9, trim), { ...glass('front', .06, 1.4, .3, 1.9, trim), face: 'right' }, S.chimney(3.6, 3.6, 5.4, '#9b5847', 1.7, .8), S.chimney(-.3, -3, 5.3, '#a86a54', .6, .6), pair(.45, 1.7, .9, 1.2, 'right'), pair(.7, 1.7, .9, 1.2, 'right'), pair(.4, 1.7, .9, 1.2, 'left')],
    planting: [bush(.97, 1.8, .9, '#4c5f34', 1.8)],
  }, 4837],
]);

// ================================================= Dorney Drive

P = lot(-480.05, 566.20, 0.019, 219.57, 221.02, 22); Q = lot(-506.85, 562.65, 0.025, 220.09, 220.67, 18.25); S = lot(-530.10, 564.40, 0.03, 219.714, 220.44, 20);
picture(5245, 'Dorney Drive', [-507.05, 539.87], [
  // Yellow-green board-and-batten ranch, russet hip roof: two broad shuttered windows, white door in the angle, golden shrubs along the front.
  [585, {
    style: siding('#c3bc93', '#94695a', trim), fit: base(.3, '#d5cfae', 'block'),
    add: [...['front', 'left', 'right'].map(f => boards(f, 0, 1, -.05, 2.9, '#c3bc93', 'siding', { vertical: true })), shut(grid(pair(.21, 1.8, 1, 1.15), [4, 3]), '#6f4a44'), shut(grid(pair(.4, 1.7, 1, 1.15), [4, 3]), '#6f4a44'), door(.7, white, .6), shut(sash(.87, .9, null, 1.05, 1.1), '#6f4a44'), stoop(.655, .745, 1.4, { concreteColour: '#9b6a58' }), sash(.28, .8, null, 1.3, .95, 'right'), sash(.5, .8, null, 1.3, .95, 'right'), drain(.97)],
    planting: [bush(.12, 2.4, 1.1, '#d3c883', 1.1), bush(.24, 2.8, 1.2, '#9db54a', 1.1), bush(.38, 2.8, 1.2, '#86a63c', 1.1), bush(.52, 2.2, 1.1, '#c5c27a', 1.1), bush(.79, 1.2, 1.1, '#6d9a34', .9), bush(.93, 2.4, .8, '#7f9a50', 1)],
  }],
  // Its neighbour in dusty sage boards: navy shutters running down past the panels, a railed plank porch in the recess.
  [579, {
    style: siding('#a9a78e', '#8b7f78', '#a9a78e'), fit: base(.25, '#8e8b7a', 'block'),
    add: [...['front', 'left', 'right'].map(f => boards(f, 0, 1, -.05, 2.8, '#a9a78e', 'siding', { vertical: true })), shut(framed(grid(sash(.11, .95, null, 1.2, 1), [3, 3]), trim), '#313f63'), door(.2, '#8f8d79', 1.9), shut(framed(grid(sash(.395, 1.6, null, 1.1, 1.05), [5, 4]), trim), '#313f63'), shut(framed(grid(sash(.6, 1.6, null, 1.1, 1.05), [5, 4]), trim), '#313f63'), door(.81, '#8f8d79', .8), stoop(.77, .87, 1.2),
      porch(.155, .25, 1.5, 'none', 0, { colour: '#8d7a52', deckColour: '#a09a8a', railing: [0, .3] })],
  }],
]);
picture(5246, 'Dorney Drive', [-507.05, 539.87], [
  // Pale lap ranch, taupe roof: a porch the length of the front on dark timber posts, plum shutters, clipped yews, stone footing.
  [580, {
    parts: [S(-9.6, 9.5, -4.6, 7.2, 3.9, 5.8, 'gable', 'u'), S(-4.4, 1.6, -7.2, -4.6, 2.6, 3.6, 'shed', 'u')], style: mainPorch(siding('#dfdcd6', '#8f827d', trim)), fit: inside(S.raise(.2, '#b7ac97', 'stone')),
    add: [under(0, 1, 1.8, 5, { postColour: '#6d4a3a', postWidth: .18, postTrim: false, steps: 0 }), shut(sash(.13, .85, null, .85, 1.25), '#6b4d4c'), door(.285, '#4a4544', .8), shut(triple(.46, 2.3, .75, 1.35), '#6b4d4c'), shut(triple(.67, 2.1, .85, 1.25), '#6b4d4c'), sash(.86, .85, null, .9, 1.2), sash(.23, .7, null, 1.35, .9, 'left'), sash(.66, .7, null, 1.35, .9, 'left')],
    planting: [bush(.47, 1.9, 1.9, '#5f7a34', 1.2), bush(.66, 3.6, 1.4, '#4c6a30', 1.4), bush(.82, 2, 2, '#5f7a34', 1.2), bush(.38, 4.4, 1.8, '#5b7348', 5.4)],
  }],
]);

// ================================================= Miller Street

P = lot(-529.80, 1110.95, 4.712, 236.76, 236.76, 12.75); Q = lot(-1211.16, 2162.98, 3.123, 216.543, 216.68, 17.5); S = lot(-1245.84, 2210.95, -0.018, 215.656, 215.91, 22.75);
picture(5247, 'Miller Street', [-548.82, 1090.65], [
  // Long cream ranch, putty hip roof, wine shutters: garage door at the left, a white-railed timber deck before a bow of tall lights, a white gabled porch at the end.
  [884, {
    style: siding('#efeee6', '#a5988c', trim), fit: base(.25), driveway: P.drive(-8.6, 6, 6),
    add: [overhead(.12, 4.9, 2.1), shut(pair(.29, 1.6, .95, 1.1), '#7d4249'), shut(three(.415, 2.7, .55, 1.6), '#7d4249'), door(.5, '#e8e4da', .4), shut(pair(.575, 1.5, .75, 1.35), '#7d4249'), pair(.88, 1.8, .9, 1.2), porch(.36, .625, 2, 'shed', 4, { roofRise: .25, colour: trim, postWidth: .2, deckColour: '#8d5a48', skirtColour: '#8d5a48', railing: [0, .8], stepAt: .84 }), peak(.655, .75, 1, .9),
      shut(sash(.68, .6, null, 1.1, 1, 'left'), '#7d4249'), man(.56, 'left')],
    planting: [bush(.75, 2.4, 2, '#8b4a4f', 2.8), bush(.71, 1.1, .8, '#4c6a34', 4)],
  }],
]);
picture(5248, 'Miller Street', [-548.82, 1090.65], [], [
  // White lap house behind a walnut: white panelled garage door at the right, a shaded patio in the angle.
  [883, { wall: 'siding', wallColour: '#ecece8', roofColour: '#8b8987', trim, garage: doors(1, 'right'), porch: 'recessed' }],
]);
picture(5249, 'Miller Street', [-548.82, 1090.65], [], [
  // Cream lap ranch in the shrubs, taupe hip roof, brown shutters.
  [849, { wall: 'siding', wallColour: '#e9e6da', roofColour: '#9b8f87', trim, shutters: '#75605a', porch: 'stoop' }],
]);

// ================================================= Third Street, west end

picture(5250, '3rd Street', [-1234.61, 2189.46], [
  // Low white ranch with a pale steel roof under the maples: dark storm door, iron rail, cream garage door set in the lower right wing.
  [1697076314, {
    parts: [Q(-7.3, 3.6, -5.9, 5.8, 3.25, 4.3, 'gable', 'u'), Q(3.4, 7.3, -1.1, 5.8, 3.05, 3.9, 'gable', 'u')], style: steelRoof(siding('#e6e7e8', '#e3e6e8', trim)), fit: inside(Q.raise(.3, '#d3d2cc', 'block')), driveway: Q.drive(5.4, 5.8, 3.4),
    add: [shut(sash(.06, .85, null, .95, 1.3), '#7c7a80'), wainscot('front', 0, .72, 1, '#d5d7da', 'siding'), door(.245, '#3b3a3d', .3), sash(.385, .85, null, .85, 1.3), sash(.6, .85, null, .95, 1.2), overhead(.865, 2.8, 2.1, 'front', '#e4e0d4'), stoop(.18, .42, 1.3, { railing: [.42, 1], ...iron() }), ...[.25, .75].map(u => shut(sash(u, .8, null, .95, 1.25, 'left'), '#7c7a80'))],
    planting: [bush(.4, 4, 1.1, '#4a5c34', 2), bush(.62, 2.4, 1.2, '#5d7a3a', 5)],
  }],
]);
picture(5251, '3rd Street', [-1234.61, 2189.46], [
  // Cream-sided gable over a brown brick wainscot, brown steel roof: rustic board shutters, white storm door, dark timber rail, and the
  // attached double garage the map leaves out.
  [1757301871, {
    parts: [S(-4.5, 4.5, -6.8, 6.8, 3, 4.75, 'gable', 'v'), S(-10.9, -.5, -.6, 6.3, 2.9, 4.5, 'gable', 'u')], style: steelRoof(siding('#e7e4d5', '#7a6157', '#e2ddcf')), fit: base(.3), driveway: S.drive(-7.2, 6.3, 6),
    extra: { poly: [[-10.9, 6.3], [-4.5, 6.3], [-4.5, 6.8], [4.5, 6.8], [4.5, -6.8], [-4.5, -6.8], [-4.5, -.6], [-10.9, -.6]].map(p => S.world(...p)) },
    add: [wainscot('front', 0, .08, .85, '#8f6251'), wainscot('front', .395, 1, .85, '#8f6251'), ...['left', 'right'].map(f => wainscot(f, 0, 1, .85, '#8f6251')), overhead(.237, 4.8, 2.15, 'front', white, { glazed: true }), shut(framed(sash(.565, .85, null, .95, 1.3), trim), '#76655a'), { ...door(.705, white, .5), casing: trim }, shut(framed(sash(.845, .85, null, .95, 1.3), trim), '#76655a'), { kind: 'lantern', face: 'front', u: .655 }, { kind: 'lantern', face: 'front', u: .755 },
      stoop(.735, .98, 1.9, { railing: [0, 1], colour: '#4a3a34', stepSide: 'left' }), sash(.3, .85, null, .95, 1.2, 'right'), sash(.7, .85, null, .95, 1.2, 'right')],
    planting: [bush(.6, 2.1, 1.2, '#4c6a34', 1.4)],
  }, 4819],
], [
  // Oatmeal-sided house behind the forked maple, pale grey hip roof, white posts at the right.
  [1707603018, { wall: 'siding', wallColour: '#dfdbd0', roofColour: '#a19e9f', trim, porch: 'full', porchPosts: trim }, null, 4819],
]);

// ================================================= Park Lane

// Three alike four-flat buildings, gable ends to the lane: brick below, cream lap above, two slim windows over white panels; on each long
// side doors between pairs of windows under the wide eave.
const parkLane = colour => ({
  style: { ...brick(colour, '#77737a', trim), wall2: { where: 'gables', material: 'siding', colour: '#e9e5d8' } }, fit: base(.15),
  add: [...['front', 'back'].flatMap(f => [.39, .61].flatMap(u => [boards(f, u - .026, u + .026, 0, .95, '#efece2'), framed(sash(u, .8, null, 1, 1.35, f), '#f1eee4')])), vent(.5, 4.2, 'front', .5, .5),
    ...['left', 'right'].flatMap(f => [...[.11, .37, .63, .89].flatMap(u => [boards(f, u - .055, u + .055, 0, .9, '#efece2'), framed(pair(u, 1.6, .95, 1.2, f), '#f1eee4')]), ...[.24, .76].map(u => ({ ...door(u, '#4c4643', .5), face: f }))]), drain(.01), drain(.99)],
});
const unit = (u, w = .95) => (g, f) => u.forEach(a => g.box(f, a, 0, w, .75, 1.1, .85, '#8f9497').box(f, a + .06, .75, w - .12, .08, 1.05, .73, '#4a4d50'));
P = lot(769.65, 154.51, 3.127, 226.61, 226.63, 23.25); Q = lot(744.64, 150.94, 3.127, 226.629, 226.64, 27.25);
const cooled = (row, L, at) => ({ ...row, fit: { ...row.fit, streetDetails: [front(L, -8, 8, 7.55, unit(at))] } });
picture(5252, 'Park Lane', [757.16, 181.01], [
  [230615712, { ...cooled(parkLane('#8e6f5e'), P, [6.9, 8.5]), planting: [bush(.6, 2.4, 1.6, '#4c7030', 3.2)] }],
  [872105739, { ...cooled(parkLane('#b7a08f'), Q, [5, 6.9]), planting: [bush(.94, 2.6, 1.9, '#4c6a34', 1.4)] }, 5253],
]);
picture(5253, 'Park Lane', [757.16, 181.01], [
  [83916701, { ...parkLane('#a27561'), maxDistance: 50, planting: [{ ...bush(.1, 2, .9, '#7f9a4a', 1), face: 'right' }] }],
]);

// ================================================= Bryan Street at Dickinson

P = lot(-426.95, 1244.66, Math.PI, 235.402, 235.4, 18);
picture(5254, 'Bryan Street', [-415.33, 1268.21], [
  // Ivory lap cottage, brown ribbed-steel roofs. It faces south: the front gable with its triple window at the left, a porch in the angle under a white scalloped
  // awning roof with white balusters, and behind the porch a second gable to the east (6119); a hipped roof and a lean-to at the back, limestone footing.
  [847782237, {
    extra: { front: Math.PI }, parts: [P(-4.5, .5, 1, 8.4, 3.85, 6.05, 'gable', 'v'), P(-2, 4.5, 1.5, 6.9, 3.8, 5.7, 'gable', 'u'), P(-4.5, 4.5, -3.9, 4, 3.75, 6.6, 'hip', 'v'), P(-4.5, 4.5, -8.4, -3.9, 2.75, 3.45, 'shed', 'u', { eaves: [2.75, 3.45] })],
    style: steelRoof(siding('#d9d2bf', '#8d6f62', trim), .4), fit: { ...inside(P.raise(.5, '#aaa79f', 'stone')), ...shop }, entry: [...P.world(2.4, 6.9), 0],
    add: [triple(.267, 2.4, .55, 2), sash(.6, .7, null, .5, 1.8), door(.765, '#8a7a66', .5), pair(.9, 1.1, .7, 1.5), porch(.56, 1, 2.1, 'shed', 3, { roofRise: .55, roofColour: '#e4e4e2', colour: trim, postWidth: .18, railing: [.3, 1], stepAt: .16, deckColour: '#8d8a84', skirtColour: '#6d5a4e' }),
      pair(.25, 1.8, 1.05, 1.35, 'right'), sash(.61, .9, null, 1.25, 1.15, 'right'), sash(.857, .6, null, 1.2, .8, 'right')],
    planting: [{ ...bush(.44, .9, 1.5, '#4c7030', 1), kind: 'cone' }, bush(.97, 2, 2.4, '#4c7a30', 3)], entryWalk: P.walk(2.3, 9.6),
  }, 6119],
], [
  // White lap house, soft grey gable roof, dark sashes along the side lawn.
  [689965072, { wall: 'siding', wallColour: '#ededea', roofColour: '#8f8c8e', trim }, null, 4616],
]);
P = lot(-421.9, 1230.5, 1.61, 235.55, 235.55, 8.75);
picture(6119, 'Dickinson Street', [-413.25, 1224.59], [
  // Low cream lap garage under a brown ribbed-steel gable; its south-east corner is an open carport closed in with brown lattice.
  [971, {
    parts: [P(-5.8, 5.7, -3.9, 3.9, 2.05, 3.3, 'gable', 'v', roofed), ...rooms(P, 2.05, [-2.2, 5.7, -3.9, 3.9], [-5.8, -2.15, -3.9, .7])], style: steelRoof(siding('#d6c8ae', '#875f54', '#efece4'), .3),
    fit: { ...inside(base(.12)), streetDetails: [front(P, -5.7, -2.2, 3.8, (g, f) => { g.box(f, 0, 0, .14, 2.1, .04, .14, '#efece4').box(f, 1.75, 0, .1, 2.1, .04, .1, '#efece4').quad(f, .1, 1.2, f.L - .1, .08, .04, '#6b4f40', 'WOOD').quad(f, .1, .06, f.L - .1, .08, .04, '#6b4f40', 'WOOD');
      for (let u = .1; u < f.L - 1; u += .3) for (const s of [0, 1]) g.face([f.p(u + s * 1.1, .1, .03), f.p(u + s * 1.1 + .06, .1, .03), f.p(u + (1 - s) * 1.1 + .06, 1.24, .03), f.p(u + (1 - s) * 1.1, 1.24, .03)], '#6b4f40', 'WOOD', f.n); })] },
    add: [overhead(.62, 2.7, 1.9, 'front', '#efeeea'), man(.9, 'front', '#efeeea')],
  }, 5254],
]);

// ================================================= Locust Street at Jackson

P = lot(219.15, 1953.28, 1.57, 239.472, 239.34, 25.5);
const lifepoint = (u, y, w) => (g, f) => g.box(f, u, y, w, w * .29, .08, .08, '#f3f3f0').label(f, u + w * .3, y + w * .1, w * .68, w * .2, .1, 'LIFEPOINT', '#2c2c2f').label(f, u + w * .34, y + w * .015, w * .5, w * .09, .1, 'CHURCH', '#6b6b6e')
  .quad(f, u + w * .08, y + w * .05, w * .05, w * .18, .1, '#2c2c2f').quad(f, u + w * .13, y + w * .05, w * .12, w * .05, .1, '#2c2c2f').quad(f, u + w * .13, y + w * .16, w * .1, w * .07, .1, '#2c2c2f');
const arched = (face, u) => ({ ...glass(face, u, 1.15, .35, 2.1, '#a5553f'), style: 'arched', archRise: .5, frame: '#2f3033' });
picture(5256, 'Locust Street', [243.46, 1930.2], [
  // LifePoint Church: a big low brick hall under one tan hip, with grey-gabled porticoes on paired square columns to Locust Street and
  // over the drive on the north side; arched dark lights, white signboards and planters along the walk.
  [661384296, {
    kind: 'church', from: 'house', parts: [P(-18.1, 14.1, -16.7, 14.9, 3.7, 9, 'hip', 'u'), P(-11, -.4, 6, 14.9, 3.6, 7.6, 'gable', 'v'), P(-11.1, -.4, 14.3, 16.8, 3.6, 7.6, 'gable', 'v', open('#a9adab', 1, .34)), P(6, 14, -6, 5.6, 3.6, 8, 'gable', 'u'), P(13, 20, -6, 5.6, 3.6, 8, 'gable', 'u', open('#a9adab', 2, .34)), P(-20, -18.1, -14.4, 2, 3.4, 3.4, 'flat', 'v')],
    style: { ...brick('#a35c47', '#a4937f', '#b3b7b5'), wall2: { where: 'gables', material: 'siding', colour: '#aeb3b2' } },
    fit: { ...base(.12), wallEaves: 'split', blankFaces: ['front', 'back', 'left', 'right'], streetDetails: [front(P, -20, 20, 15.1, (g, f) => { lifepoint(27.7, 1.75, 2.7)(g, f); lifepoint(21, 1.75, 1.5)(g, f); for (const u of [20.9, 23.2, 25.5, 27.8]) g.box(f, u, 0, 1.3, .5, 1.9, .7, '#6b675f').box(f, u + .1, .5, 1.1, .3, 1.8, .5, '#8d9a4a', 'LEAF'); }),
      front(P, -20, 20, 16.8, (g, f) => { g.box(f, 14, 4.6, .8, 1.5, .06, .06, '#e9ebe9').box(f, 14.1, 4.75, .6, 1.2, .1, .06, '#3b4a63'); }),
      side(P, 'right', 12.95, 5.6, 15.1, (g, f) => { lifepoint(3.9, 1.75, 2.8)(g, f); g.box(f, 4.4, .42, 1.5, .08, .7, .45, '#8d8d88').box(f, 4.4, .5, 1.5, .4, .25, .06, '#8d8d88').box(f, 4.5, 0, .1, .42, .6, .4, '#8d8d88').box(f, 5.7, 0, .1, .42, .6, .4, '#8d8d88'); })] },
    add: [{ ...arched('front', .776), wallAt: P.world(6.4, 15.05) }, { ...arched('front', .926), wallAt: P.world(11.5, 15.1) }, { ...man(.532, 'front', '#3a3a3c', 1.8), double: true, glazedPanel: .1, wallAt: P.world(-1.9, 14.8) }, { ...arched('front', .359), wallAt: P.world(-7.8, 14.4) }, { ...arched('front', .147), wallAt: P.world(-15, 14.2) },
      { ...man(.08, 'right', '#ecece8'), glazedPanel: .4, wallAt: P.world(12.95, 12.7) }, { ...man(.526, 'right', '#3a3a3c', 1.8), double: true, glazedPanel: .1, wallAt: P.world(13.7, -1.6) }],
  }],
]);

// ================================================= Fair Street at Polk

P = lot(-299.71, 1325.11, 4.724, 237.07, 237.0, 16.75); Q = lot(-341.33, 1333.06, 3.115, 236.36, 236.32, 20.5);
// The hooded lights set in a shingled mansard: a brown-cheeked box with a white sash, u in metres from the left corner.
const mansardLight = u => (g, f) => g.box(f, u, 3.35, 1.05, 1.35, .3, 1.1, '#6d5a4e').quad(f, u + .1, 3.45, .85, 1.15, .32, '#e9ebeb').quad(f, u + .17, 3.52, .71, .47, .335, '#6f8296').quad(f, u + .17, 4.05, .71, .47, .335, '#6f8296');
picture(5258, 'Fair Street', [-319.93, 1309.26], [
  // Tan brick four-flat below a tall shingled mansard: four glazed storm doors beside aluminium-framed pairs, hooded lights in the slope.
  [202532801, {
    storeys: 2, parts: [P(-6.4, 6.4, -5.3, 5.3, 5.2, 5.2, 'flat', 'u')], style: brick('#ab876f', '#736255', '#8d7765'),
    fit: { ...base(.15), mansard: { height: 2.85, run: .9, overhang: .35, colour: '#736255', fasciaColour: '#7b6656' }, streetDetails: [front(P, -6.4, 6.4, 5.3, (g, f) => { for (const u of [6.6, 11]) mansardLight(u)(g, f); })] }, driveway: P.gravel(1, 6.4, 9),
    add: [framed(pair(.085, 1.6, 1, 1.1), '#a39c90'), ...[.205, .455, .8].map(u => ({ ...man(u, 'front', '#4d4a46', 1), glazedPanel: .08 })), framed(pair(.59, 1.7, 1, 1.1), '#a39c90'), framed(pair(.93, 1.6, 1, 1.1), '#a39c90'), stoop(.02, .98, 1.3, { concreteColour: '#cfc6b8' }), drain(.012), drain(.99)],
  }],
]);
picture(5259, 'Fair Street', [-319.93, 1309.26], [
  // Red-brown brick flats on two levels, umber gable roof: a gabled porch on cream posts at the entry, half-sunk lights below, one small
  // window in the north gable.
  [719181638, {
    storeys: 2, parts: [Q(-6.9, 7.1, -8.3, 8.3, 4.35, 7.1, 'gable', 'v')], style: brick('#a37059', '#79645f', '#6d5a55'), fit: base(.15),
    add: [...[2.75, .12].flatMap(y => [pair(.8, 1.6, y, y > 1 ? 1.3 : 1.05, 'right'), sash(.945, .9, null, y, y > 1 ? 1.3 : 1.05, 'right'), sash(.32, 1, null, y, y > 1 ? 1.3 : 1.05, 'right')]), sash(.43, 1, null, 2.85, 1.2, 'right'), sash(.43, 1, null, .15, .95, 'right'), { ...man(.59, 'right', '#7b4a40', .95), glazedPanel: .5 },
      { ...porch(.37, .66, 1.9, 'gable', 3, { roofRise: 1.15, gableSiding: true, postWidth: .16, colour: '#dcd3c0', concreteColour: '#c9b9a8' }), face: 'right' }, sash(.4, .7, null, 3, .95, 'back'), man(.2, 'back', '#c9c4bb'), ...[.2, .5, .8].flatMap(u => [2.75, .12].map(y => pair(u, 1.6, y, y > 1 ? 1.3 : 1.05, 'left')))],
  }],
]);

// ================================================= Fairlane Drive

P = lot(-2375.03, 1638.54, -2.3852, 223.75, 223.75, 18); Q = lot(-2413.96, 1663.97, .4710, 226.07, 226.07, 18.25);
picture(5260, 'Fairlane Drive', [-2404.87, 1642.86], [
  // Rose brick and charcoal board ranch, pale grey hip roof: tall dark window surrounds, a posted recess at the entry, white double garage door.
  [1978481557, {
    parts: [P(-10.4, 10.4, -6.05, 6.05, 3.8, 6.1, 'hip', 'u', roofed), ...rooms(P, 3.8, [-10.4, -2.2, -6.05, 6.05], [-2.2, 4.2, -6.05, 4.4], [4.2, 10.4, -6.05, 6.05])], style: siding('#4a4d52', '#b3b7ba', trim), fit: inside(P.raise(1.1, '#b9ab9c', 'concrete')), driveway: P.drive(6.4, 6.05, 5.2),
    add: [boards('front', 0, .4, -.1, 2.6, '#a8624e', 'brick'), ...['left', 'right'].map(f => boards(f, 0, 1, -.05, 2.6, '#4a4d52', 'siding', { vertical: true })), ...[.12, .315].flatMap(u => [boards('front', u - .036, u - .026, 0, 2.6, '#565a61', 'plain', { projection: .05 }), boards('front', u + .026, u + .036, 0, 2.6, '#565a61', 'plain', { projection: .05 }), framed(sash(u, .95, null, 1.05, 1.35), trim)]),
      porch(.4, .7, 1.6, 'none', 3, { surveyedSupports: true, postColour: '#565a61', colour: '#565a61', postWidth: .16, postTrim: false, steps: 0 }), sash(.46, .5, null, 1.2, .9), { ...door(.6, white, .4), sidelights: true }, overhead(.835, 4.7, 2.1), drain(.004), drain(.985)],
    planting: [bush(.55, .8, .4, '#7d9a4a', .7)],
  }],
]);
picture(5261, 'Fairlane Drive', [-2404.87, 1642.86], [
  // Umber brick ranch, charcoal roof with a hipped bay carried forward on braced white posts: ice-blue door between sidelights, five-light window,
  // white shutters.
  [1954144631, {
    extra: { front: .4710 }, parts: [Q(-13.8, 11.6, -4.2, 3.9, 3.1, 5.6, 'gable', 'u'), Q(-13.8, 2.2, -4.2, 5.3, 3.05, 6.4, 'hip', 'u', roofed), Q(3.4, 11.6, -9.4, -4.1, 3, 5, 'gable', 'v')], style: { ...brick('#80574a', '#5b5a5d', trim) }, fit: inside(base(.2, '#b9b5ab', 'concrete')),
    add: [{ ...door(.4, '#a9cdd6', .3), sidelights: true }, shut(grid(triple(.53, 2.7, .55, 1.6), [5, 1]), white), shut(sash(.645, .85, null, 1, 1.15), white), shut(sash(.82, .85, null, 1, 1.15), white), porch(.215, .612, 1.4, 'none', 4, { surveyedSupports: true, colour: trim, postWidth: .16, braces: true, steps: 0 }), sash(.27, .9, null, .9, 1.3), sash(.1, .9, null, .9, 1.3)],
  }],
], [
  // White lap ranch and gabled garage behind the crab apple.
  [1980290002, { wall: 'siding', wallColour: '#ecebe6', trim }],
]);

// ================================================= Third Street at Hillcrest

P = lot(-1004.77, 2152.90, 3.1759, 228.577, 228.73, 23.75); Q = lot(-1023.47, 2153.72, 3.123, 227.813, 227.96, 23.25);
picture(5262, '3rd Street', [-1020.9, 2179.65], [
  // Pale lap ranch, silver-grey gable roof: dark screened porch in the left corner, flaking garage door with four small lights.
  [1643944170, {
    extra: { front: 3.1759 }, style: siding('#dfe3e5', '#b3b4b3', trim), fit: base(.35, '#b5a594', 'block'),
    add: [framed(grid(glass('front', .125, 3.5, .7, 1.55, trim), [4, 2]), trim), framed(grid(glass('left', .8, 2, .7, 1.55, trim), [2, 2]), trim), door(.33, white, .5), pair(.5, 1.7, .9, 1.25), overhead(.84, 2.3, 2.05, 'front', '#ecebe4', { glazed: true }), vent(.5, 2.95, 'left', .4, .45), pair(.4, 1.5, .95, 1.2, 'left')],
    planting: [bush(.02, 2.4, 1.6, '#6d8a4a', 1), bush(.97, 2.4, 1.7, '#8aa35c', 1.4), bush(.7, 1.1, .7, '#4c5f34', .8), bush(.23, 1.2, .6, '#b9705c', .8)],
  }, 4986],
  // Slate-blue lap ranch, dove-brown hip roof: high slider lights in broad white casings, full-height glazing beside the white storm door,
  // a box hedge and an iron lamp post.
  [1602811860, {
    style: siding('#727980', '#aba39e', trim), fit: base(.25), driveway: Q.drive(6.4, 4.4, 5.4),
    add: [...[.19, .41].map(u => ({ ...sash(u, 1.95, null, 1.6, .7), layout: 'double-vertical', frame: trim })), door(.548, white, .3), framed(three(.683, 2.85, .3, 2), trim), overhead(.885, 2.4, 2.1, 'front', '#cfcac3'), stoop(.51, .6, 1, { concreteColour: '#a5a29c' }), drain(.99), Q.chimney(.4, -.6, 5.1, '#c9c6c0', .9, .7)],
    planting: [bush(.37, 1.1, .85, '#4c6a30', .8), bush(.41, 1.1, .85, '#4c6a30', .8)],
  }, 4642],
]);
picture(5263, '3rd Street', [-1020.9, 2179.65], [], [
  // Grey lap ranch, smoke-grey hip roof, brick stack; the railed deck stands at its left end.
  [1691447937, { wall: 'siding', wallColour: '#aab0b3', roofColour: '#8d898a', trim, chimney: 'brick' }],
]);

// ================================================= Southwest Drive

P = lot(-857.95, 2556.76, 4.8189, 225.7, 225.59, 22.25); Q = lot(-881.37, 2574.60, .0613, 225.53, 225.53, 27); S = lot(-905.64, 2556.59, 1.208, 226.26, 226.26, 23.5);
picture(5264, 'Southwest Drive', [-882.7, 2546.63], [
  // Slate-grey lap ranch, charcoal roof stepped down over the white carriage doors; black shutters, white panel door with four small lights.
  [440850216, {
    extra: { front: 4.8189 }, parts: [P(-2.6, 10.9, -4.5, 4.5, 3.75, 5.4, 'gable', 'u'), P(-10.9, -2.6, -4.5, 4.5, 3.4, 5, 'gable', 'u')], style: siding('#83888e', '#66686b', trim), fit: P.raise(.7), driveway: P.drive(-6.4, 4.5, 6),
    add: [overhead(.206, 5, 2.1, 'front', white, { glazed: true, floorOffset: -.25 }), shut(framed(grid(three(.5, 2.8, .85, 1.35), [2, 3]), trim), '#33363b'), door(.636, white, .6), shut(framed(three(.845, 2.4, .85, 1.3), trim), '#33363b'), stoop(.6, .67, 1), drain(.385)],
    planting: [{ ...bush(.41, 1.2, 1.7, '#4c5f34', 1.6), kind: 'cone' }, bush(.55, 1.3, 1.5, '#8aa35c', 3), bush(.72, 2, 1.9, '#5b7058', 3.4), bush(.99, 2.4, 2.4, '#5b7058', 3.4), bush(.46, 2.6, .6, '#7d9a4a', 2.4), bush(.6, 2.6, .5, '#a3a34a', 3)],
  }, 4740],
]);
picture(5265, 'Southwest Drive', [-882.7, 2546.63], [
  // Sage lap ranch, driftwood-grey roof: olive shutters, a long railed porch under the eave, twin sage garage doors with a row of lights.
  [325688532, {
    extra: { front: .0613 }, parts: [Q(-11.2, 11.3, -4.9, 4.8, 4.1, 6.3, 'gable', 'u', roofed), ...rooms(Q, 4.1, [-11.2, -3.8, -4.9, 4.8], [-3.8, 4.2, -2.6, 3.3], [4.2, 11.3, -2.6, 4.8])], style: siding('#bcc1ab', '#918d86', '#e3e3d6'), fit: inside(Q.raise(.85, '#b9b5a5', 'block')), driveway: Q.drive(7, 4.8, 6),
    add: [porch(.33, .685, 1.45, 'none', 3, { surveyedSupports: true, postColour: '#9a8c7e', colour: '#9a8c7e', postWidth: .13, postTrim: false, railing: true, steps: 0, deckColour: '#a39a8c' }), shut(pair(.105, 1.5, 1, 1.25), '#74776a'), shut(pair(.265, 1.5, 1, 1.25), '#74776a'), door(.43, '#5d4f48', .4), shut(three(.57, 2.4, .85, 1.3), '#74776a'), overhead(.775, 2.5, 2.1, 'front', '#c3c8b2', { glazed: true }), overhead(.905, 2.5, 2.1, 'front', '#c3c8b2', { glazed: true }), drain(.01)],
    planting: [bush(.12, 2.8, 1.7, '#4c6a30', 1.6), bush(.23, 2.8, 1.8, '#4c6a30', 1.6), bush(.32, 1.8, 1.5, '#5b7a38', 1.8)],
  }],
]);
picture(5266, 'Southwest Drive', [-882.7, 2546.63], [
  // Sand-coloured lap ranch, fawn roof: a front-gabled porch with white balusters and tall screens, wide white garage door, round box shrubs.
  [566104210, {
    parts: [S(-10.5, 4.4, -5.8, 2.7, 2.95, 4.7, 'gable', 'u'), S(3.6, 10.7, .5, 5.3, 2.9, 4.2, 'gable', 'u')], style: siding('#c3b19a', '#9b8b82', trim), fit: inside(base(.25)), driveway: S.drive(7.5, 5.3, 5.4),
    add: [overhead(.85, 4.7, 2.15), { kind: 'lantern', face: 'front', u: .72 }, { kind: 'lantern', face: 'front', u: .97 }, porch(.365, .675, 2.6, 'gable', 4, { roofRise: 1.5, gableSiding: true, colour: trim, postWidth: .17, railing: true, steps: 0 }), framed(three(.6, 2.4, .5, 1.75), trim), door(.49, '#6d5a4e', .5), pair(.41, 1.4, .85, 1.3), shut(sash(.15, .95, null, .9, 1.25), white), shut(sash(.29, .95, null, .9, 1.25), white), drain(.985)],
    planting: [bush(.45, 1.5, 1.1, '#5b7a34', 3.4), bush(.55, 1.7, 1.1, '#5b7a34', 3.4), bush(.67, 1.8, .7, '#b5b54a', 3.4), bush(.1, 2, .8, '#7d9a4a', 1.2)],
  }],
]);

// ================================================= Elm Street north of Polk

P = lot(362.97, 1896.02, 4.6617, 240.08, 239.93, 19.5); Q = lot(364.09, 1913.97, 4.712, 239.96, 239.99, 20.75); S = lot(369.05, 1949.70, 4.703, 240.248, 240.12, 25.5);
picture(5267, 'Elm Street', [339.58, 1918.69], [
  // White lap cottage behind the maple, buff hip roof: front porch on a buff stone pier, side sash and a wide window under a small south gable.
  [889786840, {
    extra: { front: 4.6617 }, parts: [P(-5.3, 5.3, -8, 5.8, 3.7, 6.5, 'hip', 'v'), P(1, 5.35, -6.4, -1.6, 3.6, 5.6, 'gable', 'u')], style: siding('#ecebe6', '#b7a493', trim), fit: inside(P.raise(.65, '#c3bfb5', 'block')), driveway: P.drive(7.4, -2, 2.8),
    add: [porch(.02, .98, 2.2, 'shed', 3, { roofRise: .5, colour: trim, postWidth: .34, postBase: { colour: '#b7a184', material: 'stone', width: .62, height: .95, toGrade: true }, railing: [0, .3], skirt: 'lattice', stepAt: .45 }), door(.45, white, .5), pair(.2, 1.5, .8, 1.35), pair(.76, 1.5, .8, 1.35), sash(.3, .85, null, .9, 1.4, 'right'), three(.74, 2.2, .85, 1.4, 'right'), sash(.5, .85, null, .9, 1.4, 'left')],
    planting: [bush(.12, 2.6, 1.3, '#7d9a4a', 3)],
  }],
  // Navy lap cottage: deep front porch behind red cedar boarding and slate piers, side steps, and a navy garage with a white door at the
  // end of the drive.
  [364011416, {
    parts: [Q(-7.7, 2.4, -11.7, 8.3, 3.7, 7, 'gable', 'v'), Q(2.2, 7.9, -11.7, -3.3, 2.6, 4.2, 'gable', 'v')], style: siding('#475778', '#7d7f84', trim), fit: { ...inside(Q.raise(.8, '#4a4d52', 'block')), streetDetails: [front(Q, -7.6, 2.3, 11.62, (g, f) => { for (let i = 0; i < 5; i++) g.box(f, .3, .92 + i * .19, 9.3, .17, .06, .1, i % 2 ? '#b9643f' : '#c26c45', 'WOOD'); })] }, driveway: Q.drive(5.1, -3.3, 3.4),
    add: [porch(.02, .645, 3.3, 'gable', 3, { roofRise: 2, gableSiding: true, postColour: '#a85a38', colour: trim, postWidth: .22, postTrim: false, postBase: { colour: '#474a50', material: 'stone', width: .6, height: 1.05, toGrade: true }, skirtColour: '#a85a38', deckColour: '#a86a4a', stepAt: .97, stepSide: 'right' }), door(.36, white, .5), pair(.16, 1.6, .7, 1.4), pair(.54, 1.5, .7, 1.4), { ...overhead(.82, 2.7, 2.2, 'front', white, { floorOffset: -.72 }), wallAt: Q.world(5.1, -3.3) }, sash(.25, .8, null, .9, 1.3, 'right'), sash(.5, .8, null, .9, 1.3, 'left')],
    planting: [bush(.88, 1.4, .8, '#c98a4a', 9)],
  }],
]);
picture(5268, 'Elm Street', [339.58, 1918.69], [
  // White lap church with a steep grey front gable: a round-headed window over a trim band, slim white spire, a gabled vestibule with a rose-red
  // door, tall dark side lights behind the hedge; the two-storey hall runs back to the left.
  [477793260, {
    maxDistance: 50, kind: 'church', from: 'civic', parts: [S(-13.6, 13.8, -14.7, -4.2, 5.5, 7.9, 'gable', 'u'), S(3.7, 11.45, -8, 14.8, 4.4, 9.4, 'gable', 'v'), S(5.6, 9.2, 14.7, 16.4, 2.9, 4.8, 'gable', 'v', { annex: true }), S(6.9, 8.3, 12.2, 13.6, 9.9, 13.6, 'spire', 'v', { stepWalls: true, roofColour: '#eeeeea' })],
    style: siding('#f0f0ec', '#959391', trim), fit: { ...base(.3, '#c9c6bf', 'block'), ...shop, noSign: true, signText: 'Grace Episcopal Church', signAt: { face: 'front', u0: .72, u1: .815, y0: 2.3, y1: 2.65, wallAt: S.world(7.4, 16.4), board: '#4a4d50', ink: '#e9e8e2' }, streetDetails: [front(S, 3.7, 11.45, 14.85, (g, f) => g.quad(f, 1.1, 5.75, 5.5, .22, .05, '#fbfbf8').quad(f, 2.2, 6.9, 3.3, .16, .05, '#fbfbf8')), front(S, 4.2, 5.4, 19, (g, f) => g.box(f, 0, .6, 1.2, 1.05, .04, .06, '#f3f3f0').box(f, -.06, 0, .06, 1.8, .05, .08, '#2f2f31').box(f, 1.2, 0, .06, 1.8, .05, .08, '#2f2f31'))] },
    add: [{ ...gableLight(.77, 1, 5.4, 1.4), archRise: .5, style: 'arched', frame: trim, wallAt: S.world(7.5, 14.8) }, { ...man(.767, 'front', '#d2606a', 1.1), wallAt: S.world(7.4, 16.4) }, ...[.12, .3, .48].map(t => ({ ...sash(1 - .02 - t * .8, .95, null, .9, 2.4, 'left') })), ...[.1, .28, .46].flatMap(u => [.9, 3.6].map(y => ({ ...sash(u, .95, null, y, 1.5), wallAt: S.world(-13.6 + 27.4 * u, -4.2) })))],
    planting: [...[.46, .53, .6].map(u => bush(u, 2, 1, '#3f5a2c', 1.4))],
  }],
]);

// ================================================= South Mitchell Avenue

P = lot(1351.54, 2829.94, 4.693, 230.79, 230.84, 9.25); Q = lot(1364.66, 2873.90, 4.693, 230.382, 230.38, 21.5);
picture(5269, 'South Mitchell Avenue', [1339.26, 2855.66], [
  // Pale steel shed at the lane, almost swallowed by scrub on its south side: one small dark-framed light.
  [813852517, {
    kind: 'shed', from: 'house', parts: [P(-3.5, 3.5, -4.8, 4.8, 3.95, 4.9, 'gable', 'u')], style: steel('#c6cdd2', '#dcdfe0', '#b3b8ba'), fit: base(.08),
    add: [framed({ ...sash(.25, .95, null, 2, .75), layout: 'double-vertical' }, '#4a4d4f')],
    planting: [{ ...bush(.15, 3.4, 2.6, '#5b7a34', 1.6), face: 'right' }, { ...bush(.45, 3.6, 3, '#6d8a34', 1.8), face: 'right' }, { ...bush(.8, 3.4, 2.7, '#5b7a34', 1.8), face: 'right' }, bush(.95, 2.2, 2.2, '#6d8a34', 1.2)],
  }],
]);
picture(5270, 'South Mitchell Avenue', [1339.26, 2855.66], [
  // Old barn under steep silver steel, weathered oxblood boards at the street end, a low white steel lean-to on the north side.
  [564075423, {
    kind: 'shed', from: 'house', parts: [Q(-1.4, 7, -10.9, 10.9, 3.3, 7, 'gable', 'v'), Q(-7.1, -1.4, .5, 10.9, 2.3, 3.4, 'shed', 'v', { eaves: [2.3, 3.4] })], style: { ...steel('#dfe5e8', '#e3e6e7', '#d9dcdc'), wall2: { where: 'gables', material: 'metal', colour: '#cdd2d4' } }, fit: { ...base(.08), wallEaves: 'split' },
    add: [boards('front', .41, 1, -.05, 3.2, '#75504a', 'siding', { vertical: true }), { ...boards('right', 0, 1, -.05, 3.2, '#75504a', 'siding', { vertical: true }) }],
    planting: [bush(.12, 3, 2.4, '#4c6a30', 1.4), bush(.62, 2.2, 1.9, '#6d8a4a', 1.4), bush(.9, 2.2, 1.7, '#6d8a4a', 1.4)],
  }],
]);

// ================================================= Industrial Road

P = lot(1067.45, 3489.00, 4.7, 228.629, 228.58, 20); Q = lot(1036.51, 3511.30, 4.7, 228.7, 228.5, 20); S = lot(994.51, 3514.89, 1.558, 229.733, 229.6, 15.25);
// A placard set on its corner, and the condenser beside it, on the plane of the front wall.
const placard = (u, y, r) => (g, f) => g.face([f.p(u - r, y, .06), f.p(u, y - r, .06), f.p(u + r, y, .06), f.p(u, y + r, .06)], '#cfd9e2', 'PLAIN', f.n);
picture(5272, 'Industrial Road', [1010.18, 3505.49], [
  // Dark green ribbed-steel workshop, white eave and corners: a tall open bay in a white frame beside a white door.
  [610630896, {
    extra: { workshop: null }, maxDistance: 64, parts: [P(-12.7, 12.7, -8.2, 8.2, 4.9, 6.1, 'gable', 'u')], style: steel('#456455', '#e6e8e6', '#eef0ee'), fit: { ...base(.08), blankFaces: ['front', 'back', 'left', 'right'], streetDetails: [front(P, -12.7, 12.7, 8.2, (g, f) => { placard(8.7, 1.85, .3)(g, f); g.box(f, 18.65, 0, .14, 4.8, .06, .06, '#eef0ee'); })] },
    add: [overhead(.525, 4.7, 4.2, 'front', '#3c3f41', { openDepth: 6, wide: true }), man(.383), man(.3, 'left')],
  }],
  // Blue ribbed-steel shop, gable to the road, broad white trim: one slider light, a placard and a condenser on the lawn side.
  [101678683, {
    parts: [Q(-7.8, 4.9, -14.9, 15, 3.8, 6.1, 'gable', 'v')], extra: { workshop: null, poly: [Q.world(-7.8, -14.9), Q.world(4.9, -14.9), Q.world(4.9, 15), Q.world(-7.8, 15)] },
    style: steel('#54809f', '#e3e6e8', '#eef0ee'), fit: { ...base(.08), blankFaces: ['front', 'back', 'left', 'right'], streetDetails: [front(Q, -7.8, 4.9, 15, (g, f) => { placard(6.45, 2.1, .3)(g, f); g.box(f, 2.5, .05, 1, 1, 1.4, .85, '#8f9391').box(f, 2.55, 1.05, .9, .05, 1.35, .75, '#55595a').box(f, 4.1, .7, .3, .5, .12, .12, '#aeb2b2'); })] },
    add: [framed({ ...sash(.85, 1.75, null, 1.75, .85), layout: 'double-vertical' }, '#e3e4e0'), man(.12, 'left'), glass('left', .691, 2.3, 1.15, .9, '#eef0ee', [2, 1]), glass('left', .84, 2.3, 1.15, .9, '#eef0ee', [2, 1])],
  }],
]);
picture(5273, 'Industrial Road', [1010.18, 3505.49], [
  // Long store in deep-ribbed white steel on a rusty sill: a single dark louvre low in the road wall.
  [3207643, {
    extra: { workshop: null }, parts: [S(-14, 14, -7.2, 7.1, 4.9, 5.7, 'gable', 'u')], style: steel('#e9e8e3', '#dcdeda', '#cfcfc8'), fit: { ...base(.15, '#6d5a4c'), blankFaces: ['front', 'back', 'left', 'right'], streetDetails: [front(S, -14, 14, 7.15, (g, f) => { g.box(f, 13, 1.35, 1.75, .95, .08, .08, '#33373b'); for (let i = 1; i < 6; i++) g.quad(f, 13.05, 1.35 + i * .155, 1.65, .04, .1, '#676d72'); })] },
  }],
]);

// ================================================= Belair Drive

P = lot(-2538.34, 1482.80, 3.0918, 229.07, 229.07, 19); Q = lot(-2597.27, 1484.76, 3.0918, 229.57, 229.57, 19.75);
picture(5274, 'Belair Drive', [-2506.99, 1502.75], [], [
  // Red-brown brick ranch behind the redbuds, white pair windows and a brick planter, weathered taupe roof.
  [2026331607, { wall: 'brick', wallColour: '#935f4c', roofColour: '#9c9086', trim }],
]);
picture(5275, 'Belair Drive', [-2506.99, 1502.75], [
  // Blue-grey ranch, slate hip roof, brown brick stack: white posts and balusters along the left half, white doors behind them.
  [1800942449, {
    parts: [P(-1.6, 10.95, -5.3, 5.3, 3.75, 6.2, 'hip', 'u', roofed), P(-10.95, -1.5, -5.3, 5.3, 3.7, 5.4, 'gable', 'u', roofed), ...rooms(P, 3.7, [-10.95, -.2, -5.3, 3.5], [-.2, 10.95, -5.3, 5.3])], style: siding('#868c92', '#85868a', trim), fit: inside(P.raise(.55, '#8b8f92', 'block')),
    add: [porch(.02, .49, 1.75, 'none', 4, { surveyedSupports: true, colour: trim, postWidth: .15, railing: [.38, 1], steps: 0, deckColour: '#b9b3a8' }), overhead(.2, 4.8, 2.1), triple(.445, 1.5, .85, 1.2), pair(.66, 1.6, .85, 1.3), sash(.945, .85, null, .85, 1.35), { ...sash(.22, 1.05, null, 1.55, .7, 'right'), layout: 'double-vertical' }, sash(.52, .8, null, 1.1, 1.1, 'right'), P.chimney(.8, -.8, 6.8, '#7d5b50', 1.6, .8)],
    planting: [bush(.26, 2.6, .7, '#a3703f', 2.8), bush(.6, 2, 1.5, '#8aa35c', 1.2), bush(.74, 2.4, 1.9, '#7d9a4a', 1.3), bush(.86, 2.4, 1.9, '#7d9a4a', 1.3)],
  }, 5276],
]);
picture(5276, 'Belair Drive', [-2588.41, 1506.98], [], [
  // White lap two-storey house, brown roof: garage doors at the left, red brick stack up the front.
  [1831152828, { wall: 'siding', wallColour: '#eeeeea', roofColour: '#8a7567', trim, garage: doors(2, 'left'), chimney: 'brick' }, null, 5275],
]);
picture(5277, 'Belair Drive', [-2588.41, 1506.98], [
  // Brown brick ranch, taupe roof stepping up along its length: bronze frames, a sage storm door on a sandstone step, clipped box shrubs.
  [1880137216, {
    parts: [Q(-12.3, 1, -4.5, 4.5, 3.55, 5.4, 'gable', 'u'), Q(1, 12.3, -4.6, 4.7, 3.6, 5.9, 'gable', 'u')], style: brick('#89594d', '#978374', '#5f4c42'), fit: base(.3), driveway: Q.drive(-9.8, 4.5, 5.6),
    add: [overhead(.12, 4.8, 2.1, 'front', '#cbbfa9'), pair(.375, 1.7, .75, 1.4), sash(.515, .75, null, 1.2, .95), { ...man(.615, 'front', '#cfd0b8', 1), glazedPanel: .06 }, sash(.71, .95, null, .75, 1.4), sash(.86, .95, null, .75, 1.4), stoop(.57, .66, 1.2, { concreteColour: '#c6b59b' }), { kind: 'lantern', face: 'front', u: .56 }],
    planting: [...[[.25, 2.6, .8], [.43, 1.7, .9], [.5, 1.4, .9], [.695, 1, .7], [.84, 1.2, .8]].map(([u, w, h]) => bush(u, w, h, '#4c6a30', 1)), bush(.77, 1.9, 1.5, '#b3a45c', 1.1)],
  }],
], [
  // Buff brick house beyond the parked cars, brown roof, pale shutters.
  [1812648543, { wall: 'brick', wallColour: '#c9a68c', roofColour: '#9a7d6e', trim, shutters: '#d9dfe2' }],
]);

// ================================================= Mack Street

P = lot(1608.35, 1835.39, -3.1514, 235.12, 235.12, 21.25); Q = lot(1608.22, 1887.91, -.0101, 236.07, 236.07, 25);
// Two alike maroon brick flats facing each other over the lot: one long taupe roof with a deep dark fascia, a shared porch cut under the
// eave on thin dark posts, dark doors between pairs of windows.
const mackFlats = (L, front, colour) => ({
  extra: { front }, parts: [L(-13.5, 13.5, -5.8, 5.8, 3, 4.7, 'gable', 'u', roofed), ...rooms(L, 3, [-13.5, -7.1, -5.8, 5.8], [-7.1, 8.2, -5.8, 4], [8.2, 13.5, -5.8, 5.8])], style: brick(colour, '#93867b', '#4a403c'), fit: inside(base(.15)), entryWalk: L.walk(2.6, 5.8),
  add: [porch(.237, .803, 1.75, 'none', 5, { surveyedSupports: true, postColour: '#4a403c', colour: '#4a403c', postWidth: .1, postTrim: false, steps: 0, concreteColour: '#cfc8bc' }), sash(.124, 1.1, null, .8, 1.3), ...[.29, .445, .555].map(u => pair(u, 1.8, .9, 1.2)), door(.368, '#3a3230', .5), door(.632, '#3a3230', .5), sash(.905, 1.1, null, .8, 1.3)],
});
picture(5278, 'Mack Street', [1600.03, 1859.43], [
  [2354523180, { ...mackFlats(P, -3.1514, '#875650'), planting: [bush(.02, 1.6, 1.4, '#8a5a44', 1.2), bush(.985, 1.6, 1.3, '#7d8a4a', 1.4)] }],
]);
picture(5279, 'Mack Street', [1600.03, 1859.43], [
  [2267017705, { ...mackFlats(Q, -.0101, '#96604f'), planting: [bush(.01, 1.3, 1.1, '#5b7048', 2.4)] }],
]);

// ================================================= Shagbark Drive

P = lot(2717.02, 3382.39, -2.7354, 225.21, 225.21, 25); Q = lot(2694.15, 3424.32, .2496, 223.18, 223.18, 16.25); S = lot(2683.53, 3364.55, -2.6966, 225.01, 225.01, 30.75);
picture(5280, 'Shagbark Drive', [2697.67, 3407.04], [
  // White lap ranch behind the pin oak, sun-bleached tan roof, deep teal shutters, a low brown deck at the entry, white double garage door.
  [2259745951, {
    extra: { front: -2.7354 }, parts: [P(-11.35, -3.9, -5, 3.7, 3.1, 4.6, 'gable', 'u'), P(-3.9, 10.8, -5, 5.2, 3.1, 4.9, 'gable', 'u')], style: siding('#eaebe8', '#b9a999', trim), fit: { ...base(.3), wallEaves: 'split' }, driveway: P.drive(8, 5.2, 5.4, 26),
    add: [shut(sash(.09, .95, null, .95, 1.2), '#46636f'), shut(sash(.26, .95, null, .95, 1.2), '#46636f'), door(.49, white, .6), triple(.62, 2.2, .85, 1.35), overhead(.875, 4.6, 2.1), stoop(.36, .56, 2.2, { concreteColour: '#8d6a50', deckColour: '#8d6a50' })],
  }],
]);
picture(5281, 'Shagbark Drive', [2697.67, 3407.04], [
  // Butter-yellow lap house, dove-brown roof: ribbed gable to the street with two paired windows in taupe shutters, corner porch with white
  // rails, a bed of hostas, a timber ramp at the side and a flagpole in the lawn.
  [2345475108, {
    extra: { front: .2496 }, parts: [Q(-2.6, 5.7, -8.3, 7.8, 3.25, 5.4, 'gable', 'v'), Q(-5.9, 0, -.6, 7.6, 3.2, 5.05, 'gable', 'u', { open: true }), Q(-5.9, -2.5, -.6, 4.7, 3.15, 3.15, 'flat', 'v')], style: siding('#ebe3c2', '#b4a69c', '#e4e0cf'), fit: { ...inside(Q.raise(.55, '#b9b4a4', 'block')), streetDetails: [front(Q, 2.6, 3.6, 11.4, (g, f) => {
      g.box(f, .46, 0, .08, 7.6, .04, .08, '#8d8a80').box(f, .43, 7.6, .14, .14, .07, .14, '#c9b46a');
      for (let i = 0; i < 7; i++) g.quad(f, .02 + i * .063, 5.2 + i * .05, .063, 1.9, .06, i % 2 ? '#f0efec' : '#b8323c');
      g.quad(f, .02, 6.5, .44, .85, .07, '#33406b');
    })] }, entryWalk: Q.walk(-4.3, 7.6, 1.1),
    add: [...[.48, .82].map(u => shut(framed(pair(u, 1.65, 1.05, 1.15), trim), '#979283')), vent(.64, 4.55, 'front', 1, .35), { ...door(.13, white, .3) }, porch(.01, .285, 3, 'none', 2, { surveyedSupports: true, colour: trim, postWidth: .15, railing: true, stepAt: .62 }), pair(.3, 1.5, .95, 1.15, 'right'),
      { ...porch(.36, .62, 1.6, 'none', 0, { railing: true, colour: '#8a5a44', deckColour: '#9a6a50' }), face: 'right' }],
    planting: [.36, .5, .64, .78, .92].map((u, i) => bush(u, 1.7, .55, i % 2 ? '#7da04a' : '#5b8a3a', .9)),
  }],
]);
picture(5282, 'Shagbark Drive', [2697.67, 3407.04], [
  // Sage lap ranch, sand-brown roof: a front gable with a broad window in spruce-green shutters, porch glazing in the angle, garage doors at the left.
  [2374772314, {
    maxDistance: 47, extra: { front: -2.6966 }, parts: [S(-8.8, -.5, -5.1, 6.3, 3.1, 4.6, 'gable', 'v'), S(-.6, 9.45, -5, 4.8, 3.1, 4.5, 'gable', 'u'), S(1.4, 6.4, -1, 4.8, 3.12, 4.5, 'gable', 'v')], style: siding('#c0ceae', '#b3a596', trim), fit: { ...base(.25), wallEaves: 'split' }, driveway: S.drive(-6.4, 6.3, 5),
    add: [overhead(.09, 2.6, 2.1, 'front', '#e4e2d6'), overhead(.29, 2.8, 2.1, 'front', '#e9e6dc'), framed(three(.515, 1.7, .95, 1.2), trim), shut(framed(pair(.695, 1.8, .85, 1.35), trim), '#46654f'), shut(sash(.9, .95, null, .95, 1.2), '#46654f'), vent(.695, 3.6, 'front', .9, .35)],
    planting: [bush(.7, 3.2, .4, '#8aa85a', .7)],
  }],
]);

// ================================================= West Calhoun Street

P = lot(-687.78, 1577.76, .0453, 227.48, 227.48, 17); Q = lot(-723.50, 1579.82, 6.1996, 227.68, 227.68, 18.25); S = lot(-748.11, 1577.04, 6.0815, 228.24, 227.94, 14.75);
picture(5283, 'West Calhoun Street', [-723.74, 1557.06], [
  // White lap ranch, slate hip roof: a small gabled porch on square white posts, wine-dark shutters, a white garage door in the west end.
  [823001546, {
    maxDistance: 45, extra: { front: .0453 }, parts: [P(-7.9, 7.9, -4.9, 4.9, 3.25, 5.5, 'hip', 'u')], style: siding('#e6e4dd', '#7c7d84', trim), fit: base(.25), driveway: P.gravel(6.4, 5.5, 4.4),
    add: [shut(sash(.235, .95, null, 1, 1.3), '#4d3a3e'), shut(sash(.54, .95, null, 1, 1.3), '#4d3a3e'), door(.685, '#4a4040', .6), shut(pair(.89, 1.7, 1, 1.25), '#4d3a3e'), porch(.13, .5, 1.6, 'gable', 3, { roofRise: .7, gableSiding: true, colour: trim, postWidth: .24, postTrim: false, steps: 0 }), overhead(.3, 2.6, 2.1, 'right'), sash(.7, .85, null, 1, 1.2, 'right')],
    planting: [{ ...bush(.85, 3.4, 2.6, '#5b7a34', 1.6), face: 'right' }],
  }],
]);
picture(5284, 'West Calhoun Street', [-723.74, 1557.06], [
  // Primrose lap cottage, putty-grey roof: porch gable in front of the main gable, round louvres in both, slender turned posts, lime-green door
  // up five concrete steps, white balusters over clipped yew.
  [1069334568, {
    extra: { front: 6.1996 }, parts: [Q(-4.5, 4.5, -1.5, 6.2, 3.9, 6.5, 'gable', 'v'), Q(-4.5, .8, -8.9, -1.4, 3.6, 5.6, 'gable', 'v')], style: siding('#efdfa6', '#978c84', trim), fit: inside(Q.raise(1, '#7d828b', 'block')), entryWalk: Q.walk(.6, 8.6, 1.3),
    add: [porch(.4, .98, 2.4, 'gable', 2, { roofRise: 1.35, gableSiding: true, colour: trim, postWidth: .14, railing: true, stepAt: .2, treadWidth: 1.9, concreteColour: '#8a8784' }), { ...man(.57, 'front', '#a5b23c', .92), glazedPanel: .12 }, pair(.78, 1.6, .75, 1.35), sash(.19, 1.1, null, .65, 1.6), vent(.5, 4, 'front', .45, .45), ...[.25, .55, .8].map(u => sash(u, .85, null, .8, 1.4, 'right')), ...[.25, .55, .8].map(u => sash(u, .85, null, .8, 1.4, 'left'))],
    planting: [bush(.78, 1.7, .9, '#46602c', 3.1), bush(.96, 1.6, 1.7, '#46602c', 3.4), bush(.1, 1.5, .8, '#5b7a3c', .9)],
  }],
  // White lap house and a half, umber hip roof sweeping out at the eaves: flat-topped dormers with three narrow lights to the street, a corner
  // porch cut under the eave.
  [61646681, {
    extra: { front: 6.0815 }, storeys: 1, parts: [S(-5.05, 5.1, -7.3, 7, 3.9, 7.6, 'hip', 'v', { ...roofed, ridgeEnds: [S.world(0, -1.6), S.world(0, 1.4)] }), ...rooms(S, 3.9, [-5.05, .5, -7.3, 4.8], [.5, 5.1, -2, 7]), S(.4, 3.4, -7.3, -1.9, 3.3, 3.3, 'flat', 'u'), S(-4.1, -1.2, -2.2, 1.6, 5.75, 5.75, 'flat', 'u')], style: siding('#e6e7ea', '#929191', trim), fit: { ...inside(S.raise(.55, '#b5b1a9', 'block')), streetDetails: [side(S, 'left', -4.12, -2.2, 1.6, (g, f) => { for (const u of [.55, 2.25]) g.box(f, u, 4.62, 1, 1.05, .05, .05, '#f0f0ee').quad(f, u + .08, 4.7, .84, .42, .06, '#5b6672').quad(f, u + .08, 5.17, .84, .42, .06, '#5b6672'); })] },
    add: [porch(.01, .545, 2.1, 'none', 2, { surveyedSupports: true, colour: trim, postWidth: .2, railing: [.3, 1], steps: 0, concreteColour: '#b9b5ad' }), door(.42, '#5d5a5c', .5), sash(.2, 1.1, null, .6, 1.6), framed(sash(.8, 1.3, null, .65, 1.7), trim), { kind: 'dormer', face: 'front', u: .5, style: 'shed', w: 4.2, wallHeight: 1.6, layout: 'triple-vertical', windowHeight: 1.25 }, three(.22, 2, .7, 1.6, 'left'), pair(.66, 1.5, .7, 1.6, 'left')],
  }],
]);

// ================================================= Jennings Place

P = lot(-943.44, 1936.76, 3.1219, 227.12, 227.13, 12.5);
picture(5285, 'Jennings Place', [-949.38, 1953.5], [
  // White shingle-sided cottage, silver hip roof: garage door with four lights over coursed stone, a railed porch on white posts before a big
  // small-paned window and stone surround, a white lean-to carport on the left.
  [490933071, {
    extra: { front: 3.1219 }, parts: [P(-5.3, 10.6, -5.5, 3.6, 3.1, 4.9, 'hip', 'u'), P(-10.6, -5.3, -3.6, 3.3, 2.3, 2.75, 'shed', 'v', { eaves: [2.3, 2.75], ...open(trim, 1, .12) })], style: siding('#eceeec', '#b3b4b3', trim), fit: inside(P.raise(.45, '#b9b5ab', 'block')), driveway: P.drive(-3.1, 3.6, 3),
    add: [overhead(.355, 2.4, 2.1, 'front', white, { glazed: true, floorOffset: -.35 }), wainscot('front', .25, .295, 1, '#b5a99a', 'stone'), wainscot('front', .415, .5, 1, '#b5a99a', 'stone'), boards('front', .515, .75, 0, 2.5, '#a8917c', 'stone'), grid(framed(glass('front', .59, 2.3, .55, 1.6, trim), trim), [4, 3]), door(.705, white, .5), porch(.5, .812, 2.1, 'shed', 3, { roofRise: .35, colour: trim, postWidth: .13, railing: true, stepAt: .06, steps: 2 }), shut(sash(.905, 1, null, .75, 1.35), '#aab0b5'), boards('left', .22, .98, 0, 2.2, '#dfe1df', 'siding', { vertical: true })],
    planting: [bush(.47, 1.4, .7, '#b98a5a', 1.4), bush(.58, 2, .6, '#a37a4a', 2.8), bush(.76, 1.8, 1.1, '#8a9a5a', 2.9), bush(.84, 1.2, .9, '#6d8a4a', 1.2)],
  }],
]);
picture(5287, 'Jennings Place', [-949.38, 1953.5], [], [
  // Tan lap ranch, slate-blue roof, dark brown trims and a small gable over the entry (2013).
  [1659757603, { wall: 'siding', wallColour: '#cbb491', roofColour: '#666d78', trim: '#6b5648', porch: 'portico' }],
]);

// ================================================= Jackson Street west

P = lot(-536.55, 1773.20, 6.262, 228.8, 228.8, 26.5);
picture(5288, 'Jackson Street', [-549.94, 1742.86], [
  // Powder-blue lap ranch, dark taupe roof: twin white garage doors, a railed timber deck before a many-paned window, high slider lights between
  // white shutters.
  [18003718, {
    parts: [P(-9.35, 2.5, -5.4, 5.3, 2.95, 5, 'gable', 'u'), P(2.4, 9.25, -2, 5.5, 2.95, 4.9, 'gable', 'u')], style: siding('#b9c9d6', '#8f857f', trim), fit: { ...base(.3), wallEaves: 'split' }, driveway: P.gravel(-7.4, 5.3, 5),
    add: [overhead(.125, 2.6, 2.1), overhead(.27, 2.6, 2.1), grid(framed(three(.48, 2.5, .7, 1.45), trim), [2, 3]), door(.6, '#4a5560', .5), porch(.25, .63, 2.6, 'none', 0, { railing: true, colour: '#7d5540', deckColour: '#8d6550', skirtColour: '#7d5540', stepAt: .95 }), ...[[.74, 1.85], [.935, 1.7]].map(([u, w]) => ({ ...shut(sash(u, w, null, 1.6, .6), white), layout: 'double-vertical' })), sash(.2, .7, null, 1.1, 1, 'right'), sash(.5, .7, null, 1.1, 1, 'right')],
  }],
], [
  // Cream lap house, fox-brown roof, a massive brick stack at the left gable, garage door at the right.
  [13929168, { wall: 'siding', wallColour: '#dfdacb', roofColour: '#a88670', trim, garage: doors(1, 'right'), chimney: 'brick' }, null, 4753],
]);
picture(5289, 'Jackson Street', [-549.94, 1742.86], [], [
  // White lap house among the maples, blue-grey roof.
  [298195262, { wall: 'siding', wallColour: '#e9eaea', roofColour: '#969ba6', trim }],
]);

// ================================================= North Locust Street

P = lot(263.05, 761.40, 4.7, 231.989, 231.99, 18.25);
picture(5291, 'Locust Street', [238.66, 748.6], [
  // Orange-red brick ranch, stone-grey hip roof: broad white garage door under a white panel, cream shutters, an iron-railed step at the door.
  [675, {
    style: brick('#b87c64', '#b0a398', trim), fit: base(.45, '#b9b0a4', 'concrete'), driveway: P.drive(-7.4, 5.1, 5.6),
    add: [overhead(.16, 5, 2.2, 'front', white, { floorOffset: -.2 }), boards('front', .042, .278, 2, 2.6, '#efefea', 'plain'), shut(framed(glass('front', .445, 2, .8, 1.4, trim), trim), '#dcd9c6'), door(.558, '#d9dcc6', .5), stoop(.53, .64, 1.1, { concreteColour: '#8d857c', railing: true, ...iron() }), shut(sash(.66, 1, null, .95, 1.1), '#dcd9c6'), shut(sash(.84, 1.1, null, .95, 1.1), '#dcd9c6'), sash(.96, .9, null, .95, 1.1), { kind: 'lantern', face: 'front', u: .525 }, drain(.004)],
    planting: [.7, .76, .82, .88, .94].map(u => bush(u, .9, .6, '#6d8a4a', 1.1)),
  }],
]);
picture(5290, 'Locust Street', [238.66, 748.6], [], [
  // White cottage deep in the trees: umber plank door over a few concrete steps.
  [658, { wall: 'siding', wallColour: '#eceeed', trim, door: '#6b4630' }],
]);


// ================================================= Burnam Road

P = lot(566.09, 463.00, 4.712, 239.67, 239.74, 21);
picture(5292, 'Burnam Road', [539.76, 476.82], [
  // Red brick ranch, taupe roof: white garage door at the left, three tall sashes in white panels under a white pediment, slider lights to the right.
  [11012, {
    parts: [P(-11.3, 11.3, -3.7, 7.1, 2.75, 4.9, 'gable', 'u'), P(-.9, 5.5, -7.2, -3.6, 2.7, 3.8, 'gable', 'v')], style: brick('#a4604a', '#a39788', trim, { wall2: { where: 'gables', material: 'siding', colour: white } }), fit: { ...base(.3), wallEaves: 'split' }, driveway: P.drive(-6.1, 7.1, 5.6),
    add: [P.chimney(-1.5, 1.2, 6.3, '#9c5642', 1.3, .8), overhead(.234, 4.6, 2.1), boards('front', .425, .572, .35, 2.2, '#efefea', 'plain'), ...[.452, .498, .544].map(u => framed(sash(u, .85, null, .45, 1.6), trim)), peak(.345, .605, 1.25, .45, { gableSiding: false, gableFill: true, gableColour: white, gableMaterial: 'siding' }), man(.645), stoop(.55, .68, 1.2, { concreteColour: '#b3a899' }), pair(.745, 1.9, 1.2, .8), pair(.92, 1.9, 1.2, .8),
      { kind: 'lantern', face: 'front', u: .62 }, drain(.955), sash(.28, .9, null, 1.1, 1, 'right')],
  }],
], [
]);
P = lot(563.83, 433.94, 4.712, 239.57, 239.57, 19);
picture(5995, 'Burnam Road', [540.34, 406.8], [
  // Slate-blue lap ranch under a pale grey hipped roof: a wide gabled porch on white posts stands out over the door, white overhead doors to its left.
  [11011, {
    parts: [P(-10.9, 10.9, -6.8, 4.9, 3.1, 5.5, 'hip', 'u'), P(-4.6, 2.1, 1, 7, 3.05, 4.75, 'gable', 'v', open(trim, 2, .16))], style: siding('#6d7a88', '#a9adb0', trim, { chimney: 'none' }), fit: base(.2),
    add: [overhead(.145, 4.6, 2.1, 'front', '#eeeeea'), ...[[.36, pair(.36, 1.5, .8, 1.35)], [.5, door(.5, '#eceae4', .5)]].map(([t, f]) => ({ ...f, wallAt: P.world(-10.9 + 21.8 * t, 4.9) })), sash(.73, 1, null, .9, 1.25), sash(.9, 1, null, .9, 1.25), P.chimney(4.5, -1, 6, '#8c5a48')],
    planting: [bush(.66, 1.3, .8, '#55703a', .8), bush(.76, 1.2, .7, '#55703a', .8), bush(.9, 1.2, .8, '#55703a', .8), bush(.7, 2.4, 2.2, '#8a3b35', 3.2)],
  }, 5293],
]);
picture(5293, 'Burnam Road', [539.76, 476.82], [], [
  // Pale taupe lap ranch, brown hip roof, dark brown shutters.
  [11013, { wall: 'siding', wallColour: '#cbc2b6', roofColour: '#94796c', trim, shutters: '#5a4238' }],
]);

// ================================================= McVey Street

P = lot(991.42, 792.32, 1.6007, 239.809, 239.88, 28);
Q = lot(997.08, 745.54, 6.276, 238.945, 239.06, 14.5);
picture(5295, 'McVey Street', [1021.07, 770.16], [
  // Pale lap ranch, rose-brown roof, plum shutters: a railed timber deck across the middle, box shrubs out on the lawn.
  [1062306863, {
    parts: [P(-8.6, 8.6, -4.9, 4.9, 3.4, 5.5, 'gable', 'u')], style: siding('#d9d2c8', '#a89088', trim), fit: { ...base(.65, '#a59c90', 'block'), wallEaves: 'split' }, extra: { front: 1.6007 },
    add: [...[[.055, 1], [.27, 1]].map(([u, w]) => shut(sash(u, w, null, .75, 1.35), '#6f5d78')), door(.4, '#eeeeea', .6), shut(three(.6, 2.9, .75, 1.35), '#6f5d78'), shut(pair(.86, 1.9, .75, 1.35), '#6f5d78'), porch(.24, .72, 2.4, 'none', 0, { railing: true, railPattern: 'horizontal', colour: '#7b6554', deckColour: '#8d7866', skirtColour: '#8d7866' }), lights('right', [.3], 1, .75, 1.3)].flat(),
    planting: [bush(.12, 4, 1.6, '#b9b04c', 2.6), bush(.47, 4.4, 1.6, '#5f7a49', 1.7), bush(.8, 2.2, 1, '#7c9a55', 1.6)],
  }],
], [
  // Olive-tan lap house behind the trees, faded red steel roof.
  [741716388, { wall: 'siding', wallColour: '#a89f82', roofColour: '#c9a19c', trim }, null, 5294],
]);
picture(5296, 'McVey Street', [1021.07, 770.16], [
  // Aqua lap cottage on a white skirt, grey roof: a flat-roofed white porch with a swing across the gable end facing the corner.
  [467894546, {
    parts: [Q(-5.9, 6.6, -4.9, 4.8, 3.3, 5.2, 'gable', 'u'), Q(6.5, 7.7, -1, 4, 2.6, 2.8, 'flat', 'u')], style: siding('#a9d2cc', '#98988f', trim), fit: inside(Q.raise(.6, '#e4e6e2', 'concrete')),
    add: [glass('back', .262, 1.5, 1.35, .7, trim, [2, 1]), framed(sash(.53, .75, null, .55, 1.55, 'back'), trim), framed(sash(.88, .85, null, .3, 1.75, 'back'), trim), framed(sash(.24, 1, null, .4, 1.7, 'left'), trim), door(.5, '#e9e9e4', .5, 'left'), framed(sash(.8, 1, null, .4, 1.7, 'left'), trim),
      ...on('left', porch(.02, .98, 2.2, 'shed', 4, { postWidth: .24, postTrim: false, steps: 2, stepAt: .7, roofRise: .25, deckColour: '#dcdcd6', skirtColour: '#dcdcd6' }))],
  }],
]);

// ================================================= Maple Street

P = lot(661.78, 854.64, 1.6231, 244.78, 244.73, 33.5);
Q = lot(670.50, 822.25, 1.568, 244.958, 245.2, 24.5);
picture(5297, 'Maple Street', [696.33, 835.63], [
  // Taupe two-door garage behind the lawn: broad white doors, round windows beside them.
  [392123528, {
    from: 'house', kind: 'garage', parts: [P(-6.4, 6.4, -4.5, 4.5, 2.9, 4.6, 'gable', 'u')], style: siding('#b9aca4', '#a7a29c', trim), fit: { ...base(.15), ...shop }, extra: { front: 1.6231 },
    driveway: { path: [P.world(22.5, 33.5), P.world(20, 12), P.world(8, 8), P.world(-.5, 7.6), P.world(-1, 4.6)], widths: [3.4, 3.2, 4.4, 5, 8], material: 'concrete' },
    add: [overhead(.29, 4.9, 2.2, 'front', '#e9e7e2'), overhead(.75, 3.6, 2.2, 'front', '#e9e7e2'), ...[.05, .95].map(u => ({ kind: 'window', face: 'front', u, w: .55, y: 1.55, h: .55, style: 'round-louvre' }))],
  }, 5298],
]);
picture(5298, 'Maple Street', [696.33, 835.63], [
  // Dark brick bungalow, grey roof sweeping down over a full porch: a broad white lap dormer with two sashes, brick piers under dark posts and rails.
  [780433749, {
    parts: [Q(-4.3, 4.3, -8.2, 8.3, 3.1, 8.2, 'gable', 'u'), Q(-3.9, 3.9, -5.2, 5.2, 6.75, 8.4, 'gable', 'u')], style: mainPorch(brick('#7a5145', '#9b9a96', trim, { wall2: { where: 'gables', material: 'siding', colour: white } })), fit: inside(Q.raise(.65, '#b5ada2', 'block')),
    add: [boards('front', .045, .955, 3.9, 6.2, '#e9e9e6', 'siding', { wallAt: Q.world(0, 5.2) }), ...[.28, .72].map(u => ({ ...framed(sash(u, 1.1, null, 4.15, 1.35), trim), wallAt: Q.world(-4.3 + u * 8.6, 5.2) })),
      under(.02, .98, 2.7, 3, { postColour: '#6b4a3e', colour: '#5c453b', postWidth: .14, postTrim: false, postBase: { colour: '#7a5145', material: 'brick', width: .62, height: .85, toGrade: true }, railing: true, steps: 3, stepAt: .56, deckColour: '#a9a197' }),
      framed(sash(.24, 1, null, .55, 1.45), trim), door(.48, '#e4e1d8', .55), framed(sash(.76, 1, null, .55, 1.45), trim), boards('left', 0, .26, -.5, 3.4, '#e6e6e3', 'siding'), sash(.12, .8, null, .9, 1.2, 'left'), sash(.5, .7, null, 1.4, .8, 'left'), sash(.7, .7, null, 1.4, .8, 'left')],
    entryWalk: Q.walk(.5, 11.2), planting: [.14, .38, .74, .94].map((u, i) => bush(u, 1.2, .8, i % 2 ? '#a3a060' : '#6f8a4d', 1.4)),
  }],
], [
  // Red brick ranch, tan roof with white gables, dark shutters; a hedge along the front.
  [168794930, { wall: 'brick', wallColour: '#a9563f', roofColour: '#b0a18e', trim, wall2: { where: 'gables', material: 'siding', colour: white }, shutters: '#3d3a38', porch: 'portico' }],
]);

// ================================================= Clay Street west

P = lot(-915.95, 1884.53, 6.3187, 229.138, 229.21, 27.5);
picture(5299, 'Clay Street', [-919.92, 1852.4], [
  // Grey-taupe Cape Cod (2013), dark shingles: two tan gabled dormers, black shutters on tall white sashes, a white surround with side lights,
  // the garage wing with its cream-cased door at the right.
  [837373897, {
    parts: [P(-8.2, 2.9, -1.1, 10.3, 2.95, 6.7, 'gable', 'u'), P(-12.8, -8.1, -4.9, 7, 2.55, 4.7, 'gable', 'u'), P(2.8, 4.5, -1.1, 5.5, 2.5, 4.4, 'gable', 'u'), P(4.4, 13, -3.6, 6.5, 2.7, 6.3, 'gable', 'u'), P(-8.15, -3.3, -10.2, -1, 2.6, 4.2, 'gable', 'v')],
    style: siding('#99948a', '#74736b', '#e9e7df'), fit: { ...inside(P.raise(.35, '#8d867c', 'concrete')), streetDetails: [front(P, -2.4, -1.4, 4, stackOf('#7d4e42', 5.6, 7.9))] }, extra: { front: 6.3187 }, driveway: P.drive(8.7, 6.5, 5.6),
    add: [...[.205, .28, .468, .54].map(u => shut(framed(sash(u, 1.05, null, .45, 1.6), '#eceae2'), '#262a2e')), door(.375, '#23272b', .5, 'front', { surround: '#eceae2' }), ...[.349, .401].map(u => glass('front', u, .22, .5, 1.5, '#eceae2', [1, 4])), stoop(.335, .415, 1.1, { concreteColour: '#8f5a4c', steps: 2 }),
      ...[.24, .51].map(u => ({ kind: 'dormer', face: 'front', u, w: 1.8, style: 'gable', wallHeight: 1.45, rise: .9, windowHeight: 1.1, colour: '#b5a684' })), shut(framed(pair(.09, 1.5, .65, 1.2), '#eceae2'), '#262a2e'), sash(.64, .8, null, .6, 1.3),
      boards('front', .72, .955, -.3, 2.25, '#e3dfd1', 'plain'), overhead(.8375, 5.4, 2.1, 'front', '#8f887a', { floorOffset: -.3 }), ...[.335, .415].map(u => ({ kind: 'lantern', face: 'front', u }))],
    planting: [bush(.235, .9, .7, '#3f5236', 3.6), bush(.505, .9, .7, '#3f5236', 3.6), bush(.09, .9, 1.1, '#4b5a3b', 3), bush(.665, 1.6, 1.3, '#b07a78', 2.6)],
  }],
]);

// ================================================= First Street

P = lot(223.18, 2388.65, 4.686, 237.294, 237.27, 15.5);
picture(5303, '1st Street', [249.25, 2355.32], [
  // Barn-red ribbed steel shop, faded red roof, broad white corner boards: white man door in the long wall, a lower wing running back.
  [732743013, {
    maxDistance: 50, from: 'house', kind: 'industrial', parts: [P(-2.2, 5.2, -15.1, -4.3, 4, 5.3, 'gable', 'v'), P(-2.4, 5.1, -4.4, 15.1, 3.2, 4.3, 'gable', 'v'), P(-5.5, -2.3, 9.4, 15, 3, 3.3, 'flat', 'u')], style: steel('#a94b43', '#c98d86', '#e9e8e5'), fit: { ...inside(base(.15)), ...shop },
    add: [man(.27, 'left', '#e6e8e8'), glass('back', .22, 1, 1.1, .7, '#e6e8e8', [2, 1]), ...['back', 'left'].flatMap(face => face === 'back' ? [boards(face, .006, .036, 0, 4.1, '#e9e8e5', 'plain'), boards(face, .718, .749, 0, 4.1, '#e9e8e5', 'plain')] : [boards(face, .002, .014, 0, 4.1, '#e9e8e5', 'plain'), boards(face, .342, .354, 0, 4.1, '#e9e8e5', 'plain')])],
  }],
]);

// ================================================= Ryan Lane

P = lot(1071.37, 2977.22, 6.265, 235.386, 235.42, 9.25);
Q = lot(1056.10, 3000.23, 6.265, 235.157, 235.02, 32);
S = lot(1002.65, 2920.24, 3.123, 235.882, 235.76, 41.75);
picture(5304, 'Ryan Lane', [1047.0, 2964.57], [
  // Cream ribbed steel shop (2013) with salmon trims and a white roof: overhead door in the gable end, blank long wall.
  [284215827, {
    from: 'house', kind: 'garage', parts: [P(-8.5, 8.5, -4.7, 4.8, 2.95, 4.7, 'gable', 'u')], style: steel('#d5cfbe', '#e9e9e7', '#b87a6e'), fit: { ...base(.12), ...shop },
    add: [overhead(.5, 2.9, 2.5, 'right', '#eeeeea'), boards('right', .002, .02, 0, 3, '#b87a6e', 'plain'), boards('right', .98, .998, 0, 3, '#b87a6e', 'plain'), vent(.5, 3.55, 'right', .3, .3, '#8b8a84')],
  }],
  // Long cream ribbed steel works: a tall roll-up door inside a rust-red gantry frame, a white lean-to store beside it.
  [422961434, {
    maxDistance: 45, parts: [Q(-32.5, 32.4, -12.2, 12.2, 5, 7, 'gable', 'u')], style: steel('#cfcabb', '#d9d9d6', '#8a7564'), fit: { ...base(.12), ...shop, noSign: true, streetDetails: [front(Q, .5, 9.9, 11.95, (g, f) => {
      g.box(f, 0, 0, .3, 5.4, 1.2, .3, '#8a4a3c').box(f, 3.95, 0, .3, 5.4, 1.2, .3, '#8a4a3c').box(f, 0, 5, 4.25, .45, 1.22, .34, '#8a4a3c').quad(f, 1.7, 5.03, .8, .38, 1.24, '#c7a348');
      g.box(f, 5, 0, 4.3, 2.75, 2.6, 2.6, '#e6e7e6', 'METAL').box(f, 4.85, 2.75, 4.6, .14, 2.85, 2.85, '#f1f1ef').box(f, 5.9, .1, .9, 2.15, 2.64, .04, '#d5d6d5').box(f, 6.85, .1, .9, 2.15, 2.64, .04, '#d5d6d5');
    })] },
    add: [overhead(.541, 3.1, 4.1, 'front', '#cbc7ba', { panels: true }), man(.385, 'front', '#d5d0c2'), glass('front', .59, .9, 1.2, 1, '#8d877a')],
  }],
]);
picture(5305, 'Ryan Lane', [1047.0, 2964.57], [
  // Horton Auto Repair at the lane bend (2013, 5858): pale blue-grey ribbed steel, the red lettering and a dark board over a plain door, two small windows, the tall
  // open bay right of the middle, a dark sliding door at the far end of the side wall.
  [926663158, {
    extra: { workshop: null }, maxDistance: 68, parts: [S(-9.5, 9.6, -11.8, 11.8, 5.1, 7.9, 'gable', 'v')], style: steel('#b9c2cd', '#d9dcdf', '#a7afb8'), fit: { ...base(.15), ...shop, streetDetails: [front(S, -9.5, 9.6, 11.82, (g, f) => {
      g.quad(f, 6.35, 3.02, 2.75, .8, .02, '#cbced2').label(f, 6.75, 3.42, 1.95, .36, .04, 'HORTON', '#8c3b35').label(f, 6.42, 3.04, 2.6, .34, .04, 'AUTO REPAIR', '#8c3b35').box(f, 6.15, 2.5, 3.15, .45, .05, .05, '#33363d');
      g.quad(f, 3.75, 5.25, .85, .9, .02, '#8f979f').quad(f, 3.8, 5.3, .75, .8, .03, '#b9c2cd', 'METAL'); }, { at: null })] },
    add: [overhead(.63, 4.3, 4.3, 'front', '#2b2d30'), glass('front', .075, .6, 1.6, .45, '#e3e6e8', [2, 1]), glass('front', .272, 1.8, 1.15, .9, '#5a5f66', [2, 1]), man(.425, 'front', '#c4ccd4'), overhead(.93, 2.4, 3.6, 'right', '#54555a')],
  }],
]);

// ================================================= Waples Street and Third Street west

P = lot(-530.87, 2129.34, 3.7583, 232.003, 232.05, 36.75);
Q = lot(-61.48, 2638.47, 3.132, 230.232, 230.08, 32.75);
S = lot(-23.5, 2661.28, 3.132, null, 231.4, 9);
picture(5307, 'Waples Street', [-7.68, 2673.3], [
  // White ribbed steel store beside the lane on a tan concrete base wall, no openings toward the street.
  [246911111, {
    from: 'house', kind: 'industrial', parts: [S(-8, 8, -4.5, 4.5, 3.7, 4.6, 'gable', 'u')], style: steel('#dfe3e8', '#eceeef', '#e9eaea'), fit: { ...base(.1), ...shop, noSign: true }, add: ['front', 'right', 'left', 'back'].map(f => boards(f, 0, 1, -.05, 1.35, '#c2b5a0', 'concrete')),
  }],
  // The red-brown brick works behind it, flat roof. From Waterworks Road (5829) its west side is brick only at the two ends: white-painted block
  // between them, a grey-white bay with a white overhead door, windows bricked up.
  [851218123, {
    extra: { workshop: null }, maxDistance: 75, style: brick('#a56d5b', '#9a9793', '#c9bfae'), fit: { ...base(.1), ...shop, noSign: true, streetDetails: [side(Q, 'left', -15.4, -5.6, 14.3, (g, f) => g.quad(f, 0, 0, 11.6, 4.35, .04, '#d5d3cc', 'BLOCK').quad(f, 11.6, 0, 8.3, 4.35, .04, '#c4c4c0', 'BLOCK').box(f, 15.6, 0, 3.6, 3.3, .08, .05, '#e9e9e6'), { near: false }), side(Q, 'left', -8.3, -8.8, -5.7, (g, f) => g.quad(f, 0, 0, f.L, 4.35, .04, '#c9c9c4', 'BLOCK'), { near: false }),
      side(Q, 'left', -15.4, -5.6, 14.3, (g, f) => { g.quad(f, 2.4, 1.2, 2.4, 1.5, .06, '#b9b0a8').quad(f, 6.6, 1.2, 2, 1.5, .06, '#b9b0a8').quad(f, 15.75, 0, 3.3, 3.15, .1, '#f0f0ee', 'SECTIONAL_GARAGE'); for (let i = 0; i < 3; i++) g.quad(f, 16 + i * 1.05, 1.75, .65, .3, .12, '#30353a'); })] }, add: [overhead(.2, 3.4, 3.2, 'right', '#d9d6cc'), glass('right', .45, 2.4, 1.1, 1.3, '#5f666b', [3, 2]), glass('right', .7, 2.4, 1.1, 1.3, '#5f666b', [3, 2])],
  }],
], [
  // White steel shed across the lane, brown edge trims, a white overhead door in the gable end.
  [573167149, { wall: 'metal', wallColour: '#e0e7ec', roofColour: '#b5b3a4', trim: '#77705c', garage: doors(1) }, { kind: 'garage', from: 'shed' }],
]);
picture(5308, '3rd Street', [-546.38, 2169.18], [
  // Grace Family Fellowship: red-brown brick chapel wing end-on to the lawn, a round blue cross window high in its blank gable, grey steel-edged
  // roofs, the long low hall behind and a brick-piered canopy at the right.
  [921328566, {
    maxDistance: 50, from: 'house', kind: 'church', parts: [P(-19.1, 10.5, -8.8, 4.5, 3.2, 4.9, 'gable', 'u'), P(-.3, 10.5, 4.4, 14.9, 3.25, 4.9, 'gable', 'v'), P(-.3, 10.5, -16.6, -8.7, 3.1, 4.6, 'gable', 'v')],
    style: brick('#ac7a60', '#9a9da1', '#e3e4e2'), fit: { ...inside(base(.3, '#b8b0a2', 'concrete')), ...shop, streetDetails: [
      front(P, -.3, 10.5, 14.92, (g, f) => { disc(g, f, 5.4, 3.05, .62, .04, '#dfe3e4'); disc(g, f, 5.4, 3.05, .5, .06, '#4a7389'); g.quad(f, 5.36, 2.74, .08, .62, .08, '#e9ecec').quad(f, 5.2, 3.08, .4, .08, .08, '#e9ecec'); }),
      front(P, 10.5, 17, 1.4, (g, f) => { g.box(f, 0, 3, 6.5, .35, 0, 4.8, '#dfe0de', 'PLAIN', { bottom: true }).box(f, 5.5, 0, .6, 3, -.2, .6, '#ac7a60', 'BRICK').box(f, 5.5, 0, .6, 3, -4, .6, '#ac7a60', 'BRICK').box(f, .4, 0, .14, 3, -.2, .14, '#e3e4e2'); }),
    ] }, extra: { front: 3.7583 },
    add: [...[-17.5, -14.5, -11.5, -8.5, -4].map(u => ({ ...pair((u + 19.1) / 29.6, 1.8, .9, 1.3), wallAt: P.world(u, 4.5) })), { ...man(.59, 'front', '#d9dad6'), wallAt: P.world(-1.64, 4.5) }],
    planting: [bush(.97, 1, 1, '#8a4a4a', 1.2)],
  }],
]);
empty(166074153, 5309, 'open mown field beyond the parking circle, trees only', [-522.8, 2230.1]);
empty(865462886, 5309, 'kerb and lawn at the edge of the parking circle', [-529.6, 2193]);

// ================================================= Harvester Road

P = lot(962.66, 3171.97, 4.712, 233.883, 233.84, 33);
Q = lot(869.65, 3103.94, 1.57, 232.538, 232.29, 20);
picture(5311, 'Harvester Road', [926.3, 3114.61], [
  // Two low tan ribbed steel gables side by side, brown edge trims: dark open bay in the first, a white overhead door in the second.
  [658996141, {
    extra: { workshop: null }, maxDistance: 75, parts: [P(-26.4, -1.9, -15.3, 15.2, 5, 6.1, 'gable', 'v'), P(-2, 26.5, -15.3, 15.2, 5, 6.3, 'gable', 'v')], style: steel('#c9c5aa', '#dcdcd8', '#7a5f50'), fit: { ...inside(base(.12)), ...shop },
    add: [overhead(.375, 3.2, 4, 'front', '#34343a'), man(.33, 'front', '#d9d4c4'), overhead(.665, 3, 3.6, 'front', '#eeeeea'), man(.755, 'front', '#eeeeea'), overhead(.86, 3.2, 3.6, 'front', '#eeeeea')],
  }],
]);
picture(5312, 'Harvester Road', [926.3, 3114.61], [
  // Long tan ribbed steel plant wall: a downpipe at every bay, a galvanised vent hood and one floodlight, no openings toward the road.
  [660151446, {
    extra: { workshop: null }, maxDistance: 75, style: steel('#c8bca6', '#d6d3ca', '#d3cabb'), fit: { ...base(.12), ...shop, streetDetails: [front(Q, -54.4, 8.4, 40.55, (g, f) => { for (let u = 9; u < 62; u += 9.3) g.box(f, u, 0, .14, 5.65, .12, .12, '#cfc5b4').box(f, u - .02, .05, .18, .16, 1.9, 1.8, '#e4e2dc'); g.box(f, 50.3, 2.85, 2.5, 2.1, .75, .75, '#b9c1c6', 'METAL').box(f, 46.4, 4.9, .5, .3, .3, .3, '#55565a'); })] }, add: [],
  }],
]);

export const dec21cRoute6Pass = photoPass({ name: 'Route 6 homes (round five)', homes, light, gone });
