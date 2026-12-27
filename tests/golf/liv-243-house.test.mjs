import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld, pointInPolygon } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { LIV_243_HOUSE } = await import('../../public/golf/js/liv-243-house.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const ground = (x, z) => world.heightAt(x, z), rows = world.course.buildings.filter(b => b.id === LIV_243_HOUSE.id), [b] = rows;

test('the portico house stands once on Liv 243, solid, clear of other buildings and of the road', () => {
  assert.equal(rows.length, 1);
  assert.equal(b.kind, 'house');
  assert.equal(world.buildingAt(1235, -230)?.id, b.id);
  for (const o of world.course.buildings) if (o !== b && o.poly) assert.ok(!o.poly.some(([x, z]) => pointInPolygon(x, z, b.poly)), String(o.id));
  assert.ok(b.poly.every(([x, z]) => world.surfaceAt(x + 6, z) !== 8));
  assert.equal(world.course.features.surveyedPavement.filter(p => p.source === 'liv-243-house').length, 1);
});

test('its shape is the one crossed from the three photos, in both detail levels', () => {
  const y0 = ground(1243, -231) - .18, built = {};
  for (const lod of ['near', 'far']) {
    const buf = new GeoBuffer(), result = buildBuilding(buf, b, { ground, lod });
    for (const key of ['pos', 'nrm', 'uv', 'col']) assert.ok(buf[key].every(Number.isFinite), key);
    const ys = [], xs = [], zs = []; for (let i = 0; i < buf.pos.length; i += 3) { xs.push(buf.pos[i]); ys.push(buf.pos[i + 1]); zs.push(buf.pos[i + 2]); }
    assert.ok(Math.abs(Math.max(...ys) - y0 - 10.65) < .1, `top ${Math.max(...ys) - y0}`);
    assert.ok(Math.abs(Math.max(...zs) - Math.min(...zs) - 34.3) < .3 && Math.max(...xs) < 1244.5);
    built[lod] = result.triangles;
  }
  assert.ok(built.near <= 1500 && built.far <= 160 && built.far < built.near, JSON.stringify(built));
});
