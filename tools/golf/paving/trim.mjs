// Final trim: no traced piece may lie on a road, a wall or a surveyed tree.
import { M } from './base.mjs';
import { inside, buildingAt, edgeDistance, S } from './geo.mjs';
import { simplify } from './strip.mjs';
// Paving somebody laid by hand is there already: a traced lot stops at its rim.
const laid = new Map(); for (const r of M.rows) if (['asphalt', 'concrete', 'gravel'].includes(r.material)) { const xs = r.poly.map(p => p[0]), zs = r.poly.map(p => p[1]), box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; for (let i = Math.floor(box[0] / 24); i <= Math.floor(box[2] / 24); i++) for (let j = Math.floor(box[1] / 24); j <= Math.floor(box[3] / 24); j++) { const k = i * 100003 + j; if (!laid.has(k)) laid.set(k, []); laid.get(k).push({ ...r, box }); } }
export const laidAt = (x, z) => (laid.get(Math.floor(x / 24) * 100003 + Math.floor(z / 24)) ?? []).some(r => x >= r.box[0] && x <= r.box[2] && z >= r.box[1] && z <= r.box[3] && inside(x, z, r.poly) && !(r.holes ?? []).some(h => inside(x, z, h)));
const bad = (x, z) => { const s = S(x, z); return s === 8 || s === 6 || !!buildingAt(x, z) || laidAt(x, z); };
const area = p => p.reduce((a, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * z; }, 0) / 2;
const crosses = r => { const n = r.length, s = (p, q, x) => (q[0] - p[0]) * (x[1] - p[1]) - (q[1] - p[1]) * (x[0] - p[0]); for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = r[i], b = r[(i + 1) % n], c = r[j], d = r[(j + 1) % n]; if (s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0) return true; } return false; };
const dense = (r, step) => r.flatMap(([x, z], i) => { const [u, v] = r[(i + 1) % r.length], n = Math.max(1, Math.round(Math.hypot(u - x, v - z) / step)); return Array.from({ length: n }, (_, k) => [x + (u - x) * k / n, z + (v - z) * k / n]); });
/** Cut the small loops out of a rim that crosses itself, keeping the larger part each time. */
function untie(r) {
  for (let guard = 0; guard < 60; guard++) {
    const n = r.length; let cut = null;
    for (let i = 0; i < n && !cut; i++) for (let j = i + 2; j < n && !cut; j++) {
      if (i === 0 && j === n - 1) continue;
      const a = r[i], b = r[(i + 1) % n], c = r[j], d = r[(j + 1) % n], u = [b[0] - a[0], b[1] - a[1]], v = [d[0] - c[0], d[1] - c[1]], k = u[0] * v[1] - u[1] * v[0]; if (Math.abs(k) < 1e-9) continue;
      const s = ((c[0] - a[0]) * v[1] - (c[1] - a[1]) * v[0]) / k, t = ((c[0] - a[0]) * u[1] - (c[1] - a[1]) * u[0]) / k; if (s > 0 && s < 1 && t > 0 && t < 1) cut = [i, j, [a[0] + u[0] * s, a[1] + u[1] * s]];
    }
    if (!cut) return r; const [i, j, p] = cut, one = [p, ...r.slice(i + 1, j + 1)], two = [p, ...r.slice(j + 1), ...r.slice(0, i + 1)]; r = Math.abs(area(one)) > Math.abs(area(two)) ? one : two; if (r.length < 3) return null;
  }
  return crosses(r) ? null : r;
}
/** Slide the rim out of roads, walls and round trees near it; trees further in get a pit. Null when nothing sound is left. */
export function trimLot(poly, holes, trees) {
  const dirs = Array.from({ length: 24 }, (_, i) => [Math.cos(i * Math.PI / 12), Math.sin(i * Math.PI / 12)]);
  const fix = (ring, solid) => {
    let hit = false; const sign = Math.sign(area(ring)) * (solid ? 1 : -1) || 1, d = dense(ring, .5);
    const out = d.map(([x, z], i) => {
      if (bad(x, z)) for (let r = .1; r <= 2; r += .1) { const q = dirs.map(([a, b]) => [x + a * r, z + b * r]).filter(p => !bad(...p)); if (q.length) { hit = true; const m = q.reduce(([a, b], p) => [a + p[0] / q.length, b + p[1] / q.length], [0, 0]), l = Math.hypot(m[0] - x, m[1] - z) || 1, far = [m[0] + (m[0] - x) / l * .15, m[1] + (m[1] - z) / l * .15]; return bad(...far) ? q[q.length >> 1] : far; } }
      const a = d[(i + d.length - 1) % d.length], b = d[(i + 1) % d.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * sign, nz = (b[0] - a[0]) / l * sign; // into the paving
      for (const [tx, tz] of trees) { const along = Math.abs((tx - x) * -nz + (tz - z) * nx), deep = (tx - x) * nx + (tz - z) * nz; if (along < .7 && deep > -.05 && deep < .95) { hit = true; return [x + nx * (deep + .55), z + nz * (deep + .55)]; } }
      return [x, z];
    });
    if (!hit) return ring; for (const tol of [.25, .12, .02]) { const q = simplify(out, tol); if (q.length < 3) return null; if (!crosses(q)) return q; } return untie(simplify(out, .12));
  };
  const settle = (ring, solid) => { for (let pass = 0; ring && pass < 4; pass++) { const next = fix(ring, solid); if (next === ring) break; ring = next; } return ring; };
  const outer = settle(poly, true); if (!outer || Math.abs(area(outer)) < 4) return null;
  const inner = holes.map(h => settle(h, false)).filter(Boolean);
  for (const [x, z] of trees) if (inside(x, z, outer) && !inner.some(h => inside(x, z, h)) && [outer, ...inner].every(r => edgeDistance(x, z, r) > .62)) inner.push([[x - .6, z - .6], [x + .6, z - .6], [x + .6, z + .6], [x - .6, z + .6]]);
  return { poly: outer, holes: inner };
}
/** A lane as sound stretches: each cross-section stops short of trees and walls, and too slight a piece is dropped. */
export function trimLane(inner, outer, treesNear, least = 1.5) {
  const st = []; for (let i = 0; i + 1 < inner.length; i++) { const n = Math.max(1, Math.round(Math.hypot(inner[i + 1][0] - inner[i][0], inner[i + 1][1] - inner[i][1]))); for (let k = 0; k < n; k++) { const f = k / n, m = (a, b) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; st.push([m(inner[i], inner[i + 1]), m(outer[i], outer[i + 1])]); } } st.push([inner.at(-1), outer.at(-1)]);
  let hit = false; const reach = st.map(([a, b]) => { const w = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, u = [(b[0] - a[0]) / w, (b[1] - a[1]) / w]; let r = w;
    for (const [tx, tz] of treesNear((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, w / 2 + 1.2)) { const al = Math.abs(-(tx - a[0]) * u[1] + (tz - a[1]) * u[0]), q = (tx - a[0]) * u[0] + (tz - a[1]) * u[1]; if (al < 1.1 && q > -.3 && q - .5 < r) r = q - .5; }
    for (let q = .5; q < r; q += .25) { const x = a[0] + u[0] * q, z = a[1] + u[1] * q; if (bad(x, z)) { r = q - .3; break; } } if (r < w) hit = true; return { r, w, u }; });
  if (!hit) return [{ inner, outer }];
  const out = []; let run = []; const flush = () => { if (run.length > 4) { const A = run.map(q => q[0]), B = run.map(q => q[1]), keep = [0]; for (let i = 0; i < run.length - 1;) { let j = run.length - 1; for (; j > i + 1; j--) if ([A, B].every(L => { const l = Math.hypot(L[j][0] - L[i][0], L[j][1] - L[i][1]) || 1; for (let k = i + 1; k < j; k++) if (Math.abs((L[k][0] - L[i][0]) * (L[j][1] - L[i][1]) - (L[k][1] - L[i][1]) * (L[j][0] - L[i][0])) / l > .1) return false; return true; })) break; keep.push(j); i = j; } out.push({ inner: keep.map(i => A[i]), outer: keep.map(i => B[i]) }); } run = []; };
  reach.forEach(({ r, u }, i) => { if (r < least) { flush(); return; } const a = st[i][0]; run.push([a, [a[0] + u[0] * r, a[1] + u[1] * r]]); }); flush(); return out;
}
/** Fewer points on a strip, widths kept at the points that stay. */
export function fewer(row, most = 12) { let { path, widths } = row; for (let tol = .15; path.length > most; tol += .1) { const keep = [0]; for (let i = 0; i < row.path.length - 1;) { let j = row.path.length - 1; for (; j > i + 1; j--) { const [ax, az] = row.path[i], [bx, bz] = row.path[j], l = Math.hypot(bx - ax, bz - az) || 1; let m = 0; for (let k = i + 1; k < j; k++) m = Math.max(m, Math.abs((row.path[k][0] - ax) * (bz - az) - (row.path[k][1] - az) * (bx - ax)) / l); if (m < tol) break; } keep.push(j); i = j; } path = keep.map(i => row.path[i]); widths = keep.map(i => row.widths[i]); } return { ...row, path, widths }; }
