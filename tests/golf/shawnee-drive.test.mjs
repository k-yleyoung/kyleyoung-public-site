import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { fitShawneeDrive } from '../../public/golf/js/shawnee-drive.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world;
const raw=JSON.parse(await readFile(new URL('course.json',data)));
const ids=[34,35,46,47,55,60,64,70,74,79,80,90,91,96,99,103,118];
const get=id=>course.buildings.find(b=>b.id===id);
const houses=ids.map(get);

test('Shawnee preserves measured foundations, entrances and previous surveys',()=>{
  const copy={...course};
  fitShawneeDrive(copy);
  for(const key of ['photoTrees','treeCrownProfiles','surveyedStreetProps','mownLawns','frontageGrass'])
    assert.equal(copy[key],course[key]);
  for (const b of houses) {
    const original=raw.buildings.find(o=>o.id===b.id);
    for(const key of ['poly','door','roofParts','front','kind']) assert.deepEqual(b[key],original[key],b.id+' '+key);
    assert.equal(copy.buildings.find(o=>o.id===b.id),b);
    assert.equal(b.fit.streetReference.street,'Shawnee Drive');
    assert.ok(b.fit.streetReference.views.length);
    const wrongMap={...course,origin:null,buildings:[original]};
    fitShawneeDrive(wrongMap);
    assert.equal(wrongMap.buildings[0],original);
  }
  const moved={...raw.buildings.find(b=>b.id===34),poly:[[-267,-1043],[-266,-1043],[-266,-1044]]};
  const changed={...course,buildings:[moved]};
  fitShawneeDrive(changed);
  assert.equal(changed.buildings[0],moved);
});

test('Clapboard gable returns and paired porches stay within both geometry budgets',()=>{
  for(const b of houses) for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const result=buildBuilding(buf,b,{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(result.warnings,[],String(b.id));
    assert.ok(result.triangles>0 && result.triangles<=(lod==='near'?1500:60),b.id+' '+result.triangles);
    for(const k of ['pos','nrm','col','uv']) assert.ok(buf[k].every(Number.isFinite));
  }
  for(const id of [47,60,64,70,74,79,90,91,96,99,118]){
    assert.equal(get(id).style.wall2?.where,'gables');
    assert.equal(get(id).fit.features.filter(f=>f.kind==='porch').length,2);
  }
  assert.ok(get(99).fit.features.some(f=>f.kind==='garage-door'&&f.openDepth>4&&f.wallAt));
});

test('All three parking courts and garage drives reach the street without clipping trunks or walls',()=>{
  for(const b of houses) for(const [kind,spec,min] of buildingPavements(b)) {
    const [[x,z],[a,c]]=spec.path, k=.5/Math.hypot(a-x,c-z);
    if(kind==='driveway'){
      assert.equal(world.streetSurfaceAt(x+(x-a)*k,z+(z-c)*k),SURFACE.ROAD,String(b.id));
      const angle=Math.atan2(a-x,z-c);
      const car=newVehicle('suv',[x-3.1*Math.sin(angle),z+3.1*Math.cos(angle)],angle);
      for(let j=0;j<145;j++){
        const step=vehicleStep(car,{throttle:.65},world,1/60);
        assert.equal(step.hits.length,0,String(b.id));
        if(Math.hypot(car.x-x,car.z-z)>3.55) break;
      }
      assert.equal(world.streetSurfaceAt(car.x,car.z),SURFACE.PATH,String(b.id));
    }
    const stations=pavementStations(spec,min);
    assert.ok(stations.length>1);
    for(const [i,p] of stations.entries()) {
      const msg=b.id+' '+kind+' '+i;
      if(i>0 && i<stations.length-1) assert.ok([SURFACE.PATH,SURFACE.ROAD].includes(world.streetSurfaceAt(p.x,p.z)),msg);
      assert.equal(world.treesNear(p.x,p.z,p.width/2+.4).length,0,msg);
      for(const side of [-.5,0,.5])assert.ok(!world.buildingAt(p.x+p.nx*side*p.width,p.z+p.nz*side*p.width),msg);
    }
  }
});

test('Shawnee service poles and hydrant stay on the grass verge',()=>{
  const items=planStreets(world,(x,z)=>x>-240&&x<-230&&z>-1030&&z<-840?'verge':null).get('verge')
    .filter(it=>it.source==='shawnee');
  assert.equal(items.length,7);
  for(const it of items){
    assert.equal(world.streetSurfaceAt(it.x,it.z),SURFACE.ROUGH);
    assert.equal(world.treesNear(it.x,it.z,1).length,0);
    assert.ok(!world.buildingAt(it.x,it.z));
  }
});
