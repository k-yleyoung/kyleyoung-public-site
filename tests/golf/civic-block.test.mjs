import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './three-register.mjs';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { worldEnv, newAvatar, avatarStep } from '../../public/golf/js/avatar.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { civicSteps, withCivicBlock, addCivicParking } from '../../public/golf/js/civic-block.js';
import { newVehicle, vehicleStep, parkedVehicleKind } from '../../public/golf/js/vehicle.js';
import { buildStreetItems } from '../../public/golf/js/streetkit.js';
import { GeoBuffer, MAT, buildBuilding, buildSigns } from '../../public/golf/js/houses.js';
const root = new URL('../../public/golf/data2/', import.meta.url);
const w = await loadCityWorld(root.href, null, async (url) => new Response(readFileSync(new URL(url))));
const sites = w.course.buildings.filter((b) => b.civicBlock);
const site = (key) => sites.find((b) => b.civicBlock.key === key);
const env = worldEnv(w);
function model(b, lod = 'near') {
  const buf = new GeoBuffer();
  const result = buildBuilding(buf, b, { ground: w.heightAt.bind(w), lod });
  for (const attr of [buf.pos, buf.uv, buf.nrm, buf.col, buf.mat, result.bounds])
    assert.ok(attr.every(Number.isFinite), b.id);
  assert.ok(buf.idx.every((i) => i >= 0 && i < buf.mat.length));
  assert.equal(result.triangles, buf.triangles);
  return { buf, ...result };
}

test('Washington and Webster have twelve fitted civic and storefront elevations at two detail levels', () => {
  assert.equal(sites.length, 12);
  assert.equal(site('hall').kind, 'civic');
  let near = 0,
    far = 0;
  for (const b of sites) {
    const a = model(b),
      d = model(b, 'far');
    assert.ok(a.triangles > d.triangles && a.buf.mat.includes(MAT.GLASS), b.civicBlock.key);
    assert.equal(d.signs.length, 0);
    assert.ok(a.signs.length > 0, b.civicBlock.key);
    assert.ok(a.signs.every((s) => s.corners.flat().every(Number.isFinite)));
    near += a.triangles;
    far += d.triangles;
  }
  assert.ok(near < 21000 && far < 450);
  const hall = model(site('hall'));
  assert.ok(hall.buf.mat.includes(MAT.FLAG));
  assert.ok(hall.signs.some((s) => s.text === '715'));
  assert.ok(hall.signs.some((s) => s.text === 'CHILLICOTHE CITY HALL'));
  assert.equal(withCivicBlock(w.course), w.course);
});
test('the player can walk up the City Hall steps, stop at the door and return to sidewalk grade', () => {
  const { z, x, count, rise } = civicSteps;
  const a = newAvatar([x - 5.2, z], Math.PI / 2, env);
  const sidewalk = a.y;
  for (let i = 0; i < 150; i++) avatarStep(a, { move: [1, 0] }, env, 1 / 60);
  assert.ok(a.x > x - 1.14 && a.x < x);
  assert.ok(Math.abs(a.y - model(site('hall')).floor - count * rise) < 0.05);
  assert.ok(a.onGround && !a.sliding && !a.stuck);
  assert.ok(a.y - sidewalk > 1.3);
  for (let i = 0; i < 96; i++) avatarStep(a, { move: [-1, 0] }, env, 1 / 60);
  assert.ok(a.x < x - 4.2);
  assert.ok(Math.abs(a.y - w.heightAt(a.x, a.z)) < 0.05);
});
test('the donut shop keeps a continuous passable court on the old footprint', () => {
  for (const [x, z] of [
    [103, 1618],
    [115, 1617],
    [121, 1622],
  ]) {
    assert.equal(w.buildingAt(x, z).id, site('donut').id);
    assert.equal(w.surfaceAt(x, z), SURFACE.BUILDING);
  }
  for (let z = 1611; z < 1635; z += 0.5) {
    assert.equal(w.buildingAt(127, z), null);
    assert.equal(w.streetSurfaceAt(127, z), SURFACE.PATH);
    assert.equal(env.blocked(127, z, 0.44, w.heightAt(127, z)), false);
  }
  assert.equal(w.buildingAt(114, 1631), null);
  assert.equal(w.streetSurfaceAt(114, 1631), SURFACE.PATH);
});
test('additional parking preserves existing indices and cars start clear of obstacles', () => {
  const cars = w.course.civicParking,
    prev = w.course.parked;
  assert.equal(cars.length, 8);
  addCivicParking(w.course);
  assert.equal(w.course.parked, prev);
  assert.deepEqual(prev.slice(-8), cars);
  for (const [x, z, yaw, k] of cars) {
    assert.equal(w.streetSurfaceAt(x, z), SURFACE.PATH);
    const v = newVehicle(parkedVehicleKind(k), [x, z], yaw);
    assert.deepEqual(vehicleStep(v, {}, w, 1 / 60).hits, []);
    assert.ok(Math.hypot(x - v.x, z - v.z) < 0.001);
  }
});
test('four painted walls share the sign atlas without clipping small shop signs', () => {
  const signs = sites.flatMap((b) => model(b).signs);
  const murals = signs.filter((s) => s.mural);
  assert.equal(murals.length, 4);
  const gradient = { addColorStop() {} };
  const ctx = new Proxy(
    { measureText: (t) => ({ width: t.length * 12 }), createLinearGradient: () => gradient },
    { get: (target, k) => target[k] ?? (() => {}) },
  );
  const mesh = buildSigns(signs, (width, height) => ({ width, height, getContext: () => ctx }));
  const { height, width } = mesh.material.map.image;
  assert.ok(width <= 1024 && height <= 2048);
  const uv = mesh.geometry.getAttribute('uv');
  assert.equal(uv.count, signs.length * 4);
  for (let i = 0; i < signs.length; i++) {
    const size = (uv.getY(i * 4 + 2) - uv.getY(i * 4)) * height;
    assert.ok(size > (signs[i].mural ? 225 : 22));
  }
  mesh.geometry.dispose();
  mesh.material.map.dispose();
  mesh.material.dispose();
});

test('twenty bay markings remain visible above surveyed asphalt and concrete on sloping lots', () => {
  const lines = w.course.surveyedStreetProps.filter(
    (it) => it.type === 'parking-paint' && !it.kerb && it.x > 98 && it.x < 180 && it.z > 1580 && it.z < 1642,
  );
  assert.equal(lines.length, 20);
  for (const line of lines) {
    const buf = new GeoBuffer();
    buildStreetItems(buf, w, [line]);
    const surface = line.z > 1620 && line.z < 1631 ? 0.089 : 0.064;
    assert.ok(buf.triangles && buf.mat.every((m) => m === MAT.PARKING_PAINT));
    for (let i = 0; i < buf.pos.length; i += 3) {
      const above = buf.pos[i + 1] - w.heightAt(buf.pos[i], buf.pos[i + 2]) - surface;
      assert.ok(above > 0.01 && above < 0.04, String(above));
    }
  }
});
