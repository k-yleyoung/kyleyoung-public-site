import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { LocalWallet } from '../../public/golf/js/roam-economy.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { situatedPlan, streetJobJourney, streetJobPlans } from '../../public/golf/js/street-job-plans.js';
import { STREET_JOB_AWAY, STREET_JOBS, StreetJobRun, readStreetJobs, recordStreetJob, streetJobCount } from '../../public/golf/js/street-jobs.js';
import { SITUATIONS, rideRemark, situationFor, situationPay, tripLines } from '../../public/golf/js/street-job-events.js';
import { WEST_CHILLICOTHE } from '../../public/golf/js/west-area.js';
import { loadWorld } from '../../public/golf/js/world.js';

const testCar = { id: 'park:6', kind: 'car', x: 0, y: 240, z: 0, speed: 0, health: 100, heading: 0 };
const driving = { mode: 'vehicle' };
const plan = { id: 'parkShuttle', type: 'ride', limit: 65,
  stops: [{ pos: [0, 0], y: 240 }, { pos: [0, 12], y: 240 }] };

function steps(run, v, frames = 30, options) {
  let event;
  for (let i = 0; i < frames; i++) event = run.step(1 / 30, driving, v, options) ?? event;
  return event;
}

test('the downtown and north areas supply the first four street jobs with paved stops and road routing', async () => {
  const root = new URL('../../public/golf/data2/', import.meta.url);
  const disk = async (url) => new Response(await readFile(new URL(url)));
  const world = await loadWorld(root.href, null, disk, GREEN_HILLS, DOWNTOWN, WEST_CHILLICOTHE, NORTH_CHILLICOTHE);
  const plans = streetJobPlans(world, worldEnv(world));
  // The full city (city-goals-world.test.mjs) adds the Hy-Vee, hospital, Job Center and airport routes.
  const first = ['parkShuttle', 'coffeeDelivery', 'greenHillsShuttle', 'downtownRelay'];
  assert.deepEqual(plans.map(job => job.id).filter(id => first.includes(id)), first);
  assert.ok(plans.every(job => job.limit >= 50 && job.distance > 300));
  assert.equal(plans.find(job => job.id === 'downtownRelay').stops.length, 3);
  for (const job of plans) {
    assert.equal(situatedPlan(world, job, null), job, 'an ordinary trip is the plan itself');
    const late = situatedPlan(world, job, 'hurry');
    assert.ok(late.limit < job.limit && late.distance === job.distance && late.stops === job.stops);
    const detour = situatedPlan(world, job, 'detour');
    if (detour === job) continue; // nothing near the way
    assert.equal(detour.stops.length, job.stops.length + 1);
    assert.equal(new Set(detour.stops.map(stop => stop.id)).size, detour.stops.length, 'a stop is never visited twice');
    assert.equal(detour.stops.at(-1), job.stops.at(-1), 'it still ends where the ticket says');
    assert.ok(detour.distance > 0 && detour.limit > 30);
  }
  assert.ok(plans.some(job => situatedPlan(world, job, 'detour') !== job), 'some route has a stop on the way');
});

test('street-job GPS follows the driveway into the lot and picks up partway through the approach', () => {
  const entrance = [179.8, 205.9];
  const bay = [169, 199];
  const turn = [175, 204];
  const stop = { pos: bay, approach: [entrance, turn, bay] };
  const requested = [];
  const atlas = {
    routeFor(player, target) {
      requested.push(target);
      return { route: [[player.x, player.z], target], distance: Math.hypot(player.x - target[0], player.z - target[1]) };
    },
  };
  const arrival = streetJobJourney(atlas, { x: 220, z: 206, mode: 'vehicle' }, stop);
  assert.deepEqual(requested, [entrance]);
  assert.deepEqual(arrival.route.slice(-3), [entrance, turn, bay]);
  const driveway = streetJobJourney(atlas, { x: 173, z: 202, mode: 'vehicle' }, stop);
  assert.deepEqual(requested, [entrance], 'do not send a car already in the drive back to the street');
  assert.deepEqual(driveway.route.at(-1), bay);
  assert.ok(driveway.distance < 6);
  streetJobJourney(atlas, { x: 190, z: 190, mode: 'foot' }, stop);
  assert.deepEqual(requested.at(-1), bay);
});

test('riders wait for a usable vehicle clear of police at the same ground level', () => {
  const run = new StreetJobRun(plan, 'ride-test-01234');
  const v = { ...testCar };
  assert.equal(steps(run, v, 60, { wanted: true }), undefined);
  assert.equal(steps(run, { ...v, y: 243 }), undefined);
  assert.equal(steps(run, { ...v, kind: 'cart' }), undefined);
  assert.equal(steps(run, { ...v, speed: 2 }), undefined);
  assert.equal(steps(run, v, 15), undefined);
  assert.equal(steps(run, { ...v, x: 8 }, 1), undefined);
  assert.equal(run.hold, 0);
  assert.deepEqual(steps(run, v), { type: 'loaded' });
  assert.equal(run.vehicleId, v.id);
  assert.deepEqual(run.step(1 / 30, driving, { ...v, id: 'park:2' }), { type: 'ended', reason: 'vehicle' });
  assert.equal(run.active, false);
});

test('a multi-stop courier pays after the last stop and records handling damage', () => {
  const relay = { ...plan, id: 'downtownRelay', type: 'cargo',
    stops: [...plan.stops, { pos: [0, 26], y: 240 }] };
  const run = new StreetJobRun(relay, 'relay-test-01234');
  const v = { ...testCar, kind: 'truck' };
  assert.deepEqual(steps(run, v), { type: 'loaded' });
  v.speed = 8;
  v.z = 7;
  v.health = 92;
  steps(run, v, 1, { paved: false });
  v.speed = 0;
  v.z = 12;
  assert.deepEqual(steps(run, v), { type: 'delivered' });
  assert.equal(run.index, 2);
  assert.ok(run.condition < 85);
  v.z = 19;
  steps(run, v, 1);
  v.z = 26;
  const result = steps(run, v);
  assert.equal(result.type, 'completed');
  assert.equal(result.action.id, 'downtownRelay');
  assert.ok(result.action.condition < 85);
  assert.equal(steps(run, v, 90), undefined);
});

test('a shortcut by position jump ends the trip before it can pay', () => {
  const run = new StreetJobRun(plan, 'jump-test-012345');
  steps(run, testCar);
  const jumped = { ...testCar, z: 50 };
  assert.deepEqual(run.step(1 / 30, driving, jumped), { type: 'ended', reason: 'moved' });
  assert.equal(steps(run, jumped), undefined);
});

test('street-job receipts survive reload and settle once, including legacy wallets', async () => {
  let json = '{"cash":100,"town":{"jobs":{"partsRun":1}}}';
  const storage = { getItem: () => json, setItem: (_, value) => { json = value; } };
  let queue = Promise.resolve();
  const lock = (work) => {
    const next = queue.then(work);
    queue = next.catch(() => {});
    return next;
  };
  const a = new LocalWallet(storage, lock);
  const b = new LocalWallet(storage, lock);
  const action = { type: 'street-job-result', id: 'parkShuttle', receipt: 'receipt-123456',
    elapsedMs: 41_100, limitMs: 59_000, condition: 96 };
  const [first, second] = await Promise.all([a.updateTown(action), b.updateTown(action)]);
  assert.equal(first.status, 'street-job-paid');
  assert.equal(first.stars, 3);
  assert.equal(second.status, 'already-paid');
  const reopened = new LocalWallet(storage, lock);
  assert.equal(reopened.cash, 100 + first.delta);
  assert.equal(reopened.town.streetJobs.earned, first.delta);
  assert.equal(reopened.town.streetJobs.records.parkShuttle.bestMs, action.elapsedMs);
  assert.equal(streetJobCount(reopened.town.streetJobs), 1);
  assert.equal(reopened.town.jobs.partsRun, 1);
  assert.equal((await reopened.updateTown({ ...action, condition: 101 })).status, 'unavailable');
});

test('getting out mid-trip holds the ride for a while, then ends it', () => {
  const foot = { mode: 'foot' };
  const run = new StreetJobRun(plan, 'away-test-012345');
  const v = { ...testCar };
  steps(run, v);
  assert.equal(run.phase, 'driving');
  assert.deepEqual(run.step(0.1, foot, null), { type: 'left' });
  assert.equal(run.step(0.1, foot, null), null, 'said once');
  assert.equal(run.step(0.1, driving, v), null, 'back in: the trip goes on');
  assert.equal(run.away, 0);
  assert.ok(run.active);
  let event = null;
  for (let s = 0; s <= STREET_JOB_AWAY + 1 && !event?.reason; s++) event = run.step(1, foot, null);
  assert.deepEqual(event, { type: 'ended', reason: 'vehicle' });
});

test('a failed courier run goes again from its last delivery with the clock it had there', () => {
  const relay = { ...plan, id: 'downtownRelay', type: 'cargo', stops: [...plan.stops, { pos: [0, 26], y: 240 }] };
  const run = new StreetJobRun(relay, 'check-test-01234');
  const v = { ...testCar, kind: 'truck' };
  steps(run, v);
  assert.deepEqual(run.checkpoint, { index: 0, elapsed: 0, condition: 100 });
  for (let i = 0; i < 24; i++) { v.z += 0.5; v.speed = 5; run.step(0.1, driving, v); }
  v.speed = 0;
  steps(run, v, 60);
  assert.equal(run.index, 2);
  const { checkpoint } = run;
  assert.equal(checkpoint.index, 1);
  assert.ok(checkpoint.elapsed > 0);
  const again = new StreetJobRun(relay, 'check-test-56789', checkpoint);
  assert.equal(again.phase, 'pickup');
  assert.equal(again.stop, relay.stops[1], 'it starts at the stop already served');
  assert.equal(again.elapsed, checkpoint.elapsed);
  assert.deepEqual(steps(again, v), { type: 'loaded' });
  assert.equal(again.stop, relay.stops[2], 'and only the rest is left to drive');
});

test('hot cargo is not handed over with police about; fragile cargo wears faster', () => {
  const v = { ...testCar };
  const hot = new StreetJobRun({ ...plan, type: 'cargo', hot: true }, 'hotpar-test-0123');
  steps(hot, v);
  v.z = 6; hot.remember(v); v.z = 12; hot.remember(v);
  assert.equal(steps(hot, v, 60, { wanted: true }), undefined);
  assert.equal(steps(hot, v).type, 'completed');
  const wear = (scale) => {
    const run = new StreetJobRun({ ...plan, wear: scale }, 'fragile-test-0123');
    const car = { ...testCar };
    steps(run, car);
    run.step(1 / 30, driving, { ...car, health: 90 });
    return 100 - run.condition;
  };
  assert.ok(wear(1.8) > wear(1) && wear(1) > 0);
});

test('a situation turns over with each finished trip, starts plain, and pays its share only when it is real', () => {
  assert.equal(situationFor('parkShuttle', 'ride', 0, 0), null, 'the first fare is an ordinary one');
  const seen = new Set();
  for (let n = 1; n < 12; n++) {
    const id = situationFor('parkShuttle', 'ride', n, n);
    assert.equal(id, situationFor('parkShuttle', 'ride', n, n), 'looking again does not reroll it');
    if (id) assert.ok(SITUATIONS[id].types.includes('ride') && n >= SITUATIONS[id].from);
    seen.add(id);
  }
  assert.ok(seen.size >= 4, 'three situations and a plain trip');
  for (const [id, rule] of Object.entries(SITUATIONS)) for (const type of rule.types) assert.ok(rule[type].length > 20, id);
  for (const [id, job] of Object.entries(STREET_JOBS)) {
    for (let n = 0; n < 3; n++) assert.equal(tripLines(id, job.type, n, null).length, 3);
  }
  assert.equal(tripLines('parkShuttle', 'ride', 1, 'hurry')[0].text, SITUATIONS.hurry.ride);
  assert.ok(rideRemark('bump', 7));
  // Three remarks a ride (street-jobs-view.js REMARKS), and none of them again on the next one.
  for (const kind of ['bump', 'swerve']) assert.equal(new Set([0, 1, 2, 3, 4, 5].map((n) => rideRemark(kind, n))).size, 6);
  assert.equal(rideRemark('nothing'), null);

  const pay = (situation, receipt) => recordStreetJob(readStreetJobs(), { id: 'parkShuttle', receipt, elapsedMs: 40_000, limitMs: 65_000, condition: 100, situation }, 1e6);
  const plain = pay(undefined, 'plain-test-01234');
  assert.equal(plain.delta, STREET_JOBS.parkShuttle.pay + STREET_JOBS.parkShuttle.bonus);
  assert.equal(pay('hurry', 'hurry-test-01234').delta, Math.round(plain.delta * situationPay('hurry')));
  // Late, a rush pays what the plain trip would have: the extra was for the hurry. Care taken with a tender load still counts.
  const late = (situation, receipt) => recordStreetJob(readStreetJobs(), { id: 'parkShuttle', receipt, elapsedMs: 90_000, limitMs: 65_000, condition: 70, situation }, 1e6).delta;
  assert.equal(late('hurry', 'late-hurry-01234'), late(undefined, 'late-plain-01234'));
  assert.ok(late('tender', 'late-tender-0123') > late(undefined, 'late-plain-01235'));
  assert.equal(pay('jackpot', 'fake-test-012345').status, 'unavailable');
});
