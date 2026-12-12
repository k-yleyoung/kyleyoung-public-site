import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import { SURFACE } from '../../public/golf/js/config.js';
import { GeoBuffer, MAT, buildBuilding } from '../../public/golf/js/houses.js';
import { collisionBuildings } from '../../public/golf/js/simpson-pavilions.js';
import { washingtonSite, WASHINGTON_SURVEY } from '../../public/golf/js/washington-district.js';
import { loadCityWorld, pointInPolygon } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld('/d/', null, async (path) => new Response(await readFile(new URL(path.slice(3), data))));
const ground = world.heightAt.bind(world);
const sites = world.course.buildings.filter(washingtonSite);
const building = (kind) => sites.find((b) => washingtonSite(b).kind === kind);
function mesh(b, lod = 'near') {
  const buf = new GeoBuffer();
  const result = buildBuilding(buf, b, { ground, lod });
  for (const key of ['pos', 'nrm', 'uv', 'col', 'mat']) assert.ok(buf[key].every(Number.isFinite), b.id + ' ' + key);
  assert.equal(buf.triangles, result.triangles);
  assert.ok(buf.idx.every((i) => i >= 0 && i < buf.mat.length));
  assert.ok(result.bounds.every(Number.isFinite));
  return { buf, ...result };
}

test('28 Washington shopfronts and eight site-specific exteriors retain both detail levels and real footprints', () => {
  assert.equal(sites.length, 36);
  let triangles = 0,
    far = 0;
  for (const b of sites) {
    const s = washingtonSite(b);
    const detail = mesh(b),
      silhouette = mesh(b, 'far');
    triangles += detail.triangles;
    far += silhouette.triangles;
    assert.ok(detail.signs.length && !silhouette.signs.length);
    assert.ok(detail.triangles > silhouette.triangles);
    assert.ok(
      silhouette.buf.nrm.some((v, i) => i % 3 === 1 && v > 0.8),
      'roof faces up ' + b.id,
    );
    if (s.kind === 'square') {
      assert.ok(detail.signs.some((sign) => sign.text === s.text));
      assert.ok(detail.buf.mat.includes(MAT.GLASS));
      assert.ok(Math.abs(detail.floor - ground(s.x, s.z)) < 0.1);
    }
    assert.ok(!washingtonSite({ ...b, venueKey: 'store' }));
    assert.ok(!washingtonSite({ ...b, poly: b.poly.map(([x, z]) => [x + 150, z]) }));
  }
  assert.equal(sites.filter((b) => washingtonSite(b).kind === 'square').length, 28);
  assert.ok(triangles < 38000 && far < 1500);
});

test('BP and MFA are open forecourts with collision only on their pump islands', () => {
  for (const [kind, x, z, count] of [
    ['bp', 127, 2221, 4],
    ['mfa', 122, 2269, 6],
  ]) {
    const b = building(kind),
      obstacles = collisionBuildings([b]);
    assert.equal(obstacles.length, count);
    assert.equal(world.buildingAt(x, z), null);
    assert.equal(world.buildingAt(x, z, true)?.id, b.id);
    assert.equal(world.surfaceAt(x, z), SURFACE.PATH);
    assert.ok(!obstacles.some((o) => pointInPolygon(x, z, o.poly)));
    assert.equal(world.treesNear(x, z, 5).length, 0);
    const { buf } = mesh(b);
    for (const { poly } of obstacles) {
      const [a, c] = [poly[0], poly[2]];
      assert.ok(
        buf.pos.some(
          (v, i) =>
            i % 3 === 0 &&
            v > a[0] &&
            v < c[0] &&
            buf.pos[i + 2] > a[1] &&
            buf.pos[i + 2] < c[1] &&
            buf.pos[i + 1] - ground(v, buf.pos[i + 2]) > 3,
        ),
      );
    }
  }
});

test('surveyed walks carry the street lamps and obsolete roof peaks no longer sprout trees', () => {
  const lamps = WASHINGTON_SURVEY.flatMap((item) => item.props?.filter((p) => p.type === 'light') ?? []);
  assert.equal(lamps.length, 10);
  for (const p of lamps) {
    assert.ok(world.course.surveyedStreetProps.includes(p));
    assert.equal(world.streetSurfaceAt(p.x, p.z), SURFACE.PATH);
    assert.equal(world.buildingAt(p.x, p.z), null);
  }
  for (const [x, z] of [
    [132.5, 1679.5],
    [131.5, 2219.5],
    [234.5, 2291.5],
    [134.5, 2298.5],
    [114.5, 2105.5],
  ]) {
    assert.equal(world.treesNear(x, z, 0.3).length, 0);
  }
});

test('photo-specific landmarks have distinct silhouettes, signs and entrances', () => {
  const fire = mesh(building('fire'));
  assert.ok(fire.signs.some((s) => s.text === 'FIRE DEPARTMENT'));
  assert.equal(fire.signs.filter((s) => /^\d$/.test(s.text)).length, 7);
  assert.equal(fire.buf.mat.filter((m) => m === MAT.SECTIONAL_GARAGE).length, 28);
  assert.ok(mesh(building('block')).buf.mat.includes(MAT.SHINGLE));
  for (const [kind, text] of [
    ['wash', 'HORNET EXPRESS'],
    ['heaven', '7th Heaven'],
    ['toro', 'EL TORO'],
    ['images', 'IMAGES'],
  ]) {
    assert.ok(mesh(building(kind)).signs.some((s) => s.text === text));
  }
});
