// The white house with the two-storey stone portico on Liv 243, built after the 2020 scan and missing from the map.
// Corners are crossed from photos 3794, 3796 and 3798 (June 2026, 30 m apart): they meet within 0.2 m, heights within 0.1 m.
// The back and the north end are in no photo and stay plain. The lot was raised when the house was built; the ground here is
// still the scan's, so the house stands 0.9 m lower than in life.
import { frame, group } from './north-washington-fronts.js';

const WHITE = '#eceef0', TRIM = '#f3f4f4', ROOF = '#3b3d43', LEDGE = '#8d867f', DECK = '#8c7364', DOWN = [0, -1, 0];
const WING = { x0: 1229.3, x1: 1241, z0: -248.3, z1: -214.7, eave: 3, ridge: 7.6 };
// Two storeys behind four columns, under a gable that starts above a roof skirt.
const MID = { z0: -236.5, z1: -224.7, wall: 1242, columns: 1243.65, eave: 5.75, foot: 7.41, peak: 10.65, axis: -230.6, ridgeEnd: 1231.7 };
const glass = [0, 0, .2];

export const LIV_243_HOUSE = Object.freeze({ id: -2112022, kind: 'house', height: 5.75, ridge: 10.65, roof: 'gable', storeys: 2, front: Math.PI / 2,
  poly: [[1229.3, -248.3], [1241, -248.3], [1241, -236.5], [1242, -236.5], [1242, -224.7], [1241, -224.7], [1241, -214.7], [1229.3, -214.7]] });
/** Concrete drive to the road and the apron before the garage doors (3794). */
export const LIV_243_DRIVE = [{ poly: [[1241.1, -249.4], [1247, -249.4], [1250.5, -245.6], [1296, -244.3], [1301.2, -246], [1301.2, -235.8], [1296, -237.5], [1250, -238.3], [1241.1, -238.3]],
  material: 'concrete', colour: '#c4c0b8', driveable: true, source: 'liv-243-house' }];

export function porticoHouse() {
  const both = group(), near = group({ near: true }), far = group({ far: true }), W = WING, M = MID, O = .35;
  const east = frame([W.x1, W.z1], [W.x1, W.z0]), south = frame([W.x0, W.z1], [W.x1, W.z1]), stone = frame([M.wall, M.z1], [M.wall, M.z0]);
  const wall = (f, y1, c = WHITE, m = 'SIDING', y0 = -1) => both.quad(f, 0, y0, f.L, y1 - y0, 0, c, m);
  for (const f of [frame([W.x1, W.z1], [W.x1, M.z1]), frame([W.x1, M.z0], [W.x1, W.z0]), south, frame([W.x1, W.z0], [W.x0, W.z0]), frame([W.x0, W.z0], [W.x0, W.z1])]) wall(f, W.eave);
  for (const z of [M.z1, M.z0]) { const a = [W.x0, z], b = [M.wall, z]; wall(z === M.z1 ? frame(a, b) : frame(b, a), M.eave); }
  wall(frame([W.x0, M.z0], [W.x0, M.z1]), M.eave); wall(stone, M.eave, LEDGE, 'STONE');
  both.hip(W.x0 - O, W.z0 - O, W.x1 + O, W.z1 + O, W.eave - .02, W.ridge, ROOF, 'SHINGLE');
  // Gable roof with its street end cut off by the skirt.
  const half = 6.65, foot = 4.4, eaveX = 1244.15, gableX = 1242.1, rake = gableX + .25, at = (x, y, s) => [x, y, M.axis + s];
  for (const s of [1, -1]) both.face([at(eaveX, M.eave, s * half), at(gableX, M.foot, s * foot), at(rake, M.foot, s * foot), at(rake, M.peak, 0), at(M.ridgeEnd, M.peak, 0), at(W.x0 - .4, M.eave, s * half)], ROOF, 'SHINGLE', [0, 1, s]);
  both.face([at(eaveX, M.eave, half), at(eaveX, M.eave, -half), at(gableX, M.foot, -foot), at(gableX, M.foot, foot)], ROOF, 'SHINGLE', [1, 1, 0]);
  both.face([at(W.x0 - .4, M.eave, half), at(W.x0 - .4, M.eave, -half), at(M.ridgeEnd, M.peak, 0)], ROOF, 'SHINGLE', [-1, 1, 0]);
  both.face([at(gableX, M.foot, foot), at(gableX, M.foot, -foot), at(gableX, M.peak, 0)], WHITE, 'SIDING', [1, 0, 0]);
  both.face([[M.wall, 5.6, M.axis + half], [eaveX, 5.6, M.axis + half], [eaveX, 5.6, M.axis - half], [M.wall, 5.6, M.axis - half]], TRIM, 'PLAIN', DOWN);
  both.prism([[M.wall, -236.9], [1244.1, -236.9], [1244.1, -224.3], [M.wall, -224.3]], -1, .32, DECK, 'CONCRETE');
  for (const z of [-224.6, -228.5, -232.5, -236.5]) {
    far.post(M.columns, z, .34, .3, 5.62, TRIM, 'PLAIN', false);
    const ring = (r, n = 12) => Array.from({ length: n }, (_, i) => [M.columns + r * Math.cos(i / n * 2 * Math.PI), z + r * Math.sin(i / n * 2 * Math.PI)]);
    near.walls(ring(.18), .3, 5.62, TRIM, 'PLAIN'); near.post(M.columns, z, .48, .3, .46, TRIM).post(M.columns, z, .48, 5.4, 5.62, TRIM, 'PLAIN', false);
  }
  // Fascias and gutters, barge boards, and the oval light in the gable.
  const lip = (f, y, d) => near.box(f, 0, y, f.L, .2, d, .06, TRIM);
  lip(frame([eaveX, M.axis + half], [eaveX, M.axis - half]), M.eave - .19, .03);
  for (const s of [1, -1]) { const a = [W.x0 - .4, M.axis + s * half], b = [eaveX, M.axis + s * half]; lip(s > 0 ? frame(a, b) : frame(b, a), M.eave - .19, .03); }
  lip(frame([W.x1 + O, W.z1 + O], [W.x1 + O, M.axis + half]), W.eave - .2, .02); lip(frame([W.x1 + O, M.axis - half], [W.x1 + O, W.z0 - O]), W.eave - .2, .02);
  lip(frame([W.x0 - O, W.z1 + O], [W.x1 + O, W.z1 + O]), W.eave - .2, .02); lip(frame([W.x1 + O, W.z0 - O], [W.x0 - O, W.z0 - O]), W.eave - .2, .02);
  for (const s of [1, -1]) near.face([at(rake + .01, M.foot - .2, s * foot), at(rake + .01, M.foot + .02, s * foot), at(rake + .01, M.peak + .02, 0), at(rake + .01, M.peak - .24, 0)], TRIM, 'PLAIN', [1, 0, 0]);
  const oval = (r, h, d, c, m) => near.face(Array.from({ length: 14 }, (_, i) => [gableX + d, 8.7 + h * Math.sin(i / 7 * Math.PI), M.axis + r * Math.cos(i / 7 * Math.PI)]), c, m, [1, 0, 0]);
  oval(.6, .4, .02, TRIM, 'PLAIN'); oval(.49, .3, .035, '#5f6f7c', 'PLAIN');
  for (const t of [0, Math.PI / 3, -Math.PI / 3]) { const c = Math.cos(t) * .49, s = Math.sin(t) * .3; near.face([[gableX + .05, 8.7 - s - .015, M.axis + c], [gableX + .05, 8.7 + s - .015, M.axis - c], [gableX + .05, 8.7 + s + .015, M.axis - c], [gableX + .05, 8.7 - s + .015, M.axis + c]], TRIM, 'PLAIN', [1, 0, 0]); }
  // Windows: a frame, `n` panes side by side, thin bars, and over the ground floor ones a low arched light.
  const sash = (f, u, y, w, h, n = 1) => {
    near.quad(f, u - .09, y - .09, w + .18, h + .18, .02, TRIM);
    const p = (w - (n - 1) * .08) / n;
    for (let i = 0; i < n; i++) {
      const a = u + i * (p + .08); near.quad(f, a, y, p, h, .035, glass, 'GLASS').quad(f, a, y + h / 2 - .025, p, .05, .05, TRIM);
      for (const k of [.22, .78]) near.quad(f, a + p * k - .009, y, .018, h, .045, TRIM).quad(f, a, y + h * (k < .5 ? .11 : .89), p, .018, .045, TRIM);
    }
    far.quad(f, u, y, w, h, .02, '#747c84');
  };
  const arch = (f, u, y, w, h) => {
    const fan = (r, v, d, c, m) => near.face(Array.from({ length: 9 }, (_, i) => f.p(u + w / 2 - (w / 2 + r) * Math.cos(i * Math.PI / 8), y + (h + v) * Math.sin(i * Math.PI / 8), d)), c, m, f.n);
    fan(.1, .1, .02, TRIM, 'PLAIN'); fan(-.02, 0, .035, '#66727c', 'PLAIN');
    for (const t of [.25, .5, .75]) { const c = -Math.cos(t * Math.PI), s = Math.sin(t * Math.PI); near.face([f.p(u + w / 2 - .012, y, .05), f.p(u + w / 2 + .012, y, .05), f.p(u + w / 2 + c * w / 2 + .012, y + s * h, .05), f.p(u + w / 2 + c * w / 2 - .012, y + s * h, .05)], TRIM, 'PLAIN', f.n); }
  };
  for (const u of [1.4, 8.6]) { sash(stone, u, .68, 1.8, 1.52, 2); arch(stone, u, 2.3, 1.8, .52); }
  for (const u of [1.45, 5.05, 8.65]) sash(stone, u, 4.05, 1.7, 1.5, 2);
  // Front door between two side lights, under its own fan.
  near.quad(stone, 4.9, .32, 2, 2.2, .02, TRIM); arch(stone, 4.95, 2.5, 1.9, .55);
  near.quad(stone, 5.42, .34, .96, 2.08, .05, '#e9ebeb', 'DOOR').quad(stone, 5.64, 1.1, .52, 1.05, .07, glass, 'GLASS');
  for (const u of [5.02, 6.48]) near.quad(stone, u, .75, .3, 1.6, .04, glass, 'GLASS');
  far.quad(stone, 4.95, .35, 1.9, 2.6, .02, '#d9dcdd');
  for (const u of [4.55, 7.25]) near.post(M.wall + .5, M.z1 - u, .34, .32, .75, '#2c2d2f').post(M.wall + .5, M.z1 - u, .4, .75, 1.2, '#4c6a36', 'LEAF');
  // South wing: stone up to the sills, three windows, two more round the corner.
  both.quad(east, 0, -1, 10, 2.1, .06, LEDGE, 'STONE'); near.box(east, 0, 1.08, 10, .07, .11, .11, '#b9b4ab', 'CONCRETE');
  sash(east, .85, 1.3, .7, 1.45); sash(east, 4.1, 1.3, 1.6, 1.45, 2); sash(east, 8.4, 1.3, .7, 1.45); sash(south, 1.6, 1.3, .7, 1.45); sash(south, 4.9, 1.3, .75, 1.45);
  // North wing: side door, a double and a single garage door with a strip of lights.
  near.quad(east, 22.52, 0, .96, 2.14, .02, TRIM).quad(east, 22.6, .02, .8, 2.02, .04, '#e4e6e6', 'DOOR').quad(east, 22.7, .95, .6, .95, .055, glass, 'GLASS');
  for (const [u, w] of [[21.85, .62], [23.55, .55], [29.05, .55], [32.9, .7]]) both.quad(east, u, -1, w, 2.1, .05, LEDGE, 'STONE');
  for (const [u, w, n] of [[24.2, 4.7, 8], [29.75, 3, 5]]) {
    near.quad(east, u - .12, -.1, w + .24, 2.47, .03, TRIM); both.quad(east, u, -.1, w, 2.35, .05, '#e6e8e8', 'SECTIONAL_GARAGE');
    for (let i = 0; i < n; i++) near.quad(east, u + (i + .16) * w / n, 1.84, w / n * .68, .26, .065, '#4e565e');
  }
  for (const u of [.05, 33.47]) near.box(east, u, -.3, .09, 3.1, .1, .09, TRIM);
  return { floorAt: [1243, -231], step: -.18, groups: [both, near, far].map(g => g.data()) };
}
