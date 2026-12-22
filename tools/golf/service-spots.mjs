// Finds the houses whose service mast would stand on a door, a window or off the wall, and writes the corner each of
// them takes instead into SPOT (public/golf/js/service-drops.js). Run it again after many photo rows have changed:
//   node --import ./tests/golf/three-register.mjs tools/golf/service-spots.mjs [--write]
import { readFile, writeFile } from 'node:fs/promises';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { SERVICE_TRIANGLES, SPOT, serviceEntry } from '../../public/golf/js/service-drops.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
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

for (const id of Object.keys(SPOT)) delete SPOT[id];
for (let round = 0; round <= LAST; round++) {
  const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
  const ground = (x, z) => world.heightAt(x, z);
  planStreets(world, () => 'city');
  let served = 0;
  const bad = [];
  for (const b of world.course.buildings) {
    const e = serviceEntry(b);
    if (!e) continue;
    served++;
    const buf = new GeoBuffer();
    buildBuilding(buf, b, { ground, yardWorld: world });
    const end = buf.idx.length - 3 * (e.meter ? SERVICE_TRIANGLES : 18), foot = ground(e.x, e.z);
    if ([1.15, 1.6, 2.05].some(h => { const at = behind(buf, end, e, foot + h); return openings.has(at.mat) || at.off > 0.16; })) bad.push(b.id);
  }
  console.log(`round ${round}: ${served} houses served, ${bad.length} masts misplaced`);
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
