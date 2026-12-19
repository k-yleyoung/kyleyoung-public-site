import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { buildButternutDetail } from '../../public/golf/js/butternut-streetscape.js';
import { planStreets } from '../../public/golf/js/streetkit.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';
import { CORE_CROWN_FITS } from '../../public/golf/js/core-crown-survey.js';
import { brunswickPhotoIds, fitBrunswickBlocks, brunswickGarage, brunswickSideGarage }
  from '../../public/golf/js/brunswick-photo-homes.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/',null,async path => new Response(await readFile(new URL(path.slice(3),data))));
const building = id => world.course.buildings.find(b => b.id === id);
const features = (id,kind) => building(id).fit.features.filter(f => f.kind === kind);
const ids = [...brunswickPhotoIds,810003043,810003045];
const grounds = () => ({ exclusions:[], trees:[], profiles:[], lawns:[], paving:[], details:[] });
const source = b => ({ id:b.id, kind:'house', poly:b.poly, roofParts:b.roofParts, front:b.front });

test('Brunswick fits only the registered houses and preserves existing scans and access', () => {
  assert.equal(new Set(brunswickPhotoIds).size,8);
  for (const id of brunswickPhotoIds) {
    const b = building(id);
    const { camera, views } = b.fit.streetReference;
    assert.ok(views.length > 0 && views.every(Number.isInteger));
    assert.ok(b.poly.some(([x,z]) => Math.hypot(x-camera[0],z-camera[1]) < 39));
    const original = { ...source(b), driveway:{ path:[] }, entryWalk:{ path:[] } };
    const result = fitBrunswickBlocks(original);
    for (const key of ['poly','roofParts','driveway','entryWalk']) assert.equal(result[key],original[key]);
    assert.deepEqual(result.fit,b.fit);
    const skipped = grounds();
    for (const change of [{id:-1}, {kind:'garage'}, {style:{source:'seen'}}, {door:[0,1]}, {venue:'shop'},
      {fit:{}}, {poly:[[0,0],[1,0],[0,1]]}]) {
      const other = { ...original, ...change };
      assert.equal(fitBrunswickBlocks(other,skipped),other);
    }
    assert.equal(fitBrunswickBlocks(b,skipped),b);
    assert.deepEqual(skipped,grounds());
  }
});

test('new garages occupy the collision grid while the open red-house carport stays driveable', () => {
  for (const [factory,x,z] of [[brunswickGarage,743.8,2221.5],[brunswickSideGarage,762.5,2251.3]]) {
    const garage = factory();
    assert.deepEqual(building(garage.id).poly,garage.poly);
    assert.equal(world.buildingAt(x,z)?.id,garage.id);
    assert.equal(world.surfaceAt(x,z),SURFACE.BUILDING);
    assert.equal(features(garage.id,'garage-door').length,1);
    assert.equal(world.treesNear(x,z,2.25).length,0);
  }
  assert.equal(features(810003043,'door').length,1);
  assert.equal(features(810003045,'gable-vent').length,1);
  const cover = features(832715603,'awning')[0];
  assert.equal(cover.supports.length,4);
  assert.ok(cover.plane.gradient[0] < 0);
  assert.ok(!world.buildingAt(787.45,2218));
  assert.equal(world.streetSurfaceAt(787.45,2218),SURFACE.PATH);
});

test('Brunswick and Second retain distinct gables, landings and cladding', () => {
  assert.deepEqual(building(94935716).fit.parts.map(p => p.type),['gable','flat']);
  assert.equal(features(94935716,'porch').length,2);
  assert.equal(features(214963749,'window').filter(f => f.face === 'left').length,2);
  assert.equal(features(669446751,'chimney').length,1);
  assert.ok(features(832715603,'porch').some(f => f.stepSide === 'right' && f.skirt === 'lattice'));
  assert.equal(features(1073780494,'cladding').filter(f => f.material === 'stone').length,3);
  assert.equal(features(141086217,'porch').filter(f => f.roofOnly).length,2);
  assert.ok(Math.cos(building(141086217).front) < -.99);
  assert.ok(Math.cos(building(971743020).front) > .99);
});

test('new trees have unique profiles and the four measured garage trees keep their laser crowns', () => {
  const changes = grounds();
  for (const id of brunswickPhotoIds) fitBrunswickBlocks(source(building(id)),changes);
  const crown = residentialCrownLookup(world.course);
  const lookup = (x,z) => {
    const hits = world.treesNear(x,z,.1);
    assert.equal(hits.length,1);
    const n = hits[0]*5;
    return crown(...world.trees.subarray(n,n+5));
  };
  assert.equal(changes.trees.length,5);
  for (const [x,z] of [...changes.profiles,...changes.exclusions]) {
    assert.ok(!CORE_CROWN_FITS.some(([a,b]) => a === x && b === z));
  }
  for (const [x,z] of changes.exclusions) assert.equal(world.treesNear(x,z,.1).length,0);
  for (const [x,z] of changes.trees) {
    assert.ok(lookup(x,z));
    assert.equal(world.treesNear(x,z,1.35).length,1);
    assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
    assert.ok(!world.buildingAt(x,z));
  }
  for (const [x,z] of [[744.5,2217.5],[747.5,2222.5],[740.5,2224.5],[745.5,2227.5]]) {
    assert.equal(lookup(x,z).major,CORE_CROWN_FITS.find(([a,b]) => a === x && b === z)[4]);
  }
});

test('the camper and pasture fence render on grass clear of the intersection, driveways and trunks', () => {
  const items = planStreets(world, () => 'map').get('map').filter(it => it.type === 'brunswick-detail');
  assert.deepEqual(items.map(it => it.kind).sort(),['parked-trailer','wire-fence']);
  for (const item of items) {
    const mesh = new GeoBuffer();
    buildButternutDetail(mesh,world,item);
    assert.ok(mesh.triangles > 0 && mesh.triangles <= 800);
    assert.ok(mesh.pos.every(Number.isFinite));
    const points = new Set();
    for (let i = 0; i < mesh.pos.length; i += 3) {
      const x = mesh.pos[i], z = mesh.pos[i+2];
      const key = [x.toFixed(1),z.toFixed(1)].join();
      if (points.has(key)) continue;
      points.add(key);
      assert.equal(world.streetSurfaceAt(x,z),SURFACE.ROUGH);
      assert.ok(!world.buildingAt(x,z));
      assert.equal(world.treesNear(x,z,.5).length,0);
    }
  }
});

test('the parked fifth-wheel seats four tires and two landing legs on the grass with the spare toward Second', () => {
  const trailer = world.course.features.brunswickDetails.find(it => it.kind === 'parked-trailer');
  assert.ok(Math.cos(trailer.heading) < -.99);
  const {x,z,heading,length} = trailer;
  // Include a steeper cross slope to catch bodies placed from the centre sample alone.
  for (const terrain of [world, { terrainHeightAt:(a,b) => 232 + (a-x)*.07 + (b-z)*.04 }]) {
    const mesh = new GeoBuffer();
    buildButternutDetail(mesh,terrain,trailer);
    const vertices = [];
    for (let i = 0; i < mesh.pos.length; i += 3) {
      const [a,h,b] = mesh.pos.slice(i,i+3);
      const u = -(a-x)*Math.cos(heading) - (b-z)*Math.sin(heading);
      const v = (a-x)*Math.sin(heading) - (b-z)*Math.cos(heading);
      vertices.push({u,v,gap:h-terrain.terrainHeightAt(a,b)});
    }
    for (const sign of [-1,1]) {
      for (const centre of [-1.61,-.77,length/2-1.83]) {
        const contacts = vertices.filter(p => p.u*sign > .95 && Math.abs(p.v-centre) < .15);
        const min = Math.min(...contacts.map(p => p.gap));
        assert.ok(min <= 0 && min > -.045, 'tire or jack off grade at ' + centre);
      }
    }
    assert.ok(vertices.some(p => p.v < -length/2-.19 && p.gap > .5), 'rear-mounted spare');
    assert.ok(!vertices.some(p => p.v > length/2-.92 && p.gap < .86), 'clearance below the hitch');
  }
});

test('streets meet the drives and walks, with the paved width clear of structures and trunks', () => {
  for (const id of ids) {
    const b = building(id);
    const [[x,z],[a,c]] = (b.driveway ?? b.entryWalk).path;
    const k = .5 / Math.hypot(x-a,z-c);
    assert.equal(world.streetSurfaceAt(x+(x-a)*k,z+(z-c)*k),SURFACE.ROAD,String(id));
    for (const [,spec,min] of buildingPavements(b)) {
      const stations = pavementStations(spec,min);
      assert.ok(stations.length > 2);
      for (const [i,p] of stations.entries()) {
        for (const side of [-.5,0,.5]) {
          assert.ok(!world.buildingAt(p.x + side*p.nx*p.width,p.z + side*p.nz*p.width),String(id));
        }
        assert.equal(world.treesNear(p.x,p.z,p.width/2 + .4).length,0,String(id));
        if (i && i < stations.length-1) {
          assert.ok([SURFACE.PATH,SURFACE.ROAD].includes(world.streetSurfaceAt(p.x,p.z)),id + ' ' + [p.x,p.z]);
        }
      }
    }
  }
});

test('all ten exteriors fit both geometry budgets with no warnings or invalid indices', () => {
  for (const id of ids) for (const lod of ['near','far']) {
    const mesh = new GeoBuffer();
    const result = buildBuilding(mesh,building(id),{ lod, ground:(x,z) => world.heightAt(x,z), yardWorld:world });
    assert.deepEqual(result.warnings,[],String(id));
    assert.ok(result.triangles > 0 && result.triangles <= (lod === 'near' ? 1500 : 60),id + ' ' + lod);
    for (const key of ['pos','nrm','col','uv','mat']) assert.ok(mesh[key].every(Number.isFinite),id + ' ' + key);
    assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
  }
});
