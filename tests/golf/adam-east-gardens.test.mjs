import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {fitAdamGardens} from '../../public/golf/js/adam-gardens.js';
import {GeoBuffer,buildBuilding,MAT} from '../../public/golf/js/houses.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {doorPosition,newVehicle,vehicleStep} from '../../public/golf/js/vehicle.js';
import {planStreets,buildStreetItems} from '../../public/golf/js/streetkit.js';
import {SURFACE} from '../../public/golf/js/config.js';
import {trailerOutlines} from '../../public/golf/js/yard-trailer.js';

const root=new URL('../../public/golf/data2/',import.meta.url);
const w=await loadCityWorld(root.href,null,async u=>new Response(await readFile(new URL(u))));
const {course}=w,env=worldEnv(w);
const raw=JSON.parse(await readFile(new URL('course.json',root)));
const sites=[[49,3415],[57,3412],[62,3419],[78,3406],[83,3397],[86,3418],[88,3417],[117,3392]];
const building=id=>course.buildings.find(b=>b.id===id);
const source=o=>o.source==='adam-east';

test('Adam keeps surveyed roofs, uses, original photo records and playable entrances',()=>{
  const repeat={...course};
  fitAdamGardens(repeat);
  for(const key of ['features','siteParking','photoTrees','frontagePavement','buildings','surveyedStreetProps'])
    assert.equal(repeat[key],course[key]);
  for(const [id,view] of sites){
    const b=building(id),old=raw.buildings.find(v=>v.id===id);
    for(const key of ['poly','door','name','kind','roofParts'])assert.deepEqual(b[key],old[key],id+' '+key);
    // fitMohawkFronts has already aligned the church to its street wall.
    assert.equal(b.front,id===88?0:old.front);
    assert.equal(b.fit.adamGardenViews[0],view);
    const [x,z]=exteriorAccess(b,env);
    assert.ok(!env.blocked(x,z,.3),String(id));
    for(const stale of [{poly:[[0,0],...b.poly.slice(1)]},{kind:'garage'}]){
      const other={...b,...stale,fit:{...b.fit,adamGardenViews:null}},copy={...course,buildings:[other]};
      fitAdamGardens(copy);
      assert.equal(copy.buildings[0],other);
      assert.equal(copy.features,course.features);
    }
  }
});

test('Adam near details stay within the mesh budget, including the two porticos and open hip porch',()=>{
  for(const [id] of sites)for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const r=buildBuilding(buf,building(id),{lod,ground:(x,z)=>w.heightAt(x,z),yardWorld:w});
    assert.deepEqual(r.warnings,[],String(id));
    assert.ok(r.triangles>0&&r.triangles<=(lod==='near'?1500:60),id+' '+r.triangles);
    for(const arr of [buf.pos,buf.nrm,buf.col,buf.uv])assert.ok(arr.every(Number.isFinite));
    if(lod==='near'&&id===57)assert.ok(buf.mat.includes(MAT.METALROOF));
    if(id===62)assert.ok(!r.signs.some(s=>/^\d+$/.test(s.text)),'no house number');
  }
  assert.equal(building(49).fit.features.filter(v=>v.archRise>0).length,2);
  assert.equal(building(78).fit.features.filter(v=>v.kind==='deck-chair').length,2);
  assert.ok(building(78).fit.features.some(v=>v.hipped&&!v.railing));
  assert.ok(building(83).fit.features.some(v=>v.kind==='garage-door'&&v.openDepth>3));
});

test('the Adam motorhome fits the side pad and leaves the approach to the garage clear',()=>{
  const rv=planStreets(w,()=>1).get(1).find(it=>it.feature?.kind==='motorhome');
  assert.ok(rv);
  const [corners]=trailerOutlines(rv.feature);
  for(const [x,z] of corners){
    assert.equal(w.streetSurfaceAt(x,z),SURFACE.PATH);
    assert.ok(env.blocked(x,z,.2));
  }
  const path=building(83).driveway.path;
  const [gx,gz]=path.at(-1);
  for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[a,b]=path[i];
    for(let step=0;step<20;step++){
      const u=x+(a-x)*step/20,v=z+(b-z)*step/20;
      // The drive terminates at the garage wall.
      if(Math.hypot(u-gx,v-gz)>1.4)assert.ok(!env.blocked(u,v,1.05));
    }
  }
  const buf=new GeoBuffer();
  buildStreetItems(buf,w,[rv]);
  assert.ok(buf.triangles>300&&buf.triangles<750,String(buf.triangles));
  for(const arr of [buf.pos,buf.nrm,buf.col,buf.uv])assert.ok(arr.every(Number.isFinite));
});

test('Adam court paint is over pavement, driveways meet the road and lamps stand outside the drives',()=>{
  const courts=course.features.surveyedPavement.filter(source);
  assert.equal(courts.filter(row=>row.driveable).length,5);
  for(const row of courts.filter(row=>row.material==='stall-paint')){
    const [[x,z],,[u,v]]=row.poly;
    for(let i=0;i<=5;i++)assert.equal(w.streetSurfaceAt(x+(u-x)*i/5,z+(v-z)*i/5),SURFACE.PATH);
  }
  const drives=course.frontagePavement.filter(source);
  assert.equal(drives.length,6);
  for(const p of drives){
    const [a,b,c]=p.sections.map(([[x,z],[u,v]])=>[(x+u)/2,(z+v)/2]);
    assert.equal(w.streetSurfaceAt(...a),SURFACE.ROAD);
    for(let n=0;n<20;n++){
      const x=b[0]+(c[0]-b[0])*n/20,z=b[1]+(c[1]-b[1])*n/20;
      assert.equal(w.streetSurfaceAt(x,z),SURFACE.PATH);
      assert.ok(!env.blocked(x,z,1.14));
    }
  }
  for(const prop of course.surveyedStreetProps.filter(source))assert.equal(w.streetSurfaceAt(prop.x,prop.z),SURFACE.ROUGH);
  const buf=new GeoBuffer();
  buildStreetItems(buf,w,planStreets(w,()=>1).get(1).filter(source));
  assert.ok(buf.pos.every(Number.isFinite)&&buf.triangles>0&&buf.triangles<3000);
});

test('three sedans at 801 can be entered on both sides and reverse into the drive aisle',()=>{
  const bays=course.siteParking.filter(([id])=>id>=94940&&id<=94942);
  assert.equal(bays.length,3);
  const cars=bays.map(([id,x,z,h,k,colour,variant])=>newVehicle(k,[x,z],h,{id,colour,variant}));
  for(const car of cars){
    const v={...car},others=cars.filter(c=>c!==car).map(c=>({...c}));
    for(const side of ['left','right'])assert.ok(!env.blocked(...doorPosition(v,side),.52));
    for(let i=0;i<14;i++){
      assert.equal(vehicleStep(v,{throttle:-1},w,.1,{others}).hits.length,0);
      assert.equal(w.streetSurfaceAt(v.x,v.z),SURFACE.PATH);
    }
    assert.equal(v.health,car.health);
    assert.ok(Math.hypot(v.x-car.x,v.z-car.z)>2.8);
  }
});
