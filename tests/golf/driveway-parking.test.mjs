import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { readTown } from '../../public/golf/js/town-progress.js';
import { doorPosition, vehicleStep, VEHICLES } from '../../public/golf/js/vehicle.js';
import { RoamNet, NET, packEnt, unpackEnt } from '../../public/golf/js/roam-net.js';
import { drivewayParking, occupied } from '../../public/golf/js/driveway-parking.js';

const root=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(root.href,null,async url=>new Response(readFileSync(new URL(url))));
const env=worldEnv(world);
const original=structuredClone(world.course.parked);
const stock=drivewayParking(world,env);

const byId=new Map(world.course.buildings.map(b=>[b.id,b]));
const homeOf=v=>byId.get(Number(v.id.slice(5))-1000000);
// A likely drive (paving-survey.js) stands where neither a photo nor the aerial shows one: nobody surveyed it.
const known=h=>!!(h.driveway&&!h.driveway.likely||h.driveways?.length);
const surveyed=v=>known(homeOf(v));
// Either way it is paving, and the car on it leaves along it.
const laid=v=>{ const h=homeOf(v); return !!(h.driveway||h.driveways?.length); };
// Body corners and mid-sides, 0.2 m out.
const outline=v=>{
  const spec=VEHICLES[v.kind],c=Math.cos(v.heading),s=Math.sin(v.heading),out=[];
  for(const a of [-1,0,1]) for(const b of [-1,0,1]) {
    const u=a*(spec.width/2+.2),f=b*(spec.length/2+.2);
    out.push([v.x+c*u+s*f,v.z+s*u-c*f]);
  }
  return out;
};
const overlap=(a,b)=>{
  const dx=b.x-a.x,dz=b.z-a.z;
  const ext=(r,ax,az)=>{ const sp=VEHICLES[r.kind],c=Math.cos(r.heading),s=Math.sin(r.heading);
    return Math.abs(c*ax+s*az)*sp.width/2+Math.abs(s*ax-c*az)*sp.length/2; };
  for(const r of [a,b]) for(const [ax,az] of [[Math.cos(r.heading),Math.sin(r.heading)],[Math.sin(r.heading),-Math.cos(r.heading)]])
    if(Math.abs(dx*ax+dz*az)>ext(a,ax,az)+ext(b,ax,az)+.5) return false;
  return true;
};

test('residential fleet is deterministic, address based and leaves existing lots unchanged',()=>{
  // About every other house with a drive drawn for it: surveyed drives and the aprons and carports houses.js draws.
  assert.ok(stock.length>=300 && stock.length<=700,`${stock.length} cars`);
  assert.ok(stock.filter(surveyed).length>=250);
  // Drives nobody surveyed get fewer as the photos and the aerial show more of them (67 before 22 Dec, then 19), so
  // count the cars on them against those drives: a house with no drive at all can have no car on it.
  const guessed=world.course.buildings.filter(b=>b.kind==='house' && b.driveway?.likely).length, cars=stock.filter(v=>!surveyed(v)).length;
  assert.ok(cars>=Math.max(1,guessed*.05),`${cars} cars on ${guessed} guessed drives`);
  assert.deepEqual(original,world.course.parked);
  assert.deepEqual(drivewayParking(world,env),stock);
  assert.equal(new Set(stock.map(v=>v.id)).size,stock.length);
  assert.ok(new Set(stock.map(v=>v.kind)).size>=5);
  const grid=new Map();
  for(const v of stock) {
    const number=Number(v.id.slice(5));
    assert.ok(number>=1000000 && number<1e9);
    assert.ok(occupied(number-1000000));
    assert.equal(readTown({bays:[v]}).bays[0]?.id,v.id);
    assert.ok(original.every(([x,z])=>Math.hypot(x-v.x,z-v.z)>=8));
    assert.ok(world.course.thirdStreetParking.every(([,x,z])=>Math.hypot(x-v.x,z-v.z)>=8),v.id);
    const k=Math.floor(v.x/50)+','+Math.floor(v.z/50);
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++)
      for(const u of grid.get((Math.floor(v.x/50)+i)+','+(Math.floor(v.z/50)+j))??[]) assert.equal(overlap(u,v),false,`${u.id} ${v.id}`);
    if(!grid.has(k)) grid.set(k,[]); grid.get(k).push(v);
  }
  // Fewer houses get cars at a lower share, and the same houses keep theirs.
  const half=drivewayParking(world,env,{share:.3});
  assert.ok(half.length<stock.length*.75);
  assert.ok(half.every(v=>occupied(Number(v.id.slice(5))-1000000,.3)));
  assert.deepEqual(drivewayParking({course:{}},env),[]);
});

test('a driver can stand outside every car, start it and drive off its drive without hitting scenery',()=>{
  for(const v of structuredClone(stock)) {
    const home=homeOf(v);
    assert.equal(home.kind,'house');
    const [x,z]=doorPosition(v,'left');
    assert.equal(env.blocked(x,z,.55),false,v.id);
    assert.equal(env.waterAt(x,z),null,v.id);
    // On the house's own drive (paving), or on a drawn apron or carport: never on a road or sidewalk.
    if(laid(v)) assert.equal(world.streetSurfaceAt(v.x,v.z),SURFACE.PATH,v.id);
    else for(const [px,pz] of outline(v)) assert.ok(![SURFACE.ROAD,SURFACE.PATH].includes(world.streetSurfaceAt(px,pz)),v.id);
    const origin=[v.x,v.z];
    assert.deepEqual(vehicleStep(v,{},world,1/60).hits,[],v.id);
    assert.ok(Math.abs(v.speed)<.05 && Math.abs(v.lat)<.05 && !v.wrecked,v.id);
    assert.ok(Math.hypot(v.x-origin[0],v.z-origin[1])<.001,v.id);
    // Toward the street: down the drive, or backing off the apron (the nose faces the garage).
    let throttle=-1;
    if(laid(v)) {
      const [px,pz]=(home.driveways?.[0]??home.driveway).path[0];
      throttle=Math.sign((px-v.x)*Math.sin(v.heading)-(pz-v.z)*Math.cos(v.heading));
    }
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
