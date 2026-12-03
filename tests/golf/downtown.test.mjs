import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { CityNavigation } from '../../public/golf/js/city-navigation.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { canEnter, exteriorAccess, interiorEnv, layoutFor } from '../../public/golf/js/interiors.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { loadWorld } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async (url) => new Response(await readFile(new URL(url)));
const [north, city] = await Promise.all([
  loadWorld(root.href, null, disk, GREEN_HILLS),
  loadWorld(root.href, null, disk, GREEN_HILLS, DOWNTOWN),
]);

test('downtown extends continuous terrain and streets while preserving the existing two courses', () => {
  assert.equal(city.bounds.maxZ, 2080);
  assert.deepEqual(city.course.holes, north.course.holes);
  assert.deepEqual(city.course.golfCourses, north.course.golfCourses);
  assert.deepEqual(city.course.buildings.slice(0, north.course.buildings.length), north.course.buildings);
  assert.ok(city.course.buildings.length - north.course.buildings.length > 1500);
  assert.ok(city.course.roads.length - north.course.roads.length > 400);
  for (let x = -900; x < 1400; x += 47) {
    assert.equal(city.heightAt(x, 1239), north.heightAt(x, 1239));
    assert.ok(Math.abs(city.heightAt(x, 1240.7) - city.heightAt(x, 1239.3)) < 1.4);
  }
  const crossing = city.course.roads.filter(road => road.name === 'North Washington Street'
    && road.pts.some(([, z]) => z === 1240));
  assert.equal(crossing.length, 2);
  assert.ok([crossing[0].a, crossing[0].b].some(j => j >= 0 && (crossing[1].a === j || crossing[1].b === j)));
  assert.equal(city.surfaceAt(...crossing[0].pts.find(([, z]) => z === 1240)), SURFACE.ROAD);
  const navigation = new CityNavigation(city.course.roads);
  assert.ok(navigation.directions(330, 1180, [230, 1970])?.distance < 1200);
});

test('downtown library and art gallery have clear entrances and reachable public rooms', () => {
  for (const [name, fixtures] of [
    ['Livingston County Library', ['library stacks', 'microfilm reader']],
    ['Cultural Corner Art Guild & Gallery', ['gallery print wall', 'art worktable']],
  ]) {
    const building = city.course.buildings.find(row => row.name === name && row.venue);
    assert.ok(building && canEnter(city, building), name);
    const approach = exteriorAccess(building, { blocked: (x, z) => city.buildingAt(x, z) !== null, waterAt: city.waterAt.bind(city) });
    assert.ok(approach && city.inBounds(approach[0], approach[1]), name);
    const plan = layoutFor(building, building.id);
    assert.ok(plan.rooms.length >= 2, name);
    assert.ok(!interiorEnv(plan).blocked(plan.entry[0], plan.entry[1], 0.3), name);
    for (const kind of fixtures) assert.ok(plan.props.some(prop => prop.kind === kind), name + ' has ' + kind);
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      assert.deepEqual(buildBuilding(mesh, building, { lod, ground: city.heightAt.bind(city) }).warnings, [], name);
    }
  }
});
