// Chillicothe Municipal Airport (CHT) map area: x 3392..5696 across the State Route V band (z 404..4244).
// Built by local/airport-dec12/tools/build-airport-area.py from USGS 3DEP, NAIP 2024, MSDIS 2023–24,
// OpenStreetMap, FEMA USA Structures and the FAA/MoDOT airport survey (local/airport-dec12/layout.json).
import { SURFACE } from './config.js';
import { joinAreaRoads } from './east-area.js';
import { airportSolids, byId, destructibles, FUEL, openBays, toWorld } from './airport-buildings-data.js';
import { FAMILY_HANGAR, FAMILY_PLANE_SOLID, TERMINAL_CARS } from './airport-ground-layout.js';
import { airportMapFeatures } from './airport-ground-map.js';
import { fillRoadNotches } from './road-culverts.js';

export { AIRPORT } from './map-files.js';

const JOIN = 0.7;

/**
 * Join an area road that runs past the seam onto an existing dead end of the same road. The westbound
 * US 36 carriageway in the earlier tract stops 230 m short of its old edge; the airport survey carries it on.
 */
function linkDeadEnds(course, area) {
  const roads = course.roads.slice();
  const junctions = course.junctions.slice();
  const areaRoads = area.roads.map((road) => {
    const r = { ...road };
    for (const [end, i] of [['a', 0], ['b', r.pts.length - 1]]) {
      const [x, z] = r.pts[i];
      if (r[end] !== -1 || x >= area.seam) continue;
      const index = roads.findIndex((old) => old.id === r.id && [['a', 0], ['b', old.pts.length - 1]].some(([e, k]) =>
        old[e] === -1 && Math.hypot(old.pts[k][0] - x, old.pts[k][1] - z) <= JOIN));
      if (index < 0) continue;
      const old = roads[index];
      const [oldEnd, k] = old.a === -1 && Math.hypot(old.pts[0][0] - x, old.pts[0][1] - z) <= JOIN ? ['a', 0] : ['b', old.pts.length - 1];
      const point = old.pts[k];
      // Area junction indices are shifted by joinAreaRoads; the shared junction goes after them.
      r[end] = { shared: point };
      r.pts = r.pts.slice();
      r.pts[i] = point;
      roads[index] = { ...old, [oldEnd]: { shared: point } };
    }
    return r;
  });
  return { course: { ...course, roads, junctions }, area: { ...area, roads: areaRoads } };
}

function resolveShared(roads, junctions) {
  const made = new Map();
  const index = (point) => {
    const key = point.join(',');
    if (!made.has(key)) {
      made.set(key, junctions.length);
      junctions.push(point);
    }
    return made.get(key);
  };
  return roads.map((road) => (typeof road.a === 'object' || typeof road.b === 'object')
    ? { ...road, a: typeof road.a === 'object' ? index(road.a.shared) : road.a, b: typeof road.b === 'object' ? index(road.b.shared) : road.b }
    : road);
}

/** Paint ROAD cells along an area road where it runs over the earlier tract's surface grid. */
function paintRoad(surface, grid, road, seam) {
  const half = road.width / 2;
  for (let s = 1; s < road.pts.length; s++) {
    const [ax, az] = road.pts[s - 1];
    const [bx, bz] = road.pts[s];
    if (ax >= seam && bx >= seam) continue;
    const length = Math.hypot(bx - ax, bz - az);
    for (let t = 0; t <= length; t += 0.5) {
      const x = ax + (bx - ax) * t / length;
      const z = az + (bz - az) * t / length;
      if (x >= seam) continue;
      for (let dz = -half; dz <= half; dz += 0.5) {
        for (let dx = -half; dx <= half; dx += 0.5) {
          if (dx * dx + dz * dz > half * half) continue;
          const i = Math.floor((x + dx - grid.x0) / grid.cell);
          const j = Math.floor((z + dz - grid.z0) / grid.cell);
          if (i < 0 || j < 0 || i >= grid.w || j >= grid.h) continue;
          const k = j * grid.w + i;
          if (surface[k] === SURFACE.ROUGH || surface[k] === SURFACE.PATH) surface[k] = SURFACE.ROAD;
        }
      }
    }
  }
}

/**
 * Footprints that block walkers and cars but are too small or too new for the surveyed raster: the airport buildings'
 * open-structure walls, posts, tanks and poles (airport-buildings-data.js airportSolids), the 29 fuel-farm guard posts
 * and N5807R parked in its bay. World [x, z] polygons.
 */
export function airportObstacles() {
  const out = airportSolids().map((solid) => solid.poly);
  const { from, to, count } = FUEL.bollards;
  for (let i = 0; i < count; i++) {
    const x = from[0] + ((to[0] - from[0]) * i) / (count - 1), z = from[1] + ((to[1] - from[1]) * i) / (count - 1);
    out.push([[x - 0.08, z - 0.08], [x + 0.08, z - 0.08], [x + 0.08, z + 0.08], [x - 0.08, z + 0.08]]);
  }
  const b = (FAMILY_HANGAR.heading * Math.PI) / 180, [px, pz] = FAMILY_HANGAR.parked;
  // Model frame: +x right wing, +z tail; the nose points along the bearing.
  out.push(FAMILY_PLANE_SOLID.map(([u, v]) => [px + Math.cos(b) * u - Math.sin(b) * v, pz + Math.sin(b) * u + Math.cos(b) * v]));
  return out;
}

/**
 * The floors of the hangars that stand open (N5807R's bay and the maintenance shop), from the door line to the back wall
 * between the side walls (world [x, z] rings). The surveyed raster has both as BUILDING, with an older, narrower bay
 * carved out of the first; the loader opens these floors so they are walkable, then paints walls, fittings and the plane
 * back in as obstacles.
 */
export function openHangarFloors() {
  return openBays().map(({ id, x0, x1, z0, z1 }) => {
    const b = byId(id);
    return [toWorld(b, x0 + 0.2, z0 + 0.4), toWorld(b, x1 - 0.2, z0 + 0.4), toWorld(b, x1 - 0.2, z1 + 0.3), toWorld(b, x0 + 0.2, z1 + 0.3)];
  });
}

/** Paint one obstacle polygon as BUILDING cells (or `code`): posts take their own cell, thin walls every cell they touch. */
export function paintObstacle(surface, grid, poly, code = SURFACE.BUILDING) {
  const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  const put = (x, z) => {
    const i = Math.floor((x - grid.x0) / grid.cell), j = Math.floor((z - grid.z0) / grid.cell);
    if (i >= 0 && j >= 0 && i < grid.w && j < grid.h) surface[j * grid.w + i] = code;
  };
  if (x1 - x0 < grid.cell && z1 - z0 < grid.cell) return put((x0 + x1) / 2, (z0 + z1) / 2);
  let area = 0;
  for (let k = 0; k < poly.length; k++) {
    const [ax, az] = poly[k], [bx, bz] = poly[(k + 1) % poly.length];
    area += (ax * bz - bx * az) / 2;
  }
  // Walls, tanks and signs: trace the outline so a strip thinner than a cell still blocks. Large closed footprints
  // (already in the surveyed raster) keep the cell-centre rule so door pads and lanes stay open.
  if (Math.abs(area) < 30) {
    for (let k = 0; k < poly.length; k++) {
      const [ax, az] = poly[k], [bx, bz] = poly[(k + 1) % poly.length];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (grid.cell * 0.4)));
      for (let n = 0; n <= steps; n++) put(ax + ((bx - ax) * n) / steps, az + ((bz - az) * n) / steps);
    }
  }
  for (let z = Math.floor(z0) + 0.5; z < z1; z += grid.cell) {
    for (let x = Math.floor(x0) + 0.5; x < x1; x += grid.cell) {
      let inside = false;
      for (let k = 0, l = poly.length - 1; k < poly.length; l = k++) {
        const [ax, az] = poly[k], [bx, bz] = poly[l];
        if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
      }
      if (inside) put(x, z);
    }
  }
}

export function mergeAirportArea(course, heights, surface, trees, area, elevation, land, newTrees) {
  const { origin, bounds } = course;
  const { seam, minZ, maxZ, maxX } = area;
  const east = course.tiles?.outerEast;
  const oldHeight = course.height.outer;
  const oldSurface = course.surface;
  const localHeight = area.elevation;
  const localSurface = area.surface;
  const width = maxX - seam;
  const depth = maxZ - minZ;
  const heightColumns = width / oldHeight.cell;
  const surfaceColumns = width / oldSurface.cell;
  const firstHeight = (minZ - oldHeight.z0) / oldHeight.cell;
  const firstSurface = (minZ - oldSurface.z0) / oldSurface.cell;
  if (area.version !== 1 || seam !== bounds.maxX || !east || east.minZ !== minZ || east.maxZ !== maxZ
    || area.origin?.e !== origin.e || area.origin?.n !== origin.n || area.origin?.zone !== origin.zone
    || !Number.isInteger(heightColumns) || !Number.isInteger(surfaceColumns) || width <= 0 || depth <= 0
    || !Number.isInteger(firstHeight) || !Number.isInteger(firstSurface) || minZ < bounds.minZ || maxZ > bounds.maxZ
    || oldHeight.x0 + (oldHeight.w - 1) * oldHeight.cell !== seam || oldSurface.x0 + oldSurface.w * oldSurface.cell !== seam
    || localHeight.x0 !== seam || localHeight.z0 !== minZ || localHeight.cell !== oldHeight.cell
    || localHeight.w !== heightColumns + 1 || localHeight.h !== depth / oldHeight.cell + 1
    || !Number.isFinite(localHeight.min) || !Number.isFinite(localHeight.scale) || localHeight.scale <= 0
    || localSurface.x0 !== seam || localSurface.z0 !== minZ || localSurface.cell !== oldSurface.cell
    || localSurface.w !== surfaceColumns || localSurface.h !== depth / oldSurface.cell
    || heights.length !== oldHeight.offset + oldHeight.w * oldHeight.h
    || surface.length !== oldSurface.w * oldSurface.h
    || elevation.length !== localHeight.w * localHeight.h || land.length !== localSurface.w * localSurface.h
    || newTrees.length % 5) {
    throw new Error('Airport terrain does not align with the CTA atlas');
  }

  const { min, scale } = course.height;
  let lowest = Infinity;
  for (const sample of elevation) lowest = Math.min(lowest, sample);
  const shift = Math.max(0, Math.ceil((min - localHeight.min - localHeight.scale * lowest) / scale));
  const datum = min - shift * scale;
  const heightGrid = { ...oldHeight, w: oldHeight.w + heightColumns };
  const nextHeights = new Uint16Array(heightGrid.offset + heightGrid.w * heightGrid.h);
  const writeHeight = (i, value) => {
    if (value < 0 || value > 65535) throw new Error('Airport elevation exceeds the atlas height range');
    nextHeights[i] = value;
  };
  for (let i = 0; i < heightGrid.offset; i++) writeHeight(i, heights[i] + shift);
  for (let row = 0; row < heightGrid.h; row++) {
    const from = oldHeight.offset + row * oldHeight.w;
    const to = heightGrid.offset + row * heightGrid.w;
    const rowEnd = to + oldHeight.w;
    if (shift) {
      for (let col = 0; col < oldHeight.w; col++) writeHeight(to + col, heights[from + col] + shift);
    } else {
      nextHeights.set(heights.subarray(from, from + oldHeight.w), to);
    }
    const localRow = row - firstHeight;
    const edgeSample = heights[from + oldHeight.w - 1];
    if (localRow < 0 || localRow >= localHeight.h) {
      nextHeights.fill(edgeSample + shift, rowEnd, to + heightGrid.w);
      continue;
    }
    const source = localRow * localHeight.w;
    const edge = min + edgeSample * scale;
    const delta = edge - (localHeight.min + elevation[source] * localHeight.scale);
    // Fade the new DEM into the original seam without moving the prior terrain.
    for (let col = 1; col <= heightColumns; col++) {
      const t = Math.min(1, col * heightGrid.cell / 32);
      const y = localHeight.min + elevation[source + col] * localHeight.scale + delta * (1 - t * t * (3 - 2 * t));
      writeHeight(rowEnd + col - 1, Math.round((y - datum) / scale));
    }
  }

  // The drive out from town: the country roads east of the city (outer east and airport areas, bare-earth lidar) cross
  // creek channels on culverts the elevation does not have; fill those notches under the roads (road-culverts.js).
  const bridged = new Set((course.drivableBridges ?? []).flatMap((b) => [b.road, ...(b.approaches ?? [])]));
  const countryRoads = [...course.roads, ...area.roads].filter((road) => !bridged.has(road.id) && road.pts?.length > 1
    && road.pts.every(([x, z]) => x >= east.seam && z >= minZ && z <= maxZ));
  fillRoadNotches(nextHeights, heightGrid, datum, scale, countryRoads);

  const surfaceGrid = { ...oldSurface, w: oldSurface.w + surfaceColumns };
  const nextSurface = new Uint8Array(surfaceGrid.w * surfaceGrid.h);
  nextSurface.fill(SURFACE.OB);
  for (let row = 0; row < surfaceGrid.h; row++) {
    const to = row * surfaceGrid.w;
    nextSurface.set(surface.subarray(row * oldSurface.w, (row + 1) * oldSurface.w), to);
    const localRow = row - firstSurface;
    if (localRow >= 0 && localRow < localSurface.h) {
      nextSurface.set(land.subarray(localRow * localSurface.w, (localRow + 1) * localSurface.w), to + oldSurface.w);
    }
  }
  for (const road of area.roads) {
    if (road.pts.some(([x]) => x < seam)) paintRoad(nextSurface, surfaceGrid, road, seam);
  }
  for (const floor of openHangarFloors()) paintObstacle(nextSurface, surfaceGrid, floor, SURFACE.PATH);
  for (const poly of airportObstacles()) paintObstacle(nextSurface, surfaceGrid, poly);

  const nextTrees = new Float32Array(trees.length + newTrees.length);
  nextTrees.set(trees);
  nextTrees.set(newTrees, trees.length);
  const inBand = ({ poly }) => {
    const x = poly.reduce((sum, point) => sum + point[0], 0) / poly.length;
    const z = poly.reduce((sum, point) => sum + point[1], 0) / poly.length;
    return x >= seam && x < maxX && z >= minZ && z < maxZ;
  };
  const existingIds = new Set(course.buildings.map(row => row.id));
  const surveyed = area.buildings.filter(row => !existingIds.has(row.id));
  const surveyedIds = new Set(surveyed.map(row => row.id));
  if (surveyedIds.size !== surveyed.length) throw new Error('Airport survey repeats a building ID');
  const oldScenery = (course.scenicBuildings ?? []).filter(row => !surveyedIds.has(row.id));
  const linked = linkDeadEnds(course, area);
  const joined = joinAreaRoads(linked.course, linked.area);
  const credits = [course.credits, ...(area.credits ?? [])].filter(Boolean).join(' · ').split(' · ');
  const band = { seam, maxX, minZ, maxZ };
  return {
    course: {
      ...course,
      roads: resolveShared(joined.roads, joined.junctions),
      junctions: joined.junctions,
      bounds: { ...bounds, maxX },
      height: { ...course.height, min: datum, outer: heightGrid },
      surface: surfaceGrid,
      buildings: course.buildings.concat(oldScenery.filter(inBand), surveyed),
      scenicBuildings: oldScenery.filter(row => !inBand(row)),
      water: (course.water ?? []).concat(area.water ?? []),
      railway: (course.railway ?? []).concat(area.railway ?? []),
      treeCrownProfiles: (course.treeCrownProfiles ?? []).concat(area.treeCrownProfiles ?? []),
      mownLawns: (course.mownLawns ?? []).concat(area.mownLawns ?? []),
      // their own park:92000+ ids (roam.js), so no index-based park:N id elsewhere in town moves
      airportParked: TERMINAL_CARS,
      // runway, taxiways, aprons, buildings, label and terminal for the radar and the city map (airport-ground-map.js)
      airportMap: airportMapFeatures(),
      // the hangars and terminal for the shared damage API (destruct-state.js reads course.destructibles)
      destructibles: (course.destructibles ?? []).concat(destructibles()),
      tiles: { ...course.tiles, cols: Math.ceil((maxX - course.tiles.x0) / course.tiles.size),
        airport: { ...band, path: area.tilePath } },
      airportAtlas: { ...band, files: area.atlas },
      airportScenery: area.scenicTerrain,
      credits: [...new Set(credits)].join(' · '),
    },
    heights: nextHeights,
    surface: nextSurface,
    trees: nextTrees,
  };
}
