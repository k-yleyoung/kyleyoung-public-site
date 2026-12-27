import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { applyPaulGardens, paulPhotoIds, fitPaulBlocks } from '../../public/golf/js/paul-photo-homes.js';
import { applyResidentialPhotoTrees, residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';
import { CORE_CROWN_FITS } from '../../public/golf/js/core-crown-survey.js';
import { SURFACE } from '../../public/golf/js/config.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const building = id => world.course.buildings.find(b => b.id === id);
const features = (id, kind) => building(id).fit.features.filter(f => f.kind === kind);
const ids = [...paulPhotoIds, 810002805];

test('Paul and neighbouring blocks apply to the measured lots only, leaving original survey and access intact', () => {
  assert.equal(new Set(paulPhotoIds).size, 16);
  const streets = new Set();
  for (const id of paulPhotoIds) {
    const b = building(id);
    const ref = b.fit.streetReference;
    streets.add(ref.street);
    assert.ok(ref.views.length >= 2 && ref.views.every(Number.isInteger));
    assert.ok(b.poly.some(([x,z]) => Math.hypot(x-ref.camera[0], z-ref.camera[1]) < 39));
    const original = { id, front: b.front, poly: b.poly, roofParts: b.roofParts, kind: 'house', driveway: { path: [] } };
    const result = fitPaulBlocks(original);
    for (const k of ['poly', 'roofParts', 'driveway']) assert.equal(result[k], original[k]);
    assert.deepEqual(result.fit, b.fit);
    assert.equal(fitPaulBlocks(b), b);
    for (const change of [{ style: { source: 'seen' } }, { fit: {} }, { poly: [[0,0],[1,0],[0,1]] },
      { venue: 'store' }, { door: [0, 1] }, { kind: 'garage' }]) {
      const other = { ...original, ...change }, removed = [];
      assert.equal(fitPaulBlocks(other, removed), other);
      assert.equal(removed.length, 0);
    }
  }
  assert.equal(streets.size, 7);
});

test('the two Collier cottages have distinct rooflines, approaches and a separate south garage', () => {
  assert.equal(building(813146142).fit.parts[0].type, 'gable');
  assert.equal(features(813146142, 'porch')[0].ramp, undefined);
  assert.equal(building(619297124).fit.parts[0].type, 'hip');
  assert.equal(features(619297124, 'porch')[0].ramp.side, 'front');
  assert.equal(world.buildingAt(1287, 1921)?.id, 810002805);
  assert.equal(world.surfaceAt(1287, 1921), SURFACE.BUILDING);
  assert.ok(!world.buildingAt(1294, 1921.5));
  assert.equal(features(810002805, 'garage-door').length, 1);
  assert.equal(features(494613366, 'garage-door').length, 2);
  assert.equal(features(494613366, 'garage-door').filter(f => f.openDepth).length, 1);
  assert.ok(Math.sin(building(394509558).front) > .99, 'Missouri entrance faces east');
  assert.ok(Math.cos(building(46438527).front) < -.99, 'Herriman deck faces south');
});

test('unmarked Paul and roadside drives meet the painted surface at each lot', () => {
  const paul = world.course.roads.find(r => r.id === 18570116);
  assert.equal(paul.markings, 'none');
  assert.equal(paul.kerb, 'none');
  for (const id of ids) {
    const b = building(id);
    const [[x,z],[a,c]] = (b.driveway ?? b.entryWalk).path;
    const scale = .5 / Math.hypot(x-a, z-c);
    assert.equal(world.streetSurfaceAt(x+(x-a)*scale, z+(z-c)*scale), SURFACE.ROAD, String(id));
  }
});

test('only matching utility returns disappear, without shifting surviving foliage IDs', () => {
  const source = { ...world.course, photoTrees: [] };
  const scan = { trees: new Float32Array([
    1214.5, 1769.5, 10.052, 2, 0,
    1214.5, 1769.5, 11.052, 2, 0,
    1214.5, 1769.5, 10.052, 2, 1,
    1319.5, 2167.5, 10.345, 2, 0,
    1265.5, 2133.5, 10.091, 2, 0,
    1265.5, 2133.5, 10.091, 4, 0,
  ]), treeSourceIds: new Uint32Array([100, 101, 102, 103, 104, 105]) };
  assert.equal(applyResidentialPhotoTrees({ ...source, outerWestAtlas: false }, scan), scan);
  const fixed = applyResidentialPhotoTrees(source, scan);
  assert.deepEqual([...fixed.treeSourceIds], [101, 102, 105]);
  assert.equal(fixed.trees.length, 15);
  assert.equal(world.treesNear(1215.5, 1818.5, .1).length, 0);
  assert.equal(world.treesNear(1306.5, 1948.5, .1).length, 1, 'shade tree remains beside the workshop');
});

test('new trees keep their measured neighbours and every driveway clears the trunks', () => {
  const gardens = {};
  applyPaulGardens(gardens, paulPhotoIds);
  const lookup = residentialCrownLookup(world.course);
  assert.equal(gardens.photoTrees.length, 13);
  const laser = new Set(CORE_CROWN_FITS.map(([x, z]) => [x, z].join()));
  for (const [x, z] of gardens.treeCrownProfiles) {
    assert.ok(!laser.has([x, z].join()), 'preserve the measured crown where one exists');
    const hits = world.treesNear(x, z, 1.35);
    assert.equal(hits.length, 1, [x,z].join());
    assert.equal(world.streetSurfaceAt(x, z), SURFACE.ROUGH);
    assert.ok(!world.buildingAt(x, z));
    const n = hits[0] * 5;
    // An evergreen of the winter survey (veg-survey-check.js) grows in its species' shape instead.
    assert.ok(world.trees[n + 4] > .5 || lookup(...world.trees.subarray(n, n + 5)));
  }
  for (const id of ids) {
    const b = building(id);
    for (const drive of [b.driveway, b.entryWalk].filter(Boolean)) {
      const { path, widths } = drive;
      for (let j = 1; j < path.length; j++) {
        const [x,z] = path[j-1], dx = path[j][0] - x, dz = path[j][1] - z;
        const len = Math.hypot(dx, dz);
        for (const i of world.treesNear(x, z, len + 5)) {
          const u = world.trees[i*5] - x, v = world.trees[i*5+1] - z;
          const t = Math.max(0, Math.min(1, (u*dx + v*dz) / (len*len)));
          const width = widths[j-1]*(1-t) + widths[j]*t;
          assert.ok(Math.hypot(u - dx*t, v - dz*t) > width/2 + .4, String(id));
        }
      }
    }
  }
});

test('photo fronts render cleanly at both detail levels, including the recessed bays', () => {
  for (const id of ids) for (const lod of ['near', 'far']) {
    const mesh = new GeoBuffer();
    const result = buildBuilding(mesh, building(id), { lod, ground: (x, z) => world.heightAt(x, z), yardWorld: world });
    assert.deepEqual(result.warnings, [], String(id));
    for (const k of ['pos', 'nrm', 'col', 'uv', 'mat']) assert.ok(mesh[k].every(Number.isFinite), id + ' ' + k);
    assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
    assert.ok(result.triangles > 0 && result.triangles <= (lod === 'near' ? 1500 : 60), id + ' ' + lod);
  }
});
