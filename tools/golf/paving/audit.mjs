// Where traced paving breaks a rule, by kind of row. Same checks as tests/golf/paving-survey.test.mjs, with places.
import { city } from './load.mjs';
const J = new URL('../../../public/golf/js/', import.meta.url).href;
const { pointInPolygon } = await import(J + 'world.js'), { pavingSurvey } = await import(J + 'paving-survey.js'), { SURFACE } = await import(J + 'config.js');
const { streetEdge, streetFirst } = await import(J + 'drive-direction.js');
const area = p => Math.abs(p.reduce((a, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * z; }, 0) / 2);
const odd = {}; const note = (k, v) => (odd[k] ??= []).push(v);
for (const r of pavingSurvey()) { if (r.poly) { if (r.poly.length < 3) note('ring short ' + r.kind, r.poly[0]); else if (area(r.poly) <= .5) note('ring tiny ' + r.kind, [r.poly[0], area(r.poly)]); } else { if (r.path.length < 2 || r.path.length > 12) note('path points ' + r.kind, [r.path[0], r.path.length]); if (r.path.length !== r.widths.length) note('widths count ' + r.kind, r.path[0]); if (r.widths.some(w => w < .7 || w > 14)) note('width ' + r.kind, [r.path[0], ...r.widths]); } }
const w = await city(), rows = w.course.features.surveyedPavement.filter(r => r.source === 'paving-survey');
const kind = r => r.lane ? 'lane' : r.venueLot ? 'lot' : r.lift === .045 ? 'sidewalk' : r.driveable ? 'drive' : 'walk';
const ins = (x, z, r) => pointInPolygon(x, z, r.poly) && !(r.holes ?? []).some(h => pointInPolygon(x, z, h));
const ed = (x, z, ring) => { let m = 1e9; ring.forEach(([a, b], i) => { const [c, e] = ring[(i + 1) % ring.length], u = c - a, v = e - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1))); m = Math.min(m, Math.hypot(x - a - u * t, z - b - v * t)); }); return m; };
const cell = new Map(); w.trees; for (let i = 0; i < w.trees.length; i += 5) { const k = Math.floor(w.trees[i] / 8) * 100003 + Math.floor(w.trees[i + 1] / 8); if (!cell.has(k)) cell.set(k, []); cell.get(k).push([w.trees[i], w.trees[i + 1]]); }
rows.forEach((r, n) => { const xs = r.poly.map(p => p[0]), zs = r.poly.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...zs), d = Math.max(...zs), k = kind(r), here = [Math.round((a + b) / 2), Math.round((c + d) / 2)]; let road = 0, wall = 0, grass = 0, all = 0;
  for (let x = a + .75; x < b; x += 1.5) for (let z = c + .75; z < d; z += 1.5) if (ins(x, z, r)) { all++; const s = w.surfaceAt(x, z); if (s === SURFACE.ROUGH && w.streetSurfaceAt(x, z) !== SURFACE.PATH && ed(x, z, r.poly) > .3) grass++; if ((s === SURFACE.ROAD || w.buildingAt(x, z)) && [r.poly, ...(r.holes ?? [])].every(q => ed(x, z, q) >= .45)) s === SURFACE.ROAD ? road++ : wall++; }
  if (road) note('road ' + k, [...here, road, all]); if (wall) note('wall ' + k, [...here, wall, all]); if (grass) note('reads as grass ' + k, [...here, grass, all]);
  for (let i = Math.floor(a / 8); i <= Math.floor(b / 8); i++) for (let j = Math.floor(c / 8); j <= Math.floor(d / 8); j++) for (const t of cell.get(i * 100003 + j) ?? []) if (ins(...t, r)) note('tree ' + k, [t[0].toFixed(1), t[1].toFixed(1), ed(...t, r.poly).toFixed(2)].join(' ')); });
// Parking bays and the shoulders beside a street are drawn by roads.js; no traced piece may lie on them.
for (const [name, list] of [['bay', w.course.parkingBays ?? []], ['side strip', w.course.sidePaving ?? []]]) for (const { pts, width, halves } of list) { const on = new Map(); let all = 0;
  for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], l = Math.hypot(bx - ax, bz - az) || 1, n = Math.max(1, Math.round(l)); for (let k = 0; k < n; k++) for (const f of [-.6, 0, .6]) { const t = (k + .5) / n, h = f * (halves ? halves[i - 1] + (halves[i] - halves[i - 1]) * t : width / 2), x = ax + (bx - ax) * t - (bz - az) / l * h, z = az + (bz - az) * t + (bx - ax) / l * h; all++;
    for (const r of rows) if (ins(x, z, r)) on.set(r, (on.get(r) ?? 0) + 1); } }
  for (const [r, n] of on) if (n > 2) note(`${name} under ${kind(r)}`, [...pts[pts.length >> 1].map(Math.round), n, all]); }
// The table itself, the drives and walks of houses included, as the test reads it.
const { stripPolygon } = await import(J + 'paving-survey.js'), own = new Map(w.course.buildings.map(b => [b.id, b]));
for (const r of pavingSurvey()) { const q = r.poly ? r : { ...r, poly: stripPolygon(r.path, r.widths) }, m = r.widths ? Math.max(...r.widths) / 2 + .6 : -1, xs = q.poly.map(p => p[0]), zs = q.poly.map(p => p[1]); let wall = 0, road = 0, at;
  for (let x = Math.min(...xs) + .75; x < Math.max(...xs); x += 1.5) for (let z = Math.min(...zs) + .75; z < Math.max(...zs); z += 1.5) if (ins(x, z, q) && [q.poly, ...(q.holes ?? [])].every(h => ed(x, z, h) > .45)) { if (w.buildingAt(x, z)) { wall++; at = [x, z]; } if (w.surfaceAt(x, z) === SURFACE.ROAD && !(m > 0 && Math.hypot(x - r.path[0][0], z - r.path[0][1]) <= m)) { road++; at = [x, z]; } }
  if (wall || road) note(`table ${r.kind} ${wall ? 'wall' : 'road'}`, [...at.map(Math.round), wall + road, r.id, w.buildingAt(...at)?.id, own.get(r.id)?.kind, JSON.stringify(r.path), JSON.stringify(r.widths)]); }
const edge = streetEdge(w.course.roads); for (const b of w.course.buildings) for (const d of b.driveways ?? [b.driveway]) if (d?.path && streetFirst(d, edge) !== d) note('drive backwards ' + (d.source ?? 'older'), [b.id, d.path[0]]);
// Every drive reaches the road: grass between its street end and the first road straight on, within 6 m; -1 for no road there.
// Those may bend, or end on a lot: for them the way with the least grass to any road within 70 m, in steps of .3 m.
function leastGrass(d) {
  const C = .3, N = 480, [x0, z0] = [d.path[0][0] - N * C / 2, d.path[0][1] - N * C / 2], cost = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), heap = [[], []]; let now = 0;
  const at = k => [x0 + (k % N + .5) * C, z0 + (Math.floor(k / N) + .5) * C], put = (k, c, p, b) => { if (k >= 0 && k < N * N && c < cost[k]) { cost[k] = c; from[k] = p; (b ? heap[1] : heap[0]).push(k); } };
  for (let i = 1; i < d.path.length; i++) { const [a, b] = [d.path[i - 1], d.path[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / C) || 1; for (let t = 0; t <= n; t++) put(Math.floor((a[1] + (b[1] - a[1]) * t / n - z0) / C) * N + Math.floor((a[0] + (b[0] - a[0]) * t / n - x0) / C), 0, -1, 0); }
  // paved ground costs nothing, a step on grass one: two lists in turn, no sorting
  for (;;) { while (heap[0].length) { const k = heap[0].pop(); if (cost[k] < now) continue; const [x, z] = at(k); if (w.streetSurfaceAt(x, z) === SURFACE.ROAD) { let grass = null; for (let q = k; q >= 0; q = from[q]) { const p = at(q); if (w.streetSurfaceAt(...p) === SURFACE.ROUGH) grass = p; } return { gap: cost[k] * C, road: [x, z], grass }; }
      const u = k % N, v = Math.floor(k / N); if (!u || !v || u === N - 1 || v === N - 1) continue; for (const q of [k - 1, k + 1, k - N, k + N]) { const p = at(q); if (w.buildingAt(...p)) continue; const g = w.streetSurfaceAt(...p) === SURFACE.ROUGH ? 1 : 0; put(q, cost[k] + g, k, g); } }
    if (!heap[1].length) return null; heap[0] = heap[1]; heap[1] = []; now++; }
}
const { buildingPavements } = await import(J + 'pavement.js'); let met = 0;
for (const b of w.course.buildings) for (const [what, d] of buildingPavements(b)) { if (!/drive/.test(String(what)) || d.streetEntrance === false || d.path.length < 2) continue;
  const [p, q] = d.path, l = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, u = [(p[0] - q[0]) / l, (p[1] - q[1]) / l]; let grass = 0, gap = -1; for (let e = 0; e < 6; e += .1) { const g = w.streetSurfaceAt(p[0] + u[0] * e, p[1] + u[1] * e); if (g === SURFACE.ROAD) { gap = grass; break; } if (g === SURFACE.ROUGH) grass += .1; }
  if (gap < 0) { const way = leastGrass(d); if (way && way.gap <= .65) { met++; continue; } note('drive without road ' + (d.source ?? 'older'), [...p, way?.gap ?? 99, b.id, d.path, d.widths, way]); } else if (gap > .35) note('grass before road ' + (d.source ?? 'older'), [...p, gap, b.id, d.path, d.widths]); else met++; }
console.log('drives that meet a road', met); if (process.env.AUDIT_OUT) (await import('node:fs')).writeFileSync(process.env.AUDIT_OUT, JSON.stringify(odd));
for (const [k, v] of Object.entries(odd)) console.log(k, v.length, JSON.stringify(v.slice().sort((p, q) => (q[2] ?? 0) - (p[2] ?? 0)).slice(0, 5)).slice(0, 700));
