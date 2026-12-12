import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import './three-register.mjs';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {SURFACE} from '../../public/golf/js/config.js';
import {GeoBuffer,buildBuilding,MAT} from '../../public/golf/js/houses.js';
import {greenStreet} from '../../public/golf/js/green-street.js';
import {collisionBuildings} from '../../public/golf/js/simpson-pavilions.js';

const root = new URL('../../public/golf/data2/',import.meta.url);
const world = await loadCityWorld('/d/',null,async path => new Response(await readFile(new URL(path.slice(3),root))));
const get = id => world.course.buildings.find(b=>b.id===id);
const ground = (x,z) => world.heightAt(x,z);
function model(id,lod='near') {
  const buf=new GeoBuffer();
  const report=buildBuilding(buf,get(id),{ground,lod,yardWorld:world});
  assert.deepEqual(report.warnings,[],String(id));
  for(const attr of [buf.pos,buf.nrm,buf.col,buf.uv]) assert.ok(attr.every(Number.isFinite));
  assert.ok(buf.idx.every(i=>i>=0 && i<buf.mat.length));
  return {buf,report};
}

test('Green Street metal shed retains a single overhead door facing east',()=>{
  const {buf}=model(823001743);
  const bay=buf.mat.flatMap((m,i)=>m===MAT.ROLL_UP?[buf.pos[i*3]]:[]);
  assert.equal(bay.length,4);
  assert.ok(bay.every(x=>x>-400.4 && x<-399.9));
  assert.ok(buf.mat.includes(MAT.METAL));
  assert.ok(!model(823001743,'far').buf.mat.includes(MAT.ROLL_UP));
  assert.equal(world.buildingAt(-416,3378)?.id,823001743);
  assert.equal(world.streetSurfaceAt(-417,3391),SURFACE.PATH);
});

test('Green Street tower silhouette, industrial pad, gate and container agree with the collision map',()=>{
  const tower=get(209164303);
  assert.equal(tower.kind,'industrial');
  assert.equal(tower.storeys,5);
  const {report,buf}=model(tower.id);
  const far=model(tower.id,'far');
  assert.ok(report.bounds[4]-report.floor>15);
  assert.ok(far.report.bounds[4]-report.floor>14);
  assert.ok(far.buf.triangles<=60 && buf.triangles<3500);
  assert.equal(report.signs[0].text,'Chillicothe');
  assert.equal(world.treesNear(-382.5,3362.5,.5).length,0);
  assert.equal(world.buildingAt(-382.5,3360)?.id,tower.id);
  const container=world.buildingAt(-378,3377);
  assert.equal(container?.greenSite,'container');
  assert.equal(world.surfaceAt(-378,3377),SURFACE.BUILDING);
  assert.ok(model(container.id).buf.mat.includes(MAT.METAL));
  assert.ok(model(container.id,'far').buf.triangles<60);
  const solids=collisionBuildings([tower]);
  assert.equal(solids.length,5);
  for(const b of solids) assert.ok(b.poly.every(([x])=>x< -397)||b.poly.every(([x])=>x> -391));
  for(let z=3360;z<=3396;z++){
    assert.equal(world.buildingAt(-394,z),null);
    assert.equal(world.streetSurfaceAt(-394,z),SURFACE.PATH);
  }
  const n=world.course.buildings.length;
  greenStreet(world.course,world.surface);
  assert.equal(n,world.course.buildings.length);
});

test('opposite homes have individual surveyed openings on the aligned footprints',()=>{
  for(const id of [277327625,493870702,1000848441]){
    const {buf}=model(id);
    assert.equal(get(id).fit.streetReference.street,'Green');
    assert.ok(buf.mat.includes(MAT.DOOR));
    assert.ok(buf.mat.includes(MAT.GLASS));
    assert.ok(buf.triangles<1500);
  }
});
