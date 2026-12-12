import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer, MAT } = await import('../../public/golf/js/houses.js');
const { buildingPavements, pavementStations } = await import('../../public/golf/js/pavement.js');
const { fitSouthHomes } = await import('../../public/golf/js/south-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3),data))));
const byId = new Map(w.course.buildings.map(b=>[b.id,b]));
const ids = [
  848282251, 873173145, 73496150, 351797120, 716381670, 1043606691, 610197820, 605818140, 215055416,
  362729160, 360257160, 510077090, 271262143, 201463665, 812843400, 585058485, 1045268713, 817447,
  161527327, 542254205, 1032404628, 9994376, 1067175828, 198422229, 115354451, 901036363, 241811170,
  241458235, 916847589, 846816451, 486260990, 873211382, 995267269, 41584879, 23252443,
];
const buildings = ids.map(id=>byId.get(id));
const ground = (x,z)=>w.heightAt(x,z);

test('the numbered streets retain their source frames and match the local survey',()=>{
  const streets = new Set(), views = new Set();
  for(const b of buildings){
    const {street,camera:[x,z],views:frames} = b.fit.streetReference;
    streets.add(street);
    frames.forEach(n=>views.add(n));
    assert.equal(b.style.source,'seen');
    assert.ok(!b.door);
    assert.ok(b.poly.some(([a,c])=>Math.hypot(a-x,c-z)<39),b.id);
    for(const [,spec,min] of buildingPavements(b)) assert.ok(pavementStations(spec,min).length>1,b.id);
  }
  assert.equal(views.size,65);
  assert.deepEqual([...streets].sort(),['1st Street','2nd Street','3rd Street']);
});

test('the porch and facade overrides respect authored fronts, geometry and entrances',()=>{
  const {style,fit,...b} = byId.get(585058485);
  const sample = {...b,front:-Math.PI/2};
  const protectedHome = {...sample,door:[0,0,0]};
  const moved = {...sample,poly:[[0,0],[1,0],[0,1]]};
  const course = {...w.course,buildings:[sample,protectedHome,moved]};
  fitSouthHomes(course);
  const [fixed,kept,skipped] = course.buildings;
  assert.equal(fixed.front,Math.PI);
  assert.equal(fixed.poly,sample.poly);
  assert.equal(fixed.roofParts,sample.roofParts);
  assert.equal(kept,protectedHome);
  assert.equal(skipped,moved);
  fitSouthHomes(course);
  assert.equal(course.buildings[0],fixed);
  assert.equal(byId.get(241458235).fit.planting[0].kind,'flagpole');
  assert.ok(byId.get(241811170).fit.features.some(f=>f.kind==='porch' && f.stepRails));
  assert.equal(byId.get(846816451).style.wall2.where,'upper');
});

test('all 35 matched sites build finite LODs without warnings or outlying costs',()=>{
  let total=0;
  for(const b of buildings){
    const near=new GeoBuffer(),far=new GeoBuffer();
    const a=buildBuilding(near,b,{ground,yardWorld:w});
    const d=buildBuilding(far,b,{ground,lod:'far'});
    assert.deepEqual(a.warnings,[],String(b.id));
    assert.deepEqual(d.warnings,[],String(b.id));
    assert.ok(a.triangles<1300 && d.triangles<50,String(b.id));
    for(const mesh of [near,far]){
      for(const key of ['pos','nrm','col','uv']) assert.ok(mesh[key].every(Number.isFinite),b.id);
      assert.ok(mesh.idx.every(i=>i>=0 && i<mesh.mat.length));
    }
    assert.ok(!far.mat.includes(MAT.GLASS));
    total+=a.triangles;
  }
  assert.ok(total/buildings.length<760);
});
