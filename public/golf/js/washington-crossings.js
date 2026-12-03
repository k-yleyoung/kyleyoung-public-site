export const NORTH_WASHINGTON = 550181764;

// Paint from the MSDIS orthophoto. The outer points connect to the mapped sidewalks.
export const WASHINGTON_MARKINGS = [
  { // Webster
    west: 139.55, east: 157.85, stops: [1632.15, 1654.05],
    crossings: [
      { stripes: [1633.85, 1635.75], sidewalks: [[135.17, 1634.35], [160.03, 1634.31]] },
      { stripes: [1650.45, 1652.35], sidewalks: [[136.40, 1651.51], [163.50, 1650.43]] },
    ],
  },
  { // Jackson
    west: 139.50, east: 157.75, stops: [1725.65, 1758.10],
    crossings: [
      { stripes: [1727.70, 1729.65], sidewalks: [[135.93, 1727.45], [162.56, 1727.39]] },
      { stripes: [1754.45, 1756.45], sidewalks: [[136.80, 1755.79], [160.84, 1754.08]] },
    ],
  },
  { // Clay
    west: 140.10, east: 158.15, stops: [1827.90, 1853.65],
    crossings: [
      { stripes: [1830.55, 1832.45], sidewalks: [[136.90, 1830.28], [161.29, 1830.71]] },
      { stripes: [1849.55, 1851.50], sidewalks: [[133.25, 1850.50], [162.30, 1850.53]] },
    ],
  },
];

export function washingtonMarkings(course) {
  return course?.bounds?.maxZ >= WASHINGTON_MARKINGS.at(-1).stops[1]
    && course.roads?.some(road => road.id === NORTH_WASHINGTON) ? WASHINGTON_MARKINGS : [];
}

export function washingtonCrosswalks(course) {
  return washingtonMarkings(course).flatMap(({ west, east, crossings }) => crossings.map(({ stripes, sidewalks }) => {
    const z = (stripes[0] + stripes[1]) / 2;
    return { west, east, z, halfWidth: (stripes[1] - stripes[0]) / 2,
      path: [sidewalks[0], [west, z], [east, z], sidewalks[1]] };
  }));
}
