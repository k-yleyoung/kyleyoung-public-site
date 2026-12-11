import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { CityNavigation } from '../../public/golf/js/city-navigation.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { photoTiles, photoTilePath } from '../../public/golf/js/tile-layout.js';
import { WEST_CHILLICOTHE } from '../../public/golf/js/west-area.js';
import { loadWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async path => new Response(await readFile(new URL(path.slice(3), data)));
const load = (west, north) => loadWorld('/d/', null, fromMap, GREEN_HILLS, DOWNTOWN, west, north);
const [old, city, west, north] = await Promise.all([
  load(), load(WEST_CHILLICOTHE, NORTH_CHILLICOTHE),
  fromMap('/d/' + WEST_CHILLICOTHE).then(res => res.json()), fromMap('/d/' + NORTH_CHILLICOTHE).then(res => res.json()),
]);

test('both surveys extend the published city while preserving downtown heights and surfaces', () => {
  assert.deepEqual(city.bounds, { minX: -1472, maxX: 1440, minZ: -2924, maxZ: 4304 });
  assert.deepEqual(city.course.buildings.slice(0, old.course.buildings.length), old.course.buildings);
  assert.equal(city.course.buildings.length - old.course.buildings.length, west.buildings.length + north.buildings.length);
  assert.deepEqual(city.surfaceInner, old.surfaceInner);
  const before = old.course.height.outer, after = city.course.height.outer;
  const dx = (before.x0 - after.x0) / before.cell, dz = (before.z0 - after.z0) / before.cell;
  const datum = Math.round((old.course.height.min - city.course.height.min) / old.course.height.scale);
  assert.equal(old.course.height.scale, city.course.height.scale);
  for (let row = 0; row < before.h; row++) for (let col = 0; col < before.w; col++) {
    const a = old.heights[before.offset + row * before.w + col];
    const b = city.heights[after.offset + (row + dz) * after.w + col + dx];
    if (a + datum !== b) assert.fail('An existing city elevation moved');
  }
  const a = old.course.surface, b = city.course.surface;
  const offset = (row) => (row + a.z0 - b.z0) * b.w + a.x0 - b.x0;
  for (let row = 0; row < a.h; row++) {
    const start = offset(row);
    assert.equal(Buffer.compare(old.surface.subarray(row * a.w, (row + 1) * a.w),
      city.surface.subarray(start, start + a.w)), 0);
  }
  assert.equal(city.inBounds(-1400, 1470), true);
  assert.equal(city.inBounds(-1400, 1590), true);
  assert.equal(city.inBounds(-1400, 2709), false);
  assert.equal(city.inBounds(-900, 1590), true);
});

test('roads connect across both new boundaries from the existing towns', () => {
  const nav = new CityNavigation(city.course.roads);
  const trips = [
    [[-925, -1080.4], [-1315, -1066.6], 0, -960],
    [[-925, 403.4], [-1330, 99], 0, -960],
    [[-1087, 1375.4], [-940, 1371.1], 0, -960],
    [[651, -1891], [1168, -2670], 1, -1900],
    [[1304.4, -1884], [1299.6, -2472], 1, -1900],
    [[-139.5, -1889], [-142.3, -2442], 1, -1900],
  ];
  for (const [start, end, axis, seam] of trips) {
    const route = nav.between(start, end);
    assert.ok(route?.street.some(point => point[axis] === seam), JSON.stringify([start, end]));
  }
});

test('packaged aerial tiles and photo-fitted façades load in both districts', async () => {
  const tiles = [...photoTiles(city.course)];
  const newPhotos = tiles.map(photoTilePath).filter(path => /^(west|north)-chillicothe\//.test(path ?? ''));
  assert.equal(newPhotos.length, 84);
  await Promise.all(newPhotos.map(path => readFile(new URL(path, data))));
  assert.ok(tiles.filter(tile => tile.col < 0 && tile.row >= 0).every(tile => tile.z1 <= west.maxZ));
  const ground = (x, z) => city.heightAt(x, z);
  for (const area of [west, north]) for (const row of area.buildings.filter(building => building.survey)) {
    const result = buildBuilding(new GeoBuffer(), row, { ground });
    assert.deepEqual(result.warnings, [], String(row.id));
    assert.ok(result.triangles > 60, String(row.id));
  }
});

test('Clay and Garr Field use the surveyed southwest terrain and connect through existing streets', () => {
  const nav = new CityNavigation(city.course.roads);
  for (const [site, expectedElevation, expectedSeam] of [
    [[-999.8, 1853.8], 222.2, [-960, 1855.1]],
    [[-975.9, 2336.5], 223.1, [-960, 2179.4]],
  ]) {
    assert.equal(city.inBounds(...site), true);
    assert.equal(city.surfaceAt(...site), SURFACE.ROAD);
    assert.ok(Math.abs(city.heightAt(...site) - expectedElevation) < 0.25);
    const route = nav.between([-763, 1970], site);
    assert.ok(route?.street.some(point => point[0] === expectedSeam[0] && point[1] === expectedSeam[1]));
  }
  const oneWayCalhoun = west.roads.find(road => road.id === 550186380 && road.pts[0][0] === -960);
  assert.ok(oneWayCalhoun.oneway);
  assert.ok(oneWayCalhoun.pts.at(-1)[0] < -960);
  const clay = city.course.buildings.find(row => row.src === 'fema-ornl-51782882');
  assert.ok(clay.roofParts.length > 1);
  assert.equal(city.buildingAt(-988, 1890)?.id, clay.id);
  assert.notEqual(city.buildingAt(-994, 1909)?.id, clay.id);
});
