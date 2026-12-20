import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {SURFACE} from '../../public/golf/js/config.js';
import {planStreets,buildStreetItems} from '../../public/golf/js/streetkit.js';
import {GeoBuffer,buildBuilding} from '../../public/golf/js/houses.js';
import {fitMohawkGardens} from '../../public/golf/js/mohawk-gardens.js';
import {buildingPavements,pavementStations} from '../../public/golf/js/pavement.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async u=>new Response(await readFile(new URL(u))));
const {course}=world,env=worldEnv(world);
const homes=course.buildings.filter(b=>b.fit?.mohawkGardenViews);
const raw=JSON.parse(await readFile(new URL('course.json',data)));
const get=id=>homes.find(b=>b.id===id);
const ground=(x,z)=>world.heightAt(x,z);

test('West Mohawk garden fits require the measured houses and road, and leave original roof and doorway surveys intact',()=>{
  assert.deepEqual(homes.map(b=>b.id).sort(),[33,34,36,39,41,42]);
  const copy={...course};
  fitMohawkGardens(copy);
  for(const key of ['photoTrees','treeCrownProfiles','surveyedStreetProps','siteParking','buildings'])
    assert.equal(copy[key],course[key]);
  for(const b of homes){
    const original=raw.buildings.find(h=>h.id===b.id);
    for(const key of ['poly','door','roofParts','kind'])assert.deepEqual(b[key],original[key]);
    assert.ok(exteriorAccess(b,env));
    const site={...b,fit:{...b.fit,mohawkGardenViews:null}};
    for(const changes of [
      {buildings:[{...site,poly:[[0,0],...b.poly.slice(1)]}]},
      {buildings:[site],roads:course.roads.filter(r=>r.id!==18569997)},
      {buildings:[site],origin:null},
    ]){
      const stale={...course,...changes};
      fitMohawkGardens(stale);
      assert.equal(stale.buildings,changes.buildings);
      assert.equal(stale.photoTrees,course.photoTrees);
      assert.equal(stale.surveyedStreetProps,course.surveyedStreetProps);
    }
  }
});

test('six house meshes and the swale, utility line, mailbox pair and maple edging are finite and within budget',()=>{
  for(const b of homes)for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const {warnings,triangles}=buildBuilding(buf,b,{lod,ground,yardWorld:world});
    assert.deepEqual(warnings,[],String(b.id));
    assert.ok(triangles>0&&triangles<=(lod==='near'?1500:60),String(b.id));
    for(const key of ['pos','nrm','uv','col'])assert.ok(buf[key].every(Number.isFinite));
  }
  const items=planStreets(world,(x,z)=>x>-340&&x<100&&z<-1010&&z>-1090?'n':null).get('n')
    .filter(i=>i.source==='mohawk-gardens');
  assert.equal(items.filter(p=>p.type==='mailbox').length,2);
  assert.equal(items.filter(p=>p.type==='pole'&&p.prev).length,3);
  assert.equal(items.filter(p=>p.type==='surveyed-pavement').length,2);
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,items);
  assert.ok(buf.triangles>0&&buf.triangles<=1300,buf.triangles);
  for(const k of ['pos','nrm','uv','col'])assert.ok(buf[k].every(Number.isFinite));
  for(const p of items.filter(p=>p.type!=='surveyed-pavement')){
    assert.equal(world.streetSurfaceAt(p.x,p.z),SURFACE.ROUGH);
    assert.equal(world.treesNear(p.x,p.z,.98).length,0,p.type+' '+p.x);
  }
});

test('corner fences have collision, leave the drive clear and keep existing trees',()=>{
  for(const [id,x] of [[39,-12.23],[41,-43.85]]){
    const pickets=get(id).fit.features.filter(f=>f.finish==='picket');
    assert.equal(pickets.length,2);
    assert.ok(env.blocked(x,-1062.61,.24));
  }
  for(const [x,z] of [[-41.5,-1058.5],[-58.5,-1060.5],[-321.5,-1072.5],[21.5,-1044.5],[36.5,-1061.5],
    [4.96,-1060.37],[1.55,-1055.92],[-5.2,-1031.69],[-57.6,-1048.64]]){
    assert.equal(world.treesNear(x,z,1).length,1);
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
  }
  const garage=course.buildings.find(b=>b.id===45);
  for(const b of [...homes,garage])for(const [kind,pavement,min] of buildingPavements(b))
    for(const p of pavementStations(pavement,min).slice(1,-2)){
      assert.equal(world.treesNear(p.x,p.z,p.width/2+.4).length,0,String(b.id));
      if(kind==='driveway')assert.ok(!env.blocked(p.x,p.z,.55),String(b.id));
    }
});
