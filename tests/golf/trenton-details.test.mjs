import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { trentonDetails, trentonYards, TRENTON_POLES } from '../../public/golf/js/trenton-details.js';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async (path) => new Response(await readFile(new URL(path.slice(3), data))));
const ground = world.heightAt.bind(world);
const houses = world.course.buildings;
const byId = (id) => houses.find((b) => b.id === id);

function draw(b, lod) {
  const buf = new GeoBuffer();
  const result = buildBuilding(buf, b, { ground, lod });
  for (const key of ['pos', 'nrm', 'uv', 'col', 'mat']) assert.ok(buf[key].every(Number.isFinite), `${b.id} ${key}`);
  assert.equal(buf.triangles, result.triangles);
  return result;
}

test('Trenton homes are enriched in the assembled city without moving survey fits', () => {
  for (const id of [850, 874, 877]) {
    const b = byId(id);
    assert.ok(b?.trentonDetail, `${id} detailed`);
    assert.ok(b.fit.streetReference?.views.length, `${id} has a street reference`);
    assert.ok(b.fit.outlineWalls, `${id} keeps its outline walls`);
    assert.deepEqual(b.fit.parts, b.roofParts, `${id} roof parts unchanged`);
    assert.ok(b.fit.features.some((f) => f.kind === 'door'), `${id} keeps its entry`);
  }
  const garage = byId(850).fit.features.filter((f) => f.kind === 'garage-door');
  assert.equal(garage.length, 2);
  assert.ok(byId(850).fit.features.some((f) => f.kind === 'porch' && f.railing));
  const front = byId(874).fit.features.filter((f) => f.kind === 'cladding' && f.face === 'front');
  assert.deepEqual(front.map((f) => [f.u0, f.u1]).sort((a, b) => a[0] - b[0]), [[0, 0.165], [0.165, 1]]);
});

test('Trenton homes draw cleanly within the near and far budgets', () => {
  for (const id of [850, 874, 877]) {
    const b = byId(id);
    const near = draw(b, 'near');
    const far = draw(b, 'far');
    assert.ok(near.triangles <= 1500, `${id} near ${near.triangles}`);
    assert.ok(far.triangles <= 60, `${id} far ${far.triangles}`);
    assert.deepEqual(near.warnings, [], `${id} warnings`);
  }
});

test('Trenton poles and canopy stay clear of house footprints', () => {
  const course = trentonYards(world.course);
  assert.equal(course, world.course);
  const planned = planStreets(world,(x,z) => x>530 && x<625 && z>1110 && z<1114 ? 'tenth' : null);
  const poles = planned.get('tenth').filter(p => p.type === 'pole');
  assert.deepEqual(poles.map(p => [p.x,p.z]), TRENTON_POLES.map(([x,z]) => [x,z]));
  assert.equal(poles[2].prev, poles[1]);
  assert.equal(world.treesNear(502.5,1108.5,.25).length,0);
  const polys = houses.filter((b) => b.poly).map((b) => b.poly);
  for (const [x, z] of [...TRENTON_POLES, ...course.photoTrees.slice(-2)]) {
    assert.ok(!polys.some((poly) => pointInPolygon(x, z, poly)), `${x},${z} inside a building`);
  }

});

test('trentonDetails leaves other buildings untouched and is idempotent', () => {
  const other = { id: 828, kind: 'house', fit: { features: [] } };
  assert.equal(trentonDetails(other), other);
  const once = byId(874);
  assert.equal(trentonDetails(once), once);
});
