// For turf.py: what the finished town lays on each 2 m cell of the ground-finish maps. Bit 1: a drawn piece of paving touches it; bit 2: paving, road or building covers all of it; bit 4: a road touches it; bit 8: the verge of a street side that has no sidewalk (paving-survey.js, bareSides).
import { writeFileSync } from 'node:fs';
import { city, load } from './load.mjs';
const { stripPolygon, within } = await load('paving-clear.js'), { buildingPavements } = await load('pavement.js');
const w = await city(), [X0, Z0, X1, Z1] = [-2752, -2924, 5696, 4756], W = (X1 - X0) / 2, H = (Z1 - Z0) / 2, out = new Uint8Array(W * H), PAVED = new Set(['asphalt', 'concrete', 'gravel']);
function touch(poly, holes, step) {
  const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]), x1 = Math.min(X1 - .01, Math.max(...xs)), z1 = Math.min(Z1 - .01, Math.max(...zs));
  for (let z = Math.max(Z0, Math.floor(Math.min(...zs))) + step / 2; z < z1; z += step) for (let x = Math.max(X0, Math.floor(Math.min(...xs))) + step / 2; x < x1; x += step) {
    const at = Math.floor((z - Z0) / 2) * W + Math.floor((x - X0) / 2);
    if (!(out[at] & 1) && within(x, z, poly) && !holes?.some(h => within(x, z, h))) out[at] |= 1;
  }
}
for (const row of w.course.features.surveyedPavement) if (PAVED.has(row.material) && row.poly?.length > 2) touch(row.poly, row.holes, row.venueLot ? 1 : .5);
for (const b of w.course.buildings) for (const [, spec] of buildingPavements(b)) if (spec.path?.length > 1) touch(stripPolygon(spec.path, spec.path.map((_, i) => spec.widths?.[i] ?? spec.width ?? 1.2)), null, .5);
for (const { pts, width, bareSides } of w.course.roads) for (const side of bareSides ?? []) for (let i = 1; i < pts.length; i++) {
  const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az), way = side === 'left' ? -1 : 1;
  for (let t = 0; t < l; t += 1) for (let d = .4; d < 3.2; d += .9) {
    const x = ax + (bx - ax) * t / l - (bz - az) / l * way * (width / 2 + d), z = az + (bz - az) * t / l + (bx - ax) / l * way * (width / 2 + d);
    if (x >= X0 && x < X1 && z >= Z0 && z < Z1 && w.streetSurfaceAt(x, z) !== 8) out[Math.floor((z - Z0) / 2) * W + Math.floor((x - X0) / 2)] |= 8;
  }
}
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  let near = false;
  for (let v = Math.max(0, j - 2); v <= Math.min(H - 1, j + 2) && !near; v++) for (let u = Math.max(0, i - 2); u <= Math.min(W - 1, i + 2); u++) if (out[v * W + u] & 1) { near = true; break; }
  if (!near && !(out[j * W + i] & 8)) continue;
  let all = true, road = false;
  for (const dz of [.2, 1, 1.8]) for (const dx of [.2, 1, 1.8]) { const s = w.streetSurfaceAt(X0 + 2 * i + dx, Z0 + 2 * j + dz); if (s < 7 || s > 9) all = false; else if (s === 8) road = true; }
  if (all) out[j * W + i] |= 2;
  if (road) out[j * W + i] |= 4;
}
writeFileSync(process.argv[2], out); console.log('cells touched', out.reduce((n, v) => n + (v & 1), 0));
