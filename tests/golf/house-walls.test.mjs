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
  const heavy = new Set([28126706, 479031918, 772384786, 329521647]); // hand fits over it before; the last two are shop fronts in the Walnut Street row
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
  const poles = items.filter(i => i.type === 'pole' && i.source === 'utility-lines');
  const drops = poles.flatMap(p => p.drops ?? []);
  // How many houses have a line in their street changes with each photo survey; that they are served does not.
  const mid = b => [0, 1].map(k => b.poly.reduce((sum, p) => sum + p[k], 0) / b.poly.length);
  const inReach = houses.filter(b => { const [x, z] = mid(b); return poles.some(p => (p.drops?.length ?? 0) < 4 && Math.hypot(p.x - x, p.z - z) < 24); });
  const served = inReach.filter(b => serviceEntry(b)).length;
  assert.ok(drops.length > 1000 && served > inReach.length * 0.8, `${drops.length} drops, ${served} of ${inReach.length} houses close to a pole`);
  // Poles placed from a photo (street-photo-fixtures.js) serve the houses beside them too.
  assert.ok(poles.filter(p => p.survey && p.drops?.length).length > 100);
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

/** Height of a roof over the point (x, z), at each face that covers it. */
function roofsAt(buf, x, z) {
  const out = [];
  for (const [a, b, c] of [...faces(buf, MAT.SHINGLE), ...faces(buf, MAT.METALROOF)]) {
    const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(d) < 1e-6) continue;
    const l = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d;
    const m = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
    if (l >= 0 && m >= 0 && l + m <= 1) out.push(l * a[1] + m * b[1] + (1 - l - m) * c[1]);
  }
  return out;
}

test('openings, their heads and the downspouts end under the eave', () => {
  for (const id of [240420636, 249196300, 449954380]) {
    const { buf } = near(house(id)), mast = serviceEntry(house(id));
    let checked = 0;
    for (const mat of [MAT.GLASS, MAT.DOOR, MAT.PLAIN]) {
      for (const t of faces(buf, mat)) {
        // Upright trim and panes only: caps and gutters lie on or outside the roof edge.
        const flat = Math.abs((t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) - (t[1][2] - t[0][2]) * (t[2][0] - t[0][0])) > 1e-4;
        const tall = Math.max(...t.map(p => p[1])) - Math.min(...t.map(p => p[1]));
        if (flat || tall < 0.05 || tall > 3) continue;
        const top = t.reduce((a, b) => (b[1] > a[1] ? b : a));
        if (mast && Math.hypot(top[0] - mast.x, top[2] - mast.z) < 0.4) continue; // the mast is meant to pass the eave
        const poly = house(id).poly;
        const wall = Math.min(...poly.map((a, i) => {
          const b = poly[(i + 1) % poly.length], L = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
          const k = Math.max(0, Math.min(1, ((top[0] - a[0]) * (b[0] - a[0]) + (top[2] - a[1]) * (b[1] - a[1])) / L));
          return Math.hypot(top[0] - a[0] - k * (b[0] - a[0]), top[2] - a[1] - k * (b[1] - a[1]));
        }));
        if (wall > 0.12) continue;
        checked++;
        assert.ok(roofsAt(buf, top[0], top[2]).every(y => top[1] < y + 0.02 || top[1] > y + 1), `${id}: ${top.map(v => v.toFixed(2))}`);
      }
    }
    assert.ok(checked > 40, `${id}: ${checked}`);
  }
});

test('an outline a few centimetres wider than its roof leaves no shelf on the gable', () => {
  const { buf } = near(house(634862314));
  for (const t of faces(buf, MAT.SHINGLE)) {
    if (Math.max(...t.map(p => p[1])) - Math.min(...t.map(p => p[1])) > 0.01) continue;
    const longest = Math.max(...t.map((p, i) => Math.hypot(p[0] - t[(i + 1) % 3][0], p[2] - t[(i + 1) % 3][2])));
    const area = Math.abs((t[1][0] - t[0][0]) * (t[2][2] - t[0][2]) - (t[1][2] - t[0][2]) * (t[2][0] - t[0][0])) / 2;
    assert.ok(area >= 0.12 * longest / 2, `strip ${longest.toFixed(2)} m long`);
  }
});

test('a house is drawn about once, however its joinery is settled', () => {
  const vertex = GeoBuffer.prototype.vertex;
  let pushed = 0, kept = 0;
  GeoBuffer.prototype.vertex = function (...args) { pushed++; return vertex.apply(this, args); };
  try {
    for (let i = 0; i < houses.length; i += 9) kept += near(houses[i]).buf.mat.length;
  } finally {
    GeoBuffer.prototype.vertex = vertex;
  }
  assert.ok(pushed < kept * 1.08, `${(pushed / kept).toFixed(3)} times the vertices kept`);
});
