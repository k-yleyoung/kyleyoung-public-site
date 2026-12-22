// Round five: buildings along capture route 11, matched to the 2026 street pictures, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, shrub, wainscot, at, sash, door,
  drain, porch, bush, bed, fence, boards as kitBoards, glass as kitGlass } from './photo-kit.js';
import { group, frame as wall } from './north-washington-fronts.js';
import { plantCrowns, plantDetails, plantSolids } from './waterworks-plant.js';
import { white, trim, none, plain, doors, triple, pair, three, glass, shut, framed, on, boards, under, mainPorch, peak, stoop, iron, shop, inside, open, rooms, roofed, steel, lot as section, front, side, disc, peakFace } from './dec21c-route6-photo-homes.js';

const homes = [], light = [], gone = [];
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row, style: { condition: 'good', garage: none, ...row.style } }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: { ...plain, ...style } }]);
}
// A lot the picture shows empty.
const empty = (id, photo, seen, at) => gone.push([id, { views: [photo], seen, at }]);
// Route 6's lot, plus its ground level and a corrected outline written in the lot's own metres.
const lot = (cx, cz, F, datum, ground, road) => Object.assign(section(cx, cz, F, datum, ground, road),
  { ground, outline: (...points) => ({ poly: points.map(p => at(cx, cz, F)(...p)) }) });
// An open flat cover on posts at height h over the lot's ground: a carport or a patio roof, inside or beside the mapped outline.
const cover = (L, u0, u1, v0, v1, h, roofColour = '#dfe1df', supports = [[u0 + .12, v1 - .12], [u1 - .12, v1 - .12], [u1 - .12, v0 + .12], [u0 + .12, v0 + .12]], options) => ({ kind: 'awning', roofColour, roofMaterial: 'metal', trim,
  poly: [[u0, v1], [u1, v1], [u1, v0], [u0, v0]].map(p => L.world(...p)), plane: { origin: L.world((u0 + u1) / 2, (v0 + v1) / 2), elevation: +(L.ground + h).toFixed(2), gradient: [0, 0] }, supports: supports.map(p => L.world(...p)), ...options });
// An air conditioner or heat pump on the ground by a wall, its left edge at u: a pale case with a dark round grille.
const cooler = (u, w = .9, h = .85, colour = '#d9d8d1') => (g, f) => { g.box(f, u, .06, w, h, .65, .4, colour); disc(g, f, u + w * .42, .06 + h * .5, h * .38, .67, '#6d706d'); };
// A square-cornered louvred gable vent, y at its middle.
const louvre = (u, y, w = .45, h = .5, face = 'front', colour = white) => ({ ...vent(u, y, face, w, h, colour), shape: 'rect' });
// Extra flat pieces on a wall that runs at an angle, from a to b in the lot's own metres (the outside on the right of a to b).
const along = (L, a, b, fill) => { const f = wall(L.world(...a), L.world(...b)), g = group({ near: true, at: L.world((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }); fill(g, f); return g.data(); };
// Added pieces stand on the ground at their own middle; dy puts them back on the lot's level where the yard slopes.
const level = (dy, fill) => (g, f) => fill(g, { ...f, p: (u, y, d) => f.p(u, y + dy, d) });
// Route 12 is written with the same six.
export { lot, cover, cooler, louvre, along, level };
let P, Q, S, U;

// ================================================= Industrial Road, West Third Street, Mitchell Avenue and Ryan Lane

P = lot(1051.35, 3065.97, 4.713, 233.79, 233.79, 35.25);
picture(5564, 'Industrial Road', [1008.31, 3077.16], [
  // Long tan ribbed-steel shed, its gable end to the road with charcoal corner and rake trim: a tall white sliding door in
  // the middle on a track that runs on to the right, a white man door at the left.
  [122836601, {
    extra: { workshop: undefined }, parts: [P(-10, 10, -28.2, 28.2, 4.5, 7.8, 'gable', 'v')], maxDistance: 60, style: steel('#bdbaa6', '#d5dadc', '#45484a'), fit: { ...inside(base(.12)), ...shop },
    add: [overhead(.5, 5.05, 4.35, 'front', '#efefec', { panel: 'flush' }), boards('front', .365, .83, 4.38, 4.58, '#e4e4df', 'metal', { projection: .1 }), man(.163, 'front', '#eeeeea', 1), { kind: 'service-meter', u: .9 }],
  }],
]);
P = lot(303.57, 2174.27, 6.275, 239.78, 239.78, 18);
picture(5565, 'West 3rd Street', [303.48, 2150.15], [
  // Small grey-tan ribbed-steel shed end-on to the street: a white door at the left, a white slider window high in the middle.
  [666430432, {
    extra: { front: 6.275, ...P.outline([-2.9, -4.1], [5, -4.1], [5, 4.3], [-2.9, 4.3]) }, from: 'house', kind: 'garage', parts: [P(-2.9, 5, -4.1, 4.3, 3.1, 4.4, 'gable', 'v')], style: steel('#b5b6ab', '#d3d4cf', '#8d9290'), fit: { ...inside(base(.1)), ...shop },
    add: [man(.114, 'front', '#eeeeea', 1), { ...glass('front', .532, 1.05, 1.45, .65, trim, [2, 1]) }],
  }],
]);
P = lot(1360.61, 2781.53, 4.693, 230.25, 230.25, 19.25);
picture(5566, 'South Mitchell Avenue', [1338.34, 2758.45], [
  // Navy ribbed-metal office trailer behind the chain-link fence: flat roof, white corner spout, pale skirt, a brown-framed
  // window and a white door near the right end.
  [210667405, {
    from: 'house', kind: 'commercial', storeys: 1, parts: [P(-7.35, 7.3, -2.05, 2.05, 3.55, 3.55, 'flat', 'u')], style: steel('#45527c', '#cbc7bb', trim), fit: { ...inside(P.raise(.55, '#c9c7bd', 'metal')), ...shop, noSign: true },
    add: [framed(sash(.816, 1.2, null, .95, 1.1), '#6b4a3a'), door(.935, white, .1), framed(sash(.215, 1.2, null, .95, 1.1), '#6b4a3a'), drain(.996), stoop(.891, .98, 1.1, { concreteColour: '#8d7a62' })],
  }],
]);
P = lot(1203.66, 2935.37, 3.1663, 235.53, 235.53, 24.25);
picture(5567, 'East Ryan Lane', [1216.93, 2963.39], [
  // Dark red brick bungalow, pictured in 2013: a hipped porch across the front on white columns over brick piers with red
  // lattice between them, steps at the right, white metal awnings on the side windows and a white back room.
  [763308519, {
    extra: { front: 3.1663 }, parts: [P(-4.5, 4.5, -8.9, 6.5, 3.15, 5.4, 'hip', 'v'), P(-4.5, 4.5, 6.4, 9, 2.9, 3.6, 'hip', 'u', open(trim, 0, .3))], style: brick('#a3533c', '#8e9092', trim),
    fit: { ...inside(P.raise(.65, '#924b37', 'brick')), streetDetails: [front(P, -4.5, 4.5, 9, (g, f) => { for (const u of [0, 3, 6.2, 8.3]) g.box(f, u, 0, .7, 1.25, 0, .7, '#a3533c', 'BRICK', { back: true }); for (const u of [3.15, 6.35]) g.box(f, u, 1.25, .38, 1.55, -.16, .38, trim, 'PLAIN', { back: true }); for (const [a, b] of [[.7, 3], [3.7, 6.2]]) for (let u = a; u < b - .1; u += .23) g.box(f, u, .66, .09, .5, -.34, .06, '#a8453c'); g.box(f, 0, 0, 9, .6, -.5, 2, '#924b37', 'BRICK'); })] },
    add: [door(.789, '#4a4644', .2), pair(.231, 1.6, .75, 1.4), ...[.052, .279].map(v => ({ ...sash(v, .85, null, .85, 1.3, 'right'), awning: { colour: '#ecebe6', depth: .6, drop: .5 } })), boards('right', .448, .701, .1, 2.5, '#e9e9e5'), glass('right', .578, 2.6, .9, 1.2, trim, [3, 1]), stoop(.722, .912, 3.9, { deckHeight: .3, concreteColour: '#b6b0a4' })],
    planting: [{ kind: 'hedge', u: .12, w: 2.6, h: 1.3, out: 3.6, colour: '#4f6b34' }],
  }],
]);
// Mown lawn where the map has a long shed; the shops in the picture stand farther back.
empty(486969459, 5568, 'mown grass at the mapped outline, May 2026', [662.45, 2903.18]);

// ================================================= Waterworks Road

P = lot(-495.85, 2773.47, 1.1723, 222.94, 222.94, 38.75);
picture(5569, 'Waterworks Road', [-428.58, 2769.06], [
  // The city water plant: a tall brown-brick hall under a low bronze roof with high window bands, and a long flat tan-brick
  // office wing in front of it with ribbon windows and flat teal canopies over the doors.
  [651394826, {
    extra: { front: 1.1723, venueSolids: plantSolids(651394826), ...P.outline([-6.2, -21.1], [9.9, -21.1], [9.9, -5], [5.4, -5], [5.4, 22.6], [-5.7, 22.6], [-5.7, -5], [-6.2, -5]) }, maxDistance: 72, storeys: 2, parts: [P(-6.2, 9.9, -21.1, -5, 7.9, 10, 'gable', 'v'), P(3.7, 9.9, -8, -4.95, 7.75, 8.6, 'gable', 'v'), P(-5.7, 5.4, -5, 22.6, 4, 4, 'flat', 'v')], style: brick('#a06a4c', '#7d6b52', '#6b5c48'),
    fit: { ...inside(base(.15)), ...shop, noSign: true, streetDetails: [...plantDetails(), side(P, 'left', -5.72, 12.5, 22, (g, f) => { g.box(f, 0, 2.7, 9.4, .26, 1.7, 1.7, '#5f7d80'); }), side(P, 'left', -6.22, -16, -11, (g, f) => { g.box(f, 0, 2.6, 5, .26, 1.7, 1.7, '#5f7d80'); }), front(P, -5.7, 5.4, 22.62, (g, f) => g.box(f, 0, 4.3, 11.1, .12, .06, .06, '#d3cfc2'))] },
    add: [boards('left', .002, .368, .1, 7.65, '#8e5a40', 'brick'), { ...boards('front', 0, 1, 4.6, 7.7, '#7c4c37', 'brick'), wallAt: P.world(1.6, -5) }, ...[[.112, 2.8, -4.4], [.348, 1.9, -.6]].map(([u, w, at]) => ({ ...glass('front', u, w, 5.1, .95, '#5b5348', [3, 1]), wallAt: P.world(at, -5) })), { ...glass('front', .77, 2.8, 5.1, .85, '#5b5348', [3, 1]), wallAt: P.world(6.2, -4.95) },
      ...[[.778, 5, 12.9], [.629, 5.1, 6.4], [.439, 4.6, -1.9]].map(([v, w, at]) => ({ ...glass('left', v, w, 1.3, .95, '#4e4a42', [4, 1]), wallAt: P.world(-5.7, at) })), { ...door(.934, '#4f5553', .1, 'left'), w: 1.8, wallAt: P.world(-5.7, 19.7) }, { ...door(.176, '#4f5553', .1, 'left'), w: 1.8, wallAt: P.world(-6.2, -13.4) }],
  }],
]);

// ================================================= Clay Street and Webster Street

P = lot(366.48, 1823.11, 3.139, 238.56, 238.56, 12.5);
picture(5570, 'Clay Street', [372.83, 1838.1], [
  // Old red-brown brick garage right on the sidewalk: tall steel-sash windows on pale sills in pairs, a white overhead door in
  // a recess, a rust-coloured boarded doorway in a white frame, corbelled brick along the parapet.
  [120914365, {
    extra: { ...P.outline([-16.85, -5.85], [16.85, -5.85], [16.85, 5.85], [-16.85, 5.85]) }, parts: [P(-16.85, 16.85, -5.85, 5.85, 5.5, 5.5, 'flat', 'u')], style: brick('#a36249', '#8d9698', '#a36249'),
    fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [front(P, -16.85, 16.85, 5.86, (g, f) => { g.box(f, 0, 5.3, 33.7, 1, 0, .3, '#a36249', 'BRICK', { back: true }); g.box(f, 0, 6.3, 33.7, .08, .05, .39, '#c9bfae', 'CONCRETE', { back: true }); g.box(f, 0, 5.55, 33.7, .1, .09, .09, '#7a4a3d', 'BRICK'); for (let u = .2; u < 33.4; u += .85) g.box(f, u, 5.36, .22, .2, .07, .07, '#7a4a3d', 'BRICK'); for (const u of [-12.8, -10.8, -2.2, -.15, 2.8, 4.8, 9.95, 12, 14.9]) g.box(f, u + 16.85 - .85, 1.32, 1.7, .16, .1, .1, '#cfc6b4', 'CONCRETE');
      g.box(f, 23.8, .45, 1.9, 3.5, .07, .07, '#e9e7df'); g.quad(f, 23.98, .55, 1.54, 2.2, .09, '#7c4a35', 'WOOD'); g.quad(f, 23.98, 2.85, 1.54, 1, .09, '#dfded8', 'METAL'); g.box(f, 18.4, 0, .08, 5.2, .08, .08, '#8f8f8c'); })] },
    add: [...[.12, .18, .435, .496, .583, .642, .795, .856, .942].map(u => ({ ...glass('front', u, 1.5, 1.4, 2.4, '#59544e', [4, 5]) })), overhead(.316, 2.6, 3.4, 'front', '#ecebe6', { windows: 2 }), { kind: 'service-meter', u: .559 }, { kind: 'lantern', u: .227, y: 4 }],
  }],
]);
P = lot(-10.89, 1612.54, 3.138, 237.28, 237.28, 31);
picture(5571, 'Webster Street', [0.77, 1645.28], [
  // Two-storey red-brown brick apartment house turned to Webster Street: a gabled block with a two-storey porch on thin white
  // lacework posts, a set-back wing at the right with its own gable, and flat one-storey brick rooms behind with a white awning.
  [391733525, {
    extra: { front: 3.138 }, storeys: 2, parts: [P(-7.9, -1, 3.5, 13.6, 6.1, 8.6, 'gable', 'v'), P(-4.4, 3.3, 7.5, 13.25, 6.1, 8.85, 'gable', 'u'), P(-7.9, 1, -8.5, 7.5, 3.5, 3.5, 'flat', 'v'), P(-7.7, 7.8, -15.7, -8.4, 3.9, 3.9, 'flat', 'u')], style: brick('#97573f', '#a4a79f', trim),
    fit: { ...inside(P.raise(.7, '#8d5a4b', 'brick')), streetDetails: [front(P, -7.9, -1, 15.6, (g, f) => { g.box(f, 0, 0, 6.9, .66, 0, 2, '#97573f', 'BRICK'); g.box(f, -.1, .66, 7.1, .08, .08, 2.08, '#bdb5a8', 'CONCRETE'); g.box(f, -.15, 5.2, 7.2, .24, .15, 2.2, '#ecebe7'); for (const u of [.08, 2.25, 4.5, 6.7]) { for (const d of [0, .2]) g.box(f, u + d - .08, .74, .035, 4.46, -.045, .035, '#f1f1ee', 'PLAIN', { back: true }); for (let y = .9; y < 5; y += .5) g.face([f.p(u - .07, y, -.06), f.p(u - .03, y, -.06), f.p(u + .14, y + .42, -.06), f.p(u + .1, y + .42, -.06)], '#f1f1ee', 'PLAIN', f.n); }
      for (const [u, d] of [[4.6, 0], [4.6, 1.2], [6.6, 0], [6.6, 1.2]]) g.box(f, u, 0, .05, 1.55 - d * .45, d + .05, .05, '#f1f1ee', 'PLAIN', { back: true }); for (let k = 0; k < 4; k++) g.box(f, 4.6, 0, 2, .56 - k * .15, .3 * (k + 1), .3 * (k + 1), '#b9b0a2', 'CONCRETE'); })] },
    add: [...[.104, .225].flatMap(u => [sash(u, .85, null, .55, 1.6), sash(u, .8, null, 3.4, 1.5)]), sash(.391, .5, null, 3.4, 1.35), door(.381, white, .4), ...[.337, .426].map(u => sash(u, .3, null, .2, 1.8)), ...[.55, 3.4].map(y => ({ ...sash(.579, .95, null, y, 1.55), wallAt: P.world(1.2, 13.25) })), ...[.55, 3.4].map(y => ({ ...sash(.113, .95, null, y, 1.55, 'right'), wallAt: P.world(3.3, 10.3) })), louvre(.219, 7, .28, .75), P.chimney(-1.5, 9.9, 9.3, '#7a4538', .6, .6),
      { ...glass('front', .656, 1.3, 1.15, 1, trim, [2, 1]), wallAt: P.world(2.4, -8.4) }, { ...man(.898), wallAt: P.world(6.2, -8.4) }, cover(P, 1.1, 4.6, -8.35, -5, 3.2, '#eceae4'), { ...drain(.7), wallAt: P.world(3, 13.25) }],
  }],
]);
P = lot(-926.41, 1625.41, 4.705, 226.71, 226.71, 17.5);
picture(5572, 'Webster Street', [-924.67, 1653.66], [
  // White lap house, wide grey hip roof over dark foundation, seen from the south: paired dark sashes at both ends of the long
  // side wall, a heat pump between them, a red brick chimney, and a brown-railed deck with a closed teal umbrella out front.
  [718746852, {
    extra: { front: 4.705, ...P.outline([-9, -4.3], [6.5, -4.3], [6.5, 5.4], [-9, 5.4]) }, parts: [P(-3.6, 6.5, -4.3, 4, 2.75, 4.4, 'hip', 'u'), P(-3.6, 5.2, 3.9, 5.5, 2.6, 3.1, 'shed', 'u', { ridgeAt: P.world(0, 3.9), ...open(trim, 1, .14) }), P(-9, -3.5, -4.3, 3.4, 2.69, 4, 'hip', 'u')], style: siding('#eceeec', '#a9a7a2', trim), fit: { ...inside(P.raise(.25, '#4c4a48', 'block')), streetDetails: [side(P, 'right', 6.52, -4.3, 4, cooler(4.2))] }, driveway: P.drive(-6.3, 3.4, 4.6),
    add: [pair(.12, 1.75, .9, 1.35, 'right'), pair(.867, 1.75, .9, 1.35, 'right'), { ...drain(.018, 'right') }, P.chimney(3.2, -1.5, 5, '#8f4334', .55, .55), P.chimney(-4.6, 1.4, 4.4, '#8f4334', .4, .4), overhead(.174, 4.2, 2.05), door(.49, white, .4), pair(.69, 1.6, .9, 1.3), porch(.387, .987, 2.2, 'none', 0, { railing: true, colour: '#6b4335', deckColour: '#7a5142', stepAt: .2 })],
    planting: [bush(.012, .9, .6, '#5f7d3a', .5, 'right')],
  }],
]);

// ================================================= Elm Street, Bryan Street and Woodrow Avenue

P = lot(358.23, 1411.84, 4.712, 241.88, 241.88, 15.75);
picture(5573, 'Elm Street', [338.99, 1401.55], [
  // Pale yellow bungalow: a smaller gabled porch in front of the main gable, white knee braces, a tapered post on a tall
  // white-painted brick pier, brown rail and white lattice under the deck.
  [789092779, {
    extra: { front: 4.712, ...P.outline([-4.1, -7.4], [3.5, -7.4], [3.5, 5], [1.2, 5], [1.2, 7.3], [-4.1, 7.3]) }, parts: [P(-4.1, 3.5, -7.4, 5, 3.3, 5.6, 'gable', 'v'), P(-4, 1.2, 4.9, 7.3, 3.2, 4.5, 'gable', 'v', open(trim, 0, .16))], style: siding('#e8d4a4', '#6e5b4e', trim),
    fit: { ...inside(P.raise(.95, '#c9c7c2', 'block')), streetDetails: [front(P, -4, 1.2, 7.32, (g, f) => { peakFace(3.3, 4.45, '#e8d4a4')(g, f); for (const u of [.02, 4.33]) { g.box(f, u, 0, .85, 1.9, 0, .85, '#e4e4e4', 'BRICK', { back: true }); g.box(f, u - .05, 1.9, .95, .1, .05, .95, '#f1f1ee', 'PLAIN', { back: true }); g.box(f, u + .2, 2, .45, 1.1, -.2, .45, '#f1f1ee', 'PLAIN', { back: true }); } g.box(f, 0, 3.08, 5.2, .24, .06, .16, trim); g.box(f, 2.54, 3.95, .1, .34, .1, .08, trim); g.box(f, 2.54, 4.18, .1, .1, .3, .28, trim); })] },
    add: [porch(.013, .697, 2.3, 'none', 0, { railing: true, colour: '#6e4433', deckColour: '#6e4433', stepAt: .12, skirt: 'lattice', skirtColour: trim }), door(.395, '#d9d6cf', .6), sash(.73, .85, null, .75, 1.35), sash(.118, .85, null, .75, 1.35), gableLight(.461, .7, 3.7, .5), ...[.194, .452, .758].map(v => sash(v, .85, null, .85, 1.3, 'right'))],
    planting: [bush(.303, 2, .5, '#6d8a49', 3.2), bush(.987, .6, .9, '#7f93b8', 1.4)],
  }],
]);
// Mown corner lot behind the Do Not Enter sign.
empty(548053076, 5574, 'mown corner lot with a board fence behind it, 2026', [20.25, 1281.09]);
P = lot(-786.68, 1913.26, 1.6126, 231.18, 231.18, 19.75);
picture(5575, 'Woodrow Avenue', [-761.92, 1928.27], [
  // Pale blue cottage with a steep cross gable: the south end is white stucco with dark timbers and a small gabled bay, a
  // white stucco chimney comes through the front slope, and a lattice-railed deck leads to a white door behind the tree.
  [448600159, {
    extra: { front: 1.6126, ...P.outline([-6.1, -10.9], [4, -10.9], [4, 7.6], [-6.1, 7.6]) }, parts: [P(-4.9, 4, -6.6, 3.8, 3.05, 6, 'gable', 'u'), P(-4.9, 3.6, -10.9, -6.5, 2.9, 4.2, 'shed', 'u', { ridgeAt: P.world(0, -6.5) }), P(-4.3, 4, 3.7, 7.6, 2.8, 4.1, 'shed', 'u', { ridgeAt: P.world(0, 3.7) }), P(-6.1, -4.8, -4, -1.1, 2.7, 3.9, 'gable', 'u')], style: { ...siding('#b3c6d6', '#8b8d8b', trim), wall2: { material: 'stucco', colour: '#e3e7e8', where: 'gables' } },
    fit: { ...inside(P.raise(.5, '#b4b8ba', 'block')), streetDetails: [side(P, 'left', -4.93, -6.6, 3.8, level(-.4, (g, f) => { const c = '#5b5650'; g.box(f, 5.12, 4.4, .16, 1.5, .05, .05, c); g.box(f, 3.6, 4.75, 3.2, .14, .05, .05, c); for (const [a, b] of [[3.9, 5], [6.35, 5.25]]) g.face([f.p(a, 4.75, .05), f.p(a + .16, 4.75, .05), f.p(b + .16, 5.8, .05), f.p(b, 5.8, .05)], c, 'PLAIN', f.n); })), ...[[-4.3, -8.35, .5, 2.6, 2.4], [-4.1, 1.75, .8, 4, 2.7]].map(([u, v, w, y, h]) => front(P, u, u + w, v, (g, f) => { g.box(f, 0, y, w, h, 0, .65, '#dcdfde', 'CONCRETE', { back: true }); g.box(f, -.05, y + h, w + .1, .1, .05, .75, '#c9c9c4', 'CONCRETE', { back: true }); }))] },
    add: [{ ...boards('left', .53, .795, .05, 3.05, '#e3e7e8', 'stucco'), wallAt: P.world(-4.9, 1) }, { ...boards('left', .232, .373, .05, 3.05, '#e3e7e8', 'stucco'), wallAt: P.world(-4.9, -5) }, { ...three(.451, 1.9, .8, 1.35, 'left'), wallAt: P.world(-6.1, -2.55), shutters: '#6f7f8f' }, { ...sash(.124, .8, null, .9, 1.2, 'left'), wallAt: P.world(-4.9, -8.6) },
      { ...door(.277, white, .1), wallAt: P.world(-3.3, 7.6) }, { ...pair(.723, 1.6, .8, 1.3), wallAt: P.world(1.2, 7.6) }, porch(.149, .426, 2, 'none', 0, { railing: true, colour: '#dfe3e4', skirt: 'lattice', skirtColour: '#dfe3e4', deckColour: '#a9a59b' })],
    planting: [bush(.248, 1.4, .7, '#b0605a', 2.6)],
  }],
]);
P = lot(-737.55, 2013.49, 4.706, 232.79, 232.79, 21.75);
picture(5576, 'Woodrow Avenue', [-761.38, 1998.93], [
  // Dark grey lap house with wide white trim: a broad front gable over a full porch on six square white posts, white planters
  // by the door, and a matching gable on the north side with a tall louvred vent.
  [109291577, {
    parts: [P(-6.4, 3.9, 1.9, 14.6, 3.15, 5.5, 'gable', 'v', roofed), P(-6.4, .5, 2, 11.8, 3.2, 5.65, 'gable', 'u'), P(-1.2, 6.4, -14.6, 3.5, 3.1, 4.8, 'gable', 'v'), P(-6.3, -1, -3.9, 2.1, 3, 3.9, 'gable', 'u'), ...rooms(P, 3.15, [-6.4, 3.9, 1.9, 11.9])], style: siding('#76777c', '#a29f97', trim), entryWalk: P.walk(-1.2, 14.8),
    fit: { ...inside(P.raise(.2, '#e9e9e5')), streetDetails: [front(P, -6.4, 3.9, 14.6, (g, f) => { for (const u of [0, 2.02, 4.04, 6.06, 8.08, 10.1]) g.box(f, u, .1, .2, 2.75, -.05, .2, trim, 'PLAIN', { back: true }); g.box(f, .05, 2.85, 10.2, .26, -.03, .25, trim, 'PLAIN', { back: true }); g.box(f, 0, 0, 10.3, .12, .1, 2.8, '#c2bbae', 'CONCRETE'); for (const u of [3.75, 5.7]) { g.box(f, u, .12, .5, .65, -2, .5, '#eeeeea'); g.box(f, u - .06, .74, .62, .1, -1.94, .62, '#eeeeea'); } }), front(P, -6.4, 3.9, 14.62, level(-.17, peakFace(3.2, 5.45, '#76777c')))] },
    add: [...[[.125, -4.8], [.25, -3.2], [.508, .1], [.648, 1.9]].map(([u, at]) => ({ ...framed(sash(u, .8, null, .6, 1.75), trim), wallAt: P.world(at, 11.9) })), { ...door(.383, white, .4), wallAt: P.world(-1.5, 11.9) }, framed(sash(.887, .75, null, 1.15, 1.1, 'left'), trim), framed(glass('left', .747, .75, 1.85, .42, trim), trim), louvre(.811, 4.5, .5, .85, 'left'), louvre(.402, 4.55, .45, .45), { ...framed(sash(.506, .75, null, .5, 1.8, 'left'), trim), wallAt: P.world(-6.3, -1.2) }, boards('front', 0, .016, 0, 3, trim, 'wood', { projection: .05 }), boards('left', .992, 1, 0, 3, trim, 'wood', { projection: .05 }), drain(.008)],
  }],
]);

// ================================================= Morningside Drive, Park Lane, Litton Road and Lakeview Drive

P = lot(876.1, 319.14, 4.717, 229.98, 229.98, 27.75);
picture(5578, 'Morningside Drive', [845.0, 326.83], [
  // One of the Morningside apartment blocks, end-on: brown brick to the eave, cream siding and a round white vent in the
  // broad gable, a white door and two air conditioners against the end wall.
  [618678229, {
    parts: [P(-8, 8, -7.6, 7.6, 2.5, 5.35, 'gable', 'v')], style: { ...brick('#7b5f4c', '#aeaaa3', trim), wall2: { material: 'siding', colour: '#d5d3bf', where: 'gables' } }, fit: { ...inside(base(.15)), streetDetails: [front(P, -8, 8, 7.62, (g, f) => { g.quad(f, 0, 2.35, 16, .22, .04, '#dcdacb', 'SIDING'); for (const u of [5.2, 6.5]) cooler(u)(g, f); g.box(f, 8.35, 3.2, .3, .16, .16, .14, '#4b4a48'); })] },
    add: [door(.609, white, .2), { ...vent(.5, 4.55, 'front', .68, .68, trim), shape: 'round' }, ...[.197, .605].flatMap(v => [pair(v, 1.6, .85, 1.25, 'right'), door(v < .4 ? .33 : .78, '#d9d6cc', .2, 'right')]), ...[.803, .395].map(v => pair(v, 1.6, .85, 1.25, 'left'))],
  }],
]);
P = lot(594.87, 162.71, 3.119, 224.74, 224.74, 17);
picture(5579, 'Park Lane', [567.54, 180.56], [
  // Tan-brown brick duplex under a low, wide-eaved hip roof: tall dark-framed windows with dark brick under the big ones, a
  // shaded double entry in the middle, a dark brown spout at the corner.
  [919214367, {
    parts: [P(-8.2, 8.2, -5.6, 5.5, 2.5, 3.85, 'hip', 'u', roofed), ...rooms(P, 2.5, [-8.2, -2, -5.6, 5.5], [-2, 2.2, -5.6, 4], [2.2, 8.2, -5.6, 5.5])], style: brick('#8d7253', '#c5b7a7', '#4a3a31'), fit: { ...inside(base(.15)), streetDetails: [side(P, 'left', -8.22, -5.6, 5.5, cooler(1.3, .95, .85, '#5a5d5b'))] }, entryWalk: P.walk(0, 5.6),
    add: [...[.137, .299, .707, .872].map(u => framed(sash(u, 1, null, .55, 1.6), '#4a3a31')), door(.433, '#3e332e', .5), door(.573, '#3e332e', .5), framed(pair(.676, 1.35, .95, 1.2, 'left'), '#4a3a31'), boards('left', .613, .739, .05, .92, '#493527', 'brick', { projection: .03 }), framed(sash(.176, .8, null, .95, 1.2, 'left'), '#4a3a31'), { ...drain(.004), colour: '#4a3a31' }],
    planting: [bush(.079, 1.2, .5, '#5f7d3a', .7)],
  }],
]);
P = lot(1329.62, 551.95, 4.7582, 242.37, 242.37, 20.25);
picture(5580, 'Litton Road', [1305.22, 537.07], [
  // Cream-white lap story-and-a-half under a steep tan-brown roof, seen from the north: blue-grey shutters, one shuttered
  // attic window, a tall glass storm door with block steps on the side, a lower gabled wing toward the road.
  [1047714109, {
    extra: { front: 4.7582, ...P.outline([-4.8, -6.4], [4.8, -6.4], [4.8, 4], [-.1, 4], [-.1, 9.1], [-4.8, 9.1]) }, parts: [P(-4.8, 4.8, -6.4, 4, 3.35, 7.6, 'gable', 'u'), P(-4.8, -.1, 3.9, 9.1, 3.3, 5.6, 'gable', 'v')], style: siding('#e6e7da', '#a99a88', trim), fit: { ...inside(P.raise(.6, '#a3a49c', 'block')), streetDetails: [side(P, 'left', -4.82, 4.2, 6.9, (g, f) => { g.box(f, 0, 0, 1.9, .3, 1.2, 1.2, '#6d6a62', 'CONCRETE'); g.box(f, 1.2, 0, 1.6, .56, 1.2, 1.2, '#77746b', 'CONCRETE'); })] },
    add: [shut(sash(.148, .75, null, .95, 1.4, 'left'), '#8b9aa6'), shut({ ...sash(.503, .8, null, .95, 1.5, 'left'), wallAt: P.world(-4.8, 1.4) }, '#8b9aa6'), { ...gableLight(.335, .7, 3.75, 1.45, 'left'), shutters: '#8b9aa6' }, { ...door(.832, '#3b3936', .1, 'left'), w: .8 }, { kind: 'service-meter', face: 'left', u: .368 },
      ...[[.167, -3.2], [.396, -1]].map(([u, at]) => ({ ...shut(sash(u, .95, null, 1.05, 1.2), '#8b9aa6'), wallAt: P.world(at, 9.1) })), { ...pair(.75, 1.6, .9, 1.3), wallAt: P.world(2.4, 4) }, { ...door(.573, white, .3), wallAt: P.world(.7, 4) }, { ...drain(.99, 'left') }],
    planting: [{ ...bush(.229, 2.6, .4, '#8f7a68', .8) }],
  }],
]);
P = lot(1115.73, -20.73, 1.7, 239.57, 239.57, 27.75);
picture(5581, 'Lakeview Drive', [1141.06, -7.84], [
  // Brown-red brick ranch on the lake: a big front-gabled garage at the right with a wide white door, four sets of lights and
  // black strap hinges, a taller hipped porch over the white door and its sidelights, tall white-framed windows.
  [63001058, {
    extra: { driveways: [{ material: 'concrete', path: [[1143.5, -20.9], [1140.3, -20.9], [1133.7, -20.9], [1124.4, -21.9]], widths: [7.9, 7.2, 7.4, 7.9] }] },
    parts: [P(-7.9, 7.4, -7, 7.4, 4.05, 7.7, 'hip', 'u', roofed), P(-1.5, 7.5, 3, 11.1, 4.2, 6.35, 'gable', 'v'), P(-2.8, 7.4, -11.7, -6.98, 4.05, 6.6, 'hip', 'v'), P(-5.6, -1.3, -1, 7.9, 4.5, 6.7, 'hip', 'v', roofed), ...rooms(P, 4.05, [-7.9, -5.3, -7, 7.4], [-5.3, -1.45, -7, 4.5], [-1.5, 7.4, -7, 4.45])], style: brick('#8a6458', '#bdb1a5', trim), driveway: P.drive(3, 11.1, 6.4),
    fit: { ...inside(P.raise(1.4, '#8a6458', 'brick')), streetDetails: [front(P, -5.45, -4.9, 7.55, (g, f) => g.box(f, 0, 0, .5, 3.15, 0, .5, '#8a6458', 'BRICK', { back: true })), front(P, -5.4, -1.5, 7.5, (g, f) => g.box(f, 0, -.3, 3.9, .42, 0, 3, '#c9c2b6', 'CONCRETE'))] },
    add: [{ ...overhead(.708, 5.5, 2.45, 'front', '#f1f0ec', { windows: 4, straps: true }), wallAt: P.world(3, 11.1) }, { kind: 'lantern', u: .487, y: 1.95 }, { kind: 'lantern', u: .929, y: 1.95 }, { ...vent(.708, 4.15, 'front', .36, .65, trim), shape: 'rect' }, { ...grid(sash(.071, .85, null, .55, 1.75), [3, 6]), wallAt: P.world(-6.8, 7.4) }, { ...sash(.224, .8, null, .55, 1.8), wallAt: P.world(-4.45, 4.5) }, { ...door(.325, white, .5), wallAt: P.world(-2.9, 4.5) }, ...[[.279, -3.6], [.37, -2.2]].map(([u, at]) => ({ ...sash(u, .3, null, .2, 1.8), wallAt: P.world(at, 4.5) })),
      { ...sash(.941, .75, null, .55, 1.75, 'left'), wallAt: P.world(-1.5, 9.75) }, { ...sash(.803, .75, null, .55, 1.75, 'left'), wallAt: P.world(-1.5, 6.6) }, { ...drain(.993, 'left'), wallAt: P.world(-1.5, 10.95) },
      kitBoards('right', 0, 1, -.35, 2.62, '#8f9789'), door(.07, white, .45, 'right'), sash(.28, .8, null, .5, 1.7, 'right'), sash(.445, .8, null, .5, 1.7, 'right'), sash(.675, .8, null, .5, 1.7, 'right'), kitGlass('right', .81, .7, 2.05, .3)],
    planting: [{ ...bush(.078, 1.4, .25, '#cbc6bb', .7) }],
  }],
]);

// ================================================= Dorney Drive, Springhill Road and Fifteenth Street

P = lot(-578.45, 562.0, 6.272, 220.41, 220.41, 17.5);
picture(5583, 'Dorney Drive', [-595.84, 538.28], [
  // Royal-blue lap ranch, white metal roof: cream shutters, a tan wood deck and ramp to the white door, stone planter wall
  // along the front, a paler peeling-blue end wall over a white basement, and the flag on a pole in a ring of stones.
  [574, {
    parts: [P(-7.7, 7.7, -4.2, 4.25, 3.1, 4.35, 'gable', 'u')], style: steelRoof(siding('#4a67a8', '#e9eae8', trim)),
    fit: { ...inside(P.raise(.5, '#e4e5e2', 'block')), streetDetails: [front(P, -7.7, 7.7, 4.3, (g, f) => { g.box(f, 7.6, -.3, 7.9, .75, 1.7, .3, '#a19b90', 'STONE'); g.box(f, 7.6, -.3, 7.8, .68, 1.4, 1.4, '#6b5a45'); g.box(f, 0, -.3, 2.6, .75, 1.7, .3, '#a19b90', 'STONE'); })] }, entryWalk: P.walk(-3.6, 7),
    add: [shut(three(.195, 2.5, .95, 1.3), '#ece4c9'), door(.393, white, .4), shut(sash(.565, .9, null, .95, 1.25), '#ece4c9'), shut(sash(.867, .95, null, .95, 1.25), '#ece4c9'), porch(.201, .468, 2.1, 'none', 0, { railing: true, colour: '#b99a72', deckColour: '#b99a72', stepAt: .12 }), boards('right', .006, 1, .05, 3.05, '#a9bfdc'), sash(.213, .8, null, .95, 1.2, 'right'), sash(.763, .8, null, .95, 1.2, 'right'), drain(.997)],
    planting: [{ kind: 'flagpole', u: .312, out: 7.5, h: 7.4 }, bush(.318, 2.4, .35, '#8d8478', 7.4)],
  }],
]);
P = lot(-406.35, 936.3, 3.595, 231.49, 231.49, 20.75);
picture(5584, 'Springhill Road', [-424.76, 951.69], [
  // Dark blue board-and-batten house, white metal roof, white-painted foundation that deepens toward the low left end: a big
  // tin star on the wall, a white door on a stone step at the right.
  [773, {
    extra: { driveway: { material: 'concrete', path: [[-412.45, 958.35], [-410.94, 955.86], [-408.88, 952.43], [-406.33, 948.51], [-404.51, 944.54], [-403.68, 942.97]], widths: [7.4, 7.12, 5.73, 5.63, 5.13, 5.1] } },
    parts: [P(-8.6, 8.6, -4.35, 4.4, 3.1, 4.6, 'gable', 'u')], style: steelRoof({ wall: 'wood', wallColour: '#2b4a86', roofColour: '#eceded', trim }), driveway: P.drive(6.8, 4.4, 4),
    fit: { ...inside(P.raise(.75, '#eceeec', 'block')), streetDetails: [front(P, -4, -3.2, 4.46, (g, f) => g.face(Array.from({ length: 10 }, (_, i) => { const a = Math.PI * (.5 + i / 5), r = i % 2 ? .15 : .38; return f.p(.4 + r * Math.cos(a), 2.35 + r * Math.sin(a), .03); }), '#b9b08d', 'PLAIN', f.n))] },
    add: [pair(.473, 1.7, .85, 1.2), door(.703, white, .3), sash(.825, 1, null, .85, 1.2), sash(.116, .9, null, .85, 1.2), { ...glass('front', .151, .65, -.5, .32, trim), basement: true }, stoop(.657, .75, 1.2, { concreteColour: '#8d877b' }), { ...drain(.004) }],
    planting: [bed(.313, 9, .7, 0, '#8a3f2e')],
  }],
]);
P = lot(389.85, 766.45, .006, 236.59, 236.59, 21.5);
picture(5585, '15th Street', [395.77, 739.0], [
  // Long red-brown brick ranch, tan hip roof with deep eaves: two high slider windows, a white storm door, a broad picture
  // window with side sashes over a black bench, and a grey-sided double garage standing half open at the right.
  [680, {
    parts: [P(-9.4, 10, -1.7, 8.5, 2.9, 4.65, 'hip', 'u'), P(-9.4, 3.1, -8.5, 4.9, 2.84, 4.7, 'hip', 'v')], style: brick('#85533e', '#b6aea3', '#8d8577'), driveway: P.drive(7, 8.5, 6.6), fit: { ...inside(base(.4)), streetDetails: [front(P, -.4, 3, 9.35, (g, f) => { g.box(f, 0, .38, 1.9, .06, .2, .45, '#26262a', 'PLAIN', { back: true }); g.box(f, 0, .44, 1.9, .45, -.22, .04, '#26262a', 'PLAIN', { back: true }); for (const u of [0, 1.85]) g.box(f, u, 0, .05, .65, .2, .45, '#26262a', 'PLAIN', { back: true }); })] },
    add: [{ ...glass('front', .085, 1.45, 1.35, .85, '#6f665a', [2, 1]) }, { ...glass('front', .247, 1.45, 1.35, .85, '#6f665a', [2, 1]) }, door(.394, white, .7), { ...triple(.541, 2.7, .8, 1.45) }, { kind: 'lantern', u: .446, y: 1.75 }, ...[[.673, .987, 2.2, 2.86], [.806, .821, 0, 2.2], [.969, .987, 0, 2.2]].map(([a, b, y0, y1]) => boards('front', a, b, y0, y1, '#8b8577', 'siding', { projection: .03 })), { ...overhead(.74, 2.5, 2.1, 'front', '#8b8577', { openDepth: 5 }), wallAt: P.world(4.95, 8.5) }, overhead(.894, 2.8, 2.1, 'front', '#8f897b'), stoop(.351, .66, 1.8, { deckHeight: .15, concreteColour: '#cbbfae' }), { ...drain(.004) }, { ...drain(.995) }],
    planting: [bush(.093, 1.6, .5, '#a3a978', 1.4), bush(.216, 1.4, .5, '#8fa35e', 1.4), bush(.33, 1.6, .5, '#8fa35e', 1.4), bush(.268, .8, .7, '#b0506a', .8), bush(.026, 1, .6, '#5f7d3a', .8)],
  }],
]);
P = lot(562.47, 265.77, 4.692, 229.96, 229.96, 19.25);
picture(5586, 'Burnam Road', [537.71, 256.53], [
  // Red-brown brick duplex, mirrored round a double garage gable: two plain white doors with a lamp over each, and on both
  // sides a white storm door between two white-framed windows. One wide concrete drive.
  [11007, {
    extra: { front: 4.692, ...P.outline([-11.9, -6.4], [11.9, -6.4], [11.9, 6.4], [-11.9, 6.4]) }, parts: [P(-11.9, 11.9, -6.4, 4, 2.7, 4.75, 'gable', 'u'), P(-3.9, 3.9, 3, 6.4, 2.64, 4.75, 'gable', 'v')], style: brick('#976a50', '#b39c8b', trim), fit: { ...inside(base(.15)), streetDetails: [front(P, -3.9, 3.9, 6.42, (g, f) => { for (const u of [1.8, 5.8]) g.box(f, u - .1, 2.5, .2, .32, .2, .18, '#26262a', 'PLAIN', { back: true, bottom: true }); })] }, driveway: P.drive(0, 6.4, 7.6),
    add: [...[[.412, -2.1], [.58, 1.9]].flatMap(([u, at]) => [{ ...overhead(u, 2.75, 2.15), wallAt: P.world(at, 6.4) }]), ...[[.088, .185, .252], [.912, .815, .748]].flatMap(([a, b, c]) => [sash(a, 1, null, .8, 1.3), door(b, white, .6), sash(c, 1.05, null, .8, 1.3)]), { kind: 'lantern', u: .216, y: 1.8 }, { kind: 'lantern', u: .784, y: 1.8 }, drain(.998)],
  }],
]);
P = lot(-628.15, 739.95, 2.999, 221.27, 221.27, 20.5);
picture(5587, 'Spring Hill Road', [-642.02, 767.52], [
  // White lap ranch on the corner, tan hip roof: a five-light bow window behind a dark shrub, a white storm door on a
  // white-railed step, a narrow window, and a low timber wall holding up the bed along the front.
  [666, {
    parts: [P(-10.3, 7.4, -.3, 8.6, 3.05, 4.85, 'hip', 'u'), P(-4.5, 6.6, -9.2, 3, 2.99, 4.9, 'hip', 'v')], style: siding('#e9eae7', '#beaf97', trim), fit: { ...inside(P.raise(.65, '#dfe0dc', 'block')), streetDetails: [front(P, -9.8, 7.2, 10.2, (g, f) => g.box(f, 0, -.3, 17, .6, 0, .25, '#6e5344', 'WOOD', { back: true }))] },
    add: [sash(.316, .6, null, .85, 1.25), grid(glass('front', .525, 2.5, .8, 1.35, trim), [5, 1]), door(.72, white, .7), { kind: 'lantern', u: .76, y: 1.75 }, boards('front', .814, .91, 0, 2.05, '#efefec', 'panel', { projection: .04 }), porch(.684, .932, 1.5, 'none', 0, { railing: true, colour: trim, concreteColour: '#c2bcb0' }), sash(.141, 1, null, .95, 1.2), sash(.742, 1, null, .95, 1.2, 'left')],
    planting: [bush(.446, 2, 1.7, '#3d5a33', 1), bush(.831, 1.6, 1, '#c5cfae', 2.1), bush(.266, 1.6, .8, '#5f7d3a', .8)],
  }],
]);
// A white frame house behind cedars in the 2013 picture; the newer aerial picture shows only lawn.
empty(369209564, 5577, 'house in the 2013 picture, plain lawn in the newer aerial picture', [1427.17, 753.39]);

// ================================================= Hillside Drive, Saint Louis Avenue, Maple Street, Calhoun Street and Polk Street

P = lot(-933.69, 1254.32, 4.06, 233.79, 233.79, 15.25);
picture(5591, 'Hillside Drive', [-956.93, 1241.8], [
  // White lap ranch seen from its garage end: one small slider high in the end wall over a black foundation, a satellite
  // dish, then along the front a white garage door, shuttered triple window, door and round yellow-green shrubs.
  [582760675, {
    parts: [P(-11, 11, -4.25, 4.2, 3.05, 4.4, 'hip', 'u')], style: siding('#e6ebec', '#b4a89a', trim), fit: { ...inside(P.raise(.5, '#26272b', 'block')), streetDetails: [side(P, 'left', -11.02, -4.25, 4.2, (g, f) => { disc(g, f, 5, 3.35, .28, .55, '#c9cbca'); g.box(f, 4.96, 2.75, .05, .6, .3, .3, '#8a8c8b'); })] }, driveway: P.drive(-9.6, 4.2, 4),
    add: [{ ...glass('left', .467, 1, 1.65, .45, trim, [2, 1]) }, overhead(.068, 2.45, 2.15), shut(three(.382, 2.4, .8, 1.5), '#59646c'), door(.495, white, .5), { kind: 'lantern', u: .464, y: 1.8 }, shut(sash(.727, .95, null, .8, 1.5), '#59646c'), shut(sash(.891, .95, null, .8, 1.5), '#59646c'), stoop(.455, .555, 1.2, iron('#5a5d60')), drain(.004)],
    planting: [bush(.427, 1.6, 1.4, '#a9b545', 1.2), bush(.6, 1.6, 1.4, '#a9b545', 1.2), bush(.709, 1.2, .8, '#4f7a35', 1), bush(.786, 1.2, .8, '#4f7a35', 1), bush(.882, 1.2, .8, '#4f7a35', 1)],
  }],
]);
P = lot(1541.51, 1395.57, -1.6, 233.34, 233.34, 9.5);
picture(5592, 'Saint Louis Avenue', [1528.3, 1398.66], [
  // White ribbed-metal shed, brown rake trim: a pair of tall sliding doors under one long steel track that runs out past the
  // left corner to a wooden post, and a weathered basketball backboard in the peak.
  [2302068142, {
    extra: { front: -1.6, ...P.outline([-5.1, -5], [3.3, -5], [3.3, 4.3], [-5.1, 4.3]) }, from: 'house', kind: 'garage', parts: [P(-5.1, 3.3, -5, 4.3, 2.75, 4.05, 'gable', 'v')], style: steel('#e6e9ec', '#cfd2d2', '#5a4a42'),
    fit: { ...inside(base(.05)), ...shop, streetDetails: [front(P, -5.1, 3.3, 4.32, (g, f) => { g.box(f, -4.9, 2.42, 13.4, .22, .22, .2, '#aeb0ad', 'METAL', { back: true, bottom: true }); g.box(f, -3.9, 0, .18, 2.9, .18, .18, '#8d7f70', 'WOOD', { back: true }); g.box(f, .05, .05, 4.1, 2.38, .1, .08, '#dfe3e7', 'METAL'); g.box(f, 4.2, .05, 4.15, 2.38, .14, .12, '#e6e9ec', 'METAL'); g.box(f, 4.17, .05, .05, 2.38, .16, .1, '#8f9294'); g.box(f, 3.2, 2.95, 1.15, .6, .5, .06, '#dcd9d3', 'PLAIN', { back: true }); disc(g, f, 3.775, 3.55, .57, .5, '#dcd9d3', 0, Math.PI); g.box(f, 3.6, 2.92, .4, .05, .8, .3, '#b0563a'); g.box(f, 3.74, 2.45, .08, .6, .44, .3, '#77797a'); })] },
  }],
]);
P = lot(728.28, 466.08, 1.87, 235.45, 235.45, 15.5);
picture(5593, 'Maple Street', [744.35, 458.9], [
  // Low grey-taupe panelled house behind a big spruce: tan-brown hip roof, dark green fascia and shutters, a hanging basket.
  [81699407, {
    extra: { front: 1.87, ...P.outline([-5.4, -5.4], [5.4, -5.4], [5.4, 5.4], [-5.4, 5.4]) }, parts: [P(-5.4, 5.4, -5.4, 5.4, 3.6, 5.2, 'hip', 'u')], style: { wall: 'wood', wallColour: '#97968c', roofColour: '#b5a898', trim: '#1f4a42' }, fit: inside(P.raise(1.4, '#8f8d84', 'block')),
    add: [...[.389, .75].map(u => shut(framed(sash(u, .95, null, .7, 1.2), '#eceae4'), '#1f4a42')), door(.917, white, .4)],
    planting: [bush(.204, 1.2, .8, '#6f8f45', .9), bush(.324, 1.6, .5, '#7f9a55', .9)],
  }],
]);
P = lot(-652.08, 1579.14, 6.3169, 228.05, 228.05, 19.25);
picture(5594, 'West Calhoun Street', [-642.91, 1554.38], [
  // White lap house, dark grey pyramid roof with a taller gabled wing at the right holding one tall blind window; an open
  // corner porch on blue-grey tapered posts over concrete-block piers, brown deck, blue-grey beam and casings.
  [665629975, {
    extra: { front: 6.3169, ...P.outline([-5.8, -7.4], [5.5, -7.4], [5.5, 7.4], [-5.8, 7.4]) }, parts: [P(-4, 2.15, -2.6, 7.4, 2.95, 5.95, 'hip', 'u', roofed), P(2.1, 5.5, -7.4, 7.25, 3.6, 5.6, 'gable', 'v'), P(-5.8, -.9, -4.3, 1.4, 3.5, 5.2, 'gable', 'u'), P(-3.4, 2.15, -7.4, -2.55, 2.9, 3.9, 'gable', 'v'), ...rooms(P, 2.95, [-1.95, 2.15, -2.6, 7.4]), ...rooms(P, 2.88, [-4, -1.9, 1.35, 4])], style: siding('#eceeec', '#77777a', trim), entryWalk: P.walk(-2.7, 8.8),
    fit: { ...inside(P.raise(.6, '#8a93a0', 'block')), streetDetails: [front(P, -4, 2.15, 7.42, (g, f) => { const b = '#7d8b98'; g.box(f, 0, 2.7, 6.15, .24, 0, .16, b, 'PLAIN', { back: true, bottom: true }); for (const [u, d] of [[0, 0], [1.75, 0], [0, -2.9]]) { g.box(f, u, 0, .5, 1.35, d, .5, '#a9adb0', 'BLOCK', { back: true }); g.box(f, u - .04, 1.35, .58, .08, d + .04, .58, '#c3c6c7', 'CONCRETE', { back: true }); if (u < 1) g.box(f, u + .1, 1.43, .3, 1.3, d - .1, .3, b, 'PLAIN', { back: true }); } }), side(P, 'left', -4.02, 4, 7.4, (g, f) => { g.box(f, 0, 2.7, 3.4, .24, 0, .16, '#7d8b98', 'PLAIN', { back: true, bottom: true }); g.box(f, 0, 1.05, 3, .06, -.12, .06, '#7d8b98', 'PLAIN', { back: true }); g.box(f, 0, .72, 3, .06, -.12, .06, '#7d8b98', 'PLAIN', { back: true }); for (let u = .2; u < 2.9; u += .22) g.box(f, u, .75, .05, .32, -.13, .04, '#7d8b98', 'PLAIN', { back: true }); }), front(P, -4, -1.9, 7.3, (g, f) => g.box(f, .5, .5, 1.25, .1, 0, 3.3, '#8d5b41', 'WOOD'))] },
    add: [{ ...framed(sash(.487, 1.3, null, 1, 1.05), '#7d8b98'), layout: 'double-vertical', wallAt: P.world(-.3, 7.4) }, { ...framed(glass('front', .845, .85, .6, 1.8, '#7d8b98')), frame: '#7d8b98', wallAt: P.world(3.75, 7.25) }, louvre(.85, 3.55, .42, .55), { ...door(.292, '#7d8b98', .4), wallAt: P.world(-2.5, 4) }, { ...sash(.212, .6, null, .6, 1.5), wallAt: P.world(-3.4, 4) }, stoop(.204, .327, 1.2, { concreteColour: '#b9bcbb' }), { ...three(.412, 1.8, .7, 1.5, 'left'), wallAt: P.world(-5.8, -1.3) }, P.chimney(.2, 2.2, 6.1, '#a9acad', .25, .25, 'metal')],
  }],
]);
P = lot(-368.37, 1337.94, 3.2241, 235.63, 235.63, 16.5);
picture(5595, 'West Polk Street', [-371.3, 1356.91], [
  // Low brown-roofed ranch in red-brown shingles: a cream board gable over the left half, a tan brick panel with a paired
  // window, a black iron storm door behind a clipped yew, and a cream garage door with four small lights at the right.
  [1005223863, {
    extra: { front: 3.2241 }, parts: [P(-5.5, 2.1, -6.4, 6.1, 2.85, 4.3, 'gable', 'v'), P(2.05, 5.5, -2.6, 6.1, 2.75, 3.5, 'gable', 'u')], style: siding('#8a4634', '#a07b5e', '#e6dcc2', { wall2: { material: 'wood', colour: '#f0e3bd', where: 'gables' } }), driveway: P.drive(3.6, 6.1, 3.6, 18.4),
    fit: { ...inside(P.raise(.45, '#b9b2a2', 'concrete')), streetDetails: [front(P, -5.5, 5.5, 6.12, (g, f) => { g.quad(f, 0, .35, 2.75, 1.05, .03, '#a04a38', 'SHINGLE'); g.quad(f, 7.55, .3, .4, 2.4, .03, '#8e4836', 'SHINGLE'); g.quad(f, 10.35, .3, .6, 2.4, .03, '#8e4836', 'SHINGLE'); })] },
    add: [boards('front', .385, .686, -.4, 2.35, '#ecce9a', 'brick'), { ...framed(pair(.175, 1.7, .95, 1.25), '#e6dcc2') }, door(.339, '#2c2f36', .2), { ...framed(pair(.535, 1.6, 1.0, 1.12), trim) }, overhead(.827, 2.4, 1.95, 'front', '#e8dcbe', { windows: 4 }), porch(.226, .681, .75, 'shed', 0, { roofOnly: true, roofRise: .3, colour: '#e6dcc2' }), stoop(.262, .39, 1.1, { concreteColour: '#b9b2a2' }), { kind: 'lantern', u: .285, y: 1.6 }, drain(.996)],
    planting: [{ kind: 'hedge', u: .371, w: 2.4, h: .85, out: 1.8, colour: '#39502d' }, bush(.098, 1, .6, '#c990a4', .9)],
  }],
]);

// ================================================= Third Street, Maple Street and Grandview Avenue

P = lot(-1184.43, 2160.36, 3.123, 217.99, 217.99, 19.5);
picture(5596, '3rd Street', [-1172.69, 2186.9], [
  // Long cream lap ranch in two steps under rose-brown roofs, black shutters: a new pine deck and stair at the white
  // three-light door, a triple window, a flag, and an open white carport across the right end.
  [1674520503, {
    parts: [P(-12, 2.35, -1, 7.8, 2.95, 4.35, 'gable', 'u'), P(2.3, 7.55, -1, 7.65, 2.9, 4.2, 'gable', 'u')], style: siding('#e6d9bd', '#b09a90', trim), driveway: P.drive(9.3, 7.7, 4.6), fit: inside(P.raise(.7, '#cfc6b0', 'block')),
    add: [shut(sash(.056, .85, null, .75, 1.25), '#2e2d31'), shut(sash(.223, .6, null, 1.1, .9), '#2e2d31'), door(.32, white, .1), { kind: 'lantern', u: .353, y: 1.85 }, shut({ ...triple(.56, 2.4, .75, 1.2) }, '#2e2d31'), shut(sash(.78, .95, null, 1.05, .9), '#2e2d31'), shut(sash(.946, .95, null, .75, 1.25), '#2e2d31'), porch(.072, .481, 1.9, 'none', 0, { railing: true, colour: '#c39a66', deckColour: '#c39a66', stepAt: .72 }), cover(P, 7.5, 11.2, .6, 7.8, 2.8, '#ecece8'), drain(.997)],
    planting: [{ kind: 'flagpole', u: .66, out: 5, h: 6 }, { kind: 'lamp-post', u: .65, out: 1.6 }],
  }],
]);
P = lot(671.64, 767.75, 1.607, 245.21, 245.21, 24.75);
picture(5597, 'Maple Street', [697.02, 765.91], [
  // White lap ranch, blue-grey standing-seam hip roof with black gutters: white garage door with a row of lights, a recessed
  // white-railed deck, black shutters, and a big rusty star beside the triple window.
  [688636570, {
    parts: [P(-8.3, 8.2, -6.8, 3.65, 3.15, 4.7, 'hip', 'u', roofed), P(.1, 8.2, 1, 6.75, 3.15, 4.5, 'hip', 'v', roofed), ...rooms(P, 3.15, [-8.3, -4.55, -6.8, 3.6], [.1, 8.2, -6.8, 6.72]), ...rooms(P, 3.08, [-4.6, .15, -6.8, 2])], style: steelRoof(siding('#eceeed', '#7f8ca3', '#e9ebea')), driveway: P.drive(-6.1, 3.6, 3.6),
    fit: { ...inside(P.raise(.75, '#77736b', 'block')), streetDetails: [front(P, .9, 1.7, 6.74, level(-.3, (g, f) => g.face(Array.from({ length: 10 }, (_, i) => { const a = Math.PI * (.5 + i / 5), r = i % 2 ? .16 : .4; return f.p(.4 + r * Math.cos(a), 2.3 + r * Math.sin(a), .03); }), '#6b4a3a', 'PLAIN', f.n)))] },
    add: [{ ...overhead(.133, 2.45, 2.1, 'front', trim, { windows: 4 }), wallAt: P.world(-6.1, 3.6) }, { kind: 'lantern', u: .133, y: 1.85 }, { ...shut(sash(.321, .8, null, 1.15, .95), '#2c2d31'), wallAt: P.world(-3, 2) }, { ...pair(.458, 1.4, 1.05, 1.05), wallAt: P.world(-.75, 2) }, { ...door(.385, white, .4), wallAt: P.world(-1.95, 2) }, { ...porch(.23, .506, 1.6, 'none', 0, { railing: true, colour: '#eceeec', deckColour: '#c9c5bb', stepAt: .7 }), wallAt: P.world(-2.2, 2) }, shut(grid(three(.748, 2.7, .55, 1.65), [3, 4]), '#2c2d31'), { ...drain(.994), colour: '#5a4338' }, { ...drain(.006), colour: '#2b2c30', wallAt: P.world(-8.2, 3.6) }],
    planting: [bush(.552, 1.4, .8, '#8fae3f', .9), bush(.642, .9, .5, '#a9a86a', .8), bush(.77, .8, .4, '#9ab04f', .8), { kind: 'cone', u: .964, w: .9, h: 1.3, colour: '#5f8038', out: 1 }, { ...bush(.236, 1.6, .7, '#7f9a55', 2.5) }],
  }],
]);
P = lot(-1253.86, 1438.12, 4.4606, 228.06, 228.06, 34);
picture(5598, 'Grandview Avenue', [-1295.34, 1444.71], [
  // Red brick house end-on to the road: a broad front-gabled garage with a white louvred peak, two white doors in one white
  // surround with a basketball hoop above, a white-posted porch at the right behind the shrubs, drive edged in brick.
  [76402425, {
    extra: { front: 4.4606, ...P.outline([-7, -14.3], [8, -14.3], [8, 13.3], [-7, 13.3]) }, parts: [P(-7, 6, -1, 13.3, 2.4, 5.65, 'gable', 'v'), P(-7, 3.1, -14.3, -.9, 2.33, 5.2, 'gable', 'v'), P(5.9, 8, 1.5, 11.5, 2.3, 2.8, 'shed', 'v', { ridgeAt: P.world(5.9, 6), ...open(trim, 3, .16) })], maxDistance: 60, style: brick('#b06e53', '#999391', trim), driveway: P.drive(-2.6, 13.3, 7),
    fit: { ...inside(base(.1)), streetDetails: [front(P, -7, 6, 13.32, (g, f) => { g.face([f.p(4.6, 4.7, .03), f.p(8.4, 4.7, .03), f.p(6.5, 5.6, .03)], '#eceeec', 'SIDING', f.n); g.box(f, 4.5, 4.6, 4, .1, .07, .07, trim); g.box(f, 1.55, 0, .16, 2.5, .06, .06, trim); g.box(f, 1.55, 2.08, 5.6, .45, .07, .07, trim); g.box(f, 4.2, 0, .3, 2.1, .06, .06, trim); g.box(f, 7, 0, .16, 2.5, .06, .06, trim); g.box(f, 3.7, 3, 1.25, .85, .55, .06, '#f1f1ee', 'PLAIN', { back: true }); g.box(f, 4.12, 2.95, .42, .05, .95, .4, '#b0563a'); g.box(f, 4.28, 2.55, .08, .6, .5, .45, '#77797a'); })] },
    add: [overhead(.227, 2.5, 2.08, 'front', trim, { windows: 2 }), overhead(.442, 2.5, 2.08, 'front', trim, { windows: 2 }), P.chimney(-1.9, 4, 6.4, '#e5e3dd', .6, .5), ...[.772, .591].map(v => ({ ...sash(v, .9, null, .8, 1.3, 'left') })), { ...door(.246, white, .4, 'right'), wallAt: P.world(6, 6.5) }, { ...pair(.149, 1.5, .8, 1.3, 'right'), wallAt: P.world(6, 9.2) }],
    planting: [{ kind: 'hedge', u: .004, w: 3, h: 1.5, out: 1.6, colour: '#3f6a2c' }, bush(.892, 2.6, 2.4, '#5f8a3f', 1.6), bush(.996, 1.6, .6, '#6f8f3c', 2.4)],
  }],
]);
// Lawn with a playset and a boat on its trailer.
empty(1818841778, 5599, 'lawn with a swing set and a parked boat at the mapped outline, 2026', [-1507.62, 1345.84]);

// ================================================= Garr Field Avenue, Calhoun Street and Mansur Street

P = lot(-1007.2, 2545.78, .125, 220.99, 220.99, 16.25);
picture(5600, 'Garr Field Avenue', [-1004.22, 2526.39], [
  // Grey-white vinyl split-level, its upper floor stepping out over the lower: black shutters, a recessed black entry door
  // between sidelights, wide concrete steps with black rails, two white garage doors down at the right.
  [1615132288, {
    extra: { ...P.outline([-4.95, -4.7], [12.4, -4.7], [12.4, 6.2], [-4.95, 6.2]) }, parts: [P(-4.95, 12.4, -4.7, 6.2, 4.05, 6.8, 'gable', 'u', roofed), ...rooms(P, 4.05, [-4.95, 1, -4.7, 6.2], [3.15, 12.4, -4.7, 6.2]), ...rooms(P, 3.98, [.95, 3.2, -4.7, 5.4])], style: siding('#d9dad9', '#aaa8a4', trim), driveway: P.drive(7, 6.2, 8),
    fit: { ...inside(P.raise(.35, '#cfcfca')), streetDetails: [...[[-4.95, 1, .41], [3.15, 12.4, .87]].map(([a, b, dy]) => front(P, a, b, 6.22, level(dy, (g, f) => { g.box(f, -.02, 1.38, f.L + .04, .14, .1, .1, trim); g.box(f, 0, 1.4, .1, 2.6, .05, .05, trim); g.box(f, f.L - .1, 1.4, .1, 2.6, .05, .05, trim); }))), front(P, -6, .8, 7.7, (g, f) => g.box(f, 0, -.3, 6.8, .8, 0, .3, '#77736c', 'STONE', { back: true }))] },
    add: [{ ...shut(grid(pair(.17, 1.8, 1.95, 1.5), [3, 4]), '#232326'), wallAt: P.world(-2, 6.2) }, { ...shut(pair(.173, 1.75, .02, .85), '#232326'), wallAt: P.world(-1.95, 6.2) }, { ...door(.406, '#2b2622', .5), wallAt: P.world(2.1, 5.4) }, ...[[.363, 1.35], [.45, 2.85]].map(([u, at]) => ({ ...sash(u, .26, null, .55, 1.4), wallAt: P.world(at, 5.4) })), { kind: 'lantern', u: .334, y: 1.85 }, { kind: 'lantern', u: .478, y: 1.85 },
      ...[.588, .827].map(u => shut(grid(sash(u, .85, null, 2.1, 1.35), [3, 4]), '#232326')), overhead(.582, 2.6, 2.1), overhead(.79, 2.6, 2.1), { kind: 'lantern', u: .686, y: .55 }, stoop(.343, .476, 1.7, { stepRailColour: '#26262a', concreteColour: '#b3aea3' })],
    planting: [bush(.02, 2.4, 1.6, '#6a2f3a', 1.3), bush(.303, 1, 1.7, '#4f7a35', .9), bush(.101, .6, .5, '#5f7d3a', .7), bush(.239, .6, .5, '#5f7d3a', .7)],
  }],
]);
P = lot(182.81, 1520.99, 3.14, 241.95, 241.95, 23.75);
picture(5601, 'West Calhoun Street', [173.66, 1547.53], [
  // Old red-brown brick commercial front with a tile coping, stone name panel and soldier-course openings bricked in round a
  // white-framed glass door; at the left a low white-sided shop cuts the corner under a bright blue steel mansard.
  [635792760, {
    from: 'house', kind: 'commercial', storeys: 1, parts: [P(-6.55, 12.6, -18.4, 18.4, 6.4, 6.4, 'flat', 'u'), P(-12.6, -6.5, -18.4, 18.4, 4.5, 4.5, 'flat', 'v')], style: brick('#a36043', '#c9cdcd', '#a36043'),
    fit: { ...inside(P.raise(.02, '#8f887c')), ...shop, noSign: true, streetDetails: [front(P, -6.5, 12.6, 18.42, (g, f) => { g.box(f, 0, 6.4, 19.1, .3, 0, .3, '#a36043', 'BRICK', { back: true }); g.box(f, -.05, 6.68, 19.2, .12, .1, .5, '#6b4436', 'PLAIN', { back: true }); g.box(f, 7.3, 5.35, 4.5, .5, .04, .04, '#cbb9a4', 'STONE'); const s = '#7a4736', q = '#cbb9a4'; for (const u of [5.95, 13.2]) { for (const d of [-.58, .48]) g.box(f, u + d, .02, .12, 2.25, .05, .05, trim); g.box(f, u - .58, 2.17, 1.18, .14, .05, .05, trim); } for (const [u, y, w] of [[.6, 3.8, 2.4], [16.1, 3.8, 2.4], [3.55, 3.1, 3], [12.55, 3.1, 3]]) g.box(f, u, y, w, .25, .03, .03, s, 'BRICK'); for (const [u, y] of [[3, 3.83], [15.9, 3.83], [3.4, 3.12], [6.7, 3.12], [12.2, 3.12], [15.6, 3.12]]) g.quad(f, u, y, .22, .22, .04, q, 'STONE'); }),
      along(P, [-12.65, 12.35], [-6.5, 18.42], (g, f) => { const w = '#eeefee', b = '#5b8bc4', L = f.L; g.box(f, 0, .8, L, 2.4, .04, .04, w, 'SIDING'); g.box(f, 0, 0, L, .8, .06, .06, '#2f3034', 'BRICK'); g.box(f, L - .14, .8, .14, 2.4, .08, .08, trim); g.box(f, 2.4, .72, 3, 1.4, .09, .06, trim); for (const u of [2.48, 3.12, 4.6]) g.quad(f, u, .8, u === 3.12 ? 1.42 : .58, 1.24, .1, '#23282b', 'GLASS'); g.box(f, -.6, 3.05, L + .9, .16, .8, .8, trim, 'PLAIN', { bottom: true }); g.face([f.p(-.6, 3.2, .8), f.p(L + .3, 3.2, .8), f.p(L - .1, 5.1, 0), f.p(0, 5.1, 0)], b, 'METALROOF', f.n); g.face([f.p(L + .3, 3.2, .8), f.p(L + .5, 3.2, 0), f.p(L - .1, 5.1, 0)], b, 'METALROOF'); }),
      side(P, 'left', -12.65, -18.4, 12.35, (g, f) => { const L = f.L; g.box(f, 0, .8, L, 2.4, .04, .04, '#eeefee', 'SIDING'); g.box(f, 0, 0, L, .8, .06, .06, '#2f3034', 'BRICK'); g.box(f, 0, 3.05, L + .35, .16, .8, .8, trim, 'PLAIN', { bottom: true }); g.face([f.p(0, 3.2, .8), f.p(L + .35, 3.2, .8), f.p(L, 5.1, 0), f.p(0, 5.1, 0)], '#5b8bc4', 'METALROOF', f.n); })] },
    add: [{ ...framed(door(.478, '#23262a', .1), trim) }, { ...framed(door(.766, '#23262a', .1), trim) }, { ...glass('front', .621, 1.8, .1, 2.6, trim, [2, 1]) }],
  }],
]);
P = lot(-196.09, 1976.98, 1.5893, 236.51, 236.51, 20.75);
picture(5602, 'Mansur Street', [-171.35, 1991.13], [
  // Dark barn-red board house behind the trees, brown roof: a long low front gable with one white-framed window, and a
  // second lower gable at the right holding a dark doorway and an open dark window.
  [351892259, {
    extra: { front: 1.5893 }, parts: [P(-2.75, 5.6, -9.2, 9, 2.75, 4.5, 'gable', 'v'), P(1.5, 6.95, -3, 9.25, 2.1, 3.7, 'gable', 'v', roofed), ...rooms(P, 2.1, [1.5, 5.65, 6, 9.25], [5.55, 6.95, -3, 9.24]), P(-7.1, -2.7, -2.9, 4.6, 2.6, 4.2, 'gable', 'u')], style: { wall: 'wood', wallColour: '#7d4638', roofColour: '#7a5c4d', trim: '#5a3a30' }, fit: inside(P.raise(.35, '#8d877b')),
    add: [{ ...framed(sash(.448, .85, null, .85, 1.3), '#d9d8d2'), wallAt: P.world(-.8, 9) }, { ...door(.566, '#241c1a', .1), wallAt: P.world(.85, 9) }, { ...framed(glass('front', .669, .95, .85, 1.2, '#241c1a')), frame: '#33231f', wallAt: P.world(2.3, 9.25) }, { ...framed(sash(.242, .8, null, .85, 1.3), '#d9d8d2'), wallAt: P.world(-3.7, 4.6) }, { ...framed(sash(.093, .8, null, .85, 1.3), '#d9d8d2'), wallAt: P.world(-5.8, 4.6) }, stoop(.52, .619, 1, { concreteColour: '#a39c90' })],
  }],
]);

// Buildings the map calls houses that are pictured from farther off than a house may be: their real kind is put right first.
const realKind = new Map([[651394826, 'industrial']]);
const pass = photoPass({ name: 'Route 11 homes (round five)', homes, light, gone });
export const dec21cRoute11Pass = { ...pass, fit: b => pass.fit(b?.kind === 'house' && realKind.has(b.id) ? { ...b, kind: realKind.get(b.id) } : b),
  finish(course) {
    pass.finish?.(course);
    if (!course?.buildings?.some?.(b => b?.id === 651394826 && b.fit?.streetReference)) return;
    const have = course.photoTreeExclusions ?? [], seen = new Set(have.map(String)), add = plantCrowns.filter(row => !seen.has(String(row)));
    if (add.length) course.photoTreeExclusions = [...have, ...add];
  } };
