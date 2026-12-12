import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildBuilding, GeoBuffer } = await import('../../public/golf/js/houses.js');
const { elmStreetFit } = await import('../../public/golf/js/elm-street-homes.js');
const { fitSouthHomes } = await import('../../public/golf/js/south-photo-homes.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3),data))));
const byId = new Map(w.course.buildings.map(b=>[b.id,b]));
const north = [804,815,833,840,854,859,880,889,901];
const south = [106801633,692344550,460404373,861426238,956807624,749735446,776990514];
const elmdale = [747,749,774,787,792];
const buildings = [...north,...south,...elmdale].map(id=>byId.get(id));
const ground = (x,z)=>w.heightAt(x,z);

test('Elm sites stay close to source cameras and retain surveyed approaches and roof data',()=>{
  for(const b of buildings){
    const {camera:[x,z],views} = b.fit.streetReference;
    assert.ok(b.poly.some(([a,c])=>Math.hypot(a-x,c-z)<39),b.id);
    assert.ok(views.length>0 && views.every(Number.isInteger));
    assert.equal(b.style.source,'seen');
    assert.equal(elmStreetFit(b),b);
  }
  const sample=byId.get(804);
  const existing={...sample,fit:{...sample.fit,streetReference:null,
    features:sample.fit.features.filter(f=>['porch','dormer'].includes(f.kind))}};
  const revised=elmStreetFit(existing);
  for(const key of ['poly','door','roofParts','entryWalk']) assert.equal(revised[key],existing[key]);
  assert.deepEqual(revised.fit.features.find(f=>f.kind==='dormer'),sample.fit.features.find(f=>f.kind==='dormer'));
  const wrong={...existing,poly:[[1,0],[2,1],[3,1]]};
  assert.equal(elmStreetFit(wrong),wrong);
  const copy={...w.course,buildings:[...buildings]};
  fitSouthHomes(copy);
  assert.equal(copy.photoTreeExclusions,w.course.photoTreeExclusions);
  assert.ok(copy.buildings.every((b,i)=>b===buildings[i]));
});

test('west-facing porch at 11th, paired steel doors, twin gables, and corner spire',()=>{
  const fit=id=>byId.get(id).fit;
  assert.ok(fit(833).features.some(f=>f.kind==='porch' && f.face==='right' && f.postBase));
  assert.equal(fit(692344550).features.filter(f=>f.kind==='garage-door').length,2);
  assert.equal(fit(460404373).parts.filter(r=>r.type==='gable').length,2);
  assert.ok(fit(861426238).parts.some(r=>r.type==='spire'));
});

test('Elm meshes have supported openings, finite geometry and bounded near/far costs',()=>{
  for(const b of buildings){
    for(const lod of ['near','far']){
      const mesh=new GeoBuffer();
      const built=buildBuilding(mesh,b,{ground,lod,yardWorld:w});
      assert.deepEqual(built.warnings,[],String(b.id));
      for(const key of ['pos','nrm','col','uv']) assert.ok(mesh[key].every(Number.isFinite),b.id);
      assert.ok(mesh.idx.every(i=>i>=0 && i<mesh.mat.length));
      assert.ok(built.triangles>0 && built.triangles<=(lod==='far'?80:1500),b.id+' '+lod+' '+built.triangles);
    }
  }
});

test('Elmdale keeps the measured dormers and steps the side roofs off the picture window',()=>{
  for(const id of elmdale){
    const { street,views } = byId.get(id).fit.streetReference;
    assert.equal(street,'Elmdale Road');
    assert.ok(views.every(n=>n>=2311 && n<=2327));
  }
  const b=byId.get(787);
  assert.equal(b.fit.features.filter(f=>f.kind==='dormer').length,3);
  assert.ok(b.fit.parts[1].w<b.roofParts[1].w && b.fit.parts[2].w<b.roofParts[2].w);
  assert.ok(byId.get(747).fit.features.some(f=>f.kind==='porch' && f.columns===6 && f.eave>6));
  assert.ok(byId.get(749).fit.features.some(f=>f.kind==='garage-door'));
  assert.ok(byId.get(792).fit.features.some(f=>f.kind==='garage-door' && f.w>5));
  assert.equal(w.treesNear(444.5,905.5,.5).length,0);
});
