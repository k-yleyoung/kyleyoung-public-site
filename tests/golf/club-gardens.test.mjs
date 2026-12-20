import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {fitClubGardens} from '../../public/golf/js/club-gardens.js';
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

test('Country Club garden details keep entries and building LODs intact on all six properties',()=>{
  const copy={...course};
  fitClubGardens(copy);
  for(const key of ['features','photoTrees','surveyedStreetProps','treeCrownProfiles','photoTreeExclusions'])
    assert.equal(copy[key],course[key]);
  for(const id of [214,235,250,257,271,274]){
    const b=get(id),original=raw.buildings.find(v=>v.id===id);
    assert.equal(copy.buildings.find(v=>v.id===id),b);
    assert.ok(b.fit.clubGardenViews.length);
    for(const k of ['poly','door','kind','roofParts'])assert.deepEqual(b[k],original[k]);
    const [x,z]=exteriorAccess(b,env);
    assert.equal(env.blocked(x,z,.29),false,String(id));
    for(const lod of ['near','far']){
      const buf=new GeoBuffer(),r=buildBuilding(buf,b,{ground,lod,yardWorld:world});
      assert.deepEqual(r.warnings,[],String(id));
      assert.ok(r.triangles>0&&r.triangles<=(lod==='far'?60:1500),id+' '+lod);
      for(const k of ['pos','col','uv','nrm'])assert.ok(buf[k].every(Number.isFinite));
    }
  }
});

test('Street views 3250–3266 have a single crown per tree and a paved walk to the porch',()=>{
  for(const [x,z,n] of [[-221.78,-473.52,1],[-252.5,-387.5,0],
      [-246.74,-346.14,1],[-253.22,-433.77,1],[-230.28,-303.12,1]]){
    assert.equal(world.treesNear(x,z,.75).length,n,String(x));
  }
  for(const [x,z] of [[-252.99,-347.22],[-252.94,-342.27]])assert.equal(world.streetSurfaceAt(x,z),SURFACE.PATH);
  const items=planStreets(world,(x,z)=>x>-290&&x<-170&&z>-522&&z<-230?'club':null)
    .get('club').filter(it=>it.source==='club-gardens');
  assert.equal(items.length,5);
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,items);
  assert.ok(buf.triangles>0&&buf.triangles<1500);
  assert.ok(buf.pos.every(Number.isFinite));
});

test('a full-size SUV clears the new driveway fixtures and plantings',()=>{
  for(const id of [214,235,250,257]){
    const [[x,z],[a,c]]=get(id).driveway.path;
    const car=newVehicle('suv',[x,z],Math.atan2(a-x,z-c)),health=car.health;
    const distance=()=>Math.hypot(car.x-x,car.z-z);
    for(let j=0;j<36&&distance()<6;j++)assert.equal(vehicleStep(car,{throttle:.61},world,.1).hits.length,0,String(id));
    assert.equal(car.health,health);
    assert.ok(distance()>=6,String(id));
  }
});
