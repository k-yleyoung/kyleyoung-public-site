// Street signs, hydrants, poles, mailboxes and other right-of-way fixtures, fitted to Chillicothe
// Street References (photo numbers are local/streetview-dec12 photo-index ids).
//
// Positions are triangulated from the photos' own cameras (the fov is the vertical fov of the
// capture viewport, the jpg is its crop) with two or more rays where possible, then checked by
// projecting the fitted point back onto the photo. Every record goes out through the existing
// data path: `course.surveyedStreetProps`, which planStreets adds to the street items, so poles
// get crossarms and wires, lights join the night lighting and everything breaks like the
// planned fixtures. Surveyed STOPs use 'stop-fixture': drawn like a stop, but traffic, stop lines
// and the street-name planner keep working from the generated junction stops. MUTCD panels are
// 'road-sign' items (road-signs.js), the east Polk sub-transmission line 'steel-pole' items
// (transmission-poles.js). Every record carries a stable `id` ('ss:<type>[-<sign>]:<x>,<z>') based on
// its original survey position. finish() also adds the signalised junctions confirmed in the photos
// to course.signals with their surveyed mast-arm / span-wire plans (course.signalPlans), and
// trafficSignalList() hands traffic.js the same junctions with the downtown timing group.

import { applyStreetPhotos } from './street-photo-fixtures.js';

const SOURCE = 'streetscape-photo-fixtures';

// Wooden distribution poles, listed along each run. `from` names an existing pole the first new
// pole is wired back to; `to` an existing pole the last new pole is wired on to (the run is then
// laid out backwards so every new pole hangs its span on the previous one). Point extras:
// 'service loops' (drawn), 'transformers' (a pole-top can), 'light' (a cobra head on the pole,
// `arm` gives the direction it reaches).
const POLE_RUNS = [
  { street: '10th St, east of Oak', views: [2656, 2658, 2664, 2665, 2671, 2672],
    from: [852.4, 1108.4], poles: [[875.5, 1109.9]] },
  // North verge of 10th to the Comstock corner, then down the east side of Comstock to the end
  // of the line above the end-of-road markers.
  { street: '10th St / Comstock St', views: [2679, 2680, 2684, 2687, 2689, 2690, 2691, 2692, 2693, 2696,
    2700, 2701, 2703, 2705, 2707, 2709, 2710, 2711],
  poles: [[976.2, 1108.2], [1014.3, 1105.8], [1014.1, 1174.5], [1013.2, 1232.2],
    [1012.4, 1268.6, 'transformers'], [1013.0, 1297.7]] },
  // Samuel Street, east verge, Waples to Green.
  { street: 'Samuel St', views: [1627, 1628, 1636, 1637, 1638, 1639, 1642, 1646, 1647, 1648, 1650],
    poles: [[-200.47, 2769.55], [-200.16, 2801.62, 'transformers', { arm: -Math.PI / 2 }], [-199.84, 2834.13]] },
  { street: 'Samuel St', views: [1595, 1599, 1600, 1601, 1603],
    poles: [[-197.96, 2982.01, 'transformers'], [-197.58, 3026.95]] },
  { street: 'Samuel St', views: [1574, 1589, 1590, 1591, 1592],
    poles: [[-196.79, 3108.07, 'transformers']] },
  { street: 'Samuel St', views: [376, 378, 1548, 1555, 1556, 1557, 1559, 1562, 1563, 1565, 1572, 1573],
    poles: [[-195.44, 3230.97], [-195.14, 3266.6, null, { arm: -Math.PI / 2 }], [-194.81, 3303.05],
      [-194.42, 3340.77, 'transformers']] },
  // Walnut Street, west verge, Jackson to south of W 2nd (the line jogs west at Clay).
  { street: 'Walnut St', views: [1132, 1133, 1134, 1136, 1137, 1144, 1145, 1149, 1153, 1154, 1158, 1159,
    1162, 1163, 1164, 1168, 1169, 1171, 1172, 1173, 1281, 1282, 1285, 1267, 1270],
  poles: [[-50.6, 1769.5], [-50.2, 1802.0], [-56.6, 1834.3, 'service loops'], [-51.5, 1872.2],
    [-49.8, 1905.0], [-49.3, 1941.4, null, { arm: Math.PI / 2 }], [-49.1, 1972.0],
    [-48.8, 2008.1, 'service loops'], [-48.3, 2041.6], [-49.0, 2078.0], [-48.1, 2113.8], [-49.3, 2151.1],
    [-49.0, 2176.7], [-48.3, 2211.4], [-48.8, 2242.1], [-49.2, 2278.9, 'transformers'], [-48.3, 2310.1]] },
  { street: 'Walnut St', views: [1259, 1261, 1262, 1265],
    poles: [[-47.3, 2382.3, 'service loops'], [-45.8, 2419.1]] },
  // Cherry Street, west verge.
  { street: 'Cherry St', views: [1125, 1126, 1127],
    poles: [[41.6, 1712.3], [42.2, 1734.4]], to: [44.9, 1748] },
  // The W 3rd corner pole carries a cobra head reaching over the junction (1293).
  { street: 'Cherry St', views: [1314, 1315, 1316, 1317, 1320, 1292, 1293, 1295, 1296],
    poles: [[43.05, 2083.5, 'transformers'], [42.9, 2128.0], [42.7, 2162.6, null, { arm: 0.92 }], [43.3, 2187.0, 'transformers'],
      [42.2, 2228.4, 'transformers'], [44.4, 2275.8]] },
  // Locust Street, west verge north of Polk.
  { street: 'Locust St', views: [2196, 2198],
    poles: [[238.2, 1285.0], [238.4, 1307.9, 'transformers']] },
  // Broadway, east verge south of Webster. Both poles are visible looking back in 2764.
  { street: 'Broadway St', views: [2756, 2759, 2761, 2762, 2764],
    poles: [[934.1, 1667.9], [934.85, 1700.24]] },
  // Chicago, west verge. The northern can and east-reaching arm are clearest in 2905.
  { street: 'Chicago Ave', views: [2892, 2895, 2898, 2904, 2905, 2906],
    poles: [[1416.7, 1647.5, 'transformers', { arm: Math.PI / 2 }], [1418, 1677.7]] },
  // South side of Herriman, Collier to Linn. Shift the western pole 1.1 m west to clear
  // the fitted gravel drive, keeping the pole on the side seen in 2932.
  { street: 'Herriman St', views: [2928, 2930, 2931, 2932, 2936, 2937, 2938, 2940, 2941, 2942],
    poles: [[1299.9, 1992], [1337.2, 1992.1, 'transformers'], [1379.7, 1989.8, null, { arm: 0 }]] },
  // Third across Turner. Approximate ranges from the pole bases in the two views from
  // the junction, with the transformer to the west and the streetlight to the east.
  { street: 'East 3rd St', views: [2961, 2964],
    poles: [[1158, 2132.5, 'transformers'], [1193.6, 2132.2, null, { arm: Math.PI }]] },
  // East side of Turner. Keep this span independent: a diagonal link to the
  // nearest pole along Third would cross the white house on the corner.
  { street: 'Turner St', views: [818, 2964, 3002],
    poles: [[1182.8, 2114.3], [1182.4, 2092.35, 'transformers']] },
  // Continue to the lamp at the bend by the red shed. Set the pole by the
  // white porch just south of the entry walk to clear both the walk and road.
  { street: 'Turner St', views: [2948, 2949, 2950, 2951, 2952, 2953, 2955],
    from: [1182.4, 2092.35], poles: [[1181.6, 2060.06, { verge: [1181.75, 2060.06] }], [1181.7, 2018],
      [1180.6, 1982.55, null, { arm: 2.65 }]] },
  // South side of Third over the tracks to Ashley. The two adjacent poles on
  // the west bank are visible from both the crossing and the workshop gate.
  { street: 'West 3rd St / Ashley Ave', views: [903, 904, 905, 2963, 3000, 3006, 3007],
    poles: [[1090.1, 2148.1, 'service loops'], [1093.4, 2147.55], [1122.18, 2146.72], [1132.4, 2146.5]] },
  // North verge, west of the shops. The transformer carries the 25 mph sign
  // at the pickup drive in 3017. Its range is estimated from the panel width.
  { street: 'West 3rd St', views: [3009, 3012, 3013, 3016, 3017],
    poles: [[946.4, 2137.6, 'transformers'], [1014.8, 2135.65, 'service loops']] },
  // North side of Third at Edgerton. The transformer is common to the 2013
  // and 2026 views. The lamp on the opposite curb has its own timber pole.
  { street: 'West 3rd St', views: [3025, 3026, 3027, 3029],
    from: [946.4, 2137.6], poles: [[878.34, 2138.18, 'transformers']] },
  { street: 'West 3rd St', views: [3022, 3023, 3027, 3028],
    poles: [[906.65, 2150.05, null, { arm: 0 }]] },
  // North side of Second. The corner light stands between the crossing and
  // the hydrant. Follow the fence to Martin and the transformer at Herriford.
  { street: '2nd St', views: [813, 814, 815, 2106, 3051, 3053, 3054, 3055],
    poles: [[593.92, 2232.8], [627.44, 2232.48, null, { arm: 3.9 }], [644.92, 2233.49],
      [665.3, 2233.27, null, { arm: Math.PI }], [683, 2233.1]] },
  { street: '2nd St', views: [3037, 3041, 3045, 3046, 3055],
    from: [683, 2233.1], poles: [[720.45, 2232.04, 'transformers', { arm: Math.PI }],
      [751.45, 2232.45], [782, 2232.1]] },
  { street: '2nd St', views: [3037, 3038, 3045],
    from: [782, 2232.1], poles: [[803.7, 2232.4], [829.2, 2231.3]] },
  // Branch both ways at Brunswick. Leave the tree-obscured gap between
  // Brunswick and the transformer by Edgerton open.
  { street: 'Brunswick St', views: [3036, 3037, 3040],
    from: [803.7, 2232.4], poles: [[801.25, 2243.15]] },
  { street: 'Brunswick St', views: [3030, 3031, 3032, 3037, 3038],
    from: [803.7, 2232.4], poles: [[803.2, 2197.1], [799.9, 2139.75]] },
  { street: 'West 3rd St', views: [3023, 3026, 3030],
    from: [799.9, 2139.75], poles: [[757.5, 2140.3]] },
  // The Ryan branch runs beside the gravel shoulder past the small white
  // house, then over Third to the conduit pole opposite the corner.
  { street: 'Ryan St', views: [816, 3053, 3056, 3057, 3059, 3060, 3061],
    from: [627.44, 2232.48], poles: [[626.33, 2204.9, 'transformers'], [626.5, 2184.46],
      [627, 2156.3], [624.6, 2142.4]] },
  // The line from Ryan continues west along Third and branches north
  // beside Hill's grassy shoulder. The opposite lamp stands by the church.
  { street: 'West 3rd St', views: [2115, 3063, 3065, 3071],
    from: [624.6, 2142.4], poles: [[580.1, 2142.47, 'transformers'], [550.4, 2143.8]] },
  { street: 'West 3rd St', views: [2117, 3064],
    from: [580.1, 2142.47], poles: [[580.12, 2153.4, null, { arm: 0 }]] },
  { street: 'Hill St', views: [669, 671, 3065, 3067, 3068, 3071, 3072, 3073, 3077, 3079],
    from: [580.1, 2142.47], poles: [[581.62, 2112.28, 'service loops'], [581.8, 2083.65],
      [581.82, 2058.07, null, { arm: Math.PI / 2 }], [581.92, 2010.7, 'transformers'],
      [579.86, 1983.57]] },
  { street: 'Herriman St', views: [3076, 3078, 3079, 3082],
    from: [579.86, 1983.57], poles: [[551.25, 1984.05]] },
  // The opposite branch east of Hill is already wired by the Wise survey.
  { street: 'Wise St', views: [670, 3067, 3068],
    from: [581.82, 2058.07], poles: [[561.77, 2067.39]] },
  // North verge of Herriman, near the camera for views 3088 and 3089. At x = 704.48
  // the 1.2 m walk's south edge is near z = 1984.06. Keep the .4 m post probe clear.
  { street: 'Herriman St', views: [294, 296, 297, 3085, 3088, 3089, 3092, 3096, 3102, 3103, 3106],
    poles: [[677.6, 1983.69], [704.48, 1983.65, { verge: [704.48, 1984.5] }], [742.08, 1982.52],
      [774.5, 1981.9, null, { arm: Math.PI }], [810, 1981.7, 'transformers']] },
  { street: 'Herriman St', views: [294, 295, 3100, 3104, 3105],
    from: [810, 1981.7], poles: [[818.1, 1990.5]] },
  { street: 'Herriman St', views: [3106, 3107, 3109, 3110, 3111, 3112, 3113],
    from: [810, 1981.7], poles: [[843.84, 1981.28, 'service loops'], [869.75, 1981.1, 'transformers'],
      [896.55, 1980.72, null, { arm: Math.PI }], [923.12, 1980.39]] },
  // Martin has two separate poles flanking the walk at its northeast corner.
  { street: 'Martin St', views: [3085, 3089],
    from: [677.6, 1983.69], poles: [[677.76, 1980.64, null, { arm: -Math.PI / 2 }], [677.96, 1958.6]] },
  // The 1.1 m walk bends east here. Keep the last pole's .45 m clearance beyond the uncut edge.
  { street: 'Martin St', views: [3085, 3086],
    from: [677.6, 1983.69], poles: [[677.38, 2028.27, 'transformers'], [677.14, 2046.36, { verge: [677.86, 2046.36] }]] },
  { street: 'Woodward St', views: [3110, 3111],
    from: [843.84, 1981.28], poles: [[845.35, 1964.87], [845.65, 1946.8]] },
  // Extend the north verge past St Paul, the transformer opposite the shed and the
  // substation. Both sides of Mitchell are visible looking north in 2982.
  { street: 'East 3rd St', views: [2966, 2970, 2971, 2972, 2974, 2976, 2978, 2982],
    from: [1193.6, 2132.2], poles: [[1226.25, 2133.38, 'service loops'], [1264.64, 2132.28, 'transformers'],
      [1301.27, 2131.54], [1317.15, 2132.51], [1333.52, 2131.93]] },
  // St Paul, west side. The first drop is tucked between the porch walk and driveway.
  { street: 'Saint Paul St', views: [624, 625, 626, 2968, 2969, 2975, 2988, 2990, 2992, 2993, 2995],
    from: [1226.25, 2133.38], poles: [[1222.4, 2166.2], [1222.8, 2192.4, 'transformers'],
      [1224.6, 2223.7, null, { arm: Math.PI / 2 }], [1227, 2248.6]] },
  // Mitchell's western line passes the garage drive, then crosses Second.
  { street: 'Mitchell Rd', views: [2979, 2980, 2981, 2982, 2983],
    from: [1317.15, 2132.51], poles: [[1318.05, 2167.4], [1318.63, 2184.8, 'transformers'],
      [1319.6, 2237], [1321.7, 2275.2]] },
  { street: 'East 2nd St', views: [623, 624, 2981, 2983, 2985, 2987, 2989, 2990, 2991],
    from: [1319.6, 2237], poles: [[1312.8, 2235.8, 'transformers', { arm: 0 }], [1281.25, 2236],
      [1243.75, 2235.3, 'service loops']] },
  // Paul north of Herriman is a separate alignment from Saint Paul. Its mapped
  // road mask is slightly west of the photographed curb. Keep the poles in grass.
  { street: 'Paul St', views: [2910, 2911, 2912, 2917, 2918, 2919, 2920, 2921, 2923, 2924],
    poles: [[1214.2, 1769.5], [1214.4, 1806.7, 'service loops'], [1215.4, 1849.2, null, { arm: Math.PI / 2 }],
      [1215.5, 1888.4], [1215.5, 1923.3], [1216.3, 1941.4]] },
  // Short unused post by the driveway. The conductors bypass it.
  { street: 'Paul St', views: [2910, 2911, 2920, 2921], poles: [[1215.3, 1838.1, null, { bare: true }]] },
];

// Free-standing fixtures. Headings: the way a stop face, hydrant pumper nozzle, mailbox door or
// streetlight arm points (0 north, +PI/2 east).
const PROPS = [
  // 10th St & Broadway: galvanized davit with a cobra head over Broadway, NE corner.
  { type: 'light', x: 921.5, z: 1102.0, heading: -Math.PI / 2, views: [2674, 2677] },
  // 10th St & Broadway: hydrant on the south verge west of the corner.
  { type: 'hydrant', x: 903.1, z: 1122.7, heading: 0, views: [2665, 2676] },
  // 10th St & Comstock: weathered wood lamp post with conduit beside the corner pole, head over the junction.
  { type: 'light', x: 1013.5, z: 1106.3, heading: -2.62, views: [2680, 2687, 2689] },
  // 10th St & Comstock: hydrant at the foot of the corner poles.
  { type: 'hydrant', x: 1013.9, z: 1104.4, heading: 2.6, views: [2680] },
  // Northbound Comstock stop at 10th (back seen with its TENTH ST blade in 2686).
  { type: 'stop-fixture', x: 1011.4, z: 1118.0, heading: Math.PI, junction: 388, views: [2686, 2693, 2695] },
  // Curbside mailboxes on timber posts.
  { type: 'mailbox', x: 991.3, z: 1109.1, heading: Math.PI, views: [2680, 2684] },
  { type: 'mailbox', x: 1011.4, z: 1127.8, heading: -Math.PI / 2, views: [2686] },
  // Comstock east verge south of JFK, beside the boat-trailer drive.
  { type: 'hydrant', x: 1012.6, z: 1255.1, heading: -Math.PI / 2, views: [2701] },
  // Samuel St.
  { type: 'hydrant', x: -195.4, z: 3248.8, heading: -Math.PI / 2, views: [378, 1572] },
  { type: 'stop-fixture', x: -198.14, z: 2970.0, heading: Math.PI, junction: 925, views: [1595, 1600, 1601, 1603] },
  // Walnut St & Clay St, NW corner.
  { type: 'stop-fixture', x: -50.5, z: 1832.3, heading: 0, junction: 569, views: [1133, 1144, 1146] },
  { type: 'hydrant', x: -58.0, z: 1833.2, heading: Math.PI, views: [1133, 1144] },
  // Herriman's south verge, beside the shade tree at Collier and east of the transformer.
  { type: 'mailbox', x: 1307.1, z: 1987.5, heading: 0, views: [2932, 2939] },
  { type: 'mailbox', x: 1347, z: 1987, heading: 0, views: [2936, 2942] },
  // The hydrant off the shed's gravel apron faces the bend on Turner.
  { type: 'hydrant', x: 1171.9, z: 1980.35, heading: 2.8, views: [2949, 2954] },
  // Red hydrant in the open grass northwest of Turner and Third.
  { type: 'hydrant', x: 1171.2, z: 2123.3, heading: Math.PI / 2, views: [2956, 2964] },
  { type: 'mailbox', x: 1168.9, z: 2106.9, heading: Math.PI / 2, views: [2956, 2964] },
  { type: 'mailbox', x: 1170.8, z: 2109.55, heading: Math.PI / 2, views: [2956, 2964] },
  { type: 'stop-fixture', x: 1172.9, z: 2128.3, heading: 0, junction: 969, views: [2956, 2964] },
  // Facing Third, at the tan porch house, white shed and metal workshop. Set back
  // from the photographed rays just enough to clear the atlas curb and driveway lips.
  { type: 'mailbox', x: 1215.2, z: 2145.5, heading: 0, views: [2968, 2969, 2970] },
  { type: 'mailbox', x: 1256.6, z: 2145.5, heading: 0, views: [2966, 2972, 2975, 2977] },
  { type: 'mailbox', x: 1277.7, z: 2145.4, heading: 0, views: [2966, 2972, 2977] },
  { type: 'mailbox', x: 1323, z: 2186.3, heading: Math.PI / 2, views: [2979, 2980] },
  { type: 'mailbox', x: 1325.1, z: 2265.7, heading: Math.PI / 2, views: [2981, 2983] },
  { type: 'mailbox', x: 1227.6, z: 1917, heading: -Math.PI / 2, views: [2919, 2923, 2927] },
  // Along the south edge of Second, between the St Paul corner and the guy wire.
  { type: 'hydrant', x: 1241, z: 2235.45, heading: 0, views: [623, 2990, 2991] },
  { type: 'hydrant', x: 895.51, z: 2150.5, heading: 0, views: [3023, 3028] },
  { type: 'hydrant', x: 675.5, z: 2156.5, heading: -Math.PI / 2, views: [3062] },
  { type: 'hydrant', x: 630.63, z: 2232.19, heading: Math.PI, views: [813, 3053, 3055] },
  { type: 'hydrant', x: 667.31, z: 1983.74, heading: Math.PI, views: [3089] },
  { type: 'stop-fixture', x: 680.07, z: 1983.61, heading: Math.PI / 2, junction: 657, views: [3085, 3089, 3093] },
  { type: 'stop-fixture', x: 629.07, z: 2232.92, heading: Math.PI / 2, junction: 858, views: [813, 3051, 3053, 3055] },
  { type: 'stop-fixture', x: 608.3, z: 2244.71, heading: -Math.PI / 2, junction: 858, views: [815, 3052] },
];

// ROUND-2 SURVEY DATA (generated by local/streetview-dec12/streetscape/gen.py from the survey records)
const ROUND2_POLE_RUNS = [
  {'street': 'Polk St south side, Woodward to Broadway (one-way block)', 'area': 'nc2', 'views': [2501, 2717, 2498], 'from': [852.6, 1344.7], 'to': [907.5, 1342.3], 'poles': [[879.6, 1343.8, null, null]]},
  {'street': 'Polk St north side at Woodward', 'area': 'nc2', 'views': [2498, 2493, 2495], 'from': [852.6, 1344.7], 'to': null, 'poles': [[848.7, 1334.0, null, null], [835.5, 1333.4, null, null, {'bare': true}]]},
  {'street': 'Broadway St west side, north of Polk', 'area': 'nc2', 'views': [2562, 2716], 'from': [907.5, 1342.3], 'to': null, 'poles': [[916.6, 1315.8, null, null]]},
  {'street': 'Polk St north side, just east of Broadway', 'area': 'nc2', 'views': [2715, 2714], 'from': [916.6, 1315.8], 'to': null, 'poles': [[932.5, 1321.9, null, null]]},
  {'street': 'John F Kennedy Ave south side, west of Broadway', 'area': 'nc2', 'views': [2578, 2579, 2574], 'from': [850.2, 1234.1], 'to': null, 'poles': [[865.2, 1233.5, null, 0.0]]},
  {'street': 'Monroe St service road (north of Irving)', 'area': 'wn', 'views': [1049, 1050, 825], 'from': null, 'to': null, 'poles': [[-146.8, 916.2, null, null], [-145.6, 950.0, 'transformers', null], [-143.5, 983.5, null, null]]},
  {'street': 'Normal St', 'area': 'wn', 'views': [926, 927, 928, 1066, 1067], 'from': [-53.44, 1087.5], 'to': null, 'poles': [[-94.1, 1087.5, null, null], [-113.4, 1088.1, 'transformers', null], [-134.5, 1088.6, null, null], [-146.3, 1088.5, null, 0.79]]},
  {'street': 'Miller St', 'area': 'wn', 'views': [383, 386], 'from': null, 'to': null, 'poles': [[-582.1, 986.4, null, null], [-555.0, 1001.5, 'service loops', null]]},
  {'street': 'Williams St', 'area': 'ws', 'views': [1383, 1387, 1388, 1389, 1392, 1393, 1395, 1396, 1401], 'from': null, 'to': null, 'poles': [[-0.2, 2737.3, null, null], [0.3, 2764.4, 'transformers', -1.5708], [0.4, 2798.5, null, null], [1.0, 2830.6, null, null]]},
  {'street': 'Cherry St', 'area': 'ws', 'views': [1248, 1251], 'from': null, 'to': null, 'poles': [[46.1, 2379.0, null, 1.5708]]},
  {'street': 'Locust St', 'area': 'en', 'views': [2277, 2278, 2268], 'from': null, 'to': null, 'poles': [[248.0, 1080.2, 'service loops', null]]},
  {'street': 'South Brunswick Street (east verge, Arthaud St to Violet St)', 'area': 'es', 'views': [1905, 1906, 1907, 1900, 1902, 1903, 1893, 1895], 'from': null, 'to': null, 'poles': [[815.9, 2552.6, 'transformers', -1.5708], [815.0, 2576.3, null, null], [815.0, 2612.4, null, null], [815.2, 2647.6, null, null], [814.5, 2684.8, null, null]]},
  {'street': 'Violet Street (south verge, west from Brunswick)', 'area': 'es', 'views': [1892, 1893, 1891, 1890], 'from': [814.5, 2684.8], 'to': null, 'poles': [[784.2, 2686.8, null, null], [740.2, 2689.0, null, null]]},
  {'street': 'South Brunswick Street (east verge, Storey Ln to Lily St)', 'area': 'es', 'views': [1896, 1897, 1898], 'from': null, 'to': null, 'poles': [[815.6, 2808.4, null, null], [818.1, 2853.7, 'transformers', null]]},
  {'street': 'South Brunswick Street (west verge near Lily St)', 'area': 'es', 'views': [1896, 1868, 1870], 'from': null, 'to': null, 'poles': [[798.8, 2823.6, 'service loops', null]]},
  {'street': 'South Brunswick Street / Ryan Lane (NW corner)', 'area': 'es', 'views': [1864, 1866], 'from': null, 'to': null, 'poles': [[805.4, 2946.3, 'service loops', null]]},
  {'street': 'Ryan Lane / South Brunswick Street (SW corner)', 'area': 'es', 'views': [1864, 1866], 'from': null, 'to': null, 'poles': [[799.2, 2972.5, null, 1.5708]]},
  {'street': 'Raynard Street (east verge at z~1906)', 'area': 'es', 'views': [789, 792], 'from': null, 'to': null, 'poles': [[983.7, 1906.0, null, null]]},
];
const STEEL_RUNS = [
  {'street': 'E Polk St, Broadway to the Comstock/overpass embankment', 'area': 'nc2', 'views': [2713, 2714, 2563, 2564, 2565, 2566, 2501, 2704, 2705, 2706, 2708, 2712], 'poles': [{'x': 968.1, 'z': 1343.3, 'kind': 'davit', 'height': 21, 'arm': 3.1416, 'underbuild': true}, {'x': 907.5, 'z': 1342.3, 'kind': 'crossarm', 'height': 19, 'arm': 0.0, 'underbuild': true, 'material': 'concrete'}]},
];
const ROUND2_PROPS = [
  {'type': 'stop-fixture', 'x': 916.0, 'z': 1343.0, 'heading': -1.5708, 'views': [2566, 2562, 2723, 2501], 'area': 'nc2'},
  {'type': 'road-sign', 'sign': 'one-way', 'x': 916.0, 'z': 1343.0, 'heading': 0.35, 'post': 'u-channel', 'arrow': 'right', 'views': [2566, 2562], 'area': 'nc2', 'base': 2.75},
  {'type': 'stop-fixture', 'x': 933.0, 'z': 1331.6, 'heading': 1.5708, 'views': [2563], 'area': 'nc2'},
  {'type': 'stop-fixture', 'x': 936.5, 'z': 1353.2, 'heading': 3.1416, 'views': [2564], 'area': 'nc2'},
  {'type': 'stop-fixture', 'x': 917.8, 'z': 1316.0, 'heading': 0.0, 'views': [2562, 2716], 'area': 'nc2'},
  {'type': 'stop-fixture', 'x': 492.4, 'z': 1219.7, 'heading': 0.0, 'views': [2633], 'area': 'nc2'},
  {'type': 'road-sign', 'sign': 'do-not-enter', 'x': 914.2, 'z': 1333.5, 'heading': 1.5708, 'post': 'u-channel', 'views': [2562, 2713], 'area': 'nc2'},
  {'type': 'road-sign', 'sign': 'wrong-way', 'x': 890.8, 'z': 1332.5, 'heading': 1.5708, 'post': 'u-channel', 'views': [2562, 2713, 2716, 2720, 2722], 'area': 'nc2'},
  {'type': 'road-sign', 'sign': 'no-parking', 'x': 897.9, 'z': 1342.9, 'heading': -1.0, 'post': 'u-channel', 'views': [2723], 'area': 'nc2'},
  {'type': 'hydrant', 'x': 933.0, 'z': 1367.5, 'heading': -1.5708, 'views': [2564, 2560], 'area': 'nc2'},
  {'type': 'light', 'x': 907.5, 'z': 1342.3, 'heading': 1.9, 'views': [2566, 2562], 'area': 'nc2'},
  {'type': 'light', 'x': -53.7, 'z': 979.62, 'heading': 1.5708, 'mount': 'pole', 'views': [1081], 'area': 'wn'},
  {'type': 'light', 'x': -7.8, 'z': -272.0, 'heading': 3.1416, 'views': [113, 116], 'area': 'wn'},
  {'type': 'light', 'x': -484.7, 'z': -25.6, 'heading': 3.3, 'views': [313, 314], 'area': 'wn'},
  {'type': 'road-sign', 'sign': 'yield', 'x': -134.9, 'z': 969.2, 'heading': 1.5708, 'post': 'square', 'views': [1050, 1053], 'area': 'wn'},
  {'type': 'road-sign', 'sign': 'yield', 'x': -146.6, 'z': 982.4, 'heading': -1.5708, 'post': 'square', 'views': [825, 1053], 'area': 'wn'},
  {'type': 'road-sign', 'sign': 'warning', 'x': -136.6, 'z': 963.9, 'heading': 3.1416, 'post': 'square', 'also': [{'sign': 'playground'}], 'text': ['NOT A', 'THROUGH', 'STREET'], 'views': [1049, 1050], 'area': 'wn'},
  {'type': 'hydrant', 'x': -117.0, 'z': -458.2, 'heading': 0.0, 'views': [806], 'area': 'wn'},
  {'type': 'hydrant', 'x': -493.6, 'z': -221.1, 'heading': 0.0, 'views': [110], 'area': 'wn'},
  {'type': 'hydrant', 'x': -464.0, 'z': -628.5, 'heading': 0.0, 'views': [687], 'area': 'wn'},
  {'type': 'hydrant', 'x': -121.8, 'z': -1057.5, 'heading': -1.5708, 'views': [470], 'area': 'wn'},
  {'type': 'stop-fixture', 'x': -233.8, 'z': 1166.5, 'heading': 0.0, 'views': [531, 532], 'area': 'wn'},
  {'type': 'stop-fixture', 'x': -116.8, 'z': -1074.4, 'heading': 1.5708, 'views': [471, 472], 'area': 'wn'},
  {'type': 'stop-fixture', 'x': -340.8, 'z': -747.6, 'heading': -1.5708, 'blades': [{'text': 'N FAIR', 'dir': [0, 1]}, {'text': 'COMANCHE', 'dir': [-1, 0]}], 'junction': 67, 'views': [118], 'area': 'wn'},
  {'type': 'road-sign', 'sign': 'do-not-enter', 'x': 40.3, 'z': 1297.5, 'heading': 0.5, 'post': 'u-channel', 'views': [1096, 1100], 'area': 'ws'},
  {'type': 'road-sign', 'sign': 'one-way', 'x': 42.7, 'z': 1401.0, 'heading': 1.5708, 'post': 'u-channel', 'arrow': 'right', 'views': [1105, 1106], 'area': 'ws'},
  {'type': 'stop-fixture', 'x': 41.1, 'z': 1356.3, 'heading': 3.1416, 'views': [1099], 'area': 'ws'},
  {'type': 'road-sign', 'sign': 'one-way', 'x': 41.1, 'z': 1356.3, 'heading': 1.5708, 'post': 'pole', 'offset': 0.05, 'base': 1.48, 'arrow': 'right', 'views': [1099], 'area': 'ws'},
  {'type': 'stop-fixture', 'x': 39.9, 'z': 1269.0, 'heading': 3.1416, 'views': [1098, 1100], 'area': 'ws'},
  {'type': 'stop-fixture', 'x': 51.2, 'z': 1267.5, 'heading': 3.1416, 'views': [1098], 'area': 'ws'},
  {'type': 'hydrant', 'x': 0.9, 'z': 2842.3, 'heading': -1.5708, 'views': [1401], 'area': 'ws'},
  {'type': 'road-sign', 'sign': 'children-at-play', 'x': 1.0, 'z': 2830.6, 'heading': 3.1416, 'post': 'pole', 'views': [1401], 'area': 'ws'},
  {'type': 'hydrant', 'x': 246.9, 'z': 941.9, 'heading': -1.5708, 'views': [2251, 2258], 'area': 'en'},
  {'type': 'hydrant', 'x': 249.3, 'z': 1078.9, 'heading': -1.5708, 'views': [2277, 2268, 2278], 'area': 'en'},
  {'type': 'hydrant', 'x': 344.2, 'z': 1175.7, 'heading': -1.5708, 'views': [2284], 'area': 'en'},
  {'type': 'hydrant', 'x': 344.6, 'z': 1016.3, 'heading': -1.5708, 'views': [2298, 2306], 'area': 'en'},
  {'type': 'hydrant', 'x': 548.6, 'z': 998.0, 'heading': -2.3562, 'views': [2334, 2338], 'area': 'en'},
  {'type': 'light', 'x': 235.58, 'z': 1041.28, 'heading': 1.5708, 'mount': 'pole', 'views': [2260, 2267], 'area': 'en'},
  {'type': 'light', 'x': 344.3, 'z': 1017.6, 'heading': -1.5708, 'mount': 'pole', 'views': [2306, 2298], 'area': 'en'},
  {'type': 'road-sign', 'sign': 'no-parking', 'x': 247.0, 'z': 1015.2, 'heading': 3.35, 'post': 'u-channel', 'views': [2267], 'area': 'en'},
  {'type': 'road-sign', 'sign': 'no-parking', 'x': 248.0, 'z': 1080.2, 'heading': 3.35, 'post': 'pole', 'views': [2277, 2278], 'area': 'en'},
  {'type': 'stop-fixture', 'x': 503.8, 'z': 1016.1, 'heading': 3.1416, 'views': [2335], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 964.83, 'feature': {'kind': 'board-fence', 'path': [[329.5, 966.0], [329.5, 963.67]], 'height': 1.2, 'panel': 0, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 962.5, 'feature': {'kind': 'board-fence', 'path': [[329.5, 963.67], [329.5, 961.33]], 'height': 1.2, 'panel': 1, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 960.17, 'feature': {'kind': 'board-fence', 'path': [[329.5, 961.33], [329.5, 959.0]], 'height': 1.2, 'panel': 2, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 957.83, 'feature': {'kind': 'board-fence', 'path': [[329.5, 959.0], [329.5, 956.67]], 'height': 1.2, 'panel': 3, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 955.5, 'feature': {'kind': 'board-fence', 'path': [[329.5, 956.67], [329.5, 954.33]], 'height': 1.2, 'panel': 4, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 953.17, 'feature': {'kind': 'board-fence', 'path': [[329.5, 954.33], [329.5, 952.0]], 'height': 1.2, 'panel': 5, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 950.83, 'feature': {'kind': 'board-fence', 'path': [[329.5, 952.0], [329.5, 949.67]], 'height': 1.2, 'panel': 6, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 948.5, 'feature': {'kind': 'board-fence', 'path': [[329.5, 949.67], [329.5, 947.33]], 'height': 1.2, 'panel': 7, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 946.17, 'feature': {'kind': 'board-fence', 'path': [[329.5, 947.33], [329.5, 945.0]], 'height': 1.2, 'panel': 8, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 943.83, 'feature': {'kind': 'board-fence', 'path': [[329.5, 945.0], [329.5, 942.67]], 'height': 1.2, 'panel': 9, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 941.5, 'feature': {'kind': 'board-fence', 'path': [[329.5, 942.67], [329.5, 940.33]], 'height': 1.2, 'panel': 10, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 939.17, 'feature': {'kind': 'board-fence', 'path': [[329.5, 940.33], [329.5, 938.0]], 'height': 1.2, 'panel': 11, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 936.83, 'feature': {'kind': 'board-fence', 'path': [[329.5, 938.0], [329.5, 935.67]], 'height': 1.2, 'panel': 12, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 934.5, 'feature': {'kind': 'board-fence', 'path': [[329.5, 935.67], [329.5, 933.33]], 'height': 1.2, 'panel': 13, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'surveyed-yard', 'x': 329.5, 'z': 932.17, 'feature': {'kind': 'board-fence', 'path': [[329.5, 933.33], [329.5, 931.0]], 'height': 1.2, 'panel': 14, 'finish': 'woven-wire', 'colour': '#2b2d2c'}, 'views': [2310, 2311], 'area': 'en'},
  {'type': 'hydrant', 'x': 815.6, 'z': 2551.0, 'heading': -1.5752, 'views': [1905], 'area': 'es'},
  {'type': 'hydrant', 'x': 816.0, 'z': 2809.3, 'heading': -1.5751, 'views': [1898, 1869], 'area': 'es'},
  {'type': 'hydrant', 'x': 819.2, 'z': 2850.9, 'heading': -1.5791, 'views': [1898, 1896], 'area': 'es'},
  {'type': 'road-sign', 'sign': 'speed-limit', 'x': 803.3, 'z': 2804.9, 'heading': 0.0, 'post': 'u-channel', 'mph': 25, 'also': [{'sign': 'no-parking'}], 'views': [1896], 'area': 'es'},
  {'type': 'stop-fixture', 'x': 804.7, 'z': 2955.4, 'heading': 0.0, 'views': [1864, 1866], 'area': 'es'},
  {'type': 'stop-fixture', 'x': 799.2, 'z': 2971.0, 'heading': -1.5708, 'views': [1864, 1866], 'area': 'es'},
  {'type': 'road-sign', 'sign': 'crossbuck', 'x': 1098.9, 'z': 2147.2, 'heading': -1.5708, 'post': 'mast', 'tracks': 2, 'flashers': true, 'views': [904, 903, 905], 'area': 'es'},
  {'type': 'road-sign', 'sign': 'crossbuck', 'x': 1113.2, 'z': 2136.8, 'heading': 1.5708, 'post': 'mast', 'tracks': 2, 'flashers': true, 'views': [904], 'area': 'es'},
  {'type': 'road-sign', 'sign': 'speed-limit', 'x': 671.4, 'z': 3767.5, 'heading': 1.5708, 'post': 'u-channel', 'mph': 35, 'views': [337], 'area': 'signals'},
  {'type': 'road-sign', 'sign': 'do-not-enter', 'x': 57.2, 'z': 1557.0, 'heading': -1.5708, 'post': 'u-channel', 'views': [1117], 'area': 'signals'},
  {'type': 'road-sign', 'sign': 'do-not-enter', 'x': 225.9, 'z': 1340.9, 'heading': 1.5708, 'post': 'u-channel', 'views': [2192], 'area': 'signals'},
  {'type': 'road-sign', 'sign': 'one-way', 'x': 234.9, 'z': 1331.8, 'heading': 3.1416, 'post': 'u-channel', 'arrow': 'right', 'views': [2192], 'area': 'signals'},
  {'type': 'road-sign', 'sign': 'do-not-enter', 'x': -50.6, 'z': 1732.6, 'heading': 3.1416, 'post': 'u-channel', 'views': [1129], 'area': 'signals'},
  {'type': 'road-sign', 'sign': 'route-us', 'x': 216.8, 'z': 2846.5, 'heading': 3.1416, 'post': 'wood', 'route': '65', 'plaque': 'NORTH', 'views': [2072], 'area': 'signals'},
  {'type': 'road-sign', 'sign': 'route-us', 'x': -208.8, 'z': 3814.8, 'heading': -1.5708, 'post': 'u-channel', 'route': '36', 'plaque': 'BUSINESS', 'views': [1528], 'area': 'signals'},
];
const SIGNAL_PLANS = [
  {'junction': 874, 'name': 'S Washington St & Ryan Ln / South St', 'kind': 'mast-arm', 'views': [2065, 2069, 2071, 2067], 'arms': [{'x': 219.6, 'z': 2974.7, 'face': 3.1416, 'reach': 9.0, 'heads': 2}, {'x': 219.6, 'z': 2984.9, 'face': -1.5708, 'reach': 6.0, 'heads': 1}, {'x': 196.0, 'z': 2988.5, 'face': 0.0, 'reach': 9.0, 'heads': 1}, {'x': 198.0, 'z': 2973.0, 'face': 1.5708, 'reach': 6.0, 'heads': 1}]},
  {'junction': 781, 'name': 'N Washington St & Polk St', 'kind': 'mast-arm', 'views': [1103, 1101, 2192], 'group': 'washington-downtown', 'arms': [{'x': 157.7, 'z': 1341.7, 'face': 3.1416, 'reach': 9.0, 'heads': 2}, {'x': 158.2, 'z': 1353.4, 'face': -1.5708, 'reach': 9.0, 'heads': 2}, {'x': 136.1, 'z': 1352.2, 'face': 0.0, 'reach': 9.0, 'heads': 2}]},
  {'junction': 780, 'name': 'N Washington St & Calhoun St', 'kind': 'mast-arm', 'views': [1117], 'group': 'washington-downtown', 'arms': [{'x': 158.5, 'z': 1542.1, 'face': 3.1416, 'reach': 9.0, 'heads': 2}, {'x': 136.9, 'z': 1553.8, 'face': 0.0, 'reach': 9.0, 'heads': 2}, {'x': 136.9, 'z': 1541.5, 'face': 1.5708, 'reach': 6.0, 'heads': 1}]},
  // SE and SW bases clear the mapped ramps, the SW one behind the wider Webster Street. The longer arm keeps the Webster lamp above the same lane (views 2176 and 1122).
  {'junction': 726, 'name': 'N Washington St & Webster St', 'kind': 'mast-arm', 'views': [2176, 1122], 'group': 'washington-downtown', 'arms': [{'x': 159.5, 'z': 1638.9, 'face': 3.1416, 'reach': 9.0, 'heads': 2}, {'x': 160.0, 'z': 1652.6, 'face': -1.5708, 'reach': 7.78, 'heads': 1}, {'x': 137.9, 'z': 1653.2, 'face': 0.0, 'reach': 9.0, 'heads': 2}, {'x': 137.5, 'z': 1636.5, 'face': 1.5708, 'reach': 5.0, 'heads': 1}]},
  {'junction': 773, 'name': 'N Washington St & Jackson St', 'kind': 'mast-arm', 'views': [1129, 1130], 'group': 'washington-downtown', 'arms': [{'x': 159.4, 'z': 1731.3, 'face': 3.1416, 'reach': 9.0, 'heads': 2}, {'x': 159.4, 'z': 1747.8, 'face': -1.5708, 'reach': 7.1, 'heads': 1}, {'x': 137.8, 'z': 1748.2, 'face': 0.0, 'reach': 9.0, 'heads': 2}, {'x': 137.8, 'z': 1735.0, 'face': 1.5708, 'reach': 7.2, 'heads': 1}]},
  {'junction': 1024, 'name': 'N Washington St & 3rd St', 'kind': 'mast-arm', 'views': [1346, 1339, 1303, 1342], 'arms': [{'x': 161.2, 'z': 2150.1, 'face': 3.1416, 'reach': 9.0, 'heads': 2}, {'x': 161.2, 'z': 2160.9, 'face': -1.5708, 'reach': 6.0, 'heads': 1}, {'x': 137.5, 'z': 2163.5, 'face': 0.0, 'reach': 11.0, 'heads': 3}, {'x': 139.6, 'z': 2150.1, 'face': 1.5708, 'reach': 6.0, 'heads': 1}]},
  {'junction': 1127, 'name': 'S Washington St & US 36 Business / W Old Hwy 36', 'kind': 'mast-arm', 'views': [1782, 1776], 'arms': [{'x': 227.6, 'z': 3791.1, 'face': 3.1416, 'reach': 14.0, 'heads': 4}, {'x': 227.6, 'z': 3791.1, 'face': -1.5708, 'reach': 6.0, 'heads': 1}, {'x': 206.0, 'z': 3780.6, 'face': 1.5708, 'reach': 6.0, 'heads': 1}]},
  {'junction': 377, 'name': 'MO 190 & Hornet Rd', 'kind': 'span-wire', 'views': [122, 472, 581], 'span': {'a': [-113.8, -1098.7], 'b': [-139.6, -1134.5], 'height': 8.4, 'sag': 0.9}, 'arms': [{'x': -113.8, 'z': -1098.7, 'face': 2.973, 'hang': [[-123.67, -1112.4], [-125.08, -1114.35]], 'mount': 'span', 'wire': 7.53}, {'x': -139.57, 'z': -1134.5, 'face': -0.0487, 'hang': [[-127.88, -1118.23], [-129.28, -1120.18]], 'mount': 'span', 'wire': 7.52}, {'x': -139.54, 'z': -1134.5, 'face': 1.5491, 'hang': [[-127.3, -1117.43], [-128.7, -1119.37]], 'mount': 'span', 'wire': 7.51}, {'x': -113.71, 'z': -1098.7, 'face': -1.5912, 'hang': [[-124.7, -1113.82], [-126.1, -1115.77]], 'mount': 'span', 'wire': 7.51}]},
  // Three masts on the points of the median. Their arms reach out to the driver's right: a negative reach.
  {'junction': 171, 'name': 'N Washington St & Park Ln, northbound', 'kind': 'mast-arm', 'strict': true, 'views': [6054, 6055], 'arms': [{'x': 254.2, 'z': 303.2, 'face': 1.5708, 'reach': -8.0, 'heads': 1, 'street': 'Washington St'}, {'x': 255.7, 'z': 279.3, 'face': 3.1416, 'reach': -9.0, 'heads': 2, 'street': 'Park Ln'}]},
  {'junction': 211, 'name': 'N Washington St & Park Ln, southbound', 'kind': 'mast-arm', 'strict': true, 'views': [6055], 'arms': [{'x': 245.2, 'z': 315.4, 'face': 0.0, 'reach': -7.5, 'heads': 2, 'street': 'Park Ln'}]},
];
// END ROUND-2 SURVEY DATA

// Road signs fitted in round 2 by hand (MUTCD panels, road-signs.js).
const SIGNS = [
  // Separate white posts carry the smaller no-parking panels beneath the
  // speed limits. The westbound pair is just east of the streetlight.
  { type: 'road-sign', sign: 'speed-limit', mph: 25, also: [{ sign: 'no-parking' }], post: 'wood',
    x: 742.42, z: 1991.54, heading: -Math.PI / 2, base: 1.42, views: [3087, 3095] },
  { type: 'road-sign', sign: 'speed-limit', mph: 25, also: [{ sign: 'no-parking' }], post: 'wood',
    x: 775.13, z: 1981.93, heading: Math.PI / 2, base: 1.42, views: [3092, 3102] },
  { type: 'road-sign', sign: 'two-direction-arrow', post: 'pole', x: 903.86, z: 1980.46,
    heading: Math.PI, base: 1.72, offset: .04, views: [3113, 3115] },
  // Hill yields to Wise in both directions. The cross-traffic plaque at the
  // Herriman T shares the generated name post, just east of the conduit pole.
  { type: 'road-sign', sign: 'yield', x: 591.02, z: 2067.32, heading: Math.PI,
    post: 'u-channel', base: 1.54, views: [671, 3066, 3072] },
  { type: 'road-sign', sign: 'yield', x: 581.88, z: 2055.67, heading: 0,
    post: 'u-channel', base: 1.54, views: [3067, 3068] },
  { type: 'road-sign', sign: 'plaque', text: ['CROSS TRAFFIC', '←   →'],
    x: 581.65, z: 1986.65, heading: Math.PI, post: 'pole', base: 1.51, offset: .04, views: [3076, 3079] },
  // Eastbound Third. Both panels read 25 mph, including the one beyond
  // the red pickup's driveway, opposite the westbound pole-mounted sign.
  { type: 'road-sign', sign: 'speed-limit', mph: 25, x: 956.9, z: 2150.65, heading: -Math.PI / 2,
    post: 'u-channel', views: [3020, 3027] },
  { type: 'road-sign', sign: 'speed-limit', mph: 25, x: 665.1, z: 2153.5, heading: -Math.PI / 2,
    post: 'u-channel', views: [3062] },
  { type: 'road-sign', sign: 'no-parking', x: 813.4, z: 2195.24, heading: Math.PI,
    post: 'u-channel', views: [3033, 3035] },
  { type: 'road-sign', sign: 'dead-end', x: 829.65, z: 2241.95, heading: -Math.PI / 2,
    post: 'u-channel', views: [3038, 3040] },
  { type: 'road-sign', sign: 'dead-end', x: 615.6, z: 2250.5, heading: 0,
    post: 'u-channel', views: [3052, 3060] },
  // Both westbound signs are bolted to the photographed north-side transformers.
  { type: 'road-sign', sign: 'railroad-advance', x: 1158, z: 2132.5, heading: Math.PI / 2,
    post: 'pole', base: 1.73, views: [2964, 3002] },
  { type: 'road-sign', sign: 'speed-limit', mph: 25, x: 946.4, z: 2137.6, heading: Math.PI / 2,
    post: 'pole', base: 2.13, views: [3017] },
  // Cherry St & W 3rd: CHILDREN AT PLAY diamond on the corner transformer pole, for southbound Cherry.
  { type: 'road-sign', sign: 'children-at-play', x: 43.5, z: 2084.2, heading: Math.PI, post: 'pole', views: [1314, 1316, 1317] },
  // Locust St north of Polk: NO PARKING ANY TIME on its own U-channel post, for northbound Locust.
  { type: 'road-sign', sign: 'no-parking', x: 238.0, z: 1304.8, heading: 0, post: 'u-channel', views: [2196, 2198] },
  // 10th St & Trenton: SCHOOL SPEED LIMIT 20 7:30-4:30 beside the corner pole, for southbound Trenton.
  { type: 'road-sign', sign: 'school-speed', mph: 20, text: ['7:30 AM', '4:30 PM'], x: 493.7, z: 1114.5, heading: 0,
    post: 'u-channel', views: [2340, 2345] },
  // Broadway & Polk, SW corner south of the stop: Missouri supplemental Route V marker over a left
  // arrow (range from the 24 in panel's width in 2566, facing as the ONE WAY on the corner post).
  { type: 'road-sign', sign: 'route-mo', route: 'V', also: [{ sign: 'arrow-plaque', arrow: 'left' }], x: 915.3, z: 1349.8,
    heading: 0.35, post: 'u-channel', views: [2566] },
];

const NEAR = 2.5;

function existingPoles(course) {
  const poles = [];
  for (const road of course.roads ?? []) {
    const points = road?.utilityPoles;
    if (!Array.isArray(points)) continue;
    points.forEach(([x, z], i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      poles.push({ x, z, heading: Math.atan2(b[0] - a[0], a[1] - b[1]) });
    });
  }
  for (const prop of course.surveyedStreetProps ?? []) if (prop?.type === 'pole' || prop?.type === 'steel-pole') poles.push(prop);
  return poles;
}

const nearest = (list, x, z, within) => {
  let best = null, d = within;
  for (const item of list) {
    const e = Math.hypot(item.x - x, item.z - z);
    if (e < d) { best = item; d = e; }
  }
  return best;
};

function fixtureId(type, x, z, sign) {
  return `ss:${type}${sign ? '-' + sign : ''}:${x.toFixed(1)},${z.toFixed(1)}`;
}

// A pole entry is [x, z, ...extras]: a string detail ('service loops' and 'transformers' are drawn),
// an arm bearing for a cobra head (a number, or { arm }), and { bare } for a pole with no wires.
function poleEntry([x, z, ...extras]) {
  const entry = { x, z, detail: null, arm: null, bare: false };
  for (const e of extras) {
    if (typeof e === 'string') entry.detail = e;
    else if (typeof e === 'number') entry.arm = e;
    else if (e && typeof e === 'object') {
      if (e.arm != null) entry.arm = e.arm;
      if (e.bare) entry.bare = true;
      // Capture both keys before moving the footing. The survey ID loses
      // the second decimal needed for damage and restoration.
      if (e.verge) {
        entry.ids = { id: fixtureId('pole', x, z), legacyDamageId: `pole:${x.toFixed(2)},${z.toFixed(2)}` };
        [entry.x, entry.z] = e.verge;
      }
    }
  }
  return entry;
}

function planRun(run, poles, out) {
  // Lay a `to`-only run out backwards so the existing pole anchors the first span.
  const points = (!run.from && run.to ? [...run.poles].reverse() : run.poles).map(poleEntry);
  const anchor = run.from ?? run.to;
  // A branch can leave a pole placed by an earlier run in the same survey.
  let previous = anchor ? nearest(poles, anchor[0], anchor[1], 1.5)
    ?? nearest(out.filter(p => p.type === 'pole'), anchor[0], anchor[1], 1.5) : null;
  for (const [i, { x, z, detail, arm, bare, ids }] of points.entries()) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const heading = Math.atan2(b.x - a.x, a.z - b.z);
    const existing = nearest(poles, x, z, NEAR);
    if (existing) {
      previous = existing;
      continue;
    }
    // Wire back to the previous pole item itself where there is one (falling poles follow `prev`).
    const prev = bare ? null : previous?.type === 'pole' ? previous
      : previous ? { x: previous.x, z: previous.z, heading: previous.heading } : null;
    const pole = { type: 'pole', x, z, heading, prev, source: SOURCE, street: run.street, views: run.views };
    if (ids) Object.assign(pole, ids);
    if (detail === 'service loops' || detail === 'transformers') pole.detail = detail;
    if (detail === 'transformers') pole.transformer = 1;
    out.push(pole);
    if (arm != null) out.push({ type: 'light', x, z, heading: arm, mount: 'pole', source: SOURCE, views: run.views });
    previous = bare ? null : pole;
  }
}

// Steel sub-transmission structures, each wired to the one before it in its run.
function planSteel(run, poles, out) {
  let prev = null;
  for (const [i, pole] of run.poles.entries()) {
    const a = run.poles[Math.max(0, i - 1)], b = run.poles[Math.min(run.poles.length - 1, i + 1)];
    const existing = nearest(poles.filter(p => p.type === 'steel-pole'), pole.x, pole.z, NEAR);
    if (existing) {
      prev = existing;
      continue;
    }
    const item = { type: 'steel-pole', ...pole, heading: Math.atan2(b.x - a.x, a.z - b.z), prev,
      source: SOURCE, street: run.street, views: run.views };
    out.push(item);
    prev = item;
  }
}

const SAME = { 'stop-fixture': ['stop', 'stop-fixture'], 'road-sign': ['road-sign'] };

/** Keep survey IDs stable across verge corrections, including any duplicate suffix. */
function stamp(items) {
  const seen = new Map();
  for (const it of items) {
    const base = it.id ?? fixtureId(it.type, it.x, it.z, it.sign);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    it.id = n ? `${base}#${n}` : base;
  }
  return items;
}

export function streetscapeFixtures(course) {
  const out = [];
  const poles = existingPoles(course);
  for (const run of STEEL_RUNS) planSteel(run, poles, out);
  poles.push(...out);
  for (const run of [...POLE_RUNS, ...ROUND2_POLE_RUNS]) planRun(run, poles, out);
  const others = [...(course.surveyedStreetProps ?? []), ...out];
  const standing = [...poles, ...out.filter(p => p.type === 'pole')];
  for (const { views, ...prop } of [...PROPS, ...ROUND2_PROPS, ...SIGNS]) {
    const kinds = SAME[prop.type] ?? [prop.type];
    const same = others.filter(p => kinds.includes(p?.type) && (prop.type !== 'road-sign' || p.sign === prop.sign));
    if (nearest(same, prop.x, prop.z, prop.type === 'road-sign' || prop.type === 'surveyed-yard' ? 0.5 : NEAR)) continue;
    const item = { ...prop, source: SOURCE, views };
    // A cobra head fitted at a pole is bracketed to it rather than standing on its own shaft.
    if (item.type === 'light' && !item.mount && nearest(standing, item.x, item.z, 0.6)) item.mount = 'pole';
    out.push(item);
    others.push(item);
  }
  return stamp(out);
}

/** Traffic-signal plans keyed by junction: surveyed pole positions, arm reach and head counts. */
export function streetscapeSignalPlans() {
  return Object.fromEntries(SIGNAL_PLANS.map(plan => [plan.junction, plan]));
}

/**
 * The signals for traffic.js (Traffic options.signals): a drop-in for the list roam.js builds from
 * course.signals. Junctions of one timing group (downtown Washington St: Polk, Calhoun, Webster,
 * Jackson) share a cycle offset and run Washington Street (their widest approach) on phase 0, so
 * its greens come up together the length of downtown.
 */
export function trafficSignalList(course) {
  const plans = course.signalPlans ?? {};
  const roads = course.roads ?? [];
  return (course.signals ?? []).flatMap(junction => {
    const at = course.junctions?.[junction];
    if (!at) return [];
    const signal = { x: at[0], z: at[1], junction };
    const group = plans[junction]?.group;
    if (!group) return [signal];
    const touching = roads.flatMap((road, segment) => road.a === junction || road.b === junction ? [{ road, segment }] : []);
    const widest = Math.max(...touching.map(t => t.road.width ?? 0));
    signal.group = group;
    signal.approaches = touching.map(({ road, segment }) => ({ segment, dir: road.b === junction ? 1 : -1,
      axis: (road.width ?? 0) >= widest ? 0 : 1 }));
    return [signal];
  });
}

export const streetscapeFixturesPass = {
  name: 'Street signs, hydrants, poles, mailboxes and other right-of-way fixtures',
  fit(b) { return b; },
  finish(course) {
    if (!course || (course.surveyedStreetProps ?? []).some(p => p?.source === SOURCE)) return;
    const fixtures = streetscapeFixtures(course);
    if (fixtures.length) course.surveyedStreetProps = [...(course.surveyedStreetProps ?? []), ...fixtures];
    // Signalised junctions confirmed in the photos (mast arms on Washington St), and their plans.
    const plans = streetscapeSignalPlans();
    const known = new Set(course.signals ?? []);
    const added = SIGNAL_PLANS.map(p => p.junction).filter(j => !known.has(j) && course.junctions?.[j]);
    if (added.length) course.signals = [...(course.signals ?? []), ...added];
    course.signalPlans = { ...(course.signalPlans ?? {}), ...plans };
    applyStreetPhotos(course);
  },
};
