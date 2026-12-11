import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { ROADSIDE_DEPARTURE, ROADSIDE_REPAIR_TIME, RoadsideRun, roadsidePlans } from '../../public/golf/js/roadside-assist.js';
import { pickInteraction, promptLine } from '../../public/golf/js/roam-core.js';
import { LocalWallet } from '../../public/golf/js/roam-economy.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { WEST_CHILLICOTHE } from '../../public/golf/js/west-area.js';
import { loadWorld, pointInPolygon } from '../../public/golf/js/world.js';

const root = new URL('../../public/golf/data2/', import.meta.url);
const disk = async url => new Response(await readFile(new URL(url)));
const world = await loadWorld(root.href, null, disk, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE);
const plans = roadsidePlans(world, worldEnv(world));
const maya = () => new RoadsideRun(plans.find(plan => plan.id === 'club-bike'));
const onFoot = point => ({ mode: 'foot', health: 100, ...point });

test('three bike incidents use separate paved bays with reachable clues, tools and exits', () => {
  assert.deepEqual(plans.map(plan => [plan.id, plan.name, plan.tool]), [
    ['club-bike', 'Maya', 'pump'], ['simpson-bike', 'Rowan', 'strap'], ['locust-bike', 'Tess', 'wrench'],
  ]);
  for (const plan of plans) {
    assert.equal(world.buildingAt(plan.bike.x, plan.bike.z), null);
    assert.ok(Math.hypot(plan.at(0, -ROADSIDE_DEPARTURE).x - plan.bike.x, plan.at(0, -ROADSIDE_DEPARTURE).z - plan.bike.z) > 8.99);
    const run = new RoadsideRun(plan);
    assert.equal(run.candidates(onFoot(plan.rider))[0].label, 'Talk to ' + plan.name);
    assert.equal(run.interact('speak', onFoot(plan.rider)), 'clue');
    for (const tool of plan.kit) {
      const p = onFoot(tool.point);
      const target = pickInteraction(p, run.candidates(p));
      assert.equal(target.id, tool.id);
      assert.match(promptLine(target, 'keys'), /^E  Take /);
      assert.match(promptLine(target, 'pad'), /^Y  Take /);
      assert.match(promptLine(target, 'touch'), /^Take /);
    }
  }
  const park = plans.find(plan => plan.id === 'simpson-bike');
  assert.equal(pointInPolygon(park.bike.x, park.bike.z, world.course.parkSurfaces.pickleball.apron), false);
});

test('a rider accepts the correct carried tool and finishes only after an uninterrupted repair', () => {
  const run = maya();
  const { plan } = run;
  const rider = onFoot(plan.rider);
  const bike = onFoot(plan.repair);
  const take = id => run.interact(id, onFoot(plan.kit.find(tool => tool.id === id).point));

  assert.equal(run.interact('speak', { ...rider, y: rider.y + 4 }), null);
  assert.equal(run.interact('speak', rider), 'clue');
  assert.equal(run.interact('pump', rider), null);
  assert.equal(take('wrench'), 'tool');
  assert.equal(run.interact('fit', bike), 'wrong');
  assert.equal(run.tool, null);
  assert.equal(take('pump'), 'tool');
  assert.equal(run.interact('fit', bike), 'repair');
  assert.equal(run.step(1, bike, true, false), null);
  assert.equal(run.step(0.1, { ...bike, x: bike.x + 3 }, true, false), 'interrupted');
  assert.equal(run.tool, 'pump', 'a small interruption keeps the selected tool');
  assert.equal(run.interact('fit', bike), 'repair');
  assert.equal(run.step(ROADSIDE_REPAIR_TIME - 0.1, bike, true, false), null);
  assert.equal(run.step(0.11, bike, true, false), 'complete');
  assert.equal(run.interact('fit', bike), null);
  assert.equal(run.departure, 0);
  assert.equal(run.step(4, bike, true, false), null);
  assert.ok(run.departure > 2);
  const before = run.departure;
  assert.equal(run.step(0.1, onFoot(plan.at(0, -before - 1)), true, false), null);
  assert.equal(run.departure, before, 'the rider leaves room for a person in the path');
  assert.equal(run.step(10, { ...bike, x: bike.x + 60 }, true, false), null);
  assert.equal(run.phase, 'gone');
});

test('taking a regular job, leaving the sidewalk or starting to drive returns the borrowed tool', () => {
  const states = [{ unavailable: true }, { mode: 'vehicle' }, { mode: 'down' }, { offset: 30 }];
  for (const { unavailable, mode = 'foot', offset = 0 } of states) {
    const run = maya();
    const { plan } = run;
    const tool = plan.kit.find(tool => tool.id === 'pump').point;
    run.interact('speak', onFoot(plan.rider));
    run.interact('pump', onFoot(tool));
    assert.equal(run.step(0.1, { ...onFoot(tool), mode, x: tool.x + offset }, true, unavailable), null);
    assert.equal(run.phase, 'offer');
    assert.equal(run.tool, null);
  }
});

test('a rider tip is saved once across simultaneous tabs and a reload', async () => {
  let json = '{"cash":100,"town":{"roadside":{"locust-bike":"true","unknown":true},"jobs":{"partsRun":1}}}';
  const storage = { getItem: () => json, setItem: (_, value) => { json = value; } };
  let tail = Promise.resolve();
  const lock = fn => {
    const next = tail.then(fn);
    tail = next.catch(() => {});
    return next;
  };
  const first = new LocalWallet(storage, lock);
  const second = new LocalWallet(storage, lock);
  const action = { type: 'roadside-assist', id: 'club-bike' };
  const results = await Promise.all([first.updateTown(action), second.updateTown(action)]);
  assert.deepEqual(results.map(result => result.delta), [22, 0]);
  const reopened = new LocalWallet(storage, lock);
  assert.equal(reopened.cash, 122);
  assert.deepEqual(reopened.town.roadside, { 'club-bike': true });
  assert.equal(reopened.town.jobs.partsRun, 1);
  assert.equal((await reopened.updateTown({ ...action, id: 'constructor' })).delta, 0);
  assert.equal((await reopened.updateTown({ ...action, id: 'simpson-bike' })).delta, 27);
  assert.equal((await reopened.updateTown({ ...action, id: 'locust-bike' })).delta, 30);
  assert.equal(reopened.cash, 179);
});
