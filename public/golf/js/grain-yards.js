// The two grain yards south of town, where the map leaves out most of the steel. Industrial Road elevator (5396, 5397, 5765, 5844, Jun 2026): two
// guyed legs, their spouts, the second row of bins and three tall silos. Harvester Road mill (5019, 5314, 5353, May 2026): the tan mill tower between the
// bins. The survey's returns off all of it stood there as trees up to 37 m high; the legs found from the photos lie within a metre of them.
import { frame, group, windowOn } from './corridor-photo-fronts.js';
import { bin, binRings, ring } from './dec21-south-photo-scenes.js';
import { hall, pipe, plate } from './photo-halls.js';
import { strut } from './photo-yards.js';

const STEEL = { wall: '#a3adb4', roof: '#c9cecd' }, RINGS = '#8d989f', RUST = '#86685a', PALE = '#b9bfbf';
/** Round galvanised bin [x, z, radius, eave, peak]; `head` = height of a leg head standing on it. */
function steelBin([x, z, r, eave, peak, head]) {
  const near = group({ near: true }), far = group({ far: true });
  bin(near, [x, z], r, eave, peak, { ...STEEL, n: 20 }); bin(far, [x, z], r, eave, peak, { ...STEEL, n: 10 }); binRings(near, [x, z], r, Array.from({ length: Math.floor(eave / 2.8) }, (_, i) => 1.4 + 2.8 * i), RINGS, 20);
  bin(near, [x, z], .55, peak, peak + .4, { ...STEEL, n: 6, mat: 'METAL', from: peak - .4 });
  if (head) for (const g of [near, far]) g.post(x, z, .7, peak, head, PALE, 'METAL');
  return { floorAt: [x, z], step: 0, groups: [near, far].map(g => g.data()) };
}
/** A guyed leg: twin casings gone rusty, ties, a caged ladder, a railed head and spouts [height, x, height, z] from it. */
function leg(x, z, top, spouts, guys) {
  const near = group({ near: true }), far = group({ far: true }), both = group();
  for (const dx of [-.42, .42]) near.post(x + dx, z, .42, -.4, top - 1.2, RUST, 'METAL', false); far.post(x, z, 1.05, -.4, top - 1.2, RUST, 'METAL', false);
  for (let y = 3; y < top - 3; y += 3) near.post(x, z + .3, .1, y, y + .1, RUST, 'METAL').box(frame([x - .75, z + .32], [x + .75, z + .32]), 0, y, 1.5, .1, 0, .64, RUST, 'METAL', { back: true });
  for (const s of [-.22, .22]) near.post(x + s, z - .55, .05, 0, top - 2, PALE, 'METAL', false); for (let y = 2.5; y < top - 2; y += 1.5) near.box(frame([x + .35, z - .95], [x - .35, z - .95]), 0, y, .7, .06, 0, .4, PALE, 'METAL', { back: true });
  both.prism([[x - .95, z - .55], [x + .95, z - .55], [x + .95, z + .55], [x - .95, z + .55]], top - 1.3, top, '#a39a90', 'METAL', { bottom: true });
  for (const y of [top - 2, top * .56]) { const f = [[x - 1.5, z - 1.3], [x + 1.5, z - 1.3], [x + 1.5, z + 1.3], [x - 1.5, z + 1.3]]; near.prism(f, y, y + .1, RUST, 'METAL', { bottom: true }); f.forEach((p, i) => near.quad(frame(p, f[(i + 1) % 4]), 0, y + 1, 3, .06, 0, PALE, 'METAL')); }
  for (const [y, tx, ty, tz] of spouts) { strut(near, [x, y, z], [tx, ty, tz], .34, y > top * .8 ? PALE : '#a08a7c'); strut(far, [x, y, z], [tx, ty, tz], .34, PALE); }
  for (const [gx, gz] of guys) strut(near, [x, top - 1.6, z], [gx, .1, gz], .035, '#6d7072');
  return { near, far, both };
}
const square = (x, z, r) => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], done = (floorAt, o) => ({ floorAt, step: 0, groups: [o.both, o.near, o.far].map(g => g.data()) });

/** The west leg over the four bins by the road, with the ribbed boot house at its foot. */
function westLeg() {
  const [x, z] = [1048.3, 3632], o = leg(x, z, 33.8, [[31.5, 1029.8, 16.4, 3643.1], [19, 1038, 10.5, 3626.7], [19, 1039.6, 10, 3637.2], [19, 1053.2, 10, 3626.6], [19, 1053.2, 9.9, 3636.2]], [[1022, 3618], [1070, 3612], [1034, 3660]]);
  o.both.prism(square(x, z, 1.7), -.5, 5.4, '#93a0a6', 'METAL', { topColour: '#c9cecd' }); o.near.post(1019.5, 3616.5, .3, -.5, 11.4, '#7d6d5d', 'WOOD').box(frame([1018.6, 3616.2], [1020.6, 3616.9]), 0, 10.6, 2.1, .12, .05, .1, '#7d6d5d', 'WOOD', { back: true, bottom: true });
  return done([x, z], o);
}
/** The tall east leg, feeding the silos and, by a long truss, the head on the drive-through tower. */
function eastLeg() {
  const [x, z] = [1092.8, 3633.2], o = leg(x, z, 37, [[33, 1100.5, 24.2, 3623.5], [33, 1100.5, 29, 3635.5], [33, 1101.5, 25, 3647.5], [22, 1079.2, 9.9, 3636.9], [22, 1082.5, 9.2, 3625.4]], [[1118, 3608], [1070, 3606], [1080, 3664]]), a = [x, 27.5, z], b = [1062.6, 18.4, 3649.3];
  for (const dy of [0, 1]) strut(o.near, [a[0], a[1] + dy, a[2]], [b[0], b[1] + dy, b[2]], .12, '#a08a7c'); strut(o.far, a, b, .4, '#a08a7c'); for (let i = 0; i < 12; i++) { const at = (t, y) => a.map((v, k) => v + (b[k] - v) * t + (k === 1 ? y : 0)); strut(o.near, at(i / 12, i % 2), at((i + 1) / 12, 1 - i % 2), .07, '#a08a7c'); }
  return done([x, z], o);
}

/** Harvester Road mill tower (5353): tan ribbed steel, brown corner trim, a drive canopy to the north and the bin dryer on its west side. */
function millTower() {
  const tan = '#cdbb92', brown = '#6a5440', blue = '#7ba3c4', o = hall([955.4, 3308.9], [968.2, 3308.8], 9.1, { eave: 14.4, wall: tan, roofColour: '#8c7a66', trim: brown, fascia: brown, rake: brown, ov: .15, roof: { type: 'gable', along: 'b', top: 16.4 } }), { near, far, shell, faces: { n, w, e } } = o, dark = '#33363a';
  windowOn(near, w, 1.9, 10, 1.1, 1.05, dark, .2); plate(near, w, 4.5, 9.2, .95, 2.1, dark, 'DOOR'); near.box(w, 5, 12.1, .35, .25, .3, .3, '#4b4b49', 'METAL'); plate(near, w, 1.5, 1.3, 1.1, .95, '#4a4640', 'LOUVER');
  for (const g of [near, far]) g.box(w, 3.5, 5.1, 4.1, 3.7, 1.9, 1.9, '#8f9aa1', 'METAL', { bottom: true }); for (const u of [3.5, 5.5, 7.5]) near.box(w, u, 5.1, .1, 3.7, 1.95, .06, '#c3c9ca', 'METAL'); near.box(w, 1.9, 4.55, 5.7, .12, 2.3, 2.3, '#c9c7bd', 'METAL', { bottom: true }).box(w, 3.4, 8.8, 4.3, .08, 2, 2, '#8d9294', 'METAL', { bottom: true }); for (const y of [9.35, 9.9]) near.box(w, 3.4, y, 4.3, .05, 2, .05, '#a9afb0', 'METAL');
  near.face([w.p(5, 5.1, 1), w.p(6.6, 5.1, 1), w.p(5.9, 3.6, 1), w.p(5.7, 3.6, 1)], '#a7adb0', 'METAL', w.n).box(w, 3, 2.6, 4, .15, 1.2, .5, dark, 'METAL', { bottom: true });
  windowOn(near, n, 3, 10.1, .7, 1.1, dark, .2); plate(near, n, 11, 9.9, .95, 2.1, dark, 'DOOR'); windowOn(near, n, 7.4, 3.6, .7, 1.1, dark, .2); windowOn(near, n, 2.9, 1.3, .7, 1.05, dark, .2); plate(near, n, 10.6, 0, .95, 2.1, dark, 'DOOR');
  // Drive canopy across to the north bins, and the blue bridge from the upper door to the leg over them.
  shell.face([n.p(-.5, 5.7, 0), n.p(12.8, 5.7, 0), n.p(12.8, 5.2, 8.2), n.p(-.5, 5.2, 8.2)], '#93a1a8', 'METALROOF', [0, 1, 0]).face([n.p(-.5, 5.35, 0), n.p(12.8, 5.35, 0), n.p(12.8, 4.9, 8.2), n.p(-.5, 4.9, 8.2)], '#5b4436', 'PLAIN', [0, -1, 0]); for (const [u, k] of [[-.5, -1], [12.8, 1]]) shell.face([n.p(u, 5.35, 0), n.p(u, 5.7, 0), n.p(u, 5.2, 8.2), n.p(u, 4.9, 8.2)], '#54402f', 'PLAIN', n.t.map(v => v * k)); shell.quad(n, -.5, 4.9, 13.3, .3, 8.2, '#54402f'); for (const u of [.2, 12.2]) near.box(n, u, -.4, .22, 5.4, 8, .22, '#4c4f50', 'METAL', { back: true });
  const from = n.p(11.5, 10, .1), to = [972.4, 11.6, 3297]; strut(shell, from, to, .5, blue); for (const y of [.8, 1.3]) strut(near, [from[0], from[1] + y, from[2]], [to[0], to[1] + y, to[2]], .06, blue); pipe(near, e, 4.5, 14, '#8a7a5e');
  return { floorAt: [961, 3307.5], step: .1, groups: [shell, far, near].map(g => g.data()) };
}

const ROUND = [[1061.2, 3627, 3.6, 8.6, 10.3], [1069.6, 3627.2, 3.6, 8.6, 10.25], [1064.2, 3637.3, 3.6, 8, 9.45], [1071.7, 3637.3, 3.6, 8, 9.55], [1079.2, 3636.9, 3.6, 8, 9.45], [1086.6, 3637, 3.5, 8, 9.45], [1100.5, 3623.5, 3.6, 21.3, 23.8], [1100.5, 3635.5, 3.6, 21.3, 23.8, 29.2], [1101.5, 3647.5, 3.6, 20.6, 24.8]];
const ROAD = { street: 'Industrial Road', camera: [1010.55, 3659.11], views: [5396, 5765, 5844], maxDistance: 110 }, base = { kind: 'industrial', front: Math.PI, by: 352521364, at: [1062, 3649], reach: 25 };
/** Rows for the additions of landmark-business-fronts.js. */
export const GRAIN_YARDS = [
  ...ROUND.map(([x, z, r, eave, peak, head], i) => ({ ...base, id: -2112301 - i, poly: ring([x, z], r, 16).map(p => p.map(v => +v.toFixed(2))), height: eave, ridge: peak, roof: 'cone', model: 'yard-bin-' + i, build: () => steelBin([x, z, r, eave, peak, head]), ref: ROAD })),
  { ...base, id: -2112310, poly: square(1048.3, 3632, 1.7), height: 5.4, ridge: 33.8, roof: 'flat', model: 'west-leg', build: westLeg, ref: ROAD },
  { ...base, id: -2112311, poly: square(1092.8, 3633.2, 1.2), height: 37, ridge: 37, roof: 'flat', model: 'east-leg', build: eastLeg, ref: ROAD },
  { ...base, id: -2112312, by: 947729457, at: [972.9, 3295.1], poly: [[955.4, 3308.9], [968.2, 3308.8], [968.27, 3317.9], [955.47, 3318]], height: 14.4, ridge: 16.4, roof: 'gable', model: 'mill-tower', build: millTower, ref: { street: 'Harvester Road', camera: [927.12, 3298], views: [5353, 5019, 5314], maxDistance: 75 } },
];
/** Survey returns off the elevator's steel: raw records [x, z, height, radius, kind if not 0]. */
export const ELEVATOR_RETURNS = [[1093.5, 3633.5, 37.116, 4], [1100.5, 3635.5, 29.3528, 7], [1101.5, 3647.5, 24.8886, 5], [1100.5, 3623.5, 23.8511, 5], [1048.5, 3632.5, 33.8773, 2.5], [1067.5, 3648.5, 16.0196, 2, 1], [1035.5, 3641.5, 20.5605, 3], [1043.5, 3635.5, 27.7485, 4], [1028.5, 3635.5, 12.8101, 1.5], [1061.5, 3627.5, 10.3048, 6],
  [1068.5, 3627.5, 10.2636, 6], [1072.5, 3627.5, 10.2179, 6], [1086.5, 3626.5, 11.2083, 6], [1071.5, 3637.5, 9.5584, 5], [1079.5, 3636.5, 9.4642, 5.5], [1064.5, 3637.5, 9.4386, 5], [1057.5, 3625.5, 9.3468, 3.5], [1085.5, 3636.5, 9.465, 5], [1042.5, 3625.5, 9.3259, 5], [1043.5, 3628.5, 14.3914, 4],
  [1028.5, 3648.5, 13.622, 2], [1056.5, 3632.5, 8.5178, 1.5, 1], [1019.5, 3616.5, 11.4748, 2], [1054.5, 3640.5, 8.9187, 2]];
