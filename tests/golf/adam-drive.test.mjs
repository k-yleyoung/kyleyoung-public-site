import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { fitAdamDrive } from '../../public/golf/js/adam-drive.js';

const data = new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world;
const ids=[49,57,62,77,83,86,89,117,121];
const raw=JSON.parse(await readFile(new URL('course.json',data)));
const house=id=>course.buildings.find(b=>b.id===id);
const env=worldEnv(world);

test('Adam keeps the measured envelopes, entries, civic uses and prior street surveys',()=>{
  for(const id of ids){
    const b=house(id), source=raw.buildings.find(p=>p.id===id);
    for(const k of ['poly','door','roofParts','front','kind']) assert.deepEqual(b[k],source[k],id+' '+k);
    const {views,camera:[x,z]}=b.fit.streetReference;
    assert.ok(views.length && views.every(i=>i>=3392 && i<=3420));
    assert.ok(b.poly.some(([u,v])=>Math.hypot(u-x,v-z)<39));
    const stale={...source,poly:[[3,2],...source.poly.slice(1)]};
    const local={...course,buildings:[stale,b]};
    fitAdamDrive(local);
    assert.equal(local.buildings[0],stale);
    assert.equal(local.buildings[1],b);
    assert.equal(local.mownLawns,course.mownLawns);
    assert.equal(local.surveyedStreetProps,course.surveyedStreetProps);
  }
  assert.deepEqual(house(122).fit.streetReference.views,[3389]);
  assert.deepEqual(house(76).fit.streetReference.views,[611,612]);
});

test('photographed porch and garage elevations and civic entries render inside both budgets',()=>{
  for(const id of [...ids,65,76])for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const r=buildBuilding(buf,house(id),{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(r.warnings,[],String(id));
    assert.ok(r.triangles>0 && r.triangles<=(lod==='near'?1500:60),id+' '+r.triangles);
    for(const key of ['pos','nrm','col','uv']) assert.ok(buf[key].every(Number.isFinite));
  }
  const count=(id,kind)=>house(id).fit.features.filter(f=>f.kind===kind).length;
  assert.equal(count(76,'board-fence'),2);
  assert.equal(count(65,'cladding'),1);
  assert.equal(count(117,'garage-door'),3);
  assert.equal(count(77,'garage-door'),2);
  assert.equal(count(49,'porch'),2);
  assert.equal(count(62,'garage-door'),0);
});

test('both approaches at the bend and the shared aprons clear the curb and reach the garages',()=>{
  const items=planStreets(world,()=>1).get(1);
  assert.equal(house(77).driveway.branches.length,1);
  for (const id of [57,77,83,89,117,121]) {
    const main=house(id).driveway;
    for(const d of [main,...(main.branches??[])]){
      const end=d.path.at(-1);
      assert.equal(world.streetSurfaceAt(...d.path[0]),SURFACE.ROAD,String(id));
      assert.ok(items.some(p=>p.type==='driveway' && p.id===id &&
        Math.hypot(p.a.x-d.path[0][0],p.a.z-d.path[0][1])<.01));
      for(let i=1;i<d.path.length;i++){
        const [x,z]=d.path[i-1],[u,v]=d.path[i];
        for(let j=0;j<=15;j++){
          const a=x+(u-x)*j/15,b=z+(v-z)*j/15;
          assert.ok(!world.buildingAt(a,b),String(id));
          if(Math.hypot(a-end[0],b-end[1])>2.8) assert.equal(env.blocked(a,b,1.04),false,id+' '+a+','+b);
        }
      }
    }
  }
});

test('grass meets the rolled curb without bleeding across the road or either garage',()=>{
  const road=course.roads.find(r=>r.id===18570078);
  assert.equal(road.sidewalk,'none');
  for(const p of road.pts.slice(1,17)) assert.equal(world.streetSurfaceAt(...p),SURFACE.ROAD,p.join());
  assert.equal(world.streetSurfaceAt(-30,-907),SURFACE.ROUGH);
  for(const [x,z] of [[-28.54,-925.98],[-17.12,-939.83]]) assert.equal(world.streetSurfaceAt(x,z),SURFACE.PATH);
});
