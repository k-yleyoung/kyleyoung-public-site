import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { fitClubVerges } from '../../public/golf/js/club-verges.js';
import { clearFairways } from '../../public/golf/js/local-fairways.js';
import { planStreets, buildStreetItems } from '../../public/golf/js/streetkit.js';
import { GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { collisionBuildings } from '../../public/golf/js/simpson-pavilions.js';

const root = new URL('../../public/golf/data2/',import.meta.url);
const world = await loadCityWorld(root.href,null,async url=>new Response(await readFile(new URL(url))));
const {course} = world;
const raw = JSON.parse(await readFile(new URL('course.json',root)));
const club = course.buildings.find(b=>b.id===382);
const verge = planStreets(world,(x,z)=>x>190&&x<238&&z>=-268&&z<63?'edge':null).get('edge');
const fixtures = verge.filter(p=>p.source==='club-verge');

test('the Country Club pass preserves the clubhouse, its entrance, tee lines and road positions',()=>{
  const before=raw.buildings.find(b=>b.id===382);
  for(const key of ['poly','door','front','kind']) assert.deepEqual(club[key],before[key]);
  for(const road of course.roads.filter(r=>r.b===186 && r.a===209 || r.b===187 && r.a===186)){
    const original=raw.roads.find(r=>r.id===road.id && r.a===road.a && r.b===road.b);
    assert.deepEqual(road.pts,original.pts);
    assert.equal(road.width,original.width);
  }
  assert.deepEqual(course.holes.map(h=>h.path),raw.holes.map(h=>h.path));
  const repeat={...course};
  fitClubVerges(repeat);
  for(const k of ['roads','buildings','photoTreeExclusions','photoTrees','surveyedStreetProps','frontageGrass','fairwayMarginTrees'])
    assert.equal(repeat[k],course[k]);
  for(const patch of [{origin:null},{roads:[]},{buildings:[{...before,poly:[[0,0]]}]}]){
    const other={...raw,...patch};
    fitClubVerges(other);
    assert.equal(other.fairwayMarginTrees,undefined);
    assert.equal(other.photoTrees,raw.photoTrees);
  }
});

test('the twin brick piers, badges and dropped crossbar have a matching collision footprint',()=>{
  const marker=fixtures.find(p=>p.type==='club-marker');
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,[marker]);
  assert.ok(buf.mat.includes(MAT.BRICK) && buf.mat.includes(MAT.CONCRETE) && buf.mat.includes(MAT.METAL));
  assert.ok(buf.idx.length/3<450);
  for(const key of ['pos','nrm','col','uv']) assert.ok(buf[key].every(Number.isFinite),key);
  assert.equal(collisionBuildings([club]).length,5);
  const env=worldEnv(world);
  assert.ok(env.blocked(228.45,-254.45,.15));
  for(const v of [0,1.44,-1.44]){
    const x=marker.x+Math.cos(marker.heading)*v,z=marker.z+Math.sin(marker.heading)*v;
    assert.equal(env.blocked(x,z,.22),true);
    assert.equal(env.blocked(x+1.25,z-.57,.27),false);
  }
  assert.equal(world.buildingAt(marker.x,marker.z),null);
});

test('the overhead run stands on the grass west of Washington and leaves Fairway clear',()=>{
  const poles=fixtures.filter(p=>p.type==='pole'), lights=fixtures.filter(p=>p.type==='light');
  assert.equal(poles.length,5);
  assert.equal(verge.filter(p=>p.type==='sidewalk' && p.z<45).length,0);
  for(const [i,p] of poles.entries()){
    assert.equal(p.prev,poles[i-1]??null);
    assert.equal(lights[i].mount,'pole');
    assert.deepEqual([lights[i].x,lights[i].z],[p.x,p.z]);
    assert.equal(world.streetSurfaceAt(p.x,p.z),SURFACE.ROUGH);
    assert.equal(world.treesNear(p.x,p.z,1).length,0);
  }
  assert.equal(world.streetSurfaceAt(243.5,-244),SURFACE.ROAD);
  assert.equal(world.streetSurfaceAt(216,-269.4),SURFACE.ROAD);
  const buf=new GeoBuffer();
  buildStreetItems(buf,world,fixtures);
  assert.ok(buf.idx.length/3<1150);
  for(const key of ['pos','nrm','col','uv']) assert.ok(buf[key].every(Number.isFinite),key);
});

test('the browser retains all six photographed crowns and five cedars outside every tee corridor',()=>{
  const trees=world.trees.slice();
  clearFairways(trees,course.holes,course);
  assert.equal(course.fairwayMarginTrees.length,11);
  for(const [x,z,h,r] of course.fairwayMarginTrees){
    const i=world.treesNear(x,z,.05)[0]*5;
    assert.deepEqual([...trees.slice(i,i+5)],[...world.trees.slice(i,i+5)]);
    assert.ok(Math.abs(trees[i+2]-h)<.05);
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    for(const hole of course.holes) for(const tee of hole.tees??[hole]){
      const path=tee.path??hole.path;
      for(let n=1;n<path.length;n++){
        const [a,b]=path[n-1],[c,d]=path[n],dx=c-a,dz=d-b;
        const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
        assert.ok(Math.hypot(x-a-t*dx,z-b-t*dz)>=4+r,x+' '+z);
      }
    }
  }
});

test('a new shot line or larger crown cannot inherit an unsafe clearance override',()=>{
  const tree=[12,6,14,4,0], map={fairwayMarginTrees:[tree]};
  const holes=z=>[{path:[[0,z],[20,z]]}];
  const check=(row,paths,course)=>clearFairways([...row],paths,course);
  assert.equal(check(tree,holes(-3),map).moved,0);
  assert.equal(check(tree,holes(-3)).moved,1);
  assert.equal(check(tree,[...holes(-3),...holes(4)],map).removed,1);
  assert.equal(check([12,6,14,4.1,0],holes(-3),map).moved,1);
});
