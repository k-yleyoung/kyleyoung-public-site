import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { buildingPavements, pavementStations } = await import('../../public/golf/js/pavement.js');
const { fitSouthHomes } = await import('../../public/golf/js/south-photo-homes.js');

const { buildBuilding, GeoBuffer, MAT } = await import('../../public/golf/js/houses.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const byId = new Map(world.course.buildings.map(b => [b.id,b]));
const ids = [
  1060139044, 617035837, 528172463, 114783350, 484244471, 1069506220, 504420968, 437382439, 566443243,
  319236765, 126069264, 71113929, 774747030, 724773016, 29282046, 794488165, 25977791, 69284126,
  1032899534, 178928110, 898185908, 380414726, 625406289, 971644842, 336904971, 907588969, 366008698,
  470874661, 303291827, 721984139, 1023086162, 290772834, 555716379, 862016562, 6996690, 668258384,
  825677339, 965331396, 664507989, 183340821, 556931875, 99885242, 464673438, 951870117, 132310652,
  500510248, 709847320, 319943845,
];
const houses = ids.map(id => byId.get(id));
const ground = (x,z) => world.heightAt(x,z);

test('the 48 southern survey matches carry their nearby street cameras and source frame IDs', () => {
  const streets = new Set(), frames = new Set();
  for (const b of houses) {
    const {street, camera:[x,z], views} = b.fit.streetReference;
    streets.add(street);
    views.forEach(frame => frames.add(frame));
    assert.equal(b.style.source, 'seen');
    assert.ok(b.poly.some(([a,c]) => Math.hypot(x-a,z-c)<39), b.id);
    assert.ok(!b.door);
    for (const [,spec,min] of buildingPavements(b)) assert.ok(pavementStations(spec,min).length>1, b.id);
  }
  assert.equal(streets.size,7);
  assert.equal(frames.size,82);
  const snapshot = {...world.course, buildings:houses.slice()};
  fitSouthHomes(snapshot);
  assert.equal(snapshot.photoTrees,world.course.photoTrees);
  assert.equal(snapshot.photoTreeExclusions,world.course.photoTreeExclusions);
  houses.forEach((b,i)=>assert.equal(snapshot.buildings[i],b));
});

test('the aligned footprint is retained and unrelated maps, replaced sites and gameplay doors are skipped', () => {
  const {fit,style,...b} = byId.get(183340821);
  const cases = [{...b,poly:[[0,0],[2,0],[0,2]]},{...b,door:[0,0,0]},{...b,kind:'shed'},b];
  const copy = {...world.course,buildings:cases.slice(),outerSouthAtlas:false};
  fitSouthHomes(copy);
  assert.deepEqual(copy.buildings,cases);
  copy.outerSouthAtlas = true;
  fitSouthHomes(copy);
  assert.deepEqual(copy.buildings.slice(0,-1),cases.slice(0,-1));
  const fitted = copy.buildings.at(-1);
  assert.equal(fitted.poly,b.poly);
  assert.equal(fitted.roofParts,b.roofParts);
  assert.equal(fitted.fit.foundation.colour,'#744f3d');
  assert.equal(fitted.fit.features.find(f=>f.kind==='door').face,'left');
});

test('the mobile homes, cottages and storage bays have finite, bounded near and far meshes', () => {
  let total=0;
  for(const b of houses){
    const near = new GeoBuffer(), far = new GeoBuffer();
    const a = buildBuilding(near,b,{ground,yardWorld:world});
    const d = buildBuilding(far,b,{ground,lod:'far'});
    assert.deepEqual(a.warnings,[],String(b.id));
    assert.deepEqual(d.warnings,[],String(b.id));
    assert.ok(a.triangles<1300 && d.triangles<72,String(b.id));
    for (const mesh of [near,far]) {
      for(const key of ['pos','nrm','col','uv']) assert.ok(mesh[key].every(Number.isFinite));
      assert.ok(mesh.idx.every(i=>i>=0 && i<mesh.mat.length));
    }
    for(const mat of [MAT.GARAGE,MAT.PORCH_LAMP,MAT.GLASS]) assert.ok(!far.mat.includes(mat));
    total+=a.triangles;
  }
  assert.ok(total/houses.length<610);
});
