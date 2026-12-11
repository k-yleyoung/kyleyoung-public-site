import { SURFACE } from './config.js';
import { joinAreaRoads } from './east-area.js';
import { withButternutPhotoFits, withButternutPhotoSurface, withButternutPhotoTrees } from './butternut-photo-fits.js';
import { withOuterEastPhotoFits } from './outer-east-photo-fits.js';
import { withCorporateDrivePhotoFits } from './corporate-drive-photo-fits.js';
import { withOuterRoadsideSurvey, withOuterRoadsideTrees } from './outer-roadside-survey.js';
import { withHighviewMilwaukee, withHighviewMilwaukeeSurface } from './highview-milwaukee.js';

export const OUTER_EAST = 'outer-east/area.json';

export function mergeOuterEastArea(course, heights, surface, trees, source, elevation, land, newTrees) {
  const streetFit = withHighviewMilwaukee(withOuterEastPhotoFits(source));
  const area = withButternutPhotoFits(withOuterRoadsideSurvey(withCorporateDrivePhotoFits(streetFit)));
  const { origin, bounds } = course;
  const { seam, minZ, maxZ, maxX } = area;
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
  if (area.version !== 1 || seam !== bounds.maxX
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
    throw new Error('Outer eastern terrain does not align with the CTA atlas');
  }

  const { min, scale } = course.height;
  let lowest = Infinity;
  for (const sample of elevation) lowest = Math.min(lowest, sample);
  const shift = Math.max(0, Math.ceil((min - localHeight.min - localHeight.scale * lowest) / scale));
  const datum = min - shift * scale;
  const heightGrid = { ...oldHeight, w: oldHeight.w + heightColumns };
  const nextHeights = new Uint16Array(heightGrid.offset + heightGrid.w * heightGrid.h);
  const writeHeight = (i, value) => {
    if (value < 0 || value > 65535) throw new Error('Outer eastern elevation exceeds the atlas height range');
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

  for (const [x, z, metres] of area.terrainCorrections ?? []) {
    const col = (x - heightGrid.x0) / heightGrid.cell;
    const row = (z - heightGrid.z0) / heightGrid.cell;
    if (x <= seam || x > maxX || z < minZ || z > maxZ
      || !Number.isInteger(col) || !Number.isInteger(row) || !Number.isFinite(metres)) {
      throw new Error('Eastern photo fit does not match a surveyed height point');
    }
    const index = heightGrid.offset + row * heightGrid.w + col;
    writeHeight(index, nextHeights[index] + Math.round(metres / scale));
  }

  const surfaceGrid = { ...oldSurface, w: oldSurface.w + surfaceColumns };
  const surveyedLand = withHighviewMilwaukeeSurface(area, withButternutPhotoSurface(area, land));
  const nextSurface = new Uint8Array(surfaceGrid.w * surfaceGrid.h);
  nextSurface.fill(SURFACE.OB);
  for (let row = 0; row < surfaceGrid.h; row++) {
    const to = row * surfaceGrid.w;
    nextSurface.set(surface.subarray(row * oldSurface.w, (row + 1) * oldSurface.w), to);
    const localRow = row - firstSurface;
    if (localRow >= 0 && localRow < localSurface.h) {
      nextSurface.set(surveyedLand.subarray(localRow * localSurface.w, (localRow + 1) * localSurface.w), to + oldSurface.w);
    }
  }

  newTrees = withOuterRoadsideTrees(newTrees);
  const nextTrees = new Float32Array(trees.length + newTrees.length);
  nextTrees.set(trees);
  nextTrees.set(newTrees, trees.length);
  const inEast = ({ poly }) => {
    const x = poly.reduce((sum, point) => sum + point[0], 0) / poly.length;
    const z = poly.reduce((sum, point) => sum + point[1], 0) / poly.length;
    return x >= seam && x < maxX && z >= minZ && z < maxZ;
  };
  const existingIds = new Set(course.buildings.map(row => row.id));
  const surveyed = area.buildings.filter(row => !existingIds.has(row.id));
  const surveyedIds = new Set(surveyed.map(row => row.id));
  if (surveyedIds.size !== surveyed.length) throw new Error('Outer eastern survey repeats a building ID');
  const oldScenery = (course.scenicBuildings ?? []).filter(row => !surveyedIds.has(row.id));
  const features = { ...course.features };
  for (const [key, rows] of Object.entries(area.features ?? {})) features[key] = (features[key] ?? []).concat(rows);
  const band = { seam, maxX, minZ, maxZ };
  return {
    course: {
      ...course,
      ...joinAreaRoads(course, area),
      features,
      bounds: { ...bounds, maxX },
      height: { ...course.height, min: datum, outer: heightGrid },
      surface: surfaceGrid,
      buildings: course.buildings.concat(oldScenery.filter(inEast), surveyed),
      scenicBuildings: oldScenery.filter(row => !inEast(row)),
      water: (course.water ?? []).concat(area.water ?? []),
      railway: (course.railway ?? []).concat(area.railway ?? []),
      treeCrownProfiles: (course.treeCrownProfiles ?? []).concat(area.treeCrownProfiles ?? []),
      mownLawns: (course.mownLawns ?? []).concat(area.mownLawns ?? []),
      tiles: { ...course.tiles, cols: Math.ceil((maxX - course.tiles.x0) / course.tiles.size),
        outerEast: { ...band, path: area.tilePath } },
      outerEastAtlas: { ...band, files: area.atlas, tilledFields: area.tilledFields },
      outerEastScenery: area.scenicTerrain,
      credits: [course.credits, ...(area.credits ?? [])].filter(Boolean).join(' · '),
    },
    heights: nextHeights,
    surface: nextSurface,
    trees: withButternutPhotoTrees(area, nextTrees),
  };
}
