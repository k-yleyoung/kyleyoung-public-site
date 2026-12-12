import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import './three-register.mjs';
import {loadCityWorld,pointInPolygon} from '../../public/golf/js/world.js';
import {SURFACE} from '../../public/golf/js/config.js';
import {GeoBuffer,buildBuilding,MAT} from '../../public/golf/js/houses.js';
import {fitIndustrialRoad} from '../../public/golf/js/industrial-road.js';
import {newVehicle,vehicleStep,parkedVehicleKind} from '../../public/golf/js/vehicle.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(root.href, null, async url => new Response(readFileSync(new URL(url))));
const {course} = world;
const sites = course.buildings.filter(b => b.industrialSite);
const model = name => sites.find(b => b.industrialSite.model === name);
function build(b,lod='near') {
  const buf = new GeoBuffer();
  const report = buildBuilding(buf,b,{ground:(x,z)=>world.heightAt(x,z),lod,yardWorld:world});
  assert.deepEqual(report.warnings,[]);
  for(const attr of [buf.pos,buf.nrm,buf.col,buf.uv]) assert.ok(attr.every(Number.isFinite));
  assert.ok(buf.idx.every(i=>i>=0 && i<buf.mat.length));
  return {buf,report};
}

test('12 corrugated grain bins keep their original collision rings and transfer gantries',()=>{
  const bins=sites.filter(b=>b.industrialSite.model==='bin');
  assert.equal(bins.length,12);
  for(const b of bins){
    assert.equal(b.kind,'industrial');
    assert.equal(b.poly.length,19);
    const [x,z]=[0,1].map(i=>b.poly.reduce((sum,p)=>sum+p[i],0)/b.poly.length);
    assert.equal(world.buildingAt(x,z)?.id,b.id);
    const {buf,report}=build(b);
    assert.ok(buf.mat.includes(MAT.ROLL_UP));
    assert.ok(!buf.mat.includes(MAT.GLASS));
    if(b.id===947729457)assert.ok(report.bounds[4]-report.floor>19);
  }
  for (const [x,z] of [[972.5,3300.5],[996.5,3333.5],[991.5,3368.5]])
    assert.equal(world.treesNear(x,z,.5).length,0);
});

test('Industrial Road office, parcel depot and warehouse have different elevations and signs',()=>{
  assert.equal(sites.length,19);
  let near=0,far=0;
  for(const b of sites) {
    const close=build(b),distant=build(b,'far');
    near+=close.report.triangles;
    far+=distant.report.triangles;
    assert.ok(distant.report.triangles<close.report.triangles);
    assert.equal(distant.report.signs.length,0);
  }
  assert.ok(near<32_000 && far<4_000);
  for(const [name,label] of [['warehouse','BURRUS WAREHOUSE'],['parcel','UPS'],['gloves','MID WEST QUALITY GLOVES'],['foods',"McG's"]]){
    const {report}=build(model(name));
    assert.ok(report.signs.some(s=>s.text===label),name);
  }
  assert.ok(build(model('gloves')).buf.mat.includes(MAT.VARIEGATED_BRICK));
  assert.ok(!build(model('garage'),'far').buf.mat.includes(MAT.ROLL_UP));
  assert.equal(world.buildingAt(1052,3336)?.id,model('trailer').id);
  assert.equal(world.surfaceAt(1052,3336),SURFACE.BUILDING);
});

test('service drive stays clear, parked cars fit and reloading does not add duplicates',()=>{
  for(let x=932;x<1009;x++) {
    assert.equal(world.streetSurfaceAt(x,3357),SURFACE.PATH);
    assert.equal(world.buildingAt(x,3357),null);
  }
  const cars=course.parked.filter(([x,z])=>x>930&&x<1030&&z>3230&&z<3410);
  assert.equal(cars.length,11);
  for(const [x,z,yaw,k] of cars) {
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.PATH);
    const v=newVehicle(parkedVehicleKind(k),[x,z],yaw);
    assert.deepEqual(vehicleStep(v,{},world,1/60).hits,[]);
    assert.ok(Math.hypot(v.x-x,v.z-z)<.001);
  }
  const count=()=>[course.buildings.length,course.parked.length,course.features.surveyedPavement.length];
  const before=count();
  fitIndustrialRoad(course,world.surface,pointInPolygon);
  assert.deepEqual(count(),before);
});
