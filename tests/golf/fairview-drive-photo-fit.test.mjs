import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { loadWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async path => new Response(await readFile(new URL(path.slice(3), data)));
const [world, raw] = await Promise.all([
  loadWorld('/d/', null, fromMap),
  fromMap('/d/course.json').then(response => response.json()),
]);
const byId = new Map(world.course.buildings.map(row => [row.id, row]));

test('Fairview’s measured asphalt, rolled curb and private approaches connect to both sides of the street', () => {
  const road = world.course.roads.find(row => row.id === 18570088);
  const original = raw.roads.find(row => row.id === 18570088);
  assert.deepEqual(road.pts, original.pts);
  assert.equal(road.surface, 'asphalt');
  assert.equal(road.kerb, 'roll');
  assert.equal(world.streetSurfaceAt(-144.5, -535.1), SURFACE.ROAD);
  assert.equal(world.streetSurfaceAt(-149.05, -532.4), SURFACE.PATH);
  for (const id of [196, 206]) {
    const { path } = byId.get(id).driveway;
    for (const [x, z] of path.slice(1, -1)) assert.equal(world.streetSurfaceAt(x, z), SURFACE.PATH);
    const [x, z] = path.at(-1);
    assert.equal(world.buildingAt(x + (id === 196 ? .6 : -.6), z)?.id, id);
  }
});

test('the measured roofs, north deck, yard equipment and street tree load together', () => {
  for (const id of [196, 198, 206, 216, -955]) {
    const row = byId.get(id);
    const original = raw.buildings.find(record => record.id === id);
    if (original) {
      assert.deepEqual(row.poly, original.poly);
      assert.deepEqual(row.roofParts, original.roofParts);
    }
    for (const lod of ['near', 'far']) {
      const geometry = new GeoBuffer();
      const report = buildBuilding(geometry, row, { lod, ground: world.heightAt.bind(world) });
      assert.deepEqual(report.warnings, [], `${id} ${lod}`);
      assert.ok(report.triangles > 0);
      if (id === 216 && lod === 'near') {
        assert.ok(report.bounds[2] < -499.25, 'the deck extends from the north wall');
        assert.ok(geometry.mat.includes(MAT.WOOD), 'the deck uses timber');
      }
    }
  }

  const fixtures = planStreets(world, () => 'fairview').get('fairview').filter(item => item.type === 'fairview-yard-fixture');
  assert.deepEqual(fixtures.map(fixture => fixture.kind), ['trampoline', 'practice-net']);
  const geometry = new GeoBuffer();
  assert.deepEqual(buildStreetItems(geometry, world, fixtures), []);
  assert.ok(geometry.triangles > 300);
  assert.ok(geometry.pos.every(Number.isFinite));

  const tree = [-155.55, -548.1, 3.45, 2.57, 0].map(Math.fround);
  // Later street surveys can append trees elsewhere in town.
  const matches = world.treesNear(tree[0], tree[1], .01);
  assert.equal(matches.length, 1);
  const at = matches[0] * tree.length;
  assert.deepEqual(Array.from(world.trees.slice(at, at + tree.length)), tree);
  assert.equal(residentialCrownLookup(world.course)(...tree).colour, '#433039');
});
