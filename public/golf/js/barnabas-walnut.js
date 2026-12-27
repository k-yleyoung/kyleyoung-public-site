import { Color } from 'three';
import { BARNABAS_FOOTPRINT, BARNABAS_HOME_ID } from './barnabas-home.js';
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { SURFACE, groundCopy } from './config.js';

const WALNUT = 199051757;
const WHITE_HOUSE = 851;
const STAR_HOUSE = 831;
const GREEN_HOUSE = 818;

// The line was classified as seven thin crowns in the 2020 returns. No trees stand on the photographed wire run.
const WIRE_RETURNS = [
  [-53.5, 1087.5, 11.7755, 2], [-53.5, 1054.5, 11.8170, 2], [-53.5, 1002.5, 11.2315, 2],
  [-53.5, 1026.5, 11.4301, 2], [-53.5, 1031.5, 11.3301, 2], [-52.5, 1077.5, 11.5206, 1.5],
  [-53.5, 1010.5, 11.3571, 2],
];
const WALNUT_POLES = [[-52.94, 1077.58, 'service loops'], [-53.04, 1054.38], [-53.87, 1020.54, 'service loops'], [-53.70, 979.62]];
const STAR = { type: 'walnut-porch-star', x: -61.65, z: 1025.57, y: 233.68 };
const white = '#e7e7dd';
const russet = '#75483b';

const garage = (z, width, sill, openDepth) => ({
  kind: 'garage-door', face: 'right', u: (1067.48 - z) / 26.1, wallAt: [-79.9, z], w: width, h: 2.02,
  sill, colour: '#d9d8d0', panel: 'sectional-glazed', ...(openDepth ? { openDepth } : {}),
});

function withWhiteHouse(b) {
  const southWindow = (u, w, y, h, gable = false) => ({
    kind: 'window', face: 'front', u, w, y, h, gable, style: 'double-hung', frame: white,
  });
  return {
    ...b, storeys: 2, height: 5.05,
    roofParts: b.roofParts.map(p => ({ ...p, roofColour: '#a49888' })),
    style: { ...b.style, source: 'seen', form: 'two-storey', storeys: 2, wall: 'siding', wall2: null,
      wallColour: '#d9dcdb', trim: white, roofColour: '#a49888', shutters: null, porch: 'none', frontWindows: 0 },
    fit: { ...b.fit, partsFromRoof: true, openings: 'partial', blankFaces: ['front', 'right'],
      features: [
        garage(1043.54, 2.67, 231.82), garage(1046.79, 2.78, 231.87, 2.25), garage(1050.06, 2.76, 231.97),
        { kind: 'door', face: 'right', u: .592, wallAt: [-80.0, 1052.02], w: .86, h: 1.95, colour: '#cdcfc4' },
        { kind: 'window', face: 'right', u: .16, wallAt: [-79.75, 1063.3], y: 2.78, w: .81, h: 1.24,
          style: 'double-hung', frame: white, gable: true },
        southWindow(.18, .68, .78, 1.16), southWindow(.32, .69, 3.13, 1.15, true), southWindow(.52, .67, 2.01, 1.12, true),
        { kind: 'door', face: 'front', u: .46, wallAt: [-86.47, 1067.36], w: .87, h: 2.02,
          colour: '#e6e5d8', glazedPanel: { tint: .40, stile: .11, sill: .74, frame: white }, coveredByPorch: true },
        { kind: 'porch', face: 'front', wallSpan: [[-91.17, 1067.40], [-80.34, 1067.21]], u0: .09, u1: .92,
          depth: 1.50, roof: 'shed', eave: 2.77, datum: 232.52, roofRise: .46, columns: 4, postWidth: .105,
          colour: white, trim: white, roofColour: '#a39680', concreteColour: '#85827b', railing: [.10, .20], stepAt: .46, treadWidth: 1.25 },
      ],
    },
  };
}

function withStarHouse(b) {
  return {
    ...b,
    style: { ...b.style, wallColour: '#a6b0b0', trim: '#e5e3d6', garage: { ...b.style.garage, type: 'none' } },
    fit: { ...b.fit, blankFaces: ['front'], features: [
      ...b.fit.features.filter(feature => feature.kind !== 'porch'),
      { kind: 'porch', wallSpan: [[-64.01, 1023.60], [-63.94, 1028.84]], face: 'front', u0: .53, u1: .96,
        depth: 2.17, roof: 'gable', eave: 2.66, datum: 230.84, roofRise: .59, trim: '#bcae9f',
        roofColour: '#998d7d', colour: russet, concreteColour: '#715848', columns: 3, postWidth: .105,
        railing: [.48, .98], stepAt: .65, treadWidth: 1.03 },
    ] },
  };
}

function withGreenHouse(b) {
  const oak = '#906c52';
  return {
    ...b,
    style: { ...b.style, source: 'seen', wall: 'siding', wallColour: '#b5afa2', trim: '#e1ddd0',
      roofColour: '#42736b', roofMaterial: 'metal', metalPanelWidth: .29, porch: 'none', frontWindows: 0 },
    fit: { ...b.fit, openings: 'partial', blankFaces: ['front'], floor: 231.11,
      foundation: { height: .75, colour: '#686d70' }, features: [
        { kind: 'window', face: 'front', u: .515, wallAt: [-69.73, 1009.42], w: 1.77, y: .74, h: 1.42,
          layout: 'arched-over-three', style: 'arched', frame: white },
        { kind: 'window', face: 'front', u: .205, wallAt: [-69.77, 1013.21], w: .73, y: .74, h: 1.14,
          style: 'double-hung', frame: white },
        { kind: 'door', face: 'front', u: .295, wallAt: [-69.88, 1012.16], w: .82, h: 2.03,
          colour: '#e4e1d3', coveredByPorch: true, glazedPanel: { tint: .34, stile: .1, sill: .78, frame: white } },
        { kind: 'porch', face: 'front', wallSpan: [[-69.74, 1010.81], [-69.87, 1015.62]], u0: .04, u1: .40,
          depth: 1.91, roof: 'shed', eave: 2.61, datum: 230.84, roofRise: .40, colour: oak, trim: '#45675a',
          concreteColour: '#82806f', roofColour: '#42736b', columns: 3, postWidth: .13,
          railing: [.26, .98], skirt: 'lattice', stepAt: .065, treadWidth: 1.12 },
      ] },
  };
}

const PAVEMENT = [
  { material: 'gravel', poly: [[-80.25, 1041.58], [-62.69, 1042.47], [-55.7, 1042.83], [-51.17, 1044.2],
    [-51.36, 1052.05], [-63.72, 1053.13], [-79.75, 1052.98]], colour: '#b6b0a0', traction: 'path' },
  { material: 'concrete', poly: [[-67.01, 1030.90], [-53.60, 1031.02], [-51.42, 1031.66], [-51.48, 1036.1],
    [-58.3, 1036.46], [-66.95, 1036.46]], colour: '#aea99a', traction: 'path' },
  { material: 'concrete', poly: [[-90.30, 1068.63], [-89.16, 1068.63], [-89.24, 1075.65], [-90.37, 1075.68]], traction: 'path' },
];

const buildingFits = new Map([[WHITE_HOUSE, withWhiteHouse], [STAR_HOUSE, withStarHouse], [GREEN_HOUSE, withGreenHouse]]);

export function withBarnabasWalnut(course) {
  if (!hasChillicotheCivicMap(course)) return course;
  const original = course.buildings?.find(row => row.id === BARNABAS_HOME_ID);
  if (!original || original.name !== 'Barnabas Home' || original.frontage === 'barnabas-home') return course;
  const buildings = course.buildings.map(building => {
    if (building === original) return { ...building, oldBarnabasFootprint: building.poly, poly: BARNABAS_FOOTPRINT,
      frontage: 'barnabas-home', height: 11.02, ridge: 14.85, storeys: 4,
      style: { ...building.style, source: 'seen', wall: 'block', wallColour: '#8292a1', roofColour: '#958678',
        roofMaterial: 'shingle', storeys: 4 } };
    const update = buildingFits.get(building.id);
    return update ? update(building) : building;
  });
  const roads = course.roads.map(road => road.id === WALNUT && road.pts[0][1] === 1080 && road.pts.at(-1)[1] === 974.3
    ? { ...road, utilityPoles: WALNUT_POLES } : road);
  return { ...course, buildings, roads,
    photoTreeExclusions: [...(course.photoTreeExclusions ?? []), ...WIRE_RETURNS],
    surveyedStreetProps: [...(course.surveyedStreetProps ?? []), STAR],
    features: { ...course.features, surveyedPavement: [...(course.features?.surveyedPavement ?? []), ...PAVEMENT] },
  };
}

export function withBarnabasGround(grid, course, land, contains) {
  const building = course.buildings?.find(row => row.frontage === 'barnabas-home');
  if (!building?.oldBarnabasFootprint || !grid || !land) return land;
  const { x0, z0, cell, w, h } = grid;
  const minI = Math.max(0, Math.floor((-115.4 - x0) / cell));
  const maxI = Math.min(w, Math.ceil((-99.4 - x0) / cell));
  const minJ = Math.max(0, Math.floor((1036.4 - z0) / cell));
  const maxJ = Math.min(h, Math.ceil((1071.7 - z0) / cell));
  let adjusted;
  for (let j = minJ; j < maxJ; j++) for (let i = minI; i < maxI; i++) {
    const index = j * w + i, x = x0 + (i + .5) * cell, z = z0 + (j + .5) * cell;
    if (land[index] !== SURFACE.BUILDING || contains(x, z, building.poly) || !contains(x, z, building.oldBarnabasFootprint)) continue;
    adjusted ??= groundCopy(land);
    adjusted[index] = SURFACE.ROUGH;
  }
  return adjusted ?? land;
}

export function buildWalnutPorchStar(buf, item, mat) {
  const center = [item.x, item.y, item.z];
  const ring = Array.from({ length: 10 }, (_, i) => {
    const angle = i * Math.PI / 5;
    const radius = i % 2 ? .18 : .39;
    return [item.x, item.y + radius * Math.cos(angle), item.z + radius * Math.sin(angle)];
  });
  const ivory = new Color('#e7d9b6').toArray();
  for (let i = 0; i < ring.length; i++) buf.face([center, ring[i], ring[(i + 1) % ring.length]], ivory, mat.PLAIN);
}
