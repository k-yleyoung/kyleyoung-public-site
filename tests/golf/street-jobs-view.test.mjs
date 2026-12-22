import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { pickInteraction } from '../../public/golf/js/roam-core.js';
import { emptyTown } from '../../public/golf/js/town-progress.js';
import { StreetJobs } from '../../public/golf/js/street-jobs-view.js';

const stop = (id, x, z) => ({ id, name: id, pos: [x, z], contact: [x - 3, z], y: 0 });
const PLANS = [
  { id: 'parkShuttle', name: 'Park Shuttle', type: 'ride', rider: 'Nora', stops: [stop('club', 0, 0), stop('park', 0, 400)], pay: 48, bonus: 28, unlock: 0, limit: 90, distance: 500 },
  { id: 'greenHillsShuttle', name: 'Green Hills Shuttle', type: 'ride', rider: 'Sam', stops: [stop('club', 0, 0), stop('greenHills', 900, 0)], pay: 80, bonus: 40, unlock: 1, limit: 90, distance: 900 },
  { id: 'coffeeDelivery', name: 'Coffee Delivery', type: 'cargo', stops: [stop('coffee', 300, 0), stop('club', 0, 0)], pay: 39, bonus: 26, unlock: 0, limit: 90, distance: 300 },
];

function game(cars = []) {
  const said = [];
  const r = { time: 100, course: { origin: { e: 452450, n: 4406715 } }, player: { mode: 'foot', x: -3, z: 1, heading: 0 }, device: 'keys', nextHornAt: 0,
    vehicles: new Map(cars.map((v) => [v.id, { kind: 'car', heading: 0, speed: 0, health: 100, y: 0, ...v }])), lastRide: null, env: { blocked: () => false }, world: { waterAt: () => null },
    heatState: { level: 0 }, wallet: { town: emptyTown() }, town: { state: { active: null }, close() {} }, sfx() {}, myVehicle() { return this.car ?? null; },
    hud: { showJobLine: (t) => said.push(t), toast: (t) => said.push(t), showNotice: (t) => said.push(t) } };
  const jobs = new StreetJobs(r);
  jobs.plans = PLANS;
  return { r, jobs, said };
}

test('a rider waiting at the bay is taken with the interact key, the least driven fare first', () => {
  const { r, jobs } = game([{ id: 'park:1', x: 8, z: 0 }]);
  const offer = jobs.candidate(r.player);
  assert.equal(offer.fare.id, 'parkShuttle', 'the locked fare from the same bay is not offered');
  assert.match(pickInteraction(r.player, [offer, { kind: 'vehicle', id: 'park:1', x: -2, z: 1, heading: 0, length: 4, width: 2 }]).prompt, /Drive Nora · Park Shuttle · \$48/, 'the rider comes before the car beside them');
  r.wallet.town.streetJobs.records.parkShuttle = { completed: 1, stars: 3, bestMs: 60_000 };
  assert.equal(jobs.candidate(r.player).fare.id, 'greenHillsShuttle');
  r.heatState.level = 1;
  assert.equal(jobs.candidate(r.player), null, 'nobody rides with a wanted driver');
  r.heatState.level = 0;
  Object.assign(r.player, { x: 40 });
  assert.equal(jobs.candidate(r.player), null);
});

test('the lent car is not stolen, is the nearest that can pull out, and the club pickup stays yours after First Tee', () => {
  const wall = [{ id: 'park:1', x: 6, z: 0 }, { id: 'park:2', x: 6, z: 6 }, { id: 'park:3', x: 6, z: -6 }];
  const { r, jobs } = game([...wall, { id: 'park:4', x: 30, z: 0 }, { id: 'own:5', x: 2, z: 2 }]);
  assert.equal(jobs.spareCar('ride', [6, 0]).id === 'park:1', false, 'boxed in front and back');
  jobs.lendCar(r.vehicles.get('park:4'));
  assert.equal(jobs.canBorrow('park:4'), true);
  assert.equal(jobs.canBorrow('park:1'), false);
  r.vehicles.set('park:6', { id: 'park:6', kind: 'car', x: 30, z: 3, heading: 0 });
  jobs.lendCar(r.vehicles.get('park:4'));
  assert.equal(jobs.canBorrow('park:6'), true, 'the car in the next bay is an honest mistake');
  r.teePlan = { loanerId: 'park:9' };
  assert.equal(jobs.canBorrow('park:9'), false);
  r.teeFavor = { unlocked: true };
  assert.equal(jobs.canBorrow('park:9'), true);
});

test('after a failure E tries again only when nothing else is in reach, and the offer runs out', () => {
  const { r, jobs } = game();
  Object.assign(r.player, { x: 200, z: 200 });
  assert.equal(jobs.candidate(r.player), null);
  jobs.retry = { plan: PLANS[0], from: { index: 0, elapsed: 0, condition: 100 }, until: r.time + 60 };
  const again = jobs.candidate(r.player);
  assert.match(pickInteraction(r.player, [again]).prompt, /Try Park Shuttle again/);
  assert.equal(pickInteraction(r.player, [again, { kind: 'vehicle', id: 'v', x: 201.5, z: 200, heading: 0, length: 1, width: 1 }]).kind, 'vehicle');
  assert.equal(pickInteraction(r.player, [again, { kind: 'door', id: 'd', x: 202, z: 200 }]).kind, 'door');
  r.time += 61;
  assert.equal(jobs.candidate(r.player), null);
});

test('a stopped car in the bay is hailed, and the horn takes the fare', () => {
  const { r, jobs, said } = game();
  const taken = [];
  jobs.start = (plan) => taken.push(plan.id);
  r.player.mode = 'vehicle';
  r.car = { id: 'park:1', kind: 'car', x: 0, z: 1, y: 0, speed: 9, health: 100 };
  jobs.hail();
  assert.equal(said.length, 0, 'driving past says nothing');
  r.car.speed = 0;
  r.time += 1;
  jobs.hail();
  assert.match(said[0], /Nora needs a ride: Park Shuttle, \$48–\$76\. Honk \(B\) to take it/);
  r.nextHornAt = 101.5;
  r.time += 1;
  jobs.hail();
  assert.deepEqual(taken, ['parkShuttle']);
});
