import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { fitWalnutRow } from '../../public/golf/js/walnut-row.js';
import { loadCityWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async (path) => new Response(await readFile(new URL(path.slice(3), data))));
const houses = world.course.buildings.filter((b) => b.walnutRow);
const byName = (name) => houses.find((b) => b.walnutRow.model === name);
function mesh(b, lod = 'near') {
  const buf = new GeoBuffer();
  const info = buildBuilding(buf, b, { ground: world.heightAt.bind(world), lod, yardWorld: world });
  assert.equal(buf.triangles, info.triangles);
  for (const key of ['pos', 'col', 'uv', 'nrm', 'mat']) assert.ok(buf[key].every(Number.isFinite), b.id + ' ' + key);
  assert.ok(buf.idx.every((i) => i >= 0 && i < buf.mat.length));
  assert.ok(buf.mat.includes(MAT.SHINGLE));
  assert.ok(buf.mat.includes(MAT.GLASS));
  assert.ok(info.bounds.every(Number.isFinite));
  return { buf, ...info };
}

test('the 400 block preserves the eight Walnut photographs and both LiDAR corrections', (t) => {
  assert.equal(houses.length, 8);
  let near = 0,
    far = 0;
  for (const b of houses) {
    const detail = mesh(b),
      silhouette = mesh(b, 'far');
    assert.equal(b.kind, 'house');
    assert.ok(detail.triangles > silhouette.triangles);
    near += detail.triangles;
    far += silhouette.triangles;
    assert.ok(!fitWalnutRow({ ...b, poly: b.poly.map(([x, z]) => [x + 32, z]) }));
    assert.ok(!fitWalnutRow({ ...b, fit: {} }));
    assert.ok(!fitWalnutRow({ ...b, venueKey: 'cafe' }));
  }
  for (const key of ['ramps', 'double']) assert.equal(byName(key).alignment, 'lidar');
  assert.ok(near < 10500 && far < 3000);
  t.diagnostic(near + ' near triangles and ' + far + ' far');
});

test('the gallery wraps around the south corner and garage doors belong only on the photographed elevations', () => {
  const house = byName('gallery');
  assert.equal(house.id, 772384786);
  assert.deepEqual([house.walnutRow.ref, house.walnutRow.reverse], [1148, 1151]);
  const gallery = mesh(house);
  // The photograph has two porch entrances. Never add the inferred single
  // entry path and front garage over these authored walks and steps.
  assert.equal(gallery.buf.mat.filter((m) => m === MAT.DOOR).length, 8);
  assert.ok(gallery.buf.mat.includes(MAT.PORCH_LAMP));
  for (const mat of [MAT.WALK_SLAB, MAT.DRIVE_SLAB]) assert.ok(!gallery.buf.mat.includes(mat));
  assert.ok(gallery.ridge > 10.6 && gallery.ridge < 11.3);
  const skirt = gallery.buf.mat.flatMap((m, i) =>
    m === MAT.LATTICE ? [[gallery.buf.pos[3 * i], gallery.buf.pos[3 * i + 2]]] : [],
  );
  assert.ok(skirt.some(([x, z]) => x < -34 && z < 1892));
  assert.ok(skirt.some(([x, z]) => x > -27 && z > 1903));
  for (const [model, count] of [
    ['ranch', 1],
    ['brick', 2],
    ['double', 2],
    ['yellow', 0],
    ['gallery', 0],
  ]) {
    assert.equal(mesh(byName(model)).buf.mat.filter((m) => m === MAT.SECTIONAL_GARAGE).length, 4 * count);
  }
});

test('the front walks and connecting drives are path surfaces with no trunk or wall in their center', () => {
  for (const [x, z] of [
    [-36.25, 1894.12],
    [-31.48, 1904.62],
    [-35.95, 1979.5],
    [-37.17, 1913],
    [-30.5, 1916],
    [-34, 1937.4],
    [-34, 1951.25],
    [-36, 1970],
    [-50.4, 1952],
    [-55, 1939],
    [-59, 1948],
    [-60, 2001],
  ]) {
    assert.equal(world.streetSurfaceAt(x, z), SURFACE.PATH, [x, z].join());
    assert.equal(world.buildingAt(x, z), null);
    assert.equal(world.treesNear(x, z, 0.65).length, 0);
  }
});
