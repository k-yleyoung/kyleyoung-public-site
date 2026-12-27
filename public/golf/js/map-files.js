// No renderer or world builders here. Start reading the admitted guest's
// map while the much larger city module graph is still in flight.
import { inflate, mapUnpacker } from './map-unpack.js';
import { PHONE, phonePicture, unpackHills } from './phone-map.js';
import { steadyFetch } from './steady-load.js';

export const AIRPORT = 'airport/area.json';
export const DOWNTOWN = 'downtown/area.json';
export const GREEN_HILLS = 'green-hills/area.json';
export const NORTH_CHILLICOTHE = 'north-chillicothe/area.json';
export const OUTER_EAST = 'outer-east/area.json';
export const OUTER_SOUTH = 'outer-south/area.json';
export const OUTER_WEST = 'outer-west/area.json';
export const WEST_CHILLICOTHE = 'west-chillicothe/area.json';

export class WorldLoadError extends Error {
  constructor(file, cause) {
    super(`Could not load ${file}`);
    this.name = 'WorldLoadError';
    this.file = file;
    this.cause = cause;
  }
}

async function fetchFile(baseUrl, file, fetchImpl) {
  let response;
  try {
    response = await steadyFetch(baseUrl + file, fetchImpl);
  } catch (err) {
    throw new WorldLoadError(file, err);
  }
  if (!response.ok) throw new WorldLoadError(file, new Error(`HTTP ${response.status}`));
  return response;
}

async function gunzip(response, file) {
  try {
    return await inflate(await response.arrayBuffer());
  } catch (err) {
    throw new WorldLoadError(file, err);
  }
}

export function sampleGrid(heights, g, x, z) {
  let u = (x - g.x0) / g.cell, v = (z - g.z0) / g.cell;
  if (u < 0) u = 0; else if (u > g.w - 1.000001) u = g.w - 1.000001;
  if (v < 0) v = 0; else if (v > g.h - 1.000001) v = g.h - 1.000001;
  const i = u | 0, j = v | 0; // whole numbers: a frame asks for thousands of heights
  const fu = u - i;
  const fv = v - j;
  const k = g.offset + j * g.w + i;
  const a = heights[k];
  const b = heights[k + 1];
  const c = heights[k + g.w];
  const d = heights[k + g.w + 1];
  return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv;
}

/** Load the optional elevation layer used by the backdrop outside the playable map; `phone` takes the small copy. */
export async function loadScenicHeight(baseUrl, grid, fetchImpl = globalThis.fetch.bind(globalThis), phone = false) {
  if (phone) {
    const small = await gunzip(await fetchFile(baseUrl, PHONE + grid.file, fetchImpl), PHONE + grid.file);
    const hills = unpackHills(small, grid);
    return (x, z) => hills.grid.scale * sampleGrid(hills.heights, hills.grid, x, z);
  }
  const data = await gunzip(await fetchFile(baseUrl, grid.file, fetchImpl), grid.file);
  if (data.byteLength !== 2 * grid.w * grid.h || grid.w < 2 || grid.h < 2 || grid.cell <= 0) {
    throw new WorldLoadError(grid.file, new Error('Unexpected scenic elevation grid'));
  }
  const heights = new Uint16Array(data);
  return (x, z) => grid.min + grid.scale * sampleGrid(heights, grid, x, z);
}

const city = {
  east: GREEN_HILLS, south: DOWNTOWN, west: WEST_CHILLICOTHE, north: NORTH_CHILLICOTHE,
  outerWest: OUTER_WEST, outerSouth: OUTER_SOUTH, outerEast: OUTER_EAST, airport: AIRPORT,
};

/** `phone` reads the heights and trees from the small copy (phone-map.js); the rest is the same file for every device. */
export async function readMapFiles(baseUrl, onProgress, fetchImpl = globalThis.fetch.bind(globalThis), regions = city, { phone = false, unpacker = mapUnpacker } = {}) {
  const { east, south, west, north, outerWest, outerSouth, outerEast, airport } = regions;
  // course.json says which version it is; v2 adds the course's fine surface grid as its own file.
  const files = ['course.json', 'height.bin.gz', 'surface.bin.gz', 'trees.bin.gz', 'surface_inner.bin.gz'];
  const areaFiles = 3; // heights, surface and trees
  // Order matters at the survey seams. A subset is used by previews and tests.
  const expansions = Object.entries({
    east, south, west, north: east && west && north,
    outerSouth: east && south && west && north && outerSouth,
    outerWest: west && outerWest, outerEast: east && outerEast,
    airport: east && outerEast && airport,
  }).filter(([, manifest]) => manifest);
  let done = 0;
  let total = files.length + expansions.length * (1 + areaFiles);
  const tick = (value) => {
    done += 1;
    onProgress?.(Math.min(1, done / total));
    return value;
  };
  const { unpack, close } = unpacker();
  const small = phone ? PHONE : '';
  const bytesOf = (file) => fetchFile(baseUrl, file, fetchImpl).then((r) => r.arrayBuffer());
  // An area's files lie beside its list under fixed names, so they are asked for with it and not a round trip later:
  // downtown's list is the longest file of the map, and everything waited for what came after it.
  const early = new Map();
  for (const [, manifest] of expansions) {
    const folder = manifest.match(/^(.*\/)area\.json$/)?.[1];
    if (folder) for (const file of [small + folder + 'height.bin.gz', folder + 'surface.bin.gz', small + folder + 'trees.bin.gz']) {
      const bytes = bytesOf(file);
      bytes.catch(() => {}); // whoever needs it hears of it
      early.set(file, bytes);
    }
  }
  /** @param how what is in the file (map-unpack.js), or a promise of it: the page asks for the file before it knows. */
  const binary = async (file, how = { as: 'bytes' }) => {
    try {
      const [bytes, what] = await Promise.all([early.get(file) ?? bytesOf(file), how]);
      early.delete(file);
      return tick(await unpack(bytes, what));
    } catch (err) {
      throw err instanceof WorldLoadError ? err : new WorldLoadError(file, err);
    }
  };
  const treeTable = { as: 'trees', phone };
  const courseHeights = ({ height: { inner, outer, min, scale, encoding } }) => ({
    as: 'heights', phone, grids: [inner, outer].map(grid => phone ? { ...grid, min, scale } : grid), coded: encoding === 'plane16',
  });
  const coursePromise = fetchFile(baseUrl, files[0], fetchImpl).then((r) => r.json()).catch((err) => {
    throw err instanceof WorldLoadError ? err : new WorldLoadError(files[0], err);
  });
  const innerPromise = coursePromise.then((course) => {
    if (course.surfaceInner) return binary(files[4]);
    total--;
    return null;
  });
  const loadArea = async (manifest) => {
    try {
      const response = await steadyFetch(baseUrl + manifest, fetchImpl);
      if (response.status === 404) {
        total -= areaFiles;
        return tick(null);
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const area = tick(await response.json());
      const { elevation: grid } = area, heights = { as: 'heights', phone, grids: [phone ? grid : { ...grid, offset: 0 }], coded: grid.encoding === 'plane16' };
      return [area, ...await Promise.all([
        binary(small + grid.file, heights), binary(area.surface.file), binary(small + area.trees.file, treeTable),
      ])];
    } catch (err) {
      throw err instanceof WorldLoadError ? err : new WorldLoadError(manifest, err);
    }
  };
  const [course, heights, surface, trees, inner, ...areas] = await Promise.all([
    coursePromise.then(tick), binary(small + files[1], coursePromise.then(courseHeights)), binary(files[2]), binary(small + files[3], treeTable), innerPromise,
    // The airport tract is optional: a missing or half-uploaded airport never stops the city from loading.
    ...expansions.map(([key, manifest]) => key === 'airport'
      ? loadArea(manifest).catch((err) => { console.warn(err); return null; })
      : loadArea(manifest)),
  ]).finally(close);
  if (done >= total) onProgress?.(1);
  if (phone) course.phone = true; // worldview.js then asks for the small pictures too
  return {
    data: { course, heights, surface, trees }, inner,
    expansions, areas,
  };
}

const ATLAS = ['aerial.jpg', 'shade.jpg', 'masks0.png', 'masks1.png', 'masks2.png'];
// The outer fields and the airfield fetch these on approach (worldview.js surfaceStream).
const STREAMED = ['outerWest', 'outerEast', 'airport'];

/**
 * The pictures and far-hill heights the city view asks for next (worldview.js), as [file, kind]. main.js starts them
 * as soon as the map files are in, so the connection keeps working while the map is put together.
 */
export function pictureFiles({ data: { course }, expansions, areas }) {
  const covers = [course.groundCover, course.groundFinish].filter(Boolean);
  const files = [...ATLAS, ...covers, course.parkingEdges?.file].filter(Boolean).map(file => [file, 'image']);
  const scenic = new Map([['core', course.scenicTerrain]]);
  expansions.forEach(([key], i) => {
    const area = areas[i]?.[0];
    // Green Hills' hills replace the course's own, and downtown's replace both (east-area.js, south-area.js).
    if (area?.scenicTerrain) scenic.set(key === 'east' || key === 'south' ? 'core' : key, area.scenicTerrain);
    for (const file of STREAMED.includes(key) ? ATLAS : [...ATLAS, ...covers]) if (area?.atlas?.[file]) files.push([area.atlas[file], 'image']);
  });
  for (const hills of scenic.values()) if (hills) files.push([hills.photo, 'image'], [hills.height.file, 'fetch']);
  if (course.phone) {
    return [...files.map(([file, kind]) => [kind === 'image' ? phonePicture(file) : PHONE + file, kind]),
      [`${PHONE}materials/terrain-detail.jpg`, 'image']];
  }
  return files;
}
