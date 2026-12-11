// Shared east/south geometry for the three-dimensional landmarks and the map paint.
import { CIVIC_MAP } from './civic-data.js';

// LiDAR tree detections on the gym roof and performing arts canopy checked against leaf-on imagery.
const HIGH_SCHOOL_ROOF_RETURNS = [
  [-49.5, -1366.5, 10.91, 6.5],
  [-49.5, -1375.5, 10.11, 6.5],
  [-63.5, -1251.5, 8.63, 5],
  [-50.5, -1278.5, 6.32, 4.805],
  [-50.5, -1268.5, 6.39, 4.834],
  [-49.5, -1261.5, 6.64, 4],
  [-49.5, -1242.5, 6.73, 4.5],
  [-44.5, -1236.5, 6.33, 4],
  [-19.5, -1237.5, 12.57, 2.5],
  [-4.5, -1237.5, 19.47, 2.5],
];

// The older map spaced these evergreens along two straight lines. The 2023
// leaf-off survey shows that the arborvitae follow the outside of the terrace.
const ORIGINAL_CLUBHOUSE_EVERGREENS = [
  ...Array.from({ length: 9 }, (_, i) => [106 + i * 1.3, 213 + i * 2.5]),
  ...Array.from({ length: 9 }, (_, i) => [90 + i * 3, 237]),
  [114.9, 237],
];
const CLUBHOUSE_EVERGREENS = [
  [99.8, 213], [101.3, 212.9], [102.9, 213], [104.6, 213.3], [106.5, 213.5],
  [108.2, 214.3], [110, 215], [111.8, 216.1], [113.5, 217.1], [115, 218.4],
  [116.4, 220], [117.3, 221.6], [117.77, 225.42], [117.6, 226.6], [117.2, 228.4],
  [116.4, 230.25], [115.3, 231.93], [114.05, 233.45], [112.5, 234.7],
  [110.2, 236.2], [108.35, 237.2], [106.6, 237.3], [104.8, 237.35], [102.9, 237.4],
  [101.13, 237.35], [99.35, 237.38], [97.48, 237.36], [95.55, 237.38], [93.7, 237.41],
  [91.85, 237.5], [90.1, 237.45],
];

export function isClubhouseBasin(polygon) {
  return polygon?.length === 4
    && polygon.every(([x, z]) => x > 86 && x < 111 && z > 221 && z < 236)
    && polygon.some(([x, z]) => x < 91 && z > 232)
    && polygon.some(([x, z]) => x > 106 && z < 226);
}

export function hasChillicotheCivicMap(course) {
  const b = course?.westBounds ?? course?.bounds;
  const o = course?.origin;
  return course?.version === 2 && o?.e === CIVIC_MAP.utmOrigin[0] && o?.n === CIVIC_MAP.utmOrigin[1]
    && b?.minX === CIVIC_MAP.bounds[0] && b.maxX === CIVIC_MAP.bounds[1]
    && b.minZ === CIVIC_MAP.bounds[2] && b.maxZ === CIVIC_MAP.bounds[3];
}

export function normalizeCivicPlaces(course) {
  if (!hasChillicotheCivicMap(course)) return course;
  const correct = (key) => course[key]?.map((item) =>
    (item.name ?? item.text) === 'Edgewood Cemetery' ? { ...item, pos: [...CIVIC_MAP.edgewood] } : item);
  const place = course.places?.find((item) => item.name === 'Edgewood Cemetery');
  const label = course.labels?.find((item) => item.text === 'Edgewood Cemetery');
  if (!place && !label) return course;
  return {
    ...course,
    ...(place ? { places: correct('places') } : {}),
    ...(label ? { labels: correct('labels') } : {}),
  };
}

export function localPoint(frame, u, v) {
  const s = Math.sin(frame.skew);
  const c = Math.cos(frame.skew);
  return [frame.center[0] + c * u + s * v, frame.center[1] - s * u + c * v];
}

export function fieldRing(field) {
  const w = field.width / 2;
  const l = field.length / 2;
  return [[-w, -l], [w, -l], [w, l], [-w, l]].map(([u, v]) => localPoint(field, u, v));
}

/** Equal point counts for different lanes so the strips share vertices at the stadium ends. */
export function trackLoop(track, radius, step = 2.4) {
  const points = [];
  const d = track.halfStraight;
  const lines = Math.ceil(2 * d / step);
  const arcs = Math.ceil(Math.PI * track.outerRadius / step);
  for (let j = 0; j < lines; j++) points.push(localPoint(track, radius, -d + (2 * d * j) / lines));
  for (let j = 0; j < arcs; j++) {
    const t = Math.PI * j / arcs;
    points.push(localPoint(track, radius * Math.cos(t), d + radius * Math.sin(t)));
  }
  for (let j = 0; j < lines; j++) points.push(localPoint(track, -radius, d - (2 * d * j) / lines));
  for (let j = 0; j < arcs; j++) {
    const t = Math.PI + Math.PI * j / arcs;
    points.push(localPoint(track, radius * Math.cos(t), -d + radius * Math.sin(t)));
  }
  return points;
}

/** Apply tree surveys while keeping the original procedural variation for retained trees. */
export function civicTreeRecords(course, trees) {
  const civic = hasChillicotheCivicMap(course);
  const surveyedClubhouse = course?.origin?.e === CIVIC_MAP.utmOrigin[0]
    && course.origin.n === CIVIC_MAP.utmOrigin[1] && course.features?.pool?.some(isClubhouseBasin);
  if ((!civic && !surveyedClubhouse) || !trees?.length) return { trees, treeSourceIds: null };
  const corrections = [...CIVIC_MAP.northStadium.falseTrees, ...CIVIC_MAP.chilliBayFixtureReturns];
  const surveyedRemovals = [
    ...CIVIC_MAP.ridgecrestRemovedTrees,
    ...CIVIC_MAP.fairRemovedTrees,
    ...CIVIC_MAP.youssefRemovedTrees,
    ...CIVIC_MAP.parkDrivewayFalseTrees,
    ...HIGH_SCHOOL_ROOF_RETURNS,
    // The tall return at St. Columban is the copper steeple, visible above the roof in 3DEP.
    [514.5, 1145.5, 25.883, 2],
    // The east softball backstop light is isolated in both orthos and the 2020 scan.
    [18.5, 596.5, 15.4, 2],
  ];
  const kept = [];
  let clubhouseInsertAt = -1;
  for (let i = 0; i < trees.length; i += 5) {
    const x = trees[i], z = trees[i + 1], h = trees[i + 2];
    const radius = trees[i + 3], kind = trees[i + 4];
    if (surveyedClubhouse && kind === 1 && h === 3 && radius === 1.5 && x >= 89 && x <= 117 && z >= 212 && z <= 238
        && ORIGINAL_CLUBHOUSE_EVERGREENS.some(([a, b]) => Math.abs(x - a) < 0.04 && Math.abs(z - b) < 0.04)) {
      if (clubhouseInsertAt < 0) clubhouseInsertAt = kept.length;
      continue;
    }
    const candidate = (x >= 87 && x <= 206 && z > -1730 && z < -1622)
      || (x > -97 && x < -54 && z > 270 && z < 282);
    if (civic && candidate && corrections.some(([a, b, d, cr = 2]) =>
      Math.hypot(x - a, z - b) < 1.25 && Math.abs(h - d) < 1.1 && Math.abs(radius - cr) < .45)) continue;
    if (civic && kind === 0 && surveyedRemovals.some(([a, b, d, cr]) =>
      x === a && z === b && Math.abs(h - d) < .05 && Math.abs(radius - cr) < .001)) continue;
    kept.push(i / 5);
  }
  if (kept.length * 5 === trees.length) return { trees, treeSourceIds: null };
  const replacements = clubhouseInsertAt < 0 ? [] : CLUBHOUSE_EVERGREENS;
  const filtered = new Float32Array((kept.length + replacements.length) * 5);
  const treeSourceIds = new Uint32Array(kept.length + replacements.length);
  // Regional overlays append their records. Place this survey inside the base
  // record sequence so adding a region preserves every existing tree index.
  kept.forEach((id, i) => {
    const index = i < clubhouseInsertAt ? i : i + replacements.length;
    filtered.set(trees.subarray(id * 5, id * 5 + 5), index * 5);
    treeSourceIds[index] = id;
  });
  replacements.forEach(([x, z], i) => {
    const index = clubhouseInsertAt + i;
    filtered.set([x, z, 2.85 + (i % 3) * 0.19, 1, 1], index * 5);
    treeSourceIds[index] = 0x40000000 + i;
  });
  return { trees: filtered, treeSourceIds };
}
