import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer, frontOf } from '../../public/golf/js/houses.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { streetFitReach } from '../../public/golf/js/neighborhood-photo-fits.js';
import { CORE_CROWN_FITS } from '../../public/golf/js/core-crown-survey.js';
import { residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';
import { fitThirdWest, thirdWestPhotoIds } from '../../public/golf/js/third-west-photo-homes.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async path => new Response(await readFile(new URL(path))));
const building = id => world.course.buildings.find(b => b.id === id);
const raw = id => ({ id, kind:'house', poly:building(id).poly, roofParts:building(id).roofParts });
const grounds = () => ({ trees:[], profiles:[], lawns:[], paving:[], exclusions:[] });
const porch = id => building(id).fit.features.find(f => f.kind === 'porch');
const ids = [...thirdWestPhotoIds, 366739833];

test('West Third fits preserve the mapped outlines and avoid unrelated parcels and existing surveys', () => {
  assert.equal(new Set(thirdWestPhotoIds).size,8);
  for (const id of thirdWestPhotoIds) {
    const b = building(id), original = raw(id);
    const ref = b.fit.streetReference;
    const [x,z] = ref.camera;
    assert.ok(ref.views.some(n => n >= 3022 && n <= 3032));
    assert.ok(b.poly.some(([u,v]) => Math.hypot(u-x,v-z) < streetFitReach(b,ref)),String(id));
    assert.equal(b.style.source,'seen');
    assert.equal(fitThirdWest(b),b);
    const fitted = fitThirdWest(original);
    for (const key of ['poly','roofParts']) assert.equal(fitted[key],original[key]);
    assert.deepEqual(fitted.fit,b.fit);
    for (const change of [{ kind:'store' },{ venue:'store' },{ door:[1,2] },{ fit:{} },
      { style:{ source:'seen' } },{ poly:[[0,0],[1,0],[0,1]] }]) {
      const other = { ...original, ...change }, g = grounds();
      assert.equal(fitThirdWest(other,g),other);
      assert.deepEqual(g,grounds());
    }
  }
});

test('opposite views agree on the ramp, west driveway, corner entrances and metal workshop', () => {
  const tan = building(366739833);
  assert.ok(tan.fit.streetReference.views.includes(3021));
  assert.ok(tan.driveway.path.every(([x]) => x < Math.min(...tan.poly.map(p => p[0]))));
  for (const id of [491773782,294897381]) assert.ok(Math.cos(frontOf(building(id))) < -.95);
  assert.ok(porch(294897381).solidRail && porch(294897381).stepAt > .7);
  const cottage = building(454427445), [a,b] = cottage.fit.parts;
  assert.ok(Math.abs(Math.cos(a.ridgeDir - b.ridgeDir)) < .01);
  assert.ok(porch(cottage.id).ramp.length > 3.5);
  assert.equal(world.streetSurfaceAt(923.45,2152.22),SURFACE.PATH);
  assert.equal(world.buildingAt(935,2202)?.id,165648131);
  assert.equal(building(165648131).style.roofMaterial,'metal');
  assert.equal(building(165648131).kind,'industrial');
  assert.ok(!world.buildingAt(889,2160));
});

test('drives meet the road, gravel spurs carry vehicles and walks clear trunks', () => {
  for (const [x,z] of [[899.96,2122],[788,2124],[780,2132]]) {
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.PATH);
    assert.ok(!world.buildingAt(x,z));
  }
  for (const id of ids) for (const [type,spec,min] of buildingPavements(building(id))) {
    const stations = pavementStations(spec,min);
    assert.ok(stations.length >= 2, String(id));
    if (type === 'driveway') {
      const [[x,z],[u,v]] = spec.path;
      const t = .5 / Math.hypot(u-x,v-z);
      assert.equal(world.streetSurfaceAt(x+(x-u)*t,z+(z-v)*t),SURFACE.ROAD,String(id));
    }
    for (const {x,z,width} of stations) {
      assert.ok(!world.buildingAt(x,z),String(id));
      assert.equal(world.treesNear(x,z,width/2+.4).length,0,String(id));
    }
  }
});

test('new crowns attach to single trunks on grass and never override laser fits', () => {
  const g = grounds(), crown = residentialCrownLookup(world.course);
  for (const id of thirdWestPhotoIds) fitThirdWest(raw(id),g);
  const laser = new Set(CORE_CROWN_FITS.map(row => row.slice(0,2).join()));
  assert.equal(g.profiles.length,10);
  for (const [x,z] of [...g.profiles,...g.exclusions]) assert.ok(!laser.has([x,z].join()),[x,z].join());
  for (const [x,z] of g.profiles) {
    const nearby = world.treesNear(x,z,1.35);
    assert.equal(nearby.length,1,[x,z].join());
    const i = nearby[0]*5;
    // An evergreen of the winter survey (veg-survey-check.js) grows in its species' shape instead.
    assert.ok(world.trees[i+4]>.5 || crown(...world.trees.subarray(i,i+5)));
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    assert.ok(!world.buildingAt(x,z));
  }
  assert.equal(world.treesNear(922.5,2155.5,1.5).length,0);
});

test('both levels of detail build without warnings and keep their triangle budgets', () => {
  for (const id of ids) for (const lod of ['near','far']) {
    const mesh = new GeoBuffer();
    const result = buildBuilding(mesh,building(id),{ lod, ground:(x,z) => world.heightAt(x,z), yardWorld:world });
    assert.deepEqual(result.warnings,[],String(id));
    for (const key of ['pos','nrm','col','uv','mat']) assert.ok(mesh[key].every(Number.isFinite),id+' '+key);
    assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
    assert.ok(result.triangles > 0 && result.triangles <= (lod === 'near' ? 1500 : 60),id+' '+lod);
  }
});
