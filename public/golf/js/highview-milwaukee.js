import { Color } from 'three';
import { SURFACE } from './config.js';
import { MAT } from './houses.js';

const hallId = 2428174752;
const coverId = 2452204245;
const wallX = z => 1645.21 + (z - 1493.82) * .0292;
const porchFront = z => 1640.42 + (z - 1505.98) * .023;
const coverNorth = 1505.98;
const coverSouth = 1514.14;
const coverRidge = 1510.26;
const roofEave = 231.96;
const roofPeak = 233.31;
const coverOutline = [
  [porchFront(coverNorth), coverNorth], [porchFront(coverSouth), coverSouth],
  [wallX(coverSouth) + .025, coverSouth], [wallX(coverNorth) + .025, coverNorth],
];

// The lawn strips on either side of the main ramp remain separate from the concrete.
const forecourt = [
  [[1637.52, 1507.76], [1640.20, 1507.71], [1640.42, 1506.38], [1645.67, 1506.26],
    [1645.86, 1513.90], [1641.11, 1513.95], [1639.84, 1511.33], [1637.60, 1511.37]],
  [[1640.70, 1513.84], [1645.85, 1513.75], [1646.18, 1524.93], [1642.46, 1525.92],
    [1638.41, 1526.12], [1638.32, 1521.63], [1640.12, 1519.73]],
  [[1640.70, 1485.77], [1645.21, 1485.61], [1645.46, 1506.37], [1640.28, 1506.40],
    [1640.08, 1495.02]],
];

function fitCover(building) {
  return {
    ...building, kind: 'carport', closed: true, door: null, height: 3.91, ridge: 5.26,
    roofParts: [{
      c: [1643.08, 1510.02], w: 5.40, d: 8.16, angle: 1.548, ridgeDir: 1.548,
      datum: 228.05, eave: 3.91, eaves: [3.91, 3.91], ridge: 5.26,
      ridgeAt: [1642.40, coverRidge], type: 'gable', continuous: true,
    }],
    coverThickness: .10,
    style: { ...building.style, source: 'seen', form: 'carport', roof: 'gable',
      roofMaterial: 'metal', roofColour: '#815b65', trim: '#76515d', metalPanelWidth: .34 },
    fit: { ...building.fit, roofOutline: coverOutline, surveyedRoofOutline: true, continuousCover: true },
  };
}

export function withHighviewMilwaukee(area) {
  if (!area?.buildings || area.features?.highviewMilwaukeeFixtures
    || !area.buildings.some(row => row.id === hallId) || !area.buildings.some(row => row.id === coverId)) return area;
  return {
    ...area,
    buildings: area.buildings.map(row => row.id === coverId ? fitCover(row) : row),
    features: {
      ...area.features,
      surveyedPavement: [...(area.features?.surveyedPavement ?? []), ...forecourt.map(poly => ({
        material: 'concrete', colour: '#c9c3b6', traction: 'path', lift: .054, poly,
      }))],
      highviewMilwaukeeFixtures: [{ type: 'highview-milwaukee-fixture', x: 1644.0, z: 1510.0 }],
    },
  };
}

function contains(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if ((a[1] > z) !== (b[1] > z) && x < a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1])) inside = !inside;
  }
  return inside;
}

export function withHighviewMilwaukeeSurface(area, land) {
  if (!area?.features?.highviewMilwaukeeFixtures || !(land instanceof Uint8Array) || !area.surface) return land;
  const { x0, z0, cell, w, h } = area.surface;
  const left = Math.max(0, Math.floor((1637.4 - x0) / cell));
  const right = Math.min(w, Math.ceil((1646.2 - x0) / cell));
  const top = Math.max(0, Math.floor((1485.4 - z0) / cell));
  const bottom = Math.min(h, Math.ceil((1526.2 - z0) / cell));
  if (left >= right || top >= bottom) return land;
  const result = land.slice();
  for (let j = top; j < bottom; j++) {
    const z = z0 + (j + .5) * cell;
    for (let i = left; i < right; i++) {
      const x = x0 + (i + .5) * cell;
      if (x >= wallX(z) - .04) continue;
      const index = j * w + i;
      const underCover = contains(x, z, coverOutline);
      if (result[index] === SURFACE.BUILDING && !underCover) continue;
      if ([SURFACE.ROUGH, SURFACE.BUILDING].includes(result[index])
        && (underCover || forecourt.some(poly => contains(x, z, poly)))) result[index] = SURFACE.PATH;
    }
  }
  return result;
}

const color = hex => new Color(hex).toArray();
const white = color('#edeee8');
const ivory = color('#dce0d9');
const trim = color('#77535e');
const brick = color('#9b6757');
const centerBrick = color('#8b5a4e');
const dark = color('#4f5552');
const steel = color('#abb6b3');
const lamp = color('#e7dcc1');

// Faces have metre UVs so the brick and standing seam patterns match their adjoining surfaces.
function vertical(buf, at, z0, z1, y0, y1, tint, material) {
  buf.face([at(z0, y0), at(z1, y0), at(z1, y1), at(z0, y1)], tint, material,
    [[z0, y0], [z1, y0], [z1, y1], [z0, y1]]);
}

function block(buf, x0, x1, z0, z1, y0, y1, tint, material = MAT.PLAIN) {
  const plan = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const p = y => plan.map(([x, z]) => [x, y, z]);
  const lower = p(y0), upper = p(y1);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const span = Math.hypot(plan[j][0] - plan[i][0], plan[j][1] - plan[i][1]);
    buf.face([lower[j], lower[i], upper[i], upper[j]], tint, material,
      [[span, 0], [0, 0], [0, y1-y0], [span, y1-y0]]);
  }
  buf.face([...upper].reverse(), tint, material, [...plan].reverse());
}

function glazing(buf, at, z0, z1, bottom, top, double = false) {
  vertical(buf, (z, y) => at(z, y, .035), z0, z1, bottom, top, white, MAT.PLAIN);
  const leaf = (z1 - z0) / (double ? 2 : 1);
  const frame = double ? .065 : .042;
  for (let z = z0; z < z1 - .01; z += leaf) {
    const panes = double ? [[bottom+.23, bottom+.88], [bottom+.96, top-.07]] : [[bottom+.08, top-.064]];
    for (const [low, high] of panes) {
      const pane = (x, y) => at(x, y, .046);
      buf.face([pane(z+frame, low), pane(z+leaf-frame, low), pane(z+leaf-frame, high), pane(z+frame, high)],
        [0, 0, double ? .33 : .49], MAT.GLASS, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
  }
  if (double) {
    const center = (z0 + z1) / 2;
    for (const z of [center-.16, center+.11]) {
      vertical(buf, (s, y) => at(s, y, .071), z, z+.05, bottom+.89, bottom+1.02, steel, MAT.METAL);
    }
  }
}

function westFace(buf, ground) {
  const at = (z, y, out = .062) => [wallX(z) - out, y, z];
  for (let z = 1493.91; z < 1524.28; z += 1.72) {
    const end = Math.min(z + 1.72, 1524.28);
    const g0 = ground(wallX(z)-.19, z) - .08;
    const g1 = ground(wallX(end)-.19, end) - .08;
    buf.face([at(z, g0), at(end, g1), at(end, 229.09), at(z, 229.09)], brick,
      MAT.VARIEGATED_BRICK, [[z, g0], [end, g1], [end, 229.09], [z, 229.09]]);
    vertical(buf, (s, y) => at(s, y, .086), z, end, 229.06, 229.14, brick, MAT.BRICK);
  }
  const center = 1509.91, north = center-2.09, south = center+2.09;
  const panel = [[north, 228.28], [south, 228.28], [south, 236.32], [center, 236.94], [north, 236.32]];
  const brickFace = (z, y) => at(z, y, .106);
  buf.face(panel.map(([z, y]) => brickFace(z, y)), centerBrick, MAT.VARIEGATED_BRICK, panel);

  glazing(buf, (z, y, o) => at(z, y, .092 + o), center-.96, center+.96, 228.32, 230.47, true);
  for (const z of [1497.28, 1502.83, 1515.83, 1520.89]) {
    glazing(buf, (s, y, o) => at(s, y, .062 + o), z-.282, z+.282, 228.81, 230.25);
  }
  for (const z of [center-1.48, center+1.48]) {
    const x = wallX(z)-.15;
    block(buf, x-.12, x-.01, z-.075, z+.075, 230.21, 230.45, dark);
    block(buf, x-.131, x-.07, z-.053, z+.053, 230.27, 230.41, lamp);
  }
  const crossX = wallX(center) - .17;
  block(buf, crossX-.095, crossX, center-.087, center+.087, 234.28, 236.20, white);
  block(buf, crossX-.108, crossX-.005, center-.70, center+.70, 235.44, 235.58, white);
}

function entryCover(buf, ground) {
  const front = (z, y, out = 0) => [porchFront(z)-out, y, z];
  const ceiling = 231.82;
  const peaks = [[coverNorth, roofEave], [coverRidge, roofPeak], [coverSouth, roofEave]];
  for (let i = 1; i < peaks.length; i++) {
    const [[a, ya], [b, yb]] = peaks.slice(i-1, i+1);
    buf.face([front(a, ceiling), front(b, ceiling), front(b, yb-.05), front(a, ya-.05)], ivory,
      MAT.METAL, [[a, 0], [b, 0], [b, yb-ceiling], [a, ya-ceiling]]);
    buf.face([front(a, ya-.143, .039), front(b, yb-.143, .039),
      front(b, yb+.039, .039), front(a, ya+.039, .039)], trim, MAT.PLAIN);
  }
  const soffit = [[wallX(coverNorth), ceiling, coverNorth], [wallX(coverSouth), ceiling, coverSouth],
    front(coverSouth, ceiling), front(coverNorth, ceiling)];
  buf.face(soffit, ivory, MAT.METAL, soffit.map(([x, , z]) => [z, x]));

  for (const z of [1506.32, 1513.78]) {
    const x = porchFront(z) + .31;
    const y = ground(x, z) + .075;
    block(buf, x-.212, x+.212, z-.21, z+.21, y-.05, y+.28, white, MAT.CONCRETE);
    block(buf, x-.122, x+.122, z-.12, z+.12, y+.27, ceiling+.035, white);
    block(buf, x-.162, x+.162, z-.161, z+.161, ceiling-.142, ceiling, ivory);
    const side = z < coverRidge ? -1 : 1;
    block(buf, x-.176, x-.108, z+side*.176-.032, z+side*.176+.032, y+.09, ceiling-.028, ivory, MAT.METAL);
  }
}

function steeple(buf) {
  const x = 1651.40, z = 1510.01;
  block(buf, x-.46, x+.46, z-.45, z+.45, 236.93, 237.96, white, MAT.METAL);
  const foot = [[x-.39, 237.93, z-.39], [x+.39, 237.93, z-.39],
    [x+.39, 237.93, z+.39], [x-.39, 237.93, z+.39]];
  const point = [x-.035, 243.64, z-.028];
  for (let i = 0; i < foot.length; i++) buf.face([foot[i], point, foot[(i+1)%foot.length]], white, MAT.METAL);
}

function rampRail(buf, ground) {
  const corners = [[1637.71, 1507.73], [1640.29, 1507.67], [1641.79, 1506.39]];
  for (let i = 1; i < corners.length; i++) {
    const [[ax, az], [bx, bz]] = corners.slice(i-1, i+1);
    const len = Math.hypot(bx-ax, bz-az);
    const steps = Math.ceil(len / 1.26);
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      const x = ax+(bx-ax)*t, z = az+(bz-az)*t;
      const y = ground(x, z)+.045;
      block(buf, x-.023, x+.023, z-.023, z+.023, y, y+.94, dark, MAT.METAL);
    }
    for (const height of [.55, .92]) {
      const y0 = ground(ax, az)+height, y1 = ground(bx, bz)+height;
      const half = .021;
      const edge = [[ax, y0-half, az], [bx, y1-half, bz], [bx, y1+half, bz], [ax, y0+half, az]];
      const top = [[ax, y0+half, az-half], [bx, y1+half, bz-half],
        [bx, y1+half, bz+half], [ax, y0+half, az+half]];
      for (const face of [edge, top]) {
        buf.face(face, dark, MAT.METAL);
        buf.face([...face].reverse(), dark, MAT.METAL);
      }
    }
  }
}

function roadsideSign(buf, ground, signs) {
  const a = [1638.67, 1508.93], b = [1639.14, 1510.28];
  const y = ground((a[0]+b[0])/2, (a[1]+b[1])/2);
  for (const [x, z] of [a, b]) {
    block(buf, x-.060, x+.060, z-.060, z+.060, y-.12, y+2.13, ivory, MAT.WOOD);
    block(buf, x-.081, x+.081, z-.081, z+.081, y+2.08, y+2.15, white);
  }
  const xAt = (s) => a[0]+(b[0]-a[0])*s;
  const zAt = (s) => a[1]+(b[1]-a[1])*s;
  const point = (s, h, off) => [xAt(s)+off, y+h, zAt(s)];
  const backing = [point(.04, 1.02, -.021), point(.96, 1.02, -.021),
    point(.96, 2.00, -.021), point(.04, 2.00, -.021)];
  buf.face(backing, ivory, MAT.PLAIN);
  buf.face([...backing].reverse(), ivory, MAT.PLAIN);
  signs.push({ kind: 'church', lines: ['Highview', 'Baptist', 'Church'],
    corners: [point(.071, 1.055, -.028), point(.929, 1.055, -.028),
      point(.929, 1.965, -.028), point(.071, 1.965, -.028)] });
}

export function buildHighviewMilwaukeeFixture(buf, world, item, signs) {
  if (item.type !== 'highview-milwaukee-fixture') return;
  const ground = (x, z) => world.terrainHeightAt(x, z);
  westFace(buf, ground);
  entryCover(buf, ground);
  steeple(buf);
  rampRail(buf, ground);
  roadsideSign(buf, ground, signs);
}
