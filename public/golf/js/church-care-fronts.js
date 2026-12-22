// First Baptist Church on Edgewood Drive (0674 and 0916 principal; 4872 for the spire) and the Morningside Center with
// its steel store (4969 west end, 5162 east side), all June 2026. Site kit; ids are listed in landmark-business-fronts.js.
import { frame, group, glass } from './corridor-photo-fronts.js';

const UP = [0, 1, 0], DOWN = [0, -1, 0];
export const sides = ([x0, z0, x1, z1]) => ({ south: frame([x0, z1], [x1, z1]), north: frame([x1, z0], [x0, z0]), west: frame([x0, z0], [x0, z1]), east: frame([x1, z1], [x1, z0]) });
export const ring = ([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** Gabled block: [x0, z0, x1, z1] with its ridge along 'x' or 'z'; walls from y0, optional foot of another material up to y1. */
export function wing(g, near, far, r, axis, y0, eave, ridge, { wall, mat, roof, roofMat = 'SHINGLE', trim, out = .6, foot = null, gable = wall, gableMat = mat, hidden = () => false }) {
  const s = sides(r), [e1, e2] = axis === 'x' ? [s.west, s.east] : [s.south, s.north], [l1, l2] = axis === 'x' ? [s.south, s.north] : [s.east, s.west];
  // From afar a wall and its concrete foot are one panel.
  const side = f => { if (!foot) g.quad(f, 0, y0, f.L, eave - y0, 0, wall, mat); else { near.quad(f, 0, foot.top, f.L, eave - foot.top, 0, wall, mat).quad(f, 0, y0, f.L, foot.top - y0, .02, foot.colour, foot.mat ?? 'CONCRETE'); far.quad(f, 0, y0, f.L, eave - y0, 0, wall, mat); } };
  for (const f of [l1, l2]) {
    const half = e1.L / 2, k = (ridge - eave) / half, low = eave - out * k;
    if (!hidden(f)) side(f);
    g.face([f.p(-out, low, out), f.p(f.L + out, low, out), f.p(f.L + out, ridge, -half), f.p(-out, ridge, -half)], roof, roofMat, [f.n[0], 2.5, f.n[2]]);
    near.box(f, -out, low - .2, f.L + 2 * out, .2, out + .02, .08, trim, 'PLAIN').face([f.p(-out, low - .03, out), f.p(f.L + out, low - .03, out), f.p(f.L + out, low + out * k - .05, 0), f.p(-out, low + out * k - .05, 0)], trim, 'PLAIN', DOWN);
  }
  for (const f of [e1, e2]) {
    if (!hidden(f)) { side(f); g.face([f.p(0, eave, 0), f.p(f.L, eave, 0), f.p(f.L / 2, ridge, 0)], gable, gableMat, f.n); }
    const k = (ridge - eave) / (f.L / 2);
    for (const [u, v, a, b] of [[-out, f.L / 2, eave - out * k, ridge], [f.L / 2, f.L + out, ridge, eave - out * k]]) near.face([f.p(u, a - .2, out), f.p(v, b - .2, out), f.p(v, b + .02, out), f.p(u, a + .02, out)], trim, 'PLAIN', f.n);
  }
  return s;
}

// ---- First Baptist: a sanctuary with five brick prows along the drive, a flat-eaved school wing with brick fins, the
// white-panelled lobby between them, a long plank canopy on brick piers, and the thin white spire.
export function firstBaptist() {
  const both = group(), near = group({ near: true }), far = group({ far: true }), brick = '#87573f', roof = '#8d7567', trim = '#5a463d', white = '#eceae3', dark = '#23262a';
  const shell = { wall: brick, mat: 'BRICK', roof, trim };
  const nave = [-758.4, 1221.4, -737.6, 1253], long = [-824.8, 1204.5, -737.7, 1221.8];
  // Nave: two slopes up to a long white clerestory with its own low roof, which runs on over the lobby.
  const N = sides(nave), C = [-752.4, 1216.4, -743.4, 1252.4], cs = sides(C);
  both.walls(ring(nave), -1, 6, brick, 'BRICK').walls(ring(C), 7.6, 9.5, white, 'PLAIN');
  for (const q of [N.east, N.west]) both.face([q.p(-.9, 5.6, 1), q.p(q.L + .2, 5.6, 1), q.p(q.L + .2, 8.4, -5.6), q.p(-.9, 8.4, -5.6)], roof, 'SHINGLE', [q.n[0], 2.4, 0]);
  for (const q of [N.south, N.north]) both.face([q.p(0, 6, 0), q.p(q.L, 6, 0), q.p(q.L - 6, 8.6, 0), q.p(6, 8.6, 0)], brick, 'BRICK', q.n);
  for (const q of [cs.east, cs.west]) { both.face([q.p(-1, 9.4, 1.1), q.p(q.L + 1, 9.4, 1.1), q.p(q.L + 1, 10.7, -4.5), q.p(-1, 10.7, -4.5)], roof, 'SHINGLE', [q.n[0], 3, 0]); near.box(q, -1, 9.2, q.L + 2, .2, 1.12, .1, trim, 'PLAIN', { bottom: true }); for (let u = 1.5; u < q.L - 1.4; u += 2.35) near.quad(q, u, 8.55, 1.35, .75, .03, dark); }
  for (const q of [cs.south, cs.north]) both.face([q.p(-1.1, 9.4, 1), q.p(q.L + 1.1, 9.4, 1), q.p(q.L / 2, 10.7, 1)], q === cs.north ? roof : white, q === cs.north ? 'SHINGLE' : 'PLAIN', q.n);
  near.quad(cs.north, 0, 8, cs.north.L, 1.45, .03, roof, 'SHINGLE');
  wing(both, near, far, [-787.2, 1221.6, -769.8, 1244.3], 'z', -1.4, 5.9, 8.6, shell);
  // School wing: hipped, with a deep flat-looking eave.
  both.walls(ring(long), -1.8, 6, brick, 'BRICK').hipBand(ring([-826.2, 1203.1, -736.2, 1223.2]), 5.75, ring([-816, 1212.4, -746.4, 1213.8]), 8.1, roof, 'SHINGLE').slab(ring([-816, 1212.4, -746.4, 1213.8]), 8.1, roof, 'SHINGLE'); near.prism(ring([-809, 1200, -786.2, 1205]), -1.4, 5.4, brick, 'BRICK', { topColour: roof, topMat: 'MEMBRANE' });
  near.walls(ring([-826.2, 1203.1, -736.2, 1223.2]), 5.5, 5.76, trim, 'PLAIN').slab(ring([-826.2, 1203.1, -736.2, 1223.2]), 5.52, '#e4e0d6', 'PLAIN', DOWN);
  const f = frame([-737.6, 1253], [-737.6, 1204.5]), at = z => 1253 - z;
  // Five gabled brick prows with a dark slot of glass between each pair.
  const prows = [1248.4, 1242.1, 1235.85, 1229.6, 1223.3], h = 2.35, pop = .9, ridge = 8.5, eave = 5.75;
  for (const z of prows) {
    const u = at(z), over = 3.02, tip = 1.7;
    both.box(f, u - h, -1, 2 * h, eave + 1, pop, pop, brick, 'BRICK', { top: false, sides: false }).face([f.p(u - h, eave, pop), f.p(u + h, eave, pop), f.p(u, ridge - .55, pop)], brick, 'BRICK', f.n);
    for (const s of [-1, 1]) near.face([f.p(u + s * h, -1, 0), f.p(u + s * h, -1, pop), f.p(u + s * h, eave, pop), f.p(u + s * h, eave, 0)], brick, 'BRICK', f.t.map(x => x * s));
    const back = -4.6;
    for (const s of [-1, 1]) both.face([f.p(u + s * over, eave - .15, tip), f.p(u, ridge, tip), f.p(u, ridge, back), f.p(u + s * over, eave - .15, back)], roof, 'SHINGLE', [f.t[0] * s, 1.4, f.t[2] * s]);
    for (const s of [-1, 1]) {
      near.face([f.p(u + s * over, eave - .4, tip + .01), f.p(u, ridge - .28, tip + .01), f.p(u, ridge + .02, tip + .01), f.p(u + s * over, eave - .13, tip + .01)], trim, 'PLAIN', f.n);
      near.face([f.p(u + s * h, eave, pop + .02), f.p(u + s * (h - .7), eave, pop + .02), f.p(u, ridge - 1.4, pop + .02), f.p(u, ridge - .6, pop + .02)], white, 'PLAIN', f.n);
      near.face([f.p(u + s * over, eave - .4, tip), f.p(u, ridge - .28, tip), f.p(u, ridge - .28, pop), f.p(u + s * over, eave - .4, pop)], '#e8e4da', 'PLAIN', DOWN);
    }
    near.face([f.p(u - .55, 6.55, pop + .04), f.p(u, 6, pop + .04), f.p(u + .55, 6.55, pop + .04), f.p(u, 7.1, pop + .04)], dark, 'PLAIN', f.n);
  }
  for (const z of [1251.8, ...prows.slice(1).map(z => z + 3.12)]) {
    const u = at(z) - .78; near.quad(f, u, .2, 1.56, 5.2, .05, white);
    for (const [y, t] of [[.35, 2.2], [3.2, 2.1]]) near.quad(f, u + .12, y, 1.32, t, .065, [0, 0, .1], 'GLASS'); far.quad(f, u, .2, 1.56, 5.2, .05, '#4a5058');
  }
  // Lobby: ribbon of dark lights over white panels, glass doors in shadow below.
  near.quad(f, at(1219.6), 2.5, 6.1, 1.45, .06, white).quad(f, at(1219.6), 3.95, 6.1, 1.45, .06, dark); for (let i = 0; i < 6; i++) near.quad(f, at(1219.5) + i, 4.02, .9, 1.28, .08, [0, 0, .12], 'GLASS');
  near.quad(f, at(1219.6), 0, 6.1, 2.5, .05, '#4a3029', 'BRICK'); for (const u of [.4, 2.2, 3.4, 4.9]) near.quad(f, at(1219.6) + u, .02, 1, 2.3, .07, '#d8d8d4').quad(f, at(1219.6) + u + .08, .1, .84, 2.12, .085, glass(.12), 'GLASS');
  far.quad(f, at(1219.6), 3.95, 6.1, 1.45, .06, dark).quad(f, at(1219.6), 2.5, 6.1, 1.45, .06, white);
  // Fins: seven brick blades, dark lights on both floors, white spandrels.
  const u0 = at(1212.6), w = 6.5; near.quad(f, u0, .1, w, 5.4, .03, white).quad(f, u0, .65, w, 1.75, .05, [0, 0, .1], 'GLASS').quad(f, u0, 3.8, w, 1.65, .05, [0, 0, .1], 'GLASS'); far.quad(f, u0, 3.8, w, 1.65, .04, '#6a5a55').quad(f, u0, .65, w, 1.75, .04, '#6a5a55');
  for (let i = 0; i < 8; i++) near.box(f, u0 - .18 + i * w / 7, 0, .36, 5.55, .5, .5, brick, 'BRICK', { top: false });
  // Canopy: a thin brown plank from the doors out over the drive, on four brick piers with a date stone.
  near.prism(ring([-737.6, 1213.5, -729, 1221.3]), 2.8, 3.15, '#6f5243', 'PLAIN', { bottom: true, topColour: '#8a7a6e' }); far.slab(ring([-737.6, 1213.5, -729, 1221.3]), 3.15, '#6f5243').quad(sides([-737.6, 1213.5, -729, 1221.3]).east, 0, 2.8, 7.8, .35, 0, '#6f5243').quad(sides([-729.9, 1214.8, -729.6, 1220.2]).east, 0, -.8, 5.4, 3.6, 0, brick, 'BRICK');
  for (const [x, z] of [[-729.85, 1215.1], [-729.85, 1219.9], [-733, 1215.1], [-733, 1219.9]]) near.prism(ring([x - .27, z - .27, x + .27, z + .27]), -.8, 2.8, brick, 'BRICK', { top: false });
  near.quad(sides([-730.12, 1214.83, -729.58, 1215.37]).east, .1, 1.7, .34, .55, .015, '#d5cdbd', 'STONE'); near.slab(ring([-737.6, 1213.9, -728.8, 1220.9]), .03, '#c2bfb6', 'CONCRETE');
  // Plain sash pairs round the rest of the school wing.
  for (const [q, from, to] of [[sides(long).north, 14, 84], [sides(long).south, 1.5, 36], [sides(long).west, 2, 15]]) for (let u = from; u < to; u += 5.2) for (const y of [.8, 3.7]) near.quad(q, u, y - .1, 1.9, 1.65, .03, white).quad(q, u + .08, y, 1.74, 1.45, .045, [0, 0, .14], 'GLASS');
  // Spire: white box, louvred stage and a 9 m needle, on the south end of the nave ridge.
  const [sx, sz] = [-747.8, 1250.4], cone = [[.72, 12.4], [.42, 14], [.03, 21.6]]; near.prism(ring([sx - .95, sz - .95, sx + .95, sz + .95]), 9.6, 11.5, '#eef0f0', 'SIDING').hipBand(ring([sx - 1.05, sz - 1.05, sx + 1.05, sz + 1.05]), 11.5, ring([sx - .6, sz - .6, sx + .6, sz + .6]), 12.5, '#e6e9ea', 'PLAIN');
  for (const [g, n, from] of [[near, 8, 0], [far, 4, 0]]) for (let i = 0; i < n; i++) for (let k = from; k < 2; k++) { const a = 2 * Math.PI / n, p = (j, [r, y]) => [sx + r * Math.cos(j * a), y, sz + r * Math.sin(j * a)]; g.face([p(i, cone[k]), p(i + 1, cone[k]), p(i + 1, cone[k + 1]), p(i, cone[k + 1])], '#f0f2f3', 'PLAIN', [Math.cos((i + .5) * a), .1, Math.sin((i + .5) * a)]); }
  return { floorAt: [-735, 1214], step: 0, groups: [both, near, far].map(g => g.data()) };
}

// ---- Morningside Center: a spread of gabled wings in pale blue-grey vinyl under brown-grey shingles. The south half
// stands on the hill over a concrete basement; the north wings sit one floor lower on the slope.
const PALE = '#a9b5c3', TRIM = '#eceeed', ROOF = '#8b857e', CEMENT = '#b5ad9b';
const HIGH = { wall: PALE, mat: 'SIDING', roof: ROOF, trim: TRIM, out: 1.1, foot: { top: 3.7, colour: CEMENT } }, LOW = { wall: PALE, mat: 'SIDING', roof: ROOF, trim: TRIM, out: .8 };
const WINGS = [
  [[779, 260.3, 797, 311.4], 'z', -2, 6.8, 9, HIGH], [[731.4, 293, 779.4, 308.8], 'x', -1, 6.8, 8.9, HIGH], [[765.3, 306, 780, 341.1], 'z', 1, 6.8, 8.8, HIGH],
  [[760, 219.2, 818.6, 233.7], 'x', -3.6, 1.85, 3.75, LOW], [[778.9, 245.6, 818, 260.4], 'x', -3.4, 1.85, 3.75, LOW], [[745.4, 219, 781, 235], 'x', -3.6, 1.85, 3.75, LOW],
  [[745.6, 198.7, 756, 224], 'z', -4, 1.85, 3.4, LOW], [[763.4, 240.7, 780, 255.8], 'x', -3.4, 1.85, 3.75, LOW], [[779.5, 228, 797.5, 262], 'z', -3.4, 1.85, 3.9, LOW],
];
// From afar each pair of north wings, end to end under one ridge, is a single block, and the passage between the two is flat.
const FAR_WINGS = [...WINGS.slice(0, 3), WINGS[6], [[745.4, 219.1, 818.6, 234.3], 'x', -3.6, 1.85, 3.75, LOW], [[763.4, 243.4, 818, 260.4], 'x', -3.4, 1.85, 3.75, LOW]];
export function morningside() {
  const both = group(), near = group({ near: true }), far = group({ far: true }), none = group();
  for (const [wings, g] of [[WINGS, near], [FAR_WINGS, far]]) for (const [r, axis, y0, eave, ridge, kit] of wings) {
    // Walls that lie wholly inside other wings of at least the same height are left out.
    const cover = wings.filter(w => w[0] !== r && w[3] >= eave && w[2] <= y0 + 3).map(w => w[0]);
    const hidden = f => (g === far && r === WINGS[2][0] && f.n[0] < -.5) || [.02, .2, .4, .6, .8, .98].every(t => { const [x, , z] = f.p(f.L * t, 0, .05); return cover.some(q => x > q[0] && x < q[2] && z > q[1] && z < q[3]); });
    const s = wing(g, g === near ? near : none, far, r, axis, y0, eave, ridge, { ...kit, hidden }), sill = kit === HIGH ? 4.7 : -.1;
    if (g === far) continue;
    // White twin sashes along every wall; the ones that fall inside a neighbouring wing are never drawn.
    for (const f of Object.values(s)) for (let u = 2.6; u < f.L - 2.4; u += 4.6) {
      const [x, , z] = f.p(u, 0, .4); if (WINGS.some(([q]) => q !== r && x > q[0] && x < q[2] && z > q[1] && z < q[3]) || (x > 723 && x < 780 && z > 266 && z < 284)) continue;
      near.quad(f, u - .95, sill - .08, 1.9, 1.44, .03, '#f2f3f1').quad(f, u - .87, sill, .83, 1.28, .045, [0, 0, .12], 'GLASS').quad(f, u + .04, sill, .83, 1.28, .045, [0, 0, .12], 'GLASS');
    }
  }
  const passage = sides([779.5, 233.7, 797.5, 243.6]); far.quad(passage.west, 0, -3.4, 9.9, 6.2, 0, PALE, 'SIDING').quad(passage.east, 0, -3.4, 9.9, 6.2, 0, PALE, 'SIDING').slab(ring([779.5, 233.7, 797.5, 243.6]), 2.8, ROOF, 'SHINGLE');
  // Slanted south-west wing.
  const sw = [[731.86, 325.73], [737.92, 335.64], [750.21, 341.26], [765.68, 307.68], [759.6, 308.91]], c = [749, 324];
  near.walls(sw, 2, 6.8, PALE, 'SIDING').hipBand(sw.map(([x, z]) => [c[0] + (x - c[0]) * 1.06, c[1] + (z - c[1]) * 1.06]), 6.6, sw.map(([x, z]) => [c[0] + (x - c[0]) * .3, c[1] + (z - c[1]) * .3]), 8.7, ROOF, 'SHINGLE').slab(sw.map(([x, z]) => [c[0] + (x - c[0]) * .3, c[1] + (z - c[1]) * .3]), 8.7, ROOF, 'SHINGLE');
  // Its far block has four corners and closes the narrow court beside the next wing.
  const swFar = [sw[0], sw[2], [765.4, 341], [765.4, 307.7]]; for (const f of [frame(swFar[0], swFar[1]), frame(swFar[1], swFar[2]), frame(swFar[3], swFar[0])]) far.quad(f, 0, 2, f.L, 4.8, 0, PALE, 'SIDING');
  swFar.forEach((p, i) => { const q = swFar[(i + 1) % 4]; far.face([[p[0], 6.7, p[1]], [q[0], 6.7, q[1]], [c[0], 9.4, c[1]]], ROOF, 'SHINGLE', UP); });
  // West wing (4969): two half-gables that rise to a slot over the corridor, on a stained concrete basement.
  const r = [723.5, 266.4, 779.4, 283.4], s = sides(r), w = s.west, a = 6.7, b = 9.4, L = w.L, wall = '#a4b1c1';
  for (const f of [w, s.north, s.south]) near.quad(f, 0, -1, f.L, 4.75, .02, CEMENT, 'WEATHERED_CONCRETE');
  near.quad(s.north, 0, 3.75, s.north.L, 3.05, 0, wall, 'SIDING').quad(s.south, 0, 3.75, s.south.L, 3.05, 0, wall, 'SIDING');
  far.quad(s.north, 0, -1, s.north.L, 7.8, 0, wall, 'SIDING').quad(s.south, 0, -1, s.south.L, 7.8, 0, wall, 'SIDING').face([w.p(0, -1, 0), w.p(L, -1, 0), w.p(L, 6.8, 0), w.p((a + b) / 2, 10.4, 0), w.p(0, 6.8, 0)], wall, 'SIDING', w.n);
  near.face([w.p(0, 3.75, 0), w.p(a, 3.75, 0), w.p(a, 9.7, 0), w.p(0, 6.8, 0)], wall, 'SIDING', w.n).face([w.p(b, 3.75, 0), w.p(L, 3.75, 0), w.p(L, 6.8, 0), w.p(b, 9.85, 0)], wall, 'SIDING', w.n);
  near.face([w.p(a, 6.35, -1.6), w.p(b, 6.35, -1.6), w.p(b, 8.7, -1.6), w.p((a + b) / 2, 9.25, -1.6), w.p(a, 8.7, -1.6)], wall, 'SIDING', w.n);
  const deep = -55.9, slope = (u0, y0, u1, y1, out, g = near) => g.face([w.p(u0, y0, .5), w.p(u1, y1, .5), w.p(u1, y1, deep), w.p(u0, y0, deep)], ROOF, 'SHINGLE', [w.t[0] * out, 2.5, w.t[2] * out]);
  slope(-1.4, 6.19, a, 9.72, -1); slope(L + 1.4, 6.24, b, 9.87, 1); slope(a, 8.7, (a + b) / 2, 9.25, -.3); slope((a + b) / 2, 9.25, b, 8.7, .3);
  slope(-1.4, 6.19, (a + b) / 2, 10.4, -1, far); slope(L + 1.4, 6.24, (a + b) / 2, 10.4, 1, far);
  for (const [u, y, d] of [[a, 9.7, 1], [b, 9.85, -1]]) near.face([w.p(u, 8.6, 0), w.p(u, y, 0), w.p(u, y, deep), w.p(u, 8.6, deep)], wall, 'SIDING', w.t.map(x => x * d)); for (const [u, y, d] of [[a, 9.7, 1], [b, 9.85, -1]]) near.face([w.p(u, 3.75, 0), w.p(u, y, 0), w.p(u, y, -1.6), w.p(u, 3.75, -1.6)], wall, 'SIDING', w.t.map(x => x * d));
  for (const [u, v, y, t] of [[-1.4, a, 6.19, 9.72], [b, L + 1.4, 9.87, 6.24]]) near.face([w.p(u, y - .22, .52), w.p(v, t - .22, .52), w.p(v, t + .02, .52), w.p(u, y + .02, .52)], TRIM, 'PLAIN', w.n);
  for (const [f, y] of [[s.north, 6.19], [s.south, 6.24]]) near.box(f, -.4, y - .2, f.L, .2, 1.42, .1, TRIM, 'PLAIN').face([f.p(0, y - .05, 1.4), f.p(f.L, y - .05, 1.4), f.p(f.L, 6.75, 0), f.p(0, 6.75, 0)], '#e9e6da', 'PLAIN', DOWN);
  for (const f of [s.north, s.south]) for (let u = 5; u < f.L - 12; u += 4.6) near.quad(f, u, 4.6, 1.9, 1.44, .03, '#f2f3f1').quad(f, u + .08, 4.68, .83, 1.28, .045, [0, 0, .12], 'GLASS').quad(f, u + .99, 4.68, .83, 1.28, .045, [0, 0, .12], 'GLASS');
  // Recessed upper door and basement door, the railed deck, and the switchback stair on the left.
  near.quad(w, a, 3.75, b - a, 2.6, -1.6, '#b4bfcc', 'SIDING').quad(w, a + .1, 0, b - a - .2, 3.3, .03, '#5b554b', 'CONCRETE'); near.quad(w, a + .5, 3.95, 1.15, 2.1, -1.56, '#eff0ee', 'DOOR').quad(w, a + .68, 4.95, .8, .85, -1.54, '#2d3135', 'GLASS').quad(w, a + .45, .1, 1.45, 2.4, .05, '#cfc4a6', 'DOOR').box(w, a, 6.35, b - a, .18, .06, 1.6, TRIM, 'PLAIN', { bottom: true });
  near.box(w, 4.7, 3.55, L - 4.7, .22, 1.3, 1.3, '#a8a299', 'CONCRETE', { bottom: true }); near.quad(w, a, 3.77, .1, .02, 0, CEMENT);
  const rail = (u0, y0, u1, y1, d) => { for (const h of [.12, 1.05]) near.face([w.p(u0, y0 + h, d), w.p(u1, y1 + h, d), w.p(u1, y1 + h + .06, d), w.p(u0, y0 + h + .06, d)], '#f0f1ef', 'PLAIN', w.n); const n = Math.max(2, Math.round(Math.abs(u1 - u0) / .22)); for (let i = 0; i <= n; i++) { const t = i / n, u = u0 + (u1 - u0) * t, y = y0 + (y1 - y0) * t; near.quad(w, u, y + .1, i % 8 ? .035 : .1, .98, d, '#f0f1ef'); } };
  rail(4.7, 3.77, L, 3.77, 1.28); rail(2.4, 2.1, 4.7, 3.77, 1.28); rail(0, 1.75, 1.7, 1.75, 2.4); rail(1.7, 1.75, 4.2, .05, 2.4);
  near.box(w, 0, 1.6, 2.5, .16, 2.4, 2.35, '#8b8173', 'WOOD', { bottom: true }); for (let i = 0; i < 8; i++) near.box(w, 2.4 + i * .29, 2 + i * .21, .32, .1, 1.28, 1, '#a59f94', 'CONCRETE', { bottom: true }).box(w, 1.7 + i * .31, 1.6 - i * .2, .34, .1, 2.4, 1, '#a59f94', 'CONCRETE', { bottom: true });
  for (const [u, d] of [[.1, 2.3], [1.7, 2.3], [4.8, 1.2]]) near.quad(w, u, -.4, .16, d > 2 ? 2 : 4, d, '#6f6254', 'WOOD');
  // Concrete steps from the basement door down the bank to the street.
  for (let i = 0; i < 10; i++) near.box(w, a + .5, -.36 - i * .16, 1.9, .4, 1.4 + (i + 1) * .95, .95, '#d3cfc4', 'CONCRETE');
  // Blue-grey board at the service drive on Morningside Drive (5162).
  const sign = group({ near: true, at: [831, 285] }), q = frame([831.87, 285.67], [830.13, 284.33]);
  sign.box(q, .1, .7, q.L - .2, 1.15, .06, .12, '#7f97ab', 'PLAIN', { back: true }); for (const u of [0, q.L - .12]) sign.box(q, u, -.3, .12, 2.3, .06, .12, '#6b8296', 'PLAIN', { back: true });
  sign.label(q, .3, 1.48, q.L - .6, .26, .07, 'MORNINGSIDE', '#eef2f4').label(q, .7, 1.2, q.L - 1.4, .24, .07, 'CENTER', '#eef2f4').label(q, .25, .84, q.L - .5, .22, .07, 'SERVICE ENTRANCE', '#eef2f4');
  return { floorAt: [722, 275], step: 0, groups: [both, near, far, sign].map(g => g.data()) };
}

/** The care centre's white steel store with a slate-blue roof, up behind its concrete retaining wall (5162). */
export function careStore() {
  const both = group(), near = group({ near: true }), far = group({ far: true }), r = [809.3, 268.2, 824.1, 280];
  wing(both, near, far, r, 'z', 2.6, 8.2, 11.7, { wall: '#e9eaec', mat: 'SIDING', roof: '#3d5173', trim: '#e6dfc4', out: .25 });
  both.quad(frame([826.6, 292], [826.6, 264.6]), 0, -2, 27.4, 5, 0, '#aaa59b', 'WEATHERED_CONCRETE').quad(frame([826.6, 264.6], [806, 264.6]), 0, -2, 20.6, 5, 0, '#aaa59b', 'WEATHERED_CONCRETE').slab([[806, 264.6], [826.6, 264.6], [826.6, 292], [806, 292]], 3, '#b3ab9b', 'GRAVEL');
  near.box(frame([826.6, 292], [826.6, 264.6]), 0, 2.9, 27.4, .14, .06, .36, '#bdb8ae', 'CONCRETE').box(frame([826.6, 264.6], [806, 264.6]), 0, 2.9, 20.6, .14, .06, .36, '#bdb8ae', 'CONCRETE');
  const s = sides(r); near.quad(s.west, 2, 2.95, 1, 2.1, .04, '#dfe1e2', 'DOOR').quad(s.west, 4.4, 2.95, 3.2, 2.7, .04, '#f2f2ef', 'SECTIONAL_GARAGE');
  return { floorAt: [820, 253], step: 0, groups: [both, near].map(g => g.data()) };
}

// ---- St Columban keeps its surveyed walls, windows and tower; the photo adds what the survey lacks (2347, June 2026):
// a warm grey standing-seam roof and brick buttresses with stone caps between the nave windows.
const SEAM = '#a39a96', SLATE = '#45464b';
export function columbanDetails(b) {
  const g = group({ near: true }), brick = b.style.wallColour, stone = '#b9b2a4';
  for (const [f, us] of [[frame([515.6, 1152.3], [537.5, 1152]), [6.05, 10.1, 14.25, 18.1]], [frame([537.4, 1136.5], [515.4, 1136.7]), [3.6, 7.6, 11.7, 15.75]]]) {
    for (const u of us) {
      g.box(f, u - .4, -.2, .8, 4.9, .55, .55, brick, 'BRICK', { top: false }).face([f.p(u - .4, 4.7, .55), f.p(u + .4, 4.7, .55), f.p(u + .4, 5.15, .3), f.p(u - .4, 5.15, .3)], stone, 'STONE', [f.n[0], 1.6, f.n[2]]);
      g.box(f, u - .32, 4.7, .64, 2.2, .3, .3, brick, 'BRICK', { top: false }).box(f, u - .38, 6.9, .76, .14, .37, .4, stone, 'STONE');
    }
    const c = f.n[2] > 0 ? 0 : f.L - 1.5; g.box(f, c, -.2, 1.5, 7.2, .34, .34, brick, 'BRICK', { top: false }); for (const y of [2.6, 6.1]) g.box(f, c + .05, y, 1.4, .3, .5, .2, stone, 'STONE'); g.box(f, c - .05, 7, 1.6, .2, .42, .5, stone, 'STONE');
  }
  const roof = p => p.roofColour === SLATE ? { ...p, roofColour: SEAM } : p;
  return { ...b, style: { ...b.style, roofColour: SEAM }, roofParts: b.roofParts.map(roof), fit: { ...b.fit, ...(b.fit.parts ? { parts: b.fit.parts.map(roof) } : {}), streetDetails: [g.data()] } };
}
