import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {fitAdamGardens} from '../../public/golf/js/adam-gardens.js';
import {GeoBuffer,buildBuilding} from '../../public/golf/js/houses.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {worldEnv} from '../../public/golf/js/avatar.js';

const root=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(root.href,null,async u=>new Response(await readFile(new URL(u))));
const {course}=world,env=worldEnv(world);
const raw=JSON.parse(await readFile(new URL('course.json',root)));
const matches=[[61,3409],[65,3404],[76,3411],[77,3402],[89,3396],[121,3393]];
const house=id=>course.buildings.find(b=>b.id===id);

test('street views register once, without moving footprints, roofs or playable entrances',()=>{
  for(const [id,view] of matches){
    const b=house(id),old=raw.buildings.find(p=>p.id===id);
    assert.equal(b.fit.adamGardenViews[0],view);
    for(const k of ['poly','front','roofParts','door','kind'])assert.deepEqual(b[k],old[k],id+' '+k);
    assert.ok(exteriorAccess(b,env),String(id));
    const stale={...b,poly:[[0,0],...b.poly.slice(1)],fit:{...b.fit,adamGardenViews:null}};
    const local={...course,buildings:[stale,b]};
    fitAdamGardens(local);
    assert.equal(local.buildings[0],stale);
    assert.equal(local.buildings[1],b);
  }
});

test('Adam details respect near and distant geometry limits',()=>{
  for(const [id] of matches)for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const r=buildBuilding(buf,house(id),{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(r.warnings,[],String(id));
    assert.ok(r.triangles>0&&r.triangles<=(lod==='near'?1500:60),id+' '+r.triangles);
    for(const key of ['pos','nrm','col','uv'])assert.ok(buf[key].every(Number.isFinite));
  }
  assert.equal(house(76).fit.streetDetails.filter(d=>d.near&&d.at).length,4);
  assert.equal(house(77).driveway.branches.length,1);
  assert.equal(house(89).fit.parts[1].ridgeDir,house(89).fit.parts[0].ridgeDir);
});
