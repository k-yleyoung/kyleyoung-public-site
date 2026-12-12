import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { GeoBuffer, buildBuilding } from '../../public/golf/js/houses.js';
import { broadwayPhotoFit, broadwayPhotoIds } from '../../public/golf/js/broadway-photo-homes.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(data.href, null, async url => new Response(await readFile(new URL(url))));
const raw = new Map(world.course.buildings.map(b => [b.id, b]));
const ground = world.heightAt.bind(world);
const allowed = new Set([614297, 347591014, 646869463, 402052786, 434577675, 479770713, 585058679, 900620413,
  217299855, 984347466, 719388478, 1018454096, 765307680, 850609996, 423268321, 249774141, 580910100, 404797611]);
const bare = id => { const b = raw.get(id); return { ...b, fit: undefined }; };
const fitted = new Map(broadwayPhotoIds.map(id => [id, broadwayPhotoFit(bare(id))]));
const features = (id, kind) => fitted.get(id).fit.features.filter(f => f.kind === kind);

test('Broadway set uses only listed ids, applies once and keeps measured outlines', () => {
  assert.ok(broadwayPhotoIds.length >= 9);
  assert.equal(new Set(broadwayPhotoIds).size, broadwayPhotoIds.length);
  for (const id of broadwayPhotoIds) {
    assert.ok(allowed.has(id), String(id));
    const src = bare(id), b = fitted.get(id);
    assert.notEqual(b, src, String(id));
    const ref = b.fit.streetReference;
    assert.ok(ref.views.length && ref.views.every(Number.isInteger));
    assert.ok(b.poly.some(([x, z]) => Math.hypot(x - ref.camera[0], z - ref.camera[1]) < 39), String(id));
    assert.equal(b.poly, src.poly);
    assert.equal(b.roofParts, src.roofParts);
    assert.equal(b.front, src.front);
    assert.equal(broadwayPhotoFit(b), b);
    const moved = { ...src, poly: src.poly.map(([x, z]) => [x + 500, z]) };
    assert.equal(broadwayPhotoFit(moved), moved);
  }
  assert.equal(broadwayPhotoFit({ id: 1, kind: 'house' }).id, 1);
});

test('frontage details follow the street views', () => {
  assert.equal(features(984347466, 'garage-door').length, 1);
  assert.equal(features(585058679, 'garage-door').length, 1);
  assert.equal(features(217299855, 'porch')[0].skirt, 'lattice');
  assert.equal(features(434577675, 'porch')[0].roof, 'gable');
  assert.ok(features(900620413, 'porch')[0].postBase.material === 'brick');
  assert.equal(fitted.get(434577675).style.roofMaterial, 'metal');
  assert.equal(fitted.get(479770713).style.roofMaterial, 'metal');
  assert.equal(fitted.get(719388478).fit.streetReference.street, 'West Polk Street');
  for (const id of [402052786, 984347466, 585058679, 850609996]) assert.ok(fitted.get(id).driveway.path.length >= 3);
});

test('near and far meshes are finite, warning free and within budget', () => {
  for (const id of broadwayPhotoIds) for (const lod of ['near', 'far']) {
    const buffer = new GeoBuffer();
    const r = buildBuilding(buffer, fitted.get(id), { lod, ground, yardWorld: world });
    assert.deepEqual(r.warnings, [], id + ' ' + lod);
    for (const array of [buffer.pos, buffer.nrm, buffer.col, buffer.uv, buffer.mat])
      assert.ok(array.every(Number.isFinite), id + ' ' + lod);
    assert.ok(buffer.mat.every(m => m !== undefined));
    assert.ok(r.triangles > 0 && r.triangles <= (lod === 'near' ? 1500 : 60), id + ' ' + r.triangles);
  }
});
