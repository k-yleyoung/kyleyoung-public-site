import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildBuilding, MAT, GeoBuffer } from '../../public/golf/js/houses.js';
import { neighborhoodGround } from '../../public/golf/js/lawn-profiles.js';
import { approach } from '../../public/golf/js/neighborhood-yards.js';
import { workshopBuilding } from '../../public/golf/js/south-workshops.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { departure, pilot, CIRCUIT_LENGTH } from '../../public/golf/js/river-air.js';
import { advanceRun, start, coins, limit } from '../../public/golf/js/moonlight-run.js';
import { emptyTown, readTown, townAction, MAX_CASH } from '../../public/golf/js/town-progress.js';
const url=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld('/d/',null, async path=>new Response(await readFile(new URL(path.slice(3),url))));
const ground=(x,z)=>world.heightAt(x,z);
const build=(b,lod='near')=>{
  const buf=new GeoBuffer();
  buildBuilding(buf,b,{ground,lod,yardWorld:world});
  assert.ok(buf.pos.every(Number.isFinite));
  return buf;
};

test('southern storage courts use street-facing doors and graded gravel',()=>{
  const sites=world.course.buildings.filter(b=>b.workshop);
  // Eleven southern works now carry their photographed walls instead (December 20 south,
  // southwest and downtown passes), so they leave the inferred roll-up model.
  assert.ok(sites.length>=55);
  for(const b of sites) {
    assert.equal(b.kind,'industrial');
    const buf=build(b);
    assert.ok(buf.mat.includes(MAT.ROLL_UP));
    assert.ok(!buf.mat.includes(MAT.WALK_SLAB));
    if (b.id===663137639 || b.id===422035745) {
      assert.ok(buf.mat.includes(MAT.GRAVEL));
      assert.ok(!build(b,'far').mat.includes(MAT.GRAVEL));
      const i=buf.mat.indexOf(MAT.ROLL_UP);
      const a=b.workshop.baySide*Math.PI/180;
      assert.ok(Math.abs(buf.nrm[i*3]*Math.sin(a)-buf.nrm[i*3+2]*Math.cos(a))>.91);
    }
  }
  const locked={kind:'house',id:422035745,fit:{features:[]}};
  assert.equal(workshopBuilding(locked),locked);
});

test('inferred frontages render near, face up, and leave surveyed homes unchanged',()=>{
  // Walnut 772384786 now has a photographed gallery. Keep a nearby inferred
  // Walnut entrance and a separate tall flat-roof case in this test.
  // 78180668 now has a surveyed drive on 11th. Sample the next block north.
  // Broadway 83417808 now has a photo survey. The next single-storey
  // gable to its north is still generated and exercises the same inference.
  const photographed = world.course.buildings.find(b=>b.id===83417808);
  assert.ok(photographed.fit.streetReference.views.includes(2576));
  assert.ok(!build(photographed).mat.includes(MAT.WALK_SLAB));
  // Locust/Elm 187468384 and Walnut 593997926 now have photo surveys. Their places are taken by
  // 304425544 (two-storey gable) and 25279512 (one-storey gable), still generated. Garages of generated homes follow
  // the drives in the aerial photo (neighbour-style.js), so each sample but the tall flat roof, 1005343658, has one there.
  for (const id of [217080209,304425544,25279512,1005343658,657272884]) {
    const b=world.course.buildings.find(b=>b.id===id);
    const buf=build(b);
    for(const mat of [MAT.WALK_SLAB,MAT.MULCH,MAT.PORCH_LAMP]) assert.ok(buf.mat.includes(mat),id+' '+mat);
    assert.equal(buf.mat.includes(MAT.DRIVE_SLAB),id!==1005343658,id+' drive');
    buf.mat.forEach((m,i)=>{if(m===MAT.WALK_SLAB||m===MAT.DRIVE_SLAB)assert.ok(buf.nrm[i*3+1]>.85);});
    assert.ok(!build(b,'far').mat.includes(MAT.WALK_SLAB));
    assert.ok(!build({...b,entryWalk:{}}).mat.includes(MAT.WALK_SLAB));
  }
});

test('a front walk cannot cross a trunk, another building, a drop or water',()=>{
  const frame={toWorld:(x,z)=>[x,z]}, door={P:(x,y,z)=>[x,y,z],s:0};
  const clear={surfaceAt:(_,z)=>z>=10?SURFACE.ROAD:SURFACE.ROUGH,buildingAt:()=>null,treesNear:()=>[],heightAt:()=>0};
  const path=w=>approach({...clear,...w},frame,door,1);
  assert.ok(path({}).every(d=>d>9.6 && d<10));
  assert.equal(path({treesNear:()=>[0],trees:[0,5]}),null);
  assert.equal(path({buildingAt:(_,z)=>z>4}),null);
  assert.equal(path({heightAt:(_,z)=>z*.35}),null);
  assert.equal(path({surfaceAt:(_,z)=>z<8?SURFACE.WATER:SURFACE.ROAD}),null);
});

test('grass follows irregular rings and stays off hard surfaces across a cell edge',()=>{
  const index=neighborhoodGround({course:{buildings:[{kind:'house',poly:[[124,4],[132,4],[124,12]]}]},
    surfaceAt:(x,z)=>z<0?SURFACE.ROAD:SURFACE.ROUGH});
  const sample=(x,z)=>{let d=new Uint8Array(2);index(x,z,d,0);return [...d]};
  assert.deepEqual(sample(128,4),[255,255]);
  assert.equal(sample(125,-1)[0],0);
  assert.equal(sample(130,11)[1],0);
  assert.deepEqual(sample(167,5),[0,0]);
});

test('Grand River Air makes a finite, continuous circuit under sustained input',()=>{
  for(const side of [-1,1]) {
    const f=departure();
    for (let i=0;i<60*CIRCUIT_LENGTH/67+400;i++) {
      const old=[f.x,f.z];
      pilot(f,1/60,{strafe:side,forward:side});
      assert.ok(Math.hypot(f.x-old[0],f.z-old[1])<4);
      assert.ok(f.altitude>=117 && f.altitude<=380 && Math.abs(f.side)<=175);
      assert.ok(f.x>world.bounds.minX && f.x<world.bounds.maxX && f.z>world.bounds.minZ && f.z<world.bounds.maxZ);
    }
    assert.equal(f.lap,1);
  }
});

test('Moonlight run requires a continuous foot race and records the best time',()=>{
  const run={at:0,last:start,index:0};
  assert.equal(advanceRun(run,{mode:'vehicle',x:start[0],z:start[1]},1),'lost');
  assert.equal(advanceRun(run,{mode:'foot',x:start[0],z:start[1]},limit+.01),'lost');
  assert.equal(advanceRun(run,{mode:'foot',x:coins[0][0],z:coins[0][1]},3),'lost');
  let status;
  for(let i=0;i<=110;i++){
    status=advanceRun(run,{mode:'foot',x:start[0],z:start[1]-i},i/5);
    if (status==='finish') break;
  }
  assert.equal(status,'finish');
  const town=emptyTown(), win=elapsed=>({type:'moonlight',elapsed});
  assert.equal(townAction(town,100,win(1)).delta,0);
  assert.equal(townAction(town,100,win(32001)).delta,0);
  assert.equal(townAction(town,100,win(19471)).delta,75);
  assert.equal(townAction(town,MAX_CASH-2,win(21103)).delta,2);
  assert.equal(readTown(town).moonlight,19471);
});

test('Harvester storage court has a continuous drive aisle between measured buildings',()=>{
  for(let z=3380;z<3438;z+=2) {
    for (const x of [864,891,918]) {
      assert.equal(world.buildingAt(x,z),null);
      assert.equal(world.surfaceAt(x,z),SURFACE.PATH);
    }
    for (const x of [877,906]) {
      assert.equal(world.buildingAt(x,z)?.workshop?.model,'storage');
      assert.equal(world.surfaceAt(x,z),SURFACE.BUILDING);
    }
  }
});

test('Comanche retains both tree beds clear of the joint driveway and Park has its hoop',()=>{
  const home=world.course.buildings.find(b=>b.id===135);
  assert.equal(home.fit.gardenBeds.length,2);
  for(const [x,z] of [[-395.5,-761.5],[-380.42,-762.52]]) {
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    assert.equal(world.treesNear(x,z,.25).length,1);
  }
  const hoop=world.course.features.parkDriveGoal;
  assert.equal(world.streetSurfaceAt(hoop.x,hoop.z),SURFACE.ROUGH);
  assert.equal(world.buildingAt(hoop.x,hoop.z),null);
});
