// A driveway's path runs from the street to the garage or parking place: curb cuts, parked cars and pavement stations
// all count from its first point. Some rows were written the other way round; this turns them, geometry unchanged.
const CELL = 60, REACH = 40;
// A street end may lie behind a verge and a sidewalk; the garage end of a drive written backwards is at least 2 m further off.
const VERGE = 7;
export const NOT_STREETS = new Set(['footway', 'path', 'steps', 'cycleway', 'track']);

/** Distance (m) from a point to the edge of the nearest street, Infinity beyond REACH. */
export function streetEdge(roads) {
  const grid = new Map(), key = (i, j) => i * 100003 + j;
  for (const r of roads) {
    if (NOT_STREETS.has(r.kind) || !(r.pts?.length > 1)) continue;
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], seg = [ax, az, bx, bz, r.width / 2];
      for (let u = Math.floor((Math.min(ax, bx) - REACH) / CELL); u <= Math.floor((Math.max(ax, bx) + REACH) / CELL); u++)
        for (let v = Math.floor((Math.min(az, bz) - REACH) / CELL); v <= Math.floor((Math.max(az, bz) + REACH) / CELL); v++) {
          const k = key(u, v), cell = grid.get(k);
          if (cell) cell.push(seg); else grid.set(k, [seg]);
        }
    }
  }
  return ([x, z]) => {
    let best = Infinity;
    for (const [ax, az, bx, bz, half] of grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) ?? []) {
      const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz) - half);
    }
    return best;
  };
}

/** The drive with its street end first; the same object when it already is, or when neither end clearly meets a street. */
export function streetFirst(drive, edge) {
  const path = drive?.path;
  if (!(path?.length > 1)) return drive;
  const from = edge(path[0]), to = edge(path.at(-1));
  if (!(to < VERGE && from > to + 2)) return drive;
  const turned = { ...drive, path: [...path].reverse() };
  if (Array.isArray(drive.widths)) turned.widths = [...drive.widths].reverse();
  return turned;
}

export function turnDrives(course) {
  const edge = streetEdge(course.roads ?? []);
  for (let i = 0; i < course.buildings.length; i++) {
    const b = course.buildings[i];
    if (b.driveways) {
      const all = b.driveways.map(d => streetFirst(d, edge));
      if (all.some((d, k) => d !== b.driveways[k])) course.buildings[i] = { ...b, driveways: all };
    } else if (b.driveway) {
      const d = streetFirst(b.driveway, edge);
      if (d !== b.driveway) course.buildings[i] = { ...b, driveway: d };
    }
  }
}
