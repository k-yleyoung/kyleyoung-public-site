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

export function withLocustYard(course) {
  const index = course.buildings?.findIndex(building => building.id === 470365259
    && Math.abs(building.poly?.[0]?.[0] - 161.62) < 0.35 && Math.abs(building.poly[0][1] - 1423.28) < 0.35);
  if (index == null || index < 0) return course;
  const buildings = course.buildings.slice();
  const warehouse = buildings[index];
  buildings[index] = { ...warehouse, kind: 'industrial', front: Math.PI / 2,
    style: { ...warehouse.style, source: 'seen', wall: 'metal', wallColour: '#464747',
      roof: 'gable', roofMaterial: 'metal', roofColour: '#c4c4bf', trim: '#a6a49d' },
    fit: { blankFaces: ['front', 'back', 'left', 'right'], features: [
      { kind: 'door', face: 'front', u: 0.18, colour: '#6c6b66' },
      { kind: 'garage-door', face: 'front', u: 0.44, w: 2.9, h: 2.7, colour: '#585b58' },
    ] },
  };
  if (!buildings.some(building => building.id === WORKSHOP.id)) buildings.splice(index + 1, 0, WORKSHOP);
  return { ...course, buildings };
}
