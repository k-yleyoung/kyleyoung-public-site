import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {fitArcadiaGardens} from '../../public/golf/js/arcadia-gardens.js';
import {GeoBuffer,buildBuilding,MAT} from '../../public/golf/js/houses.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {doorPosition,newVehicle,vehicleStep} from '../../public/golf/js/vehicle.js';
import {buildStreetItems,planStreets} from '../../public/golf/js/streetkit.js';
import {SURFACE} from '../../public/golf/js/config.js';

const root=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(root.href,null,async u=>new Response(await readFile(new URL(u))));
const {course}=world,env=worldEnv(world);
const raw=JSON.parse(await readFile(new URL('course.json',root)));
const matches=[[196,3320],[198,3322],[206,3326],[204,3330],[205,3332],[182,3333],[195,3334],[193,3337],[180,3343]];
const house=id=>course.buildings.find(b=>b.id===id);
const features=(id,kind)=>house(id).fit.features.filter(f=>f.kind===kind);

test('Fairview and Doniphan preserve the measured walls, roofs and playable approaches',()=>{
  const repeat={...course};
  fitArcadiaGardens(repeat);
  for(const key of ['buildings','residentialParking','surveyedStreetProps'])assert.equal(repeat[key],course[key]);
  for(const [id,ref] of matches){
    const b=house(id),old=raw.buildings.find(b=>b.id===id);
    assert.equal(b.fit.arcadiaView,ref);
    for(const key of ['poly','door','front','roofParts'])assert.deepEqual(b[key],old[key],id+' '+key);
    const [x,z]=exteriorAccess(b,env);
    assert.ok(!env.blocked(x,z,.3),id+' entry');
    for(const [a,c] of b.entryWalk?.path??[])assert.ok(!env.blocked(a,c,.265),id+' path');
    const moved={...b,fit:{...b.fit,arcadiaView:null},poly:[[0,0],...b.poly.slice(1)]};
    const other={...course,buildings:[moved]};
    fitArcadiaGardens(other);
    assert.equal(other.buildings[0],moved);
  }
});

test('Fairview split stair, brick pass-through and Doniphan porches use the pictured elevations',()=>{
  assert.equal(features(196,'garage-door').length,2);
  assert.equal(features(196,'porch').length,0);
  assert.ok(house(196).fit.streetDetails.at(-1).faces.some(([pts,,m])=>m==='WOOD'&&pts.some(([,y])=>y< -2)));
  assert.equal(features(198,'garage-door').length,0);
  assert.ok(features(198,'window').some(f=>f.face==='front'&&f.panes[0]===2));
  assert.ok(features(198,'door').some(f=>f.face==='left'));
  assert.equal(features(198,'service-meter').length,1);
  const arch=house(198).fit.streetDetails.at(-1);
  assert.ok(arch.faces.filter(([,,m])=>m==='BRICK').length>=48);
  for(const x of [-155.9,-156.6,-157.3,-158])assert.ok(!env.blocked(x,-557.14,.3),'arch approach');
  for(const id of [180,195,204,206])assert.ok(features(id,'garage-door').some(v=>v.openDepth&&v.shelving),String(id));
  assert.equal(features(195,'deck-chair').length,3);
  assert.equal(features(205,'deck-chair').length,2);
  assert.equal(features(180,'gable-vent').length,2);
});

test('the Doniphan hoops and hydrant stand clear of the driveways, kerbs and street trees',()=>{
  const props=planStreets(world,()=>1).get(1).filter(p=>p.source==='arcadia-gardens'&&p.views[0]>=3330&&p.views[0]<=3343);
  assert.deepEqual(props.map(p=>p.type).sort(),['hydrant','park-drive-goal','park-drive-goal']);
  for(const p of props){
    assert.equal(world.streetSurfaceAt(p.x,p.z),SURFACE.ROUGH);
    assert.equal(world.treesNear(p.x,p.z,.7).length,0);
    assert.equal(world.buildingAt(p.x,p.z),null);
    const mesh=new GeoBuffer();
    buildStreetItems(mesh,world,[p]);
    assert.ok(mesh.triangles>0&&mesh.triangles<=520);
    assert.ok(mesh.pos.every(Number.isFinite));
  }
});

test('the covered boat stands on the garage apron and leaves the other bay accessible',()=>{
  const item=planStreets(world,()=>1).get(1).find(it=>it.feature?.kind==='boat-trailer'&&it.x===-129.58);
  assert.ok(item);
  const {x,z}=item;
  assert.equal(world.streetSurfaceAt(x,z),SURFACE.PATH);
  assert.ok(env.blocked(x,z,.25));
  assert.ok(env.blocked(x-2.8,z,.15));
  assert.equal(env.blocked(x,z-3.15,.45),false);
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,[item]);
  assert.ok(buf.triangles>240&&buf.triangles<560,String(buf.triangles));
  for(const a of [buf.pos,buf.col,buf.nrm,buf.uv])assert.ok(a.every(Number.isFinite));
});

test('the extended cab can be boarded on both sides and backed out onto Fairview',()=>{
  const matches=course.residentialParking.filter(([id])=>id===94950);
  assert.equal(matches.length,1);
  const [id,x,z,h,kind,colour,variant]=matches[0];
  const v=newVehicle(kind,[x,z],h,{id,colour,variant}),health=v.health;
  assert.equal(variant,'extcab');
  assert.equal(world.streetSurfaceAt(x,z),SURFACE.PATH);
  for(const side of ['left','right'])assert.ok(!env.blocked(...doorPosition(v,side),.47));
  for(let i=0;i<22;i++)assert.equal(vehicleStep(v,{throttle:-1},world,.1).hits.length,0);
  assert.equal(v.health,health);
  assert.equal(world.streetSurfaceAt(v.x,v.z),SURFACE.ROAD);
});

test('all nine homes keep detail to the near mesh and stay within both triangle budgets',()=>{
  for(const [id] of matches)for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const report=buildBuilding(buf,house(id),{ground:(x,z)=>world.heightAt(x,z),yardWorld:world,lod});
    assert.deepEqual(report.warnings,[],String(id));
    assert.ok(report.triangles>0&&report.triangles<=(lod==='near'?1500:60),id+' '+report.triangles);
    assert.equal(buf.mat.includes(MAT.GLASS),lod==='near',String(id));
    for(const key of ['pos','nrm','col','uv'])assert.ok(buf[key].every(Number.isFinite));
  }
});
