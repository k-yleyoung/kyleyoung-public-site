// The grain elevator on Industrial Road: a row of round steel bins either side of a gallery shed, two rusty bucket legs with their
// spouts, the white headhouse over its drive-through, and the tall bins and tanks behind. The map has five squares and one box there.
// Photos 5765, 5844 and 5396 (June 2026) give the shapes and colours. The 2020 laser scan gives every bin's centre, radius, eave and peak
// (cone fits within 0.04 m), the leg heads and the runs of the spouts. Guys, yard poles and the auger are triangulated from the photos.
// Heights are metres above the yard, which is level (229.0).
import { group, frame, rect } from './north-washington-fronts.js';
import { bin, binRings, ring } from './dec21-south-photo-scenes.js';

const YARD = [1060, 3641], WALL = '#a3adb4', CAP = '#c9cecd', SEAM = '#8d989f', RUST = '#7d4c38', PALE = '#cfccc0', TIN = '#b4babc', WHITE = '#e5e3da', RAIL = '#8d9294', DARK = '#33363a';
const REF = { street: 'Industrial Road', camera: [1009.7, 3615.13], views: [5765, 5844, 5396], maxDistance: 110 };
const box4 = (x0, z0, x1, z1) => ({ south: frame([x0, z1], [x1, z1]), north: frame([x1, z0], [x0, z0]), west: frame([x0, z0], [x0, z1]), east: frame([x1, z1], [x1, z0]) });
const plan = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** Square tube through points [x, y, z]: spouts, conveyors and braces. */
function tube(g, points, w, c) {
  for (let k = 1; k < points.length; k++) {
    const p = points[k - 1], q = points[k], d = q.map((v, i) => v - p[i]), l = Math.hypot(...d), t = d.map(v => v / l), flat = Math.hypot(t[0], t[2]);
    const a = flat < 1e-3 ? [1, 0, 0] : [-t[2] / flat, 0, t[0] / flat], b = [t[1] * a[2] - t[2] * a[1], t[2] * a[0] - t[0] * a[2], t[0] * a[1] - t[1] * a[0]];
    const at = (o, i, j) => o.map((v, n) => v + (a[n] * i + b[n] * j) * w / 2);
    for (const [i, j, m, n] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]])
      g.face([at(p, i, j), at(p, m, n), at(q, m, n), at(q, i, j)], c, 'METAL', a.map((v, s) => v * (i + m) + b[s] * (j + n)));
  }
  return g;
}
/** Rail round a level plan box: two bars and posts at the corners and between. */
function handrail(g, box, y, c = RAIL) {
  for (const f of Object.values(box4(...box))) {
    const n = Math.max(1, Math.round(f.L / 1.8));
    for (const h of [.5, 1.02]) g.box(f, 0, y + h, f.L, .05, 0, .05, c, 'PLAIN', { back: true });
    for (let i = 0; i < n; i++) g.box(f, i * f.L / n, y, .05, 1.05, 0, .05, c, 'PLAIN', { back: true });
  }
}
/** Two casings of a bucket leg with cross ties, a work platform and the head on top. */
function leg(g, near, x, z, top) {
  for (const s of [-.52, .52]) g.post(x, z + s, .42, -.4, top - 1.2, RUST, 'METAL', false);
  g.prism(plan(x - .75, z - 1, x + .75, z + 1), top - 1.6, top, '#b3aa95', 'METAL', { bottom: true });
  const west = frame([x - .21, z - .52], [x - .21, z + .52]), east = frame([x + .21, z + .52], [x + .21, z - .52]);
  for (let y = 1.4; y < top - 2; y += 1.9) for (const f of [west, east]) near.box(f, 0, y, f.L, .12, 0, .06, '#64402f', 'PLAIN', { bottom: true, back: true });
  const deck = [x - 1.6, z - 1.7, x + 1.6, z + 1.7];
  near.prism(plan(...deck), top - 2.4, top - 2.3, '#a59a85', 'METAL', { bottom: true }); handrail(near, deck, top - 2.3);
}

// Every bin: [x, z, radius, eave, peak], then the map's square it stands for or the id it is added under.
const BINS = [
  [394445605, [1039.35, 3627.75, 4.29, 7.88, 10.3], [1038, 3626.7]], [139661318, [1054.9, 3627.3, 4.29, 7.78, 10.2], [1053.2, 3626.7]],
  [693532064, [1054.95, 3637.1, 4.32, 7.77, 10.2], [1053.2, 3636.2]], [156890106, [1084.9, 3627.05, 4.76, 6.57, 9.3], [1082.9, 3625.2]],
  [-2112401, [1064.85, 3627.65, 4.76, 6.56, 9.3]], [-2112402, [1074.9, 3627.4, 4.76, 6.55, 9.3]],
  [-2112403, [1063.75, 3637.35, 3.86, 7.25, 9]], [-2112404, [1071.6, 3637.1, 3.88, 7.22, 9]], [-2112405, [1079.35, 3637, 3.9, 7.2, 8.95]], [-2112406, [1087.4, 3636.65, 3.9, 7.17, 8.95]],
  [-2112407, [1101.3, 3622.7, 3.87, 20.1, 22.25]], [-2112408, [1101.85, 3648.9, 3.9, 20.1, 22.3]],
];
const SHED = [1043, 3621.7, 1050.1, 3641.4], LEG = [1049.3, 3633.2], HOUSE = [1060.4, 3645.3, 1068.7, 3655], TANKS = [1092.8, 3627.4, 1105.9, 3643.7];

/** The maker's oval on a bin's wall, facing plan direction n. */
function oval(g, [x, z, r, eave], n) {
  const l = Math.hypot(...n), [a, b] = n.map(v => v / l), c = [x + a * r, z + b * r], f = frame([c[0] - b * 1.1, c[1] + a * 1.1], [c[0] + b * 1.1, c[1] - a * 1.1]), o = f.n[0] * a + f.n[2] * b > 0 ? f : frame([c[0] + b * 1.1, c[1] - a * 1.1], [c[0] - b * 1.1, c[1] + a * 1.1]);
  const edge = (w, h, d, ink) => g.face(Array.from({ length: 14 }, (_, i) => o.p(1.1 + w * Math.cos(i * Math.PI / 7), eave - .85 + h * Math.sin(i * Math.PI / 7), d)), ink, 'PLAIN', o.n);
  edge(1.08, .37, .06, '#566371'); edge(1, .3, .07, '#aeb5b8');
  g.label(o, .3, eave - 1.05, 1.6, .4, .08, 'BUTLER', '#4c5968');
}
function binSite(id) {
  const [, [x, z, r, eave, peak]] = BINS.find(b => b[0] === id), near = group({ near: true }), far = group({ far: true }), tall = eave > 15, wall = tall ? '#98a3ab' : WALL;
  bin(near, [x, z], r, eave, peak, { wall, roof: CAP, n: 24, from: -.4 }); bin(far, [x, z], r, eave, peak, { wall, roof: CAP, n: 12, from: -.4 });
  binRings(near, [x, z], r, Array.from({ length: Math.floor(eave / 2.4) }, (_, i) => 1.1 + 2.4 * i), SEAM, 24);
  bin(near, [x, z], .55, peak, peak + .35, { wall: CAP, roof: CAP, n: 6, mat: 'METAL', from: peak - .4 });
  if (id === 394445605) {
    oval(near, [x, z, r, eave], [-.84, .545]); oval(near, [x, z, r, eave], [.05, -1]);
    // Bolt holes that wept rust down the wall, in a line round its road side.
    for (const a of [2.42, 2.62, 2.86, 3.24, 3.9]) { const c = Math.cos(a), s = Math.sin(a), f = frame([x + c * r + s * .15, z + s * r - c * .15], [x + c * r - s * .15, z + s * r + c * .15]), o = f.n[0] * c + f.n[2] * s > 0 ? f : frame([x + c * r - s * .15, z + s * r + c * .15], [x + c * r + s * .15, z + s * r - c * .15]); near.quad(o, 0, 4.7, .3, .26, .06, '#6b4433'); }
  }
  if (tall) { const f = frame([x - .5, z + r + .05], [x + .5, z + r + .05]); for (let y = 2.6; y < eave; y += 1.5) near.box(f, .1, y, .8, .06, .45, .45, RAIL, 'PLAIN', { bottom: true }); for (const u of [.25, .7]) near.box(f, u, 1.6, .05, eave - 1.4, .12, .05, RAIL, 'PLAIN'); }
  return { floorAt: YARD, step: 0, groups: [near.data(), far.data()] };
}

/** The gallery shed between the first four bins, the front leg over it and every pipe that leaves that leg. */
function frontLeg() {
  const both = group(), near = group({ near: true }), [x0, z0, x1, z1] = SHED, xm = (x0 + x1) / 2, eave = 5.95, ridge = 6.85, wall = '#8f9da9', W = box4(...SHED), red = '#ad6550';
  for (const f of [W.west, W.east]) both.quad(f, 0, -.4, f.L, eave + .4, 0, wall, 'ROLL_UP');
  for (const f of [W.north, W.south]) both.face([f.p(0, -.4, 0), f.p(f.L, -.4, 0), f.p(f.L, eave, 0), f.p(f.L / 2, ridge, 0), f.p(0, eave, 0)], '#a9b3bb', 'ROLL_UP', f.n);
  for (const [f, s] of [[W.west, -1], [W.east, 1]]) both.face([f.p(-.3, eave - .06, .3), f.p(f.L + .3, eave - .06, .3), f.p(f.L + .3, ridge + .04, -(x1 - x0) / 2), f.p(-.3, ridge + .04, -(x1 - x0) / 2)], red, 'METALROOF', [s, 4, 0]);
  for (const f of [W.west, W.east]) near.box(f, -.3, eave - .24, f.L + .6, .2, .31, .05, '#e8e7e1', 'PLAIN', { bottom: true });
  // Sliding door on its rail in the north end, and the open doorway under white panels in the south end.
  near.box(W.north, .3, 4.05, W.north.L - .5, .2, .14, .12, '#c3c8c6', 'METAL', { bottom: true }).box(W.north, 3.1, 0, 3.6, 4.05, .09, .06, '#a4aeb7', 'ROLL_UP').quad(W.north, 2.95, 0, .16, 4.05, .02, DARK);
  near.box(W.south, 1.7, 3.45, 3.6, .14, .1, .1, '#dfe0dc', 'METAL', { bottom: true }).quad(W.south, 2.1, 0, 2.6, 3.45, .03, DARK);
  leg(both, near, ...LEG, 34);
  // The stand beside it: four thin posts, a railed deck and the hopper that shares the grain out.
  const [lx, lz] = [LEG[0], 3631.1], hub = [lx, 17.6, lz], posts = plan(lx - .75, lz - .75, lx + .75, lz + .75);
  for (const p of posts) near.post(...p, .1, 6.2, 20.8, RUST, 'METAL', false);
  for (const y of [9.6, 13.2, 20.6]) for (const f of Object.values(box4(lx - .75, lz - .75, lx + .75, lz + .75))) near.box(f, 0, y, f.L, .08, 0, .06, RUST, 'PLAIN', { bottom: true, back: true });
  near.prism(plan(lx - 1.4, lz - 1.2, lx + 1.2, lz + 1.2), 16.3, 16.4, '#8c7a66', 'METAL', { bottom: true }); handrail(near, [lx - 1.4, lz - 1.2, lx + 1.2, lz + 1.2], 16.4, '#56616c');
  bin(near, [lx, lz], .62, 17.7, 18.9, { wall: '#7d7060', roof: '#6d6254', n: 8, mat: 'METAL', from: 16.9 });
  tube(near, [[lx, 32.2, LEG[1] - .9], [lx, 18.7, lz]], .26, PALE);
  // Spouts to the bins, and the two that feed the roof conveyors of the back rows.
  for (const [to, c] of [[[1039.35, 10.4, 3627.75], '#e2dfd5'], [[1039.55, 10.6, 3637.5], PALE], [[1054.9, 10.3, 3627.3], RUST], [[1054.95, 10.3, 3637.1], RUST], [[1060.2, 10.3, 3628], PALE]]) tube(both, [hub, to], .3, c);
  near.prism(rect([1039.75, 3637.45], .5, .4, .4), 10.7, 11.7, '#a98f77', 'METAL', { bottom: true });
  // The long white conveyor from the head down to the big bin by the road.
  const a = [1048.3, 31.2, 3633.2], b = [1030.3, 17.5, 3643], n = [-.478, 0, -.878], shift = (p, s, y) => [p[0] + n[0] * s, p[1] + y, p[2] + n[2] * s];
  tube(both, [a, b], .42, '#dcdad2');
  for (const s of [-.6, .6]) tube(near, [shift(a, s, .75), shift(b, s, .75)], .07, '#dcdad2');
  for (let i = 0; i <= 10; i++) { const p = a.map((v, k) => v + (b[k] - v) * i / 10); for (const s of [-.6, .6]) tube(near, [shift(p, s, -.1), shift(p, s, .75)], .06, '#dcdad2'); tube(near, [shift(p, -.6, -.1), shift(p, .6, -.1)], .06, '#dcdad2'); }
  oval(near, [1039.55, 3637.5, 4.34, 7.88], [-.95, -.32]);
  // On the big bin by the road (storage-bins.js): the caged ladder with its landing. At its foot a half-round tank lies on the gravel.
  const [bx, bz, br] = [1029.79, 3643.13, 6.6], [nx, nz] = [-.79, .613], face = d => { const c = [bx + nx * (br + d), bz + nz * (br + d)]; return frame([c[0] - nz, c[1] + nx], [c[0] + nz, c[1] - nx]); }, L = face(.12).n[0] * nx > 0 ? face(.12) : frame([bx + nx * 6.72 + nz, bz + nz * 6.72 - nx], [bx + nx * 6.72 - nz, bz + nz * 6.72 + nx]);
  for (const u of [.75, 1.2]) near.box(L, u, 1.4, .05, 11.7, .05, .05, RAIL, 'PLAIN', { back: true });
  for (let y = 1.7; y < 13; y += .45) near.quad(L, .75, y, .5, .05, .03, RAIL);
  for (let y = 3.4; y < 13; y += 1.2) near.walls(ring(L.p(1, 0, .42).filter((_, i) => i !== 1), .4, 7), y, y + .07, RAIL, 'PLAIN');
  for (const d of [.1, .75]) for (const u of [.62, 1.36]) near.box(L, u, 3.4, .04, 9.5, d, .04, RAIL, 'PLAIN', { back: true });
  near.box(L, 1.4, 8.7, 1.1, 1.35, .75, .72, '#a3a9a8', 'METAL', { back: true, bottom: true }).box(L, 0, 1.35, 2.2, .08, .9, .8, RAIL, 'METAL', { back: true, bottom: true });
  const [a0, a1] = [frame([1024.9, 3651.1], [1028.6, 3650.9]), 1.1];
  for (let i = 0; i < 6; i++) { const q = k => [a0.p(0, a1 * Math.sin(k * Math.PI / 6), a1 * Math.cos(k * Math.PI / 6)), a0.p(a0.L, a1 * Math.sin(k * Math.PI / 6), a1 * Math.cos(k * Math.PI / 6))], [m, o] = q(i), [v, w] = q(i + 1), t = (i + .5) * Math.PI / 6; near.face([m, o, w, v], i === 3 ? '#a08a78' : '#a9adab', 'ROLL_UP', [a0.n[0] * Math.cos(t), Math.sin(t), a0.n[2] * Math.cos(t)]); }
  for (const [u, k] of [[0, -1], [a0.L, 1]]) near.face(Array.from({ length: 7 }, (_, i) => a0.p(u, a1 * Math.sin(i * Math.PI / 6), a1 * Math.cos(i * Math.PI / 6))), '#a06a50', 'METAL', a0.t.map(v => v * k));
  // Four guys from the head: two down to the yard, north and by the big bin, and two that end on the shed's roof (5765, 5844).
  for (const to of [[1050.2, -.2, 3620.7], [1036.4, -.2, 3646.3], [1048.9, 6.2, 3626.5], [1047, 6.7, 3636.9]]) tube(near, [[lx, 32.2, LEG[1]], to], .035, '#6d7072');
  // Two short poles that bring the power in. The tall one by the road is the street's own (utility-lines.js).
  near.post(1028.4, 3616.2, .3, -.8, 8.4, '#7d6d5d', 'WOOD').post(1030.4, 3616.9, .24, -.8, 6.2, '#7d6d5d', 'WOOD').box(frame([1030.25, 3616.7], [1030.55, 3616.7]), 0, 5.2, .3, .6, .25, .25, '#6f7577', 'METAL', { back: true, bottom: true });
  auger(near);
  return { floorAt: YARD, step: 0, groups: [both.data(), near.data()] };
}

/** The portable auger by the road (5396): a red tube from the half-round tank up to its red head, the grey drive tube on it, and a frame on two wheels. */
function auger(g) {
  const at = (s, y, o = 0) => [1032.67 + .981 * s - .194 * o, y + .15, 3651.75 + .194 * s + .981 * o], on = s => .82 + .4376 * (s + 4.2), red = '#b4483f', wheels = [-1, 1];
  tube(g, [at(-4.9, on(-4.9)), at(5.35, on(5.35))], .26, red); tube(g, [at(-2.1, on(-2.1) + .3), at(5.1, on(5.1) + .3)], .2, '#b9c2c9');
  g.prism(rect(at(5.45, 0).filter((_, i) => i !== 1), .3, .3, .3), 4.75, 5.5, '#a83a35', 'METAL', { bottom: true }).prism(rect(at(-2.2, 0).filter((_, i) => i !== 1), .2, .2, .2), 1.9, 2.4, '#6f8896', 'METAL', { bottom: true });
  for (const o of wheels) {
    tube(g, [at(0, .32, o), at(2.4, on(2.4) - .1, o * .25)], .09, red); tube(g, [at(0, .32, o), at(-3, on(-3) - .1, o * .15)], .07, red);
    const hub = at(0, .32, o), rim = (k, d) => { const a = k * Math.PI / 5; return [hub[0] + .981 * .32 * Math.cos(a) - .194 * d, hub[1] + .32 * Math.sin(a), hub[2] + .194 * .32 * Math.cos(a) + .981 * d]; };
    for (const d of [-.1, .1]) g.face(Array.from({ length: 10 }, (_, k) => rim(k, d)), DARK, 'PLAIN', [-.194 * d, 0, .981 * d]);
    for (let k = 0; k < 10; k++) g.face([rim(k, -.1), rim(k, .1), rim(k + 1, .1), rim(k + 1, -.1)], DARK, 'PLAIN', [Math.cos((k + .5) * Math.PI / 5), Math.sin((k + .5) * Math.PI / 5), 0]);
  }
  tube(g, [at(0, .32, -1), at(0, .32, 1)], .08, red);
}

/** The headhouse: white louvred bins over grey steel, a drive-through in its south half and a small office on red legs. */
function headhouse() {
  const both = group(), near = group({ near: true }), [x0, z0, x1, z1] = HOUSE, grey = '#8e979c', skirt = 7.3, top = 13.5, low = 4.5, gap = [3650.7, 3654.45];
  both.prism(plan(x0, z0, x1, gap[0]), -.4, low, grey, 'ROLL_UP', { top: false }).prism(plan(x0, gap[1], x1, z1), -.4, low, grey, 'ROLL_UP', { top: false });
  both.prism(plan(x0, z0, x1, z1), low, skirt, grey, 'ROLL_UP', { bottom: true, topColour: '#bfc2bf' });
  const up = [x0 + .35, z0 + .4, x1 - .95, z1 - .35], U = box4(...up), W = box4(...HOUSE);
  both.prism(plan(...up), skirt, top, WHITE, 'METAL', { topColour: '#c8c7c0' });
  for (const f of Object.values(U)) for (let i = 0; i < 7; i++) near.box(f, 0, skirt + .05 + i * .885, f.L, .16, .09, .09, i ? '#f1efe8' : '#cfccc2', 'METAL', { bottom: true });
  for (const [u, w, y, h] of [[3.6, 1.4, 12.4, .3], [3.9, .9, 11.5, .25], [2.4, .22, 9.2, 1.5], [4.6, .3, 7.7, 1.1], [6.3, .16, 8.3, 2.2]]) near.quad(U.west, u, y, w, h, .11, '#b98a5e');
  handrail(near, up, top);
  // Drive-through: a pale hood over the way in, a dark hopper under the bins, a post at the corner.
  both.box(W.west, 5.3, low - .1, 4.4, .42, .55, .55, '#d9dbd9', 'METALROOF', { bottom: true }); near.prism(plan(1063, 3651.4, 1066, 3653.8), 3.5, low, DARK, 'METAL', { bottom: true });
  near.box(W.west, 9.1, 0, .5, low - .1, .12, .12, '#5a6063', 'METAL');
  // The office: white ribbed steel, one dark window, a lean-to roof falling away from the headhouse, and a red frame under its floor.
  const office = [1056.8, 3645.3, x0, 3650.6], O = box4(...office), foot = .95, wall = '#d5d3cb';
  for (const [f, l, r] of [[O.west, 4.3, 4.3], [O.south, 4.3, 5], [O.north, 5, 4.3]]) both.face([f.p(0, foot, 0), f.p(f.L, foot, 0), f.p(f.L, r, 0), f.p(0, l, 0)], wall, 'ROLL_UP', f.n);
  both.face([O.west.p(-.15, 4.25, .3), O.west.p(O.west.L + .15, 4.25, .3), O.west.p(O.west.L + .15, 5.05, -3.6), O.west.p(-.15, 5.05, -3.6)], '#b9bfc1', 'METALROOF', [-1, 5, 0]);
  both.prism(plan(1057.1, 3645.6, x0, 3650.3), -.3, foot, '#4a4d4c', 'METAL', { top: false }); near.box(O.west, 0, foot - .22, O.west.L, .22, .03, .1, '#9c4a3c', 'PLAIN', { bottom: true }).box(O.south, 0, foot - .22, O.south.L, .22, .03, .1, '#9c4a3c', 'PLAIN', { bottom: true });
  for (const u of [.05, 2.6, O.west.L - .2]) near.box(O.west, u, -.2, .14, foot, .02, .12, '#9c4a3c', 'PLAIN');
  near.box(O.west, 1.55, 2.35, 1.15, 1.3, .05, .05, '#eceae4', 'PLAIN').quad(O.west, 1.65, 2.45, .95, 1.1, .06, [0, 0, .2], 'GLASS').quad(O.west, 1.65, 2.97, .95, .05, .07, '#eceae4');
  // On its roof: the short leg with a railed deck, the hopper under it with six spouts, and a cyclone.
  const [cx, cz] = [1064.9, 3649.7];
  both.prism(plan(cx - .4, cz - .4, cx + .4, cz + .4), top, 20, '#c0b8a4', 'METAL'); near.prism(plan(cx - .9, cz - .3, cx - .1, cz + .5), 19.3, 20.2, '#7c776b', 'METAL', { bottom: true });
  near.prism(plan(cx - 1.3, cz - 1.2, cx + 1.3, cz + 1.2), 17.75, 17.85, '#a39c8a', 'METAL', { bottom: true }); handrail(near, [cx - 1.3, cz - 1.2, cx + 1.3, cz + 1.2], 17.85);
  bin(both, [cx, cz], 1.7, 15.7, 17.3, { wall: '#8b8872', roof: '#8b8872', n: 6, mat: 'METAL', from: 15.55 });
  for (const [dx, dz] of [[-2.6, -3.1], [-3, -.6], [-2.7, 2.6], [1.7, -2.8], [1.9, .4], [1.7, 3]]) tube(near, [[cx + dx * .3, 15.7, cz + dz * .3], [cx + dx * .8, 14.9, cz + dz * .8], [cx + dx, top, cz + dz]], .38, TIN);
  bin(both, [1063.2, 3646.9], .62, 16.2, 16.9, { wall: '#a5abad', roof: '#8d9395', n: 8, mat: 'METAL', from: top });
  return { floorAt: YARD, step: 0, groups: [both.data(), near.data()] };
}

/** Behind: three small white tanks over a low shed and two big ones, with their own tall leg, whose pipes run to the two tall bins, the back rows, the headhouse and the flat store. */
function backLeg() {
  const both = group(), near = group({ near: true }), far = group({ far: true }), white = '#d5d6d2', at = [1092.8, 3634.45];
  both.prism(plan(TANKS[0], TANKS[1], 1099, TANKS[3]), -.4, 6.45, '#c3c5c2', 'METAL', { topColour: '#b5b7b3' });
  // Three round tanks side by side (the scan shows the shed's roof between them); from afar they are one block.
  for (const z of [3631.3, 3636.1, 3640.8]) bin(near, [1096.2, z], 2.1, 16, 16.25, { wall: white, roof: '#c9cac5', n: 14, mat: 'METAL', from: 6.3 });
  far.prism(plan(1094.2, 3629.2, 1098.2, 3642.8), 6.45, 16.1, white, 'METAL', { topColour: '#c9cac5' });
  for (const c of [[1102.6, 3631.1], [1102.75, 3640.4]]) { bin(near, c, 3.33, 17.35, 17.75, { wall: white, roof: '#cdcec9', n: 20, mat: 'METAL', from: -.4 }); bin(far, c, 3.33, 17.35, 17.75, { wall: white, roof: '#cdcec9', n: 6, mat: 'METAL', from: -.4 }); binRings(near, c, 3.33, [3.4, 6.8, 10.2, 13.6], '#b7b9b5', 20); }
  both.prism(plan(1098.6, 3633.1, 1105.2, 3637.4), -.4, 25.2, '#cdcfcb', 'METAL', { topColour: '#bcbeb9' });
  for (const f of Object.values(box4(1098.6, 3633.1, 1105.2, 3637.4))) for (const y of [18.2, 21.6]) near.quad(f, 0, y, f.L, .1, .03, '#a8aba7');
  handrail(near, [1098.6, 3633.1, 1105.2, 3637.4], 25.2);
  leg(both, near, ...at, 37); const [x, z] = at;
  near.prism(plan(1091, 3629.2, 1094.3, 3637), 17.6, 17.75, '#a59a85', 'METAL', { bottom: true }); handrail(near, [1091, 3629.2, 1094.3, 3637], 17.75);
  tube(both, [[x + .7, 35.6, z - .6], [1101.3, 22.4, 3622.8]], .34, '#4f4742');
  tube(both, [[x + .7, 35.6, z + .6], [1101.85, 22.5, 3648.7]], .34, '#4f4742'); tube(near, [[x + .7, 34.6, z], [1100.6, 27.4, 3635.1], [1102, 25.2, 3635.2]], .36, RUST);
  tube(near, [[x - .7, 33.6, z + .5], [1065.8, 18.6, 3649.4]], .26, PALE);
  for (const [p, q] of [[[1092, 18.6, 3630.4], [1085.6, 10.4, 3627.4]], [[1092, 18.6, 3636], [1087.6, 10, 3636.6]]]) tube(near, [p, q], .3, PALE);
  for (const [p, q, r] of [[[1104.8, 17.9, 3632.2], [1109, 13, 3630.3], [1114.6, 6.8, 3626]], [[1104.8, 17.9, 3636.4], [1108.5, 14, 3635.7], [1114.6, 6.8, 3637.2]], [[1105.2, 17.2, 3638.8], [1109, 13, 3642.3], [1115, 6.8, 3647.4]]]) tube(near, [p, q, r], .28, TIN);
  // The two conveyors along the back rows' roofs, each on a railed walk.
  for (const [a, b, y] of [[[1059.4, 3627.6], [1086, 3627.2], 9.75], [[1060, 3637.1], [1088, 3636.6], 9.45]]) {
    tube(near, [[a[0], y, a[1]], [b[0], y, b[1]]], .42, '#c4c6c2');
    const f = frame(a, b); for (const s of [.55, -.55]) { near.box(f, 0, y + .75, f.L, .05, s, .05, RAIL, 'PLAIN', { bottom: true, back: true }).box(f, 0, y + .3, f.L, .05, s, .05, RAIL, 'PLAIN', { bottom: true, back: true }); for (let u = 0; u < f.L; u += 3.8) near.box(f, u, y - .3, .05, 1.08, s, .05, RAIL, 'PLAIN', { back: true }); }
  }
  return { floorAt: YARD, step: 0, groups: [both.data(), near.data(), far.data()] };
}

const kept = new Map(), centre = poly => poly.reduce(([x, z], [a, c]) => [x + a / poly.length, z + c / poly.length], [0, 0]);
const near2 = (b, at) => b?.poly?.length > 2 && Math.hypot(...centre(b.poly).map((v, i) => v - at[i])) < 2;
const site = (key, model, build) => { if (!kept.has(key)) kept.set(key, { district: 'street-view', model, ...build() }); return kept.get(key); };
const circle = ([x, z, r]) => ring([x, z], r, 16).map(p => p.map(v => +v.toFixed(2)));
const asBin = (id, row) => ({ kind: 'industrial', poly: circle(row), height: row[3], ridge: row[4], roof: 'cone', industrialSite: site(id, 'elevator-bin' + id, () => binSite(id)) });
const seen = { style: { source: 'seen', wall: 'metal', roofMaterial: 'metal' }, fit: { streetReference: REF } };
const ADDED = [
  [-2112410, 'elevator-front-leg', frontLeg, { poly: plan(...SHED), height: 5.95, ridge: 34, roof: 'gable', front: 0 }],
  [-2112411, 'elevator-back-leg', backLeg, { poly: plan(...TANKS), height: 17.4, ridge: 37, roof: 'flat', front: 0 }],
];
// Scan returns of the legs, spouts, bin roofs and the roadside pole that had been taken for trees, the tallest of them 37 m: raw survey records
// [x, z, height, radius, kind if not 0]. The radius has to be the raw one, not the fuller crown the city plants.
const CROWNS = [[1093.5, 3633.5, 37.116, 4], [1100.5, 3635.5, 29.3528, 7], [1101.5, 3647.5, 24.8886, 5], [1100.5, 3623.5, 23.8511, 5], [1048.5, 3632.5, 33.8773, 2.5], [1067.5, 3648.5, 16.0196, 2, 1], [1035.5, 3641.5, 20.5605, 3], [1043.5, 3635.5, 27.7485, 4], [1028.5, 3635.5, 12.8101, 1.5], [1061.5, 3627.5, 10.3048, 6],
  [1068.5, 3627.5, 10.2636, 6], [1072.5, 3627.5, 10.2179, 6], [1086.5, 3626.5, 11.2083, 6], [1071.5, 3637.5, 9.5584, 5], [1079.5, 3636.5, 9.4642, 5.5], [1064.5, 3637.5, 9.4386, 5], [1057.5, 3625.5, 9.3468, 3.5], [1085.5, 3636.5, 9.465, 5], [1042.5, 3625.5, 9.3259, 5], [1043.5, 3628.5, 14.3914, 4],
  [1028.5, 3648.5, 13.622, 2], [1056.5, 3632.5, 8.5178, 1.5, 1], [1019.5, 3616.5, 11.4748, 2], [1054.5, 3640.5, 8.9187, 2]];
const byId = new Map(BINS.filter(b => b[2]).map(b => [b[0], b]));

export const elevatorIds = [...BINS.map(b => b[0]), ...ADDED.map(a => a[0]), 352521364];
export const elevatorPass = {
  name: 'Grain elevator on Industrial Road',
  homeIds: [...byId.keys()],
  fit(b) {
    const row = byId.get(b?.id);
    if (!row || b.industrialSite || !near2(b, row[2])) return b;
    const { roofParts, workshop, storeys, likely, ...rest } = b;
    return { ...rest, ...asBin(b.id, row[1]), ...seen, style: { ...b.style, ...seen.style } };
  },
  finish(course) {
    const have = new Map((course?.buildings ?? []).map(b => [b?.id, b])), first = have.get(394445605);
    if (!first?.industrialSite || have.has(ADDED[0][0])) return;
    for (const [id, row, mapped] of BINS) if (!mapped && !have.has(id)) course.buildings.push({ id, name: '', ...asBin(id, row), ...seen });
    for (const [id, model, build, row] of ADDED) course.buildings.push({ id, name: '', kind: 'industrial', ...row, industrialSite: site(id, model, build), ...seen });
    // The headhouse: the map's box is an earlier pass's row, so it is redrawn here.
    const i = course.buildings.findIndex(b => b?.id === 352521364 && !b.industrialSite && near2(b, [1060.3, 3649.48]));
    if (i >= 0) {
      const { roofParts, workshop, storeys, likely, ...rest } = course.buildings[i], [x0, z0, x1, z1] = HOUSE;
      course.buildings[i] = { ...rest, kind: 'industrial', poly: [[1056.8, z0], [x1, z0], [x1, 3650.7], [1056.8, 3650.7]], height: 13.5, ridge: 20, roof: 'flat', ...seen, style: { ...rest.style, ...seen.style },
        venueSolids: [{ id: 352521364, poly: plan(x0, 3654.45, x1, z1) }], industrialSite: site(352521364, 'elevator-headhouse', headhouse) };
    }
    const old = course.photoTreeExclusions ?? [], keys = new Set(old.map(String));
    course.photoTreeExclusions = [...old, ...CROWNS.filter(c => !keys.has(String(c)))];
  },
};
