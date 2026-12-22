import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { pickInteraction } from '../../public/golf/js/roam-core.js';
import { BANK, BEACH, LAKE, CREEK, creekWorld, launch, cruise, navigable } from '../../public/golf/js/lake-route.js';
import { LakeTrip } from '../../public/golf/js/lake-trip.js';

const root=new URL('../../public/golf/data2/',import.meta.url);
const city=await loadCityWorld(root.href,null,async url=>new Response(readFileSync(new URL(url))));
const lakeLevel=city.waterAt(...LAKE.start).level;

test('dry launch, raised pedestrian dock and clear landing agree with the actual city tiles',()=>{
  const env=worldEnv(city),scene=new THREE.Scene(),town={state:{}},player={mode:'foot',x:BANK[0],z:BANK[1]};
  const trip=new LakeTrip({world:city,scene,town,player,env});
  assert.equal(trip.available,true);
  for(const [x,z] of [BANK,BEACH]) {
    assert.equal(env.waterAt(x,z),null);
    assert.equal(env.blocked(x,z,.45),false);
  }
  const target=pickInteraction(player,[trip.candidate(player)]);
  assert.equal(target.prompt,'Board the runabout');
  assert.equal(env.waterAt(828,31),null);
  assert.ok(env.floorAt(828,31)>lakeLevel);
  assert.ok(city.waterAt(828,31));
  assert.ok(env.waterAt(831,31));
  assert.equal(navigable(city,lakeLevel,828,31,0),false);
  town.state.active={id:'bus'};
  assert.equal(trip.candidate(player),null);
  scene.traverse(o=>{
    if(o.geometry) {
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
      o.geometry.dispose();
      o.material.dispose();
    }
  });
});

for(const route of [LAKE,CREEK]) test(route.label+' can be completed using steering and power only',()=>{
  const b=launch(route);
  const world=route===LAKE?city:creekWorld(),level=route===LAKE?lakeLevel:0;
  assert.equal(city.inBounds(b.x,b.z),route===LAKE);
  for(let j=0;j<4200 && !b.finished;j++) {
    const [x,z]=route.gates[b.next],angle=Math.atan2(x-b.x,b.z-z)-b.heading;
    const steer=1.65*Math.atan2(Math.sin(angle),Math.cos(angle));
    cruise(b,1/30,{forward:1,strafe:Math.max(-1,Math.min(1,steer))},route,world,level);
    assert.ok(navigable(world,level,b.x,b.z,b.heading));
    assert.equal(b.warning,0);
  }
  assert.equal(b.next,route.gates.length);
  assert.ok(b.elapsed>35 && b.elapsed<115);
  const time=b.elapsed;
  cruise(b,.05,{brake:1},route,world,level);
  assert.equal(b.elapsed,time);
});

test('a long frame cannot carry the bow through a bank and reverse frees the stern',()=>{
  const b=launch(LAKE);
  b.heading=Math.PI;
  b.speed=10;
  for(let j=0;j<20;j++) cruise(b,.28,{throttle:1},LAKE,city,lakeLevel);
  assert.ok(b.warning>0);
  const stop=b.z;
  assert.ok(stop<39);
  for(let j=0;j<20;j++) cruise(b,.17,{brake:1},LAKE,city,lakeLevel);
  assert.ok(b.z<stop-2);
  assert.ok(navigable(city,lakeLevel,b.x,b.z,b.heading));
});

test('Esc on the water pauses and keeps the outing; E still goes ashore',()=>{
  // Esc used to end the run ("Back at Waters Edge") and put the player back on the dock.
  const calls={paused:[],ended:0};
  const trip=Object.create(LakeTrip.prototype);
  const state=launch(LAKE);
  Object.assign(trip,{active:true,state,route:LAKE,world:{waterAt:()=>200,heightAt:()=>190},level:200,
    r:{hud:{overlayOpen:false},socialOpen:false,player:{mode:'foot'},systems:{update(){},authority:'host'},systemsContext:()=>({}),
      setPaused:(on)=>calls.paused.push(on)}});
  trip.end=()=>{calls.ended++;trip.active=false;};
  const before=JSON.stringify(state);
  trip.step(1/60,{pause:true});
  assert.deepEqual(calls.paused,[true],'the City menu opens');
  assert.equal(calls.ended,0,'the outing is not ended');
  assert.equal(JSON.stringify(state),before,'the runabout waits where it is, the clock stopped');
  trip.step(1/60,{interact:true});
  assert.equal(calls.ended,1,'E goes ashore');
});
