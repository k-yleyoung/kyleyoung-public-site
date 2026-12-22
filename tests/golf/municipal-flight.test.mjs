import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DEALER_CATALOG, emptyTown, readTown, townAction } from '../../public/golf/js/town-progress.js';
import { VEHICLES, vehicleTrim, vehicleStep, newVehicle } from '../../public/golf/js/vehicle.js';
import { VehicleViews } from '../../public/golf/js/vehicles-view.js';
import { garageStudio } from '../../public/golf/js/garage-model.js';
import { TownLife } from '../../public/golf/js/town-life.js';
import { FLIGHT_SECONDS, buildFlyover, flyoverPose, airlinerGeometry } from '../../public/golf/js/municipal-flight.js';
import { buildLakeBoats, MOORINGS } from '../../public/golf/js/lake-boats.js';
import { paintedWorld } from './vehicle-helpers.mjs';

test('dealer special order saves, repaints, drives and renders with its own shell on the existing coupe network seat', () => {
  const town = emptyTown(), price = DEALER_CATALOG.vesper.price;
  const order = { type: 'buy-car', kind: 'vesper', slot: 2 };
  assert.equal(townAction(town, price-1, order).status, 'insufficient');
  assert.equal(townAction(town, price, order).delta, -price);
  assert.equal(townAction(town, price, order).delta, 0);
  townAction(town, 25, { type: 'paint', slot: 2, id: town.bays[2].id, paint: 'Pearl' });
  const saved = readTown(JSON.parse(JSON.stringify(town))).bays[2];
  assert.equal(saved.kind, 'coupe');
  assert.equal(saved.colour, 0xe7e4d6);
  assert.equal(vehicleTrim(saved.kind, saved.id)?.model, 'vesper');
  assert.equal(vehicleTrim('car', saved.id), null);
  const v = newVehicle('coupe', [0,0], 0, {id: 'garage:p1:2'});
  TownLife.prototype.applyCar(v, saved);
  const stock = newVehicle('coupe', [0,0]);
  const world = paintedWorld({});
  for (const car of [v,stock]) for (let i=0;i<120;i++) vehicleStep(car,{throttle:1},world,1/60);
  assert.ok(v.speed > stock.speed && v.speed < 1.2*stock.speed);
  const views = new VehicleViews(VEHICLES, {max: 4});
  views.begin({ x: 0, y: 1, z: 0 }); // close by, at the detail the studio shows
  views.add(v);
  views.add(stock);
  views.end(0);
  assert.equal(views.kinds.coupe.close.count, 1);
  assert.equal(views.kinds.vesper.close.count, 1);
  const body = views.kinds.vesper.close.geometry;
  assert.ok(body.attributes.position.count < 3000*3);
  const studio = garageStudio(saved);
  assert.equal(studio.scene.children[0].geometry.attributes.position.count,body.attributes.position.count);
  studio.dispose();
  views.dispose();
});

test('visitor flight closes continuously, faces its velocity and stays above the playable ceiling', () => {
  const jet = buildFlyover();
  const start = jet.position.clone();
  assert.ok(jet.geometry.attributes.position.count < 2500*3);
  const facing = new THREE.Vector3();
  for (let i=0; i<FLIGHT_SECONDS*4; i++) {
    const p = jet.position.clone();
    facing.set(0,0,-1).applyQuaternion(jet.quaternion);
    flyoverPose(jet,(i+1)/4);
    assert.ok(jet.position.y > 550);
    assert.ok(jet.position.clone().sub(p).normalize().dot(facing)>.999);
    assert.ok(jet.position.distanceTo(p)<25);
  }
  assert.ok(jet.position.distanceTo(start)<.0001);
  const parked = airlinerGeometry(true);
  assert.ok(Math.abs(parked.boundingBox.min.y)<.03);
  assert.ok(parked.boundingBox.max.x>32 && parked.boundingBox.min.x < -32);
  parked.dispose();
  jet.geometry.dispose();
  jet.material.dispose();
});

test('only wet moorings get a skiff and wave motion stays bounded', () => {
  const waterAt = (x,z) => Math.hypot(x-MOORINGS[0].x,z-MOORINGS[0].z)<4 ? {kind:'lake',depth:1,level:7} : null;
  const boats = buildLakeBoats({waterAt});
  assert.equal(boats.group.children.length,1);
  const boat = boats.group.children[0];
  for (let t=0;t<120;t+=.25) {
    boats.update(t);
    assert.ok(Math.abs(boat.position.y-7)<.03);
  }
  boat.geometry.dispose();
  boats.dispose();
});
