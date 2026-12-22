import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { fixtureType } from '../../public/golf/js/destruct-fixtures.js';
import { GeoBuffer } from '../../public/golf/js/houses.js';
import { drawnRoads } from '../../public/golf/js/roads.js';
import { collisionBuildings } from '../../public/golf/js/simpson-pavilions.js';
import { PHOTO_SOURCE } from '../../public/golf/js/street-photo-fixtures.js';
import * as rows from '../../public/golf/js/street-photo-rows.js';
import { buildStreetItems, planStreets, roadIndex } from '../../public/golf/js/streetkit.js';
import { poleSpans } from '../../public/golf/js/utility-lines.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const items = planStreets(world, () => 'city').get('city');
const poles = items.filter(i => i.type === 'pole' && i.survey === PHOTO_SOURCE);
const small = items.filter(i => i.source === PHOTO_SOURCE);
const nearest = roadIndex(drawnRoads(world.course));
const where = i => `${i.type} ${i.photo} ${i.x},${i.z}`;
const rowPoles = rows.PHOTO_POLES.flatMap(([, , , list]) => list);

test('each row names a photo and stands on its own spot', () => {
  const spots = [...rowPoles, ...rows.PHOTO_STOPS, ...rows.PHOTO_HYDRANTS, ...rows.PHOTO_MAILBOXES, ...rows.PHOTO_SIGNS, ...rows.PHOTO_HOOPS, ...rows.PHOTO_LAMPS];
  assert.ok(rowPoles.length > 150);
  assert.equal(new Set(spots.map(([x, z]) => `${x},${z}`)).size, spots.length);
  for (const [x, z, photo] of spots) assert.ok(Number.isFinite(x) && Number.isFinite(z) && Number.isInteger(photo), `${x},${z}`);
  // Most poles are seen; the rest fill gaps between them.
  assert.ok(rowPoles.filter(r => r[2] > 0).length > rowPoles.length * .6);
  assert.equal(poles.length, rowPoles.length);
});

test('poles, signs, hydrants and boxes stand on open verge, clear of road, walk, drive, wall and trunk', () => {
  for (const i of [...poles, ...small]) {
    if (i.type === 'light' && i.mount === 'pole') continue;
    assert.equal(world.streetSurfaceAt(i.x, i.z), SURFACE.ROUGH, where(i));
    assert.ok(!world.buildingAt(i.x, i.z), where(i));
    assert.equal(world.treesNear(i.x, i.z, i.type === 'pole' ? .9 : .5).length, 0, where(i));
    const hit = nearest(i.x, i.z, 16);
    assert.ok(!hit || hit.d >= hit.road.width / 2 + (i.type === 'pole' ? .9 : .3), where(i));
  }
  const things = items.filter(i => ['pole', 'steel-pole', 'light', 'hydrant', 'mailbox', 'stop', 'stop-fixture', 'road-sign', 'street-name', 'signal'].includes(i.type) && i.mount !== 'pole' && i.post !== 'pole');
  for (const i of [...poles, ...small.filter(s => s.mount !== 'pole')]) {
    for (const o of things) if (o !== i && Math.abs(o.x - i.x) < .8 && Math.hypot(o.x - i.x, o.z - i.z) < .8) assert.fail(`${where(i)} touches ${where(o)}`);
  }
});

test('the lines hang together: spans of 6 to 62 m, and nearly every pole carries one', () => {
  const held = new Set(items.filter(i => i.type === 'pole' && i.prev).map(i => i.prev));
  for (const p of poles) if (p.prev) {
    const span = Math.hypot(p.x - p.prev.x, p.z - p.prev.z);
    assert.ok(span >= 6 && span <= 62, `${where(p)} ${span}`);
  }
  assert.ok(poles.filter(p => !p.prev && !held.has(p)).length <= poles.length * .06);
  // No loops: each pole leads back to the start of its line.
  for (const p of poles) { let q = p, n = 0; while (q.prev && n < 400) { q = q.prev; n++; } assert.ok(n < 400, where(p)); }
  const ground = (x, z) => world.heightAt(x, z);
  for (const p of poles) for (const s of poleSpans(p, ground)) for (const t of [.25, .5, .75]) {
    const x = s.a[0] + (s.b[0] - s.a[0]) * t, z = s.a[2] + (s.b[2] - s.a[2]) * t;
    assert.ok(s.a[1] + (s.b[1] - s.a[1]) * t - 4 * s.sag * t * (1 - t) - ground(x, z) > 4.8, where(p));
  }
});

test('everything breaks as its kind, and stop signs face the drivers who must stop', () => {
  for (const i of [...poles, ...small]) if (i.type !== 'park-drive-goal') assert.ok(fixtureType(i), where(i));
  for (const [x, z, photo, side, junction] of rows.PHOTO_STOPS) {
    const [jx, jz] = world.course.junctions[junction];
    assert.ok(Math.hypot(x - jx, z - jz) < 22, String(photo));
    const [fx, fz] = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] }[side];
    assert.ok((x - jx) * fx + (z - jz) * fz > 0, `${photo}: a stop faces away from its junction`);
  }
});

test('fences and walls stop a car or a person, and leave walks and drives open', () => {
  const solids = collisionBuildings(world.course.buildings);
  const byId = new Map(world.course.buildings.map(b => [b.id, b]));
  const panels = items.filter(i => i.type === 'surveyed-yard' && i.feature.source === PHOTO_SOURCE);
  assert.ok(panels.length >= rows.PHOTO_FENCES.length);
  for (const p of panels) assert.equal(fixtureType(p), 'fence');
  for (const [list, open] of [[rows.PHOTO_FENCES, .6], [rows.PHOTO_WALLS, .6]]) for (const [id, photo, , , height, x0, z0, x1, z1] of list) {
    assert.ok(byId.get(id)?.fit?.features?.some(f => f.photo === photo), `${photo} on ${id}`);
    for (let t = 0; t <= 1; t += .125) {
      const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
      assert.ok(![SURFACE.ROAD, SURFACE.PATH].includes(world.streetSurfaceAt(x, z)), `${photo} ${x},${z}`);
      assert.ok(!world.buildingAt(x, z), `${photo} ${x},${z}`);
    }
    if (list === rows.PHOTO_WALLS && height < .35) continue;
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    assert.ok(solids.some(s => s.id === id && s.poly.length === 4 && s.poly.every(q => Math.hypot(q[0] - mx, q[1] - mz) < 30) &&
      s.poly.some((q, i) => { const r = s.poly[(i + 1) % 4]; return (q[0] - mx) * (r[0] - mx) + (q[1] - mz) * (r[1] - mz) < open; })), `${photo} is solid`);
  }
});

test('measured name posts replace the planner\'s corner', () => {
  const names = items.filter(i => i.type === 'street-name');
  const met = rows.PHOTO_NAME_POSTS.filter(([x, z]) => names.some(n => n.x === x && n.z === z));
  assert.ok(met.length >= rows.PHOTO_NAME_POSTS.length * .6, `${met.length} of ${rows.PHOTO_NAME_POSTS.length}`);
});

test('the added geometry stays small and merges into the tile meshes', () => {
  const buf = new GeoBuffer();
  buildStreetItems(buf, world, [...poles, ...small]);
  assert.ok(buf.pos.every(Number.isFinite));
  assert.ok(buf.triangles < poles.length * 190 + small.length * 420, `${buf.triangles} triangles for ${poles.length} poles and ${small.length} others`);
});
