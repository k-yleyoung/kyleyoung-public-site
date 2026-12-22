import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { readFile } from 'node:fs/promises';
import { worldEnv } from '../../public/golf/js/avatar.js';
import { loadCityWorld } from '../../public/golf/js/world.js';
import { hasStop, streetJobPlans, streetJobStop, visitPlan } from '../../public/golf/js/street-job-plans.js';
import { SITUATIONS } from '../../public/golf/js/street-job-events.js';
import { STREET_JOBS, StreetJobRun, readStreetJobs, recordStreetJob, streetJobOpen } from '../../public/golf/js/street-jobs.js';
import { BODY_SHOP_PRICE, NUMBER_AT, RIDERS, bodyShopPrice, freshRider, giftOpen, lastRide, nextVisit, purseShare, readRiders, riderCall, riderContacts,
  riderFarewell, riderFor, riderLines, riderVisit } from '../../public/golf/js/street-riders.js';
import { CHAPTERS, RIDER_CHAPTERS, fieldSound } from '../../public/golf/js/town-tape.js';
import { emptyTown, readTown, townAction } from '../../public/golf/js/town-progress.js';
import { VEHICLES } from '../../public/golf/js/vehicle.js';
import { isCloudKey } from '../../public/golf/js/cloud-save.js';
import { CONTACTS } from '../../public/golf/js/phone-core.js';

const DATA = new URL('../../public/golf/data2/', import.meta.url);
const world = await loadCityWorld(DATA.href, null, async (path) => new Response(await readFile(new URL(path))));
const env = worldEnv(world);
const plans = streetJobPlans(world, env);

let receipt = 0;
const ride = (town, id, { stars = 3, visit, bumps = 0, late = false } = {}) => townAction(town, 100, { type: 'street-job-result', id, receipt: 'ride-receipt-' + receipt++,
  elapsedMs: late ? 200_000 : 60_000, limitMs: 100_000, condition: { 3: 100, 2: 70, 1: 20 }[stars], bumps,
  visit: visit ?? nextVisit(riderFor(id), town)?.id });

test('six riders: a job, a number, a walk, a memory and a gift each, and no child among them', () => {
  const riders = Object.entries(RIDERS);
  assert.equal(riders.length, 6);
  assert.equal(new Set(riders.map(([, r]) => r.number)).size, 6);
  assert.equal(new Set(riders.map(([, r]) => r.walk.pace)).size, 6, 'no two walk alike');
  for (const [id, r] of riders) {
    assert.equal(riderFor(r.job), id);
    assert.equal(STREET_JOBS[r.job].type, 'ride');
    assert.match(r.number, /^660-555-01\d\d$/);
    assert.ok(r.visits.length >= 4 && r.usual.length >= 3, id);
    const visits = [...r.visits, ...r.usual];
    assert.equal(new Set(visits.map((v) => v.id)).size, visits.length);
    for (const v of visits) {
      assert.equal(v.lines.length, 2);
      for (const text of [v.reason, ...v.lines]) assert.ok(text.length <= 110, text);
      if (v.situation) assert.ok(SITUATIONS[v.situation].types.includes('ride') && !SITUATIONS[v.situation].hot);
      if (v.to) assert.ok(streetJobStop(v.to) && v.share > 1, v.id);
    }
    for (const kind of ['great', 'late', 'rough', 'left']) assert.ok(r.recall[kind]);
    assert.doesNotMatch(JSON.stringify(r), /\b(child|kid|teen|student|school)/i, id + ' is an adult on an adult’s errand');
  }
});

test('every reason to ride has a clear route in the city, and pays by its length', () => {
  for (const [id, r] of Object.entries(RIDERS)) {
    const plan = plans.find((p) => p.id === r.job);
    assert.ok(plan, r.job);
    for (const v of [...r.visits, ...r.usual]) {
      if (v.to) assert.equal(hasStop(world, v.to), true);
      const trip = visitPlan(world, plan, v);
      assert.equal(trip.visit, v.id);
      assert.ok(trip.distance > 300 && trip.limit >= 30, id + ' ' + v.id);
      if (v.to) assert.equal(trip.stops.at(-1).id, v.to);
      const rate = trip.pay * trip.share / trip.distance;
      assert.ok(rate > 0.026 && rate < 0.12, `${id} ${v.id} pays $${rate.toFixed(3)} a metre over ${Math.round(trip.distance)} m`);
    }
  }
  assert.equal(hasStop(world, 'nowhere'), false);
});

test('riders’ own cars stand clear by their stops', () => {
  const cars = Object.values(RIDERS).filter((r) => r.car);
  assert.equal(cars.length, 2);
  for (const { car } of cars) {
    const [x, z, heading] = car.at, size = VEHICLES[car.kind];
    for (const a of [-1, 0, 1]) for (const b of [-1, 1]) {
      const px = x + Math.sin(heading) * a * size.length / 2 + Math.cos(heading) * b * size.width / 2;
      const pz = z - Math.cos(heading) * a * size.length / 2 + Math.sin(heading) * b * size.width / 2;
      assert.equal(env.blocked(px, pz, 0.2), false, car.name);
    }
    assert.ok(plans.every((p) => p.stops.every((s) => Math.hypot(s.pos[0] - x, s.pos[1] - z) > 7)), car.name + ' leaves the bays open');
  }
});

test('the reason changes with what you have done, each is told once, then the usual ones turn over', () => {
  const town = emptyTown();
  const told = [];
  for (let i = 0; i < 4; i++) { told.push(nextVisit('nora', town).id); ride(town, 'parkShuttle'); }
  assert.deepEqual(told.slice(0, 3), ['signs', 'salad', 'photos'], 'nothing about sirens, June or a car you do not have');
  assert.equal(new Set(told).size, 4);
  town.tally.escapes = 1;
  assert.equal(nextVisit('nora', town).id, 'sirens');
  ride(town, 'parkShuttle');
  town.tape.chapter = 1;
  assert.equal(nextVisit('nora', town).id, 'sister');
  ride(town, 'parkShuttle');
  const usual = new Set();
  for (let i = 0; i < 3; i++) { usual.add(nextVisit('nora', town).id); ride(town, 'parkShuttle'); }
  assert.equal(usual.size, 3);
  assert.equal(nextVisit('nora', emptyTown(), (stop) => stop !== 'museum').id, 'signs');
});

test('June goes where the next chapter starts, however often you drive her', () => {
  const town = emptyTown();
  for (const [chapter, to] of [[0, undefined], [1, 'drivein'], [2, 'caseys'], [3, undefined], [4, 'caseys']]) {
    town.tape.chapter = chapter;
    const visit = nextVisit('june', town);
    assert.equal(visit.to, to);
    ride(town, 'tapeRide');
    assert.equal(nextVisit('june', town).id, visit.id, 'still hers to tell until the chapter is done');
  }
  town.tape.chapter = 5;
  assert.ok(!nextVisit('june', town).always);
});

test('a rider remembers the last ride: smooth, late, rough or left at the roadside', () => {
  const town = emptyTown(), { riders } = town.streetJobs;
  assert.equal(lastRide(freshRider()), null);
  assert.equal(riderLines('eli', nextVisit('eli', town), riders.eli).length, 3, 'nothing to bring up on the first ride');
  ride(town, 'greenHillsShuttle');
  assert.equal(lastRide(riders.eli), 'great');
  ride(town, 'greenHillsShuttle', { stars: 2, late: true });
  assert.equal(lastRide(riders.eli), 'late');
  ride(town, 'greenHillsShuttle', { stars: 1 });
  assert.equal(lastRide(riders.eli), 'rough');
  ride(town, 'greenHillsShuttle', { stars: 2, bumps: 6 });
  assert.equal(lastRide(riders.eli), 'rough', 'they counted the bumps');
  const lines = riderLines('eli', nextVisit('eli', town), riders.eli);
  assert.equal(lines[0].text, RIDERS.eli.recall.rough);
  assert.equal(lines.length, 4);
  const trust = riders.eli.trust;
  assert.equal(townAction(town, 0, { type: 'rider-left', id: 'greenHillsShuttle', reason: 'wrecked' }).status, 'logged');
  assert.equal(lastRide(riders.eli), 'left');
  assert.ok(riders.eli.trust < trust || trust === RIDERS.eli.need);
  assert.equal(townAction(town, 0, { type: 'rider-left', id: 'coffeeDelivery', reason: 'wrecked' }).status, 'unavailable');
  assert.equal(townAction(town, 0, { type: 'rider-left', id: 'parkShuttle', reason: 'aliens' }).status, 'unavailable');
  assert.equal(riderFarewell('eli', { stars: 2, onTime: false }), RIDERS.eli.ends.late);
  for (const [id, { ends }] of Object.entries(RIDERS)) {
    assert.equal(riderFarewell(id, { stars: 3, onTime: true }), ends.great);
    assert.equal(riderFarewell(id, { stars: 2, onTime: true }), ends.fair, id + ' does not praise a ride with knocks in it');
    assert.equal(new Set(Object.values(ends)).size, 4);
  }
});

test('trust opens each gift once, a rough driver gets there too, and leaving somebody never takes it back', () => {
  const town = emptyTown(), { riders } = town.streetJobs;
  assert.equal(ride(town, 'parkShuttle').known.number, true);
  assert.equal(ride(town, 'parkShuttle').known.gift, true, 'two perfect rides');
  assert.equal(ride(town, 'parkShuttle').known.gift, false);
  for (let i = 0; i < 20; i++) townAction(town, 0, { type: 'rider-left', id: 'parkShuttle', reason: 'canceled' });
  assert.equal(giftOpen(riders, 'nora'), true);
  let rides = 0;
  while (!giftOpen(riders, 'walt') && rides < 20) { ride(town, 'waplesRide', { stars: 1 }); rides++; }
  assert.equal(rides, RIDERS.walt.need);
});

test('what the gifts do: chapters, a price, a purse and a new fare', () => {
  const town = emptyTown(), jobs = town.streetJobs;
  // Walt and Eli
  assert.equal(bodyShopPrice(town, 40), 40);
  assert.equal(purseShare(town), 1);
  const purse = () => townAction(town, 0, { type: 'golf-purse', holes: [[4, 4], [3, 4]] }).delta;
  const plain = purse();
  jobs.riders.walt = { ...freshRider(), trust: 5 };
  jobs.riders.eli = { ...freshRider(), trust: 6 };
  assert.equal(bodyShopPrice(town, 40), BODY_SHOP_PRICE);
  assert.equal(purse(), Math.round(plain * 1.25));
  // Mae
  jobs.records.parkShuttle = { completed: 9, stars: 3, bestMs: 1 };
  assert.equal(streetJobOpen(STREET_JOBS.airportShuttle, jobs), true);
  assert.equal(streetJobOpen(STREET_JOBS.hangarRide, jobs), false);
  jobs.riders.mae = { ...freshRider(), trust: 4 };
  assert.equal(streetJobOpen(STREET_JOBS.hangarRide, jobs), true);
  // Nora and Dot
  for (const id of RIDER_CHAPTERS) {
    const { rider, steps, pay } = CHAPTERS[id];
    assert.equal(townAction(town, 0, { type: 'job-start', id }).status, 'unavailable', id + ' waits for trust');
    jobs.riders[rider] = { ...freshRider(), trust: RIDERS[rider].need };
    const before = town.tape.chapter;
    assert.equal(townAction(town, 0, { type: 'job-start', id }).status, 'started');
    assert.equal(readTown(JSON.parse(JSON.stringify(town))).active?.id, id, 'kept across a reload');
    let last;
    for (const [, station] of steps) last = station === 'bowling'
      ? townAction(town, 0, { type: 'score', id: 'bowling', score: 90, venue: 'lanes', job: { ...town.active } })
      : townAction(town, 0, { type: 'job-step', ...town.active });
    assert.deepEqual([last.status, last.delta], ['completed', pay]);
    assert.equal(town.tape.chapter, before, 'June’s own chapters stay where they were');
    assert.equal(townAction(town, 0, { type: 'job-start', id }).status, 'unavailable', 'paid once');
  }
  assert.deepEqual(readTown(JSON.parse(JSON.stringify(town))).tape.extras, RIDER_CHAPTERS);
  assert.notEqual(fieldSound('sisterTape', 'simpsonPark'), fieldSound('townVoices', 'simpsonPark'));
});

test('numbers go in the phone once a rider trusts you', () => {
  const town = emptyTown();
  assert.deepEqual(riderContacts(town), []);
  assert.deepEqual(riderContacts(undefined), []);
  town.streetJobs.riders.june = { ...freshRider(), trust: NUMBER_AT };
  assert.deepEqual(riderContacts(town).map((c) => [c.id, c.name]), [['rider:june', 'June Avery']]);
  assert.equal(riderCall({ id: 'tapeRide' }, RIDERS.june.visits[0].id, town).text, RIDERS.june.visits[0].reason, 'and they text you themselves');
  assert.equal(riderCall({ id: 'parkShuttle' }, 'signs', town), null);
  assert.equal(riderCall({ id: 'coffeeDelivery' }, undefined, town), null);
  for (const r of Object.values(RIDERS)) assert.ok(!CONTACTS.some((c) => c.number === r.number), r.name + ' has their own number');
});

test('the wallet pays the visit’s own rate and refuses one the rider never asked for', () => {
  const town = emptyTown();
  const near = ride(town, 'parkShuttle', { visit: 'signs' }).delta, far = ride(town, 'parkShuttle', { visit: 'photos' }).delta;
  assert.equal(far, Math.round(near * riderVisit('nora', 'photos').share));
  assert.equal(ride(town, 'parkShuttle', { visit: 'crossword' }).status, 'unavailable', 'that is Mae’s');
  assert.equal(ride(town, 'coffeeDelivery', { visit: 'signs' }).status, 'unavailable');
});

test('an old save has met nobody, and a damaged one is cleaned', () => {
  const old = readTown({ streetJobs: { records: { parkShuttle: { completed: 4, stars: 2, bestMs: 70000 } }, receipts: [], earned: 210 }, tape: { chapter: 5, side: 'pins', aired: ['pins'] } });
  assert.deepEqual(old.streetJobs.riders, {});
  assert.deepEqual(old.tape.extras, []);
  assert.equal(old.streetJobs.earned, 210);
  assert.equal(nextVisit('nora', old).id, 'signs');
  const cleaned = readRiders({ nora: { rides: -3, trust: 1e9, heard: ['signs', 'signs', 'nope', 4], last: { stars: 9, late: 1, bumps: 'x' } }, stranger: { rides: 2 }, dot: 7, eli: { rides: 1, trust: 2, last: { left: 'nonsense' } } });
  assert.deepEqual(cleaned.nora, { rides: 0, trust: 99, heard: ['signs'], last: { stars: 3, late: false, bumps: 0 } });
  assert.deepEqual(Object.keys(cleaned), ['nora', 'eli']);
  const town = emptyTown();
  ride(town, 'leagueShuttle', { stars: 2 });
  assert.deepEqual(readStreetJobs(JSON.parse(JSON.stringify(town.streetJobs))).riders, town.streetJobs.riders);
  assert.ok(isCloudKey('cta.wallet.v1'), 'the riders are in the wallet, which the online save carries');
});

test('a run counts knocks once each and carries the visit to the wallet', () => {
  const plan = visitPlan(world, plans.find((p) => p.id === 'parkShuttle'), RIDERS.nora.visits[0]);
  const run = new StreetJobRun(plan, 'ride-receipt-run1');
  const [x, z] = plan.stops[0].pos, car = { id: 'park:1', kind: 'car', x, z, y: plan.stops[0].y, speed: 0, heading: 0, health: 100 };
  const player = { mode: 'vehicle' };
  for (let i = 0; i < 70 && run.phase === 'pickup'; i++) run.step(1 / 60, player, car);
  for (const health of [90, 88, 88, 88, 80]) { car.health = health; run.step(1 / 60, player, car); }
  assert.equal(run.bumps, 2);
  Object.assign(car, { x: plan.stops[1].pos[0], z: plan.stops[1].pos[1], y: plan.stops[1].y });
  run.remember(car);
  let done;
  for (let i = 0; i < 70 && !done; i++) done = run.step(1 / 60, player, car);
  assert.deepEqual([done.action.visit, done.action.bumps], ['signs', 2]);
  assert.equal(recordStreetJob(readStreetJobs(), done.action, 1000).status, 'street-job-paid');
});
