// The city map and streamed terrain share the same georeferenced photo grid.
export function tileGrid(course) {
  if (course.tiles) return { ...course.tiles };
  const b = course.bounds;
  const size = 256;
  return { size, x0: b.minX, z0: b.minZ, cols: Math.ceil((b.maxX - b.minX) / size),
    rows: Math.ceil((b.maxZ - b.minZ) / size), px: 0, path: null };
}

export function* photoTiles(course, grid = tileGrid(course), withScenery = false) {
  const b = course.bounds;
  const { size } = grid;
  const seam = grid.east?.seam ?? Infinity;
  const firstWest = -(grid.west?.columns ?? 0);
  const outerWest = grid.outerWest;
  const outerEast = grid.outerEast;
  const outerSouth = grid.outerSouth;
  for (let row = -(grid.north?.rows ?? 0); row < grid.rows; row++) {
    const z0 = grid.z0 + row * size;
    const rawEnd = Math.min(z0 + size, b.maxZ);
    const z1 = Math.min(rawEnd, outerSouth?.seam ?? rawEnd);
    if (rawEnd <= z0) continue;
    for (let col = firstWest - (outerWest?.columns ?? 0); col < grid.cols; col++) {
      const photoX = grid.x0 + col * size;
      const rawX1 = Math.min(photoX + size, b.maxX);
      const x1 = Math.min(rawX1, outerEast?.seam ?? rawX1);
      const tile = { col, row, z0, z1, photoX, size };
      if (outerEast && rawX1 > outerEast.seam) {
        const eastTile = { ...tile, x0: Math.max(photoX, outerEast.seam), x1: rawX1, z1: rawEnd, photoZ: z0 };
        const first = Math.max(z0, outerEast.minZ);
        const last = Math.min(rawEnd, outerEast.maxZ);
        const path = grid.airport && photoX >= grid.airport.seam ? grid.airport.path : outerEast.path;
        if (last > first) yield { ...eastTile, z0: first, z1: last, path };
        if (withScenery && course.outerEastScenery) {
          if (z0 < outerEast.minZ) yield { ...eastTile, z1: Math.min(rawEnd, outerEast.minZ), path: null, scenic: true };
          if (rawEnd > outerEast.maxZ) yield { ...eastTile, z0: Math.max(z0, outerEast.maxZ), path: null, scenic: true };
        }
      }
      if (x1 <= photoX) continue;
      if (col < firstWest) {
        const first = Math.max(z0, outerWest.minZ);
        const last = Math.min(rawEnd, outerWest.maxZ);
        if (last > first) yield { ...tile, x0: photoX, x1, z0: first, z1: last, path: outerWest.path };
        if (withScenery && course.outerWestScenery) {
          if (z0 < outerWest.minZ) yield { ...tile, x0: photoX, x1, z1: Math.min(rawEnd, outerWest.minZ), path: null, scenic: true };
          if (rawEnd > outerWest.maxZ) yield { ...tile, x0: photoX, x1, z0: Math.max(z0, outerWest.maxZ), z1: rawEnd, path: null, scenic: true };
        }
        continue;
      }
      if (outerSouth && rawEnd > outerSouth.seam) {
        yield { ...tile, x0: photoX, x1, z0: Math.max(z0, outerSouth.seam), z1: rawEnd, path: outerSouth.path };
      }
      if (z1 <= z0) continue;
      if (row < 0) {
        yield { ...tile, x0: photoX, x1, path: grid.north.path };
        continue;
      }
      if (col < 0) {
        const surveyed = Math.min(z1, grid.west.maxZ ?? z1);
        if (surveyed > z0) yield { ...tile, x0: photoX, x1, z1: surveyed, path: grid.west.path };
        if (withScenery && surveyed < z1) yield { ...tile, x0: photoX, x1, z0: Math.max(z0, surveyed), path: null, scenic: true };
        continue;
      }
      if (grid.south && row >= grid.south.firstRow) {
        yield { ...tile, x0: photoX, x1, path: grid.south.path };
        continue;
      }
      if (photoX < seam) {
        yield { ...tile, x0: photoX, x1: Math.min(x1, seam), path: grid.path };
      }
      if (x1 > seam) {
        yield { ...tile, x0: Math.max(photoX, seam), x1, path: grid.east.path };
      }
    }
  }
}

export function photoTilePath(tile) {
  return tile.path?.replace('{col}', tile.col).replace('{row}', tile.row) ?? null;
}
