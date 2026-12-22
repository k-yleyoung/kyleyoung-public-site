// Streets whose real width is not the map's: 7 m for every side street, but downtown the kerbs stand 11 to 14 m apart.
// Read on 22 December 2026 off the public orthophoto of 2023 (3 px/m), unrolled along each street, from kerb to kerb or
// from edge to edge of the paving. Widths in metres and places only, no picture data. A reading is good to about 0.4 m, so
// only streets more than a metre off are here.
//
// [street, way, width, places]: `places` are points on the blocks meant, [x, z]; none means the whole way.
export const WIDTH_SURVEY = Object.freeze([
  // Downtown, from kerb to kerb with the parking lanes but without stalls that cars enter nose first (kerb-parking.js).
  ['Calhoun Street', 550186379, 11.6, [[172.8, 1548.5], [221.6, 1548.3]]],
  ['Calhoun Street', 550186379, 11.2, [[268.7, 1548.2], [315.5, 1548]]],
  ['Webster Street', 18570239, 11.4, [[-21.8, 1644.1]]],
  ['Webster Street', 18570239, 11.8, [[25.5, 1643.7], [72.3, 1643.6], [122, 1643.9]]],
  ['Webster Street', 18570239, 10.6, [[162, 1645.2], [187, 1646.6], [210.6, 1646.8], [234, 1646]]],
  ['Webster Street', 18570239, 12, [[268.6, 1644.7], [315.4, 1644.2]]],
  ['Webster Street', 18570239, 11, [[362, 1644], [409.4, 1643]]],
  ['Jackson Street', 199073874, 12.4, [[-21, 1742.6], [26, 1742.8]]],
  ['Jackson Street', 199073874, 12, [[73, 1742.6], [122, 1742]]],
  ['Jackson Street', 845498159, 11.6, [[162, 1741.4], [200, 1741.4], [235, 1741.4]]],
  ['Jackson Street', 845498159, 11, [[270, 1741.4], [316, 1741.4]]],
  ['Jackson Street', 845498159, 12, [[363, 1741.4], [410, 1741.4]]],
  ['Clay Street', 199051756, 12.1, [[73, 1840.1], [122, 1839.6]]],
  ['Clay Street', 199051756, 12.4, [[174, 1839.3], [223, 1839.2]]],
  ['Clay Street', 199051756, 12.2, [[271, 1839.2], [317, 1839.1]]],
  ['Clay Street', 199051756, 12, [[363, 1839], [410, 1838.9]]],
  ['Locust Street', 18568646, 9, [[245.4, 1386], [245.4, 1487]]],
  ['Locust Street', 18568646, 12.2, [[245.2, 1564], [245, 1587], [244.8, 1620], [247.3, 1790]]],
  ['Locust Street', 18568646, 12.4, [[248, 1938]]],
  ['Locust Street', 18568646, 9.2, [[248, 2058], [248, 2117]]],
  ['Locust Street', 18568646, 8.8, [[248.3, 2198], [249.4, 2290]]],
  ['Elm Street', 18569729, 9.7, [[338.6, 1596]]],
  ['Elm Street', 18569729, 14.4, [[338.9, 1693]]],
  ['Elm Street', 18569729, 10.9, [[339.8, 1790]]],
  ['Elm Street', 18569729, 9.4, [[340.5, 1937]]],
  ['Elm Street', 18569729, 10, [[341.5, 2058], [342, 2116]]],
  ['Cherry Street', 18569507, 11.5, [[49.8, 1693]]],
  // The one-way pair: two lanes and paved shoulders; wider parts are in side-paving.js.
  ['North Washington Street', 550181766, 9.8],
  ['North Washington Street', 550181767, 10],
  ['US 65', 550179262, 15.6],
  ['US 65', 550179261, 15.6, [[221.8, 4220]]],
  // The rest of town.
  ['11th Street', 18569025, 9.4, [[862, 1005.6]]],
  ['16th Street', 18569624, 8.4, [[594, 526.5]]],
  ['Broadway Street', 550186376, 9.4, [[914, 864], [917.7, 1261], [920.6, 1310]]],
  ['Calhoun Street', 550186381, 9.5, [[-1159, 1569]]],
  ['Corporate Drive', 18569921, 8.4],
  ['East 3rd Street', 550185231, 9.6],
  ['Graves Street', 18569547, 8.4],
  ['John F Kennedy Avenue', 845498172, 8.2],
  ['John F Kennedy Avenue', 18569453, 8.2, [[757, 1230], [864, 1228]]],
  ['Mack Street', 18569995, 8.5, [[1578, 1860]]],
  ['Northwood Terrace', 18569736, 7.9],
  ['Saint Louis Avenue', 18570115, 6.7],
  ['South Street', 18569599, 8.8, [[-153, 2958.5], [-52, 2958]]],
  ['South Street', 18569599, 9.4, [[176, 2980]]],
  ['South Woodrow Street', 18569305, 8.2],
  ['Springhill Street', 18569551, 8.4, [[-273, 1172], [-184, 1172]]],
  ['Sunset Avenue', 18570058, 8.6, [[-1100.5, 1200], [-1098.5, 1309], [-1094.5, 1438], [-1092.5, 1533]]],
  ['Sunset Avenue', 18570058, 6.8, [[-1092, 1613]]],
  ['Park Lane', 18570342, 8.6, [[276, 296], [293, 294], [334, 284], [396, 248], [428, 218], [450, 199], [472, 188], [510, 184], [550, 184.5]]],
  ['Park Lane', 18570342, 9.8, [[600, 183], [670, 182.5], [765, 181.5], [834, 180.5]]],
  ['Trenton Road', 18569317, 8.9],
  ['Trenton Road', 845498162, 8.9, [[1333, 725]]],
  ['US 36 Business', 142747266, 11.6], // two lanes and a centre turn lane between kerbs (photos 5684, 5731)
  ['US 36 Business', 1528753109, 10.2],
  ['US 36 Business', 1529362718, 12.4], // two lanes to the signal, one away from it
  ['West Old Highway 36', 116656658, 10.6, [[142, 3790]]],
  ['West Old Highway 36', 116656658, 12.4, [[199, 3786.6]]],
]);
