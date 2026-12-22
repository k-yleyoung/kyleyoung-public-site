// Washington from Calhoun to Webster. Ground-level observations at 39.794872,
// 39.794690, 39.794507 and 39.794250, checked against the city footprints.
// Each pair of vertices orders an elevation from left to right as seen from
// the sidewalk. Reject footprints whose anchor has since moved.
import { SURFACE, groundCopy } from './config.js';
const sites = new Map([
  [564517815, ['hall', 1, 2, 168.56, 1563.1, 12.9, 0x5c4437, 'CHILLICOTHE CITY HALL']],
  [68913671, ['warren', 1, 0, 162.66, 1595.55, 8.32, 0x87503f, 'WARREN']],
  [857651857, ['clipper', 5, 0, 162.64, 1601.31, 8.12, 0x7b5141, 'THE CLIPPER']],
  [597931264, ['bread', 2, 3, 162.58, 1632.61, 8.12, 0x905c42, 'Home of Sliced Bread']],
  [346465686, ['petals', 3, 0, 168.06, 1632.61, 8.09, 0x994d36, 'Petals & More']],
  [229496300, ['ribbon', 4, 0, 174.26, 1632.6, 8.45, 0xaa533c, 'SENSENICH']],
  [1014092373, ['north', 2, 1, 131.21, 1565.58, 9.48, 0xae5b44, null]],
  [192479683, ['oriel', 3, 2, 131.24, 1571.29, 9.52, 0xe1d6bf, 'DOWNTOWN NUTRITION']],
  [310358329, ['pale', 3, 2, 131.28, 1578.27, 9.27, 0xb4b1ae, 'Livingston County Title Co.']],
  [628793519, ['college', 4, 3, 131.43, 1602.55, 9.13, 0x66808c, 'Chillicothe Business College']],
  [991893068, ['hoods', 4, 3, 131.48, 1610.1, 9.13, 0x66808c, 'CHIROPRACTOR']],
  [203179482, ['donut', 0, 1, 98.18, 1633.08, 3.23, 0x934f39, 'DONUT PALACE']],
]);
const rect = (a, b, c, d) => [
  [a, b],
  [c, b],
  [c, d],
  [a, d],
];
const paving = (a, b, c, d, colour = '#c5bdb1', material = 'concrete') => ({
  poly: rect(a, b, c, d),
  colour,
  material,
  driveable: true,
});
export const civicSteps = { x: 168.62, z: 1578.095, width: 14.15, landing: 1.34, count: 8, tread: 0.331, rise: 0.172 };
export const civicFloor = (ground) => ground(civicSteps.x, civicSteps.z) + 0.026;
export function civicWalk(x, z, ground, heightAt) {
  const s = civicSteps,
    dist = s.x - x;
  if (dist < -0.13 || dist > s.landing + s.tread * s.count || Math.abs(s.z - z) > s.width / 2) return ground;
  return Math.max(ground, civicFloor(heightAt) + s.rise * (s.count - Math.max(0, dist - s.landing) / s.tread));
}

export function withCivicBlock(course) {
  if (course.origin?.e !== 452450 || course.origin.n !== 4406715 || course.civicHall || !course.southAtlas)
    return course;
  const active = new Set();
  const buildings = course.buildings.map((b) => {
    const row = sites.get(b.id);
    if (!row || b.fit || b.venueKey || b.frontage || b.door || b.civicBlock || b.style?.source) return b;
    let [key, i, j, x, z, height, tint, text] = row;
    if (!b.poly?.[j] || !b.poly[i] || Math.hypot(b.poly[i][0] - x, b.poly[i][1] - z) > 0.15) return b;
    const donut = key === 'donut';
    const ridge = donut ? 5.14 : height;
    const roof = donut ? 'gable' : 'flat';
    active.add(key);
    const site = { key, i, j, height, tint, text, kind: 'civic' };
    const result = {
      ...b,
      kind: key === 'hall' ? 'civic' : 'commercial',
      height,
      ridge,
      roof,
      storeys: key === 'hall' ? 3 : donut ? 1 : 2,
      style: { ...b.style, form: 'commercial', wall: 'brick', roof },
      civicBlock: site,
      roofParts: b.roofParts?.map((r) => ({ ...r, eave: height, ridge, type: roof, ridgeDir: null })),
    };
    if (donut) {
      // The old U-shaped outline occupied almost the entire paved court.
      result.formerCourt = b.poly;
      result.poly = rect(99.37, 1614.44, 122.34, 1623.53);
      site.i = 2;
      site.j = 1;
      result.roofParts = [
        { c: [110.855, 1618.985], w: 22.97, d: 9.09, type: roof, angle: 0, ridgeDir: 0, eave: height, ridge },
      ];
    }
    return result;
  });
  if (!active.size) return course;
  const pads = [],
    trees = [],
    props = [];
  // Follow the raised pavement skin, including the higher concrete at the shop.
  const paint = (a, b, c, d, lift = 0.089) =>
    props.push({ type: 'parking-paint', lift, x: (a + c) / 2, z: (b + d) / 2, a: [a, b], b: [c, d] });
  const light = (x, z) => props.push({ x, z, type: 'light', style: 'globe', heading: 0 });
  const tree = (x, z, h, r) => trees.push([x, z, h, r, 0]);
  if (active.has('hall')) {
    pads.push(
      paving(157.7, 1556.1, 161.18, 1593),
      paving(161.18, 1570.94, 168.64, 1585.16),
      paving(161.18, 1556.1, 192.9, 1562.95),
      paving(161.18, 1593.04, 192.9, 1595.55),
    );
    tree(159.23, 1566.29, 6.47, 1.61);
    tree(160.62, 1590.2, 6.86, 1.73);
    light(159.1, 1584.24);
    light(159.08, 1559.01);
  }
  if (active.has('bread')) {
    pads.push(
      paving(157.62, 1613, 162.64, 1632.66),
      paving(157.62, 1632.66, 180.14, 1637.65),
      paving(159.06, 1637.65, 180.14, 1641.96, '#8c8982', 'asphalt'),
    );
    light(158.56, 1627.42);
    light(158.63, 1608.82);
    for (let j = 0; j < 5; j++) paint(164.3 + 3.37 * j, 1637.72, 166.42 + 3.37 * j, 1641.93);
    tree(159.47, 1603.09, 5.38, 1.39);
    tree(167.31, 1636.28, 5.15, 1.28);
  }
  if (active.has('college')) {
    pads.push(paving(100.22, 1578.38, 131, 1595.87, '#99958d', 'asphalt'));
    tree(137.16, 1565.27, 4.47, 1.04);
    for (let i = 0; i < 9; i++) paint(103.63 + 3.13 * i, 1590.22, 103.63 + 3.13 * i, 1595.38);
    props.push({ type: 'hydrant', detail: 'flanged', x: 137.31, z: 1560.56, heading: 0 });
  }
  if (active.has('donut')) {
    pads.push(
      paving(98.16, 1610.15, 131, 1633.15),
      paving(131, 1618, 138.97, 1633.15),
      paving(98.16, 1633.15, 138.97, 1639.83),
      paving(97.9, 1648.65, 131.84, 1652.99),
    );
    tree(135.35, 1628.48, 5.43, 1.42);
    for (let i = 0; i < 6; i++) paint(103.62 + 3.41 * i, 1624.6, 103.62 + 3.41 * i, 1630.01, 0.114);
  }
  // Narrow peaks at the exact height and corners of masonry, not tree crowns.
  const peaks = [
    [125.5, 1558.5, 10.6, 1.5],
    [129.5, 1558.5, 10.85, 1.5, 1],
    [119.5, 1558.5, 10.15, 1.5, 1],
    [112.5, 1558.5, 9.92, 1.5],
    [124.5, 1579.5, 10.17, 1.5],
    [108.5, 1579.5, 9.95, 1.5],
    [114.5, 1579.5, 9.53, 2.5],
    [130.5, 1595.5, 10.18, 1.5, 1],
    [113.5, 1595.5, 9.31, 1.5],
    [119.5, 1595.5, 9.87, 2.5],
    [172.5, 1562.5, 13.99, 2],
    [179.5, 1562.5, 13.86, 2],
    [181.5, 1593.5, 13.2, 3],
    [173.5, 1593.5, 13.64, 3, 1],
    [175.5, 1604.5, 8.92, 1.5, 1],
    [178.5, 1602.5, 7.23, 1.5],
    [110.5, 1570.5, 9.17, 2], // white annex roof (5004)
  ];
  return {
    ...course,
    buildings,
    civicHall: active.has('hall'),
    surveyedStreetProps: [...(course.surveyedStreetProps ?? []), ...props],
    photoTrees: [...(course.photoTrees ?? []), ...trees],
    photoTreeExclusions: [...(course.photoTreeExclusions ?? []), ...peaks],
    features: { ...course.features, surveyedPavement: [...(course.features?.surveyedPavement ?? []), ...pads] },
  };
}

export function civicGround(grid, course, raw, contains) {
  const b = course.buildings?.find((v) => v.formerCourt);
  if (!grid || !raw || !b) return raw;
  // The source raster includes cells grazed by the old court edge. Repaint
  // the whole apron, including its one-cell fringe, preserving adjacent walls.
  const neighbours = course.buildings.filter(
    (v) => v !== b && v.poly?.some(([x, z]) => x >= 97 && x <= 133 && z >= 1609 && z <= 1635),
  );
  const out = groundCopy(raw);
  const { x0, z0, cell, w, h } = grid;
  for (let j = Math.max(0, Math.floor((1610 - z0) / cell)); j < Math.min(h, Math.ceil((1634 - z0) / cell)); j++) {
    for (let i = Math.max(0, Math.floor((98 - x0) / cell)); i < Math.min(w, Math.ceil((132 - x0) / cell)); i++) {
      const x = x0 + (i + 0.5) * cell,
        z = z0 + (j + 0.5) * cell,
        n = j * w + i;
      if (contains(x, z, b.poly)) out[n] = SURFACE.BUILDING;
      else if (out[n] === SURFACE.BUILDING && !neighbours.some((v) => contains(x, z, v.poly))) out[n] = SURFACE.PATH;
    }
  }
  return out;
}

// Called after the employment districts so existing garage save IDs stay fixed.
export function addCivicParking(course) {
  if (!course.civicHall || course.civicParking) return;
  const keys = new Set(course.buildings.map((b) => b.civicBlock?.key));
  const additions = [];
  if (keys.has('bread')) additions.push([167.12, 1639.76, -0.454, 1, 0xe3e1d8], [173.86, 1639.76, -0.454, 2, 0x5b3439]);
  if (keys.has('college'))
    additions.push(
      [108.34, 1592.84, Math.PI, 1, 0x514943],
      [114.58, 1592.84, 0.02, 2, 0x3a4145],
      [117.73, 1592.84, Math.PI, 1, 0xadadb2],
      [124, 1592.84, 3.12, 1, 0x4c5e6a],
    );
  if (keys.has('donut')) additions.push([108.74, 1627.37, 0.01, 1, 0xf0f2ec], [115.55, 1627.37, -0.04, 2, 0x35413f]);
  course.parked = [...(course.parked ?? []), ...additions];
  course.civicParking = additions;
}
