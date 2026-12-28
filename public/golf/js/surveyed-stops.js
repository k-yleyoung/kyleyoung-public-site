// STOP signs at junction approaches as the street photos show them (photo numbers are photo-index ids).
//
// streetStopSigns (streetkit.js) signs the smaller street of a junction. Where streets of one class meet it cannot
// know who stops, and now and then the larger street stops too: these rows say what the photo shows. An approach is
// named by its junction and the compass bearing of its street as it leaves the junction (0 north, 90 east), so a row
// still fits when roads are cut or joined; the junction's place is kept to notice when the numbering changes.
// local/next/signs holds the survey: a red octagon with white letters across its middle, seen from in front.

// [junction, its x, its z, bearing of the approach's street, photo]
export const STOPS_SEEN = [
  [690, 1376.3, 1875.8, 89, 446],   // Mack Street at Linn Street
  [115, -139.59, 1173.44, 89, 5996], // Springhill Street at Monroe Street
];

// Approaches a photo shows from in front, from close by, without a STOP: same row.
export const NO_STOPS_SEEN = [];

const WITHIN = 30; // degrees between the row's bearing and the street's own
const rows = new Map();
for (const [list, seen] of [[STOPS_SEEN, true], [NO_STOPS_SEEN, false]]) {
  for (const [junction, , , toward] of list) {
    if (!rows.has(junction)) rows.set(junction, []);
    rows.get(junction).push([toward, seen]);
  }
}

/**
 * What the photos say about the approach of `junction` whose street leaves it along [dx, dz]: true for a STOP,
 * false for none, undefined where no photo settles it.
 */
export function surveyedStop(junction, dx, dz) {
  const list = rows.get(junction);
  if (!list) return undefined;
  const bearing = Math.atan2(dx, -dz) * 180 / Math.PI;
  return list.find(([toward]) => Math.abs(((toward - bearing + 540) % 360) - 180) < WITHIN)?.[1];
}
