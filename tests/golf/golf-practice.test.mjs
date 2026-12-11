import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { COUNTRY_CLUB, GREEN_HILLS_COURSE, golfWorld } from '../../public/golf/js/golf-courses.js';
import { countryClubPracticeGreen, practiceCourse, practiceFacilities } from '../../public/golf/js/golf-practice.js';
import { newRound } from '../../public/golf/js/rules.js';
import { practiceShotFeedback } from '../../public/golf/js/shot-feedback.js';
import { loadWorld, pointInPolygon } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async (url) => new Response(await readFile(new URL(url)));
const atlas = await loadWorld(root.href, null, disk, GREEN_HILLS);
const world = golfWorld(atlas, GREEN_HILLS_COURSE);

test('Green Hills practice uses both practice tees, four real range flags and three measured putting lines', () => {
  const [range, putting] = practiceFacilities(atlas);
  assert.equal(range.courseId, GREEN_HILLS_COURSE);
  assert.equal(putting.courseId, GREEN_HILLS_COURSE);
  assert.deepEqual([range.x, range.z], world.course.drivingRange.access);
  assert.deepEqual([putting.x, putting.z], world.course.puttingGreen.access);
  assert.deepEqual(range.stations.map(({ name }) => name), ['Grass tee', 'Wet-weather mat']);
  for (const [i, station] of range.stations.entries()) {
    assert.deepEqual(station.shots.map(({ pin }) => pin), world.course.drivingRange.targets.map(({ pos }) => pos));
    for (const { tee } of station.shots) assert.deepEqual(tee, world.course.drivingRange.stations[i].tee);
    assert.equal(world.surfaceAt(...station.shots[0].tee), i === 0 ? SURFACE.TEE : SURFACE.PATH);
  }
  assert.deepEqual(putting.stations.map(({ shots }) => shots[0].target), ['6 ft', '15 ft', '30 ft']);
  for (const [{ tee, pin }] of putting.stations.map(({ shots }) => shots)) {
    for (const at of [tee, pin]) {
      assert.ok(world.inProperty(...at));
      assert.equal(world.surfaceAt(...at), SURFACE.GREEN);
    }
  }
  assert.deepEqual(practiceFacilities({ course: {} }), []);
});

test('Country Club putting starts by the cart path and uses the surveyed practice green', async () => {
  const clubOnly = await loadWorld(root.href, null, disk);
  const facilities = practiceFacilities(clubOnly);
  assert.equal(facilities.length, 1);
  const [putting] = facilities;
  assert.equal(putting.id, 'country-club-putting');
  assert.equal(putting.courseId, COUNTRY_CLUB);
  assert.deepEqual(practiceFacilities(atlas).find(({ id }) => id === putting.id), putting);
  assert.equal(countryClubPracticeGreen(world), null);

  const plan = countryClubPracticeGreen(clubOnly);
  assert.deepEqual([putting.x, putting.z], plan.access);
  const path = [75.8, 202];
  assert.equal(clubOnly.surfaceAt(...path), SURFACE.PATH);
  assert.ok(Math.hypot(putting.x - path[0], putting.z - path[1]) < putting.reach);
  assert.ok(clubOnly.inBounds(...plan.access) && clubOnly.inProperty(...plan.access));
  assert.equal(clubOnly.buildingAt(...plan.access), null);
  assert.ok(!clubOnly.waterAt(...plan.access));

  const outline = clubOnly.course.features.green.find(poly => pointInPolygon(86.52, 205.90, poly));
  assert.ok(outline);
  assert.ok(clubOnly.course.holes.every(hole => hole.pins.every(pin => !pointInPolygon(...pin, outline))));
  const shots = putting.stations.map(({ shots }) => shots[0]);
  assert.deepEqual(shots.map(({ target }) => target), ['6 ft', '15 ft', '30 ft']);
  for (const [i, { tee, pin }] of shots.entries()) {
    assert.deepEqual(tee, plan.putts[i].tee);
    assert.deepEqual(pin, plan.putts[i].pin);
    for (let step = 0; step <= 20; step++) {
      const t = step / 20;
      const x = tee[0] + (pin[0] - tee[0]) * t;
      const z = tee[1] + (pin[1] - tee[1]) * t;
      assert.ok(pointInPolygon(x, z, outline));
      assert.equal(clubOnly.surfaceAt(x, z), SURFACE.GREEN);
    }
  }
});

test('a practice target provides the shot engine its aim without changing the eighteen-hole scorecard', () => {
  const [range] = practiceFacilities(atlas);
  const plan = range.stations[1].shots.at(-1);
  const players = [{ id: 'p1', name: 'Golfer' }];
  const practice = newRound({ players, holes: 1, course: practiceCourse(plan) });
  assert.equal(practice.list.length, 1);
  assert.deepEqual(practice.current.p1.lie, plan.tee);
  assert.deepEqual(practice.list[0].pin, plan.pin);
  const round = newRound({ players, holes: 18, course: world.course });
  assert.equal(round.list.length, 18);
  assert.notDeepEqual(round.current.p1.lie, plan.tee);
});

test('practice feedback reports real carry and misses without a scoring penalty', () => {
  const from = [0, 0], pin = [0, 100];
  const drive = practiceShotFeedback({ result: 'ok', from, carry: [0, 90], rest: [0, 107] },
    { pin, putting: false, surface: SURFACE.FAIRWAY });
  assert.deepEqual(drive.measurements, [{ label: 'Carry', value: '98 yd' }, { label: 'Total', value: '117 yd' }]);
  assert.equal(drive.outcome, 'Fairway');
  assert.equal(drive.remaining, '23 ft from target');
  const water = practiceShotFeedback({ result: 'water', from, rest: [0, 85] },
    { pin, putting: false, surface: SURFACE.WATER });
  assert.equal(water.outcome, 'Water');
  assert.equal(water.tone, 'bad');
  const putt = practiceShotFeedback({ result: 'holed', from: [0, 98], rest: pin },
    { pin, putting: true, surface: SURFACE.GREEN });
  assert.equal(putt.outcome, 'Holed');
  assert.deepEqual(putt.measurements, [{ label: 'Putt', value: '7 ft' }]);
  assert.equal(putt.remaining, '');
});
