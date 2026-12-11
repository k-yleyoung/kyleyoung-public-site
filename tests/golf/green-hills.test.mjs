import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { CityNavigation } from '../../public/golf/js/city-navigation.js';
import { isBlocked, nearestPath, routeTo } from '../../public/golf/js/cartmodel.js';
import { SURFACE, YARD } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { golfWorld, GREEN_HILLS_COURSE } from '../../public/golf/js/golf-courses.js';
import { simulateShot } from '../../public/golf/js/physics.js';
import { advanceHole, holeList, newRound, recordStroke, totals } from '../../public/golf/js/rules.js';
import { buildLanes } from '../../public/golf/js/traffic.js';
import { loadWorld } from '../../public/golf/js/world.js';
import './three-register.mjs';

const { buildBuilding, GeoBuffer, MAT } = await import('../../public/golf/js/houses.js');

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

test('the Burnam Road homes keep their identities and measured roof elevations across the seam', () => {
  const ids = [11007, 11008, 11010, 11011, 11018, 11026];
  const ground = (x, z) => east.terrainHeightAt(x, z);
  for (const id of ids) {
    const matches = east.course.buildings.filter(building => building.id === id);
    assert.equal(matches.length, 1, `house ${id} loads once`);
    const [house] = matches;
    assert.ok(!east.course.scenicBuildings.some(building => building.id === id));
    assert.ok(house.poly.some(([x]) => x < 560) && house.poly.some(([x]) => x > 560));
    const center = house.poly.reduce(([x, z], [px, pz]) => [x + px / house.poly.length, z + pz / house.poly.length], [0, 0]);
    assert.equal(east.buildingAt(...center)?.id, id);
    assert.equal(east.surfaceAt(...center), SURFACE.BUILDING);
    assert.ok(isBlocked(east, ...center));
    const roofElevation = house.roofSurvey.ridgeElevation;
    const collisionElevation = Math.min(...house.poly.map(point => ground(...point))) + house.ridge;
    assert.ok(Math.abs(collisionElevation - roofElevation) < 0.3, `roof collision at ${id}`);
    for (const lod of ['near', 'far']) {
      const vertices = new GeoBuffer();
      const result = buildBuilding(vertices, house, { ground, lod });
      assert.deepEqual(result.warnings, []);
      const roofPeak = vertices.mat.reduce((height, material, i) => material === MAT.SHINGLE
        ? Math.max(height, vertices.pos[i * 3 + 1]) : height, -Infinity);
      assert.ok(Math.abs(roofPeak - roofElevation) < 0.3, `${lod} roof at ${id}`);
    }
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

test('Liv 230 joins the actual clubhouse junction just beyond the former edge', () => {
  const { roads, junctions } = east.course;
  const drive = roads.find(road => road.id === 1177680950);
  const entrance = drive.a;
  const clipped = roads.findIndex(road => road.id === 18568967 && road.pts[0][0] < west.bounds.maxX);
  const continued = roads.findIndex(road => road.id === 18568967 && road.a === entrance);
  assert.deepEqual(junctions[entrance], [560.5, -1079]);
  assert.equal(roads[clipped].b, entrance);
  assert.deepEqual(roads[clipped].pts.at(-1), junctions[entrance]);

  const navigation = new CityNavigation(roads);
  const nearWest = [553, -1079], nearEast = [569, -1079];
  assert.ok(navigation.between(nearWest, nearEast)?.distance < 20);
  assert.ok(navigation.between(nearEast, nearWest)?.distance < 20);
  const lanes = buildLanes(roads, junctions, east.bounds);
  const eastbound = lanes.find(lane => lane.segment === clipped && lane.dir === 1);
  assert.ok(eastbound.next.some(id => lanes[id].segment === continued && lanes[id].dir === 1));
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

test('Green Hills has an independent par-72 White tee routing and reachable lies', () => {
  const world = golfWorld(east, GREEN_HILLS_COURSE);
  const holes = holeList(world.course, 18);
  assert.equal(world.course.teeLabel, 'White');
  assert.deepEqual(holes.map((h) => h.n), Array.from({ length: 18 }, (_, i) => i + 1));
  assert.equal(new Set(holes.map((h) => h.pin.join(','))).size, 18);
  assert.equal(holes.reduce((n, h) => n + h.par, 0), 72);
  assert.equal(holes.reduce((n, h) => n + h.yards, 0), 5241);
  assert.deepEqual(holeList(world.course, 3), holes.slice(0, 3));
  assert.deepEqual(holeList(world.course, 9), holes.slice(0, 9));
  assert.deepEqual(holeList(east.course, 18), holeList(west.course, 18));
  assert.equal(world.buildingAt(...world.course.start), null);
  assert.equal(world.waterAt(...world.course.start), null);
  let cart = nearestPath(world, holes[0].tee);
  assert.ok(cart && !isBlocked(world, ...cart));
  const reach = (point, label) => {
    cart = routeTo(world, cart, point).at(-1);
    assert.ok(Math.hypot(cart[0] - point[0], cart[1] - point[1]) < 28, label);
  };
  for (const { n, tee, pin, path, yards } of holes) {
    assert.equal(world.surfaceAt(...tee), SURFACE.TEE, `tee ${n}`);
    assert.equal(world.surfaceAt(...pin), SURFACE.GREEN, `green ${n}`);
    assert.ok(world.normalAt(...tee)[1] > 0.994, `tee ${n} has a usable stance`);
    assert.ok(path.every((p) => world.inProperty(...p)));
    const length = path.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - path[i][0], z - path[i][1]), 0);
    assert.ok(Math.abs(length / (yards * YARD) - 1) < 0.12, `hole ${n} matches its playing distance`);
    reach(tee, `cart reaches tee ${n}`);
    reach(pin, `cart reaches green ${n}`);
  }
});

test('all four Green Hills tee sets start every hole on playable tee turf', () => {
  const world = golfWorld(east, GREEN_HILLS_COURSE);
  for (const set of world.course.teeSets) {
    const holes = holeList(world.course, 18, set.id);
    assert.equal(holes.length, 18);
    for (const hole of holes) {
      const tee = world.course.holes[hole.index].tees.find(row => row.set === set.id);
      assert.deepEqual(hole.tee, tee.pos);
      assert.equal(world.surfaceAt(...hole.tee), SURFACE.TEE, `${set.name} tee at hole ${hole.n}`);
    }
  }
});

test('Green Hills scores all eighteen holes and applies its own water and out-of-bounds penalties', () => {
  const world = golfWorld(east, GREEN_HILLS_COURSE);
  const round = newRound({ course: world.course, holes: 18, players: [{ id: 'p1', name: 'Golfer' }] });
  const from = round.list[0].tee;
  assert.ok(world.inProperty(...from) && !east.inProperty(...from));
  const settleAt = ([x, z]) => simulateShot(world, {}, { pos: [x, world.heightAt(x, z) + 3, z], vel: [0, 0, 0] });
  const water = settleAt([930, -160]);
  assert.equal(water.result, 'water');
  const drop = recordStroke(round, 'p1', { ...water, from }, world);
  assert.equal(drop.penalty, 1);
  assert.ok(world.inProperty(...drop.lie) && !world.waterAt(...drop.lie));
  const out = settleAt([1320, -560]);
  assert.equal(out.result, 'ob');
  assert.deepEqual(recordStroke(round, 'p1', { ...out, from }, world).lie, from);
  for (const hole of round.list) {
    assert.equal(round.holeIndex, hole.index);
    recordStroke(round, 'p1', { result: 'holed', rest: hole.pin, from: hole.tee }, world);
    advanceHole(round);
  }
  assert.equal(round.finished, true);
  assert.equal(totals(round, 'p1').thru, 18);
  assert.equal(totals(round, 'p1').strokes, 22);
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
