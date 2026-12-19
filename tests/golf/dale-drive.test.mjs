import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { fitDaleDrive } from '../../public/golf/js/dale-drive.js';
import { TOWER, BAYS, towerBase } from '../../public/golf/js/local-tower.js';
import { surveyedYardSolids } from '../../public/golf/js/dale-yard.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path=>new Response(await readFile(new URL(path.slice(3),data))));
const { course } = world;
const raw = JSON.parse(await readFile(new URL('course.json',data),'utf8')).buildings.find(b=>b.id===223);
const home = course.buildings.find(b=>b.id===223);
const near = (x,z) => x>126 && x<235 && z<-412 && z>-518 ? 'dale' : null;
const street = planStreets(world,near).get('dale');
const props = street.filter(i=>i.source==='dale-drive-frontage');
const ground = (x,z)=>world.heightAt(x,z);

test('803 Dale keeps the registered house, rear garage, upstairs layout and entry', () => {
  assert.equal(home.fit.daleFront,true);
  for (const k of ['poly','door','roofParts']) assert.deepEqual(home[k],raw[k]);
  assert.equal(home.fit.interiorProfile,'dale-drive');
  assert.deepEqual(home.fit.parts,raw.fit.parts);
  assert.deepEqual(home.driveways[2],raw.driveways[2]);
  const rear = b=>b.fit.features.filter(f=>f.face==='back');
  assert.deepEqual(rear(home),rear(raw));
  const copy = { ...course };
  fitDaleDrive(copy);
  assert.equal(copy.buildings,course.buildings);
  assert.equal(copy.surveyedStreetProps,course.surveyedStreetProps);
  const other = { ...course, buildings:[{...raw,poly:[[0,0],[1,0],[1,1]]}] };
  const previous = other.buildings;
  fitDaleDrive(other);
  assert.equal(other.buildings,previous);
});

test('a clear passage between both porch rails lines up with the brick walk and black planters', () => {
  const mesh = new GeoBuffer();
  const r = buildBuilding(mesh,home,{ground, yardWorld:world});
  assert.deepEqual(r.warnings,[]);
  assert.ok(r.triangles <= 1500);
  const xs = (inside)=>mesh.mat.flatMap((m,i)=>{
    const [x,y,z]=mesh.pos.slice(3*i,3*i+3);
    return inside(x,y-r.floor,z,m)?[x]:[];
  });
  const center = home.entryWalk.path[0][0];
  const railing = xs((x,h,z,m)=>x>197 && x<203.1 && z>-462.64 && z<-462.4 && h>.16 && h<.98 && m===MAT.PLAIN);
  assert.ok(railing.some(x=>x<center-1) && railing.some(x=>x>center+1));
  // Also catch a single long crossbar spanning the opening with no internal vertices.
  for(let i=0;i<mesh.idx.length;i+=3){
    const tri=mesh.idx.slice(i,i+3).map(n=>mesh.pos.slice(n*3,n*3+3));
    if(tri.every(([,y,z])=>z>-462.65 && z<-462.38 && y>r.floor+.1 && y<r.floor+1.05))
      assert.ok(tri.every(([x])=>x<center-.78) || tri.every(([x])=>x>center+.78));
  }
  const tread = xs((x,h,z)=>x>197 && x<203 && z>-462.32 && h>-.28 && h<-.01);
  assert.ok(Math.abs((Math.min(...tread)+Math.max(...tread))/2-center)<.01);
  const pots = home.fit.features.filter(f=>f.kind==='topiary-planter');
  assert.equal(pots.length,2);
  assert.ok(Math.abs((pots[0].c[0]+pots[1].c[0])/2-center)<.01);
  const far = new GeoBuffer();
  const lod = buildBuilding(far,home,{ground,lod:'far'});
  assert.ok(lod.triangles<=60 && far.pos.some((z,i)=>i%3===2&&z>-462.25));
  assert.ok(mesh.pos.every(Number.isFinite) && far.pos.every(Number.isFinite));
});

test('the loop drive meets Dale twice, with grass on the two photographed verges', () => {
  for(const drive of home.driveways.slice(0,2)){
    const [x,z]=drive.path[0];
    assert.equal(world.streetSurfaceAt(x,z+.65),SURFACE.ROAD);
    assert.equal(world.streetSurfaceAt(x,z-.7),SURFACE.PATH);
  }
  for(const [x,z] of [[229.5,-450],[201,-432],[220,-431]]) assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
  assert.ok(!street.some(i=>i.type==='place' && i.name==='Forsight Eyecare'));
  assert.ok(!street.some(i=>i.type==='sidewalk' && i.x>183 && i.z < -427 && i.z > -500));
  const poles=props.filter(i=>i.type==='pole');
  assert.equal(poles.length,6);
  assert.ok(poles.every(i=>!i.prev||poles.includes(i.prev)));
  assert.ok(props.filter(i=>i.type==='light').every(l=>poles.some(p=>p.x===l.x&&p.z===l.z)));
  assert.ok(props.some(i=>i.type==='hydrant'));
  const geo = new GeoBuffer();
  buildStreetItems(geo,world,props);
  assert.ok(geo.triangles>100 && geo.pos.every(Number.isFinite));
});

test('pickets, roadside hardware and yard solids leave the car ramp, lift exit and Starship clear', () => {
  const solids = course.buildings.filter(b=>[221,223].includes(b.id)).flatMap(surveyedYardSolids);
  for (const [x,z] of [...props.map(i=>[i.x,i.z]), ...solids.flatMap(s=>s.poly)]) {
    assert.ok(Math.hypot(x-TOWER[0],z-TOWER[1])>23);
    assert.ok(Math.hypot(x-166,z+444)>4);
    assert.ok(Math.hypot(x-201,z+493)>5);
  }
  assert.equal(BAYS.length,26);
  const local=Object.create(world);
  assert.ok(Number.isFinite(towerBase(local)));
  assert.ok(BAYS.every(({x,z})=>local.surfaceAt(x,z)===SURFACE.ROAD));
  for(let z=-450;z<=-438;z+=.5) assert.ok(!local.buildingAt(166,z));
});
