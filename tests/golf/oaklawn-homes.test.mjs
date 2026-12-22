import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { fitOaklawnHomes } from '../../public/golf/js/oaklawn-homes.js';
import { SURFACE } from '../../public/golf/js/config.js';

const data = new URL('../../public/golf/data2/',import.meta.url);
const world = await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world;
const raw=JSON.parse(await readFile(new URL('course.json',data)));
const get=id=>course.buildings.find(b=>b.id===id);
const ids=[280,290,294,320,325,328,329,336,339];

test('Oaklawn fits preserve surveyed lots, prior fits and entrances, and skip different maps',()=>{
  const copy={...course};
  fitOaklawnHomes(copy);
  for (const key of ['photoTrees','treeCrownProfiles','treeSpecies','surveyedStreetProps']) assert.equal(copy[key],course[key]);
  for (const id of ids) {
    const original=raw.buildings.find(b=>b.id===id),b=get(id);
    assert.equal(copy.buildings.find(v=>v.id===id),b);
    for (const key of ['kind','poly','door','roofParts']) assert.deepEqual(b[key],original[key],id+' '+key);
    const ref=b.fit.streetReference??b.fit.yardReference;
    assert.ok(ref.views.length && ref.views.every(v=>(v>=99 && v<=112) || (v>=311 && v<=314)));
    const other={...course,origin:null,buildings:[original]};
    fitOaklawnHomes(other);
    assert.equal(other.buildings[0],original);
  }
  const stale={...raw.buildings.find(b=>b.id===280),poly:[[400,230],[409,230],[409,235]]};
  const prior={...get(290),fit:{streetReference:{street:'other survey'}}};
  const copy2={...course,buildings:[stale,prior]};
  fitOaklawnHomes(copy2);
  assert.equal(copy2.buildings[0],stale);
  assert.equal(copy2.buildings[1],prior);
});

test('Oaklawn gable garages and Meadowlane recesses render at both detail levels',()=>{
  for (const id of ids) for (const lod of ['near','far']){
    const buf=new GeoBuffer();
    const result=buildBuilding(buf,get(id),{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(result.warnings,[],String(id));
    assert.ok(result.triangles>0 && result.triangles<=(lod==='near'?1500:60),id+' '+result.triangles);
    for (const key of ['pos','nrm','col','uv']) assert.ok(buf[key].every(Number.isFinite));
  }
  const end=get(290).fit.features.filter(f=>f.face==='right');
  assert.equal(end.filter(f=>f.kind==='garage-door').length,2);
  assert.ok(end.some(f=>f.gable && f.shutters && f.kind==='window'));
  for (const id of [320,329]) assert.ok(get(id).fit.features.some(f=>
    f.kind==='garage-door' && f.openDepth>=4 && f.wallAt?.length===2));
  // 294 keeps its surveyed features; its two dormers and the pale board between them are redrawn from photo 3883.
  const own=f=>f.kind!=='dormer'&&f.kind!=='cladding';
  assert.deepEqual(get(294).fit.features.filter(own),raw.buildings.find(b=>b.id===294).fit.features.filter(own));
  assert.equal(get(294).fit.features.filter(f=>f.kind==='dormer').length,2);
});

test('Every drive connects to the road and all pavement edges clear trees and buildings',()=>{
  const env=worldEnv(world);
  for (const id of ids) for (const [kind,spec,min] of buildingPavements(get(id))){
    const [[x,z],[a,c]]=spec.path,k=.5/Math.hypot(a-x,c-z);
    if(kind==='driveway') assert.equal(world.streetSurfaceAt(x+(x-a)*k,z+(z-c)*k),SURFACE.ROAD,String(id));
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

test('West course garden crowns stand on unpaved ground, clear of existing trunks',()=>{
  const props=course.surveyedStreetProps.filter(p=>p.source==='oaklawn');
  assert.equal(props.length,3);
  for (const {x,z} of props) {
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    assert.equal(world.treesNear(x,z,1).length,0);
    assert.ok(!world.buildingAt(x,z));
  }
  assert.ok(course.treeSpecies.some(([x,z,id])=>x===-491.5 && z===-201.5 && id==='pine'));
  for(const [x,z] of [[-498.12,-222.61],[-483.1,39.7],[-481.53,2.58]]){
    assert.ok(course.treeCrownProfiles.some(([a,c])=>a===x && c===z));
    assert.ok(!world.buildingAt(x,z));
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH,[x,z].join());
    assert.equal(world.treesNear(x,z,3).length,1,[x,z].join());
  }
});
