import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { GREEN_HILLS } from '../../public/golf/js/east-area.js';
import { NORTH_CHILLICOTHE } from '../../public/golf/js/north-area.js';
import { LocalWallet } from '../../public/golf/js/roam-economy.js';
import { DOWNTOWN } from '../../public/golf/js/south-area.js';
import { streetJobJourney, streetJobPlans } from '../../public/golf/js/street-job-plans.js';
import { StreetJobRun, streetJobCount } from '../../public/golf/js/street-jobs.js';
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
