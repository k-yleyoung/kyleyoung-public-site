import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { GREEN_HILLS_PARKING, nearbyWalkingAccess } from '../../public/golf/js/atlas-destinations.js';
import { CityAtlas } from '../../public/golf/js/city-atlas.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { WEST_CHILLICOTHE } from '../../public/golf/js/west-area.js';
import { loadWorld } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async (url) => new Response(readFileSync(new URL(url)));
const world = await loadWorld(root.href, null, disk, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE);
const atlas = new CityAtlas({ doors: {}, r: { course: world.course, world } });
const metres = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('Green Hills practice routes end their driving leg at parking and follow cart paths on foot', () => {
  const [x, z] = world.course.spawn.pos;
  for (const id of ['greenHillsPuttingGreen', 'greenHillsRange']) {
    const site = atlas.place(id);
    const journey = atlas.routeFor({ x, z, mode: 'vehicle' }, site.pos);
    assert.ok(journey?.street.length >= 2, id);
    assert.ok(metres(journey.street.at(-1), GREEN_HILLS_PARKING) < 5, id);
    assert.deepEqual(journey.access[1], GREEN_HILLS_PARKING);
    assert.deepEqual(journey.route.at(-1), site.pos);
    assert.ok(journey.access.length >= 9, id);
    assert.ok(journey.distance > journey.streetDistance, id);

    for (let i = 1; i < journey.access.length; i++) {
      const a = journey.access[i - 1], b = journey.access[i];
      const samples = Math.max(1, Math.ceil(metres(a, b) / 0.5));
      for (let s = 0; s <= samples; s++) {
        const t = s / samples;
        const pos = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        assert.ok(world.inBounds(...pos), id);
        assert.equal(world.buildingAt(...pos), null, id);
        assert.equal(world.waterAt(...pos), null, id);
        assert.notEqual(world.streetSurfaceAt(...pos), SURFACE.GREEN, id);
      }
    }
  }
});

test('walking navigation joins the nearby path without directing players back to parking', () => {
  const site = atlas.place('greenHillsRange');
  const path = atlas.routeFor({ mode: 'foot', x: 608, z: -947 }, site.pos);
  assert.deepEqual(path.street, []);
  assert.deepEqual(path.route[0], [608, -947]);
  assert.deepEqual(path.route.at(-1), site.pos);
  assert.ok(path.distance < 40);
  assert.equal(nearbyWalkingAccess({
    inBounds: () => true,
    buildingAt: (x, z) => z > 1.5 && z < 2.5,
    waterAt: () => null,
  }, [10, 3], [[0, 0], [20, 0]]), null);
});

test('personal waypoints respect the world’s actual surveyed boundary', () => {
  const outsideSurvey = [-1300, 1800];
  assert.ok(outsideSurvey[0] > world.course.bounds.minX);
  assert.ok(outsideSurvey[1] < world.course.bounds.maxZ);
  assert.ok(!world.inBounds(...outsideSurvey));
  assert.equal(atlas.place(outsideSurvey), undefined);
  assert.deepEqual(atlas.place([-1300, 1000]).pos, [-1300, 1000]);
  assert.deepEqual(atlas.place([210, 1800]).pos, [210, 1800]);
  assert.equal(atlas.place([NaN, 12]), undefined);
});
