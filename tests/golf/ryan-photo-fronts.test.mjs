import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { GeoBuffer, buildBuilding, MAT } from '../../public/golf/js/houses.js';
import { fitRyanBlocks, ryanPhotoIds } from '../../public/golf/js/ryan-photo-fronts.js';
import { reconcileSurveyLots } from '../../public/golf/js/survey-alignment.js';
import { mapCorrectionsPass } from '../../public/golf/js/map-corrections.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld(data.href, null, async path => new Response(await readFile(new URL(path))));
const env = worldEnv(w);
const building = id => w.course.buildings.find(b => b.id === id);
const details = (id, kind) => building(id).fit.features.filter(f => f.kind === kind);
const ground = (x,z) => w.heightAt(x,z);

test('Ryan fits require the right kind, location and an unclaimed facade', () => {
  assert.equal(new Set(ryanPhotoIds).size, 10);
  for (const id of ryanPhotoIds) {
    const b = building(id);
    assert.ok(b.fit.streetReference.views.length);
    assert.equal(fitRyanBlocks(b), b);
    const original = { id, poly:b.poly, kind:id === 293071901 ? 'civic' : 'house' };
    assert.equal(fitRyanBlocks(original).poly, b.poly);
    for (const change of [{kind:'garage'},{fit:{}},{style:{source:'seen'}},{venue:'market'},
      {door:[1,1]},{poly:[[0,0],[1,0],[0,1]]}]) {
      const other = {...original,...change};
      const grounds = { paving:[], trees:[], profiles:[], parked:[], exclusions:[] };
      assert.equal(fitRyanBlocks(other,grounds), other);
      assert.ok(Object.values(grounds).every(a => !a.length));
    }
  }
});

test('the two shops, church, workshops and cottage have distinct surveyed openings and roofs', () => {
  assert.equal(building(166970353).fit.parts.length,3);
  assert.equal(details(166970353,'board-fence').length,2);
  for (const x of [596,607]) assert.ok(env.blocked(x,2118.86,.3));
  assert.ok(!env.blocked(602.76,2118.86,1.3));
  assert.equal(building(441080311).kind,'commercial');
  assert.equal(details(441080311,'cladding').filter(f=>f.projection>.1).length,7);
  assert.ok(building(441080311).fit.signText[0].includes('HESS'));
  assert.equal(details(487811925,'window').filter(f=>f.awning).length,3);
  assert.equal(details(487811925,'site-stairs').length,1);
  const stair = details(487811925,'site-stairs')[0];
  const door = details(487811925,'door').find(f=>f.face==='right');
  assert.ok(stair.roofLanding && env.blocked(505,2179,.3));
  assert.ok(Math.abs(door.elevation + building(487811925).fit.floor - stair.top) < .001);
  assert.ok(stair.top > building(487811925).fit.parts[1].datum + building(487811925).fit.parts[1].eave);
  const cover = w.buildingAt(579.10,2174,true);
  assert.equal(cover.id,810003064);
  assert.equal(cover.coverPosts.length,6);
  for (const [x,z] of cover.coverPosts) assert.ok(env.blocked(x,z,.28));
  for (const x of [577.42,581.07]) for (let z=2169.5;z<2177;z+=.5) {
    assert.ok(!env.blocked(x,z,1.14));
    assert.equal(w.streetSurfaceAt(x,z),SURFACE.PATH);
  }
  assert.ok(env.blocked(587.36,2155.63,.28));
  assert.equal(building(293071901).fit.parts.length,3);
  assert.equal(details(293071901,'yard-ac').length,2);
  assert.equal(building(810003056).fit.parts[0].type,'gambrel');
  for (const id of [285830913,540508148,735503651]) assert.equal(building(id).kind,'industrial');
  assert.equal(details(735503651,'garage-door').length,2);
  for (const id of [...ryanPhotoIds,810003056,810003057,810003064,203597851]) for (const lod of ['near','far']) {
    const mesh = new GeoBuffer();
    const {warnings,triangles} = buildBuilding(mesh, building(id), {ground,lod,yardWorld:w});
    assert.deepEqual(warnings, [], String(id));
    assert.ok(triangles > 0 && triangles <= (lod==='near' ? 1450 : 54), id+' '+lod+' '+triangles);
    if (id === 487811925 && lod === 'near') {
      const atDeck = [];
      for (let i=0; i<mesh.mat.length; i++) {
        if (mesh.mat[i] === MAT.WOOD && Math.abs(mesh.pos[i*3+1] - stair.top) < .01) {
          atDeck.push(mesh.pos[i*3]);
        }
      }
      // The deck spans from the stair head onto the garage, stopping at
      // the upper door. A mirrored landing would put it over the alley.
      assert.ok(Math.abs(Math.min(...atDeck) - 504.28) < .07);
      assert.ok(Math.abs(Math.max(...atDeck) - 508.88) < .07);
    }
    if (id === 441080311 && lod === 'near') assert.ok(mesh.mat.includes(MAT.WEATHERED_CONCRETE));
    for (const k of ['pos','nrm','col','uv','mat']) assert.ok(mesh[k].every(Number.isFinite), id+' '+k);
    assert.ok(mesh.idx.every(i=>i>=0&&i<mesh.mat.length));
  }
});

test('the two lawns are clear and the shed, cottage, condensers and red fence have matching collision', () => {
  for (const [id,x,z] of [[841739217,452.85,2221.69],[983715809,601.3,2223.94]]) {
    assert.equal(building(id),undefined);
    assert.ok(!env.blocked(x,z,.45));
    assert.equal(w.surfaceAt(x,z),SURFACE.ROUGH);
    const relocated = { id, poly:[[0,0],[1,0],[0,1]] };
    const course = {buildings:[relocated]};
    mapCorrectionsPass.finish(course);
    assert.deepEqual(course,{buildings:[relocated]});
  }
  for (const [x,z,id] of [[634,2206,810003057],[605,2196,810003056]]) {
    assert.equal(w.buildingAt(x,z)?.id,id);
    assert.equal(w.surfaceAt(x,z),SURFACE.BUILDING);
    assert.ok(env.blocked(x,z,.32));
  }
  for (const [x,z] of [[610.36,2180.35],[610.24,2188.51],[638,2228.8]]) assert.ok(env.blocked(x,z,.3));
  for (const [x,z] of [[730.21,2210.1],[638,2231],[610.78,2184.55],[617.64,2139.45],
    [614.86,2228.81],[628.15,2197.56],[695.4,2248.1],[598.44,2247.74]]) {
    assert.equal(w.streetSurfaceAt(x,z),SURFACE.PATH);
    assert.ok(!env.blocked(x,z,.35),[x,z].join());
  }
});

test('the bent walk on West Third meets the sidewalk and leaves grass to the curb', () => {
  const house = building(166970353);
  assert.deepEqual(house.fit.streetReference.views, [3061,3063]);
  const { path, widths, material } = house.entryWalk;
  assert.equal(material, 'concrete');
  assert.deepEqual(path.at(-1), [615.94,2137.04]);
  assert.deepEqual(widths, [.9,.9,1.13,1.13]);
  assert.ok(Math.hypot(path[0][0]-617.9,path[0][1]-2140.7) < .06);
  for (const [x,z] of [[616.67,2138.45],[617.64,2139.45],[617.9,2140.7],
    [614.96,2140.45],[616.96,2140.45],[618.96,2140.45]]) {
    assert.equal(w.streetSurfaceAt(x,z), SURFACE.PATH, [x,z].join());
    assert.ok(!env.blocked(x,z,.35), [x,z].join());
  }
  // The earlier straight line and the later survey trace must both stop short.
  for (const x of [615.96,617.96,618.4]) {
    assert.equal(w.streetSurfaceAt(x,2142.45), SURFACE.ROUGH);
    assert.ok(!env.blocked(x,2142.45,.35));
    assert.equal(w.streetSurfaceAt(x,2144.45), SURFACE.ROAD);
  }
});

test('both raster resolutions retain neighbouring walls, roads and input buffers when clearing old outlines', () => {
  const box = (l,r) => ({poly:[[l,0],[r,0],[r,3],[l,3]]});
  const course = {vacatedLots:[box(0,3)],buildings:[box(2,4)]};
  for (const cell of [1,.5]) {
    const grid = {cell,x0:0,z0:0,w:7/cell,h:3/cell};
    const raw = new Uint8Array(grid.w*grid.h).fill(SURFACE.BUILDING);
    raw[0]=SURFACE.ROAD;
    raw[1]=SURFACE.PATH;
    const updated = reconcileSurveyLots(course,grid,raw,pointInPolygon);
    assert.equal(raw[grid.w], SURFACE.BUILDING);
    assert.equal(updated[grid.w], SURFACE.ROUGH);
    assert.equal(updated[grid.w+2/cell], SURFACE.BUILDING);
    assert.equal(updated[grid.w+6/cell], SURFACE.BUILDING);
    assert.equal(updated[0],SURFACE.ROAD);
    assert.equal(updated[1],SURFACE.PATH);
    assert.equal(reconcileSurveyLots(course,grid,updated,pointInPolygon),updated);
    assert.equal(reconcileSurveyLots(course,grid,raw,pointInPolygon,true),raw);
    assert.deepEqual(raw,updated);
  }
});
