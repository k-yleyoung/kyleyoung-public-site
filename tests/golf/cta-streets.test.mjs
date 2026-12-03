import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './three-register.mjs';

const { SURFACE } = await import('../../public/golf/js/config.js');
const { GeoBuffer, MAT } = await import('../../public/golf/js/houses.js');
const { planStreets, buildStreetItems } = await import('../../public/golf/js/streetkit.js');
const { buildRoads } = await import('../../public/golf/js/roads.js');

function makeStreetWorld(pavedApron = true) {
  const quietStreet = { kind: 'residential', name: 'Street', width: 7, kerb: 'roll', sidewalk: 'left' };
  const roads = [
    { ...quietStreet, pts: [[0, 28], [0, 0]], a: 0, b: 1 },
    { ...quietStreet, pts: [[0, 0], [0, -28]], a: 1, b: 2 },
    { kind: 'service', width: 4.5, pts: [[0, 0], [12, 0]], a: 1, b: -1 },
  ];
  return {
    course: { junctions: [[0, 28], [0, 0], [0, -28]], roads, buildings: [] },
    buildingAt: () => null,
    heightAt: (x, z) => 220 + x * 0.03 + z * 0.015,
    surfaceAt(x, z) {
      if (Math.abs(x) < 3.5) return SURFACE.ROAD;
      if (pavedApron && x > 0 && x < 12 && Math.abs(z) < 2.3) return SURFACE.ROAD;
      if (Math.abs(x) > 3.7 && Math.abs(x) < 5.4 && Math.abs(z) > 10) return SURFACE.PATH;
      return SURFACE.ROUGH;
    },
  };
}

test('surveyed pavement and curb changes share the same boundary on a bend', () => {
  const world = makeStreetWorld(false);
  world.course.bounds = { minX: -40, maxX: 40, minZ: -40, maxZ: 40 };
  world.course.roads = [{
    kind: 'tertiary', width: 8, a: -1, b: -1, pts: [[0, 28], [0, 0], [5, -28]],
    surface: 'concrete', kerb: 'roll', markings: 'none',
    surfaceChanges: [{ at: 1, surface: 'asphalt', kerb: 'none' }],
  }];
  const { group } = buildRoads(world, {});
  const { position, aStyle } = group.children[0].geometry.attributes;
  const seams = [[], []];
  for (let i = 0; i < position.count; i++) {
    assert.equal(aStyle.getX(i), 3);
    const x = position.getX(i);
    const z = position.getZ(i);
    // The shared seam is perpendicular to the tangent between the adjacent control points.
    if (Math.abs(5 * x - 56 * z) < 0.0001) seams[aStyle.getZ(i)].push([x, position.getY(i), z]);
  }
  assert.equal(seams[0].length, 5);
  assert.deepEqual(seams[0], seams[1]);

  const kerbs = planStreets(world, () => 'tile').get('tile').filter(item => item.type === 'kerb');
  assert.ok(kerbs.length > 0);
  assert.ok(kerbs.every(item => item.roll && item.a[1] >= 0 && item.b[1] >= 0));
});

test('sidewalk slabs follow the recorded street side and stop when the path surface ends', () => {
  const world = makeStreetWorld();
  const walks = planStreets(world, () => 'tile').get('tile').filter(item => item.type === 'sidewalk');
  assert.ok(walks.length > 10);
  assert.ok(walks.every(item => item.x < -4.5 && Math.abs(item.z) > 10));
  const buffer = new GeoBuffer();
  buildStreetItems(buffer, world, walks);
  assert.equal(buffer.triangles, 2 * walks.length);
  assert.ok(buffer.nrm.every(Number.isFinite));
  assert.ok(buffer.nrm.filter((_, i) => i % 3 === 1).every(y => y > 0.98));
});

test('a measured sidewalk replaces only its own verge and interval', () => {
  const world = makeStreetWorld();
  const road = world.course.roads[0];
  road.id = 17;
  road.sidewalk = 'both';
  world.course.frontagePavement = [{
    kind: 'sidewalk', road: 17,
    sections: [[[-7, 15], [-6, 15]], [[-7, 19], [-6, 19]], [[-7, 24], [-6, 24]]],
  }];
  const items = planStreets(world, () => 'tile').get('tile');
  const fallback = items.filter(i => i.type === 'sidewalk');
  const measured = items.filter(i => i.type === 'pavement');
  assert.equal(measured.length, 2);
  const endSlab = new GeoBuffer();
  buildStreetItems(endSlab, world, [measured[1]]);
  const along = endSlab.uv.filter((v, i) => i % 2 === 1);
  assert.ok(endSlab.mat.every(m => m === MAT.WALK_SLAB));
  assert.equal(Math.min(...along), 4);
  assert.equal(Math.max(...along), 9);
  assert.ok(fallback.some(i => i.x > 0 && i.z > 15 && i.z < 24));
  assert.ok(fallback.some(i => i.x < 0 && i.z > 24));
  assert.ok(fallback.every(i => i.x > 0 || i.z < 15 || i.z > 24));
});

test('a service driveway opens one curb while the opposite curb continues across the street join', () => {
  const world = makeStreetWorld();
  const near = planStreets(world, () => 'tile').get('tile')
    .filter(item => item.type === 'kerb' && Math.abs(item.z) < 3);
  assert.equal(near.length, 2);
  for (const item of near) assert.deepEqual(item.sides, [-1]);
});

test('a mapped service spur without a paved apron keeps both curbs', () => {
  const near = planStreets(makeStreetWorld(false), () => 'tile').get('tile')
    .filter(item => item.type === 'kerb' && Math.abs(item.z) < 3);
  assert.equal(near.length, 2);
  assert.ok(near.every(item => item.sides.length === 2));
});

test('a sidewalk narrows at an encroaching road cell and subdivides over an uneven grade', () => {
  const world = makeStreetWorld();
  const baseSurface = world.surfaceAt;
  world.surfaceAt = (x, z) => x < -5.1 && z > 10 ? SURFACE.ROAD : baseSurface(x, z);
  const walks = planStreets(world, () => 'tile').get('tile').filter(item => item.type === 'sidewalk');
  assert.ok(walks.some(item => item.z > 10 && item.width < 1.4));
  assert.ok(walks.flatMap(item => item.corners).every(([x, z]) => world.surfaceAt(x, z) !== SURFACE.ROAD));

  const slope = { heightAt: (x, z) => 220 + 0.2 * (1 - Math.abs(x + 0.5) * 2) * (1 - Math.abs(z + 0.5) * 2) };
  const buffer = new GeoBuffer();
  buildStreetItems(buffer, slope, [{ type: 'sidewalk', width: 1, length: 1, corners: [[-1, 0], [0, 0], [0, -1], [-1, -1]] }]);
  assert.equal(buffer.triangles, 8);
  assert.ok(buffer.pos.some((y, i) => i % 3 === 1 && y > 220.1));
});

test('surveyed parking lines stay thirteen centimetres wide and follow grade between their measured endpoints', () => {
  const world = makeStreetWorld();
  world.course.parkingMarkings = [{ osm: 1, lines: [[12, 14, 16, 17]] }];
  const paint = planStreets(world, () => 'tile').get('tile').filter(it => it.type === 'parking-paint');
  assert.equal(paint.length, 1);
  assert.deepEqual([paint[0].x, paint[0].z], [14, 15.5]);
  const buffer = new GeoBuffer();
  buildStreetItems(buffer, world, paint);
  assert.ok(buffer.triangles >= 10);
  assert.ok(buffer.mat.every(m => m === MAT.PARKING_PAINT));
  for (let i = 0; i < buffer.pos.length; i += 3) {
    const [x, y, z] = buffer.pos.slice(i, i + 3);
    assert.ok(Math.abs(y - world.heightAt(x, z) - 0.046) < 0.00002);
    assert.ok(Math.abs(Math.abs((x - 12) * 0.6 - (z - 14) * 0.8) - 0.067) < 0.00002);
  }
});

test('the Lower Fair inlet breaks only the west curb and the four returns taper into the driveways', async () => {
  const { loadWorld } = await import('../../public/golf/js/world.js');
  const data = new URL('../../public/golf/data2/', import.meta.url);
  const world = await loadWorld(data.href, null, async url => new Response(await readFile(new URL(url))));
  const items = planStreets(world, (x, z) => x > -335 && x < -308 && z > 613 && z < 658 ? 'fair' : null).get('fair');
  const returns = items.filter(item => item.type === 'kerb-return');
  const inlet = items.filter(item => item.type === 'storm-inlet');
  assert.equal(returns.filter(({ taper }) => taper[0] === 1).length, 4);
  assert.equal(returns.filter(({ taper }) => taper[1] === 0).length, 4);
  assert.equal(inlet.length, 1);
  assert.ok(returns.every(({ taper }) => taper[0] > taper[1]));

  const covers = (side, z) => items.some(item => item.type === 'kerb' && (item.sides ?? [-1, 1]).includes(side)
    && (item.a[1] - z) * (item.b[1] - z) < 0);
  assert.equal(covers(-1, 641.9), false);
  assert.equal(covers(-1, 640.7), true);
  assert.equal(covers(-1, 643.3), true);
  assert.equal(covers(1, 641.9), true);

  const mesh = new GeoBuffer();
  buildStreetItems(mesh, world, [...returns, ...inlet]);
  assert.ok(mesh.pos.every(Number.isFinite));
  assert.ok(mesh.mat.includes(MAT.CONCRETE) && mesh.mat.includes(MAT.METAL));
});
