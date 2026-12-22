// Same lot guards as the building survey. The summer images show where
// the canopy runs nearly to the ground and where a higher fork leaves the
// house visible. The spread, trunk locations between views and mowing
// widths are estimates. Keep all existing laser-fitted crowns intact.
// add / shape: x,z, height, radius, major, minor, angle, lowest foliage.
// shape refers to an existing trunk, without adding a second tree.
const gardens = new Map([
  // Third Street, 3014–17. Open at the sidewalk, shade near the houses.
  [417463002, {
    add: [[975.1,2126.01,9.82,4.07,5.17,4.52,124,2.87]],
    lawn: [958.24,2125.11,981.32,2139.71,1.26],
  }],
  [587522872, {
    add: [[980.53,2155.62,10.3,4.58,5.31,4.48,13,2.82]],
    conifer: [965.15,2150.48,6.93,3.22,1],
  }],
  // View 3006 shows sky over the pale block workshop. Height 0 keeps the place in the list.
  [665729149, { add: [[1094.91,2174.4,0,0,6.55,5.38,8,2.38]] }],
  // Views 3002–05 show the gap through to the side door and the mature
  // trees between the garage and the railroad beyond it.
  [121891383, {
    add: [[1118.65,2122.06,14.67,6.42,7.84,5.67,67,2.44],
      [1125.8,2121.55,10.54,4.01,5.27,4.26,109,1.67],
      [1121.54,2113.88,11.73,5.82,6.39,5.27,24,1.3]],
  }],
  [225671291, {
    add: [[1141.62,2108.71,12.29,4.54,5.38,4.49,79,2.45]],
    conifer: [1145.3,2104.7,9.51,3.43,1],
    lawn: [1138.34,2121.52,1169.35,2133.92,1.14],
  }],
  [469573846, {
    add: [[1134.33,2162.41,12.73,5.31,6.39,5.22,108,3.04],
      [1140.29,2173.78,12.14,5.83,6.57,5.18,17,2.67]],
    shape: [[1134.5,2166.5,15.11,5,7.21,5.42,86,3.62]],
  }],
  [58172584, {
    add: [[1184.95,2119.42,9.42,4.76,5.4,4.43,32,1.84],
      [1211.57,2124.81,9.71,5.24,5.88,4.53,72,1.93]],
  }],
  [885440420, {
    add: [[1154.32,2201.62,13.91,6.02,7.57,6.37,56,2.59],
      [1164.48,2201.19,16.23,6.7,8.31,6.47,153,3.56]],
    lawn: [1150.73,2218.63,1170.68,2230.08,1.21],
  }],
  // Turner and Clay, 2948–54. The thick growth hides part of the drive.
  [313343327, {
    add: [[1166.47,2046.8,9.31,4.35,5.46,4.21,84,1.36],
      [1165.11,2034.22,8.16,3.38,4.23,3.67,22,1.48]],
  }],
  [149361849, {
    add: [[1192.28,2004.63,8.82,4.21,5.88,4.52,53,.91],
      [1204.91,2014.68,7.8,3.74,4.33,3.59,117,1.41],
      [1188.12,2005.82,6.64,3.27,3.79,3.11,74,.68]],
  }],
  [73603523, {
    add: [[1152.27,1959.39,10.5,4.7,5.38,4.97,11,1.56],
      [1150.51,1966.31,8.6,3.89,4.22,3.95,145,.94],
      [1153.7,1980.6,9.71,4.64,5.6,4.72,68,.71]],
  }],
  // Orchard, Chicago, Montgomery and Jackson. The shorter growth
  // in 2803, 2848, 2850 and 2882 fills gaps in the older survey.
  [556236692, { add: [[1267.48,1859.74,7.69,3.91,4.39,3.53,141,1.93],
    [1263.26,1855.37,9.12,4.16,4.85,4.05,92,1.71]] }],
  [418500086, {
    shape: [[1408.5,1746.5,15.54,8,8.76,7.93,138,2.96]],
    add: [[1395.31,1747.3,8.73,4.69,5.31,4.36,7,1.93]],
  }],
  [148430443, { add: [[1438.3,1746.55,6.28,2.63,3.14,2.32,64,1.78]] }],
  [2311234958, { shape: [[1439.5,1656.5,14.84,6,7.65,6.24,49,3.51]] }],
  [407594839, { add: [[1353.41,1583.15,10.39,4.79,5.21,4.62,102,2.21]] }],
  // Open lawn across the St Louis apartments and the Mack patios.
  [2218132473, { lawn: [1518.7,1765.3,1528.31,1791.61,1.38] }],
  [2207207565, { lawn: [1484.91,1858.71,1519.22,1870.57,1.47] }],
]);

export function applyEastGardens(course, fitted) {
  const trees = [], profiles = [], lawns = [];
  for (const id of fitted) {
    const lot = gardens.get(id);
    if (!lot) continue;
    for (const [x,z,h,r] of lot.add ?? []) trees.push([x,z,h,r,0]);
    if (lot.conifer) trees.push(lot.conifer);
    profiles.push(...(lot.add ?? []).filter(row => row[2] > 0), ...(lot.shape ?? []));
    if (lot.lawn) lawns.push({ bounds: lot.lawn.slice(0,4), spacing: lot.lawn[4] });
  }
  if (trees.length) course.photoTrees = [...(course.photoTrees ?? []), ...trees];
  if (profiles.length) course.treeCrownProfiles = [...(course.treeCrownProfiles ?? []), ...profiles];
  if (lawns.length) course.mownLawns = [...(course.mownLawns ?? []), ...lawns];
}
