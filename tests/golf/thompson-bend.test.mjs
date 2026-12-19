import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { fitThompsonBend } from '../../public/golf/js/thompson-bend.js';
import { fitFairviewDoniphan } from '../../public/golf/js/fairview-doniphan.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/',null,async path=>new Response(await readFile(new URL(path.slice(3),data))));
const {course} = world;
const shop = 810003356;
const bend = [177,179,186,189,199,207,208,shop];
const west = [171,180,182,184,196,198,206,217];
const building = id=>course.buildings.find(b=>b.id===id);
const features = (id,kind)=>building(id).fit.features.filter(f=>f.kind===kind);

test('the Thompson bend, Doniphan and Fairview match their photographs and apply only once',()=>{
  const copy={...course, buildings:course.buildings.slice()};
  fitThompsonBend(copy);
  fitFairviewDoniphan(copy);
  assert.equal(copy.buildings.length,course.buildings.length);
  assert.ok(copy.buildings.every((b,i)=>b===course.buildings[i]));
  for (const key of ['surveyedStreetProps','mownLawns','treeCrownProfiles','frontageGrass','roads'])
    assert.equal(copy[key],course[key]);
  for (const id of [...bend,...west]) {
    const b=building(id);
    assert.equal(b.style.source,'seen');
    if (id===177) {
      assert.equal(b.fit.accessoryReference.house,186);
      assert.ok(b.fit.accessoryReference.views.includes(3359));
      continue;
    }
    const {camera:[x,z],views}=b.fit.streetReference;
    assert.ok(views.length && views.every(Number.isInteger));
    assert.ok(b.poly.some(([a,c])=>Math.hypot(x-a,z-c)<39),String(id));
    const stale={...b,fit:{},poly:b.poly.map(([a,c])=>[a+100,c])};
    const other={...course,buildings:[stale]};
    fitThompsonBend(other);
    fitFairviewDoniphan(other);
    assert.equal(other.buildings[0],stale);
    assert.equal(other.buildings.length,1);
  }
});

test('the split level, dormers, covered porch and garage openings match the visible elevations',()=>{
  assert.equal(features(196,'garage-door').length,2);
  assert.equal(features(171,'porch').filter(f=>f.stepRails).length,2);
  assert.ok(features(180,'garage-door').some(f=>f.shelving && f.openDepth>4));
  assert.equal(features(207,'garage-door').length,3);
  assert.equal(features(207,'board-fence').length,2);
  assert.equal(features(208,'garage-door').filter(f=>f.windows===4).length,2);
  assert.equal(features(189,'dormer').filter(f=>f.face==='front').length,2);
  assert.equal(features(189,'porch')[0].columns,4);
  assert.equal(world.buildingAt(118,-561),null);
  assert.equal(world.streetSurfaceAt(118,-561),SURFACE.ROUGH);
  assert.equal(world.buildingAt(118,-564)?.id,189);
  assert.equal(world.buildingAt(138,-582)?.id,shop);
  assert.equal(world.streetSurfaceAt(138,-582),SURFACE.BUILDING);
  assert.equal(course.buildings.filter(b=>b.id===shop).length,1);
  assert.equal(building(223).fit.interiorProfile,'dale-drive');
});

test('driveways and walks reach the road or shared apron without entering buildings or crossing trunks',()=>{
  for (const id of [...bend,...west]) {
    const b=building(id);
    for (const [type,spec,min] of buildingPavements(b)) {
      const points=pavementStations(spec,min);
      assert.ok(points.length>1,String(id));
      if (type==='driveway') {
        const [[x,z],[a,c]]=spec.path;
        const k=.5/Math.hypot(a-x,c-z);
        const fromBranch=b.driveway.branches?.includes(spec);
        assert.equal(world.streetSurfaceAt(x+(x-a)*k,z+(z-c)*k),fromBranch?SURFACE.PATH:SURFACE.ROAD,String(id));
      }
      for (const [i,p] of points.entries()) {
        if (i && i<points.length-1)
          assert.ok([SURFACE.PATH,SURFACE.ROAD].includes(world.streetSurfaceAt(p.x,p.z)),String(id));
        assert.equal(world.treesNear(p.x,p.z,p.width/2+.4).length,0,String(id));
        for (const t of [-.5,0,.5]) {
          const x=p.x+t*p.width*p.nx, z=p.z+t*p.width*p.nz;
          assert.ok(!world.buildingAt(x,z),String(id));
          assert.ok(Math.hypot(x-166,z+474)>23);
        }
      }
    }
  }
});

test('new lawns, mailboxes and utility runs clear traffic and preserve linked wire spans',()=>{
  const items=planStreets(world,()=>1).get(1);
  const details=items.filter(p=>['thompson-bend','doniphan'].includes(p.source));
  assert.equal(details.filter(p=>p.type==='mailbox').length,4);
  const line=details.filter(p=>p.type==='pole' && p.source==='thompson-bend');
  assert.equal(line.length,3);
  assert.equal(line[0].prev.source,'dale-drive-frontage');
  for(const p of line) assert.ok(items.includes(p.prev));
  for (const p of details) {
    assert.equal(world.streetSurfaceAt(p.x,p.z),SURFACE.ROUGH);
    assert.ok(!world.buildingAt(p.x,p.z));
    assert.equal(world.treesNear(p.x,p.z,1).length,0);
  }
  const mesh=new GeoBuffer();
  buildStreetItems(mesh,world,details);
  assert.ok(mesh.pos.length && mesh.pos.every(Number.isFinite));
  for(const r of course.roads.filter(r=>[18569725,18570088,18570675,845498175].includes(r.id) ||
    r.id===18570001 && r.a===150))
    assert.equal(r.sidewalk,'none',r.name);
  for (const [x,z] of [[-53,-535],[-144.5,-535.1],[-236.4,-423],[141.5,-549.2],[-160.7,-374.6]])
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROAD,x+','+z);
});

test('street and distant meshes stay under budget and contain no invalid faces',()=>{
  for (const id of [...bend,...west]) for (const lod of ['near','far']) {
    const mesh=new GeoBuffer();
    const result=buildBuilding(mesh,building(id),{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(result.warnings,[],String(id));
    assert.ok(result.triangles>0 && result.triangles<=(lod==='near'?1500:60),id+' '+lod+' '+result.triangles);
    for(const key of ['pos','col','uv','nrm']) assert.ok(mesh[key].every(Number.isFinite));
  }
});
