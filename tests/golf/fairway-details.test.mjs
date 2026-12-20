import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {fitFairwayDetails} from '../../public/golf/js/fairway-details.js';
import {GeoBuffer,buildBuilding} from '../../public/golf/js/houses.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {newVehicle,vehicleStep} from '../../public/golf/js/vehicle.js';
import {SURFACE} from '../../public/golf/js/config.js';
import {planStreets,buildStreetItems} from '../../public/golf/js/streetkit.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world,env=worldEnv(world),ground=(x,z)=>world.heightAt(x,z);
const raw=JSON.parse(await readFile(new URL('course.json',data)));
const get=id=>course.buildings.find(v=>v.id===id);

test('the seven Fairway and Oaklawn fits preserve access, footprint and mesh budgets',()=>{
  const copy={...course};
  fitFairwayDetails(copy);
  for(const key of ['frontagePavement','mownLawns','surveyedStreetProps','photoTrees','treeCrownProfiles','treeSpecies'])
    assert.equal(copy[key],course[key]);
  for(const id of [269,272,273,280,281,285,290]){
    const b=get(id),src=raw.buildings.find(b=>b.id===id);
    assert.equal(copy.buildings.find(v=>v.id===id),b);
    assert.ok(b.fit.fairwayViews.length);
    for(const k of ['poly','door','kind','roofParts'])assert.deepEqual(b[k],src[k]);
    const [x,z]=exteriorAccess(b,env);
    assert.equal(env.blocked(x,z,.29),false,String(id));
    for(const lod of ['near','far']){
      const buf=new GeoBuffer(), result=buildBuilding(buf,b,{ground,lod,yardWorld:world});
      assert.deepEqual(result.warnings,[],String(id));
      assert.ok(result.triangles>0&&result.triangles<=(lod==='far'?60:1500));
      for(const key of ['pos','col','uv','nrm'])assert.ok(buf[key].every(Number.isFinite));
    }
    for(const f of b.fit.features.filter(f=>f.kind==='yard-shrub')){
      assert.equal(world.streetSurfaceAt(...f.c),SURFACE.ROUGH,String(id));
      assert.equal(world.treesNear(...f.c,.75).length,0);
    }
  }
  const dormers=get(285).fit.features.filter(f=>f.kind==='dormer');
  assert.equal(dormers.length,7);
  assert.ok(dormers.every(f=>f.wallHeight>1.3));
  assert.equal(get(285).fit.features.filter(f=>f.kind==='garage-door').length,2);
});

test('the on-street markers and trees clear the concrete, and all four curb flares admit an SUV',()=>{
  const items=planStreets(world,(x,z)=>x>-600&&x<100&&z>-350&&z<-160?'west':null)
    .get('west').filter(p=>p.source==='fairway-details');
  assert.equal(items.length,4);
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,items);
  assert.ok(buf.pos.length&&buf.pos.every(Number.isFinite));
  for(const p of items){
    assert.equal(world.streetSurfaceAt(p.x,p.z),SURFACE.ROUGH,p.type);
    assert.equal(world.treesNear(p.x,p.z,.85).length,0);
  }
  for(const [x,z] of [[-.87,-287.71],[-142.58,-285.81],[36.79,-262.46]]){
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    assert.equal(world.treesNear(x,z,2).length,1);
  }
  assert.equal(course.frontagePavement.filter(p=>p.source==='fairway-details').length,4);
  for(const id of [272,280,285,290]){
    const [[x,z],[a,c]]=get(id).driveway.path,h=Math.atan2(a-x,z-c);
    const v=newVehicle('suv',[x-2.9*Math.sin(h),z+2.9*Math.cos(h)],h),health=v.health;
    for(let i=0;i<56&&Math.hypot(v.x-x,v.z-z)<6;i++){
      assert.equal(vehicleStep(v,{throttle:.61},world,.1).hits.length,0,String(id));
      assert.ok([SURFACE.PATH,SURFACE.ROAD].includes(world.streetSurfaceAt(v.x,v.z)),[id,v.x,v.z].join(' '));
    }
    assert.equal(v.health,health);
    assert.ok(Math.hypot(v.x-x,v.z-z)>=6);
  }
});
