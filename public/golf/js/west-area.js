// Add a western survey without rebuilding the base atlas or changing property IDs.
import { joinAreaRoads } from './east-area.js';
import { copyRaised, lowestSample } from './height-grid.js';

export { WEST_CHILLICOTHE } from './map-files.js';

const count = grid => grid.w * grid.h;

function mergeElevation(heights, previous, source, samples, columns, datum, scale) {
  const lowest = source.min + source.scale * Math.min(65535, lowestSample(samples));
  const shift = Math.max(0, Math.ceil((datum - lowest) / scale));
  const min = datum - shift * scale;
  const grid = { ...previous, x0: source.x0, w: previous.w + columns };
  const result = new Uint16Array(grid.offset + count(grid));
  const write = (i, value) => {
    if (value < 0 || value > 65535) throw new Error('West elevation exceeds the atlas height range');
    result[i] = value;
  };
  const raised = (start, amount, at) => copyRaised(heights, start, amount, shift, result, at, 'West elevation exceeds the atlas height range');
  raised(0, previous.offset, 0);
  for (let j = 0; j < grid.h; j++) {
    const original = previous.offset + j * previous.w;
    const west = j * source.w;
    const target = grid.offset + j * grid.w;
    raised(original, previous.w, target + columns);
    if (j >= source.h) {
      // The downtown map extends south of the west survey. Continue its edge as scenery.
      const end = grid.offset + (source.h - 1) * grid.w;
      const edge = heights[original] + shift;
      const blend = Math.min(1, (j - source.h + 1) * previous.cell / 128);
      for (let i = 0; i < columns; i++) write(target + i, Math.round(result[end + i] * (1 - blend) + edge * blend));
      continue;
    }
    const actualSeam = datum + scale * heights[original];
    const measuredSeam = source.min + source.scale * samples[west + columns];
    for (let i = 0; i < columns; i++) {
      const t = Math.min(1, (columns - i) * previous.cell / 32);
      const y = source.min + source.scale * samples[west + i]
        + (actualSeam - measuredSeam) * (1 - t * t * (3 - 2 * t));
      write(target + i, Math.round((y - min) / scale));
    }
  }
  return { grid, result, min };
}

export function mergeWestArea(course, heights, surface, trees, area, elevation, land, newTrees) {
  const seam = course.bounds.minX;
  const terrain = course.height.outer;
  const existingLand = course.surface;
  const localTerrain = area.elevation;
  const localLand = area.surface;
  const maxZ = course.bounds.maxZ;
  const coreOnly = maxZ === area.coreSouth;
  const width = seam - area.minX;
  const depth = area.maxZ - course.bounds.minZ;
  const columns = width / terrain.cell;
  const cells = width / existingLand.cell;
  const tileColumns = width / course.tiles.size;
  if (area.version !== 1 || area.seam !== seam || (!coreOnly && maxZ < area.maxZ)
    || area.origin?.e !== course.origin.e || area.origin?.n !== course.origin.n || area.origin?.zone !== course.origin.zone
    || !Number.isInteger(columns) || columns < 1 || !Number.isInteger(cells) || !Number.isInteger(tileColumns) || tileColumns < 1
    || terrain.x0 !== seam || existingLand.x0 !== seam
    || localTerrain.x0 !== area.minX || localTerrain.z0 !== terrain.z0 || localTerrain.cell !== terrain.cell
    || localTerrain.w !== columns + 1 || localTerrain.h !== depth / localTerrain.cell + 1
    || !Number.isFinite(localTerrain.min) || !Number.isFinite(localTerrain.scale) || localTerrain.scale <= 0
    || localLand.x0 !== area.minX || localLand.z0 !== existingLand.z0 || localLand.cell !== existingLand.cell
    || localLand.w !== cells || localLand.h !== depth / localLand.cell || heights.length !== terrain.offset + count(terrain)
    || surface.length !== count(existingLand) || elevation.length !== count(localTerrain)
    || land.length !== count(localLand) || newTrees.length % 5 !== 0) {
    throw new Error('The west survey does not align with the CTA atlas');
  }

  const outer = mergeElevation(heights, terrain, localTerrain, elevation, columns, course.height.min, course.height.scale);
  const surfaceGrid = { ...existingLand, x0: area.minX, w: existingLand.w + cells };
  const mergedLand = new Uint8Array(count(surfaceGrid));
  for (let j = 0; j < surfaceGrid.h; j++) {
    const k = j * surfaceGrid.w;
    if (j < localLand.h) mergedLand.set(land.subarray(j * cells, (j + 1) * cells), k);
    mergedLand.set(surface.subarray(j * existingLand.w, (j + 1) * existingLand.w), k + cells);
  }
  const westernTrees = coreOnly ? newTrees.filter((_, i) => newTrees[i - i % 5 + 1] < maxZ) : newTrees;
  const mergedTrees = new Float32Array(trees.length + westernTrees.length);
  mergedTrees.set(trees);
  mergedTrees.set(westernTrees, trees.length);

  const centerZ = row => row.poly.reduce((sum, p) => sum + p[1], 0) / row.poly.length;
  const buildingRows = coreOnly ? area.buildings.filter(b => centerZ(b) < maxZ) : area.buildings;
  const ids = new Set([...course.buildings, ...(course.scenicBuildings ?? [])].map(building => building.id));
  for (const { id } of buildingRows) {
    if (ids.has(id)) throw new Error('The west survey repeats a building ID');
    ids.add(id);
  }
  const { roads, junctions } = coreOnly ? area.coreNetwork : area;
  const visited = new Map(area.places.map(place => [place.name, place]));
  const places = (course.places ?? []).map(place => {
    const next = visited.get(place.name);
    visited.delete(place.name);
    return next ? { ...place, ...next } : place;
  });
  const features = { ...course.features };
  for (const [kind, records] of Object.entries(area.features)) features[kind] = (features[kind] ?? []).concat(records);
  return {
    course: {
      ...course,
      westBounds: course.westBounds ?? course.bounds,
      bounds: { ...course.bounds, minX: area.minX },
      height: { ...course.height, min: outer.min, outer: outer.grid },
      surface: surfaceGrid,
      ...joinAreaRoads(course, { seam, roads, junctions }),
      features,
      water: (course.water ?? []).concat(area.water.filter(row => centerZ(row) < maxZ)),
      buildings: course.buildings.concat(buildingRows),
      places: places.concat([...visited.values()]),
      labels: (course.labels ?? []).concat(area.labels),
      credits: [course.credits, ...area.credits].filter(Boolean).join(' · '),
      tiles: { ...course.tiles, west: { columns: tileColumns, path: area.tilePath, maxZ: Math.min(maxZ, area.maxZ) } },
      westernAtlas: { files: area.atlas, maxZ: area.maxZ },
      westernScenery: area.scenicTerrain,
    },
    heights: outer.result,
    surface: mergedLand,
    trees: mergedTrees,
  };
}
