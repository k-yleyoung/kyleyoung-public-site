// What a player sees walking right up to a house: finishes to real scale, joinery with depth, and the
// service wire's way in.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { GeoBuffer, MAT, NEAR_HOUSE_TRIANGLES, buildBuilding, buildingMaterial, frontOf } from '../../public/golf/js/houses.js';
import { MAT_FACADE_GLSL } from '../../public/golf/js/mat-facade.js';
import { SERVICE_TRIANGLES, SPOT, planServiceEntry, serviceEntry } from '../../public/golf/js/service-drops.js';
import { LAP_CLASS_STEP, LAP_COURSES, lapClass } from '../../public/golf/js/siding-courses.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => world.heightAt(x, z);
const items = planStreets(world, () => 'city').get('city');
const houses = world.course.buildings.filter(b => b.kind === 'house' && b.poly?.length >= 3);
const house = id => world.course.buildings.find(b => b.id === id);
const near = b => { const buf = new GeoBuffer(); return { buf, ...buildBuilding(buf, b, { ground, yardWorld: world }) }; };
const faces = (buf, mat) => {
  const out = [];
  for (let i = 0; i < buf.idx.length; i += 3) {
    const v = [0, 1, 2].map(k => buf.idx[i + k]);
    if (mat === undefined || buf.mat[v[0]] === mat) out.push(v.map(k => buf.pos.slice(k * 3, k * 3 + 3)));
  }
  return out;
};

test('lap siding shows a course height measured in town, the same in the builder and the shader', () => {
  const glsl = MAT_FACADE_GLSL.slice(MAT_FACADE_GLSL.indexOf('float mfLapCourse('));
  const body = glsl.slice(0, glsl.indexOf('\n}'));
  const shader = [...body.matchAll(/return[^;]*;/g)].flatMap(m => [...m[0].matchAll(/0\.\d{3,}/g)].map(n => +n[0]));
  assert.deepEqual(shader, LAP_COURSES);
  assert.ok(body.includes(`${LAP_CLASS_STEP}.0`));
  const counts = LAP_COURSES.map(() => 0);
  for (const b of houses) counts[lapClass(b)]++;
  // Vinyl at 10 to 13 cm on most, the wide aluminium and hardboard only where it was measured.
  assert.ok(counts[0] + counts[1] + counts[2] > houses.length * 0.9, counts.join());
  assert.ok(counts[4] + counts[5] > 60 && counts[4] + counts[5] < 120, counts.join());
  assert.equal(lapClass({ id: 1, style: { lap: 20.3 } }), 4);
  for (const id of [184292005, 559970876]) {
    const { buf } = near(house(id)), want = lapClass(house(id));
    const u = buf.mat.flatMap((m, i) => m === MAT.SIDING ? [buf.uv[i * 2]] : []);
    assert.ok(u.length > 12 && u.every(v => Math.floor((v + 64) / LAP_CLASS_STEP) === want), `${id}: ${want}`);
  }
});

test('windows stand proud of the wall and tell the shader how large and how deep their opening is', () => {
  let seen = 0, deep = 0;
  for (const id of [184292005, 559970876, 241811170, 840]) {
    const { buf } = near(house(id)), poly = house(id).poly;
    const inside = [0, 1].map(k => poly.reduce((sum, q) => sum + q[k], 0) / poly.length);
    for (let i = 0; i < buf.idx.length; i += 6) {
      const a = buf.idx[i];
      if (buf.mat[a] !== MAT.GLASS) continue;
      const [r, g, b] = buf.col.slice(a * 3, a * 3 + 3), mark = g * 10 - Math.round(g * 10);
      if (mark < 0.15 || r * 10 > 9.5) continue;
      const p = [0, 1, 2, 3].map(k => buf.pos.slice((a + k) * 3, (a + k) * 3 + 3));
      const code = (b * 64 % 1) * 1024;
      const w = Math.floor(code / 32) / 10 + 0.3, h = Math.floor(code % 32) / 10 + 0.3;
      const width = Math.hypot(p[1][0] - p[0][0], p[1][2] - p[0][2]), height = Math.abs(p[2][1] - p[1][1]);
      assert.ok(Math.abs(w - width) < 0.16 && Math.abs(h - height) < 0.16, `${id}: ${w}x${h} for ${width}x${height}`);
      seen++;
      // Either the shader sets the pane back (mark 4), or the casing round it stands 3 cm nearer the viewer.
      if (mark > 0.35) { deep++; continue; }
      const centre = p[0].map((_, k) => (p[0][k] + p[2][k]) / 2);
      const n = [(p[1][2] - p[0][2]) / width, 0, (p[0][0] - p[1][0]) / width];
      if ((centre[0] - inside[0]) * n[0] + (centre[2] - inside[1]) * n[2] < 0) { n[0] = -n[0]; n[2] = -n[2]; }
      const proud = faces(buf, MAT.PLAIN).filter(t => t.some(q => Math.hypot(q[0] - centre[0], q[1] - centre[1], q[2] - centre[2]) < Math.hypot(width, height) / 2 + 0.2))
        .map(t => Math.max(...t.map(q => (q[0] - centre[0]) * n[0] + (q[2] - centre[2]) * n[2])));
      assert.ok(proud.some(d => d > 0.03 && d < 0.4), `${id}: flat window`);
    }
  }
  assert.ok(seen >= 16 && deep >= 8, `${seen} windows, ${deep} by the shader`);
  const source = buildingMaterial().fragmentShader;
  assert.match(source, /bool recess = mark > 0\.35;/);
  assert.match(source, /uv \+= \.038 \* vec2\(dot\(V\.xz, vec2\(N\.z, -N\.x\)\), -V\.y\)/);
});

test('ordinary houses keep under the triangle budget with their meter and mast', () => {
  const heavy = new Set([28126706, 479031918, 772384786]); // hand fits over it before
  let served = 0, lines = 0;
  for (const [i, b] of houses.entries()) {
    if (i % 6 && b.id !== 795010023) continue;
    const { buf, triangles } = near(b);
    assert.equal(triangles, buf.triangles, String(b.id));
    if (!heavy.has(b.id)) assert.ok(triangles < NEAR_HOUSE_TRIANGLES, `${b.id} near ${triangles}`);
    if (serviceEntry(b)) served++;
    lines++;
  }
  assert.ok(served > lines * 0.2, `${served} of ${lines}`);
});

test('service wires end high at a mast on a wall, not at a window or a door', () => {
  const drops = items.filter(i => i.type === 'pole').flatMap(p => p.drops ?? []);
  assert.ok(drops.length > 1800, `${drops.length}`);
  for (const [x, y, z, nx, nz, head] of drops) {
    assert.ok(Math.abs(Math.hypot(nx, nz) - 1) < 1e-6 && head - y > 0.15 && head - y < 0.4);
    assert.ok(y - ground(x, z) > 2.7, `${y - ground(x, z)} at ${x},${z}`);
  }
  let missed = 0, looked = 0;
  for (const [i, b] of houses.entries()) {
    const e = serviceEntry(b);
    if (!e || i % 5) continue;
    looked++;
    const { buf } = near(b), end = buf.triangles - (e.meter ? SERVICE_TRIANGLES : 18);
    const y = ground(e.x, e.z) + 1.6, eye = [e.x + e.nx * 0.6, e.z + e.nz * 0.6];
    let first = null;
    for (let t = 0; t < end; t++) {
      const v = [0, 1, 2].map(k => buf.idx[t * 3 + k]);
      // Walls only: where the triangle crosses the line of sight in plan at this height.
      const p = v.map(k => buf.pos.slice(k * 3, k * 3 + 3));
      const along = p.map(q => (q[0] - eye[0]) * -e.nz + (q[2] - eye[1]) * e.nx), out = p.map(q => 0.6 - ((q[0] - e.x) * e.nx + (q[2] - e.z) * e.nz));
      const area = (along[1] - along[0]) * (p[2][1] - p[0][1]) - (along[2] - along[0]) * (p[1][1] - p[0][1]);
      if (Math.abs(area) < 1e-9) continue;
      const s = (-along[0] * (p[2][1] - p[0][1]) - (along[2] - along[0]) * (y - p[0][1])) / area;
      const r = ((along[1] - along[0]) * (y - p[0][1]) + along[0] * (p[1][1] - p[0][1])) / area;
      if (s < 0 || r < 0 || s + r > 1) continue;
      const d = out[0] + s * (out[1] - out[0]) + r * (out[2] - out[0]);
      if (d > 0 && (!first || d < first.d)) first = { d, mat: buf.mat[v[0]] };
    }
    if (!first || first.d > 0.78 || [MAT.GLASS, MAT.DOOR, MAT.GARAGE].includes(first.mat)) missed++;
  }
  // Rows change after SPOT is written: a few may go astray before it is made again.
  assert.ok(looked > 300 && missed <= looked * 0.02, `${missed} of ${looked}`);
});

test('a mast takes the side wall nearest its pole, clear of the corner, or the corner SPOT names', () => {
  const b = { id: 7, height: 3, poly: [[0, 0], [12, 0], [12, 8], [0, 8]] }, flat = { front: 0, ground: () => 0, buildingAt: () => null };
  const e = planServiceEntry(b, 30, -4, flat);
  assert.deepEqual([e.x, +e.z.toFixed(2), e.nx, e.nz + 0], [12, 0.52, 1, 0]);
  assert.ok(e.head > 3.5 && e.wire > e.eave);
  // A neighbour in the way sends it elsewhere; a surveyed meter is not drawn twice.
  assert.equal(planServiceEntry(b, 30, -4, { ...flat, buildingAt: () => ({ id: 8 }) }), null);
  assert.equal(planServiceEntry({ ...b, fit: { features: [{ kind: 'service-meter' }] } }, 30, -4, flat).meter, false);
  SPOT[7] = 1;
  try { assert.notDeepEqual(planServiceEntry(b, 30, -4, flat), e); } finally { delete SPOT[7]; }
  assert.ok(Number.isFinite(frontOf(b)));
});
