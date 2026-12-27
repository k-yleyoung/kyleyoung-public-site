// Streets whose line on the road map lies more than a metre beside the real one. Measured on 22 December 2026 on the public
// orthophotos (3 px/m), which agree with the laser scan of the ground to within 0.7 m: both edges of the paving, every ten
// metres, the median of the readings within 60 m. Coordinates only, no picture data.
//
// `across` is the axis the street moves along ('x' for a street that runs north and south, + is east; 'z' for one that runs
// east and west, + is south), `near` where the street lies on that axis (left out when its number is nowhere else;
// `within` how far from there the row holds, 45 m by default), `shift` how far it moves: [place along the street, metres].
// Between two places the shift is in proportion. North Washington Street is measured on its two yellow lines, every 25 m;
// its lanes and shoulders (street-lanes.js, side-paving.js) are counted from the drawn middle and come along.
import { SURFACE, groundCopy } from './config.js';
import { ALLEY_SURVEY, DRIVE_PATHS } from './alley-lines.js';
import { NOT_STREETS } from './drive-direction.js';

export const LINE_SURVEY = Object.freeze([
  { street: 'North Washington Street', ids: [550181770], across: 'x', shift: [[-1839, 0], [-1796, -1.0], [-1760, -1.6], [-1690, -2.3], [-1600, -2.8], [-1400, -2.6], [-1215, -3.2], [-1160, -3.3], [-1095, -1.8], [-1065, -1.2], [-1000, -1.5],
    [-940, -1.0], [-880, -1.0], [-830, -1.4], [-790, -2.3], [-741, -3.2], [-700, -3.6], [-660, -3.6], [-616, -2.6], [-580, -2.0], [-541, -1.3], [-450, -0.9], [-400, -0.7], [-341, -1.4], [-266, -2.0], [-216, -2.4], [-141, -2.7], [-90, -2.5], [-16, -3.0], [49, -3.2], [110, 0]] },
  { street: 'the southbound half of the one-way pair', ids: [550181767], across: 'x', shift: [[0, 0], [48, -2.6], [74, -2.6], [112, -1.8], [174, -1.2], [224, -0.9], [274, -1.0], [315, -1.6], [349, -1.2], [374, -0.4], [400, 0]] },
  { street: 'the northbound half', ids: [550181766], across: 'x', shift: [[0, 0], [48, -2.6], [112, -2.2], [124, -1.2], [140, -0.3], [162, 0], [187, -1.0], [211, -2.0], [262, -2.8], [283, -2.6], [324, -1.6], [361, -0.4], [385, 0]] },
  { street: 'Litton Road', ids: [18569863, 845498163], across: 'x', near: 1306, shift: [[-2764, 0], [-2704, -3.5], [-2459, -3.2], [-2052, -4.0], [-1971, -2.8], [-1808, -2.7], [-1727, -3.5], [-1564, -3.5], [-1482, -2.9], [-1319, -3.9], [-1238, -2.8], [-994, -2.5], [-912, -3.8], [-831, -2.5], [-668, -3.2], [-587, -2.2], [-527, 0]] },
  { street: 'Grandview Avenue', ids: [550186385], across: 'x', near: -1291, shift: [[1336, 0], [1396, -2.4], [1480, -2.6], [1563, -2.2], [1623, 0]] },
  { street: '3rd Street', ids: [845498153], across: 'z', near: 2174, shift: [[-811, 0], [-751, -1.1], [-666, -2.3], [-580, -2.6], [-408, -1.2], [-380, -1.0]] },
  { street: 'unnamed', ids: [18568224], across: 'x', near: -1318, shift: [[-952, 0], [-892, -1.8], [-731, -1.8], [-490, -2.2], [-409, -1.9], [-349, 0]] },
  { street: 'unnamed', ids: [18568224], across: 'x', near: -1106, shift: [[-181, 0], [-121, -1.6], [14, -2.0], [72, -1.8], [97, 0]] },
  { street: 'South Mitchell Avenue', ids: [550185228], across: 'x', near: 1337, shift: [[2498, 0], [2558, -1.1], [2717, -1.2], [2777, 0]] },
  { street: 'South Mitchell Avenue', ids: [550185228], across: 'x', near: 1341, shift: [[2871, 0], [2931, -1.4], [3008, -1.7], [3068, 0]] },
  { street: 'South Mitchell Avenue', ids: [550185228], across: 'x', near: 1352, shift: [[3428, 0], [3488, -1.2], [3579, -2.2], [3671, -1.9], [3731, 0]] },
  { street: 'Springhill Street', ids: [18569551], across: 'z', near: 1172, shift: [[-360, 0], [-318, 2.5], [-288, 2.5], [-219, 2.3], [-149, 1.5], [-89, 0]] },
  { street: 'Park Lane', ids: [18570342], across: 'z', near: 182, shift: [[620, 0], [700, 1.0], [760, 1.4], [817, 2.0], [838, 0]] },
  { street: 'Industrial Road', ids: [18570535], across: 'x', near: 1013, shift: [[2912, 0], [2972, -2.2], [3196, -1.4], [3266, -1.5], [3291, 0]] },
  { street: 'Industrial Road', ids: [18570535], across: 'x', near: 1014, shift: [[3463, 0], [3523, -1.6], [3603, -1.8], [3663, 0]] },
  { street: 'Liv 238', ids: [18569142], across: 'z', near: 2960, shift: [[1291, 0], [1351, -3.0], [1416, -2.8], [1476, 0]] },
  { street: 'MO 190', ids: [18570528], across: 'z', near: -1106, shift: [[-927, 0], [-867, 1.8], [-699, 0.8], [-615, 1.8], [-202, 1.8], [-172, 0]] },
  { street: '3rd Street', ids: [18570664, 845498153], across: 'z', near: 2182, shift: [[-1380, 0], [-1320, 2.4], [-1250, 3.4], [-1200, 2.9], [-1125, 1.8], [-1060, 0.9], [-1010, 0.8], [-967, 0]] },
  { street: 'Ryan Lane', ids: [18569284], across: 'z', near: 2972, shift: [[294, 0], [354, -1.7], [534, -1.7], [559, 0]] },
  { street: 'Clay Street', ids: [199051756], across: 'z', near: 1861, shift: [[-1298, 0], [-1273, 1.8], [-1151, 1.4], [-1091, 0]] },
  { street: 'Clay Street', ids: [199051756], across: 'z', near: 1844, shift: [[-885, 0], [-825, 1.0], [-765, 1.4], [-557, 1.5], [-497, 0]] },
  { street: 'Clay Street', ids: [199051756], across: 'z', near: 1839, shift: [[439, 0], [474, 1.2], [550, 1.2], [620, 0.5], [700, 0], [780, 0.9], [850, 1.4], [974, 1.4], [1020, 0]] },
  { street: 'Liv 228', ids: [18570227], across: 'z', near: -2681, shift: [[-662, 0], [-602, 0.7], [-477, 1.5], [-397, 1.5], [-317, 2.0], [-237, 1.3], [-77, 1.1], [83, 1.8], [143, 0]] },
  { street: 'Liv 228', ids: [18570227], across: 'z', near: -2700, shift: [[616, 0], [676, 1.0], [972, 1.2], [1046, 0.5], [1106, 0]] },
  { street: 'Fairchild Street', ids: [18569484], across: 'x', near: -497, shift: [[301, 0], [361, -1.4], [426, -1.5], [491, -2.2], [551, 0]] },
  { street: 'Boyd Street', ids: [18569263], across: 'x', near: -585, shift: [[181, 0], [241, -0.8], [420, -1.0], [500, -0.6], [530, 0]] },
  { street: 'East Jackson Street', ids: [18570390], across: 'z', near: 1738, shift: [[1223, 0], [1283, 1.3], [1377, 1.3], [1470, 1.8], [1530, 0]] },
  { street: 'West Polk Street', ids: [550186375], across: 'z', near: 1342, shift: [[400, 0], [480, -1.0], [600, -1.0], [700, -1.2], [825, -1.2], [860, -0.8], [905, 0]] },
  { street: 'Hickory Street', ids: [18570025], across: 'x', near: -130, shift: [[2125, 0], [2185, -0.4], [2351, -1.6], [2517, -2.0], [2600, -1.2], [2660, 0]] },
  { street: 'McNally Street', ids: [18570113], across: 'x', near: -229, shift: [[943, 0], [1003, 1.2], [1107, 1.5], [1132, 0]] },
  { street: 'Jameson Street', ids: [18569348], across: 'z', near: 2859, shift: [[-361, 0], [-301, 1.7], [-232, 1.7], [-164, 1.2], [-104, 0]] },
  { street: 'Jameson Street', ids: [18569348], across: 'z', near: 2856, shift: [[-88, 0], [-28, 1.3], [87, 1.3], [147, 0]] },
  { street: 'Locust Street', ids: [18568646], across: 'x', near: 244, shift: [[536, 0], [596, -1.5], [801, -1.1], [935, -0.6], [985, -1.2], [1300, -1.2], [1345, -0.3], [1400, 0]] },
  { street: 'Burnam Road', ids: [18569503], across: 'x', near: 541, shift: [[403, 0], [443, -1.2], [740, -1.2], [891, -1.7], [947, -1.2], [1007, 0]] },
  { street: 'Miller Street', ids: [18570006], across: 'x', near: -546, shift: [[975, 0], [1030, -1.1], [1155, -1.1], [1222, 0]] },
  { street: 'Broadway Street', ids: [550186376, 550186579], across: 'x', near: 924, shift: [[1297, 0], [1337, 1.5], [1384, 2.1], [1506, 0.8], [1566, 0]] },
  { street: 'Linn Street', ids: [18570197], across: 'x', near: 1377, shift: [[1684, 0], [1744, -1.5], [1861, -1.2], [1921, 0]] },
  { street: 'West Blackfoot Drive', ids: [18568282], across: 'z', near: -2446, shift: [[1077, 0], [1137, 0.7], [1213, 1.3], [1289, 1.3], [1349, 0]] },
  { street: 'Harvest Drive', ids: [1252109992], across: 'x', near: 772, shift: [[-1719, 0], [-1659, -2.4], [-1577, -2.7], [-1517, 0]] },
  { street: 'Polk Street', ids: [550186383], across: 'z', near: 1422, shift: [[-2656, 0], [-2596, 1.8], [-2520, 1.0], [-2444, 1.0], [-2388, 1.7], [-2328, 0]] },
  { street: 'Polk Street', ids: [550186383], across: 'z', near: 1381, shift: [[-1542, 0], [-1482, 0.7], [-1410, 1.2], [-1353, 1.2], [-1293, 0]] },
  { street: 'Easton Street', ids: [18568197], across: 'x', near: 597, shift: [[1340, 0], [1400, -1.2], [1609, -1.5], [1669, 0]] },
  { street: 'Peacher Street', ids: [18569482], across: 'x', near: -1185, shift: [[1708, 0], [1768, -1.5], [1823, -1.5], [1863, 0]] },
  { street: 'Liv 2512', ids: [388950801], across: 'z', near: 1697, shift: [[3877, 0], [3937, -1.1], [4181, -1.8], [4263, -1.2], [4323, 0]] },
  { street: 'Liv 230', ids: [18568967], across: 'z', near: -1085, shift: [[926, 0], [986, 1.3], [1164, 1.3], [1253, 1.7], [1313, 0]] },
  { street: 'Violet Street', ids: [18569807], across: 'z', near: 2683, shift: [[524, 0], [584, 1.0], [731, 1.7], [804, 1.3], [864, 0]] },
  { street: 'Herriman Street', ids: [18569417, 18569418], across: 'z', near: 1985, shift: [[400, 0], [430, 1.0], [460, 1.4], [484, 1.5], [500, 1.0], [517, 1.8], [601, 1.7], [690, 1.5], [758, 1.0], [829, 1.5], [963, 1.5], [1023, 0]] },
  { street: 'Waples Street', ids: [18570380], across: 'z', near: 2657, shift: [[300, 0], [360, 1.7], [444, 0.8], [504, 0]] },
  { street: 'Jackson Street', ids: [199073874], across: 'z', near: 1741, shift: [[-439, 0], [-379, 1.8], [-274, 1.6], [-214, 0]] },
  { street: 'Bryan Street', ids: [18570162, 1177420893], across: 'z', near: 1259, shift: [[-8, 0], [52, 1.0], [223, 1.5], [283, 0]] },
  { street: 'Wilson Street', ids: [18570191], across: 'x', near: -273, shift: [[1817, 0], [1877, -1.5], [1902, -1.5], [1962, 0]] },
  { street: 'Jackson Street', ids: [845498160], across: 'z', near: 1766, shift: [[-1140, 0], [-1080, 1.7], [-1040, 1.7], [-990, 0]] },
  { street: 'Jackson Street', ids: [845498159], across: 'z', near: 1742, shift: [[769, 0], [829, -1.2], [910, -1.3], [970, 0]] },
  { street: 'East Herriman Street', ids: [18570546, 1177421286], across: 'z', near: 1984, shift: [[1133, 0], [1193, 0.8], [1272, 1.5], [1332, 0]] },
  { street: 'Milwaukee Street', ids: [18569666], across: 'z', near: 2327, shift: [[1195, 0], [1255, 1.4], [1315, 1.4], [1375, 0]] },
  { street: 'West Calhoun Street', ids: [550186379], across: 'z', near: 1547, shift: [[653, 0], [713, 1.2], [830, 1.2], [890, 0]] },
  { street: 'Webster Street', ids: [18570240], across: 'z', near: 1682, shift: [[-1566, 0], [-1506, 1.2], [-1442, 1.4], [-1417, 0]] },
  { street: 'Deringer Drive', ids: [18570081], across: 'x', near: -664, shift: [[282, 0], [342, -1.0], [534, -1.1], [594, 0]] },
  // Side streets that ran into a house on the map (all of them are narrower than drawn as well, street-widths.js).
  { street: 'Monroe Street', ids: [18569999], across: 'x', near: -131, shift: [[1630, 0], [1644, -1.4], [1655, -1.7], [1727, -1.7], [1742, -0.9], [1752, -0.6], [1935, -0.6], [1950, 0]] },
  { street: 'Liberia Street', ids: [18569335], across: 'x', near: 468, shift: [[2440, 0], [2460, -1.6], [2475, -1.7], [2525, -1.7], [2545, 0.5], [2640, 0.9], [2668, 0]] },
  { street: 'Martin Street', ids: [18570257], across: 'x', near: 671, shift: [[2130, 0], [2150, -1.4], [2160, -1.6], [2243, -1.6], [2260, 0]] },
  { street: 'Slack Street and 1st Street', ids: [18569919, 18569733], across: 'z', near: 2286, shift: [[534, 0], [545, 0.8], [623, 1.0], [700, 1.9], [745, 2.0], [800, 1.6], [820, 0]] },
  { street: 'Webster Street', ids: [18570239], across: 'z', near: 1662, shift: [[-1181, 0], [-1165, -0.6], [-1140, -0.6], [-1100, 0]] },
  { street: 'Miller Street', ids: [18570004], across: 'x', near: -504, shift: [[1225, 0], [1243, -0.7], [1282, -0.7], [1300, 0]] },
  { street: 'Baptist Home Lane', ids: [740632832], across: 'x', near: 660, within: 22, shift: [[-1421, 0], [-1411, -2.6], [-1300, -2.4], [-1288, 0]] },
  // Found with a second reading, on 22 December: slanting streets and blocks with few clear edges. Aerial and scan agree.
  { street: 'Old Highway 190', ids: [18569633], across: 'x', shift: [[530, 0], [580, -1.0], [655, -1.1], [675, -1.4], [690, -1.8], [745, -1.8], [756, -1.5]] },
  { street: 'Curtis Street', ids: [18570053], across: 'z', near: 2758, shift: [[324, 0], [384, 1.5], [540, 1.5], [600, 0]] },
  { street: 'Dorney Drive', ids: [845498167], across: 'z', near: 540, shift: [[-670, 1.8], [-640, 1.7], [-610, 1.3], [-560, 0.6], [-520, 0]] },
  { street: 'Paul Street', ids: [18570116], across: 'x', near: 1220, shift: [[1800, 0], [1860, 1.1], [1960, 1.3], [1990, 1.3]] },
  { street: '1st Street', ids: [18569735], across: 'z', near: 2337, shift: [[-40, 0], [10, 1.7], [90, 1.5], [150, 0]] },
  { street: 'Forest Drive', ids: [18570069], across: 'x', near: -246, shift: [[765, 0], [781, -1.4], [850, -1.3], [915, -1.0], [950, 0]] },
  { street: 'unnamed', ids: [18568228], across: 'x', near: 5664, shift: [[3510, 0], [3530, 1.3], [3552, 1.3], [3575, 0]] },
  // Found with a reading of every street in the scan, on 27 December, and looked at one by one on the aerial.
  { street: 'Hillcrest Street', ids: [18568160], across: 'x', near: -1078, shift: [[2060, -1.5], [2084, -1.5], [2168, -1.7], [2228, 0]] },
  { street: '10th Street', ids: [18568184], across: 'z', near: 1117, shift: [[549, 0], [609, 1.5], [849, 1.5], [902, 1.2], [962, 0]] },
  { street: '11th Street', ids: [18569025], across: 'z', near: 1010, shift: [[334, -1.7], [349, -1.7], [403, -1.1], [463, 0]] },
  { street: 'Liv 233', ids: [18569039], across: 'x', near: -2647, shift: [[1306, 0], [1366, -1.6], [1414, -2.1], [1474, 0]] },
  { street: 'Dowell Drive', ids: [18569088, 18569529], across: 'z', near: 817, shift: [[237, -1.2], [269, -1.2], [323, -1.2], [398, 0]] },
  { street: 'Wise Street', ids: [18569173], across: 'z', near: 2062, shift: [[633, 0], [693, -1.1], [753, -1.0], [813, 0]] },
  { street: 'Westview Avenue', ids: [18569174], across: 'x', near: -948, shift: [[1559, -1.1], [1579, -1.1], [1621, -1.1], [1681, 0]] },
  { street: 'Church Street', ids: [18569246], across: 'x', near: 298, shift: [[2512, 0], [2572, -1.2], [2620, -1.1], [2680, 0]] },
  { street: 'Ryan Lane', ids: [18569284], across: 'z', near: 2967, shift: [[827, 0], [887, -1.2], [995, -1.1], [1055, 0]] },
  { street: 'East Ryan Lane', ids: [315253669], across: 'z', shift: [[1150, 0.5], [1165, 0.9], [1270, 2.0], [1340, 3.0]] }, // 27 December
  { street: 'South Woodrow Street', ids: [18569305], across: 'x', near: -701, shift: [[2311, 0], [2371, -1.1], [2515, -1.1], [2535, -1.1]] },
  { street: 'Trenton Road', ids: [18569317, 845498162], across: 'z', near: 726, shift: [[1160, 0], [1220, -1.0], [1292, -1.2], [1352, 0]] },
  { street: 'Lakeview Drive', ids: [18569321], across: 'x', near: 948, shift: [[84, 0], [144, -1.6], [208, -1.2], [268, 0]] },
  { street: 'Commercial Street', ids: [18569382], across: 'x', near: 1210, shift: [[1437, -1.4], [1457, -1.4], [1529, -1.2], [1589, 0]] },
  { street: 'Cherry Street', ids: [18569507], across: 'x', near: 48, shift: [[1300, 0], [1360, -1.1], [1534, -1.2], [1594, 0]] },
  { street: 'Cherry Street', ids: [18569507], across: 'x', near: 50, shift: [[1693, 0], [1753, -1.3], [1825, -1.1], [1885, 0]] },
  { street: '15th Street', ids: [18569529], across: 'z', near: 729, shift: [[583, 0], [643, -1.5], [691, -1.6], [708, -1.6]] },
  { street: 'Graves Street', ids: [18569543], across: 'x', near: 95, shift: [[2565, -1.8], [2581, -1.8], [2629, -1.7], [2689, 0]] },
  { street: 'Oak Street', ids: [18569621], across: 'x', near: 808, shift: [[1016, 0], [1076, -1.2], [1160, -1.7], [1220, 0]] },
  { street: 'Old Highway 190', ids: [18569633], across: 'z', near: 461, shift: [[-932, 0], [-872, 1.1], [-840, 1.1], [-780, 0]] },
  { street: 'Elm Street', ids: [18569727], across: 'x', near: 354, shift: [[668, 1.6], [686, 1.6], [728, 1.2], [748, 1.2]] },
  { street: 'Elm Street', ids: [18569729], across: 'x', near: 339, shift: [[912, -1.1], [961, -1.1], [1021, -1.5], [1087, -1.3], [1147, 0]] },
  { street: 'Northwood Terrace', ids: [18569736], across: 'x', near: -1187, shift: [[1254, 0], [1314, -1.2], [1362, -1.6], [1382, -1.6]] },
  { street: 'Alexander Street', ids: [18569776], across: 'x', near: 1106, shift: [[970, 0], [1030, 1.1], [1071, 1.3], [1090, 1.3]] },
  { street: 'Milwaukee Avenue', ids: [18569789], across: 'x', near: 1630, shift: [[1430, 2.1], [1491, 2.1], [1569, 1.6], [1588, 1.6]] },
  { street: 'Monroe Street', ids: [18570000], across: 'x', near: -139, shift: [[1129, 0], [1189, -1.1], [1332, -1.4], [1358, -1.4]] },
  { street: 'Henry Street', ids: [18570024], across: 'x', near: 626, shift: [[2448, 0], [2508, -1.7], [2583, -1.1], [2643, 0]] },
  { street: 'Henry Street', ids: [18570024], across: 'x', near: 627, shift: [[2644, 0], [2699, 1.2], [2862, 1.1], [2922, 0]] },
  { street: 'Cowgill Street', ids: [18570054], across: 'x', near: -100, shift: [[3137, 0], [3197, -1.1], [3245, -1.2], [3305, 0]] },
  { street: 'Central Street', ids: [18570056], across: 'z', near: 846, shift: [[700, -1.0], [749, -1.0], [786, -1.2], [846, 0]] },
  { street: 'Park Avenue', ids: [18570076], across: 'z', near: 582, shift: [[320, 0], [380, -1.4], [428, -1.1], [446, -1.1]] },
  { street: 'McNally Street', ids: [18570113], across: 'x', near: -227, shift: [[1219, 0], [1279, -1.2], [1327, -1.9], [1359, -1.9]] },
  { street: 'Saint Louis Avenue', ids: [18570115], across: 'x', near: 1532, shift: [[1689, 0], [1749, 1.1], [1809, 1.1], [1869, 0]] },
  { street: 'Edgewood Drive', ids: [18570127], across: 'x', near: -713, shift: [[1097, 0], [1157, -1.1], [1225, -1.2], [1285, 0]] },
  { street: 'Chicago Avenue', ids: [18570137], across: 'x', near: 1426, shift: [[1433, -1.2], [1489, -1.2], [1573, -1.6], [1633, 0]] },
  { street: 'Atkins Drive', ids: [18570155], across: 'z', near: 829, shift: [[-440, 0], [-380, -1.0], [-332, -1.1], [-312, -1.1]] },
  { street: 'Wilson Street', ids: [18570191], across: 'x', near: -264, shift: [[2203, 0], [2263, -1.1], [2329, -1.4], [2389, 0]] },
  { street: 'Asher Street', ids: [18570261], across: 'x', near: 381, shift: [[2454, 2.5], [2469, 2.5], [2553, 1.6], [2613, 0]] },
  { street: 'Harvester Road', ids: [18570263], across: 'x', near: 932, shift: [[3611, 0], [3671, -1.9], [3713, -1.7], [3773, -1.7]] },
  { street: 'Vine Street', ids: [18570350], across: 'x', near: 435, shift: [[1600, 0], [1660, -0.7], [1700, -1.0], [1741.4, -1.4], [1755, -3.6], [1825, -3.6], [1838.9, -1.4], [1909, -1.1], [2020, -1.3], [2080, 0]] },
  { street: 'Vine Street', ids: [18570352], across: 'x', near: 448, shift: [[671, 1.3], [691, 1.3], [727, 1.2], [787, 0]] },
  { street: 'Montgomery Street', ids: [18570353], across: 'z', near: 1586, shift: [[1271, 0], [1331, 1.4], [1391, 1.0], [1571, 1.8], [1724, 1.4], [1739, 1.4]] },
  { street: 'Waples Street', ids: [18570381, 18570603], across: 'z', near: 2659, shift: [[-250, 0], [-155, -1.8], [-123, -1.7], [-101, -1.7]] },
  { street: 'Morningside Drive', ids: [18570415], across: 'x', near: 845, shift: [[178, -1.7], [192, -1.7], [228, -1.5], [288, 0]] },
  { street: 'Southwest Drive', ids: [18570417], across: 'x', near: -881, shift: [[2411, 0], [2471, 1.6], [2525, 1.2], [2551, 1.2]] },
  { street: 'Shagbark Drive', ids: [18570502], across: 'z', near: 3461, shift: [[2816, 0], [2846, -1.2], [2868, -1.2], [2944, 1.1], [2997, 1.1]] },
  { street: 'Mechanic Street', ids: [18570518], across: 'z', near: 1458, shift: [[551, 0], [611, 1.3], [679, 1.2], [698, 1.2]] },
  { street: 'Jennings Place', ids: [18570590, 18570589], across: 'z', near: 1954, shift: [[-1059, 0], [-999, 1.2], [-930, 1.2], [-880, 0]] },
  { street: '2nd Street', ids: [18570686], across: 'z', near: 2247, shift: [[-270, 1.9], [-250, 1.9], [-130, 1.0], [-70, 1.4], [-10, 1.0], [50, 2.2], [85, 2.0], [125, 1.3], [190, 1.3], [265, 2.0], [330, 1.4], [410, 1.5], [436, 1.5], [500, 0]] },
  { street: 'US 36 Business', ids: [142747266], across: 'z', near: 3773, shift: [[332, 0], [392, 1.8], [632, 2.4], [835, 1.0], [880, 1.3], [1050, 1.2], [1100, 0]] },
  { street: 'Samuel Street', ids: [199023550], across: 'x', near: -199, shift: [[3226, 0], [3286, -1.0], [3406, -1.7], [3465, -1.2], [3525, 0]] },
  { street: 'Walnut Street', ids: [199051757, 1367412634], across: 'x', near: -25, shift: [[449, 0], [507, 1.2], [538, 1.2], [598, 0]] },
  { street: 'Walnut Street', ids: [199051757], across: 'x', near: -47, shift: [[1031, 0], [1091, -1.4], [1157, -1.4], [1217, 0]] },
  { street: 'West 3rd Street', ids: [550185230], across: 'z', near: 2163, shift: [[-406, -1.1], [-350, -1.1], [-290, -1.5], [-250, -1.1], [-190, 0]] },
  { street: 'West 3rd Street', ids: [550185230], across: 'z', near: 2157, shift: [[5, 0], [65, -1.1], [112, -1.0], [172, 0]] },
  { street: 'Dickinson Street', ids: [550186373], across: 'x', near: -405, shift: [[1415, 0], [1475, -1.2], [1535, -1.2], [1595, 0]] },
  { street: 'West Calhoun Street', ids: [550186379], across: 'z', near: 1548, shift: [[292, 0], [352, 1.2], [399, 1.0], [459, 0]] },
  { street: 'West Calhoun Street', ids: [550186380], across: 'z', near: 1561, shift: [[-917, 0], [-857, 1.0], [-815, 1.2], [-755, 0]] },
  { street: 'West Calhoun Street', ids: [550186380], across: 'z', near: 1550, shift: [[-327, 0], [-267, 0.9], [-60, 1.0], [0, 0]] },
  { street: 'East Bridge Street', ids: [550186577], across: 'z', near: 1437, shift: [[1395, 0], [1455, 1.3], [1515, 1.3], [1575, 0]] },
  { street: 'Baptist Home Lane', ids: [740632832], across: 'z', near: -1379, shift: [[374, 1.2], [399, 1.2], [440, 1.0], [500, 0]] },
  { street: 'Samuel Street', ids: [845498155, 199023550], across: 'x', near: -203, shift: [[2749, 0], [2809, -1.1], [2869, -1.6], [2944, -1.2], [3004, 0]] },
  { street: 'Fair Street', ids: [845498168, 18569895], across: 'x', near: -318, shift: [[1129, 0], [1189, -1.2], [1225, -1.4], [1313, 0]] },
  { street: 'Walnut Street', ids: [1191834289, 199051757, 1191834288], across: 'x', near: -46, shift: [[1218, 0], [1290, -1.1], [1338, -1.0], [1396, 0]] },
  { street: 'Coach K Street', ids: [1177950230], across: 'x', near: 335, shift: [[-1985, 0], [-1945, -1.5], [-1925, -1.8], [-1884, -2.2], [-1815, -2.1], [-1790, 0]] },
]);

const elsewhere = ({ near, within = 45 }, c) => near !== undefined && Math.abs(c - near) > within; // another street, or part of it, with the same number
const FOOT = new Set(['footway', 'path', 'steps', 'cycleway']);

function shiftAt(rows, x, z) {
  for (const row of rows) {
    const { across, shift } = row, [t, c] = across === 'x' ? [z, x] : [x, z];
    if (elsewhere(row, c) || t <= shift[0][0] || t >= shift.at(-1)[0]) continue;
    const i = shift.findIndex(([at]) => at >= t), [a, p] = shift[i - 1], [b, q] = shift[i], d = p + (q - p) * (t - a) / (b - a);
    return across === 'x' ? [d, 0] : [0, d];
  }
  return [0, 0];
}

/** The street's points with a vertex wherever the shift changes its slope, and where each old vertex went. */
function withKnots(pts, rows) {
  const out = [pts[0]], at = [0];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], length = Math.hypot(bx - ax, bz - az), stops = [];
    for (const row of rows) for (const [t] of row.shift) {
      const [p, q] = row.across === 'x' ? [az, bz] : [ax, bx], u = (t - p) / (q - p || 1);
      const x = ax + (bx - ax) * u, z = az + (bz - az) * u;
      if (u * length > 1 && (1 - u) * length > 1 && !elsewhere(row, row.across === 'x' ? x : z)) stops.push([u, x, z]);
    }
    for (const [, x, z] of stops.sort((a, b) => a[0] - b[0])) out.push([x, z]);
    at.push(out.push(pts[i]) - 1);
  }
  return { pts: out, at };
}

/**
 * Moves the surveyed streets onto their real line, with their junctions; the side streets go on to meet them.
 * `course.movedStreets` keeps where they lay: `{ index, was, width }` with the place in `course.roads`.
 */
export function moveLines(course, roads, table = [...LINE_SURVEY, ...ALLEY_SURVEY], paths = DRIVE_PATHS) {
  const rows = new Map();
  for (const row of table) for (const id of row.ids) rows.set(id, [...(rows.get(id) ?? []), row]);
  const step = new Map(), moved = []; // junction -> how far it goes
  // The halves of the one-way pair pass their junctions a few metres off (straightenPair): those stay with the cross street.
  const meets = (j, p) => j >= 0 && (!course.junctions?.[j] || Math.hypot(course.junctions[j][0] - p[0], course.junctions[j][1] - p[1]) < 1);
  for (const road of roads) {
    const own = rows.get(road.id);
    if (!own || !(road.pts?.length > 1)) continue;
    for (const [j, p] of [[road.a, road.pts[0]], [road.b, road.pts.at(-1)]]) {
      const [dx, dz] = shiftAt(own, ...p), old = step.get(j) ?? [0, 0];
      if ((dx || dz) && meets(j, p)) step.set(j, [dx || old[0], dz || old[1]]);
    }
  }
  const pathOf = (road) => paths.find(({ id, from }) => id === road.id && Math.hypot(from[0] - road.pts[0][0], from[1] - road.pts[0][1]) < .5);
  for (const road of roads) { // a street that meets the next one elsewhere takes the junction there
    const path = road.pts?.length > 1 && pathOf(road), old = path?.meets && course.junctions?.[road.b], end = path?.pts?.at(-1);
    if (old) step.set(road.b, [end[0] - old[0], end[1] - old[1]]);
  }
  const next = roads.map((road, index) => {
    if (!(road.pts?.length > 1)) return road;
    const path = pathOf(road);
    if (path) {
      moved.push({ index, was: road.pts, width: road.width });
      return { ...road, pts: path.pts, ...(path.end ? { b: -1 } : {}) };
    }
    const own = rows.get(road.id), { pts, at } = own ? withKnots(road.pts, own) : { pts: road.pts };
    const line = pts.map(([x, z]) => { const [dx, dz] = own ? shiftAt(own, x, z) : [0, 0]; return dx || dz ? [x + dx, z + dz] : null; });
    const self = line.some(Boolean);
    for (const [j, i] of [[road.a, 0], [road.b, pts.length - 1]]) {
      const by = step.get(j);
      if (by && meets(j, pts[i])) line[i] = [pts[i][0] + by[0], pts[i][1] + by[1]];
    }
    if (!line.some(Boolean)) return road;
    if (self) { moved.push({ index, was: road.pts, width: road.width }); }
    const changes = road.surfaceChanges && at ? { surfaceChanges: road.surfaceChanges.map((change) => ({ ...change, at: at[change.at] ?? change.at })) } : {};
    const out = line.map((p, i) => p ?? pts[i]);
    if (!self) for (const [end, i] of [[out.length - 1, out.length - 2], [0, 1]]) { // a side street whose last bend lies nearer than its end moved
      const next = out[i + (end ? -1 : 1)];
      if (next && !road.surfaceChanges && (out[i][0] - out[end][0]) * (next[0] - out[i][0]) + (out[i][1] - out[end][1]) * (next[1] - out[i][1]) < 0
        && Math.hypot(out[i][0] - pts[end][0], out[i][1] - pts[end][1]) < 5) out.splice(i, 1);
    }
    return { ...road, ...changes, pts: out };
  });
  if (!moved.length) return roads; // another map
  course.movedStreets = moved;
  if (course.junctions) course.junctions = course.junctions.map((p, j) => { const by = step.get(j); return by ? [p[0] + by[0], p[1] + by[1], ...p.slice(2)] : p; });
  return next;
}

/** `covered(x, z, room)`: whether a road of the course has paving there. */
export function paving(roads) {
  const cells = new Map(), size = 32;
  for (const { kind, pts, width } of roads) {
    if (FOOT.has(kind)) continue;
    for (let i = 1; i < (pts?.length ?? 0); i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], half = width / 2, row = { ax, az, dx: bx - ax, dz: bz - az, half }, room = half + 2;
      for (let u = Math.floor((Math.min(ax, bx) - room) / size); u <= (Math.max(ax, bx) + room) / size; u++) {
        for (let v = Math.floor((Math.min(az, bz) - room) / size); v <= (Math.max(az, bz) + room) / size; v++) {
          const key = u * 100003 + v, list = cells.get(key);
          if (list) list.push(row); else cells.set(key, [row]);
        }
      }
    }
  }
  return (x, z, room = 0) => (cells.get(Math.floor(x / size) * 100003 + Math.floor(z / size)) ?? []).some(({ ax, az, dx, dz, half }) => {
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - t * dx, z - az - t * dz) < half + room;
  });
}

/** Changes to a ground map along streets; it is copied at the first one. */
function painter(grid, land) {
  let result = land;
  const along = (pts, half, change) => {
    for (let k = 1; k < pts.length; k++) {
      const [ax, az] = pts[k - 1], [bx, bz] = pts[k], dx = bx - ax, dz = bz - az, square = dx * dx + dz * dz || 1;
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - half - grid.z0) / grid.cell)), j1 = Math.min(grid.h - 1, Math.floor((Math.max(az, bz) + half - grid.z0) / grid.cell));
      const level = Math.abs(dz) < 1e-3, slope = level ? 0 : dx / dz, spread = level ? Infinity : half * Math.sqrt(square) / Math.abs(dz);
      for (let j = j0; j <= j1; j++) {
        // Only the cells of this row that the street crosses: a long slanting street has a very large box.
        const z = grid.z0 + (j + .5) * grid.cell, middle = ax + (z - az) * slope;
        const low = Math.max(Math.min(ax, bx) - half, middle - spread), high = Math.min(Math.max(ax, bx) + half, middle + spread);
        const i0 = Math.max(0, Math.floor((low - grid.x0) / grid.cell)), i1 = Math.min(grid.w - 1, Math.floor((high - grid.x0) / grid.cell));
        for (let i = i0; i <= i1; i++) {
          const x = grid.x0 + (i + .5) * grid.cell, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / square));
          if (Math.hypot(x - ax - t * dx, z - az - t * dz) > half) continue;
          const cell = j * grid.w + i, code = change(result[cell], x, z, ax + t * dx, az + t * dz);
          if (code === result[cell]) continue;
          if (result === land) result = groundCopy(land);
          result[cell] = code;
        }
      }
    }
  };
  // What lies beside the old street goes on to the new one: a paved lot, or else the verge.
  const beside = (x, z, px, pz, reach, covered) => {
    const d = Math.hypot(x - px, z - pz) || 1, u = px + (x - px) / d * reach, v = pz + (z - pz) / d * reach;
    const i = Math.floor((u - grid.x0) / grid.cell), j = Math.floor((v - grid.z0) / grid.cell), code = i >= 0 && j >= 0 && i < grid.w && j < grid.h ? land[j * grid.w + i] : SURFACE.ROUGH;
    return (code === SURFACE.ROAD || code === SURFACE.PATH) && !covered(u, v, .3) ? code : SURFACE.ROUGH;
  };
  return { along, beside, result: () => result };
}

/** The ground map with the moved streets where they lie now. Returns `land` itself when nothing on it changes. */
export function redrawStreets(course, grid, land) {
  if (!grid || !land || !course.movedStreets?.length) return land;
  const covered = paving(course.roads);
  const { along, beside, result: drawn } = painter(grid, land);
  for (const { index, was, width } of course.movedStreets) {
    along(was, width / 2 + 1, (code, x, z, px, pz) => (code === SURFACE.ROAD && !covered(x, z) ? beside(x, z, px, pz, width / 2 + 1.8, covered) : code));
    // (no building stands in a roadway: where the map has one there, it lies beside its real place as well)
    along(course.roads[index].pts, course.roads[index].width / 2, (code) => (code === SURFACE.ROUGH || code === SURFACE.PATH || code === SURFACE.BUILDING ? SURFACE.ROAD : code));
  }
  const result = drawn();
  // The grass drawn there stops where the lot goes on.
  const paved = ([[a, b], [c, d]]) => {
    const i = Math.floor(((a + c) / 2 - grid.x0) / grid.cell), j = Math.floor(((b + d) / 2 - grid.z0) / grid.cell);
    return i >= 0 && j >= 0 && i < grid.w && j < grid.h && [SURFACE.ROAD, SURFACE.PATH].includes(result[j * grid.w + i]);
  };
  course.frontageGrass = course.frontageGrass?.flatMap((strip) => {
    if (!strip.vacated || !strip.sections.some(paved)) return [strip];
    const runs = [[]];
    for (const ends of strip.sections) if (paved(ends)) runs.push([]); else runs.at(-1).push(ends);
    return runs.filter((run) => run.length > 1).map((sections) => ({ ...strip, sections }));
  });
  return result;
}

/**
 * The ground map has the paving of many streets up to 2 m beside their line, or not at all. The aerial shows it under the line
 * (West Old Highway 36, Webster Street, Ryan Lane), where it is drawn as well. Tyres, feet and lawns find it there: the
 * stretches the map misses are added as outlines, exact to the edge. Where a good part of a street was beside itself, the map
 * is put right too, and the paving left over on the other side becomes verge. Works on `world` before its street surfaces are built.
 */
export function pavingUnderLines(world) {
  const { course } = world, shifted = [];
  for (const road of course.roads ?? []) {
    if (NOT_STREETS.has(road.kind) || !(road.pts?.length > 1)) continue;
    const stations = [], half = road.width / 2;
    road.pts.forEach(([x, z], k) => {
      if (k) {
        const [a, b] = road.pts[k - 1], l = Math.hypot(x - a, z - b), n = Math.floor(l / 4);
        for (let i = 1; i < n; i++) stations.push([a + (x - a) * i / n, b + (z - b) * i / n, (b - z) / l, (x - a) / l]);
      }
      const [a, b] = road.pts[Math.max(0, k - 1)], [c, d] = road.pts[Math.min(road.pts.length - 1, k + 1)], l = Math.hypot(c - a, d - b) || 1;
      stations.push([x, z, (b - d) / l, (c - a) / l]);
    });
    let walled = false; // the map has a building in the roadway that lies beside its place there, too
    const bare = (x, z) => {
      const code = world.surfaceAt(x, z);
      if (code === SURFACE.BUILDING && !world.buildingAt(x, z)) walled = true;
      return code === SURFACE.ROUGH || code === SURFACE.PATH;
    };
    // Cells of a metre never meet the edge; most of a metre inside it, though, the paving was really beside the street.
    const deep = Math.max(.4, half - .9), off = [], missed = stations.map(([x, z, nx, nz], k) => {
      const across = (d) => bare(x + nx * d, z + nz * d);
      walled = false;
      const inside = bare(x, z) || across(deep) || across(-deep), edge = across(half - .2) || across(.2 - half);
      off[k] = inside || walled;
      return inside || edge;
    });
    // The stretches of the street, a station longer at either end, where `at` holds.
    const runs = (at, least, use) => {
      for (let k = 0; k < at.length; k++) {
        if (!at[k]) continue;
        let end = k;
        while (at[end + 1] || at[end + 2]) end++;
        if (end - k + 1 >= least) use(stations.slice(Math.max(0, k - 1), end + 2));
        k = end;
      }
    };
    runs(missed, 1, (run) => { if (run.length > 1) (course.surveyedRoadSurfaces ??= []).push(run.map(([x, z, nx, nz]) => [[x + nx * half, z + nz * half], [x - nx * half, z - nz * half]])); });
    runs(off, 2, (run) => shifted.push({ pts: run, width: road.width }));
  }
  if (shifted.length) {
    const covered = paving(course.roads);
    // Where the finer map of the town covers a street, nobody reads the other one.
    const town = course.surfaceInner, inTown = ([x, z]) => x > town.x0 + 9 && z > town.z0 + 9 && x < town.x0 + town.w * town.cell - 9 && z < town.z0 + town.h * town.cell - 9;
    world.surface = streetsOnMap(world, course.surface, world.surface, town ? shifted.filter(({ pts }) => !pts.every(inTown)) : shifted, covered);
    world.surfaceInner = streetsOnMap(world, course.surfaceInner, world.surfaceInner, shifted, covered);
  }
}

/** The ground map with whole cells of paving under these streets, and verge where theirs lay beside them. */
function streetsOnMap(world, grid, land, roads, covered) {
  if (!grid || !land || !roads.length) return land;
  const paint = painter(grid, land);
  for (const { pts, width } of roads) {
    paint.along(pts, width / 2 + 2, (code, x, z, px, pz) => {
      if (code === SURFACE.ROUGH || code === SURFACE.PATH) return Math.hypot(x - px, z - pz) < width / 2 - .7 ? SURFACE.ROAD : code;
      if (code === SURFACE.BUILDING) return Math.hypot(x - px, z - pz) < width / 2 && !world.buildingAt(x, z) ? SURFACE.ROAD : code;
      return code === SURFACE.ROAD && Math.hypot(x - px, z - pz) > width / 2 + .5 && !covered(x, z, .5) ? paint.beside(x, z, px, pz, width / 2 + 2.6, covered) : code;
    });
  }
  return paint.result();
}

/** Grass where a moved street lay, between its old edge and the new one: strips as in `course.frontageGrass`. */
export function vacatedStrips(course) {
  const covered = paving(course.roads), strips = [];
  for (const { index, was, width } of course.movedStreets ?? []) {
    const road = course.roads[index];
    for (const side of [-1, 1]) {
      let run = [];
      const close = () => { if (run.length > 1) strips.push({ vacated: true, sections: run }); run = []; };
      for (let k = 1; k < was.length; k++) {
        const [ax, az] = was[k - 1], [bx, bz] = was[k], length = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / (length || 1) * side, nz = (bx - ax) / (length || 1) * side;
        const count = Math.max(1, Math.round(length / 2));
        for (let i = k > 1 ? 1 : 0; i <= count; i++) {
          const x = ax + (bx - ax) * i / count, z = az + (bz - az) * i / count, outer = width / 2 + .6;
          let inner = outer; // inwards from the old edge as far as nothing is paved
          while (inner > -outer && !covered(x + nx * (inner - .2), z + nz * (inner - .2), .05)) inner -= .2;
          if (outer - inner > .5) run.push([[x + nx * inner, z + nz * inner], [x + nx * outer, z + nz * outer]]);
          else close();
        }
      }
      close();
    }
  }
  return strips;
}
