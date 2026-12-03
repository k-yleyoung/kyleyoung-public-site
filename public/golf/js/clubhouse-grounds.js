// Chillicothe Country Club's concrete, planting and pool terrace.
import * as THREE from 'three';
import { offsetRing } from './aquatic-park.js';
import { isClubhouseBasin } from './civic-geometry.js';
import { clubhouseLot } from './ground-detail.js';
import { GeoBuffer, MAT, seeded } from './houses.js';
import { pointInPolygon } from './world.js';

// World metres traced on the 2023 MSDIS orthophoto. The 2024 NAIP shows the
// summer planting and pool furniture. June 2026 Street View confirms the
// concrete, low evergreen planting and umbrellas seen from Washington Street.
const ENTRY_WALK = [
  [124.86, 200.71], [126.38, 203.33], [127.62, 206.43], [128.24, 208.62],
  [129.33, 210.71], [130.33, 212.62], [129.57, 213.76], [128.48, 214.62],
  [127.19, 217.0], [126.86, 218.38], [128.52, 219.48], [127.38, 221.52],
  [125.62, 223.38], [123.76, 224.81], [122.52, 224.38], [121.14, 221.71],
  [119.19, 218.0], [117.95, 214.95], [117.62, 213.43], [115.9, 213.1],
  [113.29, 212.71], [111.33, 212.14], [109.14, 211.52], [107.57, 210.71],
  [106.29, 209.52], [105.62, 210.43], [104.9, 212.43], [104.1, 212.24],
  [104.62, 210.05], [105.29, 208.19], [104.57, 207.1], [105.38, 206.52],
  [106.81, 208.1], [108.14, 209.33], [109.48, 210.14], [112.86, 211.05],
  [116.67, 211.57], [117.14, 210.48], [117.19, 209.29], [116.43, 207.95],
  [116.1, 206.86], [115.24, 205.62], [114.86, 204.48], [115.81, 204.19],
  [117.0, 205.9], [117.81, 207.33], [118.52, 206.1], [119.95, 204.57],
  [121.81, 203.33], [123.57, 202.0],
];

const EAST_LANDING = [
  [139.9, 195.67], [141.67, 195.05], [143.81, 194.76], [145.86, 195.14],
  [147.43, 195.86], [149.19, 196.95], [151.24, 197.76], [152.48, 197.62],
  [153.19, 200.14], [147.76, 203.33], [146.57, 201.57], [145.71, 200.52],
  [144.48, 199.9], [142.86, 199.67], [140.67, 200.29], [139.05, 201.19],
  [137.95, 200.71], [138.62, 199.29], [139.86, 198.67], [140.38, 197.43],
];

const ENTRY_BED = [
  [127.05, 207.14], [128.0, 207.9], [128.33, 209.52], [129.14, 210.52],
  [129.9, 211.76], [130.05, 212.81], [129.43, 213.67], [128.52, 214.95],
  [127.62, 216.48], [126.9, 217.52], [126.05, 218.24], [125.24, 218.52],
  [123.86, 218.24], [122.86, 217.38], [122.24, 216.1], [122.0, 214.67],
  [122.05, 212.86], [122.38, 210.86], [123.0, 209.43], [124.0, 208.33],
  [125.05, 207.67], [126.29, 207.24],
];

const FOUNDATION_BED = [
  [116.24, 204.24], [118.19, 203.19], [120.33, 202.24], [122.86, 201.1],
  [124.86, 200.57], [125.0, 201.62], [122.95, 202.71], [120.95, 203.86],
  [119.43, 205.0], [118.38, 206.14], [117.76, 207.43], [117.0, 206.14],
];

const EAST_BED = [
  [139.05, 201.0], [140.52, 200.14], [142.43, 199.62], [144.14, 199.52],
  [145.48, 200.0], [146.43, 200.71], [144.95, 202.05], [143.1, 203.38],
  [141.19, 204.52], [139.71, 205.38], [138.24, 205.52], [137.81, 204.24],
  [138.24, 202.57],
];

const WEST_LAWN = [
  [107.9, 207.52], [114.43, 205.0], [115.29, 206.33], [116.33, 209.05],
  [116.52, 211.1], [114.14, 210.81], [111.05, 210.33], [108.76, 209.38],
  [107.76, 208.43],
];

const POOL_TERRACE = [
  [98.1, 214.14], [103.52, 214.0], [106.24, 214.48], [109.14, 215.29],
  [111.43, 216.52], [113.52, 218.19], [115.05, 220.05], [115.81, 221.95],
  [116.14, 224.05], [116.24, 226.1], [115.86, 228.76], [115.1, 230.62],
  [113.9, 232.52], [112.38, 234.05], [110.52, 234.95], [108.38, 235.52],
  [105.0, 235.71], [100.33, 235.76], [95.48, 235.86], [90.33, 235.86],
  [87.52, 235.62], [85.57, 235.19], [85.1, 233.43], [84.86, 229.95],
  [84.62, 225.86], [84.52, 223.29], [84.67, 221.29], [85.48, 220.62],
  [97.95, 220.52], [98.19, 218.24], [99.0, 216.71], [99.1, 215.19],
];

const POOL_LINK = [
  [115.62, 222.81], [117.76, 223.29], [119.76, 224.14], [122.29, 225.24],
  [121.52, 226.43], [119.0, 225.38], [116.81, 224.24], [115.48, 224.0],
];

const POOL_LAWN = [
  [98.67, 213.29], [101.71, 212.81], [105.14, 212.71], [108.19, 213.29],
  [110.81, 214.33], [113.33, 215.81], [115.52, 218.0], [117.1, 220.52],
  [118.24, 222.76], [119.14, 224.24], [120.62, 225.86], [119.0, 228.76],
  [117.76, 231.95], [116.24, 234.9], [113.81, 237.71], [110.86, 239.67],
  [107.86, 240.57], [103.1, 240.9], [97.67, 241.0], [91.48, 241.1],
  [86.62, 240.67], [85.33, 239.43], [85.0, 236.48], [85.76, 234.38],
  [94.14, 235.24], [107.95, 234.76], [113.43, 231.81], [115.29, 226.0],
  [115.14, 221.81], [111.9, 217.33], [105.76, 215.05], [98.76, 214.71],
];

const ENTRY_APRON = [
  [125.8, 206.7], [128.8, 205.3], [133.3, 203.2], [137.6, 201.9], [139.1, 200.6],
  [141.1, 200.7], [141.5, 204.1], [139.1, 205.3], [135.3, 207.6], [132.4, 209.7],
  [130.2, 212.1], [128.7, 214.2], [126.2, 213.4], [124.8, 208.9],
];

const BEDS = [ENTRY_BED, FOUNDATION_BED, EAST_BED];
const SHRUBS = [
  [123.32, 213.62, 0.41, 0.78], [123.22, 212.50, 0.40, 0.73],
  [123.25, 211.36, 0.44, 0.88], [124.02, 210.24, 0.43, 0.89],
  [125.23, 209.56, 0.43, 0.86], [126.26, 209.42, 0.48, 0.99],
  [127.29, 209.81, 0.44, 0.87], [128.15, 211.07, 0.43, 0.82],
  [117.23, 205.62, 0.36, 0.56], [117.95, 204.52, 0.36, 0.81],
  [118.72, 204.72, 0.32, 0.64], [120.10, 203.72, 0.38, 0.79],
  [121.40, 202.81, 0.40, 0.91], [122.50, 202.48, 0.33, 0.76],
  [139.6, 201.2, 0.39, 0.71], [140.56, 201.18, 0.31, 0.62],
  [141.80, 200.34, 0.36, 0.77], [142.88, 199.99, 0.27, 0.55],
];
const POOL_LOUNGERS = [
  [110.64, 224.53, 0], [110.68, 225.88, 0], [110.71, 227.28, 0],
  [110.72, 228.78, 0], [110.56, 230.13, 0], [110.52, 231.49, 0],
  [99.58, 220.32, -Math.PI / 2], [100.84, 220.36, -Math.PI / 2],
  [103.17, 220.28, -Math.PI / 2], [104.43, 220.35, -Math.PI / 2],
];
const UMBRELLAS = [
  [100.65, 216.53, '#e8e1cb'], [105.67, 217.08, '#d2c9ae'], [109.31, 218.40, '#9b4947'],
];

function paintRing(data, bounds, polygon, channel, value = 255) {
  const { x0, z0, width, height, cell } = bounds;
  const xs = polygon.map(([x]) => x), zs = polygon.map(([, z]) => z);
  const i0 = Math.max(0, Math.floor((Math.min(...xs) - x0) / cell));
  const i1 = Math.min(width, Math.ceil((Math.max(...xs) - x0) / cell));
  const j0 = Math.max(0, Math.floor((Math.min(...zs) - z0) / cell));
  const j1 = Math.min(height, Math.ceil((Math.max(...zs) - z0) / cell));
  for (let j = j0; j < j1; j++) {
    const z = z0 + (j + 0.5) * cell;
    for (let i = i0; i < i1; i++) {
      const x = x0 + (i + 0.5) * cell;
      if (pointInPolygon(x, z, polygon)) data[(j * width + i) * 4 + channel] = value;
    }
  }
}

export function buildClubhouseGrounds(course, maxTextureSize = 1024) {
  if (!clubhouseLot(course)) return null;
  const basin = course.features?.pool?.find(isClubhouseBasin)
    ?? course.water?.find(water => water.kind === 'pool' && isClubhouseBasin(water.poly))?.poly;
  const x0 = 82, z0 = 192, spanX = 74, spanZ = 51;
  const cell = Math.max(0.13, spanX / Math.min(maxTextureSize, 1024));
  const width = Math.ceil(spanX / cell), height = Math.ceil(spanZ / cell);
  const data = new Uint8Array(width * height * 4);
  const bounds = { x0, z0, width, height, cell };
  // RGBA separates the concrete at the entrance, the terrace mix, planting and lawn.
  paintRing(data, bounds, ENTRY_APRON, 0, 222);
  for (const poly of [ENTRY_WALK, EAST_LANDING]) paintRing(data, bounds, poly, 0);
  for (const poly of BEDS) paintRing(data, bounds, poly, 2);
  paintRing(data, bounds, WEST_LAWN, 3, 126);
  if (basin) {
    paintRing(data, bounds, POOL_LAWN, 3, 126);
    for (const poly of [POOL_TERRACE, POOL_LINK]) paintRing(data, bounds, poly, 1);
    paintRing(data, bounds, basin, 1, 0);
    // The apron meets the rim over the low samples left by the basin cut in the DEM.
    paintRing(data, bounds, offsetRing(basin, 0.94), 3);
  }
  const texture = new THREE.DataTexture(data, width, height);
  texture.name = 'Country Club surveyed courtyard and terrace';
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  const blocksGrass = (x, z) => {
    const i = Math.floor((x - x0) / cell), j = Math.floor((z - z0) / cell);
    if (i < 0 || j < 0 || i >= width || j >= height) return false;
    const at = (j * width + i) * 4;
    return data[at] > 128 || data[at + 1] > 128 || data[at + 2] > 128;
  };
  return {
    basin, texture, blocksGrass,
    uniforms: {
      tClubhouseGrounds: { value: texture },
      uClubhouseGroundsBounds: { value: new THREE.Vector4(x0, z0, width * cell, height * cell) },
    },
  };
}

const colour = hex => new THREE.Color(hex).toArray();
const STONE = colour('#a79c8c');
const SIDE = colour('#8d8274');

function addPlanterEdging(buf, world, polygon) {
  const center = polygon.reduce(([x, z], p) => [x + p[0] / polygon.length, z + p[1] / polygon.length], [0, 0]);
  const rim = polygon.map(([x, z]) => [
    THREE.MathUtils.lerp(x, center[0], 0.031), THREE.MathUtils.lerp(z, center[1], 0.031),
  ]);
  const at = ([x, z], h) => [x, world.heightAt(x, z) + h, z];
  for (let i = 0; i < polygon.length; i++) {
    const j = (i + 1) % polygon.length;
    const a = at(polygon[i], 0.105), b = at(polygon[j], 0.105);
    const c = at(rim[j], 0.105), d = at(rim[i], 0.105);
    buf.face([a, b, c, d], STONE, MAT.CONCRETE, [polygon[i], polygon[j], rim[j], rim[i]]);
    buf.face([at(polygon[i], -0.055), at(polygon[j], -0.055), b, a], SIDE, MAT.CONCRETE);
    buf.face([d, c, at(rim[j], -0.027), at(rim[i], -0.027)], SIDE, MAT.CONCRETE);
  }
}

export function addShrubs(buf, world, detail, planting = SHRUBS) {
  const random = seeded(381);
  const geometry = new THREE.IcosahedronGeometry(1, detail ? 1 : 0);
  const unit = geometry.attributes.position;
  const palette = ['#4a6135', '#3d5431', '#51683b', '#425f3a'].map(colour);
  for (const [x, z, width, height] of planting) {
    if (world.buildingAt(x, z)) continue;
    const y = world.heightAt(x, z);
    const count = detail ? 7 : 4;
    for (let n = 0; n < count; n++) {
      const angle = 2.39996 * n + random() * 0.5;
      const radius = n === 0 ? 0 : width * (0.37 + random() * 0.18);
      const cx = x + Math.cos(angle) * radius, cz = z + Math.sin(angle) * radius;
      const cy = y + height * (n === 0 ? 0.62 : 0.35 + random() * 0.18);
      const r = width * (n === 0 ? 0.75 : 0.51 + random() * 0.13);
      const h = height * (n === 0 ? 0.41 : 0.32 + random() * 0.12);
      const tint = palette[Math.floor(random() * palette.length)];
      for (let i = 0; i < unit.count; i += 3) {
        const triangle = [i, i + 1, i + 2].map(j => [cx + unit.getX(j) * r, cy + unit.getY(j) * h, cz + unit.getZ(j) * r]);
        buf.face(triangle, tint, MAT.LEAF);
      }
    }
  }
  geometry.dispose();
}

function localBox(buf, point, u0, u1, y0, y1, v0, v1, color, mat) {
  const a = point(u0, y0, v0), b = point(u1, y0, v0);
  const c = point(u1, y0, v1), d = point(u0, y0, v1);
  const A = point(u0, y1, v0), B = point(u1, y1, v0);
  const C = point(u1, y1, v1), D = point(u0, y1, v1);
  for (const face of [[A, D, C, B], [a, A, B, b], [b, B, C, c], [c, C, D, d], [d, D, A, a]]) {
    buf.face(face, color, mat);
  }
}

function addLoungers(buf, world) {
  const frame = colour('#b4b0a3'), sling = colour('#666c5e'), rib = colour('#7c8172');
  for (const [x, z, angle] of POOL_LOUNGERS) {
    const along = Math.cos(angle), across = Math.sin(angle);
    const ground = world.heightAt(x, z) + 0.025;
    const point = (u, y, v) => [x + u * along - v * across, ground + y, z + u * across + v * along];
    for (const side of [-0.29, 0.25]) {
      localBox(buf, point, -0.89, 0.36, 0.27, 0.33, side, side + 0.048, frame, MAT.METAL);
      for (const u of [-0.75, 0.23]) localBox(buf, point, u, u + 0.045, 0, 0.29, side, side + 0.048, frame, MAT.METAL);
    }
    for (let i = 0; i < 14; i++) {
      const u = -0.86 + i * 0.117;
      const h = v => 0.326 + Math.max(0, v - 0.32) * 0.63;
      buf.face([point(u, h(u), -0.25), point(u, h(u), 0.25), point(u + 0.101, h(u + 0.101), 0.25),
        point(u + 0.101, h(u + 0.101), -0.25)], i % 3 ? sling : rib, MAT.PLAIN);
    }
  }
}

function addUmbrellas(buf, world) {
  const pole = colour('#6c6960');
  const base = colour('#9a9286');
  for (const [x, z, hex] of UMBRELLAS) {
    const y = world.heightAt(x, z);
    const point = (u, h, v) => [x + u, y + h, z + v];
    localBox(buf, point, -0.18, 0.18, 0, 0.10, -0.18, 0.18, base, MAT.CONCRETE);
    localBox(buf, point, -0.023, 0.023, 0.06, 2.23, -0.023, 0.023, pole, MAT.METAL);
    const fabric = colour(hex);
    for (let i = 0; i < 8; i++) {
      const rim = j => point(Math.cos(j * Math.PI / 4) * 1.18, 1.98, Math.sin(j * Math.PI / 4) * 1.18);
      const a = rim(i), b = rim(i + 1), peak = point(0, 2.33, 0);
      buf.face([peak, b, a], fabric.map(c => c * (i % 2 ? 0.91 : 1)), MAT.PLAIN);
      buf.face([a, b, [b[0], b[1] - 0.074, b[2]], [a[0], a[1] - 0.074, a[2]]], fabric, MAT.PLAIN);
    }
  }
}

export function clubhouseFurnishings(world, grounds, detail) {
  const buf = new GeoBuffer();
  addPlanterEdging(buf, world, ENTRY_BED);
  addShrubs(buf, world, detail);
  if (grounds.basin) {
    addLoungers(buf, world);
    addUmbrellas(buf, world);
  }
  return buf;
}
