import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../../public/golf/js/car-theft-rules.js';
import { theftOffset, theftPose } from '../../public/golf/js/car-theft-pose.js';

const ids = (n, prefix = 'park:') => Array.from({ length: n }, (_, i) => `${prefix}${i}`);
const share = (list, f) => list.filter(f).length / list.length;
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test('parked cars: most are locked, some open, a few with keys; keys are likelier in rural driveways', () => {
  const town = ids(4000).map((id) => R.parkedLock(id, { kind: 'car' }));
  const rural = ids(4000).map((id) => R.parkedLock(id, { kind: 'car', driveway: true, rural: true }));
  assert.ok(share(town, (l) => l === 'locked') > 0.8);
  assert.ok(share(town, (l) => l === 'unlocked') > 0.07);
  assert.ok(share(town, (l) => l === 'keys') > 0.01 && share(town, (l) => l === 'keys') < 0.07);
  assert.ok(share(rural, (l) => l === 'keys') > 0.15);
  assert.ok(share(rural, (l) => l === 'keys') > 3 * share(town, (l) => l === 'keys'));
  // Stable per car, police always locked.
  assert.equal(R.parkedLock('park:7'), R.parkedLock('park:7'));
  assert.ok(ids(200).every((id) => R.parkedLock(id, { kind: 'police', rural: true }) === 'locked'));
});

test('alarms: a smash always trips a fitted alarm, hotwiring sometimes, none on carts', () => {
  const list = ids(2000);
  for (const id of list) {
    assert.equal(R.alarmTrips(id, 'car', 'smash'), R.hasAlarm(id, 'car'));
    if (!R.hasAlarm(id, 'car')) assert.equal(R.alarmTrips(id, 'car', 'hotwire'), false);
  }
  const fitted = list.filter((id) => R.hasAlarm(id, 'car'));
  const tamper = share(fitted, (id) => R.alarmTrips(id, 'car', 'hotwire'));
  assert.ok(tamper > 0.3 && tamper < 0.6, `hotwire trips ${tamper}`);
  assert.ok(list.every((id) => !R.hasAlarm(id, 'cart')));
  assert.ok(share(list, (id) => R.hasAlarm(id, 'coupe')) > share(list, (id) => R.hasAlarm(id, 'truck')));
});

test('which theft: traffic is jacked (at gunpoint when armed), a broken window opens from inside, carts and helicopters are not stolen', () => {
  assert.equal(R.theftKind({ id: 'traffic:3', kind: 'car', traffic: true }), 'jack');
  assert.equal(R.theftKind({ id: 'traffic:3', kind: 'car', traffic: true, armed: true }), 'gunpoint');
  assert.equal(R.theftKind({ id: 'park:1', kind: 'car', lock: 'locked', broken: true }), 'unlocked');
  assert.equal(R.theftKind({ id: 'park:1', kind: 'car', lock: 'keys' }), 'keys');
  assert.equal(R.theftKind({ id: 'park:1', kind: 'cart' }), null);
  assert.equal(R.theftKind({ id: 'park:1', kind: 'heli' }), null);
});

test('a car can be jacked only when stopped or crawling', () => {
  assert.ok(R.canJack(0));
  assert.ok(R.canJack(-1.5));
  assert.ok(R.canJack(R.THEFT.jackSpeed));
  assert.ok(!R.canJack(R.THEFT.jackSpeed + 0.1));
  assert.ok(!R.canJack(-12));
  assert.ok(R.canJack(NaN)); // no speed known: treated as stopped
});

test('occupants: a driver look within the palette, 0..3 passengers, limited by seats', () => {
  const sizes = [5, 4, 8, 6];
  let solo = 0;
  for (let i = 0; i < 500; i++) {
    const o = R.occupants(i, sizes);
    assert.equal(o.driver.length, 4);
    o.driver.forEach((v, k) => assert.ok(Number.isInteger(v) && v >= 0 && v < sizes[k]));
    assert.ok(o.passengers.length <= 3);
    if (!o.passengers.length) solo++;
    assert.ok(R.occupants(i, sizes, 2).passengers.length <= 1);
  }
  assert.ok(solo / 500 > 0.5, 'most drive alone');
  assert.deepEqual(R.occupants(42, sizes), R.occupants(42, sizes));
});

test('victims: nobody fights a gun; reactions are peds.js victimOfCrime reacts', () => {
  const reacts = new Set(['flee', 'cower', 'call', 'confront']);
  for (const id of ids(300, 'traffic:')) {
    assert.ok(reacts.has(R.victimReaction(id)));
    assert.equal(R.victimReaction(id, { gunpoint: true }), 'confront'); // hands up while aimed at, then run
    assert.notEqual(R.victimReaction(id, { gunpoint: true, passenger: true }), 'confront');
  }
});

test('beats: beatAt walks the phases in order; plan() picks the seated variant for bodies without door swing', () => {
  const b = R.BEATS.locked;
  assert.equal(R.beatAt(b, 0).phase, 'handle');
  assert.equal(R.beatAt(b, R.beatStart(b, 'hotwire') + 0.01).phase, 'hotwire');
  const total = b.reduce((s, [, d]) => s + d, 0);
  assert.equal(R.beatAt(b, total + 0.01).phase, null);
  const mid = R.beatAt(b, R.beatStart(b, 'hotwire') + R.THEFT.hotwire / 2);
  assert.ok(near(mid.k, 0.5, 1e-6));
  // A zero-length beat (gunpoint walk-in) is reached exactly at its start.
  const g = R.BEATS.gunpoint;
  assert.equal(R.beatAt(g, R.beatStart(g, 'walkin')).phase, 'walkin');
  assert.equal(R.beatStart(b, 'nope'), -1);
  assert.equal(R.plan('locked', true), 'locked');
  assert.equal(R.plan('locked', false), 'lockedIn');
  assert.equal(R.plan('keys', false), 'keys');
  assert.equal(R.plan('jack', false), 'jack');
  for (const kind of Object.keys(R.BEATS)) {
    const phases = R.BEATS[kind].map(([p]) => p);
    if (kind.startsWith('bike')) assert.ok(!phases.includes('getin') && !phases.includes('close'), kind); // no door: a leg over follows the last beat
    else assert.ok(phases.includes('getin') && phases.includes('close'), kind);
  }
  // The get-in itself (to the door, in, door shut) stays within a couple of seconds.
  for (const kind of ['keys', 'jack', 'gunpoint']) {
    const t = R.BEATS[kind].filter(([p]) => p !== 'standoff' && p !== 'surrender' && p !== 'ignition').reduce((s, [, d]) => s + d, 0);
    assert.ok(t >= 0.8 && t <= 4, `${kind} ${t}`);
  }
});

test('cancel: the walk up always; a break-in until the thief commits; a carjack once at the car never', () => {
  assert.ok(R.cancellable('locked', 'approach'));
  assert.ok(R.cancellable('locked', 'hotwire'));
  assert.ok(R.cancellable('locked', 'rise'));
  assert.ok(!R.cancellable('locked', 'getin'));
  assert.ok(!R.cancellable('lockedIn', 'hotwire'));
  assert.ok(R.cancellable('jack', 'approach'));
  assert.ok(!R.cancellable('jack', 'grab'));
  assert.ok(!R.cancellable('gunpoint', 'surrender'));
  assert.ok(!R.cancellable('nope', 'approach'));
});

test('alarm pulse: horn and lamps together, on and off, stopping after alarmSeconds', () => {
  const on = R.alarmPulse(0.1), off = R.alarmPulse(R.THEFT.hornOn + 0.05);
  assert.deepEqual(on, { horn: true, lamps: true });
  assert.equal(off.horn, false);
  assert.equal(R.alarmPulse(R.THEFT.alarmSeconds + 0.1), null);
  assert.equal(R.alarmPulse(-1), null);
});

test('geometry: carWorld and carLocal are inverses; the stand point is beside the driver door, facing the car', () => {
  const v = { x: 12, z: -40, heading: 0.7 };
  const [x, z] = R.carWorld(v, 1.3, -0.8);
  const [a, c] = R.carLocal(v, x, z);
  assert.ok(near(a, 1.3) && near(c, -0.8));
  // Heading 0 faces north (-z): forward is -z, right is +x.
  const n = { x: 0, z: 0, heading: 0 };
  const [fx, fz] = R.carWorld(n, 1, 0);
  assert.ok(near(fx, 0) && near(fz, -1));
  const [rx, rz] = R.carWorld(n, 0, 1);
  assert.ok(near(rx, 1) && near(rz, 0));
  const spec = { width: 1.8, length: 4.6 };
  const [sx, sz, sh] = R.standPoint(n, spec, { side: -1, seatAlong: 0.2 });
  assert.ok(near(sx, -(0.9 + R.THEFT.standOut)) && near(sz, -(0.2 - R.THEFT.handleBack)));
  assert.ok(near(Math.sin(sh), 1)); // faces east, toward the car
  assert.ok(near(R.headingTo(0, 0, 0, -5), 0) && near(R.headingTo(0, 0, 5, 0), Math.PI / 2));
  // From the far side the path goes round an end of the car, never across it.
  const path = R.approachPath(n, spec, 2.5, 0.3, [sx, sz]);
  assert.ok(path.length === 3);
  for (const [px, pz] of path.slice(0, -1)) assert.ok(Math.abs(R.carLocal(n, px, pz)[0]) > spec.length / 2);
  assert.equal(R.approachPath(n, spec, -3, 1, [sx, sz]).length, 1);
});

test('walkIntent: the move keys that walk a world direction for a camera yaw', () => {
  // Camera yaw 0 looks north (-z): forward walks north, strafe right walks east.
  assert.deepEqual(Object.values(R.walkIntent(0, -2, 0)).map((v) => Math.round(v)), [1, 0]);
  assert.deepEqual(Object.values(R.walkIntent(3, 0, 0)).map((v) => Math.round(v)), [0, 1]);
  const w = R.walkIntent(1, 1, 1.1);
  assert.ok(near(Math.hypot(w.forward, w.strafe), 1));
});

test('severity: a gunpoint carjack outweighs a jack, which outweighs a theft; police or a crowd add one', () => {
  assert.ok(R.severity('gunpoint') > R.severity('jack'));
  assert.ok(R.severity('jack') > R.severity('locked'));
  assert.equal(R.severity('locked', { police: true }), R.severity('locked') + 1);
  assert.equal(R.severity('locked', { witnesses: 5 }), R.severity('locked') + 1);
  assert.ok(R.severity('gunpoint', { police: true }) <= 3);
});

test('HotList: hot for hotFor seconds, a sighting reported at most every 25 s, pruned when cold', () => {
  const h = new R.HotList();
  h.mark('park:1', 10);
  assert.ok(h.isHot('park:1', 10 + R.THEFT.hotFor - 1));
  assert.ok(!h.isHot('park:1', 10 + R.THEFT.hotFor + 1));
  assert.ok(h.spot('park:1', 20));
  assert.ok(!h.spot('park:1', 30));
  assert.ok(h.spot('park:1', 46));
  assert.ok(!h.spot('park:2', 46));
  h.prune(10_000);
  assert.equal(h.cars.size, 0);
});

test('pose: offsets and poses are finite through every phase, with no allocation of their own', () => {
  const out = [0, 0];
  const phases = new Set(Object.values(R.BEATS).flatMap((b) => b.map(([p]) => p)));
  for (const phase of phases) {
    for (const k of [0, 0.25, 0.5, 1]) {
      assert.equal(theftOffset(phase, k, out), out);
      assert.ok(out.every(Number.isFinite), phase);
      // people.js ring pose fields: arm/leg swing pairs, elbow and knee bends, torso and head turns, body height.
      const p = { armL: [0, 0], armR: [0, 0], legL: [0, 0], legR: [0, 0], elbowL: 0, elbowR: 0, kneeL: 0, kneeR: 0, torsoRx: 0, torsoRy: 0, headRx: 0, headRy: 0, bodyY: 0 };
      theftPose(p, phase, k, 1.3, { locked: true, crouch: 1 });
      for (const v of Object.values(p)) assert.ok([v].flat().every(Number.isFinite), phase);
    }
  }
});
