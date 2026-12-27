import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {fitClubReaches} from '../../public/golf/js/club-reaches.js';
import {GeoBuffer,buildBuilding} from '../../public/golf/js/houses.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {SURFACE} from '../../public/golf/js/config.js';
import {planStreets,buildStreetItems} from '../../public/golf/js/streetkit.js';
import { assertSameDrive } from './carried-drive.mjs';

const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world,env=worldEnv(world),ground=(x,z)=>world.heightAt(x,z);
const raw=JSON.parse(await readFile(new URL('course.json',data)));

test('the three western roofs keep their footprints and accessible doors across both levels of detail',()=>{
  const copy={...course};
  fitClubReaches(copy);
  assert.equal(copy.features,course.features);
  assert.equal(copy.mownLawns,course.mownLawns);
  for(const id of [188,226,291]){
    const b=course.buildings.find(b=>b.id===id),src=raw.buildings.find(b=>b.id===id);
    assert.equal(b.fit.clubAerial,'MSDIS 2023');
    for(const f of b.fit.features.filter(v=>v.kind==='yard-shrub')){
      assert.equal(world.streetSurfaceAt(...f.c),SURFACE.ROUGH);
      assert.equal(world.treesNear(...f.c,.74).length,0);
    }
    for(const k of ['poly','door','front','kind'])assert.deepEqual(b[k],src[k]);
    if(src.driveway)assertSameDrive(b.driveway,src.driveway,id); else assert.equal(b.driveway,src.driveway);
    assert.equal(copy.buildings.find(v=>v.id===id),b);
    const [x,z]=exteriorAccess(b,env);
    assert.equal(env.blocked(x,z,.29),false);
    for(const lod of ['near','far']){
      const buf=new GeoBuffer();
      const result=buildBuilding(buf,b,{ground,lod,yardWorld:world});
      assert.deepEqual(result.warnings,[],String(id));
      assert.ok(result.triangles>0&&result.triangles<=(lod==='far'?60:1200));
      assert.ok(buf.pos.every(Number.isFinite));
    }
  }
});

test('the Cedar Crest turnarounds meet existing concrete service roads, with a separate Oaklawn walk',()=>{
  const items=planStreets(world,(x,z)=>x<-549&&x>-735&&z<-140&&z>-615?'west':null)
    .get('west').filter(p=>p.source==='club-reaches');
  assert.equal(items.length,3);
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,items);
  assert.ok(buf.pos.length&&buf.pos.every(Number.isFinite));
  for(const [x,z] of [[-692,-584],[-686,-586],[-695,-487],[-691,-482],[-580,-176.4],[-571,-160.8],[-569.7,-160.11]]){
    assert.ok([SURFACE.PATH,SURFACE.ROAD].includes(world.streetSurfaceAt(x,z)),x+' '+z);
    assert.equal(env.blocked(x,z,.37),false,x+' '+z);
  }
});
