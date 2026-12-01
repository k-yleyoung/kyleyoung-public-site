// Helpers for the vehicle tests: synthetic worlds with buildings, trees and a pond, and an independent check that a
// vehicle footprint is somewhere it may be.
import { pointInPolygon } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';
import { seeded } from './drive-helpers.mjs';

/** Axis-aligned rectangle polygon. */
export const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** A building record for makeWorld. */
export const building = (poly, height = 6, id = undefined) => ({ id, poly, height, ridge: height, roof: 'flat', kind: 'house', name: '' });

/** Tree records [x, z, height, crownRadius, kind] as a Float32Array. */
export const treeRecords = (list) => new Float32Array(list.flatMap(([x, z, h, c]) => [x, z, h, c, 0]));

/**
 * World painted with buildings (BUILDING cells plus `buildings` polygons), trees and water.
 * @param {{base?: number, height?: (x:number, z:number) => number, surface?: (x:number, z:number) => number,
 *   buildings?: object[], trees?: number[][], ponds?: Array<{poly:number[][], level:number}>}} opts
 */
export function paintedWorld({ base = SURFACE.ROAD, height, surface, buildings = [], trees = [], ponds = [] } = {}) {
  return makeWorld({
    height,
    buildings,
    water: ponds.map((p) => ({ poly: p.poly, level: p.level, kind: 'pond' })),
    trees: treeRecords(trees),
    paint: (x, z) => {
      for (const b of buildings) if (pointInPolygon(x, z, b.poly)) return SURFACE.BUILDING;
      for (const p of ponds) if (pointInPolygon(x, z, p.poly)) return SURFACE.WATER;
      return surface ? surface(x, z) : base;
    },
  });
}

/** Regular polygon approximating a circle. */
export const circle = (cx, cz, r, n = 24) => Array.from({ length: n }, (_, k) => [cx + r * Math.cos((2 * Math.PI * k) / n), cz + r * Math.sin((2 * Math.PI * k) / n)]);

const POND = { c: [-80, 60], r: 25 };

/**
 * The town used by the long random drives: gentle slope, a deep pond, a dozen buildings (one concave, one rotated,
 * two forming a narrow alley, one hard against the world edge), trees, a road, sand and fairway.
 */
export function townWorld() {
  const rng = seeded(77);
  const rot = (cx, cz, w, d, a) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [
    cx + x * Math.cos(a) - z * Math.sin(a), cz + x * Math.sin(a) + z * Math.cos(a)]);
  const buildings = [
    building(rect(20, 20, 50, 40), 8, 1),
    building([[60, 60], [100, 60], [100, 75], [75, 75], [75, 100], [60, 100]], 6, 2), // L shape
    building(rot(-40, -40, 10, 6, 0.6), 7, 3),
    building(rect(-10, -120, 10, -100), 5, 4), // alley 3 m wide between this
    building(rect(13, -120, 33, -100), 5, 5), // and this
    building(rect(150, -20, 200, 20), 9, 6), // against the east edge
    building(rect(-150, -160, -120, -140), 12, 7),
    building(rot(110, 130, 8, 8, 0.3), 6, 8),
    building(rect(-30, 120, -10, 160), 15, 9),
  ];
  const ponds = [{ poly: circle(POND.c[0], POND.c[1], POND.r), level: 8.6 }];
  const height = (x, z) => {
    let h = 10 + 0.02 * x + 0.6 * Math.sin(z / 17);
    const d = Math.hypot(x - POND.c[0], z - POND.c[1]);
    if (d < POND.r + 4) h -= 3 * Math.min(1, (POND.r + 4 - d) / 12);
    return h;
  };
  const trees = [];
  while (trees.length < 40) {
    const x = -180 + 360 * rng();
    const z = -180 + 360 * rng();
    if (buildings.some((b) => pointInPolygon(x, z, b.poly)) || Math.hypot(x - POND.c[0], z - POND.c[1]) < POND.r + 3) continue;
    trees.push([x, z, 6 + 12 * rng(), 2 + 3 * rng()]);
  }
  const surface = (x, z) => {
    if (Math.abs(z) < 4 || Math.abs(x + 60) < 3.5) return SURFACE.ROAD;
    if (Math.hypot(x - 100, z + 100) < 15) return SURFACE.SAND;
    if (x > -100 && x < 0 && z > -100 && z < -60) return SURFACE.FAIRWAY;
    if (Math.hypot(x + 120, z + 60) < 12) return SURFACE.GREEN;
    return SURFACE.ROUGH;
  };
  return { world: paintedWorld({ height, surface, buildings, trees, ponds }), buildings, trees, ponds };
}

/** Corners and sample points of an oriented rectangle. */
function frame(x, z, heading, length, width) {
  const f = [Math.sin(heading), -Math.cos(heading)];
  const r = [Math.cos(heading), Math.sin(heading)];
  const at = (a, b) => [x + f[0] * a + r[0] * b, z + f[1] * a + r[1] * b];
  return { f, r, at, hl: length / 2, hw: width / 2 };
}

/** Points on the perimeter every `step` metres and on an interior grid, of a rectangle shrunk by `shrink`. */
export function samplePoints(x, z, heading, length, width, step = 0.1, shrink = 0) {
  const { at, hl, hw } = frame(x, z, heading, length - 2 * shrink, width - 2 * shrink);
  const out = [];
  const nl = Math.ceil((2 * hl) / step);
  const nw = Math.ceil((2 * hw) / step);
  for (let i = 0; i <= nl; i++) {
    const a = -hl + (2 * hl * i) / nl;
    out.push(at(a, -hw), at(a, hw));
  }
  for (let j = 0; j <= nw; j++) {
    const b = -hw + (2 * hw * j) / nw;
    out.push(at(-hl, b), at(hl, b));
  }
  for (let a = -hl; a <= hl; a += 0.5) for (let b = -hw; b <= hw; b += 0.5) out.push(at(a, b));
  return out;
}

/** Distance from a point to an oriented rectangle (0 inside). */
export function rectDistance(x, z, heading, length, width, px, pz) {
  const { f, r, hl, hw } = frame(x, z, heading, length, width);
  const a = (px - x) * f[0] + (pz - z) * f[1];
  const b = (px - x) * r[0] + (pz - z) * r[1];
  const da = Math.max(0, Math.abs(a) - hl);
  const db = Math.max(0, Math.abs(b) - hw);
  return Math.hypot(da, db);
}

/**
 * Why a footprint is somewhere it may not be, or null when it is fine: outside the world, overlapping a building
 * outline, on a BUILDING cell (more than 0.15 m in), or touching a tree trunk.
 */
export function footprintProblem(world, x, z, heading, length, width) {
  for (const [px, pz] of samplePoints(x, z, heading, length, width, 0.1)) {
    if (!world.inBounds(px, pz)) return `outside the world at ${px.toFixed(2)},${pz.toFixed(2)}`;
    const b = world.buildingAt(px, pz);
    if (b) return `inside building ${b.id} at ${px.toFixed(2)},${pz.toFixed(2)}`;
  }
  for (const [px, pz] of samplePoints(x, z, heading, length, width, 0.1, 0.15)) {
    if (world.surfaceAt(px, pz) === SURFACE.BUILDING) return `on a building cell at ${px.toFixed(2)},${pz.toFixed(2)}`;
  }
  const t = world.trees;
  for (const n of world.treesNear(x, z, length + 2)) {
    const r = 0.07 + 0.016 * t[n * 5 + 2];
    const d = rectDistance(x, z, heading, length, width, t[n * 5], t[n * 5 + 1]);
    if (d < r - 1e-6) return `touching trunk ${n} (${d.toFixed(3)} < ${r.toFixed(3)})`;
  }
  return null;
}
