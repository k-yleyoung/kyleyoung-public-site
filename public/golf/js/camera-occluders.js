// What the follow camera keeps out from between itself and the player besides the ground, buildings and vehicles
// (roam.js solidAt and its vehicle boxes): tree trunks. The camera used to settle behind a trunk with the player
// hidden. Trunks are taken once per frame near the player, so the per-sample test along the camera arm is a short
// loop (roam-core.js cameraDistance samples every 0.15 m).

/** Collision radius of a tree's trunk from its height (as avatar.js and vehicle.js), plus a camera margin. */
const trunkRadius = (h) => 0.07 + 0.016 * h + 0.12;

/**
 * The trunks within `reach` of (x, z) as flat records [x, z, radius², base, top], reusing `out`.
 * Up to the lower crown, about half the tree's height (veg-trees.js trunkTop), never under 2.4 m.
 */
export function nearTrunks(world, x, z, reach = 16, out = []) {
  out.length = 0;
  const t = world?.trees;
  if (!t?.length || !world.treesNear) return out;
  for (const n of world.treesNear(x, z, reach)) {
    const tx = t[n * 5], tz = t[n * 5 + 1], h = t[n * 5 + 2], r = trunkRadius(h);
    const base = world.heightAt(tx, tz);
    out.push([tx, tz, r * r, base - 0.5, base + Math.max(2.4, h * 0.5)]);
  }
  return out;
}

/** True when the point (x, y, z) is inside one of the trunks. */
export function trunkHit(trunks, x, y, z) {
  for (let i = 0; i < trunks.length; i++) {
    const k = trunks[i], dx = k[0] - x, dz = k[1] - z;
    if (dx * dx + dz * dz < k[2] && y > k[3] && y < k[4]) return true;
  }
  return false;
}

/**
 * The camera arm length after this frame: in at once when something is in the way, then held there a moment before
 * easing back out, so a thin trunk at the edge of the sightline does not pump the camera in and out.
 * @param {{dist?: number, heldUntil?: number, fresh?: boolean}} c the camera state
 * @param {number} d the clear distance this frame @param {number} want the distance asked for
 */
export function settleArm(c, d, want, time, dt, hold = 0.45) {
  if (c.fresh || !(c.dist >= 0) || d < c.dist) {
    c.dist = d;
    if (d < want - 0.05) c.heldUntil = time + hold;
  } else if (!(time < (c.heldUntil ?? -Infinity))) c.dist += (d - c.dist) * (1 - Math.exp(-5 * dt));
  return c.dist;
}
