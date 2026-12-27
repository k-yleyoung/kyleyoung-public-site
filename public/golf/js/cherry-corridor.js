import { fitWalnutRow, walnutRowPeaks, walnutRowStreet } from './walnut-row.js';

// Cherry St, Polk to Webster. IDs are checked against one surveyed corner,
// since some earlier city extracts have very different building outlines.
// The drawing routines rely on a specific winding and corner order.
// [key, reference, x, z, eave, ridge, material, tint]
const fronts = new Map([
  [171422117, ['accounts', 1101, 58, 1332.05, 2.84, 4.63, 'VARIEGATED_BRICK', 0x7f4b3c]],
  [55682955, ['shed', 1103, 76.85, 1314.55, 3.3, 3.55, 'METAL', 0xccc8b4]],
  [515764910, ['bungalow', 1113, 59.37, 1454.41, 3.8, 7.3, 'SIDING', 0x9ba488]],
  [8104585, ['workshop', 1113, 75.81, 1467.83, 4.4, 6.2, 'METAL', 0xf2f0e5]],
  [458498309, ['dentistry', 1115, 37.71, 1560.41, 4.46, 6.53, 'VARIEGATED_BRICK', 0x904b40]],
  [725218698, ['bank', 1122, 73.5, 1653, 4.2, 4.2, 'BLOCK', 0xa27b67]],
]);

const rectangle = (x, z, u, v) => [
  [x, z],
  [u, z],
  [u, v],
  [x, v],
];
// Both walls and the two servicing strips are shared by rendering and collision.
export const tellerIslands = [
  [75.15, 1654, 84.9, 1660.35],
  [75.15, 1665.45, 84.9, 1666.46],
  [75.15, 1671.04, 84.9, 1672.15],
];
export function fitCherryBlock(b) {
  const entry = fronts.get(b.id);
  if (!entry) return fitWalnutRow(b);
  if (b.venueKey || b.frontage || b.fit || b.door || b.style?.source) return;
  const [key, ref, x, z, height, ridge, material, tint] = entry;
  const [corner, count] = {
    accounts: [0, 4], shed: [1, 4],
    bungalow: [2, 4], workshop: [1, 10], dentistry: [4, 6], bank: [0, 4],
  }[key];
  if (b.poly?.length !== count || Math.hypot(b.poly[corner][0] - x, b.poly[corner][1] - z) >= 0.2) return;
  return {
    ...b,
    // The mapped outline of the sage bungalow runs from its porch edge and stops short of its back wall: the aerial has the house 2.9 m further east.
    ...(key === 'bungalow' ? { poly: b.poly.map(([u, v]) => [u + 2.9, v]) } : {}),
    cherryBlock: { kind: 'cherryBlock', key, ref, height, material, tint },
    height,
    ridge,
    kind: key === 'bank' ? 'carport' : key === 'bungalow' ? 'house' : 'commercial',
    ...(key === 'bank' ? { coverSolids: tellerIslands.map((r) => ({ id: b.id, poly: rectangle(...r) })) } : {}),
  };
}
// 1122 places the tree south of the entrance. Remove its obsolete trunk in lane two.
export const cherryPeaks = [
  ...walnutRowPeaks,
  [71.5, 1668.5, 7.1022, 3],
  [38.5, 1567.5, 6.52229, 1.5, 1],
  [93.5, 1448.5, 4.33101, 2.5],
  [93.5, 1444.5, 4.22664, 3],
  [81.5, 1466.5, 18.15756, 8],
  [78.5, 1652.5, 4.31488, 3],
  [83.5, 1652.5, 4.30389, 3.84014],
  [87.5, 1668.5, 4.03531, 1.5],
];
const pad = (x, z, u, v, material = 'concrete', colour = '#bdb6a9') => ({
  material,
  traction: 'path',
  colour,
  poly: rectangle(x, z, u, v),
});
const road = 18569507;
export const cherryPaving = [
  walnutRowStreet,
  {
    road,
    from: [47.1, 1348.4],
    to: [46.5, 1261.3],
    paving: [
      pad(60.8, 1333.3, 76.5, 1346.05, 'gravel', '#c1b299'),
      pad(50.5, 1326, 61.3, 1327.5),
      pad(50.5, 1285, 51.84, 1345.6),
    ],
  },
  {
    road,
    from: [48.8, 1548.8],
    to: [47.1, 1348.4],
    paving: [
      pad(51.4, 1423, 87.3, 1434.9),
      pad(51.4, 1434.9, 82, 1451),
      pad(72, 1451, 81.5, 1467.9),
      pad(52, 1466.4, 76.4, 1496.6),
      pad(51.8, 1459, 59.5, 1460.6),
    ],
  },
  {
    road: 550186380,
    from: [48.8, 1548.8],
    to: [1.1, 1549],
    paving: [pad(37.5, 1560.5, 39, 1577.6), pad(3, 1558.7, 39, 1560.5), pad(3, 1552.6, 37, 1558.7, 'asphalt', '#827d78')],
  },
  {
    road,
    from: [50.1, 1742.7],
    to: [49.5, 1643.4],
    paving: [pad(54, 1647, 94, 1654, 'asphalt', '#85817b'), pad(73, 1654, 94, 1660.4), pad(54, 1660.4, 94, 1679)],
  },
];
