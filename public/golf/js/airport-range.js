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

/**
 * One draw over pieces that lie in order along the field, cut to the run of them near the eye. `pieces` is
 * [{ start, count }] in vertices, in order; `x, z` is where the geometry's origin is in the world. Returns update(eye).
 */
export function nearRun(object, pieces, range, x, z) {
  const { geometry } = object, p = geometry.attributes.position;
  const boxes = pieces.map(({ start, count }) => {
    const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
    for (let i = start; i < start + count; i++) {
      b.x0 = Math.min(b.x0, p.getX(i)); b.x1 = Math.max(b.x1, p.getX(i));
      b.y0 = Math.min(b.y0, p.getY(i)); b.y1 = Math.max(b.y1, p.getY(i));
      b.z0 = Math.min(b.z0, p.getZ(i)); b.z1 = Math.max(b.z1, p.getZ(i));
    }
    return b;
  });
  const past = (v, lo, hi) => Math.max(lo - v, 0, v - hi);
  return (eye) => {
    let first = -1, last = -1;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      if (Math.hypot(past(eye.x - x, b.x0, b.x1), past(eye.y, b.y0, b.y1), past(eye.z - z, b.z0, b.z1)) > range) continue;
      if (first < 0) first = i;
      last = i;
    }
    object.visible = first >= 0;
    if (first >= 0) geometry.setDrawRange(pieces[first].start, pieces[last].start + pieces[last].count - pieces[first].start);
  };
}
