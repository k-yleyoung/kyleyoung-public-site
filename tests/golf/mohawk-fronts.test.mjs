import { surveyedYardSolids } from '../../public/golf/js/dale-yard.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { fitMohawkFronts } from '../../public/golf/js/mohawk-fronts.js';
import { SURFACE } from '../../public/golf/js/config.js';

const data = new URL('../../public/golf/data2/',import.meta.url);
const world = await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world;
const raw=JSON.parse(await readFile(new URL('course.json',data)));
const get=id=>course.buildings.find(b=>b.id===id);
const ids=[29,30,31,32,33,36,37,39,41,42,88,88012003];
const mesh=(id,lod='near')=>{
  const buf=new GeoBuffer();
  const stats=buildBuilding(buf,get(id),{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
  return {buf,...stats};
};

test('Mohawk keeps the recorded outlines, service entrances and measured roof data',()=>{
  const copy={...course};
  fitMohawkFronts(copy);
  for(const key of ['places','surveyedStreetProps','photoTreeExclusions','treeCrownProfiles','frontageGrass','mownLawns'])
    assert.equal(copy[key],course[key]);
  for(const id of ids){
    const b=get(id), original=raw.buildings.find(v=>v.id===id);
    assert.equal(copy.buildings.find(v=>v.id===id),b);
    for(const key of ['kind','name','poly','door','roofParts']) assert.deepEqual(b[key],original[key],id+' '+key);
    const {views,camera:[x,z]}=b.fit.streetReference;
    assert.ok(views.length && views.every(n=>n>=3413 && n<=3831));
    assert.ok(b.poly.some(([a,c])=>Math.hypot(x-a,z-c)<39));
    for(const stale of [{...original,poly:[[1,2],[3,4],[5,6]]},{...original,roofParts:[]}]){
      const other={...course,buildings:[stale]};
      fitMohawkFronts(other);
      assert.equal(other.buildings[0],stale);
      assert.equal(other.treeCrownProfiles,course.treeCrownProfiles);
    }
  }
  const other={...raw,origin:null};
  fitMohawkFronts(other);
  assert.equal(other.buildings,raw.buildings);
});

test('Mohawk renders with finite geometry in both detail levels',()=>{
  for (const id of ids) for (const lod of ['near','far']){
    const result=mesh(id,lod);
    assert.deepEqual(result.warnings,[],String(id));
    assert.ok(result.triangles>0 && result.triangles<=(lod==='near'?1500:60),id+' '+result.triangles);
    for(const key of ['pos','nrm','col','uv']) assert.ok(result.buf[key].every(Number.isFinite));
  }
});

test('the upper duplex glass sits behind the front hip roof and both stalls meet concrete',()=>{
  const {buf,floor}=mesh(33),front=[];
  for(let i=0;i<buf.mat.length;i++){
    const [x,y,z]=buf.pos.slice(i*3,i*3+3);
    if(buf.mat[i]===MAT.GLASS && y>floor+3 && z<-1053) front.push([x,z]);
  }
  assert.equal(front.length,8);
  assert.ok(front.every(([,z])=>z>-1055 && z<-1054.6));
  assert.equal(get(33).fit.parts[1].ridge,get(33).roofParts[0].ridge);
  for(const x of [66.41,70.09]) assert.equal(world.streetSurfaceAt(x,-1058.15),SURFACE.PATH);
  assert.equal(get(36).fit.features.find(f=>f.kind==='garage-door').face,'right');
  assert.equal(get(39).fit.features.filter(f=>f.kind==='garage-door').length,2);
  assert.equal(surveyedYardSolids(get(39)).length,2);
  assert.equal(surveyedYardSolids(get(32)).length,4);
  assert.equal(get(32).style.roofMaterial,'metal');
  assert.deepEqual(mesh(31).signs,[]);
});

test('Mohawk approaches connect to the street with no tree trunks or building corners in the pavement',()=>{
  const env=worldEnv(world);
  for(const id of ids) for(const [kind,spec,min] of buildingPavements(get(id))){
    const [[x,z],[a,c]]=spec.path, k=.5/Math.hypot(a-x,c-z);
    if(kind==='driveway') assert.equal(world.streetSurfaceAt(x+(x-a)*k,z+(z-c)*k),SURFACE.ROAD,String(id));
    if (kind==='driveway') {
      const angle=Math.atan2(a-x,z-c);
      const car=newVehicle('suv',[x-3.1*Math.sin(angle),z+3.1*Math.cos(angle)],angle);
      const health=car.health;
      for (let j=0;j<145;j++) {
        const step=vehicleStep(car,{throttle:.65},world,1/60);
        assert.equal(step.hits.length,0,String(id));
        if (Math.hypot(car.x-x,car.z-z)>3.55) break;
      }
      assert.equal(car.health,health);
      assert.equal(world.streetSurfaceAt(car.x,car.z),SURFACE.PATH,String(id));
    }
    const stations=pavementStations(spec,min);
    for(const [i,p] of stations.entries()){
      const msg=id+' '+kind+' '+i;
      if(i>0 && i<stations.length-1) assert.ok([SURFACE.PATH,SURFACE.ROAD].includes(world.streetSurfaceAt(p.x,p.z)),msg);
      assert.equal(world.treesNear(p.x,p.z,p.width/2+.4).length,0,msg);
      for(const side of [-.5,0,.5])assert.ok(!world.buildingAt(p.x+p.nx*side*p.width,p.z+p.nz*side*p.width),msg);
      if(kind==='driveway' && i+5<stations.length)assert.ok(!env.blocked(p.x,p.z,1.04),msg);
    }
  }
});

test('the hydrant and line pole stand in the verge away from tree trunks',()=>{
  const items=planStreets(world,(x,z)=>x>420&&x<530&&z<-1050&&z>-1098?'verge':null).get('verge')
    .filter(item=>item.source==='mohawk-fronts');
  assert.deepEqual(items.map(i=>i.type).sort(),['hydrant','pole']);
  for(const {x,z} of items){
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    assert.equal(world.treesNear(x,z,1).length,0);
    assert.ok(!world.buildingAt(x,z));
  }
});
