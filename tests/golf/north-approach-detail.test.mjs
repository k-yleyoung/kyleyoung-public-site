import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {SURFACE} from '../../public/golf/js/config.js';
import {GeoBuffer,MAT} from '../../public/golf/js/houses.js';
import {canEnter} from '../../public/golf/js/interiors.js';
import {fitNorthApproachDetail} from '../../public/golf/js/north-approach-detail.js';
import {buildStreetItems,planStreets} from '../../public/golf/js/streetkit.js';
import {doorPosition,newVehicle,vehicleStep} from '../../public/golf/js/vehicle.js';
import {loadCityWorld} from '../../public/golf/js/world.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async u=>new Response(await readFile(new URL(u))));
const {course}=world,env=worldEnv(world);
const source='north-approach-detail';
const paved=(x,z)=>[SURFACE.PATH,SURFACE.ROAD].includes(world.streetSurfaceAt(x,z));

test('Hornet Road additions require the corresponding surveyed footprint and junction, and run once',()=>{
  const repeat={...course};
  fitNorthApproachDetail(repeat);
  assert.deepEqual(repeat,course);
  const buildings=course.buildings.filter(b=>b.id===24||b.id===10);
  assert.equal(buildings.length,2);
  assert.equal(world.safeZoneAt(-25,-1320)?.kind,'school');
  for(const b of buildings)assert.equal(canEnter(world,b),false);
  for(const fixture of [
    {buildings:buildings.map(b=>({...b,poly:b.poly.map(([x,z])=>[x+1,z])}))},
    {roads:course.roads.filter(r=>r.id!==18570684)},
  ]){
    const other={...course,surveyedStreetProps:[],...fixture};
    fitNorthApproachDetail(other);
    assert.equal(other.surveyedStreetProps.length,0);
    assert.equal(other.siteParking,course.siteParking);
    assert.equal(other.features,course.features);
  }
});

test('the curb paint, draped aprons, flags and district siding stream within budget',()=>{
  const items=planStreets(world,(x,z)=>x<20&&x>-175&&z<-1170&&z>-1680?'n':null)
    .get('n').filter(it=>it.source===source);
  assert.deepEqual(items.filter(p=>p.type==='north-approach').map(p=>p.part).sort(),
    ['forecourt','junction','office','wing']);
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,items,[]);
  assert.ok(buf.triangles>0&&buf.triangles<3200,buf.triangles);
  for(const m of [MAT.METAL,MAT.GLASS,MAT.FLAG])assert.ok(buf.mat.includes(m));
  for(const a of [buf.pos,buf.nrm,buf.uv,buf.col])assert.ok(a.every(Number.isFinite));
});

test('new tree rows stand on lawn, the west sidewalk stays clear and asphalt respects the grass islands',()=>{
  const trees=course.photoTrees.filter(([x,z])=>x>-135&&x<0&&z<-1250&&z>-1600);
  assert.ok(trees.length>=24);
  for(const [x,z] of trees){
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    assert.equal(world.treesNear(x,z,1).length,1);
  }
  for(let z=-1359;z<-1289;z++){
    assert.ok(paved(-101.1,z));
    assert.ok(!env.blocked(-101.1,z,.44));
  }
  for(const [x,z] of [[-107,-1462],[-87,-1478.5],[-67,-1431.7],[-47,-1478.5],[-27,-1498.6]]){
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    assert.equal(world.streetSurfaceAt(x+8,z),SURFACE.ROAD);
  }
});

test('eight parked cars have unique saves, accessible doors and room to reverse out between neighbors',()=>{
  const bays=[...(course.thirdStreetParking??[]),...course.siteParking,...course.residentialParking];
  const here=bays.filter(([id])=>id>=94830&&id<=94837);
  assert.equal(here.length,8);
  assert.equal(new Set(here.map(p=>p[0])).size,8);
  const fleet=bays.filter(([,x,z])=>x>-150&&x<0&&z<-1250&&z>-1600)
    .map(([id,x,z,h,k,colour,variant])=>newVehicle(k,[x,z],h,{id:'park:'+id,colour,variant}));
  for(const [id,x,z] of here){
    const parked=fleet.find(v=>v.id==='park:'+id),v={...parked};
    const others=fleet.filter(p=>p!==parked).map(p=>({...p}));
    assert.ok(others.every(o=>Math.hypot(x-o.x,z-o.z)>5));
    for(const side of ['left','right']){
      const door=doorPosition(v,side);
      assert.ok(!env.blocked(...door,.55)&&paved(...door),v.id);
    }
    for(let i=0;i<20;i++){
      assert.ok(paved(v.x,v.z),v.id);
      assert.equal(vehicleStep(v,{throttle:-1},world,.1,{others}).hits.length,0,v.id);
    }
    assert.ok(Math.hypot(v.x-x,v.z-z)>5,v.id);
    assert.equal(v.health,parked.health);
  }
});
