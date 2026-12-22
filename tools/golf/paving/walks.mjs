// Puts the sidewalks of refine.py into the packed rows: the traced ones where the aerial shows them, and those that
// sidewalk.py and lanewalk.py found. Where one runs through a traced parking
// lane, the "lane" was street, grass and walk taken for one band: it is cut back to the street's own edge.
import { readFileSync, existsSync } from 'node:fs';
import { M, W } from './base.mjs';
const VERGE = .6, LEAST = .8, STEP = .5; // grass kept beside it, narrowest lane worth a row, stations
const inside = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [u, v] = p[j]; if ((b > z) !== (v > z) && x < (u - a) * (z - b) / (v - b) + a) c = !c; } return c; };
const boxed = polys => polys.map(p => { const xs = p.map(q => q[0]), zs = p.map(q => q[1]); return { p, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; });
const holds = (list, x, z) => list.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && inside(x, z, b.p));
const reach = (x, z, line) => { let m = Infinity; for (let i = 1; i < line.length; i++) { const [a, b] = line[i - 1], [u, v] = line[i], q = (u - a) ** 2 + (v - b) ** 2 || 1e-9, t = Math.max(0, Math.min(1, ((x - a) * (u - a) + (z - b) * (v - b)) / q)); m = Math.min(m, Math.hypot(x - a - (u - a) * t, z - b - (v - b) * t)); } return m; };
const stations = path => { const out = []; for (let i = 1; i < path.length; i++) { const [a, b] = path[i - 1], [u, v] = path[i], l = Math.hypot(u - a, v - b); if (l < 1e-6) continue; for (let k = 0, n = Math.max(1, Math.round(l / STEP)); k < n + (i === path.length - 1); k++) out.push([a + (u - a) * k / n, b + (v - b) * k / n, (b - v) / l, (u - a) / l]); } return out; };
const thin = r => { const keep = [r[0]]; let i = 0; while (i < r.length - 1) { let j = r.length - 1; for (; j > i + 1; j--) { const [a, b] = r[i], [u, v] = r[j], l = Math.hypot(u - a, v - b); let m = 0; for (let k = i + 1; k < j; k++) m = Math.max(m, Math.abs((r[k][0] - a) * (v - b) - (r[k][1] - b) * (u - a)) / l); if (m < .12) break; } keep.push(r[j]); i = j; } return keep; };
const half = w => (w ?? 1.35) / 2;
export function addWalks(D) {
  if (!existsSync(`${W}/walklines.json`)) return;
  const found = JSON.parse(readFileSync(`${W}/walklines.json`)); // refine.py: every walk where the aerial shows it, with its width
  let cut = 0, gone = 0, metres = 0, rows = 0;
  D.lanes = D.lanes.flatMap(lane => {
    const ring = boxed([[...lane.inner, ...lane.outer.slice().reverse()]])[0]; let d = Infinity, met = 0, all = 0;
    for (const { path, width } of found) { const on = stations(path).filter(([x, z]) => x > ring.x0 - 1 && x < ring.x1 + 1 && z > ring.z0 - 1 && z < ring.z1 + 1 && inside(x, z, ring.p)); met += on.length; for (const [x, z] of on) d = Math.min(d, reach(x, z, lane.inner) - half(width)); }
    all = stations(lane.inner).length; if (met < all * .4) return [lane];
    const wide = d - VERGE; if (wide < LEAST) { gone++; return []; } cut++;
    return [{ ...lane, outer: lane.inner.map(([x, z], i) => { const [u, v] = lane.outer[i], l = Math.hypot(u - x, v - z) || 1, w = Math.min(l, wide); return [x + (u - x) / l * w, z + (v - z) / l * w]; }) }];
  });
  const paved = boxed([...D.rows.map(r => r.poly), ...D.lanes.map(l => [...l.inner, ...l.outer.slice().reverse()]), ...M.rows.filter(r => ['asphalt', 'concrete', 'gravel'].includes(r.material)).map(r => r.poly), ...M.walks]), walls = boxed(M.buildings.map(b => b.poly));
  const roads = M.roads.filter(r => r.pts.length > 1).map(r => ({ r, b: boxed([r.pts])[0] })), street = (x, z) => roads.some(({ r, b }) => x > b.x0 - 9 && x < b.x1 + 9 && z > b.z0 - 9 && z < b.z1 + 9 && reach(x, z, r.pts) < r.width / 2 + .78);
  D.sidewalks = found.filter(w => w.was >= 0).map(w => ({ path: w.path, width: w.width }));
  for (const { path, width, joined } of found.filter(w => w.was < 0)) { // `joined` (join.py) runs from one walk's end to the next one's
    const HALF = half(width), old = joined ? [] : D.sidewalks.map(s => s.path).filter(s => s.some(([x, z]) => path.some(([a, b]) => Math.hypot(a - x, b - z) < 260))); let run = [];
    const flush = () => { const l = run.length ? Math.hypot(run.at(-1)[0] - run[0][0], run.at(-1)[1] - run[0][1]) : 0; if (l > (joined ? 1.2 : 4.5)) { D.sidewalks.push({ path: thin(run), width }); rows++; metres += l; } run = []; };
    for (const [x, z, nx, nz] of stations(path)) {
      const free = !old.some(s => reach(x, z, s) < 1.5) && !street(x, z) && [-HALF, 0, HALF].every(f => !holds(paved, x + nx * f, z + nz * f) && !holds(walls, x + nx * f, z + nz * f));
      if (free) run.push([x, z]); else flush();
    }
    flush();
  }
  console.log('sidewalks added', rows, 'rows,', Math.round(metres), 'm; parking lanes cut back', cut, 'and dropped', gone);
}
