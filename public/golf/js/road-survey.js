// Street-by-street survey of markings, paving and kerbs from the 2026 Street View captures
// (photo numbers as in the reference index). The map's defaults paint a double yellow centre
// line on every tertiary street, but town streets in Chillicothe carry no centre line; only
// the state routes do. Some blocks are jointed concrete with square kerbs, some are gravel.
//
// Record fields:
//   ids       OSM way ids of the street (several mapped ways can share a street name)
//   at        optional [x, z] points inside the surveyed blocks; then only the segment of those
//             ways nearest each point (within 12 m) is changed, otherwise every segment
//   markings  'none' | 'centre' (double yellow) | 'rural' (double yellow and white edge lines)
//   surface   'asphalt' | 'concrete' | 'chipseal' | 'gravel' | 'brick'
//   until     [x, z] where the surveyed surface ends, counted from the road's first point; the rest keeps its own
//   kerb      'none' | 'square' | 'roll'
//   override  fields to set even where an earlier block survey already set the markings
//             (those surveys are more detailed, so they keep precedence otherwise)
//   photos    reference photos that show the finish
import { gravelLotPavement } from './gravel-lots.js';

export const ROAD_SURVEY = [
  // ----- State routes: the only centre lines in the photos -----
  { street: 'MO 190', ids: [18570528], markings: 'rural', photos: [4015, 3976, 3974, 579] },
  { street: 'US 36 Business', ids: [142747266, 1528753109, 1529362718], markings: 'rural', photos: [290, 292, 335] },
  // ----- Tertiary town streets: unmarked -----
  { street: 'Jackson Street', ids: [845498159, 18570558, 199073874], markings: 'none', photos: [4229, 4259, 2780, 2783] },
  { street: 'East Jackson Street', ids: [18570390], markings: 'none', photos: [2845, 2851, 2855] },
  { street: 'West Calhoun Street', ids: [550186379, 550186380, 550186381], markings: 'none', photos: [4341, 4436, 219, 221] },
  { street: 'West Polk Street', ids: [550186374, 550186375, 550186386, 550186573, 550186575], markings: 'none', photos: [2470, 2714, 2565, 178] },
  { street: 'East Polk Street', ids: [550186574], markings: 'none', photos: [2565, 2714], note: 'continues West Polk past the same junction' },
  { street: 'West 3rd Street', ids: [550185230], markings: 'none', photos: [398, 2124, 3020, 1341] },
  { street: '3rd Street', ids: [845498153], markings: 'none', photos: [190, 192] },
  { street: 'Samuel Street', ids: [199023550], markings: 'none', photos: [1549, 1563, 1593, 1595, 376] },
  { street: 'Fair Street', ids: [845498168, 18569895], markings: 'none', photos: [67, 65], note: 'only 2008 captures' },
  { street: 'Dickinson Street', ids: [550186373], markings: 'none', photos: [59] },
  { street: 'Broadway Street', ids: [550186376, 550186377, 550186579], markings: 'none', photos: [135, 2548, 2553, 2764] },
  { street: 'Park Lane', ids: [18570342], markings: 'none', photos: [174, 176] },
  { street: 'Cowgill Street', ids: [845498157], markings: 'none', photos: [547, 549, 1662] },
  { street: 'Morningside Drive', ids: [18570415, 18568511], markings: 'none', photos: [348, 350] },
  { street: 'Fairway Street', ids: [18570550], markings: 'none', photos: [113, 3276] },
  { street: 'Springhill Road', ids: [18570366, 18568167], markings: 'none', photos: [420] },
  { street: 'Gilbert Street', ids: [18569004], markings: 'none', photos: [702] },
  { street: 'International Road', ids: [18569647], markings: 'none', photos: [823, 1814] },
  { street: 'East Herriman Street', ids: [1177421286], markings: 'none', photos: [2942] },
  { street: 'Grandview Avenue', ids: [550186385], markings: 'none', photos: [268] },
  { street: 'East Ryan Lane', ids: [315253669], markings: 'none', photos: [1852, 1857], note: 'continues Ryan Lane' },
  { street: 'Brunswick Street', ids: [18569709, 18570634], markings: 'none', photos: [3038, 3033] },
  { street: 'Old Highway 190 east of the bridge', ids: [18569633], at: [[-683, 711]], markings: 'none', photos: [235, 237],
    note: 'narrow, white edge line only; the dashed centre line further west is from an earlier survey' },
  { street: 'Hickory Street', ids: [18570025], markings: 'none', photos: [1279, 1182, 1230] },
  { street: 'Hickory Street kerbs', ids: [18570025], at: [[-131, 2293], [-128, 2181]], kerb: 'square', photos: [1279, 1182] },
  // Pale jointed concrete with grass shoulders.
  { street: 'Ryan Lane', ids: [18569284], markings: 'none', photos: [323, 325, 202, 204, 1857] },
  { street: 'Ryan Lane concrete', ids: [18569284], at: [[473, 2972], [722, 2966.5], [869, 2966.5]], surface: 'concrete', photos: [323, 202, 1857] },
  { street: 'West Old Highway 36', ids: [116656658], markings: 'none', photos: [1529, 1530, 1531] },
  { street: 'West Old Highway 36 concrete', ids: [116656658], at: [[-160, 3805]], surface: 'concrete', photos: [1529, 1530] },
  { street: 'South Brunswick Street', ids: [845498158, 18569801], markings: 'none', photos: [279, 1893, 1896, 1905, 1838, 1864] },
  { street: 'South Brunswick Street concrete and kerbs', ids: [845498158], at: [[810.5, 2799], [809.5, 2601]], surface: 'concrete', kerb: 'square', photos: [1896, 1905] },
  { street: 'South Brunswick Street concrete', ids: [18569801], at: [[811.5, 3020], [812, 3300]], surface: 'concrete', photos: [1838, 1864] },
  { street: 'South Street', ids: [18569599], markings: 'none', photos: [2050, 2061, 1687, 319] },
  { street: 'South Street concrete', ids: [18569599], at: [[49, 2965]], surface: 'concrete', kerb: 'square', photos: [2050, 2061] },
  { street: 'East 3rd Street concrete', ids: [550185231], at: [[1202, 2140], [1276, 2140]], surface: 'concrete', override: ['surface'], photos: [2970, 2971, 2972] },
  // ----- Residential blocks -----
  { street: 'Clay Street concrete', ids: [199051756], at: [[550, 1839], [637, 1839.5]], surface: 'concrete', kerb: 'square', photos: [3218, 3203, 3200, 3196] },
  { street: 'Clay Street kerbs', ids: [199051756], at: [[760, 1839]], kerb: 'square', photos: [3181, 3162] },
  { street: 'Easton Street concrete', ids: [18568197],
    at: [[599, 1816], [599, 1765], [598.5, 1715], [598, 1665], [598, 1618], [597.5, 1570], [597, 1523]],
    surface: 'concrete', kerb: 'square', photos: [3203, 4487, 4367, 4359, 4358, 4407] },
  // From Locust to Slack; east of Slack it was surveyed before (residential-street-survey.js). The aerial is older.
  { street: '2nd Street concrete', ids: [18570686], at: [[272, 2243], [319, 2242.5], [365, 2242], [412, 2241.6], [482, 2241]],
    surface: 'concrete', kerb: 'square', photos: [726, 727, 238, 240, 2136] },
  { street: 'Williams Street concrete', ids: [18570444], at: [[1.5, 3326], [0.5, 3210]], surface: 'concrete', kerb: 'square', photos: [1740, 1725] },
  { street: '15th Street concrete', ids: [18569529, 18569530], surface: 'concrete', kerb: 'square', photos: [4787, 4831] },
  { street: 'Hickory Drive concrete', ids: [18569869], at: [[627, 620]], surface: 'concrete', kerb: 'roll', photos: [4719] },
  { street: 'Hickory Drive junction slab', ids: [18569869], at: [[630, 204]], until: [630, 226], surface: 'concrete', photos: [4850, 4723] },
  { street: 'Valley Vista Drive concrete', ids: [18569395], surface: 'concrete', kerb: 'roll', override: ['surface', 'kerb'], photos: [4992] },
  { street: 'Southwest Drive concrete', ids: [18570417], surface: 'concrete', kerb: 'roll', photos: [4779] },
  // Red brick for one block each, Kennedy to Polk and Bryan to Polk; the aerial shows no other brick street.
  { street: 'Vine Street brick', ids: [18570350], at: [[431, 1300]], surface: 'brick', kerb: 'square', photos: [4972, 4973, 4974] },
  { street: 'Monroe Street brick', ids: [18570000], at: [[-138, 1310]], surface: 'brick', kerb: 'square', photos: [4590, 4591, 4592, 4593] },
  // White limestone gravel, no kerb.
  { street: 'Jackson Street gravel stub (north-south way)', ids: [18570565], surface: 'gravel', kerb: 'none', photos: [2738, 2746, 2744] },
  { street: 'Liberia Street', ids: [18569335], at: [[469, 2700]], surface: 'gravel', kerb: 'none', photos: [1978, 1977] },
  { street: 'Slack Street south of 2nd', ids: [18569919], at: [[529, 2262]], surface: 'gravel', kerb: 'none', photos: [726, 5534] },
  { street: 'Church Street', ids: [18569246], at: [[298.5, 2715]], surface: 'gravel', kerb: 'none', photos: [2017, 2016] },
  // Checked: unmarked asphalt with grass to the edge, as already drawn.
  ...[
    ['Herriford Street', 18569635, [715.2, 2538], [1909, 1947]],
    ['Maple Street', 845657563, [695.5, 1437.5], [2455, 2604]],
    ['Oak Street', 18569621, [807.3, 1057], [2376, 2652]],
    ['Comstock Street', 18570393, [1009.4, 1174.9], [2695, 2705]],
    ['Orchard Street', 18569247, [1273, 1833.4], [2801, 2800]],
    ['Henry Street', 18570024, [623.5, 2594.9], [1931, 1917]],
    ['Trenton Street', 18570301, [498.4, 1280.5], [2629, 4420]],
    ['Missouri Avenue', 18568189, [1314.9, 1622], [2870, 2861]],
    ['Mack Street', 18569994, [1316.2, 1877.2], [2807, 2813, 448]],
    ['Collier Street', 18569987, [1299.8, 1954.7], [2947, 2932]],
    ['Waples Street', 18570380, [63.4, 2672.3], [1379]],
    ['Green Street', 18569742, [-193.7, 3394.7], [1472, 1762]],
    ['Harvest Drive', 1252109992, [768.3, -1642.6], [4114, 508]],
  ].map(([street, id, point, photos]) => ({ street, ids: [id], at: [point], markings: 'none', surface: 'asphalt', kerb: 'none', photos })),
];

const MARKINGS = { none: 'none', centre: 'two-lane', rural: 'rural-two-lane' };
const KERBS = new Set(['none', 'square', 'roll']);

function distanceToRoad(pts, x, z) {
  let best = Infinity;
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1];
    const dx = bx - ax, dz = bz - az, span = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / span));
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  return best;
}

/** Field values the record sets on a road segment, or null when it sets nothing there. */
function finishOf(record, road) {
  const prior = road.markings !== undefined;
  const allowed = field => !prior || record.override?.includes(field);
  const finish = {};
  if (record.markings && allowed('markings') && MARKINGS[record.markings]) finish.markings = MARKINGS[record.markings];
  if (record.surface && allowed('surface')) {
    finish.surface = record.surface === 'chipseal' ? 'asphalt' : record.surface;
    finish.seal = record.surface === 'chipseal' ? 'chip' : undefined;
  }
  if (record.kerb && allowed('kerb') && KERBS.has(record.kerb)) finish.kerb = record.kerb;
  return Object.keys(finish).length ? finish : null;
}

/** The road keeps its surveyed surface as far as `point` and goes back to what it was beyond. */
function endSurface(road, before, [x, z]) {
  let at = 1, best = Infinity, cut;
  for (let k = 0; k < road.pts.length - 1; k++) {
    const [ax, az] = road.pts[k], [bx, bz] = road.pts[k + 1], dx = bx - ax, dz = bz - az;
    const t = Math.max(.02, Math.min(.98, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const p = [ax + t * dx, az + t * dz], d = Math.hypot(x - p[0], z - p[1]);
    if (d < best) { best = d; at = k + 1; cut = p; }
  }
  road.pts = [...road.pts.slice(0, at), cut, ...road.pts.slice(at)];
  road.surfaceChanges = [{ at, surface: before.surface ?? 'asphalt', kerb: before.kerb ?? 'none', gutter: before.gutter ?? 0 }];
}

/** Apply the street survey to course roads. Returns a new road array; unsurveyed roads are reused. */
export function surveyRoads(roads, survey = ROAD_SURVEY) {
  const out = roads.slice();
  const byId = new Map();
  out.forEach((road, i) => {
    if (!byId.has(road.id)) byId.set(road.id, []);
    byId.get(road.id).push(i);
  });
  const changes = new Map();
  for (const record of survey) {
    const candidates = record.ids.flatMap(id => byId.get(id) ?? []).filter(i => out[i].pts?.length >= 2);
    let targets = candidates;
    if (record.at) {
      targets = [];
      for (const [x, z] of record.at) {
        let best = -1, bestDistance = 12;
        for (const i of candidates) {
          const d = distanceToRoad(out[i].pts, x, z);
          if (d < bestDistance) { best = i; bestDistance = d; }
        }
        if (best >= 0 && !targets.includes(best)) targets.push(best);
      }
    }
    for (const i of targets) {
      // Judge precedence on the road as it came in, not on fields set by this survey.
      const finish = finishOf(record, roads[i]);
      if (finish) changes.set(i, { ...changes.get(i), ...finish, ...(record.until ? { until: record.until } : {}) });
    }
  }
  for (const [i, { until, ...finish }] of changes) {
    const road = { ...out[i], ...finish };
    if (until) endSurface(road, out[i], until);
    if (road.seal === undefined) delete road.seal;
    out[i] = road;
  }
  return out;
}

/** World-build hook: surveyed street finishes and gravel lots. Mutates and returns the course. */
export function withRoadSurvey(course) {
  if (!Array.isArray(course?.roads)) return course;
  course.roads = surveyRoads(course.roads);
  course.features = {
    ...course.features,
    surveyedPavement: [...(course.features?.surveyedPavement ?? []), ...gravelLotPavement()],
  };
  return course;
}
