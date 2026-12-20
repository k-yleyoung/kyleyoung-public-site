import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCityWorld,pointInPolygon} from '../../public/golf/js/world.js';
import {fitCedarPond} from '../../public/golf/js/cedar-pond.js';
import {SURFACE} from '../../public/golf/js/config.js';

const data=new URL('../../public/golf/data2/',import.meta.url);
const w=await loadCityWorld(data.href,null,async url=>new Response(await readFile(new URL(url))));
const c=w.course;

test('the pond west of the course has the same shore on the map and in the world',()=>{
  const water=c.water.filter(f=>pointInPolygon(-608,-448,f.poly));
  assert.equal(water.length,1);
  const pond=water[0];
  assert.equal(pond.kind,'pond');
  assert.equal(w.waterLevelAt(-608,-448),pond.level);
  assert.equal(w.waterAt(-608,-448).level,pond.level);
  assert.ok(w.waterAt(-608,-448).depth>1.5);
  assert.ok(w.waterAt(-606,-471).depth<.75);
  let wet=0;
  for(let z=-480.5;z<-412;z++)for(let x=-635.5;x<-582;x++){
    if(pointInPolygon(x,z,pond.poly)){
      wet++;
      assert.equal(w.streetSurfaceAt(x,z),SURFACE.WATER);
      assert.equal(w.waterAt(x,z)?.level,pond.level);
      assert.equal(w.buildingAt(x,z),null);
    }else assert.equal(w.waterAt(x,z),null);
  }
  assert.ok(wet>1000 && wet<1500);
  assert.equal(w.treesNear(-608,-448,19).length,0);
});

test('a registered pond cannot be cut twice or added to incomplete data',()=>{
  const copy={...c}, dry={...c,water:[]};
  fitCedarPond(copy,w.surface,pointInPolygon,w.heights);
  fitCedarPond(dry,w.surface,pointInPolygon,w.heights);
  assert.equal(copy.water,c.water);
  assert.equal(copy.waterLevels,c.waterLevels);
  assert.equal(dry.water.length,0);
});
