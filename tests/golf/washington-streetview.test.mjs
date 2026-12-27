import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import './three-register.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { GeoBuffer, buildBuilding, MAT } from '../../public/golf/js/houses.js';
import { collisionBuildings } from '../../public/golf/js/simpson-pavilions.js';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';
import { washingtonSite } from '../../public/golf/js/washington-district.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld(data.href, null, async (url) => new Response(readFileSync(new URL(url))));
const buildings = w.course.buildings;
const south = buildings.filter((b) => b.washingtonSouth);
function mesh(b, lod = 'near') {
  const buf = new GeoBuffer();
  const result = buildBuilding(buf, b, { ground: w.heightAt.bind(w), lod });
  for (const attr of [buf.pos, buf.nrm, buf.col, buf.uv]) assert.ok(attr.every(Number.isFinite), b.id);
  assert.ok(buf.idx.every((i) => i >= 0 && i < buf.mat.length));
  assert.ok(result.bounds.every(Number.isFinite));
  assert.equal(result.triangles, buf.triangles);
  return { ...result, buf };
}

test('Washington photo elevations follow the west edges, including both dated parapets', () => {
  const row = buildings.filter((b) => washingtonSite(b)?.front);
  assert.equal(row.length, 18);
  const photos = new Map(row.map((b) => [b.id, mesh(b)]));
  for (const [id, text] of [
    [40772028, '1893'],
    [634797243, '1888'],
    [903212549, 'LAMBERT'],
    [352523547, 'CHILLICOTHE STATE BANK'],
    [353727776, 'HARTMAN'],
  ]) {
    const elevation = photos.get(id);
    const sign = elevation.signs.find((s) => s.text === text);
    assert.ok(sign, text);
    assert.ok(sign.corners.every(([x, y, z]) => x > 131.65 && x < 135 && y > elevation.floor && z > 1650 && z < 1820));
    assert.ok(sign.corners[0][2] > sign.corners[1][2], text);
  }
  const arch = photos.get(634797243);
  assert.ok(arch.ridge > 11.5 && arch.ridge < 12);
  assert.ok(arch.buf.mat.includes(MAT.STONE));
  assert.ok(photos.get(903212549).ridge > 14);
  // Parapets measured on pictures 4541 and 4542, against the LiDAR peaks of 10.52, 11.21 and 15.56 m.
  for (const [id, low, high] of [
    [903212549, 15.4, 15.7],
    [309186818, 10.2, 10.6],
    [627900820, 10.2, 10.6],
    [353727776, 11, 11.4],
  ]) {
    const { ridge } = photos.get(id);
    assert.ok(ridge > low && ridge < high, id + ' parapet ' + ridge);
  }
  for (const [id, text] of [
    [903212549, 'SIGNS'],
    [903212549, 'Constitution - Tribune'],
    [627900820, 'CAFE'],
    [309186818, 'Friends'],
    [191275640, 'CLOTHING'],
    [47505043, 'Family Affair'],
    [571892918, 'LAUHOFF'],
    [353727776, 'HORSMAN LAW LLC'],
  ])
    assert.ok(photos.get(id).signs.some((s) => s.text === text), text);
});

test('courthouse sidewalk trees stay on the west walk, clear of lamps and buildings', () => {
  const lamps = w.course.surveyedStreetProps.filter((p) => p.type === 'light');
  for (const [x, z] of [
    [136.84, 1660.1],
    // Photo 4541 puts these two at the seams between the shopfronts, 3 and 9 m north of where they first stood.
    [136.3, 1682.6],
    [136.3, 1695.3],
  ]) {
    assert.equal(w.treesNear(x, z, 0.2).length, 1);
    assert.equal(w.streetSurfaceAt(x, z), SURFACE.PATH);
    assert.equal(w.buildingAt(x, z), null);
    assert.ok(lamps.every((p) => Math.hypot(x - p.x, z - p.z) > 2.5));
  }
});

test('south Washington keeps the two homes, service court and five rows of metal storage distinct', () => {
  // The old filling station by the canopy (426380081, the 'garage' plan) is
  // photo-fitted from 1332, 1331, 1337 and 1339 and leaves this renderer.
  assert.equal(south.length, 8);
  assert.ok(!south.some((b) => b.id === 426380081));
  assert.ok(buildings.find((b) => b.id === 426380081).fit.streetReference);
  assert.equal(south.filter((b) => b.kind === 'house').length, 2);
  assert.equal(south.filter((b) => b.kind === 'industrial').length, 5);
  let bays = 0;
  for (const b of south) {
    const near = mesh(b),
      far = mesh(b, 'far');
    assert.ok(near.triangles > far.triangles && far.triangles < 600, b.id);
    assert.equal(far.signs.length, 0);
    assert.ok(b.washingtonSouth.views.length >= 2);
    if (b.kind === 'house') assert.ok(near.buf.mat.includes(MAT.SHINGLE));
    if (b.washingtonSouth.z > 2400) {
      assert.ok(near.buf.mat.includes(MAT.METALROOF));
      assert.ok(near.buf.mat.includes(MAT.ROLL_UP));
      bays += near.buf.mat.filter((m) => m === MAT.ROLL_UP).length / 4;
    }
  }
  assert.ok(bays >= 25);
});

test('the forecourt is passable between two solid posts and the storage drives remain clear', () => {
  const canopy = south.find((b) => b.pumpCanopy);
  const solids = collisionBuildings([canopy]);
  assert.equal(solids.length, 2);
  assert.equal(w.buildingAt(125.23, 2048, true).id, canopy.id);
  for (const [x, z] of [
    [125.23, 2048],
    [131, 2048],
    [133, 2438],
    [115, 2438],
    [129, 2459],
  ]) {
    assert.equal(w.buildingAt(x, z), null);
    assert.equal(w.streetSurfaceAt(x, z), SURFACE.PATH);
    assert.ok(solids.every((o) => !pointInPolygon(x, z, o.poly)));
    assert.equal(w.treesNear(x, z, 1.2).length, 0);
  }
  for (const z of [2044.46, 2051.57]) assert.ok(solids.some((o) => pointInPolygon(125.23, z, o.poly)));
});
