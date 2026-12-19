import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { buildBuilding, GeoBuffer, frontOf } from '../../public/golf/js/houses.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { jacksonPhotoIds, fitJacksonBlocks } from '../../public/golf/js/jackson-photo-homes.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), root))));
const building = id => world.course.buildings.find(b => b.id === id);
const features = (id, kind) => building(id).fit.features.filter(f => f.kind === kind);

test('Jackson survey matches its source lots, keeps the measured walls and defers to existing fits', () => {
  assert.equal(new Set(jacksonPhotoIds).size, 10);
  const streets = new Set();
  for (const id of jacksonPhotoIds) {
    const b = building(id);
    const { camera, views, street } = b.fit.streetReference;
    streets.add(street);
    assert.ok(views.length && views.every(Number.isInteger));
    assert.ok(b.poly.some(([x,z]) => Math.hypot(x-camera[0],z-camera[1]) < 39));
    assert.equal(b.style.source, 'seen');
    assert.equal(fitJacksonBlocks(b), b);
    const original = { id, kind:'house', poly:b.poly, roofParts:b.roofParts, front:b.front,
      driveway:{ path:[] }, entryWalk:{ path:[] } };
    const result = fitJacksonBlocks(original);
    for (const key of ['poly','roofParts','driveway','entryWalk']) assert.equal(result[key], original[key]);
    assert.equal(result.entryWalks, undefined);
    assert.deepEqual(result.fit, b.fit);
    for (const change of [{ fit:{} }, { style:{ source:'seen' } }, { poly:[[1,1],[1,2],[2,1]] },
      { kind:'garage' }, { door:[0,1] }, { venue:'store' }]) {
      const other = { ...original, ...change };
      assert.equal(fitJacksonBlocks(other), other);
    }
  }
  assert.equal(streets.size,4);
});

test('distinct garage bays, apartment approaches and the west-facing Chicago porch survive the world build', () => {
  const ranch = building(148430443);
  assert.equal(ranch.style.roofMaterial,'metal');
  assert.ok(features(ranch.id,'porch')[0].railing);
  assert.equal(features(ranch.id,'garage-door').length,1);
  assert.equal(building(418500086).fit.parts[0].type,'gable');
  assert.equal(building(2358372832).fit.parts[0].type,'gable');
  assert.equal(building(2339513416).fit.parts[0].type,'hip');
  for (const [id,count] of [[2218132473,3],[2417243393,2]]) {
    assert.equal(features(id,'door').length,count);
    assert.equal(buildingPavements(building(id)).length,count);
  }
  assert.ok(Math.sin(frontOf(building(2311234958)))<-.99);
  assert.equal(features(2311234958,'chimney').length,1);
});

test('approaches meet the road and clear both mapped trunks and measured structures', () => {
  for (const id of jacksonPhotoIds) {
    const b = building(id), strips = buildingPavements(b);
    assert.ok(strips.length, String(id));
    for (const [kind,spec,min] of strips) {
      const {path,widths} = spec;
      assert.ok(pavementStations(spec,min).length >= 2, String(id));
      if (kind==='driveway' || !b.driveway) {
        const [[x,z],[a,c]]=path;
        const scale=.5 / Math.hypot(x-a,z-c);
        assert.equal(world.streetSurfaceAt(x+(x-a)*scale,z+(z-c)*scale), SURFACE.ROAD, String(id));
      }
      for (let j=1;j<path.length;j++) {
        const [x,z]=path[j-1], dx=path[j][0]-x, dz=path[j][1]-z, length=Math.hypot(dx,dz);
        for (let s=0;s<length-.2;s+=.25) assert.ok(!world.buildingAt(x+dx*s/length,z+dz*s/length), String(id));
        for (const i of world.treesNear(x,z,length+4)) {
          const u=world.trees[i*5]-x, v=world.trees[i*5+1]-z;
          const t=Math.max(0,Math.min(1,(u*dx+v*dz)/(length*length)));
          const width=widths[j-1]*(1-t)+widths[j]*t;
          assert.ok(Math.hypot(u-dx*t,v-dz*t)>width/2+.4, String(id));
        }
      }
    }
  }
});

test('near and far house geometry stays within the residential budgets', () => {
  for (const id of jacksonPhotoIds) for (const lod of ['near','far']) {
    const mesh = new GeoBuffer();
    const result = buildBuilding(mesh,building(id),{ lod, ground:(x,z)=>world.heightAt(x,z), yardWorld:world });
    assert.deepEqual(result.warnings,[],String(id));
    for (const key of ['pos','nrm','col','uv','mat']) assert.ok(mesh[key].every(Number.isFinite),id+' '+key);
    assert.ok(mesh.idx.every(i=>i>=0 && i<mesh.mat.length));
    assert.ok(result.triangles > 0 && result.triangles <= (lod==='near'?1500:60),id+' '+lod);
  }
});
