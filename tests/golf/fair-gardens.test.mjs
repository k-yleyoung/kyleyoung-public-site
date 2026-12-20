import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {fitFairGardens} from '../../public/golf/js/fair-gardens.js';
import {GeoBuffer,buildBuilding} from '../../public/golf/js/houses.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {newVehicle,vehicleStep} from '../../public/golf/js/vehicle.js';
import {SURFACE} from '../../public/golf/js/config.js';

import {planSurveyedYards} from '../../public/golf/js/dale-yard.js';
import {buildStreetItems} from '../../public/golf/js/streetkit.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world,env=worldEnv(world),ground=(x,z)=>world.heightAt(x,z);
const raw=JSON.parse(await readFile(new URL('course.json',data)));
const get=id=>course.buildings.find(v=>v.id===id);

const views=[[192,3480],[203,3481],[72408345,3479]];
test('Fair Street details belong to the reference lot and repeated passes leave the same mesh inputs',()=>{
  const copy={...course};
  fitFairGardens(copy);
  for(const [id,ref] of views){
    const b=get(id);
    assert.ok(b.fit.fairGardenViews.includes(ref));
    assert.equal(copy.buildings.find(v=>v.id===id),b);
    const moved={...b,fit:{...b.fit,fairGardenViews:null},poly:[[0,0],...b.poly.slice(1)]};
    const isolated={...course,buildings:[moved]};
    fitFairGardens(isolated);
    assert.equal(isolated.buildings[0],moved);
    const original=raw.buildings.find(v=>v.id===id);
    if(original)for(const key of ['poly','roofParts','front'])assert.deepEqual(b[key],original[key]);
    for(const lod of ['near','far']){
      const buf=new GeoBuffer(),r=buildBuilding(buf,b,{ground,lod,yardWorld:world});
      assert.deepEqual(r.warnings,[],String(id));
      assert.ok(r.triangles>0&&r.triangles<=(lod==='near'?1500:60),String(id));
      for(const key of ['pos','uv','nrm','col'])assert.ok(buf[key].every(Number.isFinite));
      const clean={...b,fit:{...b.fit,streetDetails:[]}};
      const plain=buildBuilding(new GeoBuffer(),clean,{ground,lod,yardWorld:world});
      if(lod==='far')assert.equal(r.triangles,plain.triangles);
      else assert.ok(r.triangles>plain.triangles+95);
    }
  }
});

test('the porch, ring of stones and garage details leave the entry and SUV approaches open',()=>{
  for(const [id] of views){
    const b=get(id),[u,v]=exteriorAccess(b,env);
    assert.equal(env.blocked(u,v,.29),false,String(id));
    const [[x,z],[a,c]]=b.driveway.path;
    const car=newVehicle('suv',[x,z],Math.atan2(a-x,z-c)),health=car.health;
    const distance=()=>Math.hypot(car.x-x,car.z-z);
    for(let j=0;j<36&&distance()<6;j++)assert.equal(vehicleStep(car,{throttle:.61},world,.1).hits.length,0,String(id));
    assert.ok(distance()>=6);
    assert.equal(car.health,health);
  }
  for(const sign of [-1,1])assert.equal(world.streetSurfaceAt(-317.62,-557.14+sign*.88),SURFACE.ROUGH);
});

test('the tower behind the white gables has a slide and swing frame clear of the garage',()=>{
  const items=[];
  planSurveyedYards([get(72408345)],item=>items.push(item));
  const play=items.filter(it=>it.feature.kind==='yard-playset');
  assert.equal(play.length,1);
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,play);
  assert.ok(buf.triangles>100&&buf.triangles<700);
  assert.ok(buf.pos.every(Number.isFinite));
  for(const [x,z] of [[-372,-550.8],[-372,-549.2],[-368.46,-550.8]]){
    assert.ok(env.blocked(x,z,.23));
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    assert.equal(world.treesNear(x,z,.88).length,0);
  }
});
