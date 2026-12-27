// 400-block Locust Street brick row (shell id 104326408): eight party-walled
// buildings under one outline, with 443 (Joyful Seasons) at z ~1897 and 445 just
// north of it. The north end is the three-storey Wenzel's block. Roof heights are
// LiDAR plateaus; its Clay Street and rear walls are measured from Street View
// 2166. The Locust storefronts follow 5255 (June 2026), whose camera was solved
// from the LiDAR party walls because its recorded spot is 3 m out.
// Decisions: every face is wound from an explicit outward normal (north -Z,
// south +Z, east +X, west -X); UVs are world metres; layered parts keep >=2 cm
// offsets to avoid z-fighting; housing derives bounds from buf, so none returned.
import { Color } from 'three';

const rgb = hex => new Color(hex).toArray();
const [cream, black, darkTan, glassTint, warm, sill, roofCol, dark, shadowCol] =
  [0xe6d8b6, 0x1b1a19, 0x8c7652, 0x2b3a40, 0xffd9a0, 0xcdbf9f, 0x4a4643, 0x141618, 0x3b3936].map(rgb);
// Poly corners: NW, SW (facade, west) and NE, SE (rear, east).
const Z0 = 1849.55, Z1 = 1922.07, X0 = 258.09, X1 = 257.36, EAST0 = 290.67, EAST1 = 289.94, EZ0 = 1849.89, EZ1 = 1922.41;
const SEASONS = [1894.45, 1899.95];
const W = [-1, 0, 0], E = [1, 0, 0], N = [0, 0, -1], S = [0, 0, 1], U = [0, 1, 0], D = [0, -1, 0];

// Party-wall sections, north to south, in metres above 443's floor. `roof` is
// [west, east] at the front and rear walls, `deep` the x where the tall part stops. 443 itself steps down twice behind its shop.
const SECTIONS = [
  { z: [Z0, 1862.8], roof: [14.37, 12.55], brick: 0xa8604a, rear: 0x86685a, deck: 0x3c3b3a },
  { z: [1862.8, 1869.2], roof: [11.9, 10.7], deep: 283.6, brick: 0xa8604a, rear: 0x86685a, deck: 0xd6d5cf },
  { z: [1869.2, 1874.9], roof: [8.5, 7.65], deep: 269.6, brick: 0xb0694f, rear: 0x7d4635, deck: 0x6d6c68 },
  { z: [1874.9, 1886.4], roof: [7.9, 6.05], brick: 0x505256, rear: 0xc9c5bb, deck: 0xdcdbd5 },
  { z: [1886.4, SEASONS[0]], roof: [9.8, 8.47], brick: 0x927a6f, rear: 0xdfddd6, deck: 0xc4c3bd },
  { z: SEASONS, roof: [7.4, 7.15], deep: 275, brick: 0x7d4a3e, rear: 0x7d4635, deck: 0xdcdbd5 },
  { z: [SEASONS[1], 1913.9], roof: [6, 4.7], brick: 0x9d5d48, rear: 0x7d4635, deck: 0x7c7d7c },
  { z: [1913.9, Z1], roof: [5.2, 4.05], brick: 0x8a3f33, rear: 0xcdc7ba, deck: 0xdcdbd5 },
];
// Clay Street wall of the Wenzel's block, x of each feature from photo 2166.
const PIERS = [283.9, 277.3, 271, 264.7];
const THIRD = [288.3, 285.3, 282.2, 280.5, 278.8, 276.6, 272.5, 270.3, 269, 267.4, 263.8, 261];
const SECOND = [288.2, 285.1, 282.1, 280.4, 278.7, 276.6, 274.4, 272.5, 270.3, 269, 265.8, 263.6, 261.3];
const REAR = [1851.7, 1854.5, 1857.2, 1859.8];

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
  if (!far) rear(EZ0, EZ0 + 0.35, 12.6, 14.35, 0, rgb(0x4d3f3a));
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
  // West fronts, north to south (5255). Heights above 443's floor.
  const [WA, WB, LOW, STEEL, TILE, ROCK, NAVY, JONES] = [Z0, 1862.8, 1869.2, 1874.9, 1886.4, SEASONS[0], SEASONS[1], 1913.6];
  const [red, clay, steel, taupe, rock, rust, jones] = [WA, LOW, STEEL, TILE, ROCK, NAVY, JONES].map((z, i) => rgb([0xa8604a, 0xb0694f, 0x505256, 0x927a6f, 0x7d4a3e, 0x9d5d48, 0x8a3f33][i]));
  const [chalk, aqua, navy, ivory, slate, umber] = [0xeae8e1, 0xa9cdc8, 0x2d3a58, 0xe2ddd0, 0x3b494d, 0x2b2421].map(rgb);
  const slope = (z0, z1, y1, o1, y0, o0, c, m) => face([p(z0, y1, o1), p(z1, y1, o1), p(z1, y0, o0), p(z0, y0, o0)], [-(y1 - y0), o0 - o1, 0], c, m);
  // Edward Jones: a round gable between two notches.
  const ARCH = [[1916.75, 5.75], [1917.1, 6.1], [1917.55, 6.31], [1917.95, 6.37], [1918.35, 6.31], [1918.8, 6.1], [1919.15, 5.75]];

  if (far) {
    plate(WA, LOW, FOOT, 14.5, 0, red, BRICK);
    plate(WA + 0.5, LOW - 0.5, 0.6, 4.2, 0.02, chalk);
    for (const y of [5.3, 9.3]) plate(WA + 0.8, LOW - 0.8, y, y + 1.9, 0.02, shade(red, 0.62), BRICK);
    plate(LOW, STEEL, FOOT, 8.8, 0, clay, BRICK);
    plate(LOW + 0.3, STEEL - 0.2, 0.2, 4.2, 0.02, aqua);
    plate(STEEL, TILE, 3.5, 8.35, 0.1, steel);
    plate(STEEL, TILE, FOOT, 3.5, 0, umber);
    plate(TILE, ROCK, 7.5, 10, 0, taupe, BRICK);
    plate(TILE, ROCK, FOOT, 7.5, 0, chalk);
    plate(1889.9, 1892.3, 5, 7.4, 0.02, glassTint, GL);
    plate(ROCK, NAVY, FOOT, 8.3, 0, rock, BRICK);
    slope(ROCK + 0.2, NAVY - 0.3, 3.35, 0.05, 2.2, 1.3, black);
    slope(NAVY + 0.2, 1913.1, 6.1, 0.05, 2.85, 1.9, navy);
    plate(NAVY, JONES, FOOT, 6.25, 0, ivory);
    plate(JONES, Z1, FOOT, 5.65, 0, jones, BRICK);
    plate(1915.5, 1920.07, 3.25, 4.4, 0.1, slate);
    plate(JONES + 0.2, Z1 - 0.5, 0.7, 2.85, 0.02, glassTint, GL);
    face([ARCH[0], ARCH[2], ARCH[4], ARCH[6]].map(([z, y]) => p(z, y - 0.1, 0)), W, jones, BRICK);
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

  // Glass in a painted frame; `split` puts rails at fractions of the height, `mull` posts at fractions of the width.
  const pane = (z0, z1, y0, y1, frame, { o = 0.03, split = [], mull = [], t = 0.07 } = {}) => {
    plate(z0, z1, y0, y1, o, frame);
    plate(z0 + t, z1 - t, y0 + t, y1 - t, o + 0.015, glassTint, GL);
    for (const f of split) plate(z0, z1, y0 + (y1 - y0) * f - t / 2, y0 + (y1 - y0) * f + t / 2, o + 0.03, frame);
    for (const f of mull) plate(z0 + (z1 - z0) * f - t / 2, z0 + (z1 - z0) * f + t / 2, y0, y1, o + 0.03, frame);
  };
  const words = (text, z0, z1, y0, y1, o, ink, draw) => signs.push({ text, ink, painted: true, normal: W, drawLettering: draw,
    corners: [p(z0, y0, o), p(z1, y0, o), p(z1, y1, o), p(z0, y1, o)] });
  const fit = (gx, text, font, x, y, w) => { gx.font = font; const k = w / Math.max(1, gx.measureText(text).width);
    gx.save(); gx.translate(x, y); gx.scale(k, 1); gx.fillText(text, 0, 0); gx.restore(); };
  const stone = rgb(0xcbbfae);

  // Wenzel's block: three equal bays, one parapet, narrow sashes in threes between the downpipes.
  plate(WA, LOW, FOOT, 14.2, 0, red, BRICK);
  box(WA, LOW, 14.2, 14.5, 0, 0.16, rgb(0x54423a), P, 'ftbns');
  for (const [z0, z1] of [[WA, 1856.2], [1856.2, WB], [WB, LOW]]) {
    const w = (z1 - z0 - 1.2) / 3;
    for (const [y, h] of [[5.2, 2.1], [9.3, 1.8]]) {
      for (let i = 0; i < 3; i++) {
        const z = z0 + 0.6 + w * (i + 0.5);
        pane(z - 0.4, z + 0.4, y, y + h, chalk, { split: [0.52] });
        plate(z - 0.4, z + 0.4, y + h - 0.35, y + h, 0.065, shade(red, 0.5), BRICK);
      }
      box(z0 + 0.4, z1 - 0.4, y - 0.16, y, 0, 0.1, stone, P, 'ftb');
      plate(z0 + 0.4, z1 - 0.4, y + h + 0.05, y + h + 0.2, 0.04, rgb(0xc08a6c), BRICK);
    }
    plate(z0 + 0.45, z1 - 0.45, 11.7, 13.7, 0.03, shade(red, 1.07), BRICK);
    box(z1 - 0.07, z1 + 0.07, 0.1, 14.2, 0, 0.12, pipe, P, 'fns');
    // White timber shopfront.
    plate(z0 + 0.35, z1 - 0.35, 0, 4.4, 0.04, chalk);
    box(z0 + 0.35, z1 - 0.35, 4.25, 4.45, 0, 0.2, chalk, P, 'ftbns');
    const m = (z0 + z1) / 2;
    for (const [a, c] of [[z0 + 0.6, m - 0.75], [m + 0.75, z1 - 0.6]]) pane(a, c, 0.6, 2.75, chalk, { o: 0.05, mull: [0.5] });
    pane(m - 0.5, m + 0.5, 0.05, 2.35, chalk, { o: 0.05, t: 0.14 });
    pane(z0 + 0.6, z1 - 0.6, 3, 4.1, chalk, { o: 0.05, mull: [0.17, 0.33, 0.5, 0.67, 0.83] });
  }
  // The southern bay's false front falls back to its lower roof.
  const wedge = [[xAt(LOW), 14.45], [262.6, 11.95], [xAt(LOW), 11.95]].map(([x, y]) => [x, g + y, LOW]);
  face(wedge, S, red, BRICK);
  face([[xAt(WB), g + 14.45, WB], [xAt(LOW), g + 14.45, LOW], [262.6, g + 11.95, LOW], [262.6, g + 11.95, WB]], [0.5, 1, 0], rgb(second.rear), BRICK);

  // Low brick shop: terracotta roll under a white cap, turquoise shopfront.
  plate(LOW, STEEL, FOOT, 7.9, 0, clay, BRICK);
  slope(LOW, STEEL, 8.2, 0.3, 7.85, 0, shade(clay, 0.8), BRICK);
  box(LOW, STEEL, 8.2, 8.6, 0, 0.3, shade(clay, 0.96), BRICK, 'ftns');
  box(LOW, STEEL, 8.6, 8.8, 0, 0.2, chalk, P, 'ftns');
  for (const z of [1870.3, 1872.05, 1873.8]) {
    pane(z - 0.42, z + 0.42, 5.25, 7.1, chalk, { split: [0.5] });
    plate(z - 0.42, z + 0.42, 6.7, 7.1, 0.065, shade(clay, 0.5), BRICK);
  }
  box(LOW + 0.3, STEEL - 0.3, 5.08, 5.25, 0, 0.1, stone, P, 'ftb');
  plate(LOW + 0.2, STEEL - 0.1, 0, 3.7, 0.04, aqua);
  box(LOW + 0.1, STEEL, 3.7, 4.3, 0, 0.25, shade(aqua, 0.9), P, 'ftbns');
  pane(1869.8, 1871.9, 0.6, 2.7, aqua, { o: 0.05, mull: [0.5] });
  pane(1872.6, 1873.6, 0.05, 2.5, aqua, { o: 0.05, t: 0.12 });
  pane(1873.9, 1874.6, 0.6, 2.7, aqua, { o: 0.05 });

  // 447: flat steel over a dark recessed entry with timber doors.
  box(STEEL, TILE, 3.5, 8.2, 0, 0.18, steel, mat?.METAL ?? P, 'fbns');
  box(STEEL, TILE, 8.2, 8.36, 0, 0.3, rgb(0x2f3033), P, 'ftbns');
  plate(STEEL, TILE, FOOT, 3.5, 0, umber);
  words('FOUR FORTY SEVEN', 1875.6, 1885.8, 5.5, 6.2, 0.2, '#e9e8e4', (gx, w, h) => { gx.fillStyle = '#e9e8e4'; gx.textAlign = 'center'; gx.textBaseline = 'middle';
    fit(gx, 'FOUR FORTY SEVEN', `500 ${h * 0.95}px "Avenir Next Condensed", "Arial Narrow", Arial, sans-serif`, w / 2, h * 0.54, w * 0.98); });
  for (const [a, c, y] of [[1877.3, 1880, 4.62], [1881.4, 1884.1, 4.62], [1882.1, 1883.6, 4.95]]) plate(a, c, y, y + 0.06, 0.2, chalk);
  face([p(1880.55, 4.7, 0.2), p(1880.75, 4.7, 0.2), p(1881.15, 5.3, 0.2), p(1881.05, 5.3, 0.2)], W, chalk);
  pane(1875.6, 1880.4, 0.55, 2.8, rgb(0x3d332d), { mull: [0.33, 0.67] });
  pane(1882, 1884.2, 0.02, 2.5, rgb(0x6e4e37), { mull: [0.5], t: 0.2 });
  for (const z of [1881.5, 1884.7]) plate(z - 0.11, z + 0.11, 1.5, 1.95, 0.04, warm, LAMP);

  // Next door: painted brick panel, white timber bay, white tile and a pale green canopy.
  plate(TILE, ROCK, 7.5, 9.9, 0, taupe, BRICK);
  box(TILE, ROCK, 9.9, 10.03, -0.3, 0.08, chalk, P, 'ftbns');
  for (const y of [8.1, 9.15]) box(TILE + 0.2, ROCK - 0.2, y, y + 0.1, 0, 0.07, shade(taupe, 0.7), BRICK, 'ftb');
  plate(TILE, ROCK, FOOT, 7.5, 0, chalk);
  pane(1889.85, 1892.35, 5, 7.35, chalk, { mull: [0.5], split: [0.7] });
  for (const [a, c] of [[1886.9, 1889.1], [1893, 1894.2]]) pane(a, c, 5, 7.35, chalk, { mull: [0.5] });
  box(TILE, ROCK, 4.76, 4.93, 0, 0.14, ivory, P, 'ftb');
  plate(TILE, ROCK, 4.45, 4.76, 0.02, rgb(0x8d9a8c));
  for (let k = 1; k < 5; k++) plate(TILE + 0.1, ROCK - 0.1, 3.1 + k * 0.27, 3.115 + k * 0.27, 0.02, shade(chalk, 0.82));
  box(TILE, ROCK, 2.85, 3.08, 0, 0.4, rgb(0x93a493), P, 'ftbns');
  for (const [a, c] of [[1886.75, 1889], [1892.3, 1894.2]]) {
    plate(a, c, 0, 0.62, 0.03, rgb(0x7a5146), BRICK);
    pane(a, c, 0.65, 2.75, chalk, { mull: [0.5] });
  }
  plate(1889, 1892.3, 0, 2.8, 0.02, rgb(0xc9ccac));
  pane(1890.1, 1891.1, 0.03, 2.3, ivory, { o: 0.035, t: 0.13 });

  // 443, Joyful Seasons: rock-faced brick, white lights, timber beside a black sash, black awning over the door.
  const ink = rgb(0x232426), wood = rgb(0x7d5f49);
  plate(ROCK, NAVY, FOOT, 8.15, 0, rock, BRICK);
  box(ROCK, NAVY, 8.15, 8.3, -0.3, 0.09, chalk, P, 'ftbns');
  for (const [a, c] of [[1894.95, 1896.95], [1897.45, 1899.6]]) pane(a, c, 7.15, 7.8, chalk, { t: 0.1 });
  box(1895.3, 1899.3, 6.28, 6.6, 0, 0.09, chalk, P, 'ftbns');
  plate(1895.5, 1899.15, 4.12, 6.28, 0.02, wood, mat?.WOOD ?? P);
  pane(1896.35, 1898.35, 4.15, 6.25, ink, { o: 0.035, mull: [0.5], split: [0.36] });
  box(1895.3, 1899.3, 3.95, 4.12, 0, 0.14, chalk, P, 'ftbns');
  box(1894.8, 1899.6, 3.4, 3.65, 0, 0.12, chalk, P, 'ftbns');
  const a0 = 1894.75, a1 = 1899.65;
  slope(a0, a1, 3.35, 0.05, 2.42, 1.3, black);
  plate(a0, a1, 2.18, 2.42, 1.3, black);
  slope(a0, a1, 2.18, 1.3, 3.3, 0.05, shade(black, 1.6));
  for (const [z, n] of [[a0, N], [a1, S]]) face([p(z, 3.35, 0.05), p(z, 2.18, 1.3), p(z, 2.42, 1.3)], n, black);
  words('Joyful Seasons', a0 + 1.1, a1 - 1.1, 2.2, 2.41, 1.32, '#f1dfb0', (gx, w, h) => { gx.fillStyle = '#f1dfb0'; gx.textAlign = 'center'; gx.textBaseline = 'middle';
    gx.font = `italic ${Math.round(h * 0.86)}px Georgia`; gx.fillText('Joyful Seasons', w / 2, h * 0.52, w * 0.96); });
  // Lit display windows either side of the door that opens on the banquet room.
  const zl = 1896, zr = 1897;
  for (const [a, c] of [[1894.85, 1895.75], [1897.35, 1899.4]]) {
    pane(a, c, 0.75, 2.15, ink);
    plate(a + 0.07, c - 0.07, 0.82, 1.2, 0.05, warm, LAMP);
  }
  box(zl - 0.1, zl, 0, 2.6, 0, 0.06, ink, P, 'fn');
  box(zr, zr + 0.1, 0, 2.6, 0, 0.06, ink, P, 'fs');
  plate(zl, zr, 0, 2.35, 0.02, shade(darkTan, 0.6));
  plate(zl + 0.15, zr - 0.15, 0.85, 2.15, 0.035, shade(warm, 0.8), LAMP);
  plate(zl, zr, 2.35, 2.6, 0.03, ink);

  // Navy steel awning the whole width of the next shop, on timber struts.
  plate(NAVY, JONES, FOOT, 6.05, 0, rust, BRICK);
  box(NAVY, 1913.2, 6.05, 6.25, 0, 0.2, rgb(0x2c2a2a), P, 'ftbns');
  const n0 = 1900.25, n1 = 1913.05;
  slope(n0, n1, 6.05, 0.05, 2.92, 1.9, navy, mat?.METAL ?? P);
  slope(n0, n1, 2.82, 1.9, 5.95, 0.05, shade(navy, 0.6));
  plate(n0, n1, 2.82, 2.92, 1.9, chalk);
  for (const [z, n] of [[n0, N], [n1, S]]) face([p(z, 6.05, 0.05), p(z, 2.82, 0.05), p(z, 2.82, 1.9), p(z, 2.92, 1.9)], n, shade(navy, 0.75));
  plate(1900.4, 1912.9, 0, 2.95, 0.03, ivory, mat?.SIDING ?? P);
  for (const z of [1900.5, 1904.9, 1908.6, 1912.95]) {
    box(z - 0.18, z + 0.18, 0, 2.95, 0, 0.12, umber, P, 'fns');
    for (const [q, n] of [[z - 0.06, N], [z + 0.06, S]]) face([p(q, 1.55, 0.12), p(q, 1.75, 0.12), p(q, 2.85, 1.62), p(q, 2.85, 1.42)], n, umber);
    face([p(z - 0.06, 1.55, 0.12), p(z + 0.06, 1.55, 0.12), p(z + 0.06, 2.85, 1.62), p(z - 0.06, 2.85, 1.62)], [-1.3, -1.5, 0], umber);
  }
  pane(1901.3, 1903.8, 0.02, 2.2, umber, { o: 0.04 });
  plate(1901.4, 1903.7, 0.02, 2.12, 0.06, chalk, mat?.SECTIONAL_GARAGE ?? P);
  pane(1907.2, 1908.05, 0.02, 2.3, umber, { o: 0.04, t: 0.1 });
  plate(1908.8, 1912.75, 0, 0.92, 0.05, rgb(0x9c9994), BRICK);
  plate(1908.8, 1912.75, 0.92, 1, 0.07, umber);
  plate(1908.95, 1912.6, 1.05, 2.65, 0.05, rgb(0xd9d7cf));

  // Edward Jones: notched parapet with a round gable, black shop windows, framed sign and four shades over it.
  const blocks = [[JONES, 1914.3, 5.6], [1914.3, 1915, 5.35], [1915, 1916.75, 5.65], [1919.15, 1920.75, 5.65], [1920.75, 1921.3, 5.35], [1921.3, Z1, 5.6]];
  plate(JONES, Z1, FOOT, 5.35, 0, jones, BRICK);
  for (const [a, c, y] of blocks) {
    if (y > 5.4) plate(a, c, 5.35, y, 0, jones, BRICK);
    box(a, c, y - 0.02, y + 0.12, -0.3, 0.09, chalk, P, 'ftbns');
  }
  face([[1919.15, 5.35], ...ARCH.slice().reverse(), [1916.75, 5.35]].map(([z, y]) => p(z, y, 0)), W, jones, BRICK);
  ARCH.slice(1).forEach(([z1, y1], i) => {
    const [z0, y0] = ARCH[i];
    face([p(z0, y0 - 0.02, 0.09), p(z1, y1 - 0.02, 0.09), p(z1, y1 + 0.13, 0.09), p(z0, y0 + 0.13, 0.09)], W, chalk);
    face([p(z0, y0 + 0.13, 0.09), p(z1, y1 + 0.13, 0.09), p(z1, y1 + 0.13, -0.3), p(z0, y0 + 0.13, -0.3)], [0, z1 - z0, y0 - y1], chalk);
  });
  const J = u => 1913.1 + u;
  plate(J(0.75), J(3.8), 0, 0.68, 0.03, rgb(0xa9452f), BRICK);
  plate(J(5.85), J(8.45), 0, 0.68, 0.03, rgb(0xa9452f), BRICK);
  pane(J(0.75), J(3.8), 0.7, 2.85, ink, { o: 0.04, mull: [0.36, 0.69], split: [0.76] });
  pane(J(5.85), J(8.45), 0.7, 2.85, ink, { o: 0.04, mull: [0.35, 0.67], split: [0.76] });
  pane(J(4.42), J(5.2), 0.02, 2.85, ink, { o: 0.02, t: 0.1, split: [0.72] });
  plate(JONES, J(8.45), 2.86, 3.08, 0.03, shade(jones, 0.72), BRICK);
  for (const [a, c] of [[3.82, 4.3], [5.2, 5.7], [8.48, 8.95]]) plate(J(a), J(c), 2.87, 3.09, 0.045, rgb(0x9d968d));
  box(J(2.4), J(6.97), 3.22, 4.38, 0, 0.16, chalk, P, 'ftbns');
  plate(J(2.53), J(6.84), 3.34, 4.26, 0.175, slate);
  words('Edward Jones', J(2.75), J(6.65), 3.45, 4.15, 0.19, '#f3f2ee', (gx, w, h) => { gx.fillStyle = '#f3f2ee'; gx.textAlign = 'left'; gx.textBaseline = 'middle';
    fit(gx, 'Edward', `500 ${h * 0.95}px Georgia, "Times New Roman", serif`, 0, h * 0.54, w * 0.53); fit(gx, 'Jones', `900 ${h * 0.9}px Arial, Helvetica, sans-serif`, w * 0.545, h * 0.55, w * 0.45); });
  for (const u of [2.75, 3.75, 4.7, 5.7]) {
    slope(J(u) - 0.2, J(u) + 0.2, 5.3, 0.3, 5.12, 0.62, rgb(0x8f979a));
    box(J(u) - 0.02, J(u) + 0.02, 5.28, 5.32, 0, 0.45, rgb(0x6d7376), P, 'ftb');
  }
  plate(J(5.38), J(5.5), 1.6, 1.98, 0.08, black);
  for (const u of [3.75, 5.45]) {
    box(J(u) - 0.32, J(u) + 0.32, 0, 0.42, 0.35, 0.85, rgb(0xb7a488), P, 'ftns');
    box(J(u) - 0.36, J(u) + 0.36, 0.42, 0.62, 0.32, 0.88, rgb(0x6f8a4c), P, 'ftns');
    for (const [z, y, c] of [[-0.2, 0.5, 0xc8516b], [0.05, 0.53, 0xf0eee8], [0.24, 0.49, 0xc8516b]]) plate(J(u) + z - 0.06, J(u) + z + 0.06, y - 0.05, y + 0.06, 0.9, rgb(c));
  }
  // Worn paint on its south wall.
  const worn = (x0, x1, y0, y1) => cross(x => zS(x) + 0.015, x0, x1, is(y0), is(y1), S, rgb(0x8d5444), BRICK);
  for (const q of [[257.9, 258.25, 2.05, 2.6], [259, 260.1, 2.75, 2.95], [257.7, 258.3, 0.35, 0.7], [263.5, 264.6, 1.9, 2.25], [265, 268.4, 0.9, 1.7], [262.2, 263.4, 0.45, 0.65], [270.5, 272.4, 1.6, 2.1]]) worn(...q);
  return { triangles: (buf.triangles ?? 0) - base, signs };
}
