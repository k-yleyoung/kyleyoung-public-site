import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {fitMohawkInfill} from '../../public/golf/js/mohawk-infill.js';
import {GeoBuffer,buildBuilding,MAT} from '../../public/golf/js/houses.js';
import {planStreets,buildStreetItems} from '../../public/golf/js/streetkit.js';
import {SURFACE} from '../../public/golf/js/config.js';
import {newVehicle,vehicleStep,doorPosition} from '../../public/golf/js/vehicle.js';
import {buildingPavements,pavementStations} from '../../public/golf/js/pavement.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async u=>new Response(await readFile(new URL(u))));
const {course}=world, env=worldEnv(world);
const original=JSON.parse(await readFile(new URL('course.json',data)));
const buildings=course.buildings.filter(b=>b.fit?.mohawkViews);
const ground=(x,z)=>world.heightAt(x,z);
const plan=(u,v)=>[144.3695+.363*u+.932*v,-1240.253-.932*u+.363*v];

test('West Mohawk leaves surveyed walls, roof data and doors intact and applies only once',()=>{
  const repeat={...course};
  fitMohawkInfill(repeat);
  for(const k of ['surveyedStreetProps','siteParking','treeCrownProfiles','mownLawns','frontageGrass','roads'])
    assert.equal(repeat[k],course[k]);
  assert.deepEqual(buildings.map(b=>b.id).sort((a,b)=>a-b),[25,33,34,35,36,39,41,42,45,52]);
  for(const b of buildings){
    assert.ok(b.fit.mohawkViews.length>0);
    assert.equal(repeat.buildings.find(v=>v.id===b.id),b);
    const raw=original.buildings.find(v=>v.id===b.id);
    if(b.id!==25)for(const k of ['poly','roofParts','door','kind'])assert.deepEqual(b[k],raw[k],b.id+' '+k);
    assert.ok(exteriorAccess(b,env));
    const moved={...b,poly:[[0,0],...b.poly.slice(1)],fit:{...b.fit,mohawkViews:null}};
    const other={...course,buildings:[moved]};
    fitMohawkInfill(other);
    assert.equal(other.buildings[0],moved);
    assert.equal(other.siteParking,course.siteParking);
  }
});

test('the open garage, porch seating and all additional elevations stay within mesh budgets',()=>{
  for(const b of buildings)for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const mesh=buildBuilding(buf,b,{ground,lod,yardWorld:world});
    assert.deepEqual(mesh.warnings,[],String(b.id));
    assert.ok(mesh.triangles>0&&mesh.triangles<=(lod==='near'?1500:60));
    for(const values of [buf.pos,buf.nrm,buf.uv,buf.col])assert.ok(values.every(Number.isFinite));
  }
  assert.equal(buildings.find(b=>b.id===33).fit.features.filter(f=>f.kind==='deck-chair').length,2);
  const garage=buildings.find(b=>b.id===45);
  assert.ok(garage.fit.features.some(f=>f.kind==='garage-door'&&f.openDepth>5&&f.shelving));
});

test('the north lot has a walkable court gate, three solid playing nets and draped sand',()=>{
  const props=planStreets(world,(x,z)=>x>55&&x<211&&z<-1058&&z>-1410?'north':null)
    .get('north').filter(p=>p.source==='mohawk-infill');
  assert.deepEqual(props.map(p=>p.type).sort(),['light','light','mailbox','mohawk-courts']);
  for(const p of props.filter(p=>p.type!=='mohawk-courts'))assert.equal(world.streetSurfaceAt(p.x,p.z),SURFACE.ROUGH);
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,props.filter(p=>p.type==='mohawk-courts'));
  assert.ok(buf.idx.length/3<2200&&buf.mat.includes(MAT.GRAVEL)&&buf.mat.includes(MAT.STREET_LAMP));
  for(const values of [buf.pos,buf.nrm,buf.uv,buf.col])assert.ok(values.every(Number.isFinite));
  for(const v of [-52.12,-41.31,-30.5]){
    assert.ok(env.blocked(...plan(69.7,v),.36));
    for(const u of [63.6,76.1])assert.ok(!env.blocked(...plan(u,v),.42));
  }
  for(let v=-17;v>-57;v-=.55)assert.ok(!env.blocked(...plan(75.65,v),.55));
});

test('the Mohawk aprons have clear SUV crossings and the wooded garage lane misses both oak trunks',()=>{
  let crossed=0;
  for(const b of buildings)for(const [kind,spec,min] of buildingPavements(b)){
    const points=pavementStations(spec,min);
    for(const p of points.slice(1,-1)){
      assert.ok([SURFACE.PATH,SURFACE.ROAD].includes(world.streetSurfaceAt(p.x,p.z)),String(b.id));
      assert.equal(world.treesNear(p.x,p.z,p.width/2+.36).length,0,String(b.id));
    }
    if(kind!=='driveway')continue;
    const [[x,z],[u,v]]=spec.path,h=Math.atan2(u-x,z-v);
    const car=newVehicle('suv',[x-3.1*Math.sin(h),z+3.1*Math.cos(h)],h),hp=car.health;
    for(let i=0;i<160&&Math.hypot(car.x-x,car.z-z)<3.6;i++)
      assert.equal(vehicleStep(car,{throttle:.65},world,1/60).hits.length,0,String(b.id));
    assert.equal(car.health,hp);
    assert.equal(world.streetSurfaceAt(car.x,car.z),SURFACE.PATH,String(b.id));
    crossed++;
  }
  assert.equal(crossed,8);
});

test('all ten photographed parking positions can reverse with their neighboring cars present',()=>{
  const fleet=course.siteParking.filter(([id])=>id>=94300&&id<94310)
    .map(([id,x,z,h,k,colour,variant])=>newVehicle(k,[x,z],h,{id:'park:'+id,colour,variant}));
  assert.equal(new Set(fleet.map(v=>v.id)).size,10);
  for(const parked of fleet){
    const v={...parked},others=fleet.filter(p=>p!==parked).map(p=>({...p}));
    assert.ok(!env.blocked(...doorPosition(v,'left'),.55));
    for(let i=0;i<16;i++)assert.equal(vehicleStep(v,{throttle:-1},world,.1,{others}).hits.length,0,v.id);
    assert.ok(Math.hypot(v.x-parked.x,v.z-parked.z)>2.8,v.id);
    assert.equal(v.health,parked.health);
  }
});
