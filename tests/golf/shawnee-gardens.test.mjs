import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {fitShawneeGardens} from '../../public/golf/js/shawnee-gardens.js';
import {GeoBuffer,buildBuilding} from '../../public/golf/js/houses.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {newVehicle,vehicleStep} from '../../public/golf/js/vehicle.js';
import {SURFACE} from '../../public/golf/js/config.js';


const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world,env=worldEnv(world),ground=(x,z)=>world.heightAt(x,z);
const raw=JSON.parse(await readFile(new URL('course.json',data)));
const get=id=>course.buildings.find(v=>v.id===id);

const views=[[46,3436],[60,3442],[70,3449],[79,3453],[91,3454],[99,3464],[64,3440],[80,3451]];
test('Shawnee details require their original survey anchor and keep the same entry and footprint',()=>{
  const copy={...course};
  fitShawneeGardens(copy);
  assert.equal(copy.photoTreeExclusions,course.photoTreeExclusions);
  for(const [id,ref] of views){
    const b=get(id),src=raw.buildings.find(h=>h.id===id);
    assert.ok(b.fit.shawneeGardenViews.includes(ref));
    assert.equal(copy.buildings.find(h=>h.id===id),b);
    const moved={...b,poly:[[1,2],...b.poly.slice(1)],fit:{...b.fit,shawneeGardenViews:null}};
    const local={...course,buildings:[moved]};
    fitShawneeGardens(local);
    assert.equal(local.buildings[0],moved);
    assert.equal(local.photoTreeExclusions,course.photoTreeExclusions);
    for(const k of ['poly','front','door','roofParts','kind'])assert.deepEqual(src[k],b[k],id+' '+k);
    const [x,z]=exteriorAccess(b,env);
    assert.equal(env.blocked(x,z,.29),false,String(id));
  }
});

test('the eight streetside additions stay near-only and fit both mesh budgets',()=>{
  for(const [id] of views){
    const b=get(id),plain={...b,fit:{...b.fit,streetDetails:[]}};
    for(const lod of ['near','far']){
      const buf=new GeoBuffer(),r=buildBuilding(buf,b,{ground,lod,yardWorld:world});
      const base=buildBuilding(new GeoBuffer(),plain,{ground,lod,yardWorld:world});
      assert.deepEqual(r.warnings,[],String(id));
      assert.ok(r.triangles>0&&r.triangles<=(lod==='near'?1500:60),String(id));
      if(lod==='near')assert.ok(r.triangles>base.triangles+100,String(id));
      else assert.equal(r.triangles,base.triangles,String(id));
      for(const k of ['pos','col','uv','nrm'])assert.ok(buf[k].every(Number.isFinite));
    }
  }
});

test('the grade changes, screen rooms and porch supports leave clear approaches',()=>{
  for(const [x,z,n] of [[-242.5,-1023.5,0],[-243.5,-964.5,0],[-241.5,-947.5,0],
    [-242.5,-899.5,0],[-241.5,-893.5,1],[-241.5,-916.5,1]]){
    assert.equal(world.treesNear(x,z,.4).length,n,String(z));
  }
  for(const id of [60,70,79,91]){
    const b=get(id);
    const [[x,z],[a,c]]=b.driveway.path;
    const car=newVehicle('suv',[x,z],Math.atan2(a-x,z-c)),health=car.health;
    const distance=()=>Math.hypot(car.x-x,car.z-z);
    for(let j=0;j<36&&distance()<6;j++)assert.equal(vehicleStep(car,{throttle:.61},world,.1).hits.length,0,String(id));
    assert.ok(distance()>=6,String(id));
    assert.equal(car.health,health);
  }
  for(const id of [91,99]){
    const ac=get(id).fit.features.find(f=>f.kind==='yard-ac');
    assert.equal(world.streetSurfaceAt(...ac.c),SURFACE.ROUGH);
    assert.ok(env.blocked(...ac.c,.28));
  }
});
