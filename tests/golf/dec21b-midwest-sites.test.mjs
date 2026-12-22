import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { MIDWEST_ADDED, MIDWEST_PAVING, MIDWEST_TREE_RETURNS, finishMidwestSites } from '../../public/golf/js/dec21b-midwest-sites.js';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const { course } = world, ground = world.heightAt.bind(world);

test('buildings missing from the map are added once, on open ground, within the detail budgets', () => {
  for (const id of MIDWEST_ADDED) {
    const found = course.buildings.filter(b => b.id === id);
    assert.equal(found.length, 1, String(id));
    const [b] = found;
    for (const other of course.buildings) if (other !== b && other.poly) {
      const inside = other.poly.filter(([x, z]) => pointInPolygon(x, z, b.poly)).length;
      assert.equal(inside, 0, `${id} covers ${other.id}`);
    }
    const [near, far] = ['near', 'far'].map(lod => {
      const buf = new GeoBuffer(), result = buildBuilding(buf, b, { ground, lod });
      for (const key of ['pos', 'nrm', 'uv', 'col']) assert.ok(buf[key].every(Number.isFinite), id + ' ' + key);
      return result;
    });
    assert.ok(near.triangles <= 1500 && far.triangles <= 120 && far.triangles < near.triangles, `${id} ${near.triangles} ${far.triangles}`);
  }
  assert.ok(buildBuilding(new GeoBuffer(), course.buildings.find(b => b.id === -2112124), { ground, lod: 'near' }).signs.some(s => s.text === 'Auction LLC'));
});

test('false tree returns are gone from the walls and roofs the photos show', () => {
  const listed = new Set(course.photoTreeExclusions.map(String));
  for (const [id, rows] of MIDWEST_TREE_RETURNS) for (const row of rows) {
    const [x, z] = row;
    assert.ok(listed.has(String(row)), `${id}: ${row}`);
    assert.equal(world.treesNear(x, z, .1).length, 0, `${id}: ${x}, ${z}`);
  }
  // A real tree by the 1323 corner still stands, so the lookups above mean something.
  assert.equal(world.treesNear(61.5, 2027.5, .1).length, 1);
});

test('the course-wide step runs once', () => {
  const before = [course.buildings.length, course.features.surveyedPavement.length, course.photoTreeExclusions.length];
  finishMidwestSites(course);
  assert.deepEqual([course.buildings.length, course.features.surveyedPavement.length, course.photoTreeExclusions.length], before);
  assert.ok(MIDWEST_PAVING.every(row => row.poly.length > 2 && row.poly.flat().every(Number.isFinite)));
  const elsewhere = { buildings: [{ id: 1, poly: [] }] };
  finishMidwestSites(elsewhere);
  assert.deepEqual(elsewhere, { buildings: [{ id: 1, poly: [] }] });
});
