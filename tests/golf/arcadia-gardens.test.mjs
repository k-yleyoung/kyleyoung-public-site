import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {fitArcadiaGardens} from '../../public/golf/js/arcadia-gardens.js';
import {GeoBuffer,buildBuilding,MAT} from '../../public/golf/js/houses.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {doorPosition,newVehicle,vehicleStep} from '../../public/golf/js/vehicle.js';
import {planSurveyedYards,surveyedYardSolids} from '../../public/golf/js/dale-yard.js';
import {buildStreetItems} from '../../public/golf/js/streetkit.js';

const root=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(root.href,null,async u=>new Response(await readFile(new URL(u))));
const {course}=world,env=worldEnv(world);
const raw=JSON.parse(await readFile(new URL('course.json',root)));
const matches=[[238,3224],[234,3226],[227,3229],[217,3236],[229,3237],[228,3238],
  [230,3241],[216,3242],[215,3243],[231,3244],[233,3246]];
const house=id=>course.buildings.find(b=>b.id===id);

test('Dale and Arcadia details match the surveyed lots and preserve each public entry',()=>{
  const repeat={...course};
  fitArcadiaGardens(repeat);
  for(const k of ['buildings','photoTrees','residentialParking','surveyedStreetProps'])assert.equal(repeat[k],course[k]);
  for(const [id,ref] of matches){
    const b=house(id),old=raw.buildings.find(b=>b.id===id);
    assert.equal(b.fit.arcadiaView,ref);
    for(const key of ['poly','door','front','roofParts'])assert.deepEqual(b[key],old[key],id+' '+key);
    const [x,z]=exteriorAccess(b,env);
    assert.ok(!env.blocked(x,z,.3),id+' entry');
    const stale={...b,fit:{...b.fit,arcadiaView:null},poly:[[0,0],...b.poly.slice(1)]};
    const copy={...course,buildings:[stale]};
    fitArcadiaGardens(copy);
    assert.equal(copy.buildings[0],stale);
    assert.equal(copy.residentialParking,course.residentialParking);
  }
});

test('the three brick archways replace false windows and the cellar cart leaves the gravel lane clear',()=>{
  const b=house(230);
  assert.equal(b.fit.features.filter(f=>f.style==='arched').length,0);
  assert.ok(b.fit.streetDetails.at(-1).faces.filter(([, ,m])=>m==='BRICK').length>=72);
  const side=house(233),items=[];
  planSurveyedYards([side],p=>{if(p.feature?.variant==='cart')items.push(p)});
  assert.equal(items.length,1);
  const mesh=new GeoBuffer();
  buildStreetItems(mesh,world,items);
  assert.ok(mesh.triangles>30&&mesh.triangles<=90);
  const [x,z]=items[0].feature.c;
  assert.ok(env.blocked(x,z,.12));
  assert.ok(!env.blocked(-208.22,z,1.14));
  const solid=surveyedYardSolids(side).find(s=>s.poly.every(([a,b])=>Math.hypot(a-x,b-z)<.56));
  assert.ok(solid);
});

test('Arcadia garage and branch lane parking both allow entry and a clean departure',()=>{
  const bays=course.residentialParking.filter(([id])=>id===94921||id===94922);
  assert.equal(bays.length,2);
  const cars=bays.map(([id,x,z,h,k,colour,variant])=>newVehicle(k,[x,z],h,{id,colour,variant}));
  for(const parked of cars){
    const v={...parked},others=cars.filter(c=>c!==parked).map(c=>({...c}));
    for(const side of ['left','right'])assert.ok(!env.blocked(...doorPosition(v,side),.47),v.id+' '+side);
    const throttle=v.id===94921?1:-1;
    for(let n=0;n<14;n++)assert.equal(vehicleStep(v,{throttle},world,.1,{others}).hits.length,0,v.id+' departure');
    assert.ok(Math.hypot(v.x-parked.x,v.z-parked.z)>2.4);
    assert.equal(v.health,parked.health);
  }
});

test('Dale and Arcadia keep the sills, trim and glass in the near mesh and stay within budget',()=>{
  for(const [id] of matches)for(const lod of ['near','far']){
    const b=house(id),buf=new GeoBuffer();
    const report=buildBuilding(buf,b,{ground:(x,z)=>world.heightAt(x,z),yardWorld:world,lod});
    assert.deepEqual(report.warnings,[],String(id));
    assert.ok(report.triangles>0&&report.triangles<=(lod==='near'?1500:60),id+' '+report.triangles);
    assert.equal(buf.mat.includes(MAT.GLASS),lod==='near',String(id));
    for(const arr of [buf.pos,buf.nrm,buf.col,buf.uv])assert.ok(arr.every(Number.isFinite));
  }
});
