// Crimes, witnesses, delayed 911 calls, the search area and reckless driving (police-crime.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CRIMES, crimeKind, witnessesOf, CrimeDesk, SearchArea, SEARCH, recklessNearPolice } from '../../public/golf/js/police-crime.js';
import { HEAT, starsFor, heatForStars, reportPoints, newHeat, heatStep } from '../../public/golf/js/wanted.js';

const fixed = (v) => () => v;

test('crime kinds and aliases from every caller resolve to one table', () => {
  assert.equal(crimeKind('gunshot'), 'gunshot');
  assert.equal(crimeKind('shot'), 'gunshot'); // roam.js heat event
  assert.equal(crimeKind('theft'), 'carTheft');
  assert.equal(crimeKind('car-theft'), 'carTheft');
  assert.equal(crimeKind('fire'), 'arson');
  assert.equal(crimeKind('train-hijack'), 'trainHijack');
  assert.equal(crimeKind('jaywalking'), null);
  assert.equal(crimeKind(42), null);
  for (const [k, c] of Object.entries(CRIMES)) {
    assert.ok(c.points > 0, k);
    assert.ok(c.delay[0] <= c.delay[1], k);
    assert.ok(typeof c.label === 'string' && c.label.length > 3, k);
  }
});

test('witnesses see with a clear line, hear gunfire round corners, and the downed do not count', () => {
  const civilians = [{ x: 20, z: 0 }, { x: 0, z: 100 }, { x: 5, z: 0, state: 'down' }];
  const wall = (ax, az, bx, bz) => !(Math.min(az, bz) < 50 && Math.max(az, bz) > 50); // a wall across z = 50
  const shots = witnessesOf('gunshot', 0, 0, { civilians, clear: wall });
  assert.equal(shots.civilians, 2, 'the gunshot is heard 100 m away through the wall');
  const theft = witnessesOf('carTheft', 0, 0, { civilians, clear: wall });
  assert.equal(theft.civilians, 1, 'a quiet theft is only seen');
  const cops = witnessesOf('carTheft', 0, 0, { officers: [{ x: 0, z: 110 }], clear: () => true });
  assert.equal(cops.officers, 1, 'an officer sees from 110 m with a clear line');
  assert.equal(witnessesOf('carTheft', 0, 0, { officers: [{ x: 0, z: 110 }], clear: wall }).officers, 0);
});

test('an officer radios a crime in at once; a civilian phones it in after a delay', () => {
  const desk = new CrimeDesk({ rng: fixed(0.5) });
  const radio = desk.report('carTheft', 0, 0, 1, { officers: 1 });
  assert.equal(radio.status, 'radioed');
  assert.equal(radio.delay, 0);
  assert.equal(desk.step(0).length, 1);
  const call = desk.report('carTheft', 300, 0, 1, 1);
  assert.equal(call.status, 'calling');
  assert.ok(call.delay >= CRIMES.carTheft.delay[0] && call.delay <= CRIMES.carTheft.delay[1]);
  assert.equal(desk.step(call.delay - 0.5).length, 0, 'not yet');
  const due = desk.step(1);
  assert.equal(due.length, 1);
  assert.equal(due[0].by, 'caller');
  // More callers ring sooner.
  const crowd = new CrimeDesk({ rng: fixed(0.5) }).report('carTheft', 0, 0, 1, 5);
  assert.ok(crowd.delay < call.delay);
});

test('nobody about: a body or a fire is found later, a quiet theft never', () => {
  const desk = new CrimeDesk({ rng: fixed(0.5) });
  assert.equal(desk.report('carTheft', 0, 0, 1, 0).status, 'unseen');
  const body = desk.report('kill', 0, 0, 1, 0);
  assert.equal(body.status, 'discovery');
  assert.ok(body.delay > 20);
  const fire = desk.report('arson', 500, 0, 1, 0);
  assert.equal(fire.status, 'discovery');
  assert.equal(desk.report('nonsense', 0, 0).status, 'ignored');
});

test('calls about one incident merge; severity scales the points', () => {
  const desk = new CrimeDesk({ rng: fixed(0) });
  desk.report('gunshot', 0, 0, 1, 2);
  desk.report('gunshot', 10, 5, 1, 2);
  desk.report('gunshot', 400, 0, 1, 2);
  assert.equal(desk.pending.length, 2);
  assert.equal(desk.pending[0].count, 2);
  assert.ok(desk.pending[0].points > CRIMES.gunshot.points);
  const big = new CrimeDesk({ rng: fixed(0) }).report('arson', 0, 0, 2, 3);
  assert.equal(big.points, CRIMES.arson.points * 2);
  const capped = new CrimeDesk({ rng: fixed(0) }).report('arson', 0, 0, 99, 3);
  assert.equal(capped.points, CRIMES.arson.points * 4);
});

test('stars rise with heat and map onto the networked 0..3 level', () => {
  assert.equal(starsFor(0), 0);
  for (let s = 1; s <= 5; s++) {
    assert.equal(starsFor(heatForStars(s)), s, `stars ${s}`);
    assert.equal(starsFor(heatForStars(s) - 0.01), s - 1);
  }
  const heat = newHeat();
  reportPoints(heat, heatForStars(5) + 10);
  assert.equal(starsFor(heat.value), 5);
  assert.equal(heat.level, 3, 'the wire level tops out at 3');
  assert.ok(heat.value <= HEAT.max);
});

test('heat cools slower hiding inside the search area (heat.cool)', () => {
  const a = newHeat(), b = newHeat();
  reportPoints(a, 60);
  reportPoints(b, 60);
  b.cool = 0.4;
  for (let i = 0; i < 400; i++) { heatStep(a, 0.1); heatStep(b, 0.1); }
  assert.ok(b.value > a.value + 20, `${b.value} vs ${a.value}`);
});

test('the search area follows a seen suspect, drifts the way they went, widens then tightens', () => {
  const sa = new SearchArea();
  sa.update(0.1, { stars: 3, seen: true, suspect: { x: 0, z: 0, vx: 0, vz: -20 } });
  assert.ok(sa.active);
  assert.equal(sa.r, SEARCH.radius[3] * SEARCH.seenShare);
  // Lost: it drifts north (the suspect's heading) and widens.
  for (let i = 0; i < 80; i++) sa.update(0.1, { stars: 3, seen: false, suspect: { x: 500, z: 500 } });
  assert.ok(sa.z < -60, `drifted to ${sa.z}`);
  assert.ok(sa.r > SEARCH.radius[3] * 0.9);
  for (let i = 0; i < 800; i++) sa.update(0.1, { stars: 3, seen: false, suspect: { x: 500, z: 500 } });
  assert.ok(sa.r < SEARCH.radius[3] * 0.75, 'tightens as the sweep goes on');
  // Outside it long enough: extra cooling.
  assert.ok(!sa.contains(500, 500));
  assert.ok(sa.extraCooling(0.1, HEAT.decay) > 0);
  // A fresh report recentres it.
  sa.update(0.1, { stars: 3, seen: false, report: [900, 900] });
  assert.ok(sa.contains(900, 900));
  sa.update(0.1, { stars: 0 });
  assert.equal(sa.active, false);
});

test('reckless driving is noticed only past a cop at speed, with a cooldown', () => {
  const state = { t: 0 };
  const cops = [{ x: 30, z: 0 }];
  assert.equal(recklessNearPolice({ x: 0, z: 0, speed: 15 }, cops, state, 0.1), null);
  assert.equal(recklessNearPolice({ x: 0, z: 0, speed: 30 }, cops, state, 0.1), 'reckless');
  assert.equal(recklessNearPolice({ x: 0, z: 0, speed: 30 }, cops, state, 0.1), null, 'cooldown');
  assert.equal(recklessNearPolice({ x: 0, z: 0, speed: 30 }, cops, { t: 0 }, 0.1, () => false), null, 'no line of sight');
});

test('911 calls with no crime name a nature; anything else is a plain request for an officer', async () => {
  const { callNature, CALL_NATURES } = await import('../../public/golf/js/police-crime.js');
  assert.equal(callNature('shots heard'), 'shots');
  assert.equal(callNature('Suspicious person'), 'suspicious');
  assert.equal(callNature('there is a suspicious vehicle outside'), 'suspicious');
  assert.equal(callNature(null), 'check');
  assert.equal(callNature('my cat is up a tree'), 'check');
  assert.equal(CALL_NATURES.shots.urgent, true);
  assert.equal(CALL_NATURES.suspicious.urgent, false);
  assert.equal(crimeKind('shots heard'), null, 'a call nature is not a crime by the player');
});

test('a late 911 call joins the report already sent (no second heat) and can add the car', async () => {
  const { reportVehicle, sameVehicle } = await import('../../public/golf/js/police-crime.js');
  const desk = new CrimeDesk({ rng: () => 0.5 });
  const first = desk.report('carTheft', 10, 10, 1, { civilians: 2 }, { offender: 'p1' });
  assert.equal(first.status, 'calling');
  let out = [];
  for (let t = 0; t < 120 && !out.length; t += 0.5) out = desk.step(0.5);
  assert.equal(out.length, 1, 'the first report goes out');
  assert.equal(out[0].vehicle, null);
  const late = desk.report('carTheft', 25, 5, 1, 1, { offender: 'p1', immediate: true, vehicle: { kind: 'suv', colour: 0xaa2222, plate: ' CTA 4K2 ' } });
  assert.equal(late.status, 'merged');
  assert.equal(late.points, 0);
  assert.equal(desk.pending.length, 0, 'no second report');
  assert.equal(desk.filed[0].vehicle.plate, 'CTA 4K2');
  assert.equal(desk.filed[0].described, true);
  // A fresh crime by someone else, or much later, is its own report.
  assert.equal(desk.report('carTheft', 25, 5, 1, 1, { offender: 'p2', immediate: true }).status, 'calling');
  desk.step(200);
  assert.equal(desk.report('carTheft', 25, 5, 1, 1, { offender: 'p1', immediate: true }).status, 'calling');
  // The car in a report.
  assert.equal(reportVehicle(null), null);
  assert.equal(reportVehicle({ colour: 'red' }), null);
  assert.deepEqual(reportVehicle({ kind: 'car', colour: 0x123456, id: 'traffic-4' }), { kind: 'car', colour: 0x123456, plate: null, id: 'traffic-4' });
  assert.ok(sameVehicle({ id: 'traffic-4' }, { id: 'traffic-4', kind: 'car' }));
  assert.ok(sameVehicle({ plate: 'abc 1' }, { id: 'x', plate: 'ABC 1' }));
  assert.ok(sameVehicle({ kind: 'car', colour: 0x123456 }, { kind: 'car', colour: 0x123456 }), 'by description');
  assert.ok(!sameVehicle({ kind: 'car', colour: 0x123456, id: 'traffic-4' }, { id: 'traffic-5', kind: 'car', colour: 0x123456 }), 'an id rules out look-alikes');
  // A pending report keeps the first car description it is given.
  const d2 = new CrimeDesk({ rng: () => 0.5 });
  d2.report('carjack', 0, 0, 1, 1, { offender: 'p1', vehicle: { kind: 'coupe', colour: 0xffffff } });
  d2.report('carjack', 3, 0, 1, 1, { offender: 'p1', vehicle: { kind: 'truck', colour: 0 } });
  assert.equal(d2.pending.length, 1);
  assert.equal(d2.pending[0].vehicle.kind, 'coupe');
});

test('a report that says which way the suspect went drifts the search area that way', () => {
  const still = new SearchArea();
  const told = new SearchArea();
  still.update(0.1, { stars: 3, seen: false, report: [0, 0] });
  told.update(0.1, { stars: 3, seen: false, report: [0, 0, 25, 0] });
  for (let i = 0; i < 100; i++) {
    still.update(0.1, { stars: 3, seen: false, suspect: { x: 400, z: 0 } });
    told.update(0.1, { stars: 3, seen: false, suspect: { x: 400, z: 0 } });
  }
  assert.ok(Math.abs(still.x) < 1e-9, 'no direction: stays on the report');
  assert.ok(told.x > 100, `drifted east to ${told.x.toFixed(0)}`);
  assert.ok(told.contains(250, 0));
});
