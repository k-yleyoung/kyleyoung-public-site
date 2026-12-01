// Shared constants for the Chillicothe Country Club golf game.

export const SURFACE = Object.freeze({
  ROUGH: 0, FAIRWAY: 1, GREEN: 2, FRINGE: 3, TEE: 4, SAND: 5, WATER: 6, PATH: 7, ROAD: 8, BUILDING: 9, OB: 10,
});

export const SURFACE_NAMES = ['Rough', 'Fairway', 'Green', 'Fringe', 'Tee', 'Bunker', 'Water', 'Cart path', 'Road', 'Building', 'Out of bounds'];

export const YARD = 0.9144;

/** Sun direction used for baked shade and lighting; matches the shadows in the aerial photo. */
export const SUN = Object.freeze({ azimuth: 278, elevation: 50 });

export const QUALITY = Object.freeze({
  low: { pixelRatio: 1, terrainDetail: 0.6, treeDistance: 260, cars: 14, aerialSize: 1024, grass: false },
  medium: { pixelRatio: 1.5, terrainDetail: 1, treeDistance: 420, cars: 26, aerialSize: 2048, grass: false },
  high: { pixelRatio: 2, terrainDetail: 1.5, treeDistance: 700, cars: 40, aerialSize: 4096, grass: true },
});

/** Choose a starting quality tier from what the device reports. */
export function pickQuality(nav = globalThis.navigator, win = globalThis) {
  const touch = (nav?.maxTouchPoints ?? 0) > 0;
  const cores = nav?.hardwareConcurrency ?? 4;
  const small = Math.min(win?.innerWidth ?? 1280, win?.innerHeight ?? 800) < 560;
  if (touch && (small || cores <= 4)) return 'low';
  if (touch || cores <= 4) return 'medium';
  return 'high';
}
