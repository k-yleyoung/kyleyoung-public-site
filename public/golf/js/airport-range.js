// How far away the airport still shows. Past this the haze has all of it and drawing it buys nothing.

/** Haze distance factor for an eye `height` metres above the surface (hazeDistance in terrain.js). */
function thinning(height) {
  const t = Math.min(1, Math.max(0, (height - 32) / 173));
  return 1 - 0.57 * t * t * (3 - 2 * t);
}

/**
 * True once haze covers 97 % of anything within `radius` metres of (x, y, z). `density` is the city's uFogDensity;
 * `high` is false for materials lit by scene.fog, which does not thin with height.
 */
export function beyondHaze(eye, x, y, z, radius, density, high = true) {
  const d = Math.hypot(eye.x - x, eye.z - z) - radius;
  return d > 0 && d * density * (high ? thinning(eye.y - y) : 0.85) > 1.88;
}
