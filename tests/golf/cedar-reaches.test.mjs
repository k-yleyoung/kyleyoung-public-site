import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { exteriorAccess } from '../../public/golf/js/interiors.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { fitCedarReaches } from '../../public/golf/js/cedar-reaches.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const w=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=w,env=worldEnv(w),ground=(x,z)=>w.heightAt(x,z);
const original=JSON.parse(await readFile(new URL('course.json',data)));
const get=(id,map=course)=>map.buildings.find(b=>b.id===id);

test('deep lots keep aerial outlines and clear entry points without duplicate paving',()=>{
  const copy={...course};
  fitCedarReaches(copy);
  for(const key of ['buildings','features','mownLawns','frontagePavement'])assert.equal(copy[key],course[key]);
  for(const id of [56,66,113,137]){
    const b=get(id),raw=get(id,original);
    assert.equal(b.fit.reachesAerial,'MSDIS 2023');
    for(const key of ['poly','front','door','roofParts'])assert.deepEqual(b[key],raw[key]);
    const [x,z]=exteriorAccess(b,env);
    assert.ok(!env.blocked(x,z,.31),String(id));
    for(const lod of ['near','far']){
      const mesh=new GeoBuffer();
      const report=buildBuilding(mesh,b,{ground,yardWorld:w,lod});
      assert.deepEqual(report.warnings,[],String(id));
      assert.ok(report.triangles>0&&report.triangles<=(lod==='near'?1500:60),id+' '+lod+' '+report.triangles);
      for(const key of ['pos','nrm','uv','col'])assert.ok(mesh[key].every(Number.isFinite));
    }
  }
});

for(const [id,x,z,h] of [[56,-686.64,-971.05,-.56],[66,-544.15,-983.89,-2.54],
  [113,-699,-827,-.33],[137,-611,-782,-1.69]]){
  test('SUV clears driveway at '+id,()=>{
    const v=newVehicle('suv',[x,z],h);
    for(let i=0;i<240&&Math.hypot(v.x-x,v.z-z)<4.8;i++)assert.equal(vehicleStep(v,{throttle:.65},w,1/60).hits.length,0);
    assert.ok(Math.hypot(v.x-x,v.z-z)>3);
    assert.ok([SURFACE.PATH,SURFACE.ROAD].includes(w.streetSurfaceAt(v.x,v.z)));
  });
}
