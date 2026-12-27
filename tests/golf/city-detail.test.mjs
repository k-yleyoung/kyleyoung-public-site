import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';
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

// Southern works: the 55 still on the inferred roll-up model, and the photo-matched works and shops of the town.
const WORKS=183;
test('southern storage courts use street-facing doors and graded gravel',()=>{
  const sites=world.course.buildings.filter(b=>b.workshop);
  // A works leaves this model only when a pass gives it photographed walls, so the two together never shrink.
  const matched=world.course.buildings.filter(b=>b.style?.source==='seen'&&['industrial','commercial'].includes(b.kind));
  assert.ok(sites.length+matched.length>=WORKS,`${sites.length} + ${matched.length}`);
  let courts=0;
  for(const b of sites) {
    assert.equal(b.kind,'industrial');
    const buf=build(b);
    // A photographed front (Waples, 1372) has sliding doors instead of roll-ups, a photographed storage row its own unit doors.
    const photographed=b.workshop.front || b.style?.source==='seen';
    if (!photographed) assert.ok(buf.mat.includes(MAT.ROLL_UP));
    assert.ok(!buf.mat.includes(MAT.WALK_SLAB));
    if (photographed || !buf.mat.includes(MAT.GRAVEL)) continue;
    courts++;
    assert.ok(!build(b,'far').mat.includes(MAT.GRAVEL));
    const i=buf.mat.indexOf(MAT.ROLL_UP);
    const a=b.workshop.baySide*Math.PI/180;
    assert.ok(Math.abs(buf.nrm[i*3]*Math.sin(a)-buf.nrm[i*3+2]*Math.cos(a))>.91);
  }
  // The row on International Road has its photographed walls now (822): three overhead doors, on the yard the paving
  // survey lays in gravel, so its building draws no court of its own.
  const photographed=world.course.buildings.find(b=>b.id===422035745);
  assert.equal(photographed.style.source,'seen');
  assert.equal(photographed.fit.features.filter(f=>f.kind==='garage-door'&&f.face==='right').length,3);
  assert.ok(!build(photographed).mat.includes(MAT.GRAVEL));
  for(const [x,z] of [[848,3604],[858,3606],[870,3608]])
    assert.ok(world.course.features.surveyedPavement.some(p=>p.material==='gravel'&&p.poly&&pointInPolygon(x,z,p.poly)),`${x},${z} gravel`);
  assert.ok(courts>=1);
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
  // Homes that no photo shows yet are found by shape, never by id, so any of them can be photo-matched at any time.
  // Garages of generated homes follow the drives in the aerial photo (neighbour-style.js).
  const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{const [u,v]=p[(i+1)%p.length];return a+x*v-u*z;},0)/2);
  // Farmhouses and back-lot homes have no street within reach of a walk or a drive.
  const street=b=>{
    const x=b.poly.reduce((a,p)=>a+p[0],0)/b.poly.length,z=b.poly.reduce((a,p)=>a+p[1],0)/b.poly.length;
    for(let d=6;d<34;d++) if(world.surfaceAt(x+Math.sin(b.front)*d,z-Math.cos(b.front)*d)===SURFACE.ROAD) return true;
    return false;
  };
  // Most of these homes now have a drive or a walk traced from the aerial (paving-survey.js), laid with the streets.
  // The inferred frontage is what a home without one gets, so it is built here for all of them as before.
  const untraced=b=>b.driveway?.source==='paving-survey'||b.entryWalk?.source==='paving-survey'
    ? {...b,driveway:b.driveway?.source==='paving-survey'?undefined:b.driveway,entryWalk:b.entryWalk?.source==='paving-survey'?undefined:b.entryWalk} : b;
  const open=world.course.buildings.map(untraced).filter(b=>b.kind==='house'&&b.likely&&!b.style?.source&&!b.door&&!b.fit&&!b.entryWalk&&!b.driveway&&!b.driveways&&street(b));
  const drive=b=>b.likely.style.garage.type==='attached';
  const shapes={
    'small ranch with a drive':b=>drive(b)&&b.height<4&&b.roof!=='flat'&&area(b.poly)<200,
    'one-storey hip with a drive':b=>drive(b)&&b.height<4.5&&b.roof==='hip',
    'one-storey gable with a drive':b=>drive(b)&&b.height<4.5&&b.roof==='gable',
    'two-storey gable with a drive':b=>drive(b)&&b.height>=5&&b.roof==='gable',
    'tall flat roof, no drive':b=>!drive(b)&&b.height>=5&&b.roof==='flat',
  };
  const sampled=new Set();
  let all=0,complete=0;
  for (const [name,shape] of Object.entries(shapes)) {
    const homes=open.filter(shape);
    const wanted=[MAT.WALK_SLAB,MAT.MULCH,MAT.PORCH_LAMP,...(name.endsWith('no drive')?[]:[MAT.DRIVE_SLAB])];
    const whole=homes.filter(b=>{
      const {mat}=build(b);
      if(name.endsWith('no drive')) assert.ok(!mat.includes(MAT.DRIVE_SLAB),b.id+' drive');
      return wanted.every(m=>mat.includes(m));
    });
    // Trees, slopes and corner lots take the walk or the drive from some, and one home in five has no bed.
    if(homes.length>=12) assert.ok(whole.length,`${name}: none of ${homes.length}`);
    all+=homes.length; complete+=whole.length;
    for(const b of whole.slice(0,3)) {
      sampled.add(b.id);
      const buf=build(b);
      buf.mat.forEach((m,i)=>{if(m===MAT.WALK_SLAB||m===MAT.DRIVE_SLAB)assert.ok(buf.nrm[i*3+1]>.85,b.id+' '+name);});
      assert.ok(!build(b,'far').mat.includes(MAT.WALK_SLAB));
      assert.ok(!build({...b,entryWalk:{}}).mat.includes(MAT.WALK_SLAB));
    }
  }
  assert.ok(sampled.size>=5,String(sampled.size));
  assert.ok(complete/all>.35,`${complete} of ${all}`);
  // A drive traced by the paving survey is laid with the streets (driveways.js), so the house draws no second one, and
  // its yard still gets its beds.
  // Most of these homes have photographed walls by now: the drive rule holds for them too, the beds are for the others.
  const traced=world.course.buildings.filter(b=>b.kind==='house'&&b.driveway?.source==='paving-survey'&&!b.fit&&!b.door);
  const yards=traced.map(b=>build(b).mat);
  assert.ok(traced.length>200,`${traced.length} traced`);
  assert.ok(yards.every(mat=>!mat.includes(MAT.DRIVE_SLAB)));
  const inferred=yards.filter((_,i)=>!traced[i].style?.source),beds=inferred.filter(mat=>mat.includes(MAT.MULCH)).length;
  assert.ok(inferred.length>50 && beds>inferred.length*.3,`${beds} beds of ${inferred.length}`);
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
    // The west hall is drawn whole from photo 1815 (Secure Space Storage, May 2026), the east one by the storage model.
    for (const [x,model] of [[877,'secure-storage'],[906,'storage']]) {
      const hall=world.buildingAt(x,z);
      assert.equal(hall?.industrialSite?.model??hall?.workshop?.model,model);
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
