// The railway the street survey left out, the rail bed under every track, and the cleared corridor beside it.
// Pure: no DOM, no three.js, no clock.
//
// 1. Missing track (local/gameplay-dec12/train/NOTES.md section 2): the CPKC Kansas City Subdivision main and the
//    Chillicothe siding run through town between the north fragment (1440, 817) and the drawn track just north of
//    W 3rd St (1091, 2080). Alignments are the OSM ways (199026129 main, 316465012 siding), with the corners eased
//    into circular curves. (North of (1845, 404) the outer terrain sits about 5 m above the town ground model, so
//    the main is not carried on there.)
// 2. Rail bed: one height profile per line, shared by the drawing (rail-district.js) and the trains
//    (train-track.js), so wheels and rails agree. Culvert and creek dips and bridge sags are filled level (a
//    morphological closing: hollows up to about 120 m across), bridges span straight between their approaches,
//    grade crossings keep to the road, and the bed climbs no steeper than 2 % (2.5 % down into a crossing).
// 3. Corridor: tree returns standing on the track or hanging into the clearance envelope (records in CORRIDOR_TREES,
//    matched exactly like every other photoTreeExclusions entry).
import { SURFACE } from './config.js';
import { railLines, chainLines } from './train-track.js';
import { LINES } from './train-schedule.js';

const MAIN = 'trains:cpkc-main-town';
const SIDING = 'trains:cpkc-siding-town';

/** OSM way 199026129 (CPKC, usage=main) from the north fragment to the drawn track at W 3rd St. */
const MAIN_TOWN = [[1440, 817.8], [1406, 841], [1356, 880], [1297, 937], [1272, 965], [1221, 1031], [1132, 1163], [1083, 1245],
  [1068, 1281], [1053, 1333], [1044, 1404], [1051, 1835], [1059, 1901], [1091.1, 2080]];
/** OSM way 316465012, the Chillicothe siding (5,063 ft), 5 to 8 m east of the main through town. */
const SIDING_TOWN = [[1440, 822], [1359, 884], [1307, 934], [1269, 976], [1219, 1042], [1110, 1203], [1084, 1255], [1065, 1311],
  [1052, 1374], [1047, 1452], [1058, 1838], [1067, 1907], [1099.3, 2080]];

/**
 * Replace each corner of a polyline with a circular curve of `radius` (less where the tangents are short), sampled
 * every `step` metres. Ends stay where they are, so the line still meets its neighbours.
 */
export function easeCorners(pts, radius, step = 4) {
  const out = [pts[0].slice()];
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], [cx, cz] = pts[i + 1];
    const l1 = Math.hypot(bx - ax, bz - az), l2 = Math.hypot(cx - bx, cz - bz);
    if (l1 < 1e-6 || l2 < 1e-6) continue;
    const ux = (bx - ax) / l1, uz = (bz - az) / l1, vx = (cx - bx) / l2, vz = (cz - bz) / l2;
    const turn = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz);
    if (Math.abs(turn) < 2e-3) { out.push([bx, bz]); continue; }
    const half = Math.tan(Math.abs(turn) / 2);
    const t = Math.min(radius * half, l1 * 0.48, l2 * 0.48), R = t / half;
    const p1x = bx - ux * t, p1z = bz - uz * t;
    // Centre of the curve: to the side the line turns toward.
    const side = Math.sign(turn), nx = -uz * side, nz = ux * side;
    const ox = p1x + nx * R, oz = p1z + nz * R;
    const a0 = Math.atan2(p1z - oz, p1x - ox), n = Math.max(2, Math.ceil(Math.abs(turn) * R / step));
    for (let k = 0; k <= n; k++) {
      const a = a0 + turn * k / n;
      out.push([ox + Math.cos(a) * R, oz + Math.sin(a) * R]);
    }
  }
  out.push(pts.at(-1).slice());
  return out;
}

const samePoint = (p, q) => !!p && !!q && Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01;

/** Push the points of `pts` (keeping `ends` metres at each end) out to `gap` metres from the polyline `from`. */
export function spread(pts, from, gap, ends) {
  const out = pts.map((p) => p.slice());
  if (from.length < 2) return out;
  const length = [0];
  for (let i = 1; i < pts.length; i++) length.push(length[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = length.at(-1);
  for (let i = 1; i < pts.length - 1; i++) {
    const keep = Math.min(length[i], total - length[i]);
    if (keep < ends) continue;
    const [x, z] = pts[i];
    let best = null;
    for (let j = 1; j < from.length; j++) {
      const [ax, az] = from[j - 1], [bx, bz] = from[j], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l2));
      const qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(x - qx, z - qz);
      if (!best || d < best.d) best = { d, qx, qz, nx: -dz / Math.sqrt(l2), nz: dx / Math.sqrt(l2) };
    }
    const want = gap * Math.min(1, (keep - ends) / 40 + 0.6);
    if (best.d >= want) continue;
    let ux = x - best.qx, uz = z - best.qz;
    const l = Math.hypot(ux, uz);
    if (l > 1e-3) { ux /= l; uz /= l; } else { const s = Math.sign(best.nx) || 1; ux = best.nx * s; uz = best.nz * s; }
    out[i] = [best.qx + ux * want, best.qz + uz * want];
  }
  // Ease the pushed stretch back into a fair line.
  for (let pass = 0; pass < 3; pass++) {
    const prev = out.map((p) => p.slice());
    for (let i = 2; i < out.length - 2; i++) {
      out[i][0] = (prev[i - 1][0] + 2 * prev[i][0] + prev[i + 1][0]) / 4;
      out[i][1] = (prev[i - 1][1] + 2 * prev[i][1] + prev[i + 1][1]) / 4;
    }
  }
  return out;
}

const round = (pts) => pts.map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100]);

/** The end of a drawn line nearest (x, z) within `reach` metres, exactly as drawn, or the point itself. */
function snap(railway, [x, z], reach = 4) {
  let best = null, d = reach;
  for (const line of railway) {
    for (const p of [line.pts?.[0], line.pts?.at(-1)]) {
      if (!p) continue;
      const e = Math.hypot(p[0] - x, p[1] - z);
      if (e < d) { d = e; best = p; }
    }
  }
  return best ? [best[0], best[1]] : [x, z];
}

/**
 * Add the missing CPKC track to course.railway and the corridor's tree returns to course.photoTreeExclusions
 * (once; mutates and returns the course). Called by world.js before the trees are placed.
 */
export function withRailCorridor(course) {
  const railway = course?.railway;
  if (!Array.isArray(railway) || railway.some((l) => l?.id === MAIN)) return course;
  const line = (id, pts, radius) => {
    const ends = [snap(railway, pts[0]), snap(railway, pts.at(-1))];
    return { id, operator: 'CPKC', trains: true, pts: round(easeCorners([ends[0], ...pts.slice(1, -1), ends[1]], radius)) };
  };
  const main = line(MAIN, MAIN_TOWN, 600), siding = line(SIDING, SIDING_TOWN, 420);
  // Track centres at least 4.6 m apart away from the switches (the OSM nodes come within 2.5 m in places).
  const along = [...(railway.find((l) => samePoint(l.pts?.at(-1), main.pts[0]))?.pts ?? []), ...main.pts];
  siding.pts = round(spread(siding.pts, along, 4.6, 90));
  const added = [main, siding];
  course.railway = [...railway, ...added];
  course.photoTreeExclusions = [...(course.photoTreeExclusions ?? []), ...CORRIDOR_TREES];
  return course;
}

// ---------- the rail bed ----------

const SAMPLE = 2; // metres
const CLOSE = 30; // samples either side: dips narrower than 120 m fill level (bridge spans, culverts, creek cuts)
const GRADE = 0.02;
const beds = new WeakMap();

/**
 * One rail-bed height function per drawn line, keyed by the line's `pts` array: (x, z, station) => height of the
 * bed under the track at that station (station.along: metres from the line's first point). Lines on a train
 * route share one profile along the route, so heights agree where lines meet. Memoised per world.
 * @returns {Map<Array, (x:number, z:number, s:{along:number}) => number>}
 */
export function railBed(world) {
  if (!world?.course) return new Map();
  const known = beds.get(world);
  if (known) return known;
  const out = new Map();
  beds.set(world, out);
  const lines = railLines(world.course);
  const used = new Set();
  const chains = [];
  for (const route of Object.values(LINES)) {
    const chain = chainLines(lines, route.from);
    if (!chain.length) continue;
    chains.push(chain);
    for (const c of chain) used.add(c.line);
  }
  for (const line of lines) if (!used.has(line)) chains.push([{ line, reverse: false }]);
  for (const chain of chains) bedAlong(world, chain, out);
  return out;
}

function bedAlong(world, chain, out) {
  const terrain = (x, z) => world.terrainHeightAt?.(x, z) ?? world.heightAt(x, z);
  // Sample the chain every 2 m: ground under the centre and under the sleeper ends, road and bridge flags.
  const xs = [], zs = [], ground = [], road = [], bridge = [], spans = [];
  let offset = 0;
  for (const { line, reverse } of chain) {
    const pts = reverse ? [...line.pts].reverse() : line.pts;
    const n = Math.max(1, Math.round(line.length / SAMPLE));
    const first = xs.length ? 1 : 0;
    spans.push({ line, reverse, from: offset, length: line.length });
    // Walk the polyline at n + 1 evenly spaced arc lengths.
    let j = 0, acc = 0;
    for (let k = first; k <= n; k++) {
      const s = line.length * k / n;
      while (j < pts.length - 2 && acc + Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]) < s) {
        acc += Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]);
        j++;
      }
      const [ax, az] = pts[j], [bx, bz] = pts[j + 1];
      const seg = Math.hypot(bx - ax, bz - az) || 1, t = Math.min(1, Math.max(0, (s - acc) / seg));
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t, nx = -(bz - az) / seg, nz = (bx - ax) / seg;
      xs.push(x); zs.push(z);
      const g = terrain(x, z);
      const side = Math.max(terrain(x + nx * 1.3, z + nz * 1.3), terrain(x - nx * 1.3, z - nz * 1.3)) - 0.05;
      ground.push(Math.max(g, side));
      road.push(world.surfaceAt?.(x, z) === SURFACE.ROAD && !world.bridgeAt?.(x, z) ? g : NaN);
      bridge.push(line.bridge ? 1 : 0);
    }
    offset += line.length;
  }
  const n = xs.length;
  if (n < 2) return;
  const step = offset / (n - 1);
  // A road under a rail bridge (or beside its abutments) is no grade crossing.
  const clear = Math.round(15 / step);
  for (let i = 0; i < n; i++) {
    if (!bridge[i]) continue;
    for (let k = Math.max(0, i - clear); k <= Math.min(n - 1, i + clear); k++) road[k] = NaN;
  }
  // Closing: the highest ground within reach, then the lowest of those. Narrow hollows fill to their rims; slopes
  // and broad valleys keep to the ground. Bridge decks are left to the spans below.
  const g = Float64Array.from(ground, (v, i) => bridge[i] ? NaN : v);
  const lift = new Float64Array(n), bed = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let m = -Infinity;
    for (let k = Math.max(0, i - CLOSE); k <= Math.min(n - 1, i + CLOSE); k++) if (g[k] > m) m = g[k];
    lift[i] = m;
  }
  for (let i = 0; i < n; i++) {
    let m = Infinity;
    for (let k = Math.max(0, i - CLOSE); k <= Math.min(n - 1, i + CLOSE); k++) if (lift[k] < m) m = lift[k];
    bed[i] = Number.isFinite(m) ? Math.max(m, Number.isFinite(g[i]) ? g[i] : -Infinity) : NaN;
  }
  // Bridges: straight from approach to approach.
  for (let i = 0; i < n;) {
    if (!bridge[i]) { i++; continue; }
    let j = i;
    while (j < n && bridge[j]) j++;
    const a = i > 0 ? bed[i - 1] : NaN, b = j < n ? bed[j] : NaN;
    const ya = Number.isFinite(a) ? a : Number.isFinite(b) ? b : ground[i];
    const yb = Number.isFinite(b) ? b : ya;
    for (let k = i; k < j; k++) bed[k] = ya + (yb - ya) * (k - i + 1) / (j - i + 1);
    i = j;
  }
  for (let i = 0; i < n; i++) if (!Number.isFinite(bed[i])) bed[i] = ground[i];
  // No grade steeper than a roadbed: raise (fill) toward the higher neighbour.
  const rise = GRADE * step;
  for (let i = 1; i < n; i++) if (!bridge[i]) bed[i] = Math.max(bed[i], bed[i - 1] - rise);
  for (let i = n - 2; i >= 0; i--) if (!bridge[i]) bed[i] = Math.max(bed[i], bed[i + 1] - rise);
  // Grade crossings: the rails sit in the road, and the track comes down to it at no more than 2.5 %.
  const cap = new Float64Array(n).fill(Infinity), near = new Uint8Array(n), slope = 0.025 * step;
  for (let i = 0; i < n; i++) if (Number.isFinite(road[i])) cap[i] = road[i];
  for (let i = 1; i < n; i++) cap[i] = Math.min(cap[i], cap[i - 1] + slope);
  for (let i = n - 2; i >= 0; i--) cap[i] = Math.min(cap[i], cap[i + 1] + slope);
  for (let i = 0; i < n; i++) {
    if (Number.isFinite(road[i])) bed[i] = road[i];
    else if (cap[i] < bed[i]) { bed[i] = cap[i]; near[i] = 1; }
  }
  // Vertical curves: round the breaks off, keeping clear of the ground (except where a crossing holds it down).
  for (let pass = 0; pass < 4; pass++) {
    const prev = Float64Array.from(bed);
    for (let i = 1; i < n - 1; i++) {
      if (Number.isFinite(road[i])) continue;
      const smooth = (prev[i - 1] + 2 * prev[i] + prev[i + 1]) / 4;
      bed[i] = bridge[i] || near[i] ? smooth : Math.max(smooth, ground[i] - 0.03);
    }
  }
  const pinned = bed;
  const profile = Float32Array.from(pinned);
  const at = (s) => {
    const f = Math.min(n - 1, Math.max(0, s / step)), i = Math.min(n - 2, Math.floor(f)), t = f - i;
    return profile[i] + (profile[i + 1] - profile[i]) * t;
  };
  for (const { line, reverse, from, length } of spans) {
    out.set(line.pts, (x, z, st) => at(from + (reverse ? length - st.along : st.along)));
  }
}

/** Ground under a rail line's centre at a station, for the embankment and bridge views. */
export function bedAt(world, line, along) {
  const fn = railBed(world).get(line.pts);
  return fn ? fn(0, 0, { along }) : null;
}

// ---------- the corridor ----------

/**
 * Tree returns cleared from the track (generated by local/gameplay-dec12/train/corridor-trees.mjs): trunks within
 * 4.2 m of a running track's centre, or crowns reaching into the 2.4 m clearance half-width below 7 m.
 * [x, z, height, crown radius, kind], exactly as in the tree records.
 */
export const CORRIDOR_TREES = Object.freeze([
  [1059.5, 1390.5, 18.539306640625, 7, 0], [1064.5, 1332.5, 11.367996215820312, 2.5, 0],
  [1058.5, 1341.5, 12.722976684570312, 2, 0], [1052.5, 1341.5, 12.360733032226562, 3, 0],
  [1141.5, 2419.5, 18.649215698242188, 8, 0], [75.5, 2541.5, 17.236663818359375, 7, 0],
  [228.5, 2469.5, 15.893508911132812, 5, 0], [-271.5, 2714.5, 14.771392822265625, 8, 0],
  [1125.5, 2971.5, 15.064346313476562, 5, 0], [943.5, 2381.5, 14.536224365234375, 4, 0],
  [-451.5, 2798.5, 9.415374755859375, 5.684255599975586, 0], [-457.5, 2801.5, 9.126907348632812, 4, 0],
  [439.5, 2390.5, 8.840194702148438, 5, 0], [-299.5, 2716.5, 11.4544677734375, 2, 0],
  [1119.5, 2382.5, 9.264266967773438, 3, 0], [1119.5, 2393.5, 9.194961547851562, 3, 1],
  [1119.5, 2405.5, 8.974990844726562, 2, 1], [1119.5, 2387.5, 8.663467407226562, 3, 0],
  [1118.5, 2374.5, 9.10858154296875, 2, 1], [1124.5, 2414.5, 8.724472045898438, 3, 0],
  [-404.5, 2768.5, 4.9037933349609375, 1.5, 0], [-446.5, 2789.5, 4.95849609375, 2, 0],
  [-260.5, 2697.5, 4.7766876220703125, 1.5, 0], [-396.5, 2764.5, 4.8405303955078125, 1.5, 1],
  [-364.5, 2748.5, 4.615203857421875, 1.5, 0], [-246.5, 2690.5, 4.811676025390625, 1.5, 1],
  [-254.5, 2694.5, 4.8136444091796875, 2, 0], [-286.5, 2710.5, 4.701324462890625, 1.5, 0],
  [-368.5, 2750.5, 4.6436004638671875, 1.5, 0], [-294.5, 2718.5, 6.9484405517578125, 2, 0],
  [-371.5, 2756.5, 4.6880340576171875, 1.5, 0], [1119.5, 2412.5, 8.987396240234375, 2, 1],
  [-384.5, 2758.5, 4.6980743408203125, 1.5, 0], [-65.5, 2601.5, 4.808013916015625, 2, 0],
  [-348.5, 2740.5, 4.5764923095703125, 1.5, 0], [-177.5, 2656.5, 4.8625946044921875, 2.5, 0],
  [-144.5, 2640.5, 4.8157958984375, 3, 0], [-140.5, 2638.5, 4.8386688232421875, 3, 0],
  [-333.5, 2733.5, 4.5726776123046875, 2, 0], [-201.5, 2668.5, 4.88323974609375, 3, 0],
  [-390.5, 2761.5, 4.825408935546875, 1.5, 0], [-150.5, 2643.5, 4.8902740478515625, 2.5, 0],
  [-355.5, 2748.5, 4.72369384765625, 1.5, 0], [-422.5, 2777.5, 5.046875, 2, 0],
  [-411.5, 2776.5, 4.69915771484375, 1.5, 0], [-157.5, 2646.5, 4.835205078125, 2.5, 0],
  [-183.5, 2659.5, 4.829925537109375, 2.5, 0], [-80.5, 2608.5, 4.877471923828125, 2.5, 0],
  [-307.5, 2720.5, 4.7291412353515625, 2.5, 0], [1124.5, 2400.5, 9.280853271484375, 2, 1],
  [-378.5, 2755.5, 4.792327880859375, 1.5, 0], [1124.5, 2404.5, 9.003616333007812, 2.5, 1],
  [-341.5, 2737.5, 4.510711669921875, 2, 0], [1146.5, 3763.5, 5.7170562744140625, 1.5, 1],
  [1877.5, 2790.5, 17.8700008392334, 3.9100000858306885, 0],
  [2083.5, 2927.5, 14.489999771118164, 4.179999828338623, 0],
  [2883.5, 3406.5, 12.720000267028809, 2.190000057220459, 0],
  [3362.5, 3554.5, 12.149999618530273, 1.9500000476837158, 0], [2410.5, 3155.5, 13.75, 2.5899999141693115, 0],
  [2431.5, 3173.5, 13.960000038146973, 2.759999990463257, 0],
  [2422.5, 3167.5, 12.819999694824219, 1.9500000476837158, 0],
  [3095.5, 3464.5, 13.270000457763672, 2.0299999713897705, 0],
  [2878.5, 3407.5, 13.930000305175781, 2.109999895095825, 0],
  [1980.5, 2853.5, 15.4399995803833, 1.899999976158142, 0],
  [2866.5, 3405.5, 14.850000381469727, 1.899999976158142, 0],
  [2539.5, 3250.5, 11.699999809265137, 2.5199999809265137, 0],
  [3391.5, 3563.5, 8.479999542236328, 2.390000104904175, 0],
  [2413.5, 3160.5, 10.84000015258789, 2.190000057220459, 0],
  [2489.5, 3212.5, 11.960000038146973, 1.899999976158142, 0],
  [2479.5, 3206.5, 7.829999923706055, 2.259999990463257, 0],
  [2559.5, 3264.5, 11.199999809265137, 1.899999976158142, 0],
  [2582.5, 3279.5, 9.640000343322754, 1.899999976158142, 0],
  [2534.5, 3245.5, 10.670000076293945, 1.899999976158142, 0],
  [4076.5, 4234.5, 19.510000228881836, 4.300000190734863, 0],
  [4070.5, 4235.5, 22.639999389648438, 3.240000009536743, 0],
]);
