import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { CityNavigation } from '../../public/golf/js/city-navigation.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { OUTER_EAST } from '../../public/golf/js/outer-east-area.js';
import { OUTER_SOUTH } from '../../public/golf/js/outer-south-area.js';
import { OUTER_WEST } from '../../public/golf/js/outer-west-area.js';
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
  // One drive at the old edge goes on to a street that only the wider map has (roadside-posts.js drivesToStreets).
  const same = (buildings) => buildings.slice(0, old.course.buildings.length).map((b) => (b.id === 428684132 ? { ...b, driveway: b.driveway.path.slice(1) } : b));
  assert.deepEqual(same(city.course.buildings), same(old.course.buildings));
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
  // Streets that lie elsewhere than on the road map (street-lines.js) bend a little differently where they now run on past
  // the old edge; the rest of the 14.9 million cells is the same.
  let changed = 0;
  for (let row = 0; row < a.h; row++) {
    const start = offset(row), was = old.surface.subarray(row * a.w, (row + 1) * a.w), is = city.surface.subarray(start, start + a.w);
    if (Buffer.compare(was, is)) for (let col = 0; col < a.w; col++) if (was[col] !== is[col]) changed++;
  }
  assert.ok(changed < 40, `${changed} cells`);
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

test('Belair and Fairlane are paved and connected across the measured outer west seam', async () => {
  const extended = await loadWorld('/d/', null, fromMap, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE, OUTER_WEST);
  const extension = await fromMap('/d/' + OUTER_WEST).then(response => response.json());
  assert.equal(extended.bounds.minX, -2752);
  assert.equal(extended.inBounds(-2500, 915), false);
  assert.equal(extended.inBounds(-2500, 2196), false);
  assert.ok(extended.inBounds(-1450, 910));
  assert.equal(extended.course.buildings.length - city.course.buildings.length, extension.buildings.length);
  assert.ok(extension.buildings.length > 100);

  const tiles = [...photoTiles(extended.course)].filter(tile => tile.path?.startsWith('outer-west/'));
  assert.equal(tiles.length, 25);
  await Promise.all(tiles.map(tile => fromMap('/d/' + photoTilePath(tile))));
  const scenic = [...photoTiles(extended.course, undefined, true)].filter(tile => tile.scenic);
  assert.ok(scenic.some(tile => tile.z1 <= 916));
  assert.ok(scenic.some(tile => tile.z0 >= 2196));
  assert.ok(scenic.every(tile => !tile.path && !extended.inBounds((tile.x0 + tile.x1) / 2, (tile.z0 + tile.z1) / 2)));
  await Promise.all([extended.course.outerWestScenery.photo, extended.course.outerWestScenery.height.file]
    .map(file => fromMap('/d/' + file)));

  const nav = new CityNavigation(extended.course.roads);
  const views = [[-2400.8, 1495.6], [-2421.1, 1597.5]];
  const spawn = extended.course.spawn.pos;
  for (const site of views) {
    assert.ok(extended.inBounds(...site));
    assert.equal(extended.surfaceAt(...site), SURFACE.ROAD);
    for (const [start, end] of [[spawn, site], [site, spawn]]) {
      const trip = nav.between(start, end);
      assert.ok(trip?.street.some(([x]) => x === -1472));
      assert.ok(trip.distance > 3800 && trip.distance < 4200);
    }
  }
  assert.ok(Math.abs(nav.between(...views).distance - 125.75) < 1);

  for (const [id, z] of [[550186383, 1384.5], [550186382, 1577.7], [18570240, 1681.96], [18570532, 2190.86]]) {
    const junction = extended.course.junctions.findIndex(([x, depth]) => x === -1472 && Math.abs(depth - z) < 3);
    assert.ok(junction >= 0);
    assert.equal(extended.course.roads.filter(road => road.id === id && (road.a === junction || road.b === junction)).length, 2);
    assert.equal(extended.surfaceAt(-1472, z), SURFACE.ROAD);
    assert.ok(Math.abs(extended.terrainHeightAt(-1470, z) - city.terrainHeightAt(-1470, z)) < 1e-7);
  }

  for (const id of [1877789581, 1915379719, 1961881865, 1832645947, 2056470445]) {
    const building = extended.course.buildings.find(row => row.id === id);
    assert.equal(building.style.source, 'seen');
    assert.equal(extended.streetSurfaceAt(...building.driveway.path[1]), SURFACE.PATH);
    const ground = (x, z) => extended.terrainHeightAt(x, z);
    const mesh = buildBuilding(new GeoBuffer(), building, { ground });
    assert.deepEqual(mesh.warnings, []);
  }
});

test('the photographed south US 65 segment connects while retaining the downtown atlas', async () => {
  const extended = await loadWorld('/d/', null, fromMap, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE,
    OUTER_WEST, OUTER_SOUTH);
  assert.equal(extended.bounds.maxZ, 4756);
  assert.equal(extended.bounds.minX, -2752);
  const site = [176.67, 4606.16];
  assert.ok(extended.inBounds(...site));
  assert.equal(extended.surfaceAt(...site), SURFACE.ROAD);
  assert.equal(extended.inBounds(176.67, 4757), false);
  const seam = extended.course.junctions.findIndex(([x, z]) => x === 222.8 && z === 4304);
  assert.ok(seam >= 0);
  assert.equal(extended.course.roads.filter(road => road.id === 550179261 && (road.a === seam || road.b === seam)).length, 2);
  const trip = new CityNavigation(extended.course.roads).between(extended.course.spawn.pos, site);
  assert.ok(trip?.street.some(([x, z]) => x === 222.8 && z === 4304));
  for (const point of [[0, 1800], [1325, 4175], [222.8, 4303.99]]) {
    assert.ok(Math.abs(extended.terrainHeightAt(...point) - city.terrainHeightAt(...point)) < 1e-7);
    assert.equal(extended.surfaceAt(...point), city.surfaceAt(...point));
  }
  assert.equal(extended.surfaceAt(222.8, 4304), SURFACE.ROAD);

  const tiles = [...photoTiles(extended.course)];
  const oldTile = tiles.find(tile => tile.col === 4 && tile.row === 24 && tile.z1 === 4304);
  const newTile = tiles.find(tile => tile.col === 4 && tile.row === 24 && tile.z0 === 4304);
  assert.match(photoTilePath(oldTile), /^downtown\//);
  assert.match(photoTilePath(newTile), /^outer-south\//);
  const outerPhotos = tiles.filter(tile => tile.path?.startsWith('outer-south/'));
  assert.equal(outerPhotos.length, 24);
  await Promise.all(outerPhotos.map(tile => fromMap('/d/' + photoTilePath(tile))));
  assert.ok(extended.course.features.southUs65SpeedSigns.some(post => post.mph === 45 && Math.abs(post.z - site[1]) < 4));
});

test('the eastern survey connects the photographed streets and preserves earlier atlas tiles', async () => {
  const atlasArgs = [GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE, OUTER_WEST, OUTER_SOUTH];
  const [previous, full] = await Promise.all([
    loadWorld('/d/', null, fromMap, ...atlasArgs),
    loadWorld('/d/', null, fromMap, ...atlasArgs, OUTER_EAST),
  ]);
  assert.deepEqual(full.bounds, { ...previous.bounds, maxX: 3392 });
  const band = full.course.tiles.outerEast;
  assert.deepEqual([band.seam, band.minZ, band.maxZ], [1440, 404, 4244]);
  const tiles = [...photoTiles(full.course)];
  const newPhotos = tiles.filter(tile => tile.path === band.path);
  assert.equal(newPhotos.length, 120);
  assert.equal(new Set(newPhotos.map(photoTilePath)).size, 120);
  await Promise.all(newPhotos.map(tile => fromMap('/d/' + photoTilePath(tile))));
  assert.deepEqual(tiles.filter(tile => tile.path !== band.path), [...photoTiles(previous.course)]);
  const cut = newPhotos.find(tile => tile.col === 9 && tile.row === 11);
  assert.deepEqual([cut.photoX, cut.x0, cut.x1], [1344, 1440, 1600]);
  const backdrop = [...photoTiles(full.course, undefined, true)].filter(tile => tile.scenic && tile.x0 >= band.seam);
  assert.ok(backdrop.some(tile => tile.z1 === band.minZ));
  assert.ok(backdrop.some(tile => tile.z0 === band.maxZ));
  for (const tile of backdrop) {
    const point = [(tile.x0 + tile.x1) / 2, (tile.z0 + tile.z1) / 2];
    assert.equal(full.inBounds(...point), false);
    assert.equal(full.surfaceAt(...point), SURFACE.OB);
  }
  await Promise.all([full.course.outerEastScenery.photo, full.course.outerEastScenery.height.file,
    ...Object.values(full.course.outerEastAtlas.files)].map(file => fromMap('/d/' + file)));

  assert.ok(full.course.railway.some(line => line.pts.some(([x, z]) => x > band.seam && z > 2900)));
  assert.ok(full.course.mownLawns.some(({ bounds }) => bounds[0] > band.seam));
  assert.equal(full.course.features.corporateDriveFixtures.filter(fixture => fixture.kind === 'silo').length, 9);
  assert.ok(full.course.roads.filter(road => road.id === 18570243).every(road => road.width === 5.1));
  assert.equal(full.surfaceAt(1731.5, 1428.5), SURFACE.ROAD);
  assert.equal(full.surfaceAt(1735.5, 1428.5), SURFACE.ROUGH);
  const nav = new CityNavigation(full.course.roads);
  const spawn = full.course.spawn.pos;
  for (const [site, elevation, seamZ] of [
    [[1530.47, 1534.67], 231.08, 1330],
    [[1730.23, 1429.94], 224.19, 1330],
    [[2756.47, 1300.52], 232.62, 1330],
    [[2986.21, 3017.77], 228.16, 2958.3],
    [[1866.16, 3191.99], 222.48, 2958.3],
    [[1611.17, 3237.22], 222.75, 3242.5],
    [[2624.22, 3414.12], 221.11, 2958.3],
    [[1496.64, 630.11], 237.91, 724.2],
  ]) {
    assert.ok(full.inBounds(...site));
    assert.equal(full.surfaceAt(...site), SURFACE.ROAD);
    assert.ok(Math.abs(full.terrainHeightAt(...site) - elevation) < 0.15);
    for (const [start, end] of [[spawn, site], [site, spawn]]) {
      assert.ok(nav.between(start, end)?.street.some(([x, z]) => x === band.seam && Math.abs(z - seamZ) < 3));
    }
  }
  for (const [x, z] of [[1440, 404], [1440, 916], [1440, 1300], [1440, 3018], [1440, 3732], [1440, 4244], [0, 1800], [-2420, 1597]]) {
    assert.ok(Math.abs(full.terrainHeightAt(x, z) - previous.terrainHeightAt(x, z)) < 1e-6, `${x},${z}`);
    if (x < band.seam) assert.equal(full.surfaceAt(x, z), previous.surfaceAt(x, z));
  }
  // Both maps append Herriman after assembling their respective districts.
  // Its position in the list moves. Verify it and compare all the added segments.
  // The airport also extends one existing road south, so compare the first segment.
  const key = road => JSON.stringify([road.id, road.pts.slice(0,2)]);
  const earlier = new Set(previous.course.roads.map(key));
  const added = full.course.roads.filter(road => !earlier.has(key(road)));
  assert.equal(added.length, full.course.roads.length - previous.course.roads.length);
  for (const road of added) {
    assert.ok(road.pts.every(([x, z]) => x >= band.seam && x <= band.maxX && z >= band.minZ && z <= band.maxZ));
  }
});
