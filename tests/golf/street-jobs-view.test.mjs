import assert from 'node:assert/strict';
import test from 'node:test';
import './three-register.mjs';
import { pickInteraction } from '../../public/golf/js/roam-core.js';
import { emptyTown } from '../../public/golf/js/town-progress.js';
import { StreetJobs } from '../../public/golf/js/street-jobs-view.js';
import { RIDERS } from '../../public/golf/js/street-riders.js';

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

const known = (id, trust, last = { stars: 3, late: false, bumps: 0 }) => ({ [id]: { rides: 2, trust, heard: [], last } });

test('a rider strolls while waiting, at their own pace, and comes to you when you are near', () => {
  const { r, jobs } = game();
  r.world.heightAt = () => 0;
  Object.assign(r.player, { x: 40, z: 0 });
  const seen = [], people = { add: (p) => seen.push(p) };
  for (let i = 0; i < 60 * 60; i++) { r.time += 1 / 60; jobs.drawWaiting(people, PLANS[0], PLANS[0].stops[0]); }
  const walked = seen.filter((p) => p.anim === 'walk');
  assert.ok(walked.length > 60 && walked.length < seen.length / 2, 'mostly standing about');
  assert.ok(seen.some((p) => p.anim === RIDERS.nora.walk.stand));
  const far = Math.max(...seen.map((p) => Math.hypot(p.x + 3, p.z)));
  assert.ok(Math.abs(far - RIDERS.nora.walk.stroll) < 0.1);
  for (let i = 1; i < seen.length; i++) assert.ok(Math.hypot(seen[i].x - seen[i - 1].x, seen[i].z - seen[i - 1].z) <= RIDERS.nora.walk.pace / 60 + 1e-6, 'never jumps');
  Object.assign(r.player, { x: -3, z: 4 });
  for (let i = 0; i < 60 * 8; i++) { r.time += 1 / 60; jobs.drawWaiting(people, PLANS[0], PLANS[0].stops[0]); }
  const last = seen.at(-1);
  assert.ok(Math.hypot(last.x + 3, last.z) < 0.1 && last.anim === 'idle', 'back at the bay');
  assert.ok(Math.abs(Math.abs(last.heading) - Math.PI) < 0.1, 'facing you');
  // With nowhere to stroll they stay put.
  r.env.blocked = () => true;
  assert.deepEqual(jobs.strollEnd(PLANS[0].stops[0], 3), [-3, 0]);
});

test('the rider greets you with the last ride, and says one thing at a time', () => {
  const { r, jobs, said } = game();
  jobs.trip = (plan) => ({ ...plan, visit: 'signs' });
  Object.assign(r.wallet.town.streetJobs, { riders: known('nora', 2, { stars: 2, late: true, bumps: 0 }) });
  jobs.begin(jobs.trip(PLANS[0]));
  Object.assign(jobs.run, { phase: 'driving', index: 1, vehicleId: 'v' });
  const spoke = [];
  for (let i = 0; i < 60 * 40; i++) { r.time += 1 / 60; r.player.z = i / 6; const n = said.length; jobs.chatter(); if (said.length > n) spoke.push([r.time, said.at(-1)]); }
  assert.equal(spoke.length, 4);
  assert.ok(spoke[0][1].includes(RIDERS.nora.recall.late));
  for (let i = 1; i < spoke.length; i++) assert.ok(spoke[i][0] - spoke[i - 1][0] >= 6, 'never over themselves');
});

test('leaving a rider in the car is remembered; giving up at the bay is not', async () => {
  const { r, jobs } = game();
  const sent = [];
  r.wallet.updateTown = async (a) => { sent.push(a); return {}; };
  jobs.begin(PLANS[0]);
  jobs.end('canceled');
  assert.equal(sent.length, 0, 'they never got in');
  jobs.begin(PLANS[0]);
  jobs.run.vehicleId = 'v';
  jobs.end('canceled');
  assert.deepEqual(sent.splice(0), [{ type: 'rider-left', id: 'parkShuttle', reason: 'canceled' }]);
  // Wrecked: they wait for your second try first.
  jobs.begin(PLANS[0]);
  jobs.run.vehicleId = 'v';
  jobs.end('wrecked');
  assert.equal(sent.length, 0);
  r.time = jobs.retry.until + 1;
  r.hud.overlayOpen = true;
  jobs.step(1 / 60);
  assert.deepEqual(sent.splice(0), [{ type: 'rider-left', id: 'parkShuttle', reason: 'wrecked' }]);
  jobs.begin(PLANS[2]);
  jobs.run.vehicleId = 'v';
  jobs.end('canceled');
  assert.equal(sent.length, 0, 'a parcel does not mind');
});

test('riders’ own cars are theirs: never lent by the courier, and Dot’s only after her chapter', () => {
  const { car } = RIDERS.dot;
  const { r, jobs } = game([{ id: car.id, x: 6, z: 0 }, { id: 'park:4', x: 60, z: 0 }]);
  assert.equal(jobs.spareCar('ride', [6, 0]).id, 'park:4');
  assert.equal(jobs.canBorrow(car.id), false);
  r.wallet.town.tape.extras = ['gutterGals'];
  assert.equal(jobs.canBorrow(car.id), true);
  assert.equal(jobs.canBorrow(RIDERS.walt.car.id), false);
});

test('the ride that earns a gift opens its chapter and gives you a number; June’s next chapter starts at her stop', () => {
  const { r, jobs } = game();
  const started = [], texts = [];
  r.town.tapeView = { available: true, start: (id) => started.push(id) };
  r.phone = { later: (_, fn) => fn(), text: (from) => texts.push(from) };
  jobs.thanks({ rider: 'nora', number: true, gift: true }, { visit: 'signs' });
  assert.deepEqual(started.splice(0), ['sisterTape']);
  assert.deepEqual(texts.splice(0), [RIDERS.nora.name, RIDERS.nora.name]);
  jobs.thanks({ rider: 'nora', number: false, gift: false }, { visit: 'signs' });
  assert.deepEqual([started.length, texts.length], [0, 0]);
  const hers = RIDERS.june.visits.find((v) => v.always);
  jobs.thanks({ rider: 'june', number: false, gift: false }, { visit: hers.id });
  assert.equal(started.splice(0).length, 1);
  r.town.state.active = { id: 'market' };
  jobs.thanks({ rider: 'june', number: false, gift: false }, { visit: hers.id });
  assert.equal(started.length, 0, 'never over a job in hand');
});

/** Just enough of a page for h() (hud-roam.js) to build the menu. */
class Node {
  constructor(tag) { Object.assign(this, { tag, kids: [], attrs: {}, on: {}, classList: { add() {} } }); }
  append(...kids) { this.kids.push(...kids); }
  prepend(...kids) { this.kids.unshift(...kids); }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(k, f) { this.on[k] = f; }
  all(tag) { return [this, ...this.kids.flatMap((k) => k.all?.(tag) ?? [])].filter((n) => n.tag === tag); }
  get words() { return [this.textContent ?? '', ...this.kids.map((k) => k.words ?? '')].join(' '); }
}

test('the Street jobs page gives each rider’s reason, and every open fare can be taken from it', () => {
  const { r, jobs } = game();
  const had = globalThis.document;
  globalThis.document = { createElement: (tag) => new Node(tag) };
  try {
    let page;
    r.wallet.refresh = () => {};
    r.town.show = (_, content) => { page = new Node('page'); page.append(...content.filter(Boolean)); r.town.panel = page; };
    jobs.trip = (plan) => ({ ...plan, visit: plan.id === 'parkShuttle' ? 'signs' : undefined, situation: plan.type === 'cargo' ? 'tender' : undefined });
    const taken = [];
    jobs.start = (plan) => taken.push(plan.id);
    r.wallet.town.streetJobs.riders = known('nora', 2);
    jobs.menu();
    const [park, hills] = page.all('article');
    assert.ok(park.words.includes(RIDERS.nora.visits[0].reason));
    assert.match(park.words, /2 rides with Nora · trust 2 of 5/);
    assert.match(hills.words, /Unlocks after 1 more trip/);
    const buttons = page.all('button').filter((b) => b.attrs['aria-label']?.startsWith('Take job'));
    assert.equal(buttons.length, 2);
    for (const b of buttons) { assert.equal('disabled' in b.attrs, false, b.attrs['aria-label']); b.on.click(); }
    assert.deepEqual(taken, ['parkShuttle', 'coffeeDelivery']);
    r.heatState.level = 1;
    jobs.menu();
    assert.ok(page.all('button').filter((b) => b.attrs['aria-label']?.startsWith('Take job')).every((b) => 'disabled' in b.attrs));
  } finally { globalThis.document = had; }
});

test('the trust goal points at people, not parcels, and at nobody whose trust you have', () => {
  const { r, jobs } = game();
  assert.equal(jobs.nearestOffer(300, 0).id, 'coffeeDelivery');
  assert.equal(jobs.nearestOffer(300, 0, true).id, 'parkShuttle');
  r.wallet.town.streetJobs.riders = known('nora', 5);
  assert.equal(jobs.nearestOffer(300, 0, true), null);
});

test('a rider complains about the driving three times at most, never in the same words, and does not praise a rough trip', () => {
  const { r, jobs, said } = game();
  const trip = (visit, condition) => {
    said.length = 0;
    jobs.trip = (plan) => ({ ...plan, visit });
    jobs.begin(jobs.trip(PLANS[0]));
    Object.assign(jobs.run, { phase: 'driving', index: 1, vehicleId: 'v', condition, jolt: 'swerve' });
    let spoke = -Infinity;
    for (let i = 0; i < 60 * 120; i++) {
      r.time += 1 / 60; r.player.z = i / 18;
      const n = said.length; jobs.chatter();
      if (said.length > n) { assert.ok(r.time - spoke > 4, 'each line is heard out: ' + said.at(-1)); spoke = r.time; }
    }
    return said.filter(Boolean);
  };
  const tender = RIDERS.nora.visits.find((v) => v.situation === 'tender');
  const rough = trip(tender.id, 30), smooth = trip(tender.id, 95);
  assert.equal(new Set(rough).size, rough.length, 'nothing twice');
  assert.equal(rough.length, 2 + 3);
  assert.ok(!rough.some((t) => t.includes(tender.lines[1])));
  assert.ok(smooth.some((t) => t.includes(tender.lines[1])));
});

test('the price of a rush starts at the plain fare, which is what arriving late pays', () => {
  const { jobs } = game();
  const plain = jobs.pays(PLANS[0]), rush = jobs.pays({ ...PLANS[0], situation: 'hurry' }), tender = jobs.pays({ ...PLANS[0], situation: 'tender' });
  assert.equal(rush[0], plain[0]);
  assert.ok(rush[1] > plain[1] && tender[0] > plain[0]);
});

test('a job taken at the wheel of a wreck still lends you a car, and says why you need one', () => {
  const { r, jobs } = game([{ id: 'park:4', x: 12, z: 0 }]);
  r.town.atlas = { routeFor: () => null };
  r.player.mode = 'vehicle';
  r.car = { id: 'own:5', kind: 'car', x: 90, z: 1, y: 0, heading: 0, speed: 0, health: 0, wrecked: true, driver: 'me' };
  r.vehicles.set('own:5', r.car);
  r.lastRide = 'own:5';
  Object.assign(r.player, { x: 90 });
  jobs.run = { active: true, phase: 'pickup', plan: PLANS[0], stop: PLANS[0].stops[0], index: 0, hold: 0, away: 0, condition: 100, secondsLeft: 90 };
  jobs.lend();
  assert.equal(jobs.lent, 'park:4');
  assert.deepEqual(jobs.objective().pos, [12, 0]);
  assert.match(jobs.objective().text, /^This car is wrecked\. Take the marked car, it is lent to you/);
  Object.assign(r.car, { kind: 'cart', wrecked: false, health: 100 });
  assert.match(jobs.objective().text, /^This will not do for the job\. /);
  // In a car that will do, nothing is lent and the way leads to the rider.
  jobs.lent = null;
  Object.assign(r.car, { kind: 'car' });
  jobs.lend();
  assert.equal(jobs.lent, null);
});

test('a trip that breaks off also moves the complaints on, so the next try does not repeat them', () => {
  const { r, jobs } = game([{ id: 'own:5', x: 0, z: 0 }]);
  Object.assign(r.town, { atlas: { routeFor: () => null } });
  jobs.lapse = () => {};
  jobs.run = { plan: PLANS[0], stop: PLANS[0].stops[1], vehicleId: 'own:5' };
  jobs.changed({ type: 'ended', reason: 'expired' });
  jobs.run = { plan: PLANS[0], stop: PLANS[0].stops[0], vehicleId: null };
  jobs.changed({ type: 'ended', reason: 'canceled' });
  assert.equal(jobs.broken, 1, 'only the one with the rider aboard was heard');
});
