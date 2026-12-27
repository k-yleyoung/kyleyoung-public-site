import { joinAreaRoads } from './east-area.js';
import { copyRaised, lowestSample } from './height-grid.js';

export { OUTER_WEST } from './map-files.js';

export function mergeOuterWestArea(course, heights, surface, trees, area, elevation, land, newTrees) {
  const { origin, bounds } = course;
  const elevationGrid = course.height.outer;
  const surfaceGrid = course.surface;
  const localElevation = area.elevation;
  const localSurface = area.surface;
  const width = bounds.minX - area.minX;
  const depth = area.maxZ - area.minZ;
  const heightColumns = width / elevationGrid.cell;
  const landColumns = width / surfaceGrid.cell;
  const firstHeight = (area.minZ - elevationGrid.z0) / elevationGrid.cell;
  const firstLand = (area.minZ - surfaceGrid.z0) / surfaceGrid.cell;
  const tileColumns = width / course.tiles.size;
  if (area.version !== 1 || area.seam !== bounds.minX
    || area.origin?.e !== origin.e || area.origin?.n !== origin.n || area.origin?.zone !== origin.zone
    || !Number.isInteger(heightColumns) || !Number.isInteger(landColumns) || !Number.isInteger(tileColumns)
    || !Number.isInteger(firstHeight) || !Number.isInteger(firstLand) || width <= 0 || depth <= 0
    || area.minZ < bounds.minZ || area.maxZ > bounds.maxZ
    || localElevation.x0 !== area.minX || localElevation.z0 !== area.minZ || localElevation.cell !== elevationGrid.cell
    || localElevation.w !== heightColumns + 1 || localElevation.h !== depth / elevationGrid.cell + 1
    || !Number.isFinite(localElevation.min) || !Number.isFinite(localElevation.scale) || localElevation.scale <= 0
    || localSurface.x0 !== area.minX || localSurface.z0 !== area.minZ || localSurface.cell !== surfaceGrid.cell
    || localSurface.w !== landColumns || localSurface.h !== depth / surfaceGrid.cell
    || heights.length !== elevationGrid.offset + elevationGrid.w * elevationGrid.h
    || surface.length !== surfaceGrid.w * surfaceGrid.h
    || elevation.length !== localElevation.w * localElevation.h
    || land.length !== localSurface.w * localSurface.h || newTrees.length % 5) {
    throw new Error('Outer western terrain does not align with the CTA atlas');
  }

  const { min, scale } = course.height;
  const lowest = lowestSample(elevation);
  const shift = Math.max(0, Math.ceil((min - localElevation.min - localElevation.scale * lowest) / scale));
  const datum = min - shift * scale;
  const outer = { ...elevationGrid, x0: area.minX, w: elevationGrid.w + heightColumns };
  const shiftedHeights = new Uint16Array(outer.offset + outer.w * outer.h);
  const put = (i, value) => {
    if (value < 0 || value > 65535) throw new Error('Outer western elevation exceeds the atlas height range');
    shiftedHeights[i] = value;
  };
  const raised = (start, count, at) => copyRaised(heights, start, count, shift, shiftedHeights, at, 'Outer western elevation exceeds the atlas height range');
  raised(0, outer.offset, 0);
  for (let row = 0; row < outer.h; row++) {
    const to = outer.offset + row * outer.w;
    const from = outer.offset + row * elevationGrid.w;
    const localRow = row - firstHeight;
    const measured = localRow >= 0 && localRow < localElevation.h;
    const edge = min + heights[from] * scale;
    const localOffset = localRow * localElevation.w;
    const seam = measured ? localElevation.min + elevation[localOffset + heightColumns] * localElevation.scale : edge;
    for (let col = 0; col < heightColumns; col++) {
      const t = Math.min(1, (heightColumns - col) * elevationGrid.cell / 32);
      const fade = 1 - t * t * (3 - 2 * t);
      const y = measured ? localElevation.min + elevation[localOffset + col] * localElevation.scale + (edge - seam) * fade : edge;
      put(to + col, Math.round((y - datum) / scale));
    }
    raised(from, elevationGrid.w, to + heightColumns);
  }
  const nextLand = { ...surfaceGrid, x0: area.minX, w: surfaceGrid.w + landColumns };
  const shiftedSurface = new Uint8Array(nextLand.w * nextLand.h);
  for (let row = 0; row < nextLand.h; row++) {
    const localRow = row - firstLand;
    if (localRow >= 0 && localRow < localSurface.h) {
      shiftedSurface.set(land.subarray(localRow * landColumns, (localRow + 1) * landColumns), row * nextLand.w);
    }
    shiftedSurface.set(surface.subarray(row * surfaceGrid.w, (row + 1) * surfaceGrid.w), row * nextLand.w + landColumns);
  }
  const nextTrees = new Float32Array(trees.length + newTrees.length);
  nextTrees.set(trees);
  nextTrees.set(newTrees, trees.length);
  const ids = new Set([...course.buildings, ...(course.scenicBuildings ?? [])].map(row => row.id));
  for (const building of area.buildings) {
    if (ids.has(building.id)) throw new Error('Outer western survey repeats a building ID');
    ids.add(building.id);
  }
  const band = { seam: area.seam, minX: area.minX, minZ: area.minZ, maxZ: area.maxZ, columns: tileColumns };
  return {
    course: {
      ...course,
      bounds: { ...bounds, minX: area.minX },
      height: { ...course.height, min: datum, outer },
      surface: nextLand,
      ...joinAreaRoads(course, area),
      buildings: course.buildings.concat(area.buildings),
      water: (course.water ?? []).concat(area.water ?? []),
      tiles: { ...course.tiles, outerWest: { ...band, path: area.tilePath } },
      outerWestAtlas: { ...band, files: area.atlas },
      outerWestScenery: area.scenicTerrain,
      credits: [course.credits, ...area.credits].join(' · '),
    },
    heights: shiftedHeights,
    surface: shiftedSurface,
    trees: nextTrees,
  };
}
