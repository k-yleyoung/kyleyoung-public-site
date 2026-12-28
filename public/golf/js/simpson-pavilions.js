import { hasCafe, SQUARE_SOLIDS } from './webster-square.js';
import { SURFACE, groundCopy } from './config.js';
import { surveyedYardSolids } from './dale-yard.js';

export const PARK_PAVILIONS = {
  kiwanisEast: 'Kiwanis East Pavilion',
  kiwanisWest: 'Kiwanis West Pavilion',
  rotary: 'Rotary Pavilion',
  jaycee: 'Jaycee Pavilion',
};

// Two shelters as photographed from Walnut Street (5854) and Fourth Street (5855); u runs along the roof, v toward the
// street, in metres. walls: low block walls [u, v, width, depth]. braces: struts from the posts to the eaves, along u or v.
const LOOKS = {
  rotary: {
    columns: [-4.6, -1.55, 1.55, 4.6], tableU: 0.29, post: '#8a5a35', postWidth: 0.2, gable: '#7c5236', emblem: '#d8c34a',
    walls: [[-3.05, 3.6, 3.7, 0.2], [3.15, 3.6, 3.5, 0.2], [-3.05, -3.62, 3.7, 0.2], [3.15, -3.62, 3.5, 0.2],
      [4.88, 2.6, 0.2, 1.9], [-4.88, 2.6, 0.2, 1.9], [4.88, -3.15, 0.2, 0.8], [-4.88, -3.15, 0.2, 0.8]],
    wallTop: 0.75, wall: '#a68f66', hearth: [0, 0.1, 1.7, 0.95], chimney: 0.55, brick: '#6d4338',
  },
  kiwanisWest: { columns: [-5.4, -1.8, 1.8, 5.4], ends: [[-5.4, 0], [5.4, 0]], post: '#2f2723', postWidth: 0.17 },
};
const srgb = (hex) => [1, 3, 5].map((i) => {
  const c = parseInt(hex.slice(i, i + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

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
  const look = LOOKS[key];
  const columns = look?.columns ?? (p.length > 12 ? [-1, 0, 1] : [-1, 1]).map((a) => a * (p.length / 2 - 0.42));
  const posts = [...columns.flatMap((a) => [-1, 1].map((b) => [a, b * (p.width / 2 - 0.44)])), ...(look?.ends ?? [])];
  const tables = [-1, 1].map((side) => [side * p.length * (look?.tableU ?? 0.23), p.width * 0.08]);
  // `top`: metres above the ground, for climbing (avatar.js); posts and the hearth have none.
  const solid = (u, v, w, d, top) => ({ id: building.id, poly: rectangle(p, u, v, w, d), ...(top && { top }) });
  p.solids = [
    ...tables.map(([x, z]) => solid(x, z, 2.12, 1.48, 0.77)),
    ...posts.map(([x, z]) => solid(x, z, look?.postWidth ?? 0.13, look?.postWidth ?? 0.13)),
    ...(look?.walls ?? []).map((wall) => solid(...wall, look.wallTop)),
    ...(look?.hearth ? [solid(...look.hearth)] : []),
  ];
  p.stamp = [0, -p.width * 0.28];
  p.solids.push(solid(0, p.stamp[1] - 0.76, 0.59, 0.085, 1.25));
  p.tables = tables;
  if (look) Object.assign(p, { look, posts });
  return {
    ...building,
    kind: 'pavilion',
    closed: true,
    door: null,
    pavilion: p,
    coverPosts: posts.map(([x, z]) => pavilionPoint(p, x, z)),
    ...(look ? { coverPostColour: look.post, coverPostWidth: look.postWidth } : {}),
  };
}

const solidLists = new WeakMap();

// Pedestrians and cars share the same furniture and cover post footprints.
export function collisionBuildings(buildings) {
  const known = solidLists.get(buildings);
  if (known?.count === buildings.length) return known.solids; // the body check and the cars' index ask one after the other
  const solids = buildings.flatMap((b) => (b.pavilion ? b.pavilion.solids
    : b.kind === 'carport' ? b.coverSolids ?? [] : hasCafe(b) ? [b, ...SQUARE_SOLIDS]
    : [b, ...(b.clubMarkerSolids ?? []), ...(b.venueSolids ?? []), ...surveyedYardSolids(b)]));
  solidLists.set(buildings, { count: buildings.length, solids });
  return solids;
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
        if (corrected === raw) corrected = groundCopy(raw);
        corrected[index] = SURFACE.PATH;
      }
  }
  return corrected;
}

// Geometry uses the same oriented rectangles as the physics. Near meshes include the tabletop,
// slatted seats and a small green passport sign at the edge of the open aisle.
// roofAt gives the underside of the roof in the building's own frame.
export function furnishPavilion(W, fr, p, ground, material, wood, steel, green, concrete, roofAt) {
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
  if (p.look && roofAt) dressPavilion(W, fr, p, ground, material, box, roofAt);
}

function dressPavilion(W, fr, p, ground, material, box, roofAt) {
  const { look } = p, at = (u, v, y) => { const [a, b] = fr.toLocal(...pavilionPoint(p, u, v)); return [a, y, b]; };
  const roof = (u, v) => { const [a, , b] = at(u, v, 0); return roofAt(a, b); };
  const both = (points, colour) => { W.face(points, colour, material); W.face([...points].reverse(), colour, material); };
  const post = srgb(look.post);
  // Struts from each post up to the eave beam.
  for (const [u, v] of p.posts)
    for (const side of [-1, 1]) {
      const end = u + side * 0.62;
      if (Math.abs(end) > p.length / 2) continue;
      const top = Math.min(roof(u, v), roof(end, v)) - 0.07;
      if (Number.isFinite(top)) both([at(u, v, top - 0.72), at(u, v, top - 0.58), at(end, v, top + 0.02), at(end, v, top - 0.12)], post);
    }
  for (const side of [-1, 1]) {
    const v = side * (p.width / 2 - 0.44), top = roof(0, v);
    if (Number.isFinite(top)) box(0, v, p.length - 0.3, 0.12, top - 0.2, top - 0.05, post);
  }
  for (const [u, v, w, d] of look.walls ?? []) {
    const h = ground(...pavilionPoint(p, u, v));
    box(u, v, w, d, h - 0.35, h + look.wallTop, srgb(look.wall));
  }
  const eave = p.width / 2 - 0.05;
  if (look.gable) for (const side of [-1, 1]) {
    const u = side * (p.length / 2 - 0.12), low = roof(u, eave), high = roof(u, 0);
    if (!(high > low)) continue;
    both([at(u, -eave, low - 0.05), at(u, eave, low - 0.05), at(u, 0, high - 0.03)], srgb(look.gable));
    const y = low + (high - low) * 0.42, disc = Array.from({ length: 10 }, (_, i) => {
      const a = (i * Math.PI) / 5;
      return at(u + side * 0.03, Math.cos(a) * 0.32, y + Math.sin(a) * 0.38);
    });
    if (side === 1) both(disc, srgb(look.emblem));
  }
  if (look.hearth) {
    const [u, v, w, d] = look.hearth, h = ground(...pavilionPoint(p, u, v)), ridge = roof(u, 0), brick = srgb(look.brick);
    box(u, v, w, d, h - 0.1, h + 1.35, brick);
    box(u, 0, 1.4, 0.8, h + 1.35, ridge + look.chimney, brick);
    box(u, 0, 1.5, 0.9, ridge + look.chimney, ridge + look.chimney + 0.07, srgb('#8b8378'));
  }
}
