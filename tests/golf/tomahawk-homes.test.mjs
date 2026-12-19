import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { fitTomahawkHomes } from '../../public/golf/js/tomahawk-homes.js';

const data = new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world;
const ids=[52,54,67,69,84,98,122,141,148,151,158,160,164,167,181];
const raw=JSON.parse(await readFile(new URL('course.json',data)));
const house=id=>course.buildings.find(b=>b.id===id);
const env=worldEnv(world);

test('Tomahawk keeps the measured envelopes, entries and prior duplex surveys',()=>{
  for(const id of ids){
    const b=house(id), source=raw.buildings.find(p=>p.id===id);
    for(const k of ['poly','door','roofParts','front']) assert.deepEqual(b[k],source[k],id+' '+k);
    const {views,camera:[x,z]}=b.fit.streetReference;
    assert.ok(views.length && views.every(i=>i>=3369 && i<=3389 || i>=3421 && i<=3433));
    assert.ok(b.poly.some(([u,v])=>Math.hypot(u-x,v-z)<39));
    const stale={...source,poly:[[3,2],...source.poly.slice(1)]};
    const local={...course,buildings:[stale,b]};
    fitTomahawkHomes(local);
    assert.equal(local.buildings[0],stale);
    assert.equal(local.buildings[1],b);
    assert.equal(local.mownLawns,course.mownLawns);
    assert.equal(local.surveyedStreetProps,course.surveyedStreetProps);
  }
  assert.deepEqual(house(114).fit.streetReference.views,[650,651]);
  assert.deepEqual(house(124).fit.streetReference.views,[649,650]);
});

test('photographed roof levels, double doors, upper landing and timber ramp render at both budgets',()=>{
  for(const id of ids)for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const r=buildBuilding(buf,house(id),{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(r.warnings,[],String(id));
    assert.ok(r.triangles>0 && r.triangles<=(lod==='near'?1500:60),id+' '+r.triangles);
    for(const key of ['pos','nrm','col','uv']) assert.ok(buf[key].every(Number.isFinite));
  }
  assert.ok(house(158).fit.parts[0].eave>house(158).fit.parts[1].eave+1);
  assert.equal(house(181).fit.features.filter(f=>f.kind==='garage-door').length,2);
  assert.ok(house(69).fit.features.some(f=>f.ramp?.length>4));
  assert.ok(house(141).fit.features.some(f=>f.floorOffset>3));
});

test('approaches start at the road or shared apron and reach the garage without clipping another footprint',()=>{
  for(const id of ids){
    const d=house(id).driveway;
    if(id===54) continue; // Walk-up entry beside the existing detached garage.
    const end=d.path.at(-1);
    assert.equal(world.streetSurfaceAt(...d.path[0]),id===164?SURFACE.PATH:SURFACE.ROAD,String(id));
    for(let i=1;i<d.path.length;i++){
      const [x,z]=d.path[i-1],[u,v]=d.path[i];
      for(let j=0;j<=15;j++){
        const a=x+(u-x)*j/15,b=z+(v-z)*j/15;
        assert.ok(!world.buildingAt(a,b),String(id));
        if(Math.hypot(a-end[0],b-end[1])>2.8) assert.equal(env.blocked(a,b,1.04),false,id+' '+a+','+b);
      }
    }
  }
});

test('east utility line continues from Mohawk and clears trees, driveways and road pavement',()=>{
  const poles=planStreets(world,()=>1).get(1).filter(p=>p.source==='tomahawk-east');
  assert.equal(poles.length,11);
  for(const [i,p] of poles.entries()){
    assert.equal(world.streetSurfaceAt(p.x,p.z),SURFACE.ROUGH);
    assert.equal(world.treesNear(p.x,p.z,1).length,0);
    assert.ok(Math.hypot(p.x-p.prev.x,p.z-p.prev.z)<50);
    if(i)assert.equal(p.prev,poles[i-1]);
    else assert.ok(world.course.surveyedStreetProps.includes(p.prev));
  }
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,poles);
  assert.ok(buf.mat.includes(MAT.WOOD) && buf.pos.every(Number.isFinite));
});
