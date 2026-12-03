import { joinedRoads } from './east-area.js';

export const DOWNTOWN = 'downtown/area.json';

function centroidInBand(building, seam, end) {
  const z = building.poly.reduce((sum, point) => sum + point[1], 0) / building.poly.length;
  return z >= seam && z < end;
}

export function mergeSouthArea(course, heights, surface, trees, area, elevation, land, newTrees) {
  const height = course.height.outer;
  const ground = course.surface;
  const dem = area.elevation;
  const grid = area.surface;
  const seam = course.bounds.maxZ;
  const depth = area.maxZ - seam;
  const rows = depth / height.cell;
  const surfaceRows = depth / ground.cell;
  if (area.version !== 1 || area.seam !== seam
    || area.origin?.e !== course.origin.e || area.origin?.n !== course.origin.n
    || !Number.isInteger(rows) || rows < 1 || !Number.isInteger(surfaceRows)
    || height.z0 + (height.h - 1) * height.cell !== seam
    || ground.z0 + ground.h * ground.cell !== seam
    || dem.x0 !== height.x0 || dem.z0 !== seam || dem.cell !== height.cell || dem.w !== height.w || dem.h !== rows + 1
    || !(Number.isFinite(dem.min) && Number.isFinite(dem.scale) && dem.scale > 0)
    || grid.x0 !== ground.x0 || grid.z0 !== seam || grid.cell !== ground.cell || grid.w !== ground.w || grid.h !== surfaceRows
    || elevation.length !== dem.w * dem.h || land.length !== grid.w * grid.h || newTrees.length % 5) {
    throw new Error('Downtown terrain does not align with the CTA atlas');
  }

  const { min, scale } = course.height;
  const joined = new Uint16Array(heights.length + rows * dem.w);
  joined.set(heights);
  for (let i = 0; i < dem.w; i++) {
    const last = min + scale * heights[heights.length - dem.w + i];
    const correction = last - (dem.min + dem.scale * elevation[i]);
    for (let j = 1; j <= rows; j++) {
      const t = Math.min(1, j * dem.cell / 32);
      const y = dem.min + dem.scale * elevation[j * dem.w + i] + correction * (1 - t * t * (3 - 2 * t));
      joined[heights.length + (j - 1) * dem.w + i] = Math.min(65535, Math.max(0, Math.round((y - min) / scale)));
    }
  }

  const joinedSurface = new Uint8Array(surface.length + land.length);
  joinedSurface.set(surface);
  joinedSurface.set(land, surface.length);
  const joinedTrees = new Float32Array(trees.length + newTrees.length);
  joinedTrees.set(trees);
  joinedTrees.set(newTrees, trees.length);

  const features = { ...course.features };
  for (const [category, featuresInBand] of Object.entries(area.features)) {
    features[category] = (features[category] ?? []).concat(featuresInBand);
  }
  const ids = new Set(course.buildings.map((building) => building.id));
  const newBuildings = area.buildings.filter((building) => !ids.has(building.id));
  const names = new Set(course.places.map((place) => place.name));
  const tiles = course.tiles;
  const firstRow = Math.floor((seam - tiles.z0) / tiles.size);
  return {
    course: {
      ...course,
      bounds: { ...course.bounds, maxZ: area.maxZ },
      ...joinedRoads(course, area, 1),
      height: { ...course.height, outer: { ...height, h: height.h + rows } },
      surface: { ...ground, h: ground.h + surfaceRows },
      features,
      water: (course.water ?? []).concat(area.water),
      railway: area.railway ?? course.railway,
      drivableBridges: area.drivableBridges ?? course.drivableBridges,
      roadGuides: (course.roadGuides ?? []).concat(area.roadGuides ?? []),
      signals: (course.signals ?? []).concat((area.signals ?? []).map(id => id + course.junctions.length)),
      parkingMarkings: (course.parkingMarkings ?? []).concat(area.parkingMarkings ?? []),
      parked: (course.parked ?? []).concat(area.parked ?? []),
      entrySteps: area.entrySteps ?? course.entrySteps,
      buildings: course.buildings.concat(newBuildings),
      scenicBuildings: (course.scenicBuildings ?? []).filter((b) => !centroidInBand(b, seam, area.maxZ)),
      places: course.places.concat(area.places.filter((place) => !names.has(place.name))),
      credits: [course.credits, ...area.credits].join(' · '),
      southAtlas: area.atlas,
      scenicTerrain: area.scenicTerrain ?? course.scenicTerrain,
      tiles: { ...tiles, rows: Math.ceil((area.maxZ - tiles.z0) / tiles.size), south: { firstRow, path: area.tilePath } },
    },
    heights: joined,
    surface: joinedSurface,
    trees: joinedTrees,
  };
}
