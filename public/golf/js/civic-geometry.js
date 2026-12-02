// Shared east/south geometry for the three-dimensional landmarks and the map paint.
import { CIVIC_MAP } from './civic-data.js';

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

/** Exclude surveyed false positives and confirmed tree removals. Preserve the original
 * record IDs for procedural tree variations so every remaining tree renders as before. */
export function civicTreeRecords(course, trees) {
  if (!hasChillicotheCivicMap(course) || !trees?.length) return { trees, treeSourceIds: null };
  const corrections = [...CIVIC_MAP.northStadium.falseTrees, ...CIVIC_MAP.chilliBayFixtureReturns];
  const surveyedRemovals = [
    ...CIVIC_MAP.ridgecrestRemovedTrees,
    ...CIVIC_MAP.fairRemovedTrees,
    ...CIVIC_MAP.youssefRemovedTrees,
  ];
  const kept = [];
  for (let i = 0; i < trees.length; i += 5) {
    const x = trees[i], z = trees[i + 1], h = trees[i + 2];
    const candidate = (x >= 87 && x <= 206 && z > -1730 && z < -1622)
      || (x > -97 && x < -54 && z > 270 && z < 282);
    if (candidate && corrections.some(([a, b, d, cr = 2]) =>
      Math.hypot(x - a, z - b) < 1.25 && Math.abs(h - d) < 1.1 && Math.abs(trees[i + 3] - cr) < .45)) continue;
    if (trees[i + 4] === 0 && surveyedRemovals.some(([a, b, d, cr]) =>
      x === a && z === b && Math.abs(h - d) < .05 && trees[i + 3] === cr)) continue;
    kept.push(i / 5);
  }
  if (kept.length * 5 === trees.length) return { trees, treeSourceIds: null };
  const filtered = new Float32Array(kept.length * 5);
  kept.forEach((id, i) => filtered.set(trees.subarray(id * 5, id * 5 + 5), i * 5));
  return { trees: filtered, treeSourceIds: Uint32Array.from(kept) };
}
