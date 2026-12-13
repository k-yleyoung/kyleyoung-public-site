// Loose road surfaces for the tyres, read from the road data the road materials draw (roads.js and mat-road.js):
// gravel roads and gravel sections (`road.surface`, `road.surfaceChanges`), county gravel and worn chip seal
// (`road.vergeProfile`), and gravel drives (`features.surveyedPavement` rows with `material: 'gravel'`). The ground
// grid calls all of these ROAD or PATH; this tells the tyres which of them are loose. Pure: no DOM, no three.js.

export const LOOSE = Object.freeze({ NONE: 0, GRAVEL: 1, CHIP: 2 });

const CELL = 32;
const KEY = (i, j) => (i + 4096) * 8192 + (j + 4096);
const SURFACE_OF = { gravel: LOOSE.GRAVEL };

function inPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** The loose sections of one road as [{pts, half, code}] (gravel sections after a paving change included). */
function looseRuns(road) {
  const pts = road.pts;
  if (!Array.isArray(pts) || pts.length < 2) return [];
  const half = (Number.isFinite(road.width) ? road.width : 6) / 2 + 0.6; // the loose shoulder as well
  if (road.vergeProfile === 'county-gravel') return [{ pts, half, code: LOOSE.GRAVEL }];
  if (road.vergeProfile === 'worn-seal') return [{ pts, half, code: LOOSE.CHIP }];
  const runs = [];
  let code = SURFACE_OF[road.surface] ?? LOOSE.NONE, start = 0;
  for (const change of Array.isArray(road.surfaceChanges) ? road.surfaceChanges : []) {
    if (!Number.isInteger(change?.at) || change.at <= start || change.at >= pts.length - 1) continue;
    if (code) runs.push({ pts: pts.slice(start, change.at + 1), half, code });
    code = SURFACE_OF[change.surface] ?? LOOSE.NONE;
    start = change.at;
  }
  if (code) runs.push({ pts: pts.slice(start), half, code });
  return runs;
}

/**
 * Index the loose surfaces of a course. Null when it has none.
 * @param {{roads?: object[], features?: {surveyedPavement?: object[]}}} course
 */
export function looseGround(course) {
  const items = [];
  for (const road of course?.roads ?? []) {
    for (const run of looseRuns(road)) {
      for (let i = 0; i + 1 < run.pts.length; i++) {
        const [ax, az] = run.pts[i], [bx, bz] = run.pts[i + 1];
        items.push({ seg: true, ax, az, bx, bz, half: run.half, code: run.code,
          minX: Math.min(ax, bx) - run.half, maxX: Math.max(ax, bx) + run.half,
          minZ: Math.min(az, bz) - run.half, maxZ: Math.max(az, bz) + run.half });
      }
    }
  }
  for (const row of course?.features?.surveyedPavement ?? []) {
    if (row?.material !== 'gravel' || !Array.isArray(row.poly) || row.poly.length < 3) continue;
    const xs = row.poly.map(([x]) => x), zs = row.poly.map(([, z]) => z);
    items.push({ seg: false, poly: row.poly, holes: row.holes ?? null, code: LOOSE.GRAVEL,
      minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) });
  }
  if (!items.length) return null;
  const cells = new Map();
  for (const it of items) {
    for (let i = Math.floor(it.minX / CELL); i <= Math.floor(it.maxX / CELL); i++) {
      for (let j = Math.floor(it.minZ / CELL); j <= Math.floor(it.maxZ / CELL); j++) {
        const k = KEY(i, j);
        let list = cells.get(k);
        if (!list) cells.set(k, list = []);
        list.push(it);
      }
    }
  }
  return { cells, count: items.length };
}

/** Loose surface code at a point (LOOSE.NONE when sealed or not a road). No allocation. */
export function looseAt(index, x, z) {
  if (!index) return LOOSE.NONE;
  const list = index.cells.get(KEY(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (!list) return LOOSE.NONE;
  for (const it of list) {
    if (x < it.minX || x > it.maxX || z < it.minZ || z > it.maxZ) continue;
    if (it.seg) {
      const dx = it.bx - it.ax, dz = it.bz - it.az;
      const l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - it.ax) * dx + (z - it.az) * dz) / l2)) : 0;
      const ex = it.ax + dx * t - x, ez = it.az + dz * t - z;
      if (ex * ex + ez * ez <= it.half * it.half) return it.code;
    } else if (inPolygon(x, z, it.poly) && !it.holes?.some((ring) => inPolygon(x, z, ring))) return it.code;
  }
  return LOOSE.NONE;
}
