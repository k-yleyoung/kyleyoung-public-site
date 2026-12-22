// Shared constants for the Chillicothe Country Club golf game.

export const SURFACE = Object.freeze({
  ROUGH: 0, FAIRWAY: 1, GREEN: 2, FRINGE: 3, TEE: 4, SAND: 5, WATER: 6, PATH: 7, ROAD: 8, BUILDING: 9, OB: 10,
});

const own = new WeakSet();
/** A ground map to correct: a copy, so the downloaded one stays as it is, or the map itself if it was made here (ownGround). */
export function groundCopy(land) { return own.has(land) ? land : ownGround(land.slice()); }
export function ownGround(land) { own.add(land); return land; }

/**
 * Give a large array's memory back now. The browser clears up by itself only once in a while, and the city makes its
 * largest arrays within a few seconds. Nothing may look at the array, or at another view of its buffer, from here on.
 */
export function discard(array) { array?.buffer?.transfer?.(0); }

export const SURFACE_NAMES = ['Rough', 'Fairway', 'Green', 'Fringe', 'Tee', 'Bunker', 'Water', 'Cart path', 'Road', 'Building', 'Out of bounds'];

export const YARD = 0.9144;

/**
 * Sun direction used for baked shade and lighting. The azimuth matches the shadows in the
 * aerial photo; the elevation is the high summer sun of the street photos (May to August,
 * late morning to early afternoon: 65 to 73 degrees at 39.8 N), with short, dark shade.
 */
export const SUN = Object.freeze({ azimuth: 278, elevation: 66 });

export const QUALITY = Object.freeze({
  low: { pixelRatio: 1, terrainDetail: 0.6, treeDistance: 240, cars: 14, aerialSize: 1024, grass: false },
  medium: { pixelRatio: 1.25, terrainDetail: 1, treeDistance: 330, cars: 22, aerialSize: 2048, grass: true },
  high: { pixelRatio: 1.5, terrainDetail: 1.5, treeDistance: 460, cars: 32, aerialSize: 4096, grass: true },
});

/** Choose a starting quality tier from what the device reports. */
const touchOnly = (nav, win) => (nav?.maxTouchPoints ?? 0) > 0 && !win.matchMedia?.('(pointer: fine)').matches;

export function pickQuality(nav = globalThis.navigator, win = globalThis) {
  const touch = touchOnly(nav, win);
  const cores = nav?.hardwareConcurrency ?? 4;
  const small = Math.min(win?.innerWidth ?? 1280, win?.innerHeight ?? 800) < 560;
  if (touch && (small || cores <= 4)) return 'low';
  if (touch || cores <= 4) return 'medium';
  return 'high';
}

const GRAPHICS_KEY = 'golf.quality';

/** Read the preset for the next launch, with explicit URL overrides taking precedence. */
/** Phones take the small copy of the map (phone-map.js). A computer set to low graphics keeps the full one. */
export function usesPhoneMap(nav = globalThis.navigator, win = globalThis) {
  return touchOnly(nav, win) && graphicsQuality(pickQuality(nav, win)) === 'low';
}
export function graphicsQuality(fallback = pickQuality()) {
  const requested = new URLSearchParams(globalThis.location?.search).get('q');
  if (Object.hasOwn(QUALITY, requested)) return requested;
  try {
    const saved = localStorage.getItem(GRAPHICS_KEY);
    if (Object.hasOwn(QUALITY, saved)) return saved;
  } catch { /* storage can be unavailable in private browsing */ }
  return fallback;
}

export function saveGraphicsQuality(tier) {
  if (!Object.hasOwn(QUALITY, tier)) return;
  let saved = false;
  try { localStorage.setItem(GRAPHICS_KEY, tier); saved = true; } catch { /* use the URL for this visit */ }
  const url = new URL(location.href);
  if (!saved || url.searchParams.has('q')) {
    url.searchParams.set('q', tier);
    history.replaceState(history.state, '', url);
  }
}
