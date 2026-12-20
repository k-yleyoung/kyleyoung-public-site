import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { exteriorAccess } from '../../public/golf/js/interiors.js';
import { buildBuilding, GeoBuffer, treatmentOf } from '../../public/golf/js/houses.js';
import { fitWashingtonCourt } from '../../public/golf/js/washington-court.js';
import { fitTimberCourt } from '../../public/golf/js/timber-court.js';
import { newVehicle, doorPosition, vehicleStep } from '../../public/golf/js/vehicle.js';
import { readTown } from '../../public/golf/js/town-progress.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const world=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const {course}=world, env=worldEnv(world);
const original=JSON.parse(await readFile(new URL('course.json',data)));
const ground=(x,z)=>world.heightAt(x,z);
const get=(id,map=course)=>map.buildings.find(b=>b.id===id);
const rows=[139,143,144,153,154,157,161,162,168,169];
const bank=890006501, canopy=890006502;
const sites=[...rows,149,176,bank,canopy].map(id=>get(id));

test('36 Timber Villa entrances keep their surveyed foundations and walks',()=>{
  let count=0;
  for(const id of rows){
    const b=get(id),raw=get(id,original);
    assert.deepEqual(b.poly,raw.poly);
    assert.deepEqual(b.roofParts,raw.roofParts);
    assert.equal(b.fit.timberCourt,true);
    if(id!==139&&id!==143)assert.deepEqual(b.door,raw.door);
    const n=b.fit.features.filter(f=>f.kind==='door').length;
    assert.equal(n,id===157||id===168?2:4);
    assert.ok(b.entryWalks.length>=n);
    count+=n;
  }
  assert.equal(count,36);
  assert.ok(get(143).door[0]>51.6);
  assert.equal(get(176).industrialSite.model,'doniphan-loft');
  assert.equal(get(bank).industrialSite.model,'north-washington-branch');
  for(const b of sites.filter(b=>b.door)){
    const [x,z]=exteriorAccess(b,env);
    assert.ok(!env.blocked(x,z,.32),String(b.id));
    assert.ok(Math.hypot(x-b.door[0],z-b.door[1])<1,String(b.id));
  }
});

test('court overlays are safe to reapply and skip stale parcels',()=>{
  const c={...course};
  fitTimberCourt(c);
  fitWashingtonCourt(c);
  for(const k of ['features','siteParking','surveyedStreetProps','photoTreeExclusions'])assert.equal(c[k],course[k]);
  for(const b of sites)assert.equal(get(b.id,c),b);
  const stale={...original,buildings:sites.map(b=>({...get(b.id,original),poly:[]}))};
  fitTimberCourt(stale);
  fitWashingtonCourt(stale);
  assert.ok(stale.buildings.every(b=>!b.industrialSite&&!b.fit?.timberCourt));
  assert.equal(stale.features,original.features);
});

test('court, bank and loft meshes are finite and stay within near and far budgets',()=>{
  for(const b of sites)for(const lod of ['near','far']){
    const buf=new GeoBuffer();
    const result=buildBuilding(buf,b,{ground,lod,yardWorld:world});
    assert.deepEqual(result.warnings,[],String(b.id));
    assert.ok(result.triangles>0&&result.triangles<=(lod==='near'?1500:65),b.id+' '+lod+' '+result.triangles);
    for(const a of [buf.pos,buf.nrm,buf.col,buf.uv])assert.ok(a.every(Number.isFinite));
  }
});

test('the two canopy lanes clear an SUV and the islands, sign and kiosk stop pedestrians',()=>{
  const lane=get(canopy);
  assert.equal(lane.coverSolids.length,4);
  for(const {poly} of [...lane.coverSolids,...get(bank).venueSolids]){
    const [x,z]=poly.reduce(([a,c],[u,v])=>[a+u/poly.length,c+v/poly.length],[0,0]);
    assert.ok(env.blocked(x,z,.2),x+' '+z);
  }
  for(const z of [-691.45,-686.28]){
    assert.equal(world.buildingAt(191,z),null);
    assert.equal(world.buildingAt(191,z,true).id,canopy);
    const v=newVehicle('suv',[210,z],-Math.PI/2), health=v.health;
    for(let i=0;i<60&&v.x>178;i++)assert.equal(vehicleStep(v,{throttle:.82},world,.1).hits.length,0);
    assert.ok(v.x<=178);
    assert.equal(v.health,health);
  }
});
test('all six Timber Villa vehicles persist and can reverse out of their bays',()=>{
  const bays=course.siteParking.filter(([id])=>id>=94600&&id<=94605);
  assert.equal(new Set(bays.map(b=>b[0])).size,6);
  for(const [id,x,z,h,k,colour,variant] of bays){
    const v=newVehicle(k,[x,z],h,{id:'park:'+id,colour,variant}), hp=v.health;
    assert.equal(readTown({bays:[v]}).bays[0].id,v.id);
    assert.ok(!env.blocked(...doorPosition(v,'left'),.55));
    for(let i=0;i<14;i++)assert.equal(vehicleStep(v,{throttle:-1},world,.1).hits.length,0);
    assert.ok(Math.hypot(v.x-x,v.z-z)>1);
    assert.equal(v.health,hp);
  }
});


test('previewing a home style on a block-sized footprint keeps its commercial treatment',()=>{
  for(const id of [453,522])assert.equal(treatmentOf({...get(id),kind:'house'},{form:'ranch'}),'commercial');
  assert.equal(treatmentOf(get(139),{form:'ranch'}),'residential');
});

test('the bank keeps its map label and interaction without an extra floating board',async t=>{
  const {Crime}=await import('../../public/golf/js/local-crime.js');
  const old=globalThis.localMapMarks;
  t.after(()=>{if(old===undefined)delete globalThis.localMapMarks;else globalThis.localMapMarks=old;});
  const labels=[];
  const crime=Object.create(Crime.prototype);
  crime.signs=new Set(['Grand River Outfitters','Locust Leaf Dispensary']);
  crime.roam={course:{buildings:[get(bank)]},hud:{mapLabels:labels},world,
    scene:{add(){assert.fail('unexpected freestanding board');}}};
  const site=crime.sites().find(p=>p.kind==='bank');
  assert.equal(site.name,'BTC Bank');
  assert.ok(labels.some(l=>l.text===site.name));
  assert.ok(globalThis.localMapMarks.some(m=>m.pos===site.pos&&m.mark==='$'));
});
