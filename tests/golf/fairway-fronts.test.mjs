import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { planStreets, buildStreetItems } from '../../public/golf/js/streetkit.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { fitFairwayFronts } from '../../public/golf/js/fairway-fronts.js';
import { SURFACE } from '../../public/golf/js/config.js';

const data = new URL('../../public/golf/data2/',import.meta.url);
const world = await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world;
const raw=JSON.parse(await readFile(new URL('course.json',data)));
const get=id=>course.buildings.find(b=>b.id===id);
const ids=[261,268,269,271,272,273,274,275,281,289,295,301];
const mesh=(id,lod='near')=>{
  const buf=new GeoBuffer();
  const stats=buildBuilding(buf,get(id),{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
  return {buf,...stats};
};

test('Fairway keeps footprints, entrances and services and skips unrelated or already fitted maps',()=>{
  const copy={...course};
  fitFairwayFronts(copy);
  for(const key of ['places','surveyedStreetProps','treeCrownProfiles','photoTrees','frontageGrass','mownLawns'])
    assert.equal(copy[key],course[key]);
  for(const id of ids){
    const b=get(id),original=raw.buildings.find(v=>v.id===id);
    assert.equal(copy.buildings.find(v=>v.id===id),b);
    for(const key of ['kind','name','poly','door','roofParts']) assert.deepEqual(b[key],original[key],id+' '+key);
    const ref=b.fit.streetReference??b.fit.yardReference;
    assert.ok(ref.views.length && ref.views.every(v=>v>=3260 && v<=3502));
    const other={...course,origin:null,buildings:[original]};
    fitFairwayFronts(other);
    assert.equal(other.buildings[0],original);
  }
  const stale={...raw.buildings.find(b=>b.id===274),poly:[[400,230],[409,230],[409,235]]};
  const other={...course,buildings:[stale]};
  fitFairwayFronts(other);
  assert.equal(other.buildings[0],stale);
  for(const p of [[-239.2,-282.3],[95.6,-314.9]]){
    const match=v=>v.pos?.[0]===p[0] && v.pos[1]===p[1];
    assert.deepEqual(course.places.find(match),{...raw.places.find(match),monument:false});
  }
});

test('Fairway facades, garages and sloped offices stay within near and distant geometry limits',()=>{
  for (const id of ids) for (const lod of ['near','far']){
    const result=mesh(id,lod);
    assert.deepEqual(result.warnings,[],String(id));
    assert.ok(result.triangles>0 && result.triangles<=(lod==='near'?1500:60),id+' '+result.triangles);
    for(const key of ['pos','nrm','col','uv']) assert.ok(result.buf[key].every(Number.isFinite));
  }
  const corner=get(274);
  assert.equal(corner.fit.parts[0].type,'hip');
  assert.equal(corner.front,3*Math.PI/4);
  assert.ok(corner.fit.features.some(f=>f.kind==='garage-door' && f.face==='right'));
  assert.deepEqual(mesh(268).signs,[]);
  assert.equal(get(268).fit.features.filter(f=>f.kind==='window'&&f.face==='front').length,8);
});

test('upper glass sits on the recessed north wall and both steep roof panes have level sills',()=>{
  const glass=id=>{
    const {buf}=mesh(id),out=[];
    for(let i=0;i<buf.mat.length;i++) if(buf.mat[i]===MAT.GLASS) out.push(buf.pos.slice(i*3,i*3+3));
    return out;
  };
  const upper=glass(281).filter(([x,y])=>x<-284 && y>241);
  assert.equal(upper.length,4);
  assert.ok(upper.every(([x,y,z])=>z>-244.2 && z<-243.92));
  const panes=glass(275);
  for(const f of get(275).fit.features.filter(f=>f.kind==='skylight')){
    const heights=panes.filter(([x,y,z])=>Math.hypot(x-f.pos[0],z-f.pos[1])<.85).map(p=>p[1]).sort((a,b)=>a-b);
    assert.equal(heights.length,4);
    assert.ok(heights[1]-heights[0]<.01 && heights[3]-heights[2]<.01 && heights[2]-heights[1]>.6);
  }
});

test('Fairway approaches connect to the street with no tree trunks or building corners in the pavement',()=>{
  const env=worldEnv(world);
  for(const id of ids) for(const [kind,spec,min] of buildingPavements(get(id))){
    const [[x,z],[a,c]]=spec.path, k=.5/Math.hypot(a-x,c-z);
    if(kind==='driveway') assert.equal(world.streetSurfaceAt(x+(x-a)*k,z+(z-c)*k),SURFACE.ROAD,String(id));
    // Cross the actual rolled curb at low speed. At the short diagonal
    // drive, aim for the garage rather than the apron’s flared first metre.
    if (kind==='driveway' && [274,271,272,275,281,289,301].includes(id)) {
      const [tx,tz]=id===274?spec.path.at(-1):spec.path[1];
      const angle=Math.atan2(tx-x,z-tz);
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

test('the driveway hoop stands in the grass and faces the apron, clear of the car lane',()=>{
  const items=planStreets(world,(x,z)=>x>-245&&x<150&&z<-260&&z>-310?'verge':null).get('verge')
    .filter(item=>item.source==='fairway');
  assert.equal(items.length,5);
  for(const it of items){
    assert.equal(world.streetSurfaceAt(it.x,it.z),SURFACE.ROUGH);
    assert.equal(world.treesNear(it.x,it.z,1).length,0);
    assert.ok(!world.buildingAt(it.x,it.z));
  }
  const hoop=items.find(it=>it.type==='park-drive-goal');
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,[hoop]);
  assert.ok(buf.triangles>100 && buf.pos.every(Number.isFinite));
  const backboard=buf.pos.filter((_,i)=>i%3===2 && buf.pos[i-1]>world.heightAt(hoop.x,hoop.z)+3.7);
  assert.ok(backboard.length && backboard.every(z=>z<hoop.z-.42));
});
