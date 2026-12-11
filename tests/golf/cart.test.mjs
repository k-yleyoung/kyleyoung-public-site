import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CART, newCart, settle, cartStep, isBlocked, nearestPath, routeTo, followRoute,
} from '../../public/golf/js/cartmodel.js';
import { SURFACE } from '../../public/golf/js/config.js';
import { makeWorld } from './helpers.mjs';
import { seeded, realWorld } from './drive-helpers.mjs';

const S = SURFACE;
const NO_GO = new Set([S.WATER, S.BUILDING, S.GREEN, S.SAND, S.TEE, S.OB]);
const trunk = (h) => 0.07 + 0.016 * h;

function drive(cart, input, world, seconds, dt = 1 / 60, each) {
  for (let t = 0; t < seconds; t += dt) {
    cartStep(cart, input, world, dt);
    each?.(cart, t);
  }
  return cart;
}

/** Points every `step` metres along a polyline. */
function samples(route, step = 0.5) {
  const out = [route[0]];
  for (let i = 0; i + 1 < route.length; i++) {
    const [ax, az] = route[i];
    const [bx, bz] = route[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  return out;
}

const routeLength = (r) => r.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - r[i][0], p[1] - r[i][1]), 0);

const flatPath = makeWorld({ paint: () => S.PATH });
const flatRough = makeWorld({ paint: () => S.ROUGH });

test('CART has the documented dimensions', () => {
  assert.equal(CART.length, 2.4);
  assert.equal(CART.width, 1.2);
  assert.equal(CART.wheelbase, 1.7);
});

test('newCart and settle place the cart on the ground', () => {
  const w = makeWorld({ height: (x, z) => 30 + 0.08 * z, paint: () => S.PATH });
  const cart = newCart([0, 0], Math.PI); // facing south, uphill
  for (const k of ['x', 'z', 'y', 'heading', 'speed', 'pitch', 'roll', 'steer']) assert.ok(k in cart, k);
  settle(cart, w);
  assert.ok(Math.abs(cart.y - 30) < 0.01, `y ${cart.y}`);
  assert.ok(Math.abs(cart.pitch - Math.atan(0.08)) < 0.01, `pitch ${cart.pitch}`);
  assert.ok(Math.abs(cart.roll) < 0.01, `roll ${cart.roll}`);
  cart.heading = Math.PI / 2; // east: the slope is now across the cart
  settle(cart, w);
  assert.ok(Math.abs(cart.pitch) < 0.01);
  assert.ok(Math.abs(Math.abs(cart.roll) - Math.atan(0.08)) < 0.01, `roll ${cart.roll}`);
});

test('reaches 32 mph on pavement with lower fairway and rough governors', () => {
  const flatFairway = makeWorld({ paint: () => S.FAIRWAY });
  const passes = [[flatPath, 14.4], [flatFairway, 11.4], [flatRough, 7.8]];
  const dt = 1 / 60;
  const [path, fairway, rough] = passes.map(([world, cap]) => {
    let firstFour = null;
    let firstTen = null;
    let furthestInFive = 0;
    const end = drive(newCart([0, 150], 0), { throttle: 1 }, world, 15, dt, (c, t) => {
      assert.ok(c.speed <= cap + 1e-9, `speed ${c.speed} exceeds ${cap}`);
      if (firstFour === null && c.speed >= 4) firstFour = t + dt;
      if (firstTen === null && c.speed >= 10) firstTen = t + dt;
      if (t + dt <= 5 + 1e-9) furthestInFive = 150 - c.z;
    });
    assert.ok(end.speed > cap - 0.02, `expected speed ${cap}, got ${end.speed}`);
    return { firstFour, firstTen, furthestInFive };
  });
  assert.ok(path.firstFour > 0.72 && path.firstFour < 0.87, `0–4 m/s on path in ${path.firstFour} s`);
  assert.ok(path.firstTen > 1.8 && path.firstTen < 2.12, `0–10 m/s on path in ${path.firstTen} s`);
  assert.ok(path.furthestInFive > 50, `covered ${path.furthestInFive} m from rest in five seconds`);
  assert.ok(path.furthestInFive > fairway.furthestInFive && fairway.furthestInFive > rough.furthestInFive);
  assert.ok(rough.firstFour > path.firstFour * 1.4, `rough ${rough.firstFour} s vs path ${path.firstFour} s`);
});

test('the governor slows a cart smoothly as it leaves pavement for rough', () => {
  const world = makeWorld({ paint: (_x, z) => z > 0 ? S.PATH : S.ROUGH });
  let entry, governed;
  drive(newCart([0, 65], 0), { throttle: 1 }, world, 10, 1 / 60, cart => {
    if (world.surfaceAt(cart.x, cart.z) !== S.ROUGH) return;
    entry ??= { z: cart.z, speed: cart.speed };
    if (cart.speed <= CART.roughSpeed + 0.02) governed ??= cart.z;
  });
  assert.ok(entry.speed > 14, `rough entry speed ${entry.speed}`);
  const transition = entry.z - governed;
  assert.ok(transition > 12 && transition < 19, `slowed across ${transition} m of rough`);
});

test('coasting slows gently, braking stops quickly and does not reverse', () => {
  const c = drive(newCart([0, 150], 0), { throttle: 1, steer: 0 }, flatPath, 8);
  const v0 = c.speed;
  drive(c, { throttle: 0, steer: 0 }, flatPath, 1);
  assert.ok(c.speed < v0 - 0.5 && c.speed > v0 - 3.5, `coasted from ${v0} to ${c.speed}`);
  const z0 = c.z;
  drive(c, { throttle: 0, steer: 0, brake: true }, flatPath, 3);
  assert.equal(c.speed, 0);
  assert.ok(Math.abs(c.z - z0) < 9.3, `braking distance ${Math.abs(c.z - z0)}`);
});

test('reverse is slow', () => {
  let min = 0;
  const c = drive(newCart([0, 0], 0), { throttle: -1, steer: 0 }, flatPath, 6, 1 / 60, (k) => { min = Math.min(min, k.speed); });
  assert.ok(c.speed < -3.15, `reverse ${c.speed}`);
  assert.equal(CART.reverseSpeed, 3.2);
  assert.ok(min >= -CART.reverseSpeed - 1e-9);
  assert.ok(c.z > 5, 'moved backwards (south) while facing north');
});

test('uphill is slower and downhill a little faster, within the downhill speed limit', () => {
  const w = makeWorld({ height: (x, z) => 30 + 0.08 * z, paint: () => S.PATH });
  const up = drive(settle(newCart([0, -150], Math.PI), w), { throttle: 1, steer: 0 }, w, 12);
  assert.ok(up.speed < CART.topSpeed - 1 && up.speed > CART.topSpeed * .75, `uphill ${up.speed}`);
  let max = 0;
  const down = drive(settle(newCart([0, 150], 0), w), { throttle: 1, steer: 0 }, w, 12, 1 / 60, (c) => { max = Math.max(max, c.speed); });
  assert.ok(down.speed > CART.topSpeed + .2, `downhill ${down.speed}`);
  assert.ok(max <= CART.maxSpeed + 1e-9);
  assert.ok(Math.abs(down.y - w.heightAt(down.x, down.z)) < 1e-6, 'follows the ground');
  assert.ok(down.pitch < -0.05, `nose down ${down.pitch}`);
});

test('steering right increases heading and traces a circle of plausible radius', () => {
  const c = newCart([0, 0], 0);
  const pts = [];
  let turned = 0;
  let prev = c.heading;
  drive(c, { throttle: 0.4, steer: 1 }, flatPath, 40, 1 / 60, (k) => {
    let d = k.heading - prev;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    turned += d;
    prev = k.heading;
    if (turned > Math.PI / 2) pts.push([k.x, k.z]);
  });
  assert.ok(turned > 2 * Math.PI, `turned ${turned}`);
  let diameter = 0;
  for (const p of pts) for (const q of pts) diameter = Math.max(diameter, Math.hypot(p[0] - q[0], p[1] - q[1]));
  assert.ok(diameter / 2 > 2.3 && diameter / 2 < 6.5, `radius ${diameter / 2}`);
  // Facing north and turning right, the cart swings east.
  const d = drive(newCart([0, 0], 0), { throttle: 0.5, steer: 1 }, flatPath, 2);
  assert.ok(d.x > 0.2, `x ${d.x}`);
  assert.ok(d.heading > 0.2);
});

test('the steering angle eases toward the input and narrows at speed', () => {
  const c = drive(newCart([0, 150], 0), { throttle: 1, steer: 0 }, flatPath, 10);
  cartStep(c, { throttle: 1, steer: 1 }, flatPath, 1 / 60);
  assert.ok(c.steer > 0 && c.steer < 0.1, `first-frame steer ${c.steer}`);
  drive(c, { throttle: 1, steer: 1 }, flatPath, 1);
  assert.ok(c.steer < CART.maxSteer * 0.5, `steer at speed ${c.steer}`);
  cartStep(c, { throttle: 1, steer: -1 }, flatPath, 1 / 60);
  assert.ok(c.steer > 0, 'cannot flip sides in one frame');
});

// An arena ringed by water with every kind of obstacle inside.
function obstacleWorld() {
  const trees = [[8, -8, 15], [-6, 14, 25], [25, -20, 10], [-28, -5, 30], [3, 30, 18]];
  const tf = new Float32Array(trees.length * 5);
  trees.forEach(([x, z, h], i) => tf.set([x, z, h, 4, 0], i * 5));
  const world = makeWorld({
    trees: tf,
    paint: (x, z) => {
      const r = Math.hypot(x, z);
      if (r > 45) return S.WATER;
      if (Math.hypot(x - 20, z) < 7) return S.WATER;
      if (x > -22 && x < -12 && z > 8 && z < 20) return S.BUILDING;
      if (Math.hypot(x, z + 25) < 6) return S.GREEN;
      if (Math.hypot(x - 15, z - 22) < 4) return S.SAND;
      if (x > -30 && x < -22 && z > -30 && z < -24) return S.TEE;
      if (Math.abs(x + 2) < 1.2) return S.PATH;
      if (x > 25 && z > 10) return S.FAIRWAY;
      return S.ROUGH;
    },
  });
  return { world, trees };
}

test('Review Focus 5: 10,000 random steps never put the cart on a blocked cell or in a trunk', () => {
  const { world, trees } = obstacleWorld();
  const rng = seeded(7);
  const cart = settle(newCart([0, 0], 0.3), world);
  let input = { throttle: 1, steer: 0, brake: false };
  let travelled = 0;
  let contacts = 0;
  for (let i = 0; i < 10000; i++) {
    if (i % 40 === 0) {
      input = { throttle: rng() < 0.75 ? 0.3 + 0.7 * rng() : -rng(), steer: rng() * 2 - 1, brake: rng() < 0.05 };
    }
    const dt = [1 / 240, 1 / 60, 1 / 30, 0.1][Math.floor(rng() * 4)];
    const x0 = cart.x;
    const z0 = cart.z;
    const v0 = Math.abs(cart.speed);
    cartStep(cart, input, world, dt);
    travelled += Math.hypot(cart.x - x0, cart.z - z0);
    if (v0 > 1 && Math.abs(cart.speed) < v0 * 0.5) contacts++;
    assert.ok(Number.isFinite(cart.x) && Number.isFinite(cart.z) && Number.isFinite(cart.y), `step ${i} not finite`);
    assert.ok(!NO_GO.has(world.surfaceAt(cart.x, cart.z)), `step ${i}: on ${world.surfaceAt(cart.x, cart.z)} at ${cart.x},${cart.z}`);
    assert.ok(!isBlocked(world, cart.x, cart.z), `step ${i}: blocked at ${cart.x},${cart.z}`);
    for (const [tx, tz, h] of trees) {
      assert.ok(Math.hypot(cart.x - tx, cart.z - tz) >= trunk(h) + CART.width / 2 - 1e-9, `step ${i}: in trunk`);
    }
  }
  assert.ok(travelled > 300, `the cart barely moved (${travelled} m)`);
  assert.ok(contacts > 3, `the cart rarely touched an obstacle (${contacts})`);
});

test('driving straight at a building stops at it, and the cart can back away', () => {
  const w = makeWorld({ paint: (x) => (x > 10 ? S.BUILDING : S.PATH) });
  const c = drive(newCart([0, 0], Math.PI / 2), { throttle: 1, steer: 0 }, w, 6);
  assert.ok(c.x < 10 && c.x > 7, `stopped at ${c.x}`);
  assert.ok(Math.abs(c.speed) < 0.5);
  drive(c, { throttle: -1, steer: 0 }, w, 2);
  assert.ok(c.x < 7, `backed away to ${c.x}`);
});

test('a glancing hit slides along a wall instead of sticking', () => {
  const w = makeWorld({ paint: (x) => (x > 10 ? S.WATER : S.PATH) });
  const c = drive(newCart([5, 0], Math.PI / 2 - 0.35), { throttle: 1, steer: 0 }, w, 6);
  assert.ok(c.x < 10);
  assert.ok(c.z < -8, `slid north to z ${c.z}`);
});

test('a cart that starts on a blocked cell can drive off it', () => {
  const w = makeWorld({ paint: (x, z) => (Math.hypot(x, z) < 3 ? S.SAND : S.ROUGH) });
  const c = drive(newCart([0, 0], 0), { throttle: 1, steer: 0 }, w, 4);
  assert.ok(!isBlocked(w, c.x, c.z), `still stuck at ${c.x},${c.z}`);
});

test('a 0.5 s step is stable', () => {
  const { world } = obstacleWorld();
  const c = drive(settle(newCart([0, 0], Math.PI / 2), world), { throttle: 1, steer: 0 }, world, 2);
  for (let i = 0; i < 20; i++) {
    const x0 = c.x;
    const z0 = c.z;
    cartStep(c, { throttle: 1, steer: 0.3 }, world, 0.5);
    assert.ok(Number.isFinite(c.x + c.z + c.y + c.heading + c.speed + c.pitch + c.roll));
    assert.ok(Math.hypot(c.x - x0, c.z - z0) < 4.6);
    assert.ok(!isBlocked(world, c.x, c.z));
    assert.ok(Math.abs(c.speed) <= CART.maxSpeed);
  }
});

test('isBlocked covers each no-go surface, trunks and the world edge', () => {
  const { world } = obstacleWorld();
  assert.equal(isBlocked(world, 0, 0), false);
  assert.equal(isBlocked(world, 20, 0), true); // pond
  assert.equal(isBlocked(world, -17, 14), true); // building
  assert.equal(isBlocked(world, 0, -25), true); // green
  assert.equal(isBlocked(world, 15, 22), true); // sand
  assert.equal(isBlocked(world, -26, -27), true); // tee
  assert.equal(isBlocked(world, 8.5, -8), true); // tree trunk plus half the cart
  assert.equal(isBlocked(world, 9.5, -8), false);
  assert.equal(isBlocked(flatRough, 250, 0), true); // outside the world
});

test('nearestPath finds a painted path, then fairway, then anything drivable', () => {
  const w = makeWorld({ paint: (x) => (Math.abs(x - 30) < 1.2 ? S.PATH : x < -20 ? S.FAIRWAY : S.ROUGH) });
  const p = nearestPath(w, [0, 5]);
  assert.ok(Math.abs(p[0] - 30) < 1.2 && Math.abs(p[1] - 5) < 0.6, `path at ${p}`);
  assert.equal(w.surfaceAt(p[0], p[1]), S.PATH);
  const f = makeWorld({ paint: (x) => (x < -20 ? S.FAIRWAY : x > -5 && x < 5 ? S.WATER : S.ROUGH) });
  const q = nearestPath(f, [0, 0]);
  assert.equal(f.surfaceAt(q[0], q[1]), S.FAIRWAY);
  const r = nearestPath(makeWorld({ paint: (x) => (Math.abs(x) < 4 ? S.WATER : S.ROUGH) }), [0, 0]);
  assert.ok(Math.abs(Math.abs(r[0]) - 4) < 1, `drivable at ${r}`);
  assert.equal(nearestPath(makeWorld({ paint: () => S.WATER }), [0, 0], 30), null);
});

const pondWorld = makeWorld({ paint: (x, z) => (Math.hypot(x, z * 1.3) < 30 ? S.WATER : S.ROUGH) });

test('routeTo goes round a pond to a target on the far side', () => {
  const route = routeTo(pondWorld, [-50, 0], [50, 0]);
  assert.ok(route.length >= 2);
  const end = route.at(-1);
  assert.ok(Math.hypot(end[0] - 50, end[1]) < 3, `ends at ${end}`);
  assert.ok(Math.hypot(route[0][0] + 50, route[0][1]) < 1e-6, 'starts at the cart');
  for (const [x, z] of samples(route)) {
    assert.notEqual(pondWorld.surfaceAt(x, z), S.WATER, `crosses water at ${x},${z}`);
    assert.ok(!isBlocked(pondWorld, x, z));
  }
  assert.ok(routeLength(route) < 160, `route is ${routeLength(route)} m`);
});

test('routeTo prefers a cart path that is not much longer than a straight line through rough', () => {
  // A half-circle path from (-40, 0) to (40, 0) bulging north: 126 m against 80 m straight across.
  const w = makeWorld({
    paint: (x, z) => (z <= 0 && Math.abs(Math.hypot(x, z) - 40) < 1.2 ? S.PATH : S.ROUGH),
  });
  const route = routeTo(w, [-40, 0], [40, 0]);
  const pts = samples(route, 1);
  const onPath = pts.filter(([x, z]) => w.surfaceAt(x, z) === S.PATH).length / pts.length;
  assert.ok(onPath > 0.8, `only ${Math.round(onPath * 100)}% on the path`);
  // ...but not one that is far longer.
  // A loop running 150 m north and back (about 345 m) is not worth it.
  const far = makeWorld({ paint: (x, z) => (z <= 0 && Math.abs(Math.hypot(x, (z * 40) / 150) - 40) < 1.2 ? S.PATH : S.ROUGH) });
  const direct = routeTo(far, [-40, 0], [40, 0]);
  assert.ok(routeLength(direct) < 150, `went the long way: ${routeLength(direct)} m`);
});

test('routeTo ends at the drivable point nearest an unreachable target', () => {
  const route = routeTo(pondWorld, [-50, 0], [0, 0]);
  const end = route.at(-1);
  assert.ok(!isBlocked(pondWorld, end[0], end[1]));
  assert.ok(Math.hypot(end[0], end[1] * 1.3) < 34, `ends at ${end}`);
});

test('followRoute drives a cart along a route to within 3 m of its end in a minute', () => {
  const route = routeTo(pondWorld, [-50, 0], [50, 0]);
  const cart = settle(newCart([-50, 0], Math.PI), pondWorld); // facing the wrong way
  let done = false;
  for (let t = 0; t < 60 && !done; t += 1 / 60) {
    const input = followRoute(cart, route);
    done = input.done;
    cartStep(cart, input, pondWorld, 1 / 60);
    assert.ok(!isBlocked(pondWorld, cart.x, cart.z));
  }
  assert.ok(done, 'never finished');
  assert.ok(Math.hypot(cart.x - 50, cart.z) < 3, `stopped at ${cart.x},${cart.z}`);
  assert.ok(Math.abs(cart.speed) < 0.5);
});


test('the auto-drive cart reaches playing distance of each pin on both actual tee sets', async () => {
  const world = await realWorld();
  for (const hole of world.course.holes) {
    for (const [loop, tee] of hole.tees.entries()) {
      const pin = hole.pins[loop];
      const label = 'Hole ' + (hole.n + loop * 9);
      const route = routeTo(world, tee.pos, pin);
      assert.ok(route.length >= 2, label + ' has a route');
      const [start, next] = route;
      const cart = settle(newCart(start, Math.atan2(next[0] - start[0], start[1] - next[1])), world);
      let arrived = false;
      for (let step = 0; step < 180 * 30 && !arrived; step++) {
        const input = followRoute(cart, route);
        cartStep(cart, input, world, 1 / 30);
        assert.ok(!isBlocked(world, cart.x, cart.z), label + ' crossed protected ground');
        arrived = input.done;
      }
      assert.ok(arrived, label + ' did not arrive');
      assert.ok(Math.hypot(cart.x - pin[0], cart.z - pin[1]) < 32, label + ' stopped beyond playing distance');
    }
  }
});

test('real course: routeTo from hole 1 tee to its green avoids blocked cells and is fast', async () => {
  const world = await realWorld();
  const hole = world.course.holes[0];
  const from = hole.tees[0].pos;
  const to = hole.green.center;
  routeTo(world, from, to); // warm-up builds and caches the cost grid
  const t0 = performance.now();
  const route = routeTo(world, from, to);
  const ms = performance.now() - t0;
  assert.ok(ms < 150, `routeTo took ${ms.toFixed(1)} ms`);
  for (const [x, z] of samples(route)) assert.ok(!isBlocked(world, x, z), `blocked at ${x},${z}`);
  const end = route.at(-1);
  assert.ok(Math.hypot(end[0] - to[0], end[1] - to[1]) < 30, `ends ${Math.hypot(end[0] - to[0], end[1] - to[1])} m from the green`);
  assert.ok(Math.hypot(route[0][0] - from[0], route[0][1] - from[1]) < 15, 'starts by the tee');
  // A cart can actually drive it.
  const cart = settle(newCart(route[0], Math.atan2(route[1][0] - route[0][0], -(route[1][1] - route[0][1]))), world);
  let done = false;
  for (let t = 0; t < 240 && !done; t += 1 / 30) {
    const input = followRoute(cart, route);
    done = input.done;
    cartStep(cart, input, world, 1 / 30);
  }
  assert.ok(done, `cart did not arrive; stopped at ${cart.x.toFixed(1)},${cart.z.toFixed(1)}`);
});
