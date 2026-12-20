import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {SURFACE} from '../../public/golf/js/config.js';
import {buildBuilding,GeoBuffer,MAT} from '../../public/golf/js/houses.js';
import {fitIndianHills} from '../../public/golf/js/indian-hills.js';
import {doorPosition,newVehicle,vehicleStep} from '../../public/golf/js/vehicle.js';
import {loadCityWorld} from '../../public/golf/js/world.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async u=>new Response(await readFile(new URL(u))));
const {course}=world,env=worldEnv(world);
const facility=course.buildings.find(b=>b.id===138);
const paved=(x,z)=>[SURFACE.PATH,SURFACE.ROAD].includes(world.streetSurfaceAt(x,z));

test('the Fair Street model fits the original footprint and keeps the named destination',()=>{
  assert.equal(facility.industrialSite.model,'indian-hills');
  assert.deepEqual(facility.fit.streetReference.views,[3471,3475]);
  assert.equal(facility.poly.length,31);
  assert.deepEqual(facility.door.slice(0,2),[-297.77,-786.7]);
  assert.equal(course.places.find(p=>p.name==='StoneBridge Senior Living').monument,false);
  const repeat={...course};
  fitIndianHills(repeat);
  assert.deepEqual(repeat,course);
  const other={...course,buildings:[{...facility,industrialSite:null,door:[0,0]}]};
  fitIndianHills(other);
  assert.equal(other.buildings[0].industrialSite,null);
  assert.equal(other.features,course.features);
});

test('the gables and glazing stream with a separate low cost distant silhouette',()=>{
  for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const result=buildBuilding(buf,facility,{ground:(x,z)=>world.heightAt(x,z),lod,yardWorld:world});
    assert.deepEqual(result.warnings,[]);
    assert.ok(buf.triangles>0&&buf.triangles<=(lod==='near'?1500:100),buf.triangles);
    for(const a of [buf.pos,buf.nrm,buf.uv,buf.col])assert.ok(a.every(Number.isFinite));
    assert.deepEqual(result.signs.map(s=>s.text),lod==='near'?['Indian Hills','Senior Living']:[]);
    assert.equal(buf.mat.includes(MAT.GLASS),lod==='near');
  }
});

test('all three Fair Street access lanes reach a paved court with grass between the entrances',()=>{
  const mouths=course.frontagePavement.filter(p=>p.source==='indian-hills-frontage');
  assert.equal(mouths.length,3);
  for(const [z,end] of [[-787.4,-313],[-762.6,-314],[-710.37,-321]]){
    for(let x=-331;x<=end;x+=.5){
      assert.ok(paved(x,z),[x,z].join());
      assert.ok(!env.blocked(x,z,.9),[x,z].join());
    }
  }
  for(const z of [-777,-754,-742,-722])assert.equal(world.streetSurfaceAt(-325,z),SURFACE.ROUGH);
});

test('the seven Fair Street cars can be entered and backed out of their striped spaces',()=>{
  const bays=[...(course.thirdStreetParking??[]),...course.siteParking,...course.residentialParking];
  const here=bays.filter(([id])=>id>=94860&&id<=94866);
  assert.equal(here.length,7);
  assert.equal(new Set(here.map(p=>p[0])).size,7);
  const fleet=bays.filter(([,x,z])=>x>-335&&x<-290&&z<-690&&z>-810)
    .map(([id,x,z,h,k,colour,variant])=>newVehicle(k,[x,z],h,{id:'park:'+id,colour,variant}));
  for(const [id,x,z] of here){
    const parked=fleet.find(v=>v.id==='park:'+id),v={...parked};
    const others=fleet.filter(p=>p!==parked).map(p=>({...p}));
    assert.ok(others.every(o=>Math.hypot(x-o.x,z-o.z)>2.8));
    for(const side of ['left','right']){
      const door=doorPosition(v,side);
      assert.ok(!env.blocked(...door,.55)&&paved(...door),v.id);
    }
    for(let i=0;i<20;i++){
      assert.ok(paved(v.x,v.z),v.id);
      assert.equal(vehicleStep(v,{throttle:-1},world,.1,{others}).hits.length,0,v.id);
    }
    assert.ok(Math.hypot(v.x-x,v.z-z)>5,v.id);
    assert.equal(v.health,parked.health);
  }
});
