// The northern strip shares the combined west-to-east grid and leaves the existing atlas in place.
import { joinAreaRoads } from './east-area.js';
import { copyRaised } from './height-grid.js';

export { NORTH_CHILLICOTHE } from './map-files.js';

export function mergeNorthArea(course, heights, surface, trees, area, northernHeights, northernSurface, northernTrees) {
  const outer = course.height.outer;
  const land = course.surface;
  const { origin, bounds } = course;
  const addedHeight = area.elevation;
  const addedLand = area.surface;
  const metres = bounds.minZ - area.minZ;
  const heightRows = metres / outer.cell;
  const landRows = metres / land.cell;
  const tileRows = metres / course.tiles.size;
  if (area.version !== 1 || area.seam !== bounds.minZ || area.seam !== course.tiles.z0
    || area.origin?.e !== origin.e || area.origin?.n !== origin.n || area.origin?.zone !== origin.zone
    || !Number.isInteger(heightRows) || heightRows <= 0 || !Number.isInteger(landRows) || !Number.isInteger(tileRows)
    || outer.z0 !== area.seam || land.z0 !== area.seam
    || addedHeight.x0 !== outer.x0 || addedHeight.z0 !== area.minZ
    || addedHeight.cell !== outer.cell || addedHeight.w !== outer.w || addedHeight.h !== heightRows + 1
    || addedLand.x0 !== land.x0 || addedLand.z0 !== area.minZ
    || addedLand.cell !== land.cell || addedLand.w !== land.w || addedLand.h !== landRows
    || !Number.isFinite(addedHeight.min) || !Number.isFinite(addedHeight.scale) || addedHeight.scale <= 0
    || northernHeights.length !== addedHeight.w * addedHeight.h || northernSurface.length !== addedLand.w * addedLand.h
    || heights.length !== outer.offset + outer.w * outer.h || surface.length !== land.w * land.h
    || northernTrees.length % 5 !== 0) {
    throw new Error('The northern Chillicothe survey does not align with the CTA atlas');
  }

  const { min, scale } = course.height;
  const shift = Math.max(0, Math.ceil((min - addedHeight.min) / scale));
  const datum = min - shift * scale;
  const nextOuter = { ...outer, z0: area.minZ, h: outer.h + heightRows };
  const addedSamples = heightRows * outer.w;
  const nextHeights = new Uint16Array(heights.length + addedSamples);
  const put = (i, value) => {
    if (value < 0 || value > 65535) throw new Error('Northern elevation exceeds the CTA height range');
    nextHeights[i] = value;
  };
  const raised = (start, count, at) => copyRaised(heights, start, count, shift, nextHeights, at, 'Northern elevation exceeds the CTA height range');
  raised(0, outer.offset, 0);
  raised(outer.offset, heights.length - outer.offset, outer.offset + addedSamples);
  for (let row = 0; row < heightRows; row++) {
    const t = Math.min(1, (heightRows - row) * outer.cell / 32);
    const edgeWeight = 1 - t * t * (3 - 2 * t);
    for (let col = 0; col < outer.w; col++) {
      const k = row * outer.w + col;
      const seamHeight = min + scale * heights[outer.offset + col];
      const measuredSeam = addedHeight.min + addedHeight.scale * northernHeights[addedSamples + col];
      const measured = addedHeight.min + addedHeight.scale * northernHeights[k];
      put(outer.offset + k, Math.round((measured + edgeWeight * (seamHeight - measuredSeam) - datum) / scale));
    }
  }
  const nextSurface = new Uint8Array(surface.length + northernSurface.length);
  nextSurface.set(northernSurface);
  nextSurface.set(surface, northernSurface.length);
  const nextTrees = new Float32Array(trees.length + northernTrees.length);
  nextTrees.set(trees);
  nextTrees.set(northernTrees, trees.length);

  const ids = new Set([...course.buildings, ...(course.scenicBuildings ?? [])].map(row => row.id));
  for (const row of area.buildings) {
    if (ids.has(row.id)) throw new Error('The northern survey repeats a building ID');
    ids.add(row.id);
  }
  const features = { ...course.features };
  for (const [kind, rows] of Object.entries(area.features)) features[kind] = (features[kind] ?? []).concat(rows);
  return {
    course: {
      ...course,
      bounds: { ...bounds, minZ: area.minZ },
      height: { ...course.height, min: datum, outer: nextOuter },
      surface: { ...land, z0: area.minZ, h: land.h + landRows },
      ...joinAreaRoads(course, area, 1),
      signals: [...(course.signals ?? []), ...area.signals.map(i => i + course.junctions.length)],
      features,
      buildings: course.buildings.concat(area.buildings),
      water: (course.water ?? []).concat(area.water),
      waterTowers: (course.waterTowers ?? []).concat(area.waterTowers ?? []),
      places: (course.places ?? []).concat(area.places),
      labels: (course.labels ?? []).concat(area.labels),
      northernPlaces: area.places,
      northernAtlas: area.atlas,
      northernScenery: area.scenicTerrain,
      credits: [course.credits, ...area.credits].filter(Boolean).join(' · '),
      tiles: { ...course.tiles, north: { rows: tileRows, path: area.tilePath } },
    },
    heights: nextHeights,
    surface: nextSurface,
    trees: nextTrees,
  };
}
