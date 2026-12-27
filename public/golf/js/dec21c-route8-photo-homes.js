// Round five: buildings along capture route 8, matched to the 2026 street pictures, one by one.
import { group, frame as wall } from './north-washington-fronts.js';
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, stack, shrub, wainscot, frame,
  at, sash, door, drain, porch, bush, bed, fence } from './photo-kit.js';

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
// Pieces that reach the ground go on down half a metre, so none hangs clear where the lot falls away.
const footed = data => ({ ...data, faces: data.faces.map(([points, ...paint]) => [points.some(p => p[1] > .06) ? points.map(([x, y, z]) => [x, y > .06 ? y : y - .5, z]) : points, ...paint]) });
// Posts under an open-sided roof section, [u, v] each, between two heights above the ground.
const posts = (L, points, y0, y1, colour = trim, w = .15) => {
  const g = group({ near: true, at: L.stand(...points[0]) });
  for (const p of points) { const [x, z] = L.world(...p); g.post(x, z, w, y0, y1, colour); }
  return footed(g.data());
};
// A front wall that steps back for only part of its length: the roof sections stand open and these rooms, flat-topped just below the
// eave, carry the walls ([u0, u1, v0, v1] each).
const rooms = (L, eave, ...spans) => spans.map(([u0, u1, v0, v1]) => L(u0, u1, v0, v1, eave - .27, eave - .27, 'flat', 'u'));
const roofed = { open: true };
const steel = (wallColour, roofColour, colour = trim, extra) => ({ ...steelRoof(siding(wallColour, roofColour, colour, extra)), wall: 'metal' });
// A building's own frame (photo-kit frame) with its mapped ground level and the road edge in front of it: roof heights count
// from that ground; raise() sets the floor above it; drive() and gravel() run from the road at u1 straight in to u, v; walk() runs out from the door.
function lot(cx, cz, F, ground, road, level) {
  const section = frame(cx, cz, F, ground), world = at(cx, cz, F);
  const reach = [0, 0, 0, 0], part = (...args) => { args.slice(0, 4).forEach((m, i) => { reach[i] = i % 2 ? Math.max(reach[i], m) : Math.min(reach[i], m); }); return { ...section(...args), heading: 'compass', continuous: true }; };
  // Where a hand-drawn piece takes its height from: beside the walls a spot at the mapped ground level, out in the yard its own.
  const stand = (u, v) => level && u > reach[0] - 1.6 && u < reach[1] + 1.6 && v > reach[2] - 1.6 && v < reach[3] + 1.6 ? level : world(u, v);
  const strip = (width, material, end, inward) => (u, v, w = width, to = road - end, u1 = u) => {
    const path = [[u, v], [(u + u1) / 2, (v + to) / 2], [u1, to]].map(p => world(...p));
    return { path: inward ? path.reverse() : path, widths: [w, w, w], material };
  };
  return Object.assign(part, { world, stand, ground, outline: (...points) => ({ poly: points.map(p => world(...p)) }), raise: (h, colour, material) => ({ ...base(h, colour, material), floor: +(ground + h).toFixed(2) }),
    chimney: (u, v, height, ...rest) => stack(world(u, v), ground, height, ...rest),
    walk: strip(1.1, 'concrete', .3), drive: strip(3.2, 'concrete', 0, true), gravel: strip(3, 'gravel', 0, true) });
}
// An open flat cover on posts at height h over the lot's ground: a carport or a patio roof, inside or beside the mapped outline.
const cover = (L, u0, u1, v0, v1, h, roofColour = '#dfe1df', supports = [[u0 + .12, v1 - .12], [u1 - .12, v1 - .12], [u1 - .12, v0 + .12], [u0 + .12, v0 + .12]], options) => ({ kind: 'awning', roofColour, roofMaterial: 'metal', trim,
  poly: [[u0, v1], [u1, v1], [u1, v0], [u0, v0]].map(p => L.world(...p)), plane: { origin: L.world((u0 + u1) / 2, (v0 + v1) / 2), elevation: +(L.ground + h).toFixed(2), gradient: [0, 0] }, supports: supports.map(p => L.world(...p)), ...options });
// Extra flat pieces standing d metres off the plane at v (front), measured in metres from u0 and up from the ground at that
// line's middle; `fill` adds boxes, panels and lettering to the drawing group.
const front = (L, u0, u1, v, fill, options) => {
  const f = wall(L.world(u0, v), L.world(u1, v)), g = group({ near: true, at: L.stand((u0 + u1) / 2, v), ...options });
  fill(g, f);
  return footed(g.data());
};
// The same along an end wall: side 'right' or 'left', the wall at u, from v0 (back) to v1 (front).
const side = (L, which, u, v0, v1, fill, options) => {
  const [a, b] = which === 'right' ? [v1, v0] : [v0, v1], f = wall(L.world(u, a), L.world(u, b)), g = group({ near: true, at: L.stand(u, (v0 + v1) / 2), ...options });
  fill(g, f);
  return footed(g.data());
};
// A flat disc or sector of a sign on a wall plane.
const disc = (g, f, u, y, r, d, colour, from = 0, to = 2 * Math.PI, n = 20) => {
  const arc = Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n);
  return g.face([...(to - from < 6.2 ? [f.p(u, y, d)] : []), ...arc.slice(0, to - from < 6.2 ? n + 1 : n).map(a => f.p(u + r * Math.cos(a), y + r * Math.sin(a), d))], colour, 'PLAIN', f.n);
};
// A gable triangle in another material on either of those walls, heights above the ground there.
const peakFace = (y0, y1, colour, mat = 'SIDING') => (g, f) => g.face([f.p(0, y0, .05), f.p(f.L, y0, .05), f.p(f.L / 2, y1, .05)], colour, mat, f.n);
// Routes 9 and 10 are written with the same helpers.
export { white, trim, none, plain, doors, triple, pair, three, glass, shut, framed, on, boards, under, mainPorch, peak, stoop, iron, shop, inside, posts, rooms, roofed, steel, lot, cover, front, side, disc, peakFace };
let P, Q, S, U;

// ================================================= Elm Street and the alley behind John F Kennedy Avenue

P = lot(314.23, 1253.7, 1.5419, 242.98, 21.75, [314.2, 1253.7]);
U = lot(295.16, 1255.24, -.0242, 242.98, 40.75, [296, 1255.7]);
picture(5387, 'John F Kennedy Avenue', [298.96, 1232.37], [
  // Tall blue-grey Victorian seen from its north side: a two-storey gabled wing with green fish-scale shingles round an
  // arched attic light, long paired sashes, a one-storey lean-to at the back, and a white-railed porch to Elm Street.
  [739266922, {
    extra: { front: 1.5419 }, storeys: 2, parts: [P(-5.7, 1.2, -4.1, 5.3, 6.9, 9.5, 'gable', 'v'), P(.4, 5.7, -4.1, .3, 6.9, 9.4, 'gable', 'u'), P(-5.7, .9, -7.7, -4, 3.1, 4.2, 'gable', 'u'), P(1.1, 5.7, .2, 7.5, 2.95, 3.5, 'hip', 'v', roofed)],
    style: { ...siding('#8d9dad', '#45474e', '#b5b2a6'), wall2: { material: 'siding', colour: '#5d8a6b', where: 'gables' } }, fit: { ...inside(P.raise(.5, '#a59f90', 'stone')), streetDetails: [posts(P, [[1.2, 7.4], [2.7, 7.4], [4.2, 7.4], [5.6, 7.4], [5.6, 5], [5.6, 2.6]], .4, 2.85, '#e9e9e4', .16), front(P, .85, 1.55, -1.6, (g, f) => g.box(f, 0, 8, .7, 2.9, 0, .6, '#8c4f3e', 'BRICK', { back: true })), side(P, 'right', 5.72, -4.1, .3, peakFace(7, 9.35, '#5f8c6d', 'SHINGLE'))] }, entryWalk: P.walk(-1.4, 8),
    add: [sash(.473, .82, null, .85, 2, 'right'), sash(.585, .82, null, .85, 2, 'right'), sash(.538, .82, null, 4.2, 1.9, 'right'), { ...gableLight(.542, .5, 6.9, .8, 'right'), style: 'arched' }, ...[.85, 4.2].map(y => sash(.218, .7, null, y, 1.75, 'back')), sash(.552, .6, null, 1.3, 1, 'back'), { ...drain(.429, 'back') }, { ...drain(.392, 'right') },
      ...[.85, 4.2].flatMap(y => [sash(.149, .82, null, y, 1.9), sash(.448, .82, null, y, 1.9)]), door(.299, '#e4e2da', .4), porch(.009, .606, 2.2, 'shed', 3, { roofRise: .5, postWidth: .16, railing: true, colour: '#e9e9e4', deckColour: '#9b988f', stepAt: .5 })],
  }, 4585],
  // Its bright blue carriage house: two old brown overhead doors under a white band, a wide hipped roof and a small
  // hip-roofed loft room with paired sashes on top.
  [787925462, {
    extra: { front: -.0242 }, from: 'house', kind: 'garage', parts: [U(-3.6, 3, -.9, 6.3, 2.95, 4.7, 'hip', 'v'), U(-.95, 3, -6.7, -.86, 2.9, 4.3, 'gable', 'v')], style: siding('#7d9fd0', '#4d5058', trim), fit: { ...inside(base(.1)), ...shop, floor: 242.45, streetDetails: [front(U, -1.85, 1.2, 4.1, (g, f) => {
      const L = f.L, r = '#4d5058', A = f.p(1.35, 6.2, -1.65), B = f.p(L - 1.35, 6.2, -1.65), [a, b, c, d] = [[-.4, .4], [L + .4, .4], [L + .4, -3.7], [-.4, -3.7]].map(([u, z]) => f.p(u, 5.35, z)); g.box(f, 0, 3.3, L, 2.05, 0, 3.3, '#7d9fd0', 'SIDING', { top: false, back: true }); g.face([a, b, c, d], trim, 'PLAIN', [0, -1, 0]);
      g.face([a, b, B, A], r, 'SHINGLE'); g.face([b, c, B], r, 'SHINGLE'); g.face([c, d, A, B], r, 'SHINGLE'); g.face([d, a, A], r, 'SHINGLE'); g.quad(f, .55, 4.1, 1.95, 1, .03, trim); for (const u of [.64, 1.57]) { g.quad(f, u, 4.2, .84, .8, .05, '#4a565e', 'GLASS'); g.quad(f, u, 4.58, .84, .05, .07, trim); g.quad(f, u + .4, 4.62, .03, .38, .07, trim); } }, { near: undefined })] }, driveway: U.drive(-.4, 6.4, 6, 16),
    add: [overhead(.189, 2.4, 2, 'front', '#5f4a3d'), overhead(.659, 3, 2, 'front', '#6b5547'), boards('front', .061, .939, 2.42, 2.55, trim, 'wood', { projection: .06 }), boards('front', .388, .421, 0, 2.5, trim, 'wood', { projection: .05 })],
  }],
]);

// ================================================= Hickory Drive

P = lot(648.08, 673.93, 4.7002, 244.97, 16.5, [648.6, 674.1]);
picture(5388, 'Hickory Drive', [627.66, 661.12], [
  // Long tan lap ranch under a pale ribbed metal hip roof: a wide white garage door at the left, three-light window, white
  // storm door on a railed step.
  [211593031, {
    parts: [P(-10.2, 8.95, -2.7, 5.4, 2.85, 4.6, 'hip', 'u'), P(-6.4, -.8, -5.6, -2.6, 2.8, 3.7, 'gable', 'v')], style: steelRoof(siding('#d6cbb4', '#ddd2ba', trim)), fit: inside(P.raise(.4, '#b5aea0', 'block')), driveway: P.drive(-7.2, 5.4, 6.4),
    add: [overhead(.164, 5, 2.2), three(.441, 2.2, .95, 1.25), door(.593, white, .3), pair(.728, 1.4, 1.35, .9), pair(.893, 1.35, 1.35, .9), stoop(.543, .705, 1.2, { ...iron('#2b2b2e'), railing: [.62, 1], concreteColour: '#b59a86' }), drain(.004), drain(.996), sash(.736, .7, null, 1.3, .9, 'left')],
    planting: [bush(.486, 1.1, .5, '#8fae6a', .8), bush(.397, .9, .5, '#7d9a4a', .8)],
  }],
]);
P = lot(605.89, 674.65, 1.5589, 244.21, 19, [605.9, 674.6]);
picture(5389, 'Hickory Drive', [627.66, 661.12], [
  // Orange-brown brick ranch, brown hip roof: twin white garage doors with a row of lights, white square posts at the
  // shaded entry, white shutters, a black lamp post and pink flowers by the walk.
  [290290457, {
    parts: [P(-9.8, 9.8, -4.9, 5, 2.95, 4.7, 'hip', 'u', roofed), ...rooms(P, 2.95, [-9.8, -3.1, -4.9, 4.4], [-3.1, 2.1, -4.9, 3.6], [2.1, 9.8, -4.9, 5])], style: brick('#a9674a', '#8f7465', trim), driveway: P.drive(5.6, 5, 7.4),
    fit: { ...inside(base(.25)), streetDetails: [front(P, -3.2, .2, 4.9, (g, f) => { for (const u of [0, 2.75]) g.box(f, u, 0, .27, 2.7, 0, .27, trim, 'PLAIN', { back: true }); }), front(P, -3.4, 2.1, 5.2, (g, f) => g.box(f, 0, -.1, 5.5, .22, 0, 1.6, '#c3bdb1', 'CONCRETE'))] },
    add: [shut(pair(.122, 1.55, 1.25, 1), white), shut(pair(.298, 1.5, 1.25, 1), white), door(.439, white, .3), grid(glass('front', .564, 1.5, .85, 1.35, trim), [4, 3]), overhead(.696, 2.65, 2.2, 'front', trim, { windows: 6 }), overhead(.87, 2.65, 2.2, 'front', trim, { windows: 6 })],
    planting: [{ kind: 'lamp-post', u: .418, out: 2.6 }, bush(.546, 1.1, .8, '#c98aa8', 1.4), bush(.49, 1, .5, '#6f9440', 1.4), bed(.173, 5.4, .8, 5, '#7a4d50')],
  }, 4721],
]);

// ================================================= Crescent Drive

P = lot(-814.36, 2383.99, 1.5582, 227.99, 17, [-818.3, 2384.5]);
Q = lot(-819.4, 2354.89, 2.1548, 228.36, 24.75, [-818.8, 2356.3]);
picture(5390, 'Crescent Drive', [-795.51, 2375.09], [
  // White lap ranch, black shutters: a lower hipped garage wing at the left, iron-railed steps up to a black door with an
  // oval light, a bank of four sashes.
  [695748123, {
    parts: [P(-3.2, 10, -4.1, 4.1, 2.95, 4.75, 'gable', 'u'), P(-8.6, -3.1, -4.1, 4.1, 2.9, 4.4, 'hip', 'u')], style: siding('#f0f0ec', '#a19c97', trim), fit: inside(P.raise(.7, '#e9e9e4', 'siding')), driveway: P.drive(-5.7, 4.1, 5),
    add: [overhead(.159, 4.4, 2, 'front', '#efece4'), door(.403, '#2e2d30', .3), shut(grid(sash(.57, 2.9, null, .7, 1.2), [4, 2]), '#2c2c30'), shut(sash(.766, .75, null, 1.15, .75), '#2c2c30'), shut(pair(.944, 1.4, 1.15, .75), '#2c2c30'), stoop(.301, .435, 1.3, { ...iron('#3a3a3d'), railing: [0, .4], concreteColour: '#c0ab95' }), drain(.997)],
  }, 4915],
]);
picture(5391, 'Crescent Drive', [-795.51, 2375.09], [
  // Red-brown brick L-shaped ranch, near-white metal roof: a cream-sided gable end with one small window faces the road,
  // the long front behind it has blue-grey shutters and a white angel on the wall.
  [534358638, {
    extra: { front: 2.1548 }, parts: [Q(-8.35, 12.1, -5.6, 3.2, 2.8, 4.4, 'gable', 'u'), Q(-8.35, -.9, 3.1, 11.35, 2.85, 4.6, 'gable', 'v')], style: { ...steelRoof(brick('#8c5241', '#deddd4', '#e9e5d8')), wall2: { material: 'siding', colour: '#e2dbc8', where: 'gables' } }, driveway: Q.drive(5.5, 3.6, 7),
    fit: { ...inside(base(.2)), streetDetails: [front(Q, 8.3, 9.7, 3.22, (g, f) => { const w = '#f4f4f1', q = (...p) => g.face(p.map(([u, y]) => f.p(u, y, .05)), w, 'PLAIN', f.n); q([.5, 1.05], [.9, 1.05], [.78, 1.95], [.62, 1.95]); q([.6, 1.6], [.6, 1.85], [.05, 2.25], [.2, 1.75]); q([.8, 1.85], [.8, 1.6], [1.2, 1.75], [1.35, 2.25]); q([.6, 2], [.8, 2], [.8, 2.2], [.6, 2.2]); })] },
    add: [{ ...shut(glass('front', .2, 1.6, 1.55, .62, '#e9e5d8', [2, 1]), null) }, boards('front', .142, .159, 1.5, 2.2, '#66738a', 'wood', { projection: .04 }), vent(.193, 3.4), shut(pair(.491, 1.4, 1.35, .95), '#66738a'), door(.599, white, .3), shut(sash(.736, .8, null, 1.35, .95), '#66738a'), shut(pair(.932, 1.5, 1.35, .95), '#66738a')],
    planting: [bush(.848, 1, .7, '#b0524a', .7), bush(.907, 1, .6, '#5d7a40', .7)],
  }],
]);

// ================================================= Springhill Street

P = lot(-663.3, 1155.6, 1.559, 236.99, 20, [-663.3, 1155.6]);
Q = lot(-643.37, 1161.15, 3.1272, 236.55, 18.75, [-644.8, 1161.7]);
picture(5393, 'Springhill Street', [-670.12, 1182.26], [
  // White lap house end-on to the street: tan-brown hip roof with deep eaves, two sashes with dark brown shutters in the
  // end wall, a small step on the west side.
  [916, {
    parts: [P(-13.7, 14.1, -4.2, 3.8, 2.8, 4.35, 'hip', 'u')], style: siding('#eceeed', '#a99a8c', trim), fit: inside(P.raise(.3, '#e4e6e4', 'siding')),
    add: [shut(sash(.263, .82, null, 1.3, .95, 'left'), '#4b342c'), shut(sash(.681, .82, null, 1.3, .95, 'left'), '#4b342c'), ...[.924, .86].map(u => sash(u, .8, null, 1.1, 1.2, 'back')), door(.802, white, .4, 'back'), ...[.565, .349, .169].map(u => sash(u, .9, null, 1.1, 1.2)), door(.457, white, .4)],
    planting: [bush(.075, .8, .5, '#8d8f86', .7)],
  }, 4685],
  // White ranch under a blue-grey metal roof, gable to the road over a shaded corner porch, dark shutters and a flat
  // carport on the east side.
  [923, {
    extra: { ...Q.outline([-4.1, -6.8], [5.8, -6.8], [5.8, 4.85], [-4.1, 4.85]) }, parts: [Q(-4.1, 5.8, -6.7, 4.8, 2.95, 4.8, 'gable', 'v', roofed), ...rooms(Q, 2.95, [-4.1, 1, -6.7, 4.8], [1, 5.8, -6.7, .8])], style: steelRoof(siding('#eceeed', '#8b95a5', '#e4e6e3')), fit: { ...inside(base(.3)), streetDetails: [posts(Q, [[3.4, 4.7], [5.7, 4.7], [5.7, 2.7]], .1, 2.9, '#dedfdc', .14), front(Q, -4.1, 5.8, 4.82, peakFace(2.98, 4.75, '#e6e8e5'))] }, driveway: Q.drive(7.2, 4.6, 3),
    add: [shut(three(.278, 2, 1.45, 1), '#33383a'), door(.596, '#e2e2dc', .3), sash(.798, 1.1, null, 1.2, 1.1), { ...shut(pair(.87, 1.2, 1.4, .8, 'left'), '#33383a'), awning: { colour: '#e9eae6', depth: .5, drop: .35 } }, ...[.296, .061].map(v => shut(sash(v, .8, null, 1.4, .85, 'left'), '#33383a')), vent(.5, 3.9, 'front', .4, .5), cover(Q, 5.7, 8.7, -3.4, 4.7, 2.8)],
    planting: [bush(.172, 2.2, .5, '#5e7f3e', .8), bush(.757, 2.4, .5, '#5e7f3e', .7, 'left')],
  }, 4685],
]);

// ================================================= Hillcrest Street

P = lot(-1063.62, 2045.77, 3.1477, 222.15, 15, [-1062.1, 2047.8]);
picture(5394, 'Hillcrest Street', [-1077.08, 2074.44], [
  // Long brick-faced ranch: white-sided garage wing at the left, tall multi-pane windows, a broad brick chimney standing in
  // front of the wall beside the recessed door, and a scalloped-awning porch with white rails at the right end.
  [1582780554, {
    extra: { front: 3.1477 }, parts: [P(-12.3, -6.56, -4.4, 4, 3.3, 5.1, 'gable', 'u'), P(-6.6, 9.8, -4.4, 4.35, 3.5, 5.6, 'hip', 'u', roofed), ...rooms(P, 3.5, [-6.6, .1, -4.4, 4.35], [.1, 2.2, -4.4, 3.2], [2.2, 6.7, -4.4, 4.3])], style: siding('#e9eaea', '#b3a193', trim), fit: { ...inside(P.raise(.65, '#9c9489', 'block')), streetDetails: [posts(P, [[6.9, 4.2], [8.3, 4.2], [9.7, 4.2], [9.7, 1.4], [9.7, -1.4], [9.7, -4.2]], .2, 3.45, trim, .12)] }, driveway: P.drive(-9.8, 4, 5),
    add: [overhead(.141, 4.9, 2.2), boards('front', .299, .652, -.3, 3.4, '#a9684f', 'brick'), { ...sash(.384, 1, null, 1.5, 1.05), layout: 'double-vertical' }, grid(glass('front', .584, 2.3, .55, 1.95, trim), [2, 4]), boards('front', .652, .768, -.2, 3.3, '#a9684f', 'brick'), door(.705, white, .3), { kind: 'chimney', at: 'front', u: .81, datum: 222.286, height: 6.2, w: 1.8, d: .7, material: 'brick', colour: '#a9684f', capColour: '#b9a596' }, grid(glass('front', .929, 2.3, .4, 2.1, trim), [3, 3]),
      stoop(.663, .768, 1.6, { concreteColour: '#b8b0a5' })],
    planting: [bed(.478, 5.6, .8, 6, '#cf8a7a'), bush(.932, 1.6, .5, '#8aa35a', 1)],
  }],
]);

// ================================================= Industrial Road

P = lot(1064.72, 3697.7, 4.7203, 228.79, 20, [1065.8, 3689.3]);
picture(5397, 'Industrial Road', [1010.55, 3659.11], [
  // White metal plant with blue corner trim: a long gabled hall with a grey hoist house riding on its ridge, a lower wing
  // running out to the road, and a small red-brown brick scale office under a blue-edged gable at the wing's end.
  [65759843, {
    extra: { front: 4.7203 }, parts: [P(-9.1, 26.8, -39.3, -6.36, 7, 7, 'flat', 'u'), P(14.16, 26.8, -6.4, -1.4, 7, 7, 'flat', 'u'), P(-26.9, 14.2, -6.4, 13.8, 5.2, 8.4, 'gable', 'u'), P(-23.4, -12.6, 13.76, 37.4, 3.85, 5.8, 'gable', 'v'), P(-19.6, -12.4, 37.36, 39.8, 3.9, 5, 'gable', 'v')], maxDistance: 72,
    style: steel('#e9edf0', '#c3cbd8', '#3d5d92'), fit: { ...inside(base(.1)), ...shop, streetDetails: [front(P, -25.6, -21.4, 2.6, (g, f) => { g.box(f, 0, 7.8, 4.2, 3.6, 0, 3.8, '#a9adb2', 'METAL'); g.box(f, -.2, 11.4, 4.6, .3, .2, 4.2, '#d9d7cd', 'METAL'); g.quad(f, 1.7, 9.6, 1, .8, .03, '#33373c', 'GLASS'); }),
      front(P, -23.5, -12.5, 37.44, (g, f) => g.quad(f, 0, .1, .3, 3.5, .05, '#3d5d92'))] },
    add: [boards('front', .136, .27, 0, 3.3, '#8c4e3f', 'brick'), { ...boards('left', .971, 1, 0, 3.3, '#8c4e3f', 'brick'), wallAt: P.world(-19.6, 38.6) }, framed(pair(.205, 1.5, 1.4, 1.3), trim), { ...framed(grid(sash(.986, 1.2, null, 1.6, 1.3, 'left'), [3, 2]), trim), wallAt: P.world(-19.6, 38.6) },
      { kind: 'garage-door', face: 'left', u: .558, w: 1.9, h: 2.8, colour: '#26282b' }, { ...framed(sash(.769, 1.1, null, 1.3, 1.1, 'left'), trim), wallAt: P.world(-23.4, 21.5) }],
  }],
]);

// ================================================= Webster Street and Springhill Street, the 2013 pictures

P = lot(-497.88, 1623.58, 3.1325, 229.74, 18.25, [-497.5, 1623.9]);
picture(5399, 'Webster Street', [-479.24, 1643.19], [
  // White ranch, dark grey roof: red-brown shutters and door, a wide window beside an iron-railed step, a lower wing at the left.
  [80604263, {
    parts: [P(-5.4, 7.1, -4.1, 4.1, 2.8, 4.6, 'gable', 'u'), P(-7.2, -5.3, -4, 2.2, 2.5, 3.5, 'gable', 'u')], style: siding('#e9e9e6', '#75757a', trim), fit: inside(P.raise(.5, '#aaa59a', 'block')),
    add: [shut(sash(.282, .75, null, .7, 1.25), '#8a3d39'), { ...glass('front', .58, 1.6, .6, 1.4, trim) }, sash(.496, .6, null, .6, 1.4), sash(.66, .55, null, .6, 1.4), door(.758, '#8a3027', .3), boards('front', .686, .716, .55, 1.95, '#8a3d39', 'wood', { projection: .04 }), stoop(.622, .825, 1.3, { ...iron('#2d2d30'), concreteColour: '#b4aea3' }), under(.454, .839, 1.1, 3, { postWidth: .1 })],
    planting: [bush(.32, 2.4, .8, '#5c5a35', 1), bush(.461, 2.4, .8, '#6a6440', 1.1), bush(.965, 1.6, 1.7, '#6f7f46', 1.8)],
  }],
]);
P = lot(-460.75, 1663.47, 5.7828, 230.98, 15, [-460.8, 1663.5]);
picture(5398, 'Webster Street', [-479.24, 1643.19], [], [
  // Mostly behind a maple: white siding on a stone base, a white-posted porch and dark blue shutters at the left end.
  [477416031, { wall: 'siding', wallColour: '#ecece9', roofColour: '#77777a', trim, foundation: 'stone', foundationColour: '#9c9689', shutters: '#39455c', porch: 'portico', porchPosts: trim, shrubs: 'none' }],
]);
P = lot(-1135.12, 2445.32, 1.1429, 216.22, 16, [-1127.1, 2445.3]);
picture(5401, 'Virginia Avenue', [-1118.7, 2433.46], [
  // White lap house under one tall green hip roof, a small gable over the entry in the middle and the garage door at the
  // right end; a long flower bed under the front windows. Pictured in 2008.
  [1727248430, {
    extra: { front: 1.1429 }, parts: [P(-9.3, 9.3, -5, 3.1, 2.85, 6, 'hip', 'u'), P(-2.4, 2.4, 2.4, 5.2, 2.85, 4.4, 'gable', 'v', roofed)], style: siding('#ebebe8', '#5f7663', trim), fit: { ...inside(base(.3)), streetDetails: [posts(P, [[-2.3, 5.1], [2.3, 5.1]], 0, 2.8, trim, .16)] }, driveway: P.drive(7.1, 3.1, 4.6),
    add: [sash(.126, .95, null, .85, 1.4), pair(.333, 1.4, .85, 1.35), door(.484, white, .3), sash(.64, .6, null, 1.3, .8), overhead(.882, 2.7, 2.1), stoop(.371, .629, 1.9, { concreteColour: '#b9b4aa', deckHeight: .2 })], planting: [bed(.323, 4.2, .9, 6, '#a0564d'), bed(.694, 2.6, .9, 4, '#c7b25a')],
  }],
]);
P = lot(-1147.71, 2425.43, 1.041, 216.13, 16.75, [-1153.3, 2423.1]);
picture(5402, 'Virginia Avenue', [-1118.7, 2433.46], [
  // White corner house, grey hip roof: a wide gabled porch on one white post, dark windows, the garage set back at the right.
  [1723987538, {
    parts: [P(-9.7, 8.3, -5.7, 4.9, 2.7, 5.1, 'hip', 'u', roofed), P(-6.8, -.8, 3.6, 6.4, 2.75, 4.7, 'gable', 'v', roofed), ...rooms(P, 2.7, [-9.7, 1, -5.7, 4.9], [1, 8.3, -5.7, 3.8])], style: siding('#eae9e0', '#8b8987', trim), driveway: P.drive(4.9, 3.8, 5),
    fit: { ...inside(base(.3)), streetDetails: [posts(P, [[-6.65, 6.25], [-.95, 6.25]], 0, 2.7, trim, .2), front(P, -6.8, -.8, 6.42, peakFace(2.8, 4.65, '#e6e9e2'))] },
    add: [sash(.061, .75, null, 1.1, 1.15), door(.211, '#3a3532', .3), sash(.483, .85, null, 1, 1.25), overhead(.811, 4, 2, 'front', '#e4e1d3'), vent(.328, 3.7, 'front', .4, .4), stoop(.156, .506, 1.5, { concreteColour: '#bcb6aa', deckHeight: .3 }), sash(.226, .8, null, 1.1, 1.2, 'left'), sash(.84, .8, null, 1.1, 1.2, 'left')],
    planting: [bed(.117, 2.6, .8, 4, '#a5705c')],
  }],
]);

// ================================================= Springhill Road and Bryan Street

P = lot(-815.72, 2528.84, 1.556, 224.6, 19.25, [-815.2, 2528.8]);
Q = lot(-813.22, 2506.05, 1.4389, 224.94, 16.5, [-814, 2505.4]);
picture(5400, 'Crescent Drive', [-796.02, 2507.35], [
  // Red-brown brick split-level: a taller hip-roofed block at the left with a cream-sided shoulder, a lower gabled wing with a
  // white door, a wide grid window, and a white rail along the entry walk.
  [1041382056, {
    extra: { front: 1.556 }, parts: [P(-10.6, 2.9, -2.9, 6.1, 4.15, 5.6, 'hip', 'u'), P(2.86, 10.4, -6.2, 6.1, 2.85, 5, 'gable', 'u')], style: brick('#955a47', '#8f8d8f', trim), fit: { ...inside(P.raise(.25, '#a29b8e', 'block')), streetDetails: [side(P, 'right', 2.94, -2.9, 5.9, (g, f) => g.quad(f, 0, 2.95, f.L, 1.15, .02, '#e8e4d6', 'SIDING'))] },
    add: [pair(.548, 1.3, 2.05, 1.65), pair(.314, 1.5, 2.05, 1.5), pair(.105, 1.5, 2.05, 1.5), pair(.105, 1.5, .3, .9), door(.683, white, .3), grid(glass('front', .814, 1.6, .7, 1.6, trim), [5, 4]), { kind: 'lantern', u: .724, y: 2.1 }, porch(.514, .714, 1.4, 'none', 0, { railing: true, colour: trim, concreteColour: '#b8b2a6' }), drain(.943)],
    planting: [bed(.771, 3.6, .7, 5, '#6d8f3c')],
  }],
  // Its neighbour: white lap over dark brown brick, brown shutters and storm door, tan-brown hip roof, clipped cone
  // evergreens along the wall and a brown bench by the garage.
  [129116956, {
    extra: { front: 1.4389 }, parts: [Q(-9.6, 10, -4.3, 4.4, 3.05, 5, 'hip', 'u')], style: siding('#efefec', '#a48c7f', trim), fit: inside(Q.raise(.4, '#6b4a40', 'brick')), driveway: Q.drive(7.2, 4.4, 5),
    add: [boards('front', 0, .719, 0, .97, '#6e4a3f', 'brick', { projection: .04 }), boards('left', 0, 1, 0, .97, '#6e4a3f', 'brick', { projection: .04 }), shut(sash(.122, .75, null, 1.05, 1.3), '#43352f'), shut(sash(.276, .75, null, 1.05, 1.3), '#43352f'), drain(.37), door(.421, '#6b3a34', .5), shut(grid(triple(.569, 2.7, 1, 1.35), [3, 4]), '#43352f'),
      { kind: 'lantern', u: .464, y: 1.85 }, { kind: 'lantern', u: .684, y: 1.85 }, overhead(.857, 4.9, 2.15), stoop(.388, .474, 1.2, { ...iron('#35302e'), railing: [0, .3], concreteColour: '#7c4a40' })],
    planting: [...[[.031, 1.7], [.265, 2.3], [.349, 1.9], [.602, 2.4]].map(([u, h]) => ({ kind: 'cone', u, w: h * .62, h, colour: '#6d8f45', out: 1.1 })), bush(.077, 1, .5, '#5c4a44', .8), bush(.168, .8, .9, '#8a6a4c', .8), bush(.393, .8, .6, '#6b4c52', .9)],
  }],
]);

// ================================================= Graves Street, Polk Street and Calhoun Street

P = lot(-211.22, 1241.88, 4.8142, 238.69, 13.25, [-211.2, 1241.9]);
picture(5403, 'Bryan Street', [-217.07, 1263.29], [
  // Dark brown board-sided shop, its roof ridge well off centre: a long slope down over a post porch to the drive, a narrow
  // brown door and two small black windows in the end wall.
  [434625792, {
    extra: { front: 4.8142, ...P.outline([-6, -8.4], [5.7, -8.4], [5.7, 2.5], [-6, 2.5]), height: 3, ridge: 5.2 }, parts: [P(-6, 5.7, -8.4, 1.2, 2.84, 5.2, 'gable', 'u', { ridgeAt: P.world(0, -5.1), eaves: [4.1, 2.84] })],
    style: { wall: 'wood', wallColour: '#4c342b', roofColour: '#7d7067', trim: '#4b2f28' }, fit: { ...inside(base(.15)), ...shop, streetDetails: [front(P, -6.3, 6, 1.2, (g, f) => { const e = [[0, 2.94, 0], [f.L, 2.94, 0], [f.L, 2.26, 1.72], [0, 2.26, 1.72]].map(p => f.p(...p)); g.face([...e].reverse(), '#7d7067', 'SHINGLE'); g.face(e, '#4b2f28', 'WOOD'); g.box(f, 0, 2.1, f.L, .17, 1.72, .06, '#4b2f28', 'PLAIN', { back: true, bottom: true }); }, { near: undefined }), front(P, -6, 5.7, 2.4, (g, f) => { for (const u of [.1, 3.9, 7.7, 11.45]) g.box(f, u, 0, .14, 2.3, 0, .14, '#6a4a3c', 'PLAIN', { back: true }); })] }, driveway: P.gravel(3, 2.6, 4),
    add: [door(.047, '#6a4539', .1, 'right'), framed(sash(.344, .75, null, 1.1, .85, 'right'), '#2a2523'), framed(sash(.896, .6, null, 1.1, .85, 'right'), '#2a2523'), door(.641, '#6a4539', .1), sash(.256, 1, null, 1, 1)],
  }],
]);
P = lot(-200.03, 1286.2, 6.2952, 239.23, 17, [-199.8, 1286.7]);
picture(5404, 'Bryan Street', [-217.07, 1263.29], [
  // Blue-grey hipped ranch: shaded porch on white lattice posts with hanging ferns and a white bench, square-clipped hedges,
  // a white garage door at the left and a white pergola beside it.
  [388378190, {
    extra: { front: 6.2952, ...P.outline([-5.4, -5.2], [12.3, -5.2], [12.3, 5], [-5.4, 5]) }, parts: [P(-5.4, 12.3, -5.2, 5, 2.95, 4.7, 'hip', 'u', roofed), ...rooms(P, 2.95, [6.5, 12.3, -5.2, 5], [-5.4, 6.5, -5.2, 3.2])], style: siding('#9fb0ba', '#8f8d8c', trim), driveway: P.drive(-3.8, 3.2, 3),
    fit: { ...inside(base(.25)), streetDetails: [front(P, -5.4, 6.5, 4.75, (g, f) => { for (const u of [4.4, 9.1]) { for (const d of [0, .32]) g.box(f, u + d, 0, .05, 2.75, 0, .05, trim, 'PLAIN', { back: true }); for (let y = .2; y < 2.6; y += .42) g.face([f.p(u, y, 0), f.p(u + .05, y, 0), f.p(u + .37, y + .4, 0), f.p(u + .32, y + .4, 0)], trim, 'PLAIN', f.n); } g.box(f, 9.7, .3, 1.3, .1, -.5, .5, '#ececea'); g.box(f, 9.7, .4, 1.3, .55, -.95, .06, '#ececea'); }),
      front(P, -10.2, -6.2, 3.4, (g, f) => { for (const u of [0, 1.9, 3.8]) for (const d of [0, -2.2]) g.box(f, u, 0, .14, 2.5, d, .14, trim, 'PLAIN', { back: true }); for (const d of [.1, -2.2]) g.box(f, -.3, 2.4, 4.6, .18, d, .1, trim, 'PLAIN', { back: true }); for (let u = -.1; u < 4.1; u += .6) g.box(f, u, 2.58, .07, .14, .3, 2.9, trim, 'PLAIN', { back: true }); })] },
    add: [overhead(.096, 1.8, 2, 'front', trim), door(.319, white, .3), sash(.508, 1.2, null, .7, 1.5), pair(.819, 1.8, 1, 1.4), drain(.678), sash(.196, .75, null, .9, 1.45, 'right'), sash(.49, .75, null, .9, 1.45, 'right')],
    planting: [{ kind: 'hedge', u: .113, w: 2.4, h: 1.4, out: 2.4, colour: '#5d8433' }, { kind: 'hedge', u: .395, w: 2.2, h: 1.4, out: 2, colour: '#6b9439' }, ...[.757, .814, .87, .927].map(u => bush(u, .6, .6, '#54713a', .7)), bush(.565, 1, .7, '#c9d2a0', 1), bush(.621, .8, .7, '#a5b56c', 1), bush(.972, 1.2, .8, '#8fae52', .9)],
  }],
]);
P = lot(-220.22, 1667.4, 6.2598, 232.48, 19.75, [-222.7, 1667.4]);
picture(5405, 'Webster Street', [-210.54, 1644.6], [
  // White bungalow with a brown roof and black shutters: a wide gabled porch out front on brown half-posts, a dark brown rail
  // and stair with rocking chairs, black-painted foundation, brick chimney on the ridge.
  [887352604, {
    extra: { front: 6.2598 }, parts: [P(-6.1, 3.5, -10, 6.2, 3.6, 6, 'gable', 'v'), P(3.4, 6.2, -6.9, .5, 3.3, 4.6, 'gable', 'u'), P(-3.8, 1.8, 6, 10.1, 3.85, 5.1, 'gable', 'v', roofed)], style: siding('#efefec', '#6b5148', trim),
    fit: { ...inside(P.raise(.8, '#2c2d31', 'block')), streetDetails: [posts(P, [[-3.55, 9.9], [1.55, 9.9]], 0, 3.8, '#5e3832', .28), front(P, -1.65, -.95, -4.25, (g, f) => g.box(f, 0, 5, .7, 2.1, 0, .7, '#6a4238', 'BRICK', { back: true })), front(P, -3.8, 1.8, 10.12, peakFace(3.87, 5.06, '#eeeeeb'))] }, driveway: P.drive(-8, -8, 3, 13), entryWalk: P.walk(-1, 11.6),
    add: [shut(sash(.138, 1.05, null, 1, 1.7), '#26262a'), shut(pair(.524, 1.6, 1, 1.6), '#26262a'), door(.354, '#4a2d29', .4), porch(.203, .63, 3.9, 'none', 0, { railing: true, colour: '#5e3832', deckColour: '#5e3832', stepAt: .55 }), vent(.39, 4.4), ...[.895, .704, .432, .216].map(v => shut(sash(v, .8, null, 1.2, 1.5, 'left'), '#26262a'))],
    planting: [bush(.057, 1, .6, '#5f7d3a', .8), bush(.22, 1.8, .9, '#6d8a49', 4.8), bush(.577, 1.4, .8, '#4a3b36', 4.8)],
  }],
]);
P = lot(-219.94, 1617.02, 3.2952, 233.7, 24, [-219.9, 1617]);
picture(5406, 'Webster Street', [-210.54, 1644.6], [
  // Charcoal board-and-batten cottage under a low hip roof: black-framed white sashes, a carved brown door, flower pots on
  // the front step.
  [141761517, {
    extra: { front: 3.2952, ...P.outline([-4.3, -7], [3.9, -7], [3.9, 5.2], [-4.3, 5.2]) }, parts: [P(-4.3, 3.9, -3, 5.2, 3.3, 4.6, 'hip', 'u'), P(-3.5, 2.4, -7, -2.9, 3, 4, 'hip', 'v')], style: { wall: 'wood', wallColour: '#73767a', roofColour: '#6a6461', trim: '#26282b' }, fit: inside(P.raise(.5, '#8d8a84', 'block')),
    add: [framed(sash(.207, .9, null, 1.4, 1), trim), door(.488, '#7a4a32', .4), framed(sash(.829, .8, null, .95, 1.5), trim), ...[.189, .41, .582].map(v => framed(sash(v, .75, null, 1, 1.45, 'right'), trim)), stoop(.329, .646, 1.2, { concreteColour: '#a8a297' })],
    planting: [bush(.293, .6, .7, '#8f5a78', 1.2), bush(.11, 1.2, .5, '#6d8a49', 1.2), bush(.707, 1.4, .6, '#7d8f4f', 1)],
  }],
]);

// ================================================= Sunset Avenue at Webster Street

P = lot(-1069.81, 1678.54, -.0175, 224.15, 16.5, [-1067.7, 1681.3]);
picture(5407, 'Sunset Avenue', [-1090.74, 1666.41], [
  // White painted-brick ranch turned side-on to the street: a long shaded porch on white posts along the east wall, a red
  // door, a wide window with side sashes, and a lower hipped wing at the north end.
  [1659717554, {
    extra: { front: -.0175 }, parts: [P(-1.2, 6, -3.4, 9.4, 3.15, 4.7, 'gable', 'v', roofed), P(-1.1, 5.9, -6.3, -3.2, 3.1, 4.4, 'hip', 'v'), P(-6.4, -1.1, 3.3, 9.4, 3.1, 4.5, 'gable', 'u'), P(-4.5, 3.6, -9.5, -6.26, 2.9, 4.2, 'hip', 'v'), ...rooms(P, 3.15, [-1.14, 5.9, -3.24, .04], [-1.14, 4.3, 0, 8.7])],
    style: brick('#e6e2d6', '#9d9488', trim), fit: { ...inside(base(.3)), streetDetails: [side(P, 'right', 5.9, -.2, 8.9, (g, f) => { for (const u of [.1, 3.3, 5.9, 8.9]) g.box(f, u, 0, .16, 3.05, 0, .16, trim, 'PLAIN', { back: true }); g.box(f, 0, 0, 9.1, .28, .1, 1.7, '#c4beb3', 'CONCRETE'); })] }, entryWalk: { path: [P.world(6.2, 2.6), P.world(11, 1), P.world(17, -3)], widths: [1.2, 1.2, 1.2], material: 'concrete' },
    add: [door(.333, '#a8322e', .1, 'right'), sash(.444, .55, null, 1.05, 1.4, 'right'), sash(.148, .8, null, 1.05, 1.3, 'right'), { ...glass('right', .566, 1.6, 1.1, 1.5, trim) }, sash(.635, .7, null, 1.1, 1.5, 'right'), { ...pair(.741, 1.3, 1.6, .95, 'right') }, sash(.91, .8, null, 1.3, 1.1, 'right'), drain(.672, 'right'), ...[.177, .65].map(u => sash(u, .9, null, 1.1, 1.3))],
    planting: [bush(.762, 2.4, 1.3, '#9a7f63', 1, 'right'), bush(.868, 2.2, 1.2, '#a58a6b', 1, 'right'), bush(.254, 2, .5, '#6d8a49', 2.2, 'right')],
  }],
]);
P = lot(-1114.6, 1675.45, -.0178, 225.74, 11.5, [-1114.6, 1675.5]);
picture(5408, 'Sunset Avenue', [-1090.74, 1666.41], [
  // Warm grey lap ranch: a small roof drop over a white door, a weathered wood deck and stair in front of it, and a garage
  // under its own white-edged gable with a round vent at the south end.
  [1640670749, {
    parts: [P(-4.9, 2.7, -7.6, 2.2, 2.75, 4.3, 'gable', 'v'), P(-4.3, 4.8, 2.16, 8, 2.65, 3.9, 'gable', 'v', roofed), P(-5, -1.2, 3.7, 8, 2.65, 3.8, 'gable', 'u'), ...rooms(P, 2.65, [-4.3, 4.8, 2.16, 3.74], [-1.24, 4.8, 3.7, 8])], style: siding('#83827f', '#807b78', trim), fit: inside(P.raise(.55, '#33353a', 'block')), driveway: { path: [P.world(-13, 5.4), P.world(-9, 5.6), P.world(-5, 5.8)], widths: [4.4, 4.4, 4.4], material: 'concrete' },
    add: [sash(.176, 1.05, null, .5, 1.3, 'left'), { ...door(.417, white, .2, 'left'), h: 1.86 }, { kind: 'lantern', u: .362, face: 'left', y: 1.6 }, sash(.558, 1, null, .5, 1.3, 'left'), { ...sash(.679, .8, null, .7, 1.2, 'left'), wallAt: P.world(-4.3, 3) }, { ...overhead(.865, 2.7, 2.1, 'left', '#2d2c2d'), floorOffset: 0, wallAt: P.world(-5, 5.9) }, { kind: 'gable-vent', face: 'left', u: .862, y: 2.4, w: .5, h: .5, colour: trim, gable: true, style: 'round' },
      { ...porch(.25, .468, 1.9, 'none', 0, { railing: true, colour: '#8b8177', deckColour: '#8b8177', stepAt: .95 }), face: 'left' }],
  }],
]);

// ================================================= Elm Street at Webster Street

P = lot(311.8, 1687.19, 1.5702, 240.15, 24, [310.3, 1684.6]);
Q = lot(305.53, 1677.53, -.0019, 240.68, 30, [303.5, 1676]);
// The screen beside the brick building behind: flat brown boards laid level between black posts, about two metres a bay, on its three open sides.
const screen = [[[316.4, 1677.1], [327, 1677.1]], [[327, 1677.1], [326.15, 1671.2]], [[326.15, 1671.2], [316.4, 1671.3]]];
const panels = ([a, b]) => { const f = wall(a, b), g = group({ near: true, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }), n = Math.max(1, Math.round(f.L / 1.98)), s = f.L / n, black = '#26272a';
  for (let i = 0; i < n; i++) { g.quad(f, i * s, .06, s, 1.8, .1, '#5f4a39', 'PLAIN'); for (let k = 1; k < 9; k++) g.quad(f, i * s, .06 + k * .2, s, .014, .105, '#4a392c'); g.quad(f, i * s, 1.84, s, .05, .11, black, 'METAL'); }
  for (let i = 0; i <= n; i++) g.box(f, i * s - .05, -.1, .1, 2.08, .14, .1, black, 'METAL'); return g.data(); };
picture(5409, 'Elm Street', [339.81, 1690.28], [
  // Narrow two-storey red brick front: three tall dark upper windows over a white stone sill, corbelled brick bands, black
  // shopfront frames with transoms, a white dog-and-shop badge on the door and white-painted corner bases.
  [1041998351, {
    extra: { front: 1.5702 }, kind: 'commercial', parts: [P(-3.5, 3.5, -16.8, 16.7, 9.1, 9.1, 'flat', 'u')], style: brick('#83443a', '#8a8985', '#26282c'), storeys: 2, fit: { ...inside(base(.1)), ...shop, streetDetails: [front(P, -3.5, 3.5, 16.72, (g, f) => {
      const stone = '#dcd8cc', dark = '#5f2e28'; g.box(f, .55, 4.78, 5.75, .14, .09, .09, stone); g.box(f, -.02, 8.42, 7.04, .16, .1, .1, stone); g.box(f, -.05, 9, 7.1, .14, .14, .3, stone);
      for (const [u, w] of [[.9, 1.15], [2.65, 2.25], [5.4, 1.15]]) { g.quad(f, u - .1, 7.08, w + .2, .3, .03, dark, 'BRICK'); } g.box(f, 0, 0, .75, .38, .05, .05, '#ecebe6'); g.box(f, 6.25, 0, .77, .38, .05, .05, '#ecebe6');
      g.box(f, .62, .4, 1.6, .13, .12, .12, stone); g.box(f, 2.45, .4, 1.35, .13, .12, .12, stone); g.box(f, 5.25, .4, 1.6, .13, .12, .12, stone); disc(g, f, 4.35, 1.5, .24, .16, '#f1f1ee'); g.quad(f, 4.13, 1.12, .44, .16, .16, '#f1f1ee'); })] }, maxDistance: 45,
    add: [glass('front', .203, 1.1, 4.85, 2.15, '#1f2126', [1, 2]), glass('front', .536, 2.2, 4.85, 2.15, '#1f2126', [2, 2]), glass('front', .855, 1.1, 4.85, 2.15, '#1f2126', [1, 2]), glass('front', .203, 1.6, .45, 2.25, '#1f2126', [1, 1]), glass('front', .203, 1.6, 2.8, .85, '#1f2126', [2, 1]), glass('front', .449, 1.3, .45, 2.25, '#1f2126', [1, 1]), glass('front', .529, 2.4, 2.8, .85, '#1f2126', [2, 1]), { ...door(.623, '#1f2126', .1), glazed: true }, glass('front', .862, 1.6, .45, 2.25, '#1f2126', [1, 2]), glass('front', .862, 1.6, 2.8, .85, '#1f2126', [1, 1])],
  }],
  // Behind it a plain flat-topped red brick building with a dark coping line, a boarded opening (5852), a vine up its north-east corner and a screen of brown composite
  // boards on black posts in front.
  [153006745, {
    kind: 'commercial', parts: [Q(-10.5, 10.5, -6.2, 6.2, 6.1, 6.1, 'flat', 'u')], style: brick('#8a4a3d', '#8d8b87', '#6d3a31'), fit: { ...inside(base(.1)), ...shop, streetDetails: [side(Q, 'left', -10.52, -6.2, 6.2, (g, f) => { g.quad(f, 0, 5.1, 12.4, .12, .03, '#74392f', 'BRICK'); for (const [u, y, w, h] of [[10.2, 0, 1.5, 2], [9.8, 1.8, 2.2, 1.6], [10.1, 3.2, 1.9, 1.5], [10.5, 4.5, 1.2, .9]]) g.box(f, u, y, w, h, .3, .3, '#5f7d3c', 'LEAF'); g.quad(f, 5.3, .35, 2.8, 2.85, .05, '#c49f69', 'WOOD').quad(f, 6.68, .35, .03, 2.85, .06, '#8f7145').quad(f, 5.3, 2.3, 2.8, .03, .06, '#8f7145'); }), ...screen.map(panels), panels([[327.3, 1683.5], [327.3, 1682.2]])] }, maxDistance: 48,
    add: screen.map(p => fence(p, 1.85, '#5f4a39', 'panel')),
  }, 4554],
]);

// ================================================= Woodcrest Drive

P = lot(-595.05, 60.15, 4.9597, 223.5, 28, [-592, 64.1]);
picture(5411, 'Woodcrest Drive', [-597.15, 90.14], [
  // Cream lap house: the long gable end of its garage wing faces the lane, two white overhead doors and a side door under a
  // small attic sash, the taller main block and its brick chimney rising behind.
  [346, {
    parts: [P(-10.3, 2, -4.6, 5.8, 4.5, 7.7, 'gable', 'u'), P(1.9, 10.4, -3.4, 4.6, 2.75, 5.95, 'gable', 'u')], style: siding('#dcd9cb', '#7d6f65', trim), fit: inside(base(.12)), driveway: { path: [P.world(28, .5), P.world(19, .8), P.world(10.5, 1.4)], widths: [6.4, 6.4, 6.4], material: 'concrete' },
    add: [overhead(.275, 2.6, 2, 'right', '#efefec'), overhead(.567, 2.7, 2, 'right', '#efefec'), door(.789, '#efefec', .1, 'right'), { kind: 'lantern', u: .864, face: 'right', y: 1.5 }, gableLight(.468, .8, 3.85, .85, 'right'), P.chimney(.6, -.4, 8.6, '#8a4c3d', 1, .7), drain(.888, 'right'), ...[.08, .217, .442].map(u => sash(u, .9, '#4c3a34', .9, 1.4)), door(.335, '#4c3a34', .5)],
  }],
]);

// ================================================= Burnam Road and Park Avenue

P = lot(563.28, 651.33, 4.6938, 241.55, 17.75, [560.5, 646.6]);
Q = lot(563.86, 672.85, 4.7497, 242.55, 18.25, [561.9, 669.4]);
picture(5412, 'Burnam Road', [538.74, 683.24], [
  // White lap ranch with black eaves, corner trim and roof: dark garage opening at the left, a grey board deck rail in front of
  // a wide window group, one tall sash near the corner.
  [11019, {
    parts: [P(-9, 9.2, -5.2, 3.5, 3.15, 5.2, 'hip', 'u')], style: siding('#e8ebe6', '#4d4e54', '#25262a'), fit: inside(base(.35)), driveway: P.drive(6, 5, 3, 13), maxDistance: 45,
    add: [overhead(.143, 2.6, 2.1, 'front', '#38383a'), three(.631, 2.7, .55, 1.85), framed(sash(.898, .65, null, 1.35, 1.2), '#25262a'), ...[.006, .242, .997].map(u => boards('front', u - .008, u + .008, 0, 2.8, '#25262a', 'wood', { projection: .05 })), porch(.253, .727, 1.7, 'none', 0, { railing: true, colour: '#8f8a80', deckColour: '#8f8a80' }), sash(.473, .95, null, 1.2, .95, 'right')],
    planting: [bush(.837, 1.6, .9, '#6f9440', .8), bush(.969, 1.4, .6, '#7fa04c', .8)],
  }],
  // White lap ranch, salmon-brown roof with a white verge where the porch end steps forward: red shutters, a charcoal brick
  // apron, a white storm door and a cedar planter.
  [11020, {
    extra: { front: 4.7497 }, parts: [Q(-7.8, 2.2, -4.7, 4.7, 2.85, 4.75, 'gable', 'u', roofed), Q(2.1, 8.5, -4.7, 3.7, 2.8, 4.5, 'gable', 'u'), ...rooms(Q, 2.85, [-7.8, -3.7, -4.7, 4.6], [-3.7, 2.2, -4.7, 3.5])], style: siding('#eeeeea', '#a27366', trim), fit: { ...inside(base(.35)), streetDetails: [front(Q, -3.7, 2.2, 4.6, (g, f) => { g.box(f, 5.7, 0, .16, 2.75, 0, .16, trim, 'PLAIN', { back: true }); g.box(f, 3, .2, 1.4, .32, -.3, .35, '#a9754c', 'WOOD'); })] }, driveway: Q.drive(-6, 4.7, 3.6),
    add: [overhead(.104, 2.4, 1.95, 'front', '#e4e8ec'), boards('front', .258, .607, 0, .8, '#4b4a4d', 'brick', { projection: .05 }), door(.325, white, .3), { kind: 'lantern', u: .371, face: 'front', y: 1.35 }, shut(pair(.479, 1.95, .9, 1.25), '#b0393c'), shut(pair(.702, 1.3, .95, 1.2), '#b0393c'), shut(sash(.917, .7, null, .95, 1.2), '#b0393c')],
    planting: [bush(.638, 1, 1.1, '#4d4a35', .7)],
  }, 5389],
]);
P = lot(454.85, 552.05, 3.891, 236.99, 35.75, [455.2, 553]);
Q = lot(429.75, 555.0, 2.8545, 235.16, 24.25, [430.3, 559]);
picture(5413, 'Park Avenue', [436.05, 584.4], [
  // Blue-grey board-sided house with stacked low gables: a double garage under a hipped tan roof out front, a strip of attic
  // windows above it, tall upper storey behind and a narrow entry wing with an arched light at the left.
  [564, {
    storeys: 2, parts: [P(-3.4, 3.4, 4.4, 8.9, 2.95, 4.5, 'hip', 'v'), P(-2.5, 3.6, -6.5, 4, 5.1, 6.95, 'gable', 'v'), P(-3.6, .8, 3.96, 5.2, 4.95, 6.4, 'gable', 'v'), P(-7.4, -2.46, -6.6, 1.3, 4.6, 6.3, 'gable', 'u')], style: { wall: 'wood', wallColour: '#717985', roofColour: '#a38f79', trim }, fit: inside(base(.12)), driveway: P.drive(0, 8.9, 5.6),
    add: [overhead(.673, 4.9, 1.95, 'front', '#3a332f'), ...[.409, .941].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.7 })), { ...glass('front', .536, 2.4, 4.15, .55, trim, [2, 1]), wallAt: P.world(-1.5, 5.2) }, sash(.091, .65, null, .9, 1.6), { ...sash(.091, .95, null, 2.8, .75), style: 'arched' }, door(.218, '#5a4334', .2), drain(.019, 'right')],
    planting: [bush(.255, 1.8, 1.5, '#d3b53a', 1.6), bush(.091, 1.6, .9, '#6f9440', 1.6), bush(.036, 1.7, 1.4, '#cbb845', 2.6), bush(.4, .7, .7, '#c06d7c', .7), bush(.955, .7, .8, '#c06d7c', .7), bush(.982, 1.6, 1.1, '#a9b86a', 2)],
  }],
  // Split-foyer with red-brown brick below and at the entry; a blue panelled bay with a steep white-edged gable overhangs
  // the two pale garage doors, white rail at the front step.
  [566, {
    storeys: 2, parts: [Q(-7.8, 7.8, -4.9, 4.1, 3.5, 5.4, 'gable', 'u'), Q(-7.8, -.9, 0, 4.9, 3.45, 5.5, 'gable', 'v', roofed), ...rooms(Q, 3.45, [-7.8, -.9, 4.05, 4.9])], style: brick('#8a5445', '#a08b79', trim), fit: { ...inside(base(.12)), floor: 234.43, streetDetails: [front(Q, -7.8, -.9, 4.94, (g, f) => { const blue = '#5f6f7c', t = trim; g.box(f, -.06, 1.12, 7.02, 2.33, .1, .1, blue, 'PLAIN', { bottom: true }); g.face([f.p(-.05, 3.44, .1), f.p(6.95, 3.44, .1), f.p(3.45, 5.46, .1)], blue, 'PLAIN', f.n); for (const u of [1.7, 3.4, 5.1]) g.quad(f, u, 3.2, .03, u === 3.4 ? 2.15 : 1.1, .115, '#4e5d6a'); for (const u of [0, 6.78]) g.quad(f, u, 1.12, .12, 2.33, .12, t); g.quad(f, 0, 1.1, 6.9, .13, .12, t); for (const u of [1.15, 4.7]) { g.quad(f, u, 1.5, 1.05, 1.8, .13, t); g.quad(f, u + .1, 1.6, .85, 1.6, .15, '#4b5a66', 'GLASS'); g.quad(f, u + .1, 2.38, .85, .05, .17, t); } })] }, driveway: Q.drive(-4.3, 4.9, 6.4),
    add: [overhead(.111, 2.7, 1.95, 'front', '#d9d3c4'), overhead(.33, 2.75, 1.95, 'front', '#d9d3c4'),  door(.506, '#8d6a43', .9), { ...pair(.77, 1.6, 2.95, 1.2) }, pair(.77, 1.6, .95, .8), porch(.455, .59, 1.4, 'none', 0, { railing: true, colour: trim, concreteColour: '#b8b0a3', floorOffset: .85 })],
  }],
]);

// ================================================= Deringer Drive

P = lot(-644.3, 422.45, 4.702, 224.68, 17.5, [-646.8, 422.4]);
picture(5414, 'Deringer Drive', [-669.87, 414.63], [
  // White lap ranch behind a maple, grey hip roof: cream garage door, a wide window with dark green shutters and a green
  // front door on a long timber step.
  [501, {
    parts: [P(-9.5, 9.4, -2.6, 6.3, 2.95, 4.4, 'hip', 'u'), P(-9.5, -5.5, -6.5, -2.5, 2.9, 4, 'hip', 'v')], style: siding('#efefec', '#85868a', trim), fit: inside(base(.2)), driveway: P.drive(-7, 6.3, 5.4),
    add: [overhead(.132, 2.9, 2.2, 'front', '#e8e4d5'), shut(three(.376, 2.9, 1, 1.15), '#2f4b40'), door(.542, '#e9e9e4', .2), boards('front', .513, .52, 0, 2.2, '#2f5a48', 'wood', { projection: .05 }), boards('front', .565, .571, 0, 2.2, '#2f5a48', 'wood', { projection: .05 }), shut(pair(.735, 1.3, 1.2, 1), '#2f4b40'), shut(sash(.905, .85, null, 1.2, 1), '#2f4b40'), stoop(.476, .64, 1.2, { deckColour: '#9a8a70', concreteColour: '#9a8a70' })],
  }, 5035],
]);

// ================================================= Rural lanes in the woods, June 2023

P = lot(1381.64, 1150.85, 6.319, 227.81, 20, [1381.6, 1150.8]);
picture(5417, 'East 10th Street', [1386.49, 1130.3], [
  // Plain gable end in tan-brown lap under a green metal roof: white octagonal vent, grey meter box with its conduits, a
  // concrete base and a row of young lilacs.
  [199137994, {
    extra: { front: 6.319 }, parts: [P(-3.8, 3.7, -6.2, 5.9, 3.45, 4.7, 'gable', 'v')], style: steelRoof(siding('#a59786', '#33503f', '#e8e8e2')), fit: { ...inside(P.raise(.8, '#a19f97', 'concrete')), blankFaces: ['front'], streetDetails: [front(P, -3.8, 3.7, 5.94, (g, f) => { disc(g, f, 3.72, 4.05, .28, .05, trim, 0, 2 * Math.PI, 8); g.box(f, 3.4, 1.55, .4, .85, .14, .14, '#6d7276'); g.box(f, 3.05, 1.6, .22, .25, .1, .1, '#6d7276'); g.box(f, 3.15, .4, .05, 1.2, .07, .05, '#8b8f92'); g.box(f, 3.5, .4, .07, 1.2, .07, .05, '#8b8f92'); g.box(f, 4, 1.75, .2, .2, .08, .08, '#c9c2b2'); g.quad(f, 4.06, 1.9, .02, 2.3, .03, '#3a3a38'); })] },
    add: [sash(.727, .9, null, .9, 1.2, 'left'), sash(.273, .9, null, .9, 1.2, 'right')], planting: [bush(.027, 1, 2, '#7f9a55', 1.9), bush(.12, 1, 2.1, '#7f9a55', 1), bush(.427, 1.2, 1.4, '#7f9a55', 2), bush(.907, 1.4, 2.6, '#5b7a3c', .9)],
  }],
]);

// ================================================= Hillside houses off the north-east loop

P = lot(1146.6, 68.72, 5.2438, 239.07, 14, [1146.4, 69.2]);
picture(5418, 'Lakeview Drive', [1111.43, 72.38], [
  // Big tan split-level on a ledgestone base: three tan garage doors at grade, two white-railed stairs up to a columned
  // entry with blue arched windows, a wide front gable, and a low-eaved garage wing at the right end.
  [658291149, {
    extra: { front: 5.2438 }, storeys: 2, parts: [P(-11.2, 5.8, -5.2, 4.4, 3.85, 7.2, 'gable', 'u'), P(-4.6, 2.7, 0, 5.3, 3.85, 6.5, 'gable', 'v', roofed), ...rooms(P, 3.85, [-2.1, 2.7, 4.36, 5.3]), P(-6.4, -3.2, 3.5, 6.4, 3.4, 5.1, 'gable', 'v', roofed), P(5.76, 10.8, -4.5, 5.5, 1.35, 4.4, 'gable', 'u')], style: siding('#bfae95', '#a48f7d', '#ebe6da'),
    fit: { ...inside(base(.1)), floor: 238.3, streetDetails: [posts(P, [[-6.25, 6.25], [-3.35, 6.25]], 1.8, 3.4, trim, .24)] }, driveway: P.drive(4, 5.4, 9, 13),
    add: [boards('front', 0, .486, 0, 1.95, '#a28d76', 'stone'), boards('front', .614, .636, 0, 1.95, '#a28d76', 'stone'), boards('front', .755, .773, 0, 1.95, '#a28d76', 'stone'), boards('front', .486, .755, 1.84, 1.95, '#a28d76', 'stone'), boards('front', .773, .83, 0, 2, '#a28d76', 'stone'), boards('front', .952, 1, 0, 2, '#a28d76', 'stone'), boards('front', .83, .952, 1.88, 2, '#a28d76', 'stone'), overhead(.55, 2.7, 1.75, 'front', '#c9b8a0'), overhead(.695, 2.5, 1.75, 'front', '#c9b8a0'), overhead(.891, 2.6, 1.8, 'front', '#c9b8a0'), pair(.527, 1.75, 2.95, 1.35), sash(.7, .85, null, 2.95, 1.35), sash(.073, .8, null, 2.95, 1.4), { ...sash(.109, .8, null, .85, .6) }, ...[.205, .245, .282].map(u => ({ ...framed(sash(u, .6, null, 2.6, 1.8), '#5b7fc9'), style: 'arched' })), { ...door(.373, '#5d7485', 1.9) }, porch(.209, .409, 2, 'none', 0, { railing: true, colour: trim, concreteColour: '#b9ab97', floorOffset: 1.85, stepAt: .5 }), sash(.28, 1, null, .75, .7, 'right')],
  }],
]);
P = lot(1105.74, 42.96, 2.3257, 237.2, 24, [1104.4, 42.2]);
picture(5419, 'Lakeview Drive', [1111.43, 72.38], [
  // Large warm brick house with steep tan roofs: twin gables and a brick dormer with an arched window over a white-columned
  // porch, tall grid window, and a broad front-gabled garage with two carriage doors and an arched attic light.
  [80393426, {
    storeys: 1, extra: { front: 2.3257, ...P.outline([-10.4, -9.4], [9.7, -9.4], [9.7, 8.3], [-10.4, 8.3]) }, parts: [P(-10.4, 7.3, -9.3, 6.2, 3, 8.8, 'hip', 'u', roofed), P(-10.3, -4.9, 1, 6.35, 3.05, 6, 'gable', 'v', roofed), P(-8.3, -4.9, 5, 8.1, 3.05, 4.7, 'gable', 'v', roofed), P(.2, 9.7, -1.3, 8.2, 3.25, 7.5, 'gable', 'v'), ...rooms(P, 3, [-10.4, -4.86, -9.3, 4.2], [-4.9, .24, -9.3, 6.1], [.2, 7.3, -9.3, -1.26])],
    style: brick('#94735f', '#a48f7b', trim), fit: { ...inside(base(.35)), streetDetails: [posts(P, [[-10.2, 6.2], [-8.35, 7.95], [-7.95, 7.95], [-5.05, 7.95]], 0, 2.72, trim, .22), front(P, -10.1, -8.4, 6.3, (g, f) => { for (const y of [.5, 1.25]) g.box(f, 0, y, f.L, .08, 0, .08, trim, 'PLAIN', { back: true, bottom: true }); for (let u = .1; u < f.L; u += .22) g.box(f, u, .5, .06, .75, 0, .06, trim, 'PLAIN', { back: true }); }), front(P, .2, 9.7, 8.24, (g, f) => { g.quad(f, 4.05, 4.35, 1.3, 1.1, .04, trim); disc(g, f, 4.7, 5.44, .65, .04, trim, 0, Math.PI, 10); disc(g, f, 4.7, 5.44, .54, .06, '#5a6b78', 0, Math.PI, 10); for (const u of [4.13, 4.75]) g.quad(f, u, 4.43, .52, .95, .06, '#5a6b78', 'GLASS'); }), front(P, -5.4, -2.2, 4.9, (g, f) => { const b = '#94735f', r = '#a48f7b'; g.box(f, .1, 3.6, 3, 1.9, 0, 3.2, b, 'BRICK'); g.face([f.p(.1, 5.5, 0), f.p(3.1, 5.5, 0), f.p(1.6, 7.3, 0)], b, 'BRICK', f.n); for (const [a, c] of [[-.25, 1.6], [3.45, 1.6]]) g.face([f.p(a, 5.05, .3), f.p(c, 7.5, .3), f.p(c, 7.5, -4), f.p(a, 5.05, -4)], r, 'SHINGLE'); for (const [a, c] of [[-.25, 1.6], [3.45, 1.6]]) g.face([f.p(a, 5.05, .31), f.p(c, 7.5, .31), f.p(c, 7.25, .31), f.p(a, 4.8, .31)], trim, 'PLAIN', f.n);
        disc(g, f, 1.6, 5.35, .62, .05, trim, 0, Math.PI, 10); disc(g, f, 1.6, 5.35, .5, .07, '#5a6b78', 0, Math.PI, 10); g.quad(f, .98, 4.1, 1.24, 1.25, .05, trim); for (const u of [1.08, 1.63]) g.quad(f, u, 4.2, .49, 1.12, .07, '#5a6b78', 'GLASS'); }),
        front(P, -8.3, -4.9, 8.12, peakFace(3.1, 4.65, '#94735f', 'BRICK')), front(P, -10.3, -4.9, 6.37, peakFace(3.1, 5.95, '#94735f', 'BRICK'))] }, driveway: P.drive(5, 8.2, 7.5),
    add: [grid(sash(.383, 1.7, null, .85, 1.65), [4, 4]), door(.169, white, .3), sash(.129, .35, null, .1, 2), sash(.209, .35, null, .1, 2), pair(.055, 1.4, .8, 1.5), stoop(.01, .269, 2, { concreteColour: '#b98e76', deckHeight: .3 }), overhead(.647, 2.7, 2.35, 'front', '#f2f2ef', { windows: 4 }), overhead(.846, 2.8, 2.35, 'front', '#f2f2ef', { windows: 4 }), ...[.555, .744, .945].map(u => ({ kind: 'lantern', u, face: 'front', y: 1.8 })), drain(.532), ...[.189, .446].map(v => pair(v, 1.5, .8, 1.5, 'left'))],
    planting: [bush(.05, 1.4, .7, '#8fae52', 3.4), bush(.249, .8, .7, '#6d8a49', 2.4)],
  }],
]);

// ================================================= Industrial Road and Bryan Street, 2026

P = lot(1133.45, 910.64, -.0141, 234.82, 15.5, [1136.6, 907.5]);
Q = lot(1133.45, 930.13, 4.7048, 235.63, 20, [1137.1, 931.7]);
picture(5420, 'Alexander Street', [1109.88, 921.94], [
  // Tan lap ranch side-on to the road: a wide garage under a hip at the south end, brown deck rail and stair, two stacked
  // front gables, and a boxed bay window under its own dark hipped cap behind three rose bushes.
  [573069812, {
    extra: { front: -.0141 }, parts: [P(-6.8, 6, -7, 1.1, 3.4, 5.35, 'gable', 'u'), P(-1.3, 6.7, 1.04, 6.9, 3.1, 4.6, 'hip', 'v'), P(5.96, 6.85, -6.4, -1.5, 3.3, 4.75, 'gable', 'u')], style: siding('#d2c8b6', '#a5988c', trim), fit: { ...inside(P.raise(.9, '#a8a196', 'block')), streetDetails: [side(P, 'right', 7.5, -1.5, 1.7, (g, f) => { const b = '#54392e', k = '#5d4336'; g.box(f, .7, 0, 2.5, .9, 0, 1.5, k, 'WOOD', { back: true }); for (let i = 0; i < 3; i++) g.box(f, .4 - i * .3, 0, .3, .68 - i * .22, -.1, 1.2, k, 'WOOD', { back: true }); g.box(f, .7, 1.75, 2.5, .08, 0, .08, b, 'WOOD', { back: true, bottom: true }); for (let u = .7; u < 3.2; u += .26) g.box(f, u, .9, .06, .85, 0, .06, b, 'WOOD', { back: true }); g.face([f.p(-.3, .95, 0), f.p(.7, 1.72, 0), f.p(.7, 1.83, 0), f.p(-.3, 1.06, 0)], b, 'WOOD', f.n); for (const u of [-.3, .1, .45]) g.box(f, u, 0, .07, 1.2 + u * .75, 0, .07, b, 'WOOD', { back: true }); }), side(P, 'right', 6.9, -5, -2.8, (g, f) => { g.box(f, 0, 1.75, 2.2, 1.55, .45, .45, '#f0efea', 'PLAIN', { bottom: true }); g.quad(f, .5, 1.88, 1.2, 1.28, .47, '#7a8791', 'GLASS'); for (const u of [.08, 1.76]) { g.quad(f, u, 1.88, .36, .6, .47, '#7a8791', 'GLASS'); g.quad(f, u, 2.54, .36, .62, .47, '#7a8791', 'GLASS'); } g.face([f.p(-.12, 3.28, .6), f.p(2.32, 3.28, .6), f.p(1.8, 3.68, .05), f.p(.4, 3.68, .05)], '#514c4d', 'SHINGLE'); g.face([f.p(-.12, 3.28, .6), f.p(.4, 3.68, .05), f.p(-.12, 3.28, 0)], '#514c4d', 'SHINGLE'); g.face([f.p(2.32, 3.28, .6), f.p(2.32, 3.28, 0), f.p(1.8, 3.68, .05)], '#514c4d', 'SHINGLE'); })] },
    driveway: { path: [P.world(17, 4.6), P.world(12, 4), P.world(6.8, 3.6)], widths: [4.6, 4.6, 4.6], material: 'concrete' },
    add: [overhead(.245, 4.4, 2.15, 'right'), { kind: 'lantern', u: .05, face: 'right', y: 1.6 }, pair(.55, 1.5, 1, 1.25, 'right'), vent(.781, 3.05, 'right', .5, .5, '#d9d1c1'), drain(.612, 'right'),  ...[.868, .766, .575].map(u => sash(u, .75, null, 1.1, 1.2, 'back'))],
    planting: [bush(.612, 1.7, 1.4, '#7f8f52', 1, 'right'), bush(.748, 1.6, 1.4, '#8b9a58', 1.1, 'right'), bush(.892, 1.9, 1.5, '#a3ab72', 1, 'right')],
  }, 4905],
  // Cream-yellow ranch, salmon-brown hip roof: a double garage door fills the left end, grey sashes on a shaded porch beside it.
  [635253068, {
    parts: [Q(-1.6, 7.8, -7.3, 7.2, 3.2, 4.9, 'hip', 'v', roofed), Q(-7.6, -1.5, 0, 7.2, 3.2, 4.2, 'hip', 'u', roofed), ...rooms(Q, 3.2, [-7.5, -.9, .1, 7.1], [-.94, 7.7, -7.2, 5.2])], style: siding('#ebe4c6', '#a77466', trim), fit: { ...inside(base(.2)), streetDetails: [front(Q, -.8, 7.7, 7, (g, f) => { for (const u of [4.2, 8.35]) g.box(f, u, 0, .13, 2.95, 0, .13, trim, 'PLAIN', { back: true }); })] }, driveway: Q.drive(-4.25, 7.2, 5.6),
    add: [overhead(.211, 5, 2.2), { kind: 'lantern', u: .023, face: 'front', y: 1.6 }, framed(pair(.559, 1.7, 1.15, 1.2), '#4b4d50'), door(.684, white, .2), pair(.862, 1.8, 1, 1.3), drain(.431)],
  }, 4905],
]);

// ================================================= Behind Walnut and Brunswick Streets

P = lot(-106.69, 1952.35, 4.7497, 237.68, 15, [-106.7, 1952.3]);
picture(5421, 'Monroe Street', [-125.74, 1969.62], [
  // White ribbed-metal shop with green corner and eave trim, a low gable over a white overhead door and one small window in
  // the south wall.
  [949414280, {
    from: 'house', kind: 'garage', extra: { front: 4.7497, ...P.outline([-2, -4.9], [5.6, -4.9], [5.6, 4.7], [-2, 4.7]) }, parts: [P(-2, 5.6, -4.9, 4.7, 3.5, 4.5, 'gable', 'v')], style: steel('#e3e5de', '#d9ddd8', '#3f6b52'), fit: { ...inside(base(.1)), ...shop },
    add: [overhead(.487, 3.1, 2.7, 'front', '#eceee9'), framed(sash(.49, .8, null, 1.2, .85, 'right'), trim)], planting: [bush(.135, 1.8, 1.3, '#6f7f4a', .9, 'right')],
  }],
]);
P = lot(-149.61, 1975.06, 4.6952, 236.36, 19, [-150.1, 1978.5]);
picture(5422, 'Monroe Street', [-125.74, 1969.62], [
  // Seen from behind: white ranch, brown hip roof with a square metal flue, a wide patio door under a flat link roof, a bank
  // of three sashes, and a flat-roofed wing at the left.
  [225318629, {
    parts: [P(-8.7, 5.3, -.7, 8.6, 3, 4.5, 'hip', 'u'), P(4.3, 8.7, -8.6, 3, 2.95, 3.05, 'flat', 'u')], style: siding('#e8e9e2', '#7f6456', trim), fit: inside(base(.25)),
    add: [glass('back', .322, 1.9, .05, 2.3, '#8d8a80', [2, 1]), three(.529, 1.9, 1.2, 1.35, 'back'), framed(sash(.661, .65, null, 1.6, .95, 'back'), '#8d8a80'), sash(.879, .9, null, 1.2, 1.2, 'back'), { ...overhead(.098, 2.8, 2, 'back', '#dfe0db') }, { ...sash(.256, .65, null, 1.2, 1.1, 'left'), wallAt: P.world(4.3, -4.2) }, P.chimney(.1, 2.6, 5.7, '#aeb2b3', .5, .5, 'metal'), ...[.155, .328, .672].map(u => pair(u, 1.5, 1, 1.3)), door(.5, white, .3), { kind: 'service-meter', face: 'back', u: .609 }],
    planting: [bush(.937, 3, 2.2, '#6d8f3c', 1.4, 'back')],
  }],
]);

// ================================================= Vine Street

P = lot(409.98, 1890.37, 1.5623, 237.93, 21.75, [410, 1890.4]);
Q = lot(405.06, 1863.89, 1.5535, 237.49, 26.5, [405.6, 1863.9]);
picture(5423, 'Vine Street', [431.48, 1890.31], [
  // Narrow cream gable-fronted cottage on a stone base behind a maple: white door at the head of a three-step timber stair.
  [600027702, {
    extra: { front: 1.5623 }, parts: [P(-3.2, 3.2, -8.7, 8.7, 3.3, 5.3, 'gable', 'v')], style: siding('#e8e6da', '#8b8681', trim), fit: inside(P.raise(.65, '#a29b8c', 'stone')),
    add: [door(.656, white, .4), porch(.555, .766, 1.2, 'none', 0, { colour: '#6d655c', deckColour: '#6d655c' }), sash(.281, 1, null, .9, 1.4), ...[.787, .557, .27].map(v => sash(v, .8, null, .9, 1.4, 'left')), ...[.213, .443, .73].map(v => sash(v, .8, null, .9, 1.4, 'right'))],
  }],
  // Long white L-shaped house, pink-brown roof: a timber deck and stair at the corner door, paired sashes with window air
  // conditioners, a taller gabled block behind the hipped front wing.
  [233098364, {
    parts: [Q(-13.8, 13.6, 7.6, 16.5, 2.95, 4.5, 'hip', 'u'), Q(-13.6, -5.2, -16.8, 9, 3.4, 5.2, 'gable', 'v', roofed), ...rooms(Q, 3.4, [-13.6, -5.2, -16.8, 7.64])], style: siding('#efefeb', '#b2958a', trim), fit: { ...inside(Q.raise(.55, '#a9a59b', 'concrete')), streetDetails: [side(Q, 'left', -16.1, 10.4, 15.1, (g, f) => { g.quad(f, 0, .05, 4.7, .55, .02, '#8a7a5c', 'WOOD'); })] }, maxDistance: 45,
    add: [...[.094, .246].map(u => pair(u, 1.5, .8, 1.25)), ...[.083, .235].map(u => ({ kind: 'cladding', face: 'front', u0: u - .011, u1: u + .011, y0: .82, y1: 1.2, colour: '#cfcdc6', material: 'metal', projection: .3 })), overhead(.396, 3.4, 1.9), { kind: 'service-meter', face: 'front', u: .172 }, ...[.575, .722, .886].map(u => pair(u, 1.4, .9, 1.2)), door(.943, '#2d2b2c', .5, 'left'), { kind: 'lantern', u: .916, face: 'left', y: 1.7 }, sash(.817, .85, null, .95, 1, 'left'), ...[.709, .3].map(v => sash(v, .85, null, 1, 1, 'left')), ...[.568, .435].map(v => pair(v, 1.3, 1, 1, 'left')),
      { ...porch(.817, .958, 2.4, 'none', 0, { railing: true, colour: '#a58d66', deckColour: '#a58d66', stepAt: .95 }), face: 'left' }],
  }],
]);

// ================================================= Washington Street, the 2025 picture

P = lot(105.38, 1431.32, 1.5769, 242.12, 32.75, [105.4, 1434.8]);
Q = lot(103.78, 1384.7, 6.2759, 241.66, 35.25, [96.9, 1380.7]);
picture(5424, 'North Washington Street', [150.13, 1407.32], [
  // Lindley Funeral Home: cream ribbed mansard all round a low flat building, dark brown board walls set back behind a brick
  // apron, a tall brick pylon with the name in script, and a drive-through under the canopy at the right end. Behind, toward
  // Cherry Street, cream ribbed steel with three garage bays, the middle one open (1108).
  [689638780, {
    extra: { cherryBlock: undefined }, kind: 'commercial', parts: [P(-3.1, 15.8, 3.5, 22.8, 4.7, 4.7, 'flat', 'u'), P(-3.2, 6, -18, 3.54, 4.6, 4.6, 'flat', 'u'), P(-19.6, -3.14, -23.6, -12.6, 4.2, 4.2, 'flat', 'u'), P(15.84, 19.4, 3.5, 23.6, 4.05, 4.15, 'flat', 'u', roofed)], maxDistance: 60,
    style: { wall: 'metal', wallColour: '#dddaca', roofColour: '#cfccbd', roofMaterial: 'membrane', trim: '#dcd9c8' }, fit: { ...inside(base(.12)), ...shop, streetDetails: [posts(P, [[19.2, 23.4], [19.2, 17], [19.2, 10.4], [19.2, 3.8]], 0, 4, '#6b655c', .18), front(P, -3.2, 19.5, 23.7, (g, f) => {
      const cream = '#dddac6', rib = '#c4c0aa', b = '#8e5a48', L = f.L; g.face([f.p(-.3, 3.95, .7), f.p(L + .4, 3.95, .7), f.p(L - .4, 5.6, 0), f.p(.2, 5.6, 0)], cream, 'PLAIN', f.n); g.box(f, -.3, 3.8, L + .7, .16, .7, 1.5, '#b9b5a3', 'PLAIN', { bottom: true }); for (let u = .4; u < L - .5; u += .78) g.face([f.p(u, 3.97, .74), f.p(u + .07, 3.97, .74), f.p(u + .07, 5.58, .03), f.p(u, 5.58, .03)], rib, 'PLAIN', f.n);
      g.box(f, 0, 0, 19, 1.3, .35, .3, b, 'BRICK'); g.box(f, 9.3, 0, 2.25, 3.9, .6, .5, b, 'BRICK'); g.box(f, 17.9, 0, 1.15, 3.9, .5, .9, b, 'BRICK'); for (const [a, c] of [[8.6, 9.3], [12.25, 11.55], [17.2, 17.9]]) g.face([f.p(a, 1.3, .36), f.p(c, 1.3, .36), f.p(c, 2.1, .36)], b, 'BRICK', f.n);
      g.label(f, 9.5, 3.05, 1.8, .55, .63, 'Lindley', '#e6dcc4'); g.label(f, 9.6, 2.62, 1.65, .3, .63, 'FUNERAL', '#e6dcc4'); g.label(f, 9.9, 2.24, 1.05, .3, .63, 'HOME', '#e6dcc4'); disc(g, f, 12.9, 3, .46, -.6, '#eceeec'); disc(g, f, 12.9, 3, .36, -.58, '#3b4650'); disc(g, f, 12.9, 3.03, .16, -.56, '#eceeec'); }),
      side(P, 'right', 15.82, 3.5, 22.8, (g, f) => { g.quad(f, 0, 0, f.L, 3.8, .02, '#d9d5c1', 'METAL'); for (const u of [2, 6, 10, 14]) g.box(f, u, 0, .8, 3.8, .14, .14, '#8e5a48', 'BRICK'); }),
      side(P, 'right', 19.5, 3.5, 23.7, (g, f) => { const L = f.L; g.face([f.p(-.7, 3.95, .7), f.p(L, 3.95, .7), f.p(L, 5.6, 0), f.p(0, 5.6, 0)], '#dddac6', 'PLAIN', f.n); for (let u = .3; u < L; u += .78) g.face([f.p(u, 3.97, .74), f.p(u + .07, 3.97, .74), f.p(u + .07, 5.58, .03), f.p(u, 5.58, .03)], '#c4c0aa', 'PLAIN', f.n); g.face([f.p(0, 5.6, 0), f.p(L, 5.6, 0), f.p(L, 5.4, -3.8), f.p(0, 5.4, -3.8)], '#cfccbd', 'PLAIN'); })] },
    add: [boards('front', 0, 1, -.2, 4.6, '#4a3b37', 'wood'), ...[.63, .706, .859, .946].map(u => glass('front', u, .75, 1.2, 1.9, '#2a2422')),
      ...[[-7.19, 6.48], [-13.42, 4.82, { openDepth: 6 }], [-17.62, 2.84]].map(([u, w, open]) => ({ ...overhead((15.8 - u) / 35.4, w, 3.2, 'back', '#f3efe2', open), wallAt: P.world(u, -23.6) }))],
    planting: [...[.525, .576, .655, .78, .842, .904, .977].map((u, i) => bush(u, 1.4, i % 2 ? .75 : .95, i % 2 ? '#7a5c4c' : '#4f6b33', 1.5)), ...[.616, .712, .746, .873, .944].map(u => bush(u, 1, .6, '#8b9a5a', 2.2))],
  }, 1108],
  // Municipal utilities office in warm red brick with a flat parapet: a white ribbed canopy runs round it, a glass entry beside a brick pier,
  // a window over stone and a long stone wall with the name face the street; grey stone strips hold the paired windows of the north side.
  [505429226, {
    kind: 'commercial', from: 'house', parts: [Q(-23.3, 23.2, -13.6, 13.5, 4.6, 4.6, 'flat', 'u')], style: brick('#a9614c', '#bdbab1', '#e8e6df'), maxDistance: 60,
    fit: { ...inside(base(.12)), ...shop, streetDetails: [side(Q, 'left', -23.34, -13.6, 13.5, (g, f) => { const w = '#e9e8e2'; g.box(f, -1, 3.72, f.L + .3, .3, 1.1, 1.1, w, 'METAL', { bottom: true }); g.quad(f, 0, 5.12, f.L, .2, .05, '#cfc8bb'); g.box(f, 5.3, 0, 1.25, 3.72, 1, 1, '#a9614c', 'BRICK'); g.quad(f, 2.8, .1, 2.5, 1.5, .03, '#7f6a5c', 'STONE'); for (const u of [.05, 5, 11.4]) g.box(f, u, 0, .1, 3.7, 1, .1, w);
      g.quad(f, 12.5, 0, 3.1, 1.45, .03, '#77695f', 'STONE'); g.box(f, 15.6, 0, 7.9, 3.72, .3, .3, '#8b7868', 'STONE'); g.quad(f, 22.4, .9, .8, .95, .32, w); g.quad(f, 22.48, .98, .64, .79, .34, '#2c3338', 'GLASS');
      g.label(f, 18.1, 3, 2.9, .34, .32, 'CHILLICOTHE', '#eceae4'); g.label(f, 18.1, 2.52, 1.4, .56, .32, 'CMU', '#a8483f'); g.label(f, 18.1, 2.06, 3.3, .26, .32, 'MUNICIPAL UTILITIES', '#eceae4'); }),
      front(Q, -23.3, 23.2, 13.54, (g, f) => { g.quad(f, 0, 5.12, f.L, .2, .05, '#cfc8bb'); for (let u = 4.3; u < 44; u += 5.2) { g.quad(f, u, 0, 2.3, 5.12, .03, '#75706c', 'STONE'); g.quad(f, u + .04, 1.72, 2.22, 1.62, .05, '#e9e8e2'); for (const a of [.12, 1.16]) g.quad(f, u + a, 1.8, .94, 1.46, .07, '#3a4449', 'GLASS'); g.quad(f, u + .04, 2.34, 2.22, .07, .08, '#e9e8e2'); } }),
      { ...front(Q, 23.2, -23.3, -13.62, (g, f) => { g.box(f, 0, 3.72, f.L, .3, 1.1, 1.1, '#e9e8e2', 'METAL', { bottom: true }); g.quad(f, 0, 5.12, f.L, .2, .05, '#cfc8bb'); for (const u of [6, 19, 32, 44.5]) g.box(f, u, 0, .1, 3.7, .12, .1, '#e9e8e2'); }) }] },
    add: [glass('left', .149, 2.3, 1.7, 1.9, '#d9d4c8', [2, 1]), glass('left', .282, 2.1, .1, 3.4, '#4a4f52', [2, 2]), glass('left', .518, 3, 1.5, 1.85, '#d9d4c8', [3, 2]), glass('back', .916, 2.3, 1.7, 2, '#d9d4c8', [2, 1]), ...[.766, .692, .613, .535, .456, .37, .284, .198, .112].map(u => framed(sash(u, .95, null, 1.7, 1.5, 'back'), '#d9d4c8'))],
    planting: [bush(.074, 2, 1.1, '#9fc04a', 1, 'left'), bush(.125, 1.4, 1, '#a9c956', 1.1, 'left')],
  }, 6217],
]);

// ================================================= The south works: warehouses and the mill on Mitchell Avenue

P = lot(-15.67, 2476.84, 6.2332, 231.65, 17, [-15.7, 2476.8]);
picture(5425, 'Madison Street', [-34.0, 2454.32], [
  // White metal warehouse of four gabled bays side by side: two open bays at the far end, a tall overhead door with a patched
  // side door, a bank of meters, and a little lap-sided shopfront under a steep dark shingled awning at the near end.
  [560031344, {
    extra: { front: 6.2332, workshop: null }, parts: [P(-16.5, -9.1, -13.2, 13.1, 4.95, 6.05, 'gable', 'v'), P(-9.14, -.8, -13.2, 13.1, 4.9, 6, 'gable', 'v'), P(-.84, 7.2, -13.2, 13.1, 4.9, 5.95, 'gable', 'v'), P(7.16, 15.9, -13.2, 13.1, 4.75, 5.95, 'gable', 'v')], style: steel('#d9dbd6', '#b7b0a6', '#dfe0dc'),
    fit: { ...inside(base(.1)), ...shop, floor: 231.95, streetDetails: [front(P, 8.2, 13.6, 13.14, (g, f) => { g.quad(f, .2, .05, 5, 2.7, .03, '#dcdcd6', 'SIDING'); g.quad(f, 2.2, .05, 2.95, 2.2, .05, '#f0f0ec'); g.quad(f, 2.32, .07, 2.71, 2.06, .07, '#e3e4e1'); for (const y of [.55, 1.06, 1.57]) g.quad(f, 2.32, y, 2.71, .03, .08, '#c3c5c3'); g.quad(f, .88, .72, .92, 1.5, .05, '#f0f0ec'); g.quad(f, .97, .82, .74, 1.3, .07, '#4a545a', 'GLASS'); g.quad(f, .97, 1.44, .74, .05, .08, '#f0f0ec'); g.quad(f, 1.32, .82, .04, 1.3, .08, '#f0f0ec'); g.face([f.p(-.2, 2.75, 1.2), f.p(5.4, 2.75, 1.2), f.p(5.1, 3.75, .05), f.p(.1, 3.75, .05)], '#50545e', 'SHINGLE'); g.face([f.p(-.2, 2.75, 1.2), f.p(.1, 3.75, .05), f.p(-.2, 2.75, .05)], '#d9d8d2', 'PLAIN'); g.face([f.p(5.4, 2.75, 1.2), f.p(5.4, 2.75, .05), f.p(5.1, 3.75, .05)], '#d9d8d2', 'PLAIN'); }), front(P, -1.6, -.3, 13.14, (g, f) => { g.box(f, 0, .35, 1.25, .5, .3, .3, '#9da2a3'); for (const u of [.05, .65]) for (const y of [1, 1.45, 1.9]) g.box(f, u, y, .42, .38, .22, .22, '#8a8f91'); })] },
    add: [overhead(.105, 4.3, 3.45, 'front', '#2c2b2d'), overhead(.358, 4.3, 3.4, 'front', '#2c2b2d'), overhead(.588, 2.8, 3.3, 'front', '#e6e7e3'), man(.662, 'front', '#d5d7d3', 1), boards('front', .636, .682, 2.1, 3.3, '#eceee9', 'wood', { projection: .03 })],
  }],
]);
P = lot(-73.48, 2498.23, 6.2262, 231.55, 30.25, [-72.3, 2499.8]);
picture(5426, 'Madison Street', [-34.0, 2454.32], [
  // Tall tan ribbed-metal shop, dark green corner and roof trim: small paired windows high up, louvres, a white side door, a
  // low overhead door behind a row of concrete blocks and a high framed loading door at the far end.
  [470002179, {
    extra: { workshop: null, height: 7, ridge: 8.4 }, parts: [P(-26.1, -5.6, 5.9, 27.7, 7, 8.4, 'gable', 'u', { ridgeAt: P.world(-16, 12), eaves: [7.8, 7] }), P(-3, 17, -28, 5.94, 6.6, 8.2, 'gable', 'v'), P(-5.64, 14, 5.9, 17.9, 6.4, 7.6, 'gable', 'u')], style: steel('#b9b1a1', '#c9ccc6', '#3d5648'), maxDistance: 62,
    fit: { ...inside(base(.1)), ...shop, streetDetails: [front(P, -21, -10, 31, (g, f) => { for (const u of [0, 2.6, 5.2, 7.8]) g.box(f, u, -.1, 2.4, .85, 0, .8, '#c6c2b7', 'CONCRETE', { back: true }); })] },
    add: [glass('front', .058, 1.6, 3.4, .85, '#6a5a4a', [2, 1]), glass('front', .162, 1.6, 3.4, .85, '#6a5a4a', [2, 1]), overhead(.125, 2.5, 2), { ...glass('front', .406, 2.4, 2.4, 2.3, '#3c3a36'), style: 'panel' }, door(.42, white, .1), glass('left', .972, 1.7, 3.9, .9, '#6a5a4a', [2, 1]), glass('left', .891, 1.7, 3.9, .9, '#6a5a4a', [2, 1]), man(.889, 'left'), { kind: 'cladding', face: 'left', u0: .771, u1: .798, y0: 5.4, y1: 6.6, colour: '#7f7c74', material: 'metal' }, { kind: 'cladding', face: 'left', u0: .659, u1: .69, y0: 5.4, y1: 6.6, colour: '#7f7c74', material: 'metal' }],
  }],
]);
P = lot(1359.58, 2697.78, 4.104, 229.46, 19.25, [1360.8, 2698.7]);
picture(5427, 'South Mitchell Avenue', [1337.61, 2718.65], [
  // Deep blue metal elevator house on the bank behind the mill, a rust-red door in its wall, and a rust-streaked white metal
  // shed stepping down the slope in front.
  [258558130, {
    from: 'house', kind: 'industrial', extra: { front: 4.104, workshop: null, height: 10, ridge: 10.4 }, parts: [P(-3.3, 10.4, -3.3, 2.1, 9, 9.4, 'flat', 'u'), P(-3, 2.2, 2.06, 11.2, 2.75, 2.9, 'flat', 'u'), P(-3.3, 1.7, -12.4, -3.26, 5.8, 7.2, 'gable', 'v')], style: steel('#2b4f7a', '#b9bec0', '#24405f'), maxDistance: 45,
    fit: { ...inside(base(.1)), ...shop, streetDetails: [side(P, 'right', 2.22, 2.1, 11.2, (g, f) => g.quad(f, 0, 0, f.L, 3.45, .01, '#cfd4d1', 'METAL'))] }, add: [{ ...boards('front', .022, .401, 0, 5, '#cfd4d1', 'metal'), wallAt: P.world(-.4, 11.2) }, { ...boards('left', .614, 1, 0, 5, '#cfd4d1', 'metal'), wallAt: P.world(-3, 6) }, { ...boards('front', .124, .197, 0, 4.8, '#a9b4bd', 'metal', { projection: .04 }), wallAt: P.world(-.4, 11.2) }, { ...boards('front', .416, .54, 1.9, 5.3, '#8f3b36', 'metal', { projection: .06 }), wallAt: P.world(3.3, 2.1) }],
  }],
]);
P = lot(1351.74, 2720.84, 4.6996, 230.36, 11.25, [1351.8, 2721.3]);
picture(5428, 'South Mitchell Avenue', [1337.61, 2718.65], [
  // Tall pale-grey ribbed mill block with no windows, a dish light high on the wall and long rust streaks running down from it;
  // a lower white-roofed wing at the south end, all on a dark concrete footing.
  [985945790, {
    from: 'house', kind: 'industrial', extra: { workshop: null, height: 8, ridge: 9 }, parts: [P(-7.4, 1.5, -5.9, 5.9, 7.5, 8.5, 'gable', 'v'), P(1.46, 7.4, -2.3, 5.8, 3.5, 4.55, 'gable', 'u')], style: steel('#c3cad0', '#e4e6e4', '#aab2b8'), fit: { ...inside(base(.4, '#5d5b58')), ...shop, streetDetails: [front(P, -7.4, 1.5, 5.94, (g, f) => { disc(g, f, 2.75, 4.75, .22, .25, '#e6e5df'); g.box(f, 2.7, 4.7, .1, .1, .22, .22, '#8b8f92'); for (const [u, w, n] of [[2.64, .2, 4], [3.32, .17, 4], [2.34, .08, 3], [2, .05, 2]]) for (const [y, h, s, c] of [[4.2, .95, 1, '#5f3224'], [3.15, 1.05, .95, '#96633f'], [1.95, 1.2, .8, '#a9927a'], [.45, 1.5, .65, '#bfbcb4']].slice(0, n)) g.quad(f, u - w * s / 2, y, w * s, h, .02, c); })] }, maxDistance: 45,
  }, 5427],
]);
empty(448949707, 5430, 'open mown grove, June 2026', [783.25, 2500.85]);

// ================================================= Samuel Street

P = lot(-227.78, 3645.56, 1.5838, 213.2, 25.5, [-227.8, 3645.6]);
picture(5431, 'Samuel Street', [-199.92, 3619.81], [
  // Long low storage building: plain tan ribbed walls with two joint strips, white metal roof, the south third trimmed in red.
  [674712294, {
    from: 'house', kind: 'industrial', extra: { front: 1.5838, workshop: null }, parts: [P(-29.5, 29.5, -7.3, 7.3, 4.9, 5.7, 'gable', 'u')], style: steel('#bdb6a5', '#e3e5e3', '#d5d2c6'), fit: { ...inside(base(.1)), ...shop, streetDetails: [front(P, -29.5, 29.5, 7.34, (g, f) => { for (const u of [14.9, 37.2]) g.box(f, u, 0, .45, 4.75, .08, .08, '#c9c3b3', 'METAL'); g.box(f, 45.5, 4.72, 13.6, .18, .22, .2, '#a5472f', 'METAL'); })] }, maxDistance: 60,
    add: [...[-25, -20, -15, -10, -5, 0, 5, 10, 15, 20, 25].map(u => overhead(u / 59 + .5, 3, 3, 'back', '#e6e4db'))],
  }, 5432],
]);
P = lot(-224.49, 3606.63, 1.5689, 213.73, 21.75, [-225.3, 3604.8]);
picture(5432, 'Samuel Street', [-199.92, 3619.81], [
  // Old open-framed lumber shed: peeling grey boards hung inside a row of rust-brown and weathered posts, ragged rafter ends
  // under a nearly flat roof.
  [716556136, {
    from: 'house', kind: 'industrial', extra: { workshop: null }, parts: [P(-7.6, 7.7, -3.7, 3.3, 3.95, 4.2, 'flat', 'u')], style: { wall: 'wood', wallColour: '#6b7072', roofColour: '#8d867d', trim: '#7b736a', condition: 'worn' }, fit: { ...inside(base(.08)), ...shop, streetDetails: [front(P, -7.6, 7.7, 3.75, (g, f) => { const c = i => i % 4 === 2 ? '#5d3a30' : i % 2 ? '#8a8379' : '#6f675f'; for (let i = 0; i < 12; i++) g.box(f, i * 1.37, 0, .17, 4.4, 0, .17, c(i), 'PLAIN'); g.box(f, 0, 4, 15.3, .22, -.02, .1, '#5f574f'); for (let i = 0; i < 24; i++) g.box(f, i * .65, 4.4, .1, .24, .45, .9, '#7b736a', 'PLAIN'); g.box(f, -.3, 4.64, 15.9, .1, .5, 1, '#a39c93', 'PLAIN'); for (const [u, y, w] of [[.4, 3.4, 1.8], [2.4, 2.7, 2.2], [5, 3.6, 1.5], [6.8, 3, 2.3], [9.6, 3.5, 2], [12, 2.9, 1.9], [13.2, 3.7, 1.4]]) g.quad(f, u, y, w, .12, -.4, '#b9b4a4'); }),
      side(P, 'left', -8.05, -3.7, 3.3, (g, f) => { for (let i = 0; i < 6; i++) g.box(f, i * 1.36, 0, .17, 4.6, 0, .17, i % 2 ? '#5d3a30' : '#8a8379', 'PLAIN'); g.box(f, -.3, 4.62, 7.9, .1, .1, .6, '#a39c93', 'PLAIN'); })] },
    planting: [bush(.203, 2.6, 1.6, '#6d9440', 1.4), bush(.431, 3, 2.2, '#7fae46', 2), bush(.719, 2.6, 2, '#8aba4e', 1.6), bush(.902, 2.4, 1.7, '#7aa543', 2.2)],
  }],
]);

// ================================================= Graves Street west and Rosewood Lane

P = lot(-998.59, 1736.1, 3.1314, 223.16, 26.75, [-1000.3, 1739.1]);
Q = lot(-1018.97, 1738.55, 3.1268, 222.29, 24.5, [-1019, 1738.5]);
picture(5433, 'Jackson Street', [-1004.71, 1764.73], [
  // Pale blue-grey cottage: front porch on white posts with a white baluster rail and pots of flowers, white storm door, wide
  // dark window, and a lower hipped garage at the right.
  [1592385065, {
    parts: [P(-7.7, 1.4, -1.8, 8.2, 2.8, 4.6, 'gable', 'u', roofed), P(1.3, 6.6, -8.1, 4, 2.85, 4.3, 'hip', 'u'), ...rooms(P, 2.8, [-7.7, 1.34, -1.8, 6.4])], style: siding('#cfd3d8', '#8f909a', trim), fit: { ...inside(base(.35)), streetDetails: [front(P, -7.7, 1.4, 8.1, (g, f) => { for (const u of [.05, 1.9, 3.85, 6.35, 8.9]) g.box(f, u, 0, .13, 2.7, 0, .13, trim, 'PLAIN', { back: true }); })] }, driveway: P.drive(4.3, 4, 3.2),
    add: [door(.322, white, .3), three(.497, 2.3, .95, 1.15), sash(.119, 1, null, .9, 1.3), { ...overhead(.843, 2.5, 2.1), wallAt: P.world(4.35, 4) }, porch(.007, .636, 1.75, 'none', 0, { railing: true, colour: trim, concreteColour: '#b8b3a8', stepAt: .66 })],
    planting: [bush(.524, .7, .9, '#6d8f3c', 2.1), bush(.287, .5, .5, '#c46a7c', 2.1), bush(.601, .5, .5, '#c99a4c', 2.1)],
  }],
  // Slate-blue lap ranch, white shutters, dark grey hip roof, a row of burgundy barberries along a dark base.
  [1571727747, {
    parts: [Q(-9.7, 9.7, -4.2, 4.3, 3.1, 4.7, 'hip', 'u')], style: siding('#98a4b2', '#6b6c77', trim), fit: inside(Q.raise(.5, '#5c5a5a', 'block')), driveway: Q.drive(3.6, 4.3, 5, 11),
    add: [...[.088, .253].map(u => shut(sash(u, .85, null, .95, 1.15), white)), overhead(.686, 4.8, 2.1), door(.469, white, .3), shut(pair(.907, 1.5, .95, 1.15), white)], planting: [.026, .108, .18, .253, .325].map(u => bush(u, .8, .7, '#7a4650', .8)),
  }],
]);
P = lot(-1026.0, 1977.1, -.0731, 222.9, 17, [-1025, 1978.8]);
picture(5434, 'Jennings Place', [-1045.95, 1957.06], [
  // Long cream lap ranch, dark brown roof, pictured in 2013: a small cream gable with a black iron eagle over the door and
  // front window, navy shutters, and a lower wing with a wide three-part window at the west end.
  [1589268636, {
    parts: [P(-9.6, 6.7, -2, 6.4, 2.85, 4.9, 'gable', 'u'), P(6.66, 9.8, -6.4, 1.6, 2.75, 4.7, 'gable', 'u')], style: siding('#e3dccc', '#665850', trim), fit: { ...inside(base(.3)), streetDetails: [front(P, 2.4, 6.8, 7.02, (g, f) => { g.face([f.p(.95, 3.62, .02), f.p(2.1, 3.42, .02), f.p(2.2, 3.62, .02), f.p(2.3, 3.42, .02), f.p(3.45, 3.62, .02), f.p(2.6, 3.32, .02), f.p(2.2, 3.12, .02), f.p(1.8, 3.32, .02)], '#26262a', 'PLAIN', f.n); })] },
    add: [overhead(.088, 2.8, 2.1), shut(sash(.531, .95, null, .85, 1.4), '#363c58'), sash(.309, .95, null, .85, 1.4), peak(.619, .845, 1.35, .6), door(.701, '#e9e7df', .3), pair(.789, 1.3, .75, 1.55), stoop(.639, .753, 1.3, { concreteColour: '#b8b2a6' }), { ...shut(three(.918, 2.3, .6, 1.6), '#363c58'), wallAt: P.world(8.2, 1.6) }, pair(.783, 1.3, .8, 1.4, 'right'), drain(.832)],
    planting: [bush(.784, 2.2, .8, '#55642f', 1), bush(.588, 1, .6, '#6b6a3c', .8), bush(.526, 1, .5, '#8a6a58', .8)],
  }],
]);
P = lot(-1069.18, 1977.16, -.0111, 220.82, 14.75, [-1069.8, 1978]);
picture(5435, 'Jennings Place', [-1045.95, 1957.06], [
  // Ranch in two materials, pictured in 2013: red-brown brick garage wing with two white doors and a grey-sided gable, brick
  // round a navy-shuttered triple window, then grey-green lap under a small front gable.
  [1524337394, {
    extra: { front: -.0111 }, parts: [P(-10.6, -4.2, -5.8, 5.1, 2.5, 4.7, 'gable', 'u'), P(-4.24, 10.7, -5.8, 5, 2.85, 4.95, 'hip', 'u'), P(.4, 5.8, 1, 5.8, 2.85, 4.4, 'gable', 'v', roofed), ...rooms(P, 2.85, [.4, 5.8, 4.7, 5.6])], style: { ...siding('#8b8f8a', '#8a8583', trim), wall2: { material: 'siding', colour: '#8b8f8a', where: 'gables' } }, driveway: P.drive(-6.8, 5.1, 6),
    fit: { ...inside(base(.12)), blankFaces: ['left'], streetDetails: [side(P, 'left', -10.62, -5.8, 5.1, (g, f) => { disc(g, f, 5.45, 3.2, .3, .05, trim); g.box(f, 7.4, 1.1, .5, .8, .15, .15, '#8d9294'); g.box(f, 6.7, 1.3, .4, .5, .15, .15, '#8d9294'); }), front(P, .4, 5.8, 5.84, peakFace(2.88, 4.35, '#8b8f8a'))] },
    add: [...[[0, .042, 0], [.155, .176, 0], [.284, .3, 0], [.042, .284, 2.12]].map(([a, b, y]) => boards('front', a, b, y, 2.3, '#8b5344', 'brick')), boards('left', 0, .956, 0, 2.3, '#8b5344', 'brick'), boards('front', .3, .516, 0, 2.6, '#8b5344', 'brick'), overhead(.099, 2.3, 2.05), overhead(.23, 2.2, 2.05), shut(grid(pair(.399, 1.8, .8, 1.4), [2, 3]), '#33415a'), { ...shut(triple(.61, 2, .75, 1.6), '#33415a') }, { kind: 'lantern', u: .714, face: 'front', y: 1.6 }, shut(grid(sash(.84, .9, null, .95, 1.4), [2, 3]), '#33415a')],
    planting: [bush(.012, 1.3, 1.3, '#4b6330', .8), bush(.455, 1.6, 1, '#5b6f3a', 1), bush(.347, .8, .7, '#6f7f45', .8), bush(.714, 1.4, 1, '#5b7a34', 1), bush(.798, 1.8, 1, '#6b7f42', 1), bush(.948, 1, .8, '#7a6a45', .8)],
  }],
]);

// ================================================= Hillcrest Street, the end wall

P = lot(-1100.56, 2085.94, 1.6049, 221.78, 20.75, [-1100.7, 2086.4]);
picture(5395, 'Hillcrest Street', [-1077.08, 2074.44], [
  // Low hip-roofed house: white painted brick at the left, green board-and-batten round the recessed black door, one white
  // post under the broad eave.
  [1595571736, {
    extra: { front: 1.6049 }, parts: [P(-3.6, 6.5, -4, 4.1, 2.95, 4.45, 'hip', 'u', roofed), ...rooms(P, 2.95, [-3.6, 1.54, -4, 4.1], [1.5, 6.4, -4, 1.9])], style: brick('#e6e4dc', '#9f968c', trim), fit: { ...inside(base(.15)), streetDetails: [front(P, 1.5, 6.5, 4, (g, f) => g.box(f, 2.45, 0, .14, 2.85, 0, .14, trim, 'PLAIN', { back: true }))] },
    add: [{ ...boards('front', .512, 1, 0, 2.65, '#5f7a5c', 'wood'), wallAt: P.world(3.96, 1.9) }, { ...door(.615, '#262829', .15), wallAt: P.world(2.55, 1.9) }, { ...pair(.83, 1.5, .8, 1.35), wallAt: P.world(4.7, 1.9) }, pair(.24, 1.7, .8, 1.35), sash(.506, .9, null, .9, 1.2, 'right'), stoop(.52, .72, 2)],
    planting: [bush(.07, 1, .8, '#5f7a3a', .8), bush(.4, 1.1, .8, '#6b8542', .8)],
  }],
]);

// ================================================= Country roads north of town, 2026

P = lot(-1022.64, -2695.2, 3.1037, 252.43, 28, [-1022.6, -2695.2]);
picture(5436, 'Liv 228', [-1034.0, -2662.6], [
  // Little white country church: steep dark gable, a gabled entry with double doors at the head of five stone steps, and a
  // white steeple in two square tiers under a tall thin spire.
  [88727897, {
    parts: [P(-4.6, 4.6, -9.2, 6.9, 3.25, 6.9, 'gable', 'v'), P(-2.7, 2.7, 6.86, 9.3, 3.2, 5.25, 'gable', 'v')], style: siding('#e9ebec', '#55565a', trim), maxDistance: 42,
    fit: { ...inside(P.raise(.55, '#a5a098', 'block')), streetDetails: [front(P, -.85, .85, 5.3, (g, f) => {
      const w = '#eceeee', A = f.p(.85, 13.5, -.85); g.box(f, 0, 5.9, 1.7, 1.45, 0, 1.7, w, 'SIDING', { back: true }); g.box(f, -.08, 7.35, 1.86, .1, .08, 1.86, w, 'PLAIN', { bottom: true, back: true }); g.box(f, .12, 7.45, 1.46, 1.2, -.12, 1.46, w, 'SIDING', { back: true }); g.box(f, 0, 8.65, 1.7, .1, 0, 1.7, w, 'PLAIN', { bottom: true, back: true });
      const q = [[.42, -.42], [1.28, -.42], [1.28, -1.28], [.42, -1.28]].map(([u, d]) => f.p(u, 8.75, d)); q.forEach((a, i) => g.face([a, q[(i + 1) % 4], A], w, 'PLAIN')); }, { near: undefined }), front(P, -.3, .3, 6.94, (g, f) => { g.quad(f, -.06, 5.35, .72, .95, .02, trim); g.quad(f, 0, 5.41, .6, .83, .04, '#8f9496'); }), front(P, -1.4, 1.7, 9.36, (g, f) => { g.quad(f, .3, .55, 2.1, 2.3, .02, trim); for (const u of [.42, 1.37]) { g.quad(f, u, .57, .92, 2.12, .04, '#e4e7e7'); g.quad(f, u + (u < 1 ? .2 : .44), 1.75, .28, .5, .06, '#5d666b', 'GLASS'); g.quad(f, u + .12, .75, .68, .7, .05, '#d8dbdb'); } g.quad(f, 1.27, 1.5, .06, .16, .07, '#4b4a48'); g.box(f, 2.95, .1, .04, 1.5, 1.35, .04, '#7a746b'); g.box(f, 2.95, .95, .04, 1.05, .1, .04, '#7a746b'); g.face([f.p(2.95, 1.6, 1.35), f.p(2.99, 1.6, 1.35), f.p(2.99, 2, .1), f.p(2.95, 2, .1)], '#7a746b', 'PLAIN'); })] },
    add: [man(.495, 'front', '#e4e7e7', 1.7), stoop(.37, .652, 1.5, { concreteColour: '#a39a8c' }),  ...[.103, .249, .395, .541, .686].map(v => sash(v, .75, null, .85, 1.4, 'left')), ...[.897, .751, .605, .459, .314].map(v => sash(v, .75, null, .85, 1.4, 'right'))],
    planting: [bush(.768, 3.6, 2.7, '#5a7040', 1.6, 'left'), bush(.124, 2.4, 2.6, '#4c6238', 1.4, 'right')],
  }],
]);
P = lot(-1050.4, -2633.49, 6.2586, 251.16, 27, [-1048.3, -2625.8]);
picture(5437, 'Liv 228', [-1034.0, -2662.6], [
  // Long galvanised pole barn alone in the hayfield: the near end stands open for a third of its width beside a sliding door,
  // three round vents along the ridge, one pale patch in the long wall.
  [88542186, {
    from: 'house', kind: 'barn', extra: { workshop: null, height: 4.6, ridge: 6.6 }, parts: [P(-13.2, 13.2, -8.8, 8.8, 4.6, 6.6, 'gable', 'u')], style: steel('#a9b0b4', '#b4bcc2', '#8f979b'), maxDistance: 42,
    fit: { ...inside(base(.05)), ...shop, streetDetails: [front(P, -13.2, 13.2, .55, (g, f) => { for (const u of [4, 13.2, 22.4]) { g.box(f, u - .75, 6.45, 1.5, .4, 0, 1.1, '#b9bfc3', 'METAL', { back: true }); g.box(f, u - .9, 6.85, 1.8, .1, .15, 1.4, '#c6cbce', 'METAL', { bottom: true, back: true }); } }, { near: undefined })] },
    add: [{ ...glass('left', .852, 4.9, .05, 4.35, '#8f979b'), style: 'panel' }, boards('left', .409, .71, .1, 4.45, '#b1b7ba', 'metal', { projection: .1 }), boards('left', .716, .994, .06, 4.4, '#2b2c2c', 'metal', { projection: .03 }), man(.239, 'left', '#8a7a62', .75), boards('front', .523, .572, 2.25, 2.95, '#d3d9da', 'metal', { projection: .03 })],
  }],
]);
P = lot(-118.02, -2491.42, 4.6766, 235.18, 22, [-120.2, -2492.7]);
picture(5438, 'Liv 239', [-142.39, -2473.64], [
  // White ribbed-metal machine shed with black corner trim, stepped back at the right: a wide doorway in the step, a narrow
  // one in the set-back front, a single brown shutter in the long wall.
  [82447662, {
    from: 'house', kind: 'barn', extra: { front: 4.6766, workshop: null }, parts: [P(-5.9, 3.2, -6.4, 6.4, 2.8, 4.6, 'gable', 'u'), P(3.16, 6.2, -6.4, .5, 2.75, 3.95, 'gable', 'u')], style: steel('#eceeec', '#dfe1df', '#34383a'), fit: { ...inside(base(.05)), ...shop },
    add: [glass('front', .307, .8, 1.3, .75, '#cfd0ca'), boards('front', .278, .336, 1.34, 2.02, '#6b6355', 'wood', { projection: .06 }), { ...boards('right', .023, .273, .02, 2.15, '#2e2c2a', 'wood', { projection: .03 }), wallAt: P.world(3.2, 4.5) }, { ...boards('front', .87, .945, .02, 2.1, '#3a332d', 'wood', { projection: .03 }), wallAt: P.world(5, .5) }],
  }],
], [
  // Long low shed across the yard: grey metal walls, white door panels, white metal roof.
  [88695622, steel('#a3abb1', '#e4e6e5', '#e6e8e6'), { kind: 'shed', from: 'house', roofType: 'gable' }],
]);
P = lot(-119.09, -2450.73, 4.7069, 235.55, 20.75, [-120, -2450.2]);
picture(5439, 'Liv 239', [-142.39, -2473.64], [
  // Cream lap ranch: a lower garage wing steps out at the left end, then a long porch under the main roof with white posts,
  // maroon shutters and a clipped hedge along its whole front.
  [82316443, {
    parts: [P(-9.2, -5.2, -5.6, 3.9, 2.9, 4.75, 'gable', 'u'), P(-5.24, 5.2, -5.7, 5.7, 2.9, 5.35, 'gable', 'u', roofed), P(5.16, 9.2, -5.7, 3.5, 2.9, 4.9, 'gable', 'u'), ...rooms(P, 2.9, [-5.2, 5.2, -5.7, 3.86])], style: siding('#ddd6c4', '#7c7973', trim), driveway: { path: [[-139, -2461.7], [-135.3, -2460.4], [-131.7, -2458.2], [-123, -2457.7]], widths: [4.6, 4, 3.6, 3.6], material: 'concrete' },
    fit: { ...inside(base(.25)), streetDetails: [front(P, -5.2, 5.2, 5.66, (g, f) => { for (const u of [.02, 3.4, 6.9, 10.2]) g.box(f, u, .1, .15, 2.72, 0, .15, trim, 'PLAIN', { back: true }); })] },
    add: [overhead(.089, 2.7, 2.15), { ...door(.247, white, .2), wallAt: P.world(-4.65, 3.86) }, ...[[.364, 1.5], [.532, .95], [.685, .95]].map(([u, w], i) => ({ ...(w > 1 ? pair(u, w, .7, 1.45) : sash(u, w, null, .7, 1.45)), shutters: '#4b2e35', wallAt: P.world([-2.5, .6, 3.4][i], 3.86) })), pair(.891, 1.5, .8, 1.3), { ...man(.791, 'left', '#eeeeea', .85), glazedPanel: undefined }, vent(.503, 3.1, 'left', .4, .6), { ...stoop(.222, .777, 1.8, { stepAt: .03 }), wallAt: P.world(0, 3.86) }],
    planting: [{ kind: 'hedge', u: .527, w: 8.6, h: .95, out: 2.4, colour: '#3f5a2f' }, bush(.927, 1.6, 1.3, '#8a9a4d', .9, 'left')],
  }],
]);
P = lot(3445.76, 3687.35, -3.1849, 228.63, 22.5, [3447.8, 3687.3]);
picture(5440, 'Chicago-Kansas City Expressway', [3425.87, 3726.49], [
  // Long grey lap house on the highway, white metal roof with a taller cross gable showing its louvre over the ridge, black
  // shutters, an open porch at the left end, a thicket of shrubs along the front and an aerial mast behind.
  [2467833058, {
    extra: { front: -3.1849 }, parts: [P(-9.2, 8.8, .1, 10.2, 3.45, 4.9, 'gable', 'u', roofed), P(-5, 1.4, -10.5, 6.4, 3.45, 5.55, 'gable', 'v', roofed), P(1.36, 8.8, -5.2, .14, 3.4, 3.5, 'flat', 'u'), ...rooms(P, 3.45, [-5.6, 8.7, .1, 10.1], [-4.9, 1.4, -10.4, .14])], style: { ...steelRoof(siding('#b4b1a5', '#ece9e0', trim)) }, maxDistance: 48,
    fit: { ...inside(P.raise(.75, '#8f8a80', 'block')), streetDetails: [front(P, -5, 1.4, 6.42, (g, f) => g.face([f.p(1.35, 4.55, .02), f.p(5.05, 4.55, .02), f.p(3.2, 5.35, .02)], '#a9a69b', 'SIDING', f.n)), front(P, -9.1, -5.6, 10, (g, f) => { for (const u of [0, 1.7]) g.box(f, u, 0, .14, 3.4, 0, .14, trim, 'PLAIN', { back: true }); }), front(P, 2.6, 3, -11, (g, f) => { for (const [u, d] of [[0, 0], [.35, 0], [.17, -.3]]) g.box(f, u, 0, .04, 9.5, d, .04, '#9aa0a3', 'METAL', { back: true }); for (let y = 1; y < 9.4; y += 1.4) g.box(f, 0, y, .39, .04, 0, .04, '#9aa0a3', 'METAL'); g.box(f, -.7, 9.5, 1.8, .05, 0, .05, '#9aa0a3', 'METAL'); g.box(f, -.4, 9.75, 1.2, .05, 0, .05, '#9aa0a3', 'METAL'); })] },
    add: [shut(sash(.101, 1.1, null, 1.05, 1.15), '#35343a'), shut(pair(.396, 1.9, 1.05, 1.15), '#35343a'), shut(sash(.868, 1.1, null, 1.05, 1.15), '#35343a'), { ...door(.8, white, .7, 'left'), wallAt: P.world(-5.6, 6) }, sash(.298, 1, null, 1, 1.15, 'right')],
    planting: [bush(.007, 2.6, 2.2, '#8d9c4e', 1.9), ...[.042, .181, .306, .479, .625, .764, .903].map((u, i) => bush(u, 2.1, [1.5, 1.2, 1.7, 1.3, 1.5, 1.2, 1.4][i], ['#7f9b57', '#6f8d49', '#8aa35f'][i % 3], 1.2))],
  }],
], [
  // Its neighbour: white lap, low white-edged gable with a porch under the long side of the roof.
  [2301759185, siding('#eff0ee', '#c3c2bd', trim)],
]);

// ================================================= East Polk Street, beyond the oak

P = lot(1541.41, 1303.39, 3.1707, 231.97, 20.5, [1540.9, 1303.6]);
Q = lot(1542.08, 1287.9, 3.1678, 232.05, 35.75, [1542.1, 1287.9]);
picture(5441, 'East Polk Street', [1522.26, 1328.74], [
  // White lap farmhouse under a big oak: long shuttered side wall, a gable to the road, and a raised corner porch with
  // new timber rails and stair under its own low hipped roof.
  [2393073499, {
    extra: { front: 3.1707 }, parts: [P(-5.05, .6, -3.5, 5.4, 3.25, 5.2, 'gable', 'v'), P(.56, 5.1, -5.5, 5.4, 3.1, 4.5, 'hip', 'v', roofed), ...rooms(P, 3.1, [.56, 5.05, -5.5, 2.4])], style: siding('#eff0ee', '#8b8d8d', trim), fit: { ...inside(P.raise(.55, '#a9a59b', 'block')), streetDetails: [front(P, .6, 5.1, 5.36, (g, f) => { for (const u of [.02, 1.5, 4.32]) g.box(f, u, .5, .13, 2.55, 0, .13, '#8f7a58', 'WOOD', { back: true }); g.quad(f, 0, -.1, 4.5, .6, 0, '#b7b4ab', 'BRICK'); })] },
    add: [...[.349, .706].map(v => shut(sash(v, .85, null, .55, 1.4, 'left'), '#3b3b42')), { kind: 'service-meter', face: 'left', u: .972 }, sash(.272, .9, null, .6, 1.4), { ...door(.738, white, .4), wallAt: P.world(2.4, 2.4) }, { ...sash(.906, .85, null, .7, 1.3), wallAt: P.world(4.1, 2.4) }, vent(.282, 3.7), { ...porch(.561, 1, 2.9, 'none', 0, { railing: true, colour: '#a68a5f', deckColour: '#a68a5f', stepAt: .5 }), wallAt: P.world(2.85, 2.4) }, ...[.817, .495].map(v => sash(v, .85, null, .7, 1.3, 'right'))],
    planting: [bush(.599, 1, .7, '#c2c05a', .8)],
  }],
  // The white garage wing behind it: one shuttered window, a white overhead door on the drive, a round shrub at the corner.
  [2203496183, {
    extra: { front: 3.1678 }, parts: [Q(-3.7, 3.7, -5.7, 5.7, 3.1, 4.7, 'gable', 'v')], style: siding('#eff0ee', '#8f9191', trim), fit: inside(base(.15)), maxDistance: 48,
    add: [shut(sash(.246, .85, null, 1, 1.3, 'left'), '#3b3b42'), overhead(.754, 2.9, 2.15, 'left', '#e9e9e5'), door(.284, white, .15)], planting: [bush(.939, 2.2, 1.9, '#6c7f3e', 2, 'left')],
  }],
], [
  // Pale ribbed-metal shop at the end of the drive.
  [2434659308, steel('#cdd3d5', '#dadddc', '#e4e6e5'), { kind: 'shed', from: 'house', roofType: 'gable' }],
]);

// ================================================= Fair Street and Bryan Street, the 2008 pictures

P = lot(-337.4, 952.9, 1.556, 229.27, 17.75, [-337.6, 952.4]);
picture(5443, 'Fair Street', [-319.79, 958.67], [
  // Split-level: a white upper storey jettied over a wide tan ribbed garage door, a low wing with two small dark sashes, and
  // a porch on black iron posts at the far end.
  [782, {
    parts: [P(-6.9, -1.55, -1.6, 5.7, 5.15, 6.2, 'gable', 'u'), P(-3.1, 7.3, -6.2, 5.6, 2.85, 4.3, 'gable', 'u', roofed), ...rooms(P, 2.85, [-1.59, 3.1, -6.2, 5.5], [3.06, 7.25, -6.2, 3.4])], style: siding('#e4e6e0', '#9c8a80', trim), driveway: P.drive(-5, 5.7, 5.4),
    fit: { ...inside(base(.3)), streetDetails: [front(P, -6.9, -1.55, 5.72, (g, f) => { g.box(f, -.15, 2.62, 5.65, 2.5, .55, .56, '#e4e6e0', 'SIDING', { bottom: true }); g.box(f, -.18, 2.6, 5.71, .14, .58, .58, trim, 'PLAIN', { bottom: true }); g.quad(f, 2.42, 3.98, .72, .95, .57, trim); g.quad(f, 2.5, 4.06, .56, .79, .58, '#3a4248', 'GLASS'); g.box(f, -.3, 5.08, 5.95, .14, .85, .9, trim, 'PLAIN', { bottom: true }); }), front(P, 3.1, 7.3, 5.5, (g, f) => { for (const u of [.9, 3.9]) g.box(f, u, .35, .12, 2.4, 0, .12, '#232427', 'METAL', { back: true }); g.box(f, 0, .95, 4, .06, 0, .06, '#232427', 'METAL'); g.box(f, 0, .45, 4, .05, 0, .05, '#232427', 'METAL'); for (let u = .2; u < 3.9; u += .3) g.box(f, u, .45, .03, .5, 0, .03, '#232427', 'METAL'); })] },
    add: [overhead(.191, 4.3, 2.15, 'front', '#cdb09f', { panels: [1, 12] }), ...[.435, .498].map(u => sash(u, .55, null, 1.4, .8)), { ...boards('front', .883, .996, 0, 2.5, '#c79f90', 'brick'), wallAt: P.world(6.4, 3.4) }, { ...door(.77, white, .3), wallAt: P.world(4, 3.4) }, { ...stoop(.707, .996, 2.1), wallAt: P.world(5.15, 3.4) }, ...[.555, .824].map(v => sash(v, .8, null, 3.6, 1.1, 'left')), ...[.597, .392, .159].map(u => sash(u, .9, null, 1, 1.2, 'back'))],
  }],
]);
P = lot(-73.7, 1244.81, 3.13, 238.54, 15.25, [-73.7, 1244.8]);
Q = lot(-89.27, 1248.06, 3.1331, 238.81, 20, [-89.4, 1248.5]);
picture(5444, 'Bryan Street', [-97.42, 1262.15], [
  // Long low white shop beside the red one: the grey roof runs out over the walk on thin posts, white overhead door at the
  // near end, tan doors and windows along the shaded front.
  [6420521, {
    from: 'house', kind: 'commercial', extra: { workshop: null }, parts: [P(-9.1, 9.1, -8.3, 8.3, 3.05, 5.1, 'gable', 'u', roofed), ...rooms(P, 3.05, [-9.05, 9.05, -8.3, 6.6])], style: siding('#e2e3e0', '#a4a7a8', trim), fit: { ...inside(base(.1)), ...shop, streetDetails: [front(P, -9.1, 9.1, 8.2, (g, f) => { for (const u of [.02, 4.5, 9, 13.5, 18]) g.box(f, u, 0, .11, 2.98, 0, .11, trim, 'PLAIN', { back: true }); })] },
    add: [overhead(.119, 2.9, 2.4), man(.262, 'front', '#cbb393'), pair(.401, 1.6, .9, 1.2), man(.533, 'front', '#cbb393'), pair(.666, 1.6, .9, 1.2), pair(.865, 1.6, .9, 1.2), boards('front', .948, .992, 0, 2.4, '#d2bd9d')],
  }],
  // Two-storey barn-red metal building with white corner posts and a low gable to the street: two tall white-framed shop
  // windows and a small door below, two blinded sashes above, conduit and a meter on the side.
  [969739745, {
    storeys: 2, from: 'house', kind: 'commercial', extra: { workshop: null }, parts: [Q(-3.89, 3.89, -4.09, 4.09, 7, 8.1, 'gable', 'v')], style: steel('#8f322d', '#8d9294', '#e4e5e2'), fit: { ...inside(base(.1)), ...shop, streetDetails: [front(Q, -3.89, 3.89, 4.1, (g, f) => { for (const u of [0, f.L - .16]) g.quad(f, u, 0, .16, 6.95, .03, '#e4e5e2'); }), side(Q, 'left', -3.9, -4.09, 4.09, (g, f) => { g.quad(f, f.L - .16, 0, .16, 6.95, .03, '#e4e5e2'); g.box(f, 2.2, 1.6, .08, 3.3, .08, .08, '#a9a6a2', 'METAL'); g.box(f, 7.4, 2.4, .08, 2, .08, .08, '#a9a6a2', 'METAL'); g.box(f, 7.28, 2, .32, .42, .16, .16, '#9da2a3', 'METAL'); })] },
    add: [...[.217, .719].map(u => framed(sash(u, .95, null, 3.85, 1.4), '#dcdcd7')), glass('front', .211, 1.25, .7, 2.05, '#dcdcd7'), glass('front', .725, 1.15, .7, 2.05, '#dcdcd7'), man(.455, 'front', '#d9d6cd', .75), framed(sash(.537, .95, null, 4, 1.45, 'left'), '#dcdcd7'), framed(sash(.414, .95, null, 1.6, .95, 'left'), '#dcdcd7')],
  }],
]);
P = lot(-100.55, 1229.8, 4.7424, 238.36, 34.75, [-102.5, 1234.4]);
picture(5445, 'Bryan Street', [-97.42, 1262.15], [
  // White lap garage at the end of the gravel lane: two overhead doors, each with a strip of six dark lights.
  [969, {
    kind: 'garage', from: 'house', parts: [P(-5, 5, -4.7, 4.7, 3, 5.6, 'gable', 'u')], style: siding('#dfe1dd', '#7c7a78', trim), fit: { ...inside(base(.1)), ...shop, streetDetails: [side(P, 'right', 5.02, -4.7, 4.7, (g, f) => { for (const u0 of [.9, 4.05]) for (let i = 0; i < 6; i++) g.quad(f, u0 + .08 + i * .4, 1.62, .3, .34, .09, '#30373b', 'GLASS'); })] },
    add: [overhead(.223, 2.5, 2.1, 'right', '#d9dbd7'), overhead(.559, 2.5, 2.1, 'right', '#d9dbd7'), man(.84, 'right', '#d3d5d1')], driveway: { path: [P.world(5, 1), P.world(12, 1), P.world(24, 1)], widths: [6, 5, 4], material: 'gravel' },
  }],
]);

// ================================================= Burnam Road

P = lot(564.25, 986.74, 3.1245, 243.55, 16, [564.3, 986.7]);
picture(5446, 'Burnam Road', [537.72, 962.82], [
  // White lap cottage on the corner behind a big maple, all steps and small gables along the side street: a sash under a tin
  // awning, a bank of three behind a white-railed porch, then a gabled wing toward the road.
  [11029, {
    parts: [P(-4.9, 1.2, -6.5, 2.04, 3, 4.75, 'gable', 'v'), P(1.16, 6.8, -6.7, .2, 3, 4.3, 'hip', 'u'), P(-6.8, 1.3, 2, 6.7, 2.95, 4.35, 'gable', 'u')], style: siding('#e9eae4', '#a08c80', trim), maxDistance: 38,
    fit: { ...inside(base(.3)), streetDetails: [side(P, 'left', -4.9, -6.5, 2, (g, f) => { for (const [u, w] of [[1.05, 1.15], [3.75, 2.75]]) { g.face([f.p(u, 2.2, .5), f.p(u + w, 2.2, .5), f.p(u + w, 2.6, .03), f.p(u, 2.6, .03)], '#dfe1e0', 'METAL', f.n); g.quad(f, u, 2.12, w, .1, .5, '#f0f0ec'); } g.face([f.p(3.7, 2.72, 1.95), f.p(8.5, 2.72, 1.95), f.p(8.5, 3.12, .05), f.p(3.7, 3.12, .05)], '#a08c80', 'SHINGLE'); g.box(f, 3.7, 2.62, 4.8, .12, 1.98, .1, trim); for (const u of [3.75, 6]) g.box(f, u, .1, .12, 2.55, 1.9, .12, trim, 'PLAIN', { back: true }); })] },
    add: [sash(.131, .85, null, .85, 1.2, 'left'), sash(.263, .75, null, .85, 1.35, 'left'), three(.421, 2.4, .85, 1.2, 'left'), { ...porch(.289, .647, 1.9, 'none', 0, { railing: true, colour: trim, deckColour: '#cfcfc8', stepAt: .95 }), face: 'left' }, sash(.832, .8, null, .85, 1.25, 'left'), vent(.828, 3.5, 'left', .4, .5), pair(.294, 1.5, .85, 1.25), sash(.794, .9, null, .85, 1.25), door(.662, white, .3), P.chimney(-1.6, .2, 5.3, '#9c9b96', .6, .5)],
    planting: [bush(.055, 2, 1.3, '#7f9b57', 1, 'left'), bush(.214, 1.6, .7, '#8aa35f', .9, 'left'), bush(.877, 2, 1, '#6f8d49', 1, 'left')],
  }],
]);
P = lot(518.35, 935.7, 1.562, 240.98, 19.75, [518.2, 937.2]);
picture(5447, 'Burnam Road', [537.72, 962.82], [
  // Greige lap cottage, tan roof with a brick stack on the ridge: a gridded picture window with charcoal shutters, and a tiny
  // gabled hood on two white posts over the door.
  [772, {
    parts: [P(-6.4, 3.1, -3.2, 5.6, 3.05, 5, 'gable', 'u'), P(3.06, 6.4, -5.6, 1.1, 2.4, 3.7, 'gable', 'u')], style: siding('#cbc4b5', '#a48e7c', trim), fit: { ...inside(base(.2)), streetDetails: [front(P, -3.45, -1.05, 5.62, (g, f) => {
      const L = 2.4, r = '#a48e7c'; g.box(f, 0, 2.42, L, .13, 1.35, 1.35, trim, 'PLAIN', { bottom: true }); g.face([f.p(-.1, 2.55, 1.45), f.p(L / 2, 3.2, 1.45), f.p(L / 2, 3.2, 0), f.p(-.1, 2.55, 0)], r, 'SHINGLE'); g.face([f.p(L + .1, 2.55, 1.45), f.p(L + .1, 2.55, 0), f.p(L / 2, 3.2, 0), f.p(L / 2, 3.2, 1.45)], r, 'SHINGLE'); g.face([f.p(0, 2.55, 1.36), f.p(L, 2.55, 1.36), f.p(L / 2, 3.13, 1.36)], '#cbc4b5', 'SIDING', f.n); for (const u of [.05, L - .17]) g.box(f, u, 0, .12, 2.42, 1.3, .12, trim, 'PLAIN', { back: true }); })] },
    add: [{ ...grid(glass('front', .143, 1.45, .85, 1.4, trim), [4, 4]), shutters: '#4a4a4e' }, door(.334, '#6e6a63', .15), { kind: 'lantern', u: .268, face: 'front', y: 1.75 }, stoop(.233, .413, 1.4), shut(sash(.601, .85, null, .85, 1.35), '#4a4a4e'), shut(sash(.366, .85, null, .95, 1.3, 'left'), '#4a4a4e'), shut(sash(.714, .75, null, 1.15, 1, 'left'), '#4a4a4e'), vent(.607, 4, 'left', .4, .5), P.chimney(-1.2, .7, 5.75, '#8f4b3c', .6, .55), { kind: 'service-meter', face: 'left', u: .25 }],
    planting: [bush(.139, 1.4, .5, '#8aa35f', .8), bush(.546, 1.6, .6, '#6f8d49', .8)],
  }],
]);

export const dec21cRoute8Pass = photoPass({ name: 'Route 8 homes (round five)', homes, light, gone });
