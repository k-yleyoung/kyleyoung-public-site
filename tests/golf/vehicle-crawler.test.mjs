import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SURFACE } from '../../public/golf/js/config.js';
import { PIONEER, CRAWLER_DEMO_ID, VEHICLES, newVehicle, vehicleStep, vehicleTrim } from '../../public/golf/js/vehicle.js';
import { VehicleViews } from '../../public/golf/js/vehicles-view.js';
import { garageStudio } from '../../public/golf/js/garage-model.js';
import { DEALER_CATALOG, DEMO_ID, emptyTown, townAction, readTown } from '../../public/golf/js/town-progress.js';
import { TownLife } from '../../public/golf/js/town-life.js';
import { Roam } from '../../public/golf/js/roam.js';
import { paintedWorld, building, rect } from './vehicle-helpers.mjs';

const crawler = () => newVehicle(PIONEER.kind,[0,0],0,{id:CRAWLER_DEMO_ID,colour:PIONEER.colour});
function run(v,world,input,seconds,options={}) {
  for (let i=0;i<seconds*60;i++) vehicleStep(v,input,world,1/60,options);
  return v;
}

test('the Pioneer counter-rotates its tracks from rest, holds the parking brake and respects walls', () => {
  const road = paintedWorld({});
  const v = run(crawler(),road,{steer:1},1);
  assert.ok(v.heading > 1 && v.heading < 1.56);
  assert.equal(v.speed,0);
  assert.equal(Math.hypot(v.x,v.z),0);
  const start = v.heading;
  run(v,road,{steer:-1,handbrake:true,throttle:1},1);
  assert.equal(v.heading,start);
  assert.equal(v.speed,0);
  assert.equal(v.launchCharge,0);
  assert.equal(v.rearLock,0);
  const ordinary = run(newVehicle('suv',[0,0]),road,{steer:1},1);
  assert.equal(ordinary.heading,0);
  assert.equal(ordinary.trackYaw,undefined);
  const beside = paintedWorld({buildings:[building(rect(1.4,-8,6,8))]});
  const blocked = run(crawler(),beside,{steer:1},1);
  // Side contact may push the carrier away. The outer corner must
  // remain on this side of the wall, even during the slide.
  const body = VEHICLES.suv;
  const extent = Math.sin(blocked.heading)*body.length/2 + Math.cos(blocked.heading)*body.width/2;
  assert.ok(blocked.heading < .6 && blocked.heading > 0);
  assert.ok(blocked.x+extent < 1.40001);
  assert.ok(!blocked.wrecked);
  const stopped = run(Object.assign(crawler(),{wrecked:true}),road,{steer:-1},1);
  assert.equal(stopped.heading,0);
});

test('pavement speed is limited while the crawler holds a steady pace over grass and snow', () => {
  const road = paintedWorld({}), grass = paintedWorld({base:SURFACE.ROUGH});
  const input = {throttle:1};
  const v = run(crawler(),road,input,6);
  assert.ok(v.speed > 17 && v.speed <= PIONEER.handling.topSpeed);
  run(v,road,{steer:1,throttle:1},.6);
  assert.ok(v.heading > 0 && v.heading < .38);
  assert.ok(run(crawler(),grass,input,6).speed > 15);
  assert.ok(run(crawler(),grass,input,6,{snow:1}).speed > 9);
  assert.ok(run(crawler(),road,{throttle:-1},3).speed < -6);
});

test('both demonstrators are loaners, while a paid Crawler keeps its trim and color after checkout', () => {
  const stub = {stolen:new Set(), systems:{peds:{peds:[]},police:{units:[]}}, player:{x:0,z:0}};
  for (const vehicleId of [DEMO_ID,CRAWLER_DEMO_ID,'park:42']) Roam.prototype.reportTheft.call(stub,{vehicleId});
  assert.deepEqual([...stub.stolen],['park:42']);
  const state=emptyTown();
  const buy={type:'buy-car',kind:'crawler',slot:0};
  const price=DEALER_CATALOG.crawler.price;
  assert.equal(townAction(state,price-1,buy).status,'insufficient');
  assert.equal(townAction(state,price,buy).delta,-price);
  townAction(state,25,{type:'paint',slot:0,id:state.bays[0].id,paint:'Pine green'});
  const saved=readTown(JSON.parse(JSON.stringify(state))).bays[0];
  assert.equal(vehicleTrim(saved.kind,saved.id),PIONEER);
  assert.equal(vehicleTrim('car',saved.id),null);
  const v=newVehicle(saved.kind,[0,0],0,{id:'garage:p2:0'});
  TownLife.prototype.applyCar(v,saved);
  assert.equal(v.colour,0x3a7260);
  assert.ok(run(v,paintedWorld({}),{steer:-1},1).heading < -1);
  const studio=garageStudio(saved);
  const names = studio.scene.children[0].children.map(b=>b.name);
  assert.deepEqual(names,['crawler-belts','crawler-rollers']);
  studio.dispose();
});

test('near track animation measures actual travel and pivot, reuses batches and falls back at distance', () => {
  const views=new VehicleViews(VEHICLES,{max:4});
  const v=crawler(), origin={x:0,y:1.5,z:-5};
  function draw(eye=origin) {
    views.begin(eye);
    views.add(v);
    views.end(views.time+.05);
  }
  try {
    draw();
    const tracks=views.tracks, state=views.spins.get(v.id);
    assert.equal(tracks.pad.count,112);
    assert.equal(tracks.roller.count,14);
    assert.equal(views.wheels.count,0);
    assert.equal(views.kinds.crawler.close.count,1);
    const before = new THREE.Matrix4(), after = new THREE.Matrix4();
    tracks.pad.getMatrixAt(0,before);
    v.heading=.4;
    draw();
    assert.ok(state.leftRun>0 && state.rightRun===-state.leftRun);
    tracks.pad.getMatrixAt(0,after);
    assert.ok(!before.equals(after));
    v.x+=Math.sin(v.heading); v.z-=Math.cos(v.heading);
    draw();
    assert.ok(Math.abs(state.leftRun+state.rightRun-2)<1e-6);
    assert.ok(tracks.meshes.every(m=>m.isInstancedMesh && m.instanceMatrix.array.every(Number.isFinite)));
    let triangles=0;
    for (const mesh of [...tracks.meshes,views.kinds.crawler.close]) {
      const a=mesh.geometry.attributes;
      assert.ok(a.position.array.every(Number.isFinite) && a.normal.array.every(Number.isFinite));
      triangles+=a.position.count/3*mesh.count;
    }
    assert.ok(triangles<18000);
    draw({x:0,y:2,z:90});
    assert.ok(tracks.meshes.every(m=>m.count===0));
    assert.equal(views.kinds.crawler.mesh.count,1);
    assert.ok(views.kinds.crawler.mesh.geometry.attributes.position.count/3<800);
    draw();
    assert.equal(views.tracks,tracks);
  } finally {views.dispose();}
});
