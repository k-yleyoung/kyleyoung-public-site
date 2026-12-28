import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Raycaster, Vector3 } from 'three';
import { SURFACE } from '../../public/golf/js/config.js';
import { CityAtlas } from '../../public/golf/js/city-atlas.js';
import { CityNavigation } from '../../public/golf/js/city-navigation.js';
import { TownLife } from '../../public/golf/js/town-life.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { newVehicle, overlaps, parkedVehicleKind, vehicleStep } from '../../public/golf/js/vehicle.js';
import { buildLanes } from '../../public/golf/js/traffic.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { buildInterior, disposeInterior } from '../../public/golf/js/interior-view.js';
import { planRailDistrict } from '../../public/golf/js/rail-district.js';
import { canEnter, exteriorAccess, interiorEnv, layoutFor } from '../../public/golf/js/interiors.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { COURTHOUSE_ID } from '../../public/golf/js/courthouse-landmark.js';
import { loadWorld } from '../../public/golf/js/world.js';
import { firstTeeRoute } from '../../public/golf/js/first-tee-route.js';
import { buildRoads } from '../../public/golf/js/roads.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async (url) => new Response(await readFile(new URL(url)));
const [north, city] = await Promise.all([
  loadWorld(root.href, null, disk, GREEN_HILLS),
  loadWorld(root.href, null, disk, GREEN_HILLS, DOWNTOWN),
]);

test('the expanded city map can search for Silver Moon Plaza and the courthouse', () => {
  const atlas = new CityAtlas({ doors: {}, r: { course: city.course } });
  atlas.category = 'all';
  for (const [query, name] of [
    ['silver moon', 'Silver Moon Plaza'],
    ['courthouse', 'Livingston County Courthouse'],
  ]) {
    atlas.search = { value: query };
    const [place] = atlas.visiblePlaces();
    assert.equal(place?.name, name);
    assert.deepEqual(place.pos, city.course.places.find(entry => entry.name === name).pos);
  }
});

test('the courthouse uses its fitted facade and retains a lightweight distance model', () => {
  const courthouse = city.course.buildings.find(entry => entry.id === COURTHOUSE_ID);
  const nearBuffer = new GeoBuffer();
  const farBuffer = new GeoBuffer();
  const ground = (x, z) => city.heightAt(x, z);
  const near = buildBuilding(nearBuffer, courthouse, { ground, lod: 'near' });
  const far = buildBuilding(farBuffer, courthouse, { ground, lod: 'far' });
  assert.deepEqual(near.warnings, []);
  assert.ok(courthouse.closed);
  assert.ok(near.triangles > 1000 && near.triangles < 5000);
  assert.ok(far.triangles < 120, 'the distant courthouse stays in the merged low-detail mesh');
  assert.ok(nearBuffer.mat.includes(MAT.TILE) && farBuffer.mat.includes(MAT.TILE), 'the surveyed roof uses terracotta in both LODs');
  assert.equal(near.signs.length, 1);
  assert.equal(near.signs[0].text, 'Livingston County Courthouse');
  assert.ok(near.signs[0].corners.every(([x, y]) => x < 186 && y > near.floor + 3.8 && y < near.floor + 4.3), 'the inscription is on the porch beam over the Washington Street doors');
  assert.equal(far.signs.length, 0);
});

test('a waypoint uses its exact mapped position and the city street graph', () => {
  const atlas = new CityAtlas({ doors: {}, r: { course: city.course } });
  const point = [230, 1970];
  const place = atlas.place(point);
  assert.equal(place.id, point);
  assert.deepEqual(place.pos, point);
  assert.equal(atlas.place([city.course.bounds.maxX + 1, point[1]]), undefined);
  assert.equal(atlas.place([NaN, point[1]]), undefined);
  assert.equal(atlas.place('firstTee').name, 'Country Club first tee');
  const route = atlas.directions(330, 1180, place.pos);
  assert.ok(route?.street.length > 1);
  assert.deepEqual(route.route.at(-1), point);
});

test('map waypoint arrival works on foot and on the ground in a vehicle', () => {
  const point = [230, 1970];
  const player = { x: 330, z: 1180, mode: 'foot' };
  const messages = [];
  const vehicle = { kind: 'heli' };
  const town = {
    r: { course: city.course, player, myVehicle: () => vehicle },
    doors: {}, state: {}, waypoint: point, hud: { toast: text => messages.push(text) },
  };
  town.atlas = new CityAtlas(town);
  const objective = () => TownLife.prototype.objective.call(town);
  assert.deepEqual(objective()?.route.at(-1), point);
  town.r.teeFavor = { active: true };
  assert.equal(objective(), null);
  assert.equal(town.waypoint, point);
  town.r.teeFavor.active = false;
  Object.assign(player, { x: point[0], z: point[1], mode: 'vehicle' });
  assert.equal(objective()?.title, 'Waypoint');
  vehicle.kind = 'car';
  assert.equal(objective(), null);
  assert.equal(town.waypoint, null);
  town.waypoint = point;
  player.mode = 'foot';
  assert.equal(objective(), null);
  assert.equal(town.waypoint, null);
  assert.deepEqual(messages, ['Waypoint reached', 'Waypoint reached']);
});

test('named parked cars in the south atlas preserve the First Tee Favor', () => {
  const coupe = city.course.parked.find(row => row[3] === 'coupe');
  assert.equal(parkedVehicleKind(coupe?.[3]), 'coupe');
  assert.equal(firstTeeRoute(city)?.loanerId, 'park:5');
});

test('North Washington crosswalks are draped onto the actual roadway', () => {
  const { group, dispose } = buildRoads(city, {});
  const markedRows = new Set();
  try {
    for (const { geometry: { attributes: { position, aStyle } } } of group.children) {
      for (let i = 0; i < position.count; i++) {
        if (aStyle.getX(i) !== 7) continue;
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
        assert.ok(x >= 139.4 && x <= 158.2);
        // The surface raster traces the pedestrian approaches as path through the road.
        const paving = city.surfaceAt(x, z);
        assert.ok(paving === SURFACE.ROAD || paving === SURFACE.PATH, `${x}, ${z}`);
        assert.ok(Math.abs(y - city.roadHeightAt(x, z, 550181764) - 0.102) < 0.001);
        markedRows.add(z);
      }
    }
    assert.equal(markedRows.size, 24); // two lines at each of six crossings; the stop bars are in street-lanes.test.mjs
  } finally {
    dispose();
  }
});

test('downtown extends continuous terrain and streets while preserving the existing two courses', () => {
  assert.equal(city.bounds.maxZ, 4304);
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

test('surveyed public venues have clear entrances and reachable public rooms', () => {
  for (const [name, fixtures] of [
    ['Livingston County Library', ['book shelving', 'curved circulation desk', 'computer carrels']],
    ['Cultural Corner Art Guild & Gallery', ['gallery print wall', 'art worktable']],
    ['Home of Sliced Bread Welcome Center', ['bread-slicer-exhibit', 'guide-rack', 'meeting table']],
    ['Murray’s Buffet & Grill', ['steam-table', 'pie-counter', 'dining-set']],
  ]) {
    const building = city.course.buildings.find(row => row.name === name && row.venue);
    assert.ok(building && canEnter(city, building), name);
    const approach = exteriorAccess(building, { blocked: (x, z) => city.buildingAt(x, z) !== null, waterAt: city.waterAt.bind(city) });
    assert.ok(approach && city.inBounds(approach[0], approach[1]), name);
    const plan = layoutFor(building, building.id);
    assert.ok(plan.rooms.length >= 2, name);
    assert.ok(!interiorEnv(plan).blocked(plan.entry[0], plan.entry[1], 0.3), name);
    for (const kind of fixtures) assert.ok(plan.props.some(prop => prop.kind === kind), name + ' has ' + kind);
    if (building.venue === 'buffet restaurant') {
      const interior = buildInterior(plan);
      const vertices = interior.getObjectByName('interior-lit').geometry.attributes.position.array;
      assert.ok(vertices.length > 3000 && vertices.every(Number.isFinite));
      disposeInterior(interior);
    }
    if (building.venue === 'welcome center') {
      assert.equal(plan.noWeapons, false); // weapons may be drawn in every interior but a school's (owner decision, Dec 2026)
      const [x, z] = building.door;
      assert.ok(worldEnv(city).floorAt(x, z) > city.terrainHeightAt(x, z) + .12);
      const interior = buildInterior(plan);
      assert.ok(interior.getObjectByName('interior-lit').geometry.attributes.position.count > 1000);
      disposeInterior(interior);
    }
    for (const lod of ['near', 'far']) {
      const mesh = new GeoBuffer();
      const result = buildBuilding(mesh, building, { lod, ground: city.heightAt.bind(city) });
      assert.deepEqual(result.warnings, [], name);
      if (building.venue === 'welcome center' && lod === 'near') {
        const [sign] = result.signs;
        assert.equal(sign.text, 'HOME OF SLICED BREAD');
        assert.ok(sign.painted && sign.corners[1][0] > sign.corners[0][0]);
      }
    }
  }
});

test('south Chillicothe joins the same road at the old edge and carries US 65 above the railway', () => {
  const roads = city.course.roads;
  const seam = 2080;
  const washington = roads.filter(r => r.id === 550181764 && r.pts.some(([, z]) => z === seam));
  assert.equal(washington.length, 2);
  assert.ok([washington[0].a, washington[0].b].some(id => id >= 0 && [washington[1].a, washington[1].b].includes(id)));
  for (let x = -900; x < 1400; x += 47) {
    assert.ok(Math.abs(city.terrainHeightAt(x, seam + .5) - city.terrainHeightAt(x, seam - .5)) < .9);
  }
  const navigation = new CityNavigation(roads);
  assert.ok(navigation.directions(150, 2060, [205, 2740])?.distance < 800);

  const [bridge] = city.course.drivableBridges;
  const [ax, az] = bridge.a, [bx, bz] = bridge.b;
  const x = (ax + bx) / 2, z = (az + bz) / 2;
  assert.ok(city.course.railway.some(line => line.pts.some(([u, v]) => Math.hypot(u - x, v - z) < 35)));
  assert.ok(Math.abs(city.heightAt(x, z) - 240.5) < .08);
  const terrain = city.terrainHeightAt(x, z);
  assert.ok(city.heightAt(x, z) - terrain > 5);
  assert.equal(worldEnv(city).floorAt(x, z, terrain), terrain);
  assert.equal(city.surfaceAt(x, z), SURFACE.ROAD);
  assert.ok(!worldEnv(city).blocked(x, z, .3));
  const normalLength = Math.hypot(bz - az, bx - ax);
  const wall = bridge.half - .17;
  const edge = [x - (bz - az) * wall / normalLength, z + (bx - ax) * wall / normalLength];
  assert.ok(city.bridgeGuardAt(...edge));
  assert.ok(!city.bridgeGuardAt(...edge, .3, city.terrainHeightAt(...edge)));

  const mesh = new GeoBuffer();
  planRailDistrict(city, ({ a, b, x, z, render }) => {
    if (Math.abs(x - 180) < 45 && Math.abs(z - 2489) < 42) render(mesh, a, b);
  });
  assert.ok(mesh.triangles > 100);
  assert.ok(mesh.pos.every(Number.isFinite));
});

test('a slow car climbs the north approach of the US 65 rail overpass', () => {
  const { a, b } = city.course.drivableBridges.find(bridge => bridge.road === 550181762);
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / length;
  const dz = (b[1] - a[1]) / length;
  const start = [a[0] - .8 * dx - 3 * dz, a[1] - .8 * dz + 3 * dx];
  const car = newVehicle('car', start, Math.atan2(dx, -dz));
  car.y = city.heightAt(...start);
  const distance = () => (car.x - start[0]) * dx + (car.z - start[1]) * dz;
  let steepest = 0;
  for (let i = 0; i < 600 && distance() < 28; i++) {
    const { hits } = vehicleStep(car, { throttle: .45 }, city, 1 / 60);
    steepest = Math.max(steepest, Math.abs(car.pitch));
    assert.equal(hits.length, 0);
  }
  assert.ok(distance() >= 28, 'a car can reach the deck from a slow start');
  assert.ok(steepest < 8 * Math.PI / 180, 'the road has a smooth transition onto the deck');
  assert.ok(car.y - city.terrainHeightAt(car.x, car.z) > 5, 'the car stays above the railway');
});

test('the US 65 rail bridge and its approaches meet without overlapping junction pavement', () => {
  const bridge = city.course.drivableBridges.find(bridge => bridge.road === 550181762);
  const { a, b } = bridge;
  const forward = new Vector3(b[0] - a[0], 0, b[1] - a[1]).normalize();
  const { group, dispose } = buildRoads(city, {});
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 1);
  try {
    for (const [end, direction] of [[a, 1], [b, -1]]) {
      for (const [distance, surface] of [[-.35, 0], [.35, 1]]) {
        for (const across of [-7, -3, 3, 7]) {
          const x = end[0] + forward.x * distance * direction - forward.z * across;
          const z = end[1] + forward.z * distance * direction + forward.x * across;
          const height = city.roadHeightAt(x, z, bridge.road);
          ray.ray.origin.set(x, height + .5, z);
          const faces = ray.intersectObjects(group.children);
          assert.ok(faces.length > 0, `road covers ${x}, ${z}`);
          for (const { face, point, object } of faces) {
            const { aStyle } = object.geometry.attributes;
            assert.equal(aStyle.getX(face.a), 0, 'junction pavement cannot cover the lane markings');
            assert.equal(aStyle.getZ(face.a), surface, 'asphalt ends where the concrete deck starts');
            assert.ok(Math.abs(point.y - height - .07) < .04, 'both ribbons follow the shared road grade');
          }
        }
      }
    }
  } finally {
    dispose();
  }
});

test('the closed Ryan Lane bridge detours to an open rail crossing', () => {
  const { roads, junctions, bounds } = city.course;
  const lanes = buildLanes(roads, junctions, bounds);
  assert.ok(!lanes.some(lane => lane.roadId === 18569634), 'the closed bridge has no traffic lanes');
  assert.ok(!city.course.drivableBridges.some(bridge => bridge.road === 18569634), 'Ryan Lane has no drivable deck');
  // The 27 December line survey shifts the east end south by .5175 m at x = 1149.7.
  for (const { side, access, x, z, connecting } of [
    { side: 'west', access: 18569284, x: 1108.8, z: 2963.7, connecting: 18570535 }, // Industrial Road
    { side: 'east', access: 315253669, x: 1149.7, z: 2964.0175, connecting: 550185228 }, // South Mitchell Avenue
  ]) {
    const segment = roads.findIndex(road => road.id === access && (road.pts[0][0] === x || road.pts.at(-1)[0] === x));
    assert.ok(segment >= 0, `missing ${side} Ryan Lane approach`);
    const { pts } = roads[segment];
    const atStart = pts[0][0] === x;
    assert.ok(Math.abs(pts.at(atStart ? 0 : -1)[1] - z) < 1e-6, `${side} approach ends on its surveyed line`);
    const local = lanes.filter(lane => lane.segment === segment);
    assert.equal(local.length, 2, `two local lanes on the ${side} approach`);
    assert.ok(local.every(lane => lane.roadId === access), `both lanes belong to the ${side} approach`);
    const toward = local.find(lane => lane.dir === (atStart ? -1 : 1));
    const away = local.find(lane => lane.dir === (atStart ? 1 : -1));
    assert.ok(toward && away, `traffic runs both ways on the ${side} approach`);
    assert.ok(lanes.some(lane => lane.roadId === connecting && lane.next.includes(toward.id)), `traffic can enter from the ${side}`);
    assert.deepEqual(toward.next, [away.id], `traffic must turn back at the ${side} end of the closure`);
    assert.ok(away.next.some(id => lanes[id].roadId === connecting), `traffic can return to the ${side}`);
  }
  const navigation = new CityNavigation(roads);
  const west = [1106, 2963.7], east = [1151, 2963.5];
  for (const [start, end] of [[west, east], [east, west]]) {
    const detour = navigation.between(start, end);
    assert.ok(detour?.distance > 2000 && detour.distance < 2700);
    assert.ok(detour.street.some(([, z]) => z > 3700), 'directions use the open crossing south of Ryan Lane');
    const rail = city.course.railway.find(line => line.id === 116656860);
    assert.ok(rail?.bridge && rail.pts.every(([, z]) => z > 3700));
    const [c, d] = rail.pts;
    const side = ([x, z], [u, v], [px, pz]) => (u - x) * (pz - z) - (v - z) * (px - x);
    assert.ok(detour.streetNames.some((name, i) => {
      if (name !== 'US 36 Business') return false;
      const a = detour.street[i], b = detour.street[i + 1];
      return (b[0] - a[0]) * (end[0] - start[0]) > 0
        && side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
    }), 'the loaded street route passes beneath the US 36 Business rail bridge');
  }
});

test('the US 36 and US 65 interchange connects four ramps with independent road elevations', () => {
  const { roads, junctions, bounds } = city.course;
  const seam = roads.filter(r => r.id === 550181761 && r.pts.some(([, z]) => z === 3072));
  assert.equal(seam.length, 2);
  assert.ok([seam[0].a, seam[0].b].some(j => j >= 0 && [seam[1].a, seam[1].b].includes(j)));
  const lanes = buildLanes(roads, junctions, bounds);
  for (const id of [18568302, 18568406, 407549552, 407549556]) {
    const lane = lanes.find(l => l.roadId === id);
    assert.ok(lane?.next.length > 0, 'outgoing connections for ramp ' + id);
    assert.ok(lanes.some(l => l.next.includes(lane.id)), 'incoming connections for ramp ' + id);
  }
  const lower = 116656782;
  const x = 213.9, z = 3999.8;
  const native = city.terrainHeightAt(x, z);
  const upper = city.roadHeightAt(x, z, 550179268);
  assert.ok(upper - native > 4.3);
  assert.equal(city.roadHeightAt(x, z, lower), native);
  assert.equal(city.heightAt(x, z, native), native);
  assert.equal(city.heightAt(x, z, upper), upper);
  assert.ok(!city.bridgeSolidAt(x, native + 2, z));
  assert.ok(city.bridgeSolidAt(x, upper - .4, z));
  assert.ok(city.bridgeCeilingAt(x, z, native + 2) > native + 3.1);
  assert.ok(city.normalAt(x - 4, z, .75, native)[1] > .96, 'lower highway contact shadows follow the ground');
  assert.equal(city.surfaceAt(x, z), SURFACE.ROAD);
  assert.ok(city.course.roadGuides.length >= 4);

  const west = [161, 3999.8];
  const car = newVehicle('car', west, Math.PI / 2);
  car.y = city.roadHeightAt(...west, lower);
  car.speed = 16;
  const bridgeCar = newVehicle('car', [x, z], Math.PI);
  bridgeCar.y = upper;
  const before = car.health;
  for (let i = 0; i < 270; i++) {
    const result = vehicleStep(car, { throttle: .45 }, city, 1 / 60, { others: [bridgeCar] });
    assert.ok(result.hits.length === 0, JSON.stringify(result.hits));
    assert.ok(car.y < 215, 'lower road vehicle jumped to the upper deck');
    assert.ok(!overlaps(car, bridgeCar));
  }
  assert.ok(car.x > x + 5);
  assert.equal(car.health, before);
  assert.ok(Math.abs(car.y - city.terrainHeightAt(car.x, car.z)) < .05);
});
