import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {fitAdamInfill} from '../../public/golf/js/adam-infill.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {GeoBuffer,buildBuilding,MAT} from '../../public/golf/js/houses.js';
import {buildingPavements,pavementStations} from '../../public/golf/js/pavement.js';
import {SURFACE} from '../../public/golf/js/config.js';
import { streetEdge } from '../../public/golf/js/drive-direction.js';

const root=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(root.href,null,async u=>new Response(await readFile(new URL(u))));
const {course}=world,env=worldEnv(world);
const raw=JSON.parse(await readFile(new URL('course.json',root)));
const house=id=>course.buildings.find(b=>b.id===id);
const homes=[50,94,95].map(house);

test('aerial estimates retain surveyed roofs, playable entrances and house uses',()=>{
  const local={...course};
  fitAdamInfill(local);
  assert.equal(local.frontageGrass,course.frontageGrass);
  assert.equal(local.mownLawns,course.mownLawns);
  for(const b of homes){
    const old=raw.buildings.find(p=>p.id===b.id);
    for(const key of ['poly','front','roofParts','door','kind'])assert.deepEqual(b[key],old[key],String(b.id));
    assert.equal(local.buildings.find(p=>p.id===b.id),b);
    assert.ok(b.fit.adamContext.length>=2);
    assert.ok(!b.fit.streetReference);
    assert.ok(exteriorAccess(b,env));
    const moved={...old,poly:[[0,0],...old.poly.slice(1)]};
    const seen={...old,fit:{streetReference:{views:[1]}}};
    const other={...course,buildings:[moved,seen]};
    fitAdamInfill(other);
    assert.equal(other.buildings[0],moved);
    assert.equal(other.buildings[1],seen);
  }
});

test('the Tomahawk ranch follows its street photo: blue-grey walls, a deck to the front door and the measured drive',()=>{
  const b=house(82);
  assert.deepEqual(b.fit.streetReference.views,[5634]);
  assert.equal(b.fit.adamContext,undefined);
  assert.ok(exteriorAccess(b,env));
  const {features}=b.fit,deck=features.find(f=>f.kind==='porch'),front=features.find(f=>f.kind==='door'&&f.face==='front');
  assert.ok(deck.railing&&front.u>deck.u0&&front.u<deck.u1);
  assert.equal(features.filter(f=>f.kind==='garage-door').length,1);
  // The drive ends at the garage door, the pad lies at the back door.
  const [x,z]=b.driveway.path.at(-1);
  assert.ok(world.buildingAt(x+.5,z)===b);
  assert.equal(b.entryWalks.length,1);
  assert.ok(Math.hypot(b.entryWalks[0].path[0][0]-b.door[0],b.entryWalks[0].path[0][1]-b.door[1])<3);
  for(const lod of ['near','far']){
    const buf=new GeoBuffer(),result=buildBuilding(buf,b,{ground:(x,z)=>world.heightAt(x,z),lod,yardWorld:world});
    assert.deepEqual(result.warnings,[]);
    assert.ok(result.triangles>0&&result.triangles<=(lod==='near'?1500:60));
  }
});

test('the three Adam dormers and two Fair bays stay within both geometry budgets',()=>{
  for(const b of homes)for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const result=buildBuilding(buf,b,{ground:(x,z)=>world.heightAt(x,z),lod,yardWorld:world});
    assert.deepEqual(result.warnings,[],String(b.id));
    if(b.id===50)assert.ok(buf.mat.includes(MAT.METALROOF));
    assert.ok(result.triangles>0&&result.triangles<=(lod==='near'?1200:50));
    for(const key of ['pos','uv','col','nrm'])assert.ok(buf[key].every(Number.isFinite));
  }
  assert.equal(house(94).fit.features.filter(f=>f.kind==='dormer').length,3);
  assert.equal(house(95).fit.features.filter(f=>f.kind==='garage-door').length,2);
});

test('the Mohawk workshop has a clear lawn approach and leaves the existing bend survey intact',()=>{
  const rear=house(50);
  assert.equal(buildingPavements(rear).length,0);
  assert.ok(rear.fit.features.some(f=>f.kind==='garage-door'));
  for(let z=-1026;z<-1013;z+=.5){
    assert.equal(world.streetSurfaceAt(-51.63,z),SURFACE.ROUGH);
    assert.equal(env.blocked(-51.63,z,.46),false);
  }
  assert.ok(house(44).fit.surveyedRoofOutline&&!house(44).fit.adamContext);
});

test('aprons meet the road or shared driveway and paths clear tree trunks',()=>{
  const edge=streetEdge(world.course.roads);
  for(const b of [82,94,95].map(house)){
    const shared=b.id===95;
    assert.equal(world.streetSurfaceAt(...b.driveway.path[0]),shared?SURFACE.PATH:SURFACE.ROAD);
    if(shared){
      assert.equal(b.driveway.streetEntrance,false);
      const [x,z]=house(93).driveway.path.at(-1);
      assert.ok(Math.hypot(b.driveway.path[0][0]-x,b.driveway.path[0][1]-z)<.35);
    }
    for(const [,spec,min] of buildingPavements(b)){
      const stations=pavementStations(spec,min);
      assert.ok(stations.length>=3);
      for(const p of stations.slice(1,-1)){
        assert.equal(world.treesNear(p.x,p.z,p.width/2+.3).length,0);
        // The street is wider than on the road map and covers the first metre of the older drives.
        assert.equal(world.streetSurfaceAt(p.x,p.z),edge([p.x,p.z])<0?SURFACE.ROAD:SURFACE.PATH);
      }
    }
  }
});
