// Round five: buildings along capture route 5, matched to the 2026 street pictures, one by one.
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

// ================================================= Miller Street at Springhill, by the school field

P = lot(-525.7, 1200.25, 6.261, 235.635, 235.74, 15.25);
picture(5121, 'Miller Street', [-505.34, 1193.56], [], [
  // White storey-and-a-half: tan hip roof with hipped dormers, a full porch on tapered white posts over dark stone piers.
  [918, { wall: 'siding', wallColour: '#e9e6dd', roofColour: '#b09c86', trim, form: 'bungalow', roof: 'hip', porch: 'full', porchPosts: trim, storeys: 1.5, dormers: { count: 1, style: 'hip' } }, { roofType: 'hip' }, 5247],
]);
// The mapped classroom on the school's east lawn: mown grass inside the chain-link fence in both pictures.
empty(955, 5122, 'open mown lawn inside the school fence, June 2026', [-493.1, 1213.6]);
picture(5123, 'Miller Street', [-505.34, 1193.56], [
  // Long low taupe vinyl house seen from its blank east end: white rake boards, a pale concrete footing and a
  // railed grey deck on the north side.
  [942, {
    parts: [P(-11.2, 11.2, -2.5, 4.1, 2.95, 3.9, 'gable', 'u')], style: siding('#a19c97', '#8b8782', trim), fit: { ...inside(P.raise(.3, '#c6c9cb', 'concrete')), blankFaces: ['left'] },
    add: [sash(.075, .9, null, .9, 1.25), sash(.17, .9, null, .9, 1.25), door(.3, white, .3), pair(.45, 1.6, .85, 1.3), sash(.68, .9, null, .9, 1.25), sash(.88, .9, null, .9, 1.25), porch(.24, .37, 2.4, 'none', 0, { railing: [0, 1], stepSide: 'right', colour: '#8f8a83', deckColour: '#9b958c' }), { ...drain(.99, 'left') }],
  }],
]);

// ================================================= Wilson Street

// Open white timbers across a porch gable: rakes, tie beam, two posts and crossed braces.
function truss(L, u0, u1, v, y, rise, colour = trim) {
  const f = wall(L.world(u0, v), L.world(u1, v)), g = group({ near: true }), w = f.L, m = w / 2;
  const bar = (a, b, c, d, t = .07) => { const l = Math.hypot(c - a, d - b), x = -(d - b) * t / l, z = (c - a) * t / l; g.face([f.p(a - x, b - z), f.p(c - x, d - z), f.p(c + x, d + z), f.p(a + x, b + z)], colour, 'PLAIN', f.n); };
  bar(0, y, w, y, .1); bar(0, y, m, y + rise); bar(m, y + rise, w, y);
  const at = u => y + rise * (1 - Math.abs(u - m) / m), s = w * .16;
  for (const k of [-1, 1]) { bar(m + k * s, y, m + k * s, at(m + k * s)); bar(m - k * s, y, m + k * s, at(m + s)); bar(m + k * s, at(m + s), m + k * s * 2, y); }
  return [g.data()];
}

// A low two-rail fence along v, one post about every two metres.
function rails(L, u0, u1, v, colour = trim) {
  const f = wall(L.world(u0, v), L.world(u1, v)), g = group({ near: true, at: L.world((u0 + u1) / 2, v) }), n = Math.max(1, Math.round(f.L / 2.1));
  for (let i = 0; i <= n; i++) g.box(f, i * (f.L - .12) / n, -.1, .12, .95, .05, .12, colour, 'PLAIN', { back: true });
  for (const y of [.3, .62]) g.box(f, 0, y, f.L, .13, 0, .04, colour, 'PLAIN', { back: true, sides: false });
  return g.data();
}
P = lot(-304.05, 1940.86, 1.491, 236.59, 236.59, 29.25);
Q = lot(-298.52, 1919.64, 1.4211, 236.2, 236.2, 23);
picture(5124, 'Wilson Street', [-274.44, 1907.19], [
  // Greige ranch under a brown hip roof: dark brown shutters, a brown railed deck to the white door, garage at the right.
  [25279512, {
    parts: [P(-9.1, 9.1, -2.9, 4.2, 2.85, 4.8, 'hip', 'u'), P(-9.1, -3.1, -5.3, -1.2, 2.8, 3.9, 'gable', 'v')],
    style: siding('#b9b1a4', '#66504d', '#e9e6de'), fit: inside(P.raise(.3, '#a39c91', 'block')), driveway: P.drive(6.1, 4.2, 5),
    add: [shut(sash(.11, .85, null, .85, 1.3), '#43322f'), shut(sash(.3, .85, null, .85, 1.3), '#43322f'), door(.455, white, .4), shut(three(.6, 1.9, .8, 1.35), '#43322f'), overhead(.835, 2.6, 2.1), porch(.23, .52, 2, 'none', 0, { railing: true, stepAt: .84, colour: '#6d4f3e', deckColour: '#77594a' })],
    planting: [bush(.06, 1.3, 1.6, '#3e4b30', 1), bush(.2, 1.8, .9, '#66793f', 2.6)],
  }],
  // White painted cottage: a steep front gable beside a lower porch gable, brown posts on a red brick base, black iron
  // rails, stone steps, charcoal pyramid roof with a side gable.
  [263478062, {
    extra: { front: 1.4211 }, parts: [Q(-2.4, 7, -2.6, 9, 3.1, 5.9, 'gable', 'u'), Q(-2.5, 1.7, 3, 9.05, 3.1, 5.3, 'gable', 'v'), Q(-6.7, 6.6, -11, -2.6, 2.8, 5, 'gable', 'u')],
    style: siding('#ecece8', '#5b5a60', trim), fit: inside(Q.raise(.55, '#93493b', 'brick')), entryWalk: Q.walk(2.2, 12.6),
    add: [sash(.455, 1, null, .55, 1.75), porch(.6, .985, 2.7, 'gable', 3, { roofRise: 1, gableSiding: true, colour: '#33302f', postColour: '#6b4a3c', postWidth: .16, postTrim: false, railing: true, railPattern: 'open', stepAt: .17, stepMaterial: 'stone', skirtColour: '#93493b', deckColour: '#a09a90' }),
      door(.78, '#7a6a5c', .3), sash(.9, .9, null, .7, 1.4), sash(.24, .85, null, .8, 1.3, 'right'), sash(.62, .85, null, .8, 1.3, 'right'), sash(.75, .85, null, .8, 1.3, 'right')],
    planting: [bush(.93, 2.8, 2.1, '#5f7f38', 3.7), bush(.5, 2.2, .7, '#7a4a42', 1)],
  }],
]);

P = lot(-294.98, 1898.9, 1.6048, 235.26, 235.2, 18.75);
Q = lot(-294.36, 1864.6, 1.54, 233.771, 233.66, 17);
picture(5125, 'Wilson Street', [-274.44, 1907.19], [
  // Blue-grey cottage with teal rake trim: an open white timber truss over the porch, tapered white posts, a white
  // two-rail fence along the walk and a big shade tree at the south end.
  [81890410, {
    extra: { front: 1.6048 }, parts: [P(-4.5, 4.5, -7.7, 5.6, 3.45, 6.1, 'gable', 'v')], style: siding('#8d949e', '#aba49b', '#e9ebe8'), fit: { ...inside(P.raise(.6, '#5f6266', 'block')), streetDetails: [...truss(P, -.55, 4.5, 7.95, 2.38, 1.3), rails(P, -6.5, -.6, 9.4), rails(P, 2.7, 6, 9.4)] }, entryWalk: P.walk(.2, 8.6),
    add: [porch(.42, .99, 2.1, 'gable', 2, { roofRise: 1.35, eave: 3.2, datum: 235.26, colour: trim, postWidth: .24, postBase: { colour: '#3c8f92', material: 'wood', width: .4, height: .75 }, gableFill: true, gableColour: '#8b8f96', gableMaterial: 'siding', railing: [.55, 1], railPattern: 'horizontal', stepAt: .2, skirt: 'lattice', deckColour: '#a8a59e' }), pair(.62, 1.4, .8, 1.5), door(.86, '#e4e2da', .3)],
    planting: [bush(.93, 2, 1.7, '#4b6b32', 2.7), bush(.72, 2.4, .8, '#55703a', 2.7), bush(.12, 2.4, 1, '#57723a', 1.4)],
  }],
  // White cottage under a tall grey hip roof with a big brick chimney on the street side; a white metal carport on
  // timber posts runs off the south end.
  [76270700, {
    parts: [Q(-4, 11.2, -4.9, 3.6, 3, 6, 'hip', 'u'), Q(-11.2, -4, -4.9, 4.8, 2.55, 2.75, 'flat', 'u', open('#d8d3c7', 1, .16))], style: siding('#eceae4', '#a3a69d', trim), fit: inside(Q.raise(.4, '#9a958a', 'block')), driveway: Q.gravel(-7.6, 4.8, 5),
    add: [sash(.38, .6, null, 1.4, .8), sash(.5, .6, null, 1.4, .8), { kind: 'chimney', at: 'front', u: .6, datum: 233.771, height: 6, w: 1.4, d: .7, material: 'brick', colour: '#7a4a3d', capColour: '#8f8b84' }, door(.72, white, .3), sash(.88, .9, null, .8, 1.3)],
    planting: [bush(.52, 2.2, .7, '#4c5a34', 1)],
  }, 4701],
]);

// ================================================= Morningside Drive and Central Street

P = lot(876.35, 722.02, 4.6836, 244.3, 244.29, 19);
picture(5126, 'Morningside Drive', [852.24, 719.1], [
  // Two-storey pale yellow clapboard house, grey hip roof, tall white-cased sashes, brown rubbed footing.
  [133843248, {
    extra: { front: 4.6836 }, storeys: 2, parts: [P(-5.8, 5.8, -5, 5, 6, 8.5, 'hip', 'u')], style: siding('#e6dcae', '#9d9b9c', trim), fit: inside(P.raise(.5, '#8f7c69', 'concrete')),
    add: [sash(.85, .75, null, .75, 1.6), sash(.85, .75, null, 3.75, 1.5), pair(.42, 1.5, .85, 1.5), sash(.42, .75, null, 3.75, 1.5), sash(.12, .75, null, .75, 1.6), sash(.12, .75, null, 3.75, 1.5), drain(.66), drain(.3), ...[.25, .75].flatMap(u => [sash(u, .75, null, .75, 1.6, 'right'), sash(u, .75, null, 3.75, 1.5, 'right')])],
  }],
], [
  // Long pale cream outbuilding behind the maples, light grey shingles.
  [726280510, { wall: 'siding', wallColour: '#e8e5c6', roofColour: '#a3a2a7', trim, frontWindows: 0, shrubs: 'none' }],
]);
P = lot(828.07, 755.23, 3.1323, 246.281, 246.3, 29);
picture(5127, 'Morningside Drive', [852.24, 719.1], [
  // White two-storey house, grey hip roof and a brown timber deck on the north side; a long low white garage with a
  // shingled gable stands forward at the east.
  [618172682, {
    extra: { front: 3.1323 }, storeys: 2, parts: [P(-10.2, -.1, -5.1, 5.2, 6.5, 9, 'hip', 'u'), P(-.1, 10.2, -5.2, 2.4, 2.45, 3.45, 'gable', 'u')], style: siding('#e8e8e4', '#a3a09d', trim), fit: inside(P.raise(.35, '#8b8a86', 'block')),
    add: [...[.56, .72, .9].flatMap(u => [sash(u, .75, null, .8, 1.5, 'back'), sash(u, .75, null, 3.8, 1.5, 'back')]), glass('back', .36, .8, 1.5, .5, '#e4e2dc'), porch(.52, .84, 2.4, 'none', 0, { face: 'back', railing: true, colour: '#6b4a3a', deckColour: '#7a5746', skirtColour: '#5d4437', stepAt: .17 }), { ...door(.64, white, .3), face: 'back' }, door(.4, '#6a4a3a', .3)],
  }],
]);
P = lot(822.45, 714.25, 1.4265, 246.37, 246.37, 23.75);
picture(5128, 'Morningside Drive', [852.24, 719.1], [
  // Mottled brown brick ranch: a broad gable over two cream garage doors, an arched entry in shade, a five-light
  // window in the lower wing.
  [790877466, {
    extra: { front: 1.4265 }, parts: [P(-7.7, -1.8, -5, 4.6, 2.75, 4.5, 'gable', 'u'), P(-1.9, 7.2, -7.6, 8.4, 2.95, 4.8, 'gable', 'v')], style: brick('#87614f', '#b08b7c', '#d9cfc0'), fit: { ...inside(base(.25)), brickVariation: true }, driveway: P.drive(3.4, 8.4, 6.4),
    add: [framed(three(.2, 2.3, 1.15, 1.15), '#e5dfd2'), door(.355, '#4b3a33', .3), boards('front', .405, .47, 0, 2.15, '#3a2f2b', 'stucco'), overhead(.6, 2.7, 2.1, 'front', '#dcd2c3'), overhead(.82, 3, 2.1, 'front', '#dcd2c3'), stoop(.31, .4, 2.6, { concreteColour: '#b8b2a6' })],
    planting: [bush(.02, .9, 1.4, '#4c6a34', 1), bush(.13, .7, .5, '#7d9a4a', 1), bush(.24, .8, .5, '#c98a45', 1)],
  }],
]);

// ================================================= Maple Street

P = lot(684.16, 673.56, 1.537, 244.4, 244.42, 20);
Q = lot(684.42, 648.88, 1.575, 243.44, 243.44, 19.75);
picture(5129, 'Maple Street', [703.97, 639.85], [
  // Cream-sided hip-roofed ranch: a bank of windows over a railed white deck and ramp, garage at the north end.
  [73419125, {
    style: siding('#e4dcc8', '#a08c7f', trim), fit: base(.35, '#b5ad9e', 'block'), driveway: P.drive(6.2, 7, 5),
    add: [three(.17, 2.6, .75, 1.45), pair(.31, 1.5, .85, 1.35), door(.42, white, .3), shut(pair(.665, 1.4, .95, 1.15), '#6a6a68'), overhead(.86, 4.6, 2.15, 'front', '#e4dac6'), porch(.03, .45, 1.9, 'none', 0, { railing: true, railPattern: 'horizontal', stepAt: .84, ramp: { side: 'left', length: 5, width: 1.2 }, colour: trim, deckColour: '#d9d4c8' })],
  }, 4831, 4790],
  // White lap-sided house under a low grey hip roof: a hipped porch on black iron posts, red door, dark shutters, a
  // boxed picture window and two white garage doors set down at the drive.
  [716099023, {
    parts: [Q(-10.2, 6.3, -2.5, 7, 3.15, 4.95, 'hip', 'u'), Q(-5.2, 6, -8, -2.4, 2.8, 4, 'gable', 'v'), Q(6.3, 10.4, -.7, 6.8, 2.3, 2.75, 'flat', 'u'), Q(-10, -4.4, 6.9, 9.1, 3.1, 3.75, 'hip', 'u', open('#29292c', 1, .1))], style: siding('#ecebe4', '#99928b', trim), fit: inside(Q.raise(.85, '#dedcd4', 'block')), driveway: Q.drive(5.2, 7, 7.4),
    add: [shut(sash(.13, 1.2, null, 1.05, 1.1), '#2d2d30'), door(.262, '#a5333a', .3), shut(triple(.42, 1.9, 1.15, 1.15), '#2d2d30'), boards('front', .37, .47, 1, 1.1, trim, 'wood', { projection: .16 }), overhead(.7, 2.6, 2.1), overhead(.9, 2.8, 2.1), stoop(.02, .32, 2.1, { ...iron('#29292c'), railing: [0, .62], concreteColour: '#b3afa6' })],
    planting: [bush(.03, 2.4, 2, '#5f8039', 3.2), bush(.37, 1.4, .7, '#7d9a4a', 1), bush(.5, 1.6, .8, '#7d9a4a', 1), bush(.59, 1.4, 1.5, '#4d6b36', 1.6)],
  }, 4720],
]);
P = lot(685.35, 623.79, 1.575, 242.551, 242.56, 18.75);
picture(5130, 'Maple Street', [703.97, 639.85], [
  // Red-brown brick ranch, charcoal roof: garage in a forward bay at the left with a row of lights, white posts at a
  // shaded entry with floor-length windows, white shutters, plumes of tall grass and a broad brick chimney.
  [188705016, {
    parts: [P(-11.1, -5.2, -5.7, 4.4, 2.7, 4.4, 'gable', 'u'), P(-5.3, 11.1, -5.8, 5.4, 2.8, 4.7, 'gable', 'u')], style: mainPorch(brick('#8f4c3b', '#53555c', trim)), fit: inside(base(.2)), driveway: { ...P.drive(-7.9, 4.4, 5.6), material: 'asphalt' },
    add: [overhead(.145, 4.5, 2.1, 'front', trim, { windows: 8 }), boards('left', 0, 1, -.05, 2.8, '#e3e0d6'), under(.27, .56, 1.6, 2, { postWidth: .2 }), three(.355, 2.3, .15, 2.05), door(.49, '#3f5a45', .4), shut(pair(.64, 1.2, 1, 1.1), white), shut(pair(.8, 1.6, 1, 1.1), white), { ...pair(.45, 1.1, 1.1, 1, 'left') }, P.chimney(6.6, -.6, 5.5, '#9a4e3b', 2, .8)],
    planting: [bush(.33, 3.2, 1.3, '#8fae6a', 2.4), bush(.45, 2.4, 1.2, '#a9c07c', 2.6), bush(.62, 2.2, .9, '#6a3b40', 1.6), bush(.72, 2.4, 1.1, '#7fa056', 1.4), bush(.95, 2, 1.5, '#3f6a30', 1.4)],
  }],
], [
  // Brown-red brick ranch, tan roof, white knee-braced posts at the shaded entry.
  [232914670, { wall: 'brick', wallColour: '#8f5142', roofColour: '#b39e8b', trim, porch: 'recessed', porchPosts: trim, shrubs: 'row' }, null, 4719],
]);

// ================================================= Springhill Road, by the Central bus barns

P = lot(-357.95, 970.2, 3.722, 232.054, 232.55, 20);
Q = lot(-381.45, 954.2, 3.732, 231.769, 232.27, 20);
picture(5131, 'Springhill Road', [-363.38, 997.16], [
  // Long cream vinyl ranch under a dark roof: a full-length timber porch on slim brown posts, white-cased sashes, a
  // white metal flue on the ridge and the garage door at the left end.
  [797, {
    parts: [P(-6.4, 9.4, -4.7, 4.9, 3.6, 5.15, 'gable', 'u'), P(-9.7, -6.3, -4.6, 4.3, 3.35, 4.7, 'gable', 'u')], style: mainPorch(siding('#ddd5c4', '#4a4544', '#e9e6dd')), fit: inside(P.raise(.5, '#6b4a38', 'wood')), driveway: P.drive(-8, 4.3, 3.6),
    add: [under(.175, 1, 1.7, 8, { postWidth: .11, postTrim: false, colour: '#6d4b3a', deckColour: '#8a5a40', skirtColour: '#7a4a33', stepAt: .3 }), overhead(.085, 2.5, 2.1), sash(.405, .65, null, 1.45, .85), pair(.585, 1.4, .9, 1.35), door(.735, white, .3), three(.87, 2.7, .9, 1.35), P.chimney(1.3, 0, 5.8, '#e4e2dc', .55, .55, 'block')],
    planting: [bush(.65, 1.6, .6, '#5d7a3a', 2.4), bush(.93, 1.8, .7, '#8aa04a', 2.4)],
  }],
  // Low white house, faded red shingles: narrow paired sashes along the front and a white-roofed carport with a
  // screened side at the right end.
  [785, {
    parts: [Q(-10.6, 10.6, -4.4, 4.4, 3.45, 4.85, 'gable', 'u')], style: siding('#ecebe6', '#b5765f', trim), fit: base(.25, '#cfcbc1', 'block'), driveway: Q.gravel(8, 8, 3.4),
    add: [sash(.035, .7, null, .85, 1.3), sash(.215, .7, null, .85, 1.3), sash(.265, .7, null, .85, 1.3), door(.375, '#d9d6cd', .4), sash(.47, .75, null, .85, 1.3), sash(.565, .8, null, .85, 1.3), sash(.61, .8, null, .85, 1.3), porch(.76, .995, 3.6, 'shed', 3, { roofRise: .35, roofColour: '#eceeee', railing: [0, .55], solidRail: true, colour: trim, postWidth: .2 }), Q.chimney(4.2, 0, 5.5, '#b7ada0', .7, .6)],
  }],
]);
P = lot(-366.75, 1031.05, .037, 236.54, 236.54, 33);
Q = lot(-388.5, 1012.45, .183, 236.08, 236.08, 27.25);
picture(5132, 'Springhill Road', [-363.38, 997.16], [
  // The school's two barn-red steel sheds with white roofs: a small blank one, and a wide gabled one with a white
  // roll-up door on its east side.
  [832, { parts: [P(-3.4, 4.2, -4.1, 4.1, 3.75, 4.9, 'gable', 'u')], style: steel('#8e3034', '#efeeea', trim), fit: { ...inside(base(.12)), ...shop }, add: [drain(.02)] }],
  [821, { parts: [Q(-6.2, 6.3, -6.2, 6.2, 4.3, 6.4, 'gable', 'v')], style: steel('#a5404a', '#f0f0ee', trim), fit: { ...inside(base(.12)), ...shop }, add: [overhead(.77, 3.8, 3.2, 'left', '#f1f1ee')] }],
]);

// ================================================= Trenton Road: Chillicothe Plaza Apartments

// Four red brick buildings with white siding between the windows, black shutters and long grey-brown gable roofs; the
// lettered board stands between two brick piers with stone balls.
const plaza = { ...brick('#96503f', '#938a85', trim), form: 'ranch' }, black = '#2b2b2f';
function plazaSign() {
  const a = [1180.42, 738.31], b = [1176.41, 738.62], f = wall(a, b), g = group({ near: true, at: [1178.4, 738.5] });
  for (const u of [0, f.L - .62]) { g.box(f, u, -.4, .62, 2.35, 0, .62, '#96503f', 'BRICK').box(f, u - .06, 1.95, .74, .12, .06, .74, '#c9c1b2', 'CONCRETE', { bottom: true }); for (const [r, y] of [[.13, 2.07], [.22, 2.17], [.13, 2.4]]) g.box(f, u + .31 - r, y, 2 * r, y > 2.3 ? .1 : y > 2.1 ? .23 : .1, r - .31, 2 * r, '#cbc3b4', 'CONCRETE', { back: true }); }
  g.box(f, .62, -.4, f.L - 1.24, .95, -.12, .4, '#96503f', 'BRICK').box(f, .62, .62, f.L - 1.24, 1.32, -.2, .16, '#23252b', 'PLAIN', { back: true }).quad(f, .7, .69, f.L - 1.4, 1.18, -.19, '#f1f0ec');
  g.label(f, .78, 1.42, f.L - 1.56, .38, -.17, 'CHILLICOTHE PLAZA', '#4a4c55').label(f, .82, 1.03, f.L - 1.64, .36, -.17, 'APARTMENTS', '#23252b');
  const ac = group({ near: true, at: [1180, 741.9] }), w = wall([1181.2, 742.4], [1178.9, 742.3]);
  ac.box(w, 0, 0, .85, .75, .75, .75, '#6c7074', 'LOUVER').box(w, 1.2, 0, .85, .75, .75, .75, '#6c7074', 'LOUVER');
  return [g.data(), ac.data()];
}
P = lot(1207.9, 755.92, 6.275, 235.769, 235.71, 26.5);
picture(5133, 'Trenton Road', [1190.76, 726.22], [
  // End building: brick wings either side of a deep shaded entry with potted plants.
  [633038724, {
    kind: 'apartments', from: 'house', style: plaza, fit: base(.12), entryWalk: P.walk(1.5, 12),
    add: [boards('front', .42, .72, 0, 2.2, '#3b3431', 'stucco'), { ...door(.52, white, .4) }, glass('front', .66, 1.3, .8, 1.2, trim), boards('right', .1, .9, .8, 2.1, white), boards('left', .1, .9, .8, 2.1, white),
      ...['left', 'right'].flatMap(f => [pair(.18, 1.7, .85, 1.2, f), sash(.38, .85, null, .85, 1.2, f), sash(.62, .85, null, .85, 1.2, f), pair(.82, 1.7, .85, 1.2, f)])],
    planting: [bush(.33, 1, .6, '#c0607a', 1.4), bush(.4, .8, .6, '#6d8a45', 1.6), bush(.75, .8, .6, '#6d8a45', 1.2)],
  }],
], [
  [453649145, { wall: 'brick', wallColour: '#96503f', roofColour: '#938a85', trim, form: 'ranch', shutters: black }, { kind: 'apartments', from: 'house' }],
]);
picture(5134, 'Trenton Road', [1190.76, 726.22], [
  [307007300, {
    kind: 'apartments', from: 'house', style: plaza, fit: { ...base(.12), streetDetails: plazaSign() },
    add: [boards('front', .115, .5, .78, 2.1, white), boards('front', .625, .975, .78, 2.1, white), boards('front', .083, .115, .78, 2.1, black, 'wood'), boards('front', .5, .518, .78, 2.1, black, 'wood'), boards('front', .605, .625, .78, 2.1, black, 'wood'), boards('front', .975, .99, .78, 2.1, black, 'wood'),
      pair(.158, 1.75, .85, 1.18), sash(.305, .85, null, .85, 1.18), sash(.478, .85, null, .85, 1.18), sash(.647, .85, null, .85, 1.18), sash(.8, .85, null, .85, 1.18), pair(.935, 1.75, .85, 1.18), drain(.005), drain(.995)],
  }, 5133],
], [
  [314595090, { wall: 'brick', wallColour: '#96503f', roofColour: '#938a85', trim, form: 'ranch', shutters: black, porch: 'recessed' }, { kind: 'apartments', from: 'house' }],
]);

// ================================================= Clay Street, west end

P = lot(-593.7, 1822.33, 3.1718, 231.041, 231.39, 19);
Q = lot(-619, 1823.39, 3.2351, 230.61, 230.61, 18.5);
picture(5135, 'Clay Street', [-607.08, 1846.28], [
  // White clapboard bungalow: a low gable over brick steps, porch roof running on past the right corner to a brick pier,
  // a pair of attic lights, a clipped cone yew and box hedges, a black lamp post by the walk.
  [711240949, {
    extra: { front: 3.1718 }, parts: [P(-5.4, 3.7, -8.3, 6.1, 3.35, 6.7, 'gable', 'v'), P(3.6, 5.4, -5, 1.6, 3.2, 3.9, 'gable', 'v')], style: siding('#eeeeea', '#b3b2af', trim), fit: { ...inside(P.raise(.75, '#8c4a3a', 'brick')), streetDetails: [pediment(P, -3.3, 1.5, 8.62, 2.95, 4.05, '#eeeeea', 'SIDING')] }, entryWalk: P.walk(.5, 10), driveway: P.drive(-7.8, -4, 3),
    add: [porch(.02, .83, 2.2, 'shed', 3, { roofRise: .95, colour: trim, postColour: trim, postWidth: .24, postBase: { colour: '#8c4a3a', material: 'brick', width: .6, height: .9, toGrade: true }, stepAt: .56, treadWidth: 1.5, stepMaterial: 'brick', stepRails: true, skirtColour: '#8c4a3a', deckColour: '#a8a39a' }), peak(.2, .68, 1.15, 2.4, { roofTieIn: 1 }),
      door(.33, '#5f4a3f', .3), pair(.7, 1.6, .8, 1.35), gableLight(.41, .9, 3.95, .55), gableLight(.41, .8, 4.6, .4), sash(.14, .8, null, .85, 1.3, 'left'), triple(.36, 1.7, .8, 1.4, 'left'), sash(.6, .8, null, .85, 1.3, 'left'), sash(.84, .8, null, .85, 1.3, 'left')],
    planting: [bush(.22, 2.6, 2.2, '#39512a', 4), bush(.8, 2.6, 1.3, '#5b7d35', 4), bush(.97, 1.4, 1.7, '#39512a', 4.4), shrub(.8, 3.4, 1.5, 'left', '#4f7032'), shrub(.4, 3.4, 1.4, 'left', '#4f7032')],
  }],
], [
  [1019653793, { wall: 'siding', wallColour: '#ecebe4', roofColour: '#a09a8d', trim, shrubs: 'row', chimney: 'brick' }],
]);
picture(5136, 'Clay Street', [-607.08, 1846.28], [
  // Broad hip-roofed bungalow: a deep porch under the main roof on battered white posts and tan stone piers, orange brick
  // planter, a long timber ramp to the door and a chain-link fence.
  [660594382, {
    extra: { front: 3.2351 }, parts: [Q(-1.6, 9.3, -8, 4.6, 3.3, 6.3, 'hip', 'u'), Q(-9.4, -1.5, .2, 6.9, 2.9, 4.6, 'hip', 'u')], style: mainPorch(siding('#e6e2d8', '#8d8a8c', trim)), fit: inside(Q.raise(.6, '#b8704f', 'brick')),
    add: [under(.42, .995, 2.4, 4, { postWidth: .34, postShape: 'tapered', postTrim: false, postBase: { colour: '#b9a98c', material: 'stone', width: .62, height: .9, toGrade: true }, railing: [0, .4], railColour: '#9a6b48', stepAt: .25, deckColour: '#a09a90', skirtColour: '#b8704f', ramp: { side: 'left', length: 5.5, width: 1.2 } }), door(.6, '#7a5a48', .4), triple(.8, 2.6, .8, 1.35), sash(.5, .8, null, .8, 1.3), pair(.15, 1.5, .85, 1.3), sash(.72, .8, null, .85, 1.3, 'right')],
    planting: [bush(.74, 1.8, 1.4, '#3f5a30', 3), bush(.985, 1.3, 2.2, '#4f6b34', 2.6)],
  }],
], [
  // Taupe roof with a white front dormer over the parked trailer; the walls are hidden.
  [425441557, { roofColour: '#857b73', trim, dormers: { count: 1, style: 'gable' } }],
]);

// ================================================= Lakeview Drive

P = lot(1180.93, -55.05, 5.0061, 241.977, 241.85, 16.5);
Q = lot(1155.43, -114.12, 3.5755, 237.502, 239.1, 21);
picture(5137, 'Lakeview Drive', [1165.4, -84.9], [], [[425654313, { wall: 'brick', wallColour: '#786c62', roofColour: '#94816f', trim: '#e2dccf', garage: doors(2, 'left', '#d8cfc0'), form: 'ranch' }]]);
picture(5138, 'Lakeview Drive', [1165.4, -84.9], [
  // New taupe house: a stone gable with an arched window, a small entry gable on white columns, a white glazed garage
  // door between stone corners, low block planter with daylilies.
  [452563156, {
    extra: { front: 5.0061 }, parts: [P(-11, 10.3, -8.7, 6.4, 3.35, 7.6, 'hip', 'u'), P(1.1, 8.6, 4, 8.9, 3.35, 5.9, 'gable', 'v'), P(-7.7, -2.4, 4, 6.9, 3.35, 5.5, 'gable', 'v')], style: siding('#a79c8b', '#a88f7c', trim),
    fit: { ...inside(P.raise(.35, '#d6d1c6', 'concrete')), streetDetails: [pediment(P, -7.7, -2.4, 6.92, 3.45, 5.5, '#b7a785')] }, driveway: P.drive(4, 8.9, 6),
    add: [boards('front', .155, .405, 0, 3.05, '#b7a785', 'stone'), boards('front', .57, .6, 0, 3.05, '#b7a785', 'stone'), boards('front', .84, .92, 0, 3.05, '#b7a785', 'stone'), { ...sash(.235, 1.5, null, .55, 1.9), style: 'arched' }, porch(.41, .52, 1.5, 'gable', 3, { roofRise: .85, gableSiding: false, gableFill: true, gableColour: '#b7a785', gableMaterial: 'stone', colour: trim, postWidth: .22 }), door(.445, '#5a4d45', .4),
      overhead(.7, 4.6, 2.25, 'front', trim, { windows: 8 }), { kind: 'gable-vent', face: 'front', u: .715, y: 4.4, w: .5, h: .5, colour: trim, gable: true }, sash(.06, .9, null, .95, 1.2), ...[[.14, .7, .7], [.4, .85, 1.6], [.72, .75, 1], [.92, 1.1, 1]].map(([u, w, h]) => sash(u, w, null, 2.35 - h, h, 'left')), boards('front', .1, .3, -.1, .3, '#8f7d6b', 'block', { projection: 1.2 })],
    planting: [bush(.47, 1.4, .8, '#7f9a45', 1), bush(.53, 1.6, .7, '#d6a23e', 1.2), bush(.42, .9, .5, '#b9a35a', 1.6)],
  }],
]);
S = lot(1116.35, -66.5, 1.7621, 240.08, 240.08, 20);
picture(5139, 'Lakeview Drive', [1165.4, -84.9], [], [
  // Grey-taupe house with a pale stone front gable, column porch at the left and a white two-car door.
  [418372174, { wall: 'siding', wallColour: '#b3aaa6', wall2: { material: 'stone', colour: '#b9b6b0', where: 'lower' }, roofColour: '#8b8c91', trim, garage: doors(2, 'right', trim), porch: 'portico', porchPosts: trim }, { parts: [S(-10.4, 11, -8.6, 9, 3.7, 7.4, 'hip', 'u'), S(-5, 2.4, 6, 14, 3.7, 6.4, 'gable', 'v'), S(-7.8, 2.2, -14, -8.4, 3.6, 5.6, 'gable', 'v')] }],
]);
picture(5140, 'Lakeview Drive', [1165.4, -84.9], [
  // Taupe stucco house on the slope: a mottled brown hip roof, a front gable over the bronze garage door, small gables
  // and slim columns at the entry, pilasters between the side windows, a covered deck at the back corner.
  [47195146, {
    extra: { front: 3.5755 }, parts: [Q(-11.4, 10.1, -8.6, 5.9, 4.5, 9.3, 'hip', 'u'), Q(3.4, 10.1, 3, 9.3, 4.5, 7.6, 'gable', 'v'), Q(-8.4, -4.4, 3, 6.9, 4.4, 6.3, 'gable', 'v')], style: { wall: 'stucco', wallColour: '#ab9a89', roofColour: '#a88a78', trim: '#c3b39f' }, fit: { foundation: { height: 1.5, material: 'stucco', colour: '#a5937f' }, floor: 238.95, outlineWalls: false }, driveway: Q.drive(6.8, 9.3, 6.2),
    add: [overhead(.845, 4.7, 2.3, 'front', '#7f6a58', { windows: 8 }), vent(.845, 4.6, 'front', .5, .7, '#d9cbb8'), pair(.235, 1.4, .7, 1.7), porch(.34, .66, 1.6, 'shed', 4, { roofRise: .4, colour: '#c3b39f', postWidth: .24, deckColour: '#c9c2b4' }), door(.6, '#5b463a', .3), sash(.08, .8, null, 1.6, .8),
      { ...door(.12, '#efeeea', .5), face: 'right' }, ...[.3, .47, .72].map(u => sash(u, .8, null, .8, 1.6, 'right')), ...[.02, .22, .38, .6, .84].map(u => boards('right', u - .008, u + .008, 0, 2.7, '#cdbeaa', 'stucco', { projection: .07 }))],
    planting: [bush(.42, 1.6, .8, '#d6a23e', 2.4), bush(.53, 1.4, .8, '#9a8a45', 2.4), shrub(.42, 3, 1.5, 'right', '#6a4f3c'), shrub(.62, 3, 1.5, 'right', '#6a4f3c'), bush(.02, 3, 2.4, '#5f8a35', 1.6)],
  }],
]);

// ================================================= Missouri Avenue at Polk Street

P = lot(1339.07, 1357.39, 4.698, 236.699, 236.9, 22.75);
picture(5141, 'Missouri Avenue', [1314.71, 1373.55], [
  // Low brown vinyl house: a deep full-length porch under the brown roof on timber posts, white sashes, a dark door, and a
  // lower wing at the south end.
  [257997519, {
    parts: [P(-8, 8, -4, 5.6, 3.15, 5.9, 'gable', 'u'), P(1.7, 8, -8, -3.9, 2.9, 4.2, 'gable', 'v'), P(7.95, 16.6, -3, 5.1, 2.9, 4.6, 'gable', 'u', { annex: true })], style: mainPorch(siding('#8a7a71', '#7e7270', trim)), fit: inside(P.raise(.2, '#b8b2a6', 'concrete')),
    add: [under(.012, .645, 2.4, 5, { postWidth: .15, postTrim: false, postColour: '#8f7361', colour: '#e6e1d8', deckColour: '#b5afa3' }), sash(.11, .7, null, .7, 1.35), sash(.2, .7, null, .7, 1.35), pair(.367, 1.45, .75, 1.35), door(.442, '#33353a', .8), sash(.507, 1, null, 1.65, .45), sash(.604, .95, null, .75, 1.35), sash(.763, .9, null, .95, 1.2), sash(.921, .9, null, .95, 1.2)],
    planting: [bush(.15, 3.6, 2.2, '#5a6b3a', 5), ...[[.7, 1.2], [.82, 1.4], [.97, 1.6]].map(([u, w]) => bush(u, w, w * .75, '#3f5a30', 1))],
  }, 4977],
]);
P = lot(1293.13, 1397.18, 1.555, 237.267, 237.45, 17);
picture(5142, 'Missouri Avenue', [1314.71, 1373.55], [], [[167300604, { wall: 'siding', wallColour: '#dde0d9', roofColour: '#d2d6d9', roofMaterial: 'metal', trim: '#d5d7d0', condition: 'worn' }]]);
picture(5143, 'Missouri Avenue', [1314.71, 1373.55], [
  // Old white-painted block workshop under a rusty brown gable roof: pale green boards in the gable, two dark sashes, a
  // boarded grey door, and a white garage door at the far end of the drive side.
  [82097019, {
    parts: [P(-4.7, 4.65, -6.6, 6.5, 2.6, 5, 'gable', 'v')], style: { wall: 'block', wallColour: '#dcdcd9', roofColour: '#7d5a52', trim: '#c5c8c0', condition: 'worn' }, fit: { ...inside(base(.12, '#c9c8c4')), streetDetails: [pediment(P, -4.7, 4.65, 6.5, 2.55, 4.95, '#b9c3b4', 'SIDING')] }, driveway: P.gravel(6.6, -4, 3.4),
    add: [framed(sash(.165, .75, null, .55, 1.65), '#5a5552'), framed(sash(.43, .8, null, .55, 1.65), '#5a5552'), man(.7, 'front', '#a8a7ac', .95), framed(sash(.38, .8, null, .8, 1.3, 'right'), '#5a5552'), overhead(.82, 2.6, 2.05, 'right', '#e2e3e2'), boards('right', .15, .3, .1, 2, '#c4c0b4', 'block')],
  }, 4846],
]);
// Mown grass above the ditch at the bend of Polk Street.
empty(149198101, 5144, 'open mown grass above the ditch, May 2026', [1278.6, 1351.9]);

// ================================================= South Wilson Street

P = lot(-242.96, 2100.47, 4.704, 231.61, 231.61, 19);
picture(5145, 'Wilson Street', [-266.72, 2079.57], [], [[986510184, { wall: 'siding', wallColour: '#97a39a', roofColour: '#969aa0', trim, porch: 'full', porchPosts: trim, shrubs: 'row' }]]);
picture(5146, 'Wilson Street', [-266.72, 2079.57], [
  // Long low cream house under a white metal roof: maroon-shuttered windows, a white garage door, board-and-batten on the
  // garage's side and a small glazed porch set back at the left.
  [782970465, {
    parts: [P(-6.3, 9.7, -7, 6.9, 2.8, 3.5, 'gable', 'u'), P(-9.7, -6.2, -6.9, -1.5, 2.6, 2.9, 'gable', 'v')], style: steelRoof(siding('#eae2d5', '#e9eaea', trim)), fit: inside(base(.15, '#c4beb2')), driveway: P.drive(-2.4, 6.9, 3.6),
    add: [overhead(.365, 2.7, 2.05), pair(.58, 1.3, .9, 1.15), shut(sash(.66, 1, null, .95, 1.05), '#8a5558'), shut(sash(.885, 1, null, .95, 1.05), '#8a5558'), boards('left', .05, .95, 0, 2.6, '#c79a75', 'wood'), pair(.09, 1.3, .3, 1.8)],
    planting: [bush(.14, 1.2, .8, '#6d8f3f', 6)],
  }],
]);
P = lot(-295.12, 2073.77, 1.56, 234.138, 234.11, 26.25);
Q = lot(-297.52, 2054.7, 1.56, 234.651, 234.62, 28.5);
picture(5147, 'Wilson Street', [-266.72, 2079.57], [
  // Two-storey tan clapboard foursquare: black shutters, a hipped porch on black block piers, weathered timber rails, a
  // little hipped hood over the double window at the left.
  [86665863, {
    storeys: 2, parts: [P(-6.5, 6.4, -5, 2.4, 5.75, 7.6, 'hip', 'u'), P(.2, 6.4, -4.6, 3.5, 5.75, 8, 'hip', 'v')], style: siding('#b39168', '#5d5d62', '#e6e2d8'), fit: inside(P.raise(.65, '#5b4538', 'wood')),
    add: [porch(.505, 1, 2.2, 'shed', 3, { hipped: true, roofRise: .85, colour: '#e6e2d8', postColour: '#2f3036', postWidth: .5, postTrim: false, railing: true, railColour: '#94775a', stepAt: .2, deckColour: '#8f7359', skirtColour: '#7d644e' }), porch(.02, .42, 2.4, 'none', 0, { railing: true, colour: '#5c3b30', deckColour: '#6b4a3c', stepAt: .84 }), peak(.05, .29, .45, .7, { gableSiding: false }),
      shut(pair(.17, 1.7, .4, 1.75), '#2c2d33'), door(.485, white, .5), shut(sash(.9, .8, null, .45, 1.7), '#2c2d33'), shut(sash(.075, .75, null, 3.45, 1.5), '#2c2d33'), shut(sash(.37, .75, null, 3.45, 1.5), '#2c2d33'), shut(sash(.68, .75, null, 3.45, 1.5), '#2c2d33'), shut(sash(.91, .75, null, 3.45, 1.5), '#2c2d33'), sash(.4, .75, null, .7, 1.4, 'right'), sash(.4, .75, null, 3.45, 1.4, 'right'), sash(.75, .75, null, 3.45, 1.4, 'right')],
    planting: [bush(.84, 1.8, 1.7, '#46602f', 1)],
  }],
  // Long white farmhouse end-on to the street: wide boards, grey shingles, a door and two sashes on the drive side.
  [426801743, {
    parts: [Q(-3.2, 1.5, -10.2, 10.2, 3.3, 5.6, 'gable', 'v'), Q(1.4, 3.1, -10.2, 5.3, 2.8, 3.4, 'gable', 'v')], style: siding('#e8eaeb', '#999ba0', trim), fit: inside(Q.raise(.55, '#a59d90', 'block')), driveway: Q.gravel(-6.4, -4, 3.4),
    add: [sash(.905, .85, null, .85, 1.35, 'left'), sash(.785, .85, null, .85, 1.35, 'left'), { ...door(.62, white, .3), face: 'left' }, sash(.36, .85, null, .85, 1.35, 'left'), porch(.32, .56, 2, 'none', 0, { face: 'left', railing: true, colour: '#7b5e4c', deckColour: '#8a6c58' }), sash(.36, .85, null, .85, 1.35)],
  }],
]);

// ================================================= Harvester Road

P = lot(971.5, 3698.12, 4.689, 228.791, 228.88, 36);
picture(5148, 'Harvester Road', [931.9, 3718.28], [
  // Long tan panel office under a low green metal hip roof: a smooth cream band above, a peaked black-glazed entry, two
  // small dark windows, brown downspouts, shrubs at the wall.
  [1029318174, {
    parts: [P(-18, 17, -17.9, 17.9, 3.95, 6.4, 'hip', 'u')], style: steelRoof({ wall: 'stucco', wallColour: '#cbb998', roofColour: '#5c8371', trim: '#3f6a58' }, .6), fit: { ...inside(base(.12, '#b9b1a0')), ...shop }, maxDistance: 60,
    add: [boards('front', 0, 1, 2.15, 3.75, '#dccbaa', 'stucco', { projection: .16 }), peak(.52, .625, .55, .7, { gableSiding: false, gableFill: true, gableColour: '#dccbaa', gableMaterial: 'stucco', roofColour: '#5c8371', colour: '#dccbaa' }), glass('front', .59, 1.7, .05, 2.1, '#222428', [2, 1]), glass('front', .37, .95, 1.05, .9, '#2c2c2c'), glass('front', .54, .95, 1.05, .9, '#2c2c2c'), { ...drain(.44), colour: '#7a6552' }, { ...drain(.665), colour: '#7a6552' }, { ...drain(.985), colour: '#7a6552' }, man(.93, 'right', '#6b5b4b')],
    planting: [bush(.67, 2, .8, '#6a4438', 1), bush(.72, 2, .8, '#4f6034', 1), bush(.77, 2, .8, '#6a4438', 1), bush(.82, 2, .8, '#4f6034', 1)],
  }],
]);
P = lot(887.17, 3728.29, 4.717, 228.255, 228.4, 33.25);
Q = lot(908.49, 3703.84, 1.548, 228.843, 228.8, 20.25);
picture(5149, 'Harvester Road', [931.9, 3718.28], [
  // Grey ribbed steel shop, dark green trim: a tall panelled door in the street end, rubble stone skirts at the corners.
  [609441124, {
    parts: [P(-7.1, 1.6, -17.9, -1.9, 5, 5.45, 'gable', 'v'), P(-2.5, 7, -2, 17.8, 4.5, 4.9, 'gable', 'v')], style: steel('#c9c3b5', '#a9a89f', '#55675c'), fit: { ...inside(base(.1)), ...shop },
    add: [overhead(.685, 5, 4.4, 'back', '#cfc8b8'), boards('back', .4, .505, 0, 1.05, '#8d7b6c', 'stone'), boards('back', .865, 1, 0, 1.05, '#8d7b6c', 'stone'), boards('right', .56, 1, 0, 1.05, '#8d7b6c', 'stone'), { ...drain(.9, 'back'), colour: '#a9a9a4' }],
    driveway: { path: [P.world(-2.6, -31), P.world(-2.6, -25), P.world(-2.6, -18)], widths: [7, 7, 7], material: 'concrete' },
  }],
  // Olive-tan ribbed storage building, pale steel roof, one grey door panel, a round lamp; chain link with barbed wire.
  [888166901, {
    parts: [Q(-12.3, 12.3, -6.5, 6.5, 4.5, 6, 'gable', 'u')], style: steel('#a68e5b', '#cdd3d6', '#c2cad2'), fit: { ...inside(base(.1)), ...shop },
    add: [boards('front', .05, .083, .05, 4.1, '#b3bcc9', 'metal'), drain(.012), boards('front', .53, .546, 3.1, 3.5, trim, 'stucco', { projection: .14 })],
  }],
]);

// ================================================= Webster Street, west end

P = lot(-989.57, 1628.59, 3.106, 225.584, 225.67, 24);
Q = lot(-967.52, 1627.34, 3.106, 225.997, 226.13, 24.5);
picture(5150, 'Webster Street', [-994.0, 1653.51], [
  // Grey ranch with black-painted brick: a tall chimney beside a shaded black entry, black-cased windows, a brick
  // planter, a black garage door in the right wing.
  [1675625046, {
    parts: [P(-9.8, 6.3, -4, 5.3, 2.95, 4.7, 'gable', 'u'), P(6.2, 9.9, -5.2, 2.6, 2.85, 3.7, 'gable', 'u')], style: siding('#a3a4a8', '#5b5e66', '#d9d5cd'), fit: inside(P.raise(.3, '#a09c93')), driveway: P.drive(8.2, 2.6, 4),
    add: [boards('front', .325, .515, -.1, 2.6, '#2e2f35', 'brick'), { kind: 'chimney', at: 'front', u: .476, datum: 225.584, height: 5.5, w: 1.65, d: .8, material: 'brick', colour: '#2e2f35', capColour: '#4a4b50' }, door(.385, '#1c1d20', .5), framed(pair(.23, 1.6, 1, 1.2), '#232428'), framed(pair(.08, 1.6, 1, 1.2), '#232428'), framed(triple(.605, 2, .95, 1.3), '#e4e4e0'), overhead(.91, 2.6, 2, 'front', '#26272b'), stoop(.32, .46, 1.2, { concreteColour: '#b5b0a6' }), boards('front', .53, .7, -.1, .28, '#9a5a45', 'brick', { projection: .5 })],
    planting: [bush(.19, 1.3, 1.2, '#6d7f45', 1.2), bush(.285, 1.3, .7, '#7fae45', 1.2), bush(.52, .8, .7, '#7fae45', 1.4), bush(.72, 2, 1.7, '#5a7238', 3)],
  }, 4776],
  // White Cape: steep grey-brown gables stepped back to a double garage with glazed white doors, black shutters, a brick
  // chimney on the ridge.
  [1673516122, {
    parts: [Q(-2.9, 9.3, -5.3, 5.2, 3.5, 6.5, 'gable', 'u'), Q(-9.3, -2.8, -5.3, 2.4, 3.3, 6, 'gable', 'u')], style: siding('#eceeed', '#969287', trim), fit: inside(Q.raise(.25, '#b8b4aa')), driveway: Q.drive(-6, 2.4, 6),
    add: [overhead(.1, 2.6, 2.05, 'front', trim, { windows: 4 }), overhead(.25, 2.5, 2.05, 'front', trim, { windows: 4 }), shut(sash(.455, 1, null, .85, 1.35), '#2e2f33'), door(.6, '#6f6a62', .5), shut(sash(.775, 1.1, null, .85, 1.35), '#2e2f33'), shut(sash(.9, 1.1, null, .85, 1.35), '#2e2f33'), sash(.35, .8, null, .9, 1.2, 'left'), gableLight(.4, .7, 3.7, 1, 'left'), Q.chimney(-1.4, 0, 7.4, '#9a4f3f', .8, .7), stoop(.55, .66, 1.3)],
  }, 4776],
]);
P = lot(-1015.07, 1681.28, -.035, 223.869, 223.93, 21);
picture(5151, 'Webster Street', [-994.0, 1653.51], [
  // Long red brick ranch, low grey hip roof: a massive chimney beside the shaded entry, white siding above the sills at
  // the right, triple windows, white garage door with two rows of lights, clipped hedge. The drive is being relaid.
  [1534985839, {
    parts: [P(-10.6, 10.5, -6.9, 6.9, 2.65, 4.75, 'hip', 'u')], style: brick('#8f4c3e', '#a19f9c', trim), fit: inside(P.raise(.2, '#8f4c3e', 'brick')), driveway: P.gravel(-6.8, 6.9, 3.4),
    add: [overhead(.165, 2.6, 2.05, 'front', trim, { windows: 4 }), three(.335, 2.6, .85, 1.35), { kind: 'chimney', at: 'front', u: .475, datum: 223.869, height: 5.1, w: 2.4, d: .7, material: 'brick', colour: '#8f4c3e', capColour: '#d5d1c8' }, door(.56, white, .8), boards('front', .64, 1, .9, 2.4, '#eceeed'), triple(.72, 1.7, .95, 1.2), triple(.925, 1.6, .95, 1.2), boards('left', 0, 1, .1, 2.4, '#eceeed'), pair(.5, 1.4, .95, 1.2, 'left'), stoop(.53, .64, 1.6)],
    planting: [bush(.26, 1.2, .7, '#4a3f35', 1), ...[.33, .37, .41, .45, .5].map(u => bush(u, 1, .7, '#8aa03f', 1.4)), bush(.77, 1.2, .8, '#6f8f3a', 1.2), bush(.93, 1.3, .5, '#5d7a3a', 1.2)],
  }],
]);
P = lot(-1017.99, 1630.24, 3.106, 225.09, 225.09, 23.25);
picture(5152, 'Webster Street', [-994.0, 1653.51], [
  // Low blue house in an L: dark brick chimney at the entry, white posts and stair rails, banks of white sashes and two
  // white garage doors at the right.
  [1500410174, {
    parts: [P(-9.4, 2.3, -4.2, 4.25, 2.95, 4.4, 'hip', 'u'), P(2.2, 9.6, -4.3, .45, 2.95, 4.1, 'hip', 'u')], style: siding('#7790b0', '#978a80', trim), fit: inside(P.raise(.35, '#8a4d42', 'brick')), driveway: P.drive(6.8, .5, 6),
    add: [pair(.06, 1.5, .85, 1.35), porch(.17, .335, 1.5, 'none', 0, { concreteColour: '#b0aba0', railing: true, stepAt: .35, stepRails: true, colour: trim }), door(.29, '#4a4e58', .4), sash(.215, .7, null, .85, 1.3), { kind: 'chimney', at: 'front', u: .41, datum: 225.09, height: 5.2, w: 2.2, d: .8, material: 'brick', colour: '#6d3f3a', capColour: '#a19c92' }, three(.535, 2, .85, 1.35), three(.675, 2, .9, 1.3), overhead(.8, 2.4, 2.05), overhead(.93, 2.3, 2.05), glass('front', .325, .14, 0, 2.5, trim), sash(.8, 1, null, .85, 1.35, 'right')],
  }],
]);

// ================================================= Calhoun Street, west end

P = lot(-1158.04, 1534.26, 3.11, 230.661, 230.67, 31);
picture(5153, 'West Calhoun Street', [-1179.34, 1568.09], [
  // White ribbed steel garage: broad grey-blue door to the street, one small sash on the side.
  [1725810321, { parts: [P(-3.6, 3.5, -6.3, 6.3, 2.85, 4.1, 'gable', 'v')], style: steel('#e8eaeb', '#dfe2e4', trim), fit: { ...inside(base(.1)), ...shop }, driveway: P.drive(0, 6.3, 5), add: [overhead(.38, 4.4, 2.1, 'front', '#c3cad2'), sash(.52, .75, null, 1.1, .95, 'left')] }, 4717],
]);

S = lot(-1146.8, 1542.81, 3.11, 230.221, 230.38, 22.25);
picture(5153, 'West Calhoun Street', [-1179.34, 1568.09], [
  // Pale blue-grey gabled house, grey roof: a hipped porch on white posts and rough stone piers, a paired attic window,
  // a gabled dormer over the drive.
  [1585202594, {
    storeys: 1.5, parts: [S(-4.7, 4.4, -6.8, 4, 3.4, 7.6, 'gable', 'v')], style: siding('#b9c3cd', '#959aa1', trim), fit: inside(S.raise(.45, '#a08b7a', 'stone')), driveway: S.drive(-7.8, -1, 3.2),
    add: [porch(0, 1, 2.5, 'shed', 4, { hipped: true, roofRise: .8, colour: trim, postWidth: .24, postBase: { colour: '#a98f7e', material: 'stone', width: .62, height: .9, toGrade: true }, railing: [0, .3], solidRail: true, railColour: '#a08b7a', stepAt: .4, skirtColour: '#a08b7a', stepMaterial: 'brick' }), door(.35, '#8f9aa6', .5), sash(.12, .8, null, .8, 1.5), triple(.7, 1.8, .85, 1.4),
      gableLight(.43, .75, 4, 1.35), gableLight(.57, .75, 4, 1.35), { ...pair(.62, 1.5, .75, 1.6, 'left') }, sash(.9, .8, null, .8, 1.5, 'left'), sash(.25, .8, null, .8, 1.5, 'left'), { kind: 'dormer', face: 'left', pos: S.world(-4.3, -2.2), style: 'hip', w: 2.6, wallHeight: 1.4, rise: .8, layout: 'double-vertical', windowHeight: 1.05 }],
  }, 4717],
]);
P = lot(-1161.53, 1591.75, -.0768, 230.86, 230.86, 19);
picture(5154, 'West Calhoun Street', [-1179.34, 1568.09], [
  // Red brick ranch under a dark blue standing-seam roof: a broad brick gable with a white peak, black shutters, a shaded
  // entry on lacy iron posts, a black-framed five-light window, a black garage door in the right wing.
  [1577609246, {
    extra: { front: -.0768 }, parts: [P(-10.9, -.6, -6.9, 6.9, 2.7, 5.1, 'gable', 'v'), P(-.7, 5.5, -6.9, 6.2, 2.7, 4.7, 'gable', 'u'), P(5.4, 11.4, -6.9, .5, 2.7, 4.5, 'gable', 'u')], style: steelRoof(brick('#94503d', '#4a5468', '#33363d')), fit: { ...inside(P.raise(.25, '#94503d', 'brick')), streetDetails: [pediment(P, -7.7, -3.8, 6.93, 4.05, 5, '#d9dee6', 'SIDING')] }, driveway: P.drive(8.8, .6, 6),
    add: [shut(sash(.11, 1, null, .95, 1.15), '#26272c'), shut(sash(.245, 1.3, null, .95, 1.15), '#26272c'), shut(sash(.375, .9, null, .95, 1.15), '#26272c'), door(.49, '#e3dccb', .6), porch(.467, .55, 1.1, 'shed', 2, { roofRise: .25, ...iron('#3a3a3c'), postWidth: .22, concreteColour: '#b5b0a6' }), framed(three(.655, 3.3, .75, 1.4), '#26272c'), pair(.79, 1.3, .8, 1.35), overhead(.905, 3.6, 2.1, 'front', '#25262b', { windows: 4 })],
    planting: [bush(.04, 2, 2.3, '#c9d2a0', 1.4), bush(.17, 2.6, 1, '#7a4038', 1.6), bush(.57, 1.6, .9, '#8fae45', 1.4), bush(.68, 2.6, .7, '#4f6b30', 1.2), bush(.77, 1.6, 1.1, '#5f8a35', 2), bush(.85, 1.6, 1.4, '#4f7032', 1.4)],
  }],
]);
P = lot(-1199.62, 1597.41, .0262, 230.71, 230.75, 23.5);
picture(5155, 'West Calhoun Street', [-1179.34, 1568.09], [
  // Cream-yellow house under steep dark brown roofs: two white garage doors, a white-posted porch with a shed dormer over
  // it, a tall cross gable at the right and a brick chimney on the ridge.
  [1698111684, {
    extra: { front: .0262 }, storeys: 1.5, parts: [P(-11.1, 3.2, -4.2, 2.9, 3.1, 7, 'gable', 'u'), P(3.1, 11.1, -4.3, 4.2, 3.2, 7.6, 'gable', 'v')], style: siding('#e2d9b8', '#76696b', trim), fit: inside(P.raise(.2, '#b0a898')), driveway: P.drive(-7.4, 3, 7),
    add: [overhead(.055, 2.4, 2.05), overhead(.2, 2.6, 2.05), porch(.27, .63, 1.8, 'shed', 5, { roofRise: .8, colour: trim, postWidth: .15, railing: [.5, 1], deckColour: '#b5b0a6' }), sash(.325, .7, null, .75, 1.35), door(.38, '#6a4a3f', .4), pair(.5, 1.5, .8, 1.3), { kind: 'dormer', face: 'front', u: .46, style: 'shed', w: 2.6, wallHeight: 1.3, rise: .6, layout: 'triple-vertical', windowHeight: .85 },
      pair(.76, 1.6, .85, 1.35), gableLight(.76, .8, 4, 1.15), P.chimney(4.4, -1.6, 8.6, '#7c4b40', 1, .7)],
    planting: [bush(.63, 1.6, .7, '#7f9a4a', 1.4), bush(.72, 1.6, .7, '#b0a86a', 1), bush(.82, 1.6, .8, '#7f9a4a', 1), bush(.94, 3, 3, '#5f7a35', 2)],
  }],
]);

// ================================================= Monroe Street, the alley behind Webster Street

P = lot(-126.18, 1687.39, 4.698, 234.993, 234.96, 3);
Q = lot(-104.1, 1694.47, 4.698, 236.1, 235.86, 22.5);
S = lot(-118.84, 1705.33, 4.698, 235.138, 235.13, 7.75);
picture(5156, 'Monroe Street', [-132.03, 1701.02], [
  // Small shop of glazed red tile: pale weathered boards in the gable, steel sashes with a dozen lights, an ivy-choked
  // rubble chimney up the middle of the end wall.
  [822759212, {
    parts: [P(-4.25, 4.25, -3.2, 3.2, 2.6, 4.4, 'gable', 'u')], style: { wall: 'block', wallColour: '#a55a49', roofColour: '#aaa79f', trim: '#c3c2ba', condition: 'worn', garage: none }, fit: { ...inside(base(.15, '#c2b6a2')), streetDetails: [endGable(P, 'right', 4.25, -3.2, 3.2, 2.65, 4.35, '#c9cac5'), endGable(P, 'left', -4.25, -3.2, 3.2, 2.65, 4.35, '#c9cac5'), group({ near: true }).box(wall(P.world(4.25, 3.2), P.world(4.25, -3.2)), 2.95, -.2, .75, 5.6, .55, .8, '#a8977d', 'STONE', { back: true }).data()] },
    add: [grid(framed(glass('right', .27, 1.25, .95, 1.35, '#cfcfc4'), '#cfcfc4'), [4, 3]), grid(framed(glass('right', .77, 1.2, .95, 1.3, '#cfcfc4'), '#cfcfc4'), [4, 3]), overhead(.5, 2.8, 2.1, 'left', '#c9c6bc')],
    planting: [shrub(.6, 1.1, 1.3, 'right', '#6f9a35'), shrub(.88, .8, 1, 'right', '#7fae3a')],
  }, 4866, 4679],
]);
picture(5157, 'Monroe Street', [-132.03, 1701.02], [
  // Long white clapboard house on a tall cream parged basement, grey roof with vent stacks: small sashes, three wall
  // coolers and a row of basement lights.
  [553082501, {
    parts: [Q(-11.7, 11.7, -6.4, 6.4, 3.75, 6.6, 'gable', 'u')], style: siding('#e8ebed', '#a3a4a6', trim), fit: inside(Q.raise(.95, '#dcd8cb', 'concrete')),
    add: [...[.1, .31, .435, .675, .86].map(u => sash(u, .75, null, 1, 1.25)), ...[.345, .63, .7].map(u => boards('front', u - .015, u + .015, 1.2, 1.65, '#d5cfbf', 'wood', { projection: .3 })), ...[.2, .455, .61, .735].map(u => boards('front', u - .017, u + .017, -.45, -.08, '#4a4540', 'wood')), ...[-7.6, 3.4].map(u => Q.chimney(u, 2, 6.4, '#5a5d62', .16, .16, 'block'))],
  }, 4866],
  // The brick bungalow's garage: grey-beige vinyl, a wide panelled door with a row of little tan-cased lights, and a low
  // black-roofed link with a dark red storm door.
  [422900332, {
    kind: 'garage', from: 'house', parts: [S(-3.8, 2.4, -5.9, 5.8, 2.7, 4.6, 'gable', 'u'), S(2.3, 3.8, 1.2, 4.6, 2.5, 3, 'gable', 'u')], style: siding('#cfc8c0', '#96979a', '#e6e0d6'), fit: inside(base(.1)), driveway: S.drive(-.6, 5.8, 5.6),
    add: [overhead(.35, 4.5, 2.15, 'front', '#e9e3d6', { windows: 8 }), door(.9, '#8f3434', .8), drain(.025), drain(.79)],
    planting: [bush(.02, 1.6, 1.4, '#6f9a35', 2)],
  }, 4866],
]);
P = lot(-123.88, 1717.78, 4.698, 235.091, 235.14, 3);
picture(5158, 'Monroe Street', [-132.03, 1701.02], [
  // Grey stucco bungalow on a brick base: brick-cased sashes, timber knee brackets, a louvred gable vent, a small brick
  // chimney on the ridge and shrubs along the alley.
  [1322265, {
    parts: [P(-7.9, 7.9, -4.8, 4.8, 3.75, 6.1, 'gable', 'u')], style: { wall: 'stucco', wallColour: '#cbc8c6', roofColour: '#929396', trim }, fit: inside(P.raise(.5, '#8d4c3e', 'brick')),
    add: [...['front', 'left', 'right', 'back'].map(f => wainscot(f, 0, 1, .6, '#8d4c3e')), ...[[.62, 1.35, 1.6, .95, 'left'], [.2, .85, 1.5, .95, 'front'], [.55, .85, 1.5, .95, 'front'], [.8, .85, 1.5, .95, 'front']].flatMap(([u, y, h, w, f]) => { const L = f === 'left' ? 9.6 : 15.8, k = (w / 2 + .2) / L; return [boards(f, u - k, u + k, y - .16, y + h + .2, '#96503f', 'brick'), sash(u, w, null, y, h, f)]; }), sash(.37, .7, null, 1.5, .85), vent(.5, 4.2, 'left', .5, .65), drain(.985, 'left'), P.chimney(1.4, .3, 6.9, '#94786c', .8, .7)
     ],
    planting: [bush(.06, 1.4, 1.5, '#6f9a35', 1), bush(.17, 1.4, 1.2, '#3f5f2c', .9), bush(.3, 1.6, 1.2, '#3f5f2c', .9), bush(.43, 1.6, 1.2, '#4a6b30', .9), bush(.56, 1.6, 1.2, '#4a6b30', .9), bush(.96, 1.2, 1.7, '#7fae3a', 1)],
  }, 4612],
]);
P = lot(-155.79, 1707.24, 1.556, 234.413, 234.45, 22.5);
picture(5159, 'Monroe Street', [-132.03, 1701.02], [
  // Taupe-green garage, tan roof, seen over a tall weathered board fence round the paved yard.
  [1023924825, { parts: [P(-3.5, 3.6, -2.8, 2.7, 2.75, 4.1, 'gable', 'u')], style: siding('#aaa28b', '#ab9f92', '#dcd8cc', { garage: none }), fit: { ...inside(base(.1)), ...shop }, add: [overhead(.5, 4.6, 2.1, 'back'), fence([[-150.6, 1711.6], [-153, 1702]], 1.85, '#9a9084')] }, 4612, 4679, 4680],
]);

// ================================================= Morningside Drive, south end: the brown brick apartments

// Four-flat blocks end-on to the car park: dark brick, pale taupe siding in the wide gable with a round louvre, two white
// glazed panels in the end wall, doors and paired windows down the sides.
function flats(L, brickColour, ...rest) {
  const side = f => [...[.12, .42, .58, .88].map(u => pair(u, 1.7, .55, 1.5, f)), ...[.27, .73].map(u => ({ ...door(u, '#6f5648', .4), face: f }))];
  return { kind: 'apartments', from: 'house', parts: [L(-8, 8, -7.6, 7.6, 2.7, 5.4, 'gable', 'v')], style: brick(brickColour, '#9a9290', trim), fit: { ...inside(base(.12, '#a39c92')), streetDetails: [pediment(L, -8, 8, 7.62, 2.6, 5.3, '#d3ccbc', 'SIDING')], ...shop },
    add: [...[.4, .605].flatMap(u => [boards('front', u - .03, u + .03, 0, 2.25, '#e6e2d8', 'wood'), glass('front', u, .62, .95, 1.05, '#e6e2d8')]), { kind: 'gable-vent', face: 'front', u: .505, y: 4.3, w: .6, h: .6, colour: '#e9e6de', gable: true }, ...[.465, .53].map(u => boards('front', u - .024, u + .024, 0, .72, '#8b8c8a', 'metal', { projection: .75 })), drain(.012), drain(.988), ...side('left'), ...side('right')], ...Object.assign({}, ...rest) };
}
picture(5160, 'Morningside Drive', [844.98, 267.25], [
  [347454554, flats(lot(877.54, 232.69, 4.718, 228.449, 228.49, 28.75), '#7c6256')],
  [181544633, flats(lot(880.78, 266.12, 4.715, 229, 229.05, 32.25), '#94705f'), 5161],
]);
picture(5161, 'Morningside Drive', [844.98, 267.25], [[1037637423, flats(lot(882.01, 290.81, 4.717, 229.074, 229.07, 33.5), '#b8a08d')]]);
P = lot(816.74, 274.09, 1.573, 233.18, 231.63, 24.5);
picture(5162, 'Morningside Drive', [844.98, 267.25], [
  // Plain white-sided building with a dark blue steel roof, standing on a tall concrete retaining wall above the lawn.
  [612433118, { parts: [P(-5.8, 5.9, -7.4, 7.4, 3.9, 6.3, 'gable', 'u')], style: steelRoof(siding('#e4e8ed', '#55637a', '#eadfc6')), fit: { foundation: { height: 1.5, material: 'concrete', colour: '#99958a' }, floor: 233.25, outlineWalls: false, ...shop }, add: [drain(.008), man(.5, 'back'), overhead(.5, 3, 2.3, 'left')] }],
]);

// ================================================= Twelfth Street and McVey Street

picture(5163, '12th Street', [960.28, 892.49], [], [
  // Low pale blue-white house behind the maples: white roof, white-railed deck along the back.
  [422893348, { wall: 'siding', wallColour: '#d5dbe3', roofColour: '#dcdcd8', trim, porch: 'full', porchPosts: trim }, null, 4674],
]);
picture(5164, '12th Street', [960.28, 892.49], [], [
  // Pale stone-grey vinyl on a tall block basement, white sashes and downspouts, tree in front.
  [627922780, { wall: 'siding', wallColour: '#cdcbc3', roofColour: '#a7a59f', trim, form: 'raised' }, null, 4677],
]);
picture(5165, '12th Street', [960.28, 892.49], [], [
  // White-sided house with a sandy roof and a small railed deck, mostly behind the maple.
  [596040112, { wall: 'siding', wallColour: '#e2e4dc', roofColour: '#b49a82', trim }],
  // White-painted block building at the corner of Broadway.
  [458244240, { wall: 'block', wallColour: '#e8e8e4', trim }, null, 4804],
]);

// ================================================= West Polk Street

P = lot(-937.61, 1328.76, 3.114, 236.08, 236.12, 40.25);
Q = lot(-974.07, 1330.86, 3.113, 235.471, 235.41, 39.25);
picture(5166, 'West Polk Street', [-958.79, 1370.37], [
  // Long brown brick ranch under a high taupe hip roof: white-shuttered windows, a white-boarded porch on white posts, a
  // round evergreen, a clipped row, and a long pale drive to the garage in the west end.
  [485761836, {
    parts: [P(-13.8, 9.2, -6.9, 6.9, 3.05, 7.1, 'hip', 'u'), P(4.6, 13.8, -6.4, 7.25, 3.05, 5.8, 'hip', 'v')], style: mainPorch(brick('#855d4f', '#8f8379', trim)), fit: inside(P.raise(.2, '#855d4f', 'brick')),
    driveway: { path: [P.world(-15, 40), P.world(-17.5, 24), P.world(-19, 6), P.world(-14, 0)], widths: [6, 5, 5, 5.4], material: 'concrete' },
    add: [shut(sash(.095, 1.2, null, .95, 1.35), white), shut(sash(.235, 1.2, null, .95, 1.35), white), boards('front', .315, .72, -.05, 2.75, '#e8e6df'), porch(.315, .72, 1.3, 'shed', 4, { roofRise: .35, colour: trim, postWidth: .2, concreteColour: '#b5b0a6', deckColour: '#b5b0a6' }), shut(pair(.365, 1.3, .8, 1.5), '#3c3d40'), three(.52, 2.4, .45, 1.8), door(.67, '#5b4438', .4), shut(sash(.87, 1.2, null, .7, 1.6), white), overhead(.4, 4.9, 2.1, 'left', trim), P.chimney(1.5, -5, 6.5, '#855d4f', .9, .7)],
    planting: [bush(.02, 2.6, 1.6, '#5f7a35', 1.4), bush(.28, 1.7, 2.1, '#557536', 1.6), ...[.36, .4, .44, .48, .52].map(u => bush(u, 1.3, .8, '#6d7f3c', 2.4)), bush(.625, 2.2, 1.8, '#5f7d3d', 3), bush(.76, 2.6, 1.8, '#5f7d3d', 2), bush(.94, 2.4, .7, '#557536', 1.4)],
  }, 4845],
  // White two-storey house with an overhanging upper floor, black shutters, a long porch roof carried across a double
  // garage with arched white doors.
  [78804298, {
    storeys: 2, parts: [Q(-9, 1.4, -4.8, 4.2, 5, 7, 'gable', 'u'), Q(1.3, 8.6, -4.8, 4.2, 2.65, 4.4, 'gable', 'u')], style: siding('#e6e9ec', '#87888a', trim), fit: inside(Q.raise(.15, '#a39c92')), driveway: Q.drive(5, 4.2, 6),
    add: [porch(.145, .585, 1.2, 'shed', 3, { roofRise: .45, colour: trim, postWidth: .14, deckColour: '#b5b0a6' }), ...[[.075, 1.9], [.275, 1.7], [.445, 1.9]].map(([u, w]) => shut(pair(u, w, 3.5, 1), '#2b2c30')), triple(.075, 2, .6, 1.5), door(.23, '#5a4a45', .4), sash(.32, .9, null, .7, 1.4), sash(.45, .9, null, .7, 1.4), overhead(.67, 2.6, 2.1, 'front', trim, { windows: 4 }), overhead(.86, 2.6, 2.1)],
    planting: [bush(.0, 1.6, 2.4, '#3d4a30', 1), bush(.09, 2.2, 1.2, '#4a5a34', 1.6), bush(.33, 2.4, 1.2, '#4a5a34', 2), bush(.5, 2.4, 1.3, '#4a5a34', 2.2)],
  }],
]);

P = lot(-959.29, 1411.49, 6.1814, 233.63, 233.63, 37.75);
picture(5167, 'West Polk Street', [-958.79, 1370.37], [
  // Long low house under a dark slate-grey hip roof: blue-grey boards beside red-brown brick, a wide picture window, a
  // shaded door, big evergreens and a drive that sweeps past the front.
  [634151755, {
    extra: { front: 6.1814 }, parts: [P(-13.3, 8.4, -1.9, 8.8, 2.95, 4.7, 'hip', 'u'), P(-4.3, 13.2, -8.7, 3, 2.95, 4.6, 'hip', 'u')], style: siding('#9aa3b0', '#6c7079', '#5d6470'), fit: inside(P.raise(.2, '#7d4d41', 'brick')),
    driveway: { path: [P.world(13, 37.5), P.world(9, 19), P.world(1, 13), P.world(-9, 11.6)], widths: [3.6, 3.6, 4, 4.4], material: 'concrete' },
    add: [boards('front', .335, .42, -.05, 2.7, '#8a5546', 'brick'), boards('front', .62, .8, -.05, 2.7, '#8a5546', 'brick'), framed(pair(.27, 1.8, .85, 1.35), '#e4e4e0'), framed(three(.54, 3.9, .7, 1.6), '#e4e4e0'), pair(.1, 1.6, .9, 1.3), door(.7, '#7a3a32', .4)],
    planting: [bush(.38, 2.4, 1.6, '#5d7a3a', 1.6), bush(.47, 2, .8, '#4a6632', 1.2), bush(.56, 2, .8, '#4a6632', 1.2), bush(.65, 2.2, 1.9, '#6d8246', 1.8), bush(.77, 3.4, 2.7, '#4f7032', 2.4), bush(.03, 3, 2.6, '#3f5a2c', 1.6)],
  }],
], [
  // Pale plastered house with brown shutters, behind the big spruces.
  [77186205, { wall: 'siding', wallColour: '#dcddd3', roofColour: '#a3968e', trim, shutters: '#5b3a34' }],
]);

// ================================================= Harvest Drive (pictures of August 2013)

// A louvred cupola with a little pyramid roof on a ridge.
function cupola(L, u, v, y, colour, roof) {
  const [x, z] = L.world(u, v), g = group({ near: true });
  return g.post(x, z, .95, y, y + .75, colour, 'LOUVER', false).hip(x - .7, z - .7, x + .7, z + .7, y + .75, y + 1.4, roof, 'PLAIN').post(x, z, .04, y + 1.3, y + 2.1, '#3a3b3f').data();
}
P = lot(798.55, -1567.3, 4.703, 249.912, 250, 22.5);
picture(5168, 'Harvest Drive', [769.11, -1555.14], [
  // Tan steel shop: slate skirt, dark grey roof, a wide white roll-up door, a white side door, cupola and weathervane.
  [581182243, {
    kind: 'garage', from: 'house', parts: [P(-6.8, 6.7, -9.7, 9.7, 3.7, 6.1, 'gable', 'v')], style: steel('#bdb5ab', '#7f7f84', '#d2cbc0'), fit: { ...inside(base(.12)), ...shop, streetDetails: [cupola(P, 0, -1.5, 5.9, '#cfc8be', '#77777c')] }, driveway: P.drive(.1, 9.7, 5),
    add: [...['front', 'left', 'right', 'back'].map(f => boards(f, 0, 1, -.05, .95, '#6d707b', 'metal', { projection: .03 })), overhead(.505, 3.9, 3.3, 'front', '#ecece8', { panels: [1, 8] }), man(.147), vent(.505, 4.9, 'front', .5, .5, '#4d6a55'), sash(.28, .7, null, 1, 1, 'right'), sash(.72, .7, null, 1, 1, 'right')],
  }],
]);
P = lot(782.89, -1511.3, 5.8142, 251.997, 252.09, 24.25);
picture(5169, 'Harvest Drive', [769.11, -1555.14], [
  // Brown brick Cape with tan-sided dormers, a big arched-gable one in the middle: a long porch on brick-red posts, tall
  // small-paned windows, a red door with an oval light.
  [40279046, {
    extra: { front: 5.8142 }, storeys: 1.5, parts: [P(-11.2, 3.5, 1.3, 11.6, 3.2, 9, 'gable', 'u'), P(-.2, 6.8, -16.3, 2, 4.4, 8.4, 'gable', 'v'), P(3.3, 8.5, -9.8, 2.1, 3.2, 6, 'gable', 'v')], style: mainPorch(brick('#80604f', '#8a7c71', trim)), fit: inside(P.raise(.55, '#84503f', 'brick')),
    add: [under(0, .74, 2.4, 6, { postWidth: .18, postColour: '#8a4a3c', postTrim: false, deckColour: '#8a5444', skirtColour: '#84503f', stepAt: .5, treadWidth: 2 }), ...[.065, .206, .39, .48].map(u => grid(sash(u, 1.15, null, .5, 1.75), [3, 4])), door(.295, '#8f3a34', .8), ...[[-8, 1.6], [-4.6, 2.6], [-1.2, 1.6]].map(([u, w]) => ({ kind: 'dormer', face: 'front', pos: P.world(u, 10.7), style: 'gable', w, wallHeight: w > 2 ? 2.7 : 2.1, rise: w * .42, colour: '#dcb896', layout: w > 2 ? 'double-vertical' : undefined, windowHeight: w > 2 ? 1.8 : 1.4 }))],
    planting: [bush(.14, 1.6, 1.8, '#4a6632', 3.4), bush(.25, 1.1, 1.5, '#5d7a3a', 3.4), bush(.62, 1.8, 2.2, '#3f5a2c', 3.4), bush(.02, 2.4, 1.6, '#5d7a3a', 4)],
  }],
]);
picture(5170, 'Harvest Drive', [769.11, -1555.14], [], [
  // Slate-blue steel barn, dark skirt and roof, a cupola and an open equipment door in the gable.
  [332674988, { wall: 'metal', wallColour: '#979cab', roofColour: '#6f727c', trim: '#7d818d' }, { kind: 'shed', from: 'house' }],
]);

// ================================================= North Washington Street, both sides of Bryan Street

P = lot(171.49, 1279.01, 6.267, 238.389, 238.34, 16.5);
picture(5171, 'North Washington Street', [136.98, 1292.51], [
  // Low office of mottled dark brick inside a wide hip roof carried on black timber posts with knee braces: tall white
  // panels with glass tops, an ornamental white screen door, an open bay at the street end.
  [931043871, {
    kind: 'commercial', from: 'house', parts: [P(-9.4, 9.4, -6.4, 5, 2.85, 4.9, 'hip', 'u')], style: brick('#7f6454', '#aaa7a3', '#3a3b40'), fit: { ...inside(base(.12)), ...shop },
    add: [porch(0, 1, 1.45, 'shed', 6, { face: 'right', roofRise: .4, eave: 2.42, datum: 238.389, colour: '#3a3b40', postWidth: .17, braces: true, concreteColour: '#b5b0a6' }), porch(0, 1, 2.8, 'shed', 5, { roofRise: .5, eave: 2.42, datum: 238.389, colour: '#3a3b40', postWidth: .17, braces: true, concreteColour: '#b5b0a6' }),
      ...[.17, .52, .86].flatMap(u => [boards('right', u - .04, u + .04, .02, .95, '#eeeeea', 'wood'), glass('right', u, .9, .95, 1.25, '#eeeeea')]), { ...door(.31, '#eeeeea', .8), face: 'right' }, boards('right', .04, .1, .55, .8, '#dcdcd6', 'wood'), ...[.2, .5, .8].map(u => glass('front', u, 1.2, .4, 1.8, '#eeeeea'))],
  }],
]);
// The car wash's board: red letters, a little car, white face on a red pole.
function carWashSign() {
  const g = group({ near: true, at: [159.6, 1307.2] }), f = wall([159.6, 1306.35], [159.6, 1308.05]), b = wall([159.6, 1308.05], [159.6, 1306.35]);
  g.post(159.6, 1307.2, .16, -.1, 3.1, '#b3373b');
  g.box(f, 0, 3.1, f.L, 2.5, .13, .26, '#eceae0', 'PLAIN', { back: true });
  for (const s of [f, b]) {
    g.label(s, .1, 4.72, 1.5, .62, .15, 'MIDTOWN', '#b8272f').label(s, .1, 3.62, 1.5, .62, .15, 'CAR WASH', '#b8272f').label(s, .16, 3.24, 1.38, .2, .15, 'CREDIT CARDS ACCEPTED', '#3b4a63');
    g.quad(s, .45, 4.4, .8, .12, .145, '#2a2c30').quad(s, .6, 4.52, .45, .1, .145, '#2a2c30');
  }
  return g.data();
}
P = lot(174.06, 1323.04, 4.708, 240.95, 240.86, 18);
picture(5172, 'North Washington Street', [136.98, 1292.51], [
  // Midtown Car Wash: a long grey block shed under a red steel roof, four open wash bays, one white roll-up door and red
  // vacuum stacks; the board stands on a red pole by the drive.
  [935129334, {
    kind: 'commercial', from: 'house', parts: [P(-14.9, 14.9, -5.3, 5.3, 4.2, 5.7, 'gable', 'u')], style: { ...steelRoof({ wall: 'block', wallColour: '#8d8c87', roofColour: '#cb545b', trim: '#8f4a4a' }) }, fit: { ...inside(base(.08)), ...shop, streetDetails: [carWashSign()] }, driveway: P.drive(0, 5.3, 12, 18),
    add: [...[[.08, 3.2, 3.6], [.258, 2.9, 3.6], [.73, 2.8, 3.2], [.92, 3.8, 3.6]].map(([u, w, h]) => boards('front', u - w / 59.6, u + w / 59.6, .02, h, '#4b4945', 'stucco')), overhead(.42, 2.9, 2.6, 'front', '#efefec', { panels: [1, 7] }), boards('right', .34, .66, .02, 3.4, '#4b4945', 'stucco'), ...[-1.9, -.9].map(u => P.chimney(u, 1.2, 6.4, '#a83c42', .35, .35, 'block'))],
  }],
]);
P = lot(111.77, 1244.08, 3.123, 236.582, 236.63, 12.75);
picture(5173, 'North Washington Street', [136.98, 1292.51], [], [
  // Brick restaurant with pale blue steel canopies: a tall plain middle and a hipped bay at each end.
  [868114507, { wall: 'brick', wallColour: '#94705f', roofColour: '#a9cbd8', trim }, {
    kind: 'commercial', from: 'house', parts: [P(-14.8, 5.5, -8.5, 5.3, 5.4, 5.5, 'flat', 'u', { roofColour: '#8f8d88' }), P(5.4, 14.8, -4, 5.35, 3.9, 4, 'flat', 'u', { roofColour: '#8f8d88' }), P(-15, -2.1, 5.2, 8.1, 2.75, 4, 'hip', 'u', { annex: true }), P(4.1, 11, 5.25, 8.1, 2.75, 3.9, 'hip', 'u', { annex: true })],
  }],
]);

// ================================================= Park Lane: the same brick flats

picture(5174, 'Morningside Drive', [841.26, 189.0], [
  [333150275, flats(lot(845.75, 147.45, 3.4845, 227.875, 228, 31.25), '#b5998a', { extra: { front: 3.4845 } })],
  [985389878, flats(lot(816.75, 149.09, 3.127, 226.859, 226.91, 28), '#987363')],
]);
picture(5175, 'Morningside Drive', [841.26, 189.0], [
  [878928708, flats(lot(878.71, 180.25, 4.3242, 228.082, 228.06, 31), '#7f6155', { extra: { front: 4.3242 } })],
  [599034828, flats(lot(876.55, 207.76, 4.718, 228.138, 228.16, 27.75), '#bca798')],
]);

// ================================================= West Jackson Street

P = lot(-665.76, 1713.52, 3.1148, 225.82, 225.84, 35);
picture(5176, 'Jackson Street', [-691.05, 1750.25], [
  // Small ranch, blue-grey boards on the front and white on the ends, a violet-grey steel roof, white door between dark
  // side lights, planted steps.
  [789961809, {
    extra: { front: 3.1148 }, parts: [P(-7, 7, -4.6, 4.6, 3.3, 5, 'gable', 'u')], style: steelRoof(siding('#94a1ad', '#8f97b0', trim)), fit: inside(P.raise(.5, '#cfcdc6', 'concrete')), driveway: P.drive(-9, 2, 3.2),
    add: [boards('left', 0, 1, -.05, 2.75, '#e4e7ea'), boards('right', 0, 1, -.05, 2.75, '#e4e7ea'), pair(.13, 1.6, .8, 1.3), door(.29, white, .3), glass('front', .23, .3, .1, 1.9, '#2f3238'), glass('front', .35, .3, .1, 1.9, '#2f3238'), sash(.5, 1.1, null, .8, 1.3), sash(.73, 1.1, null, .8, 1.3), stoop(.22, .4, 1.4)],
    planting: [bush(.18, 1.8, .9, '#6f7a45', 1), bush(.62, 2, .6, '#a86aa0', 1), bush(.45, 1.2, .6, '#5d7a3a', 1.4)],
  }],
]);
P = lot(-695.77, 1779.84, 6.2004, 227.79, 227.97, 24);
Q = lot(-721.82, 1780.72, -.0793, 227.4, 227.11, 26.25);
picture(5177, 'Jackson Street', [-691.05, 1750.25], [
  // Taupe house on the bank: a wide gable over a tan garage door, plum shutters, brown timber stairs up to a railed deck
  // under the picture window, rock edging and a gravel drive.
  [540023995, {
    extra: { front: 6.2004 }, parts: [P(-6.6, .6, -4.8, 4.8, 3.2, 5.1, 'gable', 'v'), P(.5, 6.6, -4.8, 4, 3.2, 4.7, 'hip', 'u')], style: siding('#a99e96', '#8c827c', '#dcd6cc'), fit: { foundation: { height: 1.9, material: 'siding', colour: '#a99e96' }, floor: 228.35, outlineWalls: false }, driveway: P.gravel(-3.2, 4.8, 6.5),
    add: [shut(sash(.13, .95, null, .85, 1.4), '#4f4252'), shut(sash(.375, .95, null, .85, 1.4), '#4f4252'), overhead(.25, 2.9, 2.05, 'front', '#b9a99c'), man(.45, 'front', '#dfe4ea', .85), door(.585, '#efeeea', .8), shut(triple(.79, 2.5, .75, 1.35), '#4f4252'), porch(.56, .995, 1.7, 'none', 0, { railing: true, railPattern: 'horizontal', stepAt: .17, colour: '#5f4034', deckColour: '#6d4b3c', skirtColour: '#4a352c' }), sash(.5, .8, null, .85, 1.3, 'left')],
    planting: [bush(.62, 3, .6, '#a39d92', 3.4), bush(.8, 3, .5, '#a39d92', 4.4)],
  }, 5232],
  // Long raised duplex: cream front, grey-green ends, taupe roof; railed landings at both doors and garages below.
  [418275835, {
    extra: { front: -.0793 }, parts: [Q(-9.3, 9.3, -5.9, 5.8, 3.4, 5.7, 'gable', 'u')], style: siding('#e0dbcf', '#978c87', trim), fit: { foundation: { height: 1.6, material: 'siding', colour: '#d5d0c4' }, floor: 227.75, outlineWalls: false }, driveway: Q.drive(-1.4, 5.8, 7),
    add: [boards('left', 0, 1, -.05, 3, '#b5bdb2'), boards('right', 0, 1, -.05, 3, '#b5bdb2'), pair(.13, 1.7, .5, 1.7), door(.235, white, .3), pair(.43, 1.05, 1.05, 1), pair(.62, 1.05, 1.05, 1), door(.8, white, .3), pair(.9, 1.7, .5, 1.7), overhead(.43, 2.5, 1.9), overhead(.62, 2.5, 1.9), ...[[.2, .32], [.74, .86]].map(([a, b]) => porch(a, b, 1.5, 'none', 0, { railing: true, colour: '#8f8a80', deckColour: '#a39d92', stepAt: .5 })), sash(.3, .8, null, 1, 1, 'left'), pair(.75, 1.6, .9, 1.2, 'left')],
  }, 5233],
]);
P = lot(-707.51, 1712.32, 3.1748, 224.951, 224.94, 36.25);
picture(5178, 'Jackson Street', [-691.05, 1750.25], [], [
  // White house in deep shade: low front gables, black shutters, a railed ramp at the right.
  [445418196, { wall: 'siding', wallColour: '#e3e6ea', roofColour: '#8b857f', trim, shutters: '#2c2d33', porch: 'recessed', porchPosts: trim }, { parts: [P(-5.3, 5.3, -5.7, 5.6, 3, 5, 'gable', 'v')] }],
]);

// ================================================= Locust Street, south of the square

// Welding supply board in two blues, and the racks of gas bottles under the open dock roof.
function weldingYard(L) {
  const f = wall(L.world(3.45, 12.5), L.world(9.95, 12.5)), g = group({ near: true });
  g.box(f, 0, 1.75, f.L, 1.05, .14, .14, '#1d2f6b', 'PLAIN').quad(f, .06, 1.81, f.L / 2 - .1, .93, .15, '#1f4fae').quad(f, f.L / 2 - .02, 1.81, f.L / 2 - .04, .93, .15, '#2f78cf');
  g.label(f, .55, 1.93, 2.1, .7, .16, 'Linde', '#f3f5f8').label(f, 3.7, 2.3, 1.7, .3, .16, 'Welding Gas &', '#e6eef8').label(f, 3.7, 1.92, 2.4, .3, .16, 'Equipment Center', '#e6eef8');
  g.box(f, 3, .1, 1.3, 1.75, .85, .8, '#e9ebec', 'PLAIN').quad(f, 3.12, .3, 1.06, 1.35, .86, '#c3ccd6');
  const r = group({ near: true, at: L.world(-6.5, 9) });
  for (const v of [5, 8.5, 12]) for (let i = 0; i < 6; i++) { const [x, z] = L.world(-9.4 + i * 1.1, v); r.post(x, z, .5, 0, 1.5, ['#8d9399', '#7d4a3a', '#a9aeb2', '#5f6a78'][(i + v | 0) % 4], 'PLAIN'); }
  return [g.data(), r.data()];
}
P = lot(276.99, 2094.59, 4.714, 239.434, 239.22, 25.75);
picture(5179, 'Locust Street', [244.35, 2118.02], [
  // Linde welding supply: pale blue-grey ribbed steel under a low gable, a brick entry panel, the two-tone blue board, an
  // ice chest, and an open dock of bottle racks at the north end.
  [694583175, {
    kind: 'commercial', from: 'house', parts: [P(-2.9, 10.2, -14.2, 12.4, 3.45, 4.1, 'gable', 'v'), P(-10.2, -2.8, .8, 14.1, 2.95, 3.15, 'flat', 'u', open('#5b5a58', 3, .16))], style: steel('#bac7d1', '#c9ced2', '#7f8a94'), fit: { ...inside(base(.2)), ...shop, streetDetails: weldingYard(P) }, driveway: { ...P.drive(2, 13, 14), material: 'asphalt' },
    add: [boards('front', .36, .625, -.05, 2.5, '#9a6350', 'brick'), glass('front', .42, 1.3, 1.05, 1.1, '#3a3b40', [2, 1]), { kind: 'door', u: .515, face: 'front', colour: '#4a4c50', w: 1, h: 2.2, glass: true }, { ...drain(.3, 'right') }, { ...drain(.985) }],
    planting: [bush(.95, 1.6, 1, '#5f8a35', 5)],
  }, 4855],
]);
P = lot(226.14, 2093.56, 1.572, 238.64, 238.41, 18.5);
picture(5181, 'Locust Street', [244.35, 2118.02], [
  // Cream ribbed steel shop, white roof, brown trim: two low white doors, one tall one, a glazed and a plain man door
  // along the gravel yard.
  [743002280, {
    kind: 'industrial', from: 'house', parts: [P(-3.5, 3.5, -9.8, 9.8, 3.9, 5.1, 'gable', 'v')], style: steel('#d9d3c4', '#eceded', '#6d5348'), fit: { ...inside(base(.1)), ...shop },
    add: [{ kind: 'door', u: .3, face: 'left', colour: '#e9e9e4', w: .95, h: 2.1, glass: true }, man(.37, 'left'), overhead(.55, 2.6, 2.3, 'left'), overhead(.725, 2.5, 2.3, 'left'), overhead(.905, 2.9, 3.3, 'left'), boards('front', .1, .32, 2.3, 3.1, '#dfe3e6', 'wood')],
  }],
]);


// ================================================= Webster Street

P = lot(410.28, 1623.32, 3.2353, 237.85, 237.96, 16.25);
Q = lot(394.34, 1664.87, 6.251, 237.954, 238, 18);
picture(5182, 'Webster Street', [406.41, 1643.2], [
  // White bungalow under a grey roof that runs out over the porch: white posts on brick piers, dark timber lattice and rails,
  // brick-sided steps, and one wide grey dormer with twin sashes.
  [145224621, {
    extra: { front: 3.2353 }, parts: [P(-5.6, 5.6, -6.4, 6.4, 3, 6.2, 'gable', 'u')], style: mainPorch(siding('#e3e3dd', '#8d8c89', trim)), fit: inside(P.raise(.5, '#8a5446', 'brick')), walk: P.walk(-.3, 7.6),
    add: [under(0, 1, 2.3, 4, { postWidth: .3, railing: [.0, .99], railPattern: 'lattice', railColour: '#5a4438', deckColour: '#a9a49a', skirt: 'lattice', skirtColour: '#6b5446', stepAt: .47, treadWidth: 1.6, postBase: { colour: '#8f4c3c', material: 'brick', width: .5, height: .95, toGrade: true } }),
      door(.47, '#2f2a2c', .8), pair(.2, 1.6, .7, 1.4), pair(.77, 1.6, .7, 1.4), { kind: 'dormer', face: 'front', pos: P.world(-.3, 3.6), style: 'gable', w: 2.4, wallHeight: 1.5, windowHeight: .85, windowWidth: 1.5, wallColour: '#a5a6a4', roofColour: '#8d8c89' }],
  }],
]);
picture(5183, 'Webster Street', [406.41, 1643.2], [
  // Two-storey lodge block of dark red brick: big shop windows under prism glass, a shared stone lintel over the glass door
  // and the boarded stair door, a little triangular date stone, five tall sashes above.
  [420451080, {
    kind: 'commercial', from: 'house', style: brick('#7f4038', '#5b5a5c', '#cfc6b6'), fit: { ...base(.12), ...shop },
    add: [glass('front', .25, 3.9, 1.65, 2.3, '#3f5a58', [2, 1]), glass('front', .25, 3.9, 4, .8, '#8d9a9c', [8, 1]), glass('front', .84, 2.9, 1.65, 2.3, '#3f5a58', [2, 1]), glass('front', .84, 2.9, 4, .8, '#8d9a9c', [6, 1]),
      { kind: 'door', u: .505, face: 'front', colour: '#e4e4de', w: 1, h: 2.35, glass: true }, boards('front', .463, .547, 2.5, 3.3, '#4a3b39', 'wood'), boards('front', .598, .672, .02, 3.3, '#eeeeea', 'metal'), boards('front', .45, .69, 3.35, 3.65, '#bdb09c', 'stucco'),
      boards('front', .07, .43, 1.45, 1.62, '#cbbfab', 'stucco'), boards('front', .7, .98, 1.45, 1.62, '#cbbfab', 'stucco'), boards('front', .07, .43, 4.85, 5.1, '#bdb09c', 'stucco'), boards('front', .7, .98, 4.85, 5.1, '#bdb09c', 'stucco'), boards('front', 0, 1, 5.72, 5.9, '#9c8478', 'stucco'),
      ...[.1, .3, .5, .7, .9].map(u => ({ ...sash(u, .95, null, 6, 2.1), frame: '#cfc6b6' }))],
  }],
], [
  // Low clapboard wing in the vines beside it.
  [772457374, { wall: 'siding', wallColour: '#e0e0d8', roofColour: '#5a5b5e', trim }, { kind: 'commercial', from: 'house' }],
]);

// ================================================= East Street

P = lot(1754.95, 1557.52, -1.5814, 225.59, 225.59, 18.5);
picture(5184, 'East Street', [1732.49, 1530.57], [
  // White garage, pale grey shingles, two white doors under the gable.
  [2256347202, {
    kind: 'garage', from: 'house', parts: [P(-3.4, 3.4, -4.9, 4.9, 2.55, 4, 'gable', 'v')], style: siding('#eeeeea', '#a9abae', trim), fit: { ...inside(base(.08)), ...shop }, driveway: P.drive(0, 4.9, 6),
    add: [overhead(.275, 2.4, 2.05, 'front', '#f0f0ec', { panels: [1, 8] }), overhead(.725, 2.4, 2.05, 'front', '#f0f0ec', { panels: [1, 8] })],
  }],
]);
picture(5185, 'East Street', [1732.49, 1530.57], [], [
  // White house behind the trees, dark roof.
  [2460852921, { wall: 'siding', wallColour: '#e6e6e0', roofColour: '#66676b', trim }],
]);
P = lot(1706.34, 1539.76, 1.5602, 227.61, 227.61, 25);
picture(5186, 'East Street', [1732.49, 1530.57], [
  // White boarded cottage, blue-grey steel hip roof, brown board shutters, a cedar-shingled porch gable on thin white posts
  // over a dark deck.
  [2377032825, {
    parts: [P(-6.2, 6.2, -4, 4, 3, 4, 'hip', 'u')], style: steelRoof(siding('#e9ebee', '#717c90', trim)), fit: inside(P.raise(.3, '#a3a29d', 'block')),
    add: [porch(.265, .53, 1.7, 'gable', 2, { postWidth: .11, colour: trim, postTrim: false, roofRise: 1, roofTieIn: true, gableFill: true, gableColour: '#8a5f4c', gableMaterial: 'shingle', roofOnly: true, eave: 2.75, datum: 227.61 }), porch(.28, .585, 1.7, 'none', 0, { deckColour: '#3d4049', skirtColour: '#3d4049', stepSide: 'left' }),
      shut(pair(.195, 1.35, .75, 1.35), '#6a4132'), { ...door(.465, '#eef0f2', .4), glass: true }, shut(sash(.725, .85, null, .8, 1.25), '#6a4132')],
  }, 5185],
], [
  // Slate-blue barn with a faded red and white steel roof.
  [2455167162, { wall: 'metal', wallColour: '#5f7085', roofColour: '#c78f85', trim: '#4d5a6b' }, { kind: 'shed', from: 'house' }],
]);

// ================================================= Graves Street

P = lot(124.9, 3300.07, 4.707, 223.457, 223.43, 20.5);
picture(5187, 'Graves Street', [102.19, 3272.8], [
  // Grey steel shop with a black skirt: one white roll-up door in the gable, a white man door, wide concrete yard.
  [384480960, {
    kind: 'industrial', from: 'house', parts: [P(-9.8, 9.8, -8.7, 8.7, 5.1, 8.2, 'gable', 'v')], style: steel('#bcbcbd', '#c3c6ca', '#77787c'), fit: { ...inside(base(.1)), ...shop }, driveway: P.drive(-1, 8.7, 14),
    add: [...['front', 'left', 'right', 'back'].map(f => boards(f, 0, 1, -.05, 1.05, '#4a4a53', 'metal', { projection: .03 })), overhead(.475, 3.9, 4.2, 'front', '#eeeeec', { panels: [1, 9] }), boards('front', .578, .598, .02, 4.2, '#3b3a3e', 'metal'), man(.79), drain(.03)],
  }],
]);
picture(5188, 'Graves Street', [102.19, 3272.8], [], [
  // Lee Machine Shop: tan ribbed steel shop, long low wing under a white roof, plain grey steel bay at the north end.
  [615239977, { wall: 'metal', wallColour: '#d3ac6f', roofColour: '#e6e6e2', trim: '#8a6a45' }, { kind: 'industrial', from: 'house' }],
]);
P = lot(80.87, 3234.28, 1.569, 225.39, 225.03, 16.5);
picture(5189, 'Graves Street', [102.19, 3272.8], [
  // White vinyl ranch on a block base, warm grey shingles, dark shutters, a white railed landing with side steps, cone
  // evergreens along the blank end.
  [676983220, {
    parts: [P(-9, 9, -5.3, 5.3, 3.05, 5.2, 'gable', 'u')], style: siding('#e9eaec', '#9a908a', trim), fit: inside(P.raise(.65, '#b3b1ab', 'block')),
    add: [shut(sash(.08, .95, null, .55, 1.6), '#54575c'), { ...door(.23, '#e6e8ea', .5), glass: true }, shut(pair(.4, 1.8, .6, 1.5), '#54575c'), shut(sash(.578, .9, null, .7, 1.4), '#54575c'), shut(sash(.726, .9, null, .7, 1.4), '#54575c'), shut(sash(.94, .8, null, 1.1, .9), '#54575c'),
      porch(.17, .31, 1.6, 'none', 0, { railing: true, colour: trim, railColour: trim, deckColour: '#cfcac0', skirt: 'lattice', skirtColour: trim, stepSide: 'right', stepRails: true })],
    planting: [bush(.12, 1.6, 1.1, '#5d7a3a', 1), bush(.62, 1, .8, '#5d7a3a', 1), bush(.93, 1.4, 1, '#4a6632', 1), ...[.2, .8].map(u => shrub(u, 1.2, 1.9, 'left', '#55713a')), shrub(.5, 1.7, 1.3, 'left', '#8f4a5e')],
  }],
]);

// ================================================= South Brunswick Street, by the mill

P = lot(826.05, 2402.32, 5.3678, 232.746, 232.56, 13.75);
picture(5190, 'South Brunswick Street', [808.75, 2382.57], [
  // Little flat-roofed store of dark red block, tan slats along the top of its north wall.
  [874833649, {
    kind: 'shed', from: 'garage', extra: { front: 5.3678 }, parts: [P(-2.05, 2.05, -5.9, 5.9, 2.5, 2.55, 'flat', 'u')], style: brick('#7a4840', '#a9aeab', '#a9aeab'), fit: { ...inside(base(.05)), ...shop },
    add: Array.from({ length: 9 }, (_, i) => boards('left', .3 + i * .075, .33 + i * .075, 1.35, 2.35, '#cbb68c', 'wood')),
  }],
]);
P = lot(786.99, 2411.2, 1.567, 233.568, 233.75, 18.25);
Q = lot(744.22, 2393.89, 1.567, 233.701, 233.56, 0);
S = lot(773.09, 2382.76, 1.6034, 233.29, 233.36, 32);
// The upright white tank in front of the block shed.
function tank(L, u, v, r, h, colour) {
  const g = group({ near: true, at: L.world(u, v) }), n = 10, ring = Array.from({ length: n }, (_, i) => L.world(u + r * Math.cos(i * 2 * Math.PI / n), v - r * Math.sin(i * 2 * Math.PI / n)));
  ring.forEach((p, i) => { const f = wall(p, ring[(i + 1) % n]); g.quad(f, 0, 0, f.L, h, 0, colour, 'PLAIN'); });
  return g.data();
}
picture(5191, 'South Brunswick Street', [808.75, 2382.57], [
  // Long white steel store under a rust-streaked roof, no openings on the yard.
  [143177674, { parts: [P(-12.1, 12.1, -9.7, 9.6, 3.7, 6.1, 'gable', 'u')], style: steel('#dcdddb', '#b98d76', '#b9bab8'), fit: { ...inside(P.raise(.2, '#8b8378', 'concrete')), ...shop }, add: [...[-5, 5].map(u => P.chimney(u, .6, 6.8, '#4d4b4a', .4, .4, 'block'))] }],
  // Grey block shed, rusty steel roof, one boarded door, vent holes, an upright tank in front.
  [880313428, {
    kind: 'shed', from: 'house', extra: { front: 1.6034 }, parts: [S(-5.5, 5.5, -5.3, 5.4, 2.9, 4.6, 'gable', 'u')], style: { ...steelRoof({ wall: 'block', wallColour: '#938a7c', roofColour: '#87574a', trim: '#5b4038' }), condition: 'worn' }, fit: { ...inside(base(.05)), ...shop, streetDetails: [tank(S, 2.7, 7.1, 1.15, 2.6, '#e2dfd6')] },
    add: [boards('front', .43, .61, .02, 1.95, '#a29079', 'wood'), ...[.1, .25].flatMap(u => [1.45, 1.65].map(y => boards('front', u - .035, u + .035, y, y + .12, '#3d3833', 'wood')))],
  }],
], [
  // Mill store: green steel walls under a tall white roof.
  [441043280, { wall: 'metal', wallColour: '#47a070', roofColour: '#eeeeec', trim: '#d9dad6' }, { parts: [Q(-13.3, 17.1, 3.7, 22, 4.1, 9.7, 'gable', 'u'), Q(-17.2, -13.3, 3.7, 17, 4.1, 8.2, 'gable', 'u'), Q(-5.8, 17.1, -17, 3.8, 5.3, 7.8, 'gable', 'v'), Q(-2.4, 17.1, -22, -16.9, 5.3, 7.8, 'gable', 'v')] }],
]);

// ================================================= Maple Street

empty(281333977, 5192, 'seen', [730.9, 923.2]);
P = lot(665.65, 914.23, 1.571, 244.49, 244.43, 30.25);
picture(5193, 'Maple Street', [700.18, 914.19], [], [
  // White-sided ranch behind the maple, pale steel carport on white posts at its south end.
  [53191747, { wall: 'siding', wallColour: '#e6e7e4', roofColour: '#98a19e', trim }, { parts: [P(-7.8, 7.8, -4.5, 6.3, 3.1, 5.3, 'gable', 'u'), P(-7.8, -2.9, -11.3, -4.4, 3.1, 4.3, 'gable', 'v'), P(-7.8, -4.1, 6.2, 11.3, 2.45, 2.95, 'gable', 'v', { ...open(trim, 1), roofColour: '#b7bdb8' })] }],
]);
empty(722394886, 5193, 'seen', [667.8, 932.4]);
picture(5194, 'Maple Street', [700.18, 914.19], [], [
  // Red-brown brick house with a tall chimney.
  [585621607, { wall: 'brick', wallColour: '#96604d', roofColour: '#9d9c9a', trim, chimney: 'side' }],
]);

export const dec21cRoute5Pass = photoPass({ name: 'Route 5 homes (round five)', homes, light, gone });
