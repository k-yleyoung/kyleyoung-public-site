import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { CityNavigation } from '../../public/golf/js/city-navigation.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { GeoBuffer } from '../../public/golf/js/houses.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { OUTER_EAST } from '../../public/golf/js/outer-east-area.js';
import { OUTER_SOUTH } from '../../public/golf/js/outer-south-area.js';
import { OUTER_WEST } from '../../public/golf/js/outer-west-area.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { buildStreetItems, planStreets } from '../../public/golf/js/streetkit.js';
import { photoTiles, photoTilePath } from '../../public/golf/js/tile-layout.js';
import { WEST_CHILLICOTHE } from '../../public/golf/js/west-area.js';
import { loadWorld } from '../../public/golf/js/world.js';

const data = new URL('../../public/golf/data2/', import.meta.url);
const fromMap = async path => new Response(await readFile(new URL(path.slice(3), data)));
const world = await loadWorld('/d/', null, fromMap, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE,
  OUTER_WEST, OUTER_SOUTH, OUTER_EAST);

test('the Route CC camera sits on surveyed terrain with two-way access from LIV 247', () => {
  const camera = [2995.95, 3796.93];
  const liv247 = [2986.21, 3017.77];
  assert.equal(world.inBounds(...camera), true);
  assert.equal(world.surfaceAt(...camera), SURFACE.ROAD);
  assert.ok(Math.abs(world.heightAt(...camera) - 231.1) < .15);
  assert.equal(world.inBounds(2995.95, 4244.1), false);
  const nav = new CityNavigation(world.course.roads);
  for (const [start, finish] of [[liv247, camera], [camera, liv247]]) {
    const route = nav.between(start, finish);
    assert.ok(route?.street.some(([x, z]) => x === 2996.85 && z === 3732));
  }
  const highway = world.course.roads.filter(road => road.kind === 'trunk'
    && road.pts.some(([x, z]) => x > 2500 && z > 3732));
  assert.ok(highway.length >= 2 && highway.every(road => road.oneway));
  assert.ok(world.course.roads.some(road => road.name === 'State Highway CC'));
});

test('the new road band streams its aerial tiles and the photographed CC sign', async () => {
  const photos = [...photoTiles(world.course)]
    .filter(tile => tile.z0 >= 3732 && tile.z1 <= 4244)
    .map(photoTilePath).filter(path => path?.startsWith('outer-east/'));
  assert.equal(photos.length, 16);
  await Promise.all(photos.map(path => readFile(new URL(path, data))));
  const items = planStreets(world, () => 'route-cc').get('route-cc');
  const marker = items.find(item => item.type === 'roadside-route-marker' && item.label === 'CC');
  assert.ok(marker);
  const buffer = new GeoBuffer();
  const [sign] = buildStreetItems(buffer, world, [marker]);
  assert.equal(sign.text, 'CC');
  assert.ok(buffer.triangles > 8);
  assert.ok(buffer.pos.every(Number.isFinite));
});
