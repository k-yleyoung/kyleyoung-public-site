import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { streetProbe } from './street-probe.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { planStreets, buildStreetItems } from '../../public/golf/js/streetkit.js';
import { WALNUT_SURVEY, walnutApproaches } from '../../public/golf/js/walnut-street-details.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const items = planStreets(world, () => 'city').get('city');
const near = (p, x, z) => Math.hypot(p.x - x, p.z - z) < .1;
const props = items.filter(p => p.type === 'walnut-fixture');
const poles = items.filter(p => p.type === 'pole');
const mesh = list => {
  const buf = new GeoBuffer();
  const signs = buildStreetItems(buf, world, list);
  for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(buf[key].every(Number.isFinite));
  return { buf, signs };
};

test('Walnut branches sit in grass and attach across Normal and Springhill without doubling the old poles', () => {
  const positions = WALNUT_SURVEY.flatMap(s => s.poles ?? []);
  assert.equal(positions.length, 9);
  for (const [x, z] of [...positions, [-52.984, 1075.661]]) {
    const count = poles.filter(p => near(p, x, z)).length;
    assert.equal(count, 1, count === 1 ? String([x, z]) : streetProbe(world, x, z));
    assert.equal(world.streetSurfaceAt(x, z), SURFACE.ROUGH);
    assert.equal(world.treesNear(x, z, 1).length, 0);
  }
  for (const [kind, x, z] of [['normal', -52.984, 1075.661], ['springhill', -53.42, 1165.5]]) {
    const { buf } = mesh(props.filter(p => p.kind === kind));
    assert.ok(buf.mat.some((m, i) => m === MAT.PLAIN && Math.abs(buf.pos[3 * i] - x) < .01
      && Math.abs(buf.pos[3 * i + 2] - z) < .01 && buf.pos[3 * i + 1] - world.heightAt(x, z) > 7));
  }
});

test('the flanged hydrant clears the sidewalk and the red parking plate faces north', () => {
  const hydrant = items.find(p => p.type === 'hydrant' && near(p, -40.3, 1091.53));
  assert.equal(hydrant.detail, 'flanged');
  assert.equal(world.streetSurfaceAt(hydrant.x, hydrant.z), SURFACE.ROUGH);
  assert.equal(props.length, 5);
  const { buf, signs } = mesh([...props, hydrant]);
  assert.ok(buf.triangles > 300 && buf.triangles < 1100);
  assert.ok(buf.mat.includes(MAT.WOOD) && buf.mat.includes(MAT.METAL));
  assert.deepEqual(signs[0].lines, ['NO', 'PARKING', 'ANY TIME']);
  assert.ok(signs[0].corners[0][0] > signs[0].corners[1][0]);
});

test('six Walnut entries use the same paved paths for rendering and traction while leaving the old shade tree clear', () => {
  for (const [id, x, z, type] of [
    [845, -33, 1055.2, 'driveway'], [873, -41, 1095.7, 'entry-walk'],
    [890, -59, 1127.7, 'driveway'], [900, -58, 1139.2, 'entry-walk'],
    [936, -37, 1190.93, 'entry-walk'], [952, -58, 1217.36, 'driveway'],
  ]) {
    assert.equal(world.streetSurfaceAt(x, z), SURFACE.PATH, String(id));
    const parts = items.filter(p => p.id === id && p.type === type);
    assert.ok(parts.some(p => Math.hypot(p.a.x - x, p.a.z - z) < 1.5));
    assert.ok(mesh(parts).buf.triangles > 0);
    const b = world.course.buildings.find(b => b.id === id);
    assert.deepEqual(walnutApproaches(b), b);
    const reused = { ...b, door: [200, 100] };
    assert.equal(walnutApproaches(reused), reused);
  }
  assert.ok(world.treesNear(-37.5, 1053.5, 1).length);
  assert.equal(world.streetSurfaceAt(-37.5, 1053.5), SURFACE.ROUGH);
  for (const [z, side] of [[1055.75, 1], [1216.67, -1]]) {
    const curb = items.filter(p => p.type === 'kerb' && Math.abs(p.x + 47) < 1 && p.a[1] > z && p.b[1] < z);
    assert.ok(curb.some(p => p.sides.includes(-side)));
    assert.ok(curb.every(p => !p.sides.includes(side)));
  }
});
