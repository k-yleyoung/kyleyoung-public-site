import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {SURFACE} from '../../public/golf/js/config.js';
import {buildBuilding,GeoBuffer,MAT} from '../../public/golf/js/houses.js';
import {planSurveyedYards,surveyedYardSolids} from '../../public/golf/js/dale-yard.js';
import {buildStreetItems,planStreets} from '../../public/golf/js/streetkit.js';
import {fitTomahawkFrontage} from '../../public/golf/js/tomahawk-frontage.js';
import {doorPosition,newVehicle,vehicleStep} from '../../public/golf/js/vehicle.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async u=>new Response(await readFile(new URL(u))));
const {course}=world, env=worldEnv(world);
const lots=[181,167,164,160,158,151,148,141,124,114,98,69,58].map(id=>course.buildings.find(b=>b.id===id));

test('Tomahawk details require a matching property and never duplicate the site or cars',()=>{
  for(const b of lots){
    assert.ok(b.fit.frontageViews.length);
    const fixture={...course,buildings:[{...b,poly:[[0,0],...b.poly.slice(1)],fit:{...b.fit,frontageViews:null}}]};
    fitTomahawkFrontage(fixture);
    assert.equal(fixture.residentialParking,course.residentialParking);
    assert.equal(fixture.photoTrees,course.photoTrees);
    assert.equal(fixture.buildings[0].fit.frontageViews,null);
  }
  const repeat={...course};
  fitTomahawkFrontage(repeat);
  assert.deepEqual(repeat,course);
});

test('screen, trim and masonry details stay within the two residential geometry budgets',()=>{
  for(const b of lots)for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const r=buildBuilding(buf,b,{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(r.warnings,[],String(b.id));
    assert.ok(r.triangles>0&&r.triangles<=(lod==='near'?1500:60),b.id+' '+r.triangles);
    for(const arr of [buf.pos,buf.nrm,buf.col,buf.uv])assert.ok(arr.every(Number.isFinite));
  }
});

test('the two campers face their street, with solid bodies and tow bars beside clear drives',()=>{
  const trailers=[];
  planSurveyedYards(lots,item=>{if(item.feature?.kind==='travel-trailer')trailers.push(item);});
  assert.equal(trailers.length,2);
  for(const item of trailers){
    const {x,z,feature:{nose}}=item;
    assert.ok((x+123)*nose<0);
    assert.equal(env.blocked(x,z,.21),true);
    assert.equal(env.blocked(x+nose*4.06,z,.16),true);
    assert.equal(env.blocked(x+4*nose,z+3.1,1.04),false);
    const mesh=new GeoBuffer();
    buildStreetItems(mesh,world,[item]);
    assert.ok(mesh.triangles>180&&mesh.triangles<550,mesh.triangles);
    assert.ok(mesh.mat.includes(MAT.METAL));
    for(const a of [mesh.pos,mesh.nrm,mesh.col,mesh.uv])assert.ok(a.every(Number.isFinite));
  }
  const malformed={fit:{features:[{kind:'travel-trailer',nose:0,c:[0,0]},{kind:'travel-trailer',nose:1,c:[0,NaN]}]}};
  assert.deepEqual(surveyedYardSolids(malformed),[]);
  planSurveyedYards([malformed],()=>assert.fail('invalid trailer'));
});

test('gravel wheel paths flank grass, and conifers stand clear of the hydrant and pavement',()=>{
  for(const z of [-656.63,-654.77])assert.equal(world.streetSurfaceAt(-100,z),SURFACE.PATH);
  assert.equal(world.streetSurfaceAt(-100,-655.7),SURFACE.ROUGH);
  const pines=course.photoTrees.filter(([x,z,, ,k])=>x>-110&&x<-96&&z<-695&&z>-698&&k===1);
  assert.equal(pines.length,3);
  for(const [x,z] of pines){
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    assert.equal(world.treesNear(x,z,1.3).length,1);
  }
  const hydrant=course.surveyedStreetProps.find(p=>p.source==='tomahawk-frontage'&&p.type==='hydrant');
  assert.equal(world.streetSurfaceAt(hydrant.x,hydrant.z),SURFACE.ROUGH);
  assert.equal(world.treesNear(hydrant.x,hydrant.z,1).length,0);
});

test('all nine cars have clear doors and can back out without striking a trailer or a neighbour',()=>{
  const bays=[...course.residentialParking,...course.siteParking,...course.thirdStreetParking];
  const cars=bays.filter(([id])=>id>=94910&&id<=94918).map(([id,x,z,h,k,colour,variant])=>
    newVehicle(k,[x,z],h,{id,colour,variant}));
  assert.equal(cars.length,9);
  assert.equal(new Set(cars.map(o=>o.id)).size,9);
  for(const parked of cars){
    const v={...parked},others=cars.filter(o=>o!==parked).map(o=>({...o}));
    for(const side of ['left','right'])assert.ok(!env.blocked(...doorPosition(v,side),.51),String(v.id));
    for(let i=0;i<16;i++)assert.equal(vehicleStep(v,{throttle:-1},world,.1,{others}).hits.length,0,String(v.id));
    assert.ok(Math.hypot(v.x-parked.x,v.z-parked.z)>2.75,String(v.id));
    assert.equal(v.health,parked.health);
  }
});

test('Tomahawk duplex aprons render the slab joints over the original driveway surveys',()=>{
  const sections=planStreets(world,(x,z)=>x<-120&&x>-148&&z<-800&&z>-900?'d':null).get('d');
  for(const id of [98,114,124]){
    const parts=sections.filter(p=>p.type==='driveway'&&p.id===id);
    assert.ok(parts.length,String(id));
    for(const part of parts){
      assert.equal(part.material,'concrete');
      assert.deepEqual(part.joints,{longitudinal:true,transverse:[3.02,6.09,8.92]});
    }
  }
});

test('the shelter has solid legs, a clear bay and room to pull in from the wheel tracks',()=>{
  const items=[];
  planSurveyedYards(lots,item=>{if(item.feature?.kind==='yard-carport')items.push(item);});
  assert.equal(items.length,1);
  const [{x,z}]=items;
  const mesh=new GeoBuffer();
  buildStreetItems(mesh,world,items);
  assert.ok(mesh.triangles>60&&mesh.triangles<300,mesh.triangles);
  assert.ok(mesh.pos.every(Number.isFinite));
  for(const d of [-2.4,0,2.4]){
    assert.equal(env.blocked(x+d,z,1.04),false);
    for(const side of [-1,1])assert.equal(env.blocked(x+d,z+side*1.81,.12),true);
  }
  const [id,a,b,h,k,colour,variant]=course.residentialParking.find(([n])=>n===94910);
  const suv=newVehicle(k,[a,b],h,{id,colour,variant});
  for(let n=0;n<35&&suv.x<x-.65;n++){
    assert.equal(vehicleStep(suv,{throttle:1},world,.075,{others:[]}).hits.length,0);
  }
  assert.ok(Math.hypot(suv.x-x,suv.z-z)<.95);
});
