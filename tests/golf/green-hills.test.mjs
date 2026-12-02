import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { CityNavigation } from '../../public/golf/js/city-navigation.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { loadWorld } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async (url) => new Response(await readFile(new URL(url)));
const [west, east] = await Promise.all([
  loadWorld(root.href, null, disk),
  loadWorld(root.href, null, disk, GREEN_HILLS),
]);

test('Green Hills extends the old edge and preserves the original course and house records', () => {
  assert.equal(east.bounds.maxX, 1440);
  assert.deepEqual(east.course.westBounds, west.bounds);
  assert.deepEqual(east.course.holes, west.course.holes);
  assert.deepEqual(east.course.buildings.slice(0, west.course.buildings.length), west.course.buildings);
  assert.ok(east.inBounds(1307, -560), 'Litton Road is within the playable area');
  for (let z = west.bounds.minZ + 1; z < west.bounds.maxZ; z += 19) {
    assert.equal(east.heightAt(550, z), west.heightAt(550, z));
    assert.ok(Math.abs(east.heightAt(560.5, z) - east.heightAt(559.5, z)) < 1.1, `terrain seam at ${z}`);
  }
});

test('the former edge connects named streets and routes to the Danner entrance', () => {
  const cut = east.course.roads.filter((r) => r.name === 'Park Lane' && r.pts.some(([x]) => x === west.bounds.maxX));
  assert.equal(cut.length, 2);
  assert.ok([cut[0].a, cut[0].b].some((j) => j >= 0 && (cut[1].a === j || cut[1].b === j)));
  const danner = east.course.places.find((p) => p.name === 'Daryl Danner Memorial Park');
  const route = new CityNavigation(east.course.roads).directions(480, 184, danner.access);
  assert.ok(route.street.some(([x]) => x === west.bounds.maxX));
  assert.ok(route.street.some(([x]) => x > 1000));
});

test('the new course uses mapped greens, a lake basin, and solid residential footprints', () => {
  assert.equal(east.course.features.green.length - west.course.features.green.length, 19);
  assert.equal(east.surfaceAt(905, -985), SURFACE.GREEN);
  assert.equal(east.surfaceAt(496, -503), SURFACE.GREEN);
  assert.equal(east.surfaceAt(772, -1035), SURFACE.FAIRWAY);
  assert.equal(east.surfaceAt(611, -23), SURFACE.TEE);
  assert.equal(east.surfaceAt(695, -598), SURFACE.SAND);
  assert.equal(east.waterAt(930, -160)?.kind, 'lake');
  assert.ok(east.waterAt(930, -160).depth > 1);
  const house = east.course.buildings.find((b) => b.kind === 'house' && b.id > 100000 && b.roofParts?.length);
  assert.ok(house);
  const roof = house.roofParts[0];
  assert.ok(roof.datum + roof.ridge > east.heightAt(...roof.c) + 1);
});

test('Lakeview paving, driveway geometry and later homes load from the east survey', () => {
  const lakeview = east.course.roads.filter((r) => r.id === 18569321);
  assert.ok(lakeview.length > 1 && lakeview.every((r) => r.surface === 'concrete' && r.width === 8.8));
  for (const pos of [[1116, -66], [1010, 231], [1186, -371]]) {
    const house = east.buildingAt(...pos);
    assert.equal(house?.src, 'aerial-survey');
    assert.equal(east.surfaceAt(...pos), SURFACE.BUILDING);
  }
  const house = east.course.buildings.find((b) => b.id === 628528982);
  const drive = house.driveways[0];
  assert.equal(drive.material, 'concrete');
  assert.equal(east.surfaceAt(...drive.path[1]), SURFACE.PATH);
  assert.equal(east.waterAt(1034, -143)?.kind, 'pool');
  assert.equal(east.waterAt(950, 82)?.kind, 'pool');
});

test('Danner Park keeps measured ballfield lights and court geometry', () => {
  const park = east.course.dannerPark;
  assert.equal(park.diamonds.length, 3);
  assert.equal(park.courts.length, 6);
  const lights = park.diamonds.flatMap((field) => field.lights);
  assert.equal(lights.length, 14);
  assert.ok(lights.every(([x, z, h]) => east.inBounds(x, z) && h > 16 && h < 26));
  assert.ok(park.diamonds.every((field) => field.outline.length >= 10));
});
