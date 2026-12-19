import { hasCafe, SQUARE_SOLIDS } from './webster-square.js';
import { SURFACE } from './config.js';
import { surveyedYardSolids } from './dale-yard.js';

export const PARK_PAVILIONS = {
  kiwanisEast: 'Kiwanis East Pavilion',
  kiwanisWest: 'Kiwanis West Pavilion',
  rotary: 'Rotary Pavilion',
  jaycee: 'Jaycee Pavilion',
};

export function pavilionPoint(p, u, v) {
  return [p.x + p.ux * u - p.uz * v, p.z + p.uz * u + p.ux * v];
}
function rectangle(p, u, v, width, depth) {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => pavilionPoint(p, u + (a * width) / 2, v + (b * depth) / 2));
}

// The survey supplies the park roofs. Lay out the game furniture in each roof's own axes.
export function parkShelter(building) {
  const key = Object.keys(PARK_PAVILIONS).find((id) => PARK_PAVILIONS[id] === building.name);
  const ring = building.poly;
  if (!key || building.kind !== 'commercial' || !ring || ring.length < 3) return null;
  let longest = 0,
    ux = 1,
    uz = 0;
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      length = Math.hypot(dx, dz);
    if (length > longest) {
      longest = length;
      ux = dx / length;
      uz = dz / length;
    }
  }
  const us = ring.map(([x, z]) => x * ux + z * uz),
    vs = ring.map(([x, z]) => -x * uz + z * ux);
  const u0 = Math.min(...us),
    u1 = Math.max(...us),
    v0 = Math.min(...vs),
    v1 = Math.max(...vs);
  const u = (u0 + u1) / 2,
    v = (v0 + v1) / 2;
  const p = { key, x: u * ux - v * uz, z: u * uz + v * ux, ux, uz, length: u1 - u0, width: v1 - v0 };
  if (p.length < 5 || p.width < 4) return null;
  const columns = p.length > 12 ? [-1, 0, 1] : [-1, 1];
  const posts = columns.flatMap((a) =>
    [-1, 1].map((b) => [a * (p.length / 2 - 0.42), b * (p.width / 2 - 0.44)])
  );
  const tables = [-1, 1].map((side) => [side * p.length * 0.23, p.width * 0.08]);
  const solid = (u, v, w, d) => ({ id: building.id, poly: rectangle(p, u, v, w, d) });
  p.solids = [
    ...tables.map(([x, z]) => solid(x, z, 2.12, 1.48)),
    ...posts.map(([x, z]) => solid(x, z, 0.13, 0.13)),
  ];
  p.stamp = [0, -p.width * 0.28];
  p.solids.push(solid(0, p.stamp[1] - 0.76, 0.59, 0.085));
  p.tables = tables;
  return {
    ...building,
    kind: 'pavilion',
    closed: true,
    door: null,
    pavilion: p,
    coverPosts: posts.map(([x, z]) => pavilionPoint(p, x, z)),
  };
}

// Pedestrians and cars share the same furniture and cover post footprints.
export function collisionBuildings(buildings) {
  return buildings.flatMap((b) => (b.pavilion ? b.pavilion.solids
    : b.kind === 'carport' ? b.coverSolids ?? [] : hasCafe(b) ? [b, ...SQUARE_SOLIDS]
    : b.clubMarkerSolids ? [b, ...b.clubMarkerSolids, ...surveyedYardSolids(b)] : [b, ...surveyedYardSolids(b)]));
}

// Painted cells under the four open roofs used to block movement. Keep other buildings' pixels intact.
export function pavilionGround(grid, course, raw, contains) {
  if (!grid || !raw) return raw;
  let corrected = raw;
  const buildings = course.buildings ?? [];
  for (const b of buildings) {
    const p = b.pavilion;
    if (!p) continue;
    const xs = b.poly.map((a) => a[0]),
      zs = b.poly.map((a) => a[1]);
    const i0 = Math.max(0, Math.floor((Math.min(...xs) - grid.x0) / grid.cell) - 1),
      i1 = Math.min(grid.w - 1, Math.ceil((Math.max(...xs) - grid.x0) / grid.cell) + 1);
    const j0 = Math.max(0, Math.floor((Math.min(...zs) - grid.z0) / grid.cell) - 1),
      j1 = Math.min(grid.h - 1, Math.ceil((Math.max(...zs) - grid.z0) / grid.cell) + 1);
    if (i0 > i1 || j0 > j1) continue;
    const minX = grid.x0 + (i0 + 0.5) * grid.cell, maxX = grid.x0 + (i1 + 0.5) * grid.cell;
    const minZ = grid.z0 + (j0 + 0.5) * grid.cell, maxZ = grid.z0 + (j1 + 0.5) * grid.cell;
    // Only nearby building outlines can contain a cell under this pavilion.
    const neighbours = buildings.filter(({ pavilion, kind, poly }) => !pavilion && kind !== 'carport'
      && !poly.every(([x]) => x < minX) && !poly.every(([x]) => x > maxX)
      && !poly.every(([, z]) => z < minZ) && !poly.every(([, z]) => z > maxZ));
    const margin = grid.cell * (Math.abs(p.ux) + Math.abs(p.uz)) * 0.5;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const index = j * grid.w + i;
        if (raw[index] !== SURFACE.BUILDING) continue;
        const x = grid.x0 + (i + 0.5) * grid.cell,
          z = grid.z0 + (j + 0.5) * grid.cell;
        const du = (x - p.x) * p.ux + (z - p.z) * p.uz,
          dv = -(x - p.x) * p.uz + (z - p.z) * p.ux;
        if (Math.abs(du) > p.length / 2 + margin || Math.abs(dv) > p.width / 2 + margin) continue;
        if (neighbours.some(({ poly }) => contains(x, z, poly))) continue;
        if (corrected === raw) corrected = raw.slice();
        corrected[index] = SURFACE.PATH;
      }
  }
  return corrected;
}

// Geometry uses the same oriented rectangles as the physics. Near meshes include the tabletop,
// slatted seats and a small green passport sign at the edge of the open aisle.
export function furnishPavilion(W, fr, p, ground, material, wood, steel, green, concrete) {
  const nx = Math.ceil(p.length / 2),
    nz = Math.ceil(p.width / 2);
  const padPoint = (i, j) => {
    const [x, z] = pavilionPoint(
      p,
      (i / nx - 0.5) * (p.length - 0.12),
      (j / nz - 0.5) * (p.width - 0.12)
    );
    const [a, b] = fr.toLocal(x, z);
    return [a, ground(x, z) + 0.035, b];
  };
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++)
      W.face(
        [padPoint(i, j), padPoint(i, j + 1), padPoint(i + 1, j + 1), padPoint(i + 1, j)],
        concrete,
        material
      );

  const box = (u, v, w, d, y0, y1, colour) => {
    const corners = rectangle(p, u, v, w, d).map(([x, z]) => fr.toLocal(x, z));
    const low = corners.map(([x, z]) => [x, y0, z]),
      high = corners.map(([x, z]) => [x, y1, z]);
    W.face([...high].reverse(), colour, material);
    for (let j = 0; j < 4; j++) {
      const k = (j + 1) % 4;
      W.face([low[j], high[j], high[k], low[k]], colour, material);
    }
  };
  for (const [u, v] of p.tables) {
    const h = ground(...pavilionPoint(p, u, v));
    for (const side of [-1, 1]) {
      box(u + 0.7 * side, v, 0.12, 0.79, h - 0.12, h + 0.71, steel);
      box(u, v + side * 0.6, 2.12, 0.28, h + 0.39, h + 0.45, wood);
      box(u + 0.7 * side, v, 0.12, 1.48, h + 0.31, h + 0.39, steel);
    }
    for (const board of [-1, 0, 1]) box(u, v + board * 0.23, 2.12, 0.217, h + 0.7, h + 0.77, wood);
  }
  const [u, v] = p.stamp;
  const signV = v - 0.76,
    h = ground(...pavilionPoint(p, u, signV));
  box(u, signV, 0.065, 0.065, h - 0.08, h + 1.25, steel);
  box(u, signV, 0.59, 0.065, h + 0.86, h + 1.21, green);
  box(u, signV, 0.37, 0.078, h + 1.036, h + 1.062, wood);
}
