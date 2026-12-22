import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { withResidentialPhotoFits } from '../../public/golf/js/residential-photo-fits.js';
import { residentialCrownLookup } from '../../public/golf/js/residential-photo-trees.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { assertSameDrive } from './carried-drive.mjs';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const original = JSON.parse(await readFile(new URL('course.json', data)));
const course = world.course;
const ground = (x, z) => world.heightAt(x, z);
const ids = [445, 446, 447, 448, 460, 462, 465, 466, 471, 472, 473, 476, 477, 484, 485, 486, 496, 498];
const house = id => course.buildings.find(b => b.id === id);

test('four June camera positions cover eighteen individual northwest houses without changing surveyed roofs', () => {
  const cameras = new Set();
  for (const id of ids) {
    const b = house(id);
    const before = original.buildings.find(o => o.id === id);
    const { camera: [x, z], street, views } = b.fit.streetReference;
    assert.ok(views.every(view => view >= 69 && view <= 84));
    cameras.add([street, x, z].join('/'));
    assert.ok(b.poly.some(([a, c]) => Math.hypot(a - x, c - z) < 39));
    for (const key of ['poly', 'front', 'roofParts', 'ridge', 'height', 'entryWalk']) {
      assert.deepEqual(b[key], before[key], id + ' ' + key);
    }
    if (id === 448) {
      assertSameDrive({ path: b.driveway.path.slice(0, 2) }, { path: before.driveway.path.slice(0, 2) }, id);
      assert.equal(b.driveway.path.at(-1)[1], 319.17);
    } else assertSameDrive({ path: b.driveway.path }, { path: before.driveway.path }, id);
    if (before.fit && id !== 485) assert.deepEqual(b.door, before.door);
    assert.equal(b.style.source, 'seen');
    assert.ok(b.fit.features.some(f => f.kind === 'door'));
  }
  assert.equal(cameras.size, 4);
  const twice = withResidentialPhotoFits(course);
  for (const key of ['photoTrees', 'treeCrownProfiles', 'photoTreeExclusions', 'mownLawns']) {
    assert.deepEqual(twice[key], course[key]);
  }
  const crown = residentialCrownLookup(course);
  assert.equal(crown(-490.5, 389.5, 10.344, 5, 0).colour, '#543e3a');
  assert.equal(crown(-490.5, 389.5, 15, 5, 0), null);
});

test('northwest front details are confined to near meshes and entrances meet their registered thresholds', () => {
  for (const id of ids) {
    const b = house(id);
    const near = new GeoBuffer(), far = new GeoBuffer();
    const detailed = buildBuilding(near, b, { ground });
    const distant = buildBuilding(far, b, { ground, lod: 'far' });
    assert.deepEqual(detailed.warnings, [], String(id));
    assert.deepEqual(distant.warnings, [], String(id));
    assert.ok(detailed.triangles <= 1150 && distant.triangles <= 60, String(id));
    for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(near[key].every(Number.isFinite));
    assert.ok(near.idx.every(i => i >= 0 && i < near.mat.length));
    const door = near.mat.flatMap((m, i) => m === MAT.DOOR
      ? [Math.hypot(near.pos[i * 3] - b.door[0], near.pos[i * 3 + 2] - b.door[1])] : []);
    assert.ok(Math.min(...door) < 1.75, id + ' doorway');
    assert.equal(near.mat.includes(MAT.MULCH), !!b.fit.planting?.some(p => p.kind === 'flower-bed'));
    assert.ok(!far.mat.includes(MAT.MULCH));
    if ([484, 485].includes(id)) {
      assert.ok(!near.mat.includes(MAT.GARAGE));
      assert.ok(b.fit.features.some(f => f.kind === 'garage-door' && f.openDepth > 2));
    }
  }
});
