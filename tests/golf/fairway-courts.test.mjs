import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import './three-register.mjs';

const { loadWorld } = await import('../../public/golf/js/world.js');
const { BallSim } = await import('../../public/golf/js/physics.js');
const { SURFACE } = await import('../../public/golf/js/config.js');
const { planStreets } = await import('../../public/golf/js/streetkit.js');
const { GeoBuffer, buildBuilding, MAT } = await import('../../public/golf/js/houses.js');
const data = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadWorld(data.href, null, async url => new Response(await readFile(new URL(url))));

test('the course-side home has an open courtyard with concrete and inward wall collisions', () => {
  const x = -277, z = -236.5;
  const house = world.course.buildings.find(b => b.id === 281);
  const slab = world.heightAt(x, z);
  assert.equal(world.buildingAt(x, z), null);
  assert.equal(world.buildingAt(-270, z)?.id, house.id);
  assert.equal(world.surfaceAt(x, z), SURFACE.PATH);
  assert.equal(world.roofHeightAt(x, z), slab);

  const drop = new BallSim(world);
  drop.launch({ pos: [x, slab + 10, z], vel: [0, -3, 0] });
  for (let i = 0; i < 8; i++) drop.step(0.25);
  const landing = drop.events.find(e => e.type === 'bounce');
  assert.ok(landing && Math.abs(landing.pos[1] - slab) < 0.06);

  const wall = new BallSim(world);
  wall.launch({ pos: [-272.65, slab + 0.7, z], vel: [10, 0, 0] });
  wall.step(0.10);
  assert.ok(wall.events.some(e => e.type === 'wall'));
  assert.ok(wall.vel[0] < 0 && wall.pos[0] < -272.2);

  const mesh = new GeoBuffer();
  const model = buildBuilding(mesh, house, { lod: 'near', ground: world.heightAt.bind(world) });
  assert.deepEqual(model.warnings, []);
  assert.ok(mesh.mat.includes(MAT.CONCRETE));
});

test('Fairway has the measured driveway opening and an unpaved verge by the course-side home', () => {
  const furniture = planStreets(world, () => 'fairway').get('fairway');
  const approach = furniture.filter(it => it.type === 'driveway' && it.id === 281);
  assert.ok(approach.length > 8 && approach.some(it => it.joints?.transverse.length === 1));
  assert.equal(world.surfaceAt(-274.3, -257.5), SURFACE.PATH);
  assert.equal(world.surfaceAt(-280.6, -258.5), SURFACE.ROUGH);
  const along = [-281, -267];
  assert.ok(!furniture.some(it => it.type === 'sidewalk' && along[0] <= it.x && it.x <= along[1]
    && Math.abs(it.z + 263.3) < 6));
  const curbCovers = (x, side) => furniture.some(it => it.type === 'kerb' && it.sides.includes(side)
    && Math.abs(it.z + 263.3) < 0.8 && Math.min(it.a[0], it.b[0]) <= x && x <= Math.max(it.a[0], it.b[0]));
  assert.equal(curbCovers(-274.3, -1), false);
  assert.equal(curbCovers(-274.3, 1), true);
  assert.equal(curbCovers(-282.7, -1), true);
});
