// Round five: buildings along capture route 14, matched to the 2026 street pictures, one by one.
import { photoPass, siding, brick, steelRoof, base, lights, grid, overhead, man, vent, gableLight, shrub, wainscot, at, sash, door,
  drain, porch, bush, bed, fence } from './photo-kit.js';
import { group, frame as wall } from './north-washington-fronts.js';
import { bin, binRings, ring } from './dec21-south-photo-scenes.js';
import { lot, cover, cooler, louvre, along, level } from './dec21c-route11-photo-homes.js';
import { white, trim, none, plain, doors, triple, pair, three, glass, shut, framed, on, boards, under, mainPorch, peak, stoop, iron, shop, inside, open, rooms, roofed, steel, front, side, disc, peakFace } from './dec21c-route6-photo-homes.js';

const homes = [], light = [], gone = [];
// One picture: full rows are [id, row], light rows [id, style, extra]. `views` adds other pictures of the same building.
function picture(photo, street, camera, full = [], far = []) {
  for (const [id, row, ...views] of full) homes.push([id, { street, camera, views: [photo, ...views], ...row, style: { condition: 'good', garage: none, ...row.style } }]);
  for (const [id, style, extra, ...views] of far) light.push([id, { street, camera, views: [photo, ...views], ...extra, style: { ...plain, ...style } }]);
}
// A lot the picture shows empty.
const empty = (id, photo, seen, at) => gone.push([id, { views: [photo], seen, at }]);
let P, Q, S, U, V, W, X;
const hedge = (u, w, h, out = 1.2, colour = '#3b5230') => ({ kind: 'hedge', u, w, h, out, colour });
// Upper half of a barn-shaped shop front over a flat lower storey: lap end walls with two raised blocks each, steep shingled slopes
// and a flat deck between them, drawn near and far. a and b: the walls' ends; v1 the street wall and v0 the back one.
function barnRoof(L, a, b, v1, v0) {
  const f = wall(L.world(a, v1), L.world(b, v1)), back = wall(L.world(b, v0), L.world(a, v0)), w = b - a, d = v1 - v0, g = group({ at: L.world((a + b) / 2, v1) }), lap = '#dfe3e5', top = '#54575c';
  const r = [(f.p(1, 0, 0)[0] - f.p(0, 0, 0)[0]), (f.p(1, 0, 0)[2] - f.p(0, 0, 0)[2])], end = q => g.face([q.p(.35, 3.4, .02), q.p(w - .35, 3.4, .02), q.p(w - 2.95, 6.05, .02), q.p(2.55, 6.05, .02)], lap, 'SIDING', q.n);
  end(f); end(back);
  g.face([f.p(.35, 3.4, 0), f.p(2.55, 6.05, 0), f.p(2.55, 6.05, -d), f.p(.35, 3.4, -d)], top, 'SHINGLE', [-r[0] * .77, .64, -r[1] * .77]).face([f.p(w - .35, 3.4, 0), f.p(w - 2.95, 6.05, 0), f.p(w - 2.95, 6.05, -d), f.p(w - .35, 3.4, -d)], top, 'SHINGLE', [r[0] * .77, .64, r[1] * .77]);
  g.face([f.p(2.55, 6.05, 0), f.p(w - 2.95, 6.05, 0), f.p(w - 2.95, 6.05, -d), f.p(2.55, 6.05, -d)], top, 'SHINGLE', [0, 1, 0]);
  for (const u of [2.55, w - 4.25]) g.box(f, u, 6, 1.28, .72, .04, .7, lap, 'SIDING', { back: true });
  return g.data();
}
// A square glazed cupola with a low pyramid roof at u, v; y0: the height of the main ridge under it; k: its size.
function cupola(L, u, v, y0, k = 1, wallColour = '#e9e6da', top = '#94796a') {
  const g = group({ at: L.world(u, v) }), sq = r => [[u - r, v + r], [u + r, v + r], [u + r, v - r], [u - r, v - r]].map(p => L.world(...p)), a = 1.15 * k, e = 1.5 * k, faces = [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]];
  g.prism(sq(1.3 * k), y0 - .7, y0 + .45 * k, wallColour, 'PLAIN'); g.prism(sq(a), y0 + .45 * k, y0 + 1.6 * k, wallColour, 'PLAIN');
  for (const [p, q, r, t] of faces) {
    const f = wall(L.world(u + p * a, v + q * a), L.world(u + r * a, v + t * a)), o = wall(L.world(u + p * e, v + q * e), L.world(u + r * e, v + t * e));
    for (const x of [.25, 1.25]) g.quad(f, x * k, y0 + .65 * k, .8 * k, .8 * k, .02, '#5d7280', 'GLASS');
    g.face([o.p(0, y0 + 1.6 * k, 0), o.p(2 * e, y0 + 1.6 * k, 0), o.p(e, y0 + 2.6 * k, -e)], top, 'SHINGLE', [o.n[0] * .55, .83, o.n[2] * .55]);
  }
  return g.data();
}


// A small barn-roofed shed drawn whole, to its measured profile: the general roof hangs over so far that on slopes this steep it covers half the
// wall. [run, knee]: where the slope breaks, as parts of half the width and of the rise. The ridge runs back from the front, or along it ('u').
// walls, roof, foot: [colour, material]; trim: the colour of the corners; the rest are pieces seen close by.
function barnShed(L, u0, u1, v0, v1, eave, ridge, [run, knee], { walls, roof, foot, trim: edge, along = 'v' }, ...pieces) {
  const flip = along === 'u', [a, b, d] = flip ? [L.world(u1, v1), L.world(u1, v0), u1 - u0] : [L.world(u0, v1), L.world(u1, v1), v1 - v0];
  const f = wall(a, b), g = group({ at: L.world((u0 + u1) / 2, (v0 + v1) / 2) }), w = flip ? v1 - v0 : u1 - u0, half = w / 2, x = run * half, y = eave + knee * (ridge - eave), o = .09, drop = o * (y - eave) / x;
  const r = [0, 2].map(i => f.p(1, 0, 0)[i] - f.p(0, 0, 0)[i]), slope = (p, q) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / l, Math.abs(q[0] - p[0]) / l], s = Math.sign(q[0] - p[0]);
    g.face([f.p(...p, o), f.p(...q, o), f.p(...q, -d - o), f.p(...p, -d - o)], roof[0], roof[1], [r[0] * n[0] * s, n[1], r[1] * n[0] * s]);
  };
  for (const out of [0, -d]) {
    const n = out ? f.n.map(c => -c) : f.n, end = (points, paint, k = 0) => g.face(points.map(([u, h]) => f.p(u, h, out + (out ? -k : k))), ...paint, n);
    end([[0, .12], [w, .12], [w, eave], [w - x, y], [half, ridge], [x, y], [0, eave]], walls); end([[0, -.5], [w, -.5], [w, .12], [0, .12]], foot);
  }
  for (const [u, s] of [[0, -1], [w, 1]]) for (const [y0, y1, paint] of [[-.5, .12, foot], [.12, eave, walls]]) g.face([f.p(u, y0, 0), f.p(u, y0, -d), f.p(u, y1, -d), f.p(u, y1, 0)], ...paint, [r[0] * s, 0, r[1] * s]);
  slope([-o, eave - drop], [x, y]); slope([x, y], [half, ridge]); slope([w + o, eave - drop], [w - x, y]); slope([w - x, y], [half, ridge]);
  const near = group({ near: true, at: L.world((u0 + u1) / 2, (v0 + v1) / 2) });
  if (edge) for (const [u, v] of [[u0, v0], [u0, v1], [u1, v0], [u1, v1]]) { const [px, pz] = L.world(u, v); near.post(px, pz, .13, .1, eave - .03, edge, 'WOOD'); }
  return { industrialSite: { district: 'street-view', model: 'barn-shed', floorAt: L.world(0, 0), step: 0, groups: [g.data(), near.data(), ...pieces] } };
}

// Buildings the map lacks, each beside a mapped one: [the neighbour's id, the building, scan returns of it that had been taken for trees].
const missing = [];
// Steel building behind Wilson Street, put up after 2020: cream ribbed walls over a dark red foot, brown edges and roof (5778 and the
// aerial picture), and a concrete yard to Clay Street in front of its north end.
P = lot(-313.4, 1869.2, 1.5708, 233.8, 233.8, 30);
missing.push([606508278, { id: -2114001, kind: 'garage', name: '', height: 5.2, ridge: 6.9, roof: 'gable', storeys: 1, front: 1.5708, ...P.outline([-7.2, -4.8], [7.2, -4.8], [7.2, 4.8], [-7.2, 4.8]) }, [[-314.5, 1875.5, 20.2731, 8, 0]]]);
picture(5778, 'Wilson Street', [-275.02, 1886.92], [
  [-2114001, {
    parts: [P(-7.2, 7.2, -4.8, 4.8, 5.2, 6.9, 'gable', 'u')], style: steel('#d3cdb4', '#94675e', '#6b463c'), fit: { ...inside(base(.12)), ...shop }, driveway: { path: [P.world(7.2, .6), P.world(15, .6), P.world(24, .6)], widths: [8, 8, 8], material: 'concrete' },
    add: [...['front', 'back', 'left', 'right'].map(f => wainscot(f, 0, 1, 1.05, '#7d473d', 'metal')), glass('front', .25, .7, 1.1, 1.3, '#eceae4', [1, 2]), glass('left', .7, .5, 1.4, .95, '#eceae4'), overhead(.5, 3.7, 3.7, 'right', '#e6e2d3')],
  }],
]);
// Concrete stave silo at the east end of the big barn on Liv 228, 22 m high under a steel dome (5787, the aerial picture and three scan
// returns): steel hoops all the way up and the covered chute on its north-east side.
function staveSilo() {
  const c = [-1020.9, -2626.5], r = 3.5, eave = 20.1, top = 22.5, near = group({ near: true }), far = group({ far: true });
  const dome = (g, n, steps) => {
    const at = (k, i) => { const t = k / steps * Math.PI / 2, [x, z] = ring(c, r * Math.cos(t) + .06, n)[i % n]; return [x, eave + (top - eave) * Math.sin(t), z]; };
    for (let k = 0; k < steps; k++) for (let i = 0; i < n; i++) {
      const p = [at(k, i), at(k, i + 1), at(k + 1, i + 1), ...(k + 1 < steps ? [at(k + 1, i)] : [])], m = [(p[0][0] + p[1][0]) / 2 - c[0], 3 * Math.tan((k + .5) / steps * Math.PI / 2), (p[0][2] + p[1][2]) / 2 - c[1]]; g.face(p, '#b4b6b0', 'METAL', m);
    }
  };
  near.walls(ring(c, r, 18), -.5, eave, '#8d8578', 'CONCRETE'); far.walls(ring(c, r, 8), -.5, eave, '#857d71', 'CONCRETE'); dome(near, 18, 4); dome(far, 8, 2);
  binRings(near, c, r, Array.from({ length: 14 }, (_, i) => 1 + 1.4 * i), '#5f5a52', 18);
  for (const [a, w, colour] of [[-.75, .62, '#6f7480'], [2.3, .3, '#7d776c']]) bin(near, [c[0] + Math.cos(a) * (r + w * .5), c[1] + Math.sin(a) * (r + w * .5)], w, eave - .2, eave + .7 * w, { wall: colour, roof: '#a5a8a5', n: 6, mat: 'METAL', from: -.4 });
  return { industrialSite: { district: 'street-view', model: 'farm-stave-silo', floorAt: c, step: 0, groups: [near.data(), far.data()] }, poly: ring(c, r, 14).map(p => p.map(v => +v.toFixed(2))) };
}
missing.push([88542186, { id: -2114002, kind: 'industrial', name: '', height: 20.1, ridge: 22.5, roof: 'cone', style: { source: 'seen', wall: 'concrete' }, fit: { streetReference: { street: 'Liv 237', camera: [-1085.72, -2661.12], views: [5787], maxDistance: 110 } }, ...staveSilo() },
  [[-1021.5, -2629.5, 20.4426, 2, 0], [-1021.5, -2623.5, 20.6692, 2, 0], [-1019.5, -2626.5, 20.5209, 2, 0]]]);
// The Toppan plant's west hall on Corporate Drive, which the map leaves out (5753, June 2026; the aerial picture for the plan, the scan for the
// roof): grey ribbed steel, a block that comes forward at the west end, a low link to the plant beside it, and six truck docks. The plant's own
// north wall (corporate-drive-photo-fits.js leaves it plain) gets its docks, entrance and name board here too, so the yard is drawn as one.
function plantHall() {
  const both = group(), near = group({ near: true }), far = group({ far: true }), X = [1436.1, 1482.2, 1511, 1515.4], Z = [2987.6, 3010.5, 3036, 3086.2], steelWall = '#b5b4a4', trimLine = '#d9d6ca', roof = '#a9b5b8', black = '#1f2226', low = -1.2;
  const eave = 8.66, dock = 9.15, ridge = 9.7, back = 8.58, link = 7.5, linkTop = 8.1;
  const north = wall([X[1], Z[0]], [X[0], Z[0]]), step = wall([X[1], Z[1]], [X[1], Z[0]]), docks = wall([X[3], Z[1]], [X[1], Z[1]]), west = wall([X[0], Z[0]], [X[0], Z[3]]), south = wall([X[0], Z[3]], [X[3], Z[3]]), run = X[3] - X[2];
  both.quad(north, 0, low, north.L, eave - low, 0, steelWall, 'METAL').quad(docks, run, low, docks.L - run, dock - low, 0, steelWall, 'METAL').quad(docks, 0, low, run, link - low, 0, steelWall, 'METAL');
  both.face([step.p(0, low, 0), step.p(step.L, low, 0), step.p(step.L, eave, 0), step.p(0, dock, 0)], steelWall, 'METAL', step.n);
  both.face([west.p(0, low, 0), west.p(west.L, low, 0), west.p(west.L, back, 0), west.p(Z[2] - Z[0], ridge, 0), west.p(0, eave, 0)], steelWall, 'METAL', west.n);
  both.quad(south, 0, low, X[2] - X[0], back - low, 0, steelWall, 'METAL').quad(south, X[2] - X[0], low, run, link - low, 0, steelWall, 'METAL');
  // The hall's east side where it stands over the link's roof.
  both.face([[X[2], link, Z[1]], [X[2], link, Z[3]], [X[2], back, Z[3]], [X[2], ridge, Z[2]], [X[2], dock, Z[1]]], steelWall, 'METAL', [1, 0, 0]);
  const slope = (x0, x1, z0, z1, y0, y1) => both.face([[x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]], roof, 'METALROOF', [0, 1, 0]);
  slope(X[0], X[1], Z[0], Z[1], eave, dock); slope(X[0], X[2], Z[1], Z[2], dock, ridge); slope(X[0], X[2], Z[2], Z[3], ridge, back); slope(X[2], X[3], Z[1], Z[2], link, linkTop); slope(X[2], X[3], Z[2], Z[3], linkTop, link);
  // Pale gutter lines, downpipes at the frames, and the stained foot of the wall.
  near.box(north, -.1, eave - .2, north.L + .2, .22, .12, .12, trimLine, 'METAL', { bottom: true }).box(docks, run, dock - .2, docks.L - run, .22, .12, .12, trimLine, 'METAL', { bottom: true }).box(docks, 0, link - .18, run, .2, .1, .1, trimLine, 'METAL', { bottom: true });
  for (const u of [.12, 7.9, 15.6, 23.3, 31, 38.6, north.L - .12]) near.box(north, u - .06, 0, .12, eave - .2, .1, .1, '#c6c3b6', 'METAL');
  for (const u of [run, 12.1, 21.8]) near.box(docks, u - .06, 0, .12, dock - .2, .1, .1, '#c6c3b6', 'METAL');
  near.quad(north, 0, low, north.L, .5 - low, .03, '#7d7c75', 'CONCRETE').box(north, 4.4, 5.9, .5, .25, .22, .2, '#e8e6dc', 'METAL', { bottom: true });
  // One truck dock centred on u: a black seal round a white door, its number plate and the rubber bumpers on the sill.
  const bay = (f, u, open) => {
    far.quad(f, u - 1.75, 1.3, 3.5, 3.5, .05, black).quad(f, u - 1.25, 1.5, 2.5, 2.6, .07, open ? '#2b2d2f' : '#e9e9e4');
    near.quad(f, u - 1.3, 1.45, 2.6, 2.75, .05, open ? '#2b2d2f' : '#ecece7', 'METAL').box(f, u - 1.8, 4.05, 3.6, .75, .6, .6, black, 'PLAIN', { bottom: true });
    for (const k of [-1.75, 1.3]) near.box(f, u + k, 1.35, .45, 2.75, .5, .5, black, 'PLAIN');
    near.box(f, u - 1.4, 1.1, 2.8, .32, .16, .16, '#8b8c88', 'CONCRETE'); for (const k of [-1.25, .85]) near.box(f, u + k, .75, .4, .6, .3, .3, black, 'PLAIN');
    if (!open) for (const y of [2.15, 2.85, 3.5]) near.quad(f, u - 1.3, y, 2.6, .03, .06, '#c9c9c3');
    near.quad(f, u + 2.05, 2.3, .3, .75, .05, '#4a4d4f');
  };
  for (const x of [1488.1, 1492.9, 1497.6, 1502.4, 1507.1, 1513.1]) bay(docks, X[3] - x);
  // The plant's north wall, east of the link: six more docks (the nearest stands open), the entrance hut, a door and the board.
  const plant = wall([1593.78, 3009.7], [1515.44, 3011.19]), at = x => 1593.78 - x;
  for (let i = 0; i < 6; i++) bay(plant, at(1536.7 + 5.5 * i), i === 0);
  near.box(plant, at(1527.1), 4.2, 4, .7, .6, .6, black, 'PLAIN', { bottom: true }).box(plant, at(1518.1), 4.35, 1.6, .95, .9, .9, '#4d6076', 'METAL', { bottom: true });
  both.box(plant, at(1529.2), -.4, 3.5, 4.4, 2.6, 2.6, '#e6e5de', 'METAL', { bottom: true }); near.box(plant, at(1529.5), 4, 4.1, .22, 2.95, 2.95, '#f1f0ea', 'METAL', { bottom: true }).quad(plant, at(1528.2), 2, .7, 1.2, 2.62, [0, 0, .2], 'GLASS');
  near.quad(plant, at(1533.4), 1.5, 1, 2.1, .05, '#eeede7', 'DOOR').box(plant, at(1533.6), .2, 1.4, 1.25, 1.1, 1.1, '#a9a8a1', 'CONCRETE').box(plant, at(1592.6), .2, 2.4, 3.4, .2, .2, '#2f78c4', 'METAL');
  both.box(plant, at(1521.7), 4.5, 3.1, 1.8, .1, .1, '#eef0f3', 'PLAIN'); near.label(plant, at(1521.45), 5.42, 2.6, .55, .12, 'TOPPAN', '#26418f');
  // Yellow stands that hold up the parked trailers' noses.
  for (const [x, z] of [[1486.5, 2996.8], [1490.8, 2997], [1496.3, 2997.3], [1501, 2997.9], [1506.2, 2997.9]]) near.post(x, z, .16, -.1, .95, '#d8b93c', 'METAL').post(x, z, .5, -.1, .1, '#8f4a38', 'METAL');
  const plan = [[X[0], Z[0]], [X[1], Z[0]], [X[1], Z[1]], [X[3], Z[1]], [X[3], Z[3]], [X[0], Z[3]]];
  return { industrialSite: { district: 'street-view', model: 'plant-west-hall', floorAt: [1498, 3006], step: 0, groups: [both.data(), near.data(), far.data()] }, poly: plan };
}
missing.push([199073868, { id: -2114006, kind: 'industrial', name: '', height: 9.2, ridge: 9.7, roof: 'gable', front: Math.PI, style: { source: 'seen', wall: 'metal', roofMaterial: 'metal' }, fit: { streetReference: { street: 'Corporate Drive', camera: [1474.25, 2952.72], views: [5753], maxDistance: 75 } }, ...plantHall() },
  [[1439.5, 3037.5, 6.3804, 3, 0], [1439.5, 3045.5, 6.2596, 3, 0], [1439.5, 3024.5, 6.0013, 3, 0], [1439.5, 3059.5, 5.8967, 3, 0], [1439.5, 3066.5, 5.7712, 2.5, 0], [1439.5, 2995.5, 5.4451, 4.4208, 0], [1439.5, 3075.5, 5.5181, 3, 0], [1439.5, 3083.5, 5.2852, 3, 0]]]);
// The school's red barn-shaped shed by the tennis courts (5801): shingled barn roof, white gable tops, a white roll-up door in the south end
// and black letters on the road side.
P = lot(1281.4, 377, 1.5708, 243.72, 243.72, 20);
missing.push([823001124, { id: -2114003, kind: 'shed', name: '', height: 1.7, ridge: 2.95, roof: 'gambrel', storeys: 1, front: 1.5708, ...P.outline([-2.45, -1.55], [2.45, -1.55], [2.45, 1.55], [-2.45, 1.55]) }, []]);
picture(5801, 'Litton Road', [1306.25, 385.62], [
  [-2114003, {
    style: { wall: 'wood', wallColour: '#c23a32', roofColour: '#a07c6c', trim: '#2f2c2c' },
    extra: barnShed(P, -2.45, 2.45, -1.55, 1.55, 1.7, 2.95, [.4, .74], { walls: ['#c23a32', 'WOOD'], roof: ['#a07c6c', 'SHINGLE'], foot: ['#b4352e', 'WOOD'], trim: '#2f2c2c', along: 'u' },
      front(P, -2.45, 2.45, 1.55, (g, f) => { g.label(f, 1.55, .5, 1.75, 1.15, .03, 'CHS', '#26211f', { drawLettering: (c, w, h) => { c.fillStyle = '#26211f'; c.textAlign = 'center'; c.font = `bold ${h * .5}px "Courier New", monospace`; for (const [t, x, y] of [['C', .18, .25], ['H', .5, .46], ['S', .82, .7]]) c.fillText(t, w * x, h * y); } }); }),
      side(P, 'left', -2.45, -1.55, 1.55, (g, f) => { g.box(f, .66, .02, 1.78, 2, .03, .03, '#2f2c2c').quad(f, .7, .04, 1.7, 1.92, .04, '#e9eae8', 'DOOR'); const cap = pts => g.face(pts.map(([u, y]) => f.p(u, y, .015)), '#eceae4', 'WOOD', f.n); cap([[.24, 2.06], [2.86, 2.06], [2.48, 2.62], [1.55, 2.92], [.62, 2.62]]); cap([[0, 1.5], [.66, 1.5], [.66, 2.06], [.24, 2.06], [0, 1.7]]); cap([[2.44, 1.5], [3.1, 1.5], [3.1, 1.7], [2.86, 2.06], [2.44, 2.06]]); })),
  }],
]);
// Two white steel garden sheds in a row past the trailer's garage, dark edges and flush double doors (5795).
const shedDoors = L => front(L, -1.4, 1.4, 2.2, (g, f) => { g.box(f, .68, .06, 1.44, 1.86, 0, .03, '#5f544c', 'PLAIN'); for (const u of [.73, 1.42]) g.box(f, u, .1, .65, 1.78, .03, .015, '#dfe2e2', 'METAL'); });
const gardenShed = (L, id) => missing.push([2426198247, { id, kind: 'shed', name: '', height: 2.1, ridge: 2.55, roof: 'gable', storeys: 1, front: 3.1196, ...L.outline([-1.4, -2.2], [1.4, -2.2], [1.4, 2.2], [-1.4, 2.2]) }, []]);
const gardenShedRow = L => ({ parts: [L(-1.4, 1.4, -2.2, 2.2, 2.1, 2.55, 'gable', 'v')], extra: { fit: { ...base(.06, '#d4d7d6'), ...shop, streetDetails: [shedDoors(L)] } } });
P = lot(1675.8, 1390.4, 3.1196, 226.3, 226.3, 30); Q = lot(1679.8, 1390.4, 3.1196, 226.3, 226.3, 30);
gardenShed(P, -2114004); gardenShed(Q, -2114005);
picture(5795, 'East Bridge Street', [1674.68, 1432.6], [], [
  [-2114004, steel('#e8eaea', '#d9dcdb', '#5f544c'), gardenShedRow(P)],
  [-2114005, steel('#e8eaea', '#d9dcdb', '#5f544c'), gardenShedRow(Q)],
]);

// ================================================= Three big sheds the map calls houses, south of the tracks

P = lot(-377.73, 3688.65, 1.5533, 212.56, 212.56, 20);
picture(1525, 'Gilbert Street', [-319.22, 3719.5], [
  // Long pale blue-grey ribbed-steel shed, dark trim on its east end wall, two dark windows there; white panels down the
  // south side with two steel doors, three white sash windows and a dark strip of clerestory. A lower wing at the back.
  [829285725, {
    extra: { front: 1.5533, workshop: undefined }, maxDistance: 60, parts: [P(.7, 13.6, -22.8, 22.9, 5.1, 7.2, 'gable', 'v'), P(-13.9, .7, -22.6, -2.7, 3, 4.5, 'gable', 'u')], style: steel('#c6ced6', '#d3d8dc', '#454b52'),
    fit: { ...inside(base(.4)), ...shop, streetDetails: [side(P, 'left', .68, -2.7, 22.9, (g, f) => {
      for (const u of [12.5, 23.9]) { g.box(f, u - .06, .35, 1.12, 2.2, .05, .06, '#9aa1a8', 'PLAIN'); g.box(f, u, .38, 1, 2.1, .08, .05, '#d9dde0', 'PLAIN'); }
      for (const u of [15.3, 18.1, 21.1]) { g.box(f, u - .07, 1.78, .94, 1.6, .05, .06, '#eeeeea', 'PLAIN'); for (const y of [1.85, 2.62]) g.box(f, u, y, .8, .69, .07, .04, '#39444d', 'GLASS'); }
      g.box(f, .2, 4.2, 3.7, .7, .04, .05, '#54483f', 'PLAIN');
    })] },
    add: [.686, .87].map(u => glass('front', u, 1.7, 1.35, 1.35, '#e2e4e3', [2, 1])),
  }],
]);
P = lot(81.28, 3864.15, 6.2527, 212.41, 212.41, 20);
picture(5728, 'Graves Street', [105.85, 3789.5], [
  // Flat-roofed dark red brick warehouse behind the truck stop's sign: a blank north wall with one white-framed opening and
  // a small boarded one, wide dark doors between white posts at the near end of the east side, two roof fans at the front.
  [759264141, {
    extra: { front: 6.2527, workshop: undefined }, maxDistance: 60, parts: [P(-11.8, 11.8, -21.1, 21.1, 6.3, 6.3, 'flat', 'u')], style: brick('#8c4637', '#8b8478', '#7a4a3e'), fit: { ...inside(base(.15)), ...shop },
    add: [glass('front', .754, 1.9, .7, 1.5, '#d8d8d2', [2, 1]), glass('front', .559, .9, .8, 1.1, '#6d4a40'), overhead(.908, 3.6, 3.5, 'left', '#4a4744'), overhead(.799, 3.6, 3.5, 'left', '#4a4744'), ...[.855, .955, .751].map(u => boards('left', u - .004, u + .004, 0, 3.7, '#e4e4de', 'metal', { projection: .1 }))],
  }],
]);


// ================================================= The west and north edges, Springhill Road and North Washington Street

P = lot(-782.35, -1234.9, 4.763, 225.56, 225.56, 20);
picture(5709, 'Liv 237', [-820.28, -1206.35], [
  // Tan board-sided house on a red-brown brick base under low brown hip roofs: a lower wing toward the road with shuttered
  // windows, and the taller part set back behind it with the door, a railed landing and steps, and a wide window.
  [26, {
    extra: { ...P.outline([-3.3, -8.2], [1, -8.2], [1, 5.2], [1.9, 5.2], [1.9, 12], [-3.3, 12]) }, parts: [P(-3.3, 1.9, 5.1, 12, 2.95, 3.6, 'hip', 'v'), P(-3.3, 1, -8.2, 5.15, 3.5, 4.15, 'hip', 'v')], style: { ...siding('#aea78e', '#94897a', '#8f8772'), wall: 'wood' },
    fit: { ...inside(base(.75, '#9b5a47', 'brick')), streetDetails: [side(P, 'right', 1, -1.6, 3.3, (g, f) => {
      g.box(f, 0, 0, 1.7, .78, 1.3, 1.3, '#8b8273', 'WOOD'); for (let i = 0; i < 4; i++) g.box(f, 1.7 + i * .34, 0, .34, .62 - i * .16, 1.3, 1.3, '#a9a294', 'CONCRETE');
      for (const d of [.06, 1.28]) { g.box(f, .02, .78, .07, .95, d, .07, '#3a3733', 'PLAIN'); g.face([f.p(1.7, 1.66, d), f.p(3.2, .95, d), f.p(3.2, 1.02, d), f.p(1.7, 1.73, d)], '#d8d6cd', 'PLAIN', f.n); }
    })] },
    add: [shut(sash(.375, .75, null, .95, 1), '#98906f'), shut(sash(.012, .45, null, .95, 1, 'right'), '#98906f'), shut(sash(.121, .45, null, .95, .9, 'right'), '#98906f'), sash(.161, .3, null, 1.1, .5, 'right'), { ...drain(.3), face: 'right' }, shut({ ...sash(.319, .6, null, .95, .8, 'right') }, '#98906f'),
      { ...man(.48, 'right', '#4b4943', .85), wallAt: P.world(1, 2.3) }, { ...shut(three(.616, 1.9, .85, 1.1, 'right'), '#98906f'), wallAt: P.world(1, -.45) }],
  }],
]);
P = lot(-934.6, -1497.7, 4.256, 238.46, 238.46, 30.25);
picture(5710, 'Liv 237', [-945.29, -1450.79], [
  // Long red-brown brick ranch under a brown hip roof, the yard falling away to the right: two garage doors at the left end, a
  // recessed brick entry, and at the low end a brick wall with two white windows over a pale block basement.
  [14, {
    extra: { ...P.outline([-11.9, -3.2], [11, -3.2], [11, 5.6], [-11.9, 5.6]) }, parts: [P(-11.9, 11, -3.2, 5.6, 4, 5.6, 'hip', 'u', roofed), ...rooms(P, 4, [-11.9, -3.2, -3.2, 5.6], [-3.2, 0, -3.2, 4], [0, 11, -3.2, 5.6])], style: brick('#8f5d47', '#8c7467', '#e6e2d8'),
    fit: inside(P.raise(1.2, '#d2cbb4', 'block')),
    add: [overhead(.153, 2.8, 2.15), overhead(.306, 2.6, 2.15, 'front', '#3c3a3a'), { ...door(.467, '#7c2f31', .4), wallAt: P.world(-1.2, 4) }, sash(.576, 1, null, .95, 1.3), sash(.764, 1, null, .95, 1.3), sash(.952, .85, null, .95, 1.3), sash(.398, .75, null, 1.15, 1.2, 'right'), sash(.824, .75, null, 1.15, 1.2, 'right'), drain(.996)],
    planting: [bush(.41, 3, .9, '#4b5a33', 1.6), bush(.878, 3, 1.3, '#475c31', 1.5), shrub(.273, 3.4, 1.4, 'right', '#5a4a38', 1.3), shrub(.909, 1.8, .9, 'right', '#48602f', 1.2)],
  }],
]);
P = lot(-724.05, 0.7, 1.548, 222.47, 222.47, 44.25);
picture(5712, 'Woodcrest Drive', [-679.75, -3.23], [
  // Two-storey grey house with red-brown brick fronts: a brick bay with a tall arched window, a recessed entry with an arched
  // light, a peaked grey bay with a taller arched window, and a brick garage gable in front of a wide grey one.
  [332, {
    extra: { ...P.outline([-11.3, -6.2], [-.4, -6.2], [-.4, -9.7], [8.6, -9.7], [8.6, 0], [11.2, 0], [11.2, 9.5], [7.55, 9.5], [7.55, 9.95], [.9, 9.95], [.9, 6], [-2.95, 6], [-2.95, 5], [-4.85, 5], [-4.85, 6.4], [-11.3, 6.4]) },
    parts: [P(-11.3, -4.85, -6.2, 5, 5.9, 9, 'gable', 'u'), P(-4.9, -2.95, -6.2, 5, 5.9, 9, 'gable', 'u'), P(-3, 1.25, -6.2, 5, 5.9, 9, 'gable', 'u'), P(1.2, 8.9, -6.2, 5, 5.9, 9, 'gable', 'u'), P(.9, 11.2, -.2, 9.5, 3.2, 8.1, 'gable', 'v', roofed), P(1.2, 7.55, 8.4, 9.95, 3.2, 6.45, 'gable', 'v'), P(-2.95, 1.3, 0, 6, 5.9, 8.2, 'gable', 'v'), P(-11.3, -4.85, 2, 6.4, 4.6, 7.2, 'gable', 'v'), ...rooms(P, 3.4, [.9, 7.55, 4.9, 8.5], [7.5, 11.2, -.2, 9.5]), P(-.4, 8.6, -9.7, -4, 3.2, 8.6, 'gable', 'v')],
    style: siding('#97928d', '#a59a8e', '#ece8de'),
    fit: { ...inside(base(.3)), streetDetails: [front(P, .9, 11.2, 9.5, peakFace(3.1, 8, '#97928d'), { near: false }), front(P, 1.2, 7.55, 9.95, (g, f) => { peakFace(3.2, 6.4, '#935a47', 'BRICK')(g, f); g.box(f, .3, 0, 5.5, 2.5, .07, .07, '#d9d0bd', 'STONE'); for (const u of [1, 4.6]) g.box(f, u, 3.35, .5, .28, .07, .04, '#ddd6c6', 'STONE'); }), front(P, -11.3, -4.85, 6.4, peakFace(4.6, 7.15, '#935a47', 'BRICK')),
      front(P, -4.85, -2.95, 5.02, (g, f) => { g.box(f, 0, 4.1, f.L, .28, .9, .9, '#ece8de'); g.box(f, .18, .3, 1.55, 3.3, .06, .06, '#ece8de'); })] },
    add: [boards('front', .556, .838, 0, 3.2, '#935a47', 'brick'), boards('front', 0, .287, 0, 4.6, '#935a47', 'brick'), { ...overhead(.689, 5, 2.15), wallAt: P.world(4.2, 9.95) }, { ...overhead(.9, 2.65, 2.15), wallAt: P.world(8.95, 9.5) }, { ...framed(sash(.696, 1.1, null, 3.85, 1.4), '#ddd6c6'), layout: 'double-vertical', gable: true, wallAt: P.world(4.35, 9.95) },
      { ...glass('front', .467, 1.55, 1.2, 3.9, '#ece8de', [3, 4]), style: 'arched', wallAt: P.world(-.8, 6) }, { ...glass('front', .151, 1.55, 1.45, 3.1, '#ddd6c6', [2, 4]), style: 'arched', wallAt: P.world(-7.9, 6.4) }, { ...door(.329, '#e4e2da', .3), wallAt: P.world(-3.9, 5) }, { ...glass('front', .329, 1.5, 2.3, .95, '#ece8de'), style: 'arched', wallAt: P.world(-3.9, 5) }],
    planting: [bush(.151, 4.4, 1.1, '#3c5230', 1.2), bush(.307, 1.8, 1.7, '#8aa83e', 1.9), bush(.476, 3, 1.4, '#8a4a3c', 1.8), bush(.467, 1.7, 2.2, '#33422d', .9), bush(.982, 1.8, 2.6, '#53713a', 1.3)],
  }],
]);
P = lot(-853.4, 504.95, .665, 219.67, 219.67, 27.75);
picture(5713, 'Old Highway 190', [-806.52, 508.26], [
  // Long single trailer in pale tan steel over white skirting, white roof, its end wall with one narrow window; tall clumps of
  // ornamental grass stand in a row across the yard.
  [548, {
    extra: { ...P.outline([-9.3, 0], [13.6, 0], [13.6, 4.8], [-9.3, 4.8]) }, parts: [P(-9.3, 13.6, 0, 4.8, 3.2, 3.85, 'gable', 'u')], style: steel('#d5d3c0', '#eceeed', '#dcdcd2'), fit: inside(base(.9, '#dfe2e3', 'metal')),
    add: [framed(sash(.155, .95, null, .85, 1.1), '#8d8f8b'), framed(sash(.317, .65, null, .5, 1.4), '#8d8f8b'), framed(sash(.566, .8, null, .65, .8), '#8d8f8b'), man(.679, 'front', '#8f938f', .8), framed(sash(.878, 1.2, null, .7, .8), '#8d8f8b'), framed(sash(.219, .4, null, .9, 1, 'left'), '#6d6f6b'), boards('front', 0, 1, .42, .5, '#b9c0c6', 'metal', { projection: .03 })],
    planting: [[-.4, 5.2], [1.9, 6.3], [4.3, 6.8], [6.4, 7.2], [8.2, 7.4]].map(([u, out]) => ({ ...bush(0, 1.9, 1.6, '#8fa45a', out), u: (u + 9.3) / 22.9 })),
  }],
]);
P = lot(-416.6, -1025.95, 6.261, 241.21, 241.21, 36.75);
picture(5714, 'Mohawk Road', [-401.93, -1066.39], [
  // Long low white lap stable under a white steel roof, open eaves; a dark door in the end wall, a tall gate of rough pales at the
  // corner and a low rack along the wall.
  [43, {
    extra: { ...P.outline([-12.7, -4.2], [14.5, -4.2], [14.5, 4.25], [-12.7, 4.25]) }, parts: [P(-12.7, 14.5, -4.2, 4.25, 2.65, 4, 'gable', 'u')], style: steelRoof(siding('#e9eae6', '#dfe2e3', '#e4e5e0')),
    fit: { ...inside(base(.25)), streetDetails: [front(P, -12.7, 14.5, 4.27, (g, f) => {
      for (let i = 0; i < 9; i++) g.box(f, .75 + i * .17, .1, .12, 1.7 + (i % 3) * .08, .35, .04, i % 2 ? '#8f897e' : '#7b766b', 'WOOD'); g.box(f, .7, .5, 1.6, .1, .32, .04, '#6f6a60', 'WOOD').box(f, .7, 1.4, 1.6, .1, .32, .04, '#6f6a60', 'WOOD');
      for (const y of [.62, 1.12]) g.box(f, 6.2, y, 6.3, .06, .3, .05, '#7d8180', 'METAL'); for (let i = 0; i < 13; i++) g.box(f, 6.2 + i * .52, .62, .04, .54, .3, .04, '#7d8180', 'METAL');
    })] },
    add: [boards('left', .426, .568, .1, 2.3, '#3a3a38', 'wood', { projection: .04 }), man(.636, 'front', '#e4e5e0')],
  }],
]);
P = lot(-565.7, 897.1, .555, 230.91, 230.91, 40.75);
picture(5716, 'Springhill Road', [-522.88, 878.41], [
  // Cream lap house on a slope under a brown roof: the left end taller with a wide dark window and two in its gable, a dark red
  // door where the walls meet, a three-part picture window, and a weathered deck with flaring rails on posts.
  [753, {
    extra: { front: .555, ...P.outline([-6.8, -3.3], [-1.9, -3.3], [-1.9, -5.3], [7, -5.3], [7, 5.3], [-1.9, 5.3], [-1.9, 5], [-6.8, 5]) }, parts: [P(-6.8, -1.85, -3.3, 4.75, 3.2, 4.95, 'gable', 'u'), P(-1.9, 7, -4.2, 5.3, 2.95, 4.35, 'gable', 'u')], style: siding('#e6e3d0', '#8a776c', '#e9e8de'),
    fit: { ...inside(P.raise(.45, '#a19c90', 'block')), streetDetails: [front(P, -6.3, -2.1, 4.8, (g, f) => {
      const c = '#8b7a5c'; g.box(f, .3, .42, 3.7, .16, 2.6, 2.6, c, 'WOOD', { bottom: true });
      for (const u of [.3, 1.5, 2.8, 3.9]) { g.box(f, u, -.4, .11, .85, 2.6, .11, c, 'WOOD', { back: true }); g.face([f.p(u, .55, 2.6), f.p(u + .11, .55, 2.6), f.p(u + (u < 1 ? -.35 : u > 3 ? .3 : 0) + .11, 1.6, 3), f.p(u + (u < 1 ? -.35 : u > 3 ? .3 : 0), 1.6, 3)], c, 'WOOD', f.n); }
      for (const [y, d] of [[.85, 2.75], [1.2, 2.88], [1.52, 3]]) g.box(f, -.05, y, 4.35, .1, d, .05, c, 'WOOD', { back: true });
      g.box(f, .2, 1.52, .06, .1, 3, 2.9, c, 'WOOD', { back: true }).box(f, 4, 1.52, .06, .1, 3, 2.9, c, 'WOOD', { back: true });
    })] },
    add: [{ ...glass('front', .149, 1.75, .95, 1.2, '#75706a', [2, 1]), wallAt: P.world(-4.75, 4.75) }, { ...man(.322, 'front', '#6d2a2c', .8), wallAt: P.world(-2.35, 4.75), coveredByPorch: true }, glass('front', .518, 1.25, .8, 1.3, '#f1f1ea'), sash(.446, .5, null, .8, 1.3), sash(.591, .5, null, .8, 1.3), sash(.848, .8, null, .8, 1.2), { ...sash(.405, .55, null, 1.05, .95, 'left'), wallAt: P.world(-6.8, -.5) }, { ...sash(.748, .7, null, 1.05, 1.05, 'left'), wallAt: P.world(-6.8, 2.85) }],
    planting: [bush(.681, 2.2, 1.8, '#8fae4f', 1.3)],
  }],
], [
  // Cream house with a bay window on the lane beside it.
  [769, siding('#dcc9a2', '#93847a', '#f0efe9')],
]);
P = lot(285.65, 382.9, 4.7, 226.33, 226.33, 13.25);
picture(5718, 'North Washington Street', [244.38, 390.44], [
  // Old drive-in turned trading post: pale lap over dark shop windows and brick, a barn-shaped false front with two raised
  // blocks and a rail between them, a round lamp and a long banner with a bison for barbed wire, Western and Indian art.
  [482, {
    from: 'commercial', parts: [P(-6, 5.5, -7.5, 7.5, 3.4, 3.4, 'flat', 'u')], style: { ...siding('#dfe3e5', '#54575c', '#eef0ef'), form: 'commercial' },
    fit: { ...inside(base(.1)), ...shop, noSign: true, streetDetails: [barnRoof(P, -6, 5.5, 7.52, -7.52), front(P, -6, 5.5, 7.56, (g, f) => {
      g.box(f, 0, 2.12, 11.5, .2, .06, .06, '#eef0ef'); for (let i = 0; i < 9; i++) g.box(f, 3.95 + i * .4, 6.1, .04, .55, -.05, .04, '#e4e6e6'); g.box(f, 3.8, 6.62, 3.4, .05, -.05, .05, '#e4e6e6'); disc(g, f, 7.2, 5.5, .32, .08, '#f2f3f0');
      g.box(f, 2.95, 3.95, 4.95, 1.15, .06, .05, '#f0f1ef').label(f, 3, 3.98, 4.85, 1.09, .08, 'BARB WIRE', '#b3403c', { drawLettering: (c, w, h) => {
        c.textAlign = 'left'; c.fillStyle = '#b3403c'; c.font = `bold ${h * .19}px Georgia, serif`; for (const [t, y] of [['• BARB WIRE •', .18], ['• WESTERN ART', .43], ['• INDIAN ART & ARTIFACTS', .68]]) c.fillText(t, w * .47, h * y, w * .52);
        c.strokeStyle = '#26262a'; c.lineWidth = h * .035; c.beginPath(); [[.03, .55], [.06, .3], [.16, .28], [.24, .12], [.32, .2], [.35, .3], [.38, .22], [.38, .36], [.43, .75], [.36, .76], [.34, .97], [.29, .74], [.22, .78], [.2, .92], [.14, .92], [.13, .7], [.06, .72], [.03, .55]].forEach(([x, y], i) => i ? c.lineTo(w * x, h * y) : c.moveTo(w * x, h * y)); c.stroke();
      } });
    }), side(P, 'right', 5.5, -7.5, 7.5, (g, f) => { g.box(f, 0, 0, 15, .1, 1.7, 1.7, '#cdbb98', 'CONCRETE').box(f, 0, 2.12, 15, .2, .06, .06, '#eef0ef'); })] },
    add: [wainscot('front', .039, .37, 1, '#7d4b3e'), wainscot('front', .591, .943, 1, '#7d4b3e'), glass('front', .204, 3.8, .92, 1.1, '#eef0ef', [2, 1]), glass('front', .765, 4.05, .92, 1.1, '#eef0ef', [2, 1]), glass('front', .409, .8, .05, 1.95, '#eef0ef', [1, 2]), { kind: 'door', face: 'front', u: .546, w: .92, h: 1.98, colour: '#d5d8d8', glass: true }, glass('right', .127, 1.6, .9, 1.1, '#eef0ef'), glass('right', .287, 1.6, .9, 1.1, '#eef0ef')],
  }],
]);

// ================================================= South of the tracks, Webster Street and the business route

P = lot(-47.62, 2824.03, 3.1222, 233.84, 233.84, 29.75);
picture(5725, 'Jameson Street', [-71.13, 2858.27], [
  // Weathered white board barn under a big tree, steep dark roof, its gable end to the yard: a low square opening hangs half shut.
  [183031846, {
    extra: { front: 3.1222, ...P.outline([-4.2, -4.4], [3.8, -4.4], [3.8, 5.7], [-4.2, 5.7]) }, parts: [P(-4.2, 3.8, -4.4, 5.7, 3.3, 7.4, 'gable', 'v')], style: { ...siding('#c9ced4', '#4a4f4d', '#d3d7d9', { condition: 'worn' }), wall: 'wood' }, fit: { ...inside(base(.1)), ...shop },
    add: [boards('front', .4, .575, 0, 1.5, '#4a4b48', 'wood', { projection: .02 }), boards('front', .547, .575, 0, 1.45, '#8d9296', 'wood', { projection: .05 }), boards('left', .139, .673, 0, 2.6, '#54544f', 'wood', { projection: .02 })],
  }],
]);
P = lot(1075.62, 1653.12, 4.7035, 237.68, 237.68, 20);
picture(5723, 'Webster Street', [1017.94, 1637.92], [
  // Long open-fronted shed across the tracks from the railroad office: rusty red tin roof on dark posts, the back boarded, and
  // the south end closed with dark boards.
  [167564247, {
    extra: { front: 4.7035, workshop: undefined }, maxDistance: 60, parts: [P(-30.3, 0, -4.8, 4.8, 4.4, 6, 'gable', 'u', open('#5a4c43', 6, .22)), P(0, 30.3, -4.8, 4.8, 4.4, 6, 'gable', 'u', open('#5a4c43', 6, .22)), ...rooms(P, 4.4, [23, 30.2, -4.7, 4.7], [-30.2, 23.1, -4.75, -3.8])], style: { ...steelRoof(siding('#6f6259', '#a2604f', '#6b4a41')), wall: 'wood' }, fit: { ...inside(base(.05)), ...shop }, add: [],
  }],
]);
P = lot(870.11, 2848.65, 4.704, 234.39, 234.39, 20);
picture(5727, 'South Brunswick Street', [807.11, 2866.78], [], [
  // Behind S&B Hinnen's building: slate-grey ribbed steel under a white roof edge.
  [717840910, { wall: 'metal', wallColour: '#838d95', roofColour: '#e6e7e5', trim: '#eceeec' }],
]);
P = lot(637.13, 3833.78, 6.262, 218.12, 218.12, 20);
picture(5731, 'US 36 Business', [668.1, 3772.59], [
  // Cream bank beside the hotel: grey stone to the sills, one big brown hip roof meeting under a white cupola, a gabled entry on
  // stone piers toward the road, and a drive-through roof behind.
  [339525867, {
    extra: { workshop: undefined }, maxDistance: 60, parts: [P(-10.1, 10.1, -3.2, 7.8, 3.4, 8, 'hip', 'u', roofed), P(-7.9, 8.75, -7.2, 12.4, 3.4, 8, 'hip', 'v', roofed), P(-3.4, 4.5, 11, 15.1, 3.4, 5.7, 'gable', 'v', roofed), P(-3.8, 4.5, -15.1, -7, 3.7, 6.1, 'gable', 'v', open('#d9d2bd', 1, .45)), ...rooms(P, 3.4, [-7.9, 8.75, 7.8, 12.4], [-10.1, 10.1, -3.2, 7.8], [-7.9, 8.75, -7.2, -3.2])], style: { ...siding('#e6dfc6', '#94796a', '#eceadf'), form: 'commercial' },
    fit: { ...inside(base(.2)), ...shop, noSign: true, streetDetails: [cupola(P, .3, 2, 7.75), front(P, -3.4, 4.5, 15.1, (g, f) => {
      for (const u of [.15, 7]) { g.box(f, u, 0, .75, 1.7, -.1, .75, '#a8a196', 'STONE', { back: true }); g.box(f, u + .1, 1.7, .55, 1.6, -.2, .55, '#8d8a86', 'STONE', { back: true }); }
      g.box(f, 0, 3.2, 7.9, .3, 0, .4, '#eceadf', 'PLAIN', { back: true }); peakFace(3.5, 5.6, '#e6dfc6')(g, f); g.box(f, 3, 4.1, 1.9, .5, .07, .05, '#8b7d72', 'PLAIN');
    })] },
    add: [...[['front', 0, 1], ['left', 0, 1], ['right', 0, 1], ['back', 0, 1]].map(([f, a, b]) => wainscot(f, a, b, 1, '#6f7076', 'stone')), ...[.158, .812].map(u => glass('front', u, 1.4, 1.15, 1.55, '#f1f0ea', [2, 2])), { kind: 'door', face: 'front', u: .52, w: 1.8, h: 2.1, colour: '#e6e6e0', glass: true, double: true }, glass('front', .52, 1.8, 2.2, .5, '#e6e6e0', [2, 1]), glass('front', .599, .8, .3, 2.4, '#4b4c50', [1, 2]), glass('left', .495, 1.4, 1.15, 1.55, '#f1f0ea', [2, 2]), glass('right', .505, 1.4, 1.15, 1.55, '#f1f0ea', [2, 2])],
    planting: [bush(.252, 2.6, .9, '#6d8f45', 1.3), bush(.797, 3, .9, '#6d8f45', 1.3)],
  }],
]);

// ================================================= Old Highway 190 and Route 190, west of town (the map's outlines stand a few metres east of the aerial and the photos)

P = lot(-1345.62, -367.34, 1.25, 228.39, 228.39, 36.5);
picture(5735, 'Old Highway 190', [-1306.01, -369.16], [
  // Pale grey lap ranch behind the maples: a white-railed porch step at the corner, a grey roof, and a garage wing toward the road
  // with a wide white door.
  [74055769, {
    extra: { front: 1.25, ...P.outline([-12, -10.5], [7.9, -10.5], [7.9, 0], [11.4, 0], [11.4, 9.3], [.5, 9.3], [.5, 0], [-12, 0]) }, parts: [P(-12, 7.9, -10.5, 0, 2.95, 5.6, 'gable', 'u'), P(.5, 11.4, 0, 9.3, 2.8, 5, 'gable', 'u')], style: siding('#d8d8d4', '#8b8681', '#f0f0ec'), fit: inside(base(.35)),
    add: [{ ...overhead(.855, 4.9, 2.15), wallAt: P.world(8, 9.3) }, { ...sash(.641, 1, null, .8, 1.25), wallAt: P.world(3, 9.3) }, { ...door(.444, '#e9e9e4', .4), wallAt: P.world(-1.6, 0) }, porch(.359, .5, 1.4, 'none', 0, { railing: true, colour: '#f0f0ec' }), ...[.256, .094].map(u => ({ ...pair(u, 1.7, .8, 1.25), wallAt: P.world((u * 23.4) - 12, 0) }))],
    planting: [bush(.299, 1.6, 1, '#b08a3c', 1.2)],
  }],
]);
P = lot(-1277.27, -692.22, 4.7239, 235.05, 235.05, 39);
picture(5737, 'MO 190', [-1321.12, -671.79], [
  // Grey lap and red-brown brick house with a steep grey hip roof: a two-storey brick gable at the garage end, a tall evergreen, an
  // arched dormer, and a porch under a big grey gable with a brick bay and an oval window in front of it.
  [79234056, {
    extra: { front: 4.7239, ...P.outline([-10.6, -5.8], [11.8, -5.8], [11.8, 6], [9.3, 6], [9.3, 11.4], [1.7, 11.4], [1.7, 6.6], [-2, 6.6], [-2, 14.6], [-10.6, 14.6]) },
    parts: [P(-10.6, 9.3, -5.8, 6.6, 3.4, 8.1, 'hip', 'u'), P(-10.6, -2, 0, 12.5, 3.4, 6.6, 'gable', 'v', roofed), P(-8.6, -3.9, 12.4, 14.6, 4.7, 6.55, 'gable', 'v'), P(1.7, 9.2, 3, 11, 3.2, 6.5, 'gable', 'v', roofed), P(4.4, 8.7, 9, 11.4, 3.2, 5.3, 'gable', 'v'), P(8.2, 11.8, -5, 6, 3.2, 5, 'hip', 'v'), P(.7, 3.2, 1.5, 6.1, 4.75, 5.85, 'gable', 'v'), ...rooms(P, 3.4, [-10.6, -8.5, 6.5, 12.5], [-4, -2, 6.5, 12.5]), ...rooms(P, 3.2, [2.5, 4.5, 6.5, 8.8], [4.4, 9.2, 6.5, 10.9])],
    style: siding('#b9b6af', '#7f7d73', '#efeee8'),
    fit: { ...inside(base(.3, '#8b5f50', 'brick')), streetDetails: [front(P, -10.6, -2, 12.5, peakFace(3.1, 6.55, '#b9b6af'), { near: false }), front(P, -8.6, -3.9, 14.6, peakFace(4.7, 6.5, '#8f6a5b', 'BRICK')), front(P, 4.4, 8.7, 11.4, (g, f) => { peakFace(3.2, 5.25, '#8f6a5b', 'BRICK')(g, f); g.face([f.p(.3, 3.15, .5), f.p(4, 3.15, .5), f.p(3.4, 3.95, .06), f.p(.9, 3.95, .06)], '#7f7d73', 'SHINGLE', f.n); disc(g, f, 2.15, 4.45, .36, .08, '#efeee8'); disc(g, f, 2.15, 4.45, .26, .1, '#4a5358'); }),
      front(P, 1.7, 4.4, 10.9, (g, f) => { g.box(f, .1, .1, .22, 3, 0, .22, '#efeee8', 'PLAIN', { back: true }); g.box(f, 0, 0, 2.7, .28, 0, 2.2, '#bdb6aa', 'CONCRETE'); }), front(P, 1.7, 9.2, 11, (g, f) => { g.face([f.p(0, 3.2, .03), f.p(2.7, 3.2, .03), f.p(3.75, 6.45, .03)], '#b9b6af', 'SIDING', f.n); g.face([f.p(3.75, 6.45, .03), f.p(2.7, 3.2, .03), f.p(7.5, 3.2, .03)], '#b9b6af', 'SIDING', f.n); })] },
    add: [boards('front', .089, .299, 0, 4.7, '#8f6a5b', 'brick'), { ...boards('front', .67, .862, 0, 3.2, '#8f6a5b', 'brick') }, { ...pair(.196, 1.5, .65, 1.45), wallAt: P.world(-6.2, 14.6) }, { ...sash(.196, .8, null, 3.3, 1.15), wallAt: P.world(-6.2, 14.6) }, { ...pair(.79, 1.7, .55, 1.6), wallAt: P.world(7.1, 11.4) }, { ...sash(.694, .5, null, .55, 1.6), wallAt: P.world(4.95, 11.4) }, { ...door(.629, '#4a2f2a', .3), wallAt: P.world(3.5, 8.8) },
      { ...three(.482, 2.6, .55, 1.6), wallAt: P.world(.2, 6.6) }, { ...glass('front', .56, .95, 3.65, 1, '#efeee8', [2, 2]), style: 'arched', gable: true, wallAt: P.world(1.95, 6.1) }, { ...sash(.544, .7, null, .65, 1.45, 'right') }, { ...sash(.691, .7, null, .65, 1.45, 'right') }],
    planting: [bush(.33, 1.9, 4.3, '#2f4129', 1.2), bush(.143, 2, .9, '#4b3532', 1), bush(.241, 1.8, .9, '#5a3a33', 1), bush(.446, 1.5, 1, '#56733a', 1), bush(.527, 1.4, .6, '#c9b53e', 1.3), bush(.857, 3, 2.6, '#4c6b33', 1.6)],
  }],
]);
P = lot(-1373.6, -585.61, 1.57, 232.18, 232.18, 20);
picture(5736, 'MO 190', [-1320.73, -552.1], [], [
  // Light brown brick ranch under an orange-brown hip roof, a pale stone gable over the arched entry and a wide brick gable at
  // the right end.
  [71505583, { wall: 'brick', wallColour: '#a5806c', roofColour: '#b07a55', trim: '#eceae2' }, { outline: P.outline([-13.6, -10.6], [12.6, -10.6], [12.6, 6.5], [3.3, 6.5], [3.3, .5], [-13.6, .5]).poly, parts: [P(-13.6, 12.6, -10.6, .5, 3.1, 6.7, 'hip', 'u'), P(3.3, 12.6, -10.6, 6.5, 3, 6.2, 'gable', 'v'), P(-5.4, -1.2, -4, 1.3, 3.7, 5.6, 'gable', 'v'), P(-13.6, -6.9, -6, 1.4, 3, 5.4, 'gable', 'v')] }],
]);
P = lot(886.1, 1180.45, 1.5647, 244.4, 244.4, 27);
picture(5720, 'Broadway Street', [917.23, 1202.01], [], [
  // Only the low pale tin roof and a weathered open end show behind the bushes and a parked truck.
  [274335522, { wall: 'wood', wallColour: '#8f897c', roofColour: '#d3d6d5', trim: '#9a9488', roofMaterial: 'metal' }],
]);


// ================================================= Old Highway 190, North Washington Street and the north county roads

P = lot(-1063.95, 235.62, 3.834, 220.35, 220.35, 39);
picture(5738, 'Old Highway 190', [-1074.52, 277.13], [
  // Long white-painted brick ranch under three grey hips: a wide garage standing open at the left end, a recessed porch on three
  // posts with a shuttered window and a half-glass door, and shuttered windows behind clipped green shrubs.
  [78009419, {
    extra: { front: 3.834, ...P.outline([-12.4, -4.2], [9, -4.2], [9, 5.3], [2.1, 5.3], [2.1, 6], [-4.7, 6], [-4.7, 8.2], [-12.4, 8.2]) }, parts: [P(-12.4, 9, -4.2, 5.3, 2.8, 6.3, 'hip', 'u', roofed), P(-12.4, -4.7, -1.5, 8.2, 2.8, 5.8, 'hip', 'v', roofed), P(-6.4, 2.1, -3, 6, 2.8, 6.8, 'hip', 'u', roofed), ...rooms(P, 2.95, [-12.4, -4.7, -4.2, 8.2], [-4.7, 2.1, -4.2, 3.8], [2.1, 9, -4.2, 5.3])],
    style: brick('#eeede8', '#9a999c', '#f2f1ec'), driveway: P.drive(-8.3, 8.3, 5.2, 38.4, -4.7),
    fit: { ...inside(P.raise(.35, '#dcdad3', 'block')), streetDetails: [front(P, -4.7, 2.2, 5.9, (g, f) => {
      for (const u of [1.2, 4, 6.55]) g.box(f, u, 0, .24, 2.62, 0, .24, '#f2f1ec', 'PLAIN', { back: true }); g.box(f, 0, 0, 6.9, .34, .15, 2.2, '#cfcabd', 'CONCRETE');
      g.box(f, 4.55, 1.45, .2, .42, -2.02, .12, '#2f2f2f', 'PLAIN'); g.box(f, 6.35, 1.45, .2, .42, -2.02, .12, '#2f2f2f', 'PLAIN');
    })] },
    add: [overhead(.206, 4.7, 2.1, 'front', '#3a3631', { openDepth: 5.4 }), { ...shut(pair(.46, 2.1, .45, 1.65), '#55585e'), wallAt: P.world(-2.55, 3.8) }, { ...door(.607, '#efeee9', .35), glazedPanel: 'half', wallAt: P.world(.6, 3.8) }, shut(sash(.776, .95, null, 1.05, .95), '#55585e'), shut(pair(.911, 1.75, .85, 1.25), '#55585e'), shut(sash(.347, .6, null, .85, 1.3, 'right'), '#55585e'), shut(sash(.508, .6, null, .85, 1.3, 'right'), '#55585e'), drain(.991)],
    planting: [bush(.407, 1.5, .95, '#5a3533', 1.2), bush(.645, 1.5, .75, '#8c7a3f', 1.6), bush(.734, 1.9, 1, '#4c7a37', 1.2), ...[4.9, 6.1, 7.3].map(u => bush((u + 12.4) / 21.4, 1.4, .85, '#4c7a37', 1.2)), bush(.972, 1.6, .9, '#4c7a37', 1.2)],
  }],
]);
empty(71571266, 5738, 'walled garden bed beside the house, June 2026 and in the aerial picture', [-1046.1, 240.3]);
P = lot(-1429.86, 84.0, -.0062, 222.11, 222.11, 37.5);
picture(5739, 'Old Highway 190', [-1395.25, 58.05], [
  // Dark brown brick ranch under one long brown hip roof, seen across the lawn from its corner: a recessed porch on four white
  // posts, white casement pairs, and three sets of white glass doors across the end wall.
  [74453398, {
    extra: { front: -.0062, ...P.outline([-5.7, -9.5], [5.6, -9.5], [5.6, 10.9], [-5.7, 10.9]) }, parts: [P(-5.7, 5.6, -9.5, 10.9, 2.75, 5.95, 'hip', 'v', roofed), ...rooms(P, 2.9, [-5.7, 5.6, 4.6, 10.9], [-5.7, 5.6, -9.5, -4], [-4.1, 5.6, -4, 4.6])], style: brick('#75604f', '#7d6f66', '#ecebe5'),
    fit: { ...inside(P.raise(.2)), streetDetails: [side(P, 'left', -5.7, -4, 4.6, (g, f) => { for (const u of [.15, 2.95, 5.5, 8.25]) g.box(f, u, 0, .2, 2.6, 0, .2, '#eeede8', 'PLAIN', { back: true }); g.box(f, 0, 0, 8.6, .2, .1, 1.7, '#b9b2a6', 'CONCRETE'); })] },
    add: [boards('front', 0, 1, 0, 2.75, '#6d655f'), ...[[.133, 2.4], [.381, 2.2], [.642, 2.4]].map(([u, w]) => glass('front', u, w, .05, 2.05, '#eef0f1', [3, 1])), pair(.181, 1.1, .75, 1.35, 'left'), { ...pair(.338, 1.2, .75, 1.35, 'left'), wallAt: P.world(-4.1, -2.6) }, { ...door(.48, '#5b3a2c', .3, 'left'), wallAt: P.world(-4.1, .3) }, { ...three(.623, 1.7, .75, 1.4, 'left'), wallAt: P.world(-4.1, 3.2) }, pair(.777, 1.05, .75, 1.35, 'left'), pair(.877, 1.05, .75, 1.35, 'left'), { ...drain(.99), face: 'left' }],
    planting: [shrub(.422, .8, 1.5, 'left', '#2f3d2a', .5), shrub(.549, .8, 1.5, 'left', '#2f3d2a', .5)],
  }],
]);
P = lot(-380.16, -2794.84, 1.603, 239.41, 239.41, 32);
picture(5741, '239th', [-344.8, -2763.95], [
  // Cream lap house behind a big shade tree, its long low roof of dark red steel; white-cased windows and a narrow door trim show
  // above the parked trucks.
  [81817898, {
    extra: { front: 1.603, ...P.outline([-9.9, -3.6], [-1.5, -3.6], [-1.5, -1.3], [10.6, -1.3], [10.6, 6.1], [-9.9, 6.1]) }, parts: [P(-9.9, 10.6, -1.3, 6.1, 2.95, 4.5, 'gable', 'u'), P(-9.9, -1.5, -3.6, -1.3, 2.7, 2.9, 'flat', 'u')], style: steelRoof(siding('#d3cab4', '#9a5450', '#efeee6')), fit: inside(P.raise(.35)),
    add: [pair(.527, 1.6, .85, 1.25), man(.712), sash(.893, .85, null, 1.1, .95), sash(.288, .9, null, .85, 1.25), sash(.122, .9, null, .85, 1.25)],
    planting: [bush(.19, 3.4, 1.8, '#48602f', 4)],
  }],
], [
  // The steel shed across the yard: tan ribbed walls, dark red corner and eave trim, a pale blue-grey roof.
  [89195094, { ...steel('#c9b799', '#b9c3cc', '#8c4134') }, { kind: 'shed', from: 'house', extra: { fit: { blankFaces: ['front', 'back', 'left', 'right'] } } }],
]);
P = lot(798.68, -2024.82, 4.6929, 249.26, 249.26, 41.75);
picture(5742, 'North Washington Street', [762.93, -2051.37], [
  // Sand-brown brick ranch, an L under grey-brown hips: tall narrow windows with dark frames behind a long clipped dark hedge that
  // turns the corner; the garage pad opens off the north drive.
  [82279367, {
    extra: { front: 4.6929, ...P.outline([-8.9, 0], [.4, 0], [.4, -12.2], [8, -12.2], [8, 0], [9.7, 0], [9.7, 9.5], [-8.9, 9.5]) }, parts: [P(-8.9, 9.7, 0, 9.5, 2.75, 4.7, 'hip', 'u'), P(.4, 8, -12.2, 4.75, 2.75, 4.4, 'hip', 'v')], style: brick('#a48c78', '#9c8f86', '#e4ddd0'), fit: inside(P.raise(.3)), driveway: P.drive(-2.6, -4.8, 9.6, -4.8, -17.2),
    add: [...[.306, .651, .833].map(u => framed(sash(u, .75, null, .35, 1.75), '#4a4038')), framed(pair(.511, 1.6, .9, 1.2), '#4a4038'), { ...overhead(.392, 4.8, 2.1, 'left', '#e7e1d5'), wallAt: P.world(.4, -3.7) }],
    planting: [hedge(.199, 6.4, 1.15, 1.5, '#2f3f28'), hedge(.554, 6, 1.15, 1.5, '#2f3f28'), hedge(.887, 5.4, 1.15, 1.5, '#2f3f28')],
  }],
], [
  // White lap house next door under a brown-grey roof, seen between the trees.
  [83804329, siding('#dcdeda', '#94867b', '#eeeeea')],
]);
P = lot(858.98, -2138.41, 5.0125, 252.93, 252.93, 29.5);
picture(5743, 'North Washington Street', [823.12, -2142.41], [
  // Double-wide in pale blue-grey lap under a grey roof: a white gable over the entry with a dark red deck rail, a pair of
  // arched-top windows with blue shutters on one side and one on the other, and tall shrubs across the front.
  [86158466, {
    extra: { front: 5.0125, ...P.outline([-12.1, -5.5], [11.8, -5.5], [11.8, 3.6], [-12.1, 3.6]) }, parts: [P(-12.1, 11.8, -5.5, 3.6, 2.8, 3.95, 'gable', 'u'), P(1.1, 6.3, -.9, 3.95, 2.8, 3.95, 'gable', 'v')], style: siding('#aab3bc', '#8f8c89', '#eeeeea'), fit: { ...inside(base(.45, '#8d8f8c', 'block')), streetDetails: [front(P, 1.1, 3.4, 3.6, (g, f) => {
      const c = '#6a322c'; g.box(f, 0, .3, 2.3, .16, 1.75, 1.4, c, 'WOOD', { bottom: true }); for (const u of [0, .75, 1.5, 2.2]) g.box(f, u, 0, .09, 1.4, 1.75, .09, c, 'WOOD', { back: true }); for (const y of [.7, .95, 1.2, 1.38]) g.box(f, 0, y, 2.3, .07, 1.75, .05, c, 'WOOD', { back: true });
      for (let i = 0; i < 3; i++) g.box(f, 2.3 + i * .3, 0, .3, .42 - i * .13, 1.75, 1.3, c, 'WOOD');
      g.box(f, -.15, 2.5, 2.6, .16, 1.2, 1.2, '#eeeeea', 'PLAIN'); peakFace(2.66, 3.25, '#eeeeea', 'PLAIN')(g, { ...f, L: 2.3, p: (u, y, d) => f.p(u, y, d + 1.15) });
    })] },
    add: [...[.467, .51].map(u => ({ ...glass('front', u, .85, .55, 1.85, '#eeeeea', [2, 3]), style: 'arched' })), boards('front', .433, .446, .55, 2.05, '#4d6484', 'plain', { projection: .03 }), boards('front', .531, .544, .55, 2.05, '#4d6484', 'plain', { projection: .03 }), man(.588), { ...glass('front', .674, .85, .55, 1.85, '#eeeeea', [2, 3]), style: 'arched' }],
    planting: [bush(.188, 4.6, 3.6, '#65744a', 3.4), bush(.515, 3, 1.6, '#6f8147', 3.6)],
  }],
]);
P = lot(1169.85, -2605.59, 5.1368, 256.01, 256.01, 31.25);
picture(5745, 'US 65', [1145.72, -2627.56], [
  // Two long office trailers side by side north of town: the near one white with a red band under its flat roof, a blue band along the
  // bottom and two plain doors, the one behind it cream and standing out past its end.
  [89849062, {
    extra: { front: 5.1368, ...P.outline([-9.4, -3], [9, -3], [9, 6.4], [-8, 6.4], [-8, 1.2], [-9.4, 1.2]) }, parts: [P(-8, 9, 2.1, 6.4, 2.85, 2.85, 'flat', 'u'), P(-9.4, 9, -3, 1.2, 2.65, 2.65, 'flat', 'u')], style: { ...steel('#e9ebec', '#e6e7e6', '#e9ebec') }, fit: { ...inside(P.raise(.45, '#4b4a47', 'metal')), ...shop },
    add: [boards('front', .076, 1, 2, 2.36, '#b2453f', 'metal', { projection: .02 }), boards('front', .076, 1, -.02, .16, '#33518f', 'metal', { projection: .02 }), man(.182, 'front', '#dfe3e6'), man(.791, 'front', '#dfe3e6')],
  }],
]);
P = lot(-2276.12, 1378.8, 3.0967, 224.85, 224.85, 28.75);
picture(5746, 'Polk Street', [-2243.32, 1410.01], [
  // Weathered shed in the woods: a long pale tin roof over plain tan walls, seen through bare trunks.
  [2022043984, {
    kind: 'garage', from: 'house', extra: { ...P.outline([-5.4, -4], [8, -4], [8, 4.1], [-5.4, 4.1]) }, parts: [P(-5.4, 8, -4, 4.1, 3.2, 4.7, 'gable', 'u')], style: { ...steelRoof(siding('#8c8069', '#cabfb1', '#a59a86', { condition: 'worn' })), wall: 'wood' }, fit: { ...inside(base(.1)), ...shop }, add: [],
  }],
]);


// ================================================= East of town: Route V, Birch Drive, Liv 238 and East 10th Street

P = lot(2952.1, 2881.51, 3.7857, 230.09, 230.09, 43.25);
picture(5748, 'Liv 238', [2944.97, 2924.49], [
  // White lap ranch under a grey hip roof in 2013: a wide window with narrow lights at both sides, a wooden door behind a storm door, a
  // pair and a single sash, and two long clipped hedges with a tall shrub between the windows.
  [2306240913, {
    extra: { front: 3.7857, ...P.outline([-11.4, -4], [11, -4], [11, 4], [-11.4, 4]) }, parts: [P(-11.4, 11, -4, 4, 2.6, 4.2, 'hip', 'u')], style: siding('#edeeec', '#6d6d70', '#f2f2ee'), fit: inside(base(.25)),
    add: [triple(.509, 2.4, .8, 1.35), { kind: 'lantern', face: 'front', u: .598 }, door(.641, '#7d4a2f', .25), pair(.737, 1.95, .95, 1.1), sash(.929, .85, null, .95, 1.1), sash(.263, .5, null, 1, .8, 'right'), sash(.588, .5, null, 1, .8, 'right'), drain(.991)],
    planting: [hedge(.433, 5.4, 1.05, 1.5, '#33482a'), hedge(.67, 3.9, 1.05, 1.5, '#33482a'), bush(.83, 1.9, 2.1, '#5a5a3c', 1.3), { ...hedge(.375, 5, 1.05, 1.4, '#33482a'), face: 'right' }],
  }],
]);
empty(2330363270, 5747, 'open meadow beside a path, June 2026, and rubble-strewn ground in the aerial picture', [3035.78, 3675.31]);
empty(2286048034, 5750, 'fenced pasture beside a farm lane, May 2026 and in the aerial picture', [3278.43, 1258.95]);
empty(2220218060, 5753, "concrete yard of the plant's loading docks with parked trailers, June 2026", [1498.93, 2993.02]);
P = lot(1474.48, 1088.26, 3.1098, 225.65, 225.65, 33.75);
picture(5751, 'East 10th Street', [1456.68, 1129.43], [
  // White lap house deep in the shade of old trees, grey gable roof: a sash and a storm door at the left, a three-part window in the
  // middle and a narrow window by the far corner.
  [2442122611, {
    extra: { front: 3.1098, ...P.outline([-5.8, -5.6], [8, -5.6], [8, 5.4], [-5.8, 5.4]) }, parts: [P(-5.8, 8, -5.6, 5.4, 2.6, 4.95, 'gable', 'u')], style: siding('#eff0ed', '#a5a6a8', '#f3f3ef'), fit: inside(base(.2, '#9a8f86', 'block')),
    add: [sash(.091, .75, null, .75, 1.35), man(.185, 'front', '#e4e5e0', .8), triple(.475, 2.1, .85, 1.3), sash(.851, .7, null, .85, 1.3), sash(.291, .8, null, .85, 1.3, 'left'), sash(.727, .8, null, .85, 1.3, 'left')],
    planting: [bush(.08, .7, .45, '#5b4a3a', .5), bush(.283, .9, .4, '#5b4a3a', .5)],
  }],
], [
  // White steel building at the end of the gravel lane, its gable toward the road.
  [2444277740, steel('#e4e7e8', '#85766d', '#5a5856')],
]);
P = lot(2679.43, 3628.7, -3.1122, 225.55, 225.55, 38.5);
picture(5755, 'Birch Drive', [2689.13, 3670.8], [
  // Red-brown brick ranch, tan gable roof stepping down over the left end: a recessed porch in sage lap with white posts and rail, a
  // wide white garage door, pale siding in the gable end, and a pale gravel drive.
  [2273866899, {
    extra: { front: -3.1122, ...P.outline([-9.8, -5.3], [9.3, -5.3], [9.3, 5.1], [-9.8, 5.1]) }, parts: [P(-9.8, -3.7, -5.3, 5.1, 2.95, 4.45, 'gable', 'u'), P(-3.7, 9.3, -5.3, 5.1, 2.95, 4.9, 'gable', 'u', roofed), ...rooms(P, 3.1, [-3.7, 2.3, -5.3, 3.5], [2.3, 9.3, -5.3, 5.1])], style: brick('#96553f', '#a8917f', '#f0efe9'), driveway: P.gravel(5.6, 5.3, 6.4, 38.3, 4.4),
    fit: { ...inside(base(.3)), streetDetails: [side(P, 'right', 9.3, -5.3, 5.1, peakFace(2.8, 4.85, '#d5d9cf'), { near: false }), front(P, -3.7, 2.3, 5.05, (g, f) => {
      const c = '#f0efe9'; g.box(f, 0, 0, 6, .28, .45, 2, '#c8b3a0', 'CONCRETE'); for (const u of [.65, 3.1, 5.65]) g.box(f, u, .28, .2, 2.5, 0, .2, c, 'PLAIN', { back: true });
      for (const y of [.42, 1.15]) g.box(f, .85, y, 2.25, .08, -.05, .07, c, 'PLAIN', { back: true }); for (let i = 0; i < 9; i++) g.box(f, 1 + i * .24, .5, .07, .65, -.05, .05, c, 'PLAIN');
      for (const [a, b] of [[3.3, 3.75], [5.65, 5.2]]) g.face([f.p(a, 2.78, 0), f.p(b, 2.78, 0), f.p(a, 2.3, 0)], c, 'PLAIN', f.n);
    })] },
    add: [boards('front', .319, .634, 0, 2.7, '#8d9586'), { ...pair(.455, 2, .6, 1.5), wallAt: P.world(-1.1, 3.5) }, { ...door(.552, '#eceae4', .4), wallAt: P.world(.75, 3.5) }, overhead(.832, 4.8, 2.15), shut(sash(.168, 1.1, null, .8, 1.25), '#54483f')],
    planting: [bush(.168, 3.2, 2.3, '#4f7a35', 2.4)],
  }],
]);
P = lot(5554.55, 1201.47, 1.5339, 243.74, 243.74, 30.75);
picture(5757, 'State Route V', [5595.19, 1244.72], [], [
  // White farmhouse on a dark basement wall, storey-and-a-half gable toward the road with three narrow windows, a dormer standing on
  // the long east wall and a hipped porch across the front.
  [2345841646, { ...siding('#e6e9ec', '#7f7f84', '#f0f1ef'), storeys: 2 }, { outline: P.outline([-10, -8.6], [-7.2, -8.6], [-7.2, -8.8], [3.2, -8.8], [3.2, -5], [6, -5], [6, 1], [3.2, 1], [3.2, 1.5], [-10, 1.5]).poly, parts: [P(-7.2, 3.2, -8.8, 1.5, 4.7, 8.3, 'gable', 'u'), P(-2.6, .4, -3, 1.5, 4.9, 7.5, 'gable', 'v'), P(-10, -7, -8.6, 1.5, 3.3, 4.6, 'hip', 'v', open('#eef0ee', 3, .3)), P(3.1, 6, -5, 1, 3.4, 4, 'hip', 'u')] }],
]);
P = lot(4324.28, 1323.31, .999, 235.5, 235.5, 42.75);
picture(5759, 'State Route V', [4311.98, 1279.51], [], [
  // Behind the street trees: cream lap and tan stone walls under a low brown roof, white porch posts, and a wing at the back.
  [2443885913, { ...siding('#cdc3b0', '#6f635b', '#ece7db') }, { outline: P.outline([-10.6, -7], [-6, -7], [-6, -1.5], [11.8, -1.5], [11.8, 6.8], [-10.6, 6.8]).poly, parts: [P(-10.6, 11.8, -1.5, 6.8, 3.1, 5.4, 'hip', 'u'), P(-10.6, -4, -7, 3, 3.1, 5, 'hip', 'v')] }],
]);
P = lot(4379.66, 1317.84, .2761, 233.6, 233.6, 37.75);
picture(5760, 'State Route V', [4351.91, 1278.91], [
  // White ribbed-steel shop with a white steel roof, grey along the bottom of the walls, small sliding windows and a square
  // cupola with a weathervane on the ridge.
  [2333035193, {
    extra: { front: .2761, ...P.outline([-14.9, -6.7], [5.4, -6.7], [5.4, 6.7], [-14.9, 6.7]), workshop: undefined }, maxDistance: 60, parts: [P(-14.9, 5.4, -6.7, 6.7, 4, 6.1, 'gable', 'u')], style: steel('#e8eaeb', '#eceded', '#f2f2f0'), fit: { ...inside(base(.12)), ...shop, streetDetails: [cupola(P, -4.6, 0, 6, .62, '#eceeee', '#e4e6e6')] },
    add: [...['front', 'back', 'left', 'right'].map(f => wainscot(f, 0, 1, .95, '#8d949b', 'metal')), ...[.172, .458, .847].map(u => glass('front', u, 1.1, 1.25, .95, '#d9dcdd', [2, 1])), glass('right', .306, 1.4, 1.25, .95, '#d9dcdd', [2, 1])],
  }],
]);
P = lot(4739.19, 1310.01, .0185, 233.62, 233.62, 35.5);
picture(5761, 'State Route V', [4720.44, 1271.21], [
  // Low white-sided house hidden by a hedge and a big oak: tan-grey roof with a red brick chimney through it, white-cased windows
  // and a strip of brown brick between them.
  [2362285369, {
    extra: { front: .0185, ...P.outline([-9.5, -6.8], [11.6, -6.8], [11.6, 5.6], [-9.5, 5.6]) }, parts: [P(-9.5, 11.6, -6.8, 5.6, 3.1, 5.4, 'gable', 'u')], style: siding('#dde2e4', '#a49a8f', '#f0f0ec'), fit: inside(P.raise(.35)),
    add: [P.chimney(3, -.6, 6.4, '#a05a46', 1, .7), boards('front', .393, .464, 0, 3.1, '#83604a', 'brick'), boards('front', 0, .393, 0, 2.95, '#6d737c'), pair(.261, 2.4, .8, 1.3), door(.36, '#ecebe5', .35), triple(.545, 2.8, .8, 1.35), pair(.758, 1.7, 1, 1.15), sash(.915, .9, null, 1, 1.15)],
    planting: [hedge(.498, 17, 1.35, 13, '#6f8449')],
  }],
]);

// ================================================= Garages, sheds and a farmhouse: Polk Street to Red Bud Lane

P = lot(-2466.85, 1443.53, -.02, 226.67, 226.67, 20.5);
picture(5771, 'Polk Street', [-2477.17, 1420.93], [
  // Metal carport on the gravel beside the cream garage: open to the street, brown ribbed panels down both sides that stop short of the
  // ground on their posts, and a pale steel frame.
  [2025615943, {
    kind: 'garage', from: 'shed', extra: { front: -.02, ...P.outline([-1, -5.4], [3.4, -5.4], [3.4, 4.1], [-1, 4.1]) }, parts: [P(-1, 3.4, -5.4, 4.1, 3.6, 4.25, 'gable', 'v')], style: steel('#8d6047', '#8b6350', '#d5d6cf'), fit: { ...inside(base(.03)), ...shop },
    add: [{ ...overhead(.5, 4, 3.4, 'front', '#d5d6cf', { openDepth: 8, sill: 226.82 }), wallAt: P.world(1.2, 4.1) }, ...['left', 'right', 'back'].map(f => wainscot(f, 0, 1, .5, '#6d6860', 'metal'))],
  }],
]);
P = lot(-782.18, 2104.64, 1.562, 231.17, 231.17, 16.75);
picture(5772, 'Woodrow Avenue', [-761.96, 2091.07], [
  // Small garage in tan upright boards with white corners, a wide black overhead door across its low gable and a ribbed roof faded
  // to a pinkish red.
  [761138579, {
    extra: { ...P.outline([-2.9, -5.9], [2.7, -5.9], [2.7, 3.4], [-2.9, 3.4]) }, parts: [P(-2.9, 2.7, -5.9, 3.4, 2.15, 2.95, 'gable', 'v')], style: { ...steelRoof(siding('#b7a081', '#a87565', '#f1f0ec')), wall: 'wood' }, fit: inside(base(.08)), driveway: P.drive(.1, 3.4, 4.8),
    add: [overhead(.536, 4.6, 1.95, 'front', '#212327', { panel: 'flush' })],
  }],
]);
P = lot(-561.34, 1575.57, 6.267, 230.4, 230.4, 18);
picture(5773, 'West Calhoun Street', [-550.63, 1552.12], [
  // Charcoal lap garage with white corners on a pale block foot, one white overhead door in the steep gable and a loose shrub in front.
  [77138995, {
    extra: { front: 6.267, ...P.outline([-3.1, -4], [1, -4], [1, 4.2], [-3.1, 4.2]) }, parts: [P(-3.1, 1, -4, 4.2, 2.55, 3.95, 'gable', 'v')], style: siding('#4a4c50', '#8a8c8f', '#eff0ee'), fit: inside(base(.35, '#cfc4b2', 'block')),
    add: [overhead(.488, 2.8, 2.1), { kind: 'lantern', face: 'front', u: .049 }], planting: [bush(.512, 2.6, 1.6, '#5f8240', 2.6)],
  }],
]);
P = lot(-489.4, 1231.7, 4.697, 234.8, 234.8, 12.25);
picture(5774, 'Miller Street', [-504.73, 1232.47], [
  // White ribbed-steel garage with no door: the whole tan-trimmed front stands open on a deep dark room.
  [972, {
    extra: { ...P.outline([-3.7, -3.9], [2.5, -3.9], [2.5, 4.9], [-3.7, 4.9]) }, parts: [P(-3.7, 2.5, -3.9, 4.9, 3.05, 4.3, 'gable', 'v')], style: steel('#e6e8e8', '#d9dbda', '#c9b9a2'), fit: { ...inside(base(.32)), ...shop }, driveway: P.drive(-.6, 4.9, 5.8),
    add: [{ ...overhead(.5, 5.6, 2.55, 'front', '#c9b9a2', { openDepth: 8, sill: 235.1 }), wallAt: P.world(-.6, 4.9) }],
  }],
]);
P = lot(-338.55, 1236.55, 1.599, 236.56, 236.56, 16.5);
picture(5775, 'Fair Street', [-323.06, 1243.22], [
  // White lap garage under tan-brown shingles: a wide white panel door between two brick-red boards, and the same red shutters beside a
  // narrow window with a flower box and at the back corner of the left wall.
  [976, {
    extra: { front: 1.599, ...P.outline([-2, -4.2], [2.3, -4.2], [2.3, 3], [-2, 3]) }, parts: [P(-2, 2.3, -4.2, 3, 1.95, 2.85, 'gable', 'v')], style: siding('#e8ecec', '#a68b74', '#f1f2ef'), fit: { ...inside(base(.08)), streetDetails: [
      front(P, -2, 2.3, 3, (g, f) => { for (const u of [.58, 3.78]) g.box(f, u, .12, .27, 1.6, 0, .04, '#9c4a33', 'PLAIN'); }), side(P, 'left', -2, -4.2, 3, (g, f) => { g.box(f, .12, .12, .26, 1.7, 0, .04, '#9c4a33', 'PLAIN').box(f, 5.3, .92, .8, .16, 0, .2, '#a05038', 'PLAIN').box(f, 5.4, 1.06, .6, .16, .02, .16, '#d98f93', 'PLAIN'); })] }, driveway: P.drive(.3, 3, 3.2),
    add: [overhead(.535, 2.76, 1.78), shut(sash(.799, .45, null, 1.05, .8, 'left'), '#9c4a33')], planting: [bush(.023, .9, .5, '#6f9a4c', .5)],
  }],
]);
P = lot(579.2, 807.37, 1.5536, 240.35, 240.35, 9);
picture(5776, 'Easton Street', [591.5, 810.1], [
  // Whitewashed board garage close to the street, a white panel door with four lights along the top, a small louvre beside the peak and a
  // lean-to at the left back corner.
  [832182032, {
    extra: { front: 1.5536, ...P.outline([-4.5, -4.2], [-2.25, -4.2], [-2.25, -4], [2.4, -4], [2.4, 3.6], [-2.25, 3.6], [-2.25, -1.4], [-4.5, -1.4]) }, parts: [P(-2.25, 2.4, -4, 3.6, 2.15, 3.15, 'gable', 'v'), P(-4.5, -2.25, -4.2, -1.4, 1.65, 2.1, 'shed', 'v', { eaves: [1.65, 2.1], minEave: 1.5 })],
    style: { ...siding('#eaeded', '#96989a', '#eff1f0'), wall: 'wood' }, fit: inside(base(.06, '#c9c6bd', 'block')), driveway: P.gravel(.1, 3.6, 3),
    add: [overhead(.667, 2.75, 2.02, 'front', '#f3f4f3', { windows: 4 }), vent(.577, 2.28, 'front', .32, .32, '#8f9496')],
  }],
]);
P = lot(683.17, 662.63, 1.5978, 243.95, 243.95, 21);
picture(5777, 'Maple Street', [703.7, 659.53], [
  // Long narrow steel garage tight beside the house: rounded shoulders, a cream front that is nearly all door, and pale ribbed sides.
  [997602746, {
    extra: { front: 1.5978, ...P.outline([-2.1, -6.6], [1.6, -6.6], [1.6, 6.1], [-2.1, 6.1]) }, parts: [P(-2.1, 1.6, -6.6, 6.1, 2.4, 2.9, 'gable', 'v')], style: steel('#e3dfcf', '#d6d6cf', '#eceade'), fit: { ...inside(base(.06)), ...shop }, driveway: P.drive(-.3, 6.1, 3.6),
    add: [overhead(.473, 3, 2, 'front', '#e9e3d2')],
  }],
]);
P = lot(-298.44, 1888.45, 1.617, 234.56, 234.56, 22);
picture(5778, 'Wilson Street', [-275.02, 1886.92], [
  // Blue-grey board garage for two cars, teal edges on its gable: two white doors of different makes with a board between them, and a
  // pale green side door at the right end.
  [606508278, {
    extra: { front: 1.617, ...P.outline([-3.2, -4.8], [5.2, -4.8], [5.2, 3.7], [-3.2, 3.7]) }, parts: [P(-3.2, 5.2, -4.8, 3.7, 2.6, 4.55, 'gable', 'v')], style: { ...siding('#76818e', '#8d8a88', '#5fa3a0'), wall: 'wood' }, fit: inside(base(.2)),
    add: [overhead(.244, 2.45, 2, 'front', '#e7ebec', { panel: 'flush' }), overhead(.696, 2.5, 1.95, 'front', '#eceff0'), man(.923, 'front', '#cfd8d2', .85), boards('front', .423, .464, 1.35, 1.8, '#7a4a35', 'wood')],
  }],
]);
P = lot(473.2, -30.75, 4.667, 229.6, 229.6, 20);
picture(5779, 'Red Bud Lane', [437.0, -23.77], [
  // White board-and-batten farmhouse under dark grey shingles: a deep porch on six dark timber posts across the whole front, a steep
  // gable with one window rising through the roof over the double door, a wall that steps back at the right end of the porch, and a
  // gabled wing with a pair of black windows. The garage doors are round the south side.
  [73578674, {
    kind: 'house', from: 'shed', extra: { front: 4.667, ...P.outline([-10.7, -3.6], [2.9, -3.6], [2.9, -12], [10.4, -12], [10.4, 7], [9.4, 7], [9.4, 7.7], [4.2, 7.7], [4.2, 11.9], [4.2, 15.3], [-10.3, 15.3], [-10.3, 12], [-10.7, 12]) },
    parts: [P(-9, 1.7, -3.6, 12, 2.9, 7.7, 'gable', 'u'), P(-10.7, -9, -3.6, 12, 2.9, 7.1, 'gable', 'u'), P(-5.3, -1.6, 4.2, 12, 3.2, 6, 'gable', 'v'), P(1.7, 10.4, -1.2, 7, 2.7, 6.4, 'gable', 'u'), P(4.9, 9.4, 3, 7.7, 2.7, 5.55, 'gable', 'v'), P(2.9, 10.4, -12, -1.2, 2.7, 5.8, 'gable', 'v'),
      P(-10.3, 4.2, 11.9, 15.3, 2.55, 3.3, 'shed', 'u', { eaves: [3.3, 2.55], open: true })],
    style: { ...siding('#eff0ee', '#505154', '#f4f4f1'), wall: 'wood' }, fit: { ...inside(base(.15)), streetDetails: [front(P, -10.2, 4.15, 15.2, (g, f) => {
      const wood = '#5b3428'; g.box(f, 0, 0, f.L, .14, 0, 3.2, '#b9b6ae', 'CONCRETE'); g.box(f, 0, 2.28, f.L, .3, 0, .22, wood, 'WOOD', { back: true, bottom: true }); for (const u of [.25, 2.9, 5.5, 8.2, 10.95, 13.85]) g.box(f, u, .1, .25, 2.2, 0, .25, wood, 'WOOD', { back: true });
      for (const u of [0, f.L - .2]) g.box(f, u, 2.28, .2, .3, -.2, 3, wood, 'WOOD', { bottom: true }); g.box(f, f.L - .27, .1, .25, 2.2, -2.85, .25, wood, 'WOOD', { back: true });
    }, { near: false })] }, driveway: { path: [P.world(11, -5.2), P.world(18.5, -5.2), P.world(23.5, 3), P.world(23.5, 33.8)], widths: [7, 6, 4, 4], material: 'concrete' },
    add: [...[[.104, .8], [.185, .85], [.235, .8], [.453, .9], [.505, .9]].map(([u, w]) => framed(sash(u, w, null, .35, 1.55), '#26272a')), door(.321, '#4a2c21', .6), door(.366, '#4a2c21', .6), framed(gableLight(.344, .6, 3.5, 1.35), '#26272a'),
      { ...framed(sash(.637, .8, null, .35, 1.6), '#26272a'), wallAt: P.world(2.75, 7) }, ...[.825, .879].map((u, i) => ({ ...framed(sash(u, 1, null, .4, 1.7), '#26272a'), wallAt: P.world([6.7, 7.85][i], 7.7) })), { ...framed(sash(.108, .8, null, .35, 1.6, 'right'), '#26272a'), wallAt: P.world(1.7, 9.4) },
      ...[[.625, -3], [.775, -6.6]].map(([u, v]) => ({ ...overhead(u, 2.75, 2.15, 'right', '#f1f1ee'), wallAt: P.world(10.4, v) }))],
  }],
]);
P = lot(751.87, 2033.89, 3.106, 229.34, 229.34, 24.5);
picture(5780, 'Wise Street', [748.06, 2060.38], [
  // Small white garage behind the willow: a low-pitched metal roof with green edges and a bright blue door.
  [795453579, {
    extra: { front: 3.106, ...P.outline([-2.4, -3.7], [2.3, -3.7], [2.3, 4.1], [-2.4, 4.1]) }, parts: [P(-2.4, 2.3, -3.7, 4.1, 2.45, 3.45, 'gable', 'v')], style: steelRoof(siding('#e9e9e3', '#d3dcd5', '#4f8069')), fit: inside(base(.12)), driveway: P.gravel(-.1, 4.1, 3),
    add: [overhead(.489, 2.6, 2.1, 'front', '#1f4fae')],
  }],
]);
P = lot(862.26, 1895.08, 4.7412, 232.26, 232.26, 9);
picture(5781, 'Woodward Street', [848.56, 1919.39], [
  // White lap garage with a loft: two white doors with a narrow brown door between them, one window up in the steep gable, and a
  // green-cased window on the side facing the shed.
  [140329297, {
    extra: { front: 4.7412, ...P.outline([-2.8, -3.5], [4.9, -3.5], [4.9, 3.3], [-2.8, 3.3]) }, parts: [P(-2.8, 4.9, -3.5, 3.3, 3, 6.4, 'gable', 'v')], style: siding('#e4e7e5', '#7d7f82', '#eceeeb'), fit: inside(base(.3)), driveway: P.gravel(1.1, 3.3, 7),
    add: [overhead(.318, 2, 2.1, 'front', '#eceeec', { windows: 3 }), man(.571, 'front', '#6a5546', .7), overhead(.831, 2.15, 2.1, 'front', '#eceeec'), gableLight(.513, .75, 3.8, 1.2), framed(sash(.559, .8, null, .75, 1.3, 'right'), '#64806c')],
  }],
]);
P = lot(1393.59, 1980.76, 4.7253, 236.17, 236.17, 15.5);
picture(5782, 'East Herriman Street', [1371.84, 1974.92], [
  // Tan-cream brick block without an opening on the street sides, green shingles on a hip roof with wide green eaves and a green downspout.
  [975679292, {
    extra: { front: 4.7253, ...P.outline([-3, -3.4], [2.4, -3.4], [2.4, 3.5], [-3, 3.5]) }, parts: [P(-3, 2.4, -3.4, 3.5, 2.4, 3.85, 'hip', 'v')], style: brick('#c3b8a4', '#81957f', '#46624f'), fit: { ...inside(base(.12, '#b7b0a2')), ...shop }, add: [drain(.028)],
  }],
]);
P = lot(1392.68, 4412.82, .0155, 214.71, 214.71, 20);
picture(5783, 'South Mitchell Avenue', [1354.96, 4397.64], [
  // Long off-white ribbed-steel building with dark brown edges: a low gable roof that reaches far out over the walk along the north side,
  // a row of small windows and doors under it, and three sliding windows in the west end.
  [1847134066, {
    kind: 'commercial', from: 'shed', extra: { front: .0155, ...P.outline([-17, -7.5], [17, -7.5], [17, 6.6], [-17, 6.6]) }, parts: [P(-17, 17, -6.5, 5.5, 4.45, 5.25, 'gable', 'u'), P(-17.3, 17.3, 5.5, 8, 4.22, 4.5, 'shed', 'u', { eaves: [4.5, 4.22], open: true }), P(-17.3, 17.3, -8, -6.5, 4.3, 4.48, 'shed', 'u', { eaves: [4.3, 4.48], open: true }), ...rooms(P, 4.4, [-17, -13.5, 5.5, 7.9])],
    style: steel('#dfe1da', '#77695c', '#4a4039'), fit: { ...inside(base(.12)), ...shop },
    add: [...[4.1, -.85, -4.45].map((v, i) => glass('right', [.191, .569, .844][i], [1.8, 1, .95][i], 1.05, 1, '#55483f', [2, 1])), ...[.176, .256, .312, .382, .482, .588].map(u => glass('front', u, .8, 1.05, 1.1, '#55483f')), glass('front', .868, 1.8, 1.05, 1.1, '#55483f', [2, 1]), man(.218, 'front', '#6a5a4d'), man(.712, 'front', '#6a5a4d')],
  }],
]);
P = lot(1199.16, -2276.64, 6.2818, 250.93, 250.93, 17);
picture(5784, 'West Sioux Drive', [1185.59, -2296.6], [
  // Low shed under the pines in olive-brown ribbed steel with dark corners and a brown roof, no opening on the road side.
  [80911375, {
    kind: 'garage', from: 'shed', extra: { front: 6.2818, ...P.outline([-2.2, -3.3], [5, -3.3], [5, 1.1], [-2.2, 1.1]) }, parts: [P(-2.2, 5, -3.3, 1.1, 2.2, 3.2, 'gable', 'u')], style: steel('#7d7762', '#7c6355', '#463d35'), fit: { ...inside(base(.06)), ...shop },
  }],
]);
P = lot(-211.93, 2192.08, 6.2994, 229.55, 229.55, 28.25);
picture(5788, 'West 3rd Street', [-216.12, 2161.02], [
  // Small white lap house standing high on ribbed white skirting, a low gable toward the street: a half-glazed door up wooden steps with
  // rails, one window at the left and a dish at the right eave.
  [1014456500, {
    extra: { front: 6.2994, ...P.outline([-4.6, -3.5], [1.75, -3.5], [1.75, 3.4], [-4.6, 3.4]) }, parts: [P(-4.6, 1.75, -3.5, 3.4, 3.2, 4.7, 'gable', 'v')], style: siding('#e9e9e0', '#a3a4a4', '#f2f2ee'), fit: { ...inside(P.raise(.95, '#dcdfde', 'concrete')), streetDetails: [side(P, 'right', 1.75, -3.5, 3.4, (g, f) => disc(g, f, .5, 3.75, .33, .5, '#8d9092'))] },
    add: [door(.622, '#f1f1ee', .5), stoop(.52, .724, .5, { railing: true, postColour: '#a67c55', colour: '#a67c55', concreteColour: '#96785a' }), sash(.323, .95, null, 1, .95), { kind: 'lantern', face: 'front', u: .74 }, sash(.319, .7, null, .9, 1.1, 'right')],
  }],
]);
P = lot(-656.29, 1307.91, 6.262, 233.19, 233.19, 29.5);
picture(5789, 'Bryan Street', [-654.12, 1275.75], [
  // White ribbed-steel garage whose roof runs much farther down on the right than on the left: a white overhead door right of the peak,
  // a narrow window and the meter boxes at the left end, and a lower part behind the big tree.
  [730371449, {
    extra: { front: 6.262, ...P.outline([-8.3, -3.1], [6.9, -3.1], [6.9, 3.4], [-3, 3.4], [-3, 2.3], [-8.3, 2.3]) }, parts: [P(-3, 6.9, -3.1, 3.4, 1.65, 4, 'gable', 'v', { ridgeAt: P.world(.35, 0), eaves: [2.8, 1.65] }), P(-8.3, -3, -3.1, 2.3, 2.2, 2.75, 'gable', 'u')],
    style: steel('#e9ecec', '#d5d8d8', '#f1f2f0'), fit: { ...inside(base(.06)), ...shop, streetDetails: [front(P, -3, 6.9, 3.4, (g, f) => { g.box(f, .5, 1, .35, 1.25, 0, .16, '#6f777d', 'PLAIN').box(f, 6.6, .95, .42, .62, 0, .03, '#b9a89b', 'PLAIN'); })] }, driveway: P.gravel(1.7, 3.4, 6),
    add: [overhead(.655, 3, 2.02, 'front', '#eef0ef'), glass('front', .431, .5, 1.35, .75, '#e9eae7')],
  }],
]);
P = lot(-466.14, 1294.32, 6.336, 234.23, 234.23, 20);
picture(5766, 'Miller Street', [-503.16, 1312.4], [], [
  // Over the fence: a white lap lean-to along the back of the big white house, under a low dark roof.
  [146984619, siding('#e6e9e7', '#55575a', '#e9ebe8'), { parts: [P(-1, 3.2, -4, 4, 2.6, 3.7, 'shed', 'v', { eaves: [2.6, 3.7] }), P(-3.4, -1, -1.5, .6, 2.2, 2.5, 'shed', 'v', { eaves: [2.2, 2.5] })] }],
]);
picture(5770, 'Locust Street', [244.97, 2058.06], [], [
  // Behind the street tree, one low white wall under a dark flat-looking roof at the end of the electric supply store.
  [965829981, siding('#e8e9e6', '#5d6164', '#e9e9e4')],
]);
picture(5787, 'Liv 228', [-1085.72, -2661.12], [], [
  // Weathered dark wood shed with a blue-grey metal roof, across the field from the big barn.
  [82718119, { ...steelRoof(siding('#6c654d', '#9ba6b2', '#6c654d')), wall: 'wood' }, { extra: { fit: { blankFaces: ['front', 'back', 'left', 'right'] } } }],
]);
P = lot(760.83, 2043.91, 3.1073, 229.25, 229.25, 14.5);
picture(5780, 'Wise Street', [748.06, 2060.38], [
  // Brown-red brick ranch under a green ribbed-steel roof: a brick chimney through the front slope, two doors with a white-cased window
  // between them and another past the second door.
  [83461023, {
    extra: { front: 3.1073, ...P.outline([-7.5, -3.8], [4.3, -3.8], [4.3, 3.8], [-7.5, 3.8]) }, parts: [P(-7.5, 4.3, -3.8, 3.8, 2.85, 4.4, 'gable', 'u')], style: { ...steelRoof(brick('#a3725a', '#6fa892', '#eeece5')), wall: 'variegated-brick' }, fit: inside(P.raise(.4)),
    add: [P.chimney(-4.2, 1, 5, '#9a6750', 1.1, .7), door(.085, '#d9dad2', .5), sash(.322, 1, null, .95, 1.25), { kind: 'lantern', face: 'front', u: .415 }, door(.492, '#f1f1ee', .55), stoop(.432, .551, 1, { concreteColour: '#a9705a' }), sash(.703, .85, null, .95, 1.15), sash(.421, .5, null, 1.1, .9, 'left')],
  }],
]);
picture(5776, 'Easton Street', [591.5, 810.1], [], [
  // Pale sage lap house beside the whitewashed garage: grey shingles and one blank gable end.
  [1033117583, siding('#cdd0b8', '#a5a1a1', '#e3e6e5'), { extra: { fit: { blankFaces: ['right'] } } }],
]);
empty(823000499, 5768, 'bare gravel lot, May 2026', [325.51, 2277.15]);
empty(530588937, 5769, 'open lawn, June 2026', [737.32, 359.52]);

P = lot(-508.16, 1813.12, 3.1576, 231.17, 231.17, 26.25);
picture(5791, 'Clay Street', [-504.86, 1841.8], [
  // One-car garage at the end of the gravel tracks: ribbed white steel, dark brown roof edges, one wide door filling its low gable front.
  [920990704, {
    kind: 'garage', from: 'shed', extra: { front: 3.1576, ...P.outline([-1.7, -3.4], [2.1, -3.4], [2.1, 3.4], [-1.7, 3.4]) }, parts: [P(-1.7, 2.1, -3.4, 3.4, 2.3, 2.9, 'gable', 'v')], style: steel('#e9ecee', '#bcc5ca', '#75665c'), fit: { ...inside(base(.06)), ...shop },
    add: [overhead(.5, 3, 2.08, 'front', '#eef0f0')],
  }],
]);
P = lot(511.85, 874.5, 1.5964, 239.57, 239.57, 25.75);
picture(5794, 'Burnam Road', [539.65, 864.49], [
  // Pale green lap garage behind the pale green house: cream roof edges and one cream door right of the wall's middle.
  [741, {
    kind: 'garage', from: 'garage', extra: { front: 1.5964, ...P.outline([-1.9, -3.9], [2.35, -3.9], [2.35, 3.9], [-1.9, 3.9]) }, parts: [P(-1.9, 2.35, -3.9, 3.9, 2.4, 3.45, 'gable', 'v')], style: siding('#bfc18c', '#93847a', '#efe9da'), fit: inside(base(.1)),
    add: [overhead(.576, 2.5, 2.05, 'front', '#eadfca')],
  }],
]);
P = lot(-360.0, 256.0, 1.571, 232.13, 232.13, 34.75);
picture(5800, 'Fair Street', [-320.25, 268.5], [
  // Grey lap garage behind the grey ranch: a white door at the left, two small sliding windows and a blue door, concrete along the front.
  [411, {
    kind: 'garage', from: 'garage', extra: { ...P.outline([-3.9, -3], [3.9, -3], [3.9, 3], [-3.9, 3]) }, parts: [P(-3.9, 3.9, -3, 3, 2.55, 3.8, 'gable', 'v')], style: siding('#918c8c', '#a39c96', '#e9e8e4'), fit: inside(base(.1)), driveway: { path: [[-357, 255.6], [-352, 255.6], [-350.5, 258.1], [-338.5, 258.1]], widths: [7, 7, 2.2, 2.2], material: 'concrete' },
    add: [overhead(.25, 2.35, 1.95, 'front', '#f0f1f1', { panel: 'flush' }), glass('front', .487, .65, 1.15, .62, '#f0f1f1', [2, 1]), glass('front', .635, .65, 1.15, .62, '#f0f1f1', [2, 1]), man(.776, 'front', '#5f789a')],
  }],
]);
P = lot(1268.67, 363.56, 1.6087, 243.62, 243.62, 9.25);
picture(5801, 'Litton Road', [1306.25, 385.62], [
  // The school's equipment building: white ribbed steel over a green foot, green corners and a green gable roof; nothing opens toward the road.
  [823001124, {
    kind: 'garage', from: 'garage', extra: { front: 1.6087, ...P.outline([-4.1, -7.4], [3.7, -7.4], [3.7, 7.4], [-4.1, 7.4]) }, parts: [P(-4.1, 3.7, -7.4, 7.4, 3.25, 4.4, 'gable', 'v')], style: steel('#e2e7ec', '#6d9583', '#3e6a54'), fit: { ...inside(base(.08, '#3f6b55')), ...shop },
    add: [...['front', 'back', 'left', 'right'].map(f => wainscot(f, 0, 1, 1, '#3f6b55', 'metal')), shut(vent(.718, 1.55, 'front', .28, .5, '#dfe5ea'), null)],
  }],
]);
P = lot(1333.28, -2307.12, 4.7227, 248.73, 248.73, 29.75);
picture(5802, 'West Sioux Drive', [1291.64, -2300.59], [
  // Brown brick equipment house in its gravel yard: a metal edge around the flat roof, a tan door, a switch box on four pipes and a white cabinet.
  [84559002, {
    from: 'commercial', maxDistance: 45, extra: { front: 4.7227, ...P.outline([-4.45, -1.95], [4.5, -1.95], [4.5, 1.95], [-4.45, 1.95]) }, driveway: { path: [[1330.6, -2309.3], [1311.5, -2309.3], [1309, -2310], [1306, -2310.3], [1302, -2310.3], [1297.6, -2310.3]], widths: [19.2, 19.2, 8, 5, 8, 12], material: 'gravel' }, parts: [P(-4.45, 4.5, -1.95, 1.95, 3.35, 3.35, 'flat', 'u')], style: brick('#94705f', '#d8d5cc', '#6d655c'),
    fit: { ...inside(base(.08)), ...shop, streetDetails: [front(P, -4.45, 4.5, 1.95, (g, f) => {
      g.box(f, 4, 1.8, 1, 1.32, 0, .28, '#a9adad', 'METAL', { bottom: true }); for (let i = 0; i < 4; i++) g.box(f, 4.12 + i * .22, .05, .1, 1.75, .05, .1, '#b9bcba', 'METAL');
      g.box(f, 6.4, .06, 2.25, 1.44, .1, .8, '#e6e6e0', 'METAL').box(f, 7.51, .1, .03, 1.36, .9, .015, '#8c8f8c', 'PLAIN'); for (const u of [7.36, 7.62]) g.box(f, u, .85, .08, .08, .9, .03, '#2f3133', 'PLAIN');
      g.box(f, .25, 1.5, .6, .4, 0, .03, '#e9e8e2', 'PLAIN').box(f, .72, .85, .36, .44, 0, .14, '#c3c7c3', 'METAL').box(f, .85, .05, .06, .8, .03, .06, '#c3c7c3', 'METAL').box(f, 8.6, 2.95, .14, .1, 0, .12, '#d8d8d2', 'PLAIN');
    })] },
    add: [man(.324, 'front', '#a9855a', 1.1)],
  }],
]);
P = lot(-81.53, 285.1, 3.112, 226.17, 226.17, 20);
picture(5799, 'Simpson Park', [-104.6, 326.25], [
  // Pool house between the slides: sand-coloured block over a red-brown foot, a low brown shingle roof with dark red edges, a shuttered
  // counter, two small vents and the pool's oval badge on the south gable.
  [983, {
    kind: 'commercial', from: 'shed', extra: { front: 3.112, ...P.outline([-4.9, -6.7], [3.3, -6.7], [3.3, 6.7], [-4.9, 6.7]) }, parts: [P(-4.9, 3.3, -6.7, 6.7, 3.75, 5.4, 'gable', 'v')], style: { wall: 'block', wallColour: '#dcc99c', roofColour: '#94776d', trim: '#6e3f38' },
    fit: { ...inside(base(.12)), ...shop, noSign: true, streetDetails: [front(P, -4.9, 3.3, 6.7, (g, f) => {
      g.box(f, 3.3, 1.43, 1.15, 1.12, 0, .05, '#4e2a29', 'PLAIN'); for (const u of [.25, 1.9]) g.box(f, u, 2.55, .42, .26, 0, .04, '#5a3a31', 'PLAIN'); g.box(f, 3.72, 3.12, .3, .16, 0, .22, '#4b4a48', 'PLAIN');
      g.label(f, 5.35, 1.7, 2.05, 1.8, .04, 'pool badge', '#ffffff', { drawLettering: (c, w, h) => {
        const oval = (x, y, a, b, colour) => { c.fillStyle = colour; c.beginPath(); c.ellipse(w * x, h * y, w * a, h * b, 0, 0, Math.PI * 2); c.fill(); };
        oval(.5, .5, .49, .42, '#eef1ea'); oval(.17, .42, .15, .2, '#8cc1a4'); oval(.83, .42, .15, .22, '#6f9560'); oval(.5, .36, .28, .27, '#5d83bb'); oval(.6, .24, .15, .15, '#3f5a9d'); oval(.45, .55, .3, .16, '#c3d5e8');
        c.textAlign = 'center'; c.font = `italic bold ${h * .15}px Georgia, serif`; c.lineWidth = h * .03; c.strokeStyle = '#eef1ea'; c.strokeText('Chilli Bay', w * .5, h * .62); c.fillStyle = '#2f4d8c'; c.fillText('Chilli Bay', w * .5, h * .62);
      } });
    })] },
    add: ['front', 'back', 'left', 'right'].map(f => wainscot(f, 0, 1, 1.43, '#85463d', 'block')),
  }],
]);
P = lot(-32.95, 424.95, 1.5708, 220.57, 220.57, 38.5);
picture(5798, 'Walnut Street', [-5.81, 404.47], [
  // Park restrooms behind the oak: red-brown brick between three blue doors on the front, tan block on the gable ends, a green-grey roof.
  [506, {
    extra: { front: 1.5708 }, kind: 'commercial', from: 'shed', parts: [P(-3.25, 3.25, -3.5, 3.5, 2.7, 3.5, 'gable', 'u')], style: brick('#8d6255', '#7c8a83', '#d9d5c9'), fit: { ...inside(base(.08)), ...shop },
    add: [wainscot('left', 0, 1, 2.7, '#b9ac95', 'block'), wainscot('right', 0, 1, 2.7, '#b9ac95', 'block'), wainscot('back', 0, 1, 2.7, '#b9ac95', 'block'), ...[-1.7, .15, 2.2].map((u, i) => man([.238, .523, .838][i], 'front', '#8299b8', .85))],
  }],
]);
P = lot(1660.9, 1393.57, 3.116, 226.4, 226.4, 13);
picture(5795, 'East Bridge Street', [1674.68, 1432.6], [
  // White steel carport on slim posts beside the gravel court.
  [2364702422, {
    kind: 'carport', from: 'shed', extra: { front: 3.116, ...P.outline([-3.1, -3.2], [2.5, -3.2], [2.5, 3.2], [-3.1, 3.2]), coverPosts: [[-3, 3.05], [2.4, 3.05], [-3, 0], [2.4, 0], [-3, -3.05], [2.4, -3.05]].map(p => P.world(...p)), coverPostWidth: .08, coverThickness: .06 },
    parts: [P(-3.1, 2.5, -3.2, 3.2, 1.85, 2.6, 'gable', 'v')], style: { form: 'carport', roof: 'gable', roofColour: '#eceeee', trim: '#c9cccb', roofMaterial: 'metal', metalPanelWidth: .25 },
  }],
]);
P = lot(1667.29, 1390.78, 3.1196, 226.33, 226.33, 11.75);
picture(5795, 'East Bridge Street', [1674.68, 1432.6], [], [
  // White horizontal-ribbed steel garage with a rounded roof: a wide roll-up door at the left, a grey door at the right, dark brown edges.
  [2426198247, steel('#e9ecec', '#dfe2e1', '#6d5f55'), {
    kind: 'garage', from: 'shed', outline: P.outline([-3, -3.2], [2.65, -3.2], [2.65, 3.2], [-3, 3.2]).poly, parts: [{ ...P(-3, 2.65, -3.2, 3.2, 2.45, 3.4, 'gambrel', 'v'), gambrelBreak: [.36, .72] }],
    extra: { fit: { ...base(.05), ...shop, streetDetails: [front(P, -3, 2.65, 3.2, (g, f) => {
      for (const u of [0, 5.53]) g.box(f, u, 0, .12, 2.45, 0, .03, '#6d5f55', 'PLAIN'); g.box(f, .4, .05, 3, 2.42, 0, .02, '#8b8580', 'PLAIN').box(f, .46, .05, 2.88, 2.36, .02, .015, '#eef0f0', 'METAL'); for (let y = .35; y < 2.3; y += .32) g.box(f, .46, y, 2.88, .02, .035, .006, '#cfd3d3', 'PLAIN');
      g.box(f, 4.08, .05, .95, 2.02, 0, .03, '#8b8580', 'PLAIN').box(f, 4.13, .05, .85, 1.97, .03, .015, '#c3c4bf', 'PLAIN').box(f, 3.6, 1.55, .22, .4, 0, .14, '#6a5a4c', 'PLAIN');
    })] } },
  }],
]);
P = lot(1656.66, 1402.73, 3.116, 226.54, 226.54, 22);
picture(5795, 'East Bridge Street', [1674.68, 1432.6], [
  // The trailer's covered deck: a flat white steel roof on slim posts, wooden rails, brown boards and lattice down to the gravel.
  [2240444065, {
    kind: 'carport', from: 'shed', extra: { front: 3.116, ...P.outline([-2, -2.9], [2, -2.9], [2, 2.9], [-2, 2.9]), coverPosts: [[1.9, 2.8], [1.9, 0], [1.9, -2.8], [-.6, 2.8]].map(p => P.world(...p)), coverPostWidth: .08, coverPostColour: '#8f9492', coverThickness: .08 },
    parts: [P(-2, 2, -2.9, 2.9, 2.75, 2.75, 'flat', 'v')], style: { form: 'carport', roof: 'flat', roofColour: '#e9ecec', trim: '#dfe2e1', roofMaterial: 'metal', metalPanelWidth: .3 },
    fit: { streetDetails: [front(P, -2, 2, 2.8, (g, f) => {
      const wood = '#7d5c45', rail = '#8c7360';
      g.box(f, .6, .72, 3.4, .1, -5.6, 5.6, '#9a7c62', 'WOOD', { back: true }).box(f, .6, .45, 3.4, .28, -.04, .06, wood, 'WOOD').box(f, .6, .02, 3.4, .43, -.05, .04, '#a9947e', 'WOOD').box(f, 3.95, .02, .05, .72, -5.6, 5.6, '#7d6653', 'WOOD', { back: true });
      for (const y of [1.2, 1.62]) g.box(f, 1.4, y, 2.6, .07, -.04, .05, rail, 'WOOD', { back: true }).box(f, 3.94, y, .05, .07, -5.6, 5.6, rail, 'WOOD', { back: true }); for (const u of [1.4, 2.65, 3.92]) g.box(f, u, .8, .08, .86, -.05, .08, rail, 'WOOD', { back: true });
      for (let i = 0; i < 3; i++) g.box(f, .6, .02, .8, .54 - .18 * i, .28 * i, .28, wood, 'WOOD');
    })] },
  }],
]);
empty(614832029, 5793, 'open lawn, June 2026', [1144.82, 930.18]);

// ================================================= Second look: buildings earlier rows had drawn from an older or farther picture

P = lot(721.19, -1584.33, 6.2765, 252.7, 252.7, 30.5);
picture(5792, 'Harvest Drive', [769.93, -1587.39], [
  // Red steel shop under a silver gable roof, seen from the drive on its east side: two pale blue wall panels, a slider, a white door with a
  // glazed strip and a white overhead door with three lights; a lower lean-to at the south end, half of it open.
  [879501995, {
    extra: { front: 6.2765, ...P.outline([-4.9, -11.1], [5.7, -11.1], [5.7, -4.6], [6.2, -4.6], [6.2, 9.4], [-4.9, 9.4]), workshop: undefined }, maxDistance: 60,
    parts: [P(-4.9, 6.2, -4.6, 9.4, 3.65, 5, 'gable', 'v'), P(-4.9, 5.7, -11.1, -8.7, 2.65, 2.97, 'shed', 'u', { eaves: [2.65, 2.97] }), P(-4.9, 5.7, -8.7, -4.6, 2.97, 3.5, 'shed', 'u', { eaves: [2.97, 3.5], ...open('#cdd3d6', 1, .12) })],
    style: steel('#8a3a34', '#b4bcc4', '#b9bfc4'), fit: { ...inside(base(.03)), ...shop, streetDetails: [side(P, 'left', -4.9, -4.6, 9.4, (g, f) => {
      const pale = '#a9b9c6', frame = '#e6e8e6', dark = '#39434b';
      for (const [u, w] of [[1, .9], [12.2, .8]]) g.quad(f, u, .02, w, 3.55, .03, pale, 'METAL');
      g.box(f, 3.42, 1.1, 1.36, 1.14, .05, .05, frame).quad(f, 3.5, 1.18, .58, .98, .06, dark, 'GLASS').quad(f, 4.12, 1.18, .58, .98, .06, '#7d8a92', 'GLASS');
      g.box(f, 5.8, .02, 1.14, 2.42, .05, .05, frame).quad(f, 5.88, .06, .98, 2.3, .07, '#eceeea', 'DOOR').quad(f, 6.4, .9, .2, 1.15, .08, dark, 'GLASS');
      g.box(f, 6.95, .02, 4.25, 3.1, .05, .05, '#cfd3d2').quad(f, 7.07, .04, 4.01, 2.96, .07, '#edefec'); for (const y of [.62, 1.2, 1.78, 2.4]) g.quad(f, 7.07, y, 4.01, .025, .08, '#c3c7c5'); for (const u of [7.5, 8.72, 9.94]) g.quad(f, u, 1.98, .78, .26, .08, dark, 'GLASS');
    })] },
    add: [{ kind: 'cladding', face: 'front', u0: .099, u1: .198, y0: -.05, y1: 3.6, material: 'metal', colour: '#a9b9c6' }, overhead(.52, 5.2, 3.1, 'front', '#b9bfc4', { panel: 'flush' }), boards('right', .063, .122, -.05, 3.6, '#a9b9c6', 'metal'), boards('right', .605, .668, -.05, 3.6, '#a9b9c6', 'metal')],
  }, 3647, 506, 507],
]);
P = lot(518.4, 887.55, 1.551, 240.0, 240.0, 19.25);
picture(5794, 'Burnam Road', [539.65, 864.49], [
  // Sage green lap ranch on a white foundation, pale brown roof: louvred front gable with a shuttered pair and a single sash, white storm door
  // in the angle, a deck with white rails and wooden steps down its driveway end.
  [748, {
    again: true, parts: [P(-8.9, 8.2, -4.4, 3.6, 2.95, 4.55, 'gable', 'u'), P(1.3, 8.3, -.2, 4.5, 2.95, 4.45, 'gable', 'v')], style: siding('#b0b887', '#94837a', '#efeee6'), fit: { ...inside(base(.45, '#e3e3de')), wallEaves: 'split', streetDetails: [front(P, 1.3, 8.3, 4.5, (g, f) => {
      g.face([f.p(2, 3.62, .04), f.p(5, 3.62, .04), f.p(3.5, 4.27, .04)], '#e6e8de', 'PLAIN', f.n); for (const [y, w] of [[3.7, 2.5], [3.84, 1.86], [3.98, 1.22], [4.12, .58]]) g.quad(f, 3.5 - w / 2, y, w, .035, .055, '#a3a89a');
    })] },
    add: [...[[-5.7, 3.6], [-2.8, 3.6], [3.3, 4.5]].map(([u, v]) => ({ ...shut(grid(pair((u + 8.9) / 17.2, 1.5, .7, 1.35), [2, 2]), '#262a2e'), wallAt: P.world(u, v) })), { ...shut(grid(sash(.909, .8, null, .7, 1.35), [2, 2]), '#262a2e'), wallAt: P.world(6.75, 4.5) },
      { ...door(.505, '#f0f0ec', .6), wallAt: P.world(-.1, 3.6) }, porch(.015, .546, 1.9, 'none', 0, { railing: true, colour: '#eceeec', postColour: '#eceeec', stepSide: 'right', deckColour: '#8f7a66', skirtColour: '#6d5a4a' }),
      ...[2.3, -2.6].map(v => grid(sash((4.5 - v) / 8.9, .75, null, .75, 1.35, 'right'), [2, 2]))],
  }],
]);
P = lot(-784.67, 2091.39, 1.5513, 231.55, 231.55, 19.25);
picture(5772, 'Woodrow Avenue', [-761.96, 2091.07], [
  // Brown-brick ranch under one broad hip roof with two hipped wings toward the street: black garage door between lanterns in the left one, a wide
  // white window wall behind a low brick wall with planters, two rocking chairs, hydrangeas along it; flat white patio roof at the back.
  [948131536, {
    extra: { front: 1.5513, ...P.outline([-9.6, -4.6], [7.9, -4.6], [7.9, 6.9], [3.1, 6.9], [3.1, 4.4], [-4.6, 4.4], [-4.6, 6.8], [-9.6, 6.8]) },
    parts: [P(-9.4, 7.8, -4.6, 4.4, 2.7, 4.7, 'hip', 'u'), P(-9.6, -4.6, -.2, 6.8, 2.7, 3.85, 'hip', 'v'), P(3.1, 7.9, -.2, 6.9, 2.7, 3.85, 'hip', 'v')],
    style: brick('#8c6a50', '#8d7a70', '#f1f1ee'), driveway: P.drive(-7.2, 6.8, 3.6), fit: { ...inside(base(.2)), wallEaves: 'split', streetDetails: [front(P, -4.6, 1, 6.6, (g, f) => {
      const bricks = '#7d5d46', stone = '#8f938e', black = '#23262a';
      g.box(f, 0, -.15, 5.6, 1, 0, .25, bricks, 'BRICK', { back: true }).box(f, -.03, .85, 5.66, .06, .03, .31, '#93745c', 'BRICK', { back: true });
      for (const u of [.05, 4.75]) g.box(f, u, .91, .8, .24, -.02, .22, stone, 'CONCRETE', { back: true }).box(f, u + .06, 1.15, .68, .14, -.05, .16, '#7f9a4a', 'PLAIN', { back: true }).box(f, u + .2, 1.27, .3, .07, -.06, .12, '#e2c64a', 'PLAIN', { back: true });
      for (const u of [1.55, 3.95]) { g.box(f, u, .38, .56, .06, -.95, .5, black, 'WOOD').box(f, u, .44, .56, .78, -1.42, .05, black, 'WOOD', { back: true }); for (const k of [-.02, .53]) g.box(f, u + k, .02, .05, .66, -.95, .5, black, 'WOOD', { back: true }); }
      g.box(f, 2.65, .5, .8, .04, -1, .5, black, 'WOOD');
    })] },
    add: [cover(P, -7, .4, -8.8, -4.7, 3.2, '#e9ebea'), P.chimney(.2, -.9, 5.45, '#7a5a49', .95, .6), { ...overhead(.137, 2.8, 2.15, 'front', '#2b2e35'), wallAt: P.world(-7.2, 6.8) }, ...[.026, .251].map((u, i) => ({ kind: 'lantern', face: 'front', u, wallAt: P.world([-9.15, -5.2][i], 6.8) })),
      { ...shut(triple(.451, 3.9, .55, 1.6), '#22262b'), wallAt: P.world(-1.7, 4.4) }, { ...door(.68, '#efeee9', .5), wallAt: P.world(2.3, 4.4) }],
    planting: [[-3.4, 1.4, 1.05, '#6f9b46'], [-1.2, 1.5, 1.1, '#6f9b46'], [.8, 1.4, 1.1, '#6f9b46'], [-2.3, .9, .6, '#8a9a4c'], [-.1, .9, .6, '#8a9a4c']].map(([u, w, h, c]) => bush((u + 9.6) / 17.5, w, h, c, 3)),
  }, 4650],
]);
P = lot(-541.6, 913.2, .464, 231.89, 231.89, 34.75);
picture(5716, 'Springhill Road', [-522.88, 878.41], [
  // The old garage has been rebuilt on its slab since the 2020 scan: a cream lap storey on a dark block foot, two sliders in white frames and a
  // charcoal barn roof.
  [760, {
    style: siding('#dcc29a', '#51555e', '#f1f0ec', { shrubs: 'none' }), extra: { ...P.outline([-2.95, -4], [2.95, -4], [2.95, 4], [-2.95, 4]), ...barnShed(P, -2.95, 2.95, -4, 4, 3, 5.7, [.2, .62], { walls: ['#dcc29a', 'SIDING'], roof: ['#51555e', 'SHINGLE'], foot: ['#5d6062', 'CONCRETE'], trim: '#f1f0ec', along: 'u' },
      front(P, -2.95, 2.95, 4, (g, f) => { for (const u of [1.3, 3.65]) { g.box(f, u, .9, 1.5, 1.15, .05, .05, '#f1f0ec'); for (const k of [.08, .79]) g.quad(f, u + k, .98, .63, .99, .06, '#4b5760', 'GLASS'); } g.quad(f, 0, .12, 5.9, .48, .015, '#5d6062', 'CONCRETE'); })) },
  }],
]);
P = lot(1036.93, 1635.18, 4.7075, 237.74, 237.74, 11);
picture(5723, 'Webster Street', [1017.94, 1637.92], [
  // The railroad's office by the tracks: pale blue-grey panels, a tan ribbed roof, a grey door, the company's board, a cage of gas bottles, a
  // window air conditioner and the wiring; two boarded doorways show as seams.
  [669867720, {
    extra: { front: 4.7075, ...P.outline([-4.9, -4.65], [7.15, -4.65], [7.15, 1.8], [-4.9, 1.8]) }, parts: [P(-4.9, 7.15, -4.65, 1.8, 3.85, 4.8, 'gable', 'u')], style: { ...steel('#c3ccd6', '#b3aa9b', '#dfe3e6'), metalPanelWidth: .62 }, fit: { ...inside(base(.05, '#a5a39e')), ...shop, streetDetails: [front(P, -4.9, 7.15, 1.8, (g, f) => {
      const seam = '#9ea8b3', grey = '#8d9499', pipe = '#a9b1b8';
      g.box(f, 1.3, 0, 1.14, 2.36, .05, .05, grey).quad(f, 1.42, .03, .9, 2.14, .07, '#9ba2a7', 'DOOR').box(f, 1.5, 1, .08, .12, .13, .06, '#d6d8d8').box(f, 1.25, 2.52, 1.24, .05, .05, .05, seam);
      g.box(f, 3.1, .08, 1.3, 1.28, .85, .8, '#8b8e8d', 'METAL').box(f, 3.2, 1.2, .72, .1, .87, .02, '#eceeed'); for (const y of [.3, .52, .74, .96]) g.quad(f, 3.16, y, 1.18, .07, .86, '#4d5152'); g.face([f.p(3.62, .62, .88), f.p(3.75, .75, .88), f.p(3.62, .88, .88), f.p(3.49, .75, .88)], '#e9edf2', 'PLAIN', f.n);
      for (const [u, w] of [[4.86, 1.2], [10.86, 1.1]]) { g.box(f, u, 2.2, w, .05, .04, .04, seam); for (const k of [0, w - .03]) g.box(f, u + k, .02, .03, 2.18, .03, .03, seam); }
      g.box(f, 5.4, 2.46, 1.76, 1.26, .06, .06, '#5a5f63').label(f, 5.42, 2.48, 1.72, 1.22, .07, 'CANADIAN PACIFIC', '#a8372f', { drawLettering: (c, w, h) => {
        c.fillStyle = '#f6f7f6'; c.fillRect(0, 0, w, h); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#a8372f'; c.font = `bold ${h * .2}px Verdana, sans-serif`; c.fillText('CANADIAN', w * .05, h * .16, w * .9); c.fillText('PACIFIC', w * .05, h * .37, w * .68);
        c.fillStyle = '#43474b'; c.fillRect(w * .05, h * .8, w * .9, h * .14); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = `bold ${h * .11}px Verdana, sans-serif`; c.fillText('CHILLICOTHE, MO', w * .5, h * .875, w * .8);
      } });
      g.box(f, 7.85, 1.7, .26, .32, .16, .16, '#c9cdd0', 'METAL').box(f, 7.95, 2.02, .05, 1.5, .08, .05, pipe).box(f, 8.42, 1.1, .05, 2.1, .08, .05, pipe).box(f, 8.15, 1.18, .18, .24, .12, .12, '#dfe2e4', 'METAL').box(f, 8.21, .05, .05, 1.13, .08, .05, pipe);
      g.box(f, 9.67, 1.28, .68, .5, .42, .42, '#eef0f0', 'METAL', { bottom: true }).quad(f, 9.73, 1.34, .56, .38, .43, '#a3a49d').box(f, 9.4, 1.24, 1.1, .05, .06, .06, seam);
      g.box(f, .02, .05, .09, 3.7, .1, .09, '#dfe3e6', 'METAL');
    })] },
  }, 2741, 2742],
]);


// ================================================= Buildings the map lacks, second part

P = lot(862.2, 1914.4, 4.7124, 231.8, 231.8, 40);
missing.push([140329297, { id: -2114007, kind: 'house', name: '', height: 3.05, ridge: 4.4, roof: 'gable', storeys: 1, front: 4.7124, ...P.outline([-5.1, -6.5], [4.1, -6.5], [4.1, 2.4], [5.2, 2.4], [5.2, 6.5], [-4.9, 6.5], [-4.9, 2.4], [-5.1, 2.4]) }, [[865.5, 1911.5, 18.994, 4, 0], [861.5, 1917.5, 12.373, 5.5, 0], [855.5, 1916.5, 14.4697, 4, 0]]]);
picture(5781, 'Woodward Street', [848.56, 1919.39], [
  // Long low house behind its carport: green ribbed roof over white walls, and in front of it a dark shingled carport on white posts with
  // braces, closed to the street with sheets of black cloth. Twigs lie thick on its roof; the mailbox hangs on a post.
  [-2114007, {
    parts: [P(-5.1, 4.1, -2.1, 2.4, 3.05, 4.4, 'gable', 'u'), P(-5.1, 4.1, -6.5, -2.1, 2.2, 3.05, 'shed', 'u', { eaves: [2.2, 3.05] }), { ...P(-4.9, 5.2, 2.4, 6.5, 2.15, 2.75, 'shed', 'u', { eaves: [2.75, 2.15], open: true }), roofColour: '#5b5a57' }],
    style: steelRoof(siding('#e3e4df', '#55715f', '#e6e7e3')), fit: { ...inside(base(.1)), blankFaces: ['front'], wallEaves: 'split', streetDetails: [
      front(P, -4.9, 5.2, 6.3, (g, f) => { g.box(f, .05, .02, 10, 2.02, -.1, .03, '#2f353f', 'PLAIN', { back: true }); }, { near: false }),
      front(P, -4.9, 5.2, 6.3, (g, f) => {
        const white = '#dfe2e0', X = [.05, 2.35, 3.95, 5.4, 7.6, 9.9];
        for (const u of X) { g.box(f, u - .08, -.1, .16, 2.2, .06, .16, white, 'WOOD', { back: true }); for (const s of [-1, 1]) if (u + s * .6 > 0 && u + s * .6 < 10) g.face([f.p(u, 1.5, .07), f.p(u + s * .1, 1.5, .07), f.p(u + s * .62, 2.02, .07), f.p(u + s * .5, 2.02, .07)], white, 'WOOD', f.n); }
        for (const u of [1.1, 4.7, 6.5, 8.7]) g.quad(f, u, .04, .05, 1.96, -.05, '#8b6a4c', 'WOOD');
        g.box(f, 3.72, 1, .46, .24, .36, .3, '#24262a', 'METAL', { back: true }).box(f, 3.8, .82, .3, .16, .1, .04, '#a8794f', 'WOOD');
        g.face([f.p(2.2, 2.42, -1), f.p(6.4, 2.42, -1), f.p(7.4, 2.72, -3.2), f.p(3, 2.72, -3.4)], '#77664f', 'PLAIN', [0, 1, 0]);
      })] },
  }],
]);
Q = lot(-300.2, 1873.4, 3.1416, 233.75, 233.75, 40);
missing.push([606508278, { id: -2114008, kind: 'shed', name: '', height: 2.65, ridge: 3.1, roof: 'gable', storeys: 1, front: 3.1416, ...Q.outline([-1.6, -3.9], [0.7, -3.9], [0.7, 0.1], [1.2, 0.1], [1.2, 3.5], [-1.6, 3.5]) }, []]);
picture(5778, 'Wilson Street', [-275.02, 1886.92], [], [
  // Two little white tin sheds in a row past the neighbour's carport, the front one with a dark open doorway and rust at its corners.
  [-2114008, steel('#c6c8c0', '#dde2de', '#a98a70'), { parts: [Q(-1.6, 1.2, .1, 3.5, 1.85, 2.2, 'gable', 'v', { minEave: 1.7 }), Q(-1.6, .7, -3.9, .1, 2.65, 3.1, 'gable', 'v')], extra: { fit: { ...inside(base(.02)), ...shop, streetDetails: [front(Q, -1.6, 1.2, 3.5, (g, f) => {
    g.quad(f, .85, .04, .95, 1.6, .02, '#34393d'); for (const u of [.02, 2.68]) g.quad(f, u, 0, .1, 1.1, .025, '#9b6f52', 'METAL');
  })] } } }],
]);
S = lot(-919.48, -1458.87, 4.341, 237.2, 237.2, 40);
missing.push([14, { id: -2114009, kind: 'house', name: '', height: 2.55, ridge: 2.85, roof: 'gable', storeys: 1, front: 4.341, ...S.outline([-8.8, -1.85], [8.8, -1.85], [8.8, 1.85], [-8.8, 1.85]) }, [[-922.5, -1466.5, 13.929, 5, 0]]]);
picture(5710, 'Liv 237', [-945.29, -1450.79], [
  // Tan mobile home with a white metal roof among the trees, end-on to the road: brown trim and shutters, a railed deck by its door, an air
  // conditioner in the end window and two dishes.
  [-2114009, {
    parts: [S(-8.8, 8.8, -1.85, 1.85, 2.55, 2.85, 'gable', 'u')],
    style: { ...steelRoof(siding('#b99f8c', '#e2e1dc', '#5b483d')), wall: 'wood', form: 'mobile' }, fit: { ...inside(base(.02, '#b99f8c', 'block')), blankFaces: ['front', 'right'], streetDetails: [side(S, 'right', 8.8, -1.85, 1.85, (g, f) => {
      const brown = '#4d3c33';
      g.box(f, 0, 1.06, 3.7, .07, .03, .03, brown, 'WOOD').quad(f, .95, 1.42, .3, .78, .03, brown, 'WOOD').quad(f, 2.05, 1.42, .3, .78, .03, brown, 'WOOD').quad(f, 1.27, 1.42, .76, .78, .03, '#4b555b', 'GLASS').box(f, 1.33, 1.45, .64, .42, .35, .35, '#e3e4e0', 'METAL', { bottom: true });
      disc(g, f, 3.05, 1.95, .43, .3, '#d5d7d6');
    }), along(S, [8.5, -1.85], [5.6, -1.85], (g, f) => { g.box(f, 0, -.1, 2.9, 2.3, 1.15, 1.15, '#b99f8c', 'WOOD').box(f, -.08, 2.2, 3.06, .07, 1.25, 1.25, '#e2e1dc', 'METAL', { bottom: true }); })] },
    driveway: { path: [[-920.5, -1446.6], [-927, -1444.3], [-932.2, -1441.5], [-936.75, -1439.1]], widths: [3.4, 3.4, 3.4, 4.2], material: 'gravel' },
    add: [shut(sash(.1, .62, null, 1.02, .72), '#43342c'), man(.585, 'front', '#e4e2da', .85), porch(.489, .932, 2, 'none', 0, { railing: true, colour: '#6d5a4c', postColour: '#6d5a4c', deckColour: '#6d5a4c', skirtColour: '#5c4b3f' })],
    planting: [bush(.145, 2.1, 1.3, '#33472b', 1)],
  }, 5484],
]);
U = lot(2706.1, 3633.5, 3.1416, 225.3, 225.3, 40);
missing.push([2273866899, { id: -2114010, kind: 'garage', name: '', height: 2.3, ridge: 3.2, roof: 'gable', storeys: 1, front: 3.1416, ...U.outline([-6.8, -2.5], [5.4, -2.5], [5.4, 2.5], [-6.8, 2.5]) }, []]);
picture(5755, 'Birch Drive', [2689.13, 3670.8], [], [
  // New sage-grey steel building on the pad beside the ranch, white corners, a white panel door and a small white grid window, a low wood lean-to at its west end.
  [-2114010, steel('#a6a79a', '#aea3a6', '#eef0ee'), { parts: [U(-6.8, 5.4, -2.5, 2.5, 2.3, 3.2, 'gable', 'u')], extra: { fit: { ...inside(base(.04)), ...shop, streetDetails: [front(U, -6.8, 5.4, 2.5, (g, f) => {
    g.box(f, 1.05, .02, 1.12, 2.16, .04, .04, '#eef0ee').quad(f, 1.15, .06, .92, 2.02, .05, '#f7f8f5', 'DOOR').box(f, 5.35, 1.05, 1.05, 1.1, .05, .05, '#eef0ee').quad(f, 5.45, 1.15, .85, .9, .06, '#4a555c', 'GLASS'); for (const u of [5.72, 6]) g.quad(f, u, 1.15, .03, .9, .07, '#eef0ee'); for (const y of [1.44, 1.73]) g.quad(f, 5.45, y, .85, .03, .07, '#eef0ee');
  }), side(U, 'left', -6.8, -2.5, 2.5, (g, f) => {
    g.box(f, .5, -.05, 2.8, 1.45, 1.1, 1.1, '#6b4b38', 'WOOD', { back: true }); g.face([f.p(.35, 1.45, 1.25), f.p(3.45, 1.45, 1.25), f.p(3.45, 2.05, 0), f.p(.35, 2.05, 0)], '#8d8b85', 'METAL', [f.n[0] * .43, .9, f.n[2] * .43]);
  }, { near: false })] } } }],
]);
V = lot(-1031.1, 226.6, 3.32, 217.85, 217.85, 40);
missing.push([78009419, { id: -2114011, kind: 'shed', name: '', height: 1.3, ridge: 2.6, roof: 'gambrel', storeys: 1, front: 3.32, ...V.outline([-1.2, -1.8], [1.2, -1.8], [1.2, 1.8], [-1.2, 1.8]) }, []]);
W = lot(-1026.3, 233.6, 3.7, 217.77, 217.77, 40);
missing.push([78009419, { id: -2114012, kind: 'shed', name: '', height: 0.95, ridge: 1.5, roof: 'gable', storeys: 1, front: 3.7, ...W.outline([-1.15, -0.7], [1.15, -0.7], [1.15, 0.7], [-1.15, 0.7]) }, []]);
picture(5738, 'Old Highway 190', [-1074.52, 277.13], [], [
  // White barn-shaped garden shed down on the lawn, put up since the last aerial picture, and a little white slatted hen house beside it.
  [-2114011, { wall: 'wood', wallColour: '#f1f1ee', roofColour: '#d9dbda', trim: '#c9cbca' }, { extra: barnShed(V, -1.2, 1.2, -1.8, 1.8, 1.4, 2.6, [.3, .7], { walls: ['#f1f1ee', 'WOOD'], roof: ['#d9dbda', 'SHINGLE'], foot: ['#d9d9d4', 'CONCRETE'] },
    front(V, -1.2, 1.2, 1.8, (g, f) => { for (const u of [.42, 1.98]) g.quad(f, u, .05, .03, 1.72, .02, '#c9cbca'); g.quad(f, .42, 1.76, 1.59, .03, .02, '#c9cbca').quad(f, 1.19, .05, .025, 1.72, .02, '#c9cbca'); })) }],
  [-2114012, { wall: 'wood', wallColour: '#4a4d4c', roofColour: '#c9ccca', trim: '#eceeec' }, { parts: [W(-1.15, 1.15, -.7, .7, .95, 1.5, 'gable', 'v', { minEave: .85 })], extra: { fit: { ...inside(base(.02)), ...shop, streetDetails: [front(W, -1.15, 1.15, .7, (g, f) => { for (const u of [0, .72, 1.46, 2.2]) g.box(f, u, 0, .1, 1, .04, .04, '#eceeec', 'WOOD'); for (const y of [.04, .5, .9]) g.box(f, 0, y, 2.3, .08, .04, .04, '#eceeec', 'WOOD'); })] } } }],
]);
X = lot(1458, 1079, 3.1416, 225.75, 225.75, 40);
missing.push([2442122611, { id: -2114013, kind: 'shed', name: '', height: 2, ridge: 3.4, roof: 'gambrel', storeys: 1, front: 3.1416, ...X.outline([-1.85, -2.45], [1.85, -2.45], [1.85, 2.45], [-1.85, 2.45]) }, []]);
picture(5751, 'East 10th Street', [1456.68, 1129.43], [], [
  // Weathered grey barn-shaped shed by the drive, dark edges, in front of the white steel building.
  [-2114013, { wall: 'wood', wallColour: '#96938d', roofColour: '#55534f', trim: '#4b4846' }, { extra: barnShed(X, -1.85, 1.85, -2.45, 2.45, 2, 3.4, [.27, .68], { walls: ['#96938d', 'WOOD'], roof: ['#55534f', 'SHINGLE'], foot: ['#6d6a64', 'CONCRETE'], trim: '#4b4846' },
    front(X, -1.85, 1.85, 2.45, (g, f) => { const dark = '#4b4846'; g.quad(f, .05, 1.98, 3.6, .08, .02, dark, 'WOOD'); for (const u of [.02, 3.6]) g.quad(f, u, 0, .08, 2, .02, dark, 'WOOD'); })) }],
]);

// Buildings the map calls houses or garages that are pictured from farther off than a house may be: their real kind is put right first.
const realKind = new Map([[879501995, 'industrial'], [829285725, 'industrial'], [759264141, 'industrial'], [167564247, 'industrial'], [339525867, 'commercial'], [84559002, 'commercial'], [2333035193, 'industrial']]);
const pass = photoPass({ name: 'Route 14 homes (round five)', homes, light, gone });
export const dec21cRoute14Pass = { ...pass, fit: b => pass.fit(['house', 'garage'].includes(b?.kind) && realKind.has(b.id) ? { ...b, kind: realKind.get(b.id) } : b),
  finish(course) {
    pass.finish(course);
    addMissing(course);
    endLane(course);
  } };

/** The buildings the map lacks go in beside their neighbours, and the trees the scan made of them come out. */
function addMissing(course) {
  const have = new Set((course?.buildings ?? []).map(b => b?.id)), trees = [];
  for (const [beside, building, crowns] of missing) {
    if (!have.has(beside) || have.has(building.id)) continue;
    course.buildings.push(building.industrialSite ? building : pass.fit(building)); trees.push(...crowns);
  }
  if (!trees.length) return;
  const old = course.photoTreeExclusions ?? [], keys = new Set(old.map(String));
  course.photoTreeExclusions = [...old, ...trees.filter(c => !keys.has(String(c)))];
}

// The service lane that comes up from the south between the plant and its parking row ended when the west hall was built: the aerial picture
// shows its paving stop at the hall's south wall, with tyre marks turning there. The map still took it on through the hall to the dock yard.
const LANE = { id: 852670080, from: [1505.82, 3210.47], pts: [[1505.82, 3210.47], [1506.43, 3200.34], [1505.44, 3115.09], [1505.3, 3092]] };
function endLane(course) {
  if (!course?.buildings?.some(b => b?.id === -2114006)) return;
  course.roads = course.roads?.map(r => r.id === LANE.id && r.pts[0][0] === LANE.from[0] && r.pts[0][1] === LANE.from[1] ? { ...r, pts: LANE.pts, b: -1 } : r);
}
