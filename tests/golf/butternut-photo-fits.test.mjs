import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import { BUTTERNUT_AVENUE_ID, BUTTERNUT_GARAGE_ID } from '../../public/golf/js/butternut-photo-fits.js';
import { buildButternutDetail } from '../../public/golf/js/butternut-streetscape.js';
import { CityNavigation } from '../../public/golf/js/city-navigation.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { OUTER_EAST } from '../../public/golf/js/outer-east-area.js';
import { OUTER_SOUTH } from '../../public/golf/js/outer-south-area.js';
import { OUTER_WEST } from '../../public/golf/js/outer-west-area.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { WEST_CHILLICOTHE } from '../../public/golf/js/west-area.js';
import { loadWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async path => new Response(await readFile(new URL(path.slice(3), data)));
const [world, original] = await Promise.all([
  loadWorld('/d/', null, fromMap, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE,
    NORTH_CHILLICOTHE, OUTER_WEST, OUTER_SOUTH, OUTER_EAST),
  fromMap('/d/' + OUTER_EAST).then(response => response.json()),
]);
const ground = (x, z) => world.terrainHeightAt(x, z);
const photo = [2818.734, 3502.794];

test('Butternut Avenue drives continuously into the original Shagbark junction', () => {
  const road = world.course.roads.find(row => row.id === BUTTERNUT_AVENUE_ID);
  assert.ok(road, 'the narrow photographed lane must be routable');
  assert.equal(road.width, 4.7);
  assert.equal(road.markings, 'none');
  assert.equal(road.sidewalk, 'none');
  assert.equal(road.kerb, 'none');
  assert.deepEqual(world.course.junctions[road.a], [2814.10, 3455.14]);
  assert.ok(world.course.roads.some(row => row.name === 'Shagbark Drive' && [row.a, row.b].includes(road.a)));
  assert.deepEqual(world.course.junctions[road.b], road.pts.at(-1));
  assert.equal(world.surfaceAt(...photo), SURFACE.ROAD);
  for (let i = 1; i < road.pts.length; i++) {
    const [ax, az] = road.pts[i - 1], [bx, bz] = road.pts[i];
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
    let last = ground(ax, az);
    for (let j = 1; j <= steps; j++) {
      const x = ax + (bx - ax) * j / steps, z = az + (bz - az) * j / steps;
      assert.equal(world.surfaceAt(x, z), SURFACE.ROAD, `${x}, ${z}`);
      const elevation = ground(x, z);
      assert.ok(Math.abs(elevation - last) < .23, 'the grade must drape continuously');
      last = elevation;
    }
  }

  const nav = new CityNavigation(world.course.roads);
  const shagbark = [2790.82, 3453.12];
  for (const ends of [[shagbark, photo], [photo, shagbark]]) {
    const route = nav.between(...ends);
    assert.ok(route.street.some(([x, z]) => x === 2814.10 && z === 3455.14));
    assert.ok(route.streetNames.includes('Butternut Avenue'));
    assert.ok(route.distance < 75);
  }
  assert.equal(world.streetSurfaceAt(2823.2, 3499.33), SURFACE.PATH);
  assert.equal(world.streetSurfaceAt(2828.2, 3498.74), SURFACE.PATH);
  assert.equal(world.surfaceAt(2814.63, 3504.25), SURFACE.ROUGH);
  const car = newVehicle('car', [2818.30, 3496.60], Math.atan2(.196, -1));
  for (let i = 0; i < 420 && car.z < 3514; i++) {
    vehicleStep(car, { throttle: .44 }, world, 1 / 60);
    assert.equal(world.streetSurfaceAt(car.x, car.z), SURFACE.ROAD);
  }
  assert.ok(car.z >= 3514, 'a stock car can drive past the garage and parked coach');
});

test('Butternut fitted roofs and fixtures preserve their surveyed envelope and the travel lane', () => {
  for (const [id, peak] of [[BUTTERNUT_GARAGE_ID, 231.723], [2448182420, 227.994]]) {
    const parcel = world.course.buildings.find(row => row.id === id);
    assert.deepEqual(parcel.poly, original.buildings.find(row => row.id === id).poly);
    for (const lod of ['near', 'far']) {
      const buffer = new GeoBuffer();
      const mesh = buildBuilding(buffer, parcel, { ground, lod });
      assert.ok(mesh.triangles > 0);
      assert.deepEqual(mesh.warnings, []);
      assert.ok(buffer.pos.every(Number.isFinite));
      const top = Math.max(...buffer.pos.filter((_value, index) => index % 3 === 1));
      assert.ok(Math.abs(top - peak) < .06);
    }
  }
  const centre = [2836.12, 3497.30];
  assert.equal(world.buildingAt(...centre)?.id, BUTTERNUT_GARAGE_ID);
  assert.equal(world.buildingAt(...photo), null);
  const road = world.course.roads.find(row => row.id === BUTTERNUT_AVENUE_ID);
  const items = planStreets(world, () => 'map').get('map').filter(item => item.type === 'butternut-detail');
  assert.deepEqual(items.map(item => item.kind), ['garden', 'wire-fence', 'bare-tree', 'parked-motorhome']);
  for (const item of items) {
    const buffer = new GeoBuffer();
    buildButternutDetail(buffer, world, item);
    assert.ok(buffer.triangles > 25, item.kind);
    assert.ok(buffer.pos.every(Number.isFinite));
    if (item.kind !== 'parked-motorhome') continue;
    for (let i = 0; i < buffer.pos.length; i += 3) {
      const [x, , z] = buffer.pos.slice(i, i + 3);
      for (let j = 1; j < road.pts.length; j++) {
        const [ax, az] = road.pts[j - 1], [bx, bz] = road.pts[j];
        const dx = bx - ax, dz = bz - az;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
        assert.ok(Math.hypot(x - ax - dx * t, z - az - dz * t) > road.width / 2, 'motorhome stays on the shoulder');
      }
    }
  }
  for (const [x, z] of [[2829.32, 3506.91], [2835.94, 3481.75], [2803.29, 3496.43], [2798.88, 3528.32]]) {
    assert.ok(world.course.treeCrownProfiles.some(row => row[0] === x && row[1] === z));
    assert.equal(world.buildingAt(x, z), null);
    assert.notEqual(world.surfaceAt(x, z), SURFACE.ROAD);
  }
});

test('open garage doors reveal their measured recesses while the pier and collision stay solid', () => {
  const parcel = world.course.buildings.find(row => row.id === BUTTERNUT_GARAGE_ID);
  const closed = {
    ...parcel, fit: {
      ...parcel.fit,
      features: parcel.fit.features.map(({ openDepth, ...feature }) => feature),
    },
  };
  const buildingMesh = (shape, lod = 'near') => {
    const buffer = new GeoBuffer();
    const geometry = buildBuilding(buffer, shape, { lod, ground });
    assert.deepEqual(geometry.warnings, []);
    return new THREE.Mesh(buffer.toGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  };
  const openMesh = buildingMesh(parcel);
  const closedMesh = buildingMesh(closed);
  const strike = (mesh, z, y = 226.55) => new THREE.Raycaster(
    new THREE.Vector3(2826, y, z), new THREE.Vector3(1, 0, 0),
  ).intersectObject(mesh)[0]?.point.x;
  for (const z of [3497.20, 3500.55]) {
    const back = strike(openMesh, z), panel = strike(closedMesh, z);
    assert.ok(back > 2835.1 && back < 2835.75, `the ray should reach the real recess at ${z}: ${back}`);
    assert.ok(panel > 2831.02 && panel < 2831.42, `the original door stays at the façade at ${z}`);
    assert.equal(world.buildingAt(2832.0, z)?.id, BUTTERNUT_GARAGE_ID, 'room collision remains the registered hull');
  }
  assert.ok(strike(openMesh, 3498.87) < 2831.4, 'the centre pier stays solid');
  assert.ok(strike(openMesh, 3497.20, 227.92) < 2831.4, 'the header stays solid');

  const openFar = buildingMesh(parcel, 'far'), closedFar = buildingMesh(closed, 'far');
  assert.deepEqual(openFar.geometry.attributes.position.array, closedFar.geometry.attributes.position.array);
  for (const mesh of [openMesh, closedMesh, openFar, closedFar]) {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
});
