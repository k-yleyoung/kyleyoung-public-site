import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { fitBlackhawkVerges } from '../../public/golf/js/blackhawk-verges.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { drivewayParking } from '../../public/golf/js/driveway-parking.js';
import { readTown } from '../../public/golf/js/town-progress.js';
import { newVehicle, doorPosition, vehicleSpec, vehicleStep } from '../../public/golf/js/vehicle.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const w=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const raw=JSON.parse(await readFile(new URL('course.json',data)));
const {course}=w, env=worldEnv(w);
const duplexes=[108,109,110,111,125,126];
const ids=[...duplexes,119,185,72859673,127,134,135,136];
const get=id=>course.buildings.find(b=>b.id===id);
const ground=(x,z)=>w.heightAt(x,z);

test('Blackhawk retains surveyed lots and distinguishes the repeated plan from direct street views',()=>{
  const copy={...course};
  fitBlackhawkVerges(copy);
  for(const key of ['roads','photoTrees','treeCrownProfiles','surveyedStreetProps','residentialParking','mownLawns','frontageGrass'])
    assert.equal(copy[key],course[key]);
  for(const id of ids) {
    const b=get(id), before=raw.buildings.find(h=>h.id===id);
    assert.equal(copy.buildings.find(h=>h.id===id),b);
    for(const key of ['front','kind','door','poly','roofParts'])assert.deepEqual(b[key],before[key],id+' '+key);
    const stale={...before,poly:[[0,0],...before.poly.slice(1)]};
    const other={...course,buildings:[stale]};
    fitBlackhawkVerges(other);
    assert.equal(other.buildings[0],stale);
  }
  assert.deepEqual(get(108).fit.streetReference.views,[3552,3556]);
  assert.deepEqual(get(125).fit.streetReference.views,[3551,3470]);
  assert.deepEqual(get(127).fit.streetReference.views,[1011,1014]);
  assert.deepEqual(get(127).fit.sideViews,[3546,3550]);
  for(const id of [109,110,111,126]) {
    assert.ok(get(id).fit.blockViews.length);
    assert.equal(get(id).fit.streetReference,undefined);
  }
  const wrong={...raw,origin:null};
  fitBlackhawkVerges(wrong);
  assert.equal(wrong.buildings,raw.buildings);
});

test('paired doorways, timber decks and the stepped garage fit their walls at both mesh distances',()=>{
  for(const id of ids) for(const lod of ['near','far']){
    const mesh=new GeoBuffer();
    const report=buildBuilding(mesh,get(id),{ground,yardWorld:w,lod});
    assert.deepEqual(report.warnings,[],String(id));
    assert.ok(report.triangles>0 && report.triangles<=(lod==='near'?1500:60),String(id));
    for(const key of ['pos','nrm','uv','col'])assert.ok(mesh[key].every(Number.isFinite));
    if (lod==='near') assert.ok(mesh.mat.includes(MAT.GLASS));
  }
  for(const id of duplexes){
    const front=get(id).fit.features.filter(f=>(f.face??'front')==='front');
    for (const kind of ['garage-door','door','porch'])assert.equal(front.filter(f=>f.kind===kind).length,2,id+' '+kind);
  }
  const garage=get(72859673).fit.features.filter(f=>f.kind==='garage-door');
  assert.ok(garage[0].w>4.5 && garage[1].w<3);
  const lower=get(185).fit.features.find(f=>f.kind==='garage-door');
  assert.ok(lower.sill+lower.h<get(185).fit.floor+.3);
});

test('the Blackhawk slope, Short parking strip and both arms of the corner drive are clear of walls and trunks',()=>{
  for(const id of ids) for(const [,spec,width] of buildingPavements(get(id))){
    const pts=pavementStations(spec,width);
    assert.ok(pts.length>=2,id+' '+spec.path[0]);
    for(const [i,p] of pts.entries()){
      const msg=id+' '+i;
      if(i && i<pts.length-1) assert.ok([SURFACE.ROAD,SURFACE.PATH].includes(w.streetSurfaceAt(p.x,p.z)),msg);
      assert.equal(w.treesNear(p.x,p.z,p.width/2+.35).length,0,msg);
      for(const t of [-.5,0,.5]) assert.ok(!w.buildingAt(p.x+p.nx*p.width*t,p.z+p.nz*p.width*t),msg);
    }
  }
  for(const [id,slot] of [[108,0],[125,0],[185,0],[119,0],[72859673,0],[72859673,1]]){
    const b=get(id), [[x,z],[a,c]]=(b.driveways?.[slot]??b.driveway).path;
    const yaw=Math.atan2(a-x,z-c), dx=Math.sin(yaw), dz=-Math.cos(yaw);
    assert.equal(w.streetSurfaceAt(x-.5*dx,z-.5*dz),SURFACE.ROAD);
    const car=newVehicle('suv',[x-3.1*dx,z-3.1*dz],yaw);
    for(let i=0;i<145 && Math.hypot(car.x-x,car.z-z)<3.55;i++)
      assert.deepEqual(vehicleStep(car,{throttle:.65},w,1/60).hits,[],String(id));
    assert.equal(w.streetSurfaceAt(car.x,car.z),SURFACE.PATH);
  }
});

test('the service span, curbside mailboxes, lamp and hydrant stand on grass',()=>{
  const items=planStreets(w,(x,z)=>x>-470&&x<-280&&z<-568&&z>-880?'street':null).get('street');
  const fixtures=items.filter(p=>p.source==='blackhawk');
  assert.equal(fixtures.length,6);
  assert.ok(fixtures.some(p=>p.type==='pole' && p.prev));
  for(const p of fixtures){
    assert.equal(w.streetSurfaceAt(p.x,p.z),SURFACE.ROUGH,p.type);
    assert.equal(w.treesNear(p.x,p.z,.75).length,0);
  }
  const buf=new GeoBuffer();
  buildStreetItems(buf,w,fixtures);
  assert.ok(buf.pos.length>0 && buf.pos.every(Number.isFinite) && buf.nrm.every(Number.isFinite));
});

test('the two pickup trucks have independent save slots and reversing room',()=>{
  const stock=drivewayParking(w,env);
  for(const id of [94100,94101]){
    const [,x,z,heading,kind,colour,variant]=course.residentialParking.find(([n])=>id===n);
    const v=newVehicle(kind,[x,z],heading,{id:'park:'+id,colour,variant});
    assert.equal(readTown({bays:[v]}).bays[0].id,v.id);
    assert.ok(stock.every(p=>Math.hypot(x-p.x,z-p.z)>=8));
    assert.equal(env.blocked(...doorPosition(v,'left'),.55),false);
    const {length,width}=vehicleSpec(v),s=Math.sin(heading),c=Math.cos(heading);
    for(const side of [-width/2,width/2]) for(const end of [-length/2,length/2])
      assert.equal(w.streetSurfaceAt(x+side*c+end*s,z+side*s-end*c),SURFACE.PATH);
    const health=v.health;
    for(let i=0;i<17;i++) assert.deepEqual(vehicleStep(v,{throttle:-1},w,.1).hits,[]);
    assert.equal(v.health,health);
    assert.ok(Math.hypot(x-v.x,z-v.z)>3);
  }
});
