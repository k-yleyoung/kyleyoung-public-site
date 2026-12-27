import test from 'node:test';
import {DRIVE_CANOPIES} from '../../public/golf/js/drive-canopies.js';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { exteriorAccess } from '../../public/golf/js/interiors.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { fitNorthHighwaySites } from '../../public/golf/js/north-highway-sites.js';
import { newVehicle, doorPosition, vehicleStep } from '../../public/golf/js/vehicle.js';
import { readTown } from '../../public/golf/js/town-progress.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world, env=worldEnv(world);
const original=JSON.parse(await readFile(new URL('course.json',data)));
const ground=(x,z)=>world.heightAt(x,z);
const get=(id,map=course)=>map.buildings.find(b=>b.id===id);
const sites=[18,21,92,107,112,129].map(id=>get(id));

test('North Washington references fit only the six matching footprints and survive reapplication',()=>{
  const copy={...course};
  fitNorthHighwaySites(copy);
  for(const key of ['siteParking','photoTrees','features','surveyedStreetProps'])assert.equal(copy[key],course[key]);
  for(const b of sites){
    const raw=get(b.id,original);
    assert.equal(get(b.id,copy),b);
    // The bank's drive-in is open under its canopies (drive-canopies.js); the rest is the measured outline.
    if(DRIVE_CANOPIES.some(c=>c.of===b.id)) assert.ok(b.poly.filter(([x,z])=>raw.poly.some(q=>q[0]===x&&q[1]===z)).length>raw.poly.length/2);
    else assert.deepEqual(b.poly,raw.poly);
    assert.equal(b.industrialSite.district,'street-view');
    assert.ok((b.fit.streetReference??b.fit.highwayReference).views.length>=3);
    const stale={...raw,poly:raw.poly.slice(0,-1)};
    const partial={...original,buildings:[stale]};
    fitNorthHighwaySites(partial);
    assert.equal(partial.buildings[0],stale);
    assert.equal(partial.siteParking,undefined);
  }
});

test('near and distant commercial meshes stay finite within their triangle budgets',()=>{
  for(const b of sites)for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const result=buildBuilding(buf,b,{ground,lod,yardWorld:world});
    assert.deepEqual(result.warnings,[],String(b.id));
    const cap=lod==='near'?(b.id===92?2090:1150):100;
    assert.ok(result.triangles>0&&result.triangles<=cap,b.id+' '+lod+' '+result.triangles);
    for(const part of [buf.pos,buf.nrm,buf.col,buf.uv])assert.ok(part.every(Number.isFinite));
  }
});

test('the Grand 6 and FCS doors follow their realigned entries and all five venues have clear exits',()=>{
  for(const b of sites.filter(b=>b.door)){
    const [x,z]=exteriorAccess(b,env);
    assert.ok(!env.blocked(x,z,.32),String(b.id));
    const [a,c]=({18:[211.68,-1401.91],21:[331.94,-1375.68]})[b.id]??get(b.id,original).door;
    assert.ok(Math.hypot(a-b.door[0],c-b.door[1])<.02);
    assert.ok(Math.hypot(x-a,z-c)<1);
  }
});

test('the four fuel islands and sign block movement while the middle lane passes a full SUV',()=>{
  const b=get(112);
  assert.deepEqual(b.coverPosts,get(112,original).coverPosts);
  assert.equal(b.coverSolids.length,5);
  for(const {poly} of b.coverSolids){
    const [x,z]=poly.reduce(([a,c],[u,v])=>[a+u/poly.length,c+v/poly.length],[0,0]);
    assert.ok(env.blocked(x,z,.2));
  }
  assert.equal(world.buildingAt(218.7,-851.7),null);
  assert.equal(world.buildingAt(218.7,-851.7,true).id,112);
  const v=newVehicle('suv',[216.91,-836.55],.117), health=v.health;
  for(let i=0;i<60&&v.z>-866;i++)assert.equal(vehicleStep(v,{throttle:.9},world,.1).hits.length,0);
  assert.ok(v.z<=-866);
  assert.equal(v.health,health);
});

test('all six forecourt, theater and hospital vehicles persist and can reverse out of their bays',()=>{
  const bays=course.siteParking.filter(([id])=>id>=94200&&id<=94205);
  assert.equal(new Set(bays.map(b=>b[0])).size,6);
  for(const [id,x,z,h,k,colour,variant] of bays){
    const v=newVehicle(k,[x,z],h,{id:'park:'+id,colour,variant}), hp=v.health;
    assert.equal(readTown({bays:[v]}).bays[0].id,v.id);
    assert.ok(!env.blocked(...doorPosition(v,'left'),.55));
    for(let i=0;i<14;i++)assert.equal(vehicleStep(v,{throttle:-1},world,.1).hits.length,0);
    assert.ok(Math.hypot(v.x-x,v.z-z)>1);
    assert.equal(v.health,hp);
  }
});

test('the hospital footpath clears the trees and lamps, with utility spans on the Casey’s side',()=>{
  const {sections}=course.frontagePavement.find(p=>p.source==='hedrick');
  const props=planStreets(world,(x,z)=>x>210&&x<314&&z<-759&&z>-1090?'here':null).get('here');
  const poles=props.filter(p=>p.type==='pole'&&p.z<-778&&p.z>-937);
  assert.equal(poles.length,4);
  assert.ok(poles.every(p=>p.x<245));
  assert.equal(poles.filter(p=>p.prev).length,3);
  assert.equal(poles.filter(p=>p.transformer).length,1);
  const obstructions=props.filter(p=>['pole','light','sign','hydrant'].includes(p.type));
  let length=0;
  for(let i=1;i<sections.length;i++){
    const [[a,b],[c,d]]=sections[i-1],[[u,v],[k,l]]=sections[i];
    length+=Math.hypot(a+c-u-k,b+d-v-l)/2;
    for(let j=1;j<40;j++){
      const t=j/40,x=((a+c)*(1-t)+(u+k)*t)/2,z=((b+d)*(1-t)+(v+l)*t)/2;
      assert.equal(world.streetSurfaceAt(x,z),SURFACE.PATH);
      assert.equal(world.treesNear(x,z,1.45).length,0);
      assert.ok(!obstructions.some(p=>Math.hypot(x-p.x,z-p.z)<1.15));
    }
  }
  assert.ok(length>290&&length<305);
});

test('both Casey’s approaches connect the highway to the forecourt across the full SUV wheel track',()=>{
  const drives=course.frontagePavement.filter(v=>v.source==='caseys');
  assert.equal(drives.length,2);
  const cars=course.siteParking.filter(([id])=>id===94200||id===94201)
    .map(([id,x,z,h,kind])=>newVehicle(kind,[x,z],h,{id:'park:'+id}));
  for(const [x,z,bearing,end] of [[247,-836,-1.536,220],[249,-869.88,-1.567,233]]){
    const v=newVehicle('suv',[x,z],bearing), hp=v.health;
    for(let i=0;i<60&&v.x>end;i++){
      const state=vehicleStep(v,{throttle:.72},world,.1,{others:cars});
      assert.equal(state.hits.length,0);
      for(const offset of [-.87,0,.87])
        assert.ok([SURFACE.PATH,SURFACE.ROAD].includes(world.streetSurfaceAt(v.x,v.z+offset)));
    }
    assert.ok(v.x<=end);
    assert.equal(v.health,hp);
  }
});
