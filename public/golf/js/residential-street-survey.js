import { WOODWARD_STREETS } from './woodward-streets.js';
import { SURFACE } from './config.js';
import { EASTON_STREETS } from './easton-streetscape.js';
import { WASHINGTON_SURVEY, LOCUST_SURVEY } from './washington-district.js';
import { WALNUT_SURVEY, walnutApproaches } from './walnut-street-details.js';

// The walk across Ryan is set back from the Second Street corner (3053–3055,
// 813, 815): five bars, 54 cm wide, painted on the road by roads.js.
function ryanCrossing() {
  const z = 2230.95;
  const items = [[617.73, 614.8], [624.73, 626.42]].map(([edge, walk]) => ({
    type: 'crosswalk-ramp', x: (edge + walk) / 2, z, edge: [edge, z], sidewalk: [walk, z], half: 1.03,
  }));
  for (const center of [618.55, 619.89, 621.23, 622.57, 623.91]) {
    items.push({ type: 'parking-paint', road: true, width: .536, x: center, z, a: [center, z - .91], b: [center, z + .91] });
  }
  return items;
}

const plainConcrete = { surface: 'concrete', markings: 'none', kerb: 'square', gutter: .2 };
const grassShoulder = { markings: 'none', kerb: 'none' };

// Use the same stations for the visible concrete, its path surface and
// pedestrian movement. The north walk breaks across the mouth of Woodward.
function vergeWalk(side, width, pts) {
  return { finish: { ...grassShoulder, sidewalkSurvey: { [side]: { width, pts } } }, walks: [[width, pts]] };
}

// Street-level observations registered against the map's leaf-off orthophotos.
// Each record identifies one surveyed part of a road, since multiple blocks can share an OSM ID.
// West Polk is one-way but as wide as any other street: 7.8 m from kerb to kerb on the 2023 orthophoto, not the map's 4.2.
const WEST_POLK = [[-1096.9, 1375.6], [-960, 1371.7], [-802.5, 1367.3], [-709.7, 1365.4], [-613.9, 1362.9], [-595.2, 1362.4], [-501.1, 1359.9], [-407, 1357.4],
  [-320.4, 1355.1], [-227.1, 1354.2], [-137.9, 1352.5], [-93.9, 1351.3], [-46.1, 1350.6], [0.5, 1349.5], [47.1, 1348.4], [146.9, 1346.9]];

const streets = [
  ...WEST_POLK.slice(1).map((to, i) => ({ road: 550186374, from: WEST_POLK[i], to, finish: { width: 7.8 } })),
  ...EASTON_STREETS,
  ...WOODWARD_STREETS,
  ...WALNUT_SURVEY,
  ...WASHINGTON_SURVEY,
  ...LOCUST_SURVEY,
  // Unmarked asphalt and grass shoulders on Paul, views 2910–2927.
  { road: 18570116, from: [1221.8, 1985.2], to: [1215.9, 1739.8], finish: { markings: 'none', kerb: 'none' } },
  // Turner, from the bend at the red shed to Third (818, 2948, 2950–2956, 2964).
  { road: 18570032, from: [1177.8, 2080], to: [1181.1, 1993.9], finish: { markings: 'none', kerb: 'none' } },
  { road: 18570032, from: [1178.3, 2140.4], to: [1177.8, 2080], finish: { markings: 'none', kerb: 'none' } },
  // Hill has dark unstriped pavement with grass to both edges, including
  // the short links at the alley (3065–3066, 3071–3074). Herriman is
  // lighter but likewise has no verge walk in 3075–3084.
  { road: 18569163, from: [586.5, 1988.6], to: [586.5, 2062.6], finish: grassShoulder },
  { road: 18569163, from: [586.5, 2062.6], to: [586.5, 2080], finish: grassShoulder },
  { road: 18569163, from: [586.5, 2080], to: [586.5, 2104.4], finish: grassShoulder },
  { road: 18569163, from: [586.5, 2104.4], to: [586.4, 2148.2], finish: grassShoulder },
  { road: 18569417, from: [502.9, 1985], to: [586.5, 1988.6],
    finish: { ...grassShoulder, bladeLabels: [null, 'HERRIMAN'] } },
  { road: 18569417, from: [586.5, 1988.6], to: [673.1, 1988.3],
    finish: { ...grassShoulder, bladeLabels: ['HERRIMAN', null] } },
  // Martin (3085, 3086) and the north side of Herriman (3089–3096,
  // 3102–3107, 3112–3114). The southern verge has drive crossings only.
  { road: 18570257, from: [671.9, 2062.2], to: [673.1, 1988.3],
    ...vergeWalk('right', .98, [[678.18, 2042], [678.45, 2026.4], [678.68, 2011.3], [678.93, 1992.06]]) },
  { road: 18570257, from: [673.1, 1988.3], to: [673.7, 1946.2],
    ...vergeWalk('right', .98, [[679.02, 1984.48], [679.14, 1974], [679.28, 1963], [679.41, 1953.3]]) },
  { road: 18569417, from: [673.1, 1988.3], to: [854.2, 1986],
    ...vergeWalk('left', 1.04, [[676.8, 1982.16], [678.53, 1982.13], [679.51, 1982.12],
      [694, 1981.92], [707.2, 1981.73], [720, 1981.56], [733.9, 1981.36], [750, 1981.14],
      [765.7, 1980.92], [781, 1980.69], [795, 1980.48], [810, 1980.25], [832, 1980.07], [847.79, 1979.93]]) },
  { road: 18569417, from: [854.2, 1986], to: [903.9, 1985.3],
    ...vergeWalk('left', 1.04, [[856, 1979.93], [869.2, 1979.83], [884, 1979.62], [897.1, 1979.4], [903.9, 1979.31]]) },
  { road: 18569418, from: [973.4, 1984.7], to: [903.9, 1985.3],
    ...vergeWalk('right', 1.04, [[937, 1978.97], [922.1, 1979.12], [903.9, 1979.31]]) },
  // The crossing blades face the T from the opposite verge in 3108, 3113 and 3115.
  // Woodward (3108) was measured at [857.42, 1990.53]. Keep that position for damage
  // and step .36 m south to stand at least .65 m behind the surveyed Herriman edge.
  { road: 18569267, from: [854.2, 1986], to: [850.2, 1942.4],
    finish: { ...grassShoulder, bladePosts: [[857.42, 1990.89], null], bladePostOrigins: [[857.42, 1990.53], null] } },
  { road: 18569118, from: [904.5, 2080], to: [903.9, 1985.3],
    finish: { ...grassShoulder, bladePosts: [null, [903.86, 1980.46]] } },
  // The paired Wise walks resume west of Hill (670, 3067, 3071).
  // The existing Wise survey covers the east side of this junction.
  {
    road: 18569173, from: [503.2, 2062.9], to: [586.5, 2062.6], finish: plainConcrete,
    walks: [
      [1.05, [[541, 2057.16], [555.2, 2057.08], [568.3, 2056.99], [577.7, 2056.92], [582.98, 2056.9]]],
      [1.02, [[542, 2068.89], [558, 2068.75], [574, 2068.64], [581.7, 2068.58], [582.98, 2068.32]]],
    ],
  },
  // The jointed concrete continues past the church and the Hill T.
  // A separate walk crosses the bungalow frontage on the north (2115, 3063–3064).
  {
    road: 550185230, from: [528.2, 2149.3], to: [586.4, 2148.2],
    finish: { ...plainConcrete, bladeLabels: [null, 'THIRD ST'] },
    walks: [[1.06, [[550.1, 2141.62], [561.31, 2141.34], [573.4, 2141.08], [582.84, 2140.84]]]],
  },
  {
    road: 550185230, from: [586.4, 2148.2], to: [621, 2148.1],
    finish: { ...plainConcrete, bladeLabels: ['THIRD ST', null] },
    walks: [[1.06, [[590.12, 2140.76], [602, 2140.7], [613, 2140.64], [625.5, 2140.57]]]],
  },
  // West Third. Longitudinal slab joint, narrow concrete lip and separate
  // walks in 3020, 3023, 3026–3032 and 3062. Break the walks at side streets.
  {
    road: 550185230, from: [621, 2148.1], to: [670.6, 2147.3], finish: plainConcrete,
    walks: [[1.04, [[625.07, 2155.36], [640, 2155.13], [654.5, 2155.96], [666.3, 2154.68]]]],
  },
  { road: 550185230, from: [670.6, 2147.3], to: [715.8, 2146.7], finish: plainConcrete },
  {
    road: 550185230, from: [715.8, 2146.7], to: [806.6, 2145.8], finish: plainConcrete,
    walks: [[1, [[771.9, 2138.6], [785.3, 2138.46], [800, 2138.43], [806.6, 2138.32]]]],
  },
  {
    road: 550185230, from: [806.6, 2145.8], to: [906, 2144.7],
    finish: { ...plainConcrete, bladeLabels: [null, '3RD ST'] },
    walks: [
      [1, [[806.6, 2138.32], [823.7, 2138.12], [846.8, 2137.88], [862.9, 2137.48],
        [878.3, 2137.01], [889.7, 2138.65], [893.73, 2137.88], [901.97, 2137.3]]],
      [1.13, [[866.3, 2153.53], [872.2, 2153.32], [889.8, 2152.89], [906, 2152.61]]],
    ],
  },
  // West on Third, the pale lip at the workshop and pickup drives (3007, 3009,
  // 3017) ends before the railway. Keep concrete out of the track bed (3006).
  {
    road: 550185230, from: [906, 2144.7], to: [1073.4, 2142.3],
    finish: { ...plainConcrete, bladeLabels: ['3RD ST', null] },
    // North walk behind the 25 mph pole. Leave the gate and porch paths
    // as their own slabs where they meet the sidewalk (3013, 3016, 3017).
    walks: [
      [1.13, [[906, 2152.61], [921, 2152.48], [941, 2152.18], [959.7, 2151.93]]],
      [1.12, [[910.1, 2137.16], [921.1, 2136.93], [934, 2136.6]]],
      [1.12, [[934, 2136.6], [946.4, 2136.23], [960, 2135.86], [974, 2135.41],
        [984, 2135.11], [998.17, 2134.64]]],
      [1.12, [[999.53, 2134.60], [1011.88, 2134.24]]],
      [1.12, [[1013.03, 2134.21], [1015.48, 2134.14]]],
    ],
  },
  { road: 550185230, from: [1073.4, 2142.3], to: [1126.8, 2141.2],
    finish: { markings: 'none', kerb: 'none' } },
  // Brunswick is unstriped on both sides of Second. Keep the old north-side
  // walk west of the grass corner, as seen in 3036–3038 and 3040.
  {
    road: 18570634, from: [810, 2284.6], to: [809.1, 2237.9], finish: plainConcrete,
    props: [{ type: 'storm-inlet', x: 805.65, z: 2247.73, width: 2.11, depth: 1.07 }],
    // Southwest curb stops at the open throat of the inlet by the trailer.
    curbReturns: [
      [[800.9, 2241.47], [802.52, 2241.46], [803.67, 2241.71], [804.61, 2242.37],
        [805.22, 2243.36], [805.57, 2244.41], [805.65, 2246.66]],
    ],
  },
  {
    road: 18570634, from: [809.1, 2237.9], to: [806.6, 2145.8], finish: plainConcrete,
    walks: [[1.08, [[801.87, 2209], [802.12, 2220], [802.37, 2229.35]]]],
    curbReturns: [
      [[822.42, 2234.28], [816, 2234.34], [814.77, 2234.12], [813.75, 2233.46],
        [813.03, 2232.49], [812.68, 2231.13], [812.61, 2228.68]],
    ],
  },
  // The paired signs at Herriford use the same legend on the two approaches,
  // though the road names in routing data differ (3045).
  { road: 18570031, from: [715.5, 2238.7], to: [715.7, 2285.1],
    finish: { bladeLabels: ['HERRIFORD', null] } },
  {
    road: 18570686, from: [715.5, 2238.7], to: [809.1, 2237.9],
    finish: { markings: 'none', kerb: 'none', bladeLabels: [null, 'SECOND ST'] },
    walks: [[1.02, [[719.68, 2230.56], [739.8, 2230.42], [761, 2230.28],
      [780.3, 2230.14], [802.34, 2229.9], [804.96, 2229.91]]]],
  },
  { road: 18570686, from: [809.1, 2237.9], to: [1042.1, 2235.7], finish: { bladeLabels: ['SECOND ST', null] } },
  // The industrial frontage west of Ryan has concrete paving and a curb.
  // Stop the east walk at the gravel drive by the red fence (3051–3056).
  {
    road: 18570686, from: [528.8, 2240.5], to: [621.1, 2239.6],
    finish: { ...plainConcrete, bladeLabels: [null, 'SECOND ST'] },
    walks: [[1.12, [[560.5, 2232.06], [578, 2231.63], [594, 2231.39], [607, 2231.35], [614.8, 2230.95]]]],
    // Stop the two north returns short of the tactile pads at z = 2230.95.
    curbReturns: [
      [[617.72, 2232.12], [617.66, 2233.18], [617.34, 2234.32], [616.61, 2235.27],
        [615.57, 2235.91], [614.46, 2236.16], [613.37, 2236.18]],
      [[636.6, 2236], [627.73, 2236.06], [626.51, 2235.83], [625.49, 2235.12],
        [624.88, 2234.18], [624.7, 2233.05], [624.72, 2232.12]],
      [[613.44, 2243.17], [614.68, 2243.16], [615.89, 2243.42], [616.9, 2244.14],
        [617.53, 2245.08], [617.74, 2246.19], [617.81, 2248.01]],
    ],
  },
  {
    road: 18570686, from: [621.1, 2239.6], to: [669.9, 2239.3],
    finish: { markings: 'none', kerb: 'none', bladeLabels: ['SECOND ST', null] },
    walks: [[1.06, [[626.42, 2230.95], [635, 2231.02], [645, 2231.1], [653.7, 2231.21]]]],
  },
  {
    road: 18569086, from: [621.1, 2239.6], to: [621, 2148.1],
    finish: { markings: 'none', kerb: 'none' }, props: ryanCrossing(),
    walks: [[1.17, [[614.8, 2196.5], [614.82, 2212.7], [614.8, 2230.43]]]],
  },
  // Third from the rail crossing to Mitchell. Views 2961, 2964, 2967, 2969, 2972,
  // 2975 and 2977 show unstriped paving with a narrow light concrete lip.
  ...[
    [[1126.8, 2141.2], [1178.3, 2140.4]],
    [[1178.3, 2140.4], [1227.3, 2140.3]],
    [[1227.3, 2140.3], [1326.3, 2139.5]],
  ].map(([from, to]) => ({ road: 550185231, from, to,
    finish: { markings: 'none', kerb: 'square', gutter: 0.2 } })),
  // Mitchell has grass shoulders and no yellow paint in both directions (2979–2983).
  // Match the two physical blades in 2981 without renaming the roads for navigation.
  {
    road: 550185229, from: [1328.3, 2181], to: [1326.3, 2139.5],
    finish: { markings: 'none', kerb: 'none' },
  },
  {
    road: 550185229, from: [1330.6, 2229.1], to: [1328.3, 2181],
    finish: { markings: 'none', kerb: 'none', bladeLabels: ['MITCHELL RD', null] },
  },
  {
    road: 550185229, from: [1330.9, 2276.1], to: [1330.6, 2229.1],
    finish: { markings: 'none', kerb: 'none', bladeLabels: [null, 'MITCHELL RD'] },
  },
  {
    road: 550185229, from: [1331.1, 2328.1], to: [1330.9, 2276.1],
    finish: { markings: 'none', kerb: 'none' },
  },
  {
    // Both approaches share the blades at St Paul. Views 624, 2988 and
    // 2992 show the abbreviated street name and SECOND spelled out.
    road: 18570175, from: [1141.3, 2227.4], to: [1233, 2230.9],
    finish: { markings: 'none', kerb: 'none', bladeLabels: [null, 'SECOND ST'] },
  },
  {
    road: 18570175, from: [1233, 2230.9], to: [1330.6, 2229.1],
    finish: { markings: 'none', kerb: 'none', bladeLabels: ['SECOND ST', 'SECOND ST'] },
  },
  {
    road: 18570194, from: [1233.6, 2278.5], to: [1233, 2230.9],
    finish: { bladeLabels: [null, 'ST PAUL ST'] },
  },
  {
    road: 18570194, from: [1233, 2230.9], to: [1231.8, 2181.8],
    finish: { bladeLabels: ['ST PAUL ST', null] },
  },
  {
    // The June 2026 Fairview views show asphalt inside light, rolled concrete gutters.
    road: 18570088, from: [-143.6, -466.3], to: [-143.6, -610],
    finish: { surface: 'asphalt', kerb: 'roll', width: 8.60, gutter: 0.30, markings: 'none' },
    lawn: { bounds: [-157.5, -546.7, -148.95, -522.1], spacing: 1.08 },
  },
  {
    road: 18569448, from: [-763, 1971.3], to: [-764.1, 1848.7], // Woodrow, north of Jennings
    finish: { kerb: 'square', gutter: 0.38 },
    poles: [[-756.5, 2009], [-756.6, 1964.7], [-757.4, 1928.7]],
    lawn: { bounds: [-759.6, 1893, -694, 1980], spacing: 2.35 },
  },
  {
    road: 18569448, from: [-762.6, 2029.5], to: [-763, 1971.3], // Woodrow, south of Jennings
    finish: { kerb: 'square', gutter: 0.38 },
    walks: [
      [1.15, [[-756.4, 1983.8], [-756.5, 1996], [-756.3, 2013], [-756.1, 2023.8]]],
    ],
  },
  {
    road: 18570589, from: [-763, 1971.3], to: [-924.5, 1973], // Jennings entrance
    finish: { surface: 'concrete', kerb: 'square', gutter: 0.3 },
    // The pale concrete apron is visible to the first bend in the orthophoto.
    transition: [-791.8, 1971.2],
    props: [{ type: 'hydrant', x: -773.8, z: 1961.9, heading: 0.2 }],
    curbReturns: [
      [[-766.57, 1963.38], [-766.86, 1964.91], [-768.24, 1966.45], [-770.41, 1967.43], [-773.79, 1967.76]],
      [[-773.79, 1974.76], [-771.31, 1974.95], [-769.16, 1975.64], [-767.36, 1976.98], [-766.45, 1979.07]],
    ],
  },
  {
    road: 845498160, from: [-404.1, 1740.6], to: [-772.1, 1750.4], // Jackson
    poles: [[-713.4, 1756.1], [-649.2, 1754], [-595.6, 1750.7]],
  },
  {
    road: 18570239, from: [-771.6, 1649.4], to: [-404.6, 1644.7], // Webster
    walks: [
      [1.15, [[-648.8, 1653.4], [-632.5, 1653.1], [-615.2, 1652.9], [-588.5, 1652.5]]],
    ],
    poles: [[-677.7, 1652.5], [-634.3, 1651.5], [-592.1, 1651.2]],
  },
  {
    road: 550186373, from: [-405.2, 1550.1], to: [-404.3, 1460.1], // Dickinson, Calhoun to Cooper
    finish: { surface: 'concrete', kerb: 'square', markings: 'none', gutter: 0.28 },
    walks: [
      [1.18, [[-413.8, 1467.7], [-413.7, 1484.5], [-413.3, 1512.8], [-413.6, 1531], [-413.4, 1542.4]]],
      [1.18, [[-398.6, 1468.2], [-398.8, 1485], [-399.6, 1516.1], [-399.8, 1542.7]]],
    ],
    poles: [[-400.78, 1464.15], [-399.7, 1498.8], [-399.7, 1544.8]],
    props: [{ type: 'school-crossing-sign', x: -400.7, z: 1465.8, heading: Math.PI }],
  },
  {
    road: 845498169, from: [-504, 1272], to: [-713.1, 1276.9], // Bryan, east of Edgewood
    finish: { kerb: 'roll', gutter: 0.18 },
    walks: [
      [1.2, [[-707.9, 1268.6], [-681, 1268.1], [-650, 1267.5], [-622, 1267.1], [-592, 1266.5], [-539.5, 1265.2]]],
      [1.2, [[-705.6, 1283.3], [-675.5, 1282.3], [-645, 1281.8], [-619, 1281.2], [-590, 1280.7], [-539.5, 1279.5]]],
    ],
    poles: [[-685.9, 1269.3], [-646.0, 1269.1], [-602.1, 1267.7], [-558.2, 1265.8]],
  },
  {
    road: 18569870, from: [-410.7, 540.6], to: [-408.1, 193.3], // Borden
    finish: { kerb: 'roll' },
    poles: [[-403.7, 376.4]],
  },
  {
    road: 18569263, from: [-586.6, 541.1], to: [-580, 199.5], // Boyd
    finish: { kerb: 'roll', sidewalk: 'none' },
  },
  {
    road: 18569484, from: [-497, 541], to: [-496.7, 196.5], // Fairchild
    finish: { kerb: 'roll' },
  },
  {
    road: 845498167, from: [-410.7, 540.6], to: [-497, 541], // Dorney, west of Borden
    finish: { kerb: 'roll' },
    poles: [[-418.5, 531.7]],
  },
  {
    road: 18569507, from: [50.3, 1840.4], to: [50.1, 1742.7], // Cherry at the telephone exchange
    finish: { kerb: 'square', gutter: 0.22 },
    walks: [[1.34, [[44.1, 1834.7], [43.9, 1810.2], [43.8, 1786.6], [44.1, 1764.8]]]],
    poles: [[44.8, 1856.1], [44.9, 1818.2], [44.9, 1776.8], [44.9, 1748]],
    paving: [
      // Paving from the Cherry curb to the wall, and the sidewalk at the Clay return.
      { material: 'asphalt', traction: 'path', colour: '#515256', poly: [[53.55, 1790.5], [56.7, 1791.5],
        [56.7, 1835.7], [53.65, 1835.5]] },
      { material: 'concrete', traction: 'path', poly: [[56.7, 1791.5], [60.45, 1791.5], [60.45, 1835.9],
        [57.6, 1835.9], [56.7, 1833.6]] },
      { material: 'concrete', traction: 'path', colour: '#ccc5b9', poly: [[58.7, 1830.1], [94.6, 1830.1],
        [94.1, 1833.1], [58.7, 1833.2]] },
    ],
  },
  {
    road: 18568184, from: [700.4, 1116.9], to: [808.6, 1115.4], // 10th, west of Oak
    finish: { surface: 'concrete', kerb: 'square', gutter: 0.18, width: 8.2 },
    walks: [
      [1.2, [[735, 1109.3], [774, 1109.1], [794.8, 1108.9], [804.3, 1109.2]]],
      [1.22, [[730.6, 1127.5], [767.5, 1127.3], [791, 1126.6], [802.5, 1126.6]]],
    ],
    poles: [[746.5, 1111], [779.6, 1110.5], [803.3, 1110.2], [815.4, 1109.2], [852.4, 1108.4]],
  },
  {
    road: 18568184, from: [808.6, 1115.4], to: [916.2, 1114], // 10th, east of Oak
    finish: { surface: 'concrete', kerb: 'square', gutter: 0.18, width: 8.2 },
    walks: [
      [1.2, [[820, 1108.5], [853, 1108.1], [880.6, 1107.8], [905.7, 1107.5]]],
      [1.2, [[815.3, 1126.5], [846.4, 1126.3], [878, 1125.8], [906.1, 1125.5]]],
    ],
  },
  {
    road: 18569621, from: [808.1, 1060.4], to: [808.6, 1115.4], // Oak, north of 10th
    poles: [[803.7, 1039], [803.1, 1066], [803.9, 1103.1]],
  },
  {
    road: 18569025, from: [808.2, 1006.2], to: [699.5, 1006.2], // 11th, east of Maple
    finish: { surface: 'concrete', kerb: 'square', gutter: 0.18, width: 8 },
    walks: [[1.28, [[704.5, 1000.3], [707.6, 998.6], [711.7, 998.4], [745, 998.6],
      [769.6, 998.3], [800.3, 998.2], [804, 999.5]]]],
    poles: [[660.4, 1001], [709.7, 1000.4, 'service loops'], [745.4, 1000.3], [793.1, 999.2]],
    props: [{ type: 'hydrant', x: 708, z: 1000.6, heading: Math.PI / 2 }],
    lawn: { bounds: [709.2, 929, 800.5, 997.2], spacing: 1.85 },
    paving: [{ material: 'tactile', poly: [[703.8, 1000.53], [704.84, 999.95], [705.04, 1000.32], [703.99, 1000.90]] }],
  },
  {
    road: 18569025, from: [699.5, 1006.2], to: [593.1, 1006.7], // 11th, west of Maple
    finish: { surface: 'concrete', kerb: 'square', gutter: 0.18, width: 8 },
  },
  {
    road: 845498173, from: [699.5, 1006.2], to: [699.3, 906.1], // Maple, north of 11th
    finish: { surface: 'concrete', kerb: 'square', gutter: 0.18 },
    poles: [[694.9, 1032], [695.1, 994.1], [694.9, 950.6], [695.2, 917.4]],
  },
  {
    road: 550186376, from: [917.3, 1227.3], to: [916.7, 1171.4], // Broadway, north of JFK
    finish: { surface: 'concrete', kerb: 'square', gutter: 0.21, markings: 'none' },
    walks: [
      [1.17, [[911.1, 1217], [911.1, 1204.1], [910.7, 1182.3], [910.6, 1176.9]]],
      [1.16, [[926.2, 1220.7], [926.2, 1191.7], [926.1, 1180.3]]],
    ],
  },
  {
    road: 550186376, from: [917.4, 1240], to: [917.3, 1227.3], // Concrete mouth of the JFK crossing
    finish: { surface: 'concrete', kerb: 'square', gutter: 0.21, markings: 'none' },
    props: [{ type: 'light', x: 922.2, z: 1233.4, heading: -Math.PI / 2 }],
  },
  {
    road: 18569453, from: [964.9, 1226.8], to: [917.3, 1227.3], // JFK, east of Broadway
    walks: [[1.2, [[949.8, 1233.5], [935.1, 1233.7], [927, 1234.6], [922.7, 1237.2]]]],
  },
  {
    road: 18570342, from: [481.7, 185.1], to: [539.1, 184.7], // Park Lane at Burnam
    finish: { markings: 'none' },
    walks: [[1.2, [[492.1, 190], [504.6, 189.7], [526, 189.7], [531.1, 189.6], [533.9, 191.8]]]],
    poles: [[481.7, 177.8], [521.9, 177.7], [555.8, 177.9], [585.2, 178.3]],
    props: [{ type: 'hydrant', x: 542.4, z: 194.3, heading: Math.PI / 2 }],
    lawn: { bounds: [490, 190.8, 533.1, 256], spacing: 2.1 },
    paving: [{ material: 'concrete', traction: 'path', poly: [[493.3, 177.2], [498.3, 171.4], [529.8, 171.4],
      [530.2, 160.8], [539.5, 160.8], [539.4, 177.7], [544.4, 180.8], [490.7, 181.3]] }],
  },
  {
    road: 18570342, from: [539.1, 184.7], to: [560, 184.2],
    finish: { markings: 'none' },
    walks: [[1.2, [[544.5, 191.4], [547.4, 189.5], [557.5, 189.5], [569.8, 189.3], [590.4, 189.1], [609, 189.2]]]],
  },
  {
    road: 18569503, from: [542.2, 528], to: [539.1, 184.7], // Burnam power line south of Park
    poles: [[546.6, 427.3], [546.1, 373.8], [545.4, 319.5], [544.7, 261.2], [545, 207.7]],
  },
  {
    road: 550186374, from: [-320.4, 1355.1], to: [-227.1, 1354.2], // West Polk at McNally
    finish: { width: 8.25, markings: 'none', kerb: 'square', gutter: 0.17 },
    poles: [[-322.3, 1360.4], [-275.8, 1359.8], [-237.4, 1360.6], [-194.8, 1358.9], [-154, 1358]],
  },
  {
    road: 550186374, from: [-227.1, 1354.2], to: [-137.9, 1352.5],
    finish: { width: 8.25, markings: 'none', kerb: 'square', gutter: 0.17 },
  },
  {
    road: 18568646, from: [245.4, 1548.2], to: [245.4, 1425.1], // Locust industrial block
    walks: [
      [1.38, [[237, 1539.4], [236.6, 1502.8], [236.8, 1467.1], [236.9, 1430.8]]],
      [1.35, [[237.2, 1421.3], [236.7, 1399.9], [236.4, 1368.8], [236.7, 1351.2]]],
    ],
    props: [{ type: 'light', form: 'lot', x: 231.3, z: 1420.5, heading: 0 }],
    paving: [
      { material: 'gravel', colour: '#b9b2a5', lift: 0.063, traction: 'path', poly: [[196.4, 1433.8], [201, 1424.9], [211.4, 1420.8],
        [241.8, 1421.4], [241.7, 1428.3], [212.9, 1428.5], [204.6, 1431.6], [201.6, 1438.7]] },
      // The 2026 street view shows the former grass corner surfaced to the sidewalk.
      { material: 'gravel', colour: '#d0c9bc', traction: 'path', poly: [[162.2, 1439.1], [196.7, 1437], [201.6, 1431.3],
        [213.4, 1428.8], [235.9, 1428.7], [235.6, 1497.3], [199.2, 1497.1], [199.5, 1489], [162.1, 1489.1]] },
      { material: 'asphalt', traction: 'path', poly: [[168.8, 1355.2], [228.2, 1354.9], [230.8, 1407.7],
        [237, 1409.2], [236.4, 1416.6], [165.3, 1416.3], [164.2, 1410.6], [173.1, 1405.4]] },
      { material: 'tactile', poly: [[236.27, 1430.2], [237.56, 1430.2], [237.58, 1429.55], [236.28, 1429.55]] },
    ],
  },
  {
    road: 550181763, from: [157.2, 2338.8], to: [150.7, 2244.1], // Washington at 1st
    poles: [[136.4, 2332], [133.6, 2279.6], [132.9, 2253.7]],
    paving: [
      { material: 'concrete', traction: 'path', poly: [[96.6, 2308.3], [122.44, 2308.3], [122.44, 2304.25], [142, 2304.25],
        [145.7, 2331.7], [139.6, 2335.5], [131.3, 2331.7], [97.2, 2330.7]] },
      { material: 'concrete', traction: 'path', poly: [[170, 2329.2], [166, 2284.1], [184.5, 2284.2],
        [184.5, 2328.3], [200.4, 2327.7], [204.8, 2321], [238.3, 2320.3], [250, 2337.8], [191.9, 2338.5], [176.1, 2336.7]] },
      { material: 'gravel', traction: 'path', poly: [[102.2, 2341.7], [141.2, 2340.3], [146.2, 2347.6],
        [149.9, 2377.2], [128.3, 2376.6], [110.9, 2375.2], [99.5, 2371.1]] },
      { material: 'concrete', traction: 'path', poly: [[168.1, 2340.9], [204.7, 2338.8], [200.1, 2345.9],
        [184.9, 2348.7], [175.5, 2354.6], [172.2, 2377.4], [168.9, 2379.4]] },
    ],
  },
];

const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.3;

function walkSections(points, width) {
  return points.map(([x, z], i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(i + 1, points.length - 1)];
    const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dx = (a[1] - b[1]) * width / (2 * span);
    const dz = (b[0] - a[0]) * width / (2 * span);
    return [[x + dx, z + dz], [x - dx, z - dz]];
  });
}

// The source stops at two bends. Views 3107, 3109, 3113 and 3114 show
// continuous asphalt between them. Append one two-way road so all existing
// road and junction indices survive. Leave new surveys with a third arm alone.
function connectHerriman(course, roads, surface, surveyedRoadSurfaces) {
  const west = roads.find(r => r.id === 18569417 && r.pts?.length && near(r.pts.at(-1), [854.2, 1986]));
  const east = roads.find(r => r.id === 18569418 && r.pts?.length && near(r.pts.at(-1), [903.9, 1985.3]));
  if (!west || !east) return;
  const a = west.b, b = east.b;
  const p = course.junctions?.[a], q = course.junctions?.[b];
  if (!p || !q || !near(p, west.pts.at(-1)) || !near(q, east.pts.at(-1))) return;
  const arms = j => roads.filter(r => r.a === j || r.b === j);
  const woodward = arms(a), edgerton = arms(b);
  if (woodward.length !== 2 || !woodward.some(r => r.id === 18569267)
    || edgerton.length !== 2 || !edgerton.some(r => r.id === 18569118)) return;
  const width = 7;
  roads.push({ ...west, a, b, pts: [p, q], width, surface: 'asphalt', ...grassShoulder });
  surveyedRoadSurfaces.push(walkSections([p, q], width));

  // Pedestrian crossings also read the metre grid directly. Repaint only
  // rough cells under the new ribbon, leaving other ground materials intact.
  if (!surface || !course.surface) return;
  const { x0, z0, cell, w, h } = course.surface;
  const dx = q[0] - p[0], dz = q[1] - p[1], length = Math.hypot(dx, dz);
  const left = Math.max(0, Math.floor((p[0] - x0) / cell));
  const right = Math.min(w, Math.ceil((q[0] - x0) / cell));
  const top = Math.max(0, Math.floor((q[1] - width / 2 - z0) / cell));
  const bottom = Math.min(h, Math.ceil((p[1] + width / 2 - z0) / cell));
  for (let j = top; j < bottom; j++) for (let i = left; i < right; i++) {
    const x = x0 + (i + .5) * cell, z = z0 + (j + .5) * cell;
    const k = j * w + i;
    if (surface[k] === SURFACE.ROUGH && x >= p[0] && x <= q[0]
      && Math.abs((z - p[1]) * dx - (x - p[0]) * dz) <= length * width / 2) surface[k] = SURFACE.ROAD;
  }
}

export function applyResidentialStreetSurvey(course, surface) {
  const roads = (course.roads ?? []).slice();
  const frontage = (course.frontagePavement ?? []).slice();
  const mownLawns = [...(course.mownLawns ?? [])];
  const surveyedCurbReturns = [];
  const surveyedStreetProps = [];
  const surveyedPavement = [];
  const surveyedRoadSurfaces = [];
  connectHerriman(course, roads, surface, surveyedRoadSurfaces);
  let found = false;
  for (const { road: id, from, to, finish, transition, walks, poles, lawn, curbReturns, props, paving } of streets) {
    const i = roads.findIndex(road => road.id === id && road.pts?.length >= 2
      && near(road.pts[0], from) && near(road.pts.at(-1), to));
    if (i === -1) continue;
    const road = roads[i];
    if (lawn) mownLawns.push(lawn);
    if (props) surveyedStreetProps.push(...props);
    if (paving) surveyedPavement.push(...paving);
    if (finish?.width > road.width) surveyedRoadSurfaces.push(walkSections(road.pts, finish.width));
    for (const path of curbReturns ?? []) surveyedCurbReturns.push({ path, side: 1, gutter: finish.gutter });
    const at = transition && road.pts.findIndex((point, j) => j > 0 && j < road.pts.length - 1 && near(point, transition));
    // If the surveyed join disappears when the centerline is updated, leave the section's original material.
    if (!transition || at > 0) roads[i] = { ...road, ...finish };
    if (at > 0) {
      roads[i].surfaceChanges = [{ at, surface: road.surface, kerb: road.kerb, gutter: road.gutter ?? 0 }];
    }
    if (poles) roads[i].utilityPoles = poles;
    for (const [width, center] of walks ?? []) {
      frontage.push({ road: id, kind: 'sidewalk', sections: walkSections(center, width) });
    }
    found = true;
  }
  if (!found) return course;
  const features = surveyedPavement.length
    ? { ...course.features, surveyedPavement: [...(course.features?.surveyedPavement ?? []), ...surveyedPavement] }
    : course.features;
  const buildings = roads.some(r => r.id === 199051757 && r.utilityPoles?.length)
    ? course.buildings?.map(walnutApproaches) : course.buildings;
  return { ...course, features, roads, buildings, frontagePavement: frontage, mownLawns, surveyedCurbReturns, surveyedStreetProps, surveyedRoadSurfaces };
}
