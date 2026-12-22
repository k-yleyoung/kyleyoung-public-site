import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { withResidentialPhotoFits } from '../../public/golf/js/residential-photo-fits.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const original = JSON.parse(await readFile(new URL('course.json', data)));
const house = id => world.course.buildings.find(b => b.id === id);
const ground = (x, z) => world.heightAt(x, z);

test('Fairchild photo fronts keep the survey and route while the apron reaches the split-level garage', () => {
  for (const id of [478, 492]) {
    const before = original.buildings.find(b => b.id === id);
    const after = house(id);
    for (const key of ['poly', 'door', 'front', 'roofParts', 'ridge', 'height', 'entryWalk']) {
      assert.deepEqual(after[key], before[key], id + ' ' + key);
    }
    assert.deepEqual(after.driveway.path.slice(0, -1), before.driveway.path.slice(0, -1));
    assert.deepEqual(after.driveway.widths, before.driveway.widths);
    assert.equal(after.style.source, 'seen');
  }
  const split = house(478);
  const [x, z] = split.driveway.path.at(-1);
  assert.ok(Math.abs(x - split.poly[2][0]) < .2 && z > 377 && z < 382);
  assert.ok(split.fit.features.some(f => f.kind === 'gable-vent'));
  const ranch = house(492);
  assert.equal(ranch.fit.features.filter(f => f.windows === 'fan').length, 2);
  assert.equal(ranch.fit.features.filter(f => f.kind === 'window').length, 3);
  const again = withResidentialPhotoFits(world.course);
  assert.equal(again.mownLawns.length, world.course.mownLawns.length);
  assert.equal(again.photoTreeExclusions.length, world.course.photoTreeExclusions.length);
});

test('lanterns, shutters, fascia and planting batch into the near mesh alone', () => {
  for (const id of [478, 492]) {
    const near = new GeoBuffer();
    const far = new GeoBuffer();
    const report = buildBuilding(near, house(id), { ground });
    const distant = buildBuilding(far, house(id), { ground, lod: 'far' });
    assert.deepEqual(report.warnings, []);
    assert.deepEqual(distant.warnings, []);
    // Window casings, door jambs, gutters and downspouts with real depth; the town's limit is 1,500.
    assert.ok(report.triangles < 1000 && distant.triangles <= 60, id + ' ' + report.triangles);
    for (const mat of [MAT.PORCH_LAMP, MAT.LOUVER, MAT.FASCIA]) {
      assert.ok(near.mat.includes(mat), id + ' material ' + mat);
      assert.ok(!far.mat.includes(mat));
    }
    for (const key of ['pos', 'nrm', 'col', 'uv']) assert.ok(near[key].every(Number.isFinite));
    assert.ok(near.idx.every(i => i >= 0 && i < near.mat.length));
    if (id === 492) {
      // Only the main hip should hang a gutter along the street-facing wall: one face with all its corners there.
      const corners = near.mat.flatMap((m, i) => m === MAT.FASCIA ? [near.pos[i * 3]] : []);
      const fronts = corners.filter((_, i) => i % 4 === 0).map((_, k) => corners.slice(4 * k, 4 * k + 4));
      assert.equal(fronts.filter(xs => xs.every(x => x > -514)).length, 1);
      assert.deepEqual(house(id).fit.parts.map(p => p.ridge), house(id).roofParts.map(p => p.ridge));
      const crowns = near.mat.flatMap((m, i) => m === MAT.LEAF ? [near.nrm.slice(i * 3, i * 3 + 3)] : []);
      assert.ok(crowns.length > 64);
      for (const n of crowns) assert.ok(Math.abs(1 - Math.hypot(...n)) < .00001);
      const repeat = new GeoBuffer();
      buildBuilding(repeat, house(id), { ground });
      assert.deepEqual(repeat.pos, near.pos);
    }
  }
});
