import { ownOf, withPiece } from './paving-own.js';

/**
 * Front walks of houses that a street photo shows to be plain lawn: laid straight from a door to the street before anybody
 * had looked there. tools/golf/paving/fronts.py lays every front yard flat from its best photo. Only those are here that
 * the photo sees whole, from the street to the house, without shade, car or hedge, at least nine tenths green, and that the
 * eye confirmed. Nearest the square first: [photo, house, a point on the walk].
 */
export const LAWN = [
  [1137, 46102237, -55.9, 1786.7], [4597, 379367291, -163.9, 1561.9], [1173, 135604803, -53, 2094.8],
  [3077, 207386063, 579.4, 2007.4], [4235, 982705588, 700.6, 1752.9], [3191, 31871567, 686.4, 1850.3], [3084, 703635841, 620, 1996.3],
  [3166, 685502004, 788.4, 1831.2], [6809, 727301480, 820.5, 1829.5],
  [4576, 704, 548.3, 804.4], [4736, 867872134, -886.2, 1573.1], [4862, 875220105, -794.3, 2186], [4979, 842638946, -885.3, 1291.2],
  [2905, 799352141, 1414.4, 1669], [1510, 177168893, -465.3, 3479.3],
];

/** Walks that are real up to the sidewalk, with lawn from there to the kerb: [photo, house, where the walk now begins]. */
export const TO_SIDEWALK = [
  // Herriman. The front steps meet the public walk. Only the strip beyond it is grass.
  [3096, 363929615, 740.8, 1981.27],
  [6231, 387063945, -54.7, 1699.5], [4586, 368602766, 440.5, 1471], [1163, 593997926, -51.4, 2026], [1171, 713925186, -34.1, 2110.5],
  [2437, 374086092, 587.3, 1419.5], [3176, 311626602, 749.4, 1833.2], [4600, 353366186, -394.8, 1911.8], [4602, 341314635, -410.2, 1875.2],
  [1270, 547265976, -51.3, 2301.6], [5924, 553206425, 376.6, 2505.5], [5298, 780433749, 688, 822.6],
];

const NEAR = 1; // m
const rowsOf = rows => rows.reduce((map, [, id, x, z]) => map.set(id, [...(map.get(id) ?? []), [x, z]]), new Map());
let lists;
/** The place on a path nearest to (x, z): how far off, and in which segment how far along. */
function onPath(path, x, z) {
  let best = { r: Infinity };
  for (let i = 1; i < path.length; i++) {
    const [a, b] = path[i - 1], u = path[i][0] - a, v = path[i][1] - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)));
    const p = [a + u * t, b + v * t], r = Math.hypot(x - p[0], z - p[1]);
    if (r < best.r) best = { r, i, t, p };
  }
  return best;
}
const nearestWalk = (b, x, z) => ownOf(b, 'walk').map(spec => ({ spec, ...onPath(spec.path, x, z) })).filter(p => p.r < NEAR).sort((p, q) => p.r - q.r)[0];

/** A house without the front walks its photo shows to be lawn. */
export function withoutLawn(b) {
  lists ??= [LAWN, TO_SIDEWALK].map(rowsOf);
  for (const [x, z] of lists[0].get(b.id) ?? []) { const old = nearestWalk(b, x, z); if (old) b = withPiece(b, 'walk', old.spec, null); }
  return trimWalks(b, lists[1].get(b.id));
}

// A traced approach can move the connection to the sidewalk. Photos 3061 and 3063
// show the verge on West Third after the walk bends over to the front steps.
const JOINED_TO_SIDEWALK = rowsOf([[3063, 166970353, 617.9, 2140.7]]);
export const trimJoinedWalks = b => trimWalks(b, JOINED_TO_SIDEWALK.get(b.id));

function trimWalks(b, crossings) {
  if (!crossings) return b;
  for (const [x, z] of crossings) {
    const old = nearestWalk(b, x, z);
    if (!old) continue;
    const { path, width, widths = path.map(() => width) } = old.spec, { i, t, p } = old, w = widths[i - 1] + (widths[i] - widths[i - 1]) * t;
    const cx = b.poly.reduce((s, q) => s + q[0], 0) / b.poly.length, cz = b.poly.reduce((s, q) => s + q[1], 0) / b.poly.length, far = ([a, c]) => Math.hypot(a - cx, c - cz);
    const home = far(path[0]) < far(path.at(-1)), left = home ? [[...path.slice(0, i), p], [...widths.slice(0, i), w]] : [[p, ...path.slice(i)], [w, ...widths.slice(i)]];
    if (left[0].slice(1).reduce((l, q, k) => l + Math.hypot(q[0] - left[0][k][0], q[1] - left[0][k][1]), 0) > .8) b = withPiece(b, 'walk', old.spec, { ...old.spec, path: left[0], widths: left[1] });
  }
  return b;
}
