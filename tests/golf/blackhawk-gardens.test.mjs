import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCityWorld} from '../../public/golf/js/world.js';
import {worldEnv} from '../../public/golf/js/avatar.js';
import {exteriorAccess} from '../../public/golf/js/interiors.js';
import {planStreets,buildStreetItems} from '../../public/golf/js/streetkit.js';
import {buildBuilding,GeoBuffer} from '../../public/golf/js/houses.js';
import {buildingPavements,pavementStations} from '../../public/golf/js/pavement.js';
import {fitBlackhawkGardens} from '../../public/golf/js/blackhawk-gardens.js';
import {SURFACE} from '../../public/golf/js/config.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const w=await loadCityWorld(data.href,null,async path=>new Response(await readFile(new URL(path))));
const {course}=w,env=worldEnv(w);
const raw=JSON.parse(await readFile(new URL('course.json',data)));
const homes=course.buildings.filter(b=>b.fit?.blackhawkGardenViews);
const ground=(x,z)=>w.heightAt(x,z);

test('the eight Blackhawk and Arrowhead duplexes retain the roof, entrance and footprint survey',()=>{
  assert.deepEqual(homes.map(b=>b.id).sort(),[108,109,110,125,126,127,128,133]);
  const copy={...course};
  fitBlackhawkGardens(copy);
  for(const key of ['buildings','roads','photoTrees','treeCrownProfiles','surveyedStreetProps'])
    assert.equal(copy[key],course[key]);
  for(const b of homes){
    const before=raw.buildings.find(h=>h.id===b.id);
    for(const key of ['poly','front','door','roofParts','kind'])assert.deepEqual(b[key],before[key]);
    assert.ok(exteriorAccess(b,env));
    const site={...b,fit:{...b.fit,blackhawkGardenViews:null}};
    for(const change of [
      {buildings:[{...site,poly:[[0,0],...b.poly.slice(1)]}]},
      {buildings:[site],origin:null},
      {buildings:[site],roads:course.roads.filter(r=>r.id!==1331559247)},
    ]){
      const stale={...course,...change};
      fitBlackhawkGardens(stale);
      assert.equal(stale.buildings,change.buildings);
      assert.equal(stale.surveyedStreetProps,course.surveyedStreetProps);
      assert.equal(stale.photoTrees,course.photoTrees);
    }
  }
});

test('porches, service hardware, stone bands and patios fit the near bounds and skip the far mesh',()=>{
  for(const b of homes)for(const lod of ['near','far']){
    const buf=new GeoBuffer(),r=buildBuilding(buf,b,{ground,lod,yardWorld:w});
    assert.deepEqual(r.warnings,[],String(b.id));
    assert.ok(r.triangles>0&&r.triangles<=(lod==='near'?1500:60),String(b.id));
    const [x,,z,a,,c]=r.bounds,limit=r.allowance+.05;
    const xs=b.poly.map(p=>p[0]),zs=b.poly.map(p=>p[1]);
    assert.ok(x>=Math.min(...xs)-limit&&z>=Math.min(...zs)-limit&&
      a<=Math.max(...xs)+limit&&c<=Math.max(...zs)+limit,String(b.id));
    for(const key of ['pos','nrm','uv','col'])assert.ok(buf[key].every(Number.isFinite));
  }
});

test('the signed corners stand off the loop and both pairs of street blades render',()=>{
  const fixtures=planStreets(w,(x,z)=>x>-480&&x<-330&&z<-760&&z>-870?'loop':null)
    .get('loop').filter(p=>p.source==='blackhawk-gardens');
  assert.equal(fixtures.length,4);
  for(const {x,z} of fixtures){
    assert.equal(w.streetSurfaceAt(x,z),SURFACE.ROUGH);
    assert.equal(w.treesNear(x,z,.88).length,0);
    assert.ok(!w.buildingAt(x,z));
  }
  const buf=new GeoBuffer();
  const signs=buildStreetItems(buf,w,fixtures);
  assert.deepEqual([...new Set(signs.map(s=>s.text))].sort(),['ARROWHEAD','BLACKHAWK','N FAIR','STOP']);
  assert.ok(buf.triangles<=400&&buf.pos.every(Number.isFinite));
});

test('landscaping tracks the six aerial pairs without planting on a driveway',()=>{
  const positions=[[-350.18,-841.49],[-410.28,-841.19],[-379.96,-841.19],
    [-366.1,-825.41],[-396.81,-824.84],[-411.49,-824.81]];
  for(const [x,z] of positions){
    assert.equal(w.treesNear(x,z,1.5).length,1);
    assert.equal(w.streetSurfaceAt(x,z),SURFACE.ROUGH);
  }
  for(const b of homes){
    for(const [,pavement,width] of buildingPavements(b)){
      const points=pavementStations(pavement,width);
      for(const p of points)assert.equal(w.treesNear(p.x,p.z,p.width/2+.35).length,0,b.id);
      for(const p of points.slice(1,-2)){
        assert.ok([SURFACE.ROAD,SURFACE.PATH].includes(w.streetSurfaceAt(p.x,p.z)),String(b.id));
        assert.ok(!env.blocked(p.x,p.z,.67),String(b.id));
      }
    }
  }
});
