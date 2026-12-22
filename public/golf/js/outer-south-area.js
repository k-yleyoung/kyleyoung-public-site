import { mergeSouthArea } from './south-area.js';
import { discard } from './config.js';

export { OUTER_SOUTH } from './map-files.js';

export function mergeOuterSouthArea(course, heights, surface, trees, area, elevation, land, newTrees) {
  const { min, scale } = course.height;
  let smallest = Infinity;
  for (const sample of elevation) smallest = Math.min(smallest, sample);
  const lowest = area.elevation.min + area.elevation.scale * smallest;
  const shift = Math.max(0, Math.ceil((min - lowest) / scale));
  const input = shift ? { ...course, height: { ...course.height, min: min - shift * scale } } : course;
  const shifted = shift ? heights.map(sample => {
    if (sample + shift > 65535) throw new Error('South US 65 changes exceed the elevation encoding');
    return sample + shift;
  }) : heights;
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
