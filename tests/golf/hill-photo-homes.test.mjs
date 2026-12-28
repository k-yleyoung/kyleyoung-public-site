import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { hillPhotoIds, fitHillBlocks } from '../../public/golf/js/hill-photo-homes.js';
import { CORE_CROWN_FITS } from '../../public/golf/js/core-crown-survey.js';
import { planSurveyedYards } from '../../public/golf/js/dale-yard.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/',null,async path => new Response(await readFile(new URL(path.slice(3),data))));
const building = id => world.course.buildings.find(b => b.id === id);
const all = [...hillPhotoIds,451958111,570801968];

test('Hill and Wise use only the visible lots, preserving registered scans and existing approaches', () => {
  assert.deepEqual(hillPhotoIds,[373537229,80654899,1064654602,603609201]);
  for (const id of hillPhotoIds) {
    const b = building(id);
    const source = { id,kind:b.kind,poly:b.poly,roofParts:b.roofParts,driveway:{path:[]},entryWalk:{path:[]} };
    const fitted = fitHillBlocks(source);
    assert.deepEqual(fitted.fit,b.fit);
    for (const key of ['poly','roofParts','driveway','entryWalk']) assert.equal(fitted[key],source[key]);
    assert.equal(b.front,Math.PI);
    for (const item of [b,{...source,id:913094012},{...source,id:317062035},{...source,kind:'shop'},
      {...source,style:{source:'seen'}},{...source,fit:{}},{...source,poly:[[0,0],[0,1],[1,0]]}]) {
      assert.equal(fitHillBlocks(item),item);
    }
  }
});

test('reverse views preserve the older bay and pier porch and reveal the two north entrances', () => {
  const features = (id,kind) => building(id).fit.features.filter(f => f.kind === kind);
  assert.ok(features(451958111,'window').some(f => f.style === 'bay'));
  assert.ok(features(451958111,'window').some(f => f.gable && f.face === 'right'));
  assert.ok(features(570801968,'porch').some(f => f.postBase?.material === 'brick'));
  assert.ok(features(570801968,'door').some(f => f.face === 'left'));
  const yard = [];
  planSurveyedYards([building(570801968)],item => yard.push(item));
  assert.equal(yard.filter(item => item.feature.kind === 'board-fence').length,7);
  assert.equal(features(373537229,'awning').length,1);
  assert.equal(features(80654899,'porch')[0].skirt,'lattice');
  assert.equal(building(603609201).fit.parts[1].type,'shed');
});

test('Wise entries and the Hill gravel drive join the surveyed streets and sidewalk clear of buildings and trees', () => {
  // View 3069 shows the front walk joining the public path and a grass
  // verge before Wise Street. The separate driveway still meets the road.
  const porch = building(80654899);
  assert.ok(porch.fit.streetReference.views.includes(3069));
  assert.deepEqual(porch.entryWalk.path[0],[601.2,2058.6]);
  assert.deepEqual(porch.entryWalk.path.at(-1),[600.31,2054.14]);
  assert.equal(porch.entryWalk.material,'concrete');
  for (const x of [599.2,600.1,601.2,602,603.2]) assert.equal(world.streetSurfaceAt(x,2056.9),SURFACE.PATH);
  assert.equal(world.streetSurfaceAt(601.2,2058.6),SURFACE.PATH);
  assert.equal(world.streetSurfaceAt(601.2,2059.3),SURFACE.ROUGH);
  assert.equal(world.streetSurfaceAt(601.2,2060.1),SURFACE.ROAD);
  for (const id of all) {
    const b = building(id);
    if (b.kind === 'garage') continue;
    assert.ok(b.entryWalk);
    for (const [type,spec,min] of buildingPavements(b)) {
      const [[x,z],[a,c]] = spec.path;
      const k = .5/Math.hypot(x-a,z-c);
      const toVerge = id === 80654899 && type === 'entry-walk';
      assert.equal(world.streetSurfaceAt(x+(x-a)*k,z+(z-c)*k),toVerge ? SURFACE.ROUGH : SURFACE.ROAD,String(id));
      const stations = pavementStations(spec,min);
      assert.ok(stations.length > 1);
      for (const [i,p] of stations.entries()) {
        const label = [id,p.x,p.z].join();
        for (const side of [-.5,0,.5]) {
          assert.ok(!world.buildingAt(p.x + side*p.nx*p.width,p.z + side*p.nz*p.width),label);
        }
        assert.equal(world.treesNear(p.x,p.z,p.width/2+.4).length,0,label);
        if (i > 0 && i < stations.length-1) assert.ok([SURFACE.PATH,SURFACE.ROAD].includes(world.streetSurfaceAt(p.x,p.z)),label);
      }
    }
  }
});

test('the maple at the porch remains, with short returns removed only on unfitted crowns', () => {
  assert.equal(world.treesNear(595.5,2053.5,.13).length,1);
  for (const [x,z] of [[573.5,2081.5],[570.5,2079.5],[592.5,2040.5],[594.5,2042.5]]) {
    assert.ok(!CORE_CROWN_FITS.some(([a,b]) => x === a && z === b));
    assert.equal(world.treesNear(x,z,.13).length,0);
  }
  for (const [x,z] of [[578.24,2046.78],[563.39,2051.3],[602.97,2055.84]]) {
    assert.equal(world.treesNear(x,z,1).length,1);
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    assert.ok(!world.buildingAt(x,z));
  }
});

test('all six Hill Street meshes render with finite geometry and bounded near and far costs', () => {
  for (const id of all) for (const lod of ['near','far']) {
    const mesh = new GeoBuffer();
    const b = building(id);
    assert.ok(b.fit.streetReference.views.some(v => v >= 3065 && v <= 3074));
    const result = buildBuilding(mesh,b,{lod,ground:(x,z) => world.heightAt(x,z),yardWorld:world});
    assert.deepEqual(result.warnings,[],String(id));
    assert.ok(result.triangles > 0 && result.triangles <= (lod === 'near' ? 1500 : 60),String(id));
    assert.ok(mesh.pos.every(Number.isFinite));
    assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
  }
});
