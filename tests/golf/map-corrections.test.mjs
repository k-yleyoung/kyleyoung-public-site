import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';
import { alignSurvey } from '../../public/golf/js/survey-alignment.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { correctBuildings, mapCorrectionIds } from '../../public/golf/js/map-corrections.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld(data.href, null, async path => new Response(await readFile(new URL(path))));
const env = worldEnv(w);
const building = id => w.course.buildings.find(b => b.id === id);

// December 2026: lawns where the atlas still had a house (4348, 4339) and three
// outbuildings east of Cherry (1250, 1252, 1253), each at its outline centre.
const DEMOLISHED = [
  [986154332, 658.07, 1571.16],
  [128223171, 65.41, 2405.11],
  [823003980, 70.61, 2393.68],
  [823003518, 81.32, 2411.87],
];

test('the December lawns are open ground in the assembled world', () => {
  for (const [id, x, z] of DEMOLISHED) {
    assert.ok(mapCorrectionIds.gone.includes(id), String(id));
    assert.equal(building(id), undefined, String(id));
    assert.equal(w.buildingAt(x, z), null, String(id));
    assert.ok(!env.blocked(x, z, .45), String(id));
    assert.notEqual(w.surfaceAt(x, z), SURFACE.BUILDING, String(id));
    assert.ok(w.course.vacatedLots.some(lot => lot.id === id), String(id));
  }
  // 1248 shows the white house behind the trees of 1251 still standing.
  assert.equal(building(82281490)?.kind, 'house');
});

test('resolving the survey again does not bring the removed outbuildings back', () => {
  // 823003980 and 823003518 are footprints the survey itself adds (negative rows).
  const ids = w.course.buildings.map(b => b.id), surface = w.surface.slice();
  alignSurvey(w.course, w.surface, pointInPolygon);
  assert.deepEqual(w.course.buildings.map(b => b.id), ids);
  assert.deepEqual(w.surface, surface);
});

test('the Clay Street cottage is drawn as a house, without warnings', () => {
  const cottage = building(1583874202);
  assert.equal(cottage.kind, 'house');
  assert.ok(mapCorrectionIds.rekind.includes(1583874202));
  for (const lod of ['near', 'far']) {
    const mesh = new GeoBuffer();
    const built = buildBuilding(mesh, cottage, { ground: (x, z) => w.heightAt(x, z), lod, yardWorld: w });
    assert.deepEqual(built.warnings, [], lod);
    assert.ok(built.triangles > 0);
    for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(mesh[key].every(Number.isFinite), lod + ' ' + key);
  }
});

test('corrections apply only to the outline and kind they were written against', () => {
  const box = (id, x, z, kind = 'house') => ({ id, kind, poly: [[x - 2, z - 2], [x + 2, z - 2], [x + 2, z + 2], [x - 2, z + 2]] });
  for (const [id, x, z] of DEMOLISHED) {
    const removed = [];
    assert.deepEqual(correctBuildings([box(id, x, z)], removed).length, 0, String(id));
    assert.equal(removed.length, 1);
    // A later outline elsewhere with the same id is left alone.
    const moved = box(id, x + 5, z);
    assert.deepEqual(correctBuildings([moved]), [moved]);
  }
  const shed = box(1583874202, -1192.93, 1889.79, 'shed');
  assert.equal(correctBuildings([shed])[0].kind, 'house');
  for (const other of [{ ...shed, kind: 'garage' }, box(1583874202, -1180, 1889.79, 'shed')])
    assert.deepEqual(correctBuildings([other]), [other]);
});
