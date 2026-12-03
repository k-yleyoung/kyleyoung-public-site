// The city map and streamed terrain share the same georeferenced photo grid.
export function tileGrid(course) {
  if (course.tiles) return { ...course.tiles };
  const b = course.bounds;
  const size = 256;
  return { size, x0: b.minX, z0: b.minZ, cols: Math.ceil((b.maxX - b.minX) / size),
    rows: Math.ceil((b.maxZ - b.minZ) / size), px: 0, path: null };
}

export function* photoTiles(course, grid = tileGrid(course)) {
  const b = course.bounds;
  const { size } = grid;
  const seam = grid.east?.seam ?? Infinity;
  for (let row = -(grid.north?.rows ?? 0); row < grid.rows; row++) {
    const z0 = grid.z0 + row * size;
    const z1 = Math.min(z0 + size, b.maxZ);
    if (z1 <= z0) continue;
    for (let col = -(grid.west?.columns ?? 0); col < grid.cols; col++) {
      const photoX = grid.x0 + col * size;
      const x1 = Math.min(photoX + size, b.maxX);
      if (x1 <= photoX) continue;
      const tile = { col, row, z0, z1, photoX, size };
      if (row < 0 || col < 0) {
        yield { ...tile, x0: photoX, x1, path: row < 0 ? grid.north.path : grid.west.path };
        continue;
      }
      const south = grid.south && row >= grid.south.firstRow ? grid.south.path : null;
      if (photoX < seam) {
        yield { ...tile, x0: photoX, x1: Math.min(x1, seam), path: south ?? grid.path };
      }
      if (x1 > seam) {
        yield { ...tile, x0: Math.max(photoX, seam), x1, path: south ?? grid.east.path };
      }
    }
  }
}

export function photoTilePath(tile) {
  return tile.path?.replace('{col}', tile.col).replace('{row}', tile.row) ?? null;
}
