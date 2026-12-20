import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { exteriorAccess } from '../../public/golf/js/interiors.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { fitComancheDetails } from '../../public/golf/js/comanche-details.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const w=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=w,env=worldEnv(w),ground=(x,z)=>w.heightAt(x,z);
const original=JSON.parse(await readFile(new URL('course.json',data)));
const get=(id,map=course)=>map.buildings.find(b=>b.id===id);
const ids=[134,135,136,145,146,147,173,183];
test('Comanche and Broken Arrow keep entrances and surveyed geometry',()=>{
  const copy={...course};
  fitComancheDetails(copy);
  for(const key of ['buildings','features','photoTrees','frontagePavement','surveyedStreetProps'])
    assert.equal(copy[key],course[key]);
  for(const id of ids){
    const b=get(id);
    assert.ok(b.fit.detailViews.length);
    for(const key of ['poly','door','driveways','front','roofParts'])assert.deepEqual(b[key],get(id,original)[key]);
    const [x,z]=exteriorAccess(b,env);
    assert.ok(!env.blocked(x,z,.31),id+' entrance');
  }
});
for(const id of ids)test('openings and mesh budget at '+id,()=>{
  for(const lod of ['near','far']){
    const mesh=new GeoBuffer();
    const report=buildBuilding(mesh,get(id),{ground,yardWorld:w,lod});
    assert.deepEqual(report.warnings,[]);
    assert.ok(report.triangles>0&&report.triangles<=(lod==='near'?1500:60),String(report.triangles));
    for(const key of ['pos','nrm','uv','col'])assert.ok(mesh[key].every(Number.isFinite));
  }
});
for(const p of course.frontagePavement.filter(p=>p.source==='comanche-details')){
  const [[[a,b],[c,d]],[[e,f],[g,h]]]=p.sections;
  const x=(a+c)/2,z=(b+d)/2,yaw=Math.atan2(e+g-a-c,b+d-f-h);
  test('SUV clears apron near '+Math.round(x)+','+Math.round(z),()=>{
    const car=newVehicle('suv',[x-Math.sin(yaw)*2,z+Math.cos(yaw)*2],yaw);
    for(let i=0;i<200&&Math.hypot(car.x-x,car.z-z)<3.51;i++)
      assert.equal(vehicleStep(car,{throttle:.67},w,1/60).hits.length,0);
    assert.ok(Math.hypot(car.x-x,car.z-z)>3.4);
    assert.equal(w.streetSurfaceAt(car.x,car.z),SURFACE.PATH);
  });
}

test('the side garages have a clear approach and the original oak is off the parking court',()=>{
  const bays=id=>get(id).fit.features.filter(f=>f.kind==='garage-door'&&f.face==='right');
  assert.equal(bays(173).length,2);
  assert.ok(bays(173).some(f=>f.openDepth>2.5));
  assert.ok(bays(183).some(f=>f.w>5));
  assert.ok(!env.blocked(-236.5,-621.5,1.09));
  for(const [x,z] of [[-237,-627.85],[-237,-631.1],[-220,-584.1]]){
    assert.equal(w.streetSurfaceAt(x,z),SURFACE.PATH);
    assert.ok(!env.blocked(x,z,1.08));
  }
  assert.equal(course.frontagePavement.filter(p=>p.source==='comanche-details').length,8);
});
