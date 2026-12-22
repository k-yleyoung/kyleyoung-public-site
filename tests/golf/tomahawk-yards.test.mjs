import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { fitTomahawkYards } from '../../public/golf/js/tomahawk-yards.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { planStreets, buildStreetItems } from '../../public/golf/js/streetkit.js';
import { pavementStations } from '../../public/golf/js/pavement.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { assertSameDrive } from './carried-drive.mjs';

const root=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(root.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world;
const original=JSON.parse(await readFile(new URL('course.json',root)));
const ids=[38,40,58,67,1067,69,84,85,98,114,124,122];
const site=id=>course.buildings.find(b=>b.id===id);
const source=id=>original.buildings.find(b=>b.id===id);
const patches=course.frontagePavement.filter(p=>p.id?.startsWith?.('tomahawk-'));

test('the supplementary Tomahawk angles keep old references, outlines and surveyed entrances',()=>{
  const copy={...course};
  fitTomahawkYards(copy);
  for(const field of ['frontagePavement','frontageGrass','mownLawns','photoTrees','treeCrownProfiles','surveyedStreetProps'])
    assert.equal(copy[field],course[field]);
  for(const id of ids) {
    const b=site(id);
    for(const field of ['poly','roofParts','kind','front','coverPosts'])
      assert.deepEqual(b[field],source(id)[field],id+' '+field);
    // The earlier 0649–0650 pass already moved this duplex entrance.
    assert.deepEqual(b.door,id===124?[-136.03,-809.31,-1.593]:source(id).door,id+' entry');
    assert.equal(copy.buildings.find(o=>o.id===id),b);
    assert.ok(b.fit.tomahawkViews.every(i=>i>=3385 && i<=3433 || i>=3574 && i<=3576));
    const stale={...b,fit:{...b.fit,tomahawkViews:null},poly:[[1,2],...b.poly.slice(1)]};
    const moved={...course,buildings:[stale]};
    fitTomahawkYards(moved);
    assert.equal(moved.buildings[0],stale);
    assert.equal(moved.frontagePavement,course.frontagePavement);
  }
  for(const id of [114,124]) assertSameDrive(site(id).driveway,source(id).driveway,id);
  assert.deepEqual(site(40).fit.streetReference.views,[470]);
  assert.deepEqual(site(122).fit.streetReference.views,[3389]);
  const other={...original,origin:null};
  fitTomahawkYards(other);
  assert.equal(other.buildings,original.buildings);
});

test('timber deck, recessed carport, masonry gables and paired dormers render at both budgets',()=>{
  for(const id of ids) for(const lod of ['near','far']) {
    const buf=new GeoBuffer();
    const r=buildBuilding(buf,site(id),{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(r.warnings,[],String(id));
    assert.ok(r.triangles>0 && r.triangles<=(lod==='near'?1500:60),id+' '+r.triangles);
    for(const attr of ['pos','nrm','col','uv'])assert.ok(buf[attr].every(Number.isFinite));
    if(lod==='near' && [114,124,98].includes(id))assert.ok(buf.mat.includes(MAT.STONE));
    if(lod==='near' && id===38)assert.ok(!buf.mat.includes(MAT.GARAGE));
  }
  for(const kind of ['garage-door','dormer'])assert.equal(site(122).fit.features.filter(f=>f.kind===kind).length,2);
  assert.equal(site(124).fit.features.filter(f=>f.shelving).length,1);
});

test('revised driveways avoid trunks and walls and each flare bridges the gap to the curb',()=>{
  assert.equal(patches.length,3);
  for(const id of [38,40,58,69,85,98,114,124]) {
    const drive=site(id).driveway;
    if(![114,124].includes(id))for(const p of pavementStations(drive,1.6)){
      assert.equal(world.treesNear(p.x,p.z,p.width/2+.4).length,0,String(id));
      for(const side of [-.5,0,.5])
        assert.ok(!world.buildingAt(p.x+p.nx*p.width*side,p.z+p.nz*p.width*side),String(id));
    }
    const flare=patches.find(p=>p.id==='tomahawk-'+id);
    const [start,end]=drive.path;
    let [x,z]=start;
    if(flare){
      const [[a,b],[c,d]]=flare.sections[0];
      x=(a+c)*.5;z=(b+d)*.5;
      for(let j=0;j<=10;j++){
        const u=j/10;
        assert.ok([SURFACE.PATH,SURFACE.ROAD].includes(world.streetSurfaceAt(x+(start[0]-x)*u,z+(start[1]-z)*u)),String(id));
      }
    }
    const heading=Math.atan2(end[0]-x,z-end[1]),dx=Math.sin(heading),dz=-Math.cos(heading);
    assert.equal(world.streetSurfaceAt(x-.5*dx,z-.5*dz),SURFACE.ROAD,String(id));
    const v=newVehicle('suv',[x-3.1*dx,z-3.1*dz],heading);
    for(let i=0;i<145 && Math.hypot(v.x-x,v.z-z)<3.6;i++)
      assert.deepEqual(vehicleStep(v,{throttle:.65},world,1/60).hits,[],String(id));
    assert.equal(world.streetSurfaceAt(v.x,v.z),SURFACE.PATH,String(id));
  }
});

test('mailboxes and service posts stand clear of paved ground and the new crowns',()=>{
  const fixtures=planStreets(world,(x,z)=>x>-150&&x<-75&&z>-1060&&z<-810?'here':null)
    .get('here').filter(p=>p.source==='tomahawk-yards');
  assert.equal(fixtures.length,10);
  for(const p of fixtures){
    assert.equal(world.streetSurfaceAt(p.x,p.z),SURFACE.ROUGH);
    assert.equal(world.treesNear(p.x,p.z,1).length,0);
  }
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,fixtures);
  assert.ok(buf.pos.length && buf.pos.every(Number.isFinite));
});
