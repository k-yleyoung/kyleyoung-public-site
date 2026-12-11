import * as THREE from 'three';
import { MAT } from './houses.js';

const linear = hex => new THREE.Color(hex).toArray();
const bark = ['#6e6555', '#817664', '#968b77', '#665e50', '#a99b82', '#776c5d'].map(linear);
const stumpEnd = linear('#9b8164');
const weatheredPole = ['#918f80', '#929081', '#9c9a8a', '#939284'].map(linear);
const markerFinish = linear('#a5a78a');
const markerCap = linear('#d6d9c9');
const markerStripe = linear('#cb6336');
const steel = ['#78838b', '#a7b1b6', '#909ea9', '#9ca9b2'].map(linear);
const throat = linear('#303738');
const rock = ['#d7d3c6', '#dfdccf', '#c9c7ba', '#edebe1', '#bab9ac'].map(linear);
const aggregate = linear('#e1ded2');
const braceColour = linear('#585d55');
const insulatorColour = linear('#454341');
const conductorColour = linear('#525550');
const hangerLength = 0.73;

function stem(buf, points, sides = 11, colours = bark) {
  const rings = points.map(([x, y, z, radius], ring) => Array.from({ length: sides }, (_, side) => {
    const angle = 2 * Math.PI * side / sides;
    const edge = radius * (1 + 0.10 * Math.sin(side * 2.7 + 0.54 * ring));
    return [x + Math.cos(angle) * edge, y + radius * 0.15 * Math.sin(side * 2), z + Math.sin(angle) * edge];
  }));
  for (let ring = 1; ring < rings.length; ring++) {
    const low = rings[ring - 1];
    const high = rings[ring];
    for (let side = 0; side < sides; side++) {
      const next = (side + 1) % sides;
      const uv = [[side * 0.21, low[side][1]], [next * 0.21, low[next][1]],
        [next * 0.21, high[next][1]], [side * 0.21, high[side][1]]];
      buf.face([low[side], high[side], high[next], low[next]], colours[(side + ring * 2) % colours.length], MAT.WOOD,
        [uv[0], uv[3], uv[2], uv[1]]);
    }
  }
  const cut = rings.at(-1);
  const [x, y, z] = points.at(-1);
  for (let side = 0; side < sides; side++) {
    buf.face([[x, y + 0.035, z], cut[(side + 1) % sides], cut[side]], stumpEnd, MAT.PLAIN);
  }
}

const snagBark = linear('#948c7e');
const dryWood = linear('#c7ab8a');
const scar = linear('#524b40');

function barkTube(buf, samples, ground, sides, trunk) {
  const path = new THREE.CatmullRomCurve3(samples.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const east = new THREE.Vector3(1, 0, 0);
  const segments = (samples.length - 1) * 5;
  const rings = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const center = path.getPoint(t);
    const tangent = path.getTangent(t);
    const across = east.clone().addScaledVector(tangent, -tangent.x).normalize();
    const around = across.clone().cross(tangent);
    const part = Math.min(samples.length - 2, Math.floor(i / 5));
    const r = THREE.MathUtils.lerp(samples[part][3], samples[part + 1][3], i / 5 - part);
    rings.push(Array.from({ length: sides }, (_, j) => {
      const theta = 2 * Math.PI * j / sides;
      const wave = 1 + 0.096 * Math.sin(theta * 3 + t) + 0.072 * Math.sin(theta * 7 + 4.2 * t)
        + 0.036 * Math.cos(theta * 13 - 5.3 * t);
      const westFace = Math.max(0, -Math.cos(theta));
      const highScar = Math.exp(-((center.y - ground - 10.7) ** 2) / 1.6) * westFace ** 7;
      const lowScar = Math.exp(-((center.y - ground - 5.1) ** 2) / 2.1) * Math.max(0, Math.sin(theta)) ** 5;
      const inset = trunk ? highScar * 0.22 + lowScar * 0.14 : 0;
      return center.clone().addScaledVector(across, Math.cos(theta) * r * (wave - inset))
        .addScaledVector(around, Math.sin(theta) * r * (wave - inset));
    }));
  }

  const start = buf.pos.length / 3;
  const arc = (2 * Math.PI * Math.min(0.71, samples[0][3])) / sides;
  for (let i = 0; i <= segments; i++) {
    const prev = rings[Math.max(0, i - 1)];
    const next = rings[Math.min(segments, i + 1)];
    for (let j = 0; j <= sides; j++) {
      const column = j % sides;
      const point = rings[i][column];
      const theta = 2 * Math.PI * column / sides;
      const along = next[column].clone().sub(prev[column]);
      const across = rings[i][(column + 1) % sides].clone().sub(rings[i][(column + sides - 1) % sides]);
      const normal = along.cross(across).normalize();
      const west = Math.max(0, -Math.cos(theta));
      const height = point.y - ground;
      const bareStrip = trunk ? Math.max(0, Math.sin(theta)) ** 7 * Math.exp(-((height - 5.6) ** 2) / 19) : 0;
      const notch = trunk ? Math.exp(-((height - 10.9) ** 2) / 0.95) * west ** 8 : 0;
      const pigment = snagBark.map((value, channel) => THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(value, dryWood[channel], bareStrip), scar[channel], notch * 0.82));
      buf.vertex(point.toArray(), normal.x, normal.y, normal.z, pigment, MAT.BARK, [j * arc, height]);
      if (i > 0 && j > 0) {
        const v = start + i * (sides + 1) + j;
        const prior = v - sides - 1;
        buf.idx.push(prior - 1, v - 1, v, prior - 1, v, prior);
      }
    }
  }
  const tip = path.getPoint(1).toArray();
  for (let j = 0; j < sides; j++) {
    buf.face([tip, rings.at(-1)[(j + 1) % sides].toArray(), rings.at(-1)[j].toArray()], dryWood, MAT.PLAIN);
  }
}

function snag(buf, world, { x, z }) {
  const y = world.terrainHeightAt(x, z);
  const branch = (points, sides, trunk = false) => {
    barkTube(buf, points.map(([dx, dy, dz, radius]) => [x + dx, y + dy, z + dz, radius]), y, sides, trunk);
  };
  branch([
    [0, -0.16, 0, 1.03], [-0.13, 0.94, 0.02, 0.69], [-0.19, 2.84, 0.03, 0.65],
    [-0.11, 5.29, -0.08, 0.49], [0.10, 7.84, 0.17, 0.55], [0.16, 10.13, 0.03, 0.38],
    [0.32, 11.47, -0.19, 0.27], [0.41, 12.53, -0.30, 0.29],
    [0.63, 14.09, -0.17, 0.23], [0.74, 15.49, -0.32, 0.18],
  ], 30, true);
  branch([[-0.08, 5.15, -0.16, 0.43], [-0.12, 6.04, -0.77, 0.36], [-0.52, 7.80, -1.35, 0.22],
    [-0.52, 8.18, -1.44, 0.19], [-0.58, 8.25, -1.58, 0.12]], 16);
  branch([[-0.10, 5.46, -0.43, 0.29], [-0.22, 6.04, -1.10, 0.18], [-0.22, 6.21, -1.24, 0.09]], 12);
  branch([[0.13, 8.10, 0.29, 0.37], [0.22, 8.81, 0.77, 0.31], [0.08, 9.65, 0.80, 0.17], [0.02, 9.76, 0.88, 0.09]], 15);
  branch([[0.20, 10.61, -0.04, 0.28], [0.12, 10.83, -0.73, 0.22], [-0.05, 10.49, -1.31, 0.10]], 13);
  branch([[0.58, 14.14, -0.22, 0.21], [0.60, 14.59, 0.12, 0.16], [0.74, 15.08, 0.40, 0.085]], 12);
  branch([[0.60, 14.93, -0.19, 0.12], [0.67, 15.19, -0.49, 0.105], [0.69, 15.31, -0.57, 0.075]], 11);
  const roots = [[-1.35, -0.18], [-0.31, 1.32], [1.37, 0.36], [0.33, -1.25]];
  for (const [dx, dz] of roots) {
    barkTube(buf, [[x + dx * 0.43, y + 0.66, z + dz * 0.43, 0.31],
      [x + dx * 0.78, y + 0.18, z + dz * 0.78, 0.21],
      [x + dx, world.terrainHeightAt(x + dx, z + dz) - 0.025, z + dz, 0.09]], y, 14, false);
  }
  // Only the red header and light field are resolved by the street photo.
  const plate = (bottom, top, left, right, gap, color) => {
    const pos = (u, v) => [x - 0.895 + (u + 0.12) * 0.16 - gap, y + v, z + u];
    buf.face([pos(left, bottom), pos(right, bottom), pos(right, top), pos(left, top)], color, MAT.PLAIN);
  };
  plate(1.77, 2.11, 0.05, 0.32, 0.0, linear('#d8d2bf'));
  plate(1.984, 2.091, 0.06, 0.31, 0.004, linear('#a93227'));
  plate(1.82, 1.848, 0.083, 0.271, 0.004, linear('#858171'));
}

function pipe(buf, world, start, end, radius) {
  const dx = end[0] - start[0];
  const dz = end[1] - start[1];
  const span = Math.hypot(dx, dz);
  const across = [-dz / span, dx / span];
  const centre = world.terrainHeightAt(...start) - 0.19;
  const slope = world.terrainHeightAt(...end) - world.terrainHeightAt(...start);
  const courses = Math.ceil(span / 0.075);
  const sides = 16;
  const ring = (step, rad) => Array.from({ length: sides }, (_, i) => {
    const t = step / courses;
    const angle = 2 * Math.PI * i / sides;
    const x = start[0] + dx * t + across[0] * rad * Math.cos(angle);
    const z = start[1] + dz * t + across[1] * rad * Math.cos(angle);
    return [x, centre + slope * t + rad * Math.sin(angle), z];
  });
  let prior = ring(0, radius);
  for (let course = 1; course <= courses; course++) {
    const current = ring(course, radius + (course % 2) * 0.023);
    for (let side = 0; side < sides; side++) {
      const next = (side + 1) % sides;
      buf.face([prior[side], prior[next], current[next], current[side]], steel[(course + (side % 2)) % steel.length], MAT.METAL);
    }
    prior = current;
  }
  const mouth = ring(0, radius);
  const lip = ring(0, radius - 0.032);
  const inner = ring(courses * 0.33, radius - 0.041);
  for (let side = 0; side < sides; side++) {
    const next = (side + 1) % sides;
    buf.face([mouth[side], lip[side], lip[next], mouth[next]], steel[2], MAT.METAL);
    buf.face([lip[side], inner[side], inner[next], lip[next]], throat, MAT.PLAIN);
  }
  buf.face(inner, throat, MAT.PLAIN);
}

function culvert(buf, world) {
  // The paired corrugated outlets sit at the restored east-ditch crossing.
  pipe(buf, world, [1733.76, 1428.16], [1735.02, 1427.32], 0.36);
  pipe(buf, world, [1733.83, 1428.56], [1734.95, 1427.95], 0.29);
  const terrain = (x, z, rise = 0.027) => [x, world.terrainHeightAt(x, z) + rise, z];
  const edges = [
    [[1732.98, 1422.1, 1733.45], [1732.81, 1423.4, 1733.66], [1732.86, 1424.8, 1733.74],
      [1732.84, 1426.2, 1733.74], [1732.92, 1427.6, 1733.89], [1733.02, 1428.9, 1734.13],
      [1733.29, 1430.2, 1733.95], [1733.55, 1430.84, 1733.83]],
    [[1735.39, 1422.3, 1736.17], [1735.25, 1423.65, 1736.41], [1735.15, 1425.0, 1736.19],
      [1735.08, 1426.35, 1736.04], [1735.06, 1427.55, 1735.94], [1735.46, 1428.28, 1735.94]],
  ];
  for (const edge of edges) {
    for (let i = 1; i < edge.length; i++) {
      const [l0, z0, r0] = edge[i - 1];
      const [l1, z1, r1] = edge[i];
      const coords = [[l0, z0], [l1, z1], [r1, z1], [r0, z0]];
      const [a, b, c, d] = coords.map(([x, z]) => terrain(x, z));
      buf.face([a, b, c], aggregate, MAT.GRAVEL, coords.slice(0, 3));
      buf.face([a, c, d], aggregate, MAT.GRAVEL, [coords[0], coords[2], coords[3]]);
    }
  }
  for (let i = 0; i < 61; i++) {
    const t = ((i * 37) % 61) / 61;
    const west = i % 3 !== 0;
    const z = (west ? 1422.92 : 1422.90) + t * (west ? 7.30 : 4.72);
    const x = (west ? 1733.37 : 1735.71) + 0.25 * Math.sin(i * 2.18) + 0.10 * t;
    const radius = 0.068 + ((i * 13) % 17) * 0.006;
    const [cx, cy, cz] = terrain(x, z, 0.025 + radius * 0.44);
    const foot = Array.from({ length: 5 }, (_, j) => {
      const angle = i * 1.47 + 2 * Math.PI * j / 5;
      return terrain(cx + Math.cos(angle) * radius, cz + Math.sin(angle) * radius, 0.023);
    });
    for (let j = 0; j < foot.length; j++) {
      buf.face([foot[j], [cx, cy, cz], foot[(j + 1) % foot.length]], rock[(i + j) % rock.length], MAT.PLAIN);
    }
  }
}

function hardwareRod(buf, start, end, radius, colour, sides = 6) {
  const along = new THREE.Vector3().fromArray(end).sub(new THREE.Vector3().fromArray(start)).normalize();
  const ref = Math.abs(along.y) > 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3().crossVectors(ref, along).normalize();
  const v = new THREE.Vector3().crossVectors(along, u);
  const ring = (p) => Array.from({ length: sides }, (_, i) => {
    const a = 2 * Math.PI * i / sides;
    return new THREE.Vector3().fromArray(p).addScaledVector(u, Math.cos(a) * radius)
      .addScaledVector(v, Math.sin(a) * radius).toArray();
  });
  const a = ring(start);
  const b = ring(end);
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    buf.face([a[i], a[next], b[next], b[i]], colour, MAT.PLAIN);
  }
  buf.face([...a].reverse(), colour, MAT.PLAIN);
  buf.face(b, colour, MAT.PLAIN);
}

function poleFrame(world, { x, z, armHeading = 1.93 }) {
  const y = world.terrainHeightAt(x, z);
  const u = Math.sin(armHeading);
  const v = -Math.cos(armHeading);
  return (across, elevation, depth = 0) => [
    x + 0.11 + u * across - v * depth, y + elevation, z - 0.07 + v * across + u * depth,
  ];
}

const defaultCrossarm = { offset: -0.65, width: 2.50, pins: [-0.82, 0.02, 0.82] };

function utilityPole(buf, world, item) {
  const { x, z, height = 10.56, arms = [defaultCrossarm], topBracket, roadsideMarker, radius, tone } = item;
  const y = world.terrainHeightAt(x, z);
  const footRadius = radius ?? Math.min(0.24, 0.15 * height / 10.56);
  stem(buf, [[x, y - 0.07, z, footRadius], [x + 0.045, y + height * 0.51, z - 0.04, footRadius * 0.77],
    [x + 0.11, y + height, z - 0.07, footRadius * 0.55]], 8, tone === 'weathered' ? weatheredPole : bark);
  const point = poleFrame(world, item);
  for (const { offset, width, braces = [], pins = [], hanging = [] } of arms) {
    const low = height + offset;
    const half = width / 2;
    const arm = Array.from({ length: 8 }, (_, i) => point(i % 4 < 2 ? -half : half,
      low + 0.14 * (i % 2), i < 4 ? -0.068 : 0.068));
    for (const [a, b, c, d] of [[0, 2, 3, 1], [4, 5, 7, 6], [1, 3, 7, 5], [2, 6, 7, 3], [0, 1, 5, 4], [0, 4, 6, 2]]) {
      buf.face([arm[a], arm[b], arm[c], arm[d]], bark[2], MAT.WOOD);
    }
    for (const side of braces) {
      hardwareRod(buf, point(0, low - width * 0.24, 0.10), point(side * half, low, 0.10), 0.029, braceColour);
    }
    for (const pin of pins) {
      const at = pin * half;
      hardwareRod(buf, point(at, low + 0.12), point(at, low + 0.27), 0.037, braceColour);
      hardwareRod(buf, point(at, low + 0.21), point(at, low + 0.27), 0.063, insulatorColour);
    }
    for (const hanger of hanging) {
      const at = hanger * half;
      hardwareRod(buf, point(at, low + 0.02), point(at, low - hangerLength), 0.031, braceColour);
      for (let i = 0; i < 5; i++) {
        const ribHeight = low - 0.14 - i * 0.117;
        hardwareRod(buf, point(at, ribHeight), point(at, ribHeight - 0.052), 0.103 - i * 0.005, insulatorColour, 8);
      }
    }
  }
  if (topBracket) {
    const { width, rise } = topBracket;
    const left = point(-width / 2, height + rise);
    const right = point(width / 2, height + rise);
    hardwareRod(buf, point(-width / 2, height - 0.24), left, 0.028, braceColour);
    hardwareRod(buf, point(width / 2, height - 0.24), right, 0.028, braceColour);
    hardwareRod(buf, left, right, 0.031, braceColour);
  }
  if (roadsideMarker) {
    const foot = [x - 0.06, y - 0.03, z - 0.16];
    const marker = h => [foot[0] - 0.14 * h, y + h, foot[2] - 0.21 * h];
    hardwareRod(buf, foot, marker(0.65), 0.062, markerFinish);
    hardwareRod(buf, marker(0.47), marker(0.56), 0.064, markerStripe);
    hardwareRod(buf, marker(0.64), marker(0.676), 0.064, markerCap);
  }
}

function conductor(buf, start, end, sag) {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const dz = end[2] - start[2];
  const length = Math.hypot(dx, dz);
  const segments = Math.ceil(length / 5);
  const radius = 0.022;
  const ox = -dz * radius / length;
  const oz = dx * radius / length;
  const ring = t => {
    const x = start[0] + dx * t;
    const y = start[1] + dy * t - 4 * sag * t * (1 - t);
    const z = start[2] + dz * t;
    return [[x + ox, y, z + oz], [x, y + radius, z], [x - ox, y, z - oz], [x, y - radius, z]];
  };
  let before = ring(0);
  for (let i = 1; i <= segments; i++) {
    const after = ring(i / segments);
    for (let side = 0; side < before.length; side++) {
      const next = (side + 1) % before.length;
      buf.face([before[side], before[next], after[next], after[side]], conductorColour, MAT.PLAIN);
    }
    before = after;
  }
}

function wireSpan(buf, world, { start, end, sag }) {
  const atStart = poleFrame(world, start);
  const atEnd = poleFrame(world, end);
  for (let i = 0; i < start.arms.length; i++) {
    const source = start.arms[i];
    const target = end.arms[i];
    for (const hanger of source.hanging ?? []) {
      conductor(buf, atStart(hanger * source.width / 2, start.height + source.offset - hangerLength),
        atEnd(hanger * target.width / 2, end.height + target.offset - hangerLength), sag);
    }
  }
}

export function buildOuterEastLandmark(buf, world, item) {
  switch (item.kind) {
    case 'snag': snag(buf, world, item); break;
    case 'culvert': culvert(buf, world); break;
    case 'utility-pole': utilityPole(buf, world, item); break;
    case 'wire-span': wireSpan(buf, world, item); break;
  }
}
