import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { CityNavigation } from '../../public/golf/js/city-navigation.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { buildRoads, pavementSections } from '../../public/golf/js/roads.js';
import { buildLanes } from '../../public/golf/js/traffic.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { roadTone } from '../../public/golf/js/road-tones.js';
import { VINE_FOUR_BAY_ID, VINE_STREET_ID, withVineStreetPhotoFits } from '../../public/golf/js/vine-street-photo-fits.js';
import { loadWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async url => new Response(await readFile(new URL(url)));
const world = await loadWorld(data.href, null, fromMap, GREEN_HILLS, DOWNTOWN);
const block = world.course.roads.find(road => road.id === VINE_STREET_ID && road.concreteEdge != null);

test('Vine keeps its junctions and continuous two-material carriageway', () => {
  assert.ok(block);
  assert.deepEqual(world.course.junctions[block.a], block.pts[0]);
  assert.deepEqual(world.course.junctions[block.b], block.pts.at(-1));
  assert.deepEqual(pavementSections(block).map(part => part.surface), ['concrete', 'brick', 'concrete']);
  const { group } = buildRoads({ ...world, course: { ...world.course, roads: [block] },
    roadHeightAt: world.roadHeightAt.bind(world), heightAt: world.heightAt.bind(world) }, {});
  const style = group.children[0].geometry.getAttribute('aStyle');
  assert.ok(style.count > 100);
  // On brick the last number is the concrete strip; on the concrete ends it is the block's tone, and 1 or more would mean
  // a country road without sewers (roads.js). The discs at the junctions (4) have none.
  const seen = new Set(), tone = .45 * (roadTone(block) ?? .5);
  for (let i = 0; i < style.count; i++) {
    seen.add(style.getZ(i));
    if (style.getZ(i) === 5) assert.ok(Math.abs(style.getW(i) - 2.81) < .001);
    else assert.ok(Math.abs(style.getW(i) - (style.getX(i) === 4 ? 0 : tone)) < 1e-6, `${style.getZ(i)}: ${style.getW(i)}`);
  }
  assert.deepEqual([...seen].sort(), [1, 5], 'brick between two concrete ends');
  for (const z of [2252, 2260, 2276, 2294, 2311, 2324]) {
    assert.equal(world.streetSurfaceAt(432.3, z), SURFACE.ROAD);
    assert.equal(world.streetSurfaceAt(439.6, z), SURFACE.ROAD);
  }
  const { roads, junctions, bounds } = world.course;
  const lanes = buildLanes(roads, junctions, bounds);
  const local = lanes.filter(lane => lane.segment === roads.indexOf(block));
  assert.deepEqual(local.map(lane => lane.dir).sort(), [-1, 1]);
  assert.ok(local.every(lane => lane.next.some(id => lanes[id].segment !== lane.segment)));
  const nav = new CityNavigation(roads);
  const south = [435.9, 2325.8], north = [423.6, 2241.6];
  for (const points of [[south, north], [north, south]]) {
    const route = nav.between(...points);
    assert.ok(route.streetNames.includes('Vine Street') && route.streetNames.includes('2nd Street'));
    assert.ok(route.distance < 116);
  }
  assert.equal(withVineStreetPhotoFits(world.course), world.course);
});

test('the actual forecourt and sidewalk stay outside the replaced garage shell', () => {
  assert.equal(world.buildingAt(407.25, 2261.7)?.id, VINE_FOUR_BAY_ID);
  assert.notEqual(world.buildingAt(416.55, 2266.5)?.id, VINE_FOUR_BAY_ID);
  assert.equal(world.streetSurfaceAt(415.5, 2266.2), SURFACE.PATH);
  assert.equal(world.streetSurfaceAt(429.25, 2259.45), SURFACE.PATH);
  assert.equal(world.streetSurfaceAt(425.2, 2281.0), SURFACE.PATH);
  assert.equal(world.streetSurfaceAt(426.19, 2288.9), SURFACE.PATH);
  for (const x of [418.5, 414.5]) assert.equal(world.surfaceAt(x, 2266.2), SURFACE.ROUGH);
  assert.equal(world.surfaceAt(407.2, 2266.2), SURFACE.BUILDING);
  const car = newVehicle('car', [430.5, 2266.2], -Math.PI / 2);
  for (let tick = 0; tick < 450 && car.x > 414; tick++) vehicleStep(car, { throttle: .34 }, world, 1 / 60);
  assert.ok(car.x < 414, 'the old rental outline must no longer stop a car in the forecourt');
  for (let tick = 0; tick < 240; tick++) vehicleStep(car, { throttle: .23 }, world, 1 / 60);
  assert.ok(car.x > 409.7, 'the new wall stops the car');
  const items = planStreets(world, () => 'city').get('city');
  const isVine = item => item.x > 422 && item.x < 444 && item.z > 2248 && item.z < 2322;
  assert.ok(items.some(item => isVine(item) && item.type === 'pavement' && item.kind === 'sidewalk'));
  for (const [x, z] of block.utilityPoles) assert.ok(items.some(item => item.type === 'pole' && item.x === x && item.z === z));
});

test('the Vine facade geometry fits its walls and contains the photographed four bay doors', () => {
  const ground = world.heightAt.bind(world);
  for (const id of [107453568, 277388135, VINE_FOUR_BAY_ID, 256397749, 822754242, 833098940]) {
    const building = world.course.buildings.find(row => row.id === id);
    assert.ok(building);
    for (const lod of ['near', 'far']) {
      const buf = new GeoBuffer();
      const result = buildBuilding(buf, building, { ground, lod });
      assert.deepEqual(result.warnings, [], `${id} ${lod}`);
      assert.ok(buf.triangles > 8 && buf.pos.every(Number.isFinite));
      if (id === VINE_FOUR_BAY_ID && lod === 'near') {
        assert.equal(buf.mat.filter(mat => mat === MAT.GARAGE).length, 16);
      }
    }
  }
});

test('the measured forecourt and false utility returns are gone while neighboring trees remain', () => {
  const { photoTreeExclusions } = world.course;
  const target = photoTreeExclusions.filter(([x, z]) => x >= 395 && x <= 441 && z >= 2254 && z <= 2313);
  assert.equal(target.length, 7);
  const kept = new Set();
  for (let i = 0; i < world.trees.length; i += 5) kept.add(`${world.trees[i]},${world.trees[i + 1]}`);
  for (const [x, z] of target) assert.equal(kept.has(`${x},${z}`), false);
  assert.ok(kept.has('455.5,2214.5'));
});
