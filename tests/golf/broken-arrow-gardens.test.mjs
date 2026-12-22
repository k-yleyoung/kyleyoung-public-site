import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {fitBrokenArrowGardens} from '../../public/golf/js/broken-arrow-gardens.js';
import {GeoBuffer,buildBuilding} from '../../public/golf/js/houses.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {worldEnv} from '../../public/golf/js/avatar.js';

const root=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(root.href,null,async u=>new Response(await readFile(new URL(u))));
const {course}=world,env=worldEnv(world);
const raw=JSON.parse(await readFile(new URL('course.json',root)));
const matches=[[185,3478],[175,3506],[173,3317],[183,3507],[170,3509],[171,3318],[184,3319]];
const house=id=>course.buildings.find(b=>b.id===id);

test('Broken Arrow garden details preserve the survey and all playable entrances',()=>{
  const copy={...course};
  fitBrokenArrowGardens(copy);
  for(const k of ['buildings','photoTrees','roads','surveyedStreetProps'])assert.equal(copy[k],course[k]);
  for(const [id,view] of matches){
    const b=house(id),old=raw.buildings.find(p=>p.id===id);
    assert.equal(b.fit.arrowGardenViews[0],view);
    // Photo 3506: the entry and the rooms at the right of 175 stand back 1.6 m behind the garages.
    if(id===175){
      assert.deepEqual(b.poly.slice(0,4),old.poly.slice(0,4));
      assert.deepEqual(b.poly.slice(7),old.poly.slice(5));
      assert.equal(b.poly.length,old.poly.length+2);
      assert.ok(b.fit.brickVariation&&b.fit.streetDetails.length===18);
    }else assert.deepEqual(b.poly,old.poly,id+' poly');
    for(const k of ['front','roofParts','door','kind'])assert.deepEqual(b[k],old[k],id+' '+k);
    const [x,z]=exteriorAccess(b,env);
    assert.ok(!env.blocked(x,z,.31),id+' front door');
    const stale={...b,poly:[[0,0],...b.poly.slice(1)],fit:{...b.fit,arrowGardenViews:null}};
    const local={...course,buildings:[stale]};
    fitBrokenArrowGardens(local);
    assert.equal(local.buildings[0],stale);
  }
});

test('the duplex, raised deck and garage returns retain their different openings',()=>{
  const features=(id,k)=>house(id).fit.features.filter(f=>f.kind===k);
  assert.equal(features(171,'porch').filter(f=>f.deckColour&&f.stepRails&&f.skirt==='lattice').length,2);
  assert.ok(features(185,'porch').some(f=>f.skirt==='lattice'&&f.stepSide==='left'));
  assert.ok(features(173,'garage-door').some(f=>f.openDepth>2.5));
  assert.equal(features(175,'garage-door').length,2);
  assert.ok(house(175).fit.streetDetails.some(d=>d.near&&d.at));
});

test('measured houses stay inside the near and far mesh budgets',()=>{
  for(const [id] of matches)for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const r=buildBuilding(buf,house(id),{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(r.warnings,[],String(id));
    assert.ok(r.triangles>0&&r.triangles<=(lod==='near'?1500:60),id+' '+r.triangles);
    for(const key of ['pos','nrm','col','uv'])assert.ok(buf[key].every(Number.isFinite));
    assert.ok(buf.idx.every(i=>i>=0&&i<buf.mat.length));
  }
});
