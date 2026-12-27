// Street View references 1339–40 and 1358–61, west side of Washington.
// The front edge runs from south to north. Distances are in game metres.
// Codes identify the footprint, the photographed form, roof, and frontage.
const plans = [
  [779172519, 'blue', 129, 2066.9, 10.72, 17.36, 4.14, 7.8, 1339, 1340],
  [929590365, 'dormer', 129.14, 2088.96, 10.66, 22.52, 4.13, 8.01, 1340, 1339],
  [370373469, 'canopy', 129.09, 2048.02, 9.58, 7.83, 4.66, 4.66, 1339, 1340],
  [426380081, 'garage', 118.95, 2053.61, 13.49, 7.48, 4.34, 4.34, 1339, 1340],
  [132984767, 'long', 133.16, 2406.74, 6.31, 31.73, 3.47, 4.53, 1359, 1358],
  [820912169, 'center', 132.77, 2429.04, 8.74, 30.81, 3.62, 5.15, 1359, 1360],
  [703024851, 'south', 132.71, 2448.56, 11.49, 31.16, 3.88, 5.86, 1360, 1361],
  [518291269, 'end', 121.91, 2474.8, 12.67, 20.68, 3.8, 5.74, 1361, 1360],
  [428917596, 'back', 90.29, 2476.04, 11.35, 30.76, 2.95, 4.7, 5950, 1360, 1361],
];
const profiles = new Map(
  plans.map(([id, key, x, z, width, depth, height, ridge, ...views]) => [
    id,
    { kind: 'washingtonSouth', key, x, z, width, depth, height, ridge, views },
  ]),
);
const clear = [
  [130.5, 2048.5, 7.45, 4.29],
  [106.5, 2062.5, 4.07, 1.5],
  [130.5, 2438.5, 10.09, 3],
  [133.5, 2449.5, 5.69, 4.46],
  [125.5, 2433.5, 4.94, 3],
  [133.5, 2429.5, 5.02, 4.2],
  [105.5, 2433.5, 4.87, 3],
  [110.5, 2433.5, 4.85, 3],
  [119.5, 2433.5, 4.84, 3],
  [105.5, 2410.5, 4.32, 2],
  [124.5, 2410.5, 4.2, 2],
  [119.5, 2410.5, 4.16, 2],
];
const rectangle = (x, z, w, d) => [
  [x, z],
  [x + w, z],
  [x + w, z + d],
  [x, z + d],
];
const posts = [
  [125.23, 2044.46],
  [125.23, 2051.57],
];
const slab = (x, z, w, d, material = 'concrete') => ({
  poly: rectangle(x, z, w, d),
  driveable: true,
  material,
  colour: material === 'gravel' ? '#d4c8b0' : '#c5bca9',
});
export function withSouthFronts(course) {
  if (course.origin?.e !== 452450 || course.origin?.n !== 4406715 || !course.southAtlas) return course;
  const matched = new Set();
  const buildings = course.buildings.map((b) => {
    const s = profiles.get(b.id);
    if (
      !s ||
      b.door ||
      b.venueKey ||
      b.frontage ||
      b.washingtonSouth ||
      b.fit ||
      !b.poly.some(([x, z]) => Math.hypot(x - s.x, z - s.z - s.width / 2) < 2.02)
    )
      return b;
    matched.add(s.key);
    const { height, ridge } = s;
    const home = s.key === 'blue' || s.key === 'dormer',
      canopy = s.key === 'canopy';
    return {
      ...b,
      kind: home ? 'house' : canopy ? 'carport' : 'industrial',
      height,
      ridge,
      roof: height === ridge ? 'flat' : 'gable',
      washingtonSouth: s,
      ...(canopy
        ? {
            pumpCanopy: true,
            coverSolids: posts.map(([x, z]) => ({ id: b.id, poly: rectangle(x - 0.17, z - 0.17, 0.34, 0.34) })),
          }
        : {}),
      roofParts: b.roofParts?.map((r) => ({
        ...r,
        type: height === ridge ? 'flat' : 'gable',
        eave: height,
        // The back row stands on ground levelled since the terrain survey: its doors meet the gravel at both ends (5950).
        ...(s.key === 'back' ? { datum: 233.15 } : {}),
        ridge,
        ridgeDir: s.key === 'dormer' ? r.angle + Math.PI / 2 : r.ridgeDir,
      })),
    };
  });
  if (!matched.size) return course;
  const pads = [];
  if (matched.has('canopy')) pads.push(slab(119.03, 2040.26, 20.85, 20.28));
  // In 1340 the sidewalk crosses a single shared gravel entrance. Split the
  // walk at the apron and stop at the road verges, short of Washington.
  if (matched.has('blue')) pads.push(slab(129, 2063.78, 10.85, 2.09), slab(135.03, 2060.54, 1.43, 13.91));
  if (matched.has('dormer')) pads.push(slab(129.06, 2085.27, 10.76, 1.97), slab(135.39, 2081.68, 1.46, 18.32));
  if (matched.has('blue') && matched.has('dormer')) {
    pads.push(slab(108.04, 2074.45, 27.42, 7.23, 'gravel'), slab(135.46, 2074.45, 4.39, 7.23));
  }
  if (matched.has('south') && matched.has('center')) {
    // Full-depth lanes taper into the shallower apron in front of the doors.
    pads.push(
      slab(101.64, 2433.49, 38.54, 9.35, 'gravel'),
      slab(132.84, 2424.3, 4.91, 9.19, 'gravel'),
      slab(132.82, 2442.84, 5.96, 11.84, 'gravel'),
      slab(101.72, 2454.68, 38.48, 10.4, 'gravel'),
      slab(101.82, 2410.06, 38.38, 14.24, 'gravel'),
      slab(133.23, 2403.5, 5.23, 6.56, 'gravel'),
    );
  }
  if (matched.has('end'))
    pads.push(slab(122.02, 2467.12, 9.34, 14.58, 'gravel'), slab(91.14, 2465.08, 40.22, 2.04, 'gravel'));
  return {
    ...course,
    buildings,
    photoTreeExclusions: [...(course.photoTreeExclusions ?? []), ...clear],
    surveyedStreetProps: [
      ...(course.surveyedStreetProps ?? []),
      ...(matched.has('blue') ? [{ type: 'hydrant', detail: 'flanged', x: 138.92, z: 2070.8, heading: 1.57 }] : []),
    ],
    features: { ...course.features, surveyedPavement: [...(course.features?.surveyedPavement ?? []), ...pads] },
  };
}
