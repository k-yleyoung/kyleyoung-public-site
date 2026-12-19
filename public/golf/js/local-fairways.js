// Local-only: keep the line from every tee to its green clear. A tree standing in it is moved
// out to the nearer side; if that side is another hole's line, the tree is removed.
const HALF = 14; // metres each side of the line, plus the tree's own crown

export function clearFairways(trees, holes = [], course) {
  // For confirmed roadside trees, retain their measured positions when
  // every tee line still clears the outer crown by at least four metres.
  // Never let a stale survey override a new or larger tree.
  const margins = course?.fairwayMarginTrees;
  const lines = [];
  for (const hole of holes) for (const tee of hole.tees ?? [{ path: hole.path }]) lines.push(tee.path ?? hole.path);
  const blocking = (x, z, radius, clearance = HALF) => {
    for (const path of lines) for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1], [bx, bz] = path[i];
      const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz), want = clearance + radius;
      if (d < want - 0.01) {
        const len = Math.hypot(dx, dz) || 1, ux = d > 0.1 ? (x - px) / d : -dz / len, uz = d > 0.1 ? (z - pz) / d : dx / len;
        return [px + ux * want, pz + uz * want];
      }
    }
    return null;
  };
  let moved = 0, removed = 0;
  for (let i = 0; i < trees.length; i += 5) {
    const radius = trees[i + 3];
    if (!radius) continue;
    const to = blocking(trees[i], trees[i + 1], radius);
    if (!to) continue;
    if (margins?.some(([x,z,h,r]) => x === trees[i] && z === trees[i+1] &&
        Math.abs(h-trees[i+2]) < .05 && Math.abs(r-radius) < .05) &&
        !blocking(trees[i], trees[i+1], radius, 4)) continue;
    if (blocking(to[0], to[1], radius)) { trees[i + 2] = trees[i + 3] = 0; removed++; }
    else { trees[i] = to[0]; trees[i + 1] = to[1]; moved++; }
  }
  return { moved, removed, lines: lines.length };
}
