// STOP signs at junction approaches as the street photos show them (photo numbers are photo-index ids).
//
// streetStopSigns (streetkit.js) signs the smaller street of a junction. Where streets of one class meet it cannot
// know who stops, and now and then the larger street stops too: these rows say what the photo shows. An approach is
// named by its junction and the compass bearing of its street as it leaves the junction (0 north, 90 east), so a row
// still fits when roads are cut or joined; the junction's place is kept to notice when the numbering changes.
// The survey records front views by default. 'o' marks a confirmed opposite approach in the cited photo.
// Each row applies only to its own bearing, even when two approaches share a photo.

// [junction, its x, its z, bearing of the approach's street, photo, optional 'o']
export const STOPS_SEEN = [
  [42, 239.67, 585.3, 80, 6892], // Park Avenue at Locust Street
  [63, -330.3, -605.2, 89, 6848, 'o'], // Broken Arrow Road at North Fair Street and Broken Arrow Road
  [63, -330.3, -605.2, 274, 6848], // Cedar Crest Lane at North Fair Street and Broken Arrow Road
  [66, -326, -262.6, 89, 6861], // Fairway Street at North Fair Street and Oaklawn Drive
  [70, -336.3, -1064.3, 176, 6838], // North Fair Street at Mohawk Road and West Mohawk Road
  [97, -124.5, -849.1, 83, 6844], // Adam Drive at Tomahawk Road
  [115, -139.59, 1173.44, 89, 5996], // Springhill Street at Monroe Street
  [406, 1305.18, -1088.75, 267, 6842], // Liv 230 at Litton Road
  [667, 341, 2035.3, 90, 4853, 'o'], // Ann Street at Elm Street
  [690, 1376.3, 1875.8, 89, 446], // Mack Street at Linn Street
  [690, 1376.3, 1875.8, 270, 446, 'o'], // Mack Street at Linn Street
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
