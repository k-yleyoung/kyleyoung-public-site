import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import * as THREE from 'three';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { cityFootprints } from '../../public/golf/js/city-footprints.js';
import { alignSurvey } from '../../public/golf/js/survey-alignment.js';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { lowSunDirection, directSun } from '../../public/golf/js/weather-light.js';
import { POSTCARDS, PostcardTrail, composition } from '../../public/golf/js/postcard-trail.js';
import { CityNavigation } from '../../public/golf/js/city-navigation.js';
import { mapCorrectionIds } from '../../public/golf/js/map-corrections.js';
import { dec21NorthGoneIds } from '../../public/golf/js/dec21-north-photo-scenes.js';
import { DEC21_SOUTH_GONE } from '../../public/golf/js/dec21-south-photo-scenes.js';
import { STREET_VIEW_PASSES } from '../../public/golf/js/street-view-blocks.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const mapped = world.course.buildings.filter(b => b.alignment);
// Footprints the Street View map corrections and photo scenes remove (photos show a lawn or lot).
const gone = new Set([...mapCorrectionIds.gone, ...dec21NorthGoneIds, ...DEC21_SOUTH_GONE, ...STREET_VIEW_PASSES.flatMap(p => p.goneIds ?? [])]);
const standing = cityFootprints.filter(row => !gone.has(Math.abs(row[0])));

test('full-city roof overlay resolves once and protects photographed entries', () => {
  const ids = new Set(world.course.buildings.map(b => b.id));
  assert.equal(ids.size, world.course.buildings.length);
  assert.equal(standing.length, mapped.length);
  assert.ok(mapped.length >= 940);
  for (const row of standing) assert.ok(ids.has(Math.abs(row[0])));
  for (const id of [85223066,203597851]) {
    const b = world.course.buildings.find(b => b.id === id);
    assert.ok(b.fit.streetReference);
    assert.equal(b.alignment, undefined);
  }
  const surface = world.surface.slice();
  alignSurvey(world.course,world.surface,pointInPolygon);
  assert.equal(ids.size, world.course.buildings.length);
  assert.deepEqual(world.surface,surface);
});

test('walls, terrain masks and walking collision agree inside every registered footprint', () => {
  const env = worldEnv(world);
  for (const b of mapped) {
    const xs = b.poly.map(p => p[0]), zs = b.poly.map(p => p[1]);
    let count = 0;
    for (let z = Math.floor(Math.min(...zs))+.5; z < Math.max(...zs); z++)
      for (let x = Math.floor(Math.min(...xs))+.5; x < Math.max(...xs); x++) {
        if (!pointInPolygon(x,z,b.poly)) continue;
        assert.equal(world.surfaceAt(x,z),SURFACE.BUILDING,b.id+' raster');
        if (count++ === 0) {
          // An open cover (a photographed carport) is found only by a roof query.
          assert.equal(world.buildingAt(x,z,b.kind === 'carport' || b.kind === 'pavilion')?.id,b.id);
          assert.ok(env.blocked(x,z,.3,world.heightAt(x,z)));
        }
      }
    assert.ok(count > 12);
  }
  for (let i=0; i<world.trees.length; i+=5) {
    const b=world.buildingAt(world.trees[i],world.trees[i+1]);
    if (b?.alignment) assert.ok(world.trees[i+2] > b.ridge+1.55);
  }
});

test('surveyed near and distant roofs generate finite, nonempty geometry', () => {
  for (const b of mapped) for (const lod of ['near','far']) {
    const batch = new GeoBuffer();
    const outcome = buildBuilding(batch,b,{lod,ground:(x,z)=>world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(outcome.warnings,[],String(b.id));
    assert.ok(batch.pos.length && batch.pos.every(Number.isFinite) && batch.nrm.every(Number.isFinite));
  }
});

test('dusk, dawn and the local shadow map agree on which horizon is lit', () => {
  const low = new THREE.Vector3(), high = new THREE.Vector3(-.6,.8,0), shadow = new THREE.Vector3();
  for (const morning of [false,true]) {
    lowSunDirection(low,.42,morning);
    assert.equal(low.x>0,morning);
    assert.ok(low.y>.09 && low.y<.13);
    assert.ok(directSun(shadow,high,low,1).distanceTo(low)<1e-6);
    assert.ok(directSun(shadow,high,low,0).equals(high));
    assert.ok(directSun(shadow,high,lowSunDirection(low,.9,morning),1).y>0);
  }
});

test('all twelve postcard shots sit on a walkable verge or path with street access', () => {
  const nav=new CityNavigation(world.course.roads), env=worldEnv(world);
  assert.equal(new Set(POSTCARDS.map(s=>s.id)).size,12);
  for (const site of POSTCARDS) {
    const [x,z]=site.pos;
    assert.ok([SURFACE.ROUGH,SURFACE.PATH].includes(world.streetSurfaceAt(x,z)),site.id);
    assert.equal(env.blocked(x,z,1,world.heightAt(x,z)),false,site.id);
    assert.ok(nav.between(world.course.spawn.pos,site.pos)?.street.length,site.id);
  }
});

test('postcard framing wraps headings, rejects bad angles and leaves competing routes alone', () => {
  const site=POSTCARDS[0],player={x:site.pos[0],z:site.pos[1],mode:'foot'};
  const cam={yaw:site.yaw+Math.PI*2,pitch:site.pitch};
  const r={player,cam,town:{state:{},waypoint:site.pos}};
  const trail=new PostcardTrail(r);
  trail.site=site;
  assert.equal(composition(site,player,cam).score,100);
  assert.equal(composition(site,player,{...cam,pitch:1}).ready,false);
  assert.equal(composition(site,{...player,mode:'vehicle'},cam).ready,false);
  assert.equal(composition(site,{...player,x:player.x+6},cam).ready,false);
  trail.interact();
  assert.equal(trail.target().prompt,'Take photo');
  cam.yaw+=1;
  assert.equal(trail.target().prompt,'Lower camera');
  trail.interact();
  assert.equal(trail.pending,null);
  r.town.waypoint=[1,1];
  assert.equal(trail.target(),null);
  assert.equal(trail.objective(),null);
});

test('South Mitchell continues across the south tile seam as a connected road with gravel approaches', () => {
  const road = world.course.roads.find(r => r.id === 18570730 && r.pts.at(-1)[1] === 4756);
  assert.ok(road);
  assert.equal(road.surfaceChanges[0].surface, 'gravel');
  assert.deepEqual(road.pts[road.surfaceChanges[0].at], [1353.1,4474]);
  const nav = new CityNavigation(world.course.roads);
  const trip = nav.between([1416,3983.7],[1358.8,4704]);
  assert.ok(trip?.street.some(([x,z]) => x === 1355.8 && z === 4304));
  for (let i = road.pts.findIndex(([,z]) => z === 4304); i < road.pts.length-1; i++) {
    const [x,z] = road.pts[i], [x1,z1] = road.pts[i+1];
    for (let row = z; row < z1; row++) {
      const mid = x + (x1-x)*(row-z)/(z1-z);
      assert.equal(world.surfaceAt(mid,row), SURFACE.ROAD);
      assert.equal(world.surfaceAt(mid-7,row), SURFACE.ROUGH);
      assert.ok(!world.buildingAt(mid,row));
    }
  }
});

test('the south groves leave the Mitchell road clear and the running surface above the ditches', () => {
  let count = 0;
  for (let i = 0; i < world.trees.length; i += 5) {
    const [x,z] = world.trees.subarray(i,i+2);
    if (x < 319 || z < 4308) continue;
    count++;
    assert.ok(!world.buildingAt(x,z));
    assert.notEqual(world.surfaceAt(x,z), SURFACE.ROAD);
  }
  assert.ok(count >= 200);
  for (let z = 4580; z <= 4612; z++) {
    const x = 1354.5 + (z - 4554)*.024;
    const h = world.heightAt(x,z);
    for (const d of [-3,3]) assert.ok(Math.abs(h - world.heightAt(x+d,z)) < .09);
    assert.ok(world.heightAt(x+6,z) < h);
  }
});

test('the Herriman correction defers to a newer footprint or a reused id on the same block', () => {
  const grid = { cell:1, x0:560, z0:1965, w:40, h:20 };
  for (const id of [810003076, 910234561]) {
    const x = id === 810003076 ? 563 : 571;
    const other = { id, kind:'shed', poly:[[x,1971],[x+1,1971],[x+1,1973],[x,1973]] };
    const course = { origin:{e:452450,n:4406715,zone:15}, outerEastAtlas:true,outerSouthAtlas:true,
      outerWestAtlas:true,bounds:{},buildings:[other],surface:grid };
    alignSurvey(course,new Uint8Array(grid.w*grid.h),pointInPolygon);
    assert.equal(course.buildings.find(b=>b.id===823000990)?.kind,'garage');
    assert.equal(course.buildings.filter(b=>b.id===id).length,1);
    assert.equal(course.buildings.find(b=>b.id===id),other);
    assert.ok(!course.buildings.some(b=>b.id===810003079));
  }
});
