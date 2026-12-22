// Map corrections from the Chillicothe Street References (May-June 2026):
// the building list itself is made to match the photos. Buildings the photos
// show are gone are removed, buildings the map types wrongly are re-kinded,
// and buildings the photos show but the atlas has no outline for are added
// with footprints measured on the NAIP 2024 aerial tiles and in the photos.
// Every correction records the photos that show it. A correction applies only
// to the building it was made for: the outline's centre must still lie where
// it was measured, and a re-kind only replaces the kind it was written
// against, so a later atlas revision is never edited blindly.
//
// This pass runs first among the Street View passes; its finish step runs
// before theirs, so their yard, tree and frontage records never see a removed
// building and do see the added ones.

// id -> { views, seen: what the photos show instead, at: outline centre [x, z] }
const GONE = new Map([
  [506885798, { views: [3109,3114], seen: 'open grass against the east wall at Woodward and Herriman', at: [877.5,1997.61] }],
  [983715809, { views: [815, 3054, 3056], seen: 'lawn and old slab on Ryan', at: [601.3, 2223.94] }],
  [841739217, { views: [2100, 2101, 2136], seen: 'open lawn and bush at Vine', at: [452.85, 2221.69] }],
  [964934965, { views: [1945], seen: 'dirt lot', at: [697.6, 2571.3] }], // Locust Street
  [370762294, { views: [1943, 1940], seen: 'lawn', at: [700.6, 2612.2] }], // Locust Street
  [992644033, { views: [1944], seen: 'lawn where the garage stood', at: [692.9, 2619.5] }], // Locust Street
  [769966697, { views: [1940], seen: 'lawn', at: [690.7, 2594.9] }], // Locust Street
  [44078449, { views: [1880], seen: 'lawn', at: [737.1, 2796.1] }], // Locust Street
  [151046063, { views: [1883, 1879], seen: 'lawn', at: [732.8, 2755.0] }], // Locust Street
  [272394301, { views: [1883, 1879], seen: 'lawn', at: [743.5, 2753.4] }], // Locust Street
  [805256559, { views: [442], seen: 'vacant lot with an old slab', at: [607.0, 2706.3] }], // Henry Street
  [1024106295, { views: [1932, 1925], seen: 'lawn behind chain-link', at: [606.0, 2575.8] }], // Henry Street
  [79680291, { views: [1932], seen: 'lawn where the garage stood', at: [604.4, 2583.3] }], // Henry Street
  [876266693, { views: [2002], seen: 'gravel lot', at: [398.0, 2566.1] }], // Asher Street
  [395112647, { views: [1715, 722, 1711], seen: 'lawn', at: [-41.7, 3179.8] }], // Frederick Street
  [695487713, { views: [1739, 1740, 1741], seen: 'lawn', at: [-22.8, 3280.6] }], // Williams Street
  [987417300, { views: [1320, 1317], seen: 'lawn', at: [31.5, 2070.3] }], // Cherry Street
  [207748271, { views: [1114, 1111], seen: 'open lawn', at: [26.8, 1509.8] }], // Cherry Street
  [597015750, { views: [2709, 2711], seen: 'yard with a trampoline', at: [1036.2, 1302.8] }], // Comstock Street
  [973534127, { views: [2711], seen: 'empty lot by the overpass', at: [1024.7, 1318.1] }], // Comstock Street
  [309620300, { views: [1504], seen: 'overgrown empty lot with debris', at: [-578.8, 3481.7] }], // 5th Avenue
  [623253982, { views: [2172], seen: 'lawn with trees', at: [272.7, 1760.2] }], // Locust Street
  [756, { views: [2247], seen: 'gravel lot with display sheds and a parked semi trailer', at: [174.1, 900.0] }], // Washington Street
  // December 2026 checks of the Street View fitting round (photo dates in brackets).
  [986154332, { views: [4348, 4339], seen: 'empty treed lawn south of Calhoun (May 2026)', at: [658.07, 1571.16] }], // Calhoun Street
  [128223171, { views: [1252, 1253, 1250], seen: 'lawn east of Cherry (Jun 2026)', at: [65.41, 2405.11] }], // Cherry Street
  [823003980, { views: [1252, 1250], seen: 'lawn and bushes east of Cherry (Jun 2026)', at: [70.61, 2393.68] }], // Cherry Street
  [823003518, { views: [1253, 1250], seen: 'lawn with mower displays east of Cherry (Jun 2026)', at: [81.32, 2411.87] }], // Cherry Street
  // The 2024 aerial shows bare grass inside this outline too; the 2020 LiDAR still has the house.
  [1005343658, { views: [4459, 4458], seen: 'open lawn behind the white corner house at Vine and Webster (Jun 2026)', at: [452.94, 1679.76] }],
  // Four small outlines in front of the medical centre: mown bank, ornamental grass and the entrance drive in June 2026.
  [106, { views: [3841, 3844, 3840], seen: 'lawn in front of the medical centre', at: [311, -858.5] }],
  [115, { views: [3844, 3841], seen: 'lawn in front of the medical centre', at: [310.5, -844] }],
  [123, { views: [3844, 3847], seen: 'grass bank beside the entrance drive', at: [309.5, -823] }],
  [130, { views: [3847, 3850], seen: 'open bank below the medical plaza', at: [324.4, -802.7] }],
]);

// id -> { from, kind, views, seen, at: outline centre [x, z] }
const REKIND = new Map([
  // A stone-fronted cottage with a porch under a hip roof, not a shed (May 2026).
  [1583874202, { from: 'shed', kind: 'house', views: [429], seen: 'stone-front cottage on Clay Street', at: [-1192.93, 1889.79] }],
  // The elevator leg among the grain bins on Industrial Road: a flat 13.6 m roof in the LiDAR, steel in the 2024 aerial.
  [352521364, { from: 'house', kind: 'industrial', views: [], seen: 'grain elevator building (aerial and LiDAR)', at: [1060.3, 3649.48] }],
]);

// Outlines the atlas holds twice, corner for corner, once from OSM and once from Overture: removed id -> kept id.
// Two churches had a generated house drawn over them this way.
const TWINS = new Map([[451345929, 109158777], [812056093, 418936353], [392348461, 846785280],
  [783543858, 321761301], [547043824, 978391776], [382861442, 222970742]]);
const sameRing = (a, b) => a?.length === b?.length && a.every(([x, z]) => b.some(([u, v]) => Math.hypot(x - u, z - v) < .02));

// New outlines, each a complete photo-fitted building (see the rows below).
const ADDED = [];

const centre = poly => poly.reduce(([x, z], [a, c]) => [x + a / poly.length, z + c / poly.length], [0, 0]);
const sameSite = (b, at) => b.poly?.length > 2 && Math.hypot(...centre(b.poly).map((v, i) => v - at[i])) < 1.5;

export const mapCorrectionIds = { gone: [...GONE.keys()], rekind: [...REKIND.keys()], added: ADDED.map(b => b.id), twins: [...TWINS] };

export function correctBuildings(buildings, removed) {
  const kept = [], twins = new Map(buildings.filter(b => TWINS.has(b?.id)).map(b => [TWINS.get(b.id), b]));
  const doubled = new Set(buildings.filter(b => twins.has(b?.id) && sameRing(b.poly, twins.get(b.id).poly)).map(b => twins.get(b.id)));
  for (const b of buildings) {
    if (doubled.has(b)) continue; // its twin stays, so the lot is not vacated
    const gone = GONE.get(b?.id);
    if (gone && sameSite(b, gone.at)) {
      removed?.push(b);
      continue;
    }
    const change = REKIND.get(b?.id);
    const rekind = change && b.kind === change.from && (!change.at || sameSite(b, change.at));
    kept.push(rekind ? { ...b, kind: change.kind } : b);
  }
  const ids = new Set(kept.map(b => b?.id));
  for (const b of ADDED) if (!ids.has(b.id)) kept.push(b);
  return kept;
}

export const mapCorrectionsPass = {
  name: 'Map corrections (demolished, re-kinded and missing buildings)',
  fit(b) { return b; },
  finish(course) {
    // In place: anything already holding the list sees the corrected one.
    if (!Array.isArray(course.buildings)) return;
    const removed = [];
    const retained = correctBuildings(course.buildings, removed);
    course.buildings.splice(0, Infinity, ...retained);
    if (!removed.length) return;
    course.vacatedLots = removed.map(({id,poly}) => ({id,poly}));
    if (removed.some(b => b.id === 983715809)) {
      course.photoTreeExclusions = [...(course.photoTreeExclusions ?? []), [607.5,2223.5,4.597,2]];
      course.mownLawns = [...(course.mownLawns ?? []), { bounds:[586,2197.6,613.8,2232],spacing:1.21 }];
      // A broken pad beside the Ryan sidewalk is all that shows above the grass.
      course.features = { ...course.features, surveyedPavement: [...(course.features?.surveyedPavement ?? []),
        {poly:[[610.22,2218.55],[613.51,2218.59],[613.3,2220.36],[613.56,2221.17],
          [613.49,2223.41],[611.62,2223.43],[610.85,2223.08],[610.19,2223.18]],
          material:'concrete',colour:'#aaa48e',lift:.06}] };
    }
    if (removed.some(b => b.id === 841739217)) {
      course.mownLawns = [...(course.mownLawns ?? []), { bounds:[441.2,2216,459,2233],spacing:1.47 }];
      course.photoTrees = [...(course.photoTrees ?? []), [454.6,2213.3,4.6,2,0]];
    }
  },
};
