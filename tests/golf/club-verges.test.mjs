import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { fitClubVerges } from '../../public/golf/js/club-verges.js';
import { TOWER, TOWER_CLEARING } from '../../public/golf/js/local-tower.js';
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
    // North Washington Street and the end that meets it lie up to 4 m further west than on the road map (street-lines.js).
    for(const [end,at] of [[0,0],[-1,-1]]) assert.ok(Math.hypot(road.pts.at(end)[0]-original.pts.at(at)[0],road.pts.at(end)[1]-original.pts.at(at)[1])<4);
    assert.equal(road.width,original.width);
  }
  assert.deepEqual(course.holes.map(h=>h.path),raw.holes.map(h=>h.path));
  const repeat={...course};
  fitClubVerges(repeat);
  for(const k of ['roads','buildings','photoTreeExclusions','photoTrees','surveyedStreetProps','frontageGrass'])
    assert.equal(repeat[k],course[k]);
  for(const patch of [{origin:null},{roads:[]},{buildings:[{...before,poly:[[0,0]]}]}]){
    const other={...raw,...patch};
    fitClubVerges(other);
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

// The measured stems along the club's road edge and the cedar row behind the rear tee (club-verges.js).
// The scan's sixth stem, at (219.5, -254.5), is open air in the 2026 photos and on the list in dec21b-trees.js.
const courseEdge=[[219.5,-241.5,13.63,5.5],[219.5,-219.5,14.26,6],[220.5,-194.5,14.64,6],
  [219.5,-149.5,14.94,6],[220.5,-130.5,15.06,6]];
const cedars=[[196.5,-262.5,4.78,1.07],[198.75,-262.5,4.15,.88],[201,-262.5,4.9,1.05],[203.25,-262.5,4.63,.96],[205.75,-262.5,3.98,.89]];

test('all five photographed crowns and five cedars stand where they were surveyed, outside every tee corridor',()=>{
  for(const [x,z,h,r] of [...courseEdge,...cedars]){
    const i=world.treesNear(x,z,.05)[0]*5;
    assert.ok(i>=0,x+' '+z);
    assert.deepEqual([world.trees[i],world.trees[i+1]],[x,z]);
    assert.ok(Math.abs(world.trees[i+2]-h)<.05);
    assert.ok(Math.abs(world.trees[i+3]-r)<.05);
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
  assert.equal(world.treesNear(219.5,-254.5,1).length,0);
});

test('players and tests get the same trees: no browser-only pass moves or removes them',async()=>{
  const source=await readFile(new URL('../../public/golf/js/world.js',import.meta.url),'utf8');
  assert.doesNotMatch(source,/local-fairways|clearFairways|globalThis\.document/);
  // The Dale Drive car park's lot is cleared in every environment.
  for(let i=0;i<world.trees.length;i+=5)
    if(Math.hypot(world.trees[i]-TOWER[0],world.trees[i+1]-TOWER[1])<TOWER_CLEARING) assert.equal(world.trees[i+3],0);
});

