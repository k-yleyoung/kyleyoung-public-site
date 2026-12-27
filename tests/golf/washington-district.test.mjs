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
  const washington = sites.filter((b) => !washingtonSite(b).cherry);
  assert.equal(washington.length, 36);
  let triangles = 0,
    far = 0;
  for (const b of washington) {
    const s = washingtonSite(b);
    const detail = mesh(b),
      silhouette = mesh(b, 'far');
    triangles += detail.triangles;
    far += silhouette.triangles;
    // The low brick shops and the porch house carry no lettering in the October 2025 photos.
    assert.ok((detail.signs.length || s.text === null) && !silhouette.signs.length);
    assert.ok(detail.triangles > silhouette.triangles);
    assert.ok(
      silhouette.buf.nrm.some((v, i) => i % 3 === 1 && v > 0.8),
      'roof faces up ' + b.id,
    );
    if (s.kind === 'square') {
      assert.ok(s.text === null ? !detail.signs.length : detail.signs.some((sign) => sign.text === s.text));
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
    // Two pumps under each canopy in the June 2026 photos (1303, 1345, 1302, 1307).
    ['bp', 128, 2221, 2],
    ['bpWest', 110.5, 2219.5, 2],
    ['mfa', 121.4, 2267.3, 2],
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
  assert.equal(lamps.length, 9); // 5850 shows none at (137.8, 1569)
  for (const row of lamps) {
    // Lamps stand behind the parking bays, not where the narrower street of the road map had its kerb (roadside-posts.js).
    const p = world.course.surveyedStreetProps.find((q) => q.type === 'light' && Math.hypot(q.x - row.x, q.z - row.z) < 3);
    assert.ok(p, `${row.x},${row.z}`);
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
  // 1352, 1356: raised letters by the door; the seven engine doors carry small lights and no numbers.
  assert.deepEqual(fire.signs.map((s) => s.text), ['FIRE', 'DEPARTMENT']);
  assert.equal(mesh(building('fire'), 'far').buf.mat.filter((m) => m === MAT.GARAGE).length, 28);
  assert.ok(mesh(building('block')).buf.mat.includes(MAT.SHINGLE));
  for (const [kind, text] of [
    ['wash', 'HORNET EXPRESS'],
    ['toro', 'EL TORO'],
    ['images', 'IMAGES'],
  ]) {
    assert.ok(mesh(building(kind)).signs.some((s) => s.text === text));
  }
});

test('the 700 block of Cherry follows its street photographs and leaves the footways and parking clear', () => {
  const cherry = sites.filter((b) => washingtonSite(b).cherry);
  assert.equal(cherry.length, 3);
  for (const b of cherry) {
    const near = mesh(b),
      far = mesh(b, 'far');
    assert.equal(b.kind, 'commercial');
    assert.ok(far.triangles < near.triangles && near.triangles < 2600);
    assert.equal(far.signs.length, 0);
    assert.ok(near.buf.mat.includes(MAT.GLASS));
    assert.ok(!washingtonSite({ ...b, poly: b.poly.map(([x, z]) => [x + 43, z]) }));
  }
  const laundry = mesh(building('cherry'));
  for (const text of ['CHERRY ST', 'LAUNDRY']) assert.ok(laundry.signs.some((s) => s.text === text));
  assert.ok(laundry.ridge > 7 && laundry.ridge < 7.7);
  const hall = mesh(building('temple'));
  const sign = hall.signs.find((s) => s.text === 'MASONIC TEMPLE');
  assert.ok(sign.corners.every(([x, , z]) => z > 1630 && x > 58 && x < 73));
  assert.ok(hall.buf.mat.includes(MAT.STONE));
  for (const [x, z] of [
    [40, 1586],
    [40, 1608],
    [56, 1614],
    [57.5, 1625.5],
  ]) {
    assert.equal(world.streetSurfaceAt(x, z), SURFACE.PATH);
    assert.equal(world.buildingAt(x, z), null);
    assert.equal(world.treesNear(x, z, 1).length, 0);
  }
});

test('Locust office glazing and offset service bay sit on the west wall above the apron', () => {
  const shop = world.course.buildings.find((b) => b.id === 451152013);
  const { buf } = mesh(shop);
  const stations = (mat) => buf.mat.flatMap((m, i) => (m === mat && buf.pos[i * 3] < 267 ? [buf.pos[i * 3 + 2]] : []));
  const glass = stations(MAT.GLASS),
    bay = stations(MAT.GARAGE);
  // Photos 1350 and 5886: one window of two panes, the light of the door beside it, and a smooth overhead door.
  assert.equal(glass.length, 8);
  assert.equal(bay.length, 4);
  assert.ok(Math.max(...glass) < Math.min(...bay));
  assert.equal(world.streetSurfaceAt(259, 2284), SURFACE.PATH);
});

test('Locust Queen Anne keeps the distinct lantern and round bay silhouettes and both street approaches', () => {
  const home = world.course.buildings.find((b) => b.id === 479031918);
  assert.equal(home.kind, 'house');
  assert.equal(home.roof, 'hip');
  const near = mesh(home),
    far = mesh(home, 'far');
  for (const { buf, floor, bounds } of [near, far]) {
    const tips = buf.pos.flatMap((x, i) =>
      i % 3 === 0 && x < 263 && buf.pos[i + 1] > floor + 11.35 ? [buf.pos[i + 2]] : [],
    );
    assert.ok(tips.some((z) => z > 2300 && z < 2302) && tips.some((z) => z > 2309 && z < 2311));
    assert.ok(Math.abs(bounds[4] - floor - home.ridge) < 0.02);
    assert.ok(buf.mat.includes(MAT.SHINGLE));
  }
  assert.ok(near.buf.mat.includes(MAT.LEAF) && !far.buf.mat.includes(MAT.LEAF));
  assert.ok(near.triangles < 6400 && far.triangles < 880);
  assert.equal(world.streetSurfaceAt(257, 2306), SURFACE.PATH);
  assert.equal(world.streetSurfaceAt(263, 2294), SURFACE.PATH);
  assert.equal(world.buildingAt(269, 2306).id, home.id);
  assert.equal(world.buildingAt(258, 2306), null);
});
