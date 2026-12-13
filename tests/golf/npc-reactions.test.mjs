// Street reactions in peds.js: a drawn gun (noticed, backed away from, hands up when aimed at),
// gunfire (cowering, running, 911 calls), cars mounting the sidewalk and crashes (dodging, gawking),
// and the reaction bits carried in snapshots.
import assert from 'node:assert/strict';
import test from 'node:test';
import { SURFACE } from '../../public/golf/js/config.js';
import { Peds, pedestrianAnimation, pedestrianMover } from '../../public/golf/js/peds.js';

const look = [0, 0, 0, 0];
const sidewalk = [{ kind: 'sidewalk', pts: [[4.2, -60], [4.2, 60]] }];
const world = {
  inBounds: () => true,
  heightAt: () => 240,
  surfaceAt: (x) => x < 3.6 ? SURFACE.ROAD : SURFACE.ROUGH,
  buildingAt: () => null,
};
const headingTo = (from, x, z) => Math.atan2(x - from.x, from.z - z);
const angleGap = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** A crowd of walkers on the sidewalk: entries are [id, z, dir]. */
function crowd(people) {
  const peds = new Peds(sidewalk, world, { rng: () => 0.25 });
  peds.applySnapshot(people.map(([id, z, dir = 1]) => [id, 4.2, z, dir > 0 ? Math.PI : 0, 0, look, 0, 60 + z, dir, 20, 0]));
  peds.max = peds.peds.length; // no spawning around the test players
  return peds;
}
const byId = (peds, id) => peds.peds.find((p) => p.id === id);
const run = (peds, seconds, ctx = {}) => {
  for (let t = 0; t < seconds - 1e-9; t += 0.05) peds.step(0.05, ctx);
};
const gunman = (x, z, aim = null) => ({ id: 'p7', onFoot: true, x, y: 240, z, heading: 0, armed: true, aim });
const aimAt = (from, p) => headingTo(from, p.x, p.z);

test('a gun pointed at someone gets hands up facing it; they run once it is lowered', () => {
  const peds = crowd([[2, 0]]);
  const p = byId(peds, 2);
  const shooter = gunman(6.5, 8);
  const aiming = { ...shooter, aim: aimAt(shooter, p) };
  run(peds, 1, { players: [aiming] });
  assert.equal(pedestrianAnimation(p), 'hands-up');
  assert.equal(p.speed, 0);
  assert.ok(angleGap(p.heading, headingTo(p, shooter.x, shooter.z)) < 0.2, 'faces the gun');
  run(peds, 3, { players: [aiming] });
  assert.equal(pedestrianAnimation(p), 'hands-up', 'stays put while covered');
  run(peds, 1.2, { players: [shooter] });
  assert.equal(p.state, 'flee');
  const d0 = Math.hypot(p.x - shooter.x, p.z - shooter.z);
  run(peds, 1.5, { players: [shooter] });
  assert.ok(Math.hypot(p.x - shooter.x, p.z - shooter.z) > d0 + 2, 'runs away from the gunman');
});

test('a drawn gun nearby makes a walker turn back and hurry; too close and they bolt', () => {
  const peds = crowd([[2, 0, 1], [6, 4.5, -1]]);
  const walker = byId(peds, 2);
  const close = byId(peds, 6);
  const shooter = gunman(5.6, 7.5);
  const z0 = walker.z;
  run(peds, 1.5, { players: [shooter] });
  assert.equal(walker.state, 'walk', 'not a full panic at seven metres');
  assert.equal(pedestrianAnimation(walker), 'run');
  assert.ok(walker.z < z0 - 0.8, 'walks back the way they came');
  assert.equal(close.state, 'flee', 'three metres from a gun is too close');
});

test('the drawn-gun threat alone does not stampede anyone; an unarmed player is ignored', () => {
  const peds = crowd([[2, 0], [6, 2]]);
  run(peds, 1, { players: [{ ...gunman(5.6, 3), armed: false }], threats: [{ x: 5.6, z: 3, r: 9, t: 0.2, kind: 'drawn' }] });
  for (const p of peds.peds) assert.equal(p.state, 'walk');
});

test('gunfire: some cower where they are, facing away, then run; the rest run at once', () => {
  const peds = crowd([[4, 2], [2, 6]]);
  const cowering = byId(peds, 4);
  const runner = byId(peds, 2);
  const shot = { x: 6, z: -3, r: 35, t: 5 };
  run(peds, 0.1, { threats: [shot] });
  assert.equal(pedestrianAnimation(cowering), 'cower');
  assert.equal(runner.state, 'flee');
  assert.equal(pedestrianAnimation(runner), 'flee');
  const at = [cowering.x, cowering.z];
  run(peds, 2, { threats: [shot] });
  assert.ok(Math.hypot(cowering.x - at[0], cowering.z - at[1]) < 0.2, 'stays down');
  assert.ok(angleGap(cowering.heading, headingTo(shot, cowering.x, cowering.z)) < 0.3, 'turned away from the shots');
  run(peds, 4, {});
  assert.equal(pedestrianAnimation(cowering), 'flee', 'gets up and runs');
  assert.ok(Math.hypot(cowering.x - at[0], cowering.z - at[1]) > 1);
});

test('a bystander phones 911 about a gunman from a distance, once per gunman', () => {
  const peds = crowd([[5, 0], [9, -2]]);
  const caller = byId(peds, 5);
  const shooter = gunman(5.4, 11);
  run(peds, 0.1, { players: [shooter] });
  assert.equal(pedestrianAnimation(caller), 'phone-call');
  assert.equal(pedestrianAnimation(byId(peds, 9)), 'phone-call');
  assert.equal(peds.takeCalls().length, 0, 'still dialling');
  run(peds, 2.5, { players: [shooter] });
  const calls = peds.takeCalls();
  assert.deepEqual(calls.map((c) => c.id), ['p7'], 'two callers, one report');
  assert.ok(Math.hypot(calls[0].x - shooter.x, calls[0].z - shooter.z) < 0.5, 'reports where the gun is');
  assert.equal(peds.takeCalls().length, 0);
  assert.ok(angleGap(caller.heading, headingTo(caller, shooter.x, shooter.z)) < 0.4, 'keeps an eye on the gunman');
  run(peds, 6, {});
  assert.equal(caller.state, 'walk', 'hangs up and walks on');
});

test('people who only heard shots and phoned in do not report anyone', () => {
  const peds = crowd([[5, 0]]);
  run(peds, 12, { threats: [{ x: 4.2, z: -6, r: 35, t: 5 }] });
  assert.equal(peds.takeCalls().length, 0);
});

test('a car mounting the sidewalk sends people diving clear, then staring after it', () => {
  const peds = crowd([[2, 0]]);
  const p = byId(peds, 2);
  const car = pedestrianMover({ kind: 'car', x: 4.3, y: 240, z: -11, heading: Math.PI, speed: 18, width: 1.85, length: 4.6 });
  run(peds, 0.3, { vehicles: [car] });
  assert.equal(p.state, 'flee');
  assert.ok(Math.abs(p.x - 4.3) > 0.9 || Math.abs(p.z) > 3, 'out of the car\'s path');
  run(peds, 1.2, {});
  assert.equal(pedestrianAnimation(p), 'gawk');
  run(peds, 4, {});
  assert.equal(p.state, 'walk');
});

test('a crash nearby draws onlookers; those right beside it flinch away', () => {
  const peds = crowd([[3, 10], [2, 14], [4, 2]]);
  peds.witnessCrash(4.2, -1);
  assert.equal(pedestrianAnimation(byId(peds, 3)), 'gawk');
  assert.equal(byId(peds, 2).state, 'walk', 'not everyone stops');
  assert.equal(byId(peds, 4).state, 'flee', 'three metres away: step clear first');
  const watcher = byId(peds, 3);
  run(peds, 0.6, {});
  assert.ok(angleGap(watcher.heading, headingTo(watcher, 4.2, -1)) < 0.3, 'looks at the wreck');
});

test('reactions survive a snapshot to a guest', () => {
  const host = crowd([[2, 0], [4, 6], [5, -8]]);
  const shooter = gunman(6.5, 2);
  run(host, 0.1, { players: [{ ...shooter, aim: aimAt(shooter, byId(host, 2)) }], threats: [{ x: 4.6, z: 8, r: 3, t: 5 }] });
  const want = host.peds.map((p) => pedestrianAnimation(p));
  assert.deepEqual(want, ['hands-up', 'cower', 'phone-call']);
  const guest = new Peds(sidewalk, world, { rng: () => 0.5 });
  guest.applySnapshot(host.snapshot());
  assert.deepEqual(guest.peds.map((p) => pedestrianAnimation(p)), want);
  // An old snapshot without the bits is still read the old way.
  const old = host.snapshot().map((e) => [...e.slice(0, 10), e[10] & ((1 << 19) - 1)]);
  guest.applySnapshot(old);
  assert.deepEqual(guest.peds.map((p) => pedestrianAnimation(p)), ['idle', 'flee', 'flee']);
});

test('a crime victim (a driver pulled from a car) appears, runs, and phones in the offender and the crime', () => {
  const peds = crowd([[4, 6]]);
  const id = peds.victimOfCrime(4.4, 0, { from: [4.4, -1.5], offender: 'p7', crime: 'theft', look: [1, 2, 3, 4], react: 'call' });
  const victim = byId(peds, id);
  assert.ok(victim && victim.state === 'flee');
  assert.deepEqual(victim.look, [1, 2, 3, 4]);
  assert.equal(byId(peds, 4).state, 'flee', 'a witness a few steps away runs or takes cover too');
  let calls = [];
  for (let t = 0; t < 14 && !calls.length; t += 0.05) {
    peds.step(0.05, {});
    calls = peds.takeCalls();
  }
  assert.deepEqual(calls.map((c) => [c.id, c.crime]), [['p7', 'theft']]);
  assert.ok(Math.hypot(calls[0].x - 4.4, calls[0].z + 1.5) < 0.01, 'reports where it happened');
  assert.ok(Math.hypot(victim.x - 4.4, victim.z) > 12, 'from a safe distance');
});

test('crime victims cower, square up then run, or just run; nobody is placed inside a wall', () => {
  const peds = crowd([]);
  const cower = byId(peds, peds.victimOfCrime(4.4, 0, { from: [4.4, -2], react: 'cower' }));
  const brave = byId(peds, peds.victimOfCrime(4.4, 10, { from: [4.4, 12], react: 'confront' }));
  assert.equal(pedestrianAnimation(cower), 'cower');
  assert.equal(pedestrianAnimation(brave), 'gawk');
  assert.ok(Math.abs(Math.atan2(Math.sin(brave.heading), Math.cos(brave.heading))) > 2.8, 'faces the offender');
  peds.step(0.05, {});
  for (let t = 0; t < 2; t += 0.05) peds.step(0.05, {});
  assert.equal(brave.state, 'flee');
  assert.ok(brave.z < 10, 'runs away from the offender');
  const walled = new Peds(sidewalk, { ...world, surfaceAt: () => SURFACE.BUILDING }, { rng: () => 0.25 });
  assert.equal(walled.victimOfCrime(4.4, 0, {}), null);
  assert.equal(peds.takeCalls().length, 0, 'only callers report');
});

test('a killed person stays down with their blood for well over a minute, within a body budget', () => {
  const people = [];
  for (let i = 0; i < 9; i++) people.push([10 + i, -40 + i * 9]);
  const peds = crowd(people);
  peds.max = 12; // a body budget of four
  // In range but looking the other way (12 Dec 2026: nothing is cleared while a player could be looking at it).
  const far = { id: 'p1', onFoot: true, x: 40, y: 240, z: 120, heading: Math.PI };
  assert.ok(peds.hit(10, { from: [0, -40], force: 2 }));
  run(peds, 60, { players: [far] });
  assert.equal(byId(peds, 10)?.state, 'down', 'still lying there after a minute');
  for (let i = 1; i < 6; i++) peds.hit(10 + i, { from: [0, -40 + i * 9], force: 2 });
  run(peds, 0.2, { players: [far] });
  const bodies = peds.peds.filter((p) => p.state === 'down');
  assert.equal(bodies.length, 4, 'no more than the budget');
  assert.ok(!byId(peds, 10), 'the oldest body is cleared first');
  run(peds, 50, { players: [far] });
  assert.ok(!peds.peds.some((p) => p.id === 11 && p.state === 'down'), 'cleared within two minutes');
});

test('bodies in view are not cleared under the player\'s eyes: past their time or over the budget they wait', () => {
  const people = [];
  for (let i = 0; i < 9; i++) people.push([10 + i, -40 + i * 9]);
  const peds = crowd(people);
  peds.max = 12; // a body budget of four
  const watching = { id: 'p1', onFoot: true, x: 40, y: 240, z: 60, heading: 0, view: 0 }; // looking at them
  run(peds, 0.05, { players: [watching] });
  for (let i = 0; i < 6; i++) peds.hit(10 + i, { from: [0, -40 + i * 9], force: 2 });
  run(peds, 0.2, { players: [watching] });
  assert.equal(peds.peds.filter((p) => p.state === 'down').length, 6, 'a few over the budget while all are in view');
  run(peds, 110, { players: [watching] });
  assert.equal(peds.peds.filter((p) => p.state === 'down').length, 6, 'past their time, still there while watched');
  watching.view = Math.PI; // the camera turns away
  run(peds, 2, { players: [watching] });
  assert.equal(peds.peds.filter((p) => p.state === 'down').length, 0, 'gone once nobody is looking');
});

test('a leg wound slows someone to a limp, a light one barely; the unhurt keep their pace', () => {
  const peds = crowd([[20, -30], [21, -10], [22, 10]]);
  const wounds = { 20: { part: 'thigh', weight: 1 }, 21: { part: 'forearm', weight: 1 } };
  peds.hurtOf = (p) => wounds[p.id] ?? null;
  const start = peds.peds.map((p) => p.z);
  run(peds, 4);
  const moved = peds.peds.map((p, i) => Math.abs(p.z - start[i]));
  assert.ok(moved[0] < moved[2] * 0.6, `limp ${moved[0].toFixed(2)} vs ${moved[2].toFixed(2)}`);
  assert.ok(moved[1] > moved[2] * 0.85, 'an arm wound barely slows a walker');
  peds.hurtOf = null;
});

test('someone held at gunpoint keeps their hands up while queued traffic edges past or honks', () => {
  const peds = crowd([[30, 0]]);
  const p = byId(peds, 30);
  const shooter = gunman(6.5, 8);
  const aiming = { ...shooter, aim: aimAt(shooter, p) };
  run(peds, 1, { players: [aiming] });
  assert.equal(pedestrianAnimation(p), 'hands-up');
  // A queued car creeping along the kerb lane, nose toward them, and a honk from it.
  const car = { x: 2.4, y: 240, z: -5, heading: Math.PI, speed: 1.6, r: 2.3, width: 1.8 };
  peds.warnOfHorn(car);
  assert.equal(pedestrianAnimation(p), 'hands-up', 'a honk does not end the reaction');
  for (let t = 0; t < 1.5; t += 0.05) {
    car.z += car.speed * 0.05;
    peds.step(0.05, { players: [aiming], vehicles: [car] });
    assert.equal(pedestrianAnimation(p), 'hands-up', 'the traffic does not end the reaction');
  }
  // Without a gun on them the same car sends a walker back from the kerb as before.
  const other = crowd([[31, 0]]);
  other.warnOfHorn(car);
  assert.equal(byId(other, 31).state, 'stand');
});
