// Grain bins and a storage tank that the atlas types as houses, garages or sheds. Only the Milbank Mills pair stands in a street photo (5190): the 2024 aerial
// shows round steel tops, and the 2020 LiDAR gives each cone's centre, radius, eave and peak (fit residual under 0.2 m).
import { group } from './north-washington-fronts.js';
import { frame } from './corridor-photo-fronts.js';
import { bin, binRings, ring } from './dec21-south-photo-scenes.js';

// id -> { at: outline centre, bins: [[x, z, radius, eave, peak], ...] in world metres above the ground, wall, roof, mat }
const SLATE = { wall: '#5b6c85', roof: '#cbc7ba', rings: '#4f5f77' };
const BINS = new Map([
  [1019564077, { at: [887.06, 2442.44], bins: [[887.76, 2444.98, 6.5, 18.7, 21.7]], ...SLATE }],
  [576101599, { at: [879.86, 2428.67], bins: [[883.49, 2431.14, 6.5, 18.5, 21.8]], ...SLATE }],
  [245548072, { at: [1033.18, 3639.68], bins: [[1029.79, 3643.13, 6.6, 12.4, 16.1], [1039.6, 3637.2, 3.9, 8, 9.7]], ladder: [-.8, .6] }],
  // The three beside it on the elevator yard and one by the tall leg (5765, 5844, Jun 2026).
  [394445605, { at: [1037.96, 3626.73], bins: [[1038, 3626.7, 3.6, 8.5, 10.2]] }],
  [139661318, { at: [1053.16, 3626.58], bins: [[1053.2, 3626.6, 3.7, 8.1, 9.7]] }],
  [693532064, { at: [1053.23, 3636.2], bins: [[1053.2, 3636.2, 3.7, 8.2, 9.6]] }],
  [156890106, { at: [1082.55, 3625.36], bins: [[1082.5, 3625.4, 3.05, 7.4, 8.8]] }],
  [244334875, { at: [-839, 2940], bins: [[-834.1, 2940.95, 6.5, 13, 15.7]], wall: '#7fb0cf', roof: '#a9cfe4', mat: 'METAL' }],
]);
const centre = poly => poly.reduce(([x, z], [a, c]) => [x + a / poly.length, z + c / poly.length], [0, 0]);

function model({ bins, wall = '#a3adb4', roof = '#c9cecd', rings = '#8d989f', mat, ladder }) {
  const near = group({ near: true }), far = group({ far: true });
  for (const [x, z, r, eave, peak] of bins) {
    bin(near, [x, z], r, eave, peak, { wall, roof, mat, n: 24 });
    bin(far, [x, z], r, eave, peak, { wall, roof, mat, n: 12 });
    if (!mat) binRings(near, [x, z], r, Array.from({ length: Math.floor(eave / 2.4) }, (_, i) => 1.1 + 2.4 * i), rings, 24);
    bin(near, [x, z], .6, peak, peak + .4, { wall: roof, roof, n: 6, mat: 'METAL', from: peak - .4 });
  }
  // The caged ladder up the first bin, on the side the given direction points to, with its rest platform.
  if (ladder) { const [x, z, r, eave] = bins[0], [a, c] = ladder, at = (u, d) => [x + a * (r + d) - c * u, z + c * (r + d) + a * u], f = frame(at(.45, .06), at(-.45, .06)), pale = '#c3c9c9';
    for (const u of [.2, .66]) near.box(f, u, .6, .05, eave + .8, .08, .05, pale, 'METAL'); for (let y = .9; y < eave + 1; y += .45) near.quad(f, .2, y, .5, .04, .06, pale, 'METAL');
    for (let y = 2.4; y < eave + 1.4; y += .95) near.box(f, .02, y, .86, .06, .8, .74, pale, 'METAL', { bottom: true }); for (const u of [.05, .8]) near.box(f, u, 2.4, .035, eave - 1.2, .8, .035, pale, 'METAL'); near.box(f, .9, 8.3, 1.1, 1.1, .75, .7, '#9aa4aa', 'METAL', { bottom: true }).box(f, -.6, 2.2, 1.6, .06, .8, .75, pale, 'METAL', { bottom: true }); }
  return { floorAt: bins[0].slice(0, 2), step: 0, groups: [near.data(), far.data()] };
}

export const storageBinIds = [...BINS.keys()];
export const storageBinsPass = {
  name: 'Grain bins and tanks the atlas types as houses',
  fit(b) {
    const row = BINS.get(b?.id);
    if (!row || !['house', 'garage', 'shed'].includes(b.kind) || b.industrialSite || Math.hypot(...centre(b.poly).map((v, i) => v - row.at[i])) > 1.5) return b;
    const { roofParts, workshop, storeys, ...rest } = b, [[x, z, r, eave, peak]] = row.bins;
    return { ...rest, kind: 'industrial', height: eave, ridge: peak, roof: 'cone',
      // One bin: its own circle is the wall to walk into. Two keep the outline drawn round both.
      poly: row.bins.length > 1 ? b.poly : ring([x, z], r, 16).map(p => p.map(v => +v.toFixed(2))),
      industrialSite: { district: 'street-view', model: 'storage-bin-' + b.id, ...model(row) },
      style: { ...b.style, wall: 'metal', roofMaterial: 'metal', source: 'aerial' } };
  },
};
