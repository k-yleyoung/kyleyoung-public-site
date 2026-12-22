import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
export const W = `${process.env.PAVING_DIR ?? '/tmp/paving'}/before`;
export const M = JSON.parse(readFileSync(`${W}/world.json`));
const cells = new Map(); const K = (i, j) => (i + 512) * 4096 + j + 512;
M.tiles.forEach(t => { t.data = {}; for (let i = Math.floor(t.x0 / 64); i * 64 < t.x1; i++) for (let j = Math.floor(t.z0 / 64); j * 64 < t.z1; j++) { const k = K(i, j); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(t); } });
let last = null;
export function tileAt(x, z) {
  if (last && x >= last.x0 && x < last.x1 && z >= last.z0 && z < last.z1) return last;
  for (const t of cells.get(K(Math.floor(x / 64), Math.floor(z / 64))) ?? []) if (x >= t.x0 && x < t.x1 && z >= t.z0 && z < t.z1) return last = t;
  return null;
}
/** A tile's picture, packed or not. */
const bytes = f => existsSync(f) ? readFileSync(f) : gunzipSync(readFileSync(f + '.gz'));
export const raster = (t, kind) => t.data[kind] ??= bytes(`${W}/${kind}${t.raster.slice(1)}`);
export function px(kind, x, z, none = 0) {
  const t = tileAt(x, z); if (!t) return none;
  const i = Math.min(t.w - 1, Math.floor((x - t.x0) * 3)), j = Math.min(t.h - 1, Math.floor((z - t.z0) * 3));
  return raster(t, kind)[j * t.w + i];
}
export const leafOff = t => t.file.startsWith('downtown/') || t.file.startsWith('outer-south/');
export function resample(pts, step) {
  const out = [], L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = L.at(-1), n = Math.max(1, Math.round(total / step)); let k = 1;
  for (let i = 0; i <= n; i++) { const s = total * i / n; while (k < L.length - 1 && L[k] < s) k++; const f = (s - L[k - 1]) / (L[k] - L[k - 1] || 1); out.push([pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * f, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * f]); }
  return out.map((p, i) => { const a = out[Math.max(0, i - 2)], b = out[Math.min(n, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: p[0], z: p[1], tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l, s: total * i / n }; });
}
export const median = a => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; };
export const TOWN = new Set(['residential', 'tertiary', 'secondary', 'primary', 'trunk', 'unclassified', 'living_street', 'primary_link', 'trunk_link']);
