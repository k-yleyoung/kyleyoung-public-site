// The entrance rail runs are shared by the meshes and ground collision.
export const RAIL_WIDTH = 0.18;
const cachedSegments = new WeakMap();

export function entranceRailSegments(course) {
  const frontage = course?.greenHillsFrontage;
  if (!frontage) return [];
  let segments = cachedSegments.get(frontage);
  if (!segments) {
    segments = [];
    for (const run of frontage.rails) {
      for (let i = 1; i < run.length; i++) {
        const [ax, az] = run[i - 1], [bx, bz] = run[i];
        const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
        if (length > 0) segments.push({ ax, az, bx, bz, dx, dz, length, end: i === run.length - 1 });
      }
    }
    cachedSegments.set(frontage, segments);
  }
  return segments;
}

export function entranceRailFootprints(course) {
  const half = RAIL_WIDTH / 2;
  return entranceRailSegments(course).map(({ ax, az, bx, bz, dx, dz, length }) => {
    const rx = -dz * half / length, rz = dx * half / length;
    return { poly: [[ax + rx, az + rz], [bx + rx, bz + rz], [bx - rx, bz - rz], [ax - rx, az - rz]] };
  });
}

export function nearEntranceRail(course, x, z, radius) {
  const reach = radius + RAIL_WIDTH / 2;
  for (const { ax, az, bx, bz, dx, dz, length } of entranceRailSegments(course)) {
    if (x < Math.min(ax, bx) - reach || x > Math.max(ax, bx) + reach
        || z < Math.min(az, bz) - reach || z > Math.max(az, bz) + reach) continue;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (length * length)));
    if ((x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2 < reach * reach) return true;
  }
  return false;
}
