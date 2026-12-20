import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { exteriorAccess } from '../../public/golf/js/interiors.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { loadCityWorld, pavementPolygon } from '../../public/golf/js/world.js';
import { paintGrassVerges } from '../../public/golf/js/worldview.js';
import { fitDaleJunction } from '../../public/golf/js/dale-junction.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const w=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=w,env=worldEnv(w),ground=(x,z)=>w.heightAt(x,z);
const original=JSON.parse(await readFile(new URL('course.json',data)));
const get=(id,map=course)=>map.buildings.find(b=>b.id===id);

test('Dale junction details stay on the registered sites and keep the doors usable',()=>{
  const copy={...course};
  fitDaleJunction(copy);
  for(const key of ['buildings','roads','residentialParking','photoTrees','frontageGrass','surveyedStreetProps'])
    assert.equal(copy[key],course[key]);
  const stale={...course,buildings:[{...get(212),poly:[[0,0],[1,0],[0,1]],fit:{streetReference:{}}}]};
  fitDaleJunction(stale);
  assert.equal(stale.buildings[0].fit.junctionViews,undefined);
  for(const id of [186,199,207,212,213,218,221,229,241]){
    const b=get(id);
    assert.ok(b.fit.junctionViews.length>=2);
    assert.ok(b.fit.streetDetails.every(g=>g.near&&g.faces.length));
    for(const key of ['poly','front','roofParts','door'])assert.deepEqual(b[key],get(id,original)[key],id+' '+key);
    const [x,z]=exteriorAccess(b,env);
    assert.ok(!env.blocked(x,z,.31),String(id));
    for(const lod of ['near','far']){
      const mesh=new GeoBuffer();
      const report=buildBuilding(mesh,b,{ground,yardWorld:w,lod});
      assert.deepEqual(report.warnings,[],String(id));
      assert.ok(report.triangles>0&&report.triangles<=(lod==='near'?1500:60),id+' '+lod+' '+report.triangles);
      for(const key of ['pos','nrm','uv','col'])assert.ok(mesh[key].every(Number.isFinite));
    }
  }
  assert.deepEqual(get(212).fit.parts.slice(1,3).map(p=>p.type),['flat','shed']);
  assert.equal(get(229).fit.parts[0].type,'hip');
  assert.equal(get(207).fit.planting.filter(p=>p.kind==='flagpole').length,1);
  assert.equal(get(241).fit.streetDetails.filter(g=>g.at).length,2);
});

test('Dale wire spans, Arcadia hoop and parked pickups sit on the photographed surfaces',()=>{
  const props=course.surveyedStreetProps.filter(p=>p.source==='dale-junction');
  assert.equal(props.length,6);
  for(const p of props)assert.equal(w.streetSurfaceAt(p.x,p.z),SURFACE.ROUGH);
  const poles=props.filter(p=>p.type==='pole'&&p.nameJunction==null);
  assert.deepEqual(poles.map(p=>p.prev.x),[147.87,121.7,89.44]);
  for(const p of poles)assert.ok(course.surveyedStreetProps.includes(p.prev));
  for(const id of [94701,94702]){
    const cars=course.residentialParking.filter(v=>v[0]===id);
    assert.equal(cars.length,1);
    const [,x,z,heading,model,colour,variant]=cars[0];
    assert.equal(model,'pickup');
    assert.equal(w.streetSurfaceAt(x,z),SURFACE.PATH);
    assert.ok(!env.blocked(x,z,.85));
    const truck=newVehicle(model,[x,z],heading,{colour,variant});
    for(let i=0;i<140&&Math.hypot(truck.x-x,truck.z-z)<4;i++)
      assert.equal(vehicleStep(truck,{throttle:-1},w,1/60).hits.length,0);
    assert.ok(Math.hypot(truck.x-x,truck.z-z)>=4);
    assert.equal(w.streetSurfaceAt(truck.x,truck.z),SURFACE.PATH);
  }
});

test('the Doniphan signs share the timber pole at the photographed corner',()=>{
  const items=planStreets(w,(x,z)=>Math.hypot(x+53,z+467)<28?'here':null).get('here');
  const posts=items.filter(p=>(p.nameJunction===83||p.junction===83)&&p.blades);
  assert.equal(posts.length,1);
  assert.equal(posts[0].type,'pole');
  assert.deepEqual(posts[0].blades.map(s=>s.text),['DONIPHAN ST','ARCADIA RD']);
  for(const [pts] of get(218).fit.streetDetails[0].faces)
    assert.ok(pts.every(([, ,z])=>z< -479.9),'garage details must stay behind the driveway');
  assert.equal(course.surveyedStreetProps.find(p=>p.nameJunction===83).blades,undefined);
});

test('the finish atlas follows the gameplay grass strips in world coordinates',()=>{
  const draws=[],transforms=[];
  const ctx={canvas:{width:2048,height:1024},save(){},restore(){},
    scale(...a){transforms.push(a)},translate(...a){transforms.push(a)},beginPath(){draws.push([])},
    moveTo(...p){draws.at(-1).push(p)},lineTo(...p){this.moveTo(...p)},fill(){}};
  paintGrassVerges(ctx,{course:{}});
  assert.deepEqual(transforms,[]);
  paintGrassVerges(ctx,w);
  const {minX,minZ,maxX,maxZ}=w.bounds;
  assert.deepEqual(transforms,[[2048/(maxX-minX),1024/(maxZ-minZ)],[-minX,-minZ]]);
  assert.deepEqual(draws,course.frontageGrass.map(g=>pavementPolygon(g.sections)));
  assert.ok(draws.flat(2).every(Number.isFinite));
  for(const r of course.roads.filter(r=>[18570678,18569212].includes(r.id)&&r.a===82))
    assert.equal(r.sidewalk,'none');
});
