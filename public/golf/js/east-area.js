// The east survey uses the existing CTA coordinates and leaves the west atlas on disk.
import { SURFACE } from './config.js';

export const GREEN_HILLS = 'green-hills/area.json';

const count = (grid) => grid.w * grid.h;
const center = (poly) => poly.reduce(([x, z], p) => [x + p[0] / poly.length, z + p[1] / poly.length], [0, 0]);
const EDGE_JOIN_TOLERANCE = 0.7;

export function joinAreaRoads(course, area, axis = 0) {
  const junctions = [...course.junctions, ...area.junctions];
  const starts = new Map();
  const west = course.roads.slice();
  const endpoints = (r) => [['a', 0], ['b', r.pts.length - 1]];
  west.forEach((r, i) => {
    for (const [end, vertex] of endpoints(r)) {
      const pos = r.pts[vertex];
      if (pos[axis] !== area.seam || r[end] !== -1) continue;
      if (!starts.has(r.id)) starts.set(r.id, []);
      starts.get(r.id).push({ i, end, vertex, pos });
    }
  });
  const east = area.roads.map((road) => {
    const r = { ...road };
    for (const [end, vertex] of endpoints(r)) {
      const pos = r.pts[vertex];
      if (r[end] >= 0) {
        r[end] += course.junctions.length;
        // Some surveys keep an existing junction just beyond the clipped edge.
        // Bring the matching road end to that junction so all its branches remain connected.
        const junction = junctions[r[end]];
        if (!junction || junction[axis] < area.seam || junction[axis] > area.seam + EDGE_JOIN_TOLERANCE) continue;
        const link = starts.get(r.id)?.find(({ i, end, pos }) =>
          west[i][end] < 0 && Math.hypot(pos[0] - junction[0], pos[1] - junction[1]) <= EDGE_JOIN_TOLERANCE);
        if (link) {
          const other = west[link.i];
          const pts = other.pts.slice();
          pts[link.vertex] = junction;
          west[link.i] = { ...other, pts, [link.end]: r[end] };
        }
        continue;
      }
      if (pos[axis] !== area.seam) continue;
      const link = starts.get(r.id)?.find((e) => Math.abs(e.pos[1 - axis] - pos[1 - axis]) <= EDGE_JOIN_TOLERANCE);
      if (!link) continue;
      const other = west[link.i];
      if (other[link.end] < 0) {
        west[link.i] = { ...other, [link.end]: junctions.length };
        junctions.push(link.pos);
      }
      r[end] = west[link.i][link.end];
      r.pts = r.pts.slice();
      r.pts[vertex] = junctions[r[end]];
    }
    return r;
  });
  return { roads: west.concat(east), junctions };
}

export { joinAreaRoads as joinedRoads };

export function mergeEastArea(course, heights, surface, trees, area, elevation, land, newTrees) {
  const h = course.height.outer;
  const s = course.surface;
  const e = area.elevation;
  const l = area.surface;
  const seam = course.bounds.maxX;
  const east = area.maxX - seam;
  const columns = east / h.cell;
  const surfaceColumns = east / s.cell;
  const overlap = (seam - l.x0) / s.cell;
  if (area.version !== 1 || area.seam !== seam || area.origin?.e !== course.origin.e || area.origin?.n !== course.origin.n
    || !Number.isInteger(columns) || columns < 1 || !Number.isInteger(surfaceColumns)
    || !Number.isInteger(overlap) || overlap < 0 || overlap > s.w || l.cell !== s.cell
    || h.x0 + (h.w - 1) * h.cell !== seam || s.x0 + s.w * s.cell !== seam
    || e.x0 !== seam || e.z0 !== h.z0 || e.cell !== h.cell || e.w !== columns + 1 || e.h !== h.h
    || !(Number.isFinite(e.min) && Number.isFinite(e.scale) && e.scale > 0)
    || l.z0 !== s.z0 || l.w !== surfaceColumns + overlap || l.h !== s.h
    || elevation.length !== count(e) || land.length !== count(l) || newTrees.length % 5 !== 0) {
    throw new Error('Green Hills terrain does not align with the CTA atlas');
  }

  const grid = { ...h, w: h.w + columns };
  const mergedHeights = new Uint16Array(grid.offset + count(grid));
  mergedHeights.set(heights.subarray(0, grid.offset));
  const { min, scale } = course.height;
  for (let j = 0; j < grid.h; j++) {
    const old = h.offset + j * h.w;
    const dest = grid.offset + j * grid.w;
    const source = j * e.w;
    mergedHeights.set(heights.subarray(old, old + h.w), dest);
    const seamDelta = min + scale * heights[old + h.w - 1] - (e.min + e.scale * elevation[source]);
    for (let i = 1; i <= columns; i++) {
      const t = Math.min(1, (i * e.cell) / 32);
      const y = e.min + e.scale * elevation[source + i] + seamDelta * (1 - t * t * (3 - 2 * t));
      mergedHeights[dest + h.w - 1 + i] = Math.min(65535, Math.max(0, Math.round((y - min) / scale)));
    }
  }

  const newSurface = { ...s, w: s.w + surfaceColumns };
  const mergedSurface = new Uint8Array(count(newSurface));
  const golfCover = new Set([SURFACE.FAIRWAY, SURFACE.GREEN, SURFACE.FRINGE, SURFACE.TEE, SURFACE.SAND, SURFACE.PATH]);
  for (let j = 0; j < s.h; j++) {
    const dest = j * newSurface.w;
    const source = j * l.w;
    mergedSurface.set(surface.subarray(j * s.w, (j + 1) * s.w), dest);
    mergedSurface.set(land.subarray(source + overlap, source + l.w), dest + s.w);
    // A few Green Hills features straddle the former edge. Preserve painted streets and houses.
    for (let i = 0; i < overlap; i++) {
      const k = dest + s.w - overlap + i;
      if (mergedSurface[k] === SURFACE.ROUGH && golfCover.has(land[source + i])) mergedSurface[k] = land[source + i];
    }
  }

  const mergedTrees = new Float32Array(trees.length + newTrees.length);
  mergedTrees.set(trees);
  mergedTrees.set(newTrees, trees.length);
  const existing = [...course.buildings, ...(course.scenicBuildings ?? [])];
  const existingIds = new Set(existing.map((b) => b.id));
  const alreadyBuilt = existing
    .filter((b) => b.poly.some(([x]) => x >= seam - 30))
    .map((b) => center(b.poly));
  const promoted = (b) => {
    const [x, z] = center(b.poly);
    return x >= course.bounds.minX && x < area.maxX && z > course.bounds.minZ && z < course.bounds.maxZ;
  };
  const buildings = area.buildings.filter((b) => {
    const p = center(b.poly);
    return !existingIds.has(b.id) && !alreadyBuilt.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 3.0);
  });
  const features = { ...course.features };
  for (const [key, rows] of Object.entries(area.features)) features[key] = (features[key] ?? []).concat(rows);
  const places = new Set(course.places?.map((p) => p.name));
  const tiles = course.tiles;
  return {
    course: {
      ...course,
      westBounds: course.bounds,
      bounds: { ...course.bounds, maxX: area.maxX },
      height: { ...course.height, outer: grid },
      surface: newSurface,
      ...joinAreaRoads(course, area),
      features,
      water: (course.water ?? []).concat(area.water),
      buildings: course.buildings.concat((course.scenicBuildings ?? []).filter(promoted), buildings),
      scenicBuildings: (course.scenicBuildings ?? []).filter((b) => !promoted(b)),
      places: (course.places ?? []).concat(area.places.filter((p) => !places.has(p.name))),
      credits: [course.credits, ...(area.credits ?? [])].filter(Boolean).join(' · '),
      tiles: { ...tiles, cols: Math.ceil((area.maxX - tiles.x0) / tiles.size), east: { seam, path: area.tilePath } },
      scenicTerrain: area.scenicTerrain,
      eastAtlas: area.atlas,
      golfMaterials: area.golfMaterials,
      dannerPark: area.dannerPark,
      greenHillsFrontage: area.frontage,
      eastParked: area.parked,
      golfCourses: area.golfCourse ? [...(course.golfCourses ?? []), area.golfCourse] : course.golfCourses,
    },
    heights: mergedHeights,
    surface: mergedSurface,
    trees: mergedTrees,
  };
}
