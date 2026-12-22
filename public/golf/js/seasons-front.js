// 400-block Locust Street brick row (shell id 104326408): eight party-walled
// buildings under one outline, with 443 (Joyful Seasons) at z ~1897 and 445 just
// north of it. The north end is the three-storey Wenzel's block. Roof heights are
// LiDAR plateaus; its Clay Street and rear walls are measured from Street View
// 2166. No photo faces the Locust storefronts, so those stay estimated.
// Decisions: every face is wound from an explicit outward normal (north -Z,
// south +Z, east +X, west -X); UVs are world metres; layered parts keep >=2 cm
// offsets to avoid z-fighting; housing derives bounds from buf, so none returned.
import { Color } from 'three';

const rgb = hex => new Color(hex).toArray();
const [cream, black, tan, darkTan, glassTint, warm, sill, roofCol, dark, shadowCol] =
  [0xe6d8b6, 0x1b1a19, 0xb39a72, 0x8c7652, 0x2b3a40, 0xffd9a0, 0xcdbf9f, 0x4a4643, 0x141618, 0x3b3936].map(rgb);
// Poly corners: NW, SW (facade, west) and NE, SE (rear, east).
const Z0 = 1849.55, Z1 = 1922.07, X0 = 258.09, X1 = 257.36, EAST0 = 290.67, EAST1 = 289.94, EZ0 = 1849.89, EZ1 = 1922.41;
const SEASONS = [1894.45, 1899.95];
const W = [-1, 0, 0], E = [1, 0, 0], N = [0, 0, -1], S = [0, 0, 1], U = [0, 1, 0], D = [0, -1, 0];

// Party-wall sections, north to south, in metres above 443's floor. `roof` is
// [west, east] at the front and rear walls, `top` the street parapet, `deep` the
// x where the tall part stops. 443 itself steps down twice behind its shop.
const SECTIONS = [
  { z: [Z0, 1862.8], roof: [14.37, 12.55], top: 14.5, bays: 3, storeys: 3, brick: 0x9c604d, rear: 0x86685a, deck: 0x3c3b3a },
  { z: [1862.8, 1869.2], roof: [11.9, 10.7], top: 12.4, bays: 1, storeys: 3, deep: 283.6, brick: 0x8f5743, rear: 0x86685a, deck: 0xd6d5cf },
  { z: [1869.2, 1874.9], roof: [8.5, 7.65], top: 8.8, bays: 1, storeys: 2, deep: 269.6, brick: 0x7a3f2f, rear: 0x7d4635, deck: 0x6d6c68 },
  { z: [1874.9, 1886.4], roof: [7.9, 6.05], top: 8.8, bays: 2, storeys: 2, brick: 0xa0614a, rear: 0xc9c5bb, deck: 0xdcdbd5 },
  { z: [1886.4, SEASONS[0]], roof: [9.8, 8.47], top: 10.2, bays: 1, storeys: 2, brick: 0x84503c, rear: 0xdfddd6, deck: 0xc4c3bd },
  { z: SEASONS, roof: [7.4, 7.15], top: 8.1, bays: 1, storeys: 2, deep: 275, brick: 0x8d4a35, rear: 0x7d4635, deck: 0xdcdbd5 },
  { z: [SEASONS[1], 1913.9], roof: [6, 4.7], top: 6.4, bays: 3, storeys: 1, brick: 0x9b5a3f, rear: 0x7d4635, deck: 0x7c7d7c },
  { z: [1913.9, Z1], roof: [5.2, 4.05], top: 5.5, bays: 2, storeys: 1, brick: 0x6f3a2c, rear: 0x7d4635, deck: 0xdcdbd5 },
];
// Clay Street wall of the Wenzel's block, x of each feature from photo 2166.
const PIERS = [283.9, 277.3, 271, 264.7];
const THIRD = [288.3, 285.3, 282.2, 280.5, 278.8, 276.6, 272.5, 270.3, 269, 267.4, 263.8, 261];
const SECOND = [288.2, 285.1, 282.1, 280.4, 278.7, 276.6, 274.4, 272.5, 270.3, 269, 265.8, 263.6, 261.3];
const REAR = [1851.7, 1854.5, 1857.2, 1859.8];

function bays() {
  const out = [];
  SECTIONS.forEach((s, k) => {
    const [a, b] = s.z;
    for (let i = 0; i < s.bays; i++) out.push({ s, k, z0: a + (b - a) * i / s.bays, z1: a + (b - a) * (i + 1) / s.bays });
  });
  return out;
}

export function buildSeasonsFront(buf, b, { ground = 0, lod = 0, mat } = {}) {
  const signs = [], base = buf.triangles ?? 0;
  if (b?.id !== undefined && b.id !== 104326408) return { triangles: 0, signs };
  const far = lod === 'far' || lod > 0;
  const P = mat?.PLAIN, BRICK = mat?.BRICK ?? P, GL = mat?.GLASS ?? P, LAMP = mat?.PORCH_LAMP ?? P, DECK = mat?.MEMBRANE ?? P;
  const xAt = z => X0 + (X1 - X0) * (z - Z0) / (Z1 - Z0);
  // `o` = metres out (west) from the facade plane.
  const p = (z, y, o) => [xAt(z) - o, ground + y, z];
  // Wind CCW about the requested outward normal; UV = world metres on the face plane.
  const face = (pts, n, col, m = P) => {
    const [a, c, d] = pts, u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const dot = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    if (dot < 0) pts = pts.slice().reverse();
    const uv = Math.abs(n[1]) > 0.7 ? q => [q[0], q[2]] : Math.abs(n[0]) > 0.7 ? q => [q[2], q[1] - ground] : q => [q[0], q[1] - ground];
    buf.face(pts, col, m, pts.map(uv));
  };
  const plate = (z0, z1, y0, y1, o, col, m, n = W) => face([p(z0, y0, o), p(z1, y0, o), p(z1, y1, o), p(z0, y1, o)], n, col, m);
  // Box projecting from the wall; `sides` picks front/top/bottom/north/south (back is hidden).
  function box(z0, z1, y0, y1, o0, o1, col, m = P, sides = 'ftbns') {
    if (sides.includes('f')) plate(z0, z1, y0, y1, o1, col, m);
    if (sides.includes('t')) face([p(z0, y1, o0), p(z1, y1, o0), p(z1, y1, o1), p(z0, y1, o1)], U, col, m);
    if (sides.includes('b') && y0 > 0.05) face([p(z0, y0, o0), p(z1, y0, o0), p(z1, y0, o1), p(z0, y0, o1)], D, col, m);
    if (sides.includes('n')) face([p(z0, y0, o0), p(z0, y0, o1), p(z0, y1, o1), p(z0, y1, o0)], N, col, m);
    if (sides.includes('s')) face([p(z1, y0, o0), p(z1, y0, o1), p(z1, y1, o1), p(z1, y1, o0)], S, col, m);
  }
  const shade = (c, k) => c.map(v => Math.min(1, v * k));
  const list = bays();
  const g = ground;
  const eAt = z => EAST0 + (EAST1 - EAST0) * (z - Z0) / (Z1 - Z0);
  const zN = x => Z0 + (EZ0 - Z0) * (x - X0) / (EAST0 - X0), zS = x => Z1 + (EZ1 - Z1) * (x - X1) / (EAST1 - X1);
  const roofAt = (s, x) => s.roof[0] + (s.roof[1] - s.roof[0]) * (x - X0) / (EAST0 - X0);
  // `cross` spans x0..x1 on a north/south wall line; `rear` spans z0..z1 on the east one.
  const cross = (z, x0, x1, low, high, n, col, m = BRICK) => {
    const at = typeof z === 'function' ? z : () => z;
    face([[x0, g + low(x0), at(x0)], [x1, g + low(x1), at(x1)], [x1, g + high(x1), at(x1)], [x0, g + high(x0), at(x0)]], n, col, m);
  };
  const rear = (z0, z1, y0, y1, o, col, m = BRICK, y2 = y1) =>
    face([[eAt(z0) + o, g + y0, z0], [eAt(z1) + o, g + y0, z1], [eAt(z1) + o, g + y2, z1], [eAt(z0) + o, g + y1, z0]], E, col, m);
  const is = y => () => y, FOOT = -1.2;

  // Shell: each section's roof, rear wall and the party walls standing above its neighbour.
  SECTIONS.forEach((s, k) => {
    const [z0, z1] = s.z, first = k === 0, last = k === SECTIONS.length - 1;
    const za = first ? zN : () => z0, zb = last ? zS : () => z1;
    const deck = (x0, x1, y0, y1) => {
      const w = x => x === X0 ? [xAt(z0), xAt(z1)] : x === EAST0 ? [eAt(z0), eAt(z1)] : [x, x];
      const [a0, a1] = w(x0), [b0, b1] = w(x1);
      face([[a0, g + y0, za(a0)], [b0, g + y1, za(b0)], [b1, g + y1, zb(b1)], [a1, g + y0, zb(a1)]], U, rgb(s.deck), DECK);
    };
    const brick = rgb(s.brick), back = rgb(s.rear), deep = s.deep ?? EAST0;
    deck(X0, deep, s.roof[0], roofAt(s, deep));
    // Party walls: whichever side is higher shows the difference.
    const next = SECTIONS[k + 1];
    if (next) {
      const x1 = Math.min(deep, next.deep ?? EAST0), up = roofAt(s, 270) > roofAt(next, 270);
      const hi = up ? s : next, lo = up ? next : s;
      cross(z1, xAt(z1), x1, x => roofAt(lo, x), x => roofAt(hi, x) + 0.35, up ? S : N, up ? back : rgb(next.rear));
      if (!far) cross(z1 + (up ? -0.3 : 0.3), xAt(z1), x1, x => roofAt(hi, x), x => roofAt(hi, x) + 0.35, up ? N : S, up ? back : rgb(next.rear));
      if (!far) face([[xAt(z1), g + roofAt(hi, X0) + 0.35, z1], [x1, g + roofAt(hi, x1) + 0.35, z1], [x1, g + roofAt(hi, x1) + 0.35, z1 + (up ? -0.3 : 0.3)],
        [xAt(z1), g + roofAt(hi, X0) + 0.35, z1 + (up ? -0.3 : 0.3)]], U, sill);
    }
    if (!s.deep) rear(z0, last ? EZ1 : z1, FOOT, s.roof[1] + 0.12, 0, back);
  });
  const [wenzel, second, third, , , seasons, south, end] = SECTIONS;
  // Clay Street wall: its parapet runs level while the roof behind falls to the east.
  cross(zN, X0, EAST0, is(FOOT), is(14.35), N, rgb(wenzel.brick));
  if (!far) cross(x => zN(x) + 0.35, X0, EAST0, x => roofAt(wenzel, x), is(14.35), S, rgb(wenzel.rear));
  if (!far) face([[X0, g + 14.35, Z0], [EAST0, g + 14.35, EZ0], [EAST0, g + 14.35, EZ0 + 0.35], [X0, g + 14.35, Z0 + 0.35]], U, dark);
  rear(EZ0, EZ0 + 0.35, 12.6, 14.35, 0, rgb(0x4d3f3a));
  // Second building: a sloping rear wall hides a lower roof behind the tall part.
  const [bz0, bz1] = second.z;
  face([[second.deep, g + 8.5, bz0], [eAt(bz0), g + 8.5, bz0], [eAt(bz1), g + 8.5, bz1], [second.deep, g + 8.5, bz1]], U, rgb(second.deck), DECK);
  face([[second.deep, g + 8.5, bz0], [second.deep, g + 8.5, bz1], [second.deep, g + 11, bz1], [second.deep, g + 11, bz0]], E, rgb(second.rear), BRICK);
  rear(bz0, bz1, FOOT, 11.8, 0, rgb(second.rear), BRICK, 10.1);
  if (!far) face([[eAt(bz0) - 0.3, g + 8.5, bz0], [eAt(bz1) - 0.3, g + 8.5, bz1], [eAt(bz1) - 0.3, g + 10.1, bz1], [eAt(bz0) - 0.3, g + 11.8, bz0]], W, rgb(second.rear), BRICK);
  cross(bz0, second.deep, eAt(bz0), is(8.5), x => roofAt(wenzel, x), S, rgb(wenzel.rear));
  cross(bz1, second.deep, eAt(bz1), is(FOOT), is(10.1), S, rgb(second.rear));
  // Third building stops at a walled yard.
  const [cz0, cz1] = third.z;
  cross(cz0, third.deep, second.deep, is(FOOT), x => roofAt(second, x), S, rgb(second.rear));
  cross(cz1, third.deep, eAt(cz1), is(FOOT), x => roofAt(SECTIONS[3], x) + 0.35, N, rgb(SECTIONS[3].rear));
  face([[third.deep, g + FOOT, cz0], [third.deep, g + FOOT, cz1], [third.deep, g + 7.7, cz1], [third.deep, g + 7.7, cz0]], E, rgb(third.rear), BRICK);
  if (!far) rear(cz0, cz1, FOOT, 2, 0, rgb(third.rear));
  // 443 steps down behind the banquet room.
  const [sz, ez] = SEASONS;
  for (const [x0, x1, y0, y1, up] of [[275, 282, 3.95, 3.4, 7.2], [282, EAST0, 2.87, 2.87, 3.4]]) {
    const e0 = x1 === EAST0 ? eAt(sz) : x1, e1 = x1 === EAST0 ? eAt(ez) : x1;
    face([[x0, g + y0, sz], [e0, g + y1, sz], [e1, g + y1, ez], [x0, g + y0, ez]], U, rgb(seasons.deck), DECK);
    face([[x0, g + y0, sz], [x0, g + y0, ez], [x0, g + up, ez], [x0, g + up, sz]], E, rgb(seasons.rear), BRICK);
  }
  rear(sz, ez, FOOT, 2.95, 0, rgb(seasons.rear));
  cross(sz, 275, eAt(sz), is(2.87), x => roofAt(SECTIONS[4], x) + 0.35, S, rgb(SECTIONS[4].rear));
  cross(ez, 275, eAt(ez), is(2.87), x => roofAt(south, x) + 0.35, N, rgb(south.rear));
  cross(zS, X1, EAST1, is(FOOT), x => roofAt(end, x) + 0.3, S, rgb(end.rear));
  // Stair tower at the back of 445.
  for (const z of [1886.5, 1889.7]) cross(z, 287, 290.6, is(6), is(12.35), z < 1888 ? N : S, rgb(0x8c4634));
  for (const [x, n] of far ? [[290.6, E]] : [[287, W], [290.6, E]])
    face([[x, g + (n === E ? FOOT : 8), 1886.5], [x, g + (n === E ? FOOT : 8), 1889.7], [x, g + 12.35, 1889.7], [x, g + 12.35, 1886.5]], n, rgb(n === E ? 0x6d4135 : 0x8c4634), BRICK);
  face([[287, g + 12.35, 1886.5], [290.6, g + 12.35, 1886.5], [290.6, g + 12.35, 1889.7], [287, g + 12.35, 1889.7]], U, roofCol);
  // 443 black awning is visible from distance too.
  const awning = (z0, z1) => {
    face([p(z0, 3.25, 0.05), p(z1, 3.25, 0.05), p(z1, 2.75, 1.3), p(z0, 2.75, 1.3)], [-0.36, 0.93, 0], black);
    plate(z0, z1, 2.5, 2.75, 1.3, black);
  };

  if (far) {
    for (const { z: [z0, z1], top, storeys, brick } of SECTIONS) {
      plate(z0, z1, 0, top + 0.2, 0, rgb(brick), BRICK);
      plate(z0 + 0.3, z1 - 0.3, 0.5, 3, 0.02, z0 === SEASONS[0] ? warm : glassTint, z0 === SEASONS[0] ? LAMP : GL);
      for (const y of [[], [4.8], [4.9, 8.9]][storeys - 1]) plate(z0 + 0.8, z1 - 0.8, y, y + 2, 0.02, glassTint, GL);
    }
    for (const y of [4.87, 8.88]) cross(x => zN(x) - 0.02, 260.5, 288.7, is(y), is(y + 2.2), N, shade(rgb(wenzel.brick), 0.72), BRICK);
    awning(SEASONS[0] + 0.2, SEASONS[1] - 0.2);
    return { triangles: (buf.triangles ?? 0) - base, signs };
  }

  // Clay Street wall (2166): downspouts on piers, tall sashes, brick panels and faded lettering.
  const north = (x0, x1, y0, y1, o, col, m = P) => cross(x => zN(x) - o, x0, x1, is(y0), is(y1), N, col, m);
  const stoneLintel = rgb(0x8a7660), sash = rgb(0xcfd4d6), pipe = rgb(0x3a2a27), redBrick = rgb(wenzel.brick);
  north(X0, EAST0, FOOT, 0.4, 0.03, shade(redBrick, 0.7), BRICK);
  for (const x of PIERS) {
    north(x - 0.3, x + 0.3, FOOT, 14.5, 0.1, shade(redBrick, 0.9), BRICK);
    north(x - 0.1, x + 0.1, FOOT, 14.4, 0.16, pipe);
    for (const [e, n] of [[x - 0.3, W], [x + 0.3, E]])
      face([[e, g + FOOT, zN(e)], [e, g + FOOT, zN(e) - 0.1], [e, g + 14.5, zN(e) - 0.1], [e, g + 14.5, zN(e)]], n, shade(redBrick, 0.8), BRICK);
  }
  north(EAST0 - 0.55, EAST0, FOOT, 14.55, 0.08, rgb(0x6b5650), BRICK);
  north(X0, X0 + 0.45, FOOT, 14.5, 0.08, rgb(0x4d3f3a), BRICK);
  north(X0, EAST0, 14.18, 14.42, 0.12, rgb(0x54423a));
  const walls = [EAST0 - 0.55, ...PIERS, X0 + 0.45];
  for (let i = 0; i < walls.length - 1; i++) {
    const x0 = walls[i + 1] + 0.5, x1 = walls[i] - 0.5;
    north(x0, x1, 13.5, 14.05, 0.03, rgb(0x8d6a58), BRICK);
    north(x0, x1, 13.38, 13.5, 0.06, shade(redBrick, 0.72), BRICK);
  }
  const sashWindow = (x, y, h = 2.2, w = 0.8) => {
    north(x - w / 2, x + w / 2, y, y + h, 0.02, sash);
    north(x - w / 2 + 0.07, x + w / 2 - 0.07, y + 0.07, y + h - 0.07, 0.04, glassTint, GL);
    north(x - w / 2, x + w / 2, y + h * 0.48, y + h * 0.52, 0.055, sash);
    north(x - w / 2 - 0.08, x + w / 2 + 0.08, y + h, y + h + 0.22, 0.035, stoneLintel);
    north(x - w / 2 - 0.08, x + w / 2 + 0.08, y - 0.12, y, 0.07, stoneLintel);
  };
  for (const x of THIRD) sashWindow(x, 8.88);
  for (const x of SECOND) sashWindow(x, 4.87);
  north(273.9, 274.7, 7.75, 10.4, 0.03, pipe);
  north(266.7, 267.5, 4.1, 6.46, 0.03, shade(redBrick, 0.6));
  sashWindow(288.3, 0.42, 1.8);
  north(272.2, 273.4, -0.6, 1.96, 0.03, dark);
  const limewash = rgb(0xa58f6a);
  for (const [x0, x1] of [[271.4, 276.9], [277.7, 283.5], [284.3, 290]])
    for (const y of [2.67, 4.56]) north(x0, x1, y - 0.05, y + 0.05, 0.03, limewash);
  for (const y of [1.05, 2.95]) north(265.1, 270.6, y - 0.05, y + 0.05, 0.03, limewash);
  // Viewer faces south, so lettering runs from east to west.
  const ghost = (x0, x1, y0, y1, text) => signs.push({ text, ink: '#d5cfc8', painted: true, normal: N,
    corners: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [x, g + y, zN(x) - 0.035]) });
  ghost(289.8, 284.4, 2.95, 4.3, 'WENZEL’S');
  ghost(283.4, 278, 3.62, 4.32, 'COATS SUITS');
  ghost(282.6, 278.6, 2.82, 3.5, 'DRESSES');
  ghost(270.4, 265.4, 1.2, 2.7, 'MILLINERY');

  // Rear walls: stone-headed sashes, one boarded, the shared chimney and a fire-escape landing.
  const back = (z, y, h, col = glassTint, m = GL) => {
    rear(z - 0.45, z + 0.45, y, y + h, 0.02, sash, P);
    rear(z - 0.38, z + 0.38, y + 0.07, y + h - 0.07, 0.04, col, m);
    rear(z - 0.53, z + 0.53, y + h, y + h + 0.24, 0.04, stoneLintel, P);
  };
  REAR.forEach((z, i) => back(z, 8.95, 2.1, ...(i === 1 ? [cream, P] : [])));
  back(1851.7, 5.2, 2.1, cream, P);
  back(1863.4, 8.9, 2, cream, P);
  rear(1863.02, 1863.78, 10, 10.83, 0.06, rgb(0x6b2226), P);
  back(1866.9, 8.9, 1.4);
  rear(EZ0, 1862.8, 12.5, 12.72, 0.05, dark, P);
  rear(EZ0, EZ0 + 0.5, FOOT, 14.55, 0.04, rgb(0x6b5650), BRICK);
  rear(1861.45, 1861.55, FOOT, 12.4, 0.08, cream, P);
  const block = (x0, x1, y0, y1, z0, z1, col, m = P) => {
    for (const [z, n] of [[z0, N], [z1, S]]) cross(z, x0, x1, is(y0), is(y1), n, col, m);
    for (const [x, n] of [[x0, W], [x1, E]]) face([[x, g + y0, z0], [x, g + y0, z1], [x, g + y1, z1], [x, g + y1, z0]], n, col, m);
    face([[x0, g + y1, z0], [x1, g + y1, z0], [x1, g + y1, z1], [x0, g + y1, z1]], U, col, m);
  };
  block(289.7, 290.75, 11.5, 13, 1861.8, 1862.75, rgb(0x5d4038), BRICK);
  block(290.4, 291.7, 8.7, 8.8, 1865.4, 1868.2, dark);
  for (const y of [9.25, 9.75]) block(291.62, 291.7, y, y + 0.05, 1865.4, 1868.2, dark);
  for (const z of [1865.4, 1866.8, 1868.15]) block(291.62, 291.7, 8.8, 9.8, z, z + 0.05, dark);
  // Contact shadow along the facade base (on the sidewalk, lifted clear of it).
  face([p(Z0, 0.025, 0.02), p(Z1, 0.025, 0.02), p(Z1, 0.025, 0.4), p(Z0, 0.025, 0.4)], U, shadowCol);

  list.forEach(({ s, k, z0, z1 }, i) => {
    const is443 = k === 5, is445 = k === 4, w = z1 - z0, mid = (z0 + z1) / 2, H = s.top;
    const brick = rgb(s.brick);
    // Wall field from the storefront band up (closes the 3.15-3.55 gap).
    plate(z0, z1, 3.15, H - 0.66, 0, brick, BRICK);
    plate(z0, z1, 0, 0.12, 0.08, shade(brick, 0.7), BRICK);
    // Pilasters with cream caps.
    for (const [a, c] of [[z0, z0 + 0.34], [z1 - 0.34, z1]]) {
      box(a, c, 0.12, 3.3, 0, 0.12, shade(brick, i % 2 ? 0.92 : 1.06), BRICK, 'fns');
      box(a - 0.02, c + 0.02, 3.3, 3.45, 0, 0.16, cream, P, 'ftb');
    }
    // Storefront: bulkhead, stone sill, display glass with lit/dark interior, recessed door.
    const sz0 = z0 + 0.34, sz1 = z1 - 0.34;
    const dz = is443 ? 1896.5 : mid + (i % 2 ? 0.9 : -0.9), dw = 1.0, zl = dz - dw / 2, zr = dz + dw / 2;
    for (const [a, c] of [[sz0, zl - 0.1], [zr + 0.1, sz1]]) {
      if (c - a < 0.2) continue;
      box(a, c, 0.12, 0.56, 0, 0.06, is443 ? darkTan : shade(tan, 0.85), P, 'fns');
      plate(a + 0.08, c - 0.08, 0.2, 0.48, 0.08, tan);
      box(a, c, 0.56, 0.62, 0, 0.1, sill, P, 'ftbns');
      plate(a, c, 0.62, 2.6, 0.02, glassTint, GL);
      if (is443) {
        plate(a, c, 0.6, 2.6, -0.9, warm, LAMP);
        box(a + 0.3, c - 0.3, 0.12, 0.76, -0.85, -0.3, rgb(0xf4efe4), P, 'ftns');
        box(a + 0.5, a + 0.62, 0.76, 1.1, -0.7, -0.45, rgb(0xb88e50), P, 'ftn');
        box(c - 0.62, c - 0.5, 0.76, 1.1, -0.7, -0.45, rgb(0xb88e50), P, 'fts');
      } else plate(a, c, 0.6, 2.6, -0.9, dark);
      box(a, c, 2.6, 2.68, 0, 0.07, black, P, 'fb');
      plate(a - 0.03, a + 0.03, 0.62, 2.6, 0.05, black);
      plate(c - 0.03, c + 0.03, 0.62, 2.6, 0.05, black);
    }
    box(zl - 0.1, zl, 0, 2.6, 0, 0.06, black, P, 'fn');
    box(zr, zr + 0.1, 0, 2.6, 0, 0.06, black, P, 'fs');
    // Recess: door panel, glass lite, side reveals, soffit and threshold.
    plate(zl, zr, 0, 2.3, -0.6, is443 ? shade(darkTan, 0.6) : black);
    plate(zl + 0.15, zr - 0.15, 0.9, 2.1, -0.58, is443 ? shade(warm, 0.8) : glassTint, is443 ? LAMP : GL);
    face([p(zl, 0, 0), p(zl, 0, -0.6), p(zl, 2.3, -0.6), p(zl, 2.3, 0)], S, shade(tan, 0.7));
    face([p(zr, 0, 0), p(zr, 0, -0.6), p(zr, 2.3, -0.6), p(zr, 2.3, 0)], N, shade(tan, 0.7));
    face([p(zl, 2.3, 0), p(zr, 2.3, 0), p(zr, 2.3, -0.6), p(zl, 2.3, -0.6)], D, shade(black, 1.4));
    face([p(zl, 0.03, 0.04), p(zr, 0.03, 0.04), p(zr, 0.03, -0.6), p(zl, 0.03, -0.6)], U, sill);
    plate(zl, zr, 2.3, 2.6, 0.02, black);
    // Lit transom band with mullions; trim band closes up to the wall field.
    plate(sz0, sz1, 2.68, 3.15, 0.02, is443 ? shade(warm, 0.75) : glassTint, is443 ? LAMP : GL);
    for (let k = 1; k < 4; k++) plate(sz0 + (sz1 - sz0) * k / 4 - 0.025, sz0 + (sz1 - sz0) * k / 4 + 0.025, 2.68, 3.15, 0.05, black);
    box(sz0, sz1, 3.15, 3.3, 0, 0.12, is445 ? cream : shade(brick, 0.75), P, 'ftb');
    // Black awnings on 443 and alternating neighbours, with ends, soffit and shadow.
    if (is443 || i % 3 === 1) {
      const a = z0 + 0.2, c = z1 - 0.2;
      awning(a, c);
      face([p(a, 2.75, 1.3), p(c, 2.75, 1.3), p(c, 3.25, 0.05), p(a, 3.25, 0.05)], [0.36, -0.93, 0], shade(black, 1.6));
      face([p(a, 3.25, 0.05), p(a, 2.5, 1.3), p(a, 2.75, 1.3)], N, black);
      face([p(c, 3.25, 0.05), p(c, 2.5, 1.3), p(c, 2.75, 1.3)], S, black);
      face([p(a, 0.03, 0.42), p(c, 0.03, 0.42), p(c, 0.03, 1.3), p(a, 0.03, 1.3)], U, shadowCol);
    }
    // Upper floor.
    if (is445) {
      box(z0, z1, 3.45, 3.9, 0, 0.08, cream, P, 'ftb');
      plate(mid - 1.2, mid + 1.2, 4.6, 6.6, 0.03, glassTint, GL);
      box(mid - 1.25, mid + 1.25, 4.45, 4.6, 0, 0.14, sill);
      box(mid - 1.25, mid + 1.25, 6.6, 6.85, 0, 0.1, cream);
      for (const s of [-1, 1]) {
        const cz = mid + s * 1.95;
        plate(cz - 0.35, cz + 0.35, 4.8, 6.5, 0.03, glassTint, GL);
        plate(cz - 0.03, cz + 0.03, 4.8, 6.5, 0.06, cream);
        box(cz - 0.4, cz + 0.4, 4.68, 4.8, 0, 0.12, sill);
      }
    } else for (const y of [[], [4.6], [4.9, 8.9]][s.storeys - 1]) {
      const n = w > 6 ? 3 : 2;
      for (let k = 0; k < n; k++) {
        const cz = z0 + w * (k + 0.5) / n, ww = Math.min(1.0, w / n - 0.7);
        plate(cz - ww / 2, cz + ww / 2, y, y + 2.1, 0.03, glassTint, GL);
        box(cz - ww / 2 - 0.06, cz + ww / 2 + 0.06, y - 0.12, y, 0, 0.12, sill, P, 'ftb');
        box(cz - ww / 2 - 0.1, cz + ww / 2 + 0.1, y + 2.1, y + 2.35, 0, is443 ? 0.08 : 0.1, is443 ? cream : shade(brick, 0.8), P, 'fb');
        plate(cz - ww / 2, cz + ww / 2, y + 1.02, y + 1.08, 0.06, is443 ? darkTan : cream);
      }
    }
    // Cornice: corbel band, frieze (corbels on 443/445), projecting cap.
    box(z0, z1, H - 1.0, H - 0.86, 0, 0.08, shade(brick, 0.85), BRICK, 'ftb');
    if (is443 || is445) for (let k = 0; k < Math.floor(w / 0.75); k++) {
      const cz = z0 + 0.375 + k * 0.75;
      box(cz - 0.08, cz + 0.08, H - 0.86, H - 0.66, 0, 0.12, cream, P, 'fbns');
    }
    box(z0, z1, H - 0.86, H - 0.2, 0, 0.06, is445 ? cream : shade(brick, 1.05), BRICK, 'f');
    box(z0 - 0.02, z1 + 0.02, H - 0.2, H + 0.22, 0, 0.26, is443 ? darkTan : shade(cream, i % 2 ? 0.8 : 0.95),
      P, z0 === s.z[0] || z1 === s.z[1] ? 'ftbns' : 'ftb');
  });

  // 443: painted board above the transom, number on the door head. Corners run
  // bottom-left -> bottom-right -> top-right -> top-left as seen from the street
  // (viewer faces +X, so reading left->right is +Z) and the normal points west.
  const [a, c] = SEASONS;
  box(a + 0.6, c - 0.6, 3.6, 4.3, 0, 0.1, black);
  const corners = [p(a + 0.7, 3.65, 0.12), p(c - 0.7, 3.65, 0.12), p(c - 0.7, 4.25, 0.12), p(a + 0.7, 4.25, 0.12)];
  signs.push({ text: 'Joyful Seasons', ink: '#f1dfb0', painted: true, corners, normal: W, drawLettering: (gx, w, h) => {
    gx.fillStyle = '#1b1a19'; gx.fillRect(0, 0, w, h);
    gx.strokeStyle = '#c9a25a'; gx.lineWidth = h * 0.05; gx.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8);
    gx.fillStyle = '#f1dfb0'; gx.textAlign = 'center'; gx.textBaseline = 'middle';
    gx.font = 'italic ' + Math.round(h * 0.58) + 'px Georgia'; gx.fillText('Joyful Seasons', w / 2, h * 0.54, w * 0.86);
  } });
  signs.push({ text: '443', ink: '#f6e6bf', painted: true, normal: W,
    corners: [p(1896.15, 2.33, 0.05), p(1896.85, 2.33, 0.05), p(1896.85, 2.57, 0.05), p(1896.15, 2.57, 0.05)] });
  return { triangles: (buf.triangles ?? 0) - base, signs };
}
