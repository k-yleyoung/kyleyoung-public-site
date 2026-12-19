import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { buildBuilding, GeoBuffer } from '../../public/golf/js/houses.js';
import { buildingPavements, pavementStations } from '../../public/golf/js/pavement.js';
import { fitMackBlocks, mackPhotoIds } from '../../public/golf/js/mack-photo-homes.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const building = id => world.course.buildings.find(b => b.id === id);
const features = (b, kind) => b.fit.features.filter(f => f.kind === kind);

test('Mack fits stay on the photographed lots and keep surveyed outlines, roof samples and existing access', () => {
  assert.equal(new Set(mackPhotoIds).size, 9);
  const excluded = [];
  for (const id of mackPhotoIds) {
    const b = building(id);
    const { camera, views } = b.fit.streetReference;
    assert.ok(views.length && views.every(Number.isInteger));
    assert.ok(b.poly.some(([x,z]) => Math.hypot(x-camera[0], z-camera[1]) < 39));
    assert.equal(fitMackBlocks(b, excluded), b);
    const original = { id, kind: 'house', front: b.front, poly: b.poly, roofParts: b.roofParts,
      driveway: { path: [] }, entryWalk: { path: [] } };
    const result = fitMackBlocks(original, excluded);
    assert.deepEqual(result.fit, b.fit);
    for (const key of ['poly', 'roofParts', 'driveway', 'entryWalk']) assert.equal(result[key], original[key]);
    for (const edit of [{ fit: {} }, { style: { source: 'seen' } }, { venue: 'store' }, { kind: 'garage' },
      { door: [1, 0] }, { id: -1 }, { poly: [[0,0],[1,0],[0,1]] }]) {
      const other = { ...original, ...edit }, removed = [];
      assert.equal(fitMackBlocks(other, removed), other);
      assert.deepEqual(removed, []);
    }
  }
  assert.equal(excluded.length, 5);
  for (const [x,z] of excluded) assert.equal(world.treesNear(x,z,.1).length, 0);
  assert.equal(world.treesNear(1517.5,1835.5,.1).length, 1, 'preserve the adjacent courtyard tree');
});

test('the blue home faces Mack with three window hoods and a raised landing beside the shop', () => {
  const b = building(893242729);
  assert.ok(Math.cos(b.front) < -.99);
  assert.equal(features(b,'window').filter(f => f.face === 'front' && f.awning).length, 3);
  assert.equal(features(b,'door')[0].floorOffset, features(b,'porch')[0].floorOffset);
  assert.ok(b.fit.floor - world.heightAt(1302.5,1846.1) > .45);
  const bays = building(466588729), entry = building(871125722);
  assert.equal(world.buildingAt(1331,1858).id, bays.id);
  assert.equal(world.buildingAt(1355,1860).id, entry.id);
  assert.equal(bays.style.wall, 'metal');
  assert.equal(entry.style.roofColour, bays.style.roofColour);
  assert.deepEqual(features(bays, 'garage-door').map(d => d.h), [3.86, 3.86, 2.54, 2.54]);
  assert.equal(features(entry, 'porch')[0].columns, 5);
  assert.ok(features(entry, 'door').some(f => f.double));
  for (const x of [1329,1332.6,1336,1339]) assert.equal(world.streetSurfaceAt(x,1863.1 + (x > 1334 ? 1.4 : 0)), SURFACE.PATH);
});

test('the two brick rows retain distinct roof forms and the separate garage fronts St Louis', () => {
  for (const [id,type] of [[2375604574, 'hip'], [2207207565, 'gable']]) {
    const b = building(id);
    assert.equal(b.fit.parts[0].type, type);
    assert.equal(b.style.wall, 'brick');
    assert.equal(features(b, 'porch').length, 3);
    assert.ok(Math.cos(b.front) < -.99);
  }
  const garage = building(2314964443);
  assert.ok(Math.sin(garage.front) < -.99);
  assert.equal(features(garage, 'garage-door').length, 1);
  assert.equal(features(garage, 'window').length, 0);
  assert.equal(garage.fit.planting.length, 2);
});

test('walks and drives meet the road and clear buildings and tree trunks across their paved width', () => {
  for (const id of mackPhotoIds) {
    const b = building(id);
    const [[x,z],[a,c]] = (b.driveway ?? b.entryWalk).path;
    const k = .5 / Math.hypot(x-a,z-c);
    assert.equal(world.streetSurfaceAt(x + (x-a)*k, z + (z-c)*k), SURFACE.ROAD, String(id));
    for (const [,spec,min] of buildingPavements(b)) {
      const stations = pavementStations(spec,min);
      assert.ok(stations.length > 2);
      for (const [i,p] of stations.entries()) {
        for (const side of [-.5,0,.5]) {
          assert.ok(!world.buildingAt(p.x + side*p.nx*p.width, p.z + side*p.nz*p.width), String(id));
        }
        assert.equal(world.treesNear(p.x, p.z, p.width/2 + .4).length, 0, String(id));
        // A surface cell on the very last station can belong to the garage sill.
        if (i && i < stations.length - 1) {
          assert.ok([SURFACE.PATH, SURFACE.ROAD].includes(world.streetSurfaceAt(p.x,p.z)), String(id));
        }
      }
    }
  }
});

test('all Mack exteriors build clean geometry at near and far detail', () => {
  for (const id of mackPhotoIds) for (const lod of ['near', 'far']) {
    const mesh = new GeoBuffer();
    const result = buildBuilding(mesh, building(id), { lod, ground: (x,z) => world.heightAt(x,z), yardWorld: world });
    assert.deepEqual(result.warnings, [], String(id));
    assert.ok(result.triangles > 0 && result.triangles <= (lod === 'near' ? 1500 : 60), id + ' ' + lod);
    for (const key of ['pos','nrm','col','uv','mat']) assert.ok(mesh[key].every(Number.isFinite), id + ' ' + key);
    assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
  }
});
