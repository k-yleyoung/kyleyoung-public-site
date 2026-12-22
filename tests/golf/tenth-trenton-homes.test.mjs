import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './three-register.mjs';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { tenthTrentonFit, tenthTrentonIds } from '../../public/golf/js/tenth-trenton-homes.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { assertSameDrive } from './carried-drive.mjs';
const root = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(root.href, null, async (url) => new Response(readFileSync(new URL(url))));
const old = JSON.parse(readFileSync(new URL('course.json', root)));
const east = JSON.parse(readFileSync(new URL('green-hills/area.json', root)));
const house = (id) => world.course.buildings.find((b) => b.id === id);
const source = (id) => (id === 828 ? old : east).buildings.find((b) => b.id === id);

test('10th/Trenton photo homes keep measured roofs, outlines and drives', () => {
  assert.deepEqual(tenthTrentonIds, [828, 240420636]);
  const views = { 828: [2338], 240420636: [2353] };
  for (const id of tenthTrentonIds) {
    const b = house(id);
    const s = source(id);
    for (const key of ['roofParts', 'poly', 'front']) assert.deepEqual(b[key], s[key], `${id} ${key}`);
    if (s.door) assert.deepEqual(b.door, s.door);
    if (s.driveway) assertSameDrive(b.driveway, s.driveway, id);
    assert.equal(b.style.source, 'seen');
    assert.deepEqual(b.fit.streetReference.views, views[id]);
    assert.equal(tenthTrentonFit(b), b, 'idempotent');
    const kinds = b.fit.features.map((f) => f.kind);
    for (const k of ['window', 'door', 'garage-door', 'porch', 'downspout']) assert.ok(kinds.includes(k), `${id} ${k}`);
    const moved = { ...s, poly: [[1, 2], [0, 0], [2, 0]] };
    assert.equal(tenthTrentonFit(moved), moved);
  }
  assert.equal(house(828).style.wall, 'siding');
  assert.ok(house(240420636).fit.features.some((f) => f.kind === 'chimney' && f.height > house(240420636).roofParts[0].ridge));
  assert.ok(house(240420636).driveway && house(240420636).door);
});

test('already fitted neighbours are not refitted', () => {
  for (const id of [829, 850, 874, 877]) {
    const b = house(id);
    assert.notEqual(b.fit?.streetReference?.views?.[0], 2338);
    assert.notEqual(b.fit?.streetReference?.views?.[0], 2353);
  }
});

test('fitted homes build clean buffers within LOD budgets', () => {
  for (const id of tenthTrentonIds)
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const result = buildBuilding(mesh, house(id), { ground: world.heightAt.bind(world), yardWorld: world, lod });
      assert.deepEqual(result.warnings, [], `${id} ${lod}`);
      assert.ok(result.triangles > 0 && result.triangles <= (lod === 'far' ? 60 : 1500), `${id} ${lod} ${result.triangles}`);
      for (const attr of [mesh.pos, mesh.nrm, mesh.col, mesh.uv]) assert.ok(attr.every(Number.isFinite));
    }
});
