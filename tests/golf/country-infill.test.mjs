import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {fitCountryInfill} from '../../public/golf/js/country-infill.js';
import {SURFACE} from '../../public/golf/js/config.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {pavementStations} from '../../public/golf/js/pavement.js';
import {newVehicle,vehicleStep,doorPosition} from '../../public/golf/js/vehicle.js';
import {readTown} from '../../public/golf/js/town-progress.js';
import {planStreets,buildStreetItems} from '../../public/golf/js/streetkit.js';
import {GeoBuffer,buildBuilding} from '../../public/golf/js/houses.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world, env=worldEnv(world), ground=(x,z)=>world.heightAt(x,z);
const raw=JSON.parse(await readFile(new URL('course.json',data)));
const ids=[225,235,240,250,257,267,271,274,289,295,301,313,318,331,342];
const get=id=>course.buildings.find(b=>b.id===id);
const sites=ids.map(get);

test('Country Club Drive preserves surveyed outlines and doors without duplicating street detail',()=>{
  const copy={...course};
  fitCountryInfill(copy);
  for(const key of ['photoTrees','treeCrownProfiles','photoTreeExclusions','surveyedStreetProps','residentialParking',
    'frontagePavement','mownLawns'])assert.equal(copy[key],course[key]);
  for(const b of sites){
    assert.equal(copy.buildings.find(q=>q.id===b.id),b);
    assert.ok(b.fit.countryViews.length>=2);
    const src=raw.buildings.find(q=>q.id===b.id);
    for(const key of ['poly','door','kind','roofParts'])assert.deepEqual(b[key],src[key],b.id+' '+key);
    // Fairway's earlier survey corrected the orientation of the brick corner.
    assert.equal(b.front,b.id===274?3*Math.PI/4:src.front);
    const stale={...b,fit:{...b.fit,countryViews:null},poly:[[30,17],...b.poly.slice(1)]};
    const map={...course,buildings:[stale]};
    fitCountryInfill(map);
    assert.equal(map.buildings[0],stale);
    assert.equal(map.surveyedStreetProps,course.surveyedStreetProps);
  }
});

test('street and distant views fit the mesh budgets, with clear entrances and detailed end walls',()=>{
  for(const b of sites){
    const [x,z]=exteriorAccess(b,env);
    assert.ok(!env.blocked(x,z,.29),String(b.id));
    for(const lod of ['near','far']){
      const buf=new GeoBuffer();
      const result=buildBuilding(buf,b,{ground,lod,yardWorld:world});
      assert.deepEqual(result.warnings,[],String(b.id));
      assert.ok(result.triangles>0&&result.triangles<=(lod==='far'?60:1500),b.id+' '+result.triangles);
      for(const key of ['pos','nrm','col','uv'])assert.ok(buf[key].every(Number.isFinite));
    }
    for(const item of b.fit.features.filter(f=>['yard-shrub','yard-ac'].includes(f.kind))){
      assert.equal(world.streetSurfaceAt(...item.c),SURFACE.ROUGH,String(b.id));
      assert.equal(world.treesNear(...item.c,.51).length,0,String(b.id));
    }
  }
  assert.ok(get(313).fit.features.some(f=>f.kind==='garage-door'&&f.face==='right'));
  assert.ok(get(318).fit.features.some(f=>f.kind==='window'&&f.face==='front'));
  assert.ok(get(250).fit.features.some(f=>f.kind==='porch'&&f.postFlags?.length));
  assert.ok(get(301).fit.planting.some(f=>f.kind==='flagpole'));
});

test('the concrete court and side-entry garage turns clear the two corrected canopy centers',()=>{
  for(const [x,z] of [[-257.51,-110.78],[-289.31,13.67]]){
    assert.equal(world.treesNear(x,z,.18).length,1);
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
  }
  for(const id of [313,318,331,342]){
    const path=pavementStations(get(id).driveway,.45);
    for(const p of path){
      assert.equal(world.treesNear(p.x,p.z,p.width/2+.15).length,0,String(id));
      if(p.along>1&&p.along<path.at(-1).along-1)assert.equal(world.streetSurfaceAt(p.x,p.z),SURFACE.PATH);
    }
  }
});

test('all nine apron flares carry an SUV off Country Club without a curb impact',()=>{
  const aprons=course.frontagePavement.filter(p=>p.source==='country-drive');
  assert.equal(aprons.length,9);
  for(const id of [225,235,240,250,257,267,313,318,342]){
    const [[x,z],[x1,z1]]=get(id).driveway.path, h=Math.atan2(x1-x,z-z1);
    const v=newVehicle('suv',[x-2.8*Math.sin(h),z+2.8*Math.cos(h)],h), health=v.health;
    for(let i=0;i<43&&Math.hypot(v.x-x,v.z-z)<8;i++){
      assert.equal(vehicleStep(v,{throttle:.61},world,.1).hits.length,0);
      assert.ok([SURFACE.ROAD,SURFACE.PATH].includes(world.streetSurfaceAt(v.x,v.z)),String(id));
    }
    assert.ok(Math.hypot(v.x-x,v.z-z)>=8);
    assert.equal(v.health,health);
  }
});

test('Country Club mailboxes, hydrant, pole and pedestal stand in grass, and both cars can back out',()=>{
  const props=planStreets(world,(x,z)=>x>-320&&x<-200&&z<72&&z>-509?'cc':null)
    .get('cc').filter(p=>p.source==='country-drive');
  assert.equal(props.length,11);
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,props);
  assert.ok(buf.pos.length>0&&buf.pos.every(Number.isFinite));
  for(const p of props){
    assert.equal(world.streetSurfaceAt(p.x,p.z),SURFACE.ROUGH);
    assert.equal(world.treesNear(p.x,p.z,1).length,0);
  }
  const parked=course.residentialParking.filter(([id])=>id===94400||id===94401);
  assert.equal(parked.length,2);
  for(const [id,x,z,h,k,colour,variant] of parked){
    const v=newVehicle(k,[x,z],h,{id:'park:'+id,colour,variant}),health=v.health;
    assert.equal(readTown({bays:[v]}).bays[0].id,v.id);
    assert.equal(env.blocked(...doorPosition(v,'left'),.55),false);
    for(let i=0;i<18;i++)assert.equal(vehicleStep(v,{throttle:-1},world,.1).hits.length,0);
    assert.equal(v.health,health);
    assert.ok(Math.hypot(v.x-x,v.z-z)>4);
  }
});

test('the Brennan turnout connects to the driveway and the service lane stays open in both directions',()=>{
  assert.equal(get(72414713),undefined);
  const copy={...course};
  fitCountryInfill(copy);
  for(const key of ['features','vacatedLots','surveyedRoadSurfaces'])assert.equal(copy[key],course[key]);
  const rows=planStreets(world,(x,z)=>x>-116&&x<-95&&z>-370&&z<-320?'br':null)
    .get('br').filter(p=>p.source==='brennan-turnout');
  assert.equal(rows.length,1);
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,rows);
  assert.ok(buf.pos.length>0&&buf.pos.length<4500&&buf.pos.every(Number.isFinite));
  for(const [x,z] of [[-107,-341],[-108,-344],[-109,-348],[-112,-349]]){
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.PATH);
    assert.equal(env.blocked(x,z,.68),false);
  }
  const r=course.roads.find(r=>r.id===774604537);
  for(const [a,b] of [[6,7],[7,6]]){
    const [x,z]=r.pts[a], [tx,tz]=r.pts[b];
    const v=newVehicle('suv',[x,z],Math.atan2(tx-x,z-tz)),health=v.health;
    for(let i=0;i<110&&Math.hypot(v.x-x,v.z-z)<31;i++){
      assert.equal(world.streetSurfaceAt(v.x,v.z),SURFACE.ROAD,'lane at '+v.z);
      assert.equal(vehicleStep(v,{throttle:.69},world,.1).hits.length,0);
    }
    assert.equal(v.health,health);
    assert.ok(Math.hypot(v.x-x,v.z-z)>=31);
  }
});
