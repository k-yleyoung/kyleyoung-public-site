import { frame, group } from './north-washington-fronts.js';
// The long workshop is missing from the imported building layer. Its footprint
// appears in both registered orthophotos; its roof is visible in the LiDAR as well.
const WORKSHOP = {
  id: -920, kind: 'industrial', name: '', src: 'msdis-naip-3dep',
  poly: [[165.2, 1468.6], [176.4, 1468.3], [176.6, 1482.7], [177.6, 1482.7], [177.7, 1489.5], [165.4, 1490]],
  height: 4.3, ridge: 5.9, front: 0, roof: 'gable',
  style: { source: 'seen', wall: 'metal', wallColour: '#89503e', roof: 'gable', roofColour: '#c9c3b7',
    trim: '#aaa59a', ridge: 'toward-street' },
  fit: { blankFaces: ['front', 'back', 'left', 'right'], features: [
    { kind: 'garage-door', face: 'front', u: 0.38, w: 3.3, h: 3.1, colour: '#494641' },
    { kind: 'door', face: 'left', u: 0.7, w: 0.91, h: 2.08, colour: '#ddd9cf' },
  ] },
};

// The black ribbed building is newer than the scan. Its Locust end (0148, June 2026): a brown corner panel, glass doors
// under PRIVATE ENTRANCE and four red bollards.
function privateEntrance() {
  const g = group({ near: true }), f = frame([190.57, 1438.29], [190.46, 1423.08]), red = '#b8342f';
  g.quad(f, 0, -.1, .5, 5.5, .04, '#4b413e', 'METAL').box(f, 0, 5.28, f.L, .14, .06, .06, '#202227', 'METAL', { bottom: true });
  g.quad(f, 7.95, 0, 2.95, 2.4, .04, '#1b1c20').quad(f, 8.05, .08, 1.35, 2.2, .055, [0, 0, .15], 'GLASS').quad(f, 9.45, .08, 1.35, 2.2, .055, [0, 0, .15], 'GLASS');
  g.quad(f, 8.02, .95, 2.8, .07, .07, '#3a3c42').label(f, 8.25, 3.38, 2.25, .22, .05, 'PRIVATE ENTRANCE', '#d9d9d6');
  for (const u of [7.55, 8.5, 10.3, 11.25]) { const [x, , z] = f.p(u, 0, .85); g.post(x, z, .2, -.2, 1.42, red); }
  return [g.data()];
}

export function withLocustYard(course) {
  const index = course.buildings?.findIndex(building => building.id === 470365259
    && Math.abs(building.poly?.[0]?.[0] - 161.62) < 0.35 && Math.abs(building.poly[0][1] - 1423.28) < 0.35);
  if (index == null || index < 0) return course;
  const buildings = course.buildings.slice();
  const warehouse = buildings[index];
  buildings[index] = { ...warehouse, kind: 'industrial', front: Math.PI / 2, height: 5.4, ridge: 5.4, roof: 'flat',
    style: { ...warehouse.style, source: 'seen', wall: 'metal', wallColour: '#2e313a',
      roof: 'flat', roofMaterial: 'metal', roofColour: '#8d8f90', trim: '#24262c', condition: 'good' },
    fit: { blankFaces: ['front', 'back', 'left', 'right'], features: [], streetDetails: privateEntrance() },
  };
  if (!buildings.some(building => building.id === WORKSHOP.id)) buildings.splice(index + 1, 0, WORKSHOP);
  return { ...course, buildings };
}
