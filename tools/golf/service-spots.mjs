// Finds the houses whose service mast would stand on a door, a window or off the wall, or whose wire would cut through
// a roof or a wall as built (their own or a neighbour's), and writes the corner each of
// them takes instead into SPOT (public/golf/js/service-drops.js). Run it again after many photo rows have changed:
//   node --import ./tests/golf/three-register.mjs tools/golf/service-spots.mjs [--write]
import { readFile, writeFile } from 'node:fs/promises';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { SPOT, drawServiceEntry, serviceEntry } from '../../public/golf/js/service-drops.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { poleAttachments } from '../../public/golf/js/utility-lines.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const openings = new Set([MAT.GLASS, MAT.DOOR, MAT.GARAGE]);
const LAST = 6; // corners tried before a house is left with an underground service

/** What stands behind the mast of `e` at height y: how far behind its line, and the material. */
function behind(buf, end, e, y) {
  const eye = [e.x + e.nx * 0.6, e.z + e.nz * 0.6];
  let first = { d: 9, mat: null };
  for (let i = 0; i < end; i += 3) {
    const p = [0, 1, 2].map(k => buf.pos.slice(buf.idx[i + k] * 3, buf.idx[i + k] * 3 + 3));
    const along = p.map(q => (q[0] - eye[0]) * -e.nz + (q[2] - eye[1]) * e.nx);
    const depth = p.map(q => 0.6 - ((q[0] - e.x) * e.nx + (q[2] - e.z) * e.nz));
    const area = (along[1] - along[0]) * (p[2][1] - p[0][1]) - (along[2] - along[0]) * (p[1][1] - p[0][1]);
    if (Math.abs(area) < 1e-9) continue;
    const s = (-along[0] * (p[2][1] - p[0][1]) - (along[2] - along[0]) * (y - p[0][1])) / area;
    const r = ((along[1] - along[0]) * (y - p[0][1]) + along[0] * (p[1][1] - p[0][1])) / area;
    if (s < 0 || r < 0 || s + r > 1) continue;
    const d = depth[0] + s * (depth[1] - depth[0]) + r * (depth[2] - depth[0]);
    if (d > 0 && d < first.d) first = { d, mat: buf.mat[buf.idx[i]] };
  }
  return { off: first.d - 0.6, mat: first.mat };
}

/** Whether the line p-q meets a triangle of the first `end` indices. */
function cuts(buf, end, p, q) {
  const d = [0, 1, 2].map(k => q[k] - p[k]), low = [0, 1, 2].map(k => Math.min(p[k], q[k])), high = [0, 1, 2].map(k => Math.max(p[k], q[k]));
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  for (let i = 0; i < end; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => { const v = buf.idx[i + k] * 3; return [buf.pos[v], buf.pos[v + 1], buf.pos[v + 2]]; });
    if ([0, 1, 2].some(k => Math.max(a[k], b[k], c[k]) < low[k] || Math.min(a[k], b[k], c[k]) > high[k])) continue;
    const e = sub(b, a), f = sub(c, a), h = cross(d, f), det = dot(e, h);
    if (Math.abs(det) < 1e-9) continue;
    const s = sub(p, a), u = dot(s, h) / det, g = cross(s, e), v = dot(d, g) / det, t = dot(f, g) / det;
    if (u >= 0 && v >= 0 && u + v <= 1 && t >= 0 && t <= 1) return true;
  }
  return false;
}

for (const id of Object.keys(SPOT)) delete SPOT[id];
for (let round = 0; round <= LAST; round++) {
  const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
  const ground = (x, z) => world.heightAt(x, z);
  const poles = planStreets(world, () => 'city').get('city').filter(i => i.type === 'pole' && i.drops), from = new Map();
  for (const p of poles) for (const [x, , z] of p.drops) from.set(`${x},${z}`, p);
  const built = new Map(), mesh = b => {
    if (!built.has(b)) { const buf = new GeoBuffer(); buildBuilding(buf, b, { ground, yardWorld: world }); built.set(b, buf); }
    return built.get(b);
  };
  const boxes = world.course.buildings.filter(b => b.poly?.length > 2).map(b => [b, ...[0, 1].flatMap(k => [Math.min(...b.poly.map(p => p[k])) - 1, Math.max(...b.poly.map(p => p[k])) + 1])]);
  let served = 0;
  const bad = [];
  let through = 0;
  for (const b of world.course.buildings) {
    const e = serviceEntry(b);
    if (!e) continue;
    served++;
    const buf = mesh(b);
    const end = buf.idx.length - 3 * drawServiceEntry(new GeoBuffer(), e, ground, MAT), foot = ground(e.x, e.z);
    if ([1.15, 1.6, 2.05].some(h => { const at = behind(buf, end, e, foot + h); return openings.has(at.mat) || at.off > 0.16; })) { bad.push(b.id); continue; }
    // The wire as drawn, up to half a metre before its mast.
    const pole = from.get(`${e.x},${e.z}`);
    if (!pole) continue;
    const a = poleAttachments(pole, ground).s, z = [e.x + e.nx * 0.17, e.wire, e.z + e.nz * 0.17], span = Math.hypot(z[0] - a[0], z[2] - a[2]), stop = 1 - 0.5 / span;
    const at = t => [a[0] + (z[0] - a[0]) * t, a[1] + (z[1] - a[1]) * t - 4 * Math.max(0.12, span * 0.016) * t * (1 - t), a[2] + (z[2] - a[2]) * t];
    const pts = Array.from({ length: 7 }, (_, i) => at(stop * i / 6)), x0 = Math.min(a[0], z[0]), x1 = Math.max(a[0], z[0]), z0 = Math.min(a[2], z[2]), z1 = Math.max(a[2], z[2]);
    const by = boxes.filter(([o, u0, u1, v0, v1]) => o !== b && u0 < x1 && u1 > x0 && v0 < z1 && v1 > z0).map(([o]) => mesh(o));
    if (pts.slice(1).some((q, i) => cuts(buf, end, pts[i], q) || by.some(m => cuts(m, m.idx.length, pts[i], q)))) { bad.push(b.id); through++; }
  }
  console.log(`round ${round}: ${served} houses served, ${bad.length} masts misplaced, ${through} of them for the wire`);
  if (!bad.length) break;
  for (const id of bad) SPOT[id] = round < LAST ? (SPOT[id] ?? 0) + 1 : -1;
}

const rows = Object.entries(SPOT).sort((a, b) => a[0] - b[0]).map(([id, n]) => `${id < 0 ? `'${id}'` : id}: ${n},`);
const lines = [];
for (const row of rows) {
  if (!lines.length || lines.at(-1).length + row.length > 116) lines.push(' '); // two spaces with the join below
  lines[lines.length - 1] += ` ${row}`;
}
const table = `export const SPOT = {\n${lines.join('\n')}\n};`;
if (process.argv.includes('--write')) {
  const file = new URL('../../public/golf/js/service-drops.js', import.meta.url), source = await readFile(file, 'utf8');
  await writeFile(file, source.replace(/export const SPOT = \{[^}]*\};/, table));
} else console.log(table);
