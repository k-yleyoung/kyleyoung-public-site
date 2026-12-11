import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { OUTER_EAST } from '../../public/golf/js/outer-east-area.js';
import { OUTER_SOUTH } from '../../public/golf/js/outer-south-area.js';
import { OUTER_WEST } from '../../public/golf/js/outer-west-area.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { WEST_CHILLICOTHE } from '../../public/golf/js/west-area.js';
import { loadWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async path => new Response(readFileSync(new URL(path, data)));
const world = await loadWorld(data.href, null, fromMap, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE,
  NORTH_CHILLICOTHE, OUTER_WEST, OUTER_SOUTH, OUTER_EAST);
const raw = JSON.parse(readFileSync(new URL(OUTER_EAST, data)));
const ground = world.terrainHeightAt.bind(world);

const closeTo = (a, b, tolerance) => Math.abs(a - b) < tolerance;

function bounds(buf) {
  const geometry = buf.toGeometry();
  geometry.computeBoundingBox();
  geometry.dispose();
  return geometry.boundingBox;
}

test('Corporate Drive retains the surveyed industrial footprints and separate roof elevations', () => {
  for (const [id, ridge] of [[199073876, 237.84], [199073868, 235.12], [2465030301, 229.62]]) {
    const shell = world.course.buildings.find(building => building.id === id);
    assert.deepEqual(shell.poly, raw.buildings.find(building => building.id === id).poly);
    assert.equal(shell.style.wall, 'metal');
    for (const lod of ['near', 'far']) {
      const buf = new GeoBuffer();
      const mesh = buildBuilding(buf, shell, { ground, lod });
      assert.deepEqual(mesh.warnings, []);
      assert.ok(closeTo(bounds(buf).max.y, ridge, 0.03));
      assert.ok(buf.pos.every(Number.isFinite));
    }
  }
  const south = world.course.buildings.find(building => building.id === 199073876);
  const buf = new GeoBuffer();
  const mesh = buildBuilding(buf, south, { ground });
  const glass = buf.mat.map((mat, i) => mat === MAT.GLASS ? buf.pos.slice(i * 3, i * 3 + 3) : null).filter(Boolean);
  assert.equal(south.fit.features.length, 8);
  assert.ok(glass.length > 0 && glass.every(([x, , z]) => x > 1631 && x < 1650.21 && closeTo(z, 3298.85, 0.26)));
  assert.ok(mesh.faces.front.walls.some(wall => wall.length > 80 && wall.top > 13));
  assert.ok(mesh.faces.front.walls.some(wall => wall.length < 20 && wall.top < 9.6));
});

test('the Corporate Drive silos, office fascia and Americold sign stream with the surrounding street', () => {
  const area = (x, z) => x > 1560 && x < 1675 && z > 3185 && z < 3306 ? 'Corporate Drive' : null;
  const planned = planStreets(world, area).get('Corporate Drive').filter(item => item.type === 'corporate-drive-fixture');
  assert.deepEqual(planned, world.course.features.corporateDriveFixtures);
  const silos = planned.filter(item => item.kind === 'silo');
  assert.equal(silos.length, 9);
  assert.equal(planned.length, 11);
  for (const [index, silo] of silos.entries()) {
    assert.ok(silo.x + silo.radius < 1596);
    for (const other of silos.slice(index + 1)) {
      assert.ok(Math.hypot(silo.x - other.x, silo.z - other.z) > silo.radius + other.radius);
    }
    const buf = new GeoBuffer();
    buildStreetItems(buf, world, [silo]);
    const box = bounds(buf);
    assert.ok(buf.triangles > 1000);
    assert.ok(buf.pos.every(Number.isFinite));
    assert.ok(closeTo(box.max.y, silo.top, 0.03));
    assert.ok(closeTo(box.min.y, ground(silo.x, silo.z), 0.08));
    assert.ok(box.max.y > 244.8 && box.max.y < 245.2);
  }
  for (const { kind, x, z } of planned.slice(-2)) {
    const buf = new GeoBuffer();
    const fixture = planned.find(item => item.kind === kind);
    buildStreetItems(buf, world, [fixture]);
    const box = bounds(buf);
    assert.ok(buf.triangles >= 2);
    assert.ok(box.min.x < x && box.max.x > x && closeTo(box.min.z, z, 0.25));
  }
});
