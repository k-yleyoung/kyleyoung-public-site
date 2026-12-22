import { Color } from 'three';
import { hasChillicotheCivicMap } from './civic-geometry.js';
import { SURFACE } from './config.js';
import { MAT } from './houses.js';

const wise = 18569173;
const house = 68430691;
const carport = 545492974;

// A tall 2020 return over the grass is absent in both registered newer orthos and the street views.
const obsoleteTree = [634.5, 2054.5, 18.16, 7];

const curbsideWalk = (rows, width) => rows.map(([x, z]) => [[x, z + width / 2], [x, z - width / 2]]);
const walks = [
  { road: wise, kind: 'sidewalk', sections: curbsideWalk([[589.6, 2056.88], [611.7, 2056.72],
    [635.5, 2056.63], [659.7, 2056.52], [667.7, 2056.67]], 1.25) },
  { road: wise, kind: 'sidewalk', sections: curbsideWalk([[592.8, 2067.40], [605.5, 2067.20],
    [619.5, 2067.00], [629.2, 2066.78], [636.2, 2066.57]], 1.08) },
];

// Boards and corner returns trace the dark fence line in the registered leaf-off ortho.
const fences = [
  [[599.78, 2069.97], [611.76, 2069.99], [630.88, 2069.63]],
  [[639.73, 2069.76], [645.22, 2069.69], [645.66, 2093.50], [633.10, 2093.74]],
];

// Measured verge traces and the two optical views fix the closest staggered poles.
// Coordinates are base x/z, absolute top elevation, then the lean in x/z.
const poles = [
  [591.75, 2066.09, 244.50, -.12, -.09],
  [627.47, 2065.88, 243.94, -.19, .09],
  [649.15, 2065.28, 241.64, .14, .92],
  [676.68, 2065.45, 243.62, -.05, .00],
];

const fixtures = [
  ...fences.map(path => ({ kind: 'fence', x: path[1][0], z: path[1][1], path })),
  ...poles.map((pole, index) => ({ kind: 'pole', x: pole[0], z: pole[1], pole, index })),
  ...poles.slice(1).map((end, i) => ({ kind: 'wires', x: (poles[i][0] + end[0]) / 2,
    z: (poles[i][1] + end[1]) / 2, from: poles[i], to: end })),
  { kind: 'crossing', x: 662.22, z: 2068.42 },
  { kind: 'parking-sign', x: 626.42, z: 2067.21 },
  { kind: 'cover-trim', x: 651.4, z: 2081.7 },
].map(item => ({ type: 'wise-street-fixture', ...item }));

const yardFence = '#8b5144';
const cream = '#dfce9d';
const white = '#eeeee5';
const faceWindow = (face, u, width = .87) => ({
  kind: 'window', face, u, w: width, h: 1.30, y: .76,
  style: 'double-hung', shutters: '#e6e4d6', frame: '#e5e4dc',
});

function fitHouse(building) {
  // The mapped outline is the roof: the porch stands under its front slope, open between the posts (photo 0458).
  const roofOutline = [[631.04, 2069.55], [631.27, 2083.92], [639.99, 2083.78], [639.77, 2069.42]];
  const poly = [[631.05, 2071.75], [631.27, 2083.92], [639.99, 2083.78], [639.78, 2071.62]];
  return {
    ...building, poly, front: 6.279, door: [638.15, 2068.74, Math.PI],
    height: 3.45, ridge: 5.97, roof: 'hip', storeys: 1,
    roofParts: [{ c: [635.50, 2076.66], w: 8.72, d: 14.38, angle: 1.555, ridgeDir: .016,
      datum: 235.0, eave: 3.45, ridge: 5.97, type: 'hip', continuous: true,
      ridgeEnds: [[635.47, 2074.87], [635.53, 2078.30]] }],
    style: {
      ...building.style, source: 'seen', form: 'bungalow', storeys: 1,
      wall: 'siding', wallColour: cream, trim: white, roof: 'hip', roofColour: '#a6a69e',
      roofMaterial: 'shingle', porch: 'none', shrubs: 'none', garage: { type: 'none' }, chimney: 'none',
    },
    entryWalk: { material: 'concrete', path: [[637.98, 2066.1], [637.97, 2067.31], [638.16, 2067.69]], widths: [1.12, 1.12, 1.15] },
    fit: {
      ...building.fit, floor: 235.93, foundation: { colour: '#626b71', height: .92 },
      outlineWalls: true, surveyedRoofOutline: true, roofOutline, blankFaces: ['front', 'right', 'left'],
      features: [
        faceWindow('front', .2), { ...faceWindow('front', .68, 1.7), panes: [2, 2], shutters: null },
        faceWindow('right', .28), faceWindow('right', .47), faceWindow('left', .27), faceWindow('left', .70),
        { kind: 'door', face: 'front', u: .42, w: .90, h: 2.04, colour: '#5b4a42',
          glazedPanel: { tint: .38, stile: .11, sill: .78, frame: '#e5e5d9' }, coveredByPorch: true },
        { kind: 'porch', u0: .01, u1: .99, depth: 2.1, roof: 'main', surveyedSupports: true,
          trim: white, colour: '#e8e7dc',
          roofColour: '#afaeaa', concreteColour: '#777e84', columns: 4, postWidth: .105,
          railing: true, railPattern: 'cross', stepRails: true, stepRailColour: '#dfdfd5',
          treadWidth: 1.37, stepAt: .19 },
        { kind: 'chimney', pos: [635.06, 2074.72], w: .51, d: .52, datum: 235.0, height: 6.34,
          material: 'brick', colour: '#8f8371', capColour: '#a2a297' },
      ],
      planting: [
        { kind: 'hedge', face: 'front', u: .28, out: 2.15, w: 3.02, h: 1.18, colour: '#4d682c' },
        { kind: 'shrub', face: 'front', u: .09, out: 2.62, w: .82, h: .55, colour: '#718849' },
        { kind: 'shrub', face: 'front', u: .59, out: 2.36, w: .91, h: .65, colour: '#5b7836' },
      ],
    },
  };
}

function fitCover(building) {
  // Six short planes follow the rounded corrugated roof profile within the verified outline.
  const profile = [2.82, 3.37, 3.68, 3.79, 3.71, 3.44, 2.84];
  const roofParts = profile.slice(0, -1).map((west, i) => {
    const east = profile[i + 1];
    return { c: [648.43 + 1.0 * (i + .5), 2081.71 - .029 * i], w: 1.012, d: 7.54,
      angle: 1.543, ridgeDir: -.028, datum: 234.35, eave: Math.min(west, east),
      eaves: [west, east], type: 'shed', continuous: true };
  });
  return {
    ...building, kind: 'carport', door: null, closed: true, height: 2.82, ridge: 3.79,
    roof: 'gable', roofParts, coverThickness: .065, coverPostWidth: .09,
    coverPosts: [[648.48, 2078.10], [648.57, 2081.72], [648.66, 2085.18],
      [654.13, 2077.91], [654.24, 2081.56], [654.34, 2085.02]],
    style: { ...building.style, source: 'seen', form: 'carport', roof: 'gable',
      roofMaterial: 'metal', roofColour: '#929b95', trim: '#51665a', metalPanelWidth: .21 },
    fit: { ...building.fit, continuousCover: true },
  };
}

function adjustGround(grid, surface) {
  if (!grid || !(surface instanceof Uint8Array)) return;
  const { x0, z0, w, h, cell } = grid;
  const minColumn = Math.max(0, Math.floor((592 - x0) / cell));
  const maxColumn = Math.min(w, Math.ceil((668 - x0) / cell));
  const minRow = Math.max(0, Math.floor((2058 - z0) / cell));
  const maxRow = Math.min(h, Math.ceil((2086 - z0) / cell));
  for (let j = minRow; j < maxRow; j++) {
    const z = z0 + (j + .5) * cell;
    for (let i = minColumn; i < maxColumn; i++) {
      const x = x0 + (i + .5) * cell;
      const index = j * w + i;
      if (surface[index] === SURFACE.ROAD && z <= 2066.8) {
        const center = 2062.6 - .4 * (x - 586.5) / 85.4;
        const shoulder = Math.abs(z - center);
        if (shoulder > 2.9 && shoulder < 4.1) surface[index] = SURFACE.ROUGH;
      }
      if (surface[index] !== SURFACE.BUILDING) continue;
      const underCover = x >= 648.12 && x <= 654.61 && z >= 2077.55;
      const porch = x >= 631 && x <= 639.9 && z < 2069.45;
      if (underCover || porch) surface[index] = SURFACE.PATH;
    }
  }
}

export function withWiseStreetPhotoFits(course, surface) {
  if (!hasChillicotheCivicMap(course) || course.features?.wiseStreetFixtures
    || !course.buildings?.some(building => building.id === house)) return course;
  adjustGround(course.surface, surface);
  return {
    ...course,
    buildings: course.buildings.map(building => building.id === house ? fitHouse(building)
      : building.id === carport ? fitCover(building) : building),
    roads: course.roads.map(road => road.id === wise && road.pts[0][0] === 586.5 && road.pts.at(-1)[0] === 671.9
      ? { ...road, surface: 'concrete', width: 5.8, markings: 'none' } : road),
    frontagePavement: [...(course.frontagePavement ?? []), ...walks],
    photoTreeExclusions: [...(course.photoTreeExclusions ?? []), obsoleteTree],
    features: { ...course.features, wiseStreetFixtures: fixtures },
  };
}

const color = hex => new Color(hex).toArray();
const wood = color('#655446');
const groundWood = color('#6e604a');
const steel = color('#a1aba6');
const cables = color('#31312d');
const paleMetal = color('#c2c8bf');
const insideMetal = color('#6e857d');
const boards = [yardFence, '#955a48', '#895344', '#9b6350', '#8c5e50'].map(color);
const signPost = color('#9babb0');
const green = color('#1f624d');
const offWhite = color('#e9e8dd');
const red = color('#7e2928');

function poleTube(buf, base, tip, r0, r1, tone, material) {
  const ring = ([x, y, z], r) => Array.from({ length: 9 }, (_, i) => {
    const a = i * Math.PI * 2 / 9;
    return [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
  });
  const a = ring(base, r0), b = ring(tip, r1);
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length;
    buf.face([a[i], b[i], b[j], a[j]], tone, material,
      [[i / 9, base[1]], [i / 9, tip[1]], [j / 9, tip[1]], [j / 9, base[1]]]);
  }
  buf.face([...b].reverse(), tone, material);
}

function strand(buf, points, thickness, tone) {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const span = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const h = thickness / 2;
    const dx = span > .001 ? (b[2] - a[2]) * h / span : h;
    const dz = span > .001 ? (a[0] - b[0]) * h / span : 0;
    const vertical = [[a[0], a[1] - h, a[2]], [b[0], b[1] - h, b[2]],
      [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]]];
    const side = [[a[0] - dx, a[1], a[2] - dz], [b[0] - dx, b[1], b[2] - dz],
      [b[0] + dx, b[1], b[2] + dz], [a[0] + dx, a[1], a[2] + dz]];
    for (const quad of [vertical, side]) {
      buf.face(quad, tone, MAT.PLAIN);
      buf.face([...quad].reverse(), tone, MAT.PLAIN);
    }
  }
}

function wireRun(buf, from, to) {
  const span = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const sizes = [[.27, -.17, .034], [1.38, .035, .031], [1.68, .13, .028]];
  for (const [drop, offset, width] of sizes) {
    const segments = Math.ceil(span / 2.2);
    const run = Array.from({ length: segments + 1 }, (_, i) => {
      const t = i / segments;
      return [from[0] + from[3] + (to[0] + to[3] - from[0] - from[3]) * t,
        from[2] + (to[2] - from[2]) * t - drop - .69 * 4 * t * (1 - t),
        from[1] + from[4] + (to[1] + to[4] - from[1] - from[4]) * t + offset];
    });
    strand(buf, run, width, cables);
  }
}

function utilityPole(buf, ground, pole, extension) {
  const [x, z, top, leanX, leanZ] = pole;
  const y = ground(x, z);
  poleTube(buf, [x, y - .11, z], [x + leanX, top, z + leanZ], .141, .092, wood, MAT.WOOD);
  if (!extension) return;
  const mastX = x + .055, mastZ = z + .47;
  poleTube(buf, [mastX, y - .08, mastZ], [mastX, top - .98, mastZ], .042, .042, steel, MAT.METAL);
  for (const height of [top - 2.15, top - 4.65]) {
    strand(buf, [[x + leanX * .75, height - .26, z], [mastX, height, mastZ]], .055, steel);
  }
  for (const shift of [0, .065]) {
    const loop = Array.from({ length: 10 }, (_, i) => {
      const t = i / 9;
      return [x + leanX + (mastX - x - leanX) * t,
        top - .36 - .62 * t - .58 * Math.sin(t * Math.PI) - shift, z + (mastZ - z) * t + shift];
    });
    strand(buf, loop, .032, cables);
  }
}

function plankFence(buf, ground, path) {
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const count = Math.ceil(length / .145);
    const normal = [(a[1] - b[1]) / length, (b[0] - a[0]) / length];
    const point = (s, y, d) => [a[0] + (b[0] - a[0]) * s + normal[0] * d,
      y, a[1] + (b[1] - a[1]) * s + normal[1] * d];
    for (let j = 0; j < count; j++) {
      const start = (j + .027) / count, end = (j + .973) / count;
      const [x, , z] = point((start + end) / 2, 0, 0);
      const base = ground(x, z) - .022;
      const top = base + 1.83 + .023 * Math.sin(j * 1.86);
      const tint = boards[(i + j * 3) % boards.length];
      for (const side of [-1, 1]) {
        const corners = [point(start, base, .026 * side), point(end, base, .026 * side),
          point(end, top, .026 * side), point(start, top, .026 * side)];
        if (side > 0) corners.reverse();
        buf.face(corners, tint, MAT.WOOD, [[0, 0], [.145, 0], [.145, 1.83], [0, 1.83]]);
      }
      buf.face([point(start, top, -.026), point(start, top, .026),
        point(end, top, .026), point(end, top, -.026)], tint, MAT.WOOD);
    }
  }
}

function signBlade(buf, signs, x, z, y, width, height, bearing, label, kind, backing) {
  const dx = Math.cos(bearing), dz = Math.sin(bearing);
  const center = (s, h, o) => [x + dx * s - dz * o, y + h, z + dz * s + dx * o];
  for (const side of [-1, 1]) {
    const card = (w, h, offset) => [center(-side * w / 2, -h / 2, offset * side),
      center(side * w / 2, -h / 2, offset * side), center(side * w / 2, h / 2, offset * side),
      center(-side * w / 2, h / 2, offset * side)];
    buf.face(card(width, height, .019), backing, MAT.PLAIN);
    signs.push({ text: label, kind, corners: card(width - .035, height - .032, .025) });
  }
}

function crossingSigns(buf, signs, ground, x, z) {
  const y = ground(x, z);
  poleTube(buf, [x, y - .15, z], [x, y + 2.98, z], .041, .041, signPost, MAT.METAL);
  signBlade(buf, signs, x, z, y + 2.895, 1.18, .214, -.006, 'W WISE ST', 'route-guide', green);
  signBlade(buf, signs, x, z, y + 2.664, 1.10, .20, Math.PI / 2, 'MARTIN ST', 'route-guide', green);
}

function parkingSign(buf, signs, ground, x, z) {
  const y = ground(x, z);
  poleTube(buf, [x, y - .06, z], [x, y + 2.05, z], .045, .042, offWhite, MAT.WOOD);
  signBlade(buf, signs, x, z, y + 1.89, .35, .51, .28, 'NO PARKING', 'regulatory', red);
}

function siding(buf, x, z0, z1, y0, y1, tint, thickness = 0) {
  const low = [x, y0, z0], high = [x, y1, z0];
  const endLow = [x + thickness, y0, z1], endHigh = [x + thickness, y1, z1];
  const corners = [low, endLow, endHigh, high];
  const texture = [[0, 0], [0, z1-z0], [y1-y0, z1-z0], [y1-y0, 0]];
  buf.face(corners, tint, MAT.METAL, texture);
  buf.face([...corners].reverse(), tint, MAT.METAL, [...texture].reverse());
}

function coverTrim(buf, ground) {
  siding(buf, 654.31, 2077.95, 2085.30, 235.72, 237.16, paleMetal, .18);
  siding(buf, 648.41, 2078.14, 2085.52, 235.95, 237.14, insideMetal, .18);
  const x = 654.32;
  const z = 2078.42;
  const y = ground(x, z) + .12;
  const panelWidth = .84, panelHeight = 1.33;
  for (let i = -8; i < 8; ++i) {
    for (const side of [-1, 1]) {
      const offset = i * .13;
      const start = Math.max(0, -offset), end = Math.min(panelHeight, panelWidth - offset);
      if (end <= start) continue;
      const point = t => [x + .024 * side, y + t, z + (side > 0 ? t + offset : panelWidth - t - offset)];
      strand(buf, [point(start), point(end)], .031, offWhite);
    }
  }
  poleTube(buf, [x, y - .05, z], [x, y + panelHeight, z], .039, .039, groundWood, MAT.WOOD);
}

export function buildWiseStreetFixture(buf, world, item, signs) {
  const ground = (x, z) => world.terrainHeightAt(x, z);
  if (item.kind === 'fence') plankFence(buf, ground, item.path);
  else if (item.kind === 'pole') utilityPole(buf, ground, item.pole, item.index === 1);
  else if (item.kind === 'wires') wireRun(buf, item.from, item.to);
  else if (item.kind === 'crossing') crossingSigns(buf, signs, ground, item.x, item.z);
  else if (item.kind === 'parking-sign') parkingSign(buf, signs, ground, item.x, item.z);
  else if (item.kind === 'cover-trim') coverTrim(buf, ground);
}
