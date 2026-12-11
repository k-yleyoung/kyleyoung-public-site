const corporateCrossing = [1613.79, 3240.02];
const crownProfiles = [
  [2889.5, 3058.5, 13.55, 2.52, 6.04, 4.27, 119.0, 6.36],
  [2886.5, 3034.5, 12.69, 2.19, 5.19, 4.34, 48.8, 5.68],
  [2897.5, 3032.5, 7.39, 3.57, 4.50, 3.42, 165.2, 3.92],
  [2895.5, 3051.5, 12.81, 2.33, 6.05, 2.47, 123.1, 5.85],
  [2910.5, 3046.5, 5.63, 3.99, 5.99, 4.45, 81.6, 2.30],
];
const shagbarkPines = [
  [2615.90, 3413.15, 13.30, 2.95, 1],
  [2618.84, 3408.75, 9.57, 2.05, 1],
];
const roadsideItems = [
  { type: 'roadside-crossbuck', x: 1617.87, z: 3230.90 },
  { type: 'roadside-rail-bar', x: 1607.86, z: 3242.0, z0: 3240.48, z1: 3243.42 },
  { type: 'roadside-rail-bar', x: 1620.43, z: 3238.15, z0: 3236.65, z1: 3239.75 },
  ...[2964, 3004, 3044, 3084].map(z => ({ type: 'roadside-field-verge', x: 2987.85, z })),
];

// Surface limits, rail signature and fixture positions were checked against the
// registered 2023–24 orthophoto. Fit only the known road spans and crossing line.
export function withOuterRoadsideSurvey(area) {
  const roads = area.roads.map(road => {
    if (road.id === 18569921 && road.pts.every(([x]) => x >= 1584.35 && x <= 1652.54)) {
      return { ...road, surface: 'concrete', markings: 'none' };
    }
    if (road.id === 479777035) return { ...road, vergeProfile: 'county-gravel' };
    if (road.id === 18570504) return { ...road, vergeProfile: 'worn-seal' };
    return road;
  });
  const railway = (area.railway ?? []).map(line => line.pts.some(([x, z]) =>
    x === corporateCrossing[0] && z === corporateCrossing[1])
    ? { ...line, corporateCrossing: true } : line);
  const profiles = new Map((area.treeCrownProfiles ?? []).map(row => [`${row[0]},${row[1]}`, row]));
  for (const row of crownProfiles) profiles.set(`${row[0]},${row[1]}`, row);
  return {
    ...area, roads, railway, treeCrownProfiles: [...profiles.values()],
    features: {
      ...area.features,
      outerRoadside: [...(area.features?.outerRoadside ?? []), ...roadsideItems],
    },
  };
}

export function withOuterRoadsideTrees(trees) {
  // The two photo-ground anchors both contain a distinct LiDAR crown. Keep the
  // existing source identities and add only the previously absent verge trees.
  const admitted = shagbarkPines.filter(([x, z]) => {
    for (let i = 0; i < trees.length; i += 5) {
      if (Math.hypot(trees[i]-x, trees[i+1]-z) < 2.4) return false;
    }
    return true;
  });
  const expanded = new Float32Array(trees.length + 5 * admitted.length);
  expanded.set(trees);
  admitted.forEach((row, i) => expanded.set(row, trees.length + i * 5));
  return expanded;
}

export function corporateTrackBed(z) {
  if (z < 3222 || z > 3264) return null;
  const blend = Math.max(0, Math.min(1, (z - 3222) / 7, (3264 - z) / 12));
  return {
    left: 2 + blend * (z < corporateCrossing[1] ? .92 : .21),
    right: 2 + blend * (z < corporateCrossing[1] ? 1.14 : .32),
    crossingPanel: Math.abs(z - corporateCrossing[1]) < 7,
    blend,
  };
}
