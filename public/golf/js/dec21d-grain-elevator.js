// The grain elevator on Industrial Road that no street photo reaches. The atlas has four small outlines there, typed as garages and
// a shed. The 2023 aerial shows the bins, and the 2020 LiDAR gives each cone's centre, radius, eave and peak (median residual
// under 0.1 m), the two legs, the spouts from their heads, the tanks under the head house and the brown shed between the bins.
import { group } from './north-washington-fronts.js';
import { bin, binRings, ring } from './dec21-south-photo-scenes.js';

const STEEL = { wall: '#b9bfc0', roof: '#d3d8d7' }, TALL = { wall: '#b3bbc0', roof: '#aab5bc' }, LINE = '#97a0a2', FRAME = '#8d9395', PIPE = '#b4b8b8';
// Bins: x, z, radius, eave, peak above the yard.
const WEST = [1054.81, 3627.41, 4.2, 7.9, 10.3], SOUTH = [1054.98, 3637.03, 4.2, 7.9, 10.3], FIRST = [1039.36, 3627.76, 4.1, 8.1, 10.4];
const ROWS = [...[1064.75, 1074.83, 1084.83].map(x => [x, 3627.4, 4.85, 6.6, 9.4]), ...[1063.83, 1071.44, 1079.32, 1087.4].map(x => [x, 3637.05, 3.8, 7.3, 9.1])];
const SILOS = [[1101.25, 3622.78, 3.6, 20.4, 22.3], [1101.5, 3648.82, 3.7, 19.8, 22.3]];
const TANKS = [[1102.2, 3631.6, 3.6, 17.5, 16], [1102.2, 3639.4, 3.6, 17.5, 16], [1096.2, 3631.2, 2.1, 16.1, 10], [1096.2, 3636, 2.1, 16.1, 10], [1096.2, 3640.8, 2.1, 16.1, 10]];

const stand = (near, far, list, look, rings, n = 16) => list.forEach(([x, z, r, eave, peak]) => {
  bin(near, [x, z], r, eave, peak, { ...look, n });
  binRings(near, [x, z], r, Array.from({ length: rings }, (_, i) => eave * (i + 1) / (rings + 1)), LINE, n);
  if (far) bin(far, [x, z], r, eave, peak, { ...look, n: 6 });
});
/** A spout: a square pipe between two points in the air. */
function pipe(g, [x0, y0, z0], [x1, y1, z1], w = .34) {
  const h = Math.hypot(x1 - x0, z1 - z0) || 1, s = [-(z1 - z0) / h * w / 2, (x1 - x0) / h * w / 2], a = (o, y) => [[x0 + s[0] * o, y0 + y, z0 + s[1] * o], [x1 + s[0] * o, y1 + y, z1 + s[1] * o]];
  const q = [a(-1, -w / 2), a(1, -w / 2), a(1, w / 2), a(-1, w / 2)], n = [[0, -1, 0], [s[0], 0, s[1]], [0, 1, 0], [-s[0], 0, -s[1]]];
  q.forEach((e, i) => { const f = q[(i + 1) % 4]; g.face([e[0], e[1], f[1], f[0]], PIPE, 'METAL', n[i]); });
}
/** A bucket elevator in its frame: two trunks, four legs tied every six metres, a head on top. */
function leg(near, far, x, z, top) {
  for (const o of [-.35, .35]) near.post(x + o, z, .4, 0, top - 1.6, PIPE, 'METAL', false);
  for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) near.post(x + i * .95, z + k * .95, .12, 0, top - 1.6, FRAME, 'METAL', false);
  for (let y = 6; y < top - 3; y += 6) near.walls([[x - 1, z - 1], [x + 1, z - 1], [x + 1, z + 1], [x - 1, z + 1]], y, y + .14, FRAME, 'METAL');
  near.post(x, z, 2, top - 1.6, top, PIPE, 'METAL');
  far.post(x, z, 1.3, 0, top, PIPE, 'METAL', false);
}
const box = (g, x0, z0, x1, z1, y0, y1, c, m = 'METAL', o) => g.prism([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, c, m, o);
/** A long roof ridged down its middle, north to south. */
function gable(g, x0, z0, x1, z1, eave, peak, wall, roof) {
  const x = (x0 + x1) / 2;
  g.walls([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0, eave, wall, 'METAL');
  for (const [z, n] of [[z0, -1], [z1, 1]]) g.face([[x0, eave, z], [x1, eave, z], [x, peak, z]], wall, 'METAL', [0, 0, n]);
  for (const [e, n] of [[x0, -1], [x1, 1]]) g.face([[e, eave, z0], [e, eave, z1], [x, peak, z1], [x, peak, z0]], roof, 'METALROOF', [n * .2, 1, 0]);
}

const SITES = new Map([
  [394445605, { at: [1037.96, 3626.73], bins: [FIRST] }],
  [693532064, { at: [1053.23, 3636.2], bins: [SOUTH] }],
  [139661318, { at: [1053.16, 3626.66], bins: [WEST], poly: [[1043.5, 3622.3], [1050.5, 3622.3], [1050.5, 3623.2], [1059, 3623.2], [1059, 3631.6], [1050.5, 3631.6], [1050.5, 3641.5], [1043.5, 3641.5]],
    extra(near, far) {
      for (const g of [near, far]) gable(g, 1043.5, 3622.3, 1050.5, 3641.5, 6, 6.9, '#a39487', '#8e6a5a');
      leg(near, far, 1049.2, 3632.6, 33.9);
      for (const to of [[1034.5, 20, 3640.6], [1039.6, 10.3, 3628], [1054.6, 10.4, 3627.6], [1054.8, 10.4, 3636.8], [1059.6, 10.2, 3628]]) pipe(near, [1049.2, to[1] > 15 ? 32.5 : 19.6, 3632.6], to);
      pipe(near, [1034.5, 20, 3640.6], [1030.4, 16, 3642.8]);
    } }],
  [156890106, { at: [1082.55, 3625.36], bins: [], peak: 22.3, floor: [1084.8, 3627.1],
    // One wall to walk into round both rows, the tanks and the tall silos: the gaps between them are full of machinery.
    poly: [[1059.9, 3622.5], [1089.7, 3622.5], [1089.7, 3632.4], [1097.6, 3632.4], [1097.6, 3619.2], [1105.8, 3619.2], [1105.8, 3652.5], [1097.8, 3652.5], [1097.8, 3642.9], [1091.3, 3642.9], [1091.3, 3640.9], [1059.9, 3640.9]],
    extra(near, far) {
      stand(near, null, ROWS, STEEL, 2);
      // From afar each row is one wall under its cones.
      box(far, 1060, 3624, 1089.6, 3631, 0, 6.6, STEEL.wall, 'METAL', { top: false }); box(far, 1060.1, 3634.2, 1091.1, 3639.9, 0, 7.3, STEEL.wall, 'METAL', { top: false });
      for (const [x, z, r, eave, peak] of ROWS) ring([x, z], r, 4, Math.PI / 4).forEach((p, i, a) => { const q = a[(i + 1) % 4]; far.face([[p[0], eave, p[1]], [q[0], eave, q[1]], [x, peak, z]], STEEL.roof, 'METALROOF', [(p[0] + q[0]) / 2 - x, r, (p[1] + q[1]) / 2 - z]); });
      stand(near, far, SILOS, TALL, 5);
      for (const [x, z, r, top, n] of TANKS) near.prism(ring([x, z], r, n), 0, top, TALL.wall, 'ROLL_UP', { topColour: '#c3c8c9', topMat: 'METAL' });
      box(far, 1099, 3628.2, 1105.6, 3642.8, 0, 17.5, TALL.wall);
      // Dump shed at the foot, head house over the tanks, and the conveyors along the rows.
      box(near, 1093, 3628.4, 1098.4, 3643.4, 0, 6.2, '#c4c6c2'); box(near, 1098.6, 3633.9, 1105.4, 3636.8, 17.5, 25, '#bfc4c5'); box(far, 1098.6, 3633.9, 1105.4, 3636.8, 17.5, 25, '#bfc4c5');
      box(near, 1059.6, 3627.1, 1086.2, 3627.8, 9.5, 10.1, PIPE, 'METAL', { bottom: true }); box(near, 1060.2, 3636.7, 1090.4, 3637.4, 9, 9.6, PIPE, 'METAL', { bottom: true });
      leg(near, far, 1092.4, 3634, 37.1);
      for (const to of [[1101.2, 22.4, 3623.2], [1101.5, 22.4, 3648.4], [1099.4, 25, 3635.3]]) pipe(near, [1092.8, 35.5, 3634.1], to);
      for (const to of [[1086, 10.2, 3627.6], [1089.8, 9.7, 3637]]) pipe(near, [1092.2, 19.4, 3634], to);
      for (const z of [3629, 3636.6, 3644.4]) pipe(near, [1105.4, 18.6, 3635.4], [1112, 8.4, z]);
    } }],
]);

const mean = poly => poly.reduce(([x, z], [a, c]) => [x + a / poly.length, z + c / poly.length], [0, 0]);
function model({ bins, extra, floor }) {
  const near = group({ near: true }), far = group({ far: true });
  stand(near, far, bins, STEEL, 3);
  extra?.(near, far);
  return { floorAt: floor ?? bins[0].slice(0, 2), step: 0, groups: [near.data(), far.data()] };
}

export const grainElevatorIds = [...SITES.keys()];
export const dec21dElevatorPass = {
  name: 'Grain elevator on Industrial Road',
  fit(b) {
    const row = SITES.get(b?.id);
    if (!row || b.industrialSite || Math.hypot(...mean(b.poly).map((v, i) => v - row.at[i])) > 1.5) return b;
    const { roofParts, workshop, storeys, ...rest } = b, [first] = row.bins;
    return { ...rest, kind: 'industrial', height: first?.[3] ?? 6.6, ridge: row.peak ?? first[4], roof: 'cone',
      poly: row.poly ?? ring(first, first[2], 16).map(p => p.map(v => +v.toFixed(2))),
      aerial: { imagery: 'MSDIS 2023', lidar: 2020, by: 'eye' },
      industrialSite: { district: 'street-view', model: 'grain-elevator-' + b.id, ...model(row) },
      style: { ...b.style, wall: 'metal', roofMaterial: 'metal', source: 'aerial' } };
  },
};
