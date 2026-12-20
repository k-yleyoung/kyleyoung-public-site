import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {fitShawneeDetails} from '../../public/golf/js/shawnee-details.js';
import {GeoBuffer,buildBuilding} from '../../public/golf/js/houses.js';
import {planStreets,buildStreetItems} from '../../public/golf/js/streetkit.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {SURFACE} from '../../public/golf/js/config.js';

const root=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(root.href,null,async u=>new Response(await readFile(new URL(u))));
const {course}=world,env=worldEnv(world);
const homes=course.buildings.filter(b=>b.fit?.shawneeViews);
const house=id=>homes.find(b=>b.id===id);

test('Shawnee preserves entrances and skips repeated fits and shifted footprints',()=>{
  assert.equal(homes.length,15);
  const next={...course};
  fitShawneeDetails(next);
  assert.equal(next.surveyedStreetProps,course.surveyedStreetProps);
  for(const b of homes){
    assert.ok(exteriorAccess(b,env),String(b.id));
    assert.equal(next.buildings.find(x=>x.id===b.id),b);
    const moved={...b,poly:[[0,0],...b.poly.slice(1)],fit:{...b.fit,shawneeViews:null}};
    const local={...course,buildings:[moved]};
    fitShawneeDetails(local);
    assert.equal(local.buildings[0],moved);
    assert.equal(local.surveyedStreetProps,course.surveyedStreetProps);
  }
});

test('the duplex decks and sloping courtyards stay within both mesh budgets',()=>{
  for(const b of homes)for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const result=buildBuilding(buf,b,{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(result.warnings,[],String(b.id));
    assert.ok(result.triangles>0&&result.triangles<=(lod==='near'?1500:60));
  }
  assert.equal(house(60).fit.features.filter(f=>f.kind==='deck-chair').length,2);
  for(const id of [74,90])assert.ok(house(id).fit.features.some(f=>f.kind==='site-stairs'&&f.handrail));
  for(let z=-933;z<-925;z+=.5){
    assert.equal(world.streetSurfaceAt(-218.25,z),SURFACE.PATH);
    assert.ok(!env.blocked(-218.25,z,.47));
  }
});

test('Shawnee batches signed bays, wheel stops and railings by parking court',()=>{
  const items=planStreets(world,()=>1).get(1).filter(p=>p.source==='shawnee-details');
  const courts=items.filter(p=>p.type==='shawnee-court');
  assert.equal(courts.length,3);
  assert.equal(courts.flatMap(c=>c.signs).length,6);
  for(const c of courts){
    const buf=new GeoBuffer();
    buildStreetItems(buf,world,[c]);
    assert.ok(buf.triangles>120&&buf.triangles<920,String(buf.triangles));
    for(const key of ['pos','uv','nrm','col'])assert.ok(buf[key].every(Number.isFinite));
  }
});
