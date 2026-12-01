// Test helpers: a small synthetic world and an in-memory fetch.
import { gzipSync } from 'node:zlib';
import { World } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';

/** Flat-ish world, 400 x 400 m centred on the origin, with an inner grid of 200 x 200 m. */
export function makeCourse({ height = () => 10, minHeight = 0 } = {}) {
  const inner = { x0: -100, z0: -100, cell: 1, w: 201, h: 201, offset: 0 };
  const outer = { x0: -200, z0: -200, cell: 4, w: 101, h: 101, offset: 201 * 201 };
  const scale = 0.001;
  const heights = new Uint16Array(inner.w * inner.h + outer.w * outer.h);
  for (const g of [inner, outer]) {
    for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
      heights[g.offset + j * g.w + i] = Math.round((height(g.x0 + i * g.cell, g.z0 + j * g.cell) - minHeight) / scale);
    }
  }
  const surface = { x0: -200, z0: -200, cell: 0.5, w: 800, h: 800 };
  const course = {
    version: 1, bounds: { minX: -200, maxX: 200, minZ: -200, maxZ: 200 },
    inner: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
    height: { min: minHeight, scale, inner, outer }, surface,
    boundary: [[-150, -150], [150, -150], [150, 150], [-150, 150]],
    holes: [], features: { water: [] }, waterLevels: [], roads: [], junctions: [], buildings: [], labels: [], credits: '',
  };
  return { course, heights, surface: new Uint8Array(surface.w * surface.h) };
}

/** Build a World directly; `paint(x, z)` returns a surface code for each 0.5 m cell centre. */
export function makeWorld({ height, paint, trees, buildings, zones, water } = {}) {
  const { course, heights, surface } = makeCourse({ height });
  if (buildings) course.buildings = buildings;
  if (zones) course.zones = zones;
  if (water) course.water = water;
  if (paint) {
    const s = course.surface;
    for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) {
      surface[j * s.w + i] = paint(s.x0 + (i + 0.5) * s.cell, s.z0 + (j + 0.5) * s.cell) ?? SURFACE.ROUGH;
    }
  }
  return new World(course, heights, surface, trees ?? new Float32Array(0));
}

/** fetch() stand-in serving the files of a synthetic data directory. */
export function fakeFetch(files) {
  return async (url) => {
    const name = String(url).split('/').pop().split('?')[0];
    if (!(name in files)) return new Response('missing', { status: 404 });
    return new Response(files[name]);
  };
}

export function dataFiles(parts = makeCourse()) {
  return {
    'course.json': JSON.stringify(parts.course),
    'height.bin.gz': gzipSync(Buffer.from(parts.heights.buffer)),
    'surface.bin.gz': gzipSync(Buffer.from(parts.surface.buffer)),
    'trees.bin.gz': gzipSync(Buffer.from(new Float32Array([1, 2, 12, 4, 0]).buffer)),
  };
}
