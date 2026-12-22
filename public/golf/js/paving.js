// Which streets are concrete or gravel, for the sound of tyres and shoes. Asphalt is the default and is not stored.
const CELL = 32;
const key = (i, j) => (i + 32768) * 65536 + (j + 32768);

/** @returns {{at(x: number, z: number): 'concrete'|'gravel'|null}} */
export function pavingIndex(course) {
  const cells = new Map();
  for (const road of course?.roads ?? []) {
    if (road?.surface !== 'concrete' && road?.surface !== 'gravel') continue;
    const reach = (road.width ?? 7) / 2 + 0.6;
    for (let k = 1; k < (road.pts?.length ?? 0); k++) {
      const [ax, az] = road.pts[k - 1], [bx, bz] = road.pts[k];
      const row = [ax, az, bx, bz, reach, road.surface];
      for (let i = Math.floor((Math.min(ax, bx) - reach) / CELL); i <= Math.floor((Math.max(ax, bx) + reach) / CELL); i++) {
        for (let j = Math.floor((Math.min(az, bz) - reach) / CELL); j <= Math.floor((Math.max(az, bz) + reach) / CELL); j++) {
          const at = key(i, j), list = cells.get(at);
          if (list) list.push(row); else cells.set(at, [row]);
        }
      }
    }
  }
  return {
    at(x, z) {
      let best = null, bestD = Infinity;
      for (const [ax, az, bx, bz, reach, surface] of cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
        const dx = bx - ax, dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d < reach && d < bestD) { best = surface; bestD = d; }
      }
      return best;
    },
  };
}
