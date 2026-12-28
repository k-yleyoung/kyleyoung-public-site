import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';
import { ownFeatures } from './photo-fence-helpers.mjs';

const { loadCityWorld } = await import('../../public/golf/js/world.js');
const { GeoBuffer, buildBuilding } = await import('../../public/golf/js/houses.js');
const { eastSideIds, fitEastSide, eastSideTrees } = await import('../../public/golf/js/east-side-fronts.js');
const { LAWN } = await import('../../public/golf/js/paving-lawn.js');

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async path => new Response(await readFile(new URL(path.slice(3), data))));
const building = id => world.course.buildings.find(b => b.id === id);
const features = (id, kind) => building(id).fit.features.filter(f => f.kind === kind);

test('east residential survey registers distinct fronts on the full atlas and preserves measured data', () => {
  assert.equal(new Set(eastSideIds).size, 20);
  const streets = new Set();
  for (const id of eastSideIds) {
    const b = building(id);
    assert.equal(b.style.source, 'seen', String(id));
    const { camera: [x, z], views, street } = b.fit.streetReference;
    streets.add(street);
    assert.ok(views.length >= 2 && views.every(n => Number.isInteger(n) && n >= 2724 && n <= 2983));
    assert.ok(b.poly.some(([u, v]) => Math.hypot(x - u, z - v) < 39));
    const src = { id, kind: b.kind, front: b.front, poly: b.poly, roofParts: b.roofParts };
    const fitted = fitEastSide(src);
    assert.equal(fitted.poly, src.poly);
    assert.equal(fitted.roofParts, src.roofParts);
    assert.equal(fitted.front, src.front);
    assert.deepEqual(fitted.fit, { ...b.fit, features: ownFeatures(b) });
    if (id === 799352141) {
      assert.equal(fitted.entryWalk, undefined, 'the Chicago Avenue fit must leave the front lawn clear');
      assert.equal(b.entryWalk, undefined, 'the paving pass must keep the front lawn clear');
    } else {
      assert.ok(b.entryWalk || b.driveway, String(id));
    }
    assert.equal(fitEastSide(b), b);
    for (const variant of [{ id: -1 }, { poly: [[0, 0], [0, 1], [1, 1]] }, { door: [0, 1] },
      { venue: 'store' }, { style: { source: 'seen' } }, { fit: {} }, { kind: 'garage' }]) {
      const other = { ...src, ...variant };
      assert.equal(fitEastSide(other), other);
    }
  }
  assert.equal(streets.size, 8);
});

test('Chicago Avenue view 2905 keeps grass in front of the porch and paving next door', async () => {
  const { SURFACE } = await import('../../public/golf/js/config.js');
  const b = building(799352141);
  const lawn = LAWN.find(([, id]) => id === b.id);
  assert.deepEqual(lawn, [2905, b.id, 1414.4, 1669]);
  assert.deepEqual(b.fit.streetReference.views, [2905, 2895, 2904]);
  assert.equal(world.streetSurfaceAt(lawn[2], lawn[3]), SURFACE.ROUGH);
  assert.equal(features(b.id, 'porch')[0].stepAt, .415);
  assert.equal(features(b.id, 'door')[0].u, .416);

  const neighbour = building(783041426);
  assert.ok(neighbour.entryWalk && neighbour.driveway);
  assert.equal(neighbour.driveway.material, 'gravel');
});

test('upper windows sit over a single garage, with the photographed split ridge and entry wing', () => {
  for (const id of [681924202, 1037498065, 418691134]) {
    const b = building(id);
    const [upper, lower] = b.fit.parts;
    assert.equal(upper.type, id === 418691134 ? 'hip' : 'gable');
    assert.equal(upper.datum, b.roofParts[0].datum);
    assert.ok(upper.eave - lower.eave > 1.4);
    assert.ok(Math.abs(upper.ridgeDir - lower.ridgeDir - Math.PI / 2) < .001);
    const [bay] = features(id, 'garage-door');
    const windows = features(id, 'window').filter(f => f.face === 'front' && f.y > bay.h);
    assert.equal(windows.length, 2);
    assert.ok(windows[0].u < bay.u && windows[1].u > bay.u);
    assert.ok(features(id, 'door')[0].u > .5);
  }
  assert.equal(features(662495122, 'garage-door').length, 1);
  assert.equal(features(22534502, 'porch')[0].ramp.side, 'right');
  assert.equal(building(783041426).style.roofMaterial, 'metal');
  assert.equal(features(527532821, 'porch')[0].roof, 'gable');
  assert.equal(features(710546434, 'porch')[0].roof, 'none');
});

test('east residential meshes stay inside both geometry budgets without clipping or missing materials', () => {
  const ground = (x, z) => world.heightAt(x, z);
  for (const id of eastSideIds) for (const lod of ['near', 'far']) {
    const mesh = new GeoBuffer();
    const result = buildBuilding(mesh, building(id), { lod, ground, yardWorld: world });
    assert.deepEqual(result.warnings, [], String(id));
    for (const key of ['pos', 'nrm', 'col', 'uv', 'mat']) assert.ok(mesh[key].every(Number.isFinite), id + ' ' + key);
    assert.ok(mesh.idx.every(i => i >= 0 && i < mesh.mat.length));
    assert.ok(result.triangles > 0 && result.triangles <= (lod === 'near' ? 1500 : 60), id + ' ' + lod);
  }
});

test('the new crowns occur once on grass clear of the buildings and road', async () => {
  const { SURFACE } = await import('../../public/golf/js/config.js');
  const trees = eastSideIds.flatMap(id => eastSideTrees(building(id)));
  assert.equal(trees.length, 27);
  for (const [x, z, height, radius] of trees) {
    const label = [x, z].join(',');
    const hits = world.treesNear(x, z, 1);
    if (!height) { // ruled out by the photos; the row only keeps later trees' ids
      assert.equal(hits.length, 0, label);
      continue;
    }
    assert.equal(world.streetSurfaceAt(x, z), SURFACE.ROUGH, label);
    assert.ok(!world.buildingAt(x, z), label);
    assert.equal(hits.length, 1, label);
    assert.ok(Math.abs(world.trees[5 * hits[0] + 2] - height) < .01, label);
    assert.ok(Math.abs(world.trees[5 * hits[0] + 3] - radius) < .01, label);
  }
});

test('driveways reach the road and open decks clear the sloping front yards', async () => {
  const { SURFACE } = await import('../../public/golf/js/config.js');
  for (const id of eastSideIds) {
    const drive = building(id).driveway;
    if (!drive) continue;
    const [[x, z], [a, c]] = drive.path;
    const scale = .5 / Math.hypot(x - a, z - c);
    assert.equal(world.streetSurfaceAt(x + (x - a) * scale, z + (z - c) * scale), SURFACE.ROAD, String(id));
  }
  for (const id of [710546434, 22534502, 528015455]) {
    const b = building(id);
    const grade = Math.max(...b.poly.map(([x, z]) => world.heightAt(x, z)));
    assert.ok(b.fit.floor >= grade + .25 && b.fit.floor <= grade + b.fit.foundation.height, String(id));
  }
});

test('Third Street has one gambrel, a metal shop and a separate single-bay shed on the land mask', async () => {
  const { SURFACE } = await import('../../public/golf/js/config.js');
  const green = building(953732225);
  assert.deepEqual(green.fit.parts[0].gambrelBreak, [.43, .71]);
  assert.equal(green.fit.parts[0].type, 'gambrel');
  assert.equal(features(green.id, 'window').filter(f => f.gable).length, 2);
  assert.equal(building(1053647822).style.wall, 'metal');
  const b = world.buildingAt(1262.9, 2148.16);
  assert.equal(b?.id, 810002975);
  assert.equal(world.surfaceAt(1262.9, 2148.16), SURFACE.BUILDING);
  assert.equal(features(b.id, 'garage-door').length, 1);
  assert.deepEqual(b.fit.streetReference.views, [2975, 2977]);
  assert.ok(!world.buildingAt(1262.9, 2144.2));
  for (const lod of ['near', 'far']) {
    const mesh = new GeoBuffer();
    const result = buildBuilding(mesh, b, { lod, ground: (x, z) => world.heightAt(x, z), yardWorld: world });
    assert.deepEqual(result.warnings, []);
    assert.ok(mesh.pos.every(Number.isFinite));
  }
});
