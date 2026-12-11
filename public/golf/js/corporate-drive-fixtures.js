import * as THREE from 'three';
import { MAT } from './houses.js';

const color = hex => new THREE.Color(hex).toArray();
const steel = color('#d4d9da');
const belt = color('#bec5c7');
const roof = color('#c4c9c8');
const rails = color('#a2adb2');
const base = color('#9e9e92');
const plate = color('#e2e4df');
const plateEdge = color('#949da0');
const navy = color('#243747');
const fascia = color('#243f62');
const blue = color('#3c6790');
const sides = 32;

function revolvedSurface(buf, point, lowRadius, lowY, highRadius, highY, tint, segments = sides) {
  const positions = [];
  const normals = [];
  const indices = [];
  const rise = highY - lowY;
  const run = lowRadius - highRadius;
  const slope = Math.hypot(rise, run);
  for (let i = 0; i < segments; i++) {
    const angle = i * 2 * Math.PI / segments;
    positions.push(point(lowRadius, angle, lowY), point(highRadius, angle, highY));
    const normal = [Math.cos(angle) * rise / slope, run / slope, Math.sin(angle) * rise / slope];
    normals.push(normal, normal);
    const here = i * 2;
    const next = ((i + 1) % segments) * 2;
    indices.push(here, here + 1, next + 1, here, next + 1, next);
  }
  buf.smoothSurface(positions, normals, indices, tint, MAT.PLAIN);
}

function bar(buf, start, end, width, tint) {
  const a = new THREE.Vector3(...start);
  const b = new THREE.Vector3(...end);
  const along = b.clone().sub(a).normalize();
  const normal = Math.abs(along.y) > 0.85 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const u = normal.cross(along).normalize().multiplyScalar(width / 2);
  const v = along.clone().cross(u);
  const rim = p => [[1, 1], [-1, 1], [-1, -1], [1, -1]]
    .map(([s, t]) => p.clone().addScaledVector(u, s).addScaledVector(v, t).toArray());
  const near = rim(a);
  const far = rim(b);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    buf.face([near[i], near[j], far[j], far[i]], tint, MAT.PLAIN);
  }
  buf.face(near.reverse(), tint, MAT.PLAIN);
  buf.face(far, tint, MAT.PLAIN);
}

function buildSilo(buf, world, { x, z, radius, eave, top, ladder }) {
  const ground = world.terrainHeightAt(x, z);
  const point = (r, angle, y) => [x + r * Math.cos(angle), y, z + r * Math.sin(angle)];
  const surface = (r0, y0, r1, y1, tint) => revolvedSurface(buf, point, r0, y0, r1, y1, tint);
  surface(radius + 0.095, ground - 0.06, radius + 0.095, ground + 0.26, base);
  surface(radius, ground + 0.22, radius, eave - 0.06, steel);
  for (let y = ground + 2.5; y < eave - 0.35; y += 2.56) {
    surface(radius + 0.013, y, radius + 0.013, y + 0.027, belt);
  }
  surface(radius + 0.047, eave - 0.14, radius + 0.047, eave, belt);
  surface(radius + 0.047, eave, 0.31, eave + 0.48, roof);
  surface(0.31, eave + 0.46, 0.31, eave + 0.68, rails);
  buf.face(Array.from({ length: 12 }, (_, i) => point(0.31, -i * Math.PI / 6, eave + 0.68)), roof, MAT.PLAIN);

  const railRadius = radius - 0.09;
  for (const height of [top - 0.64, top - 0.048]) {
    surface(railRadius, height, railRadius, height + 0.048, rails);
  }
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    bar(buf, point(railRadius, angle, eave + 0.04), point(railRadius, angle, top), 0.044, rails);
  }

  const ladderPoint = (along, out, y) => [x + Math.cos(ladder) * (radius + out) - Math.sin(ladder) * along,
    y, z + Math.sin(ladder) * (radius + out) + Math.cos(ladder) * along];
  const ladderBase = ground + 1.34;
  for (const side of [-0.21, 0.21]) {
    bar(buf, ladderPoint(side, 0.16, ladderBase), ladderPoint(side, 0.16, top - 0.06), 0.047, rails);
    for (let y = ladderBase + 0.18; y < eave; y += 3.24) {
      bar(buf, ladderPoint(side, 0.015, y), ladderPoint(side, 0.17, y), 0.052, rails);
    }
  }
  for (let y = ladderBase + 0.19; y < eave; y += 0.37) {
    bar(buf, ladderPoint(-0.21, 0.17, y), ladderPoint(0.21, 0.17, y), 0.029, rails);
  }
}

const wordmark = [
  // The facility name is drawn with flat strokes on its panel, without an image asset.
  [[[0.09, 0.60], [0.20, 0.69], [0.44, 0.69], [0.53, 0.57], [0.53, 0.03]], [[0.53, 0.51], [0.20, 0.49], [0.09, 0.38], [0.09, 0.14], [0.20, 0.04], [0.41, 0.04], [0.53, 0.15]]],
  [[[0.04, 0.03], [0.04, 0.69]], [[0.04, 0.54], [0.19, 0.69], [0.33, 0.69], [0.40, 0.56], [0.40, 0.03]], [[0.40, 0.54], [0.55, 0.69], [0.68, 0.69], [0.76, 0.56], [0.76, 0.03]]],
  [[[0.08, 0.38], [0.54, 0.38], [0.54, 0.50], [0.43, 0.66], [0.23, 0.69], [0.09, 0.57], [0.06, 0.19], [0.19, 0.04], [0.44, 0.04], [0.54, 0.11]]],
  [[[0.08, 0.03], [0.08, 0.69]], [[0.08, 0.52], [0.23, 0.68], [0.40, 0.68]]],
  [[[0.13, 0.03], [0.13, 0.66]], [[0.13, 0.84], [0.13, 0.91]]],
  [[[0.51, 0.60], [0.40, 0.69], [0.20, 0.69], [0.06, 0.53], [0.06, 0.20], [0.20, 0.04], [0.40, 0.04], [0.51, 0.13]]],
  [[[0.23, 0.69], [0.42, 0.69], [0.56, 0.54], [0.56, 0.19], [0.42, 0.04], [0.23, 0.04], [0.08, 0.19], [0.08, 0.54], [0.23, 0.69]]],
  [[[0.12, 0.95], [0.12, 0.12], [0.18, 0.04], [0.26, 0.04]]],
  [[[0.53, 0.95], [0.53, 0.03]], [[0.53, 0.53], [0.42, 0.69], [0.22, 0.69], [0.07, 0.54], [0.07, 0.20], [0.20, 0.04], [0.40, 0.04], [0.53, 0.20]]],
];

function facingNorth({ x, z, elevation, bearing }) {
  return (u, y, out = 0) => [x - u * Math.cos(bearing) + out * Math.sin(bearing), elevation + y,
    z - u * Math.sin(bearing) - out * Math.cos(bearing)];
}

function buildOfficeFascia(buf, item) {
  const face = facingNorth(item);
  const { width, height } = item;
  buf.face([face(-width / 2, -height / 2), face(width / 2, -height / 2),
    face(width / 2, height / 2), face(-width / 2, height / 2)], fascia, MAT.METAL,
    [[0, 0], [width, 0], [width, height], [0, height]]);
}

function buildWarehouseSign(buf, item) {
  const face = facingNorth(item);
  const { width, height } = item;
  const rectangle = (left, bottom, right, top, out, tint) => {
    buf.face([face(left, bottom, out), face(right, bottom, out), face(right, top, out), face(left, top, out)], tint, MAT.PLAIN);
  };
  const line = (start, end, w, tint) => {
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    const length = Math.hypot(dx, dy);
    const u = -dy * w / (length * 2);
    const v = dx * w / (length * 2);
    buf.face([face(start[0] + u, start[1] + v, 0.038), face(start[0] - u, start[1] - v, 0.038),
      face(end[0] - u, end[1] - v, 0.038), face(end[0] + u, end[1] + v, 0.038)], tint, MAT.PLAIN);
  };
  rectangle(-width / 2, -height / 2, width / 2, height / 2, 0.014, plateEdge);
  rectangle(-width / 2 + 0.036, -height / 2 + 0.036, width / 2 - 0.036, height / 2 - 0.036, 0.028, plate);
  let left = -3.91;
  wordmark.forEach((strokes, index) => {
    for (const stroke of strokes) {
      const points = stroke.map(([u, y]) => [left + u * 1.25, -0.84 + y * 1.18]);
      for (let i = 1; i < points.length; i++) line(points[i - 1], points[i], 0.128, navy);
    }
    left += [0.94, 1.18, 0.98, 0.78, 0.53, 0.96, 0.98, 0.52, 0.92][index];
  });
  const mark = [[-1.79, 0.36], [-0.81, 0.50], [-0.25, 0.82], [0, 0.98], [0.30, 0.77], [0.88, 0.49], [1.76, 0.36]];
  for (let i = 1; i < mark.length; i++) line(mark[i - 1], mark[i], 0.073, blue);
  const point = (r, a) => face(r * Math.cos(a), 0.71 + r * Math.sin(a), 0.043);
  buf.face(Array.from({ length: 16 }, (_, i) => point(0.32, Math.PI * i / 8)), blue, MAT.PLAIN);
}

export function buildCorporateDriveFixture(buf, world, item) {
  if (item.kind === 'silo') buildSilo(buf, world, item);
  else if (item.kind === 'office-fascia') buildOfficeFascia(buf, item);
  else if (item.kind === 'warehouse-sign') buildWarehouseSign(buf, item);
}
