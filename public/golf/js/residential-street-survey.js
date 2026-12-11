// Street-level observations registered against the map's leaf-off orthophotos.
// Each record identifies one surveyed part of a road, since multiple blocks can share an OSM ID.
const streets = [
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

export function applyResidentialStreetSurvey(course) {
  const roads = (course.roads ?? []).slice();
  const frontage = (course.frontagePavement ?? []).slice();
  const mownLawns = [];
  const surveyedCurbReturns = [];
  const surveyedStreetProps = [];
  let found = false;
  for (const { road: id, from, to, finish, transition, walks, poles, lawn, curbReturns, props } of streets) {
    const i = roads.findIndex(road => road.id === id && road.pts?.length >= 2
      && near(road.pts[0], from) && near(road.pts.at(-1), to));
    if (i === -1) continue;
    const road = roads[i];
    if (lawn) mownLawns.push(lawn);
    if (props) surveyedStreetProps.push(...props);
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
  return found ? { ...course, roads, frontagePavement: frontage, mownLawns, surveyedCurbReturns, surveyedStreetProps } : course;
}
