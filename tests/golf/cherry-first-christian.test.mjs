import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import './three-register.mjs';
import {
  buildCherryFirstChristianExterior, CHERRY_FIRST_CHRISTIAN_ID, CHERRY_FORECOURT_WING_ID,
  isCherryFirstChristian, withCherryFirstChristian,
} from '../../public/golf/js/cherry-first-christian.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { GeoBuffer, MAT } from '../../public/golf/js/houses.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { newVehicle, vehicleStep } from '../../public/golf/js/vehicle.js';
import { loadWorld, World } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async url => new Response(await readFile(new URL(url)));
const original = await loadWorld(data.href, null, fromMap, GREEN_HILLS, DOWNTOWN);
const fitted = withCherryFirstChristian(original.course);
const world = fitted === original.course ? original
  : new World(fitted, original.heights, original.surface, original.trees, original.surfaceInner);
const church = fitted.buildings.find(building => building.id === CHERRY_FIRST_CHRISTIAN_ID);
const wing = fitted.buildings.find(building => building.id === CHERRY_FORECOURT_WING_ID);

// Use the same GeoBuffer and materials as the native renderer. Identity
// coordinates let the tests inspect scene geometry without private helpers.
const worldFrame = { toLocal: (x, z) => [x, z] };
const geom = (building, detail) => {
  const buf = new GeoBuffer();
  const ground = (x, z) => original.heightAt(x, z);
  const grounds = building.poly.map(p => ground(...p));
  const floor = Math.min(...grounds) + .22;
  buildCherryFirstChristianExterior(buf, building, worldFrame, {
    base: floor - .82, floor, ground, detail, mat: MAT, colour: () => [.5, .5, .5],
  });
  return buf;
};

test('the church keeps its existing solid footprint while the measured forecourt wing is added once', () => {
  const initial = original.course.buildings.find(building => building.id === CHERRY_FIRST_CHRISTIAN_ID);
  assert.equal(church, initial);
  assert.equal(church.closed, true);
  assert.equal(wing.closed, true);
  assert.equal(fitted.buildings.indexOf(wing), fitted.buildings.indexOf(church) + 1);
  assert.equal(withCherryFirstChristian(fitted), fitted);
  assert.equal(isCherryFirstChristian({ ...church, poly: [] }), false);
  assert.equal(world.buildingAt(29, 1784)?.id, CHERRY_FIRST_CHRISTIAN_ID);
  assert.equal(world.buildingAt(23, 1801.5)?.id, CHERRY_FORECOURT_WING_ID);
  assert.equal(world.buildingAt(26.4, 1801.5), null, 'the projecting roof remains open below');
  assert.equal(world.streetSurfaceAt(29, 1794.3), SURFACE.PATH);
  assert.equal(world.streetSurfaceAt(42, 1802.4), SURFACE.ROUGH);
  const cherry = fitted.frontagePavement.filter(row => row.kind === 'sidewalk' && row.road === 18569507);
  assert.ok(cherry.some(row => row.sections.at(-1)[0][1] > 1811.8));
  assert.ok(cherry.some(row => row.sections[0][0][1] < 1776.3));
  assert.ok(cherry.every(row => !row.sections.some(([[x, z]]) => x > 43 && z > 1776.3 && z < 1811.8)));
  assert.equal(world.streetSurfaceAt(40.1, 1803), SURFACE.PATH);
  const car = newVehicle('car', [32, 1800.7], -Math.PI / 2);
  for (let i = 0; i < 480; i++) vehicleStep(car, { throttle: .31 }, world, 1 / 60);
  assert.ok(car.x > 25.8 && car.x < 30.1, 'the car approaches and stops at the new enclosed wall');
});

test('facade roof datum, three sash rows and 17 open steel treads remain within their surveyed bounds', () => {
  for (const detail of [true, false]) {
    const buf = geom(church, detail);
    assert.ok(buf.pos.every(Number.isFinite));
    assert.ok(buf.triangles > 600 && buf.triangles < 4000);
    const verts = Array.from({ length: buf.pos.length / 3 }, (_, i) => buf.pos.slice(i * 3, i * 3 + 3));
    assert.ok(verts.some(([, y]) => Math.abs(y - 252.64) < .015));
    assert.ok(verts.some(([, y]) => y > 255.8 && y < 256));
    for (const row of [241.17, 244.21, 247.44]) {
      assert.ok(verts.some(([, y, z], i) => buf.mat[i] === MAT.GLASS
        && Math.abs(y - row) < .1 && z > 1792.7), 'south glazing follows the registered height');
    }
    const treads = new Set();
    for (const [i, [x, y, z]] of verts.entries()) {
      if (buf.mat[i] === MAT.PLAIN && x > 28.6 && x < 31.24 && z > 1793.47 && z < 1794.75
        && y > 243.14 && y < 246.49) treads.add(y.toFixed(3));
    }
    assert.ok(treads.size >= (detail ? 17 : 9));
  }
  const wingBuf = geom(wing, true);
  assert.ok(wingBuf.mat.includes(MAT.GARAGE));
  assert.ok(wingBuf.mat.includes(MAT.SHINGLE));
});

test('false roof and utility returns are cleared without removing adjoining real cover', () => {
  const trees = new Set();
  for (let i = 0; i < world.trees.length; i += 5) trees.add(`${world.trees[i]},${world.trees[i + 1]}`);
  for (const xy of ['38.5,1786.5', '43.5,1803.5', '42.5,1797.5', '22.5,1800.5']) {
    assert.equal(trees.has(xy), false, xy);
  }
  assert.ok(trees.has('-19.5,1766.5'));
});
