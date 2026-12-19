import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { readTown } from '../../public/golf/js/town-progress.js';
import { doorPosition, vehicleStep, VEHICLES } from '../../public/golf/js/vehicle.js';
import { RoamNet, NET, packEnt, unpackEnt } from '../../public/golf/js/roam-net.js';
import { drivewayParking } from '../../public/golf/js/driveway-parking.js';

const root=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(root.href,null,async url=>new Response(readFileSync(new URL(url))));
const env=worldEnv(world);
const original=structuredClone(world.course.parked);
const stock=drivewayParking(world,env);

test('residential fleet is deterministic, address based and leaves existing lots unchanged',()=>{
  assert.ok(stock.length>=80 && stock.length<=132);
  assert.deepEqual(original,world.course.parked);
  assert.deepEqual(drivewayParking(world,env),stock);
  assert.equal(new Set(stock.map(v=>v.id)).size,stock.length);
  assert.ok(new Set(stock.map(v=>v.kind)).size>=5);
  for(const v of stock) {
    const number=Number(v.id.slice(5));
    assert.ok(number>=1000000 && number<1e9);
    assert.equal(readTown({bays:[v]}).bays[0]?.id,v.id);
    assert.ok(stock.every(u=>u===v||Math.hypot(u.x-v.x,u.z-v.z)>=35));
    assert.ok(original.every(([x,z])=>Math.hypot(x-v.x,z-v.z)>=8));
    assert.ok(world.course.thirdStreetParking.every(([,x,z])=>Math.hypot(x-v.x,z-v.z)>=8),v.id);
  }
  assert.deepEqual(drivewayParking({course:{}},env),[]);
});

test('a driver can stand outside every car, start it and move toward the curb without hitting scenery',()=>{
  for(const v of structuredClone(stock)) {
    const home=world.course.buildings.find(b=>b.id===Number(v.id.slice(5))-1000000);
    assert.equal(home.kind,'house');
    const [x,z]=doorPosition(v,'left');
    assert.equal(env.blocked(x,z,.55),false,v.id);
    assert.equal(env.waterAt(x,z),null,v.id);
    assert.equal(world.streetSurfaceAt(v.x,v.z),SURFACE.PATH,v.id);
    const origin=[v.x,v.z];
    assert.deepEqual(vehicleStep(v,{},world,1/60).hits,[],v.id);
    assert.ok(Math.abs(v.speed)<.05 && Math.abs(v.lat)<.05 && !v.wrecked,v.id);
    assert.ok(Math.hypot(v.x-origin[0],v.z-origin[1])<.001,v.id);
    const [px,pz]=(home.driveways?.[0]??home.driveway).path[0];
    const throttle=Math.sign((px-v.x)*Math.sin(v.heading)-(pz-v.z)*Math.cos(v.heading));
    for(let n=0;n<14;n++) assert.deepEqual(vehicleStep(v,{throttle},world,.1).hits,[],v.id);
    assert.ok(Math.hypot(v.x-origin[0],v.z-origin[1])>1.2,v.id);
    assert.equal(v.health,VEHICLES[v.kind].health);
  }
});

test('only moved cars cost snapshot slots and each ID survives the network bounds checks',()=>{
  const snapshot=cars=>RoamNet.prototype.movedList.call({roam:{vehicles:new Map(cars.map(v=>[v.id,v]))}});
  assert.deepEqual(snapshot(stock),[]);
  const cars=stock.map(v=>({...v,y:world.heightAt(v.x,v.z),moved:true}));
  assert.equal(snapshot(cars).length,NET.caps.mv);
  for(let j=0;j<cars.length;j+=NET.caps.mv) {
    const batch=cars.slice(j,j+NET.caps.mv);
    const moved=unpackEnt(packEnt({},snapshot(batch)),world.bounds).mv;
    assert.deepEqual(moved.map(e=>e[0]),batch.map(v=>v.id));
  }
});
