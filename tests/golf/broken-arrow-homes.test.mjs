import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { fitBrokenArrowHomes } from '../../public/golf/js/broken-arrow-homes.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';

const data = new URL('../../public/golf/data2/',import.meta.url);
const raw = JSON.parse(await readFile(new URL('course.json',data)));
const world = await loadCityWorld('/d/',null,async p => new Response(await readFile(new URL(p.slice(3),data))));
const ids = [170,175,142,72749043,159,190,187];
const house = id => world.course.buildings.find(b=>b.id === id);
const features = (id,kind) => house(id).fit.features.filter(f=>f.kind === kind);

test('nearby photo fits retain geometry, earlier fits and original camera positions', () => {
  for (const id of ids) {
    const b = house(id);
    const before = raw.buildings.find(other=>other.id === id);
    // Photo 3506: the entry and the rooms at the right of 175 stand back 1.6 m behind the garages; its other walls are the surveyed ones.
    const keys = id===175 ? ['front','door','roofParts'] : ['poly','front','door','roofParts'];
    for (const key of keys) assert.deepEqual(b[key],before[key],id+' '+key);
    if (id===175) {
      assert.equal(b.poly.length,before.poly.length+2);
      assert.deepEqual(b.poly.slice(0,4),before.poly.slice(0,4));
      assert.deepEqual(b.poly.slice(7),before.poly.slice(5));
    }
    if (id===187 || id===190) {
      assert.deepEqual(b.fit.features,before.fit.features);
      assert.ok(b.fit.gardenViews.length);
    } else {
      const { camera,views } = b.fit.streetReference;
      assert.ok(views.length && views.every(Number.isInteger));
      assert.ok(b.poly.some(([x,z])=>Math.hypot(x-camera[0],z-camera[1]) < 39));
    }
    const untouched = [b,{...before,kind:'garage'},{...before,poly:[[3,7],...b.poly.slice(1)]},
      {...before,roofParts:[]},{...before,fit:{...before.fit,streetReference:{views:[9]}}},house(173),house(183),house(134)];
    const course = {buildings:[before,...untouched]};
    fitBrokenArrowHomes(course);
    const once = course.buildings[0];
    assert.deepEqual(once.fit.features,b.fit.features);
    const saved = [course.mownLawns,course.photoTrees,course.treeCrownProfiles];
    fitBrokenArrowHomes(course);
    assert.equal(once,course.buildings[0]);
    assert.deepEqual([course.mownLawns,course.photoTrees,course.treeCrownProfiles],saved);
    untouched.forEach((other,i)=>assert.equal(other,course.buildings[i+1]));
  }
});

test('the brick ranch, split level, Comanche duplex and Cedar Crest stalls are distinct', () => {
  assert.equal(features(175,'garage-door').length,2);
  assert.equal(features(175,'door').length,2);
  assert.equal(features(170,'window').filter(f=>f.face==='left').length,4);
  assert.equal(house(142).style.form,'duplex');
  assert.equal(features(142,'door').length,2);
  assert.equal(features(142,'garage-door').filter(f=>f.wallAt).length,2);
  assert.equal(features(72749043,'garage-door').filter(f=>f.windows).length,2);
  assert.equal(features(159,'garage-door').length,3);
  assert.equal(house(159).fit.parts.filter(p=>p.type==='gable').length,4);
  assert.ok(features(159,'window').some(f=>f.gable && f.style==='arched'));
});

test('driveways join a road and strips are clear across the width at every station', () => {
  for (const id of ids) {
    const b = house(id);
    for (const [type,spec,min] of buildingPavements(b)) {
      const points = pavementStations(spec,min);
      assert.ok(points.length > 1);
      if (type === 'driveway') {
        const [[x,z],[a,c]] = spec.path;
        const k = .5/Math.hypot(a-x,c-z);
        assert.equal(world.streetSurfaceAt(x+(x-a)*k,z+(z-c)*k),SURFACE.ROAD,String(id));
      }
      for (const [i,p] of points.entries()) {
        if (i && i < points.length-1)
          assert.ok([SURFACE.ROAD,SURFACE.PATH].includes(world.streetSurfaceAt(p.x,p.z)),String(id));
        assert.equal(world.treesNear(p.x,p.z,p.width/2+.4).length,0,String(id));
        for (const t of [-.5,0,.5]) assert.ok(!world.buildingAt(p.x+p.nx*t*p.width,p.z+p.nz*t*p.width),String(id));
      }
    }
  }
});

test('Broken Arrow lawns leave the junctions open, and all new trees land on grass', () => {
  const roads = world.course.roads.filter(r=>r.id===18569608);
  assert.equal(roads.length,3);
  for (const r of roads) {
    assert.equal(r.sidewalk,'none');
    assert.equal(r.kerb,'roll');
  }
  for (const [x,z] of [[-300,-611],[-300,-600],[-190,-614],[-190,-603],[-135,-615]]) {
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
  }
  for (const [x,z] of [[-300,-605],[-237,-601],[-144,-604],[-190,-608]]) {
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROAD);
  }
  const lookup = residentialCrownLookup(world.course);
  for (const [x,z] of [[-442.13,-743.86],[-425.44,-640.87],[-544.05,-647.03],
    [-547.48,-633.16],[-466.65,-607.85],[-572.83,-601.19]]) {
    const hits = world.treesNear(x,z,.1);
    assert.equal(hits.length,1);
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    const at = hits[0]*5;
    assert.ok(lookup(...world.trees.subarray(at,at+5))?.colour);
  }
});

test('near and far houses fit their walls with bounded triangle counts', () => {
  for (const id of ids) for (const lod of ['near','far']) {
    const buf = new GeoBuffer();
    const report = buildBuilding(buf,house(id),{ground:(x,z)=>world.heightAt(x,z),yardWorld:world,lod});
    assert.deepEqual(report.warnings,[],String(id));
    assert.ok(report.triangles > 0 && report.triangles <= (lod === 'near' ? 1500 : 60),String(id));
    assert.ok(buf.pos.every(Number.isFinite));
    if (lod === 'near') assert.ok(buf.mat.includes(MAT.GLASS));
  }
});
