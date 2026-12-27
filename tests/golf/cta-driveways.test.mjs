import assert from 'node:assert/strict';
import { test } from 'node:test';
import './three-register.mjs';
import { makeWorld } from './helpers.mjs';
import { SURFACE } from '../../public/golf/js/config.js';

const { planMeasuredDriveways, buildDrivewaySurface } = await import('../../public/golf/js/driveways.js');
const { GeoBuffer, MAT } = await import('../../public/golf/js/houses.js');

const setup = spec => ({
  course: { buildings: [{ id: 171, driveway: spec }] },
  buildingAt: () => null,
  surfaceAt: () => 0,
  heightAt: (x, z) => 237.4 + x * 0.26 + z * 0.11,
});

test('a surveyed entrance cuts the measured portion of the curb on its own side', () => {
  const world = setup({ path: [[3.5, 0], [7, 0], [11, 1]], widths: [4, 3.5, 4], material: 'concrete' });
  const kerb = { type: 'kerb', x: 0, z: 0, a: [0, 5], b: [0, -5], half: 3.5 };
  const streets = new Map([['front', [kerb]]]);
  planMeasuredDriveways(world, () => 'front', streets);
  const pieces = streets.get('front').filter(part => part.type === 'kerb');
  assert.equal(pieces.length, 3);
  const west = pieces.find(part => part.sides[0] === -1);
  assert.deepEqual({ a: west.a, b: west.b }, { a: kerb.a, b: kerb.b });
  const east = pieces.filter(part => part.sides[0] === 1);
  assert.ok(Math.abs(east[0].b[1] - 2.1) < 1e-9 && Math.abs(east[1].a[1] + 2.1) < 1e-9);
  assert.ok(streets.get('front').some(part => part.type === 'driveway' && part.id === 171));
});

test('an entrance measured at a wider pavement edge opens the modeled curb at its approach', () => {
  const world = setup({ path: [[5.7, 0], [9.7, 1], [13, 1.5]], widths: [4, 4, 4], material: 'concrete' });
  const streets = new Map([['front', [{ type: 'kerb', x: 0, z: 0, a: [0, 5], b: [0, -5], half: 3.5 }]]]);
  planMeasuredDriveways(world, () => 'front', streets);
  const east = streets.get('front').filter(part => part.type === 'kerb' && part.sides[0] === 1);
  assert.equal(east.length, 2);
  assert.ok(east[0].b[1] < 2.0 && east[1].a[1] < -2.0);
});

test('narrow measured entry walks follow grade and leave the curb intact', () => {
  const world = setup();
  world.heightAt = (x, z) => 237.4 + x * 0.06 + z * 0.05; // a steeper walk goes up in steps
  world.course.buildings[0].entryWalk = {
    path: [[3.5, 0], [5.5, 0], [6.6, 1.6]],
    widths: [1.15, 1.15, 1.25],
    material: 'concrete',
  };
  const kerb = { type: 'kerb', x: 0, z: 0, a: [0, 5], b: [0, -5], half: 3.5 };
  const streets = new Map([['front', [kerb]]]);
  planMeasuredDriveways(world, () => 'front', streets);
  const items = streets.get('front');
  assert.equal(items[0], kerb);
  assert.ok(items.slice(1).every(item => item.type === 'entry-walk' && item.id === 171));
  const buf = new GeoBuffer();
  for (const item of items.slice(1)) buildDrivewaySurface(buf, world, item);
  assert.ok(buf.triangles >= 8);
  assert.ok(buf.mat.every(m => m === MAT.WALK_SLAB));
  for (let i = 0; i < buf.pos.length; i += 3) {
    const [x, y, z] = buf.pos.slice(i, i + 3);
    assert.ok(Math.abs(y - world.heightAt(x, z) - 0.038) < 1e-9);
  }
});

test('driveway triangles follow terrain and an invalid geometry leaves the tile untouched', () => {
  const world = setup({ path: [[3.5, 0], [5, -0.6]], widths: [3.5, 3.2], material: 'asphalt' });
  const streets = new Map();
  planMeasuredDriveways(world, () => 'front', streets);
  const buf = new GeoBuffer();
  for (const piece of streets.get('front')) buildDrivewaySurface(buf, world, piece);
  assert.ok(buf.triangles >= 4);
  assert.ok(buf.mat.every(m => m === MAT.ASPHALT));
  for (let i = 0; i < buf.pos.length; i += 3) {
    const [x, y, z] = buf.pos.slice(i, i + 3);
    assert.ok(Math.abs(y - world.heightAt(x, z) - 0.038) < 1e-9);
    assert.ok(buf.nrm[i + 1] > 0.9);
  }
  const opaque = new Map([['other', []]]);
  planMeasuredDriveways(setup({ path: [[0, 0], [NaN, 0]], widths: [4, 4], material: 'asphalt' }), () => 'front', opaque);
  assert.deepEqual([...opaque.keys()], ['other']);
});

test('driveway branches and separate apartment walks agree with the driving surface', () => {
  const strip = z => ({ path: [[2, z], [10, z]], widths: [2, 2], material: 'concrete' });
  const building = { id: 171, kind: 'apartments', poly: [[12, -4], [15, -4], [15, 14], [12, 14]],
    driveway: { ...strip(0), branches: [strip(4)] }, entryWalks: [strip(8), strip(12)] };
  const world = makeWorld({ buildings: [building] });
  const streets = new Map();
  planMeasuredDriveways(world, () => 'block', streets);
  for (const [z, type] of [[0, 'driveway'], [4, 'driveway'], [8, 'entry-walk'], [12, 'entry-walk']]) {
    assert.equal(world.streetSurfaceAt(6, z), SURFACE.PATH);
    assert.ok(streets.get('block').some(item => item.type === type && item.a.z === z));
  }
  assert.equal(world.streetSurfaceAt(6, 6), SURFACE.ROUGH);
});

test('a plain drive is cut where the ground bends, once per run, and covers the same strip', () => {
  const spec = { path: [[0, 0], [30, 0], [38, 6]], widths: [4, 4, 4], material: 'concrete' };
  const draw = (heightAt, keyOf, plain = true) => {
    const world = { ...setup(plain ? spec : { ...spec, joints: { transverse: [] } }), heightAt }, streets = new Map(), faces = [];
    planMeasuredDriveways(world, keyOf, streets);
    // Whatever order the pieces of the tiles are drawn in.
    for (const items of [...streets.values()].reverse()) for (const item of items.slice().reverse()) buildDrivewaySurface({ face: (points, colour, mat, uv) => faces.push({ points, uv }) }, world, item);
    const area = faces.reduce((sum, { points: p }) => sum + Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[2] - b[0] * a[2]; }, 0)) / 2, 0);
    return { faces, area, heightAt };
  };
  const slope = (x, z) => 200 + x * 0.05 + z * 0.02, bump = (x, z) => slope(x, z) + 0.5 * Math.exp(-(((x - 15) / 3) ** 2));
  const metres = draw(slope, () => 'a', false), even = draw(slope, () => 'a'), tiles = draw(slope, (x) => x < 13 ? 'a' : 'b'), bumpy = draw(bump, () => 'a');
  assert.ok(metres.faces.length > 160 && even.faces.length < 24, `${metres.faces.length} faces, now ${even.faces.length}`);
  for (const { area } of [even, tiles, bumpy]) assert.ok(Math.abs(area - metres.area) < 0.01 * metres.area, `${area} of ${metres.area} square metres`);
  assert.ok(bumpy.faces.length > even.faces.length, 'the bump gets its own edges');
  for (const { faces, heightAt } of [even, tiles, bumpy]) for (const { points: p, uv } of faces) {
    for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) for (const [u, v] of [[1 / 3, 1 / 3], [0.5, 0], [0.5, 0.5], [0, 0.5], [0.1, 0.8]]) {
      const [x, y, z] = [0, 1, 2].map(c => p[i][c] + u * (p[j][c] - p[i][c]) + v * (p[k][c] - p[i][c]));
      assert.ok(Math.abs(y - heightAt(x, z) - 0.038) < 0.021, `${y - heightAt(x, z)} above the ground at ${x}, ${z}`);
      // On the straight part the slab pattern stays where it was: metres along, and -1 to 1 across.
      if (Math.max(...p.map(q => q[0])) < 29) {
        assert.ok(Math.abs(uv[i][1] + u * (uv[j][1] - uv[i][1]) + v * (uv[k][1] - uv[i][1]) - x) < 1e-6);
        assert.ok(Math.abs(Math.abs(uv[i][0] + u * (uv[j][0] - uv[i][0]) + v * (uv[k][0] - uv[i][0])) - Math.abs(z) / 2) < 1e-6);
      }
    }
  }
});
