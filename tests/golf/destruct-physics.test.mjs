// Debris rigid bodies (destruct-physics.js): boxes that land, stack, sleep, get shoved by cars and stay in budget.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DebrisPhysics, quatFrom } from '../../public/golf/js/destruct-physics.js';
import { seeded } from './drive-helpers.mjs';

const flat = (y = 0) => () => y;
const run = (p, seconds, opts) => { for (let i = 0; i < Math.round(seconds * 60); i++) p.step(1 / 60, opts); };

test('a dropped slab lands flat on the ground, stops and sleeps', () => {
  const p = new DebrisPhysics({ groundAt: flat(3), rng: seeded(1) });
  const slab = p.spawn({ x: 0, y: 6, z: 0, hx: 1.2, hy: 0.08, hz: 0.8, mass: 160, q: quatFrom(0.3, 0.25, 0.1), wx: 1 });
  run(p, 4);
  assert.ok(Math.abs(slab.y - 3.08) < 0.04, `rests at ${slab.y}`);
  assert.equal(slab.asleep, true);
  assert.ok(Math.hypot(slab.vx, slab.vy, slab.vz) < 1e-6);
});

test('boxes stack and stay stacked', () => {
  const p = new DebrisPhysics({ groundAt: flat(0), rng: seeded(2) });
  const a = p.spawn({ x: 0, y: 0.5, z: 0, hx: 0.5, hy: 0.5, hz: 0.5, mass: 200 });
  const b = p.spawn({ x: 0.1, y: 1.55, z: 0, hx: 0.5, hy: 0.5, hz: 0.5, mass: 200, q: quatFrom(0.4) });
  const c = p.spawn({ x: -0.1, y: 2.6, z: 0.05, hx: 0.5, hy: 0.5, hz: 0.5, mass: 200 });
  run(p, 3);
  assert.ok(Math.abs(a.y - 0.5) < 0.04 && Math.abs(b.y - 1.5) < 0.06 && Math.abs(c.y - 2.5) < 0.08, `${a.y} ${b.y} ${c.y}`);
  assert.ok(Math.abs(c.x) < 0.3, 'the top box did not slide off');
  assert.ok([a, b, c].every(x => x.asleep));
});

test('a car drives into a chunk and shoves it ahead; the hit is reported', () => {
  const p = new DebrisPhysics({ groundAt: flat(0), rng: seeded(3) });
  const hits = [];
  p.onHit = (body, h) => hits.push(h);
  const chunk = p.spawn({ x: 0, y: 0.3, z: -4, hx: 0.4, hy: 0.3, hz: 0.4, mass: 60 });
  run(p, 1);
  assert.equal(chunk.asleep, true);
  const car = { x: 0, z: 0, y: 0, heading: 0, speed: 10, length: 4.6, width: 1.8, height: 1.45 };
  for (let i = 0; i < 60; i++) { car.z -= car.speed / 60; p.step(1 / 60, { vehicles: [car] }); }
  assert.ok(chunk.z < -9, `shoved to ${chunk.z}`);
  assert.ok(hits.some(h => h.kind === 'vehicle'));
});

test('people push light debris aside instead of walking through it', () => {
  const p = new DebrisPhysics({ groundAt: flat(0), rng: seeded(4) });
  const brick = p.spawn({ x: 0, y: 0.1, z: 0, hx: 0.12, hy: 0.06, hz: 0.1, mass: 3 });
  run(p, 0.5);
  const person = { x: -1, z: 0, y: 0, r: 0.3, h: 1.8, vx: 1.5, vz: 0 };
  for (let i = 0; i < 60; i++) { person.x += 1.5 / 60; p.step(1 / 60, { people: [person] }); }
  assert.ok(brick.x > 0.2, `kicked to ${brick.x}`);
});

test('walls of buildings stop debris (the buildingPush hook) and bodies stay within budget', () => {
  // A wall face at x = 2 facing -x.
  const p = new DebrisPhysics({
    groundAt: flat(0), maxBodies: 30, maxAwake: 12, rng: seeded(5),
    buildingPush: (x) => (x <= 2 ? null : { nx: -1, ny: 0, nz: 0, depth: x - 2, id: 'shed' }),
  });
  const removed = [];
  p.onRemove = (b, why) => removed.push(why);
  const thrown = p.spawn({ x: 0, y: 0.5, z: 0, hx: 0.2, hy: 0.2, hz: 0.2, mass: 20, vx: 12 });
  run(p, 2);
  assert.ok(thrown.x < 2.05, `stopped at the wall: ${thrown.x}`);
  for (let i = 0; i < 60; i++) p.spawn({ x: (i % 6) - 6, y: 1 + Math.floor(i / 6) * 0.5, z: 3, hx: 0.15, hy: 0.15, hz: 0.15, mass: 10 });
  assert.ok(p.bodies.length <= 30);
  p.step(1 / 60);
  assert.ok(p.stats.awake <= 12, `awake ${p.stats.awake}`);
  assert.ok(removed.length >= 30, 'the oldest settled bodies were retired to make room');
});

test('a blast wakes and throws nearby bodies outward', () => {
  const p = new DebrisPhysics({ groundAt: flat(0), rng: seeded(6) });
  const near = p.spawn({ x: 2, y: 0.2, z: 0, hx: 0.2, hy: 0.2, hz: 0.2, mass: 10 });
  const far = p.spawn({ x: 30, y: 0.2, z: 0, hx: 0.2, hy: 0.2, hz: 0.2, mass: 10 });
  run(p, 1);
  p.blast(0, 0, 0, 10, 12);
  run(p, 0.2);
  assert.ok(near.x > 2.5 && near.y > 0.25, `thrown to ${near.x}, ${near.y}`);
  assert.equal(far.asleep, true);
});
