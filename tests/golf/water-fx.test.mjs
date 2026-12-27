// Splashes, wakes and jets (water-fx.js): water falls, is gone where it lands, and each moment calls for its own.
import assert from 'node:assert/strict';
import test from 'node:test';
import { WaterFx, hoseWater, hydrantJet, splashDown, waterBlast } from '../../public/golf/js/water-fx.js';
import { CAPACITY, EffectParticles, FX } from '../../public/golf/js/effect-particles.js';
import { seeded } from './drive-helpers.mjs';

/** A pond south of z = 0, two metres deep past z = 6, its surface at 1. */
function town() {
  const rings = [], P = new EffectParticles('high');
  const pond = (x, z) => z < 0 ? null : { level: 1, depth: Math.min(2, z / 3), kind: 'pond' };
  const roam = { time: 0, player: { mode: 'foot' }, avatar: { x: 0, y: 1, z: -5, vx: 0, vy: 0, vz: 0, heading: Math.PI, onGround: true }, vehicles: new Map(), camera: { position: { x: 0, y: 3, z: -8 } },
    world: { waterAt: pond }, combatFx: { particles: P }, view: { scenery: { splash: (x, z, speed) => rings.push([x, z, speed]) } } };
  return { roam, P, rings, water: new WaterFx(roam, seeded(3)), step(n, each) { for (let i = 0; i < n; i++) { roam.time += 1 / 60; each?.(); this.water.update(); } } };
}

test('a bigger, faster thing throws more water higher, and all of it comes down', () => {
  const height = (r, h) => {
    const P = new EffectParticles('high');
    splashDown(P, seeded(5), 0, 2, 0, 0, r, h);
    let top = 0;
    for (let i = P.sharpStart; i < P.nextSharp; i++) for (let t = 0; t < 1.5; t += 0.02) top = Math.max(top, P.place(i, t).y - 2);
    const out = { top, born: P.next, after: P.alive(4) };
    P.dispose();
    return out;
  };
  const ball = height(0.05, 0.3), car = height(1.35, 3);
  assert.ok(ball.top > 0.1 && ball.top < 0.7, `${ball.top}`);
  assert.ok(car.top > 1.5 && car.top < 4.5, `${car.top}`);
  assert.ok(car.born > ball.born * 3);
  assert.equal(ball.after + car.after, 0);
});

test('the largest splashes fit the store on every tier', () => {
  for (const tier of ['low', 'medium', 'high']) {
    const P = new EffectParticles(tier), rnd = seeded(2);
    waterBlast(P, rnd, 0, 0, 0, 0);
    splashDown(P, rnd, 0, 0, 0, 0, 1.4, 4);
    assert.ok(P.nextSoft < CAPACITY[tier][0] / 4 && P.nextSharp - P.sharpStart < CAPACITY[tier][1] / 3, tier);
    let t = 5;
    for (; t < 11; t += 1 / 60) hydrantJet(P, rnd, 0, 0.3, 0, 0, t, 1 / 60, 1);
    assert.ok(P.alive(t) < P.capacity * 0.35, `${tier}: ${P.alive(t)}`);
    assert.ok(P.store.every(Number.isFinite));
    P.dispose();
  }
});

test('falling in splashes once, swimming and wading leave small ones, dry land none', () => {
  const run = town(), a = run.roam.avatar;
  run.step(30, () => { a.z += 0.02; a.vz = 1.2; });
  assert.equal(run.P.next, 0, 'nothing on the bank');
  Object.assign(a, { z: 8, y: 3, vy: -7, vz: 0, onGround: false });
  run.step(2);
  a.y = 0.2;
  run.step(1);
  const big = run.P.next;
  assert.ok(big > 40, `${big}`);
  assert.equal(run.rings.length, 1);
  Object.assign(a, { swimming: true, vy: 0 });
  run.step(30);
  assert.equal(run.P.next, big, 'floating still makes none');
  run.step(90, () => { a.vx = 1.6; });
  assert.ok(run.P.next > big && run.rings.length >= 2);
  run.P.dispose();
});

test('a car going in throws a sheet the way it was driving; one crossing a ford sprays both sides', () => {
  const { roam, P, rings, water } = town();
  const car = { x: 0, y: 1.5, z: -3, heading: Math.PI, speed: 14, lat: 0 };
  roam.vehicles.set('a', car);
  const step = n => { for (let i = 0; i < n; i++) { roam.time += 1 / 60; car.z += car.speed / 60; if (car.z > 0.5) car.y = 0.6; water.update(); } };
  step(12);
  assert.equal(P.next, 0);
  step(10);
  const plunge = P.next;
  assert.ok(plunge > 60);
  assert.deepEqual(rings.length, 1);
  let forward = 0;
  for (let i = P.sharpStart; i < P.nextSharp; i++) forward += Math.sign(P.store[i * 24 + 6]);
  assert.ok(forward > 0, 'thrown on ahead');
  car.y = 0.6;
  const before = P.nextSharp;
  car.z = 1.5; car.speed = 8;
  for (let i = 0; i < 30; i++) { roam.time += 1 / 60; water.update(); }
  let left = 0, right = 0;
  for (let i = before; i < P.nextSharp; i++) P.store[i * 24] < 0 ? left++ : right++;
  assert.ok(left > 5 && right > 5, `${left} and ${right}`);
  P.dispose();
});

test('a golf ball gets its rings and its splash from one call', () => {
  const { roam, P, rings } = town();
  roam.view.scenery.splash(2, 7, 20);
  assert.equal(rings.length, 1);
  assert.ok(P.alive(0.05, FX.DROP) > 5);
  roam.view.scenery.splash(2, -7, 20);
  assert.equal(rings.length, 2);
  P.dispose();
});

test('the runabout throws spray off its bow only when it moves', () => {
  const { P, water } = town(), b = { x: 0, z: 40, heading: 0.4, speed: 0, turn: 0 };
  for (let i = 0; i < 60; i++) water.boat(b, i / 60, 1);
  assert.equal(P.next, 0);
  b.speed = 9;
  for (let i = 60; i < 180; i++) water.boat(b, i / 60, 1);
  assert.ok(P.next > 60 && P.alive(3) < 260, `${P.next}`);
  P.dispose();
});

test('a hose breaks into drops along its arc and bursts on what it hits; six of them leave room for a fire', () => {
  for (const tier of ['low', 'high']) {
    const P = new EffectParticles(tier), rnd = seeded(6);
    let t = 0;
    // From chest height at 21 m/s onto a point 15 m out and 4 m up.
    const T = 15 / 21, vy = (4 - 1.15 + 4.9 * T * T) / T;
    for (; t < 3; t += 1 / 60) for (let i = 0; i < 6; i++) hoseWater(P, rnd, 0, 1.15, i * 3, 21, vy, 0, T, 0, t, 1 / 60);
    assert.ok(P.alive(t, FX.DROP) > 60 && P.alive(t, FX.DROP) < (P.sharpEnd - P.sharpStart) * 0.6, `${tier}: ${P.alive(t, FX.DROP)}`);
    assert.ok(P.alive(t, FX.PUFF) < P.softEnd * 0.3, `${tier}: ${P.alive(t, FX.PUFF)}`);
    for (let i = 0; i < P.nextSoft; i++) if (P.store[i * 24 + 7] < 1.2) assert.ok(Math.abs(P.store[i * 24] - 15) < 1 && Math.abs(P.store[i * 24 + 1] - 4) < 1, 'white where it lands');
    P.dispose();
  }
});
