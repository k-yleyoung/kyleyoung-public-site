import { mergeSouthArea } from './south-area.js';
import { discard } from './config.js';
import { copyRaised, lowestSample } from './height-grid.js';

export { OUTER_SOUTH } from './map-files.js';

export function mergeOuterSouthArea(course, heights, surface, trees, area, elevation, land, newTrees) {
  const { min, scale } = course.height;
  const lowest = area.elevation.min + area.elevation.scale * lowestSample(elevation);
  const shift = Math.max(0, Math.ceil((min - lowest) / scale));
  const input = shift ? { ...course, height: { ...course.height, min: min - shift * scale } } : course;
  const shifted = shift ? new Uint16Array(heights.length) : heights;
  if (shift) copyRaised(heights, 0, heights.length, shift, shifted, 0, 'South US 65 changes exceed the elevation encoding');
  const joined = mergeSouthArea(input, shifted, surface, trees,
    { ...area, railway: [...(course.railway ?? []), ...(area.railway ?? [])] }, elevation, land, newTrees);
  if (shift) discard(shifted);
  return {
    ...joined,
    course: {
      ...joined.course,
      southAtlas: course.southAtlas,
      outerSouthAtlas: { seam: area.seam, files: area.atlas },
      scenicTerrain: course.scenicTerrain,
      outerSouthScenery: area.scenicTerrain,
      tiles: { ...joined.course.tiles, south: course.tiles.south,
        outerSouth: { seam: area.seam, path: area.tilePath } },
    },
  };
}
