import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { VEHICLES, PARKED_TRIMS, newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { avatarStep, newAvatar } from '../../public/golf/js/avatar.js';
import { TownLife } from '../../public/golf/js/town-life.js';
import { carName } from '../../public/golf/js/town-workshop.js';
import { emptyTown, readTown, ROAD_CARS, townAction } from '../../public/golf/js/town-progress.js';
import { VehicleViews, vehicleGeometry } from '../../public/golf/js/vehicles-view.js';
import { VEHICLE_TRIM } from '../../public/golf/js/vehicle-paint.js';
import { garageStudio } from '../../public/golf/js/garage-model.js';
import { paintedWorld, rect, building } from './vehicle-helpers.mjs';

test('special road cars retain handling, livery and paint through storage, reload and checkout', () => {
  const world = paintedWorld({});
  const views = new VehicleViews(VEHICLES, { max: 4 });
  for (const [id, trim] of Object.entries(PARKED_TRIMS)) {
    const { kind, colour } = trim;
    const state = emptyTown();
    townAction(state, 0, { type: 'store', slot: 1, car: { id, kind, colour, condition: 94 } });
    townAction(state, 100, { type: 'paint', slot: 1, id, paint: 'Pearl' });
    const saved = readTown(JSON.parse(JSON.stringify(state))).bays[1];
    assert.equal(carName(saved), trim.name);
    const returned = newVehicle(kind, [0,0], 0, { id: 'garage:p2:1' });
    TownLife.prototype.applyCar(returned, saved);
    assert.equal(returned.id, 'garage:p2:1');
    assert.equal(returned.colour, 0xe7e4d6);
    assert.equal(carName(returned), trim.name);
    const original = newVehicle(kind, [0,0], 0, { id });
    for (const v of [returned, original]) for (let i = 0; i < 60; i++) vehicleStep(v, { throttle: 1 }, world, 1/60);
    assert.equal(returned.speed, original.speed);
    views.begin();
    views.add(returned);
    views.end(0);
    assert.equal(views.kinds[kind].mesh.geometry.getAttribute('aVehicleState').array[1], VEHICLE_TRIM);
  }
  views.dispose();
});

test('each bay model fits all three camera angles and releases shared wheels once', () => {
  const p = new THREE.Vector3();
  for (const kind of ROAD_CARS) for (const angle of [0,1,2]) {
    const { scene, camera, dispose } = garageStudio({ kind, colour: 0xb34422 }, angle);
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    const body = scene.children[0];
    let releases = 0;
    const bike = !!VEHICLES[kind].bike;
    assert.equal(body.children.length, bike ? 2 : 4, kind); // four wheels, or a bike's front and back wheel
    body.children[0].geometry.addEventListener('dispose', () => releases++);
    body.traverse(mesh => {
      const points = mesh.geometry.getAttribute('position');
      for (let i = 0; i < points.count; i++) {
        p.fromBufferAttribute(points,i).applyMatrix4(mesh.matrixWorld).project(camera);
        assert.ok(Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && Math.abs(p.z) <= 1, kind + ' angle ' + angle);
      }
    });
    dispose();
    assert.equal(releases, 1);
  }
});

test('sport headlights and tail lights share the chassis batch and GT detail stays bounded', () => {
  for (const kind of ['coupe', 'rally', 'roadster']) {
    const body = vehicleGeometry(kind, VEHICLES);
    const finish = body.getAttribute('aFinish').array;
    assert.ok(finish.filter(f => f === 4).length >= 12);
    assert.equal(finish.filter(f => f === 5).length, 12);
    if (kind === 'coupe') assert.ok(body.getAttribute('position').count <= 650 * 3);
    body.dispose();
  }
});

test('town-speed collisions preserve a car and a yielding vehicle shares the impulse', () => {
  const road = paintedWorld({});
  const wall = paintedWorld({ buildings: [building(rect(-8,-11,8,-8), 6, 'wall')] });
  const impact = (world, others) => {
    const v = newVehicle('car', [0,0], 0, { id: 'me' });
    v.speed = 10;
    for (let i=0;i<60;i++) {
      const {hits} = vehicleStep(v, {throttle: .25}, world, 1/60, {others});
      if (hits.length) return v.health;
    }
    assert.fail('No impact detected');
  };
  const rigid = impact(wall, []);
  assert.ok(rigid > 85 && rigid < 100);

  const other = newVehicle('car', [0,-10.3], 0, { id: 'them' });
  other.y = road.heightAt(other.x, other.z);
  const yielding = impact(road, [other]);
  assert.ok(yielding > 95 && yielding < 100);
  assert.equal(yielding, other.health);
});

test('brisk walking travels 24 m in ten seconds and respects the original sprint speed', () => {
  const env = { floorAt: () => 0, waterAt: () => null, inBounds: () => true, blocked: () => false };
  const a = newAvatar([0,0],0,env);
  for (let i=0;i<600;i++) avatarStep(a, { move:[0,-1] }, env, 1/60);
  assert.ok(-a.z > 24 && -a.z < 25);
  assert.equal(a.anim,'walk');
  avatarStep(a, {move:[0,-1], run:true}, env, .5);
  assert.equal(a.anim,'run');
  assert.equal(-a.vz,5.6);
});
