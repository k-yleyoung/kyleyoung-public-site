import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {fitBrennanGardens} from '../../public/golf/js/brennan-gardens.js';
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

const sites=[[243,3296],[244,3299],[246,3303],[247,3302],[256,3295],[259,3304]];
test('all six Brennan fronts preserve the surveyed structures and both detail budgets',()=>{
  const copy={...course};
  fitBrennanGardens(copy);
  for(const k of ['photoTrees','treeCrownProfiles','photoTreeExclusions','surveyedStreetProps'])
    assert.equal(copy[k],course[k]);
  for(const [id,ref] of sites){
    const b=get(id),original=raw.buildings.find(v=>v.id===id);
    assert.equal(copy.buildings.find(v=>v.id===id),b);
    assert.ok(b.fit.brennanGardenViews.includes(ref));
    for(const key of ['poly','front','kind','door','entryWalk','roofParts'])
      assert.deepEqual(b[key],original[key],id+' '+key);
    for(const lod of ['near','far']){
      const mesh=new GeoBuffer(),r=buildBuilding(mesh,b,{ground,lod,yardWorld:world});
      assert.deepEqual(r.warnings,[],String(id));
      assert.ok(r.triangles>0&&r.triangles<=(lod==='near'?1500:60),String(id));
      for(const key of ['pos','nrm','uv','col'])assert.ok(mesh[key].every(Number.isFinite));
    }
  }
});

test('the driveway hoop and garden clumps build off the pavement and fit the street budget',()=>{
  const items=planStreets(world,(x,z)=>x>-225&&x<-80&&z>-415&&z<-325?'br':null)
    .get('br').filter(p=>p.source==='brennan-gardens'||p.feature?.kind==='yard-shrub'&&
      [256,259].some(id=>get(id).fit.features.includes(p.feature)));
  assert.equal(items.filter(p=>p.type==='park-drive-goal').length,1);
  assert.equal(items.length,8);
  for(const p of items){
    const [x,z]=p.feature?.c??[p.x,p.z];
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    assert.equal(world.treesNear(x,z,.71).length,0);
  }
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,items);
  assert.ok(buf.triangles>0&&buf.triangles<1800);
  assert.ok(buf.pos.every(Number.isFinite));
});

test('tree and hedge edits clear the walks, leave the old oak and keep the garages reachable',()=>{
  for(const [x,z,n] of [[-152.5,-391.5,1],[-148.5,-388.5,0],[-151.5,-385.5,0],
    [-119.35,-394.41,1],[-114.729,-365.86,1],[-106.87,-365.91,1]])
    assert.equal(world.treesNear(x,z,.48).length,n,String(x));
  for(let z=-394.86;z<-389.85;z+=.24)for(const x of [-98.43,-97.45])
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
  for(const [id] of sites){
    const b=get(id),[u,v]=exteriorAccess(b,env);
    assert.equal(env.blocked(u,v,.29),false,String(id));
    const [[x,z],[a,c]]=b.driveway.path;
    const car=newVehicle('suv',[x,z],Math.atan2(a-x,z-c)),health=car.health;
    const distance=()=>Math.hypot(car.x-x,car.z-z);
    for(let j=0;j<36&&distance()<6;j++)assert.equal(vehicleStep(car,{throttle:.61},world,.1).hits.length,0,String(id));
    assert.ok(distance()>=6,String(id));
    assert.equal(car.health,health);
  }
});
