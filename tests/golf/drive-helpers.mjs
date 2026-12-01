// Helpers for the cart and traffic tests: a seeded random source and the real course data.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadWorld } from '../../public/golf/js/world.js';

const DATA = fileURLToPath(new URL('../../public/golf/data/', import.meta.url));

/** Deterministic random numbers in [0, 1) (mulberry32). */
export function seeded(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** fetch() stand-in that serves public/golf/data/ from disk. */
export async function diskFetch(url) {
  const name = String(url).split('/').pop().split('?')[0];
  try {
    return new Response(await readFile(DATA + name));
  } catch {
    return new Response('missing', { status: 404 });
  }
}

let real = null;
/** The real course World, loaded once per test file. */
export function realWorld() {
  real ??= loadWorld('/x/', null, diskFetch);
  return real;
}

/** The real course.json. */
export async function realCourse() {
  return JSON.parse(await readFile(DATA + 'course.json', 'utf8'));
}

/** Distance from a point to a polyline. */
export function distToPolyline(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
  }
  if (pts.length === 1) best = Math.hypot(x - pts[0][0], z - pts[0][1]);
  return best;
}
