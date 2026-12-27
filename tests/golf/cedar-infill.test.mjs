import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { exteriorAccess } from '../../public/golf/js/interiors.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { fitCedarInfill } from '../../public/golf/js/cedar-infill.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { drivewayParking } from '../../public/golf/js/driveway-parking.js';
import { readTown } from '../../public/golf/js/town-progress.js';
import { newVehicle, doorPosition, vehicleSpec, vehicleStep } from '../../public/golf/js/vehicle.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const w=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=w,env=worldEnv(w),ground=(x,z)=>w.heightAt(x,z);
const original=JSON.parse(await readFile(new URL('course.json',data)));
const ids=[43,53,63,68,72,73,87,97,100,104,128,132,133,165,72012923];
const get=(id,map=course)=>map.buildings.find(b=>b.id===id);

test('Cedar Crest and Arrowhead keep their measured outlines, entrances and older views',()=>{
  const copy={...course};
  fitCedarInfill(copy);
  for(const key of ['residentialParking','surveyedStreetProps','photoTrees','features','frontagePavement'])
    assert.equal(copy[key],course[key]);
  const wrong={...original,origin:null};
  fitCedarInfill(wrong);
  assert.equal(wrong.buildings,original.buildings);
  for(const id of ids){
    const b=get(id),raw=get(id,original);
    assert.equal(get(id,copy),b);
    // Photo 5714 and the air show the east end of the stable, 43, some 1.8 m short of the mapped outline.
    const measured=id===43?{...raw,poly:[[-403.81,-1022.03],[-431,-1021.43],[-431.19,-1029.88],[-404,-1030.48]]}:raw;
    for(const key of ['front','door','roofParts','poly','height','kind'])assert.deepEqual(b[key],measured[key],id+' '+key);
    assert.ok(b.fit.cedarViews.length||b.fit.cedarAerial==='MSDIS 2023');
    const [x,z]=exteriorAccess(b,env);
    assert.ok(!env.blocked(x,z,.31),String(id));
    const stale={...raw,poly:[[0,0],...raw.poly.slice(1)]};
    const old={...original,buildings:[stale]};
    fitCedarInfill(old);
    assert.equal(old.buildings[0],stale);
  }
  assert.deepEqual(get(87).fit.streetReference.views,[1028,1029]);
  assert.deepEqual(get(133).fit.streetReference.views,[1012,1013]);
});

test('the garden landing and street gables have finite, bounded meshes at both distances',()=>{
  for(const id of ids)for(const lod of ['near','far']){
    const mesh=new GeoBuffer();
    const report=buildBuilding(mesh,get(id),{ground,yardWorld:w,lod});
    assert.deepEqual(report.warnings,[],String(id));
    assert.ok(report.triangles>0&&report.triangles<=(lod==='near'?1500:60),String(id));
    for(const key of ['pos','nrm','uv','col'])assert.ok(mesh[key].every(Number.isFinite));
  }
  assert.ok(get(87).fit.features.some(f=>f.kind==='porch'&&f.face==='left'));
  assert.equal(get(68).fit.features.filter(f=>f.kind==='window'&&f.face==='right').length,1);
});

test('the central globe lamp, service boxes, poles and four mailboxes clear roads and trees',()=>{
  const fixtures=planStreets(w,(x,z)=>x<-330&&z<-590&&z>-1000?'west':null).get('west')
    .filter(p=>p.type!=='surveyed-pavement'&&p.source==='cedar-infill');
  assert.equal(fixtures.length,9);
  assert.ok(fixtures.some(p=>p.type==='pole'&&p.prev));
  assert.equal(fixtures.filter(p=>p.brickPier).length,2);
  for(const p of fixtures){
    assert.equal(w.streetSurfaceAt(p.x,p.z),SURFACE.ROUGH,p.type+' '+p.x);
    assert.equal(w.treesNear(p.x,p.z,.7).length,0);
  }
  const mesh=new GeoBuffer();
  buildStreetItems(mesh,w,fixtures);
  assert.ok(mesh.pos.length>0&&mesh.pos.every(Number.isFinite)&&mesh.nrm.every(Number.isFinite));
});

test('six driveways clear the curb and both Cedar Crest circles have room for an SUV',()=>{
  const aprons=course.frontagePavement.filter(p=>p.source==='cedar-infill');
  assert.equal(aprons.length,6);
  for(const {sections} of aprons){
    const [[[a,b],[c,d]],[[e,f],[g,h]]]=sections;
    const x=(a+c)/2,z=(b+d)/2,yaw=Math.atan2(e+g-a-c,b+d-f-h);
    const v=newVehicle('suv',[x-Math.sin(yaw)*2,z+Math.cos(yaw)*2],yaw);
    for(let i=0;i<190&&Math.hypot(v.x-x,v.z-z)<3.25;i++)
      assert.equal(vehicleStep(v,{throttle:.67},w,1/60).hits.length,0);
    assert.ok(Math.hypot(v.x-x,v.z-z)>3.2);
    assert.equal(w.streetSurfaceAt(v.x,v.z),SURFACE.PATH);
  }
  for(const [cx,cz,r] of [[-648.65,-630.24,6.3],[-602.5,-611.3,7.32]])for(let i=0;i<64;i++){
    const x=cx+r*Math.cos(i*Math.PI/32),z=cz+r*Math.sin(i*Math.PI/32);
    assert.ok([SURFACE.PATH,SURFACE.ROAD].includes(w.streetSurfaceAt(x,z)));
    assert.ok(!env.blocked(x,z,1.18));
  }
});
test('the three Cedar pickups have independent save slots and reversing room',()=>{
  const stock=drivewayParking(w,env);
  for(const id of [94500,94501,94502]){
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
