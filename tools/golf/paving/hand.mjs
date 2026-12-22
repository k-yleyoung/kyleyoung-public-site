// What the tracer cannot tell from the air, settled by eye on the aerial and the street photos. The numbers are places on
// the picture; shift.mjs moves them to the game's ground.
import { boxToGame, toGame } from './shift.mjs';
/** A corner of each large pale lot that is loose gravel, not concrete. */
export const GRAVEL = [[576,2770.7],[3904,3988],[1440,3572],[-457,2708],[3667.3,3755.9],[1342.7,3610.7],[-704,2798.7],[-262.3,3554.7],[804,2379.3],[1088,3544.8],[4955.3,1268.3],[142,660.3],[1668.3,3069.7],[1167.7,4025],[3904,3873.3],[4021.5,3795.2],[383.8,2462.6],[1033,1940],[1362.8,2708],[984.5,2990.5],[1226.3,2356.3],[1439.7,3577.8],[621.3,2972.0],[224.6,3137.3],[403.7,2372],[1023.3,1743.7],[992.6,1454.1],[656,3400],[647.1,3387.5],[1115,3476],[-159.7,2471.7],[-588.7,3671.7],[3824.9,3788.7],[731.3,3648],[1345.8,4569.3],[-300.4,2964],[1113.0,1445.9],[1344,3380],[1209.1,2794.8],[3049.5,3587.9],[-192,3477.7],[734.7,2896.7],[1005.9,2239.5],[-192,2550.7],[-329.0,3562],[60.2,2452],[-120.8,2486.2],[629.3,1844.3],[362.3,3818.9],[3236.3,3278.7],[3235.4,2732.5],[297.5,2462.0],[1018.1,1989.8],[1043.9,2232.2],[678.6,2468.1],[722.1,3476],[320,3823],[-332.0,3084.3],[1088,3634.1],[-95.3,3767.0],[1013.3,-1475.7],[895.7,3223.0],[922.9,3315.6],[-526.3,2964],[64,3262.4],[338.3,2338.0],[368,3817.7],[1088,1743.2],[943.4,-2665.0],[1307.0,2072.2],[804.5,2708.0],[1332.9,2798.3],[1440,4326.3],[482.7,3404.3],[194.3,2708],[-192,3442.7],[880.3,3589.3],[-477,3061.8],[247.1,2364.8],[564.7,2384],[4788.7,3791.4]].map(toGame);
/** Lots the tracer misses, drawn on the aerial: finish, shade, outline. */
export const ADD = [
  ['asphalt', 1, [[-896, 1192], [-835, 1192], [-835, 1240], [-881, 1240], [-881, 1217], [-885, 1206], [-896, 1206]]], // First Baptist, north half of the lot
  ['gravel', 1, [[60, 1926], [76, 1926], [76, 1938], [73, 1941], [73, 1949], [60, 1949]]], // Cherry Street lot, photo 4800
  ['concrete', 1, [[52.8, 1932], [57.6, 1932], [57.6, 1950], [52.8, 1950]]], // its way in
  ['brick', 0, [[377.4, 1539.2], [383.6, 1539.2], [383.6, 1543.8], [377.4, 1543.8]]], // old brick crossing, photo 4767
  ['brick', 1, [[398.2, 2380.2], [430, 2372.8], [424.5, 2387.8], [400, 2398.8]]], // the depot's brick platform
  ['gravel', 1, [[430.1, 2372.8], [452, 2368.6], [470, 2366], [470, 2380], [424.6, 2388.2]]], // and the ground east of it
  ['concrete', 1, [[1482, 2959.5], [1508, 2959.5], [1508, 2990], [1504, 3011], [1484, 3011], [1484, 2974], [1482, 2972]]], // the factory's yard across the spur, west of its lane
  ['concrete', 1, [[-1022.2, 1343.5], [-1019.2, 1343.5], [-1018.8, 1321], [-1021.8, 1321]]], // the lane at photo 5681, on between the houses
  ['gravel', 1, [[103.4, 3230.5], [117, 3230.5], [117, 3232.5], [126.2, 3232.5], [126.2, 3248], [110, 3248], [109.5, 3242], [103.4, 3240]]], // photo 5696
  ['gravel', 0, [[388.5, 2522.8], [405, 2525], [405, 2528.5], [409, 2531], [406, 2537.5], [399, 2537], [392, 2532], [387, 2526]]], // photo 5649
  ['asphalt', 0, [[270.4, 3307.5], [291.5, 3307.5], [291.5, 3347], [275.6, 3347], [275.6, 3325.6], [270.4, 3325.6]]], // the restaurant's lot behind the mapped part, photo 5000
  ['asphalt', 0, [[160, 2108.4], [187, 2108.4], [187, 2111.8], [171.8, 2111.8], [171.8, 2121], [160, 2121]]], // between the smoke shop and the shed north of it, photos 5236 and 5237
].map(([finish, shade, ring]) => [finish, shade, ring.map(toGame)]);
/** Drives trees hide from the air: finish, shade, width, path from the street, and 'tracks' for two wheel tracks with grass between. */
export const DRIVES = [
  ['concrete', 2, 3, [[43.5, 1382], [31, 1381]]], // Cherry Street, photo 1104
  ['gravel', 2, 2.8, [[713, -1970], [735, -1970], [757, -1971], [765, -1965]], 'tracks'], // photo 3696
  ['gravel', 2, 2.8, [[1951, 2941], [1953, 2925]], 'tracks'], ['gravel', 2, 2.8, [[1972, 2940], [1977, 2923]], 'tracks'], // photo 5556
].map(([finish, shade, width, path, ...rest]) => [finish, shade, width, path.map(toGame), ...rest]);
/** Points in pieces the tracer should not have found: nothing is laid there. */
export const DROP = [[779.5, 2001], [510.5, 721], // lawn in photos 3098 and 427
  [-605.2, 1189.3], [-678.8, -574.2], [1518.7, 1773.9]].map(toGame); // drives: mown grass in photo 4684, a planted bed (the real drive is on the north side), lawn before the brick wall between two front walks (photo 2837)
/** Middles of patches the filter in pick.mjs would drop, seen to be real yards and lots on the aerial. */
export const KEEP = [[381, 3759], [1489, 4046], [1535, 4068], [1618, 4100], [247, 3253], [-252, 3576],
// big yards beside a building the map calls a house, a dealer's and a factory's among them; some with their finish
  [-830.7, 1215.3], [996.7, -2563.4, 'concrete', 0], [1027.3, -2582.3], [1404.0, 4357.2], [-357.0, 1201.2], [117.8, -1850.6], [1231.8, 3439.5, 'gravel', 2], [1460.5, 3880.4], [-1273.5, -702.2], [102.8, 1363.2], [251.4, 3174.0], [-1826.7, 1106.2, 'gravel', 1], [5487.5, 1290.8, 'gravel', 2], [1897.4, 746.5, 'gravel', 1], [782.3, 3916.8], [4565.6, 2856.0, 'gravel', 1], [278.0, 3343.9], [1606.5, 3787.6], [1254.6, 3115.7], [1179.7, 855.2], [3263.0, 1349.7, 'gravel', 1], [-1154.9, 254.4, 'gravel', 1], [5151.0, 1540.6, 'gravel', 2], [2052.9, 3390.2], [732.0, 2907.7, 'gravel', 2], [3628.1, 3041.8, 'gravel', 1], [1254.9, 763.1, 'gravel', 1], [-359.3, 1191.8], [1490.1, 1287.8, 'gravel', 1], [2497.4, 1094.8, 'gravel', 1], [1155.1, -1557.8], [-671.3, -2703.1, 'gravel', 1], [314.9, 3510.2], [3212.1, 2771.4, 'gravel', 1], [-1145.4, -2839.4], [1585.4, 3779.5], [442.4, 2551.0, 'gravel', 2], [1558.7, 3762.0, 'gravel', 2], [1029.0, -2685.8, 'concrete', 0], [1008.6, -1582.4, 'gravel', 1], [-1251.0, 1044.7], [1396.5, -2714.9], [56.3, 1376.2]].map(toGame);
/** Finish of the traced patch under a point, where the aerial's tone misleads. */
export const AS = [['gravel', 0, [375, 1532]], ['gravel', 1, [88, 1575]]].map(([finish, shade, at]) => [finish, shade, toGame(at)]); // photos 4767 and 5005
/** Sidewalks the photos show whole although trees hide them from above: boxes round the walk [x0, z0, x1, z1]. */
export const WALKS = [
  [1400, 1438, 1520, 1452], // East Bridge, 4709
  [-1080, 1545, -850, 1563], // West Calhoun, 4735 and 4775
  [-510, 1725, -410, 1739], // Jackson, 4751
  [-399, 2040, -388, 2130], // Dickinson, 4748
  [84, 3172, 97, 3260], // Graves, 4773
  [-335, 1250, -180, 1265.5], // Bryan, 4791
  [416, 1236, 428, 1550], [434, 1236, 446, 1550], // Vine, 4973, 4974, 5215 and 4586
  [-140, 1625, -60, 1641], // Webster, 4864
  [-650, 1556, -540, 1570], // West Calhoun, 4867
  [697, 230, 708, 330], // Maple, 4971
  [640, 2130, 712, 2145], // West 3rd, 4983
  [290, 2020, 345, 2031.5], [290, 2038.5, 345, 2050], // Ann, 4853
].map(boxToGame);
/** Verges the tracer takes for parking lanes: no lane is laid where the road's edge lies in one of these boxes. */
export const NOLANE = [[84, 3172, 112, 3260]].map(boxToGame); // Graves, 4773
