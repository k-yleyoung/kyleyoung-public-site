// Where a building's windows really are: rebuild its near geometry once (houses.js) and collect the glass panes,
// merged into window openings with a centre, an outward normal and a size. The fire uses them to break the right
// glass, put flames and glow in the openings and soot the wall above them.
import { GeoBuffer, buildBuilding, MAT } from './houses.js';

/**
 * @param {object} b the building record (world.course.buildings)
 * @param {{style:object, fit:object}} info view.buildingInfo(id)
 * @param {(x:number, z:number) => number} ground terrain height
 * @returns {Array<{x:number, y:number, z:number, nx:number, nz:number, w:number, h:number}>}
 */
export function buildingWindows(b, info, ground) {
  const buf = new GeoBuffer();
  try {
    buildBuilding(buf, b, { ground, lod: 'near', style: info?.style, fit: info?.fit });
  } catch {
    return [];
  }
  const wins = windowsFromBuffer(buf);
  // Glass faces are wound either way: point every normal out of the footprint.
  for (const w of wins) {
    if (insidePoly(b.poly, w.x + w.nx * 0.9, w.z + w.nz * 0.9) && !insidePoly(b.poly, w.x - w.nx * 0.9, w.z - w.nz * 0.9)) {
      w.nx = -w.nx; w.nz = -w.nz;
    }
  }
  return wins;
}

function insidePoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Glass faces of a GeoBuffer merged into openings (panes of one sash or a mullioned window join up). */
export function windowsFromBuffer(buf) {
  const { pos, nrm, mat, idx } = buf;
  const faces = new Map(); // fan base vertex -> bounds
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t];
    if (mat[a] !== MAT.GLASS || mat[idx[t + 1]] !== MAT.GLASS || mat[idx[t + 2]] !== MAT.GLASS) continue;
    const ny = nrm[a * 3 + 1];
    if (Math.abs(ny) > 0.35) continue; // skylights and roof glass
    let f = faces.get(a);
    if (!f) {
      f = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity, nx: nrm[a * 3], nz: nrm[a * 3 + 2] };
      faces.set(a, f);
    }
    for (let k = 0; k < 3; k++) {
      const v = idx[t + k] * 3;
      f.x0 = Math.min(f.x0, pos[v]); f.x1 = Math.max(f.x1, pos[v]);
      f.y0 = Math.min(f.y0, pos[v + 1]); f.y1 = Math.max(f.y1, pos[v + 1]);
      f.z0 = Math.min(f.z0, pos[v + 2]); f.z1 = Math.max(f.z1, pos[v + 2]);
    }
  }
  // Merge panes that share a wall plane and overlap or touch.
  const panes = [...faces.values()].filter(f => f.y1 - f.y0 > 0.15);
  const out = [];
  for (const f of panes) {
    const l = Math.hypot(f.nx, f.nz) || 1;
    const nx = f.nx / l, nz = f.nz / l;
    const hit = out.find(w => w.nx * nx + w.nz * nz > 0.95
      && Math.abs((f.x0 + f.x1) / 2 * nx + (f.z0 + f.z1) / 2 * nz - w.plane) < 0.25
      && f.x0 <= w.x1 + 0.35 && f.x1 >= w.x0 - 0.35 && f.z0 <= w.z1 + 0.35 && f.z1 >= w.z0 - 0.35
      && f.y0 <= w.y1 + 0.35 && f.y1 >= w.y0 - 0.35);
    if (hit) {
      hit.x0 = Math.min(hit.x0, f.x0); hit.x1 = Math.max(hit.x1, f.x1);
      hit.y0 = Math.min(hit.y0, f.y0); hit.y1 = Math.max(hit.y1, f.y1);
      hit.z0 = Math.min(hit.z0, f.z0); hit.z1 = Math.max(hit.z1, f.z1);
    } else {
      out.push({ ...f, nx, nz, plane: (f.x0 + f.x1) / 2 * nx + (f.z0 + f.z1) / 2 * nz });
    }
  }
  return out.map(w => ({
    x: (w.x0 + w.x1) / 2, y: (w.y0 + w.y1) / 2, z: (w.z0 + w.z1) / 2, nx: w.nx, nz: w.nz,
    w: Math.max(0.3, Math.hypot(w.x1 - w.x0, w.z1 - w.z0)), h: w.y1 - w.y0,
  })).filter(w => w.w < 8 && w.h < 6);
}
